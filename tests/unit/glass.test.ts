import { describe, expect, it } from "vitest";
import { GUIDE } from "@/game/fieldguide";
import { factOf, GLASS, glassLine, lensFov, lensSpread, powerBy, powerStep, raised, type Sight, under } from "@/game/glass";
import { nodeOf, TOOL_IDS } from "@/game/tech";
import { METRE } from "@/game/world";

describe("the magnifying glass's strength", () => {
	it("starts between its least and its most, and a wheel never takes it past either", () => {
		expect(GLASS.start).toBeGreaterThanOrEqual(GLASS.least);
		expect(GLASS.start).toBeLessThanOrEqual(GLASS.most);
		expect(powerBy(3, 1.2)).toBeCloseTo(3.6);
		expect(powerBy(3, 100)).toBe(GLASS.most);
		expect(powerBy(3, 0.01)).toBe(GLASS.least);
	});

	it("steps by whole powers on a key, and stops at each end", () => {
		expect([2, 2.4, 3, 5.9, 6].map((power) => powerStep(power, 1))).toEqual([3, 3, 4, 6, 6]);
		expect([2, 2.4, 3, 5.9, 6].map((power) => powerStep(power, -1))).toEqual([2, 2, 2, 5, 5]);
	});

	it("takes a look as many times narrower as it is strong", () => {
		// A lens that covers a third of the view's half-height, in a view of 68 degrees.
		const spread = Math.tan((34 * Math.PI) / 180) / 3;
		for (const power of [2, 3, 6]) {
			expect(lensSpread(spread, power)).toBeCloseTo(spread / power);
			expect(Math.tan((lensFov(spread, power) * Math.PI) / 360)).toBeCloseTo(spread / power);
		}
		expect(lensFov(spread, 6)).toBeLessThan(lensFov(spread, 2) / 2.9);
		// Asked for more than it has, it gives its most.
		expect(lensFov(spread, 40)).toBeCloseTo(lensFov(spread, GLASS.most));
	});

	it("comes up to the eye and down again without a jolt at either end", () => {
		expect(raised(-1)).toBe(0);
		expect(raised(0)).toBe(0);
		expect(raised(0.5)).toBeCloseTo(0.5);
		expect(raised(1)).toBe(1);
		expect(raised(2)).toBe(1);
		expect(raised(0.05)).toBeLessThan(0.05);
		expect(raised(0.95)).toBeGreaterThan(0.95);
	});
});

describe("what is under the lens", () => {
	const eye = { x: 0, y: 1, z: 0 };
	const ahead = { x: 1, y: 0, z: 0 };
	const spread = 0.05;
	const at = (far: number, off: number, more: Partial<Sight<string>> = {}): Sight<string> => ({ x: far, y: 1 + far * off, z: 0, reach: 20, what: "it", ...more });

	it("is the thing nearest the middle of it, within half its width", () => {
		expect(under([at(5, 0.02, { what: "off" }), at(9, 0.004, { what: "middle" })], eye, ahead, spread)?.what).toBe("middle");
		// Inside the rim but outside the middle: not looked at.
		expect(under([at(5, 0.04)], eye, ahead, spread)).toBeNull();
		expect(under([at(5, 0.024)], eye, ahead, spread)?.far).toBeCloseTo(5, 1);
	});

	it("is nothing that is behind, or further off than it can be told from", () => {
		expect(under([at(-5, 0)], eye, ahead, spread)).toBeNull();
		expect(under([at(25, 0)], eye, ahead, spread)).toBeNull();
		expect(under([at(25, 0, { reach: 30 })], eye, ahead, spread)?.what).toBe("it");
	});

	it("finds a large thing anywhere on it", () => {
		// A village a deck's breadth off the lens's line is still what is looked at; a fish that far off it is not.
		expect(under([at(40, 0.06, { reach: 200, size: 3 })], eye, ahead, spread)?.what).toBe("it");
		expect(under([at(40, 0.06, { reach: 200 })], eye, ahead, spread)).toBeNull();
	});

	it("takes a boat in the middle over a village it stands in front of", () => {
		expect(under([at(80, 0.06, { reach: 200, size: 9, what: "village" }), at(9, 0.01, { what: "boat" })], eye, ahead, spread)?.what).toBe("boat");
	});

	it("takes the nearer of two in line", () => {
		expect(under([at(12, 0, { what: "far" }), at(4, 0, { what: "near" })], eye, ahead, spread)?.what).toBe("near");
	});

	it("reaches six times as far as the bare eye for an animal", () => {
		expect(GLASS.reach * METRE).toBe(150);
		expect(GLASS.reach).toBeGreaterThan((25 / METRE) * 5);
		expect(GLASS.reefReach).toBeLessThan(GLASS.reach);
	});
});

describe("the line beside the lens", () => {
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
		expect(glassLine("Humpback whale", 100 / METRE, "12 to 16 m")).toBe("Humpback whale · 12 to 16 m · 100 m");
		expect(glassLine("Driftwood", 30 / METRE)).toBe("Driftwood · 30 m");
		expect(glassLine("Neap Row", 1750 / METRE)).toBe("Neap Row · 1750 m");
		expect(glassLine("Shell", 0.01)).toBe("Shell · 1 m");
	});
});

describe("the glass among the tools", () => {
	it("is a tool the hand cycles to, learned early for a shell, a piece of scrap and a piece of wood", () => {
		expect(TOOL_IDS).toContain("glass");
		const node = nodeOf("glass");
		expect(node?.kind).toBe("tool");
		expect(node?.needs).toEqual([]);
		expect(node?.at).toBe(0);
		expect(node?.bill).toEqual([
			["shell", 1],
			["scrap", 1],
			["wood", 1],
		]);
		expect(node?.gives.join(" ")).toContain("150 m");
	});
});
