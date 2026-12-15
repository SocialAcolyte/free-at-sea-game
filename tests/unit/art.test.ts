import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createBoat } from "@/game/boat";
import { flora } from "@/game/flora";
import { kitBaked } from "@/game/kit";
import { createHand } from "@/game/rig";
import { sculptIsland, sculptReady } from "@/game/sculpt";

// The budgets of docs/art-direction.md for the most-seen models, so a pass that makes them better does not make them dear.
const trianglesOf = (parts: THREE.BufferGeometry[]) => parts.reduce((sum, g) => sum + (g.index ? g.index.count : g.getAttribute("position").count) / 3, 0);
/** The hull a boat gives the scene, kept by a stand-in for the scene. */
const hullTriangles = (kind: "tug" | "skiff") => {
	const kept: THREE.BufferGeometry[] = [];
	const scene = new Proxy(
		{},
		{
			get: (_t, key) =>
				key === "extra"
					? (geometry: THREE.BufferGeometry) => {
							kept.push(geometry);
							return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
						}
					: () => new THREE.Group(),
		},
	);
	createBoat(scene as never, kind);
	return trianglesOf(kept.slice(0, 1));
};
const handTriangles = () => {
	let sum = 0;
	createHand(undefined, new THREE.MeshBasicMaterial()).group.traverse((o) => {
		if (o instanceof THREE.Mesh && o.visible) sum += trianglesOf([o.geometry as THREE.BufferGeometry]);
	});
	return sum;
};

describe("the most-seen models", () => {
	it("keep to their triangle budgets", () => {
		for (const id of ["float", "floor", "rail", "wall", "roof", "ladder"] as const) expect(trianglesOf(kitBaked(id)), id).toBeLessThan(300);
		expect(hullTriangles("skiff")).toBeLessThan(3500);
		expect(hullTriangles("tug")).toBeLessThan(3500);
		expect(handTriangles()).toBeLessThan(1500);
		for (const id of ["palm", "jungle", "oak"] as const) expect(flora(id).position.length / 9, id).toBeLessThan(250);
		// What the placement rules draw by the hundred (terrain/place.ts): every kind of each.
		for (const id of ["shells", "marram", "tundra", "outcrop", "thrift", "tableCoral", "sponge", "rubble"] as const) for (const pick of [0, 1, 2]) expect(flora(id, pick).position.length / 9, `${id} ${pick}`).toBeLessThan(600);
	});
	it("sculpted shrubs and boulders keep to theirs, and their faces look out", { timeout: 60000 }, async () => {
		await sculptReady();
		const made = sculptIsland(true);
		for (const kind of ["shrub", "boulder", "driftwood"] as const) {
			for (const variant of made[kind]) {
				expect(variant.triangles[0] ?? 0, kind).toBeLessThan(7000);
				// Outward: the normal of nearly every face points away from the middle of the model.
				const g = variant.levels[0] as THREE.BufferGeometry;
				g.computeBoundingBox();
				const mid = g.boundingBox?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3();
				const [at, normal] = [g.getAttribute("position"), g.getAttribute("normal")];
				let out = 0;
				for (let i = 0; i < at.count; i++) out += (at.getX(i) - mid.x) * normal.getX(i) + (at.getY(i) - mid.y) * normal.getY(i) + (at.getZ(i) - mid.z) * normal.getZ(i) > 0 ? 1 : 0;
				expect(out / at.count, kind).toBeGreaterThan(0.8);
			}
		}
	});
});
