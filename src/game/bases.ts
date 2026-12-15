/**
 * The world: every base founded on the surveyed sites, the shipping lanes between them, and what they hold in common.
 * One base is played at a time; the rest are kept as their saves and a summary of what each last made and needed.
 */
import type { Save } from "./game";
import { markBefore, migrateWorld, type OldSave } from "./migrate";
import type { BodySave } from "./survive";
import { partsOfSave } from "./works";
import { MODES, pips, type Site } from "./world";

const QUERY = new URLSearchParams(location.search);
/**
 * The world save's version, kept in the save itself (`v`). 13 is the free builder: a base is only what is built with
 * the kit. 12 and before stood on hex decks with builds on them, and are carried over as they are read
 * (`migrateWorld`). The keys stay as they were at 12: the version moved into the save.
 */
export const WORLD_VERSION = 13;
/** `?slot=name` keeps a separate save, for testing beside a real game. */
const SAVE_KEY = `free-at-sea:save:12${QUERY.get("slot") ?? ""}`;
/** The save before swimming: the same world, without a body, a bag or anything gathered. Read once if there is no newer. */
const LAST_SAVE_KEY = `free-at-sea:save:11${QUERY.get("slot") ?? ""}`;
/** The save before bases: one town. Read once if there is no newer, and carried over as a world with one base. */
const OLD_SAVE_KEY = `free-at-sea:save:10${QUERY.get("slot") ?? ""}`;
/** The save as it stood before this visit's first write: what is offered if the save itself cannot be read. Not under the saves' own prefix, so it is not listed as a world. */
const BACKUP_KEY = `free-at-sea:bak:12${QUERY.get("slot") ?? ""}`;
/** A save that could not be read, put by as it was found rather than thrown away. */
const BROKEN_KEY = `free-at-sea:broken:12${QUERY.get("slot") ?? ""}`;

/** What every base has in common: the calendar and the Renown, and what has been found. An older save's purse (`credits`) is read by nothing. */
export interface Shared {
	day: number;
	cycle: number;
	/** The tier the base has climbed to (tiers.ts) and the Renown earned (renown.ts). A save from before tiers has `rank` in their place. */
	tier?: number;
	renown?: number;
	rank?: number;
	/** Goods shipped through every base's ports since the founding. */
	shipped: number;
	story: { seen: string[]; choices: Record<string, string> };
	/** A save from when there were two ways to play says which it was: read once, to carry the world over. */
	play?: string;
}

/** A base as it was last measured while it was played: what it makes and needs each shift. */
export interface Summary {
	/** Who lives there: those with a bunk to sleep in. */
	residents: number;
	jobs: number;
	/** Cells of deck built with the kit, and machines at work (with what stands on the seabed): what the tiers count (tiers.ts). */
	cells: number;
	machines: number;
	/** Power and food made and wanted each shift, without anything a lane brought. */
	power: { made: number; used: number };
	food: { made: number; eaten: number };
	/** Whether it has a mooring cleat for a lane. */
	harbour: boolean;
	/** Credits a shift at its own taxes, and the shares of its food and power it had then. */
	income: number;
	fed: number;
	powered: number;
	mood: string;
	/** Where its middle is on the world's water now, and how far what is built reaches from it. */
	x: number;
	z: number;
	radius: number;
	anchored: boolean;
}

export interface BaseRecord {
	/** Which surveyed site it was founded on; -1 for a town from before the survey was kept. */
	site: number;
	name: string;
	/** Where it was founded and what the water was good for there. */
	at: Site;
	/** Its own town; null until it has been played once. */
	save: Save | null;
	summary: Summary | null;
}

export interface WorldSave {
	/** `WORLD_VERSION` once it has been read; a save from before the free builder says 12 or less. */
	v: number;
	/** The climate its builds and names go by (`MAPS`), and the sea it was begun in (`BIOMES`; a place, in a world from before there were seas). */
	map: string;
	place: string;
	mode: string;
	compact: boolean;
	shared: Shared | null;
	active: number;
	bases: BaseRecord[];
	lanes: [number, number][];
	/** Where the world's own middle lies on the atlas of seas (biomes.ts): left out for a world from before there was one, and worked out when it is opened. */
	origin?: [number, number];
	/** The seed its seas were laid out on (atlas.ts): left out for a world from before there were seeds, which keeps the fixed atlas. */
	seed?: string;
	/** The one sea the whole world is, for a world made of one; left out for a world of every sea. */
	one?: string;
	/** The seas found so far, by id: what the chart shows from under its fog. */
	seas?: string[];
	/** What has been taken from the far seas' own stores (the temple, the altar, a ship's hold), each by its sea and name. */
	hoards?: string[];
	/** What is left in a store begun on but not emptied (more than a bag holds), by its sea and name. */
	hoardsLeft?: Record<string, Record<string, number>>;
	/** Crates aboard for a village, flown there for pay (cargo.ts). */
	cargo?: import("./cargo").Contract | null;
	/** The practice lake: everything free, nothing saved. */
	gym?: boolean;
	/** Which survey its sites are numbered by (`surveySites`): left out for a world from before sites were chosen to differ. */
	survey?: number;
	/** The colonist's own body and bag: lives, breath, hunger, what they carry and what they have done. */
	body?: BodySave;
	/** What has been gathered from the world and is not back yet: each find and the clock time it returns. */
	harvest?: [number, number][];
	/** Where a new world's first driftwood was laid, by the starter raft's ladder: empty for a world begun before there was any. */
	flotsam?: [number, number][];
	/** The stilt villages out on the water (villages.ts): those found, and the caches taken from them. */
	villages?: { seen: string[]; taken: string[] };
	/** The missions and who has been spoken to (villagelife.ts): the same for every base of a world. */
	quests?: unknown;
	/** Rubbish taken out of the sea (trash.ts): the pieces gone for good, and what they weighed in all, in kilograms. */
	trash?: { taken: string[]; kg: number; pieces: number };
	/** Chests the colonist has put down, and what is in them (chests.ts). */
	chests?: import("./chests").ChestSave[];
	/** A code has been used in this world (cheats.ts): it stays marked so, whatever is done after. */
	cheated?: boolean;
	/** The hidden things found in this world, each by its id (eggs.ts): each is found once. */
	eggs?: string[];
}

/** What a site is best for, as a word for the list of bases. */
export const goodFor = (site: Site) => {
	const rated: [string, number][] = [
		["Fishing", pips(site.fish, 0.5, 1.8)],
		["Mining", pips(site.ore, 0.45, 2.1)],
		["Farming", pips(site.soil, 0.65, 1.65)],
	];
	const best = rated.sort((a, b) => b[1] - a[1])[0] as [string, number];
	return best[1] >= 3 ? best[0] : pips(-site.calm, -1.3, -0.6) >= 4 ? "Shelter" : "Open water";
};

/** Whether a base has been played: it has something built with the kit, or (a save from before the free builder) hex decks. */
const played = (save: OldSave | null) => !!save && ((Array.isArray(save.berths) && save.berths.length > 0) || partsOfSave(save.kit).length > 0);
const sound = (world: WorldSave | null): world is WorldSave => !!world && Array.isArray(world.bases) && world.bases.length > 0 && world.bases.some((base) => played(base.save));

/**
 * A world made fit to play: carried over to this version, with a base in play that exists, and its lanes. A world
 * from before the free builder has every base's hex decks turned into the starter raft and the kit, and what stood on
 * them given back at the world's prices (migrate.ts); this is done once, as it is read, and it is saved as this version.
 * What was built before the town's money was cut is marked as paid for partly in credits (`markBefore`).
 */
const whole = (read: WorldSave): WorldSave => {
	const old = !(Number(read.v) >= WORLD_VERSION);
	const world = old ? markBefore(migrateWorld(read, MODES.find((mode) => mode.id === read.mode)?.prices ?? 1), true) : markBefore(read);
	world.v = WORLD_VERSION;
	world.active = Math.min(world.bases.length - 1, Math.max(0, world.active ?? 0));
	world.lanes ??= [];
	return world;
};

/** Whether the save was there and could not be read, this visit. */
let unreadable = false;
/**
 * What is kept under a key, read. Something there that is not a save (cut short, not JSON, a world with no town in
 * it) is copied aside as it was found, so that nothing later written over it is the end of it, and null is given.
 */
const read = (key: string): WorldSave | null => {
	const raw = localStorage.getItem(key);
	if (raw === null) return null;
	let world: WorldSave | null = null;
	try {
		world = JSON.parse(raw) as WorldSave | null;
	} catch {}
	if (sound(world)) return world;
	unreadable = true;
	try {
		localStorage.setItem(BROKEN_KEY, raw);
	} catch {}
	return null;
};
/** True when the save was found and could not be read: a copy of it has been put by, and the one from before may be offered. */
export const saveBroken = () => unreadable;

/** The save as it stood before the last visit's first write, when the save itself could not be read; otherwise null. */
export const loadBackup = (): WorldSave | null => {
	if (!unreadable) return null;
	try {
		const world = JSON.parse(localStorage.getItem(BACKUP_KEY) ?? "null") as WorldSave | null;
		return sound(world) ? whole(world) : null;
	} catch {
		return null;
	}
};

/** The saved world; or the one town saved before there were bases, as a world of one. */
export const loadWorld = (): WorldSave | null => {
	try {
		const world = (read(SAVE_KEY) ?? JSON.parse(localStorage.getItem(LAST_SAVE_KEY) ?? "null")) as WorldSave | null;
		if (sound(world)) return whole(world);
		const town = JSON.parse(localStorage.getItem(OLD_SAVE_KEY) ?? "null") as OldSave | null;
		if (!town || !Array.isArray(town.berths) || town.berths.length === 0 || !Array.isArray(town.homes)) return null;
		return whole({
			v: 10,
			map: town.map,
			place: town.place,
			mode: town.mode,
			compact: town.compact,
			shared: {
				day: town.day,
				cycle: town.cycle,
				rank: town.rank ?? 0,
				shipped: town.shipped ?? 0,
				story: town.story ?? { seen: [], choices: {} },
				play: town.play,
			},
			active: 0,
			bases: [{ site: -1, name: "Home", at: town.site, save: town, summary: null }],
			lanes: [],
		});
	} catch {
		return null;
	}
};

export const newWorld = (map: string, place: string, mode: string, compact: boolean, site: Site, index: number, survey = 2): WorldSave => ({
	v: WORLD_VERSION,
	map,
	place,
	mode,
	compact,
	shared: null,
	active: 0,
	bases: [{ site: index, name: "Home", at: site, save: null, summary: null }],
	lanes: [],
	survey,
});

/** Set when another tab has this world open: only one of them may write it. */
let elsewhere = false;
/** Whether this visit has put the save by yet. */
let backedUp = false;

/**
 * Takes this world for this tab, for as long as the tab lives. Resolves false if another tab already has it: this one
 * then never writes the save, so the two cannot overwrite each other. A browser without locks is taken at its word.
 */
export const claimSave = async (locks: Pick<LockManager, "request"> | undefined = typeof navigator === "undefined" ? undefined : navigator.locks): Promise<boolean> => {
	if (!locks) return true;
	try {
		return await new Promise<boolean>((resolve) => {
			void locks
				.request(SAVE_KEY, { ifAvailable: true }, (lock) => {
					if (!lock) {
						elsewhere = true;
						return resolve(false);
					}
					resolve(true);
					// Held until the tab goes.
					return new Promise<void>(() => {});
				})
				.catch(() => resolve(true));
		});
	} catch {
		return true;
	}
};
/** True when another tab has this world: nothing is saved from this one. */
export const saveElsewhere = () => elsewhere;

/** The save as it stands is put by, once a visit, before anything is written over it. */
const backUp = () => {
	if (backedUp) return;
	backedUp = true;
	const raw = localStorage.getItem(SAVE_KEY);
	if (raw === null) return;
	let world: WorldSave | null = null;
	try {
		world = JSON.parse(raw) as WorldSave | null;
	} catch {}
	// A save that cannot be read is no backup: the one from before it stays.
	if (sound(world)) localStorage.setItem(BACKUP_KEY, raw);
};

/** Saves the world. False if it could not be: the store is full or shut, or another tab has this world. */
export const storeWorld = (world: WorldSave): boolean => {
	// Practice is not kept: it never takes the place of a world that is.
	if (elsewhere || world.gym) return false;
	try {
		const text = JSON.stringify(world);
		try {
			backUp();
		} catch {
			// No room for a second copy: the save itself still goes.
		}
		localStorage.setItem(SAVE_KEY, text);
		return true;
	} catch {
		return false;
	}
};

/** The save as text, for a file: the save itself, or failing that the one that could not be read, as it was found. Null if there is neither. */
export const exportWorld = (): string | null => {
	try {
		const raw = localStorage.getItem(SAVE_KEY);
		let world: WorldSave | null = null;
		try {
			world = JSON.parse(raw ?? "null") as WorldSave | null;
		} catch {}
		return raw !== null && sound(world) ? raw : localStorage.getItem(BROKEN_KEY);
	} catch {
		return null;
	}
};

/** Whether a file's text is a save that could be played. */
export const isSave = (text: string): boolean => {
	try {
		return sound(JSON.parse(text) as WorldSave | null);
	} catch {
		return false;
	}
};

/** A save from a file takes the place of this one, which is put by first. False if the text is not a save, or it could not be written. */
export const importWorld = (text: string): boolean => {
	if (elsewhere) return false;
	try {
		const world = JSON.parse(text) as WorldSave | null;
		if (!sound(world)) return false;
		backedUp = false;
		try {
			backUp();
		} catch {}
		localStorage.setItem(SAVE_KEY, JSON.stringify(whole(world)));
		return true;
	} catch {
		return false;
	}
};

/** A new world is to be made: the old save goes. One that could not be read has already been put by, and stays so. */
export const clearWorld = () => {
	try {
		localStorage.removeItem(SAVE_KEY);
		localStorage.removeItem(LAST_SAVE_KEY);
		localStorage.removeItem(OLD_SAVE_KEY);
	} catch {}
};

/** The player has asked for everything to go: the save, the copy from before it, and any that could not be read. */
export const eraseWorld = () => {
	clearWorld();
	try {
		localStorage.removeItem(BACKUP_KEY);
		localStorage.removeItem(BROKEN_KEY);
	} catch {}
};

/** What the game is handed of the world: itself among the bases, and the means to keep them. */
export interface WorldHost {
	world: WorldSave;
	/** The surveyed sites, in the survey's order. */
	sites: readonly Site[];
	/** Whether a point of the world is land, or too near it. */
	blocked: (x: number, z: number) => boolean;
}
