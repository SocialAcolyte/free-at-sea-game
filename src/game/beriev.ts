/**
 * Four Soviet flying machines that land on the sea, each drawn as a peaceful one: three of Beriev's flying boats from
 * Taganrog and the Lun, the ekranoplan the Alekseyev bureau built at Nizhny Novgorod, drawn as the Spasatel rescue ship
 * it was being finished as. None carries a weapon: no gun ring is armed, no torpedo, no launcher.
 *
 * Each is drawn in metres, its keel on the water at y 0, its nose along +x and its middle about the wing, and set into
 * the world by `scale`: the MBR-2 at its true size, the Be-12 and Be-200 at three quarters and the Lun at six tenths,
 * so that a person (0.14 tall in the world) fits each cockpit. A person in the model is so `1 / (12 × scale)` times
 * their true size: every seat, panel and yoke is drawn at that, the rest at the aircraft's own.
 *
 * The hulls are lofted from cross-sections (keel, chine, the flare above it, the side and its livery lines, the
 * shoulder and the deck), so a cheat line runs the hull's length whatever its shape; where a section is opened to a
 * floor it is a cockpit, and the step between sections fore and aft of the opening is its panel and bulkhead.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CraftModel, Helm } from "./craft";
import { beam, blob, box, cut, faces, LAMP, painted, post, type Rgb, ring, shade, turned, WINDOW, type Xyz } from "./shapes";

const p = painted;
/** A red light: red above 1.2 is a lamp, and this one glows red. */
const NAV_RED: Rgb = [1.6, 0.16, 0.12];
const GREEN_LENS: Rgb = [0.22, 0.8, 0.45];
const DARK: Rgb = [0.1, 0.11, 0.13];
/** Inside a cockpit: tub, panel and bulkheads. */
const COCKPIT: Rgb = [0.2, 0.22, 0.24];
const SEAT: Rgb = [0.3, 0.24, 0.2];
const METAL: Rgb = [0.55, 0.57, 0.6];
const TIP_YELLOW: Rgb = [0.95, 0.78, 0.2];

// ---------------------------------------------------------------------------------------------------------------
// The hull: lofted from cross-sections.
// ---------------------------------------------------------------------------------------------------------------

/** One cross-section of a hull, starboard half, from the keel round to the top of the centreline: [z, y] points. */
interface Station {
	x: number;
	at: readonly (readonly [number, number])[];
}
/**
 * A hull's section as the drawings give it: the keel, the chine ([z, y]), the beam and how far the bottom flares up to
 * it, the height of the side and of the deck on the centreline. `open` cuts the deck down to a floor, `w` either side of
 * the centreline from a sill: a cockpit.
 */
interface Frame {
	x: number;
	keel: number;
	chine: readonly [number, number];
	beam: number;
	flare: number;
	side: number;
	deck: number;
	open?: { w: number; sill: number; floor: number };
}
/**
 * The points of a frame. Its bands, from the keel: 0 the bottom, 1 the flare, then one more than `cuts` up the side (each
 * cut a fraction of the side's height, so a livery line follows the hull), then the shoulder, the deck's edge, and the
 * two of the deck's top (in a cockpit, the tub's wall and its floor).
 */
const section = (f: Frame, cuts: readonly number[]): Station => {
	const [cz, cy] = f.chine;
	const low = cy + f.flare;
	const at: [number, number][] = [[0, f.keel], [cz, cy], [f.beam, low], ...cuts.map((c): [number, number] => [f.beam, low + (f.side - low) * c]), [f.beam, f.side]];
	const rise = f.deck - f.side;
	if (f.open) {
		const { w, sill, floor } = f.open;
		at.push([(f.beam + w) / 2, sill], [w, sill], [w * 0.96, floor], [0, floor]);
	} else at.push([f.beam * 0.86, f.side + rise * 0.5], [f.beam * 0.55, f.side + rise * 0.85], [f.beam * 0.25, f.deck - rise * 0.03], [0, f.deck]);
	return { x: f.x, at };
};
/**
 * The hull through its stations (aft to fore), both sides, closed at either end, each band painted by `paint` (from its
 * number and the middle of its length; −1 for an end). Flat-faced, every face turned outward.
 */
const loft = (stations: readonly Station[], paint: (band: number, x: number) => Rgb) => {
	const at: number[] = [];
	const tint: number[] = [];
	const [u, v, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
	const tri = (a: Xyz, b: Xyz, c: Xyz, colour: Rgb, facing = 0) => {
		u.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
		v.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
		n.crossVectors(u, v);
		if (n.lengthSq() < 1e-10) return;
		const order = facing !== 0 && Math.sign(n.x) !== facing ? [a, c, b] : [a, b, c];
		for (const corner of order) at.push(...corner);
		for (let k = 0; k < 3; k++) tint.push(...colour);
	};
	const point = (s: Station, k: number, side: number): Xyz => {
		const [z, y] = s.at[k]!;
		return [s.x, y, side * z];
	};
	for (let i = 0; i < stations.length - 1; i++) {
		const [s, t] = [stations[i]!, stations[i + 1]!];
		for (let k = 0; k < s.at.length - 1; k++) {
			const colour = paint(k, (s.x + t.x) / 2);
			for (const side of [1, -1]) {
				const [a, b, c, d] = [point(s, k, side), point(s, k + 1, side), point(t, k + 1, side), point(t, k, side)];
				if (side > 0) {
					tri(a, d, b, colour);
					tri(b, d, c, colour);
				} else {
					tri(a, b, d, colour);
					tri(b, c, d, colour);
				}
			}
		}
	}
	// The two ends, each a fan from its middle.
	for (const [s, facing] of [
		[stations[0]!, -1],
		[stations[stations.length - 1]!, 1],
	] as const) {
		const round = [...s.at.map((_, k) => point(s, k, 1)), ...s.at.slice(1, -1).map((_, k) => point(s, s.at.length - 2 - k, -1))];
		const mid: Xyz = [s.x, round.reduce((sum, q) => sum + q[1], 0) / round.length, 0];
		round.forEach((q, k) => tri(mid, q, round[(k + 1) % round.length]!, paint(-1, s.x), facing));
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	g.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
	g.computeVertexNormals();
	return g;
};
/** How wide the hull is and how high its side, at `x`, between the frames either side of it. */
const hullAt = (frames: readonly Frame[], x: number) => {
	const found = frames.findIndex((f) => f.x >= x);
	const after = found < 0 ? frames.length - 1 : Math.max(1, found);
	const [a, b] = [frames[after - 1]!, frames[after]!];
	const t = b.x === a.x ? 0 : Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x)));
	const lerp = (m: number, n: number) => m + (n - m) * t;
	return { keel: lerp(a.keel, b.keel), beam: lerp(a.beam, b.beam), side: lerp(a.side, b.side), deck: lerp(a.deck, b.deck) };
};

// ---------------------------------------------------------------------------------------------------------------
// Wings, fins, nacelles, propellers.
// ---------------------------------------------------------------------------------------------------------------

/** A wing's (or fin's) section: its leading edge at x, y, z, its chord and its thickness. */
interface Rib {
	x: number;
	y: number;
	z: number;
	c: number;
	t: number;
}
/** A wing section, flat-faced: the leading edge, the top at its thickest, the trailing edge, the underside. */
const foil = (r: Rib): Xyz[] => [
	[r.x, r.y, r.z],
	[r.x - 0.3 * r.c, r.y + r.t * 0.6, r.z],
	[r.x - r.c, r.y + r.t * 0.05, r.z],
	[r.x - 0.3 * r.c, r.y - r.t * 0.4, r.z],
];
/** A fin's section, standing: its thickness across z. */
const blade = (r: Rib): Xyz[] => [
	[r.x, r.y, r.z],
	[r.x - 0.3 * r.c, r.y, r.z + r.t / 2],
	[r.x - r.c, r.y, r.z],
	[r.x - 0.3 * r.c, r.y, r.z - r.t / 2],
];
const TOP_FACES = [
	[0, 1, 5, 4],
	[1, 2, 6, 5],
	[0, 1, 2, 3],
	[4, 5, 6, 7],
];
const UNDER_FACES = [
	[2, 3, 7, 6],
	[3, 0, 4, 7],
];
const prism = (pts: Xyz[], top: Rgb, under: Rgb) => {
	const mid: Xyz = [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[1], 0) / pts.length, pts.reduce((s, q) => s + q[2], 0) / pts.length];
	return [p(faces(pts, TOP_FACES, mid), top), p(faces(pts, UNDER_FACES, mid), under)];
};
/** A bay of wing between two ribs: its top in one paint, its underside in another. */
const bay = (a: Rib, b: Rib, top: Rgb, under = top) => prism([...foil(a), ...foil(b)], top, under);
/** A bay of fin, pylon or strut fairing, standing between two ribs one over the other. */
const finBay = (a: Rib, b: Rib, colour: Rgb) => prism([...blade(a), ...blade(b)], colour, colour);
const mirror = (r: Rib): Rib => ({ ...r, z: -r.z });
const between = (a: Rib, b: Rib, t: number): Rib => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, c: a.c + (b.c - a.c) * t, t: a.t + (b.t - a.t) * t });
/** A pair of wings (or a tailplane) from root to tip through `ribs`, each bay painted [top, underside]. */
const wings = (ribs: readonly Rib[], paints: readonly (readonly [Rgb, Rgb])[]) =>
	[1, -1].flatMap((side) =>
		ribs.slice(1).flatMap((r, n) => {
			const [top, under] = paints[n] ?? paints[0]!;
			const a = ribs[n]!;
			return side > 0 ? bay(a, r, top, under) : bay(mirror(a), mirror(r), top, under);
		}),
	);
/** A fin standing through `ribs`, each bay its own paint, at `z` off the centreline. */
const fin = (ribs: readonly Rib[], paints: readonly Rgb[], z = 0) => ribs.slice(1).flatMap((r, n) => finBay({ ...ribs[n]!, z }, { ...r, z }, paints[n] ?? paints[0]!));
/** A body turned about its axis along x: a nacelle, a float, a spine. */
const pod = (stations: readonly (readonly [number, number])[], at: Xyz, colour: Rgb, height = 1, width = 1, around = 8) => p(turned(stations, height, width, around).translate(...at), colour);
/** A disc facing along x: an intake's face, a radiator. */
const disc = (r: number, x: number, y: number, z: number, colour: Rgb, height = 1, width = 1, sides = 8) => p(new THREE.CylinderGeometry(r, r, 0.04 * r + 0.02, sides).rotateZ(Math.PI / 2).scale(1, height, width).translate(x, y, z), colour);

/**
 * A propeller about its hub, turning about +x: `blades` blades out to `r`, `chord` wide, pitched, with painted tips,
 * and a spinner. A pusher's spinner points aft and its blades are pitched the other way.
 */
const propeller = (o: { blades: number; r: number; chord: number; hub: number; pusher?: boolean; blade: Rgb; tip: Rgb; spinner: Rgb }) => () => {
	const pitch = o.pusher ? -0.42 : 0.42;
	const root = o.hub * 0.5;
	const out = o.r * 0.84;
	const blades = Array.from({ length: o.blades }, (_, n) => {
		const turn = (n / o.blades) * Math.PI * 2;
		return [
			p(new THREE.BoxGeometry(o.chord * 0.16, out - root, o.chord).translate(0, (out + root) / 2, 0).rotateY(pitch).rotateX(turn), o.blade),
			p(new THREE.BoxGeometry(o.chord * 0.16, o.r - out, o.chord * 0.85).translate(0, (o.r + out) / 2, 0).rotateY(pitch).rotateX(turn), o.tip),
		];
	}).flat();
	const nose = new THREE.ConeGeometry(o.hub, o.hub * 2.4, 8).rotateZ(o.pusher ? Math.PI / 2 : -Math.PI / 2).translate(o.pusher ? -o.hub * 1.2 : o.hub * 1.2, 0, 0);
	const plate = new THREE.CylinderGeometry(o.hub, o.hub * 0.9, o.hub * 0.6, 8).rotateZ(Math.PI / 2).translate(o.pusher ? o.hub * 0.3 : -o.hub * 0.3, 0, 0);
	return mergeGeometries([...blades, p(nose, o.spinner), p(plate, o.spinner)]);
};

/** A five-pointed star in the x-y plane, `r` to its points and `thick` through: on a fin it shows on both sides. */
const star = (r: number, thick: number, x: number, y: number, colour: Rgb) =>
	p(
		cut(
			Array.from({ length: 10 }, (_, n): [number, number] => {
				const a = Math.PI / 2 + (n * Math.PI) / 5;
				const k = n % 2 ? r * 0.4 : r;
				return [Math.cos(a) * k, Math.sin(a) * k];
			}),
			thick,
		).translate(x, y, 0),
		colour,
	);

/** The segments of each figure, as on a seven-segment dial: a top, b top right, c bottom right, d bottom, e bottom left, f top left, g middle. */
const SEGMENTS: Record<string, string> = { "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg" };
/**
 * A number painted on a hull's side, `h` tall, its first figure's foot at `x`, `y`; at `z` on the side (the sign is
 * the side), reading the right way from that side.
 */
const figures = (text: string, h: number, x: number, y: number, z: number, colour: Rgb) => {
	const [w, s] = [h * 0.55, h * 0.13];
	const reads = z >= 0 ? 1 : -1;
	const bars: Record<string, [number, number, number, number]> = {
		a: [w / 2, h - s / 2, w, s],
		b: [w - s / 2, h * 0.75, s, h / 2],
		c: [w - s / 2, h * 0.25, s, h / 2],
		d: [w / 2, s / 2, w, s],
		e: [s / 2, h * 0.25, s, h / 2],
		f: [s / 2, h * 0.75, s, h / 2],
		g: [w / 2, h / 2, w, s],
	};
	return [...text].flatMap((figure, n) =>
		[...(SEGMENTS[figure] ?? "")].map((seg) => {
			const [u, v, bw, bh] = bars[seg]!;
			return p(box(bw, bh, 0.04, x + reads * (n * w * 1.35 + u), y + v, z), colour);
		}),
	);
};

/** Navigation lights: red on the port wingtip, white (behind a green lens) on the starboard, white in the tail. */
const navLights = (port: Xyz, starboard: Xyz, tail: Xyz, r: number) => [
	p(blob(r, ...port, [1.5, 1, 1]), NAV_RED),
	p(blob(r, ...starboard, [1.5, 1, 1]), LAMP),
	p(box(r * 0.6, r * 1.6, r * 1.6, starboard[0] - r * 1.3, starboard[1], starboard[2]), GREEN_LENS),
	p(blob(r, ...tail, [1.2, 1, 1]), LAMP),
];

/**
 * A cockpit's canopy over a hull opened between `back` and `front`: a roof from `back` to `roof` at `top`, solid side
 * panels as far forward as `side`, and the rest framed and open, the windscreen raked from its foot at `front` up to the
 * roof's front edge. `w` and `rw` are its half-widths at the sill and the roof; `panes` the windscreen's panels.
 */
interface Canopy {
	back: number;
	side: number;
	roof: number;
	front: number;
	sill: number;
	foot: number;
	top: number;
	w: number;
	rw: number;
	t: number;
	panes: number;
	skin: Rgb;
	frame: Rgb;
}
const canopy = (c: Canopy) => {
	const parts = [p(box(c.roof - c.back, c.t * 2.5, c.rw * 2 + c.t, (c.roof + c.back) / 2, c.top + c.t * 1.25), c.skin)];
	const mid: Xyz = [(c.back + c.front) / 2, (c.sill + c.top) / 2, 0];
	// The back, behind the seats, and the side panels aft of the windows.
	parts.push(
		p(
			faces(
				[
					[c.back, c.sill, -c.w],
					[c.back, c.sill, c.w],
					[c.back, c.top, c.rw],
					[c.back, c.top, -c.rw],
				],
				[[0, 1, 2, 3]],
				mid,
			),
			c.skin,
		),
	);
	for (const s of [1, -1]) {
		parts.push(
			p(
				faces(
					[
						[c.back, c.sill, s * c.w],
						[c.side, c.sill, s * c.w],
						[c.side, c.top, s * c.rw],
						[c.back, c.top, s * c.rw],
					],
					[[0, 1, 2, 3]],
					mid,
				),
				c.skin,
			),
		);
	}
	const wf = c.w * 0.92;
	const bar = (a: Xyz, b: Xyz) => p(beam(a, b, c.t, c.t), c.frame);
	// The windscreen's posts, the side windows' posts, the sills, the roof's edges.
	for (let n = 0; n <= c.panes; n++) {
		const f = -1 + (2 * n) / c.panes;
		parts.push(bar([c.front, c.foot, f * wf], [c.roof, c.top, f * c.rw]));
	}
	parts.push(bar([c.front, c.foot, -wf], [c.front, c.foot, wf]), bar([c.roof, c.top, -c.rw], [c.roof, c.top, c.rw]));
	const post = (c.side + c.roof) / 2;
	for (const s of [1, -1]) {
		parts.push(
			bar([c.back, c.sill, s * c.w], [c.front, c.foot, s * wf]),
			bar([c.back, c.top, s * c.rw], [c.roof, c.top, s * c.rw]),
			bar([c.side, c.sill, s * c.w], [c.side, c.top, s * c.rw]),
			bar([post, c.sill, s * c.w], [post, c.top, s * c.rw]),
		);
	}
	return parts;
};

/** A yoke drawn `k` times a real one (a person's size in the model): its column running forward into the panel, the wheel's bar and a horn for each hand. */
const yoke = (k: number, colour: Rgb) =>
	mergeGeometries([
		p(box(0.34 * k, 0.05 * k, 0.05 * k, 0.17 * k, -0.02 * k, 0), DARK),
		p(box(0.05 * k, 0.05 * k, 0.4 * k, 0, 0, 0), colour),
		p(box(0.06 * k, 0.08 * k, 0.1 * k, 0, 0.01 * k, 0), shade(colour, 1.4)),
		...[-1, 1].map((side) => p(box(0.05 * k, 0.2 * k, 0.05 * k, 0, 0.08 * k, side * 0.2 * k), colour)),
	]);
/**
 * A pilot seated on `seat` (the cushion, a person `k` times true size), the feet on the floor at `floor`, the eye
 * 0.84 m (× k) over the seat, and the yoke before them: rolled to bank, pulled back to climb.
 */
const seated = (seat: Xyz, floor: number, k: number, look: number, colour: Rgb): Helm => ({
	eye: [seat[0] + 0.06 * k, seat[1] + 0.84 * k, seat[2]],
	look,
	body: { at: seat, seated: true, feet: floor },
	control: {
		make: () => yoke(k, colour),
		at: [seat[0] + 0.55 * k, seat[1] + 0.38 * k, seat[2]],
		base: [0, 0, 0],
		axis: "x",
		swing: 0.6,
		push: 0.12 * k,
		right: { at: [0, 0.1 * k, 0.2 * k], along: [0, 1, 0] },
		left: { at: [0, 0.1 * k, -0.2 * k], along: [0, 1, 0] },
	},
});
/** A cockpit seat, `k` times true size, its cushion at `at`: the pan and the back. */
const seat = (at: Xyz, k: number, colour = SEAT) => [p(box(0.5 * k, 0.1 * k, 0.5 * k, at[0], at[1] - 0.05 * k, at[2]), colour), p(box(0.1 * k, 0.75 * k, 0.5 * k, at[0] - 0.28 * k, at[1] + 0.35 * k, at[2]), colour)];

// ---------------------------------------------------------------------------------------------------------------
// The MBR-2.
// ---------------------------------------------------------------------------------------------------------------

const MBR = { olive: [0.27, 0.33, 0.2] as Rgb, pale: [0.62, 0.7, 0.76] as Rgb, cream: [0.9, 0.87, 0.74] as Rgb, red: [0.8, 0.1, 0.08] as Rgb, wood: [0.42, 0.27, 0.15] as Rgb, leather: [0.32, 0.2, 0.12] as Rgb };
/** The MBR-2's hull: the cream line between the pale bottom and the green top runs at a third of the side's height. */
const MBR_CUTS = [0.3, 0.36];
const MBR_PILOT = { from: 2.0, to: 3.05 };
const MBR_BOW = { from: 5.0, to: 5.85 };
const MBR_FRAMES: Frame[] = [
	{ x: -6.75, keel: 1.5, chine: [0.1, 1.52], beam: 0.14, flare: 0.02, side: 1.64, deck: 1.74 },
	{ x: -5.5, keel: 1.15, chine: [0.3, 1.22], beam: 0.36, flare: 0.05, side: 1.58, deck: 1.74 },
	{ x: -3.5, keel: 0.72, chine: [0.62, 0.86], beam: 0.72, flare: 0.1, side: 1.52, deck: 1.76 },
	{ x: -1.6, keel: 0.4, chine: [0.86, 0.55], beam: 0.94, flare: 0.12, side: 1.5, deck: 1.8 },
	// The step: the afterbody's keel stands clear of the water when she is up on the forebody's.
	{ x: 0, keel: 0.24, chine: [0.92, 0.44], beam: 1.0, flare: 0.12, side: 1.5, deck: 1.82 },
	{ x: 0, keel: 0, chine: [0.95, 0.3], beam: 1.0, flare: 0.12, side: 1.5, deck: 1.84 },
	{ x: MBR_PILOT.from, keel: 0, chine: [0.95, 0.3], beam: 1.0, flare: 0.12, side: 1.5, deck: 1.86 },
	{ x: MBR_PILOT.from + 0.05, keel: 0, chine: [0.95, 0.3], beam: 1.0, flare: 0.12, side: 1.5, deck: 1.86, open: { w: 0.42, sill: 1.8, floor: 1.0 } },
	{ x: MBR_PILOT.to - 0.05, keel: 0.01, chine: [0.95, 0.31], beam: 0.99, flare: 0.12, side: 1.5, deck: 1.86, open: { w: 0.42, sill: 1.8, floor: 1.0 } },
	{ x: MBR_PILOT.to, keel: 0.01, chine: [0.95, 0.31], beam: 0.99, flare: 0.12, side: 1.5, deck: 1.86 },
	{ x: MBR_BOW.from, keel: 0.12, chine: [0.85, 0.38], beam: 0.92, flare: 0.1, side: 1.48, deck: 1.78 },
	{ x: MBR_BOW.from + 0.05, keel: 0.12, chine: [0.85, 0.38], beam: 0.92, flare: 0.1, side: 1.48, deck: 1.78, open: { w: 0.36, sill: 1.72, floor: 1.0 } },
	{ x: MBR_BOW.to - 0.05, keel: 0.28, chine: [0.72, 0.5], beam: 0.8, flare: 0.08, side: 1.42, deck: 1.7, open: { w: 0.34, sill: 1.66, floor: 1.0 } },
	{ x: MBR_BOW.to, keel: 0.3, chine: [0.7, 0.52], beam: 0.78, flare: 0.08, side: 1.42, deck: 1.68 },
	{ x: 6.4, keel: 0.6, chine: [0.45, 0.74], beam: 0.52, flare: 0.06, side: 1.35, deck: 1.55 },
	{ x: 6.75, keel: 1.0, chine: [0.1, 1.05], beam: 0.14, flare: 0.02, side: 1.25, deck: 1.35 },
];
const MBR_SEAT: Xyz = [2.4, 1.45, 0];
const MBR_WING: Rib[] = [
	{ x: 1.6, y: 3.05, z: 0, c: 2.9, t: 0.42 },
	{ x: 1.6, y: 3.1, z: 6.0, c: 2.85, t: 0.36 },
	{ x: 1.5, y: 3.12, z: 8.9, c: 2.55, t: 0.27 },
	{ x: 1.2, y: 3.12, z: 9.5, c: 1.8, t: 0.15 },
];
const MBR_PROP: Xyz = [-1.95, 4.25, 0];
/**
 * The Beriev MBR-2 (1931), the bureau's first: a single-step wooden flying boat 13.5 m long with a straight wing of 19 m,
 * flown by the Soviet Navy and, as the MP-1, by Aeroflot. Drawn at its true size. The hull is pale blue-grey below a
 * cream line and dark green above, with the step under the wing; the pilot sits in an open cockpit ahead of the wing
 * behind a little windscreen, and in the bow is an open hatch with a bare ring round it. The wing stands over the hull
 * on a pylon and struts, a float hangs under each side, and over it all on N-struts is the M-17's long nacelle with its
 * radiator facing forward and a row of exhaust stubs a side, driving a four-bladed wooden pusher behind the wing. A
 * single fin with a red star, the tailplane braced high on it, and a radio aerial from a mast on the wing to the fin.
 */
const mbr2 = () => {
	const c = MBR_CUTS.length;
	const inside = (x: number) => (x > MBR_PILOT.from && x < MBR_PILOT.to) || (x > MBR_BOW.from && x < MBR_BOW.to);
	const paint = (band: number, x: number): Rgb => {
		if (band >= 5 + c && inside(x)) return COCKPIT;
		if (band < 0) return MBR.olive;
		if (band <= 2) return MBR.pale;
		if (band === 3) return MBR.cream;
		return MBR.olive;
	};
	const top = MBR.olive;
	const under = MBR.pale;
	return mergeGeometries([
		loft(
			MBR_FRAMES.map((f) => section(f, MBR_CUTS)),
			paint,
		),
		// The step's edge.
		p(box(0.06, 0.04, 1.9, 0, 0.26, 0), DARK),
		// The pilot's cockpit: its leather coaming, a panel with two dials, the seat, and the windscreen raked over the bow.
		...[-1, 1].map((s) => p(beam([MBR_PILOT.from, 1.82, s * 0.45], [MBR_PILOT.to, 1.82, s * 0.45], 0.06), MBR.leather)),
		p(beam([MBR_PILOT.from, 1.82, -0.45], [MBR_PILOT.from, 1.82, 0.45], 0.06), MBR.leather),
		p(box(0.08, 0.3, 0.7, MBR_PILOT.to - 0.1, 1.62, 0), DARK),
		...[-0.15, 0.15].map((z) => p(blob(0.05, MBR_PILOT.to - 0.15, 1.66, z, [0.4, 1, 1], 6, 3), MBR.cream)),
		...seat(MBR_SEAT, 1, MBR.leather),
		p(new THREE.BoxGeometry(0.02, 0.2, 0.62).rotateZ(0.6).translate(MBR_PILOT.to + 0.06, 1.91, 0), [0.1, 0.16, 0.22]),
		p(new THREE.BoxGeometry(0.03, 0.03, 0.66).rotateZ(0.6).translate(MBR_PILOT.to + 0.0, 1.99, 0), DARK),
		// The bow hatch's bare ring, and a bollard on the foredeck.
		p(ring(0.36, 0.035, 0, 0, 0, 10).rotateX(Math.PI / 2).translate((MBR_BOW.from + MBR_BOW.to) / 2, 1.74, 0), MBR.olive),
		p(post(0.05, 0.16, 6.25, 1.6, 0, 6), DARK),
		// The pylon the wing sits on, and a strut each side from the chine to the wing.
		...fin(
			[
				{ x: 2.0, y: 1.75, z: 0, c: 2.6, t: 0.6 },
				{ x: 1.8, y: 2.95, z: 0, c: 2.7, t: 0.5 },
			],
			[top],
		),
		...[-1, 1].flatMap((s) => [p(beam([1.4, 1.45, s * 0.98], [1.25, 2.95, s * 3.6], 0.09, 0.05), DARK), p(beam([-0.6, 1.45, s * 0.95], [-0.85, 2.95, s * 3.6], 0.09, 0.05), DARK)]),
		// The wing, green above and pale below; the ailerons' hinge lines.
		...wings(MBR_WING, [[top, under]]),
		...[-1, 1].map((s) => p(box(0.04, 0.02, 3.6, -0.55, 3.2, s * 7.0), DARK)),
		// The floats, on a pair of struts each and a brace between them.
		...[-1, 1].flatMap((s) => [
			pod(
				[
					[-1.4, 0.04],
					[-0.9, 0.24],
					[0.1, 0.32],
					[0.9, 0.28],
					[1.3, 0.1],
					[1.4, 0.02],
				],
				[0.7, 0.3, s * 6.3],
				under,
				0.85,
			),
			p(box(1.6, 0.02, 0.2, 0.9, 0.52, s * 6.3), top),
			p(beam([1.2, 0.5, s * 6.3], [1.0, 2.98, s * 6.0], 0.07, 0.05), DARK),
			p(beam([0.2, 0.5, s * 6.3], [0.0, 2.98, s * 6.0], 0.07, 0.05), DARK),
			p(beam([1.2, 0.5, s * 6.3], [0.0, 2.98, s * 6.0], 0.04), DARK),
		]),
		// The engine: the nacelle, its radiator's face and bars, the exhaust stubs, and the N-struts down to the wing.
		pod(
			[
				[-1.75, 0.08],
				[-1.6, 0.3],
				[-0.9, 0.46],
				[0.6, 0.52],
				[2.1, 0.5],
				[2.4, 0.42],
			],
			[0, 4.25, 0],
			top,
			1.05,
			0.85,
		),
		disc(0.42, 2.4, 4.25, 0, DARK, 1.05, 0.85),
		...[-0.2, 0, 0.2].map((dy) => p(box(0.03, 0.03, 0.66, 2.43, 4.25 + dy, 0), METAL)),
		...[-1, 1].flatMap((s) => Array.from({ length: 6 }, (_, n) => p(box(0.1, 0.07, 0.1, 1.7 - n * 0.32, 4.12, s * 0.46), DARK))),
		...[-1, 1].flatMap((s) => [p(beam([1.7, 3.28, s * 0.35], [1.6, 3.8, s * 0.3], 0.06), DARK), p(beam([-0.3, 3.28, s * 0.35], [-0.4, 3.8, s * 0.3], 0.06), DARK), p(beam([1.7, 3.28, s * 0.35], [-0.4, 3.8, s * 0.3], 0.04), DARK)]),
		// The fin with its red star edged in cream, and the rudder's hinge line.
		...fin(
			[
				{ x: -4.9, y: 1.7, z: 0, c: 2.0, t: 0.22 },
				{ x: -5.9, y: 5.3, z: 0, c: 1.0, t: 0.1 },
			],
			[top],
		),
		star(0.46, 0.15, -6.02, 3.75, MBR.cream),
		star(0.38, 0.19, -6.02, 3.75, MBR.red),
		p(beam([-6.45, 1.72, 0], [-6.5, 5.28, 0], 0.03, 0.15), shade(top, 0.8)),
		// The tailplane, high on the fin, braced to the hull.
		...wings(
			[
				{ x: -5.15, y: 3.5, z: 0, c: 1.5, t: 0.16 },
				{ x: -5.45, y: 3.5, z: 2.9, c: 1.0, t: 0.1 },
			],
			[[top, under]],
		),
		...[-1, 1].map((s) => p(beam([-5.0, 1.55, s * 0.3], [-5.7, 3.45, s * 1.8], 0.05), DARK)),
		// The aerial mast on the wing, and its wire to the fin.
		p(post(0.03, 0.9, 0.9, 3.7, 0, 5), DARK),
		p(beam([0.9, 4.14, 0], [-5.85, 5.2, 0], 0.012), DARK),
		...navLights([0.95, 3.12, -9.52], [0.95, 3.12, 9.52], [-6.95, 1.86, 0], 0.07),
	]);
};

// ---------------------------------------------------------------------------------------------------------------
// The Be-12PS.
// ---------------------------------------------------------------------------------------------------------------

const BE12 = { light: [0.74, 0.76, 0.78] as Rgb, under: [0.6, 0.63, 0.66] as Rgb, bottom: [0.38, 0.41, 0.45] as Rgb, line: [0.2, 0.27, 0.4] as Rgb, rescue: [0.95, 0.32, 0.12] as Rgb, spinner: [0.62, 0.64, 0.67] as Rgb };
const BE12_CUTS = [0.45, 0.52];
const BE12_COCKPIT = { from: 8.8, to: 11.65 };
const BE12_FRAMES: Frame[] = [
	{ x: -15.0, keel: 4.0, chine: [0.1, 4.05], beam: 0.16, flare: 0.02, side: 4.35, deck: 4.45 },
	{ x: -13.0, keel: 3.2, chine: [0.45, 3.32], beam: 0.55, flare: 0.05, side: 4.3, deck: 4.72 },
	{ x: -10.0, keel: 2.15, chine: [0.9, 2.3], beam: 1.0, flare: 0.1, side: 4.1, deck: 4.72 },
	{ x: -6.0, keel: 1.0, chine: [1.25, 1.18], beam: 1.36, flare: 0.15, side: 3.8, deck: 4.5 },
	{ x: -1.5, keel: 0.42, chine: [1.42, 0.74], beam: 1.5, flare: 0.18, side: 3.6, deck: 4.38 },
	{ x: -1.5, keel: 0, chine: [1.42, 0.4], beam: 1.5, flare: 0.18, side: 3.6, deck: 4.38 },
	{ x: 2.5, keel: 0, chine: [1.45, 0.36], beam: 1.52, flare: 0.18, side: 3.55, deck: 4.36 },
	{ x: 6.0, keel: 0.03, chine: [1.45, 0.38], beam: 1.5, flare: 0.17, side: 3.5, deck: 4.15 },
	{ x: BE12_COCKPIT.from, keel: 0.1, chine: [1.4, 0.44], beam: 1.46, flare: 0.16, side: 3.45, deck: 4.02 },
	{ x: BE12_COCKPIT.from + 0.05, keel: 0.1, chine: [1.4, 0.44], beam: 1.46, flare: 0.16, side: 3.45, deck: 4.02, open: { w: 1.25, sill: 3.48, floor: 2.2 } },
	{ x: BE12_COCKPIT.to - 0.05, keel: 0.32, chine: [1.25, 0.62], beam: 1.34, flare: 0.14, side: 3.25, deck: 3.62, open: { w: 1.12, sill: 3.4, floor: 2.2 } },
	{ x: BE12_COCKPIT.to, keel: 0.33, chine: [1.25, 0.63], beam: 1.34, flare: 0.14, side: 3.25, deck: 3.62 },
	{ x: 13.2, keel: 0.85, chine: [0.95, 1.05], beam: 1.04, flare: 0.1, side: 2.95, deck: 3.3 },
	{ x: 14.5, keel: 1.5, chine: [0.5, 1.62], beam: 0.6, flare: 0.06, side: 2.55, deck: 2.88 },
	{ x: 15.2, keel: 2.0, chine: [0.1, 2.05], beam: 0.14, flare: 0.02, side: 2.28, deck: 2.42 },
];
/** Three quarters of true size: a person in the model is a third bigger than true. */
const BE12_K = 1 / (12 * 0.0625);
const BE12_FLOOR = 2.2;
const BE12_SEAT: Xyz = [10.15, BE12_FLOOR + 0.45 * BE12_K, -0.62];
const BE12_WING: Rib[] = [
	{ x: 3.2, y: 3.9, z: 0, c: 5.0, t: 0.9 },
	{ x: 3.0, y: 5.35, z: 4.6, c: 4.6, t: 0.7 },
	{ x: 2.4, y: 5.1, z: 11.0, c: 3.2, t: 0.42 },
	{ x: 1.7, y: 4.95, z: 14.92, c: 1.9, t: 0.22 },
];
const BE12_ENGINE = { x: 7.5, y: 6.25, z: 4.6 };
/**
 * The Beriev Be-12PS Chayka ("gull"), the search-and-rescue boat of the 1960s Be-12: 30.2 m long, 29.8 m across,
 * drawn at three quarters of that. Its gull wing kinks up out of the hull's shoulders to the two Ivchenko AI-20D
 * turboprops on top of the kinks, each swinging a four-bladed propeller 4.85 m across, and runs out level to the
 * tips, with a float on a pylon under each side. A long stepped hull, light grey with a dark-blue cheat line, a darker
 * bottom and an orange-red rescue band round the afterbody; the navigator's glazed nose under a dark anti-glare
 * panel, and the pilots' framed cockpit, the captain in the left seat at a yoke. Portholes and an observer's blister
 * each side, a tailplane with dihedral carrying a fin at each end, its tips banded orange like the wings'.
 */
const be12 = () => {
	const c = BE12_CUTS.length;
	const paint = (band: number, x: number): Rgb => {
		if (band >= 5 + c && x > BE12_COCKPIT.from && x < BE12_COCKPIT.to) return COCKPIT;
		if (band < 0) return x > 0 ? WINDOW : BE12.light;
		if (band <= 1) return BE12.bottom;
		if (x > 13.2 && band >= 4) return WINDOW;
		if (x > BE12_COCKPIT.to && band >= 4 + c) return DARK;
		if (band === 3) return BE12.line;
		if (x > -7.4 && x < -5.6) return BE12.rescue;
		return BE12.light;
	};
	const { light, under, rescue } = BE12;
	const wing = [BE12_WING[0]!, BE12_WING[1]!, BE12_WING[2]!, between(BE12_WING[2]!, BE12_WING[3]!, 0.35), between(BE12_WING[2]!, BE12_WING[3]!, 0.7), BE12_WING[3]!];
	const k = BE12_K;
	return mergeGeometries([
		loft(
			BE12_FRAMES.map((f) => section(f, BE12_CUTS)),
			paint,
		),
		// The cockpit: two seats, the panel and its glare shield, the co-pilot's yoke, and the framed canopy over them
		// faired down into the hull behind.
		...seat(BE12_SEAT, k),
		...seat([BE12_SEAT[0], BE12_SEAT[1], -BE12_SEAT[2]], k),
		p(box(0.3, 0.6, 2.1, 11.45, 3.1, 0), DARK),
		p(box(0.5, 0.07, 2.2, 11.35, 3.46, 0), DARK),
		...[-0.5, -0.2, 0.2, 0.5].map((z) => p(blob(0.07, 11.29, 3.15, z, [0.4, 1, 1], 6, 3), [0.85, 0.85, 0.8])),
		yoke(k, DARK).translate(BE12_SEAT[0] + 0.55 * k, BE12_SEAT[1] + 0.38 * k, -BE12_SEAT[2]),
		...canopy({ back: BE12_COCKPIT.from, side: 9.6, roof: 10.9, front: BE12_COCKPIT.to, sill: 3.46, foot: 3.6, top: 4.72, w: 1.42, rw: 1.0, t: 0.07, panes: 4, skin: light, frame: DARK }),
		p(
			faces(
				[
					[BE12_COCKPIT.from, 4.79, 1.0],
					[BE12_COCKPIT.from, 4.79, -1.0],
					[BE12_COCKPIT.from, 3.6, 1.4],
					[BE12_COCKPIT.from, 3.6, -1.4],
					[6.4, 4.0, 0.8],
					[6.4, 4.0, -0.8],
				],
				[
					[0, 1, 5, 4],
					[0, 4, 2],
					[1, 3, 5],
					[2, 3, 5, 4],
					[0, 2, 3, 1],
				],
				[7.8, 4.0, 0],
			),
			light,
		),
		// Four portholes a side, an observer's blister aft of them, and the boarding hatch on the port side.
		...[-1, 1].flatMap((s) => [
			...[-0.6, 0.6, 1.8, 3.0].map((x) => p(box(0.42, 0.42, 0.06, x, 2.7, s * (hullAt(BE12_FRAMES, x).beam + 0.01)), WINDOW)),
			p(blob(0.42, -4.9, 3.15, s * hullAt(BE12_FRAMES, -4.9).beam, [1.1, 1, 0.5], 8, 4), WINDOW),
		]),
		p(box(0.9, 1.5, 0.05, -3.3, 2.5, -(hullAt(BE12_FRAMES, -3.3).beam + 0.01)), shade(light, 0.7)),
		// The gull wing, banded orange-red outboard; the engines on its kinks; a float under each side on its pylon.
		...wings(wing, [[light, under], [light, under], [light, under], [rescue, rescue], [light, under]]),
		...[-1, 1].flatMap((s) => [
			pod(
				[
					[-2.3, 0.15],
					[-1.2, 0.5],
					[1.5, 0.78],
					[5.2, 0.84],
					[6.9, 0.74],
					[7.35, 0.42],
				],
				[0, BE12_ENGINE.y, s * BE12_ENGINE.z],
				light,
				1,
				0.95,
			),
			p(blob(0.4, 6.6, 5.55, s * BE12_ENGINE.z, [1.4, 0.6, 1], 6, 4), DARK),
			p(box(1.1, 0.18, 0.3, 0.4, 6.7, s * (BE12_ENGINE.z + 0.62)), DARK),
			pod(
				[
					[-2.2, 0.04],
					[-1.4, 0.36],
					[0.3, 0.55],
					[1.5, 0.5],
					[2.2, 0.15],
					[2.4, 0.03],
				],
				[1.4, 0.52, s * 11.4],
				light,
				0.9,
				0.8,
			),
			p(box(2.0, 0.03, 0.3, 1.8, 0.62, s * 11.4), rescue),
			...finBay({ x: 2.6, y: 0.85, z: s * 11.4, c: 1.6, t: 0.18 }, { x: 2.6, y: 4.95, z: s * 11.4, c: 1.8, t: 0.16 }, light),
			p(beam([1.4, 0.9, s * 11.4], [1.0, 4.9, s * 10.0], 0.08), DARK),
		]),
		// The tail: a fairing on the hull, the tailplane with its dihedral, and a fin at each end of it, tipped orange.
		...fin(
			[
				{ x: -9.6, y: 4.6, z: 0, c: 3.6, t: 0.5 },
				{ x: -10.2, y: 4.95, z: 0, c: 3.3, t: 0.4 },
			],
			[light],
		),
		...wings(
			[
				{ x: -10.3, y: 4.85, z: 0, c: 3.2, t: 0.36 },
				{ x: -11.1, y: 6.0, z: 5.0, c: 2.3, t: 0.22 },
			],
			[[light, under]],
		),
		...[-1, 1].flatMap((s) =>
			fin(
				[
					{ x: -10.4, y: 4.7, z: 0, c: 2.4, t: 0.22 },
					{ x: -10.0, y: 6.0, z: 0, c: 3.3, t: 0.28 },
					{ x: -10.5, y: 7.0, z: 0, c: 2.6, t: 0.22 },
					{ x: -11.2, y: 7.45, z: 0, c: 1.3, t: 0.12 },
				],
				[light, light, rescue],
				s * 5.0,
			),
		),
		// A beacon on the back, and the lights.
		p(blob(0.1, 5.0, 4.22, 0, [1.4, 1, 1], 6, 4), NAV_RED),
		...navLights([1.5, 4.95, -14.95], [1.5, 4.95, 14.95], [-15.1, 4.25, 0], 0.1),
	]);
};

// ---------------------------------------------------------------------------------------------------------------
// The Be-200ES.
// ---------------------------------------------------------------------------------------------------------------

const BE200 = { white: [0.93, 0.94, 0.95] as Rgb, under: [0.78, 0.8, 0.83] as Rgb, bottom: [0.55, 0.58, 0.62] as Rgb, blue: [0.1, 0.24, 0.56] as Rgb, orange: [0.98, 0.45, 0.1] as Rgb, door: [0.3, 0.33, 0.37] as Rgb };
const BE200_CUTS = [0.06, 0.3, 0.38];
const BE200_COCKPIT = { from: 11.2, to: 13.05 };
const BE200_FRAMES: Frame[] = [
	{ x: -16.0, keel: 3.55, chine: [0.1, 3.6], beam: 0.14, flare: 0.02, side: 3.85, deck: 3.98 },
	{ x: -13.5, keel: 2.65, chine: [0.5, 2.8], beam: 0.6, flare: 0.05, side: 3.95, deck: 4.34 },
	{ x: -9.5, keel: 1.55, chine: [1.05, 1.75], beam: 1.2, flare: 0.1, side: 3.8, deck: 4.42 },
	{ x: -5.0, keel: 0.68, chine: [1.4, 0.98], beam: 1.5, flare: 0.15, side: 3.58, deck: 4.36 },
	{ x: -1.6, keel: 0.38, chine: [1.45, 0.72], beam: 1.52, flare: 0.15, side: 3.5, deck: 4.32 },
	{ x: -1.6, keel: 0, chine: [1.45, 0.4], beam: 1.52, flare: 0.15, side: 3.5, deck: 4.32 },
	{ x: 4.0, keel: 0, chine: [1.47, 0.36], beam: 1.52, flare: 0.15, side: 3.45, deck: 4.3 },
	{ x: 9.0, keel: 0.06, chine: [1.42, 0.4], beam: 1.48, flare: 0.14, side: 3.4, deck: 4.24 },
	{ x: BE200_COCKPIT.from, keel: 0.16, chine: [1.36, 0.48], beam: 1.44, flare: 0.13, side: 3.32, deck: 4.18 },
	{ x: BE200_COCKPIT.from + 0.05, keel: 0.16, chine: [1.36, 0.48], beam: 1.44, flare: 0.13, side: 3.32, deck: 4.18, open: { w: 1.22, sill: 3.3, floor: 2.15 } },
	{ x: BE200_COCKPIT.to - 0.05, keel: 0.52, chine: [1.14, 0.82], beam: 1.24, flare: 0.11, side: 3.08, deck: 3.55, open: { w: 1.05, sill: 3.22, floor: 2.15 } },
	{ x: BE200_COCKPIT.to, keel: 0.54, chine: [1.13, 0.83], beam: 1.23, flare: 0.11, side: 3.07, deck: 3.52 },
	{ x: 14.6, keel: 1.2, chine: [0.75, 1.38], beam: 0.86, flare: 0.08, side: 2.75, deck: 3.08 },
	{ x: 15.6, keel: 1.8, chine: [0.35, 1.92], beam: 0.42, flare: 0.04, side: 2.5, deck: 2.72 },
	{ x: 16.05, keel: 2.2, chine: [0.06, 2.24], beam: 0.08, flare: 0.01, side: 2.4, deck: 2.46 },
];
const BE200_K = 1 / (12 * 0.0625);
const BE200_FLOOR = 2.15;
const BE200_SEAT: Xyz = [12.05, BE200_FLOOR + 0.45 * BE200_K, -0.7];
/** The scoops, let down under the afterbody just aft of the step: the foot of each, where it takes the water. */
export const BE200_SCOOPS: readonly Xyz[] = [
	[-2.4, 0.06, -0.55],
	[-2.4, 0.06, 0.55],
];
/** The water tanks' doors in the forebody's bottom, either side of the keel: their middles, and how long each pair is (x). */
export const BE200_DOORS = { at: [[1.0, 0.17, -0.72] as Xyz, [1.0, 0.17, 0.72] as Xyz], length: 3.7 } as const;
const BE200_WING: Rib[] = [
	{ x: 3.4, y: 4.45, z: 0, c: 6.0, t: 0.8 },
	{ x: 2.4, y: 4.4, z: 2.2, c: 5.4, t: 0.72 },
	{ x: -1.66, y: 4.22, z: 11.0, c: 3.0, t: 0.42 },
	{ x: -2.86, y: 4.15, z: 13.6, c: 2.4, t: 0.34 },
	{ x: -4.1, y: 4.08, z: 16.39, c: 1.6, t: 0.2 },
];
/**
 * The Beriev Be-200ES of EMERCOM, Russia's ministry for emergencies: a jet amphibian of 2003 that fights fires, 32 m
 * long and 32.8 m across, drawn at three quarters of that. A long slender stepped hull with an airliner's nose and
 * cockpit glazing, white over a light grey bottom with EMERCOM's blue band and orange stripe its whole length, and a
 * row of lit cabin windows. Its swept wing sits high on the hull with a float on a pylon near each tip; its two
 * D-436TP turbofans stand on pylons above the wing roots, out of the spray; the swept fin carries the tailplane on top,
 * banded blue and orange. Under the afterbody, just aft of the step, two little scoops are let down to take up twelve
 * tonnes of water on the run, and the tanks drop it through the doors in the forebody's bottom (`BE200_SCOOPS`,
 * `BE200_DOORS`).
 */
const be200 = () => {
	const c = BE200_CUTS.length;
	const paint = (band: number, x: number): Rgb => {
		if (band >= 5 + c && x > BE200_COCKPIT.from && x < BE200_COCKPIT.to) return COCKPIT;
		if (band < 0 || x > 15.6) return BE200.under;
		if (band <= 1) return BE200.bottom;
		if (x > BE200_COCKPIT.to && x < 14.6 && band >= 4 + c) return DARK;
		if (band === 3) return BE200.blue;
		if (band === 4) return BE200.orange;
		return BE200.white;
	};
	const { white, under, blue, orange } = BE200;
	const k = BE200_K;
	const tipBand = between(BE200_WING[3]!, BE200_WING[4]!, 0.7);
	return mergeGeometries([
		loft(
			BE200_FRAMES.map((f) => section(f, BE200_CUTS)),
			paint,
		),
		// The cockpit: two seats, the panel and glare shield, the co-pilot's yoke, and the airliner's glazing over them.
		...seat(BE200_SEAT, k),
		...seat([BE200_SEAT[0], BE200_SEAT[1], -BE200_SEAT[2]], k),
		p(box(0.25, 0.5, 2.0, 12.9, 3.0, 0), DARK),
		p(box(0.45, 0.06, 2.0, 12.8, 3.28, 0), DARK),
		...[-0.6, -0.25, 0.25, 0.6].map((z) => p(box(0.02, 0.22, 0.26, 12.76, 3.05, z), [0.2, 0.35, 0.45])),
		yoke(k, DARK).translate(BE200_SEAT[0] + 0.55 * k, BE200_SEAT[1] + 0.38 * k, -BE200_SEAT[2]),
		...canopy({ back: BE200_COCKPIT.from, side: 11.5, roof: 12.3, front: BE200_COCKPIT.to, sill: 3.3, foot: 3.5, top: 4.06, w: 1.42, rw: 1.0, t: 0.07, panes: 2, skin: white, frame: DARK }),
		// The cabin's windows, a row a side, and the crew door forward on the port side.
		...[-1, 1].flatMap((s) => Array.from({ length: 12 }, (_, n) => -6.5 + n * 1.35).map((x) => p(box(0.32, 0.42, 0.06, x, 2.8, s * (hullAt(BE200_FRAMES, x).beam + 0.005)), WINDOW))),
		p(box(0.9, 1.7, 0.05, 9.9, 2.55, -(hullAt(BE200_FRAMES, 9.9).beam + 0.01)), shade(white, 0.82)),
		// The water: the tanks' doors in the forebody's bottom, and the two scoops let down aft of the step.
		...[-1, 1].flatMap((s) => [
			...[0.05, 1.95].map((x) => p(new THREE.BoxGeometry(1.75, 0.03, 0.55).rotateX(-s * 0.27).translate(x, 0.17, s * 0.72), BE200.door)),
			p(beam([-2.0, 0.6, s * 0.55], [-2.45, 0.08, s * 0.55], 0.12, 0.26), BE200.bottom),
			p(box(0.26, 0.06, 0.24, -2.36, 0.08, s * 0.55), DARK),
		]),
		// The wing, swept, with the fairing over its root; blue tips.
		p(blob(1, 0.6, 4.55, 0, [4.2, 0.5, 1.5], 8, 4), white),
		...wings([...BE200_WING.slice(0, 4), tipBand, BE200_WING[4]!], [[white, under], [white, under], [white, under], [white, under], [blue, blue]]),
		// The engines above the wing roots on their pylons: intake lip in blue, the fan's dark face, the exhaust.
		...[-1, 1].flatMap((s) => [
			pod(
				[
					[-5.4, 0.35],
					[-4.6, 0.55],
					[-2.0, 0.8],
					[0.3, 0.84],
					[0.8, 0.78],
				],
				[0, 6.35, s * 2.3],
				white,
				1,
				1,
				10,
			),
			p(ring(0.72, 0.1, 0, 0, 0, 10).rotateY(Math.PI / 2).translate(0.82, 6.35, s * 2.3), blue),
			disc(0.72, 0.72, 6.35, s * 2.3, DARK, 1, 1, 10),
			disc(0.36, -5.42, 6.35, s * 2.3, DARK),
			p(box(1.6, 0.04, 0.05, -1.5, 6.35, s * (2.3 + 0.84)), orange),
			...finBay({ x: 0.2, y: 4.75, z: s * 2.3, c: 4.2, t: 0.35 }, { x: -0.3, y: 5.6, z: s * 2.3, c: 3.6, t: 0.3 }, white),
		]),
		// The floats on their pylons.
		...[-1, 1].flatMap((s) => [
			pod(
				[
					[-1.9, 0.04],
					[-1.2, 0.36],
					[0.2, 0.5],
					[1.3, 0.42],
					[1.8, 0.1],
					[1.95, 0.02],
				],
				[-3.6, 0.47, s * 13.6],
				white,
				0.9,
				0.85,
			),
			p(box(1.8, 0.03, 0.2, -3.3, 0.6, s * 13.6), blue),
			...finBay({ x: -2.9, y: 0.85, z: s * 13.6, c: 1.5, t: 0.2 }, { x: -3.0, y: 3.98, z: s * 13.6, c: 1.8, t: 0.18 }, white),
		]),
		// The fin, swept, white below a blue band and an orange cap, its fillet, and the tailplane across its top.
		...fin(
			[
				{ x: -6.8, y: 4.35, z: 0, c: 2.6, t: 0.3 },
				{ x: -9.3, y: 5.2, z: 0, c: 1.0, t: 0.2 },
			],
			[white],
		),
		...fin(
			[
				{ x: -9.3, y: 4.3, z: 0, c: 5.6, t: 0.55 },
				{ x: -11.55, y: 6.67, z: 0, c: 4.2, t: 0.43 },
				{ x: -12.5, y: 7.6, z: 0, c: 3.5, t: 0.37 },
				{ x: -13.4, y: 8.6, z: 0, c: 2.6, t: 0.3 },
			],
			[white, blue, orange],
		),
		...wings(
			[
				{ x: -13.2, y: 8.7, z: 0, c: 2.8, t: 0.3 },
				{ x: -15.4, y: 8.75, z: 5.2, c: 1.2, t: 0.14 },
			],
			[[white, under]],
		),
		p(blob(0.12, -3.0, 4.42, 0, [1.4, 1, 1], 6, 4), NAV_RED),
		...navLights([-4.3, 4.1, -16.42], [-4.3, 4.1, 16.42], [-16.08, 3.8, 0], 0.1),
	]);
};

// ---------------------------------------------------------------------------------------------------------------
// The Lun, as the Spasatel.
// ---------------------------------------------------------------------------------------------------------------

const LUN = { upper: [0.42, 0.5, 0.6] as Rgb, lower: [0.2, 0.24, 0.3] as Rgb, white: [0.92, 0.93, 0.94] as Rgb, boat: [0.96, 0.42, 0.1] as Rgb, ski: [0.32, 0.35, 0.4] as Rgb };
const LUN_CUTS = [0.36, 0.4];
const LUN_COCKPIT = { from: 26.8, to: 30.1 };
const LUN_FRAMES: Frame[] = [
	{ x: -37.0, keel: 6.4, chine: [0.3, 6.5], beam: 0.4, flare: 0.05, side: 8.5, deck: 8.9 },
	{ x: -31.0, keel: 4.1, chine: [1.6, 4.3], beam: 2.0, flare: 0.2, side: 9.1, deck: 9.9 },
	{ x: -22.0, keel: 1.8, chine: [2.9, 2.1], beam: 3.2, flare: 0.3, side: 9.3, deck: 10.35 },
	{ x: -12.0, keel: 0.75, chine: [3.4, 1.05], beam: 3.6, flare: 0.35, side: 9.3, deck: 10.4 },
	{ x: -12.0, keel: 0, chine: [3.4, 0.5], beam: 3.6, flare: 0.35, side: 9.3, deck: 10.4 },
	{ x: 6.0, keel: 0, chine: [3.45, 0.45], beam: 3.6, flare: 0.35, side: 9.2, deck: 10.3 },
	{ x: 15.0, keel: 0.2, chine: [3.3, 0.7], beam: 3.5, flare: 0.3, side: 9.0, deck: 10.1 },
	{ x: 24.0, keel: 1.0, chine: [2.9, 1.6], beam: 3.2, flare: 0.25, side: 8.6, deck: 9.8 },
	{ x: LUN_COCKPIT.from, keel: 1.4, chine: [2.7, 2.0], beam: 3.0, flare: 0.22, side: 8.4, deck: 9.6 },
	{ x: LUN_COCKPIT.from + 0.1, keel: 1.42, chine: [2.69, 2.02], beam: 2.99, flare: 0.22, side: 8.4, deck: 9.6, open: { w: 2.5, sill: 8.55, floor: 7.2 } },
	{ x: LUN_COCKPIT.to - 0.1, keel: 2.2, chine: [2.2, 2.8], beam: 2.6, flare: 0.2, side: 8.0, deck: 8.9, open: { w: 2.1, sill: 8.3, floor: 7.2 } },
	{ x: LUN_COCKPIT.to, keel: 2.22, chine: [2.2, 2.82], beam: 2.58, flare: 0.2, side: 7.98, deck: 8.85 },
	{ x: 33.0, keel: 3.2, chine: [1.5, 3.8], beam: 1.9, flare: 0.15, side: 7.3, deck: 7.95 },
	{ x: 35.5, keel: 4.3, chine: [0.8, 4.8], beam: 1.0, flare: 0.08, side: 6.5, deck: 7.0 },
	{ x: 36.8, keel: 5.0, chine: [0.15, 5.2], beam: 0.2, flare: 0.02, side: 5.8, deck: 6.1 },
];
/** Six tenths of true size: a person in the model is two thirds bigger than true. */
const LUN_K = 1 / (12 * 0.05);
const LUN_FLOOR = 7.2;
const LUN_SEAT: Xyz = [28.3, LUN_FLOOR + 0.45 * LUN_K, -1.1];
const LUN_WING: Rib[] = [
	{ x: 6.0, y: 3.4, z: 0, c: 22.0, t: 2.4 },
	{ x: 5.4, y: 3.1, z: 3.6, c: 21.0, t: 2.2 },
	{ x: 1.5, y: 1.9, z: 17.5, c: 14.0, t: 1.4 },
	{ x: 0.8, y: 1.75, z: 19.6, c: 13.0, t: 1.3 },
];
/** One of the Lun's turbofans, drawn about its own middle: the nacelle, the intake's lip and dark face, the exhaust. */
const turbofan = () =>
	mergeGeometries([
		p(
			turned(
				[
					[-3.4, 0.5],
					[-2.6, 0.82],
					[1.0, 0.95],
					[3.0, 0.92],
					[3.3, 0.85],
				],
				1,
				1,
				8,
			),
			LUN.upper,
		),
		disc(0.8, 3.26, 0, 0, DARK),
		p(ring(0.85, 0.08, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(3.3, 0, 0), METAL),
		disc(0.42, -3.42, 0, 0, DARK),
	]);
/**
 * The Lun, the Alekseyev bureau's ekranoplan of 1987: 73.8 m long, 44 m across and 19.2 m high, a ship that flies a
 * few metres over the sea on the cushion its wings trap against it. Drawn at six tenths of true size as the Spasatel,
 * the rescue ship the second hull was being built as: no launchers on its back, only a smooth spine and a recessed
 * orange rescue boat a side. A long boat hull, grey-blue over a darker bottom with a white line between, a hydro-ski
 * under the bow, a row of lit cabin windows and a white number; short broad wings with anhedral ending in endplates
 * and floats; the eight NK-87 turbofans on the canard pylons by the nose, four a side in pairs, tipped to blow under
 * the wings; the big glazed cockpit on top of the nose, the captain in the left seat at a yoke; and the great fin
 * with the tailplane across its top.
 */
const lun = () => {
	const c = LUN_CUTS.length;
	const paint = (band: number, x: number): Rgb => {
		if (band >= 5 + c && x > LUN_COCKPIT.from && x < LUN_COCKPIT.to) return COCKPIT;
		if (band < 0) return LUN.upper;
		if (x > LUN_COCKPIT.to && x < 33 && band >= 4 + c) return DARK;
		if (band <= 2) return LUN.lower;
		if (band === 3) return LUN.white;
		return LUN.upper;
	};
	const { upper, lower, white } = LUN;
	const k = LUN_K;
	const engines = [-1, 1].flatMap((s) =>
		[5.4, 7.8].flatMap((z) =>
			[6.75, 8.95].map((y) =>
				turbofan()
					.rotateZ(0.14)
					.translate(26.0, y, s * z),
			),
		),
	);
	return mergeGeometries([
		loft(
			LUN_FRAMES.map((f) => section(f, LUN_CUTS)),
			paint,
		),
		// The cockpit: two seats, the panel and glare shield, the co-pilot's yoke, the many-paned canopy faired aft.
		...seat(LUN_SEAT, k),
		...seat([LUN_SEAT[0], LUN_SEAT[1], -LUN_SEAT[2]], k),
		p(box(0.4, 0.8, 4.2, 29.85, 8.0, 0), DARK),
		p(box(0.7, 0.1, 4.4, 29.7, 8.46, 0), DARK),
		yoke(k, DARK).translate(LUN_SEAT[0] + 0.55 * k, LUN_SEAT[1] + 0.38 * k, -LUN_SEAT[2]),
		...canopy({ back: LUN_COCKPIT.from, side: 27.4, roof: 28.6, front: LUN_COCKPIT.to, sill: 8.5, foot: 8.85, top: 10.3, w: 2.95, rw: 2.2, t: 0.12, panes: 4, skin: upper, frame: DARK }),
		p(
			faces(
				[
					[LUN_COCKPIT.from, 10.42, 2.2],
					[LUN_COCKPIT.from, 10.42, -2.2],
					[LUN_COCKPIT.from, 8.6, 2.9],
					[LUN_COCKPIT.from, 8.6, -2.9],
					[23.0, 9.7, 1.8],
					[23.0, 9.7, -1.8],
				],
				[
					[0, 1, 5, 4],
					[0, 4, 2],
					[1, 3, 5],
					[2, 3, 5, 4],
					[0, 2, 3, 1],
				],
				[25.0, 9.4, 0],
			),
			upper,
		),
		// The smooth spine along the back, and a rescue boat in its recess either side of it.
		pod(
			[
				[-20.0, 0.1],
				[-16.0, 1.0],
				[8.0, 1.1],
				[16.0, 0.8],
				[20.0, 0.1],
			],
			[0, 10.2, 0],
			upper,
			0.55,
			1,
			10,
		),
		...[-1, 1].flatMap((s) => [p(box(7.4, 0.3, 1.8, -4.5, 10.12, s * 2.1), DARK), p(blob(1, -4.5, 10.32, s * 2.1, [3.3, 0.45, 0.72], 8, 4), LUN.boat), p(box(2.2, 0.3, 1.0, -4.2, 10.62, s * 2.1), white)]),
		// The cabin's windows, a boarding door each side with an orange surround, and the white number on the bow.
		...[-1, 1].flatMap((s) => [
			...Array.from({ length: 11 }, (_, n) => -10 + n * 3).map((x) => p(box(0.9, 0.9, 0.1, x, 6.4, s * (hullAt(LUN_FRAMES, x).beam + 0.02)), WINDOW)),
			p(box(3.3, 3.6, 0.1, 21.5, 5.6, s * (hullAt(LUN_FRAMES, 21.5).beam + 0.01)), LUN.boat),
			p(box(2.7, 3.0, 0.14, 21.5, 5.6, s * (hullAt(LUN_FRAMES, 21.5).beam + 0.02)), shade(upper, 0.7)),
			...figures("01", 1.8, s > 0 ? 15.5 : 18.6, 5.2, s * (hullAt(LUN_FRAMES, 17).beam + 0.03), white),
		]),
		// The hydro-ski under the bow on its struts.
		p(box(9.0, 0.25, 2.6, 21.0, 0.16, 0), LUN.ski),
		...[17.5, 24.0].map((x) => p(box(0.6, hullAt(LUN_FRAMES, x).keel, 0.5, x, hullAt(LUN_FRAMES, x).keel / 2 + 0.2, 0), LUN.ski)),
		// The wings, broad and drooping, with white walkway lines and a flap's hinge line; an endplate and a float at each tip.
		...wings(LUN_WING, [[upper, lower]]),
		...[-1, 1].flatMap((s) => [
			p(beam([3.0, 3.9, s * 4.0], [-0.6, 2.85, s * 16.0], 0.18, 0.05), white),
			p(beam([-12.4, 3.0, s * 4.0], [-10.8, 2.0, s * 16.5], 0.18, 0.05), DARK),
			pod(
				[
					[-8.0, 0.05],
					[-6.0, 0.9],
					[0.0, 1.35],
					[5.0, 1.2],
					[7.5, 0.4],
					[8.0, 0.05],
				],
				[-5.7, 1.4, s * 20.8],
				lower,
				1,
				0.85,
			),
			...finBay({ x: 1.6, y: 1.6, z: s * 20.8, c: 13.0, t: 0.5 }, { x: -2.0, y: 4.6, z: s * 20.8, c: 8.0, t: 0.3 }, upper),
			p(box(5.0, 0.12, 0.6, -6.0, 2.78, s * 20.8), white),
		]),
		// The canard pylons and the eight engines on them.
		...wings(
			[
				{ x: 27.0, y: 7.6, z: 2.6, c: 8.0, t: 1.2 },
				{ x: 25.8, y: 7.9, z: 9.6, c: 5.6, t: 0.8 },
			],
			[[upper, lower]],
		),
		...engines,
		// The fin, the tailplane across its top, and the bullet where they meet.
		...fin(
			[
				{ x: -19.0, y: 9.8, z: 0, c: 17.0, t: 1.5 },
				{ x: -29.4, y: 18.2, z: 0, c: 7.6, t: 0.8 },
			],
			[upper],
		),
		p(beam([-34.5, 10.2, 0], [-36.4, 17.8, 0], 0.1, 0.75), white),
		...wings(
			[
				{ x: -27.6, y: 18.3, z: 0, c: 8.6, t: 0.8 },
				{ x: -31.5, y: 18.5, z: 7.8, c: 4.4, t: 0.4 },
			],
			[[upper, lower]],
		),
		pod(
			[
				[-5.0, 0.1],
				[-3.8, 0.55],
				[0, 0.72],
				[2.6, 0.45],
				[3.5, 0.1],
			],
			[-31.0, 18.45, 0],
			upper,
		),
		p(blob(0.2, 0, 10.85, 0, [1.4, 1, 1], 6, 4), NAV_RED),
		...navLights([1.7, 3.2, -21.0], [1.7, 3.2, 21.0], [-37.1, 8.7, 0], 0.22),
	]);
};

/** The Be-12's propeller: four dark blades 4.85 m across with yellow tips, and a grey spinner. */
const be12Prop = propeller({ blades: 4, r: 2.42, chord: 0.42, hub: 0.45, blade: DARK, tip: TIP_YELLOW, spinner: BE12.spinner });

/**
 * The craft, each drawn in metres (see the file's head) and set into the world by its `scale`: the MBR-2 at true size,
 * the Be-12 and Be-200 at three quarters, the Lun at six tenths.
 */
export const BERIEVS = {
	mbr2: {
		hull: mbr2,
		spinners: [{ make: propeller({ blades: 4, r: 1.5, chord: 0.22, hub: 0.2, pusher: true, blade: MBR.wood, tip: TIP_YELLOW, spinner: MBR.olive }), at: MBR_PROP }],
		scale: 1 / 12,
		helm: seated(MBR_SEAT, 1.0, 1, 0.16, DARK),
		sling: [0.4, -0.05, 0],
	},
	be12: {
		hull: be12,
		spinners: [-1, 1].map((s) => ({ make: be12Prop, at: [BE12_ENGINE.x, BE12_ENGINE.y, s * BE12_ENGINE.z] as Xyz })),
		scale: 0.0625,
		helm: seated(BE12_SEAT, BE12_FLOOR, BE12_K, 0.14, DARK),
		sling: [1.0, -0.05, 0],
	},
	be200: {
		hull: be200,
		spinners: [],
		scale: 0.0625,
		helm: seated(BE200_SEAT, BE200_FLOOR, BE200_K, 0.14, DARK),
		sling: [0.2, -0.05, 0],
	},
	lun: {
		hull: lun,
		spinners: [],
		scale: 0.05,
		helm: seated(LUN_SEAT, LUN_FLOOR, LUN_K, 0.16, DARK),
		sling: [-1.5, -0.05, 0],
	},
} satisfies Record<"mbr2" | "be12" | "be200" | "lun", CraftModel>;
