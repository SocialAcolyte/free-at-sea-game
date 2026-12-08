/**
 * What grows and lies on the land: trees for each climate, undergrowth, boulders, what the tide leaves on a beach, and
 * what people left behind. Each is modelled once, round the origin with its foot at y = 0, in the world's metres (a
 * person stands 0.13 tall), and then stamped many times into one `Batch`, so a whole island is a single mesh.
 */
import * as THREE from "three";
import { beam, box, painted, type Rgb, shade, type Xyz } from "./shapes";

type Part = THREE.BufferGeometry;
const p = painted;
const TAU = Math.PI * 2;

/** A model ready to stamp: flat-shaded triangles, three corners each. */
export interface Proto {
	position: Float32Array;
	normal: Float32Array;
	tint: Float32Array;
}

const hash = (n: number) => {
	const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return v - Math.floor(v);
};

/** Merges painted parts into one model with a flat face normal on every triangle; faces that look down are darkened by `under`, as leaves shade what is below them. */
export const proto = (parts: Part[], under = 1): Proto => {
	const count = parts.reduce((sum, g) => sum + g.getAttribute("position").count, 0);
	const [position, normal, tint] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3)];
	let o = 0;
	for (const g of parts) {
		const flat = g.index ? g.toNonIndexed() : g;
		position.set(flat.getAttribute("position").array as Float32Array, o);
		tint.set(flat.getAttribute("aTint").array as Float32Array, o);
		o += flat.getAttribute("position").count * 3;
	}
	for (let i = 0; i < count * 3; i += 9) {
		const [ax, ay, az, bx, by, bz, cx, cy, cz] = [position[i] ?? 0, position[i + 1] ?? 0, position[i + 2] ?? 0, position[i + 3] ?? 0, position[i + 4] ?? 0, position[i + 5] ?? 0, position[i + 6] ?? 0, position[i + 7] ?? 0, position[i + 8] ?? 0];
		let [nx, ny, nz] = [(by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)];
		const length = Math.hypot(nx, ny, nz) || 1;
		[nx, ny, nz] = [nx / length, ny / length, nz / length];
		const dim = ny < -0.15 ? under : 1;
		for (let k = 0; k < 9; k += 3) {
			normal[i + k] = nx;
			normal[i + k + 1] = ny;
			normal[i + k + 2] = nz;
			if (dim !== 1) for (let c = 0; c < 3; c++) tint[i + k + c] = (tint[i + k + c] ?? 0) * dim;
		}
	}
	return { position, normal, tint };
};

/** Triangles gathered into one mesh: land laid a face at a time, and models stamped onto it. */
export class Batch {
	private position = new Float32Array(9 * 4096);
	private normal = new Float32Array(9 * 4096);
	private tint = new Float32Array(9 * 4096);
	private used = 0;
	private readonly normalMatrix = new THREE.Matrix3();
	private readonly matrix = new THREE.Matrix4();
	private readonly turnTo = new THREE.Quaternion();
	private readonly scaleTo = new THREE.Vector3();
	private readonly moveTo = new THREE.Vector3();
	private static readonly UP = new THREE.Vector3(0, 1, 0);

	get triangles() {
		return this.used / 9;
	}
	private room(more: number) {
		if (this.used + more <= this.position.length) return;
		const size = Math.max(this.position.length * 2, this.used + more);
		for (const key of ["position", "normal", "tint"] as const) {
			const grown = new Float32Array(size);
			grown.set(this[key].subarray(0, this.used));
			this[key] = grown;
		}
	}
	/** One face in one paint. With `up`, it is wound so that it faces the sky. */
	tri(a: Xyz, b: Xyz, c: Xyz, paint: Rgb, up = false) {
		let [nx, ny, nz] = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
		const length = Math.hypot(nx, ny, nz) || 1;
		[nx, ny, nz] = [nx / length, ny / length, nz / length];
		const flip = up && ny < 0;
		if (flip) [nx, ny, nz] = [-nx, -ny, -nz];
		this.room(9);
		const corners = flip ? [a, c, b] : [a, b, c];
		for (const corner of corners) {
			this.position.set(corner, this.used);
			this.normal.set([nx, ny, nz], this.used);
			this.tint.set(paint, this.used);
			this.used += 3;
		}
	}
	/** Stamps a model through a matrix; `tone` multiplies its paint. */
	add(model: Proto, matrix: THREE.Matrix4, tone: Rgb | number = 1) {
		const count = model.position.length;
		this.room(count);
		const e = matrix.elements;
		const n = this.normalMatrix.getNormalMatrix(matrix).elements;
		const [tr, tg, tb] = typeof tone === "number" ? [tone, tone, tone] : tone;
		const [from, normals, tints, o] = [model.position, model.normal, model.tint, this.used];
		for (let i = 0; i < count; i += 3) {
			const [x, y, z] = [from[i] ?? 0, from[i + 1] ?? 0, from[i + 2] ?? 0];
			this.position[o + i] = (e[0] ?? 0) * x + (e[4] ?? 0) * y + (e[8] ?? 0) * z + (e[12] ?? 0);
			this.position[o + i + 1] = (e[1] ?? 0) * x + (e[5] ?? 0) * y + (e[9] ?? 0) * z + (e[13] ?? 0);
			this.position[o + i + 2] = (e[2] ?? 0) * x + (e[6] ?? 0) * y + (e[10] ?? 0) * z + (e[14] ?? 0);
			const [ax, ay, az] = [normals[i] ?? 0, normals[i + 1] ?? 0, normals[i + 2] ?? 0];
			const [nx, ny, nz] = [(n[0] ?? 0) * ax + (n[3] ?? 0) * ay + (n[6] ?? 0) * az, (n[1] ?? 0) * ax + (n[4] ?? 0) * ay + (n[7] ?? 0) * az, (n[2] ?? 0) * ax + (n[5] ?? 0) * ay + (n[8] ?? 0) * az];
			const length = Math.hypot(nx, ny, nz) || 1;
			this.normal[o + i] = nx / length;
			this.normal[o + i + 1] = ny / length;
			this.normal[o + i + 2] = nz / length;
			this.tint[o + i] = (tints[i] ?? 0) * tr;
			this.tint[o + i + 1] = (tints[i + 1] ?? 0) * tg;
			this.tint[o + i + 2] = (tints[i + 2] ?? 0) * tb;
		}
		this.used += count;
	}
	/** Stands a model at a place, turned about the upright, `s` wide and `tall` high (as wide, if left out). */
	put(model: Proto, x: number, y: number, z: number, turn = 0, s = 1, tall = s, tone: Rgb | number = 1) {
		this.add(model, this.matrix.compose(this.moveTo.set(x, y, z), this.turnTo.setFromAxisAngle(Batch.UP, turn), this.scaleTo.set(s, tall, s)), tone);
	}
	/** Loose painted parts, as the buildings are made of. */
	parts(parts: Part[]) {
		this.add(proto(parts), this.matrix.identity());
	}
	geometry() {
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.BufferAttribute(this.position.slice(0, this.used), 3));
		g.setAttribute("normal", new THREE.BufferAttribute(this.normal.slice(0, this.used), 3));
		g.setAttribute("aTint", new THREE.BufferAttribute(this.tint.slice(0, this.used), 3));
		g.computeBoundingSphere();
		return g;
	}
}

/** A faceted lump, each corner pushed in or out a little: a canopy, a boulder, a bush. `flat` presses it down; `rough` is how uneven. */
const lump = (r: number, seed: number, flat = 1, rough = 0.22, fine = false): Part => {
	// An octahedron stood on its point reads as a pyramid: it is tipped over first.
	const g = fine ? new THREE.IcosahedronGeometry(r, 0) : new THREE.OctahedronGeometry(r, 0).rotateX(0.62 + (seed % 5) * 0.2).rotateZ(0.5 + (seed % 3) * 0.3);
	const at = g.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
		// Corners shared between faces move together.
		const k = 1 + (hash(Math.round(x * 97 / r) * 7 + Math.round(y * 97 / r) * 131 + Math.round(z * 97 / r) * 1009 + seed * 17) - 0.5) * 2 * rough;
		at.setXYZ(i, x * k, y * k * flat, z * k);
	}
	return g;
};
/** A round stem along a line of points, thinning from `r0` to `r1`, open at both ends. */
const stem = (points: readonly Xyz[], r0: number, r1: number, sides = 5): Part => {
	const at: number[] = [];
	const rings = points.map((point, n) => {
		const [prev, next] = [points[Math.max(n - 1, 0)] as Xyz, points[Math.min(n + 1, points.length - 1)] as Xyz];
		const along = new THREE.Vector3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]).normalize();
		const side = new THREE.Vector3(1, 0, 0).cross(along).lengthSq() > 0.01 ? new THREE.Vector3(1, 0, 0).cross(along).normalize() : new THREE.Vector3(0, 0, 1);
		const other = along.clone().cross(side);
		const r = r0 + ((r1 - r0) * n) / (points.length - 1);
		return Array.from({ length: sides }, (_, k) => {
			const a = (k / sides) * TAU;
			return [point[0] + (side.x * Math.cos(a) + other.x * Math.sin(a)) * r, point[1] + (side.y * Math.cos(a) + other.y * Math.sin(a)) * r, point[2] + (side.z * Math.cos(a) + other.z * Math.sin(a)) * r] as Xyz;
		});
	});
	for (let n = 0; n + 1 < rings.length; n++) {
		for (let k = 0; k < sides; k++) {
			const [a, b, c, d] = [rings[n]?.[k], rings[n]?.[(k + 1) % sides], rings[n + 1]?.[k], rings[n + 1]?.[(k + 1) % sides]] as [Xyz, Xyz, Xyz, Xyz];
			at.push(...a, ...b, ...c, ...b, ...d, ...c);
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	return g;
};
/** Flat faces from corner points: every three are a triangle. */
const faces = (...corners: Xyz[]): Part => {
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(corners.flat(), 3));
	return g;
};
/** A blade or leaf from the origin out along `a`, arching up to `rise` and ending `drop` below that, `w` wide at its middle. */
const leaf = (a: number, reach: number, rise: number, drop: number, w: number, from: Xyz = [0, 0, 0]): Part => {
	const [dx, dz] = [Math.cos(a), Math.sin(a)];
	const [sx, sz] = [-dz * w * 0.5, dx * w * 0.5];
	const mid: Xyz = [from[0] + dx * reach * 0.5, from[1] + rise, from[2] + dz * reach * 0.5];
	const tip: Xyz = [from[0] + dx * reach, from[1] + rise - drop, from[2] + dz * reach];
	return faces(from, [mid[0] + sx, mid[1], mid[2] + sz], [mid[0] - sx, mid[1], mid[2] - sz], [mid[0] + sx, mid[1], mid[2] + sz], tip, [mid[0] - sx, mid[1], mid[2] - sz]);
};
/** A tier of a conifer: an open cone, `lee` pulls its downwind side out and its upwind side in. */
const tier = (r: number, h: number, y: number, x: number, lee: number, sides = 6): Part => {
	const g = new THREE.ConeGeometry(r, h, sides, 1, true).translate(0, y + h / 2, 0);
	const at = g.getAttribute("position");
	for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) * (at.getX(i) > 0 ? 1 + lee : 1 - lee * 0.5) + x);
	return g;
};

const BARK: Rgb = [0.3, 0.22, 0.16];
const PALM_BARK: Rgb = [0.5, 0.42, 0.31];
const PALM: Rgb = [0.24, 0.5, 0.2];
const PALM2: Rgb = [0.34, 0.56, 0.2];
const PALM_OLD: Rgb = [0.5, 0.5, 0.22];
const JUNGLE: Rgb = [0.13, 0.38, 0.14];
const JUNGLE2: Rgb = [0.2, 0.47, 0.16];
const JUNGLE3: Rgb = [0.09, 0.29, 0.13];
const PINE: Rgb = [0.05, 0.16, 0.09];
const PINE2: Rgb = [0.08, 0.21, 0.1];
const SPRUCE: Rgb = [0.09, 0.2, 0.17];
const SNOW: Rgb = [0.92, 0.94, 0.97];
const OAK: Rgb = [0.2, 0.4, 0.16];
const OAK2: Rgb = [0.27, 0.46, 0.18];
const DEAD: Rgb = [0.56, 0.54, 0.5];
const DRIFT: Rgb = [0.56, 0.51, 0.44];
const STONE: Rgb = [0.5, 0.49, 0.47];
const CHAR: Rgb = [0.09, 0.08, 0.08];
const ASH: Rgb = [0.4, 0.39, 0.38];
const PLANK: Rgb = [0.46, 0.38, 0.28];
const PLANK_OLD: Rgb = [0.38, 0.35, 0.31];
const CANVAS: Rgb = [0.5, 0.56, 0.5];
const RUST: Rgb = [0.48, 0.26, 0.14];

/** A coconut palm: a trunk that leans and curves back up, a crown of drooping fronds, a few nuts under it. */
const palm = (seed: number): Part[] => {
	const lean = 0.2 + hash(seed) * 0.25;
	const top: Xyz = [lean, 1, 0];
	const trunk = stem(
		[
			[0, -0.05, 0],
			[lean * 0.2, 0.3, 0],
			[lean * 0.55, 0.65, 0],
			top,
		],
		0.04,
		0.024,
	);
	const fronds = Array.from({ length: 8 }, (_, n) => {
		const a = (n / 8) * TAU + hash(seed + n) * 0.4;
		const old = n % 3 === 2;
		return p(leaf(a, 0.42 + hash(seed + n * 3) * 0.1, old ? 0.02 : 0.1 + hash(seed + n * 5) * 0.06, old ? 0.26 : 0.2, 0.15, top), old ? PALM_OLD : n % 2 ? PALM : PALM2);
	});
	const nuts = [0, 1, 2].map((n) => p(lump(0.028, seed + n, 1, 0.1).translate(top[0] + 0.035 * Math.cos(n * 2.1), top[1] - 0.045, 0.035 * Math.sin(n * 2.1)), [0.3, 0.2, 0.1]));
	return [p(trunk, PALM_BARK), ...fronds, ...nuts];
};
/** A broadleaf tree of the tropics or the lake shore: a trunk, and a canopy of two or three rounded masses. */
const broadleaf = (seed: number, tints: readonly [Rgb, Rgb, Rgb], tall = 0.5): Part[] => [
	p(stem([[0, -0.05, 0], [0.01, tall, 0]], 0.04, 0.028), BARK),
	p(lump(0.34, seed, 0.72, 0.2, true).translate(0, tall + 0.2, 0), tints[0]),
	p(lump(0.26, seed + 1, 0.8, 0.2).translate(0.2, tall + 0.08, 0.12), tints[2]),
	p(lump(0.22, seed + 2, 0.8, 0.2).translate(-0.17, tall + 0.34, -0.1), tints[1]),
];
/** The same tree as it stands deep in a wood, where only its top is seen: a trunk and one mass. */
const crown = (seed: number, tints: readonly [Rgb, Rgb, Rgb], tall = 0.55): Part[] => [p(stem([[0, -0.05, 0], [0, tall, 0]], 0.035, 0.03, 4), BARK), p(lump(0.4, seed, 0.7, 0.24, true).translate(0, tall + 0.2, 0), tints[seed % 3] as Rgb)];
/** A pine of an open coast, grown the way the wind blows (toward +x): its tiers stream downwind and its top leans. */
const pine = (seed: number, bent = 0.5): Part[] => {
	const lean = bent * (0.1 + hash(seed) * 0.1);
	return [
		p(stem([[0, -0.05, 0], [lean * 0.3, 0.45, 0], [lean, 1.05, 0]], 0.035, 0.012, 4), BARK),
		p(tier(0.3, 0.34, 0.3, lean * 0.3, bent), PINE),
		p(tier(0.25, 0.32, 0.52, lean * 0.55, bent), PINE2),
		p(tier(0.18, 0.3, 0.74, lean * 0.8, bent * 1.2), PINE),
		p(tier(0.1, 0.26, 0.94, lean * 1.05, bent * 1.3), PINE2),
	];
};
/** A stunted spruce of the far north: narrow and dark, with snow lying on it. */
const spruce = (seed: number): Part[] => [
	p(stem([[0, -0.05, 0], [0, 0.5, 0]], 0.026, 0.012, 4), BARK),
	p(tier(0.17, 0.26, 0.12, 0, 0.15), SPRUCE),
	p(tier(0.13, 0.24, 0.3, 0, 0.15), shade(SPRUCE, 1.15)),
	p(tier(0.08, 0.22, 0.48, 0, 0.1), SPRUCE),
	p(tier(0.1, 0.1, 0.46 + hash(seed) * 0.02, 0.01, 0, 5), SNOW),
	p(tier(0.15, 0.1, 0.3, 0.02, 0, 5), SNOW),
];
/** A dead tree: a bare grey trunk and the stumps of its boughs. */
const snag = (seed: number): Part[] => [
	p(stem([[0, -0.05, 0], [0.02, 0.4, 0], [-0.02, 0.85, 0.02]], 0.04, 0.012, 4), DEAD),
	p(stem([[0.01, 0.42, 0], [0.2, 0.62 + hash(seed) * 0.1, 0.05]], 0.016, 0.006, 3), DEAD),
	p(stem([[0, 0.58, 0], [-0.16, 0.74, -0.08]], 0.014, 0.005, 3), DEAD),
];
/** A trunk something has been at: four pale gouges across the bark at the height of a tall creature's hand, facing +z. */
const clawed = (seed: number, tints: readonly [Rgb, Rgb, Rgb] | null): Part[] => [
	p(stem([[0, -0.05, 0], [0, 0.7, 0]], 0.075, 0.055, 6), tints ? shade(BARK, 0.9) : shade(DEAD, 0.8)),
	...[0, 1, 2, 3].map((n) => p(beam([-0.04, 0.2 + n * 0.022, 0.066], [0.035, 0.13 + n * 0.022, 0.07], 0.007, 0.008), [0.8, 0.7, 0.52])),
	...(tints
		? [p(lump(0.42, seed, 0.7, 0.2, true).translate(0, 0.95, 0), tints[0]), p(lump(0.27, seed + 1, 0.8, 0.2, true).translate(0.24, 0.8, 0.1), tints[2]), p(lump(0.24, seed + 2, 0.8, 0.2).translate(-0.2, 1.08, -0.1), tints[1])]
		: [p(stem([[0, 0.7, 0], [0.03, 1.0, 0.02]], 0.055, 0.02, 5), shade(DEAD, 0.8)), p(stem([[0, 0.62, 0], [0.24, 0.84, 0.06]], 0.02, 0.008, 3), DEAD), p(stem([[0, 0.76, 0], [-0.2, 0.95, -0.08]], 0.018, 0.006, 3), DEAD)]),
];

const bush = (seed: number, tint: Rgb): Part[] => [p(lump(0.15, seed, 0.62, 0.25, true).translate(0, 0.06, 0), tint), p(lump(0.09, seed + 1, 0.7, 0.2).translate(0.11, 0.04, 0.05), shade(tint, 0.85))];
const fern = (seed: number, tint: Rgb): Part[] => Array.from({ length: 5 }, (_, n) => p(leaf((n / 5) * TAU + hash(seed + n), 0.17 + hash(seed + n * 3) * 0.05, 0.09, 0.07, 0.07), n % 2 ? tint : shade(tint, 0.82)));
/** A plant with a few broad leaves, like a young banana. */
const broad = (seed: number): Part[] => [...Array.from({ length: 4 }, (_, n) => p(leaf((n / 4) * TAU + hash(seed + n) * 0.8, 0.24, 0.24, 0.1, 0.13), n % 2 ? PALM2 : JUNGLE2)), p(stem([[0, 0, 0], [0, 0.12, 0]], 0.014, 0.01, 3), PALM)];
/** A tuft of grass: a few blades. */
const tuft = (seed: number, tint: Rgb): Part[] =>
	Array.from({ length: 5 }, (_, n) => {
		const a = (n / 5) * TAU + hash(seed + n);
		const [dx, dz] = [Math.cos(a), Math.sin(a)];
		const tall = 0.07 + hash(seed + n * 7) * 0.05;
		return p(faces([dx * 0.012 - dz * 0.01, 0, dz * 0.012 + dx * 0.01], [dx * 0.012 + dz * 0.01, 0, dz * 0.012 - dx * 0.01], [dx * 0.05, tall, dz * 0.05]), n % 2 ? tint : shade(tint, 0.85));
	});
/** Reeds at a water's edge: thin stems, some with a brown head. */
const reeds = (seed: number): Part[] =>
	Array.from({ length: 6 }, (_, n) => {
		const [x, z] = [(hash(seed + n) - 0.5) * 0.14, (hash(seed + n * 3) - 0.5) * 0.14];
		const tall = 0.2 + hash(seed + n * 5) * 0.12;
		const [dx, dz] = [0.008 * Math.cos(n * 1.3), 0.008 * Math.sin(n * 1.3)];
		const blade = p(faces([x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + 0.015 + dx, tall, z + dz], [x - dx, 0, z - dz], [x + 0.015 + dx, tall, z + dz], [x + 0.015 - dx, tall, z - dz]), [0.42, 0.52, 0.24]);
		const head = p(faces([x + 0.015 - 2 * dx, tall - 0.05, z - 2 * dz], [x + 0.015 + 2 * dx, tall - 0.05, z + 2 * dz], [x + 0.016, tall + 0.012, z]), [0.36, 0.22, 0.12]);
		return n % 2 ? [blade, head] : [blade];
	}).flat();
/** A low mat of heather or dwarf willow. */
const mat = (seed: number, tint: Rgb): Part[] => [p(lump(0.18, seed, 0.28, 0.3).translate(0, 0.02, 0), tint)];
const boulder = (seed: number): Part[] => [p(lump(0.3, seed, 0.62 + hash(seed) * 0.25, 0.3, true).translate(0, 0.08, 0), [1, 1, 1])];
const pebbles = (seed: number): Part[] => Array.from({ length: 5 }, (_, n) => p(lump(0.03 + hash(seed + n) * 0.03, seed + n, 0.6, 0.25).translate((hash(seed + n * 3) - 0.5) * 0.3, 0.01, (hash(seed + n * 7) - 0.5) * 0.3), [1 - 0.12 * (n % 3), 1 - 0.12 * (n % 3), 1 - 0.12 * (n % 3)]));
/** Bits on a beach: broken shell, a few small stones, lying flat. */
const specks = (seed: number): Part[] =>
	Array.from({ length: 6 }, (_, n) => {
		const [x, z, a] = [(hash(seed + n) - 0.5) * 0.5, (hash(seed + n * 3) - 0.5) * 0.5, hash(seed + n * 5) * TAU];
		const r = 0.012 + hash(seed + n * 7) * 0.016;
		const pale = n % 3 !== 0;
		return p(faces([x + r * Math.cos(a), 0.004, z + r * Math.sin(a)], [x + r * Math.cos(a + 2.1), 0.004, z + r * Math.sin(a + 2.1)], [x + r * Math.cos(a + 4.2), 0.006, z + r * Math.sin(a + 4.2)]), pale ? [1.25, 1.25, 1.22] : [0.55, 0.52, 0.5]);
	});
/** A bleached trunk the sea has thrown up, with the stump of a bough. */
const driftwood = (seed: number): Part[] => [p(stem([[-0.3, 0.03, 0], [0, 0.04, 0.02], [0.32, 0.03, -0.03]], 0.034, 0.02, 5), DRIFT), p(stem([[0.05, 0.04, 0.01], [0.14, 0.13 + hash(seed) * 0.05, 0.1]], 0.014, 0.006, 3), shade(DRIFT, 0.9))];
/** A strand of weed left at the tide line. */
const wrack = (seed: number): Part[] => [
	p(faces([-0.2, 0.012, -0.03], [-0.05, 0.014, 0.04 + hash(seed) * 0.03], [0.02, 0.012, -0.04], [-0.05, 0.014, 0.04], [0.14, 0.012, 0.03], [0.02, 0.012, -0.04], [0.02, 0.012, -0.04], [0.14, 0.012, 0.03], [0.24, 0.012, -0.02]), [0.13, 0.12, 0.07]),
];
/** A pool the tide leaves among stones, with a starfish in it. */
const tidePool = (seed: number): Part[] => {
	const rim = Array.from({ length: 7 }, (_, n) => {
		const a = (n / 7) * TAU;
		return p(lump(0.045 + hash(seed + n) * 0.025, seed + n, 0.6, 0.25).translate(0.15 * Math.cos(a), 0.015, 0.15 * Math.sin(a)), shade(STONE, 0.75 + 0.2 * hash(seed + n * 3)));
	});
	const star = Array.from({ length: 5 }, (_, n) => {
		const a = (n / 5) * TAU;
		return p(faces([0.012 * Math.cos(a - 1.1), 0.02, 0.012 * Math.sin(a - 1.1)], [0.012 * Math.cos(a + 1.1), 0.02, 0.012 * Math.sin(a + 1.1)], [0.045 * Math.cos(a), 0.02, 0.045 * Math.sin(a)]).translate(0.03, 0, -0.02), [0.9, 0.42, 0.2]);
	});
	return [p(new THREE.CircleGeometry(0.15, 7).rotateX(-Math.PI / 2).translate(0, 0.014, 0), [0.1, 0.3, 0.36]), ...rim, ...star];
};
/** A block of ice left aground. */
const ice = (seed: number): Part[] => [p(lump(0.2, seed, 0.6, 0.32, true).translate(0, 0.05, 0), [0.84, 0.92, 0.97]), p(lump(0.11, seed + 1, 0.7, 0.3).translate(0.17, 0.03, 0.06), [0.74, 0.86, 0.95])];
/** A floe: a flat plate of ice afloat, its edge a shade bluer. */
export const floe = (): THREE.BufferGeometry => {
	const top = new THREE.CylinderGeometry(0.46, 0.5, 0.07, 7).translate(0, 0.015, 0);
	const at = top.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const k = 0.8 + 0.4 * hash(Math.round(Math.atan2(at.getZ(i), at.getX(i)) * 10));
		at.setXYZ(i, at.getX(i) * k, at.getY(i), at.getZ(i) * k);
	}
	const flat = p(top, [0.9, 0.94, 0.97]);
	flat.computeVertexNormals();
	return flat;
};

/** A fire long out: a ring of stones, ash, and the black ends of what was burned. */
const fireRing = (): Part[] => [
	...Array.from({ length: 9 }, (_, n) => p(lump(0.022 + hash(n) * 0.008, n, 0.7, 0.2).translate(0.075 * Math.cos(n * 0.7), 0.012, 0.075 * Math.sin(n * 0.7)), shade(STONE, 0.7 + 0.25 * hash(n * 3)))),
	p(new THREE.CircleGeometry(0.06, 7).rotateX(-Math.PI / 2).translate(0, 0.006, 0), ASH),
	p(beam([-0.045, 0.012, -0.02], [0.04, 0.02, 0.025], 0.014), CHAR),
	p(beam([-0.03, 0.012, 0.04], [0.035, 0.026, -0.035], 0.012), CHAR),
	p(beam([0.0, 0.01, -0.05], [0.01, 0.014, 0.045], 0.01), [0.2, 0.17, 0.15]),
	// A pot on its side, and a log drawn up to sit on.
	p(new THREE.CylinderGeometry(0.02, 0.016, 0.03, 6, 1, true).rotateZ(1.3).translate(0.13, 0.016, 0.05), [0.2, 0.2, 0.22]),
	p(stem([[-0.16, 0.022, 0.1], [0.02, 0.022, 0.17]], 0.022, 0.02, 5), shade(DRIFT, 0.8)),
];
/** A shelter that has come down: one frame still up, the ridge pole fallen from the other, its rafters and a torn sheet hanging off it. */
const shelter = (): Part[] => [
	p(beam([-0.2, 0, -0.1], [-0.2, 0.19, 0], 0.012), PLANK_OLD),
	p(beam([-0.2, 0, 0.1], [-0.2, 0.19, 0], 0.012), PLANK_OLD),
	p(beam([-0.21, 0.185, 0], [0.22, 0.012, 0.04], 0.012), PLANK_OLD),
	p(beam([0.2, 0.006, -0.12], [0.26, 0.01, 0.14], 0.012), PLANK_OLD),
	p(beam([0.16, 0.006, 0.1], [0.3, 0.012, -0.02], 0.012), PLANK_OLD),
	...[0, 1, 2, 3].map((n) => p(beam([-0.17 + n * 0.09, 0.17 - n * 0.04, 0.005], [-0.17 + n * 0.09 + 0.02, 0, -0.13 + n * 0.012], 0.008), n % 2 ? PLANK : PLANK_OLD)),
	p(faces([-0.19, 0.18, 0.004], [0.02, 0.095, 0.02], [-0.18, 0.02, 0.12], [0.02, 0.095, 0.02], [0.04, 0.008, 0.13], [-0.18, 0.02, 0.12]), CANVAS),
	p(faces([0.02, 0.095, 0.02], [0.12, 0.05, 0.03], [0.07, 0.008, 0.1]), shade(CANVAS, 0.85)),
	// What was left inside: a crate, a bedroll, a lantern gone to rust.
	p(box(0.06, 0.045, 0.045, -0.1, 0.0225, 0.03).rotateY(0.3), PLANK),
	p(new THREE.CylinderGeometry(0.018, 0.018, 0.09, 6).rotateX(Math.PI / 2).translate(-0.03, 0.018, 0.07), [0.42, 0.3, 0.26]),
	p(box(0.018, 0.03, 0.018, -0.13, 0.015, 0.1), RUST),
];
/** A rowing boat turned over on the sand, a plank stove in, an oar beside it. */
const upturned = (): Part[] => {
	const hull = new THREE.SphereGeometry(0.5, 7, 4, 0, TAU, 0, Math.PI / 2).scale(0.62, 0.26, 0.24);
	return [
		p(hull, [0.5, 0.56, 0.58]),
		p(box(0.56, 0.014, 0.02, 0, 0.132, 0), PLANK_OLD),
		p(faces([0.06, 0.1, 0.085], [0.17, 0.085, 0.093], [0.1, 0.05, 0.108]), [0.06, 0.06, 0.07]),
		p(faces([-0.31, 0, 0.12], [0.31, 0, 0.12], [0.31, 0.02, 0.118], [-0.31, 0, 0.12], [0.31, 0.02, 0.118], [-0.31, 0.02, 0.118]), [0.62, 0.2, 0.16]),
		p(beam([-0.2, 0.008, 0.2], [0.24, 0.008, 0.26], 0.01), PLANK),
		p(box(0.07, 0.006, 0.03, 0.27, 0.008, 0.265).rotateY(-0.13), PLANK),
	];
};
/** Stones piled one on another by someone, to mark something. */
const cairn = (): Part[] => [0.075, 0.06, 0.048, 0.034, 0.022].map((r, n) => p(lump(r, n + 3, 0.55, 0.18, true).translate((hash(n) - 0.5) * 0.02, [0.03, 0.085, 0.13, 0.165, 0.19][n] as number, (hash(n + 9) - 0.5) * 0.02), shade(STONE, 0.75 + 0.3 * hash(n * 5))));
/** A post driven in, with a rag of cloth tied to it. */
const marker = (): Part[] => [p(beam([0, -0.03, 0], [0.012, 0.24, 0], 0.012), PLANK_OLD), p(faces([0.012, 0.23, 0], [0.085, 0.2, 0.012], [0.02, 0.17, 0], [0.085, 0.2, 0.012], [0.07, 0.15, 0.02], [0.02, 0.17, 0]), [0.62, 0.22, 0.18])];
/** A coral head or a sea fan for the shelf under a tropical shore; a holdfast of kelp for a colder one. */
const coral = (seed: number): Part[] => [p(lump(0.2, seed, 0.75, 0.3, true).translate(0, 0.08, 0), ([[0.95, 0.45, 0.5], [0.98, 0.64, 0.32], [0.72, 0.42, 0.85]] as Rgb[])[seed % 3] as Rgb), p(lump(0.11, seed + 1, 0.9, 0.3).translate(0.18, 0.05, 0.07), ([[0.98, 0.64, 0.32], [0.72, 0.42, 0.85], [0.95, 0.45, 0.5]] as Rgb[])[seed % 3] as Rgb)];
const kelp = (seed: number): Part[] => Array.from({ length: 3 }, (_, n) => p(leaf(n * 2.1 + hash(seed + n), 0.16, 0.5 + hash(seed + n * 3) * 0.3, -0.35, 0.1), n % 2 ? [0.2, 0.42, 0.2] : [0.16, 0.34, 0.2]));

/**
 * A mangrove: a short trunk held clear of the mud on arching prop roots, and a low wide crown, rounded on top and a
 * little paler there. `lift` is how high the roots hold it: more for one standing out in deeper water. One in the middle
 * of a stand (`roots` false), whose roots its neighbours' crowns hide, is a trunk down into the mud and its crown, at
 * half the faces.
 */
const mangrove = (seed: number, lift = 0.16 + 0.05 * hash(seed), roots = true): Part[] => {
	const count = roots ? 5 + (seed % 2) : 0;
	const parts: Part[] = [p(stem([[0, roots ? lift : -0.06, 0], [0.015, lift + 0.12, 0.01], [0.01, lift + 0.2, -0.01]], 0.022, 0.014, roots ? 5 : 4), [0.36, 0.27, 0.2])];
	for (let n = 0; n < count; n++) {
		const a = (n / count) * TAU + hash(seed + n) * 0.5;
		const r = (0.13 + 0.07 * hash(seed + n * 3)) * (0.75 + lift * 1.6);
		parts.push(p(stem([[0, lift + 0.02, 0], [r * 0.55 * Math.cos(a), lift * 0.85, r * 0.55 * Math.sin(a)], [r * Math.cos(a), -0.08, r * Math.sin(a)]], 0.011, 0.007, 3), [0.3, 0.23, 0.18]));
	}
	parts.push(
		p(lump(0.2, seed, 0.5, 0.26, true).translate(0, lift + 0.25, 0), JUNGLE2),
		p(lump(0.13, seed + 2, 0.55, 0.3).translate(0.13, lift + 0.2, 0.06), JUNGLE),
		p(lump(0.12, seed + 4, 0.55, 0.3).translate(-0.11, lift + 0.22, -0.08), JUNGLE3),
		p(lump(0.11, seed + 6, 0.5, 0.3).translate(0.02, lift + 0.31, 0.01), [0.29, 0.53, 0.2]),
	);
	return parts;
};
/** Giant kelp: a stalk a unit tall with blades and floats up its length, hanging from the surface or rising from the floor. */
const giantKelp = (seed: number): Part[] => {
	const parts: Part[] = [];
	// Three stalks from one holdfast, each leaning its own way, with broad blades all up it.
	for (let k = 0; k < 3; k++) {
		const [ox, oz] = [0.22 * Math.cos(k * 2.1 + seed), 0.22 * Math.sin(k * 2.1 + seed)];
		const lean = (y: number) => [ox * y + 0.07 * Math.sin(y * 5 + seed + k), y, oz * y + 0.06 * Math.cos(y * 4 + seed * 2 + k)] as Xyz;
		parts.push(p(stem([lean(0), lean(0.33), lean(0.66), lean(1)], 0.014, 0.009, 3), [0.3, 0.3, 0.12]));
		for (let n = 0; n < 10; n++) {
			const from = lean(0.08 + n * 0.092);
			parts.push(p(leaf(n * 2.4 + k + hash(seed + n), 0.3 + 0.12 * hash(seed + n * 5), 0.012, 0.03, 0.16, from), (n + k) % 2 ? [0.4, 0.42, 0.12] : [0.28, 0.36, 0.12]));
		}
	}
	return parts;
};
/** A mat of sargassum afloat: a ragged flat tangle a unit across, with its berries. */
const weedMat = (seed: number): Part[] => {
	const parts: Part[] = [];
	for (let n = 0; n < 6; n++) {
		const [a, r] = [n * 2.4 + hash(seed + n), 0.32 * Math.sqrt(hash(seed + n * 7))];
		parts.push(p(lump(0.2 + 0.1 * hash(seed + n * 3), seed + n, 0.07, 0.4).translate(r * Math.cos(a), 0.004, r * Math.sin(a)), ([[0.42, 0.4, 0.1], [0.5, 0.44, 0.12], [0.34, 0.36, 0.1]] as Rgb[])[n % 3] as Rgb));
	}
	return parts;
};
/** A billow of cloud a unit across: rounder than a puff of smoke, flat underneath, for a wall of storm cloud. */
const billow = (seed: number): Part[] => {
	const ball = (r: number, x: number, y: number, z: number, n: number) => {
		const g = new THREE.IcosahedronGeometry(r, 1);
		const at = g.getAttribute("position");
		for (let i = 0; i < at.count; i++) {
			const [vx, vy, vz] = [at.getX(i), at.getY(i), at.getZ(i)];
			const k = 1 + (hash(Math.round((vx * 53) / r) * 7 + Math.round((vy * 53) / r) * 131 + Math.round((vz * 53) / r) * 1009 + n * 17) - 0.5) * 0.16;
			at.setXYZ(i, vx * k, Math.max(vy * k, -r * 0.35), vz * k);
		}
		return g.translate(x, y, z);
	};
	return [p(ball(0.5, 0, 0, 0, seed), [1, 1, 1]), p(ball(0.34, 0.32, 0.1, 0.12, seed + 3), [0.96, 0.96, 0.96]), p(ball(0.3, -0.3, 0.02, -0.16, seed + 5), [0.93, 0.93, 0.93])];
};
/** A puff of steam or smoke a unit across: stacked into a plume. */
const puff = (seed: number): Part[] => [p(lump(0.5, seed, 0.8, 0.3, true), [1, 1, 1]), p(lump(0.32, seed + 3, 0.8, 0.3, true).translate(0.3, 0.12, 0.1), [0.94, 0.94, 0.94]), p(lump(0.28, seed + 5, 0.8, 0.3, true).translate(-0.26, -0.06, 0.18), [0.9, 0.9, 0.9])];

const TROPIC: readonly [Rgb, Rgb, Rgb] = [JUNGLE, JUNGLE2, JUNGLE3];
const TEMPERATE: readonly [Rgb, Rgb, Rgb] = [OAK, OAK2, shade(OAK, 0.82)];
const several = (make: (seed: number) => Part[], count = 3, under = 0.62) => Array.from({ length: count }, (_, n) => proto(make(n * 13 + 5), under));

/** Every model, made the first time it is asked for. */
const make = () => ({
	palm: several(palm, 4, 0.7),
	jungle: several((seed) => broadleaf(seed, TROPIC, 0.42 + (seed % 3) * 0.14)),
	jungleCrown: several((seed) => crown(seed, TROPIC)),
	oak: several((seed) => broadleaf(seed, TEMPERATE, 0.4 + (seed % 3) * 0.1)),
	oakCrown: several((seed) => crown(seed, TEMPERATE)),
	pine: several((seed) => pine(seed, 0.5), 4),
	fir: several((seed) => pine(seed, 0.08), 3),
	spruce: several(spruce),
	snag: several(snag, 2, 1),
	clawedJungle: [proto(clawed(3, TROPIC), 0.62)],
	clawedOak: [proto(clawed(3, TEMPERATE), 0.62)],
	clawedDead: [proto(clawed(3, null), 0.8)],
	bush: several((seed) => bush(seed, [1, 1, 1]), 3, 0.7),
	thicket: several((seed) => [p(lump(0.18, seed, 0.74, 0.34, true).translate(0, 0.08, 0), [1, 1, 1])], 4, 0.55),
	fern: several((seed) => fern(seed, [1, 1, 1]), 3, 0.8),
	broad: several(broad, 2, 0.8),
	tuft: several((seed) => tuft(seed, [1, 1, 1]), 3, 1),
	reeds: several(reeds, 2, 1),
	mat: several((seed) => mat(seed, [1, 1, 1]), 3, 0.8),
	boulder: several(boulder, 4, 0.7),
	pebbles: several(pebbles, 2, 0.8),
	driftwood: several(driftwood, 3, 0.75),
	specks: several(specks, 4, 1),
	wrack: several(wrack, 2, 1),
	tidePool: several(tidePool, 2, 0.8),
	ice: several(ice, 3, 0.85),
	coral: several(coral, 3, 0.7),
	kelp: several(kelp, 2, 0.8),
	mangrove: several((seed) => mangrove(seed), 4, 0.6),
	mangroveDeep: several((seed) => mangrove(seed, 0.36 + 0.08 * hash(seed)), 3, 0.6),
	mangroveCrown: several((seed) => mangrove(seed, 0.2 + 0.06 * hash(seed), false), 4, 0.6),
	giantKelp: several(giantKelp, 3, 0.85),
	weedMat: several(weedMat, 3, 1),
	puff: several(puff, 3, 0.85),
	billow: several(billow, 3, 0.85),
	fireRing: [proto(fireRing(), 0.8)],
	shelter: [proto(shelter(), 0.8)],
	upturned: [proto(upturned(), 0.7)],
	cairn: [proto(cairn(), 0.7)],
	marker: [proto(marker(), 0.9)],
});
export type FloraId = keyof ReturnType<typeof make>;
let made: ReturnType<typeof make> | null = null;
/** A model by name; `pick` chooses among the few that are made of each. */
export const flora = (id: FloraId, pick = 0): Proto => {
	made ??= make();
	const all = made[id];
	const model = all[Math.abs(Math.floor(pick)) % all.length] as Proto;
	used[id] = (used[id] ?? 0) + model.position.length / 9;
	return model;
};
/** Triangles asked for of each model since the count was last taken: what a place's planting costs. */
let used: Record<string, number> = {};
export const floraUsed = () => {
	const was = used;
	used = {};
	return was;
};
