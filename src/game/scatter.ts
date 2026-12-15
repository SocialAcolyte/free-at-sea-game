/**
 * What grows thick on the ground round whoever is looking: grass, ferns, shrubs, stones and the sea's driftwood,
 * scattered by rules over the land a stretch at a time and drawn as copies of a few models (one `InstancedMesh2` for
 * each kind and level of detail, which leaves out every copy outside the view each frame), so thousands of them cost
 * a dozen draws and only what is in front of the eye is drawn.
 *
 * The land says what its ground is where it paints it (`Cover`, noted on each face of it in `scenery.ts`); here each
 * kind says on which ground it grows, how thick, how close together (blue noise: no two nearer than its spacing),
 * in what clumps (a noise mask), on how steep a slope, and how far from the eye it is drawn. It is laid in square
 * chunks round the eye as the eye moves, the near ones whole and the far ones thinned out and then gone, and the
 * sculpted kinds (`sculpt.ts`) drawn coarser with distance. What is placed in a chunk depends only on the sea's
 * seed and the chunk, so it is the same every time it is laid. None of it is solid or can be taken: what is
 * harvested, climbed on or walked round is still the land's own (`flora.ts`, `scenery.ts`).
 *
 * Where the sea's land was generated (`terrain/`), what goes where is the ecological rules' (`terrain/place.ts`):
 * each model is laid where its rule kinds' niches are, and the cover and the kinds' own numbers below are not read.
 */
import { InstancedMesh2 } from "@three.ez/instanced-mesh";
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { flora, type Proto } from "./flora";
import { FRAGMENT, type Rgb } from "./shapes";
import { sculptIsland, sculptReady } from "./sculpt";
import { placeIn, scatterKinds } from "./terrain/place";
import type { Terrain } from "./terrain/types";

/** What the ground is at a point, as the land paints it. */
export const Cover = { none: 0, sand: 1, open: 2, wood: 3, rock: 4 } as const;
export type CoverId = (typeof Cover)[keyof typeof Cover];

/** What the scatter asks of the land, in the sea's own metres. */
export interface Ground {
	/** The ground's height, or null off the land. */
	height: (x: number, z: number) => number | null;
	cover: (x: number, z: number) => CoverId;
	/** Whether something solid (a trunk, a boulder, a wall) stands within `room` of a point. */
	blocked: (x: number, z: number, room: number) => boolean;
}

export type Model = "grass" | "fern" | "pebbles" | "shrub" | "boulder" | "driftwood";
export interface Kind {
	model: Model;
	/** How thick it grows on each ground, 0 to 1. */
	on: Partial<Record<CoverId, number>>;
	/** No two nearer than this. */
	spacing: number;
	/** Its clumps: the size of the noise that masks it, and how much of the ground the mask leaves (0 to 1). */
	clump: number;
	share: number;
	/** Its copies' size: from `size[0]` to `size[1]`, most of them small (`skew` above 1). */
	size: readonly [number, number];
	skew: number;
	/** How tall for how wide: a range, chosen for each copy. */
	tall: readonly [number, number];
	/** The ground's height it grows between, over the still sea. */
	high: readonly [number, number];
	/** The steepest slope it stands on (rise over run). */
	slope: number;
	/** How much room it needs from anything solid. */
	room: number;
	/** How far off it is drawn; it thins out over the last third of that. */
	far: number;
	/** Where it is drawn coarser, for the sculpted kinds: the ends of its first and second levels. */
	lods?: readonly [number, number];
	/** How far its top bends in the wind. */
	bend: number;
	/** Whether its nearest copies cast a shadow. */
	shadow: boolean;
	/** How much each copy's colour strays from its paint. */
	vary: number;
	/** How deep into the ground its foot is set, as a share of its height. */
	sink: number;
}

/** The kinds, nearest the ground first. */
export const KINDS: readonly Kind[] = [
	{ model: "grass", on: { [Cover.open]: 1, [Cover.wood]: 0.8, [Cover.sand]: 0.28, [Cover.rock]: 0.2 }, spacing: 0.15, clump: 2.2, share: 0.8, size: [0.16, 0.3], skew: 1, tall: [0.22, 0.42], high: [0.06, 99], slope: 1.3, room: 0.02, far: 17, lods: [5.5, 99], bend: 0.9, shadow: false, vary: 0.22, sink: 0.05 },
	{ model: "fern", on: { [Cover.wood]: 1, [Cover.open]: 0.2 }, spacing: 0.3, clump: 3, share: 0.6, size: [0.6, 1.1], skew: 1.3, tall: [0.8, 1.2], high: [0.15, 99], slope: 1, room: 0.05, far: 15, bend: 0.5, shadow: false, vary: 0.18, sink: 0 },
	{ model: "pebbles", on: { [Cover.rock]: 0.7, [Cover.sand]: 0.12, [Cover.open]: 0.05 }, spacing: 0.45, clump: 1.6, share: 0.5, size: [0.6, 1.3], skew: 1.5, tall: [0.8, 1.2], high: [0.02, 99], slope: 2, room: 0.05, far: 11, bend: 0, shadow: false, vary: 0.12, sink: 0.1 },
	{ model: "shrub", on: { [Cover.wood]: 0.55, [Cover.open]: 0.2, [Cover.sand]: 0.05 }, spacing: 0.75, clump: 4, share: 0.5, size: [0.16, 0.34], skew: 1.4, tall: [0.8, 1.25], high: [0.12, 99], slope: 0.9, room: 0.18, far: 28, lods: [6, 14], bend: 0.12, shadow: true, vary: 0.2, sink: 0.08 },
	{ model: "boulder", on: { [Cover.rock]: 1, [Cover.open]: 0.035, [Cover.wood]: 0.06, [Cover.sand]: 0.025 }, spacing: 0.7, clump: 3.5, share: 0.45, size: [0.08, 0.4], skew: 2.2, tall: [0.65, 1.15], high: [0.0, 99], slope: 2.5, room: 0.2, far: 32, lods: [7, 16], bend: 0, shadow: true, vary: 0.14, sink: 0.12 },
	{ model: "driftwood", on: { [Cover.sand]: 1 }, spacing: 2.2, clump: 5, share: 0.6, size: [0.22, 0.48], skew: 1.2, tall: [0.9, 1.2], high: [0.06, 0.4], slope: 0.6, room: 0.25, far: 26, lods: [6, 14], bend: 0, shadow: true, vary: 0.1, sink: 0.15 },
];

/** The side of a chunk, in metres. */
export const CHUNK = 4;
/** One copy as placed: where, which way, how big, its own colour, and a number that says how early it thins out. */
export const STRIDE = 10;
export type Placed = Float32Array;

const fract = (v: number) => v - Math.floor(v);
/** A small, fast, seeded generator (mulberry32): the same seed gives the same numbers on every machine. */
export const rng = (seed: number) => {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};
/** Mixes numbers into one seed. */
export const seedOf = (...parts: number[]) => {
	let h = 2166136261;
	for (const p of parts) {
		h = Math.imul(h ^ (Math.floor(p) | 0), 16777619);
		h ^= h >>> 13;
	}
	return h >>> 0;
};
/** A word (a sea's name) as a seed. */
export const seedOfWord = (word: string) => seedOf(...Array.from(word, (c) => c.charCodeAt(0)));
/** Smooth value noise over the ground, 0 to 1. */
export const noise2 = (x: number, z: number, seed: number) => {
	const [ix, iz] = [Math.floor(x), Math.floor(z)];
	const [fx, fz] = [x - ix, z - iz];
	const [ux, uz] = [fx * fx * (3 - 2 * fx), fz * fz * (3 - 2 * fz)];
	const c = (dx: number, dz: number) => fract(Math.sin((ix + dx) * 127.1 + (iz + dz) * 311.7 + seed * 0.013) * 43758.5453);
	const a = c(0, 0) + (c(1, 0) - c(0, 0)) * ux;
	const b = c(0, 1) + (c(1, 1) - c(0, 1)) * ux;
	return a + (b - a) * uz;
};
const smoothstep = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

/**
 * Points over a square, none nearer another than `spacing`: dart throwing over a grid of cells (Bridson's
 * acceleration), as many as the square holds at that spacing. Blue noise: even, with no rows to catch the eye.
 */
export const blueNoise = (seed: number, x0: number, z0: number, size: number, spacing: number) => {
	const random = rng(seed);
	const cell = spacing / Math.SQRT2;
	const side = Math.ceil(size / cell);
	const grid = new Int32Array(side * side).fill(-1);
	const points: number[] = [];
	const tries = Math.ceil((size * size) / (spacing * spacing)) * 3;
	for (let t = 0; t < tries; t++) {
		const [x, z] = [random() * size, random() * size];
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

/** A kind's paint on a sea: the colour each copy strays round. */
export type Palette = Record<Model, Rgb>;

/**
 * Places every kind in one chunk (`cx`, `cz` count chunks from the sea's middle): returns, for each kind, its copies
 * `STRIDE` numbers apiece: x, y, z, turn, width, height, r, g, b, and when it thins out (0 to 1).
 */
export const placeChunk = (ground: Ground, seed: number, cx: number, cz: number, palette: Palette, kinds: readonly Kind[] = KINDS, thin = 1): Placed[] => kinds.map((kind, n) => placeKind(ground, seed, cx, cz, palette, kind, n, thin));
/** Places one kind (the `n`th) in one chunk: see `placeChunk`. */
export const placeKind = (ground: Ground, seed: number, cx: number, cz: number, palette: Palette, kind: Kind, n: number, thin = 1): Placed => {
		const out: number[] = [];
		const spacing = kind.spacing * thin;
		const points = blueNoise(seedOf(seed, cx, cz, n), cx * CHUNK, cz * CHUNK, CHUNK, spacing);
		const random = rng(seedOf(seed, cz, cx, n, 7));
		const tint = palette[kind.model];
		for (let p = 0; p < points.length; p += 2) {
			const [x, z] = [points[p] ?? 0, points[p + 1] ?? 0];
			const [r0, r1, r2, r3, r4, r5] = [random(), random(), random(), random(), random(), random()];
			const thick = kind.on[ground.cover(x, z)] ?? 0;
			if (thick <= 0) continue;
			// Clumps: the mask's value against how much of the ground it leaves, softly, and the ground's own thickness.
			const mask = 0.7 * noise2(x / kind.clump, z / kind.clump, seed + n * 101) + 0.3 * noise2((x / kind.clump) * 3.1, (z / kind.clump) * 3.1, seed + n * 211);
			if (r0 > thick * smoothstep(1 - kind.share - 0.12, 1 - kind.share + 0.12, mask)) continue;
			const y = ground.height(x, z);
			if (y === null || y < kind.high[0] || y > kind.high[1]) continue;
			const e = 0.25;
			const slope = Math.max(Math.abs((ground.height(x + e, z) ?? y) - y), Math.abs((ground.height(x, z + e) ?? y) - y)) / e;
			if (slope > kind.slope) continue;
			if (kind.room > 0.03 && ground.blocked(x, z, kind.room)) continue;
			// Bigger where the mask is thickest: the middle of a clump stands highest.
			const s = (kind.size[0] + (kind.size[1] - kind.size[0]) * r1 ** kind.skew) * (0.8 + 0.4 * mask);
			const h = s * (kind.tall[0] + (kind.tall[1] - kind.tall[0]) * r2);
			const v = 1 + (r3 - 0.5) * 2 * kind.vary;
			const warm = (r4 - 0.5) * kind.vary;
			out.push(x, y - kind.sink * h, z, r5 * Math.PI * 2, s, h, tint[0] * v * (1 + warm), tint[1] * v, tint[2] * v * (1 - warm), random());
		}
		return new Float32Array(out);
};
/** Whether any of a chunk is ground anything grows on: looked at on a grid of five by five, so most of the open sea costs nothing. */
export const barren = (ground: Ground, cx: number, cz: number) => {
	for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) if (ground.cover((cx + i / 4) * CHUNK, (cz + j / 4) * CHUNK) !== Cover.none) return false;
	return true;
};

/** Whether a chunk of generated terrain is all open sea (looked at on a grid of five by five): nothing of the land's grows there. */
export const barrenTerrain = (terrain: Terrain, cx: number, cz: number) => {
	for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) if (terrain.sample((cx + i / 4) * CHUNK, (cz + j / 4) * CHUNK).height > -0.2) return false;
	return true;
};

/** How much of a kind is drawn at a distance: all of it near, thinning over the last third of its reach. */
export const kept = (kind: Kind, d: number, reach = 1) => 1 - smoothstep(kind.far * reach * 0.62, kind.far * reach, d);
/** Which of a kind's levels of detail a copy at a distance is drawn with. */
export const levelAt = (kind: Kind, d: number) => (!kind.lods ? 0 : d < kind.lods[0] ? 0 : d < kind.lods[1] ? 1 : 2);

// ---------------------------------------------------------------------------------------------------------------
// Drawing it.
// ---------------------------------------------------------------------------------------------------------------

/**
 * Many copies that stand still but bend in the wind: more the higher up a copy and the stronger the wind, in gusts
 * that run across the land. Each copy's own colour (`instanceColor`) multiplies its paint.
 */
const BENDING = `
attribute vec3 aTint;
uniform float uBend;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;
#include <batching_pars_vertex>
#ifdef USE_INSTANCING_INDIRECT
uniform highp sampler2D colorsTexture;
vec3 tintAt() {
	int size = textureSize(colorsTexture, 0).x;
	int j = int(instanceIndex);
	return texelFetch(colorsTexture, ivec2(j % size, j / size), 0).rgb;
}
#endif

void main() {
#include <batching_vertex>
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(position, 1.);
	vec3 root = m[3].xyz;
	float rise = max(position.y, 0.);
	float gust = .55 + .45 * sin(dot(root.xz, vec2(.43, .27)) - uTime * 1.9) * sin(root.x * .11 + root.z * .07 - uTime * .7);
	float push = uBend * rise * rise * length(m[1].xyz) * (.3 + uWind) * gust;
	w.x += push * (.8 + .25 * sin(uTime * 3.1 + root.z * 5.));
	w.z += push * .45 * cos(uTime * 2.3 + root.x * 4.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal);
	vec3 paint = aTint;
#ifdef USE_INSTANCING_INDIRECT
	paint *= tintAt();
#elif defined(USE_INSTANCING_COLOR)
	paint *= instanceColor;
#endif
	vTint = paint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

const fromProto = (proto: Proto) => {
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.BufferAttribute(proto.position, 3));
	geometry.setAttribute("normal", new THREE.BufferAttribute(proto.normal, 3));
	geometry.setAttribute("aTint", new THREE.BufferAttribute(proto.tint, 3));
	return geometry;
};
/**
 * A clump of grass a unit across and a unit tall: a dozen blades, each a bent ribbon of three joints, dark at the
 * root and pale at the tip, leaning out from the middle. Painted white-ish, so each copy takes its ground's green.
 */
export const grassClump = (count = 12, joints = 3) => {
	const position: number[] = [];
	const tint: number[] = [];
	const random = rng(91);
	for (let b = 0; b < count; b++) {
		const a = b * 2.4 + random() * 0.6;
		const r = 0.42 * Math.sqrt(random());
		const [ox, oz] = [r * Math.cos(a), r * Math.sin(a)];
		const tall = 0.55 + 0.45 * random();
		const lean = 0.25 + 0.35 * random();
		const w = 0.035 + 0.02 * random();
		// Across the blade, square to the way it leans.
		const [sx, sz] = [-Math.sin(a) * w, Math.cos(a) * w];
		const stations = (joints === 3 ? [0, 0.4, 0.75, 1] : [0, 0.55, 1]).map((t) => [ox + Math.cos(a) * lean * t * t * tall, tall * t, oz + Math.sin(a) * lean * t * t * tall, 1 - t * 0.85] as const);
		for (let j = 0; j + 1 < stations.length; j++) {
			const [p, q] = [stations[j] as readonly number[], stations[j + 1] as readonly number[]];
			const [pw, qw] = [p[3] ?? 1, q[3] ?? 1];
			const corners = [
				[(p[0] ?? 0) - sx * pw, p[1] ?? 0, (p[2] ?? 0) - sz * pw],
				[(p[0] ?? 0) + sx * pw, p[1] ?? 0, (p[2] ?? 0) + sz * pw],
				[(q[0] ?? 0) + sx * qw, q[1] ?? 0, (q[2] ?? 0) + sz * qw],
				[(q[0] ?? 0) - sx * qw, q[1] ?? 0, (q[2] ?? 0) - sz * qw],
			];
			for (const k of [0, 1, 2, 0, 2, 3]) position.push(...(corners[k] as number[]));
			const [lo, hi] = [0.45 + 0.55 * ((p[1] ?? 0) / tall), 0.45 + 0.55 * ((q[1] ?? 0) / tall)];
			for (const k of [0, 1, 2, 0, 2, 3]) {
				const l = k < 2 ? lo : hi;
				tint.push(l * 0.95, l, l * 0.85);
			}
		}
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	geometry.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
	geometry.computeVertexNormals();
	// Lit from above rather than from either face: a blade is thin, and it is the sky that lights a lawn.
	const normal = geometry.getAttribute("normal");
	for (let i = 0; i < normal.count; i++) normal.setXYZ(i, normal.getX(i) * 0.35, 1, normal.getZ(i) * 0.35);
	return geometry;
};

/** What a sea's land offers the scatter, and where it stands in the world. */
export interface ScatterSource {
	id: string;
	ground: Ground;
	palette: Palette;
	seed: number;
	/** The generated terrain under this land, when there is one: then the rules (`terrain/place.ts`) say what goes where. */
	terrain?: Terrain;
}

interface Layer {
	kind: Kind;
	meshes: InstancedMesh2[];
}

/**
 * Places one model's copies in one chunk by the ecological rules, in `placeKind`'s numbers: where its rule kinds'
 * niches are on the generated terrain, at the rules' sizes, with this kind's colour and height, and kept from what
 * blocks it. `thin` above 1 (phones) leaves out a share of them, the same ones every time.
 */
export const placeKindByRule = (terrain: Terrain, ground: Ground, cx: number, cz: number, palette: Palette, kind: Kind, thin = 1): Placed => {
	const kinds = scatterKinds(kind.model);
	if (!kinds.length) return new Float32Array(0);
	const out: number[] = [];
	const tint = palette[kind.model];
	const keep = 1 / (thin * thin);
	for (const p of placeIn(terrain, cx * CHUNK, cz * CHUNK, CHUNK, kinds)) {
		const random = rng(p.seed);
		const [r0, r1, r2, r3, r4] = [random(), random(), random(), random(), random()];
		if (r0 > keep) continue;
		if (kind.room > 0.03 && ground.blocked(p.x, p.z, kind.room)) continue;
		const h = p.scale * (kind.tall[0] + (kind.tall[1] - kind.tall[0]) * r1);
		const v = 1 + (r2 - 0.5) * 2 * kind.vary;
		const warm = (r3 - 0.5) * kind.vary;
		out.push(p.x, p.y - kind.sink * h, p.z, p.turn, p.scale, h, tint[0] * v * (1 + warm), tint[1] * v, tint[2] * v * (1 - warm), r4);
	}
	return new Float32Array(out);
};

/**
 * The scatter round the eye. `show` gives it a sea's land (or none), `place` where that land's middle is in the
 * scene, and it lays itself as the eye moves. `lite` (phones) lays it thinner and nearer.
 */
export const createScatter = (scene: TessellateScene, lite: boolean) => {
	const reach = lite ? 0.55 : 1;
	const thin = lite ? 1.4 : 1;
	const room = lite ? 0.45 : 1;
	let layers: Layer[] | null = null;
	let source: ScatterSource | null = null;
	let offset: readonly [number, number] = [0, 0];
	let laid: [number, number] = [1e9, 1e9];
	const cache = new Map<number, Placed[]>();
	const stats = { chunks: 0, copies: 0, triangles: 0, layMs: 0, sculptMs: 0, kinds: {} as Record<string, number>, ruled: false };
	const keyOf = (cx: number, cz: number) => (cx + 4096) * 8192 + cz + 4096;
	const white = new THREE.Color(1, 1, 1);

	/** Makes the models and their meshes, once the simplifier is ready. */
	const build = async () => {
		await sculptReady();
		const began = performance.now();
		const sculpted = sculptIsland(lite);
		stats.sculptMs = Math.round(performance.now() - began);
		const levelsOf = (model: Model): THREE.BufferGeometry[] => {
			// Grass further off is fewer, wider blades bent once: a fifth of the triangles of the near clumps.
			if (model === "grass") return [grassClump(), grassClump(6, 2)];
			if (model === "fern" || model === "pebbles") return [fromProto(flora(model, 1))];
			// The sculpted: each level from one of three variants, so the near ones are not all one rock.
			const variants = sculpted[model];
			return [0, 1, 2].map((level) => (variants[level % variants.length]?.levels[level] ?? variants[0]?.levels[level]) as THREE.BufferGeometry);
		};
		layers = KINDS.map((kind) => {
			const geometries = levelsOf(kind.model);
			const capacity = Math.round((kind.model === "grass" ? 9000 : kind.model === "fern" ? 2400 : 900) * room);
			const meshes = geometries.map((geometry, level) => {
				const material = scene.shader(BENDING, FRAGMENT, { uBend: { value: kind.bend } });
				// Only the nearest of what stands tall throws a shadow; grass and stones under foot do not.
				if (!kind.shadow || level > 0) delete material.userData.depth;
				// Each copy is culled against the view (and the sun's, for its shadow) every frame; the copies' colours are
				// read from the mesh's texture of them, which its twin for the sun shares through the same uniforms.
				const mesh = scene.adopt(new InstancedMesh2(geometry, material, { capacity, createEntities: false }));
				mesh.name = `scatter:${kind.model}:${level}`;
				mesh.setColorAt(0, white);
				material.uniforms.colorsTexture = { value: mesh.colorsTexture };
				mesh.visible = false;
				return mesh;
			});
			return { kind, meshes };
		});
		place(offset);
		laid = [1e9, 1e9];
	};
	// `?scatter=0` in the address leaves it out, to compare.
	if (!/[?&]scatter=0\b/.test((globalThis as { location?: Location }).location?.search ?? "")) void build();

	/** A chunk's copies of each kind, placed the first time they are within that kind's reach; empty for a chunk with nothing on it. */
	const EMPTY = new Float32Array(0);
	const chunkOf = (cx: number, cz: number, d: number, budget: { until: number; short: boolean }) => {
		if (!source) return null;
		const key = keyOf(cx, cz);
		let placed = cache.get(key);
		if (!placed) {
			placed = (source.terrain ? barrenTerrain(source.terrain, cx, cz) : barren(source.ground, cx, cz)) ? KINDS.map(() => EMPTY) : [];
			cache.set(key, placed);
		}
		for (let n = 0; n < KINDS.length; n++) {
			const kind = KINDS[n] as Kind;
			if (placed[n] || d > kind.far * reach) continue;
			// Placing is spread over frames: past the frame's share, the rest waits (nearest are placed first).
			if (performance.now() > budget.until) {
				budget.short = true;
				continue;
			}
			placed[n] = source.terrain ? placeKindByRule(source.terrain, source.ground, cx, cz, source.palette, kind, thin) : placeKind(source.ground, source.seed, cx, cz, source.palette, kind, n, thin);
		}
		return placed;
	};

	/** Lays every kind round a point in the sea's own metres. */
	const lay = (ex: number, ez: number) => {
		if (!layers || !source) return;
		const began = performance.now();
		laid = [ex, ez];
		const far = Math.max(...KINDS.map((kind) => kind.far)) * reach;
		const span = Math.ceil(far / CHUNK);
		const [ci, cj] = [Math.floor(ex / CHUNK), Math.floor(ez / CHUNK)];
		// Forget chunks well out of reach, so walking round an island does not fill the memory.
		for (const key of cache.keys()) {
			const [kx, kz] = [Math.floor(key / 8192) - 4096, (key % 8192) - 4096];
			if (Math.abs(kx - ci) > span + 3 || Math.abs(kz - cj) > span + 3) cache.delete(key);
		}
		const counts = layers.map((layer) => layer.meshes.map(() => 0));
		let [chunks, copies, triangles] = [0, 0, 0];
		const color = new THREE.Color();
		const matrix = new THREE.Matrix4();
		for (const layer of layers) for (const mesh of layer.meshes) mesh.clearInstances();
		// The chunks in reach, nearest first.
		const near: [number, number, number][] = [];
		for (let j = cj - span; j <= cj + span; j++) {
			for (let i = ci - span; i <= ci + span; i++) {
				const dx = Math.max(0, Math.abs((i + 0.5) * CHUNK - ex) - CHUNK / 2);
				const dz = Math.max(0, Math.abs((j + 0.5) * CHUNK - ez) - CHUNK / 2);
				const d = Math.hypot(dx, dz);
				if (d <= far) near.push([i, j, d]);
			}
		}
		near.sort((a, b) => a[2] - b[2]);
		const budget = { until: began + (lite ? 3 : 5), short: false };
		{
			for (const [i, j, d] of near) {
				const placed = chunkOf(i, j, d, budget);
				if (!placed) continue;
				chunks++;
				layers.forEach((layer, n) => {
					const list = placed[n];
					const count = counts[n];
					if (!list || !count) return;
					const { kind, meshes } = layer;
					for (let p = 0; p < list.length; p += STRIDE) {
						const [x, y, z] = [list[p] ?? 0, list[p + 1] ?? 0, list[p + 2] ?? 0];
						const d = Math.hypot(x - ex, z - ez);
						const keep = kept(kind, d, reach);
						if ((list[p + 9] ?? 1) >= keep) continue;
						const level = Math.min(levelAt(kind, d / reach), meshes.length - 1);
						const mesh = meshes[level] as InstancedMesh2;
						const at = count[level] ?? 0;
						if (at >= mesh.capacity) continue;
						// Grown up out of the ground toward the edge of its reach, so nothing pops into being.
						const grown = Math.min(1, 0.35 + keep);
						const [turn, s, h] = [list[p + 3] ?? 0, (list[p + 4] ?? 1) * grown, (list[p + 5] ?? 1) * grown];
						const [c, sn] = [Math.cos(turn), Math.sin(turn)];
						mesh.addInstances(1);
						mesh.setMatrixAt(at, matrix.set(c * s, 0, sn * s, x, 0, h, 0, y, -sn * s, 0, c * s, z, 0, 0, 0, 1));
						mesh.setColorAt(at, color.setRGB(list[p + 6] ?? 1, list[p + 7] ?? 1, list[p + 8] ?? 1));
						count[level] = at + 1;
					}
				});
			}
		}
		stats.kinds = {};
		layers.forEach((layer, n) => {
			let all = 0;
			layer.meshes.forEach((mesh, level) => {
				const count = counts[n]?.[level] ?? 0;
				mesh.visible = count > 0;
				all += count;
				triangles += (count * mesh.geometry.getAttribute("position").count) / 3;
			});
			stats.kinds[layer.kind.model] = all;
			copies += all;
		});
		Object.assign(stats, { chunks, copies, triangles: Math.round(triangles), layMs: Math.round((performance.now() - began) * 10) / 10, ruled: !!source.terrain });
		// What could not be placed in time is laid in the next frame, wherever the eye is then.
		if (budget.short) laid = [1e9, 1e9];
	};
	const hide = () => {
		for (const layer of layers ?? []) for (const mesh of layer.meshes) mesh.visible = false;
	};
	/** Where the shown land's middle is in the scene. */
	const place = (at: readonly [number, number]) => {
		offset = at;
		for (const layer of layers ?? []) for (const mesh of layer.meshes) mesh.position.set(at[0], 0, at[1]);
	};
	const unwatch = scene.watch((eye) => {
		if (!source || !layers) return;
		const [lx, lz] = [eye.x - offset[0], eye.z - offset[1]];
		const ground = source.ground.height(lx, lz) ?? 0;
		// From high in the air, or under the sea, the ground's small things are not seen.
		if (eye.under || eye.y - ground > 24 * reach) {
			if (laid[0] < 1e8) hide();
			laid = [1e9, 1e9];
			return;
		}
		if (Math.hypot(lx - laid[0], lz - laid[1]) > 1.2) lay(lx, lz);
	});
	// For the probes and the play tests: what is laid just now.
	/** What was drawn in the last frame, once each copy outside the view was left out: copies and triangles. */
	const drawn = () => {
		let [copies, triangles] = [0, 0];
		for (const layer of layers ?? []) {
			for (const mesh of layer.meshes) {
				if (!mesh.visible) continue;
				copies += mesh.count;
				triangles += (mesh.count * mesh.geometry.getAttribute("position").count) / 3;
			}
		}
		return { copies, triangles: Math.round(triangles) };
	};
	(globalThis as { __scatter?: () => unknown }).__scatter = () => ({ ...stats, drawn: drawn(), ready: layers !== null, source: source?.id ?? null });
	return {
		/** Shows a sea's land's scatter, or none. */
		show(next: ScatterSource | null) {
			// The source itself, not its id: a world of one sea has many lands of one id, each with its own ground.
			if (next === source) return;
			source = next;
			cache.clear();
			laid = [1e9, 1e9];
			hide();
		},
		place,
		/** Lays again what grows in a box of the shown land's own metres (ground dug there): only the chunks it touches. */
		redo(x0: number, z0: number, x1: number, z1: number) {
			for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) for (let cz = Math.floor(z0 / CHUNK); cz <= Math.floor(z1 / CHUNK); cz++) cache.delete(keyOf(cx, cz));
			laid = [1e9, 1e9];
		},
		stats: () => ({ ...stats, drawn: drawn(), ready: layers !== null, source: source?.id ?? null }),
		dispose() {
			unwatch();
			for (const layer of layers ?? []) {
				for (const mesh of layer.meshes) {
					scene.drop(mesh);
					mesh.dispose();
				}
			}
			layers = null;
		},
	};
};
export type Scatter = ReturnType<typeof createScatter>;
