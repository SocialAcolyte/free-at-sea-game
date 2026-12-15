/**
 * The night over open water: the Milky Way's band across a clear sky, and now and then a shooting star. Both are drawn
 * on the sky behind everything (at the far plane, only where nothing stands in front), go under cloud and lightning,
 * and are gone by day. The band is one ribbon of triangles; a shooting star is one quad, shown while it falls.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";

const smooth = (lo: number, hi: number, v: number) => {
	const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
	return t * t * (3 - 2 * t);
};

/**
 * How much of the night sky shows, 0 to 1: all of it on a clear night, none by day, under cloud, or under the water;
 * and none while the sky is still light (`sky`, the brightness of its horizon, linear: some 0.1 by night, 0.35 and up
 * in a dusk's afterglow), so the band comes out as the sky goes dark and not over a sky still pink.
 */
export const starlight = (night: number, overcast: number, under: boolean, sky = 0) =>
	under ? 0 : smooth(0.45, 0.85, night) * (1 - smooth(0.15, 0.55, overcast)) * (1 - smooth(0.13, 0.3, sky));

/** Seconds to the next shooting star: some ten to thirty on a clear night, never while the stars are hidden. */
export const nextMeteor = (shown: number, random: () => number) => (shown < 0.2 ? Infinity : (10 + 20 * random()) / shown);

/** A shooting star's way across the sky: from a point well up, down and across some ten to twenty-five degrees, in a second or less. */
export const meteorPath = (random: () => number) => {
	const bearing = random() * Math.PI * 2;
	const up = 0.45 + random() * 0.7;
	const from = new THREE.Vector3(Math.cos(bearing) * Math.cos(up), Math.sin(up), Math.sin(bearing) * Math.cos(up));
	const across = bearing + (random() < 0.5 ? 1 : -1) * (0.6 + random() * 0.6);
	const fall = new THREE.Vector3(Math.cos(across) * 0.8, -0.6, Math.sin(across) * 0.8).normalize();
	const length = (10 + random() * 15) * (Math.PI / 180);
	const to = from.clone().addScaledVector(fall, length).normalize();
	return { from, to, seconds: 0.45 + random() * 0.55, bright: 0.6 + random() * 0.8 };
};

/** How bright a shooting star is through its fall (0 to 1 of the way): it flares up and goes out at the end. */
export const meteorGlow = (u: number) => (u <= 0 || u >= 1 ? 0 : smooth(0, 0.15, u) * (1 - smooth(0.7, 1, u)));

/** The band's pole: the band itself is the great circle round it, tilted across the sky. */
const POLE = new THREE.Vector3(0.42, 0.55, -0.72).normalize();

const SKY_VERTEX = `
varying vec3 vDir;
void main() {
	vDir = position;
	vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
	gl_Position = p.xyww;
}`;

const BAND_FRAGMENT = `
uniform vec3 uPole;
uniform float uShown;
varying vec3 vDir;
void main() {
	vec3 d = normalize(vDir);
	if (d.y < 0.) discard;
	vec3 e1 = normalize(cross(uPole, vec3(0., 1., 0.)));
	vec3 e2 = cross(uPole, e1);
	float lat = asin(clamp(dot(d, uPole), -1., 1.));
	float lon = atan(dot(d, e2), dot(d, e1));
	vec2 q = vec2(lon * 6., lat * 22.);
	float n = vnoise(q) * .55 + vnoise(q * 2.3 + 4.1) * .3;
#ifndef LITE
	n += vnoise(q * 5.1 - 2.7) * .15;
#endif
	// Wider and brighter toward its heart, its middle wandering a little; bright clouds of stars along it in a fainter
	// glow, and a soft haze either side.
	float heart = .5 + .5 * cos(lon - .6);
	float wide = .08 + .11 * heart * heart;
	float u = (lat - .035 * sin(lon * 2. + 1.)) / wide;
	float band = (exp(-u * u) * (.2 + 1.15 * smoothstep(.3, .8, n)) + .22 * exp(-u * u * .2)) * (.3 + .7 * heart);
	// Cut down its middle by a ragged lane of dust, broken where the star clouds stand in front of it.
	float lane = exp(-pow((lat - .02 * sin(lon * 3.) - .03 * (vnoise(q * .5 + 9.) - .5)) / (.016 + .02 * heart), 2.));
	band *= 1. - .75 * lane * smoothstep(.15, .7, heart) * (1. - .6 * smoothstep(.55, .85, n));
	// Blue-white in its arms, warm in its heart's star clouds.
	vec3 col = mix(vec3(.5, .6, .9), vec3(1., .84, .66), heart * smoothstep(.35, .8, n)) * band * .3;
#ifndef LITE
	// Dust of fainter stars, thick in the band.
	vec2 g = floor(vec2(lon, lat) * 420.);
	col += step(1. - .025 * band, hash21(g)) * .45 * band;
#endif
	float show = uShown * smoothstep(.02, .3, d.y) * (1. - uFlash);
	if (uOvercast > .004) show *= 1. - cloud(d).x;
	vec3 base = sky(d);
	gl_FragColor = vec4(grade(base + col * show) - grade(base), 1.);
}`;

const METEOR_VERTEX = `
attribute vec2 aCorner;
uniform vec3 uFrom;
uniform vec3 uTo;
uniform float uAlong;
varying float vAlong;
varying float vAcross;
void main() {
	vec3 head = normalize(mix(uFrom, uTo, uAlong));
	vec3 tail = normalize(mix(uFrom, uTo, max(uAlong - .45, 0.)));
	vec3 p = mix(tail, head, aCorner.x);
	vec3 side = normalize(cross(head - tail + 1e-5, p));
	p += side * aCorner.y * .0024 * (.4 + .6 * aCorner.x);
	vAlong = aCorner.x;
	vAcross = aCorner.y;
	vec4 at = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.);
	gl_Position = at.xyww;
}`;

const METEOR_FRAGMENT = `
uniform float uGlow;
varying float vAlong;
varying float vAcross;
void main() {
	float a = uGlow * vAlong * vAlong * (1. - vAcross * vAcross);
	gl_FragColor = vec4(vec3(.85, .92, 1.) * a * 1.6, 1.);
}`;

/** A ribbon of directions along the band's great circle, `wide` radians either side. */
const ribbon = (segments: number, wide: number) => {
	const e1 = new THREE.Vector3().crossVectors(POLE, new THREE.Vector3(0, 1, 0)).normalize();
	const e2 = new THREE.Vector3().crossVectors(POLE, e1);
	const at: number[] = [];
	const index: number[] = [];
	const rows = [-wide, -wide / 3, wide / 3, wide];
	for (let s = 0; s <= segments; s++) {
		const lon = (s / segments) * Math.PI * 2;
		for (const lat of rows) {
			const v = e1.clone().multiplyScalar(Math.cos(lon) * Math.cos(lat)).addScaledVector(e2, Math.sin(lon) * Math.cos(lat)).addScaledVector(POLE, Math.sin(lat));
			at.push(v.x, v.y, v.z);
		}
	}
	for (let s = 0; s < segments; s++)
		for (let r = 0; r < rows.length - 1; r++) {
			const a = s * rows.length + r;
			const b = a + rows.length;
			index.push(a, b, a + 1, a + 1, b, b + 1);
		}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	geometry.setIndex(index);
	return geometry;
};

export interface SkyNow {
	time: number;
	dt: number;
	night: number;
	overcast: number;
	under: boolean;
	/** How bright the sky's horizon is, linear (see `starlight`). */
	sky?: number;
}

export const createNightSky = (scene: TessellateScene, lite: boolean, random: () => number = Math.random) => {
	const look = { transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
	const bandOwn = { uPole: { value: POLE.clone() }, uShown: { value: 0 } };
	const bandMaterial = scene.plain(SKY_VERTEX, lite ? `#define LITE\n${BAND_FRAGMENT}` : BAND_FRAGMENT, look);
	bandMaterial.uniforms = { ...bandMaterial.uniforms, ...bandOwn };
	const band = scene.adopt(new THREE.Mesh(ribbon(lite ? 64 : 128, 0.42), bandMaterial));
	const meteorOwn = { uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uAlong: { value: 0 }, uGlow: { value: 0 } };
	const meteorMaterial = scene.plain(METEOR_VERTEX, METEOR_FRAGMENT, look);
	meteorMaterial.uniforms = { ...meteorMaterial.uniforms, ...meteorOwn };
	const quad = new THREE.BufferGeometry();
	quad.setAttribute("aCorner", new THREE.Float32BufferAttribute([0, -1, 1, -1, 0, 1, 1, 1], 2));
	// Never read: three wants a position to count the points by.
	quad.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(12), 3));
	quad.setIndex([0, 1, 2, 2, 1, 3]);
	const meteor = scene.adopt(new THREE.Mesh(quad, meteorMaterial));
	band.name = "nightsky:band";
	meteor.name = "nightsky:meteor";
	// Drawn among what is seen through, after the sky: a render order under 0 would have the sky drawn first instead.
	band.renderOrder = 1;
	meteor.renderOrder = 1.1;
	band.visible = meteor.visible = false;

	let due = Infinity;
	let falling: (ReturnType<typeof meteorPath> & { at: number }) | null = null;
	let forced = false;
	return {
		tick(now: SkyNow) {
			const shown = starlight(now.night, now.overcast, now.under, now.sky);
			bandOwn.uShown.value = shown;
			band.visible = shown > 0.01;
			if (due === Infinity || shown < 0.2) due = now.time + nextMeteor(shown, random);
			if ((now.time >= due && shown >= 0.2) || forced) {
				forced = false;
				falling = { ...meteorPath(random), at: now.time };
				due = now.time + nextMeteor(shown, random);
			}
			const u = falling ? (now.time - falling.at) / falling.seconds : 1;
			if (falling && u >= 1) falling = null;
			meteor.visible = falling !== null && !now.under;
			if (falling) {
				meteorOwn.uFrom.value.copy(falling.from);
				meteorOwn.uTo.value.copy(falling.to);
				meteorOwn.uAlong.value = u;
				meteorOwn.uGlow.value = meteorGlow(u) * falling.bright * Math.max(shown, 0.5);
			}
		},
		/** For tests: a shooting star now, whatever the sky. */
		meteor() {
			forced = true;
		},
		debug: () => ({ band: bandOwn.uShown.value, meteor: meteor.visible }),
		dispose() {
			for (const mesh of [band, meteor]) {
				scene.drop(mesh);
				mesh.geometry.dispose();
				(mesh.material as THREE.Material).dispose();
			}
		},
	};
};
