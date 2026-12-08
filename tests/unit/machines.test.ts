import { describe, expect, it } from "vitest";
import { PARTS } from "@/game/blocks";
import { KIT_TO_COME, labelToCome, MACHINE_TIERS, machineOf, markOf, MARKS, marksOf, MOST_MARKS, spentOn, UPGRADE, upgradeCost, upgrades } from "@/game/machines";
import { opensAt } from "@/game/tiers";

const panel = { items: [["scrap", 1]] as ["scrap", number][], credits: 30 };

describe("machine marks", () => {
	it("keeps the machines the plan upgrades, and none of the structure", () => {
		expect(Object.keys(MACHINE_TIERS).sort()).toEqual(["battery", "beacon", "bed", "desal", "dock", "kelp", "mast", "mussel", "pen", "solar", "wave", "wind"]);
		for (const id of ["tank", "planter", "lamp", "floor", "wall", "float"]) expect(upgrades(id), id).toBe(false);
		const ids = new Set<string>([...PARTS.map((p) => p.id), ...KIT_TO_COME.map((p) => p.id)]);
		for (const id of Object.keys(MACHINE_TIERS)) expect(ids.has(id), id).toBe(true);
	});

	it("gives each machine at least two marks and never more than five, each opening at a later tier", () => {
		for (const [id, list] of Object.entries(MACHINE_TIERS)) {
			expect(list?.length, id).toBeGreaterThanOrEqual(2);
			expect(list?.length, id).toBeLessThanOrEqual(MOST_MARKS);
			list?.forEach((tier, k) => {
				expect(tier.opens, id).toBe(MARKS[k]);
				if (k > 0) expect(opensAt(tier.opens), `${id} mk ${k + 1}`).toBeGreaterThan(opensAt(list[k - 1]?.opens ?? ""));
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
	it("goes by the old levels' multipliers of the part's own cost", () => {
		expect([...UPGRADE]).toEqual([1.5, 3, 5, 8]);
		expect(upgradeCost("solar", 1, panel)).toEqual({ items: [["scrap", 2]], credits: 45 });
		expect(upgradeCost("solar", 2, panel)).toEqual({ items: [["scrap", 3]], credits: 90 });
	});

	it("is nothing at a machine's last mark, or for a part that does not upgrade", () => {
		expect(upgradeCost("solar", 3, panel)).toBeNull();
		expect(upgradeCost("tank", 1, panel)).toBeNull();
	});

	it("adds up the part and every upgrade to it, to be given back in part when it is taken down", () => {
		expect(spentOn("solar", 1, panel)).toEqual(panel);
		expect(spentOn("solar", 3, panel)).toEqual({ items: [["scrap", 6]], credits: 165 });
		expect(spentOn("tank", 3, panel)).toEqual(panel);
	});
});

describe("the parts to come", () => {
	it("lists each new part once, by an id the kit does not have yet, with a label and a cost", () => {
		const ids = KIT_TO_COME.map((p) => p.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(ids.sort()).toEqual(["beacon", "cleat", "cot", "desk", "dredge", "fueltank", "labbench", "mast", "pen", "stall", "workbench"]);
		for (const part of KIT_TO_COME) {
			expect(
				PARTS.some((p) => (p.id as string) === part.id),
				part.id,
			).toBe(false);
			expect(labelToCome(part.id)).toBe(part.label);
			expect(Object.keys(part.cost).length, part.id).toBeGreaterThan(0);
		}
		expect(labelToCome("house")).toBe("");
	});
});
