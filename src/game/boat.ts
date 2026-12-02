/** Boats: the tug, and the ones households leave in. Real hulls, lit like the lab's pontoons and riding its swell. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { prop, STERN_LADDER_AT } from "./props";
import { beam, blob, box, FRAGMENT, LAMP, painted, post, type Rgb, ring, shade, tinted, vertex, wheel } from "./shapes";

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
		p(box(0.008, 0.16, 0.008, -0.138, 0.46, -0.1), BRASS),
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
		// The centreboard, the rudder and its tiller.
		p(box(0.18, 0.2, 0.012, 0.05, -0.12, 0), DARK),
		p(box(0.08, 0.2, 0.012, -0.5, -0.02, 0), CORAL),
		p(box(0.26, 0.016, 0.016, -0.38, 0.17, 0), WOOD),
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
		p(box(0.16, 0.16, 0.2, 0.0, 0.15, 0), WHITE),
		p(box(0.1, 0.07, 0.2, 0.06, 0.25, 0), GLASS),
		p(box(0.18, 0.08, 0.3, -0.25, 0.1, 0), [0.25, 0.3, 0.38]),
		// The outboard: cowling, leg and propeller.
		p(box(0.12, 0.14, 0.12, -0.66, 0.2, 0), DARK),
		p(box(0.05, 0.2, 0.04, -0.66, 0.04, 0), DARK),
		p(blob(0.03, -0.66, -0.07, 0, [1.4, 1, 1], 6, 4), BRASS),
		p(ring(0.05, 0.016, 0.62, 0.15, 0.0, 8).rotateY(Math.PI / 2), DARK),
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
		...[-1, 1].flatMap((side) => [p(new THREE.CylinderGeometry(0.07, 0.08, 0.26, 8).rotateZ(Math.PI / 2).translate(-0.55, 0.06, side * 0.32), DARK), p(ring(0.075, 0.012, -0.69, 0.06, side * 0.32, 8).rotateY(Math.PI / 2), BRASS), p(box(0.12, 0.03, 0.12, -0.4, 0.06, side * 0.26), shade(SUNNY, 0.75))]),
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
		// The screen, raked, in its frame; the dash under it, and the wheel.
		p(new THREE.BoxGeometry(0.012, 0.13, 0.46).rotateZ(-0.5).translate(0.14, 0.245, 0), GLASS),
		p(new THREE.BoxGeometry(0.016, 0.012, 0.48).rotateZ(-0.5).translate(0.108, 0.303, 0), CHROME),
		...[-1, 1].map((side) => p(new THREE.BoxGeometry(0.016, 0.14, 0.012).rotateZ(-0.5).translate(0.14, 0.245, side * 0.235), CHROME)),
		p(box(0.07, 0.07, 0.44, 0.1, 0.165, 0), NAVY),
		p(new THREE.TorusGeometry(0.035, 0.007, 4, 10).rotateY(Math.PI / 2).rotateZ(-0.5).translate(0.045, 0.205, 0.11), DARK),
		// Two bucket seats, a bench aft, and the sun-pad over the well.
		...[-1, 1].flatMap((side) => [p(box(0.13, 0.05, 0.15, -0.09, 0.105, side * 0.11), RED), p(box(0.035, 0.15, 0.15, -0.165, 0.17, side * 0.11), RED), p(box(0.037, 0.03, 0.152, -0.165, 0.25, side * 0.11), CREAM)]),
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
		p(new THREE.BoxGeometry(0.008, 0.07, 0.13).rotateZ(-0.6).translate(0.115, 0.235, 0), GLASS),
		p(beam([0.08, 0.2, 0], [0.045, 0.27, 0], 0.024), DARK),
		p(box(0.022, 0.022, 0.28, 0.045, 0.275, 0), DARK),
		...[-1, 1].flatMap((side) => [p(box(0.026, 0.026, 0.06, 0.045, 0.275, side * 0.13), CORAL), p(beam([0.1, 0.2, side * 0.07], [0.14, 0.25, side * 0.13], 0.008), DARK), p(box(0.008, 0.03, 0.04, 0.14, 0.26, side * 0.135), CHROME)]),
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
 * A floatplane: a cream fuselage tapering to the tail with a coral cheat line and a row of cabin windows, a glazed
 * windscreen, a dark cowling with its exhausts, a high wing in coral with cream tips, lights and flaps, braced to the
 * fuselage by struts, a swept fin and tailplane, and two long floats with dark bottoms on N-struts with spreader bars.
 * The propeller is its own piece (see `propeller`) so it can turn. Its origin is the waterline between the floats.
 */
const plane = () =>
	mergeGeometries([
		// Fuselage: the cabin, the tail cone tapering aft and up, the cowling.
		p(blob(0.165, 0.12, 0.42, 0, [2.6, 1, 0.95], 12, 6), CREAM),
		p(new THREE.CylinderGeometry(0.05, 0.15, 0.62, 10).rotateZ(Math.PI / 2 - 0.09).translate(-0.48, 0.45, 0), CREAM),
		p(new THREE.CylinderGeometry(0.15, 0.13, 0.2, 10).rotateZ(Math.PI / 2).translate(0.58, 0.42, 0), NAVY),
		p(blob(0.05, 0.69, 0.42, 0, [0.9, 1, 1], 6, 4), CHROME),
		...[-1, 1].map((side) => p(post(0.012, 0.16, 0, 0, 0, 5).rotateZ(Math.PI / 2).translate(0.5, 0.31, side * 0.1), DARK)),
		// The cheat line, the windscreen and three cabin windows a side.
		...[-1, 1].flatMap((side) => [
			p(beam([-0.5, 0.42, side * 0.09], [0.46, 0.4, side * 0.158], 0.03, 0.008), CORAL),
			...[0.22, 0.06, -0.1].map((x, n) => p(box(0.12 - n * 0.015, 0.075, 0.008, x, 0.49, side * (0.152 - n * 0.008)), GLASS)),
			p(box(0.14, 0.15, 0.008, 0.2, 0.36, side * 0.158), shade(CREAM, 0.92)),
		]),
		p(new THREE.BoxGeometry(0.012, 0.11, 0.26).rotateZ(-0.6).translate(0.39, 0.51, 0), GLASS),
		// The wing: coral with cream tips, a light at each, flaps marked, and two struts a side down to the fuselage.
		p(box(0.36, 0.03, 2.1, 0.14, 0.63, 0), CORAL),
		p(box(0.1, 0.012, 2.0, -0.02, 0.622, 0), shade(CORAL, 0.85)),
		...[-1, 1].flatMap((side) => [
			p(box(0.37, 0.032, 0.2, 0.14, 0.63, side * 1.14), CREAM),
			p(blob(0.018, 0.14, 0.63, side * 1.25, [1, 1, 1], 5, 4), LAMP),
			p(beam([0.24, 0.33, side * 0.13], [0.2, 0.615, side * 0.66], 0.022, 0.012), CREAM),
			p(beam([0.0, 0.33, side * 0.13], [0.08, 0.615, side * 0.66], 0.022, 0.012), CREAM),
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

const SMALL = { dinghy, skiff, sub, speedboat, jetski, plane } as const;
export const createBoat = (scene: TessellateScene, kind: "tug" | "mover" | "cargo" | keyof typeof SMALL) => {
	// A sub rides the swell on the surface and less and less of it as it goes down: under a few metres the water is still.
	const mesh = scene.extra(kind === "tug" || kind === "mover" || kind === "cargo" ? geometryFor(kind) : SMALL[kind](), kind === "sub" ? SUB_VERTEX : VERTEX, FRAGMENT);
	// A seaplane's propeller turns on its own about the nose.
	const prop = kind === "plane" ? scene.extra(propeller(), VERTEX, FRAGMENT) : null;
	if (prop) {
		mesh.remove(prop);
		mesh.add(prop);
		prop.position.set(0.77, 0.42, 0);
	}
	mesh.scale.setScalar(SCALE);
	// A dinghy's sail swings about the mast as it is trimmed to the wind, and the hull heels to it.
	const sail = kind === "dinghy" ? scene.extra(sailOf(), VERTEX, FRAGMENT) : null;
	mesh.rotation.order = "YXZ";
	if (sail) {
		mesh.remove(sail);
		mesh.add(sail);
		sail.position.set(0.18, 0.14, 0);
	}
	let heading = 0;
	return {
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
		},
		face(angle: number) {
			heading = angle;
			mesh.rotation.y = angle;
		},
		/** Where a tow line makes fast: the post on the afterdeck. */
		stern() {
			return new THREE.Vector3(-0.62, 0.46, 0).multiplyScalar(SCALE).applyEuler(mesh.rotation).add(mesh.position);
		},
		/** Sets the sail: the boom's angle off the centreline (positive to port), and how far the hull heels (radians, positive to port). */
		trim(boom: number, heel: number) {
			if (sail) sail.rotation.y = boom;
			mesh.rotation.x = heel;
		},
		/** Nose up (positive) or down, radians: a sub climbing or diving. */
		pitch(angle: number) {
			mesh.rotation.z = angle;
		},
		/** Shows the hull or hides it: from inside a sub's dome the pilot sees the water, not the boat round them. */
		show(on: boolean) {
			mesh.visible = on;
		},
		/** Turns a seaplane's propeller on by `turns` (radians). */
		spin(turns: number) {
			if (prop) prop.rotation.x += turns;
		},
		/** How far below the surface the hull is, for a sub. */
		sink(depth: number) {
			mesh.position.y = -depth;
		},
		remove() {
			scene.drop(mesh);
			mesh.geometry.dispose();
			(mesh.material as THREE.Material).dispose();
			if (sail) {
				// The sail went into the scene's list of extras on its own: it is taken out of that too.
				scene.drop(sail);
				sail.geometry.dispose();
				(sail.material as THREE.Material).dispose();
			}
			if (prop) {
				scene.drop(prop);
				prop.geometry.dispose();
				(prop.material as THREE.Material).dispose();
			}
		},
	};
};
