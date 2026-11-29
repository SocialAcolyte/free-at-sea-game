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
	{ id: "easy", label: "Easy", credits: 80, prices: 0.7, wages: 1.3, grow: 20, goal: 40, mood: 0.1, patience: 120, creative: false },
	{ id: "medium", label: "Medium", credits: 50, prices: 1, wages: 1, grow: 28, goal: 70, mood: 0, patience: 80, creative: false },
	{ id: "hard", label: "Hard", credits: 30, prices: 1.4, wages: 0.8, grow: 38, goal: 100, mood: -0.08, patience: 55, creative: false },
	{ id: "creative", label: "Creative", credits: 0, prices: 0, wages: 0, grow: 8, goal: 0, mood: 0.2, patience: 1e9, creative: true },
];

export type BuildId = "grass" | "house" | "fish" | "farm" | "mine" | "port" | "comms" | "drones" | "hall" | "school" | "clinic";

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
	{ id: "grass", label: "Grass", cost: 5, jobs: 0, pay: 0 },
	{ id: "house", label: "House", cost: 20, jobs: 0, pay: 0 },
	{ id: "fish", label: "Fish", cost: 25, jobs: 2, pay: 10 },
	{ id: "farm", label: "Farm", cost: 15, jobs: 1, pay: 0 },
	{ id: "mine", label: "Mining", cost: 80, jobs: 4, pay: 35 },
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
export const TOW = 5;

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

/** How the town is run: one at a time. */
export const GOVERNMENTS: readonly Policy[] = [
	{ id: "meeting", label: "Town Meeting", income: 1, mood: 0.06, prices: 1.1, upkeep: 0 },
	{ id: "coop", label: "Co-op", income: 0.8, mood: 0.15, prices: 1, upkeep: 0 },
	{ id: "company", label: "Company Town", income: 1.3, mood: -0.15, prices: 1, upkeep: 0 },
	{ id: "freeport", label: "Free Port", income: 0.9, mood: 0, prices: 0.8, upkeep: 0 },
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
