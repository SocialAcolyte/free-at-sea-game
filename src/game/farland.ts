/**
 * What is seen of the world far off: the land of every sea, out to the horizon and past where a sea's own land is built
 * (scenery.ts builds a sea only as it is neared), and a few sails and birds out on the water to give the distance its
 * size.
 *
 * Each sea's land is built once, off the main thread where it can be (farland.worker.ts), exactly as scenery.ts builds
 * it, and laid flat into a coarse square of heights seen from above (`rasterize`): its top and its paint, so the
 * trees are a dark band over the sand of the beach as they are close to. That square is made a sheet (`sheetOf`), and
 * every sea's sheet is drawn in one draw, kept on the GPU, each moved to where its sea lies. One first seen rises out of
 * the sea over a few seconds, deep in the haze.
 *
 * Where a sea's own land stands, the two are handed over point by point, by how far each lies from the eye (`HAND`):
 * the built land is drawn out to a band some way short of where it is built, the sheet past it, and across the band
 * each pixel is the one or the other by a fixed noise of the screen, the same in both (`fadeNear`), so the one goes
 * into the other with no point drawn twice and none left out. The land is built further off than the band, and let
 * go further off still, so it comes and goes wholly unseen.
 *
 * Far off the world falls away under the eye as a round one would (`dropOf`): past the horizon a sail's hull is lost
 * first and an island's beach before its hills. The sea itself stays flat, so what drops under it is hidden by it.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { FRAGMENT } from "./shapes";
import { type TerrainState, terrainState } from "./terrain/sea";

/** A sea's land seen from above in squares `cell` across, `n` a side, its middle the sea's: the top of each (-Infinity where there is none) and its paint. */
export interface Raster {
	cell: number;
	n: number;
	half: number;
	top: Float32Array;
	tint: Float32Array;
}
/** Faces as scenery.ts makes them: three corners each, in a sea's own metres, and a paint for each corner. */
export interface Faces3 {
	position: ArrayLike<number>;
	tint: ArrayLike<number>;
}
/** A sheet to draw: corners, which way each faces, paints, and the faces as three corners each. */
export interface Sheet {
	position: Float32Array;
	normal: Float32Array;
	tint: Float32Array;
	index: Uint32Array;
}

/** What lies lower than this is the water's (the land's flank going down to the seabed), not seen from far off. */
const WET = -0.4;
/** How far down the sheet's edge is taken past the waterline, so the shore meets the sea and no gap shows under it. */
export const SKIRT = -2.5;
/** Ground this high and up is land to stand on; lower, it is the sea's. */
const DRY = 0.02;

/**
 * Lays faces flat into a square of heights `half` each way of a sea's middle, in squares `cell` across: each square
 * keeps the highest face over its middle and that face's paint. A face too small to cover any square's middle (a
 * leaf, a post, a wall seen edge on) counts in the square its middle is in, at its top.
 */
export const rasterize = (parts: readonly Faces3[], half: number, cell: number): Raster => {
	const n = Math.max(1, Math.ceil((2 * half) / cell));
	const top = new Float32Array(n * n).fill(-Infinity);
	const tint = new Float32Array(n * n * 3);
	const put = (i: number, j: number, y: number, r: number, g: number, b: number) => {
		if (i < 0 || j < 0 || i >= n || j >= n) return;
		const k = j * n + i;
		if (!(y > (top[k] as number))) return;
		top[k] = y;
		tint[k * 3] = r;
		tint[k * 3 + 1] = g;
		tint[k * 3 + 2] = b;
	};
	// A square's middle at (i, j) is at -half + (i + .5) * cell.
	const index = (x: number) => (x + half) / cell - 0.5;
	for (const part of parts) {
		const p = part.position;
		const t = part.tint;
		for (let o = 0; o + 8 < p.length; o += 9) {
			const [ax, ay, az, bx, by, bz, cx, cy, cz] = [p[o]!, p[o + 1]!, p[o + 2]!, p[o + 3]!, p[o + 4]!, p[o + 5]!, p[o + 6]!, p[o + 7]!, p[o + 8]!];
			const high = Math.max(ay, by, cy);
			if (high < WET) continue;
			const r = (t[o]! + t[o + 3]! + t[o + 6]!) / 3;
			const g = (t[o + 1]! + t[o + 4]! + t[o + 7]!) / 3;
			const b = (t[o + 2]! + t[o + 5]! + t[o + 8]!) / 3;
			const i0 = Math.ceil(index(Math.min(ax, bx, cx)));
			const i1 = Math.floor(index(Math.max(ax, bx, cx)));
			const j0 = Math.ceil(index(Math.min(az, bz, cz)));
			const j1 = Math.floor(index(Math.max(az, bz, cz)));
			const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
			let hit = false;
			if (Math.abs(d) > 1e-6 && i1 >= i0 && j1 >= j0) {
				for (let j = j0; j <= j1; j++) {
					const z = -half + (j + 0.5) * cell;
					for (let i = i0; i <= i1; i++) {
						const x = -half + (i + 0.5) * cell;
						const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
						const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
						if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
						put(i, j, u * ay + v * by + (1 - u - v) * cy, r, g, b);
						hit = true;
					}
				}
			}
			if (!hit) put(Math.round(index((ax + bx + cx) / 3)), Math.round(index((az + bz + cz) / 3)), high, r, g, b);
		}
	}
	return { cell, n, half, top, tint };
};

/**
 * The square of heights made a sheet: a corner at each square's middle, and the faces between any four of which one
 * at least is dry land. A corner in the water is taken down under it (`SKIRT`) in the paint of the land beside it, so
 * the shore comes down into the sea where it really meets it. Open water makes nothing.
 */
export const sheetOf = (raster: Raster): Sheet => {
	const { n, cell, half, top, tint } = raster;
	const dry = (i: number, j: number) => i >= 0 && j >= 0 && i < n && j < n && (top[j * n + i] as number) > DRY;
	const corner = new Int32Array(n * n).fill(-1);
	const position: number[] = [];
	const paint: number[] = [];
	const index: number[] = [];
	const heightAt = (i: number, j: number) => (dry(i, j) ? (top[j * n + i] as number) : SKIRT);
	const cornerOf = (i: number, j: number) => {
		const k = j * n + i;
		const known = corner[k] as number;
		if (known >= 0) return known;
		let from = k;
		if (!dry(i, j)) {
			// The paint of the dry land beside it.
			for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) {
				if (dry(i + di, j + dj)) {
					from = (j + dj) * n + i + di;
					break;
				}
			}
		}
		const fresh = position.length / 3;
		corner[k] = fresh;
		position.push(-half + (i + 0.5) * cell, heightAt(i, j), -half + (j + 0.5) * cell);
		paint.push(tint[from * 3] as number, tint[from * 3 + 1] as number, tint[from * 3 + 2] as number);
		return fresh;
	};
	for (let j = 0; j + 1 < n; j++) {
		for (let i = 0; i + 1 < n; i++) {
			if (!dry(i, j) && !dry(i + 1, j) && !dry(i, j + 1) && !dry(i + 1, j + 1)) continue;
			const [a, b, c, d] = [cornerOf(i, j), cornerOf(i + 1, j), cornerOf(i, j + 1), cornerOf(i + 1, j + 1)];
			// Wound to face the sky (+y): a, c, b and b, c, d, with x across and z down the square.
			index.push(a, c, b, b, c, d);
		}
	}
	const normal = new Float32Array(position.length);
	for (let j = 0; j < n; j++) {
		for (let i = 0; i < n; i++) {
			const k = corner[j * n + i] as number;
			if (k < 0) continue;
			const dx = (heightAt(Math.min(i + 1, n - 1), j) - heightAt(Math.max(i - 1, 0), j)) / (2 * cell);
			const dz = (heightAt(i, Math.min(j + 1, n - 1)) - heightAt(i, Math.max(j - 1, 0))) / (2 * cell);
			const length = Math.hypot(dx, 1, dz);
			normal[k * 3] = -dx / length;
			normal[k * 3 + 1] = 1 / length;
			normal[k * 3 + 2] = -dz / length;
		}
	}
	return { position: new Float32Array(position), normal, tint: new Float32Array(paint), index: new Uint32Array(index) };
};

/**
 * How far the world has fallen away under the eye at `d` units off, for an eye `high` over the sea, on a world of
 * radius `planet`: nothing short of the horizon, and past it as a round world hides what lies beyond its rim.
 */
export const dropOf = (d: number, high: number, planet: number) => {
	const past = Math.max(0, d - Math.sqrt(2 * planet * Math.max(high, 0.2)));
	return (past * past) / (2 * planet);
};
/**
 * The world's radius in units (twelve metres each), for the fall-off: four times the Earth's, so that at the distances
 * a sea is seen across it shows (a hull lost at some 700 units, a beach at 600), as the real one would at sea scale.
 */
export const PLANET = 130_000;

/** Which sea to build next for the far view: the one whose land comes nearest the eye, of those not built yet. Null when none is wanted. */
export const nextFar = <T extends { x: number; z: number; reach: number }>(seas: readonly T[], x: number, z: number, wanted: (sea: T) => boolean, range = Infinity) => {
	let [best, least] = [null as T | null, range];
	for (const sea of seas) {
		if (!wanted(sea)) continue;
		const d = Math.hypot(sea.x - x, sea.z - z) - sea.reach;
		if (d < least) [best, least] = [sea, d];
	}
	return best;
};

const hash = (a: number, b: number, k: number) => {
	const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453;
	return v - Math.floor(v);
};
/** Sails: one to a square of the sea `SHIP_TILE` across at most; seen only between `SHIP_SEEN`'s two distances; a slow way through the water. */
export const SHIP_TILE = 900;
export const SHIP_SEEN = [380, 2300] as const;
const SHIP_SPEED = 0.55;
/**
 * The ship of square (`tx`, `tz`) of the sea at a moment, if there is one: where it is (atlas units), its heading, and
 * how much of it is shown (0 to 1): it fades in and out at the ends of its run across the square, so it never jumps.
 */
export const shipAt = (tx: number, tz: number, time: number) => {
	if (hash(tx, tz, 1) > 0.62) return null;
	const heading = hash(tx, tz, 2) * Math.PI * 2;
	const run = SHIP_TILE / SHIP_SPEED;
	const along = (hash(tx, tz, 3) * run + time) % run;
	const share = along / run;
	const [ox, oz] = [(tx + 0.2 + 0.6 * hash(tx, tz, 4)) * SHIP_TILE, (tz + 0.2 + 0.6 * hash(tx, tz, 5)) * SHIP_TILE];
	const go = (share - 0.5) * SHIP_TILE * 0.8;
	const shown = Math.min(1, share / 0.06, (1 - share) / 0.06);
	return { x: ox + Math.cos(heading) * go, z: oz + Math.sin(heading) * go, heading, shown };
};
/** How big a far sail is drawn at `d` units off: none near (it is never come up to), whole in the middle distance, none past the edge of sight. */
export const shipShown = (d: number) => Math.min(1, Math.max(0, (d - SHIP_SEEN[0]) / 120), Math.max(0, (SHIP_SEEN[1] - d) / 300));

// ── The hand-over ──

/**
 * The band (units over the water from the eye) across which a sea's own land gives way to its sheet: all the land's
 * short of the first, all the sheet's past the second. Short of where scenery.ts builds a sea's land (230 units off its
 * reach) with room for the eye to stand off the traveller, so land just built is wholly the sheet's yet.
 */
export const HAND = [140, 205] as const;
/** The band put out past anything drawn: all the land's, none of it the sheet's (while a standing sea has no sheet yet). */
const HAND_OFF = 1e5;
/** How far out the band starts when the hand-over is taken up, and how long it takes to come in to `HAND`. */
const HAND_SWEEP = [2400, 2.5] as const;
/** The band, shared by the sheet and every material of the land handed over to it (`fadeNear`). */
const handUniform: THREE.IUniform<THREE.Vector2> = { value: new THREE.Vector2(HAND_OFF, HAND_OFF + 1) };
/**
 * How much of a point is the far sheet's (0 to 1), by how far it lies over the water from the eye, and a threshold
 * for each pixel that the two compare it with: interleaved gradient noise, fixed to the screen, so a share of the band
 * is the same share of its pixels, evenly, and the land and the sheet take exactly the pixels the other leaves.
 */
const HAND_GLSL = `
uniform vec2 uFarHand;
float farHandShare(vec3 farHandP) {
	return smoothstep(uFarHand.x, uFarHand.y, length(farHandP.xz - cameraPosition.xz));
}
float farHandNoise() {
	return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
}`;
const MAIN = /void\s+main\s*\(\s*\)\s*\{/;
const faded = new WeakSet<THREE.ShaderMaterial>();
/**
 * A material of a sea's own land (scene.ts `shader`, whose fragment has `vWorld`) handed over to the far sheet: it
 * leaves to the sheet the pixels that are the sheet's (`HAND`). Once each; a material already drawn is made again.
 */
export const fadeNear = (material: THREE.ShaderMaterial) => {
	if (faded.has(material)) return material;
	if (!MAIN.test(material.fragmentShader)) throw new Error("farland.ts: no main() to hand the land over in");
	faded.add(material);
	material.uniforms = { ...material.uniforms, uFarHand: handUniform };
	material.fragmentShader = material.fragmentShader.replace(MAIN, `${HAND_GLSL}\nvoid main() {\n\tif (farHandNoise() < farHandShare(vWorld)) discard;`);
	material.needsUpdate = true;
	return material;
};

// ── Drawing ──

/** The most seas the one draw holds: each has a slot in `uShown`. */
const SLOTS = 32;
const DROP_GLSL = `
uniform float uPlanet;
float farDrop(vec3 w) {
	float past = max(length(w.xz - cameraPosition.xz) - sqrt(2. * uPlanet * max(cameraPosition.y, .2)), 0.);
	return past * past / (2. * uPlanet);
}`;
const LAND_VERTEX = `
attribute vec3 aTint;
attribute float aSea;
uniform vec4 uShown[${SLOTS / 4}];
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;
varying float vHand;
${DROP_GLSL}
void main() {
	int slot = int(aSea + .5);
	// How far it has risen, and 2 more where its own land stands and it is handed over to it.
	float shown = uShown[slot / 4][slot % 4];
	vHand = step(1.5, shown);
	shown -= 2. * vHand;
	vec4 w = modelMatrix * vec4(position, 1.);
	// Coming into view it rises out of the sea; put away it is not drawn at all.
	w.y = mix(${SKIRT.toFixed(1)} - 3., w.y, shown) - farDrop(w.xyz);
	vWorld = w.xyz;
	vNormal = normal;
	vTint = aTint;
	gl_Position = shown > 0. ? projectionMatrix * viewMatrix * w : vec4(2., 2., 2., 1.);
}`;
/** The sheet's fragment: where its own land stands, only the pixels the land leaves it (`fadeNear` takes the rest). */
const LAND_FRAGMENT = FRAGMENT.replace(MAIN, `varying float vHand;\n${HAND_GLSL}\nvoid main() {\n\tif (vHand > .5 && farHandNoise() >= farHandShare(vWorld)) discard;`);
const SHIP_VERTEX = `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;
${DROP_GLSL}
void main() {
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(position, 1.);
	w.y -= farDrop(w.xyz);
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;
const VEIL_VERTEX = `
varying vec3 vWorld;
void main() {
	vWorld = vec3(position.x + cameraPosition.x, 0.05, position.z + cameraPosition.z);
	gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`;
const VEIL_FRAGMENT = `
uniform float uFarPlane;
varying vec3 vWorld;
void main() {
	vec3 v = vWorld - cameraPosition;
	float d = length(v);
	// How far over the water the far plane reaches from this height. Only past where the swell has died away (the sea
	// is flat there, and the plane lies just over it), and only toward that reach: short of it the haze has the sea as
	// it always has.
	float reach = sqrt(max(uFarPlane * uFarPlane - cameraPosition.y * cameraPosition.y, 1.));
	float a = smoothstep(max(.55 * reach, 950.), .97 * reach, length(v.xz));
	gl_FragColor = vec4(grade(veil() + glow(v / d)), a);
}`;
const BIRD_VERTEX = `
attribute float aFlap;
uniform float uScale;
varying vec3 vWorld;
varying float vFlap;
void main() {
	vec4 w = modelMatrix * vec4(position, 1.);
	vWorld = w.xyz;
	vFlap = aFlap;
	vec4 v = viewMatrix * w;
	// A bird a metre and a half across (an eighth of a unit), and never less than a speck.
	gl_PointSize = clamp(.14 * uScale * projectionMatrix[1][1] / max(-v.z, 1.), 2., 9.);
	gl_Position = projectionMatrix * v;
}`;
const BIRD_FRAGMENT = `
varying vec3 vWorld;
varying float vFlap;
float wing(vec2 p, vec2 a, vec2 b) {
	vec2 pa = p - a, ba = b - a;
	float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
	return length(pa - ba * h);
}
void main() {
	vec2 p = vec2(gl_PointCoord.x, 1. - gl_PointCoord.y);
	vec2 body = vec2(.5, .45);
	float tip = .45 + .3 * vFlap;
	float d = min(wing(p, body, vec2(.06, tip)), wing(p, body, vec2(.94, tip)));
	vec3 col = vec3(.1, .11, .12) * (1. - .5 * uNight) + uSunCol * .04;
	// Drawn with what is seen through, so that the corners of its square cost the opaque picture nothing.
	gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1. - smoothstep(.06, .1, d));
}`;

/** A sail far off: a dark hull, a mast and two sails, some 30 m long and 40 m high; its paint, faces wound any way. */
const shipGeometry = () => {
	const position: number[] = [];
	const tint: number[] = [];
	const face = (a: number[], b: number[], c: number[], paint: readonly number[]) => {
		position.push(...a, ...b, ...c);
		tint.push(...paint, ...paint, ...paint);
	};
	const quad = (a: number[], b: number[], c: number[], d: number[], paint: readonly number[]) => {
		face(a, b, c, paint);
		face(a, c, d, paint);
	};
	const HULL = [0.16, 0.13, 0.11];
	const SAIL = [0.93, 0.9, 0.82];
	const SAIL2 = [0.86, 0.82, 0.74];
	const [l, w, h, deep] = [1.4, 0.32, 0.35, -0.5];
	// The hull: two sides and a deck, its bow drawn to a point.
	for (const s of [-1, 1]) {
		quad([-l, deep, s * w * 0.7], [l * 0.7, deep, s * w * 0.6], [l * 0.7, h, s * w], [-l, h, s * w], HULL);
		face([l * 0.7, deep, s * w * 0.6], [l * 1.15, h, 0], [l * 0.7, h, s * w], HULL);
	}
	quad([-l, h, -w], [l * 0.7, h, -w], [l * 0.7, h, w], [-l, h, w], HULL);
	// Two sails, square to the wind and a little bellied, each side painted.
	for (const [x, high, wide] of [
		[0.35, 3.3, 0.75],
		[-0.55, 2.7, 0.62],
	] as const) {
		quad([x, h + 0.25, -wide], [x + 0.12, h + 0.25, 0], [x + 0.12, high, 0], [x, high, -wide * 0.85], SAIL);
		quad([x + 0.12, h + 0.25, 0], [x, h + 0.25, wide], [x, high, wide * 0.85], [x + 0.12, high, 0], SAIL2);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	g.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
	g.computeVertexNormals();
	return g;
};

/** How far out the sea's disc reaches: its furthest corner. */
const rimOf = (disc: THREE.BufferGeometry) => {
	const at = disc.getAttribute("position");
	let most = 0;
	for (let k = 0; k < at.count; k++) most = Math.max(most, Math.hypot(at.getX(k), at.getZ(k)));
	return most;
};
/** A flat ring of the sea from the disc's rim out past any far plane, in rings that widen as they go. */
export const ringOf = (from: number, to = 12_000, spokes = 96) => {
	const radii = [from];
	while ((radii.at(-1) as number) < to) radii.push((radii.at(-1) as number) * 1.35);
	const position: number[] = [];
	const index: number[] = [];
	for (const r of radii) for (let s = 0; s < spokes; s++) position.push(Math.cos((s / spokes) * Math.PI * 2) * r, 0, Math.sin((s / spokes) * Math.PI * 2) * r);
	for (let r = 0; r + 1 < radii.length; r++) {
		for (let s = 0; s < spokes; s++) {
			const [a, b, c, d] = [r * spokes + s, r * spokes + ((s + 1) % spokes), (r + 1) * spokes + s, (r + 1) * spokes + ((s + 1) % spokes)];
			index.push(a, b, c, b, d, c);
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	g.setIndex(index);
	return g;
};
/** A sea as the far view knows it: where its middle lies on the atlas, which land it has, and how far that reaches. */
export interface FarSea {
	key: object;
	id: string;
	x: number;
	z: number;
	reach: number;
}
export interface FarOptions {
	lite: boolean;
	/** Every sea with land, where it lies on the atlas. */
	seas: () => readonly FarSea[];
	/** Whether a sea's own land is standing (scenery.ts has built it), so its far sheet is put away. */
	standing: (key: object) => boolean;
	/** Where the scene's own (0, 0) lies on the atlas just now: the world's middle and how far the town has drifted. */
	atlas: () => readonly [number, number];
	/** Builds a sea's faces where there is no worker to: on the main thread, a moment's work. */
	faces: (id: string) => Faces3[];
	/** Whether a far sail may be at a point of the atlas: not on any sea's land. */
	open: (x: number, z: number) => boolean;
	/** The materials the standing land is drawn in, each handed over to the sheet (`fadeNear`) as it is first seen; null for one not made yet. */
	near?: () => readonly (THREE.ShaderMaterial | null | undefined)[];
}

/** What has been made of each sea's land, kept for every game after: the same land makes the same sheet. Keyed by the sea's id and the terrain it was built on (`landKey`). */
const made = new Map<string, Sheet>();
const asked = new Set<string>();
/** Seas the worker could not make: made on the main thread instead, once. */
const failed = new Set<string>();
/** Seas that could not be made anywhere: not asked again. */
const broken = new Set<string>();
let worker: Worker | null | undefined;
const waiting = new Set<(id: string) => void>();
/**
 * What the worker is asked: a sea's land (`key` is what it is kept by), at what grain and how far round, and the
 * terrain the page builds on (generated or not, and on which atlas), which the worker cannot read for itself: its own
 * address is not the page's.
 */
export interface FarAsk {
	key: string;
	id: string;
	cell: number;
	half: number;
	terrain: TerrainState;
}
/** What it answers: the sheet, or null where it could not be made. */
export interface FarAnswer {
	key: string;
	sheet: Sheet | null;
}
/** What a sea's sheet is kept by: its id and the terrain it is built on. */
const landKey = (id: string, terrain: string) => `${id}|${terrain}`;
/** The worker given up: whatever it was asked and has not made is asked again, on the main thread. */
const retire = () => {
	worker?.terminate();
	worker = null;
	for (const id of [...asked]) if (!made.has(id)) asked.delete(id);
	failed.clear();
};
/** The worker that builds seas' land off the main thread; null where one cannot be had (and the work is done on it). */
const workerOf = () => {
	if (worker !== undefined) return worker;
	try {
		worker = typeof Worker === "function" ? new Worker(new URL("./farland.worker.ts", import.meta.url), { type: "module" }) : null;
	} catch {
		worker = null;
	}
	worker?.addEventListener("message", (event: MessageEvent<FarAnswer>) => {
		const { key, sheet } = event.data;
		if (sheet) made.set(key, sheet);
		else failed.add(key);
		for (const told of waiting) told(key);
	});
	// Could not be started (a page served without it).
	worker?.addEventListener("error", retire);
	return worker;
};
/** A sea's land at the far view's grain: three units a square, five on a phone. */
export const cellFor = (lite: boolean) => (lite ? 5 : 3);
/** How far round a sea's middle its sheet is laid: its land's reach and a margin for what stands off it. */
export const halfFor = (reach: number) => reach + 30;

export const createFarLand = (scene: TessellateScene, options: FarOptions) => {
	const { lite } = options;
	const cell = cellFor(lite);
	const shown = new Float32Array(SLOTS);
	const uniforms = { uShown: { value: Array.from({ length: SLOTS / 4 }, () => new THREE.Vector4()) }, uPlanet: { value: PLANET }, uFarHand: handUniform };
	const look = scene.plain(LAND_VERTEX, LAND_FRAGMENT, { uniforms: { ...(scene.plain("void main(){}", "void main(){}").uniforms as Record<string, THREE.IUniform>), ...uniforms }, side: THREE.DoubleSide });
	const land = scene.adopt(new THREE.Mesh(new THREE.BufferGeometry(), look));
	land.name = "farland";
	land.visible = false;
	/** The seas in the one draw, slot by slot, and where its (0, 0) lay on the atlas when it was laid. */
	let slots: FarSea[] = [];
	/** Each sea in the draw's slot, by its key. */
	const slotOf = new Map<object, number>();
	let dirty = true;
	const rise = new Map<object, number>();

	/** Every sea built so far laid into the one draw, each where it lies on the atlas. */
	const relay = (seas: readonly FarSea[]) => {
		slots = seas.filter((sea) => made.has(keyOf(sea))).slice(0, SLOTS);
		slotOf.clear();
		slots.forEach((sea, s) => slotOf.set(sea.key, s));
		const parts = slots.map((sea) => made.get(keyOf(sea)) as Sheet);
		const count = parts.reduce((sum, sheet) => sum + sheet.position.length / 3, 0);
		const position = new Float32Array(count * 3);
		const normal = new Float32Array(count * 3);
		const tint = new Float32Array(count * 3);
		const slot = new Float32Array(count);
		const index = new Uint32Array(parts.reduce((sum, sheet) => sum + sheet.index.length, 0));
		let [v, f] = [0, 0];
		parts.forEach((sheet, s) => {
			const sea = slots[s] as FarSea;
			const corners = sheet.position.length / 3;
			for (let k = 0; k < corners; k++) {
				position[(v + k) * 3] = (sheet.position[k * 3] as number) + sea.x;
				position[(v + k) * 3 + 1] = sheet.position[k * 3 + 1] as number;
				position[(v + k) * 3 + 2] = (sheet.position[k * 3 + 2] as number) + sea.z;
			}
			normal.set(sheet.normal, v * 3);
			tint.set(sheet.tint, v * 3);
			slot.fill(s, v, v + corners);
			for (let k = 0; k < sheet.index.length; k++) index[f + k] = (sheet.index[k] as number) + v;
			v += corners;
			f += sheet.index.length;
		});
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.BufferAttribute(position, 3));
		g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
		g.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
		g.setAttribute("aSea", new THREE.BufferAttribute(slot, 1));
		g.setIndex(new THREE.BufferAttribute(index, 1));
		land.geometry.dispose();
		land.geometry = g;
		land.visible = slots.length > 0;
		for (const sea of slots) if (!rise.has(sea.key)) rise.set(sea.key, 0);
	};
	const onMade = () => {
		dirty = true;
	};
	waiting.add(onMade);

	// ── The sea out to the horizon ──
	// The sea's own disc (scene.ts) goes with the eye but ends some way off (a phone's sooner); from high up its rim is a
	// hard edge against the sky under the horizon. A ring of the same water carries it on to past the far plane, flat
	// (the swell is gone by the disc's rim), so the sea runs into the haze at the horizon as it does at sea level.
	const sea = land.parent?.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh && ((child.material as THREE.ShaderMaterial).vertexShader as string | undefined)?.includes("position.xz + uSeaCentre") === true) ?? null;
	const outer = sea ? scene.adopt(new THREE.Mesh(ringOf(rimOf(sea.geometry)), sea.material)) : null;
	if (outer) outer.name = "farsea";
	// And before the far plane cuts it off, the sea goes into the colour of the air under the horizon, as the sky has it
	// there: from high up the edge of what is drawn is not a line across the picture. Pushed toward the eye in depth
	// (polygon offset), as it lies on the water and the depth far off is coarse.
	const veilLook = scene.plain(VEIL_VERTEX, VEIL_FRAGMENT, { uniforms: { ...(look.uniforms as Record<string, THREE.IUniform>), uFarPlane: { value: 4000 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
	const veil = scene.adopt(new THREE.Mesh(ringOf(950, 12_000, 64), veilLook));
	veil.name = "farveil";
	veil.renderOrder = 6;

	// ── Sails far off, and birds ──
	const shipLook = scene.plain(SHIP_VERTEX, FRAGMENT, { uniforms: { ...(look.uniforms as Record<string, THREE.IUniform>) }, side: THREE.DoubleSide });
	const SHIPS = 25;
	const ships = scene.adopt(new THREE.InstancedMesh(shipGeometry(), shipLook, SHIPS));
	ships.name = "farships";
	ships.count = 0;
	const BIRDS = lite ? 30 : 48;
	const birdAt = new Float32Array(BIRDS * 3);
	const flap = new Float32Array(BIRDS);
	const birdGeometry = new THREE.BufferGeometry();
	birdGeometry.setAttribute("position", new THREE.BufferAttribute(birdAt, 3).setUsage(THREE.DynamicDrawUsage));
	birdGeometry.setAttribute("aFlap", new THREE.BufferAttribute(flap, 1).setUsage(THREE.DynamicDrawUsage));
	const birdLook = scene.plain(BIRD_VERTEX, BIRD_FRAGMENT, { uniforms: { ...(look.uniforms as Record<string, THREE.IUniform>), uScale: { value: 800 } }, transparent: true, depthWrite: false });
	const birds = scene.adopt(new THREE.Points(birdGeometry, birdLook));
	birds.name = "farbirds";
	const [placing, turn, up, size, at] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3()];
	let lastBuilt = -Infinity;
	let frames = 0;
	/** How far the hand-over has been taken up (0 to 1): the band comes in from `HAND_SWEEP` as it goes to 1. */
	let hand = 0;
	let lastTick = performance.now();
	/** For the probe: the band held where it is asked, or null for the game's own. */
	let handHeld: readonly [number, number] | null = null;
	/** The seas as last read, kept while they stay the same (read again every few frames, and when the world's middle moves). */
	let seas: readonly FarSea[] = [];
	let seasAt: readonly [number, number] = [NaN, NaN];
	/** The terrain the page builds on, as last read, and what it is kept by. */
	let terrain = terrainState();
	let terrainKey = JSON.stringify(terrain);
	const keyOf = (sea: FarSea) => landKey(sea.id, terrainKey);
	const reread = (atlas: readonly [number, number]) => {
		const fresh = options.seas();
		seasAt = atlas;
		const now = terrainState();
		const nowKey = JSON.stringify(now);
		const same = nowKey === terrainKey && fresh.length === seas.length && fresh.every((sea, k) => {
			const was = seas[k] as FarSea;
			return sea.key === was.key && sea.id === was.id && sea.x === was.x && sea.z === was.z && sea.reach === was.reach;
		});
		if (same) return;
		// Another atlas (a world laid out from another seed): laid again where its seas lie, and not handed over until its
		// own land is known to be standing.
		seas = fresh;
		[terrain, terrainKey] = [now, nowKey];
		dirty = true;
		hand = 0;
	};

	let off = false;
	const tick = (sees: { x: number; y: number; z: number; under: boolean }) => {
		frames++;
		if (outer && sea) outer.renderOrder = sea.renderOrder;
		veilLook.uniforms.uFarPlane!.value = scene.camera.far;
		const atlas = options.atlas();
		if (frames % 8 === 1 || atlas[0] !== seasAt[0] || atlas[1] !== seasAt[1]) reread(atlas);
		const now = performance.now();
		const time = now / 1000;
		// The next sea to make, nearest first: off the main thread as soon as asked, on it one now and then.
		const [ex, ez] = [sees.x + atlas[0], sees.z + atlas[1]];
		const builder = workerOf();
		if (builder) {
			for (const sea of seas) {
				const key = keyOf(sea);
				if (asked.has(key)) continue;
				asked.add(key);
				builder.postMessage({ key, id: sea.id, cell, half: halfFor(sea.reach), terrain } satisfies FarAsk);
			}
		}
		// On the main thread, one now and then: every sea where there is no worker, and those the worker could not make.
		if ((!builder || failed.size) && frames > 30 && now - lastBuilt > 1500) {
			const next = nextFar(seas, ex, ez, (sea) => !made.has(keyOf(sea)) && !broken.has(keyOf(sea)) && (builder ? failed.has(keyOf(sea)) : !asked.has(keyOf(sea))), 3000);
			if (next) {
				const key = keyOf(next);
				asked.add(key);
				failed.delete(key);
				try {
					made.set(key, sheetOf(rasterize(options.faces(next.id), halfFor(next.reach), cell)));
				} catch {
					broken.add(key);
				}
				lastBuilt = performance.now();
				dirty = true;
			}
		}
		// Laid round the atlas's own middle, and moved as a whole to where that lies in the scene.
		if (dirty) {
			relay(seas);
			dirty = false;
		}
		land.position.set(-atlas[0], 0, -atlas[1]);
		land.updateMatrixWorld();
		// The land of the seas standing handed over to their sheets, once every one of them has its sheet in the draw: till
		// then (a sea come to before its sheet is made) the land is drawn to the horizon and the sheets of those put away.
		for (const material of options.near?.() ?? []) if (material) fadeNear(material);
		const dt = Math.min(0.25, (now - lastTick) / 1000);
		lastTick = now;
		const ready = !off && !!options.near && seas.every((sea) => slotOf.has(sea.key) || !options.standing(sea.key));
		hand = ready ? Math.min(1, hand + dt / HAND_SWEEP[1]) : 0;
		const sweep = HAND_SWEEP[0] * (1 - hand) ** 3;
		handUniform.value.set(...(handHeld ?? (hand > 0 ? [HAND[0] + sweep, HAND[1] + sweep] : [HAND_OFF, HAND_OFF + 1])));
		// Each sea's sheet shown, one first seen rising from the sea; where its own land stands, handed over to it (or put
		// away while the hand-over is not taken up).
		slots.forEach((sea, s) => {
			const standing = options.standing(sea.key);
			let r = rise.get(sea.key) ?? 0;
			if (!standing) {
				r = Math.min(1, r + 1 / 150);
				rise.set(sea.key, r);
			} else rise.set(sea.key, 1);
			shown[s] = standing ? (hand > 0 ? 3 : 0) : r * r * (3 - 2 * r);
		});
		for (let s = 0; s < SLOTS / 4; s++) uniforms.uShown.value[s]?.set(shown[s * 4] ?? 0, shown[s * 4 + 1] ?? 0, shown[s * 4 + 2] ?? 0, shown[s * 4 + 3] ?? 0);

		// Sails: in the squares round the eye, each where its run has got to, kept off the land.
		const [tx0, tz0] = [Math.floor(ex / SHIP_TILE), Math.floor(ez / SHIP_TILE)];
		let count = 0;
		for (let dz = -2; dz <= 2 && !sees.under; dz++) {
			for (let dx = -2; dx <= 2; dx++) {
				const ship = shipAt(tx0 + dx, tz0 + dz, time);
				if (!ship || !options.open(ship.x, ship.z)) continue;
				const d = Math.hypot(ship.x - ex, ship.z - ez);
				const s = ship.shown * shipShown(d);
				if (s <= 0.01) continue;
				// A little bigger than life the further off, so that one at the edge of sight is still a speck.
				const k = s * (1 + d / 1400);
				placing.compose(at.set(ship.x - atlas[0], 0, ship.z - atlas[1]), turn.setFromAxisAngle(up, -ship.heading), size.set(k, k, k));
				ships.setMatrixAt(count++, placing);
			}
		}
		ships.count = off ? 0 : count;
		ships.instanceMatrix.needsUpdate = true;

		// Birds: a few flocks wheeling out over the water some way off, each over its own square of the sea.
		const FLOCK = 300;
		const per = 8;
		const [fx0, fz0] = [Math.floor(ex / FLOCK), Math.floor(ez / FLOCK)];
		let b = 0;
		for (let dz = -1; dz <= 1 && b < BIRDS; dz++) {
			for (let dx = -1; dx <= 1 && b < BIRDS; dx++) {
				const [qx, qz] = [fx0 + dx, fz0 + dz];
				if (hash(qx, qz, 7) > 0.5) continue;
				const [cx, cz] = [(qx + 0.5) * FLOCK + Math.sin(time * 0.02 + qx) * 60, (qz + 0.5) * FLOCK + Math.cos(time * 0.017 + qz) * 60];
				const d = Math.hypot(cx - ex, cz - ez);
				// Only where they are specks: not close by, where the near birds are, nor past where one could be seen.
				if (d < 70 || d > 420 || sees.under) continue;
				for (let k = 0; k < per && b < BIRDS; k++, b++) {
					const a = time * (0.12 + 0.05 * hash(qx, k, 8)) * (k % 2 ? 1 : -1) + k * 2.1;
					const r = 6 + 10 * hash(qz, k, 9);
					birdAt[b * 3] = cx + Math.cos(a) * r - atlas[0];
					birdAt[b * 3 + 1] = 4 + 6 * hash(qx + qz, k, 10) + Math.sin(time * 0.3 + k) * 1.5;
					birdAt[b * 3 + 2] = cz + Math.sin(a) * r - atlas[1];
					flap[b] = Math.sin(time * (5 + hash(k, qx, 11) * 2) + k) > 0.2 ? -0.6 : 0.4;
				}
			}
		}
		birdGeometry.setDrawRange(0, b);
		(birdGeometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
		(birdGeometry.getAttribute("aFlap") as THREE.BufferAttribute).needsUpdate = true;
		birds.visible = b > 0 && !off;
		land.visible = slots.length > 0 && !off;
		veil.visible = !sees.under && !off;
		if (outer && sea) outer.visible = sea.visible && !off;
		// Half the picture's height in pixels, which with the lens's own scale makes a bird's size on the screen.
		birdLook.uniforms.uScale!.value = typeof innerHeight === "number" ? 0.5 * innerHeight * Math.min(2, devicePixelRatio || 1) : 400;
	};
	const unwatch = scene.watch(tick);
	return {
		/** For tests and the probe: how many seas are made and waiting, and what the one draw holds. */
		info: () => ({
			seas: seas.length,
			made: seas.filter((sea) => made.has(keyOf(sea))).length,
			waiting: seas.filter((sea) => !made.has(keyOf(sea))).length,
			slots: slots.map((sea, s) => ({ id: sea.id, shown: Math.round(((shown[s] ?? 0) % 2) * 100) / 100, handed: (shown[s] ?? 0) > 1.5 })),
			/** The band the land is handed over across just now, units from the eye. */
			hand: [Math.round(handUniform.value.x), Math.round(handUniform.value.y)],
			triangles: (land.geometry.index?.count ?? 0) / 3,
			ships: ships.count,
			birds: birdGeometry.drawRange.count === Infinity ? 0 : birdGeometry.drawRange.count,
			worker: !!worker,
			cell,
		}),
		/** For tests and the probe: the whole far view left out (and put back), to weigh what it costs. */
		hide(hidden: boolean) {
			off = hidden;
		},
		/** For the probe: the hand-over band held at `[from, to]` units from the eye (`[0, 1]` for all the sheet's; null gives it back). */
		holdHand(band: readonly [number, number] | null) {
			handHeld = band;
		},
		dispose() {
			unwatch();
			waiting.delete(onMade);
			// The land is no longer handed over to anything.
			handUniform.value.set(HAND_OFF, HAND_OFF + 1);
			if (outer) {
				scene.drop(outer);
				outer.geometry.dispose();
			}
			for (const object of [land, ships, birds, veil]) {
				scene.drop(object);
				(object as THREE.Mesh).geometry.dispose();
			}
			// The ring wears the sea's own material, which is the scene's to keep.
			for (const material of [look, shipLook, birdLook, veilLook]) material.dispose();
			ships.dispose();
		},
	};
};
