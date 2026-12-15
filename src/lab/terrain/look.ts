/**
 * The lab's own touches to the game's shaders, so the bottom can be read: under water the game's look loses
 * everything a few dozen units off in its murk, which is right for a diver and no use for looking at what the
 * generator made. `clarified` takes one of the game's fragment shaders and lets `uTrue` (0 the game's look, 1 the
 * lab's) bring back each face's own colour under water, lit plainly and tinted a little by its depth, and `uClear`
 * thin the game's own fog; with contour lines every `uContour` units of height (0 for none) on top.
 */
import * as THREE from "three";

/** The uniforms the lab's shaders share: one set, handed to each material made with it. */
export const labUniforms = {
	uTrue: { value: 0 },
	uClear: { value: 1 },
	uContour: { value: 0 },
	uPop: { value: 0.85 },
};

const FOG = "col = mix(murk() * (.55 + .45 * exp(vWorld.y * .12)), col, exp(-far * .028));";
const GROUND_END = "gl_FragColor = vec4(grade(gSeen), 1.);";
const PLAIN_END = "gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1.);";
const HEAD = `uniform float uTrue;
uniform float uClear;
uniform float uContour;
`;
/** The end of a clarified shader: the colour as the game sees it (`gSeen`), or as the lab does, and the contours. */
const END = `
	vec3 labPaint = min(vTint, 1.);
	vec3 labLit = labPaint * (uSunCol * max(dot(N, uSunDir), 0.) * .55 * (.4 + .6 * lit) + mix(uHorizon, uZenith, .5 + .5 * N.y) * .7 + .06);
	// Tinted by the water over it, the deeper the bluer, never so far that its colour is lost.
	labLit *= mix(vec3(1.), vec3(.62, .86, 1.), smoothstep(0., 14., sunk));
	vec3 labSeen = mix(gSeen, labLit, uTrue * step(0., sunk));
	if (uContour > 0.) {
		float h = vWorld.y / uContour;
		float line = 1. - smoothstep(.5, 1.5, abs(fract(h + .5) - .5) / max(fwidth(h), 1e-4));
		// The waterline a little stronger than the rest.
		float shore = 1. - smoothstep(.5, 2., abs(vWorld.y) / max(fwidth(vWorld.y), 1e-4));
		labSeen *= 1. - .38 * max(line, shore);
	}
	gl_FragColor = vec4(grade(labSeen), 1.);`;

/** One of the game's fragment shaders (`FRAGMENT` or `GROUND_FRAGMENT`), clarified for the lab. Left as it was, with a warning, where it has changed too much to be. */
export const clarified = (fragment: string) => {
	let out = fragment;
	if (out.includes(FOG)) out = out.replace(FOG, FOG.replace("far * .028", "far * .028 * uClear"));
	else console.warn("terrain lab: the game's underwater fog has changed; the clarity slider will not thin it");
	if (out.includes(GROUND_END)) out = out.replace(GROUND_END, END);
	else if (out.includes(PLAIN_END)) out = out.replace(PLAIN_END, `vec3 gSeen = haze(col, cameraPosition, vWorld);${END}`);
	else {
		console.warn("terrain lab: the game's shader ends differently now; it is drawn as the game draws it");
		return fragment;
	}
	return HEAD + out;
};

/** The placement markers: a cone a thing, in its kind's colour, lit plainly and let through the murk by `uPop`. */
export const MARKER_FRAGMENT = `
uniform float uPop;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;
void main() {
	vec3 N = normalize(vNormal);
	vec3 col = vTint * (uSunCol * max(dot(N, uSunDir), 0.) * .5 + mix(uHorizon, uZenith, .5 + .5 * N.y) * .75 + .14);
	gl_FragColor = vec4(grade(mix(haze(col, cameraPosition, vWorld), col, uPop)), 1.);
}`;

/** The water standing over a cut, drawn see-through: bluer and darker the deeper. */
export const WATER_VERTEX = `
varying vec3 vWorld;
void main() {
	vec4 w = modelMatrix * vec4(position, 1.);
	vWorld = w.xyz;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const WATER_FRAGMENT = `
varying vec3 vWorld;
void main() {
	float d = clamp(-vWorld.y / 18., 0., 1.);
	vec3 col = mix(vec3(.2, .62, .74), vec3(.03, .16, .34), d) * (uSunCol * .35 + uHorizon * .55 + .05);
	gl_FragColor = vec4(grade(col), .16 + .22 * d);
}`;

/** A material for lines and outlines that shows over everything, in plain colour. */
export const overlay = (color: number, opacity = 1) => new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest: false, depthWrite: false });
