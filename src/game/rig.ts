/**
 * The colonist as a jointed body, and their right hand as it is seen through their own eyes.
 *
 * `createBody` is a person 0.14 tall with hips, a spine, a neck, shoulders, elbows, hips, knees and ankles, standing
 * on y = 0 at its group's origin and facing +z, as the decks' old `figure()` did. `pose(time, gait, speed)` works the
 * joints and never moves or turns the group: put it where the person is and turn `group.rotation.y` to
 * `atan2(dx, dz)` yourself. Where each gait keeps the origin:
 *
 *  - idle, walk, run, hurt, fall, vault: the ground under the feet (for a fall and a vault, where the feet would be).
 *  - sit: the ground they sit on, under the seat of the trousers.
 *  - climb: the rung the lower foot is on; the ladder's rungs are 0.02 ahead (+z).
 *  - swim: the water's surface under the chest; the body lies along +z just awash.
 *  - tread: the water's surface on the line of the spine; the head and the tops of the shoulders are out.
 *  - dive: the middle of the chest. The optional fourth argument to `pose` pitches the body along its motion
 *    (radians, positive nose up).
 *  - sleep: the top of the mattress under the middle of the body, which lies face up along z with the head
 *    toward -z (`BUNK_SLEEP` in `gear.ts` turns that onto the bunk's pillow).
 *
 * Cyclic gaits take their cadence from `speed` (world units a second). `vault` and `hurt` are one-shots, keyed from the
 * `time` of the first `pose` call that names them after any other gait: a vault lasts `VAULT_SECONDS`, a flinch
 * `HURT_SECONDS`, and each then holds its last frame (standing) until another gait is asked for. During a vault move
 * the group straight through the rail, about 0.1 in all, so that the rail is under it half way: the body lifts itself
 * over (the hips rise 0.05), the right hand planted on a rail 0.075 high.
 *
 * `createHand` is the right forearm and hand in the camera's space (x right, y up, -z forward), made to be seen
 * through a 68 degree camera whose near plane is 0.025. Keep its group on the camera: either `camera.add(hand.group)`
 * with the camera in the scene, or adopt the group into the scene and call `hand.follow(camera)` each frame. It is
 * a little over true scale (the hand is 0.017 long) and rests low in the right-hand corner with the wrist at (0.03, -0.0275, -0.054); its own material draws
 * it in front of everything else whatever it is near.
 *
 * Materials: both wear a material of their own unless handed one (`createBody(tint, material)`,
 * `createHand(tint, material)`), lit like the scene's (the same paint, sun, sky and grade, without shadows or haze).
 * Tell it the hour with `light(night, sun, sky)`: `night` 0 to 1, the sun's direction, and the scene's `Sky` if the
 * colours should follow it. A held torch or lamp lights the body or hand that holds it; after dark that is most of
 * what shows.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LAMPLIGHT, lightUniforms } from "@/lab/tessellate/lights";
import { flame, FRAME, HELD, held, SCOPE, scopeDraws, worn } from "./gear";
import { AT_THE_EYE, raised, TELESCOPE } from "./telescope";
import { arc, blob, box, mix, painted, post, type Rgb, shade, smooth, spun, taper, tinted } from "./shapes";
import type { Build, Look } from "./skins";

export type Gait = "idle" | "walk" | "run" | "swim" | "tread" | "dive" | "vault" | "climb" | "fall" | "sleep" | "sit" | "hurt";
export type ToolId = "knife" | "spear" | "torch" | "net" | "lamp" | "hammer" | "telescope";
export type GearId = "mask" | "fins" | "tank" | "wetsuit" | "vest" | "helmet" | "greaves" | "boots";
export type HandAction = "idle" | "reach" | "grab" | "swing" | "thrust" | "throw" | "pull" | "raise" | "stroke" | "climb" | "eat";

/** How long a vault takes, and a flinch. */
export const VAULT_SECONDS = 0.75;
export const HURT_SECONDS = 0.5;

type Part = THREE.BufferGeometry;
type Tint = readonly [number, number, number];
const p = painted;
/** Skins and hair a person may be born with: which, follows from their colour, so each resident keeps their own. */
const SKINS: readonly Rgb[] = [
	[0.95, 0.68, 0.5],
	[0.86, 0.57, 0.4],
	[0.68, 0.43, 0.29],
	[0.47, 0.3, 0.2],
];
const HAIRS: readonly Rgb[] = [
	[0.27, 0.18, 0.11],
	[0.1, 0.09, 0.09],
	[0.78, 0.6, 0.3],
	[0.55, 0.24, 0.12],
	[0.62, 0.62, 0.6],
];
const SKIN = SKINS[0] as Rgb;
/** A number from 0 to 1 that is a colour's own. */
const lot = ([r, g, b]: Tint, n: number) => {
	const v = Math.sin(r * 12.9898 + g * 78.233 + b * 37.719 + n * 4.13) * 43758.5453;
	return v - Math.floor(v);
};
const TROUSERS: Rgb = [0.15, 0.17, 0.22];
const SHOE: Rgb = [0.38, 0.26, 0.16];
const SOLE: Rgb = [0.1, 0.1, 0.11];
const LEATHER: Rgb = [0.34, 0.22, 0.14];
const BRASS: Rgb = [0.9, 0.72, 0.25];
const NEOPRENE: Rgb = [0.13, 0.17, 0.24];
const EYE: Rgb = [0.09, 0.09, 0.11];

// ---------------------------------------------------------------------------------------------------------------
// A material of their own
// ---------------------------------------------------------------------------------------------------------------

/**
 * Its vertex shader. `joints` above 0 is for a whole figure drawn in one call (`asOne`): each corner says which joint
 * it hangs from, and is placed by that joint's matrix in the world (`uJoints`) where a part of its own would have been
 * placed by its own (the same matrix: a part hangs from its joint as it is).
 */
const VERTEX = (front: boolean, joints = 0) => `
attribute vec3 aTint;
${joints ? `attribute float aJoint;\nuniform mat4 uJoints[${joints}];` : ""}
varying vec3 vNormal;
varying vec3 vTint;
varying vec3 vWorld;
void main() {
	${joints ? "mat4 placed = uJoints[int(aJoint + .5)];" : "mat4 placed = modelMatrix;"}
	vec4 w = placed * vec4(position, 1.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(placed) * normal);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
	${front ? "gl_Position.z = (gl_Position.z / gl_Position.w * .02 - .98) * gl_Position.w;" : ""}
}`;
/**
 * Its fragment shader. On its own (`scene` false) a body is lit by what `light` tells it and nothing shades it. Made
 * by the scene (`SkinMaker`), it is lit as everything else there is: by the scene's sun and sky, in the shadow of
 * whatever stands between it and the sun, under the weather's cloud, lost in the haze with distance, and in the water
 * blue and dim with depth. The hand before the eyes (`front`) is far smaller than a texel of the sun's map, so it
 * takes one answer for the whole of it: whether the eye, a body's breadth toward the sun, is in shadow.
 */
const fragmentOf = (scene: boolean, front: boolean) => `
${
	scene
		? ""
		: `${LAMPLIGHT}
uniform vec3 uSun;
uniform vec3 uSunCol;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform float uNight;`
}
uniform float uDip;
uniform float uSoak;
uniform vec4 uGlow;
uniform float uForm;
varying vec3 vNormal;
varying vec3 vTint;
varying vec3 vWorld;
void main() {
	vec3 N = normalize(vNormal);
	if (!gl_FrontFacing) N = -N;
	float lamp = step(1.2, vTint.r);
	vec3 paint = min(vTint, 1.) * (1. - .22 * uSoak);
	${scene ? (front ? "float lit = sunlit(cameraPosition + uSunDir * .1, uSunDir);" : "float lit = sunlit(vWorld, N);") : "float lit = 1.;"}
	float cloud = ${scene ? "uOvercast" : "0."};
	vec3 ambient = mix(uHorizon * .3, mix(uHorizon, uZenith, .55), N.y * .5 + .5) * (1. - .35 * cloud);
	// Light comes back up off the deck and the sand: what faces down and away is not left blue. Less of it comes back
	// off a deck in shadow or under cloud.
	ambient += vec3(.11, .085, .06) * (1. - .85 * uNight) * (1. - .5 * (N.y * .5 + .5)) * (.55 + .45 * lit) * (1. - .6 * cloud);
	vec3 col = paint * (uSunCol * max(dot(N, ${scene ? "uSunDir" : "uSun"}), 0.) * lit * .66 + ambient * .7);
	// Night is dark, as it is for everything else: a flame is what shows a body. A body nobody has told the hour
	// (\`light\` never called) takes it from the scene, and goes as dim and blue as the land round it.
	col *= 1. - .55 * uNight;
	col *= mix(vec3(1.), vec3(.05, .065, .1), max(uDark - uNight, 0.));
	// Seen from this close, a thing needs its form: faces turned from the eye fall off a little.
	col *= 1. - uForm * .42 * (1. - pow(max(dot(N, normalize(cameraPosition - vWorld)), 0.), .7));
	// A flame or a lamp in the hand lights what is near it.
	vec3 to = uGlow.xyz - vWorld;
	// The scene's own lights do it when there are any (scene.lights); alone, the hand's flame still warms the hand.
	float reach = uLightCount > 0 ? 0. : uGlow.w / (1. + dot(to, to) * 900.);
	col += paint * vec3(1.5, .9, .42) * reach * (.3 + .7 * max(dot(N, normalize(to)), 0.));
	col += lamplit(paint, vWorld, N);
	// Under water the colour goes out of things.
	col = mix(col, col * vec3(.86, .94, 1.) + paint * vec3(.14, .1, .07) * (1. - .7 * uNight), uDip);
	${
		scene
			? `// And the light there is the water's, as it is for the reef and the hulls: blue and dim with depth, red first,
	// and to an eye that is under too, lost in the water with distance.
	float sunk = (vWorld.y < uCalm * .82 ? swell(vWorld.xz, 1.).x : -1e3) - vWorld.y;
	if (sunk > 0.) {
		float deep = sunk * mix(.42, 1., uUnder);
		col *= mix(vec3(1.), vec3(.4, .8, .96), 1. - exp(-deep * .22)) * exp(-deep * .035) * (1. + .75 * uUnder * smoothstep(.3, 2.5, deep));
		if (uUnder > .5) col = mix(murk() * (.55 + .45 * exp(vWorld.y * .12)), col, exp(-length(vWorld - cameraPosition) * .028));
	}
	col = grade(haze(col, cameraPosition, vWorld));`
			: `if (uFlash > 0.) col = flashed(col);
	// The scene's tone curve, and its half step of dither against banding.
	col = pow(1. - exp(-col * 1.25), vec3(1. / 2.2)) + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;`
	}
	// A lamp or a flame shows as itself, whatever the hour.
	gl_FragColor = vec4(mix(col, mix(min(vTint, 1.), vec3(1., .8, .45), .3) * (1. - .7 * uDip), lamp), 1.);
}`;

/**
 * How a scene makes a body's material, so that the body is lit and shaded as the scene's own things are and casts a
 * shadow (`scene.shader`): the shaders, and the uniforms that are this one body's. Passed in place of a material.
 */
export type SkinMaker = (vertex: string, fragment: string, own: Record<string, THREE.IUniform>) => THREE.ShaderMaterial;

/** The scene's light at a moment, as `lightAt` gives it: only these three are read. */
export interface RigSky {
	sun: Tint;
	zenith: Tint;
	horizon: Tint;
}
const DAY: RigSky = { sun: [2.5, 2.4, 2.2], zenith: [0.07, 0.22, 0.52], horizon: [0.56, 0.72, 0.88] };
const DARK_SKY: RigSky = { sun: [0.3, 0.37, 0.55], zenith: [0.03, 0.05, 0.12], horizon: [0.08, 0.11, 0.2] };

/** How many joints a figure's parts hang from: the pelvis, the spine, the neck, and each side's shoulder, elbow, hip, knee and foot. */
const JOINTS = 13;
/** How many parts the hand before the eyes is made of, each placed by its own matrix: two sleeves and two upper arms, the palm, two bones to each finger and the thumb. */
const HAND_PARTS = 15;

/**
 * A body's or a hand's own material. `joints` above 0 also makes its twin for a figure drawn in one call (`asOne`),
 * which shares every uniform with it and has the joints' matrices besides.
 */
const makeSkin = (front: boolean, lit?: SkinMaker, joints = 0) => {
	const placed = joints ? { uJoints: { value: Array.from({ length: joints }, () => new THREE.Matrix4()) } } : null;
	const own = {
		uDip: { value: 0 },
		uSoak: { value: 0 },
		uGlow: { value: new THREE.Vector4(0, 0, 0, 0) },
		uForm: { value: front ? 1 : 0 },
		...placed,
	};
	let uniforms: Record<string, THREE.IUniform> | undefined;
	const make = (vertex: string) =>
		lit
			? lit(vertex, fragmentOf(true, front), own)
			: new THREE.ShaderMaterial({
					uniforms: (uniforms ??= {
						uSun: { value: new THREE.Vector3(0.45, 0.7, 0.4).normalize() },
						uSunCol: { value: new THREE.Vector3(...DAY.sun) },
						uZenith: { value: new THREE.Vector3(...DAY.zenith) },
						uHorizon: { value: new THREE.Vector3(...DAY.horizon) },
						uNight: { value: 0 },
						...own,
						// The scene's flames, lamps and lightning: the same uniforms, shared.
						...lightUniforms,
					}),
					vertexShader: vertex,
					fragmentShader: fragmentOf(false, front),
					side: THREE.DoubleSide,
				});
	const material = make(VERTEX(front));
	const whole = joints ? make(VERTEX(front, joints)) : null;
	// The hand before the eyes goes with them, and is drawn in front of everything: it casts nothing.
	if (front) for (const one of [material, whole]) delete one?.userData.depth;
	const set = (name: string, [r, g, b]: Tint) => (material.uniforms[name] as THREE.IUniform<THREE.Vector3>).value.set(r, g, b);
	return {
		material,
		/** The twin for a figure drawn in one call, and the joints' matrices it is drawn by; null unless `joints` was asked for. */
		whole: whole && placed ? { material: whole, joints: placed.uJoints.value } : null,
		light(night: number, sun?: THREE.Vector3, sky?: RigSky) {
			// The scene lights its own.
			if (lit) return;
			(material.uniforms.uNight as THREE.IUniform<number>).value = night;
			if (sun) (material.uniforms.uSun as THREE.IUniform<THREE.Vector3>).value.copy(sun).normalize();
			set("uSunCol", sky?.sun ?? mix(DAY.sun, DARK_SKY.sun, night));
			set("uZenith", sky?.zenith ?? mix(DAY.zenith, DARK_SKY.zenith, night));
			set("uHorizon", sky?.horizon ?? mix(DAY.horizon, DARK_SKY.horizon, night));
		},
		under: (amount: number) => (own.uDip.value = amount),
		soak: (amount: number) => (own.uSoak.value = amount),
		glow: (at: THREE.Vector3, strength: number) => own.uGlow.value.set(at.x, at.y, at.z, strength),
		dispose() {
			for (const one of [material, whole]) {
				(one?.userData.depth as THREE.Material | undefined)?.dispose();
				one?.dispose();
			}
		},
	};
};

/**
 * A figure drawn in one call instead of one a part (fourteen or so, in each of the picture and the sun's view): the
 * geometry of every part under `figure` merged, each corner marked with the joint its part hangs from, and the joints'
 * places in the world handed to the shader (`VERTEX` with joints) each time it is drawn. The parts stay where they
 * hang, out of every view (on no layer), as what the figure is made of: which of them is `visible` is which of them
 * the one draw shows; call `shown` when that changes. What is added under the figure later (what the hand holds)
 * is drawn as itself. `each`: every part is placed by its own matrix rather than its joint's, for parts that are
 * moved themselves (the hand's upper arm is stretched to the shoulder).
 */
const asOne = (figure: THREE.Object3D, whole: { material: THREE.ShaderMaterial; joints: THREE.Matrix4[] }, each = false) => {
	const parts: THREE.Mesh[] = [];
	figure.traverse((node) => {
		if ((node as Partial<THREE.Mesh>).isMesh === true) parts.push(node as THREE.Mesh);
	});
	const count = parts.reduce((sum, part) => sum + part.geometry.getAttribute("position").count, 0);
	const [position, normal, tint, joint] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count)];
	const joints: THREE.Object3D[] = [];
	const ranges: number[] = [];
	const [at, normals] = [new THREE.Vector3(), new THREE.Matrix3()];
	let from = 0;
	for (const part of parts) {
		const host = each ? part : (part.parent as THREE.Object3D);
		const n = joints.includes(host) ? joints.indexOf(host) : joints.push(host) - 1;
		// A part hangs from its joint as it is; were one ever set off from it, that is put into its corners here.
		const off = each ? new THREE.Matrix4() : (part.updateMatrix(), part.matrix);
		normals.getNormalMatrix(off);
		const [p, q, t] = ["position", "normal", "aTint"].map((name) => part.geometry.getAttribute(name)) as THREE.BufferAttribute[];
		const size = (p as THREE.BufferAttribute).count;
		for (let v = 0; v < size; v++) {
			at.fromBufferAttribute(p as THREE.BufferAttribute, v).applyMatrix4(off).toArray(position, (from + v) * 3);
			at.fromBufferAttribute(q as THREE.BufferAttribute, v).applyMatrix3(normals).normalize().toArray(normal, (from + v) * 3);
			at.fromBufferAttribute(t as THREE.BufferAttribute, v).toArray(tint, (from + v) * 3);
		}
		joint.fill(n, from, from + size);
		ranges.push(from, size);
		from += size;
		part.layers.disableAll();
	}
	if (joints.length > whole.joints.length) throw new Error(`A figure hangs from ${joints.length} joints, not ${whole.joints.length}`);
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
	geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
	geometry.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	geometry.setAttribute("aJoint", new THREE.BufferAttribute(joint, 1));
	const index = new THREE.BufferAttribute(count > 65535 ? new Uint32Array(count) : new Uint16Array(count), 1);
	geometry.setIndex(index);
	const mesh = new THREE.Mesh(geometry, whole.material);
	mesh.frustumCulled = false;
	mesh.userData.asOne = true;
	// Placed at the moment it is drawn (for the picture and again for the sun's view), when every matrix is up to date.
	mesh.onBeforeRender = (_renderer, _scene, _camera, _geometry, worn) => {
		joints.forEach((host, n) => (whole.joints[n] as THREE.Matrix4).copy(host.matrixWorld));
		(worn as THREE.ShaderMaterial).uniformsNeedUpdate = true;
	};
	(figure.parent ?? figure).add(mesh);
	/** Which parts were showing when the draw was last laid out (1 each), and whether it has been. */
	const was = new Uint8Array(parts.length);
	let laid = false;
	return {
		mesh,
		/** Draws the parts that are `visible` now, and only those. Nothing is sent to the GPU unless that has changed (gear is put on every frame). */
		shown() {
			let changed = !laid;
			parts.forEach((part, k) => {
				if (was[k] === (part.visible ? 1 : 0)) return;
				was[k] = part.visible ? 1 : 0;
				changed = true;
			});
			if (!changed) return;
			laid = true;
			const list = index.array as Uint16Array | Uint32Array;
			let n = 0;
			parts.forEach((part, k) => {
				if (!part.visible) return;
				const [start, size] = [ranges[k * 2] as number, ranges[k * 2 + 1] as number];
				for (let v = start; v < start + size; v++) list[n++] = v;
			});
			geometry.setDrawRange(0, n);
			index.needsUpdate = true;
		},
		dispose: () => geometry.dispose(),
	};
};

const meshOf = (parts: Part[], material: THREE.Material) => {
	const mesh = new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), material);
	mesh.frustumCulled = false;
	return mesh;
};
const jointAt = (parent: THREE.Object3D, x: number, y: number, z: number, ...children: THREE.Object3D[]) => {
	const node = new THREE.Group();
	node.position.set(x, y, z);
	if (children.length) node.add(...children);
	parent.add(node);
	return node;
};
/** A flame that flickers: tall and narrow by turns, never the same twice running. */
const flicker = (mesh: THREE.Object3D, time: number, size: number) => {
	const a = Math.sin(time * 17.3) * 0.5 + Math.sin(time * 29.1 + 1.3) * 0.3 + Math.sin(time * 7.7 + 0.4) * 0.2;
	mesh.scale.set(size * (1 - 0.12 * a), size * (1 + 0.24 * a), size * (1 - 0.12 * a));
	mesh.rotation.set(0.08 * Math.sin(time * 11.1), time * 3.1, 0.08 * Math.sin(time * 13.7 + 2));
	return 0.85 + 0.15 * a;
};

// ---------------------------------------------------------------------------------------------------------------
// The body
// ---------------------------------------------------------------------------------------------------------------

const { ankle: ANKLE, shin: SHIN, thigh: THIGH, upper: UPPER, fore: FORE } = FRAME;
/** The hips' joint above the ground, standing straight. */
const STAND = ANKLE + SHIN + THIGH - FRAME.hipY;

/**
 * How a build is drawn against the colonist as they have always been ("plain"): its size overall, how far apart the
 * shoulders and the hips' joints are set, and the cut of the clothes over them, let out or taken in across the chest,
 * the waist and the hips. A woman is a little shorter, narrower at the shoulder and wider at the hip; a man broader
 * across the shoulders. Only the width of the frame changes: the limbs keep their lengths, so every gait plants its
 * feet and hands where it always has.
 */
const BUILDS: Record<Build | "plain", { size: number; shoulder: number; stance: number; chest: number; waist: number; hip: number; bust: boolean }> = {
	plain: { size: 1, shoulder: 1, stance: 1, chest: 1, waist: 1, hip: 1, bust: false },
	male: { size: 1, shoulder: 1.05, stance: 1, chest: 1.07, waist: 1.02, hip: 1, bust: false },
	female: { size: 0.95, shoulder: 0.94, stance: 1.08, chest: 0.92, waist: 0.88, hip: 1.12, bust: true },
};
/** The cut of a body's clothes, and the colour of its trousers. */
interface Cut {
	chest: number;
	waist: number;
	hip: number;
	bust: boolean;
	trousers: Rgb;
}
const PLAIN: Cut = { ...BUILDS.plain, trousers: TROUSERS };
/** Lets a part out or takes it in across (x), by how high up it each point is. */
const across = (part: Part, by: (y: number) => number) => {
	const at = part.getAttribute("position");
	for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) * by(at.getY(i)));
	part.computeVertexNormals();
	return part;
};

/** What a body wears, by joint: once in its clothes and once in a wetsuit. */
const dressed = (tint: Rgb, suit: boolean, SKIN: Rgb, cut: Cut = PLAIN): Record<"pelvis" | "torso" | "head" | "upper" | "fore" | "thigh" | "shin" | "foot", Part[]> => {
	const cloth = suit ? NEOPRENE : tint;
	const legs = suit ? NEOPRENE : cut.trousers;
	/** A wetsuit carries its owner's colour in a panel down each side. */
	const striped = (base: Rgb, half: number) => (x: number): Rgb => (suit && Math.abs(x) > half ? tint : base);
	const torso = spun(
		[
			[0.0178, -0.001],
			[0.0192, 0.004],
			[0.0186, 0.013],
			[0.0208, 0.026],
			[0.0214, 0.034],
			[0.0168, 0.0395],
			[0.0072, 0.0418],
			[0, 0.0418],
		],
		8,
		1,
		0.64,
	);
	// The jacket follows the build: from the hips, in at the waist, out (or in) across the chest.
	if (cut.chest !== 1 || cut.waist !== 1 || cut.hip !== 1) across(torso, (y) => (y < 0.013 ? cut.hip + (cut.waist - cut.hip) * smooth(0.002, 0.013, y) : cut.waist + (cut.chest - cut.waist) * smooth(0.013, 0.028, y)));
	return {
		pelvis: [
			tinted(
				spun(
					[
						[0, -0.0085],
						[0.012, -0.008],
						[0.0186, -0.003],
						[0.0192, 0.004],
						[0.018, 0.0085],
						[0, 0.0085],
					],
					8,
					cut.hip,
					0.64,
				),
				striped(legs, 0.015 * cut.hip),
			),
			...(suit ? [] : [p(spun([[0.0196, 0.0055], [0.0196, 0.009]], 8, cut.hip, 0.64), LEATHER), p(box(0.005, 0.0042, 0.002, 0, 0.0072, 0.0126), BRASS)]),
		],
		torso: [
			tinted(torso, (x, y, z) => (suit ? (Math.abs(x) > 0.015 * cut.waist && y < 0.034 ? tint : NEOPRENE) : y < 0.0035 ? shade(tint, 0.78) : z > 0.0118 && Math.abs(x) < 0.0016 && y < 0.037 ? shade(tint, 0.55) : tint)),
			// A woman's bust, under the jacket or the suit.
			...(cut.bust ? [-1, 1].map((side) => p(blob(0.0056, side * 0.0068, 0.0245, 0.0104, [1, 0.86, 0.78], 6, 4), cloth)) : []),
			// A collar standing round the neck, and a pocket on the chest (only the lower one where there is a bust).
			...(suit
				? [p(post(0.0068, 0.004, 0, 0.0415, 0, 8), shade(NEOPRENE, 1.6))]
				: [p(taper(0.0082, 0.0074, 0.005, 0, 0.0425, 0, 8), shade(tint, 0.78)), ...(cut.bust ? [] : [p(box(0.008, 0.006, 0.0012, -0.0095 * cut.chest, 0.027, 0.0132), shade(tint, 0.82))]), p(box(0.008, 0.006, 0.0012, 0.0095 * cut.waist, 0.012, 0.012), shade(tint, 0.82))]),
		],
		head: [
			p(post(0.0052, 0.009, 0, 0.0035, 0, 6), SKIN),
			p(blob(FRAME.skull, 0, FRAME.head, 0, [0.96, 1, 0.98], 8, 6), SKIN),
			// Eyes: a white with a dark pupil set in it; brows over them; a mouth.
			...[-1, 1].flatMap((side) => [
				p(box(0.0046, 0.0052, 0.002, side * 0.0062, FRAME.head + 0.0018, 0.0149), [0.96, 0.96, 0.94]),
				p(box(0.0026, 0.0036, 0.002, side * 0.0058, FRAME.head + 0.0014, 0.0156), EYE),
				p(box(0.005, 0.0012, 0.002, side * 0.0062, FRAME.head + 0.0054, 0.0152), shade(SKIN, 0.55)),
			]),
			p(box(0.0052, 0.0012, 0.002, 0, FRAME.head - 0.0068, 0.0143), shade(SKIN, 0.5)),
			p(box(0.003, 0.004, 0.003, 0, FRAME.head - 0.0022, 0.016), shade(SKIN, 0.9)),
			...[-1, 1].map((side) => p(blob(0.0034, side * 0.0158, FRAME.head, 0.0005, [0.6, 1, 0.9], 5, 3), shade(SKIN, 0.94))),
		],
		upper: [p(blob(0.0074, 0, 0, 0, [1, 1, 1], 6, 4), cloth), tinted(taper(0.0068, 0.0058, UPPER, 0, -UPPER / 2, 0, 6), striped(cloth, 0.0045)), p(blob(0.006, 0, -UPPER, 0, [1, 1, 1], 6, 4), cloth)],
		fore: [
			tinted(taper(0.0058, 0.005, FORE * 0.84, 0, -FORE * 0.42, 0, 6), striped(cloth, 0.004)),
			p(post(0.0055, 0.003, 0, -FORE * 0.84, 0, 6), suit ? shade(NEOPRENE, 1.6) : shade(tint, 0.78)),
			// The hand: a mitt, and a thumb forward of it.
			p(blob(0.0055, 0, -FORE - 0.0022, 0.0004, [0.78, 1.15, 1], 6, 4), SKIN),
			p(blob(0.0023, 0, -FORE - 0.0008, 0.0046, [1, 1.2, 1], 5, 3), SKIN),
		],
		thigh: [p(blob(0.009, 0, 0, 0, [1, 1, 1], 6, 4), legs), tinted(taper(0.0088, 0.0073, THIGH, 0, -THIGH / 2, 0, 6), striped(legs, 0.006)), p(blob(0.0074, 0, -THIGH, 0, [1, 1, 1], 6, 4), legs)],
		shin: [tinted(taper(0.0073, 0.0058, SHIN, 0, -SHIN / 2, 0, 6), striped(legs, 0.005))],
		foot: suit
			? [p(blob(0.006, 0, 0, 0, [1, 1, 1], 6, 4), SOLE), p(box(0.0118, 0.007, 0.02, 0, -0.0055, 0.0035), SOLE), p(blob(0.0062, 0, -0.0057, 0.0135, [0.95, 0.58, 1], 6, 4), SOLE)]
			: [
					p(blob(0.006, 0, 0, 0, [1, 1, 1], 6, 4), cut.trousers),
					p(box(0.0124, 0.0064, 0.021, 0, -0.0044, 0.0035), SHOE),
					p(blob(0.0064, 0, -0.005, 0.0138, [0.96, 0.6, 1], 6, 4), SHOE),
					p(box(0.013, 0.002, 0.0255, 0, -0.008, 0.0048), SOLE),
				],
	};
};
/** What goes on the head when nothing harder does: the cap, with its band and peak, or a wetsuit's hood. */
const capParts = (tint: Rgb, HAIR: Rgb, long: boolean): Part[] => [
	// Hair under the cap: cropped at the nape, or gathered into a tail.
	...(long ? [p(blob(0.0062, 0, FRAME.head - 0.004, -0.0165, [1, 1, 0.8], 6, 4), HAIR), p(blob(0.0048, 0, FRAME.head - 0.0135, -0.0185, [0.9, 1.7, 0.8], 6, 4), HAIR)] : []),
	p(arc(0.0166, 0.011, Math.PI / 2 + 0.25, Math.PI - 0.5, 0, FRAME.head - 0.003, 0, 5), HAIR),
	p(taper(0.0152, 0.0172, 0.0092, 0, FRAME.head + 0.0122, 0, 8), tint),
	p(post(0.0152, 0.0012, 0, FRAME.head + 0.0172, 0, 8), tint),
	p(post(0.0175, 0.003, 0, FRAME.head + 0.0085, 0, 8), shade(tint, 0.76)),
	p(box(0.021, 0.0024, 0.012, 0, FRAME.head + 0.0082, 0.0215), shade(tint, 0.9)),
	p(blob(0.0026, 0, FRAME.head + 0.0178, 0, [1, 0.6, 1], 5, 3), shade(tint, 0.76)),
];
const hoodParts = (): Part[] => [
	// A little larger than the head and set back on it, so the face stands clear of its edge.
	p(blob(FRAME.skull + 0.001, 0, FRAME.head + 0.0004, -0.0034, [1, 1.02, 1], 8, 6), NEOPRENE),
	p(post(0.0074, 0.006, 0, 0.003, -0.0005, 6), NEOPRENE),
];
/**
 * Hair as a shell over the skull, `r` round the head's middle (raised `y` and set back `z` from it): from the crown
 * down to `front` at the brow and `back` at the nape, in radians from the crown, and between the two over the ears.
 */
const scalp = (r: number, front: number, back: number, y: number, z: number, around = 12, up = 5) => {
	const at: number[] = [];
	const index: number[] = [];
	for (let j = 0; j <= up; j++) {
		for (let i = 0; i <= around; i++) {
			const phi = (i / around) * Math.PI * 2;
			const theta = (j / up) * (front + ((back - front) * (1 - Math.sin(phi))) / 2);
			at.push(-r * Math.cos(phi) * Math.sin(theta), r * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta));
		}
	}
	for (let j = 0; j < up; j++) {
		for (let i = 0; i < around; i++) {
			const [a, b] = [j * (around + 1) + i, (j + 1) * (around + 1) + i];
			index.push(a, b, a + 1, b, b + 1, a + 1);
		}
	}
	const shell = new THREE.BufferGeometry();
	shell.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	shell.setIndex(index);
	shell.computeVertexNormals();
	return shell.translate(0, FRAME.head + y, z);
};
const PI = Math.PI;
const SKULL = FRAME.skull;
/**
 * Each head of hair but the cap, in the head's frame (origin the neck joint, face toward +z). Each reads from above as
 * its own shape: a tuft on top, a tight crop, a knot at the crown, a sheet down the back, a rope down the back, a
 * round mop, a bare crown. `tie` is the jacket's colour, for what holds a braid.
 */
const HAIRDOS: Record<Exclude<Look["hair"], "cap">, (hair: Rgb, tie: Rgb) => Part[]> = {
	short: (hair) => [p(scalp(SKULL * 1.1, 0.32 * PI, 0.64 * PI, 0.0006, -0.0008), hair), p(blob(0.0066, 0, FRAME.head + 0.0148, 0.007, [1.5, 0.7, 1.1], 6, 4), hair)],
	crop: (hair) => [p(scalp(SKULL * 1.06, 0.28 * PI, 0.55 * PI, 0.0004, -0.0004), hair)],
	bun: (hair) => [p(scalp(SKULL * 1.07, 0.3 * PI, 0.6 * PI, 0.0006, -0.0006), hair), p(blob(0.0074, 0, FRAME.head + 0.0135, -0.0098, [1, 0.92, 1], 7, 5), hair)],
	long: (hair) => [
		p(scalp(SKULL * 1.07, 0.3 * PI, 0.66 * PI, 0.0006, -0.0006), hair),
		// Down the back to between the shoulder blades, and a lock each side of the face to below the chin.
		p(blob(0.0122, 0, FRAME.head - 0.013, -0.0158, [1.15, 2.1, 0.42], 8, 5), hair),
		...[-1, 1].map((side) => p(blob(0.0046, side * 0.0152, FRAME.head - 0.006, -0.0025, [0.85, 2.5, 1.35], 6, 4), hair)),
	],
	braid: (hair, tie) => [
		p(scalp(SKULL * 1.07, 0.3 * PI, 0.6 * PI, 0.0006, -0.0006), hair),
		...[0, 1, 2, 3, 4].map((k) => p(blob(0.0034 - k * 0.0002, (k % 2 ? 1 : -1) * 0.0007, FRAME.head - 0.008 - k * 0.0062, -0.0182 + k * 0.0004, [1, 1.25, 1], 6, 4), hair)),
		p(blob(0.0024, 0, FRAME.head - 0.038, -0.0162, [1, 0.8, 1], 6, 4), tie),
		p(blob(0.0026, 0, FRAME.head - 0.0425, -0.0158, [1, 1.4, 1], 6, 4), hair),
	],
	curls: (hair) => [
		p(scalp(SKULL * 1.07, 0.34 * PI, 0.62 * PI, 0.0006, -0.0006), hair),
		...(
			[
				[0, 0.0148, -0.002],
				[0, 0.01, -0.012],
				[0.0135, 0.009, -0.004],
				[-0.0135, 0.009, -0.004],
				[0.0145, 0.001, -0.009],
				[-0.0145, 0.001, -0.009],
				[0.007, -0.002, -0.0155],
				[-0.007, -0.002, -0.0155],
				[0.0075, 0.0128, 0.0068],
				[-0.0075, 0.0128, 0.0068],
			] as const
		).map(([x, y, z]) => p(blob(0.0068, x, FRAME.head + y, z, [1, 1, 1], 7, 5), hair)),
	],
	// What is left round the back, above the ears.
	bald: (hair) => [p(arc(SKULL + 0.0009, 0.0055, PI / 2 + 0.15, PI - 0.3, 0, FRAME.head + 0.0015, -0.0003, 7, SKULL), hair)],
};
/** A full beard round the jaw from below the mouth, and a moustache over it. */
const beardParts = (hair: Rgb): Part[] => [
	p(new THREE.SphereGeometry(SKULL + 0.0008, 10, 4, PI / 2 - 1.2, 2.4, 0.64 * PI, 0.3 * PI).scale(1, 1.1, 1.08).translate(0, FRAME.head, 0.0002), hair),
	p(box(0.0088, 0.0017, 0.0024, 0, FRAME.head - 0.0054, 0.0156), hair),
];

/** Every angle a pose holds. Arms: swung forward, held out, turned about their own length, bent. Legs: thigh forward, out, knee, ankle. */
const REST = {
	px: 0, py: STAND, pz: 0, pitch: 0, yaw: 0, roll: 0,
	lean: 0, twist: 0, side: 0, nod: 0, turn: 0, tilt: 0,
	aL: 0, oL: 0.1, wL: 0, eL: 0.15, aR: 0, oR: 0.1, wR: 0, eR: 0.15,
	tL: 0, bL: 0.03, kL: 0, fL: 0, tR: 0, bR: 0.03, kR: 0, fR: 0,
};
type Pose = typeof REST;
type Key = keyof Pose;
const KEYS = Object.keys(REST) as Key[];
/** Angles that go right round: these ease the short way. */
const ROUND = new Set<Key>(["aL", "aR", "wL", "wR"]);
const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const frac = (v: number) => v - Math.floor(v);
const TAU = Math.PI * 2;
const bump = (lo: number, hi: number, v: number) => smooth(lo, (lo + hi) / 2, v) * (1 - smooth((lo + hi) / 2, hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Strides a second at a speed: a walk's and a run's legs keep time with the ground as far as legs can. */
const cadence = (gait: Gait, speed: number) => {
	if (gait === "walk") return Math.min(Math.max(speed / 0.2, 1.3), 2.5);
	if (gait === "run") return Math.min(Math.max(speed / 0.26, 2.4), 3.2);
	if (gait === "swim") return Math.min(Math.max(speed / 0.35, 0.75), 1.5);
	if (gait === "dive") return Math.min(Math.max(speed / 0.4, 0.55), 1.1);
	if (gait === "climb") return speed < 0.01 ? 0 : Math.min(Math.max(speed / 0.068, 0.9), 2.4);
	if (gait === "tread") return 1.1;
	return 0;
};

/** Sets a leg's thigh, knee and ankle so its foot stands at `z` ahead of the hips and `y` off the ground, the sole tipped by `tip` (toes down positive). */
const plant = (pose: Pose, side: "L" | "R", z: number, y: number, tip = 0) => {
	const rise = Math.max(0, Math.sin(tip)) * 0.014 + Math.max(0, Math.sin(-tip)) * 0.006;
	const [dz, dy] = [z - pose.pz, y + rise + ANKLE - (pose.py + FRAME.hipY)];
	const far = Math.min(Math.max(Math.hypot(dz, dy), 0.012), THIGH + SHIN - 1e-4);
	const knee = Math.PI - Math.acos(Math.min(1, Math.max(-1, (THIGH * THIGH + SHIN * SHIN - far * far) / (2 * THIGH * SHIN))));
	const thigh = Math.atan2(dz, -dy) + Math.acos(Math.min(1, Math.max(-1, (THIGH * THIGH + far * far - SHIN * SHIN) / (2 * THIGH * far))));
	pose[`t${side}`] = thigh;
	pose[`k${side}`] = knee;
	pose[`f${side}`] = thigh - knee + tip;
};

const scratch = { m: new THREE.Matrix4(), n: new THREE.Matrix4(), e: new THREE.Euler(), q: new THREE.Quaternion(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3() };
/**
 * Sets an arm's shoulder and elbow so its hand comes to a point given in the body's own frame (the group's), with
 * the elbow carried toward `pole` (given in the chest's frame). Uses the pose's hips and spine as they stand, and
 * the shoulders as far out as the build sets them.
 */
const reach = (pose: Pose, side: "L" | "R", target: THREE.Vector3, pole: readonly [number, number, number], shoulderX: number = FRAME.shoulderX) => {
	const s = side === "L" ? 1 : -1;
	const { m, n, e, q, a, b, c, d, x, y, z } = scratch;
	// The chest's frame, from the hips' and the spine's.
	m.makeRotationFromEuler(e.set(pose.pitch, pose.yaw, pose.roll, "XYZ")).setPosition(pose.px, pose.py, pose.pz);
	n.makeRotationFromEuler(e.set(pose.lean, pose.twist, pose.side, "XYZ")).setPosition(0, FRAME.waist, 0);
	m.multiply(n).invert();
	a.copy(target).applyMatrix4(m).sub(b.set(s * shoulderX, FRAME.shoulderY, 0));
	const hand = FORE + 0.003;
	const far = Math.min(Math.max(a.length(), 0.008), UPPER + hand - 1e-4);
	a.normalize();
	const bend = Math.PI - Math.acos(Math.min(1, Math.max(-1, (UPPER * UPPER + hand * hand - far * far) / (2 * UPPER * hand))));
	const off = Math.acos(Math.min(1, Math.max(-1, (UPPER * UPPER + far * far - hand * hand) / (2 * UPPER * far))));
	// The upper arm leaves the line to the hand on the pole's side of it.
	c.set(...pole);
	c.addScaledVector(a, -c.dot(a)).normalize();
	b.copy(a).multiplyScalar(Math.cos(off)).addScaledVector(c, Math.sin(off));
	d.copy(a).multiplyScalar(far).addScaledVector(b, -UPPER).normalize();
	y.copy(b).negate();
	z.copy(d).addScaledVector(b, -Math.cos(bend));
	if (z.lengthSq() < 1e-6) z.copy(c).negate();
	z.addScaledVector(y, -z.dot(y)).normalize();
	x.crossVectors(y, z);
	e.setFromQuaternion(q.setFromRotationMatrix(n.makeBasis(x, y, z)), "XZY");
	pose[`a${side}`] = -e.x;
	pose[`w${side}`] = e.y;
	pose[`o${side}`] = s * e.z;
	pose[`e${side}`] = bend;
};

/** A figure at the helm: see `steer` on the body. */
export interface HelmHold {
	seated: boolean;
	feet: number;
	left: THREE.Vector3 | null;
	right: THREE.Vector3 | null;
}
const reachTo = new THREE.Vector3();
/** A pose put at the helm: sitting up on a seat with the feet down on the sole, or standing; the hands on the control. */
const atHelm = (pose: Pose, helm: HelmHold, time: number, k: number) => {
	if (helm.seated) {
		Object.assign(pose, { py: 0.0105, pz: 0, pitch: -0.05, lean: 0.14 + 0.01 * Math.sin(time * 1.7), side: 0, twist: 0, nod: 0.06, turn: 0.08 * Math.sin(time * 0.3) });
		plant(pose, "L", 0.03, Math.min(-0.004, helm.feet * k));
		plant(pose, "R", 0.03, Math.min(-0.004, helm.feet * k));
		pose.bL = pose.bR = 0.14;
	} else Object.assign(pose, { lean: 0.08, nod: 0.05, turn: 0.06 * Math.sin(time * 0.3) });
	// Elbows down and a little out.
	if (helm.left) reach(pose, "L", reachTo.copy(helm.left).multiplyScalar(k), [0.6, -1, -0.3]);
	if (helm.right) reach(pose, "R", reachTo.copy(helm.right).multiplyScalar(k), [-0.6, -1, -0.3]);
};

/**
 * Where a gait wants every joint at a moment: `phase` is its stride (radians), `shot` how far through a one-shot (0 to
 * 1). `form` is the build: a smaller one still puts its hands and feet on the ladder's rungs and the rail where they are.
 */
const want = (gait: Gait, time: number, phase: number, speed: number, shot: number, pitch: number, form = BUILDS.plain): Pose => {
	const pose: Pose = { ...REST };
	const [k, shoulderX] = [1 / form.size, FRAME.shoulderX * form.shoulder];
	const [s, c] = [Math.sin(phase), Math.cos(phase)];
	const breath = Math.sin(time * 1.7);
	const standing = () => {
		const shift = Math.sin(time * 0.45);
		Object.assign(pose, {
			py: STAND - 0.0012 - 0.0003 * breath,
			px: 0.0016 * shift,
			roll: 0.018 * shift,
			lean: 0.03 + 0.012 * breath,
			side: -0.018 * shift,
			nod: 0.02 - 0.01 * breath,
			turn: 0.3 * Math.sin(time * 0.31) * smooth(0.2, 0.9, Math.sin(time * 0.13 + 1)),
			tilt: 0.04 * Math.sin(time * 0.23),
			aL: 0.03 + 0.025 * Math.sin(time * 0.9),
			aR: 0.03 + 0.025 * Math.sin(time * 0.9 + 1.4),
			eL: 0.2 + 0.04 * breath,
			eR: 0.2 + 0.04 * Math.sin(time * 1.7 + 1),
		});
		plant(pose, "L", 0.001, 0);
		plant(pose, "R", 0.001, 0);
	};

	if (gait === "idle") standing();
	else if (gait === "walk" || gait === "run") {
		const run = gait === "run";
		// How much of a stride each foot spends on the ground, how far it reaches, how high it swings.
		const [stance, stride, lift] = run ? [0.36, 0.056, 0.019] : [0.6, 0.032 + 0.008 * Math.min(1, speed / 0.5), 0.0075];
		const mid = stance / 2;
		Object.assign(pose, {
			// Highest over the standing leg; a run leaves the ground between steps.
			py: run ? STAND - 0.0052 + 0.0048 * Math.cos(2 * (phase - (0.5 + stance) * 0.5 * TAU)) : STAND - 0.003 + 0.0013 * Math.cos(2 * (phase - mid * TAU)),
			px: (run ? 0.001 : 0.002) * Math.cos(phase - mid * TAU),
			roll: (run ? 0.03 : 0.035) * Math.cos(phase - mid * TAU),
			yaw: (run ? -0.16 : -0.1) * c,
			twist: (run ? 0.34 : 0.22) * c,
			lean: run ? 0.3 : 0.07,
			nod: run ? -0.2 : -0.03,
			turn: (run ? -0.14 : -0.1) * c,
			aL: (run ? 0.15 : 0.03) - (run ? 0.95 : 0.5) * c,
			aR: (run ? 0.15 : 0.03) + (run ? 0.95 : 0.5) * c,
			oL: 0.12,
			oR: 0.12,
			eL: run ? 1.45 - 0.3 * c : 0.32 + 0.28 * Math.max(0, -c),
			eR: run ? 1.45 + 0.3 * c : 0.32 + 0.28 * Math.max(0, c),
		});
		for (const side of ["L", "R"] as const) {
			const u = frac(phase / TAU + (side === "L" ? 0 : 0.5));
			if (u < stance) {
				// On the ground: the heel lands, the foot rolls flat, and the heel peels off as the body passes over.
				const v = u / stance;
				plant(pose, side, stride / 2 - stride * v, 0, v < 0.18 ? -0.3 * (1 - v / 0.18) : 0.62 * smooth(0.62, 1, v));
			} else {
				// Swinging through: the knee leads, the heel comes up behind (a long way, running), the toes lift for the landing.
				const v = (u - stance) / (1 - stance);
				const high = Math.sin(Math.PI * Math.min(1, v * (run ? 1.25 : 1.1))) ** (run ? 0.8 : 1);
				plant(pose, side, -stride / 2 + stride * smooth(0, 1, v) - (run ? 0.01 * bump(0, 0.6, v) : 0), lift * high + (run ? 0.004 : 0), lerp(0.62, -0.3, smooth(0.15, 0.95, v)) + (run ? 0.5 * bump(0, 0.7, v) : 0));
			}
		}
	} else if (gait === "swim") {
		// A front crawl: face down along the surface, rolling to each stroke, the legs fluttering three beats to an arm.
		const rock = Math.sin(phase + 0.4);
		Object.assign(pose, {
			pitch: Math.PI / 2 - 0.1,
			py: -0.0125 + 0.0012 * Math.sin(2 * phase),
			pz: -0.016,
			yaw: 0.2 * rock,
			twist: 0.26 * rock,
			lean: -0.06,
		});
		for (const side of ["L", "R"] as const) {
			const sign = side === "L" ? 1 : -1;
			const u = frac(phase / TAU + (side === "L" ? 0 : 0.5));
			// Entry and glide, the pull down under the body to the hip, then over the water back to the front.
			const pull = smooth(0.1, 0.55, u);
			const over = smooth(0.55, 1, u);
			pose[`a${side}`] = wrap(Math.PI - Math.PI * pull - Math.PI * over);
			pose[`e${side}`] = 0.95 * bump(0.12, 0.56, u) + 1.25 * bump(0.56, 0.98, u);
			pose[`o${side}`] = 0.06 + 0.5 * bump(0.55, 1, u);
			pose[`w${side}`] = -sign * (Math.PI / 2) * (1 + over) * (u < 0.1 ? smooth(0, 0.1, u) : 1);
			const beat = Math.sin(3 * phase + (side === "L" ? 0 : Math.PI));
			pose[`t${side}`] = 0.04 + 0.3 * beat;
			pose[`k${side}`] = 0.12 + 0.34 * Math.max(0, -Math.cos(3 * phase + (side === "L" ? 0 : Math.PI)));
			pose[`f${side}`] = 1.15;
			pose[`b${side}`] = 0.04;
		}
		// The face is in the water, looking ahead and down, and comes round to the right for air as that arm lifts over.
		const air = bump(0.5, 1.02, frac(phase / TAU + 0.5));
		Object.assign(pose, { nod: -0.42 + 0.2 * air, turn: -1.25 * air, tilt: -0.15 * air });
	} else if (gait === "tread") {
		// Upright in the water: the legs wind round under them, the forearms scull.
		Object.assign(pose, {
			py: -0.0485 + 0.0022 * Math.sin(time * 2.3),
			pitch: 0.14,
			lean: 0.02,
			nod: -0.16,
			turn: 0.2 * Math.sin(time * 0.37),
		});
		for (const side of ["L", "R"] as const) {
			const sign = side === "L" ? 1 : -1;
			const at = phase + (side === "L" ? 0 : Math.PI);
			pose[`t${side}`] = 0.55 + 0.32 * Math.sin(at);
			pose[`b${side}`] = 0.34 + 0.16 * Math.cos(at);
			pose[`k${side}`] = 0.95 + 0.5 * Math.cos(at + 0.7);
			pose[`f${side}`] = 0.5;
			pose[`o${side}`] = 0.72 + 0.08 * Math.sin(phase * 1.5);
			pose[`a${side}`] = 0.28;
			pose[`e${side}`] = 1.2 + 0.18 * Math.sin(phase * 3);
			pose[`w${side}`] = sign * 0.6 * Math.sin(phase * 1.5);
		}
	} else if (gait === "dive") {
		// Under water: a breaststroke. Glide with the arms ahead, sweep them back to the hips, then gather and kick.
		const u = frac(phase / TAU);
		const along = Math.PI / 2 - pitch + 0.05 * Math.sin(phase - 1);
		const sweep = smooth(0.05, 0.4, u);
		const gather = smooth(0.4, 0.62, u);
		const drawn = bump(0.3, 0.72, u) ** 0.8;
		Object.assign(pose, { pitch: along, py: -0.03 * Math.cos(along), pz: -0.03 * Math.sin(along), lean: -0.1 + 0.06 * drawn, nod: -0.5 + 0.12 * Math.sin(phase) });
		for (const side of ["L", "R"] as const) {
			pose[`a${side}`] = wrap(3.0 - 2.75 * sweep + 2.75 * gather + (gather > 0 ? 0 : 0));
			pose[`o${side}`] = 0.07 + 0.95 * bump(0.03, 0.42, u);
			pose[`e${side}`] = 0.45 * bump(0.08, 0.4, u) + 2.1 * bump(0.38, 0.64, u);
			pose[`w${side}`] = 0;
			pose[`t${side}`] = 0.02 + 1.0 * drawn;
			pose[`b${side}`] = 0.03 + 0.5 * drawn;
			pose[`k${side}`] = 0.05 + 1.7 * drawn;
			pose[`f${side}`] = 1.15 - 1.3 * drawn;
		}
	} else if (gait === "fall") {
		// In the air: arms thrown up and wheeling, legs running on nothing.
		Object.assign(pose, { pitch: 0.22, lean: 0.1, nod: -0.25, py: STAND });
		for (const side of ["L", "R"] as const) {
			const at = time * 9 + (side === "L" ? 0 : 2.2);
			pose[`a${side}`] = 2.3 + 0.45 * Math.sin(at);
			pose[`o${side}`] = 0.65 + 0.2 * Math.cos(at);
			pose[`e${side}`] = 0.55 + 0.25 * Math.sin(at + 1);
			pose[`t${side}`] = 0.4 + 0.35 * Math.sin(time * 8 + (side === "L" ? 0 : Math.PI));
			pose[`k${side}`] = 0.8 + 0.35 * Math.cos(time * 8 + (side === "L" ? 0 : Math.PI));
			pose[`f${side}`] = 0.5;
			pose[`b${side}`] = 0.12;
		}
	} else if (gait === "sleep") {
		// On their back: one hand on the belly, one knee a little up, the head fallen to one side, breathing slowly.
		const slow = Math.sin(time * 1.05);
		Object.assign(pose, {
			pitch: -Math.PI / 2,
			py: 0.0128 + 0.0004 * slow,
			pz: 0.006,
			lean: 0.015 * slow,
			nod: 0.1,
			turn: 0.5,
			tilt: 0.12,
			aL: 0.02, oL: 0.22, eL: 0.2, wL: 0,
			aR: 0.42, oR: 0.12, eR: 1.75, wR: Math.PI / 2,
			tL: 0.02, kL: 0.04, fL: 0.45, bL: 0.08,
			tR: 0.3, kR: 0.56, fR: 0.5, bR: 0.1,
		});
	} else if (gait === "sit") {
		// On the ground: knees up, forearms resting on them.
		const shift = Math.sin(time * 0.5);
		Object.assign(pose, {
			py: 0.0118,
			pitch: -0.12,
			lean: 0.42 + 0.015 * breath,
			nod: -0.22,
			turn: 0.25 * Math.sin(time * 0.29),
			side: 0.02 * shift,
			aL: 1.02, aR: 1.02, oL: 0.16, oR: 0.16, eL: 0.42 + 0.03 * breath, eR: 0.42 + 0.03 * breath,
			bL: 0.1, bR: 0.1,
		});
		plant(pose, "L", 0.036, 0);
		plant(pose, "R", 0.04, 0);
	} else if (gait === "climb") {
		// A ladder: the left hand and right foot go up together, then the others, the body close to the rungs.
		Object.assign(pose, { py: 0.057, pz: -0.016, pitch: 0.1, lean: 0.04, nod: -0.38, twist: 0.1 * s, roll: 0.03 * s, bL: 0.06, bR: 0.06 });
		for (const side of ["L", "R"] as const) {
			const sign = side === "L" ? 1 : -1;
			// A hand: holds its rung while the body rises past it, then lets go and goes up for the next.
			const hu = frac(phase / TAU + (side === "L" ? 0 : 0.5));
			const up = smooth(0.62, 0.98, hu);
			const hy = hu < 0.62 ? lerp(0.128, 0.094, hu / 0.62) : lerp(0.094, 0.128, up);
			reach(pose, side, scratch.d.set(sign * 0.019, hy, 0.022 - 0.008 * bump(0.62, 1, hu)).multiplyScalar(k).clone(), [sign * 0.9, -1, -0.4], shoulderX);
			// The foot opposite goes with it.
			const fu = frac(phase / TAU + (side === "L" ? 0.5 : 0));
			const step = smooth(0.62, 0.98, fu);
			const fy = fu < 0.62 ? lerp(0.034, 0, fu / 0.62) : lerp(0, 0.034, step);
			plant(pose, side, (0.011 - 0.006 * bump(0.62, 1, fu)) * k, fy * k, 0.15);
		}
	} else if (gait === "vault") {
		// Over a rail: a step and a crouch, the right hand down on the rail, both legs swung up and across to the left
		// of it with the body leaning over the hand, and a landing on bent knees.
		const t = shot;
		const over = smooth(0.14, 0.46, t) * (1 - smooth(0.56, 0.86, t));
		const crouch = bump(0, 0.3, t) * 0.012 + bump(0.72, 1.02, t) * 0.012 * (1 - smooth(0.9, 1, t));
		Object.assign(pose, {
			py: STAND - 0.0012 - crouch + 0.05 * over,
			px: 0.012 * over,
			roll: 1.1 * over,
			side: -0.62 * over,
			yaw: -0.45 * over,
			twist: 0.2 * over,
			lean: 0.12 + 0.3 * bump(0, 0.34, t) + 0.25 * bump(0.7, 1.05, t) * (1 - smooth(0.9, 1, t)),
			nod: -0.1,
			tilt: -0.42 * over,
			aL: 0.4 + 0.7 * over,
			oL: 0.2 + 1.2 * over,
			eL: 0.5,
		});
		// The legs: on the ground at each end, tucked and scissoring a little in between.
		const ground: Pose = { ...pose };
		const run = lerp(-0.012, 0.012, t);
		plant(ground, "L", run * (t < 0.5 ? 1 : -1), 0, t < 0.2 ? 0.3 * smooth(0.08, 0.2, t) : 0);
		plant(ground, "R", -run * (t < 0.5 ? 1 : -1), 0);
		for (const side of ["L", "R"] as const) {
			const lead = side === "L" ? 0.12 : -0.12;
			pose[`t${side}`] = lerp(ground[`t${side}`], 1.0 + lead + 0.3 * Math.sin(t * Math.PI), over);
			pose[`k${side}`] = lerp(ground[`k${side}`], 1.25 - lead, over);
			pose[`f${side}`] = lerp(ground[`f${side}`], 0.6, over);
			pose[`b${side}`] = lerp(0.03, side === "L" ? 0.12 : -0.05, over);
		}
		// The hand: out to the rail as it comes, on it while the body passes over, away behind as they land.
		const rail = scratch.d.set(-0.024, 0.078, 0.05 - 0.1 * t).multiplyScalar(k).clone();
		const held_ = smooth(0.06, 0.2, t) * (1 - smooth(0.74, 0.9, t));
		const loose: Pose = { ...pose, aR: 0.25, oR: 0.14, eR: 0.5, wR: 0 };
		reach(pose, "R", rail, [-0.7, -0.2, -1], shoulderX);
		for (const key of ["aR", "oR", "eR", "wR"] as const) pose[key] = lerp(loose[key], pose[key], held_);
	} else if (gait === "hurt") {
		// A flinch: the body jerks back and round, the head ducks away, the arms come up, the knees give.
		standing();
		const hit = smooth(0, 0.14, shot) * (1 - smooth(0.25, 1, shot));
		Object.assign(pose, {
			py: pose.py - 0.006 * hit,
			pz: -0.006 * hit,
			lean: pose.lean - 0.34 * hit,
			twist: 0.5 * hit,
			nod: pose.nod + 0.45 * hit,
			turn: pose.turn * (1 - hit) - 0.55 * hit,
			tilt: 0.2 * hit,
			aR: pose.aR + 1.25 * hit, eR: pose.eR + 1.75 * hit, oR: 0.1 + 0.25 * hit,
			aL: pose.aL + 0.8 * hit, eL: pose.eL + 1.45 * hit, oL: 0.1 + 0.3 * hit,
		});
		plant(pose, "L", 0.004 * hit, 0);
		plant(pose, "R", -0.008 * hit, 0);
	}
	return pose;
};

/** How the right arm carries each tool when the gait leaves it free to: the torch up and clear, the spear upright, a lamp held out. */
const CARRY: Partial<Record<ToolId, Partial<Pose>>> = {
	torch: { aR: 0.62, eR: 1.3, oR: 0.3, wR: 0 },
	spear: { aR: 0.12, eR: 1.42, oR: 0.2, wR: 0 },
	lamp: { aR: 0.5, eR: 0.55, oR: 0.24, wR: 0 },
	telescope: { aR: 0.34, eR: 0.95, oR: 0.16, wR: 0 },
};
/**
 * The telescope at the right eye: the right fist on the eyepiece's draw just before the face, the elbow out, and the
 * left hand under the barrel further along, steadying it; the head bent a little to it.
 */
const LOOKING: Partial<Pose> = { aR: 1.5, eR: 2.05, oR: 0.55, wR: 0.25, aL: 1.72, eL: 0.4, oL: -0.62, wL: -0.3, nod: 0.03, turn: -0.08 };
/** How large the telescope is in a hand seen from outside: a tool drawn to be read at arm's length through its holder's eyes is a good deal too large beside their head. */
const SCOPE_WORN = 0.42;
/** The telescope at the eye, as a turn of the fist from the figure's own frame: its +y (the objective) along the figure's +z, a little down. */
const SCOPE_AIM = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + 0.06, 0, 0));
const CARRIES: Partial<Record<Gait, number>> = { idle: 1, walk: 1, run: 0.75, sit: 0.8, hurt: 0.5 };

/**
 * A person. Without a `look`, the colonist (the default yellow) is always the same person and everyone else is whoever
 * their colour makes them. With one (`skins.ts`), the look decides everything, `tint` included: the build, the skin,
 * the hair and a beard, the jacket (and the cap and a wetsuit's panels in its colour) and the trousers.
 */
export function createBody(tint: [number, number, number] = [0.95, 0.72, 0.1], material?: THREE.Material | SkinMaker, look?: Look) {
	const own = material && typeof material !== "function" ? null : makeSkin(false, material, JOINTS);
	const skin = own ? own.material : (material as THREE.Material);
	const mesh = (parts: Part[]) => meshOf(parts, skin);
	const own_ = !look && tint[0] === 0.95 && tint[1] === 0.72 && tint[2] === 0.1;
	const complexion = look ? look.skin : own_ ? (SKINS[0] as Rgb) : (SKINS[Math.floor(lot(tint, 1) * SKINS.length)] as Rgb);
	const hair = look ? look.hairTint : own_ ? (HAIRS[0] as Rgb) : (HAIRS[Math.floor(lot(tint, 2) * HAIRS.length)] as Rgb);
	const long = look ? look.build === "female" : !own_ && lot(tint, 3) > 0.5;
	const coat: Rgb = look ? look.jacket : tint;
	const form = BUILDS[look ? look.build : "plain"];
	const cut: Cut = { ...form, trousers: look ? look.trousers : TROUSERS };
	const [clothes, suit] = [dressed(coat, false, complexion, cut), dressed(coat, true, complexion, cut)];
	/** A joint that wears either its clothes or its wetsuit. */
	const both: [THREE.Mesh, THREE.Mesh][] = [];
	const wearing = (part: keyof typeof clothes) => {
		const pair: [THREE.Mesh, THREE.Mesh] = [mesh(clothes[part]), mesh(suit[part])];
		pair[1].visible = false;
		both.push(pair);
		return pair;
	};

	const group = new THREE.Group();
	// The whole figure at its build's size, standing on the group's origin as before.
	const figure = jointAt(group, 0, 0, 0);
	figure.scale.setScalar(form.size);
	const pelvis = jointAt(figure, 0, STAND, 0, ...wearing("pelvis"));
	pelvis.rotation.order = "XYZ";
	const spine = jointAt(pelvis, 0, FRAME.waist, 0, ...wearing("torso"));
	const neck = jointAt(spine, 0, FRAME.neck, 0, mesh(clothes.head));
	// The cap, or a head of hair: whichever it is, a helmet or a wetsuit's hood goes on in its place.
	const cap = mesh(look && look.hair !== "cap" ? HAIRDOS[look.hair](hair, coat) : capParts(coat, hair, long));
	const hood = mesh(hoodParts());
	neck.add(cap, hood);
	if (look?.beard) neck.add(mesh(beardParts(hair)));

	const limb = (side: number) => {
		const shoulder = jointAt(spine, side * FRAME.shoulderX * form.shoulder, FRAME.shoulderY, 0, ...wearing("upper"));
		shoulder.rotation.order = "XZY";
		const elbow = jointAt(shoulder, 0, -UPPER, 0, ...wearing("fore"));
		const hip = jointAt(pelvis, side * FRAME.hipX * form.stance, FRAME.hipY, 0, ...wearing("thigh"));
		hip.rotation.order = "XZY";
		const knee = jointAt(hip, 0, -THIGH, 0, ...wearing("shin"));
		const foot = jointAt(knee, 0, -SHIN, 0, ...wearing("foot"));
		return { shoulder, elbow, hip, knee, foot };
	};
	const [L, R] = [limb(1), limb(-1)];

	// Gear: each piece hangs on the joint that wears it, out of sight until it is put on.
	const pieces: Record<GearId, THREE.Object3D[]> = {
		mask: [mesh(worn.mask())],
		fins: [mesh(worn.fins()), mesh(worn.fins())],
		tank: [mesh(worn.tank())],
		wetsuit: [],
		vest: [mesh(worn.vest()), mesh(worn.pauldron())],
		helmet: [mesh(worn.helmet())],
		greaves: [mesh(worn.greaves()), mesh(worn.greaves())],
		boots: [mesh(worn.boots()), mesh(worn.boots())],
	};
	neck.add(pieces.mask[0] as THREE.Object3D, pieces.helmet[0] as THREE.Object3D);
	spine.add(pieces.tank[0] as THREE.Object3D, pieces.vest[0] as THREE.Object3D);
	L.shoulder.add(pieces.vest[1] as THREE.Object3D);
	[L, R].forEach((side, n) => {
		side.foot.add(pieces.fins[n] as THREE.Object3D, pieces.boots[n] as THREE.Object3D);
		side.knee.add(pieces.greaves[n] as THREE.Object3D);
	});
	const on: Record<GearId, boolean> = { mask: false, fins: false, tank: false, wetsuit: false, vest: false, helmet: false, greaves: false, boots: false };
	const shoes = [L, R].map((side) => side.foot.children[0] as THREE.Object3D);
	const show = () => {
		for (const id of Object.keys(pieces) as GearId[]) for (const piece of pieces[id]) piece.visible = on[id];
		for (const [plain, wet] of both) {
			plain.visible = !on.wetsuit;
			wet.visible = on.wetsuit;
		}
		// A helmet takes the cap's place; a wetsuit's hood goes under either. Heavy boots go on instead of shoes.
		cap.visible = !on.helmet && !on.wetsuit;
		hood.visible = on.wetsuit;
		for (const shoe of shoes) shoe.visible = !on.wetsuit && !on.boots;
		// Fins go over bare feet or a suit's, not over boots.
		for (const piece of pieces.fins) piece.visible = on.fins;
		for (const piece of pieces.boots) piece.visible = on.boots && !on.fins;
		one?.shown();
	};
	// The figure is drawn in one call where its material is its own to make (see `asOne`); a material handed in draws it a part at a time.
	const one = own?.whole ? asOne(figure, own.whole) : null;
	show();

	// The right hand's grip, and what is in it.
	const grip = jointAt(R.elbow, 0, -FORE - 0.0028, 0.0012);
	const tools = new Map<ToolId, THREE.Mesh>();
	const fire = new THREE.Mesh(flame(), skin);
	fire.frustumCulled = false;
	fire.visible = false;
	grip.add(fire);
	let holding: ToolId | null = null;
	/** How far the telescope is raised to the eye (and drawn out), and how far it is asked to be; its draws that slide. */
	let [lifted, lift] = [0, 0];
	let draws: THREE.Mesh[] = [];
	const [aimNow, armNow] = [new THREE.Quaternion(), new THREE.Quaternion()];

	const now: Pose = { ...REST };
	const from: Pose = { ...REST };
	let [before, phase, blend, started, fresh] = [0, 0, 1, 0, true];
	let was: Gait = "idle";
	let under = 0;
	const lit = new THREE.Vector3();

	let steering: HelmHold | null = null;

	return {
		group,
		/** Standing height, cap and all. */
		height: 0.141 * form.size,
		/**
		 * At a boat's helm: standing (the group's origin under the feet) or sitting (under the seat of the trousers, the
		 * feet `feet` below it), with each hand on the control where it is held, in the group's frame; null lets go.
		 * Put a sitting figure's gait to "sit" and a standing one's to "idle".
		 */
		steer(helm: HelmHold | null) {
			steering = helm;
		},
		/**
		 * Works the joints for a moment of a gait: see the note at the top of this file for where each gait keeps the
		 * origin and how the one-shots are keyed. `speed` is over the ground or through the water, in world units a
		 * second; `pitch` tips a dive along its motion (radians, nose up positive).
		 */
		pose(time: number, gait: Gait, speed: number, pitch = 0) {
			const dt = Math.min(Math.max(time - before, 0), 0.1);
			before = time;
			if (gait !== was || fresh) {
				// Another gait: the joints run from where they are into it over a moment. One-shots start their clock.
				Object.assign(from, now);
				blend = fresh ? 1 : 0;
				started = time;
				// A stride picks up where the last one's legs were, near enough.
				if (!((was === "walk" && gait === "run") || (was === "run" && gait === "walk"))) phase = 0;
				was = gait;
			}
			fresh = false;
			phase += dt * cadence(gait, speed) * TAU;
			const shot = gait === "vault" ? Math.min((time - started) / VAULT_SECONDS, 1) : gait === "hurt" ? Math.min((time - started) / HURT_SECONDS, 1) : 0;
			const goal = want(gait, time, phase, speed, shot, pitch, form);
			if (steering) atHelm(goal, steering, time, 1 / form.size);
			// The free arm carries what it holds.
			const carry = holding ? CARRY[holding] : undefined;
			const carries = CARRIES[gait] ?? 0;
			if (carry && carries) for (const key of Object.keys(carry) as Key[]) goal[key] = lerp(goal[key], (carry[key] as number) + (key === "aR" ? 0.12 * (goal.aR - 0.03) : 0), carries);
			// A telescope is raised to the eye whatever the legs are doing, in the water too.
			const asked = holding === "telescope" ? lift : 0;
			lifted += Math.sign(asked - lifted) * Math.min(Math.abs(asked - lifted), dt / TELESCOPE.raise);
			if (lifted > 0) for (const key of Object.keys(LOOKING) as Key[]) goal[key] = lerp(goal[key], LOOKING[key] as number, raised(lifted));
			blend = Math.min(1, blend + dt / (gait === "hurt" || gait === "vault" ? 0.08 : 0.24));
			const ease = blend * blend * (3 - 2 * blend);
			for (const key of KEYS) now[key] = blend >= 1 ? goal[key] : ROUND.has(key) ? from[key] + wrap(goal[key] - from[key]) * ease : lerp(from[key], goal[key], ease);

			pelvis.position.set(now.px, now.py, now.pz);
			pelvis.rotation.set(now.pitch, now.yaw, now.roll);
			spine.rotation.set(now.lean, now.twist, now.side);
			neck.rotation.set(now.nod, now.turn, now.tilt);
			L.shoulder.rotation.set(-now.aL, now.wL, now.oL);
			R.shoulder.rotation.set(-now.aR, now.wR, -now.oR);
			L.elbow.rotation.x = -now.eL;
			R.elbow.rotation.x = -now.eR;
			L.hip.rotation.set(-now.tL, 0, now.bL);
			R.hip.rotation.set(-now.tR, 0, -now.bR);
			L.knee.rotation.x = now.kL;
			R.knee.rotation.x = now.kR;
			L.foot.rotation.x = now.fL;
			R.foot.rotation.x = now.fR;

			// What hangs from the fist hangs straight down; what stands in it points forward of the forearm.
			const hangs = holding ? HELD[holding].hangs : false;
			grip.rotation.set(hangs ? now.aR + now.eR - now.lean - now.pitch : Math.PI / 2, 0, hangs ? now.oR - now.side - now.roll : 0);
			if (holding === "telescope") {
				// Raised, it is turned in the fist to look where the figure faces, whatever the arm is doing; and drawn out.
				const up = raised(lifted);
				if (up > 0) {
					armNow.copy(pelvis.quaternion).multiply(spine.quaternion).multiply(R.shoulder.quaternion).multiply(R.elbow.quaternion).invert();
					grip.quaternion.slerp(aimNow.copy(armNow).multiply(SCOPE_AIM), up);
				}
				draws.forEach((one, n) => (one.position.y = (SCOPE.slides[n + 1] ?? 0) * up));
			}
			if (holding === "torch" || holding === "lamp") {
				const wet = gait === "dive" || (holding === "torch" && (gait === "swim" || gait === "tread"));
				fire.visible = holding === "torch" && !wet;
				const bright = holding === "torch" ? flicker(fire, time, 1) : 1;
				grip.updateWorldMatrix(true, false);
				own?.glow(lit.set(...(HELD[holding].light as [number, number, number])).applyMatrix4(grip.matrixWorld), wet ? 0 : bright);
			}
			// A body under the water loses its colour; one at the surface only as far as it is in.
			under += ((gait === "dive" ? 1 : 0) - under) * Math.min(1, dt * 6);
			own?.under(under * 0.8);
		},
		/** Puts a piece of gear on, or takes it off. */
		wear(id: GearId, worn_: boolean) {
			on[id] = worn_;
			show();
		},
		/** Puts a tool in the right hand; null empties it. */
		hold(id: ToolId | null) {
			for (const tool of tools.values()) tool.visible = false;
			holding = id;
			fire.visible = false;
			own?.glow(lit, 0);
			if (!id) return;
			let tool = tools.get(id);
			if (!tool) {
				// A telescope's eyepiece draw is in the fist; the middle draw and the barrel ride on it, to be drawn out.
				tool = new THREE.Mesh(id === "telescope" ? scopeDraws()[0] : held(id), skin);
				tool.frustumCulled = false;
				if (id === "telescope") {
					tool.scale.setScalar(SCOPE_WORN);
					draws = scopeDraws()
						.slice(1)
						.map((geometry) => {
							const draw = new THREE.Mesh(geometry, skin);
							draw.frustumCulled = false;
							tool?.add(draw);
							return draw;
						});
				}
				tools.set(id, tool);
				grip.add(tool);
			}
			tool.visible = true;
			if (HELD[id].flame) fire.position.set(...HELD[id].flame);
		},
		/** The telescope in the hand raised to the eye and drawn out (1) or carried shut (0): it goes up and comes down over a moment. */
		raise(to: number, now = false) {
			lift = Math.min(1, Math.max(0, to));
			if (now) lifted = lift;
		},
		/** The body's own material's light: `night` 0 day to 1 night, the sun's direction, the scene's sky. Does nothing to a material it was given. */
		light(night: number, sun?: THREE.Vector3, sky?: RigSky) {
			own?.light(night, sun, sky);
		},
		/** Where the flame or lamp in the hand is, in the world, for a light of the scene's own; null with neither held. */
		lightAt(out = new THREE.Vector3()) {
			if (holding !== "torch" && holding !== "lamp") return null;
			grip.updateWorldMatrix(true, false);
			return out.set(...(HELD[holding].light as [number, number, number])).applyMatrix4(grip.matrixWorld);
		},
		dispose() {
			group.traverse((node) => {
				const made = node as THREE.Mesh;
				// Tools, the telescope's draws and the flame are shared with everyone who holds them.
				if (made.isMesh && made !== fire && ![...tools.values()].includes(made) && !draws.includes(made)) made.geometry.dispose();
			});
			own?.dispose();
		},
	};
}

// ---------------------------------------------------------------------------------------------------------------
// The hand, through their own eyes
// ---------------------------------------------------------------------------------------------------------------

/** The arm is drawn in metres of a real one and brought to the colonist's scale by this: a 0.18 hand is 0.0166 of the world. */
const ARM = 0.092;
/** Elbow to wrist, in the arm's own metres. */
const FOREARM = 0.26;
/** Where the wrist rests in the camera's space, and how the forearm lies: turned in, raised, rolled so the palm faces in and a little down. */
export const HAND_REST = { x: 0.03, y: -0.0275, z: -0.054, yaw: 0.34, pitch: 0.62, roll: 0.4 } as const;

interface Grasp {
	x: number;
	y: number;
	z: number;
	yaw: number;
	pitch: number;
	roll: number;
	/** The wrist: tipped thumb-forward, and flexed toward the palm. */
	tip: number;
	flex: number;
	/** Fingers from flat (0) to a fist (1); null leaves them as the hand's hold has them. */
	curl: number | null;
}
const STILL: Grasp = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tip: 0, flex: 0, curl: null };
type Frame = readonly [number, Partial<Grasp>];
/** Each action as offsets from rest at moments through it (0 to 1): it leaves from rest and comes back to it. */
const ACTIONS: Record<Exclude<HandAction, "idle">, { seconds: number; keys: (seconds: number) => Frame[] }> = {
	// Out toward what is ahead, the fingers opening.
	reach: { seconds: 0.5, keys: () => [[0.42, { x: -0.013, y: 0.013, z: -0.014, yaw: 0.12, pitch: 0.12, roll: 0.5, curl: 0.04 }], [0.62, { x: -0.013, y: 0.013, z: -0.014, yaw: 0.12, pitch: 0.12, roll: 0.5, curl: 0.04 }]] },
	// Out, open; closed on it; drawn back with it.
	grab: {
		seconds: 0.6,
		keys: () => [
			[0.3, { x: -0.013, y: 0.012, z: -0.014, yaw: 0.12, pitch: 0.1, roll: 0.45, curl: 0.04 }],
			[0.44, { x: -0.013, y: 0.012, z: -0.014, yaw: 0.12, pitch: 0.1, roll: 0.45, curl: 1 }],
			[0.74, { x: 0.004, y: -0.004, z: 0.011, pitch: -0.08, curl: 1 }],
		],
	},
	// Wound up to the right, cut down across the view, and round.
	swing: {
		seconds: 0.45,
		keys: () => [
			[0.26, { x: 0.012, y: 0.024, z: 0.008, yaw: -0.35, pitch: 0.55, roll: -0.35, tip: 0.35 }],
			[0.5, { x: -0.022, y: -0.002, z: -0.018, yaw: 0.6, pitch: -0.1, roll: 0.7, tip: -0.5 }],
			[0.66, { x: -0.03, y: -0.016, z: -0.008, yaw: 0.85, pitch: -0.35, roll: 0.95, tip: -0.6 }],
		],
	},
	// Drawn back, then straight out at what is ahead.
	thrust: {
		seconds: 0.4,
		keys: () => [
			[0.26, { x: 0.004, y: 0.003, z: 0.014, pitch: -0.06 }],
			[0.5, { x: -0.013, y: 0.013, z: -0.034, yaw: 0.2, pitch: 0.12 }],
			[0.64, { x: -0.012, y: 0.012, z: -0.03, yaw: 0.2, pitch: 0.12 }],
		],
	},
	// Back over the shoulder, whipped forward, let go at the top, and through.
	throw: {
		seconds: 0.55,
		keys: () => [
			[0.34, { x: 0.01, y: 0.03, z: 0.016, yaw: -0.2, pitch: 0.95, tip: 0.5, curl: 1 }],
			[0.52, { x: -0.006, y: 0.02, z: -0.03, yaw: 0.2, pitch: 0.2, tip: -0.5, curl: 0.05 }],
			[0.72, { x: -0.012, y: -0.012, z: -0.022, yaw: 0.3, pitch: -0.5, tip: -0.7, curl: 0.1 }],
		],
	},
	// A hand on a line: out to it, and hauled back to the hip.
	pull: {
		seconds: 0.7,
		keys: () => [
			[0.24, { x: -0.011, y: 0.01, z: -0.026, yaw: 0.12, pitch: 0.1, curl: 1 }],
			[0.58, { x: 0.009, y: -0.008, z: 0.015, pitch: -0.18, roll: -0.2, curl: 1 }],
			[0.74, { x: 0.009, y: -0.008, z: 0.015, pitch: -0.18, roll: -0.2, curl: 1 }],
		],
	},
	// Held up, and kept up for as long as asked: a torch to see by.
	raise: {
		seconds: 2,
		keys: (seconds) => [
			[Math.min(0.4, 0.3 / seconds), { x: -0.003, y: 0.024, z: -0.006, pitch: 0.42, roll: -0.12, tip: 0.2 }],
			[Math.max(0.6, 1 - 0.4 / seconds), { x: -0.003, y: 0.024, z: -0.006, pitch: 0.42, roll: -0.12, tip: 0.2 }],
		],
	},
	// A swimmer's pull: in at the top, flat, and swept down and back past the hip.
	stroke: {
		seconds: 0.9,
		keys: () => [
			[0.22, { x: -0.014, y: 0.026, z: -0.03, yaw: 0.25, pitch: 0.35, roll: 1.15, curl: 0.06 }],
			[0.55, { x: -0.004, y: -0.008, z: -0.012, yaw: 0.1, pitch: -0.55, roll: 1.2, flex: 0.3, curl: 0.12 }],
			[0.74, { x: 0.012, y: -0.03, z: 0.008, yaw: -0.2, pitch: -0.9, roll: 1.2, curl: 0.15 }],
		],
	},
	// Up to a rung, closed on it, and the rung hauled down past the eyes.
	climb: {
		seconds: 0.6,
		keys: () => [
			[0.28, { x: -0.008, y: 0.03, z: -0.012, pitch: 0.75, roll: 0.95, curl: 0.08 }],
			[0.4, { x: -0.008, y: 0.03, z: -0.012, pitch: 0.75, roll: 0.95, curl: 1 }],
			[0.78, { x: -0.005, y: -0.012, z: -0.004, pitch: 0.2, roll: 0.95, curl: 1 }],
		],
	},
	// To the mouth, a bite, and away.
	eat: {
		seconds: 0.9,
		keys: () => [
			[0.3, { x: -0.016, y: 0.0, z: 0.014, yaw: 0.85, pitch: 0.55, roll: 0.9, flex: 0.5, curl: 0.82 }],
			[0.42, { x: -0.016, y: 0.003, z: 0.016, yaw: 0.85, pitch: 0.62, roll: 0.9, flex: 0.6, curl: 0.82 }],
			[0.54, { x: -0.016, y: -0.001, z: 0.014, yaw: 0.85, pitch: 0.52, roll: 0.9, flex: 0.45, curl: 0.82 }],
			[0.66, { x: -0.016, y: 0.003, z: 0.016, yaw: 0.85, pitch: 0.62, roll: 0.9, flex: 0.6, curl: 0.82 }],
		],
	},
};
/** How the wrist turns to hold each tool, and how big it is drawn in a hand this close to the eye. */
const HOLDS: Record<ToolId, { tip: number; flex: number; roll: number; pitch: number; size: number; lift?: number }> = {
	knife: { tip: -0.55, flex: 0, roll: 0, pitch: 0, size: 0.7 },
	// Along the forearm and out ahead of the fist.
	spear: { tip: -1.15, flex: 0.05, roll: 0.1, pitch: -0.1, size: 0.95 },
	torch: { tip: -0.12, flex: 0, roll: -0.12, pitch: 0.08, size: 0.72 },
	net: { tip: 0.1, flex: 0, roll: 0, pitch: 0.12, size: 0.72, lift: 0.009 },
	lamp: { tip: 0.1, flex: 0, roll: 0, pitch: 0.18, size: 0.72, lift: 0.01 },
	hammer: { tip: -0.45, flex: 0, roll: 0, pitch: 0, size: 0.7 },
	// Shut, carried low along the forearm, its objective ahead.
	telescope: { tip: -1.55, flex: 0.1, roll: -0.25, pitch: -0.1, size: 0.42, lift: -0.002 },
};
/**
 * The telescope at the eye, in the camera's space: where the eyepiece comes to (a hair below and to the right of the
 * eye, its axis straight ahead), how far the wrist is cocked to hold it so, and how far through the raise (eased) it
 * is there. From there on the eye is at the eyepiece and the view is the telescope's: the hand is no longer seen.
 */
const AT_EYE = { at: [0.003, -0.004, -0.008] as const, tip: 0.35, there: AT_THE_EYE } as const;

/** Where a hand holds a control at the helm, in the camera's space: the middle of the fist, and the way the rim or bar runs through it, out of the thumb's side. */
export interface HelmGrip {
	at: readonly [number, number, number];
	along: readonly [number, number, number];
}
/** Below and outside the shoulder: the forearm is laid back toward here from whatever the fist holds, so the elbow hangs. */
const ELBOW_HINT = new THREE.Vector3(0.07, -0.08, 0.02);
/** The middle of the closed fist from the elbow, in the arm's own metres, with the wrist straight. */
const FIST = new THREE.Vector3(-0.036, 0.002, -FOREARM - 0.088);
const scratchGrip = { x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), m: new THREE.Matrix4() };
/**
 * The forearm's place and turn (its origin is the elbow) that put the middle of the fist on `at` with the bar running
 * through it as near along `along` as a wrist allows, thumb that way: the forearm lies back from the fist toward the
 * elbow's side, and the fist turns about it to take the bar, which crosses it at a slant where it must (a wheel's rim
 * at ten to two). With the wrist straight, the fist's frame is the forearm's.
 */
const gripPose = (at: THREE.Vector3, along: THREE.Vector3, position: THREE.Vector3, turn: THREE.Quaternion) => {
	const { x, y, z, m } = scratchGrip;
	z.copy(ELBOW_HINT).sub(at).normalize();
	y.copy(along).normalize();
	y.addScaledVector(z, -y.dot(z));
	if (y.lengthSq() < 1e-8) y.set(0, 1, 0).addScaledVector(z, -z.y);
	y.normalize();
	x.crossVectors(y, z);
	turn.setFromRotationMatrix(m.makeBasis(x, y, z));
	position.copy(FIST).multiplyScalar(ARM).applyQuaternion(turn);
	position.subVectors(at, position);
};

const X_AXIS = new THREE.Vector3(1, 0, 0);
const scratchEye = { q: new THREE.Quaternion(), v: new THREE.Vector3() };
/**
 * The forearm's place and turn that put the middle of the fist on `at` with what it holds standing exactly along `up`
 * (a telescope held to the eye must stand where it is put, so here it is the forearm that gives way, not the tube):
 * the forearm lies back toward the elbow's side as nearly as that allows, and the wrist is cocked by `tip`.
 */
const eyePose = (at: THREE.Vector3, up: THREE.Vector3, tip: number, position: THREE.Vector3, turn: THREE.Quaternion) => {
	const { x, y, z, m } = scratchGrip;
	y.copy(up).normalize();
	z.copy(ELBOW_HINT).sub(at);
	z.addScaledVector(y, -z.dot(y)).normalize();
	x.crossVectors(y, z);
	// The fist's own frame, then the forearm's: the wrist's turn taken back out of it.
	turn.setFromRotationMatrix(m.makeBasis(x, y, z)).multiply(scratchEye.q.setFromAxisAngle(X_AXIS, -tip));
	scratchEye.v.set(FIST.x, FIST.y, FIST.z + FOREARM).applyAxisAngle(X_AXIS, tip);
	position.set(scratchEye.v.x, scratchEye.v.y, scratchEye.v.z - FOREARM).multiplyScalar(ARM).applyQuaternion(turn);
	position.subVectors(at, position);
};

export function createHand(tint: [number, number, number] = [0.95, 0.72, 0.1], material?: THREE.Material | SkinMaker, left = false) {
	const own = material && typeof material !== "function" ? null : makeSkin(true, material, HAND_PARTS);
	const skin = own ? own.material : (material as THREE.Material);
	const mesh = (parts: Part[]) => meshOf(parts, skin);
	const NAIL: Rgb = [0.95, 0.82, 0.72];
	// Deeper than the body's, which is never seen this close; the sides of the fingers and the palm a shade deeper again.
	const FLESH: Rgb = [0.9, 0.61, 0.43];
	const CREASE: Rgb = [0.74, 0.46, 0.32];
	const fleshed = (g: Part) => tinted(g, (x) => (x < -0.006 ? mix(FLESH, CREASE, 0.45) : FLESH));
	const digit = (wide: number, long: number) => {
		// A finger's bone: round, narrowing a little to its end; the sides that lie against its neighbours, and the pad, a shade deeper.
		// Eight sides, not six: seen this close a hexagonal finger reads as a pencil.
		const g = new THREE.CylinderGeometry(wide * 0.45, wide * 0.52, long, 8).rotateX(-Math.PI / 2).rotateZ(Math.PI / 8).scale(1.04, 0.94, 1).translate(0, 0, -long / 2).toNonIndexed();
		g.computeVertexNormals();
		const normal = g.getAttribute("normal");
		const tint = new Float32Array(normal.count * 3);
		for (let i = 0; i < normal.count; i++) tint.set(Math.abs(normal.getY(i)) > 0.8 ? mix(FLESH, CREASE, 0.7) : normal.getX(i) < -0.3 ? mix(FLESH, CREASE, 0.4) : FLESH, i * 3);
		g.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
		g.deleteAttribute("uv");
		return g;
	};
	/** The sleeve's cloth: the jacket's colour, quieter, so the corner of the view is not all yellow. */
	const CLOTH = mix(shade(tint, 0.8), [0.42, 0.4, 0.36], 0.22);

	const group = new THREE.Group();
	// The forearm, from the elbow (its origin, out of sight) down -z to the wrist: a sleeve to its cuff, then the bare wrist.
	const sleeve = (cloth: Rgb, cuff: Rgb) =>
		mesh([
			p(new THREE.CylinderGeometry(0.046, 0.058, 0.24, 8).rotateX(-Math.PI / 2).scale(1, 0.92, 1).translate(0, 0, -0.118), cloth),
			p(blob(0.06, 0, 0, 0.004, [1, 0.94, 1], 8, 5), cloth),
			p(new THREE.CylinderGeometry(0.049, 0.049, 0.032, 8).rotateX(-Math.PI / 2).scale(1, 0.92, 1).translate(0, 0, -0.222), cuff),
			p(new THREE.CylinderGeometry(0.031, 0.038, 0.05, 8).rotateX(-Math.PI / 2).scale(0.78, 1, 1).translate(0, 0, -0.245), FLESH),
		]);
	const jacket = sleeve(CLOTH, shade(CLOTH, 0.74));
	const neoprene = sleeve(NEOPRENE, tint);
	neoprene.visible = false;
	const arm = jointAt(group, 0, 0, 0, jacket, neoprene);
	// The upper arm, from the elbow back to a shoulder that stays below and behind the eye: a unit long, stretched to fit.
	const upperOf = (cloth: Rgb) => mesh([p(new THREE.CylinderGeometry(0.074, 0.058, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5), cloth)]);
	const uppers = [upperOf(CLOTH), upperOf(NEOPRENE)] as const;
	uppers[1].visible = false;
	group.add(...uppers);
	const SHOULDER = new THREE.Vector3(0.042, -0.062, 0.012);
	const AHEAD = new THREE.Vector3(0, 0, 1);
	arm.scale.setScalar(ARM);
	arm.rotation.order = "YXZ";
	// The hand, about the wrist: fingers down -z, the palm facing -x, the thumb on top.
	const wrist = jointAt(
		arm,
		0,
		0,
		-FOREARM,
		mesh([
			// The palm and the back of the hand: a rounded slab, with no square edge to it anywhere.
			fleshed(blob(0.05, 0, 0, -0.05, [0.3, 0.88, 0.98], 8, 5)),
			fleshed(blob(0.042, 0, 0, -0.072, [0.27, 0.95, 0.62], 8, 5)),
			// The knuckles, standing a little proud of the back of the hand.
			...[0.0315, 0.0105, -0.0105, -0.0305].map((y) => p(blob(0.0125, 0.006, y, -0.094, [1, 0.85, 1], 6, 4), FLESH)),
			// The ball of the thumb, and the heel of the hand.
			p(blob(0.025, -0.012, 0.022, -0.036, [0.8, 1, 1.45], 6, 4), mix(FLESH, CREASE, 0.3)),
			p(blob(0.02, -0.008, -0.024, -0.024, [0.8, 1, 1.3], 6, 4), mix(FLESH, CREASE, 0.3)),
		]),
	);
	const finger = (y: number, long: number, wide: number) => {
		const [near, far] = [long * 0.54, long * 0.5];
		const base = jointAt(wrist, 0, y, -0.097, mesh([digit(wide, near)]));
		const end = jointAt(base, 0, 0, -near, mesh([digit(wide * 0.9, far), p(blob(wide * 0.5, 0, 0, 0, [1, 0.95, 1], 6, 4), FLESH), p(blob(wide * 0.42, 0, 0, -far, [1, 0.9, 0.9], 6, 4), FLESH), p(box(0.003, wide * 0.66, far * 0.4, wide * 0.45, 0, -far * 0.74), NAIL)]));
		return { base, end };
	};
	const fingers = [finger(0.0315, 0.074, 0.0205), finger(0.0105, 0.082, 0.021), finger(-0.0105, 0.076, 0.0205), finger(-0.0305, 0.06, 0.0185)];
	const thumb = jointAt(wrist, -0.008, 0.04, -0.034, mesh([digit(0.023, 0.044)]));
	thumb.rotation.order = "YXZ";
	const thumbEnd = jointAt(thumb, 0, 0, -0.044, mesh([digit(0.021, 0.034), p(blob(0.0115, 0, 0, 0, [1, 1, 1], 6, 4), FLESH), p(blob(0.0095, 0, 0, -0.034, [1, 0.9, 0.9], 6, 4), FLESH), p(box(0.014, 0.003, 0.015, 0, 0.011, -0.024), NAIL)]));

	// Drawn in one call where its material is its own to make, each part placed by its own matrix (see `asOne`).
	const one = own?.whole ? asOne(group, own.whole, true) : null;
	one?.shown();

	// What the fist holds: the grip is in the curl of the fingers, its +y out of the top of the fist.
	const grip = jointAt(wrist, -0.036, 0.002, -0.088);
	const tools = new Map<ToolId, THREE.Mesh>();
	const fire = new THREE.Mesh(flame(), skin);
	fire.frustumCulled = false;
	fire.visible = false;
	grip.add(fire);
	let holding: ToolId | null = null;
	// The telescope's draws that slide out of the eyepiece's, and how far it is raised to the eye (eased, 0 to 1).
	let draws: THREE.Mesh[] = [];
	let atEye = 0;
	const [eyeAt, eyeWay] = [new THREE.Vector3(), new THREE.Vector3(0, 0, -1)];

	let helmOn = 0;
	const lastGrip = { at: new THREE.Vector3(), along: new THREE.Vector3(0, 1, 0) };
	const [gripAt, gripTurn] = [new THREE.Vector3(), new THREE.Quaternion()];
	// A left hand is the right one seen in a mirror: the group is flipped across x, and so is what it is asked to hold.
	const mirror = left ? -1 : 1;
	group.scale.x = mirror;

	let action: Exclude<HandAction, "idle"> | null = null;
	let [began, lasts, clock] = [0, 1, 0];
	let frames: Frame[] = [];
	let [stride, lag, drift, closed, wet] = [0, 0, 0, 0.3, 0];
	const lit = new THREE.Vector3();
	const along = new THREE.Vector3();
	const turn = new THREE.Euler(0, 0, 0, "YXZ");
	const plumb = new THREE.Quaternion();
	const swing = new THREE.Quaternion();

	const at = (u: number): Grasp => {
		// Rest at both ends, the frames between, eased from each to the next.
		const all: Frame[] = [[0, {}], ...frames, [1, {}]];
		let n = 0;
		while (n < all.length - 2 && u > (all[n + 1] as Frame)[0]) n++;
		const [[u0, a], [u1, b]] = [all[n] as Frame, all[n + 1] as Frame];
		const t = smooth(u0, u1, u);
		const out: Grasp = { ...STILL };
		for (const key of ["x", "y", "z", "yaw", "pitch", "roll", "tip", "flex"] as const) out[key] = lerp(a[key] ?? 0, b[key] ?? 0, t);
		const [ca, cb] = [a.curl ?? null, b.curl ?? null];
		out.curl = ca === null && cb === null ? null : lerp(ca ?? closed, cb ?? closed, t);
		return out;
	};

	return {
		group,
		/** Puts a tool in the fist; null empties it. */
		hold(id: ToolId | null) {
			for (const tool of tools.values()) tool.visible = false;
			holding = id;
			fire.visible = false;
			own?.glow(lit, 0);
			if (!id) return;
			let tool = tools.get(id);
			if (!tool) {
				// A telescope's eyepiece draw is in the fist; the middle draw and the barrel ride on it, to be drawn out.
				tool = new THREE.Mesh(id === "telescope" ? scopeDraws()[0] : held(id), skin);
				tool.frustumCulled = false;
				tool.scale.setScalar(HOLDS[id].size / ARM);
				tools.set(id, tool);
				grip.add(tool);
				if (id === "telescope")
					draws = scopeDraws()
						.slice(1)
						.map((geometry) => {
							const draw = new THREE.Mesh(geometry, skin);
							draw.frustumCulled = false;
							tool?.add(draw);
							return draw;
						});
			}
			tool.visible = true;
			if (HELD[id].flame) fire.position.set(...HELD[id].flame).multiplyScalar(HOLDS[id].size / ARM);
		},
		/** Starts an action, which runs for `seconds` (its own length if not given) and comes back to rest; "idle" drops whatever is running. */
		play(name: HandAction, seconds?: number) {
			if (name === "idle") {
				action = null;
				return;
			}
			action = name;
			lasts = seconds ?? ACTIONS[name].seconds;
			frames = ACTIONS[name].keys(lasts);
			began = clock;
		},
		/** Whether an action is still running. */
		get busy() {
			return action !== null;
		},
		/**
		 * Each frame: `moving` 0 to 1 is how fast they are walking (the hand bobs with the stride), `turn` is how fast the
		 * view is turning in radians a second, positive to the left (the hand trails it), `wet` darkens the sleeve, and
		 * `under` lets the arm drift as it does under water, washes its colour out and puts a torch out.
		 */
		update(time: number, dt: number, sway: { moving: number; wet: boolean; under: boolean; turn: number; helm?: HelmGrip | null; alight?: boolean; telescope?: number }) {
			clock = time;
			const step = Math.min(Math.max(dt, 0), 0.1);
			let move: Grasp = STILL;
			if (action) {
				const u = (time - began) / lasts;
				if (u >= 1 || u < 0) action = null;
				else move = at(u);
			}
			// At the helm the fist closes on the control (a wheel's rim, a tiller, the bars, a stick), wherever that lies in
			// the view, and goes round with it: see `gripPose`. The left hand is the right one mirrored, so what it is given
			// in the view's frame is mirrored into its own.
			const onRim = sway.helm ?? null;
			if (onRim) {
				lastGrip.at.set(onRim.at[0] * mirror, onRim.at[1], onRim.at[2]);
				lastGrip.along.set(onRim.along[0] * mirror, onRim.along[1], onRim.along[2]).normalize();
			}
			helmOn += ((onRim ? 1 : 0) - helmOn) * Math.min(1, step * 6);
			if (helmOn > 0.995 && onRim) helmOn = 1;
			// Both hands are wanted at the helm: what was held is put by.
			for (const [id, tool] of tools) tool.visible = id === holding && helmOn < 0.5;
			if (helmOn > 0.02 && !action) move = { ...STILL, curl: helmOn > 0.4 ? 1 : null };
			const hold = holding ? HOLDS[holding] : null;
			stride += step * (5.5 + 3.5 * sway.moving) * Math.min(1, sway.moving * 3);
			lag += (Math.max(-1, Math.min(1, sway.turn * 0.35)) - lag) * Math.min(1, step * 7);
			drift += ((sway.under ? 1 : 0) - drift) * Math.min(1, step * 3);
			wet += ((sway.wet || sway.under ? 1 : 0) - wet) * Math.min(1, step * 2);
			const bob = Math.min(1, sway.moving) * (1 - drift);
			const float = drift * (action ? 0.35 : 1);
			// Where the wrist is, and how the forearm lies.
			const x = HAND_REST.x + move.x + 0.0016 * bob * Math.sin(stride) + 0.005 * lag + 0.0025 * float * Math.sin(time * 0.9);
			const y = HAND_REST.y + (hold?.lift ?? 0) + move.y - 0.0022 * bob * Math.abs(Math.cos(stride)) + 0.0008 * Math.sin(time * 1.7) + float * (0.004 + 0.002 * Math.sin(time * 1.3 + 1));
			const z = HAND_REST.z + move.z + 0.001 * bob * Math.cos(stride) - 0.004 * float;
			arm.rotation.set(HAND_REST.pitch + move.pitch + (hold?.pitch ?? 0) + 0.03 * bob * Math.cos(stride) + 0.1 * float * Math.sin(time * 1.1), HAND_REST.yaw + move.yaw - 0.25 * lag + 0.08 * float * Math.sin(time * 0.7), HAND_REST.roll + move.roll + (hold?.roll ?? 0) + 0.12 * lag + float * (0.35 + 0.1 * Math.sin(time * 0.8)));
			along.set(0, 0, -FOREARM * ARM).applyEuler(turn.set(arm.rotation.x, arm.rotation.y, arm.rotation.z, "YXZ"));
			arm.position.set(x - along.x, y - along.y, z - along.z);
			if (helmOn > 0.001 && !action) {
				// Eased from wherever it was onto the control, then held there exactly.
				gripPose(lastGrip.at, lastGrip.along, gripAt, gripTurn);
				arm.position.lerp(gripAt, helmOn);
				arm.quaternion.slerp(gripTurn, helmOn);
			}
			along.copy(SHOULDER).sub(arm.position);
			for (const upper of uppers) {
				upper.position.copy(arm.position);
				upper.scale.set(ARM, ARM, along.length());
				upper.quaternion.setFromUnitVectors(AHEAD, plumb.set(0, 0, 0, 1) && along.clone().normalize());
			}
			// The telescope raised: drawn out on the way, the fist goes to where the eyepiece is at the eye, the tube straight
			// ahead, as a fist is put on a helm's control. Once it is there the view is the telescope's, and the hand is not seen.
			atEye = holding === "telescope" ? raised(sway.telescope ?? 0) * (1 - helmOn) : 0;
			const toEye = Math.min(1, atEye / AT_EYE.there);
			const reach = toEye * toEye * (3 - 2 * toEye);
			if (reach > 0) {
				const size = HOLDS.telescope.size;
				eyeAt.set(...AT_EYE.at).addScaledVector(eyeWay, -SCOPE.eyepiece * size);
				eyePose(eyeAt, eyeWay, AT_EYE.tip, gripAt, gripTurn);
				arm.position.lerp(gripAt, reach);
				arm.quaternion.slerp(gripTurn, reach);
			}
			wrist.rotation.set(lerp(((hold?.tip ?? 0) + move.tip) * (1 - helmOn), AT_EYE.tip, reach), ((hold?.flex ?? 0) + move.flex + 0.1 * float) * (1 - helmOn) * (1 - reach), 0);
			draws.forEach((one, n) => (one.position.y = (SCOPE.slides[n + 1] ?? 0) * reach));
			group.visible = atEye < AT_EYE.there;

			// The fingers: a relaxed half curl, a fist round whatever is held, or what the action asks.
			const target = holding ? 0.86 : (move.curl ?? 0.3 - 0.14 * float + 0.03 * Math.sin(time * 1.3));
			closed += (target - closed) * Math.min(1, step * 30);
			fingers.forEach(({ base, end }, n) => {
				const c = Math.min(1, Math.max(0, closed + (holding ? 0 : 0.05 * (n - 1) * (1 - closed))));
				base.rotation.y = 0.06 + 1.42 * c;
				end.rotation.y = 0.08 + 1.62 * c;
				base.rotation.x = (1 - c) * (1.5 - n) * 0.07;
			});
			thumb.rotation.set(0.55 - 0.7 * closed, 0.28 + 0.75 * closed, 0);
			thumbEnd.rotation.y = 0.15 + 0.75 * closed;
			thumbEnd.rotation.x = -0.2 * closed;

			// What hangs from the fist hangs plumb, whatever the hand is doing, and swings a little as they walk.
			const tool = holding ? tools.get(holding) : undefined;
			if (tool && holding && HELD[holding].hangs) {
				plumb.copy(arm.quaternion).multiply(wrist.quaternion).invert();
				tool.quaternion.copy(plumb).multiply(swing.setFromEuler(turn.set(0.12 * bob * Math.cos(stride) + 0.06 * Math.sin(time * 1.3), 0.5, 0.1 * bob * Math.sin(stride) - 0.3 * lag, "YXZ")));
			}
			// A torch burns, and lights the view, only when it has been lit; a lamp is a light either way.
			const alight = sway.alight ?? true;
			if (holding === "torch" || holding === "lamp") {
				fire.visible = holding === "torch" && drift < 0.5 && alight && helmOn < 0.5;
				const bright = holding === "torch" ? (alight ? flicker(fire, time, HOLDS.torch.size / ARM) * (1 - drift) : 0) : 1;
				grip.updateWorldMatrix(true, false);
				const size = HOLDS[holding].size / ARM;
				own?.glow(lit.set(...(HELD[holding].light as [number, number, number])).multiplyScalar(size).applyMatrix4(grip.matrixWorld), bright * 2.2);
			}
			own?.under(drift * 0.75);
			own?.soak(wet);
		},
		/** How far the telescope is raised to the eye, eased: 0 carried, 1 looked through. */
		get atEye() {
			return atEye;
		},
		/** Where the middle of the fist is in the camera's space, as it is seen (a left hand's is not mirrored back). */
		fist(out = new THREE.Vector3()) {
			group.updateWorldMatrix(true, true);
			out.setFromMatrixPosition(grip.matrixWorld);
			group.parent?.worldToLocal(out);
			return out;
		},
		/** A wetsuit's sleeve in place of the jacket's. */
		wear(id: GearId, on: boolean) {
			if (id !== "wetsuit") return;
			jacket.visible = uppers[0].visible = !on;
			neoprene.visible = uppers[1].visible = on;
			one?.shown();
		},
		/** Keeps the hand on a camera it is not a child of: call each frame, after the camera has been placed. */
		follow(camera: THREE.Camera) {
			camera.updateWorldMatrix(true, false);
			camera.matrixWorld.decompose(group.position, group.quaternion, group.scale);
			group.scale.x *= mirror;
		},
		/** The hand's own material's light: see the note at the top of this file. Does nothing to a material it was given. */
		light(night: number, sun?: THREE.Vector3, sky?: RigSky) {
			own?.light(night, sun, sky);
		},
		/** Where the flame or lamp in the fist is, in the world, for a light of the scene's own; null with neither held. */
		lightAt(out = new THREE.Vector3()) {
			if (holding !== "torch" && holding !== "lamp") return null;
			grip.updateWorldMatrix(true, false);
			return out.set(...(HELD[holding].light as [number, number, number])).multiplyScalar(HOLDS[holding].size / ARM).applyMatrix4(grip.matrixWorld);
		},
		dispose() {
			group.traverse((node) => {
				const made = node as THREE.Mesh;
				if (made.isMesh && made !== fire && ![...tools.values()].includes(made) && !draws.includes(made)) made.geometry.dispose();
			});
			own?.dispose();
		},
	};
}
