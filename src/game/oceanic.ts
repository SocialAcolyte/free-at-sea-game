/**
 * The open ocean's passing visitors, as models: the bottlenose dolphin that comes to ride a running boat's bow, the
 * sperm whale that lies blowing at the surface and sounds with its flukes up, and the seabirds that plunge on a bait
 * ball (a brown booby in warm water, a northern gannet in the cold), each bird twice over: wings spread to fly, and
 * folded back into an arrow to dive.
 *
 * Built as the open water's other animals are (species.ts): one unit long, nose toward +x, drawn at its real length (the
 * birds at twice theirs, as the gulls are, so that a wheeling flock reads from a few hundred metres off), and every
 * moving part turned in the shader.
 */
import type * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mix, type Rgb, smooth, tinted } from "./shapes";
import { build, eyes, flat, METRE, Move, orb, part, type Species, side, turned, tube } from "./species";

type Geo = THREE.BufferGeometry;
const pair = <T>(make: (side: 1 | -1) => T): T[] => [make(1), make(-1)];
const ramp = (x: number, from: number, to: number, a: number, b: number) => a + (b - a) * smooth(from, to, x);
/** Presses a turned body: at each point along it, how much taller the back is, how much deeper the belly, how wide, and how far up or down it is carried. */
const press = (geometry: Geo, form: (x: number) => readonly [top: number, bottom: number, width: number, lift: number]): Geo => {
	const at = geometry.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const [top, bottom, width, lift] = form(at.getX(i));
		at.setY(i, at.getY(i) * (at.getY(i) > 0 ? top : bottom) + lift);
		at.setZ(i, at.getZ(i) * width);
	}
	geometry.computeVertexNormals();
	return geometry;
};
/** A fin standing up from a flat outline in the x–y plane (`flat` lays one in the water plane: this stands it back up). */
const fin = (outline: readonly (readonly [number, number])[], thick: number): Geo => flat(outline, thick).rotateX(-Math.PI / 2);

// ── The bottlenose dolphin ──────────────────────────────────────────────────────────────────────────────────────

/** A tail fluke, one side, in the water plane: swept back to a pointed tip, the trailing edge cut in to the notch. */
const FLUKE = [
	[0.03, 0],
	[0.012, 0.03],
	[-0.022, 0.07],
	[-0.065, 0.11],
	[-0.105, 0.14],
	[-0.13, 0.152],
	[-0.135, 0.146],
	[-0.112, 0.112],
	[-0.088, 0.072],
	[-0.074, 0.036],
	[-0.072, 0.012],
	[-0.082, 0],
] as const;

/**
 * A common bottlenose, the field guide's dolphin: about five lengths to its depth, deepest in front of the fin; the
 * rounded melon over a short thick beak carried low; a slim tail stock pressed into keels. Three tones: a dark cape down
 * the back that dips to a point below the fin, grey flanks, a pale belly up under the jaw.
 */
const dolphin = (): Species => {
	const [CAPE, FLANK, BELLY]: [Rgb, Rgb, Rgb] = [
		[0.12, 0.14, 0.17],
		[0.38, 0.41, 0.45],
		[0.88, 0.86, 0.84],
	];
	/** How far the beak is carried below the line of the body. */
	const low = (x: number) => ramp(x, 0.38, 0.45, 0, -0.012);
	const body = press(
		turned(
			[
				[-0.495, 0.014],
				[-0.47, 0.022],
				[-0.43, 0.032],
				[-0.36, 0.05],
				[-0.26, 0.072],
				[-0.15, 0.092],
				[-0.05, 0.104],
				[0.05, 0.108],
				[0.15, 0.104],
				[0.24, 0.094],
				[0.31, 0.082],
				[0.36, 0.07],
				[0.4, 0.054],
				[0.425, 0.04],
				[0.44, 0.032],
				[0.47, 0.026],
				[0.5, 0.012],
			],
			1,
			1,
			20,
			4,
		),
		// The melon stands up over the beak; the tail stock is pressed thin from side to side.
		(x) => [ramp(x, 0.26, 0.38, 1, 1.14) * ramp(x, 0.405, 0.445, 1, 0.66), ramp(x, 0.3, 0.44, 1, 0.9), ramp(x, -0.46, -0.14, 0.42, 0.88) * ramp(x, 0.25, 0.42, 1, 1.06), low(x)],
	);
	const paint = (x: number, y: number, z: number): Rgb => {
		const e = (y - low(x)) / Math.max(Math.hypot(y - low(x), z), 1e-4);
		const cape = 0.42 - 0.38 * Math.exp(-(((x + 0.02) / 0.12) ** 2)) - 0.12 * smooth(0.2, 0.36, x) - 0.3 * smooth(0.39, 0.45, x) - 0.12 * smooth(-0.3, -0.45, x);
		const belly = -0.42 + 0.32 * smooth(0.3, 0.42, x) - 0.5 * smooth(-0.2, -0.4, x);
		return mix(mix(BELLY, FLANK, smooth(belly - 0.07, belly + 0.07, e)), CAPE, smooth(cape - 0.1, cape + 0.1, e));
	};
	// A tall fin swept back to a hooked tip; narrow pointed flippers, swept back.
	const DORSAL = [
		[0.07, 0],
		[0.046, 0.026],
		[0.018, 0.052],
		[-0.014, 0.074],
		[-0.044, 0.088],
		[-0.066, 0.094],
		[-0.064, 0.082],
		[-0.054, 0.06],
		[-0.048, 0.034],
		[-0.054, 0.012],
		[-0.064, 0],
	] as const;
	const FLIPPER = [
		[0.024, 0],
		[0.026, 0.026],
		[0.01, 0.062],
		[-0.02, 0.094],
		[-0.05, 0.118],
		[-0.067, 0.124],
		[-0.062, 0.106],
		[-0.05, 0.074],
		[-0.04, 0.038],
		[-0.03, 0],
	] as const;
	return build(
		[
			part(body, paint),
			part(fin(DORSAL, 0.018).translate(0.0, 0.098, 0), CAPE),
			...pair((s) => part(flat(side(FLIPPER, s), 0.014).rotateX(0.62 * s).rotateY(-0.25 * s).translate(0.27, -0.06, 0.06 * s), mix(CAPE, FLANK, 0.4))),
			...eyes(0.008, 0.385, 0.004, 0.05, [0.3, 0.32, 0.35]),
			// The blowhole, on top of the head.
			part(orb(0.008, 0.33, 0.104, 0, 0.5, 0.3, 1.6), [0.06, 0.07, 0.08]),
			{ geometry: tinted(mergeGeometries(pair((s) => flat(side(FLUKE, s), 0.016))).translate(-0.475, 0, 0), (_x, y) => (y < 0 ? FLANK : CAPE)), rig: { move: Move.TurnZ, pivot: [-0.475, 0, 0], swing: [0.3, 0.3, 1, 0] } },
		],
		{ length: 2.6 * METRE, beat: 1.7, cruise: 1.2, bend: "up", reach: [0.008, -0.04, 0.1], wave: 4.5, glow: [0, 0, 0] },
	);
};

// ── The sperm whale ─────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A sperm whale: a third of it the great square-ended head, the narrow lower jaw slung under it in white lips; a low
 * rounded hump two thirds of the way back and a row of knuckles after it to the broad triangular flukes. Dark slate,
 * browner in the sun, the skin behind the head wrinkled like a prune and the head scarred pale by squid.
 */
const spermWhale = (): Species => {
	const SLATE: Rgb = [0.24, 0.24, 0.25];
	const BROWN: Rgb = [0.33, 0.3, 0.28];
	const PALE: Rgb = [0.78, 0.77, 0.74];
	const body = press(
		turned(
			[
				[-0.5, 0.012],
				[-0.47, 0.02],
				[-0.42, 0.03],
				[-0.34, 0.05],
				[-0.24, 0.074],
				[-0.12, 0.096],
				[0.0, 0.108],
				[0.12, 0.114],
				[0.24, 0.116],
				[0.34, 0.116],
				[0.42, 0.114],
				[0.47, 0.108],
				[0.49, 0.094],
				[0.5, 0.06],
			],
			1,
			1,
			22,
			4,
		),
		// The head stands tall and narrow, its underside drawn in to the jaw; the tail stock is pressed thin.
		(x) => [ramp(x, 0.1, 0.3, 1, 1.1), ramp(x, 0.08, 0.3, 1, 0.82), ramp(x, -0.46, -0.2, 0.5, 0.95) * ramp(x, 0.12, 0.3, 1, 0.82), 0],
	);
	const skin = (x: number, y: number, z: number): Rgb => {
		const e = y / Math.max(Math.hypot(y, z), 1e-4);
		let c = mix(BROWN, SLATE, smooth(-0.6, 0.4, e));
		// Wrinkled behind the head: dark creases running round it, wavering.
		if (x < 0.14 && x > -0.4 && Math.sin(x * 120 + 5 * Math.sin(e * 6 + x * 20)) > 0.55) c = mix(c, [0.14, 0.14, 0.15], 0.45);
		// Pale scars over the front of the head, and white lips.
		if (x > 0.22 && Math.abs(Math.sin(x * 64 + y * 41 + z * 23)) < 0.06) c = mix(c, PALE, 0.5);
		if (x > 0.1 && e < -0.75) c = mix(c, PALE, 0.6);
		return c;
	};
	const FLUKES = [
		[0.03, 0],
		[-0.02, 0.06],
		[-0.08, 0.14],
		[-0.12, 0.2],
		[-0.14, 0.212],
		[-0.135, 0.15],
		[-0.11, 0.07],
		[-0.105, 0.024],
		[-0.115, 0],
	] as const;
	return build(
		[
			part(body, skin),
			// The lower jaw, long and narrow, and the mouth line along it.
			part(tube([0.06, -0.094, 0], [0.44, -0.088, 0], 0.016, 0.012, 6, 8), PALE),
			// The hump and the knuckles after it.
			part(orb(0.05, -0.14, 0.092, 0, 1.5, 0.45, 0.4), SLATE),
			...[-0.24, -0.29, -0.34].map((x, n) => part(orb(0.018 - n * 0.003, x, 0.072 - n * 0.018, 0, 1.3, 0.7, 0.6), SLATE)),
			// The blowhole, at the front of the head and to its left: why the blow goes forward and to the left.
			part(orb(0.012, 0.47, 0.124, -0.05, 1.4, 0.35, 0.6), [0.06, 0.06, 0.07]),
			...eyes(0.007, 0.12, -0.03, 0.09, [0.3, 0.3, 0.3]),
			...pair((s) => part(flat(side([[0.03, 0], [0.02, 0.04], [-0.02, 0.07], [-0.05, 0.065], [-0.04, 0.02], [-0.03, 0]] as const, s), 0.012).rotateX(0.5 * s).translate(0.16, -0.07, 0.085 * s), SLATE)),
			{ geometry: tinted(mergeGeometries(pair((s) => flat(side(FLUKES, s), 0.014))).translate(-0.475, 0, 0), (_x, y) => (y < 0 ? BROWN : SLATE)), rig: { move: Move.TurnZ, pivot: [-0.475, 0, 0], swing: [0.22, 0.3, 1, 0] } },
		],
		{ length: 15 * METRE, beat: 0.32, cruise: 0.35, bend: "up", reach: [0.004, -0.02, 0.06], wave: 3.5, glow: [0, 0, 0] },
	);
};

// ── The plunge divers ───────────────────────────────────────────────────────────────────────────────────────────

interface Plumage {
	head: Rgb;
	back: Rgb;
	belly: Rgb;
	bill: Rgb;
	/** The wing's upper side, its under side, and its tips. */
	wing: Rgb;
	under: Rgb;
	tips: Rgb;
	/** Where the dark of the neck ends on the breast (toward the bill, the share of the body), and where the head's own colour starts. */
	bib: number;
	cap: number;
}
/** A brown booby: chocolate brown with a white belly cut off sharp at the breast, a white bar under the wing, a yellow bill. */
const BOOBY: Plumage = { head: [0.24, 0.17, 0.11], back: [0.27, 0.19, 0.12], belly: [0.94, 0.93, 0.9], bill: [0.92, 0.82, 0.38], wing: [0.25, 0.18, 0.11], under: [0.92, 0.9, 0.86], tips: [0.2, 0.14, 0.09], bib: 0.14, cap: 0.26 };
/** A northern gannet: white, its head washed with yellow, the wing tips black, the bill blue-grey. */
const GANNET: Plumage = { head: [0.94, 0.84, 0.55], back: [0.95, 0.95, 0.93], belly: [0.96, 0.96, 0.95], bill: [0.68, 0.73, 0.78], wing: [0.95, 0.95, 0.93], under: [0.95, 0.95, 0.94], tips: [0.08, 0.08, 0.09], bib: -1, cap: 0.27 };

/** A long narrow wing, one side, in the water plane from the shoulder out to its pointed tip: what a gannet flies and soars on. */
const WING = [
	[0.07, 0],
	[0.08, 0.15],
	[0.06, 0.35],
	[0.0, 0.6],
	[-0.08, 0.82],
	[-0.13, 0.9],
	[-0.15, 0.86],
	[-0.13, 0.6],
	[-0.13, 0.35],
	[-0.12, 0.15],
	[-0.1, 0],
] as const;
/** The same wing folded, lying back along the flank with its tip over the tail. */
const FOLDED = [
	[0.12, 0],
	[0.1, 0.035],
	[-0.08, 0.05],
	[-0.34, 0.03],
	[-0.44, 0.006],
	[-0.38, 0],
] as const;

/** A plunge diver of `p`'s colours, flying (wings spread and flapping about the shoulder) or diving (wings folded back). */
const diver = (p: Plumage, spread: boolean, metres: number): Species => {
	const body = press(
		turned(
			[
				[-0.3, 0.018],
				[-0.2, 0.066],
				[-0.06, 0.09],
				[0.08, 0.086],
				[0.18, 0.064],
				[0.24, 0.048],
				[0.29, 0.05],
				[0.34, 0.048],
				[0.38, 0.032],
			],
			1,
			0.92,
			10,
			3,
		),
		(x) => [1, ramp(x, -0.1, 0.1, 0.85, 1.05), 1, ramp(x, 0.2, 0.32, 0, 0.012)],
	);
	const plumage = (x: number, y: number): Rgb => {
		if (x > p.cap) return p.head;
		const front = x > p.bib;
		return y < 0.01 && !front ? p.belly : p.back;
	};
	const wing = (x: number, y: number, z: number): Rgb => {
		const along = Math.abs(z);
		if (spread ? along > 0.62 : x < -0.3) return p.tips;
		// The pale bar under the wing, from the body out toward the hand.
		if (spread && y < 0 && along > 0.08 && along < 0.55 && x < 0.04 && x > -0.09) return p.under;
		return p.wing;
	};
	const wings = spread
		? pair((s) => ({
				// About the shoulder, the far wing's beat the mirror of the near's; the pose holds them raised in a shallow V.
				geometry: tinted(flat(side(WING, s), 0.012).translate(0.01, 0.03, 0.04 * s), wing),
				rig: { move: Move.TurnX, pivot: [0.01, 0.03, 0.04 * s] as const, swing: [0.62, 0, -s, 0.16] as const },
			}))
		: pair((s) => part(flat(side(FOLDED, s), 0.01).rotateX(-0.35 * s).translate(0.02, 0.035, 0.05 * s), wing));
	return build(
		[
			part(body, plumage),
			part(tube([0.36, 0.012, 0], [0.5, -0.004, 0], 0.026, 0.004, 6, 3), p.bill),
			// The pointed wedge of the tail.
			part(flat([[0, 0], [-0.06, 0.042], [-0.2, 0.012], [-0.2, -0.012], [-0.06, -0.042]] as const, 0.01).translate(-0.27, 0.012, 0), spread ? p.back : p.tips),
			...eyes(0.012, 0.335, 0.028, 0.034, p.bill),
			...wings,
		],
		{ length: metres * 2 * METRE, beat: spread ? 3 : 1, cruise: 1.5, bend: "none", reach: [0, 0, 0], wave: 0, glow: [0, 0, 0] },
	);
};

/** Every visitor's model, by its id: the dolphin's is the field guide's; the birds each come flying and diving. */
export const OCEANIC = {
	dolphin,
	spermwhale: spermWhale,
	booby: () => diver(BOOBY, true, 0.8),
	boobydive: () => diver(BOOBY, false, 0.8),
	gannet: () => diver(GANNET, true, 1),
	gannetdive: () => diver(GANNET, false, 1),
} as const;
export type OceanicId = keyof typeof OCEANIC;
