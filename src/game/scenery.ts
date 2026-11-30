/**
 * Places: what lies round the water the town floats on. Open ocean has nothing; the others put land in view,
 * modelled from the same painted primitives as the buildings, and keep loose pontoons off it.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { box, cone, FRAGMENT, gable, LAMP, painted, post, type Rgb, STILL, taper, WINDOW } from "./shapes";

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

const SAND: Rgb = [0.86, 0.78, 0.58];
const GRASS: Rgb = [0.32, 0.52, 0.24];
const GRASS2: Rgb = [0.24, 0.42, 0.2];
const ROCK: Rgb = [0.5, 0.48, 0.45];
const SNOW: Rgb = [0.93, 0.94, 0.96];
const PINE: Rgb = [0.16, 0.36, 0.2];
const TRUNK: Rgb = [0.34, 0.24, 0.16];
const STONE: Rgb = [0.66, 0.66, 0.63];
const WALL: Rgb = [0.9, 0.86, 0.78];
const TILE: Rgb = [0.7, 0.3, 0.2];
const CONCRETE: Rgb = [0.6, 0.62, 0.64];
const DARK: Rgb = [0.14, 0.15, 0.17];
const RED: Rgb = [0.78, 0.18, 0.14];
const WHITE: Rgb = [0.94, 0.94, 0.92];
const YELLOW: Rgb = [0.92, 0.7, 0.12];

type Part = THREE.BufferGeometry;
const p = painted;

const mulberry = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

interface Mound {
	x: number;
	z: number;
	r: number;
	h: number;
}

/** A hill rising out of the water: faceted, sand at the shore, grass above, rock and snow on the heights. */
const mound = ({ x, z, r, h }: Mound, random: () => number, trees: number): Part[] => {
	const [rings, spokes] = [7, 18];
	const wobble = Array.from({ length: spokes }, () => 0.78 + random() * 0.44);
	const at = (ring: number, spoke: number) => {
		const t = ring / rings;
		const a = (spoke / spokes) * Math.PI * 2;
		const reach = r * t * (wobble[spoke % spokes] ?? 1);
		const rise = ring === rings ? -1.2 : h * (1 - t * t) ** 1.6 * (0.85 + random() * 0.3) + 0.05;
		return new THREE.Vector3(x + reach * Math.cos(a), rise, z + reach * Math.sin(a));
	};
	const grid = Array.from({ length: rings + 1 }, (_, ring) => Array.from({ length: spokes }, (_, spoke) => at(ring, spoke)));
	const position: number[] = [];
	const tint: number[] = [];
	const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
		const top = Math.max(a.y, b.y, c.y);
		const paint = top < 0.5 ? SAND : top > h * 0.72 && h > 14 ? SNOW : top > h * 0.5 && h > 7 ? ROCK : random() < 0.5 ? GRASS : GRASS2;
		for (const v of [a, b, c]) {
			position.push(v.x, v.y, v.z);
			tint.push(...paint);
		}
	};
	for (let ring = 0; ring < rings; ring++) {
		for (let spoke = 0; spoke < spokes; spoke++) {
			const next = (spoke + 1) % spokes;
			const [a, b, c, d] = [grid[ring]?.[spoke], grid[ring]?.[next], grid[ring + 1]?.[spoke], grid[ring + 1]?.[next]];
			if (!a || !b || !c || !d) continue;
			if (ring > 0) face(a, c, b);
			face(b, c, d);
		}
	}
	const land = new THREE.BufferGeometry();
	land.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	land.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
	land.computeVertexNormals();
	const parts: Part[] = [land];
	for (let n = 0; n < trees; n++) {
		const t = 0.15 + random() * 0.5;
		const a = random() * Math.PI * 2;
		const [tx, tz] = [x + r * t * Math.cos(a) * 0.85, z + r * t * Math.sin(a) * 0.85];
		const ground = h * (1 - t * t) ** 1.6 * 0.85;
		if (h > 7 && ground > h * 0.5) continue;
		const s = 0.8 + random() * 0.9;
		parts.push(p(post(0.08 * s, 0.5 * s, tx, ground + 0.25 * s, tz, 5), TRUNK), p(cone(0.5 * s, 1.1 * s, tx, ground + 0.95 * s, tz, 6), PINE), p(cone(0.36 * s, 0.9 * s, tx, ground + 1.55 * s, tz, 6), GRASS2));
	}
	return parts;
};

const cottage = (x: number, y: number, z: number, turn: number, s = 1): Part[] =>
	[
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
	].map((g) => g.rotateY(turn).translate(x, y, z));

const lighthouse = (x: number, y: number, z: number): Part[] => [
	p(post(1.0, 0.4, x, y + 0.1, z, 10), STONE),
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
	p(cone(0.56, 0.5, x, y + 5.2, z, 8), RED),
	p(post(0.03, 0.4, x, y + 5.6, z, 4), DARK),
];

/** A tower block: glass that lights up at night, banded with floors. */
const tower = (x: number, z: number, w: number, d: number, h: number, base: number): Part[] => {
	const parts: Part[] = [p(box(w, h, d, x, base + h / 2, z), WINDOW)];
	for (let y = 1.2; y < h; y += 1.2) parts.push(p(box(w + 0.06, 0.22, d + 0.06, x, base + y, z), CONCRETE));
	parts.push(p(box(w + 0.1, 0.25, d + 0.1, x, base + h + 0.12, z), DARK));
	for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(p(box(0.3, h, 0.3, x + (sx * w) / 2, base + h / 2, z + (sz * d) / 2), CONCRETE));
	return parts;
};

/** A length of flat land with a stone quay face along its near edge: `u` along the shore, `v` inland. */
const shore = (u0: number, u1: number, depth: number, height = 0.9): Part[] => [
	p(box(u1 - u0, height + 1.5, depth, (u0 + u1) / 2, (height - 1.5) / 2, depth / 2), GRASS),
	p(box(u1 - u0, height + 1.6, 0.8, (u0 + u1) / 2, (height - 1.4) / 2, 0.4), STONE),
	p(box(u1 - u0, 0.06, 2.4, (u0 + u1) / 2, height + 0.03, 2), CONCRETE),
];

interface Built {
	parts: Part[];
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
const mainland = (parts: Part[], inland: (u: number, v: number) => boolean): Built => {
	const [dx, dz] = [Math.cos(FAR), Math.sin(FAR)];
	return {
		parts,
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

const BUILDERS: Record<string, () => Built | null> = {
	ocean: () => null,
	islands: () => {
		const random = mulberry(41);
		const isles: Mound[] = [
			{ x: -62, z: -70, r: 24, h: 11 },
			{ x: -20, z: -108, r: 15, h: 6 },
			{ x: -104, z: -22, r: 18, h: 8 },
			{ x: 58, z: -74, r: 13, h: 5 },
			{ x: -88, z: 62, r: 12, h: 4.5 },
			{ x: 74, z: 86, r: 16, h: 7 },
			{ x: -30, z: -46, r: 7, h: 2.6 },
		];
		const parts = isles.flatMap((isle, n) => mound(isle, random, n === 6 ? 3 : Math.round(isle.r * 1.6)));
		parts.push(...lighthouse(-30, 2.2, -46), ...cottage(-58, 6.6, -62, 0.6, 1.3), ...cottage(-66, 6.2, -60, -0.4, 1.1), ...cottage(72, 4.4, 84, 1.2, 1.2));
		return { parts, turn: 0, at: [0, 0], blocked: (x, z) => isles.some((isle) => Math.hypot(x - isle.x, z - isle.z) < isle.r * 1.15 + 2) };
	},
	canal: () => {
		const random = mulberry(7);
		// Flat country with a canal cut through it to the sea, a lock, a bridge, and a village along its banks.
		const half = 8;
		const parts: Part[] = [...shore(-190, -half, 150), ...shore(half, 190, 150)];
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
		for (let n = 0; n < 70; n++) {
			const [u, v] = [(random() - 0.5) * 360, 14 + random() * 130];
			if (Math.abs(u) < half + 14) continue;
			const s = 1.2 + random() * 1.4;
			parts.push(p(post(0.1 * s, 0.7 * s, u, 0.9 + 0.35 * s, v, 5), TRUNK), p(cone(0.6 * s, 1.5 * s, u, 0.9 + 1.3 * s, v, 6), random() < 0.5 ? PINE : GRASS2));
		}
		return mainland(parts, (u, v) => v > -5 && (Math.abs(u) > half - 1.5 || v > 26));
	},
	coast: () => {
		const random = mulberry(1907);
		// A city on the far shore: a waterfront of towers, a beach, a pier with a light, cranes at the docks.
		const parts: Part[] = [...shore(-200, 200, 130, 1.1), p(box(60, 0.4, 9, -120, 0.25, -3.5), [0.86, 0.78, 0.58])];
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
		return mainland(parts, (_u, v) => v > -40);
	},
	lake: () => {
		const random = mulberry(88);
		// Hills all the way round, mountains behind them, and a village on the shore.
		const ring: Mound[] = [];
		for (let n = 0; n < 26; n++) {
			const a = (n / 26) * Math.PI * 2;
			const d = 138 + random() * 14;
			ring.push({ x: d * Math.cos(a), z: d * Math.sin(a), r: 30 + random() * 12, h: 7 + random() * 9 });
		}
		for (let n = 0; n < 12; n++) {
			const a = (n / 12) * Math.PI * 2 + 0.2;
			ring.push({ x: 215 * Math.cos(a), z: 215 * Math.sin(a), r: 60 + random() * 20, h: 26 + random() * 22 });
		}
		const parts = ring.flatMap((hill) => mound(hill, random, hill.h > 20 ? 0 : 26));
		const [vx, vz] = [Math.cos(FAR) * 112, Math.sin(FAR) * 112];
		for (let n = 0; n < 9; n++) parts.push(...cottage(vx + (random() - 0.5) * 26, 2.6 + random() * 1.5, vz + (random() - 0.5) * 20, random() * 6, 1.4));
		parts.push(p(box(2.4, 0.4, 14, vx + Math.cos(FAR) * -8, 0.5, vz + Math.sin(FAR) * -8).rotateY(0), TRUNK));
		return { parts, turn: 0, at: [0, 0], blocked: (x, z) => Math.hypot(x, z) > 104 };
	},
};

export const createScenery = (scene: TessellateScene) => {
	const material = scene.shader(STILL, FRAGMENT);
	let standing: THREE.Mesh | null = null;
	let blocked: (x: number, z: number) => boolean = () => false;
	let shown = "";
	let home: readonly [number, number] = [0, 0];
	return {
		/** Slides the land with the world under a town that has drifted `dx`, `dz`. */
		shift(dx: number, dz: number) {
			standing?.position.set(home[0] - dx, 0, home[1] - dz);
		},
		/** Puts a place's land in view; returns what keeps pontoons off it. */
		show(id: string) {
			if (id === shown) return blocked;
			shown = id;
			if (standing) {
				scene.drop(standing);
				standing.geometry.dispose();
				standing = null;
			}
			const built = (BUILDERS[id] ?? BUILDERS.ocean)?.() ?? null;
			blocked = built?.blocked ?? (() => false);
			if (built) {
				standing = scene.adopt(new THREE.Mesh(mergeGeometries(built.parts), material));
				standing.rotation.y = built.turn;
				home = built.at;
				standing.position.set(built.at[0], 0, built.at[1]);
			}
			return blocked;
		},
	};
};
