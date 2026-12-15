/**
 * Life on and near the bottom, and round what is built under the water: reef fish that swim round coral heads, rocks
 * and kelp, crabs and lobsters that walk, an octopus that crawls and changes colour, rays that lie on the sand and
 * lift off, morays and wolffish looking out of their dens, garden eels that sink into the sand as a swimmer comes,
 * seahorses in the seagrass; and the fish that gather round domes, sea rooms and hulls, grazing what grows on them.
 *
 * Warm water has the coral reef's fish; cold water the kelp forest's. Everything is near the eye only: it is laid
 * again round whoever is looking as they move, from the same places each time, so nothing jumps. The fish are moved
 * on the GPU, each along a path of its own worked out from the clock; the animals on the bottom are walked on the
 * CPU, a few dozen at a time, so they keep to the ground.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { LIVING, mix, type Rgb, shade, smooth, swaying, tube, turned, type Xyz } from "./shapes";

type Geo = THREE.BufferGeometry;
type Paint = Rgb | ((x: number, y: number, z: number) => Rgb);
const TAU = Math.PI * 2;

const hash = (a: number, b = 0, c = 0) => {
	const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
	return v - Math.floor(v);
};
/** A fixed scatter of spots over a part, by where each corner is: 0 to 1. */
const speckle = (x: number, y: number, z: number, scale: number, seed = 0) => hash(Math.floor(x * scale), Math.floor(y * scale) * 7 + seed, Math.floor(z * scale) * 13);

/** Gives a part its paint, vertex by vertex. */
const paintOn = (geometry: Geo, paint: Paint): Geo => {
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	const at = flat.getAttribute("position");
	const tint = new Float32Array(at.count * 3);
	for (let i = 0; i < at.count; i++) tint.set(typeof paint === "function" ? paint(at.getX(i), at.getY(i), at.getZ(i)) : paint, i * 3);
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	flat.deleteAttribute("uv");
	if (!flat.hasAttribute("normal")) flat.computeVertexNormals();
	return flat;
};
/** A low lump: a few faces, flat-shaded. */
const lump = (r: number, x: number, y: number, z: number, stretch: Xyz = [1, 1, 1], around = 6, up = 4) => new THREE.SphereGeometry(r, around, up).scale(...stretch).translate(x, y, z);
/** A flat fin cut from an outline in the x-y plane, `thick` through. */
const fin = (outline: readonly (readonly [number, number])[], thick: number) => {
	const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: false, curveSegments: 2 }).translate(0, 0, -thick / 2);
	return g.toNonIndexed();
};
/** A bent limb: round bars from point to point, thinning. */
const limbAlong = (points: readonly Xyz[], r0: number, r1: number, sides = 5) =>
	points.slice(1).map((to, n) => {
		const from = points[n] as Xyz;
		const t0 = n / (points.length - 1);
		const t1 = (n + 1) / (points.length - 1);
		return tube(from, to, r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t1, sides);
	});

// ---------------------------------------------------------------------------------------------------------------
// The fish: each a body turned from a profile, fins cut flat, eyes; nose toward +x, a unit long, tail at -0.5.
// ---------------------------------------------------------------------------------------------------------------

/**
 * Swims a fish along its own path, worked out from the clock: round its home on a wobbling ellipse, quickening and
 * stopping (`iPath.w`) as reef fish do; or, pecking (`iPeck.x`), nosed in at a surface, picking at what grows there,
 * backing off and edging along it. A wave runs down the body from the nose, throwing the tail; how fast is by how far
 * it has gone. What swims round something afloat rides the swell with it (`iPeck.w`, round `iMid`), and nothing is
 * ever let up through the surface, whatever the sea is doing.
 */
const SWIM = `
attribute vec3 aTint;
attribute vec4 iHome;
attribute vec4 iPath;
attribute vec4 iForm;
attribute vec4 iPeck;
attribute vec2 iMid;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

vec4 cruise(float t) {
	float w = 1.1 + 1.6 * fract(iPath.y * 7.13);
	float th = iPath.y + iPath.x * (t + iPath.w * sin(t * w + iPath.y * 3.) / w);
	float k = 1. + iForm.w * (.5 + .5 * sin(2.3 * th + iPath.y * 5.));
	vec2 e = vec2(cos(th), iForm.y * sin(th)) * iHome.w * k;
	float c = cos(iForm.z), s = sin(iForm.z);
	e = vec2(c * e.x - s * e.y, s * e.x + c * e.y);
	float y = iPath.z * (.7 * sin(.63 * th + iPath.y * 2.) + .3 * sin(t * .37 + iPath.y * 9.));
	return vec4(iHome.xyz + vec3(e.x, y, e.y), th);
}

void main() {
	float t = uTime;
	float size = iForm.x;
	vec3 at;
	vec3 ahead;
	float beat;
	float swing = 1.;
	if (iPeck.x > .5) {
		vec3 n = vec3(cos(iPeck.y) * cos(iPeck.z), sin(iPeck.z), sin(iPeck.y) * cos(iPeck.z));
		vec3 side = normalize(cross(vec3(0., 1., 0.), n) + vec3(1e-4, 0., 0.));
		vec3 lift = cross(n, side);
		float edge = sin(t * iPath.x + iPath.y);
		float off = .5 + .5 * sin(t * .21 + iPath.y * 4.);
		off = off * off * off;
		float jab = pow(max(0., sin(t * 2.6 + iPath.y * 11.)), 10.);
		at = iHome.xyz + n * (size * (.62 + 2.2 * off - .18 * jab) + .003) + side * iHome.w * edge + lift * iPath.z * sin(t * iPath.x * .71 + iPath.y * 2.);
		float look = .55 * sin(t * .8 + iPath.y * 6.) * (1. - off) + 2.6 * off * sign(cos(t * iPath.x + iPath.y));
		ahead = -n * cos(look) + side * sin(look) + side * cos(t * iPath.x + iPath.y) * .3;
		beat = t * (7. + 9. * off) + iPath.y * 9.;
		swing = .35 + .9 * off;
	} else {
		vec4 now = cruise(t);
		vec4 soon = cruise(t + .15);
		at = now.xyz;
		ahead = soon.xyz - now.xyz;
		float pace = length(ahead) / .15 / max(size, 1e-3);
		// About a beat for each body length gone, and a slow beat even when hanging still.
		beat = 7.8 * abs(now.w - iPath.y) * iHome.w * (1. + .5 * iForm.w) / max(size, 1e-3) + t * 2.5 + iPath.y * 5.;
		swing = .35 + min(pace, 3.) * .35;
	}
	// Riding the swell with what it lives round, and never through the surface.
	if (iPeck.w > .5) {
		vec3 sw = swell(iMid, 0.);
		at.y += sw.x + dot(sw.yz * .15, at.xz - iMid);
	}
	at.y = min(at.y, swell(at.xz, 1.).x - .06 - size * .6);
	// Level, mostly: a fish picking at a dome's crown still swims flat, nosed down at it, not stood on its head.
	vec3 f = normalize(vec3(ahead.x, ahead.y * (iPeck.x > .5 ? .3 : .55), ahead.z) + vec3(1e-5, 0., 0.));
	vec3 r = normalize(cross(f, vec3(0., 1., 0.)) + vec3(0., 0., 1e-5));
	vec3 u = cross(r, f);
	vec3 p = position;
	float s = clamp(.5 - p.x, 0., 1.);
	p.z += (.012 + .11 * s * s) * swing * sin(beat - 5.5 * s);
	vec3 w = at + (f * p.x + u * p.y + r * p.z) * size;
	vWorld = (modelMatrix * vec4(w, 1.)).xyz;
	vNormal = normalize(mat3(modelMatrix) * (f * normal.x + u * normal.y + r * normal.z));
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`;

interface FishForm {
	/** Half the body's height at its deepest, and half its width, as shares of its length. */
	deep: number;
	wide: number;
	/** Where it is deepest, from the tail's root (0) to the nose (1); how drawn out the snout is (0 blunt). */
	peak?: number;
	snout?: number;
	tail: "fork" | "lunate" | "round" | "square";
	/** The tail fin's height against the body's. */
	tailSize?: number;
	/** Fins along the back: [from x, to x, height]; and under it, behind the vent. */
	dorsal: readonly (readonly [number, number, number])[];
	anal?: readonly [number, number, number];
	body: Paint;
	fin: Paint;
	tailPaint?: Paint;
	/** The eye's size against the length. */
	eye?: number;
	/** Anything else it has: a beak, a barbel, knobs. Given where the back is at each x. */
	extra?: (top: (x: number) => number, side: (x: number) => number) => Geo[];
}
const BODY_FROM = -0.32;
/** How deep a body is along its length, 0 at the tail's root to 1 at the nose: a narrow wrist, the full chest, the nose. */
const profile = (u: number, peak: number, snout: number) => (u < peak ? 0.24 + 0.76 * Math.sin((Math.PI / 2) * (u / peak)) : Math.cos((Math.PI / 2) * Math.min(1, (u - peak) / (1 - peak))) ** (0.55 + snout));
const fishGeometry = (form: FishForm) => {
	const [peak, snout] = [form.peak ?? 0.55, form.snout ?? 0.2];
	const along = (x: number) => (x - BODY_FROM) / (0.5 - BODY_FROM);
	const top = (x: number) => form.deep * profile(Math.min(1, Math.max(0, along(x))), peak, snout);
	const side = (x: number) => form.wide * profile(Math.min(1, Math.max(0, along(x))), peak, snout);
	const stations: [number, number][] = [[BODY_FROM - 0.025, 0.001], ...[0, 0.1, 0.25, 0.42, 0.6, 0.75, 0.87, 0.95, 1].map((u) => [BODY_FROM + u * (0.5 - BODY_FROM), profile(u, peak, snout)] as [number, number])];
	const body = paintOn(turned(stations, form.deep, form.wide, 8), form.body);
	const H = form.deep * (form.tailSize ?? 0.95);
	const b = top(-0.3) * 0.8;
	const tails: Record<FishForm["tail"], [number, number][]> = {
		fork: [[-0.27, b], [-0.5, H], [-0.42, 0], [-0.5, -H], [-0.27, -b]],
		lunate: [[-0.27, b], [-0.4, H * 0.55], [-0.5, H], [-0.45, H * 0.35], [-0.42, 0], [-0.45, -H * 0.35], [-0.5, -H], [-0.4, -H * 0.55], [-0.27, -b]],
		round: [[-0.27, b], [-0.37, H * 0.78], [-0.45, H * 0.62], [-0.5, 0], [-0.45, -H * 0.62], [-0.37, -H * 0.78], [-0.27, -b]],
		square: [[-0.27, b], [-0.47, H * 0.92], [-0.5, H * 0.3], [-0.5, -H * 0.3], [-0.47, -H * 0.92], [-0.27, -b]],
	};
	const fins: Geo[] = [paintOn(fin(tails[form.tail], 0.012), form.tailPaint ?? form.fin)];
	for (const [x0, x1, h] of form.dorsal) {
		const [t0, t1] = [top(x0), top(x1)];
		fins.push(paintOn(fin([[x0 - 0.02, t0 - 0.02], [x1, t1 - 0.02], [x1 - 0.22 * (x1 - x0), t1 + h], [x0 + 0.12 * (x1 - x0), t0 + h * 0.7], [x0 - 0.04, t0 + h * 0.15]], 0.01), form.fin));
	}
	if (form.anal) {
		const [x0, x1, h] = form.anal;
		const [t0, t1] = [-top(x0), -top(x1)];
		fins.push(paintOn(fin([[x0 - 0.04, t0 - h * 0.15], [x0 + 0.12 * (x1 - x0), t0 - h * 0.7], [x1 - 0.25 * (x1 - x0), t1 - h], [x1, t1 + 0.02], [x0 - 0.02, t0 + 0.02]], 0.01), form.fin));
	}
	// Pectoral fins, angled back off the flanks behind the gills.
	for (const s of [1, -1]) {
		const x = 0.18;
		fins.push(paintOn(fin([[0, 0], [-0.13, 0.04], [-0.15, -0.015], [-0.02, -0.03]], 0.006).rotateY(s * 0.55).translate(x, -top(x) * 0.2, s * side(x) * 0.95), form.fin));
	}
	// Eyes: dark, set high and forward, a little proud of the head.
	const ex = 0.5 - 0.12 * (1 + snout * 0.8);
	const er = form.eye ?? 0.045;
	const eyes = [1, -1].flatMap((s) => [paintOn(new THREE.OctahedronGeometry(er, 0).scale(1, 1, 0.6).translate(ex, top(ex) * 0.32, s * side(ex) * 0.9), [0.9, 0.86, 0.7]), paintOn(new THREE.OctahedronGeometry(er * 0.62, 0).scale(1, 1, 0.6).translate(ex + 0.004, top(ex) * 0.32, s * (side(ex) * 0.9 + er * 0.3)), [0.04, 0.04, 0.05])]);
	return mergeGeometries([body, ...fins, ...eyes, ...(form.extra?.(top, side) ?? [])]);
};

const BLACK: Rgb = [0.05, 0.05, 0.07];
/** Dark above shading to pale below, by height on the body as a share of its depth. */
const counter = (back: Rgb, flank: Rgb, belly: Rgb, deep: number) => (y: number): Rgb => (y > 0 ? mix(flank, back, smooth(0.05, 0.7, y / deep)) : mix(flank, belly, smooth(-0.05, -0.6, y / deep)));

/**
 * The fish there are, what they are called in the guide, their length in the world's units and look. They are drawn
 * about three times their real size (12 m to a unit, a tang would be 0.025): at their true size a reef's fish are specks
 * to a swimmer looking down at the bottom, and the point of them is to be seen.
 */
const FISH = {
	// Warm water.
	tang: {
		guide: "tang",
		size: 0.07,
		form: {
			deep: 0.3,
			wide: 0.08,
			peak: 0.5,
			snout: 0.25,
			tail: "square",
			dorsal: [[-0.27, 0.32, 0.07]],
			anal: [-0.26, 0.06, 0.07],
			// Royal blue, with the black "palette" sweeping from the eye to the tail and a blue window left in it.
			body: (x: number, y: number) => {
				const yn = y / 0.3;
				const band = yn > 0.12 - 0.25 * Math.max(0, -x) && yn < 0.82 && x < 0.34 && x > -0.3;
				const window = ((x + 0.02) / 0.13) ** 2 + ((yn - 0.42) / 0.2) ** 2 < 1;
				return band && !window ? [0.04, 0.05, 0.12] : [0.12, 0.3, 0.86];
			},
			fin: (_x: number, y: number) => (Math.abs(y) > 0.33 ? [0.04, 0.05, 0.12] : [0.12, 0.28, 0.8]),
			tailPaint: (x: number, y: number) => (x < -0.33 && Math.abs(y) < 0.26 - (x + 0.5) * 0.4 ? [1, 0.82, 0.12] : [0.04, 0.05, 0.12]),
		},
	},
	parrot: {
		guide: "parrotfish",
		size: 0.11,
		form: {
			deep: 0.22,
			wide: 0.12,
			peak: 0.6,
			snout: 0,
			tail: "lunate",
			tailSize: 1.1,
			dorsal: [[-0.24, 0.3, 0.05]],
			anal: [-0.24, 0.0, 0.05],
			eye: 0.04,
			// Green in big scales edged turquoise, a yellow spot at the gill, an orange bar at the tail's root, a pale beak.
			body: (x: number, y: number, z: number) => {
				if (x > 0.45) return [0.78, 0.9, 0.78];
				if (x > 0.14 && x < 0.24 && y > 0.06 && y < 0.14) return [1, 0.85, 0.2];
				if (x < -0.24 && x > -0.32) return [0.98, 0.62, 0.22];
				const scale = speckle(x, y, z, 26) > 0.6;
				return counter([0.05, 0.4, 0.36], scale ? [0.22, 0.8, 0.62] : [0.12, 0.66, 0.5], [0.6, 0.86, 0.7], 0.22)(y);
			},
			fin: (_x: number, y: number) => (Math.abs(y) > 0.25 ? [0.95, 0.45, 0.45] : [0.1, 0.6, 0.55]),
			tailPaint: (x: number) => (x < -0.44 ? [0.95, 0.45, 0.4] : [0.1, 0.62, 0.55]),
		},
	},
	wrasse: {
		guide: "wrasse",
		size: 0.05,
		form: {
			deep: 0.13,
			wide: 0.07,
			peak: 0.55,
			snout: 0.35,
			tail: "lunate",
			tailSize: 1.4,
			dorsal: [[-0.26, 0.26, 0.04]],
			anal: [-0.25, 0.05, 0.04],
			eye: 0.035,
			// The male bluehead: a blue head, a black and white collar, a green body.
			body: (x: number, y: number) => (x > 0.2 ? [0.16, 0.32, 0.92] : x > 0.165 ? BLACK : x > 0.1 ? [0.9, 0.94, 0.94] : x > 0.07 ? BLACK : counter([0.12, 0.5, 0.42], [0.24, 0.72, 0.5], [0.6, 0.82, 0.7], 0.13)(y)),
			fin: [0.24, 0.62, 0.55],
			tailPaint: (x: number, y: number) => (x < -0.42 && Math.abs(y) > 0.05 ? BLACK : [0.3, 0.7, 0.6]),
		},
	},
	chromis: {
		guide: "chromis",
		size: 0.04,
		form: {
			deep: 0.22,
			wide: 0.08,
			peak: 0.55,
			snout: 0.2,
			tail: "fork",
			tailSize: 1.15,
			dorsal: [[-0.24, 0.26, 0.06]],
			anal: [-0.24, 0.02, 0.06],
			eye: 0.055,
			body: counter([0.1, 0.36, 0.78], [0.28, 0.6, 0.96], [0.62, 0.8, 0.96], 0.22),
			fin: [0.24, 0.5, 0.9],
			tailPaint: (_x: number, y: number) => (Math.abs(y) > 0.16 ? [0.06, 0.12, 0.3] : [0.3, 0.58, 0.95]),
		},
	},
	sergeant: {
		guide: "sergeant",
		size: 0.048,
		form: {
			deep: 0.27,
			wide: 0.08,
			peak: 0.5,
			snout: 0.2,
			tail: "fork",
			dorsal: [[-0.26, 0.28, 0.07]],
			anal: [-0.25, 0.03, 0.07],
			eye: 0.05,
			// Five black bars down a white body, its back washed yellow.
			body: (x: number, y: number) => {
				const bar = x > -0.28 && x < 0.3 && Math.sin(((x + 0.28) / 0.58) * Math.PI * 5 - 0.4) > 0.45 && y > -0.18;
				if (bar) return [0.08, 0.1, 0.13];
				return y > 0.08 ? mix([0.86, 0.9, 0.84], [0.98, 0.86, 0.22], smooth(0.08, 0.2, y)) : [0.86, 0.9, 0.86];
			},
			fin: [0.78, 0.8, 0.7],
			tailPaint: [0.75, 0.78, 0.72],
		},
	},
	clown: {
		guide: "clownfish",
		size: 0.034,
		form: {
			deep: 0.25,
			wide: 0.1,
			peak: 0.5,
			snout: 0,
			tail: "round",
			dorsal: [[-0.24, 0.02, 0.07], [0.04, 0.24, 0.05]],
			anal: [-0.24, 0.0, 0.06],
			eye: 0.06,
			// Orange, with three white bands edged in black.
			body: (x: number) => {
				const bands: [number, number][] = [[0.24, 0.31], [-0.03, 0.06], [-0.3, -0.24]];
				for (const [a, b] of bands) {
					if (x > a && x < b) return [0.98, 0.97, 0.94];
					if (x > a - 0.018 && x < b + 0.018) return BLACK;
				}
				return [1, 0.46, 0.06];
			},
			fin: (x: number, y: number) => (Math.abs(y) > 0.3 || x < -0.46 ? BLACK : [1, 0.5, 0.1]),
		},
	},
	butterfly: {
		guide: "butterflyfish",
		size: 0.045,
		form: {
			deep: 0.36,
			wide: 0.07,
			peak: 0.45,
			snout: 0.7,
			tail: "square",
			tailSize: 0.7,
			dorsal: [[-0.27, 0.25, 0.06]],
			anal: [-0.27, 0.05, 0.07],
			// Pale, with a black bar over the eye and a false eye ringed white by the tail.
			body: (x: number, y: number) => {
				if (x > 0.3 && x < 0.37 && y > -0.2) return BLACK;
				const d = Math.hypot((x + 0.17) / 0.07, (y - 0.12) / 0.07);
				if (d < 0.8) return BLACK;
				if (d < 1.2) return [1, 1, 1];
				return mix([0.94, 0.94, 0.9], [0.82, 0.82, 0.74], smooth(-0.1, 0.25, y));
			},
			fin: [0.98, 0.86, 0.3],
		},
	},
	grouper: {
		guide: "grouper",
		size: 0.18,
		form: {
			deep: 0.2,
			wide: 0.12,
			peak: 0.5,
			snout: 0.1,
			tail: "round",
			dorsal: [[-0.25, 0.25, 0.05]],
			anal: [-0.25, -0.05, 0.05],
			eye: 0.032,
			// Tan with broad dark bars slanting back, a black saddle on the tail's root, a dark line through the eye.
			body: (x: number, y: number) => {
				if (x < -0.24 && x > -0.31 && y > 0.02) return BLACK;
				if (x > 0.28 && Math.abs(y - 0.05 - (x - 0.28) * 0.6) < 0.02) return [0.25, 0.18, 0.12];
				const bar = Math.sin((x + y * 0.5) * 26) > 0.35 && x < 0.3;
				return counter(bar ? [0.32, 0.24, 0.16] : [0.6, 0.5, 0.36], bar ? [0.42, 0.32, 0.22] : [0.72, 0.62, 0.48], [0.86, 0.82, 0.72], 0.2)(y);
			},
			fin: [0.45, 0.36, 0.26],
			// The big mouth: a heavy lower jaw.
			extra: (top: (x: number) => number) => [paintOn(lump(0.05, 0.45, -top(0.45) * 0.45, 0, [1.2, 0.5, 0.9], 5, 3), [0.6, 0.5, 0.38])],
		},
	},
	snapper: {
		guide: "snapper",
		size: 0.08,
		form: {
			deep: 0.17,
			wide: 0.07,
			peak: 0.5,
			snout: 0.35,
			tail: "fork",
			tailSize: 1.6,
			dorsal: [[-0.2, 0.25, 0.05]],
			anal: [-0.24, -0.04, 0.05],
			// Blue-grey above with yellow spots, a yellow stripe from the snout to the tail, silver below.
			body: (x: number, y: number, z: number) => {
				if (Math.abs(y + 0.005 - x * 0.05) < 0.022) return [1, 0.86, 0.2];
				if (y > 0.03 && speckle(x, y, z, 30) > 0.8) return [0.95, 0.85, 0.35];
				return counter([0.4, 0.5, 0.68], [0.7, 0.74, 0.8], [0.92, 0.86, 0.86], 0.17)(y);
			},
			fin: [0.95, 0.82, 0.3],
			tailPaint: [1, 0.85, 0.2],
		},
	},
	// Cold water.
	cod: {
		guide: "cod",
		size: 0.13,
		form: {
			deep: 0.15,
			wide: 0.1,
			peak: 0.55,
			snout: 0.1,
			tail: "square",
			dorsal: [[0.1, 0.28, 0.06], [-0.1, 0.07, 0.05], [-0.27, -0.13, 0.045]],
			anal: [-0.26, -0.02, 0.04],
			eye: 0.04,
			// Olive and brown, mottled, a white line along the side, pale beneath.
			body: (x: number, y: number, z: number) => {
				if (Math.abs(y - 0.06 - 0.12 * Math.max(0, x - 0.05)) < 0.012) return [0.92, 0.92, 0.82];
				const spot = speckle(x, y, z, 22) > 0.62;
				return counter(spot ? [0.28, 0.26, 0.14] : [0.46, 0.42, 0.24], spot ? [0.48, 0.44, 0.28] : [0.66, 0.6, 0.4], [0.9, 0.88, 0.78], 0.15)(y);
			},
			fin: [0.45, 0.42, 0.28],
			// The barbel under the chin, for feeling for food on the bottom.
			extra: (top: (x: number) => number) => [paintOn(tube([0.42, -top(0.42) * 0.9, 0], [0.43, -top(0.42) * 0.9 - 0.06, 0], 0.008, 0.003, 4), [0.75, 0.72, 0.55])],
		},
	},
	pollock: {
		guide: "pollock",
		size: 0.1,
		form: {
			deep: 0.14,
			wide: 0.08,
			peak: 0.55,
			snout: 0.3,
			tail: "fork",
			tailSize: 1.3,
			dorsal: [[0.08, 0.24, 0.05], [-0.1, 0.05, 0.04], [-0.26, -0.13, 0.035]],
			anal: [-0.26, -0.02, 0.035],
			// Green-black above, a straight pale line along the side, silver below.
			body: (x: number, y: number) => (Math.abs(y - 0.035) < 0.01 && x < 0.38 ? [0.84, 0.88, 0.84] : counter([0.13, 0.2, 0.18], [0.42, 0.5, 0.48], [0.88, 0.9, 0.9], 0.14)(y)),
			fin: [0.2, 0.26, 0.26],
		},
	},
	cuckoo: {
		guide: "cuckoo",
		size: 0.065,
		form: {
			deep: 0.17,
			wide: 0.08,
			peak: 0.55,
			snout: 0.35,
			tail: "round",
			dorsal: [[-0.24, 0.28, 0.05]],
			anal: [-0.24, -0.02, 0.05],
			// The male: orange, with electric blue stripes on the head and down the back.
			body: (x: number, y: number) => {
				const stripe = (Math.abs(y - 0.06 - x * 0.12) < 0.018 && x > -0.05) || (Math.abs(y - 0.12 + x * 0.05) < 0.016 && x > -0.2) || (x > 0.3 && Math.abs(y + 0.02) < 0.015);
				if (stripe) return [0.2, 0.42, 1];
				return counter([0.75, 0.35, 0.15], [0.98, 0.6, 0.22], [0.98, 0.82, 0.55], 0.17)(y);
			},
			fin: (_x: number, y: number) => (Math.abs(y) > 0.2 ? [0.2, 0.4, 0.95] : [0.95, 0.55, 0.2]),
		},
	},
	ballan: {
		guide: "ballan",
		size: 0.08,
		form: {
			deep: 0.2,
			wide: 0.1,
			peak: 0.5,
			snout: 0.15,
			tail: "round",
			dorsal: [[-0.24, 0.28, 0.05]],
			anal: [-0.24, -0.02, 0.05],
			// Green-brown, spotted pale all over; thick lips for crunching shells.
			body: (x: number, y: number, z: number) => (speckle(x, y, z, 28, 2) > 0.66 ? [0.8, 0.82, 0.62] : counter([0.24, 0.3, 0.16], [0.4, 0.46, 0.26], [0.7, 0.68, 0.5], 0.2)(y)),
			fin: [0.34, 0.4, 0.24],
			extra: (top: (x: number) => number) => [paintOn(lump(0.03, 0.47, -top(0.47) * 0.1, 0, [1, 0.8, 1.1], 5, 3), [0.62, 0.5, 0.36])],
		},
	},
	lump: {
		guide: "lumpsucker",
		size: 0.065,
		form: {
			deep: 0.34,
			wide: 0.26,
			peak: 0.45,
			snout: 0,
			tail: "round",
			tailSize: 0.55,
			dorsal: [[-0.2, -0.05, 0.05]],
			anal: [-0.22, -0.08, 0.04],
			eye: 0.05,
			// The male in spring: blue-grey back, belly gone red.
			body: (_x: number, y: number) => counter([0.3, 0.38, 0.42], [0.46, 0.5, 0.48], [0.92, 0.36, 0.16], 0.34)(y),
			fin: [0.4, 0.44, 0.42],
			// The crest of the back and rows of bony knobs.
			extra: (top: (x: number) => number, side: (x: number) => number) => [
				paintOn(lump(0.12, 0.04, top(0.04) * 0.92, 0, [1.4, 0.55, 0.45], 6, 3), [0.32, 0.4, 0.42]),
				...[-0.12, 0.02, 0.16, 0.28].flatMap((x) => [1, -1].map((s) => paintOn(new THREE.ConeGeometry(0.03, 0.05, 4).rotateX((s * Math.PI) / 2).translate(x, top(x) * 0.35, s * side(x) * 0.92), [0.36, 0.42, 0.42]))),
			],
		},
	},
} as const;
type FishKind = keyof typeof FISH;

// ---------------------------------------------------------------------------------------------------------------
// The animals of the bottom: each limb painted with how it moves (`aRig`: what kind of part, the joint it turns about,
// where in the beat it is), for the shader to move; and a second paint some can change to.
// ---------------------------------------------------------------------------------------------------------------

const RIG = { still: 0, leg: 1, arm: 2, eel: 3, wing: 4, flutter: 5, stalk: 6, jaw: 7, feeler: 8, claw: 9 } as const;
/**
 * Moves a bottom animal's limbs: legs swing and lift in a walking beat, an octopus's arms curl and reach, an eel's body
 * waves, a ray's wing ripples, small fins flutter, a garden eel sways on its stalk, a moray's jaw opens and closes,
 * feelers wave. A den (`DEN_X`, `DEN_Y`) hides what is still inside it: the animal is out by `iGait.w`.
 */
const CRAWL = `
attribute vec3 aTint;
attribute vec3 aTint2;
attribute vec4 aRig;
attribute vec4 iGait;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

vec2 turn2(vec2 v, float a) {
	float c = cos(a), s = sin(a);
	return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}

void main() {
	vec3 p = position;
	float t = uTime + iGait.y;
	float kind = aRig.x;
	vec2 joint = aRig.yz;
	float walk = iGait.x;
	if (kind > .5 && kind < 1.5) {
		float ph = t * 9. + aRig.w;
		vec2 d = p.xz - joint;
		p.xz = joint + turn2(d, .3 * walk * sin(ph));
		p.y += length(d) * .5 * walk * max(0., cos(ph));
	} else if (kind > 1.5 && kind < 2.5) {
		vec2 d = p.xz - joint;
		float reach = length(d);
		float curl = .5 + .5 * sin(t * 1.1 + aRig.w);
		p.y += reach * reach * (.25 + .9 * curl * (1. - .6 * walk));
		p.xz = joint + turn2(d, (.12 + .3 * walk) * sin(t * (1.3 + 2.4 * walk) + aRig.w - reach * 7.));
	} else if (kind > 2.5 && kind < 3.5) {
		p.z += .045 * smoothstep(-.05, -.6, p.x) * sin(t * 2.2 - p.x * 9.) * (.35 + walk);
	} else if (kind > 3.5 && kind < 4.5) {
		float edge = abs(p.z) * 2.;
		p.y += edge * edge * (.025 + .22 * walk) * sin(t * (1.6 + 3. * walk) - p.x * 4. - edge * 1.2);
		p.z += .04 * walk * smoothstep(-.3, -1., p.x) * sin(t * 3. - p.x * 6.);
	} else if (kind > 4.5 && kind < 5.5) {
		p.z += .04 * sin(t * 15. + aRig.w) * length(p.xy - joint);
	} else if (kind > 5.5 && kind < 6.5) {
		float h = p.y;
		p.x += h * h * .22 * sin(t * .8);
		p.z += h * h * .14 * cos(t * .63);
	} else if (kind > 6.5 && kind < 7.5) {
		vec2 d = p.xy - joint;
		p.xy = joint + turn2(d, -.38 * (.5 + .5 * sin(t * 1.5)));
	} else if (kind > 7.5 && kind < 8.5) {
		vec2 d = p.xz - joint;
		float reach = length(d);
		p.xz = joint + turn2(d, .22 * sin(t * 1.7 + aRig.w) * min(1., reach * 2.));
		p.y += reach * .15 * sin(t * 1.3 + aRig.w);
	} else if (kind > 8.5) {
		vec2 d = p.xz - joint;
		p.xz = joint + turn2(d, .14 * sin(t * 1.2 + aRig.w));
	}
#ifdef DEN_X
	p.x += iGait.w;
	if (p.x < 0.) { p.yz *= .05; p.x = 0.; }
#endif
#ifdef DEN_Y
	p.y -= (1. - iGait.w) * 1.05;
	if (p.y < 0.) { p.xz *= .1; p.y = 0.; }
#endif
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(p, 1.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal);
	vTint = mix(aTint, aTint2, iGait.z);
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** A part of a bottom animal, painted (and painted again for what it changes to) and told how it moves. */
const rig = (geometry: Geo, paint: Paint, kind: number = RIG.still, joint: readonly [number, number] = [0, 0], phase = 0, paint2: Paint = paint): Geo => {
	const flat = paintOn(geometry, paint);
	const at = flat.getAttribute("position");
	const other = new Float32Array(at.count * 3);
	const rigs = new Float32Array(at.count * 4);
	for (let i = 0; i < at.count; i++) {
		other.set(typeof paint2 === "function" ? paint2(at.getX(i), at.getY(i), at.getZ(i)) : paint2, i * 3);
		rigs.set([kind, joint[0], joint[1], phase], i * 4);
	}
	flat.setAttribute("aTint2", new THREE.BufferAttribute(other, 3));
	flat.setAttribute("aRig", new THREE.BufferAttribute(rigs, 4));
	return flat;
};

/** A crab a unit across its shell, facing +x, standing on y 0. */
const crabGeometry = (shell: Rgb, under: Rgb, legs: number, spiny: boolean) => {
	const paintShell = (_x: number, y: number): Rgb => mix(under, shell, smooth(0.18, 0.34, y));
	const parts: Geo[] = [rig(lump(0.5, 0, 0.3, 0, [0.82, 0.42, 1], 8, 4), paintShell)];
	if (spiny) for (let n = 0; n < 11; n++) parts.push(rig(new THREE.ConeGeometry(0.045, 0.12, 4).translate(0, 0.05, 0).rotateZ(-0.5 * Math.cos(n * 2.4)).rotateX(0.5 * Math.sin(n * 2.4)).translate(0.32 * Math.cos(n * 2.4) * (0.4 + 0.6 * hash(n)), 0.45, 0.44 * Math.sin(n * 2.4) * (0.4 + 0.6 * hash(n, 1))), shell));
	// Eyes on stalks at the front.
	for (const s of [1, -1]) parts.push(rig(tube([0.36, 0.38, s * 0.1], [0.42, 0.5, s * 0.13], 0.025, 0.02, 4), shell), rig(new THREE.OctahedronGeometry(0.04, 0).translate(0.43, 0.52, s * 0.13), BLACK));
	// Claws held up in front, waving a little.
	for (const s of [1, -1]) {
		const root: Xyz = [0.3, 0.26, s * 0.28];
		parts.push(...limbAlong([root, [0.52, 0.3, s * 0.42], [0.66, 0.24, s * 0.34]], 0.07, 0.06).map((g) => rig(g, shell, RIG.claw, [root[0], root[2]], s)));
		parts.push(rig(lump(0.11, 0.76, 0.24, s * 0.3, [1.5, 0.8, 0.9], 6, 3), shell, RIG.claw, [root[0], root[2]], s), rig(new THREE.ConeGeometry(0.04, 0.2, 4).rotateZ(-Math.PI / 2).translate(0.94, 0.2, s * 0.27), BLACK, RIG.claw, [root[0], root[2]], s));
	}
	// Four walking legs a side, each up to a knee and down to its point.
	for (const s of [1, -1])
		for (let n = 0; n < 4; n++) {
			const x = 0.18 - n * 0.17;
			const root: Xyz = [x, 0.26, s * 0.4];
			const out = 0.4 + legs * (0.55 - 0.05 * Math.abs(n - 1.5));
			const knee: Xyz = [x - 0.05 * (n - 1.5), 0.3 + legs * 0.32, s * (0.4 + out * 0.55)];
			parts.push(...limbAlong([root, knee, [x - 0.12 * (n - 1.5), 0.0, s * (0.4 + out)]], 0.075, 0.035).map((g) => rig(g, shell, RIG.leg, [root[0], root[2]], (n % 2) * Math.PI + (s > 0 ? 0 : Math.PI))));
			parts.push(rig(lump(0.06, ...knee, [1, 1, 1], 5, 3), shell, RIG.leg, [root[0], root[2]], (n % 2) * Math.PI + (s > 0 ? 0 : Math.PI)));
		}
	return mergeGeometries(parts);
};

/** A lobster a unit long without its feelers, facing +x, standing on y 0. Spiny ones have no claws, and thick feelers. */
const lobsterGeometry = (shell: Rgb, spot: Rgb, feelers: Rgb, clawed: boolean) => {
	const mottle = (x: number, y: number, z: number): Rgb => (speckle(x, y, z, 30, 4) > 0.72 ? spot : mix(shade(shell, 0.7), shell, smooth(0.05, 0.16, y)));
	const parts: Geo[] = [rig(turned([[0.04, 0.06], [0.12, 0.085], [0.3, 0.09], [0.42, 0.07], [0.48, 0.03]], 0.9, 1.1, 7).translate(0, 0.12, 0), mottle), rig(new THREE.ConeGeometry(0.02, 0.08, 4).rotateZ(-Math.PI / 2).translate(0.52, 0.14, 0), shell)];
	// The tail in jointed plates, curving down a little to a fan.
	for (let n = 0; n < 5; n++) {
		const x = 0.02 - n * 0.08;
		parts.push(rig(turned([[x - 0.085, 0.055 - n * 0.006], [x, 0.065 - n * 0.006]], 0.75, 1.25, 7).translate(0, 0.11 - n * 0.008, 0), (xx, yy, zz) => (!clawed && n === 1 && Math.abs(zz) > 0.02 && Math.abs(zz) < 0.05 && yy > 0.12 ? spot : mottle(xx, yy, zz))));
	}
	for (const [a, long] of [[0, 0.13], [0.5, 0.11], [-0.5, 0.11], [1, 0.09], [-1, 0.09]] as const) parts.push(rig(fin([[0, -0.03], [-long, -0.05], [-long - 0.01, 0.05], [0, 0.03]], 0.008).rotateX(Math.PI / 2).rotateY(a * 0.45).translate(-0.38, 0.075, 0), shell));
	for (const s of [1, -1]) parts.push(rig(new THREE.OctahedronGeometry(0.018, 0).translate(0.46, 0.18, s * 0.035), BLACK));
	// Feelers: long and thick and spined on a spiny lobster, long and fine on a clawed one; a short pair besides.
	for (const s of [1, -1]) {
		const root: Xyz = [0.46, 0.15, s * 0.04];
		const reach = clawed ? 1.1 : 1.25;
		parts.push(...limbAlong([root, [0.7, 0.24, s * 0.16], [0.46 + reach * 0.7, 0.24, s * 0.4], [0.46 + reach, 0.12, s * 0.62]], clawed ? 0.008 : 0.024, 0.004, 4).map((g) => rig(g, feelers, RIG.feeler, [root[0], root[2]], s * 1.3)));
		parts.push(...limbAlong([[0.48, 0.15, s * 0.015], [0.62, 0.2, s * 0.05], [0.72, 0.18, s * 0.08]], 0.006, 0.003, 3).map((g) => rig(g, feelers, RIG.feeler, [0.48, s * 0.015], s * 2.1)));
	}
	// Walking legs, four pairs.
	for (const s of [1, -1])
		for (let n = 0; n < 4; n++) {
			const x = 0.36 - n * 0.09;
			const root: Xyz = [x, 0.08, s * 0.06];
			parts.push(...limbAlong([root, [x + 0.02, 0.12, s * 0.17], [x - 0.03, 0.0, s * 0.24]], 0.016, 0.008, 4).map((g) => rig(g, shell, RIG.leg, [root[0], root[2]], (n % 2) * Math.PI + (s > 0 ? 0 : Math.PI))));
		}
	// A crusher claw and a cutter, held out in front.
	if (clawed)
		for (const s of [1, -1]) {
			const root: Xyz = [0.42, 0.1, s * 0.07];
			const big = s > 0 ? 1.15 : 0.85;
			parts.push(...limbAlong([root, [0.56, 0.12, s * 0.2], [0.7, 0.12, s * 0.2]], 0.03, 0.035, 5).map((g) => rig(g, shell, RIG.claw, [root[0], root[2]], s)));
			parts.push(rig(lump(0.08 * big, 0.82, 0.12, s * 0.21, [1.6, 0.7, 0.8], 6, 3), mottle, RIG.claw, [root[0], root[2]], s), rig(new THREE.ConeGeometry(0.03 * big, 0.14, 4).rotateZ(-Math.PI / 2).translate(1.0, 0.12, s * 0.23), shell, RIG.claw, [root[0], root[2]], s));
		}
	return mergeGeometries(parts);
};

/** An octopus a unit across its spread arms, on y 0: a mantle raised behind, eyes, eight arms curling at their tips. */
const octopusGeometry = (skin: Rgb, blotch: Rgb, pale: Rgb, freckle: Rgb) => {
	const hot = (x: number, y: number, z: number): Rgb => (speckle(x, y, z, 24, 6) > 0.6 ? blotch : skin);
	const calm = (x: number, y: number, z: number): Rgb => (speckle(x, y, z, 18, 8) > 0.7 ? freckle : pale);
	const parts: Geo[] = [rig(lump(0.17, -0.16, 0.24, 0, [1.4, 1, 1.05], 8, 5).rotateZ(-0.45), hot, RIG.still, [0, 0], 0, calm), rig(lump(0.12, 0.0, 0.11, 0, [1.1, 0.85, 1.15], 7, 4), hot, RIG.still, [0, 0], 0, calm)];
	for (const s of [1, -1]) parts.push(rig(lump(0.045, 0.04, 0.19, s * 0.08, [1, 1, 1], 5, 3), [0.85, 0.8, 0.55]), rig(new THREE.BoxGeometry(0.014, 0.035, 0.012).translate(0.075, 0.195, s * 0.1), BLACK));
	for (let k = 0; k < 8; k++) {
		const a = ((k + 0.5) / 8) * TAU + 0.15 * Math.sin(k * 2.1);
		const long = 0.42 + 0.06 * Math.sin(k * 1.7);
		const bend = 0.5 * Math.sin(k * 3.3);
		const points: Xyz[] = Array.from({ length: 6 }, (_, n) => {
			const r = 0.05 + (n / 5) * long;
			const b = a + bend * (n / 5) ** 2;
			return [r * Math.cos(b), 0.06 - 0.045 * (n / 5) + (n === 0 ? 0.03 : 0), r * Math.sin(b)];
		});
		const root = points[0] as Xyz;
		parts.push(...limbAlong(points, 0.065, 0.012, 5).map((g) => rig(g, hot, RIG.arm, [root[0], root[2]], k * 1.9, calm)));
	}
	return mergeGeometries(parts);
};

/** A ray a unit across its wings, facing +x, lying on y 0: a disc thickest in the middle, eyes on top, a tail behind. */
const rayGeometry = (top: Paint, kite: boolean) => {
	const [front, back, half] = kite ? [0.5, 0.32, 0.5] : [0.36, 0.38, 0.5];
	const outline = Array.from({ length: 24 }, (_, k) => {
		const a = (k / 24) * TAU;
		const [c, s] = [Math.cos(a), Math.sin(a)];
		const rx = c > 0 ? front : back;
		const diamond = 1 / (Math.abs(c) / rx + Math.abs(s) / half);
		const oval = 1 / Math.hypot(c / rx, s / half);
		const r = kite && c > 0.85 ? diamond : diamond * 0.6 + oval * 0.4;
		return [r * c, r * s] as const;
	});
	const at: number[] = [];
	const ring = (scale: number, y: number) => outline.map(([x, z]) => [x * scale, y, z * scale] as Xyz);
	const rings = [ring(0.001, 0.075), ring(0.35, 0.06), ring(0.7, 0.035), ring(1, 0.006)];
	for (let r = 0; r < rings.length - 1; r++)
		for (let k = 0; k < outline.length; k++) {
			const [a, b, c, d] = [(rings[r] as Xyz[])[k] as Xyz, (rings[r] as Xyz[])[(k + 1) % outline.length] as Xyz, (rings[r + 1] as Xyz[])[k] as Xyz, (rings[r + 1] as Xyz[])[(k + 1) % outline.length] as Xyz];
			at.push(...a, ...b, ...c, ...b, ...d, ...c);
			// The flat underside.
			at.push(a[0], 0.002, a[2], c[0], 0.002, c[2], b[0], 0.002, b[2], b[0], 0.002, b[2], c[0], 0.002, c[2], d[0], 0.002, d[2]);
		}
	const disc = new THREE.BufferGeometry();
	disc.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	disc.computeVertexNormals();
	const parts: Geo[] = [rig(disc, (x, y, z) => (y < 0.004 ? [0.92, 0.9, 0.86] : typeof top === "function" ? top(x, y, z) : top), RIG.wing)];
	for (const s of [1, -1]) parts.push(rig(lump(0.03, 0.08, 0.07, s * 0.06, [1.2, 0.8, 1], 5, 3), typeof top === "function" ? top(0, 0.07, 0) : top, RIG.wing), rig(new THREE.OctahedronGeometry(0.014, 0).translate(0.09, 0.09, s * 0.06), BLACK, RIG.wing));
	// The tail: a long whip with its barb, or a skate's thick tail with two small fins at its end and thorns down it.
	const reach = kite ? 0.8 : 1.15;
	parts.push(...limbAlong([[-back + 0.03, 0.03, 0], [-back - reach * 0.4, 0.03, 0], [-back - reach, 0.03, 0]], kite ? 0.035 : 0.03, kite ? 0.015 : 0.003, 5).map((g) => rig(g, typeof top === "function" ? top(-0.5, 0.05, 0) : top, RIG.wing)));
	if (kite) for (let n = 0; n < 7; n++) parts.push(rig(new THREE.ConeGeometry(0.012, 0.03, 4).translate(-back - 0.05 - n * 0.09, 0.06, 0), [0.85, 0.8, 0.6], RIG.wing));
	else parts.push(rig(new THREE.ConeGeometry(0.008, 0.08, 3).rotateZ(Math.PI / 2).translate(-back - 0.3, 0.05, 0), [0.25, 0.22, 0.2], RIG.wing));
	return mergeGeometries(parts);
};

/** An eel a unit long out of its den, from its tail at -1 to its snout at 0, nosed +x: a moray, or a wolffish's blunt head. */
const eelGeometry = (paint: Paint, blunt: boolean) => {
	const body = turned(
		blunt
			? [[-1, 0.01], [-0.9, 0.04], [-0.6, 0.07], [-0.3, 0.085], [-0.12, 0.085], [-0.04, 0.07], [0, 0.04]]
			: [[-1, 0.005], [-0.9, 0.03], [-0.5, 0.05], [-0.2, 0.056], [-0.08, 0.05], [-0.02, 0.025], [0.01, 0.008]],
		1.15,
		blunt ? 0.85 : 0.65,
		7,
	);
	const top = blunt ? 0.085 : 0.056;
	const parts: Geo[] = [rig(body, (x, y, z) => (y < -top * 0.55 && x > -0.12 ? [0.35, 0.08, 0.1] : typeof paint === "function" ? paint(x, y, z) : paint), RIG.eel)];
	// The fin running down the back.
	parts.push(rig(fin([[-0.96, top * 0.4], [-0.15, top * 1.1], [-0.14, top * 1.6], [-0.6, top * 1.6], [-0.97, top * 0.9]], 0.01), typeof paint === "function" ? paint(-0.5, top, 0) : paint, RIG.eel));
	// The lower jaw, which opens and closes as it breathes.
	const hinge: [number, number] = [-0.1, -top * 0.5];
	parts.push(rig(lump(0.05, -0.045, -top * 0.7, 0, [1.4, 0.35, blunt ? 1.2 : 0.8], 6, 3), typeof paint === "function" ? paint(-0.05, -top * 0.7, 0) : paint, RIG.jaw, hinge));
	if (blunt) for (const s of [1, -1]) parts.push(rig(new THREE.ConeGeometry(0.01, 0.035, 4).translate(0.005, -0.015, s * 0.025), [0.95, 0.92, 0.8]), rig(new THREE.ConeGeometry(0.01, 0.03, 4).rotateZ(Math.PI).translate(0.0, -top * 0.55, s * 0.022), [0.95, 0.92, 0.8], RIG.jaw, hinge));
	for (const s of [1, -1]) parts.push(rig(new THREE.OctahedronGeometry(0.014, 0).translate(-0.05, top * 0.55, s * top * (blunt ? 0.62 : 0.5)), [0.85, 0.75, 0.3]), rig(new THREE.OctahedronGeometry(0.008, 0).translate(-0.047, top * 0.55, s * (top * (blunt ? 0.62 : 0.5) + 0.006)), BLACK));
	return mergeGeometries(parts);
};
/** The den an eel looks out of: a lump of rock with a dark hole at its front, about the eel's own length across. */
const denGeometry = (rock: Rgb) => {
	const stone = new THREE.DodecahedronGeometry(0.32, 0).scale(1.1, 0.75, 1).translate(-0.24, 0.05, 0);
	const at = stone.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const k = 0.85 + 0.3 * hash(Math.round(at.getX(i) * 50), Math.round(at.getY(i) * 50), Math.round(at.getZ(i) * 50));
		at.setXYZ(i, -0.24 + (at.getX(i) + 0.24) * k, at.getY(i) * k, at.getZ(i) * k);
	}
	return mergeGeometries([rig(stone, (_x, y) => mix(rock, [0.3, 0.33, 0.2], smooth(0.18, 0.3, y))), rig(new THREE.CircleGeometry(0.075, 7).rotateY(Math.PI / 2).translate(0.075, 0.0, 0), [0.03, 0.03, 0.04])]);
};

/** A garden eel a unit tall standing out of the sand, its head bent over like a question mark, facing +x. */
const gardenEelGeometry = () => {
	const spots = (x: number, y: number, z: number): Rgb => (speckle(x, y, z, 40, 3) > 0.62 ? [0.08, 0.07, 0.06] : y > 0.85 ? [0.95, 0.85, 0.45] : [0.94, 0.92, 0.84]);
	const points: Xyz[] = [[0, -0.05, 0], [0, 0.3, 0], [0.01, 0.6, 0], [0.05, 0.84, 0], [0.13, 0.96, 0], [0.22, 0.97, 0], [0.27, 0.93, 0]];
	return mergeGeometries([...limbAlong(points, 0.032, 0.026, 5).map((g) => rig(g, spots, RIG.stalk)), ...[1, -1].map((s) => rig(new THREE.OctahedronGeometry(0.016, 0).translate(0.22, 0.985, s * 0.02), BLACK, RIG.stalk))]);
};
/** A seahorse a unit tall, its tail curled round a blade of grass, its snout toward +x. */
const seahorseGeometry = (skin: Rgb, dots: Rgb) => {
	const paint = (x: number, y: number, z: number): Rgb => (speckle(x, y, z, 50, 5) > 0.75 ? dots : skin);
	const curl: Xyz[] = Array.from({ length: 7 }, (_, n) => [0.05 * Math.cos(n * 1.4), 0.04 + n * 0.035, 0.05 * Math.sin(n * 1.4)]);
	const back: Xyz[] = [[0.02, 0.26, 0], [0.06, 0.38, 0], [0.07, 0.5, 0], [0.03, 0.62, 0], [-0.03, 0.72, 0], [0.0, 0.8, 0]];
	return mergeGeometries([
		...limbAlong(curl, 0.025, 0.03, 4).map((g) => rig(g, paint)),
		...limbAlong([curl[curl.length - 1] as Xyz, ...back], 0.035, 0.07, 6).map((g) => rig(g, paint)),
		rig(lump(0.075, 0.07, 0.48, 0, [1.1, 1.3, 0.8], 6, 4), paint),
		rig(lump(0.06, 0.02, 0.82, 0, [1.2, 0.9, 0.8], 6, 4), paint),
		rig(tube([0.06, 0.82, 0], [0.2, 0.78, 0], 0.022, 0.016, 5), paint),
		rig(new THREE.ConeGeometry(0.03, 0.06, 4).translate(-0.01, 0.9, 0), paint),
		rig(fin([[0, 0], [-0.08, 0.04], [-0.08, -0.06], [0, -0.06]], 0.006).translate(-0.02, 0.56, 0), [0.95, 0.85, 0.6], RIG.flutter, [-0.02, 0.56]),
		...[1, -1].map((s) => rig(new THREE.OctahedronGeometry(0.014, 0).translate(0.06, 0.84, s * 0.05), BLACK)),
	]);
};
/** A sea cucumber a unit long lying along x, knobbed on top; one kind with a crown of feeding tentacles at its front. */
const cucumberGeometry = (skin: Rgb, mark: Rgb, crown: Rgb | null) => {
	const paint = (x: number, y: number, z: number): Rgb => {
		const v = speckle(x, y, z, 14, 9);
		return v > 0.8 ? mark : v > 0.72 ? [0.92, 0.88, 0.75] : mix(shade(skin, 0.8), skin, smooth(0.04, 0.12, y));
	};
	const parts: Geo[] = [rig(turned([[-0.5, 0.02], [-0.42, 0.1], [-0.2, 0.14], [0.15, 0.13], [0.4, 0.1], [0.5, 0.04]], 0.75, 1, 8).translate(0, 0.1, 0), paint, RIG.eel)];
	for (let n = 0; n < 12; n++) parts.push(rig(new THREE.ConeGeometry(0.025, 0.05, 4).translate(-0.38 + n * 0.068, 0.2 - 0.03 * Math.abs(n - 5.5) * 0.06, (n % 2 ? 1 : -1) * 0.05), paint, RIG.eel));
	if (crown) for (let k = 0; k < 8; k++) parts.push(...limbAlong([[0.48, 0.12, 0], [0.55 + 0.06 * Math.cos((k / 8) * TAU), 0.2 + 0.08 * Math.sin((k / 8) * TAU), 0.1 * Math.sin((k / 8) * TAU)], [0.62 + 0.08 * Math.cos((k / 8) * TAU), 0.22 + 0.14 * Math.sin((k / 8) * TAU), 0.16 * Math.sin((k / 8) * TAU)]], 0.02, 0.008, 4).map((g) => rig(g, crown, RIG.flutter, [0.5, 0.12], k)));
	return mergeGeometries(parts);
};

/** The animals of the bottom there are: what each is called in the guide, its size in the world's units, its model and how it is shown. */
const CRITTERS = {
	reefCrab: { guide: "reefcrab", size: 0.045, make: () => crabGeometry([0.5, 0.14, 0.1], [0.82, 0.55, 0.42], 0.35, true), den: "" },
	kingCrab: { guide: "kingcrab", size: 0.075, make: () => crabGeometry([0.72, 0.16, 0.1], [0.9, 0.78, 0.6], 1.05, true), den: "" },
	spiny: { guide: "spinylobster", size: 0.07, make: () => lobsterGeometry([0.55, 0.3, 0.16], [0.95, 0.85, 0.55], [0.62, 0.38, 0.22], false), den: "" },
	lobster: { guide: "lobster", size: 0.07, make: () => lobsterGeometry([0.12, 0.17, 0.32], [0.45, 0.55, 0.75], [0.72, 0.32, 0.18], true), den: "" },
	dayOctopus: { guide: "octopus", size: 0.12, make: () => octopusGeometry([0.55, 0.22, 0.3], [0.3, 0.1, 0.2], [0.7, 0.62, 0.46], [0.4, 0.34, 0.24]), den: "" },
	curledOctopus: { guide: "curledoctopus", size: 0.1, make: () => octopusGeometry([0.8, 0.36, 0.2], [0.55, 0.2, 0.12], [0.86, 0.76, 0.62], [0.65, 0.45, 0.35]), den: "" },
	stingray: { guide: "stingray", size: 0.2, make: () => rayGeometry((x, y, z) => (speckle(x, y, z, 16) > 0.85 ? [0.24, 0.22, 0.2] : [0.38, 0.34, 0.28]), false), den: "" },
	thornback: { guide: "thornback", size: 0.15, make: () => rayGeometry((x, y, z) => (speckle(x, y, z, 22, 1) > 0.78 ? [0.88, 0.8, 0.6] : speckle(x, y, z, 22, 2) > 0.85 ? [0.25, 0.2, 0.14] : [0.56, 0.45, 0.3]), true), den: "" },
	moray: { guide: "moray", size: 0.17, make: () => eelGeometry((x, y, z) => (speckle(x, y, z, 45, 7) > 0.55 ? [0.15, 0.12, 0.1] : [0.9, 0.86, 0.66]), false), den: "x" },
	wolffish: { guide: "wolffish", size: 0.17, make: () => eelGeometry((x, y) => (Math.sin(x * 34) > 0.3 && y > -0.03 ? [0.26, 0.3, 0.34] : y > 0 ? [0.5, 0.55, 0.6] : [0.66, 0.68, 0.7]), true), den: "x" },
	gardenEel: { guide: "gardeneel", size: 0.065, make: gardenEelGeometry, den: "y" },
	seahorse: { guide: "seahorse", size: 0.04, make: () => seahorseGeometry([0.98, 0.72, 0.2], [1, 0.95, 0.85]), den: "" },
	leopardCucumber: { guide: "cucumber", size: 0.07, make: () => cucumberGeometry([0.76, 0.66, 0.45], [0.2, 0.15, 0.1], null), den: "" },
	orangeCucumber: { guide: "orangecucumber", size: 0.06, make: () => cucumberGeometry([0.34, 0.22, 0.16], [0.2, 0.12, 0.08], [1, 0.55, 0.15]), den: "" },
} as const;
type CritterKind = keyof typeof CRITTERS;

// ---------------------------------------------------------------------------------------------------------------
// What settles on what is built: pieces stood on the steel at their spots, swaying, riding the swell with it.
// ---------------------------------------------------------------------------------------------------------------

const GROW = `
attribute vec3 aTint;
attribute vec2 iMid;
uniform float uSway;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(position, 1.);
	vec3 foot = m[3].xyz;
	float up = position.y * position.y * uSway * length(m[1].xyz);
	w.x += up * sin(uTime * 1.1 + foot.x * 7. + foot.z * 4. + position.y * 2.);
	w.z += up * cos(uTime * .9 + foot.z * 6. + position.y * 1.6) * .7;
	vec3 s = swell(iMid, 0.);
	vec2 slope = s.yz * .15;
	w.y += s.x + dot(slope, w.xz - iMid);
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal + vec3(-slope.x, 0., -slope.y));
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;
/** Growth pieces, each about its own foot with its outward face up +y, a unit across. */
const GROWTH = {
	// Barnacles: little volcanoes of shell, grey-white, dark in the mouth.
	barnacles: {
		sway: 0,
		make: () =>
			[0, 1, 2, 3, 4, 5].flatMap((n) => {
				const [x, z, k] = [0.3 * Math.cos(n * 1.3) * (n ? 1 : 0), 0.3 * Math.sin(n * 1.3) * (n ? 1 : 0), 0.7 + 0.3 * Math.sin(n * 2.1)];
				return [paintOn(new THREE.CylinderGeometry(0.06 * k, 0.15 * k, 0.16 * k, 6).translate(x, 0.08 * k, z), [0.72, 0.7, 0.64]), paintOn(new THREE.CircleGeometry(0.05 * k, 6).rotateX(-Math.PI / 2).translate(x, 0.161 * k, z), [0.18, 0.17, 0.16])];
			}),
	},
	mussels: { sway: 0, make: () => [0, 1, 2, 3, 4, 5].map((n) => paintOn(lump(0.16, 0.25 * Math.cos(n * 1.1), 0.08, 0.25 * Math.sin(n * 1.1), [1.6, 0.55, 0.8], 5, 3).rotateY(n * 1.3), n % 2 ? [0.1, 0.12, 0.22] : [0.16, 0.18, 0.3])) },
	/** In warm water a magenta anemone with green tentacles; in cold, plumose anemones stand white on the steel. */
	anemone: { sway: 0.4, make: () => [paintOn(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 6).translate(0, 0.15, 0), [0.8, 0.2, 0.42]), ...Array.from({ length: 10 }, (_, n) => paintOn(new THREE.ConeGeometry(0.05, 0.4, 3).translate(0, 0.2, 0).rotateZ(0.7).rotateY((n / 10) * TAU).translate(0, 0.3, 0), (_x, y) => mix([0.55, 0.62, 0.35], [0.9, 0.92, 0.6], smooth(0.35, 0.6, y))))] },
	plumose: { sway: 0.3, make: () => [paintOn(new THREE.CylinderGeometry(0.12, 0.16, 0.55, 6).translate(0, 0.27, 0), [0.94, 0.92, 0.88]), ...Array.from({ length: 6 }, (_, n) => paintOn(lump(0.13, 0.13 * Math.cos(n), 0.62, 0.13 * Math.sin(n), [1, 0.6, 1], 5, 3), [0.98, 0.96, 0.92]))] },
	coral: {
		sway: 0,
		make: () => [
			...[0, 1, 2, 3].map((n) => paintOn(new THREE.CylinderGeometry(0.04, 0.07, 0.6, 5).translate(0, 0.3, 0).rotateZ(0.35 * Math.cos(n * 1.7)).rotateX(0.35 * Math.sin(n * 1.7)), (_x, y) => mix([0.85, 0.45, 0.25], [1, 0.85, 0.7], smooth(0.35, 0.6, y)))),
			paintOn(lump(0.25, 0.25, 0.1, -0.15, [1, 0.6, 1], 6, 3), [0.6, 0.75, 0.42]),
			paintOn(lump(0.18, -0.25, 0.08, 0.2, [1, 0.6, 1], 6, 3), [0.85, 0.35, 0.55]),
		],
	},
	kelp: { sway: 0.35, make: () => [0, 1, 2].map((n) => paintOn(new THREE.BoxGeometry(0.2, 1, 0.02).translate(0, 0.5, 0).rotateZ(0.25 * (n - 1)).rotateY(n * 1.1), (_x, y) => mix([0.36, 0.3, 0.1], [0.52, 0.45, 0.16], smooth(0.2, 0.9, y)))) },
	sponge: { sway: 0, make: () => [paintOn(lump(0.3, 0, 0.12, 0, [1.2, 0.5, 1], 6, 3), [0.95, 0.72, 0.2]), paintOn(lump(0.2, 0.25, 0.1, 0.15, [1, 0.6, 1], 5, 3), [0.92, 0.5, 0.15])] },
} as const;
type GrowthKind = keyof typeof GROWTH;

// ---------------------------------------------------------------------------------------------------------------
// The reef, near the eye.
// ---------------------------------------------------------------------------------------------------------------

/** Something on the bottom that life gathers round: a coral head, a rock, a stand of kelp, open sand, a build. */
export interface Home {
	kind: "coral" | "stag" | "rock" | "ledge" | "kelp" | "sand" | "grass" | "anemone" | "plumose" | "clam" | "sponge" | "build";
	x: number;
	y: number;
	z: number;
	/** How big it is across. */
	size: number;
	warm: boolean;
	/** For a build: which. */
	build?: string;
}
/** Something built under the water, in the town's own frame: a dome, a stack of sea rooms, a hull. */
export interface Structure {
	kind: "dome" | "room" | "hull";
	x: number;
	z: number;
	/** The height of its floor (a stack's top level's), over the still sea. */
	floor: number;
	/** How many levels; for a dome, 1. */
	levels?: number;
	/** Each level's edges that open into tunnels; for a dome, its own. */
	joins?: readonly (readonly boolean[])[];
	/** How far grown over: 0 bare to 3 (fieldguide.ts `growthStage`). */
	stage?: number;
	/** For each of its six edges, whether open water lies across it (no deck, room or dome): fish come close only there. */
	open?: readonly boolean[];
	warm: boolean;
}

interface Fish {
	home: [number, number, number, number];
	path: [number, number, number, number];
	form: [number, number, number, number];
	peck: [number, number, number, number];
	mid: [number, number];
}
interface Critter {
	kind: CritterKind;
	x: number;
	z: number;
	/** Seed: everything it does is worked out from this and the clock. */
	seed: number;
	/** How far it wanders from home. */
	range: number;
	/** Where it is looking out from, for those in dens: the way the den faces. */
	face: number;
	/** For garden eels: how far up out of the sand. */
	out: number;
}

const DOME = { radius: 0.8, knee: 0.035 } as const;
const ROOM = { radius: 0.82, height: 0.3, apothem: 0.82 * Math.cos(Math.PI / 6), sill: 0.05, head: 0.255 } as const;
const HULL_BOTTOM = -0.6;

export const createReef = (scene: TessellateScene, floorAt: (x: number, z: number) => number, floorTop: number) => {
	// Small and many: none of it casts a shadow (that would draw every one of them twice), as the sea rooms' glass does not.
	const unshadowed = (material: THREE.ShaderMaterial) => {
		delete material.userData.depth;
		return material;
	};
	const swimming = unshadowed(scene.shader(SWIM, LIVING));
	const makeFish = (kind: FishKind, room: number) => {
		const shape = fishGeometry(FISH[kind].form as FishForm);
		const geometry = new THREE.InstancedBufferGeometry();
		for (const name of ["position", "normal", "aTint"]) geometry.setAttribute(name, shape.getAttribute(name));
		const buffers = { iHome: 4, iPath: 4, iForm: 4, iPeck: 4, iMid: 2 } as const;
		for (const [name, size] of Object.entries(buffers)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(room * size), size).setUsage(THREE.DynamicDrawUsage));
		geometry.instanceCount = 0;
		const mesh = scene.adopt(new THREE.Mesh(geometry, swimming));
		mesh.visible = false;
		return { mesh, geometry, room, list: [] as Fish[], kind };
	};
	type School = ReturnType<typeof makeFish>;
	/** Each kind of fish twice over: those of the bottom (in the world's frame, slid with it) and those round what is built (in the town's). */
	const ROOMS: Record<FishKind, [number, number]> = { tang: [100, 90], parrot: [30, 30], wrasse: [100, 60], chromis: [300, 200], sergeant: [120, 110], clown: [40, 0], butterfly: [40, 40], grouper: [12, 8], snapper: [120, 140], cod: [30, 30], pollock: [160, 200], cuckoo: [50, 60], ballan: [40, 40], lump: [20, 20] };
	const kinds = Object.keys(FISH) as FishKind[];
	const bottomFish = Object.fromEntries(kinds.map((k) => [k, makeFish(k, ROOMS[k][0])])) as Record<FishKind, School>;
	const builtFish = Object.fromEntries(kinds.filter((k) => ROOMS[k][1] > 0).map((k) => [k, makeFish(k, ROOMS[k][1])])) as Partial<Record<FishKind, School>>;
	const flush = (school: School) => {
		const g = school.geometry;
		const n = Math.min(school.list.length, school.room);
		const [home, path, form, peck, mid] = (["iHome", "iPath", "iForm", "iPeck", "iMid"] as const).map((name) => g.getAttribute(name) as THREE.InstancedBufferAttribute);
		for (let i = 0; i < n; i++) {
			const f = school.list[i] as Fish;
			(home as THREE.InstancedBufferAttribute).set(f.home, i * 4);
			(path as THREE.InstancedBufferAttribute).set(f.path, i * 4);
			(form as THREE.InstancedBufferAttribute).set(f.form, i * 4);
			(peck as THREE.InstancedBufferAttribute).set(f.peck, i * 4);
			(mid as THREE.InstancedBufferAttribute).set(f.mid, i * 2);
		}
		for (const a of [home, path, form, peck, mid]) (a as THREE.InstancedBufferAttribute).needsUpdate = true;
		g.instanceCount = n;
		// How high the highest of them ever swims (see `SWIM`): its home, its rise and fall, and its own length over.
		let top = -Infinity;
		for (let i = 0; i < n; i++) {
			const f = school.list[i] as Fish;
			// One that rides the swell with something afloat is as high as the sea is: never counted as sunk.
			top = f.peck[3] > 0.5 ? Infinity : Math.max(top, f.home[1] + Math.abs(f.path[2]) + 4 * Math.abs(f.form[0]) + 0.2);
		}
		scene.sink(school.mesh, top);
	};

	// The bottom's animals: an instanced mesh each, walked here frame by frame.
	const crawl = unshadowed(scene.shader(CRAWL, LIVING));
	const dens = { x: unshadowed(scene.shader(`#define DEN_X\n${CRAWL}`, LIVING)), y: unshadowed(scene.shader(`#define DEN_Y\n${CRAWL}`, LIVING)) };
	const CRITTER_ROOM: Record<CritterKind, number> = { reefCrab: 24, kingCrab: 16, spiny: 12, lobster: 10, dayOctopus: 3, curledOctopus: 3, stingray: 5, thornback: 5, moray: 8, wolffish: 6, gardenEel: 60, seahorse: 18, leopardCucumber: 14, orangeCucumber: 14 };
	const critterMeshes = Object.fromEntries(
		(Object.keys(CRITTERS) as CritterKind[]).map((kind) => {
			const spec = CRITTERS[kind];
			const geometry = spec.make();
			const room = CRITTER_ROOM[kind];
			geometry.setAttribute("iGait", new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage));
			const mesh = scene.adopt(new THREE.InstancedMesh(geometry, spec.den === "x" ? dens.x : spec.den === "y" ? dens.y : crawl, room));
			mesh.count = 0;
			mesh.visible = false;
			// They keep to the floor, and none stands a metre off it.
			scene.sink(mesh, floorTop + 1);
			return [kind, mesh];
		}),
	) as unknown as Record<CritterKind, THREE.InstancedMesh>;
	// The dens the eels look out of, stood where each eel is.
	const denRock = (rock: Rgb) => {
		const g = denGeometry(rock);
		g.setAttribute("iGait", new THREE.InstancedBufferAttribute(new Float32Array(16 * 4), 4));
		const mesh = scene.sink(scene.adopt(new THREE.InstancedMesh(g, crawl, 16)), floorTop + 1);
		mesh.count = 0;
		mesh.visible = false;
		return mesh;
	};
	const denMesh = denRock([0.3, 0.32, 0.34]);
	let critters: Critter[] = [];

	// What grows on what is built.
	const growthMeshes = Object.fromEntries(
		(Object.keys(GROWTH) as GrowthKind[]).map((kind) => {
			const geometry = mergeGeometries(GROWTH[kind].make());
			const room = 1400;
			geometry.setAttribute("iMid", new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2));
			const mesh = scene.adopt(new THREE.InstancedMesh(geometry, unshadowed(scene.shader(GROW, LIVING, swaying(GROWTH[kind].sway))), room));
			mesh.count = 0;
			mesh.visible = false;
			return [kind, mesh];
		}),
	) as unknown as Record<GrowthKind, THREE.InstancedMesh>;

	/** What is near enough to be entered in the guide: where each kind is, as last laid. */
	let sights: { guide: string; x: number; y: number; z: number; frame: "world" | "town" }[] = [];
	const rand = (x: number, z: number, k: number) => hash(Math.round(x * 97), Math.round(z * 97), k);

	/** A fish round a home: `r` out, `rise` up and down, `rate` radians a second round, `jerk` how much it stops and starts. */
	const cruiser = (kind: FishKind, x: number, y: number, z: number, r: number, rate: number, rise: number, jerk: number, seed: number, mid: [number, number] | null = null, squash = 0.75, wobble = 0.25): Fish => ({
		home: [x, y, z, r],
		path: [rate * (hash(seed, 3) > 0.5 ? 1 : -1), hash(seed, 4) * TAU * 4, rise, jerk],
		form: [FISH[kind].size * (0.85 + 0.3 * hash(seed, 5)), squash, hash(seed, 6) * TAU, wobble],
		peck: [0, 0, 0, mid ? 1 : 0],
		mid: mid ?? [0, 0],
	});
	/** A fish picking at a surface: `a` the way the surface faces (round from +x), `tilt` how far it faces up. */
	const pecker = (kind: FishKind, x: number, y: number, z: number, a: number, tilt: number, along: number, rise: number, seed: number, mid: [number, number] | null = null): Fish => ({
		home: [x, y, z, along],
		path: [0.25 + 0.35 * hash(seed, 7), hash(seed, 8) * TAU * 4, rise, 0],
		form: [FISH[kind].size * (0.85 + 0.3 * hash(seed, 5)), 1, 0, 0],
		peck: [1, a, tilt, mid ? 1 : 0],
		mid: mid ?? [0, 0],
	});
	/** Whether the fish of the open bottom are laid round its homes: off where the living bottom's schools swim (ecology.ts). */
	let wild = true;
	const FISH_GUIDES = new Set<string>(Object.values(FISH).map((f) => f.guide));
	const add = (set: Partial<Record<FishKind, School>>, kind: FishKind, fish: Fish) => {
		if (!wild && set === bottomFish) return;
		const school = set[kind];
		if (school && school.list.length < school.room) school.list.push(fish);
	};
	/** A shoal milling round one middle: the same way round at much the same pace, each a little apart. */
	const shoal = (set: Partial<Record<FishKind, School>>, kind: FishKind, n: number, x: number, y: number, z: number, r: number, rate: number, depth: number, seed: number, mid: [number, number] | null = null) => {
		const way = hash(seed, 11) > 0.5 ? 1 : -1;
		const phase = hash(seed, 12) * TAU;
		for (let k = 0; k < n; k++) {
			const s = seed * 31 + k;
			const fish = cruiser(kind, x, y + (hash(s, 1) - 0.5) * depth, z, r * (0.75 + 0.5 * hash(s, 2)), rate * (0.9 + 0.2 * hash(s, 9)), depth * 0.25, 0.15, s, mid, 0.85, 0.12);
			fish.path[0] = Math.abs(fish.path[0]) * way;
			fish.path[1] = phase + (k / n) * 2.4 + hash(s, 10) * 0.5;
			fish.form[2] = hash(seed, 13) * TAU;
			add(set, kind, fish);
		}
	};
	/** Height to keep over the bottom for a path round a home: the highest ground under it, sampled round. */
	const clearOver = (x: number, z: number, r: number) => {
		let top = floorAt(x, z);
		for (let k = 0; k < 6; k++) top = Math.max(top, floorAt(x + r * Math.cos((k / 6) * TAU), z + r * Math.sin((k / 6) * TAU)));
		return top;
	};

	/** Fills the bottom round the eye with fish and animals, from the homes the seabed has just laid. */
	const lay = (homes: readonly Home[], cx: number, cz: number) => {
		for (const school of Object.values(bottomFish)) school.list.length = 0;
		critters = [];
		const sightsHere: typeof sights = [];
		const seen = (guide: string, x: number, y: number, z: number) => void (wild || !FISH_GUIDES.has(guide) ? sightsHere.push({ guide, x, y, z, frame: "world" }) : 0);
		let eelColonies = 0;
		// Nearest first: what there is room for is filled from the eye outward.
		const near = homes.map((h) => ({ h, far: Math.hypot(h.x - cx, h.z - cz) })).filter((one) => one.far < 10 || one.h.kind === "build").sort((a, b) => a.far - b.far);
		for (const { h } of near) {
			const [p, q, s] = [rand(h.x, h.z, 1), rand(h.x, h.z, 2), Math.round(h.x * 131 + h.z * 71)];
			if (h.warm) {
				if (h.kind === "stag" && p < 0.55) {
					// A cloud of chromis hanging over the branches.
					const top = h.y + h.size * 0.9;
					const n = 4 + Math.floor(q * 7);
					for (let k = 0; k < n; k++) add(bottomFish, "chromis", cruiser("chromis", h.x + (hash(s, k) - 0.5) * h.size, top + 0.06 + 0.14 * hash(s, k + 9), h.z + (hash(s, k + 4) - 0.5) * h.size, 0.05 + 0.1 * hash(s, k + 2), 0.5 + 0.6 * hash(s, k + 3), 0.04, 0.85, s + k));
					seen("chromis", h.x, top, h.z);
				} else if (h.kind === "coral" && p < 0.75) {
					const top = clearOver(h.x, h.z, h.size + 0.1) + h.size * 0.7;
					const pick = q;
					// Now and then a school of snapper hanging over the reef, higher up.
					if (rand(h.x, h.z, 3) < 0.06) {
						shoal(bottomFish, "snapper", 9, h.x, top + 0.45, h.z, 0.6 + 0.4 * p, 0.2, 0.25, s + 77);
						seen("snapper", h.x, top, h.z);
					}
					if (pick < 0.25) {
						for (let k = 0; k < 2; k++) add(bottomFish, "tang", cruiser("tang", h.x, top + 0.05, h.z, h.size * 0.7 + 0.12, 0.35, 0.05, 0.55, s + k, null, 0.7, 0.4));
						seen("tang", h.x, top, h.z);
					} else if (pick < 0.42) {
						for (let k = 0; k < 2; k++) add(bottomFish, "butterfly", cruiser("butterfly", h.x, top + 0.02, h.z, h.size * 0.6 + 0.08, 0.3, 0.03, 0.7, s + k * 3, null, 0.6, 0.3));
						seen("butterflyfish", h.x, top, h.z);
					} else if (pick < 0.62) {
						for (let k = 0; k < 4; k++) add(bottomFish, "sergeant", cruiser("sergeant", h.x, top + 0.06, h.z, h.size * 0.6 + 0.1, 0.45, 0.06, 0.6, s + k * 7));
						seen("sergeant", h.x, top, h.z);
					} else if (pick < 0.8) {
						for (let k = 0; k < 3; k++) add(bottomFish, "wrasse", cruiser("wrasse", h.x, top, h.z, h.size * 0.8 + 0.1, 0.9, 0.05, 0.75, s + k * 5, null, 0.6, 0.5));
						seen("wrasse", h.x, top, h.z);
					} else {
						// A parrotfish at the coral, biting at it.
						const a = q * TAU * 7;
						add(bottomFish, "parrot", pecker("parrot", h.x + Math.cos(a) * h.size * 0.45, h.y + h.size * 0.35, h.z + Math.sin(a) * h.size * 0.45, a, 0.3, 0.06, 0.03, s));
						seen("parrotfish", h.x, h.y, h.z);
					}
				} else if ((h.kind === "rock" || h.kind === "ledge") && p < 0.5) {
					if (q < 0.12 && h.size > 0.25) {
						// A grouper hanging by the rock.
						add(bottomFish, "grouper", cruiser("grouper", h.x, clearOver(h.x, h.z, 0.3) + 0.12 + h.size * 0.3, h.z, 0.15 + 0.1 * p, 0.06, 0.02, 0.8, s, null, 0.5, 0.2));
						seen("grouper", h.x, h.y, h.z);
					} else if (q < 0.3) critters.push({ kind: "moray", x: h.x, z: h.z, seed: s, range: 0, face: q * TAU * 5, out: 0 });
					else if (q < 0.45) critters.push({ kind: "spiny", x: h.x, z: h.z, seed: s, range: 0.08, face: 0, out: 0 });
					else if (q < 0.55) critters.push({ kind: "reefCrab", x: h.x, z: h.z, seed: s, range: 0.12, face: 0, out: 0 });
					else if (q < 0.6) critters.push({ kind: "dayOctopus", x: h.x, z: h.z, seed: s, range: 0.5, face: 0, out: 0 });
					else if (q < 0.85) {
						for (let k = 0; k < 2; k++) add(bottomFish, "wrasse", cruiser("wrasse", h.x, clearOver(h.x, h.z, 0.3) + 0.08 + h.size * 0.4, h.z, 0.2, 0.8, 0.04, 0.75, s + k));
						seen("wrasse", h.x, h.y, h.z);
					}
				} else if (h.kind === "anemone") {
					// Clownfish in their anemone, never more than a hand's breadth from it.
					for (let k = 0; k < 2 + Math.floor(p * 2); k++) add(bottomFish, "clown", cruiser("clown", h.x, h.y + h.size * 0.45, h.z, h.size * 0.25, 0.7, h.size * 0.12, 0.85, s + k, null, 0.8, 0.5));
					seen("clownfish", h.x, h.y, h.z);
					seen("anemone", h.x, h.y, h.z);
				} else if (h.kind === "clam") seen("clam", h.x, h.y, h.z);
				else if (h.kind === "grass" && p < 0.3) critters.push({ kind: "seahorse", x: h.x, z: h.z, seed: s, range: 0, face: q * TAU, out: 0 });
				else if (h.kind === "sand") {
					if (p < 0.08) critters.push({ kind: "stingray", x: h.x, z: h.z, seed: s, range: 1.2, face: q * TAU, out: 0 });
					else if (p < 0.2) critters.push({ kind: "leopardCucumber", x: h.x, z: h.z, seed: s, range: 0.05, face: q * TAU, out: 0 });
					else if (p < 0.26 && eelColonies < 2) {
						// A colony of garden eels standing out of the sand.
						eelColonies++;
						for (let k = 0; k < 26; k++) {
							const [a, r] = [hash(s, k) * TAU, 0.05 + 0.35 * Math.sqrt(hash(s, k + 40))];
							critters.push({ kind: "gardenEel", x: h.x + r * Math.cos(a), z: h.z + r * Math.sin(a), seed: s + k, range: 0, face: hash(s, 3) * TAU + (hash(s, k + 70) - 0.5) * 0.6, out: 1 });
						}
					}
				}
			} else {
				if ((h.kind === "rock" || h.kind === "ledge" || h.kind === "plumose") && p < 0.7) {
					const top = clearOver(h.x, h.z, 0.3);
					if (q < 0.14 && h.size > 0.1) critters.push({ kind: "wolffish", x: h.x, z: h.z, seed: s, range: 0, face: q * TAU * 5, out: 0 });
					else if (q < 0.26) critters.push({ kind: "kingCrab", x: h.x, z: h.z, seed: s, range: 0.25, face: 0, out: 0 });
					else if (q < 0.34) critters.push({ kind: "lobster", x: h.x, z: h.z, seed: s, range: 0.06, face: 0, out: 0 });
					else if (q < 0.38) critters.push({ kind: "curledOctopus", x: h.x, z: h.z, seed: s, range: 0.4, face: 0, out: 0 });
					else if (q < 0.45) critters.push({ kind: "orangeCucumber", x: h.x + 0.1, z: h.z, seed: s, range: 0.02, face: q * TAU, out: 0 });
					else if (q < 0.53) {
						add(bottomFish, "lump", cruiser("lump", h.x, h.y + h.size * 0.5 + 0.03, h.z, 0.02, 0.05, 0.005, 0.9, s, null, 1, 0));
						seen("lumpsucker", h.x, h.y, h.z);
					} else if (q < 0.7) {
						add(bottomFish, "cod", cruiser("cod", h.x, top + 0.12 + 0.1 * p, h.z, 0.25 + 0.2 * p, 0.12, 0.04, 0.7, s, null, 0.6, 0.3));
						seen("cod", h.x, h.y, h.z);
					} else if (q < 0.86) {
						for (let k = 0; k < 2; k++) add(bottomFish, k ? "ballan" : "cuckoo", cruiser(k ? "ballan" : "cuckoo", h.x, top + 0.08, h.z, 0.18 + 0.1 * k, 0.4, 0.04, 0.7, s + k));
						seen("cuckoo", h.x, h.y, h.z);
						seen("ballan", h.x, h.y, h.z);
					} else {
						shoal(bottomFish, "pollock", 10 + Math.floor(p * 12), h.x, top + 0.45, h.z, 0.7 + 0.4 * p, 0.22, 0.3, s);
						seen("pollock", h.x, top, h.z);
					}
					if (h.kind === "plumose") seen("plumose", h.x, h.y, h.z);
				} else if (h.kind === "kelp" && p < 0.45) {
					// Among the fronds: saithe shoaling through, wrasse picking at the stalks.
					const mid = h.y + 0.6 + 0.8 * q;
					if (q < 0.45) {
						shoal(bottomFish, "pollock", 8 + Math.floor(p * 20), h.x, mid, h.z, 0.6 + q, 0.25, 0.4, s);
						seen("pollock", h.x, mid, h.z);
					} else {
						add(bottomFish, "cuckoo", cruiser("cuckoo", h.x, h.y + 0.25, h.z, 0.15, 0.35, 0.1, 0.7, s, null, 0.7, 0.5));
						add(bottomFish, "ballan", cruiser("ballan", h.x, h.y + 0.4, h.z, 0.22, 0.3, 0.12, 0.6, s + 1, null, 0.7, 0.4));
						seen("cuckoo", h.x, h.y, h.z);
					}
				} else if (h.kind === "sand") {
					if (p < 0.08) critters.push({ kind: "thornback", x: h.x, z: h.z, seed: s, range: 1, face: q * TAU, out: 0 });
					else if (p < 0.16) critters.push({ kind: "kingCrab", x: h.x, z: h.z, seed: s, range: 0.4, face: 0, out: 0 });
				}
			}
			// Built things on the bottom draw the most.
			if (h.kind === "build") {
				const top = clearOver(h.x, h.z, 1.6);
				if (h.warm) {
					shoal(bottomFish, "snapper", 10, h.x, top + 0.6, h.z, 1.4, 0.22, 0.5, s);
					shoal(bottomFish, "chromis", 14, h.x, top + 0.25, h.z, 0.8, 0.5, 0.25, s + 1);
					for (let k = 0; k < 4; k++) add(bottomFish, "sergeant", cruiser("sergeant", h.x, top + 0.15, h.z, 0.6 + 0.4 * hash(s, k), 0.4, 0.08, 0.6, s + k * 5));
					add(bottomFish, "grouper", cruiser("grouper", h.x + 0.4, top + 0.2, h.z - 0.3, 0.3, 0.07, 0.03, 0.8, s + 9, null, 0.6, 0.2));
					if (h.build === "habitat") for (let k = 0; k < 2; k++) critters.push({ kind: "moray", x: h.x + (k ? 1.3 : -1.1), z: h.z + (k ? 0.6 : 1.0), seed: s + k, range: 0, face: k ? 0.4 : 2.6, out: 0 });
					for (const id of ["snapper", "chromis", "sergeant", "grouper"]) seen(id, h.x, top, h.z);
				} else {
					shoal(bottomFish, "pollock", 22, h.x, top + 0.8, h.z, 1.5, 0.2, 0.8, s);
					for (let k = 0; k < 3; k++) add(bottomFish, "cod", cruiser("cod", h.x, top + 0.2, h.z, 0.7 + 0.4 * hash(s, k), 0.1, 0.06, 0.6, s + k * 3, null, 0.6, 0.3));
					add(bottomFish, "cuckoo", cruiser("cuckoo", h.x, top + 0.15, h.z, 0.5, 0.35, 0.06, 0.7, s + 2));
					if (h.build === "habitat") critters.push({ kind: "wolffish", x: h.x + 1.3, z: h.z + 0.6, seed: s, range: 0, face: 0.4, out: 0 });
					for (const id of ["pollock", "cod", "cuckoo"]) seen(id, h.x, top, h.z);
				}
			}
		}
		for (const c of critters) seen(CRITTERS[c.kind].guide, c.x, floorAt(c.x, c.z), c.z);
		for (const school of Object.values(bottomFish)) flush(school);
		for (const [kind, mesh] of Object.entries(critterMeshes) as [CritterKind, THREE.InstancedMesh][]) mesh.count = Math.min(critters.filter((c) => c.kind === kind).length, CRITTER_ROOM[kind]);
		sights = [...sights.filter((one) => one.frame === "town"), ...sightsHere];
	};

	// ── Round what is built ────────────────────────────────────────────────────────────────────────────────────
	const growing: Record<GrowthKind, { m: THREE.Matrix4; mid: [number, number] }[]> = { barnacles: [], mussels: [], anemone: [], plumose: [], coral: [], kelp: [], sponge: [] };
	const UP = new THREE.Vector3(0, 1, 0);
	const [qa, qb, va, sa] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
	/** A growth piece on a surface at a point, facing out along `n`, `size` across. */
	const grow = (kind: GrowthKind, x: number, y: number, z: number, n: THREE.Vector3, size: number, spin: number, mid: [number, number], tall = size) => {
		qa.setFromUnitVectors(UP, n);
		qb.setFromAxisAngle(UP, spin);
		growing[kind].push({ m: new THREE.Matrix4().compose(va.set(x, y, z), qa.multiply(qb), sa.set(size, tall, size)), mid });
	};
	/** Fills the water round what is built near the eye: fish about it and on it, and what grows over it. */
	const gather = (all: readonly Structure[], cx: number, cz: number) => {
		for (const school of Object.values(builtFish)) school.list.length = 0;
		for (const list of Object.values(growing)) list.length = 0;
		const sightsHere: typeof sights = [];
		const seen = (guide: string, x: number, y: number, z: number) => sightsHere.push({ guide, x, y, z, frame: "town" });
		const out = new THREE.Vector3();
		for (const st of all) {
			if (Math.hypot(st.x - cx, st.z - cz) > (st.kind === "hull" ? 7 : 12)) continue;
			const s = Math.round(st.x * 53 + st.z * 97);
			const mid: [number, number] = [st.x, st.z];
			const stage = st.stage ?? 0;
			const warm = st.warm;
			if (st.kind === "dome") {
				const R = DOME.radius;
				const y0 = st.floor;
				// A shoal milling under it, clear of the town's hulls and rooms beside it, and loners hanging under it.
				if (warm) {
					shoal(builtFish, "snapper", 16, st.x, y0 - 0.42, st.z, R + 0.3, 0.16, 0.2, s, mid);
					shoal(builtFish, "chromis", 18, st.x, y0 - 0.2, st.z, R * 0.55, 0.35, 0.1, s + 1, mid);
					add(builtFish, "grouper", cruiser("grouper", st.x, y0 - 0.6, st.z, 0.35, 0.05, 0.04, 0.8, s + 2, mid, 0.7, 0.2));
					for (const id of ["snapper", "chromis", "grouper"]) seen(id, st.x, y0, st.z);
				} else {
					shoal(builtFish, "pollock", 26, st.x, y0 - 0.45, st.z, R + 0.35, 0.14, 0.25, s, mid);
					add(builtFish, "cod", cruiser("cod", st.x, y0 - 0.3, st.z, 0.4, 0.06, 0.05, 0.7, s + 2, mid, 0.7, 0.2));
					add(builtFish, "cod", cruiser("cod", st.x, y0 - 0.65, st.z, 0.6, 0.05, 0.05, 0.7, s + 5, mid, 0.7, 0.2));
					for (const id of ["pollock", "cod"]) seen(id, st.x, y0, st.z);
				}
				// Out past the glass where there is open water (no deck or dome beside it), fish drifting by at all heights:
				// what is seen from inside. And grazers at the ribs there, picking at what grows on the steel between the panes.
				const open = [0, 1, 2, 3, 4, 5].filter((e) => st.open?.[e] ?? true);
				const facing = (k: number) => ((open[Math.floor(hash(s, k) * open.length)] ?? 0) * Math.PI) / 3;
				const passing: FishKind[] = open.length ? (warm ? ["tang", "tang", "tang", "butterfly", "butterfly", "sergeant", "sergeant", "sergeant", "wrasse", "wrasse", "parrot", "chromis", "chromis", "chromis", "chromis", "snapper"] : ["cod", "cuckoo", "cuckoo", "ballan", "ballan", "pollock", "pollock", "pollock", "pollock", "cod", "lump"]) : [];
				[...passing, ...passing].forEach((kind, k) => {
					const a = facing(k + 60) + (hash(s, k + 63) - 0.5) * 0.8;
					// Never so close that its path would take it through the glass.
					const r = R + 0.24 + 0.18 * hash(s, k + 61);
					add(builtFish, kind, cruiser(kind, st.x + r * Math.cos(a), y0 + 0.1 + 0.55 * hash(s, k + 64), st.z + r * Math.sin(a), 0.05 + 0.1 * hash(s, k + 65), 0.25 + 0.2 * hash(s, k + 62), 0.05, 0.55, s + k * 17, mid, 0.8, 0.2));
					seen(FISH[kind].guide, st.x, y0, st.z);
				});
				const grazers: FishKind[] = stage >= 1 && open.length ? (warm ? ["tang", "tang", "sergeant", "sergeant", "parrot", "tang", "wrasse", "parrot", "sergeant", "butterfly"] : ["cuckoo", "ballan", "cuckoo", "ballan", "lump", "cuckoo", "lump"]) : [];
				grazers.forEach((kind, k) => {
					const a = facing(k + 20) + (Math.floor(hash(s, k + 21) * 2) - 0.5) * (TAU / 12);
					const e = kind === "lump" ? 0.02 : 0.15 + 0.85 * hash(s, k + 30);
					const r = R + 0.025;
					const [x, y, z] = [st.x + r * Math.cos(e) * Math.cos(a), y0 + DOME.knee + r * Math.sin(e), st.z + r * Math.cos(e) * Math.sin(a)];
					add(builtFish, kind, pecker(kind, x, y, z, a, e, 0.04, 0.04, s + k * 13, mid));
					seen(FISH[kind].guide, x, y, z);
				});
				// What grows: round the ring at its foot, under the floor, at the knots of the ribs, on the crown.
				if (stage >= 2) {
					for (let k = 0; k < 64; k++) {
						const a = (k / 64) * TAU + hash(s, k) * 0.05;
						const pick = hash(s, k + 100);
						out.set(Math.cos(a), 0, Math.sin(a));
						const [x, z] = [st.x + (R + 0.046) * Math.cos(a), st.z + (R + 0.046) * Math.sin(a)];
						if (pick < 0.35) grow("mussels", x, y0 - 0.012, z, out, 0.05, k, mid);
						else if (pick < 0.6) grow("barnacles", x, y0 - 0.02, z, out, 0.04, k, mid);
						else if (stage >= 3) {
							// Along the foot of the glass: kept short, and leaning out so the panes stay clear.
							const lean = out.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, 0.6, 0)).normalize();
							if (warm) grow(pick < 0.78 ? "coral" : pick < 0.9 ? "anemone" : "sponge", st.x + (R + 0.03) * Math.cos(a), y0 + 0.022, st.z + (R + 0.03) * Math.sin(a), lean, 0.05 + 0.02 * hash(s, k + 7), k, mid);
							else grow(pick < 0.8 ? "kelp" : pick < 0.92 ? "plumose" : "sponge", st.x + (R + 0.03) * Math.cos(a), y0 + 0.022, st.z + (R + 0.03) * Math.sin(a), lean, pick < 0.8 ? 0.06 : 0.05, k, mid, pick < 0.8 ? 0.09 : 0.06);
						}
					}
					// The knots where the ribs cross the rings: barnacles and mussels, small.
					for (let k = 0; k < 12; k++)
						for (const e of [0.44, 0.9]) {
							const a = ((k + 0.5) / 12) * TAU;
							if (hash(s, k * 7 + e * 10) < 0.4) continue;
							out.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
							grow(hash(s, k + e) > 0.5 ? "barnacles" : "mussels", st.x + (R + 0.022) * out.x, y0 + DOME.knee + (R + 0.022) * out.y, st.z + (R + 0.022) * out.z, out, 0.025, k, mid);
						}
					// Hanging under the floor, out of the way of the moon pool.
					for (let k = 0; k < 34; k++) {
						const [a, r] = [hash(s, k + 300) * TAU, R * Math.sqrt(hash(s, k + 400)) * 0.95];
						const [x, z] = [r * Math.cos(a), r * Math.sin(a)];
						if (Math.abs(x - 0.5) < 0.12 && Math.abs(z) < 0.12) continue;
						const pick = hash(s, k + 500);
						const kind: GrowthKind = pick < 0.35 ? "mussels" : pick < 0.55 ? "sponge" : stage >= 3 ? (warm ? (pick < 0.8 ? "anemone" : "coral") : pick < 0.8 ? "plumose" : "kelp") : "barnacles";
						grow(kind, st.x + x, y0 - 0.042, st.z + z, out.set(0, -1, 0), 0.05 + 0.03 * hash(s, k + 600), k, mid);
					}
					if (stage >= 3) for (let k = 0; k < 5; k++) grow(warm ? (k % 2 ? "coral" : "anemone") : k % 2 ? "plumose" : "kelp", st.x + 0.06 * Math.cos(k * 1.3), y0 + DOME.knee + R + 0.005, st.z + 0.06 * Math.sin(k * 1.3), out.set(0, 1, 0), 0.05, k, mid);
				}
			} else if (st.kind === "room") {
				const levels = st.levels ?? 1;
				const bottom = st.floor - (levels - 1) * ROOM.height;
				// Shoals under the lowest level, clear of the rooms and domes beside it.
				if (warm) {
					shoal(builtFish, "snapper", 10, st.x, bottom - 0.4, st.z, ROOM.radius + 0.3, 0.17, 0.2, s, mid);
					shoal(builtFish, "chromis", 12, st.x, bottom - 0.18, st.z, ROOM.radius * 0.5, 0.35, 0.1, s + 1, mid);
					seen("snapper", st.x, st.floor, st.z);
				} else {
					shoal(builtFish, "pollock", 16, st.x, bottom - 0.42, st.z, ROOM.radius + 0.35, 0.15, 0.25, s, mid);
					seen("pollock", st.x, st.floor, st.z);
				}
				const open = [0, 1, 2, 3, 4, 5].filter((e) => st.open?.[e] ?? true);
				for (let n = 0; n < levels; n++) {
					const y0 = st.floor - n * ROOM.height;
					const joins = st.joins?.[n] ?? [];
					// Fish going by outside the panes, where there is open water across the wall.
					for (let k = 0; k < (open.length ? 8 : 0); k++) {
						const kind: FishKind = warm ? (["tang", "sergeant", "butterfly", "chromis", "wrasse", "chromis", "tang", "parrot"] as const)[k] ?? "tang" : (["cuckoo", "pollock", "ballan", "pollock", "cod", "pollock", "cuckoo", "lump"] as const)[k] ?? "cuckoo";
						const a = ((open[Math.floor(hash(s, n * 9 + k) * open.length)] ?? 0) * Math.PI) / 3 + (hash(s, n * 9 + k + 1) - 0.5) * 0.6;
						const r = ROOM.radius + 0.12 + 0.12 * hash(s, n * 9 + k + 2);
						add(builtFish, kind, cruiser(kind, st.x + r * Math.cos(a), y0 + 0.08 + 0.16 * hash(s, n * 9 + k + 3), st.z + r * Math.sin(a), 0.06 + 0.08 * hash(s, n * 9 + k + 4), 0.3, 0.03, 0.55, s + n * 31 + k, mid, 0.8, 0.2));
					}
					for (let e = 0; e < 6; e++) {
						const a = (e * Math.PI) / 3;
						const [nx, nz] = [Math.cos(a), Math.sin(a)];
						const [tx, tz] = [-nz, nx];
						// Grazers on the frames between the panes.
						if (stage >= 1 && hash(s, n * 6 + e) < 0.5) {
							const kind: FishKind = warm ? (["tang", "sergeant", "parrot", "wrasse"] as const)[Math.floor(hash(s, e + 40) * 4)] ?? "tang" : (["cuckoo", "ballan"] as const)[Math.floor(hash(s, e + 40) * 2)] ?? "cuckoo";
							const along = (hash(s, e + 50) > 0.5 ? 1 : -1) * (ROOM.radius / 6);
							add(builtFish, kind, pecker(kind, st.x + nx * (ROOM.apothem + 0.03) + tx * along, y0 + 0.15, st.z + nz * (ROOM.apothem + 0.03) + tz * along, a, 0, 0.02, 0.06, s + e * 7 + n, mid));
							seen(FISH[kind].guide, st.x, y0, st.z);
						}
						if (stage < 2) continue;
						out.set(nx, 0, nz);
						// The steel under the panes and over them, and the ring at the foot: never the glass.
						for (let k = -3; k <= 3; k++) {
							if (joins[e] && Math.abs(k) <= 1) continue;
							const d = (k / 3.4) * (ROOM.radius / 2);
							const [x, z] = [st.x + nx * (ROOM.apothem + 0.04) + tx * d, st.z + nz * (ROOM.apothem + 0.04) + tz * d];
							const pick = hash(s, n * 100 + e * 10 + k);
							grow(pick < 0.5 ? "mussels" : "barnacles", x, y0 + 0.004, z, out, 0.045, k, mid);
							if (pick > 0.3) grow(pick > 0.65 ? "mussels" : "barnacles", st.x + nx * (ROOM.apothem + 0.012) + tx * d, y0 + ROOM.head + 0.024, st.z + nz * (ROOM.apothem + 0.012) + tz * d, out, 0.03, k, mid);
							if (stage >= 3 && pick > 0.4) {
								const lean = out.clone().multiplyScalar(0.9).add(new THREE.Vector3(0, 0.45, 0)).normalize();
								grow(warm ? (pick > 0.8 ? "anemone" : pick > 0.7 ? "sponge" : "coral") : pick > 0.8 ? "plumose" : pick > 0.7 ? "sponge" : "kelp", x, y0 + 0.02, z, lean, 0.05, k, mid, warm ? 0.05 : 0.08);
							}
						}
					}
				}
				// Under the lowest floor.
				if (stage >= 2)
					for (let k = 0; k < 24; k++) {
						const [a, r] = [hash(s, k + 300) * TAU, ROOM.apothem * Math.sqrt(hash(s, k + 400)) * 0.92];
						const [x, z] = [r * Math.cos(a), r * Math.sin(a)];
						if (Math.abs(x - 0.5) < 0.1 && Math.abs(z) < 0.1) continue;
						const pick = hash(s, k + 500);
						grow(pick < 0.4 ? "mussels" : pick < 0.6 ? "sponge" : stage >= 3 ? (warm ? "anemone" : "plumose") : "barnacles", st.x + x, bottom - 0.028, st.z + z, out.set(0, -1, 0), 0.05, k, mid);
					}
			} else if (hash(s, 1) < 0.6) {
				// Small fish keeping under a hull, as they do under anything afloat.
				shoal(builtFish, warm ? (hash(s, 2) < 0.5 ? "sergeant" : "chromis") : "pollock", warm ? 8 : 6, st.x, HULL_BOTTOM - 0.18, st.z, 0.45, 0.25, 0.15, s, mid);
				seen(warm ? "sergeant" : "pollock", st.x, HULL_BOTTOM, st.z);
			}
		}
		for (const school of Object.values(builtFish)) flush(school);
		for (const [kind, mesh] of Object.entries(growthMeshes) as [GrowthKind, THREE.InstancedMesh][]) {
			const list = growing[kind];
			const n = Math.min(list.length, mesh.instanceMatrix.count);
			const mids = mesh.geometry.getAttribute("iMid") as THREE.InstancedBufferAttribute;
			for (let i = 0; i < n; i++) {
				const one = list[i] as (typeof list)[number];
				mesh.setMatrixAt(i, one.m);
				mids.setXY(i, one.mid[0], one.mid[1]);
			}
			mesh.count = n;
			mesh.instanceMatrix.needsUpdate = true;
			mids.needsUpdate = true;
		}
		sights = [...sights.filter((one) => one.frame === "world"), ...sightsHere];
	};

	// ── Each frame: the bottom's animals walked ────────────────────────────────────────────────────────────────
	const placing = new THREE.Matrix4();
	const [spot, turnQ, size, tilt] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Quaternion()];
	const X = new THREE.Vector3(1, 0, 0);
	const Z = new THREE.Vector3(0, 0, 1);
	/** Where a wanderer is at a moment: it walks to a spot near home, rests there, walks to the next; `walk` how much it is walking. */
	const wander = (c: Critter, t: number, period: number, moving: number) => {
		const k = Math.floor(t / period + hash(c.seed, 1));
		const f = t / period + hash(c.seed, 1) - k;
		const stop = (n: number) => {
			const [a, r] = [hash(c.seed, n) * TAU, c.range * Math.sqrt(hash(c.seed, n + 0.5))];
			return [c.x + r * Math.cos(a), c.z + r * Math.sin(a)] as const;
		};
		const [from, to] = [stop(k), stop(k + 1)];
		const go = smooth(0, moving, f);
		const x = from[0] + (to[0] - from[0]) * go;
		const z = from[1] + (to[1] - from[1]) * go;
		const heading = Math.atan2(to[1] - from[1], to[0] - from[0]);
		const walk = f < moving ? Math.sin((f / moving) * Math.PI) ** 0.5 : 0;
		return { x, z, heading, walk, f };
	};
	const gaits = Object.fromEntries((Object.keys(critterMeshes) as CritterKind[]).map((k) => [k, critterMeshes[k].geometry.getAttribute("iGait") as THREE.InstancedBufferAttribute])) as Record<CritterKind, THREE.InstancedBufferAttribute>;
	const denGait = denMesh.geometry.getAttribute("iGait") as THREE.InstancedBufferAttribute;
	const counts: Partial<Record<CritterKind, number>> = {};
	const tick = (time: number, eye: { x: number; y: number; z: number }) => {
		for (const kind of Object.keys(critterMeshes) as CritterKind[]) counts[kind] = 0;
		let dens = 0;
		for (const c of critters) {
			const n = counts[c.kind] ?? 0;
			if (n >= CRITTER_ROOM[c.kind]) continue;
			counts[c.kind] = n + 1;
			const spec = CRITTERS[c.kind];
			const s = spec.size * (0.85 + 0.3 * hash(c.seed, 2));
			let [x, z, heading, walk, colour, out] = [c.x, c.z, c.face, 0, 0, 1];
			let y: number;
			let pitch = 0;
			let roll = 0;
			if (c.kind === "reefCrab" || c.kind === "kingCrab") {
				const w = wander(c, time, c.kind === "kingCrab" ? 9 : 6, 0.45);
				[x, z, walk] = [w.x, w.z, w.walk];
				// A crab walks sideways.
				heading = w.heading + Math.PI / 2 + 0.3 * Math.sin(time * 0.3 + c.seed);
				y = floorAt(x, z) + 0.012;
			} else if (c.kind === "spiny" || c.kind === "lobster") {
				const w = wander(c, time, 14, 0.3);
				[x, z, walk] = [w.x, w.z, w.walk];
				heading = w.f < 0.3 ? w.heading : w.heading + 0.4 * Math.sin(time * 0.2 + c.seed);
				y = floorAt(x, z) + 0.01;
			} else if (c.kind === "dayOctopus" || c.kind === "curledOctopus") {
				// It flows from rock to rock, mottled and dark while it moves; settled, it pales to match the ground.
				const w = wander(c, time, 16, 0.35);
				[x, z, walk] = [w.x, w.z, w.walk];
				heading = w.heading;
				colour = smooth(0.32, 0.5, w.f) * (1 - smooth(0.92, 1, w.f)) * (0.75 + 0.25 * Math.sin(time * 0.7 + c.seed));
				y = floorAt(x, z) + 0.008 + walk * 0.01;
			} else if (c.kind === "stingray" || c.kind === "thornback") {
				// It lies on the sand; now and then it lifts, glides a way and settles again.
				const w = wander(c, time, 34, 0.22);
				[x, z, walk] = [w.x, w.z, w.walk];
				heading = w.heading;
				y = floorAt(x, z) + 0.004 + w.walk * 0.06;
				pitch = w.walk * 0.08;
			} else if (c.kind === "moray" || c.kind === "wolffish") {
				// Looking out of its den: further out and back in, the head turning, the jaw working.
				out = 0.32 + 0.12 * Math.sin(time * 0.23 + c.seed) + 0.06 * Math.sin(time * 0.71 + c.seed * 2);
				heading = c.face + 0.35 * Math.sin(time * 0.31 + c.seed);
				y = floorAt(x, z) + s * 0.12;
				pitch = 0.32;
				walk = 0.3;
				// Its den: stood where it is, turned the way it faces.
				if (dens < 16) {
					placing.compose(spot.set(x, y, z), turnQ.setFromAxisAngle(UP, -c.face).multiply(tilt.setFromAxisAngle(Z, 0.15)), size.set(s, s, s));
					denMesh.setMatrixAt(dens, placing);
					denGait.setXYZW(dens, 0, 0, 0, 1);
					dens++;
				}
			} else if (c.kind === "gardenEel") {
				// Up out of the sand, swaying; down into it as a swimmer comes near, up again when they have gone.
				const near = Math.hypot(eye.x - c.x, eye.z - c.z) + Math.max(0, eye.y - floorAt(c.x, c.z) - 0.4) * 0.5;
				c.out += ((near < 0.9 ? 0 : 1) - c.out) * (near < 0.9 ? 0.25 : 0.01);
				out = 0.15 + 0.85 * c.out;
				y = floorAt(x, z) + 0.01;
			} else if (c.kind === "seahorse") {
				y = floorAt(x, z) + 0.02 + 0.006 * Math.sin(time * 0.9 + c.seed);
				heading = c.face + 0.3 * Math.sin(time * 0.4 + c.seed);
				roll = 0.12 * Math.sin(time * 0.7 + c.seed);
			} else {
				const w = wander(c, time, 60, 0.6);
				[x, z, walk] = [w.x, w.z, w.walk * 0.4];
				heading = w.heading;
				y = floorAt(x, z) + 0.006;
			}
			turnQ.setFromAxisAngle(UP, -heading);
			if (pitch) turnQ.multiply(tilt.setFromAxisAngle(Z, pitch));
			if (roll) turnQ.multiply(tilt.setFromAxisAngle(X, roll));
			placing.compose(spot.set(x, y, z), turnQ, size.set(s, s, s));
			critterMeshes[c.kind].setMatrixAt(n, placing);
			gaits[c.kind].setXYZW(n, walk, hash(c.seed, 3) * 50, colour, out);
		}
		for (const kind of Object.keys(critterMeshes) as CritterKind[]) {
			if (!counts[kind]) continue;
			critterMeshes[kind].instanceMatrix.needsUpdate = true;
			gaits[kind].needsUpdate = true;
		}
		denMesh.count = dens;
		denMesh.instanceMatrix.needsUpdate = true;
		denGait.needsUpdate = true;
	};

	return {
		lay,
		gather,
		tick,
		/** Shows the bottom's life or not (the eye is near or under the water, or it is not), and what is round what is built. */
		show(bottom: boolean, built: boolean) {
			for (const school of Object.values(bottomFish)) school.mesh.visible = bottom && school.geometry.instanceCount > 0;
			for (const mesh of Object.values(critterMeshes)) mesh.visible = bottom && mesh.count > 0;
			denMesh.visible = bottom && denMesh.count > 0;
			for (const school of Object.values(builtFish)) school.mesh.visible = built && school.geometry.instanceCount > 0;
			for (const mesh of Object.values(growthMeshes)) mesh.visible = built && mesh.count > 0;
		},
		/** Slides what is on the bottom with the world under the view. */
		shift(dx: number, dz: number) {
			for (const school of Object.values(bottomFish)) school.mesh.position.set(-dx, 0, -dz);
			for (const mesh of Object.values(critterMeshes)) mesh.position.set(-dx, 0, -dz);
			denMesh.position.set(-dx, 0, -dz);
		},
		/** The guide ids of what is within `reach` of a point: `world` and `town` are that point in each frame. */
		sighted(world: { x: number; y: number; z: number }, town: { x: number; y: number; z: number }, reach: number) {
			const found = new Set<string>();
			for (const one of sights) {
				const p = one.frame === "world" ? world : town;
				if (Math.hypot(one.x - p.x, one.y - p.y, one.z - p.z) <= reach) found.add(one.guide);
			}
			return [...found];
		},
		/** The same, with where each is, in the town's frame: `slid` is how far the world has slid under the town. */
		seen(world: { x: number; y: number; z: number }, town: { x: number; y: number; z: number }, reach: number, slid: { x: number; z: number }) {
			const found = new Map<string, { id: string; x: number; y: number; z: number; d: number }>();
			for (const one of sights) {
				const p = one.frame === "world" ? world : town;
				const d = Math.hypot(one.x - p.x, one.y - p.y, one.z - p.z);
				if (d <= reach && d < (found.get(one.guide)?.d ?? Infinity)) found.set(one.guide, { id: one.guide, x: one.frame === "world" ? one.x - slid.x : one.x, y: one.y, z: one.frame === "world" ? one.z - slid.z : one.z, d });
			}
			return [...found.values()];
		},
		/** For the gallery: one of every fish hanging still in a row, and every animal of the bottom in a row in front, from `x`, `z`. */
		parade(x: number, z: number) {
			for (const school of Object.values(bottomFish)) school.list.length = 0;
			kinds.forEach((kind, n) => {
				const [fx, fz] = [x + (n % 7) * 0.36, z - Math.floor(n / 7) * 0.25];
				const fish = cruiser(kind, fx, floorAt(fx, fz) + 0.16, fz, 0.002, 0.02, 0, 0, n);
				fish.form[0] = FISH[kind].size;
				fish.form[2] = 0;
				fish.path[0] = 0.02;
				fish.path[1] = Math.PI / 2;
				bottomFish[kind].list.push(fish);
			});
			critters = (Object.keys(CRITTERS) as CritterKind[]).map((kind, n) => ({ kind, x: x + (n % 7) * 0.36, z: z + 0.4 + Math.floor(n / 7) * 0.4, seed: n, range: 0, face: -Math.PI / 2, out: 1 }));
			for (const school of Object.values(bottomFish)) flush(school);
			for (const [kind, mesh] of Object.entries(critterMeshes) as [CritterKind, THREE.InstancedMesh][]) mesh.count = critters.filter((c) => c.kind === kind).length;
		},
		/** For tests and the probe: how many of each are laid. */
		/** Lays the open bottom's fish round its homes, or leaves them to the living bottom's schools (ecology.ts). */
		wildFish(on: boolean) {
			wild = on;
		},
		counts: () => ({
			fish: Object.fromEntries(kinds.map((k) => [k, bottomFish[k].geometry.instanceCount])),
			built: Object.fromEntries(kinds.map((k) => [k, builtFish[k]?.geometry.instanceCount ?? 0])),
			critters: Object.fromEntries((Object.keys(critterMeshes) as CritterKind[]).map((k) => [k, critterMeshes[k].count])),
			growth: Object.fromEntries((Object.keys(growthMeshes) as GrowthKind[]).map((k) => [k, growthMeshes[k].count])),
		}),
	};
};
export type Reef = ReturnType<typeof createReef>;
/** Every kind of fish and bottom animal there is, by its guide id: for the field guide's own test. */
export const REEF_GUIDE_IDS = [...new Set([...Object.values(FISH).map((f) => f.guide), ...Object.values(CRITTERS).map((c) => c.guide), "anemone", "plumose", "clam"])];
