import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { AIRSHIPS, ENVELOPES } from "@/game/airships";
import type { CraftModel } from "@/game/craft";

const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute("position").count) / 3;
const boxOf = (g: THREE.BufferGeometry) => {
	g.computeBoundingBox();
	return g.boundingBox as THREE.Box3;
};
/** What each is meant to be, in world units: 39 m at three quarters and 104.5 m at 0.55, a unit being 12 m. */
const MEANT: Record<keyof typeof AIRSHIPS, { budget: number; length: number; span: number; height: number }> = {
	blimp: { budget: 3500, length: 2.43, span: 0.6, height: 0.77 },
	v6: { budget: 6000, length: 4.8, span: 1.17, height: 1.29 },
};

describe.each(Object.entries(AIRSHIPS) as [keyof typeof AIRSHIPS, CraftModel][])("the %s", (kind, model) => {
	const hull = model.hull();
	const box = boxOf(hull);
	const meant = MEANT[kind];
	const world = (v: number) => v * model.scale;

	it("is drawn within its triangle budget, propellers and wheel and all", () => {
		const total = triangles(hull) + model.spinners.reduce((sum, s) => sum + triangles(s.make()), 0) + triangles(model.helm.control.make());
		expect(total).toBeLessThanOrEqual(meant.budget);
		expect(hull.getAttribute("aTint")).toBeTruthy();
	});

	it("is the size it is meant to be, and rests on its gondola's bottom", () => {
		expect(world(box.max.x - box.min.x)).toBeCloseTo(meant.length, 0);
		expect(Math.abs(world(box.max.x - box.min.x) / meant.length - 1)).toBeLessThan(0.1);
		expect(Math.abs(world(box.max.z - box.min.z) / meant.span - 1)).toBeLessThan(0.1);
		expect(Math.abs(world(box.max.y - box.min.y) / meant.height - 1)).toBeLessThan(0.1);
		expect(box.min.y).toBeCloseTo(0, 3);
	});

	it("has its propellers turning about +x, out of the hull's way and within its span", () => {
		expect(model.spinners.length).toBe(kind === "blimp" ? 2 : 3);
		for (const spinner of model.spinners) {
			const b = boxOf(spinner.make());
			expect(b.max.x - b.min.x).toBeLessThan(0.1);
			expect(b.max.y - b.min.y).toBeGreaterThan(0.15);
			expect(spinner.at[1] + b.min.y).toBeGreaterThan(0);
			expect(box.containsPoint(new THREE.Vector3(...spinner.at))).toBe(true);
		}
	});

	it("has a helm a person fits, the eye over the body, within the hull and under its envelope", () => {
		const { eye, body, control } = model.helm;
		expect(body).not.toBeNull();
		if (!body) return;
		expect(eye[1]).toBeGreaterThan(body.at[1]);
		expect(body.at[1]).toBeGreaterThanOrEqual(body.feet);
		// Seated, the eye is 0.07 world units over the seat; standing, a person's eye is about 0.13 over the feet.
		expect(world(eye[1] - body.at[1])).toBeCloseTo(body.seated ? 0.07 : 0.13, 2);
		expect(box.containsPoint(new THREE.Vector3(...eye))).toBe(true);
		expect(eye[1]).toBeLessThan(ENVELOPES[kind].lowest[1]);
		// The hands are on the rim, a little ahead of the body and below the eye.
		for (const grip of [control.right, control.left]) {
			expect(grip).toBeDefined();
			if (!grip) continue;
			const rim = Math.hypot(grip.at[1], grip.at[2]);
			expect(rim).toBeGreaterThan(0.02);
			expect(control.at[1] + grip.at[1]).toBeLessThan(eye[1]);
		}
		expect(control.at[0]).toBeGreaterThan(body.at[0]);
		expect(world(control.at[0] - body.at[0])).toBeLessThan(0.08);
		expect(control.axis).toBe("x");
	});

	it("hangs a slung load from under the gondola or the keel, near the middle", () => {
		const [x, y, z] = model.sling;
		expect(z).toBe(0);
		expect(Math.abs(x)).toBeLessThan(world(box.max.x - box.min.x));
		// The blimp's hook is let into its gondola's bumper; the V6's hangs under its keel, well below the envelope.
		const e = ENVELOPES[kind];
		expect(y).toBeLessThanOrEqual(kind === "blimp" ? 0.001 : e.axis - e.radius - 0.05);
		expect(y).toBeGreaterThanOrEqual(box.min.y);
	});

	it("says where its envelope is: the nose tip at the hull's front, the lowest point under the axis", () => {
		const e = ENVELOPES[kind];
		expect(e.nose[0]).toBeCloseTo(box.max.x, 1);
		expect(e.nose[1]).toBe(e.axis);
		expect(e.lowest[1]).toBeLessThan(e.axis - e.radius + 1e-6);
		expect(e.lowest[1]).toBeGreaterThan(0);
	});
});
