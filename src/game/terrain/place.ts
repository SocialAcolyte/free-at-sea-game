/**
 * What grows and lies where, by rule: every plant, rock and prop on the land and the seabed is one row of `RULES`,
 * its niche (the ground it takes, the heights, slopes, wet, light, warmth and shelter it stands), how it gathers
 * (blue-noise spacing, then clumps round seed points that are fixed in the world), how far from the shore it
 * stands (so the strand, the dune, the scrub and the wood follow one another inland), and how it fades at the edges
 * of its niche: smaller and sparser where conditions are only just good enough, and never outside them.
 *
 * Pure and deterministic: it reads only a `Terrain` (types.ts), with no three.js. `placeIn` lays one square chunk,
 * the same every time for the same terrain and chunk. Each rule names the models the game already draws it with
 * (`draws`); `GAPS` lists the rule kinds that have no fitting model yet.
 */
import type { Ground, Placed, Sample, Terrain } from "./types";

/** A range a rule stands in: low and high, either open (±Infinity). */
export type Band = readonly [number, number];
/** How a thing stands: trees and plants need ground that is not too steep; low growth, rocks and props less so. */
export type Form = "tree" | "plant" | "low" | "rock" | "prop" | "coral" | "sponge";

/** Which models the game already has for a rule kind: the land scatter's (`scatter.ts`), the land's own plants (`flora.ts`), the seabed's decor (`seabed.ts`) and the reef's growth (`ecology.ts`). */
export interface Draws {
	scatter?: "grass" | "fern" | "pebbles" | "shrub" | "boulder" | "driftwood";
	flora?: string;
	decor?: string;
	plant?: string;
}

export interface Rule {
	kind: string;
	form: Form;
	draws: Draws;
	/** The grounds it takes. */
	ground: readonly Ground[];
	/** Height of the ground (units; under 0 is the seabed). */
	height: Band;
	/** Slope, 0 flat to 1 sheer. */
	slope: Band;
	wet?: Band;
	light?: Band;
	warmth?: Band;
	shelter?: Band;
	/** How far inland (positive) or out from the shore (negative): the succession inland. */
	shore?: Band;
	/** Only at the foot of a drop: the ground within `foot` units rises at least this much. */
	foot?: number;
	/** How much of each band's width is its soft edge, where it grows smaller and sparser (0 to 0.5). */
	edge: number;
	/** No two nearer than this (units). */
	spacing: number;
	/** How much room it keeps from the things laid before it (bigger rules lay first). */
	room: number;
	/** The chance a spot well inside its niche is taken. */
	density: number;
	/** Its clumps: seed points one to a cell of this size (units), this likely to be a clump, of this radius; `floor` is how thick it is away from any clump. */
	clump: { cell: number; chance: number; radius: number; floor: number };
	/** Its size: a range, most of them small (`skew` above 1). */
	size: Band;
	skew: number;
	/** Most it may lay in a square unit, whatever else: a cap on what a chunk costs to draw. */
	budget: number;
}

const LAND_GROUND: readonly Ground[] = ["soil", "grass"];

/**
 * The rules, biggest first (so the big things take their room and the small fill round them). Units are the world's
 * (12 m); a person is about 0.15 tall.
 */
export const RULES: readonly Rule[] = [
	// ---- Land: woods inland, by warmth -------------------------------------------------------------------------
	{ kind: "palm", form: "tree", draws: { flora: "palm" }, ground: ["sand", "soil", "grass"], height: [0.08, 2.5], slope: [0, 0.45], warmth: [0.58, 1], shore: [0.3, 6], edge: 0.3, spacing: 0.9, room: 0.35, density: 0.55, clump: { cell: 6, chance: 0.55, radius: 2.6, floor: 0.12 }, size: [0.5, 0.95], skew: 1.2, budget: 0.6 },
	{ kind: "jungle", form: "tree", draws: { flora: "jungle" }, ground: LAND_GROUND, height: [0.2, 6], slope: [0, 0.5], warmth: [0.7, 1], wet: [0.45, 1], shore: [3, Infinity], edge: 0.3, spacing: 1.1, room: 0.45, density: 0.6, clump: { cell: 7, chance: 0.7, radius: 3.5, floor: 0.2 }, size: [0.7, 1.3], skew: 1.3, budget: 0.4 },
	{ kind: "broadleaf", form: "tree", draws: { flora: "oak" }, ground: LAND_GROUND, height: [0.25, 6], slope: [0, 0.5], warmth: [0.32, 0.8], wet: [0.25, 0.9], shore: [3.5, Infinity], edge: 0.3, spacing: 1.2, room: 0.45, density: 0.5, clump: { cell: 8, chance: 0.6, radius: 3.5, floor: 0.1 }, size: [0.6, 1.2], skew: 1.3, budget: 0.35 },
	{ kind: "conifer", form: "tree", draws: { flora: "pine" }, ground: ["soil", "grass", "gravel", "snow"], height: [0.2, 8], slope: [0, 0.55], warmth: [0, 0.45], shore: [1.5, Infinity], edge: 0.3, spacing: 0.9, room: 0.35, density: 0.55, clump: { cell: 7, chance: 0.65, radius: 3, floor: 0.15 }, size: [0.55, 1.2], skew: 1.2, budget: 0.5 },
	// ---- Land: stone, by slope --------------------------------------------------------------------------------
	{ kind: "outcrop", form: "rock", draws: { flora: "outcrop" }, ground: ["rock", "cliff", "gravel", "grass", "soil"], height: [0.05, 12], slope: [0.35, 0.92], edge: 0.2, spacing: 1.4, room: 0.5, density: 0.35, clump: { cell: 6, chance: 0.5, radius: 2.5, floor: 0.25 }, size: [0.35, 0.9], skew: 1.8, budget: 0.25 },
	{ kind: "boulder", form: "rock", draws: { scatter: "boulder", flora: "boulder" }, ground: ["rock", "gravel", "grass", "soil", "sand", "snow"], height: [0, 12], slope: [0.05, 0.75], edge: 0.25, spacing: 0.7, room: 0.2, density: 0.3, clump: { cell: 4, chance: 0.5, radius: 1.6, floor: 0.1 }, size: [0.08, 0.4], skew: 2.2, budget: 1 },
	// ---- Land: scrub and the strand's succession inland -----------------------------------------------------------
	{ kind: "shrub", form: "plant", draws: { scatter: "shrub", flora: "bush" }, ground: ["soil", "grass", "sand"], height: [0.12, 6], slope: [0, 0.5], warmth: [0.15, 1], wet: [0.1, 0.95], shore: [1.2, Infinity], edge: 0.3, spacing: 0.75, room: 0.18, density: 0.5, clump: { cell: 5, chance: 0.6, radius: 2, floor: 0.15 }, size: [0.16, 0.34], skew: 1.4, budget: 1.6 },
	{ kind: "mangrove", form: "tree", draws: { flora: "mangrove" }, ground: ["mud", "sand"], height: [-0.12, 0.15], slope: [0, 0.25], warmth: [0.7, 1], shelter: [0.5, 1], shore: [-1, 1], edge: 0.3, spacing: 0.7, room: 0.3, density: 0.7, clump: { cell: 5, chance: 0.7, radius: 2.5, floor: 0.05 }, size: [0.4, 0.8], skew: 1.2, budget: 1 },
	{ kind: "driftwood", form: "prop", draws: { scatter: "driftwood", flora: "driftwood" }, ground: ["sand", "gravel"], height: [0.02, 0.45], slope: [0, 0.55], shelter: [0, 0.85], shore: [0, 1.6], edge: 0.3, spacing: 2.2, room: 0.25, density: 0.55, clump: { cell: 6, chance: 0.5, radius: 3, floor: 0.2 }, size: [0.22, 0.48], skew: 1.2, budget: 0.12 },
	{ kind: "wrack", form: "prop", draws: { flora: "wrack" }, ground: ["sand", "gravel"], height: [0.01, 0.35], slope: [0, 0.55], shore: [0, 1], edge: 0.35, spacing: 0.6, room: 0.05, density: 0.4, clump: { cell: 3, chance: 0.6, radius: 1.4, floor: 0.1 }, size: [0.15, 0.3], skew: 1.2, budget: 1.5 },
	{ kind: "shells", form: "prop", draws: { decor: "shell", flora: "shells" }, ground: ["sand", "gravel"], height: [0.01, 0.4], slope: [0, 0.5], shore: [0, 1.2], edge: 0.35, spacing: 0.35, room: 0.02, density: 0.35, clump: { cell: 2.5, chance: 0.5, radius: 1, floor: 0.15 }, size: [0.03, 0.07], skew: 1.5, budget: 4 },
	{ kind: "beachGrass", form: "low", draws: { scatter: "grass", flora: "tuft" }, ground: ["sand"], height: [0.08, 0.8], slope: [0, 0.5], shore: [0.3, 2.2], edge: 0.35, spacing: 0.22, room: 0.02, density: 0.55, clump: { cell: 2.5, chance: 0.6, radius: 1.2, floor: 0.08 }, size: [0.14, 0.26], skew: 1.2, budget: 12 },
	{ kind: "duneGrass", form: "low", draws: { scatter: "grass", flora: "marram" }, ground: ["sand"], height: [0.2, 2.5], slope: [0, 0.6], wet: [0, 0.6], shore: [0.9, 5], edge: 0.3, spacing: 0.18, room: 0.02, density: 0.7, clump: { cell: 3, chance: 0.7, radius: 1.6, floor: 0.15 }, size: [0.18, 0.32], skew: 1, budget: 18 },
	{ kind: "reeds", form: "low", draws: { flora: "reeds" }, ground: ["mud", "soil"], height: [-0.05, 0.5], slope: [0, 0.2], wet: [0.7, 1], shelter: [0.4, 1], shore: [-0.3, 2], edge: 0.3, spacing: 0.2, room: 0.02, density: 0.7, clump: { cell: 3, chance: 0.7, radius: 1.4, floor: 0.05 }, size: [0.18, 0.3], skew: 1, budget: 14 },
	{ kind: "fern", form: "plant", draws: { scatter: "fern", flora: "fern" }, ground: LAND_GROUND, height: [0.15, 6], slope: [0, 0.6], wet: [0.35, 1], warmth: [0.25, 1], shore: [2.5, Infinity], edge: 0.3, spacing: 0.3, room: 0.05, density: 0.55, clump: { cell: 3, chance: 0.6, radius: 1.5, floor: 0.1 }, size: [0.6, 1.1], skew: 1.3, budget: 8 },
	{ kind: "meadow", form: "low", draws: { scatter: "grass", flora: "tuft" }, ground: LAND_GROUND, height: [0.06, 8], slope: [0, 0.6], warmth: [0.2, 1], shore: [1.5, Infinity], edge: 0.3, spacing: 0.15, room: 0.02, density: 0.8, clump: { cell: 2.2, chance: 0.75, radius: 1.2, floor: 0.3 }, size: [0.16, 0.3], skew: 1, budget: 30 },
	{ kind: "tundra", form: "low", draws: { flora: "tundra" }, ground: ["grass", "gravel", "soil", "snow"], height: [0.04, 10], slope: [0, 0.55], warmth: [0, 0.3], edge: 0.3, spacing: 0.25, room: 0.02, density: 0.6, clump: { cell: 2.5, chance: 0.6, radius: 1.2, floor: 0.2 }, size: [0.12, 0.25], skew: 1.2, budget: 12 },
	{ kind: "cliffTuft", form: "low", draws: { scatter: "grass", flora: "thrift" }, ground: ["cliff", "rock"], height: [0.3, 12], slope: [0.55, 0.95], wet: [0.15, 1], edge: 0.25, spacing: 0.4, room: 0.03, density: 0.35, clump: { cell: 2, chance: 0.5, radius: 0.8, floor: 0.05 }, size: [0.1, 0.2], skew: 1.3, budget: 3 },
	{ kind: "stones", form: "rock", draws: { scatter: "pebbles", flora: "pebbles" }, ground: ["rock", "gravel", "sand", "grass"], height: [0.01, 12], slope: [0, 0.8], edge: 0.25, spacing: 0.45, room: 0.05, density: 0.35, clump: { cell: 2.5, chance: 0.5, radius: 1.2, floor: 0.08 }, size: [0.6, 1.3], skew: 1.5, budget: 4 },
	// ---- Seabed: by light, warmth and shelter -------------------------------------------------------------------
	{ kind: "kelp", form: "plant", draws: { decor: "kelp", plant: "kelp", flora: "giantKelp" }, ground: ["rock", "gravel"], height: [-2.6, -0.15], slope: [0, 0.7], light: [0.3, 1], warmth: [0, 0.5], edge: 0.25, spacing: 0.45, room: 0.1, density: 0.65, clump: { cell: 4, chance: 0.7, radius: 2.2, floor: 0.1 }, size: [1.3, 2.8], skew: 1, budget: 4 },
	{ kind: "tableCoral", form: "coral", draws: { plant: "table", decor: "bommie", flora: "tableCoral" }, ground: ["reef", "rock"], height: [-1.4, -0.25], slope: [0, 0.4], light: [0.45, 1], warmth: [0.6, 1], shelter: [0.1, 0.8], edge: 0.25, spacing: 0.55, room: 0.2, density: 0.45, clump: { cell: 3, chance: 0.6, radius: 1.4, floor: 0.1 }, size: [0.13, 0.24], skew: 1.2, budget: 2 },
	{ kind: "branchCoral", form: "coral", draws: { plant: "branch", decor: "stag" }, ground: ["reef", "rock"], height: [-1, -0.06], slope: [0, 0.45], light: [0.55, 1], warmth: [0.6, 1], shelter: [0, 0.7], edge: 0.25, spacing: 0.3, room: 0.1, density: 0.65, clump: { cell: 2.5, chance: 0.7, radius: 1.2, floor: 0.15 }, size: [0.16, 0.28], skew: 1.2, budget: 6 },
	{ kind: "brainCoral", form: "coral", draws: { plant: "brain", decor: "brain" }, ground: ["reef", "rock", "sand"], height: [-1.6, -0.1], slope: [0, 0.4], light: [0.4, 1], warmth: [0.6, 1], shelter: [0.3, 1], edge: 0.25, spacing: 0.4, room: 0.12, density: 0.45, clump: { cell: 3, chance: 0.5, radius: 1.2, floor: 0.15 }, size: [0.12, 0.24], skew: 1.3, budget: 4 },
	{ kind: "seaFan", form: "coral", draws: { plant: "fan", decor: "fan" }, ground: ["reef", "rock"], height: [-3.5, -0.4], slope: [0.1, 0.9], light: [0.15, 0.8], warmth: [0.4, 1], shelter: [0, 0.6], edge: 0.25, spacing: 0.45, room: 0.1, density: 0.45, clump: { cell: 3, chance: 0.5, radius: 1.4, floor: 0.1 }, size: [0.14, 0.24], skew: 1.2, budget: 3 },
	{ kind: "sponge", form: "sponge", draws: { decor: "tubes", flora: "sponge" }, ground: ["reef", "rock", "gravel"], height: [-5, -0.8], slope: [0, 0.85], light: [0.05, 0.6], edge: 0.25, spacing: 0.4, room: 0.08, density: 0.4, clump: { cell: 3, chance: 0.5, radius: 1.3, floor: 0.12 }, size: [0.08, 0.2], skew: 1.4, budget: 3 },
	{ kind: "seagrass", form: "low", draws: { decor: "seagrass", plant: "seagrass" }, ground: ["sand", "mud"], height: [-1.6, -0.04], slope: [0, 0.3], light: [0.35, 1], shelter: [0.4, 1], edge: 0.3, spacing: 0.2, room: 0.02, density: 0.75, clump: { cell: 3.5, chance: 0.75, radius: 2, floor: 0.1 }, size: [0.7, 1.1], skew: 1, budget: 16 },
	{ kind: "rubble", form: "rock", draws: { decor: "crumb", flora: "rubble" }, ground: ["sand", "gravel", "rock", "reef", "mud"], height: [-8, -0.1], slope: [0, 0.45], foot: 0.3, edge: 0.25, spacing: 0.3, room: 0.04, density: 0.6, clump: { cell: 2, chance: 0.5, radius: 1, floor: 0.4 }, size: [0.05, 0.14], skew: 1.6, budget: 6 },
];

/** Rule kinds that have no model of their own yet, and what stands in for them: none now (flora.ts has the strand's shells, marram, tundra mats, outcrops, thrift, table coral, sponges and rubble). */
export const GAPS: Readonly<Record<string, string>> = {};

// ---------------------------------------------------------------------------------------------------------------
// Numbers that keep.
// ---------------------------------------------------------------------------------------------------------------

/** Mixes numbers into one seed (FNV-like). */
export const mix = (...parts: number[]) => {
	let h = 2166136261;
	for (const p of parts) {
		h = Math.imul(h ^ (Math.floor(p) | 0), 16777619);
		h ^= h >>> 13;
	}
	return h >>> 0;
};
const wordSeed = (word: string) => mix(...Array.from(word, (c) => c.charCodeAt(0)));
/** A seeded generator (mulberry32). */
export const random = (seed: number) => {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

/** Points over a square, none nearer another than `spacing` (dart throwing over Bridson's grid). */
export const poisson = (seed: number, x0: number, z0: number, size: number, spacing: number) => {
	const next = random(seed);
	const cell = spacing / Math.SQRT2;
	const side = Math.max(1, Math.ceil(size / cell));
	const grid = new Int32Array(side * side).fill(-1);
	const points: number[] = [];
	const tries = Math.ceil((size * size) / (spacing * spacing)) * 3;
	for (let t = 0; t < tries; t++) {
		const [x, z] = [next() * size, next() * size];
		const [ci, cj] = [Math.min(side - 1, Math.floor(x / cell)), Math.min(side - 1, Math.floor(z / cell))];
		let near = false;
		for (let j = Math.max(0, cj - 2); j <= Math.min(side - 1, cj + 2) && !near; j++) {
			for (let i = Math.max(0, ci - 2); i <= Math.min(side - 1, ci + 2); i++) {
				const k = grid[i + j * side] ?? -1;
				if (k >= 0 && Math.hypot((points[k * 2] ?? 0) - x, (points[k * 2 + 1] ?? 0) - z) < spacing) {
					near = true;
					break;
				}
			}
		}
		if (near) continue;
		grid[ci + cj * side] = points.length / 2;
		points.push(x, z);
	}
	for (let k = 0; k < points.length; k += 2) {
		points[k] = (points[k] ?? 0) + x0;
		points[k + 1] = (points[k + 1] ?? 0) + z0;
	}
	return points;
};

// ---------------------------------------------------------------------------------------------------------------
// The niche.
// ---------------------------------------------------------------------------------------------------------------

/** How well a value sits in a band: 0 outside, 1 well inside, rising over the soft edge (`edge` of its width) at each finite end. */
export const within = (v: number, band: Band | undefined, edge: number) => {
	if (!band) return 1;
	const [lo, hi] = band;
	if (!(v >= lo && v <= hi)) return 0;
	const width = Number.isFinite(lo) && Number.isFinite(hi) ? hi - lo : Infinity;
	const soft = Math.min(edge, 0.5) * (Number.isFinite(width) ? width : Math.max(1, Math.abs(Number.isFinite(lo) ? lo : hi)));
	if (soft <= 0) return 1;
	const a = Number.isFinite(lo) ? (v - lo) / soft : 1;
	const b = Number.isFinite(hi) ? (hi - v) / soft : 1;
	return Math.min(1, a, b);
};

/** A band over a measure that runs 0 to 1: an end at the measure's own end is open, with no soft edge there (flat ground is not the edge of "not steep"). */
const unit = (band: Band | undefined): Band | undefined => band && [band[0] <= 0 ? -Infinity : band[0], band[1] >= 1 ? Infinity : band[1]];

/** How well a sample suits a rule, 0 (outside its niche) to 1 (in its heart): the least of its bands' fits. */
export const fit = (rule: Rule, s: Sample) => {
	if (!rule.ground.includes(s.ground)) return 0;
	let f = 1;
	for (const [v, band] of [
		[s.height, rule.height],
		[s.slope, unit(rule.slope)],
		[s.wet, unit(rule.wet)],
		[s.light, unit(rule.light)],
		[s.warmth, unit(rule.warmth)],
		[s.shelter, unit(rule.shelter)],
		[s.shore, rule.shore],
	] as const) {
		f = Math.min(f, within(v, band, rule.edge));
		if (f <= 0) return 0;
	}
	return f;
};

/** How much the ground round a point rises above it within `reach`: a drop-off's foot shows a big rise close by. */
export const rise = (terrain: Terrain, x: number, z: number, height: number, reach: number) => {
	let most = 0;
	for (let k = 0; k < 8; k++) {
		const a = (k / 8) * Math.PI * 2;
		most = Math.max(most, terrain.sample(x + Math.cos(a) * reach, z + Math.sin(a) * reach).height - height);
	}
	return most;
};

/** How thick a rule's clumps are at a point: its floor away from any clump, up to 1 at a clump's heart. Seed points are fixed to the world, so clumps run across chunks. */
export const clumped = (rule: Rule, seed: number, x: number, z: number) => {
	const { cell, chance, radius, floor } = rule.clump;
	const [ci, cj] = [Math.floor(x / cell), Math.floor(z / cell)];
	let best = 0;
	for (let j = cj - 1; j <= cj + 1; j++) {
		for (let i = ci - 1; i <= ci + 1; i++) {
			const next = random(mix(seed, i, j, 31));
			if (next() > chance) continue;
			const [px, pz] = [(i + next()) * cell, (j + next()) * cell];
			const r = radius * (0.6 + 0.8 * next());
			const d = Math.hypot(x - px, z - pz) / r;
			best = Math.max(best, Math.exp(-d * d * 2));
		}
	}
	return floor + (1 - floor) * best;
};

// ---------------------------------------------------------------------------------------------------------------
// Laying a chunk.
// ---------------------------------------------------------------------------------------------------------------

/**
 * Lays a square chunk, `size` across from (`x0`, `z0`), by the rules (or only the `kinds` named): biggest first,
 * each at its spacing, kept from what was laid before by its room, thinned by its clumps and the edges of its niche,
 * and no more than its budget. The same chunk of the same terrain always gives the same things.
 */
export const placeIn = (terrain: Terrain, x0: number, z0: number, size: number, kinds?: readonly string[], rules: readonly Rule[] = RULES): Placed[] => {
	const out: Placed[] = [];
	// What has taken room so far, in cells a unit across: x, z and its room, for each.
	const taken = new Map<number, number[]>();
	const cellOf = (i: number, j: number) => (i + 32768) * 65536 + j + 32768;
	const crowds = (x: number, z: number, room: number) => {
		const [ci, cj] = [Math.floor(x), Math.floor(z)];
		for (let j = cj - 1; j <= cj + 1; j++) {
			for (let i = ci - 1; i <= ci + 1; i++) {
				const list = taken.get(cellOf(i, j));
				if (!list) continue;
				for (let k = 0; k < list.length; k += 3) if (Math.hypot((list[k] ?? 0) - x, (list[k + 1] ?? 0) - z) < (list[k + 2] ?? 0) + room) return true;
			}
		}
		return false;
	};
	const chunk = [Math.round(x0 * 64), Math.round(z0 * 64), Math.round(size * 64)];
	// A look over the chunk a unit apart first: a rule whose ground and heights are nowhere near it is not tried here.
	const step = Math.max(1, size / 8);
	const looks: Sample[] = [];
	for (let z = z0; z <= z0 + size + 1e-6; z += step) for (let x = x0; x <= x0 + size + 1e-6; x += step) looks.push(terrain.sample(x, z));
	const near = (rule: Rule) => looks.some((s) => rule.ground.includes(s.ground) && s.height > rule.height[0] - 0.6 && s.height < rule.height[1] + 0.6 && within(s.warmth, unit(rule.warmth && [rule.warmth[0] - 0.05, rule.warmth[1] + 0.05]), 0) > 0);
	for (const rule of rules) {
		if (kinds && !kinds.includes(rule.kind)) continue;
		if (!near(rule)) continue;
		const ruleSeed = mix(terrain.spec.seed, wordSeed(rule.kind));
		const points = poisson(mix(ruleSeed, ...chunk), x0, z0, size, rule.spacing);
		const next = random(mix(ruleSeed, ...chunk, 7));
		const cap = Math.max(1, Math.floor(rule.budget * size * size));
		let laid = 0;
		for (let p = 0; p < points.length && laid < cap; p += 2) {
			const [x, z] = [points[p] ?? 0, points[p + 1] ?? 0];
			const [r0, r1, r2] = [next(), next(), next()];
			// The clumps first: what they leave out costs no look at the ground.
			const thick = clumped(rule, ruleSeed, x, z);
			if (r0 > rule.density * thick) continue;
			const s = terrain.sample(x, z);
			const f = fit(rule, s);
			if (f <= 0) continue;
			// Sparser toward the niche's edges: the chance falls with the fit as well as away from the clumps.
			if (r0 > rule.density * thick * Math.sqrt(f)) continue;
			if (rule.foot !== undefined && rise(terrain, x, z, s.height, 0.6) < rule.foot) continue;
			if (crowds(x, z, rule.room)) continue;
			// Smaller toward the niche's edges, and biggest in a clump's heart.
			const grown = (0.55 + 0.45 * f) * (0.85 + 0.15 * thick);
			const scale = (rule.size[0] + (rule.size[1] - rule.size[0]) * r1 ** rule.skew) * grown;
			out.push({ kind: rule.kind, x, y: s.height, z, scale, turn: r2 * Math.PI * 2, seed: mix(ruleSeed, Math.round(x * 997), Math.round(z * 997)) });
			if (rule.room > 0.03) {
				const key = cellOf(Math.floor(x), Math.floor(z));
				const list = taken.get(key);
				if (list) list.push(x, z, rule.room);
				else taken.set(key, [x, z, rule.room]);
			}
			laid++;
		}
	}
	return out;
};

/** The rule of a kind, by name. */
export const ruleOf = (kind: string, rules: readonly Rule[] = RULES) => rules.find((r) => r.kind === kind);
/** The rule kinds the land scatter draws with each of its models. */
export const scatterKinds = (model: NonNullable<Draws["scatter"]>, rules: readonly Rule[] = RULES) => rules.filter((r) => r.draws.scatter === model).map((r) => r.kind);
