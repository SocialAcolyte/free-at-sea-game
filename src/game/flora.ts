/**
 * What grows and lies on the land: trees for each climate, undergrowth, boulders, what the tide leaves on a beach, and
 * what people left behind. Each is modelled once, round the origin with its foot at y = 0, in the world's metres (a
 * person stands 0.13 tall), and then stamped many times into one `Batch`, so a whole island is a single mesh.
 */
import * as THREE from "three";
import { beam, box, mix, painted, type Rgb, shade, tinted, type Xyz } from "./shapes";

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

/**
 * A palm frond from `from` out along `a`: a midrib arching up and over to end `drop` below its height, and the
 * leaflets either side of it folded down in a shallow V, widest a third of the way out and narrowing to the tip, the
 * edge ragged where the leaflets part. Darker at its foot and yellower toward its tip, as a frond is in the sun.
 */
const frond = (a: number, reach: number, rise: number, drop: number, w: number, from: Xyz, tint: Rgb): Part => {
	const [dx, dz] = [Math.cos(a), Math.sin(a)];
	const steps = 4;
	const rib = (t: number): Xyz => {
		// A curve from the crown up through `rise` and over: a quadratic between the foot, a point well above and the tip.
		const [k, v] = [2 * t * (1 - t), t * t];
		return [from[0] + dx * reach * (k * 0.42 + v), from[1] + k * rise * 1.9 + v * (rise - drop), from[2] + dz * reach * (k * 0.42 + v)];
	};
	const at: number[] = [];
	const tints: number[] = [];
	const paint = (t: number): Rgb => mix(shade(tint, 0.78), mix(tint, [0.72, 0.7, 0.3], 0.25), t);
	const side = (t: number, s: number): Xyz => {
		const half = w * 0.5 * (t < 0.3 ? 0.35 + (t / 0.3) * 0.65 : 1 - ((t - 0.3) / 0.7) * 0.92) * (1 + 0.18 * s * Math.sin(t * 23 + a * 5));
		const [x, y, z] = rib(t);
		return [x - dz * half * s, y - half * 0.5, z + dx * half * s];
	};
	for (let n = 0; n < steps; n++) {
		const [t0, t1] = [n / steps, (n + 1) / steps];
		for (const s of [-1, 1]) {
			const quad = s > 0 ? [rib(t0), side(t0, s), side(t1, s), rib(t1)] : [rib(t0), rib(t1), side(t1, s), side(t0, s)];
			const ts = s > 0 ? [t0, t0, t1, t1] : [t0, t1, t1, t0];
			for (const k of [0, 1, 2, 0, 2, 3]) {
				at.push(...(quad[k] as Xyz));
				tints.push(...paint(ts[k] as number));
			}
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	g.setAttribute("aTint", new THREE.Float32BufferAttribute(tints, 3));
	return g;
};
/**
 * A coconut palm: a ringed trunk that leans and curves back up, thickening a little at its foot; the boot of old leaf
 * bases under the crown; a crown of folded fronds, the young ones standing up, the old ones hanging; and a few nuts.
 */
const palm = (seed: number): Part[] => {
	const lean = 0.2 + hash(seed) * 0.25;
	const top: Xyz = [lean, 1, 0];
	// The trunk's line, and a ring every so often up it, each ring a shade off the next.
	const line = Array.from({ length: 7 }, (_, n) => {
		const t = n / 6;
		return [lean * (0.55 * t * t + 0.45 * t * t * t), -0.05 + 1.05 * t, 0] as Xyz;
	});
	const trunk = tinted(stem(line, 0.046, 0.024), (_x, y) => (Math.round(y * 6) % 2 ? PALM_BARK : shade(PALM_BARK, 0.82)));
	const fronds = Array.from({ length: 8 }, (_, n) => {
		const a = (n / 8) * TAU + hash(seed + n) * 0.4;
		const old = n % 3 === 2;
		return frond(a, 0.44 + hash(seed + n * 3) * 0.1, old ? 0.02 : 0.1 + hash(seed + n * 5) * 0.06, old ? 0.3 : 0.22, 0.17, top, old ? PALM_OLD : n % 2 ? PALM : PALM2);
	});
	const boot = p(new THREE.ConeGeometry(0.05, 0.09, 5, 1, true).rotateX(Math.PI).translate(top[0], top[1] - 0.03, 0), shade(PALM_BARK, 0.7));
	const nuts = [0, 1, 2].map((n) => p(lump(0.028, seed + n, 1, 0.1).translate(top[0] + 0.035 * Math.cos(n * 2.1), top[1] - 0.045, 0.035 * Math.sin(n * 2.1)), [0.3, 0.2, 0.1]));
	return [trunk, boot, ...fronds, ...nuts];
};
/**
 * A canopy mass of leaves: a rough ball, lighter and yellower on its upper faces where the sun is on it and a deep
 * green under, so a tree's crown reads as clumps of leaves and not as cut stone.
 */
const leaves = (r: number, seed: number, tint: Rgb, flat = 0.78): Part =>
	tinted(lump(r, seed, flat, 0.2, true), (_x, y) => (y > r * 0.25 ? mix(tint, [0.62, 0.7, 0.3], 0.22) : y < -r * 0.2 ? shade(tint, 0.78) : tint));
/**
 * A broadleaf tree of the tropics or the lake shore: a trunk that forks into three limbs, each carrying a mass of
 * leaves, and one over them all: five masses in all, so the crown is a cloud of clumps with gaps of sky between.
 */
const broadleaf = (seed: number, tints: readonly [Rgb, Rgb, Rgb], tall = 0.5): Part[] => {
	const fork: Xyz = [0.01, tall * 0.8, 0];
	const limbs = [0, 1, 2].map((n) => {
		const a = n * 2.1 + hash(seed + n) * 0.8;
		const r = 0.16 + 0.06 * hash(seed + n * 7);
		return [r * Math.cos(a), tall + 0.1 + 0.08 * hash(seed + n * 3), r * Math.sin(a)] as Xyz;
	});
	return [
		p(stem([[0, -0.05, 0], [0.005, tall * 0.4, 0], fork], 0.045, 0.03), BARK),
		...limbs.map((end) => p(stem([fork, end], 0.024, 0.014, 4), shade(BARK, 1.1))),
		...limbs.map((end, n) => leaves(0.2 + 0.04 * hash(seed + n * 11), seed + n + 1, tints[(n + 1) % 3] as Rgb).translate(end[0] * 1.15, end[1] + 0.06, end[2] * 1.15)),
		leaves(0.3, seed, tints[0], 0.72).translate(0, tall + 0.24, 0),
		leaves(0.18, seed + 9, tints[1], 0.8).translate(-0.05, tall + 0.4, 0.04),
	];
};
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

// ---------------------------------------------------------------------------------------------------------------
// What the placement rules draw (terrain/place.ts, `RULES[...].draws.flora`) that had no model of its own: the
// strand's shells, the dune's marram, the tundra's mats, the tor, the cliff's thrift, and on the seabed the table
// coral, the sponges and the rubble. Each is sized so that the rule's scale makes it its real size.
// ---------------------------------------------------------------------------------------------------------------

/** Which way a face is to look: away from a point inside it, toward a point (as the inside of a cup does), or up or down. */
type Look = Xyz | { toward: Xyz } | "up" | "down";
/** Triangles laid a face at a time, each in its own paint, each wound to look the way it is told. */
class Facets {
	private readonly at: number[] = [];
	private readonly tints: number[] = [];
	tri(a: Xyz, b: Xyz, c: Xyz, paint: Rgb, inside: Look = "up") {
		const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
		const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
		const [mx, my, mz] = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
		const look = inside === "up" ? ny : inside === "down" ? -ny : "toward" in inside ? nx * (inside.toward[0] - mx) + ny * (inside.toward[1] - my) + nz * (inside.toward[2] - mz) : nx * (mx - inside[0]) + ny * (my - inside[1]) + nz * (mz - inside[2]);
		for (const corner of look < 0 ? [a, c, b] : [a, b, c]) {
			this.at.push(...corner);
			this.tints.push(...paint);
		}
	}
	quad(a: Xyz, b: Xyz, c: Xyz, d: Xyz, paint: Rgb, inside: Look = "up") {
		this.tri(a, b, c, paint, inside);
		this.tri(a, c, d, paint, inside);
	}
	part(): Part {
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(this.at, 3));
		g.setAttribute("aTint", new THREE.Float32BufferAttribute(this.tints, 3));
		return g;
	}
}
/** A part painted a face at a time: `paint` is given each face's middle, its outward normal and its number. */
const facetted = (g: Part, paint: (mid: Xyz, normal: Xyz, n: number) => Rgb): Part => {
	const flat = g.index ? g.toNonIndexed() : g;
	const at = flat.getAttribute("position");
	const tint = new Float32Array(at.count * 3);
	for (let i = 0; i + 2 < at.count; i += 3) {
		const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(at, i + k));
		const n = new THREE.Vector3()
			.subVectors(b as THREE.Vector3, a as THREE.Vector3)
			.cross(new THREE.Vector3().subVectors(c as THREE.Vector3, a as THREE.Vector3))
			.normalize();
		const mid = (a as THREE.Vector3).add(b as THREE.Vector3).add(c as THREE.Vector3).divideScalar(3);
		const rgb = paint([mid.x, mid.y, mid.z], [n.x, n.y, n.z], i / 3);
		for (let k = 0; k < 3; k++) tint.set(rgb, (i + k) * 3);
	}
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	flat.deleteAttribute("uv");
	flat.deleteAttribute("normal");
	return flat;
};
/** A number for a face, the same each time: for mottling. */
const fleck = (x: number, y: number, z: number, seed: number) => hash(Math.round(x * 211) * 7 + Math.round(y * 211) * 131 + Math.round(z * 211) * 1009 + seed * 17);
const toned = (rgb: Rgb, k: number): Rgb => [rgb[0] * k, rgb[1] * k, rgb[2] * k];

/**
 * A low pad over the ground: rings of corners about (`x`, `z`), its outline lobed and ragged, its top domed to `h`
 * and its edge on the ground. `paint` is given each face's ring (0 the middle) and its place round.
 */
const pad = (f: Facets, x: number, z: number, r: number, h: number, seed: number, rings: number, around: number, paint: (ring: number, k: number, mid: Xyz) => Rgb, lobes = 5, ragged = 0.22) => {
	const corner = (i: number, k: number): Xyz => {
		if (i === 0) return [x, h, z];
		const a = ((k % around) / around) * TAU + (i % 2) * (Math.PI / around);
		const t = i / rings;
		const edge = 1 + ragged * (0.6 * Math.sin(lobes * a + seed) + 0.8 * (hash(seed * 31 + (k % around) * 7 + i) - 0.5));
		const rr = r * t * (i === rings ? edge : 1 + (edge - 1) * 0.5);
		const y = i === rings ? 0 : h * (1 - t * t) * (0.85 + 0.3 * hash(seed + (k % around) * 13 + i * 5));
		return [x + rr * Math.cos(a), y, z + rr * Math.sin(a)];
	};
	const mid = (...p: Xyz[]): Xyz => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length, p.reduce((s, q) => s + q[2], 0) / p.length];
	for (let k = 0; k < around; k++) {
		const [a, b] = [corner(1, k), corner(1, k + 1)];
		f.tri(corner(0, 0), a, b, paint(0, k, mid(corner(0, 0), a, b)));
		for (let i = 1; i < rings; i++) {
			// Each ring is turned half a step on from the last, so the faces between them are triangles both ways.
			const [p0, p1, q0, q1] = [corner(i, k), corner(i, k + 1), corner(i + 1, k), corner(i + 1, k + 1)];
			const strip: [Xyz, Xyz, Xyz][] = i % 2 ? [[q0, q1, p0], [p0, q1, p1]] : [[p0, p1, q0], [q0, p1, q1]];
			for (const [n, [a, b, c]] of strip.entries()) f.tri(a, b, c, paint(i, k * 2 + n, mid(a, b, c)));
		}
	}
};

// ---- On the strand -----------------------------------------------------------------------------------------

const SHELL: Rgb = [0.9, 0.84, 0.72];
const SHELL_PINK: Rgb = [0.88, 0.5, 0.44];
const SHELL_ORANGE: Rgb = [0.86, 0.48, 0.24];
const COWRIE: Rgb = [0.44, 0.26, 0.14];
const COWRIE_SPOT: Rgb = [0.88, 0.78, 0.58];
const MUSSEL: Rgb = [0.12, 0.13, 0.17];
/** A scallop or cockle lying on its back: a fan of ribs from the hinge, domed, the ribs a shade off each other and the rim worn paler. */
const scallop = (f: Facets, x: number, z: number, a: number, r: number, paint: Rgb) => {
	const at = (b: number, rr: number, y: number): Xyz => [x + rr * Math.cos(a + b), y, z + rr * Math.sin(a + b)];
	const hinge: Xyz = [x, r * 0.06, z];
	const ribs = 6;
	for (let k = 0; k < ribs; k++) {
		const [b0, b1] = [-1.2 + (k / ribs) * 2.4, -1.2 + ((k + 1) / ribs) * 2.4];
		const rib = k % 2 ? paint : mix(paint, SHELL, 0.45);
		f.tri(hinge, at(b0, r * 0.55, r * 0.32), at(b1, r * 0.55, r * 0.32), shade(rib, 0.9));
		f.quad(at(b0, r * 0.55, r * 0.32), at(b0, r, r * 0.05), at(b1, r, r * 0.05), at(b1, r * 0.55, r * 0.32), rib);
	}
	// The two ears either side of the hinge.
	f.tri(hinge, at(Math.PI - 0.9, r * 0.28, r * 0.05), at(Math.PI / 2 + 0.3, r * 0.3, r * 0.08), shade(paint, 0.8));
	f.tri(hinge, at(-Math.PI / 2 - 0.3, r * 0.3, r * 0.08), at(Math.PI + 0.9, r * 0.28, r * 0.05), shade(paint, 0.8));
};
/** A cowrie: a glossy dome, brown and spotted pale on its back, cream round its foot. */
const cowrie = (x: number, z: number, a: number, r: number, seed: number): Part =>
	facetted(new THREE.SphereGeometry(1, 7, 3, 0, TAU, 0, Math.PI / 2).scale(r, r * 0.62, r * 0.64).rotateY(a).translate(x, 0, z), ([mx, my, mz], [, ny]) => (ny > 0.55 ? (fleck(mx, my, mz, seed) > 0.6 ? COWRIE_SPOT : mix(COWRIE, [0.6, 0.38, 0.2], fleck(mz, mx, my, seed))) : ny > 0.2 ? mix(COWRIE, SHELL, 0.4) : SHELL));
/** A mussel's half: a long blue-black teardrop, worn violet along its back. */
const mussel = (x: number, z: number, a: number, r: number): Part =>
	facetted(new THREE.SphereGeometry(1, 6, 2, 0, TAU, 0, Math.PI / 2).scale(r, r * 0.3, r * 0.45).translate(r * 0.3, 0, 0).rotateY(a).translate(x, 0, z), (_m, [, ny]) => (ny > 0.8 ? [0.3, 0.3, 0.36] : MUSSEL));
/** A whelk or top shell on its side: a cone banded cream and rust round its whorls. */
const whelk = (x: number, z: number, a: number, r: number): Part =>
	facetted(new THREE.ConeGeometry(r * 0.42, r * 1.3, 6, 2).rotateZ(Math.PI / 2 + 0.12).translate(0, r * 0.36, 0).rotateY(a).translate(x, 0, z), ([mx, my, mz]) => {
		const along = (mx - x) * Math.cos(a) - (mz - z) * Math.sin(a);
		return Math.sin(along * (14 / r)) > 0.2 ? shade(SHELL_ORANGE, 0.75 + 0.4 * my) : SHELL;
	});
/**
 * Shells along a strand line, a unit long: scallops and cockles on their backs, cowries, mussel halves, a whelk and
 * broken bits, strung along the wavy line the last tide left, thicker in the middle of it. Pale shell and dark
 * mussel together, so the line reads on any sand.
 */
const shells = (seed: number): Part[] => {
	const f = new Facets();
	const parts: Part[] = [];
	const line = (t: number): [number, number] => [t * 0.5, 0.08 * Math.sin(t * 3 + seed) + (hash(seed + t * 9) - 0.5) * 0.12];
	for (let n = 0; n < 13; n++) {
		const t = (hash(seed * 5 + n) * 2 - 1) * (0.4 + 0.6 * hash(seed + n * 3));
		const [x, z] = line(t);
		const [a, size] = [hash(seed + n * 7) * TAU, 0.6 + 0.6 * hash(seed + n * 11)];
		const kind = (n + seed) % 6;
		if (kind === 0 || kind === 3) scallop(f, x, z, a, 0.07 * size, [SHELL, SHELL_PINK, SHELL_ORANGE][(n + seed) % 3] as Rgb);
		else if (kind === 1) parts.push(cowrie(x, z, a, 0.04 * size, seed + n));
		else if (kind === 2) parts.push(n % 2 ? whelk(x, z, a, 0.06 * size) : mussel(x, z, a, 0.06 * size));
		else if (kind === 4) parts.push(mussel(x, z, a, 0.05 * size));
		else {
			// A broken bit: a flake of shell lying flat.
			const k = 0.035 * size;
			f.tri([x + k * Math.cos(a), 0.004, z + k * Math.sin(a)], [x + k * Math.cos(a + 2.3), 0.006, z + k * Math.sin(a + 2.3)], [x + k * 0.7 * Math.cos(a + 4), 0.012, z + k * 0.7 * Math.sin(a + 4)], n % 3 ? SHELL : SHELL_PINK);
		}
	}
	return [f.part(), ...parts];
};

// ---- Marram on the dune --------------------------------------------------------------------------------------

const MARRAM: Rgb = [0.5, 0.56, 0.3];
const MARRAM_TIP: Rgb = [0.78, 0.7, 0.42];
const MARRAM_FOOT: Rgb = [0.28, 0.33, 0.17];
const STRAW: Rgb = [0.72, 0.62, 0.4];
/**
 * A blade of grass rolled into a narrow trough, from (`x`, `z`) out along `a`: it leans `lean` off the upright at its
 * foot and bends `bend` more by its tip, in `steps` pieces, narrowing to a point. Its two halves are a shade apart,
 * as a rolled blade shows its grey outer face to one side and its greener inside to the other.
 */
const rolled = (f: Facets, x: number, z: number, a: number, lean: number, bend: number, length: number, w: number, paint: (t: number) => Rgb, steps = 3, y = 0) => {
	const [dx, dz] = [Math.cos(a), Math.sin(a)];
	const spine: Xyz[] = [[x, y, z]];
	const angles: number[] = [];
	for (let n = 0; n < steps; n++) {
		const t = (n + 0.5) / steps;
		const phi = lean + bend * t * t;
		const last = spine[n] as Xyz;
		angles.push(phi);
		spine.push([last[0] + dx * Math.sin(phi) * (length / steps), last[1] + Math.cos(phi) * (length / steps), last[2] + dz * Math.sin(phi) * (length / steps)]);
	}
	// Either edge: out to the side and lifted toward the inside of the curve, so the blade is a V and not a strip.
	const edge = (n: number, s: number): Xyz => {
		const p = spine[n] as Xyz;
		const phi = angles[Math.min(n, steps - 1)] as number;
		const half = w * 0.5 * (1 - (n / steps) * 0.8);
		return [p[0] - dz * half * s - dx * Math.cos(phi) * half * 0.7, p[1] + Math.sin(phi) * half * 0.7, p[2] + dx * half * s - dz * Math.cos(phi) * half * 0.7];
	};
	for (let n = 0; n < steps; n++) {
		const c = paint((n + 0.5) / steps);
		const inside: Xyz = [0, (spine[n] as Xyz)[1] - 0.05, 0];
		for (const s of [-1, 1]) {
			const tone = s > 0 ? c : shade(c, 0.86);
			if (n === steps - 1) f.tri(spine[n] as Xyz, edge(n, s), spine[n + 1] as Xyz, tone, inside);
			else f.quad(spine[n] as Xyz, edge(n, s), edge(n + 1, s), spine[n + 1] as Xyz, tone, inside);
		}
	}
	return spine[steps] as Xyz;
};
/**
 * A tuft of marram, about 0.3 tall: stiff rolled blades standing up from a tight foot, the inner ones near upright
 * and the outer ones leaning out and some bowed over at the tip; grey-green, dark at the foot and straw at the tips,
 * with a few dead blades and one or two pale seed spikes on stalks above the rest.
 */
const marram = (seed: number): Part[] => {
	const f = new Facets();
	const count = 30;
	for (let n = 0; n < count; n++) {
		const a = n * 2.39996 + seed + hash(seed + n) * 0.5;
		const out = Math.sqrt((n + 0.5) / count);
		const dead = hash(seed + n * 7) < 0.12;
		const lean = 0.04 + 0.55 * out * out + 0.12 * hash(seed + n * 3);
		const bend = 0.2 + (out > 0.55 && hash(seed + n * 13) > 0.4 ? 0.5 + 0.6 * hash(seed + n * 17) : 0.15 * hash(seed + n * 17));
		const length = (0.32 - 0.1 * out) * (0.75 + 0.4 * hash(seed + n * 5));
		const warm = hash(seed + n * 19) * 0.25;
		rolled(f, 0.014 * out * Math.cos(a), 0.014 * out * Math.sin(a), a, lean, bend, length, 0.0085, (t) => (dead ? mix(STRAW, shade(STRAW, 0.8), t) : t < 0.34 ? mix(MARRAM_FOOT, MARRAM, 0.4) : t < 0.67 ? mix(MARRAM, MARRAM_TIP, warm) : mix(MARRAM, MARRAM_TIP, 0.65 + warm)));
	}
	// Seed spikes: a stalk and a long narrow head, pale straw.
	for (let n = 0; n < 1 + (seed % 2); n++) {
		const a = seed * 1.7 + n * 2.6;
		const top = rolled(f, 0, 0, a, 0.12 + 0.1 * n, 0.05, 0.3 + 0.04 * hash(seed + n), 0.006, () => shade(STRAW, 0.9), 1);
		const [dx, dz] = [0.01 * Math.cos(a), 0.01 * Math.sin(a)];
		const tip: Xyz = [top[0] + dx * 0.8, top[1] + 0.065, top[2] + dz * 0.8];
		const ring: Xyz[] = [0, 1, 2, 3].map((k) => [top[0] + dx * 0.4 + 0.0055 * Math.cos((k * TAU) / 4 + a), top[1] + 0.028, top[2] + dz * 0.4 + 0.0055 * Math.sin((k * TAU) / 4 + a)]);
		for (let k = 0; k < 4; k++) {
			const [p, q] = [ring[k] as Xyz, ring[(k + 1) % 4] as Xyz];
			const middle: Xyz = [top[0] + dx * 0.4, top[1] + 0.03, top[2] + dz * 0.4];
			f.tri(top, p, q, shade(STRAW, k % 2 ? 0.8 : 0.95), middle);
			f.tri(tip, q, p, k % 2 ? STRAW : mix(STRAW, [1, 0.96, 0.84], 0.4), middle);
		}
	}
	// Dead blades lying out on the sand round its foot.
	for (let n = 0; n < 3; n++) rolled(f, 0, 0, seed + n * 2.2, 1.35, 0.15, 0.16 + 0.05 * hash(seed + n * 23), 0.01, () => STRAW, 1, 0.004);
	return [f.part()];
};

// ---- The tundra's mats ---------------------------------------------------------------------------------------

const LICHEN_PALE: Rgb = [0.68, 0.7, 0.54];
const LICHEN_MAP: Rgb = [0.66, 0.6, 0.18];
const LICHEN_RUST: Rgb = [0.5, 0.24, 0.1];
const MOSS: Rgb = [0.3, 0.36, 0.14];
const HEATH: Rgb = [0.17, 0.21, 0.09];
const HEATH_RED: Rgb = [0.42, 0.15, 0.09];
const HEATH_PURPLE: Rgb = [0.3, 0.14, 0.18];
const CAMPION: Rgb = [0.24, 0.4, 0.13];
const CAMPION_PINK: Rgb = [0.86, 0.28, 0.52];
const GRIT: Rgb = [0.5, 0.48, 0.44];
/** A mottle: mostly `base`, each face a little lighter or darker, and here and there a fleck of `other`. */
const mottle = (base: Rgb, other: Rgb, share: number, seed: number) => (ring: number, k: number, [x, y, z]: Xyz) => {
	const h = fleck(x, y, z, seed + k);
	return h < share ? other : toned(base, 0.82 + 0.3 * hash(h * 97 + ring) + (ring === 0 ? 0.08 : 0));
};
/**
 * What covers the tundra, about 0.4 across and lying low. Three kinds: lichen and moss in overlapping patches,
 * reindeer-moss pale over olive with rust and yellow map-lichen, and a couple of stones showing through; a mound of
 * heather and crowberry, dark olive mottled with rust and purple, knobbled with clumps of sprigs; and a tight cushion
 * of moss campion starred pink with a pale lichen patch beside it.
 */
const tundra = (seed: number, kind: number): Part[] => {
	const f = new Facets();
	const parts: Part[] = [];
	if (kind === 0) {
		pad(f, 0.02, 0.03, 0.2, 0.014, seed, 2, 10, mottle(MOSS, LICHEN_RUST, 0.14, seed), 4, 0.3);
		pad(f, -0.08, -0.05, 0.13, 0.03, seed + 1, 2, 9, mottle(LICHEN_PALE, MOSS, 0.12, seed + 1), 6, 0.3);
		pad(f, 0.11, -0.07, 0.09, 0.022, seed + 2, 2, 8, mottle(LICHEN_PALE, [0.86, 0.88, 0.78], 0.2, seed + 2), 5, 0.3);
		pad(f, 0.1, 0.12, 0.08, 0.012, seed + 3, 1, 8, mottle(LICHEN_RUST, HEATH_RED, 0.3, seed + 3), 3, 0.35);
		pad(f, -0.13, 0.11, 0.06, 0.008, seed + 4, 1, 7, mottle(LICHEN_MAP, [0.84, 0.82, 0.46], 0.3, seed + 4), 3, 0.3);
		for (let n = 0; n < 2; n++) parts.push(facetted(lump(0.035 + 0.015 * n, seed + n, 0.5, 0.25).translate(-0.17 + n * 0.3, 0.008, -0.12 + n * 0.2), ([, my], [, ny]) => toned(GRIT, ny > 0.5 ? 1.15 : 0.8 + my * 4)));
	} else if (kind === 1) {
		pad(f, 0, 0, 0.19, 0.06, seed, 3, 14, mottle(HEATH, HEATH_RED, 0.22, seed), 5, 0.24);
		pad(f, 0.15, 0.08, 0.1, 0.035, seed + 1, 2, 9, mottle(HEATH_PURPLE, HEATH_RED, 0.25, seed + 1), 4, 0.28);
		// Clumps of sprigs over it, breaking its outline, a few in flower.
		for (let n = 0; n < 12; n++) {
			const [a, r] = [n * 2.39996 + seed, 0.17 * Math.sqrt((n + 0.5) / 12)];
			const [x, z] = [r * Math.cos(a), r * Math.sin(a)];
			const y = 0.06 * (1 - (r / 0.19) ** 2) * 0.9;
			const paint = n % 6 === 0 ? ([0.5, 0.26, 0.48] as Rgb) : ([HEATH, HEATH_RED, HEATH, HEATH_PURPLE][n % 4] as Rgb);
			parts.push(facetted(lump(0.026 + 0.012 * hash(seed + n), seed + n, 0.5, 0.3, true).translate(x, y + 0.002, z), (_m, [, ny]) => toned(paint, ny > 0.5 ? 1.2 : ny < -0.2 ? 0.6 : 0.95)));
		}
	} else {
		pad(f, -0.02, 0, 0.14, 0.065, seed, 3, 12, (ring, k, [x, y, z]) => (ring > 0 && fleck(x, y, z, seed + k) > 0.6 ? toned(CAMPION_PINK, 0.9 + 0.2 * hash(k)) : toned(CAMPION, 0.85 + 0.3 * hash(k * 3 + ring))), 6, 0.12);
		pad(f, 0.14, 0.07, 0.1, 0.012, seed + 1, 2, 9, mottle(LICHEN_PALE, MOSS, 0.2, seed + 1), 5, 0.3);
		pad(f, 0.08, -0.12, 0.07, 0.01, seed + 2, 1, 8, mottle(LICHEN_RUST, LICHEN_MAP, 0.25, seed + 2), 3, 0.3);
	}
	return [f.part(), ...parts];
};

// ---- The tor -------------------------------------------------------------------------------------------------

/** Rock, painted white so each copy takes its island's stone: tops bleached and lichened, worn edges paler, sides grey, undersides dark, dark at the foot. */
const rockPaint = (mid: Xyz, n: Xyz, seed: number): Rgb => {
	const h = fleck(mid[0], mid[1], mid[2], seed);
	const face = n[1] > 0.75 ? 1.04 : n[1] > 0.3 ? 1.16 : n[1] > -0.3 ? 0.84 + 0.12 * h : 0.55;
	const foot = Math.max(0, 1 - mid[1] * 9) * 0.3;
	const lichen = n[1] > 0.3 && h > 0.6 ? 0.5 : 0;
	return mix(mix([face, face, face * 0.97], [0.82, 0.86, 0.6], lichen), [0.5, 0.47, 0.43], foot);
};
/**
 * A jointed block of granite: a box whose upper and lower edges have weathered off into a hipped chamfer, a pillow,
 * each corner a little out of true; stood with its foot's middle at `at`, turned `turn` about the upright and tipped
 * `tilt` about its own length. Twenty-eight faces.
 */
const block = (f: Facets, at: Xyz, w: number, h: number, d: number, turn: number, tilt: number, seed: number, round = 0.3) => {
	const c = Math.min(w, h, d) * round;
	const corners: Xyz[] = [];
	const rings: [number, number][] = [
		[c * 0.8, 0],
		[0, c * 0.8],
		[0, h - c],
		[c, h],
	];
	for (const [inset, y] of rings)
		for (const [q, [sx, sz]] of (
			[
				[-1, -1],
				[1, -1],
				[1, 1],
				[-1, 1],
			] as const
		).entries()) {
			// Each corner weathered its own amount, and each a little out of true.
			const [j, worn] = [Math.min(w, d) * 0.1, 0.5 + hash(seed * 3 + q)];
			const [lx, ly, lz] = [sx * (w / 2 - inset * worn) + (hash(seed + corners.length) - 0.5) * j, y + (hash(seed + corners.length * 3) - 0.5) * j * 0.5, sz * (d / 2 - inset * worn) + (hash(seed + corners.length * 7) - 0.5) * j];
			// Tipped about x (its length), then turned about the upright.
			const [ty, tz] = [ly * Math.cos(tilt) - lz * Math.sin(tilt), ly * Math.sin(tilt) + lz * Math.cos(tilt)];
			corners.push([at[0] + lx * Math.cos(turn) - tz * Math.sin(turn), at[1] + ty, at[2] + lx * Math.sin(turn) + tz * Math.cos(turn)]);
		}
	const inside = corners.reduce<Xyz>((s, q) => [s[0] + q[0] / 16, s[1] + q[1] / 16, s[2] + q[2] / 16], [0, 0, 0]);
	const face = (...k: number[]) => {
		const p = k.map((i) => corners[i] as Xyz);
		const [a, b, cc] = [p[0] as Xyz, p[1] as Xyz, p[2] as Xyz];
		const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(cc[0] - a[0], cc[1] - a[1], cc[2] - a[2])).normalize();
		const m = p.reduce<Xyz>((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length, s[2] + q[2] / p.length], [0, 0, 0]);
		const out = new THREE.Vector3(m[0] - inside[0], m[1] - inside[1], m[2] - inside[2]);
		if (n.dot(out) < 0) n.negate();
		const paint = rockPaint(m, [n.x, n.y, n.z], seed + (k[0] ?? 0));
		if (p.length === 4) f.quad(a, b, cc, p[3] as Xyz, paint, inside);
		else f.tri(a, b, cc, paint, inside);
	};
	face(12, 13, 14, 15);
	face(0, 1, 2, 3);
	for (let k = 0; k < 4; k++) {
		const k1 = (k + 1) % 4;
		face(k, k1, 4 + k1, 4 + k);
		face(4 + k, 4 + k1, 8 + k1, 8 + k);
		face(8 + k, 8 + k1, 12 + k1, 12 + k);
	}
};
/**
 * An outcrop of bare rock, about a unit across, as hills break through their turf: a granite tor of pillowed blocks
 * stacked in two or three piles, each block a little turned on the one below, with fallen blocks (clitter) round its
 * foot; or, for the third, a bed of slabs tipped up out of the ground in steps, a scarp of strata. Painted white,
 * so each copy takes its island's rock.
 */
const outcrop = (seed: number, kind: number): Part[] => {
	const f = new Facets();
	let k = seed * 101;
	if (kind === 2) {
		// Strata: slabs one on another, each shorter and set back, all tipped the same way, the lowest sunk.
		for (let n = 0; n < 5; n++) {
			const [w, d] = [0.95 - n * 0.14 + 0.05 * hash(k), 0.52 - n * 0.05];
			block(f, [-0.06 + n * 0.07, -0.07 + n * 0.1, (hash(k + 3) - 0.5) * 0.06], w, 0.13, d, 0.05 * (hash(k + 5) - 0.5), -0.28, k++, 0.12);
		}
		block(f, [0.22, -0.02, 0.36], 0.2, 0.1, 0.16, 0.7, 0.4, k++, 0.2);
		block(f, [-0.38, -0.02, 0.3], 0.14, 0.08, 0.12, 1.9, -0.3, k++, 0.2);
		block(f, [0.42, -0.02, -0.12], 0.13, 0.07, 0.1, 2.4, 0.2, k, 0.2);
	} else {
		// Piles of pillows: the first the tallest.
		const piles: [number, number, number][] = kind === 0 ? [[-0.12, -0.02, 4], [0.22, 0.12, 3], [0.05, -0.28, 2]] : [[0, 0, 4], [-0.3, 0.1, 2], [0.28, -0.08, 3]];
		for (const [x, z, high] of piles) {
			let [y, w, d] = [-0.03, 0.38 + 0.08 * hash(k), 0.34 + 0.08 * hash(k + 1)];
			let turn = hash(k + 2) * TAU;
			for (let n = 0; n < high; n++) {
				const h = (0.12 + 0.06 * hash(k + 3)) * (n === 0 ? 1.2 : 1);
				block(f, [x + (hash(k + 4) - 0.5) * 0.08 * n, y, z + (hash(k + 5) - 0.5) * 0.08 * n], w, h, d, turn, (hash(k + 6) - 0.5) * 0.16, k++, 0.34);
				y += h - 0.015;
				[w, d] = [w * (0.74 + 0.2 * hash(k)), d * (0.74 + 0.2 * hash(k + 1))];
				turn += (hash(k + 2) - 0.5) * 0.8;
			}
		}
		// Clitter: blocks fallen from it, lying tipped round its foot.
		for (let n = 0; n < 3; n++) {
			const a = seed + n * 2.3;
			block(f, [0.52 * Math.cos(a), -0.02, 0.42 * Math.sin(a)], 0.13 + 0.05 * hash(k), 0.08, 0.11, a, 0.35 * (hash(k + 1) - 0.5), k++, 0.3);
		}
	}
	return [f.part()];
};

// ---- Sea pinks on the cliff ----------------------------------------------------------------------------------

const THRIFT_LEAF: Rgb = [0.2, 0.33, 0.14];
const THRIFT_PINK: Rgb = [0.9, 0.3, 0.55];
/**
 * A cushion of sea pink (thrift) holding to a cliff, about 0.15 across: a tight dome bristling with short narrow
 * leaves, and pink heads on bare stalks above it, one or two gone papery. The third is a tuft of grass hanging off a
 * ledge, its blades falling over its edge in a fountain.
 */
const cliffTuft = (seed: number, kind: number): Part[] => {
	const f = new Facets();
	const parts: Part[] = [];
	const hanging = kind === 2;
	const [r, h] = [0.07, hanging ? 0.03 : 0.05];
	pad(f, 0, 0, r, h, seed, 3, 14, mottle(hanging ? [0.3, 0.42, 0.16] : THRIFT_LEAF, hanging ? [0.56, 0.54, 0.28] : [0.3, 0.42, 0.18], 0.2, seed), 7, 0.2);
	// The leaves: short blades standing out of the dome all over it, each square to it where it grows; a grass tuft's long, and falling.
	const leaves = hanging ? 18 : 14;
	for (let n = 0; n < leaves; n++) {
		const a = n * 2.39996 + seed;
		const out = hanging ? 0.75 + 0.25 * hash(seed + n * 3) : 0.85 + 0.15 * hash(seed + n * 3);
		const long = hanging ? 0.08 + 0.07 * hash(seed + n * 5) : 0.03 + 0.015 * hash(seed + n * 5);
		rolled(f, r * out * Math.cos(a), r * out * Math.sin(a), a, hanging ? 1.1 : 1.0, hanging ? 1.4 : 0.9, long, 0.008, (t) => (hanging ? mix([0.34, 0.46, 0.18], [0.7, 0.66, 0.38], t) : mix(THRIFT_LEAF, [0.36, 0.48, 0.2], t)), 2, h * (1 - out * out) * 0.9 + 0.004);
	}
	if (!hanging) {
		const heads = 6 + kind * 2;
		for (let n = 0; n < heads; n++) {
			const [a, rr] = [n * 2.39996 + seed, 0.045 * Math.sqrt((n + 0.5) / heads)];
			const tall = 0.09 + 0.05 * hash(seed + n * 7);
			const top: Xyz = [rr * 1.7 * Math.cos(a), tall, rr * 1.7 * Math.sin(a)];
			f.tri([rr * Math.cos(a) - 0.0025 * Math.sin(a), 0.03, rr * Math.sin(a) + 0.0025 * Math.cos(a)], [rr * Math.cos(a) + 0.0025 * Math.sin(a), 0.03, rr * Math.sin(a) - 0.0025 * Math.cos(a)], top, [0.36, 0.42, 0.2], [0, tall / 2, 0]);
			const faded = hash(seed + n * 11) < 0.16;
			const paint: Rgb = faded ? [0.66, 0.52, 0.44] : toned(THRIFT_PINK, 0.9 + 0.2 * hash(seed + n));
			parts.push(facetted(new THREE.IcosahedronGeometry(0.0115, 0).scale(1, 0.85, 1).rotateY(n).translate(top[0], top[1] + 0.006, top[2]), (_m, [, ny]) => (ny > 0.4 ? mix(paint, [1, 0.72, 0.86], 0.25) : ny < -0.3 ? shade(paint, 0.62) : paint)));
		}
	}
	return [f.part(), ...parts];
};

// ---- On the reef ---------------------------------------------------------------------------------------------

/**
 * A plate of table coral, `r` across from its middle at (`x`, `y`, `z`): flat, its edge lobed and turned up a little,
 * ridged from the middle out where its branchlets run; underneath it falls away to the trunk as an umbrella does.
 * Its top is the coral's colour paling to `rim` at the growing edge, its underside dark, and its edge `rim`.
 */
const plate = (f: Facets, x: number, y: number, z: number, r: number, seed: number, top: Rgb, rim: Rgb) => {
	const [rings, around] = [3, 16];
	const corner = (i: number, k: number, under: boolean): Xyz => {
		const a = (k / around) * TAU;
		const t = i / rings;
		const lobe = 1 + 0.12 * Math.sin(5 * a + seed) + 0.07 * Math.sin(11 * a + seed * 2) + 0.06 * (hash(seed + (k % around)) - 0.5);
		const rr = r * t * (1 + (lobe - 1) * t);
		const lift = r * (0.03 * t + 0.09 * t ** 4) + (k % 2 && i > 0 ? r * 0.02 * t : 0);
		return [x + rr * Math.cos(a), y + lift - (under ? r * (0.22 * (1 - t) ** 1.5 + 0.025) : 0), z + rr * Math.sin(a)];
	};
	for (let k = 0; k < around; k++) {
		const ridge = k % 2 ? 1 : 0.9;
		for (const under of [false, true]) {
			const look = under ? "down" : "up";
			const paint = (i: number): Rgb => (under ? shade(top, 0.4 + 0.08 * i) : i === rings - 1 ? toned(rim, 0.9 + 0.1 * ridge) : toned(mix(top, rim, i * 0.3), ridge * (0.88 + 0.24 * hash(seed + k * 7 + i))));
			f.tri(corner(0, 0, under), corner(1, k, under), corner(1, k + 1, under), paint(0), look);
			for (let i = 1; i < rings; i++) f.quad(corner(i, k, under), corner(i + 1, k, under), corner(i + 1, k + 1, under), corner(i, k + 1, under), paint(i), look);
		}
		f.quad(corner(rings, k, false), corner(rings, k + 1, false), corner(rings, k + 1, true), corner(rings, k, true), mix(rim, [1, 0.97, 0.9], 0.2), [x, y, z]);
	}
	// The branchlets: short stubs standing up all over its top, the growing tips pale.
	for (let n = 0; n < Math.round(r * 36); n++) {
		const [a, t] = [n * 2.39996 + seed, 0.25 + 0.7 * Math.sqrt(hash(seed + n * 5))];
		const [bx, bz] = [x + r * t * Math.cos(a), z + r * t * Math.sin(a)];
		const by = y + r * (0.03 * t + 0.09 * t ** 4);
		const [s, tall] = [r * 0.035, r * (0.05 + 0.04 * hash(seed + n))];
		const foot: Xyz[] = [0, 1, 2].map((q) => [bx + s * Math.cos(a + (q * TAU) / 3), by, bz + s * Math.sin(a + (q * TAU) / 3)]);
		for (let q = 0; q < 3; q++) f.tri(foot[q] as Xyz, foot[(q + 1) % 3] as Xyz, [bx, by + tall, bz], q ? mix(top, rim, 0.6) : rim, [bx, by, bz]);
	}
};
/**
 * A table coral a unit across: a short stout trunk under a wide flat plate, in three colourings, olive-brown, violet
 * and coral pink, each paling to its growing edge. The second has a smaller tier grown off its trunk below the first.
 */
const tableCoral = (seed: number, kind: number): Part[] => {
	const f = new Facets();
	const colours: [Rgb, Rgb][] = [
		[
			[0.4, 0.38, 0.2],
			[0.78, 0.72, 0.42],
		],
		[
			[0.42, 0.24, 0.6],
			[0.76, 0.52, 0.88],
		],
		[
			[0.8, 0.32, 0.36],
			[0.98, 0.64, 0.32],
		],
	];
	const [top, rim] = colours[kind] as [Rgb, Rgb];
	const tall = 0.32 + 0.04 * hash(seed);
	plate(f, 0.02, tall, 0, 0.5, seed, top, rim);
	if (kind === 1) plate(f, -0.2, tall * 0.6, 0.12, 0.24, seed + 3, shade(top, 0.95), rim);
	return [f.part(), p(stem([[0, -0.02, 0], [0.01, tall * 0.4, 0], [0.02, tall - 0.08, 0]], 0.1, 0.07, 6), shade(top, 0.55))];
};

/**
 * A sponge's body turned about the upright from [radius, y] stations, open at the top down to `deep`: its outside
 * ribbed (a barrel sponge's buttresses, paler on the ribs and dark in the grooves) or left smooth and a little
 * uneven, darker toward its foot; a worn pale lip; and dark inside.
 */
const vessel = (f: Facets, x: number, z: number, stations: readonly (readonly [number, number])[], around: number, ribbed: boolean, deep: number, paint: Rgb, seed: number) => {
	const [rt, yt] = stations[stations.length - 1] as readonly [number, number];
	const wall = rt * 0.18;
	const corner = (r: number, y: number, k: number, rib = true): Xyz => {
		const a = (k / around) * TAU;
		const ridge = rib && ribbed ? (k % 2 ? 1 : 0.86) : 1 + 0.05 * Math.sin(a * 3 + seed + y * 9);
		return [x + r * ridge * Math.cos(a), y, z + r * ridge * Math.sin(a)];
	};
	for (let k = 0; k < around; k++) {
		const groove = ribbed ? (k % 2 ? 1.1 : 0.8) : k % 2 ? 1 : 0.93;
		for (let i = 0; i + 1 < stations.length; i++) {
			const [[r0, y0], [r1, y1]] = [stations[i] as readonly [number, number], stations[i + 1] as readonly [number, number]];
			const foot = 0.65 + 0.35 * (i / (stations.length - 2));
			f.quad(corner(r0, y0, k), corner(r0, y0, k + 1), corner(r1, y1, k + 1), corner(r1, y1, k), toned(paint, groove * foot * (0.92 + 0.16 * fleck(x + k, y0, z, seed))), [x, (y0 + y1) / 2, z]);
		}
		// The lip and the dark inside.
		const [o0, o1, i0, i1] = [corner(rt, yt, k), corner(rt, yt, k + 1), corner(rt - wall, yt, k, false), corner(rt - wall, yt, k + 1, false)];
		f.quad(o0, o1, i1, i0, mix(paint, [1, 0.95, 0.85], 0.3), "up");
		const [b0, b1] = [corner((rt - wall) * 0.75, yt - deep, k, false), corner((rt - wall) * 0.75, yt - deep, k + 1, false)];
		f.quad(i0, i1, b1, b0, shade(paint, 0.36), { toward: [x, yt - deep / 2, z] });
		f.tri([x, yt - deep - 0.02, z], b0, b1, shade(paint, 0.22), "up");
	}
};
/** A smooth flaring body's stations: `r0` at its foot to `r1` at its lip, `tall` high, flaring most near the top. */
const flaring = (r0: number, r1: number, tall: number, steps = 5): [number, number][] => Array.from({ length: steps + 1 }, (_, n) => [r0 + (r1 - r0) * (n / steps) ** 1.4, -0.02 + (tall + 0.02) * (n / steps)]);
/**
 * Sponges of the reef wall, about a unit tall: a giant barrel sponge, red-brown, its sides buttressed with ribs and
 * its mouth wide; a pair of tall vase sponges flaring to the lip, lavender and pink; and a clump of yellow tubes.
 */
const sponge = (seed: number, kind: number): Part[] => {
	const f = new Facets();
	if (kind === 0)
		vessel(
			f,
			0,
			0,
			[
				[0.3, -0.02],
				[0.4, 0.16],
				[0.45, 0.4],
				[0.44, 0.6],
				[0.4, 0.74],
			],
			16,
			true,
			0.45,
			[0.55, 0.22, 0.14],
			seed,
		);
	else if (kind === 1) {
		vessel(f, 0.08, 0, flaring(0.1, 0.27, 0.95), 10, false, 0.6, [0.62, 0.42, 0.8], seed);
		vessel(f, -0.24, 0.16, flaring(0.07, 0.18, 0.6, 4), 9, false, 0.4, [0.85, 0.42, 0.62], seed + 1);
	} else
		for (let n = 0; n < 4; n++) {
			const [a, r, tall] = [n * 1.9 + seed, n ? 0.17 : 0, 0.75 - 0.14 * n];
			vessel(
				f,
				r * Math.cos(a),
				r * Math.sin(a),
				[
					[0.1, -0.02],
					[0.085, tall * 0.55],
					[0.11, tall],
				],
				7,
				false,
				0.3,
				toned([0.9, 0.62, 0.1], 0.9 + 0.08 * n),
				seed + n,
			);
		}
	return [f.part()];
};

/** Pushes a part's corners in or out a little, those shared between faces together. */
const lump2 = (g: Part, seed: number, rough: number): Part => {
	const at = g.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
		const k = 1 + (hash(Math.round(x * 977) * 7 + Math.round(y * 977) * 131 + Math.round(z * 977) * 1009 + seed * 17) - 0.5) * 2 * rough;
		at.setXYZ(i, x * k, y * k, z * k);
	}
	return g;
};
const RUBBLE_BLEACHED: Rgb = [0.84, 0.8, 0.68];
const RUBBLE_DULL: Rgb = [0.5, 0.5, 0.34];
const RUBBLE_PINK: Rgb = [0.78, 0.44, 0.42];
/**
 * Rubble a unit across, fanned out from the foot of a drop (at −x): broken sticks of branching coral, bleached, or
 * furred dull with weed, or crusted pink, among chunks and a dead head or two, thick at the foot and thinning out.
 * The third is a scree fan of angular grey stones, the big ones run furthest.
 */
const rubble = (seed: number, kind: number): Part[] => {
	const parts: Part[] = [];
	const scree = kind === 2;
	const apex = -0.48;
	const count = scree ? 26 : 30;
	for (let n = 0; n < count; n++) {
		const out = hash(seed * 7 + n) ** 0.85;
		const [a, r] = [(hash(seed + n * 3) - 0.5) * 1.5 * (0.5 + out * 0.5), 0.06 + 0.86 * out];
		const [x, z] = [apex + r * Math.cos(a), r * Math.sin(a)];
		const turn = hash(seed + n * 11) * TAU;
		if (scree) {
			// An angular stone, tipped as it came to rest: bigger the further it ran.
			const size = 0.035 + 0.06 * out * (0.5 + hash(seed + n * 5));
			const g = new THREE.BoxGeometry(size * 1.3, size * 0.6, size).rotateX(0.4 * (hash(seed + n) - 0.5)).rotateY(turn);
			parts.push(facetted(lump2(g, seed + n, 0.22).translate(x, size * 0.22, z), (m, nn) => toned(rockPaint([m[0], m[1] - 0.05, m[2]], nn, seed + n), 0.6 * (0.85 + 0.3 * hash(seed + n * 13)))));
		} else if (n % 3 === 2) {
			const size = (0.035 + 0.03 * hash(seed + n * 5)) * (1.2 - out * 0.5);
			const paint = [RUBBLE_BLEACHED, RUBBLE_DULL, RUBBLE_PINK][(n >> 1) % 3] as Rgb;
			const g = lump2(new THREE.IcosahedronGeometry(size, 0).scale(1.2, 0.55, 0.9).rotateY(turn), seed + n, 0.25);
			parts.push(facetted(g.translate(x, size * 0.3, z), (_m, [, ny]) => toned(paint, ny > 0.4 ? 1.08 : ny < -0.2 ? 0.6 : 0.85)));
		} else {
			// A broken stick, lying, sometimes with the stub of a fork.
			const size = (0.05 + 0.05 * hash(seed + n * 5)) * (1.2 - out * 0.4);
			const [dx, dz] = [Math.cos(turn) * size, Math.sin(turn) * size];
			const paint = [RUBBLE_BLEACHED, RUBBLE_DULL, RUBBLE_BLEACHED, RUBBLE_PINK][n % 4] as Rgb;
			const y = 0.016 + 0.012 * hash(seed + n * 17);
			parts.push(facetted(beam([x - dx, y, z - dz], [x + dx, y + 0.012, z + dz], 0.026, 0.022), (_m, [, ny]) => toned(paint, ny > 0.5 ? 1.05 : ny < -0.5 ? 0.55 : 0.82)));
			if (n % 4 === 1) parts.push(facetted(beam([x, y, z], [x + dx * 0.3 - dz * 0.6, y + 0.035, z + dz * 0.3 + dx * 0.6], 0.02, 0.017), (_m, [, ny]) => toned(paint, ny > 0.5 ? 1 : 0.78)));
		}
	}
	if (!scree) for (let n = 0; n < 2; n++) parts.push(facetted(lump(0.06 + 0.02 * n, seed + n, 0.6, 0.3, true).translate(-0.38 + n * 0.14, 0.03, (n - 0.5) * 0.22), ([mx, my, mz], [, ny]) => toned(fleck(mx, my, mz, seed) > 0.55 ? RUBBLE_DULL : RUBBLE_BLEACHED, ny > 0.3 ? 1 : 0.68)));
	return parts;
};

const TROPIC: readonly [Rgb, Rgb, Rgb] = [JUNGLE, JUNGLE2, JUNGLE3];
const TEMPERATE: readonly [Rgb, Rgb, Rgb] = [OAK, OAK2, shade(OAK, 0.82)];
const several = (make: (seed: number) => Part[], count = 3, under = 0.62) => Array.from({ length: count }, (_, n) => proto(make(n * 13 + 5), under));
/** One of each of a model's three kinds, in that order. */
const kinds = (make: (seed: number, kind: number) => Part[], under = 0.62) => [0, 1, 2].map((kind) => proto(make(kind * 13 + 5, kind), under));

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
	// What the placement rules draw (terrain/place.ts).
	shells: several(shells, 3, 1),
	marram: several(marram, 3, 1),
	tundra: kinds(tundra, 0.85),
	outcrop: kinds(outcrop, 1),
	thrift: kinds(cliffTuft, 0.85),
	tableCoral: kinds(tableCoral, 1),
	sponge: kinds(sponge, 1),
	rubble: kinds(rubble, 0.9),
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
