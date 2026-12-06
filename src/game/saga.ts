/**
 * Survival: one person, a length of quay and one pod, and an island nobody sleeps on. What can be gathered and what
 * it buys, how the survivor levels to 100, the beats along the way, and how it ends: found, filmed, and copied.
 * Mayor mode is what came after. Nothing here draws, keeps time or touches the page: the game says what has
 * happened and asks what is due.
 *
 * Text that names the island's creature says `{lurker}` or `{lurkers}` (`{Lurker}`, `{Lurkers}` to open a
 * sentence): pass every line through `named` with whatever it ends up being called.
 */
import type { Mood } from "./faces";
import type { Beat, Cast, Choices, Ending, StoryChoice } from "./story";

// ---------------------------------------------------------------------------------------------------------------
// Things to gather
// ---------------------------------------------------------------------------------------------------------------

export type ItemId = "shell" | "pearl" | "kelp" | "scrap" | "wood" | "fish" | "ore" | "fruit" | "stone";

export interface ItemSpec {
	name: string;
	plural: string;
	/** Credits one sells for. A house is 20 credits; a cast of the net pays 1 to 3. */
	value: number;
	/** Hunger it takes away when eaten (hunger runs 0 to 100). */
	eat?: number;
	where: "seabed" | "surface" | "shoal" | "shore" | "kelp";
	/** The maps (`MAPS` ids) it goes by this name on; everywhere when left out. Elsewhere, see `local`. */
	maps?: string[];
	note: string;
	/** What stands in for it on a map not in `maps`: same id, same numbers, another name. */
	local?: Record<string, { name: string; plural: string; note: string }>;
}

/**
 * Every item can be found on every map, some by another name (`itemIn`), so no recipe is ever out of reach.
 * Values sit beside the town's prices: ore matches what a port pays (4), a fish is about one cast of the net.
 */
export const ITEMS: Record<ItemId, ItemSpec> = {
	shell: { name: "Shell", plural: "Shells", value: 1, where: "seabed", note: "On the sand in the shallows. Ground down, it makes glass and chalk" },
	pearl: { name: "Pearl", plural: "Pearls", value: 25, where: "seabed", note: "Deep, and about one shell in twenty. Lenses and fine work" },
	kelp: {
		name: "Kelp",
		plural: "Kelp",
		value: 1,
		where: "kelp",
		maps: ["high-seas", "north-swell"],
		note: "Cut from the kelp beds. Rope, nets and mulch",
		local: { lagoon: { name: "Seagrass", plural: "Seagrass", note: "Cut from the meadows inside the reef. Rope, nets and mulch" } },
	},
	scrap: { name: "Scrap", plural: "Scrap", value: 3, where: "seabed", note: "Off the wreck of the barge: plate, drums and wire" },
	wood: { name: "Driftwood", plural: "Driftwood", value: 2, where: "shore", note: "Along the tide line. Take it by day" },
	fish: { name: "Fish", plural: "Fish", value: 2, eat: 25, where: "shoal", note: "Swim through a shoal with the net. Eat it or sell it" },
	ore: { name: "Ore", plural: "Ore", value: 4, where: "seabed", note: "Nodules on the deep floor. Heavy: ports pay 4 each" },
	fruit: {
		name: "Fruit",
		plural: "Fruit",
		value: 2,
		eat: 15,
		where: "shore",
		maps: ["lagoon", "high-seas"],
		note: "From the trees behind the beach. Take it by day",
		local: { "north-swell": { name: "Cloudberries", plural: "Cloudberries", note: "Low on the rocks above the beach. Take them by day" } },
	},
	stone: { name: "Stone", plural: "Stone", value: 2, where: "shore", note: "Loose on the beach and the island's rocks. Take it by day" },
};

/** An item as it is known on a map: its own name, or what stands in for it there. */
export const itemIn = (id: ItemId, map: string): ItemSpec => {
	const item = ITEMS[id];
	const local = item.maps && !item.maps.includes(map) ? item.local?.[map] : undefined;
	return local ? { ...item, ...local } : item;
};

/** What a load sells for. */
export const worth = (items: Partial<Record<ItemId, number>>) => (Object.entries(items) as [ItemId, number][]).reduce((sum, [id, n]) => sum + ITEMS[id].value * n, 0);

// ---------------------------------------------------------------------------------------------------------------
// What things cost in materials
// ---------------------------------------------------------------------------------------------------------------

/**
 * The gathering rate the prices assume: one swimmer, working, lands about an item every 6 seconds, so 10 a minute.
 * A day is 210 seconds and about half of it is light enough to work ashore, so a day spent on nothing else is
 * 30 to 35 items, and a day with building, eating and getting off the beach in time is about 20.
 */
export const GATHER_PER_MINUTE = 10;
/** Credits of price that one gathered item stands for. A 20-credit house is 5 items: half a minute's work. */
export const CREDITS_PER_ITEM = 4;

type Recipe = readonly (readonly [ItemId, number])[];
/** What each kind of build is made of, as shares of its total. Pearls are always a small share and round away on cheap builds. */
const RECIPES: Record<string, Recipe> = {
	// Platforms
	flotation: [["scrap", 0.5], ["wood", 0.3], ["kelp", 0.2]],
	street: [["wood", 0.7], ["kelp", 0.3]],
	dock: [["wood", 0.7], ["stone", 0.3]],
	upper: [["wood", 0.6], ["scrap", 0.4]],
	lower: [["scrap", 0.5], ["shell", 0.3], ["stone", 0.2]],
	dome: [["scrap", 0.4], ["shell", 0.4], ["stone", 0.2]],
	// On a deck
	grass: [["kelp", 0.5], ["fruit", 0.25], ["shell", 0.25]],
	house: [["wood", 0.6], ["scrap", 0.4]],
	fish: [["kelp", 0.5], ["wood", 0.3], ["scrap", 0.2]],
	farm: [["wood", 0.4], ["kelp", 0.4], ["fruit", 0.2]],
	mine: [["ore", 0.4], ["stone", 0.4], ["scrap", 0.2]],
	solar: [["scrap", 0.5], ["shell", 0.4], ["pearl", 0.1]],
	factory: [["scrap", 0.5], ["ore", 0.3], ["stone", 0.2]],
	port: [["wood", 0.4], ["stone", 0.3], ["scrap", 0.3]],
	comms: [["scrap", 0.7], ["shell", 0.2], ["pearl", 0.1]],
	drones: [["scrap", 0.7], ["shell", 0.3]],
	school: [["wood", 0.6], ["shell", 0.2], ["scrap", 0.2]],
	clinic: [["wood", 0.4], ["kelp", 0.3], ["scrap", 0.3]],
	hall: [["stone", 0.45], ["wood", 0.3], ["scrap", 0.2], ["pearl", 0.05]],
	market: [["wood", 0.6], ["fruit", 0.2], ["shell", 0.2]],
	greenhouse: [["scrap", 0.4], ["shell", 0.3], ["kelp", 0.3]],
	tidal: [["scrap", 0.6], ["ore", 0.2], ["stone", 0.2]],
	aquarium: [["shell", 0.4], ["scrap", 0.3], ["stone", 0.2], ["pearl", 0.1]],
	wind: [["scrap", 0.6], ["wood", 0.4]],
	lighthouse: [["stone", 0.6], ["scrap", 0.2], ["shell", 0.2]],
	station: [["scrap", 0.5], ["wood", 0.3], ["ore", 0.2]],
	// On the seabed (`SEABED` ids: "kelp" here is the Kelp Farm)
	kelp: [["kelp", 0.6], ["stone", 0.4]],
	habitat: [["stone", 0.6], ["shell", 0.4]],
	rig: [["scrap", 0.5], ["ore", 0.3], ["stone", 0.2]],
	foundation: [["stone", 0.7], ["ore", 0.3]],
	coral: [["shell", 0.6], ["stone", 0.4]],
	anchor: [["stone", 0.5], ["scrap", 0.3], ["kelp", 0.2]],
	// Founding another base, and a lane between two
	base: [["scrap", 0.4], ["wood", 0.4], ["stone", 0.2]],
	lane: [["wood", 0.5], ["kelp", 0.5]],
};
const PLAIN: Recipe = [["wood", 0.6], ["scrap", 0.4]];

/**
 * What a build costs in Survival, in place of its credits: `credits / 4` items (at least 2), split by the recipe
 * for its kind. `build` is a `BUILDS`, `PLATFORMS` or `SEABED` id, or "upper", "base", "lane"; anything else is
 * priced as plain carpentry. Pass the price as the game would charge it (an upgrade's price works the same way).
 * Free things cost nothing.
 */
export const materialsFor = (build: string, credits: number): Partial<Record<ItemId, number>> => {
	if (!(credits > 0)) return {};
	const recipe = RECIPES[build] ?? PLAIN;
	const total = Math.max(2, Math.ceil(credits / CREDITS_PER_ITEM));
	const parts = recipe.map(([id, share]) => ({ id, n: Math.floor(share * total), rest: (share * total) % 1 }));
	let left = total - parts.reduce((sum, p) => sum + p.n, 0);
	for (const part of [...parts].sort((a, b) => b.rest - a.rest)) {
		if (left <= 0) break;
		part.n++;
		left--;
	}
	const out: Partial<Record<ItemId, number>> = {};
	for (const part of parts) if (part.n > 0) out[part.id] = part.n;
	return out;
};

// ---------------------------------------------------------------------------------------------------------------
// Experience and levels
// ---------------------------------------------------------------------------------------------------------------

/**
 * XP for each thing that happens:
 *   harvest   each item gathered                          eat       each meal
 *   build     each platform or building put up            upgrade   each level a building is raised
 *   resident  each person who joins                       night     each night ended alive and afloat
 *   dolphin   each time a dolphin helps                   shark     each shark got away from
 *   base      each base founded after the first           beat      each story card answered, after the opening's four
 *   lane      each lane opened between two bases          ashore    each trip ashore ended back on the water by dark
 *   made      each thing made at the workbench for the first time
 */
export const XP: Record<string, number> = { harvest: 2, eat: 1, build: 25, upgrade: 30, resident: 40, night: 60, dolphin: 15, shark: 20, base: 400, beat: 4, lane: 150, ashore: 10, made: 12 };

/**
 * The level at which the Supplier will sell each thing to a colonist: what a lone pair of hands can raise first, then
 * what takes a few people, then what takes a town. Anything not listed is sold from the start.
 */
export const UNLOCK_AT: Record<string, number> = {
	street: 2, fish: 2, farm: 3, grass: 3, solar: 5, kelp: 6, upper: 8, habitat: 8, comms: 10, coral: 10, mine: 12,
	drones: 15, wind: 15, foundation: 18, factory: 20, school: 25, clinic: 30, lighthouse: 30, port: 35, station: 40,
	aquarium: 40, base: 40, lane: 45, rig: 45, hall: 50, greenhouse: 6, market: 14, tidal: 22, lower: 12, dome: 16,
};
/** What the Supplier starts selling between two levels. */
export const soldBetween = (from: number, to: number): string[] => Object.entries(UNLOCK_AT).filter(([, level]) => level > from && level <= to).map(([id]) => id);

export const MAX_LEVEL = 100;
/** Total XP at level 100. */
export const XP_AT_MAX = 10400;
/** A large base, which is what level 100 lines up with: the ending waits for all four. */
export const LARGE_BASE = { residents: 60, platforms: 40, bases: 2, nights: 30 } as const;

/**
 * Total XP to reach a level: 10,400 × ((level − 1) / 99)^1.5, rounded. Level 2 is 11 XP (six shells); each level
 * costs a little more than the last, from 11 XP at the start to about 160 at the end.
 *
 *   level   2    5    10    20    30    40    50    60    70    80    90    100
 *   XP     11   84   285   874  1649  2571  3621  4785  6051  7413  8865  10400
 *
 * A worked run (counts are running totals; `bases` counts those founded after the first; the opening's four cards
 * are in the count of cards but give nothing, and the first of each thing made, 12 XP, is not in the table):
 *
 *   milestone        night  items  meals  built  raised  people  dolphin  shark  bases  cards  lanes  trips     XP  level
 *   first night          1     25      2      1       0       0        0      1      0      7      0      1    377     11
 *   first resident       3     70      6      4       0       1        1      2      0     10      0      3    851     19
 *   10 platforms         8    200     18     16       1       6        4      6      0     14      0      8   2248     36
 *   20 residents        14    380     34     34       4      20        8     11      0     17      0     14   4394     56
 *   second base         18    520     44     46       6      30       10     14      1     19      0     18   6274     71
 *   50 residents        26    740     62     68      10      50       14     19      1     22      1     26   9162     91
 *   large base          30    850     70     80      12      60       15     20      1     24      1     30  10525    100
 *
 * So level 100 arrives on about the thirtieth night (105 minutes at 210 seconds a day) with 60 people on 40
 * platforms across two bases. That base (40 flotation, 12 houses, pens, farms, solar, a school, a clinic, a mine,
 * the second quay and a lane, and a dozen upgrades) costs about 850 items: 28 a day, which is what one swimmer
 * lands at the assumed rate. Gathering alone would take 5,200 items to reach 100, so it cannot be ground out.
 */
export const xpFor = (level: number): number => {
	const n = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
	return Math.round(XP_AT_MAX * ((n - 1) / (MAX_LEVEL - 1)) ** 1.5);
};

/** The level a total of XP has reached, 1 to 100. */
export const levelOf = (xp: number): number => {
	let level = 1;
	while (level < MAX_LEVEL && xp >= xpFor(level + 1)) level++;
	return level;
};

/** How far through the present level, 0 to 1 (1 at level 100). */
export const levelProgress = (xp: number): number => {
	const level = levelOf(xp);
	if (level >= MAX_LEVEL) return 1;
	const from = xpFor(level);
	return Math.max(0, Math.min(1, (xp - from) / (xpFor(level + 1) - from)));
};

/** What the survivor starts with: lives, items carried, seconds of breath, and swimming pace (a multiplier). */
export const START = { life: 3, carry: 12, breath: 20, pace: 1 } as const;

export const UNLOCKS: { level: number; kind: "life" | "carry" | "breath" | "pace"; amount: number; line: string }[] = [
	{ level: 5, kind: "carry", amount: 4, line: "A second net bag, knotted from kelp. Carry 4 more" },
	{ level: 10, kind: "breath", amount: 5, line: "You have stopped fighting the water. 5 seconds more breath" },
	{ level: 15, kind: "pace", amount: 0.1, line: "Fins cut from drum plate. Swim faster" },
	{ level: 20, kind: "life", amount: 1, line: "You know which way the tide carries a body here. One more life" },
	{ level: 25, kind: "carry", amount: 4, line: "A float to tow behind you. Carry 4 more" },
	{ level: 30, kind: "breath", amount: 5, line: "A mask ground from shell glass. 5 seconds more breath" },
	{ level: 35, kind: "pace", amount: 0.1, line: "You swim the current now, not across it. Swim faster" },
	{ level: 40, kind: "carry", amount: 6, line: "A sled for the heavy things. Carry 6 more" },
	{ level: 45, kind: "life", amount: 1, line: "Somebody keeps watch for you from the quay. One more life" },
	{ level: 50, kind: "breath", amount: 10, line: "A hose and a float to breathe through. 10 seconds more breath" },
	{ level: 55, kind: "carry", amount: 6, line: "A second sled, and a rope between them. Carry 6 more" },
	{ level: 60, kind: "pace", amount: 0.1, line: "Proper fins, traded for pearls. Swim faster" },
	{ level: 65, kind: "breath", amount: 10, line: "A tank off the wreck that still holds air. 10 seconds more breath" },
	{ level: 70, kind: "life", amount: 1, line: "The clinic has a bed with your name on it. One more life" },
	{ level: 75, kind: "carry", amount: 8, line: "A skiff follows you out. Carry 8 more" },
	{ level: 80, kind: "pace", amount: 0.1, line: "The dolphins let you hold on. Swim faster" },
	{ level: 85, kind: "breath", amount: 10, line: "Two tanks. 10 seconds more breath" },
	{ level: 90, kind: "carry", amount: 8, line: "The skiff has a crew now. Carry 8 more" },
	{ level: 95, kind: "life", amount: 1, line: "Sixty people would come looking. One more life" },
];

/** What the survivor has at a level: the start and every unlock up to it. `life` is the most lives, not those left. */
export const statsAt = (level: number) => {
	const stats: Record<"life" | "carry" | "breath" | "pace", number> = { ...START };
	for (const unlock of UNLOCKS) if (unlock.level <= level) stats[unlock.kind] = Math.round((stats[unlock.kind] + unlock.amount) * 10) / 10;
	return stats;
};

/** The unlocks earned in going from one level to another. */
export const unlockedBetween = (from: number, to: number) => UNLOCKS.filter((unlock) => unlock.level > from && unlock.level <= to);

// ---------------------------------------------------------------------------------------------------------------
// The story
// ---------------------------------------------------------------------------------------------------------------

/** Puts the creature's name into a line. */
export const named = (text: string, lurker = "lurker", lurkers = `${lurker}s`) => {
	const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
	return text.replaceAll("{lurkers}", lurkers).replaceAll("{lurker}", lurker).replaceAll("{Lurkers}", cap(lurkers)).replaceAll("{Lurker}", cap(lurker));
};

/**
 * Who speaks in Survival. `you` is the survivor's own log: swap in the player's name if there is one.
 *
 *   Wren Salt       counts things and feeds people. Says "I notice" when she means "I mind".
 *   Bram Holm       reports what he did, in order, and what happened. Does the head count.
 *   Hesper Darrow   the barge's mate. Opens with "For the log". Everything is somebody's property.
 *   Edda Mare       a loss adjuster. "By my figures." Believes what she has seen and nothing else.
 *   Pim             about eight. Says what is in the drawing. Does not say where it was drawn.
 *   Paz Reyes       thirty years a farmer. Talks to the soil, and about it behind its back.
 *   Noor Lind       flies the mail. Same day, same line.
 *   Rui Sato        asks one question at a time and waits.
 */
export const SAGA_CAST = {
	you: { id: 8001, name: "You", job: "Survivor" },
	wren: { id: 8002, name: "Wren Salt", job: "Barge Cook" },
	bram: { id: 8003, name: "Bram Holm", job: "Deckhand" },
	paz: { id: 8004, name: "Paz Reyes", job: "Farmer" },
	noor: { id: 8005, name: "Noor Lind", job: "Mail Pilot" },
	hesper: { id: 8006, name: "Hesper Darrow", job: "Barge Mate" },
	edda: { id: 8007, name: "Edda Mare", job: "Loss Adjuster" },
	pim: { id: 8008, name: "Pim", job: "About Eight" },
	rui: { id: 7003, name: "Rui Sato", job: "The Daily Tide" },
	otto: { id: 9001, name: "Otto Quay", job: "Supplier" },
} as const satisfies Record<string, Cast>;

/** The firsts a beat can wait on. The game reports each once, when it happens. */
export type First = "dive" | "ashore" | "shark" | "dolphin" | "hurt" | "resident" | "storm" | "base" | "lane";

/** What was chosen, to wait on: one answer, or any of several. */
export type Chosen = Record<string, string | readonly string[]>;

/** When a Survival beat is due: everything given must hold. */
export interface SagaAt {
	/** Level reached. */
	level?: number;
	/** Nights ended alive and afloat. */
	night?: number;
	/** Something that has happened at least once. */
	first?: First;
	residents?: number;
	platforms?: number;
	bases?: number;
	/** What must already have been chosen: for each key, the answer or any one of the answers listed. */
	chosen?: Chosen;
	/** Beats that must already have been told, all of them. */
	after?: string | readonly string[];
	/** Beats of which one must already have been told. */
	afterAny?: readonly string[];
}

/**
 * A Survival beat: a card as story.ts has them, and when it comes. `beat.when` is always true: `at` decides.
 * `items`, when given, runs beside `beat.choices`: what picking each one puts in the inventory (or, negative,
 * takes out of it; a choice that takes should be offered only if it can be paid, and never be the only choice).
 */
export interface SagaBeat {
	at: SagaAt;
	beat: Beat;
	items?: readonly (Partial<Record<ItemId, number>> | undefined)[];
	/** The act it belongs to, 1 to 4 (`SAGA_ACTS`). */
	act?: number;
}

/** What the game can see of a Survival run. */
export interface SagaView {
	level: number;
	night: number;
	residents: number;
	platforms: number;
	bases: number;
	firsts: ReadonlySet<string> | readonly string[];
	choices: Choices;
}

const has = (firsts: SagaView["firsts"], first: string) => (Array.isArray(firsts) ? firsts.includes(first) : (firsts as ReadonlySet<string>).has(first));
const list = (v: string | readonly string[] | undefined): readonly string[] => (v === undefined ? [] : typeof v === "string" ? [v] : v);

/** Whether a beat's time has come. Without `seen`, `after` and `afterAny` are taken as met. */
export const due = (at: SagaAt, view: SagaView, seen?: ReadonlySet<string>) =>
	(at.level === undefined || view.level >= at.level) &&
	(at.night === undefined || view.night >= at.night) &&
	(at.first === undefined || has(view.firsts, at.first)) &&
	(at.residents === undefined || view.residents >= at.residents) &&
	(at.platforms === undefined || view.platforms >= at.platforms) &&
	(at.bases === undefined || view.bases >= at.bases) &&
	Object.entries(at.chosen ?? {}).every(([key, value]) => list(value).includes(view.choices[key] ?? "")) &&
	(!seen || list(at.after).every((id) => seen.has(id))) &&
	(!seen || !at.afterAny || at.afterAny.some((id) => seen.has(id)));

/** The next Survival beat that is due and has not been told, in the order they are written. */
export const nextSagaBeat = (view: SagaView, seen: ReadonlySet<string>): SagaBeat | undefined => SURVIVAL_BEATS.find((b) => !seen.has(b.beat.id) && due(b.at, view, seen));

const is = (choices: Choices, key: string, ...values: string[]) => values.includes(choices[key] ?? "");
const always = () => true;
const card = (id: string, who: Cast, mood: Mood, says: Beat["says"], choices: StoryChoice[], delay?: number): Beat => ({ id, who, mood, says, when: always, delay, choices });
const C = SAGA_CAST;

/** The four acts of the run, for a chapter line: where each begins is a matter of which beats have been told. */
export const SAGA_ACTS: readonly { title: string; from: string }[] = [
	{ title: "The Wreck", from: "wreck" },
	{ title: "The Water", from: "wren" },
	{ title: "The Low Tide", from: "watchers" },
	{ title: "Same Day, Same Line", from: "found-vote" },
];
/** The act a run has reached, 1 to 4, from the beats told so far. */
export const sagaAct = (seen: ReadonlySet<string>): number => SAGA_ACTS.reduce((act, a, n) => (seen.has(a.from) ? n + 1 : act), 1);

/** One thing an act's line asks for, said as "label have / need", or as a name alone for a thing to be made. */
export interface ActThing {
	label: string;
	done: boolean;
}
/** What an act's line is drawn from: the run as the game sees it, and the first thing the workbench makes with what it takes. */
export interface ActView extends Pick<SagaView, "level" | "night" | "residents" | "platforms" | "bases"> {
	tool: { name: string; made: boolean; bill: readonly { label: string; have: number; need: number }[] } | null;
}
const counted = (label: string, have: number, need: number): ActThing => ({ label: `${label} ${have} / ${need}`, done: have >= need });
/** The act from which the ending's own counts are the line: before it they are in the Journal. */
export const ENDING_FROM = 3;
/** Whether the ending's counts are the line to show: from that act, or sooner for anybody who has the last level already. */
export const endingInSight = (act: number, view: Pick<SagaView, "level">) => act >= ENDING_FROM || view.level >= MAX_LEVEL;
/** What the ending waits for, each against what it takes. */
export const endingCounts = (view: Pick<SagaView, "level" | "night" | "residents" | "platforms" | "bases">): ActThing[] => [
	counted("Level", view.level, MAX_LEVEL),
	counted("People", view.residents, LARGE_BASE.residents),
	counted("Platforms", view.platforms, LARGE_BASE.platforms),
	counted("Bases", view.bases, LARGE_BASE.bases),
	counted("Nights", view.night, LARGE_BASE.nights),
];
/**
 * The next few things an act asks for. The Wreck: what the first tool takes and the tool, then a night afloat and
 * somebody to share the quay (which opens The Water). The Water: three people, five platforms, ten nights (which
 * open The Low Tide). From there, what the ending waits for.
 */
export const actGoals = (act: number, view: ActView): ActThing[] => {
	if (endingInSight(act, view)) return endingCounts(view);
	if (act === 2) return [counted("People", view.residents, 3), counted("Platforms", view.platforms, 5), counted("Nights", view.night, 10)];
	if (view.tool && !view.tool.made) return [...view.tool.bill.map((part) => counted(part.label, part.have, part.need)), { label: view.tool.name, done: false }];
	return [counted("Nights", view.night, 1), counted("People", view.residents, 1)];
};

/** How it starts: four cards in order, before the player is given the quay. The last one asks where the camp goes. */
export const SURVIVAL_OPENING: readonly Beat[] = [
	card("wreck", C.you, "sad", "The supply barge from Otto Quay's yard went down in the night with its cargo of decks. You came ashore on a hatch cover. The island has fruit, fresh water and nobody on it.", [{ label: "Sleep on the beach" }]),
	card("first-night", C.you, "sad", "After dark something came down out of the trees. You heard it before you saw it, and you ran for the sea. It followed as far as the wet sand and stopped. You trod water until it was light.", [{ label: "Wait for dawn" }]),
	card("afloat", C.you, "fine", "At first light a length of quay and one pod off the barge were turning in the shallows. You tied them to a rock and slept aboard. The {lurkers} came down again that night. They stood along the tide line until dawn. Not one of them wet a foot.", [{ label: "Stay aboard" }]),
	card("camp", C.you, "fine", "So you sleep on the water. The island still has the wood, the fruit and the stone, and by day it is quiet. Where do you keep what you gather?", [
		{ label: "All of it on the deck", note: "Remembered", set: { camp: "deck" } },
		{ label: "A day camp on the beach", note: "Remembered", set: { camp: "beach" } },
	]),
];

/**
 * Short lines for the HUD as the light goes, and through a night spent on or near the island. The first six are
 * for dusk; the rest are for when they are out.
 */
export const NIGHT_LINES: readonly string[] = [
	"The sun is on the hills. Get off the beach",
	"The birds on the island have gone quiet",
	"Long shadows. Leave the wood and go",
	"Something moved in the tree line",
	"The light is going. The water is that way",
	"You can hear them on the path down",
	"The {lurkers} are out. Get your feet wet",
	"A {lurker} is standing on the path you came down by",
	"They are between you and the trees. Not yet between you and the sea",
	"Do not look for it. Swim",
	"It stops where the sand goes dark. Get past that",
	"More of them on the rocks. They are not hurrying",
	"Nothing ashore is worth this. Go",
	"They are walking in your footprints, heel to toe",
	"One has stopped at the old camp and gone in",
	"It is not running. It does not need to. Swim",
	"The wet sand is ten strides off. Count them",
];

/** And for a night spent where one should be: afloat, looking back at the beach. The last is for dawn. */
export const WATCH_LINES: readonly string[] = [
	"Four {lurkers} on the beach. They do not sit down",
	"One has walked to the end of the sandbar. It is looking at the gap",
	"The tide is coming in and they are backing up with it",
	"They have found your footprints and are standing in them",
	"No sound from the island at all",
	"A {lurker} put one foot towards the foam and took it back",
	"One is carrying something flat. It sets it down and steps away",
	"They have laid the driftwood out in a row, longest first",
	"A wave ran further up than the rest. Every one of them stepped back together",
	"One is standing in the hollow where you slept the first night",
	"They are still there. So are you",
	"First grey in the east. The beach is emptying",
];

const home = (c: Choices) => is(c, "bramend", "logged", "quiet", "back");

/**
 * The run, in the order it tends to happen. Each comes once.
 *
 *   Act 1  The Wreck       alone: the water, the island by day, the camp that was there first
 *   Act 2  The Water       the first people, and why each came
 *   Act 3  The Low Tide    the quay is tested: a party goes ashore, the sandbar dries, a secret comes up in the scrap
 *   Act 4  Same Day        whether to be found at all, and by whom
 */
export const SURVIVAL_BEATS: readonly SagaBeat[] = [
	// ---- Act 1: The Wreck ----
	{
		act: 1,
		at: { first: "dive" },
		beat: card("dive", C.you, "fine", "The barge is on the bottom, split open. There is scrap all over the sand and shells nobody has ever picked up. You have twenty seconds of breath. Count them.", [{ label: "Go down" }]),
	},
	{
		act: 1,
		at: { first: "ashore" },
		beat: card("ashore", C.you, "fine", "By day the island is only an island. There are tracks in the sand. They come down to the tide line, every one, and turn back. Take what you came for and be afloat before the light goes.", [{ label: "Back by dusk" }]),
	},
	{
		act: 1,
		at: { night: 1 },
		beat: card("night-one", C.you, "fine", "First whole night on the deck. You counted six of them on the beach. They do not call to each other. They do not leave until the sun is up.", [{ label: "Mark the day" }], 4),
	},
	{
		act: 1,
		at: { first: "shark" },
		beat: card("shark", C.you, "sad", "A shark came up from the deep side of the wreck. It followed you to the quay and went round twice. The water is safer than the island. It is not safe.", [
			{ label: "Stay out of the deep when it is about", note: "Remembered", set: { shark: "wary" } },
			{ label: "Carry a length of pipe", note: "Remembered", set: { shark: "pipe" } },
		]),
	},
	{
		act: 1,
		at: { first: "dolphin" },
		beat: card("dolphin", C.you, "happy", "A dolphin put itself between you and the shark, and the shark left. It has been beside the quay for an hour since. It is looking at the fish in your bag.", [
			{ label: "Give it a fish", note: "1 fish · Remembered", set: { dolphin: "fed" } },
			{ label: "Keep the fish", note: "Remembered", set: { dolphin: "kept" } },
		]),
		items: [{ fish: -1 }, undefined],
	},
	{
		act: 1,
		at: { first: "hurt" },
		beat: card("hurt", C.you, "sad", "You woke on the deck and do not remember reaching it. The tide carried you out, or something in the water did. That is one life gone. There are not many.", [{ label: "Go slower" }]),
	},
	{
		act: 1,
		at: { level: 5 },
		beat: card("lamp", C.you, "fine", "There is wire and a cell in the scrap: enough for a lamp. A light would bring you home at dusk. It would also show the beach where you sleep.", [
			{ label: "Light it every night", note: "Remembered", set: { lamp: "lit" } },
			{ label: "Keep the deck dark", note: "Remembered", set: { lamp: "dark" } },
		]),
	},
	{
		act: 1,
		at: { level: 9, night: 1, first: "ashore" },
		beat: card("old-camp", C.you, "fine", "Behind the first trees there is a camp, and it is not yours. Four bunks under a tarpaulin. A stove. A table set with four tin plates, and a fifth place laid at the end where there is no chair. The plates are clean. Nothing has rusted.", [
			{ label: "Take the plates and the kettle", note: "3 scrap · Remembered", set: { oldcamp: "took" } },
			{ label: "Touch nothing", note: "Remembered", set: { oldcamp: "left" } },
		]),
		items: [{ scrap: 3 }, undefined],
	},
	{
		act: 1,
		at: { night: 3, chosen: { camp: "beach" } },
		beat: card("camp-raided", C.you, "sad", "Your camp on the beach was gone through in the night. Nothing is broken and nothing is missing. The shells are laid out along the tide line in a row, largest first.", [
			{ label: "Move everything to the deck", note: "Remembered", set: { camp: "deck" } },
			{ label: "Leave them a shell", note: "1 shell · Remembered", set: { camp: "gift" } },
		]),
		items: [undefined, { shell: -1 }],
	},

	// ---- Act 2: The Water ----
	{
		act: 2,
		at: { first: "resident" },
		beat: card("wren", C.wren, "sad", "Wren Salt. I cooked on the barge. I have been four nights on top of a rock on the far side with those things sitting round the bottom of it. They never climbed. They only waited. I am not sleeping on land again.", [
			{ label: "Take the pod. I will sleep on the quay", note: "Remembered", set: { wren: "pod" } },
			{ label: "Help me build you one", note: "Remembered", set: { wren: "built" } },
		]),
		items: [{ fish: 3 }, { wood: 4 }],
	},
	{
		act: 2,
		at: { platforms: 5, first: "resident" },
		beat: card("five-decks", C.wren, "fine", "Five decks. From the beach it must look like a street. They have started coming down before dark now, to watch us hammer.", [{ label: "Keep hammering" }]),
	},
	{
		act: 2,
		at: { first: "storm", after: "wren" },
		beat: card("storm", C.wren, "sad", "The storm had two lashings and the fruit basket. The island would have been dry and out of the wind. I notice nobody said so.", [
			{ label: "Double every lashing", note: "Remembered", set: { storm: "lashed" } },
			{ label: "Put an anchor down", note: "Remembered", set: { storm: "anchored" } },
		]),
	},
	{
		act: 2,
		at: { residents: 3 },
		beat: card("bram", C.bram, "sad", "Bram Holm, deckhand. We were three on a raft off the same barge: me, the mate, and Tam. We put in at an island north of here to sleep. One night. We are two now. Show me where to tie up.", [{ label: "Tie up here" }]),
		items: [{ scrap: 4 }],
	},
	{
		act: 2,
		at: { residents: 4, after: "bram" },
		beat: card("hesper", C.hesper, "fine", "Darrow, mate of the barge. For the log: I am ranking crew, and the quay, the pod and every deck off that wreck are the property of Otto Quay's yard. I will keep the log. You may carry on as you are.", [
			{ label: "Keep the log. I will keep the quay", note: "Remembered", set: { mate: "log" } },
			{ label: "There is one hammer. Take a turn", note: "Remembered", set: { mate: "hammer" } },
		]),
	},
	{
		act: 2,
		at: { level: 30, residents: 3, after: "bram" },
		beat: card("the-fish", C.bram, "fine", "I threw a fish into the shallows at dusk, a hand deep. One of them walked down, looked at it, looked at the water, and went back up the beach. They will not wet a foot even to eat.", [{ label: "Good" }]),
	},
	{
		act: 2,
		at: { residents: 6, after: "hesper" },
		beat: card("edda", C.edda, "fine", "Edda Mare, loss adjuster. I was aboard to value the cargo. I have had nine days on a sandbar and what I have seen is crabs. Nobody has yet shown me a monster. There is a dry island with trees on it, and you are all sleeping on oil drums.", [
			{ label: "Sit up tonight and count them yourself", note: "Remembered", set: { edda: "shown" } },
			{ label: "Sleep aboard and believe what you like", note: "Remembered", set: { edda: "told" } },
		]),
	},
	{
		act: 2,
		at: { level: 38, night: 8, after: ["the-fish", "hesper"] },
		beat: card(
			"bram-north",
			C.bram,
			"sad",
			(c) => `Tam was up the beach with the water cans when we left that island. I have not said that part before. It is two days north by skiff. I want to go and look.${is(c, "shark", "pipe") ? " I would take your pipe." : ""}`,
			[
				{ label: "Go. Be on the water by dusk, both nights", note: "Remembered", set: { bramnorth: "went" } },
				{ label: "Not while we are this few", note: "Remembered", set: { bramnorth: "stayed" } },
			],
		),
	},
	{
		act: 2,
		at: { residents: 10 },
		beat: card("ten", C.wren, "happy", "Ten of us. I have started cooking for the whole quay at one fire. Bring me the fish and I will make it go further than you can.", [{ label: "Eat together" }]),
	},

	// ---- Act 3: The Low Tide ----
	{
		act: 3,
		at: { night: 10, residents: 3 },
		beat: card(
			"watchers",
			C.wren,
			"sad",
			(c) =>
				is(c, "lamp", "dark")
					? "Come and look. They are along the whole beach tonight, shoulder to shoulder, facing us. We have never shown a light and they found us anyway. I counted forty and stopped."
					: "Come and look. They are along the whole beach tonight, shoulder to shoulder, facing the lamps. Not a sound out of them. I counted forty and stopped.",
			[
				{ label: "Light every lamp we have", note: "Remembered", set: { watchers: "lit" } },
				{ label: "Put the lights out", note: "Remembered", set: { watchers: "dark" } },
			],
		),
	},
	{
		act: 3,
		at: { night: 11, chosen: { bramnorth: "went" } },
		beat: card(
			"bram-back",
			C.bram,
			"fine",
			(c) =>
				`${is(c, "dolphin", "fed") ? "Your dolphin met the skiff off the point and came in ahead of us. " : ""}No Tam. His boots were on the beach, side by side, toes to the water. This is Pim. Pim was up the mast of a ketch aground in the bay and has been for some time. Pim has not said how long. Pim eats like a gull.`,
			[{ label: "Find Pim a bunk" }],
		),
	},
	{
		act: 3,
		at: { night: 11, chosen: { bramnorth: "stayed" } },
		beat: card("pim-door", C.wren, "fine", "A child came in on a door in the night, paddling with a tin plate. The name is Pim. Pim says the island to the north, and a ketch, and then stops saying. Bram went white when he heard which island. I have given the child two suppers.", [{ label: "Find Pim a bunk" }]),
	},
	{
		act: 3,
		at: { level: 48, night: 12, afterAny: ["bram-back", "pim-door"] },
		beat: card("pim-draws", C.pim, "fine", "This is one. Those are its hands. They went off the page so I used another page. It has not got a face at night. It has in the day. I did not look in the day.", [
			{ label: "Pin it up in the galley", note: "Remembered", set: { drawing: "pinned" } },
			{ label: "Put it in the log", note: "Remembered", set: { drawing: "logged" } },
		]),
	},
	{
		act: 3,
		at: { level: 50, night: 11, afterAny: ["bram-back", "pim-door"] },
		beat: card("radio", C.bram, "fine", "This came up in the scrap. A radio. It runs for about a minute before it dies. Last night a voice read the weather for somewhere that is not here.", [
			{ label: "Call out on it every night", note: "Remembered", set: { radio: "call" } },
			{ label: "Listen, and save the cell", note: "Remembered", set: { radio: "listen" } },
		]),
	},
	{
		act: 3,
		at: { level: 45, night: 13, after: "edda" },
		beat: card(
			"edda-ashore",
			C.edda,
			"fine",
			(c) =>
				`${
					is(c, "edda", "shown")
						? "I sat up, as asked. I saw some people standing on a beach. Nobody has shown me what they do. Nine of us are going to find out."
						: "I have nine signatures."
				} ${
					c.oldcamp ? "We are sleeping in the old camp tonight" : "There is a camp behind the first trees, with bunks and a table, and nobody in it. We are sleeping there tonight"
				} with a fire lit and the plates out, like people. By my figures the risk is a damp night.${is(c, "oldcamp", "took") ? " I will need those plates back." : ""}`,
			[
				{ label: "Wait off the beach all night with the skiff", note: "Remembered", set: { ashore: "waited" } },
				{ label: "Let them go", note: "Remembered", set: { ashore: "let" } },
			],
		),
	},
	{
		act: 3,
		at: { night: 14, after: "edda-ashore" },
		beat: card(
			"edda-back",
			C.wren,
			"sad",
			(c) =>
				is(c, "ashore", "waited")
					? "They came down the beach a little after two, all nine at a run, and you had them in the skiff before the first {lurker} reached the wet sand. Edda Mare has not said what sat down at the table. She has asked for the middle pod."
					: "They swam back between two and four, in ones and twos. Eight. A rigger called Osk was still at the table when the others ran, and would not get up. At first light the camp was empty and there were six places laid. Edda Mare carried everybody's boots home. She has asked for the middle pod.",
			[{ label: "Give her the middle pod", set: { edda: "counts" } }],
		),
	},
	{
		act: 3,
		at: { residents: 25 },
		beat: card("paz", C.paz, "sad", "I farmed ashore for thirty years, so I went to look at the soil on the island. I was back by noon. The ground behind the trees is full of holes, each about the size of a door. I will plant on the decks.", [{ label: "Plant on the decks" }]),
		items: [{ fruit: 4 }],
	},
	{
		act: 3,
		at: { level: 55, night: 16 },
		beat: card(
			"spring-tide",
			C.you,
			"sad",
			(c) =>
				`Lowest tide of the year. The sandbar has come up dry nearly to the quay, and the {lurkers} are walking out along it in single file. ${
					is(c, "storm", "anchored") ? "The anchor is holding you off the bar. " : is(c, "storm", "lashed") ? "Every lashing is doubled. None of that moves you a yard further off. " : ""
				}The gap is a rope's length and closing.`,
			[
				{ label: "Slip the shore line and drift", note: "Remembered", set: { tide: "drift" } },
				{ label: "Stay, and watch the gap", note: "Remembered", set: { tide: "held" } },
			],
		),
	},
	{
		act: 3,
		at: { night: 17, after: "spring-tide" },
		beat: card(
			"low-water",
			C.you,
			"fine",
			(c) => {
				const thing = is(c, "oldcamp", "took") ? "a tin plate. It is one of the four you took from the camp" : is(c, "camp", "gift") ? "a shell. It is the one you left them" : "a tin plate, clean, like the ones in the camp";
				return is(c, "tide", "held")
					? `The gap stopped at four yards. They stood on the end of the bar until the water came back, and went up the beach with it, backwards, facing the quay. The one in front left something on the last dry sand: ${thing}.`
					: `You drifted until first light and rowed back. Nobody slept. On the end of the bar, above the new tide line, something has been set down square: ${thing}.`;
			},
			[
				{ label: "Bring it aboard", note: "Remembered", set: { plate: "aboard" } },
				{ label: "Leave it where it is", note: "Remembered", set: { plate: "left" } },
			],
		),
	},
	{
		act: 3,
		at: { residents: 35, after: "paz" },
		beat: card(
			"paz-beans",
			C.paz,
			"happy",
			(c) =>
				`Beans up on three decks. Thirty years ashore and I never had beans by midsummer. Do not tell the soil. ${
					is(c, "ashore", "let") ? "I looked at the island from the skiff. There is one more hole behind the trees than there was. I count what is planted." : "I looked at the island from the skiff. The holes behind the trees are in rows. I know a planted field when I see one."
				}`,
			[{ label: "Say nothing to the soil" }],
		),
		items: [{ fruit: 3 }],
	},
	{
		act: 3,
		at: { level: 58, night: 15, residents: 10 },
		beat: card(
			"wren-watch",
			C.wren,
			"sad",
			(c) =>
				`I had the galley watch the night the barge went. I heard the hull knocking an hour before. I took it for the stove pipe, banked the stove and went back to my bunk. I have cooked for every one of you since${
					is(c, "wren", "pod") ? ", in the pod you gave up for me" : is(c, "wren", "built") ? ", in the pod you built with me" : ""
				}. Bram lost Tam. He ought to know whose soup he is eating.`,
			[
				{ label: "Tell him yourself. I will sit with you", note: "Remembered", set: { wrenwatch: "told" } },
				{ label: "It would have gone down either way. Keep it", note: "Remembered", set: { wrenwatch: "kept" } },
			],
		),
	},
	{
		act: 3,
		at: { first: "base" },
		beat: card(
			"second-quay",
			C.hesper,
			"happy",
			(c) =>
				is(c, "mate", "hammer")
					? "The second quay is down, out past the point. No island in sight of it. I drove the last pin myself. People slept better there the first night than they ever have here."
					: "For the log: Quay Two is down, out past the point. No island in sight of it. People slept better there the first night than they ever have here.",
			[
				{ label: "Move the houses out there", note: "Remembered", set: { base: "open" } },
				{ label: "Keep both: the wood is here", note: "Remembered", set: { base: "both" } },
			],
		),
	},
	{
		act: 3,
		at: { first: "lane" },
		beat: card("ferry", C.wren, "happy", "A rope ferry between the quays. Nobody has to swim that gap at dusk any more. The evening head count takes half as long.", [{ label: "Open the ferry" }]),
	},
	{
		act: 3,
		at: { level: 62, night: 17, after: "pim-draws" },
		beat: card(
			"pim-shell",
			C.wren,
			"fine",
			(c) => `Pim has been taking the small skiff to the end of the sandbar at dusk and leaving a shell. Every morning the shell is further up the beach, with another beside it, a size smaller.${is(c, "camp", "gift") ? " I gather the child did not invent the game." : ""}`,
			[
				{ label: "Go with Pim tomorrow. Stand in the shallows", note: "Remembered", set: { pim: "stood" } },
				{ label: "Lock up the skiff", note: "Remembered", set: { pim: "locked" } },
			],
		),
	},
	{
		act: 3,
		at: { level: 66, chosen: { wrenwatch: "told" } },
		beat: card("wren-told", C.bram, "fine", "Wren told me about the stove pipe. I did not speak to her for two days. On the third she put a bowl down in front of me and I ate it. Tam would have had seconds.", [
			{ label: "Sit down with them", set: { wrenend: "table" }, effect: { label: "One table", mood: 0.05, seconds: 180 } },
		]),
	},
	{
		act: 3,
		at: { level: 66, chosen: { wrenwatch: "kept" } },
		beat: card("wren-page", C.hesper, "fine", "For the log. A page of the galley book came up in the scrap. It has the cook's hand on it, and the hour, and the words 'stove pipe again'. The crew is entitled to hear it.", [
			{ label: "Let Wren read it out herself, at supper", note: "Remembered", set: { wrenend: "table" }, effect: { label: "One table", mood: 0.05, seconds: 180 } },
			{ label: "Burn the page", note: "Remembered", set: { wrenend: "apart" } },
		]),
	},
	{
		act: 3,
		at: { level: 68, chosen: { bramnorth: "went" }, after: "bram-back" },
		beat: card("bram-rope", C.bram, "sad", "I cut the rope. Tam was thirty yards up the sand with the water cans and those things were between us. Darrow gave the order and I had the knife. Her log says lost overboard. Pim was up that mast the whole time and saw it. Pim holds my hand at the head count anyway.", [
			{ label: "Write it in the log as it happened", note: "Remembered", set: { bramend: "logged" } },
			{ label: "Leave the log. You went back", note: "Remembered", set: { bramend: "quiet" } },
		]),
	},
	{
		act: 3,
		at: { level: 68, chosen: { bramnorth: "stayed" }, after: "pim-door" },
		beat: card("bram-goes", C.bram, "sad", "I should have gone when I asked. I cut the rope on that beach. Darrow gave the order, I had the knife, and Tam was thirty yards off with the water cans. The child came from there on a door. I am going north now.", [
			{ label: "Take the skiff and the lamp", note: "Remembered", set: { bramend: "sent" } },
			{ label: "We cannot spare you", note: "Remembered", set: { bramend: "kept" } },
		]),
	},
	{
		act: 3,
		at: { level: 70, chosen: { pim: "stood" } },
		beat: card("pim-night", C.pim, "fine", "It came down and looked at the shell. Then it looked at me. Then it looked at you, for longer. I think it knows you from before the quay. I think that is why it comes to the same place.", [{ label: "Take Pim home", set: { pimend: "trusts" } }]),
	},
	{
		act: 3,
		at: { level: 70, chosen: { pim: "locked" } },
		beat: card("pim-out", C.wren, "sad", "Pim took the door instead. We found the child at first light, asleep on the end of the bar, above the tide line. Not a mark. The shells were in a ring round the door, largest first. Pim draws with the page turned away from us now.", [
			{ label: "Unlock the skiff", set: { pimend: "hides" } },
		]),
	},
	{
		act: 3,
		at: { level: 72, chosen: { wrenend: "apart" } },
		beat: card("wren-apart", C.wren, "sad", "Darrow read it out from memory. She has a good memory. I cook for myself now. The fire is there if anybody wants it. I notice nobody has said they do.", [
			{ label: "Leave her the fire", effect: { label: "Two fires", mood: -0.04, seconds: 180 } },
		]),
	},
	{
		act: 3,
		at: { level: 76, night: 20, after: "radio" },
		beat: card(
			"radio-voice",
			C.you,
			"fine",
			(c) =>
				is(c, "radio", "call")
					? "Somebody answered the radio. A voice asked for your position and you gave it. It asked how many you were and you gave that. Then it asked how many places were laid. You switched it off."
					: "The radio again, between forecasts. A voice reading names, slowly, with the rank after each. The barge's crew. Yours was on it. Then: all hands. Then the weather for somewhere that is not here.",
			[{ label: "Write it down" }],
		),
	},
	{
		act: 3,
		at: { level: 82, chosen: { bramend: "sent" } },
		beat: card("bram-return", C.bram, "fine", "Back. There is a camp on that island the same as the one here. Four bunks. A table laid. Tam's boots were inside the door, side by side, cleaned. I left them where they were. I counted the places at the table and I will not say the number.", [
			{ label: "Count him back in", set: { bramend: "back" } },
		]),
	},
	{
		act: 3,
		at: { level: 82, chosen: { bramend: "kept" } },
		beat: card("bram-gone", C.wren, "sad", "Bram's pod is empty and the small skiff is gone. He chalked the head count on his door before he went. His own name is not on it. Pim has been told he is fishing.", [{ label: "Leave the chalk", set: { bramend: "gone" } }]),
	},

	// ---- Act 4: Same Day, Same Line ----
	{
		act: 4,
		at: { level: 85, residents: 30, after: "hesper" },
		beat: card(
			"found-vote",
			C.hesper,
			"fine",
			(c) =>
				`${is(c, "mate", "hammer") ? "I have hammered half of this, so hear me out." : "For the log."} A plane flies that line every week. The yard owes this crew eleven months' wages and I mean to be found and collect them. ${
					is(c, "edda", "counts") ? "Mare says a place that is found gets visitors, and visitors will want to walk on the island. She would know." : "Mare says a place that is found gets visitors, and visitors go ashore."
				} Which is it to be?`,
			[
				{ label: "Be found. People have families", note: "Remembered", set: { found: "yes" } },
				{ label: "Stay lost", note: "Remembered", set: { found: "no" } },
				{ label: "Put it to the whole quay", note: "Remembered", set: { found: "vote" } },
			],
		),
	},
	{
		act: 4,
		at: { level: 90 },
		beat: card(
			"engine",
			C.wren,
			"fine",
			(c) =>
				`An engine, high up, going east. It did not turn. That is the fourth week running, same day, same line. Somebody flies over us and does not look down.${
					is(c, "found", "no") ? " You said that suits us. I notice Darrow has been saving red paint." : is(c, "found", "vote") ? " The quay voted last night. It was not close." : ""
				}`,
			[
				{ label: "Paint the decks so they have to", note: "Remembered", set: { signal: "decks" } },
				{ label: "Burn a fire on the island at noon", note: "Remembered", set: { signal: "fire" } },
				{ label: "Let it fly over", note: "Remembered", set: { signal: "none" } },
			],
		),
	},
	{
		act: 4,
		at: { level: 96, night: 28 },
		beat: card(
			"last-night",
			C.you,
			"fine",
			(c) =>
				`${is(c, "base", "open") ? "Everybody is asleep out past the point. You have rowed back to the old quay alone, to look. " : "Everybody is asleep on the water. "}${
					is(c, "watchers", "lit") ? "Every lamp is lit, as it has been since the night they lined the beach. " : is(c, "watchers", "dark") ? "No lamps, as it has been since the night they lined the beach. " : ""
				}The {lurkers} are along the tide line. In all these nights not one of them has sat down. Tonight they are all sitting. Each has something set on the sand in front of it. From here it looks like a plate.`,
			[{ label: "Sit up with them" }],
			6,
		),
	},
];

/** Whether the run is over: level 100 and a large base. */
export const sagaComplete = (view: SagaView) => view.level >= MAX_LEVEL && endingWaits(view).length === 0;

/** What the ending still waits for once level 100 is reached, each as a short line; empty when it is time. */
export const endingWaits = (view: SagaView): string[] =>
	[
		view.residents < LARGE_BASE.residents && `House ${LARGE_BASE.residents} people (${view.residents})`,
		view.platforms < LARGE_BASE.platforms && `Float ${LARGE_BASE.platforms} platforms (${view.platforms})`,
		view.bases < LARGE_BASE.bases && "Found a second base",
		view.night < LARGE_BASE.nights && `Last ${LARGE_BASE.nights} nights (${view.night})`,
	].filter((line): line is string => Boolean(line));

/** Who is behind the survivor when the camera rolls, as two sentences: one for the cook, one for the deckhand and the child. */
const inShot = (c: Choices): string[] => [
	is(c, "wrenend", "apart") ? "Wren Salt is watching from the galley door." : "Wren Salt has brought the pot and the long ladle.",
	is(c, "bramend", "gone", "kept")
		? `There is a gap on your left about the width of Bram Holm. ${is(c, "pimend", "hides") ? "Pim is behind the water butt, drawing." : "Pim is standing in it."}`
		: `Bram Holm is on your left${is(c, "pimend", "hides") ? ". Pim is behind the water butt, drawing." : " with Pim on his shoulders."}`,
];

/**
 * How it ends: eight cards in order, then `CLOSING_LINE`. The first three are the mail plane's; the press launch
 * ties up before the fourth. What is answered on camera (`shot`, `told`, `owed`, `said`) is what is remembered after.
 */
export const ENDING: readonly Beat[] = [
	card(
		"sighting",
		C.you,
		"happy",
		(c) =>
			is(c, "signal", "fire")
				? "The engine again, same day, same line. This time it tipped a wing over the smoke and came round. A seaplane. It is circling the quay."
				: is(c, "signal", "decks")
					? "The engine again, same day, same line. This time it tipped a wing over the painted decks and came round. A seaplane. It is circling the quay."
					: is(c, "signal", "none")
						? "The engine again, same day, same line. Darrow had every red blanket on the quay pegged out in a row. It tipped a wing and came round. A seaplane. It is circling the quay."
						: "The engine again, same day, same line. This time it tipped a wing and came round. A seaplane. It is circling the quay.",
		[{ label: "Wave it down" }],
	),
	card(
		"contact",
		C.noor,
		"fine",
		(c) =>
			`Noor Lind, mail run. That barge was written off with all hands. ${
				is(c, "radio", "call") ? "Somebody has been calling on the weather band every night for months. The coastguard filed it under pranks." : "I have flown this line every week since and never looked down."
			} How many of you are there?`,
		[{ label: "Count them for her" }],
	),
	card("the-island", C.noor, "fine", "I do not follow. There is a whole island right there, with trees on it, and you are all living on drums.", [
		{ label: "Stay until dark and watch the beach", note: "Remembered", set: { noor: "shown" } },
		{ label: "We like the water", note: "Remembered", set: { noor: "spared" } },
	]),
	card(
		"segment",
		C.rui,
		"happy",
		(c) =>
			`Rui Sato, The Daily Tide. Noor Lind's photographs are on every front page ashore${is(c, "noor", "shown") ? ", and she will not say what she saw on the beach" : ""}. We would like to film a segment. Ten minutes, on the quay, in your own words.${
				is(c, "drawing", "pinned") ? " My cameraman has seen the drawing in your galley. He would like it taken down before he sets up." : ""
			}`,
		[{ label: "Set up on the quay" }],
	),
	card("in-shot", C.you, "fine", (c) => `Rui Sato wants people behind you for the shot. ${inShot(c).join(" ")} Edda Mare has counted everybody twice.`, [
		{ label: "Everybody in the shot", note: "Remembered", set: { shot: "all" } },
		{ label: "Only you. The rest are not for the Mainland to look at", note: "Remembered", set: { shot: "alone" } },
	]),
	card("question-one", C.rui, "fine", "We are rolling. Start with the obvious one. There was land a short swim away the whole time. Why did you build on the water?", [
		{ label: "Tell them what walks the island at night", note: "Remembered", set: { told: "island" } },
		{ label: "Say the sea had everything you needed", note: "Remembered", set: { told: "sea" } },
	]),
	card(
		"question-yard",
		C.hesper,
		"fine",
		(c) =>
			`${is(c, "mate", "hammer") ? "Darrow, mate of the barge. I drove a fair few of these pins, so I will say it kindly." : "Darrow, mate of the barge, for the record."} Every deck in this shot is the property of Otto Quay's yard, and the yard has not been paid.`,
		[
			{ label: "The yard can come and unbolt them", note: "Remembered", set: { owed: "keep" } },
			{ label: "Otto Quay will be paid, deck by deck", note: "Remembered", set: { owed: "pay" } },
		],
	),
	card("question-two", C.rui, "happy", "Last one. There are people watching this in flats ashore, with rent due. What do you say to them?", [
		{ label: "It takes one quay and one pod", note: "Remembered", set: { said: "anyone" } },
		{ label: "Come and see it before you decide", note: "Remembered", set: { said: "visit" } },
		{ label: "We are not coming back", note: "Remembered", set: { said: "staying" } },
	]),
];

export const CLOSING_LINE: string = "Rumours spread around the world, and people began building floating communities of their own.";

/** The last card of Survival, as story.ts words an ending. The closing line is always last. */
export const survivalEnding = (choices: Choices, days: number, residents: number): Ending => {
	const c = choices;
	const told = is(c, "told", "island") ? "You told the cameras what walks the island at night. The segment ran uncut." : "You told the cameras the sea had everything. You did not say what the island had.";
	const beside = is(c, "shot", "alone")
		? `You stood alone on the quay for the camera. ${residents} people watched from behind it.`
		: `${is(c, "wrenend", "apart") ? "Wren Salt watched from the galley door." : "Wren Salt stood beside you with the ladle."} ${
				is(c, "bramend", "gone", "kept") ? "Bram Holm was not in the shot. Pim stood where he would have." : home(c) ? "Bram Holm stood on your other side with Pim on his shoulders." : "Bram Holm stood on your other side."
			}`;
	const owed = is(c, "owed", "pay") ? "You said on camera that Otto Quay would be paid, deck by deck." : is(c, "owed", "keep") ? "You said on camera that Otto Quay could come and unbolt his decks." : "";
	const said = is(c, "said", "staying") ? "Asked when you were coming home, you said you were home." : is(c, "said", "visit") ? "You told them to come and see it first. Boats began arriving within the week." : "You told them it takes one quay and one pod.";
	const plate = is(c, "plate", "aboard") ? "The tin plate is on a shelf in the galley. Nobody eats off it." : is(c, "ashore", "let") ? "Nobody filmed the old camp. There are six places laid there." : "";
	const dolphin = is(c, "dolphin", "fed") ? "The dolphin followed the camera boat out and back." : "";
	return { title: "Found", lines: [`Day ${days} · ${residents} aboard`, told, beside, owed, said, plate, dolphin, CLOSING_LINE].filter(Boolean) };
};

/** A sentence or two about the survivor for `mayorOpening`, from what was chosen. Never names the creature. */
export const survivorDetail = (choices: Choices): string => {
	const told = is(choices, "told", "island")
		? "They told the cameras what walks that island at night. Nobody ashore believed it, and nobody has gone to check."
		: is(choices, "told", "sea")
			? "Asked why not the island, they said the sea had everything. They never did say what the island had."
			: is(choices, "watchers", "lit") || is(choices, "lamp", "lit")
				? "They kept a lamp lit on that quay every night."
				: is(choices, "dolphin", "fed")
					? "They fed a dolphin off the quay and it never left."
					: "They never once slept ashore.";
	const owed = is(choices, "owed", "keep") ? " My own mate told the camera every deck was mine, and was told I could come and unbolt them. I have not gone." : is(choices, "owed", "pay") ? " They said on camera I would be paid deck by deck. So far I have been paid in shells." : "";
	return told + owed;
};

/** What the survivor chose along the way, each as a short line. */
export const sagaRemembered = (choices: Choices): string[] => {
	const tables: [string, Record<string, string>][] = [
		["camp", { deck: "Keeps everything on the deck", beach: "Keeps a day camp on the beach", gift: "Leaves a shell on the beach each night" }],
		["shark", { wary: "Stays out of the deep when the shark is about", pipe: "Carries a length of pipe for the shark" }],
		["dolphin", { fed: "Fed the dolphin", kept: "Kept the fish from the dolphin" }],
		["lamp", { lit: "Lights a lamp every night", dark: "Keeps the deck dark" }],
		["oldcamp", { took: "Took the plates from the old camp", left: "Left the old camp as it was" }],
		["wren", { pod: "Gave Wren Salt the pod", built: "Built Wren Salt a pod of her own" }],
		["storm", { lashed: "Doubled every lashing after the storm", anchored: "Put an anchor down after the storm" }],
		["mate", { log: "Left the log to Hesper Darrow", hammer: "Handed Hesper Darrow the hammer" }],
		["edda", { shown: "Had Edda Mare sit up and count them", told: "Let Edda Mare believe what she liked", counts: "Edda Mare takes the evening head count" }],
		["bramnorth", { went: "Sent Bram Holm north to look for Tam", stayed: "Kept Bram Holm from going north" }],
		["watchers", { lit: "Lit every lamp the night they lined the beach", dark: "Put the lights out the night they lined the beach" }],
		["drawing", { pinned: "Pinned Pim's drawing up in the galley", logged: "Put Pim's drawing in the log" }],
		["radio", { call: "Calls out on the radio every night", listen: "Listens to the radio and saves the cell" }],
		["ashore", { waited: "Waited off the beach for the party in the old camp", let: "Let nine people sleep in the old camp. Eight came back" }],
		["tide", { drift: "Slipped the line and drifted on the lowest tide", held: "Stayed and watched the gap on the lowest tide" }],
		["plate", { aboard: "Brought aboard what was left on the sandbar", left: "Left it on the sandbar" }],
		["wrenend", { table: "The whole quay eats at Wren Salt's fire", apart: "Wren Salt cooks for herself" }],
		["wrenwatch", { told: "Sat with Wren Salt while she told Bram", kept: "Told Wren Salt to keep the galley watch to herself" }],
		["bramend", { logged: "Wrote the cut rope into the log", quiet: "Left the log as the mate wrote it", sent: "Bram Holm has gone north with the skiff", kept: "Told Bram Holm he could not be spared", back: "Bram Holm came back from the north", gone: "Bram Holm left in the night" }],
		["pim", { stood: "Stood in the shallows with Pim at dusk", locked: "Locked the skiff away from Pim" }],
		["pimend", { trusts: "Pim shows you every drawing", hides: "Pim draws with the page turned away" }],
		["base", { open: "Moved the houses to the open-water quay", both: "Kept both quays" }],
		["found", { yes: "Chose to be found", no: "Chose to stay lost", vote: "Put being found to the whole quay" }],
		["signal", { decks: "Painted the decks for the mail plane", fire: "Burned a noon fire for the mail plane", none: "Let the mail plane fly over" }],
		["noor", { shown: "Showed Noor Lind the beach after dark", spared: "Told Noor Lind you like the water" }],
		["shot", { all: "Had everybody in the shot", alone: "Faced the camera alone" }],
		["told", { island: "Told the cameras what walks the island", sea: "Told the cameras the sea had everything" }],
		["owed", { keep: "Told Otto Quay to come and unbolt his decks", pay: "Promised Otto Quay his price, deck by deck" }],
		["said", { anyone: "Said it takes one quay and one pod", visit: "Said come and see it first", staying: "Said you are not coming back" }],
	];
	return tables.map(([key, table]) => table[choices[key] ?? ""]).filter((line): line is string => Boolean(line));
};

/**
 * Mayor mode's first card, before Otto's own founding beat: why there are suddenly floating towns. With a
 * survivor it is theirs by name; without, it is somebody's. `detail` is a sentence or two (`survivorDetail`).
 */
export const mayorOpening = (survivor?: { name: string; days: number; residents: number; detail: string }): Beat => ({
	id: "inspired",
	who: C.otto,
	mood: "happy",
	says: survivor
		? `${survivor.name} lasted ${survivor.days} days on a length of quay off my barge, and had ${survivor.residents} people aboard when the mail plane found them. ${survivor.detail} The Daily Tide filmed ten minutes of it. Now every yard on the coast is building quays, and the people buying them want whole towns.`
		: "Somebody lasted a year on a length of quay off one of my barges, with an island a short swim away they would not sleep on. The Daily Tide filmed ten minutes of it. Now every yard on the coast is building quays, and the people buying them want whole towns.",
	when: (v) => v.rank === 0 && v.houses === 0,
	choices: [{ label: "Show me the quay", news: "After the segment" }],
});
