/**
 * What is under the water: a seabed with ore showing where the ground is rich, reefs and kelp where the fish are,
 * and the fish themselves. Always there; it only shows when the sea's surface is thinned to look below.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { ball, beam, blob, box, cone, FRAGMENT, LAMP, painted, post, type Rgb, STILL, taper, WINDOW } from "./shapes";
import { fishAt, oreAt } from "./world";

const SAND: Rgb = [0.5, 0.56, 0.5];
const SILT: Rgb = [0.3, 0.4, 0.42];
const ROCK: Rgb = [0.22, 0.26, 0.3];
const ORE: Rgb = [1.0, 0.72, 0.16];
const KELP: Rgb = [0.16, 0.44, 0.24];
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
/** A little fish, nose toward +x, turned and put somewhere. */
const swimmer = (x: number, y: number, z: number, tint: Rgb, turn = 0, s = 1) =>
	[p(box(0.34 * s, 0.14 * s, 0.07 * s, 0, 0, 0), tint), p(cone(0.1 * s, 0.16 * s, 0, 0, 0, 4).rotateZ(-Math.PI / 2).translate(-0.24 * s, 0, 0), tint)].map((g) => g.rotateY(turn).translate(x, y, z));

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
					p(beam([x, -1.2, z], [x + lean, -1.2 - long, z + 0.1], 0.07, 0.3), (n + row) % 2 ? KELP : KELP2),
					...[0.3, 0.55, 0.8].map((t, k) => p(new THREE.BoxGeometry(0.34, 0.05, 0.16).rotateZ(k % 2 ? 0.5 : -0.5).translate(x + lean * t + (k % 2 ? 0.16 : -0.16), -1.2 - long * t, z + 0.1 * t), KELP2)),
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
				...swimmer(x + r + 0.3, y + r * 0.6 + 0.2 * n, z - 0.2, FISHES[n % FISHES.length] as Rgb, n * 1.3, 0.8),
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
		...[0, 1, 2, 3].flatMap((n) => swimmer(1.6 * Math.cos(n * 1.1 + 0.4), y + 1.1 + 0.35 * n, 1.6 * Math.sin(n * 1.1 + 0.4), FISHES[n % FISHES.length] as Rgb, -n * 1.1 - 2, 0.5)),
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

export const createSeabed = (scene: TessellateScene) => {
	const material = scene.shader(STILL, FRAGMENT);
	const step = 6;
	const position: number[] = [];
	const tint: number[] = [];
	for (let x = -REACH; x < REACH; x += step) {
		for (let z = -REACH; z < REACH; z += step) {
			const corners = [
				[x, z],
				[x + step, z],
				[x, z + step],
				[x + step, z + step],
			].map(([cx, cz]) => new THREE.Vector3(cx as number, floor(cx as number, cz as number), cz as number));
			const [a, b, c, d] = corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
			for (const [p, q, r] of [
				[a, c, b],
				[b, c, d],
			] as const) {
				const [mx, mz] = [(p.x + q.x + r.x) / 3, (p.z + q.z + r.z) / 3];
				const ore = oreAt(mx, mz);
				// Rich ground is dark rock shot through with ore; the rest is sand and silt.
				const paint = ore > 0.6 ? (hashed(mx * 7 + mz) < (ore - 0.5) * 0.9 ? ORE : ROCK) : hashed(mx + mz * 3) < 0.5 ? SAND : SILT;
				for (const v of [p, q, r]) {
					position.push(v.x, v.y, v.z);
					tint.push(...paint);
				}
			}
		}
	}
	const ground = new THREE.BufferGeometry();
	ground.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	ground.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
	ground.computeVertexNormals();

	// Reefs and kelp where the fishing is good.
	const growth: THREE.BufferGeometry[] = [ground];
	for (let n = 0; n < 900; n++) {
		const [x, z] = [(hashed(n) - 0.5) * 2 * REACH, (hashed(n + 0.5) - 0.5) * 2 * REACH];
		const rich = fishAt(x, z);
		if (hashed(n + 0.25) > rich * rich) continue;
		const y = floor(x, z);
		const s = 0.6 + hashed(n + 0.7) * 1.2;
		if (n % 3 === 0) growth.push(painted(box(0.14, 3 * s, 0.5, x, y + 1.5 * s, z), KELP), painted(box(0.5, 2.2 * s, 0.14, x + 0.5, y + 1.1 * s, z + 0.3), KELP));
		else growth.push(painted(cone(0.7 * s, 1.1 * s, x, y + 0.5 * s, z, 6), CORALS[n % CORALS.length] as Rgb), painted(new THREE.SphereGeometry(0.45 * s, 7, 5).translate(x + 0.7 * s, y + 0.3 * s, z), CORALS[(n + 1) % CORALS.length] as Rgb));
	}
	const bed = scene.adopt(new THREE.Mesh(mergeGeometries(growth), material));

	// Shoals: each a ring of fish that swims round its own middle.
	const fish = (tintOf: Rgb) =>
		mergeGeometries(
			Array.from({ length: 14 }, (_, k) => {
				const a = (k / 14) * Math.PI * 2;
				const r = 2.2 + hashed(k) * 1.6;
				const body = [painted(box(0.7, 0.26, 0.12, 0, 0, 0), tintOf), painted(cone(0.2, 0.3, -0.45, 0, 0, 4).rotateZ(-Math.PI / 2).translate(-0.9, 0, 0), tintOf)];
				return body.map((g) => g.rotateY(-a - Math.PI / 2).translate(r * Math.cos(a), (hashed(k + 0.3) - 0.5) * 1.6, r * Math.sin(a)));
			}).flat(),
		);
	const kinds = FISHES.map(fish);
	const shoals: { mesh: THREE.Mesh; spin: number; x: number; z: number }[] = [];
	for (let n = 0; n < 260 && shoals.length < 34; n++) {
		const [x, z] = [(hashed(n + 3.3) - 0.5) * 2 * (REACH - 20), (hashed(n + 5.9) - 0.5) * 2 * (REACH - 20)];
		if (fishAt(x, z) < 0.55) continue;
		const mesh = scene.adopt(new THREE.Mesh(kinds[n % kinds.length], material));
		mesh.position.set(x, -2.2 - hashed(n + 1.1) * 3.5, z);
		shoals.push({ mesh, spin: 0.25 + hashed(n + 2.2) * 0.4, x, z });
	}

	const built = new Map<string, { mesh: THREE.Mesh; x: number; z: number }>();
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
			built.set(key(x, z), { mesh, x, z });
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
			for (const shoal of shoals) shoal.mesh.position.set(shoal.x - dx, shoal.mesh.position.y, shoal.z - dz);
			for (const there of built.values()) there.mesh.position.set(there.x - dx, 0, there.z - dz);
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
			for (const { mesh, spin } of shoals) mesh.rotation.y += spin * dt;
		},
		/** Thins a shoal: fishing is failing. `left` is the share of fish that stay, 0 to 1. */
		thin(left: number) {
			shoals.forEach(({ mesh }, n) => {
				mesh.visible = n / shoals.length < left;
			});
		},
		bed,
		/** Every shoal: where its middle is in the world, and how deep it swims. */
		shoals: () => shoals.map((shoal) => ({ x: shoal.x, y: shoal.mesh.position.y, z: shoal.z })),
	};
};
