/**
 * Places: what lies round the water the town floats on. Open ocean has nothing; the others put land in view and keep
 * loose pontoons off it. The land is a faceted sheet laid over a height that is worked out from a shoreline (beaches
 * that shelve, rocky points, coves, cliffs), painted by height and slope, then dressed from `flora.ts` for the climate.
 * What is drawn is what is walked on: `ground` reads the same faces.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { Batch, type FloraId, floe, flora, floraUsed, proto } from "./flora";
import { type BiomeSpec, BIOMES, biomeOf } from "./biomes";
import { buildKarst, KARST_FRAGMENT, KARST_SANDS, KARST_VERTEX, karstBlocked, karstFooting, karstWays, type Way } from "./karst";
import { Cover, type CoverId, createScatter, type Palette, type ScatterSource, seedOfWord } from "./scatter";
import { floorAt, rockAround, ruleFloor } from "./seabed";
import { paint } from "./terrain/paint";
import { placeIn } from "./terrain/place";
import { GEN_REACH, generatedSea, seaField, terrain } from "./terrain/sea";
import type { Sample } from "./terrain/types";
import { createFarLand, type Faces3 } from "./farland";
import { BAND, bedrockAt, DIG, type DigField, layerTint, sliceFace } from "./dig";
import { cutCaveMouths } from "./caveview";
import { beam, blob, box, cone, FRAGMENT, gable, GROUND_FRAGMENT, LAMP, painted, post, type Rgb, rooted, shade, STILL, swaying, taper, tinted, tube, vertexMany, WINDOW, type Xyz } from "./shapes";

export interface PlaceSpec {
	id: string;
	label: string;
}

export const PLACES: readonly PlaceSpec[] = [
	{ id: "ocean", label: "Open Ocean" },
	{ id: "islands", label: "Islands" },
	{ id: "canal", label: "Canal" },
	{ id: "coast", label: "City Coast" },
	{ id: "lake", label: "Lake" },
];

const GRASS: Rgb = [0.32, 0.52, 0.24];
const ROCK: Rgb = [0.5, 0.48, 0.45];
const SNOW: Rgb = [0.93, 0.94, 0.96];
const SNOW2: Rgb = [0.84, 0.88, 0.94];
const TRUNK: Rgb = [0.34, 0.24, 0.16];
const STONE: Rgb = [0.66, 0.66, 0.63];
const WALL: Rgb = [0.9, 0.86, 0.78];
const TILE: Rgb = [0.7, 0.3, 0.2];
const DARK: Rgb = [0.14, 0.15, 0.17];
const RED: Rgb = [0.78, 0.18, 0.14];
const WHITE: Rgb = [0.94, 0.94, 0.92];
const PLANK: Rgb = [0.46, 0.38, 0.28];
const PLANK_OLD: Rgb = [0.38, 0.35, 0.31];
/** What the land fades to under deep water: the seabed's own silt. */
const DEEP: Rgb = [0.27, 0.35, 0.37];

type Part = THREE.BufferGeometry;
const p = painted;
const TAU = Math.PI * 2;

const mulberry = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (a: number, b: number, x: number) => {
	const t = clamp((x - a) / (b - a));
	return t * t * (3 - 2 * t);
};
const gauss = (d: number, w: number) => Math.exp(-(d * d) / (w * w));
/** The turn from bearing `b` to bearing `a`, the short way round. */
const angd = (a: number, b: number) => {
	let d = (a - b) % TAU;
	if (d > Math.PI) d -= TAU;
	if (d < -Math.PI) d += TAU;
	return d;
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const hash2 = (x: number, z: number) => {
	const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
	return v - Math.floor(v);
};
/** Smooth noise, 0 to 1, a unit across. */
const noise = (x: number, z: number, seed = 0) => {
	const [ix, iz] = [Math.floor(x), Math.floor(z)];
	const [fx, fz] = [x - ix, z - iz];
	const [ux, uz] = [fx * fx * (3 - 2 * fx), fz * fz * (3 - 2 * fz)];
	const at = (dx: number, dz: number) => hash2(ix + dx + seed * 17.3, iz + dz - seed * 9.1);
	return lerp(lerp(at(0, 0), at(1, 0), ux), lerp(at(0, 1), at(1, 1), ux), uz);
};

/** What a climate makes of the same land: its paints, how far up a beach the sea washes, and what grows. */
interface Climate {
	/** Metres above still water the swell reaches up a beach: wet below, dry above. */
	wash: number;
	sand: readonly [Rgb, Rgb];
	wet: Rgb;
	/** Sand seen through shallow water. */
	shoal: Rgb;
	/** Seagrass in the meadows on the sandy shelf: its blades, and the bed it darkens from above. */
	seagrass: Rgb;
	/** How much one face of a beach differs from the next: shingle is speckled, sand is even. */
	speck: number;
	grass: readonly [Rgb, Rgb, Rgb];
	scrub: Rgb;
	/** The ground under trees. */
	floor: Rgb;
	/** Open ground above where trees grow. */
	high: readonly [Rgb, Rgb];
	rock: readonly [Rgb, Rgb];
	rockWet: Rgb;
	boulder: Rgb;
	path: Rgb;
	stream: Rgb;
	snow: boolean;
	/** Trees: on the sand's edge, along the front of a wood, deep in it, and on sheltered shores; the one that has been clawed; how big they grow. */
	trees: { shore: FloraId; edge: FloraId; deep: FloraId; inland: FloraId; inlandDeep: FloraId; clawed: FloraId; size: number };
	/** Woods in clumps with gaps rather than a wall, and the share of inland left open. */
	sparse: boolean;
	open: number;
	under: readonly (readonly [FloraId, Rgb])[];
	mats: readonly Rgb[];
	tuft: Rgb;
	reef: FloraId;
	ice: boolean;
	/** The shallows: their colour, the sand showing through, and how strongly they tint the sea. */
	shallows: Rgb;
	bed: Rgb;
	clear: number;
}
const CLIMATES: Record<string, Climate> = {
	// Tropics: pale sand, palms on the beach and broadleaf behind, turquoise shallows.
	lagoon: {
		wash: 0.22,
		sand: [
			[0.86, 0.78, 0.58],
			[0.8, 0.71, 0.52],
		],
		wet: [0.62, 0.54, 0.4],
		shoal: [0.74, 0.8, 0.64],
		seagrass: [0.16, 0.42, 0.14],
		speck: 0.06,
		grass: [
			[0.38, 0.6, 0.24],
			[0.31, 0.53, 0.22],
			[0.45, 0.62, 0.27],
		],
		scrub: [0.3, 0.46, 0.2],
		floor: [0.14, 0.29, 0.14],
		high: [
			[0.44, 0.54, 0.27],
			[0.52, 0.52, 0.32],
		],
		rock: [
			[0.5, 0.44, 0.38],
			[0.41, 0.36, 0.32],
		],
		rockWet: [0.27, 0.25, 0.23],
		boulder: [0.5, 0.45, 0.4],
		path: [0.63, 0.51, 0.35],
		stream: [0.36, 0.62, 0.66],
		snow: false,
		trees: { shore: "palm", edge: "jungle", deep: "jungleCrown", inland: "jungle", inlandDeep: "jungleCrown", clawed: "clawedJungle", size: 1 },
		sparse: false,
		open: 0.38,
		under: [
			["broad", [1, 1, 1]],
			["fern", [0.2, 0.5, 0.2]],
			["bush", [0.16, 0.4, 0.18]],
			["fern", [0.26, 0.56, 0.22]],
		],
		mats: [],
		tuft: [0.62, 0.66, 0.3],
		reef: "coral",
		ice: false,
		shallows: [0.08, 0.82, 0.76],
		bed: [0.92, 0.92, 0.7],
		clear: 0.8,
	},
	// High Seas: grey sand, pines grown the way the wind blows, heath on the heights, dark rock.
	"high-seas": {
		wash: 0.5,
		sand: [
			[0.62, 0.56, 0.43],
			[0.55, 0.5, 0.4],
		],
		wet: [0.38, 0.35, 0.29],
		shoal: [0.5, 0.54, 0.46],
		seagrass: [0.16, 0.34, 0.14],
		speck: 0.07,
		grass: [
			[0.28, 0.42, 0.2],
			[0.24, 0.37, 0.18],
			[0.34, 0.42, 0.2],
		],
		scrub: [0.26, 0.31, 0.17],
		floor: [0.13, 0.23, 0.15],
		high: [
			[0.3, 0.22, 0.27],
			[0.32, 0.3, 0.18],
		],
		rock: [
			[0.32, 0.32, 0.34],
			[0.25, 0.25, 0.28],
		],
		rockWet: [0.17, 0.18, 0.2],
		boulder: [0.4, 0.4, 0.42],
		path: [0.47, 0.4, 0.3],
		stream: [0.34, 0.5, 0.56],
		snow: false,
		trees: { shore: "pine", edge: "pine", deep: "pine", inland: "oak", inlandDeep: "fir", clawed: "clawedOak", size: 1 },
		sparse: false,
		open: 0.46,
		under: [
			["fern", [0.56, 0.38, 0.18]],
			["bush", [0.2, 0.32, 0.16]],
			["mat", [0.5, 0.32, 0.46]],
			["fern", [0.3, 0.42, 0.2]],
		],
		mats: [
			[0.44, 0.26, 0.4],
			[0.38, 0.35, 0.18],
		],
		tuft: [0.6, 0.6, 0.36],
		reef: "kelp",
		ice: false,
		shallows: [0.14, 0.5, 0.5],
		bed: [0.66, 0.66, 0.52],
		clear: 0.5,
	},
	// Arctic: shingle, bare dark rock, snow lying in patches, low scrub, a few stunted spruce, ice at the tide line.
	"north-swell": {
		wash: 0.75,
		sand: [
			[0.5, 0.52, 0.55],
			[0.43, 0.45, 0.49],
		],
		wet: [0.3, 0.32, 0.36],
		shoal: [0.36, 0.42, 0.44],
		seagrass: [0.16, 0.3, 0.16],
		speck: 0.26,
		grass: [
			[0.4, 0.41, 0.27],
			[0.46, 0.42, 0.26],
			[0.34, 0.38, 0.27],
		],
		scrub: [0.32, 0.32, 0.25],
		floor: [0.19, 0.24, 0.2],
		high: [
			[0.31, 0.31, 0.34],
			[0.37, 0.37, 0.39],
		],
		rock: [
			[0.28, 0.29, 0.32],
			[0.21, 0.22, 0.25],
		],
		rockWet: [0.12, 0.13, 0.16],
		boulder: [0.32, 0.33, 0.36],
		path: [0.36, 0.35, 0.33],
		stream: [0.72, 0.84, 0.92],
		snow: true,
		trees: { shore: "spruce", edge: "spruce", deep: "spruce", inland: "spruce", inlandDeep: "spruce", clawed: "clawedDead", size: 1.25 },
		sparse: true,
		open: 0.66,
		under: [
			["mat", [0.3, 0.33, 0.2]],
			["mat", [0.6, 0.5, 0.26]],
			["bush", [0.24, 0.28, 0.2]],
			["boulder", [0.32, 0.33, 0.36]],
		],
		mats: [
			[0.3, 0.33, 0.2],
			[0.6, 0.5, 0.26],
			[0.5, 0.2, 0.16],
		],
		tuft: [0.62, 0.58, 0.4],
		reef: "kelp",
		ice: true,
		shallows: [0.3, 0.52, 0.54],
		bed: [0.44, 0.48, 0.5],
		clear: 0.36,
	},
};

/**
 * What of a place can be walked on, and what stands in the way: filled in as the land is made, in the place's own
 * metres. `LAND` holds the land's own faces (never trees or houses); `SOLID` is each building, boulder and trunk as a
 * disc, [x, z, radius]; `EDGE` is where a walker can stand at the tree line; `FLOES` is ice afloat, [x, z, size, turn].
 */
export class Faces {
	/**
	 * Faces lower than this are not ground to stand on (`at`), but kept in `deep`, if there is one: the land's flank down
	 * to the seabed, which a swimmer cannot pass into and nothing lives inside.
	 */
	constructor(private readonly lowest = -1.6) {}
	deep: Faces | null = null;
	private flat: number[] = [];
	/** What each face's ground is, for what is scattered over it (`scatter.ts`): 0 for none, or a face of something built. */
	private cover: number[] = [];
	private filed = new Map<number, number[]>();
	/** The first face that is something built over the land (a jetty's deck) rather than the land itself: those come last. */
	private built = Infinity;
	private static readonly CELL = 3;
	get size() {
		return this.flat.length / 9;
	}
	clear() {
		this.flat = [];
		this.cover = [];
		this.filed = new Map();
		this.built = Infinity;
	}
	/** A face of something built to walk on, standing over the land: add these after all the land. */
	deck(a: Xyz, b: Xyz, c: Xyz) {
		this.built = Math.min(this.built, this.flat.length / 9);
		this.add(a, b, c);
	}
	add(a: Xyz, b: Xyz, c: Xyz, cover: CoverId = Cover.none) {
		// Walls have no footprint, and nothing far under the water is ground: only faces that can be stood on are kept.
		const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
		if (Math.abs(area) < 1e-4) return;
		if (Math.max(a[1], b[1], c[1]) < this.lowest) {
			this.deep?.add(a, b, c, cover);
			return;
		}
		const id = this.flat.length / 9;
		this.flat.push(...a, ...b, ...c);
		this.cover[id] = cover;
		const cell = Faces.CELL;
		const [x0, x1, z0, z1] = [Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0]), Math.min(a[2], b[2], c[2]), Math.max(a[2], b[2], c[2])];
		for (let x = Math.floor(x0 / cell); x <= Math.floor(x1 / cell); x++) {
			for (let z = Math.floor(z0 / cell); z <= Math.floor(z1 / cell); z++) {
				const key = (x + 2048) * 4096 + z + 2048;
				const list = this.filed.get(key);
				if (list) list.push(id);
				else this.filed.set(key, [id]);
			}
		}
	}
	geometry(part: Part) {
		const from = part.getAttribute("position");
		const order = part.index;
		const count = order ? order.count : from.count;
		for (let n = 0; n + 2 < count; n += 3) {
			const [a, b, c] = [0, 1, 2].map((k) => {
				const i = order ? order.getX(n + k) : n + k;
				return [from.getX(i), from.getY(i), from.getZ(i)] as Xyz;
			}) as [Xyz, Xyz, Xyz];
			this.add(a, b, c);
		}
	}
	/** The lowest face over a point, or null where there is none: for what hangs over the water, the underside of an overhang. */
	low(x: number, z: number): number | null {
		const list = this.filed.get((Math.floor(x / Faces.CELL) + 2048) * 4096 + Math.floor(z / Faces.CELL) + 2048);
		if (!list) return null;
		let least: number | null = null;
		for (const id of list) {
			const y = this.on(id, x, z);
			if (y !== null && (least === null || y < least)) least = y;
		}
		return least;
	}
	/** The height of face `id` over a point, or null if the point is not under it. */
	private on(id: number, x: number, z: number): number | null {
		const [f, o] = [this.flat, id * 9];
		const [ax, ay, az, bx, by, bz, cx, cy, cz] = [f[o] ?? 0, f[o + 1] ?? 0, f[o + 2] ?? 0, f[o + 3] ?? 0, f[o + 4] ?? 0, f[o + 5] ?? 0, f[o + 6] ?? 0, f[o + 7] ?? 0, f[o + 8] ?? 0];
		const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
		const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
		const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
		if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) return null;
		return u * ay + v * by + (1 - u - v) * cy;
	}
	/** What the ground is at a point: that of the top face of the land itself there. */
	coverAt(x: number, z: number): CoverId {
		const list = this.filed.get((Math.floor(x / Faces.CELL) + 2048) * 4096 + Math.floor(z / Faces.CELL) + 2048);
		if (!list) return Cover.none;
		let [top, cover] = [-Infinity, 0];
		for (const id of list) {
			if (id >= this.built) continue;
			const y = this.on(id, x, z);
			if (y !== null && y > top) [top, cover] = [y, this.cover[id] ?? 0];
		}
		return cover as CoverId;
	}
	/** The top of the land at a point, or null where there is none; `bare` leaves out whatever is built over it. */
	at(x: number, z: number, bare = false): number | null {
		const list = this.filed.get((Math.floor(x / Faces.CELL) + 2048) * 4096 + Math.floor(z / Faces.CELL) + 2048);
		if (!list) return null;
		const f = this.flat;
		let top: number | null = null;
		for (const id of list) {
			if (bare && id >= this.built) continue;
			const o = id * 9;
			const [ax, ay, az, bx, by, bz, cx, cy, cz] = [f[o] ?? 0, f[o + 1] ?? 0, f[o + 2] ?? 0, f[o + 3] ?? 0, f[o + 4] ?? 0, f[o + 5] ?? 0, f[o + 6] ?? 0, f[o + 7] ?? 0, f[o + 8] ?? 0];
			const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
			const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
			const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
			if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
			const y = u * ay + v * by + (1 - u - v) * cy;
			if (top === null || y > top) top = y;
		}
		return top;
	}
}
let LAND = new Faces();
/** The undersides of rock standing over open water: a notch's roof, an arch's soffit. Not ground: what a boat passes under. */
let ROOF = new Faces();
let SOLID: [number, number, number][] = [];
let EDGE: [number, number][] = [];
let FLOES: [number, number, number, number][] = [];
/** Seagrass on the shelf: [x, z, y, thickness], about every half unit inside a meadow. */
let MEADOW: [number, number, number, number][] = [];
/** Faces built to walk on over the land, kept until all the land is made. */
let DECKS: [Xyz, Xyz, Xyz][] = [];
/** What was left behind and where, for the gallery to find: [kind, x, z]. */
let SIGNS: [string, number, number][] = [];
const walkable = <T extends Part>(part: T): T => {
	LAND.geometry(part);
	return part;
};
const solid = <T>(x: number, z: number, radius: number, parts: T): T => {
	SOLID.push([x, z, radius]);
	return parts;
};
const blockedBy = (x: number, z: number, room: number) => SOLID.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r + room);
/** How steep the land is at a point: rise over run, the worse of two ways. */
const tilt = (x: number, z: number, y: number) => Math.max(Math.abs((LAND.at(x + 0.45, z) ?? y) - y), Math.abs((LAND.at(x, z + 0.45) ?? y) - y)) / 0.45;

/** The land at a point: its height, how far in from the waterline it is (out to sea below 0), and what kind of shore that is. */
interface Shore {
	y: number;
	s: number;
	/** 1 on a sandy shore, 0 on a rocky one. */
	sand: number;
	/** How wide the beach is here. */
	wide: number;
	/** 1 in the bed of a stream. */
	gully: number;
	/** Whether the nearest water is a lagoon's. */
	lagoon: boolean;
	/** The bearing of the sea from here. */
	out: number;
}
/** A stretch of land to mesh, paint and dress. */
interface Land {
	field: (x: number, z: number) => Shore;
	seed: number;
	/** The height of the berm at the back of its beaches. */
	top: number;
	/** Its tallest ground, and where the trees stop. */
	peak: number;
	treeTop: number;
	/** Dunes: sand all over, a grove at most. */
	low: boolean;
	/** A stack of rock standing in the sea. */
	stack: boolean;
	/** Out of the wind: trees grow straight. */
	sheltered: boolean;
	/** A tower's top, where it is level enough to hold soil: its paint. Left out, a stack's top is bare and whitened. */
	cap?: Rgb;
	/** Old lava: how much of it lies at a point, 0 to 1. Nothing grows on it. */
	lava?: (x: number, z: number) => number;
	/** A long shore is planted more thinly (a share of an island's planting), and only this far inland in any detail. */
	thin?: number;
	reach?: number;
	/** Where nothing grows or lies: a camp, a path, the ground a building stands on. */
	bare: (x: number, z: number) => boolean;
	/** Ground worn by feet. */
	worn: (x: number, z: number) => boolean;
	/** Visits points on a grid `cell` metres apart, all over it. */
	scan: (cell: number, visit: (x: number, z: number) => void) => void;
	/** Visits its shore about every `step` metres: `at(s)` is the point `s` metres in from the waterline there. */
	along: (step: number, visit: (at: (s: number) => readonly [number, number], n: number) => void) => void;
	batch: (x: number, z: number) => Batch;
}

/** A sandy shore's height `s` metres in from the waterline: shallows that shelve, a foreshore, a berm, and a drop to the seabed offshore. */
const beach = (s: number, wide: number, top: number) =>
	s <= 0 ? (s > -3.5 ? -0.5 * (-s / 3.5) ** 1.15 : s > -6 ? -0.5 + (s + 3.5) : -3 + (s + 6) * 2.5) : s < wide ? top * (1 - (1 - s / wide) ** 1.7) : top + 0.05 * Math.min(s - wide, 12);
/** A rocky shore's: deep water close in, and a ledge too steep to climb. */
const rocky = (s: number, top: number) => (s <= 0 ? (s > -1 ? 1.3 * s : s > -4 ? -1.3 + (s + 1) * 0.75 : -3.55 + (s + 4) * 2.6) : s < 1.4 ? (top + 0.3) * (1 - (1 - s / 1.4) ** 2) : top + 0.3 + 0.05 * Math.min(s - 1.4, 12));

/** How far behind the back of the beach, or the top of the rocks, a point is: woods start at 0. */
const backOf = (shore: Shore) => shore.s - (shore.sand > 0.5 || shore.lagoon ? shore.wide + 1.2 : 2.4);
/** Whether trees stand at a point: 1 along the front of a wood, 2 deep in it. */
const wooded = (land: Land, clim: Climate, x: number, z: number, shore: Shore): 0 | 1 | 2 => {
	const back = backOf(shore);
	if (land.stack || back < 0 || shore.y < land.top + 0.1 || shore.y > land.treeTop || shore.gully > 0.6 || land.bare(x, z)) return 0;
	if (land.low) return back > 0.6 && shore.y > land.top + 0.3 && noise(x / 4.2, z / 4.2, land.seed) > (clim.sparse ? 0.62 : 0.46) ? 1 : 0;
	if (back < 3.2) return clim.sparse && noise(x / 3.4, z / 3.4, land.seed + 5) < 0.5 ? 0 : 1;
	return noise(x / 6.5, z / 6.5, land.seed + 2) > clim.open ? 2 : 0;
};
/**
 * How thick seagrass grows at a point of a sandy shelf, 0 to 1: in meadows with sand between them, from just under
 * the low water across the flat of the shelf, thinning out on the drop beyond it (about 12 m).
 */
const meadowAt = (land: Land, x: number, z: number, y: number) =>
	smoothstep(0.42, 0.58, 0.8 * noise(x / 3.4, z / 3.4, land.seed + 23) + 0.2 * noise(x / 0.9, z / 0.9, land.seed + 29)) * smoothstep(-0.05, -0.14, y) * smoothstep(-1.3, -0.8, y);
/** The paint of one face of the land, from where it is, how high and how steep. */
const paintOf = (land: Land, clim: Climate, x: number, z: number, y: number, ny: number, shore: Shore): Rgb => {
	const slope = Math.sqrt(Math.max(0, 1 - ny * ny)) / Math.max(ny, 0.05);
	const patch = noise(x / 4.3, z / 4.3, 3);
	const sandy = shore.sand > 0.5 || shore.lagoon;
	let speck = 0.05;
	let paint: Rgb;
	const strata = clim.rock[(Math.floor(y / 0.42 + patch * 1.6) & 1) as 0 | 1];
	if (y < -clim.wash - 0.06) {
		// Always under the water: sand or rock, going to the seabed's silt with depth.
		paint = mix(sandy && slope < 1.3 ? clim.shoal : clim.rockWet, DEEP, smoothstep(0.8, 5, -y));
	} else if (land.stack && land.cap) {
		// A tower: pale limestone streaked dark down its faces where the rain runs, undercut black at the waterline where
		// the sea has eaten a notch, and green only where a ledge will hold a root and over its crown.
		const crown = y > land.peak * (0.8 + 0.1 * patch);
		const ledge = y > 1.2 + 1.5 * patch && (slope < 1.5 || crown || (slope < 3 && noise(x / 3.5, y / 1.6, land.seed + 3) > 0.62));
		const streak = smoothstep(0.5, 0.75, noise(x / 1.7, z / 1.7, land.seed));
		paint = y < clim.wash * 1.6 ? shade(clim.rockWet, 0.6) : ledge ? shade(land.cap, 0.8 + 0.45 * patch) : mix(mix(strata, WHITE, 0.12), clim.rockWet, 0.65 * streak);
	} else if (land.stack) paint = slope > 0.8 || y < 0.3 ? (y < clim.wash * 0.7 ? clim.rockWet : strata) : mix(clim.rock[0], WHITE, 0.45);
	else if (land.lava && land.lava(x, z) > 0.5) {
		// Old lava: black and ropy, and near where it came out of the ground still lit in its cracks.
		const hot = land.lava(x, z) > 0.97 && noise(x / 0.7, z / 0.7, 31) > 0.7;
		paint = hot ? [1.5, 0.3, 0.04] : shade([0.075, 0.07, 0.075], 0.7 + 0.6 * noise(x / 1.3, z / 1.3, 17));
		speck = hot ? 0 : 0.12;
	}
	else if (slope > 1.2 || (!sandy && shore.s < 1.5)) paint = y < clim.wash * 0.7 ? clim.rockWet : strata;
	else if (shore.gully > 0.6 && shore.s > 0.2) paint = clim.snow ? clim.rock[0] : mix(clim.rockWet, clim.path, 0.5);
	else if (land.worn(x, z) && y > clim.wash) paint = clim.path;
	else if ((sandy && shore.s < shore.wide + 0.3 + (noise(x / 1.1, z / 1.1, 8) - 0.5) * 1.1) || y < clim.wash) {
		paint = y < clim.wash ? clim.wet : clim.sand[patch > 0.5 ? 0 : 1];
		speck = clim.speck;
	} else if (land.low && wooded(land, clim, x, z, shore) === 0) {
		// Dunes: sand, with marram holding the tops.
		paint = noise(x / 2.3, z / 2.3, land.seed + 4) > 0.56 && y > land.top + 0.25 ? mix(clim.grass[2], clim.sand[1], 0.35) : clim.sand[patch > 0.5 ? 0 : 1];
		speck = clim.speck;
	} else if (y > land.treeTop) {
		// Above the trees: heath on an island; on the mountains round a lake, bare rock and then snow.
		if (land.sheltered) paint = y > land.treeTop * 1.7 + patch * 6 && slope < 1.4 ? SNOW : slope > 0.55 ? strata : mix(clim.rock[0], clim.scrub, 0.5);
		else paint = slope > 0.7 ? clim.rock[1] : clim.high[patch > 0.5 ? 0 : 1];
	}
	else if (wooded(land, clim, x, z, shore) && slope < 1) paint = clim.floor;
	else paint = slope > 0.72 ? clim.scrub : clim.grass[Math.min(2, Math.floor(patch * 3)) as 0 | 1 | 2];
	// Seagrass darkens the sand where it grows, so a meadow reads from the boat as well as from among it.
	if (y < -0.04 && sandy && slope < 1.3 && !land.stack) paint = mix(paint, mix(clim.seagrass, [0.02, 0.06, 0.04], 0.55), 0.9 * meadowAt(land, x, z, y));
	// Snow lies where it is high or hollow, not on faces too steep to hold it or where feet have been.
	if (clim.snow && y > land.top + 0.15 && slope < 1.25 && !land.stack && shore.gully < 0.72 && !land.worn(x, z)) {
		const lying = noise(x / 3.3, z / 3.3, 9) + 0.55 * smoothstep(0.25, 0.9, y / Math.max(land.peak, 3)) - 0.25 * slope;
		if (lying > 0.62) {
			paint = lying > 0.75 ? SNOW : SNOW2;
			speck = 0.03;
		}
	}
	return shade(paint, 1 - speck + 2 * speck * hash2(x * 3.1, z * 2.7));
};

/** Lays a sheet of land over rings of points, each ring closed and either as many points as the next or half or twice as many; a ring of one point is a middle. */
const sheet = (rings: readonly (readonly [number, number])[][], land: Land, clim: Climate) => {
	const high = rings.map((ring) => ring.map(([x, z]) => [x, land.field(x, z).y, z] as Xyz));
	const face = (a: Xyz, b: Xyz, c: Xyz) => {
		const [x, y, z] = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
		const [nx, ny, nz] = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
		const up = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
		const shore = land.field(x, z);
		land.batch(x, z).tri(a, b, c, paintOf(land, clim, x, z, y, up, shore), true);
		LAND.add(a, b, c, coverOf(land, clim, x, z, y, up, shore));
	};
	for (let k = 0; k + 1 < high.length; k++) {
		const [A, B] = [high[k] as Xyz[], high[k + 1] as Xyz[]];
		const [fewer, more, same] = A.length <= B.length ? [A, B, A.length === B.length] : [B, A, false];
		const of = (ring: Xyz[], n: number) => ring[((n % ring.length) + ring.length) % ring.length] as Xyz;
		if (same) {
			for (let j = 0; j < A.length; j++) {
				// The diagonal alternates, so the facets do not all lean one way.
				if ((j + k) % 2) {
					face(of(A, j), of(A, j + 1), of(B, j));
					face(of(A, j + 1), of(B, j + 1), of(B, j));
				} else {
					face(of(A, j), of(A, j + 1), of(B, j + 1));
					face(of(A, j), of(B, j + 1), of(B, j));
				}
			}
		} else if (fewer.length === 1) {
			for (let j = 0; j < more.length; j++) face(of(fewer, 0), of(more, j), of(more, j + 1));
		} else {
			for (let i = 0; i < fewer.length; i++) {
				face(of(fewer, i), of(more, 2 * i), of(more, 2 * i + 1));
				face(of(fewer, i), of(more, 2 * i + 1), of(fewer, i + 1));
				face(of(fewer, i + 1), of(more, 2 * i + 1), of(more, 2 * i + 2));
			}
		}
	}
};

/** What the ground of one face of the land is, for what is scattered over it round the eye (`scatter.ts`): by the same rules it is painted and planted by. */
const coverOf = (land: Land, clim: Climate, x: number, z: number, y: number, up: number, shore: Shore): CoverId => {
	if (y < 0.02 || shore.gully > 0.5 || land.bare(x, z) || land.worn(x, z) || (land.lava?.(x, z) ?? 0) > 0.4) return Cover.none;
	if (land.stack) return land.cap ? Cover.open : Cover.rock;
	const sandy = shore.sand > 0.5 || shore.lagoon;
	if (sandy && shore.s < shore.wide + 0.9) return y > clim.wash + 0.12 ? Cover.sand : Cover.none;
	if ((!sandy && shore.s < 2.3) || up < 0.72 || y > land.treeTop + 0.6 || clim.snow) return Cover.rock;
	return wooded(land, clim, x, z, shore) ? Cover.wood : Cover.open;
};
/** Stands trees, undergrowth and boulders on a stretch of land, strews its beaches, and notes where its tree line is. */
const dress = (land: Land, clim: Climate) => {
	const put = (id: FloraId, x: number, z: number, sink: number, turn: number, s: number, tall = s, tone: Rgb | number = 1, pick = hash2(x, z) * 97) => {
		const y = LAND.at(x, z);
		if (y === null) return null;
		land.batch(x, z).put(flora(id, pick), x, y - sink, z, turn, s, tall, tone);
		return y;
	};
	// Trees.
	land.scan(0.92, (gx, gz) => {
		const [x, z] = [gx + (hash2(gx, gz) - 0.5) * 0.7, gz + (hash2(gz + 7.7, gx) - 0.5) * 0.7];
		const shore = land.field(x, z);
		const wood = wooded(land, clim, x, z, shore);
		const k = hash2(x + 3.3, z + 11.1);
		// Close together along the front of a wood, so it stands as a wall; further apart behind, where only their tops show.
		// Far inland of a long shore there are only the tops of the biggest.
		const far = shore.s > (land.reach ?? Infinity);
		if (!wood || k > (far ? 0.022 : (wood === 2 ? 0.38 : 0.58) * (land.thin ?? 1))) return;
		const y = LAND.at(x, z);
		if (y === null || y < land.top || tilt(x, z, y) > 0.65 || blockedBy(x, z, 0.3)) return;
		const back = backOf(shore);
		const front = back < 1.4 && (shore.sand > 0.5 || shore.lagoon);
		// Only the first trees are seen whole; the ones behind them are the simpler kind.
		const whole = !far && (back < 1.7 || hash2(x + 1.9, z) < 0.3);
		const id: FloraId = hash2(x + 6.1, z + 2.3) < 0.03 ? "snag" : land.sheltered ? (whole ? clim.trees.inland : clim.trees.inlandDeep) : front ? clim.trees.shore : whole ? clim.trees.edge : clim.trees.deep;
		const s = (far ? 2.2 + 50 * k : wood === 2 ? 1.3 + 2.2 * k : 0.85 + 0.9 * k) * clim.trees.size * (land.low ? 0.85 : 1);
		// Palms lean out over the sand; pines stand as the wind has bent them; the rest face any way.
		const turn = id === "palm" ? -shore.out + (hash2(z, x) - 0.5) * 1.4 : id === "pine" ? (hash2(z, x) - 0.5) * 0.5 : hash2(z, x) * TAU;
		put(id, x, z, 0.02, turn, s, s * (0.9 + 0.3 * hash2(x + 9, z)), 0.88 + 0.24 * hash2(x, z + 5));
		SOLID.push([x, z, 0.06 * s]);
	});
	// Undergrowth at the edge of the wood, marram on the back of the beach, heath and boulders on open ground.
	land.scan(0.72, (gx, gz) => {
		const [x, z] = [gx + (hash2(gx + 1.3, gz) - 0.5) * 0.6, gz + (hash2(gz + 4.1, gx) - 0.5) * 0.6];
		const shore = land.field(x, z);
		if (land.stack || shore.y < 0.02 || shore.s > (land.reach ?? Infinity) || land.bare(x, z) || shore.gully > 0.5) return;
		// On a long shore, fewer of everything.
		if (land.thin && hash2(x + 0.7, z + 9.9) > land.thin) return;
		const k = hash2(x + 17.3, z + 1.7);
		const sandy = shore.sand > 0.5 || shore.lagoon;
		const back = backOf(shore);
		const tone = 0.85 + 0.3 * hash2(x + 2, z + 8);
		const turn = hash2(z, x) * TAU;
		if (!sandy && shore.s < 2.3) {
			// A rocky shore: boulders at the foot of it, some big enough to walk round.
			if (k > 0.13) return;
			const s = 0.6 + 1.6 * hash2(x + 5, z) ** 2;
			if (put("boulder", x, z, 0.08 * s, turn, s, s * (0.7 + 0.5 * hash2(x, z + 3)), shade(clim.boulder, tone)) !== null && s > 0.8) SOLID.push([x, z, 0.24 * s]);
			return;
		}
		if (sandy && shore.s < shore.wide + 0.9) {
			// Broken shell and small stones all over the sand, so it is not bare underfoot.
			if (k > 0.86) put("specks", x, z, 0, turn, 0.8 + 1.4 * hash2(x, z + 6), 1, shade(clim.sand[0], 1.05));
			if (shore.y < clim.wash + 0.2) return;
			if (shore.s > shore.wide - 1.5 && k < 0.34) put("tuft", x, z, 0, turn, 1.2 + hash2(x, z + 6), 1.3 + hash2(x + 4, z), shade(clim.tuft, tone));
			else if (clim.trees.shore === "palm" && shore.s > shore.wide - 1.3 && k < (shore.lagoon || land.low ? 0.44 : 0.36)) {
				// A palm out on the sand by itself, leaning to the water.
				const s = 0.9 + 0.6 * hash2(x, z + 6);
				put("palm", x, z, 0.02, -shore.out + (hash2(z, x) - 0.5) * 1.6, s, s, tone);
				SOLID.push([x, z, 0.06 * s]);
			}
			else if (k > 0.985) put("pebbles", x, z, 0, turn, 1, 1, shade(clim.boulder, 1.1 * tone));
			return;
		}
		if (shore.y < land.top) return;
		const wood = wooded(land, clim, x, z, shore);
		// Whether a wood begins just inland of here.
		const inland = [x - Math.cos(shore.out) * 1.3, z - Math.sin(shore.out) * 1.3] as const;
		const fringe = !wood && back > -1.3 && back < 2.2 && wooded(land, clim, inland[0], inland[1], land.field(inland[0], inland[1])) > 0;
		const y = LAND.at(x, z);
		if (y === null || tilt(x, z, y) > 0.9) return;
		if (wood === 1 && k > (clim.sparse ? 0.85 : 0.66)) {
			// Thicket between the first trunks: what is behind it cannot be seen from the sand.
			const s = 1.4 + 1.1 * hash2(x, z + 13);
			put("thicket", x, z, 0.02, turn, s, s * (0.9 + 0.5 * hash2(x + 7, z)), shade(mix(clim.floor, clim.scrub, 0.45), 0.85 + 0.4 * hash2(x + 2, z + 8)));
			return;
		}
		if (fringe ? k < 0.6 : wood ? k < 0.2 : false) {
			const [id, tint] = clim.under[Math.floor(hash2(x + 31, z) * clim.under.length)] as readonly [FloraId, Rgb];
			const s = 0.8 + 0.7 * hash2(x, z + 13);
			put(id, x, z, id === "boulder" ? 0.06 : 0, turn, s, s, shade(tint, tone));
			return;
		}
		if (wood) return;
		const high = y > land.treeTop;
		if (k < (high ? 0.05 : 0.014)) {
			const s = 0.5 + 1.3 * hash2(x + 5, z) ** 2;
			if (put("boulder", x, z, 0.07 * s, turn, s, s * (0.7 + 0.5 * hash2(x, z + 3)), shade(clim.boulder, tone)) !== null && s > 0.8) SOLID.push([x, z, 0.24 * s]);
		} else if (clim.mats.length && k < (high ? 0.22 : 0.09)) put("mat", x, z, 0, turn, 0.8 + hash2(x, z + 13), 1, shade(clim.mats[Math.floor(hash2(x + 31, z) * clim.mats.length)] as Rgb, tone));
		else if (!high && k > 0.972) put("bush", x, z, 0, turn, 0.8 + 0.6 * hash2(x, z + 13), 1, shade(clim.under[clim.under.length - 2]?.[1] ?? GRASS, tone));
		else if (!high && land.low && k > 0.8) put("tuft", x, z, 0, turn, 1.2 + hash2(x, z + 6), 1.3, shade(clim.tuft, tone));
	});
	// Along the shore: what the tide leaves, what grows under the water, and where the tree line is.
	land.along(1.05, (at, n) => {
		const k = hash2(n * 1.37 + land.seed, n * 0.71);
		const k2 = hash2(n * 0.53, n * 2.11 + land.seed);
		const [x0, z0] = at(0.3);
		const shore = land.field(x0, z0);
		if (land.stack) return;
		const sandy = shore.sand > 0.5 || shore.lagoon;
		const turn = -shore.out + Math.PI / 2 + (k2 - 0.5) * 0.7;
		if (sandy && shore.wide > 1) {
			// The tide line: weed along it, a bleached trunk now and then, ice where it is cold enough.
			const line = shore.wide * (1 - (1 - (clim.wash + 0.07) / land.top) ** (1 / 1.7));
			const [x, z] = at(line + (k2 - 0.5) * 0.25);
			if (!land.bare(x, z)) {
				if (k < 0.42) put("wrack", x, z, 0, turn, 0.9 + k2 * 0.8, 1, 0.85 + 0.3 * k2);
				else if (k < 0.5 && !shore.lagoon) {
					const [dx, dz] = at(line + 0.45 + k2 * 0.5);
					put("driftwood", dx, dz, 0, turn + (k2 - 0.5), 0.9 + k2 * 1.1);
				} else if (clim.ice && k < 0.78) {
					const [ix, iz] = at(line - 0.3 - k2 * 0.9);
					const s = 0.7 + k2 * 1.5;
					if (put("ice", ix, iz, 0.03, k2 * TAU, s, s * (0.8 + 0.5 * k)) !== null && s > 1.3) SOLID.push([ix, iz, 0.17 * s]);
				}
			}
		} else if (shore.sand > 0.2 && shore.sand < 0.8 && k < 0.3 && !shore.lagoon) {
			// Where sand gives way to rock: a pool the tide leaves.
			const [x, z] = at(0.75);
			const y = LAND.at(x, z);
			if (y !== null && tilt(x, z, y) < 1.2) put("tidePool", x, z, 0, k2 * TAU, 1.5, 1);
		}
		if (k2 < 0.2 && !shore.lagoon) {
			const [x, z] = at(-5 - k * 1.3);
			const under = land.field(x, z);
			const grown = sandy || k < 0.5;
			// Nothing down there stands tall enough to break the surface in a swell.
			const s = Math.min(1.2 + k2 * 12, (-under.y - 1.4) / 0.85);
			if (s > 0.8) land.batch(x, z).put(flora(grown ? clim.reef : "boulder", n), x, under.y - 0.03, z, k * TAU, Math.min(s, 2.4), s, grown ? 1 : shade(clim.rockWet, 1.3));
		}
		// Seagrass meadows on the sandy shelf: noted here, grown round whoever is looking (see `createScenery`).
		if (sandy) {
			for (let s = -0.3; s > -4.6; s -= 0.3) {
				const [x, z] = at(s + (hash2(n, s * 3.1) - 0.5) * 0.4);
				const under = land.field(x, z);
				const thick = meadowAt(land, x, z, under.y);
				if (thick > 0.05 && !land.bare(x, z)) MEADOW.push([x, z, under.y, thick]);
			}
		}
		if (clim.ice && k > 0.72 && !shore.lagoon) FLOES.push([...at(-4.5 - k2 * 6), 0.7 + k2 * 1.6, k * TAU]);
		if (n % 2 === 0) {
			// The tree line: a place to stand in front of the first trunks, where a wood begins just behind.
			const [x, z] = at(sandy ? shore.wide + 0.75 : 1.9);
			const [bx, bz] = at(sandy ? shore.wide + 2.2 : 3.6);
			if (wooded(land, clim, bx, bz, land.field(bx, bz))) EDGE.push([x, z]);
		}
	});
};

/** An island: where it is, how big, how its coast runs and what stands on it. Bearings are measured from the bearing of the town, so 0 faces it. */
interface Isle {
	x: number;
	z: number;
	r: number;
	seed: number;
	/** The coast's radius as a share of `r` before anything is added to it, and the most it may reach. */
	base?: number;
	reach?: number;
	/** How ragged the coast is. */
	rough?: number;
	/** Coves and points: bearing, half-width in radians, and depth as a share of `r` (a cove is negative). */
	coast?: readonly (readonly [number, number, number])[];
	/** Stretches of rocky shore: bearing and half-width. */
	rocky?: readonly (readonly [number, number])[];
	/** Hills: bearing and distance (a share of `r`) from the middle, height, and radius as a share of `r`. */
	hills?: readonly (readonly [number, number, number, number])[];
	/** Cliffs standing straight out of the sea: bearing, half-width, height. */
	cliffs?: readonly (readonly [number, number, number])[];
	/** A stream bed running down to the shore: its bearing, and how far out from the middle it starts as a share of `r`. */
	gully?: readonly [number, number];
	/** A lagoon: bearing and distance of its middle, its radius (shares of `r`), and the bearing of its mouth. */
	lagoon?: readonly [number, number, number, number];
	/** Level ground for something to stand on: bearing, distance, radius in metres. */
	pad?: readonly [number, number, number];
	low?: boolean;
	/** A stack of rock this tall, nothing else. */
	stack?: number;
	/** Where trees stop, if they stop below the top. */
	treeTop?: number;
	/** What was left behind: each a kind, a bearing, and (for some) how far in from the waterline. */
	signs?: readonly (readonly ["camp" | "boat" | "shelter" | "jetty" | "path" | "cairn" | "marker", number, number?])[];
	/** Stacks standing off it: bearing, distance as a share of `r`, radius and height in metres. */
	stacks?: readonly (readonly [number, number, number, number])[];
	/** A crater in it: bearing and distance of its middle (a share of `r`), its radius and its depth in metres. */
	crater?: readonly [number, number, number, number];
	/** Old lava flows from the crater down to the sea: the bearing each runs out on, and its half-width in radians. */
	flows?: readonly (readonly [number, number])[];
	/** A stack's top: how level it is (1 a table, 0 broken), and what grows on it. */
	flat?: number;
	cap?: Rgb;
	/** Planted only this far in from the shore in any detail, and this thinly: for land too big to plant all over. */
	thin?: number;
	plantReach?: number;
}

const SHORE_RINGS = [-10, -7.6, -5.8, -4.4, -3.4, -2.5, -1.7, -1.05, -0.55, -0.18, 0.15, 0.5, 0.95, 1.5, 2.15, 2.9, 3.8, 4.8, 5.9, 7.2];

/** Makes an island's land in a batch of its own: the sheet, what grows on it, and what was left there. */
const island = (isle: Isle, clim: Climate, batch: Batch) => {
	const toward = Math.atan2(-isle.z, -isle.x);
	const random = mulberry(isle.seed);
	const waves = [2, 3, 5].map((k, n) => [k, (isle.rough ?? 1) * ([0.05, 0.04, 0.022][n] as number) * (0.5 + random()), random() * TAU] as const);
	const top = clim.wash + 0.45;
	const radius = (th: number) => {
		let f = isle.base ?? 0.9;
		for (const [k, a, ph] of waves) f += a * Math.cos(k * th + ph);
		for (const [a, w, d] of isle.coast ?? []) f += d * gauss(angd(th, toward + a), w);
		return isle.r * clamp(f, 0.3, isle.reach ?? 1.13);
	};
	const hardAt = (th: number) => (isle.rocky ?? []).reduce((most, [a, w]) => Math.max(most, gauss(angd(th, toward + a), w)), 0);
	const coveAt = (th: number) => (isle.coast ?? []).reduce((most, [a, w, d]) => (d < 0 ? Math.max(most, gauss(angd(th, toward + a), w)) : most), 0);
	const hills = (isle.hills ?? []).map(([a, d, h, r]) => ({ x: isle.x + Math.cos(toward + a) * d * isle.r, z: isle.z + Math.sin(toward + a) * d * isle.r, h, r: r * isle.r }));
	const peak = isle.stack ?? hills.reduce((most, hill) => Math.max(most, hill.h), 0) + top;
	const crater = isle.crater ? { x: isle.x + Math.cos(toward + isle.crater[0]) * isle.crater[1] * isle.r, z: isle.z + Math.sin(toward + isle.crater[0]) * isle.crater[1] * isle.r, r: isle.crater[2], deep: isle.crater[3], rim: isle.crater[3] * 0.18 } : null;
	const lavaAt = (x: number, z: number) => {
		if (!crater || !isle.flows) return 0;
		const [lx, lz] = [x - crater.x, z - crater.z];
		const d = Math.hypot(lx, lz);
		if (d < crater.r * 0.7) return 1;
		const th = Math.atan2(lz, lx);
		// A flow winds a little, and spreads as it nears the sea.
		const most = isle.flows.reduce((best, [a, w]) => Math.max(best, gauss(angd(th, toward + a + 0.12 * Math.sin(d * 0.21 + a * 5)), w * (0.7 + d / (isle.r * 1.6)))), 0);
		return most * (0.9 + 0.2 * noise(x / 2.1, z / 2.1, isle.seed + 13)) + (d < crater.r * 1.25 ? 0.4 : 0);
	};
	const lagoon = isle.lagoon ? { x: Math.cos(toward + isle.lagoon[0]) * isle.lagoon[1] * isle.r, z: Math.sin(toward + isle.lagoon[0]) * isle.lagoon[1] * isle.r, r: isle.lagoon[2] * isle.r, mx: Math.cos(toward + isle.lagoon[3]), mz: Math.sin(toward + isle.lagoon[3]), deep: 0.35 + clim.wash * 1.2 } : null;
	const raw = (x: number, z: number): Shore => {
		const [lx, lz] = [x - isle.x, z - isle.z];
		const d = Math.hypot(lx, lz);
		const th = Math.atan2(lz, lx);
		const R = radius(th);
		let s = R - d;
		let out = th;
		// A stack: sheer from the water, its top broken rather than cut level.
		if (isle.stack) {
			const broken = lerp(0.62 + 0.7 * noise(x * 0.9, z * 0.9, isle.seed), 0.94 + 0.1 * noise(x * 0.3, z * 0.3, isle.seed), isle.flat ?? 0);
			return { y: s > 0 ? isle.stack * (1 - (1 - clamp(s / Math.min(R, 2.5 + (isle.flat ?? 0) * 3 + (1 - (isle.flat ?? 0)) * R))) ** (isle.cap ? 5.5 : 3.2)) * broken + 0.15 : Math.max(2.4 * s, -14), s, sand: 0, wide: 0, gully: 0, lagoon: false, out };
		}
		let sand = isle.low ? 1 : 1 - smoothstep(0.3, 0.7, hardAt(th));
		let wide = sand * (3.2 + 2.4 * coveAt(th)) * (isle.low ? 1.2 : 1);
		let y = lerp(rocky(s, top), beach(s, wide, top), sand);
		let still = false;
		if (lagoon) {
			const [qx, qz] = [lx - lagoon.x, lz - lagoon.z];
			let inner = Math.hypot(qx, qz) - lagoon.r;
			// The mouth: a channel from the lagoon out through the rim.
			if (qx * lagoon.mx + qz * lagoon.mz > 0) inner = Math.min(inner, Math.abs(qx * lagoon.mz - qz * lagoon.mx) - 1.5);
			const floor = -lagoon.deep * (1 - (1 - clamp(-inner / 2)) ** 2);
			if (inner <= 0 && s <= 0) y = Math.min(y, floor);
			else if (inner < s) {
				[s, sand, wide, still, out] = [inner, 1, 2.6, true, Math.atan2(-qz, -qx)];
				y = inner <= 0 ? floor : beach(inner, wide, top);
			}
		}
		let gully = 0;
		if (s > 0) {
			const mask = smoothstep(lerp(0.2, wide - 0.4, sand), lerp(2.6, wide + 5.5, sand), s);
			let relief = isle.low ? 0.8 * noise(x / 3.1, z / 3.1, isle.seed + 3) : 0;
			for (const hill of hills) {
				const t = Math.hypot(x - hill.x, z - hill.z) / hill.r;
				if (t < 1) relief += hill.h * (0.55 * (1 - t * t) ** 2 + 0.45 * (1 - t) ** 1.7);
			}
			// Spurs and hollows on the flanks.
			relief *= 0.8 + 0.4 * noise(x / 5.5, z / 5.5, isle.seed + 11);
			const bumpy = ((noise(x / 2.7, z / 2.7, isle.seed) - 0.5) * 0.5 + (noise(x / 1.1, z / 1.1, isle.seed + 7) - 0.5) * 0.16) * (isle.low ? 0.7 : Math.min(1, 0.35 + relief / 3));
			let up = mask * Math.max(0, relief + bumpy);
			for (const [a, w, h] of isle.cliffs ?? []) up = Math.max(up, h * gauss(angd(th, toward + a), w) * smoothstep(0.1, 2.2, s) * (1 - 0.6 * smoothstep(4, 13, s)));
			if (crater) {
				const t = Math.hypot(x - crater.x, z - crater.z) / crater.r;
				// The rim stands; inside it the ground falls away to the floor of the crater.
				if (t < 1.5) up = Math.max(0.4, up + crater.rim * gauss(t - 1, 0.28) - crater.deep * (1 - smoothstep(0.35, 1, t)));
			}
			y += up;
			if (isle.gully) {
				const turn = angd(th, toward + isle.gully[0]);
				if (Math.cos(turn) > 0 && d > isle.gully[1] * isle.r) {
					gully = gauss(d * Math.sin(turn), 0.75);
					// The bed falls steadily to the sea, and cuts no deeper than that.
					y -= Math.min(gully * (s < wide ? 0.16 * smoothstep(0.3, 1.5, s) : 0.6), Math.max(0, y - 0.25 - 0.035 * s));
				}
			}
		}
		return { y, s, sand, wide, gully, lagoon: still, out };
	};
	const pad = isle.pad ? { x: isle.x + Math.cos(toward + isle.pad[0]) * isle.pad[1] * isle.r, z: isle.z + Math.sin(toward + isle.pad[0]) * isle.pad[1] * isle.r, r: isle.pad[2], y: 0 } : null;
	if (pad) pad.y = raw(pad.x, pad.z).y;
	const field = (x: number, z: number): Shore => {
		const shore = raw(x, z);
		if (pad) {
			const t = Math.hypot(x - pad.x, z - pad.z) / pad.r;
			if (t < 1) shore.y = lerp(pad.y, shore.y, smoothstep(0.55, 1, t));
		}
		return shore;
	};
	/** The point at a bearing (from the town's) `s` metres in from the waterline. */
	const spot = (a: number, s: number) => {
		const rad = radius(toward + a) - s;
		return [isle.x + rad * Math.cos(toward + a), isle.z + rad * Math.sin(toward + a)] as const;
	};
	const wideAt = (a: number) => field(...spot(a, 0.5)).wide;
	// What was left behind takes its ground first, so nothing grows through it.
	const clearings: [number, number, number][] = pad ? [[pad.x, pad.z, pad.r + 0.3]] : [];
	const paths: { th: number; from: number; to: number }[] = [];
	for (const [kind, a, s] of isle.signs ?? []) {
		const wide = wideAt(a);
		if (kind === "path") paths.push({ th: toward + a, from: 0.5, to: s ?? wide + 7.5 });
		else if (kind === "camp") clearings.push([...spot(a, wide - 0.9), 1.5]);
		else if (kind === "jetty") clearings.push([...spot(a, wide * 0.5), 0.9], [...spot(a, wide + 0.4), 1.1]);
		else if (kind === "cairn" || kind === "marker") clearings.push([...spot(a, s ?? wide * 0.5), 0.5]);
		else clearings.push([...spot(a, s ?? wide * 0.72), 1]);
	}
	const onPath = (x: number, z: number, room: number) =>
		paths.some(({ th, from, to }) => {
			const [lx, lz] = [x - isle.x, z - isle.z];
			const d = Math.hypot(lx, lz);
			const turn = angd(Math.atan2(lz, lx), th);
			const s = radius(th) - d;
			return Math.cos(turn) > 0 && Math.abs(d * Math.sin(turn)) < room && s > from && s < to;
		});
	const mean = Array.from({ length: 48 }, (_, n) => radius((n / 48) * TAU)).reduce((sum, r) => sum + r, 0) / 48;
	const least = Array.from({ length: 96 }, (_, n) => radius((n / 96) * TAU)).reduce((min, r) => Math.min(min, r), Infinity);
	const land: Land = {
		field,
		seed: isle.seed,
		top,
		peak,
		treeTop: isle.treeTop ?? 99,
		low: isle.low ?? false,
		stack: isle.stack !== undefined,
		sheltered: false,
		cap: isle.cap,
		lava: isle.flows ? lavaAt : undefined,
		thin: isle.thin,
		reach: isle.plantReach,
		bare: (x, z) => clearings.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r) || onPath(x, z, 0.8) || (isle.flows !== undefined && lavaAt(x, z) > 0.42),
		worn: (x, z) => onPath(x, z, 0.42) || clearings.some(([cx, cz, r]) => r > 1.2 && Math.hypot(x - cx, z - cz) < r * 0.6),
		scan(cell, visit) {
			const reach = isle.r * (isle.reach ?? 1.13) + 1;
			for (let x = Math.ceil((isle.x - reach) / cell) * cell; x < isle.x + reach; x += cell) for (let z = Math.ceil((isle.z - reach) / cell) * cell; z < isle.z + reach; z += cell) if (Math.hypot(x - isle.x, z - isle.z) < reach) visit(x, z);
		},
		along(step, visit) {
			const count = Math.round((TAU * mean) / step);
			for (let n = 0; n < count; n++) visit((s) => spot((n / count) * TAU, s), n);
			if (!lagoon) return;
			const inner = Math.round((TAU * lagoon.r) / step);
			for (let n = 0; n < inner; n++) {
				const th = (n / inner) * TAU;
				visit((s) => [isle.x + lagoon.x + (lagoon.r + s) * Math.cos(th), isle.z + lagoon.z + (lagoon.r + s) * Math.sin(th)], count + n);
			}
		},
		batch: () => batch,
	};
	// The sheet: rings close together round the shore, where it is seen from the sand, wider apart inland and down the drop offshore.
	const count = 8 * Math.max(2, Math.ceil((TAU * mean) / (isle.stack ? 0.7 : 0.95) / 8));
	const inmost = Math.min(7.2, (isle.stack ? 0.42 : 0.6) * least);
	const offsets = SHORE_RINGS.filter((s) => s <= inmost);
	const jitter = (k: number, j: number) => (hash2(k * 7.13 + isle.seed, j * 3.71) - 0.5) * 0.5;
	const rings = offsets.map((s, k) => {
		const points = s < -4 ? count / 2 : count;
		return Array.from({ length: points }, (_, j) => {
			const th = ((j + jitter(k, j)) / points) * TAU;
			const rad = radius(th) - s - (Math.abs(s) > 1.2 ? jitter(j, k) * 0.25 : 0);
			return [isle.x + rad * Math.cos(th), isle.z + rad * Math.sin(th)] as const;
		});
	});
	const span = mean - inmost;
	const inner = Math.max(1, Math.round(span / (lagoon ? 0.8 : 1.05)));
	let points = count;
	for (let i = 1; i < inner; i++) {
		// Fewer points round each ring as they close on the middle, so the faces stay about as wide as they are long.
		if (points % 2 === 0 && points > 8 && (TAU * span * (1 - i / inner)) / points < (lagoon ? 0.5 : 0.62)) points /= 2;
		const here = points;
		rings.push(
			Array.from({ length: here }, (_, j) => {
				const th = ((j + jitter(i + 40, j)) / here) * TAU;
				const rad = (radius(th) - (offsets[offsets.length - 1] ?? 0)) * (1 - i / inner + jitter(j, i + 40) * (0.3 / inner));
				return [isle.x + rad * Math.cos(th), isle.z + rad * Math.sin(th)] as const;
			}),
		);
	}
	rings.push([[isle.x, isle.z]]);
	sheet(rings, land, clim);
	if (isle.stack) {
		// A tower's top holds what soil there is: a crown of jungle, and scrub hanging over the edge.
		if (isle.cap) {
			for (let n = 0; n < Math.round(isle.r * isle.r * 2.2); n++) {
				const [a, d] = [hash2(n, isle.seed) * TAU, Math.sqrt(hash2(isle.seed, n + 3)) * isle.r * 0.97];
				const [x, z] = [isle.x + d * Math.cos(a), isle.z + d * Math.sin(a)];
				const y = LAND.at(x, z);
				const k = hash2(x, z);
				// Trees where it is nearly level; scrub clings to anything short of sheer.
				if (y === null || y < 1 || tilt(x, z, y) > (k < 0.55 ? 1.1 : 3.4) || (k < 0.55 && y < isle.stack * 0.4)) continue;
				batch.put(flora(k < 0.3 ? "jungleCrown" : k < 0.55 ? "jungle" : k < 0.8 ? "thicket" : "bush", n), x, y - 0.05, z, k * 40, 0.9 + 1.5 * k, undefined, k < 0.55 ? 0.85 + 0.3 * hash2(z, x) : shade(isle.cap, 0.8 + 0.5 * hash2(z, x)));
			}
		}
		return { pad };
	}
	if (isle.gully) {
		// The stream itself: a ribbon of water down the bed, winding a little, widening where it crosses the sand.
		const th = toward + isle.gully[0];
		const reach = radius(th);
		const at = (d: number, side: number) => {
			const off = 0.22 * Math.sin(d * 0.8) + side * (0.1 + 0.16 * smoothstep(reach - 6, reach, d));
			const [x, z] = [isle.x + d * Math.cos(th) - off * Math.sin(th), isle.z + d * Math.sin(th) + off * Math.cos(th)];
			return [x, (LAND.at(x, z) ?? 0) + 0.018, z] as Xyz;
		};
		for (let d = isle.gully[1] * isle.r + 1.5; d < reach + 0.3; d += 0.4) {
			const [a, b, c, e] = [at(d, -1), at(d, 1), at(d + 0.4, -1), at(d + 0.4, 1)];
			const paint = shade(clim.stream, 0.92 + 0.16 * hash2(d, 1));
			batch.tri(a, b, e, paint, true);
			batch.tri(a, e, c, paint, true);
		}
	}

	// Left behind, before anything grows: the trees keep clear of it.
	const stand = (id: FloraId, x: number, z: number, turn: number, s: number, room = 0) => {
		const y = LAND.at(x, z);
		if (y === null) return;
		batch.put(flora(id), x, y, z, turn, s);
		if (room) SOLID.push([x, z, room]);
		SIGNS.push([id, Math.round(x * 10) / 10, Math.round(z * 10) / 10]);
	};
	for (const [kind, a, at] of isle.signs ?? []) {
		const th = toward + a;
		const wide = wideAt(a);
		if (kind === "camp") {
			const [x, z] = spot(a, wide - 0.9);
			stand("fireRing", x, z, th, 1.7);
			stand("shelter", x - Math.sin(th) * 0.75 - Math.cos(th) * 0.25, z + Math.cos(th) * 0.75 - Math.sin(th) * 0.25, -th + 0.5, 1.9, 0.3);
			stand("marker", x + Math.sin(th) * 0.9 + Math.cos(th) * 0.5, z - Math.cos(th) * 0.9 + Math.sin(th) * 0.5, th, 1.5);
		} else if (kind === "shelter") stand("shelter", ...spot(a, at ?? wide * 0.72), -th + 2.2, 1.9, 0.3);
		else if (kind === "boat") {
			const [x, z] = spot(a, at ?? wide * 0.72);
			stand("upturned", x, z, -th + 1.1, 0.85, 0.22);
			stand("fireRing", x - Math.sin(th) * 0.9, z + Math.cos(th) * 0.9, th, 1.5);
		} else if (kind === "cairn") stand("cairn", ...spot(a, at ?? wide * 0.5), th, 2.2, 0.16);
		else if (kind === "marker") stand("marker", ...spot(a, at ?? wide * 0.5), th, 1.6);
		else if (kind === "jetty") {
			jetty(batch, spot, th, a, wide, top);
			SIGNS.push(["jetty", ...(spot(a, wide * 0.8).map((v) => Math.round(v * 10) / 10) as [number, number])]);
		}
		else if (kind === "path") {
			// Where the path goes into the trees, a trunk with the bark torn off it, the marks facing whoever comes up from the sand.
			const [x, z] = spot(a + 1.0 / mean, wide + 1.9);
			const [px, pz] = spot(a, wide + 0.4);
			if (LAND.at(x, z) !== null && isle.r > 9) {
				stand(clim.trees.clawed, x, z, Math.atan2(px - x, pz - z), 1.2, 0.1);
				clearings.push([x, z, 0.5]);
			}
		}
	}
	dress(land, clim);
	return { pad };
};

/**
 * A jetty somebody began: piles out from the sand into the water, the first of it decked, then bare piles, one of them
 * leaning, and the planks that were never laid stacked on the beach. Its deck is level with the back of the beach and
 * can be walked out on.
 */
const jetty = (batch: Batch, spot: (a: number, s: number) => readonly [number, number], th: number, a: number, wide: number, top: number) => {
	const deck = top - 0.04;
	const from = wide * 0.8;
	// Decked to a little past the waterline; the piles go on alone.
	const [decked, last] = [from + 1.9, from + 5.2];
	const [ox, oz] = spot(a, from);
	// Made lying along +x from the back of the beach, then turned to run out to sea.
	const here = (u: number, v: number) => [ox + u * Math.cos(th) - v * Math.sin(th), oz + u * Math.sin(th) + v * Math.cos(th)] as const;
	const parts: Part[] = [];
	const HALF = 0.2;
	for (let u = 0.5, n = 0; u < last; u += 0.78, n++) {
		const bare = u > decked;
		for (const side of [-1, 1]) {
			const foot = (LAND.at(...here(u, side * HALF)) ?? -1.4) - 0.25;
			const lean = bare && n % 3 === 1 && side > 0 ? 0.22 : 0;
			const head = deck + (bare ? 0.04 + 0.16 * hash2(u, side) : -0.02);
			parts.push(p(new THREE.CylinderGeometry(0.024, 0.028, head - foot, 5).translate(0, (head - foot) / 2, 0).rotateX(lean).translate(u, foot, side * HALF), bare ? PLANK_OLD : TRUNK));
		}
		if (u < decked + 0.8) parts.push(p(box(0.035, 0.035, HALF * 2 + 0.1, u, deck - 0.045, 0), PLANK_OLD));
	}
	for (const side of [-1, 1]) parts.push(p(box(decked + 0.5, 0.03, 0.03, (decked + 0.5) / 2 - 0.2, deck - 0.03, side * (HALF - 0.03)), PLANK_OLD));
	for (let u = -0.2, n = 0; u < decked + 0.25; u += 0.13, n++) {
		// The last planks were never nailed: one gone, one hanging.
		if (u > decked - 0.3 && n % 3 === 0) continue;
		const loose = u > decked - 0.5 && n % 3 === 1;
		parts.push(p(box(0.115, 0.016, HALF * 2 + 0.14 + 0.04 * hash2(n, 3), u, deck - 0.008 - (loose ? 0.03 : 0), (hash2(n, 9) - 0.5) * 0.03 + (loose ? 0.08 : 0)), n % 4 === 2 ? PLANK_OLD : PLANK));
	}
	// The planks that were never laid, left stacked on the sand beside it.
	const stack = (LAND.at(...here(0.6, 0.75)) ?? top) + 0.01;
	for (let n = 0; n < 5; n++) parts.push(p(box(0.5, 0.016, 0.11, 0.6 + (n % 2) * 0.03, stack + n * 0.017, 0.75 + (n % 3) * 0.012), n % 2 ? PLANK : PLANK_OLD));
	// Turned about the upright, +x goes to (cos, -sin): so the turn is the bearing the other way.
	batch.put(proto(parts), ox, 0, oz, -th, 1);
	// The deck to walk on: a strip level with the berm.
	const corners = [here(-0.2, -HALF - 0.05), here(decked + 0.2, -HALF - 0.05), here(decked + 0.2, HALF + 0.05), here(-0.2, HALF + 0.05)].map(([x, z]) => [x, deck, z] as Xyz) as [Xyz, Xyz, Xyz, Xyz];
	DECKS.push([corners[0], corners[1], corners[2]], [corners[0], corners[2], corners[3]]);
};

const cottage = (x: number, y: number, z: number, turn: number, s = 1): Part[] =>
	solid(x, z, 1.1 * s, [
		p(box(1.6 * s, 0.9 * s, 1.2 * s, 0, 0.45 * s), WALL),
		p(box(1.7 * s, 0.14 * s, 1.3 * s, 0, 0.07 * s), STONE),
		p(gable(1.9 * s, 0.64 * s, 1.5 * s, 0, 0.9 * s), TILE),
		p(box(0.22 * s, 0.6 * s, 0.22 * s, 0.45 * s, 1.4 * s, -0.3 * s), ROCK),
		p(box(0.3 * s, 0.08 * s, 0.3 * s, 0.45 * s, 1.72 * s, -0.3 * s), DARK),
		p(box(0.3 * s, 0.3 * s, 0.04, 0.45 * s, 0.5 * s, 0.61 * s), WINDOW),
		p(box(0.3 * s, 0.3 * s, 0.04, -0.45 * s, 0.5 * s, 0.61 * s), WINDOW),
		p(box(0.3 * s, 0.3 * s, 0.04, 0, 0.5 * s, -0.61 * s), WINDOW),
		p(box(0.28 * s, 0.56 * s, 0.05, 0, 0.3 * s, 0.61 * s), [0.3, 0.42, 0.5]),
		p(box(0.5 * s, 0.08 * s, 0.3 * s, 0, 0.04 * s, 0.75 * s), STONE),
	]).map((g) => g.rotateY(turn).translate(x, y, z));

const lighthouse = (x: number, y: number, z: number): Part[] => [
	solid(x, z, 1.05, p(post(1.0, 0.4, x, y + 0.1, z, 10), STONE)),
	p(taper(0.45, 0.7, 4.2, x, y + 2.1, z, 10), WHITE),
	p(taper(0.56, 0.63, 0.6, x, y + 3.0, z, 10), RED),
	p(taper(0.635, 0.7, 0.6, x, y + 1.2, z, 10), RED),
	p(box(0.3, 0.6, 0.1, x, y + 0.6, z + 0.68), DARK),
	p(box(0.2, 0.3, 0.1, x, y + 2.2, z + 0.56), WINDOW),
	p(taper(0.8, 0.45, 0.2, x, y + 4.15, z, 10), DARK),
	p(post(0.82, 0.06, x, y + 4.28, z, 10), DARK),
	...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => p(box(0.05, 0.3, 0.05, x + 0.76 * Math.cos(n * 0.785), y + 4.45, z + 0.76 * Math.sin(n * 0.785)), DARK)),
	p(new THREE.TorusGeometry(0.76, 0.03, 3, 8).rotateX(Math.PI / 2).translate(x, y + 4.6, z), DARK),
	p(post(0.4, 0.6, x, y + 4.6, z, 8), LAMP),
	...[0, 1, 2, 3].map((n) => p(box(0.06, 0.6, 0.06, x + 0.41 * Math.cos(n * 1.571 + 0.4), y + 4.6, z + 0.41 * Math.sin(n * 1.571 + 0.4)), DARK)),
	p(post(0.56, 0.06, x, y + 4.93, z, 8), DARK),
	p(new THREE.ConeGeometry(0.56, 0.5, 8).translate(x, y + 5.2, z), RED),
	p(post(0.03, 0.4, x, y + 5.6, z, 4), DARK),
];

/**
 * The islands. Each is its own: a tall one with twin hills, a saddle and a stream between them and cliffs at its back; a
 * long ridge; a peak with two coves; dunes with a sand spit; a ring of sand round a lagoon; a rocky one with stacks
 * standing off it; and the lighthouse's rock. Nobody lives on any of them, and each shows that somebody tried.
 */
const ISLES: readonly Isle[] = [
	{
		x: -62,
		z: -70,
		r: 24,
		seed: 41,
		treeTop: 7.2,
		coast: [
			[0, 0.55, -0.2],
			[1.15, 0.3, 0.1],
			[-1.15, 0.3, 0.1],
			[-2.3, 0.4, -0.13],
		],
		rocky: [
			[1.15, 0.36],
			[-1.2, 0.34],
			[3.14, 0.95],
		],
		hills: [
			[2.6, 0.36, 10.2, 0.62],
			[-1.3, 0.42, 6, 0.44],
			[0.9, 0.5, 2.8, 0.35],
		],
		cliffs: [[3.14, 0.85, 5]],
		gully: [0.36, 0.15],
		stacks: [[1.2, 1.1, 1.7, 3.2]],
		signs: [
			["camp", -0.3],
			["path", 0.14],
		],
	},
	{
		x: -20,
		z: -108,
		r: 15,
		seed: 52,
		base: 0.82,
		treeTop: 4.9,
		coast: [
			[1.57, 0.5, 0.2],
			[-1.57, 0.5, 0.2],
			[0.1, 0.4, -0.12],
		],
		rocky: [
			[1.57, 0.3],
			[-1.57, 0.3],
			[3.14, 0.7],
		],
		hills: [
			[1.57, 0.45, 4.4, 0.5],
			[-1.57, 0.4, 5.6, 0.55],
			[3.1, 0.2, 4.6, 0.5],
		],
		cliffs: [[3.14, 0.7, 3.5]],
		signs: [
			["jetty", 0.12],
			["path", -0.28],
		],
	},
	{
		x: -104,
		z: -22,
		r: 18,
		seed: 63,
		treeTop: 5.6,
		coast: [
			[0.5, 0.4, -0.17],
			[-1.3, 0.35, -0.14],
			[-0.4, 0.25, 0.12],
		],
		rocky: [
			[-0.4, 0.3],
			[2.6, 0.9],
			[1.5, 0.3],
		],
		hills: [
			[2.4, 0.3, 7.6, 0.55],
			[-2.3, 0.5, 3.8, 0.4],
		],
		cliffs: [[2.5, 0.6, 4]],
		gully: [0.42, 0.2],
		stacks: [[-0.4, 1.12, 1.3, 2.4]],
		signs: [
			["boat", 0.62],
			["path", 0.72],
		],
	},
	{
		x: 58,
		z: -74,
		r: 13,
		seed: 74,
		base: 0.68,
		reach: 1.24,
		low: true,
		rough: 0.7,
		coast: [[0.5, 0.16, 0.52]],
		hills: [
			[3.0, 0.25, 1.5, 0.5],
			[1.9, 0.3, 1.1, 0.35],
		],
		signs: [
			["shelter", -0.7, 4.4],
			["marker", 0.5, 1.6],
			["path", -0.3, 6],
		],
	},
	{
		x: -88,
		z: 62,
		r: 12,
		seed: 85,
		base: 0.95,
		rough: 0.5,
		lagoon: [0.2, 0.2, 0.46, 0.55],
		rocky: [[3.1, 0.55]],
		hills: [[3.1, 0.6, 3, 0.36]],
		signs: [
			["boat", 2.2, 5.6],
			["cairn", 3.1, 4.6],
		],
	},
	{
		x: 74,
		z: 86,
		r: 16,
		seed: 96,
		base: 0.86,
		treeTop: 5,
		coast: [
			[0, 0.32, -0.2],
			[1.4, 0.25, 0.14],
			[-2, 0.3, 0.1],
		],
		rocky: [
			[1.4, 0.95],
			[-1.6, 1.05],
			[3.14, 0.8],
		],
		hills: [
			[3, 0.15, 6.6, 0.7],
			[1.2, 0.55, 3.2, 0.3],
		],
		cliffs: [
			[2.6, 1.2, 4.5],
			[-1.9, 0.5, 3],
		],
		stacks: [
			[1.4, 1.1, 1.5, 3.4],
			[1.63, 1.12, 1, 1.8],
		],
		signs: [
			["jetty", 0],
			["path", -0.22],
			["cairn", 0.3, 9],
		],
	},
	{
		x: -30,
		z: -46,
		r: 7,
		seed: 107,
		base: 0.9,
		rough: 0.6,
		coast: [[0, 0.5, -0.1]],
		rocky: [[3.14, 2.1]],
		hills: [[0, 0, 1.5, 0.85]],
		pad: [0, 0, 1.7],
		signs: [["path", 0, 9]],
	},
];

/** The lake shore's rings: how far inland of the waterline, and how many times fewer points than the shore's own. */
const LAKE_RINGS: readonly (readonly [number, number])[] = [...SHORE_RINGS.map((s) => [s, s < -4 ? 2 : 1] as const), [9.5, 2], [12.5, 2], [16.5, 2], [21.5, 2], [28, 2], [36, 4], [46, 4], [58, 4], [73, 4], [92, 4], [114, 4], [140, 4], [158, 4], [166, 4], [171, 4], [176, 4], [183, 4], [193, 4]];

// ── The seas' land ────────────────────────────────────────────────────────────────────────────
// Every biome that has land has a plan: what keeps a pontoon off it (worked out without building anything, so a survey
// or a save can ask before the land is made), and how it is built, in metres round the biome's own middle.

/** A climate's paints with some of them changed. */
const vary = (base: string, over: Partial<Climate>): Climate => ({ ...(CLIMATES[base] as Climate), ...over });
const PALETTES: Record<string, Climate> = {
	...CLIMATES,
	// Black sand and basalt, cinder on the heights, and everything below them as green as ash makes it.
	volcano: vary("lagoon", {
		wash: 0.3,
		sand: [
			[0.17, 0.16, 0.17],
			[0.13, 0.12, 0.13],
		],
		wet: [0.07, 0.07, 0.08],
		shoal: [0.2, 0.26, 0.27],
		speck: 0.14,
		grass: [
			[0.26, 0.56, 0.2],
			[0.2, 0.48, 0.18],
			[0.34, 0.6, 0.22],
		],
		high: [
			[0.33, 0.21, 0.17],
			[0.24, 0.22, 0.22],
		],
		rock: [
			[0.2, 0.18, 0.18],
			[0.13, 0.12, 0.13],
		],
		rockWet: [0.07, 0.07, 0.08],
		boulder: [0.16, 0.15, 0.15],
		path: [0.3, 0.26, 0.24],
		open: 0.5,
		shallows: [0.1, 0.5, 0.56],
		bed: [0.28, 0.3, 0.32],
		clear: 0.6,
	}),
	// Mud for sand, brown water, and mangroves wherever a palm would have stood.
	mangrove: vary("lagoon", {
		wash: 0.16,
		sand: [
			[0.44, 0.37, 0.27],
			[0.38, 0.32, 0.24],
		],
		wet: [0.27, 0.23, 0.18],
		shoal: [0.36, 0.38, 0.26],
		seagrass: [0.2, 0.36, 0.12],
		grass: [
			[0.22, 0.5, 0.2],
			[0.18, 0.43, 0.18],
			[0.3, 0.54, 0.2],
		],
		rock: [
			[0.36, 0.31, 0.26],
			[0.3, 0.26, 0.22],
		],
		trees: { shore: "mangrove", edge: "jungle", deep: "jungleCrown", inland: "jungle", inlandDeep: "jungleCrown", clawed: "clawedJungle", size: 1.15 },
		open: 0.22,
		shallows: [0.34, 0.5, 0.26],
		bed: [0.5, 0.44, 0.28],
		clear: 0.3,
	}),
	// Limestone: pale grey streaked dark where the rain runs, jungle on anything level, emerald water.
	karst: vary("lagoon", {
		rock: [
			[0.63, 0.63, 0.58],
			[0.47, 0.49, 0.46],
		],
		rockWet: [0.25, 0.28, 0.26],
		boulder: [0.56, 0.56, 0.52],
		sand: [
			[0.9, 0.86, 0.72],
			[0.84, 0.8, 0.66],
		],
		shallows: [0.08, 0.72, 0.5],
		bed: [0.7, 0.86, 0.6],
		clear: 0.6,
	}),
	// A colder, darker shore than the High Seas' own, and kelp on every shelf.
	kelp: vary("high-seas", {
		rock: [
			[0.27, 0.27, 0.29],
			[0.2, 0.2, 0.23],
		],
		rockWet: [0.11, 0.12, 0.13],
		open: 0.52,
		shallows: [0.1, 0.4, 0.33],
		bed: [0.36, 0.44, 0.3],
		clear: 0.42,
	}),
	// Ice for rock and snow for sand: a berg is a stack of it.
	berg: vary("north-swell", {
		rock: [
			[0.8, 0.9, 0.97],
			[0.62, 0.8, 0.94],
		],
		rockWet: [0.42, 0.72, 0.9],
		boulder: [0.8, 0.9, 0.96],
		sand: [
			[0.93, 0.95, 0.98],
			[0.86, 0.9, 0.96],
		],
		wet: [0.6, 0.8, 0.92],
		shoal: [0.5, 0.82, 0.94],
		shallows: [0.36, 0.86, 0.98],
		bed: [0.7, 0.92, 1],
		clear: 0.75,
	}),
	// A mountain lake: the High Seas' woods, and water clear to the stones.
	lake: vary("high-seas", { wash: 0.12, shallows: [0.16, 0.56, 0.5], bed: [0.6, 0.66, 0.5], clear: 0.7, stream: [0.4, 0.62, 0.7] }),
	// Bare pale sand just awash.
	shoal: vary("lagoon", { open: 1, shallows: [0.1, 0.9, 0.8], bed: [0.96, 0.96, 0.8], clear: 0.85 }),
	// Black rock with nothing on it.
	teeth: vary("high-seas", {
		rock: [
			[0.13, 0.13, 0.15],
			[0.08, 0.08, 0.1],
		],
		rockWet: [0.04, 0.04, 0.06],
		shallows: [0.1, 0.3, 0.34],
		bed: [0.2, 0.26, 0.3],
		clear: 0.3,
	}),
	// Pumice: pale and full of holes, with soil in the hollows.
	pumice: vary("lagoon", {
		rock: [
			[0.74, 0.72, 0.67],
			[0.64, 0.62, 0.58],
		],
		boulder: [0.72, 0.7, 0.66],
	}),
};

/** Something a sea is known by or worth going to: where it is in the biome's own metres, and what it is. */
export interface Mark {
	kind: "landmark" | "vent" | "cache" | "target" | "gate" | "village";
	label: string;
	x: number;
	z: number;
	/** How close counts as there. */
	r: number;
}
interface Made {
	chunks: Batch[];
	marks: Mark[];
	/** Those of the chunks that lie wholly under the water: not drawn for an eye that is above a sea it cannot see into. */
	under?: Batch[];
	/** Those of the chunks drawn with the limestone's own grain on what in them is marked as rock (see karst.ts `KARST_FRAGMENT`). */
	rock?: Batch[];
	/** Mist lying on the water: soft lumps, their density in the tint's red (see `MIST`). */
	mist?: THREE.BufferGeometry;
	/** Birds going round over the land, each round its ring (see `FLOCK`). */
	flock?: THREE.BufferGeometry;
}
interface Plan {
	palette: string;
	/** How far from the middle its land reaches. */
	reach: number;
	blocked: (x: number, z: number) => boolean;
	/** `floor` is how deep the seabed lies under a point of the biome's own metres. */
	build: (clim: Climate, floor: (x: number, z: number) => number) => Made;
	/** How much of the floor at a point is rock come down from the land, 0 to 1: where the reef's life keeps. */
	footing?: (x: number, z: number) => number;
	/** Ways to steer through its land: an arch, a cave into a lagoon. */
	ways?: () => Way[];
}

const stackAt = (isle: Isle, [a, d, r, h]: readonly [number, number, number, number]): Isle => {
	const toward = Math.atan2(-isle.z, -isle.x);
	return { x: isle.x + Math.cos(toward + a) * d * isle.r, z: isle.z + Math.sin(toward + a) * d * isle.r, r, seed: isle.seed + r * 10, base: 1, rough: 2.2, stack: h, cap: isle.cap };
};
/** What keeps a pontoon off a set of isles and the stacks standing off them. */
const offIsles =
	(isles: readonly Isle[], room = 2) =>
	(x: number, z: number) =>
		isles.some((isle) => Math.hypot(x - isle.x, z - isle.z) < isle.r * (isle.stack ? 1.05 : 1.15) + room || (isle.stacks ?? []).some((stack) => Math.hypot(x - stackAt(isle, stack).x, z - stackAt(isle, stack).z) < stack[2] + room));
/**
 * Water in the lee of each isle big enough to shelter a village: off the shore that faces the middle of the sea, clear
 * of the land. For whatever builds villages to stand them on.
 */
const lees = (isles: readonly Isle[]): Mark[] =>
	isles
		.filter((isle) => !isle.stack && isle.r >= 10 && isle.r < 60)
		.map((isle) => {
			const toward = Math.atan2(-isle.z, -isle.x);
			const d = isle.r * (isle.reach ?? 1.15) + 7;
			return { kind: "village" as const, label: "Sheltered water", x: isle.x + d * Math.cos(toward + 0.5), z: isle.z + d * Math.sin(toward + 0.5), r: 6 };
		});
/** Builds isles, each in a batch of its own with its stacks, so one out of sight is not drawn. */
const raise = (isles: readonly Isle[], clim: Climate, each?: (isle: Isle, batch: Batch, pad: { x: number; y: number; z: number } | null) => void) =>
	isles.map((isle) => {
		const batch = new Batch();
		const made = island(isle, clim, batch);
		for (const stack of isle.stacks ?? []) island(stackAt(isle, stack), clim, batch);
		each?.(isle, batch, made.pad);
		return batch;
	});
/** Many small isles gathered into a few batches by the way they lie from the middle. */
const gathered = (isles: readonly Isle[], clim: Climate, sectors = 6) => {
	const chunks = Array.from({ length: sectors }, () => new Batch());
	for (const isle of isles) {
		const batch = chunks[Math.floor(((Math.atan2(isle.z, isle.x) + Math.PI) / TAU) * sectors) % sectors] as Batch;
		island(isle, clim, batch);
		for (const stack of isle.stacks ?? []) island(stackAt(isle, stack), clim, batch);
	}
	return chunks;
};
/** A plume: puffs standing one on another from `y`, growing and leaning downwind as they climb, darker at the foot. */
/** Whether the land is being built for the far view (`farFaces`), which leaves out smoke and cloud: laid flat from above they would stand as solid towers and walls. */
let FAR_BUILD = false;
const plume = (batch: Batch, x: number, y: number, z: number, tall: number, wide: number, foot: Rgb, head: Rgb, seed = 0) => {
	if (FAR_BUILD && tall > 6) return;
	const count = Math.max(3, Math.round(tall / (wide * 0.9)));
	for (let n = 0; n < count; n++) {
		const t = n / (count - 1);
		const s = wide * (0.7 + 2.6 * t ** 1.3);
		const lean = tall * 0.55 * t ** 1.6;
		batch.put(flora("puff", n + seed), x + lean * 0.94 + (hash2(n, seed) - 0.5) * s * 0.3, y + tall * t, z + lean * 0.33 + (hash2(seed, n) - 0.5) * s * 0.3, n * 1.7, s, s * 0.8, mix(foot, head, t));
	}
};
/** Kelp standing from the floor to the surface in a belt round an isle. */
const kelpBelt = (batch: Batch, canopy: Batch, isle: Isle, floor: (x: number, z: number) => number, thick = 1) => {
	const count = Math.round(isle.r * 9 * thick);
	for (let n = 0; n < count; n++) {
		const a = hash2(n, isle.seed + 1) * TAU;
		const d = isle.r * 1.14 + 2.5 + hash2(isle.seed + 2, n) ** 1.5 * 13;
		const [x, z] = [isle.x + d * Math.cos(a), isle.z + d * Math.sin(a)];
		// In beds, with lanes of clear water between them.
		if (noise(x / 6, z / 6, isle.seed) < 0.42 || LAND.at(x, z) !== null) continue;
		const deep = Math.min(-3.5, Math.max(floor(x, z), -7.5 - 4 * hash2(x, z)));
		batch.put(flora("giantKelp", n), x, deep, z, a * 7, 2.6 + 2 * hash2(z, x), -deep + 0.1, 0.8 + 0.4 * hash2(x + 1, z));
		// Its canopy lies on the surface: what a boat sees of the forest.
		if (n % 3 === 0) canopy.put(flora("weedMat", n), x, 0.015, z, a * 3, 2.2 + 2.6 * hash2(x, z + 1), 1, [0.62, 0.5, 0.3]);
	}
};

// ── Fire Islands ──────────────────────────────────────────────────────────────────────────────
const FIRE: readonly Isle[] = [
	{
		x: 92,
		z: -84,
		r: 46,
		seed: 211,
		base: 0.88,
		treeTop: 8.5,
		coast: [
			[0, 0.5, -0.12],
			[1.3, 0.35, 0.12],
			[-1.5, 0.4, 0.1],
		],
		rocky: [
			[1.3, 0.5],
			[3.14, 1.0],
			[-1.5, 0.4],
		],
		hills: [
			[0, 0, 36, 0.8],
			[2.2, 0.55, 6, 0.3],
			[-0.8, 0.6, 5, 0.3],
		],
		crater: [0, 0, 7.5, 10],
		flows: [
			[0.3, 0.24],
			[-2.0, 0.2],
			[2.5, 0.17],
		],
		cliffs: [[3.14, 0.9, 6]],
		thin: 0.6,
		plantReach: 15,
		stacks: [[1.3, 1.07, 2.2, 4.5]],
		signs: [
			["camp", -0.5],
			["path", -0.36],
		],
	},
	{
		x: -88,
		z: 56,
		r: 18,
		seed: 223,
		treeTop: 4,
		coast: [[0, 0.4, -0.15]],
		rocky: [[3.14, 1.2]],
		hills: [[0, 0, 10, 0.82]],
		crater: [0, 0, 4.2, 4.5],
		flows: [[1.3, 0.22]],
		signs: [["boat", 0.5]],
	},
	// New rock: an islet that is all lava, still warm.
	{ x: -26, z: -122, r: 10, seed: 229, rough: 1.6, rocky: [[0, 3.2]], hills: [[0, 0, 4, 0.8]], crater: [0, 0, 2.2, 1.6], flows: [[0, 3.2]] },
	{ x: 34, z: 116, r: 12, seed: 233, base: 0.7, reach: 1.2, low: true, rough: 0.7, coast: [[0.4, 0.2, 0.4]], hills: [[3, 0.2, 1.4, 0.5]], signs: [["shelter", -0.6, 4]] },
];
const fire: Plan = {
	palette: "volcano",
	reach: 190,
	blocked: offIsles(FIRE),
	build(clim) {
		const marks: Mark[] = [];
		const chunks = raise(FIRE, clim, (isle, batch) => {
			if (!isle.crater) return;
			const top = (isle.hills?.[0]?.[2] ?? 0) + 1;
			const big = isle.r > 40;
			// Smoke out of the crater: what the islands are steered for.
			if (isle.r > 15) plume(batch, isle.x, top - isle.crater[3] * 0.4, isle.z, big ? 52 : 14, big ? 5 : 2, [0.3, 0.28, 0.28], [0.74, 0.72, 0.7], isle.seed);
			if (big) marks.push({ kind: "landmark", label: "The crater", x: isle.x, z: isle.z, r: 12 });
			// Steam vents on the flanks, each among stones stained yellow.
			for (let n = 0; n < (big ? 7 : 2); n++) {
				const [a, d] = [n * 0.9 + 0.4, isle.r * (0.5 + 0.3 * hash2(n, isle.seed))];
				const [x, z] = [isle.x + d * Math.cos(a), isle.z + d * Math.sin(a)];
				const y = LAND.at(x, z);
				if (y === null || y < 0.5) continue;
				plume(batch, x, y + 0.3, z, 3.2, 0.5, [0.95, 0.95, 0.93], [1, 1, 1], n);
				for (let k = 0; k < 5; k++) batch.put(flora("boulder", k + n), x + 0.5 * Math.cos(k * 1.3), y - 0.02, z + 0.5 * Math.sin(k * 1.3), k, 0.7, 0.5, [0.86, 0.76, 0.24]);
				marks.push({ kind: "vent", label: "Steam vent", x, z, r: 0.9 });
			}
		});
		return { chunks, marks: [...marks, ...lees(FIRE)] };
	},
};

// ── Mangrove Coast ────────────────────────────────────────────────────────────────────────────
const COAST: readonly Isle[] = [
	{
		x: -20,
		z: 192,
		r: 112,
		seed: 307,
		base: 0.95,
		reach: 1.06,
		rough: 1.3,
		treeTop: 30,
		coast: [
			[-0.62, 0.055, -0.3],
			[0.3, 0.05, -0.34],
			[0.95, 0.06, -0.26],
			[-0.16, 0.22, 0.05],
			[0.62, 0.14, 0.06],
			[-1.05, 0.26, 0.05],
		],
		hills: [
			[3.14, 0.35, 9, 0.5],
			[2.4, 0.5, 6, 0.4],
			[-2.5, 0.45, 7, 0.4],
		],
		thin: 0.2,
		plantReach: 8,
		signs: [
			["jetty", -0.02],
			["boat", 0.33],
		],
	},
	{ x: -78, z: 46, r: 10, seed: 311, base: 0.8, low: true, rough: 0.8, hills: [[0, 0.1, 0.8, 0.6]] },
	{ x: 44, z: 62, r: 8, seed: 313, base: 0.8, low: true, rough: 0.8, hills: [[1, 0.1, 0.7, 0.6]] },
	{ x: 118, z: 34, r: 12, seed: 317, base: 0.8, low: true, rough: 0.9, hills: [[2, 0.2, 1, 0.6]], signs: [["shelter", 0.4, 4]] },
	{ x: -140, z: 24, r: 9, seed: 331, base: 0.8, low: true, rough: 0.8, hills: [[0, 0.1, 0.8, 0.6]] },
];
/** How far apart the mangrove stands' middles are, and the greens the stands come in: plain, dark, olive, fresh, yellow, sea-blue, dun. */
const STAND = 7.5;
const MANGROVE_TONES: readonly Rgb[] = [
	[0.9, 0.96, 0.9],
	[0.52, 0.66, 0.64],
	[1.4, 1.2, 0.55],
	[1.05, 1.32, 0.85],
	[1.7, 1.45, 0.5],
	[0.6, 0.84, 1],
	[0.78, 0.76, 0.52],
];
const coast: Plan = {
	palette: "mangrove",
	reach: 250,
	blocked: offIsles(COAST),
	build(clim) {
		const chunks = raise(COAST, clim);
		// Mangroves stand in the shallows on their roots, in stands: each a clump of crowns, the biggest and tallest in its
		// middle, all of it its own green, with open water between one stand and the next (channels a boat can nose along)
		// and creeks winding through. The trees round a stand's edge show their roots; those inside are crowns on a trunk.
		const stands = Array.from({ length: 6 }, () => new Batch());
		let stood = 0;
		/** A stand's middle, how far it reaches, its tone, and how big and high its trees are, for each cell of the coast. */
		const clump = (i: number, j: number) => {
			const [hx, hz] = [hash2(i * 3.1, j + 0.7), hash2(j * 1.7, i - 0.3)];
			return { x: (i + 0.15 + 0.7 * hx) * STAND, z: (j + 0.15 + 0.7 * hz) * STAND, r: 2 + 3 * hash2(i + 11, j * 2.3) ** 1.3, tone: MANGROVE_TONES[Math.floor(hash2(i - 4, j + 9) * MANGROVE_TONES.length)] as Rgb, big: 0.8 + 0.45 * hash2(j + 5, i * 1.3) };
		};
		for (let x = -150; x < 140; x += 1.12) {
			for (let z = 10; z < 190; z += 1.12) {
				const [px, pz] = [x + (hash2(x, z) - 0.5) * 0.8, z + (hash2(z, x + 3) - 0.5) * 0.8];
				const y = LAND.at(px, pz);
				if (y === null || y > 0.42 || y < -1.35) continue;
				// Creeks wind through, and the stands thin out into the deeper water.
				if (Math.abs(noise(px / 17, pz / 17, 43) - 0.5) < 0.035 || hash2(px + 5, pz) > 0.95 - 0.6 * smoothstep(-0.6, -1.35, y)) continue;
				let [near, f] = [null as ReturnType<typeof clump> | null, Infinity];
				const [ci, cj] = [Math.floor(px / STAND), Math.floor(pz / STAND)];
				for (let i = ci - 1; i <= ci + 1; i++) {
					for (let j = cj - 1; j <= cj + 1; j++) {
						const c = clump(i, j);
						// A ragged edge, not a disc.
						const k = Math.hypot(px - c.x, pz - c.z) / (c.r * (0.8 + 0.4 * noise(px / 2.5, pz / 2.5, 47)));
						if (k < f) [near, f] = [c, k];
					}
				}
				if (!near || f > 1) continue;
				const edge = f > 0.7 || y < -0.75;
				// Bigger and higher in the middle, so that a stand is a low dome of crowns.
				const s = (1.5 + 1.1 * hash2(pz, px)) * near.big * (1.18 - 0.4 * f * f);
				const deep = y < -0.55;
				const lift = edge ? (deep ? 0.4 : 0.18) : 0.23;
				// The crown held clear of the water however deep it stands, a little higher in the middle.
				const tall = clamp((0.7 + 0.5 * (1 - f) + 0.3 * hash2(px + 2, pz) - y) / (lift + 0.25), s * 0.85, s * 1.2);
				// Not a crown afloat: one that could not be held clear of the water does not stand there.
				if (y + (lift + 0.25) * tall < 0.4) continue;
				const tone = shade(near.tone, 0.88 + 0.24 * hash2(pz + 1, px));
				(stands[Math.min(5, Math.floor((x + 150) / 49))] as Batch).put(flora(edge ? (deep ? "mangroveDeep" : "mangrove") : "mangroveCrown", stood++), px, y + 0.02, pz, hash2(px, pz) * TAU, s, tall, tone);
				SOLID.push([px, pz, 0.1 * s]);
			}
		}
		return { chunks: [...chunks, ...stands], marks: [{ kind: "landmark", label: "The creek mouth", x: 12, z: 92, r: 14 }, ...lees(COAST)] };
	},
};

// ── Kelp Coast ────────────────────────────────────────────────────────────────────────────────
const HEADLANDS: readonly Isle[] = [
	{
		x: -78,
		z: -74,
		r: 31,
		seed: 401,
		treeTop: 9,
		coast: [
			[0, 0.3, -0.24],
			[0.9, 0.3, 0.14],
			[-1.1, 0.34, 0.12],
		],
		rocky: [
			[0.9, 0.6],
			[-1.2, 0.7],
			[3.14, 1.3],
		],
		hills: [
			[2.8, 0.3, 11, 0.7],
			[-1, 0.5, 6, 0.4],
		],
		cliffs: [
			[3.14, 1.3, 8],
			[0.9, 0.4, 5],
			[-1.2, 0.5, 6],
		],
		gully: [0.1, 0.2],
		stacks: [
			[0.9, 1.16, 2.8, 11],
			[1.08, 1.3, 1.6, 6],
			[-1.2, 1.14, 2, 5],
			[-1.4, 1.26, 1.2, 3.4],
			[2.6, 1.12, 1.8, 7],
		],
		signs: [
			["jetty", 0],
			["path", 0.12],
			["cairn", 2.8, 12],
		],
	},
	{
		x: 96,
		z: -46,
		r: 21,
		seed: 409,
		treeTop: 6.5,
		coast: [[0.3, 0.3, -0.2]],
		rocky: [
			[1.6, 1],
			[-1.4, 1],
			[3.14, 0.9],
		],
		hills: [[3, 0.2, 8, 0.7]],
		cliffs: [
			[3.14, 1.5, 6.5],
			[1.6, 0.5, 4.5],
		],
		stacks: [
			[1.6, 1.2, 1.8, 6],
			[-1.6, 1.15, 1.4, 4],
		],
		signs: [["camp", 0.3]],
	},
	{
		x: 22,
		z: 116,
		r: 25,
		seed: 419,
		treeTop: 7,
		coast: [
			[0, 0.34, -0.2],
			[1.9, 0.3, 0.12],
		],
		rocky: [
			[1.9, 0.8],
			[-1.7, 0.9],
			[3.14, 0.8],
		],
		hills: [
			[3, 0.25, 9, 0.66],
			[1.5, 0.5, 4, 0.3],
		],
		cliffs: [[3.14, 1.2, 7]],
		gully: [-0.3, 0.2],
		stacks: [[1.9, 1.14, 2.2, 7]],
		signs: [
			["boat", 0.3],
			["path", -0.1],
		],
	},
];
/** A field of stacks standing by themselves, and the two the arch springs from. */
const STACKS: readonly Isle[] = [
	...[
		[-18, -128, 2.6, 9],
		[-8, -139, 1.7, 5],
		[-30, -137, 1.9, 6.5],
		[-22, -118, 1.2, 3],
		[2, -126, 1.4, 4],
		[-140, 40, 2.4, 8],
		[-131, 52, 1.5, 4.5],
		[150, 66, 2, 6],
	].map(([x, z, r, h], n) => ({ x, z, r, seed: 431 + n * 3, base: 1, rough: 2.2, stack: h }) as Isle),
	{ x: 104, z: 70, r: 2.6, seed: 461, base: 1, rough: 1.8, stack: 7.4, flat: 0.5 },
	{ x: 112.5, z: 73, r: 2.4, seed: 463, base: 1, rough: 1.8, stack: 7, flat: 0.5 },
];
const kelp: Plan = {
	palette: "kelp",
	reach: 190,
	blocked: offIsles([...HEADLANDS, ...STACKS]),
	build(clim, floor) {
		const chunks = raise(HEADLANDS, clim);
		const stacks = new Batch();
		for (const isle of STACKS) island(isle, clim, stacks);
		// The arch: a span of the same rock from one stack's shoulder to the other's.
		const rock = clim.rock[0];
		stacks.parts([
			p(blob(3.4, 108.2, 7.3, 71.5, [1.75, 0.5, 0.8], 7, 5).rotateY(0), shade(rock, 0.95)),
			p(blob(2.2, 106, 8.1, 70.8, [1.2, 0.42, 0.8], 6, 4), mix(rock, WHITE, 0.3)),
			p(blob(2.2, 110.8, 8, 72.4, [1.1, 0.4, 0.8], 6, 4), mix(rock, WHITE, 0.35)),
		]);
		// The forest: kelp from the floor to the surface round every headland and through the stacks.
		const canopy = new Batch();
		const forest = HEADLANDS.map((isle) => {
			const batch = new Batch();
			kelpBelt(batch, canopy, isle, floor);
			return batch;
		});
		const among = new Batch();
		kelpBelt(among, canopy, { x: -16, z: -128, r: 16, seed: 471 }, floor, 1.4);
		kelpBelt(among, canopy, { x: 108, z: 71, r: 9, seed: 473 }, floor, 1.4);
		return {
			chunks: [...chunks, stacks, canopy, ...forest, among],
			under: [...forest, among],
			marks: [
				{ kind: "landmark", label: "The arch", x: 108, z: 71.5, r: 8 },
				{ kind: "landmark", label: "The tall stack", x: -18, z: -128, r: 8 },
				...lees(HEADLANDS),
			],
		};
	},
};

// ── Ice Field ─────────────────────────────────────────────────────────────────────────────────
const BERGS: readonly Isle[] = [
	// The great tabular berg: an island of ice, level enough to walk a kilometre on.
	{ x: -122, z: -98, r: 40, seed: 503, base: 0.95, rough: 1.4, stack: 6.5, flat: 1, coast: [[0.4, 0.3, -0.18]] },
	{ x: 134, z: 64, r: 25, seed: 509, base: 0.95, rough: 1.5, stack: 4.6, flat: 0.9 },
	{ x: 20, z: 168, r: 15, seed: 521, base: 0.95, rough: 1.6, stack: 3.4, flat: 0.8 },
	...[
		[62, -144, 8, 16],
		[-44, 152, 7, 12],
		[156, -58, 6, 10],
		[-158, 62, 9, 14],
		[4, -176, 6, 9],
		[104, -112, 5, 8],
		[-96, 122, 5, 7],
		[176, 8, 5, 9],
	].map(([x, z, r, h], n) => ({ x, z, r, seed: 541 + n * 7, base: 0.9, rough: 2.6, stack: h }) as Isle),
];
const ice: Plan = {
	palette: "berg",
	reach: 190,
	blocked: offIsles(BERGS, 3),
	build(clim) {
		const chunks = gathered(BERGS, clim, 8);
		// Pack ice between the bergs: floes in fields with leads of open water through them, none close in round the middle.
		const random = mulberry(557);
		for (let n = 0; n < 2600; n++) {
			const [a, d] = [random() * TAU, 44 + random() * 146];
			const [x, z] = [d * Math.cos(a), d * Math.sin(a)];
			if (noise(x / 26, z / 26, 5) < 0.48 || LAND.at(x, z) !== null) continue;
			FLOES.push([x, z, 1.2 + 4.2 * random() ** 2, random() * TAU]);
		}
		return {
			chunks,
			marks: [
				{ kind: "landmark", label: "The great berg", x: -122, z: -98, r: 30 },
				{ kind: "landmark", label: "The pinnacle", x: 62, z: -144, r: 8 },
			],
		};
	},
};

// ── Stone Forest ──────────────────────────────────────────────────────────────────────────────
/** The towers, arches and hong are karst.ts's; the sand among them is raised here, as any beach is. */
const COVES: readonly Isle[] = [
	{ ...(KARST_SANDS[0] as { x: number; z: number; r: number }), seed: 691, base: 0.75, reach: 1.2, low: true, rough: 0.8, coast: [[0.6, 0.3, 0.3]], hills: [[2.6, 0.2, 1.2, 0.5]], signs: [["boat", 0.5, 3.5]] },
	{ ...(KARST_SANDS[1] as { x: number; z: number; r: number }), seed: 693, base: 0.75, low: true, rough: 0.8, hills: [[1, 0.2, 1, 0.5]], signs: [["shelter", 0.2, 3]] },
	// Inside the hong: a crescent of sand under the cliff, and somebody's camp on it.
	{ ...(KARST_SANDS[2] as { x: number; z: number; r: number }), seed: 695, base: 0.85, low: true, rough: 0.5, signs: [["camp", 0]] },
];
const karst: Plan = {
	palette: "karst",
	reach: 195,
	blocked: (x, z) => karstBlocked(x, z) || offIsles(COVES, 1.5)(x, z),
	footing: karstFooting,
	ways: karstWays,
	build(clim, floor) {
		const made = buildKarst(
			(a, b, c) => LAND.add(a, b, c),
			(a, b, c) => ROOF.add(a, b, c),
			floor,
		);
		return { chunks: [...made.chunks, ...made.under, ...raise(COVES, clim)], under: made.under, rock: [...made.chunks, ...made.under], marks: [...made.marks], mist: made.mist, flock: made.flock };
	},
};

// ── Glowing Sea ───────────────────────────────────────────────────────────────────────────────
const SHOALS: readonly Isle[] = [
	{ x: 66, z: -72, r: 22, seed: 701, base: 0.8, low: true, rough: 0.6, treeTop: 0, hills: [[0, 0, 0.7, 0.9]] },
	{ x: -84, z: 30, r: 13, seed: 703, base: 0.8, low: true, rough: 0.6, treeTop: 0, hills: [[0, 0, 0.5, 0.9]] },
	{ x: 10, z: 120, r: 16, seed: 707, base: 0.8, low: true, rough: 0.7, treeTop: 0, hills: [[0, 0, 0.6, 0.9]] },
	{ x: -120, z: -96, r: 10, seed: 709, base: 0.8, low: true, rough: 0.6, treeTop: 0, hills: [[0, 0, 0.5, 0.9]] },
];
/** Light that shows after dark: the glyphs on the stones, the plankton, the lit ice. */
const GLOW: Rgb = [0.25, 1.9, 1.6];
const STANDING: Rgb = [0.5, 0.52, 0.56];
const glow: Plan = {
	palette: "shoal",
	reach: 190,
	blocked: offIsles(SHOALS),
	build(clim) {
		const chunks = raise(SHOALS, clim);
		// The ring: eleven stones on the biggest shoal, a lintel on three pairs, each cut with a band that lights at night.
		const ring = new Batch();
		const [cx, cz] = [66, -72];
		const parts: Part[] = [];
		const stones: Xyz[] = [];
		for (let n = 0; n < 11; n++) {
			const a = (n / 11) * TAU;
			const [x, z] = [cx + 11 * Math.cos(a), cz + 11 * Math.sin(a)];
			const y = LAND.at(x, z) ?? 0.3;
			const h = 5.2 + 1.6 * hash2(n, 71);
			stones.push([x, y + h, z]);
			parts.push(
				solid(x, z, 0.9, p(taper(0.5, 0.78, h, x, y + h / 2 - 0.2, z, 5).rotateY(0), shade(STANDING, 0.85 + 0.3 * hash2(n, 3)))),
				p(taper(0.56, 0.62, 0.16, x, y + h * 0.62, z, 5), GLOW),
				p(taper(0.6, 0.66, 0.1, x, y + h * 0.3, z, 5), GLOW),
			);
		}
		for (const n of [0, 4, 7]) {
			const [a, b] = [stones[n] as Xyz, stones[n + 1] as Xyz];
			parts.push(p(beam([a[0], a[1] + 0.25, a[2]], [b[0], b[1] + 0.25, b[2]], 0.6, 1.1), shade(STANDING, 0.9)));
		}
		// The altar in the middle, and the pool cut into it.
		const y0 = LAND.at(cx, cz) ?? 0.5;
		parts.push(solid(cx, cz, 1.6, p(taper(1.4, 1.7, 0.7, cx, y0 + 0.3, cz, 7), STANDING)), p(post(0.9, 0.06, cx, y0 + 0.67, cz, 7), GLOW));
		ring.parts(parts);
		// Glowing weed on the shoals' shelves: what lights the water over them.
		const weed = new Batch();
		for (const isle of SHOALS) {
			for (let n = 0; n < isle.r * 9; n++) {
				const [a, d] = [hash2(n, isle.seed) * TAU, isle.r * (0.95 + 0.5 * hash2(isle.seed, n))];
				const [x, z] = [isle.x + d * Math.cos(a), isle.z + d * Math.sin(a)];
				const y = LAND.at(x, z);
				if (y === null || y > -0.25) continue;
				weed.put(flora("coral", n), x, y - 0.02, z, a, 1.2 + hash2(x, z), undefined, n % 3 ? [0.3, 1.5, 1.3] : [0.5, 0.9, 1.7]);
			}
		}
		return { chunks: [...chunks, ring, weed], marks: [{ kind: "landmark", label: "The standing stones", x: cx, z: cz, r: 14 }, { kind: "cache", label: "The altar", x: cx, z: cz, r: 2.4 }] };
	},
};

// ── Floating Isles ────────────────────────────────────────────────────────────────────────────
const RAFTS: readonly (readonly [number, number, number, number])[] = [
	[62, -84, 24, 801],
	[-70, -40, 11, 803],
	[-30, 96, 13, 805],
	[110, 30, 9, 807],
	[20, -150, 8, 809],
	[-130, 70, 10, 811],
	[80, 130, 7, 813],
	[-110, -120, 8, 817],
];
/** A raft of pumice: a floating island with no foot under it, the sea open beneath. Its top is walked on. */
const raft = (batch: Batch, under: Batch, clim: Climate, cx: number, cz: number, r: number, seed: number, floor: (x: number, z: number) => number) => {
	const count = Math.max(16, Math.round((TAU * r) / 1.1 / 8) * 8);
	const edge = (th: number) => r * (0.86 + 0.1 * Math.cos(2 * th + seed) + 0.07 * Math.cos(3 * th + seed * 1.7) + 0.05 * Math.cos(7 * th + seed));
	const shares = [1, 0.94, 0.84, 0.68, 0.48, 0.26, 0];
	const lift = [-0.2, 0.62, 0.74, 0.84, 0.92, 0.97, 1];
	const top = (k: number, j: number, points: number): Xyz => {
		const th = ((j + (hash2(k * 7.1 + seed, j * 3.7) - 0.5) * 0.5) / points) * TAU;
		const d = edge(th) * (shares[k] as number);
		const [x, z] = [cx + d * Math.cos(th), cz + d * Math.sin(th)];
		return [x, (lift[k] as number) * (0.5 + 0.035 * r) * (0.75 + 0.5 * noise(x / 2.3, z / 2.3, seed)) + (k > 1 ? (noise(x / 0.9, z / 0.9, seed + 3) - 0.5) * 0.2 : 0), z];
	};
	const rings: Xyz[][] = [];
	let points = count;
	shares.forEach((share, k) => {
		if (share === 0) return rings.push([[cx, 0.5 + 0.035 * r, cz]]);
		if (k > 2 && points > 8 && (TAU * r * share) / points < 0.7) points /= 2;
		rings.push(Array.from({ length: points }, (_, j) => top(k, j, points)));
	});
	const face = (a: Xyz, b: Xyz, c: Xyz, upward: boolean) => {
		const [x, y, z] = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
		if (!upward) {
			// The underside: dark, and wound to face down.
			const paint = shade(clim.rock[1], 0.4 + 0.2 * hash2(x, z));
			const [nx, nz] = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
			const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
			void nx;
			void nz;
			if (ny > 0) under.tri(a, c, b, paint);
			else under.tri(a, b, c, paint);
			return;
		}
		const green = y > 0.34 && noise(x / 2.6, z / 2.6, seed + 9) > 0.4;
		const paint = y < 0.06 ? clim.rockWet : green ? clim.grass[Math.floor(hash2(x, z) * 3) as 0 | 1 | 2] : clim.rock[noise(x / 1.4, z / 1.4, seed) > 0.5 ? 0 : 1];
		batch.tri(a, b, c, shade(paint, 0.88 + 0.24 * hash2(x * 3.1, z * 2.7)), true);
		LAND.add(a, b, c);
	};
	const of = (ring: Xyz[], n: number) => ring[((n % ring.length) + ring.length) % ring.length] as Xyz;
	const sink = ([x, y, z]: Xyz, k: number): Xyz => [x, -0.25 - (y + 0.2) * (1.6 + 0.2 * k) - 0.5 * noise(x / 1.7, z / 1.7, seed + 5), z];
	for (const upward of [true, false]) {
		for (let k = 0; k + 1 < rings.length; k++) {
			const [A, B] = (upward ? [rings[k], rings[k + 1]] : [(rings[k] as Xyz[]).map((v) => (k === 0 ? v : sink(v, k))), (rings[k + 1] as Xyz[]).map((v) => sink(v, k + 1))]) as [Xyz[], Xyz[]];
			if (B.length === 1) for (let j = 0; j < A.length; j++) face(of(B, 0), of(A, j), of(A, j + 1), upward);
			else if (A.length === B.length)
				for (let j = 0; j < A.length; j++) {
					face(of(A, j), of(A, j + 1), of(B, j + 1), upward);
					face(of(A, j), of(B, j + 1), of(B, j), upward);
				}
			else
				for (let i = 0; i < B.length; i++) {
					face(of(B, i), of(A, 2 * i), of(A, 2 * i + 1), upward);
					face(of(B, i), of(A, 2 * i + 1), of(B, i + 1), upward);
					face(of(B, i + 1), of(A, 2 * i + 1), of(A, 2 * i + 2), upward);
				}
		}
	}
	// What grows on it: palms round the rim leaning out, thicket and fern in the middle, pumice boulders anywhere.
	for (let n = 0; n < r * r * 0.55; n++) {
		const [a, d] = [hash2(n, seed) * TAU, Math.sqrt(hash2(seed, n + 1)) * r * 0.8];
		const [x, z] = [cx + d * Math.cos(a), cz + d * Math.sin(a)];
		const y = LAND.at(x, z);
		if (y === null || y < 0.3) continue;
		const k = hash2(x, z);
		if (k < 0.2) {
			const s = 1.6 + 1.6 * hash2(z, x);
			batch.put(flora("palm", n), x, y - 0.03, z, -a + (k - 0.1) * 5, s, s, 0.9 + 0.2 * k);
			SOLID.push([x, z, 0.06 * s]);
		} else if (k < 0.42) batch.put(flora("thicket", n), x, y, z, k * 30, 1.2 + k * 2, undefined, shade(clim.scrub, 0.9 + 0.5 * k));
		else if (k < 0.62) batch.put(flora("fern", n), x, y, z, k * 30, 1.4 + k, undefined, [0.24, 0.54, 0.22]);
		else if (k < 0.7) batch.put(flora("boulder", n), x, y - 0.03, z, k * 30, 0.8 + 2 * k, 0.7 + k, clim.boulder);
		else if (k < 0.74) batch.put(flora("broad", n), x, y, z, k * 30, 1.6);
	}
	// And what holds it: giant kelp hanging from its underside into the dark.
	for (let n = 0; n < r * 2.4; n++) {
		const [a, d] = [hash2(n + 9, seed) * TAU, Math.sqrt(hash2(seed + 4, n)) * r * 0.85];
		const [x, z] = [cx + d * Math.cos(a), cz + d * Math.sin(a)];
		const deep = Math.max(floor(x, z), -8.5 - 3 * hash2(x, z));
		under.put(flora("giantKelp", n), x, deep, z, a * 5, 2 + hash2(z, x), -deep - 0.5, 0.75 + 0.4 * hash2(x + 1, z));
	}
	// Its skirts: kelp lying on the water all round it, and lumps of pumice that have broken off and not yet drifted away.
	for (let n = 0; n < r * 3; n++) {
		const a = hash2(n + 17, seed) * TAU;
		const d = edge(a) * (1.02 + 0.3 * hash2(seed + 6, n) ** 2);
		const [x, z] = [cx + d * Math.cos(a), cz + d * Math.sin(a)];
		if (n % 3) batch.put(flora("weedMat", n), x, 0.015, z, a * 3, 1.6 + 2.4 * hash2(x, z), 1, [0.6, 0.52, 0.3]);
		else batch.put(flora("boulder", n), x, -0.05, z, a * 9, 1 + 2.2 * hash2(x, z), 0.8 + hash2(z, x), clim.boulder);
	}
};
const drift: Plan = {
	palette: "pumice",
	reach: 190,
	blocked: (x, z) => RAFTS.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + 3),
	build(clim, floor) {
		const chunks: Batch[] = [];
		const unders: Batch[] = [];
		for (const [cx, cz, r, seed] of RAFTS) {
			const [batch, under] = [new Batch(), new Batch()];
			raft(batch, under, clim, cx, cz, r, seed, floor);
			chunks.push(batch, under);
			unders.push(under);
		}
		// Loose pumice afloat between them, in windrows.
		const loose = new Batch();
		for (let n = 0; n < 420; n++) {
			const [a, d] = [hash2(n, 821) * TAU, 30 + hash2(823, n) * 150];
			const [x, z] = [d * Math.cos(a), d * Math.sin(a)];
			if (noise(x / 14, z / 60, 3) < 0.55) continue;
			loose.put(flora("boulder", n), x, -0.04, z, n, 0.5 + 1.4 * hash2(x, z), 0.35, clim.boulder);
		}
		const great = RAFTS[0] as readonly [number, number, number, number];
		return { chunks: [...chunks, loose], under: unders, marks: [{ kind: "landmark", label: "The great raft", x: great[0], z: great[1], r: 20 }, { kind: "cache", label: "The great raft's grove", x: great[0], z: great[1], r: 4 }] };
	},
};

// ── Ship Graveyard ────────────────────────────────────────────────────────────────────────────
const RUST: Rgb = [0.42, 0.22, 0.13];
const HULL_BLACK: Rgb = [0.12, 0.12, 0.14];
const HULL_RED: Rgb = [0.4, 0.13, 0.1];
const TIMBER: Rgb = [0.3, 0.24, 0.18];
const CANVAS: Rgb = [0.72, 0.68, 0.58];
/**
 * A hulk, bow to +x round the origin with her keel at y = 0: `long` from stem to stern, `beam` across, `deep` from
 * keel to deck. Her sides are plated in strakes, each rusted its own way; her deck can be walked where it is level.
 */
const hulk = (long: number, beam: number, deep: number, seed: number, kind: "sail" | "steam" | "liner"): Part[] => {
	const stations = 9;
	const half = (t: number) => (beam / 2) * Math.max(0.04, (1 - Math.abs(t) ** (t > 0 ? 1.9 : 3.2)) ** 0.62);
	// Each section: keel, turn of the bilge, the waterline's strake, the gunwale.
	const section = (n: number): Xyz[] => {
		const t = (n / (stations - 1)) * 2 - 1;
		const [w, x] = [half(t), (t * long) / 2];
		const sheer = deep * (1 + 0.16 * t * t + (t > 0.6 ? 0.2 * (t - 0.6) : 0));
		return [
			[x, 0, 0],
			[x, deep * 0.12, w * 0.62],
			[x, deep * 0.5, w * 0.96],
			[x, sheer, w],
		];
	};
	const parts: Part[] = [];
	const quad = (a: Xyz, b: Xyz, c: Xyz, d: Xyz, paint: Rgb) => {
		const g = new THREE.BufferGeometry();
		// Both faces: a hulk is seen from inside too, through her own holes.
		g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...b, ...d, ...c, ...a, ...c, ...b, ...b, ...c, ...d], 3));
		parts.push(p(g, paint));
	};
	const side = kind === "sail" ? TIMBER : HULL_BLACK;
	for (let n = 0; n + 1 < stations; n++) {
		const [A, B] = [section(n), section(n + 1)];
		for (let k = 0; k < 3; k++) {
			// A plate gone here and there: the ribs show through.
			if (k === 2 && hash2(seed + n, k) < 0.16) continue;
			const paint = k < 2 ? mix(kind === "sail" ? shade(TIMBER, 0.7) : HULL_RED, RUST, hash2(seed, n * 3 + k)) : mix(side, RUST, 0.2 + 0.6 * hash2(seed + 5, n));
			for (const flip of [1, -1]) {
				const m = (v: Xyz): Xyz => [v[0], v[1], v[2] * flip];
				if (flip > 0) quad(m(A[k] as Xyz), m(B[k] as Xyz), m(A[k + 1] as Xyz), m(B[k + 1] as Xyz), paint);
				else quad(m(B[k] as Xyz), m(A[k] as Xyz), m(B[k + 1] as Xyz), m(A[k + 1] as Xyz), shade(paint, 0.9));
			}
		}
		// The deck, between the gunwales.
		const [a, b] = [A[3] as Xyz, B[3] as Xyz];
		quad([a[0], a[1] - deep * 0.06, -a[2]], [a[0], a[1] - deep * 0.06, a[2]], [b[0], b[1] - deep * 0.06, -b[2]], [b[0], b[1] - deep * 0.06, b[2]], shade(kind === "sail" ? [0.44, 0.36, 0.26] : [0.34, 0.3, 0.27], 0.85 + 0.3 * hash2(seed + 9, n)));
	}
	if (kind === "sail") {
		// Three masts, one gone by the board; a yard or two still crossed, a rag of sail.
		[-0.3, 0.05, 0.36].forEach((t, n) => {
			const x = t * long;
			const tall = n === 2 ? deep * 1.1 : deep * (3.6 - 0.5 * n);
			parts.push(p(tube([x, deep, 0], [x + (n === 2 ? 1.4 : 0.1), deep + tall, n === 2 ? 0.6 : 0], long * 0.012, long * 0.007, 6), shade(TIMBER, 1.1)));
			if (n === 2) return;
			for (const up of [0.45, 0.75]) parts.push(p(tube([x, deep + tall * up, -beam * (1.1 - up * 0.5)], [x + 0.2, deep + tall * up + (n ? 0.5 : -0.4), beam * (1.1 - up * 0.5)], long * 0.006, long * 0.005, 5), TIMBER));
			const y = deep + tall * 0.45;
			if (n === 0) parts.push(p(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([x, y, -beam * 0.8, x, y, beam * 0.3, x + 0.4, y - tall * 0.22, -beam * 0.5], 3)), CANVAS));
		});
		// The sterncastle.
		parts.push(p(box(long * 0.2, deep * 0.5, beam * 0.8, -long * 0.38, deep * 1.25), shade(TIMBER, 0.9)), p(box(long * 0.01, deep * 0.3, beam * 0.5, -long * 0.48, deep * 1.3), WINDOW));
	} else {
		// A house amidships, a funnel leaning, derricks; on a liner three decks of them and two funnels.
		const decks = kind === "liner" ? 3 : 1;
		for (let d = 0; d < decks; d++) parts.push(p(box(long * (0.46 - d * 0.08), deep * 0.3, beam * (0.7 - d * 0.08), -long * 0.04, deep * (1.15 + d * 0.3)), mix([0.82, 0.8, 0.74], RUST, 0.25 + 0.4 * hash2(seed, d))));
		for (let d = 0; d < decks; d++) for (let n = 0; n < 9; n++) parts.push(p(box(long * 0.014, deep * 0.1, beam * (0.705 - d * 0.08), -long * (0.22 - d * 0.03) + n * long * 0.04, deep * (1.18 + d * 0.3)), [0.05, 0.06, 0.08]));
		const funnels = kind === "liner" ? [-0.12, 0.06] : [-0.08];
		for (const t of funnels) parts.push(p(taper(beam * 0.13, beam * 0.15, deep * 1.1, 0, deep * 0.55, 0, 8).rotateZ(-0.16).translate(t * long, deep * (1.2 + decks * 0.3), 0), mix([0.6, 0.16, 0.1], RUST, 0.4)), p(taper(beam * 0.135, beam * 0.132, deep * 0.2, 0, deep * 1, 0, 8).rotateZ(-0.16).translate(t * long, deep * (1.2 + decks * 0.3), 0), HULL_BLACK));
		parts.push(p(tube([long * 0.26, deep, 0], [long * 0.3, deep * 2.8, 0], long * 0.008, long * 0.005, 5), RUST), p(tube([long * 0.27, deep * 1.5, 0], [long * 0.42, deep * 2.2, beam * 0.2], long * 0.005, long * 0.004, 5), RUST));
	}
	return parts;
};
/** Where each wreck lies: x, z, heading, length, how far she has heeled, how far she is down by the stern (radians), how deep her keel is, and what she was. */
const WRECKS: readonly (readonly [number, number, number, number, number, number, number, "sail" | "steam" | "liner"])[] = [
	[70, -60, 0.6, 46, 0.1, 0.52, 8, "liner"],
	[-40, -50, 2.2, 15, 0.42, 0.05, 1.3, "sail"],
	[-66, 30, -0.7, 20, -0.2, -0.12, 2.2, "steam"],
	[10, 84, 1.2, 13, 0.75, 0, 1.0, "sail"],
	[96, 50, 3.0, 17, 0.25, 0.14, 2.0, "steam"],
	[-110, -80, 0.3, 14, -0.5, 0.06, 1.2, "sail"],
	[30, -120, -1.4, 22, 0.14, -0.2, 2.6, "steam"],
	[-20, 150, 2.6, 12, 1.1, 0, 0.7, "sail"],
	[140, -20, 1.9, 15, -0.3, 0.1, 1.4, "sail"],
	[-150, 90, -2.4, 18, 0.2, -0.3, 2.4, "steam"],
];
const graveyard: Plan = {
	palette: "lagoon",
	reach: 190,
	blocked: (x, z) => WRECKS.some(([wx, wz, , long]) => Math.hypot(x - wx, z - wz) < long * 0.55 + 2),
	build() {
		const marks: Mark[] = [];
		const chunks = WRECKS.map(([x, z, heading, long, heel, trim, down, kind], n) => {
			const batch = new Batch();
			const [beam, deep] = [long * (kind === "sail" ? 0.26 : 0.17), long * (kind === "sail" ? 0.17 : 0.13)];
			const parts = hulk(long, beam, deep, 900 + n * 13, kind).map((g) => g.rotateX(heel).rotateZ(trim).translate(0, -down, 0).rotateY(-heading).translate(x, 0, z));
			batch.parts(parts);
			// Where she is nearly level her deck is somewhere to stand.
			if (Math.abs(heel) < 0.3 && Math.abs(trim) < 0.25) walkable(box(long * 0.7, 0.1, beam * 0.6, 0, deep * 0.94 - down, 0).rotateZ(trim).rotateY(-heading).translate(x, 0, z));
			SOLID.push([x, z, beam * 0.5]);
			marks.push(n === 0 ? { kind: "landmark", label: "The liner's bow", x, z, r: 26 } : { kind: n % 3 === 1 ? "cache" : "target", label: kind === "sail" ? "A ship's hold" : "A steamer's hold", x, z, r: long * 0.4 });
			return batch;
		});
		// The weed: mats of it thick enough round the hulks to hide the water, in long lines everywhere else.
		const mats = Array.from({ length: 6 }, () => new Batch());
		for (let n = 0; n < 3400; n++) {
			const [a, d] = [hash2(n, 931) * TAU, 8 + Math.sqrt(hash2(933, n)) * 195];
			const [x, z] = [d * Math.cos(a), d * Math.sin(a)];
			const near = WRECKS.reduce((least, [wx, wz, , long]) => Math.min(least, Math.hypot(x - wx, z - wz) / long), 9);
			if (near > 1.1 && noise(x / 60, z / 9, 7) < 0.56) continue;
			(mats[Math.floor(((a + Math.PI) / TAU) * 6) % 6] as Batch).put(flora("weedMat", n), x, 0.012, z, n * 0.7, 1.6 + 3.4 * hash2(x, z), 1, shade([0.74, 0.7, 0.42], 0.6 + 0.4 * hash2(z, x)));
		}
		return { chunks: [...chunks, ...mats], marks };
	},
};

// ── Maelstrom ─────────────────────────────────────────────────────────────────────────────────
const TEETH: readonly Isle[] = [
	...Array.from({ length: 13 }, (_, n) => {
		const a = (n / 13) * TAU + 0.2 * hash2(n, 61);
		// A gap in the ring to the south-west: the one way a boat gets into the eye.
		const d = 62 + 7 * hash2(n, 63);
		return { x: d * Math.cos(a), z: d * Math.sin(a), r: 2.6 + 2.4 * hash2(n, 65), seed: 1001 + n * 3, base: 0.95, rough: 2.8, stack: n === 11 ? 0.01 : 8 + 13 * hash2(n, 67) } as Isle;
	}).filter((isle) => (isle.stack ?? 0) > 1),
	...Array.from({ length: 16 }, (_, n) => {
		const a = n * 2.4 + 1;
		const d = 100 + 80 * hash2(n, 69);
		return { x: d * Math.cos(a), z: d * Math.sin(a), r: 1.6 + 2 * hash2(n, 71), seed: 1051 + n * 3, base: 0.95, rough: 2.8, stack: 3 + 7 * hash2(n, 73) } as Isle;
	}),
	// The eye's own islet: what the whirl has thrown up.
	{ x: 0, z: 0, r: 8, seed: 1097, base: 0.85, rough: 1.2, low: true, treeTop: 0, rocky: [[3.14, 1.2]], hills: [[0, 0, 1.4, 0.8]] },
];
const maelstrom: Plan = {
	palette: "teeth",
	reach: 190,
	blocked: offIsles(TEETH, 1.5),
	build(clim) {
		const chunks = gathered(TEETH, clim, 6);
		// On the islet: flotsam in a heap, a mast stepped in it by somebody who got this far.
		const heap = new Batch();
		const y = LAND.at(0, 0) ?? 1;
		for (let n = 0; n < 26; n++) {
			const [a, d] = [n * 2.4, 0.6 + 3.4 * hash2(n, 81)];
			const [x, z] = [d * Math.cos(a), d * Math.sin(a)];
			heap.put(flora(n % 3 ? "driftwood" : "boulder", n), x, (LAND.at(x, z) ?? y) - 0.02, z, n, 1.6 + 2 * hash2(n, 83), undefined, n % 3 ? 1 : clim.boulder);
		}
		// The whirl, where the eye's own water is still enough to show it: arms of foam winding in to the islet.
		const foam = new Batch();
		for (let arm = 0; arm < 9; arm++) {
			for (let d = 11; d < 58; d += 1.1) {
				const at = (r: number, side: number): Xyz => {
					const a = (arm / 9) * TAU + r * 0.085 + 0.1 * Math.sin(r * 0.4 + arm);
					const w = (0.07 + 0.006 * r) * (0.5 + noise(r / 3, arm, 7));
					return [(r + side * w) * Math.cos(a), 0.03, (r + side * w) * Math.sin(a)];
				};
				if (noise(d / 1.6, arm * 3, 5) < 0.36) continue;
				const tone = shade([0.74, 0.82, 0.86], 0.85 + 0.15 * hash2(d, arm));
				foam.tri(at(d, -1), at(d, 1), at(d + 1.1, 1), tone, true);
				foam.tri(at(d, -1), at(d + 1.1, 1), at(d + 1.1, -1), tone, true);
			}
		}
		// The wall of cloud that stands round the eye, as a hurricane's does: from the sea up, leaning outward as it rises
		// like the sides of a bowl, dark where the rain comes out of its foot and white at its rim in the sun. Seen from
		// inside it as a ring, and from a long way off as a tower.
		const wall = new Batch();
		const ROWS = 6;
		for (let row = 0; row < ROWS; row++) {
			const up = row / (ROWS - 1);
			const ring = 30 + 8 * row;
			for (let n = 0; n < ring; n++) {
				const a = ((n + 0.5 * (row % 2)) / ring) * TAU;
				const d = 92 + 9 * row + 26 * up * up + 8 * hash2(n, row + 91);
				const s = 22 + 10 * up + 10 * hash2(n + 5, row);
				const tone = mix([0.28, 0.31, 0.36], [0.86, 0.88, 0.9], smoothstep(0.1, 1, up) * (0.82 + 0.18 * hash2(n, row + 7)));
				wall.put(flora("billow", n + row), d * Math.cos(a), 4 + row * 13 + 5 * hash2(row, n), d * Math.sin(a), n * 1.3, s, s * (0.75 - 0.2 * up), tone);
			}
		}
		heap.parts([p(tube([0, y, 0], [0.5, y + 6, 0.2], 0.16, 0.09, 6), TIMBER), p(tube([-1.2, y + 4.4, 0], [1.6, y + 4.9, 0.3], 0.07, 0.06, 5), TIMBER), p(box(0.9, 0.6, 0.02, 0.9, y + 5.4, 0.2), [0.7, 0.16, 0.12])]);
		// Seen from far off (and so from above) the cloud would be a solid wall: the far view leaves it to the haze.
		return { chunks: [...chunks, heap, foam, ...(FAR_BUILD ? [] : [wall])], marks: [{ kind: "landmark", label: "The eye", x: 0, z: 0, r: 40 }, { kind: "cache", label: "The eye's flotsam", x: 0, z: 0, r: 4 }, { kind: "gate", label: "The gap in the teeth", x: 62 * Math.cos((11 / 13) * TAU), z: 62 * Math.sin((11 / 13) * TAU), r: 10 }] };
	},
};

// ── Drowned City ──────────────────────────────────────────────────────────────────────────────
const MARBLE: Rgb = [0.86, 0.85, 0.8];
const MARBLE2: Rgb = [0.72, 0.76, 0.74];
const BRONZE: Rgb = [0.26, 0.56, 0.5];
/** A fluted column on its base, `tall` high from `y`, whole or broken off; a capital if it is whole. */
const column = (x: number, y: number, z: number, tall: number, r: number, whole: boolean, seed: number): Part[] => {
	const tone = shade(hash2(seed, 1) > 0.5 ? MARBLE : MARBLE2, 0.86 + 0.2 * hash2(seed, 2));
	const parts = [p(box(r * 3, r * 0.7, r * 3, x, y + r * 0.35, z), shade(tone, 0.9)), p(taper(r * 0.86, r, tall, x, y + r * 0.7 + tall / 2, z, 9), tone)];
	if (whole) parts.push(p(taper(r * 1.5, r * 0.9, r * 0.7, x, y + tall + r * 1.05, z, 4).rotateY(0), tone), p(box(r * 3.1, r * 0.4, r * 3.1, x, y + tall + r * 1.6, z), tone));
	else parts.push(p(taper(r * 0.5, r * 0.86, r * 0.6, x, y + tall + r * 1, z, 5), shade(tone, 0.8)));
	return parts;
};
/** A statue: a figure of stone on a plinth, `tall` from `y`, an arm raised. `bronze` for the colossus. */
const statue = (x: number, y: number, z: number, tall: number, turn: number, paint: Rgb, crown = false): Part[] => {
	const u = tall / 8;
	const parts = [
		p(box(2.6 * u, 0.9 * u, 2.6 * u, 0, 0.45 * u, 0), shade(paint, 0.8)),
		// Legs under a long robe, the body, the shoulders.
		p(taper(0.8 * u, 1.15 * u, 3.4 * u, 0, 2.6 * u, 0, 7), paint),
		p(taper(1.0 * u, 0.8 * u, 2 * u, 0, 5.3 * u, 0, 7), shade(paint, 1.06)),
		p(blob(1.25 * u, 0, 6.3 * u, 0, [1, 0.42, 0.62], 7, 4), paint),
		// The head, and what it wears.
		p(blob(0.55 * u, 0, 7.35 * u, 0.05 * u, [0.9, 1.08, 0.95], 7, 5), shade(paint, 1.1)),
		p(post(0.24 * u, 0.4 * u, 0, 6.8 * u, 0, 6), paint),
		// One arm down along the robe, the other up and out, holding a lamp.
		p(tube([1.15 * u, 6.2 * u, 0], [1.3 * u, 3.9 * u, 0.3 * u], 0.3 * u, 0.24 * u, 6), paint),
		p(tube([-1.15 * u, 6.3 * u, 0], [-1.9 * u, 8.2 * u, 0.5 * u], 0.3 * u, 0.24 * u, 6), paint),
		p(tube([-1.9 * u, 8.2 * u, 0.5 * u], [-2 * u, 9.9 * u, 0.6 * u], 0.24 * u, 0.2 * u, 6), paint),
		p(taper(0.42 * u, 0.2 * u, 0.6 * u, -2 * u, 10.2 * u, 0.6 * u, 6), shade(paint, 0.9)),
	];
	if (crown) {
		parts.push(p(blob(0.34 * u, -2 * u, 10.75 * u, 0.6 * u, [1, 1.4, 1], 6, 4), [1.9, 1.5, 0.5]));
		for (let n = 0; n < 7; n++) parts.push(p(cone(0.09 * u, 0.7 * u, 0, 0.35 * u, 0, 4).rotateZ(-0.5).rotateY((n / 7) * TAU).translate(0, 7.75 * u, 0.05 * u), shade(paint, 1.2)));
	}
	return parts.map((g) => g.rotateY(turn).translate(x, y, z));
};
const drowned: Plan = {
	palette: "shoal",
	reach: 150,
	// Only the colossus stands high enough to stop a hull.
	blocked: (x, z) => Math.hypot(x - 40, z + 30) < 7,
	build(_clim, floor) {
		const marks: Mark[] = [];
		const chunks: Batch[] = [];
		// The pavement: the city's floor, laid on the seabed in squares of two marbles, broken at its edge.
		const paving = new Batch();
		const CELL = 4;
		for (let x = -84; x < 84; x += CELL) {
			for (let z = -84; z < 84; z += CELL) {
				const d = Math.hypot(x + CELL / 2, z + CELL / 2);
				if (d > 80 - 14 * noise(x / 17, z / 17, 3)) continue;
				const at = (px: number, pz: number): Xyz => [px, floor(px, pz) + 0.06, pz];
				const [a, b, c, e] = [at(x, z), at(x + CELL, z), at(x, z + CELL), at(x + CELL, z + CELL)];
				const tone = ((Math.round(x / CELL) + Math.round(z / CELL)) & 1 ? MARBLE : MARBLE2).map((v) => v * (0.8 + 0.2 * hash2(x, z))) as unknown as Rgb;
				paving.tri(a, c, b, tone, true);
				paving.tri(b, c, e, tone, true);
			}
		}
		chunks.push(paving);
		// The avenue: columns two by two from the colossus to the temple, some whole and holding their lintels, some broken short.
		const street = new Batch();
		const parts: Part[] = [];
		for (let n = 0; n < 12; n++) {
			const t = n / 11;
			const [x, z] = [lerp(34, -18, t), lerp(-26, 14, t)];
			const [ox, oz] = [5.2 * 0.61, 5.2 * 0.79];
			for (const side of [-1, 1]) {
				const [cx, cz] = [x + side * ox, z + side * oz];
				const whole = hash2(n, side + 3) > 0.35;
				const y = floor(cx, cz);
				// Whole, a column ends a little under the surface; the few that break it are broken.
				const breaks = !whole && (n + side) % 5 === 0;
				parts.push(...column(cx, y, cz, whole ? -y - 2.2 : breaks ? -y + 1 + hash2(n, side) : 2 + 3 * hash2(n, side), 0.62, whole, n * 2 + side));
				if (n % 4 === 1) parts.push(...statue(cx + side * 2.4 * 0.61, y, cz + side * 2.4 * 0.79, 4.6, Math.atan2(-side * 0.61, -side * 0.79), hash2(n, 9) > 0.5 ? MARBLE : MARBLE2));
			}
		}
		street.parts(parts);
		chunks.push(street);
		// The temple: a platform of steps, a colonnade all round, a pediment; its roof ridge comes within a metre or two of the air.
		const temple = new Batch();
		const [tx, tz] = [-30, 20];
		const ty = floor(tx, tz);
		const fane: Part[] = [];
		for (let s = 0; s < 3; s++) fane.push(p(box(24 - s * 1.4, 0.6, 15 - s * 1.4, tx, ty + 0.3 + s * 0.6, tz), s % 2 ? MARBLE2 : MARBLE));
		// Its columns are as tall as the water lets them be: the ridge of the roof ends a metre or so under the air.
		const tall = Math.max(3, -ty - 1.8 - 5.6);
		for (let n = 0; n < 8; n++) for (const side of [-1, 1]) fane.push(...column(tx - 9.8 + n * 2.8, ty + 1.8, tz + side * 5.6, tall, 0.55, true, 40 + n * 2 + side));
		for (let n = 1; n < 4; n++) for (const end of [-1, 1]) fane.push(...column(tx + end * 9.8, ty + 1.8, tz - 5.6 + n * 2.8, tall, 0.55, true, 70 + n * 2 + end));
		fane.push(p(box(22.4, 0.7, 13.6, tx, ty + tall + 3.1, tz), MARBLE), p(gable(13.6, 2.4, 22.4, 0, 0, 0).rotateY(Math.PI / 2).translate(tx, ty + tall + 3.45, tz), shade(MARBLE2, 0.92)));
		// The cella inside, its door open and something still lit within.
		fane.push(p(box(13, tall + 0.2, 7, tx, ty + 1.9 + tall / 2, tz), shade(MARBLE2, 0.8)), p(box(0.2, tall * 0.65, 2, tx + 6.55, ty + 1.9 + tall * 0.33, tz), [0.3, 1.5, 1.7]));
		temple.parts(fane);
		chunks.push(temple);
		marks.push({ kind: "cache", label: "The temple", x: tx + 8, z: tz, r: 5 });
		// The colossus: bronze gone green, standing on the floor with head, shoulders and lamp out of the water.
		const giant = new Batch();
		const [gx, gz] = [40, -30];
		const gy = floor(gx, gz);
		giant.parts(statue(gx, gy, gz, 14.5 - gy - 9, 2.4, BRONZE, true));
		chunks.push(giant);
		SOLID.push([gx, gz, 2.4]);
		marks.push({ kind: "landmark", label: "The colossus", x: gx, z: gz, r: 10 });
		// Houses: low walls in rows off the avenue, roofless; sea fans and coral have taken them.
		const quarter = new Batch();
		const walls: Part[] = [];
		for (let n = 0; n < 60; n++) {
			const [a, d] = [n * 2.4, 18 + 52 * Math.sqrt(hash2(n, 77))];
			const [x, z] = [d * Math.cos(a), d * Math.sin(a)];
			if (Math.hypot(x - tx, z - tz) < 17 || Math.hypot(x - gx, z - gz) < 9) continue;
			const y = floor(x, z);
			const [w, l, h] = [3 + 3 * hash2(n, 1), 3 + 4 * hash2(n, 2), 0.8 + 2.2 * hash2(n, 3)];
			const turn = Math.round(hash2(n, 4) * 3) * 0.3 + 0.66;
			for (const [bw, bl, bx, bz] of [
				[w, 0.4, 0, -l / 2],
				[w * (0.4 + 0.5 * hash2(n, 5)), 0.4, -w * 0.2, l / 2],
				[0.4, l, -w / 2, 0],
				[0.4, l * (0.5 + 0.5 * hash2(n, 6)), w / 2, -l * 0.1],
			] as const)
				walls.push(p(box(bw, h * (0.6 + 0.4 * hash2(n, bx + bz)), bl, bx, h * 0.3, bz).rotateY(turn).translate(x, y, z), shade(hash2(n, 8) > 0.5 ? MARBLE : MARBLE2, 0.7 + 0.2 * hash2(n, 7))));
			if (n % 2) quarter.put(flora("coral", n), x + 1, y + 0.05, z + 1, n, 2 + 2 * hash2(n, 9));
		}
		quarter.parts(walls);
		chunks.push(quarter);
		return { chunks, marks };
	},
};

// ── Ice Cathedral ─────────────────────────────────────────────────────────────────────────────
const ICE: Rgb = [0.78, 0.9, 0.98];
const ICE_BLUE: Rgb = [0.36, 0.66, 0.92];
const ICE_LIT: Rgb = [0.5, 1.5, 1.9];
/** A shard of ice: a four-sided spire `tall` from `y`, leaning a little, paler toward its point. */
const shard = (x: number, y: number, z: number, r: number, tall: number, seed: number): Part =>
	tinted(
		new THREE.ConeGeometry(r, tall, 4, 3)
			.rotateY(hash2(seed, 1) * TAU)
			.translate(0, tall / 2, 0)
			.rotateZ((hash2(seed, 2) - 0.5) * 0.12)
			.translate(x, y, z),
		(_px, py) => mix(ICE_BLUE, ICE, smoothstep(y, y + tall * 0.8, py) * (0.75 + 0.25 * hash2(seed, 3))),
	);
/** The nave runs along x from its open west door at `-NAVE` to the apse at `+NAVE`, the water its floor. */
const NAVE = { long: 44, wide: 7.5, wall: 9, high: 11 };
const cathedral: Plan = {
	palette: "berg",
	reach: 150,
	blocked: (x, z) => (Math.abs(x) < NAVE.long + 12 && Math.abs(Math.abs(z) - NAVE.wide - NAVE.wall / 2) < NAVE.wall / 2 + 1.5) || Math.hypot(x - NAVE.long - 6, z) < 15 || [[-96, 70, 9], [70, -100, 8], [-60, -110, 7]].some(([bx, bz, r]) => Math.hypot(x - (bx as number), z - (bz as number)) < (r as number) + 3),
	build(clim) {
		const marks: Mark[] = [];
		// The walls: the berg itself, either side of the water, its top a terrace under the springing of the vault.
		const walls = [new Batch(), new Batch()];
		[-1, 1].forEach((side, w) => {
			const batch = walls[w] as Batch;
			const parts: Part[] = [];
			for (let n = 0; n < 12; n++) {
				const x = -NAVE.long + 4 + n * 8;
				const h = NAVE.high * (0.8 + 0.3 * hash2(n, side + 7));
				const deep = NAVE.wall * (0.8 + 0.5 * hash2(n, side + 9));
				// Above the water a block; under it the berg goes on down, bluer.
				const block = box(8.6, h + 9, deep, x, (h - 9) / 2, side * (NAVE.wide + deep / 2));
				parts.push(tinted(block, (_px, py) => mix(ICE_BLUE, ICE, smoothstep(-3, h * 0.7, py))));
				walkable(box(8.6, 0.2, deep, x, h - 0.1, side * (NAVE.wide + deep / 2)));
				// Its outer face is the berg's own: rounded, faceted and undercut at the waterline.
				parts.push(tinted(blob(1, x + (hash2(n, side) - 0.5) * 2, h * 0.3, side * (NAVE.wide + deep * 0.9), [5.4, h * 0.75, deep * 0.5], 7, 5), (_px, py) => mix(ICE_BLUE, ICE, smoothstep(-2, h * 0.5, py))));
				// A buttress out from every bay, and a pinnacle on it.
				parts.push(tinted(box(2.2, h * 0.8 + 6, 3, x, (h * 0.8 - 6) / 2, side * (NAVE.wide + deep + 1.2)), (_px, py) => mix(ICE_BLUE, ICE, smoothstep(-3, h * 0.6, py))), shard(x, h * 0.8, side * (NAVE.wide + deep + 1.2), 1.3, 6 + 5 * hash2(n, side), n * 3 + side));
				// Lancet windows cut through the wall, lit from within.
				if (n % 2) parts.push(p(box(1.5, h * 0.42, deep + 0.1, x, h * 0.5, side * (NAVE.wide + deep / 2)), ICE_LIT), p(cone(1.06, 1.6, x, h * 0.71 + 0.8, side * (NAVE.wide + deep / 2), 4).scale(1, 1, 1), ICE_LIT));
			}
			batch.parts(parts);
		});
		// The vault: a rib from each wall to the ridge over the middle of the water, bay after bay, the sky between them.
		const vault = new Batch();
		const ribs: Part[] = [];
		for (let n = 0; n <= 11; n++) {
			const x = -NAVE.long + n * 8;
			const apex = NAVE.high + 13 + 2 * hash2(n, 31);
			for (const side of [-1, 1]) {
				const foot: Xyz = [x, NAVE.high * 0.86, side * (NAVE.wide + 1)];
				const knee: Xyz = [x, NAVE.high + 8, side * NAVE.wide * 0.62];
				ribs.push(tinted(tube(foot, knee, 0.95, 0.7, 4), () => ICE), tinted(tube(knee, [x, apex, 0], 0.7, 0.4, 4), () => mix(ICE, WHITE, 0.4)));
			}
			if (n < 11) ribs.push(p(tube([x, apex, 0], [x + 8, NAVE.high + 13 + 2 * hash2(n + 1, 31), 0], 0.4, 0.4, 4), mix(ICE, WHITE, 0.3)));
			ribs.push(shard(x, apex - 0.4, 0, 0.7, 3.4, n + 50));
		}
		vault.parts(ribs);
		// The east end: an apse of spires in a half ring, the tallest behind, and the west front's two towers at the door.
		const spires = new Batch();
		const east: Part[] = [];
		for (let n = 0; n < 9; n++) {
			const a = -Math.PI / 2 + (n / 8) * Math.PI;
			const [x, z] = [NAVE.long + 4 + 11 * Math.cos(a), 12.5 * Math.sin(a)];
			const tall = 26 + 16 * Math.cos(a) ** 2 + 4 * hash2(n, 41);
			east.push(shard(x, -4, z, 4.2, tall + 4, n + 60), shard(x + 2, -2, z + 1.6, 2, tall * 0.5, n + 80));
			SOLID.push([x, z, 3.4]);
		}
		east.push(shard(NAVE.long + 9, -4, 0, 6.5, 58, 99), p(blob(13, NAVE.long + 7, -1.5, 0, [1, 0.3, 1.2], 9, 4), ICE));
		for (const side of [-1, 1]) {
			const z = side * (NAVE.wide + 5);
			east.push(tinted(taper(3.4, 4.6, 30, -NAVE.long - 2, 11, z, 4), (_px, py) => mix(ICE_BLUE, ICE, smoothstep(-3, 20, py))), shard(-NAVE.long - 2, 25.5, z, 3.6, 13, 110 + side), p(box(1.4, 6, 7.4, -NAVE.long - 2, 15, z), ICE_LIT));
			SOLID.push([-NAVE.long - 2, z, 4]);
		}
		spires.parts(east);
		marks.push({ kind: "landmark", label: "The spires", x: NAVE.long + 9, z: 0, r: 16 }, { kind: "gate", label: "The west door", x: -NAVE.long - 4, z: 0, r: 8 }, { kind: "cache", label: "The high altar", x: NAVE.long - 4, z: 0, r: 5 });
		// The altar: a block of clear ice at the head of the nave, something dark frozen in it, on a floe that is always there.
		const altar = new Batch();
		altar.parts([walkable(p(post(5, 0.5, NAVE.long - 4, 0.06, 0, 7), ICE)), p(box(2.6, 1.5, 1.6, NAVE.long - 4, 1.06, 0), ICE_LIT), p(box(0.5, 0.9, 0.3, NAVE.long - 4, 1.06, 0), [0.1, 0.1, 0.14])]);
		// Bergs standing off it, and brash ice all round.
		const off = gathered(
			[
				[-96, 70, 9, 12],
				[70, -100, 8, 10],
				[-60, -110, 7, 14],
			].map(([x, z, r, h], n) => ({ x, z, r, seed: 1201 + n * 7, base: 0.9, rough: 2.4, stack: h }) as Isle),
			clim,
			3,
		);
		const random = mulberry(1231);
		for (let n = 0; n < 700; n++) {
			const [a, d] = [random() * TAU, 20 + random() * 150];
			const [x, z] = [d * Math.cos(a), d * Math.sin(a)];
			// None in the nave's own water: the way in is kept clear.
			if ((Math.abs(z) < NAVE.wide + 2 && Math.abs(x) < NAVE.long + 30) || noise(x / 20, z / 20, 5) < 0.45 || LAND.at(x, z) !== null) continue;
			FLOES.push([x, z, 0.9 + 3 * random() ** 2, random() * TAU]);
		}
		return { chunks: [...walls, vault, spires, altar, ...off], marks };
	},
};

// ── Coral Isles and the Lake ──────────────────────────────────────────────────────────────────
const isles: Plan = {
	palette: "lagoon",
	reach: 130,
	blocked: (x, z) => ISLES.some((isle) => Math.hypot(x - isle.x, z - isle.z) < isle.r * 1.15 + 2),
	build(clim) {
		const marks: Mark[] = [];
		const chunks = raise(ISLES, clim, (_isle, batch, pad) => {
			if (!pad) return;
			batch.parts(lighthouse(pad.x, pad.y - 0.05, pad.z));
			marks.push({ kind: "landmark", label: "The lighthouse", x: pad.x, z: pad.z, r: 8 });
		});
		return { chunks, marks: [...marks, ...lees(ISLES)] };
	},
};
/** The bearing of the lake's village from its middle (the far side from where the opening shot looks in), and of the channel that runs out of it to the sea. */
const VILLAGE = Math.atan2(-Math.sin(0.9), -Math.cos(0.9));
const OUTLET = 0;
/** Where the hills round the lake come down to the sea on their far side. */
const OUTER = 284;
const lake: Plan = {
	palette: "lake",
	reach: 300,
	blocked: (x, z) => {
		const d = Math.hypot(x, z);
		return d > 104 && d < OUTER + 12 && !(x > 60 && Math.abs(z) < 5);
	},
	build(clim) {
		const random = mulberry(88);
		// Hills all the way round, mountains behind them, and a village on the shore.
		const hills: { x: number; z: number; r: number; h: number }[] = [];
		for (let n = 0; n < 26; n++) {
			const a = (n / 26) * Math.PI * 2;
			const d = 138 + random() * 14;
			hills.push({ x: d * Math.cos(a), z: d * Math.sin(a), r: 30 + random() * 12, h: 7 + random() * 9 });
		}
		for (let n = 0; n < 12; n++) {
			const a = (n / 12) * Math.PI * 2 + 0.2;
			hills.push({ x: 215 * Math.cos(a), z: 215 * Math.sin(a), r: 60 + random() * 20, h: 26 + random() * 22 });
		}
		const top = clim.wash + 0.45;
		// Beaches at the village and in a few bays; the rest of the shore is rock and bank.
		const beaches: readonly (readonly [number, number])[] = [
			[VILLAGE, 0.34],
			[VILLAGE + 1.5, 0.2],
			[VILLAGE - 1.3, 0.24],
			[VILLAGE + 2.8, 0.3],
			[VILLAGE - 2.6, 0.18],
		];
		const radius = (th: number) => 113 + 2.6 * Math.cos(3 * th + 1) + 2 * Math.cos(5 * th + 2.2) + 1.4 * Math.cos(9 * th) + 1.1 * Math.cos(17 * th + 0.6) + beaches.reduce((sum, [a, w]) => sum + 5 * gauss(angd(th, a), w), 0);
		const field = (x: number, z: number): Shore => {
			const d = Math.hypot(x, z);
			const th = Math.atan2(z, x);
			// The lake's own shore, or the bank of the channel that runs out of it to the sea, whichever is nearer; and beyond the hills, the sea's.
			const along = x * Math.cos(OUTLET) + z * Math.sin(OUTLET);
			const across = Math.abs(-x * Math.sin(OUTLET) + z * Math.cos(OUTLET));
			const cut = along > 60 ? across - (7 + 5 * smoothstep(250, 300, d) + 1.5 * Math.sin(along * 0.06)) : Infinity;
			const outer = OUTER + 6 * Math.cos(5 * th + 1) + 4 * Math.cos(11 * th) - d;
			const s = Math.min(d - radius(th), cut, outer);
			const cove = beaches.reduce((most, [a, w]) => Math.max(most, gauss(angd(th, a), w * 1.2)), 0);
			const sand = smoothstep(0.3, 0.7, cove);
			const wide = sand * (3.4 + 2 * cove);
			let y = lerp(rocky(s, top - 0.25), beach(s, wide, top), sand);
			if (s > 0) {
				// The village stands on a shelf of level ground; everywhere else the hills come down nearly to the water.
				const shelf = 14 * gauss(angd(th, VILLAGE), 0.2);
				const mask = smoothstep(lerp(0.4, wide, sand) + shelf, lerp(7, wide + 9, sand) + shelf * 1.6, s);
				let relief = 0;
				for (const hill of hills) {
					const t = Math.hypot(x - hill.x, z - hill.z) / hill.r;
					if (t < 1) relief = Math.max(relief, hill.h * (1 - t * t) ** 1.6);
				}
				relief = Math.max(relief, 1.2 + 0.05 * Math.min(s, 60));
				// The hills come down to the sea on their far side.
				relief *= smoothstep(0, 44, outer);
				y += mask * (relief + (noise(x / 3.1, z / 3.1, 6) - 0.5) * 0.6 + (noise(x / 9, z / 9, 4) - 0.5) * 2 * smoothstep(8, 30, s));
			}
			return { y, s, sand, wide, gully: 0, lagoon: false, out: th + Math.PI };
		};
		const SECTORS = 8;
		const chunks = Array.from({ length: SECTORS }, () => new Batch());
		const [vx, vz] = [Math.cos(VILLAGE) * 112, Math.sin(VILLAGE) * 112];
		const spot = (th: number, s: number) => [(radius(th) + s) * Math.cos(th), (radius(th) + s) * Math.sin(th)] as const;
		const homes = Array.from({ length: 9 }, (_, n) => [...spot(VILLAGE + (n - 4) * 0.034 + (random() - 0.5) * 0.02, 6.5 + (n % 3) * 3.4 + random() * 1.5), random() * 6] as const);
		const land: Land = {
			field,
			seed: 88,
			top,
			peak: 30,
			treeTop: 15,
			low: false,
			stack: false,
			sheltered: true,
			thin: 0.5,
			reach: 9,
			bare: (x, z) => homes.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 2.4) || Math.hypot(x, z) > radius(Math.atan2(z, x)) + 34,
			worn: (x, z) => homes.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 1.9),
			scan(cell, visit) {
				for (let x = -165; x < 165; x += cell) {
					for (let z = -165; z < 165; z += cell) {
						const d = Math.hypot(x, z);
						if (d > 106 && d < 160) visit(x, z);
					}
				}
				// The banks of the channel, out to the sea.
				for (let a = 150; a < OUTER; a += cell) for (let c = -22; c <= 22; c += cell) if (Math.abs(c) > 6) visit(a * Math.cos(OUTLET) - c * Math.sin(OUTLET), a * Math.sin(OUTLET) + c * Math.cos(OUTLET));
			},
			along(step, visit) {
				const count = Math.round((TAU * 113) / step);
				for (let n = 0; n < count; n++) visit((s) => spot((n / count) * TAU, s), n);
			},
			batch: (x, z) => chunks[Math.floor(((Math.atan2(z, x) + Math.PI) / TAU) * SECTORS) % SECTORS] as Batch,
		};
		const count = 704;
		sheet(
			LAKE_RINGS.map(([s, thin], k) =>
				Array.from({ length: count / thin }, (_, j) => {
					const th = ((j + (hash2(k * 7.13, j * 3.71) - 0.5) * 0.5) / (count / thin)) * TAU;
					const rad = radius(th) + s * (1 + (s > 8 ? (hash2(j * 1.7, k * 5.3) - 0.5) * 0.12 : 0));
					return [rad * Math.cos(th), rad * Math.sin(th)] as const;
				}),
			),
			land,
			clim,
		);
		for (const [x, z, turn] of homes) land.batch(x, z).parts(cottage(x, (LAND.at(x, z) ?? 2.6) - 0.06, z, turn, 1.4));
		// The village's landing stage, out over the water from its beach.
		land.batch(vx, vz).parts([p(box(14, 0.4, 2.4, 0, 0.5, 0).rotateY(-VILLAGE).translate(vx - Math.cos(VILLAGE) * 6, 0, vz - Math.sin(VILLAGE) * 6), TRUNK)]);
		dress(land, clim);
		// Reeds in the shallows wherever the shore is not sand.
		land.along(1.4, (at, n) => {
			const [x, z] = at(-0.5 - hash2(n, 3) * 0.7);
			const here = field(x, z);
			if (here.sand < 0.3 && noise(n / 9, 1, 2) > 0.62) land.batch(x, z).put(flora("reeds", n), x, here.y - 0.02, z, n, 2.6, 4.2 + 2 * hash2(n, 1));
		});
		// The gym: jetties to come alongside, a slalom of buoys to steer through, a diving platform over deep water, a ring of floats to build inside.
		const gym = new Batch();
		const parts: Part[] = [];
		const marks: Mark[] = [{ kind: "landmark", label: "The village", x: vx, z: vz, r: 14 }, { kind: "gate", label: "The channel to the sea", x: 112 * Math.cos(OUTLET), z: 112 * Math.sin(OUTLET), r: 12 }];
		for (const [n, th] of [VILLAGE + 0.5, VILLAGE - 0.55, OUTLET + 0.9].entries()) {
			// A jetty out from the shore: piles, a deck level enough to walk, a ladder at its head.
			const [from, to] = [spot(th, 1.5), spot(th, -15)];
			const [dx, dz] = [(to[0] - from[0]) / 16.5, (to[1] - from[1]) / 16.5];
			const deck = box(16.5, 0.16, 2.2, 0, 0.5, 0).rotateY(-Math.atan2(dz, dx)).translate((from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2);
			parts.push(walkable(p(deck, PLANK)));
			for (let k = 0; k < 6; k++) for (const side of [-1, 1]) parts.push(p(post(0.13, 2.6, from[0] + dx * (1 + k * 3) - dz * side * 0.95, -0.6, from[1] + dz * (1 + k * 3) + dx * side * 0.95, 6), PLANK_OLD));
			parts.push(p(post(0.16, 1.1, to[0] - dz * 0.9, 1, to[1] + dx * 0.9, 6), RED), p(post(0.16, 1.1, to[0] + dz * 0.9, 1, to[1] - dx * 0.9, 6), WHITE));
			marks.push({ kind: "target", label: `Jetty ${n + 1}`, x: to[0], z: to[1], r: 4 });
		}
		// The slalom: six buoys, red and green by turns, from the village's water toward the channel.
		for (let n = 0; n < 6; n++) {
			const t = n / 5;
			const [x, z] = [lerp(-30, 70, t) * Math.cos(OUTLET) - (n % 2 ? 9 : -9) * Math.sin(OUTLET), lerp(-30, 70, t) * Math.sin(OUTLET) + (n % 2 ? 9 : -9) * Math.cos(OUTLET)];
			const paint: Rgb = n % 2 ? [0.16, 0.56, 0.3] : RED;
			parts.push(p(taper(0.34, 0.6, 0.5, x, 0.12, z, 8), paint), p(taper(0.1, 0.3, 1.1, x, 0.9, z, 6), paint), p(post(0.16, 0.14, x, 1.5, z, 6), LAMP));
			SOLID.push([x, z, 0.5]);
			marks.push({ kind: "target", label: `Buoy ${n + 1}`, x, z, r: 5 });
		}
		// The diving platform: a float anchored over the deepest water, with a tower to jump from.
		const [px, pz] = [-36 * Math.cos(OUTLET + 1.3), -36 * Math.sin(OUTLET + 1.3)];
		parts.push(walkable(p(box(5, 0.5, 5, px, 0.1, pz), PLANK)), ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(post(0.42, 0.7, px + sx * 2, -0.05, pz + sz * 2, 8), [0.16, 0.4, 0.62]))), walkable(p(box(1.8, 0.14, 1.8, px + 1.2, 2.4, pz), PLANK)), ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(post(0.07, 2.2, px + 1.2 + sx * 0.8, 1.35, pz + sz * 0.8, 5), PLANK_OLD))));
		marks.push({ kind: "target", label: "The diving float", x: px, z: pz, r: 4 });
		gym.parts(parts);
		return { chunks: [...chunks, gym], marks };
	},
};

const PLANS: Record<string, Plan> = { isles, volcano: fire, mangrove: coast, lake, kelp, karst, ice, glow, drift, graveyard, maelstrom, drowned, cathedral };

// ── Generated land (`?terrain=gen`, docs/terrain.md) ─────────────────────────────────────────────────────────
/** The side of each batch of generated land, so one out of sight is not drawn. */
const GEN_TILE = 32;
/** What the land's own plants are of the rules' kinds (`terrain/place.ts`): the big ones, built into the land; the small are the scatter's. */
const GEN_FLORA: Readonly<Record<string, { id: FloraId; s: number; solid: number; sink: number }>> = {
	palm: { id: "palm", s: 1.8, solid: 0.06, sink: 0.02 },
	jungle: { id: "jungle", s: 1.6, solid: 0.06, sink: 0.02 },
	broadleaf: { id: "oak", s: 1.6, solid: 0.06, sink: 0.02 },
	conifer: { id: "pine", s: 1.7, solid: 0.06, sink: 0.02 },
	mangrove: { id: "mangrove", s: 1.4, solid: 0, sink: 0.02 },
	outcrop: { id: "outcrop", s: 1, solid: 0.24, sink: 0.08 },
	shrub: { id: "bush", s: 2.2, solid: 0, sink: 0.02 },
	reeds: { id: "reeds", s: 1, solid: 0, sink: 0 },
	wrack: { id: "wrack", s: 1, solid: 0, sink: 0 },
};
const GEN_KINDS = Object.keys(GEN_FLORA);
/** What the scatter takes a generated face's ground for. */
const genCover = (s: Sample, y: number, up: number): CoverId => {
	if (y < 0.02) return Cover.none;
	if (s.ground === "sand" || s.ground === "gravel") return y > 0.1 ? Cover.sand : Cover.none;
	if (s.ground === "mud") return Cover.none;
	if (up < 0.72 || s.ground === "rock" || s.ground === "cliff" || s.ground === "snow" || s.ground === "ice") return Cover.rock;
	return s.wet > 0.55 && s.shelter > 0.4 ? Cover.wood : Cover.open;
};
/**
 * A sea's land from the generator (`terrain/field.ts`) instead of its bespoke plan: one height field drawn as flat
 * faces painted by their ground (`terrain/paint.ts`), stood on through the same `LAND` faces as any island (so
 * walking, the camera, building and the scatter all agree), and its trees and outcrops laid by the rules
 * (`terrain/place.ts`).
 */
const generated = (biome: BiomeSpec, palette: string): Plan => {
	const field = () => seaField(biome);
	return {
		palette,
		reach: GEN_REACH,
		blocked: (x, z) => Math.hypot(x, z) < GEN_REACH && field().height(x, z) > -1.2,
		build() {
			const terrain = field();
			const warmth = terrain.spec.warmth;
			// Coarser for the far view, which is only ever seen from a long way off.
			const step = FAR_BUILD ? 3 : 1.25;
			const n = Math.ceil((GEN_REACH * 2) / step);
			const x0 = -(n * step) / 2;
			const heights = new Float32Array((n + 1) * (n + 1));
			for (let k = 0; k <= n; k++) for (let i = 0; i <= n; i++) heights[k * (n + 1) + i] = terrain.height(x0 + i * step, x0 + k * step);
			const tiles = new Map<number, Batch>();
			const tileOf = (x: number, z: number) => {
				const key = (Math.floor(x / GEN_TILE) + 512) * 1024 + Math.floor(z / GEN_TILE) + 512;
				let batch = tiles.get(key);
				if (!batch) tiles.set(key, (batch = new Batch()));
				return batch;
			};
			const at = (i: number, k: number): Xyz => [x0 + i * step, heights[k * (n + 1) + i] as number, x0 + k * step];
			const face = (a: Xyz, b: Xyz, c: Xyz) => {
				const [x, y, z] = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
				const [nx, ny, nz] = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
				const up = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
				const sample = terrain.sample(x, z);
				tileOf(x, z).tri(a, b, c, paint(sample, y, warmth), true);
				LAND.add(a, b, c, genCover(sample, y, up));
			};
			// Only the land and its shallows: the open floor beyond is the seabed's (seabed.ts, told the same field).
			const lowest = FAR_BUILD ? -0.05 : -5;
			for (let k = 0; k < n; k++) {
				for (let i = 0; i < n; i++) {
					const [a, b, c, d] = [at(i, k), at(i + 1, k), at(i, k + 1), at(i + 1, k + 1)];
					if (Math.max(a[1], b[1], c[1], d[1]) < lowest) continue;
					// The diagonal alternates, so the facets do not all lean one way.
					if ((i + k) & 1) {
						face(a, c, b);
						face(b, c, d);
					} else {
						face(a, c, d);
						face(a, d, b);
					}
				}
			}
			// The trees, outcrops, reeds and wrack, laid by rule on each stretch of land.
			if (!FAR_BUILD) {
				const tilesWithLand = new Set<number>();
				for (let k = 0; k <= n; k += 4) {
					for (let i = 0; i <= n; i += 4) {
						if ((heights[k * (n + 1) + i] as number) > -0.3) tilesWithLand.add((Math.floor((x0 + i * step) / GEN_TILE) + 512) * 1024 + Math.floor((x0 + k * step) / GEN_TILE) + 512);
					}
				}
				for (const key of tilesWithLand) {
					const [tx, tz] = [Math.floor(key / 1024) - 512, (key % 1024) - 512];
					for (const p of placeIn(terrain, tx * GEN_TILE, tz * GEN_TILE, GEN_TILE, GEN_KINDS)) {
						const look = GEN_FLORA[p.kind];
						if (!look) continue;
						const y = LAND.at(p.x, p.z) ?? p.y;
						const s = p.scale * look.s;
						tileOf(p.x, p.z).put(flora(look.id, p.seed), p.x, y - look.sink * s, p.z, p.turn, s, s * (0.9 + 0.2 * ((p.seed >>> 3) % 100) / 100), 0.88 + 0.24 * ((p.seed % 97) / 97));
						if (look.solid) SOLID.push([p.x, p.z, look.solid * s]);
					}
				}
			}
			// Sheltered water off each island big enough to shelter a village, on the side that faces the sea's middle.
			const marks: Mark[] = terrain.islands
				.filter((isle) => isle.radius >= 10)
				.map((isle) => {
					const toward = Math.atan2(-isle.z, -isle.x);
					const d = isle.radius * 1.3 + 9;
					return { kind: "village" as const, label: "Sheltered water", x: isle.x + d * Math.cos(toward + 0.5), z: isle.z + d * Math.sin(toward + 0.5), r: 6 };
				});
			return { chunks: [...tiles.values()], marks };
		},
	};
};
const genPlans = new WeakMap<BiomeSpec, Plan>();
/**
 * The plan a sea's land is built by: under `?terrain=gen` each natural sea with land of its own takes it from the
 * generator, one plan for each place the sea lies (a world of one sea has its own land in each); else its bespoke plan.
 */
const planOf = (biome: BiomeSpec): Plan | undefined => {
	const plan = PLANS[biome.id];
	if (!plan || !generatedSea(biome.id)) return plan;
	let made = genPlans.get(biome);
	if (!made) genPlans.set(biome, (made = generated(biome, plan.palette)));
	return made;
};


/** Follows the sea's own surface, so the shallows can be laid on it without a seam. */
const SHALLOWS_VERTEX = `
varying vec3 vWorld;

void main() {
	vec2 p = position.xz + uSeaCentre;
	float h = swell(p, 1.).x * smoothstep(900., 250., length(position.xz));
	vWorld = vec3(p.x, h, p.y);
	gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`;
/**
 * The sea where it lies thin over land: tinted by what is under it, clear at the very edge so the sand shows, and
 * breaking in a line of foam where it meets the shore. `uLand` holds the land's height over a square of the world.
 */
const SHALLOWS = `
uniform sampler2D uLand;
uniform vec4 uLandBox;
uniform vec3 uShoal;
uniform vec3 uBed;
uniform float uClear;
varying vec3 vWorld;

void main() {
	if (uUnder > .5) discard;
	vec2 uv = (vWorld.xz - uLandBox.xy) * uLandBox.z + .5;
	if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) discard;
	float land = texture2D(uLand, uv).r;
	float depth = vWorld.y - land;
	if (land < -1.55 || depth < -.02) discard;
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 V = toEye / dist;
	float lit = mix(sunlit(vWorld, vec3(0., 1., 0.)), 1., uNight);
	vec3 light = uSunCol * max(uSunDir.y, 0.) * .62 * (.4 + .6 * lit) + mix(uHorizon, uZenith, .55) * .62;
	// Thin water shows the sand; deeper, its own colour. The water takes the red out of the light first and then the
	// green, so the sand under it goes from its own colour through a clear green-blue to the shoal's.
	float thin = 1. - smoothstep(0., .55, depth);
	vec2 p = vWorld.xz;
	float under = max(depth, 0.);
	vec3 bed = uBed * .78 * exp(-under * vec3(2.2, .75, .5));
	// Close to, the sand under the water is ribbed by the swell, and the sun comes down on it through the moving
	// surface in a net of bright lines (caustics), sharpest in the thinnest water. Seen from far off it is even.
	float near = (1. - smoothstep(20., 60., dist)) * smoothstep(.02, .12, under) * (1. - smoothstep(.9, 1.5, under));
	if (near > 0.) {
		float ribs = sin(dot(p, vec2(.8, .6)) * 4.2 + vnoise(p * .35) * 4.);
		bed *= 1. + .1 * ribs * near;
		vec2 cq = p * 1.9 + vec2(.6, .4) * under;
		float web = 1. - abs(2. * vnoise(cq + uTime * vec2(.21, .13)) - 1.);
		web = pow(web * (1. - abs(2. * vnoise(cq * 1.6 - uTime * vec2(.16, .23) + 4.1) - 1.)), 4.);
		float day = max(uSunDir.y, 0.) * lit * (1. - uNight) * (1. - .8 * uOvercast);
		bed += uSunCol * vec3(.85, 1., .95) * web * 1.1 * day * near * exp(-under * 1.2);
	}
	vec3 col = mix(uShoal, bed, max(thin * .8, .85 * exp(-under * 1.1))) * light;
	// Looked across, the sea mirrors the sky and hides what is under it; looked down into, it shows.
	float into = .35 + .65 * clamp(V.y * 2.6, 0., 1.);
	float a = uClear * pow(smoothstep(-1.5, -.15, land), 1.5) * into;
	// Surf: a bright line where the water meets the land, lace in the wash behind it, and small waves running in.
	float fine = clamp(1.4 - dist * .012, .25, 1.);
	float lace = 1. - abs(2. * vnoise(p * 5.5 + uTime * vec2(.05, .08)) - 1.);
	lace = mix(.6, lace, fine);
	float edge = 1. - smoothstep(.0, .07, depth);
	float wash = (1. - smoothstep(.04, .4, depth)) * smoothstep(.45, .85, lace);
	float run = smoothstep(.72, 1., sin(depth * 10. + uTime * 1.2 + vnoise(p * .7) * 5.)) * smoothstep(.85, .35, depth) * smoothstep(.12, .3, depth) * lace;
	float foam = clamp(max(edge, max(wash * .85, run * .7)), 0., 1.) * smoothstep(-1.2, -.5, land);
	col = mix(col, (uHorizon * .85 + uSunCol * .16) * (.55 + .45 * lit), foam);
	a = max(a, foam * .92);
	// A flame near by: its colour on the wet sand and the thin water, and a glint where a ripple turns it to the eye.
	if (uLightCount > 0) {
		vec2 tilt = vec2(vnoise(p * 9. + uTime * vec2(.3, .2)), vnoise(p * 9. - uTime * vec2(.2, .35) + 4.)) - .5;
		vec3 N = normalize(vec3(tilt.x * .5, 1., tilt.y * .5));
		vec3 warm = vec3(0.);
		float glint = 0.;
		for (int i = 0; i < 8; i++) {
			if (i >= uLightCount) break;
			vec3 to = uLights[i].xyz - vWorld;
			float d = length(to);
			float reach = uLights[i].w;
			if (d > reach * 4.) continue;
			vec3 L = to / d;
			warm += uLightCols[i] * lampFall(d, reach * 1.2) * (.35 + .65 * max(L.y, 0.));
			float g = pow(max(dot(reflect(-V, N), L), 0.), 50.) * lampFall(d, reach * 4.);
			warm += uLightCols[i] * g * 1.3;
			glint += g;
		}
		col += warm * uLampShow * (mix(uShoal, uBed, thin * .8) + foam * .3 + .03);
		a = max(a, min(glint * uLampShow, 1.) * .8);
	}
	gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), a);
}`;
/** How many points across the square of land heights, and how low a height it holds. */
const MAP = 640;
const UNDER = -4;

/** A patch of seagrass a unit across: blades of a unit, dark at the root and paler at the tip, leaning a little out. */
const grassPatch = (tint: Rgb) => {
	const blades: THREE.BufferGeometry[] = [];
	for (let n = 0; n < 26; n++) {
		const [a, r] = [n * 2.4 + hash2(n, 1) * 0.6, 0.5 * Math.sqrt(hash2(n, 2))];
		const tall = 0.55 + 0.45 * hash2(n, 3);
		// A ribbon, not a spike: as wide at the tip as most of its length, bent by the sway in three joints.
		const blade = tinted(new THREE.CylinderGeometry(0.022, 0.03, 1, 3, 3, true).scale(1, 1, 0.28).translate(0, 0.5, 0), (_x, y) => mix(mix(tint, [0.02, 0.06, 0.04], 0.4), mix(tint, [0.62, 0.66, 0.3], 0.25), y));
		blades.push(blade.scale(1, tall, 1).rotateZ((hash2(n, 4) - 0.5) * 0.5).rotateY(a).translate(r * Math.cos(a), 0, r * Math.sin(a)));
	}
	return mergeAll(blades);
};
/** Young fish that live in the meadows: a ring of them a unit across, each nosed the way the ring turns (see `SCHOOL`). */
const meadowSchool = () => {
	const fish: THREE.BufferGeometry[] = [];
	const tints: Rgb[] = [
		[0.78, 0.8, 0.7],
		[0.9, 0.76, 0.36],
		[0.55, 0.66, 0.7],
	];
	for (let k = 0; k < 8; k++) {
		const a = (k / 8) * TAU + hash2(k, 7) * 0.5;
		const r = 0.7 + 0.3 * hash2(k, 8);
		const tint = tints[k % tints.length] as Rgb;
		// Nose to +x, then turned so it points along the ring's way round: the ring turns as three.js turns a thing by a growing angle about y.
		const parts = [painted(blob(0.07, 0, 0, 0, [1.6, 0.7, 0.45], 6, 4), tint), painted(cone(0.05, 0.08, 0, 0, 0, 3).scale(1, 1, 0.3).rotateZ(Math.PI / 2).translate(-0.13, 0, 0), tint)];
		for (const g of parts) fish.push(g.rotateY(Math.PI / 2 - a).translate(r * Math.cos(a), (hash2(k, 9) - 0.5) * 0.3, r * Math.sin(a)));
	}
	return mergeAll(fish);
};
const mergeAll = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
/** A school swimming round its own middle, and bobbing: the ring turns about y by a growing angle, as `meadowSchool` expects. */
const SCHOOL = `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	mat4 m = modelMatrix * instanceMatrix;
	vec3 foot = m[3].xyz;
	float t = uTime * (.3 + .25 * fract(foot.x * 1.7 + foot.z * .31));
	float c = cos(t);
	float s = sin(t);
	vec3 p = vec3(position.x * c + position.z * s, position.y + .2 * sin(uTime * 1.3 + foot.z * 2.), -position.x * s + position.z * c);
	vec3 n = vec3(normal.x * c + normal.z * s, normal.y, -normal.x * s + normal.z * c);
	vec4 w = m * vec4(p, 1.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * n);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;
/**
 * Mist lying on the water: each lump drawn soft, thinning to nothing at its edges as it is seen and as the eye comes
 * into it, thickest while the sun is low (morning, evening) and all but gone at midday. Never seen from under the water.
 */
const MIST_VERTEX = `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vDense;

void main() {
	vec4 w = modelMatrix * vec4(position, 1.);
	// It drifts a little, and breathes.
	w.x += sin(uTime * .05 + w.z * .03) * .8;
	w.y *= 1. + .08 * sin(uTime * .11 + w.x * .05);
	vWorld = w.xyz;
	vNormal = normalize(mat3(modelMatrix) * normal);
	vDense = aTint.r;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;
const MIST = `
varying vec3 vWorld;
varying vec3 vNormal;
varying float vDense;

void main() {
	if (uUnder > .5) discard;
	vec3 N = normalize(vNormal);
	vec3 toEye = cameraPosition - vWorld;
	float far = length(toEye);
	float rim = pow(abs(dot(N, toEye / far)), 1.2);
	float low = 1. - smoothstep(.15, .6, uSunDir.y);
	float a = vDense * rim * (.16 + .66 * low) * (1. - .7 * uNight) * smoothstep(2., 10., far);
	vec3 lit = mix(uHorizon, vec3(1.), .4) * (.62 + .38 * max(uSunDir.y, 0.)) + uSunCol * .22 * max(dot(N, uSunDir), 0.);
	gl_FragColor = vec4(grade(haze(lit * .85 * (1. - .6 * uNight), cameraPosition, vWorld)), a);
}`;
/** Birds going round their rings (karst.ts `flocks`): every corner turned about its ring's middle by the clock, the wings beating. */
const FLOCK = `
attribute vec3 aTint;
attribute vec4 aRing;
attribute float aWing;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	float a = uTime * aRing.z;
	float c = cos(a);
	float s = sin(a);
	vec3 p = position;
	vec2 rel = p.xz - aRing.xy;
	p.xz = aRing.xy + vec2(rel.x * c - rel.y * s, rel.x * s + rel.y * c);
	p.y += aWing * .035 * sin(uTime * (abs(aRing.z) > .4 ? 15. : 4.) + aRing.w * 7.) + .3 * sin(uTime * .4 + aRing.w * 3.);
	vec3 n = vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c);
	vec4 w = modelMatrix * vec4(p, 1.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(modelMatrix) * n);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;
/** How many seagrass patches and meadow schools can stand round the eye at once, and how far out they are grown. */
const [GRASS_ROOM, SCHOOL_ROOM, GRASS_NEAR] = [6000, 36, 11];

/** How far beyond a sea's land its land is built as it is neared, and how far behind it is let go. */
const BUILD_AT = 230;
const DROP_AT = 380;

/** Whether land (or water too near it for a pontoon) lies at a point of the atlas: every sea's, worked out without building any. */
export const landAt = (x: number, z: number) => {
	for (const biome of BIOMES) {
		const plan = planOf(biome);
		if (!plan) continue;
		const [lx, lz] = [x - biome.x, z - biome.z];
		if (Math.hypot(lx, lz) < plan.reach + 20 && plan.blocked(lx, lz)) return true;
	}
	return false;
};
/** How far a sea's land reaches from its middle; 0 for open water. */
export const landReach = (id: string) => (PLANS[id] ? (planOf(biomeOf(id))?.reach ?? 0) : 0);
/**
 * A sea's land as it would be built, for the far view (farland.ts): every face of what stands on it above the water,
 * in the sea's own metres, with its paint. Built as `raiseRegion` builds it, on a level seabed (only what is under the
 * water would differ), drawing nothing and leaving whatever land is standing as it was.
 */
export const farFaces = (id: string): Faces3[] => {
	const plan = PLANS[id] ? planOf(biomeOf(id)) : undefined;
	if (!plan) return [];
	const kept = { LAND, ROOF, SOLID, EDGE, FLOES, MEADOW, SIGNS, DECKS };
	LAND = new Faces();
	LAND.deep = new Faces(-Infinity);
	ROOF = new Faces();
	[SOLID, EDGE, FLOES, MEADOW, SIGNS, DECKS] = [[], [], [], [], [], []];
	FAR_BUILD = true;
	try {
		const made = plan.build(PALETTES[plan.palette] as Climate, () => -20);
		return made.chunks
			.filter((batch) => batch.triangles && !made.under?.includes(batch))
			.map((batch) => {
				const g = batch.geometry();
				return { position: g.getAttribute("position").array as Float32Array, tint: g.getAttribute("aTint").array as Float32Array };
			});
	} finally {
		FAR_BUILD = false;
		({ LAND, ROOF, SOLID, EDGE, FLOES, MEADOW, SIGNS, DECKS } = kept);
	}
};
/**
 * Where on the atlas a world's own middle should lie so that none of `towns` (each [x, z, radius] in the world's metres)
 * is on a sea's land: the sea's middle if that is clear, else the nearest water to it that is.
 */
export const clearOrigin = (biome: BiomeSpec, towns: readonly (readonly [number, number, number])[]): [number, number] => {
	const clear = (ox: number, oz: number) => towns.every(([x, z, r]) => [0, 1, 2, 3, 4, 5, 6, 7, 8].every((k) => !landAt(ox + x + (k ? r * Math.cos(k * 0.785) : 0), oz + z + (k ? r * Math.sin(k * 0.785) : 0))));
	for (let ring = 0; ring < 40; ring++) {
		for (let k = 0; k < Math.max(1, ring * 6); k++) {
			const a = (k / Math.max(1, ring * 6)) * TAU;
			const [ox, oz] = [biome.x + ring * 12 * Math.cos(a), biome.z + ring * 12 * Math.sin(a)];
			if (clear(ox, oz)) return [Math.round(ox), Math.round(oz)];
		}
	}
	return [biome.x, biome.z];
};

/** One sea's land as it stands in the scene: its meshes, what of it can be walked on and what is in the way. */
interface Region {
	biome: BiomeSpec;
	plan: Plan;
	clim: Climate;
	meshes: THREE.Mesh[];
	/** Those of its meshes that lie wholly under the water. */
	under: THREE.Mesh[];
	floes: THREE.InstancedMesh | null;
	land: Faces;
	/** The undersides of rock over open water. */
	roof: Faces;
	filed: Map<number, [number, number, number][]>;
	edges: [number, number][];
	meadow: [number, number, number, number][];
	marks: Mark[];
	tally: { triangles: number; calls: number; chunks: number[]; edges: number; solids: number; faces: number; ms: number; flora: Record<string, number>; signs: [string, number, number][] };
}

/**
 * A face of the land drawn again dug: cut into small faces (about half a metre across), each corner let down by what
 * is dug under it (`dug`, zero or below). Where it is steep, a pit's side, it is cut again into level bands (dig.ts
 * `sliceFace`), and each corner is painted for how far under the land as it was it lies: the ground's own paint at
 * the lip, then the clay, the stone, the ore-bearing rock and the bedrock (dig.ts `layerTint`, bedrock as deep as
 * `bed` says, by default its usual depth). Where nothing is dug the corners lie on the face as it was, so its edges
 * meet the faces round it. `tri` and `tint` are its three corners (x, y, z) and their paints; what it makes is pushed
 * onto `out`, faces wound to the sky.
 */
export const dugFace = (tri: ArrayLike<number>, tint: ArrayLike<number>, dug: (x: number, z: number) => number, out: { position: number[]; normal: number[]; tint: number[] }, bed: (x: number, z: number) => number = bedrockAt) => {
	type P = [number, number, number];
	const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from({ length: 9 }, (_, n) => tri[n] ?? 0) as [number, number, number, number, number, number, number, number, number];
	// The face as it was, by where a point lies across it: its height, and its paint there.
	const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
	const across = (x: number, z: number) => {
		const u = area ? ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area : 0;
		const v = area ? ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area : 0;
		return [1 - u - v, u, v] as const;
	};
	const paintAt = (x: number, z: number, y: number): P => {
		const [w, u, v] = across(x, z);
		const was = ay * w + by * u + cy * v;
		const top = [0, 1, 2].map((k) => (tint[k] ?? 0) * w + (tint[3 + k] ?? 0) * u + (tint[6 + k] ?? 0) * v) as unknown as P;
		return layerTint(was - y, bed(x, z), top);
	};
	const corner = (u: number, v: number): P => {
		const w = 1 - u - v;
		const [x, z] = [ax * w + bx * u + cx * v, az * w + bz * u + cz * v];
		return [x, ay * w + by * u + cy * v + Math.min(0, dug(x, z)), z];
	};
	const edge = Math.max(Math.hypot(ax - bx, az - bz), Math.hypot(ax - cx, az - cz), Math.hypot(bx - cx, bz - cz));
	const k = Math.max(1, Math.min(40, Math.ceil(edge / 0.04)));
	const grid: P[][] = [];
	for (let i = 0; i <= k; i++) {
		const row: P[] = [];
		for (let j = 0; j <= k - i; j++) row.push(corner(i / k, j / k));
		grid.push(row);
	}
	const piece = (p: P, q: P, r: P, flip: boolean) => {
		let [nx, ny, nz] = [(q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])];
		const length = Math.hypot(nx, ny, nz);
		if (length < 1e-12) return;
		[nx, ny, nz] = flip ? [-nx / length, -ny / length, -nz / length] : [nx / length, ny / length, nz / length];
		for (const c of flip ? [p, r, q] : [p, q, r]) {
			out.position.push(c[0], c[1], c[2]);
			out.normal.push(nx, ny, nz);
			out.tint.push(...paintAt(c[0], c[2], c[1]));
		}
	};
	const face = (a: P, b: P, c: P) => {
		// Wound to the sky by how it lies across the ground (its side of a pit too, though that is all but upright).
		const flip = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0;
		sliceFace(a, b, c, BAND, (p, q, r) => piece(p, q, r, flip));
	};
	for (let i = 0; i < k; i++)
		for (let j = 0; j < k - i; j++) {
			const [a, b, c] = [grid[i]?.[j], grid[i + 1]?.[j], grid[i]?.[j + 1]];
			if (a && b && c) face(a, b, c);
			const d = grid[i + 1]?.[j + 1];
			if (b && c && d && j < k - i - 1) face(b, d, c);
		}
};

export const createScenery = (scene: TessellateScene, { lite = false }: { lite?: boolean } = {}) => {
	// Caves (caveview.ts) hook: the land's faces are cut away where a tunnel opens, so it can be seen into.
	const material = cutCaveMouths(scene.shader(STILL, GROUND_FRAGMENT));
	// Grass, ferns, shrubs, stones and driftwood laid thick round the eye on the land of the sea in view.
	const scatter = createScatter(scene, lite);
	// Each sea's land by the sea itself: a world of one sea has the same sea in many places, each its own land.
	const regions = new Map<BiomeSpec, Region>();
	let floeLook: THREE.Material | null = null;
	let rockLook: THREE.ShaderMaterial | null = null;
	let mistLook: THREE.ShaderMaterial | null = null;
	let flockLook: THREE.ShaderMaterial | null = null;
	// Seagrass and the fish in it: grown round the eye when it is near or under the water, from the meadows of the sea the eye is in.
	let meadows: { of: Region; grass: THREE.InstancedMesh; school: THREE.InstancedMesh; unwatch: () => void; laid: [number, number]; top: number } | null = null;
	let shallows: THREE.Mesh | null = null;
	let heights: THREE.DataTexture | null = null;
	/** Where the world's own middle lies on the atlas, how far the town has drifted, and the sea whose shallows are laid. */
	let origin: readonly [number, number] = [0, 0];
	let slid: readonly [number, number] = [0, 0];
	let focus: Region | null = null;
	/** Whether what lies wholly under the water is drawn: not for an eye above a sea it cannot see into. */
	let seen = true;
	// The middle of the square of heights, in the world as it lies before any drift.
	let boxAt: readonly [number, number] = [0, 0];
	/** A point of the world in a sea's own metres, and back. */
	const local = (region: Region, x: number, z: number) => [x + origin[0] - region.biome.x, z + origin[1] - region.biome.z] as const;
	const world = (region: Region, x: number, z: number) => [x + region.biome.x - origin[0], z + region.biome.z - origin[1]] as const;
	/** The sea whose land a point of the world could be on. */
	const regionAt = (x: number, z: number) => {
		for (const region of regions.values()) if (Math.hypot(x + origin[0] - region.biome.x, z + origin[1] - region.biome.z) < region.plan.reach + 24) return region;
		return null;
	};
	const look = { uLand: { value: null as THREE.Texture | null }, uLandBox: { value: new THREE.Vector4(0, 0, 0, 0) }, uShoal: { value: new THREE.Vector3() }, uBed: { value: new THREE.Vector3() }, uClear: { value: 0.5 } };
	/** The sea's own mesh, found beside ours in the scene: the shallows are drawn over its very faces. */
	const seaOf = (beside: THREE.Object3D) => beside.parent?.children.find((child): child is THREE.Mesh => child !== shallows && ((child as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.vertexShader?.includes("smoothstep(900., 250., length(position.xz))") === true) ?? null;
	const place = (region: Region) => {
		const [x, z] = world(region, 0, 0);
		for (const mesh of region.meshes) mesh.position.set(x - slid[0], 0, z - slid[1]);
		region.floes?.position.set(x - slid[0], 0, z - slid[1]);
		if (meadows?.of === region) for (const mesh of [meadows.grass, meadows.school]) mesh.position.set(x - slid[0], 0, z - slid[1]);
		if (focus === region) scatter.place([x - slid[0], z - slid[1]]);
	};
	// ── The land dug (dig.ts): the field of what has been dug out, in the world, read by every question of the ground ──
	let digged: DigField | null = null;
	/** Caves hook: whether a point of the world lies in a cave's mouth, where the ground's faces are cut away (caveview.ts). */
	let opened: ((x: number, z: number) => boolean) | null = null;
	/** How far below its own height the land is dug at a point of a sea's own metres. */
	const dugAt = (region: Region, lx: number, lz: number) => (digged?.size ? digged.at(...world(region, lx, lz)) : 0);
	/** The faces of the land cut out of its meshes where it is dug, by mesh, and drawn again dug in a mesh of their own. */
	const cuts = new Map<THREE.Mesh, { tris: number[]; tints: number[]; at: number[]; patch: THREE.Mesh | null; region: Region }>();
	/** Whether any of a mesh's cut faces lies in a box of a sea's own metres. */
	const cutIn = (tris: readonly number[], x0: number, z0: number, x1: number, z1: number) => {
		for (let o = 0; o + 8 < tris.length; o += 9) {
			const [ax, az, bx, bz, cx, cz] = [tris[o]!, tris[o + 2]!, tris[o + 3]!, tris[o + 5]!, tris[o + 6]!, tris[o + 8]!];
			if (Math.max(ax, bx, cx) >= x0 && Math.min(ax, bx, cx) <= x1 && Math.max(az, bz, cz) >= z0 && Math.min(az, bz, cz) <= z1) return true;
		}
		return false;
	};
	/**
	 * Undoes every cut: each cut face put back where it was in its mesh, and the dug patches taken away. For when the
	 * field of what is dug goes (a game ends) or another takes its place: the land is as it was built.
	 */
	const undig = () => {
		for (const [mesh, cut] of cuts) {
			const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
			if (pos) {
				const p = pos.array as Float32Array;
				cut.at.forEach((v, k) => {
					for (let j = 0; j < 9; j++) p[v * 3 + j] = cut.tris[k * 9 + j]!;
				});
				pos.needsUpdate = true;
			}
			if (cut.patch) {
				scene.drop(cut.patch);
				cut.patch.geometry.dispose();
				const n = cut.region.meshes.indexOf(cut.patch);
				if (n >= 0) cut.region.meshes.splice(n, 1);
			}
		}
		cuts.clear();
	};
	/** Draws the dug faces of one mesh again: each cut face in many small ones, let down by what is dug under them. */
	const repatch = (source: THREE.Mesh) => {
		const cut = cuts.get(source);
		if (!cut) return;
		const { tris, tints, region } = cut;
		const position: number[] = [];
		const normal: number[] = [];
		const tint: number[] = [];
		for (let t = 0; t < tris.length / 9; t++) dugFace(tris.slice(t * 9, t * 9 + 9), tints.slice(t * 9, t * 9 + 9), (x, z) => dugAt(region, x, z), { position, normal, tint }, (x, z) => bedrockAt(...world(region, x, z)));
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
		g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
		g.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
		g.computeBoundingSphere();
		if (cut.patch) {
			cut.patch.geometry.dispose();
			cut.patch.geometry = g;
		} else {
			cut.patch = scene.adopt(new THREE.Mesh(g, source.material));
			cut.patch.name = `${source.name}:dug`;
			cut.patch.userData.dug = true;
			cut.patch.frustumCulled = true;
			cut.patch.position.copy(source.position);
			region.meshes.push(cut.patch);
		}
	};
	/**
	 * Cuts the land's faces in a box of a sea's own metres out of its meshes (each made a point, so it is not drawn) and
	 * draws them again dug, in a mesh of their own: only the land itself, not what grows or is built on it.
	 */
	const cutLand = (region: Region, x0: number, z0: number, x1: number, z1: number) => {
		for (const mesh of region.meshes) {
			if (mesh.userData.dug || !mesh.name.startsWith("land:")) continue;
			const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
			const norm = mesh.geometry.getAttribute("normal") as THREE.BufferAttribute | undefined;
			const paint = mesh.geometry.getAttribute("aTint") as THREE.BufferAttribute | undefined;
			if (!pos || !norm || !paint || mesh.geometry.index) continue;
			const p = pos.array as Float32Array;
			let cut = cuts.get(mesh);
			let changed = false;
			for (let v = 0; v + 2 < pos.count; v += 3) {
				const o = v * 3;
				const [ax, ay, az, bx, by, bz, cx, cy, cz] = [p[o]!, p[o + 1]!, p[o + 2]!, p[o + 3]!, p[o + 4]!, p[o + 5]!, p[o + 6]!, p[o + 7]!, p[o + 8]!];
				if (Math.max(ax, bx, cx) < x0 || Math.min(ax, bx, cx) > x1 || Math.max(az, bz, cz) < z0 || Math.min(az, bz, cz) > z1) continue;
				// Already cut (a point), a wall or a face of something standing on the land: left as it is.
				if (ax === bx && bx === cx && az === bz && bz === cz) continue;
				if (norm.getY(v) < 0.2) continue;
				const [mx, my, mz] = [(ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3];
				const top = region.land.at(mx, mz, true) ?? region.land.deep?.at(mx, mz) ?? null;
				if (top === null || Math.abs(top - my) > 0.02) continue;
				cut ??= { tris: [], tints: [], at: [], patch: null, region };
				cuts.set(mesh, cut);
				cut.tris.push(ax, ay, az, bx, by, bz, cx, cy, cz);
				cut.at.push(v);
				for (let k = 0; k < 3; k++) cut.tints.push(paint.getX(v + k), paint.getY(v + k), paint.getZ(v + k));
				for (let k = 3; k < 9; k++) p[o + k] = p[o + (k % 3)]!;
				changed = true;
			}
			if (changed) pos.needsUpdate = true;
			// Drawn dug again only where this stroke reaches: a mesh cut long ago and elsewhere is left as it is.
			if (cut && (changed || cutIn(cut.tris, x0, z0, x1, z1))) repatch(mesh);
		}
	};
	/** The land dug again in a box of the world: its faces there cut and drawn dug, and what grows there laid again. */
	const dugLand = (x0: number, z0: number, x1: number, z1: number) => {
		for (const region of regions.values()) {
			const [lx0, lz0] = local(region, x0, z0);
			const [lx1, lz1] = local(region, x1, z1);
			if (Math.hypot((lx0 + lx1) / 2, (lz0 + lz1) / 2) > region.plan.reach + 30) continue;
			cutLand(region, lx0, lz0, lx1, lz1);
			// Only what grows in the box is laid again: the rest of the scatter stays as it is, so nothing round it flickers.
			if (focus === region) scatter.redo(Math.min(lx0, lx1), Math.min(lz0, lz1), Math.max(lx0, lx1), Math.max(lz0, lz1));
		}
	};
	/** A sea's land just built cut and drawn dug wherever the field has anything dug on it. */
	const redigRegion = (region: Region) => {
		if (!digged?.size) return;
		const span = DIG.chunk * DIG.cell;
		for (const [cx, cz] of digged.keys()) {
			const [lx, lz] = local(region, cx * span, cz * span);
			if (Math.hypot(lx, lz) > region.plan.reach + 30) continue;
			cutLand(region, lx - 0.1, lz - 0.1, lx + span + 0.1, lz + span + 0.1);
		}
	};
	/** What a sea's land offers the scatter: its ground, by the rules it was painted by, and its colours. */
	const scattered = (region: Region): ScatterSource => {
		const { clim, land, filed } = region;
		const palette: Palette = {
			// Deeper and greener than the ground it stands on, so it reads against it.
			grass: shade(mix(clim.grass[2], clim.scrub, 0.5), 0.92),
			fern: shade(mix(clim.scrub, clim.floor, 0.35), 1.35),
			pebbles: shade(clim.boulder, 1.05),
			shrub: shade(mix(clim.scrub, clim.floor, 0.2), 1.1),
			boulder: clim.boulder,
			driftwood: [1, 1, 1],
		};
		return {
			id: region.biome.id,
			seed: seedOfWord(region.biome.id),
			palette,
			// Generated land is planted by the rules (`terrain/place.ts`).
			...(generatedSea(region.biome.id) ? { terrain: seaField(region.biome) } : {}),
			ground: {
				height: (x, z) => {
					if (opened?.(...world(region, x, z))) return null; // nothing grows on ground cut away at a cave's mouth
					const top = land.at(x, z, true);
					return top === null ? null : top + dugAt(region, x, z);
				},
				cover: (x, z) => land.coverAt(x, z),
				// Nothing grows in ground fresh dug.
				blocked: (x, z, room) => dugAt(region, x, z) < -0.004 || (filed.get((Math.floor(x / 4) + 2048) * 4096 + Math.floor(z / 4) + 2048)?.some(([dx, dz, r]) => Math.hypot(x - dx, z - dz) < r + room) ?? false),
			},
		};
	};
	/** Lays the shallows over a sea's land: its height over a square of the world, for the sea to read. */
	const lay = (region: Region) => {
		const beside = region.meshes[0];
		if (!beside) return;
		let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
		for (const mesh of region.meshes) {
			const sphere = mesh.geometry.boundingSphere;
			if (!sphere) continue;
			[x0, x1, z0, z1] = [Math.min(x0, sphere.center.x - sphere.radius), Math.max(x1, sphere.center.x + sphere.radius), Math.min(z0, sphere.center.z - sphere.radius), Math.max(z1, sphere.center.z + sphere.radius)];
		}
		// No further out than the land is said to reach: a plume or a spire does not widen it.
		const reach = region.plan.reach + 10;
		[x0, x1, z0, z1] = [Math.max(x0, -reach), Math.min(x1, reach), Math.max(z0, -reach), Math.min(z1, reach)];
		const size = Math.max(x1 - x0, z1 - z0) + 2;
		const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
		const data = new Uint16Array(MAP * MAP);
		const none = THREE.DataUtils.toHalfFloat(UNDER);
		for (let j = 0; j < MAP; j++) {
			for (let i = 0; i < MAP; i++) {
				const h = region.land.at(cx + ((i + 0.5) / MAP - 0.5) * size, cz + ((j + 0.5) / MAP - 0.5) * size, true);
				data[j * MAP + i] = h === null ? none : THREE.DataUtils.toHalfFloat(clamp(h, UNDER, 4));
			}
		}
		heights?.dispose();
		heights = new THREE.DataTexture(data, MAP, MAP, THREE.RedFormat, THREE.HalfFloatType);
		heights.magFilter = heights.minFilter = THREE.LinearFilter;
		heights.needsUpdate = true;
		look.uLand.value = heights;
		boxAt = world(region, cx, cz);
		look.uLandBox.value.set(boxAt[0] - slid[0], boxAt[1] - slid[1], 1 / size, 0);
		look.uShoal.value.set(...region.clim.shallows);
		look.uBed.value.set(...region.clim.bed);
		look.uClear.value = region.clim.clear;
		if (!shallows) {
			const sea = seaOf(beside);
			if (!sea) return;
			const made = scene.shader(SHALLOWS_VERTEX, SHALLOWS);
			// Not a thing that casts a shadow, and drawn over the sea rather than into it.
			delete made.userData.depth;
			made.uniforms = { ...made.uniforms, ...look };
			Object.assign(made, { transparent: true, depthWrite: false, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
			shallows = scene.adopt(new THREE.Mesh(sea.geometry, made));
			shallows.renderOrder = 6;
		}
		shallows.visible = true;
	};
	/** Stands seagrass, and the fish that shelter in it, round a point in the sea's own metres. */
	const growMeadow = (grown: NonNullable<typeof meadows>, cx: number, cz: number) => {
		grown.laid = [cx, cz];
		const [placing, turn, up, at, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3()];
		let [blades, fish] = [0, 0];
		for (const [mx, mz, my, thick] of grown.of.meadow) {
			const far = Math.hypot(mx - cx, mz - cz);
			if (far > GRASS_NEAR) continue;
			// Grown up out of the sand as it is neared, so none pops into being.
			const rise = smoothstep(GRASS_NEAR, GRASS_NEAR - 3, far);
			const patches = Math.round(4 + 8 * thick);
			for (let k = 0; k < patches && blades < GRASS_ROOM; k++) {
				const [x, z] = [mx + (hash2(mx * 3 + k, mz) - 0.5) * 0.9, mz + (hash2(mz * 3 - k, mx) - 0.5) * 0.9];
				const w = 0.26 + 0.14 * hash2(x, z);
				const h = (0.05 + 0.07 * thick * hash2(z, x)) * rise;
				grown.grass.setMatrixAt(blades++, placing.compose(at.set(x, my - 0.01, z), turn.setFromAxisAngle(up, hash2(x + 1, z) * TAU), size.set(w, h, w)));
			}
			if (thick > 0.6 && fish < SCHOOL_ROOM && hash2(mx * 0.7, mz * 1.3) < 0.18) {
				const r = 0.2 + 0.15 * hash2(mz, mx * 2);
				grown.school.setMatrixAt(fish++, placing.compose(at.set(mx, my + 0.1 + 0.06 * hash2(mx, 5), mz), turn.identity(), size.set(r, r, r)));
			}
		}
		grown.grass.count = blades;
		grown.school.count = fish;
		// Only the blades and the fish there are go to the GPU, not the room for six thousand.
		for (const [mesh, count] of [
			[grown.grass, blades],
			[grown.school, fish],
		] as const) {
			if (!count) continue;
			mesh.instanceMatrix.clearUpdateRanges();
			mesh.instanceMatrix.addUpdateRange(0, count * 16);
			mesh.instanceMatrix.needsUpdate = true;
		}
	};
	const unsow = () => {
		if (!meadows) return;
		meadows.unwatch();
		for (const mesh of [meadows.grass, meadows.school]) {
			scene.drop(mesh);
			mesh.geometry.dispose();
		}
		meadows = null;
	};
	/** Seagrass for the sea whose shallows are laid. */
	const sow = (region: Region) => {
		unsow();
		if (!region.meadow.length) return;
		const grass = scene.adopt(new THREE.InstancedMesh(grassPatch(region.clim.seagrass), scene.shader(rooted(), FRAGMENT, swaying(0.3)), GRASS_ROOM));
		const school = scene.adopt(new THREE.InstancedMesh(meadowSchool(), scene.shader(SCHOOL, FRAGMENT), SCHOOL_ROOM));
		for (const mesh of [grass, school]) mesh.count = 0;
		grass.geometry.computeBoundingBox();
		// The top of the tallest blade that could be grown anywhere in the meadows, and of the fish over them.
		const top = Math.max(...region.meadow.map(([, , my]) => my)) + Math.max(0.12 * (grass.geometry.boundingBox?.max.y ?? 1), 0.6);
		for (const mesh of [grass, school]) scene.sink(mesh, top);
		const grown = {
			of: region,
			grass,
			school,
			laid: [1e9, 1e9] as [number, number],
			top,
			// The meadow is there for an eye near or under the water, and grown round it as it moves.
			unwatch: scene.watch((eye) => {
				const near = eye.y < 2.5;
				grass.visible = school.visible = near;
				// From above an open sea the meadow under it does not show, and is not grown: not until the eye is at the water.
				if (!near || scene.hides(top)) return;
				const [lx, lz] = local(region, eye.x + slid[0], eye.z + slid[1]);
				if (Math.hypot(lx - grown.laid[0], lz - grown.laid[1]) > 1.8) growMeadow(grown, lx, lz);
			}),
		};
		meadows = grown;
		place(region);
	};
	const drop = (region: Region) => {
		for (const [mesh, cut] of cuts) if (cut.region === region) cuts.delete(mesh);
		for (const mesh of region.meshes) {
			scene.drop(mesh);
			mesh.geometry.dispose();
		}
		if (region.floes) {
			scene.drop(region.floes);
			region.floes.geometry.dispose();
			region.floes.dispose();
		}
		if (meadows?.of === region) unsow();
		if (focus === region) {
			focus = null;
			if (shallows) shallows.visible = false;
			scatter.show(null);
		}
		regions.delete(region.biome);
	};
	/** Builds a sea's land and stands it in the scene. */
	const raiseRegion = (biome: BiomeSpec): Region | null => {
		const plan = planOf(biome);
		if (!plan) return null;
		const began = performance.now();
		const clim = PALETTES[plan.palette] as Climate;
		LAND = new Faces();
		LAND.deep = new Faces(-Infinity);
		ROOF = new Faces();
		[SOLID, EDGE, FLOES, MEADOW, SIGNS, DECKS] = [[], [], [], [], [], []];
		floraUsed();
		const made = plan.build(clim, (x, z) => floorAt(x + biome.x - origin[0], z + biome.z - origin[1]));
		for (const face of DECKS) LAND.deck(...face);
		const filed = new Map<number, [number, number, number][]>();
		for (const disc of SOLID) {
			for (let x = Math.floor((disc[0] - disc[2]) / 4); x <= Math.floor((disc[0] + disc[2]) / 4); x++) {
				for (let z = Math.floor((disc[1] - disc[2]) / 4); z <= Math.floor((disc[1] + disc[2]) / 4); z++) {
					const k = (x + 2048) * 4096 + z + 2048;
					const list = filed.get(k);
					if (list) list.push(disc);
					else filed.set(k, [disc]);
				}
			}
		}
		const region: Region = {
			biome,
			plan,
			clim,
			meshes: [],
			under: [],
			floes: null,
			land: LAND,
			roof: ROOF,
			filed,
			// A tree line is only somewhere to stand: dry, and clear of whatever is solid.
			edges: EDGE.filter(([x, z]) => (LAND.at(x, z) ?? -1) > 0.1 && !blockedBy(x, z, 0.75)),
			meadow: MEADOW,
			marks: made.marks,
			tally: { triangles: 0, calls: 0, chunks: [], edges: 0, solids: SOLID.length, faces: LAND.size, ms: 0, flora: floraUsed(), signs: SIGNS },
		};
		region.tally.edges = region.edges.length;
		for (const batch of made.chunks) {
			if (!batch.triangles) continue;
			const rocky = made.rock?.includes(batch) ?? false;
			if (rocky) rockLook ??= cutCaveMouths(scene.shader(KARST_VERTEX, KARST_FRAGMENT)); // Caves (caveview.ts): mouths cut from the rock, shadow too.
			const mesh = scene.adopt(new THREE.Mesh(batch.geometry(), rocky && rockLook ? rockLook : material));
			// Each stays where it is put, so one out of sight need not be drawn.
			mesh.frustumCulled = true;
			mesh.name = `land:${biome.id}`;
			region.meshes.push(mesh);
			if (made.under?.includes(batch)) {
				region.under.push(mesh);
				mesh.visible = seen;
			}
			region.tally.chunks.push(batch.triangles);
			region.tally.triangles += batch.triangles;
		}
		if (made.mist) {
			if (!mistLook) {
				mistLook = scene.shader(MIST_VERTEX, MIST);
				// Not a thing that casts a shadow, and seen through.
				delete mistLook.userData.depth;
				Object.assign(mistLook, { transparent: true, depthWrite: false });
			}
			const mist = scene.adopt(new THREE.Mesh(made.mist, mistLook));
			mist.name = `mist:${biome.id}`;
			mist.frustumCulled = true;
			mist.renderOrder = 7;
			region.meshes.push(mist);
			region.tally.triangles += made.mist.getAttribute("position").count / 3;
		}
		if (made.flock) {
			if (!flockLook) {
				flockLook = scene.shader(FLOCK, FRAGMENT);
				delete flockLook.userData.depth;
			}
			const birds = scene.adopt(new THREE.Mesh(made.flock, flockLook));
			birds.name = `flock:${biome.id}`;
			region.meshes.push(birds);
			region.tally.triangles += made.flock.getAttribute("position").count / 3;
		}
		region.tally.calls = region.meshes.length;
		if (FLOES.length) {
			// A floe lies on the water as the water lies under it: tilted all the way with the swell, not half of it.
			floeLook ??= scene.shader(vertexMany(1, 1), FRAGMENT);
			const ice = scene.adopt(new THREE.InstancedMesh(floe(), floeLook, FLOES.length));
			ice.name = "floe";
			ice.frustumCulled = false;
			const [placing, turn, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];
			FLOES.forEach(([x, z, s, a], n) => ice.setMatrixAt(n, placing.compose(new THREE.Vector3(x, 0, z), turn.setFromAxisAngle(up, a), new THREE.Vector3(s, 1, s))));
			region.floes = ice;
			region.tally.calls++;
			region.tally.triangles += FLOES.length * 28;
		}
		[SOLID, EDGE, FLOES, MEADOW, SIGNS, DECKS] = [[], [], [], [], [], []];
		ROOF = new Faces();
		regions.set(biome, region);
		redigRegion(region);
		place(region);
		region.tally.ms = Math.round(performance.now() - began);
		return region;
	};
	/** Lays the shallows and sows the seagrass of the built sea nearest a point of the world, if it is not the one they are laid for. */
	const attend = (x: number, z: number) => {
		let [best, least] = [null as Region | null, Infinity];
		for (const region of regions.values()) {
			const d = Math.hypot(...local(region, x, z)) - region.plan.reach;
			if (d < least && region.meshes.length) [best, least] = [region, d];
		}
		if (!best || best === focus) return;
		focus = best;
		lay(best);
		sow(best);
		scatter.show(scattered(best));
		place(best);
	};
	// Under `?terrain=gen` the seabed of each generated sea lies as its terrain does: down under the land's own faces
	// where those are drawn (so the coarser floor does not show through them), and back to the old floor past its reach.
	if (terrain.gen) {
		ruleFloor((x, z, base) => {
			// The seas as laid out now (BIOMES changes with the world's atlas), so never a stale list.
			for (const biome of BIOMES) {
				if (!generatedSea(biome.id) || !PLANS[biome.id]) continue;
				const [lx, lz] = [x + origin[0] - biome.x, z + origin[1] - biome.z];
				const d = Math.hypot(lx, lz);
				if (d > GEN_REACH + 40) continue;
				const h = seaField(biome).height(lx, lz);
				const bed = Math.min(-0.8, h - 1.2 * smoothstep(-5, -3, h));
				return lerp(bed, base, smoothstep(GEN_REACH, GEN_REACH + 40, d));
			}
			return base;
		});
	}
	// The floor round a karst tower's foot is rock, for the seabed and the reef's life.
	rockAround((x, z) => {
		const region = regionAt(x, z);
		return region?.plan.footing ? region.plan.footing(...local(region, x, z)) : 0;
	});
	// Every sea's land far off, past where it is built, out to the horizon (farland.ts): put away where its own land stands.
	const far = createFarLand(scene, {
		lite,
		seas: () => BIOMES.flatMap((biome) => {
			const plan = planOf(biome);
			return plan ? [{ key: biome, id: biome.id, x: biome.x, z: biome.z, reach: plan.reach }] : [];
		}),
		standing: (key) => (regions.get(key as BiomeSpec)?.meshes.length ?? 0) > 0,
		atlas: () => [origin[0] + slid[0], origin[1] + slid[1]],
		faces: farFaces,
		open: (x, z) => !BIOMES.some((biome) => Math.hypot(x - biome.x, z - biome.z) < (planOf(biome)?.reach ?? -60) + 60),
		near: () => [material, rockLook], // farland.ts: the land's materials, handed over to the far sheet by distance (seamless swap)
	});
	if (import.meta.env.DEV) Object.assign(globalThis, { __farland: far });
	const emptyTally = () => ({ triangles: 0, calls: 0, chunks: [] as number[], edges: 0, solids: 0, faces: 0, ms: 0, flora: {} as Record<string, number>, signs: [] as [string, number, number][] });
	const api = {
		/**
		 * How high the land stands at a point of the world, in metres above the still water (below 0 where it shelves
		 * under); null where there is none. Only the land itself (and a jetty's deck): not trees, houses or towers.
		 */
		ground(x: number, z: number): number | null {
			const region = regionAt(x, z);
			if (!region) return null;
			const top = region.land.at(...local(region, x, z));
			return top === null ? null : top + (digged?.size ? digged.at(x, z) : 0);
		},
		/**
		 * The land's surface at a point of the world, down its flank under the water too (`ground` leaves out what is far
		 * under it): what a swimmer cannot pass into, and nothing lives inside. Null off the land. `bare`: as it was,
		 * before anything was dug out of it (solid.ts lays the dig over it itself).
		 */
		bottom(x: number, z: number, bare = false): number | null {
			const region = regionAt(x, z);
			if (!region) return null;
			const [lx, lz] = local(region, x, z);
			// The land itself: a jetty's deck stands over the water (or the land), it is not solid down to the seabed.
			const top = region.land.at(lx, lz, true) ?? region.land.deep?.at(lx, lz) ?? null;
			return top === null ? null : top + (!bare && digged?.size ? digged.at(x, z) : 0);
		},
		/** Whether something built to walk on (a jetty's deck) stands over the land or water at a point of the world: not dug through. */
		decked(x: number, z: number): boolean {
			const region = regionAt(x, z);
			if (!region) return false;
			const [lx, lz] = local(region, x, z);
			return region.land.at(lx, lz) !== region.land.at(lx, lz, true);
		},
		/** What the land is at a point of the world (scatter.ts `Cover`): sand, open ground, wood or rock; none off it. */
		cover(x: number, z: number): CoverId {
			const region = regionAt(x, z);
			return region ? region.land.coverAt(...local(region, x, z)) : Cover.none;
		},
		/** The field of what is dug out of the ground (dig.ts), read by the land from now on; null for none. */
		digInto(field: DigField | null) {
			// Another field (or none, as a game ends): what the last one dug is put back first.
			if (field !== digged) undig();
			digged = field;
			if (!field) return;
			for (const region of regions.values()) redigRegion(region);
		},
		/** Caves hook: the mouths, by a test on a point of the world; nothing is laid over them from now on. */
		mouthsInto(test: ((x: number, z: number) => boolean) | null) {
			opened = test;
		},
		/** The land dug in a box of the world: drawn dug, and what grows on it laid again. */
		dug: (x0: number, z0: number, x1: number, z1: number) => dugLand(x0, z0, x1, z1),
		/** The underside of the rock standing over a point of the world (a notch's roof, an arch's soffit), or null where the sky is overhead. */
		roof(x: number, z: number): number | null {
			const region = regionAt(x, z);
			return region ? region.roof.low(...local(region, x, z)) : null;
		},
		/** The ways to steer through the land of every sea standing (an arch, a cave), in the world. */
		ways: () =>
			[...regions.values()].flatMap((region) =>
				(region.plan.ways?.() ?? []).map((way) => ({ ...way, from: world(region, ...way.from), through: world(region, ...way.through), to: world(region, ...way.to), biome: region.biome.id })),
			),
		/** Whether a building, a boulder or a trunk stands at a point of the world: a walker goes round it. */
		solid(x: number, z: number) {
			const region = regionAt(x, z);
			if (!region) return false;
			const [lx, lz] = local(region, x, z);
			return region.filed.get((Math.floor(lx / 4) + 2048) * 4096 + Math.floor(lz / 4) + 2048)?.some(([dx, dz, r]) => Math.hypot(lx - dx, lz - dz) < r) ?? false;
		},
		/** Places among the trees within `reach` of a point of the world, nearest first. */
		treeLine(x: number, z: number, reach: number) {
			const region = regionAt(x, z);
			if (!region) return [];
			return region.edges
				.map(([ex, ez]) => {
					const [wx, wz] = world(region, ex, ez);
					return { x: wx, z: wz, d: Math.hypot(wx - x, wz - z) };
				})
				.filter((e) => e.d < reach)
				.sort((a, b) => a.d - b.d);
		},
		/** The thickest seagrass within `reach` of a point of the world, and how deep it grows there; null where there is none. */
		meadowNear(x: number, z: number, reach = 60) {
			const region = regionAt(x, z);
			if (!region) return null;
			const [lx, lz] = local(region, x, z);
			let best: [number, number, number, number] | null = null;
			for (const spot of region.meadow) if (spot[3] > 0.7 && Math.hypot(spot[0] - lx, spot[1] - lz) < reach && (!best || Math.hypot(spot[0] - lx, spot[1] - lz) < Math.hypot(best[0] - lx, best[1] - lz))) best = spot;
			if (!best) return null;
			const [wx, wz] = world(region, best[0], best[1]);
			return { x: wx, z: wz, y: best[2], thick: best[3] };
		},
		/** Every stretch of thick seagrass in the sea the world was begun in, in the world: where it is and how deep it grows. */
		meadows() {
			const region = regionAt(0, 0);
			return region
				? region.meadow
						.filter((spot) => spot[3] > 0.55)
						.map(([x, z, y]) => {
							const [wx, wz] = world(region, x, z);
							return { x: wx, y, z: wz };
						})
				: [];
		},
		/** How much seagrass the sea in view has, and how much of it is standing round the eye now. */
		meadowCount: () => ({ spots: focus?.meadow.length ?? 0, grass: meadows?.grass.count ?? 0, schools: meadows?.school.count ?? 0, shown: meadows?.grass.visible ?? false }),
		/** Whether the sea the world was begun in has any land at all. */
		hasLand: () => (regionAt(0, 0)?.land.size ?? 0) > 0,
		/** Whether land, or water too near it for a pontoon, lies at a point of the world: every sea's, built or not. */
		blocked: (x: number, z: number) => landAt(x + origin[0], z + origin[1]),
		/** Slides the land with the world under a town that has drifted `dx`, `dz`. */
		shift(dx: number, dz: number) {
			slid = [dx, dz];
			for (const region of regions.values()) place(region);
			look.uLandBox.value.x = boxAt[0] - dx;
			look.uLandBox.value.y = boxAt[1] - dz;
		},
		/** Whether the eye can see under the water (it is in it, or the sea here is clear enough to see into): what lies wholly under is drawn only then. */
		below(can: boolean) {
			if (can === seen) return;
			seen = can;
			for (const region of regions.values()) for (const mesh of region.under) mesh.visible = can;
		},
		/** Sets where the world's own middle lies on the atlas. Whatever land stood for another world is taken down. */
		frame(at: readonly [number, number]) {
			// Land raised for seas laid out another way (another world's seed) is taken down whether or not the middle moves.
			for (const region of [...regions.values()]) if (!BIOMES.includes(region.biome)) drop(region);
			if (at[0] === origin[0] && at[1] === origin[1]) return;
			for (const region of [...regions.values()]) drop(region);
			origin = [at[0], at[1]];
		},
		origin: () => origin,
		/**
		 * Keeps the land round a point of the world standing: a sea's land is built as it is neared (one sea a call, since
		 * building takes a moment) and let go when it is far behind. Returns the sea built, if one was.
		 */
		near(x: number, z: number): string | null {
			let built: string | null = null;
			for (const biome of BIOMES) {
				const plan = planOf(biome);
				if (!plan) continue;
				const far = Math.hypot(x + origin[0] - biome.x, z + origin[1] - biome.z) - plan.reach;
				const region = regions.get(biome);
				// The sea the world was begun in is kept: the town is there, and what walks its land.
				if (region && far > DROP_AT && regionAt(0, 0) !== region) drop(region);
				else if (!region && far < BUILD_AT && !built) built = raiseRegion(biome)?.biome.id ?? null;
			}
			attend(x, z);
			return built;
		},
		/**
		 * Puts one sea's land in view round the world's middle, as the start screen and the gallery show it; returns what
		 * keeps pontoons off it.
		 */
		show(id: string) {
			const biome = biomeOf(id);
			api.frame([biome.x, biome.z]);
			for (const region of [...regions.values()]) if (region.biome !== biome) drop(region);
			if (!regions.has(biome)) raiseRegion(biome);
			attend(0, 0);
			return api.blocked;
		},
		/** What each sea in view is known by and worth going to, in the world. */
		marks: () =>
			[...regions.values()].flatMap((region) =>
				region.marks.map((mark) => {
					const [x, z] = world(region, mark.x, mark.z);
					return { ...mark, x, z, biome: region.biome.id };
				}),
			),
		/** For the gallery and for tests: what the sea in view costs to draw, how much there is to walk on, and every sea whose land is standing. */
		info: () => {
			const tally = focus?.tally ?? emptyTally();
			return { ...tally, chunks: [...tally.chunks], place: focus?.biome.id ?? "", climate: focus?.plan.palette ?? "", regions: [...regions.values()].map((region) => ({ id: region.biome.id, triangles: region.tally.triangles, calls: region.tally.calls, ms: region.tally.ms })) };
		},
	};
	return api;
};

