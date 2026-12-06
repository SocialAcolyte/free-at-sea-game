import { describe, expect, it } from "vitest";
import { CRUISE } from "@/game/helm";
import { BUTTON, FACES, justPressed, PAD_DEAD, PAD_OUTER, PAD_RUN, type PadLike, radial, readPad, strideOf } from "@/ui/pad";
import { buttonsFor, LOOK_RATE, lookRate, MOST, type Prompt } from "@/ui/touch";

const pad = (axes: number[], down: Record<number, number> = {}): PadLike => ({ axes, buttons: Array.from({ length: 17 }, (_, n) => ({ pressed: (down[n] ?? 0) > 0.5, value: down[n] ?? 0 })) });

describe("a stick's slack", () => {
	it("is 0.15 at the middle and 0.95 at the rim", () => {
		expect(PAD_DEAD).toBe(0.15);
		expect(PAD_OUTER).toBe(0.95);
	});

	it("gives nothing inside the slack, whichever way", () => {
		for (const a of [0, 0.7, 1.9, 3.1, 4.4]) expect(radial(Math.cos(a) * 0.149, Math.sin(a) * 0.149)).toEqual({ x: 0, y: 0, far: 0 });
		expect(radial(0, 0).far).toBe(0);
	});

	it("starts from nothing at the slack's edge: no step as the stick leaves it", () => {
		expect(radial(0.151, 0).far).toBeLessThan(0.002);
	});

	it("runs evenly from the slack's edge to the outer ring, and is all the way over from there", () => {
		expect(radial((PAD_DEAD + PAD_OUTER) / 2, 0).far).toBeCloseTo(0.5);
		expect(radial(0, 0.35).far).toBeCloseTo(0.25);
		expect(radial(PAD_OUTER, 0).far).toBeCloseTo(1);
		expect(radial(1, 0).far).toBe(1);
		// A stick's corner reads past 1: still 1.
		expect(radial(1, 1).far).toBe(1);
	});

	it("is the same round the whole circle: the slack is a ring, not a cross", () => {
		// A stick 0.2 out on a diagonal has 0.141 on each axis: an axis-by-axis dead zone would lose it.
		const out = radial(0.2 * Math.SQRT1_2, 0.2 * Math.SQRT1_2);
		expect(out.far).toBeGreaterThan(0);
		for (const degrees of [0, 20, 45, 77, 123, 250]) {
			const a = (degrees * Math.PI) / 180;
			const got = radial(Math.cos(a) * 0.6, Math.sin(a) * 0.6);
			expect(got.far).toBeCloseTo((0.6 - PAD_DEAD) / (PAD_OUTER - PAD_DEAD));
			expect(Math.atan2(got.y, got.x)).toBeCloseTo(Math.atan2(Math.sin(a), Math.cos(a)), 6);
		}
	});

	it("never falls as the stick goes further", () => {
		let last = 0;
		for (let far = 0; far <= 1.2; far += 0.01) {
			const now = radial(far, 0).far;
			expect(now).toBeGreaterThanOrEqual(last);
			last = now;
		}
	});
});

describe("the left stick as the legs", () => {
	it("walks from a creep to a brisk walk, and runs from its outer band", () => {
		expect(strideOf(0, 0.1, PAD_DEAD, PAD_RUN)).toEqual({ x: 0, y: 0 });
		expect(strideOf(0, (PAD_DEAD + PAD_RUN) / 2, PAD_DEAD, PAD_RUN).y).toBeCloseTo(CRUISE / 2);
		expect(strideOf(0, PAD_RUN - 0.001, PAD_DEAD, PAD_RUN).y).toBeLessThanOrEqual(CRUISE);
		expect(strideOf(0, PAD_RUN, PAD_DEAD, PAD_RUN).y).toBe(1);
		expect(strideOf(0, -1, PAD_DEAD, PAD_RUN).y).toBe(-1);
	});

	it("keeps the way it is pushed", () => {
		const push = strideOf(0.3, 0.4, PAD_DEAD, PAD_RUN);
		expect(push.x / push.y).toBeCloseTo(0.75);
	});
});

describe("the right stick through the look-rate curve", () => {
	it("does not turn the view inside the slack, is gentle near it and quick at the rim", () => {
		const turn = (x: number) => lookRate(x, 0, 1, PAD_DEAD, PAD_OUTER).dx;
		expect(turn(0.14)).toBe(0);
		expect(turn(0.3)).toBeGreaterThan(0);
		expect(turn(0.3)).toBeLessThan(turn(0.6) / 4);
		expect(turn(PAD_OUTER)).toBeCloseTo(LOOK_RATE);
		expect(turn(1)).toBeCloseTo(LOOK_RATE);
	});

	it("turns the same in a second however many frames the second has", () => {
		const over = (frames: number) => Array.from({ length: frames }, () => lookRate(0.7, 0, 1 / frames, PAD_DEAD, PAD_OUTER).dx).reduce((a, b) => a + b, 0);
		expect(over(30)).toBeCloseTo(over(144), 6);
	});

	it("looks up for a stick pushed up, less quickly than it turns", () => {
		const up = lookRate(0, 0.8, 1, PAD_DEAD, PAD_OUTER);
		expect(up.dy).toBeLessThan(0);
		expect(Math.abs(up.dy)).toBeLessThan(lookRate(0.8, 0, 1, PAD_DEAD, PAD_OUTER).dx);
	});
});

describe("a pad read", () => {
	it("takes up the stick as ahead, as on the keys", () => {
		const read = readPad(pad([0, -0.6, 0, 0]));
		expect(read.move.y).toBeGreaterThan(0);
		expect(read.move.x).toBeCloseTo(0);
		expect(readPad(pad([0.6, 0, 0, 0])).move.x).toBeGreaterThan(0);
	});

	it("gives the right stick as it lies, up being up", () => {
		expect(readPad(pad([0, 0, 0.5, -0.25])).look).toEqual({ x: 0.5, y: 0.25 });
	});

	it("makes the triggers a throttle: the right ahead, the left astern, and neither nothing", () => {
		expect(readPad(pad([0, 0, 0, 0])).driven).toBe(false);
		expect(readPad(pad([0, 0, 0, 0], { [BUTTON.rightTrigger]: 1 })).throttle).toBe(1);
		expect(readPad(pad([0, 0, 0, 0], { [BUTTON.leftTrigger]: 1 })).throttle).toBe(-1);
		const half = readPad(pad([0, 0, 0, 0], { [BUTTON.rightTrigger]: 0.54 }));
		expect(half.throttle).toBeCloseTo(0.5);
		expect(half.driven).toBe(true);
		// A trigger that does not quite come back to nothing is nothing.
		expect(readPad(pad([0, 0, 0, 0], { [BUTTON.rightTrigger]: 0.05 })).driven).toBe(false);
	});

	it("holds the bumpers as up and down", () => {
		const read = readPad(pad([0, 0, 0, 0], { [BUTTON.rightBumper]: 1 }));
		expect([read.up, read.down]).toEqual([true, false]);
		expect(readPad(pad([0, 0, 0, 0], { [BUTTON.leftBumper]: 1 })).down).toBe(true);
	});

	it("does not mind a pad with fewer sticks or buttons than the standard", () => {
		const read = readPad({ axes: [0.5], buttons: [] });
		expect(read.move.x).toBeGreaterThan(0);
		expect(read.throttle).toBe(0);
		expect(read.up).toBe(false);
	});
});

describe("a button pressed", () => {
	it("counts once, on the frame it goes down", () => {
		expect(justPressed([true, false, true], [false, false, true])).toEqual([0]);
		expect(justPressed([true], [])).toEqual([0]);
		expect(justPressed([false, false], [true, true])).toEqual([]);
	});
});

describe("the face buttons", () => {
	const prompts: Prompt[] = [
		{ label: "Under the hull" },
		{ key: "Enter", label: "Open the chest", act: "chest" },
		{ key: "E", label: "Board the tug", act: "use" },
		{ key: "F", label: "Fish", act: "fish" },
		{ key: "W A S D", label: "Walk" },
		{ key: "J", label: "Vault", act: "jump" },
		{ key: "R", label: "Eat", act: "eat" },
		{ key: "B", label: "Bag", act: "bag" },
	];

	it("are four, the nearest under the thumb first", () => {
		expect(FACES).toEqual([BUTTON.south, BUTTON.west, BUTTON.east, BUTTON.north]);
		expect(FACES).toHaveLength(MOST);
	});

	it("do what the prompt line offers, the same four things in the same order a phone's words do", () => {
		expect(buttonsFor(prompts).taps.map((tap) => tap.act)).toEqual(["chest", "use", "fish", "jump"]);
	});

	it("put the counter first while a shark is coming", () => {
		expect(
			buttonsFor([
				{ key: "E", label: "Call the tug", act: "use" },
				{ key: "Space", label: "Strike", act: "counter" },
			]).taps[0]?.act,
		).toBe("counter");
	});
});
