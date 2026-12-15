/**
 * Game, off a phone: the picture finished after it is drawn. The scene is drawn as light (linear and unclamped: `POST`
 * in the shaders) into a multisampled target of its own, and from there, each read straight from that target:
 *
 * - the hulls, decks and islands are shaded where they meet (ambient occlusion: the shader of three's GTAOPass, at half
 *   size, from the depth alone, so nothing is drawn twice for it);
 * - the sun's light is drawn out in shafts past whatever stands in front of it, a cloud's edge, an island, a mast (a
 *   quarter-size march from each pixel toward the sun through the bright sky round it);
 * - what is brighter than white is drawn small and soft, to glow: the sun and its path on the water, lamps, fire, a flare;
 *
 * and then, in one last pass onto the canvas, all of it is laid together and made a picture: the lens a little
 * stretched for speed, a flare off the sun, ACES through three's own curve, a grade (cool shadows, warm highlights,
 * moonlight by night), the corners let down, a fine grain.
 *
 * Why so few passes: in Chrome on a Mac every pass that reads what the one before it drew stalls the GPU for the best
 * part of a millisecond (measured: three's UnrealBloomPass, thirteen such passes, came to six milliseconds a frame at
 * any size, its own drawing nearly nothing). So everything here reads the scene and nothing else, and only the last
 * pass reads what the others drew. The glow's soft levels are the bright pass's own mipmaps, made by the browser.
 *
 * Every target follows the drawing buffer's size, so the governor's pixel ratio (`pace`) sets what all of it costs.
 * Game: and the governor says how much of the finish there is besides (`quality`): the shading softened over a wide
 * square or a narrow one, or none, and how many steps the air takes. Neither is a define, so neither recompiles a
 * program when it changes, and both are eased to (the shading fades in and out over a second and a half, the air is
 * given or taken a step at a time), so no step of the governor's is seen as a jump.
 */
import * as THREE from "three";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

/** The scene's uniforms the finish reads: the sun, the night, the weather, and where the eye is. */
interface Shared {
	uSunDir: THREE.IUniform<THREE.Vector3>;
	uSunCol: THREE.IUniform<THREE.Vector3>;
	uHorizon: THREE.IUniform<THREE.Vector3>;
	uNight: THREE.IUniform<number>;
	uOvercast: THREE.IUniform<number>;
	uUnder: THREE.IUniform<number>;
	uTime: THREE.IUniform<number>;
	uRain: THREE.IUniform<number>;
	uZenith: THREE.IUniform<THREE.Vector3>;
	uDeep: THREE.IUniform<THREE.Vector3>;
	uCloud: THREE.IUniform<THREE.Vector2>;
	uMurk: THREE.IUniform<number>;
	uShadowMap: THREE.IUniform<THREE.Texture | null>;
	uShadowMatrix: THREE.IUniform<THREE.Matrix4>;
}

export interface PostOptions {
	/** Shade where things meet: the dearest part, left off a small screen. */
	ao: boolean;
	/** Game: how many steps the air's march takes at first (\`AIR\`), at most `AIR_STEPS`; 0 leaves it out for good. */
	air?: number;
}

/** Game: the most steps the air's march can be given (see `quality`). */
export const AIR_STEPS = 16;

/** Game: how much of the finish the governor allows just now (see `pace` in scene.ts). */
export interface Finish {
	/** The shading where things meet: 2 softened over a square of five half-size pixels, 1 over three, 0 none. */
	ao: number;
	/** Steps of the air's march; 0, none. */
	air: number;
}

const VERTEX = `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4(position.xy, 0., 1.);
}`;

/**
 * What glows, at half size: what is brighter than `uThreshold`, eased in over `uKnee` so nothing snaps on. Four taps a
 * texel out, a soft four-by-four block of the full picture to each pixel: a glint a pixel wide does not flicker.
 */
const BRIGHT = `
uniform sampler2D tColor;
uniform float uThreshold;
uniform float uKnee;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
	vec3 c = texture2D(tColor, vUv + uTexel * vec2(-1., -1.)).rgb + texture2D(tColor, vUv + uTexel * vec2(1., -1.)).rgb
		+ texture2D(tColor, vUv + uTexel * vec2(-1., 1.)).rgb + texture2D(tColor, vUv + uTexel * vec2(1., 1.)).rgb;
	c = min(c * .25, vec3(40.));
	if (!(c.r + c.g + c.b >= 0.)) c = vec3(0.);
	float l = max(c.r, max(c.g, c.b));
	float soft = clamp(l - uThreshold + uKnee, 0., 2. * uKnee);
	soft = soft * soft / (4. * uKnee + 1e-4);
	gl_FragColor = vec4(c * max(soft, l - uThreshold) / max(l, 1e-4), 1.);
}`;

/**
 * The shafts, at a quarter size: from each pixel a march toward the sun, adding up the sky it passes over where that is
 * brighter than the sky is elsewhere (`uFloor`): the sun, its glow, a cloud's lit edge. Nothing stands at the far
 * plane but the sky, so whatever is drawn in front of it is a gap in the light. The farther from the sun, the fainter.
 */
const RAYS = `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uSun;
uniform float uAspect;
uniform float uFloor;
varying vec2 vUv;
vec3 source(vec2 p) {
	float sky = step(.99999, texture2D(tDepth, p).r);
	vec3 c = min(texture2D(tColor, p).rgb, vec3(10.));
	float l = dot(c, vec3(.2126, .7152, .0722));
	vec2 off = (p - uSun) * vec2(uAspect, 1.);
	return c * max(l - uFloor, 0.) / max(l, 1e-3) * sky * exp(-dot(off, off) * 9.);
}
void main() {
	vec2 way = uSun - vUv;
	float len = length(way * vec2(uAspect, 1.));
	vec2 toward = way / 36.;
	vec2 p = vUv + toward * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
	vec3 sum = vec3(0.);
	float w = 1.;
	float total = 0.;
	for (int i = 0; i < 36; i++) {
		sum += source(p) * w;
		total += w;
		w *= .95;
		p += toward;
	}
	gl_FragColor = vec4(sum / total * exp(-len * len * 2.2), 1.);
}`;

/**
 * Game: the air itself, at a quarter size: from each pixel a short march out along the look to whatever stands there,
 * through a layer of low haze that lies thickest on the sea and thins with height, adding the light it scatters toward
 * the eye: the sun's, strongest looking toward it (forward scatter, as a real haze does), where the sun reaches that
 * part of the air past the islands, the hulls, the rigging (the sun's shadow map) and the cloud (its shade), and the
 * sky's everywhere. So the shadow of a cloud or an island is a darker wedge in the air, and the sun comes through the
 * gaps between in shafts. Under a storm the rain hangs under the heaviest cloud in grey curtains. Under the water the
 * same march gathers the light let down through the moving surface, in shafts that sway with the waves.
 * Each pixel's march begins a little further on than its neighbour's (interleaved gradient noise), so a few steps do
 * for many; the finish reads it back with weights that follow the depth, so the steps and the stagger are not seen.
 * In rgb what the air adds, in a how much of what is behind it is still seen through it.
 */
const AIR = `
uniform sampler2D tDepth;
uniform sampler2D uShadowMap;
uniform mat4 uShadowMatrix;
uniform mat4 uInverse;
uniform mat4 uWorld;
uniform vec3 uEye;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uDeep;
uniform vec2 uCloud;
uniform float uOvercast;
uniform float uRain;
uniform float uNight;
uniform float uTime;
uniform float uUnder;
uniform float uMurk;
uniform float uThick;
uniform float uReach;
// Game: how many steps the march takes, as many as the governor allows (\`quality\`): a uniform, not a define, so that
// changing it does not make the program again. The loops run to the most there can be and stop at it.
uniform float uSteps;
varying vec2 vUv;
#define STEPS ${AIR_STEPS}

float airHash(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * .1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}
float airNoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3. - 2. * f);
	return mix(mix(airHash(i), airHash(i + vec2(1., 0.)), u.x), mix(airHash(i + vec2(0., 1.)), airHash(i + vec2(1., 1.)), u.x), u.y);
}
/* The fair-weather cloud's shade, as \`cloudShade\` in common.glsl has it, at two octaves for the air. */
float airCloud(vec3 w) {
	if (uSunDir.y < .02 || w.y > 150.) return 1.;
	vec2 q = (w.xz + uSunDir.xz / uSunDir.y * (150. - w.y)) / 140. + uCloud * .6 + uTime * vec2(.0035, .0012);
	float n = (airNoise(q) * .5 + airNoise(q * 2.03 + vec2(1.7, -3.1)) * .25) / .75;
	float edge = mix(.53, .34, smoothstep(0., .7, uOvercast));
	return 1. - .9 * smoothstep(edge - .03, edge + .12, n) * (1. - smoothstep(.55, .95, uOvercast));
}
/* Whether the sun reaches a point past what stands in its way: one look into its map, and full sun outside it. */
float airSun(vec3 w) {
	vec4 sc = uShadowMatrix * vec4(w, 1.);
	vec3 c = sc.xyz / sc.w * .5 + .5;
	if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
	return step(c.z - .0015, texture2D(uShadowMap, c.xy).r);
}

void main() {
	float depth = texture2D(tDepth, vUv).r;
	vec4 view = uInverse * vec4(vUv * 2. - 1., depth * 2. - 1., 1.);
	vec3 world = (uWorld * vec4(view.xyz / view.w, 1.)).xyz;
	vec3 ray = world - uEye;
	float far = length(ray);
	vec3 dir = ray / far;
	float reach = min(far, uReach);
	float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
	float mu = dot(dir, uSunDir);
	vec3 sum = vec3(0.);
	float seen = 1.;
	float last = 0.;
	if (uUnder > .5) {
		// Under the water: the sun let down through the surface, bent toward the straight down, and broken by the waves
		// into moving bars; fading as the water deepens and with distance, and stopped by the hulls over it.
		vec3 down = normalize(vec3(uSunDir.x * .6, max(uSunDir.y, .2), uSunDir.z * .6));
		float g = .55;
		float phase = (1. - g * g) / pow(1. + g * g - 2. * g * dot(dir, down), 1.5) * .25 + .08;
		for (int i = 0; i < STEPS; i++) {
			if (float(i) >= uSteps) break;
			float t = reach * pow((float(i) + jitter) / uSteps, 1.6);
			vec3 p = uEye + dir * t;
			vec2 top = p.xz + down.xz / down.y * -p.y;
			float bars = airNoise(top * .45 + uTime * vec2(.21, .07)) * airNoise(top * .23 - uTime * vec2(.05, .15) + 4.1);
			bars = smoothstep(.16, .4, bars);
			float lit = bars * exp(min(p.y, 0.) * .07) * mix(1., airSun(p), smoothstep(4., 14., t));
			sum += lit * exp(-t * .06 * uMurk) * (t - last);
			last = t;
		}
		gl_FragColor = vec4(uSunCol * (vec3(.2, .75, 1.) * phase * .07 * uThick) * sum * (1. - uNight), 1.);
		return;
	}
	// The haze's colours: the sun's light through forward scatter (two lobes, the narrow one a glow round the sun),
	// and the sky's, bluer than the horizon's paleness.
	float g = .76;
	float forward = (1. - g * g) / pow(1. + g * g - 2. * g * mu, 1.5);
	float phase = forward * .045 + .06 + pow(max(mu, 0.), 24.) * .8;
	float day = smoothstep(-.06, .08, uSunDir.y);
	vec3 sunLight = uSunCol * phase * day * (1. - .8 * uOvercast);
	vec3 skyLight = mix(mix(uHorizon, uZenith * 2.4, .45) * .75, uHorizon * .7, uOvercast);
	float storm = smoothstep(.3, .9, uOvercast) * (.3 + .7 * uRain);
	for (int i = 0; i < STEPS; i++) {
		if (float(i) >= uSteps) break;
		float t = reach * pow((float(i) + jitter) / uSteps, 2.);
		vec3 p = uEye + dir * t;
		float dt = t - last;
		last = t;
		// Thickest on the sea, a tenth as thick some 300 m up; thicker in weather.
		// And kept thin round the eye, so what is near stays sharp against what is far.
		float rho = uThick * exp(-max(p.y, 0.) / 26.) * (1. + 2. * uOvercast + 2. * uRain) * mix(.2, 1., smoothstep(8., 120., t));
		// Rain curtains: grey columns under the heaviest of a storm's cloud, drifting with it.
		if (storm > 0.) {
			vec2 q = p.xz / 260. + uCloud * .6 + uTime * vec2(.004, .0015);
			float cell = airNoise(q) * .65 + airNoise(q * 3.1 + 2.3) * .35;
			rho += storm * .006 * smoothstep(.55, .75, cell) * (1. - smoothstep(60., 140., p.y));
		}
		// The shade of what stands in the sun only counts out past the boat: the poles, rails and rigging close by would
		// otherwise lay thin dark sheets through the air round the eye, a net strung between them and across the sky.
		float lit = mix(1., airSun(p), smoothstep(14., 40., t)) * airCloud(p);
		float through = exp(-rho * dt);
		sum += seen * (sunLight * lit + skyLight) * (1. - through);
		seen *= through;
	}
	gl_FragColor = vec4(sum, seen);
}`;

/** Everything laid together, and light made a picture. */
const FINISH = `
#include <packing>
#include <tonemapping_pars_fragment>
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform sampler2D tAO;
uniform sampler2D tRays;
uniform sampler2D tBright;
uniform sampler2D tAir;
uniform vec2 uAirSize;
uniform float uAirOn;
uniform vec2 uTexel;
uniform vec2 uAOTexel;
uniform vec2 uBrightTexel;
uniform float uAspect;
uniform float uAO;
uniform float uAOWide;
uniform float uNear;
uniform float uFar;
uniform vec3 uRayCol;
uniform float uBloom;
uniform float uExposure;
uniform float uRush;
uniform float uNightGrade;
uniform float uTime;
/** Where the sun is on the screen (xy), and how much of a flare it can throw (z: 0 behind the eye, by night, under cloud). */
uniform vec3 uSun;
uniform vec3 uFlare;
varying vec2 vUv;

float hash12(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * .1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}
float luma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec3 seen(vec2 uv) {
	vec3 c = texture2D(tColor, uv).rgb;
	// A NaN anywhere would show as a black square: none gets through.
	return c.r + c.g + c.b >= 0. ? min(c, vec3(4e3)) : vec3(0.);
}

/* Game: the air (\`AIR\`), drawn at a quarter size, read back here at full: the nine quarter-size pixels round this
   one, weighted by how near they lie (a small blur, which takes out the stagger of the marches) and by how near their
   distance is to this one's, so a mast against the sky keeps a sharp edge to its shafts. */
vec4 air(vec2 uv, float depth) {
	float here = -perspectiveDepthToViewZ(depth, uNear, uFar);
	vec2 at = uv * uAirSize - .5;
	vec2 base = floor(at + .5);
	vec4 sum = vec4(0.);
	float total = 0.;
	for (int j = -1; j <= 1; j++) {
		for (int i = -1; i <= 1; i++) {
			vec2 cell = base + vec2(float(i), float(j));
			vec2 q = (cell + .5) / uAirSize;
			float there = -perspectiveDepthToViewZ(texture2D(tDepth, q).r, uNear, uFar);
			vec2 o = cell - at;
			float w = exp(-dot(o, o) * .6) / (.02 + abs(there - here) / here) + 1e-5;
			sum += texture2D(tAir, q) * w;
			total += w;
		}
	}
	return sum / total;
}

/* The glow: the bright pass's mipmaps from the finest to some sixty times coarser, each read with a small tent. */
vec3 glow(vec2 uv) {
	vec3 sum = vec3(0.);
	float total = 0.;
	for (int i = 0; i < 6; i++) {
		float lod = float(i);
		vec2 t = uBrightTexel * exp2(lod) * .75;
		vec3 s = textureLod(tBright, uv + vec2(-t.x, -t.y), lod).rgb + textureLod(tBright, uv + vec2(t.x, -t.y), lod).rgb
			+ textureLod(tBright, uv + vec2(-t.x, t.y), lod).rgb + textureLod(tBright, uv + vec2(t.x, t.y), lod).rgb;
		float w = 1.3 - .2 * lod;
		sum += s * .25 * w;
		total += w;
	}
	return sum / total;
}

/* A lens's answer to the sun in view: ghosts strung through the middle of the frame, a halo, and a long streak. */
vec3 flare(vec2 uv) {
	if (uSun.z <= 0.) return vec3(0.);
	// How much of the sun shows: its disc is many times brighter than anything round it, a cloud or a hull over it is not.
	vec2 t = uTexel * 3.;
	float shown = luma(seen(uSun.xy) + seen(uSun.xy + vec2(t.x, 0.)) + seen(uSun.xy - vec2(t.x, 0.)) + seen(uSun.xy + vec2(0., t.y)) + seen(uSun.xy - vec2(0., t.y))) * .2;
	float on = smoothstep(4., 14., shown) * uSun.z * (1. - smoothstep(-.03, .02, max(max(-uSun.x, uSun.x - 1.), max(-uSun.y, uSun.y - 1.))));
	if (on <= 0.) return vec3(0.);
	vec2 a = vec2(uAspect, 1.);
	vec2 axis = uSun.xy - .5;
	vec3 sum = vec3(0.);
	// Ghosts: soft discs and a ring, each tinted as a coated lens tints them.
	for (int i = 0; i < 5; i++) {
		float k = i == 0 ? -.35 : i == 1 ? -.7 : i == 2 ? -1.15 : i == 3 ? .45 : -.2;
		float size = i == 0 ? .05 : i == 1 ? .09 : i == 2 ? .16 : i == 3 ? .035 : .02;
		vec3 tint = i == 0 ? vec3(.3, .55, 1.) : i == 1 ? vec3(.35, 1., .55) : i == 2 ? vec3(1., .45, .25) : i == 3 ? vec3(1., .8, .5) : vec3(.6, .5, 1.);
		float d = length((uv - (.5 + axis * k)) * a);
		float disc = smoothstep(size, size * .55, d);
		float ring = i == 2 ? exp(-pow((d - size) / (size * .08), 2.)) * .6 : 0.;
		sum += tint * (disc * .012 + ring * .01);
	}
	// A halo round the middle of the frame, on the sun's side.
	float r = length((uv - .5) * a);
	sum += vec3(.4, .7, 1.) * exp(-pow((r - .42) / .02, 2.)) * .02 * max(dot(normalize((uv - .5) * a + 1e-4), normalize(axis * a + 1e-4)), 0.);
	// The streak: long and thin across the frame through the sun, as an anamorphic lens draws it.
	vec2 s = (uv - uSun.xy) * a;
	sum += vec3(.55, .75, 1.) * exp(-abs(s.y) * 300.) * exp(-abs(s.x) * 2.6) * .22;
	return sum * uFlare * on;
}

void main() {
	vec2 uv = vUv;
	vec2 mid = uv - .5;
	float edge = dot(mid * vec2(uAspect, 1.), mid * vec2(uAspect, 1.));
	// The lens: colour parted a little at the edges, more at speed.
	vec2 split = mid * (.0011 + .005 * uRush) * smoothstep(.05, .5, edge);
	vec3 c = vec3(seen(uv - split).r, seen(uv).g, seen(uv + split).b);
	// At speed the edges of the picture are drawn out toward its middle.
	if (uRush > .01) {
		float k = uRush * .045 * smoothstep(.04, .45, edge);
		vec3 acc = c;
		for (int i = 1; i <= 6; i++) acc += seen(uv - mid * k * float(i) / 6.);
		c = acc / 7.;
	}
#ifdef AO
	float depth = texture2D(tDepth, uv).r;
	// Game: none at all where the governor has let it fade out (\`quality\`): not a look is taken.
	if (depth < 1. && uAO > 0.) {
		float far = -perspectiveDepthToViewZ(depth, uNear, uFar);
		// Sixteen looks a half-size pixel apart, each the mean of four: an even square of five, which evens out the
		// shading's two-by-two turns exactly and smooths its steps; each weighted by how near its depth is to this
		// pixel's, so a rail's shade does not spill onto the sea behind it.
		// Game: or, a step down the governor's ladder, four looks half that apart: an even square of three, which evens
		// the turns out exactly too (each pair of looks weighs the odd and the even half-size pixels alike), for eight
		// reads of a texture where there were thirty-two; a little less softened, and no net comes back.
		float ao = 0.;
		float weight = 0.;
		float n = uAOWide > .5 ? 4. : 2.;
		for (int j = 0; j < 4; j++) {
			if (float(j) >= n) break;
			for (int i = 0; i < 4; i++) {
				if (float(i) >= n) break;
				vec2 q = uv + (vec2(float(i), float(j)) - (n - 1.) * .5) * uAOTexel;
				float there = -perspectiveDepthToViewZ(texture2D(tDepth, q).r, uNear, uFar);
				float w = max(0., 1. - abs(there - far) / (.08 * far + .05));
				ao += texture2D(tAO, q).r * w;
				weight += w;
			}
		}
		ao = weight > 0. ? ao / weight : 1.;
		// Light that is its own (a lamp, a glint) is not shaded; nor what is too far off for the shading to be right.
		float keep = uAO * (1. - smoothstep(30., 140., far)) * (1. - smoothstep(2.5, 7., luma(c)));
		c *= mix(1., ao, keep);
	}
#endif
	if (uAirOn > 0.) {
		vec4 a = air(uv, texture2D(tDepth, uv).r);
		c = c * a.a + a.rgb;
	}
	// The shafts were drawn at a quarter size, each pixel's march started a little further on than its neighbour's:
	// read with a tent over four of them, so that the steps of the march are not seen and neither is the stagger.
	vec2 q = uTexel * 4.;
	c += (texture2D(tRays, uv + vec2(-q.x, -q.y)).rgb + texture2D(tRays, uv + vec2(q.x, -q.y)).rgb + texture2D(tRays, uv + vec2(-q.x, q.y)).rgb + texture2D(tRays, uv + vec2(q.x, q.y)).rgb) * .25 * uRayCol;
	c += glow(uv) * uBloom;
	c += flare(uv);
	// Night is seen as moonlight: bluer, and with less of its colour, before the curve.
	float l = luma(c);
	c = mix(c, mix(vec3(l), c, .45) * vec3(.72, .88, 1.2), uNightGrade);
	c = ACESFilmicToneMapping(c * uExposure);
	// The grade, on the picture: shadows to teal, highlights to gold, a little more colour.
	l = luma(c);
	c *= mix(vec3(1.), vec3(.82, 1.01, 1.16), (1. - smoothstep(0., .3, l)) * .7);
	c *= mix(vec3(1.), vec3(1.1, 1.02, .86), smoothstep(.35, 1., l) * .6);
	c = max(mix(vec3(luma(c)), c, 1.2), 0.);
	vec3 g = sRGBTransferOETF(vec4(c, 1.)).rgb;
	// A gentle S, deeper shadow and the same white.
	g = mix(g, g * g * (3. - 2. * g), .36);
	// The corners let down, as a lens does.
	g *= 1. - .42 * smoothstep(.08, 1.05, edge);
	// A fine grain, finest in the light, and the dither that keeps a slow sky from banding.
	float n = hash12(gl_FragCoord.xy + fract(uTime * 7.31) * 517.) - .5;
	g += n * (.008 * (1. - .6 * g.g) + 1. / 255.);
	gl_FragColor = vec4(g, 1.);
}`;

const target = (width: number, height: number, mipmaps = false) =>
	new THREE.WebGLRenderTarget(width, height, {
		type: THREE.HalfFloatType,
		depthBuffer: false,
		generateMipmaps: mipmaps,
		minFilter: mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
		magFilter: THREE.LinearFilter,
	});

const shader = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, string> = {}) =>
	new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending });

const smooth = (lo: number, hi: number, v: number) => {
	const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
	return t * t * (3 - 2 * t);
};

export const createPost = (renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, shared: Shared, { ao, air: steps = 12 }: PostOptions) => {
	/** The scene as light: multisampled (the canvas has none of its own now), with its depth kept to be read. */
	const scene = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: false, depthTexture: new THREE.DepthTexture(1, 1) });
	const [bright, rays, airy] = [target(1, 1, true), target(1, 1), target(1, 1)];
	const quad = new FullScreenQuad();

	// Three's GTAO, for its shader: drawn here at half size from the scene's depth, and its own denoising pass left
	// out (the last pass softens it instead). Its own noise repeats every five pixels, which four looks a pixel apart
	// cannot even out: it showed as a fine dark net over everything. So its turns are laid in a square of two by two
	// instead, which four looks half a pixel apart in the last pass (each taking a square of four) average away exactly.
	const gtao = ao ? new GTAOPass(new THREE.Scene(), camera, 1, 1, { depthTexture: scene.depthTexture ?? undefined }) : null;
	if (gtao) {
		const turns = [0, 2, 3, 1].map((k) => (k * Math.PI) / 12);
		const data = new Uint8Array(turns.flatMap((angle) => [(Math.cos(angle) * 0.5 + 0.5) * 255, (Math.sin(angle) * 0.5 + 0.5) * 255, 127, 255]));
		const noise = new THREE.DataTexture(data, 2, 2);
		noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
		noise.needsUpdate = true;
		gtao.gtaoNoiseTexture.dispose();
		gtao.gtaoNoiseTexture = noise;
		gtao.gtaoMaterial.uniforms.tNoise!.value = noise;
	}
	// The world's units are a boat's length or so: a hull shades the deck and the water a hand's breadth round it.
	// What counts as standing over a point is only what is near it in depth too (`thickness`, some two metres): at 14 m
	// a pole or a canopy a stride in front of the water behind it shaded that water, in long streaks along each of the
	// few turns its looks are laid at, and a skiff's whole console under its roof and the floats under a pontoon went
	// near black.
	gtao?.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.6, thickness: 0.18, scale: 1.1, samples: 12, distanceFallOff: 1 });
	const occlusion = gtao?.gtaoMaterial.uniforms;

	const brightPass = shader(BRIGHT, { tColor: { value: scene.texture }, uThreshold: { value: 2.4 }, uKnee: { value: 1 }, uTexel: { value: new THREE.Vector2() } });
	const sun = new THREE.Vector2();
	const raysPass = shader(RAYS, { tColor: { value: scene.texture }, tDepth: { value: scene.depthTexture }, uSun: { value: sun }, uAspect: { value: 1 }, uFloor: { value: 1 } });
	// Game: the air shares the scene's own uniforms for the sun, the sky, the weather and the sun's shadow map.
	const { uSunDir, uSunCol, uHorizon, uZenith, uDeep, uCloud, uOvercast, uRain, uNight, uTime, uUnder, uMurk, uShadowMap, uShadowMatrix } = shared;
	const airPass = shader(
		AIR,
		{
			tDepth: { value: scene.depthTexture },
			...{ uSunDir, uSunCol, uHorizon, uZenith, uDeep, uCloud, uOvercast, uRain, uNight, uTime, uUnder, uMurk, uShadowMap, uShadowMatrix },
			uInverse: { value: camera.projectionMatrixInverse },
			uWorld: { value: camera.matrixWorld },
			uEye: { value: new THREE.Vector3() },
			uThick: { value: 0 },
			uReach: { value: 2500 },
			uSteps: { value: 1 },
		},
	);
	const finish = shader(
		FINISH,
		{
			tColor: { value: scene.texture },
			tDepth: { value: scene.depthTexture },
			tAO: { value: gtao?.gtaoRenderTarget.texture ?? null },
			tRays: { value: rays.texture },
			tBright: { value: bright.texture },
			tAir: { value: airy.texture },
			uAirSize: { value: new THREE.Vector2(1, 1) },
			uAirOn: { value: 0 },
			toneMappingExposure: { value: 1 },
			uTexel: { value: new THREE.Vector2() },
			uAOTexel: { value: new THREE.Vector2() },
			uBrightTexel: { value: new THREE.Vector2() },
			uAspect: { value: 1 },
			uAO: { value: 0.85 },
			uAOWide: { value: 1 },
			uNear: { value: 0.5 },
			uFar: { value: 4000 },
			uRayCol: { value: new THREE.Vector3() },
			uBloom: { value: 0.6 },
			uExposure: { value: 1 },
			uRush: { value: 0 },
			uNightGrade: { value: 0 },
			uTime: { value: 0 },
			uSun: { value: new THREE.Vector3() },
			uFlare: { value: new THREE.Vector3() },
		},
		ao ? { AO: "" } : {},
	);
	const set = (material: THREE.ShaderMaterial, name: string, value: unknown) => {
		(material.uniforms[name] as THREE.IUniform).value = value;
	};
	const vec = (material: THREE.ShaderMaterial, name: string) => (material.uniforms[name] as THREE.IUniform<THREE.Vector2 & THREE.Vector3>).value;

	const size = { width: 0, height: 0 };
	const setSize = (width: number, height: number) => {
		if (width === size.width && height === size.height) return;
		Object.assign(size, { width, height });
		scene.setSize(width, height);
		const half = [Math.max(1, Math.round(width / 2)), Math.max(1, Math.round(height / 2))] as const;
		bright.setSize(...half);
		const quarter = [Math.max(1, Math.round(width / 4)), Math.max(1, Math.round(height / 4))] as const;
		rays.setSize(...quarter);
		airy.setSize(...quarter);
		vec(finish, "uAirSize").set(...quarter);
		gtao?.setSize(...half);
		vec(brightPass, "uTexel").set(1 / width, 1 / height);
		vec(finish, "uTexel").set(1 / width, 1 / height);
		vec(finish, "uAOTexel").set(1 / half[0], 1 / half[1]);
		vec(finish, "uBrightTexel").set(1 / half[0], 1 / half[1]);
		set(finish, "uAspect", width / height);
		set(raysPass, "uAspect", width / height);
	};

	/** How fast the eye is going, units a second, eased; and where it was. */
	const eye = { speed: 0, at: new THREE.Vector3(), last: 0 };
	/**
	 * Game: the finish the governor asks for (`quality`), and the finish drawn now, which follows it: the shading's
	 * strength fades over a second and a half (and its square narrows only once it has faded out, or widens before it
	 * fades in), the air gains or loses a step every sixth of a second.
	 */
	const air = Math.min(Math.max(0, Math.round(steps)), AIR_STEPS);
	const wanted: Finish = { ao: gtao ? 2 : 0, air };
	const drawn = { ao: gtao ? 1 : 0, wide: 1, air, stepped: 0 };
	const [ahead, toSun] = [new THREE.Vector3(), new THREE.Vector3()];
	const [white, was] = [new THREE.Color(1, 1, 1), new THREE.Color()];

	const pass = (material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => {
		quad.material = material;
		renderer.setRenderTarget(to);
		quad.render(renderer);
	};

	/** After the scene has been drawn into `target`: the rest of the frame, onto the canvas. */
	const render = () => {
		const now = performance.now();
		const dt = Math.min(Math.max((now - eye.last) / 1000, 1e-3), 0.25);
		eye.last = now;
		const moved = camera.position.distanceTo(eye.at) / dt;
		eye.at.copy(camera.position);
		// A cut (a new view, a game begun) is not speed.
		eye.speed += ((moved > 400 ? eye.speed : moved) - eye.speed) * (1 - Math.exp(-dt * 4));

		const night = uNight.value;
		const under = uUnder.value > 0.5;
		const cloud = uOvercast.value;
		camera.getWorldDirection(ahead);
		toSun.copy(uSunDir.value).multiplyScalar(1000).add(camera.position).project(camera);
		sun.set(toSun.x * 0.5 + 0.5, toSun.y * 0.5 + 0.5);
		const facing = smooth(0, 0.35, ahead.dot(uSunDir.value));
		const low = 1 - smooth(0.05, 0.55, uSunDir.value.y);
		const day = (1 - smooth(0.25, 0.75, night)) * (uSunDir.value.y > -0.02 ? 1 : 0);
		// For measuring: `window.__postOff` names parts to leave out (a: the shading, r: the shafts, b: the glow).
		const off = (globalThis as { __postOff?: string }).__postOff ?? "";

		const kept = { autoClear: renderer.autoClear, alpha: renderer.getClearAlpha(), ...renderer.info.render };
		renderer.getClearColor(was);
		renderer.autoClear = false;

		// Game: the shading eased toward what the governor allows, and not drawn at all once it has faded out.
		drawn.ao += Math.max(-dt / 1.5, Math.min(dt / 1.5, (wanted.ao > 0 ? 1 : 0) - drawn.ao));
		if (wanted.ao > 0) drawn.wide = wanted.ao >= 2 ? 1 : 0;
		const shading = Boolean(gtao && occlusion && !off.includes("a")) && drawn.ao > 0.001;
		if (gtao && occlusion && shading) {
			occlusion.cameraNear!.value = camera.near;
			occlusion.cameraFar!.value = camera.far;
			(occlusion.cameraProjectionMatrix!.value as THREE.Matrix4).copy(camera.projectionMatrix);
			(occlusion.cameraProjectionMatrixInverse!.value as THREE.Matrix4).copy(camera.projectionMatrixInverse);
			(occlusion.cameraWorldMatrix!.value as THREE.Matrix4).copy(camera.matrixWorld);
			// The sky is left out of it (the shader draws nothing there): it is cleared to unshaded first.
			renderer.setRenderTarget(gtao.gtaoRenderTarget);
			renderer.setClearColor(white, 1);
			renderer.clear(true, false, false);
			pass(gtao.gtaoMaterial, gtao.gtaoRenderTarget);
		}
		set(finish, "uAO", shading ? (under ? 0.5 : 0.85) * drawn.ao * drawn.ao * (3 - 2 * drawn.ao) : 0);
		set(finish, "uAOWide", drawn.wide);
		set(finish, "uNear", camera.near);
		set(finish, "uFar", camera.far);

		// Game: the air's steps brought a step nearer what the governor allows every sixth of a second (a march of a
		// step more or less is the same haze, a little more or less finely drawn: no one step of it is seen).
		if (drawn.air !== wanted.air && now - drawn.stepped > 160) {
			drawn.air += Math.sign(wanted.air - drawn.air);
			drawn.stepped = now;
		}
		// Game: the air, unless left out (\`window.__postOff\` with v). Thin on a clear day, thicker in weather (the march
		// thickens it again by itself), and as thick as water under it.
		const airing = drawn.air > 0 && !off.includes("v");
		if (airing) {
			set(airPass, "uSteps", drawn.air);
			vec(airPass, "uEye").copy(camera.position);
			set(airPass, "uThick", under ? 1 : 0.0024 * (1 + 0.6 * smooth(0.3, 0.9, night)));
			set(airPass, "uReach", under ? 70 : Math.min(camera.far, 2500));
			pass(airPass, airy);
		}
		set(finish, "uAirOn", airing ? 1 : 0);

		// The shafts: only toward a sun in front of the eye, in clear enough air, by day, above water.
		const shafts = under || off.includes("r") ? 0 : facing * day * (1 - 0.75 * cloud) * (0.35 + 0.65 * low) * (1 - 0.5 * uRain.value);
		if (shafts > 0.01) {
			const h = uHorizon.value;
			set(raysPass, "uFloor", (0.2126 * h.x + 0.7152 * h.y + 0.0722 * h.z) * 1.25 + 0.1);
			pass(raysPass, rays);
		}
		vec(finish, "uRayCol").set(1, 0.9, 0.75).multiplyScalar(shafts > 0.01 ? 0.55 * shafts : 0);

		// What glows: over the brightest day-lit white by day, lower at night, when a lamp is the brightest thing about.
		const glowing = !off.includes("b");
		if (glowing) {
			set(brightPass, "uThreshold", 2.4 - 1.7 * smooth(0.2, 0.8, night));
			pass(brightPass, bright);
		}
		set(finish, "uBloom", glowing ? (0.32 + 0.38 * smooth(0.2, 0.8, night) + 0.18 * low * day) * (1 + 0.6 * uRain.value) : 0);

		set(finish, "uExposure", (1.05 + 0.25 * smooth(0.3, 1, night)) * (1 + 0.12 * cloud) * (under ? 1.1 : 1));
		set(finish, "uNightGrade", 0.75 * smooth(0.35, 0.95, night));
		set(finish, "uRush", smooth(9, 28, eye.speed));
		set(finish, "uTime", uTime.value);
		vec(finish, "uSun").set(sun.x, sun.y, under ? 0 : facing * day);
		vec(finish, "uFlare").copy(uSunCol.value).multiplyScalar((1 - cloud) * (0.6 + 0.6 * low));
		pass(finish, null);

		renderer.autoClear = kept.autoClear;
		renderer.setClearColor(was, kept.alpha);
		// What the frame drew is the scene's, as it was before the finish: the readouts and the probe count the scene.
		Object.assign(renderer.info.render, { calls: kept.calls, triangles: kept.triangles, points: kept.points, lines: kept.lines });
	};

	if (import.meta.env.DEV) Object.assign(globalThis, { __post: { gtao, scene, bright, rays, airy, airPass, finish } });
	return {
		/** Where the scene is drawn. */
		target: scene,
		setSize,
		render,
		/** How fast the eye is going, units a second: for a readout. */
		speed: () => eye.speed,
		/**
		 * Game: how much of the finish to draw from now on (the governor's, `pace` in scene.ts), eased to (see `drawn`).
		 * Shading asked of a finish made without it (`PostOptions.ao`), or air of one made with none, is not drawn.
		 */
		quality(next: Finish) {
			wanted.ao = gtao ? Math.min(Math.max(Math.round(next.ao), 0), 2) : 0;
			wanted.air = air > 0 ? Math.min(Math.max(Math.round(next.air), 0), AIR_STEPS) : 0;
		},
		/** Game: the finish being drawn just now, for a readout: the shading's strength (0 to 1, and whether its square is the wide one) and the air's steps. */
		drawn: () => ({ ao: Math.round(drawn.ao * 100) / 100, wide: drawn.wide > 0, air: drawn.air }),
		dispose: () => {
			for (const each of [scene, bright, rays, airy]) each.dispose();
			for (const each of [brightPass, raysPass, airPass, finish]) each.dispose();
			gtao?.dispose();
			quad.dispose();
		},
	};
};

export type Post = ReturnType<typeof createPost>;
