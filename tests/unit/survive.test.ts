import { describe, expect, it } from "vitest";
import { ITEMS } from "@/game/saga";
import { AFTER_STARVING, billFor, billText, type BodySave, BREATH_LOW, DIVE, FED, FINE, foodOf, HUNGRY_BREATH, HUNGRY_PACE, ITEM_IDS, labelOf, LOSS, priceOf, SWIM, tierOfExperience, TOW } from "@/game/survive";
import { bodyAt, START } from "@/game/tiers";
import { MAPS } from "@/game/world";

describe("the bag", () => {
	it("lists every item there is, once", () => {
		expect([...ITEM_IDS].sort()).toEqual(Object.keys(ITEMS).sort());
		expect(new Set(ITEM_IDS).size).toBe(ITEM_IDS.length);
	});

	it("prices and feeds by the saga's own numbers", () => {
		for (const id of ITEM_IDS) {
			expect(priceOf(id)).toBe(ITEMS[id].value);
			expect(foodOf(id)).toBe(ITEMS[id].eat ?? 0);
		}
		expect(foodOf("fish")).toBeGreaterThan(0);
		expect(foodOf("stone")).toBe(0);
	});

	it("names things one or many, by the map", () => {
		expect(labelOf("shell", "lagoon")).toBe("Shell");
		expect(labelOf("shell", "lagoon", 3)).toBe("Shells");
		expect(labelOf("kelp", "lagoon", 2)).toBe("Seagrass");
		for (const map of MAPS) for (const id of ITEM_IDS) expect(labelOf(id, map.id, 2).length).toBeGreaterThan(0);
	});
});

describe("the body", () => {
	it("warns of low breath with breath still to spare at every tier", () => {
		for (let tier = 0; tier <= 8; tier++) expect(BREATH_LOW).toBeLessThan(bodyAt(tier).breath);
	});

	it("keeps its limits in a sane order", () => {
		expect(DIVE).toBeGreaterThan(SWIM);
		expect(TOW).toBeGreaterThan(DIVE);
		expect(HUNGRY_PACE).toBeLessThan(1);
		expect(HUNGRY_BREATH).toBeGreaterThan(1);
		expect(AFTER_STARVING).toBeGreaterThan(0);
		expect(AFTER_STARVING).toBeLessThanOrEqual(FED);
		expect(BREATH_LOW).toBeLessThan(START.breath);
		expect(LOSS).toBeGreaterThan(0);
		expect(LOSS).toBeLessThanOrEqual(1);
		expect(FINE).toBeGreaterThan(0);
		expect(FINE).toBeLessThan(1);
	});
});

describe("a bill", () => {
	it("lists what a build takes, and nothing it takes none of", () => {
		const bill = billFor("house", 20);
		expect(bill.reduce((sum, [, n]) => sum + n, 0)).toBe(5);
		for (const [item, n] of bill) {
			expect(ITEM_IDS).toContain(item);
			expect(n).toBeGreaterThan(0);
		}
		expect(billFor("house", 0)).toEqual([]);
	});

	it("reads as a line, in the map's own words", () => {
		expect(
			billText(
				[
					["wood", 3],
					["scrap", 1],
				],
				"lagoon",
			),
		).toBe("3 Driftwood · 1 Scrap");
		expect(
			billText(
				[
					["kelp", 2],
					["shell", 2],
				],
				"lagoon",
			),
		).toBe("2 Seagrass · 2 Shells");
		expect(billText([], "lagoon")).toBe("");
	});
});

describe("a save from before tiers", () => {
	it("is a raft with no experience, or with too little for the old level 6", () => {
		expect(tierOfExperience(0)).toBe(0);
		expect(tierOfExperience(117)).toBe(0);
	});

	it("is carried over to the tier its old level had earned, to the very point each level began at", () => {
		// The old curve: level n began at 10,400 × ((n − 1) / 99)^1.5, rounded. Level 6 began at 118, 16 at 613, 30 at 1,649 and 50 at 3,621.
		expect([117, 118].map(tierOfExperience)).toEqual([0, 1]);
		expect([612, 613].map(tierOfExperience)).toEqual([1, 2]);
		expect([1648, 1649].map(tierOfExperience)).toEqual([2, 3]);
		expect([3620, 3621].map(tierOfExperience)).toEqual([3, 4]);
		expect(tierOfExperience(10400)).toBe(4);
	});

	it("changes tier only where an old level began", () => {
		const began = (level: number) => Math.round(10400 * ((level - 1) / 99) ** 1.5);
		const steps: number[] = [];
		for (let xp = 1; xp <= 11000; xp++) if (tierOfExperience(xp) !== tierOfExperience(xp - 1)) steps.push(xp);
		expect(steps).toEqual([6, 16, 30, 50].map(began));
	});

	it("is never placed above City, however much was earned, nor below Raft", () => {
		expect(tierOfExperience(99999)).toBe(4);
		expect(tierOfExperience(Number.POSITIVE_INFINITY)).toBe(4);
		expect(tierOfExperience(-50)).toBe(0);
	});

	it("never places more experience at a lower tier", () => {
		for (let xp = 10; xp <= 11000; xp += 10) expect(tierOfExperience(xp)).toBeGreaterThanOrEqual(tierOfExperience(xp - 10));
	});

	it("may still carry its experience and its firsts, and a new one need not", () => {
		const body: BodySave = { lives: 3, breath: 24, hunger: 100, bag: [], store: [], friends: 0, nights: 0, harvested: 0, escaped: 0, name: "Mara Voe" };
		const old: BodySave = { ...body, xp: 700, firsts: ["dive"] };
		expect(body.xp).toBeUndefined();
		expect(tierOfExperience(old.xp ?? 0)).toBe(2);
	});
});
