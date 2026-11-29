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
		mood: -0.14,
		storms: 0.45,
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
}

export const MODES: readonly ModeSpec[] = [
	{ id: "easy", label: "Easy", credits: 450, prices: 0.7, wages: 1.3, grow: 20, goal: 40, mood: 0.1, patience: 120, creative: false },
	{ id: "medium", label: "Medium", credits: 320, prices: 1, wages: 1, grow: 28, goal: 70, mood: 0, patience: 80, creative: false },
	{ id: "hard", label: "Hard", credits: 240, prices: 1.4, wages: 0.8, grow: 38, goal: 100, mood: -0.08, patience: 55, creative: false },
	{ id: "creative", label: "Creative", credits: 0, prices: 0, wages: 0, grow: 8, goal: 0, mood: 0.2, patience: 1e9, creative: true },
];

export type BuildId = "grass" | "house" | "fish" | "farm" | "mine" | "port" | "comms" | "drones" | "hall" | "school" | "clinic" | "solar" | "factory" | "street" | "dock";

export interface BuildSpec {
	id: BuildId;
	label: string;
	cost: number;
	/** Residents it needs to run. */
	jobs: number;
	/** What a fully staffed one makes each shift; the town takes its tax from this. */
	pay: number;
}

/** What can go on a bare deck. */
export const BUILDS: readonly BuildSpec[] = [
	{ id: "grass", label: "Park", cost: 8, jobs: 0, pay: 0 },
	{ id: "house", label: "House", cost: 20, jobs: 0, pay: 0 },
	{ id: "fish", label: "Fish", cost: 25, jobs: 2, pay: 10 },
	{ id: "farm", label: "Farm", cost: 15, jobs: 1, pay: 0 },
	{ id: "mine", label: "Mining", cost: 80, jobs: 4, pay: 35 },
	{ id: "solar", label: "Solar", cost: 45, jobs: 0, pay: 7 },
	{ id: "factory", label: "Factory", cost: 160, jobs: 4, pay: 22 },
	{ id: "port", label: "Port", cost: 320, jobs: 3, pay: 15 },
	{ id: "comms", label: "Communications", cost: 50, jobs: 1, pay: 0 },
	{ id: "drones", label: "Drones", cost: 70, jobs: 2, pay: 0 },
	{ id: "school", label: "School", cost: 120, jobs: 3, pay: 0 },
	{ id: "clinic", label: "Clinic", cost: 140, jobs: 3, pay: 0 },
	{ id: "hall", label: "Town Hall", cost: 250, jobs: 4, pay: 0 },
];

/** Seconds between paydays. */
export const SHIFT = 5;
/** What a harvested farm is worth before tax, and what the tug charges for a tow. */
export const HARVEST = 30;
/** What the yard builds: a flotation is a full deck to build on, a street a narrow causeway, a dock a pier for boats. */
export const PLATFORMS = [
	{ id: "flotation", label: "Flotation", cost: 30 },
	{ id: "street", label: "Street", cost: 12 },
	{ id: "dock", label: "Dock", cost: 18 },
] as const;
export type PlatformId = (typeof PLATFORMS)[number]["id"];
/** Streets and docks, for the things that ask what a deck is. */
export const FIXED: readonly BuildSpec[] = [
	{ id: "street", label: "Street", cost: 0, jobs: 0, pay: 0 },
	{ id: "dock", label: "Dock", cost: 0, jobs: 0, pay: 0 },
];
/** How long the yard takes to build one, in seconds. */
export const BUILD_TIME = 7;

/** Real seconds in one day. */
export const DAY_SECONDS = 210;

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
	const warm = lightAt(0.89);
	if (c < 0.95) return mixSky(lightAt(1), warm, smoothstep(0.9, 0.95, c));
	return mixSky(warm, lightAt(0), smoothstep(0.95, 1, c));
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
export const LEVEL_WORTH = [1, 1.8, 3] as const;
export const HOUSE_HOLDS = [5, 9, 16] as const;
export const MAX_LEVEL = 3;
/** What each resident's household pays in before tax, each shift. */
export const RENT = 0.6;

/** What a town is called as it grows, by residents. The last is the goal. */
export const RANKS = [
	{ at: 0, label: "Base" },
	{ at: 20, label: "Colony" },
	{ at: 60, label: "Settlement" },
	{ at: 150, label: "Town" },
	{ at: 400, label: "City" },
	{ at: 1000, label: "Country" },
] as const;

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

/** Six candidate sites clear of any land, spread over the water. */
export const surveySites = (blocked: (x: number, z: number) => boolean): Site[] => {
	const sites: Site[] = [];
	for (let n = 0; n < 400 && sites.length < 6; n++) {
		const a = grain(n, 3, 5) * Math.PI * 2;
		const d = 18 + grain(n, 9, 2) * 62;
		const [x, z] = [d * Math.cos(a), d * Math.sin(a)];
		const near = (r: number) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => blocked(x + r * Math.cos(k * 0.785), z + r * Math.sin(k * 0.785)));
		if (blocked(x, z) || near(12) || sites.some((s) => Math.hypot(s.x - x, s.z - z) < 30)) continue;
		// Land close by breaks the swell, and washes soil and ore into the shallows.
		const lee = near(38);
		sites.push({
			x,
			z,
			fish: 0.5 + 1.3 * fishAt(x, z),
			ore: 0.45 + 1.4 * oreAt(x, z) + (lee ? 0.25 : 0),
			soil: 0.65 + 0.7 * drift(x / 40, z / 40, 83) + (lee ? 0.3 : 0),
			calm: lee ? 0.6 : 0.9 + 0.4 * drift(x / 50, z / 50, 29),
		});
	}
	return sites;
};

/** A rating out of five for a site's multiplier, between the worst and best there can be. */
export const pips = (value: number, worst: number, best: number) => Math.max(1, Math.min(5, Math.round(1 + (4 * (value - worst)) / (best - worst))));
