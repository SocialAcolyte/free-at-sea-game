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
}
interface Design {
	body: Geo;
	limbs: Limb[];
	/** Length in the water, nose to tail. */
	length: number;
	/** Beats a second when cruising. */
	beat: number;
}
const fixed = (parts: Geo[]) => mergeGeometries(parts);
const limb = (parts: Geo[], pivot: readonly [number, number, number], axis: Limb["axis"], swing: number, lag = 0, sign = 1): Limb => ({
	// Parts are drawn about their own joint: the pivot is where that joint sits on the body.
	geometry: mergeGeometries(parts),
	pivot,
	axis,
	swing,
	lag,
	sign,
});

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
		length: 0.85,
		beat: 1.7,
		body: fixed([
			tinted(body, skin),
			tinted(blade(DORSAL, 0.02).translate(0.02, 0.098, 0), CAPE),
			...pair((s) => tinted(flat(FLIPPER.map(([x, z]) => [x, z * s] as const), 0.016).rotateX(0.6 * s).translate(0.2, -0.055, 0.075 * s), FLANK)),
			...pair((s) => tinted(orb(0.011, 0.335, 0.012, 0.062 * s), EYE)),
			// The line of the mouth.
			...pair((s) => tinted(orb(0.05, 0.42, -0.012, 0.022 * s, 1, 0.07, 0.25), [0.12, 0.15, 0.2])),
		]),
		limbs: [limb(flukes(0.72, CAPE, 0.016), [-0.455, 0, 0], "z", 0.5, 0.25)],
	};
};

const orca = (): Design => {
	const [BLACK, WHITE, GREY]: [Rgb, Rgb, Rgb] = [
		[0.045, 0.05, 0.065],
		[0.95, 0.95, 0.93],
		[0.5, 0.53, 0.57],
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
	);
	// Black, with the white of the belly sweeping up the flank behind the fin, a grey saddle, and the eye patch.
	const skin = (x: number, y: number): Rgb => {
		const v = y / 0.14;
		const sweep = -0.42 + 0.5 * smooth(-0.02, -0.26, x) * smooth(-0.44, -0.3, x);
		let c = mix(WHITE, BLACK, smooth(sweep - 0.06, sweep + 0.06, v));
		const saddle = smooth(0.5, 0.75, v) * smooth(-0.2, -0.1, x) * smooth(0.02, -0.06, x);
		c = mix(c, GREY, saddle * 0.8);
		return c;
	};
	const DORSAL = [
		[0.09, 0],
		[0.05, 0.12],
		[0.0, 0.25],
		[-0.04, 0.3],
		[-0.06, 0.26],
		[-0.065, 0.12],
		[-0.08, 0],
	] as const;
	const PADDLE = [
		[0.04, 0],
		[0.03, 0.06],
		[-0.03, 0.14],
		[-0.09, 0.15],
		[-0.11, 0.09],
		[-0.07, 0],
	] as const;
	return {
		length: 1.6,
		beat: 1.1,
		body: fixed([
			tinted(body, skin),
			tinted(blade(DORSAL, 0.024).translate(0.06, 0.13, 0), BLACK),
			...pair((s) => tinted(flat(PADDLE.map(([x, z]) => [x, z * s] as const), 0.02).rotateX(0.55 * s).translate(0.22, -0.08, 0.1 * s), BLACK)),
			...pair((s) => tinted(orb(0.03, 0.36, 0.04, 0.094 * s, 1.5, 0.75, 0.3), WHITE)),
			...pair((s) => tinted(orb(0.008, 0.39, 0.022, 0.1 * s), EYE)),
		]),
		limbs: [limb(flukes(0.95, BLACK, 0.02), [-0.455, 0, 0], "z", 0.42, 0.25)],
	};
};

const whale = (): Design => {
	const [BACK, BELLY, PALE]: [Rgb, Rgb, Rgb] = [
		[0.13, 0.17, 0.23],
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
	const knobs: Geo[] = [];
	for (let n = 0; n < 9; n++) {
		const [x, z] = [0.475 - 0.024 * (n % 5) - 0.01 * Math.floor(n / 5), (n % 2 ? 1 : -1) * (0.012 + 0.014 * (n % 3))];
		knobs.push(tinted(orb(0.0075, x, 0.024 + 0.05 * (0.5 - x) * 2.4, z), [0.26, 0.3, 0.36]));
	}
	return {
		length: 3.8,
		beat: 0.32,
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
				0.38,
				0.25,
			),
			...([1, -1] as const).map((s) =>
				limb([tinted(flat(FLIPPER.map(([x, z]) => [x, z * s] as const), 0.014).rotateY(-0.45 * s).rotateX(0.5 * s), (_x, y) => (y < -0.06 ? PALE : [0.3, 0.34, 0.4]))], [0.19, -0.075, 0.085 * s], "x", 0.22, 0.5, s),
			),
		],
	};
};

const shark = (): Design => {
	const [BACK, BELLY]: [Rgb, Rgb] = [
		[0.24, 0.29, 0.35],
		[0.93, 0.93, 0.91],
	];
	const body = turned(
		[
			[-0.42, 0.02],
			[-0.34, 0.034],
			[-0.2, 0.066],
			[-0.02, 0.1],
			[0.16, 0.112],
			[0.3, 0.096],
			[0.4, 0.066],
			[0.46, 0.036],
			[0.5, 0.01],
		],
		1,
		0.82,
	);
	// A great white: the grey of the back meets the white of the belly along a hard ragged line.
	const skin = countershade(BACK, BELLY, 0.11, -0.12, 0.05, (x, y, _z, base) => (y / 0.11 > -0.12 ? base : mix(base, BELLY, 1)));
	const DORSAL = [
		[0.1, 0],
		[0.03, 0.09],
		[-0.035, 0.165],
		[-0.055, 0.16],
		[-0.05, 0.06],
		[-0.075, 0],
	] as const;
	const SMALL = [
		[0.03, 0],
		[-0.015, 0.035],
		[-0.03, 0.03],
		[-0.03, 0],
	] as const;
	const PECTORAL = [
		[0.05, 0],
		[0.02, 0.07],
		[-0.07, 0.19],
		[-0.1, 0.2],
		[-0.085, 0.1],
		[-0.06, 0],
	] as const;
	// The tail stands upright, a crescent with the upper lobe the longer.
	const CAUDAL = [
		[0.03, 0],
		[-0.03, 0.09],
		[-0.1, 0.19],
		[-0.14, 0.215],
		[-0.105, 0.11],
		[-0.075, 0.03],
		[-0.085, -0.05],
		[-0.115, -0.13],
		[-0.09, -0.14],
		[-0.03, -0.07],
		[0.03, -0.02],
	] as const;
	return {
		length: 1.25,
		beat: 0.9,
		body: fixed([
			tinted(body, skin),
			tinted(blade(DORSAL, 0.02).translate(0.07, 0.1, 0), BACK),
			tinted(blade(SMALL, 0.012).translate(-0.24, 0.056, 0), BACK),
			tinted(blade(SMALL.map(([x, y]) => [x, -y] as const).reverse(), 0.012).translate(-0.22, -0.054, 0), BELLY),
			...pair((s) => tinted(flat(PECTORAL.map(([x, z]) => [x, z * s] as const), 0.016).rotateX(0.5 * s).translate(0.2, -0.06, 0.07 * s), (_x, y) => (y > -0.09 ? BACK : BELLY))),
			...pair((s) => tinted(flat(SMALL.map(([x, z]) => [x, z * 1.6 * s] as const), 0.01).rotateX(0.7 * s).translate(-0.08, -0.08, 0.04 * s), BELLY)),
			// Gill slits, the eye and the mouth.
			...[0, 1, 2, 3, 4].flatMap((n) => pair((s) => tinted(orb(0.03, 0.26 - n * 0.02, 0.0, 0.079 * s, 0.07, 1, 0.12), [0.16, 0.19, 0.22]))),
			...pair((s) => tinted(orb(0.009, 0.405, 0.018, 0.05 * s), EYE)),
			tinted(orb(0.04, 0.4, -0.05, 0, 1, 0.1, 0.85), [0.2, 0.1, 0.1]),
		]),
		limbs: [limb([tinted(blade(CAUDAL, 0.016), BACK)], [-0.415, 0, 0], "y", 0.5, 0.25)],
	};
};

const turtle = (): Design => {
	const [SHELL, SEAM, SKIN, UNDER]: [Rgb, Rgb, Rgb, Rgb] = [
		[0.17, 0.22, 0.14],
		[0.07, 0.09, 0.07],
		[0.3, 0.4, 0.3],
		[0.8, 0.78, 0.6],
	];
	// The carapace: a low dome, plated, the seams between the scutes darker.
	const dome = new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.34, 0.74);
	dome.computeVertexNormals();
	const plates = (x: number, y: number, z: number): Rgb => {
		const [u, v] = [x * 7, z * 7 + (Math.floor(x * 7) % 2 ? 0.5 : 0)];
		const seam = Math.min(Math.abs(u - Math.round(u)), Math.abs(v - Math.round(v)));
		return mix(SEAM, mix(SHELL, [0.3, 0.34, 0.2], y / 0.17), smooth(0.03, 0.12, seam));
	};
	const FRONT = [
		[0.06, 0],
		[0.08, 0.08],
		[0.02, 0.22],
		[-0.06, 0.3],
		[-0.1, 0.28],
		[-0.07, 0.14],
		[-0.06, 0],
	] as const;
	const BACKF = [
		[0.04, 0],
		[0.0, 0.1],
		[-0.07, 0.15],
		[-0.1, 0.12],
		[-0.06, 0],
	] as const;
	const spotted = (x: number, _y: number, z: number): Rgb => (Math.sin(x * 90) * Math.sin(z * 90) > 0.35 ? [0.5, 0.56, 0.4] : SKIN);
	return {
		length: 0.55,
		beat: 0.55,
		body: fixed([
			tinted(dome, plates),
			tinted(orb(0.5, 0, -0.01, 0, 0.84, 0.1, 0.68), UNDER),
			tinted(orb(0.09, 0.5, 0.03, 0, 1.25, 0.85, 0.9), spotted),
			tinted(orb(0.03, 0.6, 0.02, 0, 1.2, 0.8, 0.9), SKIN),
			...pair((s) => tinted(orb(0.012, 0.55, 0.06, 0.06 * s), EYE)),
			tinted(orb(0.03, -0.47, 0.0, 0, 1.6, 0.5, 0.6), SKIN),
		]),
		limbs: [
			...([1, -1] as const).map((s) => limb([tinted(flat(FRONT.map(([x, z]) => [x, z * s] as const), 0.02), spotted)], [0.3, 0.0, 0.26 * s], "x", 0.55, 0, s)),
			...([1, -1] as const).map((s) => limb([tinted(flat(BACKF.map(([x, z]) => [x, z * s] as const), 0.016), spotted)], [-0.32, 0.0, 0.2 * s], "x", 0.25, 0.5, s)),
		],
	};
};

const ray = (): Design => {
	const [BACK, BELLY]: [Rgb, Rgb] = [
		[0.1, 0.12, 0.16],
		[0.93, 0.93, 0.92],
	];
	/** One wing of a manta, root at z = 0, tip out along `side`: a lifting shape that thins and sweeps to a point. */
	const wing = (side: 1 | -1): Geo => {
		const [span, chord] = [18, 10];
		const position: number[] = [];
		const index: number[] = [];
		const at = (u: number, v: number, top: boolean) => {
			const c = 0.52 * (1 - u ** 1.6) + 0.02;
			const lead = 0.2 - 0.3 * u ** 1.3;
			const thick = 0.07 * (1 - u) ** 1.2 * Math.sin(Math.PI * v) ** 0.7;
			return [lead - c * v, (top ? thick : -thick * 0.6) - 0.05 * u * u, 0.5 * u * side] as const;
		};
		for (const top of [true, false]) {
			const start = position.length / 3;
			for (let i = 0; i <= span; i++) for (let j = 0; j <= chord; j++) position.push(...at(i / span, j / chord, top));
			for (let i = 0; i < span; i++) {
				for (let j = 0; j < chord; j++) {
					const a = start + i * (chord + 1) + j;
					const quad = [a, a + chord + 1, a + 1, a + 1, a + chord + 1, a + chord + 2];
					index.push(...(top === (side === 1) ? quad : quad.reverse()));
				}
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
		g.setIndex(index);
		g.computeVertexNormals();
		return g;
	};
	// Black above with pale shoulder flashes; white below.
	const hide = (x: number, y: number, z: number): Rgb => {
		if (y < -0.012 - 0.05 * (z * 2) ** 2) return BELLY;
		const flash = smooth(0.1, 0.02, Math.abs(Math.abs(z) - 0.12)) * smooth(0.0, 0.1, x);
		return mix(BACK, [0.6, 0.63, 0.66], flash * 0.7);
	};
	const HORN = [
		[0, 0],
		[0.1, 0.0],
		[0.13, 0.025],
		[0.02, 0.05],
	] as const;
	return {
		length: 1.7,
		beat: 0.45,
		body: fixed([
			tinted(orb(0.5, 0.0, 0.0, 0, 0.5, 0.11, 0.22), hide),
			...pair((s) => tinted(flat(HORN.map(([x, z]) => [x, z * s] as const), 0.02).translate(0.2, -0.01, 0.07 * s), BACK)),
			...pair((s) => tinted(orb(0.012, 0.19, 0.012, 0.115 * s), EYE)),
			tinted(new THREE.CylinderGeometry(0.008, 0.002, 0.55, 5).rotateZ(Math.PI / 2).translate(-0.56, 0.0, 0), BACK),
			tinted(blade([[0.03, 0], [-0.01, 0.04], [-0.03, 0]] as const, 0.01).translate(-0.3, 0.02, 0), BACK),
		]),
		limbs: ([1, -1] as const).map((s) => limb([tinted(wing(s), hide)], [0, 0, 0], "x", 0.42, 0, -s)),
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
}

/** A living animal in the scene: its group, and its limbs to beat. */
interface Animal {
	group: THREE.Group;
	limbs: { node: THREE.Object3D; axis: Limb["axis"]; swing: number; lag: number; sign: number }[];
	beat: number;
	seed: number;
}

const SPRAY = 120;
const GRAVITY = 7;

const DESIGNS = { whale, dolphin, orca, shark, turtle, ray };
type Kind = keyof typeof DESIGNS;

const stock = (scene: TessellateScene) => {
	const material = scene.shader(STILL, FRAGMENT);
	const made = new Map<Kind, Design>();
	let born = 0;
	return {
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
				return { node, axis: part.axis, swing: part.swing, lag: part.lag ?? 0, sign: part.sign ?? 1 };
			});
			group.scale.setScalar(design.length);
			group.rotation.order = "YZX";
			group.visible = false;
			for (const child of group.children) child.frustumCulled = false;
			scene.adopt(group);
			return { group, limbs, beat: design.beat, seed: born++ * 1.71 };
		},
	};
};

/** Points an animal along a heading over the water, nose up or down by `pitch`, rolled by `roll`, and beats its limbs. */
const pose = (animal: Animal, time: number, x: number, y: number, z: number, heading: number, pitch = 0, roll = 0, effort = 1) => {
	animal.group.position.set(x, y, z);
	const phase = time * animal.beat * Math.PI * 2 + animal.seed;
	for (const part of animal.limbs) part.node.rotation[part.axis] = part.sign * part.swing * effort * Math.sin(phase - part.lag * Math.PI * 2);
	// The body answers the tail a little, so it swims rather than slides.
	const sway = animal.limbs[0]?.axis === "y" ? 0.09 * effort * Math.sin(phase) : 0;
	const nod = animal.limbs[0]?.axis === "z" ? 0.05 * effort * Math.sin(phase) : 0;
	animal.group.rotation.set(roll, -heading + sway, pitch + nod);
};

export const createCreatures = (scene: TessellateScene, hooks: Hooks) => {
	const { material, spawn } = stock(scene);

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
		const mesh = scene.adopt(new THREE.Mesh(drop, material));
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
			d.mesh.position.set(x + Math.cos(a) * r * 0.1, y, z + Math.sin(a) * r * 0.1);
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

	let time = 0;
	// A whale's visit: where it is, where it is heading, when it began and whether it will breach.
	let whaleVisit: { x: number; z: number; heading: number; start: number; breach: boolean; blown: number; landed: boolean } | null = null;
	let nextWhale = 14 + Math.random() * 20;
	// A pod's pass: the line it swims and when it began.
	let podVisit: { x: number; z: number; heading: number; start: number; mates: Animal[]; fast: number; air: boolean[] } | null = null;
	let nextPod = 6 + Math.random() * 10;

	return {
		/** Moves everything on. `focus` is what the animals keep company with: the town, or the colonist. */
		tick(dt: number, focus: Focus) {
			time += dt;
			const cold = hooks.climate() === "north-swell";
			const warm = hooks.climate() === "lagoon";

			// Sharks circle under the town, deeper and wider the bigger it is.
			sharks.forEach((animal, n) => {
				animal.group.visible = n < (warm ? 3 : 2);
				const r = focus.radius * 0.55 + 1.6 + n * 1.3;
				const turn = n % 2 ? -1 : 1;
				const a = turn * ((time * (0.42 + 0.08 * n)) / Math.max(r, 2) + n * 2.2);
				pose(animal, time, focus.x + r * Math.cos(a), -1.5 - n * 0.6 + 0.2 * Math.sin(time * 0.4 + n), focus.z + r * Math.sin(a), a + (turn * Math.PI) / 2);
			});
			// Turtles and rays wander the warmer water, well down.
			[...turtles, ...rays].forEach((animal, n) => {
				animal.group.visible = !cold;
				const [rx, rz, w] = [focus.radius + 5 + n * 2.4, focus.radius + 3.5 + n * 1.8, 0.035 + n * 0.008];
				const a = time * w + n * 1.7;
				const [x, z] = [focus.x + rx * Math.cos(a), focus.z + rz * Math.sin(a * 1.3)];
				const [dx, dz] = [-rx * Math.sin(a), rz * 1.3 * Math.cos(a * 1.3)];
				pose(animal, time, x, -2.6 - n * 0.5 + 0.4 * Math.sin(time * 0.3 + n), z, Math.atan2(dz, dx), 0.08 * Math.sin(time * 0.5 + n));
			});

			// A whale, far off: it rolls its back out of the water a few times, blows, and now and then breaches.
			if (!whaleVisit && time > nextWhale) {
				const a = Math.random() * Math.PI * 2;
				const d = focus.radius + 16 + Math.random() * 18;
				whaleVisit = { x: focus.x + d * Math.cos(a), z: focus.z + d * Math.sin(a), heading: a + Math.PI / 2 + (Math.random() - 0.5), start: time, breach: Math.random() < 0.4, blown: -1, landed: false };
				hooks.whale?.();
			}
			if (whaleVisit) {
				const v = whaleVisit;
				const t = time - v.start;
				const rolls = 3;
				const each = 7;
				const roll = Math.floor(t / each);
				const u = (t % each) / each;
				const [fx, fz] = [Math.cos(v.heading), Math.sin(v.heading)];
				const [x, z] = [v.x + fx * t * 0.7, v.z + fz * t * 0.7];
				const last = roll === rolls - 1 && v.breach;
				if (roll >= rolls) {
					big.group.visible = false;
					whaleVisit = null;
					nextWhale = time + (cold ? 30 : 55) + Math.random() * 45;
				} else {
					big.group.visible = true;
					// A roll shows the back and then the flukes; a breach throws most of it clear and falls back on its side.
					const s = Math.min(u / 0.6, 1);
					const arc = Math.sin(Math.PI * s);
					const y = last ? -1.3 + 2.5 * arc : -0.62 + 0.62 * arc;
					const pitch = last ? 1.05 * Math.cos(Math.PI * s) : 0.3 * Math.cos(Math.PI * s) - (s > 0.75 ? 0.5 * (s - 0.75) * 4 : 0);
					pose(big, time, x, y, z, v.heading, pitch, last ? 1.1 * s : 0, last ? 0.3 : 1);
					if (!last && v.blown < roll && u > 0.22) {
						v.blown = roll;
						throwUp(x + fx * 1.0, 0.25, z + fz * 1.0, 26, 3.4, 0.35, 1.2);
						scene.ripple(x + fx * 0.9, z + fz * 0.9, 0.6);
					}
					if (last && !v.landed && u > 0.55) {
						v.landed = true;
						throwUp(x, 0.15, z, 80, 4.2, 2.4, 1.7);
						scene.ripple(x, z, 2);
						scene.ripple(x + fx * 1.4, z + fz * 1.4, 1.3);
						hooks.splash?.(1.4);
					}
				}
			}

			// A pod comes by close: dolphins leaping in turn, or orcas rolling their fins through the surface.
			if (!podVisit && time > nextPod) {
				const a = Math.random() * Math.PI * 2;
				const d = focus.radius + 2 + Math.random() * 2.5;
				const heading = a + Math.PI / 2;
				const mates = cold ? orcas : pod.slice(0, 3 + Math.floor(Math.random() * 3));
				// It starts astern of where it will pass, and swims the tangent.
				podVisit = { x: focus.x + d * Math.cos(a) - Math.cos(heading) * 13, z: focus.z + d * Math.sin(a) - Math.sin(heading) * 13, heading, start: time, mates, fast: cold ? 1.5 : 2.1, air: mates.map(() => false) };
				hooks.dolphin?.();
			}
			if (podVisit) {
				const v = podVisit;
				const t = time - v.start;
				const [fx, fz] = [Math.cos(v.heading), Math.sin(v.heading)];
				if (t > 26 / v.fast + 2) {
					for (const animal of v.mates) animal.group.visible = false;
					podVisit = null;
					nextPod = time + (warm ? 22 : 38) + Math.random() * 35;
				} else {
					v.mates.forEach((animal, n) => {
						animal.group.visible = true;
						const along = t * v.fast - n * 0.55;
						const side = (n % 2 ? 1 : -1) * (0.3 + 0.28 * n);
						const [x, z] = [v.x + fx * along - fz * side, v.z + fz * along + fx * side];
						// Each leaps on its own beat: up and over in an arc, then under for a while.
						const beat = cold ? 4.6 : 2.3;
						const u = ((t + n * 0.62) % beat) / beat;
						const up = cold ? 0.42 : 0.36;
						const inAir = u < up;
						const s = u / up;
						const arc = inAir ? Math.sin(Math.PI * s) : 0;
						const y = cold ? -0.3 + 0.36 * arc : -0.22 + 0.62 * arc;
						const pitch = inAir ? (cold ? 0.35 : 0.85) * Math.cos(Math.PI * s) : 0;
						pose(animal, time, x, y, z, v.heading, pitch, 0, inAir ? 0.4 : 1.4);
						if (inAir !== v.air[n]) {
							v.air[n] = inAir;
							scene.ripple(x, z, cold ? 0.7 : 0.4);
							if (!cold) throwUp(x, 0.03, z, 9, 1.3, 0.5, 0.7);
							if (!inAir && n === 0) hooks.splash?.(0.35);
						}
					});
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
				if (d.mesh.position.y < -0.03) d.mesh.visible = false;
			}
		},
		/** For tests: bring a whale and a pod on now, and say what is about. */
		hurry() {
			nextWhale = 0;
			nextPod = 0;
		},
		debug: () => ({ whale: whaleVisit && { x: whaleVisit.x, z: whaleVisit.z }, pod: podVisit && { x: podVisit.x, z: podVisit.z, n: podVisit.mates.length }, sharks: sharks.filter((a) => a.group.visible).length }),
	};
};

/** For the gallery: one of each animal held above the water in a row, swimming on the spot. */
export const createZoo = (scene: TessellateScene) => {
	const { spawn } = stock(scene);
	const kinds = Object.keys(DESIGNS) as Kind[];
	const animals = kinds.map((kind) => spawn(kind));
	let x = 0;
	const spots = animals.map((animal) => {
		const length = animal.group.scale.x;
		const at = x + length / 2;
		x += length + 0.5;
		return at;
	});
	return {
		animals,
		width: x,
		tick(time: number, turn = 0) {
			animals.forEach((animal, n) => {
				animal.group.visible = true;
				pose(animal, time, (spots[n] ?? 0) - x / 2, 1.2, 0, turn);
			});
		},
	};
};
