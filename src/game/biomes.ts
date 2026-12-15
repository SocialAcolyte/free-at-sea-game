/**
 * The seas of the world. There is one map, and every sea on it is a biome: its own land, light, water, weather and
 * life, round a middle (`x`, `z`) on the atlas. A point of the atlas belongs to the biome whose middle is nearest, and
 * what is felt there (the sky's tint, the sea's height, how often it storms) is blended with the next nearest across
 * the border, so one sea becomes another over a stretch of water rather than at a line.
 *
 * A world's own metres start at its `origin` on the atlas: the middle of the sea it was begun in. Everything here is in
 * atlas metres; add the origin to a point of the world before asking about it.
 *
 * Each biome keeps a `family`, one of the three climates the rest of the game was written for ("lagoon", "high-seas",
 * "north-swell"): what can be built, what things are called and which animals live there go by it. `id` is the biome's
 * own, and is what anything new should key off (`biomeAt(x, z).id`).
 */
import { lerp, smoothstep } from "@/lab/lib/motion";
import { layAtlas } from "./atlas";
import { type MapSpec, MAPS, type Weather } from "./world";

type Rgb = readonly [number, number, number];
export type Family = "lagoon" | "high-seas" | "north-swell";
export type BiomeKind = "natural" | "mythical" | "gym";
/** How a sea's villages are built (villages.ts `STYLE_FOR`, `planVillages(seed, { style })`): huts on stilts over a lagoon, boardwalks through roots and weed, a stone harbour, huts on the ice. */
export type VillageStyle = "stilt" | "boardwalk" | "harbour" | "ice";

export interface BiomeSpec {
	id: string;
	label: string;
	kind: BiomeKind;
	/** Its middle on the atlas. Land stands within `LAND_REACH` of it. */
	x: number;
	z: number;
	family: Family;
	/** The climate as the game's sums take it: `id` is the family's, `label` the biome's. */
	map: MapSpec;
	/** What the night makes of the water, multiplied into `map.deep` as it darkens: a sea that glows. */
	nightDeep?: Rgb;
	/** Standing mist, 0 to 1: a fog bank that does not lift. */
	mist: number;
	/** How far a diver sees against ordinary water: under 1 is clearer. */
	murk: number;
	/** How much of the surface hides what is under it, seen from above: 1 as any sea, less where the water is clear enough to show a city on its floor. Left out, 1. */
	glass?: number;
	/** Weather that holds here whatever the sky is doing elsewhere: `eye` is the radius of a calm middle in a standing storm. */
	holds?: { weather: Weather; from: number; to: number };
	/** Whether a current carries a town here, sharks come for a swimmer, hunger comes on and Gaunts walk the shore. */
	safe: boolean;
	/** The open-water life kept about (pelagic.ts `LIFE`): a family's, or none. */
	life: Family | null;
	/** What the land is, said in a few words each: the start screen's lines, and the chart's. */
	land: string;
	yields: string;
	hazards: string;
	/** What stands tall enough to steer by. */
	landmark: string;
	/** A mythical sea is found, not chosen: how, in a line, and within how far of its middle it counts as reached. */
	found?: { when: "night" | "moon" | "fog" | "storm" | "far"; line: string; reach: number };
	/** How its villages are built, or null where nobody could live: open water with nowhere to stand, a standing storm. */
	village: VillageStyle | null;
	/** Renown for the first time it is entered. */
	renown: number;
	/** Whether a new world can be begun in it. */
	start: boolean;
}

const family = (id: Family) => MAPS.find((map) => map.id === id) as MapSpec;
const sea = (id: Family, label: string, over: Partial<MapSpec> = {}): MapSpec => ({ ...family(id), ...over, id, label });

/** How far from a biome's middle its land may stand: beyond this is open water, whatever the biome. */
export const LAND_REACH = 190;
/** How far apart neighbouring seas' middles are, and the width of water over which one becomes the next. */
export const SEA_APART = 600;
export const BORDER = 160;

const RING = (n: number, r = SEA_APART) => [Math.round(r * Math.cos((n * Math.PI) / 3)), Math.round(r * Math.sin((n * Math.PI) / 3))] as const;

/**
 * Every sea, where the fixed atlas has it: the world as it was before there were seeds, and still for a world from
 * then. A world with a seed has the same seas laid out again (`useAtlas`).
 */
export const CLASSIC: readonly BiomeSpec[] = [
	{
		id: "isles",
		label: "Coral Isles",
		kind: "natural",
		x: 0,
		z: 0,
		family: "lagoon",
		map: sea("lagoon", "Coral Isles"),
		mist: 0,
		murk: 0.8,
		safe: false,
		life: "lagoon",
		land: "Seven wooded islands: twin hills, a sand spit, a ring of sand round a lagoon, a lighthouse rock",
		yields: "Fruit, timber and shells ashore; seagrass and pearls on the shelf",
		hazards: "Gaunts ashore after dark; reef sharks",
		landmark: "The lighthouse",
		village: "stilt",
		renown: 10,
		start: true,
	},
	{
		id: "blue",
		label: "Blue Water",
		kind: "natural",
		x: RING(0)[0],
		z: RING(0)[1],
		family: "lagoon",
		// The Tropics' own numbers: only the water is bluer.
		map: sea("lagoon", "Blue Water", { zenith: [0.86, 1.04, 1.1], deep: [0.52, 1.5, 1.9] }),
		mist: 0,
		murk: 0.6,
		safe: false,
		life: "lagoon",
		land: "No land: a warm gyre, a kilometre deep and clear to the bottom of the light",
		yields: "Tuna and sailfish under the bait balls; whatever drifts",
		hazards: "No shelter, and nothing to stand on",
		landmark: "None",
		village: null,
		renown: 10,
		start: true,
	},
	{
		id: "volcano",
		label: "Fire Islands",
		kind: "natural",
		x: RING(1)[0],
		z: RING(1)[1],
		family: "lagoon",
		map: sea("lagoon", "Fire Islands", { calm: 0.7, zenith: [0.9, 0.95, 0.98], horizon: [1.1, 1.0, 0.88], sun: [1.1, 0.96, 0.82], deep: [0.6, 1.25, 1.15], fish: 0.9, mine: 1.7, crops: 1.5, mood: -0.02, storms: 0.22, light: 1.05, gardens: 0.1 }),
		mist: 0.08,
		murk: 1.1,
		safe: false,
		life: "lagoon",
		land: "A cone with a smoking crater, black sand, old lava running into the sea, steam vents on the flanks",
		yields: "Ore and stone thick on the black shelf; the richest soil there is",
		hazards: "Scalding vents; ash squalls",
		landmark: "The smoke over the crater",
		village: "stilt",
		renown: 15,
		start: true,
	},
	{
		id: "mangrove",
		label: "Mangrove Coast",
		kind: "natural",
		x: RING(2)[0],
		z: RING(2)[1],
		family: "lagoon",
		map: sea("lagoon", "Mangrove Coast", { calm: 0.3, zenith: [0.9, 1.04, 0.98], horizon: [1, 1.08, 0.95], deep: [0.8, 1.55, 0.85], fish: 1.5, mine: 0.5, crops: 1.3, storms: 0.2, light: 1.05, gardens: 0.2 }),
		mist: 0.1,
		murk: 1.6,
		safe: false,
		life: "lagoon",
		land: "A low mainland shore: mangroves standing in the shallows on their roots, creeks, mud banks, jungle behind",
		yields: "Fish in the roots: the nursery of the whole sea; timber",
		hazards: "Murky water; afternoon squalls",
		landmark: "The long green line of the shore",
		village: "boardwalk",
		renown: 15,
		start: true,
	},
	{
		id: "lake",
		label: "Lake",
		kind: "gym",
		x: RING(3)[0],
		z: RING(3)[1],
		family: "high-seas",
		map: sea("high-seas", "Lake", { calm: 0.05, zenith: [0.95, 1.02, 1.05], horizon: [1, 1.04, 1.04], sun: [1.04, 1, 0.95], deep: [0.75, 1.3, 1.05], fish: 1, mine: 1, crops: 1.2, mood: 0.1, storms: 0, light: 1.1, gardens: 0.1, opens: 0.04 }),
		mist: 0,
		murk: 0.7,
		holds: { weather: "Clear", from: 0, to: 150 },
		safe: true,
		life: null,
		land: "Fresh water ringed by wooded hills and snow peaks, a village on the shore, jetties and buoys, a channel out to the sea",
		yields: "Everything is free to build, change and test",
		hazards: "None: no sharks, no storms, no hunger, no current",
		landmark: "The snow peaks",
		village: "harbour",
		renown: 5,
		start: true,
	},
	{
		id: "kelp",
		label: "Kelp Coast",
		kind: "natural",
		x: RING(4)[0],
		z: RING(4)[1],
		family: "high-seas",
		map: sea("high-seas", "Kelp Coast", { calm: 1.15, zenith: [0.84, 0.9, 0.95], horizon: [0.92, 0.96, 0.98], sun: [0.92, 0.95, 1], deep: [0.7, 1.2, 0.8], fish: 1.5, mine: 1.1, crops: 0.85, mood: -0.03, storms: 0.32, light: 0.85, gardens: 0.03 }),
		mist: 0.16,
		murk: 1.25,
		safe: false,
		life: "high-seas",
		land: "Cold cliffs and pine headlands, sea stacks and an arch standing off them, kelp forest in every channel",
		yields: "Kelp by the boatload and the fish that live in it; pine",
		hazards: "Swell on the rocks; fog",
		landmark: "The arch and the tall stack",
		village: "harbour",
		renown: 15,
		start: true,
	},
	{
		id: "seas",
		label: "High Seas",
		kind: "natural",
		x: RING(5)[0],
		z: RING(5)[1],
		family: "high-seas",
		map: sea("high-seas", "High Seas"),
		mist: 0,
		murk: 1,
		safe: false,
		life: "high-seas",
		land: "No land: grey open ocean and a long swell",
		yields: "Wind for turbines; ore on the deep floor; whales",
		hazards: "Storms a quarter of the time, and nowhere to hide from them",
		landmark: "None",
		village: null,
		renown: 10,
		start: true,
	},
	{
		id: "karst",
		label: "Stone Forest",
		kind: "natural",
		x: -900,
		z: 520,
		family: "lagoon",
		map: sea("lagoon", "Stone Forest", { calm: 0.25, zenith: [0.88, 1, 1], horizon: [1, 1.06, 1.02], deep: [0.5, 1.85, 0.88], fish: 1.1, mine: 1.3, crops: 1, storms: 0.12, light: 0.95, gardens: 0.1 }),
		mist: 0.16,
		murk: 1.2,
		safe: false,
		life: "lagoon",
		land: "Limestone towers straight out of green water, undercut at the tide line, jungle on their tops; an arch, and a lagoon hidden inside a ring of cliff",
		yields: "Stone; sheltered water behind every tower; pearls in the coves",
		hazards: "A maze in the mist",
		landmark: "The Sentinel, the tallest tower",
		village: "stilt",
		renown: 20,
		start: true,
	},
	{
		id: "ice",
		label: "Ice Field",
		kind: "natural",
		x: 0,
		z: -1040,
		family: "north-swell",
		map: sea("north-swell", "Ice Field"),
		mist: 0.1,
		murk: 0.9,
		safe: false,
		life: "north-swell",
		land: "Pack ice and bergs: tabular ones the size of islands, pinnacles, floes to step between",
		yields: "Ore and oil under the cold floor; herring; seals and whales",
		hazards: "The cold kills a swimmer; big seas",
		landmark: "The great tabular berg",
		village: "ice",
		renown: 20,
		start: true,
	},
	{
		id: "glow",
		label: "Glowing Sea",
		kind: "mythical",
		x: 900,
		z: 520,
		family: "lagoon",
		map: sea("lagoon", "Glowing Sea", { calm: 0.35, zenith: [0.86, 1, 1.1], deep: [0.6, 1.6, 1.7], fish: 1.4, mine: 0.8, storms: 0.08, light: 1.15 }),
		nightDeep: [0.5, 9, 7.5],
		mist: 0,
		murk: 0.7,
		safe: false,
		life: "lagoon",
		land: "Open water over pale shoals and standing stones; by night every wave, wake and stroke is lit blue-green",
		yields: "Pearls on the shoals; fish that come to the light",
		hazards: "Whatever else comes to the light",
		landmark: "The ring of standing stones",
		found: { when: "night", line: "Found by night: the sea lights up", reach: 260 },
		village: "stilt",
		renown: 40,
		start: false,
	},
	{
		id: "drift",
		label: "Floating Isles",
		kind: "mythical",
		x: 0,
		z: 1040,
		family: "lagoon",
		map: sea("lagoon", "Floating Isles", { calm: 0.5, zenith: [0.9, 1.04, 1.08], deep: [0.6, 1.5, 1.4], fish: 1.3, mine: 1.2, crops: 1.6, storms: 0.15, light: 1.15 }),
		mist: 0.05,
		murk: 0.9,
		safe: false,
		life: "lagoon",
		land: "Islands that float: rafts of pumice grown over with palms, held together by giant kelp that hangs to the dark",
		yields: "Pumice stone, fruit, and soil that needs no ground",
		hazards: "Nothing under them but the deep",
		landmark: "The great raft and its trees",
		found: { when: "far", line: "Found far to the south, down-current of the volcano", reach: 230 },
		village: "stilt",
		renown: 40,
		start: false,
	},
	{
		id: "graveyard",
		label: "Ship Graveyard",
		kind: "mythical",
		x: 1200,
		z: 0,
		family: "lagoon",
		map: sea("lagoon", "Ship Graveyard", { calm: 0.06, zenith: [0.92, 0.96, 0.9], horizon: [1.04, 1.04, 0.94], sun: [0.9, 0.9, 0.82], deep: [1.15, 1.45, 0.5], fish: 0.7, mine: 1.4, crops: 0.8, mood: -0.05, storms: 0, light: 0.8 }),
		mist: 0.6,
		murk: 1.5,
		holds: { weather: "Clear", from: 0, to: 300 },
		safe: false,
		life: null,
		land: "A becalmed sea choked with weed, and the ships it never let go: hulks, masts and a liner's bow in the fog",
		yields: "Scrap and timber by the hold-full; cargo nobody came back for",
		hazards: "No wind, thick weed, fog that hides the way out",
		landmark: "The liner's bow standing out of the fog",
		found: { when: "fog", line: "Found in the fog bank east of Blue Water", reach: 240 },
		village: "boardwalk",
		renown: 50,
		start: false,
	},
	{
		id: "maelstrom",
		label: "Maelstrom",
		kind: "mythical",
		x: 900,
		z: -520,
		family: "high-seas",
		map: sea("high-seas", "Maelstrom", { calm: 1.2, zenith: [0.6, 0.64, 0.7], horizon: [0.74, 0.78, 0.82], sun: [0.7, 0.74, 0.8], deep: [0.6, 0.95, 1], fish: 1.2, mine: 2, storms: 0.9, mood: -0.08, light: 0.6 }),
		mist: 0.1,
		murk: 1.3,
		holds: { weather: "Storm", from: 70, to: 300 },
		safe: false,
		life: "high-seas",
		land: "A storm that never leaves, the sea turning under it round black rock teeth, and at its heart a still eye",
		yields: "In the eye, what the whirl has gathered: ore, scrap, pearls",
		hazards: "The storm, the turning current and the rocks",
		landmark: "The wall of cloud; the teeth round the eye",
		found: { when: "storm", line: "Found through the storm: the eye is calm", reach: 60 },
		village: null,
		renown: 60,
		start: false,
	},
	{
		id: "drowned",
		label: "Drowned City",
		kind: "mythical",
		x: 1560,
		z: 760,
		family: "lagoon",
		map: sea("lagoon", "Drowned City", { calm: 0.3, zenith: [0.82, 1, 1.16], horizon: [0.98, 1.06, 1.08], deep: [0.4, 1.7, 2.3], fish: 1.2, mine: 1.6, storms: 0.05, light: 1.3 }),
		mist: 0,
		murk: 0.3,
		glass: 0.42,
		safe: false,
		life: "lagoon",
		land: "Clear deep water over a city: colonnades, a temple, an avenue of statues; a colossus stands head and shoulders out",
		yields: "Marble, and what was left in the temple",
		hazards: "Deep dives; a long way from anywhere",
		landmark: "The colossus",
		found: { when: "far", line: "Found far to the south-east, beyond the Glowing Sea", reach: 230 },
		village: null,
		renown: 60,
		start: false,
	},
	{
		id: "cathedral",
		label: "Ice Cathedral",
		kind: "mythical",
		x: -260,
		z: -1640,
		family: "north-swell",
		map: sea("north-swell", "Ice Cathedral", { calm: 0.6, zenith: [0.58, 0.72, 0.86], horizon: [0.82, 0.9, 0.96], sun: [0.8, 0.9, 1.05], deep: [0.6, 1.25, 1.4], fish: 1.2, mine: 1.4, storms: 0.2, light: 0.7 }),
		mist: 0.12,
		murk: 0.5,
		safe: false,
		life: "north-swell",
		land: "One berg carved hollow: a nave of blue ice open to the sea, arches, spires taller than any mast",
		yields: "Clear ice and the old things frozen into it",
		hazards: "The cold; ice falling",
		landmark: "The spires: they shine under a full moon",
		found: { when: "moon", line: "Found beyond the Ice Field: its spires shine under a full moon", reach: 230 },
		village: "ice",
		renown: 60,
		start: false,
	},
];

/**
 * The seas of the world open now, each where its middle lies: the fixed atlas, or one laid out from a seed (atlas.ts),
 * nearest the middle first. In a world of one sea, the same sea many times over, each with its own middle.
 */
// Set by `useAtlas`: every module that imports it sees the atlas in use.
export let BIOMES: readonly BiomeSpec[] = CLASSIC;

/** How a world's seas are laid out: the seed it was made on, and the one sea it is all of, if it is. Neither, the fixed atlas. */
export interface AtlasChoice {
	seed?: string;
	one?: string;
}
/** The seas that can be a world of their own: the natural ones. */
export const canBeOne = (id: string | undefined) => CLASSIC.some((biome) => biome.id === id && biome.kind === "natural");
/** A choice as it is kept: the seed as a string, a sea of one only if it can be. */
const tidy = (choice: AtlasChoice): AtlasChoice => {
	const one = canBeOne(choice.one) ? choice.one : undefined;
	const seed = typeof choice.seed === "string" ? choice.seed.slice(0, 32) : one ? "" : undefined;
	return { ...(seed === undefined ? {} : { seed }), ...(one ? { one } : {}) };
};
/** What tells one layout from another: empty for the fixed atlas. Two worlds with the same key have the same seas in the same places. */
export const atlasKey = (choice: AtlasChoice) => {
	const { seed, one } = tidy(choice);
	return seed === undefined ? "" : `${seed}${one ? `/${one}` : ""}`;
};
const laid = new Map<string, readonly BiomeSpec[]>();
/** How a far sea is found where the seed has put it: the fixed atlas's lines say which way, and a seed may have turned it. */
const FOUND_ANYWHERE: Record<string, string> = {
	graveyard: "Found in the fog bank beyond Blue Water",
	drift: "Found far out, down-current of the volcano",
	drowned: "Found far out, beyond the Glowing Sea",
};
/** The seas of a world made with `choice`, each where it lies; the same objects each time for the same choice. */
export const seasFor = (choice: AtlasChoice): readonly BiomeSpec[] => {
	const key = atlasKey(choice);
	if (!key) return CLASSIC;
	const made = laid.get(key);
	if (made) return made;
	const { seed, one } = tidy(choice);
	const seas = layAtlas(seed ?? "", CLASSIC, one).map((at): BiomeSpec => {
		const biome = CLASSIC.find((one) => one.id === at.id) as BiomeSpec;
		const line = FOUND_ANYWHERE[biome.id];
		return { ...biome, x: at.x, z: at.z, ...(biome.found && line ? { found: { ...biome.found, line } } : {}) };
	});
	laid.set(key, seas);
	return seas;
};
let using: AtlasChoice = {};
/** Lays the seas out for the world about to open. Everything that asks where a sea is asks of these from now on. */
export const useAtlas = (choice: AtlasChoice) => {
	BIOMES = seasFor(choice);
	using = tidy(choice);
};
/** The layout in use: its seed (none for the fixed atlas) and the one sea it is all of, if it is. */
export const atlasInUse = (): AtlasChoice => ({ ...using });

/** A sea by its id: where it lies in the world open now (the instance nearest the middle), or as the fixed atlas has it if it is not in this world. */
export const biomeOf = (id: string | undefined): BiomeSpec => BIOMES.find((biome) => biome.id === id) ?? CLASSIC.find((biome) => biome.id === id) ?? (CLASSIC[0] as BiomeSpec);
/** The sea a new world opens in unless another is chosen: the gentlest with land in it. */
export const HOME = "isles";
/** The practice lake. */
export const GYM = "lake";

/** The two seas nearest a point of the atlas, and how much of the nearest is felt there: 1 well inside it, 0.5 on the border. */
export const seasAt = (x: number, z: number) => {
	let [first, second] = [BIOMES[0] as BiomeSpec, BIOMES[1] as BiomeSpec];
	let [d1, d2] = [Infinity, Infinity];
	for (const biome of BIOMES) {
		const d = Math.hypot(x - biome.x, z - biome.z);
		if (d < d1) [second, d2, first, d1] = [first, d1, biome, d];
		else if (d < d2) [second, d2] = [biome, d];
	}
	return { first, second, far: d1, share: 0.5 + 0.5 * smoothstep(0, BORDER, d2 - d1) };
};
/** The sea a point of the atlas is in. */
export const biomeAt = (x: number, z: number) => seasAt(x, z).first;

const mix3 = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const NUMBERS = ["calm", "gardens", "fish", "mine", "crops", "mood", "storms", "light"] as const;
const TINTS = ["zenith", "horizon", "sun", "deep"] as const;

/** What a sea makes of the water once the light has gone: its own deep by day, its glow by night. */
const lit = (biome: BiomeSpec, night: number): MapSpec => (biome.nightDeep && night > 0 ? { ...biome.map, deep: mix3(biome.map.deep, biome.nightDeep, night) } : biome.map);

/**
 * The climate felt at a point of the atlas: the nearest sea's, blended with its neighbour's across the border. `night`
 * (0 day to 1 night) brings on a glowing sea's light. `id` and `label` are the nearest's.
 */
export const climateAt = (x: number, z: number, night = 0): MapSpec & { mist: number; murk: number; glass: number } => {
	const { first, second, share } = seasAt(x, z);
	const [a, b] = [lit(first, night), lit(second, night)];
	const t = 1 - share;
	const out = { ...a, mist: lerp(first.mist, second.mist, t), murk: lerp(first.murk, second.murk, t), glass: lerp(first.glass ?? 1, second.glass ?? 1, t) };
	if (t <= 0) return out;
	for (const key of NUMBERS) out[key] = lerp(a[key], b[key], t);
	for (const key of TINTS) out[key] = mix3(a[key], b[key], t);
	return out;
};

/** The weather a sea holds over a point of the atlas, whatever the sky is doing: a lake's calm, a becalmed sea, a storm that never leaves and its still eye. Null where the weather is the sky's own. */
export const heldWeather = (x: number, z: number): Weather | null => {
	const { first, far } = seasAt(x, z);
	if (!first.holds) return null;
	if (far >= first.holds.from && far < first.holds.to) return first.holds.weather;
	// Inside a standing storm's ring, the eye.
	return far < first.holds.from ? "Clear" : null;
};
/** How much of a sea's own height the water keeps at a point: a standing storm's eye is nearly flat. */
export const eyeCalm = (x: number, z: number) => {
	const { first, far } = seasAt(x, z);
	return first.holds?.weather === "Storm" ? lerp(0.12, 1, smoothstep(first.holds.from * 0.6, first.holds.from * 1.15, far)) : 1;
};

/**
 * The current a sea runs over a point of the atlas, in metres a second: the maelstrom's turn, fastest half way out and
 * drawing inward, and nothing in its eye. Everywhere else the sea's own current is the town's to feel, not a boat's.
 */
export const currentAt = (x: number, z: number): { vx: number; vz: number } => {
	const { first, far } = seasAt(x, z);
	if (first.holds?.weather !== "Storm" || far < 1) return { vx: 0, vz: 0 };
	const [ux, uz] = [(x - first.x) / far, (z - first.z) / far];
	const ring = smoothstep(first.holds.from * 0.8, first.holds.from * 1.6, far) * (1 - smoothstep(first.holds.to * 0.7, first.holds.to, far));
	const [turn, draw] = [1.5 * ring, 0.4 * ring];
	return { vx: -uz * turn - ux * draw, vz: ux * turn - uz * draw };
};
/** The share of its way a hull keeps over a point of the atlas: weed takes most of it in the ship graveyard, thickest at its middle. */
export const weedAt = (x: number, z: number) => {
	const { first, far } = seasAt(x, z);
	return first.id === "graveyard" ? lerp(0.45, 1, smoothstep(120, 260, far)) : 1;
};

/** Every fourth night the moon is full. */
export const MOON_EVERY = 4;
export const fullMoon = (day: number) => Math.floor(day) % MOON_EVERY === 0;

/** Whether a mythical sea shows itself now: by night, under a full moon, or whenever it is reached. */
export const shows = (biome: BiomeSpec, now: { night: number; day: number }) => (biome.found?.when === "night" ? now.night > 0.5 : true);

/**
 * Which seas a traveller at a point of the atlas has just come into, given those already known: a natural sea once
 * across its border, a mythical one once within its reach with its condition met.
 */
export const entered = (x: number, z: number, known: ReadonlySet<string>, now: { night: number; day: number }): BiomeSpec | null => {
	const { first, far, share } = seasAt(x, z);
	if (known.has(first.id)) return null;
	if (first.found) return far < first.found.reach && shows(first, now) ? first : null;
	return share > 0.75 ? first : null;
};

/** Metres (world units) between two seas' middles, and from a point to a sea's. */
export const seaDistance = (a: BiomeSpec, b: BiomeSpec) => Math.hypot(a.x - b.x, a.z - b.z);
export const distanceTo = (biome: BiomeSpec, x: number, z: number) => Math.hypot(biome.x - x, biome.z - z);
/** Every sea and how far its middle is from a point of the atlas, nearest first: what a vehicle's range is measured against. */
export const seasFrom = (x: number, z: number) => BIOMES.map((biome) => ({ biome, far: distanceTo(biome, x, z) })).sort((a, b) => a.far - b.far);

/** The places and climates worlds were made of before there were biomes, and the sea each is now. */
const LEGACY: Record<string, Record<string, string>> = {
	ocean: { lagoon: "blue", "high-seas": "seas", "north-swell": "ice" },
	islands: { lagoon: "isles", "high-seas": "kelp", "north-swell": "ice" },
	canal: { lagoon: "mangrove", "high-seas": "kelp", "north-swell": "ice" },
	coast: { lagoon: "mangrove", "high-seas": "kelp", "north-swell": "ice" },
	lake: { lagoon: "lake", "high-seas": "lake", "north-swell": "lake" },
};
/** The sea a world saved as a place and a climate is in now; a world saved since names its sea as its place. */
export const biomeForSave = (place: string | undefined, climate: string | undefined): BiomeSpec => {
	const named = BIOMES.find((biome) => biome.id === place) ?? CLASSIC.find((biome) => biome.id === place);
	if (named) return named;
	const row = LEGACY[place ?? "ocean"] ?? (LEGACY.ocean as Record<string, string>);
	return biomeOf(row[climate ?? "lagoon"] ?? row.lagoon);
};

/**
 * What each far sea keeps for whoever gets there: in each of its stores (the temple, the altar, a ship's hold), in
 * things the rest of the game already has a use for, the rarest first; what a bag cannot carry is left for another
 * trip, and Renown comes with the first taking.
 */
export const HOARDS: Record<string, { items: readonly (readonly [string, number])[]; renown: number }> = {
	glow: { items: [["pearl", 6], ["shell", 8]], renown: 15 },
	drift: { items: [["fruit", 10], ["stone", 8], ["wood", 6]], renown: 15 },
	graveyard: { items: [["scrap", 12], ["wood", 8]], renown: 10 },
	maelstrom: { items: [["pearl", 4], ["ore", 10], ["scrap", 8]], renown: 20 },
	drowned: { items: [["pearl", 8], ["ore", 6], ["stone", 12]], renown: 20 },
	cathedral: { items: [["pearl", 6], ["ore", 12], ["scrap", 6]], renown: 20 },
};

/** The lines the start screen writes under a sea. */
export const biomeLines = (biome: BiomeSpec): string[] => [biome.land, biome.yields, `Hazards: ${biome.hazards}`];
