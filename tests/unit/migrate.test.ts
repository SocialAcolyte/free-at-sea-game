import { describe, expect, it } from "vitest";
import type { WorldSave } from "@/game/bases";
import { partsOfSave } from "@/game/works";
import { BUNK_ITEMS, columnsOver, GIVES_BACK, migrateBase, migrateWorld, OLD_GOODS, OLD_LOWER, OLD_PRICES, OLD_UPPER, STARTER_RAFT, type OldSave } from "@/game/migrate";

/** An old base: a quay (a level-1 Port) at hex 0,0 and the decks given, with what stood on them. */
const old = (over: Partial<OldSave> = {}): OldSave =>
	({
		map: "lagoon",
		place: "lagoon",
		mode: "medium",
		compact: false,
		credits: 0,
		day: 1,
		cycle: 0,
		tax: 10,
		fishTax: 10,
		mineTax: 10,
		site: { x: 0, z: 0, fish: 1, ore: 1, soil: 1, calm: 1 },
		berths: [
			[0, 0, 0, 0],
			[1, 1, 0, 0],
		],
		uses: [
			[0, "port"],
			[1, "bare"],
		],
		crops: [],
		homes: [],
		owners: [],
		levels: [],
		tugs: 2,
		seabed: [],
		settlers: 1,
		ore: 0,
		goods: 0,
		shipped: 0,
		...over,
	}) as OldSave;
const count = (rows: readonly (readonly unknown[])[], id: string) => rows.filter((row) => row[3] === id).length;

describe("the starter raft", () => {
	it("is 5 × 4 pontoons decked over, with rails on three sides and the raft's machines", () => {
		expect(count(STARTER_RAFT, "float")).toBe(20);
		expect(count(STARTER_RAFT, "floor")).toBe(20);
		expect(count(STARTER_RAFT, "rail")).toBe(5 + 4 + 4);
		for (const id of ["solar", "tank", "bunk", "lamp", "workbench", "fueltank", "cleat", "crane"]) expect(count(STARTER_RAFT, id), id).toBe(1);
		// The pontoons straddle the waterline (cell y −2) and the deck lies on them.
		expect(new Set(STARTER_RAFT.filter((row) => row[3] === "float").map((row) => row[1]))).toEqual(new Set([-2]));
		expect(new Set(STARTER_RAFT.filter((row) => row[3] === "floor").map((row) => row[1]))).toEqual(new Set([-1]));
	});
});

describe("columns over a deck", () => {
	it("are the kit cells whose middles are on the hex, about its middle", () => {
		const quay = columnsOver(0, 0);
		expect(quay).toContain("0,0");
		expect(quay).toContain("-1,-1");
		// A hex of corner radius 1 is some 2.6 square units: about 166 cells of an eighth.
		expect(quay.length).toBeGreaterThan(150);
		expect(quay.length).toBeLessThan(180);
		// The next deck along is much the same, moved, and shares no cell with the quay.
		const next = columnsOver(1, 0);
		expect(Math.abs(next.length - quay.length)).toBeLessThanOrEqual(4);
		expect(next.filter((c) => quay.includes(c))).toEqual([]);
		expect(columnsOver(1, 0, 1, 0)).toEqual(quay);
	});
});

describe("migrating a base", () => {
	it("keeps the kit and lays the starter raft round the quay", () => {
		const { save } = migrateBase(old({ kit: [[9, 0, 9, "lamp", 0, 0, 0, 0, 0]] }));
		expect(partsOfSave(save.kit)).toContainEqual([9, 0, 9, "lamp", 0, 0, 0, 0, 0]);
		expect(count(partsOfSave(save.kit), "float")).toBeGreaterThanOrEqual(20);
		expect(count(partsOfSave(save.kit), "workbench")).toBe(1);
	});

	it("lays the starter raft in the base's own structure, and keeps any other as it was", () => {
		const other: [number, number, number, number, [number, number, number, string, number, number, number, number, number][]] = [3, 12, -4, 0.5, [[0, 0, 0, "floor", 0, 0, 0, 0, 0]]];
		const { save } = migrateBase(old({ kit: { v: 2, s: [[0, 0, 0, 0, [[9, 0, 9, "lamp", 0, 0, 0, 0, 0]]], other] } as OldSave["kit"] }));
		const works = save.kit as { v: number; s: unknown[][] };
		expect(works.v).toBe(2);
		expect(works.s.find((row) => row[0] === 3)).toEqual(other);
		const home = works.s.find((row) => row[0] === 0)?.[4] as unknown[][];
		expect(home).toContainEqual([9, 0, 9, "lamp", 0, 0, 0, 0, 0]);
		expect(count(home, "workbench")).toBe(1);
	});

	it("lays the starter raft round the cell the quay is over, where the base's site is not the kit's origin", () => {
		// The decks were laid out from the site; the kit's grid from the town frame's own origin.
		const site = { x: 20, z: -30, fish: 1, ore: 1, soil: 1, calm: 1 };
		const [x0, z0] = [Math.floor(20 / 0.125), Math.floor(-30 / 0.125)];
		const { save } = migrateBase(old({ site }));
		const bench = STARTER_RAFT.find((row) => row[3] === "workbench")!;
		expect(partsOfSave(save.kit)).toContainEqual([bench[0] + x0, bench[1], bench[2] + z0, "workbench", 0, 0, 0, 0, 0]);
		expect(
			partsOfSave(save.kit)
				.filter((row) => row[3] === "float")
				.every((row) => Math.abs(row[0] - x0) <= 2 && Math.abs(row[2] - z0) <= 2),
		).toBe(true);
		// A part on the second deck there stands on what is laid under it.
		const [x, z] = (columnsOver(1, 0, 0, 0, site)[40] as string).split(",").map(Number) as [number, number];
		expect(x).toBeGreaterThan(x0);
		const under = partsOfSave(migrateBase(old({ site, kit: [[x, 0, z, "lamp", 0, 0, 0, 0, 0]] })).save.kit).filter((row) => row[0] === x && row[2] === z);
		expect(under.map((row) => row[3])).toEqual(expect.arrayContaining(["lamp", "floor", "leg", "float"]));
	});

	it("never lays a starter part where the kit already has one in that slot", () => {
		const { save } = migrateBase(old({ kit: [[0, -1, 1, "table", 0, 0, 0, 0, 0]] }));
		expect(partsOfSave(save.kit).filter((row) => row[0] === 0 && row[1] === -1 && row[2] === 1 && row[3] !== "floor" && row[3] !== "rail")).toEqual([[0, -1, 1, "table", 0, 0, 0, 0, 0]]);
	});

	it("gives parts that stood on a deck a floor, legs and a pontoon under them", () => {
		// A lamp out on the second deck, at deck height.
		const [x, z] = (columnsOver(1, 0)[40] as string).split(",").map(Number) as [number, number];
		const { save } = migrateBase(old({ kit: [[x, 0, z, "lamp", 0, 0, 0, 0, 0]] }));
		const under = partsOfSave(save.kit)
			.filter((row) => row[0] === x && row[2] === z)
			.map((row) => [row[1], row[3]]);
		expect(under).toEqual(
			expect.arrayContaining([
				[0, "floor"],
				[-1, "leg"],
				[-2, "float"],
			]),
		);
	});

	it("gives back the decks, the builds and their levels, the upper decks and the rooms, at three quarters", () => {
		const { refund } = migrateBase(
			old({
				berths: [
					[0, 0, 0, 0],
					[1, 1, 0, 0],
					[2, 0, 1, 0],
				],
				uses: [
					[0, "port"],
					[1, "house"],
					[2, "solar"],
				],
				levels: [[1, 2]],
				uppers: [[2, 0]],
				lowers: [1],
			}),
		);
		const house = OLD_PRICES.house as number;
		const want = (2 * (OLD_PRICES.flotation as number) + house + house * 1.5 + (OLD_PRICES.solar as number) + OLD_UPPER + OLD_LOWER) * GIVES_BACK;
		expect(refund.credits).toBe(Math.round(want));
	});

	it("gives back only the levels raised on the quay's own Port, and scales with the prices", () => {
		expect(migrateBase(old()).refund.credits).toBe(Math.round((OLD_PRICES.flotation as number) * GIVES_BACK));
		const raised = migrateBase(old({ levels: [[0, 2]] })).refund.credits;
		expect(raised).toBe(Math.round(((OLD_PRICES.flotation as number) + (OLD_PRICES.port as number) * 1.5) * GIVES_BACK));
		expect(Math.abs(migrateBase(old({ levels: [[0, 2]] }), 2).refund.credits - raised * 2)).toBeLessThanOrEqual(1);
	});

	it("gives back what a platform on order was paid, in credits and in kind", () => {
		const { refund } = migrateBase(old({ orders: [[1, 1, "flotation", 30, [["wood", 3]]]] }));
		expect(refund.credits).toBe(Math.round((OLD_PRICES.flotation as number) * GIVES_BACK) + 30);
		expect(refund.items).toContainEqual(["wood", 3 + (BUNK_ITEMS[0]?.[1] ?? 0)]);
	});

	it("puts bunk materials for half the settlers in the store, and keeps them", () => {
		const { save, refund } = migrateBase(old({ settlers: 5 }));
		expect(save.settlers).toBe(5);
		expect(refund.items).toEqual(
			expect.arrayContaining([
				["wood", 6],
				["kelp", 6],
			]),
		);
	});

	it("turns ore into the store's and pays out goods and the pens' catch", () => {
		const { refund, save } = migrateBase(
			old({
				berths: [
					[0, 0, 0, 0],
					[1, 1, 0, 0],
					[2, 0, 1, 0],
				],
				uses: [
					[0, "port"],
					[1, "mine"],
					[2, "fish"],
				],
				ore: 7.6,
				goods: 2,
				stock: [
					[1, 10],
					[2, 33],
				],
			}),
		);
		expect(refund.items).toContainEqual(["ore", 17]);
		const decks = (2 * (OLD_PRICES.flotation as number) + (OLD_PRICES.mine as number) + (OLD_PRICES.fish as number)) * GIVES_BACK;
		expect(refund.credits).toBe(Math.round(decks + 2 * OLD_GOODS + 33));
		expect([(save as OldSave).ore, (save as OldSave).goods]).toEqual([undefined, undefined]);
	});

	it("ties anchors and foundations to the structure and leaves the rest of the seabed be", () => {
		const { save } = migrateBase(
			old({
				seabed: [
					["anchor", 1, 2, 5],
					["foundation", 3, 4, 6],
					["rig", 5, 6, 0],
					["kelp", 7, 8, 0],
				],
			}),
		);
		expect(save.seabed).toEqual([
			["anchor", 1, 2, 0],
			["foundation", 3, 4, 0],
			["rig", 5, 6, 0],
			["kelp", 7, 8, 0],
		]);
	});

	it("drops the decks, the households and the yard's tugs, and counts the marks again", () => {
		const { save } = migrateBase(old({ homes: [[1, 0.7, 0]], owners: [[2, 1]], crops: [[1, 0.5]], marks: [3, 4], domes: [[1, 1, 1, "lounge"]] }));
		for (const gone of ["berths", "uses", "levels", "homes", "owners", "crops", "tugs", "domes"] as const) expect((save as OldSave)[gone], gone).toBeUndefined();
		expect(save.marks).toBeUndefined();
	});

	it("leaves a save that is already new as it is", () => {
		const once = migrateBase(old()).save;
		const twice = migrateBase(once);
		expect(twice.save).toEqual(once);
		expect(twice.refund).toEqual({ credits: 0, items: [] });
	});
});

describe("migrating a world", () => {
	it("migrates every base, pays the refunds into the purse and the store, and drops the summaries", () => {
		const world = {
			v: 12,
			map: "lagoon",
			place: "lagoon",
			mode: "medium",
			compact: false,
			shared: { credits: 100, day: 1, cycle: 0, shipped: 0, story: { seen: [], choices: {} } },
			active: 0,
			bases: [
				{ site: 0, name: "Home", at: old().site, save: old({ settlers: 3 }), summary: { residents: 3 } },
				{ site: 1, name: "Base 2", at: old().site, save: null, summary: { residents: 1 } },
			],
			lanes: [],
			body: { store: [["wood", 1]] },
		} as unknown as WorldSave;
		const after = migrateWorld(world);
		expect(after.shared?.credits).toBe(100 + Math.round((OLD_PRICES.flotation as number) * GIVES_BACK));
		expect(after.body?.store).toEqual(
			expect.arrayContaining([
				["wood", 5],
				["kelp", 4],
			]),
		);
		expect(after.bases.map((b) => b.summary)).toEqual([null, null]);
		expect((after.bases[0]?.save as OldSave | null)?.berths).toBeUndefined();
		expect(after.bases[1]?.save).toBeNull();
	});
});
