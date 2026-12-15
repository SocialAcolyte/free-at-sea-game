/** Boats: the tug, and the ones households leave in. Real hulls, lit like the lab's pontoons and riding its swell. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { AIRSHIPS } from "./airships";
import { BERIEVS } from "./beriev";
import type { CraftModel, Grip, Helm, Spinner } from "./craft";
import { HOVERCRAFT } from "./hovercraft";
import { prop, STERN_LADDER_AT } from "./props";
import { beam, blob, box, cut, FRAGMENT, glassFragment, LAMP, mix, painted, post, raised, type Rgb, ring, shade, tinted, tube, turned, vertex, wheel, WINDOW, type Xyz } from "./shapes";

const VERTEX = vertex(1, 1);
/** How far over a sub's middle its dome stands, and the water kept over that however deep the trough it is under. */
export const SUB_TOP = 0.32;
/**
 * How much of the swell a sub `depth` under rides: all of it on the surface, less and less as it goes down, and under
 * a few metres none; but never so little that a trough of the sea as rough as `calm` makes it (sea and swell at most
 * `calm` × .82 down) could fall below its dome. The shader's twin is in `SUB_VERTEX`.
 */
export const subRide = (depth: number, calm: number) => Math.max(Math.min(1, Math.max(0, 1 - 2.5 * depth)), Math.min(1, Math.max(0, 1 - (depth - SUB_TOP) / Math.max(calm * 0.82, 0.01))));
const SUB_VERTEX = VERTEX.replace(
	"vec3 s = swell(mid.xz, 1.0);",
	`vec3 s = swell(mid.xz, 1.0) * max(clamp(1. + mid.y * 2.5, 0., 1.), clamp(1. - (-mid.y - ${SUB_TOP.toFixed(2)}) / max(uCalm * .82, .01), 0., 1.));`,
);
if (SUB_VERTEX === VERTEX) throw new Error("boat.ts: the swell line of the boats' shader has changed");
/**
 * The hull's shader for what flies: it rides `uRide` of the swell under it, all of it on the water and none a few
 * metres up, so an aircraft aloft is not rocked by the waves far below her (see `ride`).
 */
const FLYING_VERTEX = `uniform float uRide;\n${VERTEX.replace("vec3 s = swell(mid.xz, 1.0);", "vec3 s = swell(mid.xz, 1.0) * uRide;")}`;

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
/**
 * A band of hull given a hull's shape, in a frame from its keel at `keel` to its sheer at `sheer`: narrowed toward the
 * keel along a round bilge, so the bottom keeps `deadrise` of the beam and the sides come up full to the sheer, and its
 * forefoot cut back by `rake` so the stem leans forward as it rises. The bands of a hull stacked in one frame make one
 * hull, and its top is left as it was, so what stands on it still meets it.
 */
const shaped = (g: THREE.BufferGeometry, keel: number, sheer: number, length: number, deadrise = 0.55, rake = 0.06) => {
	const at = g.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
		const t = Math.min(1, Math.max(0, (y - keel) / (sheer - keel)));
		const bilge = deadrise + (1 - deadrise) * (1 - (1 - t) * (1 - t));
		const fore = Math.min(1, Math.max(0, x / (length / 2)));
		at.setXYZ(i, x - rake * (1 - t) * fore * fore, y, z * bilge);
	}
	g.computeVertexNormals();
	return g;
};
/** Topsides painted a shade deeper low down than up at the sheer, where the sun and salt have faded them. */
const faded = (g: THREE.BufferGeometry, tint: Rgb, low: number, high: number) => tinted(g, (_x, y) => mix(shade(tint, 0.86), tint, Math.min(1, Math.max(0, (y - low) / (high - low)))));
/** Against a pontoon two metres across. */
const SCALE = 0.7;
/**
 * How far the tug's deck and all on it were brought down (model units): she is a harbour tug of fifteen metres, about
 * a Damen Stan Tug 1606's length, and her deck had stood 2.6 m off the water with the house and bridge on it, twice a
 * real tug's freeboard. Now the deck is 1.3 m up, the bulwark waist high over it.
 */
const TUG_LOWER = 0.16;
/** The tug's deck, in its model's units. */
export const TUG_DECK = 0.31 - TUG_LOWER;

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
/**
 * Clear glass's own paint, for a pane that is looked through (a screen, a sub's sphere): drawn by itself after the rest,
 * pale, so what it mirrors and what is seen through it give it its colour (see `createBoat`).
 */
const CLEAR: Rgb = [0.82, 0.9, 0.95];

const geometryFor = (kind: "tug" | "mover" | "cargo") => {
	const hull = HULLS[kind];
	const tyre = (x: number, z: number) => p(ring(0.06, 0.026, x, 0.075, z, 8), DARK);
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
		// The hull: dark below the waterline, a white boot stripe at it, the paint, and a rubbing strake under the deck's edge.
		p(shaped(slab(plan(1.7, 0.68), -0.12, 0.13), -0.12, 0.135, 1.75, 0.5, 0.12), DARK),
		p(shaped(slab(plan(1.75, 0.725), 0.0, 0.03), -0.12, 0.135, 1.75, 0.5, 0.12), WHITE),
		faded(shaped(slab(plan(1.74, 0.72), 0.025, 0.1), -0.12, 0.135, 1.75, 0.5, 0.12), hull, 0.03, 0.12),
		p(slab(plan(1.8, 0.76), 0.1, 0.035), DARK),
		// Tyre fenders hung along the sides, and one on the stem.
		...[-0.5, 0.0].flatMap((x) => [-0.38, 0.38].map((z) => tyre(x, z))),
		p(ring(0.06, 0.026, 0, 0.075, 0, 8).rotateY(Math.PI / 2).translate(0.88, 0, 0), DARK),
	];
	// Everything on deck, written as it stood before the freeboard came down, and lowered onto the deck together.
	const top = [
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
		top.push(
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
		);
	} else if (kind === "cargo") {
		// A lane boat: containers stacked aft of the wheelhouse and a pair on the foredeck.
		const BOXES: Rgb[] = [
			[0.82, 0.42, 0.14],
			[0.2, 0.5, 0.42],
			[0.75, 0.2, 0.18],
			[0.9, 0.86, 0.74],
		];
		top.push(
			...[-0.72, -0.5, -0.28].flatMap((x, n) => [-0.13, 0.13].map((z, k) => p(box(0.2, 0.17, 0.24, x, 0.385, z), BOXES[(n + k) % BOXES.length] as Rgb))),
			...[-0.61, -0.39].map((x, n) => p(box(0.2, 0.17, 0.24, x, 0.56, n ? 0.13 : -0.13), BOXES[(n + 2) % BOXES.length] as Rgb)),
			p(box(0.2, 0.15, 0.3, 0.56, 0.375, 0), BOXES[1] as Rgb),
			p(box(0.008, 0.16, 0.008, -0.138, 0.46, -0.1), BRASS),
		);
	} else {
		// A household's things, lashed down aft: boxes, a rolled mattress, a chair, the pot plant.
		top.push(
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
	// A boarding ladder over the tug's stern, for whoever is in the water (it hangs from the lowered bulwark).
	if (kind === "tug") parts.push(prop("sternLadder").clone().rotateY(Math.PI).scale(1 / SCALE, 1 / SCALE, 1 / SCALE).translate(STERN_LADDER_AT.x / SCALE, STERN_LADDER_AT.y / SCALE, STERN_LADDER_AT.z / SCALE));
	return mergeGeometries([...parts, mergeGeometries(top).translate(0, -TUG_LOWER, 0)]);
};

/** The colonist's other boats, each bow to +x, at the same scale as the tug. */
export type Vessel = "tug" | "dinghy" | "skiff" | "sub";
const MINT: Rgb = [0.3, 0.7, 0.62];
const CREAM: Rgb = [0.97, 0.93, 0.84];
const CORAL: Rgb = [0.95, 0.48, 0.42];
const SUNNY: Rgb = [0.98, 0.8, 0.28];
/**
 * A sailing dinghy of about four and a half metres (a Wayfarer is 4.8 m by 1.9 m): a round little clinker hull in mint
 * with a cream gunwale, a thwart, the centreboard, the rudder with its tiller, and the mast. Drawn at `scaleOf`'s
 * 0.38, and sat 0.05 down in the water so her freeboard is a dinghy's, not a launch's. The sail and boom are their own
 * piece (see `sailOf`) so they can swing.
 */
const DINGHY_SINK = 0.05;
/** Where the sail piece's origin, the mast's foot, is on the hull. */
const MAST_FOOT: Xyz = [0.18, 0.14 - DINGHY_SINK, 0];
const dinghy = () =>
	mergeGeometries([
		p(slab(plan(0.95, 0.39), -0.08, 0.1), DARK),
		...[0, 1, 2].map((n) => p(slab(plan(0.98 - n * 0.015, 0.405 - n * 0.01), 0.02 + n * 0.05, 0.05), n % 2 ? shade(MINT, 0.9) : MINT)),
		p(sheered(slab(ring_(plan(1.0, 0.42), plan(0.92, 0.35)), 0.17, 0.035)), CREAM),
		p(slab(plan(0.86, 0.32), 0.05, 0.02), WOOD),
		p(box(0.06, 0.02, 0.34, 0.05, 0.13, 0), WOOD),
		p(box(0.06, 0.02, 0.3, -0.42, 0.12, 0), WOOD),
		// The centreboard's case on the sole, the board under the hull, and the rudder hung on the transom with its stock
		// standing up for the tiller (see `CONTROLS`).
		p(box(0.2, 0.05, 0.03, 0.05, 0.095, 0), WOOD),
		p(box(0.18, 0.2, 0.012, 0.05, -0.12, 0), DARK),
		p(box(0.08, 0.2, 0.012, -0.52, -0.02, 0), CORAL),
		p(box(0.03, 0.05, 0.024, -0.5, 0.15, 0), shade(CORAL, 0.8)),
		// The mast, a little brass at its foot, and the shrouds down to the gunwale either side.
		p(post(0.014, 1.2, 0.18, 0.69, 0, 6), CREAM),
		p(post(0.024, 0.03, 0.18, 0.14, 0, 6), BRASS),
		...[-1, 1].map((side) => p(beam([0.18, 1.0, 0], [0.12, 0.205, side * 0.19], 0.004), [0.75, 0.76, 0.78])),
		// A fender, a bucket and a coil of line: a boat someone loves.
		p(ring(0.04, 0.014, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(-0.12, 0.08, 0.08), ROPE),
		p(post(0.035, 0.05, -0.15, 0.085, -0.08, 7), CORAL),
	]).translate(0, -DINGHY_SINK, 0);
/** The dinghy's sail and boom, about the mast (its origin is the mast's foot): a boom at head height over whoever sits in her, a fat triangle of sail with a stripe, and a pennant at the masthead. */
export const sailOf = () =>
	mergeGeometries([
		p(box(0.48, 0.022, 0.022, -0.24, 0.3, 0), WOOD),
		...sailBands(),
		p(box(0.14, 0.04, 0.004, -0.07, 1.19, 0), CORAL),
	]);
/** The sail as bands up the luff, so its stripes are crisp: cream, with a coral band and a mint one near the head. Both faces. */
const sailBands = () => {
	const cuts = [0.31, 0.55, 0.63, 0.8, 0.87, 1.2];
	const tints: Rgb[] = [CREAM, CORAL, CREAM, MINT, CREAM];
	const width = (y: number) => (0.47 * (1.2 - y)) / 0.89;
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
/**
 * The colonist's first boat: an open skiff of five metres by two, drawn at `scaleOf`'s 0.32, that runs on the sun. A
 * low grey-blue hull with an orange stripe; a centre console the skipper stands at under a hardtop on four legs, its
 * roof two square metres of solar panel (0.45 kW at noon: see fuel.ts); the battery in its case aft where a cooler
 * would be, a seat for whoever is not steering, with the panel's lead coming down a leg to it and the motor's going
 * aft; a slim electric outboard on the transom, a pod and a propeller on a shaft with no cowling to speak of; and a
 * pair of oars along the gunwales for the night the battery is flat. Her sole is just over the water and her gunwale
 * half a metre above it, so she is a boat stood in, not on.
 */
const SKIFF_BLUE: Rgb = [0.32, 0.42, 0.52];
const SKIFF_ORANGE: Rgb = [0.95, 0.52, 0.16];
const SKIFF_GREY: Rgb = [0.75, 0.77, 0.78];
/** The hardtop: where its roof is, in the model's units. 2.1 m of headroom over the sole, 2.3 m long and 1.6 m across. */
export const SKIFF_TOP = { x0: -0.45, x1: 0.15, half: 0.21, y: 0.02 + 2.1 * (1 / (12 * 0.32)), thick: 0.014 } as const;
/** A solar cell's blue, and the silver the cells are strung on. */
const CELL: Rgb = [0.07, 0.12, 0.3];
const BUSBAR: Rgb = [0.62, 0.66, 0.72];
const CASE: Rgb = [0.2, 0.22, 0.26];
const VOLT: Rgb = [0.2, 0.74, 0.5];
/** A rectangle seen from above with its corners taken off, as [x, z] corners: a roof, a lid, a case. */
const eased = (x0: number, x1: number, half: number, by: number): [number, number][] => [
	[x0 + by, -half],
	[x1 - by, -half],
	[x1, -half + by],
	[x1, half - by],
	[x1 - by, half],
	[x0 + by, half],
	[x0, half - by],
	[x0, -half + by],
];
/** One panel a metre square, lying on the roof at `x`: an aluminium frame, and sixteen cells on their silver. */
const solarPanel = (x: number, y: number) => {
	const side = 0.26;
	const cell = (side - 0.02) / 4;
	return [
		p(raised(eased(x - side / 2, x + side / 2, side / 2, 0.008), y, 0.006), BUSBAR),
		...Array.from({ length: 16 }, (_, n) => {
			const [i, j] = [n % 4, n >> 2];
			return p(box(cell - 0.005, 0.003, cell - 0.005, x - side / 2 + 0.01 + (i + 0.5) * cell, y + 0.0065, -side / 2 + 0.01 + (j + 0.5) * cell), (i + j) % 2 ? CELL : shade(CELL, 1.18));
		}),
	];
};
const skiffTop = () => {
	const { x0, x1, half, y, thick } = SKIFF_TOP;
	const legs: [number, number][] = [
		[0.13, 0.1],
		[-0.4, -0.42],
	];
	return [
		// The roof, white over and grey under, a lip round its edge, on four raked legs with a rail between each pair.
		p(raised(eased(x0, x1, half, 0.04), y, thick), WHITE),
		p(raised(eased(x0 + 0.012, x1 - 0.012, half - 0.012, 0.035), y - 0.004, 0.004), SKIFF_GREY),
		...legs.flatMap(([foot, head]) => [-1, 1].map((side) => p(tube([foot, 0.02, side * 0.165], [head, y, side * 0.185], 0.0075, 0.0065, 6), CHROME))),
		...[-1, 1].map((side) => p(tube([0.1, y - 0.012, side * 0.185], [-0.42, y - 0.012, side * 0.185], 0.006, 0.006, 6), CHROME)),
		...legs.map(([foot, head]) => p(tube([(foot + head) / 2, 0.3, -0.175], [(foot + head) / 2, 0.3, 0.175], 0.005, 0.005, 6), CHROME)),
		// Two panels a metre square, and the lead from them: along the roof's edge, down the port leg aft, to the battery.
		...solarPanel(-0.3, y + thick),
		...solarPanel(0, y + thick),
		p(tube([-0.3, y + thick + 0.003, -0.13], [-0.42, y + thick + 0.003, -0.185], 0.004, 0.004, 5), DARK),
		p(tube([-0.42, y, -0.19], [-0.405, 0.12, -0.172], 0.004, 0.004, 5), DARK),
		p(tube([-0.405, 0.12, -0.172], [-0.5, 0.115, -0.09], 0.004, 0.004, 5), DARK),
		// A running light on the roof's forward edge.
		p(blob(0.012, x1 - 0.02, y + thick + 0.008, 0, [1, 0.8, 1], 6, 4), LAMP),
	];
};
/** The battery in its case, where a cooler would be: ribbed sides, a lid with a handle at each end, two terminals under caps, three lamps for its charge. */
const skiffBattery = () => {
	const [x, half, deep, top] = [-0.52, 0.1, 0.065, 0.13];
	return [
		p(raised(eased(x - deep, x + deep, half, 0.012), 0.02, top - 0.02), CASE),
		...[-0.6, -0.2, 0.2, 0.6].flatMap((k) => [-1, 1].map((side) => p(box(0.008, top - 0.045, 0.004, x + k * deep, 0.02 + (top - 0.02) / 2, side * (half + 0.001)), shade(CASE, 1.35)))),
		p(raised(eased(x - deep - 0.004, x + deep + 0.004, half + 0.004, 0.014), top, 0.012), SKIFF_GREY),
		...[-1, 1].map((side) => p(tube([x - 0.025, top + 0.02, side * (half - 0.02)], [x + 0.025, top + 0.02, side * (half - 0.02)], 0.004, 0.004, 5), DARK)),
		...[-1, 1].flatMap((side) => [-1, 1].map((end) => p(tube([x + end * 0.025, top + 0.01, side * (half - 0.02)], [x + end * 0.025, top + 0.02, side * (half - 0.02)], 0.004, 0.004, 5), DARK))),
		// Terminals under their caps, red and black, and the charge lamps on the forward face.
		p(blob(0.011, x - 0.035, top + 0.014, 0.03, [1, 0.8, 1], 6, 4), [0.8, 0.2, 0.16]),
		p(blob(0.011, x - 0.035, top + 0.014, -0.03, [1, 0.8, 1], 6, 4), DARK),
		...[-0.03, 0, 0.03].map((z) => p(blob(0.006, x + deep + 0.002, top - 0.025, z, [0.5, 1, 1], 6, 4), VOLT)),
		p(cut([[-0.012, 0.03], [0.004, 0.03], [-0.002, 0.016], [0.012, 0.016], [-0.006, -0.012], [0, 0.006], [-0.012, 0.006]], 0.002).rotateY(Math.PI / 2).translate(x + deep + 0.002, top - 0.07, 0), SUNNY),
		// The motor's lead, aft along the sole and up the transom.
		p(tube([x - 0.035, top + 0.014, 0.03], [-0.63, 0.06, 0.03], 0.005, 0.005, 5), [0.8, 0.2, 0.16]),
		p(tube([-0.63, 0.06, 0.03], [-0.655, 0.17, 0.012], 0.005, 0.005, 5), [0.8, 0.2, 0.16]),
	];
};
/** The electric outboard: a clamp on the transom, a slim head with a green band and a tiller, a bright shaft, and under the water the motor itself in its pod, a fin under it and a three-bladed propeller. */
const skiffMotor = () => {
	const x = -0.67;
	return [
		p(box(0.03, 0.06, 0.07, -0.648, 0.15, 0), DARK),
		p(tube([-0.655, 0.165, -0.03], [-0.655, 0.165, 0.03], 0.006, 0.006, 5), CHROME),
		p(blob(0.04, x, 0.225, 0, [1.35, 0.7, 0.85], 8, 6), WHITE),
		p(blob(0.041, x, 0.222, 0, [1.36, 0.22, 0.86], 8, 4), VOLT),
		p(tube([x + 0.03, 0.235, 0], [x + 0.13, 0.25, 0], 0.006, 0.005, 6), DARK),
		p(blob(0.009, x + 0.135, 0.251, 0, [1.8, 1, 1], 6, 4), SKIFF_ORANGE),
		p(tube([x, 0.2, 0], [x, -0.07, 0], 0.011, 0.01, 7), CHROME),
		p(turned([[-0.075, 0.002], [-0.06, 0.02], [-0.02, 0.027], [0.03, 0.024], [0.06, 0.012], [0.07, 0.002]], 1, 1, 8).translate(x, -0.085, 0), DARK),
		p(cut([[-0.03, -0.022], [0.03, -0.022], [0.012, -0.075], [-0.012, -0.075]], 0.006).translate(x, -0.085, 0), DARK),
		...[0, 2.094, 4.189].map((turn) => p(blob(0.022, 0, 0.022, 0, [0.22, 1, 0.55], 6, 4).rotateY(0.5).rotateX(turn).translate(x - 0.074, -0.085, 0), BRASS)),
	];
};
/** An oar along the gunwale inside, its blade forward, in a rowlock: one each side. */
const skiffOar = (side: number) => [
	p(tube([-0.36, 0.125, side * 0.2], [0.3, 0.135, side * 0.185], 0.0055, 0.005, 6), WOOD),
	p(blob(0.02, 0.36, 0.136, side * 0.182, [3.2, 0.28, 1], 6, 4), shade(WOOD, 1.1)),
	p(blob(0.007, -0.37, 0.125, side * 0.2, [1.8, 1, 1], 6, 4), DARK),
	p(ring(0.011, 0.004, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(-0.06, 0.163, side * 0.247), CHROME),
	p(post(0.004, 0.02, -0.06, 0.153, side * 0.247, 5), CHROME),
];
const skiff = () =>
	mergeGeometries(
		[
			// The hull: a V bottom coming up round the bilge to full sides, the forefoot cut away under a raked stem; dark
			// below the water, the topsides faded paler toward the sheer, a spray rail along the chine, and the stripe.
			p(shaped(slab(plan(1.25, 0.5), -0.07, 0.09), -0.07, 0.125, 1.29, 0.42, 0.1), DARK),
			faded(shaped(slab(plan(1.28, 0.52), 0.02, 0.11), -0.07, 0.125, 1.29, 0.42, 0.1), SKIFF_BLUE, 0.03, 0.12),
			p(shaped(slab(plan(1.29, 0.535), 0.032, 0.008), -0.07, 0.125, 1.29, 0.42, 0.1), shade(SKIFF_BLUE, 0.7)),
			p(slab(plan(1.29, 0.53), 0.1, 0.025), SKIFF_ORANGE),
			p(sheered(slab(ring_(plan(1.3, 0.54), plan(1.2, 0.45)), 0.125, 0.03)), WHITE),
			p(slab(plan(1.18, 0.44), 0.0, 0.02), SKIFF_GREY),
			// The console, waist high to whoever stands at it (see `SKIFF_CONSOLE`), with a grab rail round its top; the
			// hardtop over it and its panels; the battery aft and the motor it drives.
			...skiffConsole(),
			...skiffTop(),
			...skiffBattery(),
			...skiffMotor(),
			...[-1, 1].flatMap(skiffOar),
			// A bow seat over the locker, and a cleat on the foredeck.
			p(box(0.12, 0.06, 0.3, 0.42, 0.05, 0), SKIFF_GREY),
			p(box(0.05, 0.012, 0.014, 0.53, 0.13, 0), CHROME),
			// A fender on the stem.
			p(ring(0.05, 0.016, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(0.64, 0.15, 0), DARK),
		].map((g) => (g.index ? g.toNonIndexed() : g)),
	);
/**
 * The skiff's console, made at a person's size (it is drawn at 0.32, so a metre is 0.26 of the model): 0.75 m fore and
 * aft, 0.6 m across, its dash 1.2 m off the sole and raked toward the skipper, the wheel on it (see `CONTROLS`), two
 * dials, and a low screen in a chrome frame that is looked over, not through.
 */
const M_SKIFF = 1 / (12 * 0.32);
const SKIFF_CONSOLE = { x: 0.04, front: 0.04 + 0.38 * M_SKIFF, back: 0.04 - 0.38 * M_SKIFF, dash: 0.02 + 1.18 * M_SKIFF, half: 0.3 * M_SKIFF } as const;
const skiffConsole = () => {
	const { x, back, dash, half } = SKIFF_CONSOLE;
	const deep = 0.75 * M_SKIFF;
	return [
		p(box(deep, dash - 0.02 - 0.02, half * 2, x, (dash + 0.02 - 0.02) / 2), WHITE),
		p(box(deep + 0.01, 0.02, half * 2 + 0.01, x, 0.03), [0.25, 0.3, 0.38]),
		// The dash, raked back toward the skipper, on a white cowl that closes the wedge under it down to the console's top,
		// with two dials set flush in it; the screen over it; the rail round the top.
		p(new THREE.BoxGeometry(0.1, 0.06, half * 2).translate(0, -0.036, 0).rotateZ(0.5).translate(back + 0.035, dash + 0.005, 0), shade(WHITE, 0.97)),
		p(new THREE.BoxGeometry(0.1, 0.012, half * 2 - 0.01).rotateZ(0.5).translate(back + 0.035, dash + 0.005, 0), [0.25, 0.3, 0.38]),
		...[-0.05, 0.05].flatMap((z) => [
			p(ring(0.009, 0.002, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(0.01, 0.0065, z).rotateZ(0.5).translate(back + 0.035, dash + 0.005, 0), CHROME),
			p(blob(0.0085, 0.01, 0.0062, z, [1, 0.12, 1], 10, 3).rotateZ(0.5).translate(back + 0.035, dash + 0.005, 0), CREAM),
		]),
		// The screen's frame: a post at each end and the rail along its top. The pane in it is clear (see `skiffScreen`).
		p(new THREE.BoxGeometry(0.02, 0.01, half * 2).rotateZ(0.25).translate(x + 0.064, dash + 0.054, 0), CHROME),
		...[-1, 1].map((side) => p(new THREE.BoxGeometry(0.008, 0.05, 0.008).rotateZ(0.25).translate(x + 0.071, dash + 0.027, side * (half - 0.004)), CHROME)),
		...[-1, 1].map((side) => p(beam([back + 0.01, dash - 0.05, side * (half + 0.015)], [x + 0.08, dash - 0.05, side * (half + 0.015)], 0.008), CHROME)),
	];
};
/**
 * The pane in the skiff's screen: clear, drawn thinly after the rest as the sub's sphere is, so the sea is seen through
 * it from the helm and the sky glances off it, and casting no shadow. Opaque in the hull it would be a dark slab.
 */
const skiffScreen = () => {
	const { x, dash, half } = SKIFF_CONSOLE;
	return painted(new THREE.BoxGeometry(0.003, 0.044, half * 2 - 0.016).rotateZ(0.25).translate(x + 0.07, dash + 0.029, 0), CLEAR);
};
/**
 * A two-seat mini-sub of six metres, in the way of a U-Boat Worx or a Triton: a round yellow hull with a
 * clear acrylic sphere two metres across on its nose (its own piece: see `subDome`), the pilot and a passenger side by
 * side in it on bucket seats over a floor plate, the panel low before them and the stick on the pilot's armrest;
 * thrusters either side and one aft between the fins, skids under the belly, a claw folded under the sphere, lamps
 * either side of it, and a short sail on top with a mast and its lamp. Drawn at `scaleOf`'s 0.35.
 */
/** Surfaced, she floats with the sphere out of the water and her floor plate over it, so the sea is not in the sphere. */
const SUB_DOME = { x: 0.3, y: 0.2, r: 0.23 } as const;
/** Where the hull ends and the sphere is seated: the plane where the sphere is as wide as the collar. */
const SUB_COLLAR = { x: 0.186, r: 0.2 } as const;
/** The floor plate in the sphere, and the seats' cushions over it (a seat is 0.45 m up off the floor). */
const SUB_FLOOR = 0.03;
const SUB_SEAT = { x: 0.24, y: 0.137, z: 0.065 } as const;
const sub = () => {
	const { x: dx, y: dy, r } = SUB_DOME;
	const { x: cx, r: cr } = SUB_COLLAR;
	const hullR = 0.25;
	const [aft, long] = [-0.42, cx + 0.42];
	const seat = [0.2, 0.22, 0.26] as Rgb;
	return mergeGeometries([
		// The pressure hull: a drum ending at the sphere's collar, and a long round tail; a darker band along its belly.
		p(new THREE.CylinderGeometry(hullR, hullR, long, 14).rotateZ(Math.PI / 2).translate(aft + long / 2, dy, 0), SUNNY),
		p(blob(hullR, aft, dy, 0, [1.45, 1, 1], 14, 8), SUNNY),
		p(new THREE.CylinderGeometry(hullR + 0.004, hullR + 0.004, long, 14, 1, true, Math.PI * 0.75, Math.PI * 0.5).rotateZ(Math.PI / 2).translate(aft + long / 2, dy, 0), shade(SUNNY, 0.8)),
		// The collar the sphere is seated in, and the grey bulkhead behind the seats.
		p(ring(cr, 0.022, 0, 0, 0, 16).rotateY(Math.PI / 2).translate(cx, dy, 0), shade(SUNNY, 0.75)),
		p(new THREE.CylinderGeometry(cr - 0.01, cr - 0.01, 0.006, 16).rotateZ(Math.PI / 2).translate(cx + 0.004, dy, 0), [0.3, 0.32, 0.35]),
		// Inside the sphere: the floor plate, two bucket seats side by side on their posts, an armrest outboard of each
		// with the stick on the pilot's (see `CONTROLS`), and the panel low before them with a screen and two dials.
		p(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 14).translate(dx, SUB_FLOOR - 0.006, 0), [0.3, 0.32, 0.35]),
		...[-1, 1].flatMap((side) => [
			p(box(0.1, 0.025, 0.1, SUB_SEAT.x, SUB_SEAT.y - 0.0125, side * SUB_SEAT.z), seat),
			p(box(0.025, 0.13, 0.1, cx + 0.015, SUB_SEAT.y + 0.06, side * SUB_SEAT.z), seat),
			p(box(0.02, SUB_SEAT.y - SUB_FLOOR - 0.025, 0.02, SUB_SEAT.x, (SUB_SEAT.y - 0.025 + SUB_FLOOR) / 2, side * SUB_SEAT.z), DARK),
			p(box(0.1, 0.018, 0.024, SUB_SEAT.x + 0.01, SUB_SEAT.y + 0.03, side * 0.125), seat),
			p(box(0.018, 0.08, 0.018, SUB_SEAT.x - 0.02, SUB_SEAT.y - 0.015, side * 0.125), DARK),
		]),
		p(new THREE.BoxGeometry(0.03, 0.09, 0.18).rotateZ(-0.6).translate(0.45, 0.13, 0), [0.16, 0.17, 0.19]),
		p(new THREE.BoxGeometry(0.032, 0.012, 0.184).rotateZ(-0.6).translate(0.476, 0.167, 0), SUNNY),
		p(box(0.02, 0.07, 0.04, 0.45, 0.07, 0), DARK),
		p(new THREE.BoxGeometry(0.004, 0.04, 0.08).rotateZ(-0.6).translate(0.4427, 0.1495, 0), [0.12, 0.3, 0.36]),
		...[-0.065, 0.065].map((z, n) => p(ring(0.011, 0.003, 0, 0, 0, 8).rotateY(Math.PI / 2).rotateZ(-0.6).translate(0.421, 0.1196, z), n ? SUNNY : CHROME)),
		...[-0.065, 0.065].map((z) => p(blob(0.009, 0, 0, 0, [0.3, 1, 1], 8, 4).rotateZ(-0.6).translate(0.4205, 0.12, z), CREAM)),
		// The sail on top, rounded, with the mast and its lamp.
		p(blob(0.08, -0.22, dy + hullR + 0.02, 0, [1.6, 0.9, 0.55], 10, 5), SUNNY),
		p(box(0.16, 0.012, 0.092, -0.22, dy + hullR + 0.088, 0), shade(SUNNY, 0.75)),
		p(post(0.008, 0.18, -0.24, dy + hullR + 0.18, 0, 5), DARK),
		p(blob(0.022, -0.24, dy + hullR + 0.28, 0, [1, 1, 1], 5, 4), LAMP),
		// Thrusters either side on their pylons, each with a brass ring round its duct.
		...[-1, 1].flatMap((side) => [
			p(new THREE.CylinderGeometry(0.055, 0.065, 0.2, 8).rotateZ(Math.PI / 2).translate(-0.4, dy - 0.04, side * (hullR + 0.09)), DARK),
			p(ring(0.06, 0.01, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(-0.51, dy - 0.04, side * (hullR + 0.09)), BRASS),
			p(box(0.1, 0.025, 0.08, -0.4, dy - 0.04, side * (hullR + 0.02)), shade(SUNNY, 0.75)),
		]),
		// The tail: the fins in a cross, and the stern thruster between them.
		p(box(0.16, 0.025, 0.34, -0.72, dy, 0), shade(SUNNY, 0.75)),
		p(box(0.16, 0.3, 0.025, -0.72, dy, 0), shade(SUNNY, 0.75)),
		p(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 8).rotateZ(Math.PI / 2).translate(-0.8, dy, 0), DARK),
		p(blob(0.018, -0.845, dy, 0, [1.4, 1, 1], 6, 4), BRASS),
		// Skids under the belly on their legs, running forward under the sphere.
		...[-1, 1].flatMap((side) => [
			p(box(0.9, 0.025, 0.03, -0.1, dy - hullR - 0.07, side * 0.15), DARK),
			p(new THREE.BoxGeometry(0.05, 0.025, 0.03).rotateZ(0.5).translate(0.36, dy - hullR - 0.06, side * 0.15), DARK),
			...[-0.45, -0.1, 0.12].map((x) => p(box(0.02, 0.08, 0.02, x, dy - hullR - 0.03, side * 0.15), DARK)),
		]),
		// The claw, folded under the sphere, and a lamp either side of the collar.
		p(beam([0.2, dy - r - 0.02, 0], [0.42, dy - r - 0.06, 0], 0.018), DARK),
		...[-1, 1].map((side) => p(beam([0.42, dy - r - 0.06, 0], [0.5, dy - r - 0.03, side * 0.04], 0.012), DARK)),
		...[-1, 1].flatMap((side) => [p(blob(0.03, cx + 0.03, dy + 0.06, side * (cr + 0.03), [1.2, 1, 1], 6, 4), LAMP), p(box(0.04, 0.02, 0.03, cx + 0.005, dy + 0.06, side * (cr + 0.01)), DARK)]),
	]);
};
/** The sub's sphere: clear acrylic, a hair thicker than a pane, so the pilot is seen in it and sees out of it. */
const subDome = () => painted(new THREE.SphereGeometry(SUB_DOME.r, 22, 14).translate(SUB_DOME.x, SUB_DOME.y, 0), CLEAR);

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
		// The dash; the screen's frame on it, raked back toward the driver and low enough to look over (the pane in it is
		// clear: see `speedboatScreen`); a dial before the wheel (which turns on its own: see `CONTROLS`).
		p(box(0.07, 0.05, 0.44, 0.1, 0.155, 0), NAVY),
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
/** The runabout's screen, the pane in its chrome frame: clear, so the bow is seen through it from the wheel. */
const speedboatScreen = () => painted(new THREE.BoxGeometry(0.003, 0.046, 0.456).rotateZ(0.5).translate(0.123, 0.202, 0), CLEAR);
/** The seaplane's little windscreen before the cockpit: clear, so the pilot sees the cowling and the sea through it. */
const planeScreen = () => painted(new THREE.BoxGeometry(0.003, 0.038, 0.128).rotateZ(0.6).translate(0.215, 0.548, 0), CLEAR);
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

/**
 * How big each boat is drawn, against a pontoon two metres across and a person 0.14 tall (1.68 m; a unit is 12 m). The
 * tug and the town's boats are 15 m long at 0.7. The rest are drawn to their own true sizes: the sailing dinghy 4.6 m
 * (a Wayfarer's 4.8 m), the outboard skiff 5 m by 2, the two-seat mini-sub 6 m with a sphere 2 m across (a U-Boat
 * Worx's or a Triton's), and the jet ski and runabout small enough that a jet ski's bars are a rider's arm span across
 * and its saddle a leg's length off the footwells, and a runabout's seats take one person each and come up to their
 * shoulders.
 */
const SCALES: Record<string, number> = { jetski: 0.36, speedboat: 0.42, dinghy: 0.38, skiff: 0.32, sub: 0.35 };
export const scaleOf = (kind: string) => SCALES[kind] ?? (kind in CRAFTS ? CRAFTS[kind as CraftId].scale : SCALE);

/** The airships, the hovercraft and the Berievs: each drawn in its own file (see craft.ts). */
const CRAFTS = { ...BERIEVS, ...AIRSHIPS, ...HOVERCRAFT } satisfies Record<string, CraftModel>;
export type CraftId = keyof typeof CRAFTS;
/** Where a craft's slung or carried load is, in its model's frame: a crate under an airship, on a ferry's deck. */
export const slingOf = (kind: string) => (kind in CRAFTS ? CRAFTS[kind as CraftId].sling : null);

const CONTROLS = {
	// The ship's wheel on the flying bridge's pedestal, held at ten to two.
	tug: {
		eye: [0.2, 0.916 - TUG_LOWER, 0],
		look: 0.2,
		body: { at: [0.2, 0.73 - TUG_LOWER, 0], seated: false, feet: 0.73 - TUG_LOWER },
		control: {
			make: () => helmWheel().scale(0.032, 0.032, 0.032),
			at: [0.282, 0.86 - TUG_LOWER, 0],
			base: [-0.2, -Math.PI / 2, 0],
			axis: "z",
			swing: -1.1,
			right: { at: [0.0277, 0.016, 0], along: [-0.5, 0.866, 0] },
			left: { at: [-0.0277, 0.016, 0], along: [0.5, 0.866, 0] },
		},
	},
	// The tiller on the rudder's stock, and its extension up to the hand of whoever sits out on the side deck.
	dinghy: {
		eye: [-0.28, 0.325, 0.13],
		look: 0.2,
		body: { at: [-0.28, 0.205 - DINGHY_SINK, 0.165], seated: true, feet: 0.07 - DINGHY_SINK },
		crosses: true,
		reach: { tip: [0.245, 0.006, 0], hand: [-0.21, 0.26, 0.11] },
		control: {
			make: () => mergeGeometries([p(box(0.26, 0.014, 0.016, 0.12, 0, 0), WOOD), p(post(0.006, 0.014, 0.245, 0.006, 0, 6), DARK)]),
			at: [-0.5, 0.18 - DINGHY_SINK, 0],
			base: [0, 0, 0],
			axis: "y",
			swing: 0.38,
		},
	},
	// A small wheel on the console's raked dash, the skipper standing at it.
	skiff: {
		eye: [-0.25, 0.43, 0],
		look: 0.3,
		body: { at: [-0.25, 0.02, 0], seated: false, feet: 0.02 },
		control: {
			make: () => dashWheel(0.047, DARK),
			at: [SKIFF_CONSOLE.back - 0.02, 0.3, 0],
			base: [-0.6, -Math.PI / 2, 0],
			axis: "z",
			swing: -1.2,
			right: { at: [0.0406, 0.0235, 0], along: [-0.5, 0.866, 0] },
			left: { at: [-0.0406, 0.0235, 0], along: [0.5, 0.866, 0] },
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
	// In the sphere: the pilot in the starboard seat, the stick on their armrest, which leans the way she is steered.
	sub: {
		eye: [SUB_SEAT.x + 0.02, SUB_SEAT.y + 0.18, SUB_SEAT.z],
		look: 0.45,
		body: { at: [SUB_SEAT.x, SUB_SEAT.y, SUB_SEAT.z], seated: true, feet: SUB_FLOOR },
		control: {
			make: () => mergeGeometries([p(blob(0.012, 0, 0.004, 0, [1, 0.6, 1], 6, 3), DARK), p(post(0.0035, 0.07, 0, 0.035, 0, 6), CHROME), p(blob(0.0055, 0, 0.072, 0, [1, 1.6, 1], 6, 4), DARK)]),
			at: [SUB_SEAT.x + 0.05, SUB_SEAT.y + 0.039, 0.125],
			base: [0, 0, 0],
			axis: "x",
			swing: 0.4,
			right: { at: [0, 0.066, 0], along: [0, 1, 0] },
		},
	},
	// The yoke on its column out of the panel, a horn for each hand; it rolls the way she banks, and is pulled back to
	// climb and pushed forward to dive.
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
			push: 0.016,
			right: { at: [0, 0.016, 0.035], along: [0, 1, 0] },
			left: { at: [0, 0.016, -0.035], along: [0, 1, 0] },
		},
	},
} as const satisfies Record<Vessel | "speedboat" | "jetski" | "plane", Helm>;
/** The helm's look and how it sits, for the game's first-person view. */
export const helmOf = (kind: keyof typeof CONTROLS | CraftId) => (kind in CRAFTS ? CRAFTS[kind as CraftId].helm : CONTROLS[kind as keyof typeof CONTROLS]) as Helm;

/**
 * Where a craft drawn in its own file is glazed round its helm, in its model's frame, as a box: what it paints as glass
 * (`GLASS`, or the town's `WINDOW`, which is opaque, mirrored glass) with its middle inside is drawn clear instead, so
 * the helm sees out through it. The SR.N6's control cabin is glazed in a band all round (3.8 to 4.55 up); the box
 * starts a little over the band's foot so the two screens in the console, which are displays, stay as they are.
 */
const SEEN_THROUGH: Partial<Record<CraftId, readonly [Xyz, Xyz]>> = {
	srn6: [
		[2.6, 3.97, -1.7],
		[6, 4.6, 1.7],
	],
};
const isTint = (tint: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number, [r, g, b]: Rgb) => Math.abs(tint.getX(i) - r) + Math.abs(tint.getY(i) - g) + Math.abs(tint.getZ(i) - b) < 1e-3;
/** A hull's triangles in two: those painted as glass with their middle in the box `[lo, hi]`, drawn clear, and the rest. */
const glazed = (hull: THREE.BufferGeometry, [lo, hi]: readonly [Xyz, Xyz]) => {
	const flat = hull.index ? hull.toNonIndexed() : hull;
	const [at, tint] = [flat.getAttribute("position"), flat.getAttribute("aTint")];
	const kept: number[] = [];
	const clear: number[] = [];
	for (let t = 0; t < at.count; t += 3) {
		const mid = [0, 1, 2].map((k) => (at.getComponent(t, k) + at.getComponent(t + 1, k) + at.getComponent(t + 2, k)) / 3);
		const inside = mid.every((v, k) => v >= (lo[k] as number) && v <= (hi[k] as number));
		(inside && (isTint(tint, t, GLASS) || isTint(tint, t, WINDOW)) ? clear : kept).push(t);
	}
	const pick = (list: number[]) => {
		const g = new THREE.BufferGeometry();
		for (const [name, from] of Object.entries(flat.attributes)) {
			const size = from.itemSize;
			const out = new Float32Array(list.length * 3 * size);
			list.forEach((t, n) => {
				for (let v = 0; v < 3; v++) for (let k = 0; k < size; k++) out[(n * 3 + v) * size + k] = from.getComponent(t + v, k);
			});
			g.setAttribute(name, new THREE.BufferAttribute(out, size));
		}
		return g;
	};
	return { hull: pick(kept), clear: clear.length ? painted(pick(clear), CLEAR) : null };
};

const SMALL = { dinghy, skiff, sub, speedboat, jetski, plane } as const;
const X_AXIS = new THREE.Vector3(1, 0, 0);
export const createBoat = (scene: TessellateScene, kind: "tug" | "mover" | "cargo" | keyof typeof SMALL | CraftId) => {
	// A sub rides the swell on the surface and less and less of it as it goes down: under a few metres the water is still.
	const craft = kind in CRAFTS ? CRAFTS[kind as CraftId] : null;
	// What can leave the water rides as much of the swell as it is low enough to feel: one share for the hull and
	// everything that turns on it.
	const ride = { value: 1 };
	const own = kind === "plane" || craft ? { uRide: ride } : undefined;
	const shader = kind === "sub" ? SUB_VERTEX : own ? FLYING_VERTEX : VERTEX;
	// A craft's glass round its helm is taken out of its hull, to be drawn clear with the rest that is (see `SEEN_THROUGH`).
	const through = craft ? SEEN_THROUGH[kind as CraftId] : undefined;
	const split = craft && through ? glazed(craft.hull(), through) : null;
	const mesh = scene.extra(split ? split.hull : craft ? craft.hull() : kind === "tug" || kind === "mover" || kind === "cargo" ? geometryFor(kind) : SMALL[kind as keyof typeof SMALL](), shader, FRAGMENT, own);
	mesh.name = `boat:${kind}`;
	const scale = scaleOf(kind);
	// Propellers and fans turn on their own: the seaplane's about her nose, the others' where each is drawn.
	const turning: readonly Spinner[] = craft ? craft.spinners : kind === "plane" ? [{ make: propeller, at: [0.77, 0.4, 0] }] : [];
	const props = turning.map((one) => {
		const piece = scene.extra(one.make(), own ? FLYING_VERTEX : VERTEX, FRAGMENT, own);
		mesh.remove(piece);
		mesh.add(piece);
		piece.position.set(...one.at);
		return piece;
	});
	mesh.scale.setScalar(scale);
	// A dinghy's sail swings about the mast as it is trimmed to the wind, and the hull heels to it.
	const sail = kind === "dinghy" ? scene.extra(sailOf(), VERTEX, FRAGMENT) : null;
	mesh.rotation.order = "YXZ";
	if (sail) {
		mesh.remove(sail);
		mesh.add(sail);
		sail.position.set(...MAST_FOOT);
	}
	// The wheel, tiller, bars, stick or yoke, on the hull where it belongs and turned as the helm is put over.
	const helm: Helm | null = craft ? craft.helm : kind in CONTROLS ? CONTROLS[kind as keyof typeof CONTROLS] : null;
	const control = helm ? scene.extra(helm.control.make(), shader, FRAGMENT) : null;
	// A sub's sphere, a screen, a cabin's glazing, clear: drawn thinly after the rest, as the sea rooms' acrylic is, and
	// casting no shadow. Opaque in the hull, a pane looked through from the helm is a dark slab.
	const panes = kind === "sub" ? subDome() : kind === "skiff" ? skiffScreen() : kind === "speedboat" ? speedboatScreen() : kind === "plane" ? planeScreen() : (split?.clear ?? null);
	const dome = panes ? scene.extra(panes, shader, glassFragment(0.2), own) : null;
	if (dome) {
		const clear = dome.material;
		clear.transparent = true;
		clear.depthWrite = false;
		delete clear.userData.depth;
		mesh.remove(dome);
		mesh.add(dome);
	}
	// A dinghy's tiller extension: a stick a unit long along +x, stretched and turned each time from the tiller's end to the hand.
	const extension = helm?.reach ? scene.extra(mergeGeometries([p(box(1, 0.005, 0.005, 0.5, 0, 0), DARK), p(box(0.05, 0.008, 0.008, 0.96, 0, 0), CORAL)]), shader, FRAGMENT) : null;
	const reached = { tip: new THREE.Vector3(), hand: new THREE.Vector3(), along: new THREE.Vector3(), turn: new THREE.Quaternion(), length: new THREE.Vector3() };
	for (const piece of [control, extension]) {
		if (!piece) continue;
		mesh.remove(piece);
		mesh.add(piece);
		piece.matrixAutoUpdate = false;
	}
	const pose = { turn: 0, side: 1, pull: 0 };
	const fitting = { local: new THREE.Matrix4(), turn: new THREE.Quaternion(), base: new THREE.Quaternion(), euler: new THREE.Euler(0, 0, 0, "YXZ"), axis: new THREE.Vector3(), at: new THREE.Vector3(), mirror: new THREE.Vector3() };
	const fit = () => {
		if (!helm || !control) return;
		mesh.updateMatrix();
		const c = helm.control;
		const { local, turn, base, euler, axis, at, mirror } = fitting;
		axis.set(c.axis === "x" ? 1 : 0, c.axis === "y" ? 1 : 0, c.axis === "z" ? 1 : 0);
		base.setFromEuler(euler.set(c.base[0], c.base[1], c.base[2], "YXZ")).multiply(turn.setFromAxisAngle(axis, pose.turn));
		const flip = helm.crosses ? pose.side : 1;
		control.matrix.compose(at.set(c.at[0] - pose.pull * (c.push ?? 0), c.at[1], c.at[2] * flip), base, mirror.set(1, 1, flip));
		control.matrixWorldNeedsUpdate = true;
		local.multiplyMatrices(mesh.matrix, control.matrix);
		if (helm.reach && extension) {
			const { tip, hand, along, turn, length } = reached;
			tip.set(...helm.reach.tip).applyMatrix4(control.matrix);
			hand.set(helm.reach.hand[0], helm.reach.hand[1], pose.side * helm.reach.hand[2] + 0.5 * tip.z);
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
			return new THREE.Vector3(-0.62, 0.46 - TUG_LOWER, 0).multiplyScalar(scale).applyEuler(mesh.rotation).add(mesh.position);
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
		/** Turns the propellers and fans on by `turns` (radians). */
		spin(turns: number) {
			for (const piece of props) piece.rotation.x += turns;
		},
		/** How much of the swell she rides: 1 on the water, 0 well up in the air. */
		ride(share: number) {
			ride.value = share;
		},
		/** Her whole attitude in the air, yaw, pitch and roll at once, for an aircraft looping or rolling. */
		orient(att: THREE.Quaternion) {
			mesh.quaternion.copy(att);
			fit();
		},
		/** How far below the surface the hull is, for a sub. */
		sink(depth: number) {
			mesh.position.y = -depth;
			fit();
		},
		/**
		 * Puts the helm over: `rudder` −1 (hard to port) to 1 (hard to starboard) turns the wheel, swings the tiller,
		 * turns the bars or leans the stick. `side` is the side a dinghy's helm sits out on (1 starboard, −1 port).
		 * `pull` −1 (stick forward, nose down) to 1 (pulled back, nose up) slides a yoke along its column.
		 */
		steer(rudder: number, side = 1, pull = 0) {
			if (!helm) return;
			pose.turn = Math.max(-1, Math.min(1, rudder)) * helm.control.swing;
			pose.side = side < 0 ? -1 : 1;
			pose.pull = Math.max(-1, Math.min(1, pull));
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
			for (const piece of [mesh, sail, ...props, control, extension, dome]) {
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
