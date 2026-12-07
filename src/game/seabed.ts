/**
 * What is under the water: a seabed with ore showing where the ground is rich, reefs and kelp where the fish are,
 * and the fish themselves. Always there; it only shows when the sea's surface is thinned to look below.
 */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { beam, blob, box, cone, FRAGMENT, LAMP, painted, post, type Rgb, rooted, STILL, taper, WINDOW } from "./shapes";
import { createReef, type Home, type Structure } from "./reef";
import { fishAt, oreAt } from "./world";

const SAND: Rgb = [0.5, 0.56, 0.5];
const SILT: Rgb = [0.3, 0.4, 0.42];
const ROCK: Rgb = [0.22, 0.26, 0.3];
const KELP: Rgb = [0.16, 0.44, 0.24];
/** Kelp proper is a brown alga: olive and gold, not green. */
const WRACK: Rgb = [0.4, 0.33, 0.1];
const WRACK2: Rgb = [0.5, 0.42, 0.15];
/** Where the ground is rich the rock is crusted and stained the rust-ochre of the metal in it. */
const ORE_STAIN: Rgb = [0.8, 0.54, 0.17];
const CORALS: Rgb[] = [
	[0.95, 0.42, 0.5],
	[0.98, 0.62, 0.3],
	[0.75, 0.4, 0.85],
];
const FISHES: Rgb[] = [
	[1.0, 0.55, 0.15],
	[0.8, 0.86, 0.92],
	[0.95, 0.82, 0.25],
];
/**
 * Fish as they school out here, each dark along the back and silver-white beneath: a red-orange snapper; a silver one
 * with a yellow stripe down its side, as a yellowtail snapper has; and a yellow jack. The flank is the colour in `FISHES`.
 */
const FISH_BACKS: Rgb[] = [
	[0.62, 0.3, 0.18],
	[0.22, 0.34, 0.42],
	[0.3, 0.4, 0.5],
];

const REACH = 150;
const DEPTH = -9;
const hashed = (n: number) => {
	const v = Math.sin(n * 91.7 + 13.1) * 43758.5453;
	return v - Math.floor(v);
};
const floor = (x: number, z: number): number => DEPTH + 2.2 * Math.sin(x * 0.045 + 1) * Math.cos(z * 0.05) + 1.2 * Math.sin((x + z) * 0.11) + 2.4 * oreAt(x, z);

/** How deep the seabed lies under a point of the world: its height, below 0. */
export const floorAt = (x: number, z: number) => floor(x, z);

/** What can be built under the water. `only` names the one climate a build is sold in; without it, it is sold everywhere. */
export type SeabedId = "kelp" | "habitat" | "rig" | "foundation" | "coral" | "anchor";
export interface SeabedSpec {
	id: SeabedId;
	label: string;
	cost: number;
	only?: string;
}
export const SEABED: readonly SeabedSpec[] = [
	{ id: "kelp", label: "Kelp Farm", cost: 35, only: "north-swell" },
	{ id: "habitat", label: "Fish Habitat", cost: 50 },
	{ id: "rig", label: "Oil Rig", cost: 260, only: "north-swell" },
	{ id: "foundation", label: "Foundation", cost: 70 },
	{ id: "coral", label: "Coral Nursery", cost: 60, only: "lagoon" },
	{ id: "anchor", label: "Anchor", cost: 20 },
];

const STEEL: Rgb = [0.4, 0.44, 0.48];
const CONCRETE: Rgb = [0.6, 0.62, 0.62];
const BUOY: Rgb = [0.96, 0.7, 0.12];
const DARK: Rgb = [0.14, 0.15, 0.17];
const HAZARD: Rgb = [0.9, 0.7, 0.12];
const WHITE: Rgb = [0.92, 0.92, 0.9];
const KELP2: Rgb = [0.3, 0.52, 0.2];
const p = painted;
/** Paint that changes over a part, vertex by vertex: a fish's dark back, a coral's pale tips. */
const shaded = (geometry: THREE.BufferGeometry, paint: (x: number, y: number, z: number) => Rgb) => {
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	const at = flat.getAttribute("position");
	const tint = new Float32Array(at.count * 3);
	for (let i = 0; i < at.count; i++) tint.set(paint(at.getX(i), at.getY(i), at.getZ(i)), i * 3);
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	flat.deleteAttribute("uv");
	return flat;
};
/** Paint by face: each triangle wholly one colour, by where its middle is: grooves and patches that read as such. */
const faceted = (geometry: THREE.BufferGeometry, paint: (x: number, y: number, z: number) => Rgb) => {
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	const at = flat.getAttribute("position");
	const tint = new Float32Array(at.count * 3);
	for (let i = 0; i + 2 < at.count; i += 3) {
		const c = paint((at.getX(i) + at.getX(i + 1) + at.getX(i + 2)) / 3, (at.getY(i) + at.getY(i + 1) + at.getY(i + 2)) / 3, (at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2)) / 3);
		for (let k = 0; k < 3; k++) tint.set(c, (i + k) * 3);
	}
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	flat.deleteAttribute("uv");
	flat.computeVertexNormals();
	return flat;
};
const hashAt = (x: number, y: number, z: number, seed: number) => {
	const v = Math.sin(Math.round(x * 997) * 12.9898 + Math.round(y * 997) * 78.233 + Math.round(z * 997) * 37.719 + seed * 4.1) * 43758.5453;
	return v - Math.floor(v);
};
/**
 * A smooth shape knocked into a stone: each corner pushed out from the middle or in by up to `amount` of its distance,
 * the same wherever faces share a corner so it stays whole, and the faces left flat so it breaks the light as rock does.
 */
const rough = (geometry: THREE.BufferGeometry, amount: number, seed = 0) => {
	geometry.computeBoundingBox();
	const mid = geometry.boundingBox?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3();
	const at = geometry.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
		const k = 1 + amount * (2 * hashAt(x, y, z, seed) - 1);
		at.setXYZ(i, mid.x + (x - mid.x) * k, mid.y + (y - mid.y) * k, mid.z + (z - mid.z) * k);
	}
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	flat.computeVertexNormals();
	return flat;
};
/**
 * A fish about 0.45 long at `s` 1, nose toward +x: a deep body pressed thin from side to side (a jack's, a snapper's),
 * dark along the back, its colour on the flank and silver beneath, on a slim tail stock; a deeply forked tail, a fin
 * on the back and one under the tail stock. Kept to a hundred-odd triangles: a shoal has sixty of them. `kind` is one
 * of `FISHES`; the second has a yellow stripe down its side, as a yellowtail snapper has.
 */
const FISH_PROFILE = [
	[0.165, 0],
	[0.142, 0.044],
	[0.085, 0.072],
	[-0.005, 0.074],
	[-0.09, 0.044],
	[-0.155, 0.016],
	[-0.17, 0],
] as const;
const fishBody = (() => {
	const g = new THREE.LatheGeometry(
		FISH_PROFILE.map(([x, r]) => new THREE.Vector2(r, x)),
		8,
	);
	g.rotateZ(-Math.PI / 2);
	g.scale(1, 1, 0.42);
	g.deleteAttribute("uv");
	g.deleteAttribute("normal");
	const joined = mergeVertices(g, 1e-5);
	joined.computeVertexNormals();
	return joined;
})();
/** A flat fin from an outline in the x–y plane: drawn from both sides, being thin. */
const fishFin = (outline: readonly (readonly [number, number])[]) => new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), 1);
const FISH_TAIL = fishFin([
	[-0.155, 0.014],
	[-0.215, 0.05],
	[-0.285, 0.085],
	[-0.262, 0.045],
	[-0.222, 0.0],
	[-0.262, -0.045],
	[-0.285, -0.085],
	[-0.215, -0.05],
	[-0.155, -0.014],
]);
const FISH_DORSAL = fishFin([
	[0.05, 0.07],
	[0.01, 0.118],
	[-0.03, 0.1],
	[-0.09, 0.05],
]);
const FISH_ANAL = fishFin([
	[-0.04, -0.065],
	[-0.08, -0.085],
	[-0.12, -0.03],
]);
export const fishParts = (kind: number, s = 1) => {
	const [flank, back] = [FISHES[kind % FISHES.length] as Rgb, FISH_BACKS[kind % FISH_BACKS.length] as Rgb];
	const BELLY: Rgb = [0.9, 0.9, 0.86];
	const STRIPE: Rgb = [0.95, 0.8, 0.2];
	const striped = kind % FISHES.length === 1;
	const skin = (_x: number, y: number): Rgb => {
		const c = y > 0 ? blend(flank, back, ramp(0.01, 0.05, y)) : blend(flank, BELLY, ramp(-0.01, -0.05, y));
		return striped ? blend(c, STRIPE, ramp(0.022, 0.006, Math.abs(y - 0.008))) : c;
	};
	const fins = striped ? STRIPE : blend(back, flank, 0.3);
	return [shaded(fishBody.clone().scale(s, s, s), (x, y) => skin(x / s, y / s)), p(FISH_TAIL.clone().scale(s, s, s), fins), p(FISH_DORSAL.clone().scale(s, s, s), back), p(FISH_ANAL.clone().scale(s, s, s), blend(flank, BELLY, 0.5))];
};
/**
 * A shoal's fish, swimming: a wave runs down each from its nose, throwing the tail from side to side and the head
 * hardly at all, as fast as the fish is going round (`uSpin` is how fast the shoal turns, radians a second).
 */
const SCHOOLING = `
attribute vec3 aTint;
attribute vec4 aSwim;
uniform float uSpin;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	float s = aSwim.z;
	float beat = 6.2831853 * (uSpin * aSwim.w * uTime + fract(aSwim.w * 13.7));
	vec3 p = position;
	p.xz += aSwim.xy * (.03 - .1 * s + .2 * s * s) * sin(beat - 6. * s);
	vec4 w = modelMatrix * vec4(p, 1.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(modelMatrix) * normal);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** A fish of `kind` a metre or so long at `s` 1, turned and put somewhere: for the builds, where they keep to the reef. */
const swimmer = (x: number, y: number, z: number, kind: number, turn = 0, s = 1) => fishParts(kind, 0.3 * s).map((g) => g.rotateY(turn).translate(x, y, z));

/** Each build as parts standing on the seabed at height `y`, reaching up toward the surface at 0. */
const MAKERS: Record<SeabedId, (y: number) => THREE.BufferGeometry[]> = {
	// Lines of kelp grown on ropes between anchor blocks and marker buoys: fronds with blades, swaying out of line.
	kelp: (y) =>
		[-1.5, -0.5, 0.5, 1.5].flatMap((x, row) => [
			...[-1.6, 1.6].flatMap((z) => [p(box(0.34, 0.3, 0.34, x, y + 0.15, z), CONCRETE), p(box(0.1, 0.1, 0.1, x, y + 0.35, z), STEEL), p(beam([x, y + 0.3, z], [x, -1.2, z * 0.98], 0.03), DARK), p(beam([x, -1.2, z * 0.98], [x, -0.2, z], 0.02), DARK), p(blob(0.17, x, -0.12, z, [1, 1.2, 1]), BUOY), p(box(0.02, 0.3, 0.02, x, 0.12, z), DARK)]),
			p(box(0.04, 0.04, 3.2, x, -1.2, 0), STEEL),
			...[-1.2, -0.6, 0, 0.6, 1.2].flatMap((z, n) => {
				const long = 3.2 + ((n + row) % 3) * 0.7;
				const lean = 0.25 * Math.sin(n * 1.7 + row);
				return [
					p(beam([x, -1.2, z], [x + lean, -1.2 - long, z + 0.1], 0.07, 0.3), (n + row) % 2 ? WRACK : WRACK2),
					...[0.3, 0.55, 0.8].map((t, k) => p(new THREE.BoxGeometry(0.34, 0.05, 0.16).rotateZ(k % 2 ? 0.5 : -0.5).translate(x + lean * t + (k % 2 ? 0.16 : -0.16), -1.2 - long * t, z + 0.1 * t), WRACK2)),
				];
			}),
		]),
	// Reef domes for fish to shelter in, holes through them, coral started on top, and the first fish moved in.
	habitat: (y) =>
		[
			[0, 0, 0.9],
			[1.5, 0.5, 0.7],
			[-1.3, 0.9, 0.6],
			[0.4, -1.5, 0.75],
			[-1, -1.1, 0.55],
		].flatMap(([dx, dz, radius], n) => {
			const [x, z, r] = [dx as number, dz as number, radius as number];
			return [
				p(new THREE.SphereGeometry(r, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y, z), CONCRETE),
				...[0.4, 2.5, 4.4].map((a) => p(blob(r * 0.22, x + r * 0.78 * Math.cos(a), y + r * 0.45, z + r * 0.78 * Math.sin(a)), DARK)),
				p(blob(r * 0.2, x, y + r * 0.96, z), DARK),
				p(cone(0.24, 0.6, x + 0.3, y + r * 0.85 + 0.2, z, 5), CORALS[n % CORALS.length] as Rgb),
				p(cone(0.14, 0.4, x + 0.45, y + r * 0.7 + 0.15, z + 0.2, 5), CORALS[(n + 2) % CORALS.length] as Rgb),
				p(blob(0.2, x - 0.3, y + r * 0.8, z + 0.2, [1, 0.7, 1]), CORALS[(n + 1) % CORALS.length] as Rgb),
				...swimmer(x + r + 0.3, y + r * 0.6 + 0.2 * n, z - 0.2, n, n * 1.3, 0.8),
			];
		}),
	// A braced steel jacket from the seabed to a deck above the waves: quarters, a helideck, a derrick, a crane, a flare.
	rig: (y) => [
		...[-1, 1].flatMap((x) => [-1, 1].map((z) => p(taper(0.14, 0.2, 2.4 - y, x * 1.1, (2.4 + y) / 2, z * 1.1, 6), STEEL))),
		...[y + 2, y + 5, -1].flatMap((h) => [-1, 1].flatMap((s) => [p(box(2.3, 0.14, 0.14, 0, h, s * 1.1), STEEL), p(box(0.14, 0.14, 2.3, s * 1.1, h, 0), STEEL)])),
		...[
			[y + 2, y + 5],
			[y + 5, -1],
			[-1, 2.3],
		].flatMap(([lo, hi], n) => [-1, 1].flatMap((s) => [p(beam([(n % 2 ? 1 : -1) * 1.1, lo as number, s * 1.1], [(n % 2 ? -1 : 1) * 1.1, hi as number, s * 1.1], 0.09), STEEL), p(beam([s * 1.1, lo as number, (n % 2 ? 1 : -1) * 1.1], [s * 1.1, hi as number, (n % 2 ? -1 : 1) * 1.1], 0.09), STEEL)])),
		p(box(3.2, 0.4, 3.2, 0, 2.5, 0), HAZARD),
		p(box(3.3, 0.08, 3.3, 0, 2.74, 0), DARK),
		...[-1, 1].flatMap((s) => [p(box(3.3, 0.06, 0.06, 0, 3.1, s * 1.62), WHITE), p(box(0.06, 0.06, 3.3, s * 1.62, 3.1, 0), WHITE), ...[-1.62, 0, 1.62].flatMap((t) => [p(box(0.06, 0.34, 0.06, t, 2.94, s * 1.62), WHITE), p(box(0.06, 0.34, 0.06, s * 1.62, 2.94, t), WHITE)])]),
		// Quarters, with a helideck on the roof.
		p(box(1.3, 0.9, 1.1, -0.8, 3.2, -0.8), WHITE),
		p(box(1.32, 0.16, 0.9, -0.8, 3.3, -0.8), WINDOW),
		p(box(0.9, 0.16, 1.12, -0.8, 3.3, -0.8), WINDOW),
		p(post(0.75, 0.08, -0.9, 3.72, -0.9, 8), DARK),
		p(post(0.8, 0.04, -0.9, 3.7, -0.9, 8), HAZARD),
		p(box(0.5, 0.02, 0.1, -0.9, 3.77, -0.9), WHITE),
		...[-0.2, 0.2].map((dx) => p(box(0.1, 0.02, 0.6, -0.9 + dx, 3.77, -0.9), WHITE)),
		// The derrick, in lattice, and the drill string down through the deck.
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(beam([0.7 + sx * 0.5, 2.78, 0.5 + sz * 0.5], [0.7 + sx * 0.08, 5.8, 0.5 + sz * 0.08], 0.07), STEEL))),
		...[3.6, 4.4, 5.2].map((h) => p(box(1.06 - (h - 2.78) * 0.28, 0.05, 1.06 - (h - 2.78) * 0.28, 0.7, h, 0.5), DARK)),
		p(box(0.3, 0.14, 0.3, 0.7, 5.85, 0.5), DARK),
		p(box(0.14, 0.14, 0.14, 0.7, 6, 0.5), LAMP),
		p(post(0.06, 5.6 - y, 0.7, (5.6 + y) / 2, 0.5, 6), DARK),
		// A crane, a flare boom out over the water, tanks.
		p(post(0.12, 0.7, 1.2, 3.1, -1.1, 6), HAZARD),
		p(box(0.3, 0.26, 0.3, 1.2, 3.55, -1.1), WHITE),
		p(beam([1.2, 3.6, -1.1], [2.6, 4.5, -1.6], 0.08), HAZARD),
		p(beam([2.6, 4.5, -1.6], [2.6, 3.3, -1.6], 0.02), DARK),
		p(beam([-1.5, 2.8, 1.5], [-2.9, 4.3, 2.9], 0.08), STEEL),
		p(beam([-1.5, 2.8, 1.2], [-2.2, 3.5, 2.2], 0.05), STEEL),
		p(cone(0.2, 0.6, -2.9, 4.65, 2.9, 6), LAMP),
		p(post(0.3, 0.6, 0.2, 3.05, -1.1, 8), WHITE),
		p(post(0.3, 0.6, -0.9, 3.05, 1), [0.75, 0.2, 0.16]),
	],
	// Piles driven into the seabed and tied to the deck above: it will not be moved.
	foundation: (y) => [
		p(post(0.34, -0.5 - y, 0, (y - 0.5) / 2, 0, 8), CONCRETE),
		...[y + 1.6, (y - 0.5) / 2, -1.6].map((h) => p(post(0.4, 0.16, 0, h, 0, 8), STEEL)),
		...[0, 1, 2].flatMap((n) => {
			const [x, z] = [0.62 * Math.cos(n * 2.09), 0.62 * Math.sin(n * 2.09)];
			return [p(post(0.12, -0.5 - y, x, (y - 0.5) / 2, z, 6), STEEL), p(beam([x, y + 0.5, z], [0, y + 1.6, 0], 0.07), STEEL), p(beam([x, -1.6, z], [0, (y - 0.5) / 2, 0], 0.05), STEEL), p(box(0.3, 0.14, 0.3, x * 1.2, y + 0.57, z * 1.2), DARK)];
		}),
		p(post(1, 0.5, 0, y + 0.25, 0, 8), CONCRETE),
		p(post(1.1, 0.12, 0, y + 0.06, 0, 8), [0.48, 0.5, 0.5]),
		p(post(0.8, 0.14, 0, -0.62, 0, 8), STEEL),
		p(post(0.84, 0.05, 0, -0.62, 0, 8), HAZARD),
	],
	// Coral grown on tables and rope trees until it is fit to plant out, tended by the fish it draws.
	coral: (y) => [
		...[
			[-1.1, -0.6, 0],
			[1.0, 0.7, 0.5],
		].flatMap(([tx, tz, turn], t) =>
			[
				...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.07, 0.7, 0.07, sx * 0.8, 0.35, sz * 0.4), WHITE))),
				...[-1, 1].flatMap((s) => [p(box(1.7, 0.06, 0.06, 0, 0.7, s * 0.4), WHITE), p(box(0.06, 0.06, 0.86, s * 0.8, 0.7, 0), WHITE)]),
				...[-0.4, 0, 0.4].map((x) => p(box(0.03, 0.03, 0.8, x, 0.7, 0), STEEL)),
				...Array.from({ length: 10 }, (_, n) => {
					const [x, z] = [-0.68 + (n % 5) * 0.34, n < 5 ? -0.2 : 0.2];
					const tint = NURSERY[(n + t * 2) % NURSERY.length] as Rgb;
					const s = 0.8 + 0.5 * hashed(n + t * 9);
					return n % 3 === 0
						? [p(blob(0.14 * s, x, 0.8, z, [1, 0.7, 1]), tint)]
						: n % 3 === 1
							? [p(cone(0.1 * s, 0.34 * s, x, 0.73 + 0.17 * s, z, 5), tint), p(cone(0.06 * s, 0.22 * s, x + 0.08, 0.73 + 0.11 * s, z + 0.05, 4), tint)]
							: [p(box(0.04, 0.26 * s, 0.04, x, 0.73 + 0.13 * s, z), tint), p(new THREE.BoxGeometry(0.04, 0.16 * s, 0.04).rotateZ(0.7).translate(x + 0.06, 0.8 + 0.1 * s, z), tint), p(new THREE.BoxGeometry(0.04, 0.14 * s, 0.04).rotateX(0.7).translate(x, 0.84 + 0.1 * s, z + 0.05), tint)];
				}).flat(),
			].map((g) => g.rotateY(turn as number).translate(tx as number, y, tz as number)),
		),
		// Rope trees: a mast with arms, fragments of coral hanging from them, held up by a float.
		...[
			[-0.9, 1.3],
			[1.3, -1.1],
			[0.1, -1.6],
		].flatMap(([x, z], t) => [
			p(box(0.3, 0.2, 0.3, x as number, y + 0.1, z as number), CONCRETE),
			p(box(0.05, 1.9, 0.05, x as number, y + 1.05, z as number), WHITE),
			p(blob(0.14, x as number, y + 2.1, z as number), BUOY),
			...[0.7, 1.15, 1.6].flatMap((h, n) => [
				p(new THREE.BoxGeometry(0.9, 0.035, 0.035).rotateY(n * 1.05 + t).translate(x as number, y + h, z as number), WHITE),
				...[-0.38, -0.14, 0.14, 0.38].map((d, k) => p(box(0.07, 0.2, 0.07, (x as number) + d * Math.cos(n * 1.05 + t), y + h - 0.16, (z as number) - d * Math.sin(n * 1.05 + t)), NURSERY[(n + k + t) % NURSERY.length] as Rgb)),
			]),
		]),
		// A marker line to the surface, and fish come to look.
		p(beam([0, y + 0.2, 0.2], [0.2, -0.2, 0.3], 0.03), DARK),
		p(box(0.4, 0.2, 0.4, 0, y + 0.1, 0.2), CONCRETE),
		p(blob(0.2, 0.2, -0.12, 0.3, [1, 1.2, 1]), [0.95, 0.42, 0.5]),
		...[0, 1, 2, 3].flatMap((n) => swimmer(1.6 * Math.cos(n * 1.1 + 0.4), y + 1.1 + 0.35 * n, 1.6 * Math.sin(n * 1.1 + 0.4), n, -n * 1.1 - 2, 0.5)),
	],
	// A mooring: a concrete sinker with a ring, a length of chain up to a pickup buoy just under the deck it holds.
	anchor: (y) => [
		p(box(0.9, 0.5, 0.9, 0.5, y + 0.25, 0.4), CONCRETE),
		p(box(1.0, 0.1, 1.0, 0.5, y + 0.05, 0.4), [0.48, 0.5, 0.5]),
		p(box(0.16, 0.2, 0.16, 0.5, y + 0.6, 0.4), STEEL),
		// The chain lies along the bottom a little way, then rises: drawn as short dark links.
		...Array.from({ length: 5 }, (_, n) => p(box(0.16, 0.07, 0.1, 0.5 - 0.1 * n, y + 0.1 + 0.05 * (n % 2), 0.9 + 0.22 * n), DARK)),
		...Array.from({ length: 14 }, (_, n) => {
			const [u, v] = [n / 14, (n + 1) / 14];
			const at = (t: number): [number, number, number] => [0.1 * (1 - t) ** 2, y + 0.2 + (-0.75 - y - 0.2) * t ** 1.5, 1.8 * (1 - t) ** 2];
			return p(beam(at(u), at(v), n % 2 ? 0.06 : 0.09, n % 2 ? 0.09 : 0.06), n % 2 ? DARK : STEEL);
		}),
		p(blob(0.2, 0, -0.72, 0, [1, 1.1, 1]), BUOY),
		p(post(0.24, 0.05, 0, -0.72, 0, 8), DARK),
	],
};
/** What a nursery grows: brighter than the wild reef. */
const NURSERY: Rgb[] = [
	[0.98, 0.45, 0.55],
	[1.0, 0.68, 0.25],
	[0.72, 0.42, 0.92],
	[0.3, 0.85, 0.75],
	[0.98, 0.9, 0.4],
];

// ---------------------------------------------------------------------------------------------------------------
// The bottom at a diver's scale. None of this changes `floorAt`: the ground's paint and its ripples (which only ever
// stand a hand's breadth above the true floor) and everything growing and lying on it are there to be looked at.
// ---------------------------------------------------------------------------------------------------------------

const lattice = (x: number, z: number, seed: number) => {
	const v = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453;
	return v - Math.floor(v);
};
/** Smooth noise, 0 to 1. */
const noise = (x: number, z: number, seed = 0) => {
	const [ix, iz] = [Math.floor(x), Math.floor(z)];
	const [fx, fz] = [x - ix, z - iz];
	const [ux, uz] = [fx * fx * (3 - 2 * fx), fz * fz * (3 - 2 * fz)];
	const [a, b, c, d] = [lattice(ix, iz, seed), lattice(ix + 1, iz, seed), lattice(ix, iz + 1, seed), lattice(ix + 1, iz + 1, seed)];
	return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
};
const ramp = (lo: number, hi: number, v: number) => {
	const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
	return t * t * (3 - 2 * t);
};
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const GRIT: Rgb = [0.74, 0.74, 0.62];
const MAT: Rgb = [0.2, 0.36, 0.24];
/** The short olive weed that furs the tops of rocks. */
const TURF: Rgb = [0.26, 0.3, 0.16];
const PALE_SAND: Rgb = [0.78, 0.78, 0.64];
const DARK_SAND: Rgb = [0.4, 0.46, 0.42];
/** What the ground is at a point: how much of it is bare rock, shell grit, a mat of weed; and the sand's ripples (-1 trough to 1 crest). */
/** Rock come down from the land onto the floor, 0 to 1 at a point of the world: the foot of a karst tower. Set by the scenery. */
let footing: (x: number, z: number) => number = () => 0;
/** Tells the seabed where the land's rock lies on the floor, so that what lives on rock (and the reef's fish) keeps to it. */
export const rockAround = (at: (x: number, z: number) => number) => {
	footing = at;
};
const groundAt = (x: number, z: number) => {
	const ore = oreAt(x, z);
	const rock = Math.max(ramp(0.55, 0.7, ore), ramp(0.66, 0.8, noise(x * 0.09, z * 0.09, 3)), footing(x, z));
	const silt = ramp(0.35, 0.7, noise(x * 0.06, z * 0.06, 1));
	const grit = ramp(0.68, 0.85, noise(x * 0.5, z * 0.5, 5)) * (1 - rock);
	const mat = ramp(0.62, 0.8, noise(x * 0.3, z * 0.3, 7) * 0.7 + 0.3 * fishAt(x, z)) * (1 - rock);
	// Ripples run across the set of the swell, bending a little, and die out on rock and under weed.
	const bend = noise(x * 0.13, z * 0.13, 9) * 5;
	const ripple = Math.sin((x * 0.8 + z * 0.6) * 7 + bend) * (1 - rock) * (1 - mat) * (0.4 + 0.6 * (1 - silt));
	return { ore, rock, silt, grit, mat, ripple };
};
/** The ground's paint at a point, and how far its surface stands above the true floor (never more than 0.09). */
const surfaceAt = (x: number, z: number): { paint: Rgb; lift: number } => {
	const g = groundAt(x, z);
	let paint = blend(blend(PALE_SAND, DARK_SAND, 0.5 - 0.5 * g.ripple), SILT, g.silt * 0.6);
	paint = blend(paint, GRIT, g.grit * 0.7);
	paint = blend(paint, MAT, g.mat * 0.8);
	// Rock is dark and broken; where the ground is rich it is stained in broad blotches the rust-ochre of the metal in
	// it (broad, so the coarse ground far off shows them as well as the fine ground near), and nodules lie about on it.
	const broken = noise(x * 1.9, z * 1.9, 11);
	paint = blend(paint, blend(ROCK, [0.34, 0.37, 0.38], broken), g.rock);
	paint = blend(paint, ORE_STAIN, 0.7 * ramp(0.55, 0.78, g.ore) * ramp(0.42, 0.72, noise(x * 0.16, z * 0.16, 13)));
	const lift = 0.02 + 0.02 * (g.ripple + 1) + 0.05 * g.rock * broken + 0.02 * g.mat;
	return { paint, lift };
};

/** Branching coral: forking round branches from a point, toward `tip` at their ends. */
const thicket = (x: number, z: number, s: number, stem: Rgb, tip: Rgb, seed: number) =>
	[0, 1, 2, 3, 4, 5].flatMap((n) => {
		const [lean, turn, long] = [0.3 + 0.3 * Math.sin(n * 2.2 + seed), n * 1.15 + seed, (0.75 - 0.06 * n) * s];
		const paint = (_x: number, y: number): Rgb => blend(stem, tip, ramp(long * 0.5, long, y));
		return [shaded(new THREE.CylinderGeometry(0.03 * s, 0.05 * s, long, 5).translate(0, long / 2, 0).rotateZ(lean).rotateY(turn).translate(x, 0, z), paint), shaded(new THREE.CylinderGeometry(0.022 * s, 0.035 * s, long * 0.5, 4).translate(0, long * 0.25, 0).rotateZ(lean - 0.7).translate(-Math.sin(lean) * long * 0.5, Math.cos(lean) * long * 0.5, 0).rotateY(turn).translate(x, 0, z), (_x2, y) => blend(stem, tip, ramp(long * 0.5, long * 0.85, y)))];
	});
/** A coral head, of two makes: a mixed head, and a thicket of branching coral with fans. */
const bommie = (make: number) => {
	const parts: THREE.BufferGeometry[] = [painted(rough(blob(0.5, 0, 0.1, 0, [1, 0.6, 0.9], 8, 5), 0.18, 21 + make), [0.46, 0.43, 0.36])];
	const lift = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);
	if (make === 0) {
		// A table coral on its stem, its rim pale where it grows.
		parts.push(painted(new THREE.CylinderGeometry(0.05, 0.08, 0.22, 6).translate(-0.14, 0.46, 0.05), [0.5, 0.46, 0.3]), shaded(new THREE.CylinderGeometry(0.33, 0.28, 0.05, 10).translate(-0.14, 0.58, 0.05), (x, _y, z) => (Math.hypot(x + 0.14, z - 0.05) > 0.27 ? [0.92, 0.88, 0.62] : [0.62, 0.6, 0.32])));
		parts.push(shaded(blob(0.2, 0.26, 0.38, -0.12, [1, 0.75, 1], 8, 5), (x, _y, z) => (Math.sin(x * 60 + z * 40) > 0 ? [0.86, 0.72, 0.32] : [0.56, 0.62, 0.28])));
		parts.push(...thicket(0.2, 0.25, 0.32, [0.62, 0.38, 0.6], [1, 0.62, 0.86], 1).map((g) => lift(g, 0.32)));
		parts.push(...thicket(-0.3, -0.2, 0.26, [0.45, 0.5, 0.62], [0.55, 0.82, 1], 2).map((g) => lift(g, 0.24)));
		// A plate coral jutting from the side.
		parts.push(painted(new THREE.CylinderGeometry(0.18, 0.15, 0.03, 8).rotateZ(0.35).translate(0.38, 0.22, 0.18), [0.95, 0.55, 0.3]));
		// Sea whips: thin stems standing up, red and purple.
		for (let n = 0; n < 4; n++) parts.push(painted(beam([-0.05 + 0.08 * n, 0.4, -0.3 + 0.04 * n], [-0.08 + 0.1 * n + 0.06 * Math.sin(n * 2), 0.92 - 0.06 * n, -0.36 + 0.05 * n], 0.018, 0.018), n % 2 ? [0.8, 0.22, 0.3] : [0.62, 0.25, 0.7]));
		parts.push(painted(new THREE.CylinderGeometry(0.07, 0.06, 0.24, 7, 1, true).translate(0.05, 0.5, 0.32), [0.98, 0.78, 0.22]), painted(new THREE.CircleGeometry(0.06, 7).rotateX(-Math.PI / 2).translate(0.05, 0.58, 0.32), [0.2, 0.1, 0.1]));
	} else {
		// A thicket of branching coral over the whole head, in two colours, with fans and a barrel sponge.
		parts.push(...thicket(0, 0, 0.5, [0.7, 0.55, 0.3], [0.98, 0.92, 0.7], 0).map((g) => lift(g, 0.36)));
		parts.push(...thicket(0.26, -0.18, 0.34, [0.35, 0.5, 0.6], [0.5, 0.92, 0.95], 3).map((g) => lift(g, 0.24)));
		parts.push(...thicket(-0.25, 0.2, 0.3, [0.6, 0.3, 0.5], [0.98, 0.5, 0.75], 5).map((g) => lift(g, 0.22)));
		for (const [x, z, a, k] of [
			[-0.3, -0.2, 0.4, 0],
			[0.3, 0.25, 2.1, 1],
		] as const)
			parts.push(painted(new THREE.CircleGeometry(0.24, 9, 0, Math.PI).scale(1, 1.2, 1).rotateY(a).translate(x, 0.24, z), k ? [0.78, 0.3, 0.42] : [0.6, 0.3, 0.7]));
		parts.push(painted(new THREE.CylinderGeometry(0.13, 0.09, 0.26, 8, 1, true).translate(0.34, 0.3, -0.2), [0.7, 0.42, 0.26]), painted(new THREE.CircleGeometry(0.11, 8).rotateX(-Math.PI / 2).translate(0.34, 0.4, -0.2), [0.22, 0.12, 0.08]));
	}
	return parts;
};
/** A plumose anemone in its colour: a column a unit tall, crowned with frilled lobes. */
const plumose = (column: Rgb, crown: Rgb) => [
	painted(new THREE.CylinderGeometry(0.15, 0.22, 0.85, 6, 1, true).translate(0, 0.42, 0), column),
	painted(new THREE.CylinderGeometry(0.3, 0.15, 0.12, 6).translate(0, 0.9, 0), crown),
	...Array.from({ length: 4 }, (_, n) => painted(blob(0.15, 0.17 * Math.cos(n * 1.57 + 0.4), 0.98 + 0.04 * Math.sin(n * 2), 0.17 * Math.sin(n * 1.57 + 0.4), [1, 0.5, 1], 5, 2), crown)),
];
/** Plumose anemones crowding a patch of rock: a clump of them, tall and short, a unit across and a unit tall at most. */
const plumeField = (column: Rgb, crown: Rgb) =>
	[
		[0, 0, 1],
		[0.3, 0.12, 0.7],
		[-0.22, 0.25, 0.8],
		[0.1, -0.32, 0.55],
		[-0.3, -0.18, 0.6],
	].flatMap(([x, z, h]) => plumose(column, crown).map((g) => g.scale(0.45 * (h as number), h as number, 0.45 * (h as number)).translate(x as number, 0, z as number)));
/** Unit pieces of what grows and lies on the bottom, each about its own foot. */
const DECOR = {
	// Boulders and slabs knocked rough, faceted as broken stone is, with weed on the top of the big one.
	rock: () => [painted(rough(blob(0.5, 0, 0.16, 0, [1, 0.6, 0.85], 7, 5), 0.22, 1), ROCK), painted(rough(blob(0.3, 0.3, 0.1, 0.2, [1, 0.6, 1], 6, 4), 0.25, 2), [0.3, 0.33, 0.35]), painted(rough(blob(0.2, -0.1, 0.3, -0.05, [1, 0.5, 1], 5, 3), 0.2, 3), TURF)],
	// A ledge: slabs lying one on another, weed along the top.
	ledge: () => [painted(rough(new THREE.BoxGeometry(1, 0.16, 0.6, 4, 2, 3).translate(0, 0.08, 0), 0.2, 4), ROCK), painted(rough(new THREE.BoxGeometry(0.8, 0.14, 0.5, 3, 2, 2).rotateY(0.2).translate(0.08, 0.22, 0.03), 0.22, 5), [0.3, 0.33, 0.35]), painted(rough(new THREE.BoxGeometry(0.5, 0.1, 0.36, 2, 2, 2).rotateY(-0.3).translate(-0.1, 0.33, 0), 0.22, 6), ROCK), painted(rough(new THREE.BoxGeometry(0.4, 0.02, 0.28, 2, 1, 2).rotateY(-0.3).translate(-0.1, 0.385, 0), 0.2, 7), TURF)],
	// Nodules: lumps of metal ore lying loose on rich ground, black-brown, crusted rust and ochre on top.
	nodule: () =>
		[
			[0, 0, 0.5],
			[0.6, 0.2, 0.35],
			[-0.45, 0.4, 0.3],
			[0.2, -0.6, 0.28],
		].map(([x, z, r], n) => shaded(rough(blob(r as number, x as number, (r as number) * 0.5, z as number, [1.2, 0.7, 1], 6, 4), 0.28, 10 + n), (_x, y) => blend([0.12, 0.1, 0.08], ORE_STAIN, ramp(0.45, 0.8, y / (r as number))))),
	weed: () => [0, 1.05, 2.1].flatMap((a, n) => [painted(new THREE.ConeGeometry(0.07, 1 - n * 0.2, 3).scale(1, 1, 0.2).rotateZ(0.12 * (n - 1)).rotateY(a).translate(0.05 * Math.cos(a), 0.5 - n * 0.1, 0.05 * Math.sin(a)), n === 1 ? KELP2 : KELP)]),
	redweed: () => [0, 1.6, 3.2, 4.6].map((a, n) => painted(new THREE.ConeGeometry(0.1, 0.7 + 0.1 * n, 3).scale(1, 1, 0.25).rotateZ(0.3).rotateY(a).translate(0.08 * Math.cos(a), 0.36, 0.08 * Math.sin(a)), n % 2 ? [0.5, 0.2, 0.22] : [0.62, 0.3, 0.2])),
	shell: () => [painted(blob(0.5, 0, 0.14, 0, [1, 0.4, 0.8], 5, 3), GRIT), painted(blob(0.3, 0.5, 0.1, 0.4, [1, 0.4, 0.8], 5, 3), [0.9, 0.8, 0.74])],
	star: () => [0, 1, 2, 3, 4].map((n) => painted(new THREE.ConeGeometry(0.16, 0.5, 4).scale(1, 1, 0.35).rotateX(Math.PI / 2).translate(0, 0.04, 0.24).rotateY(n * 1.2566), n % 2 ? [0.95, 0.5, 0.2] : [0.9, 0.42, 0.18])),
	urchin: () => [painted(blob(0.3, 0, 0.26, 0, [1, 0.8, 1], 6, 4), [0.12, 0.1, 0.16]), ...[0, 1, 2, 3, 4, 5, 6].map((n) => painted(new THREE.ConeGeometry(0.03, 0.5, 3).translate(0, 0.45, 0).rotateX(0.9 * ((n % 3) - 1) + 0.3).rotateY(n * 0.9), [0.2, 0.16, 0.26]))],
	// Corals. Staghorn: round branches that fork like antlers, golden brown with the growing tips pale.
	stag: () =>
		[0, 1, 2, 3, 4].flatMap((n) => {
			const [lean, turn, long] = [0.35 + 0.25 * Math.sin(n * 2.2), n * 1.3, 0.75 - 0.08 * n];
			const tip = (_x: number, y: number): Rgb => blend([0.62, 0.46, 0.26], [0.95, 0.9, 0.78], ramp(long * 0.6, long, y));
			const fork = 0.5 * long;
			return [
				shaded(new THREE.CylinderGeometry(0.03, 0.06, long, 5).translate(0, long / 2, 0).rotateZ(lean).rotateY(turn), tip),
				shaded(
					new THREE.CylinderGeometry(0.025, 0.04, long * 0.5, 4)
						.translate(0, long * 0.25, 0)
						.rotateZ(lean - 0.7)
						.translate(-Math.sin(lean) * fork, Math.cos(lean) * fork, 0)
						.rotateY(turn),
					(_x, y) => blend([0.62, 0.46, 0.26], [0.95, 0.9, 0.78], ramp(fork + long * 0.2, fork + long * 0.45, y)),
				),
			];
		}),
	// A brain coral: a mound in the dull greens and tans real ones are, on a skirt of dead rock.
	brain: (fine = true) => [faceted(blob(0.5, 0, 0.3, 0, [1, 0.72, 1], fine ? 11 : 7, fine ? 6 : 4), (x, _y, z) => (Math.sin(x * 30 + Math.sin(z * 9) * 3) > 0 ? [0.9, 0.74, 0.32] : [0.48, 0.38, 0.16])), faceted(blob(0.3, 0.42, 0.18, 0.2, [1, 0.72, 1], fine ? 8 : 6, fine ? 5 : 3), (x, _y, z) => (Math.sin(z * 34 + Math.sin(x * 11) * 3) > 0 ? [0.62, 0.82, 0.42] : [0.28, 0.42, 0.2])), painted(blob(0.52, 0, 0.04, 0, [1.1, 0.2, 1.1], 7, 3), ROCK)],
	// A coral head: a mound of old reef rock grown over by every kind of coral at once. A table coral spread flat on its
	// stem, a grooved brain coral, thickets of branching coral bright at the tips, a plate coral, sea whips, a sponge.
	bommie: () => bommie(0),
	bommie2: () => bommie(1),
	// A boulder of cold water: dark rock crusted pink with coralline weed, plumose anemones and dead man's fingers on it,
	// green urchins in its cracks, a yellow sponge.
	boulder: () => [
		painted(rough(blob(0.5, 0, 0.16, 0, [1, 0.62, 0.85], 8, 5), 0.2, 31), [0.26, 0.28, 0.3]),
		shaded(rough(blob(0.47, 0.02, 0.22, 0.02, [0.95, 0.5, 0.8], 7, 4), 0.2, 32), (x, y, z) => (y > 0.3 && Math.sin(x * 17 + z * 11) > -0.2 ? [0.82, 0.48, 0.55] : [0.3, 0.33, 0.33])),
		...[
			[-0.12, 0.42, 0.05, 0],
			[0.15, 0.4, -0.1, 1],
			[0.05, 0.44, 0.18, 0],
		].flatMap(([x, y, z, k]) => plumose(k ? [0.95, 0.6, 0.36] : [0.94, 0.92, 0.88], k ? [1, 0.72, 0.45] : [0.99, 0.97, 0.93]).map((g) => g.scale(0.28, 0.32, 0.28).translate(x as number, y as number, z as number))),
		...[0, 1, 2].map((n) => painted(blob(0.07, 0.3 + 0.05 * n, 0.32 + 0.06 * n, 0.18 - 0.07 * n, [0.8, 1.6, 0.8], 5, 3), [0.98, 0.62, 0.3])),
		...[
			[0.38, 0.12, 0.2],
			[-0.3, 0.14, -0.25],
		].flatMap(([x, y, z]) => [painted(blob(0.07, x as number, y as number, z as number, [1, 0.7, 1], 6, 3), [0.32, 0.45, 0.22]), ...[0, 1, 2, 3, 4, 5].map((n) => painted(new THREE.ConeGeometry(0.012, 0.1, 3).translate(0, 0.05, 0).rotateX(0.9 * ((n % 3) - 1) + 0.2).rotateY(n * 1.05).translate(x as number, y as number, z as number), [0.42, 0.55, 0.3]))]),
		painted(blob(0.12, -0.28, 0.3, 0.15, [1.3, 0.6, 1], 6, 3), [0.95, 0.82, 0.3]),
	],
	// A sea fan: one flat lace of branches standing across the current, purple, the branches a darker vein in it.
	fan: () => {
		const lace = new THREE.CircleGeometry(0.5, 11, 0, Math.PI);
		const at = lace.getAttribute("position");
		for (let i = 0; i < at.count; i++) {
			const [x, y] = [at.getX(i), at.getY(i)];
			// A gently lobed edge, taller than it is wide.
			const k = 0.9 + 0.1 * Math.sin(Math.atan2(y, x) * 7 + 1);
			if (Math.hypot(x, y) > 0.01) at.setXY(i, x * k, y * k * 1.15);
		}
		const [LACE, VEIN]: [Rgb, Rgb] = [
			[0.56, 0.28, 0.6],
			[0.42, 0.18, 0.46],
		];
		// Two faces back to back, a hair apart, so it shows from either side.
		const sheet = painted(lace.translate(0, 0.08, 0.004), LACE);
		const back = sheet.clone().rotateY(Math.PI);
		const veins = [-1.15, -0.6, 0, 0.6, 1.15].flatMap((a, n) => [
			painted(beam([0, 0.06, 0], [0.3 * Math.sin(a), 0.08 + 0.4 * Math.cos(a), 0], 0.016, 0.03), VEIN),
			painted(beam([0.3 * Math.sin(a), 0.08 + 0.4 * Math.cos(a), 0], [0.44 * Math.sin(a + (n % 2 ? 0.2 : -0.2)), 0.08 + 0.52 * Math.cos(a + (n % 2 ? 0.2 : -0.2)), 0], 0.012, 0.026), VEIN),
		]);
		return [sheet, back, ...veins, painted(box(0.06, 0.12, 0.05, 0, 0.04, 0), VEIN)];
	},
	// Kelp: a brown stipe a unit tall, stretched to its height, with long blades streaming up off it, each from its float.
	kelp: () => [
		painted(box(0.03, 1, 0.03, 0, 0.5, 0), [0.32, 0.26, 0.1]),
		...[0.12, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.9].flatMap((y, n) => {
			const side = n % 2 ? 1 : -1;
			return [
				painted(beam([0, y, 0], [side * 0.07, y + 0.15, 0], 0.05, 0.008).rotateY(n * 1.9), n % 3 ? WRACK : WRACK2),
				painted(new THREE.OctahedronGeometry(0.022, 0).scale(1, 1.3, 1).translate(0, y, 0).rotateY(n * 1.9), [0.55, 0.47, 0.18]),
			];
		}),
	],
	// Something small adrift in the water, to swim past.
	mote: () => [painted(new THREE.OctahedronGeometry(0.5, 0), [0.75, 0.85, 0.85])],
	// A sea anemone of warm water: a stout magenta column, an oral disc, a crown of green tentacles pale at their tips.
	anemone: () => [
		painted(new THREE.CylinderGeometry(0.3, 0.36, 0.3, 8).translate(0, 0.15, 0), [0.78, 0.16, 0.42]),
		painted(new THREE.CylinderGeometry(0.4, 0.3, 0.06, 8).translate(0, 0.32, 0), [0.62, 0.56, 0.3]),
		...Array.from({ length: 22 }, (_, n) => {
			const outer = n < 12;
			const a = (outer ? n / 12 : (n - 12) / 10) * Math.PI * 2 + (outer ? 0 : 0.3);
			const ring = outer ? 0.34 : 0.18;
			return shaded(
				new THREE.ConeGeometry(0.05, 0.42, 4, 2)
					.translate(0, 0.21, 0)
					.rotateZ(-(outer ? 0.95 : 0.45))
					.rotateY(-a)
					.translate(ring * Math.cos(a), 0.33, ring * Math.sin(a)),
				(_x, y) => blend([0.5, 0.6, 0.3], [0.9, 0.93, 0.62], ramp(0.48, 0.66, y)),
			);
		}),
	],
	// Plumose anemones, of cold water: a smooth column, and a crown frilled into lobes. White, or orange.
	plumose: () => plumeField([0.94, 0.92, 0.88], [0.99, 0.97, 0.93]),
	plumoseOrange: () => plumeField([0.95, 0.6, 0.36], [1, 0.72, 0.45]),
	// A giant clam set into the reef, its wavy shell open and its mantle spread to the sun: blue, green, flecked.
	clam: () => [
		...[1, -1].map((s) => shaded(blob(0.5, 0, 0.16, s * 0.1, [1, 0.42, 0.34], 9, 4), (x) => (Math.sin(x * 28) > 0 ? [0.86, 0.84, 0.76] : [0.7, 0.68, 0.6]))),
		shaded(blob(0.46, 0, 0.26, 0, [1, 0.16, 0.3], 9, 3), (x, _y, z) => (Math.sin(x * 34 + z * 20) > 0.4 ? [0.35, 0.9, 0.85] : [0.1, 0.4, 0.78])),
	],
	// Turtle grass: a tuft of long flat blades.
	seagrass: () => Array.from({ length: 6 }, (_, n) => painted(new THREE.PlaneGeometry(0.07, 1, 1, 3).translate(0, 0.5, 0).rotateZ(0.18 * Math.sin(n * 2.1)).rotateY(n * 0.9).translate(0.12 * Math.cos(n * 2.4), 0, 0.12 * Math.sin(n * 2.4)), n % 2 ? [0.26, 0.5, 0.2] : [0.36, 0.58, 0.24])),
	// Tube sponges: open pipes standing up, purple and yellow, dark down inside.
	tubes: () =>
		[
			[0, 0, 0.72, 0.14, 0],
			[0.22, 0.1, 0.5, 0.11, 1],
			[-0.16, 0.16, 0.44, 0.1, 0],
		].flatMap(([x, z, h, r, k]) => [painted(new THREE.CylinderGeometry(r as number, (r as number) * 0.85, h as number, 7, 1, true).translate(x as number, (h as number) / 2, z as number), k ? [0.95, 0.78, 0.25] : [0.58, 0.3, 0.66]), painted(new THREE.CircleGeometry((r as number) * 0.85, 7).rotateX(-Math.PI / 2).translate(x as number, (h as number) - 0.06, z as number), [0.16, 0.08, 0.16])]),
	// Breadcrumb sponge crusting cold rock: soft yellow lumps with dark vents.
	crumb: () => [painted(blob(0.42, 0, 0.12, 0, [1.2, 0.4, 1], 7, 4), [0.92, 0.8, 0.3]), painted(blob(0.26, 0.32, 0.1, 0.22, [1, 0.5, 1], 6, 3), [0.95, 0.66, 0.24]), ...[0, 1, 2].map((n) => painted(blob(0.05, -0.15 + n * 0.16, 0.27 - 0.04 * n, 0.05 * n, [1, 0.4, 1], 5, 2), [0.3, 0.22, 0.12]))],
	// A cushion star: thick, five-sided and puffed up, red with pale knobs.
	cushion: () => [painted(new THREE.CylinderGeometry(0.42, 0.5, 0.18, 5).translate(0, 0.09, 0), [0.82, 0.3, 0.14]), painted(new THREE.ConeGeometry(0.42, 0.16, 5).translate(0, 0.26, 0), [0.88, 0.36, 0.16]), ...Array.from({ length: 10 }, (_, n) => painted(blob(0.05, 0.28 * Math.cos((n / 10) * Math.PI * 2), 0.2, 0.28 * Math.sin((n / 10) * Math.PI * 2), [1, 0.7, 1], 4, 2), [0.98, 0.78, 0.45]))],
};
type Decor = keyof typeof DECOR;
/** How many of each can be near at once. */
const ROOM: Record<Decor, number> = { rock: 220, ledge: 40, nodule: 160, weed: 420, redweed: 160, shell: 260, star: 50, urchin: 50, stag: 240, brain: 200, fan: 170, kelp: 520, mote: 520, anemone: 70, bommie: 70, bommie2: 60, boulder: 90, plumose: 120, plumoseOrange: 80, clam: 50, seagrass: 700, tubes: 80, crumb: 80, cushion: 30 };
const SWAYS: Partial<Record<Decor, number>> = { weed: 0.22, redweed: 0.18, kelp: 0.16, fan: 0.05, mote: 0, anemone: 0.35, plumose: 0.06, plumoseOrange: 0.06, seagrass: 0.3 };
export const createSeabed = (scene: TessellateScene) => {
	const material = scene.shader(STILL, FRAGMENT);
	// The whole bed, coarsely: its paint is the same as the fine ground's that is laid over it near the eye, and it lies
	// a little under the true floor (its long flat facets cut across hollows) so that the fine ground is always on top.
	const step = 3;
	const position: number[] = [];
	const tint: number[] = [];
	for (let x = -REACH; x < REACH; x += step) {
		for (let z = -REACH; z < REACH; z += step) {
			const corners = [
				[x, z],
				[x + step, z],
				[x, z + step],
				[x + step, z + step],
			].map(([cx, cz]) => new THREE.Vector3(cx as number, floor(cx as number, cz as number) - 0.3, cz as number));
			const [a, b, c, d] = corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
			for (const [p, q, r] of [
				[a, c, b],
				[b, c, d],
			] as const) {
				// The fine ground's own paint, so rich ground reads from above as dark rock stained with ore.
				for (const v of [p, q, r]) {
					position.push(v.x, v.y, v.z);
					tint.push(...surfaceAt(v.x + 0.37, v.z + 0.21).paint);
				}
			}
		}
	}
	const ground = new THREE.BufferGeometry();
	ground.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	ground.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
	ground.computeVertexNormals();

	// Reefs and kelp where the fishing is good: each a mound of rock with coral on it, or a stand of kelp. They show
	// from above as they always did, and close to they are made of pieces a diver's size.
	const growth: THREE.BufferGeometry[] = [ground];
	const at = (parts: THREE.BufferGeometry[], x: number, y: number, z: number, size: number, tall = size, turn = 0) => parts.map((g) => g.scale(size, tall, size).rotateY(turn).translate(x, y, z));
	for (let n = 0; n < 900; n++) {
		const [x, z] = [(hashed(n) - 0.5) * 2 * REACH, (hashed(n + 0.5) - 0.5) * 2 * REACH];
		const rich = fishAt(x, z);
		if (hashed(n + 0.25) > rich * rich) continue;
		const y = floor(x, z);
		const s = 0.6 + hashed(n + 0.7) * 1.2;
		if (n % 3 === 0) {
			for (let k = 0; k < 6; k++) {
				const [a, r] = [k * 1.05 + n, 0.25 + 0.5 * hashed(n + k * 0.13)];
				growth.push(...at(DECOR.kelp(), x + r * Math.cos(a), y, z + r * Math.sin(a), 0.9 + 0.4 * hashed(k + n), (1.8 + 2.2 * hashed(n * 3 + k)) * s, a));
			}
		} else {
			growth.push(painted(blob(0.9 * s, x, y + 0.05, z, [1, 0.42, 0.85], 7, 4), ROCK), painted(blob(0.5 * s, x + 0.6 * s, y + 0.02, z + 0.3 * s, [1, 0.5, 1], 6, 3), [0.3, 0.33, 0.35]));
			for (let k = 0; k < 7; k++) {
				const [a, r] = [k * 0.9 + n, (0.15 + 0.6 * hashed(n + k * 0.31)) * s];
				const kind = (["stag", "brain", "fan"] as const)[(n + k) % 3] as "stag" | "brain" | "fan";
				growth.push(...at(kind === "brain" ? DECOR.brain(false) : DECOR[kind](), x + r * Math.cos(a), y + 0.3 * s * (1 - r / s), z + r * Math.sin(a), (0.25 + 0.3 * hashed(k * 7 + n)) * s, undefined, a * 3));
			}
		}
	}
	const bed = scene.adopt(new THREE.Mesh(mergeGeometries(growth), material));

	// Near the eye, the ground is laid again finely and what lives on it is stood round: both follow whoever is looking.
	const [FINE, SPAN] = [0.2, 124];
	const patch = new THREE.BufferGeometry();
	const patchAt = new Float32Array((SPAN + 1) * (SPAN + 1) * 3);
	const patchTint = new Float32Array((SPAN + 1) * (SPAN + 1) * 3);
	const order: number[] = [];
	for (let i = 0; i < SPAN; i++) for (let j = 0; j < SPAN; j++) order.push(i * (SPAN + 1) + j, (i + 1) * (SPAN + 1) + j, i * (SPAN + 1) + j + 1, i * (SPAN + 1) + j + 1, (i + 1) * (SPAN + 1) + j, (i + 1) * (SPAN + 1) + j + 1);
	patch.setIndex(order);
	patch.setAttribute("position", new THREE.BufferAttribute(patchAt, 3));
	patch.setAttribute("aTint", new THREE.BufferAttribute(patchTint, 3));
	patch.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(patchAt.length), 3));
	const fine = scene.adopt(new THREE.Mesh(patch, material));
	fine.visible = false;
	const decor = Object.fromEntries(
		(Object.keys(DECOR) as Decor[]).map((kind) => {
			const mesh = scene.adopt(new THREE.InstancedMesh(mergeGeometries(DECOR[kind]().map((g) => (g.index ? g.toNonIndexed() : g))), scene.shader(rooted(SWAYS[kind] ?? 0, kind === "mote", kind === "mote" || kind === "kelp"), FRAGMENT), ROOM[kind]));
			mesh.name = `seabed:${kind}`;
			mesh.frustumCulled = false;
			mesh.count = 0;
			return [kind, mesh];
		}),
	) as unknown as Record<Decor, THREE.InstancedMesh>;
	/** What the water is: null leaves each stretch of bottom to be coral garden or kelp as it falls. */
	let waters: "warm" | "cold" | null = null;
	/** How much of a coral garden a stretch of bottom is (warm water, 1), or kelp ground (cold, 0). */
	const gardenAt = (x: number, z: number) => (waters === "warm" ? 1 : waters === "cold" ? 0 : ramp(0.45, 0.6, noise(x * 0.035, z * 0.035, 17)));
	/** Where the warm sand is grown over with seagrass: 0 bare to 1 a meadow. */
	const meadowAt = (x: number, z: number) => ramp(0.58, 0.72, noise(x * 0.11, z * 0.11, 23));
	// The reef's animals stand on the ground as it is drawn near the eye: over the true floor by its ripples and rock.
	const reef = createReef(scene, (x, z) => floor(x, z) + 0.012 + surfaceAt(x, z).lift);
	/** What is built under the water round the town, as the game last said; and where the eye was when it was last filled. */
	let structures: Structure[] = [];
	let structuresKey = "";
	const gathered = { x: 1e9, z: 1e9, key: "" };
	const eyeAt = new THREE.Vector3(0, 10, 0);
	let clock = 0;
	let paraded = false;
	const laid = { x: 1e9, z: 1e9 };
	const placing = new THREE.Matrix4();
	const turned = new THREE.Quaternion();
	const UP = new THREE.Vector3(0, 1, 0);
	const [spot, size] = [new THREE.Vector3(), new THREE.Vector3()];
	/** Lays the fine ground and stands the growth round a point of the world. */
	const lay = (cx: number, cz: number) => {
		laid.x = cx;
		laid.z = cz;
		const [x0, z0] = [Math.round(cx / FINE) * FINE - (SPAN / 2) * FINE, Math.round(cz / FINE) * FINE - (SPAN / 2) * FINE];
		for (let i = 0; i <= SPAN; i++) {
			for (let j = 0; j <= SPAN; j++) {
				const [x, z] = [x0 + j * FINE, z0 + i * FINE];
				const { paint, lift } = surfaceAt(x, z);
				// The edge comes down to the coarse ground, so the join does not show.
				const edge = Math.min(1, Math.min(i, j, SPAN - i, SPAN - j) / 8);
				const n = (i * (SPAN + 1) + j) * 3;
				patchAt[n] = x;
				patchAt[n + 1] = floor(x, z) + 0.012 + lift * edge;
				patchAt[n + 2] = z;
				patchTint.set(paint, n);
			}
		}
		(patch.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
		(patch.getAttribute("aTint") as THREE.BufferAttribute).needsUpdate = true;
		patch.computeVertexNormals();
		for (const mesh of Object.values(decor)) mesh.count = 0;
		/** What life gathers round, for the reef's fish and animals. */
		const homes: Home[] = [];
		const HOMES: Partial<Record<Decor, Home["kind"]>> = { stag: "stag", brain: "coral", fan: "coral", bommie: "coral", bommie2: "coral", boulder: "rock", rock: "rock", ledge: "ledge", kelp: "kelp", seagrass: "grass", anemone: "anemone", plumose: "plumose", plumoseOrange: "plumose", clam: "clam", tubes: "sponge" };
		const put = (kind: Decor, x: number, y: number, z: number, w: number, h: number, turn: number) => {
			const mesh = decor[kind];
			if (mesh.count >= ROOM[kind]) return;
			placing.compose(spot.set(x, y, z), turned.setFromAxisAngle(UP, turn), size.set(w, h, w));
			mesh.setMatrixAt(mesh.count++, placing);
			const home = HOMES[kind];
			if (home && (kind !== "rock" || w > 0.2) && (kind !== "kelp" || lattice(Math.round(x * 10), Math.round(z * 10), 3) < 0.25)) homes.push({ kind: home, x, y, z, size: w * 0.5, warm: gardenAt(x, z) > 0.5 });
		};
		const [CELL, NEAR] = [1, 13];
		for (let gx = Math.floor((cx - NEAR) / CELL); gx <= Math.floor((cx + NEAR) / CELL); gx++) {
			for (let gz = Math.floor((cz - NEAR) / CELL); gz <= Math.floor((cz + NEAR) / CELL); gz++) {
				for (let k = 0; k < 4; k++) {
					const [x, z] = [(gx + lattice(gx, gz, k + 20)) * CELL, (gz + lattice(gx, gz, k + 30)) * CELL];
					const far = Math.hypot(x - cx, z - cz);
					if (far > NEAR) continue;
					// Things come up out of the bottom as they are neared, so none pops into being.
					const grown = ramp(NEAR, NEAR - 3, far);
					const [pick, big, turn] = [lattice(gx, gz, k + 40), lattice(gx, gz, k + 50), lattice(gx, gz, k + 60) * 6.283];
					const g = groundAt(x, z);
					const y = floor(x, z) + 0.01;
					const garden = gardenAt(x, z);
					const warm = garden > 0.5;
					const patch = ramp(0.38, 0.62, noise(x * 0.085, z * 0.085, 29));
					const life = 0.35 + 0.65 * fishAt(x, z);
					// Kelp is never let up to the surface, whatever the sea is doing over it.
					const kelpTall = (h: number) => Math.min(h, Math.max(0.3, -1.6 - y));
					if (g.ore > 0.58 && pick < 0.2 * ramp(0.58, 0.8, g.ore)) put("nodule", x, y, z, (0.05 + 0.08 * big) * grown, (0.05 + 0.08 * big) * grown, turn);
					else if (g.rock > 0.5) {
						if (pick < 0.3) put("rock", x, y, z, (0.12 + 0.5 * big * big) * grown, (0.12 + 0.6 * big * big) * grown, turn);
						else if (pick < 0.36) put("ledge", x, y, z, (0.5 + 0.9 * big) * grown, (0.5 + 0.7 * big) * grown, turn);
						else if (pick < 0.46) put("urchin", x, y, z, 0.09 * grown, 0.09 * grown, turn);
						else if (pick < 0.6 * life) put(warm ? "fan" : "redweed", x, y, z, (0.2 + 0.25 * big) * grown, (0.2 + 0.3 * big) * grown, turn);
						// What else settles on rock: anemones (with their clownfish), giant clams and sponges in warm water;
						// plumose anemones crowding the cold rock, white and orange, and breadcrumb sponge.
						else if (warm && pick < 0.6 * life + 0.12) put(big < 0.3 ? "anemone" : big < 0.55 ? "clam" : "tubes", x, y, z, (big < 0.3 ? 0.22 : big < 0.55 ? 0.12 : 0.2) * grown, (big < 0.3 ? 0.18 : big < 0.55 ? 0.12 : 0.22 + 0.2 * big) * grown, turn);
						else if (!warm && pick < 0.6 * life + 0.06) put("boulder", x, y - 0.02, z, (0.25 + 0.45 * big) * grown, (0.22 + 0.4 * big) * grown, turn);
						else if (!warm && pick < 0.6 * life + 0.2) put(big < 0.45 ? "plumose" : big < 0.75 ? "plumoseOrange" : "crumb", x, y, z, (big < 0.75 ? 0.14 + 0.08 * big : 0.18) * grown, (big < 0.75 ? 0.06 + 0.05 * big : 0.14) * grown, turn);
						// Kelp holds on to rock: in cold water the rocky ground is a forest of it.
						else if (!warm && pick < 0.6 * life + 0.45) put("kelp", x, y, z, 0.6 + 0.4 * big, kelpTall((0.9 + 2.4 * big) * grown), turn);
					} else if (g.mat > 0.4) {
						if (pick < 0.75) put("weed", x, y, z, (0.14 + 0.16 * big) * grown, (0.12 + 0.3 * big) * grown, turn);
						else if (pick < 0.85) put("redweed", x, y, z, 0.2 * grown, (0.15 + 0.15 * big) * grown, turn);
						else if (!warm && pick < 0.85 + 0.15 * life) put("kelp", x, y, z, 0.6 + 0.4 * big, kelpTall((0.8 + 2.4 * big) * grown), turn);
					} else if (pick < 0.07) put("rock", x, y, z, (0.06 + 0.2 * big * big) * grown, (0.06 + 0.2 * big * big) * grown, turn);
					else if (pick < 0.07 + 0.2 * g.grit + 0.03) put("shell", x, y, z, (0.03 + 0.035 * big) * grown, (0.03 + 0.035 * big) * grown, turn);
					else if (pick < 0.13) put(warm && big > 0.55 ? "cushion" : "star", x, y, z, (warm && big > 0.55 ? 0.09 : 0.07) * grown, 0.07 * grown, turn);
					// Coral grows in patch reefs with sand between them, built up in heads; kelp in forests, among boulders.
					else if (warm && patch > 0.2 && pick < 0.13 + 0.12 * patch) put(big < 0.55 ? "bommie" : "bommie2", x, y - 0.02, z, (0.3 + 0.5 * big) * (0.75 + 0.5 * patch) * grown, (0.28 + 0.45 * big) * (0.75 + 0.5 * patch) * grown, turn);
					else if (!warm && patch > 0.25 && pick < 0.13 + 0.06 * patch) put("boulder", x, y - 0.02, z, (0.3 + 0.4 * big) * grown, (0.28 + 0.35 * big) * grown, turn);
					else if (pick < 0.13 + garden * life * (0.04 + 0.6 * patch)) put((["stag", "brain", "fan"] as const)[Math.floor(big * 2.99)] as Decor, x, y, z, (big > 0.66 ? 0.1 + 0.12 * big : 0.12 + 0.3 * big) * (1 + 0.25 * patch) * grown, (big > 0.66 ? 0.1 + 0.12 * big : 0.12 + 0.3 * big) * (1 + 0.3 * patch) * grown, turn);
					else if (warm && patch > 0.3 && pick < 0.13 + 0.75 * patch * life) put(big < 0.4 ? "anemone" : big < 0.6 ? "clam" : "tubes", x, y, z, (big < 0.4 ? 0.22 : big < 0.6 ? 0.12 : 0.2) * grown, (big < 0.4 ? 0.18 : big < 0.6 ? 0.12 : 0.22 + 0.2 * big) * grown, turn);
					else if (pick < 0.13 + (1 - garden) * life * (0.04 + 0.5 * patch)) put("kelp", x, y, z, 0.6 + 0.4 * big, kelpTall((0.7 + 2.6 * big) * grown), turn);
					// Seagrass meadows on the warm sand, where seahorses hold on.
					else if (warm && pick < 0.36 + 0.55 * meadowAt(x, z)) put("seagrass", x, y, z, (0.12 + 0.08 * big) * grown, (0.1 + 0.12 * big) * grown, turn);
					else if (pick < 0.36) put("weed", x, y, z, 0.1 * grown, (0.06 + 0.1 * big) * grown, turn);
					// Open sand: where rays lie and garden eels stand.
					else if (pick > 0.93 && far < NEAR - 2) homes.push({ kind: "sand", x, y, z, size: 0.3, warm });
				}
				// Motes hang in the water over every cell, at their own heights.
				for (let k = 0; k < 2; k++) {
					const [x, z] = [(gx + lattice(gx, gz, k + 70)) * CELL, (gz + lattice(gx, gz, k + 80)) * CELL];
					if (Math.hypot(x - cx, z - cz) > 7.5) continue;
					const bottom = floor(x, z);
					const s = 0.008 + 0.012 * lattice(gx, gz, k + 95);
					put("mote", x, bottom + 0.15 + (-0.25 - bottom) * lattice(gx, gz, k + 90) ** 1.6, z, s, s, 0);
				}
			}
		}
		for (const mesh of Object.values(decor)) mesh.instanceMatrix.needsUpdate = true;
		// What has been built on the bottom near by draws the most.
		for (const there of built.values()) if (Math.hypot(there.x - cx, there.z - cz) < NEAR) homes.push({ kind: "build", build: there.kind, x: there.x, y: floor(there.x, there.z), z: there.z, size: 1.5, warm: gardenAt(there.x, there.z) > 0.5 });
		if (!paraded) reef.lay(homes, cx, cz);
	};
	// Something always drawn, to learn where the eye is: the fine ground and the growth are only there for an eye
	// near or under the surface, and are laid again when it has moved on a few strokes.
	const watcher = scene.adopt(new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, -400, 0, 0, -400, 0, 0, -400, 0], 3)), new THREE.MeshBasicMaterial({ visible: true, colorWrite: false, depthWrite: false })));
	watcher.frustumCulled = false;
	let close = false;
	watcher.onBeforeRender = (_renderer, _scene, camera) => {
		if (!(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return;
		const eye = camera.position;
		eyeAt.copy(eye);
		close = eye.y < 3.5;
		if (close && Math.hypot(eye.x + slid.x - laid.x, eye.z + slid.z - laid.z) > 2.2) lay(eye.x + slid.x, eye.z + slid.z);
	};

	// Shoals: each a school of fish a metre or so long, milling round its own middle at two or three lengths a second.
	// Each fish beats its tail as it goes (see `SCHOOLING`): each point of it is given which way is sideways for that
	// fish and how long it is, how far back from its nose the point is, and how many beats the fish makes for each
	// radian the shoal turns, which is how fast it is going (its ring) over its stride (most of its length).
	const fish = (kind: number) =>
		mergeGeometries(
			Array.from({ length: 60 }, (_, k) => {
				const a = (k / 60) * Math.PI * 2 + hashed(k + 0.6) * 0.5;
				const r = 0.7 + hashed(k) * 1.2;
				const big = 0.75 + 0.5 * hashed(k + 0.9);
				const [s, turn] = [0.3 * big, Math.PI / 2 - a];
				const length = 0.445 * s;
				// Nosed the way the ring goes round: turning by a growing angle about y carries a point at bearing a toward (sin a, -cos a).
				return fishParts(kind, s).map((g) => {
					const at = g.getAttribute("position");
					const swim = new Float32Array(at.count * 4);
					for (let i = 0; i < at.count; i++) swim.set([Math.sin(turn) * length, Math.cos(turn) * length, Math.max(0, (0.165 * s - at.getX(i)) / length), r / (0.7 * length)], i * 4);
					g.setAttribute("aSwim", new THREE.BufferAttribute(swim, 4));
					return g.rotateY(turn).translate(r * Math.cos(a), (hashed(k + 0.3) - 0.5) * 0.9, r * Math.sin(a));
				});
			}).flat(),
		);
	const kinds = FISHES.map((_, n) => fish(n));
	const schooling = scene.shader(SCHOOLING, FRAGMENT);
	const turning = { value: 0 };
	schooling.uniforms = { ...schooling.uniforms, uSpin: turning };
	const shoals: { mesh: THREE.Mesh; spin: number; x: number; z: number }[] = [];
	for (let n = 0; n < 260 && shoals.length < 34; n++) {
		const [x, z] = [(hashed(n + 3.3) - 0.5) * 2 * (REACH - 20), (hashed(n + 5.9) - 0.5) * 2 * (REACH - 20)];
		if (fishAt(x, z) < 0.55) continue;
		const mesh = scene.adopt(new THREE.Mesh(kinds[n % kinds.length], schooling));
		mesh.position.set(x, -2.2 - hashed(n + 1.1) * 3.5, z);
		const spin = 0.12 + hashed(n + 2.2) * 0.2;
		mesh.onBeforeRender = () => {
			turning.value = spin;
			schooling.uniformsNeedUpdate = true;
		};
		shoals.push({ mesh, spin, x, z });
	}

	const built = new Map<string, { mesh: THREE.Mesh; x: number; z: number; kind: SeabedId }>();
	/** How far the world has slid under the view: everything here is drawn that much back. */
	const slid = { x: 0, z: 0 };
	const key = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
	const ray = new THREE.Raycaster();

	return {
		/** Stands a seabed build at a point of the world. */
		place(kind: SeabedId, x: number, z: number) {
			const y = floor(x, z);
			const mesh = scene.adopt(new THREE.Mesh(mergeGeometries(MAKERS[kind](y)), material));
			mesh.position.set(x - slid.x, 0, z - slid.z);
			const old = built.get(key(x, z));
			if (old) {
				scene.drop(old.mesh);
				old.mesh.geometry.dispose();
			}
			built.set(key(x, z), { mesh, x, z, kind });
			laid.x = 1e9;
		},
		remove(x: number, z: number) {
			const there = built.get(key(x, z));
			if (!there) return;
			scene.drop(there.mesh);
			there.mesh.geometry.dispose();
			built.delete(key(x, z));
		},
		/** Takes everything built off the seabed: the view is going to another town. */
		clear() {
			structures = [];
			structuresKey = "";
			for (const there of built.values()) {
				scene.drop(there.mesh);
				there.mesh.geometry.dispose();
			}
			built.clear();
		},
		/** Slides the whole seabed under the view: the town above has drifted `dx`, `dz` from where the world's middle was drawn. */
		shift(dx: number, dz: number) {
			slid.x = dx;
			slid.z = dz;
			bed.position.set(-dx, 0, -dz);
			fine.position.set(-dx, 0, -dz);
			for (const mesh of Object.values(decor)) mesh.position.set(-dx, 0, -dz);
			for (const shoal of shoals) shoal.mesh.position.set(shoal.x - dx, shoal.mesh.position.y, shoal.z - dz);
			for (const there of built.values()) there.mesh.position.set(there.x - dx, 0, there.z - dz);
			reef.shift(dx, dz);
		},
		/**
		 * The point on the seabed under a place on screen (-1 to 1 each way), in the world's own metres, snapped to a
		 * coarse grid. The ray is followed down to the ground itself, so it works from above the water and from under it.
		 */
		pick(camera: THREE.Camera, nx: number, ny: number) {
			ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
			const { origin, direction } = ray.ray;
			if (direction.y >= -0.02) return null;
			let t = Math.max(0, (-2.5 - origin.y) / direction.y);
			for (let n = 0; n < 400; n++) {
				const [x, y, z] = [origin.x + direction.x * t + slid.x, origin.y + direction.y * t, origin.z + direction.z * t + slid.z];
				const gap = y - floor(x, z);
				if (gap <= 0.02) {
					if (Math.hypot(x, z) > REACH - 6) return null;
					return { x: Math.round(x / 2) * 2, z: Math.round(z / 2) * 2 };
				}
				t += Math.max(0.05, gap * 0.6);
				if (t > 900) return null;
			}
			return null;
		},
		tick(dt: number) {
			clock += dt;
			for (const { mesh, spin } of shoals) mesh.rotation.y += spin * dt;
			fine.visible = close;
			for (const mesh of Object.values(decor)) mesh.visible = close && mesh.count > 0;
			// Round what is built: filled again when the eye has moved on, or what is built has changed.
			if (close && (structuresKey !== gathered.key || Math.hypot(eyeAt.x - gathered.x, eyeAt.z - gathered.z) > 2.5)) {
				Object.assign(gathered, { x: eyeAt.x, z: eyeAt.z, key: structuresKey });
				reef.gather(
					structures.map((st) => ({ ...st, warm: gardenAt(st.x + slid.x, st.z + slid.z) > 0.5 })),
					eyeAt.x,
					eyeAt.z,
				);
			}
			if (close) reef.tick(clock, { x: eyeAt.x + slid.x, y: eyeAt.y, z: eyeAt.z + slid.z });
			reef.show(close, close);
		},
		/**
		 * Says what is built under the water round the town, in the town's frame (as the view is drawn): domes, stacks of
		 * sea rooms and hulls. Fish gather round them and things grow on them; `warm` is worked out here, by the water.
		 */
		gather(list: readonly Omit<Structure, "warm">[]) {
			structures = list.map((st) => ({ ...st, warm: false }));
			structuresKey = structures.map((st) => `${st.kind}${Math.round(st.x * 20)},${Math.round(st.z * 20)},${Math.round(st.floor * 20)},${st.levels ?? 1},${st.stage ?? 0},${(st.joins ?? []).map((j) => j.map(Number).join("")).join("/")},${(st.open ?? []).map(Number).join("")}`).join(";");
		},
		/** The guide ids of the reef's animals within `reach` of a point in the town's frame (the view's). */
		sighted(x: number, y: number, z: number, reach: number) {
			return reef.sighted({ x: x + slid.x, y, z: z + slid.z }, { x, y, z }, reach);
		},
		/** The same, with where each is in the scene. */
		seen(x: number, y: number, z: number, reach: number) {
			return reef.seen({ x: x + slid.x, y, z: z + slid.z }, { x, y, z }, reach, slid);
		},
		/** For tests: how many of each fish and animal are laid round the eye. */
		reefCounts: () => reef.counts(),
		/** For the gallery: one of every kind of reef animal in a row, held there (the eye's own laying is stopped). */
		parade(x: number, z: number) {
			paraded = true;
			reef.parade(x, z);
		},
		/** Thins a shoal: fishing is failing. `left` is the share of fish that stay, 0 to 1. */
		thin(left: number) {
			shoals.forEach(({ mesh }, n) => {
				mesh.visible = n / shoals.length < left;
			});
		},
		bed,
		/** Says what the water is, so the right things grow in it: coral in warm water, kelp in cold. Without it each stretch of bottom is one or the other as it falls. */
		waters(kind: "warm" | "cold" | null) {
			waters = kind;
			laid.x = 1e9;
			gathered.key = "";
		},
		/** Every shoal: where its middle is in the world, and how deep it swims. */
		shoals: () => shoals.map((shoal) => ({ x: shoal.x, y: shoal.mesh.position.y, z: shoal.z })),
	};
};
