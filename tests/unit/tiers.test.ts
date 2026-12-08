import { describe, expect, it } from "vitest";
import {
	BEYOND,
	NATION,
	OPENS,
	PLATFORM_CELLS,
	RENOWN,
	START,
	TIER_NAMES,
	UPKEEP,
	bodyAt,
	cellsOf,
	isMachine,
	MACHINES,
	marksPassed,
	needsOf,
	openedBy,
	opensAt,
	tierAfter,
	tierGoals,
	tierLine,
	tierName,
	upkeepOf,
	upkeepOfCells,
	type TierView,
} from "@/game/tiers";
import { PARTS } from "@/game/blocks";
import { KIT_TO_COME, MARKS } from "@/game/machines";

/** A base with nothing, and one with more than any named tier asks. */
const view = (over: Partial<TierView> = {}): TierView => ({ residents: 0, cells: 0, machines: 0, renown: 0, food: { made: 0, needed: 0 }, power: { made: 0, needed: 0 }, water: { made: 0, needed: 0 }, afloat: false, below: 0, ...over });
/** A base that meets exactly what tier `n` takes. */
const meeting = (n: number, over: Partial<TierView> = {}): TierView => {
	const { residents, cells, machines, renown, afloat, below } = needsOf(n);
	return view({ residents, cells, machines, renown, afloat, below, ...over });
};

describe("tier names", () => {
	it("names the six tiers in order, Nation last", () => {
		expect([...TIER_NAMES]).toEqual(["Raft", "Outpost", "Hamlet", "Town", "City", "Nation"]);
		expect(NATION).toBe(5);
		expect([0, 1, 2, 3, 4, 5].map(tierName)).toEqual([...TIER_NAMES]);
	});

	it("names the tiers past Nation with a numeral", () => {
		expect(tierName(6)).toBe("Nation II");
		expect(tierName(7)).toBe("Nation III");
		expect(tierName(8)).toBe("Nation IV");
		expect(tierName(13)).toBe("Nation IX");
		expect(tierName(NATION + 39)).toBe("Nation XL");
	});

	it("reads a tier below the first as Raft and a fraction as the tier it is within", () => {
		expect(tierName(-3)).toBe("Raft");
		expect(tierName(2.9)).toBe("Hamlet");
		expect(tierName(6.5)).toBe("Nation II");
	});
});

describe("what a tier takes", () => {
	it("asks nothing of a raft", () => {
		expect(needsOf(0)).toEqual({ residents: 0, cells: 0, machines: 0, renown: 0, supplies: [], afloat: false, below: 0 });
	});

	it("asks an Outpost for cells of deck, machines, Renown and a raft that floats, but no residents", () => {
		expect(needsOf(1)).toEqual({ residents: 0, cells: 30, machines: 4, renown: 20, supplies: [], afloat: true, below: 0 });
	});

	it("asks a Town for a dry room under the waterline and a City for one two storeys down", () => {
		expect([0, 1, 2, 3, 4, NATION, NATION + 2].map((n) => needsOf(n).below)).toEqual([0, 0, 0, 1, 2, 2, 2]);
		for (let n = 1; n <= NATION + 3; n++) expect(needsOf(n).afloat).toBe(true);
	});

	it("never asks less of a higher tier", () => {
		for (let n = 1; n <= NATION + 8; n++) {
			const below = needsOf(n - 1);
			const here = needsOf(n);
			for (const key of ["residents", "cells", "machines", "renown", "below"] as const) expect(here[key], `${key} at ${n}`).toBeGreaterThanOrEqual(below[key]);
			for (const supply of below.supplies) expect(here.supplies, `${supply} at ${n}`).toContain(supply);
		}
	});

	it("asks strictly more cells, machines and Renown at each tier", () => {
		for (let n = 1; n <= NATION + 8; n++) {
			for (const key of ["cells", "machines", "renown"] as const) expect(needsOf(n)[key], `${key} at ${n}`).toBeGreaterThan(needsOf(n - 1)[key]);
		}
	});

	it("asks for food from Hamlet and for all three supplies from Town", () => {
		expect(needsOf(2).supplies).toEqual(["food"]);
		for (let n = 3; n <= NATION + 3; n++) expect(needsOf(n).supplies).toEqual(["food", "power", "water"]);
	});

	it("takes half as much again for each tier past Nation, in round numbers", () => {
		expect(BEYOND).toBe(1.5);
		const nation = needsOf(NATION);
		expect(nation).toMatchObject({ residents: 100, cells: 400, machines: 34, renown: 1100 });
		expect(needsOf(NATION + 1)).toMatchObject({ residents: 150, cells: 600, machines: 50, renown: 1700 });
		expect(needsOf(NATION + 2)).toMatchObject({ residents: 230, cells: 900, machines: 75, renown: 2500 });
		for (let n = NATION + 1; n <= NATION + 6; n++) {
			const needs = needsOf(n);
			const by = BEYOND ** (n - NATION);
			expect(needs.residents % 10).toBe(0);
			expect(needs.cells % 10).toBe(0);
			expect(needs.machines % 5).toBe(0);
			expect(needs.renown % 100).toBe(0);
			expect(Math.abs(needs.residents - nation.residents * by)).toBeLessThanOrEqual(5);
			expect(Math.abs(needs.renown - nation.renown * by)).toBeLessThanOrEqual(50);
		}
	});

	it("reads a tier below the first as the raft's and a fraction as the tier it is within", () => {
		expect(needsOf(-2)).toEqual(needsOf(0));
		expect(needsOf(3.7)).toEqual(needsOf(3));
	});
});

describe("a tier's goals", () => {
	it("are headed by the tier's name", () => {
		expect(tierGoals(1, view()).label).toBe("Outpost");
		expect(tierGoals(NATION + 1, view()).label).toBe("Nation II");
	});

	it("read as a label, what the base has and what the tier takes", () => {
		const goals = tierGoals(1, view({ cells: 12, machines: 4, renown: 7, afloat: true }));
		expect(goals.items).toEqual([
			{ label: "Cells 12 / 30", done: false },
			{ label: "Machines 4 / 4", done: true },
			{ label: "Renown 7 / 20", done: false },
			{ label: "Floats steady", done: true },
		]);
	});

	it("leave out what the tier does not ask for", () => {
		expect(tierGoals(0, view({ residents: 9, cells: 9 })).items).toEqual([]);
		const labels = tierGoals(1, view()).items.map((item) => item.label);
		expect(labels.some((label) => label.startsWith("Residents"))).toBe(false);
		expect(labels.some((label) => /^(Food|Power|Water)/.test(label))).toBe(false);
	});

	it("ask for a supply only at the tiers that list it", () => {
		const supplied = (n: number) =>
			tierGoals(n, view())
				.items.map((item) => item.label.split(" ")[0])
				.filter((word) => ["Food", "Power", "Water"].includes(word as string));
		expect(supplied(1)).toEqual([]);
		expect(supplied(2)).toEqual(["Food"]);
		expect(supplied(3)).toEqual(["Food", "Power", "Water"]);
		expect(supplied(NATION + 2)).toEqual(["Food", "Power", "Water"]);
	});

	it("show a supply as what is made over what is needed, to a tenth", () => {
		const goals = tierGoals(2, view({ food: { made: 3.26, needed: 4 } }));
		expect(goals.items).toContainEqual({ label: "Food 3.3 / 4", done: false });
		expect(tierGoals(2, view({ food: { made: 4, needed: 4 } })).items).toContainEqual({ label: "Food 4 / 4", done: true });
	});

	it("list cells, machines, residents, supplies, Renown, floating and the dry room in that order", () => {
		expect(tierGoals(3, view()).items.map((item) => item.label.split(" ")[0])).toEqual(["Cells", "Machines", "Residents", "Food", "Power", "Water", "Renown", "Floats", "A"]);
	});

	it("ask for the dry room by how deep it must go", () => {
		expect(tierGoals(3, view({ below: 1 })).items).toContainEqual({ label: "A dry room under the waterline", done: true });
		expect(tierGoals(4, view({ below: 1 })).items).toContainEqual({ label: "A dry room 2 storeys down", done: false });
		expect(tierGoals(4, view({ below: 2 })).items).toContainEqual({ label: "A dry room 2 storeys down", done: true });
		expect(tierGoals(2, view()).items.some((item) => item.label.startsWith("A dry room"))).toBe(false);
	});

	it("show whole counts and call a count met only once it is reached", () => {
		const goals = tierGoals(1, view({ cells: 29.9, machines: 2, renown: 20 }));
		expect(goals.items[0]).toEqual({ label: "Cells 29 / 30", done: false });
		expect(goals.items[2]).toEqual({ label: "Renown 20 / 20", done: true });
	});

	it("are all met by a base with exactly what the tier takes", () => {
		for (let n = 0; n <= NATION + 3; n++)
			expect(
				tierGoals(n, meeting(n)).items.every((item) => item.done),
				tierName(n),
			).toBe(true);
	});
});

describe("the tier a base stands at", () => {
	it("stays a raft with nothing built", () => {
		expect(tierAfter(0, view())).toBe(0);
	});

	it("climbs one tier when the next one's needs are met", () => {
		expect(tierAfter(0, meeting(1))).toBe(1);
		expect(tierAfter(1, meeting(2))).toBe(2);
	});

	it("does not climb while one need is short", () => {
		expect(tierAfter(0, meeting(1, { renown: 19 }))).toBe(0);
		expect(tierAfter(0, meeting(1, { cells: 29 }))).toBe(0);
		expect(tierAfter(0, meeting(1, { machines: 3 }))).toBe(0);
		expect(tierAfter(0, meeting(1, { afloat: false }))).toBe(0);
		expect(tierAfter(2, meeting(3, { below: 0 }))).toBe(2);
		expect(tierAfter(3, meeting(4, { below: 1 }))).toBe(3);
	});

	it("climbs every met tier at once", () => {
		expect(tierAfter(0, meeting(3))).toBe(3);
		expect(tierAfter(0, meeting(NATION))).toBe(NATION);
		expect(tierAfter(2, meeting(NATION + 2))).toBe(NATION + 2);
	});

	it("stops at the first tier that is not met, however much the base has beyond it", () => {
		// Enough of everything for a City, but food runs short: Hamlet is where food is first asked.
		expect(tierAfter(0, meeting(4, { food: { made: 1, needed: 2 } }))).toBe(1);
		// Power is first asked at Town.
		expect(tierAfter(0, meeting(4, { power: { made: 1, needed: 2 } }))).toBe(2);
		expect(tierAfter(0, meeting(4, { water: { made: 0, needed: 0.1 } }))).toBe(2);
	});

	it("keeps a tier once reached, whatever the base has now", () => {
		expect(tierAfter(3, view())).toBe(3);
		expect(tierAfter(NATION + 4, view())).toBe(NATION + 4);
		expect(tierAfter(4, meeting(1))).toBe(4);
	});

	it("never goes down from where it was", () => {
		for (let from = 0; from <= NATION + 2; from++) {
			for (let n = 0; n <= NATION + 2; n++) expect(tierAfter(from, meeting(n))).toBe(Math.max(from, n));
		}
	});

	it("has no top", () => {
		expect(tierAfter(NATION, meeting(NATION + 5))).toBe(NATION + 5);
	});
});

describe("what a tier opens", () => {
	it("opens nothing listed at the raft: what is not listed is open from the start", () => {
		expect(openedBy(0)).toEqual([]);
		expect(opensAt("deck")).toBe(0);
		expect(opensAt("nothing of the kind")).toBe(0);
	});

	it("opens every listed thing at a tier from Outpost to City", () => {
		for (const [id, at] of Object.entries(OPENS)) {
			expect(Number.isInteger(at), id).toBe(true);
			expect(at, id).toBeGreaterThanOrEqual(1);
			expect(at, id).toBeLessThanOrEqual(4);
		}
	});

	it("says the same of a thing by its id and by its tier", () => {
		for (const [id, at] of Object.entries(OPENS)) {
			expect(opensAt(id), id).toBe(at);
			expect(openedBy(at), id).toContain(id);
		}
		const listed = [0, 1, 2, 3, 4, 5, 6].flatMap(openedBy);
		expect(listed.sort()).toEqual(Object.keys(OPENS).sort());
		for (let n = 1; n <= 4; n++) for (const id of openedBy(n)) expect(opensAt(id)).toBe(n);
	});

	it("opens the kit's parts by id: the raft's own from the start, the rest as the plan has them", () => {
		for (const id of ["floor", "wall", "rail", "float", "bunk", "planter", "solar", "tank", "mussel", "kelp", "workbench", "cleat", "fueltank", "stall", "anchor"]) expect(opensAt(id), id).toBe(0);
		expect(openedBy(1)).toEqual(expect.arrayContaining(["wind", "bed", "desal", "battery", "mast", "mk2"]));
		expect(openedBy(2)).toEqual(expect.arrayContaining(["dock", "hull", "lock", "glass", "ballast", "leg", "wave", "pen", "mk3", "drone"]));
		expect(openedBy(3)).toEqual(expect.arrayContaining(["beacon", "cot", "desk", "labbench", "foundation", "mk4"]));
		expect(openedBy(4)).toEqual(expect.arrayContaining(["base", "lane", "rig", "mk5"]));
		// Boats are learned at the workbench: no tier of the base holds them back here.
		for (const boat of ["dinghy", "sub"]) expect(OPENS, boat).not.toHaveProperty(boat);
	});

	it("names only parts the kit has or will have, the machines' marks, the seabed and the few things the game names", () => {
		const known = new Set<string>([...PARTS.map((p) => p.id), ...KIT_TO_COME.map((p) => p.id), ...MARKS.filter(Boolean), "drone", "habitat", "coral", "foundation", "rig", "base", "lane"]);
		for (const id of Object.keys(OPENS)) expect(known.has(id), id).toBe(true);
		// No hex build or platform is opened any more.
		for (const id of ["house", "port", "street", "flotation", "upper", "lower", "dome", "market", "hall", "yardTug"]) expect(OPENS, id).not.toHaveProperty(id);
	});

	it("says a tier reached as its name and what it opens by name", () => {
		const nameOf = (id: string) => id.toUpperCase();
		expect(tierLine(1, nameOf)).toBe(`Outpost · Opens ${openedBy(1).map(nameOf).join(", ")}`);
		expect(tierLine(3, nameOf)).toContain("Town · Opens BEACON");
	});

	it("says only the name of a tier that opens nothing, or nothing with a name", () => {
		expect(tierLine(NATION, (id) => id)).toBe("Nation");
		expect(tierLine(NATION + 1, (id) => id)).toBe("Nation II");
		expect(tierLine(2, () => "")).toBe("Hamlet");
		expect(tierLine(2, (id) => (id === "pen" ? "Fish pen" : ""))).toBe("Hamlet · Opens Fish pen");
	});
});

describe("the body at a tier", () => {
	it("starts at Raft with three lives, sixteen carried, 24 seconds of breath and a plain pace", () => {
		expect(START).toEqual({ life: 3, carry: 16, breath: 24, pace: 1 });
		expect(bodyAt(0)).toEqual({ ...START });
	});

	it("adds up what each tier gives", () => {
		expect(bodyAt(1)).toEqual({ life: 3, carry: 22, breath: 30, pace: 1.05 });
		expect(bodyAt(2)).toEqual({ life: 4, carry: 30, breath: 38, pace: 1.1 });
		expect(bodyAt(3)).toEqual({ life: 4, carry: 40, breath: 48, pace: 1.2 });
		expect(bodyAt(4)).toEqual({ life: 5, carry: 52, breath: 60, pace: 1.3 });
		expect(bodyAt(NATION)).toEqual({ life: 6, carry: 64, breath: 75, pace: 1.4 });
	});

	it("never takes anything away at a higher tier", () => {
		for (let n = 1; n <= NATION + 4; n++) {
			const below = bodyAt(n - 1);
			const here = bodyAt(n);
			for (const key of ["life", "carry", "breath", "pace"] as const) expect(here[key], `${key} at ${n}`).toBeGreaterThanOrEqual(below[key]);
			expect(here.carry).toBeGreaterThan(below.carry);
		}
	});

	it("grows only the bag past Nation, by eight a tier", () => {
		const nation = bodyAt(NATION);
		for (let k = 1; k <= 5; k++) expect(bodyAt(NATION + k)).toEqual({ ...nation, carry: nation.carry + 8 * k });
	});

	it("keeps the pace to hundredths", () => {
		for (let n = 0; n <= NATION + 2; n++) expect(Math.round(bodyAt(n).pace * 100)).toBeCloseTo(bodyAt(n).pace * 100, 9);
	});

	it("reads a tier below the first as Raft, and does not change the start", () => {
		expect(bodyAt(-1)).toEqual({ ...START });
		bodyAt(4).carry += 100;
		expect(START.carry).toBe(16);
		expect(bodyAt(0).carry).toBe(16);
	});
});

describe("Renown marks", () => {
	it("gives Renown for each thing that marks progress", () => {
		expect(RENOWN).toEqual({ tier: 30, build: 10, guide: 5, lore: 8, night: 6, residents: 15, cells: 10 });
	});

	it("passes no mark below the first", () => {
		expect(marksPassed("residents", 0)).toBe(0);
		expect(marksPassed("residents", 4)).toBe(0);
		expect(marksPassed("cells", 49)).toBe(0);
	});

	it("passes each listed count of residents once it is reached", () => {
		expect([5, 9, 10, 24, 25, 49, 50, 99, 100].map((count) => marksPassed("residents", count))).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5]);
	});

	it("passes each listed count of cells once it is reached", () => {
		expect([50, 99, 100, 199, 200, 399, 400].map((count) => marksPassed("cells", count))).toEqual([1, 1, 2, 2, 3, 3, 4]);
	});

	it("passes one more at each doubling of the last listed count", () => {
		expect([199, 200, 399, 400, 800, 1600].map((count) => marksPassed("residents", count))).toEqual([5, 6, 6, 7, 8, 9]);
		expect([799, 800, 1599, 1600, 3200].map((count) => marksPassed("cells", count))).toEqual([4, 5, 5, 6, 7]);
	});

	it("never passes fewer marks with more", () => {
		for (const kind of ["residents", "cells"] as const) {
			for (let count = 1; count <= 500; count++) expect(marksPassed(kind, count)).toBeGreaterThanOrEqual(marksPassed(kind, count - 1));
		}
	});
});

describe("the upkeep of the decks", () => {
	it("charges nothing for the first few decks at any tier", () => {
		expect(UPKEEP).toEqual({ free: 4, each: 0.5, tier: 0.15 });
		for (let decks = 0; decks <= UPKEEP.free; decks++) {
			expect(upkeepOf(decks, 0)).toBe(0);
			expect(upkeepOf(decks, NATION + 3)).toBe(0);
		}
	});

	it("charges half a credit a shift for each deck past the free ones at Raft", () => {
		expect(upkeepOf(5, 0)).toBe(0.5);
		expect(upkeepOf(10, 0)).toBe(3);
		expect(upkeepOf(24, 0)).toBe(10);
	});

	it("charges more for the same decks at each tier", () => {
		expect(upkeepOf(10, 1)).toBeCloseTo(3.45, 9);
		expect(upkeepOf(10, 2)).toBeCloseTo(3.9, 9);
		expect(upkeepOf(24, 4)).toBeCloseTo(16, 9);
		for (let tier = 1; tier <= NATION + 3; tier++) expect(upkeepOf(12, tier)).toBeGreaterThan(upkeepOf(12, tier - 1));
	});

	it("charges more for more decks", () => {
		for (let decks = 5; decks <= 40; decks++) expect(upkeepOf(decks, 3)).toBeGreaterThan(upkeepOf(decks - 1, 3));
	});

	it("reads a tier below the first as Raft", () => {
		expect(upkeepOf(10, -2)).toBe(upkeepOf(10, 0));
	});

	it("counts the kit's cells as platforms of ten", () => {
		expect(PLATFORM_CELLS).toBe(10);
		expect(upkeepOfCells(40, 0)).toBe(0);
		expect(upkeepOfCells(100, 2)).toBe(upkeepOf(10, 2));
		expect(upkeepOfCells(105, 1)).toBeCloseTo(upkeepOf(10.5, 1), 9);
	});
});

describe("what is counted of the kit", () => {
	it("counts each walkable cell at or above the waterline once", () => {
		expect(cellsOf([])).toBe(0);
		expect(
			cellsOf([
				{ x: 0, z: 0, top: 0.11 },
				{ x: 1, z: 0, top: 0.11 },
			]),
		).toBe(2);
		// A floor lying on a pontoon is the same cell as the pontoon's top.
		expect(
			cellsOf([
				{ x: 0, z: 0, top: 0.11 },
				{ x: 0, z: 0, top: 0.11 },
			]),
		).toBe(1);
		// A storey up is another cell; under the waterline is none.
		expect(
			cellsOf([
				{ x: 0, z: 0, top: 0.11 },
				{ x: 0, z: 0, top: 0.36 },
				{ x: 2, z: 0, top: -0.14 },
			]),
		).toBe(2);
		expect(cellsOf([{ x: 3, z: 3, top: 0 }])).toBe(1);
	});

	it("counts the working parts, planters and the new machines, not the structure", () => {
		for (const id of ["solar", "wind", "wave", "battery", "desal", "bed", "mussel", "kelp", "dock", "planter", "pen", "mast", "beacon", "labbench", "stall", "fueltank", "dredge"]) expect(isMachine(id), id).toBe(true);
		for (const id of ["floor", "wall", "roof", "float", "bunk", "table", "lamp", "tank", "rail", "cot", "desk", "workbench", "cleat"]) expect(isMachine(id), id).toBe(false);
		for (const id of MACHINES) expect([...PARTS.map((p) => p.id as string), ...KIT_TO_COME.map((p) => p.id as string)], id).toContain(id);
	});
});
