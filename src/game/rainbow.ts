/**
 * A rainbow, opposite a low sun while it rains or just after: the bright bow at forty-two degrees from the point
 * straight away from the sun, red outside, the sky a little lighter within it, and the faint second bow outside with
 * its colours the other way round. It comes on a windy day's shower with the sun out, and as a storm draws off. One
 * ribbon of triangles on the sky, turned each frame to face away from the sun, and hidden when there is no bow.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";

const smooth = (lo: number, hi: number, v: number) => {
	const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
	return t * t * (3 - 2 * t);
};

export interface BowNow {
	/** The sun's height, degrees. */
	elevation: number;
	night: number;
	overcast: number;
	/** How hard it rains just now, 0 to 1. */
	rain: number;
	under: boolean;
}

/** How long the drops hang in the air after rain has passed, seconds (a falling-off by e this long). */
export const LINGER = 70;

/** What is left of the rain in the air: as hard as it rains now, or what has lingered of what fell before. */
export const drops = (was: number, rain: number, dt: number) => Math.max(Math.min(1, Math.max(0, rain)), was * Math.exp(-Math.max(0, dt) / LINGER));

/**
 * How strong a bow would be, 0 to 1. The sun must be up and low (the bow's top is 42° less its height, so above about
 * 40° there is none), it must shine (not under a storm's lid), and there must be drops in the air opposite it.
 */
export const bowStrength = (now: BowNow, inAir: number) => {
	if (now.under) return 0;
	const sun = smooth(1, 6, now.elevation) * (1 - smooth(26, 40, now.elevation));
	const shining = 1 - smooth(0.4, 0.75, now.overcast);
	const day = 1 - smooth(0.15, 0.45, now.night);
	return sun * shining * day * smooth(0.03, 0.18, inAir);
};

const VERTEX = `
varying vec3 vDir;
void main() {
	vDir = mat3(modelMatrix) * position;
	vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * vDir, 1.);
	gl_Position = p.xyww;
}`;

const FRAGMENT = `
uniform float uBow;
varying vec3 vDir;
float bump(float t, float c, float w) { float x = (t - c) / w; return max(0., 1. - x * x); }
/* Red at 0 to violet at 1. */
vec3 spectrum(float t) {
	return vec3(bump(t, .08, .34) + .25 * bump(t, 1., .18), bump(t, .45, .3), bump(t, .82, .3));
}
void main() {
	vec3 d = normalize(vDir);
	if (d.y < 0.) discard;
	vec3 away = -normalize(uSunDir);
	float theta = degrees(acos(clamp(dot(d, away), -1., 1.)));
	// The first bow from 40.4° (violet) to 42.4° (red); the second, fainter and the other way round, from 50.4° to 53.6°.
	float t1 = (42.4 - theta) / 2.;
	float t2 = (theta - 50.4) / 3.2;
	vec3 bow = spectrum(t1) * step(-.1, t1) * step(t1, 1.1) + spectrum(t2) * step(-.1, t2) * step(t2, 1.1) * .32;
	// Brighter within it, and in patches along it where the rain is thicker; strongest low down.
	bow += vec3(.16) * smoothstep(28., 40.6, theta) * step(theta, 40.6);
	vec3 side = normalize(cross(away, vec3(0., 1., 0.)) + 1e-4);
	float round_ = atan(dot(d, side), d.y);
	bow *= (.5 + .5 * vnoise(vec2(round_ * 4., uTime * .01))) * (1. - .45 * smoothstep(.1, .7, d.y)) * smoothstep(0., .04, d.y);
	vec3 base = sky(d);
	gl_FragColor = vec4(grade(base + bow * uBow * (.08 + .1 * dot(uSunCol, vec3(.3)))) - grade(base), 1.);
}`;

/** A cone of directions round +z, from `inner` to `outer` radians off it. */
const cone = (inner: number, outer: number, segments: number) => {
	const at: number[] = [];
	const index: number[] = [];
	const rows = 4;
	for (let s = 0; s <= segments; s++) {
		const a = (s / segments) * Math.PI * 2;
		for (let r = 0; r < rows; r++) {
			const off = inner + ((outer - inner) * r) / (rows - 1);
			at.push(Math.sin(off) * Math.cos(a), Math.sin(off) * Math.sin(a), Math.cos(off));
		}
	}
	for (let s = 0; s < segments; s++)
		for (let r = 0; r < rows - 1; r++) {
			const a = s * rows + r;
			index.push(a, a + rows, a + 1, a + 1, a + rows, a + rows + 1);
		}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	geometry.setIndex(index);
	return geometry;
};

const FORWARD = new THREE.Vector3(0, 0, 1);

export const createRainbow = (scene: TessellateScene) => {
	const own = { uBow: { value: 0 } };
	const material = scene.plain(VERTEX, FRAGMENT, { transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
	material.uniforms = { ...material.uniforms, ...own };
	const mesh = scene.adopt(new THREE.Mesh(cone((26 * Math.PI) / 180, (56 * Math.PI) / 180, 96), material));
	mesh.name = "rainbow";
	// After the sky, among what is seen through (see nightsky.ts).
	mesh.renderOrder = 1.2;
	mesh.visible = false;
	const away = new THREE.Vector3();
	let inAir = 0;
	let shown = 0;
	let forcedUntil = -Infinity;
	return {
		tick(now: BowNow & { time: number; dt: number; sun: THREE.Vector3 }) {
			inAir = drops(inAir, now.rain, now.dt);
			const want = now.time < forcedUntil && !now.under ? 1 : bowStrength(now, inAir);
			// It comes and goes over some seconds, as the sun finds the rain.
			shown += (want - shown) * Math.min(1, now.dt / 4);
			mesh.visible = shown > 0.01;
			own.uBow.value = shown;
			if (mesh.visible) {
				mesh.quaternion.setFromUnitVectors(FORWARD, away.copy(now.sun).normalize().negate());
				mesh.updateMatrixWorld();
			}
		},
		/** For tests: a bow, at full strength, for `seconds` whatever the weather (the sun must still be up for it to be seen). */
		force(time: number, seconds = 30) {
			forcedUntil = time + seconds;
		},
		debug: () => ({ bow: shown, inAir }),
		dispose() {
			scene.drop(mesh);
			mesh.geometry.dispose();
			material.dispose();
		},
	};
};
