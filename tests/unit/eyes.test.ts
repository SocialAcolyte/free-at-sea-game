import { describe, expect, it } from "vitest";
import { carried, CARRY, CROUCH, EYE_GIVE, EYE_MOVED, type EyeHeight, eyeAtRest, hop, passage, stepEye } from "@/game/eyes";

const DT = 1 / 60;
/** The eye's height frame by frame as the feet go from one height to another at once. */
const trace = (from: number, to: number, seconds: number, dt = DT) => {
	let eye: EyeHeight = eyeAtRest(from);
	const ys: number[] = [];
	for (let t = 0; t < seconds - 1e-9; t += dt) {
		eye = stepEye(eye, to, dt);
		ys.push(eye.y);
	}
	return ys;
};
const steps = (ys: number[], from: number) => ys.map((y, n) => y - (ys[n - 1] ?? from));

describe("the eye going up a step", () => {
	it("gets there in about a third of a second, with no jolt and no bounce", () => {
		const ys = trace(0, 0.25, 1);
		// A module's height in one frame was the jolt: now no frame moves it a fifth of that.
		expect(Math.max(...steps(ys, 0))).toBeLessThan(0.05);
		expect(ys[Math.round(0.3 / DT)]).toBeGreaterThan(0.25 * 0.9);
		expect(Math.max(...ys)).toBeLessThanOrEqual(0.25 + 1e-9);
		expect(ys.at(-1)).toBeCloseTo(0.25, 3);
	});

	it("never sinks into what is underfoot: a rise taller than it may sink is partly taken at once", () => {
		let eye: EyeHeight = eyeAtRest(0);
		const ys: number[] = [];
		for (let n = 0; n < 60; n++) {
			eye = stepEye(eye, 0.25, DT, 0.085);
			ys.push(eye.y);
		}
		expect(ys[0]).toBeCloseTo(0.25 - 0.085);
		for (const y of ys) expect(y).toBeGreaterThanOrEqual(0.25 - 0.085 - 1e-9);
		expect(Math.max(...steps(ys.slice(1), ys[0] ?? 0))).toBeLessThan(0.02);
		expect(ys.at(-1)).toBeCloseTo(0.25, 3);
		// A rise no taller than that is all eased.
		expect(stepEye(eyeAtRest(0), 0.08, DT, 0.085).y).toBeLessThan(0.02);
	});

	it("keeps with a ramp climbed at a walk, a little behind it and never under it", () => {
		let eye: EyeHeight = eyeAtRest(0);
		let most = 0;
		for (let n = 1; n <= 30; n++) {
			const want = n * DT * 1.6;
			eye = stepEye(eye, want, DT, 0.085);
			most = Math.max(most, want - eye.y);
		}
		expect(most).toBeLessThanOrEqual(0.085 + 1e-9);
		expect(most).toBeGreaterThan(0.02);
	});

	it("starts gently: the first frame is not the biggest", () => {
		const moved = steps(trace(0, 0.25, 0.3), 0);
		expect(moved[0]).toBeLessThan(Math.max(...moved));
	});

	it("takes a small step down the same way, without falling", () => {
		const ys = trace(0.05, 0, 0.5);
		expect(Math.min(...ys)).toBeGreaterThanOrEqual(-1e-9);
		expect(ys.at(-1)).toBeCloseTo(0, 3);
	});

	it("comes to rest and stays there", () => {
		let eye = eyeAtRest(0);
		for (let n = 0; n < 240; n++) eye = stepEye(eye, 0.25, DT);
		expect(eye).toEqual({ y: 0.25, v: 0, falling: false });
	});
});

describe("the eye going down a drop", () => {
	it("falls a storey in about a fifth of a second, gathering speed, where it was one frame", () => {
		const ys = trace(0.25, 0, 0.6);
		const moved = steps(ys, 0.25);
		const landed = ys.findIndex((y) => y <= 0);
		expect(landed * DT).toBeGreaterThan(0.15);
		expect(landed * DT).toBeLessThan(0.26);
		// Each frame of the fall is longer than the one before, and none is the storey at once.
		for (let n = 1; n < landed; n++) expect(moved[n]).toBeLessThan(moved[n - 1] ?? 0);
		expect(Math.min(...moved)).toBeGreaterThan(-0.05);
	});

	it("gives at the knees on landing, a little, and comes back up", () => {
		const ys = trace(0.25, 0, 1);
		const dip = Math.min(...ys);
		expect(dip).toBeLessThan(-0.005);
		expect(dip).toBeGreaterThan(-0.03);
		expect(dip).toBeGreaterThan(-EYE_GIVE / 14 / Math.E - 1e-6);
		expect(ys.at(-1)).toBeCloseTo(0, 3);
	});

	it("falls further for longer, and gives no more for it", () => {
		const [one, three] = [trace(0.25, 0, 1.2), trace(0.75, 0, 1.2)];
		expect(three.findIndex((y) => y <= 0)).toBeGreaterThan(one.findIndex((y) => y <= 0));
		expect(Math.min(...three)).toBeCloseTo(Math.min(...one), 2);
	});

	it("comes out much the same at any frame rate", () => {
		const [fine, coarse] = [trace(0.25, 0, 0.5, 1 / 120), trace(0.25, 0, 0.5, 1 / 30)];
		expect(coarse.at(-1)).toBeCloseTo(fine.at(-1) ?? 0, 2);
		expect(trace(0, 0.25, 0.2, 1 / 30).at(-1)).toBeCloseTo(trace(0, 0.25, 0.2, 1 / 120).at(-1) ?? 0, 2);
	});
});

describe("the eye put somewhere else", () => {
	it("is there at once: that is not a step or a fall", () => {
		expect(stepEye(eyeAtRest(0), EYE_MOVED + 0.5, DT)).toEqual({ y: EYE_MOVED + 0.5, v: 0, falling: false });
		expect(stepEye(eyeAtRest(3), 0, DT).y).toBe(0);
	});

	it("does not move in a frame of no length", () => {
		expect(stepEye(eyeAtRest(0), 0.25, 0).y).toBe(0);
	});
});

describe("the way through a hatch", () => {
	it("starts and ends gently, and is half way at half time", () => {
		expect(passage(0)).toBe(0);
		expect(passage(1)).toBe(1);
		expect(passage(0.5)).toBeCloseTo(0.5);
		expect(passage(0.1)).toBeLessThan(0.1);
		expect(passage(0.9)).toBeGreaterThan(0.9);
		expect(passage(2)).toBe(1);
	});
});

describe("a hop over the rail", () => {
	it("begins with a short crouch: the eye dips and they hardly leave the spot", () => {
		const end = hop(CROUCH.share - 1e-6);
		expect(end.dip).toBeCloseTo(CROUCH.dip, 3);
		expect(end.across).toBeLessThan(0.07);
		expect(end.arc).toBe(0);
		expect(hop(0)).toEqual({ across: 0, arc: 0, dip: 0 });
	});

	it("then goes across at one speed, as a body in the air does, and lands on the spot", () => {
		const at = (u: number) => hop(u).across;
		const [a, b] = [at(0.5) - at(0.4), at(0.9) - at(0.8)];
		expect(a).toBeCloseTo(b, 6);
		expect(hop(1)).toEqual({ across: 1, arc: 1, dip: 0 });
	});

	it("never goes backwards and never jumps", () => {
		let last = hop(0);
		for (let u = 0.01; u <= 1.0001; u += 0.01) {
			const now = hop(u);
			expect(now.across).toBeGreaterThanOrEqual(last.across);
			expect(now.across - last.across).toBeLessThan(0.02);
			expect(Math.abs(now.dip - last.dip)).toBeLessThan(0.006);
			last = now;
		}
	});
});

describe("the way carried into the water", () => {
	it("is seven tenths of the speed they went over with", () => {
		expect(carried(1.5)).toBeCloseTo(1.05);
		expect(carried(-1.5)).toBeCloseTo(1.05);
		expect(CARRY.share).toBe(0.7);
	});

	it("is never less than a hop's own push, nor more than a body keeps", () => {
		expect(carried(0)).toBe(CARRY.least);
		expect(carried(7)).toBe(CARRY.most);
	});
});
