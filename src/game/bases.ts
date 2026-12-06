/**
 * The world: every base founded on the surveyed sites, the shipping lanes between them, and what they hold in common.
 * One base is played at a time; the rest are kept as their saves and a summary of what each last made and needed.
 */
import type { Save } from "./game";
import type { BodySave } from "./survive";
import { pips, type Site } from "./world";

const QUERY = new URLSearchParams(location.search);
/** `?slot=name` keeps a separate save, for testing beside a real game. */
const SAVE_KEY = `free-at-sea:save:12${QUERY.get("slot") ?? ""}`;
/** The save before swimming: the same world, without a body, a bag or anything gathered. Read once if there is no newer. */
const LAST_SAVE_KEY = `free-at-sea:save:11${QUERY.get("slot") ?? ""}`;
/** The save before bases: one town. Read once if there is no newer, and carried over as a world with one base. */
const OLD_SAVE_KEY = `free-at-sea:save:10${QUERY.get("slot") ?? ""}`;

/** What every base has in common: the purse, the calendar, the story and how the game is played. */
export interface Shared {
	credits: number;
	day: number;
	cycle: number;
	won: boolean;
	rank: number;
	/** Goods shipped through every base's ports since the founding. */
	shipped: number;
	story: { seen: string[]; choices: Record<string, string> };
	play: string;
	government: string;
	/** A Survival carried on as a town: who founded it. */
	founder?: string;
}

/** A base as it was last measured while it was played: what it makes and needs each shift. */
export interface Summary {
	residents: number;
	jobs: number;
	platforms: number;
	/** Power and food made and wanted each shift, without anything a lane brought. */
	power: { made: number; used: number };
	food: { made: number; eaten: number };
	/** Ore dug and goods made a shift, goods and ore its ports shipped, what they could still ship, and what its store holds of each. */
	oreMade: number;
	oreUsed: number;
	goodsMade: number;
	/** Goods its factories could make with ore enough. */
	goodsCould: number;
	shipGoods: number;
	shipOre: number;
	shipSpare: number;
	store: number;
	/** Whether it has a factory to use ore, and a port or dock for a lane. */
	factory: boolean;
	harbour: boolean;
	/** Credits a shift at its own taxes, and the shares of its food and power it had then. */
	income: number;
	fed: number;
	powered: number;
	mood: string;
	/** Where its middle is on the world's water now, and how far its decks reach from it. */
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
	v: 12;
	map: string;
	place: string;
	mode: string;
	compact: boolean;
	shared: Shared | null;
	active: number;
	bases: BaseRecord[];
	lanes: [number, number][];
	/** Which survey its sites are numbered by (`surveySites`): left out for a world from before sites were chosen to differ. */
	survey?: number;
	/** The colonist's own body and bag: lives, breath, hunger, what they carry and what they have done. */
	body?: BodySave;
	/** What has been gathered from the world and is not back yet: each find and the clock time it returns. */
	harvest?: [number, number][];
	/** Where a new world's first driftwood was laid, by the home quay's ladder: empty for a world begun before there was any. */
	flotsam?: [number, number][];
	/** The stilt villages out on the water (villages.ts): those found, and the caches taken from them. */
	villages?: { seen: string[]; taken: string[] };
	/** Rubbish taken out of the sea (trash.ts): the pieces gone for good, and what they weighed in all, in kilograms. */
	trash?: { taken: string[]; kg: number; pieces: number };
	/** Chests the colonist has put down, and what is in them (chests.ts). */
	chests?: import("./chests").ChestSave[];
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

const sound = (world: WorldSave | null): world is WorldSave => !!world && Array.isArray(world.bases) && world.bases.length > 0 && world.bases.some((base) => base.save && Array.isArray(base.save.berths) && base.save.berths.length > 0);

/** The saved world; or the one town saved before there were bases, as a world of one. */
export const loadWorld = (): WorldSave | null => {
	try {
		const world = (JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") ?? JSON.parse(localStorage.getItem(LAST_SAVE_KEY) ?? "null")) as WorldSave | null;
		if (sound(world)) {
			world.v = 12;
			world.active = Math.min(world.bases.length - 1, Math.max(0, world.active ?? 0));
			world.lanes ??= [];
			return world;
		}
		const town = JSON.parse(localStorage.getItem(OLD_SAVE_KEY) ?? "null") as Save | null;
		if (!town || !Array.isArray(town.berths) || town.berths.length === 0 || !Array.isArray(town.homes)) return null;
		return {
			v: 12,
			map: town.map,
			place: town.place,
			mode: town.mode,
			compact: town.compact,
			shared: {
				credits: town.credits,
				day: town.day,
				cycle: town.cycle,
				won: town.won,
				rank: town.rank ?? 0,
				shipped: town.shipped ?? 0,
				story: town.story ?? { seen: [], choices: {} },
				play: town.play,
				government: town.government,
			},
			active: 0,
			bases: [{ site: -1, name: "Home", at: town.site, save: town, summary: null }],
			lanes: [],
		};
	} catch {
		return null;
	}
};

export const newWorld = (map: string, place: string, mode: string, compact: boolean, site: Site, index: number, survey = 2): WorldSave => ({
	v: 12,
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

export const storeWorld = (world: WorldSave) => {
	try {
		localStorage.setItem(SAVE_KEY, JSON.stringify(world));
	} catch {}
};

export const clearWorld = () => {
	try {
		localStorage.removeItem(SAVE_KEY);
		localStorage.removeItem(LAST_SAVE_KEY);
		localStorage.removeItem(OLD_SAVE_KEY);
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
