import { describe, expect, it } from "vitest";
import { buttonsFor, DEAD, type Drive, EDGE, HOLDS, MOST, padDrive, padVector, type Prompt, pulse, wantsTouch } from "@/ui/touch";

/** The keys down over a run of frames for one push, as a share of the frames for each. */
const shares = (drive: Drive, frames = 600) => {
	const carry: Record<string, number> = {};
	const count: Record<string, number> = { w: 0, a: 0, s: 0, d: 0, shift: 0 };
	for (let n = 0; n < frames; n++) for (const key of pulse(drive, carry)) count[key] = (count[key] ?? 0) + 1;
	return Object.fromEntries(Object.entries(count).map(([key, n]) => [key, n / frames]));
};

describe("who gets the touch controls", () => {
	it("is any page with a coarse pointer", () => {
		expect(wantsTouch("", true)).toBe(true);
		expect(wantsTouch("?slot=2", true)).toBe(true);
	});

	it("is a mouse only with ?touch in the address", () => {
		expect(wantsTouch("", false)).toBe(false);
		expect(wantsTouch("?slot=2", false)).toBe(false);
		expect(wantsTouch("?touch", false)).toBe(true);
		expect(wantsTouch("?slot=2&touch", false)).toBe(true);
	});
});

describe("the pad", () => {
	it("measures the thumb against the ring, up the screen being ahead", () => {
		expect(padVector(0, -30, 60)).toEqual({ x: 0, y: 0.5 });
		expect(padVector(60, 0, 60)).toEqual({ x: 1, y: -0 });
	});

	it("goes no further than the rim however far the thumb slides", () => {
		const { x, y } = padVector(300, 400, 50);
		expect(Math.hypot(x, y)).toBeCloseTo(1);
		expect(x).toBeCloseTo(0.6);
		expect(y).toBeCloseTo(-0.8);
	});

	it("does nothing for a resting thumb", () => {
		expect(padDrive(0, DEAD * 0.9)).toEqual({ w: 0, a: 0, s: 0, d: 0, shift: false });
		expect(padDrive(0, 0)).toEqual({ w: 0, a: 0, s: 0, d: 0, shift: false });
	});

	it("holds each way's key: up W, down S, left A, right D", () => {
		expect(padDrive(0, 0.6).w).toBeGreaterThan(0);
		expect(padDrive(0, -0.6).s).toBeGreaterThan(0);
		expect(padDrive(-0.6, 0).a).toBeGreaterThan(0);
		expect(padDrive(0.6, 0).d).toBeGreaterThan(0);
		const ahead = padDrive(0, 0.6);
		expect([ahead.a, ahead.s, ahead.d]).toEqual([0, 0, 0]);
	});

	it("leans harder the further the thumb goes, and runs at the rim", () => {
		const [soft, firm, rim] = [padDrive(0, 0.35), padDrive(0, 0.7), padDrive(0, EDGE)];
		expect(soft.w).toBeLessThan(firm.w);
		expect(firm.w).toBeLessThan(1);
		expect(rim.w).toBe(1);
		expect([soft.shift, firm.shift, rim.shift]).toEqual([false, false, true]);
		expect(padDrive(0, 1).shift).toBe(true);
	});

	it("keeps the thumb's direction between two keys", () => {
		const half = padDrive(Math.SQRT1_2, Math.SQRT1_2);
		expect(half.w).toBeCloseTo(1);
		expect(half.d).toBeCloseTo(1);
		const shallow = padDrive(0.5, 0.85);
		expect(shallow.w).toBe(1);
		expect(shallow.d / shallow.w).toBeCloseTo(0.5 / 0.85);
	});

	it("takes nearly straight ahead as straight ahead", () => {
		expect(padDrive(0.05, 0.8).d).toBe(0);
		expect(padDrive(-0.05, -0.8).a).toBe(0);
	});
});

describe("the pad's keys frame by frame", () => {
	it("holds a full push down every frame, and Shift with it at the rim", () => {
		const out = shares({ w: 1, a: 0, s: 0, d: 0, shift: true });
		expect(out.w).toBe(1);
		expect(out.shift).toBe(1);
		expect(out.s).toBe(0);
	});

	it("holds a part push down for that share of the frames", () => {
		for (const want of [0.1, 0.25, 0.5, 0.73, 0.9]) expect(shares({ w: 0, a: 0, s: 0, d: want, shift: false }).d).toBeCloseTo(want, 2);
	});

	it("presses at once for a push of half or more", () => {
		const carry: Record<string, number> = {};
		expect(pulse({ w: 0.5, a: 0, s: 0, d: 0, shift: false }, carry).has("w")).toBe(true);
	});

	it("forgets what was carried when the key is let go", () => {
		const carry: Record<string, number> = {};
		pulse({ w: 0.3, a: 0, s: 0, d: 0, shift: false }, carry);
		pulse({ w: 0, a: 0, s: 0, d: 0, shift: false }, carry);
		expect(carry.w).toBe(0);
		expect(pulse({ w: 0, a: 0, s: 0, d: 0, shift: false }, carry).size).toBe(0);
	});
});

// The prompts below are what game.ts says in those places.
const onDeck: Prompt[] = [
	{ key: "F", label: "Fish", act: "fish" },
	{ key: "E", label: "Board the tug", act: "use" },
	{ key: "J", label: "Vault the rail: or run at it", act: "jump" },
	{ key: "W A S D", label: "Walk" },
	{ key: "Shift", label: "Run" },
	{ key: "Drag", label: "Look" },
	{ key: "R", label: "Eat", act: "eat" },
	{ key: "B", label: "Bag", act: "bag" },
];
const onTop: Prompt[] = [
	{ key: "E", label: "Call the tug", act: "use" },
	{ key: "W", label: "Swim: look down to dive" },
	{ key: "Shift", label: "Fast" },
	{ key: "B", label: "Bag", act: "bag" },
];
const under: Prompt[] = [{ key: "E", label: "Call the tug", act: "use" }, { key: "F", label: "Take the conch", act: "fish" }, { key: "W", label: "Swim where you look" }, { key: "Space", label: "Surface", act: "rise" }, { label: "Under the hull" }];
const sub: Prompt[] = [
	{ key: "C", label: "Dive" },
	{ key: "Space", label: "Surface" },
	{ key: "F", label: "Claw: a crate", act: "fish" },
	{ key: "J", label: "Jump in", act: "jump" },
];
const crane: Prompt[] = [
	{ key: "Space", label: "Hook the crate", act: "hook" },
	{ key: "A D", label: "Swing" },
	{ key: "W S", label: "Reach" },
	{ key: "X", label: "Stow the crane", act: "arm" },
];

describe("the words under the right thumb", () => {
	it("are the prompts' own words, each with its act", () => {
		const { taps } = buttonsFor(onDeck);
		expect(taps.map((tap) => tap.label)).toEqual(["Fish", "Board the tug", "Vault the rail: or run at it", "Eat"]);
		expect(taps.map((tap) => tap.act)).toEqual(["fish", "use", "jump", "eat"]);
	});

	it("leave walking, running and looking to the pad and the drag", () => {
		const { taps } = buttonsFor(crane);
		expect(taps.map((tap) => tap.act)).toEqual(["hook", "arm"]);
		expect(buttonsFor(onDeck).taps.some((tap) => ["Walk", "Run", "Look"].includes(tap.label))).toBe(false);
	});

	it("leave out notes and keys that ask for nothing", () => {
		expect(buttonsFor([{ label: "Net is out" }, { key: "Tab", label: "Workbench", act: "tech" }, { label: "Crane lifting" }]).taps).toEqual([{ key: "Tab", label: "Workbench", act: "tech" }]);
		expect(buttonsFor([{ key: "Q", label: "Bare hands" }]).taps).toEqual([]);
	});

	it(`are at most ${MOST}, the strike first and the bag last`, () => {
		const crowded: Prompt[] = [
			{ key: "B", label: "Bag", act: "bag" },
			{ key: "Q", label: "In hand: Spear", act: "tool" },
			{ key: "R", label: "Eat", act: "eat" },
			{ key: "E", label: "Call the tug", act: "use" },
			{ key: "F", label: "Fish", act: "fish" },
			{ key: "Space", label: "Strike", act: "counter" },
		];
		const { taps } = buttonsFor(crowded);
		expect(taps).toHaveLength(MOST);
		expect(taps.map((tap) => tap.act)).toEqual(["counter", "use", "fish", "tool"]);
	});

	it("keep a fight's strike as a word to press", () => {
		const { taps, holds } = buttonsFor([{ key: "Space", label: "Strike when the ring meets the mark", act: "counter" }]);
		expect(taps).toEqual([{ key: "Space", label: "Strike when the ring meets the mark", act: "counter" }]);
		expect(holds).toEqual([]);
	});
});

describe("up and down in the water", () => {
	it("come up when the prompts speak of diving or surfacing", () => {
		expect(buttonsFor(onTop).holds).toEqual(HOLDS);
		expect(buttonsFor(under).holds).toEqual(HOLDS);
		expect(buttonsFor(sub).holds).toEqual(HOLDS);
	});

	it("are Space held to rise and C held to go down, C diving as it is pressed", () => {
		expect(HOLDS.map((hold) => [hold.key, hold.label])).toEqual([
			[" ", "Surface"],
			["c", "Dive"],
		]);
		expect(HOLDS.find((hold) => hold.key === "c")?.act).toBe("dive");
		expect(HOLDS.find((hold) => hold.key === " ")?.act).toBeUndefined();
	});

	it("stand in for the Space and C prompts, which are not words of their own as well", () => {
		expect(buttonsFor(under).taps.map((tap) => tap.act)).toEqual(["use", "fish"]);
		expect(buttonsFor(sub).taps.map((tap) => tap.label)).toEqual(["Claw: a crate", "Jump in"]);
	});

	it("stay away on deck, at the crane and in a fight", () => {
		expect(buttonsFor(onDeck).holds).toEqual([]);
		expect(buttonsFor(crane).holds).toEqual([]);
		expect(buttonsFor([{ key: "J", label: "Jump in", act: "jump" }]).holds).toEqual([]);
		// A find's name is not the way down.
		expect(buttonsFor([{ key: "F", label: "Take the diving mask", act: "fish" }]).holds).toEqual([]);
	});
});
