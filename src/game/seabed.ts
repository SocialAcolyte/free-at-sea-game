/**
 * What is under the water: a seabed with ore showing where the ground is rich, reefs and kelp where the fish are,
 * and the fish themselves. Always there; it only shows when the sea's surface is thinned to look below.
 */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { beam, blob, box, cone, FRAGMENT, GROUND_FRAGMENT, LAMP, LIVING, painted, post, type Rgb, rooted, STILL, swaying, taper, WINDOW } from "./shapes";
import { createEcology, ECO_NEAR } from "./ecology";
import { createReef, type Home, type Structure } from "./reef";
import { BAND, bedrockAt, DIG, type DigField, layerTint, sliceFace } from "./dig";
import { cutCaveMouths } from "./caveview";
import { fishAt, oreAt, shown } from "./world";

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
/** The floor is never higher than this. */
const FLOOR_TOP = DEPTH + 2.2 + 1.2 + 2.4 + 1.5;
/** The bottom where a sea's terrain is generated (`?terrain=gen`; scenery.ts tells it), given the bottom as it would lie of itself; none without the flag. */
let ruled: ((x: number, z: number, base: number) => number) | null = null;
/** Tells the seabed to lie as the generated terrain lies (scenery.ts, under `?terrain=gen`), or as it always has (null). */
export const ruleFloor = (at: typeof ruled) => {
	ruled = at;
	cragList = null;
	cragCells = null;
};
/**
 * Broken ground: in stretches a few hundred metres across the bottom is cut into steps, each a flat ledge some ten
 * metres wide ending in a wall of bare rock down to the next, three of them from the top of a stretch to its foot; so
 * there are cliffs to swim along, ledges to rest on and a deep floor under them. `lift` is how far the bottom stands
 * from where it would lie (a little up at the top step, well down at the lowest, nothing outside such a stretch), and
 * `face` how much of a wall the point is on (0 on a ledge, 1 halfway down a wall).
 */
const CRAG = { rise: 2.1, steps: 3, up: 0.22 } as const;
const cragAt = (x: number, z: number): { lift: number; face: number } => {
	const where = ramp(0.54, 0.66, noise(x * 0.02, z * 0.02, 91));
	if (where <= 0) return { lift: 0, face: 0 };
	const t = noise(x * 0.055, z * 0.055, 53) * CRAG.steps;
	const step = Math.floor(t);
	const along = t - step;
	// A ledge tips a little toward its edge, then the wall drops (or climbs) to the next within a sixth of its width.
	const wall = ramp(0.9, 0.985, along);
	const lift = (step + wall + 0.05 * along - CRAG.steps * (1 - CRAG.up)) * CRAG.rise;
	return { lift: lift * where, face: 4 * wall * (1 - wall) * where };
};
/** The bottom as it lies of itself, before anything is dug out of it. */
const natural = (x: number, z: number): number => {
	const base = DEPTH + 2.2 * Math.sin(x * 0.045 + 1) * Math.cos(z * 0.05) + 1.2 * Math.sin((x + z) * 0.11) + 2.4 * oreAt(x, z) + cragAt(x, z).lift;
	return ruled ? ruled(x, z, base) : base;
};
/** What has been dug out of the bottom (dig.ts): how far under its own height it lies at a point, and the deepest in a box. */
let dug: Pick<DigField, "at" | "deepest" | "chunk"> | null = null;
/** Tells the seabed what has been dug out of it: every question of the ground's height is asked of it from then on. */
export const digInto = (field: Pick<DigField, "at" | "deepest" | "chunk"> | null) => {
	dug = field;
};
const floor = (x: number, z: number): number => natural(x, z) + (dug ? dug.at(x, z) : 0);
/** The deepest the ground is dug within `pad` of a point: what a coarser drawing of the ground must lie under. */
const sunkBy = (x: number, z: number, pad: number) => (dug ? dug.deepest(x - pad, z - pad, x + pad, z + pad) : 0);

/** How deep the seabed lies under a point of the world: its height, below 0. */
export const floorAt = (x: number, z: number) => floor(x, z);

/** Metres from a seabed rig that its spill spoils a reef (a habitat or a coral nursery) or a kelp bed. */
export const RIG_FOUL = 8;
/** Mood the whole base loses for each reef or kelp bed spoiled, and the most. */
export const FOULED_MOOD = 0.02;
export const FOULED_MOST = 0.1;
/** Something on the seabed, where it lies. */
export interface Sunk {
	kind: string;
	x: number;
	z: number;
}
const rigNear = (x: number, z: number, sunk: readonly Sunk[]) => sunk.some((rig) => rig.kind === "rig" && Math.hypot(rig.x - x, rig.z - z) <= RIG_FOUL);
/** Whether a reef or a kelp bed is spoiled: a rig's spill reaches it. */
export const spoiled = (b: Sunk, sunk: readonly Sunk[]) => (b.kind === "habitat" || b.kind === "coral" || b.kind === "kelp") && rigNear(b.x, b.z, sunk);
/** Why a spot on the seabed would be spoiled, or "". */
export const foulAt = (x: number, z: number, sunk: readonly Sunk[]) => (rigNear(x, z, sunk) ? `Within ${shown(RIG_FOUL)} m of an Oil Rig: spoiled` : "");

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
/** A seabed build alone, standing on a floor at nought: for its picture in the parts picker. */
export const seabedParts = (id: SeabedId): THREE.BufferGeometry[] => MAKERS[id](0);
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
	// Asked for thousands of times when the ground is laid, and for every animal on it each frame: nothing is made here to be thrown away.
	const ix = Math.floor(x);
	const iz = Math.floor(z);
	const fx = x - ix;
	const fz = z - iz;
	const ux = fx * fx * (3 - 2 * fx);
	const uz = fz * fz * (3 - 2 * fz);
	const a = lattice(ix, iz, seed);
	const b = lattice(ix + 1, iz, seed);
	const c = lattice(ix, iz + 1, seed);
	const d = lattice(ix + 1, iz + 1, seed);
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
	// (A wall of broken ground is bare rock; so, mostly, is the lip of the ledge over it.)
	const rock = Math.max(ramp(0.55, 0.7, ore), ramp(0.66, 0.8, noise(x * 0.09, z * 0.09, 3)), footing(x, z), ramp(0.05, 0.5, cragAt(x, z).face));
	const silt = ramp(0.35, 0.7, noise(x * 0.06, z * 0.06, 1));
	const grit = ramp(0.68, 0.85, noise(x * 0.5, z * 0.5, 5)) * (1 - rock);
	const mat = ramp(0.62, 0.8, noise(x * 0.3, z * 0.3, 7) * 0.7 + 0.3 * fishAt(x, z)) * (1 - rock);
	// Ripples run across the set of the swell, bending a little, and die out on rock and under weed.
	const bend = noise(x * 0.13, z * 0.13, 9) * 5;
	const ripple = Math.sin((x * 0.8 + z * 0.6) * 7 + bend) * (1 - rock) * (1 - mat) * (0.4 + 0.6 * (1 - silt));
	return { ore, rock, silt, grit, mat, ripple };
};
/**
 * The top of the solid ground at a point of the world (solid.ts `heightAt`): the seabed, or an island's land down its
 * flank, as dug; null where it is not told. Told by the game: nothing that lives on the bottom is laid inside an
 * island, nor swims into one.
 */
let landTop: ((x: number, z: number) => number | null) | null = null;
export const landInto = (top: typeof landTop) => {
	landTop = top;
};
/** The bottom a living thing is on: the seabed (and its growth's lift), or the solid ground over it. */
const lifeFloor = (x: number, z: number, seabed: number) => {
	const land = landTop?.(x, z) ?? null;
	return land === null ? seabed : Math.max(seabed, land);
};
/** How much of the ground at a point of the world is bare rock, 0 (sand) to 1: what a spade bites into (dig.ts). */
export const rockAt = (x: number, z: number) => groundAt(x, z).rock;
/** How far the ground's surface stands above the true floor at a point: `surfaceAt`'s `lift`, without its paint, for what is asked every frame. */
const liftAt = (x: number, z: number) => {
	const rock = Math.max(ramp(0.55, 0.7, oreAt(x, z)), ramp(0.66, 0.8, noise(x * 0.09, z * 0.09, 3)));
	const silt = ramp(0.35, 0.7, noise(x * 0.06, z * 0.06, 1));
	const mat = ramp(0.62, 0.8, noise(x * 0.3, z * 0.3, 7) * 0.7 + 0.3 * fishAt(x, z)) * (1 - rock);
	const ripple = Math.sin((x * 0.8 + z * 0.6) * 7 + noise(x * 0.13, z * 0.13, 9) * 5) * (1 - rock) * (1 - mat) * (0.4 + 0.6 * (1 - silt));
	return 0.02 + 0.02 * (ripple + 1) + 0.05 * rock * noise(x * 1.9, z * 1.9, 11) + 0.02 * mat;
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
	// (Close to only: the far beds draw `farKelp`.)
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
/**
 * A strand of kelp in a far stand of the coarse beds, a unit tall like DECOR's, stretched to its height. Off tens of
 * metres what is seen of kelp is its column of blades, not a stipe and each blade apart: DECOR's stipe, a few
 * centimetres thick, and its blades, a few millimetres, were less than a pixel there, and came and went between pixels
 * as a band of thin vertical lines across the far bottom. So a far strand is drawn stout: a stipe and seven broad blades
 * turned every way, some pixels across as far as the water lets it be seen, so that a stand reads as one mass of
 * foliage. Olive-brown low down, amber toward the light.
 */
const farKelp = (seed: number) => {
	const shade = 0.9 + 0.2 * hashed(seed * 0.37);
	return [
		painted(box(0.07, 1, 0.07, 0, 0.5, 0), [0.3 * shade, 0.17 * shade, 0.06]),
		...[0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86].map((y, n) => {
			const up = n / 6;
			const tint: Rgb = [(0.36 + 0.3 * up) * shade, (0.18 + 0.12 * up) * shade, 0.05 + 0.02 * up];
			return painted(beam([0, y, 0], [(n % 2 ? 1 : -1) * 0.16, y + 0.16, 0], 0.22, 0.07).rotateY(n * 2.3 + seed), tint);
		}),
	];
};

/** Rock standing on broken ground: a stack, or two with a slab across them (an arch); or a slab jutting from the lip of a wall (`slab`). */
interface Crag {
	n: number;
	x: number;
	z: number;
	/** The floor it stands on, undug. */
	y: number;
	wide: number;
	high: number;
	arch: boolean;
	span: number;
	turn: number;
	slab: boolean;
}
let cragList: Crag[] | null = null;
/** Every stack, arch and slab of the sea, the same for everyone: worked out once, the first time it is asked for. */
const cragsOf = (): Crag[] => {
	if (cragList) return cragList;
	cragList = [];
	if (ruled) return cragList;
	for (let n = 0; n < 2600; n++) {
		const [x, z] = [(hashed(n + 0.11) - 0.5) * 2 * REACH, (hashed(n + 0.61) - 0.5) * 2 * REACH];
		const crag = cragAt(x, z);
		const y = natural(x, z);
		if (crag.lift === 0 || y > -4.5) continue;
		const turn = hashed(n + 0.05) * Math.PI * 2;
		if (crag.face > 0.45) {
			// On a wall: a slab jutting out over the drop, pointing down the slope.
			const [gx, gz] = [natural(x + 0.3, z) - natural(x - 0.3, z), natural(x, z + 0.3) - natural(x, z - 0.3)];
			if (hashed(n + 0.33) < 0.5) cragList.push({ n, x, z, y, wide: 0.9 + 0.9 * hashed(n + 0.9), high: 0.22 + 0.2 * hashed(n + 0.77), arch: false, span: 1.1 + 0.9 * hashed(n + 0.45), turn: Math.atan2(-gz, -gx), slab: true });
			continue;
		}
		// On a ledge: a stack, as tall as the water over it allows; three in ten are arches.
		if (crag.face > 0.2 || hashed(n + 0.33) > 0.4) continue;
		const high = Math.min(1.6 + 3.2 * hashed(n + 0.77), -1.6 - y);
		if (high < 1) continue;
		cragList.push({ n, x, z, y, wide: 0.45 + 0.55 * hashed(n + 0.9), high, arch: hashed(n + 0.21) < 0.3, span: 1.3 + 1 * hashed(n + 0.45), turn, slab: false });
	}
	return cragList;
};
/** Where an arch's other leg stands. */
const legOf = (crag: Crag) => ({ x: crag.x + crag.span * Math.cos(crag.turn), z: crag.z + crag.span * Math.sin(crag.turn) });
/** The legs of every stack and arch by the square of the bottom they stand in, eight units a side: to ask what rock is at a point without going through them all. */
let cragCells: Map<number, { x: number; z: number; r: number; top: number }[]> | null = null;
const cellOf = (x: number, z: number) => Math.floor(x / 8) * 4096 + Math.floor(z / 8);
/**
 * The top of the rock standing on the bottom at a point of the world (a stack, or a leg of an arch), or null where
 * none stands: what a swimmer or a walker cannot pass through. The slab across an arch is not in it: the way under
 * an arch is open.
 */
export const stackTopAt = (x: number, z: number): number | null => {
	if (!cragCells) {
		cragCells = new Map();
		for (const crag of cragsOf()) {
			if (crag.slab) continue;
			const legs = [{ x: crag.x, z: crag.z, r: crag.wide }, ...(crag.arch ? [{ ...legOf(crag), r: crag.wide * 0.9 }] : [])];
			for (const leg of legs) {
				const top = natural(leg.x, leg.z) + crag.high * 0.92;
				for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
					const key = cellOf(leg.x + dx * leg.r, leg.z + dz * leg.r);
					const list = cragCells.get(key) ?? [];
					if (!list.some((one) => one.x === leg.x && one.z === leg.z)) list.push({ ...leg, top });
					cragCells.set(key, list);
				}
			}
		}
	}
	let best: number | null = null;
	for (const leg of cragCells.get(cellOf(x, z)) ?? []) if (Math.hypot(x - leg.x, z - leg.z) < leg.r * 0.8 && (best === null || leg.top > best)) best = leg.top;
	return best;
};
/** Rock in its beds: a colour for each height, banded as strata are, darker in the seams. */
const STRATA: Rgb[] = [
	[0.2, 0.23, 0.27],
	[0.33, 0.31, 0.29],
	[0.26, 0.28, 0.3],
	[0.4, 0.36, 0.31],
];
/** The pink-violet crust of coralline algae that paints rock in the light. */
const CRUST: Rgb = [0.5, 0.3, 0.42];
const strataPaint = (base: number, seed: number) => (x: number, y: number, z: number): Rgb => {
	const bed = (y - base) * 2.6 + 0.5 * noise(x * 2.1 + seed, z * 2.1, 29);
	const k = Math.floor(bed);
	const seam = Math.abs(bed - k - 0.5) > 0.42 ? 0.6 : 1;
	const rock = STRATA[(((k + Math.floor(seed)) % STRATA.length) + STRATA.length) % STRATA.length] as Rgb;
	return [rock[0] * seam, rock[1] * seam, rock[2] * seam];
};
/**
 * A stack of rock on the bottom at (x, z), `wide` at its foot and `high`: beds of broken stone one on another, each a
 * rough six- or seven-sided block turned a little from the one under it, cut in at the waist where the sea has worn
 * it and spreading again to a cap, its beds banded and its cap crusted pink.
 */
const stackOf = (x: number, z: number, base: number, wide: number, high: number, seed: number) => {
	const beds = Math.max(4, Math.min(8, Math.round(high / 0.5)));
	const parts: THREE.BufferGeometry[] = [];
	const paint = strataPaint(base, seed);
	let y = base - 0.15;
	for (let k = 0; k < beds; k++) {
		const u = (k + 0.5) / beds;
		// Wide at the foot, narrowest two fifths of the way up, wider again under the cap.
		const girth = wide * (0.62 + 0.75 * (u - 0.42) * (u - 0.42) * 2.4 + 0.22 * (hashed(seed + k * 0.37) - 0.5));
		const tall = ((high + 0.15) / beds) * (0.8 + 0.4 * hashed(seed + k * 0.71));
		const [ox, oz] = [0.16 * wide * (hashed(seed + k * 1.3) - 0.5), 0.16 * wide * (hashed(seed + k * 2.9) - 0.5)];
		const block = rough(new THREE.CylinderGeometry(girth * (0.86 + 0.2 * hashed(seed + k)), girth, tall * 1.12, 6 + (k % 2), 1).rotateY(seed + k * 1.9).translate(x + ox, y + tall / 2, z + oz), 0.16, seed + k);
		parts.push(k === beds - 1 ? shaded(block, (px, py, pz) => (py > y + tall * 0.75 ? CRUST : paint(px, py, pz))) : shaded(block, paint));
		y += tall;
	}
	return parts;
};
/** A slab of rock `long` by `wide` and `thick`, its middle at (x, y, z), its length along `turn`: bedded and broken at the edges. */
const slabOf = (x: number, y: number, z: number, long: number, wide: number, thick: number, turn: number, seed: number) =>
	shaded(rough(new THREE.BoxGeometry(long, thick, wide, 4, 1, 3), 0.14, seed).rotateY(-turn).translate(x, y, z), (px, py, pz) => (py > y + thick * 0.3 ? CRUST : strataPaint(y - thick, seed)(px, py, pz)));
/** What grows on rock in the light, each a few dozen triangles: a sponge of tubes, a table of coral on a stem, a soft coral's fingers. */
const SPONGES: Rgb[] = [
	[1, 0.52, 0.12],
	[0.98, 0.84, 0.2],
	[0.72, 0.36, 0.95],
	[0.95, 0.3, 0.45],
	[0.25, 0.85, 0.75],
];
const growthOn = (x: number, y: number, z: number, s: number, seed: number): THREE.BufferGeometry[] => {
	const tint = SPONGES[Math.floor(hashed(seed) * SPONGES.length) % SPONGES.length] as Rgb;
	const pale: Rgb = [Math.min(1, tint[0] + 0.25), Math.min(1, tint[1] + 0.25), Math.min(1, tint[2] + 0.25)];
	const kind = Math.floor(hashed(seed + 0.4) * 3);
	if (kind === 0)
		// Tube sponges: three or four chimneys from one foot, paler at their mouths.
		return [0, 1, 2, 3].slice(0, 3 + (Math.floor(seed) % 2)).map((k) => {
			const [a, long] = [k * 1.7 + seed, s * (0.5 + 0.5 * hashed(seed + k))];
			return shaded(new THREE.CylinderGeometry(0.11 * s, 0.07 * s, long, 5, 1).translate(0, long / 2, 0).rotateZ(0.25 * Math.cos(a)).rotateX(0.25 * Math.sin(a)).translate(x + 0.12 * s * Math.cos(a), y, z + 0.12 * s * Math.sin(a)), (_x, py) => blend(tint, pale, ramp(y + long * 0.5, y + long, py)));
		});
	if (kind === 1)
		// A table coral: a plate on a short stem, its rim pale where it grows.
		return [painted(new THREE.CylinderGeometry(0.06 * s, 0.1 * s, 0.3 * s, 5, 1).translate(x, y + 0.15 * s, z), [tint[0] * 0.6, tint[1] * 0.6, tint[2] * 0.6]), shaded(new THREE.CylinderGeometry(0.5 * s, 0.38 * s, 0.07 * s, 9, 1).translate(x, y + 0.33 * s, z), (px, _py, pz) => (Math.hypot(px - x, pz - z) > 0.38 * s ? pale : tint))];
	// A soft coral: a hand of fingers.
	return [0, 1, 2, 3, 4].map((k) => {
		const [a, long] = [k * 1.26 + seed, s * (0.35 + 0.4 * hashed(seed + k * 0.6))];
		return shaded(new THREE.ConeGeometry(0.07 * s, long, 4, 1).translate(0, long / 2, 0).rotateZ(0.5 * Math.cos(a)).rotateX(0.5 * Math.sin(a)).translate(x, y, z), (_x, py) => blend(tint, pale, ramp(y, y + long, py)));
	});
};

const ROOM: Record<Decor, number> = { rock: 220, ledge: 40, nodule: 160, weed: 420, redweed: 160, shell: 260, star: 50, urchin: 50, stag: 240, brain: 200, fan: 170, kelp: 520, mote: 520, anemone: 70, bommie: 70, bommie2: 60, boulder: 90, plumose: 120, plumoseOrange: 80, clam: 50, seagrass: 700, tubes: 80, crumb: 80, cushion: 30 };
const SWAYS: Partial<Record<Decor, number>> = { weed: 0.22, redweed: 0.18, kelp: 0.16, fan: 0.05, mote: 0, anemone: 0.35, plumose: 0.06, plumoseOrange: 0.06, seagrass: 0.3 };
export const createSeabed = (scene: TessellateScene) => {
	const material = scene.shader(STILL, FRAGMENT);
	// The ground itself is drawn with its sand finer near the eye (`GROUND_FRAGMENT`); what is built on it is not.
	// Caves (caveview.ts) hook: the seabed's faces are cut away where a tunnel opens, so it can be seen into.
	const floorLook = cutCaveMouths(scene.shader(STILL, GROUND_FRAGMENT));
	/** How far the world has slid under the view: everything here is drawn that much back. */
	const slid = { x: 0, z: 0 };
	// The whole bed, coarsely: its paint is the same as the fine ground's that is laid over it near the eye, and it lies
	// a little under the true floor (its long flat facets cut across hollows) so that the fine ground is always on top.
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
	const fine = scene.adopt(new THREE.Mesh(patch, floorLook));
	fine.name = "seabed:fine";
	fine.visible = false;
	/** How high each kind of growth stands, a unit tall; and how high the highest of each stands as it is laid now. */
	const tall = {} as Record<Decor, number>;

	const decor = Object.fromEntries(
		(Object.keys(DECOR) as Decor[]).map((kind) => {
			const mesh = scene.adopt(new THREE.InstancedMesh(mergeGeometries(DECOR[kind]().map((g) => (g.index ? g.toNonIndexed() : g))), scene.shader(rooted(kind === "mote", kind === "mote" || kind === "kelp"), LIVING, swaying(SWAYS[kind] ?? 0)), ROOM[kind]));
			mesh.name = `seabed:${kind}`;
			mesh.geometry.computeBoundingBox();
			tall[kind] = mesh.geometry.boundingBox?.max.y ?? 1;
			mesh.frustumCulled = false;
			mesh.count = 0;
			return [kind, mesh];
		}),
	) as unknown as Record<Decor, THREE.InstancedMesh>;
	// Nothing that grows on the floor round the eye stands higher than this: kelp is kept 1.6 under still water (see
	// `kelpTall`), and nothing else is laid taller than 1.3 of its own height.
	const growthTop = Math.max(...(Object.keys(tall) as Decor[]).map((kind) => (kind === "kelp" ? -1.6 + Math.max(0, tall.kelp - 1) * 3.3 : FLOOR_TOP + 1.3 * tall[kind]))) + 0.15;
	// It is drawn in squares, each with what grows on it, so that only the squares in view are drawn (and none of it
	// from above an open sea, which hides it all: see the scene's `Traits`).
	//
	// Making it is the longest thing the start of the page does (a third of a second and more: nine hundred mounds,
	// each built piece by piece), and from above an open sea none of it shows. So it is made a few milliseconds a frame
	// (`raise`), beginning once the first frame is out; and all at once only if the eye comes to where it could be seen
	// before it is done.
	const step = 3;
	const SQUARE = 30;
	const across = Math.ceil((2 * REACH) / SQUARE);
	const squareOf = (x: number, z: number) => Math.min(across - 1, Math.max(0, Math.floor((x + REACH) / SQUARE))) * across + Math.min(across - 1, Math.max(0, Math.floor((z + REACH) / SQUARE)));
	const squares = Array.from({ length: across * across }, () => ({ position: [] as number[], tint: [] as number[], growth: [] as THREE.BufferGeometry[], life: [] as THREE.BufferGeometry[] }));
	const corner = new THREE.Vector3();
	/** What the water is: null leaves each stretch of bottom to be coral garden or kelp as it falls. */
	let waters: "warm" | "cold" | null = null;
	/** How much of a coral garden a stretch of bottom is (warm water, 1), or kelp ground (cold, 0). */
	const gardenAt = (x: number, z: number) => (waters === "warm" ? 1 : waters === "cold" ? 0 : ramp(0.45, 0.6, noise(x * 0.035, z * 0.035, 17)));
	const beds: THREE.Mesh[] = [];
	/** How many of each bed's points are its ground (the rest are what grows on it), to lower it where it is dug. */
	const bedGround: number[] = [];
	/** Each mound of rock and coral, or stand of kelp, in the coarse beds: which bed, and which of its points, to take it away when the bottom there is cleared. */
	const heaps: { square: number; x: number; z: number; s: number; from: number; to: number; start: number; count: number; bed?: number }[] = [];
	/** Each mound: where, how big, and how high it can stand (known before it is built, to tell whether the sea hides it). */
	const mounds: { n: number; x: number; z: number; y: number; s: number }[] = [];
	let bedTop = FLOOR_TOP;
	for (let n = 0; n < 900; n++) {
		const [x, z] = [(hashed(n) - 0.5) * 2 * REACH, (hashed(n + 0.5) - 0.5) * 2 * REACH];
		const rich = fishAt(x, z);
		if (hashed(n + 0.25) > rich * rich) continue;
		const [y, s] = [floor(x, z), 0.6 + hashed(n + 0.7) * 1.2];
		// On a generated floor (`?terrain=gen`) the shelf comes up near the land: no mound stands out of the water there.
		if (ruled && y > -5) continue;
		mounds.push({ n, x, z, y, s });
		// Kelp six strands to a stand, each as tall as it is made below; coral and rock no higher than their mound and a head on it.
		bedTop = Math.max(bedTop, n % 3 === 0 ? y + tall.kelp * 4 * s : y + 0.3 * s + 0.55 * s * Math.max(tall.stag, tall.brain, tall.fan, 1));
	}
	/** The rock standing on broken ground (see `cragsOf`), and what grows on it, which is drawn with the living's own light. */
	const crags = cragsOf();
	const lifeLook = scene.shader(STILL, LIVING);
	const lifeBeds: THREE.Mesh[] = [];
	for (const crag of crags) if (!crag.slab) bedTop = Math.max(bedTop, crag.y + crag.high * 1.25);
	const raising = (function* (): Generator<undefined, void, undefined> {
		for (let x = -REACH; x < REACH; x += step) {
			for (let z = -REACH; z < REACH; z += step) {
				const { position, tint } = squares[squareOf(x + step / 2, z + step / 2)] as (typeof squares)[number];
				// Two triangles: (a, c, b) and (b, c, d), of the corners a at (x, z), b a step along x, c a step along z, d both.
				for (const [dx, dz] of [
					[0, 0],
					[0, 1],
					[1, 0],
					[1, 0],
					[0, 1],
					[1, 1],
				] as const) {
					corner.set(x + dx * step, 0, z + dz * step);
					position.push(corner.x, natural(corner.x, corner.z) - 0.3 + sunkBy(corner.x, corner.z, step), corner.z);
					// The fine ground's own paint, so rich ground reads from above as dark rock stained with ore.
					tint.push(...surfaceAt(corner.x + 0.37, corner.z + 0.21).paint);
				}
			}
			yield;
		}

		// Reefs and kelp where the fishing is good: each a mound of rock with coral on it, or a stand of kelp. They show
		// from above as they always did, and close to they are made of pieces a diver's size.
		const at = (parts: THREE.BufferGeometry[], x: number, y: number, z: number, size: number, tall = size, turn = 0) => parts.map((g) => g.scale(size, tall, size).rotateY(turn).translate(x, y, z));
		for (const { n, x, z, y, s } of mounds) {
			const { growth } = squares[squareOf(x, z)] as (typeof squares)[number];
			const from = growth.length;
			// Kelp is of cold water: in warm water the mound is a reef too.
			if (n % 3 === 0 && gardenAt(x, z) < 0.5) {
				for (let k = 0; k < 6; k++) {
					const [a, r] = [k * 1.05 + n, 0.25 + 0.5 * hashed(n + k * 0.13)];
					growth.push(...at(farKelp(n + k), x + r * Math.cos(a), y, z + r * Math.sin(a), 0.9 + 0.4 * hashed(k + n), (1.8 + 2.2 * hashed(n * 3 + k)) * s, a));
				}
			} else {
				growth.push(painted(blob(0.9 * s, x, y + 0.05, z, [1, 0.42, 0.85], 7, 4), ROCK), painted(blob(0.5 * s, x + 0.6 * s, y + 0.02, z + 0.3 * s, [1, 0.5, 1], 6, 3), [0.3, 0.33, 0.35]));
				for (let k = 0; k < 7; k++) {
					const [a, r] = [k * 0.9 + n, (0.15 + 0.6 * hashed(n + k * 0.31)) * s];
					const kind = (["stag", "brain", "fan"] as const)[(n + k) % 3] as "stag" | "brain" | "fan";
					growth.push(...at(kind === "brain" ? DECOR.brain(false) : DECOR[kind](), x + r * Math.cos(a), y + 0.3 * s * (1 - r / s), z + r * Math.sin(a), (0.25 + 0.3 * hashed(k * 7 + n)) * s, undefined, a * 3));
				}
			}
			heaps.push({ square: squareOf(x, z), x, z, s, from, to: growth.length, start: 0, count: 0 });
			yield;
		}
		// Broken ground has rock standing on it: stacks left when the wall behind them fell away, here and there two of
		// them with a slab still lying across (an arch to swim through), and slabs jutting from the lips of the walls.
		// Sponges and corals grow on all of it, most where the light is.
		for (const crag of crags) {
			const { growth, life } = squares[squareOf(crag.x, crag.z)] as (typeof squares)[number];
			const grow = (x: number, y: number, z: number, seed: number) => life.push(...growthOn(x, y, z, 0.35 + 0.45 * hashed(seed + 0.2), seed));
			if (crag.slab) {
				// Half its length over the drop; a second, smaller, under it as often as not.
				const [dx, dz] = [Math.cos(crag.turn), Math.sin(crag.turn)];
				const top = crag.y + 0.35;
				growth.push(slabOf(crag.x + dx * crag.span * 0.2, top, crag.z + dz * crag.span * 0.2, crag.span, crag.wide, crag.high, crag.turn, crag.n));
				if (hashed(crag.n + 0.6) < 0.5) growth.push(slabOf(crag.x + dx * crag.span * 0.05, top - crag.high * 1.6, crag.z + dz * crag.span * 0.05, crag.span * 0.75, crag.wide * 0.8, crag.high * 0.9, crag.turn + 0.3, crag.n + 3));
				for (let k = 0; k < 3; k++) grow(crag.x + dx * crag.span * (0.1 + 0.2 * k) + (hashed(crag.n + k) - 0.5) * crag.wide * 0.6, top + crag.high * 0.45, crag.z + dz * crag.span * (0.1 + 0.2 * k) + (hashed(crag.n + k + 0.5) - 0.5) * crag.wide * 0.6, crag.n + k * 1.7);
				yield;
				continue;
			}
			const legs = [{ x: crag.x, z: crag.z, r: crag.wide }, ...(crag.arch ? [{ ...legOf(crag), r: crag.wide * 0.9 }] : [])];
			for (const [which, leg] of legs.entries()) {
				const base = natural(leg.x, leg.z);
				growth.push(...stackOf(leg.x, leg.z, base, leg.r, crag.high, crag.n + which * 9));
				// Growth round its foot, on its shoulders and on its cap.
				for (let k = 0; k < 6; k++) {
					const [a, up] = [k * 1.1 + crag.n, [0, 0, 0.5, 0.75, 1, 1][k] ?? 0];
					const out = up === 1 ? leg.r * 0.35 : up === 0 ? leg.r * 1.15 : leg.r * 0.7;
					grow(leg.x + out * Math.cos(a), base + crag.high * up * 0.97, leg.z + out * Math.sin(a), crag.n + which * 5 + k * 0.9);
				}
			}
			if (crag.arch) {
				const other = legOf(crag);
				const [mx, mz] = [(crag.x + other.x) / 2, (crag.z + other.z) / 2];
				const top = Math.min(natural(crag.x, crag.z), natural(other.x, other.z)) + crag.high * 0.9;
				growth.push(slabOf(mx, top, mz, crag.span + crag.wide * 1.9, crag.wide * 1.5, crag.high * 0.2, crag.turn, crag.n + 5));
				for (let k = 0; k < 4; k++) grow(mx + (k - 1.5) * 0.3 * crag.span * Math.cos(crag.turn), top + crag.high * 0.1, mz + (k - 1.5) * 0.3 * crag.span * Math.sin(crag.turn), crag.n + 20 + k);
			}
			yield;
		}
		for (const [which, square] of squares.entries()) {
			if (!square.position.length) continue;
			// Where each mound's pieces lie in the merged drawing: after the ground, in the order they were made.
			const counts = square.growth.map((g) => g.getAttribute("position").count);
			for (const heap of heaps) {
				if (heap.square !== which) continue;
				heap.start = square.position.length / 3 + counts.slice(0, heap.from).reduce((sum, n) => sum + n, 0);
				heap.count = counts.slice(heap.from, heap.to).reduce((sum, n) => sum + n, 0);
			}
			const ground = new THREE.BufferGeometry();
			ground.setAttribute("position", new THREE.Float32BufferAttribute(square.position, 3));
			ground.setAttribute("aTint", new THREE.Float32BufferAttribute(square.tint, 3));
			ground.computeVertexNormals();
			const merged = mergeGeometries([ground, ...square.growth]);
			ground.dispose();
			for (const g of square.growth) g.dispose();
			const mesh = scene.bound(scene.adopt(new THREE.Mesh(merged, floorLook)), { sunk: true });
			mesh.name = `seabed:bed:${beds.length}`;
			mesh.position.set(-slid.x, 0, -slid.z);
			for (const heap of heaps) if (heap.square === which) heap.bed = beds.length;
			bedGround.push(square.position.length / 3);
			beds.push(mesh);
			if (square.life.length) {
				const grown = scene.bound(scene.adopt(new THREE.Mesh(mergeGeometries(square.life), lifeLook)), { sunk: true });
				for (const g of square.life) g.dispose();
				grown.name = `seabed:life:${lifeBeds.length}`;
				grown.position.set(-slid.x, 0, -slid.z);
				lifeBeds.push(grown);
			}
			yield;
		}
		// Ground cleared before the beds were made (a save put back) has its mounds taken away now.
		clearHeaps(0, 0, 0);
	})();
	let raised = false;
	/** Goes on with making the bed for `budget` milliseconds. */
	const raise = (budget: number) => {
		const until = performance.now() + budget;
		while (!raised) {
			raised = raising.next().done === true;
			if (performance.now() >= until) return;
		}
	};

	/** Where the warm sand is grown over with seagrass: 0 bare to 1 a meadow. */
	const meadowAt = (x: number, z: number) => ramp(0.58, 0.72, noise(x * 0.11, z * 0.11, 23));
	// The reef's animals stand on the ground as it is drawn near the eye: over the true floor by its ripples and rock.
	const reef = createReef(scene, (x, z) => floor(x, z) + 0.012 + liftAt(x, z), FLOOR_TOP);
	// The living bottom (ecology.ts): rocks, coral and plants laid by patch round the eye, growing and spreading, and
	// the fish and animals that live in each, schooled by boids.
	// Ground cleared of growth (dug, drained, mined) loses the old pieces too: laid again without them.
	const ecology = createEcology(scene, {
		floor: (x, z) => lifeFloor(x, z, floor(x, z) + liftAt(x, z)),
		warmAt: gardenAt,
		rockyAt: (x, z) => groundAt(x, z).rock,
		onClear: (x, z, r) => {
			relay();
			clearHeaps(x, z, r);
		},
	});
	// Its schools are the reef's fish now: the reef keeps only its fish round what is built, and its animals.
	reef.wildFish(false);
	/**
	 * What the living bottom grows in place of the old pieces, near the eye: its rocks, coral, fans, kelp and seagrass
	 * stand there instead, and the reef's animals keep to them. Out past it, the old pieces still fill the distance.
	 */
	const REPLACED = new Set<string>(["rock", "boulder", "tubes", "fan", "kelp", "stag", "brain", "bommie", "bommie2", "seagrass"]);
	/** The old pieces that read worst (the faceted kelp, the pastel sponges, the paper fans): not laid at any distance. */
	const RETIRED = new Set<string>(["tubes", "fan", "kelp"]);
	/** What is built under the water round the town, as the game last said; and where the eye was when it was last filled. */
	let structures: Structure[] = [];
	let structuresKey = "";
	const gathered = { x: 1e9, z: 1e9, key: "" };
	const eyeAt = new THREE.Vector3(0, 10, 0);
	const walker = new THREE.Vector3();
	let clock = 0;
	let paraded = false;
	const laid = { x: 1e9, z: 1e9 };
	/** How far round the eye the growth is stood. */
	const NEAR = 13;
	const placing = new THREE.Matrix4();
	const turned = new THREE.Quaternion();
	const UP = new THREE.Vector3(0, 1, 0);
	const [spot, size] = [new THREE.Vector3(), new THREE.Vector3()];
	// The ground and the growth are worked out into buffers of their own and only then put in place of what is drawn
	// (`show`): so the working out can be spread over as many frames as it needs, a few milliseconds of each, where it
	// used to stop the frame it fell in for thirty or forty every couple of strokes of a swim.
	const backAt = new Float32Array(patchAt.length);
	const backTint = new Float32Array(patchAt.length);
	const backNormal = new Float32Array(patchAt.length);
	const backs = Object.fromEntries((Object.keys(DECOR) as Decor[]).map((kind) => [kind, { matrix: new Float32Array(ROOM[kind] * 16), count: 0, top: -Infinity }])) as Record<Decor, { matrix: Float32Array; count: number; top: number }>;
	/** What has been worked out and not yet shown: round where, how high the ground stands in it, and what life gathers round. */
	let worked: { x: number; z: number; highest: number; homes: Home[] } | null = null;
	/**
	 * Works out the fine ground and the growth round a point of the world, into the buffers at the back. It stops to
	 * let a frame go by (`yield`) every so often; run to its end, it leaves `worked` to be shown.
	 */
	const lay = function* (cx: number, cz: number): Generator<undefined, void, undefined> {
		const [x0, z0] = [Math.round(cx / FINE) * FINE - (SPAN / 2) * FINE, Math.round(cz / FINE) * FINE - (SPAN / 2) * FINE];
		let highest = -Infinity;
		for (let i = 0; i <= SPAN; i++) {
			for (let j = 0; j <= SPAN; j++) {
				const [x, z] = [x0 + j * FINE, z0 + i * FINE];
				const { paint, lift } = surfaceAt(x, z);
				// The edge comes down to the coarse ground, so the join does not show.
				const edge = Math.min(1, Math.min(i, j, SPAN - i, SPAN - j) / 8);
				const n = (i * (SPAN + 1) + j) * 3;
				backAt[n] = x;
				// Where the bottom has been dug near by, the fine ground is let down under the hole's own drawing (`redig`).
				backAt[n + 1] = natural(x, z) + sunkBy(x, z, FINE) + 0.012 + lift * edge;
				backAt[n + 2] = z;
				backTint.set(paint, n);
				highest = Math.max(highest, backAt[n + 1] as number);
			}
			if (i % 4 === 3) yield;
		}
		// Its normals, as `computeVertexNormals` has them: each face's, weighted by its area, summed at its corners.
		backNormal.fill(0);
		for (let t = 0; t < order.length; t += 3) {
			const [a, b, c] = [(order[t] as number) * 3, (order[t + 1] as number) * 3, (order[t + 2] as number) * 3];
			const [ux, uy, uz] = [(backAt[c] as number) - (backAt[b] as number), (backAt[c + 1] as number) - (backAt[b + 1] as number), (backAt[c + 2] as number) - (backAt[b + 2] as number)];
			const [vx, vy, vz] = [(backAt[a] as number) - (backAt[b] as number), (backAt[a + 1] as number) - (backAt[b + 1] as number), (backAt[a + 2] as number) - (backAt[b + 2] as number)];
			const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
			for (const at of [a, b, c]) {
				backNormal[at] = (backNormal[at] as number) + nx;
				backNormal[at + 1] = (backNormal[at + 1] as number) + ny;
				backNormal[at + 2] = (backNormal[at + 2] as number) + nz;
			}
			if (t % 9000 === 8997) yield;
		}
		for (let n = 0; n < backNormal.length; n += 3) {
			const [x, y, z] = [backNormal[n] as number, backNormal[n + 1] as number, backNormal[n + 2] as number];
			const k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
			backNormal[n] = x * k;
			backNormal[n + 1] = y * k;
			backNormal[n + 2] = z * k;
		}
		yield;
		for (const back of Object.values(backs)) {
			back.count = 0;
			back.top = -Infinity;
		}
		/** What life gathers round, for the reef's fish and animals. */
		const homes: Home[] = [];
		const HOMES: Partial<Record<Decor, Home["kind"]>> = { stag: "stag", brain: "coral", fan: "coral", bommie: "coral", bommie2: "coral", boulder: "rock", rock: "rock", ledge: "ledge", kelp: "kelp", seagrass: "grass", anemone: "anemone", plumose: "plumose", plumoseOrange: "plumose", clam: "clam", tubes: "sponge" };
		const put = (kind: Decor, x: number, y: number, z: number, w: number, h: number, turn: number) => {
			if (RETIRED.has(kind) || (REPLACED.has(kind) && Math.hypot(x - cx, z - cz) < ECO_NEAR)) return;
			if (kind !== "mote" && ecology.isCleared(x, z)) return;
			const back = backs[kind];
			if (back.count >= ROOM[kind]) return;
			placing.compose(spot.set(x, y, z), turned.setFromAxisAngle(UP, turn), size.set(w, h, w)).toArray(back.matrix, back.count++ * 16);
			back.top = Math.max(back.top, y + h * tall[kind]);
			const home = HOMES[kind];
			if (home && (kind !== "rock" || w > 0.2) && (kind !== "kelp" || lattice(Math.round(x * 10), Math.round(z * 10), 3) < 0.25)) homes.push({ kind: home, x, y, z, size: w * 0.5, warm: gardenAt(x, z) > 0.5 });
		};
		const CELL = 1;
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
			yield;
		}
		worked = { x: cx, z: cz, highest, homes };
	};
	/** Puts what has been worked out in place of what is drawn. */
	const show = () => {
		if (!worked) return;
		const { x: cx, z: cz, highest, homes } = worked;
		worked = null;
		laid.x = cx;
		laid.z = cz;
		for (const [name, from] of [
			["position", backAt],
			["aTint", backTint],
			["normal", backNormal],
		] as const) {
			const to = patch.getAttribute(name) as THREE.BufferAttribute;
			(to.array as Float32Array).set(from);
			to.needsUpdate = true;
		}
		scene.sink(fine, highest + 0.01);
		for (const kind of Object.keys(decor) as Decor[]) {
			const [mesh, back] = [decor[kind], backs[kind]];
			mesh.count = back.count;
			// What drifts goes a hand's breadth up and down; nothing else leaves its own height.
			scene.sink(mesh, back.top + 0.15);
			if (!back.count) continue;
			(mesh.instanceMatrix.array as Float32Array).set(back.matrix.subarray(0, back.count * 16));
			mesh.instanceMatrix.clearUpdateRanges();
			mesh.instanceMatrix.addUpdateRange(0, back.count * 16);
			mesh.instanceMatrix.needsUpdate = true;
		}
		// What has been built on the bottom near by draws the most.
		for (const there of built.values()) if (Math.hypot(there.x - cx, there.z - cz) < NEAR) homes.push({ kind: "build", build: there.kind, x: there.x, y: floor(there.x, there.z), z: there.z, size: 1.5, warm: gardenAt(there.x, there.z) > 0.5 });
		if (!paraded) reef.lay([...homes, ...ecology.homes(cx, cz, ECO_NEAR)], cx, cz);
	};
	/** The working out under way, and round where. */
	let work: { steps: Generator<undefined, void, undefined>; x: number; z: number } | null = null;
	/** Whatever is laid, worked out or being worked out is of a seabed that has changed since: all of it is to be done again. */
	const relay = () => {
		laid.x = 1e9;
		worked = work = null;
	};
	/** Goes on with the working out for `budget` milliseconds; true once it is done. */
	const labour = (budget: number) => {
		if (!work) return false;
		const until = performance.now() + budget;
		for (;;) {
			if (work.steps.next().done) {
				work = null;
				return true;
			}
			if (performance.now() >= until) return false;
		}
	};
	// The fine ground and the growth are only there for an eye near or under the surface, and are laid again when it has
	// moved on a few strokes. The scene says where the eye is before each frame is drawn.
	let close = false;
	const STROKES = 2.2;
	const went = { x: 0, z: 0, at: 0 };
	scene.watch((eye) => {
		// The bed itself, if it is still being made: a little of it, or the rest of it now if the sea no longer hides it.
		if (!raised) raise(scene.hides(bedTop + 0.3) ? 4 : Infinity);
		eyeAt.set(eye.x, eye.y, eye.z);
		close = eye.y < 3.5;
		fine.visible = close;
		const [x, z] = [eye.x + slid.x, eye.z + slid.z];
		// How fast the eye is going over the bottom, metres a second.
		const now = performance.now();
		const pace = Math.hypot(x - went.x, z - went.z) / Math.max(0.004, (now - went.at) / 1000);
		Object.assign(went, { x, z, at: now });
		if (!close) {
			for (const mesh of Object.values(decor)) mesh.visible = false;
			return;
		}
		const off = (at: { x: number; z: number } | null) => (at ? Math.hypot(x - at.x, z - at.z) : Infinity);
		// From above an open sea none of it shows (the scene leaves it out): what is worked out then waits to be shown.
		const hidden = scene.hides(growthTop);
		if (worked && !hidden && off(worked) < off(laid)) show();
		if (off(laid) > STROKES && off(worked) > STROKES) {
			// Working out for somewhere the eye has since left behind is given up; and above an open sea none is begun
			// from a boat under way, which will be somewhere else before it is done.
			if (work && (off(work) > 2 * STROKES || (hidden && pace > 4))) work = null;
			if (!work && (!hidden || pace < 4)) {
				// It is worked out into the same buffers as whatever was waiting to be shown, which is stale by now.
				worked = null;
				work = { steps: lay(x, z), x, z };
			}
			// An eye under the water with nothing laid anywhere near it (it has only now gone under, or the seabed has
			// changed) cannot wait: all of it at once. Otherwise two milliseconds a frame; fewer still while none of it can
			// be seen, when it is only being got ready in case the eye goes under here.
			// (Shown at once only then: otherwise in the next frame, which has none of the working out to do as well.)
			const budget = eye.under && off(laid) > NEAR / 2 ? Infinity : hidden ? 1 : 2;
			if (labour(budget) && budget === Infinity) show();
		}
		for (const mesh of Object.values(decor)) mesh.visible = mesh.count > 0;
	});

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
	const schooling = scene.shader(SCHOOLING, LIVING);
	const turning = { value: 0 };
	schooling.uniforms = { ...schooling.uniforms, uSpin: turning };
	const shoals: { mesh: THREE.Mesh; spin: number; x: number; z: number }[] = [];
	for (let n = 0; n < 260 && shoals.length < 34; n++) {
		const [x, z] = [(hashed(n + 3.3) - 0.5) * 2 * (REACH - 20), (hashed(n + 5.9) - 0.5) * 2 * (REACH - 20)];
		if (fishAt(x, z) < 0.55) continue;
		const mesh = scene.bound(scene.adopt(new THREE.Mesh(kinds[n % kinds.length], schooling)), { sunk: true, pad: 0.4 });
		mesh.name = `seabed:shoal:${shoals.length}`;
		mesh.position.set(x, -2.2 - hashed(n + 1.1) * 3.5, z);
		const spin = 0.12 + hashed(n + 2.2) * 0.2;
		mesh.onBeforeRender = () => {
			turning.value = spin;
			schooling.uniformsNeedUpdate = true;
		};
		shoals.push({ mesh, spin, x, z });
	}

	const built = new Map<string, { mesh: THREE.Mesh; x: number; z: number; kind: SeabedId }>();
	const key = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
	const ray = new THREE.Raycaster();

	// ── Where the bottom has been dug (dig.ts) ──
	// Each chunk of the dug field with anything dug in it is drawn by itself, finely (a point every 0.6 m, as the field
	// has them), a hand's breadth over where the fine ground would lie undug: the fine and the coarse ground are let
	// down under it there, so the hole is seen as it is. Only the chunks a stroke touched are drawn again.
	const holes = new Map<string, THREE.Mesh>();
	const WET_SAND: Rgb = [0.36, 0.38, 0.33];
	const redig = (cx: number, cz: number) => {
		const k = `${cx},${cz}`;
		const old = holes.get(k);
		if (old) {
			scene.drop(old);
			old.geometry.dispose();
			holes.delete(k);
		}
		// The fine ground is let down a fine step round what is dug (`settleGround`), so a chunk next to a dug one may be
		// drawn for its edge alone.
		const [x0, z0] = [cx * DIG.chunk * DIG.cell, cz * DIG.chunk * DIG.cell];
		const span = DIG.chunk * DIG.cell;
		if (!dug || dug.deepest(x0 - FINE - DIG.cell, z0 - FINE - DIG.cell, x0 + span + FINE + DIG.cell, z0 + span + FINE + DIG.cell) >= -0.002) return;
		const n = DIG.chunk + 1;
		const at = new Float32Array(n * n * 3);
		let top = -Infinity;
		for (let i = 0; i < n; i++)
			for (let j = 0; j < n; j++) {
				const [x, z] = [(cx * DIG.chunk + i) * DIG.cell, (cz * DIG.chunk + j) * DIG.cell];
				const { lift } = surfaceAt(x, z);
				const deep = dug?.at(x, z) ?? 0;
				const o = (i * n + j) * 3;
				at[o] = x;
				at[o + 1] = floor(x, z) + 0.016 + lift * (1 - ramp(0, 0.03, -deep));
				at[o + 2] = z;
				top = Math.max(top, at[o + 1] as number);
			}
		// The hole's surface and sides, cut into bands where they are steep (dig.ts `sliceFace`), each corner painted for
		// how far it lies under the bottom as it was: the bottom's own sand at the lip, then the clay, the stone, the
		// ore-bearing rock, and bedrock dark at the foot (dig.ts `layerTint`).
		const position: number[] = [];
		const tint: number[] = [];
		const field = dug;
		const paint = (x: number, y: number, z: number) => {
			const deep = field.at(x, z);
			const { paint: own } = surfaceAt(x, z);
			const lip = blend(blend(own, WET_SAND, ramp(0, 0.04, -deep) * 0.6), ORE_STAIN, 0.25 * ramp(0.5, 0.8, oreAt(x, z)) * ramp(0.01, 0.05, -deep));
			return layerTint(floor(x, z) - deep + 0.016 - y, bedrockAt(x, z), lip);
		};
		const pad = FINE + DIG.cell;
		const corner = (i: number, j: number): [number, number, number] => {
			const o = (i * n + j) * 3;
			return [at[o]!, at[o + 1]!, at[o + 2]!];
		};
		const emit = (p: [number, number, number], q: [number, number, number], r: [number, number, number]) => {
			for (const v of [p, q, r]) {
				position.push(v[0], v[1], v[2]);
				tint.push(...paint(v[0], v[1], v[2]));
			}
		};
		// Only the squares where the fine ground has been let down (within a fine step of anything dug): there the hole's
		// own surface is the ground, and the rest of the chunk is the ground as it lies.
		for (let i = 0; i < DIG.chunk; i++)
			for (let j = 0; j < DIG.chunk; j++) {
				const [x, z] = [(cx * DIG.chunk + i) * DIG.cell, (cz * DIG.chunk + j) * DIG.cell];
				if (dug.deepest(x - pad, z - pad, x + DIG.cell + pad, z + DIG.cell + pad) >= -0.002) continue;
				const [a, b, c, d] = [corner(i, j), corner(i, j + 1), corner(i + 1, j), corner(i + 1, j + 1)];
				sliceFace(a, b, c, BAND, emit);
				sliceFace(b, d, c, BAND, emit);
			}
		if (!position.length) return;
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
		g.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
		g.computeVertexNormals();
		const mesh = scene.bound(scene.adopt(new THREE.Mesh(g, floorLook)), { sunk: true });
		mesh.name = `seabed:dug:${k}`;
		mesh.position.set(-slid.x, 0, -slid.z);
		scene.sink(mesh, top + 0.01);
		holes.set(k, mesh);
	};
	/** Lets the fine ground (as it is laid now) and the coarse beds down where the bottom has been dug in a box. */
	const settleGround = (x0: number, z0: number, x1: number, z1: number) => {
		const fineAt = patch.getAttribute("position") as THREE.BufferAttribute;
		const a = fineAt.array as Float32Array;
		let moved = false;
		for (let i = 0; i <= SPAN; i++)
			for (let j = 0; j <= SPAN; j++) {
				const o = (i * (SPAN + 1) + j) * 3;
				const [x, z] = [a[o] as number, a[o + 2] as number];
				if (x < x0 - FINE || x > x1 + FINE || z < z0 - FINE || z > z1 + FINE) continue;
				const edge = Math.min(1, Math.min(i, j, SPAN - i, SPAN - j) / 8);
				a[o + 1] = natural(x, z) + sunkBy(x, z, FINE) + 0.012 + liftAt(x, z) * edge;
				moved = true;
			}
		if (moved) fineAt.needsUpdate = true;
		beds.forEach((bed, b) => {
			const pos = bed.geometry.getAttribute("position") as THREE.BufferAttribute;
			const p = pos.array as Float32Array;
			const count = bedGround[b] ?? 0;
			let changed = false;
			for (let v = 0; v < count; v++) {
				const [x, z] = [p[v * 3] as number, p[v * 3 + 2] as number];
				if (x < x0 - step || x > x1 + step || z < z0 - step || z > z1 + step) continue;
				p[v * 3 + 1] = natural(x, z) - 0.3 + sunkBy(x, z, step);
				changed = true;
			}
			if (changed) pos.needsUpdate = true;
		});
	};
	/** Takes away the coarse beds' mounds of rock and coral (and stands of kelp) that stand in cleared ground: all of them that do, with no circle given. */
	function clearHeaps(x: number, z: number, r: number) {
		for (const heap of heaps) {
			if (heap.bed === undefined || !heap.count) continue;
			const near = r > 0 ? Math.hypot(heap.x - x, heap.z - z) <= r + heap.s * 0.5 : ecology.isCleared(heap.x, heap.z);
			if (!near) continue;
			const bed = beds[heap.bed];
			if (!bed) continue;
			const pos = bed.geometry.getAttribute("position") as THREE.BufferAttribute;
			const p = pos.array as Float32Array;
			// Its points all drawn to one point under the ground: nothing of it is seen.
			for (let v = heap.start; v < heap.start + heap.count; v++) p.set([heap.x, natural(heap.x, heap.z) - 1, heap.z], v * 3);
			pos.needsUpdate = true;
			heap.count = 0;
		}
	}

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
			relay();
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
		/**
		 * The bottom has been dug in these chunks of the dug field (dig.ts, as "cx,cz"): each is drawn again, and the
		 * ground under it let down. With none given, every chunk there is (a save put back, or another town's ground).
		 */
		dug(touched?: Iterable<string>) {
			// Each chunk touched, and those round it: the ground let down round a hole may reach into them. With none named,
			// every chunk drawn and every one dug.
			const near = new Set<string>(touched ? [] : holes.keys());
			for (const k of touched ?? (dug && "keys" in dug ? (dug as DigField).keys().map((at) => at.join(",")) : [])) {
				const [cx, cz] = k.split(",").map(Number) as [number, number];
				for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) near.add(`${cx + i},${cz + j}`);
			}
			const list = [...near];
			if (!list.length) return;
			let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
			for (const k of list) {
				const [cx, cz] = k.split(",").map(Number) as [number, number];
				redig(cx, cz);
				const span = DIG.chunk * DIG.cell;
				[x0, z0, x1, z1] = [Math.min(x0, cx * span), Math.min(z0, cz * span), Math.max(x1, (cx + 1) * span), Math.max(z1, (cz + 1) * span)];
			}
			settleGround(x0, z0, x1, z1);
			gathered.key = "";
		},
		/** For tests: the chunks of dug ground drawn. */
		holes: () => [...holes.keys()],
		/** Slides the whole seabed under the view: the town above has drifted `dx`, `dz` from where the world's middle was drawn. */
		shift(dx: number, dz: number) {
			slid.x = dx;
			slid.z = dz;
			for (const hole of holes.values()) hole.position.set(-dx, 0, -dz);
			for (const bed of beds) bed.position.set(-dx, 0, -dz);
			for (const grown of lifeBeds) grown.position.set(-dx, 0, -dz);
			fine.position.set(-dx, 0, -dz);
			for (const mesh of Object.values(decor)) mesh.position.set(-dx, 0, -dz);
			for (const shoal of shoals) shoal.mesh.position.set(shoal.x - dx, shoal.mesh.position.y, shoal.z - dz);
			for (const there of built.values()) there.mesh.position.set(there.x - dx, 0, there.z - dz);
			reef.shift(dx, dz);
			ecology.shift(dx, dz);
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
			// Round what is built: filled again when the eye has moved on, or what is built has changed.
			if (close && (structuresKey !== gathered.key || Math.hypot(eyeAt.x - gathered.x, eyeAt.z - gathered.z) > 2.5)) {
				Object.assign(gathered, { x: eyeAt.x, z: eyeAt.z, key: structuresKey });
				reef.gather(
					structures.map((st) => ({ ...st, warm: gardenAt(st.x + slid.x, st.z + slid.z) > 0.5 })),
					eyeAt.x,
					eyeAt.z,
				);
			}
			// The bottom's animals are walked only where they can be seen: not from above an open sea.
			if (close && !scene.hides(FLOOR_TOP + 1)) reef.tick(clock, walker.set(eyeAt.x + slid.x, eyeAt.y, eyeAt.z + slid.z));
			reef.show(close, close);
			ecology.tick(dt, { x: eyeAt.x + slid.x, y: eyeAt.y, z: eyeAt.z + slid.z }, close && !scene.hides(-0.2));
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
			return [...new Set([...reef.sighted({ x: x + slid.x, y, z: z + slid.z }, { x, y, z }, reach), ...ecology.seen(x + slid.x, y, z + slid.z, reach).map((one) => one.id)])];
		},
		/** The same, with where each is in the scene. */
		seen(x: number, y: number, z: number, reach: number) {
			return [...reef.seen({ x: x + slid.x, y, z: z + slid.z }, { x, y, z }, reach, slid), ...ecology.seen(x + slid.x, y, z + slid.z, reach).map((one) => ({ ...one, x: one.x - slid.x, z: one.z - slid.z }))];
		},
		/** For tests: how many of each fish and animal are laid round the eye. */
		reefCounts: () => reef.counts(),
		/** For tests: the rock stacks and arches on broken ground, nearest a point of the view first. */
		crags: (x = 0, z = 0) => crags.map((one) => ({ x: one.x - slid.x, z: one.z - slid.z, y: one.y, high: one.high, arch: one.arch, slab: one.slab })).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)),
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
		/** Says what the water is, so the right things grow in it: coral in warm water, kelp in cold. Without it each stretch of bottom is one or the other as it falls. */
		waters(kind: "warm" | "cold" | null) {
			waters = kind;
			ecology.reseed(ecology.model.seed);
			relay();
			gathered.key = "";
		},
		/** The living bottom: what grows and what lives on it, to plant in and let go into (ecology.ts). */
		ecology,
		/** Lays the living bottom from a world's seed: different seas, different life. */
		lifeSeed(n: number) {
			ecology.reseed(n);
		},
		/** Every shoal: where its middle is in the world, and how deep it swims. */
		shoals: () => shoals.map((shoal) => ({ x: shoal.x, y: shoal.mesh.position.y, z: shoal.z })),
	};
};
