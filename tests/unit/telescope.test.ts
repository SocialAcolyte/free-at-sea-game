import { describe, expect, it } from "vitest";
import { GUIDE } from "@/game/fieldguide";
import { AT_THE_EYE, drift, factOf, field, magnified, powerBy, powerStep, raised, scopeFov, type Sight, sightLine, TELESCOPE, under } from "@/game/telescope";
import { nodeOf, TOOL_IDS } from "@/game/tech";
import { METRE } from "@/game/world";

describe("the telescope's strength", () => {
	it("starts at eight times, between its least of four and its most of sixteen, and a wheel never takes it past either", () => {
		expect([TELESCOPE.least, TELESCOPE.start, TELESCOPE.most]).toEqual([4, 8, 16]);
		expect(powerBy(8, 1.25)).toBeCloseTo(10);
		expect(powerBy(8, 100)).toBe(TELESCOPE.most);
		expect(powerBy(8, 0.01)).toBe(TELESCOPE.least);
	});

	it("steps by whole powers on a key, and stops at each end", () => {
		expect([4, 5, 8, 15.9, 16].map((power) => powerStep(power, 1))).toEqual([6, 6, 10, 16, 16]);
		expect([4, 5, 8, 15.9, 16].map((power) => powerStep(power, -1))).toEqual([4, 4, 6, 14, 14]);
	});

	it("narrows the eye's own view as many times as it is strong: a camera's field of view, not a picture within a picture", () => {
		for (const power of [4, 8, 16]) expect(Math.tan((scopeFov(68, power) * Math.PI) / 360)).toBeCloseTo(Math.tan((68 * Math.PI) / 360) / power);
		expect(scopeFov(68, 1)).toBeCloseTo(68);
		expect(scopeFov(68, 8)).toBeGreaterThan(8);
		expect(scopeFov(68, 8)).toBeLessThan(10);
		expect(scopeFov(68, 16)).toBeLessThan(scopeFov(68, 8) / 1.9);
	});

	it("comes up to the eye and down again without a jolt at either end, and narrows the view only once it is at the eye", () => {
		expect([raised(-1), raised(0), raised(1), raised(2)]).toEqual([0, 0, 1, 1]);
		expect(raised(0.5)).toBeCloseTo(0.5);
		expect(raised(0.05)).toBeLessThan(0.05);
		expect(raised(0.95)).toBeGreaterThan(0.95);
		expect(TELESCOPE.raise).toBeCloseTo(0.35);
		// The bare eye's until the eyepiece is near the eye; its whole strength at the eye; and ever narrower between.
		expect(magnified(0, 8)).toBe(1);
		expect(magnified(0.4, 8)).toBe(1);
		expect(magnified(AT_THE_EYE, 8)).toBe(1);
		expect(magnified(1, 8)).toBeCloseTo(8);
		expect(magnified(1, 40)).toBeCloseTo(16);
		let was = 1;
		for (let up = AT_THE_EYE; up <= 1.0001; up += 0.02) {
			const now = magnified(up, 12);
			expect(now).toBeGreaterThanOrEqual(was);
			was = now;
		}
	});

	it("is a round nine tenths of the screen's shorter side across, whichever way the screen is held", () => {
		const wide = field(1280, 800, 60);
		expect(wide.r).toBeCloseTo(360);
		expect(wide.spread).toBeCloseTo(0.9 * Math.tan((30 * Math.PI) / 180));
		const tall = field(400, 800, 60);
		expect(tall.r).toBeCloseTo(180);
		expect(tall.spread).toBeCloseTo(0.45 * Math.tan((30 * Math.PI) / 180));
	});

	it("drifts a little with the hand, more with the swell, and not at all with motion reduced", () => {
		let [hand, sea] = [0, 0];
		for (let t = 0; t < 60; t += 0.05) {
			const still = drift(t, 0);
			const rough = drift(t, 1);
			hand = Math.max(hand, Math.abs(still.yaw), Math.abs(still.pitch));
			sea = Math.max(sea, Math.abs(rough.yaw), Math.abs(rough.pitch));
			expect(drift(t, 1, true)).toEqual({ yaw: 0, pitch: 0 });
		}
		// A few hundredths of a degree from the hand: plain to see at sixteen times, never enough to lose what is looked at.
		expect(hand).toBeGreaterThan(0.0005);
		expect(hand).toBeLessThan(0.004);
		expect(sea).toBeGreaterThan(hand * 1.5);
		expect(sea).toBeLessThan(Math.tan((scopeFov(68, 16) * Math.PI) / 360) * 0.3);
		// Slow: from one sixtieth of a second to the next it moves by a small share of the view.
		expect(Math.abs(drift(10, 1).pitch - drift(10 + 1 / 60, 1).pitch)).toBeLessThan(0.0002);
	});
});

describe("what is at the middle of the round", () => {
	const eye = { x: 0, y: 1, z: 0 };
	const ahead = { x: 1, y: 0, z: 0 };
	const spread = 0.05;
	const at = (far: number, off: number, more: Partial<Sight<string>> = {}): Sight<string> => ({ x: far, y: 1 + far * off, z: 0, reach: 20, what: "it", ...more });

	it("is the thing nearest the middle of it, within the middle three tenths", () => {
		expect(under([at(5, 0.01, { what: "off" }), at(9, 0.004, { what: "middle" })], eye, ahead, spread)?.what).toBe("middle");
		// Inside the round but away from its middle: not looked at.
		expect(under([at(5, 0.03)], eye, ahead, spread)).toBeNull();
		expect(under([at(5, 0.012)], eye, ahead, spread)?.far).toBeCloseTo(5, 1);
	});

	it("is nothing that is behind, or further off than it can be told from", () => {
		expect(under([at(-5, 0)], eye, ahead, spread)).toBeNull();
		expect(under([at(25, 0)], eye, ahead, spread)).toBeNull();
		expect(under([at(25, 0, { reach: 30 })], eye, ahead, spread)?.what).toBe("it");
	});

	it("finds a large thing anywhere on it", () => {
		// A village a deck's breadth off the middle is still what is looked at; a fish that far off it is not.
		expect(under([at(40, 0.06, { reach: 200, size: 3 })], eye, ahead, spread)?.what).toBe("it");
		expect(under([at(40, 0.06, { reach: 200 })], eye, ahead, spread)).toBeNull();
	});

	it("takes a boat in the middle over a village it stands in front of", () => {
		expect(under([at(80, 0.06, { reach: 200, size: 9, what: "village" }), at(9, 0.01, { what: "boat" })], eye, ahead, spread)?.what).toBe("boat");
	});

	it("takes the nearer of two in line", () => {
		expect(under([at(12, 0, { what: "far" }), at(4, 0, { what: "near" })], eye, ahead, spread)?.what).toBe("near");
	});

	it("reaches sixteen times as far as the bare eye for an animal at the surface, and much further for a boat or a place", () => {
		expect(TELESCOPE.reach * METRE).toBe(400);
		expect(TELESCOPE.reach).toBeGreaterThan((25 / METRE) * 15);
		expect(TELESCOPE.far).toBeGreaterThan(TELESCOPE.reach * 10);
		// Under the water nothing is seen from over it but what is all but at the top; out of a dome's panes, no further than the water lets anyone see.
		expect(TELESCOPE.awash * METRE).toBeLessThanOrEqual(4);
		expect(TELESCOPE.murk).toBeLessThan(TELESCOPE.reach);
	});
});

describe("the line under the round", () => {
	it("says a fact for every entry in the guide: its size in figures, or where it lives", () => {
		for (const one of GUIDE) {
			const fact = factOf(one.id);
			expect(fact, one.id).toMatch(/\S/);
			expect(fact.length, `${one.id}: ${fact}`).toBeLessThan(24);
			expect(fact, one.id).not.toMatch(/[!.]$/);
		}
		expect(factOf("whale")).toBe("12 to 16 m");
		expect(factOf("ray")).toBe("Up to 7 m");
		expect(factOf("clownfish")).toBe("8 to 11 cm");
		// No figure in the entry: where it is found.
		expect(factOf("turtle")).toBe("Open water");
		// A growth's figures are of how fast it grows, not how large it is.
		expect(factOf("coral")).toBe("Under the town");
		expect(factOf("nothing")).toBe("");
	});

	it("names the thing, then the fact, then how far off it is in metres", () => {
		expect(sightLine("Humpback whale", 380 / METRE, "12 to 16 m")).toBe("Humpback whale · 12 to 16 m · 380 m");
		expect(sightLine("Driftwood", 30 / METRE)).toBe("Driftwood · 30 m");
		expect(sightLine("Neap Row", 1750 / METRE)).toBe("Neap Row · 1750 m");
		expect(sightLine("Shell", 0.01)).toBe("Shell · 1 m");
	});
});

describe("the telescope among the tools", () => {
	it("is a tool the hand cycles to, learned early for two pieces of scrap, a shell and a piece of wood", () => {
		expect(TOOL_IDS).toContain("telescope");
		expect(TOOL_IDS as readonly string[]).not.toContain("glass");
		expect(nodeOf("glass")).toBeUndefined();
		const node = nodeOf("telescope");
		expect(node?.name).toBe("Telescope");
		expect(node?.kind).toBe("tool");
		expect(node?.needs).toEqual([]);
		expect(node?.at).toBe(0);
		expect(node?.bill).toEqual([
			["scrap", 2],
			["shell", 1],
			["wood", 1],
		]);
		expect(node?.gives.join(" ")).toContain("400 m");
		expect(node?.gives.join(" ")).toContain("4 to 16");
	});
});
