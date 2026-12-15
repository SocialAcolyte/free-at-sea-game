/**
 * The building kit: what each part of blocks.ts looks like, in each of its styles. Every one is a small model in the
 * manner of the houses on the decks, a cell (1.5 m) across and a storey (3 m) high, drawn about the middle of its
 * cell's foot. A wall stands along the cell's +z edge and faces out that way, so a quarter turn puts it on any side
 * and walls on neighbouring cells meet edge to edge.
 *
 * A part comes as lots of pieces: `paint`, which takes whatever paint the builder gives it (drawn here in shades of
 * white, to be multiplied by that paint), `fixed`, which keeps its own colours, and `glass`, which is seen through.
 */
import * as THREE from "three";
import { beam, blob, box, faces, LAMP, painted as p, post, type Rgb, ring, shade, wheel, WINDOW, type Xyz } from "./shapes";
import { BLOCK as U, type PartId, RISE as STOREY } from "./blocks";

type Part = THREE.BufferGeometry;
export interface KitPart {
	paint: Part[];
	fixed: Part[];
	/** What of it is seen through. */
	glass?: Part[];
	/** What it is painted when the builder gives it no paint of their own. */
	own: Rgb;
}
const T = 0.016;
const EDGE = U / 2 - T / 2;
const W: Rgb = [1, 1, 1];
/** A crane's post (how far in from the cell's middle, toward -z), the height of its jib over the deck, and how far the jib reaches out along +z. */
export const CRANE = { post: -U * 0.25, height: STOREY * 0.8, reach: U * 1.6 };

const TRIM: Rgb = [0.97, 0.96, 0.92];
const PLANK: Rgb = [0.6, 0.44, 0.27];
const STONE: Rgb = [0.7, 0.7, 0.67];
const DOOR: Rgb = [0.36, 0.22, 0.13];
const BRASS: Rgb = [0.84, 0.66, 0.26];
const STEEL: Rgb = [0.42, 0.46, 0.5];
const DARK: Rgb = [0.13, 0.14, 0.16];
const FLOAT: Rgb = [0.92, 0.5, 0.16];
const SHUTTER: Rgb = [0.18, 0.4, 0.42];
const PLATE: Rgb = [0.86, 0.87, 0.84];
const LEAF: Rgb = [0.38, 0.62, 0.26];
const ROPE: Rgb = [0.78, 0.7, 0.5];
const SOIL: Rgb = [0.24, 0.17, 0.11];
const CONCRETE: Rgb = [0.68, 0.67, 0.64];
const PV: Rgb = [0.1, 0.16, 0.34];
const SEA_GLASS: Rgb = [0.62, 0.9, 0.95];
/** Float glass above the water: nearly clear, with the faint green of its edge. */
const CLEAR: Rgb = [0.84, 0.94, 0.93];
/** A palm's ringed trunk. */
const TRUNK: Rgb = [0.5, 0.4, 0.28];
/** What is in a lab bench's test tubes. */
const TUBES: Rgb[] = [[0.3, 0.8, 0.4], [0.9, 0.3, 0.3], [0.3, 0.5, 0.95], [0.95, 0.85, 0.3]];
/** What each cladding is when it is not painted: cream boards, weathered cedar, white render, galvanised steel. */
const CLAD_OWN: Rgb[] = [[0.93, 0.9, 0.82], [0.62, 0.55, 0.47], [0.95, 0.93, 0.88], [0.6, 0.64, 0.66]];

/**
 * A board, post or block `w` by `h` by `d` about its middle at `x`, `y`, `z`, with every edge taken off by `c`: the
 * chamfers catch the light along each edge as worn timber and moulded plastic do, which a plain box never does. Its
 * faces are painted `tint` and its chamfers `worn`, paler, where hands and weather have rubbed it. 44 triangles.
 */
const chamfered = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, tint: Rgb, worn: Rgb = shade(tint, 1.14)): Part[] => {
	const [a, b, e] = [w / 2, h / 2, d / 2];
	// Three points at each corner, one on each face it touches: [x face, y face, z face].
	const points: Xyz[] = [];
	const corner = (sx: number, sy: number, sz: number) => ((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3;
	for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) points.push([sx * a, sy * (b - c), sz * (e - c)], [sx * (a - c), sy * b, sz * (e - c)], [sx * (a - c), sy * (b - c), sz * e]);
	const round = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
	const main = [
		...[-1, 1].map((sx) => round.map(([sy, sz]) => corner(sx, sy, sz))),
		...[-1, 1].map((sy) => round.map(([sx, sz]) => corner(sx, sy, sz) + 1)),
		...[-1, 1].map((sz) => round.map(([sx, sy]) => corner(sx, sy, sz) + 2)),
	];
	const edges: number[][] = [];
	for (const [s1, s2] of round) {
		edges.push([corner(-1, s1, s2) + 1, corner(1, s1, s2) + 1, corner(1, s1, s2) + 2, corner(-1, s1, s2) + 2]);
		edges.push([corner(s1, -1, s2), corner(s1, 1, s2), corner(s1, 1, s2) + 2, corner(s1, -1, s2) + 2]);
		edges.push([corner(s1, s2, -1), corner(s1, s2, 1), corner(s1, s2, 1) + 1, corner(s1, s2, -1) + 1]);
	}
	for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) edges.push([corner(sx, sy, sz), corner(sx, sy, sz) + 1, corner(sx, sy, sz) + 2]);
	return [p(faces(points, main, [0, 0, 0]).translate(x, y, z), tint), p(faces(points, edges, [0, 0, 0]).translate(x, y, z), worn)];
};
/**
 * A board lying along x, `w` long, with only its long edges taken off by `c` and its ends left square, as boards butt
 * end to end along a deck: an eight-sided bar, its four chamfers painted `worn`. 28 triangles.
 */
const board = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, tint: Rgb, worn: Rgb = shade(tint, 1.14)): Part[] => {
	const [b, e] = [h / 2, d / 2];
	const round: [number, number][] = [[-b, -e + c], [-b + c, -e], [b - c, -e], [b, -e + c], [b, e - c], [b - c, e], [-b + c, e], [-b, e - c]].map(([py, pz]) => [py as number, pz as number]);
	const points: Xyz[] = [...round.map(([py, pz]) => [-w / 2, py, pz] as Xyz), ...round.map(([py, pz]) => [w / 2, py, pz] as Xyz)];
	const side = (k: number) => [k, (k + 1) % 8, 8 + ((k + 1) % 8), 8 + k];
	const ends = [[0, 1, 2, 3, 4, 5, 6, 7], [8, 9, 10, 11, 12, 13, 14, 15]];
	return [p(faces(points, [...ends, side(1), side(3), side(5), side(7)], [0, 0, 0]).translate(x, y, z), tint), p(faces(points, [side(0), side(2), side(4), side(6)], [0, 0, 0]).translate(x, y, z), worn)];
};
/** A shade of white for the `n`th board of a run, so that no two boards side by side are quite alike. */
const grain = (n: number, from = 0.84, to = 0.97) => from + (to - from) * (0.5 + 0.5 * Math.sin(n * 2.7 + 1.3));
/** Timber gone silver in the sun and salt, a little cooler than the rest: what a board taken off a wreck looks like. */
const SILVER: Rgb = [0.9, 0.93, 0.97];
/** Rust run down from a fixing. */
const RUST: Rgb = [0.5, 0.3, 0.17];
/** Weathered timber that keeps its own colour: pallet wood and offcuts, pale and dry. */
const DRIFT: Rgb = [0.66, 0.58, 0.47];
/**
 * Rope lashed round a joint: two turns, each a band a little proud of the member `w` by `d` it binds, about `x`, `y`,
 * `z`. Round a post (the bands lie flat) or, `along`, round a rail lying along x. 24 triangles.
 */
const lashing = (w: number, d: number, x: number, y: number, z: number, along = false): Part[] =>
	[-1, 1].map((s) => (along ? p(box(0.0032, w + 0.003, d + 0.003, x + s * 0.0022, y, z), shade(ROPE, s > 0 ? 0.86 : 1)) : p(box(w + 0.003, 0.0032, d + 0.003, x, y + s * 0.0022, z), shade(ROPE, s > 0 ? 0.86 : 1))));
/**
 * A pallet: three boards across two bearers, what a machine was delivered on and is still stood on. Its top is where
 * the skid's was, 1.25 cm up. Weathered pallet wood, each board its own shade.
 */
const pallet = (wide = U * 0.86, deep = U * 0.86): Part[] => [
	...[-1, 1].map((s) => p(box(wide * 0.92, 0.006, 0.012, 0, 0.003, s * deep * 0.36), shade(DRIFT, 0.72))),
	...[-1, 0, 1].flatMap((k) => board(wide, 0.004, deep / 3 - 0.004, 0, 0.008, (k * deep) / 3, 0.0012, shade(DRIFT, grain(k + 4, 0.86, 1.04)), shade(DRIFT, 1.16)).map((g) => g.rotateY(Math.PI / 2))),
];

/** Pieces covering a wall's face from `y0` to `y1`, `thick` deep, except an opening `gap.w` wide from the floor to `gap.h`. */
const around = (y0: number, y1: number, thick: number, z: number, tint: Rgb, gap?: { w: number; h: number }): Part[] => {
	if (!gap) return [p(box(U, y1 - y0, thick, 0, (y0 + y1) / 2, z), tint)];
	const side = (U - gap.w) / 2;
	return [
		...[-1, 1].map((s) => p(box(side, gap.h - y0, thick, s * (gap.w / 2 + side / 2), (y0 + gap.h) / 2, z), tint)),
		p(box(U, y1 - gap.h, thick, 0, (gap.h + y1) / 2, z), tint),
	];
};
/**
 * A wall's face in one of four claddings, between a stone footing and a top plate: lapped boards, rows of cedar
 * shingles, smooth render, or corrugated steel. `gap` leaves an opening `w` wide from the floor to `h`.
 */
const clad = (style: number, gap?: { w: number; h: number }): KitPart => {
	const fixed: Part[] = [p(box(U, 0.018, T + 0.008, 0, 0.009, EDGE), STONE), p(box(U, 0.014, T + 0.01, 0, STOREY - 0.007, EDGE), TRIM)];
	const paint: Part[] = [];
	const [y0, y1] = [0.018, STOREY - 0.014];
	// What of a row from `a` to `b` across the wall is not in the opening.
	const spans = (bottom: number): [number, number][] => (gap && bottom < gap.h ? [[-U / 2, -gap.w / 2], [gap.w / 2, U / 2]] : [[-U / 2, U / 2]]);
	if (style === 1) {
		// Shingles: rows of short tiles, each row's joints half a tile along from the row below's.
		const rows = 12;
		const each = (y1 - y0) / rows;
		const w = U / 6;
		paint.push(...around(y0, y1, T * 0.4, EDGE - 0.002, shade(W, 0.7), gap));
		for (let n = 0; n < rows; n++) {
			const y = y0 + each * (n + 0.5);
			for (const [a, b] of spans(y - each / 2)) {
				for (let x = -U / 2 - (n % 2 ? w / 2 : 0); x < U / 2; x += w) {
					const [l, r] = [Math.max(a, x + 0.001), Math.min(b, x + w - 0.001)];
					if (r - l < 0.003) continue;
					const tone = 0.86 + 0.14 * Math.abs(Math.sin(n * 7.3 + x * 91));
					paint.push(p(new THREE.BoxGeometry(r - l, each + 0.006, T * 0.5).rotateX(-0.16).translate((l + r) / 2, y, EDGE + 0.003), shade(W, tone)));
				}
			}
		}
		return { paint, fixed, own: CLAD_OWN[1] as Rgb };
	}
	if (style === 2) {
		// Render: a smooth face, a plinth and a string course.
		paint.push(...around(y0, y1, T * 0.8, EDGE, W, gap));
		// Patched where it cracked, the new render not the old one's colour, and darker for the splash along its foot.
		paint.push(p(box(U * 0.28, STOREY * 0.18, 0.002, -U * 0.27, STOREY * 0.7, EDGE + T * 0.4 + 0.0008), shade(W, 1.05)), p(box(U * 0.2, STOREY * 0.12, 0.002, U * 0.3, STOREY * 0.42, EDGE + T * 0.4 + 0.0008), shade(W, 0.9)));
		if (!gap) paint.push(p(box(U, 0.012, 0.002, 0, y0 + 0.006, EDGE + T * 0.4 + 0.0008), shade(W, 0.8)));
		fixed.push(...around(STOREY - 0.04, STOREY - 0.032, T + 0.006, EDGE, shade(TRIM, 0.95), gap && gap.h > STOREY - 0.04 ? gap : undefined));
		return { paint, fixed, own: CLAD_OWN[2] as Rgb };
	}
	if (style === 3) {
		// Corrugated steel: a thin sheet and its ribs, every eighth of a metre or so. Two sheets off two roofs, one duller,
		// lapped over a rib; rust run down from the fixings along the plate.
		paint.push(...around(y0, y1, T * 0.35, EDGE, shade(W, 0.9), gap));
		const lap = U * 0.08;
		for (let n = 0; n <= 12; n++) {
			const x = -U / 2 + 0.004 + ((U - 0.008) * n) / 12;
			const from = gap && Math.abs(x) < gap.w / 2 + 0.002 ? gap.h : y0;
			paint.push(p(box(0.0045, y1 - from, 0.006, x, (from + y1) / 2, EDGE + 0.004), shade(W, x > lap ? 0.8 : 1)));
		}
		if (!gap) paint.push(p(box(U / 2 - lap, y1 - y0, 0.002, (U / 2 + lap) / 2, (y0 + y1) / 2, EDGE + T * 0.175 + 0.0008), shade(W, 0.76)));
		fixed.push(...[-0.36, 0.06, 0.3].map((k, n) => p(box(0.004, STOREY * (0.1 + 0.06 * n), 0.007, k * U, y1 - STOREY * (0.05 + 0.03 * n), EDGE + 0.0042), RUST)));
		return { paint, fixed, own: CLAD_OWN[3] as Rgb };
	}
	// Lapped boards: each leans out a little at its foot, over the one below. Darker low down where the spray reaches,
	// paler up under the eave; the fourth a board off something else, gone silver, and one end of the sixth patched.
	const count = 9;
	const each = (STOREY - 0.032) / count;
	for (let n = 0; n < count; n++) {
		const y = y0 + each * (n + 0.5);
		const tone = grain(n, 0.9, 1) * (0.86 + (0.14 * n) / (count - 1));
		for (const [a, b] of spans(y - each / 2)) {
			const lapped = (l: number, r: number, tint: Rgb) => p(new THREE.BoxGeometry(r - l, each + 0.003, T * 0.7).rotateX(-0.12).translate((l + r) / 2, y, EDGE + 0.002), tint);
			if (n === 5 && b - a > U * 0.6) paint.push(lapped(a, a + (b - a) * 0.3, shade(SILVER, tone * 0.92)), lapped(a + (b - a) * 0.3 + 0.001, b, shade(W, tone)));
			else paint.push(lapped(a, b, shade(n === 3 ? SILVER : W, tone)));
		}
	}
	return { paint, fixed, own: CLAD_OWN[0] as Rgb };
};
/** A wall of steel under the water: plate between frames, with what is let into it. */
const plate = (hole: Part[], ribs = false): KitPart => ({
	paint: [p(box(U, STOREY, T * 0.6, 0, STOREY / 2, EDGE), W), ...(ribs ? [-0.25, 0, 0.25].map((k) => p(box(0.008, STOREY - 0.04, 0.008, k * U, STOREY / 2, EDGE + 0.006), shade(W, 0.85))) : [])],
	fixed: [...[0.012, STOREY - 0.012].map((y) => p(box(U, 0.024, T + 0.006, 0, y, EDGE), STEEL)), ...[-1, 1].map((side) => p(box(0.014, STOREY, T + 0.006, side * (U / 2 - 0.007), STOREY / 2, EDGE), STEEL)), ...hole],
	own: PLATE,
});
const disc = (r: number, y: number, z: number, tint: Rgb, sides = 12) => p(post(r, 0.006, 0, 0, 0, sides).rotateX(Math.PI / 2).translate(0, y, z), tint);
/** A machine's skid: what it stands on, on a floor. Whatever it came on: a pallet. */
const skid = (): Part[] => pallet();
const machine = (fixed: Part[], own: Rgb = STEEL, paint: Part[] = []): KitPart => ({ paint, fixed, own });
/** A triangle or four-sided face from corners [x, y, z], seen from both sides. */
const face = (tint: Rgb, ...corners: [number, number, number][]) => {
	const g = new THREE.BufferGeometry();
	const [a, b, c, d] = corners;
	const tris = d ? [a, b, c, a, c, d] : [a, b, c];
	g.setAttribute("position", new THREE.Float32BufferAttribute(tris.flat() as number[], 3));
	g.computeVertexNormals();
	return p(g, tint);
};

/**
 * One slope of a roof over a cell, rising toward −z, `step` cells up a run of slopes that climb the same way (so a
 * house three cells deep has one long slope, not three short ones). Covered in clay tile, slate, corrugated steel,
 * palm thatch, or solar tiles.
 */
const roof = (style: number, step: number, cap: boolean): KitPart => {
	const rise = 0.11;
	const pitch = Math.atan2(rise, U);
	const over = step ? 0 : 0.03;
	const run = (U + over) / Math.cos(pitch);
	const base = rise / 2 - (over * rise) / U / 2 + step * rise;
	/** A slab laid along the slope, from `z0` to `z1` measured down it from the ridge (−run/2) to the eave (run/2). */
	const along = (w: number, t: number, z0: number, z1: number, up = 0, x = 0) => new THREE.BoxGeometry(w, t, z1 - z0).translate(x, up + t / 2, (z0 + z1) / 2).rotateX(pitch).translate(0, base, over / 2);
	const [lo, hi] = [step * rise, (step + 1) * rise];
	const gableTint: Rgb = [0.94, 0.92, 0.86];
	const fixed: Part[] = [
		// The gable boards at each end: a triangle on the first slope, and the strip under each one above it.
		...[-U / 2 + 0.002, U / 2 - 0.002].map((x) => face(gableTint, [x, 0, U / 2], [x, lo, U / 2], [x, hi, -U / 2], [x, 0, -U / 2])),
		// The cap along the ridge, on the topmost slope only.
		...(cap ? [p(box(U, 0.014, 0.02, 0, hi + 0.008, -U / 2 + 0.006), shade(DARK, 2.4))] : []),
	];
	const paint: Part[] = [];
	const own: Rgb[] = [[0.72, 0.3, 0.2], [0.3, 0.34, 0.4], [0.62, 0.66, 0.68], [0.78, 0.66, 0.4], [0.3, 0.34, 0.4]];
	if (style === 1 || style === 4) {
		const courses = 9;
		for (let n = 0; n < courses; n++) paint.push(p(along(U, 0.007, -run / 2 + (run / courses) * n, -run / 2 + (run / courses) * (n + 1) + 0.004, n % 2 ? 0 : 0.0015), shade(W, n % 2 ? 0.86 : 1)));
		if (style === 4) {
			// Solar tiles: two rows of cells set into the slate, framed in aluminium.
			for (const [z0, z1] of [[-run / 2 + 0.012, -0.004], [0.004, run / 2 - 0.016]] as const) {
				fixed.push(p(along(U - 0.012, 0.004, z0, z1, 0.008), PV));
				for (const k of [-1 / 3, 0, 1 / 3]) fixed.push(p(along(0.002, 0.005, z0, z1, 0.008, k * (U - 0.012)), TRIM));
			}
		}
	} else if (style === 2) {
		paint.push(p(along(U, 0.005, -run / 2, run / 2), shade(W, 0.9)));
		for (let n = 0; n <= 10; n++) paint.push(p(along(0.004, 0.005, -run / 2, run / 2, 0.003, -U / 2 + 0.004 + ((U - 0.008) * n) / 10), W));
	} else if (style === 3) {
		// Palm thatch: thick, in three layers, ragged at the eave.
		for (let n = 0; n < 3; n++) paint.push(p(along(U + 0.006, 0.012, -run / 2 + (step ? 0 : n * 0.012), run / 2 + (step ? 0 : 0.004), n * 0.006 - (step ? 0.012 : 0)), shade(W, 1 - n * 0.07)));
		if (!step) for (let n = 0; n < 9; n++) paint.push(p(box(U / 9 - 0.002, 0.016 + 0.006 * (n % 3), 0.006, -U / 2 + (U / 9) * (n + 0.5), -0.004 - 0.003 * (n % 3), U / 2 + over), shade(W, 0.85 + 0.05 * (n % 2))));
	} else {
		const courses = 5;
		for (let n = 0; n < courses; n++) paint.push(p(along(U, 0.012, -run / 2 + (run / courses) * n, -run / 2 + (run / courses) * (n + 1) + 0.008, n % 2 ? 0 : 0.002), shade(W, grain(n + step * courses, 0.84, 1))));
		// The eave's lowest course thicker, its edge seen end on, and a darker drip line under it.
		if (!step) paint.push(p(along(U + 0.004, 0.016, run / 2 - 0.012, run / 2 + 0.002, -0.002), shade(W, 0.76)));
	}
	return { paint, fixed, own: own[style] ?? (own[0] as Rgb) };
};

export const KIT: Record<PartId, (style?: number, step?: number, cap?: boolean, mark?: number) => KitPart> = {
	/** A floor, lying just under the foot of its cell: boards on joists, steel grating, a concrete slab, or tiles. */
	floor: (style = 0) => {
		const joists = [p(box(U, 0.016, 0.012, 0, -0.018, -U / 2 + 0.006), shade(PLANK, 0.62)), p(box(U, 0.016, 0.012, 0, -0.018, U / 2 - 0.006), shade(PLANK, 0.62)), p(box(0.012, 0.016, U, 0, -0.018, 0), shade(PLANK, 0.62))];
		if (style === 1) {
			// Steel grating: a frame and bearing bars, the sea seen between them.
			return {
				// The bars not all of a shade, some newer, some dulled; the frame with rust come out along one side.
				paint: [...Array.from({ length: 11 }, (_, n) => p(box(U - 0.01, 0.01, 0.003, 0, -0.005, -U / 2 + 0.005 + ((U - 0.01) * n) / 10), shade(W, grain(n * 3, 0.86, 1)))), ...[-0.25, 0.25].map((k) => p(box(0.003, 0.008, U - 0.01, k * U, -0.006, 0), shade(W, 0.85)))],
				fixed: [...[-1, 1].flatMap((s) => [p(box(U, 0.012, 0.005, 0, -0.006, s * (U / 2 - 0.0025)), DARK), p(box(0.005, 0.012, U, s * (U / 2 - 0.0025), -0.006, 0), DARK)]), p(box(U * 0.22, 0.0125, 0.0055, -U * 0.36, -0.006, U / 2 - 0.0025), RUST)],
				own: [0.5, 0.54, 0.58],
			};
		}
		if (style === 2) {
			return {
				// A cast slab, its arrises taken off, stained where water has stood on it and patched where it spalled.
				paint: [...chamfered(U - 0.002, 0.016, U - 0.002, 0, -0.008, 0, 0.002, shade(W, 0.96), W), p(box(U * 0.3, 0.001, U * 0.22, -U * 0.18, 0.0005, U * 0.14), shade(W, 0.84)), p(box(U * 0.16, 0.0012, U * 0.12, U * 0.24, 0.0006, -U * 0.26), shade(W, 1.06))],
				fixed: [...[-1, 1].map((s) => p(box(U, 0.0165, 0.002, 0, -0.008, s * (U / 2 - 0.001)), shade(CONCRETE, 0.7))), ...[-1, 1].map((s) => p(box(0.002, 0.0165, U, s * (U / 2 - 0.001), -0.008, 0), shade(CONCRETE, 0.7)))],
				own: CONCRETE,
			};
		}
		if (style === 3) {
			const n = 4;
			const t = U / n;
			return {
				// Laid in two colours, and no two tiles fired quite alike; one a replacement, paler than the rest.
				paint: Array.from({ length: n * n }, (_, i) => p(box(t - 0.002, 0.008, t - 0.002, -U / 2 + t * ((i % n) + 0.5), -0.004, -U / 2 + t * (Math.floor(i / n) + 0.5)), shade(i === 6 ? SILVER : W, ((i + Math.floor(i / n)) % 2 ? 0.84 : 1) * grain(i * 5, 0.9, 1.02)))),
				fixed: [p(box(U, 0.006, U, 0, -0.011, 0), shade(CONCRETE, 0.85)), ...joists],
				own: [0.86, 0.6, 0.45],
			};
		}
		// Four boards, each its own shade, their edges eased and paler where feet have worn them. The second came up short
		// and is made up with an offcut off a wreck, silvered, butted to it over the middle joist.
		const plank = (n: number, x0: number, x1: number, tint: Rgb) => board(x1 - x0 - 0.001, 0.012, U / 4 - 0.003, (x0 + x1) / 2, -0.004, -U / 2 + U / 8 + (n * U) / 4, 0.0018, tint, shade(tint, 1.1));
		return {
			paint: [0, 1, 2, 3].flatMap((n) => {
				const tint = shade(W, grain(n, 0.86, 0.96));
				return n === 1 ? [...plank(n, -U / 2, U * 0.06, tint), ...plank(n, U * 0.06, U / 2, shade(SILVER, 0.94))] : plank(n, -U / 2, U / 2, tint);
			}),
			fixed: [...joists.slice(0, 2), p(box(0.012, 0.016, U, U * 0.06, -0.018, 0), shade(PLANK, 0.62))],
			own: [0.66, 0.5, 0.31],
		};
	},
	wall: (style = 0) => clad(style),
	/** A window in the wall, of a kind that suits its cladding: a sash with shutters, a wide picture window, or a steel strip window. */
	window: (style = 0) => {
		const wall = clad(style);
		const z = EDGE + T / 2;
		const inside = EDGE - T / 2;
		const pane = (w: number, h: number, y: number, frame: Rgb, bars: { across: number; down: number }) => [
			p(box(w + 0.012, h + 0.012, 0.008, 0, y, z + 0.002), frame),
			p(box(w, h, 0.008, 0, y, z + 0.005), WINDOW),
			...Array.from({ length: bars.across }, (_, n) => p(box(w, 0.004, 0.004, 0, y - h / 2 + (h * (n + 1)) / (bars.across + 1), z + 0.01), frame)),
			...Array.from({ length: bars.down }, (_, n) => p(box(0.004, h, 0.004, -w / 2 + (w * (n + 1)) / (bars.down + 1), y, z + 0.01), frame)),
			p(box(w + 0.012, h + 0.012, 0.004, 0, y, inside - 0.001), frame),
			p(box(w, h, 0.004, 0, y, inside - 0.003), WINDOW),
		];
		if (style === 2) wall.fixed.push(...pane(0.094, 0.1, 0.15, DARK, { across: 0, down: 1 }), p(box(0.11, 0.008, 0.02, 0, 0.096, z + 0.008), STONE));
		else if (style === 3) wall.fixed.push(...pane(0.104, 0.044, 0.18, STEEL, { across: 0, down: 3 }));
		else {
			const [w, h, y] = [0.058, 0.1, 0.15];
			wall.fixed.push(
				...pane(w, h, y, TRIM, { across: 1, down: 1 }),
				// The sill a board with its edges eased; the shutters not a pair, one painted again since, each on two ledges.
				...board(w + 0.03, 0.01, 0.022, 0, y - h / 2 - 0.011, z + 0.008, 0.0022, shade(TRIM, 0.94), TRIM),
				...[-1, 1].map((side) => p(box(0.02, h, 0.006, side * (w / 2 + 0.019), y, z + 0.004), side > 0 ? shade(SHUTTER, 1.18) : SHUTTER)),
				...[-1, 1].flatMap((side) => [0.3, 0.7].map((k) => p(box(0.016, 0.004, 0.003, side * (w / 2 + 0.019), y - h / 2 + h * k, z + 0.008), shade(SHUTTER, side > 0 ? 0.82 : 0.7)))),
			);
		}
		return wall;
	},
	/** A door in the wall, standing open: panelled timber in boards or shingles, glazed in render, steel in corrugated. */
	door: (style = 0) => {
		const [w, h, z] = [0.066, 0.17, EDGE + T / 2];
		const wall = clad(style, { w: w + 0.02, h: h + 0.01 });
		const frame = style === 3 ? STEEL : TRIM;
		const leaf: Rgb = style === 3 ? [0.4, 0.44, 0.46] : style === 2 ? TRIM : DOOR;
		wall.fixed.push(
			p(box(w + 0.02, 0.012, T + 0.006, 0, h + 0.006, EDGE), frame),
			...[-1, 1].map((side) => p(box(0.01, h, T + 0.006, side * (w / 2 + 0.005), h / 2, EDGE), frame)),
			// The leaf stands open, back against the wall outside, so the way through is seen to be one.
			...(style >= 2 ? [p(box(0.008, h, w, w / 2 + 0.012, h / 2, z + w / 2), leaf)] : []),
			p(box(0.008, 0.008, 0.008, w / 2 + 0.006, h * 0.48, z + w * 0.82), style === 3 ? DARK : BRASS),
			p(box(w + 0.04, 0.012, 0.04, 0, 0.006, z + 0.02), STONE),
		);
		if (style === 2) wall.fixed.push(p(box(0.004, h * 0.62, w - 0.016, w / 2 + 0.007, h * 0.58, z + w / 2), WINDOW));
		else if (style === 3) wall.fixed.push(p(box(0.004, 0.03, w - 0.01, w / 2 + 0.007, 0.02, z + w / 2), shade(STEEL, 0.7)), p(box(0.004, 0.006, w * 0.6, w / 2 + 0.007, h * 0.5, z + w / 2), DARK));
		else {
			// Boarded and braced, as a door is made from what there is: three boards of three shades, two ledges across them
			// and a brace between, on the face seen through the doorway.
			const x = w / 2 + 0.012;
			wall.fixed.push(
				...[0, 1, 2].map((n) => p(box(0.0084, h - 0.002 * n, w / 3 - 0.0012, x, (h - 0.002 * n) / 2, z + (w * (n + 0.5)) / 3), shade(n === 1 ? DRIFT : DOOR, n === 1 ? 0.8 : grain(n, 0.95, 1.2)))),
				...[0.2, 0.8].map((k) => p(box(0.004, 0.012, w - 0.008, x - 0.006, h * k, z + w / 2), shade(DOOR, 1.25))),
				p(beam([x - 0.006, h * 0.22, z + w - 0.008], [x - 0.006, h * 0.78, z + 0.008], 0.004, 0.009), shade(DOOR, 1.15)),
			);
		}
		return wall;
	},
	/** A rail along the edge: turned timber, steel tube, rope between posts, or a half wall. */
	rail: (style = 0) => {
		if (style === 1)
			return {
				paint: [...[-1, 1].map((s) => p(post(0.005, 0.08, s * (U / 2 - 0.006), 0.04, EDGE, 6), W)), p(post(0.0045, U, 0, 0, 0, 6).rotateZ(Math.PI / 2).translate(0, 0.08, EDGE), W), p(post(0.003, U, 0, 0, 0, 6).rotateZ(Math.PI / 2).translate(0, 0.042, EDGE), W)],
				fixed: [...[-1, 1].map((s) => p(box(0.014, 0.003, 0.014, s * (U / 2 - 0.006), 0.0015, EDGE), DARK))],
				own: [0.72, 0.75, 0.78],
			};
		if (style === 2) {
			// Rope hangs in a curve between the posts.
			const sag = (y: number, drop: number) => Array.from({ length: 4 }, (_, n) => {
				const [a, b] = [n / 4, (n + 1) / 4];
				const at = (t: number): [number, number, number] => [-U / 2 + 0.008 + (U - 0.016) * t, y - drop * 4 * t * (1 - t), EDGE];
				return p(beam(at(a), at(b), 0.004), ROPE);
			});
			return { paint: [-1, 1].map((s) => p(box(0.012, 0.085, 0.012, s * (U / 2 - 0.006), 0.0425, EDGE), W)), fixed: [...sag(0.078, 0.012), ...sag(0.045, 0.008)], own: PLANK };
		}
		if (style === 3) return { paint: [p(box(U, 0.08, T * 0.8, 0, 0.04, EDGE), W)], fixed: [p(box(U, 0.008, T + 0.008, 0, 0.083, EDGE), TRIM)], own: CLAD_OWN[0] as Rgb };
		// Posts with their edges eased and a cap on each, a capping rail of oiled timber over them, rounded on top.
		return {
			paint: [...[-1, 1].flatMap((side) => [...chamfered(0.012, 0.075, 0.012, side * (U / 2 - 0.006), 0.0375, EDGE, 0.0018, shade(W, 0.94), W), p(box(0.015, 0.004, 0.015, side * (U / 2 - 0.006), 0.0715, EDGE), W)]), p(box(U, 0.006, 0.006, 0, 0.04, EDGE), W), ...[-0.5, 0.5].map((k) => p(box(0.005, 0.07, 0.005, (k * U) / 2, 0.037, EDGE), shade(W, 0.96)))],
			// The middle rail lashed to each post with rope.
			fixed: [...board(U, 0.01, 0.016, 0, 0.078, EDGE, 0.0025, shade(PLANK, 0.8), shade(PLANK, 0.98)), ...[-1, 1].flatMap((side) => lashing(0.012, 0.012, side * (U / 2 - 0.006), 0.04, EDGE))],
			own: TRIM,
		};
	},
	roof: (style = 0, step = 0, cap = true) => roof(style, step, cap),
	/** A ship's stair, rising toward +z: timber treads on stringers, or steel grating treads and two hand rails. */
	stair: (style = 0) => {
		const treads = 8;
		const slope = Math.atan2(STOREY, U);
		const long = Math.hypot(STOREY, U);
		const steel = style === 1;
		return {
			paint: Array.from({ length: treads }, (_, n) => p(box(U * 0.7, steel ? 0.005 : 0.008, U / treads + 0.004, 0, (STOREY * (n + 1)) / treads - 0.004, -U / 2 + (U * (n + 0.5)) / treads), shade(W, n % 2 ? 0.9 : 1))),
			fixed: [
				...[-1, 1].map((side) => p(new THREE.BoxGeometry(0.008, 0.03, long).rotateX(-slope).translate(side * U * 0.37, STOREY / 2 - 0.01, 0), STEEL)),
				...(steel ? [-1, 1] : [1]).flatMap((side) => [p(new THREE.BoxGeometry(0.006, 0.006, long).rotateX(-slope).translate(side * U * 0.37, STOREY / 2 + 0.07, 0), steel ? STEEL : TRIM), ...[-0.4, 0.4].map((k) => p(box(0.005, 0.08, 0.005, side * U * 0.37, STOREY / 2 + STOREY * k + 0.03, U * k), steel ? STEEL : TRIM))]),
			],
			own: steel ? [0.5, 0.54, 0.58] : [0.66, 0.5, 0.31],
		};
	},
	/** What fills a cell under a deck and holds it up: a moulded pontoon, steel drums in a frame, or a concrete caisson. */
	float: (style = 0) => {
		const h = STOREY - 0.03;
		if (style === 1) {
			// Two drums on their sides in a timber cradle, as seasteaders have built from the start.
			const r = 0.042;
			return {
				paint: [-1, 1].map((s) => p(post(r, U * 0.92, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(s * U * 0.24, h * 0.42, 0), W)),
				fixed: [...[-1, 1].flatMap((s) => [-0.3, 0, 0.3].map((k) => p(ring(r, 0.003, 0, 0, 0, 12).translate(s * U * 0.24, h * 0.42, k * U), DARK))), ...[-0.4, 0.4].map((k) => p(box(U * 0.95, 0.014, 0.014, 0, h - 0.007, k * U), PLANK)), ...[-0.4, 0.4].map((k) => p(box(0.014, h - 0.01, 0.014, 0, (h - 0.01) / 2, k * U), PLANK))],
				own: [0.2, 0.38, 0.62],
			};
		}
		if (style === 2)
			return {
				paint: [p(box(U * 0.94, h - 0.02, U * 0.94, 0, (h - 0.02) / 2, 0), W), p(box(U * 0.86, 0.02, U * 0.86, 0, h - 0.01, 0), shade(W, 0.94))],
				fixed: [...[0.33, 0.66].map((k) => p(box(U * 0.95, 0.002, U * 0.95, 0, h * k, 0), shade(CONCRETE, 0.75))), ...[-1, 1].map((s) => p(ring(0.01, 0.003, 0, 0, 0, 8).translate(s * U * 0.3, h + 0.008, 0), STEEL))],
				own: CONCRETE,
			};
		// A rotomoulded float: rounded off top and bottom, ribbed down its sides, bolted to the next through its lugs.
		return {
			paint: [
				// The body, its edges and corners well rounded off as a moulding's are, catching the light along them.
				...chamfered(U * 0.92, h - 0.004, U * 0.92, 0, h / 2, 0, 0.014, shade(W, 0.93), W),
				...[-1, 1].flatMap((s) => [-0.22, 0.22].flatMap((k) => [p(box(U * 0.94, h * 0.7, 0.012, k * U, h / 2, s * U * 0.46), shade(W, 0.86)), p(box(0.012, h * 0.7, U * 0.94, s * U * 0.46, h / 2, k * U), shade(W, 0.86))])),
			],
			fixed: [...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(post(0.008, 0.006, sx * U * 0.44, h - 0.003, sz * U * 0.44, 8), DARK)))],
			own: [0.2, 0.36, 0.56],
		};
	},
	/** A cast block of concrete, chamfered, with two lifting eyes. */
	ballast: () => {
		const h = STOREY - 0.03;
		return {
			paint: [p(box(U * 0.92, h - 0.02, U * 0.92, 0, (h - 0.02) / 2, 0), W), p(box(U * 0.84, 0.02, U * 0.84, 0, h - 0.01, 0), shade(W, 0.93))],
			fixed: [...[-1, 1].map((s) => p(ring(0.012, 0.004, 0, 0, 0, 8).translate(s * U * 0.25, h + 0.01, 0), STEEL)), p(box(U * 0.93, 0.002, U * 0.93, 0, h * 0.5, 0), shade(CONCRETE, 0.72))],
			own: [0.56, 0.57, 0.56],
		};
	},
	/** A leg of steel tube with a flange at each end and a brace. */
	leg: () => ({ paint: [p(post(0.011, STOREY, 0, STOREY / 2, 0, 8), W)], fixed: [p(post(0.022, 0.01, 0, 0.005, 0, 8), DARK), p(post(0.022, 0.01, 0, STOREY - 0.005, 0, 8), DARK), p(beam([0, STOREY * 0.2, 0], [U * 0.3, STOREY * 0.8, 0], 0.006), STEEL)], own: STEEL }),
	/** Steel plate between frames under the water, with a round port of thick glass or plain with stiffeners. */
	hull: (style = 0) =>
		style === 1 ? plate([], true) : plate([p(ring(0.036, 0.008, 0, STOREY * 0.55, EDGE + T / 2, 12), BRASS), disc(0.034, STOREY * 0.55, EDGE + T / 2 - 0.001, WINDOW), p(ring(0.036, 0.006, 0, STOREY * 0.55, EDGE - T / 2, 12), BRASS), disc(0.034, STOREY * 0.55, EDGE - T / 2 + 0.001, WINDOW)]),
	/** A wall of glass for looking out of: thick panes in a steel frame, or one sheet. */
	glass: (style = 0) => ({
		paint: [],
		glass: [p(box(U - 0.02, STOREY - 0.04, 0.006, 0, STOREY / 2, EDGE), SEA_GLASS)],
		fixed: [...[0.012, STOREY - 0.012].map((y) => p(box(U, 0.024, T + 0.006, 0, y, EDGE), STEEL)), ...[-1, 1].map((side) => p(box(style === 1 ? 0.008 : 0.014, STOREY, T + 0.006, side * (U / 2 - 0.007), STOREY / 2, EDGE), STEEL)), ...(style === 1 ? [] : [p(box(U - 0.02, 0.006, T, 0, STOREY / 2, EDGE), STEEL)])],
		own: STEEL,
	}),
	/** A round pressure door in a steel wall, swung open, with its wheel. */
	lock: () => {
		const [y, z] = [0.09, EDGE + T / 2];
		return plate([
			p(ring(0.062, 0.01, 0, y, z, 14), STEEL),
			disc(0.058, y, EDGE, DARK, 14),
			p(post(0.058, 0.01, 0, 0, 0, 14).rotateZ(Math.PI / 2).translate(0.066, y, z + 0.06), [0.74, 0.3, 0.2]),
			p(ring(0.022, 0.004, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(0.074, y, z + 0.06), BRASS),
		]);
	},
	/** A post in the middle of the cell: a squared timber on a steel shoe, or a round steel column. */
	post: (style = 0) =>
		style === 1
			? { paint: [p(post(0.009, STOREY - 0.02, 0, STOREY / 2, 0, 10), W)], fixed: [p(box(0.03, 0.006, 0.03, 0, 0.003, 0), DARK), p(box(0.03, 0.006, 0.03, 0, STOREY - 0.003, 0), DARK)], own: [0.42, 0.46, 0.5] }
			: { paint: [p(box(0.018, STOREY - 0.016, 0.018, 0, STOREY / 2, 0), W)], fixed: [p(box(0.024, 0.016, 0.024, 0, 0.008, 0), STEEL), p(box(0.026, 0.008, 0.026, 0, STOREY - 0.004, 0), shade(PLANK, 0.7))], own: PLANK },
	/** A lamp on a post: a lantern on a bracket, or a street lamp on a steel pole. */
	lamp: (style = 0) => {
		if (style === 1)
			return {
				paint: [p(post(0.005, 0.2, 0, 0.1, 0, 8), W), p(beam([0, 0.2, 0], [0, 0.21, 0.03], 0.005), W)],
				fixed: [p(box(0.022, 0.008, 0.016, 0, 0.206, 0.034), DARK), p(box(0.018, 0.004, 0.012, 0, 0.2, 0.034), LAMP), p(post(0.012, 0.01, 0, 0.005, 0, 8), DARK)],
				own: [0.24, 0.3, 0.3],
			};
		return {
			paint: [p(box(0.01, 0.17, 0.01, 0, 0.085, 0), W), p(box(0.006, 0.006, 0.03, 0, 0.165, 0.014), W)],
			fixed: [p(box(0.014, 0.018, 0.014, 0, 0.15, 0.026), LAMP), p(box(0.018, 0.005, 0.018, 0, 0.161, 0.026), DARK), p(box(0.012, 0.004, 0.012, 0, 0.14, 0.026), DARK), p(box(0.02, 0.008, 0.02, 0, 0.004, 0), STEEL)],
			own: PLANK,
		};
	},
	/** Canvas on a frame over the cell outside a wall, fixed to the wall at its +z edge. */
	awning: (style = 0) => {
		const [hi, lo, front] = [0.205, 0.17, -U * 0.36];
		const pitch = Math.atan2(hi - lo, U / 2 - front);
		const long = Math.hypot(hi - lo, U / 2 - front);
		const stripes = style === 1 ? 1 : 6;
		return {
			paint: Array.from({ length: stripes }, (_, n) => n).filter((n) => n % 2 === 0).map((n) => p(new THREE.BoxGeometry(U / stripes, 0.003, long).rotateX(-pitch).translate(-U / 2 + (U / stripes) * (n + 0.5), (hi + lo) / 2, (U / 2 + front) / 2), W)),
			fixed: [
				...Array.from({ length: stripes }, (_, n) => n).filter((n) => n % 2 === 1).map((n) => p(new THREE.BoxGeometry(U / stripes, 0.003, long).rotateX(-pitch).translate(-U / 2 + (U / stripes) * (n + 0.5), (hi + lo) / 2, (U / 2 + front) / 2), TRIM)),
				p(box(U, 0.014, 0.002, 0, lo - 0.007, front), style === 1 ? shade(TRIM, 0.9) : TRIM),
				...[-1, 1].map((s) => p(beam([s * (U / 2 - 0.004), hi - 0.02, U / 2 - 0.004], [s * (U / 2 - 0.004), lo, front], 0.003), STEEL)),
			],
			own: [0.2, 0.5, 0.52],
		};
	},
	/** Two berths, one over the other, with a ladder: sleeps two. */
	bunk: () => {
		const [len, wid] = [U * 0.96, 0.065];
		const berth = (y: number) => [p(box(len, 0.012, wid, 0, y, -U / 2 + wid / 2 + 0.006), W), p(box(0.026, 0.008, wid - 0.016, -len / 2 + 0.02, y + 0.01, -U / 2 + wid / 2 + 0.006), TRIM)];
		return {
			paint: [...berth(0.045), ...berth(0.13)],
			fixed: [
				...[-1, 1].flatMap((s) => [-U / 2 + 0.008, -U / 2 + wid + 0.004].map((z) => p(box(0.008, 0.18, 0.008, s * (len / 2 - 0.004), 0.09, z), PLANK))),
				...[0.035, 0.12].map((y) => p(box(len, 0.008, wid, 0, y, -U / 2 + wid / 2 + 0.006), shade(PLANK, 0.8))),
				p(box(len, 0.014, 0.004, 0, 0.152, -U / 2 + wid + 0.006), PLANK),
				...[0.04, 0.08, 0.12, 0.16].map((y) => p(box(0.03, 0.004, 0.004, len / 2 - 0.03, y, -U / 2 + wid + 0.012), PLANK)),
			],
			own: [0.36, 0.46, 0.66],
		};
	},
	/** A table and two chairs. */
	table: () => {
		const chair = (s: number) => [p(box(0.034, 0.004, 0.032, 0, 0.037, s * 0.05), PLANK), p(box(0.034, 0.04, 0.004, 0, 0.058, s * 0.065), PLANK), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => p(box(0.004, 0.037, 0.004, a * 0.014, 0.0185, s * 0.05 + b * 0.013), DARK)))];
		return {
			paint: [p(box(0.07, 0.006, 0.055, 0, 0.062, 0), W)],
			fixed: [...[-1, 1].flatMap((a) => [-1, 1].map((b) => p(box(0.005, 0.06, 0.005, a * 0.03, 0.03, b * 0.022), DARK))), ...chair(1), ...chair(-1)],
			own: [0.66, 0.5, 0.31],
		};
	},
	/** A raised bed of soil, with herbs and greens growing in it. */
	planter: () => ({
		paint: [p(box(U * 0.86, 0.04, U * 0.86, 0, 0.02, 0), W)],
		fixed: [
			p(box(U * 0.8, 0.004, U * 0.8, 0, 0.041, 0), SOIL),
			...Array.from({ length: 9 }, (_, n) => p(blob(0.012 + 0.003 * (n % 3), -U * 0.28 + U * 0.28 * (n % 3), 0.05, -U * 0.28 + U * 0.28 * Math.floor(n / 3), [1, 0.9, 1]), n % 2 ? LEAF : shade(LEAF, 0.78))),
			...[1, 5, 7].map((n) => p(box(0.006, 0.006, 0.006, -U * 0.28 + U * 0.28 * (n % 3) + 0.006, 0.066, -U * 0.28 + U * 0.28 * Math.floor(n / 3)), [0.95, 0.42, 0.3])),
		],
		own: [0.56, 0.42, 0.28],
	}),
	/**
	 * A panel on a tilted frame, facing +z. Mk I is blue polycrystalline in a white frame; Mk II black monocrystalline,
	 * finer cells in a silver frame; Mk III bifacial, glass both sides, raised higher over a white sheet that throws
	 * light back up under it.
	 */
	solar: (_style = 0, _step = 0, _cap = true, mark = 1) => {
		const lift = mark >= 3 ? 0.035 : 0;
		const [cells, frame] = mark >= 3 ? [[0.07, 0.09, 0.16] as Rgb, [0.86, 0.88, 0.9] as Rgb] : mark === 2 ? [[0.03, 0.035, 0.05] as Rgb, [0.72, 0.75, 0.78] as Rgb] : [PV, TRIM];
		const across = mark >= 2 ? [-0.33, -0.17, 0, 0.17, 0.33] : [-0.25, 0, 0.25];
		const down = mark >= 2 ? [-0.3, -0.1, 0.1, 0.3] : [-0.2, 0.2];
		return machine([
			...skid(),
			...[-1, 1].flatMap((s) => [p(box(0.006, 0.05 + lift, 0.006, s * U * 0.36, 0.035 + lift / 2, U * 0.3), STEEL), p(box(0.006, 0.11 + lift, 0.006, s * U * 0.36, 0.065 + lift / 2, -U * 0.3), STEEL)]),
			p(new THREE.BoxGeometry(U * 0.88, 0.006, U * 0.94).rotateX(0.5).translate(0, 0.09 + lift, 0), cells),
			...across.map((k) => p(new THREE.BoxGeometry(0.003, 0.007, U * 0.94).rotateX(0.5).translate(k * U * 0.88, 0.0905 + lift, 0), frame)),
			...down.map((k) => p(new THREE.BoxGeometry(U * 0.88, 0.007, 0.003).translate(0, 0, k * U).rotateX(0.5).translate(0, 0.0905 + lift, 0), frame)),
			// The frame round the edge.
			...(mark >= 2 ? [-1, 1].map((sx) => p(new THREE.BoxGeometry(0.005, 0.009, U * 0.95).rotateX(0.5).translate(sx * U * 0.44, 0.0905 + lift, 0), frame)) : []),
			// Bifacial: the white sheet on the deck under it, and the clear back glass.
			...(mark >= 3 ? [p(box(U * 0.84, 0.003, U * 0.84, 0, 0.012, 0), [0.95, 0.96, 0.98]), p(new THREE.BoxGeometry(U * 0.88, 0.002, U * 0.94).rotateX(0.5).translate(0, 0.085 + lift, 0), [0.5, 0.62, 0.7])] : []),
		]);
	},
	/** A small turbine on a mast: nacelle, tail and three blades. */
	wind: (_style = 0, _step = 0, _cap = true, mark = 1) =>
		machine([
			...skid(),
			p(post(0.006, STOREY * 0.92, 0, STOREY * 0.46, 0, 6), TRIM),
			// Mk III turns about the mast instead (`MARKED`): no nacelle, tail or rotor facing the wind.
			...(mark >= 3
				? [p(post(0.012, 0.01, 0, STOREY * 0.97, 0, 8), DARK)]
				: [
						p(box(0.016, 0.016, 0.05, 0, STOREY * 0.92, 0), TRIM),
						p(box(0.003, 0.04, 0.03, 0, STOREY * 0.93, -0.035), [0.78, 0.18, 0.14]),
						...[0, 1, 2].map((n) => p(new THREE.BoxGeometry(0.012, 0.085, 0.003).translate(0, 0.0425, 0).rotateZ((n * Math.PI * 2) / 3 + 0.3).translate(0, STOREY * 0.92, 0.028), TRIM)),
						p(wheel(0.01, 0.01, 0, STOREY * 0.92, 0.03, 8), DARK),
					]),
		]),
	/**
	 * A wave float as Eco Wave Power build them: a half-round float on a long arm, hinged to a frame at the back of the
	 * cell, pushing a hydraulic ram as the sea lifts it.
	 */
	wave: () => {
		const pivot: [number, number, number] = [0, STOREY * 0.86, -U * 0.42];
		const float: [number, number, number] = [0, STOREY * 0.42, U * 0.22];
		return machine(
			[
				...[-1, 1].flatMap((s) => [p(beam([s * U * 0.3, 0, -U * 0.46], [s * U * 0.06, pivot[1], pivot[2]], 0.009), STEEL), p(beam([s * U * 0.3, 0, -U * 0.2], [s * U * 0.06, pivot[1], pivot[2]], 0.007), STEEL)]),
				p(post(0.008, U * 0.2, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(...pivot), DARK),
				p(beam(pivot, [0, float[1] + 0.03, float[2]], 0.012), STEEL),
				p(beam([0, 0.02, -U * 0.2], [0, (pivot[1] + float[1]) / 2 + 0.02, (pivot[2] + float[2]) / 2], 0.007), TRIM),
				p(beam([0, 0.02, -U * 0.2], [0, 0.06, -U * 0.08], 0.011), [0.78, 0.18, 0.14]),
				p(box(U * 0.9, 0.006, U * 0.06, 0, float[1] + 0.03, float[2]), DARK),
			],
			[0.96, 0.78, 0.16],
			[p(new THREE.CylinderGeometry(0.045, 0.045, U * 0.86, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI).translate(float[0], float[1] + 0.03, float[2]), W)],
		);
	},
	/** A battery cabinet: louvred doors, a hazard band, cable glands, a lamp that says it is live. */
	battery: () =>
		machine(
			[
				...skid(),
				...Array.from({ length: 6 }, (_, n) => p(box(U * 0.26, 0.003, 0.004, -U * 0.17, STOREY * (0.2 + n * 0.05), U * 0.3), DARK)),
				...Array.from({ length: 6 }, (_, n) => p(box(U * 0.26, 0.003, 0.004, U * 0.17, STOREY * (0.2 + n * 0.05), U * 0.3), DARK)),
				p(box(0.004, STOREY * 0.6, 0.004, 0, STOREY * 0.34, U * 0.3), DARK),
				...Array.from({ length: 8 }, (_, n) => p(box(U * 0.09, 0.012, 0.003, -U * 0.315 + U * 0.09 * n, STOREY * 0.62, U * 0.3), n % 2 ? DARK : [0.95, 0.78, 0.1])),
				...[-1, 0, 1].map((k) => p(post(0.005, 0.012, k * 0.02, STOREY * 0.68 + 0.006, 0, 8), DARK)),
				p(box(0.01, 0.01, 0.006, U * 0.26, STOREY * 0.56, U * 0.3), [0.4, 1.4, 0.5]),
			],
			[0.3, 0.34, 0.38],
			[p(box(U * 0.72, STOREY * 0.66, U * 0.58, 0, STOREY * 0.34, 0), W)],
		),
	/** A reverse-osmosis skid: two pressure vessels, a pump, and the pipes between. */
	desal: () =>
		machine([
			...skid(),
			...[0.07, 0.115].map((y) => p(post(0.018, U * 0.78, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0, y, -U * 0.14), TRIM)),
			...[0.07, 0.115].flatMap((y) => [-1, 1].map((s) => p(post(0.02, 0.008, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(s * U * 0.39, y, -U * 0.14), [0.2, 0.4, 0.62]))),
			...[-1, 1].map((s) => p(box(0.008, 0.13, 0.008, s * U * 0.3, 0.065, -U * 0.14), STEEL)),
			p(box(0.05, 0.04, 0.04, -U * 0.14, 0.03, U * 0.2), [0.2, 0.4, 0.62]),
			p(post(0.014, 0.04, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(U * 0.14, 0.03, U * 0.2), STEEL),
			p(beam([U * 0.3, 0.03, U * 0.2], [U * 0.3, 0.115, -U * 0.1], 0.006), [0.2, 0.4, 0.62]),
		]),
	/** A tank of fresh water: banded, with a hatch and a tap. */
	tank: () =>
		machine([...skid(), ...[0.3, 0.7].map((k) => p(post(0.05, 0.006, 0, STOREY * 0.8 * k + 0.01, 0, 10), STEEL)), p(post(0.016, 0.008, 0, STOREY * 0.82 + 0.01, 0, 8), DARK), p(box(0.008, 0.008, 0.02, 0, 0.03, 0.055), BRASS)], [0.24, 0.44, 0.7], [p(post(0.048, STOREY * 0.8, 0, STOREY * 0.4 + 0.01, 0, 10), W)]),
	/** Two tiers of troughs with lettuce in them, under a lamp. */
	bed: () =>
		machine([
			...skid(),
			...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.006, STOREY * 0.7, 0.006, sx * U * 0.4, STOREY * 0.35, sz * U * 0.32), TRIM))),
			...[0.05, 0.115].flatMap((y) => [p(box(U * 0.84, 0.014, U * 0.68, 0, y, 0), TRIM), ...[-1, 0, 1].flatMap((kx) => [-1, 1].map((kz) => p(blob(0.014, kx * U * 0.27, y + 0.014, kz * U * 0.17, [1, 0.8, 1]), (kx + kz) % 2 ? LEAF : shade(LEAF, 0.82))))]),
			p(box(U * 0.7, 0.006, 0.014, 0, STOREY * 0.7, 0), [1, 0.86, 0.5]),
		]),
	/** A buoy, and ropes hung from it thick with mussels. */
	mussel: () =>
		machine([
			p(blob(0.022, 0, STOREY - 0.024, 0), FLOAT),
			p(box(U * 0.8, 0.005, 0.005, 0, STOREY - 0.05, 0), ROPE),
			...[-0.36, -0.12, 0.12, 0.36].flatMap((k, n) => [p(box(0.004, STOREY * 0.8, 0.004, k * U, STOREY * 0.55, 0), ROPE), ...[0.2, 0.36, 0.52, 0.68, 0.82].map((h, m) => p(blob(0.011 + 0.003 * ((n + m) % 2), k * U, STOREY * h, 0.004 * (m % 2 ? 1 : -1), [1, 1.5, 1], 5, 3), (n + m) % 2 ? [0.12, 0.15, 0.26] : [0.2, 0.22, 0.34]))]),
		]),
	/** A buoy, and a line with blades of sugar kelp hanging from it. */
	kelp: () =>
		machine([
			p(blob(0.022, 0, STOREY - 0.024, 0), FLOAT),
			p(box(U * 0.8, 0.005, 0.005, 0, STOREY - 0.05, 0), ROPE),
			...[-0.38, -0.2, 0, 0.2, 0.38].flatMap((k, n) => [0, 1].map((m) => p(new THREE.BoxGeometry(0.02, STOREY * (0.62 + 0.1 * ((n + m) % 3)), 0.003).translate(0, -STOREY * (0.31 + 0.05 * ((n + m) % 3)), 0).rotateZ(0.1 * (n % 2 ? 1 : -1)).rotateY(n * 1.3 + m * 1.6).translate(k * U, STOREY - 0.05, 0), (n + m) % 2 ? [0.44, 0.4, 0.13] : [0.36, 0.34, 0.1]))),
		]),
	/**
	 * A drone dock: a gantry of galvanised tube over the water's edge, a winch at its head, and a cradle let down under
	 * it where the builder drones hang to charge; a cabinet with a lamp that says it is live.
	 */
	dock: () => {
		const [R, TOP, FOOT] = [U * 0.4, STOREY * 0.8, -0.46];
		return machine(
			[
				// Four legs from the cradle to the head, braced each side.
				...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(beam([sx * R, FOOT, sz * R], [sx * R, TOP, sz * R], 0.008), STEEL))),
				...[-1, 1].flatMap((sx) => [p(beam([sx * R, 0.0, -R], [sx * R, TOP, R], 0.005), STEEL), p(beam([sx * R, FOOT, R], [sx * R, 0, -R], 0.005), STEEL)]),
				// The cradle: a frame the drones lie against, and the charging bars across it.
				...[-1, 1].flatMap((s) => [p(beam([s * R, FOOT, -R], [s * R, FOOT, R], 0.01), DARK), p(beam([-R, FOOT, s * R], [R, FOOT, s * R], 0.01), DARK)]),
				p(beam([-R, FOOT + 0.05, 0], [R, FOOT + 0.05, 0], 0.006), BRASS),
				p(beam([0, FOOT + 0.05, -R], [0, FOOT + 0.05, R], 0.006), BRASS),
				// The winch and its wire down to the cradle.
				p(wheel(0.02, U * 0.3, 0, TOP - 0.012, 0, 8).rotateY(Math.PI / 2), DARK),
				p(beam([0, TOP - 0.02, 0], [0, FOOT + 0.05, 0], 0.003), ROPE),
				// The cabinet on the deck, and its lamp.
				p(box(U * 0.34, 0.07, U * 0.22, -U * 0.2, 0.035, -U * 0.24), PLATE),
				p(box(U * 0.3, 0.004, 0.003, -U * 0.2, 0.05, -U * 0.24 + U * 0.112), DARK),
				p(blob(0.007, -U * 0.2, 0.078, -U * 0.24), LAMP),
				p(box(U * 0.9, 0.006, U * 0.9, 0, 0.003, 0), [0.3, 0.33, 0.36]),
			],
			[0.96, 0.78, 0.16],
			// The head frame, in whatever it is painted: safety yellow unless the builder says otherwise.
			[...[-1, 1].flatMap((s) => [p(beam([s * R, TOP, -R], [s * R, TOP, R], 0.012), W), p(beam([-R, TOP, s * R], [R, TOP, s * R], 0.012), W)]), p(beam([-R, TOP, 0], [R, TOP, 0], 0.012), W)],
		);
	},
	/** A net pen hung under the water: a ring of floats at the top of its cell, the net down from it, and fish in it. */
	pen: () => {
		const [R, TOP, FOOT] = [U * 0.44, STOREY - 0.02, STOREY * 0.18];
		const NET: Rgb = [0.16, 0.26, 0.26];
		return machine(
			[
				// The net's four walls and its floor: a mesh of thin cords, dark against the water.
				...[-1, 1].flatMap((s) => Array.from({ length: 5 }, (_, n) => -R + (2 * R * n) / 4).flatMap((k) => [p(beam([k, FOOT, s * R], [k, TOP, s * R], 0.002), NET), p(beam([s * R, FOOT, k], [s * R, TOP, k], 0.002), NET)])),
				...[0.3, 0.55, 0.8].flatMap((h) => [-1, 1].flatMap((s) => [p(box(2 * R, 0.002, 0.002, 0, FOOT + (TOP - FOOT) * h, s * R), NET), p(box(0.002, 0.002, 2 * R, s * R, FOOT + (TOP - FOOT) * h, 0), NET)])),
				p(box(2 * R, 0.003, 2 * R, 0, FOOT, 0), NET),
				// The fish: silver backs, circling.
				...Array.from({ length: 6 }, (_, n) => {
					const a = (n / 6) * Math.PI * 2;
					return p(blob(0.012, Math.cos(a) * R * 0.5, FOOT + 0.04 + (n % 3) * 0.04, Math.sin(a) * R * 0.5, [2.2, 0.8, 0.7], 6, 3).rotateY(-a), n % 2 ? [0.62, 0.68, 0.72] : [0.44, 0.52, 0.6]);
				}),
				// A weight at each corner keeps the net square.
				...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(blob(0.01, sx * R, FOOT, sz * R), DARK))),
			],
			FLOAT,
			// The ring of floats, in whatever it is painted: orange, unless the builder says otherwise.
			[...[-1, 1].flatMap((s) => [p(post(0.012, 2 * R, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0, TOP, s * R), W), p(post(0.012, 2 * R, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(s * R, TOP, 0), W)])],
		);
	},
	/** A workbench: a thick top on splayed legs, a vice at one end, and the tools hung on a board over it. */
	workbench: () => {
		const [W0, D0, H] = [U * 0.86, U * 0.42, 0.074];
		const z = -U * 0.18;
		return {
			paint: [p(box(W0, 0.01, D0, 0, H, z), W), p(box(W0, 0.006, D0 * 0.9, 0, 0.025, z), shade(W, 0.85))],
			fixed: [
				...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.008, H, 0.008, sx * (W0 / 2 - 0.008), H / 2, z + sz * (D0 / 2 - 0.008)), shade(PLANK, 0.75)))),
				// The vice, and its handle.
				p(box(0.022, 0.016, 0.02, W0 / 2 - 0.016, H + 0.013, z + D0 / 2 - 0.004), DARK),
				p(box(0.004, 0.004, 0.03, W0 / 2 - 0.016, H + 0.008, z + D0 / 2 + 0.012), STEEL),
				// The board behind, and what hangs on it: a saw, a hammer, a square.
				p(box(W0 * 0.9, 0.07, 0.006, 0, H + 0.05, z - D0 / 2 + 0.003), shade(PLANK, 0.85)),
				p(box(0.04, 0.016, 0.002, -W0 * 0.25, H + 0.06, z - D0 / 2 + 0.008), [0.8, 0.82, 0.84]),
				p(box(0.003, 0.03, 0.003, 0, H + 0.05, z - D0 / 2 + 0.008), PLANK),
				p(box(0.014, 0.006, 0.004, 0, H + 0.065, z - D0 / 2 + 0.009), DARK),
				p(box(0.003, 0.03, 0.002, W0 * 0.24, H + 0.05, z - D0 / 2 + 0.008), STEEL),
				p(box(0.018, 0.003, 0.002, W0 * 0.24 + 0.008, H + 0.035, z - D0 / 2 + 0.008), STEEL),
				// A plank and a mallet on the top.
				p(box(W0 * 0.4, 0.006, 0.02, -W0 * 0.12, H + 0.008, z + 0.01), shade(PLANK, 1.15)),
				p(box(0.016, 0.01, 0.01, W0 * 0.14, H + 0.01, z - 0.004), shade(PLANK, 0.7)),
			],
			own: [0.7, 0.54, 0.34],
		};
	},
	/** A fuel tank: a drum of steel on its side in a cradle, a bund under it, and a pump with its hose coiled. */
	fueltank: () => {
		const [r, len, y] = [0.034, U * 0.66, 0.05];
		return machine(
			[
				p(box(U * 0.86, 0.012, U * 0.62, 0, 0.006, -U * 0.08), shade(CONCRETE, 0.9)),
				...[-0.3, 0.3].map((k) => p(box(0.012, y - 0.01, r * 1.6, k * U, (y - 0.01) / 2 + 0.01, -U * 0.1), STEEL)),
				...[-0.22, 0, 0.22].map((k) => p(ring(r + 0.001, 0.002, 0, 0, 0, 12).rotateY(Math.PI / 2).translate(k * U, y, -U * 0.1), shade(DARK, 1.6))),
				p(post(0.006, 0.012, -U * 0.18, y + r + 0.004, -U * 0.1, 8), DARK),
				// The pump on its post, the hose coiled on its side, the nozzle hung up.
				p(box(0.03, 0.05, 0.022, U * 0.3, 0.035, U * 0.32), [0.92, 0.88, 0.82]),
				p(box(0.022, 0.012, 0.003, U * 0.3, 0.048, U * 0.32 + 0.012), DARK),
				p(ring(0.012, 0.004, U * 0.3 - 0.02, 0.03, U * 0.32, 10).rotateY(0), DARK),
				p(box(0.006, 0.014, 0.006, U * 0.3 + 0.018, 0.04, U * 0.32), DARK),
				// A placard: flammable.
				p(box(0.016, 0.016, 0.002, 0, y, -U * 0.1 + r + 0.001).rotateZ(0), [1, 0.82, 0.1]),
			],
			[0.78, 0.2, 0.16],
			[p(post(r, len, 0, 0, 0, 12).rotateZ(Math.PI / 2).translate(0, y, -U * 0.1), W)],
		);
	},
	/** A mooring cleat on its fender board at the deck's edge, a line made fast to it and coiled. */
	cleat: () => ({
		paint: [p(box(U * 0.9, 0.03, 0.008, 0, -0.016, EDGE + T / 2 + 0.006), W), ...[-0.3, 0.3].map((k) => p(post(0.01, 0.032, k * U, -0.024, EDGE + T / 2 + 0.016, 8), shade(W, 0.9)))],
		fixed: [
			p(box(0.034, 0.004, 0.01, 0, 0.004, EDGE - 0.004), DARK),
			p(box(0.008, 0.008, 0.008, 0, 0.004, EDGE - 0.004), DARK),
			p(box(0.04, 0.005, 0.006, 0, 0.011, EDGE - 0.004), DARK),
			p(ring(0.012, 0.0035, -U * 0.22, 0.004, EDGE - 0.02, 10).rotateX(0), ROPE),
			p(ring(0.012, 0.0035, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(-U * 0.22, 0.004, EDGE - 0.02), ROPE),
			p(beam([-U * 0.2, 0.004, EDGE - 0.014], [-0.01, 0.011, EDGE - 0.004], 0.004), ROPE),
		],
		own: [0.2, 0.36, 0.56],
	}),
	/** A crane: a post near the cell's inner edge, a jib from it out past the +z edge over the water, a winch and its counterweight behind. */
	crane: () => {
		const { post: z0, height: H, reach } = CRANE;
		return machine(
			[
				p(box(0.05, 0.012, 0.05, 0, 0.006, z0), DARK),
				p(post(0.012, H, 0, H / 2, z0, 10), [0.95, 0.72, 0.16]),
				// The jib, a box girder, out from the post past the deck's edge; a tie back to the post's head.
				p(box(0.016, 0.014, reach - z0 + 0.03, 0, H - 0.004, (reach + z0) / 2 - 0.005), [0.95, 0.72, 0.16]),
				p(beam([0, H + 0.03, z0], [0, H + 0.004, reach - 0.01], 0.0025), DARK),
				p(post(0.004, 0.034, 0, H + 0.017, z0, 6), DARK),
				// The tail behind the post: the winch on it and a block of counterweight.
				p(box(0.016, 0.012, 0.05, 0, H - 0.004, z0 - 0.03), [0.95, 0.72, 0.16]),
				p(box(0.03, 0.03, 0.026, 0, H - 0.024, z0 - 0.045), CONCRETE),
				p(post(0.008, 0.024, 0, H + 0.012, z0 - 0.018, 8), STEEL),
			],
			[0.95, 0.72, 0.16],
		);
	},
	/** A trade stall: a counter under a striped awning on four posts, crates of fish and fruit on it. */
	stall: () => {
		const [Wc, H, top] = [U * 0.82, 0.06, 0.17];
		const stripes = 6;
		const pitch = 0.18;
		const along = (n: number) => new THREE.BoxGeometry(Wc / stripes, 0.004, U * 0.84).rotateX(pitch).translate(-Wc / 2 + (Wc / stripes) * (n + 0.5), top, 0);
		return {
			paint: [...Array.from({ length: stripes }, (_, n) => n).filter((n) => n % 2 === 0).map((n) => p(along(n), W)), p(box(Wc, 0.014, 0.006, 0, top - 0.042, U * 0.42), W)],
			fixed: [
				...Array.from({ length: stripes }, (_, n) => n).filter((n) => n % 2 === 1).map((n) => p(along(n), TRIM)),
				...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.007, top - sz * 0.008, 0.007, sx * (Wc / 2 - 0.004), (top - sz * 0.008) / 2, sz * U * 0.38), shade(PLANK, 0.8)))),
				// The counter, boarded in front.
				p(box(Wc, 0.008, U * 0.26, 0, H, U * 0.22), shade(PLANK, 1.1)),
				p(box(Wc, H - 0.004, 0.006, 0, (H - 0.004) / 2, U * 0.34), PLANK),
				...[-0.3, 0, 0.3].map((k) => p(box(0.003, H - 0.006, 0.007, k * Wc, (H - 0.006) / 2, U * 0.345), shade(PLANK, 0.7))),
				// Crates: fish on ice, fruit.
				p(box(0.034, 0.014, 0.024, -Wc * 0.25, H + 0.011, U * 0.22), shade(PLANK, 0.9)),
				...[0, 1, 2].map((n) => p(blob(0.007, -Wc * 0.25 - 0.01 + n * 0.01, H + 0.02, U * 0.22, [2, 0.7, 0.8], 6, 3), [0.6, 0.68, 0.74])),
				p(box(0.034, 0.014, 0.024, Wc * 0.18, H + 0.011, U * 0.22), shade(PLANK, 0.9)),
				...[0, 1, 2, 3].map((n) => p(blob(0.006, Wc * 0.18 - 0.008 + (n % 2) * 0.016, H + 0.021, U * 0.22 - 0.005 + Math.floor(n / 2) * 0.01), n % 2 ? [0.95, 0.55, 0.15] : [0.9, 0.78, 0.2])),
				// Scales.
				p(post(0.008, 0.002, Wc * 0.4, H + 0.012, U * 0.2, 10), BRASS),
				p(box(0.004, 0.012, 0.004, Wc * 0.4, H + 0.006, U * 0.2), DARK),
			],
			own: [0.86, 0.3, 0.26],
		};
	},
	/** A radio mast: a lattice of steel guyed out to the cell's corners, an aerial at its head, the set in a box at its foot. */
	mast: () => {
		const H = STOREY * 1.5;
		const r = 0.012;
		return machine(
			[
				...[0, 1, 2].map((n) => {
					const a = (n / 3) * Math.PI * 2;
					return p(beam([Math.cos(a) * r, 0.03, Math.sin(a) * r], [Math.cos(a) * r * 0.5, H, Math.sin(a) * r * 0.5], 0.003), [0.86, 0.3, 0.24]);
				}),
				...Array.from({ length: 9 }, (_, n) => p(ring(r * (1 - n / 18), 0.0015, 0, 0, 0, 3).rotateX(Math.PI / 2).translate(0, 0.05 + n * (H / 9.5), 0), n % 2 ? [0.95, 0.95, 0.95] : [0.86, 0.3, 0.24])),
				// Guys to the corners.
				...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(beam([0, H * 0.72, 0], [sx * U * 0.44, 0.004, sz * U * 0.44], 0.0015), DARK))),
				// The aerial and its light.
				p(post(0.002, 0.06, 0, H + 0.03, 0, 4), STEEL),
				p(box(0.03, 0.003, 0.003, 0, H - 0.01, 0), STEEL),
				p(blob(0.005, 0, H + 0.062, 0), [1.6, 0.3, 0.2]),
				p(box(0.016, 0.006, 0.006, 0, 0.04, U * 0.32 - 0.01), DARK),
			],
			[0.86, 0.87, 0.84],
			// The set in its box, painted.
			[p(box(0.05, 0.05, 0.03, 0, 0.025, U * 0.32), W)],
		);
	},
	/** A beacon: a white tower's top, a red band, a lantern room of glass, and the light in it. */
	beacon: () => {
		const [base, lantern] = [0.1, 0.05];
		return {
			paint: [p(new THREE.CylinderGeometry(0.036, 0.046, base, 8).translate(0, base / 2, 0), W)],
			fixed: [
				p(new THREE.CylinderGeometry(0.0365, 0.039, 0.022, 8).translate(0, base * 0.62, 0), [0.8, 0.18, 0.14]),
				p(post(0.048, 0.006, 0, base + 0.003, 0, 8), DARK),
				p(ring(0.046, 0.002, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(0, base + 0.02, 0), DARK),
				...Array.from({ length: 6 }, (_, n) => {
					const a = (n / 6) * Math.PI * 2;
					return p(box(0.003, lantern, 0.003, Math.cos(a) * 0.026, base + 0.006 + lantern / 2, Math.sin(a) * 0.026), DARK);
				}),
				p(blob(0.012, 0, base + 0.006 + lantern / 2, 0), LAMP),
				p(new THREE.ConeGeometry(0.034, 0.03, 8).translate(0, base + 0.006 + lantern + 0.015, 0), [0.8, 0.18, 0.14]),
				p(blob(0.005, 0, base + lantern + 0.04, 0), DARK),
			],
			glass: [p(post(0.026, lantern, 0, base + 0.006 + lantern / 2, 0, 8), SEA_GLASS)],
			own: [0.96, 0.96, 0.93],
		};
	},
	/** A sick-bay cot: a steel bed with a white sheet and a blanket, a cabinet with a red cross beside it. */
	cot: () => {
		const [len, wid, h] = [U * 0.82, 0.05, 0.04];
		const z = -U * 0.16;
		return {
			paint: [p(box(len * 0.66, 0.006, wid + 0.002, len * 0.14, h + 0.009, z), W)],
			fixed: [
				...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(post(0.0025, h, sx * (len / 2 - 0.004), h / 2, z + sz * (wid / 2 - 0.002), 6), STEEL))),
				p(box(len, 0.004, wid, 0, h, z), STEEL),
				p(box(len - 0.004, 0.008, wid - 0.004, 0, h + 0.005, z), [0.96, 0.96, 0.94]),
				p(box(0.018, 0.008, wid - 0.012, -len / 2 + 0.014, h + 0.012, z), [0.98, 0.98, 0.98]),
				p(box(0.004, 0.03, wid, -len / 2, h + 0.012, z), STEEL),
				// The cabinet, and its cross.
				p(box(0.034, 0.06, 0.03, U * 0.26, 0.03, U * 0.28), [0.95, 0.95, 0.93]),
				p(box(0.016, 0.005, 0.002, U * 0.26, 0.04, U * 0.28 + 0.016), [0.85, 0.12, 0.12]),
				p(box(0.005, 0.016, 0.002, U * 0.26, 0.04, U * 0.28 + 0.016), [0.85, 0.12, 0.12]),
			],
			own: [0.42, 0.62, 0.78],
		};
	},
	/** A schoolroom desk: a sloped top on an iron frame, the bench joined to it, a slate and a book on it. */
	desk: () => {
		const [w, h] = [U * 0.6, 0.058];
		return {
			paint: [p(new THREE.BoxGeometry(w, 0.006, 0.04).rotateX(0.14).translate(0, h, 0), W), p(box(w, 0.005, 0.028, 0, 0.034, 0.05), W)],
			fixed: [
				...[-1, 1].flatMap((s) => [p(box(0.004, h, 0.004, s * (w / 2 - 0.006), h / 2, -0.012), DARK), p(box(0.004, h, 0.004, s * (w / 2 - 0.006), h / 2, 0.012), DARK), p(beam([s * (w / 2 - 0.006), 0.004, 0.012], [s * (w / 2 - 0.006), 0.004, 0.06], 0.004), DARK), p(box(0.004, 0.034, 0.004, s * (w / 2 - 0.006), 0.017, 0.062), DARK)]),
				p(box(w, 0.025, 0.004, 0, 0.05, 0.064), shade(PLANK, 0.9)),
				p(new THREE.BoxGeometry(0.03, 0.003, 0.022).rotateX(0.14).translate(-w * 0.2, h + 0.005, 0), [0.2, 0.22, 0.24]),
				p(new THREE.BoxGeometry(0.022, 0.006, 0.016).rotateX(0.14).translate(w * 0.22, h + 0.006, 0), [0.6, 0.18, 0.16]),
				p(box(0.008, 0.012, 0.008, w * 0.42, h + 0.008, -0.015), [0.3, 0.3, 0.34]),
			],
			own: [0.62, 0.46, 0.3],
		};
	},
	/** A lab bench: a white top on cupboards, glassware on it, a microscope, and a fume hood at the back. */
	labbench: () => {
		const [w, d, h] = [U * 0.86, U * 0.44, 0.07];
		const z = -U * 0.16;
		return {
			paint: [p(box(w, h - 0.006, d - 0.006, 0, (h - 0.006) / 2, z), W)],
			fixed: [
				p(box(w + 0.004, 0.006, d, 0, h, z), [0.2, 0.22, 0.24]),
				...[-0.25, 0.25].map((k) => p(box(0.002, h - 0.02, 0.002, k * w, (h - 0.006) / 2, z + d / 2), DARK)),
				// The fume hood.
				p(box(w * 0.4, 0.08, d * 0.8, -w * 0.28, h + 0.04, z - 0.006), [0.86, 0.88, 0.9]),
				p(box(w * 0.4 - 0.008, 0.002, 0.002, -w * 0.28, h + 0.03, z + d * 0.4 - 0.002), DARK),
				// The microscope.
				p(box(0.016, 0.004, 0.014, w * 0.08, h + 0.005, z), DARK),
				p(beam([w * 0.08, h + 0.006, z - 0.004], [w * 0.08, h + 0.03, z + 0.002], 0.006), DARK),
				p(post(0.003, 0.014, w * 0.08, h + 0.034, z + 0.004, 6), STEEL),
				// A rack of tubes, a flask.
				p(box(0.026, 0.006, 0.008, w * 0.3, h + 0.006, z - 0.01), STEEL),
				...[0, 1, 2, 3].map((n) => p(post(0.0025, 0.014, w * 0.3 - 0.009 + n * 0.006, h + 0.012, z - 0.01, 5), TUBES[n] ?? STEEL)),
			],
			glass: [p(new THREE.ConeGeometry(0.01, 0.018, 8).translate(w * 0.36, h + 0.012, z + 0.02), SEA_GLASS), p(post(0.0035, 0.012, w * 0.36, h + 0.026, z + 0.02, 6), SEA_GLASS), p(box(w * 0.4 - 0.004, 0.05, 0.002, -w * 0.28, h + 0.03, z + d * 0.4), SEA_GLASS)],
			own: [0.9, 0.92, 0.94],
		};
	},
	/** A dredge under the water: a hopper on a frame, and a suction pipe down from it to a head on the seabed side. */
	dredge: () => {
		const [hop, top] = [U * 0.6, STOREY * 0.86];
		return machine(
			[
				...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(beam([sx * U * 0.38, 0, sz * U * 0.38], [sx * hop * 0.45, top - 0.06, sz * hop * 0.45], 0.008), STEEL))),
				...[-1, 1].map((s) => p(beam([s * U * 0.38, 0.06, -U * 0.38], [s * U * 0.38, 0.06, U * 0.38], 0.005), STEEL)),
				// The pipe down, and the head at its foot with its teeth.
				p(beam([hop * 0.3, top - 0.08, 0], [U * 0.3, 0.03, U * 0.24], 0.016), DARK),
				p(new THREE.CylinderGeometry(0.03, 0.018, 0.03, 8).translate(U * 0.3, 0.018, U * 0.24), DARK),
				...Array.from({ length: 6 }, (_, n) => p(box(0.004, 0.008, 0.004, U * 0.3 + Math.cos(n) * 0.026, 0.002, U * 0.24 + Math.sin(n) * 0.026), STEEL)),
				// Ore heaped in the hopper.
				p(blob(hop * 0.32, 0, top + 0.004, 0, [1, 0.3, 1], 8, 4), [0.42, 0.36, 0.32]),
			],
			[0.96, 0.78, 0.16],
			[p(new THREE.CylinderGeometry(hop * 0.5, hop * 0.3, 0.08, 4, 1).rotateY(Math.PI / 4).translate(0, top - 0.04, 0), W)],
		);
	},
	/** A storey of clear glass along the edge: in a slim frame with a transom, or butt-jointed sheets with only a foot and a head. */
	pane: (style = 0) => {
		const framed = style !== 1;
		return {
			paint: framed ? [...[-1, 1].map((side) => p(box(0.008, STOREY, 0.01, side * (U / 2 - 0.004), STOREY / 2, EDGE), W)), p(box(U, 0.006, 0.01, 0, STOREY * 0.72, EDGE), W)] : [],
			glass: [p(box(U - (framed ? 0.016 : 0.002), STOREY - 0.022, 0.004, 0, STOREY / 2, EDGE), CLEAR)],
			fixed: [p(box(U, 0.012, 0.012, 0, 0.006, EDGE), framed ? DARK : STONE), p(box(U, 0.01, 0.012, 0, STOREY - 0.005, EDGE), framed ? DARK : STEEL)],
			own: [0.92, 0.92, 0.9],
		};
	},
	/** A cell of glass blocks in courses, each a square of pressed glass with a mortar joint round it. */
	glassblock: () => {
		const [across, up] = [4, 8];
		const [w, h] = [(U * 0.92) / across, (STOREY - 0.02) / up];
		return {
			paint: [p(box(U * 0.92, 0.02, U * 0.92, 0, 0.01, 0), W), p(box(U * 0.92, 0.006, U * 0.92, 0, STOREY - 0.003, 0), W)],
			glass: Array.from({ length: across * up }, (_, n) => p(box(w - 0.003, h - 0.003, U * 0.9, -U * 0.46 + w * ((n % across) + 0.5), 0.02 + h * (Math.floor(n / across) + 0.5), 0), shade(CLEAR, n % 3 ? 1 : 0.9))),
			fixed: [],
			own: [0.86, 0.85, 0.8],
		};
	},
	/** A floor of laminated glass: four sheets on a steel frame, or one sheet with only its edge. */
	glassfloor: (style = 0) => ({
		paint: [...[-1, 1].flatMap((s) => [p(box(U, 0.012, 0.006, 0, -0.008, s * (U / 2 - 0.003)), W), p(box(0.006, 0.012, U, s * (U / 2 - 0.003), -0.008, 0), W)]), ...(style === 1 ? [] : [p(box(U, 0.01, 0.005, 0, -0.008, 0), W), p(box(0.005, 0.01, U, 0, -0.008, 0), W)])],
		glass: [p(box(U - 0.006, 0.006, U - 0.006, 0, -0.004, 0), CLEAR)],
		fixed: [],
		own: STEEL,
	}),
	/** A steep ladder up a storey, rising toward +z: timber rails and rungs, or steel with a hoop at the top. */
	ladder: (style = 0) => {
		const steel = style === 1;
		const [foot, top] = [-U * 0.2, U * 0.36];
		const rungs = 9;
		return {
			paint: [...[-1, 1].map((s) => p(beam([s * U * 0.2, 0, foot], [s * U * 0.2, STOREY + 0.03, top], steel ? 0.006 : 0.01), W)), ...Array.from({ length: rungs }, (_, n) => { const k = (n + 0.7) / (rungs + 0.4); return p(box(U * 0.4, steel ? 0.004 : 0.006, steel ? 0.004 : 0.008, 0, STOREY * k, foot + (top - foot) * k), shade(W, steel ? 0.9 : grain(n, 0.8, 0.95))); })],
			fixed: steel ? [p(ring(U * 0.22, 0.003, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(0, STOREY + 0.01, top - U * 0.18), STEEL)] : [],
			own: steel ? [0.5, 0.54, 0.58] : PLANK,
		};
	},
	/** A rail with a gate in it, swung open: timber with a cross brace, or a steel tube frame. */
	gate: (style = 0) => {
		const steel = style === 1;
		const [w, h] = [U * 0.56, 0.075];
		const end = (U - w) / 2;
		const leaf = steel
			? [p(box(0.004, h, w, w / 2 + 0.004, h / 2 + 0.004, EDGE + w / 2), W), p(box(0.004, 0.004, w, w / 2 + 0.004, h * 0.55, EDGE + w / 2), W)]
			: [...[0.2, 0.8].map((k) => p(box(0.004, 0.008, w, w / 2 + 0.004, h * k, EDGE + w / 2), W)), p(beam([w / 2 + 0.004, h * 0.2, EDGE + 0.004], [w / 2 + 0.004, h * 0.8, EDGE + w - 0.004], 0.006, 0.004), W)];
		return {
			paint: [...[-1, 1].flatMap((s) => [p(box(0.012, 0.085, 0.012, s * (U / 2 - 0.006), 0.0425, EDGE), W), p(box(0.012, 0.085, 0.012, s * (w / 2 + 0.006), 0.0425, EDGE), W), p(box(end, 0.008, 0.01, s * (U / 2 - end / 2), 0.078, EDGE), W)]), ...leaf],
			fixed: [p(box(0.006, 0.006, 0.006, w / 2 + 0.006, h * 0.5, EDGE + w - 0.006), steel ? DARK : BRASS)],
			own: steel ? [0.72, 0.75, 0.78] : TRIM,
		};
	},
	/** A slatted bench on two iron ends, facing +z. */
	bench: () => ({
		paint: [...[0, 1, 2].map((n) => p(box(U * 0.8, 0.004, 0.009, 0, 0.038, -0.012 + n * 0.011), shade(W, n % 2 ? 0.9 : 1))), ...[0, 1].map((n) => p(new THREE.BoxGeometry(U * 0.8, 0.008, 0.004).rotateX(0.2).translate(0, 0.055 + n * 0.012, -0.022), W))],
		fixed: [...[-1, 1].flatMap((s) => [p(box(0.004, 0.038, 0.036, s * U * 0.36, 0.019, -0.002), DARK), p(beam([s * U * 0.36, 0.038, -0.02], [s * U * 0.36, 0.075, -0.026], 0.004), DARK)])],
		own: [0.66, 0.5, 0.31],
	}),
	/** A young palm in a glazed pot: a ringed trunk leaning a little, and fronds that arch out and droop. */
	palm: () => {
		const crown: [number, number, number] = [0.012, 0.19, 0.006];
		const fronds = 7;
		return {
			paint: [p(new THREE.CylinderGeometry(0.026, 0.019, 0.045, 10).translate(0, 0.0225, 0), W), p(ring(0.026, 0.003, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(0, 0.045, 0), shade(W, 0.85))],
			fixed: [
				p(post(0.023, 0.004, 0, 0.043, 0, 10), SOIL),
				...Array.from({ length: 6 }, (_, n) => p(beam([crown[0] * (n / 6), 0.045 + (crown[1] - 0.045) * (n / 6), crown[2] * (n / 6)], [crown[0] * ((n + 1) / 6), 0.045 + (crown[1] - 0.045) * ((n + 1) / 6), crown[2] * ((n + 1) / 6)], 0.008 - n * 0.0006), shade(TRUNK, n % 2 ? 0.85 : 1))),
				...Array.from({ length: fronds }, (_, n) => {
					const a = (n / fronds) * Math.PI * 2;
					const [c, s] = [Math.cos(a), Math.sin(a)];
					const mid: [number, number, number] = [crown[0] + c * 0.045, crown[1] + 0.018, crown[2] + s * 0.045];
					const tip: [number, number, number] = [crown[0] + c * 0.085, crown[1] - 0.025, crown[2] + s * 0.085];
					return [p(beam(crown, mid, 0.016, 0.003), n % 2 ? LEAF : shade(LEAF, 0.82)), p(beam(mid, tip, 0.012, 0.003), n % 2 ? shade(LEAF, 0.9) : shade(LEAF, 0.74))];
				}).flat(),
				...[0, 1, 2].map((n) => p(blob(0.006, crown[0] + Math.cos(n * 2.1) * 0.008, crown[1] - 0.006, crown[2] + Math.sin(n * 2.1) * 0.008), [0.45, 0.32, 0.16])),
			],
			own: [0.82, 0.42, 0.26],
		};
	},
	/** A timber box along the edge, full of flowers: red geraniums, orange marigolds, or lavender. */
	flowers: (style = 0) => {
		const bloom: Rgb = style === 1 ? [1, 0.62, 0.12] : style === 2 ? [0.62, 0.48, 0.9] : [0.95, 0.2, 0.22];
		const n = 9;
		return {
			paint: [p(box(U * 0.94, 0.028, 0.03, 0, 0.014, EDGE - 0.008), W)],
			fixed: [
				p(box(U * 0.9, 0.003, 0.026, 0, 0.0285, EDGE - 0.008), SOIL),
				...Array.from({ length: n }, (_, k) => p(blob(0.011, -U * 0.42 + ((U * 0.84) / (n - 1)) * k, 0.036 + (k % 2) * 0.004, EDGE - 0.008 + (k % 3 === 1 ? 0.005 : -0.004), [1, 0.8, 1]), k % 2 ? LEAF : shade(LEAF, 0.8))),
				...Array.from({ length: n + 2 }, (_, k) =>
					style === 2
						? p(box(0.003, 0.022, 0.003, -U * 0.43 + ((U * 0.86) / (n + 1)) * k, 0.052 + (k % 2) * 0.004, EDGE - 0.008 + (k % 2 ? 0.004 : -0.005)), shade(bloom, k % 2 ? 1 : 0.85))
						: p(blob(0.005, -U * 0.43 + ((U * 0.86) / (n + 1)) * k, 0.046 + (k % 3) * 0.003, EDGE - 0.008 + (k % 2 ? 0.006 : -0.006)), shade(bloom, k % 2 ? 1 : 0.85)),
				),
			],
			own: [0.52, 0.38, 0.24],
		};
	},
	/** Three clay pots of herbs on a low stand: basil, mint and thyme. */
	herbs: () => ({
		paint: [p(box(U * 0.7, 0.006, U * 0.3, 0, 0.012, 0), W), ...[-1, 1].map((s) => p(box(0.006, 0.012, U * 0.28, s * U * 0.32, 0.006, 0), W))],
		fixed: [
			...[-1, 0, 1].flatMap((k) => [
				p(new THREE.CylinderGeometry(0.014, 0.01, 0.022, 8).translate(k * U * 0.22, 0.026, 0), [0.74, 0.4, 0.26]),
				p(post(0.012, 0.002, k * U * 0.22, 0.037, 0, 8), SOIL),
				...[0, 1, 2, 3].map((n) => p(blob(0.007, k * U * 0.22 + Math.cos(n * 1.7 + k) * 0.006, 0.045 + (n % 2) * 0.006, Math.sin(n * 1.7 + k) * 0.006), k === 0 ? shade(LEAF, 1.15) : k === 1 ? shade(LEAF, 0.85) : [0.42, 0.52, 0.34])),
			]),
		],
		own: [0.6, 0.46, 0.3],
	}),
	/** A beam along the top of the edge with vines trailing down from it: ivy, or bougainvillea in flower. */
	vines: (style = 0) => {
		const strands = 7;
		const flower: Rgb = [0.9, 0.22, 0.56];
		return {
			paint: [p(box(U, 0.012, 0.012, 0, STOREY - 0.006, EDGE), W)],
			fixed: Array.from({ length: strands }, (_, k) => {
				const x = -U * 0.44 + ((U * 0.88) / (strands - 1)) * k;
				const long = STOREY * (0.35 + 0.35 * Math.abs(Math.sin(k * 2.3)));
				const leaves = Math.max(3, Math.round(long / 0.016));
				return [
					p(box(0.002, long, 0.002, x, STOREY - long / 2, EDGE + 0.008), shade(LEAF, 0.6)),
					...Array.from({ length: leaves }, (_, n) => p(blob(0.006, x + (n % 2 ? 0.004 : -0.004), STOREY - 0.01 - (long * (n + 0.5)) / leaves, EDGE + 0.009, [1, 0.8, 0.5]), style === 1 && n % 3 === 1 ? flower : (n + k) % 2 ? LEAF : shade(LEAF, 0.72))),
				];
			}).flat(),
			own: PLANK,
		};
	},
	/** A sump pump: a motor on a skid, its pump below it, and the hose run off to the wall. */
	pump: () =>
		machine([
			...skid(),
			p(post(0.03, 0.05, 0, 0.035, 0, 10), [0.2, 0.4, 0.62]),
			p(post(0.022, 0.03, 0, 0.075, 0, 10), DARK),
			p(box(0.06, 0.012, 0.03, 0, 0.012, 0), STEEL),
			p(beam([0, 0.05, 0], [U * 0.46, 0.09, 0], 0.008), DARK),
		]),
};
/**
 * What a machine gains at each mark past Mk I, over the part as KIT draws it (the solar panel draws its own marks):
 * something to see from across the deck that it is not the one it was.
 */
const MARKED: Partial<Record<PartId, (mark: number) => Partial<KitPart>>> = {
	// Three longer blades with red tips; then a vertical-axis rotor, three blades twisting round the mast.
	wind: (mark) => {
		const top = STOREY * 0.92;
		if (mark === 2) return { fixed: [p(box(0.02, 0.02, 0.06, 0, top, -0.004), TRIM), ...[0, 1, 2].map((n) => p(new THREE.BoxGeometry(0.004, 0.03, 0.0035).translate(0, 0.1, 0).rotateZ((n * Math.PI * 2) / 3 + 0.3).translate(0, top, 0.029), [0.86, 0.2, 0.16]))] };
		return {
			fixed: [
				...[0, 1, 2].flatMap((b) => Array.from({ length: 6 }, (_, k) => {
					const a = (b * Math.PI * 2) / 3 + k * 0.28;
					return p(new THREE.BoxGeometry(0.012, STOREY * 0.06, 0.003).rotateY(-a).translate(Math.cos(a) * 0.034, STOREY * (0.6 + k * 0.06), Math.sin(a) * 0.034), TRIM);
				})),
				...[0.58, 0.96].flatMap((h) => [0, 1, 2].map((b) => p(beam([0, STOREY * h, 0], [Math.cos((b * Math.PI * 2) / 3 + (h > 0.9 ? 1.4 : 0)) * 0.034, STOREY * h, Math.sin((b * Math.PI * 2) / 3 + (h > 0.9 ? 1.4 : 0)) * 0.034], 0.003), STEEL))),
			],
		};
	},
	// A second float beside the first; then a chain of floats, hinged end to end.
	wave: (mark) => ({
		fixed: [
			p(beam([0, STOREY * 0.86, -U * 0.42], [U * 0.3, STOREY * 0.45, U * 0.32], 0.01), STEEL),
			p(new THREE.CylinderGeometry(0.03, 0.03, U * 0.4, 10).rotateZ(Math.PI / 2).translate(U * 0.24, STOREY * 0.43, U * 0.36), [0.96, 0.78, 0.16]),
			...(mark >= 3 ? [-1, 0, 1].flatMap((k) => [p(new THREE.CylinderGeometry(0.022, 0.022, U * 0.26, 10).rotateX(Math.PI / 2).translate(-U * 0.36, STOREY * 0.36, k * U * 0.3), [0.96, 0.78, 0.16]), p(post(0.012, 0.02, -U * 0.36, STOREY * 0.36, k * U * 0.3 + U * 0.15, 6), DARK)]) : []),
		],
	}),
	// LiFePO4: a green band for the yellow, a fan on the roof; a stack: modules racked beside it, and a second fan.
	battery: (mark) => ({
		fixed: [
			p(box(U * 0.73, 0.014, U * 0.59, 0, STOREY * 0.62, 0), [0.2, 0.7, 0.36]),
			...Array.from({ length: mark - 1 }, (_, n) => [p(wheel(0.022, 0.008, (n - (mark - 2) / 2) * U * 0.36, STOREY * 0.68, 0, 10).rotateX(Math.PI / 2).translate(0, 0, 0), DARK), p(box(0.04, 0.002, 0.004, (n - (mark - 2) / 2) * U * 0.36, STOREY * 0.69, 0), STEEL)]).flat(),
			...(mark >= 3 ? Array.from({ length: 4 }, (_, n) => p(box(U * 0.12, 0.024, U * 0.5, U * 0.43, 0.02 + n * 0.028, 0), n % 2 ? [0.24, 0.27, 0.3] : [0.2, 0.62, 0.34])) : []),
		],
	}),
	// A third membrane; then a pressure exchanger stood at the end, in blue.
	desal: (mark) => ({
		fixed: [
			p(post(0.018, U * 0.78, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0, 0.16, -U * 0.14), TRIM),
			...[-1, 1].map((s) => p(post(0.02, 0.008, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(s * U * 0.39, 0.16, -U * 0.14), [0.2, 0.4, 0.62])),
			...[-1, 1].map((s) => p(box(0.008, 0.05, 0.008, s * U * 0.3, 0.155, -U * 0.14), STEEL)),
			...(mark >= 3 ? [p(post(0.026, 0.11, U * 0.3, 0.065, U * 0.24, 10), [0.2, 0.46, 0.74]), p(post(0.028, 0.008, U * 0.3, 0.122, U * 0.24, 10), DARK), p(beam([U * 0.3, 0.1, U * 0.24], [U * 0.14, 0.04, U * 0.2], 0.006), [0.2, 0.4, 0.62])] : []),
		],
	}),
	// A third trough; then towers of greens either side, grown up their posts.
	bed: (mark) => ({
		fixed: [
			p(box(U * 0.84, 0.014, U * 0.68, 0, 0.18, 0), TRIM),
			...[-1, 0, 1].flatMap((kx) => [-1, 1].map((kz) => p(blob(0.014, kx * U * 0.27, 0.194, kz * U * 0.17, [1, 0.8, 1]), (kx + kz) % 2 ? LEAF : shade(LEAF, 0.82)))),
			...(mark >= 3 ? [-1, 1].flatMap((s) => [p(post(0.012, STOREY * 0.66, s * U * 0.46, STOREY * 0.33, 0, 8), TRIM), ...Array.from({ length: 6 }, (_, n) => p(blob(0.011, s * U * 0.46 + (n % 2 ? 0.01 : -0.01), 0.03 + n * 0.026, n % 2 ? 0.01 : -0.01), n % 2 ? LEAF : shade(LEAF, 0.8)))]) : []),
		],
	}),
	// A second line hung beside the first; then a raft of them under a frame of floats.
	mussel: (mark) => ({ fixed: lines(mark, [0.12, 0.15, 0.26]) }),
	kelp: (mark) => ({ fixed: lines(mark, [0.4, 0.38, 0.12]) }),
	// A second ring of floats inside the first; then a steel cage for the open sea.
	pen: (mark) => {
		const [R, TOP, FOOT] = [U * 0.44, STOREY - 0.02, STOREY * 0.18];
		return {
			paint: [...[-1, 1].flatMap((s) => [p(post(0.009, 1.6 * R, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0, TOP - 0.004, s * R * 0.8), W), p(post(0.009, 1.6 * R, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(s * R * 0.8, TOP - 0.004, 0), W)])],
			fixed: mark >= 3 ? [...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(beam([sx * R, FOOT, sz * R], [sx * R, TOP + 0.02, sz * R], 0.006), STEEL))), ...[FOOT, (FOOT + TOP) / 2].flatMap((y) => [-1, 1].flatMap((s) => [p(beam([-R, y, s * R], [R, y, s * R], 0.005), STEEL), p(beam([s * R, y, -R], [s * R, y, R], 0.005), STEEL)]))] : [],
		};
	},
	// A second winch and wire; then a roof over the gantry, a hangar.
	dock: (mark) => {
		const [R, TOP, FOOT] = [U * 0.4, STOREY * 0.8, -0.46];
		return {
			fixed: [p(wheel(0.016, U * 0.24, U * 0.2, TOP - 0.012, 0, 8).rotateY(Math.PI / 2).translate(0, 0, 0), DARK), p(beam([U * 0.2, TOP - 0.02, 0], [U * 0.2, FOOT + 0.05, 0], 0.003), ROPE), ...(mark >= 3 ? [-1, 1].map((s) => p(box(0.004, TOP * 0.5, 2 * R, s * R, TOP * 0.75, 0), [0.84, 0.85, 0.82])) : [])],
			paint: mark >= 3 ? [p(new THREE.BoxGeometry(2 * R + 0.02, 0.008, 2 * R + 0.02).translate(0, TOP + 0.03, 0), W), ...[-1, 1].map((s) => p(new THREE.BoxGeometry(R + 0.012, 0.006, 2 * R + 0.02).rotateZ(s * 0.35).translate(s * R * 0.5, TOP + 0.045, 0), W))] : [],
		};
	},
	// A crossbar of aerials; then a dish.
	mast: (mark) => {
		const H = STOREY * 1.5;
		return {
			fixed: [
				p(box(0.05, 0.003, 0.003, 0, H * 0.8, 0), STEEL),
				...[-1, 1].map((s) => p(post(0.0015, 0.04, s * 0.024, H * 0.8 + 0.02, 0, 4), STEEL)),
				...(mark >= 3 ? [p(new THREE.SphereGeometry(0.032, 12, 4, 0, Math.PI * 2, 0, Math.PI * 0.32).rotateX(-Math.PI / 2).translate(0, H * 0.6, 0.03), [0.94, 0.94, 0.92]), p(post(0.003, 0.026, 0, H * 0.6, 0.02, 4).rotateX(Math.PI / 2).translate(0, 0, 0), DARK)] : []),
			],
		};
	},
	// A Fresnel lens: rings of prism round the light; then a beam that turns, shown as two long panes of light.
	beacon: (mark) => {
		const [base, lantern] = [0.1, 0.05];
		const mid = base + 0.006 + lantern / 2;
		return {
			fixed: [p(blob(0.016, 0, mid, 0), LAMP), ...(mark >= 3 ? [p(box(0.003, 0.006, 0.09, 0, mid, 0.0), LAMP).rotateY(0.5), p(box(0.09, 0.006, 0.003, 0, mid, 0), LAMP).rotateY(0.5), p(ring(0.05, 0.003, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(0, base + 0.005, 0), BRASS)] : [])],
			glass: [-1, 0, 1].map((k) => p(ring(0.02, 0.004, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(0, mid + k * 0.014, 0), [0.8, 0.95, 1])),
		};
	},
};
/** Rope lines for a mussel or kelp line at a mark: a second line hung beside the first, and at Mk III a frame of floats and a third. */
function lines(mark: number, crop: Rgb): Part[] {
	const zs = mark >= 3 ? [-0.3, 0.3] : [0.3];
	return [
		...zs.flatMap((z) => [p(box(U * 0.8, 0.005, 0.005, 0, STOREY - 0.05, z * U), ROPE), ...[-0.3, 0, 0.3].flatMap((k, n) => [p(box(0.004, STOREY * 0.7, 0.004, k * U, STOREY * 0.6, z * U), ROPE), ...[0.3, 0.5, 0.7].map((h, m) => p(blob(0.011, k * U, STOREY * h, z * U, [1, 1.5, 1], 5, 3), (n + m) % 2 ? crop : shade(crop, 0.8)))])]),
		p(blob(0.018, U * 0.4, STOREY - 0.024, 0.3 * U), FLOAT),
		...(mark >= 3 ? [p(blob(0.018, -U * 0.4, STOREY - 0.024, -0.3 * U), FLOAT), ...[-1, 1].map((s) => p(box(0.006, 0.006, U * 0.7, s * U * 0.42, STOREY - 0.03, 0), STEEL))] : []),
	];
}
/** A part as drawn at a mark: Mk I is KIT's own; each mark past it adds what `MARKED` gives it. */
export const kitMarked = (id: PartId, style = 0, step = 0, cap = true, mark = 1): KitPart => {
	const made = KIT[id](style, step, cap, mark);
	const more = mark > 1 ? MARKED[id]?.(mark) : undefined;
	return more ? { ...made, paint: [...made.paint, ...(more.paint ?? [])], fixed: [...made.fixed, ...(more.fixed ?? [])], glass: [...(made.glass ?? []), ...(more.glass ?? [])] } : made;
};
/** The post where a run of wall ends or turns, at the cell's +x end of its +z edge. */
export const kitPost = (): Part[] => [p(box(T + 0.008, STOREY, T + 0.008, U / 2 - T / 2, STOREY / 2, EDGE), TRIM)];
/** A part with its paint on, as one lot of pieces: for looking at outside the game. */
export const kitBaked = (id: PartId, paint?: Rgb, style = 0, step = 0, cap = true, mark = 1): Part[] => {
	const made = kitMarked(id, style, step, cap, mark);
	const tint = paint ?? made.own;
	for (const g of made.paint) {
		const at = g.getAttribute("aTint");
		for (let i = 0; i < at.count; i++) at.setXYZ(i, at.getX(i) * tint[0], at.getY(i) * tint[1], at.getZ(i) * tint[2]);
	}
	return [...made.paint, ...made.fixed, ...(made.glass ?? [])];
};
export { STOREY, U };
