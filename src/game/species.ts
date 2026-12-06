/**
 * The open water's animals, as models: jellies, the shoaling fish and what hunts them, the big slow filter feeder of
 * warm water, and the whales and seals of the cold. Each is drawn many at a time (see `pelagic.ts`), and every part of
 * it is moved in the vertex shader: a fin or a fluke turned about its joint, a bell squeezed as it pulses, a tentacle
 * swaying more toward its end, a sail raised or folded, and the whole body thrown by the wave that runs down it.
 *
 * Each is modelled one unit long, nose toward +x (for a jelly, the top of its bell), and drawn at its real length.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FRAGMENT, mix, type Rgb, smooth, tinted } from "./shapes";

type Geo = THREE.BufferGeometry;
type Paint = Rgb | ((x: number, y: number, z: number) => Rgb);

/** Metres to the world's units: a person 1.7 m tall stands 0.14. */
export const METRE = 1 / 12;

const ramp = (x: number, from: number, to: number, a: number, b: number) => a + (b - a) * smooth(from, to, x);

/** A body turned from a profile: `stations` are [x along the body, radius], tail first; pressed to a height and width. */
export const turned = (stations: readonly (readonly [number, number])[], height: number, width: number, around = 16, detail = 5): Geo => {
	const first = stations[0] ?? [0, 0];
	const last = stations[stations.length - 1] ?? [0, 0];
	const points = [[first[0] - 0.004, 0] as const, ...stations, [last[0] + 0.004, 0] as const].map(([x, r]) => new THREE.Vector2(r, x));
	const lathe = new THREE.LatheGeometry(new THREE.SplineCurve(points).getPoints(stations.length * detail), around);
	lathe.rotateZ(-Math.PI / 2);
	lathe.scale(1, height, width);
	lathe.computeVertexNormals();
	return lathe;
};
/** Presses a turned body: at each point along it, how much taller the back is, how much deeper the belly, and how wide. */
const sculpt = (geometry: Geo, form: (x: number) => readonly [top: number, bottom: number, width: number]): Geo => {
	const at = geometry.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const [top, bottom, width] = form(at.getX(i));
		at.setY(i, at.getY(i) * (at.getY(i) > 0 ? top : bottom));
		at.setZ(i, at.getZ(i) * width);
	}
	geometry.computeVertexNormals();
	return geometry;
};
/** A fin cut from a flat outline in the x–y plane, with softened edges; `thick` is how fat it is at the root. */
const blade = (outline: readonly (readonly [number, number])[], thick: number, segments = 6): Geo => {
	const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
	const cut = new THREE.ExtrudeGeometry(shape, { depth: thick * 0.4, bevelEnabled: true, bevelThickness: thick * 0.3, bevelSize: thick * 0.4, bevelSegments: 1, curveSegments: segments });
	cut.translate(0, 0, -thick * 0.2);
	return cut;
};
/** The same fin laid flat in the water plane (x–z), for flukes, wings and paddles. */
export const flat = (outline: readonly (readonly [number, number])[], thick: number): Geo => blade(outline, thick).rotateX(Math.PI / 2);
export const orb = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, around = 8, up = 6): Geo => new THREE.SphereGeometry(r, around, up).scale(sx, sy, sz).translate(x, y, z);
const pair = <T>(make: (side: 1 | -1) => T): T[] => [make(1), make(-1)];
/** Both sides of an outline in the water plane: its z mirrored. */
export const side = (outline: readonly (readonly [number, number])[], s: number) => outline.map(([x, z]) => [x, z * s] as const);
/** Dark above shading to pale below: `line` is where they meet (-1 belly to 1 back), `soft` how gradual. */
export const countershade =
	(back: Rgb, belly: Rgb, height: number, line: number, soft: number, extra?: (x: number, y: number, z: number, base: Rgb) => Rgb) =>
	(x: number, y: number, z: number): Rgb => {
		const base = mix(belly, back, smooth(line - soft, line + soft, y / height));
		return extra ? extra(x, y, z, base) : base;
	};
/** A thin tube from one point to another, `sides` round, tapering from `r0` to `r1`: a tentacle, an arm, a tusk. */
export const tube = (from: readonly [number, number, number], to: readonly [number, number, number], r0: number, r1: number, sides = 3, rings = 6, curl = 0): Geo => {
	const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
	const path = new THREE.CatmullRomCurve3(
		Array.from({ length: 5 }, (_, n) => {
			const t = n / 4;
			// A gentle S down its length, so a hanging thing is not ruled straight.
			return a
				.clone()
				.lerp(b, t)
				.add(new THREE.Vector3(0, curl * Math.sin(t * Math.PI * 1.4), curl * 0.6 * Math.sin(t * Math.PI * 2.1)));
		}),
	);
	const g = new THREE.TubeGeometry(path, rings, 1, sides, false);
	// Taper it: each ring is pulled in toward the path by how far along it is.
	const at = g.getAttribute("position");
	const points = path.getSpacedPoints(rings);
	for (let i = 0; i < at.count; i++) {
		const ring = Math.floor(i / (sides + 1));
		const centre = points[Math.min(ring, rings)] ?? a;
		const r = r0 + (r1 - r0) * (ring / rings);
		at.setXYZ(i, centre.x + (at.getX(i) - centre.x) * r, centre.y + (at.getY(i) - centre.y) * r, centre.z + (at.getZ(i) - centre.z) * r);
	}
	g.computeVertexNormals();
	return g;
};

/** How each part of an animal moves: see `SWIMMING`. */
export const Move = {
	/** Turned about its joint on x, y or z: by its beat and by the animal's pose. */
	TurnX: 0,
	TurnY: 1,
	TurnZ: 2,
	/** A bell or a mantle, squeezed in round the body's axis as it pulses. */
	Bell: 3,
	/** Something that hangs and trails: a tentacle, an oral arm, a squid's arm. */
	Trail: 4,
	/** A fin raised (pose 1) or folded down along the back (pose 0). */
	Raise: 5,
	/** A fin spread out sideways (pose 1) or folded back along the flank (pose 0). */
	Spread: 6,
	/** Only some have it (a narwhal's tusk): drawn at the size the animal says. */
	Grown: 7,
} as const;
export type Move = (typeof Move)[keyof typeof Move];
export interface Rig {
	move: Move;
	/** The joint, in the animal's own unit-long frame; for a bell, x of its top and of its rim. */
	pivot: readonly [number, number, number];
	/** Turned: how far it beats (radians), where in the beat (0 to 1), which way, and how far the pose turns it. Bell: how far in it is squeezed, and drawn up. Trail: how far it sways, the wave down it, how much it is carried in with the bell, how much it gathers in behind. Raise and spread: how far down it folds (its share of full height), and how far back it leans as it does. */
	swing: readonly [number, number, number, number];
}
/** One part: its shape, painted, and how it moves (none for the body itself). */
export interface Part {
	geometry: Geo;
	rig?: Rig;
	/** How much of it glows (0 to 1), where it does. */
	glow?: number | ((x: number, y: number, z: number) => number);
	/** How much the water shows through it: a jelly's bell. */
	glass?: number;
	/** For a trail: how far along it a point is, 0 at its root to 1 at its tip. */
	along?: (x: number, y: number, z: number) => number;
}
export interface Species {
	geometry: Geo;
	rigs: Rig[];
	/** Length nose to tail (for a jelly, across its bell), world units. */
	length: number;
	/** Beats a second at its cruise; and that cruise, world units a second. */
	beat: number;
	cruise: number;
	/** The wave down its body: which way it throws it, how far by distance back from the nose (`a + b s + c s²`), and how quickly it goes round along it. */
	bend: "side" | "up" | "none";
	reach: readonly [number, number, number];
	wave: number;
	/** The colour it glows, where it glows. */
	glow: Rgb;
	/** How far its parts reach from its middle in its own frame, for keeping it under the surface: up, down, ahead, behind. */
	reachUp: number;
	reachDown: number;
}

export const part = (geometry: Geo, paint: Paint, more: Omit<Part, "geometry"> = {}): Part => ({ geometry: tinted(geometry, paint), ...more });

/** Gathers an animal's parts into one geometry, each point told which part it is (and how far along a trail), whether it glows, and how glassy it is. */
export const build = (parts: Part[], spec: Omit<Species, "geometry" | "rigs" | "reachUp" | "reachDown">): Species => {
	const rigs: Rig[] = [];
	const made = parts.map((one) => {
		const g = one.geometry;
		const at = g.getAttribute("position");
		let k = 0;
		if (one.rig) {
			rigs.push(one.rig);
			k = rigs.length;
		}
		const rig = new Float32Array(at.count * 3);
		for (let i = 0; i < at.count; i++) {
			const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
			const along = one.along ? Math.min(1, Math.max(0, one.along(x, y, z))) : 0;
			const glow = typeof one.glow === "function" ? one.glow(x, y, z) : (one.glow ?? 0);
			rig.set([k + along * 0.98, glow, one.glass ?? 0], i * 3);
		}
		g.setAttribute("aRig", new THREE.BufferAttribute(rig, 3));
		return g;
	});
	if (rigs.length > 7) throw new Error("species: no more than seven moving parts");
	const geometry = mergeGeometries(made);
	geometry.computeBoundingBox();
	const box = geometry.boundingBox ?? new THREE.Box3();
	return { ...spec, geometry, rigs, reachUp: box.max.y, reachDown: -box.min.y };
};

const EYE: Rgb = [0.03, 0.03, 0.04];
const SILVER: Rgb = [0.86, 0.88, 0.9];
const WHITE: Rgb = [0.94, 0.94, 0.93];
/** A paint that is a signal to the fragment shader: the skin is worked out there, pixel by pixel (see `SKINS`). */
const SKIN = { whaleShark: [-1, 0, 0], harpSeal: [-2, 0, 0], narwhal: [-3, 0, 0] } as const satisfies Record<string, Rgb>;

/** An eye: a dark ball with a pale ring round it, on both sides. */
export const eyes = (r: number, x: number, y: number, z: number, ring: Rgb = [0.75, 0.72, 0.6]): Part[] => [...pair((s) => part(orb(r * 0.72, x, y, z * s), EYE)), ...pair((s) => part(orb(r, x - r * 0.12, y, z * s * 0.99, 1, 1, 0.55), mix(ring, EYE, 0.45)))];

// ── Shoaling fish ───────────────────────────────────────────────────────────────────────────────────────────────

/** A small silver fish that shoals: a sardine (dark spots along its flank) or a herring. Few triangles: hundreds are drawn. */
const forage = (back: Rgb, flank: Rgb, length: number, spots: boolean): Species => {
	const body = turned(
		[
			[-0.4, 0.016],
			[-0.32, 0.034],
			[-0.16, 0.08],
			[0.04, 0.1],
			[0.22, 0.092],
			[0.36, 0.068],
			[0.46, 0.036],
			[0.5, 0.01],
		],
		1,
		0.52,
		7,
		2,
	);
	sculpt(body, (x) => [1, ramp(x, -0.2, 0.2, 0.9, 1.05), 1]);
	const skin = countershade(back, SILVER, 0.1, 0.25, 0.25, (x, y, _z, base) => {
		// A gleam of colour where the back meets the silver, and a sardine's row of dark spots along it.
		const band = smooth(0.0, 0.03, y) * smooth(0.07, 0.04, y);
		let c = mix(base, flank, band * 0.6);
		if (spots && y > 0.02 && y < 0.06 && x > -0.1 && x < 0.3 && Math.sin(x * 60) > 0.55) c = mix(c, [0.12, 0.16, 0.2], 0.8);
		return c;
	});
	const TAIL = [
		[0.03, 0],
		[-0.05, 0.08],
		[-0.12, 0.13],
		[-0.09, 0.05],
		[-0.1, 0],
		[-0.09, -0.05],
		[-0.12, -0.13],
		[-0.05, -0.08],
	] as const;
	return build(
		[
			part(body, skin),
			part(blade(TAIL, 0.01, 2).translate(-0.38, 0, 0), mix(back, SILVER, 0.4)),
			part(blade([[0.05, 0], [0.0, 0.07], [-0.05, 0]] as const, 0.008, 1).translate(0.04, 0.085, 0), back),
			...pair((s) => part(orb(0.022, 0.39, 0.02, 0.03 * s, 1, 1, 0.5, 6, 4), EYE)),
		],
		{ length, beat: 3.2, cruise: 0.25, bend: "side", reach: [0.015, -0.05, 0.18], wave: 6.5, glow: [0, 0, 0] },
	);
};
export const sardine = () => forage([0.13, 0.3, 0.42], [0.35, 0.6, 0.62], 0.21 * METRE, true);
export const herring = () => forage([0.1, 0.2, 0.32], [0.35, 0.45, 0.62], 0.3 * METRE, false);

/** A lunate tail: a crescent standing upright, tips swept back. `tall` is the reach of each tip above and below. */
const crescent = (tall: number, back: number): (readonly [number, number])[] => [
	[0.03, 0],
	[-0.01, tall * 0.35],
	[-back * 0.55, tall * 0.78],
	[-back, tall],
	[-back * 0.78, tall * 0.62],
	[-back * 0.52, tall * 0.2],
	[-back * 0.5, 0],
	[-back * 0.52, -tall * 0.2],
	[-back * 0.78, -tall * 0.62],
	[-back, -tall],
	[-back * 0.55, -tall * 0.78],
	[-0.01, -tall * 0.35],
];

/** A yellowfin tuna: steel blue and silver with a gold stripe, long yellow sickle fins, yellow finlets, and a crescent tail. */
export const tuna = (): Species => {
	const [BACK, BELLY, GOLD, YELLOW] = [
		[0.04, 0.08, 0.22],
		[0.88, 0.9, 0.92],
		[0.78, 0.66, 0.2],
		[0.98, 0.78, 0.08],
	] as const;
	const body = sculpt(
		turned(
			[
				[-0.4, 0.012],
				[-0.34, 0.026],
				[-0.24, 0.064],
				[-0.08, 0.112],
				[0.08, 0.13],
				[0.22, 0.122],
				[0.34, 0.096],
				[0.43, 0.062],
				[0.49, 0.028],
				[0.5, 0.008],
			],
			1,
			0.78,
			14,
			4,
		),
		(x) => [1, 1.04, ramp(x, -0.38, -0.25, 1.45, 1)],
	);
	const skin = countershade(BACK, BELLY, 0.13, 0.05, 0.22, (x, y, _z, base) => {
		const v = y / 0.13;
		// The gold stripe down the flank, from behind the eye to the tail stock.
		const stripe = smooth(-0.05, 0.08, v) * smooth(0.32, 0.18, v) * smooth(-0.32, -0.18, x) * smooth(0.42, 0.3, x);
		let c = mix(base, GOLD, stripe * 0.75);
		// Faint pale bars of dots down the belly.
		if (v < -0.1 && v > -0.6 && x < 0.25 && x > -0.25 && Math.sin(x * 120) > 0.75) c = mix(c, [0.98, 0.98, 1], 0.4);
		// The dark gill cover.
		if (x > 0.33 && x < 0.37 && v > -0.4) c = mix(c, BACK, 0.5);
		return c;
	});
	const SICKLE = [
		[0.06, 0],
		[0.03, 0.06],
		[-0.03, 0.14],
		[-0.075, 0.2],
		[-0.06, 0.12],
		[-0.045, 0.05],
		[-0.04, 0],
	] as const;
	const finlets = (up: 1 | -1) =>
		Array.from({ length: 7 }, (_, n) => {
			const x = -0.13 - n * 0.033;
			return part(
				blade(
					[
						[0.012, 0],
						[-0.008, 0.022 * up],
						[-0.018, 0],
					] as const,
					0.005,
					1,
				).translate(x, up * ramp(x, -0.34, -0.13, 0.03, 0.085), 0),
				YELLOW,
			);
		});
	const PECTORAL = [
		[0.03, 0],
		[0.0, 0.04],
		[-0.08, 0.11],
		[-0.15, 0.15],
		[-0.12, 0.09],
		[-0.06, 0.02],
		[-0.03, 0],
	] as const;
	return build(
		[
			part(body, skin),
			// The first dorsal, folded low; the second, and the anal fin under it, long yellow sickles.
			part(blade([[0.1, 0], [0.06, 0.05], [0.0, 0.04], [-0.04, 0]] as const, 0.01).translate(0.12, 0.115, 0), BACK),
			part(blade(SICKLE, 0.012).translate(-0.04, 0.1, 0), YELLOW),
			part(blade(SICKLE.map(([x, y]) => [x, -y] as const).reverse(), 0.012).translate(-0.04, -0.1, 0), YELLOW),
			...finlets(1),
			...finlets(-1),
			// Keels on the tail stock.
			...pair((s) => part(orb(0.05, -0.36, 0, 0.02 * s, 1, 0.22, 0.3), BACK)),
			...pair((s) => part(flat(side(PECTORAL, s), 0.01).rotateX(0.35 * s).translate(0.3, 0.0, 0.07 * s), mix(BACK, YELLOW, 0.15))),
			part(orb(0.012, 0.13, -0.11, 0, 2.2, 0.8, 0.5), YELLOW),
			...eyes(0.022, 0.41, 0.022, 0.048, [0.6, 0.55, 0.4]),
			{ geometry: tinted(blade(crescent(0.22, 0.13), 0.012).translate(-0.4, 0, 0), (_x, y) => mix(BACK, [0.2, 0.25, 0.35], smooth(0.1, 0.2, Math.abs(y)))), rig: { move: Move.TurnY, pivot: [-0.4, 0, 0], swing: [0.4, 0.3, 1, 0] } },
		],
		{ length: 1.8 * METRE, beat: 2.6, cruise: 0.5, bend: "side", reach: [0.008, -0.03, 0.08], wave: 5, glow: [0, 0, 0] },
	);
};

/** A sailfish: a long bill, a great blue sail it raises to herd a shoal, rows of pale blue spots down its flank. Pose is how far the sail is up. */
export const sailfish = (): Species => {
	const [BACK, BELLY, SPOT, SAIL] = [
		[0.04, 0.07, 0.2],
		[0.86, 0.88, 0.9],
		[0.45, 0.72, 0.98],
		[0.08, 0.2, 0.52],
	] as const;
	const body = sculpt(
		turned(
			[
				[-0.4, 0.01],
				[-0.33, 0.022],
				[-0.2, 0.046],
				[-0.02, 0.066],
				[0.14, 0.07],
				[0.25, 0.06],
				[0.3, 0.042],
				[0.33, 0.02],
				[0.34, 0.006],
			],
			1,
			0.62,
			12,
			4,
		),
		(x) => [1, 1.05, ramp(x, -0.38, -0.28, 1.3, 1)],
	);
	const skin = countershade(BACK, BELLY, 0.066, 0.15, 0.25, (x, y, _z, base) => {
		const v = y / 0.066;
		// Upright rows of pale blue spots down the flank: brightest when it is lit up to hunt.
		if (v > -0.35 && v < 0.55 && x > -0.3 && x < 0.24 && Math.sin(x * 110) > 0.55 && Math.sin(v * 9) > -0.2) return mix(base, SPOT, 0.85);
		return base;
	});
	const SAIL_SHAPE = [
		[0.04, 0],
		[0.03, 0.16],
		[-0.02, 0.22],
		[-0.1, 0.235],
		[-0.2, 0.22],
		[-0.3, 0.17],
		[-0.38, 0.1],
		[-0.43, 0.04],
		[-0.45, 0],
	] as const;
	const sailPaint = (x: number, y: number): Rgb => {
		// Darker toward its edge, with black spots between the spines.
		const spot = Math.sin(x * 70) * Math.sin(y * 60) > 0.72;
		return spot ? [0.03, 0.05, 0.12] : mix(SAIL, [0.04, 0.08, 0.25], smooth(0.08, 0.2, y));
	};
	return build(
		[
			part(body, skin),
			// The bill: a long spear from the upper jaw.
			part(new THREE.ConeGeometry(0.009, 0.2, 6).rotateZ(-Math.PI / 2).translate(0.43, 0.006, 0), [0.1, 0.11, 0.14]),
			part(orb(0.01, 0.335, -0.01, 0, 2, 0.7, 1), [0.2, 0.2, 0.24]),
			{ geometry: tinted(blade(SAIL_SHAPE, 0.008, 10).translate(0.25, 0.05, 0), sailPaint), rig: { move: Move.Raise, pivot: [0.25, 0.05, 0], swing: [0.12, 0.9, 0, 0] } },
			part(blade([[0.03, 0], [-0.02, 0.03], [-0.04, 0]] as const, 0.006).translate(-0.27, 0.025, 0), BACK),
			part(blade([[0.05, 0], [-0.02, -0.06], [-0.05, 0]] as const, 0.008).translate(-0.1, -0.05, 0), BACK),
			// The long thin pelvic fins under the chest, trailed back.
			...pair((s) => part(tube([0.2, -0.06, 0.008 * s], [0.02, -0.11, 0.02 * s], 0.006, 0.002, 3, 4), BACK)),
			...pair((s) => part(flat(side([[0.03, 0], [-0.05, 0.06], [-0.11, 0.08], [-0.04, 0]] as const, s), 0.008).rotateX(0.5 * s).translate(0.24, -0.02, 0.04 * s), BACK)),
			...eyes(0.017, 0.3, 0.018, 0.028, [0.5, 0.5, 0.45]),
			{ geometry: tinted(blade(crescent(0.17, 0.12), 0.01).translate(-0.4, 0, 0), BACK), rig: { move: Move.TurnY, pivot: [-0.4, 0, 0], swing: [0.35, 0.3, 1, 0] } },
		],
		{ length: 2.8 * METRE, beat: 2, cruise: 0.55, bend: "side", reach: [0.008, -0.035, 0.09], wave: 5, glow: [0, 0, 0] },
	);
};

/** A flying fish: blue above, silver below, with great clear wings it spreads to glide (pose 1) and folds to swim. */
export const flyingFish = (): Species => {
	const [BACK, BELLY, WING] = [
		[0.06, 0.16, 0.42],
		[0.9, 0.92, 0.95],
		[0.34, 0.44, 0.58],
	] as const;
	const body = turned(
		[
			[-0.38, 0.016],
			[-0.3, 0.03],
			[-0.12, 0.062],
			[0.1, 0.074],
			[0.3, 0.066],
			[0.42, 0.044],
			[0.5, 0.012],
		],
		1,
		0.92,
		10,
		3,
	);
	const WINGS = [
		[0.035, 0],
		[0.03, 0.1],
		[-0.03, 0.26],
		[-0.12, 0.38],
		[-0.2, 0.4],
		[-0.25, 0.34],
		[-0.2, 0.22],
		[-0.12, 0.1],
		[-0.06, 0],
	] as const;
	// The rays of the wing, darker, and its clear membrane between them.
	const wingPaint = (x: number, _y: number, z: number): Rgb => (Math.sin(Math.atan2(Math.abs(z), x + 0.08) * 30) > 0.6 ? mix(WING, BACK, 0.5) : WING);
	const HIND = [
		[0.025, 0],
		[0.0, 0.08],
		[-0.06, 0.14],
		[-0.11, 0.12],
		[-0.07, 0.05],
		[-0.04, 0],
	] as const;
	// The tail's lower lobe is the longer: it is what it sculls with at the surface to take off again.
	const TAIL = [
		[0.03, 0],
		[-0.05, 0.08],
		[-0.12, 0.12],
		[-0.09, 0.04],
		[-0.1, 0],
		[-0.12, -0.08],
		[-0.19, -0.16],
		[-0.06, -0.06],
	] as const;
	return build(
		[
			part(body, countershade(BACK, BELLY, 0.07, 0.0, 0.35)),
			{ geometry: tinted(flat(side(WINGS, 1), 0.008).rotateX(-0.12), wingPaint).translate(0.24, 0.03, 0.04), rig: { move: Move.Spread, pivot: [0.24, 0.03, 0.04], swing: [0.12, 0.55, 0, 0] }, glass: 0.35 },
			{ geometry: tinted(flat(side(WINGS, -1), 0.008).rotateX(0.12), wingPaint).translate(0.24, 0.03, -0.04), rig: { move: Move.Spread, pivot: [0.24, 0.03, -0.04], swing: [0.12, 0.55, 0, 0] }, glass: 0.35 },
			{ geometry: tinted(mergeGeometries(pair((s) => flat(side(HIND, s), 0.006).translate(0, 0, 0.03 * s))), wingPaint).translate(-0.12, -0.03, 0), rig: { move: Move.Spread, pivot: [-0.12, -0.03, 0], swing: [0.2, 0.5, 0, 0] }, glass: 0.35 },
			part(blade(TAIL, 0.008).translate(-0.36, 0, 0), mix(BACK, WING, 0.3)),
			part(blade([[0.04, 0], [-0.02, 0.04], [-0.05, 0]] as const, 0.006).translate(-0.2, 0.05, 0), BACK),
			...eyes(0.03, 0.4, 0.02, 0.04, [0.8, 0.8, 0.78]),
		],
		{ length: 0.3 * METRE, beat: 4, cruise: 0.35, bend: "side", reach: [0.012, -0.04, 0.16], wave: 6, glow: [0, 0, 0] },
	);
};

/** A great barracuda: long and silver with an underbite of teeth, dark bars along its upper flank and black blotches toward the tail. */
export const barracuda = (): Species => {
	const [BACK, FLANK] = [
		[0.24, 0.31, 0.32],
		[0.8, 0.82, 0.83],
	] as const;
	const body = turned(
		[
			[-0.4, 0.012],
			[-0.34, 0.024],
			[-0.2, 0.048],
			[0.0, 0.064],
			[0.2, 0.062],
			[0.32, 0.052],
			[0.42, 0.034],
			[0.49, 0.012],
		],
		1,
		0.72,
		12,
		7,
	);
	const skin = countershade(BACK, FLANK, 0.06, 0.3, 0.25, (x, y, z, base) => {
		const v = y / 0.06;
		// Dark bars slanting back down the upper flank.
		if (v > -0.05 && x > -0.3 && x < 0.3 && Math.sin((x + v * 0.05) * 95) > 0.55) return mix(base, [0.12, 0.15, 0.17], 0.55);
		// Scattered black blotches low on the flank toward the tail.
		const h = Math.sin(x * 211 + z * 37) * Math.sin(x * 97 - y * 63);
		if (v < -0.1 && x < 0.05 && x > -0.32 && h > 0.82) return [0.06, 0.06, 0.07];
		return base;
	});
	const TAIL = [
		[0.03, 0],
		[-0.04, 0.07],
		[-0.1, 0.12],
		[-0.07, 0.04],
		[-0.08, 0],
		[-0.07, -0.04],
		[-0.1, -0.12],
		[-0.04, -0.07],
	] as const;
	return build(
		[
			part(body, skin),
			// The jutting lower jaw, and the fangs showing along it.
			part(orb(0.05, 0.46, -0.018, 0, 1.0, 0.18, 0.32), [0.55, 0.57, 0.58]),
			...[0, 1, 2, 3].flatMap((n) => pair((s) => part(new THREE.ConeGeometry(0.0035, 0.014, 3).translate(0.47 - n * 0.025, -0.008, 0.012 * s * (1 + n * 0.25)), WHITE))),
			part(blade([[0.05, 0], [0.0, 0.05], [-0.04, 0]] as const, 0.008).translate(0.08, 0.055, 0), BACK),
			part(blade([[0.04, 0], [-0.01, 0.04], [-0.05, 0.035], [-0.05, 0]] as const, 0.008).translate(-0.16, 0.042, 0), BACK),
			part(blade([[0.04, 0], [-0.01, -0.04], [-0.05, -0.035], [-0.05, 0]] as const, 0.008).translate(-0.16, -0.042, 0), mix(BACK, FLANK, 0.5)),
			...pair((s) => part(flat(side([[0.02, 0], [-0.04, 0.05], [-0.06, 0.04], [-0.03, 0]] as const, s), 0.006).rotateX(0.4 * s).translate(0.28, -0.02, 0.04 * s), mix(BACK, FLANK, 0.5))),
			...eyes(0.018, 0.39, 0.016, 0.03, [0.85, 0.72, 0.3]),
			part(blade(TAIL, 0.008).translate(-0.38, 0, 0), (_x, y) => mix([0.15, 0.17, 0.2], [0.85, 0.85, 0.85], smooth(0.08, 0.12, Math.abs(y)))),
		],
		{ length: 1.5 * METRE, beat: 1.6, cruise: 0.3, bend: "side", reach: [0.006, -0.03, 0.1], wave: 5.5, glow: [0, 0, 0] },
	);
};

// ── Sharks ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** A whale shark: the biggest fish there is, broad flat-headed, the wide mouth straight across its front, ridged along the back, dark and spotted white. Pose opens the mouth. */
export const whaleShark = (): Species => {
	const BELLY: Rgb = [0.88, 0.88, 0.86];
	const body = sculpt(
		turned(
			[
				[-0.42, 0.014],
				[-0.35, 0.03],
				[-0.22, 0.064],
				[-0.06, 0.095],
				[0.1, 0.108],
				[0.26, 0.104],
				[0.38, 0.09],
				[0.46, 0.068],
				[0.5, 0.044],
				[0.505, 0.0],
			],
			0.86,
			1.1,
			24,
			5,
		),
		// The head flattened top and bottom and broad; the tail stock thin from side to side.
		(x) => [ramp(x, 0.2, 0.5, 1, 0.5), ramp(x, 0.25, 0.5, 1, 0.6), ramp(x, -0.42, -0.2, 0.7, 1) * ramp(x, 0.28, 0.5, 1, 1.35)],
	);
	const BACK: Rgb = [0.18, 0.24, 0.3];
	const DORSAL = [
		[0.08, 0],
		[0.04, 0.05],
		[-0.02, 0.1],
		[-0.06, 0.11],
		[-0.06, 0.06],
		[-0.075, 0],
	] as const;
	const PECTORAL = [
		[0.06, 0],
		[0.04, 0.06],
		[-0.03, 0.15],
		[-0.09, 0.2],
		[-0.1, 0.17],
		[-0.07, 0.08],
		[-0.05, 0],
	] as const;
	// The tail: tall, its upper lobe the longer.
	const CAUDAL = [
		[0.03, 0],
		[-0.01, 0.06],
		[-0.06, 0.15],
		[-0.11, 0.22],
		[-0.13, 0.21],
		[-0.1, 0.13],
		[-0.08, 0.04],
		[-0.075, 0],
		[-0.085, -0.05],
		[-0.11, -0.12],
		[-0.095, -0.13],
		[-0.04, -0.06],
		[0.03, -0.02],
	] as const;
	return build(
		[
			part(body, SKIN.whaleShark),
			part(blade(DORSAL, 0.016).translate(-0.06, 0.085, 0), SKIN.whaleShark),
			part(blade([[0.03, 0], [-0.01, 0.035], [-0.03, 0]] as const, 0.01).translate(-0.27, 0.05, 0), BACK),
			part(blade([[0.03, 0], [-0.01, -0.03], [-0.03, 0]] as const, 0.01).translate(-0.26, -0.05, 0), BACK),
			...pair((s) => {
				const fin = part(flat(side(PECTORAL, s), 0.016), (_x, y) => (y < 0 ? BELLY : BACK));
				fin.geometry.rotateX(0.32 * s).translate(0.24, -0.06, 0.075 * s);
				return fin;
			}),
			// The mouth: wide, straight across the front, dark inside; it gapes as the pose opens it.
			{ geometry: tinted(orb(0.06, 0.488, -0.012, 0, 0.18, 0.35, 1.45, 14, 6), [0.08, 0.07, 0.08]), rig: { move: Move.Raise, pivot: [0.488, -0.012, 0], swing: [0.15, 0, 0, 0] } },
			// Five long gill slits each side.
			...[0, 1, 2, 3, 4].flatMap((n) => pair((s) => part(orb(0.03, 0.38 - n * 0.022, -0.006, 0.098 * s - n * 0.002 * s, 0.07, 1.1, 0.12), [0.1, 0.12, 0.15]))),
			...pair((s) => part(orb(0.008, 0.45, 0.012, 0.085 * s), EYE)),
			{ geometry: tinted(blade(CAUDAL, 0.018).translate(-0.415, 0, 0), BACK), rig: { move: Move.TurnY, pivot: [-0.415, 0, 0], swing: [0.22, 0.3, 1, 0] } },
		],
		{ length: 9 * METRE, beat: 0.35, cruise: 0.12, bend: "side", reach: [0.012, -0.05, 0.12], wave: 4.5, glow: [0, 0, 0] },
	);
};

/** A scalloped hammerhead: bronze-grey above and white below, the flat hammer of a head scalloped along its front with an eye at each end, a tall sickle of a fin. */
export const hammerhead = (): Species => {
	const [BACK, BELLY] = [
		[0.24, 0.25, 0.25],
		[0.94, 0.94, 0.92],
	] as const;
	const body = sculpt(
		turned(
			[
				[-0.42, 0.014],
				[-0.34, 0.028],
				[-0.22, 0.054],
				[-0.06, 0.084],
				[0.1, 0.094],
				[0.24, 0.084],
				[0.34, 0.064],
				[0.42, 0.04],
				[0.47, 0.024],
			],
			1,
			0.82,
			16,
			4,
		),
		(x) => [ramp(x, 0.3, 0.47, 1, 0.7), 1, ramp(x, -0.42, -0.2, 0.62, 1)],
	);
	const skin = countershade(BACK, BELLY, 0.09, -0.15, 0.1);
	// The hammer, seen from above: broad wings either side, the front edge scalloped, the eyes at the ends.
	const HEAD = [
		[0.505, 0],
		[0.5, 0.04],
		[0.507, 0.075],
		[0.495, 0.11],
		[0.48, 0.145],
		[0.462, 0.158],
		[0.44, 0.15],
		[0.43, 0.11],
		[0.41, 0.06],
		[0.39, 0.03],
		[0.38, 0],
	] as const;
	const head = mergeGeometries([flat(side(HEAD, 1), 0.026), flat(side(HEAD, -1), 0.026)]).translate(0, 0.008, 0);
	const DORSAL = [
		[0.1, 0],
		[0.06, 0.07],
		[0.02, 0.14],
		[-0.02, 0.19],
		[-0.04, 0.19],
		[-0.045, 0.12],
		[-0.055, 0.06],
		[-0.085, 0.004],
		[-0.07, 0],
	] as const;
	const PECTORAL = [
		[0.05, 0],
		[0.03, 0.05],
		[-0.03, 0.12],
		[-0.08, 0.16],
		[-0.09, 0.13],
		[-0.06, 0.06],
		[-0.05, 0],
	] as const;
	const CAUDAL = [
		[0.03, 0],
		[-0.02, 0.06],
		[-0.08, 0.14],
		[-0.13, 0.2],
		[-0.15, 0.19],
		[-0.12, 0.12],
		[-0.1, 0.06],
		[-0.095, 0.02],
		[-0.105, -0.03],
		[-0.12, -0.07],
		[-0.1, -0.075],
		[-0.05, -0.04],
		[0.03, -0.015],
	] as const;
	return build(
		[
			part(body, skin),
			part(head, (_x, y) => (y < 0.004 ? BELLY : BACK)),
			...pair((s) => part(orb(0.011, 0.452, 0.009, 0.155 * s), EYE)),
			part(blade(DORSAL, 0.016).translate(0.02, 0.085, 0), BACK),
			part(blade([[0.03, 0], [-0.01, 0.035], [-0.03, 0]] as const, 0.01).translate(-0.25, 0.045, 0), BACK),
			part(blade([[0.03, 0], [-0.01, -0.035], [-0.035, 0]] as const, 0.01).translate(-0.22, -0.045, 0), BACK),
			...pair((s) => part(flat(side(PECTORAL, s), 0.012).rotateX(0.32 * s).translate(0.22, -0.055, 0.06 * s), (_x, _y, z) => mix(BACK, [0.15, 0.16, 0.17], smooth(0.12, 0.16, Math.abs(z))))),
			...pair((s) => part(flat(side([[0.025, 0], [-0.02, 0.04], [-0.035, 0.035], [-0.03, 0]] as const, s), 0.008).rotateX(0.6 * s).translate(-0.08, -0.06, 0.03 * s), BACK)),
			...[0, 1, 2, 3, 4].flatMap((n) => pair((s) => part(orb(0.022, 0.31 - n * 0.016, -0.004, 0.072 * s, 0.07, 1, 0.12), [0.24, 0.24, 0.24]))),
			{ geometry: tinted(blade(CAUDAL, 0.014).translate(-0.415, 0, 0), BACK), rig: { move: Move.TurnY, pivot: [-0.415, 0, 0], swing: [0.2, 0.3, 1, 0] } },
		],
		{ length: 3 * METRE, beat: 0.9, cruise: 0.35, bend: "side", reach: [0.02, -0.08, 0.15], wave: 6, glow: [0, 0, 0] },
	);
};

// ── Squid ───────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A purpleback flying squid: it swims tail first, so +x is the point of its mantle, with the fins there; the head,
 * the great eyes and the arms trail behind. The mantle pulses as it jets. The oval on its back is a light organ.
 */
export const squid = (): Species => {
	const [SKIN_TOP, SKIN_LOW] = [
		[0.42, 0.12, 0.2],
		[0.86, 0.72, 0.74],
	] as const;
	const paint = countershade(SKIN_TOP, SKIN_LOW, 0.07, 0.0, 0.5, (x, y, z, base) => (Math.sin(x * 150 + z * 40) * Math.sin(y * 130 - x * 30) > 0.7 ? mix(base, [0.25, 0.05, 0.1], 0.6) : base));
	const mantle = turned(
		[
			[0.0, 0.066],
			[0.12, 0.072],
			[0.26, 0.066],
			[0.38, 0.048],
			[0.46, 0.022],
			[0.5, 0.004],
		],
		1,
		1,
		12,
		3,
	);
	const head = turned(
		[
			[-0.13, 0.04],
			[-0.08, 0.058],
			[-0.02, 0.058],
			[0.01, 0.05],
		],
		0.9,
		1.05,
		10,
		2,
	);
	const FIN = [
		[0.5, 0.0],
		[0.45, 0.06],
		[0.39, 0.11],
		[0.33, 0.05],
		[0.3, 0.0],
	] as const;
	const arms: Part[] = [];
	for (let n = 0; n < 8; n++) {
		const a = (n / 8) * Math.PI * 2 + 0.2;
		const [y, z] = [Math.cos(a) * 0.03, Math.sin(a) * 0.03];
		const tip = -0.38 - 0.06 * Math.sin(n * 1.7);
		arms.push({ geometry: tinted(tube([-0.12, y, z], [tip, y * 1.6, z * 1.6], 0.011, 0.002, 3, 5, 0.008), mix(SKIN_TOP, SKIN_LOW, 0.4)) });
	}
	// The two long feeding tentacles, with their clubs.
	for (const s of [1, -1]) arms.push({ geometry: tinted(mergeGeometries([tube([-0.12, -0.01, 0.012 * s], [-0.6, -0.02, 0.03 * s], 0.006, 0.003, 3, 7, 0.01).toNonIndexed(), orb(0.012, -0.6, -0.02, 0.03 * s, 2.5, 0.7, 1, 6, 4).toNonIndexed()]), mix(SKIN_TOP, SKIN_LOW, 0.3)) });
	// Every arm is one moving part, trailing from the head: how far along each a point is, from x.
	const allArms: Part = { geometry: mergeGeometries(arms.map((one) => one.geometry)), rig: { move: Move.Trail, pivot: [-0.12, 0, 0], swing: [0.05, 5, 0, 0.25] }, along: (x) => (-0.12 - x) / 0.48 };
	return build(
		[
			{ geometry: tinted(mantle, paint), rig: { move: Move.Bell, pivot: [0.5, 0.0, 0], swing: [0.16, -0.02, 0, 0] }, glow: (_x, y) => 0.12 * smooth(-0.02, 0.05, y) },
			part(head, paint),
			// The light organ on its back, glowing in the dark.
			part(orb(0.06, 0.2, 0.062, 0, 1.9, 0.3, 0.7), [0.95, 0.9, 0.7], { glow: 1 }),
			...eyes(0.026, -0.06, 0.018, 0.05, [0.7, 0.75, 0.8]),
			{ geometry: tinted(flat(side(FIN, 1), 0.008), mix(SKIN_TOP, SKIN_LOW, 0.2)), rig: { move: Move.TurnX, pivot: [0.4, 0, 0.0], swing: [0.45, 0, 1, 0] } },
			{ geometry: tinted(flat(side(FIN, -1), 0.008), mix(SKIN_TOP, SKIN_LOW, 0.2)), rig: { move: Move.TurnX, pivot: [0.4, 0, 0.0], swing: [0.45, 0, -1, 0] } },
			allArms,
		],
		{ length: 0.45 * METRE, beat: 1.4, cruise: 0.25, bend: "none", reach: [0, 0, 0], wave: 0, glow: [0.7, 1.1, 1.4] },
	);
};

// ── Jellies ─────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A jelly's bell: a dome round the x axis, its top at `top` and its rim at 0, `wide` across. `lobes` scallops the rim
 * (a lion's mane has eight). Painted by `paint(around, out)`, where `out` is 0 at the top to 1 at the rim.
 */
const bell = (top: number, wide: number, paint: (around: number, out: number) => Rgb, lobes = 0, around = 28, rings = 9): Geo => {
	const g = new THREE.SphereGeometry(1, around, rings, 0, Math.PI * 2, 0, Math.PI / 2);
	const at = g.getAttribute("position");
	const tint = new Float32Array(at.count * 3);
	for (let i = 0; i < at.count; i++) {
		const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
		const a = Math.atan2(z, x);
		const out = Math.acos(Math.min(1, Math.max(0, y))) / (Math.PI / 2);
		const lobe = lobes ? 1 - 0.07 * out ** 3 * (1 - Math.abs(Math.cos((a * lobes) / 2))) : 1;
		// Lying round the x axis: what was up (y) is now along x.
		at.setXYZ(i, y * top - out ** 4 * top * 0.08, x * (wide / 2) * lobe, z * (wide / 2) * lobe);
		tint.set(paint(a, out), i * 3);
	}
	g.computeVertexNormals();
	g.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	const painted = g.toNonIndexed();
	painted.deleteAttribute("uv");
	return painted;
};
/** Tentacles round a rim of radius `r`: `count` of them, `long` down, `thick` at the root. */
const fringe = (count: number, r: number, long: number, thick: number, sides = 3, rings = 6, curl = 0.02, from = 0): Geo =>
	mergeGeometries(
		Array.from({ length: count }, (_, n) => {
			const a = (n / count) * Math.PI * 2 + from;
			const [y, z] = [Math.cos(a) * r, Math.sin(a) * r];
			const reach = long * (0.75 + 0.25 * Math.sin(n * 2.7));
			return tube([0, y, z], [-reach, y * 0.92, z * 0.92], thick, thick * 0.25, sides, rings, curl * (n % 2 ? 1 : -1)).toNonIndexed();
		}),
	);
/** Frilled oral arms hanging from the middle: `count` ribbons, `long` down, each a twisted folded strip. */
const oralArms = (count: number, long: number, wide: number, curl: number): Geo =>
	mergeGeometries(
		Array.from({ length: count }, (_, n) => {
			const a = (n / count) * Math.PI * 2 + 0.4;
			const g = new THREE.PlaneGeometry(long, wide, 8, 2);
			const at = g.getAttribute("position");
			for (let i = 0; i < at.count; i++) {
				const [u, v] = [at.getX(i) / long + 0.5, at.getY(i)];
				// Twisted along its length, folded down its middle and frilled at its edges, hanging down from the middle of the bell.
				const twist = u * 2.4 + n;
				const frill = (Math.sin(u * 46 + n) * 0.6 * Math.abs(v / wide) * 2 + Math.abs(v / wide)) * wide * 0.5;
				const out = wide * 0.4 + u * curl;
				at.setXYZ(i, -u * long, Math.cos(a) * out + Math.cos(twist) * v - Math.sin(twist) * frill, Math.sin(a) * out + Math.sin(twist) * v + Math.cos(twist) * frill);
			}
			g.computeVertexNormals();
			return g.toNonIndexed();
		}),
	);
/** Trail paint for a whole set of tentacles that hang from x 0 down to `-long`. */
const hanging = (long: number) => (x: number) => -x / long;

/** A moon jelly: a clear saucer of a bell with four violet rings seen through its top, a fringe of short tentacles, and four frilled arms. */
export const moonJelly = (): Species => {
	const MILK: Rgb = [0.88, 0.88, 0.96];
	const GONAD: Rgb = [0.78, 0.42, 0.82];
	// Four violet horseshoes round the middle of the bell, seen through it from above.
	const dome = bell(
		0.24,
		1,
		(a, out) => {
			for (let k = 0; k < 4; k++) {
				const c = (k / 4) * Math.PI * 2 + Math.PI / 4;
				const d = Math.hypot(Math.cos(a) * out - Math.cos(c) * 0.36, Math.sin(a) * out - Math.sin(c) * 0.36);
				if (Math.abs(d - 0.14) < 0.05 && Math.cos(Math.atan2(Math.sin(a) * out - Math.sin(c) * 0.36, Math.cos(a) * out - Math.cos(c) * 0.36) - c) > -0.6) return GONAD;
			}
			return mix(MILK, [0.96, 0.96, 1], smooth(0.75, 1, out));
		},
		0,
		40,
		12,
	);
	const squeeze = { move: Move.Bell, pivot: [0.24, 0, 0], swing: [0.2, -0.04, 0, 0] } satisfies Rig;
	return build(
		[
			{ geometry: dome, rig: squeeze, glass: 0.72 },
			{ geometry: tinted(fringe(48, 0.495, 0.12, 0.005, 3, 3, 0.01), [0.94, 0.94, 0.98]), rig: { move: Move.Trail, pivot: [0, 0, 0], swing: [0.03, 4, 0.2, 0.1] }, along: hanging(0.12), glass: 0.4 },
			{ geometry: tinted(oralArms(4, 0.5, 0.045, 0.08), [0.9, 0.82, 0.96]), rig: { move: Move.Trail, pivot: [0, 0, 0], swing: [0.06, 3, 0.1, 0.2] }, along: hanging(0.5), glass: 0.6 },
		],
		{ length: 0.35 * METRE, beat: 0.8, cruise: 0.03, bend: "none", reach: [0, 0, 0], wave: 0, glow: [0.4, 0.6, 1] },
	);
};

/** A mauve stinger: a small deep-pink bell studded with warts, eight long tentacles and four long frilled arms. It glows blue-green in the dark. */
export const mauveStinger = (): Species => {
	const MAUVE: Rgb = [0.7, 0.3, 0.55];
	const dome = bell(0.55, 1, (a, out) => (Math.sin(a * 16) * Math.sin(out * 26) > 0.72 ? [0.9, 0.55, 0.75] : mix(MAUVE, [0.82, 0.5, 0.7], out)), 16, 24, 8);
	return build(
		[
			{ geometry: dome, rig: { move: Move.Bell, pivot: [0.55, 0, 0], swing: [0.22, -0.05, 0, 0] }, glass: 0.45, glow: (x) => 0.25 + 0.75 * smooth(0.45, 0.05, x) },
			{ geometry: tinted(fringe(8, 0.48, 2.4, 0.012, 3, 10, 0.08), [0.82, 0.4, 0.62]), rig: { move: Move.Trail, pivot: [0, 0, 0], swing: [0.25, 3, 0.22, 0.2] }, along: hanging(2.4), glow: 0.5 },
			{ geometry: tinted(oralArms(4, 1.6, 0.07, 0.05), [0.85, 0.45, 0.65]), rig: { move: Move.Trail, pivot: [0, 0, 0], swing: [0.18, 2.4, 0.1, 0.25] }, along: hanging(1.6), glass: 0.45, glow: 0.3 },
		],
		{ length: 0.12 * METRE, beat: 1.1, cruise: 0.04, bend: "none", reach: [0, 0, 0], wave: 0, glow: [0.45, 1.2, 1.5] },
	);
};

/** A lion's mane: the biggest jelly, a crimson-to-gold bell in eight lobes, and under it a mane of hundreds of fine tentacles. */
export const lionsMane = (): Species => {
	const dome = bell(
		0.3,
		1,
		(a, out) => {
			const c = mix([0.42, 0.08, 0.06], [0.92, 0.55, 0.22], smooth(0.2, 0.95, out));
			// Fine ribs running out from the middle to the lobes.
			return Math.sin(a * 32) > 0.82 ? mix(c, [0.98, 0.78, 0.45], 0.5) : c;
		},
		8,
		40,
		10,
	);
	// Eight clusters of tentacles under the lobes.
	const mane = mergeGeometries(Array.from({ length: 8 }, (_, k) => fringe(7, 0.36, 4.6, 0.01, 3, 14, 0.16, (k / 8) * Math.PI * 2 + (k % 2) * 0.05)));
	const ARMS: Rgb = [0.95, 0.66, 0.42];
	return build(
		[
			{ geometry: dome, rig: { move: Move.Bell, pivot: [0.3, 0, 0], swing: [0.16, -0.04, 0, 0] }, glass: 0.35 },
			{ geometry: tinted(mane, (x) => mix([0.88, 0.48, 0.28], [0.98, 0.82, 0.6], smooth(0, -4, x))), rig: { move: Move.Trail, pivot: [0, 0, 0], swing: [0.7, 2.2, 0.16, 0.25] }, along: hanging(4.6), glass: 0.2 },
			{ geometry: tinted(oralArms(4, 1.4, 0.2, 0.12), ARMS), rig: { move: Move.Trail, pivot: [0, 0, 0], swing: [0.16, 2.4, 0.08, 0.15] }, along: hanging(1.4), glass: 0.45 },
		],
		{ length: 1.8 * METRE, beat: 0.4, cruise: 0.025, bend: "none", reach: [0, 0, 0], wave: 0, glow: [0, 0, 0] },
	);
};

// ── The cold's whales and seals ─────────────────────────────────────────────────────────────────────────────────

/** A whale's flukes, notched in the middle. */
const FLUKE = [
	[0.02, 0],
	[-0.02, 0.06],
	[-0.08, 0.14],
	[-0.14, 0.18],
	[-0.13, 0.11],
	[-0.09, 0.05],
	[-0.085, 0.012],
	[-0.075, 0],
] as const;
/** A round flipper on a short stalk. */
const PADDLE = [
	[0.03, 0] as const,
	...Array.from({ length: 11 }, (_, n) => {
		const a = -0.5 + ((Math.PI + 1) * n) / 10;
		return [-0.022 + 0.05 * Math.cos(a), 0.07 + 0.06 * Math.sin(a)] as const;
	}),
	[-0.05, 0] as const,
];

/** A beluga: all white (a calf grey: the pose of its paint), stocky, a bulging melon of a forehead, a ridge where the fin would be. */
export const beluga = (): Species => {
	const WHITE_SKIN: Rgb = [0.92, 0.93, 0.92];
	const body = sculpt(
		turned(
			[
				[-0.46, 0.018],
				[-0.38, 0.038],
				[-0.24, 0.08],
				[-0.06, 0.122],
				[0.12, 0.134],
				[0.26, 0.124],
				[0.34, 0.1],
				[0.38, 0.098],
				[0.44, 0.094],
				[0.48, 0.07],
				[0.5, 0.03],
			],
			1,
			0.92,
			22,
			5,
		),
		// The melon swells up over the brow; the neck is a crease behind it.
		(x) => [1 + 0.16 * smooth(0.36, 0.44, x) * smooth(0.52, 0.46, x), 1, ramp(x, -0.44, -0.2, 0.55, 1)],
	);
	const skin = (x: number, y: number): Rgb => {
		// A little yellowed and scarred along the back, as an old one is; the line of the mouth.
		let c = mix(WHITE_SKIN, [0.82, 0.82, 0.76], smooth(0.05, 0.12, y) * smooth(0.3, 0, x));
		if (x > 0.44 && Math.abs(y + 0.03 - (x - 0.44) * 0.3) < 0.006) c = [0.5, 0.5, 0.5];
		return c;
	};
	return build(
		[
			part(body, skin),
			// The short beak.
			part(orb(0.04, 0.485, -0.035, 0, 1.0, 0.7, 1.3), WHITE_SKIN),
			// The dorsal ridge.
			part(orb(0.12, -0.16, 0.11, 0, 1.2, 0.1, 0.1), [0.86, 0.86, 0.84]),
			...pair((s) => part(orb(0.008, 0.42, 0.015, 0.075 * s), EYE)),
			part(orb(0.006, 0.4, 0.13, 0, 1.4, 0.6, 1.6), [0.4, 0.4, 0.42]),
			...pair((s) => part(flat(side(PADDLE, s), 0.018).rotateX(0.5 * s).rotateY(-0.2 * s).translate(0.24, -0.075, 0.09 * s), WHITE_SKIN)),
			{ geometry: tinted(mergeGeometries(pair((s) => flat(side(FLUKE, s).map(([x, z]) => [x * 1.05, z * 1.1] as const), 0.016))).translate(-0.455, 0, 0), WHITE_SKIN), rig: { move: Move.TurnZ, pivot: [-0.455, 0, 0], swing: [0.3, 0.3, 1, 0] } },
		],
		{ length: 4.3 * METRE, beat: 0.8, cruise: 0.28, bend: "up", reach: [0.01, -0.05, 0.12], wave: 4.3, glow: [0, 0, 0] },
	);
};

/** A narwhal: grey-white blotched dark all over its back, a small round head, and (in a male) the long spiralled tusk. */
export const narwhal = (): Species => {
	const body = sculpt(
		turned(
			[
				[-0.46, 0.018],
				[-0.38, 0.036],
				[-0.24, 0.078],
				[-0.06, 0.115],
				[0.12, 0.124],
				[0.28, 0.11],
				[0.38, 0.09],
				[0.45, 0.068],
				[0.49, 0.042],
				[0.5, 0.01],
			],
			1,
			0.92,
			20,
			5,
		),
		(x) => [1 + 0.06 * smooth(0.38, 0.46, x), 1, ramp(x, -0.44, -0.2, 0.55, 1)],
	);
	const IVORY: Rgb = [0.86, 0.83, 0.72];
	const tusk = tube([0.49, 0.0, 0.018], [1.08, 0.02, 0.03], 0.013, 0.004, 6, 18);
	return build(
		[
			part(body, SKIN.narwhal),
			part(orb(0.12, -0.14, 0.11, 0, 1.2, 0.08, 0.1), [0.3, 0.32, 0.34]),
			...pair((s) => part(orb(0.007, 0.42, 0.01, 0.07 * s), EYE)),
			// The flippers: small, their tips curled up.
			...pair((s) => part(flat(side(PADDLE, s).map(([x, z]) => [x * 0.8, z * 0.75] as const), 0.014).rotateX(0.25 * s).translate(0.26, -0.07, 0.08 * s), [0.32, 0.33, 0.35])),
			// The tusk, its spiral cut in dark grooves; only some have one (the pose of a male).
			{ geometry: tinted(tusk, (x, y, z) => (Math.sin(x * 120 + Math.atan2(z - 0.018, y) * 1) > 0.5 ? mix(IVORY, [0.5, 0.46, 0.38], 0.5) : IVORY)), rig: { move: Move.Grown, pivot: [0.49, 0, 0.018], swing: [0, 0, 0, 0] } },
			// The flukes: the trailing edge bowed out, as if put on backwards.
			{
				geometry: tinted(
					mergeGeometries(
						pair((s) =>
							flat(
								side(
									[
										[0.02, 0],
										[-0.03, 0.07],
										[-0.1, 0.15],
										[-0.15, 0.17],
										[-0.15, 0.1],
										[-0.12, 0.04],
										[-0.1, 0],
									] as const,
									s,
								),
								0.016,
							),
						),
					),
					[0.24, 0.25, 0.27],
				).translate(-0.455, 0, 0),
				rig: { move: Move.TurnZ, pivot: [-0.455, 0, 0], swing: [0.3, 0.3, 1, 0] },
			},
		],
		{ length: 4.3 * METRE, beat: 0.8, cruise: 0.28, bend: "up", reach: [0.01, -0.05, 0.12], wave: 4.3, glow: [0, 0, 0] },
	);
};

/** A harp seal: silver-grey with a black face and the black harp on its back; small fore flippers, and the hind flippers it sculls with. */
export const harpSeal = (): Species => {
	const body = sculpt(
		turned(
			[
				[-0.44, 0.022],
				[-0.38, 0.04],
				[-0.26, 0.084],
				[-0.08, 0.122],
				[0.1, 0.124],
				[0.22, 0.1],
				[0.3, 0.07],
				[0.34, 0.064],
				[0.4, 0.068],
				[0.46, 0.054],
				[0.5, 0.026],
				[0.51, 0.008],
			],
			1,
			0.95,
			18,
			5,
		),
		(x) => [1, ramp(x, -0.1, 0.2, 1, 1.05), 1],
	);
	const HIND = [
		[0.02, 0],
		[-0.02, 0.05],
		[-0.09, 0.08],
		[-0.12, 0.07],
		[-0.1, 0.03],
		[-0.11, 0],
		[-0.1, -0.03],
		[-0.12, -0.07],
		[-0.09, -0.08],
		[-0.02, -0.05],
	] as const;
	const FORE = [
		[0.03, 0],
		[-0.02, 0.05],
		[-0.06, 0.07],
		[-0.07, 0.05],
		[-0.03, 0],
	] as const;
	const GREY: Rgb = [0.62, 0.63, 0.62];
	return build(
		[
			part(body, SKIN.harpSeal),
			...pair((s) => part(orb(0.022, 0.448, 0.022, 0.034 * s, 1, 1, 0.8), EYE)),
			part(orb(0.012, 0.508, 0.006, 0, 1, 0.8, 1.2), [0.05, 0.05, 0.06]),
			// Whiskers.
			...pair((s) => part(new THREE.CylinderGeometry(0.0015, 0.0008, 0.06, 3).rotateX((Math.PI / 2) * s).rotateY(0.3 * s).translate(0.49, -0.006, 0.04 * s), [0.85, 0.85, 0.8])),
			...pair((s) => part(flat(side(FORE, s), 0.012).rotateX(0.6 * s).translate(0.24, -0.08, 0.075 * s), [0.12, 0.12, 0.13])),
			{ geometry: tinted(blade(HIND, 0.014).translate(-0.43, 0, 0), (x) => mix(GREY, [0.15, 0.15, 0.16], smooth(-0.45, -0.51, x))), rig: { move: Move.TurnY, pivot: [-0.43, 0, 0], swing: [0.45, 0.3, 1, 0] } },
		],
		{ length: 1.7 * METRE, beat: 1.2, cruise: 0.3, bend: "side", reach: [0.02, -0.07, 0.16], wave: 4.5, glow: [0, 0, 0] },
	);
};

// ── Drawing them ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Moves every part of an animal as it swims (see `Move`), drawn many at once: each copy's frame is its instance
 * matrix, and `aState` its beat (radians), how hard it is swimming, whether it may break the surface, and its pose.
 * `aLook` is how bright it glows, how much darker it is painted (a beluga calf), and how big its optional part is.
 *
 * Afloat, a copy's height is not the world's: every point of it is a depth under the swell, wherever the swell is just
 * then, so the sea's own height there (`swell()`, with the clock and calm it is drawn by) lifts it, crest or trough.
 * Unless it may break the surface (a leap, a breath), no point of it is drawn above the water.
 */
export const SWIMMING = `
attribute vec3 aTint;
attribute vec3 aRig;
attribute vec4 aState;
attribute vec4 aLook;
uniform vec4 uPivot[8];
uniform vec4 uSwing[8];
uniform vec4 uBody;
uniform vec4 uReach;
uniform vec3 uGlowCol;
uniform float uAfloat;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vPaint;
varying vec3 vBody;
varying vec3 vGlow;
varying vec2 vMark;

mat3 turnOn(int axis, float a) {
	float c = cos(a);
	float s = sin(a);
	if (axis == 0) return mat3(1., 0., 0., 0., c, s, 0., -s, c);
	if (axis == 1) return mat3(c, 0., -s, 0., 1., 0., s, 0., c);
	return mat3(c, s, 0., -s, c, 0., 0., 0., 1.);
}
/* A jelly's beat: squeezed quickly, let go slowly. 0 open to 1 squeezed. */
float squeeze(float phase) {
	float u = fract(phase / 6.2831853);
	return u < .3 ? sin(u / .3 * 1.5707963) : cos((u - .3) / .7 * 1.5707963);
}

void main() {
	vec3 p = position;
	vec3 n = normal;
	int k = int(floor(aRig.x + .001));
	float along = fract(aRig.x) / .98;
	float c = squeeze(aState.x);
	if (k > 0) {
		vec4 pv = uPivot[k];
		vec4 sw = uSwing[k];
		int move = int(pv.w + .5);
		if (move <= 2) {
			float a = sw.z * (sw.x * aState.y * sin(aState.x - sw.y * 6.2831853) + sw.w * aState.w);
			mat3 r = turnOn(move, a);
			p = pv.xyz + r * (p - pv.xyz);
			n = r * n;
		} else if (move == 3) {
			float rim = smoothstep(pv.x, pv.y, p.x);
			p.yz *= 1. - sw.x * c * rim;
			p.x += sw.y * c * rim;
		} else if (move == 4) {
			p.yz *= 1. - sw.z * c * (1. - .6 * along);
			float seed = atan(position.z, position.y) * 3.;
			float sway = sw.x * pow(along, 1.5);
			p.y += sway * sin(aState.x * .5 - along * sw.y + seed);
			p.z += sway * cos(aState.x * .43 - along * sw.y + seed * 1.3);
			p.yz *= 1. - sw.w * along * min(aState.y, 1.5) * .5;
		} else if (move == 5 || move == 6) {
			float s = mix(sw.x, 1., aState.w);
			vec3 d = p - pv.xyz;
			if (move == 5) {
				d.x -= (1. - aState.w) * sw.y * d.y;
				d.y *= s;
			} else {
				d.x -= (1. - aState.w) * sw.y * abs(d.z);
				d.z *= s;
			}
			p = pv.xyz + d;
		} else {
			p = pv.xyz + (p - pv.xyz) * aLook.z;
		}
	}
	vBody = p;
	float s = uBody.w - p.x;
	float reach = uReach.x + s * (uReach.y + s * uReach.z);
	float a = aState.x - uBody.z * s;
	float bend = reach * sin(a) * aState.y;
	float slope = (-(uReach.y + 2. * s * uReach.z) * sin(a) + reach * uBody.z * cos(a)) * aState.y;
	p.z += uBody.x * bend;
	p.y += uBody.y * bend;
	n.x -= slope * (uBody.x * n.z + uBody.y * n.y);
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(p, 1.);
	if (uAfloat > .5) {
		// Each point by the swell where it is (as the other animals are, in creatures.ts), so all of it keeps its depth
		// under the water there, crest or trough; and unless it may break the surface, none of it is drawn above.
		float sea = swell(w.xz, 1.).x;
		w.y += aState.z < .5 ? min(w.y, -.012) - w.y + sea : sea;
	}
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * n);
	vPaint = aTint;
	vMark = vec2(aRig.z, aLook.y);
	vGlow = uGlowCol * aRig.y * aLook.x * exp(-length(w.xyz - cameraPosition) * .025);
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/**
 * Skins worked out where each pixel falls on the body, so their edges run clean: painted wherever the paint is a
 * signal (see `SKIN`). `p` is the point in the animal's own frame; `e` how high round the body it is, -1 under the
 * belly to 1 along the spine.
 */
const SKINS = `
float spotsAt(vec2 q, float r) {
	vec2 cell = floor(q);
	vec2 f = fract(q) - .5;
	// Each spot a little off the middle of its cell, by the cell's own number.
	vec2 off = vec2(hash21(cell), hash21(cell + 17.3)) - .5;
	return smoothstep(r, r * .7, length(f - off * .35));
}
vec3 skin(vec3 p, float id) {
	float e = p.y / max(length(p.yz), 1e-4);
	float a = atan(p.y, abs(p.z));
	if (id < 1.5) {
		// The whale shark: grey-blue above, white below; white spots in rows between pale stripes, finer on the head.
		vec3 c = mix(vec3(.88, .88, .86), vec3(.16, .22, .28), smoothstep(-.45, -.15, e));
		float head = smoothstep(.25, .4, p.x);
		float spot = spotsAt(vec2(p.x * mix(30., 56., head), a * mix(6., 10., head)), mix(.2, .16, head));
		float stripe = smoothstep(.045, .02, abs(fract(p.x * 15. + .5) - .5)) * (1. - head) * step(-.36, p.x) * .8;
		// The ridges along the back and flanks, paler where they catch the light.
		float ridge = max(smoothstep(.06, .02, abs(a - .25)), max(smoothstep(.06, .02, abs(a - .75)), smoothstep(.06, .02, abs(a - 1.25)))) * step(-.32, p.x) * step(p.x, .3) * .55;
		float pale = max(spot, max(stripe, ridge)) * smoothstep(-.3, -.05, e);
		return mix(c, vec3(.86, .88, .86), pale);
	}
	if (id < 2.5) {
		// The harp seal: silver-grey, a black face and muzzle, and the black harp: a band each side from the shoulders
		// curving down the flank and back up over the hips, the two meeting over the shoulders.
		vec3 c = mix(vec3(.84, .85, .83), vec3(.66, .67, .66), smoothstep(-.4, .5, e));
		float face = smoothstep(.36, .41, p.x);
		float curve = .7 - 7.5 * (p.x + .02) * (p.x + .02);
		float harp = smoothstep(.3, .22, abs(e - curve)) * smoothstep(-.34, -.26, p.x) * smoothstep(.3, .24, p.x);
		float yoke = smoothstep(.12, .07, length(vec2((p.x - .22) * 2.2, e - .85)));
		return mix(c, vec3(.06, .06, .07), max(face, max(harp, yoke)));
	}
	// The narwhal: grey-white, blotched dark, densest on the back where the blotches run together; the head darker.
	vec3 c = vec3(.78, .79, .78);
	float blot = spotsAt(vec2(p.x * 42., a * 7.), mix(.2, .46, smoothstep(-.4, .7, e)));
	float dark = max(blot, smoothstep(.2, .9, e) * .9);
	dark = max(dark, smoothstep(.38, .46, p.x) * smoothstep(-.6, .1, e) * .8);
	return mix(c, vec3(.16, .17, .19), dark);
}
`;

/** The shared fragment shader, with a skin painted where it is asked for, the water through what is glassy, and glow. */
export const SWIMMING_FRAGMENT = (() => {
	const head = "varying vec3 vTint;";
	const start = "void main() {";
	const end = "gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1.);";
	if (!FRAGMENT.includes(head) || !FRAGMENT.includes(start) || !FRAGMENT.includes(end)) throw new Error("species: the shared fragment shader has changed shape");
	return FRAGMENT.replace(head, `varying vec3 vPaint;\nvarying vec3 vBody;\nvarying vec3 vGlow;\nvarying vec2 vMark;\nvec3 vTint;\n${SKINS}`)
		.replace(start, `${start}\n\tvTint = (vPaint.r < -.5 ? skin(vBody, -vPaint.r) : vPaint) * mix(1., .55, vMark.y);`)
		.replace(
			end,
			`if (vMark.x > 0.) {
		float rim = 1. - abs(dot(N, normalize(cameraPosition - vWorld)));
		col = mix(col, murk() * (.55 + .45 * exp(vWorld.y * .12)), vMark.x * (1. - rim * rim));
	}
	col += vGlow;
	${end}`,
		);
})();

/** Every species, by its id: the same ids as the field guide's entries. */
export const SPECIES = { sardine, herring, tuna, sailfish, flyingfish: flyingFish, barracuda, whaleshark: whaleShark, hammerhead, squid, moonjelly: moonJelly, stinger: mauveStinger, lionsmane: lionsMane, beluga, narwhal, harpseal: harpSeal } as const;
export type SpeciesId = keyof typeof SPECIES;
