import { describe, expect, it } from "vitest";
import { PARTS } from "@/game/blocks";
import { MACHINE_TIERS, MARK_PAID, machineOf, markOf, MARKS, marksOf, MOST_MARKS, spentOn, UPGRADE, upgradeCost, upgrades } from "@/game/machines";

const panel = {
	items: [
		["scrap", 2],
		["ore", 2],
	] as ["scrap" | "ore", number][],
};

describe("machine marks", () => {
	it("keeps the machines the plan upgrades, and none of the structure", () => {
		expect(Object.keys(MACHINE_TIERS).sort()).toEqual(["battery", "beacon", "bed", "desal", "dock", "kelp", "mast", "mussel", "pen", "solar", "wave", "wind"]);
		for (const id of ["tank", "planter", "lamp", "floor", "wall", "float"]) expect(upgrades(id), id).toBe(false);
		const ids = new Set<string>(PARTS.map((p) => p.id));
		for (const id of Object.keys(MACHINE_TIERS)) expect(ids.has(id), id).toBe(true);
	});

	it("gives each machine at least two marks and never more than five, each named by its mark", () => {
		for (const [id, list] of Object.entries(MACHINE_TIERS)) {
			expect(list?.length, id).toBeGreaterThanOrEqual(2);
			expect(list?.length, id).toBeLessThanOrEqual(MOST_MARKS);
			list?.forEach((tier, k) => {
				expect(tier.opens, id).toBe(MARKS[k]);
			});
		}
	});

	it("makes more at each mark", () => {
		for (const [id, list] of Object.entries(MACHINE_TIERS)) for (let k = 1; k < (list?.length ?? 0); k++) expect((list?.[k]?.worth ?? 0) >= (list?.[k - 1]?.worth ?? 0), id).toBe(true);
		expect([1, 2, 3].map((n) => machineOf("solar", n)?.power)).toEqual([1.8, 1.8 * 1.3, 1.8 * 1.6]);
		expect([1, 2, 3].map((n) => machineOf("battery", n)?.bank)).toEqual([20, 40, 80]);
		expect([1, 2, 3].map((n) => machineOf("dock", n)?.drones)).toEqual([4, 6, 8]);
		// Each mark of reverse osmosis uses less power for each cubic metre it makes.
		expect([1, 2, 3].map((n) => -(machineOf("desal", n)?.power ?? 0) / (machineOf("desal", n)?.water ?? 1))).toEqual([4.5, 3.5, 3]);
	});

	it("keeps a mark within what the machine has", () => {
		expect(markOf("solar", 0)).toBe(1);
		expect(markOf("solar", 9)).toBe(3);
		expect(markOf("solar", Number.NaN)).toBe(1);
		expect(markOf("tank", 4)).toBe(1);
		expect(marksOf("tank")).toBe(1);
		expect(machineOf("tank", 1)).toBeUndefined();
		expect(machineOf("solar", 7)).toBe(MACHINE_TIERS.solar?.[2]);
	});
});

describe("what an upgrade costs", () => {
	it("is paid deeper each mark: scrap, then ore, then ore and pearls, then pearls and the deep rock's aquamarine, by the part's own count of things", () => {
		expect([...UPGRADE]).toEqual([1.5, 3, 5, 8]);
		expect(MARK_PAID.map((paid) => paid.map(([id]) => id))).toEqual([["scrap"], ["ore"], ["ore", "pearl"], ["pearl", "gem"]]);
		// Mk V: a pearl and an aquamarine for every four things in the part (× 8, over 32 of each).
		expect(MARK_PAID[3]).toEqual([
			["pearl", 32],
			["gem", 32],
		]);
		expect(upgradeCost("solar", 1, panel)).toEqual({ items: [["scrap", 6]] });
		expect(upgradeCost("solar", 2, panel)).toEqual({ items: [["ore", 3]] });
		const five = Object.keys(MACHINE_TIERS).find((id) => marksOf(id) >= 5);
		if (five) {
			expect(upgradeCost(five, 3, panel)).toEqual({
				items: [
					["ore", 3],
					["pearl", 2],
				],
			});
			expect(upgradeCost(five, 4, panel)).toEqual({
				items: [
					["pearl", 1],
					["gem", 1],
				],
			});
		}
	});

	it("is nothing at a machine's last mark, or for a part that does not upgrade", () => {
		expect(upgradeCost("solar", 3, panel)).toBeNull();
		expect(upgradeCost("tank", 1, panel)).toBeNull();
	});

	it("adds up the part and every upgrade to it, to be given back in part when it is taken down", () => {
		expect(spentOn("solar", 1, panel)).toEqual(panel);
		expect(spentOn("solar", 3, panel)).toEqual({
			items: [
				["scrap", 8],
				["ore", 5],
			],
		});
		expect(spentOn("tank", 3, panel)).toEqual(panel);
	});
});
