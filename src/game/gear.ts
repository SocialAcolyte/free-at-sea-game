/**
 * Things a colonist holds, wears, sleeps on and bolts to a boat or between two decks. Everything here is painted,
 * merged geometry in the conventions of `props.ts`: world metres at the colonist's scale (a person stands 0.14),
 * y up, a thing's base at y = 0 on its origin unless its note says otherwise, made once and shared.
 *
 * Three ways in:
 *  - `gear(id)`: the thing as a world object. Tools and worn gear lie or stand on the ground for pick-up and display;
 *    fittings stand where their note says.
 *  - `held(id)`: a tool in the grip frame (the origin is the middle of the fist, +y comes out of the thumb side), which
 *    is what `rig.ts` puts in a hand. `HELD[id].hangs` marks the ones carried by a handle that hang below the fist.
 *  - `worn`: each piece of gear in the frame of the joint that wears it, for `rig.ts`.
 *
 * Mounting points and anchors are exported beside the things they belong to: `BOAT_ARM_AT`, `BOAT_NET_AT`,
 * `BOAT_LAMP_AT`, `FLAME_AT`, `BUNK_SLEEP`.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { GearId, ToolId } from "./rig";
import { arc, beam, blob, box, cone, cut, dome, faces, LAMP, mix, painted, post, raised, type Rgb, ring, shade, smooth, spun, taper, tinted, tube, turned, wheel, type Xyz } from "./shapes";

export type FitId = "bunk" | "workbench" | "fuelPoint" | "fuelStill" | "jerrycan" | "campfire" | "torchPost" | "boatArm" | "boatNet" | "boatNetOut" | "boatLamp" | "gangway" | "coupling" | "wreck" | "crate";

type Part = THREE.BufferGeometry;
const p = painted;

const DARK: Rgb = [0.12, 0.13, 0.15];
const RUBBER: Rgb = [0.09, 0.09, 0.1];
const STEEL: Rgb = [0.46, 0.5, 0.54];
const PLATE: Rgb = [0.6, 0.63, 0.65];
const BLADE: Rgb = [0.6, 0.66, 0.72];
const RUST: Rgb = [0.52, 0.3, 0.18];
const YELLOW: Rgb = [0.95, 0.72, 0.12];
const ORANGE: Rgb = [0.95, 0.42, 0.1];
const RED: Rgb = [0.74, 0.2, 0.15];
const WOOD: Rgb = [0.66, 0.5, 0.32];
const PLANK: Rgb = [0.56, 0.41, 0.25];
const TIMBER: Rgb = [0.36, 0.25, 0.16];
const ROPE: Rgb = [0.82, 0.72, 0.52];
const LEATHER: Rgb = [0.34, 0.22, 0.14];
const CANVAS: Rgb = [0.86, 0.82, 0.7];
const WHITE: Rgb = [0.94, 0.94, 0.92];
const TEAL: Rgb = [0.12, 0.56, 0.6];
const NET: Rgb = [0.2, 0.44, 0.4];
const NEOPRENE: Rgb = [0.13, 0.17, 0.24];
const GLASS: Rgb = [0.5, 0.78, 0.86];
const STONE: Rgb = [0.56, 0.56, 0.54];
const BLUE: Rgb = [0.22, 0.42, 0.62];
const FLAME: Rgb = [1.7, 0.6, 0.14];
const CORE: Rgb = [1.9, 1.15, 0.4];

/** Turns, then stands parts somewhere. Rotations are applied x, then z, then y. */
const set = (parts: Part[], x = 0, y = 0, z = 0, turn = 0, tip = 0, roll = 0, scale = 1): Part[] =>
	parts.map((g) => {
		if (scale !== 1) g.scale(scale, scale, scale);
		if (tip) g.rotateX(tip);
		if (roll) g.rotateZ(roll);
		if (turn) g.rotateY(turn);
		return g.translate(x, y, z);
	});
/** A bar through several points. */
const bent = (points: readonly Xyz[], t: number, tint: Rgb, d = t): Part[] => points.slice(1).map((to, n) => p(beam(points[n] as Xyz, to, t, d), tint));
/** Sits parts on the ground: lifts them so their lowest point is at y = 0. */
const grounded = (parts: Part[]): Part[] => {
	let low = Infinity;
	for (const g of parts) {
		g.computeBoundingBox();
		low = Math.min(low, (g.boundingBox as THREE.Box3).min.y);
	}
	return parts.map((g) => g.translate(0, -low, 0));
};

// ---------------------------------------------------------------------------------------------------------------
// The body's measures, shared with the rig so that gear fits what wears it
// ---------------------------------------------------------------------------------------------------------------

/**
 * Joint to joint, in world metres. The hips stand `ankle + shin + thigh` above the soles; the waist, neck and
 * shoulders are measured up from the hips' joint, the shoulders out from the spine.
 */
export const FRAME = {
	ankle: 0.009,
	shin: 0.024,
	thigh: 0.026,
	hipX: 0.0105,
	hipY: -0.002,
	waist: 0.006,
	neck: 0.041,
	shoulderX: 0.0265,
	shoulderY: 0.036,
	upper: 0.021,
	fore: 0.02,
	/** The head's middle above the neck joint, and its radius. */
	head: 0.016,
	skull: 0.0165,
} as const;

// ---------------------------------------------------------------------------------------------------------------
// Tools, in the grip frame
// ---------------------------------------------------------------------------------------------------------------

/** A torch's or a fire's flame, about its base: 0.021 tall. Lamp-tinted, so it burns brighter after dark. */
const flameParts = (): Part[] => [
	p(
		spun(
			[
				[0, 0],
				[0.0042, 0.0025],
				[0.0052, 0.007],
				[0.0036, 0.013],
				[0.0012, 0.019],
				[0, 0.021],
			],
			6,
		),
		FLAME,
	),
	p(
		spun(
			[
				[0, 0.001],
				[0.0026, 0.004],
				[0.0028, 0.008],
				[0.001, 0.014],
				[0, 0.0155],
			],
			5,
		).translate(0, 0, 0.0031),
		CORE,
	),
	p(
		spun(
			[
				[0, 0.001],
				[0.0026, 0.004],
				[0.0028, 0.008],
				[0.001, 0.014],
				[0, 0.0155],
			],
			5,
		).translate(0, 0, -0.0031),
		CORE,
	),
];

const knife = (): Part[] => [
	p(tube([0, -0.0075, 0], [0, 0.006, 0], 0.0027, 0.0025, 6), TIMBER),
	p(post(0.003, 0.0022, 0, -0.003, 0, 6), ROPE),
	p(post(0.003, 0.0022, 0, 0.002, 0, 6), ROPE),
	p(blob(0.003, 0, -0.0082, 0, [1, 0.8, 1], 6, 4), STEEL),
	p(box(0.0095, 0.0018, 0.0042, 0, 0.007, 0), STEEL),
	// The blade: a straight back and a belly that sweeps up to the point, the bevel ground paler.
	tinted(
		cut(
			[
				[-0.0032, 0.0078],
				[0.0036, 0.0078],
				[0.0042, 0.02],
				[0.0028, 0.027],
				[-0.0024, 0.033],
				[-0.0032, 0.03],
			],
			0.0012,
		),
		(x) => (x > 0.0015 ? [0.86, 0.89, 0.92] : BLADE),
	),
];

const spear = (): Part[] => [
	p(tube([0, -0.056, 0], [0, 0.075, 0], 0.002, 0.0018, 6), WOOD),
	p(post(0.0025, 0.014, 0, 0, 0, 6), LEATHER),
	p(post(0.0024, 0.004, 0, -0.054, 0, 6), STEEL),
	// A leaf of scrap plate, ground to a point and lashed into the split shaft.
	p(post(0.0028, 0.009, 0, 0.073, 0, 6), ROPE),
	tinted(
		cut(
			[
				[-0.0016, 0.072],
				[0.0016, 0.072],
				[0.0058, 0.085],
				[0.0034, 0.097],
				[0, 0.108],
				[-0.0034, 0.097],
				[-0.0058, 0.085],
			],
			0.0015,
		),
		(_x, y) => (y < 0.082 ? mix(RUST, BLADE, 0.3) : BLADE),
	),
	p(box(0.0012, 0.03, 0.0019, 0, 0.09, 0), shade(BLADE, 0.8)),
];

/** The torch without its flame, which is `flame()` stood at `HELD.torch.flame`. */
const torch = (): Part[] => [
	p(tube([0, -0.013, 0], [0, 0.024, 0], 0.0023, 0.0027, 6), WOOD),
	p(post(0.0028, 0.008, 0, -0.002, 0, 6), LEATHER),
	p(taper(0.0056, 0.0042, 0.011, 0, 0.0295, 0, 6), [0.3, 0.24, 0.18]),
	p(post(0.0047, 0.002, 0, 0.0262, 0, 6), ROPE),
	p(post(0.0056, 0.002, 0, 0.0322, 0, 6), ROPE),
	p(blob(0.0048, 0, 0.0352, 0, [1, 0.7, 1], 6, 4), [0.1, 0.08, 0.07]),
];

/** A cast net gathered into a bundle and carried by its hand line: floats on its shoulder, the lead line at its foot. */
const net = (): Part[] => {
	const bag = spun(
		[
			[0.0018, -0.006],
			[0.0045, -0.011],
			[0.0098, -0.019],
			[0.0112, -0.027],
			[0.0094, -0.034],
			[0.0058, -0.039],
			[0.0064, -0.043],
		],
		7,
		1,
		0.82,
	);
	return [
		p(ring(0.0042, 0.0012, 0, 0.001, 0, 7), ROPE),
		p(tube([0, -0.002, 0], [0, -0.008, 0], 0.0016, 0.0022, 5), ROPE),
		// Knots of the mesh picked out in bands down the bag.
		tinted(bag, (_x, y) => (Math.floor((y + 0.05) / 0.0042) % 2 ? NET : shade(NET, 0.72))),
		...[0.4, 2.3, 4.4].map((a, n) => p(blob(0.0031, Math.sin(a) * 0.0095, -0.017 - n * 0.003, Math.cos(a) * 0.008, [1, 0.8, 1], 6, 4), ORANGE)),
		...[0, 1, 2, 3, 4].map((n) => p(blob(0.0019, Math.sin(n * 1.257) * 0.0062, -0.0435, Math.cos(n * 1.257) * 0.0052, [1, 1, 1], 5, 3), STEEL)),
		p(post(0.0061, 0.0016, 0, -0.039, 0, 7).scale(1, 1, 0.82), ROPE),
	];
};

/** A storm lantern, carried by its bail: the glass is the lamp. Its light is 0.022 below the grip. */
const lamp = (): Part[] => [
	...[-1, 1].flatMap((side) => bent(
		[
			[side * 0.0062, -0.0165, 0],
			[side * 0.0068, -0.008, 0],
			[side * 0.0035, -0.001, 0],
			[0, 0.0004, 0],
		],
		0.001,
		STEEL,
	)),
	p(post(0.0024, 0.0035, 0, -0.011, 0, 6), STEEL),
	p(taper(0.003, 0.0062, 0.004, 0, -0.0145, 0, 6), RED),
	p(post(0.0047, 0.011, 0, -0.022, 0, 6), LAMP),
	...[0, 1, 2, 3].map((n) => p(box(0.0009, 0.0115, 0.0009, Math.sin(n * 1.571 + 0.785) * 0.0056, -0.022, Math.cos(n * 1.571 + 0.785) * 0.0056), STEEL)),
	p(taper(0.006, 0.0068, 0.0055, 0, -0.0302, 0, 6), RED),
	p(post(0.0072, 0.0014, 0, -0.0335, 0, 6), DARK),
	p(box(0.003, 0.002, 0.002, 0.0072, -0.029, 0), STEEL),
];

const hammer = (): Part[] => [
	p(tube([0, -0.012, 0], [0, 0.027, 0], 0.0023, 0.002, 6), WOOD),
	p(post(0.0027, 0.011, 0, -0.005, 0, 6), DARK),
	p(box(0.0125, 0.0072, 0.0066, 0.0012, 0.0285, 0), STEEL),
	p(box(0.0028, 0.0086, 0.008, 0.0086, 0.0285, 0), PLATE),
	// The peen, drawn out to a wedge.
	p(
		cut(
			[
				[-0.005, 0.025],
				[-0.005, 0.032],
				[-0.0125, 0.03],
				[-0.0125, 0.0285],
			],
			0.0056,
		),
		STEEL,
	),
	p(box(0.004, 0.002, 0.0036, 0, 0.0325, 0), WOOD),
];

const BRASS: Rgb = [0.83, 0.62, 0.22];
/** Brass as it is turned at an edge or rolled into a band: a shade deeper, so each step of the tubes reads. */
const EDGE: Rgb = shade(BRASS, 0.78);
/** What is seen of a lens from outside: the dark of the tube behind it, with a little of the sky in it. */
const LENSED: Rgb = mix(GLASS, DARK, 0.78);
/**
 * The telescope in the grip frame, a sailor's three-draw spyglass looking along +y: the objective ahead of the fist, the
 * eyepiece behind it. Shut, the fist is round the leather of the barrel; drawn out, the eyepiece's draw stays in the
 * fist and the middle draw and the barrel slide ahead of it, `SCOPE.slides` each. `eyepiece` and `objective` are where
 * its two ends are, shut.
 */
export const SCOPE = { slides: [0, 0.022, 0.044], eyepiece: -0.0235, objective: 0.0425 } as const;
/** The eyepiece's draw: a cup for the eye and its small dark lens, a collar, and a long plain tube that the others run on. */
const eyeDraw = (): Part[] => [
	tinted(
		spun(
			[
				[0.0016, -0.0233],
				[0.0034, -0.0235],
				[0.004, -0.0227],
				[0.0041, -0.0198],
				[0.0037, -0.0191],
				[0.0033, -0.0187],
				[0.0033, 0.0283],
				[0.0036, 0.0287],
				[0.0036, 0.0301],
				[0.0012, 0.0303],
			],
			12,
		),
		(_x, y) => (y < -0.0189 ? EDGE : y > 0.0284 ? EDGE : BRASS),
	),
	p(post(0.0017, 0.0004, 0, -0.0231, 0, 10), LENSED),
];
/** The middle draw: a rolled collar at its eye end and a plain tube going on into the barrel. */
const middleDraw = (): Part[] => [
	tinted(
		spun(
			[
				[0.0034, -0.0185],
				[0.0047, -0.0184],
				[0.0048, -0.0172],
				[0.0047, -0.016],
				[0.0042, -0.0157],
				[0.0042, 0.0262],
				[0.0035, 0.0264],
			],
			12,
		),
		(_x, y) => (y < -0.0158 ? EDGE : BRASS),
	),
];
/**
 * The barrel: a brass ferrule at the eye end, the body wrapped in leather and stitched along its underside, and a brass
 * shade at the far end that flares a little round the objective.
 */
const barrel = (): Part[] => [
	tinted(
		spun(
			[
				[0.0044, -0.0172],
				[0.0059, -0.017],
				[0.0061, -0.0152],
				[0.0058, -0.0128],
			],
			12,
		),
		() => EDGE,
	),
	tinted(post(0.0058, 0.034, 0, 0.004, 0, 12), (x, y, z) => (Math.abs(x) < 0.0009 && z < 0 ? shade(LEATHER, 0.62) : Math.abs(y - 0.004) > 0.0155 ? shade(LEATHER, 0.82) : LEATHER)),
	tinted(
		spun(
			[
				[0.0057, 0.0209],
				[0.0061, 0.0222],
				[0.0057, 0.0238],
				[0.0057, 0.0338],
				[0.0063, 0.0352],
				[0.0066, 0.0418],
				[0.006, 0.0426],
				[0.0058, 0.0404],
			],
			12,
		),
		(_x, y) => (y < 0.024 || (y > 0.0336 && y < 0.036) ? EDGE : BRASS),
	),
	p(post(0.0057, 0.0006, 0, 0.0399, 0, 12), LENSED),
];
/** The telescope shut, whole: in somebody else's hand when it is down, lying about, and in a bag's picture. */
const telescope = (): Part[] => [...eyeDraw(), ...middleDraw(), ...barrel()];

const TOOLS: Record<ToolId, () => Part[]> = { knife, spear, torch, net, lamp, hammer, telescope };

/**
 * How each tool sits in a fist. `hangs`: carried by a handle with the thing hanging below (-y) instead of standing
 * out of the top (+y). `flame`: where the torch burns, in the grip frame. `light`: where a lamp's glow comes from.
 */
export const HELD: Record<ToolId, { hangs: boolean; flame?: Xyz; light?: Xyz; length: number }> = {
	knife: { hangs: false, length: 0.041 },
	spear: { hangs: false, length: 0.164 },
	torch: { hangs: false, flame: [0, 0.036, 0], light: [0, 0.046, 0], length: 0.07 },
	net: { hangs: true, length: 0.048 },
	lamp: { hangs: true, light: [0, -0.022, 0], length: 0.036 },
	hammer: { hangs: false, length: 0.046 },
	telescope: { hangs: false, length: 0.066 },
};

// ---------------------------------------------------------------------------------------------------------------
// Gear, in the frame of the joint that wears it
// ---------------------------------------------------------------------------------------------------------------

const EYES = FRAME.head + 0.0015;
/** Each piece as the rig wears it. Feet and shins are made for one side; `side` is +1 for the left (+x). */
export const worn = {
	/** Head frame (origin the neck joint, face toward +z): a dive mask on its strap, and a snorkel up the left side. */
	mask: (): Part[] => [
		p(box(0.0275, 0.0125, 0.007, 0, EYES, 0.0142), DARK),
		p(box(0.0225, 0.0082, 0.002, 0, EYES + 0.0004, 0.0182), GLASS),
		p(box(0.0062, 0.0052, 0.0058, 0, EYES - 0.0064, 0.0162), DARK),
		p(new THREE.CylinderGeometry(0.0171, 0.0171, 0.0032, 8, 1, true).translate(0, EYES, 0), DARK),
		p(tube([0.0182, EYES - 0.006, 0.007], [0.0196, EYES + 0.021, -0.003], 0.0019, 0.0019, 5), ORANGE),
		p(post(0.0023, 0.004, 0.0196, EYES + 0.0225, -0.0033, 5), DARK),
		p(tube([0.0182, EYES - 0.006, 0.007], [0.007, EYES - 0.0105, 0.0158], 0.0017, 0.0017, 5), DARK),
	],
	/** Foot frame (origin the ankle, sole at -FRAME.ankle, toes toward +z): a swim fin over the foot. */
	fins: (): Part[] => [
		p(box(0.0152, 0.0082, 0.017, 0, -0.0046, 0.0095), RUBBER),
		p(
			raised(
				[
					[-0.0068, 0.012],
					[0.0068, 0.012],
					[0.0128, 0.054],
					[0.0092, 0.061],
					[0, 0.057],
					[-0.0092, 0.061],
					[-0.0128, 0.054],
				],
				-FRAME.ankle,
				0.0022,
			),
			TEAL,
		),
		...[-1, 1].map((side) => p(beam([side * 0.0066, -0.0066, 0.012], [side * 0.0122, -0.0068, 0.054], 0.0026, 0.0032), shade(TEAL, 0.62))),
		p(box(0.0026, 0.0012, 0.03, 0, -0.0064, 0.035), shade(TEAL, 0.62)),
	],
	/** Spine frame (origin the waist, chest toward +z): a small air bottle on the back, its harness, and the hose over the right shoulder. */
	tank: (): Part[] => [
		p(post(0.0076, 0.027, 0, 0.0205, -0.0215, 8), YELLOW),
		p(dome(0.0076, 0, 0.034, -0.0215, 8).scale(1, 0.75, 1).translate(0, 0.0085, 0), YELLOW),
		p(post(0.0079, 0.0026, 0, 0.012, -0.0215, 8), DARK),
		p(post(0.0079, 0.0026, 0, 0.029, -0.0215, 8), DARK),
		p(box(0.0052, 0.0046, 0.0052, 0, 0.0415, -0.0215), STEEL),
		p(box(0.0085, 0.002, 0.0022, 0, 0.0425, -0.0215), DARK),
		...[-1, 1].flatMap((side) => [
			p(beam([side * 0.0125, 0.005, 0.0142], [side * 0.0135, 0.0405, 0.0105], 0.0046, 0.0016), DARK),
			p(beam([side * 0.0135, 0.0405, 0.0105], [side * 0.012, 0.041, -0.0135], 0.0046, 0.0016), DARK),
		]),
		p(box(0.0405, 0.0036, 0.0292, 0, 0.0065, 0), DARK),
		...bent(
			[
				[-0.002, 0.042, -0.0205],
				[-0.0165, 0.0445, -0.006],
				[-0.0135, 0.036, 0.0148],
			],
			0.0018,
			RUBBER,
		),
		p(blob(0.0032, -0.0135, 0.0345, 0.0158, [1, 0.8, 0.7], 6, 4), STEEL),
	],
	/** Spine frame: a vest of scavenged plate. A steel chest plate over half a road sign, a rusted back plate, leather between. */
	vest: (): Part[] => [
		p(box(0.0375, 0.017, 0.0042, 0, 0.0285, 0.0152), PLATE),
		p(box(0.0375, 0.0016, 0.0046, 0, 0.0205, 0.0152), shade(PLATE, 0.7)),
		p(box(0.032, 0.0135, 0.0038, 0.001, 0.0125, 0.0158), YELLOW),
		p(box(0.032, 0.0034, 0.0042, 0.001, 0.0135, 0.0158), DARK),
		...[-1, 1].flatMap((sx) => [0.0225, 0.0345].map((y) => p(box(0.0022, 0.0022, 0.005, sx * 0.0155, y, 0.0153), DARK))),
		p(box(0.036, 0.031, 0.0042, 0, 0.0215, -0.0152), RUST),
		p(box(0.02, 0.012, 0.0046, -0.004, 0.027, -0.0153), shade(RUST, 0.72)),
		...[-1, 1].flatMap((side) => [
			p(beam([side * 0.0135, 0.036, 0.0152], [side * 0.0135, 0.0418, 0.001], 0.0062, 0.0022), LEATHER),
			p(beam([side * 0.0135, 0.0418, 0.001], [side * 0.0135, 0.036, -0.0152], 0.0062, 0.0022), LEATHER),
			p(box(0.0024, 0.005, 0.029, side * 0.0212, 0.0155, 0), LEATHER),
		]),
	],
	/** Upper arm frame (origin the shoulder, arm along -y): a shoulder plate, worn with the vest on the left. */
	pauldron: (): Part[] => [p(dome(0.0102, 0, 0, 0, 7).scale(1.05, 0.8, 1.1).translate(0.001, -0.0035, 0), PLATE), p(post(0.0092, 0.0024, 0.0005, -0.0042, 0, 7).scale(1.05, 1, 1.1), RUST)],
	/** Head frame: an open-faced pot helmet with a nasal bar, a welded crest and a guard over the nape. */
	helmet: (): Part[] => [
		p(dome(0.0186, 0, FRAME.head + 0.001, 0, 8).scale(1, 1.02, 1), PLATE),
		p(post(0.0196, 0.003, 0, FRAME.head + 0.0015, 0, 8), shade(PLATE, 0.72)),
		p(arc(0.0192, 0.0105, Math.PI * 0.5, Math.PI, 0, FRAME.head - 0.0045, 0, 5), shade(PLATE, 0.85)),
		p(box(0.0034, 0.0125, 0.0022, 0, FRAME.head - 0.0035, 0.0186), shade(PLATE, 0.72)),
		p(box(0.0032, 0.004, 0.03, 0, FRAME.head + 0.0182, -0.001), RUST),
		...[-1, 1].map((side) => p(box(0.0024, 0.0024, 0.0024, side * 0.0165, FRAME.head + 0.006, 0.0085), DARK)),
	],
	/** Shin frame (origin the knee, shin along -y): a plate down the front of the shin, a knee cap, two straps. */
	greaves: (): Part[] => [
		p(arc(0.0082, 0.0185, -1.25, 2.5, 0, -0.0135, 0, 4, 0.0094), PLATE),
		p(blob(0.0078, 0, -0.0012, 0.0042, [1, 1, 0.75], 6, 4), RUST),
		p(post(0.008, 0.0024, 0, -0.008, 0, 6), LEATHER),
		p(post(0.0074, 0.0024, 0, -0.0195, 0, 6), LEATHER),
	],
	/** Foot frame: a heavy boot with a steel toe and a turned-down cuff. */
	boots: (): Part[] => [
		p(box(0.0168, 0.003, 0.031, 0, -0.0075, 0.0052), DARK),
		p(box(0.0152, 0.0078, 0.026, 0, -0.0026, 0.0042), LEATHER),
		p(blob(0.0079, 0, -0.0034, 0.0165, [1, 0.74, 0.9], 6, 4), PLATE),
		p(taper(0.0094, 0.0086, 0.0125, 0, 0.0055, 0, 6), LEATHER),
		p(post(0.0101, 0.003, 0, 0.0112, 0, 6), shade(LEATHER, 1.35)),
		...[0.001, 0.005].map((y) => p(box(0.007, 0.0012, 0.002, 0, y, 0.0086), ROPE)),
	],
};

// ---------------------------------------------------------------------------------------------------------------
// Gear, lying about
// ---------------------------------------------------------------------------------------------------------------

/** A wetsuit laid out flat: arms spread, a stripe down each side. */
const wetsuitFlat = (): Part[] => {
	const flat = (w: number, long: number, x: number, z: number, turn: number, tint: Rgb, lift = 0) => p(new THREE.BoxGeometry(w, 0.005 + lift, long).rotateY(turn).translate(x, 0.0025 + lift / 2, z), tint);
	return [
		// The body, a leg each side below it, an arm each side thrown out, the collar, and the zip down the chest.
		flat(0.04, 0.05, 0, 0.005, 0, NEOPRENE),
		...[-1, 1].flatMap((side) => [
			flat(0.017, 0.052, side * 0.0135, -0.044, side * -0.08, NEOPRENE),
			flat(0.014, 0.04, side * 0.036, 0.016, side * 0.95, NEOPRENE),
			flat(0.004, 0.05, side * 0.018, 0.005, 0, YELLOW, 0.0008),
			flat(0.0135, 0.004, side * 0.0155, -0.066, side * -0.08, YELLOW, 0.0008),
			flat(0.004, 0.0125, side * 0.051, 0.0055, side * 0.95, YELLOW, 0.0008),
		]),
		flat(0.016, 0.008, 0, 0.032, 0, shade(NEOPRENE, 1.5), 0.0008),
		flat(0.002, 0.03, 0, 0.012, 0, STEEL, 0.001),
	];
};

const WORN_DISPLAY: Record<GearId, () => Part[]> = {
	// The mask face up, as if set down.
	mask: () => grounded(worn.mask().map((g) => g.translate(0, -EYES, -0.004).rotateX(-Math.PI / 2 + 0.3).rotateY(0.4))),
	// A pair of fins, one across the other.
	fins: () => [...grounded(set(worn.fins(), -0.012, 0, -0.03, 0.2)), ...grounded(set(worn.fins(), 0.012, 0, -0.03, -0.35)).map((g) => g.translate(0, 0.0035, 0))],
	// The bottle stood on end with its harness.
	tank: () => grounded(set(worn.tank(), 0, 0, 0.0215)),
	wetsuit: wetsuitFlat,
	// The vest standing on its hem.
	vest: () => grounded(set([...worn.vest(), ...set(worn.pauldron(), FRAME.shoulderX, FRAME.shoulderY + 0.002, 0)], 0, 0, 0, 0.5)),
	helmet: () => grounded(set(worn.helmet(), 0, 0, 0, 0.4)),
	// A pair of greaves, one leaning on the other.
	greaves: () => [...grounded(set(worn.greaves(), -0.008, 0, 0, 0.3, 0.12)), ...grounded(set(worn.greaves(), 0.01, 0, 0.004, -0.5, 0.5, 0.2))],
	boots: () => [...grounded(set(worn.boots(), -0.011, 0, 0, 0.15)), ...grounded(set(worn.boots(), 0.011, 0, 0.004, -0.3))],
};

const TOOL_DISPLAY: Record<ToolId, () => Part[]> = {
	knife: () => grounded(set(knife(), 0, 0, 0, 1.2, Math.PI / 2, 0)).map((g) => g.translate(0, 0, -0.012)),
	spear: () => grounded(set(spear(), 0, 0, 0, 1.4, Math.PI / 2, 0)).map((g) => g.translate(-0.026, 0, 0)),
	// Unlit, propped on a stone so its head is off the ground.
	torch: () => [...grounded(set(torch(), 0, 0, 0, 0.3, 0, Math.PI / 2 - 0.32)).map((g) => g.translate(-0.006, 0, 0)), p(blob(0.007, 0.014, 0.003, 0.006, [1.2, 0.7, 1], 6, 4), STONE)],
	// The net heaped where it was dropped.
	net: () => [
		tinted(blob(0.024, 0, 0.006, 0, [1.25, 0.5, 1], 8, 5), (x, y, z) => ((Math.floor(x / 0.006) + Math.floor(z / 0.006) + Math.floor(y / 0.004)) % 2 ? NET : shade(NET, 0.72))),
		p(blob(0.013, 0.012, 0.014, -0.006, [1.2, 0.6, 1], 6, 4), shade(NET, 0.86)),
		...[0.3, 1.5, 2.8, 4.1, 5.2].map((a) => p(blob(0.0034, Math.cos(a) * 0.026, 0.0045, Math.sin(a) * 0.02, [1, 0.8, 1], 6, 4), ORANGE)),
		p(ring(0.008, 0.0013, 0, 0, 0, 7).rotateX(Math.PI / 2).translate(-0.028, 0.0015, 0.016), ROPE),
	],
	lamp: () => grounded(lamp()),
	hammer: () => grounded(set(hammer(), 0, 0, 0, 1.9, Math.PI / 2, 0)).map((g) => g.translate(-0.008, 0, 0)),
	// Shut and laid on its side, a little askew.
	telescope: () => grounded(set(telescope(), 0, 0, 0, 0.5, 0, -Math.PI / 2, 0.62)).map((g) => g.translate(-0.006, 0, 0)),
};

// ---------------------------------------------------------------------------------------------------------------
// The home pod's fittings
// ---------------------------------------------------------------------------------------------------------------

/**
 * Where a sleeper lies on the bunk, in the bunk's frame: stand the body's group here, turned by `turn`, in the "sleep"
 * gait (which lies along its own z with the head toward -z) and the head comes to rest on the pillow.
 */
export const BUNK_SLEEP = { x: 0.004, y: 0.033, z: 0, turn: Math.PI / 2 } as const;

/**
 * A place to sleep: a pallet bunk with a striped mattress, a pillow at -x and a blanket thrown back over the foot,
 * under a patched sailcloth lean-to with a lantern on its front pole. 0.29 long (x) by 0.15 (z); the lantern hangs at
 * (0.03, 0.098, 0.064).
 */
const bunk = (): Part[] => {
	const [TOP, BACK, FRONT] = [0.033, 0.158, 0.118];
	const posts: Xyz[] = [
		[-0.128, BACK, -0.064],
		[0.03, BACK, -0.064],
		[0.03, FRONT, 0.064],
		[-0.128, FRONT, 0.064],
	];
	const cloth = (y: number): Xyz[] => [
		[-0.14, BACK + 0.006 + y, -0.074],
		[0.042, BACK + 0.006 + y, -0.074],
		[0.042, FRONT - 0.004 + y, 0.08],
		[-0.14, FRONT - 0.004 + y, 0.08],
	];
	return [
		// Pallet blocks and the frame on them.
		...[-0.085, 0, 0.085].flatMap((x) => [-0.034, 0.034].map((z) => p(box(0.024, 0.012, 0.02, x, 0.006, z), TIMBER))),
		p(box(0.2, 0.007, 0.092, 0, 0.0155, 0), PLANK),
		...[-0.046, 0.046].map((z) => p(box(0.204, 0.013, 0.006, 0, 0.0215, z), WOOD)),
		p(box(0.006, 0.013, 0.098, 0.1, 0.0215, 0), WOOD),
		// The head board: three planks on two battens.
		...[-0.032, 0, 0.032].map((z, n) => p(box(0.006, 0.04, 0.03, -0.101, 0.035, z), n === 1 ? PLANK : WOOD)),
		// The mattress, ticking striped.
		tinted(box(0.192, 0.014, 0.084, 0, 0.026, 0), (_x, y, z) => (y > 0.03 && Math.floor((z + 0.2) / 0.0105) % 2 ? [0.42, 0.5, 0.62] : CANVAS)),
		p(blob(0.021, -0.073, TOP + 0.0045, 0, [0.9, 0.42, 1.5], 7, 4), WHITE),
		// The blanket, thrown back in a heap over the foot of the bed: a sleeper's legs lie inside it.
		tinted(blob(0.05, 0.047, TOP - 0.002, 0, [1.02, 0.58, 0.92], 8, 5), (x, y) => (y < TOP - 0.004 ? CANVAS : Math.abs(x - 0.03) < 0.006 || Math.abs(x - 0.062) < 0.006 ? [0.9, 0.82, 0.6] : RED)),
		p(box(0.012, 0.007, 0.088, -0.001, TOP + 0.011, 0), [0.9, 0.82, 0.6]),
		// The lean-to: four poles, the sailcloth with a patch in it, and a guy to the deck at each end.
		...posts.map(([x, y, z]) => p(tube([x, 0, z], [x, y + 0.004, z], 0.0036, 0.003, 5), TIMBER)),
		p(beam(posts[2] as Xyz, posts[3] as Xyz, 0.005), TIMBER),
		p(beam(posts[0] as Xyz, posts[1] as Xyz, 0.005), TIMBER),
		p(faces([...cloth(0), ...cloth(0.003)], [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], [-0.05, 0.14, 0]), CANVAS),
		p(faces([[-0.1, BACK - 0.011, -0.01], [-0.058, BACK - 0.011, -0.01], [-0.058, BACK - 0.0215, 0.03], [-0.1, BACK - 0.0215, 0.03]].map(([x, y, z]) => [x as number, (y as number) + 0.0065, z as number] as Xyz), [[0, 1, 2, 3]], [0, 0, 0]), BLUE),
		p(beam([-0.128, BACK, -0.064], [-0.165, 0, -0.07], 0.0022), ROPE),
		p(beam([0.03, BACK, -0.064], [0.066, 0, -0.07], 0.0022), ROPE),
		// The lantern on the front pole.
		p(beam([0.03, FRONT - 0.006, 0.064], [0.03, FRONT - 0.006, 0.076], 0.002), STEEL),
		...set(lamp(), 0.03, FRONT - 0.006, 0.076, 0, 0, 0, 0.8),
		// A crate by the head for a table, a mug on it.
		...set(crate(), -0.118, 0, 0.012, 0.2, 0, 0, 0.5),
		p(post(0.0052, 0.008, -0.118, 0.039, 0.016, 6), [0.85, 0.85, 0.8]),
	];
};

/**
 * A workbench, its front toward +z: a thick top 0.074 above the deck on a steel frame, a blue vice at the right-hand
 * end, a tool board behind with a saw, a spanner and a mallet hung on it, a tool box and a coil on the shelf below.
 * 0.22 long (x) by 0.1 (z), 0.15 tall.
 */
const workbench = (): Part[] => {
	const TOP = 0.074;
	const VICE: Rgb = [0.2, 0.36, 0.56];
	return [
		p(box(0.214, 0.009, 0.088, 0, TOP - 0.0045, 0), WOOD),
		p(box(0.214, 0.0092, 0.012, 0, TOP - 0.0046, 0.039), PLANK),
		...[-0.097, 0.097].flatMap((x) => [-0.035, 0.035].map((z) => p(box(0.008, TOP - 0.009, 0.008, x, (TOP - 0.009) / 2, z), DARK))),
		...[-0.035, 0.035].map((z) => p(box(0.194, 0.006, 0.005, 0, 0.022, z), DARK)),
		...[-0.097, 0.097].map((x) => p(box(0.005, 0.006, 0.07, x, 0.022, 0), DARK)),
		p(box(0.19, 0.004, 0.07, 0, 0.027, 0), PLANK),
		// On the shelf: a red tool box with its handle, a coil of rope, a tin.
		p(box(0.052, 0.022, 0.03, -0.05, 0.04, 0.004), RED),
		p(box(0.054, 0.004, 0.032, -0.05, 0.052, 0.004), shade(RED, 0.75)),
		p(box(0.02, 0.003, 0.004, -0.05, 0.057, 0.004), STEEL),
		p(ring(0.012, 0.0045, 0, 0, 0, 7).rotateX(Math.PI / 2).translate(0.02, 0.0335, 0.004), ROPE),
		p(post(0.008, 0.016, 0.062, 0.037, -0.006, 6), TEAL),
		// The tool board, with what hangs on it.
		...[-0.1, 0.1].map((x) => p(box(0.006, 0.076, 0.006, x, TOP + 0.038, -0.041), DARK)),
		p(box(0.206, 0.06, 0.004, 0, TOP + 0.045, -0.041), [0.5, 0.4, 0.28]),
		p(box(0.21, 0.004, 0.014, 0, TOP + 0.076, -0.037), PLANK),
		// A hand saw: the blade and its handle.
		p(cut([[-0.085, TOP + 0.05], [-0.03, TOP + 0.043], [-0.03, TOP + 0.036], [-0.085, TOP + 0.03]], 0.0014).translate(0, 0, -0.0375), BLADE),
		p(box(0.012, 0.024, 0.003, -0.09, TOP + 0.04, -0.0375), TIMBER),
		// A spanner and a mallet.
		p(beam([-0.012, TOP + 0.026, -0.0375], [-0.006, TOP + 0.058, -0.0375], 0.004, 0.0016), STEEL),
		p(ring(0.0045, 0.0018, -0.0055, TOP + 0.061, -0.0375, 6), STEEL),
		p(beam([0.02, TOP + 0.024, -0.0375], [0.02, TOP + 0.054, -0.0375], 0.0036, 0.003), WOOD),
		p(box(0.02, 0.011, 0.007, 0.02, TOP + 0.058, -0.0365), TIMBER),
		// A work lamp on an arm at the left-hand end.
		...bent(
			[
				[-0.095, TOP, -0.03],
				[-0.095, TOP + 0.05, -0.03],
				[-0.07, TOP + 0.064, -0.012],
			],
			0.003,
			DARK,
		),
		p(taper(0.004, 0.009, 0.008, 0, 0, 0, 6).rotateX(0.5).translate(-0.066, TOP + 0.061, -0.009), YELLOW),
		p(blob(0.0045, -0.064, TOP + 0.057, -0.0065, [1, 1, 1], 6, 4), LAMP),
		// The vice: a fixed jaw, a sliding one, the screw and its bar.
		p(box(0.03, 0.006, 0.026, 0.074, TOP + 0.003, 0.026), VICE),
		p(box(0.026, 0.02, 0.007, 0.074, TOP + 0.014, 0.018), VICE),
		p(box(0.026, 0.02, 0.007, 0.074, TOP + 0.014, 0.034), VICE),
		...[0.0218, 0.0302].map((z) => p(box(0.026, 0.004, 0.0015, 0.074, TOP + 0.022, z), PLATE)),
		p(tube([0.074, TOP + 0.011, 0.034], [0.074, TOP + 0.011, 0.052], 0.0026, 0.0026, 6), STEEL),
		p(beam([0.062, TOP + 0.011, 0.05], [0.086, TOP + 0.011, 0.05], 0.0022), STEEL),
		// Work in hand: a board in the vice, a hammer and a tin of nails on the top.
		p(box(0.012, 0.03, 0.006, 0.074, TOP + 0.026, 0.026), WOOD),
		...set(grounded(set(hammer(), 0, 0, 0, 0, Math.PI / 2, 0)), -0.02, TOP, 0.012, 2.1),
		p(post(0.0065, 0.009, 0.03, TOP + 0.0045, -0.012, 6), STEEL),
		p(box(0.05, 0.004, 0.02, -0.055, TOP + 0.002, -0.014), PLANK),
	];
};

/** The two fuels' colours, on drums and cans alike: oil's red, bio-fuel's green. */
const OIL_RED: Rgb = [0.72, 0.16, 0.12];
const BIO_GREEN: Rgb = [0.24, 0.52, 0.3];
const COPPER: Rgb = [0.78, 0.44, 0.24];
/**
 * A 20 L jerrycan standing on its base, its broad face toward +z: the pressed can with its shoulder cut away under
 * three bars of handle, the cross pressed into each face, and the cap on its spout. 0.028 long, 0.039 tall.
 */
const jerrycanParts = (tint: Rgb): Part[] => [
	p(cut([[-0.014, 0], [0.014, 0], [0.014, 0.03], [0.006, 0.035], [-0.004, 0.035], [-0.014, 0.027]], 0.012), tint),
	...[-1, 1].flatMap((side) => [0.6, -0.6].map((lean) => p(new THREE.BoxGeometry(0.03, 0.0022, 0.001).rotateZ(lean).translate(0, 0.0145, side * 0.0062), shade(tint, 0.78)))),
	...[-0.004, 0, 0.004].map((z) => p(tube([-0.012, 0.0345, z], [0.004, 0.0385, z], 0.0011, 0.0011, 5), shade(tint, 0.85))),
	p(tube([0.008, 0.034, 0], [0.012, 0.039, 0], 0.0028, 0.0026, 6), shade(tint, 0.7)),
	p(blob(0.0032, 0.0125, 0.0396, 0, [1, 0.6, 1], 6, 3), DARK),
];
const jerrycan = (): Part[] => jerrycanParts(OIL_RED);
/** A 200 L drum lying on its side along x, about its own middle: two rolling hoops, the rims, a bung, and a brass tap low on the end toward +x. */
const drum = (tint: Rgb): Part[] => [
	p(wheel(0.025, 0.074, 0, 0, 0, 12).rotateY(Math.PI / 2), tint),
	...[-0.036, -0.012, 0.012, 0.036].map((x) => p(wheel(0.0262, 0.003, 0, 0, 0, 12).rotateY(Math.PI / 2).translate(x, 0, 0), shade(tint, 0.8))),
	p(post(0.004, 0.003, -0.02, 0.0258, 0, 6), STEEL),
	p(tube([0.037, -0.017, 0], [0.047, -0.017, 0], 0.003, 0.003, 6), [0.86, 0.68, 0.26]),
	p(tube([0.047, -0.017, 0], [0.047, -0.026, 0], 0.0026, 0.0022, 6), [0.86, 0.68, 0.26]),
	p(box(0.002, 0.008, 0.004, 0.044, -0.011, 0), RED),
];
/**
 * The quay's fuel point, its front toward +z: two drums on a steel cradle, oil's red over bio-fuel's green, each with
 * its tap; a rotary hand pump on a standpipe at the right-hand end with its crank, and the hose from it coiled on a
 * hook with the nozzle hung up; a drip tray under the taps; and two jerrycans waiting at its foot. 0.2 long (x) by
 * 0.09 (z), 0.16 tall.
 */
const fuelPoint = (): Part[] => {
	const legs = [-0.05, 0.05].flatMap((x) => [-0.026, 0.026].map((z) => p(tube([x * 1.15, 0, z * 1.25], [x, 0.118, z], 0.0035, 0.003, 5), DARK)));
	const cradle = (y: number) => [...[-0.05, 0.05].map((x) => p(box(0.006, 0.005, 0.06, x, y, 0), DARK)), ...[-0.022, 0.022].map((z) => p(box(0.106, 0.004, 0.005, 0, y + 0.001, z), DARK))];
	return [
		...legs,
		...cradle(0.014),
		...cradle(0.074),
		...set(drum(BIO_GREEN), -0.004, 0.0445, 0),
		...set(drum(OIL_RED), -0.004, 0.1045, 0),
		// The drip tray, and a rag over the cradle's end.
		p(box(0.05, 0.004, 0.05, 0.05, 0.004, 0), STEEL),
		p(box(0.044, 0.002, 0.044, 0.05, 0.0065, 0), [0.1, 0.1, 0.12]),
		// The pump: a standpipe, the round body with its crank, the suction pipe back to the drums, the hose and its nozzle.
		p(tube([0.082, 0, 0.012], [0.082, 0.1, 0.012], 0.004, 0.004, 6), STEEL),
		p(box(0.022, 0.004, 0.022, 0.082, 0.002, 0.012), DARK),
		p(wheel(0.013, 0.012, 0.082, 0.104, 0.012, 10), YELLOW),
		p(wheel(0.006, 0.016, 0.082, 0.104, 0.012, 8), DARK),
		p(tube([0.082, 0.104, 0.021], [0.092, 0.116, 0.024], 0.0022, 0.0022, 5), STEEL),
		p(blob(0.004, 0.093, 0.117, 0.0255, [1, 1, 1.3], 6, 4), RED),
		...bent(
			[
				[0.07, 0.108, 0.012],
				[0.052, 0.116, 0.004],
				[0.04, 0.112, 0],
			],
			0.003,
			STEEL,
		),
		p(ring(0.017, 0.0036, 0.082, 0.066, 0.018, 10), RUBBER),
		p(ring(0.014, 0.0034, 0.082, 0.066, 0.022, 10), RUBBER),
		p(tube([0.082, 0.085, 0.017], [0.082, 0.092, 0.012], 0.003, 0.003, 5), RUBBER),
		p(tube([0.094, 0.07, 0.02], [0.097, 0.05, 0.02], 0.0034, 0.0026, 6), STEEL),
		p(tube([0.097, 0.05, 0.02], [0.104, 0.044, 0.02], 0.0022, 0.0018, 5), STEEL),
		// Two cans at its foot: one of each.
		...set(jerrycanParts(OIL_RED), -0.078, 0, 0.03, 0.3),
		...set(jerrycanParts(BIO_GREEN), -0.046, 0, 0.036, -0.2),
	];
};
/**
 * The fuel still, its front toward +z: a copper pot on a firebox of stones with its fire door, the helmet and the
 * swan neck over to the worm tub (a coopered barrel the coil runs down through, cooled with sea water), the spout
 * from the tub's foot into a green jerrycan, a heap of kelp waiting and a pail of fish oil. 0.2 long (x) by 0.09
 * (z), 0.15 tall.
 */
const fuelStill = (): Part[] => {
	const stones = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
		const a = n * 0.628;
		return p(blob(0.012, -0.045 + Math.cos(a) * 0.03, 0.009 + (n % 2) * 0.014, Math.sin(a) * 0.03, [1.1, 0.75, 1], 6, 4).rotateY(0), n % 3 ? STONE : shade(STONE, 0.82));
	});
	return [
		...stones,
		p(post(0.03, 0.006, -0.045, 0.033, 0, 10), DARK),
		p(box(0.016, 0.014, 0.004, -0.045, 0.012, 0.031), DARK),
		p(blob(0.005, -0.045, 0.012, 0.03, [1, 1, 0.4], 6, 4), FLAME),
		// The pot, its shoulder and helmet, turned in copper; a band of rivets; the neck over to the worm.
		p(
			spun(
				[
					[0.004, 0.036],
					[0.026, 0.038],
					[0.033, 0.055],
					[0.03, 0.078],
					[0.016, 0.092],
					[0.011, 0.1],
					[0.016, 0.11],
					[0.013, 0.122],
					[0.004, 0.128],
				],
				10,
			).translate(-0.045, 0, 0),
			COPPER,
		),
		p(ring(0.0325, 0.0018, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(-0.045, 0.058, 0), shade(COPPER, 0.75)),
		p(ring(0.0115, 0.0018, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(-0.045, 0.1, 0), shade(COPPER, 0.75)),
		...bent(
			[
				[-0.045, 0.126, 0],
				[-0.03, 0.142, 0],
				[0.02, 0.138, 0],
				[0.048, 0.118, 0],
				[0.05, 0.1, 0],
			],
			0.0042,
			COPPER,
		),
		// The worm tub: staves and two hoops, water in its top, the coil's turns showing over it.
		tinted(post(0.028, 0.086, 0.05, 0.043, 0, 10), (x, _y, z) => (Math.floor((Math.atan2(z, x - 0.05) + Math.PI) * 3.2) % 2 ? WOOD : shade(WOOD, 0.86))),
		...[0.02, 0.066].map((y) => p(ring(0.0288, 0.002, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(0.05, y, 0), DARK)),
		p(post(0.025, 0.002, 0.05, 0.0865, 0, 10), [0.2, 0.42, 0.5]),
		...[0.091, 0.097].map((y, n) => p(ring(0.014 - n * 0.003, 0.0024, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(0.05, y, 0), COPPER)),
		// The spout, and the can it runs into; a pail of fish oil; kelp heaped to go in.
		p(tube([0.074, 0.014, 0.012], [0.09, 0.046, 0.02], 0.003, 0.0026, 5).translate(0, 0, 0), COPPER),
		...set(jerrycanParts(BIO_GREEN), 0.096, 0, 0.026, 0.4),
		p(taper(0.012, 0.009, 0.018, -0.006, 0.009, 0.034, 8), STEEL),
		p(post(0.0105, 0.002, -0.006, 0.0175, 0.034, 8), [0.72, 0.6, 0.3]),
		...[0, 1, 2, 3, 4].map((n) => p(blob(0.011, -0.088 + (n % 2) * 0.012, 0.006 + n * 0.004, 0.03 - n * 0.006, [1.5, 0.5, 0.8], 6, 4).rotateY(n * 0.7), n % 2 ? [0.2, 0.4, 0.22] : [0.3, 0.46, 0.2])),
	];
};

/** Where each fire burns, in its own frame: stand a light, or a live `flame()`, here. */
export const FLAME_AT: Record<"campfire" | "torchPost", Xyz> = { campfire: [0, 0.03, 0], torchPost: [0, 0.147, 0] };

/** A ring of stones round split logs stacked to a point, burning. 0.09 across, 0.075 tall with its flames. */
const campfire = (): Part[] => {
	const stones = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
		const a = n * 0.785 + 0.2;
		const s = 0.85 + 0.3 * Math.abs(Math.sin(n * 2.7));
		return p(blob(0.0105 * s, Math.cos(a) * 0.036, 0.005 * s, Math.sin(a) * 0.036, [1.15, 0.72, 0.95], 6, 4).rotateY(n), n % 3 ? STONE : shade(STONE, 0.8));
	});
	const logs = [0.3, 1.5, 2.7, 3.9, 5.1].map((a, n) => p(tube([Math.cos(a) * 0.027, 0.003, Math.sin(a) * 0.027], [-Math.cos(a) * 0.004, 0.034 + (n % 2) * 0.004, -Math.sin(a) * 0.004], 0.0048, 0.004, 5), n % 2 ? TIMBER : [0.2, 0.14, 0.1]));
	return [
		p(post(0.03, 0.003, 0, 0.0015, 0, 8), [0.16, 0.14, 0.13]),
		...stones,
		...logs,
		...[0.9, 3.3, 4.6].map((a) => p(blob(0.005, Math.cos(a) * 0.012, 0.005, Math.sin(a) * 0.012, [1, 0.6, 1], 5, 3), [1.5, 0.5, 0.15])),
		...set(flameParts(), 0, 0.022, 0, 0, 0, 0, 2.3),
		...set(flameParts(), 0.011, 0.012, 0.006, 1, 0, 0, 1.3),
		...set(flameParts(), -0.009, 0.014, -0.008, 2, 0, 0, 1.5),
	];
};

/** A torch on a post, for a deck or the sand: a foot, a braced timber, an iron basket, alight. 0.17 tall. */
const torchPost = (): Part[] => [
	p(box(0.03, 0.005, 0.03, 0, 0.0025, 0), DARK),
	p(tube([0, 0.004, 0], [0, 0.124, 0], 0.0048, 0.0042, 6), TIMBER),
	...[0, 1, 2, 3].map((n) => p(beam([Math.cos(n * 1.571) * 0.014, 0.005, Math.sin(n * 1.571) * 0.014], [0, 0.03, 0], 0.0035), TIMBER)),
	p(post(0.0052, 0.004, 0, 0.07, 0, 6), ROPE),
	// The basket: a ring, four straps, a pan.
	p(taper(0.0115, 0.0065, 0.014, 0, 0.131, 0, 6), DARK),
	p(post(0.0122, 0.0025, 0, 0.1385, 0, 6), STEEL),
	p(blob(0.009, 0, 0.14, 0, [1, 0.5, 1], 6, 4), [0.28, 0.2, 0.14]),
	...set(flameParts(), 0, 0.142, 0, 0, 0, 0, 1.35),
];

/** Salvage cargo: a slatted crate, banded, with a stencilled stripe. 0.07 a side, origin under its middle. */
function crate(): Part[] {
	const S = 0.07;
	const h = S / 2;
	return [
		tinted(box(S - 0.006, S - 0.006, S - 0.006, 0, h, 0), (_x, y) => (Math.floor(y / 0.0125) % 2 ? WOOD : shade(WOOD, 0.88))),
		// Corner posts and the frames top and bottom.
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.009, S, 0.009, sx * (h - 0.0045), h, sz * (h - 0.0045)), PLANK))),
		...[0.0045, S - 0.0045].flatMap((y) => [
			...[-1, 1].map((sz) => p(box(S, 0.009, 0.009, 0, y, sz * (h - 0.0045)), PLANK)),
			...[-1, 1].map((sx) => p(box(0.009, 0.009, S, sx * (h - 0.0045), y, 0), PLANK)),
		]),
		// A brace across two faces, the lid's boards, a stripe of paint and a rope becket.
		p(beam([-h + 0.008, 0.008, h - 0.002], [h - 0.008, S - 0.008, h - 0.002], 0.008, 0.004), PLANK),
		p(beam([h - 0.002, 0.008, h - 0.008], [h - 0.002, S - 0.008, -h + 0.008], 0.004, 0.008), PLANK),
		p(box(S - 0.012, 0.003, 0.02, 0, S, 0.016), shade(WOOD, 1.12)),
		p(box(S - 0.012, 0.003, 0.02, 0, S, -0.016), shade(WOOD, 0.9)),
		p(box(0.022, 0.016, 0.001, -0.012, h + 0.004, -h + 0.0025), TEAL),
		p(box(0.001, 0.016, 0.022, -h + 0.0025, h + 0.004, 0.008), TEAL),
		...bent(
			[
				[-0.012, S - 0.012, -h],
				[-0.007, S - 0.024, -h - 0.004],
				[0.007, S - 0.024, -h - 0.004],
				[0.012, S - 0.012, -h],
			],
			0.003,
			ROPE,
		),
	];
}

// ---------------------------------------------------------------------------------------------------------------
// The tug's fittings. Each is drawn about its mounting point, in the tug's frame: bow toward +x, starboard +z.
// ---------------------------------------------------------------------------------------------------------------

/** Where the crane's foot bolts to the tug's afterdeck, to starboard between the funnel and the winch: world scale, the tug's frame. */
export const BOAT_ARM_AT = { x: -0.29, y: 0.105, z: 0.15 } as const;
/** Where the trawl gallows stands: the top of the stern bulwark on the centre line, over the stern ladder. */
export const BOAT_NET_AT = { x: -0.567, y: 0.148, z: 0 } as const;
/** Where the work light stands: the front of the wheelhouse roof, looking forward. Its lens is 0.019 ahead and 0.047 up. */
export const BOAT_LAMP_AT = { x: 0.26, y: 0.399, z: 0 } as const;

/** The crane's measures: the boom's pivot above the foot, the boom and jib pivot to pivot, and the fall's shortest length. */
export const BOAT_ARM = { pivot: 0.1, boom: 0.2, jib: 0.16, fall: 0.022 } as const;
const CRANE: Rgb = [0.96, 0.6, 0.1];
/** The crane put away: slewed to point aft and outboard, the boom well up, the jib folded down beside the column. */
export const STOWED = { slew: Math.PI * 0.8, lift: 1.3, knuckle: -2.55 } as const;

/**
 * The knuckle-boom crane in pieces, each about its own pivot so it can be posed:
 *  - `base`: foot, slewing ring and column; origin the mounting point, turn it about y. The boom pivots at (0, BOAT_ARM.pivot, 0).
 *  - `boom`: origin its pivot, lying along +x for BOAT_ARM.boom; raise it by turning about z.
 *  - `jib`: origin the knuckle, lying along +x for BOAT_ARM.jib; fold it by turning about z (negative folds it down).
 *  - `line`: a unit of wire hanging from the origin to y = -1: scale its y by the length paid out.
 *  - `hook`: the block and hook, hanging from its origin; 0.03 long.
 * `createBoatArm()` assembles them, with the rams, and poses them.
 */
export const boatArmParts = () => arm ?? (arm = makeArm());
let arm: ReturnType<typeof makeArm> | null = null;
const makeArm = () => {
	const merged = (parts: Part[]) => mergeGeometries(parts);
	const base = merged([
		p(box(0.056, 0.006, 0.056, 0, 0.003, 0), DARK),
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(post(0.0035, 0.004, sx * 0.021, 0.008, sz * 0.021, 5), STEEL))),
		p(taper(0.02, 0.024, 0.016, 0, 0.014, 0, 8), DARK),
		p(post(0.0225, 0.005, 0, 0.0245, 0, 8), YELLOW),
		// The column, and the cheeks the boom hangs between.
		p(taper(0.012, 0.016, 0.062, 0, 0.058, 0, 6), CRANE),
		...[-1, 1].map((side) => p(box(0.03, 0.03, 0.004, 0.002, 0.098, side * 0.0115), CRANE)),
		p(wheel(0.006, 0.03, 0, BOAT_ARM.pivot, 0, 6), DARK),
		// The ram's foot, a valve block with its levers, and a hose.
		p(box(0.014, 0.01, 0.012, 0.02, 0.036, 0), DARK),
		p(box(0.016, 0.02, 0.022, -0.016, 0.046, 0), STEEL),
		...[-0.006, 0, 0.006].map((z) => p(beam([-0.02, 0.056, z], [-0.027, 0.07, z], 0.002), RED)),
		p(beam([-0.012, 0.056, 0.012], [-0.004, 0.092, 0.014], 0.0022), RUBBER),
	]);
	const boom = merged([
		tinted(box(BOAT_ARM.boom, 0.02, 0.016, BOAT_ARM.boom / 2, 0, 0), (x) => (x > BOAT_ARM.boom - 0.02 ? DARK : CRANE)),
		p(box(0.03, 0.012, 0.018, 0.075, -0.014, 0), CRANE),
		p(wheel(0.0055, 0.024, BOAT_ARM.boom, 0, 0, 6), DARK),
		p(box(0.02, 0.01, 0.018, 0.12, 0.014, 0), CRANE),
		// Warning stripes near the knuckle.
		...[0.15, 0.164].map((x) => p(box(0.006, 0.0206, 0.0166, x, 0, 0), DARK)),
	]);
	const jib = merged([
		...[-1, 1].map((side) => p(box(0.03, 0.022, 0.003, 0.006, 0, side * 0.0095), CRANE)),
		tinted(box(BOAT_ARM.jib - 0.006, 0.014, 0.012, BOAT_ARM.jib / 2 + 0.003, 0, 0), (x) => (x > BOAT_ARM.jib - 0.03 ? YELLOW : CRANE)),
		p(box(0.016, 0.009, 0.014, 0.04, 0.011, 0), CRANE),
		// The sheave at the tip, between its cheeks.
		p(wheel(0.008, 0.005, BOAT_ARM.jib, -0.002, 0, 8), STEEL),
		...[-1, 1].map((side) => p(box(0.018, 0.016, 0.002, BOAT_ARM.jib - 0.002, -0.001, side * 0.0042), DARK)),
	]);
	const line = merged([p(box(0.0016, 1, 0.0016, 0, -0.5, 0), DARK)]);
	const hook = merged([
		p(box(0.011, 0.012, 0.008, 0, -0.006, 0), YELLOW),
		p(wheel(0.004, 0.0085, 0, -0.006, 0, 6), DARK),
		p(post(0.0016, 0.006, 0, -0.0145, 0, 5), STEEL),
		p(new THREE.TorusGeometry(0.0058, 0.0018, 4, 8, Math.PI * 1.45).rotateZ(Math.PI * 0.72).translate(0, -0.0225, 0), RED),
	]);
	// A ram is a barrel and a rod, each a unit long along +x from its origin: stretch each to half the span.
	const barrel = merged([p(new THREE.CylinderGeometry(0.0052, 0.0052, 1, 6).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), DARK)]);
	const rod = merged([p(new THREE.CylinderGeometry(0.0026, 0.0026, 1, 5).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), PLATE)]);
	return { base, boom, jib, line, hook, barrel, rod };
};

/** Where a pose leaves each piece of the crane, about the mounting point, with y up and the crane slewed to face +x. */
const armLayout = (lift: number, knuckle: number, drop: number, extend = 1) => {
	const knee = { x: Math.cos(lift) * BOAT_ARM.boom, y: BOAT_ARM.pivot + Math.sin(lift) * BOAT_ARM.boom };
	const tip = { x: knee.x + Math.cos(lift + knuckle) * BOAT_ARM.jib * extend, y: knee.y + Math.sin(lift + knuckle) * BOAT_ARM.jib * extend };
	const along = (from: { x: number; y: number }, angle: number, x: number, y: number) => ({ x: from.x + Math.cos(angle) * x - Math.sin(angle) * y, y: from.y + Math.sin(angle) * x + Math.cos(angle) * y });
	const rams = [
		[{ x: 0.022, y: 0.038 }, along({ x: 0, y: BOAT_ARM.pivot }, lift, 0.075, -0.016)],
		[along({ x: 0, y: BOAT_ARM.pivot }, lift, 0.12, 0.017), along(knee, lift + knuckle, 0.04, 0.013)],
	] as const;
	return { knee, tip, rams, fall: BOAT_ARM.fall + Math.max(0, drop) };
};

/**
 * The crane assembled and posable. Stand `group` at `BOAT_ARM_AT` in the tug's frame (as a child of whatever carries
 * the tug's transform, or placed and turned with it). `material` is what it is drawn with: pass the tug's
 * (`scene.shader(vertex(1, 1), FRAGMENT)`).
 *
 * `pose(slew, lift, knuckle, drop)`: `slew` turns it about the column (0 points the boom at the bow, +x; positive
 * turns toward port, -z, as `rotation.y` does); `lift` raises the boom from level (radians); `knuckle` bends the jib
 * against the boom (0 straight, negative folds it down); `drop` is wire paid out below the tip, beyond the short fall.
 * `hookAt(out)` gives the hook's lifting point in `group`'s frame.
 */
export const createBoatArm = (material: THREE.Material) => {
	const parts = boatArmParts();
	const mesh = (geometry: THREE.BufferGeometry) => {
		const made = new THREE.Mesh(geometry, material);
		made.frustumCulled = false;
		return made;
	};
	const group = new THREE.Group();
	const turret = new THREE.Group();
	group.add(turret);
	const [base, boom, jib, line, hook] = [mesh(parts.base), mesh(parts.boom), mesh(parts.jib), mesh(parts.line), mesh(parts.hook)];
	const rams = [0, 1].map(() => ({ barrel: mesh(parts.barrel), rod: mesh(parts.rod) }));
	turret.add(base, boom, jib, line, hook, ...rams.flatMap((ram) => [ram.barrel, ram.rod]));
	let last = { slew: 0, lift: 0, knuckle: 0, drop: 0, extend: 1 };
	// The jib telescopes: a second, slimmer section slides out of it.
	const inner = mesh(parts.jib);
	inner.scale.set(1, 0.7, 0.7);
	turret.add(inner);
	const pose = (slew: number, lift: number, knuckle: number, drop = 0, extend = 1) => {
		last = { slew, lift, knuckle, drop, extend };
		const at = armLayout(lift, knuckle, drop, extend);
		// The slimmer section starts a fifth of the way along the outer one and runs out to the tip, so the jib is always
		// one piece however far it is run out.
		const out = Math.max(0, extend - 1);
		inner.visible = out > 0.01;
		const from = BOAT_ARM.jib * 0.2;
		inner.position.set(at.knee.x + Math.cos(lift + knuckle) * from, at.knee.y + Math.sin(lift + knuckle) * from, 0);
		inner.scale.set(extend - 0.2, 0.7, 0.7);
		inner.rotation.z = lift + knuckle;
		turret.rotation.y = slew;
		boom.position.set(0, BOAT_ARM.pivot, 0);
		boom.rotation.z = lift;
		jib.position.set(at.knee.x, at.knee.y, 0);
		jib.rotation.z = lift + knuckle;
		line.position.set(at.tip.x, at.tip.y - 0.008, 0);
		line.scale.y = at.fall;
		hook.position.set(at.tip.x, at.tip.y - 0.008 - at.fall, 0);
		rams.forEach((ram, n) => {
			const [from, to] = at.rams[n] as (typeof at.rams)[number];
			const [long, angle] = [Math.hypot(to.x - from.x, to.y - from.y), Math.atan2(to.y - from.y, to.x - from.x)];
			ram.barrel.position.set(from.x, from.y, 0);
			ram.barrel.rotation.z = angle;
			ram.barrel.scale.x = long * 0.56;
			ram.rod.position.set(from.x, from.y, 0);
			ram.rod.rotation.z = angle;
			ram.rod.scale.x = long;
		});
	};
	pose(STOWED.slew, STOWED.lift, STOWED.knuckle, 0);
	return {
		group,
		pose,
		/** The hook's lifting point, in the group's frame. */
		hookAt(out = new THREE.Vector3()) {
			const at = armLayout(last.lift, last.knuckle, last.drop, last.extend);
			return out.set(at.tip.x, at.tip.y - 0.008 - at.fall - 0.026, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), last.slew);
		},
	};
};

/** The crane as one piece in a fixed pose, for where it only has to be seen. Stowed by default: slewed aft, boom up, jib folded. */
const boatArm = (slew: number = STOWED.slew, lift: number = STOWED.lift, knuckle: number = STOWED.knuckle, drop = 0): Part[] => {
	const parts = boatArmParts();
	const at = armLayout(lift, knuckle, drop);
	const turn = (g: THREE.BufferGeometry) => g.rotateY(slew);
	const ram = ([from, to]: readonly [{ x: number; y: number }, { x: number; y: number }]) => {
		const [long, angle] = [Math.hypot(to.x - from.x, to.y - from.y), Math.atan2(to.y - from.y, to.x - from.x)];
		return [parts.barrel.clone().scale(long * 0.56, 1, 1), parts.rod.clone().scale(long, 1, 1)].map((g) => g.rotateZ(angle).translate(from.x, from.y, 0));
	};
	return [
		parts.base.clone(),
		parts.boom.clone().rotateZ(lift).translate(0, BOAT_ARM.pivot, 0),
		parts.jib.clone().rotateZ(lift + knuckle).translate(at.knee.x, at.knee.y, 0),
		parts.line.clone().scale(1, at.fall, 1).translate(at.tip.x, at.tip.y - 0.008, 0),
		parts.hook.clone().translate(at.tip.x, at.tip.y - 0.008 - at.fall, 0),
		...at.rams.flatMap(ram),
	].map(turn);
};

/** The gallows over the stern: two raked legs on the bulwark, a crossbar with a block at each end, stays forward to the rail. */
const gallows = (): Part[] => {
	const [W, H, RAKE] = [0.178, 0.235, -0.045];
	return [
		...[-1, 1].flatMap((side) => [
			p(box(0.026, 0.006, 0.026, 0, 0.003, side * W), DARK),
			p(tube([0, 0.004, side * W], [RAKE, H, side * W], 0.0072, 0.006, 6), YELLOW),
			p(tube([0.115, 0.002, side * (W + 0.03)], [RAKE * 0.62, H * 0.62, side * W], 0.0042, 0.0042, 5), YELLOW),
			p(box(0.018, 0.005, 0.018, 0.115, 0.0025, side * (W + 0.03)), DARK),
			// A hanging block for the warp.
			p(box(0.008, 0.016, 0.01, RAKE - 0.002, H - 0.016, side * (W - 0.03)), DARK),
			p(wheel(0.0065, 0.005, RAKE - 0.002, H - 0.02, side * (W - 0.03), 6), STEEL),
			p(tube([RAKE * 0.1, H * 0.1, side * W], [RAKE * 0.2, H * 0.2, side * W], 0.0078, 0.0078, 6), DARK),
		]),
		p(tube([RAKE, H, -W - 0.012], [RAKE, H, W + 0.012], 0.0068, 0.0068, 6), YELLOW),
		...[-1, 1].map((side) => p(blob(0.008, RAKE, H, side * (W + 0.014), [1, 1, 0.6], 6, 4), DARK)),
		p(blob(0.007, RAKE, H + 0.012, 0, [1, 1, 1], 6, 4), LAMP),
		p(post(0.003, 0.008, RAKE, H + 0.006, 0, 5), DARK),
	];
};
/** Net paint: the knots picked out in bands along the bag. */
const meshed = (pitch: number, axis: 0 | 2 = 0) => (x: number, _y: number, z: number): Rgb => (Math.floor(((axis ? z : x) + 9) / pitch) % 2 ? NET : shade(NET, 0.7));

/**
 * The trawl on its gallows, stowed: the net gathered along the crossbar with its float line on top, the cod end hanging
 * aft, an otter board lashed to each leg. Origin `BOAT_NET_AT`; it stands 0.25 above the bulwark and clears the stern
 * ladder and anyone climbing it by 0.15.
 */
const boatNet = (): Part[] => [
	...gallows(),
	tinted(
		turned(
			[
				[-0.15, 0.006],
				[-0.13, 0.024],
				[-0.06, 0.031],
				[0.02, 0.033],
				[0.09, 0.029],
				[0.14, 0.022],
				[0.152, 0.006],
			],
			1.05,
			0.9,
			7,
		)
			.rotateY(Math.PI / 2)
			.translate(-0.05, 0.196, 0),
		meshed(0.016, 2),
	),
	// Lashings to the bar, floats along the top, the cod end hanging down aft with its knot.
	...[-0.11, -0.04, 0.04, 0.11].map((z) => p(new THREE.TorusGeometry(0.03, 0.0026, 4, 8).rotateY(Math.PI / 2).scale(1, 1.25, 1).translate(-0.048, 0.207, z), ROPE)),
	...[-0.125, -0.075, -0.02, 0.02, 0.075, 0.125].map((z, n) => p(blob(0.0095, -0.064 - (n % 2) * 0.008, 0.226, z, [1, 0.85, 1], 6, 4), ORANGE)),
	tinted(
		spun(
			[
				[0.004, 0.2],
				[0.017, 0.18],
				[0.022, 0.14],
				[0.02, 0.1],
				[0.009, 0.076],
				[0.013, 0.062],
			],
			6,
		).translate(-0.085, -0.006, 0.05),
		(_x, y) => (Math.floor(y / 0.014) % 2 ? NET : shade(NET, 0.7)),
	),
	p(post(0.0105, 0.004, -0.085, 0.07, 0.05, 6), ROPE),
	...[-1, 1].map((side) => p(box(0.005, 0.07, 0.05, -0.018, 0.085, side * 0.163).rotateZ(0.19), PLANK)),
	...[-1, 1].map((side) => p(box(0.006, 0.008, 0.052, -0.016, 0.062, side * 0.163).rotateZ(0.19), STEEL)),
];

/**
 * The trawl shot: the same gallows, the warps running from its blocks down to the water astern, the float line on
 * the surface and the bag streaming away under it to the cod end. Origin `BOAT_NET_AT` (the water is 0.15 below it);
 * the net reaches 1.25 astern and 0.5 under the surface.
 */
const boatNetOut = (): Part[] => {
	const SEA = -BOAT_NET_AT.y;
	const mouth = -0.52;
	const bag = turned(
		[
			[0, 0.19],
			[-0.2, 0.17],
			[-0.42, 0.11],
			[-0.58, 0.06],
			[-0.66, 0.075],
			[-0.72, 0.02],
		],
		0.72,
		1,
		8,
	);
	// The bag sinks as it trails.
	const at = bag.getAttribute("position");
	for (let i = 0; i < at.count; i++) at.setY(i, at.getY(i) + at.getX(i) * 0.36);
	bag.computeVertexNormals();
	return [
		...gallows(),
		...[-1, 1].flatMap((side) => [
			p(beam([-0.047, 0.212, side * 0.148], [mouth + 0.08, SEA + 0.004, side * 0.2], 0.003), DARK),
			// An otter board at the end of each warp, holding the mouth open.
			p(box(0.075, 0.095, 0.007, mouth + 0.05, SEA - 0.05, side * 0.205).rotateY(side * -0.35), PLANK),
			p(box(0.077, 0.01, 0.009, mouth + 0.05, SEA - 0.095, side * 0.205).rotateY(side * -0.35), STEEL),
			p(beam([mouth + 0.02, SEA - 0.03, side * 0.2], [mouth - 0.01, SEA - 0.004, side * 0.185], 0.003), ROPE),
		]),
		tinted(bag.translate(mouth, SEA - 0.135, 0), meshed(0.035)),
		// The float line, bowed back between the boards, and the knot at the cod end.
		...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((n) => p(blob(0.013, mouth - 0.012 - 0.05 * (1 - (n / 4) ** 2), SEA + 0.004, n * 0.046, [1, 0.8, 1], 6, 4), n % 2 ? ORANGE : WHITE)),
		p(blob(0.03, mouth - 0.73, SEA - 0.135 - 0.72 * 0.36, 0, [1.2, 0.8, 0.8], 6, 4), ROPE),
		p(blob(0.016, mouth - 0.76, SEA + 0.006, 0, [1, 0.9, 1], 6, 4), ORANGE),
		p(beam([mouth - 0.73, SEA - 0.37, 0], [mouth - 0.76, SEA, 0], 0.003), ROPE),
	];
};

/** A work light on a yoke, looking along +x: stood on the wheelhouse roof. The lens is at (0.019, 0.047, 0). 0.07 tall. */
const boatLamp = (): Part[] => [
	p(box(0.03, 0.005, 0.03, 0, 0.0025, 0), DARK),
	p(post(0.005, 0.02, 0, 0.014, 0, 6), DARK),
	p(box(0.006, 0.004, 0.056, 0, 0.025, 0), DARK),
	...[-1, 1].map((side) => p(box(0.006, 0.026, 0.004, 0, 0.038, side * 0.027), DARK)),
	p(wheel(0.022, 0.03, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(0, 0.047, 0), WHITE),
	p(wheel(0.024, 0.006, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(0.015, 0.047, 0), DARK),
	p(wheel(0.02, 0.004, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(0.0185, 0.047, 0), LAMP),
	p(box(0.022, 0.003, 0.05, 0.022, 0.0715, 0), DARK),
	p(blob(0.014, -0.016, 0.047, 0, [0.7, 1, 1], 6, 4), WHITE),
	p(beam([-0.02, 0.058, 0], [-0.034, 0.066, 0], 0.003), DARK),
];

// ---------------------------------------------------------------------------------------------------------------
// What joins two decks. Both are drawn about the middle of the seam between two flat edges, at deck height (y = 0 is
// the top of the decks), +x running across the seam from one deck to the other. The decks' edges are 0.039 either side.
// ---------------------------------------------------------------------------------------------------------------

/** How far apart two neighbouring decks' edges stand, which these span. */
export const SEAM = 0.078;

/**
 * A gangway: a chequer plate 0.2 long (x) by 0.15 wide (z) hinged to one deck and resting on the other, its top 0.007
 * above them, with a kick plate and a low rail (0.046) down each side. Walk it along x.
 */
const gangway = (): Part[] => {
	const [L, W, TOP] = [0.2, 0.15, 0.007];
	return [
		p(box(L - 0.016, 0.006, W, 0, TOP - 0.003, 0), STEEL),
		// A ramp down to each deck, painted to be seen.
		...[-1, 1].map((side) => p(faces([[side * (L / 2 - 0.008), TOP, -W / 2], [side * (L / 2 - 0.008), TOP, W / 2], [side * (L / 2 + 0.008), 0.001, W / 2], [side * (L / 2 + 0.008), 0.001, -W / 2], [side * (L / 2 - 0.008), 0.001, -W / 2], [side * (L / 2 - 0.008), 0.001, W / 2]], [[0, 1, 2, 3], [0, 3, 4], [1, 5, 2]], [0, -0.01, 0]), YELLOW)),
		// Treads across it.
		...[-0.066, -0.033, 0, 0.033, 0.066].map((x) => p(box(0.007, 0.0022, W - 0.02, x, TOP + 0.001, 0), shade(STEEL, 0.72))),
		// The hinge on the first deck: three knuckles on a pin.
		...[-0.05, 0, 0.05].map((z, n) => p(wheel(0.0052, 0.03, -L / 2 + 0.004, TOP + 0.001, z, 6), n === 1 ? DARK : STEEL)),
		...[-1, 1].flatMap((side) => [
			p(box(L - 0.02, 0.014, 0.004, 0, TOP + 0.006, side * (W / 2 - 0.002)), shade(STEEL, 0.8)),
			...[-0.085, 0, 0.085].map((x) => p(box(0.006, 0.042, 0.006, x, TOP + 0.021, side * (W / 2 - 0.003)), WHITE)),
			p(tube([-0.09, TOP + 0.041, side * (W / 2 - 0.003)], [0.09, TOP + 0.041, side * (W / 2 - 0.003)], 0.0038, 0.0038, 5), WHITE),
			...[-0.0425, 0.0425].map((x) => p(beam([x - 0.04, TOP + 0.026, side * (W / 2 - 0.003)], [x + 0.04, TOP + 0.026, side * (W / 2 - 0.003)], 0.0024), DARK)),
		]),
	];
};

/**
 * A coupling: what holds two hulls together below the gangway. A bracket bolted to each hull, a yellow link pinned
 * between them, a ribbed rubber roller taking the squeeze beneath it, and a safety chain. It hangs from y = -0.06
 * down to -0.31 (the water is at -0.36), 0.15 along the seam (z).
 */
const couplingSide = (side: number): Part[] => {
	const face = SEAM / 2;
	return [
		// The bracket: a plate on the hull with its bolts, and a lug standing off it.
		p(box(0.007, 0.15, 0.13, side * (face - 0.0035), -0.15, 0), DARK),
		...[-0.05, 0.05].map((z) => p(box(0.004, 0.012, 0.012, side * (face - 0.0085), -0.09, z), PLATE)),
		...[-1, 1].map((sz) => p(box(0.02, 0.03, 0.006, side * (face - 0.015), -0.105, sz * 0.014), DARK)),
		p(post(0.0055, 0.04, side * (face - 0.019), -0.105, 0, 5), PLATE),
		// The roller's hangers.
		...[-1, 1].map((sz) => p(beam([side * (face - 0.007), -0.17, sz * 0.058], [side * 0.004, -0.235, sz * 0.058], 0.004), STEEL)),
	];
};
const couplingMiddle = (): Part[] => {
	const face = SEAM / 2;
	return [
		// The link, pinned at both ends.
		p(box(0.05, 0.014, 0.02, 0, -0.105, 0), YELLOW),
		...[-1, 1].map((side) => p(box(0.008, 0.016, 0.022, side * 0.012, -0.105, 0), DARK)),
		// The roller: rubber on an axle along the seam, ribbed.
		p(wheel(0.036, 0.1, 0, -0.245, 0, 8), RUBBER),
		...[-0.03, 0.03].map((z) => p(wheel(0.0378, 0.008, 0, -0.245, z, 8), [0.2, 0.2, 0.21])),
		p(wheel(0.009, 0.126, 0, -0.245, 0, 5), PLATE),
		...[-1, 1].map((sz) => p(wheel(0.02, 0.004, 0, -0.245, sz * 0.052, 6), YELLOW)),
		// A safety chain each side of the link, slack between the brackets.
		...[-0.045, 0.045].flatMap((z) =>
			bent(
				[
					[-face + 0.006, -0.075, z],
					[0, -0.094, z],
					[face - 0.006, -0.075, z],
				],
				0.0045,
				PLATE,
			),
		),
	];
};
const coupling = (): Part[] => [...couplingSide(-1), ...couplingSide(1), ...couplingMiddle()];
/**
 * The coupling as one deck's dressing lays it: that deck's own bracket (on the -x side of the seam) and the link,
 * roller and chains between. The deck across the seam lays the same, turned about, and the two make the whole.
 */
export const couplingHalf = (): Part[] => [...couplingSide(-1), ...couplingMiddle()];

// ---------------------------------------------------------------------------------------------------------------
// The wreck
// ---------------------------------------------------------------------------------------------------------------

const HULL_LOW: Rgb = [0.52, 0.2, 0.14];
const HULL_HIGH: Rgb = [0.13, 0.25, 0.34];
const WEED: Rgb = [0.2, 0.36, 0.24];
/** The seabed's own sand and silt (`seabed.ts`), so what has drifted over the wreck is the ground it lies on. */
const SILT: Rgb = [0.5, 0.56, 0.5];
const MUD: Rgb = [0.3, 0.4, 0.42];
const KELP: Rgb = [0.16, 0.44, 0.24];
const CORAL: Rgb = [0.9, 0.45, 0.4];
/** A sunk hull's paint: red below its old waterline and dark above, rust bleeding down from the rail, weed and silt on whatever faces up. */
const sunk = (waterline: number, top: number) => (x: number, y: number, z: number): Rgb => {
	const base = y < waterline - 0.025 ? HULL_LOW : y < waterline ? [0.8, 0.8, 0.74] : HULL_HIGH;
	const streak = Math.sin(x * 23) * Math.sin(x * 7.3 + z * 5) > 0.3 && y > waterline - 0.08 ? 0.6 : 0;
	const grown = smooth(top - 0.12, top, y) * 0.45;
	return mix(mix(base as Rgb, RUST, streak), WEED, grown);
};

/**
 * One half of the barge, from its broken end at x = 0 to its own end at x = `long` (the bow if `bow`, else the
 * stern with the deckhouse): an open hull with side decks round a hold, coamings, frames showing where it tore.
 */
const bargeHalf = (long: number, bow: boolean): Part[] => {
	const [B, D, T] = [1.2, 0.46, 0.03];
	const paint = sunk(0.3, D);
	const side = (z: number) => tinted(box(long, D, T, long / 2, D / 2, z), paint);
	const parts: Part[] = [
		side(-B / 2 + T / 2),
		side(B / 2 - T / 2),
		tinted(box(long, T, B, long / 2, T / 2, 0), () => HULL_LOW),
		// Side decks, and the deck at the end.
		...[-1, 1].map((s) => tinted(box(long, 0.02, 0.2, long / 2, D, s * (B / 2 - 0.1)), (x) => (Math.sin(x * 9 + s) > 0.5 ? mix(HULL_HIGH, WEED, 0.6) : mix(HULL_HIGH, SILT, 0.35)))),
		tinted(box(0.5, 0.02, B - 0.4, long - 0.25, D, 0), () => mix(HULL_HIGH, SILT, 0.35)),
		// The hold's coaming, and its dark floor.
		...[-1, 1].map((s) => p(box(long - 0.5, 0.07, 0.025, (long - 0.5) / 2, D + 0.035, s * (B / 2 - 0.2)), RUST)),
		p(box(0.025, 0.07, B - 0.4, long - 0.5, D + 0.035, 0), RUST),
		p(box(long - 0.5, 0.01, B - 0.42, (long - 0.5) / 2, T + 0.006, 0), [0.07, 0.09, 0.11]),
		// Frames along the sides inside, standing clear at the tear.
		...Array.from({ length: Math.floor(long / 0.3) + 1 }, (_, n) => n * 0.3).flatMap((x) => [-1, 1].map((s) => p(box(0.03, D - 0.04, 0.05, x + 0.02, D / 2, s * (B / 2 - T - 0.025)), mix(RUST, HULL_LOW, 0.5)))),
		// Bitts on the side decks, and what is left of the rail.
		...[0.3, long - 0.7].flatMap((x) => [-1, 1].flatMap((s) => [p(post(0.028, 0.08, x, D + 0.05, s * (B / 2 - 0.08), 6), DARK), p(post(0.028, 0.08, x + 0.09, D + 0.05, s * (B / 2 - 0.08), 6), DARK)])),
		...[0.6, 1.0, 1.4].filter((x) => x < long - 0.2).map((x, n) => p(beam([x, D, B / 2 - 0.02], [x + (n === 1 ? 0.12 : 0.02), D + 0.14, B / 2 + (n === 1 ? 0.1 : 0)], 0.016), STEEL)),
		p(beam([0.6, D + 0.13, B / 2 - 0.02], [1.0 + 0.1, D + 0.12, B / 2 + 0.08], 0.014), STEEL),
		// The tear: plates bent out of true, and a rib or two with nothing left to hold.
		tinted(box(0.24, D * 0.7, T, -0.1, D * 0.38, -B / 2 + T / 2).rotateY(0.25).translate(0, 0, -0.03), paint),
		tinted(box(0.3, D * 0.45, T, -0.12, D * 0.25, B / 2 - T / 2).rotateY(-0.2), paint),
		tinted(box(0.3, 0.02, 0.2, -0.12, D - 0.05, -(B / 2 - 0.1)).rotateZ(0.35), () => mix(HULL_HIGH, RUST, 0.6)),
		...[-0.3, 0.05, 0.36].map((z, n) => p(beam([0.02, T, z], [-0.14 - n * 0.06, T + 0.02 + n * 0.02, z + 0.03], 0.04, 0.03), mix(RUST, HULL_LOW, 0.4))),
	];
	if (bow) {
		// A raked bow plate, a windlass, and the anchor's chain run out over the stem.
		parts.push(
			tinted(box(T, D * 1.12, B, long + 0.1, D * 0.52, 0).rotateZ(-0.0).translate(0, 0, 0), paint),
			tinted(faces([[long, 0, -B / 2], [long, 0, B / 2], [long + 0.115, D * 0.3, B / 2], [long + 0.115, D * 0.3, -B / 2]], [[0, 1, 2, 3]], [long, D, 0]), () => HULL_LOW),
			...[-1, 1].map((s) => tinted(faces([[long, 0, s * B / 2], [long + 0.115, D * 0.3, s * B / 2], [long + 0.115, D, s * B / 2], [long, D, s * B / 2]], [[0, 1, 2, 3]], [long, D / 2, 0]), paint)),
			tinted(box(0.13, 0.02, B, long + 0.05, D, 0), () => mix(HULL_HIGH, SILT, 0.35)),
			p(wheel(0.07, 0.3, long - 0.22, D + 0.09, 0, 7), mix(STEEL, RUST, 0.6)),
			...[-0.17, 0.17].map((z) => p(box(0.12, 0.14, 0.03, long - 0.22, D + 0.07, z), DARK)),
			...bent(
				[
					[long - 0.22, D + 0.15, 0.05],
					[long + 0.1, D + 0.03, 0.08],
					[long + 0.2, D * 0.3, 0.12],
					[long + 0.42, -0.02, 0.3],
				],
				0.022,
				mix(DARK, RUST, 0.5),
			),
		);
	} else {
		// A transom, and the deckhouse fallen in on itself: walls out of square, the roof slid off, the funnel down.
		const HOUSE: Rgb = [0.62, 0.63, 0.56];
		parts.push(
			tinted(box(T, D, B, long - T / 2, D / 2, 0), paint),
			tinted(box(0.42, 0.26, 0.5, long - 0.3, D + 0.13, -0.05).rotateX(0.07), (x, y) => (y > D + 0.12 && y < D + 0.2 && Math.sin(x * 40) > -0.2 ? [0.06, 0.09, 0.12] : mix(HOUSE, WEED, smooth(D + 0.16, D + 0.28, y) * 0.6))),
			p(box(0.5, 0.025, 0.58, long - 0.22, D + 0.25, 0.12).rotateX(0.32), mix(HULL_LOW, SILT, 0.3)),
			p(tube([long - 0.62, D + 0.05, 0.28], [long - 0.95, D + 0.07, 0.42], 0.07, 0.065, 7), mix(YELLOW, RUST, 0.55)),
			p(tube([long - 0.9, D + 0.068, 0.4], [long - 0.95, D + 0.07, 0.42], 0.073, 0.073, 7), DARK),
			p(tube([long - 0.1, D * 0.4, 0], [long + 0.16, D * 0.15, 0], 0.014, 0.014, 5), STEEL),
			p(box(0.02, 0.22, 0.16, long + 0.17, D * 0.2, 0).rotateY(0.3), mix(HULL_LOW, RUST, 0.5)),
		);
	}
	return parts;
};

/** A shipping container, dented and faded, drawn about the middle of its base. */
const container = (tint: Rgb): Part[] => [
	tinted(box(0.56, 0.24, 0.23, 0, 0.12, 0), (x, y) => mix(Math.floor((x + 2) / 0.035) % 2 ? tint : shade(tint, 0.86), SILT, smooth(0.14, 0.24, y) * 0.45)),
	...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.022, 0.246, 0.022, sx * 0.272, 0.123, sz * 0.107), shade(tint, 0.6)))),
	p(box(0.004, 0.2, 0.19, 0.281, 0.12, 0), shade(tint, 0.7)),
	...[-0.05, 0.05].map((z) => p(box(0.006, 0.19, 0.008, 0.284, 0.12, z), STEEL)),
];

/**
 * The sunk supply barge: 4.7 long, lying along x with its back broken, the bow half heeled one way and the stern half
 * with its fallen deckhouse the other, both settled into the seabed; hatch boards, containers and crates spilled
 * round it. The origin is on the seabed under the break. It stands 0.74 at the deckhouse (its marker buoy rides 3.4 up on a
 * chain) and reaches 2.9 from the origin along x and 1.4 along z, on a mound of sand 3.3 across.
 */
const wreck = (): Part[] => {
	// What is left in and under the wreck and will not come up: the game lays the cargo that can be lifted round it.
	const crates: [number, number, number, number, number][] = [
		[0.55, 0.12, 0.4, 0.3, 1.6],
		[0.95, -0.1, 1.1, -0.1, 1.5],
		[-0.75, 0.1, 2.0, 0.4, 1.7],
	];
	const drum = (x: number, z: number, turn: number, tint: Rgb, y = 0.045) => [p(tube([-0.075, 0, 0], [0.075, 0, 0], 0.05, 0.05, 7).rotateY(turn).translate(x, y, z), tint), p(tube([-0.02, 0, 0], [0.02, 0, 0], 0.052, 0.052, 7).rotateY(turn).translate(x, y, z), shade(tint, 0.6))];
	const frond = (x: number, z: number, h: number, lean: number) => p(new THREE.ConeGeometry(0.07, h, 3).scale(1, 1, 0.25).translate(0, h / 2, 0).rotateZ(lean).rotateY(x * 7 + z).translate(x, 0, z), h > 0.7 ? KELP : shade(KELP, 1.25));
	return [
		// The ground it has made for itself: a low mound of the seabed's own sand, so it sits in the bottom whatever the slope.
		tinted(blob(3.3, 0, -0.34, 0, [1, 0.12, 0.62], 10, 4), (x, _y, z) => (Math.sin(x * 3.1 + z * 1.7) * Math.sin(z * 4.3 - x) > 0.1 ? SILT : MUD)),
		// The bow half: up by the head and heeled to port.
		...set(bargeHalf(2.3, true), 0.12, -0.13, 0.05, -0.1, 0.24, 0.1),
		// The stern half: slewed off line, down by the stern, heeled the other way.
		...set(bargeHalf(2.2, false), -0.1, -0.16, -0.08, Math.PI - 0.22, -0.2, 0.07),
		// Sand drifted against the weather side and into the break.
		...[
			[1.3, -0.74, 0.9, 0.24],
			[-1.2, 0.76, 1.0, 0.22],
			[0, 0, 0.6, 0.16],
			[2.4, 0.3, 0.55, 0.2],
			[-2.2, -0.3, 0.55, 0.18],
		].map(([x, z, r, h], n) => p(blob(r as number, x as number, -0.03, z as number, [1, (h as number) / (r as number), 0.5], 8, 4), n % 2 ? MUD : SILT)),
		// Hatch boards and a torn length of deck lying where they fell.
		...[
			[0.9, 0.98, 0.3, 0.1],
			[-0.9, -0.95, -0.5, -0.08],
			[0.2, -0.92, 1.0, 0.16],
		].map(([x, z, turn, tip]) => p(box(0.5, 0.02, 0.3, 0, 0.03, 0).rotateZ(tip as number).rotateY(turn as number).translate(x as number, 0.02, z as number), mix(PLANK, SILT, 0.35))),
		// Two containers off the deck, one on its side and half sunk in.
		...set(container([0.86, 0.42, 0.14]), 1.15, -0.06, -1.05, 0.5, 0.0, 0.16),
		...set(container([0.12, 0.5, 0.48]), -0.95, 0.1, 1.08, -0.3, Math.PI / 2, 0.0),
		// Crates still in the hold, and oil drums rolled out of it.
		...crates.flatMap(([x, z, turn, tip, scale]) => set(crate(), x, 0.0, z, turn, tip, 0, scale)),
		...drum(0.5, 0.95, 0.4, [0.75, 0.2, 0.15]),
		...drum(0.68, 1.12, 1.3, [0.2, 0.36, 0.6]),
		...drum(-0.4, -1.02, 0.2, YELLOW),
		...drum(1.75, 0.92, 2.0, [0.75, 0.2, 0.15]),
		// The cargo derrick, down across the forward hold with its tackle still on it.
		p(tube([0.5, 0.5, -0.5], [2.0, 0.42, 0.55], 0.035, 0.025, 6), mix(YELLOW, RUST, 0.45)),
		p(tube([0.42, 0.2, -0.56], [0.5, 0.62, -0.5], 0.045, 0.04, 6), mix(YELLOW, RUST, 0.45)),
		p(beam([2.0, 0.42, 0.55], [1.9, 0.08, 0.75], 0.012), DARK),
		p(blob(0.05, 1.9, 0.07, 0.75, [1, 1.3, 1], 6, 4), RUST),
		// A davit by the deckhouse.
		...bent(
			[
				[-1.3, 0.0, -0.75],
				[-1.25, 0.5, -0.82],
				[-1.05, 0.62, -0.9],
			],
			0.03,
			mix(STEEL, RUST, 0.5),
		),
		// Years down: kelp up through the holds and along the lee side, coral on the rails.
		...[
			[0.9, 0.2, 1.1, 0.12],
			[1.2, -0.15, 0.8, -0.1],
			[-1.1, -0.1, 1.3, 0.08],
			[-0.6, 0.3, 0.7, -0.14],
			[1.9, -0.85, 0.9, 0.1],
			[-1.9, 0.8, 1.0, -0.08],
			[0.1, 0.9, 0.6, 0.15],
			[-0.2, -0.7, 0.75, -0.1],
		].map(([x, z, h, lean]) => frond(x as number, z as number, h as number, lean as number)),
		...[
			[1.5, 0.62, 0.5, 0.07],
			[0.7, -0.5, 0.56, 0.06],
			[-1.4, -0.55, 0.42, 0.07],
			[-0.5, 0.62, 0.46, 0.055],
			[2.35, 0.1, 0.62, 0.06],
		].flatMap(([x, z, y, r], n) => [p(blob(r as number, x as number, y as number, z as number, [1, 0.8, 1], 6, 4), n % 2 ? CORAL : [0.95, 0.7, 0.3]), p(cone((r as number) * 0.5, (r as number) * 1.6, (x as number) + 0.03, (y as number) + (r as number), (z as number) + 0.02, 5), n % 2 ? [0.95, 0.7, 0.3] : CORAL)]),
		// The salvors' marker: a buoy riding 3 above the break on its chain, its lamp still lit, to find the wreck by from above.
		p(box(0.012, 3, 0.012, 0.05, 1.5, 0.1), DARK),
		p(box(0.14, 0.1, 0.14, 0.05, 0.05, 0.1), mix(STEEL, RUST, 0.5)),
		p(blob(0.16, 0.05, 3.08, 0.1, [1, 0.9, 1], 8, 5), ORANGE),
		p(post(0.165, 0.05, 0.05, 3.08, 0.1, 8), WHITE),
		p(post(0.02, 0.14, 0.05, 3.27, 0.1, 5), DARK),
		p(blob(0.045, 0.05, 3.36, 0.1, [1, 1, 1], 6, 4), LAMP),
	];
};

// ---------------------------------------------------------------------------------------------------------------

const FITS: Record<FitId, () => Part[]> = { bunk, workbench, fuelPoint, fuelStill, jerrycan, campfire, torchPost, boatArm: () => boatArm(), boatNet, boatNetOut, boatLamp, gangway, coupling, wreck, crate };
const made = new Map<string, THREE.BufferGeometry>();
const merge = (key: string, make: () => Part[]) => {
	let geometry = made.get(key);
	if (!geometry) {
		geometry = mergeGeometries(make().map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => (g.getAttribute("aTint") ? g : p(g, WHITE))));
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();
		made.set(key, geometry);
	}
	return geometry;
};

/**
 * A thing's geometry as a world object: painted, merged into one, and made once for everyone who asks. Tools and worn
 * gear lie on the ground about their origin; fittings are drawn about the origin their note gives.
 */
export function gear(id: ToolId | GearId | FitId): THREE.BufferGeometry {
	return merge(`world-${id}`, () => (id in TOOL_DISPLAY ? TOOL_DISPLAY[id as ToolId]() : id in WORN_DISPLAY ? WORN_DISPLAY[id as GearId]() : FITS[id as FitId]()));
}
/** A tool in the grip frame, for a hand: see `HELD`. The torch comes without its flame. */
export function held(id: ToolId): THREE.BufferGeometry {
	return merge(`held-${id}`, TOOLS[id]);
}
/**
 * The telescope's three draws in the grip frame, each its own geometry, shut: the eyepiece's, the middle one and the
 * barrel. A hand that draws it out slides the second and third along +y by `SCOPE.slides`.
 */
export function scopeDraws(): THREE.BufferGeometry[] {
	return [merge("scope-eye", eyeDraw), merge("scope-middle", middleDraw), merge("scope-barrel", barrel)];
}
/** A flame about its base, 0.021 tall: stand it at `HELD.torch.flame` or a `FLAME_AT`, and scale it to flicker. */
export function flame(): THREE.BufferGeometry {
	return merge("flame", flameParts);
}

/**
 * How far each thing reaches from its origin across the ground, and how high it stands above y = 0 (for the tug's
 * net shot and the coupling, which hang below their origins, `height` is what stands above it).
 */
export const GEAR_SIZE: Record<string, { radius: number; height: number }> = {
	knife: { radius: 0.03, height: 0.007 },
	spear: { radius: 0.085, height: 0.007 },
	torch: { radius: 0.045, height: 0.023 },
	net: { radius: 0.043, height: 0.023 },
	lamp: { radius: 0.01, height: 0.036 },
	hammer: { radius: 0.03, height: 0.009 },
	telescope: { radius: 0.028, height: 0.008 },
	mask: { radius: 0.025, height: 0.02 },
	fins: { radius: 0.035, height: 0.013 },
	tank: { radius: 0.042, height: 0.042 },
	wetsuit: { radius: 0.075, height: 0.007 },
	vest: { radius: 0.038, height: 0.038 },
	helmet: { radius: 0.021, height: 0.031 },
	greaves: { radius: 0.025, height: 0.03 },
	boots: { radius: 0.03, height: 0.023 },
	bunk: { radius: 0.18, height: 0.167 },
	workbench: { radius: 0.12, height: 0.152 },
	fuelPoint: { radius: 0.115, height: 0.135 },
	fuelStill: { radius: 0.115, height: 0.145 },
	jerrycan: { radius: 0.016, height: 0.04 },
	campfire: { radius: 0.05, height: 0.07 },
	torchPost: { radius: 0.021, height: 0.17 },
	boatArm: { radius: 0.115, height: 0.305 },
	boatNet: { radius: 0.245, height: 0.255 },
	boatNetOut: { radius: 1.3, height: 0.255 },
	boatLamp: { radius: 0.041, height: 0.073 },
	gangway: { radius: 0.131, height: 0.052 },
	coupling: { radius: 0.076, height: 0 },
	wreck: { radius: 3.3, height: 3.4 },
	crate: { radius: 0.05, height: 0.072 },
};
