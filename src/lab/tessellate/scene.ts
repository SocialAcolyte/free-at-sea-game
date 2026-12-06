import * as THREE from "three";
import { clamp, lerp, smoothstep } from "@/lab/lib/motion";
import { buildPlan, joined } from "./layout";
import { LAMPLIGHT, lightUniforms, MAX_LIGHTS, type PointLight } from "./lights";
import commonRaw from "./shaders/common.glsl?raw";
import hexFrag from "./shaders/hex.frag?raw";
import hexVert from "./shaders/hex.vert?raw";
import shadow from "./shaders/shadow.glsl?raw";
import skyFrag from "./shaders/sky.frag?raw";
import skyVert from "./shaders/sky.vert?raw";
import waterFrag from "./shaders/water.frag?raw";
import waterVert from "./shaders/water.vert?raw";

type Rgb = readonly [number, number, number];

interface Light {
	at: number;
	zenith: Rgb;
	horizon: Rgb;
	sun: Rgb;
	deep: Rgb;
	/** Sun elevation, degrees. */
	elevation: number;
	night: number;
}

/** The day across the scroll: cool morning, high noon, dusk, then lamplight. */
const DAY: readonly Light[] = [
	{
		at: 0,
		zenith: [0.03, 0.11, 0.36],
		horizon: [0.36, 0.54, 0.8],
		sun: [2.9, 2.3, 1.6],
		deep: [0.01, 0.045, 0.09],
		elevation: 15,
		night: 0,
	},
	{
		at: 0.45,
		zenith: [0.07, 0.22, 0.52],
		horizon: [0.56, 0.72, 0.88],
		sun: [2.5, 2.4, 2.2],
		deep: [0.012, 0.062, 0.12],
		elevation: 44,
		night: 0,
	},
	{
		at: 0.72,
		zenith: [0.07, 0.2, 0.48],
		horizon: [0.6, 0.7, 0.82],
		sun: [2.6, 2.35, 2],
		deep: [0.012, 0.058, 0.11],
		elevation: 34,
		night: 0,
	},
	{
		at: 0.84,
		zenith: [0.08, 0.17, 0.4],
		horizon: [0.78, 0.6, 0.46],
		sun: [2.7, 2.05, 1.4],
		deep: [0.011, 0.046, 0.09],
		elevation: 20,
		night: 0.04,
	},
	// Game: the sun sets. Low and deep orange on the horizon, then under it and out, before the same light comes
	// back up as the moon: the disc used to stop nine degrees up, dim, and climb again.
	{
		at: 0.9,
		zenith: [0.065, 0.12, 0.3],
		horizon: [0.74, 0.45, 0.31],
		sun: [2.3, 1.05, 0.4],
		deep: [0.009, 0.034, 0.072],
		elevation: 3,
		night: 0.3,
	},
	{
		at: 0.93,
		zenith: [0.035, 0.06, 0.16],
		horizon: [0.42, 0.24, 0.2],
		sun: [0, 0, 0],
		deep: [0.005, 0.02, 0.05],
		elevation: -4,
		night: 0.8,
	},
	{
		at: 1,
		zenith: [0.03, 0.05, 0.12],
		horizon: [0.08, 0.11, 0.2],
		sun: [0.3, 0.37, 0.55],
		deep: [0.004, 0.013, 0.034],
		elevation: 38,
		night: 1,
	},
];

const SUN_AZIMUTH = 3.55;
const SPREAD = 1.9;
const SUN_DISTANCE = 500;
const FOV = 40;
/** Game: spare prism instances, enough to build on every pontoon the lab makes. */
const SPARE = 9000;
const TIERS = { top: 0, bevel: 1, base: 2 } as const;
const PARTS = { deck: 0, chamfer: 1, wall: 2 } as const;
/** Deck inset: the chamfer runs from here out to the full radius. */
const DECK = 0.93;

/** Game: flames and lamps, and lightning, are read by every shader: their uniforms and the light itself go in front. */
const common = `${LAMPLIGHT}\n${commonRaw}`;

/** Game: what the weather does to the picture; anything left out stays as it was. */
export interface Weathered {
	/** Cloud: 0 clear, about 0.35 broken cloud, 1 a storm's lid. */
	overcast?: number;
	/** How hard it blows, 0 to 1: white horses on the sea. */
	wind?: number;
	/** How hard it rains, 0 to 1: rings on the water, and a veil over the distance. */
	rain?: number;
	/** How wet the decks are, 0 to 1. The scene works it out from the rain as time passes: give it only to set it outright (rain that has been on a while). */
	wet?: number;
	/** How far the cloud has been carried, in its own units: add to it faster when it blows. */
	drift?: readonly [number, number];
	/** Lightning this frame, 0 to 1, and the way it lies from the eye (x, z). */
	flash?: number;
	flashFrom?: readonly [number, number];
	/** A sea's standing mist, 0 to 1, and how far a diver sees in its water against ordinary water (under 1 is clearer). */
	mist?: number;
	murk?: number;
}

const mix3 = (a: Rgb, b: Rgb, t: number): Rgb => [
	lerp(a[0], b[0], t),
	lerp(a[1], b[1], t),
	lerp(a[2], b[2], t),
];

/** Game: one moment's light, and the look a frame can be given in place of the scroll's. */
export type Sky = Omit<Light, "at">;
export interface Look {
	light: Sky;
	calm: number;
}

export const lightAt = (p: number): Sky => {
	const next = DAY.findIndex((k) => k.at >= p);
	const b = DAY[Math.max(next, 0)] ?? DAY[0];
	const a = DAY[Math.max(next - 1, 0)] ?? b;
	if (!a || !b) throw new Error("No light keyframes");
	const t = a === b ? 0 : smoothstep(a.at, b.at, p);
	return {
		zenith: mix3(a.zenith, b.zenith, t),
		horizon: mix3(a.horizon, b.horizon, t),
		sun: mix3(a.sun, b.sun, t),
		deep: mix3(a.deep, b.deep, t),
		elevation: lerp(a.elevation, b.elevation, t),
		night: lerp(a.night, b.night, t),
	};
};

/** Game: the height of the sea at a point, as `swell()` in the shaders has it (all three trains). */
/** Game: where the sea's disc is centred now: under the eye, so the sea goes on wherever it goes. */
const seaCentre = { x: 0, z: 0 };
const seaAt = (x: number, z: number, time: number, calm: number) => {
	const train = (dx: number, dz: number, length: number, amp: number, speed: number) => {
		const k = (Math.PI * 2) / length;
		const n = Math.hypot(dx, dz);
		return amp * calm * Math.sin((k * (dx * x + dz * z)) / n - speed * time);
	};
	return (train(1, 0.35, 46, 0.5, 0.52) + train(0.8, -0.6, 24, 0.22, 0.78) + train(-0.2, 1, 13, 0.085, 1.1)) * smoothstep(900, 250, Math.hypot(x - seaCentre.x, z - seaCentre.z));
};

/** A chamfered hexagonal prism of circumradius 1, heights resolved per instance from `aTier`. */
const hexPrism = () => {
	const position: number[] = [];
	const normal: number[] = [];
	const uv: number[] = [];
	const tier: number[] = [];
	const part: number[] = [];
	const corner = (i: number, r: number) => {
		const a = (Math.PI / 3) * i + Math.PI / 6;
		return [Math.cos(a) * r, Math.sin(a) * r] as const;
	};
	const push = (x: number, z: number, n: Rgb, u: number, v: number, t: number, p: number) => {
		position.push(x, 0, z);
		normal.push(...n);
		uv.push(u, v);
		tier.push(t);
		part.push(p);
	};

	for (let i = 0; i < 6; i++) {
		const [ax, az] = corner(i, DECK);
		const [bx, bz] = corner(i + 1, DECK);
		const [cx, cz] = corner(i, 1);
		const [dx, dz] = corner(i + 1, 1);
		const mid = (Math.PI / 3) * i + Math.PI / 3;
		const out: Rgb = [Math.cos(mid), 0, Math.sin(mid)];
		const slant: Rgb = [out[0] * 0.6, 0.8, out[2] * 0.6];
		const up: Rgb = [0, 1, 0];

		push(0, 0, up, 0, 0, TIERS.top, PARTS.deck);
		push(bx, bz, up, bx, bz, TIERS.top, PARTS.deck);
		push(ax, az, up, ax, az, TIERS.top, PARTS.deck);

		const quad = (
			top: readonly [number, number, number, number],
			bottom: readonly [number, number, number, number],
			n: Rgb,
			tiers: readonly [number, number],
			p: number,
		) => {
			const [tax, taz, tbx, tbz] = top;
			const [bax, baz, bbx, bbz] = bottom;
			push(tax, taz, n, i, 1, tiers[0], p);
			push(tbx, tbz, n, i + 1, 1, tiers[0], p);
			push(bax, baz, n, i, 0, tiers[1], p);
			push(tbx, tbz, n, i + 1, 1, tiers[0], p);
			push(bbx, bbz, n, i + 1, 0, tiers[1], p);
			push(bax, baz, n, i, 0, tiers[1], p);
		};
		quad([ax, az, bx, bz], [cx, cz, dx, dz], slant, [TIERS.top, TIERS.bevel], PARTS.chamfer);
		quad([cx, cz, dx, dz], [cx, cz, dx, dz], out, [TIERS.bevel, TIERS.base], PARTS.wall);
		// Game: a bottom to the hull, for the view from under the water.
		const down: Rgb = [0, -1, 0];
		push(0, 0, down, i + 0.5, 0, TIERS.base, PARTS.wall);
		push(cx, cz, down, i, 0, TIERS.base, PARTS.wall);
		push(dx, dz, down, i + 1, 0, TIERS.base, PARTS.wall);
	}

	const geometry = new THREE.InstancedBufferGeometry();
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
	geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
	geometry.setAttribute("aTier", new THREE.Float32BufferAttribute(tier, 1));
	geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
	return geometry;
};

/** Rings spaced geometrically: fine under the settlement, coarse out to the horizon. */
const seaDisc = (rings: number, spokes: number) => {
	const position: number[] = [0, 0, 0];
	const index: number[] = [];
	for (let r = 1; r <= rings; r++) {
		const radius = 4 * (1.031 ** r - 1);
		for (let s = 0; s < spokes; s++) {
			const a = (s / spokes) * Math.PI * 2;
			position.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
		}
	}
	const at = (r: number, s: number) => 1 + (r - 1) * spokes + (s % spokes);
	for (let s = 0; s < spokes; s++) index.push(0, at(1, s + 1), at(1, s));
	for (let r = 1; r < rings; r++) {
		for (let s = 0; s < spokes; s++) {
			index.push(
				at(r, s),
				at(r, s + 1),
				at(r + 1, s),
				at(r, s + 1),
				at(r + 1, s + 1),
				at(r + 1, s),
			);
		}
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	geometry.setIndex(index);
	return geometry;
};

export interface SceneOptions {
	/** Phones: fewer cells, coarser sea, lower pixel ratio. */
	compact: boolean;
	/** Game: a phone, whichever way it is held: the lightest drawing (no antialiasing, one pixel to a CSS pixel, a small shadow map). */
	lite?: boolean;
}

/** Game: a second look at the scene, drawn into `target` before the frame's own. */
export interface SecondLook {
	target: THREE.WebGLRenderTarget;
	hide: readonly THREE.Object3D[];
	aim(camera: THREE.PerspectiveCamera, look: THREE.PerspectiveCamera): boolean;
}

export const createScene = (canvas: HTMLCanvasElement, { compact, lite = false }: SceneOptions) => {
	const renderer = new THREE.WebGLRenderer({
		canvas,
		antialias: !lite,
		powerPreference: "high-performance",
	});
	const maxRatio = lite ? 1 : compact ? 1.5 : 1.75;
	let ratio = Math.min(devicePixelRatio, maxRatio);
	renderer.setPixelRatio(ratio);

	const spare = compact ? SPARE / 2 : SPARE;
	// Game: the same pontoons at every window size, so a town saved on one screen opens on another.
	const lab = buildPlan(37);
	// Game: hidden spare prisms after the lab's cells, for whatever the player builds on a deck.
	const grown = (data: Float32Array, size: number) => {
		const out = new Float32Array(data.length + spare * size);
		out.set(data);
		return out;
	};
	const plan = {
		...lab,
		home: grown(lab.home, 2),
		seed: grown(lab.seed, 2),
		timing: grown(lab.timing, 2).fill(2, lab.count * 2),
		shape: grown(lab.shape, 3),
		kind: grown(lab.kind, 1).fill(4, lab.count),
		rand: grown(lab.rand, 4),
	};
	for (let i = lab.count * 4; i < plan.rand.length; i++) plan.rand[i] = Math.random();
	const shadowSize = lite ? 512 : compact ? 1024 : 2048;
	let shadowTick = 0;
	const shadowTarget = new THREE.WebGLRenderTarget(shadowSize, shadowSize, {
		depthTexture: new THREE.DepthTexture(shadowSize, shadowSize),
	});
	const sunCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2);
	const uniforms = {
		uTime: { value: 0 },
		uSeaCentre: { value: new THREE.Vector2(0, 0) },
		uProgress: { value: 0 },
		uSpread: { value: SPREAD },
		uCalm: { value: 1 },
		uSeaAlpha: { value: 1 },
		// Game: 1 while the camera is under the sea's surface.
		uUnder: { value: 0 },
		uRipples: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 0, 0)) },
		uWakes: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) },
		// Game: how far each wake reaches astern (see `wake`).
		uWakeTrail: { value: Array.from({ length: 8 }, () => 0) },
		uNight: { value: 0 },
		// Game: flames, lamps and lightning (shared with the few materials that keep uniforms of their own), and the weather.
		...lightUniforms,
		uOvercast: { value: 0 },
		// Game: a sea's standing mist, and how far a diver sees in its water against ordinary water (under 1 is clearer).
		uMist: { value: 0 },
		uMurk: { value: 1 },
		uWind: { value: 0 },
		uRain: { value: 0 },
		// Game: how wet the rain has left what faces the sky, 0 to 1: it comes on over some twenty seconds of hard rain and dries in a minute or two.
		uWet: { value: 0 },
		uCloud: { value: new THREE.Vector2() },
		uSunDir: { value: new THREE.Vector3() },
		uSunCol: { value: new THREE.Vector3() },
		uZenith: { value: new THREE.Vector3() },
		uHorizon: { value: new THREE.Vector3() },
		uDeep: { value: new THREE.Vector3() },
		uShadowMap: { value: shadowTarget.depthTexture },
		uShadowMatrix: { value: new THREE.Matrix4() },
		uShadowTexel: { value: 1 / shadowSize },
		uShadowBias: { value: 0 },
		// Game: how much of the world one texel of the map covers.
		uShadowWorld: { value: 0.11 },
	};
	// Game: seen from under the surface, distance is not haze toward the horizon but water: everything fades to the
	// sea's own blue, red first. The lab's `haze` is kept under another name and chosen between by `uUnder`.
	// The tone curve is the lab's, kept under another name too: a fragment's colour is then nudged by half a step of
	// the screen's 256, by where it is on the screen, so a sky or a fog that changes slowly does not show in bands.
	// It is the same nudge every frame, far too small to see, and only here: a vertex shader has no place on the screen.
	const submerged = `${common.replace("vec3 haze(", "vec3 hazeAir(").replace("vec3 grade(vec3 c)", "vec3 gradeBare(vec3 c)")}
vec3 grade(vec3 c) { return gradeBare(c) + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; }
uniform float uUnder;
uniform float uMurk;
vec3 murk() { return (uDeep * 4.2 + uHorizon * .06) * (1. - .5 * uOvercast); }
vec3 haze(vec3 col, vec3 eye, vec3 world) {
	if (uUnder < .5) return hazeAir(col, eye, world);
	float d = length(world - eye);
	vec3 seen = col * vec3(exp(-d * .05 * uMurk), exp(-d * .018 * uMurk), exp(-d * .01 * uMurk));
	return mix(murk(), seen, exp(-d * .03 * uMurk));
}`;
	const material = (vertex: string, fragment: string, extra: THREE.ShaderMaterialParameters = {}) =>
		new THREE.ShaderMaterial({
			uniforms,
			vertexShader: `${common}\n${vertex}`,
			fragmentShader: `${submerged}\n${shadow}\n${fragment}`,
			...extra,
		});

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 4000);

	const sky = new THREE.Mesh(
		new THREE.SphereGeometry(1, 24, 12),
		material(skyVert, skyFrag, { side: THREE.BackSide, depthWrite: false, depthTest: false }),
	);
	sky.renderOrder = -1;
	// Game: under the surface there is no sky, only water as far as can be seen.
	const deep = new THREE.Mesh(
		new THREE.SphereGeometry(1, 12, 6),
		material(skyVert, "void main(){gl_FragColor=vec4(grade(murk()),1.);}", { side: THREE.BackSide, depthWrite: false, depthTest: false }),
	);
	deep.renderOrder = -0.5;
	deep.visible = false;

	const sea = new THREE.Mesh(
		lite ? seaDisc(150, 128) : compact ? seaDisc(170, 160) : seaDisc(195, 256),
		// Game: both faces, so the surface is there from underneath too.
		material(waterVert, waterFrag, { side: THREE.DoubleSide }),
	);
	// Game: it is drawn wherever the eye is, so it is never out of view.
	sea.frustumCulled = false;

	const hexes = hexPrism();
	hexes.instanceCount = plan.count + spare;
	const instanced = (name: string, data: Float32Array, size: number) =>
		hexes.setAttribute(name, new THREE.InstancedBufferAttribute(data, size));
	instanced("aHome", plan.home, 2);
	instanced("aSeed", plan.seed, 2);
	instanced("aTiming", plan.timing, 2);
	instanced("aShape", plan.shape, 3);
	instanced("aKind", plan.kind, 1);
	instanced("aRand", plan.rand, 4);
	// Game: crop growth per deck; below zero is the lab's plain garden bed.
	instanced("aGrow", new Float32Array(plan.count + spare).fill(-1), 1);
	// Game: which of the game's own deck patterns or prism finishes a cell wears; 0 is the lab's.
	instanced("aStyle", new Float32Array(plan.count + spare), 1);
	const city = new THREE.Mesh(hexes, material(hexVert, hexFrag, { side: THREE.DoubleSide }));
	// Game: a town in play uses a few hundred of these twelve thousand cells; the rest are shrunk to nothing but were
	// still put through the vertex shader twice a frame (once for the sun's view). So the cells in use are copied, when
	// any of them changes, into a geometry of their own, and that is what is drawn.
	const PER_CELL = ["aHome", "aSeed", "aTiming", "aShape", "aKind", "aRand", "aGrow", "aStyle"] as const;
	const live = new THREE.InstancedBufferGeometry();
	live.index = hexes.index;
	for (const [name, attribute] of Object.entries(hexes.attributes)) if (!(attribute as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) live.setAttribute(name, attribute);
	for (const name of PER_CELL) {
		const from = hexes.getAttribute(name) as THREE.InstancedBufferAttribute;
		const to = new THREE.InstancedBufferAttribute(new Float32Array(from.array.length), from.itemSize);
		to.setUsage(THREE.DynamicDrawUsage);
		live.setAttribute(name, to);
	}
	live.instanceCount = 0;
	let liveStamp = -1;
	const gatherLive = () => {
		const stamp = PER_CELL.reduce((sum, name) => sum + (hexes.getAttribute(name) as THREE.InstancedBufferAttribute).version, 0);
		if (stamp === liveStamp) return;
		liveStamp = stamp;
		const total = plan.count + spare;
		const shape = hexes.getAttribute("aShape").array;
		let n = 0;
		const kept: number[] = [];
		for (let i = 0; i < total; i++) if (shape[i * 3] !== 0) kept.push(i);
		// Most of them in use (the start screen, a great city): the whole set as it is.
		if (kept.length > total * 0.6) return void (city.geometry = hexes);
		for (const name of PER_CELL) {
			const from = hexes.getAttribute(name) as THREE.InstancedBufferAttribute;
			const to = live.getAttribute(name) as THREE.InstancedBufferAttribute;
			const size = from.itemSize;
			n = 0;
			for (const i of kept) {
				for (let k = 0; k < size; k++) (to.array as Float32Array)[n * size + k] = from.array[i * size + k] as number;
				n++;
			}
			to.needsUpdate = true;
		}
		live.instanceCount = kept.length;
		city.geometry = live;
	};
	city.frustumCulled = false;
	const depth = new THREE.ShaderMaterial({
		uniforms,
		vertexShader: `${common}\n${hexVert}`,
		fragmentShader: "void main(){gl_FragColor=vec4(1.);}",
		side: THREE.DoubleSide,
	});

	for (const mesh of [sky, deep, sea, city]) {
		mesh.frustumCulled = false;
		scene.add(mesh);
	}

	let splashes = 0;
	/** Game: meshes of its own, drawn with the lab's light but kept out of the hexes' shadow pass. */
	const extras: THREE.Object3D[] = [];
	/** Game: the meshes of what casts as a group (`userData.casts`), as they were before the sun's view was drawn: mesh, material, shown. */
	const parts: (THREE.Mesh | THREE.Material | boolean)[] = [];

	/**
	 * Game: a second look, taken before the frame's own from the same eye into a target of the game's: what a glass
	 * held to the eye shows. `aim` points the look's camera each frame, and says no when there is nothing to take;
	 * `hide` is left out of it (the hand that holds the glass).
	 */
	let second: SecondLook | null = null;
	const secondCamera = new THREE.PerspectiveCamera(10, 1, 0.5, 4000);
	const secondShown: boolean[] = [];

	const target = new THREE.Vector3();
	const up = new THREE.Vector3();
	const [gaze, focus, across, upward] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

	/** `view`, from the game, may move the camera after the lab places it. */
	const frame = (
		time: number,
		progress: number,
		view?: (camera: THREE.PerspectiveCamera) => void,
		look?: Look,
	) => {
		const p = clamp(progress);
		// Game: rain wets the decks, and they dry after it.
		const passed = clamp(time - uniforms.uTime.value, 0, 0.25);
		const raining = uniforms.uRain.value;
		uniforms.uWet.value = clamp(uniforms.uWet.value + (raining > 0.02 ? (passed * (0.3 + 0.7 * raining)) / 20 : -passed / 90));
		uniforms.uTime.value = time;
		uniforms.uProgress.value = p;
		uniforms.uCalm.value = look?.calm ?? lerp(1, 0.55, smoothstep(0.45, 0.85, p));

		const light = look?.light ?? lightAt(p);
		const el = (light.elevation * Math.PI) / 180;
		uniforms.uSunDir.value.set(
			Math.cos(el) * Math.cos(SUN_AZIMUTH),
			Math.sin(el),
			Math.cos(el) * Math.sin(SUN_AZIMUTH),
		);
		uniforms.uSunCol.value.set(...light.sun);
		uniforms.uZenith.value.set(...light.zenith);
		uniforms.uHorizon.value.set(...light.horizon);
		uniforms.uDeep.value.set(...light.deep);
		uniforms.uNight.value = light.night;
		uniforms.uDark.value = light.night;
		// Game: a flame shows by how dark it is: all of it at dusk and after, a little under a storm's cloud, hardly at noon.
		uniforms.uLampShow.value = Math.max(lerp(0.1, 1, smoothstep(0, 0.45, light.night)), 0.1 + 0.4 * uniforms.uOvercast.value);

		// Low and oblique among the loose pontoons, rising to a plan view of the finished city.
		const rise = smoothstep(0.05, 0.78, p);
		const tan = Math.tan((FOV * Math.PI) / 360);
		const plan_ = (plan.radius * 0.98) / (tan * Math.sqrt(Math.max(camera.aspect, 0.5)));
		const elevation = lerp(0.105, 1.5, rise ** 1.25);
		const distance = lerp(compact ? 46 : 54, plan_, rise ** (compact ? 1.05 : 1.6));
		const azimuth = 0.9 + p * 1.1 + Math.sin(time * 0.05) * 0.02;
		camera.position.set(
			Math.cos(elevation) * Math.cos(azimuth) * distance,
			Math.sin(elevation) * distance,
			Math.cos(elevation) * Math.sin(azimuth) * distance,
		);
		// Aim above the centre at first, so the horizon sits low enough to leave sky for the title.
		target.set(0, lerp(distance * 0.1, 0, smoothstep(0, 0.3, p)), 0);
		up.set(-Math.cos(azimuth), 0.35, -Math.sin(azimuth))
			.lerp(new THREE.Vector3(0, 1, 0), 1 - rise ** 3)
			.normalize();
		camera.up.copy(up);
		camera.lookAt(target);
		view?.(camera);
		// Game: the sea's disc goes with the eye, a step at a time, so it never runs out.
		seaCentre.x = Math.round(camera.position.x / 2) * 2;
		seaCentre.z = Math.round(camera.position.z / 2) * 2;
		uniforms.uSeaCentre.value.set(seaCentre.x, seaCentre.z);
		// Game: a camera the game has taken below the surface sees the sea from underneath. The surface is the swell's
		// where the camera is, not still water: on a deck in a storm the eye goes below zero in every trough.
		const under = camera.position.y < seaAt(camera.position.x, camera.position.z, time, uniforms.uCalm.value);
		uniforms.uUnder.value = under ? 1 : 0;
		deep.visible = under;

		gatherLive();
		// Game: on a phone the sun's view is drawn every third frame; it moves slowly, and the frame is what it costs.
		// Its fit is taken only when it is drawn, so the map and the matrix it is read by always agree.
		shadowTick = (shadowTick + 1) % (lite ? 3 : 1);
		if (shadowTick === 0) {
			// Sun's view of the cells, fitted to however far they are still spread.
			const whole = plan.radius * lerp(SPREAD, 1, smoothstep(0.5, 0.88, p)) * 1.06 + 3;
			let reach = whole;
			focus.set(0, 0, 0);
			if (view) {
				// Game: the one map is spent on what the eye is looking at, not on the whole plan: centred where the gaze meets
				// the sea (no farther ahead than a low eye can make anything out, and close in under water), and as wide as the
				// view is there. So a lamp post, a rail and a person cast shadows, and a building's has an edge.
				camera.getWorldDirection(gaze);
				const high = Math.max(camera.position.y, 0);
				const ahead = under ? 5 : Math.min(gaze.y < -0.02 ? high / -gaze.y : 60, Math.max(8, high * 12), 60);
				focus.copy(camera.position).addScaledVector(gaze, ahead);
				const wide = ahead * Math.tan((camera.fov * Math.PI) / 360) * Math.max(camera.aspect, 1) * 1.35 + 1.5;
				// Its width goes in steps, so drawing the eye back does not make every shadow's edge swim.
				reach = Math.min(4 * 1.25 ** Math.ceil(Math.log(Math.max(wide, 4) / 4) / Math.log(1.25) - 1e-6), whole);
			}
			const texel = (2 * reach) / shadowSize;
			sunCamera.position.copy(uniforms.uSunDir.value).multiplyScalar(SUN_DISTANCE).add(focus);
			sunCamera.lookAt(focus);
			if (view) {
				// And its middle goes a whole texel of the map at a time, so shadows do not crawl as the eye moves.
				sunCamera.updateMatrixWorld();
				across.setFromMatrixColumn(sunCamera.matrixWorld, 0);
				upward.setFromMatrixColumn(sunCamera.matrixWorld, 1);
				const [dx, dy] = [focus.dot(across), focus.dot(upward)];
				focus.addScaledVector(across, Math.round(dx / texel) * texel - dx).addScaledVector(upward, Math.round(dy / texel) * texel - dy);
				sunCamera.position.copy(uniforms.uSunDir.value).multiplyScalar(SUN_DISTANCE).add(focus);
			}
			sunCamera.left = sunCamera.bottom = -reach;
			sunCamera.right = sunCamera.top = reach;
			// Toward the sun it reaches well back whatever its width: what stands outside the view still shades what is in it.
			const back = view ? Math.max(reach, 40) : reach;
			sunCamera.near = SUN_DISTANCE - back - 5;
			sunCamera.far = SUN_DISTANCE + back + 5;
			uniforms.uShadowBias.value = texel / (2 * back + 10);
			uniforms.uShadowWorld.value = texel;
			sunCamera.updateProjectionMatrix();
			sunCamera.updateMatrixWorld();
			uniforms.uShadowMatrix.value.multiplyMatrices(
				sunCamera.projectionMatrix,
				sunCamera.matrixWorldInverse,
			);
			sky.visible = sea.visible = deep.visible = false;
			// Game: its own meshes cast shadows too, through a depth twin of their material; anything without one sits out.
			const lit = extras.map((extra) => [extra.visible, (extra as THREE.Mesh).material] as const);
			for (const extra of extras) {
				const twin = ((extra as THREE.Mesh).material as THREE.Material | undefined)?.userData.depth as THREE.Material | undefined;
				if (twin && extra.visible) (extra as THREE.Mesh).material = twin;
				else if (extra.userData.casts && extra.visible) {
					// A jointed thing of many meshes (a person): each mesh that has a twin wears it, the rest sit out.
					extra.traverse((part) => {
						const mesh = part as THREE.Mesh;
						if (!mesh.isMesh) return;
						const own = (mesh.material as THREE.Material | undefined)?.userData.depth as THREE.Material | undefined;
						parts.push(mesh, mesh.material as THREE.Material, mesh.visible);
						if (own) mesh.material = own;
						else mesh.visible = false;
					});
				} else extra.visible = false;
			}
			sky.visible = sea.visible = false;
			const cityLit = city.material;
			city.material = depth;
			renderer.setRenderTarget(shadowTarget);
			renderer.clear();
			renderer.render(scene, sunCamera);
			renderer.setRenderTarget(null);
			city.material = cityLit;
			sky.visible = sea.visible = true;
			deep.visible = under;
			extras.forEach((extra, n) => {
				const was = lit[n];
				if (!was) return;
				extra.visible = was[0];
				if (was[1]) (extra as THREE.Mesh).material = was[1];
			});
			for (let n = 0; n < parts.length; n += 3) {
				const mesh = parts[n] as THREE.Mesh;
				mesh.material = parts[n + 1] as THREE.Material;
				mesh.visible = parts[n + 2] as boolean;
			}
			parts.length = 0;
		} else deep.visible = under;

		if (second?.aim(camera, secondCamera)) {
			second.hide.forEach((one, n) => {
				secondShown[n] = one.visible;
				one.visible = false;
			});
			renderer.setRenderTarget(second.target);
			renderer.render(scene, secondCamera);
			renderer.setRenderTarget(null);
			second.hide.forEach((one, n) => (one.visible = secondShown[n] ?? true));
		}
		renderer.render(scene, camera);
	};

	const resize = () => {
		const { clientWidth: w, clientHeight: h } = canvas;
		if (!w || !h) return;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
	};

	const api = {
		// Game: what the raft needs to pick cells and steer them one by one.
		camera,
		plan,
		cells: hexes,
		spare: { start: plan.count, count: spare },
		/** Game: a splash at a point: rings spread from it and die away. */
		ripple(x: number, z: number, strength = 1) {
			const rings = uniforms.uRipples.value;
			rings[splashes++ % rings.length]?.set(x, z, uniforms.uTime.value, strength);
		},
		/** Game: boat `n`'s wake: where it is, where its bow points and how fast it is going (0 lays none), and how far astern it reaches: the way it has come on this course. */
		wake(n: number, x: number, z: number, heading: number, speed: number, trail = 17) {
			uniforms.uWakes.value[n]?.set(x, z, heading, speed);
			uniforms.uWakeTrail.value[n] = trail;
		},
		/**
		 * Game: the flames and lamps alight this frame, at most eight (the first eight are kept): where each is in the
		 * world, its colour and how far it reaches. They light everything near them and cast no shadows. Call each
		 * frame, or once: the list stays until it is given again. Nothing is the default.
		 */
		lights(list: readonly PointLight[]) {
			const count = Math.min(list.length, MAX_LIGHTS);
			for (let n = 0; n < count; n++) {
				const light = list[n] as PointLight;
				uniforms.uLights.value[n]?.set(light.x, light.y, light.z, Math.max(light.reach, 1e-3));
				uniforms.uLightCols.value[n]?.set(light.r, light.g, light.b);
			}
			uniforms.uLightCount.value = count;
		},
		/** Game: the weather's hold on the sky, the haze and the sea. `src/game/weather.ts` drives it. */
		weather(now: Weathered) {
			if (now.overcast !== undefined) uniforms.uOvercast.value = clamp(now.overcast);
			if (now.wind !== undefined) uniforms.uWind.value = clamp(now.wind);
			if (now.rain !== undefined) uniforms.uRain.value = clamp(now.rain);
			if (now.wet !== undefined) uniforms.uWet.value = clamp(now.wet);
			if (now.drift) uniforms.uCloud.value.set(now.drift[0], now.drift[1]);
			if (now.flash !== undefined) uniforms.uFlash.value = clamp(now.flash);
			if (now.flashFrom) uniforms.uFlashDir.value.set(now.flashFrom[0], now.flashFrom[1]).normalize();
			if (now.mist !== undefined) uniforms.uMist.value = clamp(now.mist);
			if (now.murk !== undefined) uniforms.uMurk.value = Math.max(0.1, now.murk);
		},
		/** Game: a material of the game's own making, sharing the scene's uniforms and lit however it likes; it casts no shadow. */
		plain(vertex: string, fragment: string, extra: THREE.ShaderMaterialParameters = {}) {
			return material(vertex, fragment, extra);
		},
		/** Game, for tests: a target's pixels as they were last drawn, four bytes each, bottom row first. */
		pixels(target: THREE.WebGLRenderTarget) {
			const out = new Uint8Array(target.width * target.height * 4);
			renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, out);
			return out;
		},
		/** Game: the second look to take each frame (see `SecondLook`), or null for none. */
		glass(look: SecondLook | null) {
			second = look;
		},
		/** Game: thins the sea's surface so what is under it shows; 1 is the lab's opaque water. */
		seeBelow(alpha: number) {
			uniforms.uSeaAlpha.value = alpha;
			const water = sea.material as THREE.ShaderMaterial;
			water.transparent = alpha < 1;
			water.depthWrite = alpha >= 1;
			sea.renderOrder = alpha < 1 ? 5 : 0;
			water.needsUpdate = true;
		},
		/** A material lit by the lab's sun and sky, with the depth twin that lets what wears it cast shadows. */
		/** The clock the last frame was drawn by, in seconds. */
		drawnAt: () => uniforms.uTime.value as number,
		/** Game: `own` are uniforms of this one material's besides the scene's (a body's wetness, say); the names must not be the scene's. */
		shader(vertex: string, fragment: string, own?: Record<string, THREE.IUniform>) {
			const made = material(vertex, fragment, { side: THREE.DoubleSide, ...(own ? { uniforms: { ...uniforms, ...own } } : {}) });
			made.userData.depth = new THREE.ShaderMaterial({
				uniforms,
				vertexShader: `${common}\n${vertex}`,
				fragmentShader: "void main(){gl_FragColor=vec4(1.);}",
				side: THREE.DoubleSide,
			});
			return made;
		},
		/** A mesh of the game's own, lit by the lab's sun and sky. */
		extra(geometry: THREE.BufferGeometry, vertex: string, fragment: string) {
			const mesh = new THREE.Mesh(geometry, this.shader(vertex, fragment));
			mesh.frustumCulled = false;
			extras.push(mesh);
			scene.add(mesh);
			return mesh;
		},
		/** Any other object of the game's: a line, say. */
		adopt<T extends THREE.Object3D>(object: T) {
			object.frustumCulled = false;
			extras.push(object);
			scene.add(object);
			return object;
		},
		drop(object: THREE.Object3D) {
			scene.remove(object);
			extras.splice(extras.indexOf(object), 1);
		},
		/** Game: what is drawn, heaviest first: each mesh's triangles (times its instances) and whether it is in view. For finding what a frame costs. */
		census: () => {
			const rows: { triangles: number; instances: number; shown: boolean; culled: boolean; vertices: number }[] = [];
			scene.traverse((o) => {
				const m = o as THREE.Mesh;
				if (!m.isMesh) return;
				const g = m.geometry;
				if (!g.getAttribute("position")) return;
				const count = (g.index ? g.index.count : g.getAttribute("position").count) / 3;
				const instances = (m as unknown as THREE.InstancedMesh).isInstancedMesh ? (m as unknown as THREE.InstancedMesh).count : ((g as THREE.InstancedBufferGeometry).instanceCount ?? 1);
				rows.push({ triangles: Math.round(count * (Number.isFinite(instances) ? instances : 1)), instances: Number.isFinite(instances) ? instances : 1, shown: m.visible, culled: m.frustumCulled, vertices: g.getAttribute("position").count });
			});
			return rows.sort((a, b) => b.triangles - a.triangles).slice(0, 14);
		},
		frame,
		resize,
		total: plan.locks.length,
		joined: (progress: number) => joined(plan, progress),
		/** Steps the pixel ratio down when frames run long; returns false at the floor. */
		coarsen: () => {
			if (ratio <= 1) return false;
			ratio = Math.max(1, ratio - 0.25);
			renderer.setPixelRatio(ratio);
			resize();
			return true;
		},
		dispose: () => {
			for (const mesh of [sky, sea, city]) {
				mesh.geometry.dispose();
				mesh.material.dispose();
			}
			depth.dispose();
			shadowTarget.dispose();
			renderer.dispose();
		},
	};
	// Game: in development the scene can be reached from the console, to try lights and weather by hand.
	if (import.meta.env.DEV) Object.assign(globalThis, { __scene: api });
	return api;
};

export type TessellateScene = ReturnType<typeof createScene>;
