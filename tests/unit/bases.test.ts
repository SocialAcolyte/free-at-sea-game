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

/** What a town saved when there were two ways to play, a government and laws: no save has these now, and old ones still do. */
const LEGACY = { won: false, government: "republic", laws: [] };

/** One town as it was saved before there were bases (save 10): only what the migration reads is filled in. */
const oldTown = (extra: Partial<Save> = {}): Save => ({
	...LEGACY,
	map: "high-seas",
	place: "islands",
	mode: "medium",
	compact: false,
	credits: 512,
	day: 9,
	cycle: 0.4,
	tax: 10,
	fishTax: 10,
	mineTax: 10,
	site: SITE,
	play: "mayor",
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
	shared: { credits: 100, day: 3, cycle: 0.2, tier: 1, renown: 40, shipped: 0, story: { seen: [], choices: {} } },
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
		// The purse, the calendar and the story come over, with the old rank and way to play for the game to read once; who governed and whether it was won do not.
		expect(got?.shared).toEqual({ credits: 512, day: 9, cycle: 0.4, rank: 2, shipped: 77, story: { seen: ["founding"], choices: { pledge: "clean" } }, play: "mayor" });
		expect(got?.shared).not.toHaveProperty("won");
		expect(got?.shared).not.toHaveProperty("government");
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

describe("keeping a save safe", () => {
	const KEPT = { backup: "free-at-sea:bak:12", broken: "free-at-sea:broken:12" };

	it("says whether the save went", async () => {
		const { storeWorld } = await load();
		expect(storeWorld(world())).toBe(true);
		vi.spyOn(localStorage, "setItem").mockImplementation(() => {
			throw new DOMException("full", "QuotaExceededError");
		});
		expect(storeWorld(world())).toBe(false);
	});

	it("puts the save by before a visit's first write, and only then", async () => {
		const first = await load();
		first.storeWorld(world({ shared: { ...world().shared!, day: 3 } }));
		expect(localStorage.getItem(KEPT.backup)).toBeNull();
		// The next visit: what the last one left is put by before it is written over.
		const next = await load();
		next.storeWorld(world({ shared: { ...world().shared!, day: 4 } }));
		next.storeWorld(world({ shared: { ...world().shared!, day: 5 } }));
		expect((JSON.parse(localStorage.getItem(KEPT.backup)!) as WorldSave).shared?.day).toBe(3);
		expect(next.loadWorld()?.shared?.day).toBe(5);
	});

	it("puts a save that cannot be read by as it was found, and offers the one from before", async () => {
		const first = await load();
		first.storeWorld(world({ shared: { ...world().shared!, day: 3 } }));
		const next = await load();
		next.storeWorld(world({ shared: { ...world().shared!, day: 4 } }));
		// Cut short as it was written.
		const cut = localStorage.getItem(KEY.now)!.slice(0, 80);
		localStorage.setItem(KEY.now, cut);
		const { loadWorld, loadBackup, saveBroken, clearWorld, exportWorld } = await load();
		expect(loadWorld()).toBeNull();
		expect(saveBroken()).toBe(true);
		expect(localStorage.getItem(KEPT.broken)).toBe(cut);
		expect(loadBackup()?.shared?.day).toBe(3);
		// A new game after it does not take the broken one with it.
		clearWorld();
		expect(localStorage.getItem(KEPT.broken)).toBe(cut);
		expect(exportWorld()).toBe(cut);
	});

	it("puts by a world with no town in it too, and never as the backup", async () => {
		const first = await load();
		first.storeWorld(world());
		const empty = JSON.stringify({ ...world(), bases: [] });
		localStorage.setItem(KEY.now, empty);
		const next = await load();
		expect(next.loadWorld()).toBeNull();
		expect(localStorage.getItem(KEPT.broken)).toBe(empty);
		next.storeWorld(world());
		expect(localStorage.getItem(KEPT.backup)).toBeNull();
	});

	it("offers no backup while the save itself reads", async () => {
		const first = await load();
		first.storeWorld(world());
		const next = await load();
		next.storeWorld(world());
		const { loadWorld, loadBackup, saveBroken } = await load();
		expect(loadWorld()).not.toBeNull();
		expect(saveBroken()).toBe(false);
		expect(loadBackup()).toBeNull();
	});

	it("still saves when there is no room for the copy", async () => {
		const first = await load();
		first.storeWorld(world());
		const { storeWorld, loadWorld } = await load();
		const set = localStorage.setItem.bind(localStorage);
		vi.spyOn(localStorage, "setItem").mockImplementation((key, value) => {
			if (key === KEPT.backup) throw new DOMException("full", "QuotaExceededError");
			set(key, value);
		});
		expect(storeWorld(world({ shared: { ...world().shared!, day: 9 } }))).toBe(true);
		expect(loadWorld()?.shared?.day).toBe(9);
	});

	it("does not write from a second tab on the same world", async () => {
		const { storeWorld, claimSave, saveElsewhere, importWorld } = await load();
		storeWorld(world({ shared: { ...world().shared!, day: 3 } }));
		// Another tab holds it: the lock is not to be had.
		const asked: unknown[] = [];
		const taken = { request: (name: string, options: LockOptions, fn: (lock: Lock | null) => unknown) => (asked.push([name, options]), Promise.resolve(fn(null))) };
		expect(await claimSave(taken as never)).toBe(false);
		expect(asked).toEqual([[KEY.now, { ifAvailable: true }]]);
		expect(saveElsewhere()).toBe(true);
		expect(storeWorld(world({ shared: { ...world().shared!, day: 8 } }))).toBe(false);
		expect(importWorld(JSON.stringify(world()))).toBe(false);
		expect((JSON.parse(localStorage.getItem(KEY.now)!) as WorldSave).shared?.day).toBe(3);
	});

	it("holds the world for the tab that has it, and carries on where there are no locks", async () => {
		const { claimSave, storeWorld, saveElsewhere } = await load();
		let held: unknown = null;
		const free = { request: (_name: string, _options: LockOptions, fn: (lock: Lock | null) => unknown) => Promise.resolve((held = fn({ name: "x", mode: "exclusive" }))) };
		expect(await claimSave(free as never)).toBe(true);
		expect(held).toBeInstanceOf(Promise);
		expect(saveElsewhere()).toBe(false);
		expect(storeWorld(world())).toBe(true);
		expect(await (await load()).claimSave(undefined)).toBe(true);
	});

	it("takes a save in from a file, putting the one here by first", async () => {
		const { storeWorld, exportWorld } = await load();
		storeWorld(world({ shared: { ...world().shared!, day: 3 } }));
		const file = exportWorld()!;
		const next = await load();
		next.storeWorld(world({ shared: { ...world().shared!, day: 30 } }));
		expect(next.isSave("{")).toBe(false);
		expect(next.isSave(JSON.stringify({ v: 12, bases: [] }))).toBe(false);
		expect(next.importWorld("not a save")).toBe(false);
		expect(next.loadWorld()?.shared?.day).toBe(30);
		expect(next.importWorld(file)).toBe(true);
		expect(next.loadWorld()?.shared?.day).toBe(3);
		expect((JSON.parse(localStorage.getItem(KEPT.backup)!) as WorldSave).shared?.day).toBe(30);
	});

	it("erases everything when the player asks for it", async () => {
		const first = await load();
		first.storeWorld(world());
		const { storeWorld, eraseWorld } = await load();
		storeWorld(world());
		localStorage.setItem(KEPT.broken, "x");
		eraseWorld();
		expect([KEY.now, KEPT.backup, KEPT.broken].map((key) => localStorage.getItem(key))).toEqual([null, null, null]);
	});

	it("does not list the copies as worlds", async () => {
		const first = await load();
		first.storeWorld(world());
		const next = await load();
		next.storeWorld(world());
		localStorage.setItem(KEPT.broken, "x");
		const keys = Array.from({ length: localStorage.length }, (_, n) => localStorage.key(n)!);
		expect(keys.filter((key) => key.startsWith("free-at-sea:save:12"))).toEqual([KEY.now]);
	});
});
