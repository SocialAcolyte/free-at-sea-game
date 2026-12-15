import { describe, expect, it } from "vitest";
import { CRUISE } from "@/game/helm";
import { buttonsFor, DEAD, EDGE, HOLDS, MOST, padPush, padVector, type Prompt, wantsTouch } from "@/ui/touch";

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
		expect(padPush(0, DEAD * 0.9)).toEqual({ x: 0, y: 0 });
		expect(padPush(0, 0)).toEqual({ x: 0, y: 0 });
	});

	it("starts from nothing at the edge of the play in the middle", () => {
		expect(Math.hypot(padPush(0, DEAD + 0.01).x, padPush(0, DEAD + 0.01).y)).toBeLessThan(0.02);
	});

	it("walks faster the further the thumb goes, evenly, and never as fast as a run short of the rim band", () => {
		const sizes = [0.25, 0.4, 0.55, 0.7, EDGE - 0.01].map((far) => padPush(0, far).y);
		for (let n = 1; n < sizes.length; n++) expect(sizes[n]).toBeGreaterThan(sizes[n - 1] ?? 0);
		expect(sizes.at(-1)).toBeLessThanOrEqual(CRUISE);
		// Half way across the walk's travel is half the walk.
		expect(padPush(0, (DEAD + EDGE) / 2).y).toBeCloseTo(CRUISE / 2);
	});

	it("runs over the whole outer band, a fifth of the stick", () => {
		expect(1 - EDGE).toBeGreaterThanOrEqual(0.2 - 1e-9);
		for (const far of [EDGE, 0.9, 1]) expect(padPush(0, far).y).toBe(1);
		// The game runs on a push ahead of more than CRUISE.
		expect(padPush(0, EDGE).y).toBeGreaterThan(CRUISE + 0.05);
	});

	it("goes the way the thumb points, to the degree: nothing snaps to an axis", () => {
		for (const degrees of [3, 10, 30, 45, 80, 170, 265]) {
			const a = (degrees * Math.PI) / 180;
			for (const far of [0.4, 0.7, 1]) {
				const push = padPush(Math.cos(a) * far, Math.sin(a) * far);
				expect(Math.atan2(push.y, push.x)).toBeCloseTo(Math.atan2(Math.sin(a), Math.cos(a)), 6);
			}
		}
		expect(padPush(0.05, 0.6).x).toBeGreaterThan(0);
	});

	it("is the same push every frame: no key is pulsed to make a part speed", () => {
		const half = padPush(0, 0.55);
		for (let n = 0; n < 30; n++) expect(padPush(0, 0.55)).toEqual(half);
		expect(half.y).toBeGreaterThan(0.3);
		expect(half.y).toBeLessThan(0.5);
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

	it("give an aircraft's helm Up and Down: the stick right over is full ahead, Up held lifts her off", () => {
		const helm = (up: Prompt): Prompt[] => [{ key: "W S", label: "Engine" }, { key: "A D", label: "Rudder" }, up, { key: "F", label: "Soak", act: "fish" }];
		for (const label of ["Take off", "Onto the cushion"]) expect(buttonsFor(helm({ key: "Shift Space", label })).holds).toEqual([...HOLDS]);
		for (const label of ["Climb, dive", "Lift, settle", "Rise, sink", "Up ship"]) expect(buttonsFor(helm({ key: "Space C", label })).holds).toEqual([...HOLDS]);
		expect(buttonsFor(helm({ key: "Space C", label: "Climb, dive" })).taps.map((tap) => tap.act)).toEqual(["fish"]);
		// A crane's hook on Space is not a way up.
		expect(buttonsFor(crane).holds).toEqual([]);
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

	it("offer the telescope while it is in the hand, ahead of the light and the bag", () => {
		const prompts: Prompt[] = [
			{ key: "F", label: "Fish", act: "fish" },
			{ key: "E", label: "Call the tug", act: "use" },
			{ key: "J", label: "Vault the rail", act: "jump" },
			{ key: "L", label: "Light the torch", act: "light" },
			{ key: "`", label: "Raise the telescope", act: "telescope" },
			{ key: "- =", label: "8×" },
			{ key: "B", label: "Bag", act: "bag" },
		];
		expect(buttonsFor(prompts).taps.map((tap) => tap.act)).toEqual(["fish", "use", "jump", "telescope"]);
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
