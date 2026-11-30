/** Boats: the tug, and the ones households leave in. Real hulls, lit like the lab's pontoons and riding its swell. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { prop, STERN_LADDER_AT } from "./props";
import { beam, blob, box, FRAGMENT, LAMP, painted, post, type Rgb, ring, shade, tinted, vertex, wheel, WINDOW } from "./shapes";

const VERTEX = vertex(1, 1);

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
		p(box(0.52, 0.13, 0.4, 0.12, 0.55), WINDOW),
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.035, 0.14, 0.035, 0.12 + sx * 0.245, 0.55, sz * 0.185), WHITE))),
		...[-0.07, 0.31].map((x) => p(box(0.02, 0.14, 0.41, x, 0.55, 0), WHITE)),
		// The door aft: a frame, the door with its round light and handle, a step, and a grab rail beside it.
		p(box(0.012, 0.27, 0.15, -0.133, 0.445, 0.08), WHITE),
		p(box(0.014, 0.24, 0.12, -0.136, 0.44, 0.08), shade(hull, 0.8)),
		p(wheel(0.028, 0.006, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(-0.144, 0.5, 0.08), WINDOW),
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

export const createBoat = (scene: TessellateScene, kind: "tug" | "mover" | "cargo") => {
	const mesh = scene.extra(geometryFor(kind), VERTEX, FRAGMENT);
	mesh.scale.setScalar(SCALE);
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
		remove() {
			scene.drop(mesh);
			mesh.geometry.dispose();
		},
	};
};
