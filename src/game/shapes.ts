/** Building blocks for the game's own models: painted primitives, and the shaders that light them like the lab's hexes. */
import * as THREE from "three";

export type Rgb = readonly [number, number, number];

/**
 * Shared fragment shader. Vertex tint is the paint; two tints are signals rather than colours:
 * red above 1.2 is a lamp, blue above 1.2 is a window pane (dark glass by day, lit after dark).
 */
export const FRAGMENT = `
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	vec3 N = normalize(vNormal);
	float lit = sunlit(vWorld, N);
	float sun = max(dot(N, uSunDir), 0.) * lit;
	vec3 ambient = mix(uDeep * 1.5 + uHorizon * .12, mix(uHorizon, uZenith, .55), N.y * .5 + .5);
	float lamp = step(1.2, vTint.r);
	float pane = step(1.2, vTint.b) * (1. - lamp);
	vec3 paint = mix(min(vTint, 1.), vec3(.1, .16, .22), pane);
	vec3 col = paint * (uSunCol * sun * .66 + ambient * .7);
	col += lamp * vec3(1., .72, .36) * (.25 + 1.6 * uNight);
	// Most windows light up at night, not all.
	float home = step(.3, hash21(floor(vWorld.xz * 7.) + floor(vWorld.y * 6.)));
	col += pane * home * vec3(1., .66, .34) * uNight * 1.5;
	gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1.);
}`;

/** Rides the swell under its own middle. `CHOP` and `LEAN` set how lively: a loose boat, or something on a moored deck. */
export const vertex = (chop: number, lean: number) => `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	vec4 w = modelMatrix * vec4(position, 1.);
	vec3 mid = modelMatrix[3].xyz;
	vec3 s = swell(mid.xz, ${chop.toFixed(1)});
	vec2 slope = s.yz * ${lean.toFixed(2)};
	w.y += s.x + dot(slope, w.xz - mid.xz);
	vWorld = w.xyz;
	vNormal = normalize(mat3(modelMatrix) * normal + vec3(-slope.x, 0., -slope.y));
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const painted = (geometry: THREE.BufferGeometry, [r, g, b]: Rgb) => {
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	const count = flat.getAttribute("position").count;
	const tint = new Float32Array(count * 3);
	for (let i = 0; i < count; i++) tint.set([r, g, b], i * 3);
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	flat.deleteAttribute("uv");
	return flat;
};

/** Centred on x, z; `y` is its middle. */
export const box = (w: number, h: number, d: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const post = (r: number, h: number, x: number, y: number, z = 0, sides = 10) =>
	new THREE.CylinderGeometry(r, r, h, sides).translate(x, y, z);
/** A cylinder that narrows: `sides` 4 makes a pylon. */
export const taper = (top: number, bottom: number, h: number, x: number, y: number, z = 0, sides = 10) =>
	new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y, z);
export const cone = (r: number, h: number, x: number, y: number, z = 0, sides = 10) => new THREE.ConeGeometry(r, h, sides).translate(x, y, z);
export const ball = (r: number, x: number, y: number, z = 0) => new THREE.SphereGeometry(r, 10, 8).translate(x, y, z);
/** A pitched roof: `w` across the gable, ridge running along z for `d`, sitting on height `y`. */
export const gable = (w: number, h: number, d: number, x: number, y: number, z = 0) => {
	const shape = new THREE.Shape();
	shape.moveTo(-w / 2, 0);
	shape.lineTo(w / 2, 0);
	shape.lineTo(0, h);
	shape.closePath();
	return new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }).translate(x, y, z - d / 2);
};

export const WINDOW: Rgb = [0.12, 0.2, 1.5];
export const LAMP: Rgb = [1.6, 1.3, 0.6];

/** For land: stays where it is put. */
export const STILL = `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	vec4 w = modelMatrix * vec4(position, 1.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(modelMatrix) * normal);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

export type Xyz = readonly [number, number, number];
/** A low-poly sphere for small things, stretched if asked: a fraction of `ball`'s triangles. */
export const blob = (r: number, x: number, y: number, z = 0, stretch: Xyz = [1, 1, 1], around = 6, up = 4) =>
	new THREE.SphereGeometry(r, around, up).scale(...stretch).translate(x, y, z);
/** A bar `t` by `d` thick from one point to another: a strut, a rail, a rope. */
export const beam = (a: Xyz, b: Xyz, t = 0.012, d = t) => {
	const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
	const along = to.clone().sub(from);
	const g = new THREE.BoxGeometry(t, along.length(), d);
	g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
	const mid = from.add(to).multiplyScalar(0.5);
	return g.translate(mid.x, mid.y, mid.z);
};
/** A four-sided pyramid roof over `w` by `d`, sitting on height `y`. */
export const hip = (w: number, h: number, d: number, x: number, y: number, z = 0) =>
	new THREE.ConeGeometry(Math.SQRT1_2, h, 4).rotateY(Math.PI / 4).scale(w, 1, d).translate(x, y + h / 2, z);
/** The top half of a sphere, sitting on height `y`. */
export const dome = (r: number, x: number, y: number, z = 0, around = 10) =>
	new THREE.SphereGeometry(r, around, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y, z);
/** A ring standing in the x-y plane, facing along z: a lifebuoy, a tyre, a hoop. */
export const ring = (r: number, tube: number, x: number, y: number, z = 0, around = 8) => new THREE.TorusGeometry(r, tube, 4, around).translate(x, y, z);
/** A wheel or drum lying on its side, its axle along z. */
export const wheel = (r: number, w: number, x: number, y: number, z = 0, sides = 8) => new THREE.CylinderGeometry(r, r, w, sides).rotateX(Math.PI / 2).translate(x, y, z);
/** A darker or lighter shade of a paint. */
export const shade = ([r, g, b]: Rgb, k = 0.78): Rgb => [Math.min(r * k, 1), Math.min(g * k, 1), Math.min(b * k, 1)];

/** A flat patch lying face up at height `y`, its corners given in order round it as [x, z]: two triangles for four corners. */
export const patch = (corners: readonly (readonly [number, number])[], y: number) => {
	const at: number[] = [];
	const first = corners[0] as readonly [number, number];
	for (let n = 1; n < corners.length - 1; n++) {
		for (const [x, z] of [first, corners[n] as readonly [number, number], corners[n + 1] as readonly [number, number]]) at.push(x, y, z);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
	return g;
};

/** The same ride as `vertex`, for many copies drawn at once: each copy rides the swell under its own middle. */
export const vertexMany = (chop: number, lean: number) => `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(position, 1.);
	vec3 mid = m[3].xyz;
	vec3 s = swell(mid.xz, ${chop.toFixed(1)});
	vec2 slope = s.yz * ${lean.toFixed(2)};
	w.y += s.x + dot(slope, w.xz - mid.xz);
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal + vec3(-slope.x, 0., -slope.y));
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;
