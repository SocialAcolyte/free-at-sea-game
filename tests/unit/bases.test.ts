import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorldSave } from "@/game/bases";
import type { Save } from "@/game/game";
import type { Site } from "@/game/world";

const SITE: Site = { x: 20, z: -30, fish: 1.2, ore: 0.9, soil: 1, calm: 1 };
const KEY = { now: "free-at-sea:save:12", last: "free-at-sea:save:11", old: "free-at-sea:save:10" };

/** `bases.ts` reads `?slot=` once, as it loads: each test that wants another slot loads it afresh. */
const load = async (search = "") => {
	vi.resetModules();
	Object.defineProperty(globalThis, "location", { value: { search }, configurable: true, writable: true });
	return import("@/game/bases");
};
afterEach(() => Object.defineProperty(globalThis, "location", { value: { search: "" }, configurable: true, writable: true }));

/** One town as it was saved before there were bases (save 10): only what the migration reads is filled in. */
const oldTown = (extra: Partial<Save> = {}): Save => ({
	map: "high-seas",
	place: "islands",
	mode: "medium",
	compact: false,
	credits: 512,
	day: 9,
	cycle: 0.4,
	won: false,
	tax: 10,
	fishTax: 10,
	mineTax: 10,
	site: SITE,
	play: "mayor",
	government: "republic",
	laws: [],
	berths: [[0, 0, 0, 0]],
	uses: [[0, "house"]],
	crops: [],
	homes: [[0, 0.7, 0]],
	owners: [],
	levels: [],
	tugs: 1,
	seabed: [],
	settlers: 0,
	ore: 3,
	goods: 4,
	shipped: 77,
	rank: 2,
	story: { seen: ["founding"], choices: { pledge: "clean" } },
	...extra,
});

const world = (extra: Partial<WorldSave> = {}): WorldSave => ({
	v: 12,
	map: "lagoon",
	place: "ocean",
	mode: "easy",
	compact: false,
	shared: { credits: 100, day: 3, cycle: 0.2, won: false, rank: 1, shipped: 0, story: { seen: [], choices: {} }, play: "mayor", government: "social" },
	active: 0,
	bases: [{ site: 2, name: "Home", at: SITE, save: oldTown(), summary: null }],
	lanes: [],
	...extra,
});

describe("loading a world", () => {
	it("is nothing when nothing is saved", async () => {
		const { loadWorld } = await load();
		expect(loadWorld()).toBeNull();
	});

	it("reads back what was stored", async () => {
		const { loadWorld, storeWorld } = await load();
		const saved = world({ lanes: [[0, 1]], body: { lives: 2 } as never, harvest: [[5, 300]] });
		storeWorld(saved);
		expect(localStorage.getItem(KEY.now)).not.toBeNull();
		expect(loadWorld()).toEqual(saved);
	});

	it("falls back to the save before swimming, as the same world", async () => {
		const { loadWorld } = await load();
		const before = world();
		localStorage.setItem(KEY.last, JSON.stringify({ ...before, v: 11 }));
		expect(loadWorld()).toEqual(before);
	});

	it("prefers the newest save there is", async () => {
		const { loadWorld } = await load();
		localStorage.setItem(KEY.now, JSON.stringify(world({ map: "north-swell" })));
		localStorage.setItem(KEY.last, JSON.stringify(world({ map: "lagoon" })));
		localStorage.setItem(KEY.old, JSON.stringify(oldTown()));
		expect(loadWorld()?.map).toBe("north-swell");
	});

	it("carries one town from before bases over as a world of one", async () => {
		const { loadWorld } = await load();
		const town = oldTown();
		localStorage.setItem(KEY.old, JSON.stringify(town));
		const got = loadWorld();
		expect(got).toMatchObject({ v: 12, map: "high-seas", place: "islands", mode: "medium", compact: false, active: 0, lanes: [] });
		expect(got?.shared).toEqual({ credits: 512, day: 9, cycle: 0.4, won: false, rank: 2, shipped: 77, story: { seen: ["founding"], choices: { pledge: "clean" } }, play: "mayor", government: "republic" });
		expect(got?.bases).toHaveLength(1);
		expect(got?.bases[0]).toMatchObject({ site: -1, name: "Home", at: SITE, summary: null });
		expect(got?.bases[0]?.save).toEqual(town);
	});

	it("fills in what an old town never had", async () => {
		const { loadWorld } = await load();
		const town = oldTown();
		for (const key of ["rank", "shipped", "story"] as const) delete (town as Partial<Save>)[key];
		localStorage.setItem(KEY.old, JSON.stringify(town));
		expect(loadWorld()?.shared).toMatchObject({ rank: 0, shipped: 0, story: { seen: [], choices: {} } });
	});

	it("mends a world saved without lanes or with its active base out of range", async () => {
		const { loadWorld } = await load();
		const saved = world({ active: 7 }) as Partial<WorldSave>;
		delete saved.lanes;
		localStorage.setItem(KEY.now, JSON.stringify(saved));
		expect(loadWorld()).toMatchObject({ active: 0, lanes: [] });
		localStorage.setItem(KEY.now, JSON.stringify(world({ active: -3 })));
		expect(loadWorld()?.active).toBe(0);
	});

	it("keeps the active base when it is a real one", async () => {
		const { loadWorld } = await load();
		const two = world({ active: 1 });
		two.bases.push({ site: 4, name: "Second", at: SITE, save: null, summary: null });
		localStorage.setItem(KEY.now, JSON.stringify(two));
		expect(loadWorld()?.active).toBe(1);
	});

	it.each([
		["not JSON", "{oops"],
		["a number", "7"],
		["no bases", JSON.stringify({ v: 12, bases: [] })],
		["bases that were never played", JSON.stringify({ v: 12, bases: [{ site: 0, name: "Home", at: SITE, save: null, summary: null }] })],
		["a base with no decks", JSON.stringify({ v: 12, bases: [{ site: 0, name: "Home", at: SITE, save: { berths: [] }, summary: null }] })],
	])("is nothing when what is stored is %s", async (_what, stored) => {
		const { loadWorld } = await load();
		localStorage.setItem(KEY.now, stored);
		expect(loadWorld()).toBeNull();
	});

	it("is nothing when an old town has no decks or no households", async () => {
		const { loadWorld } = await load();
		localStorage.setItem(KEY.old, JSON.stringify(oldTown({ berths: [] })));
		expect(loadWorld()).toBeNull();
		localStorage.setItem(KEY.old, JSON.stringify({ ...oldTown(), homes: undefined }));
		expect(loadWorld()).toBeNull();
	});

	it("falls through a broken new save to an older sound one", async () => {
		const { loadWorld } = await load();
		localStorage.setItem(KEY.now, JSON.stringify({ v: 12, bases: [] }));
		localStorage.setItem(KEY.old, JSON.stringify(oldTown()));
		expect(loadWorld()?.bases[0]?.site).toBe(-1);
	});
});

describe("slots", () => {
	it("keep a save of their own, beside the real one", async () => {
		const plain = await load();
		plain.storeWorld(world({ map: "lagoon" }));
		const slot = await load("?slot=probe");
		expect(slot.loadWorld()).toBeNull();
		slot.storeWorld(world({ map: "north-swell" }));
		expect(localStorage.getItem(`${KEY.now}probe`)).not.toBeNull();
		expect(slot.loadWorld()?.map).toBe("north-swell");
		expect((await load()).loadWorld()?.map).toBe("lagoon");
	});

	it("clear only their own saves, old ones too", async () => {
		const slot = await load("?fast=10&slot=probe");
		for (const key of Object.values(KEY)) {
			localStorage.setItem(key, "{}");
			localStorage.setItem(`${key}probe`, "{}");
		}
		slot.clearWorld();
		for (const key of Object.values(KEY)) {
			expect(localStorage.getItem(`${key}probe`)).toBeNull();
			expect(localStorage.getItem(key)).toBe("{}");
		}
	});
});

describe("a new world", () => {
	it("is one base on the chosen site, not yet played", async () => {
		const { newWorld } = await load();
		expect(newWorld("lagoon", "islands", "hard", true, SITE, 4)).toEqual({
			v: 12,
			map: "lagoon",
			place: "islands",
			mode: "hard",
			compact: true,
			shared: null,
			active: 0,
			bases: [{ site: 4, name: "Home", at: SITE, save: null, summary: null }],
			lanes: [],
			survey: 2,
		});
	});

	it("is not offered to continue until it has been played", async () => {
		const { loadWorld, newWorld, storeWorld } = await load();
		storeWorld(newWorld("lagoon", "islands", "hard", true, SITE, 4));
		expect(loadWorld()).toBeNull();
	});
});

describe("what a site is good for", () => {
	it("is whatever it rates best at, when that is at least middling", async () => {
		const { goodFor } = await load();
		expect(goodFor({ ...SITE, fish: 1.8, ore: 0.45, soil: 0.65 })).toBe("Fishing");
		expect(goodFor({ ...SITE, fish: 0.5, ore: 2.1, soil: 0.65 })).toBe("Mining");
		expect(goodFor({ ...SITE, fish: 0.5, ore: 0.45, soil: 1.65 })).toBe("Farming");
	});

	it("is shelter or open water when it is good for nothing much", async () => {
		const { goodFor } = await load();
		const poor = { ...SITE, fish: 0.5, ore: 0.45, soil: 0.65 };
		expect(goodFor({ ...poor, calm: 0.6 })).toBe("Shelter");
		expect(goodFor({ ...poor, calm: 1.3 })).toBe("Open water");
	});
});
