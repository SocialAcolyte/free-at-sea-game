/**
 * Models sculpted in code rather than by hand: a shape is said as a signed distance (how far a point is outside it,
 * below 0 inside), with smooth unions to join lumps and noise to roughen them, then meshed with surface nets over a
 * grid and brought down to a few levels of detail by meshoptimizer's simplifier (three's own bundled copy). Each
 * level is flat-shaded and painted a face at a time, as the game's other models are, so a sculpted rock sits among
 * hand-built ones. All of them are a unit or so across, their foot at y = 0, and stamped many times by `scatter.ts`.
 */
import * as THREE from "three";
import { MeshoptSimplifier } from "three/examples/jsm/libs/meshopt_simplifier.module.js";
import type { Rgb } from "./shapes";

/** A signed distance: below 0 inside the shape. */
export type Sdf = (x: number, y: number, z: number) => number;

const fract = (v: number) => v - Math.floor(v);
const hash3 = (x: number, y: number, z: number, seed: number) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453);
/** Smooth value noise in three dimensions, -1 to 1. */
export const noise3 = (x: number, y: number, z: number, seed = 0) => {
	const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
	const [fx, fy, fz] = [x - ix, y - iy, z - iz];
	const [ux, uy, uz] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)];
	const c = (dx: number, dy: number, dz: number) => hash3(ix + dx, iy + dy, iz + dz, seed);
	const lx = (y0: number, z0: number) => c(0, y0, z0) + (c(1, y0, z0) - c(0, y0, z0)) * ux;
	const ly = (z0: number) => lx(0, z0) + (lx(1, z0) - lx(0, z0)) * uy;
	return (ly(0) + (ly(1) - ly(0)) * uz) * 2 - 1;
};
/** Noise in octaves, each half the size and half the weight of the last. */
export const fbm = (x: number, y: number, z: number, seed = 0, octaves = 4) => {
	let [sum, weight, scale] = [0, 0.5, 1];
	for (let o = 0; o < octaves; o++) {
		sum += weight * noise3(x * scale, y * scale, z * scale, seed + o * 7);
		weight *= 0.5;
		scale *= 2.03;
	}
	return sum;
};
/** Joins two shapes with a fillet `k` wide where they meet (the polynomial smooth minimum). */
export const smin = (a: number, b: number, k: number) => {
	const h = Math.max(k - Math.abs(a - b), 0) / k;
	return Math.min(a, b) - h * h * k * 0.25;
};
export const sphere = (x: number, y: number, z: number, r: number) => Math.hypot(x, y, z) - r;
/** An ellipsoid's distance, near enough for meshing (the usual bound). */
export const ellipsoid = (x: number, y: number, z: number, a: number, b: number, c: number) => {
	const k0 = Math.hypot(x / a, y / b, z / c);
	const k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c));
	return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -Math.min(a, b, c);
};
/** A rod from `a` to `b`, `r` thick. */
export const capsule = (x: number, y: number, z: number, a: readonly number[], b: readonly number[], r: number) => {
	const [ax, ay, az] = [a[0] ?? 0, a[1] ?? 0, a[2] ?? 0];
	const [bx, by, bz] = [(b[0] ?? 0) - ax, (b[1] ?? 0) - ay, (b[2] ?? 0) - az];
	const [px, py, pz] = [x - ax, y - ay, z - az];
	const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1)));
	return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - r;
};

/**
 * Surface nets: one vertex in every cell of the grid the surface passes through (at the mean of where it crosses the
 * cell's edges), and a quad across every grid edge it crosses. Watertight, and far fewer slivers than marching cubes.
 * The grid spans `min` to `max` in `n` cells a side.
 */
export const surfaceNets = (sdf: Sdf, min: readonly [number, number, number], max: readonly [number, number, number], n: number) => {
	const step = [(max[0] - min[0]) / n, (max[1] - min[1]) / n, (max[2] - min[2]) / n] as const;
	const side = n + 1;
	const field = new Float32Array(side * side * side);
	for (let k = 0; k < side; k++) for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) field[i + side * (j + side * k)] = sdf(min[0] + i * step[0], min[1] + j * step[1], min[2] + k * step[2]);
	const at = (i: number, j: number, k: number) => field[i + side * (j + side * k)] ?? 1;
	const cellOf = new Int32Array(n * n * n).fill(-1);
	const positions: number[] = [];
	const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1] as const);
	const edges = [
		[0, 1],
		[2, 3],
		[4, 5],
		[6, 7],
		[0, 2],
		[1, 3],
		[4, 6],
		[5, 7],
		[0, 4],
		[1, 5],
		[2, 6],
		[3, 7],
	] as const;
	for (let k = 0; k < n; k++) {
		for (let j = 0; j < n; j++) {
			for (let i = 0; i < n; i++) {
				const v = corners.map(([a, b, c]) => at(i + a, j + b, k + c));
				let inside = 0;
				for (const d of v) if (d < 0) inside++;
				if (inside === 0 || inside === 8) continue;
				let [sx, sy, sz, count] = [0, 0, 0, 0];
				for (const [e0, e1] of edges) {
					const [d0, d1] = [v[e0] ?? 0, v[e1] ?? 0];
					if (d0 < 0 === d1 < 0) continue;
					const t = d0 / (d0 - d1);
					const [c0, c1] = [corners[e0] ?? [0, 0, 0], corners[e1] ?? [0, 0, 0]];
					sx += c0[0] + (c1[0] - c0[0]) * t;
					sy += c0[1] + (c1[1] - c0[1]) * t;
					sz += c0[2] + (c1[2] - c0[2]) * t;
					count++;
				}
				cellOf[i + n * (j + n * k)] = positions.length / 3;
				positions.push(min[0] + (i + sx / count) * step[0], min[1] + (j + sy / count) * step[1], min[2] + (k + sz / count) * step[2]);
			}
		}
	}
	const index: number[] = [];
	const cell = (i: number, j: number, k: number) => (i < 0 || j < 0 || k < 0 || i >= n || j >= n || k >= n ? -1 : (cellOf[i + n * (j + n * k)] ?? -1));
	const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
		if (a < 0 || b < 0 || c < 0 || d < 0) return;
		// Wound counter-clockwise seen from outside, so each face's normal looks out of the shape and the sun lights its top.
		if (flip) index.push(a, b, c, a, c, d);
		else index.push(a, c, b, a, d, c);
	};
	// Each grid edge from point (i, j, k) along x, y or z, shared by the four cells round it.
	for (let k = 0; k < side; k++) {
		for (let j = 0; j < side; j++) {
			for (let i = 0; i < side; i++) {
				const here = at(i, j, k) < 0;
				if (i < n && here !== at(i + 1, j, k) < 0) quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), here);
				if (j < n && here !== at(i, j + 1, k) < 0) quad(cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1), here);
				if (k < n && here !== at(i, j, k + 1) < 0) quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), here);
			}
		}
	}
	return { positions: new Float32Array(positions), index: new Uint32Array(index) };
};

/** How a sculpted model is painted: each face from where its middle is and which way it faces. */
export type Painter = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => Rgb;

/** One level of a model: flat-shaded triangles, each face its own paint (`aTint`), as `flora.ts`'s models are. */
const flat = (positions: Float32Array, index: Uint32Array, paint: Painter) => {
	const count = index.length;
	const [position, normal, tint] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3)];
	for (let t = 0; t < count; t += 3) {
		const [a, b, c] = [(index[t] ?? 0) * 3, (index[t + 1] ?? 0) * 3, (index[t + 2] ?? 0) * 3];
		const p = (o: number) => positions[o] ?? 0;
		const [ax, ay, az, bx, by, bz, cx, cy, cz] = [p(a), p(a + 1), p(a + 2), p(b), p(b + 1), p(b + 2), p(c), p(c + 1), p(c + 2)];
		let [nx, ny, nz] = [(by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)];
		const length = Math.hypot(nx, ny, nz) || 1;
		[nx, ny, nz] = [nx / length, ny / length, nz / length];
		const [r, g, bl] = paint((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3, nx, ny, nz);
		const o = t * 3;
		position.set([ax, ay, az, bx, by, bz, cx, cy, cz], o);
		for (let k = 0; k < 9; k += 3) {
			normal[o + k] = nx;
			normal[o + k + 1] = ny;
			normal[o + k + 2] = nz;
			tint[o + k] = r;
			tint[o + k + 1] = g;
			tint[o + k + 2] = bl;
		}
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
	geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
	geometry.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	geometry.computeBoundingSphere();
	return geometry;
};

export interface Sculpted {
	/** Finest first: each level about a quarter of the triangles of the one before. */
	levels: THREE.BufferGeometry[];
	triangles: number[];
}

/** Whether the simplifier's WebAssembly is ready; `sculpt` waits for it. */
export const sculptReady = () => MeshoptSimplifier.ready;

/**
 * Sculpts a model: meshes `sdf` over the box, then keeps the given shares of its triangles, each level simplified
 * from the full mesh (meshoptimizer's `simplify`, borders free to move since a closed shape has none). Only once
 * `sculptReady()` has resolved.
 */
export const sculpt = (sdf: Sdf, box: readonly [readonly [number, number, number], readonly [number, number, number]], n: number, paint: Painter, shares: readonly number[] = [1, 0.25, 0.06]): Sculpted => {
	const { positions, index } = surfaceNets(sdf, box[0], box[1], n);
	const levels: THREE.BufferGeometry[] = [];
	const triangles: number[] = [];
	for (const share of shares) {
		let kept: Uint32Array<ArrayBufferLike> = index;
		if (share < 1 && MeshoptSimplifier.supported) {
			const target = Math.max(36, Math.floor((index.length * share) / 3) * 3);
			[kept] = MeshoptSimplifier.simplify(index, positions, 3, target, 0.08, ["Prune"]);
		}
		levels.push(flat(positions, kept, paint));
		triangles.push(kept.length / 3);
	}
	return { levels, triangles };
};

// ---------------------------------------------------------------------------------------------------------------
// The island's sculpted models.
// ---------------------------------------------------------------------------------------------------------------

const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * A boulder about a unit across, sat in the ground: two lumps run together and then broken along a few flat
 * cleavage faces, the way weathered granite splits, so it reads as stone and not as a pebble blown up; a little
 * weathering over that, and shallow bedding grooves. Flattened where it beds. Painted white so each copy takes its
 * rock's colour: pale on the faces the weather bleaches, a mid grey on its sides, dark under its overhangs and at its
 * foot, with lichen on top and its corners worn paler.
 */
export const boulderSdf = (seed: number): Sdf => {
	// The cleavage faces: four round its sides, leaning in a little, and one across its crown.
	const cuts = Array.from({ length: 5 }, (_, k) => {
		const a = seed * 1.7 + k * 1.9 + 0.4 * Math.sin(seed * 3 + k);
		const tilt = k === 4 ? 0.25 : 1.05 + 0.25 * Math.sin(seed + k * 1.3);
		const n = [Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)] as const;
		return { n, h: k === 4 ? 0.58 + 0.06 * (seed % 2) : 0.4 + 0.06 * Math.sin(seed * 2 + k) };
	});
	return (x, y, z) => {
		const a = ellipsoid(x, y - 0.18, z, 0.55, 0.42 + 0.1 * (seed % 2), 0.48);
		const b = ellipsoid(x - 0.28, y - 0.12, z + 0.18, 0.34, 0.3, 0.36);
		let d = smin(a, b, 0.22);
		for (const { n, h } of cuts) d = Math.max(d, n[0] * x + n[1] * (y - 0.12) + n[2] * z - h);
		// Weathering: broad dents and fine grit, kept shallow so the faces stay flat.
		d += 0.045 * fbm(x * 2.1, y * 2.1, z * 2.1, seed, 3) + 0.012 * noise3(x * 11, y * 11, z * 11, seed + 3);
		// Bedding planes: shallow grooves across it, tilted a little.
		d += 0.01 * Math.max(0, Math.sin((y + 0.2 * x) * 26 + seed));
		// Sat in the ground.
		return Math.max(d, -(y + 0.02));
	};
};
export const paintRock: Painter = (x, y, z, nx, ny, nz) => {
	const grain = 0.96 + 0.1 * noise3(x * 6, y * 6, z * 6, 5);
	// Three tones by which way a face looks: bleached on top, grey on the sides, dark where it overhangs.
	const facing = ny > 0.55 ? 1.06 : ny > -0.2 ? 0.9 : 0.66;
	// Worn paler where its faces meet: the faces that look neither up nor squarely out are its corners.
	const corner = clamp01(1 - Math.abs(Math.abs(ny) - 0.5) * 3.2) * 0.12 * clamp01(Math.hypot(nx, nz) * 2);
	const lichen = clamp01((ny - 0.55) * 3) * clamp01(0.5 + noise3(x * 4, y * 4, z * 4, 9));
	const foot = clamp01(1 - y * 5);
	const tone = Math.min(1, grain * facing + corner);
	return mixRgb(mixRgb([tone, tone, tone * 0.97], [0.82, 0.86, 0.6], lichen * 0.5), [0.5, 0.47, 0.43], foot * 0.55);
};

/** A bleached log the sea threw up, a unit long: bent, with the stubs of two branches, grooved along its grain. */
export const driftwoodSdf =
	(seed: number): Sdf =>
	(x, y, z) => {
		const bend = 0.08 * Math.sin(x * 2.4 + seed);
		const r = 0.075 * (1 - 0.25 * x) + 0.01 * noise3(x * 5, 0, 0, seed);
		let d = capsule(x, y - 0.07 - bend * 0.3, z - bend, [-0.5, 0, 0], [0.5, 0, 0], 1) + 1 - r;
		d = smin(d, capsule(x, y, z, [0.1, 0.08, 0], [0.24, 0.2, 0.12 + 0.05 * (seed % 2)], 0.028), 0.05);
		d = smin(d, capsule(x, y, z, [-0.25, 0.07, 0], [-0.36, 0.12, -0.15], 0.022), 0.04);
		// The grain: grooves round it along its length, and the ends worn round.
		const around = Math.atan2(y - 0.07, z - bend);
		d += 0.006 * Math.sin(around * 9 + x * 1.5) + 0.004 * noise3(x * 30, y * 30, z * 30, seed + 1);
		return Math.max(d, -(y + 0.005));
	};
export const paintDriftwood: Painter = (x, y, z) => {
	const streak = 0.5 + 0.5 * Math.sin(x * 40 + noise3(x * 3, y * 9, z * 9, 2) * 4);
	return mixRgb([0.78, 0.74, 0.66], [0.6, 0.55, 0.47], streak * 0.45 + clamp01(0.06 - y) * 4);
};

/**
 * A low leafy bush, a unit across: a dome of leaf clusters, a ring of them round its skirt, a few over those and one
 * on top, each of its own size, run together only a little so the gaps between them stay as shadow. Over that a
 * ruffle about a leaf across, so the outline breaks up and the light falls on it in flecks, as on leaves, not on moss.
 */
export const shrubSdf = (seed: number): Sdf => {
	const clusters: [number, number, number, number][] = [[0, 0.24, 0, 0.27]];
	for (let n = 0; n < 7; n++) {
		const a = (n / 7) * Math.PI * 2 + seed * 0.9 + 0.3 * Math.sin(seed + n * 2.1);
		const r = 0.3 + 0.05 * Math.sin(seed * 2 + n * 1.7);
		clusters.push([r * Math.cos(a), 0.16 + 0.04 * Math.sin(n * 2.6 + seed), r * Math.sin(a), 0.15 + 0.04 * Math.abs(Math.sin(seed + n * 1.3))]);
	}
	for (let n = 0; n < 4; n++) {
		const a = (n / 4) * Math.PI * 2 + seed * 1.3 + 0.5;
		clusters.push([0.17 * Math.cos(a), 0.34 + 0.03 * Math.sin(n + seed), 0.17 * Math.sin(a), 0.14 + 0.02 * Math.sin(seed * 3 + n)]);
	}
	clusters.push([0.03 * Math.sin(seed), 0.42, 0.03 * Math.cos(seed), 0.12]);
	return (x, y, z) => {
		let d = 1e3;
		for (const [cx, cy, cz, r] of clusters) d = smin(d, sphere(x - cx, y - cy, z - cz, r), 0.06);
		// The leaves: crinkled at about a leaf's size, standing proud of the clusters' skins in little points.
		d += 0.045 * (Math.abs(noise3(x * 11, y * 11, z * 11, seed + 11)) - 0.35) + 0.02 * noise3(x * 19, y * 19, z * 19, seed + 4);
		return Math.max(d, -(y + 0.01));
	};
};
/** Leaves face by face: each its own shade, yellower where the sun reaches the tops, a deep blue-green inside and under. */
export const paintShrub: Painter = (x, y, z, _nx, ny) => {
	const lit = clamp01(0.35 + 0.45 * ny + 1.1 * (y - 0.22));
	// How far out of the bush the face is: the inside, where the light does not reach, is darkest.
	const out = clamp01((Math.hypot(x, (y - 0.2) * 1.3, z) - 0.18) / 0.3);
	const fleck = 0.84 + 0.3 * fract(Math.sin(Math.round(x * 60) * 12.9898 + Math.round(y * 60) * 78.233 + Math.round(z * 60) * 37.719) * 43758.5453);
	const [r, g, b] = mixRgb(mixRgb([0.36, 0.42, 0.44], [0.78, 0.84, 0.7], out), [1, 1, 0.66], lit * out);
	return [Math.min(1, r * fleck), Math.min(1, g * fleck), Math.min(1, b * fleck)];
};

/** The island's sculpted models, made once: three of each, so copies are not all alike. Lite keeps the coarser grid. */
export const sculptIsland = (lite = false) => {
	const res = lite ? 22 : 30;
	const many = (sdf: (seed: number) => Sdf, box: readonly [readonly [number, number, number], readonly [number, number, number]], paint: Painter, n = res) => [0, 1, 2].map((seed) => sculpt(sdf(seed), box, n, paint));
	return {
		boulder: many(boulderSdf, [
			[-0.75, -0.06, -0.7],
			[0.6, 0.8, 0.7],
		], paintRock),
		driftwood: many(driftwoodSdf, [
			[-0.62, -0.02, -0.3],
			[0.62, 0.32, 0.3],
		], paintDriftwood, res + 10),
		shrub: many(shrubSdf, [
			[-0.62, -0.02, -0.62],
			[0.62, 0.6, 0.62],
		], paintShrub),
	};
};
