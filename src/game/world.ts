/** Maps, modes and the turning day. The light itself is the lab's Tessellate day, re-timed into a loop and tinted. */
import { lerp, smoothstep } from "@/lab/lib/motion";
import { type Look, lightAt, type Sky } from "@/lab/tessellate/scene";

type Rgb = readonly [number, number, number];

export interface MapSpec {
	id: string;
	label: string;
	/** Swell height against the lab's sea. */
	calm: number;
	zenith: Rgb;
	horizon: Rgb;
	sun: Rgb;
	deep: Rgb;
	/** Share of loose plain decks that drift in already planted. */
	gardens: number;
	/** Where in the day a new game opens (0 dawn → 1 next dawn). */
	opens: number;
	/** Climate: what the water yields, how fast crops come up, how hard it is to live here, how often it storms. */
	fish: number;
	mine: number;
	crops: number;
	mood: number;
	storms: number;
	/** How much a solar deck makes here against ordinary seas. */
	light: number;
}

export const MAPS: readonly MapSpec[] = [
	{
		id: "lagoon",
		label: "Tropics",
		calm: 0.4,
		zenith: [0.9, 1.08, 1.05],
		horizon: [1.02, 1.06, 1],
		sun: [1.05, 1, 0.92],
		deep: [0.7, 1.9, 1.5],
		gardens: 0.14,
		opens: 0.04,
		fish: 0.8,
		mine: 0.8,
		crops: 1.4,
		mood: 0.06,
		storms: 0.15,
		light: 1.2,
	},
	{
		id: "high-seas",
		label: "High Seas",
		calm: 1,
		zenith: [1, 1, 1],
		horizon: [1, 1, 1],
		sun: [1, 1, 1],
		deep: [1, 1, 1],
		gardens: 0.05,
		opens: 0,
		fish: 1,
		mine: 1,
		crops: 1,
		mood: 0,
		storms: 0.25,
		light: 1,
	},
	{
		id: "north-swell",
		label: "Arctic",
		calm: 1.55,
		zenith: [0.62, 0.7, 0.74],
		horizon: [0.8, 0.84, 0.86],
		sun: [0.78, 0.84, 0.95],
		deep: [0.75, 0.95, 0.8],
		gardens: 0,
		opens: 0.3,
		fish: 1.6,
		mine: 1.7,
		crops: 0.6,
		mood: -0.1,
		storms: 0.45,
		light: 0.6,
	},
];

export interface ModeSpec {
	id: string;
	label: string;
	/** Credits to begin with. */
	credits: number;
	/** Multiplies every price. */
	prices: number;
	/** Multiplies every wage. */
	wages: number;
	/** Seconds from seed to ripe. */
	grow: number;
	/** Residents to settle; 0 for none. */
	goal: number;
	/** Added to everyone's mood, and how many seconds a household stays unhappy before it leaves. */
	mood: number;
	patience: number;
	creative: boolean;
	/** A Colonist's: multiplies how fast hunger comes on and how fast a shark takes an interest, and whether a lost life comes back at dawn. */
	hunger: number;
	shark: number;
	mends: boolean;
}

export const MODES: readonly ModeSpec[] = [
	{ id: "easy", label: "Easy", credits: 450, prices: 0.8, wages: 1.2, grow: 20, goal: 40, mood: 0.1, patience: 120, creative: false, hunger: 0.6, shark: 0.6, mends: true },
	{ id: "medium", label: "Medium", credits: 320, prices: 1, wages: 1, grow: 28, goal: 70, mood: 0, patience: 80, creative: false, hunger: 1, shark: 1, mends: false },
	{ id: "hard", label: "Hard", credits: 300, prices: 1.25, wages: 0.9, grow: 38, goal: 100, mood: -0.05, patience: 55, creative: false, hunger: 1.3, shark: 1.3, mends: false },
	{ id: "creative", label: "Creative", credits: 0, prices: 0, wages: 0, grow: 8, goal: 0, mood: 0.2, patience: 1e9, creative: true, hunger: 1, shark: 1, mends: true },
];

export type BuildId = "grass" | "house" | "fish" | "farm" | "mine" | "port" | "comms" | "drones" | "hall" | "school" | "clinic" | "solar" | "factory" | "street" | "dock" | "aquarium" | "wind" | "lighthouse" | "station" | "market" | "greenhouse" | "tidal";

export interface BuildSpec {
	id: BuildId;
	label: string;
	cost: number;
	/** Residents it needs to run, at level 1. */
	jobs: number;
	/** Credits a fully staffed one makes each shift, before tax; the town takes its tax from this. */
	pay: number;
	/** Power it makes (+) or uses (−) each shift, at level 1. */
	power: number;
	/** Food it makes each shift at level 1, before the climate and the site. */
	food: number;
	/** What it is for, in a few words. */
	about: string;
	/** The one climate (a `MAPS` id) it can be built in; anywhere when left out. */
	only?: string;
}

/** What can go on a bare deck. */
export const BUILDS: readonly BuildSpec[] = [
	{ id: "grass", label: "Park", cost: 8, jobs: 0, pay: 0, power: 0, food: 0, about: "Lifts every household's mood" },
	{ id: "house", label: "House", cost: 20, jobs: 0, pay: 0, power: -1, food: 0, about: "Residents: they pay rent, eat and work" },
	{ id: "fish", label: "Fish", cost: 25, jobs: 2, pay: 6, power: -1, food: 6, about: "Fish pens: food, and a catch that piles up to collect" },
	{ id: "farm", label: "Farm", cost: 20, jobs: 1, pay: 0, power: 0, food: 4, about: "Food each shift, and a crop to harvest" },
	{ id: "mine", label: "Mining", cost: 80, jobs: 4, pay: 0, power: -4, food: 0, about: "Digs ore into a heap: collect it for ports and factories" },
	{ id: "solar", label: "Solar", cost: 45, jobs: 0, pay: 0, power: 10, food: 0, about: "Makes power for decks within 3; Streets carry it" },
	{ id: "factory", label: "Factory", cost: 160, jobs: 4, pay: 0, power: -6, food: 0, about: "Turns 2 ore into 1 goods, which ships for twice as much" },
	{ id: "port", label: "Port", cost: 240, jobs: 3, pay: 12, power: 6, food: 2, about: "Ships ore and goods; berths for 4 ships a level" },
	{ id: "comms", label: "Communications", cost: 50, jobs: 1, pay: 0, power: -2, food: 0, about: "Raises all income; warns of tidal waves" },
	{ id: "drones", label: "Drones", cost: 70, jobs: 2, pay: 0, power: -2, food: 0, about: "Collects from farms, pens and mines in its reach" },
	{ id: "school", label: "School", cost: 120, jobs: 3, pay: 0, power: -2, food: 0, about: "A service: lifts mood, needed to grow" },
	{ id: "clinic", label: "Clinic", cost: 140, jobs: 3, pay: 0, power: -3, food: 0, about: "A service: lifts mood, needed to grow" },
	{ id: "hall", label: "Town Hall", cost: 250, jobs: 4, pay: 0, power: -3, food: 0, about: "Governs 250 residents per level" },
	{ id: "market", label: "Market", cost: 90, jobs: 2, pay: 16, power: -1, food: 0, about: "Stalls round a square: trade income every shift" },
	{ id: "greenhouse", label: "Greenhouse", cost: 75, jobs: 2, pay: 0, power: -2, food: 9, about: "Food under glass: the same in any climate or weather" },
	{ id: "tidal", label: "Tidal Generator", cost: 110, jobs: 0, pay: 0, power: 14, food: 0, about: "Power from the swell, day and night, for decks within 3" },
	{ id: "aquarium", label: "Aquarium", cost: 150, jobs: 3, pay: 22, power: -3, food: 0, about: "Visitors pay to come; lifts mood", only: "lagoon" },
	{ id: "wind", label: "Wind Turbine", cost: 60, jobs: 0, pay: 0, power: 8, food: 0, about: "Power for decks within 3, more in wind and storm", only: "high-seas" },
	{ id: "lighthouse", label: "Lighthouse", cost: 110, jobs: 1, pay: 0, power: -1, food: 0, about: "Ports are paid more; tidal waves take less", only: "high-seas" },
	{ id: "station", label: "Research Station", cost: 180, jobs: 4, pay: 20, power: -3, food: 0, about: "Grant income; counts as Scientists", only: "north-swell" },
];

/** Seconds between paydays: one shift. Everything made, eaten and paid is per shift. */
export const SHIFT = 5;
/** What a harvested farm crop is worth before tax. */
export const HARVEST = 30;
/** Food one resident eats each shift. */
export const FOOD_EACH = 0.2;
/** Credits each unit of food the town does not eat sells for, before tax. */
export const FOOD_PRICE = 0.5;
/** Ore a level-1 mine digs each shift, before the site's richness. */
export const ORE_MINE = 5;
/** Ore a factory uses for each unit of goods. */
export const ORE_PER_GOODS = 2;
/** Goods a level-1 factory makes each shift. */
export const GOODS_FACTORY = 2;
/** Credits a port is paid for each unit of ore it ships, before tax. */
export const ORE_PRICE = 4;
/** Credits a port is paid for each unit of goods it ships, before tax. */
export const GOODS_PRICE = 16;
/** Units of ore and goods together that a level-1 port ships each shift. */
export const PORT_SHIPS = 8;
/** Units of ore, and of goods, a level-1 port stores. */
export const PORT_STORE = 40;
/** Power a seabed oil rig feeds the town each shift. */
export const RIG_POWER = 25;
/** Credits a rig on ordinary ground makes each shift, before the mining tax. */
export const RIG_PAY = 34;
/** Food a kelp farm lands each shift in ordinary water. */
export const KELP_FOOD = 3;
/** Fish-pen output each seabed habitat adds, and the most habitats can add in all. */
export const HABITAT_LIFT = 0.06;
export const HABITAT_MOST = 0.6;
/** Mood every household loses when the town has no food at all; a part-fed town loses a share. */
export const HUNGER = 0.35;
/** Mood every household loses when the town has no power at all; a part-powered town loses a share. */
export const BLACKOUT = 0.2;
/** What a wind turbine makes in each weather, against a clear day. */
export const WIND: Record<Weather, number> = { Clear: 1, Windy: 1.5, Storm: 2 };
/** Mood an aquarium adds per level, and the most aquariums add in all. */
export const AQUARIUM_MOOD = 0.03;
export const AQUARIUM_MOST = 0.09;
/** What each lighthouse level adds to what ports are paid, the most levels that count, and the share of tidal-wave losses a lighthouse leaves. */
export const LIGHTHOUSE_LIFT = 0.1;
export const LIGHTHOUSE_MOST = 3;
export const LIGHTHOUSE_WAVE = 0.5;
/** Scientists each research-station level counts as when a visitor's choice calls on them. */
export const STATION_SCIENTISTS = 2;
/** Mood each coral nursery adds, and the most they add in all. */
export const CORAL_MOOD = 0.02;
export const CORAL_MOST = 0.08;
/** Share of the sun a solar deck still gets in a storm. */
export const STORM_SUN = 0.5;
/** What the yard builds: a flotation is a full deck to build on, a street a narrow causeway, a dock a pier for boats. */
export const PLATFORMS = [
	{ id: "flotation", label: "Flotation", cost: 30 },
	{ id: "street", label: "Street", cost: 12 },
	{ id: "dock", label: "Dock", cost: 18 },
] as const;
export type PlatformId = (typeof PLATFORMS)[number]["id"];
/** Income a street adds to the decks beside it: houses, and everything else. */
export const STREET_RENT = 1.25;
export const STREET_TRADE = 1.15;
/** Streets and docks, for the things that ask what a deck is. */
export const FIXED: readonly BuildSpec[] = [
	{ id: "street", label: "Street", cost: 0, jobs: 0, pay: 0, power: 0, food: 0, about: "A causeway: decks beside it earn more" },
	{ id: "dock", label: "Dock", cost: 0, jobs: 0, pay: 0, power: 0, food: 0, about: "A pier on open water: berths for 3 ships" },
];
/** What a producer holds before it must be collected, at level 1: a pen's catch in credits before tax, a mine's heap in ore, a rig's oil in credits before tax. */
export const FISH_HOLD = 72;
export const MINE_HOLD = 60;
export const RIG_HOLD = 420;
/** Metres a drone pad reaches at each level, and seconds between its pickups at level 1. */
export const DRONE_REACH = [5.4, 7.2, 9, 10.8, 12.6] as const;
/** Fishing by hand: seconds between casts, how far from a deck a net can be thrown, and what a cast lands in ordinary water where fish are thinnest and thickest. */
export const CAST_EVERY = 4;
export const CAST_REACH = 7;
export const CAST_FOOD = [2, 6] as const;
export const CAST_PAY = [1, 3] as const;
/** Food the larder keeps from hand fishing: it is eaten only when a shift runs short. */
export const LARDER = 30;
/** How long the yard takes to build one, in seconds. */
export const BUILD_TIME = 4;

/** Real seconds in one day of a Mayor's town. A Colonist's day is longer: see `DAY_PARTS`. */
export const DAY_SECONDS = 210;

/**
 * The one rule for a length said to the player. The world is built to the decks: a deck is 1.73 units across and a
 * person stands 0.14 units tall, so a unit is about twelve metres. Every "N m" on the screen is world units times
 * this: a person is 1.7 m, a deck 21 m, a torch's light 7 m.
 */
export const METRE = 12;
/** A length in world units as the metres the player is told: whole metres, to the nearest 5 past 60 and 10 past 300. */
export const shown = (units: number) => {
	const m = units * METRE;
	const to = Math.abs(m) >= 300 ? 10 : Math.abs(m) >= 60 ? 5 : 1;
	return Math.round(m / to) * to;
};

/** Where in the day's turn dusk begins, night falls and the dawn comes up. */
export const DUSK = 0.6;
export const NIGHT = 0.72;
export const DAWN = 0.93;
/**
 * The day's shape: real seconds each part takes. A Mayor's day turns evenly (the sky's own pace). A Colonist's dusk and
 * night are held: 50 s of dusk to get off the land or lay a fire, then 130 s of dark, against 126 s of daylight. The
 * turn of the sky is the same; only how long it takes to get through each part differs.
 */
export const DAY_PARTS = {
	mayor: [
		[0, DUSK, DUSK * DAY_SECONDS],
		[DUSK, NIGHT, (NIGHT - DUSK) * DAY_SECONDS],
		[NIGHT, DAWN, (DAWN - NIGHT) * DAY_SECONDS],
		[DAWN, 1, (1 - DAWN) * DAY_SECONDS],
	],
	colonist: [
		[0, DUSK, DUSK * DAY_SECONDS],
		[DUSK, NIGHT, 50],
		[NIGHT, DAWN, 130],
		[DAWN, 1, 20],
	],
} as const satisfies Record<string, readonly (readonly [number, number, number])[]>;
export type DayShape = keyof typeof DAY_PARTS;
/** Real seconds in a whole day of a shape. */
export const dayLength = (shape: DayShape) => DAY_PARTS[shape].reduce((sum, [, , seconds]) => sum + seconds, 0);
/** Real seconds from dawn to a point of the day (0 to 1). */
export const secondsInto = (cycle: number, shape: DayShape) => {
	const c = Math.max(0, Math.min(1, cycle));
	let sum = 0;
	for (const [from, to, seconds] of DAY_PARTS[shape]) sum += (seconds * Math.max(0, Math.min(c, to) - from)) / (to - from);
	return sum;
};
/** Real seconds from one point of the day on to another, which may be in the next day (`to` past 1). */
export const secondsBetween = (from: number, to: number, shape: DayShape) => (to >= 1 ? dayLength(shape) - secondsInto(from, shape) + secondsInto(to - 1, shape) : secondsInto(to, shape) - secondsInto(from, shape));
/** The day moved on by `dt` real seconds from a point of it: the new point, which is 1 or more once the day has turned. */
export const dayAfter = (cycle: number, dt: number, shape: DayShape) => {
	let [c, left] = [cycle, Math.max(0, dt)];
	for (let guard = 0; guard < 64 && left > 0; guard++) {
		const at = ((c % 1) + 1) % 1;
		const part = DAY_PARTS[shape].find(([from, to]) => at >= from && at < to) ?? DAY_PARTS[shape][0];
		const rate = (part[1] - part[0]) / part[2];
		const room = (part[1] - at) / rate;
		if (left < room) return c + left * rate;
		c += part[1] - at;
		left -= room;
	}
	return c;
};

/**
 * What a storm does to a colonist, besides how it looks: the share of their pace a swimmer keeps on the surface (under
 * it the water is quiet: a reason to dive), the share of breath that comes back in the breaking sea, the share of the
 * tug's power left and how hard the wheel kicks, the share of every flame's reach the rain leaves, and how much faster
 * the Gaunts come. Wind does half of each.
 */
export const STORM = { swim: 0.7, air: 0.5, helm: 0.8, kick: 0.35, light: 0.75, bold: 1.15 } as const;
/** How much of a storm's effect a weather has: none, half, all. */
export const roughOf = (weather: Weather) => (weather === "Storm" ? 1 : weather === "Windy" ? 0.5 : 0);
/** A storm's factor at a roughness: 1 in clear weather, the storm's own in a storm. */
export const inWeather = (factor: number, weather: Weather) => 1 + (factor - 1) * roughOf(weather);

/** The longest step of time anything in the game is moved on by at once: a longer frame is taken in steps of this. */
export const MAX_STEP = 0.1;
/** A stretch of time as steps no longer than `MAX_STEP`: what a long frame, or a jump of the clock, is taken in. */
export const stepsOf = (dt: number, most = MAX_STEP): number[] => {
	if (!(dt > 0)) return [];
	const n = Math.ceil(dt / most - 1e-9);
	return Array.from({ length: n }, () => dt / n);
};

const mix3 = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const times = (a: Rgb, b: Rgb): Rgb => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];

export const mixSky = (a: Sky, b: Sky, t: number): Sky => ({
	zenith: mix3(a.zenith, b.zenith, t),
	horizon: mix3(a.horizon, b.horizon, t),
	sun: mix3(a.sun, b.sun, t),
	deep: mix3(a.deep, b.deep, t),
	elevation: lerp(a.elevation, b.elevation, t),
	night: lerp(a.night, b.night, t),
});

export const mixLook = (a: Look, b: Look, t: number): Look => ({
	light: mixSky(a.light, b.light, t),
	calm: lerp(a.calm, b.calm, t),
});

/** The lab's morning → night run takes most of the day; night holds, then lightens back through a warm dawn. */
const skyAt = (c: number): Sky => {
	if (c < 0.68) return lightAt((c / 0.68) * 0.93);
	if (c < 0.74) return lightAt(0.93 + ((c - 0.68) / 0.06) * 0.07);
	if (c < 0.9) return lightAt(1);
	// Dawn is dusk run backwards: the moon goes down and out, and the sun comes up over the horizon low and orange.
	if (c < 0.95) return lightAt(1 - ((c - 0.9) / 0.05) * 0.1);
	return mixSky(lightAt(0.9), lightAt(0), smoothstep(0.95, 1, c));
};

export const lookFor = (map: MapSpec, cycle: number): Look => {
	const sky = skyAt(((cycle % 1) + 1) % 1);
	return {
		light: {
			...sky,
			zenith: times(sky.zenith, map.zenith),
			horizon: times(sky.horizon, map.horizon),
			sun: times(sky.sun, map.sun),
			deep: times(sky.deep, map.deep),
		},
		calm: map.calm,
	};
};

export const phaseAt = (cycle: number) => {
	const c = cycle % 1;
	if (c < 0.2) return "Morning";
	if (c < 0.42) return "Midday";
	if (c < 0.6) return "Afternoon";
	if (c < 0.72) return "Dusk";
	if (c < 0.92) return "Night";
	return "Dawn";
};

export interface Policy {
	id: string;
	label: string;
	/** Multiplies what the town takes in. */
	income: number;
	/** Added to everyone's mood. */
	mood: number;
	/** Multiplies build prices. */
	prices: number;
	/** Credits it costs each shift. */
	upkeep: number;
}

/** How the town is run: chosen at the founding. `sting` is how hard taxes land on people; `lawless` allows no laws. */
export const GOVERNMENTS: readonly (Policy & { sting: number; lawless?: boolean })[] = [
	{ id: "republic", label: "Representative Democracy", income: 1, mood: 0.05, prices: 1, upkeep: 0, sting: 1 },
	{ id: "social", label: "Social Democracy", income: 0.85, mood: 0.14, prices: 1, upkeep: 0, sting: 0.7 },
	{ id: "libertarian", label: "Libertarian", income: 1.2, mood: -0.02, prices: 0.9, upkeep: 0, sting: 2 },
	{ id: "anarchy", label: "Anarchy", income: 0.6, mood: 0.09, prices: 0.8, upkeep: 0, sting: 1.5, lawless: true },
	{ id: "communist", label: "Communist", income: 1.25, mood: -0.12, prices: 1, upkeep: 0, sting: 0.3 },
	{ id: "monarchy", label: "Monarchy", income: 1.1, mood: -0.06, prices: 1, upkeep: 0, sting: 1.2 },
];

/** Laws: any number at once. */
export const LAWS: readonly Policy[] = [
	{ id: "rest", label: "Day of Rest", income: 0.85, mood: 0.1, prices: 1, upkeep: 0 },
	{ id: "clinic", label: "Free Clinic", income: 1, mood: 0.12, prices: 1, upkeep: 2 },
	{ id: "school", label: "Free School", income: 1.05, mood: 0.06, prices: 1, upkeep: 3 },
	{ id: "curfew", label: "Curfew", income: 1.1, mood: -0.1, prices: 1, upkeep: 0 },
];

/** What a policy does, as a short label. */
export const effects = (p: Policy) => {
	const pct = (v: number) => `${v > 1 ? "+" : "−"}${Math.round(Math.abs(v - 1) * 100)}%`;
	return [
		p.income !== 1 && `Income ${pct(p.income)}`,
		p.mood !== 0 && `Mood ${p.mood > 0 ? "+" : "−"}${Math.round(Math.abs(p.mood) * 100)}`,
		p.prices !== 1 && `Prices ${pct(p.prices)}`,
		p.upkeep > 0 && `Costs ${p.upkeep}`,
	]
		.filter(Boolean)
		.join(" · ");
};

export const TAX_STEP = 5;
export const TAX_MAX = 60;

export type Weather = "Clear" | "Windy" | "Storm";

/** What each level of a build is worth against the first, and how many a house of each level holds. */
export const LEVEL_WORTH = [1, 1.8, 3, 4.4, 6] as const;
export const HOUSE_HOLDS = [5, 9, 16, 26, 40] as const;
export const MAX_LEVEL = 5;
/** What each resident's household pays in before tax, each shift. */
export const RENT = 1;

/** Something a rank asks for beyond its residents. */
/** `wired`: every consumer has a power line. `harbour`: docks and ports enough for the traffic. `recognised`: the story's last step. `collected` and `taxed`: a catch taken in by hand and a tax rate set, once each, which is how a Mayor learns the town's two incomes. */
export type Need = "fed" | "powered" | "watered" | "school" | "clinic" | "hall" | "comms" | "content" | "wired" | "harbour" | "recognised" | "collected" | "taxed";

/**
 * What a town is called as it grows. Each rank takes its residents, everything in `needs`, and `goods` shipped
 * through the ports since the founding. `opens` is what changes when it is reached. The last is the goal.
 */
export const RANKS: readonly { at: number; label: string; needs: readonly Need[]; goods: number; opens: string }[] = [
	{ at: 0, label: "Base", needs: [], goods: 0, opens: "" },
	{ at: 20, label: "Colony", needs: ["fed", "powered", "watered", "collected", "taxed"], goods: 0, opens: "Tidal waves and visitors from the mainland can now arrive" },
	{ at: 60, label: "Settlement", needs: ["fed", "powered", "watered", "school", "wired"], goods: 0, opens: "Envoys now demand tribute: Lawyers and Diplomats can refuse them" },
	{ at: 150, label: "Town", needs: ["fed", "powered", "watered", "clinic", "harbour"], goods: 40, opens: "The mainland now contests your independence" },
	{ at: 400, label: "City", needs: ["fed", "powered", "watered", "hall", "comms", "harbour"], goods: 600, opens: "One rank left: Country, and independence" },
	{ at: 1000, label: "Country", needs: ["fed", "powered", "watered", "content", "harbour", "recognised"], goods: 3000, opens: "Recognised as a country" },
];
/** The banner when the last rank is reached. */
export const WON = "Independence";

/** A place to found the town: where it is and what the water there is good for (1 is ordinary). */
export interface Site {
	x: number;
	z: number;
	fish: number;
	ore: number;
	soil: number;
	/** Wave height against the climate's: under 1 is sheltered. */
	calm: number;
}

const grain = (ix: number, iz: number, seed: number) => {
	const v = Math.sin(ix * 127.1 + iz * 311.7 + seed * 74.7) * 43758.5453;
	return v - Math.floor(v);
};
/** Smooth noise, 0 to 1. */
const drift = (x: number, z: number, seed: number) => {
	const [ix, iz] = [Math.floor(x), Math.floor(z)];
	const [fx, fz] = [x - ix, z - iz];
	const [ux, uz] = [fx * fx * (3 - 2 * fx), fz * fz * (3 - 2 * fz)];
	return lerp(lerp(grain(ix, iz, seed), grain(ix + 1, iz, seed), ux), lerp(grain(ix, iz + 1, seed), grain(ix + 1, iz + 1, seed), ux), uz);
};
/** How rich the water is in fish, and the seabed in ore, at a point: 0 to 1. */
export const fishAt = (x: number, z: number) => smoothstep(0.2, 0.8, drift(x / 34, z / 34, 11));
export const oreAt = (x: number, z: number) => smoothstep(0.25, 0.85, drift(x / 26, z / 26, 47));

/**
 * The weather over a point of the sea at a moment: storm cells and windy belts some sixty units across, drifting
 * slowly east and north (about a unit every eight seconds), so that one place can be in a storm while another lies
 * calm, and a boat can sail into one or out of it. `storms` is the map's share of stormy weather; the same point and
 * time give the same weather to everyone.
 */
const stormField = (x: number, z: number, seconds: number) => {
	const [wx, wz] = [x - seconds * 0.12, z - seconds * 0.05];
	return 0.65 * drift(wx / 58, wz / 58, 71) + 0.35 * drift(wx / 23, wz / 23, 73);
};
export const weatherAt = (x: number, z: number, seconds: number, storms: number): Weather => {
	const v = stormField(x, z, seconds);
	if (v > 0.74 - storms * 0.55) return "Storm";
	if (v > 0.58 - storms * 0.3) return "Windy";
	return "Clear";
};
/** How deep into a storm a point is, 0 at its edge to 1 at its heart: where the seas are biggest. */
export const stormFury = (x: number, z: number, seconds: number, storms: number) => {
	const edge = 0.74 - storms * 0.55;
	return Math.min(1, Math.max(0, (stormField(x, z, seconds) - edge) / 0.14));
};
/** What the water at a point of the world is good for: a town that drifts is re-rated as it goes. */
export const siteAt = (x: number, z: number, blocked: (x: number, z: number) => boolean): Site => {
	const near = (r: number) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => blocked(x + r * Math.cos(k * 0.785), z + r * Math.sin(k * 0.785)));
	// Land close by breaks the swell, and washes soil and ore into the shallows.
	const lee = near(38);
	return {
		x,
		z,
		fish: 0.5 + 1.3 * fishAt(x, z),
		ore: 0.45 + 1.4 * oreAt(x, z) + (lee ? 0.25 : 0),
		soil: 0.65 + 0.7 * drift(x / 40, z / 40, 83) + (lee ? 0.3 : 0),
		calm: lee ? 0.6 : 0.9 + 0.4 * drift(x / 50, z / 50, 29),
	};
};

/** What a site is rated for, each 1 to 5: the survey's columns. */
export const SITE_COLUMNS: readonly { label: string; of: (site: Site) => number; raw: (site: Site) => number }[] = [
	{ label: "Fish", of: (site) => pips(site.fish, 0.5, 1.8), raw: (site) => site.fish },
	{ label: "Ore", of: (site) => pips(site.ore, 0.45, 2.1), raw: (site) => site.ore },
	{ label: "Soil", of: (site) => pips(site.soil, 0.65, 1.65), raw: (site) => site.soil },
	{ label: "Shelter", of: (site) => pips(-site.calm, -1.3, -0.6), raw: (site) => -site.calm },
];
/** A site's ratings, column by column. */
export const siteRatings = (site: Site) => SITE_COLUMNS.map((column) => column.of(site));
/** Whether one site is at least as good as another in every column and better in one: the other would never be picked. */
export const dominates = (a: Site, b: Site) => {
	const [p, q] = [siteRatings(a), siteRatings(b)];
	return p.every((v, c) => v >= (q[c] ?? 0)) && p.some((v, c) => v > (q[c] ?? 0));
};
/** The best site all round: the highest ratings in sum, of those the one whose worst is best, the earliest of equals. */
export const bestSite = (sites: readonly Site[]) => {
	const score = (site: Site) => siteRatings(site).reduce((sum, v) => sum + v, 0) * 10 + Math.min(...siteRatings(site));
	return sites.reduce((best, site, n) => (score(site) > score(sites[best] as Site) ? n : best), 0);
};

/** How far apart surveyed sites are kept, and how far from land. */
const SITE_APART = 30;
/** Every place a site could be: clear of any land, in the order the survey tries them. */
const siteCandidates = (blocked: (x: number, z: number) => boolean): Site[] => {
	const found: Site[] = [];
	for (let n = 0; n < 400; n++) {
		const a = grain(n, 3, 5) * Math.PI * 2;
		const d = 18 + grain(n, 9, 2) * 62;
		const [x, z] = [d * Math.cos(a), d * Math.sin(a)];
		const near = (r: number) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => blocked(x + r * Math.cos(k * 0.785), z + r * Math.sin(k * 0.785)));
		if (blocked(x, z) || near(12)) continue;
		found.push(siteAt(x, z, blocked));
	}
	return found;
};
/**
 * Six candidate sites clear of any land, spread over the water, each a choice. They are drawn from the places whose
 * ratings come to the same in sum, the highest sum that six can be found for: so no site is as good as another in
 * everything and better in something. The first are the best of those for fish, ore, soil and shelter, and the rest
 * are rated differently again where they can be. `version` 1 is the survey as worlds saved before this one had it: the
 * first six that fit, whatever they were good for.
 */
export const surveySites = (blocked: (x: number, z: number) => boolean, version = 2): Site[] => {
	const all = siteCandidates(blocked);
	const apart = (sites: readonly Site[], site: Site) => sites.every((s) => Math.hypot(s.x - site.x, s.z - site.z) >= SITE_APART);
	if (version < 2) {
		const sites: Site[] = [];
		for (const site of all) if (sites.length < 6 && apart(sites, site)) sites.push(site);
		return sites;
	}
	const sum = (site: Site) => siteRatings(site).reduce((total, v) => total + v, 0);
	const said = (site: Site) => siteRatings(site).join();
	/** The six for one sum: a leader for each column, then every other way of being rated, then more of the same. */
	const drawn = (level: number) => {
		const pool = all.filter((site) => sum(site) === level);
		const sites: Site[] = [];
		for (const column of SITE_COLUMNS) {
			const best = pool.filter((site) => !sites.includes(site) && apart(sites, site)).sort((p, q) => column.of(q) - column.of(p) || column.raw(q) - column.raw(p))[0];
			if (best && !sites.some((s) => said(s) === said(best))) sites.push(best);
		}
		for (const fresh of [true, false]) for (const site of pool) if (sites.length < 6 && !sites.includes(site) && apart(sites, site) && !(fresh && sites.some((s) => said(s) === said(site)))) sites.push(site);
		return sites;
	};
	const levels = [...new Set(all.map(sum))].sort((p, q) => q - p).map(drawn);
	const sites = levels.find((found) => found.length >= 6) ?? levels.sort((p, q) => q.length - p.length)[0] ?? [];
	// Where the water is too small for six of one sum, whatever else is still a choice against all of them.
	for (const site of all) if (sites.length < 6 && apart(sites, site) && sites.every((s) => !dominates(s, site) && !dominates(site, s))) sites.push(site);
	return sites;
};

/** Drift: metres a second the current runs in clear weather, what each weather makes of it, and how far from the middle of the map it turns back. */
export const CURRENT = 0.12;
export const CURRENT_IN: Record<Weather, number> = { Clear: 1, Windy: 1.6, Storm: 2.5 };
export const CURRENT_EDGE = [70, 110] as const;
/** Platforms an Anchor and a Foundation each hold against the current; a town short of hold drags at this share of the current for the share it is short. */
export const ANCHOR_HOLDS = 4;
export const FOUNDATION_HOLDS = 8;
export const DRAG = 0.5;
/** Metres from the town's edge within which a seabed build still serves it. */
export const SEABED_REACH = 25;
/** Metres a second a tug pushing on the town adds, with no anchor down. */
export const TUG_PUSH = 0.35;
/** An upper deck: what it costs, and how tall a build may stand under one. */
export const UPPER_COST = 60;
export const UPPER_CLEAR = 0.9;
/** How far under a deck's planks the floor of its lower deck is, and what one costs. */
export const LOWER_DEPTH = 1.5;
/**
 * Sea rooms stacked under a deck: level L (from 1) has its floor at `top - L * height` under the deck's planks and its
 * ceiling `height` over that, so level 1's ceiling is the hull's bottom. Corner radius `radius`; at most `levels` deep.
 */
export const SEA_ROOM = { top: -0.96, height: 0.3, radius: 0.82, levels: 4 } as const;
export const LOWER_COST = 90;
/** The most decks that can be stacked over one on the water. */
export const MOST_STOREYS = 4;
/** What can be built on an upper deck: nothing that needs the water, the ground or a hull of its own. */
export const UPPER_BUILDS: readonly BuildId[] = ["house", "solar", "comms", "drones", "school", "clinic", "hall", "lighthouse", "station", "aquarium", "factory", "wind"];
/** Founding another base: its price for the second (each one after costs as much again), and the rank it takes. */
export const BASE_COST = 300;
export const BASE_RANK = 2;
/** A shipping lane: what it costs, and what one carries each way each shift of power, food, ore and goods. */
export const LANE_COST = 120;
export const LANE_CARRIES = { power: 20, food: 20, ore: 10, goods: 10 } as const;

/** A rating out of five for a site's multiplier, between the worst and best there can be. */
export const pips = (value: number, worst: number, best: number) => Math.max(1, Math.min(5, Math.round(1 + (4 * (value - worst)) / (best - worst))));
