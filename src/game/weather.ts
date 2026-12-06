/**
 * Weather that can be seen: rain round the eye, spray blown off the crests and off bows, cloud and haze, and lightning.
 * Everything is moved on the GPU: a frame costs a handful of uniforms, and at most three draw calls (rain, spray, and
 * a bolt for the few frames it shows). The sky, the haze, the white horses and the rings on the water are the scene's
 * own shaders, told what the weather is through `scene.weather()`.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";

export type WeatherKind = "Clear" | "Windy" | "Storm";
export interface WeatherNow {
	kind: WeatherKind;
	/** Where the camera is. */
	eye: { x: number; y: number; z: number };
	/** 0 day to 1 night. */
	night: number;
	/** The camera is under the water. */
	under: boolean;
	/** The sea's calm factor, as the scene is given it: 1 an ordinary sea, 2 a storm's. */
	calm: number;
}

/** The way the wind blows, as the sea's white horses already run. */
const WIND = new THREE.Vector2(1, 0.35).normalize();
const STREAKS = 5200;
const FLECKS = 4200;
const BOW_FLECKS = 560;
/** Metres a second, for the thunder; the world's unit is about twelve metres but a strike's distance is kept in metres. */
const SOUND = 343;

const RAIN_VERTEX = `
attribute vec3 aSeed;
attribute vec3 aCorner;
uniform vec3 uRainShift[3];
uniform vec3 uRainDir;
uniform vec3 uRainEye;
uniform vec4 uRainBox;
varying float vShow;
varying float vAlong;
varying vec3 vLit;
varying vec3 vAt;

void main() {
	float half_ = uRainBox.x;
	float box = half_ * 2.;
	int layer = int(aCorner.z * 2.999);
	// Each streak keeps its place in a box that goes with the eye: what falls out of the bottom comes in at the top.
	vec3 p = mod(aSeed * box + uRainShift[layer] - uRainEye, box) - half_ + uRainEye;
	float far = length(p - uRainEye) / half_;
	float len = uRainBox.y * (.55 + .9 * fract(aCorner.z * 7.31));
	vec3 at = p - uRainDir * len * aCorner.y;
	vec3 toEye = cameraPosition - at;
	float dist = length(toEye);
	vec3 side = normalize(cross(uRainDir, toEye));
	// Never thinner than a pixel or so: far streaks dim instead.
	float pixel = dist * uRainBox.w;
	float wide = clamp(uRainBox.z, pixel * .6, pixel * 1.3);
	at += side * aCorner.x * wide;
	// Thinned by how hard it rains; gone at the edge of the box, right against the eye, and under the sea.
	vShow = step(fract(aCorner.z * 3.77), uRain) * (1. - smoothstep(.72, 1., far)) * smoothstep(.1, .34, far) * min(uRainBox.z / wide * 1.6, 1.) * step(0., p.y - len);
	vAlong = aCorner.y;
	vAt = at;
	vLit = uLightCount > 0 ? lamplight(p, normalize(cameraPosition - p)) : vec3(0.);
	gl_Position = vShow > 0. ? projectionMatrix * viewMatrix * vec4(at, 1.) : vec4(2., 2., 2., 1.);
}`;
const RAIN_FRAGMENT = `
varying float vShow;
varying float vAlong;
varying vec3 vLit;
varying vec3 vAt;

void main() {
	// Pale against the weather: the sky's own light, a little more than the cloud behind it; a flame near by warms it.
	vec3 col = uHorizon * .95 + uZenith * .35 + uSunCol * .04 + .02 + vLit * .55;
	float a = vShow * (.2 + .34 * uRain) * smoothstep(0., .25, vAlong) * (1. - .55 * vAlong) + dot(vLit, vec3(.2));
	gl_FragColor = vec4(grade(col), clamp(a, 0., .8) * vShow);
}`;

const SPRAY_VERTEX = `
attribute vec4 aSeed;
attribute vec3 aCorner;
uniform vec4 uWakes[8];
uniform vec3 uSprayEye;
uniform vec4 uSpray;
uniform vec2 uSprayWind;
varying float vShow;
varying vec2 vCorner;
varying vec3 vAt;

void main() {
	float half_ = uSpray.x;
	float box = half_ * 2.;
	// Flecks come in bursts: those of a burst share a place (seed.xy) and a clock (seed.z), and differ by seed.w.
	float clock = uSpray.y * (.6 + .4 * fract(aSeed.z * 5.3)) + aSeed.z * 7. - aSeed.w * .22;
	float age = fract(clock);
	float born = floor(clock);
	vec2 where = vec2(hash21(vec2(born, aSeed.z * 91.)), hash21(vec2(aSeed.z * 53., born))) - .5;
	vec2 jit = vec2(hash21(vec2(aSeed.w * 71., born)), hash21(vec2(born, aSeed.w * 37.))) - .5;
	vec3 p;
	float show;
	float floor_ = 0.;
	float size = half_ * .0024 * (.5 + .9 * fract(aSeed.w * 29.3));
	if (aCorner.z < .5) {
		// Off a crest: thrown up from the top of a wave that is high and leaning downwind, and carried off on the wind.
		vec2 b = mod(aSeed.xy * box + where * box * .3 - uSprayEye.xz, box) - half_ + uSprayEye.xz;
		// Whether the burst goes off at all is the sea's doing where it starts: in the patches where the white horses
		// break (the water's own shader lays them by the same noise), and more of it up on the swell than down in it.
		vec3 w = swell(b, 1.);
		float high = .3 + .7 * smoothstep(-.2, .6, w.x / (.8 * uCalm + .02));
		float lead = smoothstep(.4, .62, vnoise(b * 1.3 + uTime * vec2(.4, .13))) * smoothstep(.25, .5, vnoise(b * .23 + uTime * vec2(.21, .09)) * .6 + vnoise(b * .61 - uTime * vec2(.1, .16)) * .4);
		floor_ = w.x;
		float reach = half_ * .09 * (.5 + aSeed.w);
		p = vec3(b.x, w.x, b.y);
		// Strung out along the crest, across the wind.
		p.xz += vec2(-uSprayWind.y, uSprayWind.x) * jit.x * half_ * .16;
		p.xz += uSprayWind * age * reach * (1.4 + 2. * jit.y + 1.2) + jit * reach * age * .5;
		p.y += reach * (1.7 * age - 1.9 * age * age) * (.35 + 1.3 * fract(aSeed.w * 13.7));
		float far = length(b - uSprayEye.xz) / half_;
		show = min(high * lead * 1.6, 1.) * uSpray.z * (1. - age) * smoothstep(0., .05, age) * (1. - smoothstep(.75, 1., far));
		size *= 1. + 1.2 * age;
	} else {
		// Off a bow: a boat under way in a sea throws it up each side of the stem and the wind takes it aft.
		vec4 k = uWakes[int(aSeed.x * 7.999)];
		vec2 f = vec2(cos(k.z), sin(k.z));
		vec2 across = vec2(-f.y, f.x) * sign(aSeed.y - .5);
		float way = min(k.w / 2.4, 1.);
		vec2 bow = k.xy + f * .4;
		float reach = .34 * (.5 + aSeed.w) * (.6 + .4 * way);
		floor_ = swell(bow, 1.).x;
		p = vec3(bow.x, floor_ + .02, bow.y);
		p.xz += across * (.05 + age * reach * (.5 + jit.x)) - f * age * reach * (.9 + way) + uSprayWind * age * reach * uWind * .8;
		p.y += reach * (2.1 * age - 2.6 * age * age) * (.6 + .8 * abs(jit.y));
		show = step(.25, k.w) * way * uSpray.w * (1. - age) * smoothstep(0., .06, age);
		size = (.005 + .008 * fract(aSeed.w * 29.3)) * (1. + 1.4 * age);
	}
	p.y = max(p.y, floor_);
	vec3 toEye = normalize(cameraPosition - p);
	vec3 side = normalize(cross(vec3(0., 1., 0.), toEye));
	vec3 up = cross(toEye, side);
	p += (side * aCorner.x + up * aCorner.y) * size;
	vShow = clamp(show, 0., 1.);
	vCorner = aCorner.xy;
	vAt = p;
	gl_Position = vShow > .02 ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.);
}`;
const SPRAY_FRAGMENT = `
varying float vShow;
varying vec2 vCorner;
varying vec3 vAt;

void main() {
	float r = dot(vCorner, vCorner);
	if (r > 1.) discard;
	// Foam's own colour, as the sea paints it.
	vec3 col = (uHorizon * .85 + uSunCol * .16) * (.6 + .4 * (1. - uNight)) * (1. + 1.1 * uOvercast) + lamplit(vec3(.8), vAt, vec3(0., 1., 0.));
	gl_FragColor = vec4(grade(haze(col, cameraPosition, vAt)), min(vShow * 1.6, 1.) * (1. - r * r) * .85);
}`;

const BOLT_VERTEX = `
attribute float aGlow;
varying float vGlow;
void main() {
	vGlow = aGlow;
	vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.);
	gl_Position = p.xyww;
}`;
const BOLT_FRAGMENT = `
uniform float uBolt;
varying float vGlow;
void main() {
	gl_FragColor = vec4(vec3(.78, .88, 1.) * vGlow * uBolt, 1.);
}`;

/** Quads that are placed by their shader: `seeds` numbers each, four corners a quad. */
const quads = (count: number, seeds: number, corner: (n: number) => readonly (readonly [number, number])[], third: (n: number) => number, burst = 1) => {
	const seed = new Float32Array(count * 4 * seeds);
	const corners = new Float32Array(count * 4 * 3);
	const index = new Uint32Array(count * 6);
	let shared: number[] = [];
	for (let n = 0; n < count; n++) {
		// Those of a burst share all but the last of their numbers.
		if (n % burst === 0) shared = Array.from({ length: seeds }, () => Math.random());
		const own = [...shared.slice(0, burst > 1 ? seeds - 1 : 0), ...Array.from({ length: burst > 1 ? 1 : seeds }, () => Math.random())];
		const kind = third(n);
		corner(n).forEach(([x, y], k) => {
			seed.set(own, (n * 4 + k) * seeds);
			corners.set([x, y, kind], (n * 4 + k) * 3);
		});
		index.set([n * 4, n * 4 + 1, n * 4 + 2, n * 4 + 2, n * 4 + 1, n * 4 + 3], n * 6);
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, seeds));
	geometry.setAttribute("aCorner", new THREE.BufferAttribute(corners, 3));
	// Never read: three wants a position to count the vertices by.
	geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 12), 3));
	geometry.setIndex(new THREE.BufferAttribute(index, 1));
	return geometry;
};

/** A forked bolt down a plane of the sky, as thin quads: `along` is the way to it, a unit vector in x, z. */
const strikeShape = (geometry: THREE.BufferGeometry, along: THREE.Vector2, near: number) => {
	const at: number[] = [];
	const glow: number[] = [];
	const far = 900;
	const [sx, sz] = [-along.y, along.x];
	const limb = (x: number, y: number, to: number, wide: number, bright: number, forks: number) => {
		while (y > to) {
			const step = 14 + Math.random() * 30;
			const nx = x + (Math.random() - 0.5) * step * 1.5;
			const ny = y - step;
			// A quad from (x, y) to (nx, ny), given its width across the plane.
			const quad = [
				[x - wide, y],
				[x + wide, y],
				[nx - wide, ny],
				[nx - wide, ny],
				[x + wide, y],
				[nx + wide, ny],
			] as const;
			for (const [qx, qy] of quad) {
				at.push(along.x * far + sx * qx, qy, along.y * far + sz * qx);
				glow.push(bright);
			}
			if (forks > 0 && Math.random() < 0.28) limb(nx, ny, ny - 40 - Math.random() * 110, wide * 0.55, bright * 0.55, forks - 1);
			[x, y] = [nx, ny];
		}
	};
	limb((Math.random() - 0.5) * 120, 330 + Math.random() * 60, -30, 1.3 + 1.5 * near, 1, 2);
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	geometry.setAttribute("aGlow", new THREE.Float32BufferAttribute(glow, 1));
};

export function createWeather(scene: TessellateScene) {
	const rainUniforms = {
		uRainShift: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
		uRainDir: { value: new THREE.Vector3(0, -1, 0) },
		uRainEye: { value: new THREE.Vector3() },
		/** Half the box, a streak's length, its width, and the width of a pixel a unit away. */
		uRainBox: { value: new THREE.Vector4(1.6, 0.06, 0.002, 0.0011) },
	};
	const sprayUniforms = {
		uSprayEye: { value: new THREE.Vector3() },
		/** Half the field, its clock, how much comes off the crests, how much off bows. */
		uSpray: { value: new THREE.Vector4(8, 0, 0, 0) },
		uSprayWind: { value: WIND.clone() },
	};
	const boltUniforms = { uBolt: { value: 0 } };
	const see = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
	/** A material on the scene's uniforms with a few of its own beside them. */
	const made = (vertex: string, fragment: string, own: Record<string, THREE.IUniform>, extra: THREE.ShaderMaterialParameters) => {
		const material = scene.plain(vertex, fragment, extra);
		material.uniforms = { ...material.uniforms, ...own };
		return material;
	};
	const ends = [
		[-1, 0],
		[1, 0],
		[-1, 1],
		[1, 1],
	] as const;
	const square = [
		[-1, -1],
		[1, -1],
		[-1, 1],
		[1, 1],
	] as const;
	const rain = scene.adopt(new THREE.Mesh(quads(STREAKS, 3, () => [...ends], () => Math.random()), made(RAIN_VERTEX, RAIN_FRAGMENT, rainUniforms, see)));
	// The last of the flecks are the bows'.
	const spray = scene.adopt(new THREE.Mesh(quads(FLECKS, 4, () => [...square], (n) => (n >= FLECKS - BOW_FLECKS ? 1 : 0), 14), made(SPRAY_VERTEX, SPRAY_FRAGMENT, sprayUniforms, see)));
	const bolt = scene.adopt(
		new THREE.Mesh(
			new THREE.BufferGeometry(),
			new THREE.ShaderMaterial({ uniforms: boltUniforms, vertexShader: BOLT_VERTEX, fragmentShader: BOLT_FRAGMENT, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide }),
		),
	);
	// After the sky and before everything else, so the sea and the land stand in front of it.
	bolt.renderOrder = -0.4;
	rain.renderOrder = 8;
	spray.renderOrder = 7;
	rain.visible = spray.visible = bolt.visible = false;

	/** What eases: cloud, wind, rain. */
	let [overcast, wind, wet] = [0, 0, 0];
	const drift = new THREE.Vector2(Math.random() * 40, Math.random() * 40);
	const fallen = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
	const fall = new THREE.Vector3();
	let sprayClock = Math.random() * 10;
	let last: number | null = null;
	/** Seconds the storm has been on, and when the next strike is due. */
	let stormFor = 0;
	let due = Infinity;
	/** A strike: when, its pulses as [seconds after, strength], and when its thunder arrives. */
	let strike: { at: number; pulses: [number, number][]; thunder: number; heard: boolean; power: number } | null = null;
	const towards = new THREE.Vector2(1, 0);
	let forced = false;
	let aimed: number | null = null;
	const softened = () => typeof document !== "undefined" && document.body.dataset.calm !== undefined;
	const ease = (from: number, to: number, up: number, down: number, dt: number) => (to > from ? Math.min(to, from + up * dt) : Math.max(to, from - down * dt));

	return {
		update(time: number, dt: number, state: WeatherNow) {
			// A clock that is put back, or jumps (a night slept through), is not a long frame.
			const step = last === null || time < last ? 0 : Math.min(Math.max(dt, 0), 0.25);
			last = time;
			const storm = state.kind === "Storm";
			overcast = ease(overcast, storm ? 1 : state.kind === "Windy" ? 0.4 : 0, 0.2, 0.11, step);
			wind = ease(wind, storm ? 1 : state.kind === "Windy" ? 0.6 : 0, 0.25, 0.14, step);
			// A storm's rain comes on as the cloud closes over; a windy day has a shower go through now and then.
			const shower = Math.max(0, Math.sin(time * 0.13) + Math.sin(time * 0.31 + 1.7) - 1.25) * 0.5;
			wet = ease(wet, storm ? Math.min(1, Math.max(0, (overcast - 0.5) * 2.4)) : state.kind === "Windy" ? Math.min(0.3, shower) : 0, 0.5, 0.3, step);
			drift.addScaledVector(WIND, step * (0.006 + 0.075 * wind));

			// Lightning: irregular, more of it at the storm's height.
			stormFor = storm ? stormFor + step : 0;
			if (!storm) due = Infinity;
			else if (due === Infinity) due = time + 2.5 + Math.random() * 4;
			let thunder = false;
			if ((storm && time >= due) || forced) {
				forced = false;
				const height = Math.min(1, Math.max(0, (stormFor - 4) / 18));
				if (storm) due = time + (10 - 6 * height) * (0.35 + 1.3 * Math.random());
				const metres = 350 + Math.random() ** 1.6 * 3200;
				const power = 1 - 0.5 * Math.min(1, metres / 3500);
				const pulses: [number, number][] = [[0, power]];
				for (let at = 0.05 + Math.random() * 0.07; Math.random() < 0.62 && pulses.length < 4; at += 0.06 + Math.random() * 0.16) pulses.push([at, power * (0.45 + 0.5 * Math.random())]);
				strike = { at: time, pulses, thunder: time + metres / SOUND, heard: false, power };
				const a = aimed ?? Math.random() * Math.PI * 2;
				aimed = null;
				towards.set(Math.cos(a), Math.sin(a));
				if (!softened()) strikeShape(bolt.geometry, towards, power);
			}
			let flash = 0;
			let fork = 0;
			if (strike) {
				const since = time - strike.at;
				if (softened()) {
					// Reduced motion: no strobe, a slow brightening and a slow going.
					const t = since / 1.8;
					flash = t < 1 ? 0.3 * strike.power * Math.sin(Math.PI * t) ** 2 : 0;
				} else {
					for (const [after, strength] of strike.pulses) if (since >= after) flash += strength * Math.exp(-(since - after) / 0.075);
					fork = (strike.pulses[0]?.[1] ?? 0) * Math.exp(-since / 0.11) + 0.5 * Math.max(0, flash - 0.2);
				}
				if (!strike.heard && time >= strike.thunder) {
					strike.heard = true;
					thunder = true;
				}
				if (strike.heard && since > 2.5) strike = null;
			}
			// By day a flash is a smaller thing than by night.
			flash = Math.min(1, flash) * (0.6 + 0.4 * state.night);

			scene.weather({ overcast, wind, rain: state.under ? wet * 0.6 : wet, drift: [drift.x, drift.y], flash, flashFrom: [towards.x, towards.y] });

			// Rain: a box of it that goes with the eye, bigger the higher the eye is, so it reads the same from a deck and from over the town.
			const above = !state.under;
			rain.visible = above && wet > 0.01;
			if (rain.visible) {
				const half = Math.min(16, Math.max(1.6, state.eye.y * 0.55));
				const slant = 0.2 + 0.42 * wind;
				fall.set(WIND.x * slant, -1, WIND.y * slant).normalize();
				const speed = half * 1.25;
				fallen.forEach((shift, n) => {
					shift.addScaledVector(fall, step * speed * (0.8 + 0.2 * n));
					// Kept small, so the shader's arithmetic stays exact however long the game runs.
					shift.set(shift.x % (half * 2), shift.y % (half * 2), shift.z % (half * 2));
					rainUniforms.uRainShift.value[n]?.copy(shift);
				});
				rainUniforms.uRainDir.value.copy(fall);
				rainUniforms.uRainEye.value.set(state.eye.x, state.eye.y, state.eye.z);
				rainUniforms.uRainBox.value.set(half, half * 0.045, half * 0.0011, (2 * Math.tan((scene.camera.fov * Math.PI) / 360)) / Math.max(320, typeof innerHeight === "number" ? innerHeight : 800));
			}

			// Spray: off the crests when it blows over a sea that is up, and off any bow that is driving into it.
			const heavy = Math.min(1, Math.max(0, (state.calm - 0.85) / 1.1));
			const crests = wind * (0.25 + 0.75 * heavy);
			const bows = Math.min(1, 0.15 + 0.5 * wind + 0.6 * heavy);
			spray.visible = above && (crests > 0.03 || wind > 0.03 || heavy > 0.2);
			if (spray.visible) {
				sprayClock = (sprayClock + step * 1.1) % 4096;
				sprayUniforms.uSprayEye.value.set(state.eye.x, state.eye.y, state.eye.z);
				sprayUniforms.uSpray.value.set(Math.min(46, Math.max(5, state.eye.y * 1.3)), sprayClock, crests, bows);
			}

			bolt.visible = above && fork > 0.02;
			boltUniforms.uBolt.value = Math.min(1.6, fork * 1.8);
			// Where the strike was, for whoever is told of the thunder in words: radians, as atan2(z, x).
			return { flash, thunder, from: Math.atan2(towards.y, towards.x) };
		},
		/** Lightning now, whatever the weather: for looking at it. `bearing` (radians, as atan2(z, x)) says where. */
		strike(bearing?: number) {
			forced = true;
			aimed = bearing ?? null;
		},
		dispose() {
			scene.weather({ overcast: 0, wind: 0, rain: 0, flash: 0 });
			for (const mesh of [rain, spray, bolt]) {
				scene.drop(mesh);
				mesh.geometry.dispose();
				(mesh.material as THREE.Material).dispose();
			}
		},
	};
}

export type Weather = ReturnType<typeof createWeather>;
