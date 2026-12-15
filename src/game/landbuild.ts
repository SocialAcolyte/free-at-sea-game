/**
 * Building and planting on the land: the storey a part set on an island rests at, and the young plants a colonist
 * puts in the ground (a palm nut, a grass tuft, a broadleaf sapling ashore; a seagrass sprig on the seabed). Pure: it
 * is handed heights and days and reads nothing else. game.ts draws what is planted and keeps it in the save.
 */
import { DECK_Y, RISE } from "./blocks";

/** How far into the highest ground under it a part's foot may sit, as a share of a storey (a hand's depth). */
const SINK = 0.04;

/** The storey whose foot rests on ground `top` high (in the game's units over the water): none of it in the ground. */
export const landStorey = (top: number) => Math.ceil((top - DECK_Y) / RISE - SINK) || 0;

/** What can be planted ashore, and the one that goes in the water. */
export type PlantingKind = "palm" | "broadleaf" | "grass" | "seagrass";
/**
 * Each, with its seed's sign: one path about the origin within ten units of it, stroked with a round pen as the
 * picker draws its items (a coconut with its three eyes and a shoot; a sapling with its root ball; a tuft of blades
 * from a clod; a sprig of ribbons on its runner).
 */
export const PLANTINGS: Record<PlantingKind, { label: string; seed: string; land: boolean; days: number; icon: string }> = {
	palm: { label: "Coconut palm", seed: "Palm nut", land: true, days: 6, icon: "M-7 2a7 6.5 0 1 0 14 0a7 6.5 0 1 0-14 0ZM-2.5 0h.01M2.5 0h.01M0 3.5h.01M0-4.5Q.5-8.5 4.5-9.5M0-4.5Q-1.5-8-5.5-8" },
	broadleaf: { label: "Broadleaf tree", seed: "Sapling", land: true, days: 8, icon: "M0 5V-3M0-3Q-7.5-3-7.5-9.5Q0-9.5 0-3ZM0 1Q6.5 1 6.5-5.5Q0-5.5 0 1ZM-5 5H5L3.5 9.5H-3.5Z" },
	grass: { label: "Dune grass", seed: "Grass tuft", land: true, days: 2, icon: "M0 6V-9.5M-1 6Q-3-2-8-6M1 6Q3-1 8-4.5M-2.5 6Q-5.5 2-9.5 1M2.5 6Q6 3 9.5 3M-6 6H6L4.5 9.5H-4.5Z" },
	seagrass: { label: "Seagrass", seed: "Seagrass sprig", land: false, days: 3, icon: "M-9.5 8.5Q0 6 9.5 8.5M-4 7.5Q-7 2.5-4-2T-5-9.5M1 7Q4 2.5 1-2T3-8.5M5.5 7.5Q8 4 6 .5" },
};
export const PLANTING_KINDS = Object.keys(PLANTINGS) as PlantingKind[];
export const isPlantingKind = (k: string): k is PlantingKind => k in PLANTINGS;

/** One planted: where (world frame), what, and the day it went in. */
export interface Planting {
	kind: PlantingKind;
	x: number;
	z: number;
	/** The game day (fractional) it was planted. */
	day: number;
}

/** How grown one is on day `now`: 0 a sprig, 1 full grown. */
export const grownShare = (p: Planting, now: number) => Math.max(0, Math.min(1, (now - p.day) / PLANTINGS[p.kind].days));
/** Its stage: 0 seedling, 1 young, 2 grown (ready to take from again). */
export const stageOf = (p: Planting, now: number) => {
	const g = grownShare(p, now);
	return g >= 1 ? 2 : g >= 0.4 ? 1 : 0;
};
/** How big it is drawn, of full size: never smaller than a sprig. */
export const sizeOf = (p: Planting, now: number) => 0.18 + 0.82 * grownShare(p, now);

/** What the ground is like where something is to be planted. */
export interface Spot {
	/** The land's height there (units over the water); null over the sea. */
	land: number | null;
	/** The seabed's height there (units, below zero under the water). */
	bed: number;
	/** How steep the land is there (rise over run). */
	slope: number;
	/** Bare rock (a cliff, a boulder, dug to bedrock). */
	rock: boolean;
	/** The sea's warmth there, 0 polar to 1 tropical. */
	warm: number;
	/** Something built over it (a floor, a deck, a pier): it would grow in the shade of it. */
	covered?: boolean;
	/** Something standing there already: a trunk, a boulder, a house. */
	taken?: boolean;
}

/** Why a plant will not grow there; "" where it will. */
export type PlantRefusal = "" | "covered" | "taken" | "sea" | "land" | "shore" | "rock" | "steep" | "deep" | "cold";
export const PLANT_WHY: Record<Exclude<PlantRefusal, "">, string> = {
	covered: "Built over: it needs the open sky",
	taken: "Something already stands there",
	sea: "It needs ground, not water",
	land: "Seagrass grows on the seabed",
	shore: "Too near the water: the salt kills it",
	rock: "Bare rock: no soil to root in",
	steep: "Too steep to take root",
	deep: "Too deep: too dark to grow",
	cold: "Too cold for it here",
};
/** The highest land that is still the wash of the waves (units: about 1 m). */
const SHORE = 0.08;
/** The deepest seagrass grows, in light (units: about 12 m). */
const LIGHT_DEPTH = -1;
/** Steeper than this (rise over run, about 40 degrees) nothing roots. */
const STEEP = 0.85;

/** Whether a kind can be planted at a spot, and if not why. */
export const plantRefused = (kind: PlantingKind, at: Spot): PlantRefusal => {
	const one = PLANTINGS[kind];
	if (at.covered) return "covered";
	if (one.land) {
		if (at.land === null) return "sea";
		if (at.land < SHORE && kind !== "grass") return "shore";
		if (at.land < 0.02) return "shore";
		if (at.rock) return "rock";
		if (at.slope > STEEP) return "steep";
		if (kind === "palm" && at.warm < 0.45) return "cold";
		return at.taken ? "taken" : "";
	}
	if (at.land !== null && at.land > 0) return "land";
	if (at.rock) return "rock";
	if (at.bed < LIGHT_DEPTH) return "deep";
	if (at.warm < 0.15) return "cold";
	return at.taken ? "taken" : "";
};

/** What gathering a thing yields to plant: a palm's fruit a nut, driftwood a sapling, kelp a seagrass sprig. */
export const seedFrom = (item: string): PlantingKind | null => (item === "fruit" ? "palm" : item === "wood" ? "broadleaf" : item === "kelp" ? "seagrass" : null);

/** The saved form: kinds and seeds carried, as plain numbers. */
export interface PlantingSave {
	plants: [string, number, number, number][];
	seeds: Partial<Record<PlantingKind, number>>;
}
export const plantingSave = (plants: readonly Planting[], seeds: ReadonlyMap<PlantingKind, number>): PlantingSave => ({
	plants: plants.map((p) => [p.kind, +p.x.toFixed(4), +p.z.toFixed(4), +p.day.toFixed(3)]),
	seeds: Object.fromEntries([...seeds].filter(([, n]) => n > 0)),
});
export const plantingRestore = (save: PlantingSave | undefined | null): { plants: Planting[]; seeds: Map<PlantingKind, number> } => {
	const plants: Planting[] = [];
	for (const row of save?.plants ?? []) {
		const [kind, x, z, day] = row;
		if (isPlantingKind(kind) && [x, z, day].every(Number.isFinite)) plants.push({ kind, x, z, day });
	}
	const seeds = new Map<PlantingKind, number>();
	for (const [k, n] of Object.entries(save?.seeds ?? {})) if (isPlantingKind(k) && typeof n === "number" && n > 0) seeds.set(k, Math.floor(n));
	return { plants, seeds };
};
