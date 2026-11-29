/**
 * What is under the water: a seabed with ore showing where the ground is rich, reefs and kelp where the fish are,
 * and the fish themselves. Always there; it only shows when the sea's surface is thinned to look below.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { ball, box, cone, FRAGMENT, LAMP, painted, post, type Rgb, STILL, taper } from "./shapes";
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
const floor = (x: number, z: number) => DEPTH + 2.2 * Math.sin(x * 0.045 + 1) * Math.cos(z * 0.05) + 1.2 * Math.sin((x + z) * 0.11) + 2.4 * oreAt(x, z);

/** What can be built under the water. */
export const SEABED = [
	{ id: "kelp", label: "Kelp Farm", cost: 35 },
	{ id: "habitat", label: "Fish Habitat", cost: 50 },
	{ id: "rig", label: "Oil Rig", cost: 260 },
	{ id: "foundation", label: "Foundation", cost: 70 },
] as const;
export type SeabedId = (typeof SEABED)[number]["id"];

const STEEL: Rgb = [0.4, 0.44, 0.48];
const CONCRETE: Rgb = [0.6, 0.62, 0.62];
const BUOY: Rgb = [0.96, 0.7, 0.12];

/** Each build as parts standing on the seabed at height `y`, reaching up toward the surface at 0. */
const MAKERS: Record<SeabedId, (y: number) => THREE.BufferGeometry[]> = {
	// Lines of kelp grown on ropes between anchor blocks and marker buoys.
	kelp: (y) =>
		[-1.5, -0.5, 0.5, 1.5].flatMap((x) => [
			painted(box(0.3, 0.3, 0.3, x, y + 0.15, -1.6), CONCRETE),
			painted(box(0.3, 0.3, 0.3, x, y + 0.15, 1.6), CONCRETE),
			painted(box(0.04, 0.04, 3.2, x, -1.2, 0), STEEL),
			painted(ball(0.16, x, -0.15, -1.6), BUOY),
			painted(ball(0.16, x, -0.15, 1.6), BUOY),
			...[-1.2, -0.6, 0, 0.6, 1.2].map((z, n) => painted(box(0.1, 3.2 + (n % 2), 0.34, x, -1.2 - (3.2 + (n % 2)) / 2, z), KELP)),
		]),
	// Reef domes for fish to shelter in, with coral started on them.
	habitat: (y) =>
		[
			[0, 0, 0.9],
			[1.5, 0.5, 0.7],
			[-1.3, 0.9, 0.6],
			[0.4, -1.5, 0.75],
			[-1, -1.1, 0.55],
		].flatMap(([x, z, r], n) => [
			painted(new THREE.SphereGeometry(r as number, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(x as number, y, z as number), CONCRETE),
			painted(cone(0.24, 0.6, (x as number) + 0.2, y + (r as number) + 0.2, z as number, 5), CORALS[n % CORALS.length] as Rgb),
			painted(ball(0.2, (x as number) - 0.3, y + (r as number) * 0.8, (z as number) + 0.2), CORALS[(n + 1) % CORALS.length] as Rgb),
		]),
	// A steel jacket from the seabed to a deck above the waves, a derrick and a flare.
	rig: (y) => [
		...[-1, 1].flatMap((x) => [-1, 1].map((z) => painted(taper(0.14, 0.2, 2.4 - y, x * 1.1, (2.4 + y) / 2, z * 1.1, 6), STEEL))),
		...[y + 2, y + 5, -1].map((h) => painted(box(2.5, 0.12, 2.5, 0, h, 0), STEEL)),
		painted(box(3.2, 0.4, 3.2, 0, 2.5, 0), [0.9, 0.7, 0.12]),
		painted(box(1.2, 0.8, 1, -0.8, 3.1, -0.8), [0.92, 0.92, 0.9]),
		painted(taper(0.08, 0.5, 3, 0.7, 4.2, 0.5, 4), STEEL),
		painted(post(0.05, 2.4, -1.5, 3.9, 1.5, 5), STEEL),
		painted(ball(0.26, -1.5, 5.2, 1.5), LAMP),
		painted(post(0.06, 2.4 - y, 0.7, (2.4 + y) / 2, 0.5, 6), [0.14, 0.15, 0.17]),
	],
	// Piles driven into the seabed and tied to the deck above: it will not be moved.
	foundation: (y) => [
		painted(post(0.34, -0.5 - y, 0, (y - 0.5) / 2, 0, 8), CONCRETE),
		...[0, 1, 2].map((n) => painted(post(0.12, -0.5 - y, 0.62 * Math.cos(n * 2.09), (y - 0.5) / 2, 0.62 * Math.sin(n * 2.09), 6), STEEL)),
		painted(post(1, 0.5, 0, y + 0.25, 0, 8), CONCRETE),
		painted(post(0.8, 0.14, 0, -0.62, 0, 8), STEEL),
	],
};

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
	const shoals: { mesh: THREE.Mesh; spin: number }[] = [];
	for (let n = 0; n < 260 && shoals.length < 34; n++) {
		const [x, z] = [(hashed(n + 3.3) - 0.5) * 2 * (REACH - 20), (hashed(n + 5.9) - 0.5) * 2 * (REACH - 20)];
		if (fishAt(x, z) < 0.55) continue;
		const mesh = scene.adopt(new THREE.Mesh(kinds[n % kinds.length], material));
		mesh.position.set(x, -2.2 - hashed(n + 1.1) * 3.5, z);
		shoals.push({ mesh, spin: 0.25 + hashed(n + 2.2) * 0.4 });
	}

	const built = new Map<string, THREE.Mesh>();
	const key = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
	const ray = new THREE.Raycaster();

	return {
		/** Stands a seabed build at a point. */
		place(kind: SeabedId, x: number, z: number) {
			const y = floor(x, z);
			const mesh = scene.adopt(new THREE.Mesh(mergeGeometries(MAKERS[kind](y)), material));
			mesh.position.set(x, 0, z);
			built.set(key(x, z), mesh);
		},
		remove(x: number, z: number) {
			const mesh = built.get(key(x, z));
			if (!mesh) return;
			scene.drop(mesh);
			mesh.geometry.dispose();
			built.delete(key(x, z));
		},
		/** The point on the seabed under a place on screen (-1 to 1 each way), snapped to a coarse grid. */
		pick(camera: THREE.Camera, nx: number, ny: number) {
			ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
			const { origin, direction } = ray.ray;
			if (direction.y >= -0.02) return null;
			const t = (DEPTH - origin.y) / direction.y;
			const [x, z] = [origin.x + direction.x * t, origin.z + direction.z * t];
			if (Math.hypot(x, z) > REACH - 6) return null;
			return { x: Math.round(x / 2) * 2, z: Math.round(z / 2) * 2 };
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
	};
};
