/**
 * Game: flames and lamps that light what is near them, and the weather's hold on the picture. One set of uniforms,
 * shared by reference with every material that is lit (the scene's own, and the few in `src/game` that keep uniforms
 * of their own), and the GLSL that reads them. The scene fills them: `scene.lights()` and `scene.weather()`.
 */
import * as THREE from "three";

export const MAX_LIGHTS = 8;

export interface PointLight {
	x: number;
	y: number;
	z: number;
	/** Colour, 0 to 1 a channel; a bright flame may go over 1. */
	r: number;
	g: number;
	b: number;
	/** How far it lights, in the world's units: nothing at all beyond it. */
	reach: number;
}

export const lightUniforms = {
	/** Where each is (xyz) and how far it reaches (w). */
	uLights: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4(0, 0, 0, 1)) },
	uLightCols: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3()) },
	uLightCount: { value: 0 },
	/** How much they show: all of it after dark, next to nothing under a noon sun. The scene sets it each frame. */
	uLampShow: { value: 0 },
	/** How far into night the scene is, 0 to 1, for a material that is not otherwise told. The scene sets it each frame. */
	uDark: { value: 0 },
	/** Lightning: 0 to 1 for the frame, and the way it lies (a direction in x, z). */
	uFlash: { value: 0 },
	uFlashDir: { value: new THREE.Vector2(1, 0) },
};

/** Declarations and the light itself: prepend to a fragment shader. Needs nothing else. */
export const LAMPLIGHT = `
uniform vec4 uLights[${MAX_LIGHTS}];
uniform vec3 uLightCols[${MAX_LIGHTS}];
uniform int uLightCount;
uniform float uLampShow;
uniform float uDark;
uniform float uFlash;
uniform vec2 uFlashDir;

/* 1 at a flame, easing to nothing at its reach. */
float lampFall(float d, float reach) {
	float x = min(d / reach, 1.);
	return pow(1. - x * x, 1.6);
}

/* The light of every flame and lamp near a point, on a face looking along N. Faces turned away are dim, not black. */
vec3 lamplight(vec3 world, vec3 N) {
	vec3 sum = vec3(0.);
	for (int i = 0; i < ${MAX_LIGHTS}; i++) {
		if (i >= uLightCount) break;
		vec3 to = uLights[i].xyz - world;
		float d2 = dot(to, to);
		float reach = uLights[i].w;
		if (d2 >= reach * reach) continue;
		float d = sqrt(d2);
		float facing = dot(N, to / max(d, 1e-4));
		sum += uLightCols[i] * lampFall(d, reach) * (.42 + .58 * max(facing, 0.) + .16 * min(facing, 0.));
	}
	// Two flames together do not burn the paint out.
	return sum * uLampShow / (1. + .3 * dot(sum, vec3(.4, .4, .2)));
}

/* A painted surface under them: the warm colour goes into the paint, and a little lies on top. */
vec3 lamplit(vec3 paint, vec3 world, vec3 N) {
	if (uLightCount < 1) return vec3(0.);
	return (paint * 1.05 + .035) * lamplight(world, N);
}

/* Lightning, laid over a colour before it is graded: cool, and strong on what was dark. */
vec3 flashed(vec3 c) {
	return c + (c * 1.6 + sqrt(max(c, 0.)) * .26 + .01) * vec3(.82, .92, 1.2) * uFlash;
}
`;
