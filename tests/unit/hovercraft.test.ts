import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { CraftModel } from "@/game/craft";
import { HOVERCRAFT, SKIRTS } from "@/game/hovercraft";

const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute("position").count) / 3;
const boxOf = (g: THREE.BufferGeometry) => {
	g.computeBoundingBox();
	return g.boundingBox as THREE.Box3;
};
/** Each craft's size in world units (length along x, span along z, height), as drawn from real figures. */
const SIZES = {
	hover: { length: 0.38, span: 2.3 / 12, height: 2.05 / 12, budget: 3500 },
	srn6: { length: (14.8 * 0.85) / 12, span: (7.0 * 0.85) / 12, height: (4.8 * 0.85) / 12, budget: 3500 },
} as const;

describe.each(Object.entries(HOVERCRAFT) as [string, CraftModel][])("the %s", (name, craft) => {
	const size = SIZES[name as keyof typeof SIZES];
	const hull = craft.hull();
	const bounds = boxOf(hull);

	it("stays within its triangle budget, spinners and control and all", () => {
		const total = triangles(hull) + craft.spinners.reduce((sum, s) => sum + triangles(s.make()), 0) + triangles(craft.helm.control.make());
		expect(total).toBeLessThanOrEqual(size.budget);
	});

	it("is the size it is drawn to in the world, on its skirt at the origin", () => {
		const world = bounds.clone();
		world.min.multiplyScalar(craft.scale);
		world.max.multiplyScalar(craft.scale);
		expect(world.max.x - world.min.x).toBeCloseTo(size.length, 1);
		expect(Math.abs(world.max.x - world.min.x - size.length) / size.length).toBeLessThan(0.1);
		expect(Math.abs(world.max.z - world.min.z - size.span) / size.span).toBeLessThan(0.1);
		expect(Math.abs(world.max.y - world.min.y - size.height) / size.height).toBeLessThan(0.1);
		expect(bounds.min.y).toBeCloseTo(0, 3);
	});

	it("gives its skirt's footprint as the skirt is drawn", () => {
		const skirt = SKIRTS[name as keyof typeof SKIRTS];
		expect(skirt.halfLength * 2).toBeCloseTo((bounds.max.x - bounds.min.x) * craft.scale, 1);
		expect(skirt.halfWidth).toBeCloseTo(bounds.max.z * craft.scale, 3);
		expect(skirt.halfWidth).toBeCloseTo(-bounds.min.z * craft.scale, 3);
	});

	it("has spinners that are built about their hub and sit within the craft", () => {
		expect(craft.spinners.length).toBe(1);
		for (const spinner of craft.spinners) {
			const b = boxOf(spinner.make());
			const middle = b.getCenter(new THREE.Vector3());
			expect(Math.abs(middle.y)).toBeLessThan(0.05 * (b.max.y - b.min.y));
			expect(Math.abs(middle.z)).toBeLessThan(0.05 * (b.max.z - b.min.z));
			expect(bounds.containsPoint(new THREE.Vector3(...spinner.at))).toBe(true);
		}
	});

	it("seats a person at the helm: the eye a person's sitting height over the seat, feet under it, hands on the control", () => {
		const { eye, body, control } = craft.helm;
		expect(body?.seated).toBe(true);
		if (!body) return;
		expect(eye[1]).toBeGreaterThan(body.at[1]);
		expect((eye[1] - body.at[1]) * craft.scale).toBeCloseTo(0.07, 2);
		expect(body.feet).toBeLessThan(body.at[1]);
		expect((body.at[1] - body.feet) * craft.scale).toBeGreaterThan(0.025);
		expect(bounds.containsPoint(new THREE.Vector3(...eye))).toBe(true);
		expect(bounds.containsPoint(new THREE.Vector3(...body.at))).toBe(true);
		// The hands, where the control puts them, are within an arm's reach of the shoulders and ahead of them.
		const m = new THREE.Matrix4().compose(new THREE.Vector3(...control.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(control.base[0], control.base[1], control.base[2], "YXZ")), new THREE.Vector3(1, 1, 1));
		const shoulder = new THREE.Vector3(body.at[0], body.at[1] + 0.05 / craft.scale, 0);
		for (const grip of [control.right, control.left]) {
			expect(grip).toBeDefined();
			if (!grip) continue;
			const hand = new THREE.Vector3(...grip.at).applyMatrix4(m);
			expect(hand.x).toBeGreaterThan(body.at[0]);
			expect(hand.distanceTo(shoulder) * craft.scale).toBeLessThan(0.065);
		}
		// The right hand is on the starboard side.
		if (control.right && control.left) expect(new THREE.Vector3(...control.right.at).applyMatrix4(m).z).toBeGreaterThan(new THREE.Vector3(...control.left.at).applyMatrix4(m).z);
	});

	it("carries a slung crate on top, within its footprint, not under", () => {
		const [x, y, z] = craft.sling;
		expect(Math.abs(x)).toBeLessThan(bounds.max.x);
		expect(Math.abs(z)).toBeLessThan(bounds.max.z);
		expect(y).toBeGreaterThan(bounds.max.y * 0.45);
		expect(y).toBeLessThan(bounds.max.y);
	});

	it("faces outward at its sides and bow, where the skirt and the hull's own winding show", () => {
		const position = hull.getAttribute("position");
		const [a, b, c, n, mid] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
		let [checked, wrong] = [0, 0];
		for (let i = 0; i < position.count; i += 3) {
			a.fromBufferAttribute(position, i);
			b.fromBufferAttribute(position, i + 1);
			c.fromBufferAttribute(position, i + 2);
			n.crossVectors(b.clone().sub(a), c.clone().sub(a));
			mid.copy(a).add(b).add(c).divideScalar(3);
			for (const [at, edge, along] of [
				[mid.z, bounds.max.z, n.z],
				[-mid.z, -bounds.min.z, -n.z],
				[mid.x, bounds.max.x, n.x],
			] as const) {
				// Only faces that look mostly that way: a finger's end faces along the skirt, not out of it.
				if (at < edge * 0.97 || Math.abs(along) < 0.5 * n.length()) continue;
				checked++;
				if (along < 0) wrong++;
			}
		}
		expect(checked).toBeGreaterThan(10);
		expect(wrong).toBe(0);
	});
});
