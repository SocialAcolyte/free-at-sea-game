/**
 * Leviathans: two vast animals of the deep water, each some hundred and fifty metres from snout to tail, that go
 * slowly round far below the swimmer where the sea is deep. Long and tapering, dark above and paler beneath, with two
 * pairs of long fins, a row of spines down the back and a line of cold lights along each flank, by which they are
 * seen in the dark before the body is.
 *
 * Each is one mesh and one draw. The body's bending as it swims is worked out in the vertex shader from the clock, so
 * all that is done for one each frame is to say where it is and which way it heads; and none is drawn at all unless
 * the eye is under the water and the sea there is deep.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { LIVING, type Rgb } from "./shapes";

/** Its length, world units (twelve metres to one), and its greatest girth. */
const LONG = 12.5;
const GIRTH = 0.62;
/** How deep the sea must be under it for one to be there at all, and how far over the bottom it keeps. */
const DEEP = -7.5;
const CLEAR = 1.6;

const VERTEX = `
attribute vec3 aTint;
uniform float uStroke;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;
void main() {
	// How far back from the snout this point is, 0 to 1: the snout hardly moves, the tail sweeps wide.
	float back = clamp((${(LONG / 2).toFixed(2)} - position.x) / ${LONG.toFixed(2)}, 0., 1.);
	float wave = uTime * .55 + uStroke - back * 5.2;
	vec3 p = position;
	p.z += sin(wave) * .95 * (.08 + back * back);
	p.y += sin(wave * .5 + 1.) * .2 * back;
	vec4 w = modelMatrix * vec4(p, 1.);
	vWorld = w.xyz;
	// The skin turns with the bend.
	vec3 n = normal;
	n.x -= cos(wave) * .4 * back * n.z;
	vNormal = normalize(mat3(modelMatrix) * n);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

const BACK: Rgb = [0.05, 0.07, 0.11];
const BELLY: Rgb = [0.3, 0.36, 0.42];
const LIGHT: Rgb = [0.2, 1, 0.9];
const EMBER: Rgb = [1, 0.55, 0.2];

const tinted = (geometry: THREE.BufferGeometry, paint: (x: number, y: number, z: number) => Rgb) => {
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	const at = flat.getAttribute("position");
	const tint = new Float32Array(at.count * 3);
	for (let i = 0; i < at.count; i++) tint.set(paint(at.getX(i), at.getY(i), at.getZ(i)), i * 3);
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	flat.deleteAttribute("uv");
	flat.computeVertexNormals();
	return flat;
};

/** How thick the body is, `back` of the way from snout to tail: a blunt head, the most of it a quarter back, a long taper. */
const girthAt = (back: number) => GIRTH * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + back * 0.96) ** 0.62), 0.8) * (1 - 0.35 * back);

const shape = () => {
	const hide = (_x: number, y: number): Rgb => {
		const t = Math.min(1, Math.max(0, (y + 0.25) / 0.5));
		return [BELLY[0] + (BACK[0] - BELLY[0]) * t, BELLY[1] + (BACK[1] - BELLY[1]) * t, BELLY[2] + (BACK[2] - BELLY[2]) * t];
	};
	const rings = 30;
	const profile = Array.from({ length: rings + 1 }, (_, k) => new THREE.Vector2(Math.max(0.002, girthAt(k / rings)), LONG / 2 - (k / rings) * LONG));
	const parts: THREE.BufferGeometry[] = [tinted(new THREE.LatheGeometry(profile, 9).rotateZ(-Math.PI / 2).scale(1, 1, 0.82), hide)];
	const xAt = (back: number) => LONG / 2 - back * LONG;
	// Two pairs of long fins, swept back; a blade of a tail, upright.
	for (const [back, long] of [
		[0.2, 2.6],
		[0.52, 1.7],
	] as const)
		for (const side of [1, -1]) parts.push(tinted(new THREE.ConeGeometry(0.34, long, 4, 1).scale(1, 1, 0.12).rotateX((side * Math.PI) / 2).rotateY(side * 0.75).translate(xAt(back) - 0.5, -0.12, side * (girthAt(back) * 0.82 + long * 0.34)), () => BACK));
	parts.push(tinted(new THREE.ConeGeometry(0.75, 2.4, 4, 1).scale(1, 1, 0.08).rotateZ(Math.PI / 2).translate(xAt(0.97), 0, 0), () => BACK));
	// Spines down the back, taller amidships.
	for (let k = 0; k < 14; k++) {
		const back = 0.12 + k * 0.058;
		const tall = 0.2 + 0.4 * Math.sin(Math.PI * (k / 13));
		parts.push(tinted(new THREE.ConeGeometry(0.06, tall, 3, 1).rotateZ(0.5).translate(xAt(back), girthAt(back) + tall * 0.35, 0), () => BACK));
	}
	// Its lights: a line along each flank, an ember of an eye each side, and one on a stalk over the snout.
	for (let k = 0; k < 20; k++) {
		const back = 0.1 + k * 0.042;
		for (const side of [1, -1]) parts.push(tinted(new THREE.SphereGeometry(0.05 + 0.03 * (k % 3 === 0 ? 1 : 0), 5, 3).translate(xAt(back), -0.04, side * girthAt(back) * 0.83), () => LIGHT));
	}
	for (const side of [1, -1]) parts.push(tinted(new THREE.SphereGeometry(0.08, 6, 4).translate(xAt(0.045), 0.1, side * girthAt(0.045) * 0.8), () => EMBER));
	parts.push(tinted(new THREE.CylinderGeometry(0.015, 0.03, 0.9, 4, 1).rotateZ(-0.9).translate(xAt(0) + 0.1, girthAt(0.06) + 0.3, 0), () => BACK), tinted(new THREE.SphereGeometry(0.1, 6, 4).translate(xAt(0) + 0.45, girthAt(0.06) + 0.56, 0), () => LIGHT));
	const merged = mergeGeometries(parts);
	for (const part of parts) part.dispose();
	return merged;
};

/** The rounds each goes: how far out from the middle of them, how fast round (radians a second), and how far under the top. */
const ROUNDS = [
	{ out: 11, pace: 0.035, deep: -6.2, phase: 0.4 },
	{ out: 17, pace: -0.026, deep: -8.4, phase: 3.3 },
] as const;

export const createLeviathans = (scene: Pick<TessellateScene, "shader" | "adopt" | "drop">, floorAt: (x: number, z: number) => number) => {
	const geometry = shape();
	const beasts = ROUNDS.map((round) => {
		const material = scene.shader(VERTEX, LIVING, { uStroke: { value: round.phase * 2 } });
		delete material.userData.depth;
		const mesh = scene.adopt(new THREE.Mesh(geometry, material));
		mesh.frustumCulled = false;
		mesh.visible = false;
		return { mesh, material, round };
	});
	/** The middle of their rounds: it comes after the eye, slowly, so they are never left far behind nor ever seem to follow. */
	const middle = { x: 0, z: 0, set: false };
	let seen = 0;
	return {
		/** Each frame: the clock, the eye (in the view's frame), and whether it is under the water. */
		draw(time: number, dt: number, eye: { x: number; y: number; z: number }, under: boolean) {
			seen = 0;
			if (!under) {
				for (const one of beasts) one.mesh.visible = false;
				return;
			}
			if (!middle.set) Object.assign(middle, { x: eye.x, z: eye.z, set: true });
			const ease = Math.min(1, dt * 0.05);
			middle.x += (eye.x - middle.x) * ease;
			middle.z += (eye.z - middle.z) * ease;
			for (const { mesh, round } of beasts) {
				const turn = time * round.pace + round.phase;
				const [x, z] = [middle.x + round.out * Math.cos(turn), middle.z + round.out * Math.sin(turn)];
				const bottom = floorAt(x, z);
				// Only where the sea is deep; and it rides up over a rise in the bottom.
				mesh.visible = bottom < DEEP;
				if (!mesh.visible) continue;
				seen++;
				const way = Math.sign(round.pace);
				mesh.position.set(x, Math.max(bottom + CLEAR, round.deep + 0.6 * Math.sin(time * 0.07 + round.phase)), z);
				// Heading along its round: the snout is toward +x in its own frame.
				mesh.rotation.set(0, -(turn + (way * Math.PI) / 2), 0);
				mesh.updateMatrix();
				mesh.updateMatrixWorld(true);
			}
		},
		debug: () => ({ seen, at: beasts.map((one) => ({ shown: one.mesh.visible, x: one.mesh.position.x, y: one.mesh.position.y, z: one.mesh.position.z })) }),
		dispose() {
			for (const one of beasts) {
				scene.drop(one.mesh);
				one.material.dispose();
			}
			geometry.dispose();
		},
	};
};
