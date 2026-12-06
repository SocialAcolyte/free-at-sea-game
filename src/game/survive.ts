/**
 * The swimmer's side of the game: the body's limits (lives, breath, hunger), the bag and the store, what Survival
 * charges in materials, and what is kept of a finished run. The items, prices, levels and story are `saga.ts`'s;
 * this file is how the game reads them. Nothing here draws or keeps time.
 */
import type { KitSave } from "./living";
import type { TodoSave } from "./todo";
import { ITEMS, type ItemId, itemIn, levelOf as sagaLevel, materialsFor, MAX_LEVEL, START, statsAt, xpFor } from "./saga";
import type { FuelSave } from "./fuel";

export type { ItemId };
/** Every item, in the order the bag lists them. */
export const ITEM_IDS: readonly ItemId[] = ["wood", "scrap", "stone", "shell", "kelp", "ore", "pearl", "fish", "fruit"];
/** What an item is called in a climate, one or many. */
export const labelOf = (id: ItemId, map: string, n = 1) => (n === 1 ? itemIn(id, map).name : itemIn(id, map).plural);
/** Credits one sells for at a Port or Dock, before the mode's wages; and hunger one takes off when eaten (0: not food). */
export const priceOf = (id: ItemId) => ITEMS[id].value;
export const foodOf = (id: ItemId) => ITEMS[id].eat ?? 0;

/** A colonist who is not levelling carries this much and holds their breath this long; Survival starts lower and earns more (`saga.ts`'s `START` and `UNLOCKS`). */
export const COLONIST = { life: START.life, carry: 24, breath: 30, pace: 1 } as const;
/** What the body can do: a colonist's fixed kit, or a survivor's at their level. */
export const kitFor = (survival: boolean, level: number) => (survival ? statsAt(level) : { ...COLONIST });
/** Breath a second that comes back at the surface, and seconds left when the warning comes. */
export const BREATH_BACK = 6;
export const BREATH_LOW = 7;
/** Hunger runs from 100 (fed) to 0 over one day; hungry, a swimmer is this much slower and breath runs this much faster. */
export const FED = 100;
export const HUNGRY_PACE = 0.7;
export const HUNGRY_BREATH = 1.4;
/** Below this a body is hungry; a Colonist's first day never takes them under it. */
export const HUNGRY = 20;
/** A shark's interest in a swimmer at the surface over open water, each second: at 1 it comes. */
export const SHARK_IDLE = 0.012;
/** What is left of hunger after starving costs a life. */
export const AFTER_STARVING = 50;
/** Metres a second: swimming on the surface, under it, and on a dolphin's fin. */
export const SWIM = 0.6;
export const DIVE = 1.4;
export const TOW = 2.4;
/** How far under the surface a hull reaches: shallower than this, a swimmer cannot pass under a deck. */
export const HULL = 0.42;
/** How near a thing must be to pick it up, and a shoal's middle to net from it. */
export const REACH = 0.8;
export const SHOAL_REACH = 3.8;
/** Seconds between throws of the net into a shoal. */
export const NET_EVERY = 2;
/** The share of each stack in the bag lost with a life, and of credits a rescue costs (up to the most). */
export const LOSS = 0.5;
export const FINE = 0.2;
export const FINE_MOST = 150;
/** Credits Survival begins with. */
export const SURVIVAL_CREDITS = 10;
/** The rise over the run a walker on land can climb, and the drop they will step down. */
export const SLOPE = 1.4;
export const DROP = 1.2;
/** How far under the still water land may lie and still be walked on: deeper, it is swum over. */
export const WADE = -0.07;
/** Where a ladder's foot is, and where its head lets a climber off, from the deck's middle. */
export const LADDER_FOOT = 0.98;
export const LADDER_HEAD = 0.6;
/** How near a swimmer must be to a ladder's foot, a dock's edge or their tug to climb out. */
export const CLIMB_REACH = 0.6;
export const DOCK_REACH = 1.3;
export const TUG_REACH = 1.2;

/** Where the supply barge went down: on the seabed a little way off a quay at `home`, clear of the land. `ground` is how high the land stands at a point, null over water. */
export const wreckNear = (home: { x: number; z: number }, ground: (x: number, z: number) => number | null) => {
	for (let k = 0; k < 24; k++) {
		const [a, r] = [1.1 + k * 0.9, 13 + (k % 4) * 3];
		const [x, z] = [home.x + r * Math.cos(a), home.z + r * Math.sin(a)];
		if (ground(x, z) === null && [0, 1, 2, 3].every((n) => ground(x + 4 * Math.cos(n * 1.57), z + 4 * Math.sin(n * 1.57)) === null)) return { x, z };
	}
	return { x: home.x + 14, z: home.z - 9 };
};

export type Bill = [ItemId, number][];
/** What Survival charges for a build of `credits` price. */
export const billFor = (id: string, credits: number): Bill => (Object.entries(materialsFor(id, credits)) as [ItemId, number][]).filter(([, n]) => n > 0);
export const billText = (bill: Bill, map: string) => bill.map(([item, n]) => `${n} ${labelOf(item, map, n)}`).join(" · ");

export const TOP_LEVEL = MAX_LEVEL;
export const levelOf = (xp: number) => sagaLevel(xp);
/** Experience into the level, and what the level takes: for the readout. */
export const progressOf = (xp: number) => {
	const level = levelOf(xp);
	const [from, to] = [xpFor(level), xpFor(Math.min(MAX_LEVEL, level + 1))];
	return { level, into: Math.max(0, Math.round(xp - from)), span: Math.max(0, Math.round(to - from)) };
};

/** The swimmer as saved: with the world, not with any one base. */
export interface BodySave {
	lives: number;
	breath: number;
	hunger: number;
	bag: [ItemId, number][];
	/** What has been stowed at the quay: it is not carried, and is not lost with a life. */
	store: [ItemId, number][];
	/** Fish fed to the pod, ever. */
	friends: number;
	xp: number;
	/** Survival's tally: nights ended alive and afloat, things gathered, sharks got away from, and what has happened once. */
	nights: number;
	harvested: number;
	escaped: number;
	/** Whether the first shark's lesson has been had. */
	taught?: boolean;
	firsts: string[];
	/** Who the survivor is. */
	name: string;
	/** How far through the opening the telling has got, and through the ending; the ending is over at `done`. */
	opened: number;
	ending: number;
	done?: boolean;
	/** What has been learned, what is held and worn and what each has left in it, and the skills. */
	kit?: KitSave;
	/** Where the player has been within sight of: the chart's fog, six cells to a character. */
	chart?: string;
	/** The standing goals: what has been counted, which three stand, which are done. */
	todo?: TodoSave;
	/** The boat out, what is in each boat's tank or battery, the quay's fuel and the cans carried (fuel.ts). */
	fuel?: FuelSave;
}

/** A finished Survival, kept apart from any save: the story every later community is founded on. */
export interface Legend {
	name: string;
	days: number;
	residents: number;
	detail: string;
	/** What the survivor chose that a town founded after still turns on: who was told, and what is owed. */
	choices?: Record<string, string>;
}
const LEGEND_KEY = "free-at-sea:legend:1";
export const loadLegend = (): Legend | null => {
	try {
		const legend = JSON.parse(localStorage.getItem(LEGEND_KEY) ?? "null") as Legend | null;
		return legend && typeof legend.name === "string" ? legend : null;
	} catch {
		return null;
	}
};
export const storeLegend = (legend: Legend) => {
	try {
		localStorage.setItem(LEGEND_KEY, JSON.stringify(legend));
	} catch {}
};
