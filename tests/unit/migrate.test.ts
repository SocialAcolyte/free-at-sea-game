import { describe, expect, it } from "vitest";
import type { WorldSave } from "@/game/bases";
import { partsOfSave } from "@/game/works";
import { BUNK_ITEMS, columnsOver, GIVES_BACK, markBefore, migrateBase, migrateWorld, OLD_GOODS, OLD_LOWER, OLD_PRICES, OLD_UPPER, paidBefore, STARTER_RAFT, type OldSave } from "@/game/migrate";
import { backOf, createBlocks, partCost } from "@/game/blocks";
import { spentOn, upgradeCost } from "@/game/machines";

/** An old base: a quay (a level-1 Port) at hex 0,0 and the decks given, with what stood on them. */
const old = (over: Partial<OldSave> = {}): OldSave => ({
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
});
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
		// The purse is left as it was, read by nothing: what the base gave back in credits is let go, and only things come back.
		expect((after.shared as unknown as Record<string, unknown>)?.credits).toBe(100);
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

	/** A world of the given bases, as saved before the free builder, with no body unless one is given. */
	const worldOf = (bases: { save: OldSave | null }[], over: Partial<WorldSave> = {}) => ({
		v: 12,
		map: "lagoon",
		place: "lagoon",
		mode: "medium",
		compact: false,
		shared: null,
		active: 0,
		bases: bases.map((b, n) => ({ site: n, name: `Base ${n}`, at: old().site, summary: null, ...b })),
		lanes: [],
		...over,
	});

	it("gives a world from before there was a body one, to hold what is given back in things", () => {
		const after = migrateWorld(worldOf([{ save: old({ settlers: 3, ore: 4 }) }]));
		expect(after.body).toMatchObject({ lives: 3, bag: [], name: "" });
		expect(new Map(after.body?.store)).toEqual(
			new Map([
				["wood", 4],
				["kelp", 4],
				["ore", 4],
			]),
		);
		// A world with nothing to give back is left without one.
		expect(migrateWorld(worldOf([{ save: null }])).body).toBeUndefined();
	});

	it("opens on the base most built when the one in play was founded and never played, and keeps the one in play otherwise", () => {
		const small = old();
		const big = old({ kit: [[0, 5, 0, "lamp", 0, 0, 0, 0, 0]] });
		expect(migrateWorld(worldOf([{ save: small }, { save: big }, { save: null }], { active: 2 })).active).toBe(1);
		expect(migrateWorld(worldOf([{ save: small }, { save: null }], { active: 1 })).active).toBe(0);
		expect(migrateWorld(worldOf([{ save: small }, { save: big }], { active: 0 })).active).toBe(0);
		expect(migrateWorld(worldOf([{ save: null }, { save: small }], { active: 7 })).active).toBe(1);
	});

	it("lets the town's money, tiers and studies go from each base, and keeps what the player built and found", () => {
		const { save } = migrateBase(old({ credits: 500, lent: 2, unrest: [0.1, 2], tier: 3, rank: 2, research: { done: ["tugs"], doing: null }, guide: ["gull"], relics: ["lantern"], renown: 40, built: ["house"] }));
		for (const gone of ["credits", "lent", "tax", "fishTax", "mineTax", "unrest", "tier", "rank", "research"] as const) expect((save as OldSave)[gone], gone).toBeUndefined();
		expect(save).toMatchObject({ guide: ["gull"], relics: ["lantern"], renown: 40, built: ["house"], day: 1 });
	});
});

describe("what was built before the town's money was cut", () => {
	it("gives back only what it was paid in things: a Mk III wave generator its scrap, not ore and pearls", () => {
		const now = partCost("wave");
		// Today it costs ore and a pearl, and its marks ore: given back whole, that was never paid.
		expect(backOf(spentOn("wave", 3, now)).items.map(([id]) => id)).toEqual(expect.arrayContaining(["ore", "pearl"]));
		// Then it was 10 scrap and credits, and each mark the same scrap again times its step: 10 + 15 + 30.
		expect(paidBefore("wave", 0, 3, 3, now)).toEqual({ items: [["scrap", 55]] });
		// A float of foam was all credits: it gives back nothing.
		expect(paidBefore("float", 0, 1, 1, partCost("float", 0))).toEqual({ items: [] });
		// A part that costs the same now as then gives back as it would.
		expect(paidBefore("floor", 0, 1, 1, partCost("floor", 0))).toEqual(partCost("floor", 0));
	});

	it("pays a mark raised since at today's price, on top of what was paid before", () => {
		const now = partCost("wave");
		// Mk II then: 10 scrap and 15 for the mark. Raised to Mk III since: that mark at today's price.
		expect(paidBefore("wave", 0, 2, 2, now)).toEqual({ items: [["scrap", 25]] });
		const since = upgradeCost("wave", 2, now)!.items;
		expect(since.length).toBeGreaterThan(0);
		expect(paidBefore("wave", 0, 2, 3, now)).toEqual({ items: [["scrap", 25 + (since.find(([id]) => id === "scrap")?.[1] ?? 0)], ...since.filter(([id]) => id !== "scrap")] });
	});

	it("is marked as it is read, at the mark it has, and keeps the mark through a save", () => {
		const world = {
			v: 13,
			bases: [
				{
					site: 0,
					name: "Home",
					at: { x: 0, z: 0 },
					summary: null,
					save: {
						credits: 40,
						kit: {
							v: 2,
							s: [
								[
									0,
									0,
									0,
									0,
									[
										[0, 0, 0, "floor"],
										[1, 0, 0, "wave", 0, 0, 0, 0, 0, 3],
									],
								],
							],
						},
					},
				},
			],
		} as unknown as WorldSave;
		const kit = (markBefore(world).bases[0]!.save as unknown as { kit: { s: [number, number, number, number, unknown[][]][] } }).kit.s[0]![4];
		expect(kit.map((row) => [row[3], row[9], row[10]])).toEqual([
			["floor", 1, 1],
			["wave", 3, 3],
		]);
		const blocks = createBlocks(kit as never);
		expect(blocks.all().map((one) => [one.id, one.tier, one.before])).toEqual([
			["floor", 1, 1],
			["wave", 3, 3],
		]);
		expect(
			createBlocks(blocks.save())
				.all()
				.map((one) => one.before),
		).toEqual([1, 3]);
		// A base saved since the cut is left as it is, and anything built since is not marked.
		expect(markBefore({ ...world, bases: [{ ...world.bases[0]!, save: { kit: [[0, 0, 0, "floor"]] } as never }] }).bases[0]!.save).toEqual({ kit: [[0, 0, 0, "floor"]] });
		blocks.put(2, 0, 0, "floor");
		expect(blocks.all().find((one) => one.at[0] === 2)?.before).toBeUndefined();
	});
});
