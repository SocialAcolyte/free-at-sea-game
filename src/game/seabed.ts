/**
 * What is under the water: a seabed with ore showing where the ground is rich, reefs and kelp where the fish are,
 * and the fish themselves. Always there; it only shows when the sea's surface is thinned to look below.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { box, cone, FRAGMENT, painted, type Rgb, STILL } from "./shapes";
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

	return {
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
