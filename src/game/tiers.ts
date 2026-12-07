/**
 * Tiers: what a base is called as it grows, with no top. Raft, Outpost, Hamlet, Town, City, Nation, then Nation II and
 * on. A tier is earned by what stands and who lives there: residents, platforms, builds, food, power and water enough
 * for them, and Renown (renown.ts). Each opens parts of the game: the Supplier's builds, the tree's nodes, boats, and
 * whatever else names itself in `OPENS`. Rules only: nothing here draws or keeps state.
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
	residents: number;
	platforms: number;
	builds: number;
	renown: number;
	/** What the town makes and needs a shift. */
	food: { made: number; needed: number };
	power: { made: number; needed: number };
	water: { made: number; needed: number };
}
export type Supply = "food" | "power" | "water";

/** What a tier takes: so many of each, and which supplies must cover what the town uses. */
export interface TierNeeds {
	residents: number;
	platforms: number;
	builds: number;
	renown: number;
	supplies: readonly Supply[];
}

const ALL: readonly Supply[] = ["food", "power", "water"];
const NEEDS: readonly TierNeeds[] = [
	{ residents: 0, platforms: 0, builds: 0, renown: 0, supplies: [] },
	// Outpost: a new base's quay and its anchor are two builds; a house on each of two decks more. (Two was met at the
	// founding.)
	{ residents: 0, platforms: 3, builds: 4, renown: 20, supplies: [] },
	{ residents: 5, platforms: 6, builds: 5, renown: 80, supplies: ["food"] },
	{ residents: 15, platforms: 12, builds: 10, renown: 220, supplies: ALL },
	{ residents: 40, platforms: 24, builds: 20, renown: 520, supplies: ALL },
	{ residents: 100, platforms: 40, builds: 34, renown: 1100, supplies: ALL },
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
	return { residents: round(named.residents, 10), platforms: round(named.platforms, 5), builds: round(named.builds, 5), renown: round(named.renown, 100), supplies: ALL };
};

const SUPPLY_LABEL: Record<Supply, string> = { food: "Food", power: "Power", water: "Water" };
const fmt = (n: number) => String(Math.round(n * 10) / 10);

/** What tier `n` takes of this base, each as "label have / need" and whether it is met. Things a tier does not ask for are left out. */
export const tierGoals = (n: number, view: TierView): { label: string; items: { label: string; done: boolean }[] } => {
	const needs = needsOf(n);
	const count = (label: string, have: number, need: number) => (need > 0 ? [{ label: `${label} ${Math.floor(have)} / ${need}`, done: have >= need }] : []);
	return {
		label: tierName(n),
		items: [
			...count("Platforms", view.platforms, needs.platforms),
			...count("Builds", view.builds, needs.builds),
			...count("Residents", view.residents, needs.residents),
			...needs.supplies.map((supply) => ({ label: `${SUPPLY_LABEL[supply]} ${fmt(view[supply].made)} / ${fmt(view[supply].needed)}`, done: view[supply].made >= view[supply].needed })),
			...count("Renown", view.renown, needs.renown),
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

/**
 * The tier at which each thing opens: the Supplier's platforms, builds and seabed builds by their ids, the town's own
 * yard tug, and anything another part of the game names here ("drone" for the builder drones, a boat's or a biome's id). What is not listed is open from the start.
 */
export const OPENS: Record<string, number> = {
	// Outpost: the first things a pair of hands adds to a raft.
	yardTug: 1, street: 1, fish: 1, farm: 1, grass: 1, solar: 1, greenhouse: 1, kelp: 1,
	// Hamlet: a few people, and what they can raise together.
	upper: 2, lower: 2, habitat: 2, comms: 2, coral: 2, mine: 2, market: 2, drones: 2, wind: 2, dome: 2, drone: 2,
	// Town.
	foundation: 3, factory: 3, tidal: 3, school: 3, clinic: 3, lighthouse: 3,
	// City.
	port: 4, station: 4, aquarium: 4, rig: 4, hall: 4, base: 4, lane: 4,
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
export const RENOWN = { tier: 30, build: 10, guide: 5, lore: 8, night: 6, residents: 15, platforms: 10 } as const;
/** The counts of residents and of platforms that are each marked once, with Renown; past the last, every doubling. */
const MARKS = { residents: [5, 10, 25, 50, 100], platforms: [5, 10, 20, 40] } as const;
/** How many marks a count has passed: the listed ones, then each doubling of the last. */
export const marksPassed = (kind: keyof typeof MARKS, count: number): number => {
	const marks = MARKS[kind];
	let passed = marks.filter((mark) => count >= mark).length;
	for (let next = (marks[marks.length - 1] as number) * 2; count >= next; next *= 2) passed++;
	return passed;
};

/** Credits a shift that a base's decks cost to keep afloat: nothing for the first few, then more for each, and more again at each tier. */
export const UPKEEP = { free: 4, each: 0.5, tier: 0.15 } as const;
export const upkeepOf = (decks: number, tier: number): number => Math.max(0, decks - UPKEEP.free) * UPKEEP.each * (1 + UPKEEP.tier * Math.max(0, tier));

/** A tier reached, in the few words that are said of it: its name, and what it opens by name. */
export const tierLine = (n: number, nameOf: (id: string) => string): string => {
	const opened = openedBy(n).map(nameOf).filter(Boolean);
	return [tierName(n), ...(opened.length ? [`Opens ${opened.join(", ")}`] : [])].join(" · ");
};
