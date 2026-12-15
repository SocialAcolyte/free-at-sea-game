import { describe, expect, it } from "vitest";
import { BUFFER, COYOTE, easeIn, easeInOut, easeOut, heldStep, HITSTOP, hitstop, shake, SHAKE, slide, slideTries, STEP_UP, stepsUp, tween, within } from "@/game/feel";

describe("the curves", () => {
	it("start at 0, end at 1, and hold there outside", () => {
		for (const curve of [easeIn, easeOut, easeInOut]) {
			expect(curve(0)).toBe(0);
			expect(curve(1)).toBe(1);
			expect(curve(-2)).toBe(0);
			expect(curve(3)).toBe(1);
		}
	});

	it("go slow in, slow out, or both, and never back", () => {
		expect(easeIn(0.25)).toBeLessThan(0.25);
		expect(easeOut(0.25)).toBeGreaterThan(0.25);
		expect(easeInOut(0.5)).toBeCloseTo(0.5);
		expect(easeInOut(0.1)).toBeLessThan(0.1);
		expect(easeInOut(0.9)).toBeGreaterThan(0.9);
		for (const curve of [easeIn, easeOut, easeInOut]) for (let t = 0; t < 1; t += 0.01) expect(curve(t + 0.01)).toBeGreaterThanOrEqual(curve(t));
	});

	it("tween goes from one value to another", () => {
		expect(tween(10, 20, 0)).toBe(10);
		expect(tween(10, 20, 1)).toBe(20);
		expect(tween(10, 20, 0.5)).toBeCloseTo(15);
	});
});

describe("the hold after a heavy knock", () => {
	it("is nothing for a light knock, and 50 to 80 ms for a heavy one", () => {
		expect(hitstop(0)).toBe(0);
		expect(hitstop(HITSTOP.from - 0.01)).toBe(0);
		expect(hitstop(HITSTOP.from)).toBeCloseTo(0.05);
		expect(hitstop(1)).toBeCloseTo(0.08);
		expect(hitstop(0.7)).toBeGreaterThan(0.05);
		expect(hitstop(0.7)).toBeLessThan(0.08);
	});

	it("all but stops the clock while it lasts, and lets it go after", () => {
		const one = heldStep(0.08, 1 / 60);
		expect(one.dt).toBeCloseTo((1 / 60) * HITSTOP.pace);
		expect(one.hold).toBeCloseTo(0.08 - 1 / 60);
		let [hold, moved] = [0.08, 0];
		for (let n = 0; n < 30; n++) {
			const step = heldStep(hold, 1 / 60);
			hold = step.hold;
			moved += step.dt;
		}
		expect(hold).toBe(0);
		// Half a second of frames moves the game on by half a second less the hold.
		expect(moved).toBeCloseTo(0.5 - 0.08 * (1 - HITSTOP.pace), 3);
		expect(heldStep(0, 0.1)).toEqual({ dt: 0.1, held: 0, hold: 0 });
	});

	it("a bite, a soaking, a hard landing and a high leap hold the world; a plain plunge and a bump do not", () => {
		for (const kind of ["bite", "soak", "landing", "leap"] as const) expect(hitstop(shake(kind))).toBeGreaterThan(0);
		for (const kind of ["plunge", "bump"] as const) expect(hitstop(shake(kind))).toBe(0);
		expect(shake("soak", 5)).toBe(1);
		expect(shake("bump", 0.5)).toBeCloseTo(SHAKE.bump / 2);
	});
});

describe("grace at an edge, and a key kept", () => {
	it("counts only what has happened, and only for its span", () => {
		expect(within(10, 10.1, COYOTE)).toBe(true);
		expect(within(10, 10 + COYOTE + 0.01, COYOTE)).toBe(false);
		expect(within(10, 9.9, BUFFER)).toBe(false);
		expect(within(null, 10, BUFFER)).toBe(false);
		expect(within(undefined, 10, BUFFER)).toBe(false);
	});
});

describe("getting past what is in the way", () => {
	it("offers each axis and four turns, none keeping more than the way meant", () => {
		const tries = slideTries(1, 1);
		expect(tries).toHaveLength(6);
		for (const t of tries) expect(t.keep).toBeLessThanOrEqual(1 + 1e-9);
		expect(slideTries(0, 0)).toEqual([]);
	});

	it("slides along a wall met at a slant", () => {
		// A wall along x at z = 0.5 ahead: anything that goes further in z than that is stopped.
		const best = slide(0.3, 0.6, (dx, dz) => dz <= 0);
		expect(best?.axis).toBe("x");
		expect(best?.x).toBeCloseTo(0.3);
	});

	it("rounds a corner met head on, rather than stopping dead", () => {
		// A post just to the left of the way ahead: straight on and straight ahead are stopped, a little to the right is not.
		const best = slide(0, 1, (dx, dz) => dz <= 0.01 || dx > 0.2);
		expect(best).not.toBeNull();
		expect(best?.axis).toBeNull();
		expect(best?.x ?? 0).toBeGreaterThan(0);
		expect(best?.z ?? 0).toBeGreaterThan(0);
	});

	it("stops dead head on into a flat wall", () => {
		expect(slide(0, 1, (dx, dz) => dz <= 0)).toBeNull();
	});

	it("steps up onto a small ledge, not up a steep slope or a wall", () => {
		// A ledge a hand high with flat ground on it.
		expect(stepsUp(0, STEP_UP * 0.8, STEP_UP * 0.8, 0.05, 1.4)).toBe(true);
		// Too high.
		expect(stepsUp(0, STEP_UP * 2, STEP_UP * 2, 0.05, 1.4)).toBe(false);
		// The start of a steep slope that keeps on rising.
		expect(stepsUp(0, 0.02, 0.2, 0.05, 1.4)).toBe(false);
		// Down is not up, and the sea beyond is no ledge.
		expect(stepsUp(0, -0.02, -0.02, 0.05, 1.4)).toBe(false);
		expect(stepsUp(0, 0.02, null, 0.05, 1.4)).toBe(false);
	});
});
