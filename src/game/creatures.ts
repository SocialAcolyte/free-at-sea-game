/**
 * Sea life: whales that surface and blow far off, dolphins (orcas in the cold) that come by in a pod and leap,
 * sharks that circle under the town, turtles and rays in warm water. They come and go; what they do at the
 * surface marks the water with rings and spray.
 *
 * Each animal is a smooth body turned from a profile, shaded dark above and pale below as the real ones are,
 * with fins cut from flat shapes and a tail (or wings) that beats.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { FRAGMENT, type Rgb, STILL } from "./shapes";

type Geo = THREE.BufferGeometry;
type Paint = Rgb | ((x: number, y: number, z: number) => Rgb);

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (lo: number, hi: number, v: number) => {
	const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
	return t * t * (3 - 2 * t);
};

/** Gives a geometry its paint, vertex by vertex, and readies it to be merged with the rest. */
const tinted = (geometry: Geo, paint: Paint): Geo => {
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	const at = flat.getAttribute("position");
	const tint = new Float32Array(at.count * 3);
	for (let i = 0; i < at.count; i++) tint.set(typeof paint === "function" ? paint(at.getX(i), at.getY(i), at.getZ(i)) : paint, i * 3);
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	flat.deleteAttribute("uv");
	return flat;
};

/**
 * A body turned from a profile: `stations` are [x along the body, radius], tail first. It is then pressed to a
 * height and width, and its normals kept smooth so it reads as one skin.
 */
const turned = (stations: readonly (readonly [number, number])[], height: number, width: number, around = 20): Geo => {
	const first = stations[0] ?? [0, 0];
	const last = stations[stations.length - 1] ?? [0, 0];
	const points = [[first[0] - 0.004, 0] as const, ...stations, [last[0] + 0.004, 0] as const].map(([x, r]) => new THREE.Vector2(r, x));
	const lathe = new THREE.LatheGeometry(new THREE.SplineCurve(points).getPoints(stations.length * 5), around);
	lathe.rotateZ(-Math.PI / 2);
	lathe.scale(1, height, width);
	lathe.computeVertexNormals();
	return lathe;
};

/**
 * Presses a turned body into a living shape: `form` gives, at each point along it, how much taller the back is,
 * how much deeper the belly, and how wide. Round spindles become flat-headed, deep-chested, narrow-tailed.
 */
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
const ramp = (x: number, from: number, to: number, a: number, b: number) => a + (b - a) * smooth(from, to, x);

/** A fin cut from a flat outline in the x–y plane, with softened edges; `thick` is how fat it is at the root. */
const blade = (outline: readonly (readonly [number, number])[], thick: number): Geo => {
	const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
	const cut = new THREE.ExtrudeGeometry(shape, { depth: thick * 0.4, bevelEnabled: true, bevelThickness: thick * 0.3, bevelSize: thick * 0.5, bevelSegments: 2, curveSegments: 8 });
	cut.translate(0, 0, -thick * 0.2);
	return cut;
};
/** The same fin laid flat in the water plane (x–z), for flukes and paddles. */
const flat = (outline: readonly (readonly [number, number])[], thick: number): Geo => blade(outline, thick).rotateX(Math.PI / 2);
const orb = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): Geo => new THREE.SphereGeometry(r, 10, 8).scale(sx, sy, sz).translate(x, y, z);
/** Both sides: a part and its mirror across the animal's middle. */
const pair = (make: (side: 1 | -1) => Geo): Geo[] => [make(1), make(-1)];

/** Dark above shading to pale below: `line` is where they meet (-1 belly to 1 back), `soft` how gradual. */
const countershade =
	(back: Rgb, belly: Rgb, height: number, line: number, soft: number, extra?: (x: number, y: number, z: number, base: Rgb) => Rgb) =>
	(x: number, y: number, z: number): Rgb => {
		const base = mix(belly, back, smooth(line - soft, line + soft, y / height));
		return extra ? extra(x, y, z, base) : base;
	};

/** One moving part: it turns about a pivot on one axis, by `swing` radians, in time with the animal's beat. */
interface Limb {
	geometry: Geo;
	pivot: readonly [number, number, number];
	axis: "x" | "y" | "z";
	swing: number;
	/** Where in the beat it moves, 0 to 1: a tail lags the body. */
	lag?: number;
	/** Mirrored limbs swing opposite ways. */
	sign?: number;
	/** A flipper that is turned edge-on as it strokes, leading edge down on the downstroke: the most it turns, radians. */
	feather?: number;
}
/**
 * How the body itself moves as it swims. A wave runs down it from the nose to the tail, throwing each point aside (a
 * fish, a shark) or up and down (a whale, which beats its flukes that way); it throws the tail far and the head hardly
 * at all. Wings and long flippers bend along their span as they beat, the tips coming after the roots.
 */
interface Swim {
	/** Which way the wave throws the body. */
	bend?: "side" | "up";
	/** How far, in body lengths, at `s` back from the nose (0) to the tail (1): `a + b s + c s²`. */
	reach?: readonly [number, number, number];
	/** How quickly the wave goes round along the body: radians a body length. Its wavelength is 2π over this. */
	wave?: number;
	/** Wings: how far the tips are thrown (by the square of the reach past the root), where the root is, how much the trailing edge comes after the leading edge (radians a unit), and how far in the beat the whole wing comes after it (0 to 1). */
	flap?: { amount: number; root: number; chord: number; lag: number };
	/** Cruising speed, world units a second: the beat quickens with speed above it and slows below. */
	cruise: number;
}
interface Design {
	body: Geo;
	limbs: Limb[];
	/** Length in the water, nose to tail. */
	length: number;
	/** Beats a second when cruising. */
	beat: number;
	swim: Swim;
}
const fixed = (parts: Geo[]) => mergeGeometries(parts);
const limb = (parts: Geo[], pivot: readonly [number, number, number], axis: Limb["axis"], swing: number, lag = 0, sign = 1, feather = 0): Limb => ({
	// Parts are drawn about their own joint: the pivot is where that joint sits on the body.
	geometry: mergeGeometries(parts),
	pivot,
	axis,
	swing,
	lag,
	sign,
	feather,
});

/**
 * Bends an animal as it swims. Every part (the body, and each limb turned about its joint) is first set in the body's
 * own frame, so a wave down the body carries the fins and flukes on it along with the skin; then into the world. There
 * it rides the swell, each point by as much as the water where it is rises or falls, so that whatever is under the
 * surface stays under it and whatever is out stays out, in any sea.
 */
const SWIM = `
attribute vec3 aTint;
uniform mat4 uLimb;
uniform mat4 uFrame;
uniform vec4 uWave;
uniform vec4 uReach;
uniform vec4 uFlap;
uniform float uRide;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vPaint;
varying vec3 vBody;

void main() {
	vec3 p = (uLimb * vec4(position, 1.)).xyz;
	vec3 n = mat3(uLimb) * normal;
	vBody = p;
	// The wave down the body: uWave is its phase, the throw aside and up, and how fast it turns along the body.
	float s = uReach.w - p.x;
	float reach = uReach.x + s * (uReach.y + s * uReach.z);
	float a = uWave.x - uWave.w * s;
	float bend = reach * sin(a);
	float slope = -(uReach.y + 2. * s * uReach.z) * sin(a) + reach * uWave.w * cos(a);
	p.z += uWave.y * bend;
	p.y += uWave.z * bend;
	n.x -= slope * (uWave.y * n.z + uWave.z * n.y);
	// Wings: beyond the root each point is thrown up and down by the square of how far out it is, the trailing edge last.
	float past = max(abs(vBody.z) - uFlap.y, 0.);
	float f = uFlap.w + uFlap.z * vBody.x;
	p.y += uFlap.x * past * past * sin(f);
	n.z -= sign(vBody.z) * 2. * uFlap.x * past * sin(f) * n.y;
	n.x -= uFlap.x * past * past * uFlap.z * cos(f) * n.y;
	vec4 w = uFrame * vec4(p, 1.);
	// Each point by the swell where it is, so all of it keeps its height against the water there, crest or trough.
	w.y += uRide * swell(w.xz, 1.).x;
	vWorld = w.xyz;
	vNormal = normalize(mat3(uFrame) * n);
	vPaint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/**
 * An orca's markings, worked out where each pixel falls on the body rather than at its corners, so their edges run
 * clean. Painted wherever the paint is the signal [-1, 0, 0]. `e` is how high round the body a point is, -1 under the
 * belly to 1 along the spine; `up` is the same as a distance up the side from the waterline of the body.
 */
const ORCA_SKIN = `
vec3 orcaSkin(vec3 p) {
	float e = p.y / max(length(vec2(p.y, p.z / .9)), 1e-4);
	float up = asin(clamp(e, -1., 1.)) * .11;
	float x = p.x;
	// White below a line: up to the jaw at the chin, a narrow strip down the belly behind the flippers, then a lobe swept
	// up the flank behind the fin, its lower edge coming up to meet it in a point toward the tail; under the tail stock, black.
	float upper = -.18 - .55 * smoothstep(.24, .1, x) + 1.25 * smoothstep(-.06, -.3, x);
	float lower = -1.6 + 2.15 * smoothstep(-.19, -.36, x);
	float white = smoothstep(upper + .035, upper - .035, e) * smoothstep(lower - .035, lower + .035, e);
	// The eye patch: an oval above and behind the eye, its long axis slanting up toward the back.
	vec2 d = vec2(x - .3, up - .043);
	d = vec2(d.x * .96 + d.y * .28, -d.x * .28 + d.y * .96) / vec2(.07, .02);
	float eye = smoothstep(1.08, .92, length(d));
	// The saddle: grey across the back behind the fin.
	float saddle = smoothstep(1.1, .8, length(vec2((x + .1) / .09, (1. - e) / .22)));
	vec3 c = mix(vec3(.045, .05, .065), vec3(.95, .95, .93), max(white, eye));
	return mix(c, vec3(.2, .21, .24), saddle * .8);
}
`;
/** The shared fragment shader, with the paint coming in as `vPaint`, and an orca's skin painted where it is asked for. */
const MARKED = (() => {
	const head = "varying vec3 vTint;";
	const start = "void main() {";
	if (!FRAGMENT.includes(head) || !FRAGMENT.includes(start)) throw new Error("creatures: the shared fragment shader has changed shape");
	return FRAGMENT.replace(head, `varying vec3 vPaint;\nvarying vec3 vBody;\nvec3 vTint;\n${ORCA_SKIN}`).replace(start, `${start}\n\tvTint = vPaint.r < -.5 ? orcaSkin(vBody) : vPaint;`);
})();
const ORCA_PAINT: Rgb = [-1, 0, 0];

const EYE: Rgb = [0.04, 0.04, 0.05];

/** A crescent tail fluke, one side, in the water plane: root at the origin, tip swept back and out. */
const FLUKE = [
	[0.02, 0],
	[-0.02, 0.07],
	[-0.09, 0.15],
	[-0.15, 0.19],
	[-0.125, 0.11],
	[-0.085, 0.05],
	[-0.075, 0],
] as const;
const flukes = (scale: number, tint: Paint, thick: number): Geo[] =>
	pair((side) => tinted(flat(FLUKE.map(([x, z]) => [x * scale, z * scale * side] as const), thick), tint));

const dolphin = (): Design => {
	const [CAPE, FLANK, BELLY]: [Rgb, Rgb, Rgb] = [
		[0.2, 0.26, 0.34],
		[0.5, 0.57, 0.64],
		[0.9, 0.9, 0.88],
	];
	const H = 1;
	// Three tones, as a bottlenose has: a dark cape over the back, grey flanks, a pale belly.
	const skin = (x: number, y: number, z: number): Rgb => {
		const v = y / 0.11;
		const flank = mix(BELLY, FLANK, smooth(-0.75, -0.2, v));
		return mix(flank, CAPE, smooth(0.15, 0.6, v + 0.25 * smooth(0.2, -0.3, x)));
	};
	const body = turned(
		[
			[-0.46, 0.02],
			[-0.38, 0.034],
			[-0.24, 0.062],
			[-0.08, 0.094],
			[0.1, 0.108],
			[0.24, 0.1],
			[0.32, 0.082],
			[0.365, 0.056],
			[0.39, 0.036],
			[0.44, 0.03],
			[0.5, 0.016],
		],
		H,
		0.86,
	);
	// Deeper in the chest than it is wide, and a tail stock that is a blade set on edge.
	sculpt(body, (x) => [1, ramp(x, 0.1, -0.3, 1.08, 0.9), ramp(x, -0.44, -0.2, 0.42, 1)]);
	const DORSAL = [
		[0.09, 0],
		[0.04, 0.06],
		[-0.03, 0.115],
		[-0.085, 0.135],
		[-0.07, 0.085],
		[-0.065, 0.035],
		[-0.085, 0],
	] as const;
	const FLIPPER = [
		[0.03, 0],
		[0.01, 0.04],
		[-0.07, 0.13],
		[-0.11, 0.14],
		[-0.085, 0.07],
		[-0.05, 0],
	] as const;
	return {
		length: 0.25,
		beat: 1.7,
		swim: { bend: "up", reach: [0.012, -0.06, 0.13], wave: 4.5, cruise: 0.3 },
		body: fixed([
			tinted(body, skin),
			tinted(blade(DORSAL, 0.02).translate(0.02, 0.098, 0), CAPE),
			...pair((s) => tinted(flat(FLIPPER.map(([x, z]) => [x, z * s] as const), 0.016).rotateX(0.6 * s).translate(0.2, -0.055, 0.075 * s), mix(CAPE, FLANK, 0.3))),
			...pair((s) => tinted(orb(0.011, 0.335, 0.012, 0.062 * s), EYE)),
			// The line of the mouth.
			...pair((s) => tinted(orb(0.05, 0.42, -0.012, 0.022 * s, 1, 0.07, 0.25), [0.12, 0.15, 0.2])),
		]),
		limbs: [limb(flukes(0.72, CAPE, 0.016), [-0.455, 0, 0], "z", 0.28, 0.3)],
	};
};

const orca = (): Design => {
	// The same black and white as the skin's (`ORCA_SKIN`), for the fins and flukes.
	const [BLACK, WHITE]: [Rgb, Rgb] = [
		[0.045, 0.05, 0.065],
		[0.95, 0.95, 0.93],
	];
	const body = turned(
		[
			[-0.46, 0.024],
			[-0.38, 0.045],
			[-0.22, 0.09],
			[-0.04, 0.128],
			[0.14, 0.14],
			[0.29, 0.128],
			[0.4, 0.098],
			[0.47, 0.058],
			[0.5, 0.026],
		],
		1,
		0.9,
		24,
	);
	// Black, with a white chin and belly that sweeps up the flank behind the fin, a grey saddle behind the fin, and the
	// eye patch: a white oval above and behind the eye, slanting up toward the back. All painted pixel by pixel (`ORCA_SKIN`).
	// A bull's fin: as tall as a man, straight and upright.
	const DORSAL = [
		[0.09, 0],
		[0.05, 0.12],
		[0.0, 0.25],
		[-0.04, 0.3],
		[-0.06, 0.26],
		[-0.065, 0.12],
		[-0.08, 0],
	] as const;
	// The flippers are broad round paddles, not blades: an oval on a short stalk.
	const PADDLE = [
		[0.035, 0] as const,
		...Array.from({ length: 13 }, (_, n) => {
			const a = -0.5 + ((Math.PI + 1) * n) / 12;
			return [-0.025 + 0.062 * Math.cos(a), 0.088 + 0.085 * Math.sin(a)] as const;
		}),
		[-0.062, 0] as const,
	];
	return {
		length: 0.6,
		beat: 1.1,
		swim: { bend: "up", reach: [0.01, -0.055, 0.12], wave: 4.2, cruise: 0.5 },
		body: fixed([
			tinted(body, ORCA_PAINT),
			tinted(blade(DORSAL, 0.024).translate(0.06, 0.13, 0), BLACK),
			...pair((s) => tinted(flat(PADDLE.map(([x, z]) => [x, z * s] as const), 0.02).rotateX(0.55 * s).translate(0.22, -0.08, 0.1 * s), BLACK)),
			...pair((s) => tinted(orb(0.008, 0.39, 0.022, 0.1 * s), EYE)),
		]),
		limbs: [limb(flukes(0.95, (_x, y) => (y < -0.004 ? WHITE : BLACK), 0.02), [-0.455, 0, 0], "z", 0.24, 0.3)],
	};
};

const whale = (): Design => {
	const [BACK, BELLY, PALE]: [Rgb, Rgb, Rgb] = [
		[0.09, 0.11, 0.15],
		[0.82, 0.83, 0.82],
		[0.9, 0.9, 0.88],
	];
	// A humpback: a long flat-topped head, a deep pleated throat, the body deepest a third of the way back,
	// then a long tail stock that thins from side to side.
	const body = sculpt(
		turned(
			[
				[-0.47, 0.016],
				[-0.41, 0.026],
				[-0.31, 0.044],
				[-0.19, 0.068],
				[-0.05, 0.09],
				[0.09, 0.101],
				[0.22, 0.102],
				[0.33, 0.095],
				[0.41, 0.08],
				[0.465, 0.058],
				[0.5, 0.032],
			],
			1,
			1,
			40,
		),
		(x) => [ramp(x, 0.12, 0.48, 1, 0.62), 1 + 0.32 * smooth(-0.02, 0.24, x) * smooth(0.5, 0.36, x) - 0.12 * smooth(-0.1, -0.4, x), ramp(x, -0.44, -0.12, 0.5, 1) * ramp(x, 0.3, 0.5, 1, 0.86)],
	);
	// A humpback: dark above, and under the chin and chest the long pleats of the throat.
	const skin = (x: number, y: number, z: number): Rgb => {
		const v = y / 0.1;
		let base = mix(BELLY, BACK, smooth(-0.7, -0.35, v));
		// The line of the jaw, curving down and back from the snout.
		const jaw = -0.12 - 1.5 * (0.5 - x);
		if (x > 0.2 && Math.abs(v - jaw) < 0.07) base = mix(base, [0.05, 0.06, 0.08], 0.85);
		if (v > -0.4 || x < -0.02) return base;
		const round = Math.atan2(z, -y);
		return mix(base, [0.4, 0.42, 0.44], 0.7 * (Math.sin(round * 30) > 0.1 ? 1 : 0) * smooth(-0.02, 0.06, x));
	};
	// The long flipper, knuckled along its leading edge and white underneath.
	const FLIPPER = [
		[0.05, 0],
		[0.045, 0.05],
		[0.02, 0.1],
		[0.025, 0.14],
		[-0.005, 0.19],
		[0.0, 0.23],
		[-0.03, 0.28],
		[-0.05, 0.33],
		[-0.075, 0.335],
		[-0.08, 0.26],
		[-0.065, 0.16],
		[-0.06, 0.07],
		[-0.05, 0],
	] as const;
	const FLUKE_WIDE = [
		[0.03, 0],
		[0.0, 0.06],
		[-0.05, 0.14],
		[-0.1, 0.2],
		[-0.135, 0.225],
		[-0.125, 0.17],
		[-0.105, 0.15],
		[-0.11, 0.115],
		[-0.085, 0.095],
		[-0.09, 0.06],
		[-0.07, 0.04],
		[-0.065, 0],
	] as const;
	// The knobs on the head (tubercles, each with a hair in it): rows of them down the snout and along the lower lip.
	// Each is set on the skin: the profile's radius there, pressed as the body was.
	const STATIONS = [
		[0.27, 0.098],
		[0.33, 0.095],
		[0.41, 0.08],
		[0.465, 0.058],
		[0.5, 0.032],
	] as const;
	const radius = (x: number) => {
		const k = STATIONS.findIndex(([at]) => at >= x);
		const [a, b] = [STATIONS[Math.max(0, k - 1)] ?? STATIONS[0], STATIONS[Math.max(0, k)] ?? STATIONS[0]];
		return a[1] + (b[1] - a[1]) * (b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]));
	};
	const knobs: Geo[] = [];
	const KNOB: Rgb = [0.24, 0.27, 0.32];
	for (let n = 0; n < 6; n++) {
		const x = 0.485 - n * 0.026;
		const [r, top] = [radius(x), ramp(x, 0.12, 0.48, 1, 0.62)];
		for (const side of [0, 0.32, -0.32, 0.62, -0.62]) {
			if (Math.abs(side) > 0.5 && n % 2) continue;
			const z = side * r;
			knobs.push(tinted(orb(0.0065, x, r * top * Math.sqrt(1 - side * side) - 0.002, z, 1, 0.8, 1), KNOB));
		}
		// Along the lip of the lower jaw, both sides.
		if (n < 5) knobs.push(...pair((s) => tinted(orb(0.006, x - 0.012, -0.12 * r + (0.5 - x) * 0.12, s * r * 0.97), KNOB)));
	}
	return {
		length: 1.15,
		beat: 0.32,
		swim: { bend: "up", reach: [0.008, -0.045, 0.1], wave: 4, cruise: 0.3 },
		body: fixed([
			tinted(body, skin),
			...knobs,
			tinted(orb(0.022, -0.15, 0.072, 0, 2.4, 0.8, 0.5), BACK),
			tinted(blade([[0.04, 0], [-0.005, 0.022], [-0.04, 0.03], [-0.05, 0]] as const, 0.012).translate(-0.17, 0.074, 0), BACK),
			tinted(orb(0.012, 0.27, 0.083, 0.011, 1.6, 0.4, 0.7), [0.06, 0.07, 0.09]),
			tinted(orb(0.012, 0.27, 0.083, -0.011, 1.6, 0.4, 0.7), [0.06, 0.07, 0.09]),
			...pair((s) => tinted(orb(0.007, 0.36, -0.03, 0.088 * s), EYE)),
		]),
		limbs: [
			limb(
				pair((s) => tinted(flat(FLUKE_WIDE.map(([x, z]) => [x * 1.25, z * 1.15 * s] as const), 0.014), (_x, y) => (y < 0 ? PALE : BACK))),
				[-0.462, 0, 0],
				"z",
				0.2,
				0.3,
			),
			...([1, -1] as const).map((s) =>
				limb([tinted(flat(FLIPPER.map(([x, z]) => [x, z * s] as const), 0.014).rotateY(-0.45 * s).rotateX(0.5 * s), (x, y, z) => mix([0.24, 0.28, 0.34], PALE, Math.max(smooth(-0.055, -0.07, y), smooth(0.07, 0.12, Math.hypot(x, z)))))], [0.19, -0.075, 0.085 * s], "x", 0.22, 0.5, s),
			),
		],
	};
};

const shark = (): Design => {
	// An oceanic whitetip: bronze-grey above and white beneath, a short blunt snout, and the fins it is named for:
	// long broad paddles of pectorals and a tall dorsal with a rounded crown, each tipped in mottled white.
	const [BACK, BELLY, TIP]: [Rgb, Rgb, Rgb] = [
		[0.22, 0.21, 0.19],
		[0.95, 0.95, 0.92],
		[0.9, 0.9, 0.86],
	];
	const body = sculpt(
		turned(
			[
				[-0.42, 0.016],
				[-0.34, 0.03],
				[-0.22, 0.058],
				[-0.06, 0.094],
				[0.1, 0.108],
				[0.24, 0.1],
				[0.34, 0.084],
				[0.42, 0.06],
				[0.47, 0.04],
				[0.495, 0.02],
			],
			1,
			0.84,
			24,
		),
		// A broad flat-topped head, and the tail stock pressed thin from side to side.
		(x) => [ramp(x, 0.25, 0.5, 1, 0.82), ramp(x, 0.2, 0.45, 1, 0.8), ramp(x, -0.42, -0.2, 0.62, 1) * ramp(x, 0.3, 0.5, 1, 1.16)],
	);
	const skin = countershade(BACK, BELLY, 0.1, -0.2, 0.09);
	/** A fin's paint: the body's bronze, going to white over the last of its reach. */
	const tipped = (reach: (x: number, y: number, z: number) => number, from: number, to: number, base = BACK) => (x: number, y: number, z: number) => mix(base, TIP, smooth(from, to, reach(x, y, z)));
	const DORSAL = [
		[0.12, 0],
		[0.09, 0.05],
		[0.055, 0.1],
		[0.025, 0.135],
		[-0.01, 0.152],
		[-0.04, 0.148],
		[-0.058, 0.128],
		[-0.058, 0.09],
		[-0.062, 0.045],
		[-0.09, 0.004],
		[-0.075, 0],
	] as const;
	const SMALL = [
		[0.03, 0],
		[-0.015, 0.035],
		[-0.03, 0.03],
		[-0.03, 0],
	] as const;
	// Longer than the head is, and broad all the way to a rounded end.
	const PECTORAL = [
		[0.05, 0],
		[0.04, 0.05],
		[0.0, 0.12],
		[-0.045, 0.19],
		[-0.08, 0.235],
		[-0.105, 0.252],
		[-0.128, 0.246],
		[-0.136, 0.222],
		[-0.12, 0.17],
		[-0.095, 0.1],
		[-0.075, 0.04],
		[-0.065, 0],
	] as const;
	const PELVIC = [
		[0.03, 0],
		[-0.01, 0.045],
		[-0.035, 0.05],
		[-0.04, 0],
	] as const;
	// The tail stands upright, the upper lobe the longer, both lobes rounded and pale at the end.
	const CAUDAL = [
		[0.03, 0],
		[-0.01, 0.05],
		[-0.06, 0.12],
		[-0.1, 0.18],
		[-0.122, 0.205],
		[-0.14, 0.198],
		[-0.128, 0.15],
		[-0.1, 0.09],
		[-0.08, 0.04],
		[-0.076, 0.01],
		[-0.086, -0.03],
		[-0.108, -0.08],
		[-0.116, -0.11],
		[-0.1, -0.114],
		[-0.06, -0.07],
		[-0.02, -0.035],
		[0.03, -0.015],
	] as const;
	return {
		length: 0.27,
		beat: 0.9,
		swim: { bend: "side", reach: [0.02, -0.08, 0.15], wave: 6, cruise: 0.45 },
		body: fixed([
			tinted(body, skin),
			tinted(blade(DORSAL, 0.02), tipped((_x, y) => y, 0.112, 0.135)).translate(0.02, 0.094, 0),
			tinted(blade(SMALL, 0.012).translate(-0.24, 0.054, 0), BACK),
			tinted(blade(SMALL.map(([x, y]) => [x, -y] as const).reverse(), 0.012).translate(-0.22, -0.052, 0), BELLY),
			// Laid a little down from the body; bronze above and white beneath, as the body is, and white at the end.
			...pair((s) => tinted(flat(PECTORAL.map(([x, z]) => [x, z * s] as const), 0.016), tipped((_x, _y, z) => Math.abs(z), 0.185, 0.22, mix(BACK, EYE, 0.45))).rotateX(0.36 * s).translate(0.22, -0.055, 0.066 * s)),
			...pair((s) => tinted(flat(PELVIC.map(([x, z]) => [x, z * s] as const), 0.01), tipped((_x, _y, z) => Math.abs(z), 0.03, 0.045)).rotateX(0.7 * s).translate(-0.08, -0.07, 0.035 * s)),
			// Five gill slits, a round dark eye, and the mouth set well back under the snout.
			...[0, 1, 2, 3, 4].flatMap((n) => pair((s) => tinted(orb(0.026, 0.33 - n * 0.018, -0.004, 0.077 * s, 0.07, 1, 0.12), [0.22, 0.21, 0.2]))),
			...pair((s) => tinted(orb(0.008, 0.425, 0.016, 0.043 * s), EYE)),
			tinted(orb(0.036, 0.405, -0.044, 0, 0.8, 0.1, 0.9), [0.22, 0.12, 0.12]),
		]),
		limbs: [limb([tinted(blade(CAUDAL, 0.016), (_x, y) => mix(BACK, TIP, Math.max(smooth(0.16, 0.19, y), smooth(-0.085, -0.105, y))))], [-0.415, 0, 0], "y", 0.2, 0.3)],
	};
};

const turtle = (): Design => {
	const [SHELL, AMBER, SEAM, SCALE, RIM, UNDER]: [Rgb, Rgb, Rgb, Rgb, Rgb, Rgb] = [
		[0.085, 0.075, 0.04],
		[0.3, 0.19, 0.07],
		[0.03, 0.025, 0.015],
		[0.07, 0.065, 0.045],
		[0.5, 0.44, 0.26],
		[0.78, 0.7, 0.44],
	];
	// The carapace: a low smooth dome, broadest a little forward of the middle and narrowing to the tail, a heart from above.
	const [HALF, WIDE, HIGH] = [0.37, 0.29, 0.15];
	const dome = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2);
	const width = (u: number) => WIDE * (1 - 0.32 * smooth(0.1, -1, u) - 0.08 * smooth(0.6, 1, u));
	{
		const at = dome.getAttribute("position");
		for (let i = 0; i < at.count; i++) {
			const u = at.getX(i);
			at.setXYZ(i, u * HALF, at.getY(i) * HIGH * (1 - 0.25 * smooth(0.2, -1, u)), at.getZ(i) * width(u));
		}
		dome.computeVertexNormals();
	}
	// Its plates as a green turtle has them: five down the middle, four each side, and a ring of small ones round the
	// edge; each plate dark olive-brown with amber streaks rayed out from its centre, the seams between them darker.
	const plates = (x: number, _y: number, z: number): Rgb => {
		const u = x / HALF;
		const v = z / width(u);
		const r = Math.hypot(u, v);
		let seam: number;
		let centre: [number, number];
		if (r > 0.84) {
			// The marginals: a ring cut into short plates.
			const f = (Math.atan2(v, u) / Math.PI) * 11;
			seam = Math.min(r - 0.84, Math.abs(f - Math.round(f)) * 0.28);
			const mid = ((Math.floor(f) + 0.5) / 11) * Math.PI;
			centre = [Math.cos(mid) * 0.92, Math.sin(mid) * 0.92];
		} else if (Math.abs(v) < 0.3 + 0.05 * Math.cos(u * 14)) {
			// The vertebrals, down the spine.
			const cuts = [-0.84, -0.5, -0.17, 0.17, 0.5, 0.84];
			const k = cuts.findIndex((c) => c > u);
			seam = Math.min(Math.abs(u - (cuts[k - 1] ?? -1)), Math.abs(u - (cuts[k] ?? 1)), 0.3 + 0.05 * Math.cos(u * 14) - Math.abs(v)) * 0.5;
			centre = [((cuts[k - 1] ?? -1) + (cuts[k] ?? 1)) / 2, 0];
		} else {
			// The costals, four each side.
			const cuts = [-0.84, -0.36, 0.0, 0.34, 0.84];
			const k = cuts.findIndex((c) => c > u);
			seam = Math.min(Math.abs(u - (cuts[k - 1] ?? -1)), Math.abs(u - (cuts[k] ?? 1)), Math.abs(v) - 0.3, 0.84 - r) * 0.5;
			centre = [((cuts[k - 1] ?? -1) + (cuts[k] ?? 1)) / 2, Math.sign(v) * 0.58];
		}
		const ray = Math.sin(Math.atan2(v - centre[1], u - centre[0]) * 7) * smooth(0.04, 0.2, Math.hypot(u - centre[0], v - centre[1]));
		const fill = mix(SHELL, AMBER, 0.25 + 0.35 * Math.max(0, ray));
		return mix(SEAM, fill, smooth(0.008, 0.03, seam));
	};
	// The head: short and blunt, its scales dark with pale edges; the throat and jaw pale.
	const HEAD: Rgb = [0.15, 0.11, 0.05];
	const scaled = (x: number, y: number, z: number): Rgb => {
		if (y < -0.006) return mix(RIM, UNDER, 0.5);
		const edge = Math.abs(Math.sin(x * 170 + Math.sin(z * 120)) * Math.sin(z * 150));
		return mix(HEAD, RIM, 0.55 * smooth(0.12, 0.02, edge));
	};
	const limbPaint = (x: number, _y: number, z: number): Rgb => mix(SCALE, RIM, smooth(0.6, 0.9, Math.abs(Math.sin(x * 90 + z * 40) * Math.sin(z * 110))));
	// The fore flippers are long narrow wings that it flies with, half the shell in reach, with one claw on the leading edge.
	const FRONT = [
		[0.035, 0],
		[0.05, 0.06],
		[0.04, 0.13],
		[0.0, 0.22],
		[-0.06, 0.31],
		[-0.1, 0.35],
		[-0.115, 0.34],
		[-0.09, 0.26],
		[-0.065, 0.17],
		[-0.05, 0.08],
		[-0.04, 0],
	] as const;
	// The hind ones are short rounded paddles, for steering.
	const BACKF = [
		[0.035, 0],
		[0.02, 0.07],
		[-0.03, 0.12],
		[-0.075, 0.115],
		[-0.085, 0.06],
		[-0.05, 0],
	] as const;
	return {
		length: 0.11,
		beat: 0.55,
		swim: { flap: { amount: 1.1, root: 0.3, chord: 0, lag: 0.15 }, cruise: 0.1 },
		body: fixed([
			tinted(dome, plates),
			// The plastron, pale and flat beneath, and the edge of the shell where it meets it.
			tinted(orb(1, -0.01, -0.012, 0, HALF * 0.96, 0.045, WIDE * 0.86), UNDER),
			tinted(orb(0.07, 0.43, 0.012, 0, 1.05, 0.62, 0.72), scaled),
			tinted(orb(0.05, 0.36, 0.0, 0, 1.1, 0.7, 0.85), (_x, y) => (y < 0 ? UNDER : SCALE)),
			// The beak: a pale cutting edge to the jaw.
			tinted(orb(0.026, 0.49, -0.012, 0, 0.8, 0.3, 1.2), [0.5, 0.44, 0.3]),
			...pair((s) => tinted(orb(0.009, 0.462, 0.026, 0.036 * s), EYE)),
			tinted(new THREE.ConeGeometry(0.022, 0.07, 5).rotateZ(Math.PI / 2).translate(-0.4, 0, 0), SCALE),
		]),
		limbs: [
			...([1, -1] as const).map((s) =>
				limb([tinted(flat(FRONT.map(([x, z]) => [x, z * s] as const), 0.016), limbPaint), tinted(new THREE.ConeGeometry(0.008, 0.024, 4).rotateZ(-Math.PI / 2).translate(0.05, 0, 0.12 * s), RIM)], [0.2, -0.015, 0.2 * s], "x", 0.55, 0, s, 0.45),
			),
			...([1, -1] as const).map((s) => limb([tinted(flat(BACKF.map(([x, z]) => [x, z * s] as const), 0.014), limbPaint)], [-0.28, -0.015, 0.13 * s], "x", 0.25, 0.5, s)),
		],
	};
};

const ray = (): Design => {
	const [BACK, BELLY, PATCH, MARGIN]: [Rgb, Rgb, Rgb, Rgb] = [
		[0.035, 0.04, 0.05],
		[0.93, 0.93, 0.92],
		[0.8, 0.82, 0.84],
		[0.25, 0.26, 0.29],
	];
	/**
	 * One wing of a giant manta, root at z = 0, tip out along `side`: thick at the body, thinning to a long swept point.
	 * The leading edge bows forward and then sweeps back, the trailing edge is cut in, so the tips curve back like a
	 * falcon's. Painted as it is built: black above with the white shoulder patch of the species (the two make a
	 * black T on the back between them), white beneath with a grey margin.
	 */
	const wing = (side: 1 | -1): Geo => {
		const [span, chord] = [22, 10];
		const position: number[] = [];
		const tint: number[] = [];
		const index: number[] = [];
		const lead = (u: number) => 0.22 - 0.05 * u - 0.28 * u ** 2.4;
		const deep = (u: number) => 0.42 * (1 - u) ** 0.9 + 0.015;
		const at = (u: number, v: number, top: boolean) => {
			const thick = (0.06 * (1 - u) ** 1.5 + 0.004) * Math.sin(Math.PI * v) ** 0.7;
			return [lead(u) - deep(u) * v, (top ? thick : -thick * 0.55) - 0.045 * u * u, 0.5 * u * side] as const;
		};
		const paint = (u: number, v: number, top: boolean): Rgb => {
			if (!top) return mix(BELLY, MARGIN, Math.max(smooth(0.8, 0.95, v), smooth(0.75, 0.95, u)));
			// The patch: a pale triangle on the shoulder, its point to the middle, with black ahead of it and behind.
			const patch = smooth(0.06, 0.12, u) * smooth(0.5, 0.36, u + 0.6 * v) * smooth(0.1, 0.2, v);
			return mix(BACK, PATCH, patch);
		};
		for (const top of [true, false]) {
			const start = position.length / 3;
			for (let i = 0; i <= span; i++) {
				for (let j = 0; j <= chord; j++) {
					position.push(...at(i / span, j / chord, top));
					tint.push(...paint(i / span, j / chord, top));
				}
			}
			for (let i = 0; i < span; i++) {
				for (let j = 0; j < chord; j++) {
					const a = start + i * (chord + 1) + j;
					const quad = [a, a + chord + 1, a + 1, a + 1, a + chord + 1, a + chord + 2];
					index.push(...(top === (side === 1) ? quad.reverse() : quad));
				}
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
		g.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
		g.setIndex(index);
		g.computeVertexNormals();
		return g.toNonIndexed();
	};
	// The body: black above; white below, with a few dark spots between the gill slits (each manta's own pattern).
	const hide = (x: number, y: number, z: number): Rgb => {
		if (y > -0.004) return BACK;
		const spot = Math.sin(x * 61 + 1.3) * Math.sin(z * 53 + 0.4) > 0.82 && x < 0.1 && x > -0.12;
		return spot ? MARGIN : BELLY;
	};
	return {
		length: 0.58,
		beat: 0.4,
		swim: { flap: { amount: 0.85, root: 0.05, chord: 2.2, lag: 0 }, cruise: 0.12 },
		body: fixed([
			tinted(orb(0.5, 0.0, 0.0, 0, 0.48, 0.1, 0.24), hide),
			// The mouth: wide, at the very front of the head, between the two head fins.
			tinted(orb(0.07, 0.235, -0.004, 0, 0.2, 0.18, 1), [0.1, 0.1, 0.12]),
			// The head fins (cephalic lobes), rolled up into horns as they are when it cruises, pointing forward and in.
			...pair((s) => tinted(orb(0.062, 0, 0, 0, 1, 0.26, 0.28).rotateZ(-0.25).rotateY(0.12 * s).translate(0.26, -0.014, 0.092 * s), (_x, y) => (y < -0.008 ? MARGIN : BACK))),
			...pair((s) => tinted(orb(0.011, 0.215, 0.006, 0.108 * s), EYE)),
			// Five gill slits each side on the belly.
			...[0, 1, 2, 3, 4].flatMap((n) => pair((s) => tinted(orb(0.022, 0.13 - n * 0.032, -0.046, (0.07 + 0.006 * n) * s, 0.12, 0.12, 1).rotateY(0.3 * s), [0.3, 0.3, 0.33]))),
			// A short whip of a tail, with the small fin at its root.
			tinted(new THREE.CylinderGeometry(0.008, 0.002, 0.3, 5).rotateZ(Math.PI / 2).translate(-0.37, 0.0, 0), BACK),
			tinted(blade([[0.03, 0], [-0.01, 0.04], [-0.03, 0]] as const, 0.01).translate(-0.24, 0.02, 0), BACK),
		]),
		// The wings are bent as they beat, not swung stiff from the shoulder.
		limbs: ([1, -1] as const).map((s) => limb([wing(s)], [0, 0, 0], "x", 0, 0, -s)),
	};
};

interface Focus {
	x: number;
	z: number;
	/** How far the town reaches from that point. */
	radius: number;
}

interface Hooks {
	/** The climate now: "lagoon", "high-seas" or "north-swell". */
	climate: () => string;
	whale?: () => void;
	dolphin?: () => void;
	splash?: (size: number) => void;
	/** Whoever is in the water, if anyone is: sharks hunt them and the pod keeps them company. Null on a deck, a boat or the land. */
	swimmer?: () => Swimmer | null;
	/** A shark's hunt moves on: it has begun to circle, it is closing in, or it has given up (`driven` when dolphins saw it off). */
	shark?: (stage: "circling" | "closing" | "gone", driven?: boolean) => void;
	/** The shark's charge has landed. */
	bite?: () => void;
	/** The pod has come to the swimmer, or left them. */
	pod?: (stage: "came" | "left") => void;
}

/** Someone swimming, as the animals see them. Everything is in the same metres as the focus. */
export interface Swimmer {
	x: number;
	/** Height: 0 at the surface, below 0 under it. */
	y: number;
	z: number;
	/** Under a hull. */
	under: boolean;
	/** Fish they carry. */
	bait: number;
	/** Over the shallows by a shore: sharks will not follow. */
	shallow: boolean;
	/** Holding a dolphin's fin, and the way it is towing them. */
	held: boolean;
	hx: number;
	hz: number;
	/** Fish they have fed the pod, ever: it comes back sooner. */
	friends: number;
}

/**
 * Sharks: how far off one notices a swimmer, the seconds it circles and then closes before it charges, how fast it
 * charges, and how long it leaves them alone after. Its interest builds each second by `IDLE`, and by more for depth,
 * for being under the hull and for each fish carried; at 1 it comes.
 */
export const SHARK = { range: 8, circle: 5, warn: 3.5, charge: 2.4, rest: 30, idle: 0.012, deep: 0.05, under: 0.03, bait: 0.015, baitMost: 5, reel: 2.4, faster: 0.14 } as const;
/** The pod: seconds it stays with a swimmer, what each fish fed adds and the most it adds, how near it must be to keep sharks off, and how much sooner it comes back for each fish ever fed. */
export const POD = { stay: 25, fed: 15, fedMost: 60, guard: 3, sooner: 0.25, soonest: 0.4 } as const;
/** How far an eye under the water can make anything out, world units: further off, an animal is lost in the murk. */
const MURK = 70;
/**
 * The water the sharks, turtles and rays keep to: how far the town or the colonist may go from it before it follows on,
 * and how fast it does (a shark's cruise); how far behind it may be left before they are met again further on, and how
 * far ahead; and how far the town or the colonist must be put at a stroke, or how fast, for it to go with them.
 */
const HAUNT = { leash: 6, follow: 0.25, lost: 40, meet: 26, jump: 6, jumpRate: 30 } as const;
/** A whale's visit: how many times it comes up, seconds each, and how deep it swims between them. */
const WHALE = { rolls: 3, each: 10, deep: -1.3 } as const;
/**
 * A whale's roll, through one visit to the surface, as [share of the way through, height of its middle against the
 * surface, pitch nose up]: up from the deep, its back out and the blow, the head down and the flukes up, and down and away
 * under them. Its breach: up steep and fast, clear, falling back, and down.
 */
const ROLL = [
	[0, WHALE.deep, 0],
	[0.18, -0.35, 0.22],
	[0.3, -0.08, 0.12],
	[0.45, 0, -0.05],
	[0.58, -0.1, -0.45],
	[0.68, -0.3, -0.95],
	[0.8, -0.75, -1],
	[0.92, -1.2, -0.45],
	[1, WHALE.deep, 0],
] as const;
const BREACH = [
	[0, WHALE.deep, 0],
	[0.15, -0.9, 0.9],
	[0.25, -0.35, 1.05],
	[0.4, 0.32, 0],
	[0.52, -0.25, -0.9],
	[0.62, -0.6, -1],
	[0.8, -1.05, -0.5],
	[1, WHALE.deep, 0],
] as const;
/** Height and pitch at `u` of the way through a list of them, smoothly through each in turn. */
const through = (keys: readonly (readonly [number, number, number])[], u: number): [number, number] => {
	const at = (k: number) => keys[Math.min(keys.length - 1, Math.max(0, k))] ?? [0, 0, 0];
	let k = 1;
	while (k < keys.length - 1 && u > at(k)[0]) k++;
	const [a, b, c, d] = [at(k - 2), at(k - 1), at(k), at(k + 1)];
	const f = Math.min(1, Math.max(0, (u - b[0]) / Math.max(c[0] - b[0], 1e-6)));
	// Catmull–Rom through the four about it.
	const spline = (p0: number, p1: number, p2: number, p3: number) => 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f);
	return [spline(a[1], b[1], c[1], d[1]), spline(a[2], b[2], c[2], d[2])];
};
const rolling = (u: number) => through(ROLL, u);
const breaching = (u: number) => through(BREACH, u);

/** A living animal in the scene: its group, its limbs to beat, and how far through its beat it is. */
interface Animal {
	group: THREE.Group;
	limbs: { node: THREE.Object3D; axis: Limb["axis"]; swing: number; lag: number; sign: number; feather: number }[];
	beat: number;
	seed: number;
	kind: string;
	swim: Swim;
	/** Where in its beat it is, radians: it runs on faster or slower as the animal swims faster or slower. */
	phase: number;
	/** How fast it has been going, world units a second, and when it was last posed. */
	speed: number;
	last: number;
	/** How much it rides the swell, 0 to 1: 1 (every animal in the sea) keeps its height against the water where it is; 0 holds still, as in the gallery. */
	ride: number;
	/** What its parts are drawn with this frame: see `SWIM`. */
	wave: THREE.Vector4;
	reach: THREE.Vector4;
	flap: THREE.Vector4;
}

const SPRAY = 120;
const GRAVITY = 7;

const DESIGNS = { whale, dolphin, orca, shark, turtle, ray };
type Kind = keyof typeof DESIGNS;

/** The shaders' `swell()` height at a point and a time, with the full chop, before the sea's calm scales it. */
const seaSwell = (x: number, z: number, t: number) => {
	const train = (dx: number, dz: number, length: number, a: number, speed: number) => {
		const l = Math.hypot(dx, dz);
		return a * Math.sin(((2 * Math.PI) / length) * ((dx / l) * x + (dz / l) * z) - speed * t);
	};
	return train(1, 0.35, 46, 0.5, 0.52) + train(0.8, -0.6, 24, 0.22, 0.78) + train(-0.2, 1, 13, 0.085, 1.1);
};

const stock = (scene: TessellateScene) => {
	const material = scene.shader(SWIM, MARKED);
	// Its own uniforms on top of the scene's (the same objects, so the clock and the light still reach it), set for each
	// part of each animal as it is drawn.
	const own = { uLimb: { value: new THREE.Matrix4() }, uFrame: { value: new THREE.Matrix4() }, uWave: { value: new THREE.Vector4() }, uReach: { value: new THREE.Vector4() }, uFlap: { value: new THREE.Vector4() }, uRide: { value: 0 } };
	material.uniforms = { ...material.uniforms, ...own };
	const made = new Map<Kind, Design>();
	let born = 0;
	const all: Animal[] = [];
	return {
		all,
		material,
		/** A new animal of a kind, sized to its real length, hidden until it is posed. */
		spawn(kind: Kind): Animal {
			let design = made.get(kind);
			if (!design) {
				design = DESIGNS[kind]();
				made.set(kind, design);
			}
			const group = new THREE.Group();
			group.add(new THREE.Mesh(design.body, material));
			const limbs = design.limbs.map((part) => {
				const node = new THREE.Mesh(part.geometry, material);
				node.position.set(...part.pivot);
				group.add(node);
				return { node, axis: part.axis, swing: part.swing, lag: part.lag ?? 0, sign: part.sign ?? 1, feather: part.feather ?? 0 };
			});
			group.scale.setScalar(design.length);
			group.rotation.order = "YZX";
			group.visible = false;
			const { swim } = design;
			const animal: Animal = { group, limbs, beat: design.beat, seed: born++ * 1.71, kind, swim, phase: 0, speed: swim.cruise, last: -1, ride: 0, wave: new THREE.Vector4(), reach: new THREE.Vector4(...(swim.reach ?? [0, 0, 0]), 0.5), flap: new THREE.Vector4() };
			animal.phase = animal.seed;
			for (const child of group.children) {
				child.frustumCulled = false;
				child.onBeforeRender = () => {
					own.uLimb.value = child.matrix;
					own.uFrame.value = group.matrixWorld;
					own.uWave.value = animal.wave;
					own.uReach.value = animal.reach;
					own.uFlap.value = animal.flap;
					own.uRide.value = animal.ride;
					material.uniformsNeedUpdate = true;
				};
			}
			scene.adopt(group);
			all.push(animal);
			return animal;
		},
	};
};

/**
 * Points an animal along a heading over the water, nose up or down by `pitch`, rolled by `roll`, and swims it: the
 * beat runs faster the faster it has been going (measured from where it was last posed), and `effort` throws it wider.
 */
const pose = (animal: Animal, time: number, x: number, y: number, z: number, heading: number, pitch = 0, roll = 0, effort = 1) => {
	const { group, swim } = animal;
	const dt = time - animal.last;
	if (dt > 0 && dt < 0.3) {
		const went = Math.hypot(x - group.position.x, y - group.position.y, z - group.position.z) / dt;
		animal.speed += (Math.min(went, swim.cruise * 4) - animal.speed) * (1 - Math.exp(-dt * 2.5));
		// Real fish keep to about the same stride: the beat follows the speed, within what the animal can do.
		animal.phase += Math.PI * 2 * animal.beat * Math.min(2.4, Math.max(0.45, animal.speed / swim.cruise)) * Math.min(dt, 0.1);
	} else if (dt !== 0) animal.speed = swim.cruise;
	animal.last = time;
	group.position.set(x, y, z);
	group.rotation.set(roll, -heading, pitch);
	const { phase } = animal;
	const stroke = Math.min(effort, 1.6);
	for (const part of animal.limbs) {
		const at = phase - part.lag * Math.PI * 2;
		part.node.rotation[part.axis] = part.sign * part.swing * stroke * Math.sin(at);
		if (part.feather) part.node.rotation.z = -part.feather * stroke * Math.cos(at);
	}
	animal.wave.set(phase, swim.bend === "side" ? stroke : 0, swim.bend === "up" ? stroke : 0, swim.wave ?? 0);
	const flap = swim.flap;
	if (flap) animal.flap.set(flap.amount * stroke, flap.root, flap.chord, phase - flap.lag * Math.PI * 2);
};

export const createCreatures = (scene: TessellateScene, hooks: Hooks) => {
	const { spawn, all, material } = stock(scene);
	/** The sea's height at a point, as the last frame drew it: the shaders' `swell()`, all three trains. */
	const { uCalm, uTime } = material.uniforms as Record<string, { value: number } | undefined>;
	const surface = (x: number, z: number) => (uCalm?.value ?? 1) * seaSwell(x, z, uTime?.value ?? 0);
	const still = scene.shader(STILL, FRAGMENT);

	// Spray: thrown up by a blow, a leap or a breach. Each drop is a sliver drawn out along the way it is flying, so a
	// burst reads as streaks of water rather than a handful of balls; the smallest hang as mist and the air slows them.
	const drop = new THREE.OctahedronGeometry(0.02, 0).scale(1, 2.2, 1);
	const pale = new Float32Array(drop.getAttribute("position").count * 3);
	for (let n = 0; n < pale.length; n += 3) pale.set([0.86, 0.94, 0.98], n);
	drop.setAttribute("aTint", new THREE.BufferAttribute(pale, 3));
	drop.deleteAttribute("uv");
	const UP = new THREE.Vector3(0, 1, 0);
	const flying = new THREE.Vector3();
	const spray = Array.from({ length: SPRAY }, () => {
		const mesh = scene.adopt(new THREE.Mesh(drop, still));
		mesh.visible = false;
		return { mesh, vx: 0, vy: 0, vz: 0, size: 1, life: 0 };
	});
	let nextDrop = 0;
	const throwUp = (x: number, y: number, z: number, count: number, up: number, out: number, size = 1) => {
		for (let n = 0; n < count; n++) {
			const d = spray[nextDrop++ % SPRAY];
			if (!d) continue;
			const a = Math.random() * Math.PI * 2;
			const r = Math.sqrt(Math.random()) * out;
			// From the surface where it is, however the swell has it.
			d.mesh.position.set(x + Math.cos(a) * r * 0.1, y + surface(x, z), z + Math.sin(a) * r * 0.1);
			d.mesh.visible = true;
			Object.assign(d, { vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: up * (0.45 + Math.random() * 0.75), size: size * (0.3 + 1.2 * Math.random() ** 2), life: 0 });
		}
	};

	const big = spawn("whale");
	const pod = Array.from({ length: 5 }, () => spawn("dolphin"));
	const orcas = Array.from({ length: 3 }, () => spawn("orca"));
	const sharks = Array.from({ length: 3 }, () => spawn("shark"));
	const turtles = Array.from({ length: 2 }, () => spawn("turtle"));
	const rays = Array.from({ length: 2 }, () => spawn("ray"));
	/**
	 * Turtles and rays each go round a loop of their own: how far round it they are, and, for a turtle, its breathing.
	 * A turtle stays down a minute or so, swims up, lies at the surface with its head out for a few breaths, and dives.
	 */
	const wanderers = [...turtles, ...rays].map((animal, n) => ({ animal, round: n * 1.7, breath: animal.kind === "turtle" ? 12 + n * 17 + Math.random() * 15 : Infinity, up: false }));

	let time = 0;
	/** Fish fed to the pod this session, for when nobody is in the water to say how many it has had. */
	let friends = 0;

	// Every animal here keeps its height against the sea's surface where it is, and rides it: a storm's swell, tens of
	// metres from trough to crest, carries them up and down with the water rather than leaving them in the air or deep
	// under a crest. Heights below are measured from the surface: 0 at it, below 0 under it.
	for (const animal of all) animal.ride = 1;
	/** Whether the eye is under the water. */
	const eyeUnder = () => scene.camera.position.y < surface(scene.camera.position.x, scene.camera.position.z);
	/**
	 * Whether a point whose highest part stands `top` above the sea could be seen from the eye: anything out of the water
	 * can be, and under it only by an eye that is under too, within what the murk lets it see.
	 */
	const seen = (x: number, top: number, z: number) => top > -0.02 || (eyeUnder() && Math.hypot(x - scene.camera.position.x, z - scene.camera.position.z) < MURK);
	const point = new THREE.Vector3();
	/** How high an animal's highest and lowest points stand against the sea where each of them is, as it is posed now: every `every`th point of it. */
	const heights = (animal: Animal, every = 3) => {
		const { group } = animal;
		group.updateMatrixWorld(true);
		let [top, bottom] = [-Infinity, Infinity];
		for (const child of group.children) {
			const position = (child as THREE.Mesh).geometry.getAttribute("position");
			for (let i = 0; i < position.count; i += every) {
				point.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld);
				const high = point.y - (1 - animal.ride) * surface(point.x, point.z);
				top = Math.max(top, high);
				bottom = Math.min(bottom, high);
			}
		}
		return { top, bottom };
	};
	/** Shows or hides an animal, as it is posed now, only if nobody can see it come or go. */
	const showIf = (animal: Animal, want: boolean) => {
		if (animal.group.visible === want) return;
		const { x, z } = animal.group.position;
		if (!seen(x, heights(animal, 4).top, z)) animal.group.visible = want;
	};

	/**
	 * Where the sharks, turtles and rays keep: water of their own, which stays where it is as the town or the colonist
	 * moves about it. Swum or sailed away from, it follows on at a shark's cruise; left far behind, they are met again
	 * further on, out of sight. Put somewhere else at a stroke (a game begun, a place gone to), they are there too.
	 */
	const haunt = { x: 0, z: 0, set: false, wasX: 0, wasZ: 0 };
	const keepUp = (focus: Focus, dt: number) => {
		const moved = Math.hypot(focus.x - haunt.wasX, focus.z - haunt.wasZ);
		Object.assign(haunt, { wasX: focus.x, wasZ: focus.z });
		if (!haunt.set || moved > Math.max(HAUNT.jump, HAUNT.jumpRate * dt)) return void Object.assign(haunt, { x: focus.x, z: focus.z, set: true });
		const [dx, dz] = [focus.x - haunt.x, focus.z - haunt.z];
		const d = Math.hypot(dx, dz);
		if (d > HAUNT.lost && !eyeUnder()) Object.assign(haunt, { x: focus.x + (dx / d) * HAUNT.meet, z: focus.z + (dz / d) * HAUNT.meet });
		else if (d > HAUNT.leash) {
			const step = Math.min(d - HAUNT.leash, HAUNT.follow * dt);
			haunt.x += (dx / d) * step;
			haunt.z += (dz / d) * step;
		}
	};

	// A whale's visit: where it is, where it is heading, when it began and whether it will breach; when it has done
	// with the surface it swims on down, out of sight, before it is gone.
	let whaleVisit: { x: number; z: number; heading: number; start: number; breach: boolean; blown: number; landed: boolean; y: number; pitch: number; roll: number } | null = null;
	let nextWhale = 14 + Math.random() * 20;
	/** For tests: whether the next whale breaches, rather than leaving it to chance. */
	let breachNext: boolean | null = null;
	// A pod's pass: the line it swims and when it began; where each of them is, whether it has been under yet (it is not
	// shown before), whether it is on its way to its place in the line, and whether it has gone.
	let podVisit: {
		x: number;
		z: number;
		heading: number;
		start: number;
		mates: Animal[];
		fast: number;
		air: boolean[];
		attended?: boolean;
		at: { x: number; y: number; z: number; heading: number; under: boolean; joining: boolean; gone: boolean }[];
	} | null = null;
	let nextPod = 45 + Math.random() * 45;
	/** The pod with a swimmer: until when, where each of them is, and whether it has been said. */
	let attend: { until: number; fed: number; at: { x: number; y: number; z: number; heading: number; blew?: number }[] } | null = null;
	/** A shark's hunt: which shark, what it is doing and since when, where it is, how its interest stands, and when it may begin again. */
	/** `round` counts the charges a swimmer has turned in this fight: each comes in faster. `reel` is the shark swinging wide after a blow, before it comes again. */
	const hunt = { mode: "none" as "none" | "circle" | "warn" | "charge" | "reel" | "away", n: 0, since: 0, x: 0, y: 0, z: 0, heading: 0, interest: 0, rest: 0, round: 0 };
	const circling: { x: number; y: number; z: number; heading: number }[] = sharks.map(() => ({ x: 0, y: 0, z: 0, heading: 0 }));
	/** Moves a point toward another at no more than `speed`; returns the heading it moved on, or `was` if it did not. */
	const toward = (p: { x: number; y: number; z: number }, x: number, y: number, z: number, speed: number, dt: number, was: number) => {
		const [dx, dy, dz] = [x - p.x, y - p.y, z - p.z];
		const d = Math.hypot(dx, dy, dz);
		if (d < 1e-4) return was;
		const step = Math.min(d, speed * dt);
		p.x += (dx / d) * step;
		p.y += (dy / d) * step;
		p.z += (dz / d) * step;
		return Math.hypot(dx, dz) > 0.02 ? Math.atan2(dz, dx) : was;
	};
	const guarded = (s: Swimmer) => attend !== null && attend.at.some((mate) => Math.hypot(mate.x - s.x, mate.y - s.y, mate.z - s.z) < POD.guard);

	return {
		/** Moves everything on. `focus` is what the animals keep company with: the town, or the colonist. */
		tick(dt: number, focus: Focus) {
			time += dt;
			const cold = hooks.climate() === "north-swell";
			const warm = hooks.climate() === "lagoon";
			keepUp(focus, dt);

			// Sharks circle in their own water, under the town if that is where it is, deeper and wider the bigger the town.
			const swimmer = hooks.swimmer?.() ?? null;
			sharks.forEach((animal, n) => {
				const r = focus.radius * 0.55 + 1.6 + n * 1.3;
				const turn = n % 2 ? -1 : 1;
				const a = turn * ((time * (0.42 + 0.08 * n)) / Math.max(r, 2) + n * 2.2);
				const spot = circling[n];
				if (spot) Object.assign(spot, { x: haunt.x + r * Math.cos(a), y: -0.7 - n * 0.45 + 0.15 * Math.sin(time * 0.4 + n), z: haunt.z + r * Math.sin(a), heading: a + (turn * Math.PI) / 2 });
				// The one that is hunting has left its round: it is posed below.
				if (spot && !(hunt.mode !== "none" && hunt.n === n)) pose(animal, time, spot.x, spot.y, spot.z, spot.heading);
				showIf(animal, n < (warm ? 3 : 2) || (hunt.mode !== "none" && hunt.n === n));
			});
			// A shark notices a swimmer, circles, closes, and charges: out of the water, in the shallows or among dolphins it gives up.
			{
				const hunter = sharks[hunt.n];
				const home = circling[hunt.n];
				const safe = !swimmer || swimmer.shallow || guarded(swimmer);
				if (hunt.mode === "none") {
					const near = swimmer ? circling.map((spot, n) => ({ n, d: sharks[n]?.group.visible ? Math.hypot(spot.x - swimmer.x, spot.y - swimmer.y, spot.z - swimmer.z) : Infinity })).sort((p, q) => p.d - q.d)[0] : undefined;
					const deep = swimmer ? Math.min(1, Math.max(0, -swimmer.y / 4)) : 0;
					if (swimmer && near && !safe && time > hunt.rest && near.d < SHARK.range + 4 * deep + Math.min(4, swimmer.bait)) {
						hunt.interest += dt * (SHARK.idle + SHARK.deep * deep + (swimmer.under ? SHARK.under : 0) + SHARK.bait * Math.min(SHARK.baitMost, swimmer.bait));
						if (hunt.interest >= 1) {
							const from = circling[near.n];
							Object.assign(hunt, { mode: "circle", round: 0, n: near.n, since: time, interest: 0, x: from?.x ?? 0, y: from?.y ?? 0, z: from?.z ?? 0, heading: from?.heading ?? 0 });
							hooks.shark?.("circling");
						}
					} else hunt.interest = Math.max(0, hunt.interest - dt * 0.02);
				} else if (hunter && home) {
					if (safe && hunt.mode !== "away") {
						const driven = swimmer !== null && !swimmer.shallow;
						Object.assign(hunt, { mode: "away", since: time, rest: time + SHARK.rest });
						hooks.shark?.("gone", driven);
					}
					const t = time - hunt.since;
					let effort = 1.2;
					let pitch = 0;
					let roll = 0;
					if (hunt.mode === "away" || !swimmer) {
						// Back to its round, and into it where it has got to.
						hunt.heading = toward(hunt, home.x, home.y, home.z, 1.8, dt, hunt.heading);
						if (Math.hypot(hunt.x - home.x, hunt.y - home.y, hunt.z - home.z) < 0.05) hunt.mode = "none";
					} else if (hunt.mode === "charge") {
						hunt.heading = toward(hunt, swimmer.x, Math.min(-0.06, swimmer.y), swimmer.z, SHARK.charge * (1 + SHARK.faster * hunt.round), dt, hunt.heading);
						effort = 2.2;
						// The tell: it rolls onto its side as it comes in to bite.
						const off = Math.hypot(hunt.x - swimmer.x, hunt.y - swimmer.y, hunt.z - swimmer.z);
						roll = 1.1 * Math.min(1, Math.max(0, (2.4 - off) / 1.4));
						if (Math.hypot(hunt.x - swimmer.x, hunt.z - swimmer.z) < 0.35 && Math.abs(hunt.y - swimmer.y) < 0.5) {
							Object.assign(hunt, { mode: "away", since: time, rest: time + SHARK.rest });
							throwUp(swimmer.x, 0.05, swimmer.z, 30, 2.2, 1, 1);
							scene.ripple(swimmer.x, swimmer.z, 1.2);
							hooks.bite?.();
						}
					} else if (hunt.mode === "reel") {
						// Turned by a blow: it swings out wide and round, and comes again.
						const a = time * 1.5 + hunt.n;
						hunt.heading = toward(hunt, swimmer.x + 3.4 * Math.cos(a), Math.min(-0.12, swimmer.y - 0.2), swimmer.z + 3.4 * Math.sin(a), 3.4, dt, hunt.heading);
						effort = 1.9;
						if (t > Math.max(1.3, SHARK.reel - 0.3 * hunt.round)) Object.assign(hunt, { mode: "charge", since: time });
					} else {
						// Round the swimmer, drawing in, just under the surface: the tip of its fin cuts the water.
						const closing = hunt.mode === "warn";
						const u = Math.min(1, t / (closing ? SHARK.warn : SHARK.circle));
						const r = closing ? 1.9 - 0.5 * u : 2.8 - 0.9 * u;
						const a = time * (closing ? 1.25 : 0.8) + hunt.n;
						hunt.heading = toward(hunt, swimmer.x + r * Math.cos(a), Math.min(-0.045, swimmer.y - 0.05), swimmer.z + r * Math.sin(a), closing ? 3 : 2.2, dt, hunt.heading);
						effort = closing ? 1.8 : 1.3;
						pitch = 0;
						if (!closing && t > SHARK.circle) {
							Object.assign(hunt, { mode: "warn", since: time });
							hooks.shark?.("closing");
						} else if (closing && t > SHARK.warn) Object.assign(hunt, { mode: "charge", since: time });
					}
					pose(hunter, time, hunt.x, hunt.y, hunt.z, hunt.heading, pitch, roll, effort);
					// A fin through the surface leaves a mark on it.
					if (hunt.y > -0.1 && Math.floor(time * 3) !== Math.floor((time - dt) * 3)) scene.ripple(hunt.x, hunt.z, 0.25);
				} else hunt.mode = "none";
			}
			// Turtles and rays wander the warmer water, a few metres down, at their own pace: a turtle at a metre a second
			// or so, a manta a little faster.
			wanderers.forEach((one, n) => {
				const { animal } = one;
				const turtle = animal.kind === "turtle";
				// A turtle's breath: up over `RISE` seconds, at the surface for `LIE`, and down again over `RISE`.
				const [RISE, LIE] = [8, 6];
				const since = time - one.breath;
				if (since > RISE * 2 + LIE) one.breath = time + 40 + Math.random() * 50;
				const up = since < 0 ? 0 : since < RISE ? smooth(0, RISE, since) : since < RISE + LIE ? 1 : 1 - smooth(RISE + LIE, RISE * 2 + LIE, since);
				const lying = since > RISE && since < RISE + LIE ? 1 : 0;
				const [rx, rz] = [focus.radius + 5 + n * 2.4, focus.radius + 3.5 + n * 1.8];
				const along = Math.hypot(rx * Math.sin(one.round), rz * 1.3 * Math.cos(one.round * 1.3));
				one.round += (dt * animal.swim.cruise * (1 - 0.7 * up)) / Math.max(along, 0.5);
				const a = one.round;
				const [x, z] = [haunt.x + rx * Math.cos(a), haunt.z + rz * Math.sin(a * 1.3)];
				const [dx, dz] = [-rx * Math.sin(a), rz * 1.3 * Math.cos(a * 1.3)];
				const deep = -0.55 - n * 0.3 + 0.2 * Math.sin(time * 0.3 + n);
				// At the surface it lies a little nose-up, so the head is out of the water and the shell awash; going up and
				// down it points the way it goes.
				const y = deep + (-0.012 - deep) * up;
				const climb = since > 0 && since < RISE ? 1 : since > RISE + LIE && since < RISE * 2 + LIE ? -1 : 0;
				const slope = climb * Math.sin(Math.PI * Math.min(1, Math.max(0, (climb > 0 ? since : since - RISE - LIE) / RISE)));
				pose(animal, time, x, y, z, Math.atan2(dz, dx), turtle ? 0.6 * slope + 0.32 * lying * up + 0.08 * Math.sin(time * 0.5 + n) * (1 - up) : 0.08 * Math.sin(time * 0.5 + n), 0, lying ? 0.35 : 1);
				showIf(animal, !cold);
				// Its head breaks the water.
				if (turtle && !one.up && up > 0.97 && animal.group.visible) scene.ripple(x, z, 0.18);
				one.up = up > 0.97;
			});

			// A whale, far off: it rolls its back out of the water a few times, blows, and now and then breaches. Not where a
			// diver could see it come: it comes another time.
			if (!whaleVisit && time > nextWhale) {
				const a = Math.random() * Math.PI * 2;
				const d = focus.radius + 10 + Math.random() * 14;
				const [x, z] = [focus.x + d * Math.cos(a), focus.z + d * Math.sin(a)];
				if (seen(x, WHALE.deep + big.group.scale.x / 2, z)) nextWhale = time + 5;
				else {
					whaleVisit = { x, z, heading: a + Math.PI / 2 + (Math.random() - 0.5), start: time, breach: breachNext ?? Math.random() < 0.4, blown: -1, landed: false, y: WHALE.deep, pitch: 0, roll: 0 };
					breachNext = null;
					hooks.whale?.();
				}
			}
			if (whaleVisit) {
				const v = whaleVisit;
				const t = time - v.start;
				const roll = Math.floor(t / WHALE.each);
				const u = (t % WHALE.each) / WHALE.each;
				const [fx, fz] = [Math.cos(v.heading), Math.sin(v.heading)];
				// At a humpback's cruise, a few metres a second.
				const [x, z] = [v.x + fx * t * 0.3, v.z + fz * t * 0.3];
				const last = roll === WHALE.rolls - 1 && v.breach;
				if (roll >= WHALE.rolls) {
					// Done with the surface: on and down, and gone once it is out of anybody's sight.
					v.y = Math.max(-3, v.y - dt * 0.12);
					v.pitch += (-0.12 - v.pitch) * (1 - Math.exp(-dt));
					v.roll += (0 - v.roll) * (1 - Math.exp(-dt));
					pose(big, time, x, v.y, z, v.heading, v.pitch, v.roll, 1);
					showIf(big, false);
					if (!big.group.visible || t > WHALE.each * WHALE.rolls + 90) {
						big.group.visible = false;
						whaleVisit = null;
						nextWhale = time + (cold ? 30 : 55) + Math.random() * 45;
					}
				} else {
					// A roll comes up from below, shows the back, blows, and dives: the flukes come up as the head goes down, and
					// go under after it. A breach throws most of it clear and falls back on its side, and it dives from there.
					const [y, pitch] = last ? breaching(u) : rolling(u);
					const s = Math.min(1, Math.max(0, (u - 0.18) / 0.4));
					const side = last ? 1.1 * smooth(0, 0.3, s) * (1 - smooth(0.62, 0.95, u)) : 0;
					Object.assign(v, { y, pitch, roll: side });
					pose(big, time, x, y, z, v.heading, pitch, side, last ? 0.3 + 0.7 * smooth(0.6, 0.8, u) : 1);
					showIf(big, true);
					if (!last && v.blown < roll && u > 0.3) {
						v.blown = roll;
						// The blow, from the blowhole a quarter of the way back from the snout: a bushy column some 3 m high.
						throwUp(x + fx * 0.3, 0.05, z + fz * 0.3, 24, 2.3, 0.16, 0.8);
						scene.ripple(x + fx * 0.3, z + fz * 0.3, 0.35);
					}
					if (last && !v.landed && u > 0.46) {
						v.landed = true;
						throwUp(x, 0.1, z, 70, 3.2, 1.4, 1.3);
						scene.ripple(x, z, 1.3);
						scene.ripple(x + fx * 0.45, z + fz * 0.45, 0.9);
						hooks.splash?.(1.4);
					}
				}
			}

			// A pod comes by close: dolphins leaping in turn, or orcas rolling their fins through the surface. It comes from
			// out of sight: not while a diver could see it come.
			if (!podVisit && time > nextPod) {
				const a = Math.random() * Math.PI * 2;
				const d = focus.radius + 2 + Math.random() * 2.5;
				const heading = a + Math.PI / 2;
				const mates = cold ? orcas : pod.slice(0, 3 + Math.floor(Math.random() * 3));
				// It starts astern of where it will pass, and swims the tangent.
				const [x, z] = [focus.x + d * Math.cos(a) - Math.cos(heading) * 13, focus.z + d * Math.sin(a) - Math.sin(heading) * 13];
				if (seen(x, -0.1, z)) nextPod = time + 1;
				else {
					podVisit = { x, z, heading, start: time, mates, fast: cold ? 1.5 : 2.1, air: mates.map(() => false), at: mates.map(() => ({ x, y: -0.3, z, heading, under: false, joining: false, gone: false })) };
					hooks.dolphin?.();
				}
			}
			// With someone in the water the pod turns aside to them, and stays a while: each from where it is.
			if (podVisit && !attend && !podVisit.attended && swimmer && !swimmer.shallow) {
				const v = podVisit;
				v.attended = true;
				const at = v.at.map((p) => ({ x: p.x, y: Math.min(p.y, -0.05), z: p.z, heading: p.heading }));
				attend = { until: time + POD.stay, fed: 0, at };
				hooks.pod?.("came");
			}
			if (podVisit && attend) {
				const v = podVisit;
				const stay = attend;
				if (!swimmer || (time > stay.until && !swimmer.held)) {
					// Off again, on from where the leader is, the way it is heading: each swims to its place in the line from
					// where it is.
					const lead = stay.at[0] ?? { x: v.x, z: v.z, heading: v.heading };
					Object.assign(v, { x: lead.x, z: lead.z, heading: lead.heading, start: time - (26 / v.fast + 2 - 7) });
					v.x -= Math.cos(v.heading) * (time - v.start) * v.fast;
					v.z -= Math.sin(v.heading) * (time - v.start) * v.fast;
					v.at.forEach((p, n) => {
						const mate = stay.at[n];
						if (mate) Object.assign(p, { x: mate.x, y: mate.y, z: mate.z, heading: mate.heading, under: true, joining: true });
					});
					attend = null;
					hooks.pod?.("left");
				} else {
					v.mates.forEach((animal, n) => {
						const mate = stay.at[n];
						if (!mate) return;
						const a = time * 0.9 + (n * Math.PI * 2) / v.mates.length;
						const r = 0.5 + 0.16 * n;
						// The one whose fin is held swims just ahead, the way it is towing; the rest keep a ring round the swimmer.
						const towing = swimmer.held && n === 0;
						// Each comes up to breathe every quarter minute or so, its back just breaking the water for a breath.
						const cycle = (time + n * 5.3) / 16;
						const breathe = towing ? 0 : Math.sin(Math.PI * Math.min(1, (cycle % 1) / 0.16)) ** 2;
						const [gx, gy, gz] = towing ? [swimmer.x + swimmer.hx * 0.22, Math.min(-0.06, swimmer.y), swimmer.z + swimmer.hz * 0.22] : [swimmer.x + r * Math.cos(a), Math.min(-0.12, swimmer.y + 0.15 * Math.sin(time * 0.7 + n)), swimmer.z + r * Math.sin(a)];
						const was = mate.y;
						mate.heading = toward(mate, gx, gy + (-0.02 - gy) * breathe, gz, towing ? 6 : 3.4, dt, mate.heading);
						if (towing) mate.heading = Math.atan2(swimmer.hz, swimmer.hx);
						if (!towing && breathe > 0.9 && mate.blew !== Math.floor(cycle)) {
							mate.blew = Math.floor(cycle);
							scene.ripple(mate.x, mate.z, cold ? 0.3 : 0.18);
							throwUp(mate.x, 0.03, mate.z, cold ? 10 : 5, cold ? 1.4 : 1, 0.08, cold ? 0.5 : 0.35);
						}
						// Nose up as it rises, down as it goes under again.
						const rising = dt > 0 ? (mate.y - was) / dt : 0;
						pose(animal, time, mate.x, mate.y, mate.z, mate.heading, Math.max(-0.4, Math.min(0.4, rising * 1.2)), 0, 1.2);
						const p = v.at[n];
						if (p) Object.assign(p, { x: mate.x, y: mate.y, z: mate.z, heading: mate.heading });
						showIf(animal, true);
					});
				}
			} else if (podVisit) {
				const v = podVisit;
				const t = time - v.start;
				const [fx, fz] = [Math.cos(v.heading), Math.sin(v.heading)];
				const over = t > 26 / v.fast + 2;
				v.mates.forEach((animal, n) => {
					const p = v.at[n];
					if (!p || p.gone) return;
					const along = t * v.fast - n * 0.55;
					const side = (n % 2 ? 1 : -1) * (0.3 + 0.28 * n);
					const [x, z] = [v.x + fx * along - fz * side, v.z + fz * along + fx * side];
					// Each leaps on its own beat, up and over in an arc and then under for a while, the first leap a little after
					// the one ahead of it. Once the pass is over they leap no more, and go on under.
					const beat = cold ? 4.6 : 2.3;
					const late = t - n * 0.62;
					const u = (((late % beat) + beat) % beat) / beat;
					const up = cold ? 0.42 : 0.36;
					const inAir = late > 0 && u < up && !(over && !v.air[n]);
					const s = u / up;
					const arc = inAir ? Math.sin(Math.PI * s) : 0;
					// A dolphin clears the water by a body length or so; an orca only rolls its back and fin out.
					let y = over && !inAir ? (cold ? -0.4 : -0.3) : cold ? -0.28 + 0.3 * arc : -0.1 + 0.32 * arc;
					let pitch = inAir ? (cold ? 0.35 : 0.85) * Math.cos(Math.PI * s) : 0;
					let heading = v.heading;
					if (p.joining) {
						// Back from the swimmer, to its place in the line: faster than the line goes, until it is there.
						heading = toward(p, x, y, z, v.fast * 1.7, dt, p.heading);
						[y, pitch] = [p.y, 0];
						if (Math.hypot(p.x - x, p.y - y, p.z - z) < 0.05) p.joining = false;
					} else {
						const was = p.y;
						Object.assign(p, { x, z, heading });
						p.y = over && !inAir ? was + (y - was) * (1 - Math.exp(-dt * 2)) : y;
						y = p.y;
					}
					pose(animal, time, p.x, y, p.z, heading, pitch, 0, inAir ? 0.4 : 1.4);
					p.heading = heading;
					if (!inAir) p.under = true;
					// Not shown until it has been under once (it comes from out of sight), and gone once it is out of sight after.
					if (over) {
						showIf(animal, false);
						if (!animal.group.visible) p.gone = true;
					} else if (p.under) showIf(animal, true);
					if (inAir !== v.air[n]) {
						v.air[n] = inAir;
						if (!animal.group.visible) return;
						scene.ripple(x, z, cold ? 0.45 : 0.25);
						if (!cold) throwUp(x, 0.02, z, 8, 1.1, 0.3, 0.55);
						// An orca blows as its back comes up: a bushy puff a couple of metres high, from the blowhole ahead of the fin.
						else if (inAir) throwUp(x + fx * 0.17, 0.04, z + fz * 0.17, 12, 1.5, 0.1, 0.55);
						if (!inAir && n === 0) hooks.splash?.(0.35);
					}
				});
				if (v.at.every((p) => p.gone) || t > 26 / v.fast + 2 + 60) {
					for (const animal of v.mates) animal.group.visible = false;
					podVisit = null;
					// A pod that has been fed comes back sooner.
					nextPod = time + ((warm ? 80 : 130) + Math.random() * 80) * Math.max(POD.soonest, 1 / (1 + POD.sooner * (swimmer?.friends ?? friends)));
				}
			}
			for (const d of spray) {
				if (!d.mesh.visible) continue;
				d.life += dt;
				d.vy -= GRAVITY * dt;
				// Fine drops are held back by the air; heavy ones fly on.
				const drag = Math.exp(-dt * Math.max(0, 1.1 - d.size) * 1.6);
				d.vx *= drag;
				d.vz *= drag;
				if (d.vy > 0) d.vy *= drag;
				d.mesh.position.x += d.vx * dt;
				d.mesh.position.y += d.vy * dt;
				d.mesh.position.z += d.vz * dt;
				const speed = Math.hypot(d.vx, d.vy, d.vz);
				const girth = d.size * Math.max(0.2, 1 - d.life * 0.5);
				// Drawn out along its flight: a streak when fast, a bead as it slows at the top.
				d.mesh.scale.set(girth, girth * (0.45 + Math.min(speed * 0.5, 1.6)), girth);
				if (speed > 1e-3) d.mesh.quaternion.setFromUnitVectors(UP, flying.set(d.vx / speed, d.vy / speed, d.vz / speed));
				if (d.mesh.position.y < surface(d.mesh.position.x, d.mesh.position.z) - 0.03) d.mesh.visible = false;
			}
		},
		/** For tests: bring a whale (one that breaches, or not, if it is said) and a pod on now, and send the turtles up to breathe. */
		hurry(breach?: boolean) {
			breachNext = breach ?? null;
			nextWhale = 0;
			nextPod = 0;
			for (const one of wanderers) if (one.animal.kind === "turtle") one.breath = Math.min(one.breath, time);
		},
		/** For tests: the nearest shark takes an interest in the swimmer at once; and the pod comes now. */
		testShark() {
			hunt.rest = 0;
			hunt.interest = 1;
		},
		testPod() {
			nextPod = 0;
		},
		/** How the pod stands to the swimmer: whether it is with them, how far the nearest of it is, and what it is. */
		/** The kinds of animal in sight within `reach` of a point. */
		sighted: (x: number, y: number, z: number, reach: number) => [...new Set(all.filter((a) => a.group.visible && Math.hypot(a.group.position.x - x, a.group.position.y + a.ride * surface(a.group.position.x, a.group.position.z) - y, a.group.position.z - z) <= reach).map((a) => a.kind))],
		pod() {
			const s = hooks.swimmer?.() ?? null;
			const far = attend && s ? Math.min(...attend.at.map((mate) => Math.hypot(mate.x - s.x, mate.y - s.y, mate.z - s.z))) : Infinity;
			return { with: attend !== null, far, guards: s !== null && guarded(s), left: attend ? Math.max(0, attend.until - time) : 0, kind: hooks.climate() === "north-swell" ? "orca" : "dolphin" };
		},
		/** A fish for the pod: it stays longer. False if it is not with the swimmer. */
		feed() {
			if (!attend) return false;
			const more = Math.min(POD.fed, POD.fedMost - attend.fed);
			attend.fed += more;
			attend.until += more;
			friends++;
			return true;
		},
		/** The shark's hunt, for the readout and for tests. */
		hunt: () => ({ mode: hunt.mode, interest: hunt.interest, rest: Math.max(0, hunt.rest - time), x: hunt.x, y: hunt.y, z: hunt.z, since: time - hunt.since, round: hunt.round, speed: SHARK.charge * (1 + SHARK.faster * hunt.round) }),
		/** A blow has turned the charging shark. `final` sends it away for `rest` seconds; otherwise it swings wide and comes again, faster. False if it was not charging. */
		parry(final: boolean, rest: number = SHARK.rest) {
			if (hunt.mode !== "charge") return false;
			if (final) Object.assign(hunt, { mode: "away", since: time, rest: time + rest, interest: 0 });
			else Object.assign(hunt, { mode: "reel", since: time, round: hunt.round + 1 });
			throwUp(hunt.x, Math.min(0.02, hunt.y + 0.1), hunt.z, 14, 1.6, 0.8, 0.8);
			return true;
		},
		/** The pod is called: it comes by now. */
		summon() {
			nextPod = 0;
		},
		/** Sends the hunting shark off and the pod on its way: the swimmer has been taken out of the water. */
		calm() {
			if (hunt.mode !== "none" && hunt.mode !== "away") Object.assign(hunt, { mode: "away", since: time, rest: time + SHARK.rest });
			hunt.interest = 0;
		},
		/**
		 * For tests: every animal as it is drawn now, with how high its highest and lowest points stand above the sea's
		 * surface where each of them is (below 0, under it).
		 */
		/** For tests: the sea's height at a point, as the last frame drew it. */
		sea: surface,
		census: () =>
			all.map((animal) => {
				const { x, y, z } = animal.group.position;
				return { kind: animal.kind, shown: animal.group.visible, x, y, z, pitch: animal.group.rotation.z, ...heights(animal), sea: surface(x, z) };
			}),
		debug: () => ({ whale: whaleVisit && { x: whaleVisit.x, z: whaleVisit.z }, pod: podVisit && { x: podVisit.x, z: podVisit.z, n: podVisit.mates.length, attending: attend !== null, until: attend ? attend.until - time : 0, mates: attend?.at.map((mate) => ({ x: mate.x, y: mate.y, z: mate.z })) }, nextPod: nextPod - time, sharks: sharks.filter((a) => a.group.visible).length, hunt: { ...hunt, rest: hunt.rest - time } }),
	};
};

/** For the gallery: one of each animal held above the water in a row, swimming on the spot; or only the kinds named. */
export const createZoo = (scene: TessellateScene, only?: readonly string[]) => {
	const { spawn } = stock(scene);
	const kinds = (Object.keys(DESIGNS) as Kind[]).filter((kind) => !only?.length || only.includes(kind));
	const animals = kinds.map((kind) => spawn(kind));
	let x = 0;
	const spots = animals.map((animal) => {
		const length = animal.group.scale.x;
		const at = x + length / 2;
		x += length + 0.3;
		return at;
	});
	// With only some, the first stands in the middle.
	const middle = only?.length ? (spots[0] ?? 0) : x / 2;
	return {
		animals,
		width: x,
		/** `roll` lays every animal over on its side by that much, to look at what a roll shows. */
		tick(time: number, turn = 0, roll = 0) {
			animals.forEach((animal, n) => {
				animal.group.visible = true;
				// On the spot, at its cruising beat: held to the clock, so a held clock holds the beat where it is.
				animal.phase = time * animal.beat * Math.PI * 2 + animal.seed;
				animal.last = time;
				pose(animal, time, (spots[n] ?? 0) - middle, 1.2, 0, turn, 0, roll);
			});
		},
	};
};
