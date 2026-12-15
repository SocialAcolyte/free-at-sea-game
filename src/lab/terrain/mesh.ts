/**
 * A generated sea's terrain as flat-shaded meshes for the lab: the ground as one grid, fine round a point and coarser
 * away from it (so a diver's few square units and the whole sea are one mesh, with no seams), coloured either the
 * game's way (`paint.ts`, as scenery.ts paints its islands) or by what the rules read (the ground type, the height,
 * light, shelter, wet, slope, the distance from the shore); and, for the slice view, the face of a cut through it.
 */
import * as THREE from "three";
import type { FieldTerrain } from "@/game/terrain/field";
import { paint, type Rgb } from "@/game/terrain/paint";
import type { Ground, Sample } from "@/game/terrain/types";

export { paint };

/** What the ground is coloured by. */
export type ColourBy = "game" | "ground" | "height" | "light" | "shelter" | "wet" | "slope" | "shore";
export const COLOUR_BY: readonly { id: ColourBy; label: string }[] = [
	{ id: "game", label: "Game paint" },
	{ id: "ground", label: "Ground type" },
	{ id: "height", label: "Height / depth" },
	{ id: "light", label: "Light on the bottom" },
	{ id: "shelter", label: "Shelter" },
	{ id: "wet", label: "Wet" },
	{ id: "slope", label: "Slope" },
	{ id: "shore", label: "Distance from shore" },
];

/** Each ground type in a colour of its own, far enough apart to tell at a glance, above water or under it. */
export const GROUND_RGB: Readonly<Record<Ground, Rgb>> = {
	sand: [0.95, 0.83, 0.42],
	soil: [0.56, 0.37, 0.2],
	grass: [0.36, 0.68, 0.24],
	rock: [0.55, 0.56, 0.6],
	cliff: [0.34, 0.32, 0.38],
	mud: [0.4, 0.33, 0.14],
	gravel: [0.76, 0.74, 0.68],
	reef: [0.98, 0.36, 0.52],
	ice: [0.55, 0.88, 1],
	snow: [0.98, 0.98, 1],
};
export const GROUNDS = Object.keys(GROUND_RGB) as Ground[];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** A colour along stops spaced evenly over 0..1. */
export const ramp = (stops: readonly Rgb[], t: number): Rgb => {
	const x = clamp01(t) * (stops.length - 1);
	const i = Math.min(stops.length - 2, Math.floor(x));
	const [a, b, f] = [stops[i] as Rgb, stops[i + 1] as Rgb, x - i];
	return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
};
/** A perceptual ramp, dark violet through teal to yellow (viridis, by eye). */
export const VIRIDIS: readonly Rgb[] = [
	[0.27, 0.0, 0.33],
	[0.23, 0.32, 0.55],
	[0.13, 0.57, 0.55],
	[0.37, 0.79, 0.38],
	[0.99, 0.91, 0.14],
];
/** Sea depths, deep to the waterline, and land heights, the shore to the peaks. */
export const BATHY: readonly Rgb[] = [
	[0.03, 0.07, 0.28],
	[0.06, 0.24, 0.55],
	[0.15, 0.55, 0.78],
	[0.55, 0.86, 0.9],
];
export const HYPSO: readonly Rgb[] = [
	[0.32, 0.62, 0.3],
	[0.72, 0.75, 0.4],
	[0.64, 0.48, 0.3],
	[0.5, 0.42, 0.38],
	[0.96, 0.96, 0.96],
];
/** Out to sea (blue) through the shoreline (white) to inland (green to brown). */
export const SHORE: readonly Rgb[] = [
	[0.05, 0.15, 0.5],
	[0.3, 0.55, 0.9],
	[0.95, 0.95, 0.9],
	[0.45, 0.7, 0.3],
	[0.45, 0.3, 0.18],
];
/** How far from the shore the shore colouring reaches each way (units). */
export const SHORE_SPAN = 24;

/** A face's colour, from the sample at its middle and its height. */
export const colourOf = (by: ColourBy, s: Sample, y: number, warmth: number): Rgb => {
	let c: Rgb;
	switch (by) {
		case "game":
			return paint(s, y, warmth);
		case "ground": {
			c = GROUND_RGB[s.ground];
			// A little darker with depth, so the shelf and the drop read as well as the ground.
			const k = (y < 0 ? 1 - 0.35 * Math.min(1, -y / 16) : 1) * (0.94 + 0.12 * s.grain);
			return [c[0] * k, c[1] * k, c[2] * k];
		}
		case "height":
			c = y < 0 ? ramp(BATHY, 1 + y / 20) : ramp(HYPSO, y / 12);
			// Bands a unit (12 m) deep, so the steps of the ground can be counted.
			return Math.floor(y) & 1 ? c : [c[0] * 0.9, c[1] * 0.9, c[2] * 0.9];
		case "shore":
			return ramp(SHORE, 0.5 + s.shore / (2 * SHORE_SPAN));
		default:
			return ramp(VIRIDIS, s[by]);
	}
};

/** Offsets along one axis: `fine` apart out to `inner` each way, then each step `grow` times the last, out to `reach`; none before `from`. */
export const axis = (fine: number, inner: number, reach: number, grow: number, from = -reach) => {
	const out: number[] = [0];
	let [at, step] = [0, fine];
	while (at < reach - 1e-6) {
		at = Math.min(reach, at + step);
		out.push(at);
		if (at >= inner) step *= grow;
	}
	return [...out.slice(1).map((v) => -v).reverse(), ...out].filter((v) => v >= from - 1e-6);
};

export interface Grid {
	/** The middle, where the grid is finest. */
	cx: number;
	cz: number;
	/** Which way the grid's first axis runs (radians from +x toward +z): the slice's line. */
	angle?: number;
	fine: number;
	/** How far out the grid is fine along its first axis, and across it (as along, if left out). */
	inner: number;
	innerV?: number;
	reach: number;
	grow?: number;
	/** Only the far side of the line through the middle (along `angle`): the slice's cutaway. */
	half?: boolean;
	by?: ColourBy;
	/** Heights drawn this many times as high (the colours are by the true heights). */
	lift?: number;
}

/** The terrain over a grid, as one non-indexed, flat-shaded geometry with a colour (`aTint`) a face. */
export const gridGeometry = (terrain: FieldTerrain, grid: Grid) => {
	const { cx, cz, angle = 0, fine, inner, innerV = inner, reach, grow = 1, half = false, by = "game", lift = 1 } = grid;
	const us = axis(fine, inner, reach, grow);
	const vs = axis(fine, innerV, reach, grow, half ? 0 : -reach);
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
	const [nu, nv] = [us.length, vs.length];
	const xs = new Float32Array(nu * nv);
	const zs = new Float32Array(nu * nv);
	const heights = new Float32Array(nu * nv);
	for (let k = 0; k < nv; k++)
		for (let i = 0; i < nu; i++) {
			const [u, v, n] = [us[i] as number, vs[k] as number, k * nu + i];
			xs[n] = cx + u * cos - v * sin;
			zs[n] = cz + u * sin + v * cos;
			heights[n] = terrain.height(xs[n], zs[n]);
		}
	const cells = (nu - 1) * (nv - 1);
	const position = new Float32Array(cells * 18);
	const tint = new Float32Array(cells * 18);
	const warmth = terrain.spec.warmth;
	let p = 0;
	const put = (n: number, c: Rgb) => {
		position[p] = xs[n] as number;
		position[p + 1] = (heights[n] as number) * lift;
		position[p + 2] = zs[n] as number;
		tint[p] = c[0];
		tint[p + 1] = c[1];
		tint[p + 2] = c[2];
		p += 3;
	};
	for (let k = 0; k < nv - 1; k++)
		for (let i = 0; i < nu - 1; i++) {
			const [a, b, c, d] = [k * nu + i, k * nu + i + 1, (k + 1) * nu + i, (k + 1) * nu + i + 1];
			// One sample a cell, at its middle: both its faces are coloured from it, each at its own mean height.
			const s = terrain.sample(((xs[a] as number) + (xs[d] as number)) / 2, ((zs[a] as number) + (zs[d] as number)) / 2);
			const h = (n: number) => heights[n] as number;
			// Alternate the diagonal so the facets do not all lean one way.
			const tris = (i + k) & 1 ? [a, c, b, b, c, d] : [a, c, d, a, d, b];
			for (let t = 0; t < 6; t += 3) {
				const [e, f, g] = [tris[t] as number, tris[t + 1] as number, tris[t + 2] as number];
				const colour = colourOf(by, s, (h(e) + h(f) + h(g)) / 3, warmth);
				put(e, colour);
				put(f, colour);
				put(g, colour);
			}
		}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
	geometry.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	geometry.computeVertexNormals();
	geometry.computeBoundingSphere();
	return { geometry, cells };
};

/** The terrain over a square `reach` each way, `step` units a cell, coloured as the game paints it. */
export const terrainGeometry = (terrain: FieldTerrain, reach: number, step: number, cx = 0, cz = 0) => gridGeometry(terrain, { cx, cz, fine: step, inner: reach, reach }).geometry;

/** Under the ground of a cut there is nothing the generator knows of: bedding is drawn, plainly made up, so the face reads as solid. */
const BEDS: readonly Rgb[] = [
	[0.42, 0.38, 0.34],
	[0.36, 0.33, 0.3],
];
const SILT_BED: Rgb = [0.5, 0.47, 0.38];

/**
 * The face of a cut along the grid's first axis, through (`cx`, `cz`) at `angle`: the ground's own colour in a band at
 * its top (as the grid is coloured) and made-up bedding below, down to `base`; and the water over it, to be drawn
 * see-through, as its own geometry. Its heights are the grid's own along the line, so the two meet without a gap.
 */
export const cutGeometry = (terrain: FieldTerrain, grid: Grid, base: number) => {
	const { cx, cz, angle = 0, fine, inner, reach, grow = 1, by = "game", lift = 1 } = grid;
	const us = axis(fine, inner, reach, grow);
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
	// Facing the eye, which stands on the near side of the cut.
	const [nx, nz] = [sin, -cos];
	const at = (u: number) => [cx + u * cos, cz + u * sin] as const;
	const position: number[] = [];
	const tint: number[] = [];
	const water: number[] = [];
	const quad = (into: number[], colours: number[] | null, u0: number, u1: number, a0: number, a1: number, b0: number, b1: number, c: Rgb | null) => {
		// Tops a0 (at u0), a1 (at u1), bottoms b0, b1.
		const [[x0, z0], [x1, z1]] = [at(u0), at(u1)];
		const corners = [
			[x0, a0, z0],
			[x0, b0, z0],
			[x1, a1, z1],
			[x1, a1, z1],
			[x0, b0, z0],
			[x1, b1, z1],
		];
		for (const corner of corners) {
			into.push(corner[0] as number, (corner[1] as number) * lift, corner[2] as number);
			if (colours && c) colours.push(c[0], c[1], c[2]);
		}
	};
	const warmth = terrain.spec.warmth;
	const band = 0.22;
	for (let i = 0; i < us.length - 1; i++) {
		const [u0, u1] = [us[i] as number, us[i + 1] as number];
		const [h0, h1] = [terrain.height(...at(u0)), terrain.height(...at(u1))];
		const s = terrain.sample(...at((u0 + u1) / 2));
		const top = colourOf(by, s, (h0 + h1) / 2, warmth);
		quad(position, tint, u0, u1, h0, h1, h0 - band, h1 - band, top);
		// Below the band, beds half a unit thick: silt under the sea, rock under the land.
		let y = Math.min(h0, h1) - band;
		const edge0 = h0 - band;
		const edge1 = h1 - band;
		// The wedge between the band's slanted foot and the first level bed.
		const firstBed = Math.floor(y / 0.5) * 0.5;
		const under = (h0 + h1) / 2 < 0;
		const bed = (level: number): Rgb => {
			const k = Math.floor(level / 0.5) & 1;
			const c = under && level > Math.min(h0, h1) - 2 ? SILT_BED : (BEDS[k] as Rgb);
			return k ? c : [c[0] * 0.92, c[1] * 0.92, c[2] * 0.92];
		};
		quad(position, tint, u0, u1, edge0, edge1, firstBed, firstBed, bed(firstBed + 0.25));
		for (y = firstBed; y > base; y -= 0.5) quad(position, tint, u0, u1, y, y, Math.max(base, y - 0.5), Math.max(base, y - 0.5), bed(y - 0.25));
		if (h0 < 0 || h1 < 0) quad(water, null, u0, u1, 0, 0, Math.min(h0, 0), Math.min(h1, 0), null);
	}
	const face = new THREE.BufferGeometry();
	face.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	face.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
	const normals = new Float32Array(position.length);
	for (let n = 0; n < normals.length; n += 3) {
		normals[n] = nx;
		normals[n + 2] = nz;
	}
	face.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
	face.computeBoundingSphere();
	// A floor under the near side, at the cut's foot, so the cut stands on something and the eye does not look through to the sky.
	const [[x0, z0], [x1, z1]] = [at(-reach), at(reach)];
	const y = base * lift - 0.02;
	const floorAt = [x0, y, z0, x1, y, z1, x0 + nx * reach, y, z0 + nz * reach, x0 + nx * reach, y, z0 + nz * reach, x1, y, z1, x1 + nx * reach, y, z1 + nz * reach];
	const floor = new THREE.BufferGeometry();
	floor.setAttribute("position", new THREE.Float32BufferAttribute(floorAt, 3));
	floor.setAttribute("aTint", new THREE.Float32BufferAttribute(Array.from({ length: 18 }, (_, n) => [0.05, 0.12, 0.2][n % 3] as number), 3));
	floor.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: 18 }, (_, n) => (n % 3 === 1 ? 1 : 0)), 3));
	floor.computeBoundingSphere();
	const sea = new THREE.BufferGeometry();
	// Just in front of the face, so the two never fight.
	for (let n = 0; n < water.length; n += 3) {
		water[n] = (water[n] as number) + nx * 0.02;
		water[n + 2] = (water[n + 2] as number) + nz * 0.02;
	}
	sea.setAttribute("position", new THREE.Float32BufferAttribute(water, 3));
	sea.computeBoundingSphere();
	return { face, sea, floor };
};
