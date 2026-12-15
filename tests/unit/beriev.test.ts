import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BE200_DOORS, BE200_SCOOPS, BERIEVS } from "@/game/beriev";

/**
 * What each is meant to come out as in the world (a unit is 12 m): its true length, span and height times the share of
 * true size it is drawn at, and the most triangles it may cost.
 */
const WANT = {
	mbr2: { length: 13.5 / 12, span: 19.0 / 12, height: 5.36 / 12, budget: 3500 },
	be12: { length: (30.17 * 0.75) / 12, span: (29.84 * 0.75) / 12, height: (7.94 * 0.75) / 12, budget: 3500 },
	be200: { length: (32.05 * 0.75) / 12, span: (32.78 * 0.75) / 12, height: (8.9 * 0.75) / 12, budget: 3500 },
	lun: { length: (73.8 * 0.6) / 12, span: (44 * 0.6) / 12, height: (19.2 * 0.6) / 12, budget: 6000 },
} as const;

const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute("position").count) / 3;
const built = (kind: keyof typeof BERIEVS) => {
	const craft = BERIEVS[kind];
	const hull = craft.hull();
	const spinners = craft.spinners.map((s) => ({ g: s.make(), at: s.at }));
	const bounds = new THREE.Box3().setFromBufferAttribute(hull.getAttribute("position") as THREE.BufferAttribute);
	for (const { g, at } of spinners) {
		g.computeBoundingBox();
		bounds.union(g.boundingBox!.clone().translate(new THREE.Vector3(...at)));
	}
	return { craft, hull, spinners, bounds };
};

describe.each(Object.keys(WANT) as (keyof typeof WANT)[])("the %s", (kind) => {
	const { craft, hull, spinners, bounds } = built(kind);
	const want = WANT[kind];

	it("is painted all over and keeps to its triangle budget", () => {
		expect(hull.getAttribute("aTint")).toBeDefined();
		expect(hull.getAttribute("aTint").count).toBe(hull.getAttribute("position").count);
		const tints = hull.getAttribute("aTint").array as Float32Array;
		expect(tints.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
		const total = triangles(hull) + spinners.reduce((sum, s) => sum + triangles(s.g), 0);
		expect(total).toBeLessThanOrEqual(want.budget);
	});

	it("comes out its true length, span and height times the share of true size it is drawn at", () => {
		const size = bounds.getSize(new THREE.Vector3()).multiplyScalar(craft.scale);
		expect(size.x).toBeGreaterThan(want.length * 0.9);
		expect(size.x).toBeLessThan(want.length * 1.1);
		expect(size.z).toBeGreaterThan(want.span * 0.9);
		expect(size.z).toBeLessThan(want.span * 1.1);
		expect(size.y).toBeGreaterThan(want.height * 0.9);
		expect(size.y).toBeLessThan(want.height * 1.1);
	});

	it("sits with its keel on the water, the floats just touching it", () => {
		expect(bounds.min.y).toBeGreaterThanOrEqual(-1e-6);
		expect(bounds.min.y).toBeLessThan(0.02);
	});

	it("seats its pilot with the eye a seated person's height over the seat, inside the craft, the yoke before them", () => {
		const { eye, body, control } = craft.helm;
		expect(body?.seated).toBe(true);
		const seat = body!.at;
		expect(eye[1]).toBeGreaterThan(seat[1]);
		expect((eye[1] - seat[1]) * craft.scale).toBeCloseTo(0.07, 2);
		expect(seat[1]).toBeGreaterThan(body!.feet);
		expect(bounds.containsPoint(new THREE.Vector3(...eye))).toBe(true);
		expect(bounds.containsPoint(new THREE.Vector3(...control.at))).toBe(true);
		expect(control.at[0]).toBeGreaterThan(seat[0]);
		expect(control.axis).toBe("x");
		expect(control.push).toBeGreaterThan(0);
		const yoke = control.make();
		expect(triangles(yoke)).toBeGreaterThan(0);
	});

	it("hangs a slung load from under the keel, within the hull's length", () => {
		const [x, y, z] = craft.sling;
		expect(y).toBeLessThanOrEqual(bounds.min.y + 1e-6);
		expect(x).toBeGreaterThan(bounds.min.x);
		expect(x).toBeLessThan(bounds.max.x);
		expect(z).toBe(0);
	});

	it("builds each propeller about its own hub", () => {
		for (const { g } of spinners) {
			const centre = g.boundingBox!.getCenter(new THREE.Vector3());
			expect(Math.abs(centre.y)).toBeLessThan(0.05);
			expect(Math.abs(centre.z)).toBeLessThan(0.05);
		}
	});
});

describe("the propellers", () => {
	it("are one pusher on the MBR-2 and two tractors on the Be-12, and none on the jets", () => {
		expect(BERIEVS.mbr2.spinners).toHaveLength(1);
		expect(BERIEVS.be12.spinners).toHaveLength(2);
		expect(BERIEVS.be200.spinners).toHaveLength(0);
		expect(BERIEVS.lun.spinners).toHaveLength(0);
		expect(BERIEVS.be12.spinners[0]!.at[2]).toBe(-BERIEVS.be12.spinners[1]!.at[2]);
	});
});

describe("the Be-200's water", () => {
	it("is taken up by the scoops under the afterbody, down at the water, and dropped from the doors in the forebody ahead of them", () => {
		for (const s of BE200_SCOOPS) {
			expect(s[1]).toBeLessThan(0.15);
			expect(s[0]).toBeLessThan(-1.6);
		}
		for (const d of BE200_DOORS.at) {
			expect(d[0]).toBeGreaterThan(-1.6);
			expect(d[1]).toBeLessThan(0.3);
		}
	});
});
