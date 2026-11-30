import { describe, expect, it } from "vitest";
import { ITEMS, MAX_LEVEL, START, statsAt, xpFor } from "@/game/saga";
import { AFTER_STARVING, billFor, billText, BREATH_LOW, COLONIST, DIVE, FED, FINE, foodOf, HUNGRY_BREATH, HUNGRY_PACE, ITEM_IDS, kitFor, labelOf, levelOf, loadLegend, LOSS, priceOf, progressOf, storeLegend, SWIM, TOP_LEVEL, TOW } from "@/game/survive";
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
	it("gives a colonist a fixed kit, and a survivor theirs by level", () => {
		expect(kitFor(false, 1)).toEqual({ ...COLONIST });
		expect(kitFor(false, 90)).toEqual({ ...COLONIST });
		expect(kitFor(true, 1)).toEqual({ ...START });
		expect(kitFor(true, 60)).toEqual(statsAt(60));
		// A copy each time: the game changes what it is handed.
		expect(kitFor(false, 1)).not.toBe(kitFor(false, 1));
	});

	it("starts a survivor below a colonist, and ends them above", () => {
		expect(START.carry).toBeLessThan(COLONIST.carry);
		expect(START.breath).toBeLessThan(COLONIST.breath);
		expect(statsAt(MAX_LEVEL).carry).toBeGreaterThan(COLONIST.carry);
		expect(statsAt(MAX_LEVEL).breath).toBeGreaterThan(COLONIST.breath);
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

describe("the level readout", () => {
	it("agrees with the saga about the level", () => {
		expect(TOP_LEVEL).toBe(MAX_LEVEL);
		for (const xp of [0, 10, 11, 500, 5000, 10399, 10400, 99999]) expect(progressOf(xp).level).toBe(levelOf(xp));
	});

	it("shows how far into the level, out of what the level takes", () => {
		for (let level = 1; level < MAX_LEVEL; level++) {
			const [from, to] = [xpFor(level), xpFor(level + 1)];
			expect(progressOf(from)).toEqual({ level, into: 0, span: to - from });
			expect(progressOf(to - 1)).toEqual({ level, into: to - from - 1, span: to - from });
		}
	});

	it("has nothing left to earn at the top", () => {
		expect(progressOf(xpFor(MAX_LEVEL))).toEqual({ level: MAX_LEVEL, into: 0, span: 0 });
	});
});

describe("a finished Survival", () => {
	const legend = { name: "Mara Voe", days: 31, residents: 64, detail: "They never once slept ashore." };

	it("is kept and read back", () => {
		expect(loadLegend()).toBeNull();
		storeLegend(legend);
		expect(loadLegend()).toEqual(legend);
	});

	it("is kept apart from any save", () => {
		storeLegend(legend);
		expect(Object.keys({ ...Array.from({ length: localStorage.length }, (_, n) => localStorage.key(n)) }).length).toBe(1);
		expect(localStorage.key(0)).toMatch(/legend/);
		expect(localStorage.key(0)).not.toMatch(/save/);
	});

	it("is nothing when what is stored is not one", () => {
		const key = (storeLegend(legend), localStorage.key(0) as string);
		for (const junk of ["", "{", "null", "42", '"text"', "{}", '{"name": 7}', "[]"]) {
			localStorage.setItem(key, junk);
			expect(loadLegend(), junk).toBeNull();
		}
	});

	it("does not stop the game when the store cannot be written or read", () => {
		const real = globalThis.localStorage;
		const broken = {
			...real,
			getItem: () => {
				throw new Error("blocked");
			},
			setItem: () => {
				throw new Error("full");
			},
		};
		Object.defineProperty(globalThis, "localStorage", { value: broken, configurable: true, writable: true });
		try {
			expect(() => storeLegend(legend)).not.toThrow();
			expect(loadLegend()).toBeNull();
		} finally {
			Object.defineProperty(globalThis, "localStorage", { value: real, configurable: true, writable: true });
		}
	});
});
