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
 *   base      each base founded after the first           beat      each story card answered
 *   lane      each lane opened between two bases          ashore    each trip ashore ended back on the water by dark
 */
export const XP: Record<string, number> = { harvest: 2, eat: 1, build: 25, upgrade: 30, resident: 40, night: 60, dolphin: 15, shark: 20, base: 400, beat: 4, lane: 150, ashore: 10 };

/**
 * The level at which the Supplier will sell each thing to a colonist: what a lone pair of hands can raise first, then
 * what takes a few people, then what takes a town. Anything not listed is sold from the start.
 */
export const UNLOCK_AT: Record<string, number> = {
	street: 2, fish: 2, farm: 3, grass: 3, solar: 5, kelp: 6, upper: 8, habitat: 8, comms: 10, coral: 10, mine: 12,
	drones: 15, wind: 15, foundation: 18, factory: 20, school: 25, clinic: 30, lighthouse: 30, port: 35, station: 40,
	aquarium: 40, base: 40, lane: 45, rig: 45, hall: 50,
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
 * A worked run (counts are running totals; `bases` counts those founded after the first; the cards of the first
 * night are the four opening ones and three firsts):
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

/** Who speaks in Survival. `you` is the survivor's own log: swap in the player's name if there is one. */
export const SAGA_CAST = {
	you: { id: 8001, name: "You", job: "Survivor" },
	wren: { id: 8002, name: "Wren Salt", job: "Barge Cook" },
	bram: { id: 8003, name: "Bram Holm", job: "Deckhand" },
	paz: { id: 8004, name: "Paz Reyes", job: "Farmer" },
	noor: { id: 8005, name: "Noor Lind", job: "Mail Pilot" },
	rui: { id: 7003, name: "Rui Sato", job: "The Daily Tide" },
	otto: { id: 9001, name: "Otto Quay", job: "Supplier" },
} as const satisfies Record<string, Cast>;

/** The firsts a beat can wait on. The game reports each once, when it happens. */
export type First = "dive" | "ashore" | "shark" | "dolphin" | "hurt" | "resident" | "storm" | "base" | "lane";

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
	/** What must already have been chosen. */
	chosen?: Choices;
}

/**
 * A Survival beat: a card as story.ts has them, and when it comes. `beat.when` is always true: `at` decides.
 * `items`, when given, runs beside `beat.choices`: what picking each one puts in the inventory (or, negative,
 * takes out of it; a choice that takes should be offered only if it can be paid).
 */
export interface SagaBeat {
	at: SagaAt;
	beat: Beat;
	items?: readonly (Partial<Record<ItemId, number>> | undefined)[];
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

/** Whether a beat's time has come. */
export const due = (at: SagaAt, view: SagaView) =>
	(at.level === undefined || view.level >= at.level) &&
	(at.night === undefined || view.night >= at.night) &&
	(at.first === undefined || has(view.firsts, at.first)) &&
	(at.residents === undefined || view.residents >= at.residents) &&
	(at.platforms === undefined || view.platforms >= at.platforms) &&
	Object.entries(at.chosen ?? {}).every(([key, value]) => view.choices[key] === value);

/** The next Survival beat that is due and has not been told, in the order they are written. */
export const nextSagaBeat = (view: SagaView, seen: ReadonlySet<string>): SagaBeat | undefined => SURVIVAL_BEATS.find((b) => !seen.has(b.beat.id) && due(b.at, view));

const is = (choices: Choices, key: string, ...values: string[]) => values.includes(choices[key] ?? "");
const always = () => true;
const card = (id: string, who: Cast, mood: Mood, says: Beat["says"], choices: StoryChoice[], delay?: number): Beat => ({ id, who, mood, says, when: always, delay, choices });
const C = SAGA_CAST;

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

/** Short lines for the HUD as the light goes, and through a night spent on or near the island. */
export const NIGHT_LINES: readonly string[] = [
	"The sun is on the hills. Get off the beach",
	"The birds on the island have gone quiet",
	"Long shadows. Leave the wood and go",
	"Something moved in the tree line",
	"The light is going. The water is that way",
	"You can hear them on the path down",
	"The {lurkers} are out. Get your feet wet",
	"A {lurker} is standing where you left your pile",
	"They are between you and the trees. Not yet between you and the sea",
	"Do not look for it. Swim",
	"It stops where the sand goes dark. Get past that",
	"More of them on the rocks. They are not hurrying",
	"Nothing ashore is worth this. Go",
];

/** And for a night spent where one should be: afloat, looking back at the beach. */
export const WATCH_LINES: readonly string[] = [
	"Four {lurkers} on the beach. They do not sit down",
	"One has walked to the end of the sandbar. It is looking at the gap",
	"The tide is coming in and they are backing up with it",
	"They have found your footprints and are standing in them",
	"No sound from the island at all",
	"A {lurker} put one foot towards the foam and took it back",
	"They are still there. So are you",
	"First grey in the east. The beach is emptying",
];

/** The run, in the order it tends to happen. Each comes once. */
export const SURVIVAL_BEATS: readonly SagaBeat[] = [
	{
		at: { first: "dive" },
		beat: card("dive", C.you, "fine", "The barge is on the bottom, split open. There is scrap all over the sand and shells nobody has ever picked up. You have twenty seconds of breath. Count them.", [{ label: "Go down" }]),
	},
	{
		at: { first: "ashore" },
		beat: card("ashore", C.you, "fine", "By day the island is only an island. There are tracks in the sand. They come down to the tide line, every one, and turn back. Take what you came for and be afloat before the light goes.", [{ label: "Back by dusk" }]),
	},
	{
		at: { night: 1 },
		beat: card("night-one", C.you, "fine", "First whole night on the deck. You counted six of them on the beach. They do not call to each other. They do not leave until the sun is up.", [{ label: "Mark the day" }], 4),
	},
	{
		at: { first: "shark" },
		beat: card("shark", C.you, "sad", "A shark came up from the deep side of the wreck. It followed you to the quay and went round twice. The water is safer than the island. It is not safe.", [
			{ label: "Stay out of the deep when it is about", note: "Remembered", set: { shark: "wary" } },
			{ label: "Carry a length of pipe", note: "Remembered", set: { shark: "pipe" } },
		]),
	},
	{
		at: { first: "dolphin" },
		beat: card("dolphin", C.you, "happy", "A dolphin put itself between you and the shark, and the shark left. It has been beside the quay for an hour since. It is looking at the fish in your bag.", [
			{ label: "Give it a fish", note: "1 fish · Remembered", set: { dolphin: "fed" } },
			{ label: "Keep the fish", note: "Remembered", set: { dolphin: "kept" } },
		]),
		items: [{ fish: -1 }, undefined],
	},
	{
		at: { first: "hurt" },
		beat: card("hurt", C.you, "sad", "You woke on the deck and do not remember reaching it. The tide carried you out, or something in the water did. That is one life gone. There are not many.", [{ label: "Go slower" }]),
	},
	{
		at: { level: 5 },
		beat: card("lamp", C.you, "fine", "There is wire and a cell in the scrap: enough for a lamp. A light would bring you home at dusk. It would also show the beach where you sleep.", [
			{ label: "Light it every night", note: "Remembered", set: { lamp: "lit" } },
			{ label: "Keep the deck dark", note: "Remembered", set: { lamp: "dark" } },
		]),
	},
	{
		at: { night: 3, chosen: { camp: "beach" } },
		beat: card("camp-raided", C.you, "sad", "Your camp on the beach was gone through in the night. Nothing is broken and nothing is missing. The shells are laid out along the tide line in a row, largest first.", [
			{ label: "Move everything to the deck", note: "Remembered", set: { camp: "deck" } },
			{ label: "Leave them a shell", note: "1 shell · Remembered", set: { camp: "gift" } },
		]),
		items: [undefined, { shell: -1 }],
	},
	{
		at: { first: "resident" },
		beat: card("wren", C.wren, "sad", "Wren Salt. I cooked on the barge. I have been four nights on top of a rock on the far side with those things sitting round the bottom of it. They never climbed. They only waited. I am not sleeping on land again.", [
			{ label: "Take the pod. I will sleep on the quay", note: "Remembered", set: { wren: "pod" } },
			{ label: "Help me build you one", note: "Remembered", set: { wren: "built" } },
		]),
		items: [{ fish: 3 }, { wood: 4 }],
	},
	{
		at: { platforms: 5, first: "resident" },
		beat: card("five-decks", C.wren, "fine", "Five decks. From the beach it must look like a street. They have started coming down before dark now, to watch us hammer.", [{ label: "Keep hammering" }]),
	},
	{
		at: { first: "storm" },
		beat: card("storm", C.wren, "sad", "The storm had two lashings and the fruit basket. The island would have been dry and out of the wind. I notice nobody said so.", [
			{ label: "Double every lashing", note: "Remembered", set: { storm: "lashed" } },
			{ label: "Put an anchor down", note: "Remembered", set: { storm: "anchored" } },
		]),
	},
	{
		at: { residents: 3 },
		beat: card("bram", C.bram, "sad", "Bram Holm. We were three on a raft off the same barge. We put in at an island north of here to sleep. One night. We are two now. Show me where to tie up.", [{ label: "Tie up here" }]),
		items: [{ scrap: 4 }],
	},
	{
		at: { level: 30, residents: 3 },
		beat: card("the-fish", C.bram, "fine", "I threw a fish into the shallows at dusk, a hand deep. One of them walked down, looked at it, looked at the water, and went back up the beach. They will not wet a foot even to eat.", [{ label: "Good" }]),
	},
	{
		at: { residents: 10 },
		beat: card("ten", C.wren, "happy", "Ten of us. I have started cooking for the whole quay at one fire. Bring me the fish and I will make it go further than you can.", [{ label: "Eat together" }]),
	},
	{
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
		at: { level: 50 },
		beat: card("radio", C.bram, "fine", "This came up in the scrap. A radio. It runs for about a minute before it dies. Last night a voice read the weather for somewhere that is not here.", [
			{ label: "Call out on it every night", note: "Remembered", set: { radio: "call" } },
			{ label: "Listen, and save the cell", note: "Remembered", set: { radio: "listen" } },
		]),
	},
	{
		at: { residents: 25 },
		beat: card("paz", C.paz, "sad", "I farmed ashore for thirty years, so I went to look at the soil on the island. I was back by noon. The ground behind the trees is full of holes, each about the size of a door. I will plant on the decks.", [{ label: "Plant on the decks" }]),
		items: [{ fruit: 4 }],
	},
	{
		at: { first: "base" },
		beat: card("second-quay", C.bram, "happy", "The second quay is down, out past the point. No island in sight of it. People slept better there the first night than they have ever slept here.", [
			{ label: "Move the houses out there", note: "Remembered", set: { base: "open" } },
			{ label: "Keep both: the wood is here", note: "Remembered", set: { base: "both" } },
		]),
	},
	{
		at: { first: "lane" },
		beat: card("ferry", C.wren, "happy", "A rope ferry between the quays. Nobody has to swim that gap at dusk any more. Bram has stopped counting heads every evening.", [{ label: "Open the ferry" }]),
	},
	{
		at: { level: 90 },
		beat: card("engine", C.wren, "fine", "An engine, high up, going east. It did not turn. That is the fourth week running, same day, same line. Somebody flies over us and does not look down.", [
			{ label: "Paint the decks so they have to", note: "Remembered", set: { signal: "decks" } },
			{ label: "Burn a fire on the island at noon", note: "Remembered", set: { signal: "fire" } },
		]),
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

/**
 * How it ends: six cards in order, then `CLOSING_LINE`. What is answered on the last two (`told`, `said`) is what
 * the Mayor opening remembers.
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
					: "The engine again, same day, same line. This time it tipped a wing and came round. A seaplane. It is circling the quay.",
		[{ label: "Wave it down" }],
	),
	card("contact", C.noor, "fine", "Noor Lind, mail run. That barge was written off with all hands. I have flown this line every week since and never looked down. How many of you are there?", [{ label: "Count them for her" }]),
	card("the-island", C.noor, "fine", "I do not follow. There is a whole island right there, with trees on it, and you are all living on drums.", [
		{ label: "Stay until dark and watch the beach", note: "Remembered", set: { noor: "shown" } },
		{ label: "We like the water", note: "Remembered", set: { noor: "spared" } },
	]),
	card(
		"segment",
		C.rui,
		"happy",
		(c) =>
			is(c, "noor", "shown")
				? "Rui Sato, The Daily Tide. Noor Lind's photographs are on every front page ashore, and she will not say what she saw on the beach. We would like to film a segment. Ten minutes, on the quay, in your own words."
				: "Rui Sato, The Daily Tide. Noor Lind's photographs are on every front page ashore. We would like to film a segment. Ten minutes, on the quay, in your own words.",
		[{ label: "Set up on the quay" }],
	),
	card("question-one", C.rui, "fine", "We are rolling. Start with the obvious one. There was land a short swim away the whole time. Why did you build on the water?", [
		{ label: "Tell them what walks the island at night", note: "Remembered", set: { told: "island" } },
		{ label: "Say the sea had everything you needed", note: "Remembered", set: { told: "sea" } },
	]),
	card("question-two", C.rui, "happy", "Last one. There are people watching this in flats ashore, with rent due. What do you say to them?", [
		{ label: "It takes one quay and one pod", note: "Remembered", set: { said: "anyone" } },
		{ label: "Come and see it before you decide", note: "Remembered", set: { said: "visit" } },
		{ label: "We are not coming back", note: "Remembered", set: { said: "staying" } },
	]),
];

export const CLOSING_LINE: string = "Rumours spread all over the world of communities starting their own floating communities.";

/** The last card of Survival, as story.ts words an ending. The closing line is always last. */
export const survivalEnding = (choices: Choices, days: number, residents: number): Ending => {
	const told = is(choices, "told", "island") ? "You told the cameras what walks the island at night. The segment ran uncut." : "You told the cameras the sea had everything. You did not say what the island had.";
	const said = is(choices, "said", "staying") ? "Asked when you were coming home, you said you were home." : is(choices, "said", "visit") ? "You told them to come and see it first. Boats began arriving within the week." : "You told them it takes one quay and one pod.";
	const dolphin = is(choices, "dolphin", "fed") ? "The dolphin followed the camera boat out and back." : "";
	return { title: "Found", lines: [`Day ${days} · ${residents} aboard`, told, said, dolphin, CLOSING_LINE].filter(Boolean) };
};

/** One sentence about the survivor for `mayorOpening`, from what was chosen. Never names the creature. */
export const survivorDetail = (choices: Choices): string =>
	is(choices, "told", "island")
		? "They told the cameras what walks that island at night. Nobody ashore believed it, and nobody has gone to check."
		: is(choices, "told", "sea")
			? "Asked why not the island, they said the sea had everything. They never did say what the island had."
			: is(choices, "watchers", "lit") || is(choices, "lamp", "lit")
				? "They kept a lamp lit on that quay every night."
				: is(choices, "dolphin", "fed")
					? "They fed a dolphin off the quay and it never left."
					: "They never once slept ashore.";

/** What the survivor chose along the way, each as a short line. */
export const sagaRemembered = (choices: Choices): string[] => {
	const tables: [string, Record<string, string>][] = [
		["camp", { deck: "Keeps everything on the deck", beach: "Keeps a day camp on the beach", gift: "Leaves a shell on the beach each night" }],
		["shark", { wary: "Stays out of the deep when the shark is about", pipe: "Carries a length of pipe for the shark" }],
		["dolphin", { fed: "Fed the dolphin", kept: "Kept the fish from the dolphin" }],
		["lamp", { lit: "Lights a lamp every night", dark: "Keeps the deck dark" }],
		["wren", { pod: "Gave Wren Salt the pod", built: "Built Wren Salt a pod of her own" }],
		["storm", { lashed: "Doubled every lashing after the storm", anchored: "Put an anchor down after the storm" }],
		["watchers", { lit: "Lit every lamp the night they lined the beach", dark: "Put the lights out the night they lined the beach" }],
		["radio", { call: "Calls out on the radio every night", listen: "Listens to the radio and saves the cell" }],
		["base", { open: "Moved the houses to the open-water quay", both: "Kept both quays" }],
		["signal", { decks: "Painted the decks for the mail plane", fire: "Burned a noon fire for the mail plane" }],
		["noor", { shown: "Showed Noor Lind the beach after dark", spared: "Told Noor Lind you like the water" }],
		["told", { island: "Told the cameras what walks the island", sea: "Told the cameras the sea had everything" }],
		["said", { anyone: "Said it takes one quay and one pod", visit: "Said come and see it first", staying: "Said you are not coming back" }],
	];
	return tables.map(([key, table]) => table[choices[key] ?? ""]).filter((line): line is string => Boolean(line));
};

/**
 * Mayor mode's first card, before Otto's own founding beat: why there are suddenly floating towns. With a
 * survivor it is theirs by name; without, it is somebody's. `detail` is one sentence (`survivorDetail`).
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
