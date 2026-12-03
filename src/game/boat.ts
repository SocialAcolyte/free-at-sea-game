/** Boats: the tug, and the ones households leave in. Real hulls, lit like the lab's pontoons and riding its swell. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { prop, STERN_LADDER_AT } from "./props";
import { beam, blob, box, FRAGMENT, LAMP, painted, post, type Rgb, ring, shade, tinted, vertex, wheel, type Xyz } from "./shapes";

const VERTEX = vertex(1, 1);
const SUB_VERTEX = VERTEX.replace("vec3 s = swell(mid.xz, 1.0);", "vec3 s = swell(mid.xz, 1.0) * clamp(1. + mid.y * 2.5, 0., 1.);");
if (SUB_VERTEX === VERTEX) throw new Error("boat.ts: the swell line of the boats' shader has changed");

/** A hull seen from above: square stern, full sides, a pointed bow at +x. */
const plan = (length: number, beam: number) => {
	const shape = new THREE.Shape();
	shape.moveTo(-length * 0.5, -beam * 0.42);
	shape.lineTo(length * 0.12, -beam * 0.5);
	shape.quadraticCurveTo(length * 0.4, -beam * 0.42, length * 0.5, 0);
	shape.quadraticCurveTo(length * 0.4, beam * 0.42, length * 0.12, beam * 0.5);
	shape.lineTo(-length * 0.5, beam * 0.42);
	shape.closePath();
	return shape;
};

const slab = (shape: THREE.Shape, bottom: number, height: number) => {
	const g = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 6 });
	g.rotateX(-Math.PI / 2);
	g.translate(0, bottom, 0);
	return g;
};
/** One outline with another cut out of it: a bulwark, a rail. */
const ring_ = (outer: THREE.Shape, inner: THREE.Shape) => {
	outer.holes.push(new THREE.Path(inner.getPoints(6)));
	return outer;
};
/** A bulwark's sheer: forward of the house it rises toward the stem. */
const sheered = (g: THREE.BufferGeometry) => {
	const at = g.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const t = Math.min(1, Math.max(0, (at.getX(i) - 0.25) / 0.62));
		at.setY(i, at.getY(i) + 0.05 * t * t * (3 - 2 * t));
	}
	g.computeVertexNormals();
	return g;
};
/** Against a pontoon two metres across. */
const SCALE = 0.7;

const HULLS: Record<"tug" | "mover" | "cargo", Rgb> = { tug: [0.72, 0.16, 0.12], mover: [0.16, 0.36, 0.5], cargo: [0.13, 0.2, 0.3] };
const WHITE: Rgb = [0.93, 0.93, 0.9];
const DARK: Rgb = [0.1, 0.11, 0.13];
const WOOD: Rgb = [0.7, 0.55, 0.36];
const ROPE: Rgb = [0.82, 0.72, 0.52];
const BRASS: Rgb = [0.9, 0.72, 0.25];
const p = painted;
/**
 * Boat glass: dark and plain. The town's window tint lights up at night by where each pane is in the world, and on
 * a hull that moves and rolls that made every pane flicker.
 */
const GLASS: Rgb = [0.1, 0.16, 0.22];

const geometryFor = (kind: "tug" | "mover" | "cargo") => {
	const hull = HULLS[kind];
	const tyre = (x: number, z: number) => p(ring(0.085, 0.034, x, 0.2, z, 8), DARK);
	const parts = [
		// Under the water: a skeg, the rudder, a brass propeller, and weed along the turn of the bilge.
		p(box(0.5, 0.05, 0.03, -0.5, -0.135, 0), DARK),
		p(box(0.11, 0.2, 0.014, -0.86, -0.06, 0), DARK),
		p(post(0.012, 0.12, -0.74, -0.09, 0, 5).rotateZ(0), DARK),
		...[0, 2.094, 4.189].map((a) => p(box(0.012, 0.085, 0.045, 0, 0.045, 0).rotateY(0.5).rotateX(a).translate(-0.765, -0.09, 0), BRASS)),
		p(blob(0.022, -0.775, -0.09, 0, [1.4, 1, 1], 6, 4), BRASS),
		...Array.from({ length: 12 }, (_, n) => {
			const [x, side] = [-0.7 + (n >> 1) * 0.24, n % 2 ? 1 : -1];
			const long = 0.05 + 0.07 * Math.abs(Math.sin(n * 1.9));
			return p(box(0.03, long, 0.006, x + 0.05 * Math.sin(n), -0.12 - long / 2, side * 0.25 * (x > 0.4 ? 0.6 : 1)), n % 3 ? [0.17, 0.4, 0.24] : [0.3, 0.5, 0.22]);
		}),
		// The hull: dark below the waterline, a white boot stripe, the paint, a rubbing strake, and a bulwark round the deck.
		p(slab(plan(1.7, 0.68), -0.12, 0.2), DARK),
		p(slab(plan(1.75, 0.725), 0.075, 0.03), WHITE),
		p(slab(plan(1.74, 0.72), 0.1, 0.18), hull),
		p(slab(plan(1.8, 0.76), 0.26, 0.035), DARK),
		// The deck, planked fore and aft, a king plank down the middle and a hatch on the foredeck.
		tinted(slab(plan(1.66, 0.64), 0.28, 0.03), (_x, y, z) => (y < 0.3 ? shade(WOOD, 0.8) : Math.abs(z) < 0.02 ? shade(WOOD, 0.82) : Math.floor((z + 2) / 0.055) % 2 ? WOOD : shade(WOOD, 0.92))),
		p(box(0.16, 0.03, 0.18, 0.5, 0.325, 0), shade(hull, 0.8)),
		p(box(0.18, 0.012, 0.2, 0.5, 0.345, 0), WHITE),
		// The bulwark, following the hull right round from the stern to the stem, sheered up at the bow, under a white rail.
		p(sheered(slab(ring_(plan(1.74, 0.72), plan(1.67, 0.655)), 0.305, 0.07)), hull),
		p(sheered(slab(ring_(plan(1.76, 0.74), plan(1.65, 0.635)), 0.375, 0.012)), WHITE),
		// Freeing ports along the bulwark's foot, a fairlead each side of the stem, and a coil of line on the foredeck.
		...[-0.6, -0.35, -0.1].flatMap((x) => [-1, 1].map((side) => p(box(0.07, 0.016, 0.006, x, 0.322, side * (0.3075 + (x + 0.87) * 0.057)), DARK))),
		...[-1, 1].map((side) => p(box(0.05, 0.02, 0.03, 0.7, 0.42, side * 0.12), DARK)),
		p(ring(0.04, 0.014, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(0.36, 0.322, -0.17), ROPE),
		p(ring(0.026, 0.012, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(0.36, 0.336, -0.17), ROPE),
		// The anchor, stowed on the bow.
		p(box(0.1, 0.014, 0.014, 0.66, 0.325, 0.02), DARK),
		p(box(0.014, 0.014, 0.09, 0.71, 0.325, 0.02), DARK),
		p(ring(0.012, 0.005, 0.605, 0.325, 0.02, 6).rotateX(0), DARK),
		// The wheelhouse: a band of windows between corner posts, a door aft, and its roof with a visor.
		p(box(0.5, 0.36, 0.38, 0.12, 0.49), WHITE),
		p(box(0.52, 0.13, 0.4, 0.12, 0.55), GLASS),
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.035, 0.14, 0.035, 0.12 + sx * 0.245, 0.55, sz * 0.185), WHITE))),
		...[-0.07, 0.31].map((x) => p(box(0.02, 0.14, 0.41, x, 0.55, 0), WHITE)),
		// The door aft: a frame, the door with its round light and handle, a step, and a grab rail beside it.
		p(box(0.012, 0.27, 0.15, -0.133, 0.445, 0.08), WHITE),
		p(box(0.014, 0.24, 0.12, -0.136, 0.44, 0.08), shade(hull, 0.8)),
		p(wheel(0.028, 0.006, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(-0.144, 0.5, 0.08), GLASS),
		p(box(0.012, 0.014, 0.03, -0.146, 0.43, 0.035), BRASS),
		p(box(0.06, 0.02, 0.14, -0.16, 0.32, 0.08), DARK),
		// A skirting round the foot of the house, and the horn on its side (the roof is kept clear: the helm looks out over it).
		p(box(0.515, 0.03, 0.395, 0.12, 0.325, 0), shade(hull, 0.8)),
		p(wheel(0.016, 0.07, 0, 0, 0, 6).rotateY(Math.PI / 2).translate(0.3, 0.64, -0.22), BRASS),
		p(wheel(0.026, 0.012, 0, 0, 0, 6).rotateY(Math.PI / 2).translate(0.34, 0.64, -0.22), BRASS),
		// The wheel, seen through the forward windows, and a wiper's worth of frame down the middle of them.
		p(box(0.022, 0.14, 0.02, 0.385, 0.55, 0), WHITE),
		p(box(0.64, 0.04, 0.48, 0.14, 0.69), hull),
		p(box(0.56, 0.02, 0.4, 0.12, 0.72), WHITE),
		// Tyre fenders along the sides, and one on the bow.
		...[-0.5, 0.0].flatMap((x) => [-0.385, 0.385].map((z) => tyre(x, z))),
		p(ring(0.085, 0.034, 0, 0.2, 0, 8).rotateY(Math.PI / 2).translate(0.88, 0, 0), DARK),
		// A mast with a crosstree, running lights, and its lamp.
		p(post(0.014, 0.4, 0.12, 0.93, 0, 5), DARK),
		p(box(0.012, 0.012, 0.26, 0.12, 1.0), DARK),
		p(box(0.03, 0.03, 0.03, 0.12, 0.76, 0.2), [0.2, 0.7, 0.3]),
		p(box(0.03, 0.03, 0.03, 0.12, 0.76, -0.2), [0.85, 0.15, 0.12]),
		p(blob(0.045, 0.12, 1.15, 0), LAMP),
		// Bitts on the foredeck and a lifebuoy on the wheelhouse.
		...[-0.07, 0.07].map((z) => p(post(0.022, 0.07, 0.6, 0.345, z, 5), DARK)),
		p(ring(0.055, 0.02, 0.2, 0.44, 0.2, 8), [0.92, 0.4, 0.1]),
	];
	if (kind === "tug") {
		parts.push(
			// The funnel, banded, with its smoke cap.
			p(post(0.085, 0.36, -0.3, 0.49, 0, 8), [0.9, 0.7, 0.14]),
			p(post(0.088, 0.06, -0.3, 0.58, 0, 8), DARK),
			p(post(0.092, 0.06, -0.3, 0.69, 0, 8), DARK),
			// A towing winch, and the post on the afterdeck.
			p(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 7).rotateX(Math.PI / 2).translate(-0.48, 0.37, 0), [0.42, 0.46, 0.5]),
			...[-0.11, 0.11].map((z) => p(box(0.1, 0.12, 0.02, -0.48, 0.37, z), DARK)),
			p(post(0.04, 0.16, -0.62, 0.39, 0, 6), DARK),
			p(box(0.05, 0.03, 0.22, -0.62, 0.46), DARK),
			p(blob(0.025, -0.3, 0.75, 0.11, [1, 1, 1], 5, 3), BRASS),
			// The flying bridge on the wheelhouse roof, where she is steered from: a rail round it on stanchions, open aft
			// where a ladder comes up the back of the house, and the helm's pedestal with its compass. The wheel turns on
			// its own (see `CONTROLS`).
			...[-0.14, 0.02, 0.24, 0.38].flatMap((x) => [-1, 1].map((side) => p(post(0.007, 0.11, x, 0.785, side * 0.175, 5), WHITE))),
			...[-1, 1].map((side) => p(beam([-0.14, 0.84, side * 0.175], [0.38, 0.84, side * 0.175], 0.012), WHITE)),
			p(beam([0.38, 0.84, -0.175], [0.38, 0.84, 0.175], 0.012), WHITE),
			p(beam([-0.14, 0.84, -0.06], [-0.14, 0.84, 0.175], 0.012), WHITE),
			p(box(0.04, 0.13, 0.04, 0.32, 0.795, 0), shade(HULLS.tug, 0.8)),
			p(box(0.046, 0.01, 0.046, 0.32, 0.865, 0), BRASS),
			p(blob(0.016, 0.32, 0.872, 0, [1, 0.7, 1], 6, 3), GLASS),
			p(box(0.04, 0.008, 0.008, 0.3, 0.86, 0), BRASS),
			...[-0.09, -0.15].map((z) => p(box(0.012, 0.53, 0.012, -0.19, 0.575, z), DARK)),
			...[0.37, 0.43, 0.49, 0.55, 0.61, 0.67].map((y) => p(box(0.012, 0.01, 0.06, -0.19, y, -0.12), DARK)),
			// A boarding ladder over the stern, for whoever is in the water.
			prop("sternLadder")
				.clone()
				.rotateY(Math.PI)
				.scale(1 / SCALE, 1 / SCALE, 1 / SCALE)
				.translate(STERN_LADDER_AT.x / SCALE, STERN_LADDER_AT.y / SCALE, STERN_LADDER_AT.z / SCALE),
		);
	} else if (kind === "cargo") {
		// A lane boat: containers stacked aft of the wheelhouse and a pair on the foredeck.
		const BOXES: Rgb[] = [
			[0.82, 0.42, 0.14],
			[0.2, 0.5, 0.42],
			[0.75, 0.2, 0.18],
			[0.9, 0.86, 0.74],
		];
		parts.push(
			...[-0.72, -0.5, -0.28].flatMap((x, n) => [-0.13, 0.13].map((z, k) => p(box(0.2, 0.17, 0.24, x, 0.385, z), BOXES[(n + k) % BOXES.length] as Rgb))),
			...[-0.61, -0.39].map((x, n) => p(box(0.2, 0.17, 0.24, x, 0.56, n ? 0.13 : -0.13), BOXES[(n + 2) % BOXES.length] as Rgb)),
			p(box(0.2, 0.15, 0.3, 0.56, 0.375, 0), BOXES[1] as Rgb),
			p(box(0.008, 0.16, 0.008, -0.138, 0.46, -0.1), BRASS),
		);
	} else {
		// A household's things, lashed down aft: boxes, a rolled mattress, a chair, the pot plant.
		parts.push(
			p(box(0.3, 0.2, 0.26, -0.42, 0.41), [0.82, 0.42, 0.14]),
			p(box(0.31, 0.02, 0.05, -0.42, 0.515), WHITE),
			p(box(0.22, 0.16, 0.2, -0.42, 0.59, 0.02), [0.75, 0.2, 0.18]),
			p(box(0.18, 0.14, 0.2, -0.68, 0.38), [0.2, 0.5, 0.42]),
			p(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 7).rotateX(Math.PI / 2).translate(-0.68, 0.51, 0), [0.9, 0.86, 0.74]),
			p(box(0.012, 0.125, 0.012, -0.68, 0.51, 0.08), [0.2, 0.3, 0.6]),
			p(box(0.1, 0.012, 0.1, -0.2, 0.37, -0.2), WOOD),
			p(box(0.012, 0.14, 0.1, -0.25, 0.42, -0.2), WOOD),
			p(box(0.07, 0.06, 0.07, -0.2, 0.34, 0.2), [0.72, 0.3, 0.2]),
			p(blob(0.07, -0.2, 0.43, 0.2), [0.3, 0.58, 0.26]),
			p(beam([-0.56, 0.3, -0.16], [-0.42, 0.68, 0], 0.008), [0.8, 0.7, 0.5]),
			p(beam([-0.56, 0.3, 0.16], [-0.42, 0.68, 0], 0.008), [0.8, 0.7, 0.5]),
			p(box(0.008, 0.16, 0.008, -0.138, 0.46, -0.1), BRASS),
		);
	}
	return mergeGeometries(parts);
};

/** The colonist's other boats, each bow to +x, at the same scale as the tug. */
export type Vessel = "tug" | "dinghy" | "skiff" | "sub";
const MINT: Rgb = [0.3, 0.7, 0.62];
const CREAM: Rgb = [0.97, 0.93, 0.84];
const CORAL: Rgb = [0.95, 0.48, 0.42];
const SUNNY: Rgb = [0.98, 0.8, 0.28];
/** A sailing dinghy: a round little clinker hull in mint with a cream gunwale, a thwart, a tiller, and the mast. The sail and boom are their own piece (see `sailOf`) so they can swing. */
const dinghy = () =>
	mergeGeometries([
		p(slab(plan(0.95, 0.46), -0.08, 0.1), DARK),
		...[0, 1, 2].map((n) => p(slab(plan(0.98 - n * 0.015, 0.48 - n * 0.012), 0.02 + n * 0.05, 0.05), n % 2 ? shade(MINT, 0.9) : MINT)),
		p(sheered(slab(ring_(plan(1.0, 0.5), plan(0.92, 0.42)), 0.17, 0.035)), CREAM),
		p(slab(plan(0.86, 0.38), 0.05, 0.02), WOOD),
		p(box(0.06, 0.02, 0.4, 0.05, 0.13, 0), WOOD),
		p(box(0.06, 0.02, 0.36, -0.28, 0.12, 0), WOOD),
		// The centreboard, and the rudder hung on the transom with its stock standing up for the tiller (see `CONTROLS`).
		p(box(0.18, 0.2, 0.012, 0.05, -0.12, 0), DARK),
		p(box(0.08, 0.2, 0.012, -0.52, -0.02, 0), CORAL),
		p(box(0.03, 0.05, 0.024, -0.5, 0.15, 0), shade(CORAL, 0.8)),
		// The mast, a little brass at its foot, and a pennant at the top that streams with the wind is on the sail piece.
		p(post(0.016, 1.05, 0.18, 0.62, 0, 6), CREAM),
		p(post(0.026, 0.03, 0.18, 0.14, 0, 6), BRASS),
		// A fender, a bucket and a coil of line: a boat someone loves.
		p(ring(0.04, 0.014, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(-0.12, 0.08, 0.1), ROPE),
		p(post(0.035, 0.05, -0.15, 0.085, -0.1, 7), CORAL),
	]);
/** The dinghy's sail and boom, about the mast (its origin is the mast's foot): a fat triangle of sail with a stripe, a boom, and a pennant at the masthead. */
export const sailOf = () =>
	mergeGeometries([
		p(box(0.5, 0.025, 0.025, -0.25, 0.08, 0), WOOD),
		...sailBands(),
		p(box(0.14, 0.04, 0.004, -0.07, 1.04, 0), CORAL),
	]);
/** The sail as bands up the luff, so its stripes are crisp: cream, with a coral band and a mint one near the head. Both faces. */
const sailBands = () => {
	const cuts = [0.1, 0.38, 0.46, 0.62, 0.68, 1.05];
	const tints: Rgb[] = [CREAM, CORAL, CREAM, MINT, CREAM];
	const width = (y: number) => 0.5 * (1.05 - y) / 0.95;
	return tints.flatMap((tint, n) => {
		const [lo, hi] = [cuts[n] as number, cuts[n + 1] as number];
		const [a, b, c, d] = [[0, lo, 0], [-width(lo), lo, 0], [-width(hi), hi, 0], [0, hi, 0]] as const;
		return [faces3(a, b, c), faces3(a, c, d), faces3(a, c, b), faces3(a, d, c)].map((g) => painted(g, tint));
	});
};
/** One flat triangle, both of whose sides show by being drawn twice. */
const faces3 = (a: readonly [number, number, number], b: readonly [number, number, number], c: readonly [number, number, number]) => {
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
	g.computeVertexNormals();
	return g;
};
/** An outboard skiff: a low grey-blue hull with an orange stripe, a console amidships, and the motor on the transom. */
const skiff = () =>
	mergeGeometries([
		p(slab(plan(1.25, 0.5), -0.07, 0.09), DARK),
		p(slab(plan(1.28, 0.52), 0.02, 0.11), [0.32, 0.42, 0.52]),
		p(slab(plan(1.29, 0.53), 0.1, 0.025), [0.95, 0.52, 0.16]),
		p(sheered(slab(ring_(plan(1.3, 0.54), plan(1.2, 0.45)), 0.125, 0.03)), WHITE),
		p(slab(plan(1.18, 0.44), 0.05, 0.02), [0.75, 0.77, 0.78]),
		// The console, waist high to whoever stands at it: a raked dash on its aft corner for the wheel (see `CONTROLS`),
		// two dials, and a low screen in a chrome frame that is looked over, not through.
		p(box(0.14, 0.13, 0.2, 0.0, 0.135, 0), WHITE),
		p(new THREE.BoxGeometry(0.05, 0.01, 0.13).rotateZ(0.6).translate(-0.058, 0.203, 0), [0.25, 0.3, 0.38]),
		...[-0.045, 0.045].map((z) => p(blob(0.007, -0.054, 0.212, z, [0.5, 1, 1], 6, 3), shade(WHITE, 0.95))),
		p(box(0.01, 0.032, 0.19, 0.055, 0.218, 0), GLASS),
		p(box(0.014, 0.008, 0.2, 0.055, 0.236, 0), [0.78, 0.8, 0.83]),
		// A cooler to lean on, aft of the helm.
		p(box(0.16, 0.08, 0.28, -0.36, 0.11, 0), [0.25, 0.3, 0.38]),
		// The outboard: cowling, leg and propeller.
		p(box(0.12, 0.14, 0.12, -0.66, 0.2, 0), DARK),
		p(box(0.05, 0.2, 0.04, -0.66, 0.04, 0), DARK),
		p(blob(0.03, -0.66, -0.07, 0, [1.4, 1, 1], 6, 4), BRASS),
		// A fender on the stem.
		p(ring(0.05, 0.016, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(0.64, 0.15, 0), DARK),
	]);
/** A two-seat mini-sub: a round yellow hull with a clear dome forward, thrusters either side, a claw under the bow, a light, and a short sail with a mast. */
const sub = () =>
	mergeGeometries([
		p(blob(0.4, -0.06, 0.12, 0, [1.7, 0.85, 0.85], 12, 8), SUNNY),
		p(blob(0.4, -0.06, 0.12, 0, [1.705, 0.2, 0.86], 12, 4), shade(SUNNY, 0.8)),
		p(blob(0.24, 0.42, 0.18, 0, [1, 0.9, 0.95], 10, 8), GLASS),
		p(box(0.24, 0.16, 0.14, -0.15, 0.48, 0), SUNNY),
		p(post(0.012, 0.22, -0.15, 0.65, 0, 5), DARK),
		p(blob(0.03, -0.15, 0.77, 0, [1, 1, 1], 5, 4), LAMP),
		...[-1, 1].flatMap((side) => [p(new THREE.CylinderGeometry(0.07, 0.08, 0.26, 8).rotateZ(Math.PI / 2).translate(-0.55, 0.06, side * 0.32), DARK), p(ring(0.075, 0.012, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(-0.69, 0.06, side * 0.32), BRASS), p(box(0.12, 0.03, 0.12, -0.4, 0.06, side * 0.26), shade(SUNNY, 0.75))]),
		p(box(0.2, 0.05, 0.36, -0.78, 0.12, 0), shade(SUNNY, 0.75)),
		p(box(0.2, 0.3, 0.03, -0.78, 0.2, 0), shade(SUNNY, 0.75)),
		// The claw, folded under the bow, and a lamp beside the dome.
		p(beam([0.3, -0.12, 0], [0.55, -0.2, 0], 0.025), DARK),
		...[-1, 1].map((side) => p(beam([0.55, -0.2, 0], [0.66, -0.16, side * 0.06], 0.018), DARK)),
		p(blob(0.04, 0.55, 0.32, 0.18), LAMP),
	]);

const RED: Rgb = [0.84, 0.17, 0.15];
const SEA_BLUE: Rgb = [0.14, 0.6, 0.76];
const CHROME: Rgb = [0.78, 0.8, 0.83];
const MAHOGANY: Rgb = [0.5, 0.27, 0.14];
const NAVY: Rgb = [0.1, 0.17, 0.32];
/**
 * A runabout: a long deep-vee hull, navy below a red boot stripe and white above, a varnished foredeck with a chrome
 * rail and cleats, a raked screen in a chrome frame, a dash with a wheel, two bucket seats and a bench aft, a
 * sun-pad over the engine well, twin outboards with banded cowlings, and an ensign on a staff at the stern.
 */
const speedboat = () =>
	mergeGeometries([
		p(slab(plan(1.5, 0.46), -0.1, 0.1), DARK),
		p(slab(plan(1.55, 0.54), 0, 0.07), NAVY),
		p(slab(plan(1.565, 0.56), 0.07, 0.022), RED),
		p(slab(plan(1.57, 0.57), 0.092, 0.07), WHITE),
		p(sheered(slab(ring_(plan(1.6, 0.59), plan(1.46, 0.46)), 0.16, 0.028)), CHROME),
		// The cockpit sole and the varnished foredeck, planked, with a king plank.
		p(slab(plan(1.42, 0.45), 0.06, 0.02), [0.82, 0.8, 0.74]),
		tinted(slab(plan(0.66, 0.5), 0.162, 0.02).translate(0.46, 0, 0), (_x, _y, z) => (Math.abs(z) < 0.015 ? CREAM : Math.floor((z + 2) / 0.04) % 2 ? MAHOGANY : shade(MAHOGANY, 0.86))),
		// A chrome bow rail on stanchions, a cleat each side, and the stem light.
		...[-1, 1].flatMap((side) => [
			p(beam([0.2, 0.25, side * 0.25], [0.66, 0.25, side * 0.12], 0.012), CHROME),
			...[0.2, 0.44, 0.66].map((x, n) => p(post(0.006, 0.07, x, 0.215, side * (0.25 - n * 0.065), 5), CHROME)),
			p(box(0.05, 0.012, 0.014, 0.3, 0.19, side * 0.2), CHROME),
		]),
		p(beam([0.66, 0.25, -0.12], [0.66, 0.25, 0.12], 0.012), CHROME),
		p(blob(0.016, 0.74, 0.2, 0, [1, 1, 1], 5, 4), LAMP),
		// The dash; the screen on it, raked back toward the driver and low enough to look over, in its frame; a dial
		// before the wheel (which turns on its own: see `CONTROLS`).
		p(box(0.07, 0.05, 0.44, 0.1, 0.155, 0), NAVY),
		p(new THREE.BoxGeometry(0.01, 0.05, 0.46).rotateZ(0.5).translate(0.123, 0.202, 0), GLASS),
		p(new THREE.BoxGeometry(0.016, 0.01, 0.48).rotateZ(0.5).translate(0.111, 0.224, 0), CHROME),
		...[-1, 1].map((side) => p(new THREE.BoxGeometry(0.014, 0.056, 0.012).rotateZ(0.5).translate(0.123, 0.202, side * 0.235), CHROME)),
		p(box(0.04, 0.05, 0.06, 0.07, 0.195, 0.11), NAVY),
		p(blob(0.01, 0.06, 0.205, 0.11, [0.5, 1, 1], 6, 3), CREAM),
		// Two bucket seats on their pedestals, a bench aft, and the sun-pad over the well.
		...[-1, 1].flatMap((side) => [p(box(0.04, 0.05, 0.04, -0.09, 0.105, side * 0.11), DARK), p(box(0.12, 0.04, 0.13, -0.09, 0.14, side * 0.11), RED), p(box(0.035, 0.13, 0.13, -0.165, 0.2, side * 0.11), RED), p(box(0.037, 0.03, 0.132, -0.165, 0.27, side * 0.11), CREAM)]),
		p(box(0.11, 0.05, 0.4, -0.4, 0.105, 0), RED),
		p(box(0.03, 0.12, 0.4, -0.465, 0.15, 0), RED),
		p(box(0.2, 0.03, 0.42, -0.6, 0.175, 0), CREAM),
		// Twin outboards: a white cowling banded red, the leg and the propeller.
		...[-1, 1].flatMap((side) => [
			p(box(0.13, 0.12, 0.1, -0.83, 0.23, side * 0.13), WHITE),
			p(box(0.135, 0.025, 0.105, -0.83, 0.21, side * 0.13), RED),
			p(box(0.1, 0.03, 0.08, -0.83, 0.305, side * 0.13), DARK),
			p(box(0.045, 0.24, 0.035, -0.83, 0.05, side * 0.13), DARK),
			p(blob(0.03, -0.84, -0.075, side * 0.13, [1.4, 1, 1], 6, 4), BRASS),
		]),
		// The ensign staff at the stern, and its flag.
		p(post(0.006, 0.26, -0.72, 0.3, 0.24, 5), CHROME),
		p(box(0.11, 0.07, 0.004, -0.78, 0.39, 0.24), RED),
		p(box(0.11, 0.022, 0.005, -0.78, 0.39, 0.24), WHITE),
	]);
/**
 * A jet ski: a sculpted hull, dark below and sea-blue above a white flash, a raised hood with vents and a pair of
 * mirrors, bars with grips and a little screen, a long two-tone saddle stepped for a passenger, footwells, a grab
 * handle and boarding step aft, and the jet nozzle.
 */
const jetski = () =>
	mergeGeometries([
		p(slab(plan(0.8, 0.27), -0.055, 0.06), DARK),
		p(slab(plan(0.84, 0.34), 0.005, 0.05), NAVY),
		p(slab(plan(0.85, 0.355), 0.055, 0.02), WHITE),
		p(slab(plan(0.84, 0.34), 0.075, 0.045), SEA_BLUE),
		// A flash down each side.
		...[-1, 1].map((side) => p(beam([-0.3, 0.1, side * 0.176], [0.2, 0.1, side * 0.16], 0.02, 0.008), SUNNY)),
		// The hood, humped, with vents; the pod the bars stand on.
		p(blob(0.13, 0.19, 0.13, 0, [1.9, 0.6, 1.05], 10, 5), SEA_BLUE),
		p(blob(0.1, 0.2, 0.165, 0, [1.5, 0.45, 0.8], 8, 4), shade(SEA_BLUE, 1.12)),
		...[-1, 1].flatMap((side) => [0, 1, 2].map((n) => p(box(0.05, 0.006, 0.02, 0.26 + n * 0.012, 0.19 - n * 0.01, side * 0.07), DARK))),
		p(box(0.1, 0.09, 0.12, 0.07, 0.16, 0), NAVY),
		// The little screen faces the rider; the bars on their column turn on their own (see `CONTROLS`); a mirror each side.
		p(new THREE.BoxGeometry(0.008, 0.05, 0.1).rotateZ(-0.6).translate(0.115, 0.215, 0), GLASS),
		...[-1, 1].flatMap((side) => [p(beam([0.1, 0.2, side * 0.07], [0.14, 0.25, side * 0.13], 0.008), DARK), p(box(0.008, 0.03, 0.04, 0.14, 0.26, side * 0.135), CHROME)]),
		// The saddle: black with a coral panel, stepped up for whoever rides behind.
		p(box(0.26, 0.07, 0.13, -0.08, 0.155, 0), DARK),
		p(box(0.16, 0.085, 0.125, -0.25, 0.165, 0), DARK),
		p(box(0.2, 0.012, 0.09, -0.08, 0.194, 0), CORAL),
		p(box(0.12, 0.012, 0.085, -0.25, 0.212, 0), CORAL),
		// Footwells either side, the grab handle, the boarding step and the nozzle.
		...[-1, 1].map((side) => p(box(0.36, 0.012, 0.07, -0.12, 0.122, side * 0.125), [0.2, 0.22, 0.25])),
		p(new THREE.TorusGeometry(0.035, 0.007, 4, 8, Math.PI).rotateY(Math.PI / 2).translate(-0.335, 0.2, 0), CHROME),
		p(box(0.07, 0.012, 0.2, -0.43, 0.075, 0), [0.2, 0.22, 0.25]),
		p(post(0.03, 0.06, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(-0.44, 0.03, 0), CHROME),
	]);
/**
 * A floatplane with an open cockpit: a cream fuselage tapering to the tail with a coral cheat line, the cockpit's dark
 * coaming with a little windscreen and a panel before it, a dark cowling with its exhausts, a parasol wing in coral with
 * cream tips, lights and flaps, held over the cockpit on cabane struts and braced to the fuselage by struts, a swept fin
 * and tailplane, and two long floats with dark bottoms on N-struts with spreader bars. The pilot sits with head and
 * shoulders out, under the wing. The propeller and the yoke are their own pieces (see `propeller` and `CONTROLS`) so
 * they can turn. Its origin is the waterline between the floats.
 */
const plane = () =>
	mergeGeometries([
		// Fuselage: the body, the tail cone tapering aft and up, the cowling.
		p(blob(0.165, 0.12, 0.4, 0, [2.6, 0.82, 0.95], 12, 6), CREAM),
		p(new THREE.CylinderGeometry(0.05, 0.11, 0.62, 10).rotateZ(Math.PI / 2 - 0.09).translate(-0.48, 0.43, 0), CREAM),
		p(new THREE.CylinderGeometry(0.13, 0.115, 0.2, 10).rotateZ(Math.PI / 2).translate(0.58, 0.4, 0), NAVY),
		p(blob(0.05, 0.69, 0.4, 0, [0.9, 1, 1], 6, 4), CHROME),
		...[-1, 1].map((side) => p(post(0.012, 0.16, 0, 0, 0, 5).rotateZ(Math.PI / 2).translate(0.5, 0.3, side * 0.09), DARK)),
		// The cheat line down each side.
		...[-1, 1].map((side) => p(beam([-0.5, 0.41, side * 0.085], [0.46, 0.39, side * 0.15], 0.03, 0.008), CORAL)),
		// The cockpit: its coaming round the opening, a panel with two dials, and a windscreen raked back over it.
		p(post(0.066, 0.006, 0.12, 0.534, 0, 12), DARK),
		p(ring(0.07, 0.011, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(0.12, 0.537, 0), DARK),
		p(box(0.03, 0.022, 0.1, 0.195, 0.545, 0), DARK),
		...[-0.025, 0.025].map((z) => p(blob(0.008, 0.18, 0.548, z, [0.5, 1, 1], 6, 3), CREAM)),
		p(new THREE.BoxGeometry(0.008, 0.04, 0.13).rotateZ(0.6).translate(0.215, 0.548, 0), GLASS),
		p(new THREE.BoxGeometry(0.012, 0.008, 0.135).rotateZ(0.6).translate(0.204, 0.565, 0), CHROME),
		// The wing, up on its struts: coral with cream tips, a light at each, flaps marked; cabane struts down to the
		// fuselage either side of the cockpit, and two struts a side out to the wing.
		p(box(0.36, 0.03, 2.1, 0.14, 0.72, 0), CORAL),
		p(box(0.1, 0.012, 2.0, -0.02, 0.712, 0), shade(CORAL, 0.85)),
		...[-1, 1].flatMap((side) => [
			p(box(0.37, 0.032, 0.2, 0.14, 0.72, side * 1.14), CREAM),
			p(blob(0.018, 0.14, 0.72, side * 1.25, [1, 1, 1], 5, 4), LAMP),
			p(beam([0.24, 0.33, side * 0.13], [0.2, 0.705, side * 0.66], 0.022, 0.012), CREAM),
			p(beam([0.0, 0.33, side * 0.13], [0.08, 0.705, side * 0.66], 0.022, 0.012), CREAM),
			...[0.25, 0.02].map((x) => p(beam([x, 0.49, side * 0.1], [x, 0.706, side * 0.17], 0.012), DARK)),
		]),
		// The tail: a swept fin with a coral rudder, and the tailplane.
		p(new THREE.BoxGeometry(0.2, 0.26, 0.016).translate(-0.7, 0.63, 0), CREAM),
		p(new THREE.BoxGeometry(0.1, 0.3, 0.018).translate(-0.8, 0.63, 0), CORAL),
		p(new THREE.BoxGeometry(0.16, 0.14, 0.016).rotateZ(0.7).translate(-0.6, 0.57, 0), CREAM),
		p(box(0.2, 0.02, 0.7, -0.72, 0.5, 0), CORAL),
		p(blob(0.014, -0.82, 0.78, 0, [1, 1, 1], 5, 4), LAMP),
		// The floats: white over a dark bottom, a step halfway, N-struts up to the fuselage and spreader bars between.
		...[-1, 1].flatMap((side) => [
			p(blob(0.075, 0.06, 0.06, side * 0.36, [6.4, 0.85, 1], 10, 5), WHITE),
			p(blob(0.07, 0.02, 0.025, side * 0.36, [6.0, 0.55, 0.95], 10, 4), NAVY),
			p(box(0.5, 0.012, 0.1, 0.1, 0.118, side * 0.36), [0.3, 0.32, 0.35]),
			p(beam([0.3, 0.1, side * 0.36], [0.26, 0.32, side * 0.13], 0.02), DARK),
			p(beam([-0.14, 0.1, side * 0.36], [-0.06, 0.32, side * 0.13], 0.02), DARK),
			p(beam([0.3, 0.1, side * 0.36], [-0.06, 0.32, side * 0.13], 0.012), DARK),
		]),
		...[0.3, -0.14].map((x) => p(beam([x, 0.1, -0.36], [x, 0.1, 0.36], 0.014), DARK)),
	]);
/** The seaplane's propeller, about its hub: two dark blades and a brass spinner, turning about +x. */
const propeller = () => mergeGeometries([p(box(0.02, 0.46, 0.05, 0, 0, 0), DARK), p(blob(0.04, 0.01, 0, 0, [1.3, 1, 1], 6, 4), BRASS)]);

/** The helm's wheel, a unit across the rim, its axle along +z: eight spokes with handles, a hub, a brass cap. */
export const helmWheel = () => {
	const WOOD: Rgb = [0.5, 0.31, 0.16];
	return mergeGeometries([
		painted(new THREE.TorusGeometry(1, 0.075, 6, 28), WOOD),
		painted(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 10).rotateX(Math.PI / 2), shade(WOOD, 0.8)),
		painted(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 8).rotateX(Math.PI / 2), [0.85, 0.66, 0.26]),
		...Array.from({ length: 8 }, (_, n) => painted(new THREE.BoxGeometry(0.07, 1.3, 0.06).translate(0, 0.65, 0).rotateZ((n * Math.PI) / 4), WOOD)),
		...Array.from({ length: 8 }, (_, n) => painted(new THREE.CylinderGeometry(0.05, 0.065, 0.26, 6).translate(0, 1.42, 0).rotateZ((n * Math.PI) / 4), shade(WOOD, 1.15))),
	]);
};
/** A motorboat's wheel, `r` across the rim, its axle along +z toward the driver: a padded rim, three chrome spokes, a hub and the column it turns on. */
const dashWheel = (r: number, rim: Rgb) =>
	mergeGeometries([
		painted(new THREE.TorusGeometry(r, r * 0.13, 5, 18), rim),
		painted(new THREE.CylinderGeometry(r * 0.24, r * 0.24, r * 0.3, 8).rotateX(Math.PI / 2), CHROME),
		...[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((a) => painted(new THREE.BoxGeometry(r * 0.14, r, r * 0.08).translate(0, -r / 2, 0).rotateZ(a), CHROME)),
		painted(new THREE.CylinderGeometry(r * 0.12, r * 0.16, r * 1.4, 6).rotateX(Math.PI / 2).translate(0, 0, -r * 0.8), DARK),
	]);

/** How big each boat is drawn: against a pontoon two metres across, and a person 0.14 tall. A jet ski and a runabout
 * are drawn smaller than the rest, so a jet ski's bars are a rider's arm span across and its saddle a leg's length off
 * the footwells, and a runabout's seats take one person each and come up to their shoulders. */
export const scaleOf = (kind: string) => (kind === "jetski" ? 0.36 : kind === "speedboat" ? 0.42 : SCALE);

/** Where a hand closes on a control: the middle of the fist, and the way the bar or rim runs through it (thumb side). */
interface Grip {
	at: Xyz;
	along: Xyz;
}
/**
 * The control a boat is steered by, a piece of its own so it can turn: built about its pivot, set at `at` in the
 * boat's frame and turned by `base` (Euler, YXZ), and turned again about its own `axis` by `swing` radians with the
 * helm hard over to starboard. Where the right and left hands hold it is in its own frame, so they go round with it.
 * `stand` is what stands round it that must still show when the hull is hidden from inside (the sub's panel).
 */
interface Control {
	make: () => THREE.BufferGeometry;
	stand?: () => THREE.BufferGeometry;
	at: Xyz;
	base: Xyz;
	axis: "x" | "y" | "z";
	swing: number;
	right?: Grip;
	left?: Grip;
}
/**
 * The helm of each boat the colonist can take, in the boat's frame (bow +x, up +y, starboard +z): where the eye is,
 * how far the view is tipped down on taking the helm (radians) so the control and the bow are in it, where the body
 * is (standing: the feet; sitting: the seat, with the feet on the sole at `feet`; null where it cannot be seen, in the
 * sub's dome), and the control. A dinghy's helm `crosses`: whoever steers sits out on the side away from the sail,
 * changing sides as she goes about, and holds the tiller's extension with the hand nearer it. The extension
 * (`reach`) is jointed at the tiller's end (`tip`, in the control's frame) and runs up to the hand, which stays by
 * the helm (`hand`, in the boat's frame, on the helm's side) and follows the tiller's end across a little.
 */
interface Helm {
	eye: Xyz;
	look: number;
	body: { at: Xyz; seated: boolean; feet: number } | null;
	crosses?: boolean;
	reach?: { tip: Xyz; hand: Xyz };
	control: Control;
}
const CONTROLS = {
	// The ship's wheel on the flying bridge's pedestal, held at ten to two.
	tug: {
		eye: [0.2, 0.916, 0],
		look: 0.2,
		body: { at: [0.2, 0.73, 0], seated: false, feet: 0.73 },
		control: {
			make: () => helmWheel().scale(0.032, 0.032, 0.032),
			at: [0.282, 0.86, 0],
			base: [-0.2, -Math.PI / 2, 0],
			axis: "z",
			swing: -1.1,
			right: { at: [0.0277, 0.016, 0], along: [-0.5, 0.866, 0] },
			left: { at: [-0.0277, 0.016, 0], along: [0.5, 0.866, 0] },
		},
	},
	// The tiller on the rudder's stock, and its extension up to the hand of whoever sits out on the side deck.
	dinghy: {
		eye: [-0.4, 0.296, 0.15],
		look: 0.2,
		body: { at: [-0.4, 0.205, 0.19], seated: true, feet: 0.06 },
		crosses: true,
		reach: { tip: [0.245, 0.006, 0], hand: [-0.3, 0.29, 0.1] },
		control: {
			make: () => mergeGeometries([p(box(0.26, 0.014, 0.016, 0.12, 0, 0), WOOD), p(post(0.006, 0.014, 0.245, 0.006, 0, 6), DARK)]),
			at: [-0.5, 0.18, 0],
			base: [0, 0, 0],
			axis: "y",
			swing: 0.38,
		},
	},
	// A small wheel on the console's raked dash, the skipper standing at it.
	skiff: {
		eye: [-0.17, 0.256, 0],
		look: 0.16,
		body: { at: [-0.17, 0.07, 0], seated: false, feet: 0.07 },
		control: {
			make: () => dashWheel(0.022, DARK),
			at: [-0.085, 0.205, 0],
			base: [-0.6, -Math.PI / 2, 0],
			axis: "z",
			swing: -1.2,
			right: { at: [0.019, 0.011, 0], along: [-0.5, 0.866, 0] },
			left: { at: [-0.019, 0.011, 0], along: [0.5, 0.866, 0] },
		},
	},
	// The wheel on the dash before the starboard bucket seat.
	speedboat: {
		eye: [-0.1, 0.31, 0.11],
		look: 0.16,
		body: { at: [-0.1, 0.16, 0.11], seated: true, feet: 0.08 },
		control: {
			make: () => dashWheel(0.034, DARK),
			at: [0.035, 0.215, 0.11],
			base: [-0.5, -Math.PI / 2, 0],
			axis: "z",
			swing: -1.2,
			right: { at: [0.0294, 0.017, 0], along: [-0.5, 0.866, 0] },
			left: { at: [-0.0294, 0.017, 0], along: [0.5, 0.866, 0] },
		},
	},
	// The bars on their column, which leans back toward the rider astride the saddle; they turn about it.
	jetski: {
		eye: [-0.13, 0.378, 0],
		look: 0.22,
		body: { at: [-0.15, 0.2, 0], seated: true, feet: 0.125 },
		control: {
			make: () =>
				mergeGeometries([
					p(box(0.018, 0.114, 0.018, 0, 0.057, 0), DARK),
					p(box(0.009, 0.009, 0.17, 0, 0.114, 0), DARK),
					p(box(0.03, 0.014, 0.05, 0, 0.12, 0), NAVY),
					...[-1, 1].map((side) => p(box(0.013, 0.013, 0.05, 0, 0.114, side * 0.08), CORAL)),
				]),
			at: [0.075, 0.2, 0],
			base: [0, 0, 0.405],
			axis: "y",
			swing: -0.45,
			right: { at: [0, 0.114, 0.08], along: [0, 0, -1] },
			left: { at: [0, 0.114, -0.08], along: [0, 0, 1] },
		},
	},
	// In the dome: a panel with its dials and lamp switch, and the stick, which leans the way she is steered.
	sub: {
		eye: [0.42, 0.2, 0],
		look: 0.12,
		body: null,
		control: {
			make: () => mergeGeometries([p(blob(0.012, 0, 0.004, 0, [1, 0.6, 1], 6, 3), DARK), p(post(0.0035, 0.07, 0, 0.035, 0, 6), CHROME), p(blob(0.0055, 0, 0.072, 0, [1, 1.6, 1], 6, 4), DARK)]),
			stand: () =>
				mergeGeometries([
					p(new THREE.BoxGeometry(0.05, 0.05, 0.24).rotateZ(0.5).translate(0.56, 0.11, 0), DARK),
					...[-0.07, 0, 0.07].map((z, n) => p(blob(0.008, 0.545, 0.135, z, [0.5, 1, 1], 6, 3), n === 1 ? SUNNY : CREAM)),
					p(box(0.06, 0.03, 0.06, 0.5, 0.085, 0.05), shade(SUNNY, 0.6)),
				]),
			at: [0.5, 0.1, 0.04],
			base: [0, 0, 0],
			axis: "x",
			swing: 0.4,
			right: { at: [0, 0.066, 0], along: [0, 1, 0] },
		},
	},
	// The yoke on its column out of the panel, a horn for each hand; it rolls the way she banks.
	plane: {
		eye: [0.1, 0.592, 0],
		look: 0.16,
		body: { at: [0.1, 0.5, 0], seated: true, feet: 0.34 },
		control: {
			make: () =>
				mergeGeometries([
					p(box(0.045, 0.007, 0.007, 0.022, 0, 0), DARK),
					p(box(0.006, 0.006, 0.07, 0, 0, 0), DARK),
					...[-1, 1].map((side) => p(box(0.007, 0.03, 0.007, 0, 0.012, side * 0.035), [0.25, 0.22, 0.2])),
				]),
			at: [0.168, 0.545, 0],
			base: [0, 0, 0],
			axis: "x",
			swing: 0.6,
			right: { at: [0, 0.016, 0.035], along: [0, 1, 0] },
			left: { at: [0, 0.016, -0.035], along: [0, 1, 0] },
		},
	},
} as const satisfies Record<Vessel | "speedboat" | "jetski" | "plane", Helm>;
/** The helm's look and how it sits, for the game's first-person view. */
export const helmOf = (kind: keyof typeof CONTROLS) => CONTROLS[kind] as Helm;

const SMALL = { dinghy, skiff, sub, speedboat, jetski, plane } as const;
const X_AXIS = new THREE.Vector3(1, 0, 0);
export const createBoat = (scene: TessellateScene, kind: "tug" | "mover" | "cargo" | keyof typeof SMALL) => {
	// A sub rides the swell on the surface and less and less of it as it goes down: under a few metres the water is still.
	const shader = kind === "sub" ? SUB_VERTEX : VERTEX;
	const mesh = scene.extra(kind === "tug" || kind === "mover" || kind === "cargo" ? geometryFor(kind) : SMALL[kind](), shader, FRAGMENT);
	const scale = scaleOf(kind);
	// A seaplane's propeller turns on its own about the nose.
	const prop = kind === "plane" ? scene.extra(propeller(), VERTEX, FRAGMENT) : null;
	if (prop) {
		mesh.remove(prop);
		mesh.add(prop);
		prop.position.set(0.77, 0.4, 0);
	}
	mesh.scale.setScalar(scale);
	// A dinghy's sail swings about the mast as it is trimmed to the wind, and the hull heels to it.
	const sail = kind === "dinghy" ? scene.extra(sailOf(), VERTEX, FRAGMENT) : null;
	mesh.rotation.order = "YXZ";
	if (sail) {
		mesh.remove(sail);
		mesh.add(sail);
		sail.position.set(0.18, 0.14, 0);
	}
	// The wheel, tiller, bars, stick or yoke, on the hull where it belongs and turned as the helm is put over.
	const helm = kind in CONTROLS ? (CONTROLS[kind as keyof typeof CONTROLS] as Helm) : null;
	const control = helm ? scene.extra(helm.control.make(), shader, FRAGMENT) : null;
	const stand = helm?.control.stand ? scene.extra(helm.control.stand(), shader, FRAGMENT) : null;
	// A dinghy's tiller extension: a stick a unit long along +x, stretched and turned each time from the tiller's end to the hand.
	const extension = helm?.reach ? scene.extra(mergeGeometries([p(box(1, 0.005, 0.005, 0.5, 0, 0), DARK), p(box(0.05, 0.008, 0.008, 0.96, 0, 0), CORAL)]), shader, FRAGMENT) : null;
	const reached = { tip: new THREE.Vector3(), hand: new THREE.Vector3(), along: new THREE.Vector3(), turn: new THREE.Quaternion(), length: new THREE.Vector3() };
	for (const piece of [control, stand, extension]) {
		if (!piece) continue;
		mesh.remove(piece);
		mesh.add(piece);
		piece.matrixAutoUpdate = false;
	}
	const pose = { turn: 0, side: 1 };
	const fitting = { local: new THREE.Matrix4(), turn: new THREE.Quaternion(), base: new THREE.Quaternion(), euler: new THREE.Euler(0, 0, 0, "YXZ"), axis: new THREE.Vector3(), at: new THREE.Vector3(), mirror: new THREE.Vector3() };
	const fit = () => {
		if (!helm || !control) return;
		mesh.updateMatrix();
		const c = helm.control;
		const { local, turn, base, euler, axis, at, mirror } = fitting;
		axis.set(c.axis === "x" ? 1 : 0, c.axis === "y" ? 1 : 0, c.axis === "z" ? 1 : 0);
		base.setFromEuler(euler.set(c.base[0], c.base[1], c.base[2], "YXZ")).multiply(turn.setFromAxisAngle(axis, pose.turn));
		const flip = helm.crosses ? pose.side : 1;
		control.matrix.compose(at.set(c.at[0], c.at[1], c.at[2] * flip), base, mirror.set(1, 1, flip));
		control.matrixWorldNeedsUpdate = true;
		local.multiplyMatrices(mesh.matrix, control.matrix);
		if (helm.reach && extension) {
			const { tip, hand, along, turn, length } = reached;
			tip.set(...helm.reach.tip).applyMatrix4(control.matrix);
			hand.set(helm.reach.hand[0], helm.reach.hand[1], pose.side * helm.reach.hand[2] + 0.25 * tip.z);
			along.subVectors(hand, tip);
			const long = along.length();
			along.normalize();
			extension.matrix.compose(tip, turn.setFromUnitVectors(X_AXIS, along), length.set(long, 1, 1));
			extension.matrixWorldNeedsUpdate = true;
		}
	};
	const out = { v: new THREE.Vector3(), d: new THREE.Vector3() };
	/** A point of the boat's own frame in the world, as its matrix has it (the swell the shader adds is not in it). */
	const onBoat = (x: number, y: number, z: number) => {
		mesh.updateMatrix();
		return new THREE.Vector3(x, y, z).applyMatrix4(mesh.matrix);
	};
	const gripOf = (grip: Grip | undefined) => {
		if (!grip || !control) return null;
		const at = out.v.set(grip.at[0], grip.at[1], grip.at[2]).applyMatrix4(fitting.local).clone();
		const along = out.d.set(grip.along[0], grip.along[1], grip.along[2]).transformDirection(fitting.local).clone();
		return { at, along };
	};
	/** Where a tiller's extension is held, near its top, and the way it runs up through the fist. */
	const onReach = () => {
		const { tip, hand, along } = reached;
		const at = tip.clone().lerp(hand, 0.85).applyMatrix4(mesh.matrix);
		return { at, along: along.clone().transformDirection(mesh.matrix) };
	};
	let heading = 0;
	const api = {
		/** Puts the boat at a point on the water, turning its bow the way it has just moved. */
		moveTo(x: number, z: number, dt = 0) {
			const [dx, dz] = [x - mesh.position.x, z - mesh.position.z];
			if (Math.hypot(dx, dz) > 1e-3 && dt > 0) {
				const want = Math.atan2(-dz, dx);
				const turn = Math.atan2(Math.sin(want - heading), Math.cos(want - heading));
				heading += turn * (1 - Math.exp(-6 * dt));
				mesh.rotation.y = heading;
			}
			mesh.position.set(x, 0, z);
			fit();
		},
		face(angle: number) {
			heading = angle;
			mesh.rotation.y = angle;
			fit();
		},
		/** Where a tow line makes fast: the post on the afterdeck. */
		stern() {
			return new THREE.Vector3(-0.62, 0.46, 0).multiplyScalar(scale).applyEuler(mesh.rotation).add(mesh.position);
		},
		/** Sets the sail: the boom's angle off the centreline (positive to port), and how far the hull heels (radians, positive to port). */
		trim(boom: number, heel: number) {
			if (sail) sail.rotation.y = boom;
			mesh.rotation.x = heel;
			fit();
		},
		/** Nose up (positive) or down, radians: a sub climbing or diving. */
		pitch(angle: number) {
			mesh.rotation.z = angle;
			fit();
		},
		/** Shows the hull or hides it: from inside a sub's dome the pilot sees the water, not the boat round them. The control and its panel, on the hull, still show. */
		show(on: boolean) {
			const hull = mesh.material as THREE.Material;
			hull.visible = on;
			// Nor does it shade the panel from the sun: its shadow is drawn with a twin of its material.
			if (hull.userData.depth) (hull.userData.depth as THREE.Material).visible = on;
			if (sail) sail.visible = on;
			if (prop) prop.visible = on;
		},
		/** Turns a seaplane's propeller on by `turns` (radians). */
		spin(turns: number) {
			if (prop) prop.rotation.x += turns;
		},
		/** How far below the surface the hull is, for a sub. */
		sink(depth: number) {
			mesh.position.y = -depth;
			fit();
		},
		/**
		 * Puts the helm over: `rudder` −1 (hard to port) to 1 (hard to starboard) turns the wheel, swings the tiller,
		 * turns the bars or leans the stick. `side` is the side a dinghy's helm sits out on (1 starboard, −1 port).
		 */
		steer(rudder: number, side = 1) {
			if (!helm) return;
			pose.turn = Math.max(-1, Math.min(1, rudder)) * helm.control.swing;
			pose.side = side < 0 ? -1 : 1;
			fit();
		},
		/**
		 * The helm in the world, as the boat's matrix has it: the eye, the body's place, and where each hand holds the
		 * control and which way it runs through the fist. A dinghy's helm is on the side `side` says (smoothly, between
		 * −1 and 1); its tiller is held in the hand nearer it. Null for a boat nobody steers by hand.
		 */
		helm(side = 1) {
			if (!helm) return null;
			fit();
			const flip = helm.crosses ? side : 1;
			const crossed = helm.crosses && pose.side < 0;
			const body = helm.body;
			return {
				eye: onBoat(helm.eye[0], helm.eye[1], helm.eye[2] * flip),
				look: helm.look,
				body: body ? { at: onBoat(body.at[0], body.at[1], body.at[2] * flip), seated: body.seated, feet: (body.feet - body.at[1]) * scale } : null,
				// Mirrored, the hand that holds it is the other one; a tiller's extension is held in the hand on the inboard side.
				right: helm.reach ? (crossed ? onReach() : null) : gripOf(crossed ? helm.control.left : helm.control.right),
				left: helm.reach ? (crossed ? null : onReach()) : gripOf(crossed ? helm.control.right : helm.control.left),
			};
		},
		/** The boat's turn and lean, for whoever rides in it: a quaternion in the world. */
		attitude(out = new THREE.Quaternion()) {
			return out.setFromEuler(mesh.rotation);
		},
		remove() {
			for (const piece of [mesh, sail, prop, control, stand, extension]) {
				if (!piece) continue;
				// Each went into the scene's list of extras on its own: each is taken out of it.
				scene.drop(piece);
				piece.geometry.dispose();
				(piece.material as THREE.Material).dispose();
			}
		},
	};
	return api;
};
