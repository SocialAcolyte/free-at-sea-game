/**
 * The building kit: parts that snap together on the builder's grid, each a small model in the manner of the houses on
 * the decks (lapped boards, framed windows with shutters, a panelled door, tiled roof, turned rail) and not a plain
 * block. A cell is 1.5 m square; a storey is two cells high, 3 m, so a door and a person fit under it.
 *
 * Every part is drawn about the middle of its cell's foot. A wall stands along the cell's +z edge and faces out that
 * way, so a quarter turn puts it on any side, and walls on neighbouring cells meet edge to edge.
 */
import * as THREE from "three";
import { box, gable, painted as p, post, type Rgb, ring, shade, WINDOW } from "./shapes";

type Part = THREE.BufferGeometry;
export const U = 0.125;
export const STOREY = 0.25;
const T = 0.016;
const EDGE = U / 2 - T / 2;

const TRIM: Rgb = [0.97, 0.96, 0.92];
const PLANK: Rgb = [0.6, 0.44, 0.27];
const STONE: Rgb = [0.7, 0.7, 0.67];
const DOOR: Rgb = [0.36, 0.22, 0.13];
const BRASS: Rgb = [0.84, 0.66, 0.26];
const STEEL: Rgb = [0.42, 0.46, 0.5];
const DARK: Rgb = [0.13, 0.14, 0.16];
const TILE: Rgb = [0.72, 0.3, 0.2];
const FLOAT: Rgb = [0.92, 0.5, 0.16];
export const KIT_WALLS: readonly Rgb[] = [[0.93, 0.9, 0.82], [0.95, 0.86, 0.6], [0.68, 0.8, 0.88], [0.93, 0.75, 0.7], [0.75, 0.87, 0.78], [0.9, 0.7, 0.56]];
export const KIT_SHUTTERS: readonly Rgb[] = [[0.18, 0.4, 0.42], [0.62, 0.2, 0.16], [0.22, 0.3, 0.54], [0.3, 0.44, 0.22]];

/** A deck of four boards on a joist frame. */
export const kitFloor = (): Part[] => [
	...[0, 1, 2, 3].map((n) => p(box(U, 0.012, U / 4 - 0.003, 0, -0.006, -U / 2 + U / 8 + (n * U) / 4), shade(PLANK, n % 2 ? 0.93 : 1.04))),
	p(box(U, 0.016, 0.012, 0, -0.02, -U / 2 + 0.006), shade(PLANK, 0.62)),
	p(box(U, 0.016, 0.012, 0, -0.02, U / 2 - 0.006), shade(PLANK, 0.62)),
	p(box(0.012, 0.016, U, 0, -0.02, 0), shade(PLANK, 0.62)),
];
/** Lapped boards between a stone footing and a top plate: the wall everything else is cut into. `gap` leaves an opening `w` wide from the floor to `h`. */
const boards = (paint: Rgb, gap?: { w: number; h: number }): Part[] => {
	const out: Part[] = [p(box(U, 0.018, T + 0.008, 0, 0.009, EDGE), STONE), p(box(U, 0.014, T + 0.01, 0, STOREY - 0.007, EDGE), TRIM)];
	const count = 9;
	const each = (STOREY - 0.032) / count;
	for (let n = 0; n < count; n++) {
		const y = 0.018 + each * (n + 0.5);
		const tint = shade(paint, n % 2 ? 0.95 : 1.02);
		// Each board leans out a little at its foot, over the one below, as lapped boards do.
		const lap = (w: number, x: number) => p(new THREE.BoxGeometry(w, each + 0.003, T * 0.7).rotateX(-0.12).translate(x, y, EDGE + 0.002), tint);
		if (!gap || y - each / 2 > gap.h) out.push(lap(U, 0));
		else for (const side of [-1, 1]) out.push(lap((U - gap.w) / 2, side * (gap.w / 2 + (U - gap.w) / 4)));
	}
	return out;
};
export const kitWall = (paint: Rgb): Part[] => boards(paint);
/** A sash window in the wall: frame, glass, a bar across and one down, a sill, and shutters folded back. */
export const kitWindow = (paint: Rgb, shutters: Rgb): Part[] => {
	const [w, h, y, z] = [0.058, 0.1, 0.15, EDGE + T / 2];
	return [
		...boards(paint),
		p(box(w + 0.014, h + 0.014, 0.008, 0, y, z + 0.002), TRIM),
		p(box(w, h, 0.008, 0, y, z + 0.005), WINDOW),
		p(box(w, 0.005, 0.004, 0, y, z + 0.01), TRIM),
		p(box(0.005, h, 0.004, 0, y, z + 0.01), TRIM),
		p(box(w + 0.03, 0.01, 0.022, 0, y - h / 2 - 0.011, z + 0.008), TRIM),
		...[-1, 1].map((side) => p(box(0.02, h, 0.006, side * (w / 2 + 0.019), y, z + 0.004), shutters)),
		...[-1, 1].flatMap((side) => [0.3, 0.7].map((k) => p(box(0.016, 0.004, 0.003, side * (w / 2 + 0.019), y - h / 2 + h * k, z + 0.008), shade(shutters, 0.7)))),
	];
};
/** A panelled door in the wall, in its frame, with a knob, a light over it and a step. */
export const kitDoor = (paint: Rgb, leaf: Rgb = DOOR): Part[] => {
	const [w, h, z] = [0.066, 0.17, EDGE + T / 2];
	return [
		...boards(paint, { w: w + 0.02, h: h + 0.01 }),
		p(box(w + 0.02, 0.012, T + 0.006, 0, h + 0.006, EDGE), TRIM),
		...[-1, 1].map((side) => p(box(0.01, h, T + 0.006, side * (w / 2 + 0.005), h / 2, EDGE), TRIM)),
		p(box(w, h, 0.008, 0, h / 2, EDGE), leaf),
		...[0.27, 0.72].map((k) => p(box(w - 0.02, h * 0.3, 0.004, 0, h * k, EDGE + 0.005), shade(leaf, 1.25))),
		p(box(0.008, 0.008, 0.008, w * 0.32, h * 0.48, z + 0.002), BRASS),
		p(box(w + 0.04, 0.012, 0.04, 0, 0.006, z + 0.02), STONE),
	];
};
/** The post two walls meet at, at the cell's +x +z corner. */
export const kitCorner = (): Part[] => [p(box(T + 0.008, STOREY, T + 0.008, U / 2 - T / 2, STOREY / 2, EDGE), TRIM)];
/** One side of a tiled roof over a cell, rising toward −z: courses of tile, and the eave hanging over the wall. */
export const kitRoof = (tile: Rgb = TILE, rise = 0.11): Part[] => {
	const pitch = Math.atan2(rise, U);
	const over = 0.03;
	const run = (U + over) / Math.cos(pitch);
	const courses = 5;
	// Laid flat along z with its middle at the origin, then tipped up about x so the −z end is the high one, and set
	// so that end is over the cell's −z edge at the ridge's height and the other hangs past the wall as an eave.
	return Array.from({ length: courses }, (_, n) =>
		p(
			new THREE.BoxGeometry(U, 0.012, run / courses + 0.008)
				.translate(0, 0.006 + (n % 2 ? 0 : 0.002), -run / 2 + (run / courses) * (n + 0.5))
				.rotateX(pitch)
				.translate(0, rise / 2 - (over * rise) / U / 2, over / 2),
			shade(tile, n % 2 ? 0.9 : 1.03),
		),
	);
};
/** The gable end under a roof two cells deep: the wall's own boards carried up to the ridge. */
export const kitGable = (paint: Rgb, rise = 0.11): Part[] => [p(gable(U * 2, rise, T, 0, 0, 0).translate(0, 0, 0), shade(paint, 0.97)), p(ring(0.016, 0.004, 0, rise * 0.42, T / 2 + 0.002, 10), TRIM), p(post(0.014, 0.004, 0, rise * 0.42, T / 2, 10).rotateX(0), WINDOW)];
/** The cap along the ridge. */
export const kitRidge = (tile: Rgb = TILE, rise = 0.11): Part[] => [p(box(U, 0.014, 0.03, 0, rise + 0.012, 0), shade(tile, 0.72))];
/** A rail along the cell's +z edge: turned posts, a hand rail and a mid rail. */
export const kitRail = (): Part[] => [
	...[-1, 1].map((side) => p(box(0.012, 0.075, 0.012, side * (U / 2 - 0.006), 0.0375, EDGE), TRIM)),
	p(box(U, 0.01, 0.016, 0, 0.078, EDGE), shade(PLANK, 0.8)),
	p(box(U, 0.006, 0.006, 0, 0.04, EDGE), TRIM),
	...[-0.5, 0.5].map((k) => p(box(0.005, 0.07, 0.005, (k * U) / 2, 0.037, EDGE), TRIM)),
];
/** A pontoon under a floor: a moulded float with a rubbing strake and a strap over it. */
export const kitFloat = (): Part[] => [
	p(box(U * 0.94, 0.1, U * 0.94, 0, -0.078, 0), FLOAT),
	p(box(U * 0.98, 0.014, U * 0.98, 0, -0.05, 0), DARK),
	p(box(0.016, 0.104, U * 0.96, 0, -0.078, 0), shade(FLOAT, 0.8)),
];
/** A wall of a room under the water: steel plate between frames, riveted, with a round port of thick glass. */
export const kitHull = (port = true): Part[] => [
	p(box(U, STOREY, T * 0.6, 0, STOREY / 2, EDGE), [0.86, 0.87, 0.84]),
	...[0.012, STOREY - 0.012].map((y) => p(box(U, 0.024, T + 0.006, 0, y, EDGE), STEEL)),
	...[-1, 1].map((side) => p(box(0.014, STOREY, T + 0.006, side * (U / 2 - 0.007), STOREY / 2, EDGE), STEEL)),
	...(port ? [p(ring(0.036, 0.008, 0, STOREY * 0.55, EDGE + T / 2, 12), [0.8, 0.62, 0.2]), p(post(0.034, 0.006, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(0, STOREY * 0.55, EDGE + T / 2 - 0.001), WINDOW)] : []),
];
/** A wall of glass under the water, for looking out of: thick panes in a steel frame. */
export const kitGlass = (): Part[] => [
	p(box(U - 0.02, STOREY - 0.04, 0.006, 0, STOREY / 2, EDGE), [0.5, 0.8, 0.86]),
	...[0.012, STOREY - 0.012].map((y) => p(box(U, 0.024, T + 0.006, 0, y, EDGE), STEEL)),
	...[-1, 1].map((side) => p(box(0.014, STOREY, T + 0.006, side * (U / 2 - 0.007), STOREY / 2, EDGE), STEEL)),
	p(box(U - 0.02, 0.006, T, 0, STOREY / 2, EDGE), STEEL),
];
/** A leg of steel tube between what floats and what hangs under it. */
export const kitLeg = (h: number): Part[] => [p(post(0.009, h, 0, -h / 2, 0, 6), STEEL), p(post(0.014, 0.012, 0, -0.006, 0, 6), DARK), p(post(0.014, 0.012, 0, -h + 0.006, 0, 6), DARK)];
