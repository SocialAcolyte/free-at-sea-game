import * as THREE from "three";
import { clamp, lerp, smoothstep } from "@/lab/lib/motion";
import { buildPlan, joined } from "./layout";
import { lightAt, type Look } from "./day";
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

// Game: the light's keyframes live in `day.ts`; they are still to be had from here.
export { lightAt, type Look, type Sky } from "./day";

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

/** Game: `?probe` in the address hands the renderer to the performance probe. */
const PROBED = /[?&]probe\b/.test((globalThis as { location?: Location }).location?.search ?? "");
/** Game: the probe's census asks where each mesh was made. */
const tagged = (object: THREE.Object3D) => {
	if ((globalThis as { __tag?: boolean }).__tag) object.userData.made = String(new Error().stack);
};

/**
 * Game: what the scene is told of a thing of the game's, so that it can be left out of a frame it cannot be seen in.
 * None of it changes what is drawn: a thing is only left out where the sea, the edge of the view or the murk would
 * have hidden every part of it anyway. (Small things are not dropped for being far off: a bottle ninety metres away
 * is still a bright speck on the water.)
 */
export interface Traits {
	/**
	 * It lies wholly under the sea: left out (of the picture and of the sun's view) while the eye is above water that
	 * cannot be seen through, and the lowest trough the sea has now is still over its top. `true` takes its top from
	 * its bounds; a number is the height of its top, in its own frame.
	 */
	sunk?: boolean | number;
	/** Its vertex shader lifts it with the swell: its bounds are padded by as much as the sea stands now. */
	rides?: boolean;
	/** Metres added round its bounds, for what sways or is drawn larger than its geometry. */
	pad?: number;
	/** Bounds given rather than measured, in its own frame: for a group, or a mesh whose shader moves it. */
	ball?: THREE.Sphere;
}
/**
 * Game: where the eye is in the frame being drawn (or the last one drawn), and what it can see of the sea: `under` it,
 * or `dry`: above water that hides whatever lies wholly under `low`, the bottom of its deepest trough just now.
 */
export interface Seen {
	x: number;
	y: number;
	z: number;
	under: boolean;
	dry: boolean;
	low: number;
}
interface Kept {
	sunk?: number;
	rides?: boolean;
	pad?: number;
	ball?: THREE.Sphere;
	/** Where its bounds are in the world this frame. */
	seen?: THREE.Sphere;
	/** Out of the eye's view this frame, though it may still stand in the sun's. */
	out?: boolean;
}
/**
 * Game: under water nothing shows past this: the murk has taken all of it but a part in two hundred, which is less than
 * one step of the screen's 256. (At 107, where a twenty-fifth is left, a square of seabed coming into range could be seen to.)
 */
const MURK = 170;
/** The swell's three trains at their highest, and at their steepest, for a sea of calm 1 (see `swell`). */
const [SWELL_HIGH, SWELL_STEEP] = [0.5 + 0.22 + 0.085, 0.5 * ((Math.PI * 2) / 46) + 0.22 * ((Math.PI * 2) / 24) + 0.085 * ((Math.PI * 2) / 13)];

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
	// Game: `?ratio=1.25` in the address holds the pixel ratio there, for measuring.
	const pinned = Number(new URLSearchParams((globalThis as { location?: Location }).location?.search ?? "").get("ratio")) || 0;
	/** Game: the most the pixel ratio may be; "Soft" lowers it for good (see `coarsen`). */
	let cap = pinned || Math.min(devicePixelRatio, maxRatio);
	const gl = renderer.getContext() as WebGL2RenderingContext;
	// Game: a small GPU behind a dense screen (a laptop's built-in graphics at two pixels to the point) starts a step or
	// two down from the most, and is stepped up if it turns out to have the time (see `pace`).
	const chip = String(gl.getExtension("WEBGL_debug_renderer_info") ? gl.getParameter(37446) : "");
	const modest = /Intel|Iris|UHD|HD Graphics|Radeon\(TM\) (Vega|Graphics)|Mali|Adreno|PowerVR|SwiftShader|llvmpipe/i.test(chip) && !/Arc\b/i.test(chip);
	let ratio = pinned || (modest && devicePixelRatio >= 1.5 ? Math.min(cap, 1.25) : cap);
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
	// Game: the world's matrices are worked out once a frame, in `sift`, not once for each of the two views.
	scene.matrixWorldAutoUpdate = false;
	const boxed = new THREE.Box3();
	const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 4000);

	const sky = new THREE.Mesh(
		new THREE.SphereGeometry(1, 24, 12),
		material(skyVert, skyFrag, { side: THREE.BackSide, depthWrite: false, depthTest: false }),
	);
	// Game: the sky is drawn last of what is solid, at the far plane and only where nothing stands in front of it (it
	// used to be drawn first, over the whole screen, and then drawn over). When something is to be drawn on the sky and
	// behind all else (a bolt of lightning: anything with a render order under 0), it goes first as it used to.
	// (The sea is not moved after the rest of what is solid, though its surface costs the most to shade of anything
	// here: tried, it changed a few hundred pixels along waterlines, where it and what floats lie at one depth.)
	const SKY_LAST = 3;
	sky.renderOrder = SKY_LAST;
	sky.material.depthTest = true;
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
	// Which cells are in use is worked out again only when a shape has changed; and an attribute is copied (and sent to
	// the GPU, as far as the cells in use go and no farther) only when it is the one that changed. A town with crops
	// changes `aGrow` every frame: that used to send all eight attributes of all twelve thousand cells each time.
	const kept = new Int32Array(plan.count + spare);
	const copied = new Map<string, number>();
	let [keeping, shaped, whole] = [0, -1, false];
	const gatherLive = () => {
		const total = plan.count + spare;
		const shapes = hexes.getAttribute("aShape") as THREE.InstancedBufferAttribute;
		let again = false;
		if (shapes.version !== shaped) {
			shaped = shapes.version;
			const shape = shapes.array;
			let n = 0;
			for (let i = 0; i < total; i++) {
				if (shape[i * 3] === 0) continue;
				if (kept[n] !== i) again = true;
				kept[n++] = i;
			}
			if (n !== keeping) again = true;
			keeping = n;
			// Most of them in use (the start screen, a great city): the whole set as it is.
			const all = n > total * 0.6;
			if (all !== whole) again = true;
			whole = all;
		}
		if (whole) return void (city.geometry = hexes);
		for (const name of PER_CELL) {
			const from = hexes.getAttribute(name) as THREE.InstancedBufferAttribute;
			if (!again && copied.get(name) === from.version) continue;
			copied.set(name, from.version);
			const to = live.getAttribute(name) as THREE.InstancedBufferAttribute;
			const [size, source, target] = [from.itemSize, from.array as Float32Array, to.array as Float32Array];
			for (let n = 0; n < keeping; n++) {
				const i = (kept[n] as number) * size;
				for (let k = 0; k < size; k++) target[n * size + k] = source[i + k] as number;
			}
			to.clearUpdateRanges();
			to.addUpdateRange(0, keeping * size);
			to.needsUpdate = true;
		}
		live.instanceCount = keeping;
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
	/** Game: what the sifting has hidden for this frame, to be shown again after it; and the same for the sun's view alone. */
	const hid: THREE.Object3D[] = [];
	const shaded: (THREE.Object3D | THREE.Material | undefined)[] = [];
	const [viewed, sunned, screen] = [new THREE.Frustum(), new THREE.Frustum(), new THREE.Matrix4()];
	/**
	 * Game: where the eye was in the last frame drawn, and what it could see of the sea: `dry` is above water that
	 * hides whatever lies wholly under `low`, the bottom of its deepest trough.
	 */
	const sees: Seen = { x: 0, y: 10, z: 0, under: false, dry: false, low: 0 };
	const watchers: ((sees: Readonly<Seen>) => void)[] = [];
	/**
	 * Game: leaves out of this frame what cannot be seen in it (see `Traits`). What is out for the whole frame is hidden
	 * here; what is only out of the eye's view is marked, and hidden once the sun's view has been drawn.
	 */
	let [sunCulled, skyFirst] = [true, false];
	/** Game: notes where the eye is for the frame about to be drawn, and what it can see of the sea. */
	const regard = (under: boolean) => {
		camera.updateMatrixWorld();
		const eye = camera.position;
		const high = SWELL_HIGH * uniforms.uCalm.value;
		// The lowest corner of the near plane must be clear of the water round the eye, or a sliver of what is under shows.
		const e = camera.matrixWorld.elements as unknown as number[];
		const tan = Math.tan((camera.fov * Math.PI) / 360);
		const lowest = eye.y + camera.near * (-(e[9] as number) - tan * Math.abs(e[5] as number) - tan * camera.aspect * Math.abs(e[1] as number));
		const round = camera.near * Math.sqrt(1 + tan * tan * (1 + camera.aspect * camera.aspect));
		sees.x = eye.x;
		sees.y = eye.y;
		sees.z = eye.z;
		sees.under = under;
		sees.dry = !under && uniforms.uSeaAlpha.value >= 1 && lowest > seaAt(eye.x, eye.z, uniforms.uTime.value, uniforms.uCalm.value) + SWELL_STEEP * uniforms.uCalm.value * round + 0.03;
		// Half a metre under the deepest trough, not a hair: a long way off, the depth buffer cannot tell two things
		// a few centimetres apart which is in front.
		sees.low = -high - 0.5;
		for (const watcher of watchers) watcher(sees);
	};
	const sift = () => {
		// The world's matrices are brought up to date here, once, for both views.
		scene.updateMatrixWorld();
		const eye = camera.position;
		const high = SWELL_HIGH * uniforms.uCalm.value;
		const { under, dry, low } = sees;
		viewed.setFromProjectionMatrix(screen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
		// The probe can ask for any part of the sifting to be left off, to see that the picture is the same without it:
		// K the sky first, as it used to be; S what is sunk, M what the murk hides, V what is out of view, C what is out of the sun's view.
		const off = PROBED ? ((globalThis as { __nosift?: string }).__nosift ?? "") : "";
		sunCulled = !off.includes("C");
		let early = off.includes("K");
		for (const extra of extras) {
			const kept = extra.userData as Kept;
			kept.out = false;
			if (!extra.visible) continue;
			if (extra.renderOrder < 0) early = true;
			if (kept.sunk !== undefined && dry && kept.sunk + extra.position.y < low && !off.includes("S")) {
				hide(extra);
				continue;
			}
			if (!kept.ball) continue;
			const ball = (kept.seen ??= new THREE.Sphere()).copy(kept.ball).applyMatrix4(extra.matrixWorld);
			ball.radius += (kept.pad ?? 0) + (kept.rides ? high * 1.6 + 0.3 : 0);
			if (under && ball.center.distanceTo(eye) - ball.radius > MURK && !off.includes("M")) hide(extra);
			else kept.out = !viewed.intersectsSphere(ball) && !off.includes("V");
		}
		skyFirst = early;
		sky.renderOrder = early ? -1 : SKY_LAST;
		sky.material.depthTest = !early;
	};
	const sifted = () => {
		for (const extra of extras) {
			if ((extra.userData as Kept).out && extra.visible) hide(extra);
		}
	};
	// These lists are written over each frame and never emptied: an array emptied gives its store back, and takes
	// another, a little larger each time, as it is filled again.
	let [hidden, wearing, jointed] = [0, 0, 0];
	/** A part of a jointed thing, dressed for the sun's view: in its twin if it has one, and out of the view if not. */
	const twinned = (part: THREE.Object3D) => {
		const mesh = part as THREE.Mesh;
		if (!mesh.isMesh) return;
		const own = (mesh.material as THREE.Material | undefined)?.userData.depth as THREE.Material | undefined;
		parts[jointed++] = mesh;
		parts[jointed++] = mesh.material as THREE.Material;
		parts[jointed++] = mesh.visible;
		if (own) mesh.material = own;
		else mesh.visible = false;
	};
	const hide = (extra: THREE.Object3D) => {
		extra.visible = false;
		hid[hidden++] = extra;
	};
	const unsift = () => {
		for (let n = 0; n < hidden; n++) (hid[n] as THREE.Object3D).visible = true;
		hidden = 0;
	};

	// Game: how long the GPU takes over a frame, where the browser will say (Chrome does; Safari and Firefox do not).
	// One query a frame, read back a few frames later. The probe times frames with a query of its own, and two cannot
	// be open at once, so under `?probe` this one is left off unless `?gpu` asks for it.
	const ASKED = (globalThis as { location?: Location }).location?.search ?? "";
	const timing = !PROBED || /[?&]gpu\b/.test(ASKED) ? (gl.getExtension?.("EXT_disjoint_timer_query_webgl2") as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null) : null;
	const asked: WebGLQuery[] = [];
	/** The last few dozen frames: the GPU's milliseconds for each (where known), and the milliseconds from each to the next. */
	const [gpuMs, gapMs, cpuMs] = [new Float32Array(90), new Float32Array(90), new Float32Array(90)];
	let [gpuN, gapN] = [0, 0];
	let open: WebGLQuery | null = null;
	const timed = () => {
		if (!timing) return;
		while (asked.length && gl.getQueryParameter(asked[0] as WebGLQuery, gl.QUERY_RESULT_AVAILABLE)) {
			const query = asked.shift() as WebGLQuery;
			if (!gl.getParameter(timing.GPU_DISJOINT_EXT)) gpuMs[gpuN++ % gpuMs.length] = (gl.getQueryParameter(query, gl.QUERY_RESULT) as number) / 1e6;
			gl.deleteQuery(query);
		}
		if (asked.length > 6) return;
		open = gl.createQuery();
		gl.beginQuery(timing.TIME_ELAPSED_EXT, open);
	};
	const untimed = () => {
		if (!timing || !open) return;
		gl.endQuery(timing.TIME_ELAPSED_EXT);
		asked.push(open);
		open = null;
	};
	const sorted = new Float32Array(90);
	/** The value `share` of the way up the last `count` of a ring of readings. */
	const ranked = (ring: Float32Array, count: number, share: number) => {
		const n = Math.min(count, ring.length);
		if (!n) return 0;
		sorted.set(ring);
		const list = sorted.subarray(0, n).sort();
		return list[Math.min(n - 1, Math.floor(share * n))] as number;
	};
	// Game: the pixel ratio follows what the GPU can keep up with. It used only ever to be stepped down, by hand, and
	// never below one pixel to the point or back up.
	const RATIOS = [0.6, 0.7, 0.85, 1, 1.25, 1.5, 1.75, 2];
	const governor = { last: 0, slow: 0, good: 0, wait: 5, raised: -1e9, failed: Infinity, failedAt: -1e9, from: 0, late: 0, vain: 0, idle: -1e9 };
	const setRatio = (next: number) => {
		ratio = next;
		gapN = gpuN = 0;
		governor.slow = governor.good = 0;
		renderer.setPixelRatio(ratio);
		resize();
	};
	/**
	 * Game: told once a frame, by whoever runs the frames: how long this one's own work took on the main thread, and
	 * the fewest milliseconds there are meant to be between frames (0: as many as the screen shows). From that and the
	 * time between frames (and the GPU's own time, where the browser gives it) the pixel ratio is stepped down when
	 * frames are being missed for want of GPU, and back up when there has been time to spare for a while.
	 */
	const pace = (cpu: number, least = 0) => {
		const now = performance.now();
		const gap = now - governor.last;
		governor.last = now;
		// A stall, a hidden tab, the Menu: not the pace of the drawing.
		if (pinned || gap <= 0 || gap > 250) return void (gapN = 0);
		gapMs[gapN % gapMs.length] = gap;
		cpuMs[gapN++ % cpuMs.length] = cpu;
		if (gapN < 60 || gapN % 30) return;
		// What a frame is meant to take: the screen's own interval (the quickest frames show it), or the limit asked for.
		const due = Math.max(Math.min(Math.max(ranked(gapMs, gapN, 0.1), 1000 / 165), 1000 / 55), least);
		const [late, spent] = [ranked(gapMs, gapN, 0.95), ranked(cpuMs, gapN, 0.5)];
		const window = (30 * ranked(gapMs, gapN, 0.5)) / 1000;
		// Frames held up by the main thread are not helped by drawing fewer pixels.
		const mine = spent > 0.5 * due;
		const at = RATIOS.findIndex((each) => each >= ratio - 1e-3);
		const gpu = timing && gpuN >= 30 ? ranked(gpuMs, gpuN, 0.9) : 0;
		if (!mine && now > governor.idle && (late > due * 1.45 || gpu > due * 0.95) && ratio > (RATIOS[0] as number)) {
			governor.slow += window;
			governor.good = 0;
			if (governor.slow < 1.5) return;
			// Frames that come no sooner for two steps fewer pixels are not being held up by the pixels (a browser
			// keeping to thirty a second to save a battery looks just like this): the pixels are given back, and left alone.
			if (!governor.from || late < governor.late * 0.9) Object.assign(governor, { from: ratio, late, vain: 0 });
			else if (++governor.vain >= 2) {
				governor.idle = now + 300000;
				const back = governor.from;
				governor.from = 0;
				return setRatio(back);
			}
			// Stepped down straight after being stepped up: that ratio is too much for now, and is not tried again for a good while.
			if (now - governor.raised < 8000) {
				governor.failed = ratio;
				governor.failedAt = now;
				governor.wait = Math.min(governor.wait * 2, 60);
			}
			setRatio(Math.max(RATIOS[0] as number, RATIOS[Math.max(0, at - 1)] as number));
		} else if (!mine && late < due * 1.2) {
			governor.good += window;
			governor.slow = governor.from = 0;
			const next = Math.min(cap, RATIOS[at + 1] ?? cap);
			if (next <= ratio + 1e-3 || governor.good < governor.wait) return;
			if (next >= governor.failed - 1e-3 && now - governor.failedAt < 300000) return;
			// Where the GPU's time is known, only if the same frame with that many more pixels would still fit with room to spare.
			if (gpu && gpu * (next / ratio) ** 2 > due * 0.7) return;
			governor.raised = now;
			setRatio(next);
		} else governor.slow = governor.good = 0;
	};

	const target = new THREE.Vector3();
	const up = new THREE.Vector3();
	const UPWARD = new THREE.Vector3(0, 1, 0);
	const [gaze, focus, across, upward] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

	/** `view`, from the game, may move the camera after the lab places it. */
	const frame = (
		time: number,
		progress: number,
		view?: (camera: THREE.PerspectiveCamera) => void,
		look?: Look,
		draw = true,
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
		uniforms.uSunCol.value.fromArray(light.sun);
		uniforms.uZenith.value.fromArray(light.zenith);
		uniforms.uHorizon.value.fromArray(light.horizon);
		uniforms.uDeep.value.fromArray(light.deep);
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
			.lerp(UPWARD, 1 - rise ** 3)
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

		regard(under);
		// Game: asked only to place the eye (a game whose programs are still being made ready goes on, and whatever
		// asks where a point of the world is on the screen must be told by where the eye is now): nothing is drawn.
		if (!draw) return;
		timed();
		gatherLive();
		sift();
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
				const dx = focus.dot(across);
				const dy = focus.dot(upward);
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
			// Game: its own meshes cast shadows too, through a depth twin of their material; anything without one sits out,
			// and so does anything that stands wholly outside the sun's view (see `Traits`).
			sunned.setFromProjectionMatrix(uniforms.uShadowMatrix.value);
			for (const extra of extras) {
				if (!extra.visible) continue;
				const lit = (extra as THREE.Mesh).material as THREE.Material | undefined;
				shaded[wearing++] = extra;
				shaded[wearing++] = lit;
				const seen = (extra.userData as Kept).seen;
				const twin = lit?.userData.depth as THREE.Material | undefined;
				if (sunCulled && (extra.userData as Kept).ball && seen && !sunned.intersectsSphere(seen)) extra.visible = false;
				else if (twin) (extra as THREE.Mesh).material = twin;
				else if (extra.userData.casts) {
					// A jointed thing of many meshes (a person): each mesh that has a twin wears it, the rest sit out.
					extra.traverse(twinned);
				} else extra.visible = false;
			}
			sky.visible = sea.visible = deep.visible = false;
			const cityLit = city.material;
			city.material = depth;
			renderer.setRenderTarget(shadowTarget);
			renderer.clear();
			renderer.render(scene, sunCamera);
			renderer.setRenderTarget(null);
			city.material = cityLit;
			sky.visible = sea.visible = true;
			deep.visible = under;
			for (let n = 0; n < wearing; n += 2) {
				const extra = shaded[n] as THREE.Mesh;
				extra.visible = true;
				if (shaded[n + 1]) extra.material = shaded[n + 1] as THREE.Material;
			}
			wearing = 0;
			for (let n = 0; n < jointed; n += 3) {
				const mesh = parts[n] as THREE.Mesh;
				mesh.material = parts[n + 1] as THREE.Material;
				mesh.visible = parts[n + 2] as boolean;
			}
			jointed = 0;
		} else deep.visible = under;

		sifted();
		// Under the surface the water all round (`deep`) covers the whole of the sky: it is not drawn.
		sky.visible = !under || skyFirst;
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
		sky.visible = true;
		unsift();
		untimed();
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
		/** Game: draws a scene of the caller's own into a target with this renderer (a part's picture for the bar), and leaves the renderer as it was. */
		drawTo(target: THREE.WebGLRenderTarget, what: THREE.Scene, eye: THREE.Camera) {
			const [was, alpha] = [renderer.getRenderTarget(), renderer.getClearAlpha()];
			renderer.setRenderTarget(target);
			renderer.setClearAlpha(0);
			renderer.clear();
			renderer.render(what, eye);
			renderer.setClearAlpha(alpha);
			renderer.setRenderTarget(was);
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
			// Its twin for the sun's view is given the same uniforms: what sways by one of its own casts a shadow that sways.
			made.userData.depth = new THREE.ShaderMaterial({
				uniforms: made.uniforms,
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
			tagged(mesh);
			extras.push(mesh);
			scene.add(mesh);
			return mesh;
		},
		/** Any other object of the game's: a line, say. */
		adopt<T extends THREE.Object3D>(object: T) {
			object.frustumCulled = false;
			tagged(object);
			extras.push(object);
			scene.add(object);
			return object;
		},
		/**
		 * Game: says what a thing of the game's is (see `Traits`), and measures its bounds as it lies now: call it again
		 * when its copies have been laid somewhere else. Returns the thing.
		 */
		bound<T extends THREE.Object3D>(object: T, traits: Traits = {}) {
			const kept = object.userData as Kept;
			const mesh = object as unknown as THREE.InstancedMesh;
			const box = boxed.makeEmpty();
			// Measured, unless its bounds are given: every copy of an instanced mesh, as they lie now.
			if (!traits.ball && mesh.isInstancedMesh) {
				mesh.computeBoundingBox();
				if (mesh.boundingBox) box.copy(mesh.boundingBox);
			} else if (!traits.ball && mesh.isMesh && mesh.geometry.getAttribute("position")) {
				if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
				if (mesh.geometry.boundingBox) box.copy(mesh.geometry.boundingBox);
			}
			kept.rides = traits.rides;
			kept.pad = traits.pad;
			if (traits.ball) kept.ball = traits.ball;
			else if (box.isEmpty()) kept.ball = undefined;
			else box.getBoundingSphere((kept.ball ??= new THREE.Sphere()));
			if (traits.sunk === true) kept.sunk = (traits.ball ? traits.ball.center.y + traits.ball.radius : box.isEmpty() ? -Infinity : box.max.y) + (traits.pad ?? 0);
			else if (typeof traits.sunk === "number") kept.sunk = traits.sunk;
			else kept.sunk = undefined;
			return object;
		},
		/**
		 * Game: has `watcher` called in every frame, once the eye is where the frame will be drawn from and before anything
		 * is drawn or left out: for what is laid round the eye, or shown by where it is. It is given `sees`.
		 */
		watch(watcher: (sees: Readonly<Seen>) => void) {
			watchers.push(watcher);
			return () => void watchers.splice(watchers.indexOf(watcher), 1);
		},
		/** Game: says a thing lies wholly under the sea, its top at `top` in its own frame, without measuring it (see `Traits.sunk`): for what is laid again and again. */
		sink<T extends THREE.Object3D>(object: T, top: number) {
			(object.userData as Kept).sunk = top;
			return object;
		},
		/** Game: where the eye was in the last frame drawn, and whether it was under the sea, or `dry`: above a sea that hides whatever lies under `low`. */
		sees,
		/** Game: whether something whose top is at `top` is hidden by the sea just now, from where the eye is. */
		hides: (top: number) => sees.dry && top < sees.low,
		drop(object: THREE.Object3D) {
			scene.remove(object);
			// Something dropped twice, or never adopted, takes nothing else with it.
			const at = extras.indexOf(object);
			if (at >= 0) extras.splice(at, 1);
		},
		/**
		 * Game: has every program the scene as it stands will be drawn with compiled and linked, for the picture and for
		 * the sun's view, without a frame being drawn: where the browser can do that off the main thread, it does. The
		 * promise is kept when they are all ready, or when `patience` milliseconds are up. Whatever is in the scene counts,
		 * shown or not; so a game that is warmed when it is made does not stall the first time the view goes under water.
		 */
		warm(patience = 5000) {
			const lit = renderer.compileAsync(scene, camera);
			// The sun's view: each mesh in its depth twin, as `frame` draws it, and whatever has none left out.
			const worn: (THREE.Mesh | THREE.Material | THREE.Material[])[] = [];
			scene.traverse((object) => {
				// Anything drawn, a line as much as a mesh.
				const mesh = object as THREE.Mesh;
				if (!mesh.material) return;
				worn.push(mesh, mesh.material);
				mesh.material = (mesh === city ? depth : ((mesh.material as THREE.Material).userData?.depth as THREE.Material | undefined)) as THREE.Material;
			});
			renderer.setRenderTarget(shadowTarget);
			const shaded = renderer.compileAsync(scene, sunCamera);
			renderer.setRenderTarget(null);
			for (let n = 0; n < worn.length; n += 2) (worn[n] as THREE.Mesh).material = worn[n + 1] as THREE.Material;
			return Promise.race([Promise.all([lit, shaded]), new Promise((done) => setTimeout(done, patience))]).then(() => undefined);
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
		/**
		 * "Soft": steps the pixel ratio down toward one pixel to the point, and holds it from going back above that;
		 * returns false once it is there.
		 */
		coarsen: () => {
			if (cap <= 1 || pinned) return false;
			cap = Math.max(1, Math.min(cap, ratio) - 0.25);
			if (ratio > cap) setRatio(cap);
			return true;
		},
		pace,
		/** Game: what the drawing costs just now, for a readout: the pixel ratio, the GPU's milliseconds a frame (median and nine in ten; 0 where the browser does not say), and what the last frame drew. */
		cost: () => ({ ratio, gpu: ranked(gpuMs, gpuN, 0.5), gpu90: ranked(gpuMs, gpuN, 0.9), gap95: ranked(gapMs, gapN, 0.95), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs?.length ?? 0, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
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
	// Game: in development the scene can be reached from the console, to try lights and weather by hand; and with
	// `?probe` in the address the renderer itself, for the performance probe (`scripts/perf/probe.mjs`).
	if (import.meta.env.DEV) Object.assign(globalThis, { __scene: api });
	if (PROBED) Object.assign(globalThis, { __raw: { scene, renderer, extras, camera, sunCamera, uniforms, THREE, shadowTarget } });
	return api;
};

export type TessellateScene = ReturnType<typeof createScene>;
