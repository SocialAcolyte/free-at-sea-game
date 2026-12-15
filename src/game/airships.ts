/**
 * Airships: a small advertising blimp, and the Soviet semi-rigid SSSR-V6. Each is drawn about its gondola's bottom,
 * which is where it sits on calm water: an airship can settle on the sea on a float or bumper under its gondola, as the
 * first Zeppelin, LZ 1, flew in 1900 from a floating hangar on Lake Constance. The envelopes are turned bodies twelve
 * facets round, painted facet by facet so that their bands have crisp edges.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CraftModel, Helm } from "./craft";
import { beam, blob, box, cut, LAMP, painted, post, type Rgb, ring, shade, turned, WINDOW, type Xyz } from "./shapes";

const p = painted;

const CREAM: Rgb = [0.96, 0.94, 0.89];
const TEAL: Rgb = [0.04, 0.5, 0.55];
const CORAL: Rgb = [0.95, 0.45, 0.38];
const NAVY: Rgb = [0.1, 0.15, 0.27];
const DARK: Rgb = [0.1, 0.11, 0.13];
const RUBBER: Rgb = [0.2, 0.21, 0.23];
const CHROME: Rgb = [0.8, 0.82, 0.84];
const BRASS: Rgb = [0.88, 0.7, 0.28];
const WOOD: Rgb = [0.48, 0.3, 0.16];
const SILVER: Rgb = [0.74, 0.77, 0.82];
const KEEL: Rgb = [0.5, 0.52, 0.56];
const CAR: Rgb = [0.17, 0.19, 0.22];
const SOVIET_RED: Rgb = [0.6, 0.08, 0.07];
/** Navigation lights: the port light is a lamp (red above 1.2 glows); green cannot glow in this shader, so it is a bright paint. */
const PORT_LIGHT: Rgb = [1.6, 0.18, 0.14];
const STARBOARD_LIGHT: Rgb = [0.15, 0.85, 0.35];

/** One airship's envelope, in its model's units: its length, its widest radius, how far back from the nose (a share of the length) it is widest, and the height of its axis. */
interface Envelope {
	length: number;
	radius: number;
	fat: number;
	axis: number;
}
/** The girth at `t` of the length back from the nose, as a share of the widest: a round (elliptical) bow out to the widest at `fat`, then a long parabolic taper to a point at the tail. */
const girth = (t: number, fat: number) => (t <= fat ? Math.sqrt(Math.max(0, 1 - ((fat - t) / fat) ** 2)) : Math.max(0, 1 - ((t - fat) / (1 - fat)) ** 2));
const radiusAt = (e: Envelope, x: number) => e.radius * girth((e.length / 2 - x) / e.length, e.fat);
/** A point on the envelope's skin at `x`, `round` radians round from the top toward starboard, `lift` of the radius out. */
const onSkin = (e: Envelope, x: number, round: number, lift = 1): Xyz => {
	const r = radiusAt(e, x) * lift;
	return [x, e.axis + r * Math.cos(round), r * Math.sin(round)];
};

/** Paint laid on facet by facet, each whole triangle the colour its middle asks for, so a band's edge is a crisp line. */
const faceted = (geometry: THREE.BufferGeometry, paint: (x: number, y: number, z: number) => Rgb) => {
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	const at = flat.getAttribute("position");
	const tint = new Float32Array(at.count * 3);
	for (let i = 0; i + 2 < at.count; i += 3) {
		const mid = (get: (n: number) => number) => (get(i) + get(i + 1) + get(i + 2)) / 3;
		const colour = paint(
			mid((n) => at.getX(n)),
			mid((n) => at.getY(n)),
			mid((n) => at.getZ(n)),
		);
		for (let k = 0; k < 3; k++) tint.set(colour, (i + k) * 3);
	}
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	flat.deleteAttribute("uv");
	return flat;
};
/** The envelope turned about its axis, twelve facets round, through stations at `xs` (and its nose and tail), painted by `paint`. */
const envelopeOf = (e: Envelope, xs: readonly number[], paint: (x: number, y: number, z: number) => Rgb) => {
	const [tail, nose] = [-e.length / 2, e.length / 2];
	const stations = [...new Set([...xs, tail, nose].map((x) => Math.round(x * 1e4) / 1e4))].filter((x) => x >= tail && x <= nose).sort((a, b) => a - b);
	return faceted(
		turned(
			stations.map((x) => [x, radiusAt(e, x)] as const),
			1,
			1,
			12,
		).translate(0, e.axis, 0),
		paint,
	);
};
/** Battens: stiff strips laced into the nose, radiating from its tip back to `back`, lying along the skin's own lines. */
const battens = (e: Envelope, back: number, colour: Rgb, count = 12) =>
	Array.from({ length: count }, (_, n) => {
		const round = (n * 2 * Math.PI) / count;
		const nose = e.length / 2;
		const mid = nose - (nose - back) * 0.3;
		return [p(beam(onSkin(e, nose - 0.003, round, 1.01), onSkin(e, mid, round, 1.012), 0.016), colour), p(beam(onSkin(e, mid, round, 1.012), onSkin(e, back, round, 1.01), 0.016), colour)];
	}).flat();
/** A fin standing out of the envelope `roll` radians round from the top toward starboard, drawn as an outline of [x, out from the axis]. */
const fin = (e: Envelope, roll: number, outline: readonly (readonly [number, number])[], thick: number, colour: Rgb) =>
	p(cut(outline, thick).rotateX(roll).translate(0, e.axis, 0), colour);
/** A propeller about its own hub, turning about +x: `blades` boxes set at a pitch, and a pointed spinner. */
const propeller = (radius: number, blades: number, chord: number, blade: Rgb, hub: Rgb, tip?: Rgb) =>
	mergeGeometries([
		...Array.from({ length: blades }, (_, n) => {
			const turn = (n * 2 * Math.PI) / blades;
			const parts = [p(new THREE.BoxGeometry(radius * 0.06, radius * 0.92, chord).translate(0, radius * 0.5, 0).rotateY(0.45).rotateX(turn), blade)];
			if (tip) parts.push(p(new THREE.BoxGeometry(radius * 0.065, radius * 0.1, chord * 1.02).translate(0, radius * 0.91, 0).rotateY(0.45).rotateX(turn), tip));
			return parts;
		}).flat(),
		p(new THREE.ConeGeometry(radius * 0.16, radius * 0.4, 8).rotateZ(-Math.PI / 2).translate(radius * 0.12, 0, 0), hub),
	]);

// ---------------------------------------------------------------------------------------------------------------
// The blimp
// ---------------------------------------------------------------------------------------------------------------

/** The blimp's envelope, in model units (drawn at a half: 2.4 world units long, 0.56 across). */
const BLIMP: Envelope = { length: 4.8, radius: 0.5625, fat: 0.4, axis: 0.93 };
/** The blimp's gondola: its floor's top, its sill (the top of the lower walls) and its roof, and the pilot's seat (port side, forward). */
const GONDOLA = { floor: 0.0825, sill: 0.22, roof: 0.3625, aft: -0.2, front: 0.92, half: 0.16 };
const PILOT = { x: 0.55, seat: 0.155, z: -0.075 };
/** Where the blimp's ducted propellers turn, on outriggers off the gondola's after corners. */
const DUCTS: readonly Xyz[] = [-1, 1].map((side) => [-0.24, 0.24, side * 0.42] as const);
/** The blimp's envelope: cream, a coral-edged teal band behind the gondola, a navy nose cone and tail cone. */
const blimpSkin = (x: number): Rgb => {
	if (x > 2.05 || x < -2.2) return NAVY;
	if (x > 1.97) return CORAL;
	if (x > -0.36 && x < -0.3) return CORAL;
	if (x > -1.02 && x <= -0.36) return TEAL;
	if (x > -1.08 && x <= -1.02) return CORAL;
	return CREAM;
};

/**
 * A small non-rigid blimp of the advertising and patrol kind, after the American Blimp Corporation's Lightship A-60+:
 * 39 m long and 9 m across, a pilot and a few passengers in a gondola slung under the envelope, drawn here at three
 * quarters of true size (the gondola is full size, so that whoever is in it fits). The envelope is a smooth teardrop
 * in cream with a broad teal band edged in coral behind the gondola, a navy nose cone laced with cream battens (the
 * stiffening strips a non-rigid's nose is moored by) and a navy tail cone with a light. Four fins stand in an X at the
 * tail, each with a teal hinged surface and a navy cap. On top, the red anti-collision beacon. The gondola has teal
 * lower walls under a coral cheat line, a cream cabin with passenger windows and a door, open glazing forward round the
 * pilot's seat, a dash with dials, a landing light, the navigation lights, and a rubber bumper underneath that it
 * settles on. Two ducted fans stand on outriggers at its after corners (the fans are their own pieces). Its origin is
 * the bumper's bottom.
 */
const blimp = () => {
	const e = BLIMP;
	const g = GONDOLA;
	const length = g.front - 0.08 - g.aft;
	const midX = (g.aft + g.front - 0.08) / 2;
	const t = [0, 0.006, 0.02, 0.045, 0.08, 0.125, 0.18, 0.25, 0.32, 0.4, 0.48, 0.56, 0.64, 0.72, 0.79, 0.85, 0.9, 0.94, 0.97, 0.99, 1];
	const stations = [...t.map((s) => e.length / 2 - s * e.length), 2.05, 1.97, -0.3, -0.36, -1.02, -1.08, -2.2, -1.8, -1.45];
	const fixed = [
		[-1.45, 0.26],
		[-1.98, 0.82],
		[-2.2, 0.82],
		[-2.2, 0.05],
		[-1.8, 0.17],
	] as const;
	const hinged = [
		[-2.2, 0.05],
		[-2.2, 0.82],
		[-2.38, 0.76],
		[-2.38, 0.01],
	] as const;
	const cap = [
		[-1.97, 0.835],
		[-2.385, 0.775],
		[-2.385, 0.745],
		[-1.95, 0.805],
	] as const;
	return mergeGeometries([
		// The envelope, its battened nose and the cap a mooring mast's cone takes; the tail light.
		envelopeOf(e, stations, (x) => blimpSkin(x)),
		...battens(e, 2.06, CREAM),
		p(blob(0.035, e.length / 2, e.axis, 0, [0.8, 1, 1], 8, 5), CHROME),
		p(blob(0.018, -e.length / 2 - 0.01, e.axis, 0, [1, 1, 1], 5, 4), LAMP),
		// The beacon on top, on its base.
		p(post(0.03, 0.012, 0.3, e.axis + e.radius + 0.002, 0, 8), DARK),
		p(blob(0.018, 0.3, e.axis + e.radius + 0.018, 0, [1, 1.2, 1], 6, 4), PORT_LIGHT),
		// The X tail: four fins, each with its hinged surface and a navy cap along its tip.
		...[Math.PI / 4, (3 * Math.PI) / 4, -Math.PI / 4, (-3 * Math.PI) / 4].flatMap((roll) => [fin(e, roll, fixed, 0.03, CREAM), fin(e, roll, hinged, 0.026, TEAL), fin(e, roll, cap, 0.034, NAVY)]),
		// The fairing where the gondola's roof meets the envelope.
		p(blob(0.3, midX, g.roof + 0.1, 0, [1.95, 0.25, 0.6], 10, 5), CREAM),
		// The gondola: its floor, the rubber bumper under it (its lowest point is the origin) and the cargo hook let into it.
		p(box(length, 0.025, g.half * 2, midX, g.floor - 0.0125), DARK),
		p(blob(0.1, 0.33, 0.03, 0, [5, 0.3, 1.5], 8, 4), RUBBER),
		p(box(0.05, 0.01, 0.03, 0.33, 0.006, 0), CHROME),
		// Teal lower walls under a coral cheat line; the nose's lower wall raked forward.
		...[-1, 1].flatMap((side) => [
			p(box(g.front - 0.08 - g.aft, g.sill - 0.06, 0.02, midX, (g.sill + 0.06) / 2, side * g.half), TEAL),
			p(cut([[g.front - 0.08, 0.06], [g.front, g.sill], [g.front - 0.08, g.sill]], 0.02).translate(0, 0, side * g.half), TEAL),
			p(box(g.front - g.aft + 0.01, 0.018, 0.006, (g.aft + g.front) / 2, g.sill, side * (g.half + 0.012)), CORAL),
			p(box(length, 0.006, 0.004, midX, 0.1, side * (g.half + 0.011)), shade(TEAL, 0.7)),
		]),
		p(beam([g.front - 0.08, 0.06, 0], [g.front, g.sill, 0], 0.02, g.half * 2 + 0.02), TEAL),
		// The cabin aft: cream walls with two windows a side, a door to starboard, the after wall and the roof.
		...[-1, 1].flatMap((side) => [
			p(box(0.37 - g.aft, g.roof - g.sill, 0.02, (0.37 + g.aft) / 2, (g.roof + g.sill) / 2, side * g.half), CREAM),
			...[0.0, 0.21].map((x) => p(box(0.14, 0.085, 0.006, x, 0.292, side * (g.half + 0.011)), WINDOW)),
			// The pillars of the open glazing forward: one where the cabin ends, one raked up the nose.
			p(box(0.025, g.roof - g.sill, 0.022, 0.37, (g.roof + g.sill) / 2, side * g.half), CREAM),
			p(beam([g.front, g.sill, side * g.half], [g.front - 0.12, g.roof + 0.005, side * g.half], 0.022, 0.022), CREAM),
		]),
		p(box(0.085, 0.27, 0.005, -0.12, 0.2, g.half + 0.011), shade(CREAM, 0.86)),
		p(box(0.05, 0.07, 0.006, -0.12, 0.27, g.half + 0.014), WINDOW),
		p(box(0.02, g.roof - 0.06, g.half * 2, g.aft, (g.roof + 0.06) / 2), CREAM),
		p(box(g.front - 0.11 - g.aft, 0.025, g.half * 2 + 0.02, (g.aft + g.front - 0.11) / 2, g.roof + 0.0125), CREAM),
		p(beam([g.front, g.sill, 0], [g.front - 0.12, g.roof + 0.005, 0], 0.016, 0.016), CREAM),
		// Inside: the pilot's seat and the one beside it, a bench for the passengers, the dash with its dials.
		...[PILOT.z, -PILOT.z].flatMap((z) => [p(box(0.08, 0.02, 0.08, PILOT.x, PILOT.seat - 0.01, z), NAVY), p(box(0.02, 0.12, 0.08, PILOT.x - 0.05, PILOT.seat + 0.05, z), NAVY), p(box(0.03, PILOT.seat - g.floor - 0.02, 0.03, PILOT.x, (PILOT.seat + g.floor) / 2 - 0.01, z), DARK)]),
		p(box(0.08, 0.02, 0.28, 0.12, PILOT.seat - 0.01, 0), NAVY),
		p(box(0.02, 0.12, 0.28, 0.07, PILOT.seat + 0.05, 0), NAVY),
		p(box(0.08, 0.05, g.half * 2 - 0.02, 0.8, 0.2, 0), DARK),
		...[-0.11, -0.04, 0.04, 0.11].map((z) => p(blob(0.009, 0.77, 0.227, z, [0.5, 1, 1], 6, 3), CREAM)),
		// The landing light under the nose, and the navigation lights at the roof's forward corners.
		p(blob(0.018, g.front - 0.03, 0.07, 0, [0.6, 1, 1], 6, 4), LAMP),
		p(blob(0.014, g.front - 0.14, g.roof + 0.02, -g.half - 0.012, [1, 1, 1], 5, 4), PORT_LIGHT),
		p(blob(0.014, g.front - 0.14, g.roof + 0.02, g.half + 0.012, [1, 1, 1], 5, 4), STARBOARD_LIGHT),
		// The fans: a teal duct with cream lips, the engine before it, vanes behind, and the outriggers to the gondola.
		...DUCTS.flatMap(([x, y, z]) => {
			const side = Math.sign(z);
			return [
				p(new THREE.CylinderGeometry(0.13, 0.13, 0.09, 12, 1, true).rotateZ(Math.PI / 2).translate(x, y, z), TEAL),
				...[0.045, -0.045].map((dx) => p(ring(0.13, 0.012, 0, 0, 0, 12).rotateY(Math.PI / 2).translate(x + dx, y, z), CREAM)),
				p(blob(0.045, x + 0.09, y, z, [2.2, 1, 1], 8, 5), NAVY),
				p(box(0.008, 0.24, 0.012, x - 0.035, y, z), DARK),
				p(box(0.008, 0.012, 0.24, x - 0.035, y, z), DARK),
				p(beam([-0.02, 0.25, side * g.half], [x + 0.08, y, z - side * 0.03], 0.03, 0.025), CREAM),
				p(beam([-0.02, 0.1, side * g.half], [x + 0.02, y - 0.092, z - side * 0.092], 0.02, 0.018), CREAM),
			];
		}),
	]);
};
/** The blimp's fans, three-quarters of a duct across, five dark blades with coral tips. */
const blimpFan = () => propeller(0.115, 5, 0.04, DARK, CREAM, CORAL);
/** The blimp's wheel, a car's, its axle along +x toward the dash: a padded rim, three spokes, the hub and its column. */
const blimpWheel = () => {
	const r = 0.03;
	return mergeGeometries([
		p(new THREE.TorusGeometry(r, r * 0.14, 5, 16).rotateY(Math.PI / 2), DARK),
		p(new THREE.CylinderGeometry(r * 0.26, r * 0.26, r * 0.3, 8).rotateZ(Math.PI / 2), CHROME),
		...[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((a) => p(new THREE.BoxGeometry(r * 0.08, r, r * 0.14).translate(0, -r / 2, 0).rotateX(a), CHROME)),
		p(new THREE.CylinderGeometry(r * 0.12, r * 0.16, r * 4, 6).rotateZ(Math.PI / 2).translate(r * 2, 0, 0), DARK),
	]);
};
/** The pilot in the port seat at the front of the gondola, looking out through the open glazing; the wheel before them turns as the rudder is put over. */
const BLIMP_HELM: Helm = {
	eye: [PILOT.x + 0.02, PILOT.seat + 0.14, PILOT.z],
	look: 0.22,
	body: { at: [PILOT.x, PILOT.seat, PILOT.z], seated: true, feet: GONDOLA.floor },
	control: {
		make: blimpWheel,
		at: [0.64, 0.215, PILOT.z],
		base: [0, 0, -0.25],
		axis: "x",
		swing: 1.2,
		right: { at: [0, 0.015, 0.026], along: [0, 0.866, -0.5] },
		left: { at: [0, 0.015, -0.026], along: [0, 0.866, 0.5] },
	},
};

// ---------------------------------------------------------------------------------------------------------------
// The SSSR-V6
// ---------------------------------------------------------------------------------------------------------------

/** The V6's envelope, in model units (drawn at a half: 4.8 world units long, 0.86 across). */
const V6: Envelope = { length: 9.6, radius: 0.86, fat: 0.38, axis: 1.48 };
/** How far the V6's keel stands below its envelope at `x`: a tenth of a unit along most of it, faired out toward the ends. */
const keelDepth = (x: number) => 0.1 * Math.max(0, Math.min(1, (3.9 - x) / 0.9, (x + 4.1) / 0.9));
/** The underside of the V6's keel at `x`. */
const keelUnder = (x: number) => V6.axis - radiusAt(V6, x) - keelDepth(x);
/** The control car: its floor's top, its sill (where the windows start), the underside of its roof, and its ends. */
const CAR_AT = { floor: 0.085, sill: 0.27, roof: 0.46, aft: 1.24, front: 3.13, half: 0.2 };
/** The helmsman, standing at the front of the control car. */
const HELMSMAN = { x: 2.85, z: 0 };
/** The three engine cars' middles: one each side amidships, one aft under the keel. */
const ENGINE_CARS: readonly Xyz[] = [[-0.6, 1.03, -1.05], [-0.6, 1.03, 1.05], [-2.6, 0.55, 0]];
/** The V6's skin: silver-grey dope in faint bands panel by panel, a dark red band and pinstripe behind the nose. */
const v6Skin = (x: number): Rgb => {
	if ((x > 3.3 && x < 3.7) || (x > 3.78 && x < 3.84)) return SOVIET_RED;
	return Math.floor((x + V6.length / 2) / 0.4 + 1e-6) % 2 ? SILVER : shade(SILVER, 0.93);
};
/** A five-pointed star, `r` to its points, standing in the x-y plane, `thick` through. */
const star = (r: number, thick: number) =>
	cut(
		Array.from({ length: 10 }, (_, n) => {
			const a = Math.PI / 2 + (n * Math.PI) / 5;
			const k = n % 2 ? 0.4 : 1;
			return [r * k * Math.cos(a), r * k * Math.sin(a)] as const;
		}),
		thick,
	);
/** An engine car: a turned aluminium nacelle, its radiator's dark face forward, a red band, exhaust stubs and a port for the mechanic. */
const engineCar = ([x, y, z]: Xyz) => [
	p(
		turned(
			[
				[-0.34, 0.02],
				[-0.28, 0.07],
				[-0.12, 0.1],
				[0.16, 0.1],
				[0.28, 0.075],
				[0.33, 0.04],
			],
			1,
			1,
			8,
		).translate(x, y, z),
		[0.62, 0.64, 0.67],
	),
	p(new THREE.CylinderGeometry(0.042, 0.042, 0.012, 8).rotateZ(Math.PI / 2).translate(x + 0.335, y, z), DARK),
	p(turned([[0.0, 0.103], [0.05, 0.103]], 1, 1, 8).translate(x - 0.03, y, z), SOVIET_RED),
	...[-1, 1].map((side) => p(beam([x + 0.05, y + 0.06, z + side * 0.07], [x - 0.12, y + 0.09, z + side * 0.085], 0.014), DARK)),
	...[-1, 1].map((side) => p(box(0.06, 0.035, 0.006, x + 0.12, y + 0.02, z + side * 0.1), WINDOW)),
];

/**
 * The SSSR-V6 "Osoaviakhim", first flown in 1934: the largest airship the Soviet Union built, a semi-rigid designed at
 * Dolgoprudny with Umberto Nobile, 104.5 m long and 18.8 m across, which in 1937 stayed up 130 hours and 27 minutes,
 * longer than any airship before it. Drawn here at a little over half of true size. Its envelope is silver-grey dope,
 * faintly banded gore by gore, with a dark red band and pinstripe behind a nose laced with dark battens; a long keel
 * runs under it with ports along its sides and a cargo hook amidships. The control car hangs from the keel forward:
 * painted dark with a red line under its windows, glazed all round the front where the helmsman stands at the rudder
 * wheel (the elevator wheel is on the port side), a console, engine telegraphs and a chart table, a row of windows aft,
 * a landing light, navigation lights and a rubber bumper underneath, which it settles on. Three engine cars, one each
 * side amidships on struts to the envelope and the keel and one aft under the keel, each push with a propeller (their
 * own pieces). The tail is a cross of four fins with hinged surfaces, a red star on the upper fin. Its origin is the
 * bumper's bottom.
 */
const v6 = () => {
	const e = V6;
	const c = CAR_AT;
	const grid = Array.from({ length: 25 }, (_, n) => -e.length / 2 + n * 0.4);
	const stations = [...grid, 4.79, 4.76, 4.7, 4.62, 4.52, 3.3, 3.7, 3.78, 3.84, -4.75, -4.68, -4.3, -3.65];
	const keelAt = Array.from({ length: 19 }, (_, n) => 3.9 - n * (8 / 18));
	const fixed = [
		[-3.0, 0.4],
		[-3.85, 1.1],
		[-4.3, 1.1],
		[-4.3, 0.08],
		[-3.65, 0.2],
	] as const;
	const hinged = [
		[-4.3, 0.08],
		[-4.3, 1.1],
		[-4.66, 1.02],
		[-4.66, 0.02],
	] as const;
	const carMid = (c.aft + c.front) / 2;
	const hook = -0.2;
	return mergeGeometries([
		// The envelope, its battened nose and the mooring cap; the tail light.
		envelopeOf(e, stations, (x) => v6Skin(x)),
		...battens(e, 4.3, [0.3, 0.32, 0.36]),
		p(blob(0.05, e.length / 2, e.axis, 0, [0.8, 1, 1], 8, 5), CHROME),
		p(blob(0.022, -e.length / 2 - 0.01, e.axis, 0, [1, 1, 1], 5, 4), LAMP),
		// The cruciform tail: four fins, each with its hinged surface; a red star on the upper fin.
		...[0, Math.PI / 2, Math.PI, -Math.PI / 2].flatMap((roll) => [fin(e, roll, fixed, 0.04, SILVER), fin(e, roll, hinged, 0.034, shade(SILVER, 0.82))]),
		p(star(0.15, 0.046).translate(-3.95, e.axis + 0.78, 0), SOVIET_RED),
		// The keel along the underside: a run of faired sections following the envelope, a dark line along its foot,
		// ports in its sides, and the cargo hook amidships.
		...keelAt.slice(1).flatMap((x, n) => {
			const ahead = keelAt[n] as number;
			const middle = (at: number): Xyz => [at, keelUnder(at) + (keelDepth(at) + 0.04) / 2, 0];
			return [p(beam(middle(ahead), middle(x), keelDepth((ahead + x) / 2) + 0.04, 0.14), KEEL), p(beam([ahead, keelUnder(ahead) + 0.004, 0], [x, keelUnder(x) + 0.004, 0], 0.01, 0.145), DARK)];
		}),
		...[1.0, 0.5, -0.6, -1.1, -1.6, -2.1].flatMap((x) => [-1, 1].map((side) => p(box(0.05, 0.03, 0.006, x, keelUnder(x) + 0.05, side * 0.072), WINDOW))),
		p(box(0.06, 0.015, 0.05, hook, keelUnder(hook) + 0.004, 0), CHROME),
		p(ring(0.02, 0.005, hook, keelUnder(hook) - 0.02, 0, 8), DARK),
		// The control car: the floor, its bumper, the rubbing strake, the lower walls with a red line and the raked nose.
		p(box(c.front - c.aft, 0.03, c.half * 2, carMid, c.floor - 0.015), DARK),
		p(blob(0.12, 2.2, 0.03, 0, [7, 0.25, 1.5], 8, 4), RUBBER),
		...[-1, 1].flatMap((side) => [
			p(box(c.front - c.aft, c.sill - 0.055, 0.02, carMid, (c.sill + 0.055) / 2, side * c.half), CAR),
			p(cut([[c.front, 0.055], [c.front + 0.1, c.sill], [c.front, c.sill]], 0.02).translate(0, 0, side * c.half), CAR),
			p(box(c.front - c.aft + 0.06, 0.02, 0.006, carMid + 0.03, c.sill, side * (c.half + 0.012)), SOVIET_RED),
			p(box(c.front - c.aft, 0.006, 0.004, carMid, 0.12, side * (c.half + 0.011)), SILVER),
			// Aft, the cabin's upper walls and a row of windows; forward, the open glazing's pillars.
			p(box(2.45 - c.aft, c.roof - c.sill, 0.02, (2.45 + c.aft) / 2, (c.roof + c.sill) / 2, side * c.half), CAR),
			...[1.4, 1.62, 1.84, 2.06, 2.28].map((x) => p(box(0.16, 0.12, 0.006, x, 0.37, side * (c.half + 0.011)), WINDOW)),
			...[2.45, 2.7, 2.95].map((x) => p(box(0.025, c.roof - c.sill, 0.025, x, (c.roof + c.sill) / 2, side * c.half), CAR)),
		]),
		p(beam([c.front, 0.055, 0], [c.front + 0.1, c.sill, 0], 0.025, c.half * 2 + 0.02), CAR),
		...[-c.half, -0.07, 0.07, c.half].map((z) => p(beam([c.front + 0.1, c.sill, z], [c.front + 0.03, c.roof + 0.005, z], 0.025, 0.025), CAR)),
		p(box(0.025, c.roof - 0.055, c.half * 2, c.aft, (c.roof + 0.055) / 2), CAR),
		// The roof, rising aft into the keel it hangs from.
		p(
			cut(
				[
					[c.aft - 0.02, c.roof],
					[c.front + 0.04, c.roof],
					[3.0, keelUnder(3.0) + 0.03],
					[1.3, keelUnder(1.3) + 0.03],
				],
				c.half * 2 + 0.02,
			),
			CAR,
		),
		// Inside, forward: the console and the wheel's pedestal, a telegraph each side, the elevator wheel on the port
		// side, the chart table and a bench aft.
		p(box(0.06, 0.12, 0.34, c.front - 0.01, c.floor + 0.06, 0), DARK),
		p(box(0.03, 0.16, 0.03, 3.01, c.floor + 0.08, 0), DARK),
		...[-0.13, 0.13].flatMap((z) => [p(post(0.008, 0.16, 2.96, c.floor + 0.08, z, 6), BRASS), p(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 8).rotateZ(Math.PI / 2).translate(2.96, c.floor + 0.17, z), BRASS)]),
		p(box(0.03, 0.16, 0.03, 2.72, c.floor + 0.08, -0.175), DARK),
		p(new THREE.TorusGeometry(0.045, 0.006, 4, 12).translate(2.72, 0.25, -0.15), WOOD),
		...[0, Math.PI / 2].map((a) => p(new THREE.BoxGeometry(0.006, 0.09, 0.006).rotateZ(a).translate(2.72, 0.25, -0.15), WOOD)),
		p(box(0.18, 0.012, 0.16, 2.2, 0.2, 0.12), WOOD),
		p(box(0.02, 0.11, 0.02, 2.2, 0.14, 0.12), DARK),
		p(box(0.4, 0.04, 0.12, 1.7, 0.13, -0.12), shade(WOOD, 0.8)),
		// The landing light under the nose, and the navigation lights at the roof's forward corners.
		p(blob(0.02, c.front + 0.06, 0.07, 0, [0.6, 1, 1], 6, 4), LAMP),
		p(blob(0.016, c.front, c.roof + 0.03, -c.half - 0.014, [1, 1, 1], 5, 4), PORT_LIGHT),
		p(blob(0.016, c.front, c.roof + 0.03, c.half + 0.014, [1, 1, 1], 5, 4), STARBOARD_LIGHT),
		// The engine cars, the side ones on struts up to the envelope and down to the keel, the aft one hung from the
		// keel; a red light on the port car's outboard side, a green on the starboard's.
		...ENGINE_CARS.flatMap(([x, y, z]) => {
			const car = engineCar([x, y, z]);
			if (z === 0) return [...car, ...[-1, 1].flatMap((side) => [0.14, -0.14].map((dx) => p(beam([x + dx, y + 0.07, side * 0.05], [x + dx, keelUnder(x + dx) + 0.02, side * 0.06], 0.016), DARK)))];
			const side = Math.sign(z);
			const up = 0.3;
			const skinZ = Math.sqrt(Math.max(0, radiusAt(e, x) ** 2 - (e.axis - (y + up)) ** 2)) - 0.02;
			return [
				...car,
				...[0.14, -0.14].flatMap((dx) => [
					p(beam([x + dx, y + 0.08, z - side * 0.06], [x + dx, y + up, side * skinZ], 0.018), DARK),
					p(beam([x + dx, y - 0.07, z - side * 0.05], [x + dx * 0.5, keelUnder(x) + 0.04, side * 0.07], 0.016), DARK),
				]),
				p(blob(0.016, x + 0.05, y, z + side * 0.1, [1, 1, 1], 5, 4), side < 0 ? PORT_LIGHT : STARBOARD_LIGHT),
			];
		}),
	]);
};
/** One of the V6's propellers: two long wooden blades with brass tips, and a dark spinner. */
const v6Propeller = () => propeller(0.19, 2, 0.05, WOOD, DARK, BRASS);
/** The V6's rudder wheel, a ship's, its axle along +x: a wooden rim, eight spokes running out to handles, a hub and a brass cap. */
const v6Wheel = () => {
	const r = 0.05;
	return mergeGeometries([
		p(new THREE.TorusGeometry(r, r * 0.075, 5, 20).rotateY(Math.PI / 2), WOOD),
		p(new THREE.CylinderGeometry(r * 0.17, r * 0.17, r * 0.2, 8).rotateZ(Math.PI / 2), shade(WOOD, 0.8)),
		p(new THREE.CylinderGeometry(r * 0.1, r * 0.1, r * 0.24, 6).rotateZ(Math.PI / 2).translate(-r * 0.02, 0, 0), BRASS),
		...Array.from({ length: 8 }, (_, n) => p(new THREE.BoxGeometry(r * 0.06, r * 1.3, r * 0.07).translate(0, r * 0.65, 0).rotateX((n * Math.PI) / 4), WOOD)),
		...Array.from({ length: 8 }, (_, n) => p(new THREE.CylinderGeometry(r * 0.05, r * 0.065, r * 0.26, 5).translate(0, r * 1.42, 0).rotateX((n * Math.PI) / 4), shade(WOOD, 1.15))),
	]);
};
/** The helmsman standing at the front of the control car, facing forward through its glazing, the rudder wheel before him held at ten to two. */
const V6_HELM: Helm = {
	eye: [HELMSMAN.x + 0.03, CAR_AT.floor + 0.26, HELMSMAN.z],
	look: 0.12,
	body: { at: [HELMSMAN.x, CAR_AT.floor, HELMSMAN.z], seated: false, feet: CAR_AT.floor },
	control: {
		make: v6Wheel,
		at: [2.97, 0.24, HELMSMAN.z],
		base: [0, 0, 0],
		axis: "x",
		swing: 1.4,
		right: { at: [0, 0.025, 0.0433], along: [0, 0.866, -0.5] },
		left: { at: [0, 0.025, -0.0433], along: [0, 0.866, 0.5] },
	},
};

/**
 * Where each airship's envelope lies, in its model's units, for what is drawn about it (a shadow, a mooring line):
 * the height of its axis, its widest radius, the tip of its nose (where a mooring mast's cone takes it), the lowest
 * point of its envelope (the V6's: its keel's underside), and the gondola's bottom, which is the origin.
 */
export const ENVELOPES = {
	blimp: { axis: BLIMP.axis, radius: BLIMP.radius, nose: [BLIMP.length / 2 + 0.028, BLIMP.axis, 0], lowest: [BLIMP.length / 2 - BLIMP.fat * BLIMP.length, BLIMP.axis - BLIMP.radius, 0], gondola: 0 },
	v6: { axis: V6.axis, radius: V6.radius, nose: [V6.length / 2 + 0.04, V6.axis, 0], lowest: [V6.length / 2 - V6.fat * V6.length, V6.axis - V6.radius - 0.1, 0], gondola: 0 },
} as const satisfies Record<string, { axis: number; radius: number; nose: Xyz; lowest: Xyz; gondola: number }>;

/** The airships, each drawn at a half (a model unit is half a world unit, 6 m). */
export const AIRSHIPS = {
	blimp: {
		hull: blimp,
		spinners: DUCTS.map((at) => ({ make: blimpFan, at })),
		scale: 0.5,
		helm: BLIMP_HELM,
		sling: [0.33, 0, 0],
	},
	v6: {
		hull: v6,
		spinners: ENGINE_CARS.map(([x, y, z]) => ({ make: v6Propeller, at: [x - 0.36, y, z] as const })),
		scale: 0.5,
		helm: V6_HELM,
		sling: [-0.2, keelUnder(-0.2) - 0.04, 0],
	},
} satisfies Record<"blimp" | "v6", CraftModel>;
