/** Boats: the tug, and the ones households leave in. Real hulls, lit like the lab's pontoons and riding its swell. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";

type Rgb = readonly [number, number, number];

const VERTEX = `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	vec4 w = modelMatrix * vec4(position, 1.);
	// The whole boat rides the swell under its middle, and leans with the slope there.
	vec3 mid = modelMatrix[3].xyz;
	vec3 s = swell(mid.xz, 1.);
	w.y += s.x + dot(s.yz, w.xz - mid.xz);
	vWorld = w.xyz;
	vNormal = normalize(mat3(modelMatrix) * normal + vec3(-s.y, 0., -s.z));
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAGMENT = `
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	vec3 N = normalize(vNormal);
	float lit = sunlit(vWorld, N);
	float sun = max(dot(N, uSunDir), 0.) * lit;
	vec3 ambient = mix(uDeep * 1.5 + uHorizon * .12, mix(uHorizon, uZenith, .55), N.y * .5 + .5);
	// Tints above 1 are lamps: they carry their own light after dark.
	float lamp = step(1.2, vTint.r);
	vec3 col = min(vTint, 1.) * (uSunCol * sun * .66 + ambient * .7);
	col += lamp * vec3(1., .72, .36) * (.25 + 1.6 * uNight);
	gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1.);
}`;

const painted = (geometry: THREE.BufferGeometry, [r, g, b]: Rgb) => {
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	const count = flat.getAttribute("position").count;
	const tint = new Float32Array(count * 3);
	for (let i = 0; i < count; i++) tint.set([r, g, b], i * 3);
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	flat.deleteAttribute("uv");
	return flat;
};

/** A hull seen from above: square stern, full sides, a pointed bow at +x. */
const plan = (length: number, beam: number) => {
	const shape = new THREE.Shape();
	shape.moveTo(-length * 0.5, -beam * 0.42);
	shape.lineTo(length * 0.12, -beam * 0.5);
	shape.quadraticCurveTo(length * 0.4, -beam * 0.42, length * 0.5, 0);
	shape.quadraticCurveTo(length * 0.4, beam * 0.42, length * 0.12, beam * 0.5);
	shape.lineTo(-length * 0.5, beam * 0.42);
	shape.closePath();
	return shape;
};

const slab = (shape: THREE.Shape, bottom: number, height: number) => {
	const g = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 6 });
	g.rotateX(-Math.PI / 2);
	g.translate(0, bottom, 0);
	return g;
};
const box = (w: number, h: number, d: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const post = (r: number, h: number, x: number, y: number, z = 0) => new THREE.CylinderGeometry(r, r, h, 10).translate(x, y, z);

/** Against a pontoon two metres across. */
const SCALE = 0.7;

const HULLS: Record<"tug" | "mover", Rgb> = { tug: [0.72, 0.16, 0.12], mover: [0.16, 0.36, 0.5] };
const WHITE: Rgb = [0.93, 0.93, 0.9];
const DARK: Rgb = [0.1, 0.11, 0.13];
const GLASS: Rgb = [0.12, 0.2, 0.3];
const WOOD: Rgb = [0.7, 0.55, 0.36];
const LAMP: Rgb = [1.6, 1.3, 0.6];

const geometryFor = (kind: "tug" | "mover") => {
	const hull = HULLS[kind];
	const parts = [
		painted(slab(plan(1.7, 0.68), -0.12, 0.2), DARK),
		painted(slab(plan(1.74, 0.72), 0.08, 0.2), hull),
		painted(slab(plan(1.6, 0.6), 0.28, 0.03), WOOD),
		// Wheelhouse, a band of windows round it, and its roof.
		painted(box(0.5, 0.36, 0.38, 0.12, 0.49), WHITE),
		painted(box(0.52, 0.13, 0.4, 0.12, 0.55), GLASS),
		painted(box(0.6, 0.04, 0.46, 0.12, 0.69), hull),
		// Tyre fenders along the sides, and one on the bow.
		...[-0.45, 0.05].flatMap((x) => [-0.37, 0.37].map((z) => painted(new THREE.TorusGeometry(0.09, 0.035, 6, 12).translate(x, 0.2, z), DARK))),
		painted(new THREE.TorusGeometry(0.09, 0.035, 6, 12).rotateY(Math.PI / 2).translate(0.86, 0.2, 0), DARK),
		// Mast and its lamp.
		painted(post(0.014, 0.36, 0.12, 0.89), DARK),
		painted(new THREE.SphereGeometry(0.045, 8, 6).translate(0.12, 1.08, 0), LAMP),
	];
	if (kind === "tug") {
		parts.push(
			painted(post(0.085, 0.34, -0.3, 0.48), [0.9, 0.7, 0.14]),
			painted(post(0.09, 0.07, -0.3, 0.68), DARK),
			// Towing post on the afterdeck.
			painted(post(0.04, 0.16, -0.62, 0.39), DARK),
			painted(box(0.05, 0.03, 0.22, -0.62, 0.46), DARK),
		);
	} else {
		// A household's things, lashed down aft.
		parts.push(
			painted(box(0.3, 0.2, 0.26, -0.42, 0.41), [0.82, 0.42, 0.14]),
			painted(box(0.22, 0.16, 0.2, -0.42, 0.59, 0.02), [0.75, 0.2, 0.18]),
			painted(box(0.18, 0.14, 0.2, -0.68, 0.38), [0.2, 0.5, 0.42]),
		);
	}
	return mergeGeometries(parts);
};

export const createBoat = (scene: TessellateScene, kind: "tug" | "mover") => {
	const mesh = scene.extra(geometryFor(kind), VERTEX, FRAGMENT);
	mesh.scale.setScalar(SCALE);
	let heading = 0;
	return {
		/** Puts the boat at a point on the water, turning its bow the way it has just moved. */
		moveTo(x: number, z: number, dt = 0) {
			const [dx, dz] = [x - mesh.position.x, z - mesh.position.z];
			if (Math.hypot(dx, dz) > 1e-3 && dt > 0) {
				const want = Math.atan2(-dz, dx);
				const turn = Math.atan2(Math.sin(want - heading), Math.cos(want - heading));
				heading += turn * (1 - Math.exp(-6 * dt));
				mesh.rotation.y = heading;
			}
			mesh.position.set(x, 0, z);
		},
		face(angle: number) {
			heading = angle;
			mesh.rotation.y = angle;
		},
		/** Where a tow line makes fast: the post on the afterdeck. */
		stern() {
			return new THREE.Vector3(-0.62, 0.46, 0).multiplyScalar(SCALE).applyEuler(mesh.rotation).add(mesh.position);
		},
		remove() {
			scene.drop(mesh);
		},
	};
};
