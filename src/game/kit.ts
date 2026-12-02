/**
 * The building kit: what each part of blocks.ts looks like. Every one is a small model in the manner of the houses on
 * the decks (lapped boards, framed windows with shutters, a panelled door, tiled roof, turned rail), a cell (1.5 m)
 * across and a storey (3 m) high, drawn about the middle of its cell's foot. A wall stands along the cell's +z edge
 * and faces out that way, so a quarter turn puts it on any side and walls on neighbouring cells meet edge to edge.
 *
 * A part comes as two lots of pieces: `paint`, which takes whatever paint the builder gives it (drawn here in shades
 * of white, to be multiplied by that paint), and `fixed`, which keeps its own colours.
 */
import * as THREE from "three";
import { beam, blob, box, painted as p, post, type Rgb, ring, shade, wheel, WINDOW } from "./shapes";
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

const TRIM: Rgb = [0.97, 0.96, 0.92];
const PLANK: Rgb = [0.6, 0.44, 0.27];
const STONE: Rgb = [0.7, 0.7, 0.67];
const DOOR: Rgb = [0.36, 0.22, 0.13];
const BRASS: Rgb = [0.84, 0.66, 0.26];
const STEEL: Rgb = [0.42, 0.46, 0.5];
const DARK: Rgb = [0.13, 0.14, 0.16];
const TILE: Rgb = [0.72, 0.3, 0.2];
const FLOAT: Rgb = [0.92, 0.5, 0.16];
const SHUTTER: Rgb = [0.18, 0.4, 0.42];
const WALL: Rgb = [0.93, 0.9, 0.82];
const PLATE: Rgb = [0.86, 0.87, 0.84];
const LEAF: Rgb = [0.38, 0.62, 0.26];
const ROPE: Rgb = [0.78, 0.7, 0.5];

/** Lapped boards between a stone footing and a top plate: the wall everything else is cut into. `gap` leaves an opening `w` wide from the floor to `h`. */
const boards = (gap?: { w: number; h: number }): KitPart => {
	const fixed: Part[] = [p(box(U, 0.018, T + 0.008, 0, 0.009, EDGE), STONE), p(box(U, 0.014, T + 0.01, 0, STOREY - 0.007, EDGE), TRIM)];
	const paint: Part[] = [];
	const count = 9;
	const each = (STOREY - 0.032) / count;
	for (let n = 0; n < count; n++) {
		const y = 0.018 + each * (n + 0.5);
		const tint = shade(W, n % 2 ? 0.93 : 1);
		// Each board leans out a little at its foot, over the one below, as lapped boards do.
		const lap = (w: number, x: number) => p(new THREE.BoxGeometry(w, each + 0.003, T * 0.7).rotateX(-0.12).translate(x, y, EDGE + 0.002), tint);
		if (!gap || y - each / 2 > gap.h) paint.push(lap(U, 0));
		else for (const side of [-1, 1]) paint.push(lap((U - gap.w) / 2, side * (gap.w / 2 + (U - gap.w) / 4)));
	}
	return { paint, fixed, own: WALL };
};
/** A wall of steel under the water: plate between frames, with what is let into it. */
const plate = (hole: Part[]): KitPart => ({
	paint: [p(box(U, STOREY, T * 0.6, 0, STOREY / 2, EDGE), W)],
	fixed: [...[0.012, STOREY - 0.012].map((y) => p(box(U, 0.024, T + 0.006, 0, y, EDGE), STEEL)), ...[-1, 1].map((side) => p(box(0.014, STOREY, T + 0.006, side * (U / 2 - 0.007), STOREY / 2, EDGE), STEEL)), ...hole],
	own: PLATE,
});
const disc = (r: number, y: number, z: number, tint: Rgb, sides = 12) => p(post(r, 0.006, 0, 0, 0, sides).rotateX(Math.PI / 2).translate(0, y, z), tint);
/** A machine's skid: what it stands on, on a floor. */
const skid = (): Part[] => [p(box(U * 0.86, 0.01, U * 0.86, 0, 0.005, 0), STEEL)];
const machine = (fixed: Part[], own: Rgb = STEEL, paint: Part[] = []): KitPart => ({ paint, fixed, own });

export const KIT: Record<PartId, () => KitPart> = {
	/** A deck of four boards on a joist frame, lying just under the foot of its cell. */
	floor: () => ({
		paint: [0, 1, 2, 3].map((n) => p(box(U, 0.012, U / 4 - 0.003, 0, -0.004, -U / 2 + U / 8 + (n * U) / 4), shade(W, n % 2 ? 0.9 : 1))),
		fixed: [p(box(U, 0.016, 0.012, 0, -0.018, -U / 2 + 0.006), shade(PLANK, 0.62)), p(box(U, 0.016, 0.012, 0, -0.018, U / 2 - 0.006), shade(PLANK, 0.62)), p(box(0.012, 0.016, U, 0, -0.018, 0), shade(PLANK, 0.62))],
		own: [0.66, 0.5, 0.31],
	}),
	wall: () => boards(),
	/** A sash window in the wall: frame, glass, a bar across and one down, a sill, and shutters folded back. */
	window: () => {
		const [w, h, y, z] = [0.058, 0.1, 0.15, EDGE + T / 2];
		const wall = boards();
		wall.fixed.push(
			p(box(w + 0.014, h + 0.014, 0.008, 0, y, z + 0.002), TRIM),
			p(box(w, h, 0.008, 0, y, z + 0.005), WINDOW),
			p(box(w, 0.005, 0.004, 0, y, z + 0.01), TRIM),
			p(box(0.005, h, 0.004, 0, y, z + 0.01), TRIM),
			p(box(w + 0.03, 0.01, 0.022, 0, y - h / 2 - 0.011, z + 0.008), TRIM),
			...[-1, 1].map((side) => p(box(0.02, h, 0.006, side * (w / 2 + 0.019), y, z + 0.004), SHUTTER)),
			...[-1, 1].flatMap((side) => [0.3, 0.7].map((k) => p(box(0.016, 0.004, 0.003, side * (w / 2 + 0.019), y - h / 2 + h * k, z + 0.008), shade(SHUTTER, 0.7)))),
			// The same window seen from inside the room.
			p(box(w + 0.014, h + 0.014, 0.004, 0, y, EDGE - T / 2 - 0.001), TRIM),
			p(box(w, h, 0.004, 0, y, EDGE - T / 2 - 0.003), WINDOW),
		);
		return wall;
	},
	/** A panelled door in the wall, in its frame, with a knob and a step. */
	door: () => {
		const [w, h, z] = [0.066, 0.17, EDGE + T / 2];
		const wall = boards({ w: w + 0.02, h: h + 0.01 });
		wall.fixed.push(
			p(box(w + 0.02, 0.012, T + 0.006, 0, h + 0.006, EDGE), TRIM),
			...[-1, 1].map((side) => p(box(0.01, h, T + 0.006, side * (w / 2 + 0.005), h / 2, EDGE), TRIM)),
			// The leaf stands open, back against the wall outside, so the way through is seen to be one.
			p(box(0.008, h, w, w / 2 + 0.012, h / 2, z + w / 2), DOOR),
			...[0.27, 0.72].map((k) => p(box(0.004, h * 0.3, w - 0.02, w / 2 + 0.007, h * k, z + w / 2), shade(DOOR, 1.25))),
			p(box(0.008, 0.008, 0.008, w / 2 + 0.006, h * 0.48, z + w * 0.82), BRASS),
			p(box(w + 0.04, 0.012, 0.04, 0, 0.006, z + 0.02), STONE),
		);
		return wall;
	},
	/** A rail along the edge: turned posts, a hand rail and a mid rail. */
	rail: () => ({
		paint: [...[-1, 1].map((side) => p(box(0.012, 0.075, 0.012, side * (U / 2 - 0.006), 0.0375, EDGE), W)), p(box(U, 0.006, 0.006, 0, 0.04, EDGE), W), ...[-0.5, 0.5].map((k) => p(box(0.005, 0.07, 0.005, (k * U) / 2, 0.037, EDGE), W))],
		fixed: [p(box(U, 0.01, 0.016, 0, 0.078, EDGE), shade(PLANK, 0.8))],
		own: TRIM,
	}),
	/** One slope of a tiled roof over a cell, rising toward −z: courses of tile, an eave past the wall, and a cheek at each end. */
	roof: () => {
		const rise = 0.11;
		const pitch = Math.atan2(rise, U);
		const over = 0.03;
		const run = (U + over) / Math.cos(pitch);
		const courses = 5;
		const paint = Array.from({ length: courses }, (_, n) =>
			p(
				new THREE.BoxGeometry(U, 0.012, run / courses + 0.008)
					.translate(0, 0.006 + (n % 2 ? 0 : 0.002), -run / 2 + (run / courses) * (n + 0.5))
					.rotateX(pitch)
					.translate(0, rise / 2 - (over * rise) / U / 2, over / 2),
				shade(W, n % 2 ? 0.88 : 1),
			),
		);
		const cheek = (x: number) => {
			const g = new THREE.BufferGeometry();
			const [a, b, c] = [[x, 0, -U / 2], [x, 0, U / 2], [x, rise, -U / 2]];
			g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...b].flat() as number[], 3));
			g.computeVertexNormals();
			return p(g, [0.94, 0.92, 0.86]);
		};
		return { paint, fixed: [cheek(-U / 2 + 0.002), cheek(U / 2 - 0.002), p(box(U, 0.014, 0.02, 0, rise + 0.008, -U / 2 + 0.006), shade(TILE, 0.7))], own: TILE };
	},
	/** A ship's stair, rising toward +z: two stringers, eight treads, a hand rail. */
	stair: () => {
		const treads = 8;
		const slope = Math.atan2(STOREY, U);
		const long = Math.hypot(STOREY, U);
		return {
			paint: Array.from({ length: treads }, (_, n) => p(box(U * 0.7, 0.008, U / treads + 0.004, 0, (STOREY * (n + 1)) / treads - 0.004, -U / 2 + (U * (n + 0.5)) / treads), shade(W, n % 2 ? 0.9 : 1))),
			fixed: [
				...[-1, 1].map((side) => p(new THREE.BoxGeometry(0.008, 0.03, long).rotateX(-slope).translate(side * U * 0.37, STOREY / 2 - 0.01, 0), STEEL)),
				p(new THREE.BoxGeometry(0.006, 0.006, long).rotateX(-slope).translate(U * 0.37, STOREY / 2 + 0.07, 0), TRIM),
				...[-0.4, 0.4].map((k) => p(box(0.005, 0.08, 0.005, U * 0.37, STOREY / 2 + STOREY * k + 0.03, U * k), TRIM)),
			],
			own: [0.66, 0.5, 0.31],
		};
	},
	/** A pontoon filling its cell up to the joists of the floor over it: a moulded float, ribbed, with a rubbing strake. */
	float: () => {
		const h = STOREY - 0.03;
		return {
			paint: [p(box(U * 0.92, h, U * 0.92, 0, h / 2, 0), W), ...[-1, 1].flatMap((s) => [p(box(U * 0.96, h * 0.86, 0.02, 0, h / 2, s * U * 0.3), shade(W, 0.86)), p(box(0.02, h * 0.86, U * 0.96, s * U * 0.3, h / 2, 0), shade(W, 0.86))])],
			fixed: [p(box(U * 0.98, 0.016, U * 0.98, 0, h - 0.03, 0), DARK), p(box(U * 0.98, 0.012, U * 0.98, 0, 0.03, 0), DARK)],
			own: FLOAT,
		};
	},
	/** A cast block of concrete with a lifting eye. */
	ballast: () => {
		const h = STOREY - 0.03;
		return { paint: [p(box(U * 0.9, h, U * 0.9, 0, h / 2, 0), W), p(box(U * 0.96, 0.03, U * 0.96, 0, 0.015, 0), shade(W, 0.8))], fixed: [p(ring(0.016, 0.005, 0, h + 0.008, 0, 8), STEEL)], own: [0.56, 0.57, 0.56] };
	},
	/** A leg of steel tube with a flange at each end and a brace. */
	leg: () => ({ paint: [], fixed: [p(post(0.011, STOREY, 0, STOREY / 2, 0, 8), STEEL), p(post(0.022, 0.01, 0, 0.005, 0, 8), DARK), p(post(0.022, 0.01, 0, STOREY - 0.005, 0, 8), DARK), p(beam([0, STOREY * 0.2, 0], [U * 0.3, STOREY * 0.8, 0], 0.006), STEEL)], own: STEEL }),
	/** Steel plate with a round port of thick glass. */
	hull: () => plate([p(ring(0.036, 0.008, 0, STOREY * 0.55, EDGE + T / 2, 12), BRASS), disc(0.034, STOREY * 0.55, EDGE + T / 2 - 0.001, WINDOW), p(ring(0.036, 0.006, 0, STOREY * 0.55, EDGE - T / 2, 12), BRASS), disc(0.034, STOREY * 0.55, EDGE - T / 2 + 0.001, WINDOW)]),
	/** A wall of glass for looking out of: thick panes in a steel frame. */
	glass: () => ({
		paint: [],
		glass: [p(box(U - 0.02, STOREY - 0.04, 0.006, 0, STOREY / 2, EDGE), [0.62, 0.9, 0.95])],
		fixed: [...[0.012, STOREY - 0.012].map((y) => p(box(U, 0.024, T + 0.006, 0, y, EDGE), STEEL)), ...[-1, 1].map((side) => p(box(0.014, STOREY, T + 0.006, side * (U / 2 - 0.007), STOREY / 2, EDGE), STEEL)), p(box(U - 0.02, 0.006, T, 0, STOREY / 2, EDGE), STEEL)],
		own: STEEL,
	}),
	/** A round pressure door in a steel wall, swung open, with its wheel. */
	lock: () => {
		const [y, z] = [0.09, EDGE + T / 2];
		return plate([
			p(ring(0.062, 0.01, 0, y, z, 14), STEEL),
			disc(0.058, y, EDGE, DARK, 14),
			// The door itself, open against the wall beside its hole.
			p(post(0.058, 0.01, 0, 0, 0, 14).rotateZ(Math.PI / 2).translate(0.066, y, z + 0.06), [0.74, 0.3, 0.2]),
			p(ring(0.022, 0.004, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(0.074, y, z + 0.06), BRASS),
		]);
	},
	/** A panel on a tilted frame, facing +z. */
	solar: () =>
		machine([
			...skid(),
			...[-1, 1].flatMap((s) => [p(box(0.006, 0.05, 0.006, s * U * 0.36, 0.035, U * 0.3), STEEL), p(box(0.006, 0.11, 0.006, s * U * 0.36, 0.065, -U * 0.3), STEEL)]),
			p(new THREE.BoxGeometry(U * 0.88, 0.006, U * 0.94).rotateX(0.5).translate(0, 0.09, 0), [0.1, 0.16, 0.34]),
			...[-0.25, 0, 0.25].map((k) => p(new THREE.BoxGeometry(0.003, 0.007, U * 0.94).rotateX(0.5).translate(k * U * 0.88, 0.0905, 0), TRIM)),
			...[-0.2, 0.2].map((k) => p(new THREE.BoxGeometry(U * 0.88, 0.007, 0.003).translate(0, 0, k * U).rotateX(0.5).translate(0, 0.0905, 0), TRIM)),
		]),
	/** A small turbine on a mast: nacelle, tail and three blades. */
	wind: () =>
		machine([
			...skid(),
			p(post(0.006, STOREY * 0.92, 0, STOREY * 0.46, 0, 6), TRIM),
			p(box(0.016, 0.016, 0.05, 0, STOREY * 0.92, 0), TRIM),
			p(box(0.003, 0.04, 0.03, 0, STOREY * 0.93, -0.035), [0.78, 0.18, 0.14]),
			...[0, 1, 2].map((n) => p(new THREE.BoxGeometry(0.012, 0.085, 0.003).translate(0, 0.0425, 0).rotateZ((n * Math.PI * 2) / 3 + 0.3).translate(0, STOREY * 0.92, 0.028), TRIM)),
			p(wheel(0.01, 0.01, 0, STOREY * 0.92, 0.03, 8), DARK),
		]),
	/** A float on an arm that the waves work up and down against a ram. */
	wave: () =>
		machine(
			[p(beam([0, STOREY * 0.3, 0.02], [0, STOREY * 0.92, -U * 0.4], 0.014), STEEL), p(box(U * 0.3, 0.04, 0.05, 0, STOREY * 0.94, -U * 0.38), STEEL), p(beam([0, STOREY * 0.62, -U * 0.19], [0, STOREY * 0.94, -U * 0.2], 0.008), TRIM), p(box(U * 0.8, 0.012, U * 0.62, 0, STOREY * 0.36, 0.02), DARK)],
			[0.96, 0.78, 0.16],
			[p(box(U * 0.76, STOREY * 0.34, U * 0.58, 0, STOREY * 0.18, 0.02), W)],
		),
	/** A cabinet of cells: louvred doors, a lamp that says it is live. */
	battery: () =>
		machine(
			[...skid(), ...[0.3, 0.42, 0.54].map((k) => p(box(U * 0.6, 0.004, 0.004, 0, STOREY * k, U * 0.3), DARK)), p(box(0.004, STOREY * 0.6, 0.004, 0, STOREY * 0.34, U * 0.3), DARK), p(box(0.01, 0.01, 0.006, U * 0.26, STOREY * 0.62, U * 0.3), [0.3, 0.86, 0.4])],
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
};
/** The post where a run of wall ends or turns, at the cell's +x end of its +z edge. */
export const kitPost = (): Part[] => [p(box(T + 0.008, STOREY, T + 0.008, U / 2 - T / 2, STOREY / 2, EDGE), TRIM)];
/** A part with its paint on, as one lot of pieces: for looking at outside the game. */
export const kitBaked = (id: PartId, paint?: Rgb): Part[] => {
	const made = KIT[id]();
	const tint = paint ?? made.own;
	for (const g of made.paint) {
		const at = g.getAttribute("aTint");
		for (let i = 0; i < at.count; i++) at.setXYZ(i, at.getX(i) * tint[0], at.getY(i) * tint[1], at.getZ(i) * tint[2]);
	}
	return [...made.paint, ...made.fixed, ...(made.glass ?? [])];
};
export { STOREY, U };
