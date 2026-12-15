/**
 * Marine snow: the specks that hang in the sea, seen only from under it. A few hundred small soft discs fill a box of
 * water round the eye; each keeps its own place in the water, so swimming carries the eye past them, and one that
 * falls out of the box at one side comes back in at the other. They sink slowly and sway, and each is lit by what of
 * the day gets down to it: bright in the top few metres, faint in deep water and at night, when a few of them glow
 * with their own cold light instead.
 *
 * All of it is one mesh and one draw; where each speck is, is worked out in the vertex shader from the eye and the
 * clock, so nothing is done for them frame by frame but to say whether the eye is under the water.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";

/** How many specks, and the side of the box of water they fill round the eye (world units: twelve metres to one). */
const SPECKS = 420;
const BOX = 0.9;

const VERTEX = `
attribute vec3 aSeed;
attribute vec2 aCorner;
varying vec2 vAt;
varying float vShine;
varying float vOwn;
void main() {
	// Its place in the water: sinking, swaying, and wrapped into the box round the eye.
	vec3 drift = vec3(sin(uTime * .31 + aSeed.y * 40.) * .012, -uTime * .006 * (.5 + aSeed.x), cos(uTime * .27 + aSeed.x * 40.) * .012);
	vec3 at = cameraPosition + (fract(aSeed + (drift - cameraPosition) / ${BOX.toFixed(2)}) - .5) * ${BOX.toFixed(2)};
	at.y = min(at.y, -.004);
	vec4 seen = viewMatrix * vec4(at, 1.);
	float far = -seen.z;
	float size = (.0011 + .0022 * fract(aSeed.z * 7.3)) * (1. + 2.5 * smoothstep(.12, .0, far));
	seen.xy += aCorner * size;
	vAt = aCorner;
	// Faded in from nothing at the edge of the box and out again right at the eye, where it would fill the view.
	float fade = smoothstep(${(BOX * 0.5).toFixed(2)}, ${(BOX * 0.3).toFixed(2)}, far) * smoothstep(.015, .06, far);
	float day = max(uSunDir.y, 0.) * (1. - uNight) * (1. - .7 * uOvercast);
	vShine = fade * day * exp(min(at.y, 0.) * .1) * (.35 + .65 * fract(aSeed.z * 3.1));
	// One in six glows of itself after dark, slowly pulsing.
	// (And by day too in deep water, where the day does not reach: one in four there, brighter the further down.)
	float dark = max(uNight, smoothstep(2.5, 6.5, -at.y));
	vOwn = fade * dark * step(mix(.83, .75, dark - uNight), fract(aSeed.x * 5.7)) * (.55 + .45 * sin(uTime * (.6 + aSeed.y) + aSeed.z * 30.)) * (1. + .8 * smoothstep(4., 9., -at.y));
	gl_Position = projectionMatrix * seen;
}`;
const FRAGMENT = `
varying vec2 vAt;
varying float vShine;
varying float vOwn;
void main() {
	float soft = pow(max(0., 1. - length(vAt)), 1.8);
	vec3 lit = uSunCol * vec3(.55, .85, 1.) * .1 * vShine + vec3(.1, .9, .75) * .5 * vOwn;
	gl_FragColor = vec4(lit * soft, 1.);
}`;

export const createSnow = (scene: Pick<TessellateScene, "shader" | "adopt" | "drop">) => {
	const geometry = new THREE.BufferGeometry();
	const [seeds, corners, index] = [new Float32Array(SPECKS * 12), new Float32Array(SPECKS * 8), new Uint16Array(SPECKS * 6)];
	const QUAD = [-1, -1, 1, -1, 1, 1, -1, 1];
	for (let n = 0; n < SPECKS; n++) {
		const seed = [Math.random(), Math.random(), Math.random()];
		for (let k = 0; k < 4; k++) {
			seeds.set(seed, (n * 4 + k) * 3);
			corners.set([QUAD[k * 2] ?? 0, QUAD[k * 2 + 1] ?? 0], (n * 4 + k) * 2);
		}
		index.set([0, 1, 2, 0, 2, 3].map((v) => n * 4 + v), n * 6);
	}
	// Where each is drawn is the shader's doing, so the mesh has no bounds worth testing: `position` is there only
	// because a mesh must have one.
	geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPECKS * 12), 3));
	geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
	geometry.setAttribute("aCorner", new THREE.BufferAttribute(corners, 2));
	geometry.setIndex(new THREE.BufferAttribute(index, 1));
	const material = scene.shader(VERTEX, FRAGMENT);
	delete material.userData.depth;
	Object.assign(material, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
	const mesh = scene.adopt(new THREE.Mesh(geometry, material));
	mesh.frustumCulled = false;
	mesh.renderOrder = 6;
	mesh.visible = false;
	return {
		/** Shown only to an eye under the water. */
		draw(under: boolean) {
			mesh.visible = under;
		},
		debug: () => ({ specks: mesh.visible ? SPECKS : 0 }),
		dispose() {
			scene.drop(mesh);
			geometry.dispose();
			material.dispose();
		},
	};
};
