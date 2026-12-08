/**
 * Tiers: what a base is called as it grows, with no top. Raft, Outpost, Hamlet, Town, City, Nation, then Nation II and
 * on. A tier is earned by what a base can do: the deck built with the kit, the machines at work on it, the residents
 * it berths, food, power and water enough for them, Renown (renown.ts), that it floats, and how deep it has a dry room.
 * Each opens parts of the game: the kit's parts, the machines' marks, the tree's nodes, and whatever else names itself
 * in `OPENS`. Rules only: nothing here draws or keeps state.
 */

/** The named tiers, from the first. Past the last the name is the last with a numeral: "Nation II". */
export const TIER_NAMES = ["Raft", "Outpost", "Hamlet", "Town", "City", "Nation"] as const;
/** The index of the last named tier. */
export const NATION = TIER_NAMES.length - 1;

const NUMERALS: readonly [number, string][] = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
const roman = (n: number) => {
	let out = "";
	let left = Math.max(1, Math.floor(n));
	for (const [value, sign] of NUMERALS) {
		while (left >= value) {
			out += sign;
			left -= value;
		}
	}
	return out;
};

/** What tier `n` (0 and up) is called. */
export const tierName = (n: number): string => {
	const at = Math.max(0, Math.floor(n));
	return at <= NATION ? (TIER_NAMES[at] as string) : `${TIER_NAMES[NATION]} ${roman(at - NATION + 1)}`;
};

/** What is counted of a base to place it. */
export interface TierView {
	/** Residents with a berth: settlers, as far as the bunks sleep them. */
	residents: number;
	/** Walkable cells of floor and pontoon top built with the kit, at or above the waterline (`cellsOf`). */
	cells: number;
	/** Machines at work: the working parts, planters and the new machines, and the seabed builds (`isMachine`). */
	machines: number;
	renown: number;
	/** What the base makes and needs a shift. */
	food: { made: number; needed: number };
	power: { made: number; needed: number };
	water: { made: number; needed: number };
	/** Whether what is built floats, and rides steady. */
	afloat: boolean;
	/** How many storeys under the waterline the deepest dry room goes: 0 for none. */
	below: number;
}
export type Supply = "food" | "power" | "water";

/** What a tier takes: so many of each, which supplies must cover what the base uses, and what must be so of it. */
export interface TierNeeds {
	residents: number;
	cells: number;
	machines: number;
	renown: number;
	supplies: readonly Supply[];
	/** It floats, steady. */
	afloat: boolean;
	/** A dry room this many storeys under the waterline; 0 asks for none. */
	below: number;
}

const ALL: readonly Supply[] = ["food", "power", "water"];
const NEEDS: readonly TierNeeds[] = [
	{ residents: 0, cells: 0, machines: 0, renown: 0, supplies: [], afloat: false, below: 0 },
	// Outpost: thirty cells of deck and four machines more than a new base starts with (the starter raft's twenty cells, its
	// panel and fuel tank, and the anchor under it), so the first tier is built for.
	{ residents: 0, cells: 50, machines: 7, renown: 20, supplies: [], afloat: true, below: 0 },
	{ residents: 5, cells: 80, machines: 9, renown: 80, supplies: ["food"], afloat: true, below: 0 },
	// Town: somewhere dry under the water.
	{ residents: 15, cells: 120, machines: 10, renown: 220, supplies: ALL, afloat: true, below: 1 },
	// City: and two storeys down.
	{ residents: 40, cells: 240, machines: 20, renown: 520, supplies: ALL, afloat: true, below: 2 },
	{ residents: 100, cells: 400, machines: 34, renown: 1100, supplies: ALL, afloat: true, below: 2 },
];
/** Each tier past Nation takes this many times the one before. */
export const BEYOND = 1.5;

/** What tier `n` takes. Past Nation each takes half as much again as the last, in round numbers. */
export const needsOf = (n: number): TierNeeds => {
	const at = Math.max(0, Math.floor(n));
	const named = NEEDS[Math.min(at, NATION)] as TierNeeds;
	if (at <= NATION) return named;
	const by = BEYOND ** (at - NATION);
	const round = (value: number, to: number) => Math.round((value * by) / to) * to;
	return { residents: round(named.residents, 10), cells: round(named.cells, 10), machines: round(named.machines, 5), renown: round(named.renown, 100), supplies: ALL, afloat: true, below: named.below };
};

const SUPPLY_LABEL: Record<Supply, string> = { food: "Food", power: "Power", water: "Water" };
const fmt = (n: number) => String(Math.round(n * 10) / 10);
const BELOW_LABEL = ["", "A dry room under the waterline", "A dry room 2 storeys down"];

/** What tier `n` takes of this base, each as "label have / need" and whether it is met. Things a tier does not ask for are left out. */
export const tierGoals = (n: number, view: TierView): { label: string; items: { label: string; done: boolean }[] } => {
	const needs = needsOf(n);
	const count = (label: string, have: number, need: number) => (need > 0 ? [{ label: `${label} ${Math.floor(have)} / ${need}`, done: have >= need }] : []);
	return {
		label: tierName(n),
		items: [
			...count("Cells", view.cells, needs.cells),
			...count("Machines", view.machines, needs.machines),
			...count("Residents", view.residents, needs.residents),
			...needs.supplies.map((supply) => ({ label: `${SUPPLY_LABEL[supply]} ${fmt(view[supply].made)} / ${fmt(view[supply].needed)}`, done: view[supply].made >= view[supply].needed })),
			...count("Renown", view.renown, needs.renown),
			...(needs.afloat ? [{ label: "Floats steady", done: view.afloat }] : []),
			...(needs.below > 0 ? [{ label: BELOW_LABEL[Math.min(needs.below, BELOW_LABEL.length - 1)] as string, done: view.below >= needs.below }] : []),
		],
	};
};

/** The tier a base stands at: from `from`, every next tier whose needs are all met. A tier once reached is kept. */
export const tierAfter = (from: number, view: TierView): number => {
	let at = Math.max(0, Math.floor(from));
	// No base climbs more than a few at once: the bound only keeps a wrong view from looping.
	for (let k = 0; k < 64 && tierGoals(at + 1, view).items.every((item) => item.done); k++) at++;
	return at;
};

/** A floor's cells to the old hex platform: what upkeep and the old counts of platforms go by. */
export const PLATFORM_CELLS = 10;

/**
 * The walkable cells of what is built: each floor and each pontoon's top (`top`, its height over the water in any unit)
 * at or above the waterline, counted once where a floor lies on a pontoon. `x` and `z` are the cell's place.
 */
export const cellsOf = (surfaces: Iterable<{ x: number; z: number; top: number }>): number => {
	const seen = new Set<string>();
	for (const { x, z, top } of surfaces) if (top >= -1e-6) seen.add(`${x},${z},${Math.round(top * 1000)}`);
	return seen.size;
};

/**
 * What counts as a machine for the tiers, by part id: the working parts (power, water, food, the drones), the planter,
 * and the machines the kit adds. A tank holds water and a lamp only lights: neither is counted. Seabed builds are counted
 * by the game beside these.
 */
export const MACHINES: ReadonlySet<string> = new Set(["solar", "wind", "wave", "battery", "desal", "bed", "mussel", "kelp", "dock", "planter", "pen", "fueltank", "stall", "mast", "beacon", "labbench", "dredge"]);
export const isMachine = (id: string) => MACHINES.has(id);

/**
 * The tier at which each thing opens, by id: the kit's parts (blocks.ts and those to come), the machines' marks ("mk2"
 * to "mk5", machines.ts), the seabed builds, and anything another part of the game names here ("drone" for the builder
 * drones, "base" and "lane"). What is not listed is open from the start: the raft's own parts (deck, walls, pontoons,
 * bunk, planter, solar panel, tank, lines, workbench, cleat, fuel tank, stall, crane) and the anchor.
 */
export const OPENS: Record<string, number> = {
	// Outpost: what a raft that floats can carry.
	wind: 1, bed: 1, desal: 1, battery: 1, mast: 1, mk2: 1,
	// Hamlet: going under the water, and the drones.
	dock: 2, hull: 2, lock: 2, glass: 2, ballast: 2, leg: 2, wave: 2, pen: 2, mk3: 2, drone: 2, habitat: 2, coral: 2,
	// Town.
	beacon: 3, cot: 3, desk: 3, labbench: 3, foundation: 3, mk4: 3,
	// City.
	base: 4, lane: 4, rig: 4, dredge: 4, mk5: 4,
};
/** The tier a thing opens at; 0 for what is open from the start. */
export const opensAt = (id: string): number => OPENS[id] ?? 0;
/** What tier `n` opens, by id. */
export const openedBy = (n: number): string[] => Object.entries(OPENS).filter(([, at]) => at === n).map(([id]) => id);

/** What a body starts with at Raft: lives, items carried, seconds of breath, and swimming pace (a multiplier). */
export const START = { life: 3, carry: 16, breath: 24, pace: 1 } as const;
/** What each tier adds to the body, up to Nation: after it only the bag grows. */
const BODY: readonly { life: number; carry: number; breath: number; pace: number }[] = [
	{ life: 0, carry: 0, breath: 0, pace: 0 },
	{ life: 0, carry: 6, breath: 6, pace: 0.05 },
	{ life: 1, carry: 8, breath: 8, pace: 0.05 },
	{ life: 0, carry: 10, breath: 10, pace: 0.1 },
	{ life: 1, carry: 12, breath: 12, pace: 0.1 },
	{ life: 1, carry: 12, breath: 15, pace: 0.1 },
];
/** What the body has at a tier: the start and what every tier up to it adds. `life` is the most lives, not those left. */
export const bodyAt = (tier: number) => {
	const stats = { ...START } as { life: number; carry: number; breath: number; pace: number };
	const at = Math.max(0, Math.floor(tier));
	for (let n = 1; n <= Math.min(at, NATION); n++) {
		const add = BODY[n] as (typeof BODY)[number];
		stats.life += add.life;
		stats.carry += add.carry;
		stats.breath += add.breath;
		stats.pace = Math.round((stats.pace + add.pace) * 100) / 100;
	}
	stats.carry += 8 * Math.max(0, at - NATION);
	return stats;
};

/** Renown for each thing that marks progress. A tier reached gives `tier` times the tier's number. */
export const RENOWN = { tier: 30, build: 10, guide: 5, lore: 8, night: 6, residents: 15, cells: 10 } as const;
/** The counts of residents and of cells that are each marked once, with Renown; past the last, every doubling. */
const MARKS = { residents: [5, 10, 25, 50, 100], cells: [50, 100, 200, 400] } as const;
/** How many marks a count has passed: the listed ones, then each doubling of the last. */
export const marksPassed = (kind: keyof typeof MARKS, count: number): number => {
	const marks = MARKS[kind];
	let passed = marks.filter((mark) => count >= mark).length;
	for (let next = (marks[marks.length - 1] as number) * 2; count >= next; next *= 2) passed++;
	return passed;
};

/**
 * Credits a shift that a base costs to keep afloat: nothing for the first few platforms' worth of deck, then more for
 * each, and more again at each tier. `decks` is in platforms: `upkeepOfCells` takes the kit's cells.
 */
export const UPKEEP = { free: 4, each: 0.5, tier: 0.15 } as const;
export const upkeepOf = (decks: number, tier: number): number => Math.max(0, decks - UPKEEP.free) * UPKEEP.each * (1 + UPKEEP.tier * Math.max(0, tier));
export const upkeepOfCells = (cells: number, tier: number): number => upkeepOf(cells / PLATFORM_CELLS, tier);

/** A tier reached, in the few words that are said of it: its name, and what it opens by name. */
export const tierLine = (n: number, nameOf: (id: string) => string): string => {
	const opened = openedBy(n).map(nameOf).filter(Boolean);
	return [tierName(n), ...(opened.length ? [`Opens ${opened.join(", ")}`] : [])].join(" · ");
};
