/**
 * What stands on a deck: every build as a small model at three levels, made of painted primitives and lit like the
 * lab's hexes. One merged geometry per build and level, shared by every deck that has it.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FREEBOARD } from "@/lab/tessellate/layout";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { ball, box, cone, FRAGMENT, gable, LAMP, painted, post, type Rgb, taper, vertex, WINDOW } from "./shapes";
import type { BuildId } from "./world";

const WALL: Rgb = [0.93, 0.9, 0.82];
const WALL2: Rgb = [0.86, 0.78, 0.66];
const TILE: Rgb = [0.72, 0.3, 0.2];
const SLATE: Rgb = [0.28, 0.34, 0.44];
const DOOR: Rgb = [0.36, 0.22, 0.13];
const BRICK: Rgb = [0.6, 0.3, 0.22];
const STEEL: Rgb = [0.42, 0.46, 0.5];
const DARK: Rgb = [0.13, 0.14, 0.16];
const YELLOW: Rgb = [0.93, 0.7, 0.12];
const RED: Rgb = [0.78, 0.18, 0.14];
const WHITE: Rgb = [0.95, 0.95, 0.93];
const LEAF: Rgb = [0.22, 0.48, 0.2];
const LEAF2: Rgb = [0.38, 0.62, 0.26];
const TRUNK: Rgb = [0.36, 0.25, 0.16];
const WOOD: Rgb = [0.66, 0.5, 0.32];
const WATER: Rgb = [0.12, 0.46, 0.6];
const STONE: Rgb = [0.7, 0.7, 0.67];
const ORE: Rgb = [0.82, 0.6, 0.2];
const TEAL: Rgb = [0.14, 0.46, 0.5];
const ORANGE: Rgb = [0.88, 0.44, 0.13];
const BLUE: Rgb = [0.2, 0.4, 0.62];
const GLASS: Rgb = [0.55, 0.78, 0.8];
const BUOY: Rgb = [0.95, 0.42, 0.1];

type Part = THREE.BufferGeometry;
const p = painted;

/** The six corners of a deck, clear of whatever fills its middle. */
const CORNER = [0, 1, 2, 3, 4, 5].map((n) => {
	const a = Math.PI / 6 + (n * Math.PI) / 3;
	return [0.74 * Math.cos(a), 0.74 * Math.sin(a)] as const;
});
const corner = (n: number) => CORNER[n % 6] as readonly [number, number];

const tree = (x: number, z: number, s = 1): Part[] => [
	p(post(0.03 * s, 0.2 * s, x, 0.1 * s, z, 6), TRUNK),
	p(ball(0.17 * s, x, 0.32 * s, z), LEAF),
	p(ball(0.12 * s, x + 0.05 * s, 0.46 * s, z - 0.03 * s), LEAF2),
];
const pine = (x: number, z: number, s = 1): Part[] => [
	p(post(0.025 * s, 0.12 * s, x, 0.06 * s, z, 6), TRUNK),
	p(cone(0.16 * s, 0.26 * s, x, 0.24 * s, z, 8), LEAF),
	p(cone(0.12 * s, 0.22 * s, x, 0.4 * s, z, 8), LEAF2),
];
const bush = (x: number, z: number, s = 1): Part => p(ball(0.08 * s, x, 0.06 * s, z), LEAF2);
const lampPost = (x: number, z: number, h = 0.36): Part[] => [p(post(0.012, h, x, h / 2, z, 6), DARK), p(ball(0.035, x, h + 0.02, z), LAMP)];
/** Windows along the two long faces of a block `w` wide and `d` deep, one row at height `y`. */
const windows = (w: number, d: number, x: number, y: number, z: number, count: number, size = 0.09): Part[] =>
	Array.from({ length: count }, (_, n) => x - w / 2 + (w * (n + 0.5)) / count).flatMap((wx) => [
		p(box(size, size, 0.02, wx, y, z + d / 2 + 0.006), WINDOW),
		p(box(size, size, 0.02, wx, y, z - d / 2 - 0.006), WINDOW),
	]);
const sideWindows = (w: number, d: number, x: number, y: number, z: number, count: number, size = 0.09): Part[] =>
	Array.from({ length: count }, (_, n) => z - d / 2 + (d * (n + 0.5)) / count).flatMap((wz) => [
		p(box(0.02, size, size, x + w / 2 + 0.006, y, wz), WINDOW),
		p(box(0.02, size, size, x - w / 2 - 0.006, y, wz), WINDOW),
	]);
const crate = (x: number, y: number, z: number, tint: Rgb, w = 0.3, turn = 0): Part =>
	p(new THREE.BoxGeometry(w, 0.13, 0.14).rotateY(turn).translate(x, y, z), tint);

const house = (level: number): Part[] => {
	if (level === 1) {
		// A cottage: pitched tile roof, a chimney, a door between two windows.
		return [
			p(box(0.66, 0.34, 0.48, 0, 0.17), WALL),
			p(gable(0.76, 0.26, 0.56, 0, 0.34), TILE),
			p(box(0.08, 0.22, 0.08, 0.2, 0.52, -0.1), BRICK),
			p(box(0.11, 0.2, 0.02, 0, 0.1, 0.246), DOOR),
			p(box(0.1, 0.1, 0.02, -0.2, 0.2, 0.246), WINDOW),
			p(box(0.1, 0.1, 0.02, 0.2, 0.2, 0.246), WINDOW),
			...windows(0.66, 0.48, 0, 0.2, 0, 2).filter((_, n) => n % 2 === 1),
			...sideWindows(0.66, 0.48, 0, 0.2, 0, 1),
			p(box(0.2, 0.02, 0.16, 0, 0.01, 0.34), STONE),
			bush(-0.5, 0.36),
			bush(0.52, 0.3, 1.2),
			...tree(-0.52, -0.3, 0.8),
		];
	}
	if (level === 2) {
		// A townhouse: two floors, a wing with a terrace, a balcony over the door.
		return [
			p(box(0.6, 0.64, 0.5, -0.12, 0.32), WALL),
			p(gable(0.7, 0.26, 0.58, -0.12, 0.64), SLATE),
			p(box(0.08, 0.24, 0.08, -0.3, 0.84, -0.1), BRICK),
			p(box(0.36, 0.34, 0.42, 0.36, 0.17), WALL2),
			p(box(0.4, 0.03, 0.46, 0.36, 0.355), STONE),
			p(box(0.38, 0.07, 0.02, 0.36, 0.4, 0.22), STEEL),
			p(box(0.02, 0.07, 0.44, 0.55, 0.4, 0), STEEL),
			p(box(0.11, 0.2, 0.02, -0.12, 0.1, 0.256), DOOR),
			p(box(0.3, 0.03, 0.12, -0.12, 0.34, 0.31), STONE),
			p(box(0.3, 0.06, 0.02, -0.12, 0.38, 0.36), STEEL),
			...windows(0.6, 0.5, -0.12, 0.5, 0, 3),
			...windows(0.6, 0.5, -0.12, 0.18, 0, 3).filter((_, n) => n !== 2),
			...sideWindows(0.6, 0.5, -0.12, 0.5, 0, 2).filter((_, n) => n % 2 === 1),
			...windows(0.36, 0.42, 0.36, 0.18, 0, 2),
			...tree(-0.55, 0.34, 0.9),
			bush(0.5, 0.42, 1.1),
			...lampPost(0.15, 0.5, 0.3),
		];
	}
	// An apartment block on a podium, with a lower wing, a roof garden and a water tank.
	const floors = [0.3, 0.52, 0.74, 0.96, 1.18, 1.4];
	return [
		p(box(1.16, 0.1, 0.9, 0, 0.05), STONE),
		p(box(0.6, 1.5, 0.52, -0.14, 0.85), WALL),
		p(box(0.66, 0.05, 0.58, -0.14, 1.62), SLATE),
		p(box(0.3, 0.06, 0.26, -0.22, 1.67, 0.05), LEAF),
		p(post(0.07, 0.16, 0.02, 1.72, -0.12, 8), STEEL),
		p(cone(0.08, 0.06, 0.02, 1.83, -0.12, 8), SLATE),
		p(box(0.34, 0.84, 0.46, 0.36, 0.52), WALL2),
		p(box(0.38, 0.04, 0.5, 0.36, 0.96), SLATE),
		...floors.flatMap((y) => [...windows(0.6, 0.52, -0.14, y, 0, 3, 0.1), ...sideWindows(0.6, 0.52, -0.14, y, 0, 2, 0.1).filter((_, n) => n % 2 === 1)]),
		...floors.slice(0, 3).flatMap((y) => windows(0.34, 0.46, 0.36, y, 0, 2, 0.09)),
		p(box(0.16, 0.2, 0.02, -0.14, 0.2, 0.266), DOOR),
		p(box(0.3, 0.03, 0.16, -0.14, 0.33, 0.33), RED),
		...tree(-0.5, 0.34, 0.7),
		...lampPost(0.2, 0.4, 0.32),
	];
};

const grass = (level: number): Part[] => {
	const parts = [...tree(-0.38, 0.2, 1.15), ...pine(0.32, -0.28, 1.2), ...tree(0.12, 0.46, 0.85), p(box(0.22, 0.03, 0.07, -0.05, 0.07, -0.12), WOOD), p(box(0.22, 0.08, 0.02, -0.05, 0.11, -0.155), WOOD), bush(0.45, 0.2)];
	if (level >= 2) {
		// A pond with a little bridge.
		parts.push(p(post(0.22, 0.02, 0.38, 0.012, 0.22, 14), WATER), p(box(0.5, 0.025, 0.07, 0.38, 0.04, 0.22), WOOD), ...pine(-0.5, -0.3, 0.95), ...tree(-0.1, -0.52, 0.8), bush(-0.5, 0.48, 1.2), ...lampPost(0.1, 0.05, 0.3));
	}
	if (level >= 3) {
		// A bandstand, and flowers round it.
		const [bx, bz] = [-0.08, 0.02];
		parts.push(
			p(post(0.2, 0.04, bx, 0.02, bz, 8), STONE),
			...[0, 1, 2, 3, 4, 5].map((n) => p(post(0.012, 0.24, bx + 0.17 * Math.cos(n * 1.047), 0.16, bz + 0.17 * Math.sin(n * 1.047), 5), WHITE)),
			p(cone(0.24, 0.14, bx, 0.35, bz, 8), TILE),
			...[0.4, 1.5, 2.6, 3.7, 4.8, 5.9].map((a, n) => p(ball(0.035, 0.62 * Math.cos(a), 0.04, 0.62 * Math.sin(a)), n % 2 ? YELLOW : RED)),
		);
	}
	return parts;
};

const fish = (level: number): Part[] => {
	// The pen is the pool on the deck; round it, buoys, a jetty and a net shed.
	const [sx, sz] = corner(4);
	const parts = [
		...[0, 1, 2, 3, 4, 5].map((n) => p(ball(0.045, 0.7 * Math.cos(n * 1.047 + 0.52), 0.03, 0.7 * Math.sin(n * 1.047 + 0.52)), BUOY)),
		p(box(0.12, 0.025, 0.62, 0, 0.03, -0.42), WOOD),
		p(box(0.26, 0.18, 0.2, sx, 0.09, sz), BLUE),
		p(gable(0.3, 0.12, 0.24, sx, 0.18, sz), WOOD),
		p(box(0.07, 0.1, 0.02, sx, 0.05, sz + 0.105), DOOR),
		// A rowing boat tied up in the pool.
		p(new THREE.BoxGeometry(0.26, 0.05, 0.1).rotateY(0.6).translate(0.28, 0.035, 0.18), WOOD),
		p(new THREE.BoxGeometry(0.2, 0.02, 0.06).rotateY(0.6).translate(0.28, 0.062, 0.18), DARK),
	];
	if (level >= 2) {
		const [cx, cz] = corner(1);
		// A drying rack and a hoist.
		parts.push(
			p(post(0.012, 0.3, cx - 0.12, 0.15, cz, 5), WOOD),
			p(post(0.012, 0.3, cx + 0.12, 0.15, cz, 5), WOOD),
			p(box(0.28, 0.015, 0.015, cx, 0.29, cz), WOOD),
			...[-0.08, 0, 0.08].map((dx) => p(box(0.03, 0.09, 0.012, cx + dx, 0.24, cz), ORANGE)),
			crate(corner(0)[0], 0.065, corner(0)[1], TEAL, 0.16),
			crate(corner(0)[0], 0.19, corner(0)[1], ORANGE, 0.14),
		);
	}
	if (level >= 3) {
		const [hx, hz] = corner(2);
		// A smokehouse.
		parts.push(p(box(0.26, 0.24, 0.22, hx, 0.12, hz), WALL2), p(gable(0.3, 0.12, 0.26, hx, 0.24, hz), SLATE), p(post(0.03, 0.2, hx + 0.06, 0.4, hz, 6), BRICK), ...lampPost(corner(5)[0], corner(5)[1], 0.34), crate(corner(3)[0], 0.065, corner(3)[1], BLUE, 0.18));
	}
	return parts;
};

const farm = (level: number): Part[] => {
	// The crops are the bed on the deck; round it, a barn and a scarecrow.
	const [bx, bz] = corner(4);
	const parts = [
		p(box(0.28, 0.2, 0.22, bx, 0.1, bz), RED),
		p(gable(0.32, 0.13, 0.26, bx, 0.2, bz), WHITE),
		p(box(0.09, 0.13, 0.02, bx, 0.065, bz + 0.115), WHITE),
		p(post(0.012, 0.3, 0.05, 0.15, 0.05, 5), WOOD),
		p(box(0.2, 0.02, 0.02, 0.05, 0.22, 0.05), WOOD),
		p(box(0.12, 0.1, 0.03, 0.05, 0.2, 0.05), BLUE),
		p(ball(0.04, 0.05, 0.32, 0.05), YELLOW),
		p(cone(0.06, 0.05, 0.05, 0.37, 0.05, 8), WOOD),
	];
	if (level >= 2) {
		const [sx, sz] = corner(1);
		// A grain silo.
		parts.push(p(post(0.1, 0.4, sx, 0.2, sz, 12), STEEL), p(cone(0.11, 0.1, sx, 0.45, sz, 12), SLATE), p(box(0.02, 0.4, 0.02, sx + 0.1, 0.2, sz), DARK));
	}
	if (level >= 3) {
		const [gx, gz] = corner(2);
		const [wx, wz] = corner(5);
		// A greenhouse and a wind pump.
		parts.push(
			p(box(0.3, 0.14, 0.2, gx, 0.07, gz), GLASS),
			p(gable(0.3, 0.09, 0.2, gx, 0.14, gz), GLASS),
			p(taper(0.012, 0.05, 0.6, wx, 0.3, wz, 4), STEEL),
			...[0, 1, 2, 3].map((n) => p(new THREE.BoxGeometry(0.03, 0.2, 0.012).translate(0, 0.1, 0).rotateZ((n * Math.PI) / 2 + 0.4).translate(wx, 0.62, wz + 0.03), WHITE)),
		);
	}
	return parts;
};

const mine = (level: number): Part[] => {
	// A drilling derrick over the ore, a winch house, and spoil heaps.
	const h = [0.95, 1.35, 1.75][level - 1] ?? 0.95;
	const [sx, sz] = corner(3);
	const [ox, oz] = corner(0);
	const parts = [
		p(taper(0.05, 0.26, h, 0, h / 2, 0, 4), STEEL),
		...[0.25, 0.5, 0.75].map((t) => p(box(0.56 - 0.44 * t, 0.025, 0.56 - 0.44 * t, 0, h * t), DARK)),
		p(box(0.16, 0.05, 0.16, 0, h + 0.02), DARK),
		p(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10).rotateX(Math.PI / 2).translate(0, h + 0.1, 0), YELLOW),
		p(post(0.02, h, 0, h / 2, 0, 6), DARK),
		p(ball(0.035, 0, h + 0.2, 0), LAMP),
		p(box(0.3, 0.2, 0.24, sx, 0.1, sz), YELLOW),
		p(box(0.34, 0.03, 0.28, sx, 0.215, sz), DARK),
		p(box(0.1, 0.08, 0.02, sx, 0.12, sz + 0.125), WINDOW),
		p(cone(0.18, 0.16, ox, 0.08, oz, 9), ORE),
	];
	if (level >= 2) {
		const [px, pz] = corner(1);
		// A conveyor up to a second heap.
		parts.push(p(new THREE.BoxGeometry(0.62, 0.035, 0.1).rotateZ(0.42).rotateY(-0.9).translate(px * 0.5, 0.2, pz * 0.5), DARK), p(cone(0.2, 0.2, px, 0.1, pz, 9), ORE), p(box(0.12, 0.08, 0.1, corner(5)[0], 0.04, corner(5)[1]), RED));
	}
	if (level >= 3) {
		const [tx, tz] = corner(4);
		// A fuel tank and floodlights.
		parts.push(p(post(0.13, 0.24, tx, 0.12, tz, 12), WHITE), p(cone(0.13, 0.05, tx, 0.265, tz, 12), STEEL), ...lampPost(corner(2)[0], corner(2)[1], 0.5), ...lampPost(corner(5)[0] * 0.8, corner(5)[1] * 0.8 + 0.2, 0.5));
	}
	return parts;
};

const port = (level: number): Part[] => {
	// A gantry crane reaching out over the water, containers on the quay, bollards along the edge.
	const h = level >= 2 ? 0.95 : 0.75;
	const stack = (x: number, z: number, tints: Rgb[], turn = 0) => tints.map((tint, n) => crate(x, 0.065 + n * 0.13, z, tint, 0.3, turn));
	const parts = [
		...[-0.22, 0.22].flatMap((z) => [p(box(0.05, h, 0.05, -0.3, h / 2, z), YELLOW), p(box(0.05, h, 0.05, 0.1, h / 2, z), YELLOW)]),
		p(box(0.5, 0.05, 0.5, -0.1, h), YELLOW),
		p(box(1.5, 0.06, 0.08, 0.35, h + 0.06), YELLOW),
		p(box(0.16, 0.14, 0.16, 0.3, h - 0.06), WHITE),
		p(box(0.02, 0.08, 0.1, 0.385, h - 0.05), WINDOW),
		p(post(0.006, 0.4, 0.9, h - 0.17, 0, 4), DARK),
		crate(0.9, h - 0.42, 0, RED, 0.24),
		p(box(0.22, 0.12, 0.2, -0.42, h + 0.14), DARK),
		p(ball(0.035, 1.08, h + 0.12, 0), LAMP),
		...stack(-0.38, 0.52, [ORANGE, TEAL]),
		...stack(0.02, 0.56, [BLUE]),
		...[0.52, -0.52].map((z) => p(post(0.03, 0.07, 0.62, 0.035, z, 6), DARK)),
	];
	if (level >= 2) parts.push(...stack(-0.36, -0.52, [RED, ORANGE, BLUE]), ...stack(0.04, -0.56, [TEAL, RED]), ...lampPost(-0.66, 0, 0.5));
	if (level >= 3) {
		// A warehouse and a harbour light.
		parts.push(
			p(box(0.34, 0.2, 0.3, -0.52, 0.1, 0.08), STEEL),
			p(gable(0.38, 0.1, 0.34, -0.52, 0.2, 0.08), TEAL),
			p(taper(0.05, 0.08, 0.5, 0.56, 0.25, 0.52, 8), WHITE),
			p(post(0.06, 0.06, 0.56, 0.36, 0.52, 8), RED),
			p(ball(0.05, 0.56, 0.54, 0.52), LAMP),
			...stack(0.36, 0.3, [ORANGE, BLUE, TEAL]),
		);
	}
	return parts;
};

const comms = (level: number): Part[] => {
	// A red and white lattice mast with dishes, and its equipment hut.
	const h = [1.45, 1.95, 2.45][level - 1] ?? 1.45;
	const bands = 6;
	const [hx, hz] = corner(3);
	const dish = (y: number, turn: number, r = 0.15): Part[] => [
		p(new THREE.CylinderGeometry(r, r * 0.35, 0.06, 12).rotateZ(Math.PI / 2).translate(0.09, 0, 0).rotateY(turn).translate(0, y, 0), WHITE),
		p(new THREE.CylinderGeometry(0.01, 0.01, 0.1, 5).rotateZ(Math.PI / 2).translate(0.15, 0, 0).rotateY(turn).translate(0, y, 0), DARK),
	];
	const parts = [
		...Array.from({ length: bands }, (_, n) => {
			const [lo, hi] = [n / bands, (n + 1) / bands];
			return p(taper(0.15 - 0.13 * hi, 0.15 - 0.13 * lo, h / bands, 0, h * (lo + hi) * 0.5, 0, 4), n % 2 ? WHITE : RED);
		}),
		p(post(0.008, 0.3, 0, h + 0.15, 0, 4), DARK),
		p(ball(0.035, 0, h + 0.3, 0), LAMP),
		...dish(h * 0.6, 0.5),
		p(box(0.28, 0.18, 0.22, hx, 0.09, hz), WALL),
		p(box(0.32, 0.03, 0.26, hx, 0.195, hz), SLATE),
		p(box(0.08, 0.12, 0.02, hx, 0.06, hz + 0.115), DOOR),
		p(box(0.1, 0.1, 0.1, hx + 0.24, 0.05, hz), STEEL),
	];
	if (level >= 2) parts.push(...dish(h * 0.78, 2.6, 0.12), ...dish(h * 0.42, 4.2, 0.17), p(box(0.3, 0.012, 0.012, 0, h * 0.9), DARK));
	if (level >= 3) {
		const [rx, rz] = corner(0);
		// A radome.
		parts.push(p(post(0.12, 0.14, rx, 0.07, rz, 10), STONE), p(ball(0.2, rx, 0.3, rz), WHITE), ...dish(h * 0.9, 1.6, 0.1), ...lampPost(corner(5)[0], corner(5)[1], 0.4));
	}
	return parts;
};

const drones = (level: number): Part[] => {
	// The pad is on the deck; beside it a hangar, charging posts and a windsock.
	const [hx, hz] = corner(4);
	const [wx, wz] = corner(1);
	const parts = [
		p(box(0.34, 0.18, 0.24, hx, 0.09, hz), STEEL),
		p(gable(0.38, 0.1, 0.28, hx, 0.18, hz), YELLOW),
		p(box(0.2, 0.13, 0.02, hx, 0.065, hz + 0.125), DARK),
		p(post(0.01, 0.42, wx, 0.21, wz, 5), WHITE),
		p(new THREE.ConeGeometry(0.04, 0.16, 6).rotateZ(-Math.PI / 2).translate(wx + 0.09, 0.4, wz), ORANGE),
		...[0, 2, 5].map((n) => p(post(0.025, 0.1, corner(n)[0], 0.05, corner(n)[1], 6), YELLOW)),
		p(ball(0.03, corner(0)[0], 0.12, corner(0)[1]), LAMP),
	];
	if (level >= 2) parts.push(p(box(0.24, 0.14, 0.2, corner(3)[0], 0.07, corner(3)[1]), STEEL), p(box(0.28, 0.03, 0.24, corner(3)[0], 0.155, corner(3)[1]), DARK), ...lampPost(corner(2)[0], corner(2)[1], 0.36));
	if (level >= 3) parts.push(p(taper(0.03, 0.06, 0.5, corner(5)[0], 0.25, corner(5)[1], 6), STEEL), p(box(0.16, 0.1, 0.16, corner(5)[0], 0.55, corner(5)[1]), WHITE), ...windows(0.16, 0.16, corner(5)[0], 0.55, corner(5)[1], 1, 0.07));
	return parts;
};

const hall = (level: number): Part[] => {
	// A civic hall: steps, a colonnade under a pediment, a dome and a flag.
	const parts = [
		p(box(0.96, 0.06, 0.74, 0, 0.03), STONE),
		p(box(0.8, 0.04, 0.2, 0, 0.08, 0.3), STONE),
		p(box(0.76, 0.4, 0.44, 0, 0.3, -0.06), WHITE),
		...[-0.3, -0.15, 0, 0.15, 0.3].map((x) => p(post(0.028, 0.38, x, 0.29, 0.24, 8), WHITE)),
		p(box(0.8, 0.05, 0.6, 0, 0.52), STONE),
		p(gable(0.8, 0.16, 0.6, 0, 0.545), WHITE),
		p(post(0.14, 0.1, 0, 0.7, -0.06, 12), WHITE),
		p(ball(0.14, 0, 0.76, -0.06), TEAL),
		p(post(0.008, 0.28, 0, 1.02, -0.06, 4), DARK),
		p(box(0.14, 0.08, 0.01, 0.075, 1.11, -0.06), RED),
		p(box(0.12, 0.22, 0.02, 0, 0.21, 0.166), DOOR),
		...windows(0.76, 0.44, 0, 0.34, -0.06, 4, 0.08).filter((_, n) => n % 2 === 1),
		...sideWindows(0.76, 0.44, 0, 0.34, -0.06, 2, 0.08),
		...lampPost(-0.46, 0.34, 0.3),
		...lampPost(0.46, 0.34, 0.3),
	];
	if (level >= 2) parts.push(p(box(0.22, 0.3, 0.36, -0.52, 0.21, -0.1), WALL), p(box(0.22, 0.3, 0.36, 0.52, 0.21, -0.1), WALL), p(box(0.26, 0.03, 0.4, -0.52, 0.375, -0.1), SLATE), p(box(0.26, 0.03, 0.4, 0.52, 0.375, -0.1), SLATE), ...windows(0.22, 0.36, -0.52, 0.24, -0.1, 1, 0.08), ...windows(0.22, 0.36, 0.52, 0.24, -0.1, 1, 0.08));
	if (level >= 3) parts.push(p(box(0.16, 0.7, 0.16, 0, 0.87, -0.26), WHITE), p(box(0.1, 0.1, 0.02, 0, 1.08, -0.176), YELLOW), p(cone(0.14, 0.2, 0, 1.32, -0.26, 4), TEAL));
	return parts;
};

const school = (level: number): Part[] => {
	// A schoolhouse with a bell tower and a yard.
	const tall = level >= 2 ? 0.52 : 0.3;
	const parts = [
		p(box(0.8, tall, 0.36, 0.06, tall / 2, -0.12), WALL2),
		p(gable(0.44, 0.16, 0.84, 0, 0, 0).rotateY(Math.PI / 2).translate(0.06, tall, -0.12), TILE),
		...windows(0.8, 0.36, 0.06, 0.18, -0.12, 5, 0.08),
		...(level >= 2 ? windows(0.8, 0.36, 0.06, 0.4, -0.12, 5, 0.08) : []),
		p(box(0.16, tall + 0.3, 0.16, -0.44, (tall + 0.3) / 2, -0.12), WALL),
		p(box(0.1, 0.1, 0.17, -0.44, tall + 0.18, -0.12), DARK),
		p(ball(0.035, -0.44, tall + 0.18, -0.12), YELLOW),
		p(cone(0.15, 0.2, -0.44, tall + 0.4, -0.12, 4).rotateY(0), TILE),
		p(box(0.12, 0.2, 0.02, 0.06, 0.1, 0.066), DOOR),
		p(box(0.5, 0.012, 0.3, 0.1, 0.01, 0.36), [0.3, 0.5, 0.36]),
		...tree(-0.42, 0.42, 0.85),
		p(post(0.008, 0.4, 0.5, 0.2, 0.4, 4), DARK),
		p(box(0.12, 0.07, 0.01, 0.565, 0.36, 0.4), BLUE),
	];
	if (level >= 3) parts.push(p(box(0.34, 0.3, 0.3, 0.5, 0.15, -0.5), WALL), p(box(0.38, 0.03, 0.34, 0.5, 0.315, -0.5), SLATE), ...windows(0.34, 0.3, 0.5, 0.18, -0.5, 2, 0.08), ...lampPost(-0.2, 0.5, 0.3));
	return parts;
};

const clinic = (level: number): Part[] => {
	// A clinic: flat-roofed and white, a red cross on it, an ambulance at the door.
	const cross = (x: number, y: number, z: number, flat = false): Part[] =>
		flat
			? [p(box(0.2, 0.012, 0.06, x, y, z), RED), p(box(0.06, 0.012, 0.2, x, y, z), RED)]
			: [p(box(0.16, 0.05, 0.012, x, y, z), RED), p(box(0.05, 0.16, 0.012, x, y, z), RED)];
	const tall = level >= 2 ? 0.6 : 0.36;
	const parts = [
		p(box(0.66, tall, 0.46, -0.08, tall / 2, -0.1), WHITE),
		p(box(0.7, 0.04, 0.5, -0.08, tall + 0.02, -0.1), STONE),
		...cross(-0.08, tall - 0.12, 0.137),
		...cross(-0.08, tall + 0.046, -0.1, true),
		p(box(0.14, 0.2, 0.02, -0.08, 0.1, 0.136), GLASS),
		p(box(0.26, 0.025, 0.14, -0.08, 0.24, 0.2), TEAL),
		...windows(0.66, 0.46, -0.08, 0.2, -0.1, 4, 0.08).filter((_, n) => n !== 2 && n !== 4),
		...(level >= 2 ? windows(0.66, 0.46, -0.08, 0.44, -0.1, 4, 0.08).filter((_, n) => n !== 2 && n !== 4) : []),
		...sideWindows(0.66, 0.46, -0.08, 0.2, -0.1, 2, 0.08),
		// The ambulance.
		p(box(0.22, 0.1, 0.11, 0.42, 0.08, 0.34), WHITE),
		p(box(0.08, 0.07, 0.112, 0.52, 0.065, 0.34), WINDOW),
		p(box(0.22, 0.02, 0.112, 0.42, 0.08, 0.34), RED),
		p(ball(0.02, 0.4, 0.145, 0.34), LAMP),
		bush(-0.5, 0.36),
		...lampPost(0.2, 0.4, 0.3),
	];
	if (level >= 3) parts.push(p(box(0.3, 0.34, 0.4, 0.44, 0.17, -0.14), WALL), p(post(0.16, 0.03, 0.44, 0.355, -0.14, 12), DARK), p(box(0.14, 0.012, 0.03, 0.44, 0.375, -0.14), WHITE), p(box(0.03, 0.012, 0.14, 0.38, 0.375, -0.14), WHITE), p(box(0.03, 0.012, 0.14, 0.5, 0.375, -0.14), WHITE));
	return parts;
};

const solar = (level: number): Part[] => {
	// Rows of panels tilted at the sun; more rows, then a battery house, as it grows.
	const PANEL: Rgb = [0.08, 0.14, 0.34];
	const row = (z: number, w: number): Part[] => [
		p(new THREE.BoxGeometry(w, 0.025, 0.26).rotateX(-0.5).translate(0, 0.2, z), PANEL),
		p(new THREE.BoxGeometry(w + 0.03, 0.012, 0.29).rotateX(-0.5).translate(0, 0.19, z), STEEL),
		p(post(0.012, 0.2, -w / 2 + 0.06, 0.1, z, 4), DARK),
		p(post(0.012, 0.2, w / 2 - 0.06, 0.1, z, 4), DARK),
	];
	const rows = level === 1 ? [[-0.2, 0.9], [0.2, 0.9]] : [[-0.45, 0.7], [-0.15, 1.05], [0.15, 1.05], [0.45, 0.7]];
	const parts = rows.flatMap(([z, w]) => row(z as number, w as number));
	if (level >= 3) parts.push(p(box(0.2, 0.2, 0.16, corner(1)[0], 0.1, corner(1)[1]), WHITE), p(box(0.24, 0.03, 0.2, corner(1)[0], 0.215, corner(1)[1]), TEAL), ...lampPost(corner(4)[0], corner(4)[1], 0.34));
	return parts;
};

const factory = (level: number): Part[] => {
	// A works with a saw-tooth roof and a chimney, and a pontoon taking shape on the slip beside it.
	const bays = level + 1;
	const w = 0.26;
	const parts: Part[] = [];
	for (let n = 0; n < bays; n++) {
		const x = -0.45 + n * w + w / 2;
		parts.push(p(box(w, 0.28, 0.56, x, 0.14, -0.12), WALL2));
		const tooth = new THREE.Shape();
		tooth.moveTo(-w / 2, 0);
		tooth.lineTo(w / 2, 0);
		tooth.lineTo(-w / 2, 0.14);
		tooth.closePath();
		parts.push(p(new THREE.ExtrudeGeometry(tooth, { depth: 0.56, bevelEnabled: false }).translate(x, 0.28, -0.4), SLATE));
		parts.push(p(box(0.02, 0.1, 0.5, x - w / 2 + 0.004, 0.34, -0.12), WINDOW));
	}
	parts.push(
		p(taper(0.045, 0.06, 0.7, -0.5, 0.35, 0.3, 8), BRICK),
		p(post(0.05, 0.05, -0.5, 0.72, 0.3, 8), DARK),
		p(box(0.16, 0.2, 0.02, -0.2, 0.1, 0.166), DARK),
		// The slip, with a hull on it.
		p(box(0.5, 0.03, 0.26, 0.38, 0.015, 0.42), STONE),
		p(post(0.2, 0.08, 0.38, 0.07, 0.42, 6), STEEL),
		...lampPost(0.7, 0.2, 0.36),
	);
	if (level >= 2) parts.push(crate(-0.3, 0.065, 0.46, ORANGE, 0.2), crate(-0.3, 0.195, 0.46, BLUE, 0.2));
	if (level >= 3) parts.push(p(taper(0.045, 0.06, 0.85, -0.66, 0.42, 0.1, 8), BRICK), p(post(0.09, 0.26, 0.05, 0.13, 0.5, 10), WHITE));
	return parts;
};

const street = (): Part[] => {
	// The hub of a causeway: a small paved float with a lamp. The roads to its neighbours are laid as links.
	const PAVING: Rgb = [0.3, 0.31, 0.33];
	return [
		p(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 6).rotateY(Math.PI / 6).translate(0, 0.016, 0), PAVING),
		p(new THREE.CylinderGeometry(0.12, 0.12, 0.034, 10).translate(0, 0.018, 0), STONE),
		...lampPost(0.24, 0.14, 0.38),
	];
};

const dock = (): Part[] => {
	// A timber pier on piles, lower than the decks: bollards, a ladder, crates, and a dinghy tied alongside.
	const [low, PLANK]: [number, Rgb] = [-0.14, [0.6, 0.44, 0.27]];
	return [
		p(new THREE.CylinderGeometry(0.92, 0.92, 0.06, 6).rotateY(Math.PI / 6).translate(0, low, 0), PLANK),
		...[-0.5, -0.17, 0.17, 0.5].map((z) => p(box(1.5, 0.008, 0.02, 0, low + 0.034, z), TRUNK)),
		...CORNER.map(([x, z]) => p(post(0.05, 0.9, x * 1.1, low - 0.4, z * 1.1, 6), TRUNK)),
		...[0, 2, 4].map((n) => p(post(0.04, 0.12, corner(n)[0] * 1.05, low + 0.09, corner(n)[1] * 1.05, 6), DARK)),
		p(box(0.03, 0.5, 0.16, 0.86, low - 0.2, 0), STEEL),
		crate(-0.3, low + 0.095, 0.3, ORANGE, 0.22),
		crate(-0.3, low + 0.225, 0.3, TEAL, 0.18),
		p(post(0.07, 0.1, 0.25, low + 0.08, -0.35, 8), WOOD),
		...lampPost(-0.5, -0.3, 0.44).map((g) => g.translate(0, low, 0)),
		// The dinghy.
		p(new THREE.BoxGeometry(0.5, 0.1, 0.2).rotateY(0.3).translate(0.2, -0.3, 1.02), WHITE),
		p(new THREE.BoxGeometry(0.4, 0.04, 0.14).rotateY(0.3).translate(0.2, -0.25, 1.02), BLUE),
	];
};

/** One drone: a body, four rotors, a light. */
const droneParts = (): Part[] => [
	p(box(0.1, 0.035, 0.1, 0, 0, 0), DARK),
	...[
		[-1, -1],
		[1, -1],
		[-1, 1],
		[1, 1],
	].flatMap(([x, z]) => [p(box(0.1, 0.012, 0.016, (x as number) * 0.06, 0.005, (z as number) * 0.06), STEEL), p(post(0.05, 0.006, (x as number) * 0.1, 0.02, (z as number) * 0.1, 8), WHITE)]),
	p(ball(0.018, 0, -0.025, 0), LAMP),
];

const MAKERS: Record<BuildId, (level: number) => Part[]> = { house, grass, fish, farm, mine, port, comms, drones, hall, school, clinic, solar, factory, street, dock };
const RISE = 0.8;

/** What joins two neighbouring decks: lawn between parks, road between streets, a path from a street to a door. */
export type LinkKind = "lawn" | "road" | "path";
const LINKS: Record<LinkKind, () => Part[]> = {
	// Laid along x, centred between the two decks.
	lawn: () => [p(box(0.62, 0.035, 0.86, 0, 0.018), [0.26, 0.42, 0.18]), ...[-0.3, 0.3].map((z) => p(box(0.5, 0.07, 0.06, 0, 0.05, z), LEAF)), p(box(0.62, 0.012, 0.12, 0, 0.042), [0.72, 0.66, 0.5])],
	// A causeway rides on its own floats: the road deck, its centre line, kerbs, and the pontoons under it.
	road: () => [p(box(1.74, 0.05, 0.4, 0, 0.005), [0.3, 0.31, 0.33]), ...[-0.6, -0.2, 0.2, 0.6].map((x) => p(box(0.2, 0.006, 0.03, x, 0.034), WHITE)), ...[-0.2, 0.2].map((z) => p(box(1.74, 0.04, 0.03, 0, 0.04, z), STONE)), ...[-0.45, 0.45].map((x) => p(box(0.5, 0.34, 0.34, x, -0.2), [0.62, 0.64, 0.66]))],
	path: () => [p(box(1.4, 0.05, 0.3, 0, 0.005), [0.36, 0.37, 0.39]), ...[-0.15, 0.15].map((z) => p(box(1.4, 0.04, 0.025, 0, 0.04, z), STONE)), p(box(0.6, 0.34, 0.26, 0, -0.2), [0.62, 0.64, 0.66])],
};

export const createModels = (scene: TessellateScene) => {
	const material = scene.shader(vertex(0, 0.15), FRAGMENT);
	const shared = new Map<string, THREE.BufferGeometry>();
	const geometryFor = (key: string, make: () => Part[]) => {
		let made = shared.get(key);
		if (!made) {
			made = mergeGeometries(make());
			shared.set(key, made);
		}
		return made;
	};
	const standing = new Map<number, { mesh: THREE.Mesh; born: number; drones: THREE.Mesh[]; seed: number }>();
	const joined = new Map<string, THREE.Mesh>();

	/** A person, small against a deck: boots, a jacket, a head and a cap. */
	const figureParts = (jacket: Rgb): Part[] => [
		p(box(0.035, 0.1, 0.04, -0.025, 0.05, 0), DARK),
		p(box(0.035, 0.1, 0.04, 0.025, 0.05, 0), DARK),
		p(box(0.1, 0.12, 0.06, 0, 0.16, 0), jacket),
		p(box(0.025, 0.1, 0.03, -0.065, 0.16, 0), jacket),
		p(box(0.025, 0.1, 0.03, 0.065, 0.16, 0), jacket),
		p(ball(0.045, 0, 0.265, 0), [0.88, 0.7, 0.55]),
		p(new THREE.CylinderGeometry(0.048, 0.048, 0.025, 8).translate(0, 0.3, 0), jacket),
		p(box(0.05, 0.008, 0.04, 0, 0.292, 0.05), jacket),
	];

	return {
		/** A person to stand on the decks: the colonist in yellow, visitors in other colours. */
		figure(tint: Rgb = [0.95, 0.72, 0.1]) {
			const mesh = scene.adopt(new THREE.Mesh(mergeGeometries(figureParts(tint)), material));
			// Small against the town: a cottage is about four people high, a deck fourteen across.
			mesh.scale.setScalar(0.42);
			return mesh;
		},
		drop: (mesh: THREE.Mesh) => scene.drop(mesh),
		/** Stands a build of the given level on deck `owner`, centred at `at`; it rises unless `instant`. */
		put(owner: number, at: { x: number; z: number }, build: BuildId, level: number, now: number, instant = false) {
			this.clear(owner);
			const mesh = scene.adopt(new THREE.Mesh(geometryFor(`${build}${level}`, () => MAKERS[build](level)), material));
			mesh.position.set(at.x, FREEBOARD, at.z);
			// Houses face different ways; everything else lines up with its deck.
			if (build === "house") mesh.rotation.y = (Math.floor(Math.abs(Math.sin(owner * 91.7)) * 6) * Math.PI) / 3;
			if (!instant) mesh.scale.y = 0.01;
			const fleet =
				build === "drones"
					? Array.from({ length: level + 1 }, () => {
							const drone = scene.adopt(new THREE.Mesh(geometryFor("drone", droneParts), material));
							drone.position.set(at.x, FREEBOARD + 1, at.z);
							return drone;
						})
					: [];
			standing.set(owner, { mesh, born: instant ? -10 : now, drones: fleet, seed: owner * 1.37 });
		},
		/** Lays a link of a kind between two deck centres, replacing whatever was filed under `key`; null lifts it. */
		link(key: string, kind: LinkKind | null, a?: { x: number; z: number }, b?: { x: number; z: number }) {
			const old = joined.get(key);
			if (old) scene.drop(old);
			joined.delete(key);
			if (!kind || !a || !b) return;
			const mesh = scene.adopt(new THREE.Mesh(geometryFor(`link-${kind}`, LINKS[kind]), material));
			mesh.position.set((a.x + b.x) / 2, FREEBOARD, (a.z + b.z) / 2);
			mesh.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
			joined.set(key, mesh);
		},
		clear(owner: number) {
			const there = standing.get(owner);
			if (!there) return;
			scene.drop(there.mesh);
			for (const drone of there.drones) scene.drop(drone);
			standing.delete(owner);
		},
		tick(now: number) {
			for (const { mesh, born, drones: fleet, seed } of standing.values()) {
				const e = Math.min((now - born) / RISE, 1);
				if (mesh.scale.y !== 1) mesh.scale.y = e >= 1 ? 1 : Math.max(0.01, e * e * (3 - 2 * e));
				fleet.forEach((drone, n) => {
					// Each drone flies its own loop over the pad.
					const a = now * (0.7 + 0.13 * n) + seed + n * 2.2;
					const r = 0.55 + 0.35 * Math.sin(now * 0.31 + n * 1.7 + seed);
					drone.position.set(mesh.position.x + r * Math.cos(a), FREEBOARD + 0.9 + 0.28 * n + 0.08 * Math.sin(now * 2.1 + n), mesh.position.z + r * Math.sin(a));
					drone.rotation.y = -a;
				});
			}
		},
	};
};
