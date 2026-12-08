/**
 * What stands on a deck: every build as a small model at three levels, made of painted primitives and lit like the
 * lab's hexes. One merged geometry per build and level, shared by every deck that has it.
 *
 * Scale: a deck is a hexagon 0.95 from middle to corner, with corners on the z axis and flat edges facing x. A person
 * is 0.14 tall, so a door is about 0.17 and a railing 0.06.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FREEBOARD } from "@/lab/tessellate/layout";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { beam, blob, box, cone, cut, DECK_CHOP, DECK_LEAN, dome, FRAGMENT, gable, glassFragment, hip, keptUnder, LAMP, painted, patch, post, type Rgb, ring, shade, taper, vertex, vertexMany, wheel, WINDOW, type Xyz } from "./shapes";
import { couplingHalf } from "./gear";
import { prop } from "./props";
import { type BuildId, SEA_ROOM } from "./world";

const WALL: Rgb = [0.93, 0.9, 0.82];
const WALL2: Rgb = [0.86, 0.78, 0.66];
const PLASTER: Rgb = [0.9, 0.7, 0.56];
const TRIM: Rgb = [0.97, 0.96, 0.92];
const TILE: Rgb = [0.72, 0.3, 0.2];
const SLATE: Rgb = [0.28, 0.34, 0.44];
const DOOR: Rgb = [0.36, 0.22, 0.13];
const BRICK: Rgb = [0.6, 0.3, 0.22];
const BRICK2: Rgb = [0.7, 0.4, 0.3];
const STEEL: Rgb = [0.42, 0.46, 0.5];
const DARK: Rgb = [0.13, 0.14, 0.16];
const YELLOW: Rgb = [0.93, 0.7, 0.12];
const RED: Rgb = [0.78, 0.18, 0.14];
const WHITE: Rgb = [0.95, 0.95, 0.93];
const LEAF: Rgb = [0.22, 0.48, 0.2];
const LEAF2: Rgb = [0.38, 0.62, 0.26];
const TRUNK: Rgb = [0.36, 0.25, 0.16];
const WOOD: Rgb = [0.66, 0.5, 0.32];
const PLANK: Rgb = [0.6, 0.44, 0.27];
const WATER: Rgb = [0.12, 0.46, 0.6];
const STONE: Rgb = [0.7, 0.7, 0.67];
const PAVING: Rgb = [0.3, 0.31, 0.33];
const ORE: Rgb = [0.82, 0.6, 0.2];
const TEAL: Rgb = [0.14, 0.46, 0.5];
const SHUTTER: Rgb = [0.18, 0.4, 0.42];
const ORANGE: Rgb = [0.88, 0.44, 0.13];
const BLUE: Rgb = [0.2, 0.4, 0.62];
const GLASS: Rgb = [0.55, 0.78, 0.8];
const BUOY: Rgb = [0.95, 0.42, 0.1];
/** What a house can be painted: each picks a roof, walls and shutters from these by its deck, so no two neighbours need match. */
const ROOFS: readonly Rgb[] = [TILE, SLATE, [0.32, 0.46, 0.3], [0.58, 0.2, 0.18], [0.16, 0.44, 0.48], [0.27, 0.27, 0.29], [0.74, 0.54, 0.22], [0.5, 0.34, 0.5]];
const WALLS: readonly Rgb[] = [WALL, [0.95, 0.86, 0.6], [0.68, 0.8, 0.88], [0.96, 0.95, 0.91], [0.93, 0.75, 0.7], [0.75, 0.87, 0.78], PLASTER];
const SHUTTERS: readonly Rgb[] = [SHUTTER, [0.62, 0.2, 0.16], [0.22, 0.3, 0.54], [0.3, 0.44, 0.22], [0.86, 0.62, 0.2], [0.95, 0.95, 0.93]];
/** A house's paints, picked by its deck: [roof, walls, shutters], each an index into the lists above. */
export const paintsOf = (owner: number) => {
	const pick = (salt: number, n: number) => Math.floor((Math.abs(Math.sin(owner * 12.9898 + salt * 78.233)) * 43758.5453) % 1 * n);
	return [pick(1, ROOFS.length), pick(2, WALLS.length), pick(3, SHUTTERS.length)] as const;
};
/** The same geometry with some of its paints swapped for others: every face painted exactly `from` is painted `to`. */
const repaint = (geometry: THREE.BufferGeometry, swaps: readonly (readonly [Rgb, Rgb])[]) => {
	const out = geometry.clone();
	const tint = out.getAttribute("aTint") as THREE.BufferAttribute;
	const near = (a: number, b: number) => Math.abs(a - b) < 1e-4;
	for (let i = 0; i < tint.count; i++) {
		const [r, g, b] = [tint.getX(i), tint.getY(i), tint.getZ(i)];
		const swap = swaps.find(([from]) => near(r, from[0]) && near(g, from[1]) && near(b, from[2]));
		if (swap) tint.setXYZ(i, ...swap[1]);
	}
	return out;
};
const BRASS: Rgb = [0.9, 0.72, 0.25];
const COPPER: Rgb = [0.3, 0.6, 0.52];
const PINK: Rgb = [0.93, 0.5, 0.62];
const LILAC: Rgb = [0.66, 0.5, 0.85];
const HAY: Rgb = [0.9, 0.76, 0.36];
const SOIL: Rgb = [0.3, 0.2, 0.13];
const ROPE: Rgb = [0.8, 0.7, 0.5];
const CARD: Rgb = [0.74, 0.58, 0.38];
const FLOWERS: readonly Rgb[] = [RED, YELLOW, PINK, WHITE, LILAC];
const flowerTint = (n: number) => FLOWERS[n % FLOWERS.length] as Rgb;

type Part = THREE.BufferGeometry;
const p = painted;
const TURN = Math.PI / 2;

/** Turns parts made round the origin, then stands them at a place. */
const at = (parts: Part[], x: number, z: number, turn = 0, y = 0): Part[] => parts.map((g) => g.rotateY(turn).translate(x, y, z));
/** A corner of a deck, clear of whatever fills its middle, and the turn that faces something there at the middle. */
const cornerAt = (n: number, r = 0.74) => {
	const a = Math.PI / 6 + (n * Math.PI) / 3;
	return { x: r * Math.cos(a), z: r * Math.sin(a), turn: Math.atan2(-Math.cos(a), -Math.sin(a)) };
};
/** Parts made facing +z are stood on corner `n`, facing the middle of the deck. */
const onCorner = (n: number, parts: Part[], r = 0.74) => {
	const c = cornerAt(n, r);
	return at(parts, c.x, c.z, c.turn);
};
/** Parts drawn on a wall facing +z are turned onto a face of a block centred at x, z: 0 front, 1 right, 2 back, 3 left. */
const onFace = (side: number, x: number, z: number, parts: Part[], y = 0) => at(parts, x, z, side * TURN, y);

const tree = (x: number, z: number, s = 1): Part[] => [
	p(post(0.028 * s, 0.22 * s, x, 0.11 * s, z, 5), TRUNK),
	p(blob(0.17 * s, x, 0.32 * s, z, [1, 0.9, 1]), LEAF),
	p(blob(0.12 * s, x + 0.07 * s, 0.44 * s, z - 0.04 * s, [1, 1, 1], 5, 3), LEAF2),
	p(blob(0.1 * s, x - 0.09 * s, 0.4 * s, z + 0.06 * s, [1, 1, 1], 5, 3), shade(LEAF, 0.86)),
];
const pine = (x: number, z: number, s = 1): Part[] => [
	p(post(0.022 * s, 0.12 * s, x, 0.06 * s, z, 5), TRUNK),
	p(cone(0.17 * s, 0.22 * s, x, 0.2 * s, z, 7), shade(LEAF, 0.85)),
	p(cone(0.13 * s, 0.2 * s, x, 0.34 * s, z, 7), LEAF),
	p(cone(0.085 * s, 0.18 * s, x, 0.47 * s, z, 7), LEAF2),
];
/** A palm leaning a little, its fronds drooping. */
const palm = (x: number, z: number, s = 1): Part[] => [
	p(beam([x, 0, z], [x + 0.03 * s, 0.2 * s, z], 0.03 * s), TRUNK),
	p(beam([x + 0.03 * s, 0.2 * s, z], [x + 0.08 * s, 0.4 * s, z], 0.024 * s), TRUNK),
	...[0, 1, 2, 3, 4, 5].map((n) => {
		const a = n * 1.047 + 0.3;
		return p(beam([x + 0.08 * s, 0.4 * s, z], [x + (0.08 + 0.2 * Math.cos(a)) * s, (0.34 + 0.03 * (n % 2)) * s, z + 0.2 * Math.sin(a) * s], 0.012 * s, 0.05 * s), n % 2 ? LEAF2 : LEAF);
	}),
];
const bush = (x: number, z: number, s = 1): Part => p(blob(0.08 * s, x, 0.05 * s, z, [1, 0.8, 1]), LEAF2);
/** A row of flowers, each a tuft of leaves with a five-petalled head open on top of it. */
const flowers = (x: number, z: number, count: number, dx: number, dz: number, from = 0, y = 0): Part[] =>
	Array.from({ length: count }, (_, n) => [
		p(blob(0.017, x + dx * n, y + 0.02, z + dz * n, [1, 0.75, 1], 5, 3), n % 2 ? LEAF2 : shade(LEAF2, 0.85)),
		p(new THREE.CylinderGeometry(0.015, 0.006, 0.01, 5).rotateY(n).translate(x + dx * n, y + 0.038, z + dz * n), flowerTint(n + from)),
	]).flat();
const lampPost = (x: number, z: number, h = 0.36): Part[] => [
	p(post(0.02, 0.03, x, 0.015, z, 5), DARK),
	p(post(0.009, h, x, h / 2, z, 4), DARK),
	p(blob(0.03, x, h + 0.012, z), LAMP),
	p(cone(0.045, 0.028, x, h + 0.048, z, 6), DARK),
];
/** A bench facing +z. */
const bench = (tint: Rgb = WOOD): Part[] => [
	p(box(0.17, 0.012, 0.05, 0, 0.045, 0), tint),
	p(box(0.17, 0.04, 0.01, 0, 0.085, -0.026), tint),
	p(box(0.012, 0.1, 0.014, -0.07, 0.05, -0.026), DARK),
	p(box(0.012, 0.1, 0.014, 0.07, 0.05, -0.026), DARK),
	p(box(0.15, 0.03, 0.012, 0, 0.022, 0.016), DARK),
];
/** Posts and rails from one point to another, standing on height `y`. */
const fence = (x1: number, z1: number, x2: number, z2: number, h = 0.07, tint: Rgb = TRIM, gap = 0.085, rails = 2, y = 0): Part[] => {
	const count = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / gap));
	return [
		...Array.from({ length: count + 1 }, (_, n) => p(box(0.012, h, 0.012, x1 + ((x2 - x1) * n) / count, y + h / 2, z1 + ((z2 - z1) * n) / count), tint)),
		...Array.from({ length: rails }, (_, n) => p(beam([x1, y + h * (0.86 - 0.42 * n), z1], [x2, y + h * (0.86 - 0.42 * n), z2], 0.009), tint)),
	];
};
/** A shipping container, its doors at one end. */
const crate = (x: number, y: number, z: number, tint: Rgb, w = 0.3, turn = 0): Part[] =>
	at([p(box(w, 0.13, 0.14, 0, 0, 0), tint), p(box(w + 0.006, 0.11, 0.1, 0, 0, 0), shade(tint, 0.72))], x, z, turn, y);
/** A wooden box of something: fish, fruit, tools. */
const chest = (x: number, y: number, z: number, s = 1, full?: Rgb, turn = 0): Part[] =>
	at([p(box(0.1 * s, 0.05 * s, 0.07 * s, 0, 0.025 * s, 0), WOOD), p(box(0.085 * s, 0.012 * s, 0.055 * s, 0, 0.052 * s, 0), full ?? shade(WOOD, 0.75))], x, z, turn, y);
const barrel = (x: number, z: number, tint: Rgb = WOOD, y = 0, s = 1): Part[] => [p(post(0.034 * s, 0.085 * s, x, y + 0.0425 * s, z, 7), tint), p(post(0.037 * s, 0.012 * s, x, y + 0.06 * s, z, 7), DARK)];
const planter = (x: number, z: number, n = 0, y = 0): Part[] => [p(box(0.07, 0.04, 0.07, x, y + 0.02, z), TILE), p(blob(0.045, x, y + 0.065, z), LEAF2), p(box(0.025, 0.025, 0.025, x + 0.012, y + 0.105, z), flowerTint(n))];
/** A sunshade over a little table. */
const parasol = (x: number, z: number, tint: Rgb, y = 0): Part[] => [
	p(post(0.006, 0.17, x, y + 0.085, z, 4), DARK),
	p(cone(0.11, 0.045, x, y + 0.165, z, 8), tint),
	p(post(0.045, 0.008, x, y + 0.06, z, 8), TRIM),
];
/** Washing drying on a line between two poles. */
const washing = (x1: number, z1: number, x2: number, z2: number, h = 0.17): Part[] => {
	const turn = Math.atan2(-(z2 - z1), x2 - x1);
	return [
		p(box(0.012, h, 0.012, x1, h / 2, z1), WOOD),
		p(box(0.012, h, 0.012, x2, h / 2, z2), WOOD),
		p(beam([x1, h - 0.01, z1], [x2, h - 0.01, z2], 0.005), ROPE),
		...[WHITE, RED, BLUE].map((tint, n) => p(new THREE.BoxGeometry(0.05, 0.05 + 0.012 * n, 0.006).rotateY(turn).translate(x1 + (x2 - x1) * (0.24 + 0.26 * n), h - 0.04 - 0.006 * n, z1 + (z2 - z1) * (0.24 + 0.26 * n)), tint)),
	];
};
/** A flag flying toward +x from a pole. */
const flag = (x: number, z: number, h: number, tint: Rgb, y = 0, w = 0.13): Part[] => [
	p(post(0.007, h, x, y + h / 2, z, 4), TRIM),
	p(box(w, w * 0.6, 0.008, x + w / 2 + 0.006, y + h - w * 0.32, z), tint),
	p(blob(0.014, x, y + h + 0.008, z), BRASS),
];
/** Steps down toward +z from height `rise * count`, `w` wide. */
const stairs = (x: number, z: number, w: number, count: number, rise = 0.025, run = 0.04, tint: Rgb = STONE, y = 0): Part[] =>
	Array.from({ length: count }, (_, n) => p(box(w, rise * (count - n), run, x, y + (rise * (count - n)) / 2, z + run * (n + 0.5)), tint));
/** A striped awning out from a wall facing +z. */
const awning = (x: number, y: number, z: number, w: number, d: number, drop: number, tints: readonly [Rgb, Rgb], stripes = 4): Part[] =>
	Array.from({ length: stripes }, (_, n) =>
		p(new THREE.BoxGeometry(w / stripes, 0.008, Math.hypot(d, drop)).rotateX(Math.atan2(drop, d)).translate(x - w / 2 + (w * (n + 0.5)) / stripes, y - drop / 2, z + d / 2), tints[n % 2] as Rgb),
	);
/** A door in a wall facing +z at `z`: its frame, the leaf, a knob, and a step. */
const doorway = (x: number, z: number, w = 0.09, h = 0.17, tint: Rgb = DOOR, y = 0): Part[] => [
	p(box(w + 0.03, h + 0.015, 0.012, x, y + (h + 0.015) / 2, z + 0.003), TRIM),
	p(box(w, h, 0.012, x, y + h / 2, z + 0.008), tint),
	p(box(0.012, 0.012, 0.01, x + w * 0.3, y + h * 0.48, z + 0.014), BRASS),
	p(box(w + 0.07, 0.016, 0.06, x, y + 0.008, z + 0.03), STONE),
];
/** A window in a wall facing +z at `z`: the pane and its sill, with shutters or a flower box if asked. */
const pane = (x: number, y: number, z: number, w = 0.09, h = 0.1, shutters?: Rgb, flowerBox = false): Part[] => [
	p(box(w, h, 0.012, x, y, z + 0.004), WINDOW),
	p(box(w + 0.03, 0.014, 0.024, x, y - h / 2 - 0.007, z + 0.01), TRIM),
	...(shutters ? [-1, 1].map((side) => p(box(w * 0.4, h, 0.01, x + side * (w * 0.7 + 0.004), y, z + 0.005), shutters)) : []),
	...(flowerBox ? [p(box(w + 0.02, 0.022, 0.03, x, y - h / 2 - 0.025, z + 0.02), WOOD), ...flowers(x - w / 2 + 0.012, z + 0.022, 3, (w - 0.024) / 2, 0, Math.round(x * 20) + 7, y - h / 2 - 0.04)] : []),
];
/** A band of glass along a wall facing +z: lit in patches after dark. */
const strip = (x: number, y: number, z: number, w: number, h = 0.1): Part => p(box(w, h, 0.012, x, y, z + 0.004), WINDOW);
const chimney = (x: number, y: number, z: number, h: number, s = 0.07): Part[] => [
	p(box(s, h, s, x, y + h / 2, z), BRICK),
	p(box(s + 0.024, 0.016, s + 0.024, x, y + h + 0.008, z), STONE),
	p(post(0.018, 0.035, x, y + h + 0.03, z, 6), TILE),
];
/**
 * A pitched roof with eaves over a block `w` long and `d` deep, sitting on height `y`: gable ends in the wall's
 * colour and two slabs of roofing over them. The ridge runs along x unless turned.
 */
const pitched = (w: number, d: number, rise: number, x: number, y: number, z: number, roof: Rgb, wall: Rgb, over = 0.05, turn = 0): Part[] => {
	const half = d / 2;
	const run = half + over;
	const pitch = Math.atan2(rise, half);
	const slab = (side: number) =>
		new THREE.BoxGeometry(w + over * 2, 0.022, run / Math.cos(pitch)).rotateX(side * pitch).translate(0, rise - (rise * run) / d + 0.012, (side * run) / 2);
	return at([p(gable(d, rise, w, 0, 0, 0).rotateY(TURN), wall), p(slab(1), roof), p(slab(-1), roof), p(box(w + over * 2 + 0.012, 0.02, 0.036, 0, rise + 0.014, 0), shade(roof, 0.76))], x, z, turn, y);
};

const house = (level: number): Part[] => {
	if (level === 1) {
		// A cottage in its garden: tiled roof with eaves, a porch, shutters and flower boxes, a picket fence and washing out.
		const [cz, W, D, H] = [-0.06, 0.62, 0.44, 0.32];
		return [
			p(box(W + 0.05, 0.03, D + 0.05, 0, 0.015, cz), STONE),
			p(box(W, H, D, 0, H / 2, cz), WALL),
			...pitched(W, D, 0.2, 0, H, cz, TILE, WALL, 0.06),
			...chimney(0.17, 0.36, cz - 0.08, 0.26),
			...onFace(0, 0, cz, [
				...doorway(0, D / 2),
				...pane(-0.19, 0.18, D / 2, 0.09, 0.1, SHUTTER, true),
				...pane(0.19, 0.18, D / 2, 0.09, 0.1, SHUTTER, true),
				// The porch.
				p(new THREE.BoxGeometry(0.2, 0.014, 0.1).rotateX(0.4).translate(0, 0.235, D / 2 + 0.045), TILE),
				p(box(0.012, 0.2, 0.012, -0.085, 0.1, D / 2 + 0.085), TRIM),
				p(box(0.012, 0.2, 0.012, 0.085, 0.1, D / 2 + 0.085), TRIM),
			]),
			...onFace(2, 0, cz, [...pane(-0.17, 0.18, D / 2), ...pane(0.17, 0.18, D / 2)]),
			...onFace(1, 0, cz, pane(0, 0.18, W / 2, 0.09, 0.1, SHUTTER)),
			...onFace(3, 0, cz, pane(0, 0.18, W / 2, 0.09, 0.1, SHUTTER)),
			// The garden: a path to the gate, a fence, a vegetable patch, flowers.
			...[0.29, 0.38, 0.47].map((z, n) => p(box(0.075, 0.01, 0.06, n % 2 ? 0.012 : -0.012, 0.005, z), STONE)),
			...fence(-0.5, 0.56, -0.08, 0.56),
			...fence(0.08, 0.56, 0.5, 0.56),
			...fence(-0.5, 0.56, -0.5, 0.32),
			...fence(0.5, 0.56, 0.5, 0.32),
			p(box(0.26, 0.012, 0.16, -0.28, 0.006, 0.4), SOIL),
			// Cabbages in two rows, their outer leaves spread round a pale heart, and a pumpkin on its vine.
			...[0, 1, 2, 3, 4, 5].flatMap((n) => {
				const [x, z] = [-0.36 + (n % 3) * 0.08, 0.36 + Math.floor(n / 3) * 0.08];
				return n === 4
					? [p(blob(0.024, x, 0.026, z, [1.1, 0.75, 1], 8, 4), ORANGE), p(post(0.003, 0.012, x, 0.048, z, 4), TRUNK), p(blob(0.016, x + 0.03, 0.016, z, [1, 0.4, 1], 5, 3), LEAF2)]
					: [p(blob(0.026, x, 0.018, z, [1, 0.45, 1], 7, 3), LEAF), p(blob(0.015, x, 0.026, z, [1, 0.9, 1], 6, 4), [0.62, 0.78, 0.42])];
			}),
			p(box(0.3, 0.012, 0.07, 0.3, 0.006, 0.47), SOIL),
			...flowers(0.19, 0.47, 5, 0.055, 0, 1),
			bush(0.42, 0.3, 0.9),
			...tree(-0.5, -0.38, 0.85),
			...washing(0.44, -0.36, 0.6, 0.0),
			...barrel(-0.355, -0.2, BLUE),
			p(box(0.014, 0.24, 0.014, -0.32, 0.2, -0.2), STEEL),
			p(box(0.1, 0.06, 0.05, 0.37, 0.03, -0.16), WOOD),
		];
	}
	if (level === 2) {
		// A townhouse, gable to the street: a balcony over the door, a bay window, a hoist in the gable, and a wing with a roof terrace.
		const [cx, cz, W, D, H] = [-0.14, -0.06, 0.48, 0.46, 0.62];
		const [wx, wz] = [0.3, -0.08];
		return [
			p(box(W + 0.04, 0.03, D + 0.04, cx, 0.015, cz), STONE),
			p(box(W, H, D, cx, H / 2, cz), WALL),
			p(box(W + 0.02, 0.014, D + 0.02, cx, 0.325, cz), STONE),
			...pitched(D, W, 0.25, cx, H, cz, SLATE, WALL, 0.045, TURN),
			...chimney(cx - 0.12, 0.7, cz - 0.12, 0.27),
			...onFace(0, cx, cz, [
				...doorway(-0.13, D / 2, 0.09, 0.18, TEAL),
				// The bay.
				p(box(0.17, 0.2, 0.05, 0.1, 0.13, D / 2 + 0.025), WALL),
				strip(0.1, 0.15, D / 2 + 0.05, 0.13, 0.11),
				p(box(0.19, 0.016, 0.07, 0.1, 0.238, D / 2 + 0.03), SLATE),
				p(box(0.19, 0.016, 0.07, 0.1, 0.035, D / 2 + 0.03), STONE),
				// The balcony, its rail, and the doors onto it.
				p(box(0.44, 0.014, 0.1, 0, 0.332, D / 2 + 0.05), STONE),
				...fence(-0.215, D / 2 + 0.095, 0.215, D / 2 + 0.095, 0.055, DARK, 0.072, 1, 0.339),
				p(box(0.008, 0.008, 0.09, -0.215, 0.386, D / 2 + 0.05), DARK),
				p(box(0.008, 0.008, 0.09, 0.215, 0.386, D / 2 + 0.05), DARK),
				p(box(0.1, 0.18, 0.012, 0, 0.43, D / 2 + 0.002), TRIM),
				strip(0, 0.43, D / 2 + 0.004, 0.08, 0.16),
				...pane(-0.15, 0.46, D / 2, 0.07, 0.11, SHUTTER),
				...pane(0.15, 0.46, D / 2, 0.07, 0.11, SHUTTER),
				// Under the gable, an attic window and the hoist.
				...pane(0, 0.7, D / 2, 0.06, 0.06),
				p(box(0.014, 0.014, 0.1, 0, 0.79, D / 2 + 0.04), DARK),
				p(box(0.004, 0.06, 0.004, 0, 0.76, D / 2 + 0.08), DARK),
			]),
			...onFace(3, cx, cz, [...pane(-0.1, 0.18, W / 2), ...pane(0.1, 0.46, W / 2), ...pane(-0.1, 0.46, W / 2)]),
			...onFace(2, cx, cz, [...pane(-0.12, 0.46, D / 2), ...pane(0.12, 0.46, D / 2), ...pane(-0.12, 0.18, D / 2)]),
			...onFace(1, cx, cz, [strip(0.02, 0.43, W / 2, 0.08, 0.16)]),
			// The wing and its terrace.
			p(box(0.36, 0.32, 0.4, wx, 0.16, wz), PLASTER),
			p(box(0.4, 0.022, 0.44, wx, 0.331, wz), STONE),
			p(box(0.4, 0.05, 0.02, wx, 0.365, wz + 0.21), PLASTER),
			p(box(0.4, 0.05, 0.02, wx, 0.365, wz - 0.21), PLASTER),
			p(box(0.02, 0.05, 0.44, wx + 0.19, 0.365, wz), PLASTER),
			
			...parasol(wx + 0.02, wz - 0.04, RED, 0.342),
			...planter(wx + 0.13, wz + 0.15, 2, 0.342),
			...planter(wx + 0.13, wz - 0.15, 0, 0.342),
			...onFace(0, wx, wz, [strip(0, 0.17, 0.2, 0.2, 0.11), p(box(0.23, 0.014, 0.024, 0, 0.108, 0.21), TRIM), ...awning(0, 0.3, 0.2, 0.26, 0.09, 0.05, [RED, TRIM])]),
			...onFace(1, wx, wz, [...doorway(-0.06, 0.18, 0.08, 0.16, DOOR), ...pane(0.09, 0.18, 0.18, 0.08, 0.09)]),
			...onFace(2, wx, wz, pane(0, 0.18, 0.2, 0.1, 0.09)),
			// The street side.
			...tree(-0.56, 0.36, 0.8),
			...lampPost(0.12, 0.5, 0.3),
			p(box(0.34, 0.06, 0.05, 0.32, 0.03, 0.4), LEAF),
			...flowers(0.22, 0.4, 3, 0.1, 0, 2, 0.03),
			...planter(-0.4, 0.22, 1),
			...at(bench(), -0.02, 0.5, Math.PI),
		];
	}
	// An apartment block on a podium: shops under awnings, balconies up the front, a water tank and a garden on the roof,
	// and a lower wing with a pergola.
	const [cx, cz, W, D] = [-0.17, -0.06, 0.54, 0.5];
	const [wx, wz] = [0.3, -0.08];
	const floors = [0.42, 0.62, 0.82, 1.02, 1.22, 1.42];
	const top = 1.6;
	return [
		p(box(1.08, 0.06, 0.84, 0, 0.03, -0.02), STONE),
		p(box(0.4, 0.03, 0.06, cx, 0.015, 0.43), STONE),
		p(box(W, 1.5, D, cx, 0.81, cz), WALL),
		p(box(W + 0.02, 0.02, D + 0.02, cx, 0.325, cz), STONE),
		p(box(W + 0.05, 0.04, D + 0.05, cx, 1.58, cz), STONE),
		...onFace(0, cx, cz, [
			// Shops and the way in.
			strip(-0.17, 0.17, D / 2, 0.15, 0.14),
			strip(0.17, 0.17, D / 2, 0.15, 0.14),
			strip(0, 0.155, D / 2, 0.09, 0.17),
			p(box(0.14, 0.016, 0.1, 0, 0.262, D / 2 + 0.05), RED),
			...awning(-0.17, 0.3, D / 2, 0.19, 0.08, 0.04, [TEAL, TRIM], 3),
			...awning(0.17, 0.3, D / 2, 0.19, 0.08, 0.04, [ORANGE, TRIM], 3),
			...floors.map((y) => strip(0, y, D / 2, W - 0.06)),
			...[-0.09, 0.09].map((x) => p(box(0.03, 1.2, 0.02, x, 0.94, D / 2 + 0.008), WALL)),
			// Balconies, stepping from side to side up the front.
			...floors.flatMap((y, n) => {
				const x = n % 2 ? 0.18 : -0.18;
				return [p(box(0.16, 0.012, 0.08, x, y - 0.056, D / 2 + 0.04), STONE), p(box(0.16, 0.045, 0.006, x, y - 0.028, D / 2 + 0.078), n % 3 ? GLASS : TEAL)];
			}),
		]),
		...onFace(2, cx, cz, [...floors.map((y) => strip(0, y, D / 2, W - 0.06)), strip(0, 0.18, D / 2, W - 0.2), ...[-0.09, 0.09].map((x) => p(box(0.03, 1.2, 0.02, x, 0.94, D / 2 + 0.008), WALL))]),
		...onFace(3, cx, cz, [...floors.map((y) => strip(0, y, W / 2, D - 0.1)), strip(0, 0.18, W / 2, D - 0.2), p(box(0.03, 1.2, 0.02, 0, 0.94, W / 2 + 0.008), WALL)]),
		...onFace(1, cx, cz, [...floors.slice(3).map((y) => strip(0, y, W / 2, D - 0.1)), p(box(0.03, 0.6, 0.02, 0, 1.24, W / 2 + 0.008), WALL)]),
		// The roof: a patch of garden, the stair head, a water tank on legs, an aerial, a panel.
		p(box(0.22, 0.03, 0.2, cx - 0.12, top + 0.015, cz + 0.11), LEAF),
		p(blob(0.06, cx - 0.16, top + 0.07, cz + 0.12), LEAF2),
		p(box(0.14, 0.13, 0.13, cx - 0.14, top + 0.065, cz - 0.13), WALL2),
		p(box(0.17, 0.014, 0.16, cx - 0.14, top + 0.137, cz - 0.13), SLATE),
		p(box(0.05, 0.1, 0.01, cx - 0.14, top + 0.05, cz - 0.062), DOOR),
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.012, 0.08, 0.012, cx + 0.13 + sx * 0.045, top + 0.04, cz - 0.1 + sz * 0.045), DARK))),
		p(post(0.075, 0.13, cx + 0.13, top + 0.145, cz - 0.1, 8), WOOD),
		p(cone(0.085, 0.06, cx + 0.13, top + 0.24, cz - 0.1, 8), SLATE),
		p(box(0.006, 0.26, 0.006, cx + 0.02, top + 0.13, cz - 0.2), DARK),
		p(box(0.09, 0.006, 0.006, cx + 0.02, top + 0.22, cz - 0.2), DARK),
		p(new THREE.BoxGeometry(0.16, 0.01, 0.1).rotateX(-0.45).translate(cx + 0.14, top + 0.035, cz + 0.13), [0.08, 0.14, 0.34]),
		// The wing.
		p(box(0.36, 0.8, 0.44, wx, 0.46, wz), WALL2),
		p(box(0.4, 0.03, 0.48, wx, 0.875, wz), STONE),
		...onFace(0, wx, wz, [strip(0, 0.42, 0.22, 0.28), strip(0, 0.64, 0.22, 0.28), strip(0, 0.17, 0.22, 0.24, 0.14), ...awning(0, 0.3, 0.22, 0.28, 0.08, 0.04, [RED, TRIM], 3), p(box(0.03, 0.44, 0.02, 0, 0.6, 0.228), WALL2)]),
		...onFace(1, wx, wz, [0.2, 0.42, 0.64].map((y) => strip(0, y, 0.18, 0.32))),
		...onFace(2, wx, wz, [0.42, 0.64].map((y) => strip(0, y, 0.22, 0.28))),
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.014, 0.15, 0.014, wx + sx * 0.12, 0.965, wz - 0.04 + sz * 0.13), WOOD))),
		...[-1, 1].map((sx) => p(box(0.018, 0.014, 0.34, wx + sx * 0.12, 1.045, wz - 0.04), WOOD)),
		...[-0.1, 0, 0.1].map((dz) => p(box(0.3, 0.01, 0.016, wx, 1.056, wz - 0.04 + dz), WOOD)),
		...planter(wx + 0.12, wz + 0.18, 3, 0.89),
		p(box(0.4, 0.05, 0.006, wx, 0.915, wz + 0.237), GLASS),
		p(box(0.006, 0.05, 0.48, wx + 0.197, 0.915, wz), GLASS),
		// The pavement.
		...at(tree(0, 0, 0.65), 0.36, 0.28, 0, 0.06),
		...at(lampPost(0, 0, 0.3), 0.1, 0.33, 0, 0.06),
		...at(bench(TEAL), -0.43, 0.3, 0, 0.06),
	];
};

const grass = (level: number): Part[] => {
	// A park: trees over a lawn, a bench, flower beds and a path of stepping stones.
	const parts = [
		...tree(-0.5, 0.3, 1.05),
		...pine(0.42, -0.36, 1.15),
		...tree(0.08, 0.62, 0.75),
		...at(bench(), -0.14, 0.34, TURN),
		bush(0.6, 0.02),
		...[0, 1, 2, 3, 4].map((n) => p(new THREE.BoxGeometry(0.07, 0.012, 0.06).rotateY(n * 0.7).translate(0.72 - n * 0.15, 0.006, -0.06 - 0.07 * Math.sin(n * 0.9)), STONE)),
		p(post(0.11, 0.014, 0.12, 0.007, -0.56, 6), SOIL),
		...[0, 1, 2, 3, 4, 5].flatMap((n) => flowers(0.12 + 0.07 * Math.cos(n * 1.05), -0.56 + 0.07 * Math.sin(n * 1.05), 1, 0, 0, n, -0.008)),
	];
	if (level >= 2) {
		// A pond with reeds, lilies and a duck, a bridge over it, more trees and a lamp.
		const [px, pz] = [0.34, 0.26];
		parts.push(
			p(post(0.235, 0.016, px, 0.008, pz, 10), STONE),
			p(post(0.21, 0.02, px, 0.011, pz, 10), WATER),
			...[0, 1].flatMap((n) => [p(box(0.006, 0.1 + 0.02 * n, 0.006, px + 0.15 + 0.025 * n, 0.05 + 0.01 * n, pz + 0.1 - 0.03 * n), LEAF), p(box(0.012, 0.03, 0.012, px + 0.15 + 0.025 * n, 0.1 + 0.02 * n, pz + 0.1 - 0.03 * n), TRUNK)]),
			p(post(0.03, 0.004, px - 0.07, 0.024, pz + 0.1, 6), LEAF2),
			p(post(0.022, 0.004, px - 0.02, 0.024, pz + 0.14, 6), LEAF2),
			p(box(0.014, 0.014, 0.014, px - 0.065, 0.032, pz + 0.1), PINK),
			p(blob(0.022, px + 0.06, 0.035, pz - 0.08, [1.3, 0.8, 1]), WHITE),
			p(box(0.018, 0.018, 0.018, px + 0.085, 0.055, pz - 0.08), WHITE),
			p(box(0.012, 0.006, 0.008, px + 0.1, 0.053, pz - 0.08), ORANGE),
			// The bridge, humped.
			...[-1, 0, 1].map((n) => p(new THREE.BoxGeometry(0.18, 0.014, 0.08).rotateZ(-n * 0.28).translate(px + n * 0.165, n ? 0.05 : 0.073, pz), WOOD)),
			...[-1, 1].flatMap((side) => [
				p(beam([px - 0.24, 0.07, pz + side * 0.036], [px, 0.125, pz + side * 0.036], 0.008), WOOD),
				p(beam([px, 0.125, pz + side * 0.036], [px + 0.24, 0.07, pz + side * 0.036], 0.008), WOOD),
				...[-0.24, 0.24].map((dx) => p(box(0.01, 0.07, 0.01, px + dx, 0.035, pz + side * 0.036), WOOD)),
			]),
			...pine(-0.56, -0.3, 0.95),
			...palm(-0.12, -0.6, 1.1),
			bush(-0.5, 0.52, 1.1),
			...lampPost(0.04, 0.1, 0.3),
		);
	}
	if (level >= 3) {
		// A bandstand with a rail and a cupola, flower beds round it, and a swing.
		const [bx, bz] = [-0.2, -0.12];
		const posts = [0, 1, 2, 3, 4, 5].map((n) => [bx + 0.17 * Math.cos(n * 1.047 + 0.52), bz + 0.17 * Math.sin(n * 1.047 + 0.52)] as const);
		parts.push(
			p(post(0.2, 0.045, bx, 0.0225, bz, 6), WALL),
			...posts.map(([x, z]) => p(post(0.011, 0.24, x, 0.165, z, 5), TRIM)),
			...posts.flatMap(([x, z], n) => {
				const next = posts[(n + 1) % 6] ?? posts[0];
				return n === 0 || !next ? [] : [p(beam([x, 0.1, z], [next[0], 0.1, next[1]], 0.01), TRIM)];
			}),
			p(cone(0.25, 0.1, bx, 0.335, bz, 6), TILE),
			p(post(0.05, 0.04, bx, 0.39, bz, 6), TRIM),
			p(cone(0.07, 0.06, bx, 0.44, bz, 6), TILE),
			p(blob(0.016, bx, 0.48, bz), BRASS),
			...[0.2, 1.7, 3.6, 5.2].flatMap((a, n) => flowers(bx + 0.34 * Math.cos(a) - 0.02, bz + 0.34 * Math.sin(a), 2, 0.04, 0.01, n, -0.012)),
			// The swing.
			...[-1, 1].flatMap((side) => [p(beam([-0.32 + side * 0.11, 0, 0.6], [-0.32 + side * 0.11, 0.2, 0.55], 0.01), RED), p(beam([-0.32 + side * 0.11, 0, 0.5], [-0.32 + side * 0.11, 0.2, 0.55], 0.01), RED)]),
			p(box(0.24, 0.012, 0.012, -0.32, 0.2, 0.55), RED),
			...[-0.04, 0.04].map((dx) => p(box(0.004, 0.14, 0.004, -0.32 + dx, 0.13, 0.55), DARK)),
			p(box(0.1, 0.008, 0.035, -0.32, 0.06, 0.55), WOOD),
		);
	}
	return parts;
};

/** A small shed facing +z: plank walls, a pitched roof with eaves, a door and a window. */
const shed = (wall: Rgb, roof: Rgb, w = 0.28, d = 0.2, h = 0.17, door: Rgb = DOOR): Part[] => [
	p(box(w, h, d, 0, h / 2, 0), wall),
	p(box(w + 0.02, 0.02, d + 0.02, 0, 0.01, 0), shade(wall, 0.7)),
	...pitched(w, d, 0.09, 0, h, 0, roof, wall, 0.035),
	p(box(0.075, 0.13, 0.012, -0.06, 0.065, d / 2 + 0.004), door),
	p(box(0.07, 0.06, 0.012, 0.07, 0.1, d / 2 + 0.004), WINDOW),
];
/** A rowing boat, bow toward +x, sitting on height `y`. */
const rowboat = (tint: Rgb): Part[] => [
	p(box(0.2, 0.045, 0.1, -0.03, 0.025, 0), tint),
	p(new THREE.CylinderGeometry(0.058, 0.058, 0.045, 3).rotateY(-TURN).scale(1.5, 1, 1).translate(0.1, 0.025, 0), tint),
	p(box(0.19, 0.012, 0.075, -0.03, 0.046, 0), shade(tint, 0.55)),
	p(box(0.02, 0.01, 0.1, -0.06, 0.05, 0), WOOD),
	p(box(0.02, 0.01, 0.1, 0.03, 0.05, 0), WOOD),
	p(beam([-0.02, 0.055, 0.05], [0.04, 0.03, 0.15], 0.008), WOOD),
	p(beam([-0.02, 0.055, -0.05], [0.04, 0.03, -0.15], 0.008), WOOD),
];

/** A ring lying flat on the water or the deck, at height `y`. */
const hoop = (r: number, tube: number, y: number, around = 16): Part[] => [new THREE.TorusGeometry(r, tube, 4, around).rotateX(TURN).translate(0, y, 0)];
const NET: Rgb = [0.16, 0.22, 0.22];
const fish = (level: number): Part[] => {
	// The pool on the deck holds a sea pen as fish farms build them: a collar of two plastic pipes floating on the water,
	// stanchions round it holding a handrail that the net hangs from, and a bird net drawn up over a pole in the middle
	// so gulls cannot dive in. A gangway runs out to the collar from the net shed; the workboat lies alongside.
	const R = 0.42;
	const posts = 12;
	/** A feed silo on corner 3, `dx` along the deck's edge: a coned hopper on four legs, and the blower it feeds. */
	const silo = (dx: number): Part[] =>
		onCorner(3, [
			...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.012, 0.1, 0.012, dx + sx * 0.05, 0.05, sz * 0.05), STEEL))),
			p(post(0.072, 0.12, dx, 0.18, 0, 10), WHITE),
			p(cone(0.072, 0.06, 0, 0, 0, 10).rotateX(Math.PI).translate(dx, 0.09, 0), WHITE),
			p(cone(0.077, 0.035, dx, 0.2575, 0, 10), STEEL),
			p(box(0.004, 0.12, 0.004, dx + 0.074, 0.18, 0), DARK),
			...(dx ? [] : [p(box(0.08, 0.06, 0.06, 0, 0.03, 0.1), BLUE), p(beam([0, 0.06, 0], [0, 0.05, 0.08], 0.016), STEEL)]),
		]);
	const parts: Part[] = [
		// The collar: two pipes, the brackets that tie them, the stanchions and the handrail.
		...hoop(R, 0.016, 0.016).map((g) => p(g, DARK)),
		...hoop(R + 0.045, 0.016, 0.016).map((g) => p(g, DARK)),
		...hoop(R + 0.01, 0.007, 0.095).map((g) => p(g, DARK)),
		...Array.from({ length: posts }, (_, n) => {
			const a = (n / posts) * Math.PI * 2 + 0.13;
			const [c, sn] = [Math.cos(a), Math.sin(a)];
			return [p(beam([c * (R - 0.012), 0.03, sn * (R - 0.012)], [c * (R + 0.058), 0.03, sn * (R + 0.058)], 0.016, 0.02), STEEL), p(post(0.006, 0.07, c * (R + 0.01), 0.06, sn * (R + 0.01), 4), STEEL)];
		}).flat(),
		// The net walls above the water, drawn as its top rope and the mesh's darker band inside the handrail.
		p(new THREE.CylinderGeometry(R - 0.006, R - 0.006, 0.05, 16, 1, true).translate(0, 0.06, 0), NET),
		// The bird net: a pole on a float in the middle, lines from its top out to the handrail.
		p(post(0.03, 0.03, 0, 0.015, 0, 8), BUOY),
		p(post(0.007, 0.3, 0, 0.17, 0, 5), STEEL),
		p(blob(0.012, 0, 0.325, 0), BUOY),
		...Array.from({ length: posts }, (_, n) => {
			const a = (n / posts) * Math.PI * 2 + 0.13;
			return p(beam([0, 0.31, 0], [Math.cos(a) * (R + 0.01), 0.1, Math.sin(a) * (R + 0.01)], 0.003), NET);
		}),
		...onCorner(4, [
			...shed(BLUE, WOOD),
			p(ring(0.03, 0.01, 0.07, 0.1, -0.106, 8), RED),
			p(beam([-0.13, 0, 0.115], [-0.11, 0.2, 0.105], 0.008), WOOD),
			p(box(0.012, 0.04, 0.03, -0.108, 0.21, 0.105), WOOD),
			// The gangway out to the collar, with its rails.
			p(box(0.07, 0.014, 0.2, 0, 0.03, 0.2), PLANK),
			...[-1, 1].map((side) => p(box(0.006, 0.006, 0.2, side * 0.035, 0.09, 0.2), STEEL)),
			...[-1, 1].flatMap((side) => [0.11, 0.29].map((z) => p(box(0.006, 0.06, 0.006, side * 0.035, 0.06, z), STEEL))),
			...chest(0.11, 0, 0.14, 0.9, BUOY, 0.3),
		]),
		// The workboat alongside, its bow line made fast to the collar.
		...at(rowboat(WOOD), 0.27, 0.5, -0.5, 0.012),
		p(beam([0.38, 0.05, 0.46], [0.42, 0.04, 0.26], 0.005), ROPE),
		...onCorner(0, [p(post(0.022, 0.05, 0, 0.025, 0, 6), DARK), p(post(0.03, 0.012, 0, 0.05, 0, 6), DARK)]),
	];
	if (level >= 2) {
		parts.push(
			// A rack of fish drying, a market stall under an awning, and a davit to lift the catch.
			...onCorner(1, [
				p(box(0.012, 0.28, 0.012, -0.13, 0.14, 0), WOOD),
				p(box(0.012, 0.28, 0.012, 0.13, 0.14, 0), WOOD),
				p(box(0.3, 0.012, 0.012, 0, 0.275, 0), WOOD),
				p(box(0.3, 0.012, 0.012, 0, 0.17, 0), WOOD),
				...[-0.09, -0.03, 0.03, 0.09].map((x, n) => p(box(0.024, 0.075, 0.01, x, 0.23 - (n % 2) * 0.006, 0), n % 2 ? ORANGE : [0.78, 0.8, 0.84])),
				...[-0.06, 0.06].map((x) => p(box(0.024, 0.07, 0.01, x, 0.128, 0), ORANGE)),
			]),
			...onCorner(0, [
				p(box(0.24, 0.07, 0.1, 0, 0.035, -0.02), WOOD),
				p(box(0.22, 0.012, 0.08, 0, 0.076, -0.02), [0.8, 0.86, 0.9]),
				...[-0.07, 0, 0.07].map((x, n) => p(box(0.05, 0.014, 0.02, x, 0.088, -0.02), n % 2 ? [0.78, 0.8, 0.84] : ORANGE)),
				...[-0.115, 0.115].map((x) => p(box(0.01, 0.22, 0.01, x, 0.11, -0.07), TRIM)),
				...awning(0, 0.24, -0.075, 0.27, 0.15, 0.05, [TEAL, TRIM]),
			]),
			...onCorner(5, [
				p(post(0.014, 0.3, 0, 0.15, -0.03, 5), STEEL),
				p(beam([0, 0.3, -0.03], [0, 0.34, 0.16], 0.014), STEEL),
				p(beam([0, 0.2, -0.03], [0, 0.325, 0.09], 0.008), STEEL),
				p(box(0.004, 0.2, 0.004, 0, 0.24, 0.16), DARK),
				...chest(0, 0.1, 0.16, 0.7, ORANGE),
				// Two insulated fish tubs, lidded, stacked by the davit.
				...at(
					[0, 0.064].flatMap((y) => [
						p(box(0.11, 0.054, 0.08, 0, y + 0.03, 0), [0.22, 0.46, 0.64]),
						p(box(0.118, 0.008, 0.088, 0, y + 0.06, 0), [0.88, 0.9, 0.9]),
						...[-1, 1].map((k) => p(box(0.04, 0.012, 0.004, 0, y + 0.04, k * 0.041), DARK)),
					]),
					0.1,
					-0.02,
					0.4,
				),
			]),
			// The feeder: a silo of pellets on legs, the blower under it, and the floating hose out over the collar to a
			// spreader at the foot of the pole that throws the feed across the pen.
			...silo(0),
			...(() => {
				const [a, b, c] = [cornerAt(3, 0.62), cornerAt(3, R + 0.06), cornerAt(3, 0.05)];
				return [p(beam([a.x, 0.03, a.z], [b.x, 0.045, b.z], 0.014), DARK), p(beam([b.x, 0.045, b.z], [c.x, 0.03, c.z], 0.014), DARK), p(cone(0.028, 0.03, 0, 0.045, 0, 6), STEEL)];
			})(),
		);
	}
	if (level >= 3) {
		parts.push(
			// A smokehouse with its stack, a second silo, bunting and a lamp.
			...onCorner(2, [...shed(WALL2, SLATE, 0.28, 0.2, 0.2, DARK), p(post(0.026, 0.2, 0.08, 0.33, -0.03, 6), BRICK), p(post(0.034, 0.02, 0.08, 0.435, -0.03, 6), DARK), p(box(0.1, 0.05, 0.05, -0.19, 0.025, 0.02), TRUNK), p(box(0.1, 0.04, 0.05, -0.19, 0.07, 0.02), WOOD)]),
			...silo(0.17),
			...lampPost(cornerAt(1, 0.78).x + 0.2, cornerAt(1, 0.78).z - 0.12, 0.34),
			...(() => {
				const [a, b] = [cornerAt(4), cornerAt(5)];
				return [0, 1, 2, 3].map((n) => p(box(0.03, 0.035, 0.006, a.x + ((b.x - a.x) * (n + 0.5)) / 4, 0.3 - 0.03 * Math.sin((n + 0.5) * 0.78), a.z + ((b.z - a.z) * (n + 0.5)) / 4), flowerTint(n)));
			})(),
			p(beam([cornerAt(4).x, 0.28, cornerAt(4).z], [cornerAt(5).x, 0.33, cornerAt(5).z], 0.004), ROPE),
		);
	}
	return parts;
};

/**
 * The farm's raised beds, [x0, x1, z0, z1] on its deck: four long beds, two each side of a middle aisle the harvest
 * trolley runs along. The deck shader paints the soil in them and the crop growing there (hex.frag), so the two agree.
 */
export const FARM_BEDS: readonly (readonly [number, number, number, number])[] = [
	[-0.46, 0.46, -0.335, -0.235],
	[-0.46, 0.46, -0.165, -0.065],
	[-0.46, 0.46, 0.065, 0.165],
	[-0.46, 0.46, 0.235, 0.335],
];
const SLEEPER: Rgb = [0.5, 0.37, 0.24];
const POLY: Rgb = [0.88, 0.92, 0.9];
const TANK: Rgb = [0.2, 0.36, 0.27];
const PANEL: Rgb = [0.1, 0.14, 0.3];
/** An open crate of produce, `tint` the crate and `full` what is in it. */
const harvestCrate = (x: number, y: number, z: number, tint: Rgb, full: Rgb, turn = 0): Part[] =>
	at([p(box(0.06, 0.03, 0.04, 0, 0.015, 0), tint), p(box(0.052, 0.006, 0.032, 0, 0.031, 0), shade(tint, 0.7)), ...[-0.014, 0.014].map((dx) => p(blob(0.012, dx, 0.034, 0, [1, 0.7, 1]), full))], x, z, turn, y);
/**
 * A farm on a deck at sea, grown as floating and rooftop farms grow food: raised beds of bought-in soil in timber
 * sleepers, fed by a drip line from a rain tank that the shed's roof fills, a three-bay compost bin making the next
 * year's soil, and a potting bench. It grows a polytunnel with roll-up sides, fruit trees in big planters and a harvest
 * trolley; at the top, vertical hydroponic towers, beehives, and panels on the shed running the pump.
 */
const farm = (level: number): Part[] => {
	const parts: Part[] = [];
	// The beds: sleeper walls round each, posts at the corners. The soil and the crop in them are the deck's (FARM_BEDS).
	for (const [x0, x1, z0, z1] of FARM_BEDS) {
		const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
		parts.push(
			...[z0 - 0.006, z1 + 0.006].map((z) => p(box(w + 0.024, 0.03, 0.012, cx, 0.015, z), SLEEPER)),
			...[x0 - 0.006, x1 + 0.006].map((x) => p(box(0.012, 0.03, d, x, 0.015, cz), SLEEPER)),
			...[z0 - 0.006, z1 + 0.006].map((z) => p(box(w + 0.024, 0.004, 0.014, cx, 0.032, z), shade(SLEEPER, 1.2))),
			...[x0, x1].flatMap((x) => [z0, z1].map((z) => p(box(0.016, 0.036, 0.016, x + Math.sign(x) * 0.006, 0.018, z + Math.sign(z - cz) * 0.006), shade(SLEEPER, 0.8)))),
			// The drip line's tail from the header into the bed.
			p(beam([-0.49, 0.01, cz], [x0 + 0.02, 0.034, cz], 0.005), DARK),
		);
	}
	// The rain tank, filled from the shed's gutter, its pump, and the pipe to the drip header along the beds' west end.
	const [tx, tz] = [-0.24, -0.5];
	parts.push(
		p(post(0.085, 0.012, tx, 0.006, tz, 12), STONE),
		p(post(0.075, 0.12, tx, 0.072, tz, 12), TANK),
		...[0.05, 0.1].map((y) => p(post(0.077, 0.008, tx, y, tz, 12), shade(TANK, 0.8))),
		p(taper(0.03, 0.075, 0.018, tx, 0.141, tz, 12), TANK),
		p(post(0.022, 0.008, tx, 0.154, tz, 8), shade(TANK, 0.75)),
		p(box(0.016, 0.01, 0.01, tx + 0.04, 0.02, tz + 0.068), STEEL),
		p(box(0.04, 0.03, 0.026, tx, 0.015, tz + 0.1), BLUE),
		p(post(0.012, 0.034, tx - 0.026, 0.017, tz + 0.1, 8), DARK),
		p(beam([tx, 0.01, tz + 0.07], [tx, 0.01, tz + 0.088], 0.006), DARK),
		p(beam([tx, 0.008, tz + 0.113], [tx, 0.008, -0.4], 0.006), DARK),
		p(beam([tx, 0.008, -0.4], [-0.49, 0.008, -0.4], 0.006), DARK),
		p(beam([-0.49, 0.008, -0.4], [-0.49, 0.008, 0.29], 0.006), DARK),
	);
	// The shed: a lean-to of boards, its roof falling to a gutter over the tank; a door and a window to the beds.
	const [sx, sz, sw, sd, low, high] = [0.0, -0.5, 0.22, 0.15, 0.15, 0.2];
	const pitch = Math.atan2(high - low, sw);
	const SHED: Rgb = [0.46, 0.58, 0.5];
	parts.push(
		p(cut([[-sw / 2, 0], [sw / 2, 0], [sw / 2, high], [-sw / 2, low]], sd).translate(sx, 0, sz), SHED),
		...[-1, 1].flatMap((kx) => [-1, 1].map((kz) => p(box(0.012, kx > 0 ? high : low, 0.012, sx + (kx * sw) / 2, (kx > 0 ? high : low) / 2, sz + (kz * sd) / 2), TRIM))),
		p(new THREE.BoxGeometry(sw + 0.05, 0.008, sd + 0.04).rotateZ(pitch).translate(sx, (low + high) / 2 + 0.008, sz), STEEL),
		...Array.from({ length: 7 }, (_, n) => p(new THREE.BoxGeometry(sw + 0.05, 0.006, 0.006).rotateZ(pitch).translate(sx, (low + high) / 2 + 0.014, sz - sd / 2 - 0.01 + ((n + 0.5) * (sd + 0.02)) / 7), shade(STEEL, 1.15))),
		p(box(0.07, 0.13, 0.008, sx + 0.04, 0.065, sz + sd / 2 + 0.004), DOOR),
		p(box(0.008, 0.008, 0.01, sx + 0.015, 0.068, sz + sd / 2 + 0.01), BRASS),
		p(box(0.05, 0.04, 0.008, sx - 0.055, 0.1, sz + sd / 2 + 0.004), WINDOW),
		p(box(0.058, 0.006, 0.012, sx - 0.055, 0.078, sz + sd / 2 + 0.006), TRIM),
		// The gutter along the low eave, and the downpipe from it into the tank's lid.
		p(box(0.018, 0.014, sd + 0.04, sx - sw / 2 - 0.03, low - 0.008, sz), STEEL),
		p(beam([sx - sw / 2 - 0.03, low - 0.012, tz], [tx + 0.04, 0.15, tz], 0.01), STEEL),
	);
	// The compost bin, three slatted bays facing the beds: fresh greens, then brown, then soil ready to go on.
	parts.push(
		...onCorner(
			3,
			[
				...[-0.1, -0.034, 0.034, 0.1].map((x) => p(box(0.01, 0.06, 0.07, x, 0.03, 0), SLEEPER)),
				...[0.012, 0.03, 0.048].map((y) => p(box(0.21, 0.012, 0.01, 0, y, -0.035), SLEEPER)),
				...[0.01, 0.024].map((y) => p(box(0.21, 0.01, 0.008, 0, y, 0.035), shade(SLEEPER, 0.85))),
				...[
					[-0.067, [0.36, 0.42, 0.18]],
					[0, [0.36, 0.26, 0.14]],
					[0.067, SOIL],
				].map(([x, tint]) => p(blob(0.034, x as number, 0.022, 0, [1, 0.8, 1]), tint as Rgb)),
				// A fork left in the brown heap.
				p(beam([0.006, 0.03, 0.006], [0.02, 0.1, 0.02], 0.005), WOOD),
				p(box(0.024, 0.005, 0.005, 0.02, 0.1, 0.02), WOOD),
				p(box(0.016, 0.018, 0.004, 0.004, 0.026, 0.004), STEEL),
			],
			0.68,
		),
	);
	// The potting bench: seed trays and pots on it, a sack of compost under it.
	parts.push(
		...onCorner(
			2,
			[
				p(box(0.18, 0.008, 0.07, 0, 0.075, 0), PLANK),
				p(box(0.18, 0.006, 0.06, 0, 0.025, 0), shade(PLANK, 0.85)),
				...[-1, 1].flatMap((kx) => [-1, 1].map((kz) => p(box(0.01, 0.075, 0.01, kx * 0.082, 0.0375, kz * 0.028), shade(PLANK, 0.8)))),
				p(box(0.18, 0.04, 0.008, 0, 0.098, -0.031), PLANK),
				...[-0.05, 0.01].flatMap((x) => [p(box(0.055, 0.008, 0.04, x, 0.083, 0.004), DARK), p(box(0.05, 0.006, 0.035, x, 0.089, 0.004), LEAF2)]),
				...[0.05, 0.068].map((x, n) => p(taper(0.01, 0.007, 0.014, x, 0.086, n ? 0.012 : -0.008, 6), TILE)),
				p(blob(0.011, 0.05, 0.1, -0.008), LEAF),
				p(box(0.05, 0.03, 0.03, 0.02, 0.043, 0), [0.32, 0.3, 0.26]),
			],
			0.68,
		),
	);
	// A barrow and the day's crates at the aisle's east end.
	parts.push(
		...at(
			[
				p(taper(0.03, 0.02, 0.025, 0, 0.045, 0, 4).rotateY(Math.PI / 4).scale(1.3, 1, 1), [0.2, 0.44, 0.32]),
				p(wheel(0.014, 0.008, 0.045, 0.014, 0, 8), DARK),
				...[-1, 1].flatMap((k) => [p(beam([0.04, 0.03, k * 0.008], [-0.07, 0.05, k * 0.022], 0.006), WOOD), p(box(0.006, 0.03, 0.006, -0.025, 0.015, k * 0.018), WOOD)]),
				p(blob(0.022, 0, 0.06, 0, [1.2, 0.6, 1]), SOIL),
			],
			0.56,
			-0.03,
			0.4,
		),
		...harvestCrate(0.58, 0, 0.07, [0.2, 0.4, 0.62], RED, 0.2),
		...harvestCrate(0.58, 0.032, 0.07, [0.2, 0.4, 0.62], LEAF2, 0.2),
		...harvestCrate(0.53, 0, 0.1, [0.88, 0.62, 0.18], ORANGE, -0.3),
	);
	if (level >= 2) {
		// A polytunnel over beds of its own, its hoops showing through the film and its sides rolled up for air; a door
		// at the east end. The trolley that runs the aisle is the farm's mover (see `trolleyParts`).
		const [px, pz, len, r, k] = [0, 0.53, 0.58, 0.12, 0.17 / 0.12];
		const lift = 0.32;
		const tunnel = (g: THREE.BufferGeometry) => g.scale(1, k, 1).translate(px, 0, pz);
		parts.push(
			p(tunnel(new THREE.CylinderGeometry(r, r, len, 14, 1, true, lift, Math.PI - 2 * lift).rotateZ(TURN)), POLY),
			p(tunnel(new THREE.CylinderGeometry(r - 0.002, r - 0.002, len, 14, 1, true, lift, Math.PI - 2 * lift).rotateZ(TURN).rotateY(Math.PI)), shade(POLY, 0.8)),
			...[-1, 1].map((side) => p(tunnel(new THREE.CylinderGeometry(0.008, 0.008, len, 6).rotateZ(TURN).translate(0, r * Math.sin(lift), side * r * Math.cos(lift))), shade(POLY, 0.9))),
			...Array.from({ length: 8 }, (_, n) => p(tunnel(new THREE.TorusGeometry(r + 0.002, 0.003, 4, 14, Math.PI).rotateY(TURN).translate(-len / 2 + (n * len) / 7, 0, 0)), [0.62, 0.66, 0.68])),
			...[-1, 1].map((side) => p(box(len, 0.016, 0.01, px, 0.008, pz + side * r), SLEEPER)),
			// The closed west end, and the east end with its door frame.
			...[-1, 1].map((end) => p(new THREE.CircleGeometry(r, 14, 0, Math.PI).rotateY((end * Math.PI) / 2).scale(1, k, 1).translate(px + (end * len) / 2, 0, pz), shade(POLY, end > 0 ? 0.95 : 0.9))),
			p(box(0.004, 0.13, 0.07, px + len / 2 + 0.003, 0.065, pz), [0.16, 0.2, 0.16]),
			...[-1, 1].map((side) => p(box(0.01, 0.14, 0.01, px + len / 2 + 0.006, 0.07, pz + side * 0.038), WOOD)),
			p(box(0.01, 0.01, 0.086, px + len / 2 + 0.006, 0.14, pz), WOOD),
			// Inside: two beds of tomatoes on their canes.
			...[-1, 1].flatMap((side) => [
				p(box(len - 0.08, 0.026, 0.06, px, 0.013, pz + side * 0.05), SLEEPER),
				p(box(len - 0.09, 0.008, 0.05, px, 0.028, pz + side * 0.05), SOIL),
				...Array.from({ length: 6 }, (_, n) => {
					const x = px - len / 2 + 0.08 + n * 0.085;
					return [p(box(0.004, 0.11, 0.004, x, 0.085, pz + side * 0.05), WOOD), p(blob(0.022, x, 0.07, pz + side * 0.05, [0.9, 1.6, 0.9], 5, 3), n % 2 ? LEAF : LEAF2), p(blob(0.008, x + 0.012, 0.06, pz + side * 0.05 + 0.01), RED)];
				}).flat(),
			]),
		);
		// Fruit trees in big timber planters: a fig and a lemon.
		const fruitTree = (fruit: Rgb): Part[] => [
			p(box(0.12, 0.06, 0.12, 0, 0.03, 0), SLEEPER),
			p(box(0.13, 0.008, 0.13, 0, 0.062, 0), shade(SLEEPER, 1.2)),
			p(box(0.104, 0.004, 0.104, 0, 0.064, 0), SOIL),
			p(beam([0, 0.06, 0], [0.006, 0.17, 0.004], 0.014), TRUNK),
			p(blob(0.07, 0, 0.2, 0, [1, 0.8, 1]), LEAF),
			p(blob(0.05, 0.04, 0.23, -0.02, [1, 0.8, 1], 5, 3), LEAF2),
			p(blob(0.045, -0.04, 0.215, 0.03, [1, 0.8, 1], 5, 3), shade(LEAF, 0.9)),
			...[
				[0.05, 0.18, 0.03],
				[-0.03, 0.17, -0.05],
				[0.02, 0.2, 0.065],
				[-0.06, 0.2, 0.0],
			].map(([x, y, z]) => p(blob(0.011, x as number, y as number, z as number), fruit)),
		];
		parts.push(...onCorner(0, fruitTree([0.42, 0.24, 0.4]), 0.66), ...onCorner(5, fruitTree(YELLOW), 0.66));
	}
	if (level >= 3) {
		// Vertical hydroponic towers on their reservoir: greens growing out of pockets all the way up.
		const [hx, hz] = [0.27, -0.48];
		parts.push(p(box(0.19, 0.024, 0.11, hx, 0.012, hz), WHITE), p(box(0.17, 0.004, 0.09, hx, 0.026, hz), [0.18, 0.34, 0.4]));
		for (const [dx, dz] of [-0.06, 0, 0.06].flatMap((dx) => [-0.026, 0.026].map((dz) => [dx, dz] as const))) {
			const [x, z] = [hx + dx, hz + dz];
			parts.push(p(post(0.011, 0.13, x, 0.09, z, 8), WHITE), p(post(0.013, 0.008, x, 0.158, z, 8), STEEL));
			for (let n = 0; n < 3; n++) {
				for (let m = 0; m < 3; m++) {
					const a = (m * 2 * Math.PI) / 3 + n * 1.05 + dx * 9;
					parts.push(p(blob(0.012, x + 0.014 * Math.cos(a), 0.05 + n * 0.04, z + 0.014 * Math.sin(a), [1, 0.8, 1], 5, 3), (n + m) % 2 ? LEAF2 : [0.5, 0.7, 0.3]));
				}
			}
		}
		// Two hives at the aisle's west end, on their stand.
		parts.push(
			...at(
				[
					...[-1, 1].map((k) => p(box(0.16, 0.008, 0.008, 0, 0.022, k * 0.02), WOOD)),
					...[-0.07, 0.07].flatMap((x) => [-1, 1].map((k) => p(box(0.008, 0.022, 0.008, x, 0.011, k * 0.02), WOOD))),
					...[-0.04, 0.04].flatMap((x, n) => [
						p(box(0.05, 0.03, 0.045, x, 0.041, 0), n ? YELLOW : WHITE),
						p(box(0.05, 0.025, 0.045, x, 0.069, 0), n ? WHITE : [0.6, 0.78, 0.7]),
						p(box(0.058, 0.01, 0.053, x, 0.086, 0), STEEL),
						p(box(0.03, 0.004, 0.004, x, 0.03, 0.024), DARK),
					]),
				],
				-0.58,
				0,
				TURN,
			),
		);
		// Solar panels on the shed roof, running the pump.
		parts.push(...[-0.05, 0.05].map((x) => p(new THREE.BoxGeometry(0.085, 0.008, 0.12).rotateZ(pitch).translate(sx + x, (low + high) / 2 + 0.018 + x * Math.tan(pitch), sz), PANEL)));
	}
	return parts;
};

/**
 * A crown sheave on a derrick's water table at height `top`: the grooved wheel standing on its axle between two
 * bearing blocks, its hub and spokes, the fast line coming up from the mine's winch drum (on corner 3) into the groove
 * and over the top, and the line leaving its far side straight down the derrick's middle to the travelling block.
 * An obstruction light stands at the table's corner.
 */
const sheave = (top: number): Part[] => {
	const r = 0.075;
	const yc = top + r + 0.014;
	const drum = cornerAt(3, 0.55);
	const [far, drumY] = [Math.hypot(drum.x, drum.z), 0.095];
	// Drawn in the wheel's own plane, u out toward the drum: the hub at u = r, so the line down leaves at u = 0.
	const [du, dv] = [far - r, drumY - yc];
	// The rope lies proud of the flanges, so it shows over the top.
	const rope = r + 0.005;
	const meet = Math.atan2(dv, du) + Math.acos(rope / Math.hypot(du, dv));
	const on = (t: number, at = rope): [number, number, number] => [r + at * Math.cos(t), yc + at * Math.sin(t), 0];
	const WRAP = 9;
	const RED_LIGHT: Rgb = [1.7, 0.22, 0.14];
	const local: Part[] = [
		// The two flanges of the rim and the tread between them, the spokes, the hub and the axle through it.
		...[-1, 1].map((s) => p(ring(r, 0.006, r, yc, s * 0.011, 18), YELLOW)),
		p(ring(r - 0.009, 0.006, r, yc, 0, 18), shade(YELLOW, 0.75)),
		...Array.from({ length: 6 }, (_, n) => p(beam(on(0, 0.012), on((n * Math.PI) / 3 + 0.3, r - 0.012), 0.008, 0.01), YELLOW)),
		p(wheel(0.02, 0.034, r, yc, 0, 8), DARK),
		p(wheel(0.007, 0.12, r, yc, 0, 6), STEEL),
		// The bearing blocks, capped, on their pedestals bolted to the table.
		...[-1, 1].flatMap((s) => [
			p(box(0.026, yc - top - 0.01, 0.014, r, top + (yc - top - 0.01) / 2, s * 0.05), DARK),
			p(box(0.04, 0.026, 0.022, r, yc, s * 0.05), STEEL),
			p(box(0.044, 0.006, 0.026, r, yc + 0.016, s * 0.05), DARK),
			p(box(0.05, 0.006, 0.03, r, top + 0.003, s * 0.05), DARK),
		]),
		// The rope in the groove, from where the fast line meets it, over the top, to where the line down leaves.
		...Array.from({ length: WRAP }, (_, n) => p(beam(on(meet + ((Math.PI - meet) * n) / WRAP), on(meet + ((Math.PI - meet) * (n + 1)) / WRAP), 0.009, 0.008), DARK)),
		p(beam(on(meet), [far, drumY, 0], 0.006), DARK),
		p(beam([r - rope, yc, 0], [r - rope, 0.63, 0], 0.006), DARK),
		// The obstruction light.
		p(post(0.004, 0.05, -0.085, top + 0.025, 0.085, 4), DARK),
		p(blob(0.012, -0.085, top + 0.056, 0.085), RED_LIGHT),
	];
	return at(local, 0, 0, -Math.atan2(drum.z, drum.x));
};

const mine = (level: number): Part[] => {
	// Ore brought up from the seabed as nodule miners do it: a lattice derrick holds a riser pipe that runs down through a
	// moonpool in the deck to a collector on the bottom. The slurry comes up the riser, round a gooseneck to a dewatering
	// screen that drains the sea water back, and a belt conveyor carries the ore to the heap. A winch house works the
	// travelling block the riser hangs from; more plant comes as it grows.
	const h = [0.95, 1.35, 1.75][level - 1] ?? 0.95;
	const [foot, head] = [0.25, 0.05];
	const tiers = level + 2;
	const half = (t: number) => foot + (head - foot) * t;
	const heap = (s = 1): Part[] => [p(cone(0.18 * s, 0.15 * s, 0, 0.075 * s, 0, 8), ORE), p(cone(0.1 * s, 0.09 * s, 0.07 * s, 0.045 * s, 0.08 * s, 6), shade(ORE, 0.8)), p(blob(0.03, -0.14 * s, 0.015, 0.1 * s), STONE)];
	const parts = [
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(beam([sx * foot, 0, sz * foot], [sx * head, h, sz * head], 0.024), STEEL))),
		...Array.from({ length: tiers }, (_, n) => {
			const [lo, hi] = [n / tiers, (n + 1) / tiers];
			const flip = n % 2 ? 1 : -1;
			return [
				p(box(half(hi) * 2 + 0.03, 0.016, half(hi) * 2 + 0.03, 0, h * hi), n === tiers - 1 ? DARK : STEEL),
				...[-1, 1].flatMap((side) => [
					p(beam([flip * half(lo), h * lo, side * half(lo)], [-flip * half(hi), h * hi, side * half(hi)], 0.012), DARK),
					p(beam([side * half(lo), h * lo, flip * half(lo)], [side * half(hi), h * hi, -flip * half(hi)], 0.012), DARK),
				]),
			];
		}).flat(),
		// The water table on the derrick's head, the crown sheave on it (see `sheave`), and the travelling block hung from it.
		p(box(0.2, 0.03, 0.2, 0, h + 0.04), DARK),
		...[-1, 1].map((k) => p(box(0.2, 0.01, 0.01, 0, h + 0.06, k * 0.095), YELLOW)),
		...sheave(h + 0.055),
		p(box(0.07, 0.07, 0.05, 0, 0.58, 0), YELLOW),
		p(wheel(0.022, 0.054, 0, 0.6, 0, 8), DARK),
		// The riser from the block down through the moonpool, its flanges, and the moonpool's hatch frame.
		p(post(0.024, 0.54, 0, 0.27, 0, 8), STEEL),
		...[0.14, 0.3, 0.46].map((y) => p(post(0.032, 0.012, 0, y, 0, 8), DARK)),
		p(box(0.2, 0.012, 0.2, 0, 0.006, 0), DARK),
		...[-1, 1].flatMap((k) => [p(box(0.22, 0.016, 0.02, 0, 0.008, k * 0.1), YELLOW), p(box(0.02, 0.016, 0.22, k * 0.1, 0.008, 0), YELLOW)]),
		// The gooseneck over to the dewatering screen on its stand, and the chute under it.
		p(beam([0, 0.5, 0], [0, 0.53, 0.12], 0.036), STEEL),
		p(beam([0, 0.53, 0.12], [0, 0.29, 0.3], 0.036), STEEL),
		...[-1, 1].flatMap((sx) => [0.27, 0.37].map((z) => p(box(0.012, 0.2, 0.012, sx * 0.06, 0.1, z), STEEL))),
		p(new THREE.BoxGeometry(0.15, 0.07, 0.13).rotateX(0.15).translate(0, 0.24, 0.32), TEAL),
		p(box(0.13, 0.012, 0.11, 0, 0.282, 0.33), ORE),
		p(beam([0, 0.2, 0.38], [0, 0.11, 0.42], 0.06, 0.05), DARK),
		...onCorner(3, [
			p(box(0.28, 0.18, 0.22, 0, 0.09, 0), YELLOW),
			p(box(0.33, 0.02, 0.27, 0, 0.19, 0), DARK),
			p(box(0.09, 0.07, 0.012, 0.07, 0.11, 0.112), WINDOW),
			p(box(0.07, 0.13, 0.012, -0.07, 0.065, 0.112), DARK),
			p(post(0.016, 0.14, -0.1, 0.27, -0.06, 5), DARK),
			p(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8).rotateZ(TURN).translate(0, 0.05, 0.19), STEEL),
			p(box(0.14, 0.02, 0.1, 0, 0.01, 0.19), DARK),
		]),
		// The belt conveyor from under the screen up to the heap: its frame, the ore on the belt, the head drum, its legs.
		...(() => {
			const [a, b] = [[0, 0.09, 0.42], [0, 0.26, 0.66]] as const;
			return [
				...[-1, 1].map((side) => p(beam([side * 0.035, a[1], a[2]], [side * 0.035, b[1], b[2]], 0.01, 0.03), DARK)),
				p(beam([0, a[1] + 0.008, a[2]], [0, b[1] + 0.008, b[2]], 0.05, 0.008), [0.2, 0.2, 0.22]),
				p(beam([0, a[1] + 0.016, a[2]], [0, b[1] + 0.016, b[2]], 0.03, 0.01), ORE),
				p(new THREE.CylinderGeometry(0.018, 0.018, 0.08, 8).rotateZ(TURN).translate(0, b[1], b[2]), STEEL),
				...[0.3, 0.75].flatMap((t) => [-1, 1].map((side) => p(box(0.01, a[1] + (b[1] - a[1]) * t, 0.01, side * 0.035, (a[1] + (b[1] - a[1]) * t) / 2, a[2] + (b[2] - a[2]) * t), STEEL))),
			];
		})(),
		...onCorner(1, heap()),
		...onCorner(5, [...barrel(-0.04, 0, RED), ...barrel(0.05, 0.03, BLUE)]),
	];
	if (level >= 2) {
		parts.push(
			// A second heap, loaded from the first, and an ore cart on its rails.
			...onCorner(0, heap(1.1)),
			...onCorner(2, [
				...[-0.035, 0.035].map((z) => p(box(0.3, 0.008, 0.01, 0, 0.004, z), DARK)),
				...[-0.1, 0, 0.1].map((x) => p(box(0.02, 0.006, 0.1, x, 0.003, 0), TRUNK)),
				p(box(0.12, 0.06, 0.08, 0.02, 0.06, 0), RED),
				p(box(0.1, 0.02, 0.06, 0.02, 0.092, 0), ORE),
				...[-0.03, 0.07].flatMap((x) => [-1, 1].map((side) => p(wheel(0.018, 0.012, x, 0.022, side * 0.036, 6), DARK))),
			]),
		);
	}
	if (level >= 3) {
		parts.push(
			// A fuel tank on saddles and floodlight masts.
			...onCorner(4, [
				p(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 10).rotateZ(TURN).translate(0, 0.11, 0), WHITE),
				p(box(0.05, 0.164, 0.164, 0, 0.11, 0), RED),
				...[-0.09, 0.09].map((x) => p(box(0.03, 0.05, 0.14, x, 0.025, 0), DARK)),
				p(box(0.008, 0.19, 0.03, 0.11, 0.095, 0.085), DARK),
				p(beam([-0.1, 0.11, 0.04], [-0.1, 0.02, 0.22], 0.012), STEEL),
			]),
			...[2.5, 5.5].flatMap((n) => {
				const c = cornerAt(n, 0.7);
				return [p(post(0.012, 0.5, c.x, 0.25, c.z, 5), STEEL), p(box(0.1, 0.012, 0.012, c.x, 0.5, c.z), STEEL), p(blob(0.028, c.x - 0.04, 0.5, c.z), LAMP), p(blob(0.028, c.x + 0.04, 0.5, c.z), LAMP)];
			}),
		);
	}
	return parts;
};

/** A dockside forklift, forks toward +x. */
const forklift = (tint: Rgb): Part[] => [
	p(box(0.09, 0.04, 0.06, 0, 0.04, 0), tint),
	p(box(0.035, 0.03, 0.06, -0.03, 0.075, 0), DARK),
	...[-1, 1].flatMap((side) => [p(box(0.008, 0.08, 0.008, -0.04, 0.1, side * 0.026), DARK), p(box(0.008, 0.14, 0.008, 0.052, 0.07, side * 0.022), STEEL), p(box(0.06, 0.006, 0.01, 0.085, 0.02, side * 0.02), STEEL)]),
	p(box(0.075, 0.008, 0.065, -0.01, 0.142, 0), tint),
	...[-0.03, 0.03].map((x) => p(box(0.036, 0.036, 0.074, x, 0.018, 0), DARK)),
];

const port = (level: number): Part[] => {
	// A gantry crane reaching out over the water, containers stacked on the quay, bollards along the edge.
	const h = level >= 2 ? 0.95 : 0.75;
	const stack = (x: number, z: number, tints: Rgb[], turn = 0) => tints.flatMap((tint, n) => crate(x, 0.065 + n * 0.13, z, tint, 0.3, turn + (n % 2) * 0.04));
	const [x1, x2, tip] = [-0.3, 0.1, 1.08];
	const parts = [
		// The crane: legs on bogies, braced, a machinery house at the back, twin girders out to the tip, stays from an A-frame.
		...[-0.22, 0.22].flatMap((z) => [
			p(box(0.045, h, 0.045, x1, h / 2, z), YELLOW),
			p(box(0.045, h, 0.045, x2, h / 2, z), YELLOW),
			p(box(0.5, 0.03, 0.05, (x1 + x2) / 2, 0.04, z), DARK),
			p(beam([x1, 0.06, z], [x2, h * 0.5, z], 0.018), YELLOW),
			p(beam([x2, h * 0.5, z], [x1, h - 0.03, z], 0.018), YELLOW),
			p(box(0.022, 0.008, 1.0, z > 0 ? x1 : x2, 0.004, 0), DARK),
		]),
		p(box(0.5, 0.05, 0.5, (x1 + x2) / 2, h), YELLOW),
		...[-0.05, 0.05].map((z) => p(box(tip + 0.5, 0.045, 0.03, (tip - 0.5) / 2, h + 0.05, z), YELLOW)),
		...[-0.4, 0.3, 0.55, 0.8, tip - 0.02].map((x) => p(box(0.02, 0.02, 0.13, x, h + 0.05, 0), YELLOW)),
		p(box(0.24, 0.13, 0.22, -0.4, h + 0.14), WHITE),
		p(box(0.26, 0.02, 0.24, -0.4, h + 0.215), BLUE),
		p(box(0.012, 0.06, 0.14, -0.278, h + 0.15, 0), WINDOW),
		...[-0.07, 0.07].map((z) => p(beam([(x1 + x2) / 2 - 0.12, h + 0.06, z], [(x1 + x2) / 2, h + 0.4, 0], 0.02), YELLOW)),
		...[-0.07, 0.07].map((z) => p(beam([(x1 + x2) / 2 + 0.12, h + 0.06, z], [(x1 + x2) / 2, h + 0.4, 0], 0.02), YELLOW)),
		p(beam([(x1 + x2) / 2, h + 0.4, 0], [tip - 0.04, h + 0.08, 0], 0.008), DARK),
		p(beam([(x1 + x2) / 2, h + 0.4, 0], [0.55, h + 0.08, 0], 0.008), DARK),
		p(beam([(x1 + x2) / 2, h + 0.4, 0], [-0.48, h + 0.2, 0], 0.008), DARK),
		p(blob(0.026, (x1 + x2) / 2, h + 0.42, 0), LAMP),
		// The driver's cab on its trolley, and a box on the hook.
		p(box(0.14, 0.02, 0.16, 0.36, h + 0.015), DARK),
		p(box(0.13, 0.11, 0.13, 0.36, h - 0.055), WHITE),
		p(box(0.1, 0.05, 0.134, 0.385, h - 0.05), WINDOW),
		p(box(0.012, 0.05, 0.1, 0.428, h - 0.05), WINDOW),
		// The hook's carriage, its falls and its load run along the boom: see `HOOK`.
		p(blob(0.03, tip, h + 0.1, 0), LAMP),
		p(box(0.008, h - 0.06, 0.03, x1 - 0.026, h / 2, 0.22), DARK),
		...stack(-0.38, 0.52, [ORANGE, TEAL]),
		...stack(0.02, 0.56, [BLUE]),
		...[0.5, 0.17, -0.17, -0.5].flatMap((z) => [p(post(0.024, 0.055, 0.66, 0.0275, z, 5), DARK), p(post(0.034, 0.014, 0.66, 0.06, z, 5), DARK)]),
	];
	if (level >= 2) parts.push(...stack(-0.36, -0.52, [RED, ORANGE, BLUE]), ...stack(0.04, -0.56, [TEAL, RED]), ...lampPost(-0.64, -0.28, 0.5), ...at(forklift(ORANGE), 0.4, 0.34, 0.5), ...chest(0.5, 0, 0.32, 0.9, undefined, 0.5));
	if (level >= 3) {
		// A warehouse with roller doors, a harbour light, and a third stack.
		parts.push(
			...at(
				[p(box(0.3, 0.2, 0.34, 0, 0.1, 0), [0.62, 0.66, 0.7]), ...pitched(0.34, 0.3, 0.09, 0, 0.2, 0, TEAL, [0.62, 0.66, 0.7], 0.025, TURN), ...[-0.085, 0.085].map((z) => p(box(0.012, 0.13, 0.11, 0.152, 0.065, z), DARK)), p(box(0.012, 0.03, 0.2, 0.153, 0.175, 0), YELLOW)],
				-0.52,
				0.02,
			),
			p(post(0.09, 0.03, 0.56, 0.015, 0.5, 8), STONE),
			p(taper(0.045, 0.07, 0.42, 0.56, 0.24, 0.5, 8), WHITE),
			p(taper(0.055, 0.062, 0.1, 0.56, 0.2, 0.5, 8), RED),
			p(post(0.075, 0.012, 0.56, 0.455, 0.5, 8), DARK),
			p(blob(0.04, 0.56, 0.49, 0.5), LAMP),
			p(cone(0.06, 0.05, 0.56, 0.55, 0.5, 8), RED),
			...stack(0.36, -0.3, [ORANGE, BLUE, TEAL], 0.2),
		);
	}
	return parts;
};

/** The port crane's hook: the carriage on the boom, the two falls (a unit long, stretched to the drop), and what hangs from them. Each about its own top. */
const HOOK = {
	carriage: (): Part[] => [p(box(0.14, 0.02, 0.1, 0, 0.02, 0), DARK)],
	falls: (): Part[] => [-0.08, 0.08].map((dx) => p(box(0.005, 1, 0.005, dx, -0.5, 0), DARK)),
	load: (): Part[] => [p(box(0.26, 0.014, 0.12, 0, 0, 0), YELLOW), ...crate(0, -0.075, 0, RED, 0.24)],
};
/** The farm's harvest trolley, its handle toward -x: a flat bed on four castors with crates of the day's picking on it. */
const trolleyParts = (): Part[] => [
	p(box(0.11, 0.008, 0.05, 0, 0.026, 0), PLANK),
	p(box(0.11, 0.012, 0.004, 0, 0.034, 0.025), STEEL),
	p(box(0.11, 0.012, 0.004, 0, 0.034, -0.025), STEEL),
	...[-0.045, 0.045].flatMap((x) => [-0.02, 0.02].map((z) => p(wheel(0.01, 0.006, x, 0.01, z, 6), DARK))),
	...[-1, 1].map((k) => p(beam([-0.055, 0.026, k * 0.02], [-0.065, 0.095, k * 0.02], 0.006), STEEL)),
	p(box(0.008, 0.008, 0.05, -0.065, 0.095, 0), DARK),
	...harvestCrate(-0.02, 0.03, 0, [0.2, 0.4, 0.62], LEAF2),
	...harvestCrate(0.035, 0.03, 0, [0.88, 0.62, 0.18], RED),
];
/** Where a build's moving parts are, about its deck's middle: the crane's boom height. */
const portHeight = (level: number) => (level >= 2 ? 0.95 : 0.75);

const comms = (level: number): Part[] => {
	// A red and white lattice mast with dishes and aerials, its equipment hut, and a fence round the foot.
	const h = [1.45, 1.95, 2.45][level - 1] ?? 1.45;
	const bands = 6;
	const half = (t: number) => 0.16 - 0.14 * t;
	const dish = (y: number, turn: number, r = 0.15): Part[] => [
		p(new THREE.CylinderGeometry(r, r * 0.3, 0.06, 8).rotateZ(TURN).translate(half(y / h) + 0.07, 0, 0).rotateY(turn).translate(0, y, 0), WHITE),
		p(new THREE.CylinderGeometry(0.01, 0.01, 0.09, 4).rotateZ(TURN).translate(half(y / h) + 0.13, 0, 0).rotateY(turn).translate(0, y, 0), DARK),
		p(new THREE.BoxGeometry(half(y / h) + 0.05, 0.016, 0.016).translate((half(y / h) + 0.05) / 2, 0, 0).rotateY(turn).translate(0, y, 0), DARK),
	];
	const parts = [
		...Array.from({ length: bands }, (_, n) => {
			const [lo, hi] = [n / bands, (n + 1) / bands];
			const tint = n % 2 ? WHITE : RED;
			const flip = n % 2 ? 1 : -1;
			return [
				...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(beam([sx * half(lo), h * lo, sz * half(lo)], [sx * half(hi), h * hi, sz * half(hi)], 0.02), tint))),
				...[-1, 1].flatMap((side) => [
					p(beam([flip * half(lo), h * lo, side * half(lo)], [-flip * half(hi), h * hi, side * half(hi)], 0.01), tint),
					p(beam([side * half(lo), h * lo, flip * half(lo)], [side * half(hi), h * hi, -flip * half(hi)], 0.01), tint),
				]),
				...(n === 2 || n === 4 ? [p(box(half(hi) * 2 + 0.03, 0.012, half(hi) * 2 + 0.03, 0, h * hi), DARK)] : []),
			];
		}).flat(),
		p(post(0.007, 0.32, 0, h + 0.16, 0, 4), DARK),
		p(blob(0.03, 0, h + 0.33, 0), LAMP),
		...[0, 1, 2].map((n) => p(box(0.022, 0.16, 0.022, 0.05 * Math.cos(n * 2.09), h * 0.94, 0.05 * Math.sin(n * 2.09)), TRIM)),
		...dish(h * 0.6, 0.5),
		...onCorner(3, [
			p(box(0.26, 0.17, 0.2, 0, 0.085, 0), WALL),
			p(box(0.3, 0.02, 0.24, 0, 0.18, 0), SLATE),
			p(box(0.07, 0.13, 0.012, -0.06, 0.065, 0.102), TEAL),
			p(box(0.07, 0.04, 0.012, 0.06, 0.12, 0.102), DARK),
			p(box(0.09, 0.08, 0.08, 0.19, 0.05, 0), STEEL),
			p(box(0.07, 0.06, 0.006, 0.19, 0.05, 0.042), DARK),
			p(box(0.03, 0.012, 0.36, 0, 0.16, 0.26), STEEL),
			p(box(0.012, 0.16, 0.012, 0, 0.08, 0.43), STEEL),
		]),
		...[0, 1, 2, 3].flatMap((n) => {
			const c = [
				[-0.25, -0.25],
				[0.25, -0.25],
				[0.25, 0.25],
				[-0.25, 0.25],
			] as const;
			const [a, b] = [c[n] ?? c[0], c[(n + 1) % 4] ?? c[0]];
			return fence(a[0], a[1], b[0], b[1], 0.08, STEEL, 0.25, 1).slice(1);
		}),
		p(box(0.07, 0.05, 0.006, 0, 0.05, 0.256), YELLOW),
	];
	if (level >= 2) {
		parts.push(
			// More dishes, a yardarm, guy wires to anchor blocks, and a ground dish looking at the sky.
			...dish(h * 0.78, 2.6, 0.12),
			...dish(h * 0.42, 4.2, 0.17),
			p(box(0.3, 0.012, 0.012, 0, h * 0.9), DARK),
			...[-0.15, 0.15].map((x) => p(box(0.008, 0.1, 0.008, x, h * 0.9 + 0.04, 0), DARK)),
			...[1, 3, 5].flatMap((n) => {
				const a = (n * Math.PI) / 3;
				const [x, z] = [0.76 * Math.cos(a), 0.76 * Math.sin(a)];
				return [p(beam([x, 0.04, z], [0, h * 0.66, 0], 0.005), DARK), p(box(0.06, 0.04, 0.06, x, 0.02, z), STONE)];
			}),
			...onCorner(5, [p(post(0.02, 0.1, 0, 0.05, 0, 6), STEEL), p(new THREE.CylinderGeometry(0.13, 0.03, 0.05, 10).rotateX(0.7).translate(0, 0.15, 0.02), WHITE), p(beam([0, 0.15, 0.02], [0, 0.22, 0.1], 0.008), DARK), p(box(0.1, 0.02, 0.1, 0, 0.01, 0), STONE)]),
		);
	}
	if (level >= 3) {
		parts.push(
			// A radome, a generator, and a lamp over the yard.
			...onCorner(0, [p(post(0.13, 0.12, 0, 0.06, 0, 8), STONE), p(blob(0.19, 0, 0.26, 0, [1, 1, 1], 8, 6), WHITE), p(post(0.135, 0.012, 0, 0.125, 0, 8), TEAL), p(box(0.05, 0.09, 0.012, 0, 0.045, 0.128), DARK)]),
			...dish(h * 0.9, 1.6, 0.1),
			...onCorner(1, [p(box(0.16, 0.08, 0.09, 0, 0.05, 0), ORANGE), p(box(0.17, 0.012, 0.1, 0, 0.095, 0), DARK), p(box(0.012, 0.08, 0.012, 0.05, 0.13, 0), DARK), ...[-0.06, 0.06].map((x) => p(box(0.02, 0.012, 0.1, x, 0.006, 0), DARK))]),
			...lampPost(cornerAt(4).x, cornerAt(4).z, 0.4),
		);
	}
	return parts;
};

const drones = (level: number): Part[] => {
	// The pad is on the deck; beside it a hangar with its door up, charging posts, parcels waiting, and a windsock.
	const charger = (lamp = false): Part[] => [p(box(0.04, 0.09, 0.04, 0, 0.045, 0), WHITE), p(box(0.046, 0.016, 0.046, 0, 0.098, 0), TEAL), p(beam([0.02, 0.07, 0], [0.06, 0, 0.03], 0.006), DARK), ...(lamp ? [p(blob(0.018, 0, 0.12, 0), LAMP)] : [])];
	const parcels = (): Part[] => [
		...[
			[-0.04, 0.025, 0, 0.07, 0.2],
			[0.04, 0.02, 0.01, 0.055, -0.3],
			[-0.02, 0.07, 0, 0.05, 0.5],
		].flatMap(([x, y, z, s, turn]) => {
			const [bx, by, bz, size] = [x as number, y as number, z as number, s as number];
			return at([p(box(size, size * 0.7, size, 0, 0, 0), CARD), p(box(size * 1.02, size * 0.72, size * 0.16, 0, 0, 0), TRIM)], bx, bz, turn as number, by);
		}),
	];
	const parts = [
		...onCorner(4, [
			p(box(0.34, 0.18, 0.22, 0, 0.09, 0), [0.8, 0.82, 0.84]),
			p(box(0.36, 0.02, 0.24, 0, 0.01, 0), STEEL),
			...pitched(0.34, 0.22, 0.07, 0, 0.18, 0, YELLOW, [0.8, 0.82, 0.84], 0.03),
			p(box(0.2, 0.13, 0.012, -0.04, 0.065, 0.107), DARK),
			...[-0.115, -0.065, -0.015, 0.035].map((x, n) => p(box(0.05, 0.02, 0.014, x, 0.14, 0.108), n % 2 ? DARK : YELLOW)),
			p(box(0.05, 0.05, 0.012, 0.115, 0.1, 0.107), WINDOW),
			p(blob(0.02, 0, 0.275, 0), LAMP),
			...at(parcels(), 0.22, 0.02),
		]),
		// The windsock on its striped pole.
		...onCorner(1, [
			p(post(0.009, 0.44, 0, 0.22, 0, 5), WHITE),
			p(post(0.011, 0.06, 0, 0.12, 0, 5), RED),
			p(post(0.011, 0.06, 0, 0.3, 0, 5), RED),
			p(new THREE.CylinderGeometry(0.028, 0.04, 0.07, 6).rotateZ(-TURN).translate(0.045, 0.42, 0), ORANGE),
			p(new THREE.CylinderGeometry(0.02, 0.028, 0.06, 6).rotateZ(-TURN).translate(0.11, 0.415, 0), WHITE),
			p(new THREE.CylinderGeometry(0.012, 0.02, 0.06, 6).rotateZ(-TURN).translate(0.17, 0.405, 0), ORANGE),
		]),
		...onCorner(0, charger(true)),
		...onCorner(2, charger()),
		...onCorner(5, charger(), 0.7),
	];
	if (level >= 2) {
		parts.push(
			// A bank of parcel lockers, lights round the pad, and a lamp.
			...onCorner(3, [
				p(box(0.28, 0.17, 0.1, 0, 0.085, 0), STEEL),
				p(box(0.31, 0.016, 0.15, 0, 0.178, 0.015), DARK),
				...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => p(box(0.055, 0.06, 0.008, -0.099 + (n % 4) * 0.066, 0.05 + Math.floor(n / 4) * 0.075, 0.052), [ORANGE, TEAL, YELLOW, WHITE, TEAL, WHITE, ORANGE, YELLOW][n] as Rgb)),
				...at(parcels(), -0.2, 0.03, 1),
			]),
			...[0, 1, 2, 3, 4, 5].map((n) => p(box(0.03, 0.014, 0.03, 0.68 * Math.cos(n * 1.047), 0.007, 0.68 * Math.sin(n * 1.047)), LAMP)),
			...lampPost(cornerAt(2, 0.78).x + 0.08, cornerAt(2, 0.78).z, 0.36),
		);
	}
	if (level >= 3) {
		parts.push(
			// A control tower: a glazed cab under a wide roof, a radar and a mast.
			...onCorner(5, [
				p(taper(0.035, 0.06, 0.46, 0, 0.23, 0, 6), [0.8, 0.82, 0.84]),
				p(box(0.012, 0.44, 0.03, 0.05, 0.22, 0), DARK),
				p(post(0.1, 0.014, 0, 0.465, 0, 6), DARK),
				p(taper(0.1, 0.075, 0.09, 0, 0.515, 0, 6), WINDOW),
				p(post(0.115, 0.016, 0, 0.568, 0, 6), YELLOW),
				p(post(0.006, 0.14, 0.04, 0.64, 0, 4), DARK),
				p(box(0.1, 0.03, 0.012, -0.03, 0.6, 0), WHITE),
				p(blob(0.018, 0.04, 0.72, 0), LAMP),
			]),
		);
	}
	return parts;
};

const hall = (level: number): Part[] => {
	// A civic hall: steps up to a colonnade under a pediment, a copper roof and dome, a flag over it all.
	const MARBLE: Rgb = [0.95, 0.94, 0.9];
	const [floor, cz] = [0.075, -0.1];
	const parts = [
		p(box(1.0, 0.025, 0.8, 0, 0.0125, 0), STONE),
		p(box(0.94, 0.025, 0.72, 0, 0.0375, -0.015), STONE),
		p(box(0.88, 0.025, 0.64, 0, 0.0625, -0.03), MARBLE),
		p(box(0.72, 0.4, 0.4, 0, floor + 0.2, cz), MARBLE),
		...[-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].flatMap((x) => [p(post(0.022, 0.39, x, floor + 0.205, 0.23, 5), MARBLE), p(box(0.06, 0.016, 0.06, x, floor + 0.008, 0.23), STONE)]),
		p(box(0.8, 0.05, 0.62, 0, floor + 0.425, -0.02), MARBLE),
		p(box(0.82, 0.014, 0.64, 0, floor + 0.455, -0.02), STONE),
		...pitched(0.62, 0.8, 0.15, 0, floor + 0.46, -0.02, COPPER, MARBLE, 0.012, TURN),
		p(gable(0.56, 0.1, 0.012, 0, floor + 0.475, 0.292), SLATE),
		p(wheel(0.035, 0.012, 0, floor + 0.51, 0.3, 8), BRASS),
		// The dome on its drum, a lantern, and the flag.
		p(post(0.13, 0.12, 0, 0.66, cz, 10), MARBLE),
		p(post(0.14, 0.014, 0, 0.72, cz, 10), STONE),
		p(dome(0.13, 0, 0.725, cz, 10), COPPER),
		p(post(0.03, 0.05, 0, 0.87, cz, 6), MARBLE),
		p(cone(0.04, 0.04, 0, 0.915, cz, 6), COPPER),
		...flag(0, cz, 0.3, RED, 0.92),
		...onFace(0, 0, cz, [
			p(box(0.15, 0.24, 0.012, 0, floor + 0.12, 0.202), STONE),
			p(box(0.058, 0.2, 0.012, -0.031, floor + 0.1, 0.207), DOOR),
			p(box(0.058, 0.2, 0.012, 0.031, floor + 0.1, 0.207), DOOR),
			strip(0, floor + 0.215, 0.205, 0.12, 0.022),
			...[-0.24, -0.12, 0.12, 0.24].map((x) => strip(x, floor + 0.2, 0.2, 0.05, 0.2)),
		]),
		...onFace(1, 0, cz, [-0.1, 0.1].map((x) => strip(x, floor + 0.2, 0.36, 0.05, 0.2))),
		...onFace(3, 0, cz, [-0.1, 0.1].map((x) => strip(x, floor + 0.2, 0.36, 0.05, 0.2))),
		...onFace(2, 0, cz, [-0.16, 0.16].map((x) => strip(x, floor + 0.2, 0.2, 0.05, 0.2))),
		...lampPost(-0.5, 0.44, 0.3),
		...lampPost(0.5, 0.44, 0.3),
		...planter(-0.4, 0.33, 0, 0.05),
		...planter(0.4, 0.33, 2, 0.05),
	];
	if (level >= 2) {
		// Wings with balustrades, banners between the columns, and a statue out front.
		for (const side of [-1, 1]) {
			parts.push(
				p(box(0.2, 0.32, 0.34, side * 0.46, 0.21, cz - 0.02), WALL),
				p(box(0.23, 0.02, 0.37, side * 0.46, 0.38, cz - 0.02), STONE),
				p(box(0.23, 0.04, 0.02, side * 0.46, 0.41, cz + 0.155), MARBLE),
				p(box(0.02, 0.04, 0.37, side * 0.565, 0.41, cz - 0.02), MARBLE),
				...onFace(0, side * 0.46, cz - 0.02, [strip(0, 0.22, 0.17, 0.06, 0.18)]),
				...onFace(side > 0 ? 1 : 3, side * 0.46, cz - 0.02, [-0.08, 0.08].map((x) => strip(x, 0.22, 0.1, 0.05, 0.18))),
				p(box(0.05, 0.2, 0.008, side * 0.12, floor + 0.27, 0.23), side > 0 ? RED : TEAL),
			);
		}
		parts.push(p(box(0.1, 0.07, 0.1, 0, 0.035, 0.6), STONE), p(post(0.02, 0.1, 0, 0.12, 0.6, 6), BRASS), p(blob(0.024, 0, 0.19, 0.6), BRASS), p(beam([0, 0.15, 0.6], [0.05, 0.2, 0.62], 0.01), BRASS));
	}
	if (level >= 3) {
		// A clock tower behind: four faces, an open belfry, a copper spire.
		const tz = cz - 0.26;
		parts.push(
			p(box(0.17, 1.12, 0.17, 0, 0.56, tz), MARBLE),
			p(box(0.2, 0.016, 0.2, 0, 0.9, tz), STONE),
			...[0, 1, 2, 3].flatMap((n) => onFace(n, 0, tz, [p(wheel(0.055, 0.012, 0, 1.01, 0.086, 6), TRIM), p(box(0.008, 0.04, 0.006, 0, 1.025, 0.094), DARK)])),
			p(box(0.21, 0.02, 0.21, 0, 1.13, tz), STONE),
			...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.022, 0.12, 0.022, sx * 0.07, 1.2, tz + sz * 0.07), MARBLE))),
			p(cone(0.035, 0.06, 0, 1.2, tz, 6), BRASS),
			p(box(0.2, 0.02, 0.2, 0, 1.27, tz), STONE),
			p(hip(0.2, 0.26, 0.2, 0, 1.28, tz), COPPER),
			p(blob(0.02, 0, 1.55, tz), BRASS),
		);
	}
	return parts;
};

const school = (level: number): Part[] => {
	// A brick schoolhouse with a bell tower, a porch, and a yard to play in.
	const tall = level >= 2 ? 0.52 : 0.3;
	const [cx, cz, W, D] = [0.08, -0.14, 0.76, 0.36];
	const [tx, tz] = [-0.4, -0.12];
	const parts = [
		p(box(W + 0.03, 0.03, D + 0.03, cx, 0.015, cz), STONE),
		p(box(W, tall, D, cx, tall / 2, cz), BRICK2),
		...pitched(W, D, 0.16, cx, tall, cz, SLATE, BRICK2, 0.04),
		...onFace(0, cx, cz, [
			...[-0.29, -0.16, 0.16, 0.29].flatMap((x) => pane(x, 0.17, D / 2, 0.07, 0.13)),
			...(level >= 2 ? [-0.29, -0.16, 0, 0.16, 0.29].flatMap((x) => pane(x, 0.4, D / 2, 0.07, 0.12)) : []),
			// The porch.
			p(box(0.18, 0.2, 0.08, 0, 0.1, D / 2 + 0.04), TRIM),
			...pitched(0.08, 0.2, 0.06, 0, 0.2, D / 2 + 0.04, SLATE, TRIM, 0.015, TURN),
			p(box(0.1, 0.16, 0.012, 0, 0.09, D / 2 + 0.08), TEAL),
			...stairs(0, D / 2 + 0.08, 0.2, 2, 0.012, 0.03),
		]),
		...onFace(2, cx, cz, [-0.29, -0.1, 0.1, 0.29].flatMap((x) => pane(x, 0.17, D / 2, 0.07, 0.13))),
		...onFace(1, cx, cz, pane(0, 0.17, W / 2, 0.08, 0.13)),
		// The bell tower.
		p(box(0.17, tall + 0.14, 0.17, tx, (tall + 0.14) / 2, tz), BRICK2),
		p(box(0.2, 0.016, 0.2, tx, tall + 0.148, tz), STONE),
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.022, 0.1, 0.022, tx + sx * 0.07, tall + 0.2, tz + sz * 0.07), TRIM))),
		p(cone(0.035, 0.05, tx, tall + 0.2, tz, 6), BRASS),
		p(box(0.2, 0.016, 0.2, tx, tall + 0.258, tz), STONE),
		p(hip(0.21, 0.18, 0.21, tx, tall + 0.266, tz), SLATE),
		p(blob(0.014, tx, tall + 0.455, tz), BRASS),
		...onFace(0, tx, tz, pane(0, 0.17, 0.085, 0.06, 0.1)),
		// The yard: a court with a hoop, hopscotch, a swing, and the flag.
		p(box(0.4, 0.008, 0.26, 0.2, 0.004, 0.38), [0.2, 0.44, 0.4]),
		p(box(0.4, 0.004, 0.012, 0.2, 0.009, 0.38), TRIM),
		p(box(0.012, 0.004, 0.26, 0.2, 0.009, 0.38), TRIM),
		p(box(0.01, 0.18, 0.01, 0.42, 0.09, 0.38), DARK),
		p(box(0.008, 0.06, 0.08, 0.412, 0.18, 0.38), TRIM),
		p(box(0.03, 0.006, 0.03, 0.39, 0.165, 0.38), ORANGE),
		...[0, 1, 2, 3].map((n) => p(box(0.04, 0.004, 0.04, -0.14, 0.003, 0.24 + n * 0.045), flowerTint(n))),
		...[-1, 1].flatMap((side) => [p(beam([-0.42 + side * 0.11, 0, 0.5], [-0.42 + side * 0.11, 0.18, 0.44], 0.01), RED), p(beam([-0.42 + side * 0.11, 0, 0.38], [-0.42 + side * 0.11, 0.18, 0.44], 0.01), RED)]),
		p(box(0.24, 0.012, 0.012, -0.42, 0.18, 0.44), RED),
		...[-0.05, 0.05].flatMap((dx) => [p(box(0.004, 0.12, 0.004, -0.42 + dx - 0.02, 0.12, 0.44), DARK), p(box(0.004, 0.12, 0.004, -0.42 + dx + 0.02, 0.12, 0.44), DARK), p(box(0.05, 0.008, 0.03, -0.42 + dx, 0.06, 0.44), WOOD)]),
		...tree(-0.62, 0.12, 0.7),
		...flag(0.56, 0.36, 0.4, BLUE),
	];
	if (level >= 2) {
		// A clock on the tower, a slide, and a sandpit.
		parts.push(
			...onFace(0, tx, tz, [p(wheel(0.045, 0.012, 0, tall + 0.06, 0.087, 8), TRIM), p(box(0.006, 0.03, 0.006, 0, tall + 0.07, 0.095), DARK), p(box(0.022, 0.006, 0.006, 0.01, tall + 0.06, 0.095), DARK)]),
			p(beam([-0.1, 0.12, 0.62], [0.1, 0.01, 0.62], 0.008, 0.045), YELLOW),
			p(box(0.012, 0.12, 0.012, -0.1, 0.06, 0.6), BLUE),
			p(box(0.012, 0.12, 0.012, -0.1, 0.06, 0.64), BLUE),
			p(beam([-0.1, 0.12, 0.62], [-0.16, 0, 0.62], 0.008, 0.04), BLUE),
			p(box(0.12, 0.014, 0.1, -0.16, 0.007, 0.74), WOOD),
			p(box(0.1, 0.006, 0.08, -0.16, 0.014, 0.74), HAY),
		);
	}
	if (level >= 3) {
		// A library wing with skylights, and the school bus.
		parts.push(
			p(box(0.3, 0.26, 0.26, 0.4, 0.13, -0.45), WALL),
			p(box(0.33, 0.02, 0.29, 0.4, 0.27, -0.45), STONE),
			...[-0.07, 0.07].map((dx) => p(new THREE.BoxGeometry(0.08, 0.02, 0.14).rotateZ(0.3).translate(0.4 + dx, 0.29, -0.45), GLASS)),
			...onFace(2, 0.4, -0.45, [-0.08, 0.08].flatMap((x) => pane(x, 0.15, 0.13, 0.07, 0.11))),
			...onFace(1, 0.4, -0.45, pane(0, 0.15, 0.15, 0.1, 0.11)),
			...at(
				[
					p(box(0.22, 0.07, 0.085, 0, 0.07, 0), YELLOW),
					p(box(0.05, 0.04, 0.085, 0.135, 0.055, 0), YELLOW),
					p(box(0.2, 0.03, 0.088, 0, 0.082, 0), WINDOW),
					p(box(0.008, 0.035, 0.07, 0.112, 0.085, 0), WINDOW),
					p(box(0.27, 0.008, 0.088, 0.025, 0.05, 0), DARK),
					...[-0.07, 0.11].flatMap((x) => [-1, 1].map((side) => p(wheel(0.02, 0.014, x, 0.02, side * 0.04, 6), DARK))),
				],
				0.3,
				0.64,
				0.12,
			),
		);
	}
	return parts;
};

const clinic = (level: number): Part[] => {
	// A clinic: white and flat-roofed, a red cross on it, a canopy and a ramp at the door, an ambulance waiting.
	const cross = (x: number, y: number, z: number, s = 1): Part[] => [p(box(0.14 * s, 0.045 * s, 0.012, x, y, z), RED), p(box(0.045 * s, 0.14 * s, 0.012, x, y, z), RED)];
	const tall = level >= 2 ? 0.6 : 0.36;
	const [cx, cz, W, D] = [-0.1, -0.12, 0.62, 0.44];
	const parts = [
		p(box(W, tall, D, cx, tall / 2, cz), WHITE),
		p(box(W + 0.012, 0.07, D + 0.012, cx, 0.035, cz), TEAL),
		p(box(W + 0.04, 0.04, D + 0.04, cx, tall + 0.02, cz), STONE),
		p(box(W - 0.04, 0.02, D - 0.04, cx, tall + 0.034, cz), [0.8, 0.82, 0.82]),
		// On the roof, a cross for anyone flying in, and the plant.
		p(box(0.22, 0.012, 0.22, cx - 0.14, tall + 0.05, cz), WHITE),
		p(box(0.18, 0.012, 0.055, cx - 0.14, tall + 0.058, cz), RED),
		p(box(0.055, 0.012, 0.18, cx - 0.14, tall + 0.058, cz), RED),
		p(box(0.1, 0.06, 0.08, cx + 0.16, tall + 0.074, cz - 0.08), STEEL),
		p(post(0.03, 0.01, cx + 0.16, tall + 0.108, cz - 0.08, 6), DARK),
		...onFace(0, cx, cz, [
			...cross(-0.18, tall - 0.11, D / 2 + 0.004),
			// Glass doors under a canopy.
			strip(0.08, 0.1, D / 2, 0.15, 0.19),
			p(box(0.012, 0.19, 0.014, 0.08, 0.1, D / 2 + 0.006), TRIM),
			p(box(0.26, 0.02, 0.16, 0.08, 0.225, D / 2 + 0.08), TEAL),
			...[-0.115, 0.115].map((dx) => p(box(0.012, 0.22, 0.012, 0.08 + dx, 0.11, D / 2 + 0.15), TRIM)),
			p(new THREE.BoxGeometry(0.16, 0.01, 0.16).rotateX(0.12).translate(0.08, 0.01, D / 2 + 0.08), STONE),
			...pane(-0.18, 0.17, D / 2, 0.11, 0.09),
			...pane(0.25, 0.17, D / 2, 0.07, 0.09),
			...(level >= 2 ? [-0.18, 0.02, 0.2].flatMap((x) => pane(x, 0.43, D / 2, 0.1, 0.1)) : []),
		]),
		...onFace(2, cx, cz, [...[-0.2, 0, 0.2].flatMap((x) => pane(x, 0.17, D / 2, 0.09, 0.09)), ...(level >= 2 ? [-0.2, 0, 0.2].flatMap((x) => pane(x, 0.43, D / 2, 0.09, 0.1)) : [])]),
		...onFace(3, cx, cz, [...[-0.1, 0.1].flatMap((x) => pane(x, 0.17, W / 2, 0.09, 0.09)), ...(level >= 2 ? [-0.1, 0.1].flatMap((x) => pane(x, 0.43, W / 2, 0.09, 0.1)) : [])]),
		// The ambulance in its bay.
		...at(
			[
				p(box(0.15, 0.085, 0.1, -0.03, 0.08, 0), WHITE),
				p(box(0.07, 0.06, 0.1, 0.08, 0.0675, 0), WHITE),
				p(box(0.012, 0.035, 0.085, 0.112, 0.08, 0), WINDOW),
				p(box(0.04, 0.03, 0.102, 0.07, 0.083, 0), WINDOW),
				p(box(0.15, 0.016, 0.102, -0.03, 0.07, 0), RED),
				p(box(0.04, 0.012, 0.104, -0.04, 0.1, 0), RED),
				p(box(0.012, 0.04, 0.104, -0.04, 0.1, 0), RED),
				p(box(0.03, 0.014, 0.05, 0.03, 0.13, 0), LAMP),
				...[-0.07, 0.07].flatMap((x) => [-1, 1].map((side) => p(wheel(0.02, 0.014, x, 0.02, side * 0.046, 6), DARK))),
			],
			0.42,
			0.4,
			-0.25,
		),
		p(box(0.3, 0.004, 0.012, 0.42, 0.003, 0.5), TRIM),
		...at(bench(TEAL), -0.36, 0.17),
		...planter(-0.52, 0.16, 2),
		bush(-0.56, 0.36),
		...lampPost(0.2, 0.52, 0.3),
		// A sign by the path.
		p(box(0.012, 0.16, 0.012, -0.2, 0.08, 0.5), STEEL),
		p(box(0.1, 0.08, 0.012, -0.2, 0.19, 0.5), WHITE),
		...cross(-0.2, 0.19, 0.507, 0.45),
	];
	if (level >= 2) parts.push(...onFace(0, cx, cz, awning(-0.18, 0.28, D / 2, 0.16, 0.07, 0.035, [[0.2, 0.55, 0.35], TRIM])), p(post(0.04, 0.1, cx + 0.2, tall + 0.09, cz + 0.1, 8), WHITE), ...tree(-0.6, -0.3, 0.7));
	if (level >= 3) {
		// A ward wing with a helipad on its roof, and an oxygen tank.
		const [wx, wz] = [0.4, -0.16];
		parts.push(
			p(box(0.32, 0.36, 0.4, wx, 0.18, wz), WALL),
			p(box(0.35, 0.02, 0.43, wx, 0.37, wz), STONE),
			p(post(0.155, 0.012, wx, 0.386, wz, 12), YELLOW),
			p(post(0.14, 0.016, wx, 0.388, wz, 12), DARK),
			p(box(0.1, 0.006, 0.022, wx, 0.399, wz), WHITE),
			p(box(0.022, 0.006, 0.12, wx - 0.045, 0.399, wz), WHITE),
			p(box(0.022, 0.006, 0.12, wx + 0.045, 0.399, wz), WHITE),
			...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.02, 0.014, 0.02, wx + sx * 0.15, 0.387, wz + sz * 0.19), LAMP))),
			...onFace(0, wx, wz, [...pane(-0.07, 0.19, 0.2, 0.08, 0.1), ...pane(0.07, 0.19, 0.2, 0.08, 0.1)]),
			...onFace(1, wx, wz, [-0.1, 0.1].flatMap((x) => pane(x, 0.19, 0.16, 0.09, 0.1))),
			p(post(0.04, 0.22, cx - 0.2, 0.13, cz - 0.28, 8), WHITE),
			p(dome(0.04, cx - 0.2, 0.24, cz - 0.28, 8), WHITE),
			p(box(0.1, 0.02, 0.1, cx - 0.2, 0.01, cz - 0.28), STONE),
		);
	}
	return parts;
};

const solar = (level: number): Part[] => {
	// Solar as it is built at sea: low east-west tents of panels, each pair tilted only a little toward the morning and
	// the evening sun so the wind has nothing to get under, on rails over concrete ballast, with walkways between for
	// washing the salt off. A combiner box at the end of each tent, a cable tray to the inverter; more tents, then
	// batteries and a transformer, as it grows.
	const PANEL: Rgb = [0.08, 0.14, 0.34];
	const LINE: Rgb = [0.5, 0.6, 0.78];
	const TILT = 0.2;
	const SIDE = 0.13;
	const tent = (z: number, w: number): Part[] => {
		const modules = Math.max(2, Math.round(w / 0.14));
		const half = (k: number): Part[] => {
			const lean = (g: THREE.BufferGeometry) => g.translate(0, 0, (k * SIDE) / 2).rotateX(k * TILT).translate(0, 0.07, z);
			return [
				p(lean(new THREE.BoxGeometry(w, 0.014, SIDE)), PANEL),
				p(lean(new THREE.BoxGeometry(w + 0.012, 0.008, SIDE + 0.01).translate(0, -0.009, 0)), [0.78, 0.8, 0.82]),
				...Array.from({ length: modules - 1 }, (_, n) => p(lean(new THREE.BoxGeometry(0.006, 0.004, SIDE).translate(-w / 2 + (w * (n + 1)) / modules, 0.008, 0)), LINE)),
				p(lean(new THREE.BoxGeometry(w, 0.004, 0.005).translate(0, 0.008, 0)), LINE),
			];
		};
		return [
			...half(1),
			...half(-1),
			p(box(w + 0.01, 0.01, 0.02, 0, 0.074, z), [0.78, 0.8, 0.82]),
			// The rails and the ballast blocks under them.
			...[-1, 1].map((k) => p(box(w, 0.012, 0.012, 0, 0.03, z + k * SIDE * 0.8), STEEL)),
			...Array.from({ length: Math.round(w / 0.3) + 1 }, (_, n, all = Math.round(w / 0.3) + 1) => p(box(0.05, 0.024, SIDE * 2 + 0.02, -w / 2 + 0.03 + ((w - 0.06) * n) / (all - 1), 0.012, z), STONE)),
			// The combiner box at the tent's end.
			p(box(0.012, 0.05, 0.04, w / 2 + 0.012, 0.045, z), TRIM),
			p(box(0.014, 0.012, 0.042, w / 2 + 0.012, 0.072, z), STEEL),
		];
	};
	const tents = level === 1 ? [[-0.17, 0.92], [0.17, 0.92]] : [[-0.36, 0.86], [0, 1.08], [0.36, 0.86]];
	const parts = tents.flatMap(([z, w]) => tent(z as number, w as number));
	// The cable tray from the combiner boxes along to the inverter.
	const far = Math.max(...tents.map(([, w]) => (w as number) / 2 + 0.04));
	const [first, last] = [tents[0]?.[0] ?? 0, tents.at(-1)?.[0] ?? 0];
	const inverter = cornerAt(1, level === 1 ? 0.62 : 0.8);
	parts.push(p(box(0.03, 0.01, last - first + 0.04, far, 0.005, (first + last) / 2), STEEL), p(beam([far, 0.005, last], [inverter.x + 0.04, 0.005, inverter.z - 0.06], 0.03, 0.01), STEEL));
	// An inverter cabinet and its meter.
	parts.push(...onCorner(1, [p(box(0.12, 0.13, 0.07, 0, 0.075, 0), [0.8, 0.82, 0.84]), p(box(0.14, 0.012, 0.09, 0, 0.146, 0), STEEL), p(box(0.04, 0.03, 0.006, -0.025, 0.1, 0.037), YELLOW), p(box(0.14, 0.02, 0.09, 0, 0.01, 0), STONE)], level === 1 ? 0.62 : 0.8));
	if (level >= 2) parts.push(...onCorner(4, [p(post(0.008, 0.36, 0, 0.18, 0, 4), STEEL), p(box(0.12, 0.006, 0.006, 0, 0.34, 0), STEEL), ...[-0.05, 0.05].map((x) => p(blob(0.014, x, 0.34, 0), TRIM)), p(new THREE.ConeGeometry(0.02, 0.06, 4).rotateZ(TURN).translate(0.03, 0.385, 0), RED)], 0.82));
	if (level >= 3) {
		parts.push(
			// Battery containers, a transformer, and a lamp.
			...at([p(box(0.2, 0.12, 0.1, 0, 0.07, 0), WHITE), p(box(0.2, 0.025, 0.102, 0, 0.1, 0), TEAL), p(box(0.03, 0.06, 0.006, -0.05, 0.06, 0.052), DARK), p(box(0.03, 0.06, 0.006, 0.05, 0.06, 0.052), DARK), p(box(0.21, 0.012, 0.11, 0, 0.006, 0), STONE)], 0.68, 0.02, TURN),
			...at([p(box(0.1, 0.09, 0.08, 0, 0.055, 0), STEEL), p(box(0.12, 0.012, 0.1, 0, 0.006, 0), STONE), ...[-0.03, 0, 0.03].flatMap((x) => [p(post(0.008, 0.05, x, 0.125, 0, 5), BRICK), p(blob(0.01, x, 0.155, 0), TRIM)]), ...[-0.05, 0.05].map((x) => p(box(0.012, 0.07, 0.06, x * 1.2, 0.055, 0), DARK))], -0.7, 0, TURN),
			...lampPost(-0.66, -0.26, 0.34),
			p(box(0.06, 0.06, 0.006, -0.7, 0.07, 0.14), YELLOW),
			p(box(0.012, 0.07, 0.012, -0.7, 0.035, 0.14), STEEL),
		);
	}
	return parts;
};

const factory = (level: number): Part[] => {
	// A works under a saw-tooth roof, its chimney banded, a loading dock in front, and a pontoon taking shape on the slip.
	const bays = level + 1;
	const w = 0.26;
	const [z0, D, H] = [-0.12, 0.56, 0.28];
	const parts: Part[] = [];
	for (let n = 0; n < bays; n++) {
		const x = -0.45 + n * w + w / 2;
		parts.push(p(box(w, H, D, x, H / 2, z0), WALL2));
		const tooth = new THREE.Shape();
		tooth.moveTo(-w / 2, 0);
		tooth.lineTo(w / 2, 0);
		tooth.lineTo(-w / 2, 0.14);
		tooth.closePath();
		parts.push(p(new THREE.ExtrudeGeometry(tooth, { depth: D, bevelEnabled: false }).translate(x, H, z0 - D / 2), SLATE));
		parts.push(p(box(0.014, 0.09, D - 0.08, x - w / 2 + 0.004, H + 0.065, z0), WINDOW));
		parts.push(p(box(0.03, 0.02, D + 0.02, x - w / 2 + 0.008, H + 0.145, z0), DARK));
		// Each bay's front: a roller door or a row of high windows.
		parts.push(...(n % 2 ? [p(box(0.15, 0.16, 0.012, x, 0.08, z0 + D / 2 + 0.004), STEEL), ...[0.04, 0.08, 0.12].map((y) => p(box(0.15, 0.006, 0.014, x, y, z0 + D / 2 + 0.005), DARK)), p(box(0.19, 0.02, 0.012, x, 0.17, z0 + D / 2 + 0.006), YELLOW)] : [strip(x, 0.18, z0 + D / 2, 0.18, 0.06), ...doorway(x - 0.05, z0 + D / 2, 0.07, 0.13, DARK)]));
		parts.push(strip(x, 0.18, z0 - D / 2 - 0.008, 0.18, 0.06));
	}
	const right = -0.45 + bays * w;
	parts.push(
		p(box(bays * w + 0.02, 0.07, D + 0.02, -0.45 + (bays * w) / 2, 0.035, z0), BRICK),
		p(box(0.012, H, 0.3, right + 0.002, H / 2, z0), WALL2),
		p(box(0.014, 0.07, 0.4, right + 0.006, 0.19, z0), WINDOW),
		// A roof vent and a duct.
		p(post(0.03, 0.05, -0.32, H + 0.1, z0 - 0.1, 6), STEEL),
		p(cone(0.045, 0.03, -0.32, H + 0.14, z0 - 0.1, 6), STEEL),
		// The chimney.
		p(box(0.14, 0.08, 0.14, -0.56, 0.04, 0.3), BRICK),
		p(taper(0.04, 0.058, 0.68, -0.56, 0.42, 0.3, 8), BRICK),
		p(post(0.045, 0.05, -0.56, 0.6, 0.3, 8), TRIM),
		p(post(0.05, 0.03, -0.56, 0.765, 0.3, 8), DARK),
		p(beam([-0.56, 0.2, 0.3], [-0.45, 0.2, 0.18], 0.03), STEEL),
		// The slip: a hull on its cradle, staging round it, and a welder's spark.
		p(box(0.5, 0.03, 0.26, 0.36, 0.015, 0.42), STONE),
		...[-0.1, 0.1].map((dx) => p(box(0.03, 0.03, 0.24, 0.36 + dx, 0.045, 0.42), TRUNK)),
		p(new THREE.CylinderGeometry(0.19, 0.19, 0.09, 6).scale(1, 1, 0.6).translate(0.36, 0.105, 0.42), STEEL),
		p(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 6).scale(1, 1, 0.6).translate(0.36, 0.152, 0.42), STONE),
		...[-1, 1].flatMap((side) => [p(box(0.01, 0.24, 0.01, 0.36 + side * 0.23, 0.12, 0.54), YELLOW), p(box(0.01, 0.24, 0.01, 0.36 + side * 0.23, 0.12, 0.3), YELLOW)]),
		p(box(0.47, 0.01, 0.01, 0.36, 0.235, 0.3), YELLOW),
		p(box(0.01, 0.01, 0.25, 0.36, 0.235, 0.42), YELLOW),
		p(box(0.004, 0.06, 0.004, 0.36, 0.2, 0.42), DARK),
		p(box(0.016, 0.016, 0.016, 0.44, 0.165, 0.46), LAMP),
		...lampPost(0.7, 0.2, 0.36),
		...chest(-0.3, 0, 0.26, 1.1, undefined, 0.3),
	);
	if (level >= 2) parts.push(...crate(-0.3, 0.065, 0.5, ORANGE, 0.2), ...crate(-0.3, 0.195, 0.5, BLUE, 0.2, 0.1), ...at(forklift(YELLOW), -0.04, 0.3, -0.6), ...barrel(0.02, 0.56, BLUE), ...barrel(0.09, 0.6, RED));
	if (level >= 3) {
		parts.push(
			// A second chimney, and a tank piped in to the works.
			p(taper(0.04, 0.058, 0.85, -0.68, 0.425, 0.08, 8), BRICK),
			p(post(0.045, 0.05, -0.68, 0.72, 0.08, 8), TRIM),
			p(post(0.05, 0.03, -0.68, 0.865, 0.08, 8), DARK),
			p(post(0.08, 0.26, 0.06, 0.13, 0.62, 10), WHITE),
			p(dome(0.08, 0.06, 0.26, 0.62, 10), WHITE),
			p(post(0.083, 0.02, 0.06, 0.12, 0.62, 10), TEAL),
			p(beam([0.06, 0.2, 0.56], [0.06, 0.2, z0 + D / 2], 0.02), STEEL),
			p(box(0.008, 0.26, 0.03, 0.145, 0.13, 0.62), DARK),
		);
	}
	return parts;
};

/** Half a deck across its flat edges, and what a patch needs to meet its neighbours' at the corners. */
const APOTHEM = 0.827;
const T30 = Math.tan(Math.PI / 6);
const SAND: Rgb = [0.8, 0.71, 0.55];
const SAND2: Rgb = [0.71, 0.62, 0.47];
const KERB: Rgb = [0.5, 0.5, 0.48];
const GRAVEL: Rgb = [0.74, 0.68, 0.52];
const GRAVEL2: Rgb = [0.67, 0.61, 0.46];
const FLOAT: Rgb = [0.62, 0.64, 0.66];
/**
 * Parts drawn for one edge of a hexagon, looking out along +z with the edge lying along x, are turned onto edge `n`:
 * edge 0 faces +x, and they count round toward +z.
 */
const onSide = (n: number, parts: Part[]): Part[] => parts.map((g) => g.rotateY(TURN - (n * Math.PI) / 3));
/** A band of slabs along an edge, from `z0` out to `z1` from the middle, mitred so six of them close a ring. */
const band = (z0: number, z1: number, count: number, tints: readonly [Rgb, Rgb], y = 0.006): Part[] =>
	Array.from({ length: count }, (_, n) => {
		const [u, v] = [(2 * n) / count - 1, (2 * (n + 1)) / count - 1];
		return p(patch([[u * z0 * T30, z0], [v * z0 * T30, z0], [v * z1 * T30, z1], [u * z1 * T30, z1]], y), tints[n % 2] as Rgb);
	});
/** A short post with a cap: it marks an opening, or keeps carts off the edge. */
const bollard = (x: number, z: number, y = 0, tint: Rgb = YELLOW, h = 0.06): Part[] => [p(box(0.022, h, 0.022, x, y + h / 2, z), tint), p(box(0.028, 0.012, 0.028, x, y + h + 0.006, z), DARK)];
/** A plain lamp standard, cheap enough to stand on every other edge. */
const standard = (x: number, z: number, y = 0, h = 0.22): Part[] => [p(box(0.014, h, 0.014, x, y + h / 2, z), DARK), p(box(0.034, 0.03, 0.034, x, y + h + 0.015, z), LAMP), p(box(0.05, 0.008, 0.05, x, y + h + 0.034, z), DARK)];

/** How far out the promenade's hub reaches: its flat edges are as wide as the roads that leave them. */
const HUB = 0.62;
const street = (): Part[] => {
	// The hub of a promenade: a paved hexagon wider than its float, clear through the middle so every way across it is
	// open, with its furniture stood on the corners between the ways out. Roads and paths are laid as links.
	const top = 0.03;
	const wedge = (n: number, r: number, y: number, tint: Rgb) => {
		const [a, b] = [(n * Math.PI) / 3 + Math.PI / 6, ((n + 1) * Math.PI) / 3 + Math.PI / 6];
		return p(patch([[0, 0], [r * Math.cos(a), r * Math.sin(a)], [r * Math.cos(b), r * Math.sin(b)]], y), tint);
	};
	const on = (n: number, parts: Part[], r = 0.535) => {
		const c = cornerAt(n, r);
		return at(parts, c.x, c.z, c.turn, top);
	};
	return [
		p(new THREE.CylinderGeometry(HUB, HUB, 0.05, 6).translate(0, top - 0.025, 0), KERB),
		p(new THREE.CylinderGeometry(HUB - 0.05, HUB - 0.1, 0.05, 6).translate(0, top - 0.075, 0), DARK),
		// Paving: six fields in two shades inside a kerb, and a compass set into the middle.
		...[0, 1, 2, 3, 4, 5].map((n) => wedge(n, HUB - 0.06, top + 0.003, n % 2 ? SAND : SAND2)),
		p(new THREE.CylinderGeometry(0.17, 0.17, 0.004, 6).rotateY(Math.PI / 6).translate(0, top + 0.006, 0), TEAL),
		p(new THREE.CylinderGeometry(0.1, 0.1, 0.004, 6).translate(0, top + 0.009, 0), TRIM),
		p(new THREE.CylinderGeometry(0.035, 0.035, 0.004, 6).translate(0, top + 0.012, 0), BRASS),
		// Two lamps across from each other, each with an arm out over the paving.
		...[1, 4].flatMap((n) => on(n, [p(post(0.02, 0.03, 0, 0.015, 0, 6), DARK), p(post(0.01, 0.42, 0, 0.21, 0, 5), DARK), p(beam([0, 0.41, 0], [0, 0.44, 0.1], 0.012), DARK), p(blob(0.03, 0, 0.415, 0.1), LAMP), p(cone(0.045, 0.026, 0, 0.45, 0.1, 6), DARK)])),
		// A signpost.
		...on(0, [
			p(post(0.008, 0.26, 0, 0.13, 0, 4), TRIM),
			p(new THREE.BoxGeometry(0.11, 0.03, 0.008).translate(0.05, 0, 0).rotateY(0.5).translate(0, 0.24, 0), TEAL),
			p(new THREE.BoxGeometry(0.1, 0.03, 0.008).translate(0.05, 0, 0).rotateY(2.8).translate(0, 0.2, 0), YELLOW),
			p(new THREE.BoxGeometry(0.09, 0.03, 0.008).translate(0.05, 0, 0).rotateY(-1.4).translate(0, 0.16, 0), RED),
		]),
		// A palm in a tub, a planter, and a lifebuoy on its post.
		...on(3, [p(post(0.06, 0.05, 0, 0.025, 0, 7), TILE), ...palm(0, 0, 0.8).map((g) => g.translate(0, 0.04, 0))]),
		...on(2, [p(box(0.16, 0.05, 0.08, 0, 0.025, 0), STONE), p(box(0.14, 0.02, 0.06, 0, 0.055, 0), LEAF), ...flowers(-0.05, 0, 3, 0.05, 0, 1, 0.04)]),
		...on(5, [p(box(0.014, 0.15, 0.014, 0, 0.075, 0), TRIM), p(box(0.09, 0.09, 0.01, 0, 0.13, 0.012), TRIM), p(ring(0.032, 0.012, 0, 0.13, 0.022, 8), RED)]),
	];
};

/** How high a dock's planks ride: the decks stand 0.36 above still water, the dock 0.08. */
export const DOCK_DECK = -0.28;
const dock = (): Part[] => {
	// A floating dock, right down on the water: planks on floats held by guide piles, fenders and cleats round every
	// edge, the middle left clear to walk and its gear stacked on the corners. Gangways up to the decks are dressing.
	const low = DOCK_DECK;
	const R = 0.9;
	const edge = R * 0.866;
	const wide = (z: number) => Math.min(edge, (R - Math.abs(z)) * 1.732);
	const on = (n: number, parts: Part[], r: number) => {
		const c = cornerAt(n, r);
		return at(parts, c.x, c.z, c.turn, low);
	};
	return [
		p(new THREE.CylinderGeometry(R, R, 0.05, 6).translate(0, low - 0.025, 0), TRUNK),
		...Array.from({ length: 12 }, (_, n) => {
			const [z0, z1] = [-R + (n * R) / 6, -R + ((n + 1) * R) / 6];
			return p(patch([[-wide(z0), z0], [wide(z0), z0], [wide(z1), z1], [-wide(z1), z1]], low + 0.002), n % 2 ? PLANK : shade(PLANK, 0.88));
		}),
		// The floats under it, their tops just clear of the water.
		...[-0.52, 0, 0.52].map((z) => p(box(wide(Math.abs(z) + 0.15) * 2 - 0.06, 0.15, 0.3, 0, low - 0.125, z), FLOAT)),
		...[0, 1, 2, 3, 4, 5].flatMap((n) =>
			onSide(n, [
				// A yellow line inside the edge, two fenders hung over it and two cleats.
				p(patch([[-(edge - 0.06) * T30, edge - 0.06], [(edge - 0.06) * T30, edge - 0.06], [(edge - 0.03) * T30, edge - 0.03], [-(edge - 0.03) * T30, edge - 0.03]], low + 0.004), YELLOW),
				...[-0.2, 0.2].map((x) => p(post(0.026, 0.1, x, low - 0.04, edge + 0.03, 5), n % 2 ? WHITE : BUOY)),
				...[-0.34, 0.34].map((x) => p(box(0.07, 0.022, 0.016, x, low + 0.011, edge - 0.1), DARK)),
			]),
		),
		// Guide piles the dock rides up and down, each in its hoop.
		...[0, 2, 4].flatMap((n) => {
			const c = cornerAt(n, R + 0.03);
			return [
				p(post(0.04, 1.2, c.x, -0.3, c.z, 6), TRUNK),
				p(post(0.043, 0.05, c.x, 0.26, c.z, 6), WHITE),
				p(cone(0.046, 0.045, c.x, 0.322, c.z, 6), DARK),
				p(new THREE.TorusGeometry(0.058, 0.012, 4, 8).rotateX(TURN).translate(c.x, low + 0.012, c.z), STEEL),
			];
		}),
		// A harbour hut with a lifebuoy by the door.
		...on(0, [...shed(TEAL, WOOD, 0.26, 0.2, 0.17, TRIM), p(ring(0.03, 0.01, 0.115, 0.1, 0.108, 8), RED)], 0.56),
		// Cargo: boxes stacked, barrels, and the harbour's flag.
		...on(1, [...crate(-0.02, 0.065, 0, ORANGE, 0.24, 0.1), ...crate(0.0, 0.195, 0.01, BLUE, 0.2, -0.2), ...barrel(0.19, 0.05, WOOD), ...barrel(-0.2, 0.07, RED), ...flag(0, -0.13, 0.5, YELLOW)], 0.6),
		// A lamp and a bench to wait on.
		...on(2, [...lampPost(0.14, -0.1, 0.42), ...at(bench(), -0.03, 0.08)], 0.62),
		// Pots, a coil of line and a drum of fuel.
		...on(3, [
			...[-0.1, 0.02].flatMap((x, n) => [p(box(0.1, 0.06, 0.08, x, 0.03, 0.01 * n), shade(WOOD, 0.8)), p(box(0.104, 0.012, 0.084, x, 0.06, 0.01 * n), DARK)]),
			p(new THREE.TorusGeometry(0.04, 0.014, 4, 8).rotateX(TURN).translate(0.16, 0.014, 0.08), ROPE),
			...barrel(0.15, -0.07, RED, 0, 1.1),
		], 0.6),
		// A second lamp, with a lifebuoy on its post.
		...on(4, [...lampPost(0, 0, 0.42), p(ring(0.032, 0.012, 0, 0.14, 0.02, 8), BUOY)], 0.7),
		// The catch: boxes of fish and a hand cart.
		...on(5, [...chest(-0.08, 0, 0, 1.1, GLASS), ...chest(0.05, 0, 0.03, 1.1, BUOY, 0.3), ...chest(-0.02, 0.055, 0.01, 1, GLASS, -0.2), p(box(0.14, 0.012, 0.09, 0.2, 0.05, -0.02), WOOD), p(wheel(0.03, 0.012, 0.2, 0.03, 0.035, 8), DARK), p(wheel(0.03, 0.012, 0.2, 0.03, -0.075, 8), DARK), p(beam([0.27, 0.05, -0.02], [0.36, 0.1, -0.02], 0.01), WOOD)], 0.58),
		// The dinghy, made fast fore and aft.
		...onSide(4, [
			...at(rowboat(WHITE).map((g) => g.scale(1.7, 1.7, 1.7)), 0, edge + 0.17, 0, -0.39),
			p(beam([-0.34, low + 0.025, edge - 0.1], [-0.2, -0.31, edge + 0.15], 0.006), ROPE),
			p(beam([0.34, low + 0.025, edge - 0.1], [0.22, -0.31, edge + 0.15], 0.006), ROPE),
		]),
	];
};

const DEEP: Rgb = [0.06, 0.34, 0.6];
const SNOW: Rgb = [0.94, 0.96, 0.99];
const repeatable = (n: number) => {
	const v = Math.sin(n * 91.7 + 13.1) * 43758.5453;
	return v - Math.floor(v);
};
/** A fish seen side-on against a wall facing +z. */
const swimmer = (x: number, y: number, z: number, tint: Rgb, s = 1, way = 1): Part[] => [
	p(box(0.046 * s, 0.024 * s, 0.006, x, y, z), tint),
	p(new THREE.BoxGeometry(0.02 * s, 0.02 * s, 0.006).rotateZ(Math.PI / 4).translate(x - way * 0.03 * s, y, z), tint),
];
/** A tank window in a wall facing +z: deep water behind mullions, sand, weed, and fish going by. */
const tank = (x: number, y: number, z: number, w: number, h: number, seed: number): Part[] => {
	const bays = Math.max(1, Math.round(w / 0.26));
	const shoal = Math.max(1, Math.round(w / 0.14));
	return [
		p(box(w, h, 0.014, x, y, z + 0.004), DEEP),
		p(box(w, 0.02, 0.016, x, y - h / 2 + 0.01, z + 0.005), HAY),
		p(box(w + 0.02, 0.016, 0.03, x, y + h / 2 + 0.008, z + 0.008), TRIM),
		...Array.from({ length: bays + 1 }, (_, n) => p(box(0.012, h, 0.02, x - w / 2 + (w * n) / bays, y, z + 0.008), TRIM)),
		...Array.from({ length: shoal }, (_, n) =>
			swimmer(x - w / 2 + (w * (n + 0.5)) / shoal, y + (repeatable(seed + n) - 0.4) * h * 0.55, z + 0.013, [ORANGE, YELLOW, PINK, TRIM][(n + seed) % 4] as Rgb, 0.75 + 0.5 * repeatable(seed + n + 0.5), n % 2 ? 1 : -1),
		).flat(),
		p(box(0.012, h * 0.4, 0.006, x - w / 2 + w * (0.2 + 0.5 * repeatable(seed)), y - h / 2 + 0.02 + h * 0.2, z + 0.012), LEAF2),
	];
};

const aquarium = (level: number): Part[] => {
	// An aquarium hall: tank windows all round with fish going by, a way in under a wave of a canopy, a touch pool outside.
	const [cx, cz, W, D, H] = [0.04, -0.14, 0.64, 0.42, 0.3];
	const [px, pz] = [0.4, 0.42];
	const parts = [
		p(box(W + 0.08, 0.03, D + 0.08, cx, 0.015, cz), STONE),
		p(box(W, H, D, cx, 0.03 + H / 2, cz), WHITE),
		p(box(W + 0.05, 0.03, D + 0.05, cx, H + 0.045, cz), TEAL),
		p(box(W - 0.06, 0.02, D - 0.06, cx, H + 0.065, cz), [0.82, 0.86, 0.86]),
		p(box(W - 0.3, 0.03, 0.12, cx, H + 0.08, cz), GLASS),
		...[-0.16, 0.16].map((x) => p(box(0.02, 0.012, 0.02, cx + x, H + 0.07, cz + D / 2 - 0.05), LAMP)),
		...onFace(0, cx, cz, [
			...tank(-0.21, 0.19, D / 2, 0.18, 0.2, 1),
			...tank(0.21, 0.19, D / 2, 0.18, 0.2, 5),
			// The way in.
			strip(0, 0.13, D / 2, 0.14, 0.19),
			p(box(0.012, 0.19, 0.014, 0, 0.13, D / 2 + 0.006), TRIM),
			...[-1, 0, 1].map((n) => p(new THREE.BoxGeometry(0.075, 0.012, 0.14).rotateZ(-n * 0.5).translate(n * 0.068, n ? 0.262 : 0.28, D / 2 + 0.07), TEAL)),
			...[-0.1, 0.1].map((x) => p(box(0.012, 0.22, 0.012, x, 0.14, D / 2 + 0.13), TRIM)),
			...stairs(0, D / 2, 0.24, 2, 0.015, 0.035),
			// A fish for a sign.
			...swimmer(0.01, H + 0.13, D / 2 - 0.02, [1, 0.6, 0.2], 2.6),
			p(box(0.012, 0.012, 0.01, 0.045, H + 0.14, D / 2 - 0.015), DARK),
			...[-0.03, 0.05].map((x) => p(box(0.008, 0.06, 0.008, x, H + 0.085, D / 2 - 0.02), DARK)),
		]),
		...onFace(1, cx, cz, tank(0, 0.19, W / 2, 0.32, 0.2, 9)),
		...onFace(3, cx, cz, tank(0, 0.19, W / 2, 0.32, 0.2, 14)),
		...onFace(2, cx, cz, tank(0, 0.19, D / 2, 0.52, 0.2, 21)),
		// Outside: a touch pool with a starfish, a palm, a bench, and a flag.
		p(post(0.125, 0.045, px, 0.0225, pz, 8), STONE),
		p(post(0.105, 0.05, px, 0.026, pz, 8), WATER),
		p(new THREE.CylinderGeometry(0.025, 0.025, 0.006, 5).translate(px - 0.04, 0.054, pz + 0.03), PINK),
		p(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 5).translate(px + 0.04, 0.054, pz - 0.03), ORANGE),
		...palm(-0.52, 0.34, 1.1),
		...at(bench(TEAL), -0.26, 0.3),
		...flag(-0.6, -0.1, 0.42, ORANGE),
	];
	if (level >= 2) {
		// A round tank tower at one end, and a ticket booth under an awning.
		const [tx, tz] = [-0.42, -0.2];
		parts.push(
			p(post(0.16, 0.05, tx, 0.025, tz, 8), STONE),
			p(post(0.14, 0.44, tx, 0.27, tz, 8), DEEP),
			p(post(0.142, 0.03, tx, 0.07, tz, 8), HAY),
			p(post(0.15, 0.025, tx, 0.5, tz, 8), TRIM),
			p(cone(0.17, 0.12, tx, 0.57, tz, 8), TEAL),
			p(blob(0.02, tx, 0.64, tz), BRASS),
			...[0, 1, 2, 3].map((n) => p(box(0.012, 0.44, 0.012, tx + 0.142 * Math.cos(n * 1.571 + 0.3), 0.27, tz + 0.142 * Math.sin(n * 1.571 + 0.3)), TRIM)),
			...[0, 1, 2, 3].flatMap((n) => at(swimmer(0, 0.14 + 0.09 * n, 0.14, [YELLOW, ORANGE, PINK][n % 3] as Rgb, 0.9, n % 2 ? 1 : -1), tx, tz, n * 2.2 + 1.2)),
			...at([p(box(0.12, 0.15, 0.1, 0, 0.075, 0), WALL), p(box(0.08, 0.05, 0.012, 0, 0.1, 0.052), WINDOW), p(box(0.1, 0.012, 0.03, 0, 0.068, 0.06), WOOD), ...awning(0, 0.17, 0.05, 0.16, 0.08, 0.035, [ORANGE, TRIM]), p(hip(0.15, 0.05, 0.13, 0, 0.15, 0), TEAL)], -0.02, 0.46),
		);
	}
	if (level >= 3) {
		// A glass dome over the hall, a shark in the back tank, and a dolphin leaping from a bigger pool.
		parts.push(
			p(post(0.2, 0.05, cx, H + 0.085, cz, 10), TRIM),
			p(dome(0.19, cx, H + 0.11, cz, 10), GLASS),
			...[0, 1].map((n) => p(new THREE.TorusGeometry(0.192, 0.008, 3, 6, Math.PI).rotateY((n * Math.PI) / 2).translate(cx, H + 0.11, cz), TRIM)),
			p(blob(0.022, cx, H + 0.31, cz), BRASS),
			...onFace(2, cx, cz, [...swimmer(0.02, 0.21, D / 2 + 0.02, [0.42, 0.46, 0.52], 3.4), p(new THREE.BoxGeometry(0.04, 0.04, 0.006).rotateZ(0.6).translate(0.03, 0.25, D / 2 + 0.02), [0.42, 0.46, 0.52])]),
			p(post(0.19, 0.04, px - 0.03, 0.02, pz - 0.02, 10), STONE),
			p(post(0.165, 0.046, px - 0.03, 0.023, pz - 0.02, 10), WATER),
			...at([p(blob(0.03, 0, 0.14, 0, [2.6, 1, 0.9]).rotateZ(0.5), [0.4, 0.5, 0.62]), p(new THREE.BoxGeometry(0.03, 0.04, 0.008).rotateZ(-0.4).translate(-0.01, 0.2, 0), [0.4, 0.5, 0.62]), p(new THREE.BoxGeometry(0.05, 0.012, 0.05).rotateZ(0.5).translate(-0.085, 0.1, 0), [0.4, 0.5, 0.62])], px - 0.03, pz - 0.02, 0.6),
		);
	}
	return parts;
};

/** Where each level's turbines stand: x, z, hub height, and blade length. Their rotors are meshes of their own, so they turn. */
const TURBINES: Record<number, readonly (readonly [number, number, number, number])[]> = {
	1: [[0, -0.05, 1.5, 0.6]],
	2: [
		[-0.36, -0.22, 1.5, 0.56],
		[0.36, 0.22, 1.15, 0.46],
	],
	3: [
		[0, -0.05, 2.0, 0.7],
		[-0.42, 0.3, 1.2, 0.44],
		[0.42, -0.4, 1.3, 0.46],
	],
};
/** How far in front of its tower a rotor turns. */
const NOSE = 0.1;
/** Three blades and a spinner, one unit long, turning about z. */
const rotorParts = (): Part[] => [
	...[0, 1, 2].flatMap((n) => [
		p(new THREE.CylinderGeometry(0.02, 0.055, 0.76, 4).scale(1, 1, 0.3).translate(0, 0.44, 0).rotateZ((n * Math.PI * 2) / 3), WHITE),
		p(new THREE.CylinderGeometry(0.006, 0.02, 0.18, 4).scale(1, 1, 0.3).translate(0, 0.91, 0).rotateZ((n * Math.PI * 2) / 3), RED),
	]),
	p(new THREE.ConeGeometry(0.075, 0.16, 8).rotateX(TURN).translate(0, 0, 0.03), WHITE),
];

const wind = (level: number): Part[] => {
	// Wind turbines on yellow-footed towers; the rotors are stood on them separately so they can turn.
	const towers = TURBINES[level] ?? TURBINES[1] ?? [];
	const parts = towers.flatMap(([x, z, h, r]) => [
		p(post(0.11, 0.03, x, 0.015, z, 8), STONE),
		p(taper(0.062, 0.07, 0.2, x, 0.13, z, 8), YELLOW),
		p(taper(0.03 + r * 0.01, 0.062, h - 0.23, x, 0.23 + (h - 0.23) / 2, z, 8), WHITE),
		p(post(0.085, 0.012, x, 0.235, z, 8), DARK),
		...fence(x - 0.07, z + 0.07, x + 0.07, z + 0.07, 0.05, YELLOW, 0.14, 1, 0.24),
		p(box(0.04, 0.09, 0.01, x, 0.08, z + 0.07), DARK),
		p(box(0.012, 0.2, 0.012, x + 0.05, 0.13, z + 0.075), DARK),
		// The nacelle.
		p(box(0.09, 0.08, 0.24, x, h, z - 0.01), WHITE),
		p(box(0.092, 0.02, 0.2, x, h - 0.02, z - 0.03), [0.2, 0.4, 0.62]),
		p(box(0.02, 0.012, 0.02, x, h + 0.046, z - 0.1), LAMP),
		p(box(0.004, 0.07, 0.004, x + 0.02, h + 0.07, z - 0.08), DARK),
	]);
	parts.push(
		// A transformer kiosk, a cable drum, and bollards.
		...onCorner(1, [p(box(0.16, 0.12, 0.1, 0, 0.07, 0), [0.3, 0.5, 0.36]), p(box(0.18, 0.014, 0.12, 0, 0.137, 0), STEEL), p(box(0.18, 0.02, 0.12, 0, 0.01, 0), STONE), p(box(0.05, 0.05, 0.006, -0.04, 0.08, 0.052), YELLOW), ...[0.02, 0.05].map((x) => p(box(0.006, 0.06, 0.008, x, 0.08, 0.052), DARK))]),
		...onCorner(2, [p(wheel(0.05, 0.012, 0, 0.05, -0.03, 8), WOOD), p(wheel(0.05, 0.012, 0, 0.05, 0.03, 8), WOOD), p(wheel(0.03, 0.05, 0, 0.05, 0, 6), DARK)]),
		...[0, 3, 5].flatMap((n) => {
			const c = cornerAt(n, 0.78);
			return [p(post(0.016, 0.07, c.x, 0.035, c.z, 6), YELLOW), p(post(0.017, 0.014, c.x, 0.05, c.z, 6), DARK)];
		}),
	);
	if (level >= 2) parts.push(...onCorner(4, [...shed([0.8, 0.82, 0.84], BLUE, 0.24, 0.18, 0.15, DARK), ...barrel(0.17, 0.02, BLUE)]), ...lampPost(cornerAt(0, 0.7).x, cornerAt(0, 0.7).z, 0.34));
	if (level >= 3) {
		const m = cornerAt(3, 0.76);
		parts.push(
			// A weather mast with spinning cups, and a spare blade laid by on trestles.
			p(post(0.008, 0.7, m.x, 0.35, m.z, 4), STEEL),
			p(box(0.14, 0.006, 0.006, m.x, 0.66, m.z), STEEL),
			...[-0.06, 0.06].map((dx) => p(blob(0.016, m.x + dx, 0.672, m.z), TRIM)),
			p(new THREE.ConeGeometry(0.02, 0.07, 4).rotateZ(TURN).translate(m.x + 0.02, 0.72, m.z), RED),
			...[0.25, 0.5].flatMap((y) => [-1, 1].map((side) => p(beam([m.x, y * 1.2, m.z], [m.x + side * 0.12, 0, m.z + 0.1], 0.004), DARK))),
			...at([p(new THREE.CylinderGeometry(0.012, 0.035, 0.5, 4).scale(1, 1, 0.3).rotateZ(TURN).translate(0, 0.06, 0), WHITE), ...[-0.15, 0.12].map((x) => p(box(0.02, 0.05, 0.06, x, 0.025, 0), WOOD))], 0.12, 0.62, 0.2),
		);
	}
	return parts;
};

const lighthouse = (level: number): Part[] => {
	// A striped lighthouse with its lamp room and gallery, the keeper's cottage at its foot, a sea wall and rocks.
	const h = [1.05, 1.4, 1.8][level - 1] ?? 1.05;
	const bands = [5, 7, 9][level - 1] ?? 5;
	const [tx, tz] = [-0.14, -0.1];
	const girth = (t: number) => 0.2 - 0.09 * t;
	const [kx, kz] = [0.4, 0.0];
	const walled = (n: number): Part => {
		const [a, b] = [cornerAt(n, 0.84), cornerAt(n + 1, 0.84)];
		return p(beam([a.x, 0.035, a.z], [b.x, 0.035, b.z], 0.07, 0.06), STONE);
	};
	const parts = [
		p(post(0.27, 0.04, tx, 0.02, tz, 8), STONE),
		...Array.from({ length: bands }, (_, n) => p(taper(girth((n + 1) / bands), girth(n / bands), (h - 0.04) / bands, tx, 0.04 + ((h - 0.04) * (n + 0.5)) / bands, tz, 8), n % 2 ? RED : WHITE)),
		// The gallery on its corbel, with a rail.
		p(taper(0.19, 0.11, 0.05, tx, h + 0.025, tz, 8), DARK),
		p(post(0.2, 0.014, tx, h + 0.057, tz, 8), STEEL),
		...[0, 1, 2, 3, 4, 5].map((n) => p(box(0.008, 0.06, 0.008, tx + 0.185 * Math.cos(n * 1.047), h + 0.094, tz + 0.185 * Math.sin(n * 1.047)), DARK)),
		p(new THREE.TorusGeometry(0.185, 0.006, 3, 8).rotateX(TURN).translate(tx, h + 0.124, tz), DARK),
		// The lamp room.
		p(post(0.09, 0.03, tx, h + 0.079, tz, 8), WHITE),
		p(post(0.075, 0.13, tx, h + 0.159, tz, 8), LAMP),
		...[0, 1, 2, 3].map((n) => p(box(0.012, 0.13, 0.012, tx + 0.077 * Math.cos(n * 1.571 + 0.4), h + 0.159, tz + 0.077 * Math.sin(n * 1.571 + 0.4)), DARK)),
		p(post(0.1, 0.014, tx, h + 0.231, tz, 8), DARK),
		p(cone(0.1, 0.1, tx, h + 0.288, tz, 8), RED),
		p(blob(0.02, tx, h + 0.345, tz), BRASS),
		p(box(0.004, 0.08, 0.004, tx, h + 0.39, tz), DARK),
		p(box(0.05, 0.02, 0.004, tx + 0.02, h + 0.415, tz), DARK),
		// The door, in a porch, and windows up the tower.
		p(box(0.11, 0.2, 0.07, tx, 0.14, tz + 0.2), WHITE),
		...pitched(0.07, 0.11, 0.045, tx, 0.24, tz + 0.2, RED, WHITE, 0.012, TURN),
		p(box(0.07, 0.15, 0.012, tx, 0.115, tz + 0.236), TEAL),
		...stairs(tx, tz + 0.235, 0.13, 2, 0.02, 0.035),
		...[0.36, 0.62, 0.86].slice(0, level + 1).map((t, n) => {
			const a = 0.9 + n * 2.1;
			return p(new THREE.BoxGeometry(0.045, 0.07, 0.014).translate(0, 0, girth(t) - 0.002).rotateY(a).translate(tx, 0.04 + (h - 0.04) * t, tz), WINDOW);
		}),
		// The keeper's cottage, joined to the tower.
		p(box(0.3, 0.2, 0.24, kx, 0.1, kz), WALL),
		p(box(0.32, 0.025, 0.26, kx, 0.0125, kz), STONE),
		...pitched(0.3, 0.24, 0.11, kx, 0.2, kz, TILE, WALL, 0.04),
		...chimney(kx + 0.09, 0.22, kz - 0.05, 0.16, 0.05),
		p(box(0.16, 0.14, 0.1, kx - 0.2, 0.07, kz - 0.02), WALL),
		p(box(0.18, 0.016, 0.12, kx - 0.2, 0.148, kz - 0.02), SLATE),
		...onFace(0, kx, kz, [...doorway(-0.06, 0.12, 0.07, 0.14, TEAL), ...pane(0.07, 0.12, 0.12, 0.07, 0.07, SHUTTER)]),
		...onFace(1, kx, kz, pane(0, 0.12, 0.15, 0.07, 0.07)),
		...onFace(2, kx, kz, pane(0, 0.12, 0.12, 0.07, 0.07)),
		// The sea wall, rocks, a bench looking out, and signal flags.
		...[0, 1, 5].map(walled),
		p(blob(0.07, -0.6, 0.02, 0.3, [1.2, 0.7, 1]), [0.5, 0.5, 0.5]),
		p(blob(0.06, -0.5, 0.02, -0.5, [1.3, 0.7, 1]), [0.5, 0.5, 0.5]),
		...at(bench(), 0.1, 0.5, Math.PI + 0.3),
		p(post(0.007, 0.5, 0.52, 0.25, 0.4, 4), TRIM),
		p(beam([0.52, 0.49, 0.4], [0.34, 0.03, 0.56], 0.004), ROPE),
		...[0.2, 0.36, 0.52].map((t, n) => p(new THREE.BoxGeometry(0.045, 0.035, 0.006).rotateY(0.73).translate(0.52 - 0.18 * t, 0.47 - 0.46 * t, 0.4 + 0.16 * t), flowerTint(n))),
		...[0.3, 0.38, 0.46].map((z, n) => p(box(0.06, 0.008, 0.05, tx + 0.02 * (n % 2), 0.004, tz + z), STONE)),
	];
	if (level >= 2) {
		parts.push(
			// An oil store, a fog horn, washing out, and a kitchen garden.
			...onCorner(4, shed(BRICK2, SLATE, 0.24, 0.18, 0.15, DARK), 0.7),
			...onCorner(0, [p(box(0.07, 0.1, 0.07, 0, 0.05, 0), WHITE), p(new THREE.CylinderGeometry(0.05, 0.012, 0.14, 8).rotateX(-TURN).translate(0, 0.13, -0.06), RED), p(box(0.02, 0.06, 0.02, 0, 0.11, 0), DARK)], 0.76),
			...washing(0.3, 0.26, 0.58, 0.22, 0.16),
			p(box(0.2, 0.012, 0.12, -0.4, 0.006, 0.42), SOIL),
			...[0, 1, 2].map((n) => p(box(0.03, 0.03, 0.03, -0.46 + n * 0.06, 0.024, 0.4 + (n % 2) * 0.04), n === 2 ? RED : LEAF2)),
			walled(2),
		);
	}
	if (level >= 3) {
		const m = cornerAt(2, 0.72);
		parts.push(
			// A second gallery, a boat on its trestles, and a radio mast.
			p(post(girth(0.55) + 0.05, 0.014, tx, 0.04 + (h - 0.04) * 0.556, tz, 8), DARK),
			p(new THREE.TorusGeometry(girth(0.55) + 0.045, 0.006, 3, 8).rotateX(TURN).translate(tx, 0.04 + (h - 0.04) * 0.556 + 0.05, tz), DARK),
			...at([...rowboat(RED).map((g) => g.translate(0, 0.04, 0)), ...[-0.07, 0.06].map((x) => p(box(0.02, 0.04, 0.1, x, 0.02, 0), WOOD))], -0.3, -0.58, 0.3),
			p(post(0.008, 0.8, m.x, 0.4, m.z, 4), STEEL),
			...[0.5, 0.64, 0.76].map((y) => p(box(0.1 - (y - 0.5) * 0.2, 0.006, 0.006, m.x, y, m.z), STEEL)),
			p(box(0.02, 0.014, 0.02, m.x, 0.81, m.z), LAMP),
			...[-1, 1].map((side) => p(beam([m.x, 0.6, m.z], [m.x + 0.1, 0, m.z + side * 0.12], 0.004), DARK)),
		);
	}
	return parts;
};

/** One insulated module of a polar station, door facing +z: a box on stilts with snow on its roof and steps up. */
const pod = (tint: Rgb, w = 0.4): Part[] => [
	...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.016, 0.1, 0.016, sx * (w / 2 - 0.04), 0.05, sz * 0.07), STEEL))),
	p(box(w, 0.15, 0.2, 0, 0.175, 0), tint),
	p(box(w + 0.012, 0.03, 0.204, 0, 0.16, 0), TRIM),
	p(box(w + 0.02, 0.022, 0.22, 0, 0.26, 0), SNOW),
	p(box(0.06, 0.11, 0.012, w / 2 - 0.1, 0.165, 0.102), TRIM),
	...[-(w / 2) + 0.08, -(w / 2) + 0.17].map((x) => p(box(0.05, 0.05, 0.012, x, 0.195, 0.102), WINDOW)),
	...[-0.08, 0.06].map((x) => p(box(0.05, 0.05, 0.012, x, 0.195, -0.102), WINDOW)),
	p(beam([w / 2 - 0.1, 0.1, 0.11], [w / 2 - 0.1, 0, 0.2], 0.06, 0.008), STEEL),
	p(post(0.012, 0.06, -w / 4, 0.3, -0.04, 5), DARK),
];

const station = (level: number): Part[] => {
	// A polar station: bright modules on stilts above the drifts, a radome, a row of fuel drums, a sledge, a flag.
	const drift = (x: number, z: number, s = 1): Part => p(blob(0.11 * s, x, 0.005, z, [1.5, 0.3, 1], 5, 3), SNOW);
	const drum = (x: number, z: number, tint: Rgb, y = 0): Part[] => [p(post(0.025, 0.062, x, y + 0.031, z, 6), tint), p(box(0.02, 0.004, 0.02, x, y + 0.064, z), DARK)];
	const parts = [
		...at(pod(RED), -0.05, -0.3),
		p(dome(0.07, -0.16, 0.27, -0.3, 8), WHITE),
		p(post(0.072, 0.012, -0.16, 0.275, -0.3, 8), STEEL),
		drift(-0.3, -0.48, 1.2),
		drift(0.5, 0.42),
		drift(-0.6, 0.2, 0.9),
		drift(0.1, -0.12, 0.7),
		// Fuel drums on a pallet.
		p(box(0.2, 0.016, 0.1, 0.44, 0.008, 0.3), WOOD),
		...[RED, RED, BLUE, YELLOW].flatMap((tint, n) => drum(0.365 + n * 0.05 + (n % 2) * 0.004, 0.3 + (n % 2 ? 0.02 : -0.02), tint, 0.016)),
		// A sledge, loaded.
		...at([...[-0.035, 0.035].flatMap((z) => [p(box(0.2, 0.01, 0.01, 0, 0.005, z), WOOD), p(beam([0.1, 0.005, z], [0.13, 0.035, z], 0.01), WOOD)]), p(box(0.17, 0.008, 0.09, -0.01, 0.03, 0), WOOD), p(box(0.07, 0.05, 0.07, -0.05, 0.06, 0), CARD), p(box(0.06, 0.04, 0.06, 0.03, 0.055, 0), TEAL), p(beam([0.13, 0.035, 0], [0.22, 0.005, 0.02], 0.004), ROPE)], -0.32, 0.42, 0.4),
		// A weather screen, and the flag.
		...at([...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.008, 0.1, 0.008, sx * 0.025, 0.05, sz * 0.025), TRIM))), p(box(0.07, 0.06, 0.07, 0, 0.13, 0), TRIM), p(box(0.075, 0.006, 0.075, 0, 0.115, 0), STEEL), p(box(0.075, 0.006, 0.075, 0, 0.14, 0), STEEL), p(hip(0.09, 0.03, 0.09, 0, 0.16, 0), TRIM)], 0.02, 0.6),
		...flag(-0.34, 0.08, 0.4, RED, 0, 0.11),
		...[0, 2].map((n) => p(post(0.012, 0.12, cornerAt(n, 0.8).x, 0.06, cornerAt(n, 0.8).z, 4), ORANGE)),
	];
	if (level >= 2) {
		const m = cornerAt(1, 0.78);
		parts.push(
			// A second module joined by a passage, a snow-cat, and a braced radio mast.
			...at(pod(BLUE), 0.4, -0.12, -TURN),
			p(box(0.18, 0.09, 0.08, 0.22, 0.17, -0.3), TRIM),
			p(box(0.18, 0.012, 0.09, 0.22, 0.222, -0.3), SNOW),
			...at(
				[
					...[-0.04, 0.04].flatMap((z) => [p(box(0.17, 0.035, 0.03, 0, 0.0175, z), DARK), p(box(0.13, 0.008, 0.032, 0, 0.038, z), STEEL)]),
					p(box(0.14, 0.04, 0.07, 0, 0.06, 0), ORANGE),
					p(box(0.07, 0.05, 0.075, 0.02, 0.105, 0), WINDOW),
					p(box(0.08, 0.01, 0.08, 0.02, 0.135, 0), ORANGE),
					p(box(0.02, 0.012, 0.02, 0.02, 0.146, 0), LAMP),
					p(box(0.012, 0.04, 0.09, 0.09, 0.03, 0), STEEL),
				],
				0.04,
				0.38,
				-0.3,
			),
			p(post(0.008, 0.9, m.x, 0.45, m.z, 4), STEEL),
			...[0.6, 0.75, 0.88].map((y) => p(box(0.12 - (y - 0.6) * 0.25, 0.006, 0.006, m.x, y, m.z), STEEL)),
			p(box(0.02, 0.014, 0.02, m.x, 0.91, m.z), LAMP),
			...[-1, 1].map((side) => p(beam([m.x, 0.7, m.z], [m.x + side * 0.2, 0, m.z - 0.08], 0.004), DARK)),
			drift(0.62, -0.2, 0.8),
		);
	}
	if (level >= 3) {
		const [ox, oz] = [0.32, 0.56];
		parts.push(
			// A third module, an observatory dome on legs, and more drums.
			...at(pod(YELLOW), -0.46, -0.1, TURN),
			p(box(0.14, 0.09, 0.08, -0.31, 0.17, -0.28), TRIM),
			p(box(0.14, 0.012, 0.09, -0.31, 0.222, -0.28), SNOW),
			...[0, 1, 2].map((n) => p(box(0.012, 0.12, 0.012, ox + 0.07 * Math.cos(n * 2.09), 0.06, oz + 0.07 * Math.sin(n * 2.09)), STEEL)),
			p(post(0.1, 0.07, ox, 0.155, oz, 8), TEAL),
			p(dome(0.1, ox, 0.19, oz, 8), WHITE),
			p(new THREE.BoxGeometry(0.03, 0.012, 0.1).rotateX(-0.8).translate(ox, 0.265, oz + 0.05), DARK),
			...[BLUE, RED, RED].flatMap((tint, n) => drum(0.56 + (n % 2) * 0.04, 0.16 + n * 0.055, tint)),
			drift(-0.2, 0.62, 0.8),
		);
	}
	return parts;
};

/** One drone: a body on skids, four arms and rotors, a parcel slung under it, a light. */
const droneParts = (): Part[] => [
	p(box(0.09, 0.03, 0.07, 0, 0, 0), DARK),
	p(box(0.05, 0.016, 0.05, 0, 0.022, 0), YELLOW),
	...[
		[-1, -1],
		[1, -1],
		[-1, 1],
		[1, 1],
	].flatMap(([x, z]) => [
		p(beam([0, 0.004, 0], [(x as number) * 0.1, 0.012, (z as number) * 0.1], 0.012), STEEL),
		p(post(0.012, 0.02, (x as number) * 0.1, 0.02, (z as number) * 0.1, 5), DARK),
		p(post(0.05, 0.005, (x as number) * 0.1, 0.033, (z as number) * 0.1, 6), WHITE),
	]),
	...[-0.03, 0.03].flatMap((z) => [p(box(0.1, 0.006, 0.006, 0, -0.04, z), STEEL), p(box(0.006, 0.03, 0.006, -0.03, -0.027, z), STEEL), p(box(0.006, 0.03, 0.006, 0.03, -0.027, z), STEEL)]),
	p(box(0.045, 0.035, 0.045, 0, -0.07, 0), CARD),
	p(box(0.004, 0.03, 0.004, 0, -0.04, 0), DARK),
	p(blob(0.016, 0.05, -0.006, 0), LAMP),
];

/** Builds some climates sell and others do not: kept as their own names so the list stands whether or not the rules have them yet. */
/** A market: stalls under striped awnings round a paved square, a clock post, and at its largest a covered hall. */
const market = (level: number): Part[] => {
	const AWNINGS: readonly Rgb[] = [RED, TEAL, YELLOW, BLUE, ORANGE];
	const stall = (x: number, z: number, turn: number, n: number): Part[] => {
		const tint = AWNINGS[n % AWNINGS.length] as Rgb;
		return [
			...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.012, 0.17, 0.012, sx * 0.1, 0.085, sz * 0.07), WOOD))),
			...[-2, -1, 0, 1, 2].map((k) => p(new THREE.BoxGeometry(0.048, 0.01, 0.2).rotateX(0.32).translate(k * 0.048, 0.185, 0.01), k % 2 ? TRIM : tint)),
			p(box(0.22, 0.07, 0.07, 0, 0.035, 0.05), WOOD),
			p(box(0.23, 0.01, 0.08, 0, 0.074, 0.05), TRIM),
			...[-0.07, 0, 0.07].map((k, m) => p(blob(0.018, k, 0.09, 0.05, [1, 0.8, 1], 6, 4), [ORANGE, LEAF, RED][(m + n) % 3] as Rgb)),
			...crate(-0.02, 0, -0.07, [WOOD, BLUE, TEAL][n % 3] as Rgb, 0.09, 0.3),
		].map((g) => g.rotateY(turn).translate(x, 0, z));
	};
	const count = [3, 5, 6][level - 1] ?? 3;
	const parts: Part[] = [p(post(0.62, 0.012, 0, 0.006, 0, 6), SAND), p(post(0.3, 0.014, 0, 0.007, 0, 12), STONE)];
	for (let n = 0; n < count; n++) {
		const a = (n / count) * Math.PI * 2 + 0.4;
		parts.push(...stall(0.46 * Math.cos(a), 0.46 * Math.sin(a), Math.PI / 2 - a, n));
	}
	// The clock post in the middle of the square, with a lamp; a bench or two; barrels.
	parts.push(p(box(0.03, 0.3, 0.03, 0, 0.15, 0), DARK), p(box(0.07, 0.07, 0.04, 0, 0.32, 0), TRIM), p(box(0.03, 0.03, 0.03, 0, 0.37, 0), LAMP), ...barrel(0.14, -0.1), ...barrel(-0.15, 0.08, BLUE));
	if (level >= 2) parts.push(...tree(-0.02, -0.2, 0.7), p(box(0.14, 0.02, 0.04, 0.16, 0.035, 0.12), WOOD), p(box(0.14, 0.02, 0.04, -0.14, 0.035, -0.14), WOOD));
	if (level >= 3) {
		// The covered hall: a tiled roof on posts over the middle of the square.
		parts.push(...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.022, 0.3, 0.022, sx * 0.19, 0.15, sz * 0.14), TRIM))), ...pitched(0.46, 0.34, 0.12, 0, 0.3, 0, TILE, TRIM, 0.04).map((g) => g.translate(0, 0, 0)));
	}
	return parts;
};
/**
 * A greenhouse as growers at sea build them: a Venlo glasshouse of narrow spans, each with its own glass ridge, the roof
 * vents along the ridges propped open, gutters between the spans on slim posts. Inside, raised channels of greens grow
 * in running water. The cooling is a seawater greenhouse's: brown cardboard pads along one side kept wet with seawater,
 * the fans in the other side drawing air through them. A reverse-osmosis skid makes fresh water for the tank.
 */
const greenhouse = (level: number): Part[] => {
	const RISE = 0.06;
	/**
	 * A roof vent hinged on a ridge at (x, y, z), on the `side` (±1 in x) of a span `sw` across: a sash of glass in its
	 * frame, swung up off the roof, the dark gap it has opened in the glass under it, and the stay holding it open.
	 */
	const vent = (x: number, y: number, z: number, sw: number, side: number): Part[] => {
		const slope = Math.atan2(RISE, sw / 2);
		const [len, wide] = [sw * 0.3, 0.085];
		const lift = 0.95 - slope;
		const sash = (g: THREE.BufferGeometry) => g.rotateZ(side * lift).translate(x, y, z);
		const [ex, ey] = [side * len * Math.cos(lift), len * Math.sin(lift)];
		return [
			p(new THREE.BoxGeometry(len, 0.002, wide).translate((side * len) / 2, 0.002, 0).rotateZ(-side * slope).translate(x, y, z), shade(GLASS, 0.42)),
			p(sash(new THREE.BoxGeometry(len, 0.003, wide - 0.008).translate((side * len) / 2, 0, 0)), [0.74, 0.9, 0.92]),
			...[-1, 1].map((k) => p(sash(new THREE.BoxGeometry(len, 0.007, 0.006).translate((side * len) / 2, 0.001, (k * wide) / 2)), TRIM)),
			p(sash(new THREE.BoxGeometry(0.007, 0.007, wide).translate(side * len, 0.001, 0)), TRIM),
			p(beam([x + ex * 0.8, y + ey * 0.8, z], [x + ex * 0.8, y - Math.abs(ex * 0.8) * Math.tan(slope) - 0.002, z], 0.004), DARK),
		];
	};
	/** A glasshouse of `spans` spans across x, ridges along z, centred on (x, z). */
	const venlo = (x: number, z: number, w: number, d: number, h: number, spans: number): Part[] => {
		const sw = w / spans;
		const parts: Part[] = [
			p(box(w + 0.03, 0.02, d + 0.03, x, 0.01, z), STONE),
			// A low wall all round; above it the glass is clear, drawn as its glazing bars, so the crop shows through.
			...[-1, 1].map((sz) => p(box(w, 0.05, 0.016, x, 0.045, z + (sz * d) / 2), STONE)),
			...[-1, 1].map((sx) => p(box(0.016, 0.05, d, x + (sx * w) / 2, 0.045, z), STONE)),
			...[-1, 1].map((sz) => p(box(w, 0.008, 0.01, x, 0.02 + h * 0.6, z + (sz * d) / 2), TRIM)),
			// The evaporator pads along the -x side with the trough that wets them, and the fans in the +x side.
			p(box(0.014, h * 0.62, d - 0.03, x - w / 2 - 0.004, 0.07 + h * 0.31 - 0.02, z), CARD),
			p(box(0.03, 0.02, d, x - w / 2 - 0.012, 0.07 + h * 0.62 - 0.01, z), STEEL),
			...Array.from({ length: Math.max(1, Math.round(d / 0.12)) }, (_, n, all = Math.max(1, Math.round(d / 0.12))) => {
				const fz = z - d / 2 + ((n + 0.5) * d) / all;
				return [p(box(0.024, 0.08, 0.08, x + w / 2 + 0.006, 0.11, fz), STEEL), p(box(0.026, 0.062, 0.062, x + w / 2 + 0.008, 0.11, fz), DARK), p(box(0.028, 0.008, 0.07, x + w / 2 + 0.008, 0.11, fz), STEEL)];
			}).flat(),
			// The frame: corner posts, the eaves, and the gutters between spans on their posts.
			...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.014, h + 0.02, 0.014, x + (sx * w) / 2, h / 2 + 0.01, z + (sz * d) / 2), TRIM))),
			...[-1, 1].map((sz) => p(box(w + 0.02, 0.012, 0.012, x, h + 0.02, z + (sz * d) / 2), TRIM)),
			...Array.from({ length: spans + 1 }, (_, n) => [p(box(0.022, 0.014, d + 0.03, x - w / 2 + n * sw, h + 0.024, z), TRIM), ...[-1, 1].map((sz) => p(box(0.01, h, 0.01, x - w / 2 + n * sw, h / 2 + 0.02, z + (sz * d) / 2 + sz * 0.002), TRIM))]).flat(),
		];
		for (let n = 0; n < spans; n++) {
			const cx = x - w / 2 + (n + 0.5) * sw;
			// The span's glass roof and its ridge, and along the ridge its vents, hinged there and propped open on
			// alternate sides of it (see `vent`).
			parts.push(p(gable(sw, RISE, d, cx, h + 0.02, z), GLASS), p(box(0.012, 0.012, d + 0.01, cx, h + 0.02 + RISE + 0.004, z), TRIM));
			const vents = Math.max(2, Math.round(d / 0.15));
			for (let k = 0; k < vents; k++) parts.push(...vent(cx, h + 0.02 + RISE + 0.006, z - d / 2 + ((k + 0.5) * d) / vents, sw, (n + k) % 2 ? 1 : -1));
			// A channel of greens under each span.
			parts.push(p(box(sw * 0.5, 0.05, d * 0.82, cx, 0.045, z), WHITE), p(box(sw * 0.44, 0.035, d * 0.78, cx, 0.085, z), n % 2 ? LEAF : LEAF2));
		}
		// The door in the near gable end.
		parts.push(p(box(0.08, 0.15, 0.01, x + w / 2 - sw / 2, 0.095, z + d / 2 + 0.012), TRIM), p(box(0.064, 0.14, 0.012, x + w / 2 - sw / 2, 0.09, z + d / 2 + 0.014), [0.4, 0.62, 0.66]));
		return parts;
	};
	/** The reverse-osmosis skid: pressure vessels racked on a frame, its pump, and a pipe to the tank. */
	const skid = (x: number, z: number): Part[] => [
		p(box(0.2, 0.012, 0.09, x, 0.006, z), STEEL),
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.01, 0.12, 0.01, x + sx * 0.09, 0.06, z + sz * 0.035), STEEL))),
		...[0.05, 0.1].flatMap((y) => [-0.02, 0.02].map((dz) => p(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 6).rotateZ(TURN).translate(x, y, z + dz), WHITE))),
		p(post(0.022, 0.05, x - 0.06, 0.04, z + 0.07, 8), BLUE),
		p(box(0.04, 0.03, 0.03, x - 0.02, 0.025, z + 0.07), DARK),
	];
	const parts: Part[] = level >= 3 ? [...venlo(0, -0.15, 1.0, 0.56, 0.2, 5), ...venlo(-0.22, 0.32, 0.48, 0.22, 0.16, 2)] : level === 2 ? venlo(0, -0.12, 0.9, 0.52, 0.18, 5) : venlo(0, -0.08, 0.8, 0.44, 0.17, 4);
	// The water tank on its stand, the skid that fills it, a barrow of pots.
	const [tx, tz] = level >= 2 ? [0.44, 0.32] : [0.4, 0.36];
	parts.push(...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.012, 0.16, 0.012, tx + sx * 0.05, 0.08, tz + sz * 0.05), STEEL))), p(post(0.075, 0.12, tx, 0.22, tz, 10), BLUE), p(post(0.08, 0.012, tx, 0.286, tz, 10), STEEL));
	if (level >= 2) parts.push(...skid(0.17, 0.34), p(beam([0.27, 0.1, 0.34], [tx - 0.06, 0.2, tz], 0.01), STEEL));
	else
		parts.push(
			// A plant trolley of potted seedlings, its handle to the glasshouse, and a few pots set down beside it.
			...at(
				[
					p(box(0.14, 0.008, 0.08, 0, 0.03, 0), STEEL),
					p(box(0.14, 0.006, 0.08, 0, 0.085, 0), STEEL),
					...[-1, 1].flatMap((kx) => [-1, 1].map((kz) => p(box(0.008, 0.09, 0.008, kx * 0.066, 0.045, kz * 0.036), STEEL))),
					...[-1, 1].flatMap((kx) => [-1, 1].map((kz) => p(wheel(0.009, 0.006, kx * 0.06, 0.009, kz * 0.036, 6), DARK))),
					p(box(0.008, 0.06, 0.08, -0.074, 0.12, 0), STEEL),
					...[-0.045, -0.015, 0.015, 0.045].flatMap((x) => [-0.02, 0.02].flatMap((z, n) => [p(taper(0.012, 0.009, 0.018, x, 0.098, z, 6), TILE), p(blob(0.012, x, 0.114, z, [1, 0.8, 1], 5, 3), n ? LEAF2 : LEAF)])),
				],
				-0.4,
				0.36,
				0.3,
			),
			...[-0.27, -0.24, -0.255].flatMap((x, n) => [p(taper(0.014, 0.01, 0.022, x, 0.011, 0.4 + (n === 2 ? 0.03 : 0), 6), TILE), p(blob(0.016, x, 0.03, 0.4 + (n === 2 ? 0.03 : 0), [1, 0.9, 1], 5, 3), n ? LEAF : LEAF2)]),
		);
	return parts;
};
/**
 * A tidal generator as a floating wave plant really is one: oscillating water columns. Under each concrete chamber roof
 * the sea rises and falls in a well open below the deck, pushing air up a neck, through a butterfly valve, round an elbow
 * and through a Wells turbine whose blades turn the same way whichever way the air goes, and out of a bellmouth over
 * the side. Cables in a tray run to a converter house and a fenced transformer; at the top level a gantry hoist lifts a
 * turbine out for overhaul.
 */
const tidal = (level: number): Part[] => {
	const CONCRETE: Rgb = [0.62, 0.63, 0.62];
	const CASING: Rgb = [0.22, 0.42, 0.56];
	const Y = 0.2;
	/** One column: its chamber roof at (x, z), the air leaving toward +x. */
	const column = (x: number, z: number): Part[] => [
		// The chamber roof, a hatch with its handle, and a relief valve.
		p(box(0.3, 0.05, 0.24, x, 0.025, z), CONCRETE),
		p(box(0.31, 0.012, 0.25, x, 0.056, z), shade(CONCRETE, 0.82)),
		p(box(0.08, 0.01, 0.08, x - 0.08, 0.066, z + 0.06), STEEL),
		p(box(0.03, 0.006, 0.006, x - 0.08, 0.074, z + 0.035), YELLOW),
		p(post(0.014, 0.07, x - 0.09, 0.095, z - 0.07, 6), STEEL),
		p(post(0.026, 0.016, x - 0.09, 0.136, z - 0.07, 6), RED),
		// The neck up from the chamber, its flanges and the butterfly valve with its actuator.
		p(post(0.05, Y - 0.06, x, 0.06 + (Y - 0.06) / 2, z, 8), CASING),
		...[0.075, 0.13].map((y) => p(post(0.06, 0.012, x, y, z, 8), DARK)),
		p(box(0.05, 0.04, 0.04, x, 0.13, z - 0.075), YELLOW),
		// The elbow, then the turbine duct along x: a wider casing round the rotor, the generator in it, the bellmouth.
		p(blob(0.052, x, Y, z, [1, 1, 1], 8, 4), CASING),
		p(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8).rotateZ(TURN).translate(x + 0.05, Y, z), CASING),
		p(new THREE.CylinderGeometry(0.068, 0.068, 0.12, 10).rotateZ(TURN).translate(x + 0.16, Y, z), CASING),
		...[0.1, 0.22].map((dx) => p(new THREE.CylinderGeometry(0.076, 0.076, 0.012, 10).rotateZ(TURN).translate(x + dx, Y, z), DARK)),
		p(box(0.06, 0.04, 0.05, x + 0.16, Y + 0.085, z), DARK),
		p(box(0.012, 0.02, 0.012, x + 0.18, Y + 0.112, z + 0.015), YELLOW),
		p(new THREE.CylinderGeometry(0.09, 0.055, 0.07, 10, 1, true).rotateZ(TURN).translate(x + 0.255, Y, z), CASING),
		p(new THREE.ConeGeometry(0.032, 0.06, 6).rotateZ(-TURN).translate(x + 0.25, Y, z), DARK),
		// The duct's saddles on the chamber roof.
		...[0.1, 0.22].map((dx) => p(box(0.03, Y - 0.12, 0.08, x + dx, 0.06 + (Y - 0.12) / 2, z), STEEL)),
	];
	const zs = [[0], [-0.24, 0.24], [-0.4, 0, 0.4]][level - 1] ?? [0];
	const x0 = level >= 3 ? 0.12 : 0.22;
	const parts: Part[] = zs.flatMap((z) => column(x0, z));
	// A cable tray from each column back to the switch gear.
	const tx = -0.52;
	const spine = x0 - 0.2;
	parts.push(
		p(box(0.04, 0.014, Math.max(...zs) - Math.min(...zs) + 0.04, spine, 0.007, (Math.max(...zs) + Math.min(...zs)) / 2), STEEL),
		...zs.map((z) => p(box(0.07, 0.014, 0.04, spine + 0.035, 0.007, z), STEEL)),
		p(box(spine - tx - 0.1, 0.014, 0.04, (spine + tx + 0.1) / 2, 0.007, 0), STEEL),
	);
	// The transformer, fenced, with bushings on its lid and cooling fins down its side.
	parts.push(
		p(box(0.16, 0.16, 0.2, tx, 0.1, 0), [0.5, 0.56, 0.52]),
		p(box(0.18, 0.02, 0.22, tx, 0.01, 0), STONE),
		p(box(0.17, 0.012, 0.21, tx, 0.186, 0), DARK),
		...[-0.06, 0, 0.06].map((z) => p(post(0.01, 0.06, tx, 0.22, z, 6), BRICK)),
		...[-0.06, 0, 0.06].map((z) => p(blob(0.012, tx, 0.255, z), TRIM)),
		...[-0.06, -0.02, 0.02, 0.06].map((z) => p(box(0.03, 0.12, 0.008, tx + 0.095, 0.09, z), shade([0.5, 0.56, 0.52], 0.8))),
		...fence(tx - 0.13, -0.17, tx - 0.13, 0.17, 0.08, YELLOW, 0.085, 2),
		...fence(tx - 0.13, -0.17, tx + 0.13, -0.17, 0.08, YELLOW, 0.085, 2),
		...fence(tx - 0.13, 0.17, tx + 0.13, 0.17, 0.08, YELLOW, 0.085, 2),
		p(box(0.05, 0.05, 0.006, tx, 0.05, 0.174), YELLOW),
	);
	if (level >= 2) {
		// The converter house: the turbines' power made fit for the grid, its door and its air vents.
		const [cx, cz] = [-0.32, -0.4];
		parts.push(
			p(box(0.26, 0.17, 0.14, cx, 0.095, cz), WHITE),
			p(box(0.28, 0.016, 0.16, cx, 0.188, cz), STEEL),
			p(box(0.27, 0.012, 0.15, cx, 0.006, cz), STONE),
			p(box(0.06, 0.13, 0.01, cx + 0.07, 0.075, cz + 0.071), BLUE),
			...[-0.09, -0.03].map((dx) => p(box(0.04, 0.05, 0.01, cx + dx, 0.12, cz + 0.071), DARK)),
			p(box(0.05, 0.03, 0.05, cx - 0.06, 0.21, cz), STEEL),
		);
	}
	if (level >= 3) {
		// A gantry over the turbines on two portal frames, its hoist trolley and hook.
		const [gx0, gx1] = [0.02, 0.34];
		const span = 0.56;
		parts.push(
			...[-span, span].flatMap((z) => [p(box(0.024, 0.44, 0.024, gx0, 0.22, z), YELLOW), p(box(0.024, 0.44, 0.024, gx1, 0.22, z), YELLOW), p(box(gx1 - gx0 + 0.03, 0.03, 0.03, (gx0 + gx1) / 2, 0.44, z), YELLOW), p(box(0.06, 0.012, 0.06, gx0, 0.006, z), DARK), p(box(0.06, 0.012, 0.06, gx1, 0.006, z), DARK)]),
			p(box(0.03, 0.04, span * 2 + 0.03, (gx0 + gx1) / 2, 0.475, 0), YELLOW),
			p(box(0.06, 0.04, 0.07, (gx0 + gx1) / 2, 0.44, 0.22), DARK),
			p(box(0.004, 0.12, 0.004, (gx0 + gx1) / 2, 0.36, 0.22), DARK),
			p(box(0.024, 0.02, 0.012, (gx0 + gx1) / 2, 0.295, 0.22), RED),
			...lampPost(-0.5, 0.42, 0.34),
		);
	}
	return parts;
};
type ClimateBuild = "aquarium" | "wind" | "lighthouse" | "station";
const DRAWN: Record<BuildId | ClimateBuild, (level: number) => Part[]> = { house, grass, fish, farm, mine, port, comms, drones, hall, school, clinic, solar, factory, street, dock, aquarium, wind, lighthouse, station, market, greenhouse, tidal };
/** The highest level each build is drawn at as a model of its own; above that a building gains a storey a level. */
const DRAWN_TO = 3;
/**
 * Where each kind of building takes another storey: everything above `from` is lifted by `storey`, the walls between
 * stretch, and what lies wholly within the storey under the cut (its windows, a ledge, a balcony) is drawn again in
 * the new one. Builds not listed (a farm, a park, a crane) are as tall at every level.
 */
const STOREYS: Partial<Record<BuildId | ClimateBuild, { from: number; storey: number }>> = {
	house: { from: 0.56, storey: 0.24 },
	hall: { from: 0.5, storey: 0.24 },
	school: { from: 0.42, storey: 0.22 },
	clinic: { from: 0.42, storey: 0.22 },
	factory: { from: 0.4, storey: 0.22 },
	aquarium: { from: 0.34, storey: 0.2 },
	station: { from: 0.36, storey: 0.2 },
	comms: { from: 0.3, storey: 0.2 },
	lighthouse: { from: 0.9, storey: 0.3 },
};
type Footprint = { x0: number; x1: number; z0: number; z1: number };
/** The building's own walls where the cut crosses them: wide, tall faces. A lamp post, a tree or a flagpole beside it is not part of it. */
const footprintAt = (parts: Part[], from: number, storey: number): Footprint => {
	const fp = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
	for (const g of parts) {
		const at = g.getAttribute("position");
		for (let i = 0; i + 2 < at.count; i += 3) {
			const [xs, ys, zs] = [[at.getX(i), at.getX(i + 1), at.getX(i + 2)], [at.getY(i), at.getY(i + 1), at.getY(i + 2)], [at.getZ(i), at.getZ(i + 1), at.getZ(i + 2)]];
			if (Math.min(...ys) >= from || Math.max(...ys) <= from) continue;
			if (Math.max(...ys) - Math.min(...ys) < storey || Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) < 0.16) continue;
			[fp.x0, fp.x1, fp.z0, fp.z1] = [Math.min(fp.x0, ...xs), Math.max(fp.x1, ...xs), Math.min(fp.z0, ...zs), Math.max(fp.z1, ...zs)];
		}
	}
	return { x0: fp.x0 - 0.07, x1: fp.x1 + 0.07, z0: fp.z0 - 0.07, z1: fp.z1 + 0.07 };
};
const storeyed = (g: Part, extra: number, from: number, storey: number, fp: Footprint): Part => {
	const within = (i: number) => {
		const [x, z] = [g.getAttribute("position").getX(i), g.getAttribute("position").getZ(i)];
		return x >= fp.x0 && x <= fp.x1 && z >= fp.z0 && z <= fp.z1;
	};
	const names = Object.keys(g.attributes);
	const out: Record<string, number[]> = Object.fromEntries(names.map((name) => [name, []]));
	const at = g.getAttribute("position");
	const push = (i: number, lift: number) => {
		for (const name of names) {
			const a = g.getAttribute(name);
			for (let k = 0; k < a.itemSize; k++) (out[name] as number[]).push(a.getComponent(i, k) + (name === "position" && k === 1 ? lift : 0));
		}
	};
	const rise = extra * storey;
	for (let i = 0; i + 2 < at.count; i += 3) {
		const ys = [at.getY(i), at.getY(i + 1), at.getY(i + 2)];
		// Only the building rises: what stands beside it (a tree, a lamp) stays as it was.
		const part = within(i) && within(i + 1) && within(i + 2);
		for (let k = 0; k < 3; k++) push(i + k, part && (ys[k] as number) >= from ? rise : 0);
		if (!part) continue;
		// Wholly within the storey under the cut, and not flat on its floor or ceiling: drawn again in each new storey.
		const [low, high] = [Math.min(...ys), Math.max(...ys)];
		if (low >= from - storey + 0.004 && high <= from - 0.004) for (let n = 1; n <= extra; n++) for (let k = 0; k < 3; k++) push(i + k, n * storey);
	}
	const made = new THREE.BufferGeometry();
	for (const name of names) made.setAttribute(name, new THREE.Float32BufferAttribute(out[name] as number[], g.getAttribute(name).itemSize));
	g.dispose();
	return made;
};
const MAKERS = Object.fromEntries(
	(Object.keys(DRAWN) as (BuildId | ClimateBuild)[]).map((build) => [
		build,
		(level: number): Part[] => {
			const parts = DRAWN[build](Math.min(level, DRAWN_TO));
			const tall = STOREYS[build];
			if (!tall || level <= DRAWN_TO) return parts;
			const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
			const fp = footprintAt(flat, tall.from, tall.storey);
			return flat.map((g) => storeyed(g, level - DRAWN_TO, tall.from, tall.storey, fp));
		},
	]),
) as Record<BuildId | ClimateBuild, (level: number) => Part[]>;
/** A build's model at a level, as loose pieces newly made: for a picture of it (thumbs.ts). Null for what has no model of its own. */
export const buildParts = (build: string, level = 1): Part[] | null => (build in MAKERS ? MAKERS[build as BuildId | ClimateBuild](level) : null);
const RISE = 0.8;

/** What joins two neighbouring decks: lawn between parks, road between streets, a path from a street to a door. */
export type LinkKind = "lawn" | "road" | "path";
/** A pontoon lying across a walkway laid along x, and the frame that carries the walkway on it. */
const pontoon = (x: number, r: number, w: number): Part[] => [
	p(new THREE.CylinderGeometry(r, r, w, 8).rotateX(TURN).translate(x, -0.39 + r, 0), FLOAT),
	p(new THREE.CylinderGeometry(r + 0.006, r + 0.006, 0.05, 8).rotateX(TURN).translate(x, -0.39 + r, w / 2 - 0.06), shade(FLOAT, 0.7)),
	p(new THREE.CylinderGeometry(r + 0.006, r + 0.006, 0.05, 8).rotateX(TURN).translate(x, -0.39 + r, -w / 2 + 0.06), shade(FLOAT, 0.7)),
	p(box(0.05, 0.4 - 2 * r, w * 0.8, x, -0.2 + r - 0.01, 0), DARK),
];
const LINKS: Record<LinkKind, () => Part[]> = {
	// Laid along x, centred between the two decks: mown grass, a gravel walk between stone edges and clipped hedges, flowers, a low light each side.
	lawn: () => [
		p(box(0.62, 0.035, 0.86, 0, 0.018), [0.26, 0.42, 0.18]),
		...[-0.32, -0.16, 0.16, 0.32].map((z, n) => p(patch([[-0.31, z - 0.04], [0.31, z - 0.04], [0.31, z + 0.04], [-0.31, z + 0.04]], 0.038), n % 2 ? [0.3, 0.47, 0.2] : [0.23, 0.39, 0.17])),
		...[0, 1, 2, 3].map((n) => p(patch([[-0.31 + n * 0.155, -0.07], [-0.155 + n * 0.155, -0.07], [-0.155 + n * 0.155, 0.07], [-0.31 + n * 0.155, 0.07]], 0.039), n % 2 ? GRAVEL : GRAVEL2)),
		...[-0.078, 0.078].map((z) => p(box(0.62, 0.012, 0.016, 0, 0.042, z), STONE)),
		...[-0.3, 0.3].flatMap((z) => [p(box(0.5, 0.07, 0.06, 0, 0.065, z), LEAF), p(blob(0.05, -0.25, 0.095, z), LEAF2), p(blob(0.05, 0.25, 0.095, z), LEAF2), ...flowers(-0.2, z * 0.68, 4, 0.13, 0, z > 0 ? 0 : 2, 0.03)]),
		...[-0.12, 0.12].flatMap((z) => [p(box(0.016, 0.06, 0.016, 0, 0.065, z), DARK), p(box(0.024, 0.02, 0.024, 0, 0.105, z), LAMP)]),
	],
	// The promenade between two hubs, as wide as their edges so a run of streets is one walk: paving inside kerbs,
	// railings down both sides, a lamp, a bench with its back to the rail, and the pontoons that carry it.
	road: () => {
		const [L, W, top] = [0.7, HUB, 0.03];
		return [
			p(box(L, 0.05, W, 0, top - 0.025), KERB),
			...Array.from({ length: 7 }, (_, n) => p(patch([[-L / 2 + (n * L) / 7, -W / 2 + 0.06], [-L / 2 + ((n + 1) * L) / 7, -W / 2 + 0.06], [-L / 2 + ((n + 1) * L) / 7, W / 2 - 0.06], [-L / 2 + (n * L) / 7, W / 2 - 0.06]], top + 0.003), n % 2 ? SAND2 : SAND)),
			// A line of set stones down the middle.
			...[-0.25, -0.083, 0.083, 0.25].map((x) => p(patch([[x - 0.035, 0], [x, -0.022], [x + 0.035, 0], [x, 0.022]], top + 0.006), TEAL)),
			...[-1, 1].flatMap((side) => [p(box(L, 0.02, 0.05, 0, top + 0.01, side * (W / 2 - 0.03)), STONE), ...fence(-L / 2, side * (W / 2 - 0.02), L / 2, side * (W / 2 - 0.02), 0.075, TRIM, L / 3, 2, top + 0.02)]),
			...at(standard(0, 0, 0, 0.3), 0.12, -W / 2 + 0.04, 0, top + 0.02),
			...at(bench(), -0.08, W / 2 - 0.075, Math.PI, top),
			...planter(0.15, W / 2 - 0.09, 2, top),
			p(box(L, 0.03, W - 0.1, 0, top - 0.065), DARK),
			...pontoon(-0.18, 0.13, W - 0.04),
			...pontoon(0.18, 0.13, W - 0.04),
		];
	},
	// A gangway from a hub onto a deck, drawn from the hub's middle with the deck out along +x so that it rides with the
	// hub and is level with its paving: planks between stringers, a rope rail each side, a pontoon under the span, and
	// a hinged flap down onto the deck at the far end, which takes up whatever the two are doing in the swell.
	path: () => {
		const [x0, x1, W, top] = [HUB * 0.866 - 0.02, 0.9, 0.3, 0.03];
		const [L, mid] = [x1 - x0, (x0 + x1) / 2];
		return [
			p(box(L, 0.035, W, mid, top - 0.0175), TRUNK),
			...Array.from({ length: 6 }, (_, n) => p(patch([[x0 + (n * L) / 6, -W / 2 + 0.02], [x0 + ((n + 1) * L) / 6, -W / 2 + 0.02], [x0 + ((n + 1) * L) / 6, W / 2 - 0.02], [x0 + (n * L) / 6, W / 2 - 0.02]], top + 0.003), n % 2 ? PLANK : WOOD)),
			p(new THREE.BoxGeometry(0.102, 0.01, W - 0.03).rotateZ(-Math.atan2(top + 0.025, 0.085)).translate(x1 + 0.042, top / 2 - 0.0125, 0), STEEL),
			...[-1, 1].flatMap((side) => [
				p(box(L, 0.014, 0.02, mid, top + 0.007, side * (W / 2 - 0.01)), TRUNK),
				...[x0 + 0.04, mid, x1 - 0.01].map((x) => p(box(0.016, 0.09, 0.016, x, top + 0.045, side * (W / 2 - 0.01)), TRUNK)),
				p(beam([x0 + 0.04, top + 0.08, side * (W / 2 - 0.01)], [mid, top + 0.066, side * (W / 2 - 0.01)], 0.006), ROPE),
				p(beam([mid, top + 0.066, side * (W / 2 - 0.01)], [x1 - 0.01, top + 0.08, side * (W / 2 - 0.01)], 0.006), ROPE),
			]),
			...pontoon(mid, 0.1, W - 0.02),
		];
	},
};

/** What lies across one flat edge of a deck. */
export type Side = "water" | "deck" | "street" | "park";
/**
 * Where the gangway comes aboard from the deck next door (the game lays one across every seam, 0.15 wide): the rail
 * carried in from each corner to a capped post either side of it, a sill under the gangway's foot, and below the
 * deck's edge its half of the coupling that holds the two hulls together.
 */
const GATE = 0.118;
const gate = (tint: Rgb, z = 0.8): Part[] => [
	...[-1, 1].flatMap((side) => [
		...fence(side * z * T30, z, side * GATE, z, 0.075, tint, 0.18, 2),
		p(box(z * T30 - GATE, 0.012, 0.016, (side * (z * T30 + GATE)) / 2, 0.006, z), shade(tint, 0.7)),
		p(box(0.024, 0.092, 0.024, side * GATE, 0.046, z), tint),
		p(box(0.032, 0.012, 0.032, side * GATE, 0.098, z), DARK),
	]),
	p(box(0.2, 0.005, 0.07, 0, 0.0035, 0.792), STEEL),
	...[-1, 1].map((side) => p(patch([[side * 0.1, 0.757], [side * 0.082, 0.757], [side * 0.082, 0.827], [side * 0.1, 0.827]], 0.0065), YELLOW)),
	...hitch(),
];
/** A deck's half of the coupling under a seam, turned to lie across the edge this piece is drawn for. */
const hitch = (): Part[] => couplingHalf().map((g) => g.rotateY(-TURN).translate(0, 0, 0.866));
/** A railing along an edge at `z`, from one corner to the other or between two points, on a toe board. */
const rail = (z: number, tint: Rgb, from = -z * T30, to = z * T30, posts = 4): Part[] => [...fence(from, z, to, z, 0.075, tint, (to - from) / posts, 2), p(box(to - from, 0.012, 0.016, (from + to) / 2, 0.006, z), shade(tint, 0.7))];
/** Where a gangway crosses an edge's rail: from one point along it to another, as the rail is drawn (looking out along +z, the edge along x). */
export type Gap = readonly [number, number];
/** How far out from a deck's middle the rail round its rim stands. */
export const RAIL_OUT = 0.8;
/** How far along the rail from the middle of its edge to either corner. */
export const RAIL_HALF = RAIL_OUT * T30;
/** What is left of an edge from `from` to `to` with the gaps taken out of it: the stretches still to be railed. */
const ungapped = (from: number, to: number, gaps: readonly Gap[]) => {
	const runs: [number, number][] = [];
	let at = from;
	for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) {
		if (a > at) runs.push([at, Math.min(a, to)]);
		at = Math.max(at, b);
	}
	if (at < to) runs.push([at, to]);
	return runs.filter(([a, b]) => b - a > 0.02);
};
/** A rail round a deck's rim, open where a gangway crosses it: each stretch left ends on a post. */
const railed = (tint: Rgb, gaps: readonly Gap[] = []): Part[] => {
	if (!gaps.length) return rail(RAIL_OUT, tint);
	return ungapped(-RAIL_HALF, RAIL_HALF, gaps).flatMap(([a, b]) => rail(RAIL_OUT, tint, a, b, Math.max(1, Math.round((4 * (b - a)) / (2 * RAIL_HALF)))));
};
/** Whether a point along an edge is in one of its gaps, or within `room` of one. */
const gapped = (x: number, gaps: readonly Gap[], room = 0) => gaps.some(([a, b]) => x > a - room && x < b + room);
const WALK = [0.665, 0.815] as const;
/**
 * What a deck wears along one edge, by what the deck is and what lies across that edge. Each is drawn looking out
 * along +z with the edge along x, and stays under about 150 triangles: every deck in town wears six of them.
 */
const DRESS: Record<string, (gaps?: readonly Gap[]) => Part[]> = {
	// A built deck: a paved walk round its rim. Railed against open water,
	"yard-water": (gaps = []) => [...band(...WALK, 6, [SAND, SAND2]), ...railed(TRIM, gaps)],
	// here and there with a lamp on the rail,
	"yard-lamp": (gaps = []) => [...band(...WALK, 6, [SAND, SAND2]), ...railed(TRIM, gaps), ...(gapped(RAIL_HALF * 0.5, gaps, 0.03) ? [] : standard(RAIL_HALF * 0.5, RAIL_OUT))],
	// open to the deck next door across a plate, with a planter by it,
	"yard-deck": () => [...band(...WALK, 6, [SAND, SAND2]), ...gate(TRIM), ...planter(0.37, 0.72, 1)],
	// and gated where a path comes in from the street: a lit post each side, and rail out to the corners.
	"yard-street": () => [
		...band(...WALK, 6, [SAND, SAND2]),
		...[-1, 1].flatMap((side) => [...fence(side * 0.8 * T30, 0.8, side * 0.2, 0.8, 0.075, TRIM, 1, 2), p(box(0.02, 0.15, 0.02, side * 0.2, 0.075, 0.8), TRIM), p(box(0.034, 0.03, 0.034, side * 0.2, 0.165, 0.8), LAMP)]),
	],
	// A park: a gravel walk round the lawn, a rope on timber posts against the water with shrubs along it,
	"park-water": (gaps = []) => [
		...band(...WALK, 6, [GRAVEL, GRAVEL2]),
		...ungapped(-RAIL_HALF, RAIL_HALF, gaps).flatMap(([a, b]) => [
			...[...new Set([a, ...[-1, -0.5, 0, 0.5, 1].map((u) => u * RAIL_HALF).filter((x) => x > a + 0.03 && x < b - 0.03), b])].map((x) => p(box(0.018, 0.07, 0.018, x, 0.035, RAIL_OUT), TRUNK)),
			p(beam([a, 0.06, RAIL_OUT], [b, 0.06, RAIL_OUT], 0.007), ROPE),
		]),
		...(gapped(-0.3, gaps, 0.07) ? [] : [p(blob(0.06, -0.3, 0.04, 0.63, [1, 0.8, 0.8]), LEAF2)]),
		...(gapped(0.12, gaps, 0.07) ? [] : [p(blob(0.05, 0.12, 0.035, 0.635, [1.3, 0.8, 0.8]), LEAF)]),
	],
	// the gravel carried on under the lawn that joins two parks,
	"park-park": () => band(...WALK, 6, [GRAVEL, GRAVEL2]),
	// a plate across to a deck between clipped hedges,
	"park-deck": () => [
		...band(...WALK, 6, [GRAVEL, GRAVEL2]),
		...[-1, 1].flatMap((side) => [
			p(box(0.018, 0.07, 0.018, side * 0.8 * T30, 0.035, 0.8), TRUNK),
			p(box(0.024, 0.095, 0.024, side * GATE, 0.0475, 0.8), TRUNK),
			p(beam([side * 0.8 * T30, 0.06, 0.8], [side * GATE, 0.07, 0.8], 0.007), ROPE),
			p(box(0.2, 0.06, 0.05, side * 0.3, 0.03, 0.76), LEAF),
		]),
		p(box(0.2, 0.005, 0.07, 0, 0.0035, 0.792), STEEL),
		...hitch(),
	],
	// and a timber gate onto the path from a street.
	"park-street": () => [
		...band(...WALK, 6, [GRAVEL, GRAVEL2]),
		...[-1, 1].flatMap((side) => [
			p(box(0.018, 0.07, 0.018, side * 0.8 * T30, 0.035, 0.8), TRUNK),
			p(box(0.024, 0.16, 0.024, side * 0.2, 0.08, 0.8), TRUNK),
			p(box(0.034, 0.028, 0.034, side * 0.2, 0.174, 0.8), LAMP),
			p(beam([side * 0.8 * T30, 0.06, 0.8], [side * 0.2, 0.06, 0.8], 0.007), ROPE),
		]),
		p(box(0.46, 0.02, 0.02, 0, 0.2, 0.8), TRUNK),
	],
	// A promenade hub: railed against the water, with a bench looking out to sea,
	"street-water": () => [...rail(HUB * 0.866 - 0.025, TRIM, undefined, undefined, 3).map((g) => g.translate(0, 0.03, 0)), ...at(bench(), 0, HUB * 0.866 - 0.1, 0, 0.03)],
	// and a crossing painted where a path leaves it for a deck, between bollards.
	"street-land": () => [
		...[-0.12, -0.04, 0.04, 0.12].map((x) => p(patch([[x - 0.02, 0.36], [x + 0.02, 0.36], [x + 0.02, HUB * 0.866 - 0.01], [x - 0.02, HUB * 0.866 - 0.01]], 0.0365), WHITE)),
		...bollard(-0.23, HUB * 0.866 - 0.04, 0.03),
		...bollard(0.23, HUB * 0.866 - 0.04, 0.03),
	],
	// A dock, down on the water: a landing at deck height on legs, and a cleated gangway down from it to the planks.
	"dock-land": () => {
		const [topZ, footZ] = [0.53, 0.22];
		const slope = Math.atan2(-DOCK_DECK, topZ - footZ);
		const long = Math.hypot(DOCK_DECK, topZ - footZ);
		return [
			p(box(0.26, 0.025, 0.41, 0, -0.0125, 0.725), PLANK),
			...[-0.11, 0.11].map((x) => p(box(0.022, -DOCK_DECK, 0.022, x, DOCK_DECK / 2, topZ + 0.02), TRUNK)),
			p(new THREE.BoxGeometry(0.17, 0.014, long).rotateX(-slope).translate(0, DOCK_DECK / 2 - 0.004, (topZ + footZ) / 2), STEEL),
			...[0.15, 0.32, 0.5, 0.68, 0.85].map((u) => p(new THREE.BoxGeometry(0.15, 0.008, 0.012).rotateX(-slope).translate(0, DOCK_DECK * u + 0.008, topZ - (topZ - footZ) * u), YELLOW)),
			...[-0.085, 0.085].flatMap((x) => [
				p(beam([x, 0.075, topZ], [x, DOCK_DECK + 0.075, footZ], 0.008), TRIM),
				p(box(0.01, 0.075, 0.01, x, 0.0375, topZ), TRIM),
				p(box(0.01, 0.075, 0.01, x, DOCK_DECK + 0.0375, footZ), TRIM),
			]),
		];
	},
	// A bare deck gets a plain rail against the water, so nobody walks off it.
	"bare-water": (gaps = []) => railed(STEEL, gaps),
	// and opens for the gangway where another deck lies alongside.
	"bare-deck": () => gate(STEEL),
	// What a hull wears below the water, for whoever swims under it: weed hanging from the turn of the bilge and in
	// tufts across the flat of the bottom, growth in patches up the sides, zinc blocks, and a length of chain hanging
	// from a ring in the middle. Drawn once for the whole deck, not for an edge.
	under: () => {
		const [BOTTOM, R] = [-0.96, 0.93];
		const WEED: Rgb = [0.17, 0.4, 0.24];
		return [
			...Array.from({ length: 18 }, (_, n) => {
				const a = n * 0.349 + 0.1 * Math.sin(n * 2.3);
				const long = 0.07 + 0.16 * Math.abs(Math.sin(n * 1.7));
				const r = R * 0.866 * (0.92 + 0.06 * Math.sin(n * 3.1));
				return p(new THREE.ConeGeometry(0.022, long, 3).scale(1, 1, 0.3).rotateX(Math.PI).rotateY(-a).translate(r * Math.cos(a), BOTTOM - long / 2, r * Math.sin(a)), n % 3 ? WEED : LEAF2);
			}),
			...Array.from({ length: 9 }, (_, n) => {
				const [a, r] = [n * 2.4, 0.15 + 0.07 * n];
				const long = 0.05 + 0.08 * Math.abs(Math.sin(n * 2.9));
				return p(new THREE.ConeGeometry(0.03, long, 3).scale(1, 1, 0.3).rotateX(Math.PI).rotateY(n).translate(r * Math.cos(a), BOTTOM - long / 2, r * Math.sin(a)), n % 2 ? WEED : [0.5, 0.24, 0.22]);
			}),
			// Growth on the sides, thickest just under the waterline.
			...Array.from({ length: 6 }, (_, n) => {
				const a = n * 1.047 + 0.3;
				return p(blob(0.09, 0.84 * Math.cos(a), -0.44 - 0.1 * (n % 3), 0.84 * Math.sin(a), [1.4, 0.8, 0.5], 5, 3).rotateY(0), n % 2 ? WEED : [0.24, 0.3, 0.26]);
			}),
			...[0.5, 2.6, 4.7].map((a) => p(box(0.1, 0.03, 0.05, 0.5 * Math.cos(a), BOTTOM - 0.015, 0.5 * Math.sin(a)), [0.7, 0.72, 0.72])),
			// The ring and its chain.
			p(box(0.1, 0.04, 0.1, 0, BOTTOM - 0.02, 0), DARK),
			...Array.from({ length: 7 }, (_, n) => p(box(n % 2 ? 0.03 : 0.018, 0.09, n % 2 ? 0.018 : 0.03, 0.012 * Math.sin(n), BOTTOM - 0.08 - n * 0.08, 0), n % 2 ? DARK : STEEL)),
			p(blob(0.045, 0, BOTTOM - 0.68, 0, [1, 1.3, 1], 5, 3), [0.3, 0.2, 0.16]),
		];
	},
	// The way to a front door: flagstones from the rim walk in toward it, between two low lights. Laid the way the build faces.
	front: () => [
		...[0, 1, 2, 3].map((n) => p(patch([[-0.05 + (n % 2) * 0.02, 0.5 + n * 0.068], [0.05 + (n % 2) * 0.02, 0.5 + n * 0.068], [0.05 + (n % 2) * 0.02, 0.555 + n * 0.068], [-0.05 + (n % 2) * 0.02, 0.555 + n * 0.068]], 0.007), n % 2 ? SAND : SAND2)),
		...[-0.11, 0.11].flatMap((x) => [p(box(0.016, 0.05, 0.016, x, 0.025, 0.73), DARK), p(box(0.024, 0.02, 0.024, x, 0.06, 0.73), LAMP)]),
	],
};
/** Builds with a front door, which faces +z before the build is turned. */
const DOORS = new Set(["house", "hall", "school", "clinic", "factory", "aquarium", "station", "lighthouse", "comms"]);
const pieceFor = (use: string, side: Side, pick: number): string | null => {
	if (use === "street") return side === "water" ? "street-water" : side === "street" ? null : "street-land";
	if (use === "dock") return side === "water" ? null : "dock-land";
	if (use === "bare") return side === "water" ? "bare-water" : side === "street" ? null : "bare-deck";
	if (use === "grass") return side === "water" ? "park-water" : side === "street" ? "park-street" : side === "park" ? "park-park" : "park-deck";
	return side === "water" ? (pick % 3 ? "yard-water" : "yard-lamp") : side === "street" ? "yard-street" : "yard-deck";
};

/**
 * An edge's dressing, by its key: what `pieceFor` names, and after a "|" the stretches of its rail a gangway crosses,
 * each "from:to" along it, for the rail to open there.
 */
const dressOf = (key: string): Part[] => {
	const [name = key, cut] = key.split("|");
	const gaps = (cut ?? "")
		.split(",")
		.filter(Boolean)
		.map((one) => one.split(":").map(Number) as unknown as Gap);
	return (DRESS[name] as (gaps?: readonly Gap[]) => Part[])(gaps);
};
/** The key for an edge's dressing with its rail opened over `gaps`: only the dressings railed against open water open. */
const gappedKey = (key: string, gaps: readonly Gap[] | undefined) => (gaps?.length && ["yard-water", "yard-lamp", "park-water", "bare-water"].includes(key) ? `${key}|${gaps.map(([a, b]) => `${a.toFixed(2)}:${b.toFixed(2)}`).join(",")}` : key);
/** How far from a deck's middle a boarding ladder hangs: just outside its rail. */
export const LADDER_OUT = 0.84;
/** How far above a deck an upper deck's planks stand. */
export const UPPER_HEIGHT = 1;
/**
 * A second deck carried over the first on columns: a hexagon of planking `UPPER_HEIGHT` up, railed round its edge,
 * reached by a stair of two flights that doubles back along the inside of edge 0 (the edge facing +x) and comes up
 * through a well. Higher levels add lamps and seats, then a canopy. Turn the mesh by -n × 60° to put the stair on edge n.
 */
export const upperDeck = (level: number, open = 0, span = false): Part[] => {
	const H = UPPER_HEIGHT;
	const R = 0.955;
	const STEPS = 16;
	const [run, rise] = [0.58 / STEPS, H / 2 / STEPS];
	// Drawn like an edge's dressing, looking out along +z: the first flight climbs toward +x by the rail, the second comes back inside it.
	const [outer, inner] = [0.735, 0.625];
	const well = { x0: -0.34, x1: 0.07, z0: 0.57, z1: 0.68 };
	const slab = new THREE.Shape([0, 1, 2, 3, 4, 5].map((n) => new THREE.Vector2(R * Math.cos((n * Math.PI) / 3), R * Math.sin((n * Math.PI) / 3))));
	// A deck built out sideways from another has no stair of its own, so no well; `open` is the edges (a bit each) where
	// it meets a deck at its own height, which have no rail between them.
	if (!span) slab.holes.push(new THREE.Path([new THREE.Vector2(well.x0, well.z0), new THREE.Vector2(well.x0, well.z1), new THREE.Vector2(well.x1, well.z1), new THREE.Vector2(well.x1, well.z0)]));
	const deckTint: Rgb = [0.82, 0.76, 0.64];
	const tread = (x: number, y: number, z: number) => p(patch([[x - run / 2 - 0.004, z - 0.045], [x + run / 2 + 0.004, z - 0.045], [x + run / 2 + 0.004, z + 0.045], [x - run / 2 - 0.004, z + 0.045]], y), WOOD);
	const parts: Part[] = [
		p(new THREE.ExtrudeGeometry(slab, { depth: 0.05, bevelEnabled: false }).rotateX(TURN).translate(0, H, 0), deckTint),
		// The stair: open treads between stringers, a landing halfway on two legs, a handrail up each flight.
		...Array.from({ length: STEPS }, (_, n) => tread(-0.29 + (n + 0.5) * run, (n + 1) * rise, outer)),
		...Array.from({ length: STEPS }, (_, n) => tread(0.29 - (n + 0.5) * run, H / 2 + (n + 1) * rise, inner)),
		...[-0.05, 0.05].flatMap((dz) => [p(beam([-0.3, -0.01, outer + dz], [0.29, H / 2 - 0.02, outer + dz], 0.012, 0.03), STEEL), p(beam([0.29, H / 2 - 0.02, inner + dz], [-0.3, H - 0.03, inner + dz], 0.012, 0.03), STEEL)]),
		p(box(0.15, 0.014, 0.21, 0.365, H / 2 - 0.007, 0.68), WOOD),
		...[0.59, 0.77].map((z) => p(box(0.018, H / 2, 0.018, 0.43, H / 4, z), STEEL)),
		p(beam([-0.29, 0.085, outer + 0.05], [0.29, H / 2 + 0.085, outer + 0.05], 0.009), TRIM),
		...[-0.29, 0, 0.29].map((x) => p(box(0.009, 0.085, 0.009, x, ((x + 0.29) / 0.58) * (H / 2) + 0.0425, outer + 0.05), TRIM)),
		p(beam([0.29, H / 2 + 0.085, inner - 0.05], [-0.29, H + 0.085, inner - 0.05], 0.009), TRIM),
		...[0.29, 0].map((x) => p(box(0.009, 0.085, 0.009, x, H / 2 + ((0.29 - x) / 0.58) * (H / 2) + 0.0425, inner - 0.05), TRIM)),
		...fence(0.44, 0.58, 0.44, 0.78, 0.085, TRIM, 0.2, 2, H / 2),
		// The rail round the well, open at the head of the stair.
		...fence(well.x0, well.z0 - 0.005, well.x1 + 0.005, well.z0 - 0.005, 0.08, TRIM, 0.21, 2, H),
		...fence(well.x1 + 0.005, well.z0 - 0.005, well.x1 + 0.005, well.z1 + 0.005, 0.08, TRIM, 0.2, 2, H),
		...fence(well.x0 + 0.1, well.z1 + 0.005, well.x1 + 0.005, well.z1 + 0.005, 0.08, TRIM, 0.16, 2, H),
	];
	// A span keeps only its planks of all that: no stair, no landing, no well rail.
	if (span) for (const g of parts.splice(1)) g.dispose();
	// Everything so far was drawn for an edge: turn it onto edge 0. The rest is drawn round the whole deck.
	onSide(0, parts);
	for (let n = 0; n < 6; n++) {
		const [c, next] = [cornerAt(n, 0.9), cornerAt(n + 1, 0.9)];
		const along = { x: next.x - c.x, z: next.z - c.z };
		parts.push(
			// A column at each corner, braced to the beams each way, and the beam along the edge. A span hangs from the
			// deck beside it instead: a short hanger at each corner, braced the same.
			span ? p(box(0.05, 0.34, 0.05, c.x, H - 0.2, c.z), TRIM) : p(box(0.05, H - 0.05, 0.05, c.x, (H - 0.05) / 2, c.z), TRIM),
			p(beam([c.x, H - 0.3, c.z], [c.x + along.x * 0.22, H - 0.07, c.z + along.z * 0.22], 0.022), STEEL),
			p(beam([next.x, H - 0.3, next.z], [next.x - along.x * 0.22, H - 0.07, next.z - along.z * 0.22], 0.022), STEEL),
			p(beam([c.x, H - 0.075, c.z], [next.x, H - 0.075, next.z], 0.05, 0.03), STEEL),
			// The rail round the edge, but for where another deck carries on from it.
			...((open >> n) & 1 ? [] : onSide(n, fence(-0.81 * T30, 0.81, 0.81 * T30, 0.81, 0.08, TRIM, 0.46, 2, H))),
		);
	}
	for (const n of [0, 1, 2]) parts.push(p(beam([cornerAt(n, 0.88).x, H - 0.08, cornerAt(n, 0.88).z], [cornerAt(n + 3, 0.88).x, H - 0.08, cornerAt(n + 3, 0.88).z], 0.04, 0.03), STEEL));
	for (let n = -5; n <= 5; n++) {
		// Seams between the planks, clear of the well.
		const z = n * 0.15;
		const half = Math.min(R * 0.866, (R - Math.abs(z)) * 1.732) - 0.03;
		const [from, to] = z > -0.1 && z < 0.36 ? [-half, 0.55] : [-half, half];
		parts.push(p(patch([[from, z - 0.004], [to, z - 0.004], [to, z + 0.004], [from, z + 0.004]], H + 0.002), shade(deckTint, 0.8)));
	}
	const stand = (n: number, made: Part[], r = 0.7) => {
		const c = cornerAt(n, r);
		return at(made, c.x, c.z, c.turn, H);
	};
	if (level >= 2) parts.push(...stand(2, lampPost(0, 0, 0.3)), ...stand(5, lampPost(0, 0, 0.3)), ...stand(3, bench(), 0.66), ...stand(4, planter(0, 0, 2)), ...stand(1, planter(0, 0, 4)));
	if (level >= 3) {
		// A canopy over the far side from the stair: four posts, a slatted roof, a table and seats under it, a flag.
		parts.push(
			...[-0.52, -0.08].flatMap((x) => [-0.3, 0.3].map((z) => p(box(0.022, 0.26, 0.022, x, H + 0.13, z), TRIM))),
			...awning(-0.3, H + 0.3, -0.36, 0.56, 0.72, 0.05, [TEAL, TRIM], 5),
			p(post(0.07, 0.008, -0.3, H + 0.07, 0, 8), TRIM),
			p(post(0.008, 0.07, -0.3, H + 0.035, 0, 4), DARK),
			...at(bench(), -0.3, -0.16, 0, H),
			...at(bench(), -0.3, 0.16, Math.PI, H),
			...flag(-0.62, 0, 0.42, RED, H),
		);
	}
	return parts;
};

// ---------------------------------------------------------------------------------------------------------------
// Sea rooms: rooms of steel and thick acrylic stacked under a deck, down in the water, each a level `SEA_ROOM.height`
// high. Drawn in the deck's frame with its planks at 0, like the rest of a deck.
// ---------------------------------------------------------------------------------------------------------------

/** What a sea room is fitted out as. */
export type SeaFit = "lounge" | "bunks" | "garden" | "workshop";
export const SEA_FITS: readonly { id: SeaFit; label: string }[] = [
	{ id: "lounge", label: "Lounge" },
	{ id: "bunks", label: "Bunks" },
	{ id: "garden", label: "Garden" },
	{ id: "workshop", label: "Workshop" },
];
const SR = SEA_ROOM.radius;
const SH = SEA_ROOM.height;
/** How far the glass of a wall stands from the middle, and the line halfway to the next deck, where a tunnel's halves meet. */
const APO = SR * Math.cos(Math.PI / 6);
const MIDLINE = Math.sqrt(3) / 2;
/** A wall is three bays between frames: steel below the glass to `SILL`, acrylic to `HEAD`, steel above. */
const BAY = SR / 3;
const [SILL, HEAD] = [0.05, 0.255];
/** The ladder well, the same on every level. */
const SHAFT = { x: 0.5, z: 0, half: 0.055, ladder: 0.535 };
/** The doorway through a wall to a tunnel: half its width, its height, and the corners taken off its head. */
const DOORWAY = { w: 0.085, h: 0.235, cut: 0.035 };
/** A tunnel's section: half its width at the glass, the height its sides stand to, and its flat roof's half width and height. */
const TUBE = { w: 0.115, h: 0.24, top: 0.27, tw: 0.075 };
/** The underside of a level's lined ceiling: under the plate of the level over it, or the hull. */
const CEILING = SH - 0.03;
/** Where the back of anything against a wall stands. */
const BACK = 0.672;

const HULL: Rgb = [0.86, 0.84, 0.77];
const FRAME: Rgb = [0.24, 0.26, 0.29];
const LINING: Rgb = [0.9, 0.89, 0.85];
const SOLE: Rgb = [0.58, 0.42, 0.27];
const SEA_GLASS: Rgb = [0.62, 0.9, 0.95];
const LED: Rgb = [1.5, 0.42, 1.45];
const DOOR_PAINT: Rgb = [0.74, 0.3, 0.2];
const FABRICS: readonly Rgb[] = [[0.18, 0.42, 0.46], [0.8, 0.58, 0.22], [0.64, 0.3, 0.24]];

/** Parts drawn for edge 0 (facing +x) turned onto edge or corner direction `a` (radians from +x toward +z). */
const toward = (a: number, parts: Part[]): Part[] => parts.map((g) => g.rotateY(-a));
/** A hexagon of the rooms' frame, corner radius `r`, with square holes [x, z, half] cut in it. */
const hexShape = (r: number, holes: readonly (readonly [number, number, number])[] = []) => {
	const shape = new THREE.Shape(Array.from({ length: 6 }, (_, k) => new THREE.Vector2(r * Math.cos(Math.PI / 6 + (k * Math.PI) / 3), r * Math.sin(Math.PI / 6 + (k * Math.PI) / 3))));
	for (const [x, z, h] of holes) shape.holes.push(new THREE.Path([new THREE.Vector2(x - h, z - h), new THREE.Vector2(x + h, z - h), new THREE.Vector2(x + h, z + h), new THREE.Vector2(x - h, z + h)]));
	return shape;
};
/** A flat plate of a shape lying in x, z: its top at `top`, `thick` deep. */
const plate = (shape: THREE.Shape, top: number, thick: number) => new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 1 }).rotateX(TURN).translate(0, top, 0);
/** A doorway's outline, `w` either side of 0 and from the floor to `h`, its top corners cut: as [across, up] points. */
const doorOutline = (w: number, h: number, cut: number): [number, number][] => [[-w, 0], [-w, h - cut], [-w + cut, h], [w - cut, h], [w, h - cut], [w, 0]];
/** Bars along a run of [z, y] points at x, a frame round an opening or a hoop round a tunnel. */
const bars = (x: number, points: readonly (readonly [number, number])[], t: number, d: number, tint: Rgb): Part[] =>
	points.slice(1).map(([z, y], n) => {
		const [z0, y0] = points[n] as readonly [number, number];
		return p(beam([x, y0, z0], [x, y, z], t, d), tint);
	});

/** A sea room's parts in three lots: the steel seen from the water, what is inside (lit by the room's own lamps), and the acrylic. */
type SeaLots = { outside: Part[]; inside: Part[]; glass: Part[] };
const lots = (): SeaLots => ({ outside: [], inside: [], glass: [] });

/** One wall, drawn for edge 0: frames between three bays, acrylic in two or three of them, and a doorway in the middle one when the wall is joined. */
const seaWall = (joined: boolean, top: boolean): SeaLots => {
	const { outside, inside, glass } = lots();
	for (const b of [-1, 0, 1]) {
		const z = b * BAY;
		if (b === 0 && joined) {
			// Plate round the doorway, its frame inside, a sill flush with the floor, and a sign over it.
			const outline = doorOutline(DOORWAY.w, DOORWAY.h, DOORWAY.cut);
			const shape = new THREE.Shape([new THREE.Vector2(-BAY / 2, 0), ...outline.map(([u, v]) => new THREE.Vector2(u, v)), new THREE.Vector2(BAY / 2, 0), new THREE.Vector2(BAY / 2, SH), new THREE.Vector2(-BAY / 2, SH)]);
			outside.push(p(new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 1 }).rotateY(-TURN).translate(APO + 0.012, 0, 0), HULL));
			inside.push(p(new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false, curveSegments: 1 }).rotateY(-TURN).translate(APO - 0.002, 0, 0), LINING));
			inside.push(...bars(APO - 0.016, outline.map(([u, v]) => [u * 1.12, v + (v > 0 ? 0.012 : 0)] as [number, number]), 0.02, 0.022, FRAME));
			inside.push(p(box(0.03, 0.004, DOORWAY.w * 2, APO - 0.004, 0.006, 0), DARK));
			inside.push(p(box(0.004, 0.012, 0.06, APO - 0.028, DOORWAY.h + 0.03, 0), YELLOW));
			continue;
		}
		// The pane: thick acrylic, held at its edges between an inner and an outer flange.
		glass.push(p(box(0.014, HEAD - SILL + 0.012, BAY - 0.02, APO, (SILL + HEAD) / 2, z), SEA_GLASS));
		inside.push(p(box(0.008, 0.014, BAY - 0.02, APO - 0.012, SILL + 0.004, z), FRAME), p(box(0.008, 0.014, BAY - 0.02, APO - 0.012, HEAD - 0.004, z), FRAME));
		outside.push(p(box(0.008, 0.014, BAY - 0.02, APO + 0.012, SILL + 0.004, z), HULL), p(box(0.008, 0.014, BAY - 0.02, APO + 0.012, HEAD - 0.004, z), HULL));
		// Steel under the pane and over it, lined inside.
		outside.push(p(box(0.012, SILL, BAY, APO + 0.004, SILL / 2, z), HULL), p(box(0.012, SH - HEAD, BAY, APO + 0.004, (SH + HEAD) / 2, z), HULL));
		inside.push(p(box(0.006, SILL - 0.004, BAY - 0.01, APO - 0.006, SILL / 2, z), LINING), p(box(0.006, SH - HEAD, BAY - 0.01, APO - 0.006, (SH + HEAD) / 2, z), LINING));
		// A strip of warm light along the head of the glass, under a little pelmet.
		inside.push(p(box(0.012, 0.008, BAY - 0.05, APO - 0.016, HEAD + 0.006, z), LINING), p(box(0.006, 0.004, BAY - 0.06, APO - 0.018, HEAD, z), LAMP));
	}
	// Frames between the bays, standing proud of the plating both sides.
	for (const s of [-1, 1]) outside.push(p(box(0.05, SH, 0.022, APO + 0.004, SH / 2, (s * BAY) / 2), FRAME));
	// The ring beam round the foot of the room, and round its head where it meets the hull.
	outside.push(p(box(0.046, 0.05, SR + 0.03, APO + 0.014, 0, 0), HULL));
	if (top) outside.push(p(box(0.04, 0.03, SR + 0.03, APO + 0.012, SH - 0.015, 0), HULL));
	return { outside, inside, glass };
};

/** Half a tunnel, drawn for edge 0: from the wall (at `from`) out to the line between the decks, where the other room's half meets it. */
const seaTunnel = (from = APO): SeaLots => {
	const { outside, inside, glass } = lots();
	const section: [number, number][] = [[-TUBE.w, 0], [-TUBE.w, TUBE.h], [-TUBE.tw, TUBE.top], [TUBE.tw, TUBE.top], [TUBE.w, TUBE.h], [TUBE.w, 0]];
	/** The section pushed out a little, for the hoops to stand outside the glass. */
	const out = (k: number) => section.map(([z, y]) => [z * (1 + k / TUBE.w), y + (y > 0.1 ? k : 0)] as [number, number]);
	const hoops = [from + 0.026, (from + MIDLINE) / 2 + 0.008, MIDLINE - 0.008];
	for (const [n, x] of hoops.entries()) outside.push(...bars(x, out(0.011), n === 2 ? 0.016 : 0.022, 0.026, n === 2 ? FRAME : HULL));
	// The acrylic between the hoops: the sides, the corners and the roof.
	for (let n = 0; n < 2; n++) {
		const [x0, x1] = [hoops[n] as number, hoops[n + 1] as number];
		glass.push(...section.slice(1).map(([z, y], k) => p(beam([(x0 + x1) / 2, (section[k] as [number, number])[1], (section[k] as [number, number])[0]], [(x0 + x1) / 2, y, z], x1 - x0, 0.01), SEA_GLASS)));
	}
	// The floor: a steel plate on a keel, a covering to walk on, and a strip of light along the roof.
	outside.push(p(box(MIDLINE - from + 0.006, 0.03, TUBE.w * 2 + 0.03, (from - 0.006 + MIDLINE) / 2, -0.015, 0), HULL));
	outside.push(p(box(MIDLINE - from + 0.006, 0.02, 0.04, (from - 0.006 + MIDLINE) / 2, -0.04, 0), FRAME));
	inside.push(p(box(MIDLINE - from, 0.004, TUBE.w * 2 - 0.004, (from + MIDLINE) / 2 + 0.004, 0.002, 0), SOLE));
	inside.push(p(box(MIDLINE - from - 0.03, 0.005, 0.02, (from + MIDLINE) / 2, TUBE.top - 0.004, 0), LAMP));
	// The pressure door, swung out into the tunnel and laid back against its side: its leaf, wheel and hinges.
	const leaf = new THREE.Shape(doorOutline(DOORWAY.w, DOORWAY.h, DOORWAY.cut).map(([u, v]) => new THREE.Vector2(u + DOORWAY.w, v)));
	const x0 = from + 0.018;
	const wz = TUBE.w - 0.03;
	inside.push(p(new THREE.ExtrudeGeometry(leaf, { depth: 0.012, bevelEnabled: false, curveSegments: 1 }).translate(x0, 0.006, TUBE.w - 0.022), DOOR_PAINT));
	inside.push(p(ring(0.032, 0.004, x0 + DOORWAY.w, 0.13, wz, 10), BRASS), p(beam([x0 + DOORWAY.w - 0.03, 0.13, wz], [x0 + DOORWAY.w + 0.03, 0.13, wz], 0.004), BRASS), p(beam([x0 + DOORWAY.w, 0.1, wz], [x0 + DOORWAY.w, 0.16, wz], 0.004), BRASS));
	inside.push(...[0.05, 0.18].map((y) => p(box(0.014, 0.02, 0.02, x0 - 0.004, y, TUBE.w - 0.02), FRAME)));
	return { outside, inside, glass };
};

/** The ladder in the well, from `from` up to `to`: two stiles and rungs a foot apart. */
const shaftLadder = (from: number, to: number): Part[] => [
	...[-0.033, 0.033].map((z) => p(box(0.008, to - from, 0.008, SHAFT.ladder, (from + to) / 2, z), STEEL)),
	...Array.from({ length: Math.floor((to - from - 0.01) / 0.026) }, (_, n) => p(box(0.006, 0.006, 0.066, SHAFT.ladder, from + 0.022 + n * 0.026, 0), STEEL)),
];

/** The floor and ceiling of a level, the frame that carries them, its lights, and the well through it. */
const seaShell = (below: boolean): SeaLots => {
	const { outside, inside } = lots();
	const hole = below ? [[SHAFT.x, SHAFT.z, SHAFT.half] as const] : [];
	const covering = 0.785;
	// The floor: a steel plate, and the deck laid on it inside.
	outside.push(p(plate(hexShape(SR + 0.02, hole), 0, 0.026), HULL));
	inside.push(p(plate(hexShape(covering, hole), 0.004, 0.004), SOLE));
	// The ceiling: lined, with three beams across it, a vent in the middle and the well's trunk.
	inside.push(
		p(plate(hexShape(SR - 0.01, [[SHAFT.x, SHAFT.z, SHAFT.half]]), CEILING, 0.006), LINING),
		...[0, 1, 2].map((k) => {
			const [a, b] = [cornerAt(k, SR - 0.03), cornerAt(k + 3, SR - 0.03)];
			return p(beam([a.x, CEILING - 0.014, a.z], [b.x, CEILING - 0.014, b.z], 0.018, 0.016), FRAME);
		}),
		p(post(0.05, 0.012, 0, CEILING - 0.012, 0, 12), FRAME),
		p(post(0.036, 0.004, 0, CEILING - 0.019, 0, 12), DARK),
		...[-1, 1].flatMap((s) => [p(box(SHAFT.half * 2 + 0.02, 0.024, 0.01, SHAFT.x, CEILING - 0.014, s * (SHAFT.half + 0.005)), YELLOW), p(box(0.01, 0.024, SHAFT.half * 2 + 0.02, SHAFT.x + s * (SHAFT.half + 0.005), CEILING - 0.014, SHAFT.z), YELLOW)]),
	);
	// Seams between the planks of the deck, round the well.
	for (let n = -21; n <= 21; n++) {
		const z = n * 0.036;
		const half = (Math.abs(z) <= covering / 2 ? 1 : (covering - Math.abs(z)) / (covering / 2)) * covering * Math.cos(Math.PI / 6) - 0.01;
		if (half < 0.05) continue;
		const runs: [number, number][] = below && Math.abs(z) < SHAFT.half + 0.004 ? [[-half, SHAFT.x - SHAFT.half - 0.004], [SHAFT.x + SHAFT.half + 0.004, half]] : [[-half, half]];
		for (const [x0, x1] of runs)
			if (x1 > x0)
				inside.push(
					p(
						patch(
							[
								[x0, z - 0.0012],
								[x1, z - 0.0012],
								[x1, z + 0.0012],
								[x0, z + 0.0012],
							],
							0.0085,
						),
						shade(SOLE, 0.8),
					),
				);
	}
	// Lights in the ceiling over each way to a wall.
	for (let n = 0; n < 6; n++) {
		const [x, z] = [0.3 * Math.cos((n * Math.PI) / 3), 0.3 * Math.sin((n * Math.PI) / 3)];
		inside.push(p(post(0.028, 0.006, x, CEILING - 0.009, z, 10), FRAME), p(post(0.022, 0.004, x, CEILING - 0.013, z, 10), LAMP));
	}
	// A column at each corner, and a lamp on each inside.
	for (let k = 0; k < 6; k++) {
		const a = Math.PI / 6 + (k * Math.PI) / 3;
		const [c, lamp] = [cornerAt(k, SR - 0.004), cornerAt(k, SR - 0.05)];
		outside.push(p(box(0.056, SH, 0.05, 0, SH / 2, 0).rotateY(-a).translate(c.x, 0, c.z), FRAME));
		// A floodlight on every other column, out over the water.
		if (k % 2 === 0) outside.push(p(box(0.03, 0.024, 0.03, 0.04, 0.07, 0).rotateY(-a).translate(c.x, 0, c.z), DARK), p(box(0.004, 0.018, 0.024, 0.056, 0.07, 0).rotateY(-a).translate(c.x, 0, c.z), LAMP));
		inside.push(p(box(0.014, 0.022, 0.02, 0, 0.17, 0).rotateY(-a).translate(lamp.x, 0, lamp.z), LAMP), p(box(0.018, 0.006, 0.024, 0, 0.184, 0).rotateY(-a).translate(lamp.x, 0, lamp.z), DARK));
	}
	if (below) {
		// The hatch down: a yellow coaming round it, its lid stood open, and rails up from the ladder to hold.
		inside.push(
			...[-1, 1].flatMap((s) => [p(box(SHAFT.half * 2 + 0.02, 0.01, 0.01, SHAFT.x, 0.009, s * (SHAFT.half + 0.005)), YELLOW), p(box(0.01, 0.01, SHAFT.half * 2 + 0.02, SHAFT.x + s * (SHAFT.half + 0.005), 0.009, SHAFT.z), YELLOW)]),
			p(box(SHAFT.half * 2, 0.11, 0.008, SHAFT.x, 0.068, -SHAFT.half - 0.012), [0.88, 0.74, 0.2]),
			p(ring(0.02, 0.003, SHAFT.x, 0.07, -SHAFT.half - 0.018, 8), DARK),
			...[-0.033, 0.033].flatMap((z) => [p(box(0.008, 0.09, 0.008, SHAFT.ladder, 0.045, z), STEEL), p(beam([SHAFT.ladder, 0.09, z], [SHAFT.ladder - 0.03, 0.1, z], 0.008), STEEL)]),
		);
	} else {
		// Under the lowest level: beams across its floor, a ring round it, and a few anodes.
		for (const k of [0, 1, 2]) {
			const [a, b] = [cornerAt(k, SR), cornerAt(k + 3, SR)];
			outside.push(p(beam([a.x, -0.04, a.z], [b.x, -0.04, b.z], 0.03, 0.03), FRAME));
		}
		outside.push(p(post(0.12, 0.04, 0, -0.045, 0, 12), FRAME), ...[0.5, 2.6, 4.7].map((a) => p(box(0.08, 0.02, 0.04, 0.45 * Math.cos(a), -0.04, 0.45 * Math.sin(a)), [0.7, 0.72, 0.72])));
		// Weed taken hold along the beams underneath.
		for (let n = 0; n < 10; n++) {
			const [a, r, long] = [n * 2.1, 0.2 + 0.055 * n, 0.04 + 0.05 * Math.abs(Math.sin(n * 1.9))];
			outside.push(p(new THREE.ConeGeometry(0.014, long, 3).scale(1, 1, 0.3).rotateX(Math.PI).rotateY(n).translate(r * Math.cos(a), -0.055 - long / 2, r * Math.sin(a)), n % 3 ? [0.17, 0.4, 0.24] : LEAF2));
		}
	}
	return { outside, inside, glass: [] };
};

// ---------------------------------------------------------------------------------------------------------------
// The fittings: each made about its own foot, its back toward +x (to a wall) and its front toward -x, unless it says.
// ---------------------------------------------------------------------------------------------------------------

/** A length of curved banquette: a plinth, a cushion and a back, facing +x. */
const banquette = (len: number, fabric: Rgb): Part[] => [
	p(box(0.046, 0.026, len, 0, 0.013, 0), shade(WOOD, 0.7)),
	p(box(0.046, 0.014, len + 0.002, 0.002, 0.033, 0), fabric),
	p(box(0.014, 0.05, len + 0.002, -0.022, 0.062, 0), fabric),
	p(box(0.016, 0.006, len + 0.004, -0.024, 0.088, 0), shade(fabric, 0.8)),
];
/** A low round table with a bowl and a book on it. */
const lowTable = (): Part[] => [
	p(post(0.044, 0.006, 0, 0.034, 0, 12), WOOD),
	p(post(0.012, 0.03, 0, 0.016, 0, 8), DARK),
	p(post(0.026, 0.004, 0, 0.002, 0, 10), DARK),
	p(blob(0.012, 0.012, 0.042, -0.01, [1, 0.5, 1], 8, 3), WHITE),
	p(box(0.022, 0.004, 0.016, -0.014, 0.039, 0.012).rotateY(0.4), RED),
];
/** A plant in a tall pot: a fig, a fern or a palm. */
const pottedPlant = (kind: number): Part[] => {
	const pot: Part[] = [p(taper(0.026, 0.019, 0.05, 0, 0.025, 0, 8), kind === 1 ? TILE : WHITE), p(post(0.024, 0.004, 0, 0.049, 0, 8), SOIL)];
	if (kind === 0)
		return [
			...pot,
			p(beam([0, 0.05, 0], [0.004, 0.14, 0], 0.006), TRUNK),
			...Array.from({ length: 7 }, (_, n) => p(blob(0.028, 0.02 * Math.cos(n * 2.4), 0.1 + n * 0.012, 0.02 * Math.sin(n * 2.4), [1, 0.7, 0.5], 5, 3).rotateY(n), n % 2 ? LEAF : LEAF2)),
		];
	if (kind === 1) return [...pot, ...Array.from({ length: 8 }, (_, n) => p(new THREE.ConeGeometry(0.012, 0.07, 3).scale(1, 1, 0.3).rotateZ(0.6 + 0.15 * (n % 3)).rotateY((n * Math.PI) / 4).translate(0, 0.075, 0), n % 2 ? LEAF2 : LEAF))];
	return [...pot, p(beam([0, 0.05, 0], [0.01, 0.16, 0], 0.008), TRUNK), ...Array.from({ length: 6 }, (_, n) => p(beam([0.01, 0.16, 0], [0.01 + 0.06 * Math.cos(n * 1.05), 0.13, 0.06 * Math.sin(n * 1.05)], 0.006, 0.026), n % 2 ? LEAF2 : LEAF))];
};
/** A standing lamp: a stem on a foot, and a glowing shade. */
const floorLamp = (): Part[] => [p(post(0.016, 0.004, 0, 0.002, 0, 8), DARK), p(post(0.003, 0.15, 0, 0.075, 0, 5), DARK), p(taper(0.012, 0.022, 0.026, 0, 0.152, 0, 8), [1.4, 1.15, 0.7])];
/** A round rug. */
const rug = (r: number, tint: Rgb): Part[] => [p(post(r, 0.003, 0, 0.0065, 0, 16), tint), p(post(r * 0.72, 0.003, 0, 0.0075, 0, 16), shade(tint, 0.8))];
/** A low sideboard along a wall, with a lamp and books on it. */
const sideboard = (len: number): Part[] => [
	p(box(0.04, 0.05, len, -0.02, 0.027, 0), WOOD),
	p(box(0.002, 0.04, 0.002, -0.041, 0.028, 0), DARK),
	...[-1, 1].map((s) => p(box(0.002, 0.04, 0.002, -0.041, 0.028, (s * len) / 4), DARK)),
	p(box(0.036, 0.004, len - 0.01, -0.02, 0.002, 0), DARK),
	...[0, 1, 2, 3].map((n) => p(box(0.026, 0.03, 0.006, -0.02, 0.067, -len / 2 + 0.03 + n * 0.008), FLOWERS[n] as Rgb)),
	p(post(0.008, 0.03, -0.02, 0.067, len / 2 - 0.03, 6), BRASS),
	p(taper(0.01, 0.016, 0.018, -0.02, 0.09, len / 2 - 0.03, 8), [1.4, 1.15, 0.7]),
];

/** A double bunk along a wall, its length along z: two berths with mattress, pillow and blanket, a ladder, a lamp at each head. */
const bunkBed = (blankets: readonly [Rgb, Rgb]): Part[] => {
	const [L, D] = [0.17, 0.075];
	const x = -D / 2;
	const berth = (y: number, blanket: Rgb): Part[] => [
		p(box(D, 0.014, L, x, y, 0), WOOD),
		p(box(D - 0.006, 0.012, L - 0.006, x, y + 0.013, 0), WHITE),
		p(box(D - 0.022, 0.01, 0.028, x, y + 0.024, -L / 2 + 0.022), [0.98, 0.98, 0.96]),
		p(box(D - 0.002, 0.006, L * 0.62, x, y + 0.021, L * 0.18), blanket),
		p(box(0.008, 0.014, 0.012, -0.006, y + 0.045, -L / 2 + 0.03), DARK),
		p(box(0.004, 0.008, 0.008, -0.012, y + 0.042, -L / 2 + 0.03), LAMP),
	];
	return [
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.008, 0.172, 0.008, x + (sx * (D - 0.008)) / 2, 0.086, (sz * (L - 0.008)) / 2), WOOD))),
		...berth(0.02, blankets[0]),
		...berth(0.112, blankets[1]),
		...[-1, 1].flatMap((sz) => [p(box(D, 0.034, 0.006, x, 0.04, (sz * L) / 2), WOOD), p(box(D, 0.034, 0.006, x, 0.14, (sz * L) / 2), WOOD)]),
		// The rail along the open side of the top berth, and the ladder up at its foot.
		p(box(0.006, 0.006, L * 0.55, -D + 0.002, 0.152, -L * 0.18), WOOD),
		p(box(0.006, 0.03, 0.006, -D + 0.002, 0.137, 0.0), WOOD),
		...[0.045, 0.081].map((z) => p(box(0.006, 0.17, 0.006, -D - 0.006, 0.085, z), STEEL)),
		...[0.03, 0.06, 0.09, 0.12, 0.15].map((y) => p(box(0.005, 0.005, 0.036, -D - 0.006, y, 0.063), STEEL)),
		// Drawers under the bottom berth.
		...[-1, 1].map((s) => p(box(0.004, 0.012, 0.07, -D + 0.002, 0.007, s * 0.042), shade(WOOD, 0.8))),
	];
};
/** A bank of three tall lockers, side by side along z. */
const lockers = (): Part[] => [
	...[-1, 0, 1].flatMap((n) => [
		p(box(0.04, 0.15, 0.038, -0.02, 0.077, n * 0.04), [0.48, 0.58, 0.66]),
		p(box(0.002, 0.02, 0.026, -0.041, 0.13, n * 0.04), DARK),
		p(box(0.002, 0.02, 0.026, -0.041, 0.1, n * 0.04), DARK),
		p(box(0.004, 0.016, 0.004, -0.042, 0.075, n * 0.04 + 0.012), STEEL),
	]),
	p(box(0.042, 0.004, 0.124, -0.02, 0.154, 0), DARK),
];
/** A little desk with a stool and an angled reading lamp. */
const desk = (): Part[] => [
	p(box(0.045, 0.005, 0.1, -0.022, 0.062, 0), WOOD),
	...[-1, 1].map((s) => p(box(0.04, 0.06, 0.005, -0.022, 0.03, s * 0.046), WOOD)),
	p(box(0.024, 0.016, 0.03, -0.015, 0.072, 0.02), [0.3, 0.32, 0.36]),
	p(box(0.026, 0.002, 0.02, -0.024, 0.065, -0.012), WHITE),
	p(post(0.006, 0.004, -0.01, 0.066, -0.035, 6), DARK),
	p(beam([-0.01, 0.066, -0.035], [-0.016, 0.1, -0.03], 0.003), DARK),
	p(beam([-0.016, 0.1, -0.03], [-0.032, 0.092, -0.022], 0.003), DARK),
	p(taper(0.004, 0.009, 0.012, -0.034, 0.088, -0.022, 6), LAMP),
	p(post(0.014, 0.004, -0.065, 0.038, 0, 8), [0.18, 0.42, 0.46]),
	p(post(0.003, 0.036, -0.065, 0.018, 0, 4), DARK),
];

/** A hydroponic rack along a wall: three trays of greens under pink grow lights. */
const growRack = (len = 0.22): Part[] => {
	const D = 0.05;
	const parts: Part[] = [
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.006, 0.17, 0.006, -D / 2 + (sx * (D - 0.006)) / 2, 0.085, (sz * (len - 0.006)) / 2), WHITE))),
		p(box(D, 0.006, len, -D / 2, 0.168, 0), WHITE),
		...[0.04, 0.14].map((y) => p(beam([-0.004, y, -len / 2], [-0.004, y, len / 2], 0.006), [0.3, 0.55, 0.75])),
	];
	for (const [n, y] of [0.012, 0.065, 0.118].entries()) {
		parts.push(p(box(D, 0.01, len - 0.004, -D / 2, y, 0), [0.92, 0.93, 0.9]), p(box(D - 0.01, 0.002, len - 0.014, -D / 2, y + 0.006, 0), [0.15, 0.2, 0.18]));
		// Greens in two rows: lettuces, chard, and herbs.
		for (let k = 0; k < 7; k++)
			for (const row of [-1, 1]) {
				const [x, z] = [-D / 2 + row * 0.012, -len / 2 + 0.018 + k * ((len - 0.036) / 6)];
				const pick = (k + n + (row > 0 ? 1 : 0)) % 3;
				parts.push(pick === 2 ? p(cone(0.008, 0.026, x, y + 0.02, z, 5), LEAF) : p(blob(0.012, x, y + 0.014, z, [1, pick ? 0.75 : 0.55, 1], 6, 3), pick ? LEAF2 : [0.46, 0.7, 0.3]));
			}
		// Grow lights under the shelf above.
		parts.push(p(box(D - 0.014, 0.003, len - 0.02, -D / 2, y + 0.047, 0), LED), p(box(0.005, 0.006, len - 0.02, -D + 0.004, y + 0.045, 0), LED));
	}
	return parts;
};
/** A water tank on a plinth, with its pump and pipes. */
const waterTank = (): Part[] => [
	p(box(0.12, 0.01, 0.12, -0.06, 0.005, 0), FRAME),
	p(post(0.05, 0.13, -0.06, 0.075, 0, 12), [0.3, 0.52, 0.7]),
	p(dome(0.05, -0.06, 0.14, 0, 12), [0.3, 0.52, 0.7]),
	...[0.04, 0.11].map((y) => p(post(0.052, 0.006, -0.06, y, 0, 12), [0.22, 0.4, 0.56])),
	p(box(0.006, 0.1, 0.012, -0.112, 0.07, 0.02), [0.85, 0.9, 0.95]),
	p(box(0.03, 0.03, 0.04, -0.03, 0.025, -0.06), [0.3, 0.32, 0.36]),
	p(wheel(0.012, 0.006, -0.03, 0.03, -0.083, 8), DARK),
	p(beam([-0.03, 0.04, -0.06], [-0.006, 0.12, -0.06], 0.008), [0.3, 0.55, 0.75]),
	p(beam([-0.006, 0.12, -0.06], [-0.006, 0.12, 0.08], 0.008), [0.3, 0.55, 0.75]),
];
/** A potting bench: trays of seedlings, pots, a bag of growing medium and a watering can. */
const pottingBench = (): Part[] => [
	p(box(0.05, 0.006, 0.15, -0.025, 0.07, 0), WOOD),
	...[-1, 1].flatMap((s) => [p(box(0.006, 0.07, 0.006, -0.045, 0.035, s * 0.068), WOOD), p(box(0.006, 0.07, 0.006, -0.005, 0.035, s * 0.068), WOOD)]),
	p(box(0.046, 0.004, 0.14, -0.025, 0.022, 0), WOOD),
	p(box(0.036, 0.008, 0.06, -0.025, 0.077, -0.035), [0.2, 0.2, 0.2]),
	...Array.from({ length: 8 }, (_, n) => p(blob(0.005, -0.035 + (n % 2) * 0.018, 0.084, -0.06 + Math.floor(n / 2) * 0.016, [1, 0.8, 1], 5, 3), LEAF2)),
	...[0, 1, 2].map((n) => p(taper(0.008, 0.006, 0.014, -0.03, 0.08, 0.02 + n * 0.018, 6), TILE)),
	p(box(0.03, 0.03, 0.04, -0.025, 0.04, 0.0).rotateY(0.2), [0.55, 0.42, 0.25]),
	p(post(0.008, 0.016, -0.02, 0.032, 0.05, 8), [0.3, 0.6, 0.4]),
	p(beam([-0.02, 0.036, 0.058], [-0.02, 0.044, 0.07], 0.003), [0.3, 0.6, 0.4]),
];

/** A workbench with a vice at one end, tools on it and a board of them behind. */
const workbench = (): Part[] => {
	const [L, D, H] = [0.19, 0.06, 0.075];
	return [
		p(box(D, 0.008, L, -D / 2, H, 0), WOOD),
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.007, H, 0.007, -D / 2 + (sx * (D - 0.008)) / 2, H / 2, (sz * (L - 0.01)) / 2), FRAME))),
		p(box(D - 0.006, 0.005, L - 0.012, -D / 2, 0.02, 0), FRAME),
		// The vice, its jaws over the front edge and its bar.
		p(box(0.022, 0.012, 0.022, -D + 0.008, H + 0.01, L / 2 - 0.03), [0.2, 0.36, 0.52]),
		...[0, 1].map((n) => p(box(0.006, 0.014, 0.024, -D + 0.002 - n * 0.008, H + 0.022, L / 2 - 0.03), DARK)),
		p(beam([-D - 0.012, H + 0.012, L / 2 - 0.046], [-D - 0.012, H + 0.012, L / 2 - 0.014], 0.003), STEEL),
		// Tools: a hammer, a spanner, a red box of them.
		p(beam([-0.03, H + 0.006, -0.02], [-0.03, H + 0.006, 0.02], 0.004), WOOD),
		p(box(0.016, 0.008, 0.007, -0.03, H + 0.008, 0.022), DARK),
		p(box(0.004, 0.002, 0.03, -0.045, H + 0.005, -0.03).rotateY(0.5), STEEL),
		p(box(0.022, 0.018, 0.04, -0.02, H + 0.013, -0.065), RED),
		p(box(0.008, 0.004, 0.03, -0.02, H + 0.024, -0.065), DARK),
		// The pegboard behind, with tools hung on it, and a lamp over the work.
		p(box(0.005, 0.085, L, -0.003, H + 0.05, 0), [0.72, 0.62, 0.46]),
		...Array.from({ length: 7 }, (_, n) => p(box(0.004, 0.02 + (n % 3) * 0.008, 0.006, -0.008, H + 0.06, -L / 2 + 0.03 + n * 0.022), n % 3 ? STEEL : RED)),
		p(box(0.02, 0.006, L * 0.7, -0.015, H + 0.095, 0), DARK),
		p(box(0.012, 0.003, L * 0.6, -0.018, H + 0.091, 0), LAMP),
		// Crates under it.
		p(box(0.044, 0.03, 0.06, -0.03, 0.038, -0.05), [0.2, 0.4, 0.62]),
		p(box(0.044, 0.024, 0.05, -0.03, 0.035, 0.05), CARD),
	];
};
/** Steel shelving along a wall, stacked with crates and boxes. */
const shelving = (seed: number): Part[] => {
	const [L, D] = [0.18, 0.046];
	const tints: readonly Rgb[] = [CARD, [0.2, 0.4, 0.62], ORANGE, [0.3, 0.5, 0.3], [0.6, 0.6, 0.58]];
	const parts: Part[] = [...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.006, 0.18, 0.006, -D / 2 + (sx * (D - 0.006)) / 2, 0.09, (sz * (L - 0.006)) / 2), FRAME)))];
	for (const [n, y] of [0.012, 0.06, 0.108, 0.156].entries()) {
		parts.push(p(box(D, 0.004, L, -D / 2, y, 0), STEEL));
		let z = -L / 2 + 0.006;
		for (let k = 0; z < L / 2 - 0.03; k++) {
			const w = 0.034 + 0.012 * ((seed + n + k) % 3);
			const h = 0.026 + 0.01 * ((seed * 3 + n + k * 2) % 3);
			if (z + w > L / 2 - 0.004) break;
			const tint = tints[(seed + n * 2 + k) % tints.length] as Rgb;
			parts.push(p(box(D - 0.008, h, w - 0.004, -D / 2, y + 0.002 + h / 2, z + w / 2), tint), p(box(D - 0.004, 0.004, w - 0.002, -D / 2, y + 0.002 + h, z + w / 2), shade(tint, 0.75)));
			z += w;
		}
	}
	return parts;
};
/** A rack of diving gear: wetsuits hung on a rail, tanks standing in a frame, fins and masks on a shelf. */
const diveRack = (): Part[] => {
	const L = 0.22;
	const suit = (z: number, stripe: Rgb): Part[] => [
		p(beam([-0.02, 0.16, z - 0.012], [-0.02, 0.165, z], 0.003), STEEL),
		p(beam([-0.02, 0.165, z], [-0.02, 0.16, z + 0.012], 0.003), STEEL),
		p(box(0.012, 0.055, 0.03, -0.02, 0.13, z), DARK),
		...[-1, 1].map((s) => p(box(0.01, 0.045, 0.008, -0.02, 0.135, z + s * 0.02), DARK)),
		...[-1, 1].map((s) => p(box(0.01, 0.05, 0.012, -0.02, 0.078, z + s * 0.008), DARK)),
		p(box(0.013, 0.008, 0.031, -0.02, 0.125, z), stripe),
	];
	return [
		...[-1, 1].map((s) => p(box(0.008, 0.18, 0.008, -0.02, 0.09, (s * L) / 2), FRAME)),
		p(box(0.006, 0.006, L, -0.02, 0.172, 0), FRAME),
		...suit(-0.07, YELLOW),
		...suit(-0.015, BLUE),
		...suit(0.04, RED),
		// Tanks, yellow, valves up, against a bar.
		...[0.07, 0.092].flatMap((z) => [p(post(0.011, 0.07, -0.018, 0.037, z, 8), YELLOW), p(dome(0.011, -0.018, 0.072, z, 8), YELLOW), p(box(0.006, 0.012, 0.006, -0.018, 0.088, z), DARK)]),
		p(box(0.006, 0.006, 0.05, -0.006, 0.05, 0.081), FRAME),
		// A low shelf with fins and masks.
		p(box(0.04, 0.004, 0.13, -0.022, 0.03, -0.04), STEEL),
		...[-0.08, -0.06].map((z) => p(box(0.032, 0.003, 0.012, -0.022, 0.034, z), [0.15, 0.4, 0.7])),
		...[-0.025, -0.005].map((z) => p(box(0.014, 0.01, 0.016, -0.03, 0.037, z), [0.1, 0.12, 0.14])),
	];
};
/** A roll-around tool chest: a stack of red drawers on castors, a top box with its lid shut. */
const toolChest = (): Part[] => [
	p(box(0.04, 0.07, 0.07, -0.02, 0.042, 0), RED),
	...[0.022, 0.038, 0.054, 0.07].flatMap((y) => [p(box(0.002, 0.002, 0.066, -0.0405, y, 0), shade(RED, 0.6)), p(box(0.004, 0.003, 0.03, -0.042, y - 0.006, 0), STEEL)]),
	p(box(0.038, 0.02, 0.068, -0.02, 0.087, 0), shade(RED, 0.85)),
	p(box(0.004, 0.004, 0.03, -0.04, 0.09, 0), STEEL),
	...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(wheel(0.004, 0.004, -0.02 + sx * 0.014, 0.004, sz * 0.028, 6), DARK))),
];
/** A table for four with its chairs round it. */
const messTable = (): Part[] => [
	p(post(0.05, 0.005, 0, 0.062, 0, 12), WOOD),
	p(post(0.008, 0.06, 0, 0.03, 0, 6), DARK),
	p(post(0.024, 0.004, 0, 0.002, 0, 8), DARK),
	p(blob(0.01, 0.01, 0.07, 0.01, [1, 0.6, 1], 6, 3), WHITE),
	...[0, 1, 2, 3].flatMap((n) => {
		const a = (n * Math.PI) / 2 + Math.PI / 4;
		const [x, z] = [0.07 * Math.cos(a), 0.07 * Math.sin(a)];
		return [p(box(0.03, 0.004, 0.03, 0, 0, 0).rotateY(-a).translate(x, 0.038, z), FABRICS[n % 3] as Rgb), p(box(0.004, 0.034, 0.028, 0.016, 0, 0).rotateY(-a).translate(x, 0.056, z), shade(WOOD, 0.8)), ...[-1, 1].map((s) => p(box(0.004, 0.036, 0.004, 0, 0.018, 0).translate(0.012 * Math.cos(a) - s * 0.012 * Math.sin(a), 0, 0.012 * Math.sin(a) + s * 0.012 * Math.cos(a)).translate(x, 0, z), DARK))];
	}),
];
/** An easy chair, facing -x. */
const armchair = (fabric: Rgb): Part[] => [
	p(box(0.05, 0.024, 0.05, 0, 0.014, 0), fabric),
	p(box(0.046, 0.012, 0.044, -0.002, 0.032, 0), shade(fabric, 1.1)),
	p(box(0.012, 0.05, 0.05, 0.02, 0.05, 0), fabric),
	...[-1, 1].map((s) => p(box(0.05, 0.02, 0.008, 0, 0.036, s * 0.022), shade(fabric, 0.9))),
];
/** A dive compressor on its frame: motor, pump and a bottle lying on its side. */
const compressor = (): Part[] => [
	p(box(0.06, 0.008, 0.09, -0.03, 0.004, 0), FRAME),
	p(box(0.04, 0.04, 0.04, -0.03, 0.028, -0.022), RED),
	p(wheel(0.016, 0.03, -0.03, 0.032, 0.02, 8).rotateY(0).translate(0, 0, 0), [0.75, 0.75, 0.72]),
	p(wheel(0.014, 0.05, -0.03, 0.06, 0.012, 8).rotateY(0), [0.3, 0.32, 0.36]),
	p(beam([-0.03, 0.048, -0.022], [-0.03, 0.06, 0.0], 0.004), BRASS),
];

/** Something fitted in a room: what it is, where its foot stands, which way it is turned, and whether it is in the way. */
type Fitting = { make: () => Part[]; x: number; z: number; turn: number; walk?: boolean };
/** A fitting stood against wall `n` (the wall of edge n), `along` it from the middle, its back to the wall. */
const onWall = (n: number, along: number, make: () => Part[], x = BACK): Fitting => {
	const a = (n * Math.PI) / 3;
	return { make, x: x * Math.cos(a) - along * Math.sin(a), z: x * Math.sin(a) + along * Math.cos(a), turn: -a };
};
/** A fitting in the corner of the room toward corner `k`, `r` out from the middle and `side` across, turned `turn` from facing out. */
const inCorner = (k: number, r: number, make: () => Part[], side = 0, turn = 0, walk = false): Fitting => {
	const a = Math.PI / 6 + (k * Math.PI) / 3;
	return { make, x: r * Math.cos(a) - side * Math.sin(a), z: r * Math.sin(a) + side * Math.cos(a), turn: turn - a, walk };
};
/** A curved banquette round a low table, toward corner `k`, so whoever sits on it looks out at the glass. */
const nook = (k: number, fabric: Rgb): Fitting[] => {
	const [r, rho, count, spread] = [0.5, 0.13, 5, 2.2];
	const len = 2 * rho * Math.sin(spread / count / 2) * 1.04;
	return [
		...Array.from({ length: count }, (_, n) => {
			const phi = Math.PI + (n - (count - 1) / 2) * (spread / count);
			return inCorner(k, r + rho * Math.cos(phi), () => banquette(len, fabric), rho * Math.sin(phi), -phi - Math.PI);
		}),
		inCorner(k, r, lowTable),
		inCorner(k, r - 0.04, () => rug(0.17, [0.8, 0.7, 0.52]), 0, 0, true),
	];
};
const FITTINGS: Record<SeaFit, () => Fitting[]> = {
	lounge: () => [
		...nook(1, FABRICS[0] as Rgb),
		...nook(3, FABRICS[1] as Rgb),
		...nook(5, FABRICS[2] as Rgb),
		inCorner(0, 0.68, () => pottedPlant(0)),
		inCorner(2, 0.68, () => pottedPlant(2)),
		inCorner(4, 0.68, () => pottedPlant(1)),
		onWall(2, -0.2, () => sideboard(0.2)),
		onWall(4, 0.2, () => sideboard(0.2)),
		onWall(0, 0.26, floorLamp, 0.62),
		onWall(0, -0.26, () => pottedPlant(1), 0.62),
		inCorner(2, 0.42, () => pottedPlant(0)),
		inCorner(4, 0.42, () => pottedPlant(2)),
	],
	bunks: () => [
		onWall(3, 0.17, () => bunkBed([[0.2, 0.36, 0.6], [0.64, 0.3, 0.24]])),
		onWall(3, -0.17, () => bunkBed([[0.3, 0.5, 0.3], [0.8, 0.58, 0.22]])),
		onWall(2, 0.27, lockers),
		onWall(4, -0.27, lockers),
		onWall(1, -0.22, desk),
		onWall(5, 0.22, desk),
		onWall(2, -0.24, () => pottedPlant(1)),
		onWall(0, 0.26, () => shelving(4), 0.66),
		inCorner(3, 0.36, () => rug(0.13, [0.62, 0.52, 0.4]), 0, 0, true),
		inCorner(1, 0.5, messTable),
		inCorner(5, 0.56, () => armchair(FABRICS[0] as Rgb), 0, Math.PI),
		inCorner(5, 0.66, floorLamp, 0.07),
		inCorner(4, 0.68, () => pottedPlant(0)),
		inCorner(0, 0.68, () => pottedPlant(2)),
	],
	garden: () => [
		...[1, 2, 4, 5].flatMap((n) => [onWall(n, 0.2, () => growRack()), onWall(n, -0.2, () => growRack())]),
		onWall(3, 0.21, waterTank, BACK),
		onWall(3, -0.2, pottingBench),
		onWall(0, 0.25, () => growRack(0.16)),
		onWall(0, -0.25, () => growRack(0.16)),
		inCorner(2, 0.42, () => pottedPlant(2)),
		inCorner(3, 0.42, () => pottedPlant(0)),
	],
	workshop: () => [
		onWall(3, 0.17, workbench),
		onWall(3, -0.17, workbench),
		onWall(2, 0.2, () => shelving(0)),
		onWall(2, -0.2, () => shelving(3)),
		onWall(4, 0.2, () => shelving(5)),
		onWall(4, -0.2, () => shelving(1)),
		onWall(1, -0.2, diveRack),
		onWall(5, 0.2, diveRack),
		onWall(1, 0.24, compressor),
		onWall(5, -0.24, () => shelving(2)),
		inCorner(3, 0.44, toolChest, 0, Math.PI),
	],
};
const fittingParts = (fit: SeaFit): Part[] => FITTINGS[fit]().flatMap(({ make, x, z, turn }) => make().map((g) => g.rotateY(turn).translate(x, 0, z)));
/** For each fitting that is in the way, its footprint about its own foot: [x0, z0, x1, z1]. */
const footprints = new Map<SeaFit, { x: number; z: number; turn: number; box: readonly [number, number, number, number] }[]>();
/**
 * Whether the fittings of a sea room stop somebody walking at a point `x`, `z` from the room's middle (in the same
 * frame as `seaRoomParts`). Only what stands on the floor counts, padded for the body; walls and the well are the game's.
 */
export const seaRoomSolid = (fit: SeaFit, x: number, z: number): boolean => {
	let made = footprints.get(fit);
	if (!made) {
		made = FITTINGS[fit]()
			.filter((f) => !f.walk)
			.map(({ make, x, z, turn }) => {
				const g = mergeGeometries(make().map((part) => (part.index ? part.toNonIndexed() : part)));
				g.computeBoundingBox();
				const b = g.boundingBox as THREE.Box3;
				g.dispose();
				return { x, z, turn, box: [b.min.x, b.min.z, b.max.x, b.max.z] as const };
			});
		footprints.set(fit, made);
	}
	const PAD = 0.02;
	for (const f of made) {
		const [dx, dz] = [x - f.x, z - f.z];
		const [c, s] = [Math.cos(f.turn), Math.sin(f.turn)];
		// Back into the fitting's own frame: undo rotateY(turn).
		const [lx, lz] = [dx * c - dz * s, dx * s + dz * c];
		if (lx > f.box[0] - PAD && lx < f.box[2] + PAD && lz > f.box[1] - PAD && lz < f.box[3] + PAD) return true;
	}
	return false;
};

/** A level of sea room, in its three lots. */
const seaRoom = (level: number, joins: readonly boolean[], fit: SeaFit, below: boolean): SeaLots => {
	const room = seaShell(below);
	const add = (made: SeaLots, a = 0) => {
		room.outside.push(...toward(a, made.outside));
		room.inside.push(...toward(a, made.inside));
		room.glass.push(...toward(a, made.glass));
	};
	for (let n = 0; n < 6; n++) {
		add(seaWall(Boolean(joins[n]), level === 1), (n * Math.PI) / 3);
		if (joins[n]) add(seaTunnel(), (n * Math.PI) / 3);
	}
	room.inside.push(...fittingParts(fit));
	// The ladder: up to the level over this one, or from the first level up through the hull to the hatch in the deck.
	const floor = SEA_ROOM.top - level * SH;
	room.inside.push(...shaftLadder(0, level === 1 ? -floor : SH));
	if (level === 1) {
		// The trunk it climbs through the hull, hidden in the hull but for its foot.
		const [h, y] = [-floor - SH, SH + (-floor - SH) / 2];
		room.inside.push(...[-1, 1].flatMap((s) => [p(box(SHAFT.half * 2 + 0.02, h, 0.01, SHAFT.x, y, s * (SHAFT.half + 0.005)), FRAME), p(box(0.01, h, SHAFT.half * 2 + 0.02, SHAFT.x + s * (SHAFT.half + 0.005), y, SHAFT.z), FRAME)]));
	}
	for (const g of [...room.outside, ...room.inside, ...room.glass]) g.translate(0, floor, 0);
	// The hatch's coaming on the deck above.
	if (level === 1) room.outside.push(...[-1, 1].flatMap((side) => [p(box(0.2, 0.03, 0.016, SHAFT.x, 0.015, side * 0.09), YELLOW), p(box(0.016, 0.03, 0.2, SHAFT.x + side * 0.09, 0.015, 0), YELLOW)]), p(box(0.17, 0.004, 0.17, SHAFT.x, 0.004, 0), DARK));
	return room;
};

/**
 * One level of sea room under a deck: level 1 hangs from the hull, each level under the one before. A steel frame of
 * columns and ring beams, acrylic between the frames, a plated floor and ceiling, lights, the ladder well at (0.5, 0)
 * and the room's fittings. `joins[n]` opens the middle of wall n into half a glass tunnel toward the deck across edge
 * n; `below` cuts a hatch in the floor for the ladder of a level under this one. Drawn from the deck's planks at 0.
 */
export const seaRoomParts = (level: number, joins: readonly boolean[], fit: SeaFit, below: boolean): Part[] => {
	const { outside, inside, glass } = seaRoom(level, joins, fit, below);
	return [...outside, ...inside, ...glass];
};

/** Grey concrete, for sinkers on the seabed. */
const CONCRETE_GREY: Rgb = [0.6, 0.62, 0.62];
/** How wide a glass dome under the water is, from its middle to its glass at the floor. */
export const DOME_RADIUS = 0.8;
/** How high the dome's steel ring stands before the glass begins, and the heights its bands of glass rise between, as angles up from level. */
const DOME_KNEE = 0.035;
const DOME_BANDS = [0, 0.44, 0.9, 1.25, Math.PI / 2] as const;
/** A flat many-sided shape of radius `r` with square holes [x, z, half] in it. */
const discShape = (r: number, holes: readonly (readonly [number, number, number])[] = [], sides = 36) => {
	const shape = new THREE.Shape(Array.from({ length: sides }, (_, k) => new THREE.Vector2(r * Math.cos((k * 2 * Math.PI) / sides), r * Math.sin((k * 2 * Math.PI) / sides))));
	for (const [x, z, h] of holes) shape.holes.push(new THREE.Path([new THREE.Vector2(x - h, z - h), new THREE.Vector2(x + h, z - h), new THREE.Vector2(x + h, z + h), new THREE.Vector2(x - h, z + h)]));
	return shape;
};
/** A flat four-cornered pane through four points, seen from both sides. */
const domePane = (a: Xyz, b: Xyz, c: Xyz, d: Xyz) => {
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c], 3));
	g.computeVertexNormals();
	return g;
};
/** A point on the dome, `a` round from +x toward +z and `e` up from level. */
const onDome = (a: number, e: number, r = DOME_RADIUS): Xyz => [r * Math.cos(e) * Math.cos(a), DOME_KNEE + r * Math.sin(e), r * Math.cos(e) * Math.sin(a)];

/**
 * A glass dome under the water, its floor where level `level` of the rooms under a deck would have theirs: a round
 * steel floor on a ring, a dome of acrylic panes in twelve gores and four bands between steel ribs, a lamp at its
 * crown, its fittings, and a moon pool at (0.5, 0) to swim in and out by, with a ladder down into the sea. `joins[n]`
 * opens the foot of the gore facing edge n into a doorway and half a tunnel to the room across that edge. It is held
 * down by three wires to sinkers on the seabed, `depth` under its floor. Drawn from the deck's planks' height at 0.
 */
const seaDome = (level: number, joins: readonly boolean[], fit: SeaFit, depth: number): SeaLots => {
	const { outside, inside, glass } = lots();
	const R = DOME_RADIUS;
	const pool = [[SHAFT.x, SHAFT.z, SHAFT.half] as const];
	// The floor: a plate on a ring beam, and a deck laid on it, round the moon pool.
	outside.push(p(plate(discShape(R + 0.035, pool), 0, 0.03), HULL), p(new THREE.CylinderGeometry(R + 0.04, R + 0.04, 0.06, 36, 1, true).translate(0, -0.01, 0), FRAME));
	inside.push(p(plate(discShape(R - 0.02, pool), 0.004, 0.004), SOLE));
	// The knee: a short band of steel round the foot of the glass.
	outside.push(p(new THREE.CylinderGeometry(R + 0.006, R + 0.006, DOME_KNEE, 36, 1, true).translate(0, DOME_KNEE / 2, 0), HULL));
	const GORES = 12;
	const span = (2 * Math.PI) / GORES;
	for (let k = 0; k < GORES; k++) {
		const [a0, a1] = [(k - 0.5) * span, (k + 0.5) * span];
		// The gore facing a joined edge opens at its foot into a doorway.
		const door = k % 2 === 0 && joins[k / 2];
		for (let b = 0; b < DOME_BANDS.length - 1; b++) {
			const [e0, e1] = [DOME_BANDS[b] as number, DOME_BANDS[b + 1] as number];
			if (door && b === 0) continue;
			if (b === DOME_BANDS.length - 2) glass.push(p(domePane(onDome(a0, e0), onDome(a1, e0), onDome(a1, e1 - 0.001), onDome(a0, e1 - 0.001)), SEA_GLASS));
			else glass.push(p(domePane(onDome(a0, e0), onDome(a1, e0), onDome(a1, e1), onDome(a0, e1)), SEA_GLASS));
		}
		// The rib between this gore and the next, from the knee to the crown, and the ring beams across the gore.
		for (let b = 0; b < DOME_BANDS.length - 2; b++) outside.push(p(beam(onDome(a1, DOME_BANDS[b] as number, R + 0.008), onDome(a1, DOME_BANDS[b + 1] as number, R + 0.008), 0.016, 0.022), FRAME));
		outside.push(p(beam(onDome(a1, DOME_BANDS[3], R + 0.008), onDome(a1, Math.PI / 2 - 0.12, R + 0.008), 0.014, 0.018), FRAME));
		for (const e of [DOME_BANDS[1], DOME_BANDS[2], DOME_BANDS[3]]) outside.push(p(beam(onDome(a0, e, R + 0.006), onDome(a1, e, R + 0.006), 0.012, 0.016), FRAME));
		// A lamp on every other rib, inside, a little over head height.
		if (k % 2) inside.push(p(box(0.014, 0.022, 0.024, 0, 0, 0).translate(...onDome(a1, 0.5, R - 0.03)), LAMP));
	}
	// The crown: a steel ring that the ribs meet, a vent and a lamp hanging under it.
	outside.push(p(post(0.1, 0.03, 0, DOME_KNEE + R - 0.01, 0, 12), FRAME));
	inside.push(p(post(0.004, 0.16, 0, DOME_KNEE + R - 0.1, 0, 5), DARK), p(taper(0.03, 0.06, 0.05, 0, DOME_KNEE + R - 0.2, 0, 10), FRAME), p(post(0.05, 0.006, 0, DOME_KNEE + R - 0.226, 0, 10), LAMP));
	// Doorways where tunnels join: a steel portal across the foot of the gore, with the door's frame round it, and half a tunnel beyond.
	for (let n = 0; n < 6; n++) {
		if (!joins[n]) continue;
		const at = R * Math.cos(span / 2) - 0.01;
		const [hw, hh] = [R * Math.sin(span / 2), DOME_KNEE + R * Math.sin(DOME_BANDS[1])];
		const outline = doorOutline(DOORWAY.w, DOORWAY.h, DOORWAY.cut);
		const shape = new THREE.Shape([new THREE.Vector2(-hw, 0), ...outline.map(([u, v]) => new THREE.Vector2(u, v)), new THREE.Vector2(hw, 0), new THREE.Vector2(hw * 0.94, hh), new THREE.Vector2(-hw * 0.94, hh)]);
		const parts: SeaLots = lots();
		parts.outside.push(p(new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: false, curveSegments: 1 }).rotateY(-TURN).translate(at + 0.014, 0, 0), HULL));
		parts.inside.push(...bars(at - 0.006, outline.map(([u, v]) => [u * 1.12, v + (v > 0 ? 0.012 : 0)] as [number, number]), 0.02, 0.022, FRAME));
		parts.inside.push(p(box(0.004, 0.012, 0.06, at - 0.016, DOORWAY.h + 0.03, 0), YELLOW));
		const tube = seaTunnel(at);
		for (const [into, from] of [[parts.outside, tube.outside], [parts.inside, tube.inside], [parts.glass, tube.glass]] as const) into.push(...from);
		outside.push(...toward((n * Math.PI) / 3, parts.outside));
		inside.push(...toward((n * Math.PI) / 3, parts.inside));
		glass.push(...toward((n * Math.PI) / 3, parts.glass));
	}
	inside.push(...fittingParts(fit));
	// The moon pool: a yellow coaming round the opening, the sea standing in it, a trunk down through the floor and a ladder into the water.
	inside.push(
		...[-1, 1].flatMap((s) => [p(box(SHAFT.half * 2 + 0.02, 0.016, 0.01, SHAFT.x, 0.012, s * (SHAFT.half + 0.005)), YELLOW), p(box(0.01, 0.016, SHAFT.half * 2 + 0.02, SHAFT.x + s * (SHAFT.half + 0.005), 0.012, SHAFT.z), YELLOW)]),
		...shaftLadder(-0.16, 0.06),
		...[-0.033, 0.033].map((z) => p(beam([SHAFT.ladder, 0.06, z], [SHAFT.ladder - 0.03, 0.09, z], 0.008), STEEL)),
	);
	outside.push(...[-1, 1].flatMap((s) => [p(box(SHAFT.half * 2 + 0.02, 0.08, 0.008, SHAFT.x, -0.04, s * (SHAFT.half + 0.004)), FRAME), p(box(0.008, 0.08, SHAFT.half * 2 + 0.02, SHAFT.x + s * (SHAFT.half + 0.004), -0.04, SHAFT.z), FRAME)]));
	glass.push(p(box(SHAFT.half * 2, 0.002, SHAFT.half * 2, SHAFT.x, -0.045, SHAFT.z), [0.3, 0.6, 0.66]));
	// Floodlights on the ring, out over the water.
	for (let k = 0; k < 6; k++) {
		const a = Math.PI / 6 + (k * Math.PI) / 3;
		outside.push(p(box(0.03, 0.024, 0.03, R + 0.05, 0.0, 0).rotateY(-a), DARK), p(box(0.004, 0.018, 0.024, R + 0.066, 0.0, 0).rotateY(-a), LAMP));
	}
	// Held down: three wires from padeyes under the floor to concrete sinkers on the seabed.
	if (depth > 0.1)
		for (let k = 0; k < 3; k++) {
			const a = Math.PI / 2 + (k * 2 * Math.PI) / 3;
			const [x, z, wx, wz] = [0.6 * Math.cos(a), 0.6 * Math.sin(a), 0.9 * Math.cos(a), 0.9 * Math.sin(a)];
			outside.push(p(box(0.05, 0.03, 0.05, x, -0.03, z), FRAME), p(beam([x, -0.04, z], [wx, -depth + 0.05, wz], 0.006), DARK), p(box(0.16, 0.08, 0.16, wx, -depth + 0.03, wz).rotateY(a), CONCRETE_GREY), p(box(0.04, 0.03, 0.04, wx, -depth + 0.085, wz), FRAME));
		}
	const floor = SEA_ROOM.top - level * SH;
	for (const g of [...outside, ...inside, ...glass]) g.translate(0, floor, 0);
	return { outside, inside, glass };
};
/** A glass dome's parts, all in one list: for the gallery. */
export const seaDomeParts = (level: number, joins: readonly boolean[], fit: SeaFit, depth: number): Part[] => {
	const { outside, inside, glass } = seaDome(level, joins, fit, depth);
	return [...outside, ...inside, ...glass];
};

/** Where a stair runs on a deck: a strip inside one edge, drawn here for edge 0 (facing +x). What stands lower than `over` in it is stepped over. */
const STAIR = { x0: 0.58, x1: 0.8, z0: -0.4, z1: 0.36, over: 0.3 };
const extents = new Map<string, { height: number; clear: boolean[] }>();
/**
 * How tall a build stands at a level, and for each of the deck's six edges whether the build leaves the strip a stair
 * would take inside that edge clear (edge n faces n × 60° from +x toward +z, for a build that has not been turned).
 */
export const extentOf = (build: BuildId, level: number) => {
	const key = `${build}${level}`;
	let made = extents.get(key);
	if (made) return made;
	let height = 0;
	const clear = [true, true, true, true, true, true];
	const hit = (x: number, y: number, z: number) => {
		if (y <= STAIR.over) return;
		for (let n = 0; n < 6; n++) {
			if (!clear[n]) continue;
			// Turned back onto edge 0.
			const [c, s] = [Math.cos((n * Math.PI) / 3), Math.sin((n * Math.PI) / 3)];
			const [lx, lz] = [x * c + z * s, -x * s + z * c];
			if (lx > STAIR.x0 && lx < STAIR.x1 && lz > STAIR.z0 && lz < STAIR.z1) clear[n] = false;
		}
	};
	for (const part of MAKERS[build as BuildId | ClimateBuild](level)) {
		const at = part.getAttribute("position");
		for (let i = 0; i + 2 < at.count; i += 3) {
			const [ax, ay, az, bx, by, bz, cx, cy, cz] = [at.getX(i), at.getY(i), at.getZ(i), at.getX(i + 1), at.getY(i + 1), at.getZ(i + 1), at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2)];
			height = Math.max(height, ay, by, cy);
			// Points across the face, not only its corners: a wide wall can cross the strip with every corner outside it.
			const steps = Math.min(12, 1 + Math.ceil(Math.max(Math.hypot(bx - ax, bz - az), Math.hypot(cx - ax, cz - az), Math.hypot(cx - bx, cz - bz)) / 0.08));
			for (let u = 0; u <= steps; u++) {
				for (let v = 0; v <= steps - u; v++) {
					const [a, b] = [u / steps, v / steps];
					hit(ax + (bx - ax) * a + (cx - ax) * b, ay + (by - ay) * a + (cy - ay) * b, az + (bz - az) * a + (cz - az) * b);
				}
			}
		}
		part.dispose();
	}
	made = { height, clear };
	extents.set(key, made);
	return made;
};
/** How many sixths of a turn deck `owner`'s build is given: houses face different ways, everything else none. */
export const turnOf = (build: string, owner: number) => (build === "house" ? Math.floor(Math.abs(Math.sin(owner * 91.7)) * 6) % 6 : 0);

/** Builds whose roofs, walls and shutters are painted differently from one deck to the next. */
const VARIED = new Set<string>(["house", "school", "clinic", "hall", "market", "factory", "aquarium", "station", "comms", "lighthouse"]);
/**
 * What on a deck is solid to somebody walking it: a grid over the deck, a cell marked wherever a shape has anything
 * between shin and head height (`lift` is the height of the floor walked on). A shape that closes a space off (the
 * walls of a house) is solid all through, so nobody is shut inside one.
 */
const GRID = { cell: 0.03, half: 1.08, n: 72 } as const;
const BODY = { low: 0.04, high: 0.2 } as const;
export type Solid = Uint8Array;
export const solidOf = (shape: THREE.BufferGeometry, lift = 0, fill = true): Solid => {
	const { cell, half, n } = GRID;
	const mask = new Uint8Array(n * n);
	const [lo, hi] = [lift + BODY.low, lift + BODY.high];
	const at = shape.getAttribute("position");
	const mark = (x: number, z: number) => {
		const [i, j] = [Math.floor((x + half) / cell), Math.floor((z + half) / cell)];
		if (i >= 0 && j >= 0 && i < n && j < n) mask[j * n + i] = 1;
	};
	for (let i = 0; i + 2 < at.count; i += 3) {
		const [ax, ay, az, bx, by, bz, cx, cy, cz] = [at.getX(i), at.getY(i), at.getZ(i), at.getX(i + 1), at.getY(i + 1), at.getZ(i + 1), at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2)];
		if (Math.max(ay, by, cy) < lo || Math.min(ay, by, cy) > hi) continue;
		const steps = Math.min(60, 1 + Math.ceil(Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - ax, cy - ay, cz - az), Math.hypot(cx - bx, cy - by, cz - bz)) / (cell * 0.6)));
		for (let u = 0; u <= steps; u++) {
			for (let v = 0; v <= steps - u; v++) {
				const [a, b] = [u / steps, v / steps];
				const y = ay + (by - ay) * a + (cy - ay) * b;
				if (y >= lo && y <= hi) mark(ax + (bx - ax) * a + (cx - ax) * b, az + (bz - az) * a + (cz - az) * b);
			}
		}
	}
	if (!fill) return mask;
	// What cannot be reached from the grid's edge is inside something: solid too.
	const open = new Uint8Array(n * n);
	const queue: number[] = [];
	const visit = (k: number) => {
		if (!mask[k] && !open[k]) {
			open[k] = 1;
			queue.push(k);
		}
	};
	for (let k = 0; k < n; k++) for (const edge of [k, (n - 1) * n + k, k * n, k * n + n - 1]) visit(edge);
	while (queue.length) {
		const k = queue.pop() as number;
		const [i, j] = [k % n, Math.floor(k / n)];
		if (i > 0) visit(k - 1);
		if (i < n - 1) visit(k + 1);
		if (j > 0) visit(k - n);
		if (j < n - 1) visit(k + n);
	}
	for (let k = 0; k < n * n; k++) if (!open[k]) mask[k] = 1;
	// Only what has some breadth to it stops a walker: anything under a metre through (a fence, a post, a washing line,
	// a flower box, a lamp, a crate on its own) is stepped round or over without a thought. Walls, with the rooms
	// behind them filled in above, stay.
	const thick = new Uint8Array(n * n);
	const cellOf = (m: Uint8Array, i: number, j: number) => (i >= 0 && j >= 0 && i < n && j < n ? m[j * n + i] : 0);
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (mask[j * n + i] && cellOf(mask, i - 1, j) && cellOf(mask, i + 1, j) && cellOf(mask, i, j - 1) && cellOf(mask, i, j + 1)) thick[j * n + i] = 1;
	const out = new Uint8Array(n * n);
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (thick[j * n + i] || cellOf(thick, i - 1, j) || cellOf(thick, i + 1, j) || cellOf(thick, i, j - 1) || cellOf(thick, i, j + 1)) out[j * n + i] = mask[j * n + i] as number;
	return out;
};
/** Whether a point (from the shape's own middle, in its own frame) is solid, for a body `girth` across. */
export const solidAt = (mask: Solid, x: number, z: number, girth = 0.028) => {
	const { cell, half, n } = GRID;
	for (const [ox, oz] of [[0, 0], [girth, 0], [-girth, 0], [0, girth], [0, -girth]] as const) {
		const [i, j] = [Math.floor((x + ox + half) / cell), Math.floor((z + oz + half) / cell)];
		if (i >= 0 && j >= 0 && i < n && j < n && mask[j * n + i]) return true;
	}
	return false;
};
/** A solid as rows of text, for looking at: # solid, · clear. +z is down the page. */
export const solidText = (mask: Solid) => Array.from({ length: GRID.n }, (_, j) => Array.from({ length: GRID.n }, (_, i) => (mask[j * GRID.n + i] ? "#" : "·")).join("")).join("\n");

/**
 * Everything on one deck of a town drawn whole and standing still (another player's town, seen from this one): the
 * build as it really is, a crane's hook at rest and a wind farm's rotors, and what the deck wears round its rim.
 * In the deck's own frame, its planks at height 0. `sides[n]` is what lies across edge n, as for `dress`.
 */
export const deckParts = (use: string, level: number, owner: number, sides: readonly Side[]): Part[] => {
	const parts: Part[] = [];
	if (use !== "bare" && use in MAKERS) {
		const turn = (turnOf(use, owner) * Math.PI) / 3;
		parts.push(...MAKERS[use as BuildId | ClimateBuild](level).map((g) => (turn ? g.rotateY(turn) : g)));
		if (use === "wind") for (const [x, z, h, r] of TURBINES[Math.min(level, DRAWN_TO)] ?? []) parts.push(...rotorParts().map((g) => g.scale(r, r, r).translate(x, h, z + NOSE)));
		if (use === "port") {
			const h = portHeight(level);
			parts.push(...HOOK.carriage().map((g) => g.translate(-0.12, h, 0)), ...HOOK.falls().map((g) => g.scale(1, 0.34, 1).translate(-0.12, h + 0.01, 0)), ...HOOK.load().map((g) => g.translate(-0.12, h - 0.33, 0)));
		}
	}
	for (let n = 0; n < 6; n++) {
		const key = pieceFor(use, sides[n] ?? "water", owner * 7 + n * 5);
		if (key) parts.push(...onSide(0, dressOf(key)).map((g) => g.rotateY((-n * Math.PI) / 3)));
	}
	if (DOORS.has(use)) parts.push(...onSide(0, (DRESS.front as () => Part[])()).map((g) => g.rotateY((turnOf(use, owner) * Math.PI) / 3 - TURN)));
	return parts;
};

/** What is solid of a build at a level, and of an upper deck seen from below: for tests and for looking at. */
export const buildSolid = (build: BuildId, level: number) => solidOf(mergeGeometries(MAKERS[build as BuildId | ClimateBuild](level)), build === "dock" ? DOCK_DECK : 0);
export const dressSolid = (key: string) => solidOf(mergeGeometries(onSide(0, dressOf(key))), 0, false);
export const upperSolid = (high: boolean) => solidOf(mergeGeometries(upperDeck(1)), high ? UPPER_HEIGHT + 0.05 : 0, false);

export const createModels = (scene: TessellateScene) => {
	/** What is on a deck or hung under it rides as the decks do; a dome's crown, built a hand under the still water, is also kept under any trough deeper than that. */
	const RIDE = vertex(DECK_CHOP, DECK_LEAN);
	const UNDER = keptUnder(RIDE, 0.03);
	const material = scene.shader(RIDE, FRAGMENT);
	/** What is seen through: the sea rooms' acrylic, drawn thinly and after the rest, and casting no shadow. */
	const seeThrough = (ride: string) => {
		const made = scene.shader(ride, glassFragment(0.22));
		made.transparent = true;
		made.depthWrite = false;
		delete made.userData.depth;
		return made;
	};
	const acrylic = seeThrough(RIDE);
	/**
	 * Inside a sea room: dry, and lit warm by its own lamps whatever the hour, so the sun (faint this deep, and in the
	 * hull's shadow), the water's blue and its dimming with depth are left off; seen from out in the water it is still
	 * lost in the murk with distance like anything else.
	 */
	const INDOORS = FRAGMENT.replace("float lit = sunlit(vWorld, N);", "float lit = 0.;").replace("col += lamplit(paint, vWorld, N);", "col += lamplit(paint, vWorld, N);\n\tcol += paint * vec3(1., .8, .6) * (.3 + .14 * max(-N.y, 0.)) * (1. + 1.6 * uNight);").replace("if (sunk > 0.) {", "if (sunk > 0.) {\n\t\tvec3 dry = col;").replace("if (uUnder > .5) {", "col = dry;\n\t\tif (uUnder > .5) {");
	const indoors = scene.shader(RIDE, INDOORS);
	const under = { material: scene.shader(UNDER, FRAGMENT), indoors: scene.shader(UNDER, INDOORS), acrylic: seeThrough(UNDER) };
	const shared = new Map<string, THREE.BufferGeometry>();
	const geometryFor = (key: string, make: () => Part[]) => {
		let made = shared.get(key);
		if (!made) {
			made = mergeGeometries(make());
			shared.set(key, made);
		}
		return made;
	};
	/** A part of a build that moves on its own: the crane's hook, the farm's trolley. */
	type Mover = { kind: "carriage" | "falls" | "load" | "cart"; mesh: THREE.Mesh; level: number };
	const standing = new Map<number, { mesh: THREE.Mesh; born: number; drones: THREE.Mesh[]; rotors: { mesh: THREE.Mesh; h: number; r: number }[]; seed: number; build: string; level: number; lift: number; movers: Mover[]; clock: number; go: number; turned: number }>();
	/** Upper decks, by the deck each stands over. */
	const raised = new Map<number, { mesh: THREE.Mesh; born: number }>();
	/** Whether a street's hub stands at a place. */
	const streetAt = (at: { x: number; z: number }) => {
		for (const { mesh, build } of standing.values()) if (build === "street" && Math.abs(mesh.position.x - at.x) < 0.2 && Math.abs(mesh.position.z - at.z) < 0.2) return true;
		return false;
	};
	const joined = new Map<string, THREE.Mesh>();
	// Dressing: every deck wears a piece on each edge, so each kind of piece is drawn once for the whole town.
	const many = scene.shader(vertexMany(DECK_CHOP, DECK_LEAN), FRAGMENT);
	const dressed = new Map<number, { x: number; z: number; pieces: (readonly [string, number])[] }>();
	const pools = new Map<string, { mesh: THREE.InstancedMesh; room: number }>();
	const wanted = new Map<string, number>();
	const placing = new THREE.Matrix4();
	let stale = false;
	let ladderPool: { mesh: THREE.InstancedMesh; room: number } | null = null;
	/** Lays every piece of dressing out again: only when some deck's has changed. */
	const lay = () => {
		stale = false;
		wanted.clear();
		for (const { pieces } of dressed.values()) for (const [key] of pieces) wanted.set(key, (wanted.get(key) ?? 0) + 1);
		for (const [key, need] of wanted) {
			const pool = pools.get(key);
			if (pool && pool.room >= need) continue;
			if (pool) scene.drop(pool.mesh);
			const room = Math.max(24, need * 2);
			const mesh = scene.adopt(new THREE.InstancedMesh(geometryFor(`dress-${key}`, () => onSide(0, dressOf(key))), many, room));
			mesh.name = `dress:${key}`;
			pools.set(key, { mesh, room });
		}
		for (const pool of pools.values()) pool.mesh.count = 0;
		for (const { x, z, pieces } of dressed.values()) {
			for (const [key, turn] of pieces) {
				const mesh = pools.get(key)?.mesh;
				if (!mesh) continue;
				placing.makeRotationY(turn).setPosition(x, FREEBOARD, z);
				mesh.setMatrixAt(mesh.count++, placing);
			}
		}
		for (const pool of pools.values()) {
			pool.mesh.instanceMatrix.needsUpdate = true;
			pool.mesh.visible = pool.mesh.count > 0;
		}
	};

	/** Takes a build off its deck, leaving the deck's dressing. */
	const lift = (owner: number) => {
		const there = standing.get(owner);
		if (!there) return;
		scene.drop(there.mesh);
		for (const drone of there.drones) scene.drop(drone);
		for (const rotor of there.rotors) scene.drop(rotor.mesh);
		for (const mover of there.movers) scene.drop(mover.mesh);
		standing.delete(owner);
	};

	/** A person, small against a deck: boots, trousers, a jacket with a collar, a head and a cap. */
	const figureParts = (jacket: Rgb): Part[] => [
		p(box(0.035, 0.1, 0.04, -0.025, 0.05, 0), DARK),
		p(box(0.035, 0.1, 0.04, 0.025, 0.05, 0), DARK),
		p(box(0.04, 0.02, 0.055, -0.025, 0.01, 0.008), TRUNK),
		p(box(0.04, 0.02, 0.055, 0.025, 0.01, 0.008), TRUNK),
		p(box(0.1, 0.12, 0.06, 0, 0.16, 0), jacket),
		p(box(0.025, 0.1, 0.03, -0.065, 0.16, 0), jacket),
		p(box(0.025, 0.1, 0.03, 0.065, 0.16, 0), jacket),
		p(box(0.026, 0.026, 0.03, -0.065, 0.1, 0), [0.88, 0.7, 0.55]),
		p(box(0.026, 0.026, 0.03, 0.065, 0.1, 0), [0.88, 0.7, 0.55]),
		p(box(0.102, 0.02, 0.062, 0, 0.108, 0), DARK),
		p(blob(0.045, 0, 0.265, 0, [1, 1, 1], 8, 6), [0.88, 0.7, 0.55]),
		p(new THREE.CylinderGeometry(0.048, 0.048, 0.025, 8).translate(0, 0.3, 0), jacket),
		p(box(0.05, 0.008, 0.04, 0, 0.292, 0.05), jacket),
	];

	let ticked = 0;
	/** Glass domes under the water, by their cell. */
	const domes = new Map<string, THREE.Mesh[]>();
	/** Sea rooms, by the deck they hang under: a mesh of each level's steel and one of its acrylic. */
	const sunkDecks = new Map<number, THREE.Mesh[]>();
	const solids = new Map<string, Solid>();
	const solidFor = (key: string, shape: () => THREE.BufferGeometry, lift = 0, fill = true) => {
		let made = solids.get(key);
		if (!made) {
			made = solidOf(shape(), lift, fill);
			solids.set(key, made);
		}
		return made;
	};
	/** A point turned back into the frame of a mesh turned `turn` about the vertical. */
	const unturned = (dx: number, dz: number, turn: number) => [dx * Math.cos(turn) - dz * Math.sin(turn), dx * Math.sin(turn) + dz * Math.cos(turn)] as const;

	return {
		/**
		 * Whether somebody walking deck `owner` is stopped at a point `dx`, `dz` from its middle: by what is built on it,
		 * by what the deck wears round its rim (rails, posts, planters), and by the stair and columns of a deck over it.
		 * `upper` is the key of the build on the deck above, when it is that deck being walked.
		 */
		/**
		 * Hangs sea rooms under deck `owner`: `rooms[0]` is level 1, under the hull, and each after it a level lower. Each
		 * level's walls open onto a tunnel where `joins` says, and has a hatch down where another level hangs under it.
		 * Null or no rooms takes them away.
		 */
		lower(owner: number, at: { x: number; z: number } | null, rooms: readonly { joins: readonly boolean[]; fit: SeaFit }[] = []) {
			for (const mesh of sunkDecks.get(owner) ?? []) scene.drop(mesh);
			sunkDecks.delete(owner);
			if (!at || !rooms.length) return;
			const meshes: THREE.Mesh[] = [];
			rooms.forEach(({ joins, fit }, n) => {
				const below = n < rooms.length - 1;
				const key = `sea:${n + 1}:${joins.reduce((bits, on, k) => bits | (on ? 1 << k : 0), 0)}:${fit}:${below}`;
				let room: SeaLots | null = null;
				const made = () => (room ??= seaRoom(n + 1, joins, fit, below));
				const outside = scene.adopt(new THREE.Mesh(geometryFor(`${key}:out`, () => made().outside), material));
				// Inside is lit by the room's own lamps, not by what light gets down through the water.
				const inside = scene.adopt(new THREE.Mesh(geometryFor(`${key}:in`, () => made().inside), indoors));
				// The acrylic is seen through, after the rest, and casts no shadow.
				const glass = scene.adopt(new THREE.Mesh(geometryFor(`${key}:glass`, () => made().glass), acrylic));
				glass.renderOrder = 2;
				for (const [mesh, part] of [[outside, "out"], [inside, "in"], [glass, "glass"]] as const) {
					mesh.position.set(at.x, FREEBOARD, at.z);
					mesh.name = `room:${part}`;
					meshes.push(mesh);
				}
			});
			sunkDecks.set(owner, meshes);
		},
		/**
		 * Stands a glass dome, filed as `key`, with its middle at `at` and its floor where level `level` of the rooms under
		 * a deck have theirs; joined across the edges `joins` says, fitted out as `fit`, held by wires `depth` down to the
		 * seabed. Null takes it away.
		 */
		dome(key: string, at: { x: number; z: number } | null, level = 1, joins: readonly boolean[] = [], fit: SeaFit = "lounge", depth = 0) {
			for (const mesh of domes.get(key) ?? []) scene.drop(mesh);
			domes.delete(key);
			if (!at) return;
			const name = `dome:${level}:${joins.reduce((bits, on, k) => bits | (on ? 1 << k : 0), 0)}:${fit}:${Math.round(depth * 20)}`;
			let made: SeaLots | null = null;
			const make = () => (made ??= seaDome(level, joins, fit, Math.round(depth * 20) / 20));
			const outside = scene.adopt(new THREE.Mesh(geometryFor(`${name}:out`, () => make().outside), under.material));
			const inside = scene.adopt(new THREE.Mesh(geometryFor(`${name}:in`, () => make().inside), under.indoors));
			const glass = scene.adopt(new THREE.Mesh(geometryFor(`${name}:glass`, () => make().glass), under.acrylic));
			glass.renderOrder = 2;
			for (const [mesh, part] of [[outside, "out"], [inside, "in"], [glass, "glass"]] as const) {
				mesh.position.set(at.x, FREEBOARD, at.z);
				mesh.name = `dome:${part}`;
			}
			domes.set(key, [outside, inside, glass]);
		},
		/** Whether the build standing on deck `key` stops a walker at a point from that deck's middle. */
		builtSolid(key: number, dx: number, dz: number) {
			const there = standing.get(key);
			if (!there || there.mesh.scale.y !== 1) return false;
			const [x, z] = unturned(dx, dz, there.mesh.rotation.y);
			const shape = `${there.build}${there.level}`;
			return solidAt(solidFor(shape, () => geometryFor(shape, () => MAKERS[there.build as BuildId | ClimateBuild](there.level))), x, z);
		},
		/** Whether the stair and columns of the deck standing over deck `owner` stop a walker on `owner`. */
		stairSolid(owner: number, dx: number, dz: number) {
			const deck = raised.get(owner);
			if (!deck) return false;
			const [x, z] = unturned(dx, dz, deck.mesh.rotation.y);
			if (deck.mesh.userData.span) return false;
			return solidAt(solidFor("upper1:low", () => geometryFor("upper1:0:deck", () => upperDeck(1)), 0, false), x, z);
		},
		solid(owner: number, dx: number, dz: number, upper: number | null = null) {
			if (upper !== null) {
				const above = standing.get(upper);
				if (above && above.mesh.scale.y === 1) {
					const [x, z] = unturned(dx, dz, above.mesh.rotation.y);
					if (solidAt(solidFor(`${above.build}${above.level}`, () => geometryFor(`${above.build}${above.level}`, () => MAKERS[above.build as BuildId | ClimateBuild](above.level))), x, z)) return true;
				}
				const deck = raised.get(owner);
				if (deck) {
					const [x, z] = unturned(dx, dz, deck.mesh.rotation.y);
					// Up here only what stands on the planks counts, not the planks.
					const shape = deck.mesh.userData.shape as string;
					if (solidAt(solidFor(`${shape}:high`, () => geometryFor(shape, () => upperDeck(1, deck.mesh.userData.open as number, deck.mesh.userData.span as boolean)), UPPER_HEIGHT + 0.05, false), x, z)) return true;
				}
				return false;
			}
			const there = standing.get(owner);
			if (there && there.mesh.scale.y === 1) {
				const [x, z] = unturned(dx, dz, there.mesh.rotation.y);
				const key = `${there.build}${there.level}`;
				if (solidAt(solidFor(key, () => geometryFor(key, () => MAKERS[there.build as BuildId | ClimateBuild](there.level)), there.build === "dock" ? DOCK_DECK : 0), x, z)) return true;
			}
			const worn = dressed.get(owner);
			if (worn) {
				for (const [key, turn] of worn.pieces) {
					if (key === "under") continue;
					const [x, z] = unturned(dx, dz, turn);
					if (solidAt(solidFor(`dress-${key}`, () => geometryFor(`dress-${key}`, () => onSide(0, dressOf(key))), 0, false), x, z)) return true;
				}
			}
			const deck = raised.get(owner);
			if (deck) {
				const [x, z] = unturned(dx, dz, deck.mesh.rotation.y);
				if (!deck.mesh.userData.span && solidAt(solidFor("upper1:low", () => geometryFor("upper1:0:deck", () => upperDeck(1)), 0, false), x, z)) return true;
			}
			return false;
		},
		/** A person to stand on the decks: the colonist in yellow, visitors in other colours. */
		figure(tint: Rgb = [0.95, 0.72, 0.1]) {
			const mesh = scene.adopt(new THREE.Mesh(mergeGeometries(figureParts(tint)), material));
			// Small against the town: a cottage is about four people high, a deck fourteen across.
			mesh.scale.setScalar(0.42);
			return mesh;
		},
		/** A crane's hook for a part of the kit, `size` of the port crane's: the carriage that runs along its jib, the falls under it (a unit long, to be stretched) and the crate on them. */
		craneHook(size: number) {
			const make = (kind: Mover["kind"], parts: () => Part[]) => {
				const mesh = scene.adopt(new THREE.Mesh(geometryFor(`mover:${kind}`, parts), material));
				mesh.scale.setScalar(size);
				return mesh;
			};
			return { carriage: make("carriage", HOOK.carriage), falls: make("falls", HOOK.falls), load: make("load", HOOK.load) };
		},
		drop: (mesh: THREE.Mesh) => scene.drop(mesh),
		/** Stands a build of the given level on deck `owner`, centred at `at`; it rises unless `instant`. */
		put(owner: number, at: { x: number; z: number }, build: BuildId, level: number, now: number, instant = false, up = 0) {
			lift(owner);
			const kind = build as BuildId | ClimateBuild;
			const base = geometryFor(`${build}${level}`, () => MAKERS[kind](level));
			let shape = base;
			if (VARIED.has(build)) {
				// Each house in its own paints, and so each school, clinic, hall, market and works: no two alike in a street.
				const [r, w, sh] = paintsOf(owner);
				const key = `${build}${level}:${r}:${w}:${sh}`;
				shape = shared.get(key) ?? repaint(base, [TILE, SLATE].flatMap((was) => [[was, ROOFS[r] as Rgb], [shade(was, 0.76), shade(ROOFS[r] as Rgb, 0.76)]] as const).concat([[WALL, WALLS[w] as Rgb], [SHUTTER, SHUTTERS[sh] as Rgb]]));
				shared.set(key, shape);
			}
			const mesh = scene.adopt(new THREE.Mesh(shape, material));
			mesh.name = `build:${build}`;
			mesh.position.set(at.x, FREEBOARD + up, at.z);
			// Houses face different ways; everything else lines up with its deck.
			if (build === "house") mesh.rotation.y = (Math.floor(Math.abs(Math.sin(owner * 91.7)) * 6) * Math.PI) / 3;
			if (!instant) mesh.scale.y = 0.01;
			const fleet =
				build === "drones"
					? Array.from({ length: level + 1 }, () => {
							const drone = scene.adopt(new THREE.Mesh(geometryFor("drone", droneParts), material));
							drone.position.set(at.x, FREEBOARD + up + 1, at.z);
							return drone;
						})
					: [];
			// A wind farm's rotors are meshes of their own, one to a tower, so they can turn.
			const rotors =
				kind === "wind"
					? (TURBINES[Math.min(level, 3)] ?? []).map(([x, z, h, r]) => {
							const rotor = scene.adopt(new THREE.Mesh(geometryFor("rotor", rotorParts), material));
							rotor.position.set(at.x + x, FREEBOARD + up + h, at.z + z + NOSE);
							rotor.scale.setScalar(instant ? r : 0.01);
							return { mesh: rotor, h, r };
						})
					: [];
			// Moving parts, each a mesh of its own; they come out once the build has risen.
			const moving = (kind: Mover["kind"], parts: () => Part[]): Mover => {
				const part = scene.adopt(new THREE.Mesh(geometryFor(`mover:${kind}`, parts), material));
				part.visible = false;
				part.position.set(at.x, FREEBOARD + up, at.z);
				return { kind, mesh: part, level };
			};
			const movers: Mover[] = build === "port" ? [moving("carriage", HOOK.carriage), moving("falls", HOOK.falls), moving("load", HOOK.load)] : build === "farm" && level >= 2 ? [moving("cart", trolleyParts)] : [];
			standing.set(owner, { mesh, born: instant ? -10 : now, drones: fleet, rotors, seed: owner * 1.37, build, level, lift: up, movers, clock: 0, go: 0, turned: owner * 1.37 });
		},
		/** Stands an upper deck over deck `owner`, its stair on edge `edge`; null takes it down. */
		upper(owner: number, at: { x: number; z: number } | null, edge = 0, now = 0, instant = false, up = 0, open = 0, span = false) {
			const old = raised.get(owner);
			if (old) scene.drop(old.mesh);
			raised.delete(owner);
			if (!at) return;
			const shape = `upper1:${open}:${span ? "span" : "deck"}`;
			const mesh = scene.adopt(new THREE.Mesh(geometryFor(shape, () => upperDeck(1, open, span)), material));
			mesh.userData.shape = shape;
			mesh.userData.open = open;
			mesh.userData.span = span;
			mesh.position.set(at.x, FREEBOARD + up, at.z);
			mesh.rotation.y = (-edge * Math.PI) / 3;
			if (!instant) mesh.scale.y = 0.01;
			raised.set(owner, { mesh, born: instant ? -10 : now });
		},
		/** Takes everything these models have put in the scene out of it: the view is going to another town. */
		dispose() {
			for (const owner of [...standing.keys()]) lift(owner);
			for (const there of raised.values()) scene.drop(there.mesh);
			raised.clear();
			for (const meshes of sunkDecks.values()) for (const mesh of meshes) scene.drop(mesh);
			sunkDecks.clear();
			for (const mesh of joined.values()) scene.drop(mesh);
			joined.clear();
			for (const pool of pools.values()) {
				scene.drop(pool.mesh);
				pool.mesh.dispose();
			}
			pools.clear();
			if (ladderPool) {
				scene.drop(ladderPool.mesh);
				ladderPool.mesh.dispose();
				ladderPool = null;
			}
			dressed.clear();
			for (const made of shared.values()) made.dispose();
			shared.clear();
			material.dispose();
			acrylic.dispose();
			indoors.dispose();
			for (const made of Object.values(under)) made.dispose();
			many.dispose();
		},
		/**
		 * Lays a link of a kind between two deck centres, replacing whatever was filed under `key`; null lifts it. A path
		 * looks for the street at one of its ends, so lay it once that street has been `put`.
		 */
		link(key: string, kind: LinkKind | null, a?: { x: number; z: number }, b?: { x: number; z: number }) {
			const old = joined.get(key);
			if (old) scene.drop(old);
			joined.delete(key);
			if (!kind || !a || !b) return;
			const mesh = scene.adopt(new THREE.Mesh(geometryFor(`link-${kind}`, LINKS[kind]), material));
			// A path belongs to its street: it is laid from the hub, whichever end that is, and rides with it.
			const [from, to] = kind === "path" && !streetAt(a) && streetAt(b) ? [b, a] : [a, b];
			if (kind === "path") mesh.position.set(from.x, FREEBOARD, from.z);
			else mesh.position.set((a.x + b.x) / 2, FREEBOARD, (a.z + b.z) / 2);
			mesh.rotation.y = Math.atan2(-(to.z - from.z), to.x - from.x);
			joined.set(key, mesh);
		},
		/**
		 * Dresses deck `owner`, centred at `at`, for walking: a walk round its rim, rails where an edge faces open water,
		 * a gate or a gap where a neighbour or a path joins, and the way to its door. `use` is what stands on it (a build's
		 * id, or "bare"); `sides[n]` is what lies across flat edge n, which faces n × 60° from +x toward +z. `gaps[n]` is
		 * where a gangway crosses that edge's rail, along it as the rail is drawn: the rail opens there. It replaces
		 * whatever the deck wore before, and `clear` takes it off. `underside` false leaves off the weed and chain under
		 * the hull: a deck with sea rooms hung under it.
		 */
		dress(owner: number, at: { x: number; z: number }, use: string, sides: readonly Side[], gaps: readonly (readonly Gap[])[] = [], underside = true) {
			const pieces: (readonly [string, number])[] = [];
			for (let n = 0; n < 6; n++) {
				const key = pieceFor(use, sides[n] ?? "water", owner * 7 + n * 5);
				if (key) pieces.push([gappedKey(key, gaps[n]), (-n * Math.PI) / 3]);
			}
			// Every hull that floats has its underside (a dock is planks on the water).
			if (use !== "dock" && underside) pieces.push(["under", 0]);
			// The front walk turns with the build: houses face different ways.
			if (DOORS.has(use)) pieces.push(["front", use === "house" ? (Math.floor(Math.abs(Math.sin(owner * 91.7)) * 6) * Math.PI) / 3 - TURN : -TURN]);
			dressed.set(owner, { x: at.x, z: at.z, pieces });
			stale = true;
		},
		/**
		 * Hangs the boarding ladders: one for each entry, on the outside of the deck centred at `x`, `z`, on flat edge
		 * `edge` (which faces edge × 60° from +x toward +z). It replaces whatever ladders hung before.
		 */
		ladders(list: readonly { x: number; z: number; edge: number }[]) {
			if (!ladderPool || ladderPool.room < list.length) {
				if (ladderPool) scene.drop(ladderPool.mesh);
				const room = Math.max(24, list.length * 2);
				ladderPool = { mesh: scene.adopt(new THREE.InstancedMesh(geometryFor("ladder", () => [prop("ladder")]), many, room)), room };
				ladderPool.mesh.frustumCulled = false;
			}
			const { mesh } = ladderPool;
			mesh.count = 0;
			for (const { x, z, edge } of list) {
				const a = (edge * Math.PI) / 3;
				placing.makeRotationY(-a).setPosition(x + LADDER_OUT * Math.cos(a), FREEBOARD, z + LADDER_OUT * Math.sin(a));
				mesh.setMatrixAt(mesh.count++, placing);
			}
			mesh.instanceMatrix.needsUpdate = true;
			mesh.visible = mesh.count > 0;
		},
		/** Takes away what stands on deck `owner`, and its dressing. */
		clear(owner: number) {
			if (dressed.delete(owner)) stale = true;
			lift(owner);
		},
		/** Every moving part standing, where it is: for tests. */
		movers: () => [...standing.values()].flatMap((there) => there.movers.map((m) => ({ build: there.build, go: there.go, kind: m.kind, shown: m.mesh.visible, x: m.mesh.position.x - there.mesh.position.x, y: m.mesh.position.y, z: m.mesh.position.z - there.mesh.position.z }))),
		/**
		 * Once a frame. `working` says how hard the build on a deck is at it just now, 0 (idle) to 1 or a little over: a
		 * crane only runs its round with something to lift, a farm's trolley only goes round by day, rotors turn as the wind blows,
		 * drones fly when there is flying to do. Left out, everything works.
		 */
		tick(now: number, working?: (owner: number, build: string) => number) {
			if (stale) lay();
			const dt = Math.min(0.1, Math.max(0, now - ticked));
			ticked = now;
			/** The moving parts of one build at a moment: the crane at its round of work, the trolley up and down the farm's aisle. */
			function work(movers: Mover[], mesh: THREE.Mesh, t: number, up: boolean, lift: number) {
				const [bx, by, bz] = [mesh.position.x, FREEBOARD + lift, mesh.position.z];
				// The crane's round, sixteen seconds: out along the boom over the water, lower, lift; back over the stacks, lower, lift.
				const round = ((t % 16) + 16) % 16;
				const ease = (u: number) => u * u * (3 - 2 * u);
				const [quay, water] = [-0.12, 0.92];
				const runAt = round < 4 ? quay + (water - quay) * ease(round / 4) : round < 8 ? water : round < 12 ? water + (quay - water) * ease((round - 8) / 4) : quay;
				const dip = (u: number, deep: number) => 0.33 + (deep - 0.33) * Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
				const drop = round >= 4 && round < 8 ? dip((round - 4) / 4, 0.62) : round >= 12 ? dip((round - 12) / 4, 0.5) : 0.33;
				for (const mover of movers) {
					mover.mesh.visible = up;
					if (!up) continue;
					const h = portHeight(mover.level);
					if (mover.kind === "carriage") mover.mesh.position.set(bx + runAt, by + h, bz);
					else if (mover.kind === "falls") {
						mover.mesh.position.set(bx + runAt, by + h + 0.01, bz);
						mover.mesh.scale.y = drop + 0.01;
					} else if (mover.kind === "load") {
						// It swings a little as it is carried.
						const swing = 0.04 * Math.sin(t * 2.1) * (round < 4 || (round >= 8 && round < 12) ? 1 : 0.3);
						mover.mesh.position.set(bx + runAt + swing * drop, by + h - drop, bz);
						mover.mesh.rotation.z = -swing * 0.6;
					} else {
						// The farm's trolley, wheeled up and down the aisle between the beds and stopping at each end.
						const x = 0.34 * Math.sin(t * 0.3);
						mover.mesh.position.set(bx + x, by, bz);
					}
				}
			}
			for (const there of raised.values()) {
				if (there.mesh.scale.y === 1) continue;
				const e = Math.min((now - there.born) / RISE, 1);
				there.mesh.scale.y = e >= 1 ? 1 : Math.max(0.01, e * e * (3 - 2 * e));
			}
			for (const [owner, there] of standing) {
				const { mesh, born, drones: fleet, rotors, seed, lift: up, movers, build } = there;
				const e = Math.min((now - born) / RISE, 1);
				if (mesh.scale.y !== 1) mesh.scale.y = e >= 1 ? 1 : Math.max(0.01, e * e * (3 - 2 * e));
				// How hard it is at it eases up and down: nothing starts or stops with a jerk.
				const want = e >= 1 ? (working ? working(owner, build) : 1) : 0;
				there.go += (want - there.go) * Math.min(1, dt * 1.5);
				// A crane with nothing more to lift finishes the round it is on and comes to rest over the quay.
				const midRound = build === "port" && there.clock % 16 > 0.05;
				there.clock += dt * (build === "port" ? (want > 0 || midRound ? 1 : 0) : there.go);
				there.turned += dt * there.go;
				if (movers.length) work(movers, mesh, there.clock, e >= 1, up);
				fleet.forEach((drone, n) => {
					// Each drone flies its own loop over the pad; with no flying to do it comes down and sits on it.
					const a = there.turned * (0.7 + 0.13 * n) + seed + n * 2.2;
					const r = (0.55 + 0.35 * Math.sin(there.turned * 0.31 + n * 1.7 + seed)) * there.go + (1 - there.go) * (0.12 + 0.1 * n);
					const high = 0.9 + 0.28 * n + 0.08 * Math.sin(there.turned * 2.1 + n);
					drone.position.set(mesh.position.x + r * Math.cos(a), FREEBOARD + up + 0.12 + (high - 0.12) * Math.min(1, there.go * 1.4), mesh.position.z + r * Math.sin(a));
					drone.rotation.y = -a;
				});
				rotors.forEach((rotor, n) => {
					// Rotors go up with their towers, then turn as the wind blows, the bigger ones more slowly.
					rotor.mesh.position.y = FREEBOARD + up + rotor.h * mesh.scale.y;
					rotor.mesh.scale.setScalar(rotor.r * mesh.scale.y);
					rotor.mesh.rotation.z = there.turned * (0.9 / rotor.r) + seed + n * 1.9;
				});
			}
		},
	};
};
