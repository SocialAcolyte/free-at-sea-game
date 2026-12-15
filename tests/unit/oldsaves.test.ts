/**
 * Saves from before each change to what a save holds, read as a player's browser would have them: each must load
 * without throwing, keep everything the player owned, open on a base that has been played, and come back as it was
 * written once it is saved again. The fixtures stand for, oldest first:
 *
 * - a town from before there were bases (key `save:10`): hex decks, the purse, taxes, a rank, the Mayor's play;
 * - a world from before swimming (`save:11`): no body, two bases (one founded and never played, and in play), a lane;
 * - a world from before the free builder (v12): hex decks at two bases, tiers, the purse, a lane, a body and its kit;
 * - a world as it was deployed before the town economy was cut (v13 at dd83dfb): credits, tiers, research, lanes and
 *   two bases built with the kit (outposts were drawn from them), with no dig, caves or plantings;
 * - a world from earlier on the day the economy was cut: caves saved as a bare list of chunks, the dig, no plantings;
 * - a world as it is saved now: caves with their mouths (`{ c, m }`), plantings and seeds, the gem;
 * - a world whose kit is still one plain list of parts, from before structures.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorldSave } from "@/game/bases";
import { barFrom, barSave, type BlockSave } from "@/game/blocks";
import { createCaves } from "@/game/caves";
import { createDigField } from "@/game/dig";
import { createFleet } from "@/game/drones";
import type { Save } from "@/game/game";
import { plantingRestore, plantingSave } from "@/game/landbuild";
import { createLiving, migrateKit } from "@/game/living";
import { BUNK_ITEMS, markBefore, type OldSave } from "@/game/migrate";
import { createPurpose } from "@/game/purpose";
import type { ItemId } from "@/game/saga";
import { createTodo } from "@/game/todo";
import { createWorks, partsOfSave } from "@/game/works";
import type { Site } from "@/game/world";

const KEY = { now: "free-at-sea:save:12", last: "free-at-sea:save:11", old: "free-at-sea:save:10" };

/** `bases.ts` keeps what it has read this visit: each load is a fresh visit. */
const load = async () => {
	vi.resetModules();
	Object.defineProperty(globalThis, "location", { value: { search: "" }, configurable: true, writable: true });
	return import("@/game/bases");
};
afterEach(() => localStorage.clear());

const SITE: Site = { x: 20, z: -30, fish: 1.1, ore: 0.9, soil: 1, calm: 1 };
const FAR: Site = { ...SITE, x: 140, z: 60 };
type Row = BlockSave[number];
const row = (x: number, y: number, z: number, id: string, turn = 0, tier?: number): Row => (tier ? [x, y, z, id, turn, 0, 0, 0, 0, tier] : [x, y, z, id, turn, 0, 0, 0, 0]);
/** A part as it is read from a save made before the town's money was cut: marked with the mark it had then (migrate.ts `markBefore`). */
const paidThen = (one: Row): Row => [...one.slice(0, 9), one[9] ?? 1, one[9] ?? 1] as unknown as Row;
/** A small raft by the kit's grid at the site: four pontoons decked over, a rail, a panel at Mk III, a lamp, a wall. */
const raft = (x0: number, z0: number): Row[] => [
	row(x0, -2, z0, "float"),
	row(x0 + 1, -2, z0, "float"),
	row(x0, -2, z0 + 1, "float"),
	row(x0 + 1, -2, z0 + 1, "float"),
	row(x0, -1, z0, "floor"),
	row(x0 + 1, -1, z0, "floor"),
	row(x0, -1, z0 + 1, "floor"),
	row(x0 + 1, -1, z0 + 1, "floor"),
	row(x0, -1, z0 + 1, "rail"),
	row(x0 + 1, -1, z0, "solar", 0, 3),
	row(x0, -1, z0, "lamp"),
	row(x0 + 1, -1, z0 + 1, "wall", 1),
];
const [GX, GZ] = [Math.floor(SITE.x / 0.125), Math.floor(SITE.z / 0.125)];

/** What a body held, as every save since swimming kept it. */
const BODY = {
	lives: 4,
	breath: 30,
	hunger: 61.5,
	bag: [
		["scrap", 3],
		["fish", 2],
	],
	store: [
		["wood", 12],
		["ore", 7],
		["pearl", 3],
		["stone", 9],
	],
	friends: 2,
	nights: 11,
	harvested: 140,
	escaped: 1,
	taught: true,
	name: "Mara Voe",
	kit: { tech: ["wind", "bed", "battery", "knife", "net"], left: [["torch", 40]], worn: [], held: "net", skills: [120, 40, 300] },
	chart: "abc",
	todo: {
		counts: [["take", 40]],
		standing: [
			["fish", 2],
			["second", 0],
			["trip", 0],
		],
		done: ["take", "tool", "eat"],
	},
	fuel: { vessel: "tug", tanks: { tug: [0, 80, 0] }, store: [0, 120], cans: [0, 1], given: ["skiff", "tug"] },
} as const;
const body = () => JSON.parse(JSON.stringify(BODY)) as NonNullable<WorldSave["body"]>;

/** A town as it was saved before the free builder: hex decks, the town's money and laws, its kit one plain list. */
const hexTown = (over: Partial<OldSave> = {}): OldSave =>
	({
		map: "tropics",
		place: "islands",
		mode: "medium",
		compact: false,
		credits: 640,
		lent: 3,
		day: 12,
		cycle: 0.3,
		tax: 10,
		fishTax: 12,
		mineTax: 8,
		unrest: [0.2, 1],
		site: SITE,
		play: "mayor",
		government: "social",
		laws: ["rest"],
		rank: 2,
		berths: [
			[0, 0, 0, 0],
			[1, 1, 0, 0],
		],
		uses: [
			[0, "port"],
			[1, "house"],
		],
		levels: [[1, 2]],
		crops: [],
		homes: [[1, 0.7, 0]],
		owners: [],
		tugs: 2,
		seabed: [
			["anchor", 20, -30, 1],
			["rig", 25, -28, 0],
		],
		oil: [0, 40],
		settlers: 3,
		ore: 5.5,
		goods: 2,
		shipped: 9,
		kit: [row(GX + 5, 0, GZ + 5, "lamp")],
		story: { seen: ["founding"], choices: { pledge: "clean" } },
		guide: ["gull", "turtle"],
		relics: ["lantern"],
		renown: 15,
		...over,
	}) as OldSave;

/** A base as it was saved before the economy was cut: the free builder's kit, with the town's money, tier and studies still written. */
const kitTown = (over: Record<string, unknown> = {}): Save =>
	({
		map: "tropics",
		place: "islands",
		mode: "medium",
		compact: false,
		credits: 2500,
		day: 41,
		cycle: 0.6,
		tax: 10,
		fishTax: 10,
		mineTax: 10,
		site: SITE,
		mood: [0.62, 0],
		seabed: [
			["anchor", 21, -31, -2],
			["rig", 25, -28, -1],
		],
		drift: [3.5, -2.25],
		anchorsUp: false,
		kit: {
			v: 2,
			s: [
				[0, 0, 0, 0, raft(GX, GZ)],
				[2, 24.5, -12, 0.785398, [row(0, -2, 0, "float"), row(0, -1, 0, "floor"), row(0, -1, 0, "bench")]],
			],
		},
		bar: [["floor", 0, 0], ["wall", 1, 2], null, ["lamp", 0, 0], null],
		rovs: { owned: 2, charge: [1, 0.5], jobs: [], wrecks: [], quiet: 30 },
		guide: ["gull", "turtle", "manta"],
		renown: 210,
		relics: ["lantern", "feat:dutchman"],
		settlers: 2,
		tier: 3,
		built: ["floor", "solar", "lamp"],
		marks: [1, 4],
		unrest: [0, 0],
		oil: [0, 35],
		larder: 4.5,
		hoppers: [["0:3,-1,2", 6]],
		story: { seen: ["founding", "storm"], choices: { pledge: "clean" } },
		fires: [],
		crates: [1, 3],
		research: { done: ["tugs", "market"], doing: ["clerks", 22] },
		lent: 0,
		due: { shift: 4.5, disaster: 300 },
		me: [22.5, -29.25, 1, 0.8],
		...over,
	}) as unknown as Save;

/** A dug chunk (16 × 16 points, millimetres down) and a carved one (16³ points, run-length coded). */
const DUG: [number, number, number[]][] = [[1, -2, Array.from({ length: 256 }, (_, n) => (n % 7 === 0 ? -1200 : n % 5 === 0 ? -350 : 0))]];
const CARVED: [number, number, number, number[]][] = [[0, -1, 0, [127, 2000, -40, 96, 127, 2000]]];
const PLANTED = {
	plants: [
		["palm", 12.5, -3.25, 4.5],
		["seagrass", 30, 8.125, 6],
	] as [string, number, number, number][],
	seeds: { palm: 2, seagrass: 1 },
};

/** The world's own fields that every save since the body has kept beside the bases. */
const AROUND = {
	origin: [140, -70] as [number, number],
	seas: ["blue", "kelp"],
	hoards: ["kelp:altar"],
	harvest: [[5, 300]] as [number, number][],
	flotsam: [[1, 2]] as [number, number][],
	villages: { seen: ["v1"], taken: ["v1:cache"] },
	quests: { missions: [["m1", 0]] },
	trash: { taken: ["t1"], kg: 3.5, pieces: 1 },
	chests: [{ id: 1, at: [21, -0.5, -29], yaw: 0, items: [["ore", 5]] }],
	survey: 2,
};

// ── The fixtures ────────────────────────────────────────────────────────────────────────────────────────────────────

const townBeforeBases = () => hexTown();

const worldBeforeSwimming = () => ({
	map: "tropics",
	place: "islands",
	mode: "medium",
	compact: false,
	shared: { credits: 900, day: 20, cycle: 0.1, rank: 3, shipped: 30, story: { seen: ["founding"], choices: {} }, play: "colonist" },
	// In play: the second base, founded and never played.
	active: 1,
	bases: [
		{ site: 2, name: "Home", at: SITE, save: hexTown({ settlers: 4 }), summary: { residents: 4, jobs: 2, platforms: 2, builds: 2 } },
		{ site: 4, name: "Second", at: FAR, save: null, summary: null },
	],
	lanes: [[0, 1]],
});

const worldBeforeTheFreeBuilder = () => ({
	v: 12,
	map: "tropics",
	place: "islands",
	mode: "medium",
	compact: false,
	shared: { credits: 1000, day: 30, cycle: 0.5, tier: 2, renown: 120, shipped: 40, story: { seen: ["founding"], choices: {} } },
	active: 0,
	bases: [
		{ site: 2, name: "Home", at: SITE, save: hexTown({ tier: 2, rank: undefined, settlers: 5, orders: [[2, 0, "flotation", 30, [["wood", 2]]]], research: { done: ["tugs"], doing: null } }), summary: { residents: 5 } },
		{ site: 4, name: "Reef", at: FAR, save: hexTown({ site: FAR, tier: 1, settlers: 1, kit: [], berths: [[0, 0, 0, 0]], uses: [[0, "port"]] }), summary: { residents: 1 } },
	],
	lanes: [[0, 1]],
	body: body(),
	...AROUND,
});

/** The free builder as deployed before the cut: two bases built with the kit, the second in play, a lane between. */
const worldBeforeTheCut = () => ({
	v: 13,
	map: "tropics",
	place: "islands",
	mode: "medium",
	compact: false,
	shared: { credits: 2500, day: 41, cycle: 0.6, tier: 3, renown: 210, shipped: 0, story: { seen: ["founding", "storm"], choices: { pledge: "clean" } } },
	active: 1,
	bases: [
		{
			site: 2,
			name: "Home",
			at: SITE,
			save: kitTown(),
			summary: { residents: 2, jobs: 1, cells: 20, machines: 3, power: { made: 2, used: 1 }, food: { made: 1, eaten: 1 }, harbour: true, income: 12, fed: 1, powered: 1, mood: "fine", x: 23.5, z: -32.25, radius: 3, anchored: true },
		},
		{ site: 4, name: "Kelp farm", at: FAR, save: kitTown({ site: FAR, settlers: 0, kit: { v: 2, s: [[0, 0, 0, 0, raft(Math.floor(FAR.x / 0.125), Math.floor(FAR.z / 0.125))]] }, drift: [0, 0], me: undefined }), summary: null },
	],
	lanes: [[0, 1]],
	body: body(),
	cargo: null,
	...AROUND,
});

/** Earlier on the day of the cut: the dig and caves were in, the caves saved as a bare list of chunks; nothing planted. */
const worldWithBareCaves = () => {
	const world = worldBeforeTheCut();
	world.shared = { day: 42, cycle: 0.2, renown: 230, shipped: 0, story: { seen: ["founding"], choices: {} } } as never;
	world.bases = [{ ...world.bases[0]!, save: kitTown({ credits: undefined, tier: undefined, research: undefined, dig: DUG, caves: CARVED, charge: 0.75 }) }];
	world.active = 0;
	world.lanes = [];
	return world;
};

/** As a world is saved now: caves with their mouths, plantings and seeds, a gem in the store and the bag. */
const worldAsNow = () => {
	const world = worldWithBareCaves();
	world.bases = [
		{
			...world.bases[0]!,
			save: kitTown({
				credits: undefined,
				tier: undefined,
				research: undefined,
				lent: undefined,
				unrest: undefined,
				tax: undefined,
				fishTax: undefined,
				mineTax: undefined,
				marks: [0, 2],
				dig: DUG,
				caves: { c: CARVED, m: [[1.25, -0.5, 2, 0.3]] },
				plantings: PLANTED,
			}),
		},
	];
	world.body = { ...body(), store: [...body().store, ["gem", 2]], bag: [...body().bag, ["gem", 1]], purpose: { at: 1, from: {}, best: {}, met: ["first"], closed: [], card: null, ending: null } } as never;
	return world;
};

/** A world whose base's kit is still one plain list, from before there were structures. */
const worldWithPlainKit = () => {
	const world = worldAsNow();
	world.bases = [{ ...world.bases[0]!, save: { ...world.bases[0]!.save, kit: raft(GX, GZ) } }];
	return world;
};

// ── What every one of them must do ──────────────────────────────────────────────────────────────────────────────────

/** A part as the builder keeps it: where, what, which way, and its mark. */
const partKey = (r: readonly unknown[]) => `${String(r[0])},${String(r[1])},${String(r[2])},${String(r[3])},${Number(r[4] ?? 0)},${Number(r[9] ?? 1)}`;
const sorted = (rows: readonly (readonly unknown[])[]) => rows.map(partKey).sort();
const counted = (rows: readonly (readonly [string, number])[] | undefined) => {
	const out = new Map<string, number>();
	for (const [id, n] of rows ?? []) out.set(id, (out.get(id) ?? 0) + n);
	return out;
};
/** Whether `got` holds at least as much of each thing as `had`. */
const holdsAll = (got: Map<string, number>, had: Map<string, number>) => [...had].filter(([id, n]) => (got.get(id) ?? 0) < n).map(([id]) => id);

/**
 * The world as the game opens it: every module that reads part of the save is handed its part, and must take it
 * without throwing and give back what it was given (the dig, the caves, the plantings, the kit, the bar, the drones,
 * the body's learning, goals and arc).
 */
const opens = (world: WorldSave) => {
	const base = world.bases[world.active];
	expect(base?.save, "the base in play has been played").toBeTruthy();
	for (const record of world.bases) {
		const save = record.save as (Save & Record<string, unknown>) | null;
		if (!save) continue;
		const parts = partsOfSave(save.kit);
		expect(
			sorted(
				createWorks(save.kit)
					.save()
					.s.flatMap((r) => r[4]),
			),
			`${record.name}: every part of the kit is built`,
		).toEqual(sorted(parts));
		expect(createDigField(save.dig).save(), `${record.name}: the dig`).toEqual(save.dig ?? []);
		const caves = createCaves({ top: () => 0 }, save.caves).save();
		const carved = Array.isArray(save.caves) ? save.caves : ((save.caves as { c?: unknown } | undefined)?.c ?? []);
		expect(caves.c, `${record.name}: the caves`).toEqual(carved);
		if (save.plantings) {
			const sown = plantingRestore(save.plantings);
			expect(plantingSave(sown.plants, sown.seeds), `${record.name}: the plantings`).toEqual(save.plantings);
		}
		if (save.bar) expect(barSave(barFrom(save.bar)).slice(0, save.bar.length), `${record.name}: the bar`).toEqual(save.bar);
		if (save.rovs) expect(createFleet(save.rovs).save().owned, `${record.name}: the drones`).toBe(save.rovs.owned);
	}
	const kept = world.body;
	if (kept?.kit) {
		const living = createLiving({ creative: false, climate: world.map, have: () => 0, draw: () => 0, billText: () => "", news: () => {}, touch: () => {}, saved: kept.kit });
		expect(living.state().tech.sort(), "what was learned").toEqual(migrateKit(kept.kit).tech.sort());
	}
	if (kept?.todo) expect(createTodo(kept.todo, { label: (id) => id }).state().counts).toEqual(kept.todo.counts);
	if (kept?.purpose) expect(createPurpose(kept.purpose).state().met).toEqual(kept.purpose.met);
};

/** Loads a world kept under `key`, checks it opens, saves it and loads it again: it must come back as it was saved. */
const roundTrip = async (key: string, saved: unknown) => {
	localStorage.setItem(key, JSON.stringify(saved));
	const first = (await load()).loadWorld();
	expect(first, "it loads").not.toBeNull();
	expect(first?.v).toBe(13);
	opens(first!);
	const plain = JSON.parse(JSON.stringify(first)) as WorldSave;
	expect((await load()).storeWorld(first!)).toBe(true);
	const again = (await load()).loadWorld();
	expect(again, "and is read back as it was saved").toEqual(plain);
	opens(again!);
	return first!;
};

describe("a save from before each change", () => {
	it("a town from before bases loads: its day, story and finds kept, its decks given back in things to a body that holds them", async () => {
		const world = await roundTrip(KEY.old, townBeforeBases());
		const home = world.bases[0]?.save as OldSave;
		expect(world.shared).toMatchObject({ day: 12, rank: 2, story: { seen: ["founding"] } });
		expect(home).toMatchObject({ settlers: 3, guide: ["gull", "turtle"], relics: ["lantern"], renown: 15 });
		for (const gone of ["credits", "lent", "tax", "fishTax", "mineTax", "unrest", "rank", "play", "berths", "uses", "homes", "tugs"] as const) expect(home[gone], gone).toBeUndefined();
		expect(partsOfSave(home.kit)).toContainEqual(paidThen(row(GX + 5, 0, GZ + 5, "lamp")));
		expect(home.seabed.map((b) => b[0])).toEqual(["anchor", "rig"]);
		// The bunks and the port's ore, which had nowhere to go before there was a body.
		const bunks = Math.ceil(3 / 2);
		expect(counted(world.body?.store as [string, number][])).toEqual(
			new Map([
				["wood", (BUNK_ITEMS[0]?.[1] ?? 0) * bunks],
				["kelp", (BUNK_ITEMS[1]?.[1] ?? 0) * bunks],
				["ore", 5],
			]),
		);
		expect(world.body?.bag).toEqual([]);
	});

	it("a world from before swimming loads on the base that was played, not the one founded and never played", async () => {
		const world = await roundTrip(KEY.last, worldBeforeSwimming());
		expect(world.active).toBe(0);
		expect(world.bases.map((b) => [b.name, b.save === null])).toEqual([
			["Home", false],
			["Second", true],
		]);
		expect(counted(world.body?.store as [string, number][]).get("ore")).toBe(5);
		expect(world.lanes).toEqual([[0, 1]]);
	});

	it("a world from before the free builder keeps the body, its store and its learning, and both bases' kits", async () => {
		const before = worldBeforeTheFreeBuilder();
		const world = await roundTrip(KEY.now, before);
		expect(world.active).toBe(0);
		const store = counted(world.body?.store);
		expect(holdsAll(store, counted(BODY.store as unknown as [string, number][])), "nothing stowed is lost").toEqual([]);
		expect(world.body?.bag).toEqual(body().bag);
		expect(world.body?.kit).toEqual(body().kit);
		// What was on order comes back in kind; the studies were the town's and go.
		expect(store.get("wood")).toBeGreaterThanOrEqual(12 + 2);
		expect((world.bases[0]?.save as OldSave).research).toBeUndefined();
		expect(partsOfSave(world.bases[0]?.save?.kit)).toContainEqual(paidThen(row(GX + 5, 0, GZ + 5, "lamp")));
		expect(partsOfSave(world.bases[1]?.save?.kit).length).toBeGreaterThan(0);
		for (const key of Object.keys(AROUND) as (keyof typeof AROUND)[]) expect(world[key], key).toEqual(AROUND[key]);
	});

	it("a world deployed before the economy was cut loads as it was: the purse and tiers carried, read by nothing, and both bases' kits kept", async () => {
		const before = worldBeforeTheCut();
		const world = await roundTrip(KEY.now, before);
		// Nothing about it is changed as it is read but what is built being marked as paid for partly in credits: the base
		// in play, the other base, the lane, the body.
		expect(world).toEqual(markBefore(JSON.parse(JSON.stringify(before)) as WorldSave));
		expect(partsOfSave(world.bases[0]?.save?.kit).every((one) => one[10] === (one[9] ?? 1))).toBe(true);
		expect(world.active).toBe(1);
		expect(partsOfSave(world.bases[0]?.save?.kit)).toHaveLength(raft(0, 0).length + 3);
	});

	it("a world from earlier on the day of the cut loads its caves from a bare list of chunks, and its dig", async () => {
		const world = await roundTrip(KEY.now, worldWithBareCaves());
		const save = world.bases[0]?.save as Save;
		expect(save.dig).toEqual(DUG);
		expect(save.plantings).toBeUndefined();
		// Saved by the game again, the caves take the new shape with nothing lost.
		expect(createCaves({ top: () => 0 }, save.caves).save()).toEqual({ c: CARVED, m: [] });
		expect(plantingRestore(save.plantings)).toEqual({ plants: [], seeds: new Map() });
	});

	it("a world as it is saved now keeps its caves' mouths, what is planted and the seeds, and the gems", async () => {
		const world = await roundTrip(KEY.now, worldAsNow());
		const save = world.bases[0]?.save as Save;
		expect(createCaves({ top: () => 0 }, save.caves).save()).toEqual({ c: CARVED, m: [[1.25, -0.5, 2, 0.3]] });
		expect(save.plantings).toEqual(PLANTED);
		expect(counted(world.body?.store as [string, number][]).get("gem" satisfies ItemId)).toBe(2);
		expect(counted(world.body?.bag as [string, number][]).get("gem")).toBe(1);
	});

	it("a world whose kit is one plain list builds every part of it into the base's own structure", async () => {
		const world = await roundTrip(KEY.now, worldWithPlainKit());
		const works = createWorks(world.bases[0]?.save?.kit).save();
		expect(works.s.map((r) => r.slice(0, 4))).toEqual([[0, 0, 0, 0]]);
		expect(sorted(works.s[0]?.[4] ?? [])).toEqual(sorted(raft(GX, GZ)));
	});

	it("a world imported from a file, of any age, is carried over the same way", async () => {
		for (const saved of [worldBeforeSwimming(), worldBeforeTheFreeBuilder(), worldBeforeTheCut(), worldWithBareCaves(), worldAsNow()]) {
			const { importWorld } = await load();
			expect(importWorld(JSON.stringify(saved))).toBe(true);
			const kept = JSON.parse(localStorage.getItem(KEY.now)!) as WorldSave;
			expect(kept.v).toBe(13);
			opens(kept);
		}
	});
});
