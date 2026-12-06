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
import { blob, box, cone, FRAGMENT, gable, LAMP, painted, post, type Rgb, rooted, shade, STILL, swaying, taper, tinted, vertexMany, WINDOW, type Xyz } from "./shapes";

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
const CONCRETE: Rgb = [0.6, 0.62, 0.64];
const DARK: Rgb = [0.14, 0.15, 0.17];
const RED: Rgb = [0.78, 0.18, 0.14];
const WHITE: Rgb = [0.94, 0.94, 0.92];
const YELLOW: Rgb = [0.92, 0.7, 0.12];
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
const DEFAULT_CLIMATE = "lagoon";

/**
 * What of a place can be walked on, and what stands in the way: filled in as the land is made, in the place's own
 * metres. `LAND` holds the land's own faces (never trees or houses); `SOLID` is each building, boulder and trunk as a
 * disc, [x, z, radius]; `EDGE` is where a walker can stand at the tree line; `FLOES` is ice afloat, [x, z, size, turn].
 */
class Faces {
	private flat: number[] = [];
	private filed = new Map<number, number[]>();
	/** The first face that is something built over the land (a jetty's deck) rather than the land itself: those come last. */
	private built = Infinity;
	private static readonly CELL = 3;
	get size() {
		return this.flat.length / 9;
	}
	clear() {
		this.flat = [];
		this.filed = new Map();
		this.built = Infinity;
	}
	/** A face of something built to walk on, standing over the land: add these after all the land. */
	deck(a: Xyz, b: Xyz, c: Xyz) {
		this.built = Math.min(this.built, this.flat.length / 9);
		this.add(a, b, c);
	}
	add(a: Xyz, b: Xyz, c: Xyz) {
		// Walls have no footprint, and nothing far under the water is ground: only faces that can be stood on are kept.
		const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
		if (Math.abs(area) < 1e-4 || Math.max(a[1], b[1], c[1]) < -1.6) return;
		const id = this.flat.length / 9;
		this.flat.push(...a, ...b, ...c);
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
const LAND = new Faces();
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
	} else if (land.stack) paint = slope > 0.8 || y < 0.3 ? (y < clim.wash * 0.7 ? clim.rockWet : strata) : mix(clim.rock[0], WHITE, 0.45);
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
		land.batch(x, z).tri(a, b, c, paintOf(land, clim, x, z, y, up, land.field(x, z)), true);
		LAND.add(a, b, c);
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
	const lagoon = isle.lagoon ? { x: Math.cos(toward + isle.lagoon[0]) * isle.lagoon[1] * isle.r, z: Math.sin(toward + isle.lagoon[0]) * isle.lagoon[1] * isle.r, r: isle.lagoon[2] * isle.r, mx: Math.cos(toward + isle.lagoon[3]), mz: Math.sin(toward + isle.lagoon[3]), deep: 0.35 + clim.wash * 1.2 } : null;
	const raw = (x: number, z: number): Shore => {
		const [lx, lz] = [x - isle.x, z - isle.z];
		const d = Math.hypot(lx, lz);
		const th = Math.atan2(lz, lx);
		const R = radius(th);
		let s = R - d;
		let out = th;
		// A stack: sheer from the water, its top broken rather than cut level.
		if (isle.stack) return { y: s > 0 ? isle.stack * (1 - (1 - clamp(s / R)) ** 3.2) * (0.62 + 0.7 * noise(x * 0.9, z * 0.9, isle.seed)) + 0.15 : Math.max(2.4 * s, -14), s, sand: 0, wide: 0, gully: 0, lagoon: false, out };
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
		bare: (x, z) => clearings.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r) || onPath(x, z, 0.8),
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
	if (isle.stack) return { pad };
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

/** A tower block: glass that lights up at night, banded with floors. */
const tower = (x: number, z: number, w: number, d: number, h: number, base: number): Part[] => {
	const parts: Part[] = [solid(x, z, Math.max(w, d) * 0.6, p(box(w, h, d, x, base + h / 2, z), WINDOW))];
	for (let y = 1.2; y < h; y += 1.2) parts.push(p(box(w + 0.06, 0.22, d + 0.06, x, base + y, z), CONCRETE));
	parts.push(p(box(w + 0.1, 0.25, d + 0.1, x, base + h + 0.12, z), DARK));
	for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(p(box(0.3, h, 0.3, x + (sx * w) / 2, base + h / 2, z + (sz * d) / 2), CONCRETE));
	return parts;
};

/** A ramp of stone or sand `wide` across, climbing inland from `v0` at height `y0` to `v1` at `y1`: the way up a quay wall or a beach. */
const ramp = (u: number, wide: number, v0: number, y0: number, v1: number, y1: number, tint: Rgb, treads = true): Part[] => {
	const long = Math.hypot(v1 - v0, y1 - y0);
	const slope = Math.atan2(y1 - y0, v1 - v0);
	const slab = (w: number, t: number, lift: number, paint: Rgb) =>
		p(new THREE.BoxGeometry(w, t, long).translate(0, lift - t / 2, 0).rotateX(-slope).translate(u, (y0 + y1) / 2, (v0 + v1) / 2), paint);
	// Steps are built, not land: the sea does not lie shallow over them as it does over a beach.
	const tread = slab(wide, 0.5, 0, tint);
	const at = tread.getAttribute("position");
	for (let n = 0; n + 2 < at.count; n += 3) DECKS.push([0, 1, 2].map((k) => [at.getX(n + k), at.getY(n + k), at.getZ(n + k)] as Xyz) as [Xyz, Xyz, Xyz]);
	return [tread, ...(treads ? Array.from({ length: 6 }, (_, n) => p(new THREE.BoxGeometry(wide, 0.03, 0.08).translate(0, 0.016, ((n + 0.5) / 6 - 0.5) * long).rotateX(-slope).translate(u, (y0 + y1) / 2, (v0 + v1) / 2), DARK)) : []), ...(treads ? [-1, 1].map((side) => slab(0.12, 0.62, 0.1, CONCRETE).translate(side * (wide / 2 + 0.06), 0, 0)) : [])];
};

/** Clumps of trees on flat country: [u, v, how many]. */
type Clump = readonly [number, number, number];
/**
 * A length of flat land with a stone quay face along its near edge: `u` along the shore, `v` inland. Its top is turf in
 * patches of the climate's greens, darker under the clumps of trees.
 */
const shore = (batch: Batch, clim: Climate, u0: number, u1: number, depth: number, height: number, clumps: readonly Clump[]): Part[] => {
	const cell = 5;
	for (let u = u0; u < u1 - 1e-6; u += cell) {
		for (let v = 0.8; v < depth - 1e-6; v += cell) {
			const [ua, va] = [Math.min(u + cell, u1), Math.min(v + cell, depth)];
			const [a, b, c, d]: [Xyz, Xyz, Xyz, Xyz] = [
				[u, height, v],
				[ua, height, v],
				[u, height, va],
				[ua, height, va],
			];
			for (const [q, r, s] of [
				[a, c, b],
				[b, c, d],
			] as const) {
				const [x, z] = [(q[0] + r[0] + s[0]) / 3, (q[2] + r[2] + s[2]) / 3];
				const shaded = clumps.some(([cu, cv, n]) => Math.hypot(x - cu, z - cv) < 1.2 + n * 0.32);
				const patch = noise(x / 9, z / 9, 5);
				const lying = clim.snow && noise(x / 6, z / 6, 9) > 0.6;
				batch.tri(q, r, s, shade(lying ? SNOW : shaded ? clim.floor : clim.grass[Math.min(2, Math.floor(patch * 3)) as 0 | 1 | 2], 0.96 + 0.08 * hash2(x, z)), true);
				LAND.add(q, r, s);
			}
		}
	}
	return [
		p(box(u1 - u0, height + 1.44, depth, (u0 + u1) / 2, (height - 1.56) / 2, depth / 2), shade(clim.grass[1], 0.8)),
		walkable(p(box(u1 - u0, height + 1.6, 0.8, (u0 + u1) / 2, (height - 1.4) / 2, 0.4), STONE)),
		walkable(p(box(u1 - u0, 0.06, 2.4, (u0 + u1) / 2, height + 0.03, 2), CONCRETE)),
	];
};
/** Stands the clumps: a few trees close together with undergrowth round their feet, and a place at each for something to stand. */
const copses = (batch: Batch, clim: Climate, clumps: readonly Clump[], height: number) => {
	clumps.forEach(([cu, cv, count], c) => {
		for (let n = 0; n < count; n++) {
			const a = n * 2.4 + c;
			const d = n === 0 ? 0 : 0.7 + 0.33 * n * hash2(c + 0.5, n);
			const [x, z] = [cu + d * Math.cos(a), cv + d * Math.sin(a)];
			if (blockedBy(x, z, 0.5)) continue;
			const k = hash2(x, z);
			const s = (1 + 0.7 * k) * clim.trees.size;
			batch.put(flora(n % 3 === 2 ? clim.trees.inlandDeep : clim.trees.inland, n + c), x, height - 0.02, z, k * TAU, s, s * (0.9 + 0.3 * hash2(z, x)), 0.9 + 0.2 * hash2(x + 1, z));
			SOLID.push([x, z, 0.06 * s]);
		}
		for (let n = 0; n < count + 2; n++) {
			const a = n * 1.9 + c * 0.7;
			const d = 1 + 0.3 * count * hash2(c + 3.5, n);
			const [x, z] = [cu + d * Math.cos(a), cv + d * Math.sin(a)];
			if (blockedBy(x, z, 0.3)) continue;
			const [id, tint] = clim.under[(n + c) % clim.under.length] as readonly [FloraId, Rgb];
			batch.put(flora(id, n), x, height, z, a, 0.9 + 0.8 * hash2(x, z), undefined, shade(tint, 0.85 + 0.3 * hash2(z, x)));
		}
		if (!blockedBy(cu + 1.6, cv - 0.6, 0.8)) EDGE.push([cu + 1.6, cv - 0.6]);
	});
};

interface Built {
	/** Each a mesh of its own, so what is out of sight is not drawn. */
	chunks: Batch[];
	/** Local (u along the shore, v inland) placement: turn, then move. */
	turn: number;
	at: readonly [number, number];
	/** Whether a point on the water is land or too near it for a pontoon. */
	blocked: (x: number, z: number) => boolean;
}

/** The far side of the water from where the lab's opening shot looks in: scenery faces the camera from there. */
const FAR = Math.atan2(-Math.sin(0.9), -Math.cos(0.9));
const SHORE = 96;

/** Land along the far shore: local +v is inland. */
const mainland = (chunks: Batch[], inland: (u: number, v: number) => boolean): Built => {
	const [dx, dz] = [Math.cos(FAR), Math.sin(FAR)];
	return {
		chunks,
		// Local +z (inland) turned to face away from the camera; local +x runs along the shore.
		turn: Math.PI / 2 - FAR,
		at: [dx * SHORE, dz * SHORE],
		blocked: (x, z) => {
			const v = x * dx + z * dz - SHORE;
			const u = x * dz - z * dx;
			return inland(u, v);
		},
	};
};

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
const LAKE_RINGS: readonly (readonly [number, number])[] = [...SHORE_RINGS.map((s) => [s, s < -4 ? 2 : 1] as const), [9.5, 2], [12.5, 2], [16.5, 2], [21.5, 2], [28, 2], [36, 4], [46, 4], [58, 4], [73, 4], [92, 4], [114, 8], [140, 8], [172, 8]];

const BUILDERS: Record<string, (clim: Climate) => Built | null> = {
	ocean: () => null,
	islands: (clim) => {
		const chunks = ISLES.map((isle) => {
			const batch = new Batch();
			const made = island(isle, clim, batch);
			const toward = Math.atan2(-isle.z, -isle.x);
			for (const [a, d, r, h] of isle.stacks ?? []) island({ x: isle.x + Math.cos(toward + a) * d * isle.r, z: isle.z + Math.sin(toward + a) * d * isle.r, r, seed: isle.seed + r * 10, base: 1, rough: 2.2, stack: h }, clim, batch);
			if (made.pad) batch.parts(lighthouse(made.pad.x, made.pad.y - 0.05, made.pad.z));
			return batch;
		});
		return { chunks, turn: 0, at: [0, 0], blocked: (x, z) => ISLES.some((isle) => Math.hypot(x - isle.x, z - isle.z) < isle.r * 1.15 + 2) };
	},
	canal: (clim) => {
		const random = mulberry(7);
		const batch = new Batch();
		// Flat country with a canal cut through it to the sea, a lock, a bridge, and a village along its banks.
		const half = 8;
		const parts: Part[] = [];
		for (const side of [-1, 1]) {
			parts.push(p(box(0.8, 2.5, 150, side * (half + 0.4), -0.3, 75), STONE));
			for (let v = 8; v < 120; v += 9 + random() * 4) {
				parts.push(...cottage(side * (half + 6 + random() * 3), 0.9, v, (side * Math.PI) / 2 + (random() - 0.5) * 0.3, 1.5 + random() * 0.6));
				parts.push(p(post(0.05, 1.6, side * (half + 1.6), 1.7, v + 3, 5), DARK), p(new THREE.SphereGeometry(0.16, 8, 6).translate(side * (half + 1.6), 2.55, v + 3), LAMP));
			}
		}
		// Lock gates and the bridge beyond them.
		parts.push(p(box(half * 2, 2.6, 0.6, 0, 0.3, 30), DARK), p(box(half * 2, 2.6, 0.6, 0, 0.3, 48), DARK), p(box(1.2, 0.5, 20, -half - 0.8, 1.3, 39), CONCRETE));
		parts.push(p(box(half * 2 + 6, 0.5, 3.4, 0, 3.4, 70), STONE), p(box(half * 2 + 6, 0.7, 0.3, 0, 4, 68.4), STONE), p(box(half * 2 + 6, 0.7, 0.3, 0, 4, 71.6), STONE));
		for (const side of [-1, 1]) parts.push(p(box(1.6, 4.2, 3.8, side * (half + 1.6), 1.3, 70), STONE));
		// Copses over the country behind, clear of the houses.
		const clumps: Clump[] = [];
		for (let n = 0; n < 70; n++) {
			const [u, v] = [(random() - 0.5) * 360, 14 + random() * 130];
			if (Math.abs(u) < half + 14 || blockedBy(u, v, 2.5)) continue;
			clumps.push([u, v, 3 + Math.floor(hash2(u, v) * 4)]);
		}
		parts.push(...shore(batch, clim, -190, -half, 150, 0.9, clumps), ...shore(batch, clim, half, 190, 150, 0.9, clumps));
		// Landing steps up the sea wall, either side of the canal's mouth.
		for (const u of [-64, -22, 22, 64]) parts.push(...ramp(u, 2.2, -4.6, -1, 0.3, 1.02, STONE));
		batch.parts(parts);
		copses(batch, clim, clumps, 0.9);
		// Reeds under the sea wall, where silt has gathered against it.
		for (let u = -186; u < 186; u += 1.3) if (Math.abs(u) > half + 2 && noise(u / 7, 0, 3) > 0.55 && ![-64, -22, 22, 64].some((step) => Math.abs(u - step) < 2.5)) batch.put(flora("reeds", u), u, -0.08, -0.25 - 0.3 * hash2(u, 1), hash2(u, 2) * TAU, 2.6, 3.4);
		return mainland([batch], (u, v) => v > -5 && (Math.abs(u) > half - 1.5 || v > 26));
	},
	coast: (clim) => {
		const random = mulberry(1907);
		const batch = new Batch();
		// A city on the far shore: a waterfront of towers, a beach, a pier with a light, cranes at the docks.
		const parts: Part[] = [p(box(60, 0.4, 9, -120, 0.19, -3.5), shade(clim.sand[1], 0.8))];
		// A stair climbs from the beach to the promenade, and landing steps come up the sea wall.
		parts.push(...ramp(-120, 3, -2.6, 0.44, 0.3, 1.22, STONE));
		for (const u of [-40, 10, 80]) parts.push(...ramp(u, 2.4, -5.6, -1, 0.3, 1.22, STONE));
		for (let u = -190; u < 190; u += 17) EDGE.push([u, 6]);
		for (let row = 0; row < 4; row++) {
			for (let u = -180 + row * 5; u < 185; u += 7 + random() * 6) {
				if (random() < 0.12) continue;
				const w = 4 + random() * 4;
				const core = Math.exp(-(u * u) / 9000);
				const h = (3 + random() * 7 + row * 2) * (1 + 3.2 * core * random());
				parts.push(...tower(u, 9 + row * 12 + random() * 3, w, 4 + random() * 3, h, 1.1));
			}
		}
		parts.push(p(box(3, 0.5, 36, 40, 0.9, -17), CONCRETE), ...Array.from({ length: 6 }, (_, n) => p(post(0.3, 3, 39, -0.4, -4 - n * 6, 6), DARK)), ...lighthouse(40, 1.1, -33));
		for (const u of [120, 140]) parts.push(p(box(0.5, 9, 0.5, u - 2, 5.5, 3), YELLOW), p(box(0.5, 9, 0.5, u + 2, 5.5, 3), YELLOW), p(box(5, 0.6, 14, u, 10.2, -1), YELLOW), p(box(2, 1.4, 2, u, 9.2, 3), WHITE));
		for (let n = 0; n < 16; n++) parts.push(p(box(4, 1.3, 1.6, 104 + (n % 8) * 5, 1.75 + Math.floor(n / 8) * 1.3, 6), n % 3 ? RED : [0.14, 0.46, 0.5]));
		// Trees along the promenade wherever no tower or dock stands in the way.
		const clumps: Clump[] = [];
		for (let u = -186; u < 100; u += 8.5) if (!blockedBy(u, 4.6, 1.2) && !blockedBy(u + 1.1, 4.9, 1) && Math.abs(u - 40) > 3) clumps.push([u, 4.6, 2]);
		parts.push(...shore(batch, clim, -200, 200, 130, 1.1, clumps));
		batch.parts(parts);
		clumps.forEach(([u, v], n) => {
			const s = (0.9 + 0.5 * hash2(u, v)) * clim.trees.size;
			batch.put(flora(clim.trees.shore === "palm" ? "palm" : clim.trees.inland, n), u, 1.08, v, hash2(v, u) * TAU, s);
			batch.put(flora(clim.trees.inland, n + 1), u + 1.1, 1.08, v + 0.3, hash2(u, 3) * TAU, s * 0.8);
			SOLID.push([u, v, 0.07], [u + 1.1, v + 0.3, 0.06]);
		});
		// The beach itself: sand shelving from the foot of the sea wall into the water, wet below the tide line and strewn along it.
		const wet = Math.min(clim.wash, 0.3);
		const high = (u: number, v: number) => (v > -7.9 ? 0.46 : -0.9 + (v + 12) * 0.3317) + (v > -7 ? 0 : (noise(u / 1.7, v / 1.7, 2) - 0.5) * 0.04);
		const rows = [-13.2, -12.4, -11.6, -10.9, -10.2, -9.6, -9, -8.4, -7.9, -7, -5.8, -4.4, -2.9, -1.4, 1];
		for (let k = 0; k + 1 < rows.length; k++) {
			for (let u = -150, j = 0; u < -90 - 1e-6; u += 1, j++) {
				const [v0, v1] = [rows[k] as number, rows[k + 1] as number];
				// Each point is nudged along and across the beach, so the tide line does not run in a saw's teeth.
				const corner = (du: number, v: number): Xyz => {
					const [un, vn] = [u + du + (u + du > -150 && u + du < -90 ? (hash2(u + du, v) - 0.5) * 0.4 : 0), v + (v > (rows[0] as number) && v < 1 ? (hash2(v, u + du) - 0.5) * 0.36 : 0)];
					return [un, high(un, vn), vn];
				};
				const [a, b, c, d] = [corner(0, v0), corner(1, v0), corner(0, v1), corner(1, v1)];
				for (const [q, r, s] of (j + k) % 2
					? ([
							[a, c, b],
							[b, c, d],
						] as const)
					: ([
							[a, d, b],
							[a, c, d],
						] as const)) {
					const [x, y, z] = [(q[0] + r[0] + s[0]) / 3, (q[1] + r[1] + s[1]) / 3, (q[2] + r[2] + s[2]) / 3];
					const paint = y < -wet - 0.05 ? mix(clim.shoal, DEEP, smoothstep(0.5, 3, -y)) : y < wet ? clim.wet : clim.sand[noise(x / 4, z / 4, 3) > 0.5 ? 0 : 1];
					batch.tri(q, r, s, shade(paint, 1 - clim.speck + 2 * clim.speck * hash2(x * 3.1, z * 2.7)), true);
					LAND.add(q, r, s);
				}
			}
		}
		const line = -12 + (wet + 0.9 + 0.07) / 0.3317;
		for (let u = -149; u < -91; u += 1.1) {
			const k = hash2(u, 5);
			if (k < 0.45) batch.put(flora("wrack", u), u, high(u, line) + 0.004, line + (k - 0.2) * 0.4, k * 3, 1 + k * 1.6);
			else if (k < 0.52) batch.put(flora("driftwood", u), u, high(u, line + 0.6), line + 0.6, k * 20, 1 + k);
			else if (clim.ice && k < 0.72) batch.put(flora("ice", u), u, high(u, line - 0.4) - 0.03, line - 0.4, k * 9, 0.8 + k);
			if (k > 0.86) batch.put(flora("tuft", u), u, 0.46, -0.3 - k, k * 9, 1.6, 1.8, clim.tuft);
		}
		return mainland([batch], (_u, v) => v > -40);
	},
	lake: (clim) => {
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
			[FAR, 0.34],
			[FAR + 1.5, 0.2],
			[FAR - 1.3, 0.24],
			[FAR + 2.8, 0.3],
			[FAR - 2.6, 0.18],
		];
		const radius = (th: number) => 113 + 2.6 * Math.cos(3 * th + 1) + 2 * Math.cos(5 * th + 2.2) + 1.4 * Math.cos(9 * th) + 1.1 * Math.cos(17 * th + 0.6) + beaches.reduce((sum, [a, w]) => sum + 5 * gauss(angd(th, a), w), 0);
		const field = (x: number, z: number): Shore => {
			const d = Math.hypot(x, z);
			const th = Math.atan2(z, x);
			const s = d - radius(th);
			const cove = beaches.reduce((most, [a, w]) => Math.max(most, gauss(angd(th, a), w * 1.2)), 0);
			const sand = smoothstep(0.3, 0.7, cove);
			const wide = sand * (3.4 + 2 * cove);
			let y = lerp(rocky(s, top - 0.25), beach(s, wide, top), sand);
			if (s > 0) {
				// The village stands on a shelf of level ground; everywhere else the hills come down nearly to the water.
				const shelf = 14 * gauss(angd(th, FAR), 0.2);
				const mask = smoothstep(lerp(0.4, wide, sand) + shelf, lerp(7, wide + 9, sand) + shelf * 1.6, s);
				let relief = 0;
				for (const hill of hills) {
					const t = Math.hypot(x - hill.x, z - hill.z) / hill.r;
					if (t < 1) relief = Math.max(relief, hill.h * (1 - t * t) ** 1.6);
				}
				relief = Math.max(relief, 1.2 + 0.05 * s);
				y += mask * (relief + (noise(x / 3.1, z / 3.1, 6) - 0.5) * 0.6 + (noise(x / 9, z / 9, 4) - 0.5) * 2 * smoothstep(8, 30, s));
			}
			return { y, s, sand, wide, gully: 0, lagoon: false, out: th + Math.PI };
		};
		const SECTORS = 8;
		const chunks = Array.from({ length: SECTORS }, () => new Batch());
		const [vx, vz] = [Math.cos(FAR) * 112, Math.sin(FAR) * 112];
		const spot = (th: number, s: number) => [(radius(th) + s) * Math.cos(th), (radius(th) + s) * Math.sin(th)] as const;
		const homes = Array.from({ length: 9 }, (_, n) => [...spot(FAR + (n - 4) * 0.034 + (random() - 0.5) * 0.02, 6.5 + (n % 3) * 3.4 + random() * 1.5), random() * 6] as const);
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
		land.batch(vx, vz).parts([p(box(14, 0.4, 2.4, 0, 0.5, 0).rotateY(-FAR).translate(vx - Math.cos(FAR) * 6, 0, vz - Math.sin(FAR) * 6), TRUNK)]);
		dress(land, clim);
		// Reeds in the shallows wherever the shore is not sand.
		land.along(1.4, (at, n) => {
			const [x, z] = at(-0.5 - hash2(n, 3) * 0.7);
			const here = field(x, z);
			if (here.sand < 0.3 && noise(n / 9, 1, 2) > 0.62) land.batch(x, z).put(flora("reeds", n), x, here.y - 0.02, z, n, 2.6, 4.2 + 2 * hash2(n, 1));
		});
		return { chunks, turn: 0, at: [0, 0], blocked: (x, z) => Math.hypot(x, z) > 104 };
	},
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
	// Thin water shows the sand; deeper, its own colour.
	float thin = 1. - smoothstep(0., .55, depth);
	vec3 col = mix(uShoal, uBed, thin * .8) * light;
	// Looked across, the sea mirrors the sky and hides what is under it; looked down into, it shows.
	float into = .35 + .65 * clamp(V.y * 2.6, 0., 1.);
	float a = uClear * pow(smoothstep(-1.5, -.15, land), 1.5) * into;
	// Surf: a bright line where the water meets the land, lace in the wash behind it, and small waves running in.
	vec2 p = vWorld.xz;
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
/** How many seagrass patches and meadow schools can stand round the eye at once, and how far out they are grown. */
const [GRASS_ROOM, SCHOOL_ROOM, GRASS_NEAR] = [6000, 36, 11];

export const createScenery = (scene: TessellateScene) => {
	const material = scene.shader(STILL, FRAGMENT);
	let standing: THREE.Mesh[] = [];
	let floes: THREE.InstancedMesh | null = null;
	let floeLook: THREE.Material | null = null;
	// Seagrass and the fish in it: grown round the eye when it is near or under the water, from the meadows `MEADOW` notes.
	let meadows: { grass: THREE.InstancedMesh; school: THREE.InstancedMesh; unwatch: () => void; spots: [number, number, number, number][]; laid: [number, number]; top: number } | null = null;
	let shallows: THREE.Mesh | null = null;
	let heights: THREE.DataTexture | null = null;
	let blocked: (x: number, z: number) => boolean = () => false;
	let shown = "";
	let home: readonly [number, number] = [0, 0];
	let turned = 0;
	let slid: readonly [number, number] = [0, 0];
	let edges: [number, number][] = [];
	// The middle of the square of heights, in the world as it lies before any drift.
	let boxAt: readonly [number, number] = [0, 0];
	let tally = { place: "ocean", climate: DEFAULT_CLIMATE, triangles: 0, calls: 0, chunks: [] as number[], edges: 0, solids: 0, faces: 0, ms: 0, flora: {} as Record<string, number>, signs: [] as [string, number, number][] };
	// The solid things, filed by the 4 m square each touches, in the place's own metres.
	let filed = new Map<number, [number, number, number][]>();
	/** A point of the world in the place's own metres, and back. */
	const local = (x: number, z: number) => {
		const [dx, dz] = [x - home[0], z - home[1]];
		const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
		return [dx * cos - dz * sin, dx * sin + dz * cos] as const;
	};
	const world = (x: number, z: number) => {
		const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
		return [x * cos + z * sin + home[0], -x * sin + z * cos + home[1]] as const;
	};
	const look = { uLand: { value: null as THREE.Texture | null }, uLandBox: { value: new THREE.Vector4(0, 0, 0, 0) }, uShoal: { value: new THREE.Vector3() }, uBed: { value: new THREE.Vector3() }, uClear: { value: 0.5 } };
	/** The sea's own mesh, found beside ours in the scene: the shallows are drawn over its very faces. */
	const seaOf = (beside: THREE.Object3D) => beside.parent?.children.find((child): child is THREE.Mesh => child !== shallows && ((child as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.vertexShader?.includes("smoothstep(900., 250., length(position.xz))") === true) ?? null;
	/** Lays the shallows over the land now standing: its height over a square of the world, for the sea to read. */
	const lay = (clim: Climate, beside: THREE.Object3D) => {
		let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
		for (const mesh of standing) {
			const sphere = mesh.geometry.boundingSphere;
			if (!sphere) continue;
			const [cx, cz] = world(sphere.center.x, sphere.center.z);
			[x0, x1, z0, z1] = [Math.min(x0, cx - sphere.radius), Math.max(x1, cx + sphere.radius), Math.min(z0, cz - sphere.radius), Math.max(z1, cz + sphere.radius)];
		}
		// No further out than the sea is drawn finely enough to carry it.
		[x0, x1, z0, z1] = [Math.max(x0, -190), Math.min(x1, 190), Math.max(z0, -190), Math.min(z1, 190)];
		const size = Math.max(x1 - x0, z1 - z0) + 2;
		const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
		const data = new Uint16Array(MAP * MAP);
		const none = THREE.DataUtils.toHalfFloat(UNDER);
		for (let j = 0; j < MAP; j++) {
			for (let i = 0; i < MAP; i++) {
				const h = LAND.at(...local(cx + ((i + 0.5) / MAP - 0.5) * size, cz + ((j + 0.5) / MAP - 0.5) * size), true);
				data[j * MAP + i] = h === null ? none : THREE.DataUtils.toHalfFloat(clamp(h, UNDER, 4));
			}
		}
		heights?.dispose();
		heights = new THREE.DataTexture(data, MAP, MAP, THREE.RedFormat, THREE.HalfFloatType);
		heights.magFilter = heights.minFilter = THREE.LinearFilter;
		heights.needsUpdate = true;
		look.uLand.value = heights;
		look.uLandBox.value.set(cx - slid[0], cz - slid[1], 1 / size, 0);
		boxAt = [cx, cz];
		look.uShoal.value.set(...clim.shallows);
		look.uBed.value.set(...clim.bed);
		look.uClear.value = clim.clear;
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
	/** Stands seagrass, and the fish that shelter in it, round a point in the place's own metres. */
	const growMeadow = (grown: NonNullable<typeof meadows>, cx: number, cz: number) => {
		grown.laid = [cx, cz];
		const [placing, turn, up, at, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3()];
		let [blades, fish] = [0, 0];
		for (const [mx, mz, my, thick] of grown.spots) {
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
	const clear = () => {
		for (const mesh of standing) {
			scene.drop(mesh);
			mesh.geometry.dispose();
		}
		standing = [];
		if (floes) {
			scene.drop(floes);
			floes.geometry.dispose();
			floes.dispose();
			floes = null;
		}
		if (shallows) shallows.visible = false;
		if (meadows) {
			meadows.unwatch();
			for (const mesh of [meadows.grass, meadows.school]) {
				scene.drop(mesh);
				mesh.geometry.dispose();
			}
			meadows = null;
		}
		LAND.clear();
		SOLID = [];
		EDGE = [];
		FLOES = [];
		MEADOW = [];
		SIGNS = [];
		DECKS = [];
	};
	return {
		/**
		 * How high the land stands at a point of the world, in metres above the still water (below 0 where it shelves
		 * under); null where there is none. Only the land itself (and a jetty's deck): not trees, houses or towers.
		 */
		ground: (x: number, z: number): number | null => LAND.at(...local(x, z)),
		/** Whether a building, a boulder or a trunk stands at a point of the world: a walker goes round it. */
		solid(x: number, z: number) {
			const [lx, lz] = local(x, z);
			return filed.get((Math.floor(lx / 4) + 2048) * 4096 + Math.floor(lz / 4) + 2048)?.some(([dx, dz, r]) => Math.hypot(lx - dx, lz - dz) < r) ?? false;
		},
		/** Places among the trees within `reach` of a point of the world, nearest first. */
		treeLine: (x: number, z: number, reach: number) =>
			edges
				.map(([ex, ez]) => ({ x: ex, z: ez, d: Math.hypot(ex - x, ez - z) }))
				.filter((e) => e.d < reach)
				.sort((a, b) => a.d - b.d),
		/** The thickest seagrass within `reach` of a point of the world, and how deep it grows there; null where there is none. */
		meadowNear(x: number, z: number, reach = 60) {
			const [lx, lz] = local(x, z);
			let best: [number, number, number, number] | null = null;
			for (const spot of MEADOW) if (spot[3] > 0.7 && Math.hypot(spot[0] - lx, spot[1] - lz) < reach && (!best || Math.hypot(spot[0] - lx, spot[1] - lz) < Math.hypot(best[0] - lx, best[1] - lz))) best = spot;
			if (!best) return null;
			const [wx, wz] = world(best[0], best[1]);
			return { x: wx, z: wz, y: best[2], thick: best[3] };
		},
		/** Every stretch of thick seagrass, in the world: where it is and how deep it grows. */
		meadows: () =>
			MEADOW.filter((spot) => spot[3] > 0.55).map(([x, z, y]) => {
				const [wx, wz] = world(x, z);
				return { x: wx, y, z: wz };
			}),
		/** How much seagrass the place has, and how much of it is standing round the eye now. */
		meadowCount: () => ({ spots: MEADOW.length, grass: meadows?.grass.count ?? 0, schools: meadows?.school.count ?? 0, shown: meadows?.grass.visible ?? false }),
		/** Whether the place has any land at all. */
		hasLand: () => LAND.size > 0,
		/** Slides the land with the world under a town that has drifted `dx`, `dz`. */
		shift(dx: number, dz: number) {
			slid = [dx, dz];
			for (const mesh of standing) mesh.position.set(home[0] - dx, 0, home[1] - dz);
			floes?.position.set(home[0] - dx, 0, home[1] - dz);
			if (meadows) for (const mesh of [meadows.grass, meadows.school]) mesh.position.set(home[0] - dx, 0, home[1] - dz);
			look.uLandBox.value.x = boxAt[0] - dx;
			look.uLandBox.value.y = boxAt[1] - dz;
		},
		/**
		 * Puts a place's land in view, dressed for a climate (a `MAPS` id: `lagoon`, `high-seas` or `north-swell`); returns
		 * what keeps pontoons off it.
		 */
		show(id: string, climate: string = DEFAULT_CLIMATE) {
			const name = CLIMATES[climate] ? climate : DEFAULT_CLIMATE;
			const clim = CLIMATES[name] as Climate;
			if (`${id}/${name}` === shown) return blocked;
			shown = `${id}/${name}`;
			const began = performance.now();
			clear();
			floraUsed();
			const built = (BUILDERS[id] ?? BUILDERS.ocean)?.(clim) ?? null;
			for (const face of DECKS) LAND.deck(...face);
			blocked = built?.blocked ?? (() => false);
			home = built?.at ?? [0, 0];
			turned = built?.turn ?? 0;
			// A tree line is only somewhere to stand: dry, and clear of whatever is solid.
			edges = EDGE.filter(([x, z]) => (LAND.at(x, z) ?? -1) > 0.1 && !blockedBy(x, z, 0.75)).map(([x, z]) => [...world(x, z)] as [number, number]);
			filed = new Map();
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
			tally = { place: id, climate: name, triangles: 0, calls: 0, chunks: [], edges: edges.length, solids: SOLID.length, faces: LAND.size, ms: 0, flora: floraUsed(), signs: SIGNS };
			if (built) {
				for (const batch of built.chunks) {
					if (!batch.triangles) continue;
					const mesh = scene.adopt(new THREE.Mesh(batch.geometry(), material));
					// Each stays where it is put, so one out of sight need not be drawn.
					mesh.frustumCulled = true;
					mesh.rotation.y = built.turn;
					mesh.position.set(built.at[0] - slid[0], 0, built.at[1] - slid[1]);
					standing.push(mesh);
					tally.chunks.push(batch.triangles);
					tally.triangles += batch.triangles;
				}
				tally.calls = standing.length;
				const first = standing[0];
				if (first) {
					lay(clim, first);
					if (shallows?.visible) tally.calls++;
				}
				if (FLOES.length) {
					// A floe lies on the water as the water lies under it: tilted all the way with the swell, not half of it.
					floeLook ??= scene.shader(vertexMany(1, 1), FRAGMENT);
					const ice = scene.adopt(new THREE.InstancedMesh(floe(), floeLook, FLOES.length));
					ice.name = "floe";
					const [placing, turn, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];
					FLOES.forEach(([x, z, s, a], n) => ice.setMatrixAt(n, placing.compose(new THREE.Vector3(x, 0, z), turn.setFromAxisAngle(up, a), new THREE.Vector3(s, 1, s))));
					ice.rotation.y = built.turn;
					ice.position.set(built.at[0] - slid[0], 0, built.at[1] - slid[1]);
					floes = ice;
					tally.calls++;
					tally.triangles += FLOES.length * 28;
				}
				if (MEADOW.length) {
					const grass = scene.adopt(new THREE.InstancedMesh(grassPatch(clim.seagrass), scene.shader(rooted(), FRAGMENT, swaying(0.3)), GRASS_ROOM));
					const school = scene.adopt(new THREE.InstancedMesh(meadowSchool(), scene.shader(SCHOOL, FRAGMENT), SCHOOL_ROOM));
					for (const mesh of [grass, school]) {
						mesh.count = 0;
						mesh.rotation.y = built.turn;
						mesh.position.set(built.at[0] - slid[0], 0, built.at[1] - slid[1]);
					}
					grass.geometry.computeBoundingBox();
					// The top of the tallest blade that could be grown anywhere in the meadows, and of the fish over them.
					const top = Math.max(...MEADOW.map(([, , my]) => my)) + Math.max(0.12 * (grass.geometry.boundingBox?.max.y ?? 1), 0.6);
					for (const mesh of [grass, school]) scene.sink(mesh, top);
					const grown = {
						grass,
						school,
						spots: MEADOW,
						laid: [1e9, 1e9] as [number, number],
						top,
						// The meadow is there for an eye near or under the water, and grown round it as it moves.
						unwatch: scene.watch((eye) => {
							const near = eye.y < 2.5;
							grass.visible = school.visible = near;
							// From above an open sea the meadow under it does not show, and is not grown: not until the eye is at the water.
							if (!near || scene.hides(top)) return;
							const [lx, lz] = local(eye.x + slid[0], eye.z + slid[1]);
							if (Math.hypot(lx - grown.laid[0], lz - grown.laid[1]) > 1.8) growMeadow(grown, lx, lz);
						}),
					};
					meadows = grown;
					tally.calls += 2;
				}
			}
			tally.ms = Math.round(performance.now() - began);
			return blocked;
		},
		/** For the gallery and for tests: what the place in view costs to draw, and how much there is to walk on. */
		info: () => ({ ...tally, chunks: [...tally.chunks] }),
	};
};
