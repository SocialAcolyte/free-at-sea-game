/**
 * What can be gathered and what it buys: the things of the sea and the shore, what each build is made of, and the
 * lines said as the light goes on the island. Nothing here draws, keeps time or touches the page.
 *
 * Text that names the island's creature says `{lurker}` or `{lurkers}` (`{Lurker}`, `{Lurkers}` to open a
 * sentence): pass every line through `named` with whatever it ends up being called.
 */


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

/** Puts the creature's name into a line. */
export const named = (text: string, lurker = "lurker", lurkers = `${lurker}s`) => {
	const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
	return text.replaceAll("{lurkers}", lurkers).replaceAll("{lurker}", lurker).replaceAll("{Lurkers}", cap(lurkers)).replaceAll("{Lurker}", cap(lurker));
};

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
