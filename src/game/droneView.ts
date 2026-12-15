/**
 * What the builder drones (drones.ts) look like: the drone itself, the squid that takes one now and then, the sparks
 * and bubbles of a part going together, a squid's ink, and the glow that shows on the water over a drone at work.
 *
 * The drone is a small work ROV as they are built: an open frame of tube on skids, a block of yellow syntactic foam
 * on top to float it, ducted thrusters (two astern, one each side lifting), an electronics bottle slung in the frame,
 * a camera dome between two floodlights, and a manipulator at the bow that folds back under the frame when it swims.
 * The squid is a Humboldt (Dosidicus gigas): two metres and more, deep red, with broad rhomboid fins.
 *
 * Both are drawn as the fish are (pelagic.ts): every copy in one mesh, kept under the swell where it is.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import type { Drone, Fleet } from "./drones";
import { createHerd, type Pose } from "./pelagic";
import { beam, box, DECK_CHOP, FRAGMENT, mix, post, type Rgb, vertexDraped } from "./shapes";
import { build, countershade, eyes, flat, METRE, Move, orb, type Part, part, side, type Species, tube, turned } from "./species";

const FOAM: Rgb = [1, 0.66, 0.06];
const FRAME: Rgb = [0.82, 0.84, 0.86];
const DARK: Rgb = [0.1, 0.11, 0.13];
const STEEL: Rgb = [0.5, 0.54, 0.58];
const HAZARD: Rgb = [0.95, 0.42, 0.1];
const LENS: Rgb = [0.05, 0.08, 0.12];

/** How far back the manipulator folds under the frame (radians): it is modelled reached out, and laid back by this. */
const FOLD = 2.85;
const SHOULDER = [0.34, -0.17, 0.13] as const;
/** A thruster: the middle of its duct, the axis it lies along, and which way its screw turns (the pairs turn against each other). */
interface Prop {
	x: number;
	y: number;
	z: number;
	turn: "x" | "y";
	hand: 1 | -1;
}
/** Two astern, driving it along; one each side, through the foam, lifting it. */
const PROPS: readonly Prop[] = [
	{ x: -0.43, y: -0.08, z: 0.17, turn: "x", hand: 1 },
	{ x: -0.43, y: -0.08, z: -0.17, turn: "x", hand: -1 },
	{ x: 0.02, y: 0.2, z: 0.33, turn: "y", hand: 1 },
	{ x: 0.02, y: 0.2, z: -0.33, turn: "y", hand: -1 },
];
/** A screw's three blades look the same each third of a turn: how far round one is, kept within that. */
const THIRD = (Math.PI * 2) / 3;
/**
 * How the screws turn (radians a second): idling as it holds its place, and as much again as that at full way; how
 * quickly they spin up or run down (a second). Kept under four turns a second, so that even at thirty frames a second
 * a screw is not seen to go backwards.
 */
const SCREW = { idle: 7, full: 15, spool: 2.5 } as const;
/** The floodlights' beams: as many as are drawn, how far one reaches and how wide it spreads there (units), and how far ahead of the drone's middle its lamps are. */
const BEAMS = 16;
const BEAM_LONG = 0.62;
const BEAM_WIDE = 0.15;
const BOW = 0.05;

/**
 * The drone, 1.3 m long, in its own frame: one unit bow (+x) to stern, y up. Its arm is one moving part, turned out
 * about the shoulder as it works; the part it carries hangs under the frame and is drawn only while it has one.
 */
export const rov = (): Species => {
	const tubeOf = (a: readonly [number, number, number], b: readonly [number, number, number], t = 0.026) => beam(a, b, t).toNonIndexed();
	const [X, Y, Z] = [0.4, 0.3, 0.27];
	const frame: THREE.BufferGeometry[] = [];
	for (const s of [1, -1]) {
		// Each side: a skid, a top rail, and three posts between them; the skid's ends turned up.
		frame.push(tubeOf([-X, -Y, Z * s], [X, -Y, Z * s], 0.034), tubeOf([-X, 0.1, Z * s], [X, 0.1, Z * s]));
		for (const x of [-X, 0, X]) frame.push(tubeOf([x, -Y, Z * s], [x, 0.1, Z * s]));
		frame.push(tubeOf([X, -Y, Z * s], [X + 0.06, -Y + 0.07, Z * s], 0.034), tubeOf([-X, -Y, Z * s], [-X - 0.06, -Y + 0.07, Z * s], 0.034));
		// A brace across each bay.
		frame.push(tubeOf([-X, -Y, Z * s], [0, 0.1, Z * s], 0.018), tubeOf([X, -Y, Z * s], [0, 0.1, Z * s], 0.018));
	}
	for (const x of [-X, 0, X]) frame.push(tubeOf([x, -Y, -Z], [x, -Y, Z]), tubeOf([x, 0.1, -Z], [x, 0.1, Z]));
	// The foam: a block the length of the frame with its top edges taken off, and the lifting thrusters' ducts through it.
	const foam = [box(0.9, 0.13, 0.62, 0, 0.175, 0), box(0.8, 0.07, 0.5, 0, 0.27, 0), box(0.1, 0.1, 0.5, 0.46, 0.16, 0)].map((g) => g.toNonIndexed());
	const stripe = [box(0.905, 0.035, 0.625, 0, 0.135, 0)].map((g) => g.toNonIndexed());
	// The thrusters: a shroud and its hub, and inside each a three-bladed screw, each blade pitched, that turns about
	// the duct's axis (its own moving part: they turn with the way the drone is making).
	const placed = (g: THREE.BufferGeometry, at: Prop) => (at.turn === "x" ? g.rotateZ(Math.PI / 2) : g).translate(at.x, at.y, at.z).toNonIndexed();
	const duct = (at: Prop) => [new THREE.CylinderGeometry(0.075, 0.085, 0.09, 10, 1, true), new THREE.CylinderGeometry(0.028, 0.02, 0.1, 6)].map((g) => placed(g, at));
	const screw = (at: Prop) => mergeGeometries([0, 1, 2].map((n) => placed(box(0.05, 0.007, 0.034, 0.047, 0, 0).rotateX(0.55).rotateY((n * Math.PI * 2) / 3), at)));
	const thrusters = PROPS.flatMap(duct);
	// The electronics bottle and the battery pod, slung low in the frame; a junction box between them.
	const bottle = [post(0.075, 0.5, 0, 0, 0, 10).rotateZ(Math.PI / 2).translate(-0.02, -0.02, 0.09), post(0.06, 0.46, 0, 0, 0, 10).rotateZ(Math.PI / 2).translate(-0.04, -0.06, -0.11), box(0.16, 0.1, 0.12, 0.12, -0.2, -0.08)].map((g) => g.toNonIndexed());
	const caps = [-0.27, 0.23].map((x) => post(0.079, 0.02, 0, 0, 0, 10).rotateZ(Math.PI / 2).translate(x, -0.02, 0.09).toNonIndexed());
	// The camera dome between its two floodlights, on a bar across the bow.
	const lampAt = (s: number) => [post(0.05, 0.07, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0.42, 0.02, 0.17 * s).toNonIndexed()];
	const lens = (s: number) => post(0.04, 0.012, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0.462, 0.02, 0.17 * s).toNonIndexed();
	const camera = orb(0.07, 0.4, 0.0, 0, 1, 1, 1, 8, 6).toNonIndexed();
	// The arm, reached out ahead and a little down: upper arm, elbow, forearm, a wrist and two jaws; a torch at the wrist.
	const [sx, sy, sz] = SHOULDER;
	const elbow = [sx + 0.2, sy - 0.02, sz] as const;
	const wrist = [sx + 0.38, sy - 0.1, sz] as const;
	const laid = (g: THREE.BufferGeometry) => {
		const folded = g.translate(-sx, -sy, -sz).rotateZ(-FOLD).translate(sx, sy, sz);
		return folded.index ? folded.toNonIndexed() : folded;
	};
	// The torch at the wrist is of the arm, and moves with it: painted and lit where it is, one moving part with it.
	const flame = new THREE.Vector3(wrist[0] + 0.05, wrist[1], wrist[2]).sub(new THREE.Vector3(...SHOULDER)).applyAxisAngle(new THREE.Vector3(0, 0, 1), -FOLD).add(new THREE.Vector3(...SHOULDER));
	const atTorch = (x: number, y: number, z: number) => Math.hypot(x - flame.x, y - flame.y, z - flame.z) < 0.022;
	const arm = [
		tubeOf([sx, sy, sz], elbow, 0.04),
		tubeOf(elbow, wrist, 0.032),
		orb(0.034, elbow[0], elbow[1], elbow[2], 1, 1, 1, 6, 4).toNonIndexed(),
		orb(0.03, sx, sy, sz, 1, 1, 1, 6, 4).toNonIndexed(),
		tubeOf(wrist, [wrist[0] + 0.07, wrist[1] + 0.012, wrist[2] + 0.03], 0.016),
		tubeOf(wrist, [wrist[0] + 0.07, wrist[1] - 0.012, wrist[2] - 0.03], 0.016),
		orb(0.02, wrist[0] + 0.05, wrist[1], wrist[2], 1, 1, 1, 5, 4).toNonIndexed(),
	].map(laid);
	const armPaint = mix(STEEL, DARK, 0.35);
	// What it carries: a part crated on a frame under the skids.
	const crate = [box(0.5, 0.14, 0.4, 0, -0.42, 0), box(0.52, 0.02, 0.05, 0, -0.34, 0.15), box(0.52, 0.02, 0.05, 0, -0.34, -0.15)].map((g) => g.toNonIndexed());
	const strobe = orb(0.022, -0.36, 0.33, 0, 1, 1, 1, 5, 4).toNonIndexed();
	// The arm is turned out by the copy's effort (its phase held at a quarter beat, so the turn is the fold times the
	// effort: 0 laid back, 1 reached out); each screw by the copy's pose, the angle the screws have come round to.
	const armRig = { move: Move.TurnZ, pivot: SHOULDER, swing: [FOLD, -0.25, 1, 0] } as const;
	const screws = PROPS.map((at) => part(screw(at), DARK, { rig: { move: at.turn === "x" ? Move.TurnX : Move.TurnY, pivot: [at.x, at.y, at.z], swing: [0, 0, at.hand, 1] } }));
	return build(
		[
			// (The foam is lit a little by the drone's own lamps: yellow goes olive a few metres down, and it is its yellow that says what it is.)
			part(mergeGeometries(foam), FOAM, { glow: 0.26 }),
			part(mergeGeometries(stripe), HAZARD),
			part(mergeGeometries(frame), FRAME),
			part(mergeGeometries(thrusters), DARK),
			part(mergeGeometries(bottle), STEEL),
			part(mergeGeometries(caps), DARK),
			part(mergeGeometries([...lampAt(1), ...lampAt(-1)]), DARK),
			part(mergeGeometries([lens(1), lens(-1)]), [1, 0.96, 0.8], { glow: 1 }),
			part(camera, LENS),
			part(strobe, [1, 0.5, 0.2], { glow: 0.6 }),
			part(mergeGeometries(arm), (x, y, z) => (atTorch(x, y, z) ? [0.8, 0.9, 1] : armPaint), { rig: armRig, glow: (x, y, z) => (atTorch(x, y, z) ? 0.5 : 0) }),
			part(mergeGeometries(crate), [0.74, 0.6, 0.4], { rig: { move: Move.Grown, pivot: [0, -0.34, 0], swing: [0, 0, 0, 0] } }),
			...screws,
		],
		{ length: 1.3 * METRE, beat: 0, cruise: 0.55, bend: "none", reach: [0, 0, 0], wave: 0, glow: [1.5, 1.4, 1.05] },
	);
};

/** Where a drone hangs in the cradle's `k`th berth, in the drone's own measure (drones.ts `berthAt`: 0.06 out each way, 0.05 down). */
const BERTH = 0.06 / (1.3 * METRE);
const BERTH_DOWN = 0.05 / (1.3 * METRE);

/**
 * The cradle the drones live in under the starter raft, in the drone's own measure about the dock's point: a rack of
 * galvanised tube slung on four wires from the hull, four bays in it, one to a drone. Each bay has two rubbered bunks
 * its skids sit on, and a brass charging shoe let down from the head frame onto its foam, with a lamp over it.
 */
export const cradle = (): Species => {
	const tubeOf = (a: readonly [number, number, number], b: readonly [number, number, number], t = 0.05) => beam(a, b, t).toNonIndexed();
	// The bunks' tops are where a berthed drone's skids are; the head frame clears its foam.
	const [HX, HZ, BED, TOP, HANG] = [1.14, 1.04, -0.8, 0.04, 2.4];
	const SILL = BED - 0.05;
	const bays = [-BERTH, BERTH].flatMap((x) => [-BERTH, BERTH].map((z) => [x, z] as const));
	const frame: THREE.BufferGeometry[] = [];
	// The sill: a rectangle, a spine each way, and a cross member under each pair of bays.
	for (const s of [1, -1]) frame.push(tubeOf([-HX, SILL, HZ * s], [HX, SILL, HZ * s], 0.06), tubeOf([HX * s, SILL, -HZ], [HX * s, SILL, HZ], 0.06));
	frame.push(tubeOf([-HX, SILL, 0], [HX, SILL, 0]), tubeOf([0, SILL, -HZ], [0, SILL, HZ]));
	for (const x of [-BERTH, BERTH]) frame.push(tubeOf([x, SILL, -HZ], [x, SILL, HZ], 0.04));
	// The posts: at the corners and half way along each long side; braced across the ends.
	for (const [x, z] of [[-HX, -HZ], [HX, -HZ], [-HX, HZ], [HX, HZ], [0, -HZ], [0, HZ]] as const) frame.push(tubeOf([x, SILL, z], [x, TOP, z]));
	for (const s of [1, -1]) frame.push(tubeOf([HX * s, SILL, -HZ], [HX * s, TOP, HZ], 0.03), tubeOf([HX * s, SILL, HZ], [HX * s, TOP, -HZ], 0.03));
	// The head frame, painted, and the members across it the shoes hang from.
	const head: THREE.BufferGeometry[] = [];
	for (const s of [1, -1]) head.push(tubeOf([-HX, TOP, HZ * s], [HX, TOP, HZ * s], 0.07), tubeOf([HX * s, TOP, -HZ], [HX * s, TOP, HZ], 0.07));
	head.push(tubeOf([0, TOP, -HZ], [0, TOP, HZ], 0.06));
	for (const x of [-BERTH, BERTH]) head.push(tubeOf([x, TOP, -HZ], [x, TOP, HZ], 0.045));
	// Each bay: two bunks along it under the skids, and a shoe on a stalk over the foam.
	const bunks = bays.flatMap(([x, z]) => [1, -1].map((s) => tubeOf([x - 0.42, BED, z + 0.27 * s], [x + 0.42, BED, z + 0.27 * s], 0.05)));
	const shoes = bays.flatMap(([x, z]) => [box(0.32, 0.03, 0.14, x, -BERTH_DOWN + 0.33, z).toNonIndexed(), tubeOf([x, TOP, z], [x, -BERTH_DOWN + 0.34, z], 0.025)]);
	const lamps = bays.map(([x, z]) => orb(0.035, x - 0.2, TOP + 0.05, z, 1, 1, 1, 6, 4).toNonIndexed());
	// The wires up to the hull, from each corner of the head frame.
	const wires = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => tubeOf([sx * HX, TOP, sz * HZ], [sx * HX * 0.7, HANG, sz * HZ * 0.7], 0.018)));
	return build(
		[
			part(mergeGeometries(frame), [0.6, 0.64, 0.66]),
			part(mergeGeometries(head), [0.96, 0.78, 0.16]),
			part(mergeGeometries(bunks), DARK),
			part(mergeGeometries(shoes), [0.78, 0.6, 0.26]),
			part(mergeGeometries(wires), [0.3, 0.32, 0.34]),
			part(mergeGeometries(lamps), [0.4, 1, 0.55], { glow: 1 }),
		],
		{ length: 1.3 * METRE, beat: 0, cruise: 0, bend: "none", reach: [0, 0, 0], wave: 0, glow: [0.5, 1.4, 0.7] },
	);
};

/**
 * A Humboldt squid, 2.4 m from the point of its mantle (+x: it jets tail first) to the tips of its arms: a long
 * muscular mantle, broad rhomboid fins that take up the last two fifths of it, a great eye each side, eight thick
 * arms and two longer tentacles with clubs. Deep red above and paler below; it flushes pale and dark as it hunts.
 */
export const humboldt = (): Species => {
	const [TOP, LOW] = [
		[0.52, 0.07, 0.06],
		[0.8, 0.5, 0.44],
	] as const;
	const paint = countershade(TOP, LOW, 0.08, 0.0, 0.5, (x, y, z, base) => (Math.sin(x * 90 + z * 50) * Math.sin(y * 110 - x * 40) > 0.6 ? mix(base, [0.3, 0.03, 0.04], 0.5) : base));
	const mantle = turned(
		[
			[-0.02, 0.07],
			[0.08, 0.082],
			[0.22, 0.078],
			[0.36, 0.056],
			[0.45, 0.026],
			[0.5, 0.004],
		],
		1,
		1,
		12,
		3,
	);
	const head = turned(
		[
			[-0.15, 0.045],
			[-0.1, 0.066],
			[-0.04, 0.066],
			[-0.01, 0.058],
		],
		0.92,
		1.05,
		10,
		2,
	);
	// The fins: one rhomboid across the tail, each half a triangle with its point well out.
	const FIN = [
		[0.5, 0.0],
		[0.44, 0.07],
		[0.37, 0.17],
		[0.3, 0.09],
		[0.24, 0.0],
	] as const;
	const arms: THREE.BufferGeometry[] = [];
	for (let n = 0; n < 8; n++) {
		const a = (n / 8) * Math.PI * 2 + 0.2;
		const [y, z] = [Math.cos(a) * 0.036, Math.sin(a) * 0.036];
		const tip = -0.42 - 0.05 * Math.sin(n * 1.7);
		arms.push(tube([-0.14, y, z], [tip, y * 2.2, z * 2.2], 0.017, 0.003, 4, 6, 0.012).toNonIndexed());
	}
	for (const s of [1, -1]) arms.push(tube([-0.14, -0.012, 0.014 * s], [-0.5, -0.02, 0.05 * s], 0.008, 0.004, 3, 7, 0.012).toNonIndexed(), orb(0.016, -0.49, -0.02, 0.05 * s, 2.6, 0.7, 1, 6, 4).toNonIndexed());
	const armPaint = mix(TOP, LOW, 0.35);
	return build(
		[
			{ ...part(mantle, paint), rig: { move: Move.Bell, pivot: [0.5, 0.0, 0], swing: [0.14, -0.02, 0, 0] } },
			part(head, paint),
			...eyes(0.03, -0.07, 0.02, 0.058, [0.8, 0.82, 0.78]),
			{ ...part(flat(side(FIN, 1), 0.01), mix(TOP, LOW, 0.15)), rig: { move: Move.TurnX, pivot: [0.37, 0, 0.0], swing: [0.4, 0, 1, 0] } },
			{ ...part(flat(side(FIN, -1), 0.01), mix(TOP, LOW, 0.15)), rig: { move: Move.TurnX, pivot: [0.37, 0, 0.0], swing: [0.4, 0, -1, 0] } },
			{ ...part(mergeGeometries(arms), armPaint), rig: { move: Move.Trail, pivot: [-0.14, 0, 0], swing: [0.06, 5, 0, 0.3] }, along: (x: number) => (-0.14 - x) / 0.36 } satisfies Part,
		],
		{ length: 2.4 * METRE, beat: 1.2, cruise: 0.9, bend: "none", reach: [0, 0, 0], wave: 0, glow: [0.9, 0.3, 0.25] },
	);
};

/** What the view needs of the world each frame. */
export interface DroneScene {
	time: number;
	dt: number;
	/** How far the swell lifts what is built at a point, and how far it lifts the open sea there: a drone rides with what it builds. */
	lift: (x: number, y: number, z: number) => number;
	sea: (x: number, z: number) => number;
	night: number;
	eye: { x: number; y: number; z: number };
	/** Whether the eye is under the water. */
	under: boolean;
	/** Where the cradles the drones live in are drawn: the one slung under the starter raft (a Drone dock built has its own). */
	cradles?: readonly { x: number; y: number; z: number }[];
}

/** A spark, a bubble or a puff of ink: where it is, how it moves, how long it has lived of how long it will. */
interface Mote {
	kind: 0 | 1 | 2;
	x: number;
	y: number;
	z: number;
	vx: number;
	vy: number;
	vz: number;
	life: number;
	lasts: number;
	size: number;
}
const MOTE_TINT: readonly Rgb[] = [
	[1.7, 1.35, 0.6],
	[1.25, 1.3, 1.3],
	[0.04, 0.03, 0.05],
];

const GLOW_VERTEX = `
attribute float aShine;
varying vec2 vAt;
varying float vShine;
void main() {
	vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
	w.y += swell(w.xz, 1.).x + .015;
	vAt = position.xz;
	vShine = aShine;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;
const GLOW_FRAGMENT = `
varying vec2 vAt;
varying float vShine;
void main() {
	float r = length(vAt);
	float soft = pow(max(0., 1. - r), 2.2);
	gl_FragColor = vec4(vec3(.75, .95, .8) * soft * vShine, 1.);
}`;

/* A beam rides the swell as the drone does, and none of it shows above the water. Its length runs along x, 0 at the lamps to 1 at its end. */
const BEAM_VERTEX = `
attribute float aShine;
varying float vAlong;
varying float vShine;
varying vec3 vFacing;
varying vec3 vAt;
void main() {
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(position, 1.);
	w.y = min(w.y, -.012) + swell(w.xz, 1.).x;
	vAlong = position.x;
	vShine = aShine;
	vFacing = normalize(mat3(m) * normal);
	vAt = w.xyz;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BEAM_FRAGMENT = `
varying float vAlong;
varying float vShine;
varying vec3 vFacing;
varying vec3 vAt;
void main() {
	vec3 toEye = cameraPosition - vAt;
	float far = length(toEye);
	// Seen across, a beam is thin at its edges and full through its middle; it fades out along its length, and with the water between it and the eye.
	float across = abs(dot(normalize(vFacing), toEye / max(far, 1e-4)));
	float along = pow(max(0., 1. - vAlong), 1.7) * smoothstep(0., .1, vAlong);
	gl_FragColor = vec4(vec3(1., .93, .74) * .2 * across * across * along * exp(-far * .07) * vShine, 1.);
}`;

export const createDroneView = (scene: TessellateScene) => {
	const rovs = createHerd(scene, "rov", rov(), 48, true);
	const squids = createHerd(scene, "humboldt", humboldt(), 2, true);
	const racks = createHerd(scene, "cradle", cradle(), 4, true);
	const MOTES = 360;
	const moteGeometry = new THREE.IcosahedronGeometry(1, 0);
	moteGeometry.deleteAttribute("uv");
	const moteTint = new THREE.InstancedBufferAttribute(new Float32Array(MOTES * 3), 3);
	moteGeometry.setAttribute("aTint", moteTint);
	const moteMesh = scene.adopt(new THREE.InstancedMesh(moteGeometry, scene.shader(vertexDraped(DECK_CHOP), FRAGMENT), MOTES));
	delete moteMesh.material.userData.depth;
	moteMesh.count = 0;
	moteMesh.visible = false;
	// Ink is a cloud, not a thing: the same shapes, drawn thin so that what is in it is still seen through it.
	const INKS = 40;
	const inkGeometry = new THREE.IcosahedronGeometry(1, 1);
	inkGeometry.deleteAttribute("uv");
	inkGeometry.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(INKS * 3).fill(0.03), 3));
	const inkMaterial = scene.shader(vertexDraped(DECK_CHOP), FRAGMENT.replace("vWorld)), 1.);", "vWorld)), .34);"));
	delete inkMaterial.userData.depth;
	Object.assign(inkMaterial, { transparent: true, depthWrite: false });
	const inkMesh = scene.adopt(new THREE.InstancedMesh(inkGeometry, inkMaterial, INKS));
	inkMesh.renderOrder = 4;
	inkMesh.count = 0;
	inkMesh.visible = false;
	const motes: Mote[] = [];
	const emit = (kind: Mote["kind"], x: number, y: number, z: number, spread: number, n: number) => {
		for (let k = 0; k < n && motes.length < MOTES; k++) {
			const [a, b] = [Math.random() * Math.PI * 2, Math.random() * 2 - 1];
			const out = spread * (0.3 + 0.7 * Math.random());
			if (kind === 0) motes.push({ kind, x, y, z, vx: Math.cos(a) * out, vy: b * out + 0.05, vz: Math.sin(a) * out, life: 0, lasts: 0.25 + 0.3 * Math.random(), size: 0.0035 + 0.003 * Math.random() });
			else if (kind === 1) motes.push({ kind, x: x + Math.cos(a) * 0.02, y, z: z + Math.sin(a) * 0.02, vx: Math.cos(a) * 0.01, vy: 0.1 + 0.08 * Math.random(), vz: Math.sin(a) * 0.01, life: 0, lasts: 1.6 + 1.2 * Math.random(), size: 0.0018 + 0.0028 * Math.random() });
			else motes.push({ kind, x: x + Math.cos(a) * out * 0.3, y: y + b * out * 0.2, z: z + Math.sin(a) * out * 0.3, vx: Math.cos(a) * out * 0.25, vy: b * out * 0.12, vz: Math.sin(a) * out * 0.25, life: 0, lasts: 4 + 3 * Math.random(), size: 0.025 + 0.03 * Math.random() });
		}
	};
	// The glow on the water over each drone, for an eye above it: the sea is not seen through, but lamps under it show.
	const GLOWS = 48;
	const disc = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
	const shine = new THREE.InstancedBufferAttribute(new Float32Array(GLOWS), 1);
	disc.setAttribute("aShine", shine);
	const glowMaterial = scene.shader(GLOW_VERTEX, GLOW_FRAGMENT);
	delete glowMaterial.userData.depth;
	Object.assign(glowMaterial, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
	const glowMesh = scene.adopt(new THREE.InstancedMesh(disc, glowMaterial, GLOWS));
	glowMesh.renderOrder = 6;
	glowMesh.count = 0;
	glowMesh.visible = false;
	// The floodlights' beams under the water: a cone ahead of each drone out in the dark, light in the water itself, so
	// drawn faint and added to what is behind it, brightest along its middle and near the lamps.
	const cone = new THREE.ConeGeometry(1, 1, 18, 1, true).translate(0, -0.5, 0).rotateZ(Math.PI / 2);
	const beamShine = new THREE.InstancedBufferAttribute(new Float32Array(BEAMS), 1);
	cone.setAttribute("aShine", beamShine);
	const beamMaterial = scene.shader(BEAM_VERTEX, BEAM_FRAGMENT);
	delete beamMaterial.userData.depth;
	Object.assign(beamMaterial, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
	const beamMesh = scene.adopt(new THREE.InstancedMesh(cone, beamMaterial, BEAMS));
	beamMesh.renderOrder = 5;
	beamMesh.count = 0;
	beamMesh.visible = false;
	const dummy = new THREE.Object3D();
	const poseOf = (x: number, y: number, z: number, heading: number, pitch: number, more: Partial<Pose>): Pose => ({ x, y, z, heading, pitch, roll: 0, size: 1, phase: 0, effort: 0, out: 0, pose: 0, glow: 0, dark: 0, grown: 0, ...more });
	/** How dark it is about a drone: 0 near the top by day, 1 at night or in the deep. */
	const darkOf = (drone: Drone, ctx: DroneScene) => Math.max(ctx.night, Math.min(1, -drone.y / 2.5));
	/** How bright a drone's lamps are: full at night and in the deep, low near the top by day; stuttering when a squid is on it. */
	const lampOf = (drone: Drone, ctx: DroneScene) => {
		const steady = drone.state === "docked" ? 0.25 : 0.45 + 0.55 * darkOf(drone, ctx);
		const stutter = drone.fear > 0 ? (Math.sin(ctx.time * 37 + drone.id) * Math.sin(ctx.time * 23.3) > 0.1 - 0.5 * drone.fear ? 0.12 : 1) : 1;
		return steady * stutter;
	};
	/** How far round each drone's screws have come, and how fast they are turning (radians a second). */
	const screws = new Map<number, { at: number; rate: number }>();
	/**
	 * Turns a drone's screws on by a frame: faster the more way it makes, idling over as it holds its place out of its
	 * dock, still in it; they spin up and run down, never start or stop at once. The angle to draw them at.
	 */
	const turnScrews = (drone: Drone, dt: number) => {
		const one = screws.get(drone.id) ?? { at: drone.id * 0.7, rate: 0 };
		screws.set(drone.id, one);
		const want = drone.state === "docked" || drone.state === "held" ? 0 : SCREW.idle + SCREW.full * Math.min(1, drone.speed / 0.55);
		one.rate += (want - one.rate) * Math.min(1, SCREW.spool * dt);
		one.at = (one.at + one.rate * dt) % THIRD;
		return one.at;
	};
	let sparkOwed = 0;
	return {
		/** One frame: every drone, the squid, the wrecks, and what flies off the work. */
		draw(fleet: Fleet, ctx: DroneScene) {
			const seen = (x: number, y: number, z: number) => Math.hypot(x - ctx.eye.x, z - ctx.eye.z) < 70 && (ctx.under || y > -0.6);
			const drawnY = (x: number, y: number, z: number) => y + ctx.lift(x, y, z) - ctx.sea(x, z);
			rovs.begin();
			squids.begin();
			racks.begin();
			// The cradle, square to the world as the berths are, riding with what it hangs from; its lamps lit.
			for (const at of ctx.cradles ?? []) if (seen(at.x, at.y, at.z)) racks.put(poseOf(at.x, drawnY(at.x, at.y, at.z), at.z, 0, 0, { glow: 0.6 + 0.4 * ctx.night }));
			let [glows, beams] = [0, 0];
			sparkOwed += ctx.dt;
			const spark = sparkOwed > 0.05;
			if (spark) sparkOwed = 0;
			for (const drone of fleet.drones()) {
				const lamp = lampOf(drone, ctx);
				const screw = turnScrews(drone, ctx.dt);
				if (seen(drone.x, drone.y, drone.z)) {
					// Banked into its turns, and rocked a little by the water out of its dock; at work its arm trembles with the tool.
					const working = drone.state === "work" && drone.arm >= 1;
					const rock = drone.state === "docked" ? 0 : 0.025 * Math.sin(ctx.time * 1.3 + drone.id * 2.1);
					rovs.put(poseOf(drone.x, drawnY(drone.x, drone.y, drone.z), drone.z, drone.heading, drone.pitch, { roll: drone.roll + rock, effort: drone.arm * (working ? 1 + 0.025 * Math.sin(ctx.time * 31 + drone.id) : 1), pose: screw, glow: lamp, grown: drone.cargo ? 1 : 0.001 }));
				}
				if (ctx.under && beams < BEAMS && drone.state !== "docked") {
					// Under the water, in the dark or the deep, its floodlights throw a beam ahead of it, dipped a little toward what it works on.
					const k = lamp * Math.max(0, darkOf(drone, ctx) - 0.2);
					if (k > 0.02 && Math.hypot(drone.x - ctx.eye.x, drone.y - ctx.eye.y, drone.z - ctx.eye.z) < 30) {
						const [ch, sh, cp] = [Math.cos(drone.heading), Math.sin(drone.heading), Math.cos(drone.pitch)];
						const [bx, by, bz] = [drone.x + ch * cp * BOW, drone.y + Math.sin(drone.pitch) * BOW, drone.z + sh * cp * BOW];
						dummy.position.set(bx, drawnY(bx, by, bz), bz);
						dummy.rotation.set(drone.roll, -drone.heading, drone.pitch - 0.22, "YZX");
						dummy.scale.set(BEAM_LONG, BEAM_WIDE, BEAM_WIDE);
						dummy.updateMatrix();
						beamMesh.setMatrixAt(beams, dummy.matrix);
						beamShine.setX(beams++, Math.min(1, k));
					}
				}
				if (drone.state === "work" && drone.arm >= 1 && spark && Math.hypot(drone.x - ctx.eye.x, drone.y - ctx.eye.y, drone.z - ctx.eye.z) < 30) {
					// The tool is at the wrist, a reach ahead of the bow.
					const reach = 0.095;
					const [tx, ty, tz] = [drone.x + Math.cos(drone.heading) * reach, drone.y - 0.022, drone.z + Math.sin(drone.heading) * reach];
					emit(0, tx, ty, tz, 0.16, 2);
					if (Math.random() < 0.5) emit(1, tx, ty + 0.01, tz, 0, 1);
				}
				// From above the water its lamps show as a glow on the surface, fainter the deeper it is.
				if (!ctx.under && glows < GLOWS && Math.hypot(drone.x - ctx.eye.x, drone.z - ctx.eye.z) < 60) {
					const depth = Math.max(0, -drone.y);
					const k = lamp * (0.25 + 0.75 * ctx.night) * Math.exp(-depth * 0.16);
					if (k > 0.02) {
						dummy.position.set(drone.x, 0, drone.z);
						const r = 0.12 + depth * 0.09;
						dummy.scale.set(r, 1, r);
						dummy.updateMatrix();
						glowMesh.setMatrixAt(glows, dummy.matrix);
						shine.setX(glows++, Math.min(1.2, k * 1.6));
					}
				}
			}
			for (const wreck of fleet.wrecks()) {
				if (!seen(wreck.x, wreck.y, wreck.z)) continue;
				// Dead in the water: lamps out, canted over, darkened; it turns as it falls.
				const turn = wreck.down ? 0 : ctx.time * 0.8;
				rovs.put(poseOf(wreck.x, drawnY(wreck.x, wreck.y, wreck.z) + 0.012, wreck.z, wreck.heading + turn, wreck.down ? 0.12 : 0.5, { roll: wreck.down ? 0.5 : 0.9 + turn, dark: 1, grown: 0.001, effort: 0.4, pose: 0.4 }));
				if (!wreck.down && spark) emit(1, wreck.x, wreck.y, wreck.z, 0, 1);
			}
			const squid = fleet.squid();
			if (squid && seen(squid.x, squid.y, squid.z)) {
				// It comes arms first and leaves tail first; its arms are spread to take hold.
				const heading = squid.state === "flee" ? squid.heading : squid.heading + Math.PI;
				const pitch = squid.state === "flee" ? -0.3 : -squid.pitch;
				const flush = 0.5 + 0.5 * Math.sin(ctx.time * (squid.state === "grab" ? 9 : 3));
				squids.put(poseOf(squid.x, drawnY(squid.x, squid.y, squid.z), squid.z, heading, pitch, { phase: ctx.time * (squid.state === "stalk" || squid.state === "flee" ? 7.5 : 3), effort: squid.state === "grab" ? 0.3 : 1, glow: 0.25 * flush, dark: squid.state === "grab" ? flush * 0.6 : 0 }));
			}
			rovs.end();
			squids.end();
			racks.end();
			glowMesh.count = glows;
			glowMesh.visible = glows > 0;
			if (glows) {
				glowMesh.instanceMatrix.needsUpdate = true;
				shine.needsUpdate = true;
			}
			beamMesh.count = beams;
			beamMesh.visible = beams > 0;
			if (beams) {
				beamMesh.instanceMatrix.needsUpdate = true;
				beamShine.needsUpdate = true;
			}
			// The screws of drones that are gone are forgotten.
			if (screws.size > fleet.drones().length + 8) for (const id of [...screws.keys()]) if (!fleet.drones().some((drone) => drone.id === id)) screws.delete(id);
			// Sparks fly and die, bubbles go up, ink spreads and thins.
			let [n, inks] = [0, 0];
			for (let k = motes.length - 1; k >= 0; k--) {
				const m = motes[k];
				if (!m) continue;
				m.life += ctx.dt;
				if (m.life >= m.lasts || (m.kind === 1 && m.y > -0.02)) {
					motes.splice(k, 1);
					continue;
				}
				const drag = Math.exp(-ctx.dt * (m.kind === 0 ? 5 : m.kind === 2 ? 0.9 : 0.4));
				m.vx *= drag;
				m.vz *= drag;
				if (m.kind !== 1) m.vy *= drag;
				m.x += m.vx * ctx.dt;
				m.y += m.vy * ctx.dt;
				m.z += m.vz * ctx.dt;
				const u = m.life / m.lasts;
				const size = m.kind === 0 ? m.size * (1 - u) : m.kind === 1 ? m.size : m.size * (0.5 + 1.6 * Math.sqrt(u)) * (u > 0.7 ? (1 - u) / 0.3 : 1);
				dummy.position.set(m.x, m.y, m.z);
				dummy.scale.setScalar(Math.max(size, 1e-5));
				dummy.rotation.set(m.life * 2, m.x * 40, 0);
				dummy.updateMatrix();
				if (m.kind === 2) {
					if (inks < INKS) inkMesh.setMatrixAt(inks++, dummy.matrix);
					continue;
				}
				moteMesh.setMatrixAt(n, dummy.matrix);
				const tint = MOTE_TINT[m.kind] ?? MOTE_TINT[0];
				if (tint) moteTint.setXYZ(n, tint[0], tint[1], tint[2]);
				n++;
			}
			moteMesh.count = n;
			moteMesh.visible = n > 0;
			if (n) {
				moteMesh.instanceMatrix.needsUpdate = true;
				moteTint.needsUpdate = true;
			}
			inkMesh.count = inks;
			inkMesh.visible = inks > 0;
			if (inks) inkMesh.instanceMatrix.needsUpdate = true;
		},
		/** A squid's ink, let go at a point. */
		ink: (x: number, y: number, z: number) => emit(2, x, y, z, 0.4, 22),
		/** A burst of sparks and bubbles: a shock plate going off, a frame giving way. */
		burst(x: number, y: number, z: number) {
			emit(0, x, y, z, 0.5, 30);
			emit(1, x, y, z, 0, 12);
		},
		/** The lamps of the drones nearest the eye, as lights for the scene: what they work on is lit by them. */
		lamps(fleet: Fleet, ctx: DroneScene, most: number) {
			return fleet
				.drones()
				.filter((drone) => drone.state !== "docked")
				.map((drone) => ({ drone, d: Math.hypot(drone.x - ctx.eye.x, drone.y - ctx.eye.y, drone.z - ctx.eye.z) }))
				.filter((one) => one.d < 25)
				.sort((a, b) => a.d - b.d)
				.slice(0, most)
				.map(({ drone }) => {
					const k = lampOf(drone, ctx);
					// Where its beam falls, a little ahead and below; and while its torch is at the work, that flickers blue-white over it.
					const weld = drone.state === "work" && drone.arm >= 1 ? 0.6 * Math.max(0, Math.sin(ctx.time * 47 + drone.id) * Math.sin(ctx.time * 29.3)) : 0;
					const cp = Math.cos(drone.pitch - 0.22);
					return { x: drone.x + Math.cos(drone.heading) * cp * 0.12, y: drone.y + Math.sin(drone.pitch - 0.22) * 0.12 + ctx.lift(drone.x, drone.y, drone.z), z: drone.z + Math.sin(drone.heading) * cp * 0.12, r: 1.2 * k + 0.5 * weld, g: 1.1 * k + 0.7 * weld, b: 0.8 * k + 1.1 * weld, reach: 0.9 };
				});
		},
		/** For tests: how many of each thing are drawn, and how many drones' screws are turning. */
		debug: () => ({ rovs: rovs.mesh.count, squids: squids.mesh.count, cradles: racks.mesh.count, motes: moteMesh.count, glows: glowMesh.count, beams: beamMesh.count, turning: [...screws.values()].filter((one) => one.rate > SCREW.idle * 0.5).length }),
		dispose() {
			rovs.dispose();
			squids.dispose();
			racks.dispose();
			scene.drop(moteMesh);
			scene.drop(inkMesh);
			scene.drop(glowMesh);
			scene.drop(beamMesh);
			moteGeometry.dispose();
			inkGeometry.dispose();
			disc.dispose();
			cone.dispose();
		},
	};
};
export type DroneView = ReturnType<typeof createDroneView>;
