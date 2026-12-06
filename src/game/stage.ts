/**
 * Who you are, shown. On the start screen's second step the chosen character stands on a length of quay near the
 * eye, and the view comes down from the opening shot to stand in front of them; it goes back up when the step is
 * left. The quay and the figure ride the sea where they are, as a moored deck does.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FREEBOARD } from "@/lab/tessellate/layout";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { type Body, createBodies } from "./body";
import { seaSwell } from "./creatures";
import { FRAGMENT, painted, type Rgb, STILL } from "./shapes";
import { lookOf } from "./skins";

/** How far in front of the opening shot's eye the quay lies, how far off it the eye comes to rest and how high, and seconds the move takes. */
const STAGE = { ahead: 7, off: 1.25, high: 0.2, takes: 1.4 } as const;
const PLANK: readonly Rgb[] = [
	[0.5, 0.39, 0.27],
	[0.44, 0.34, 0.24],
	[0.54, 0.43, 0.3],
];
/** The quay's end: planks laid across a float, running away from the eye along +x, with a bollard either side of where the figure stands. Its top is at 0. */
const quayEnd = () => {
	const box = (w: number, h: number, d: number, x: number, y: number, z: number, tint: Rgb) => painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), tint);
	const parts = Array.from({ length: 16 }, (_, n) => box(0.15, 0.03, 0.56, -0.2 + n * 0.16, -0.015, 0, PLANK[n % PLANK.length] as Rgb));
	parts.push(box(2.5, FREEBOARD + 0.2, 0.44, 1, -0.03 - (FREEBOARD + 0.2) / 2, 0, [0.3, 0.42, 0.55]));
	for (const side of [1, -1]) parts.push(painted(new THREE.CylinderGeometry(0.014, 0.017, 0.04, 8).translate(-0.2, 0.02, 0.24 * side), [0.16, 0.17, 0.2]));
	return mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part))) as THREE.BufferGeometry;
};

export const createStage = (scene: TessellateScene) => {
	const bodies = createBodies(scene);
	const material = scene.shader(STILL, FRAGMENT);
	const { uCalm, uTime } = material.uniforms as Record<string, { value: number } | undefined>;
	const quay = scene.adopt(new THREE.Mesh(quayEnd(), material));
	quay.frustumCulled = false;
	quay.visible = false;
	let figure: Body | null = null;
	let wearing = "";
	let on = false;
	let shown = 0;
	let at: { x: number; z: number; dx: number; dz: number } | null = null;
	const [eye, aim, from, look] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
	const UP = new THREE.Vector3(0, 1, 0);
	const dress = (asked: string) => {
		const look = lookOf(asked);
		if (figure && wearing === look.id) return;
		if (figure) bodies.drop(figure);
		figure = bodies.body(undefined, look);
		wearing = look.id;
	};
	return {
		/** Stands the character with this look on the quay and brings the view to them, or lets the view go back. */
		show(want: boolean, look?: string) {
			on = want;
			if (want) dress(look ?? wearing);
		},
		/** Takes the quay and the figure out of the scene at once: a world is opening. */
		strike() {
			on = false;
			shown = 0;
			quay.visible = false;
			if (figure) figure.group.visible = false;
		},
		/** Whether the view is with the figure, or on its way there or back. */
		get up() {
			return on || shown > 0;
		},
		/** A frame's worth: the quay and the figure put on the sea, and the view to hand `scene.frame()`. */
		step(dt: number): ((camera: THREE.PerspectiveCamera) => void) | undefined {
			shown = Math.min(1, Math.max(0, shown + (on ? dt : -dt) / STAGE.takes));
			quay.visible = shown > 0;
			if (figure) figure.group.visible = shown > 0;
			if (shown <= 0) return undefined;
			return (camera) => {
				// The quay lies a little in front of where the opening shot looks from, on the way to the middle of the water.
				if (!at) {
					const far = Math.hypot(camera.position.x, camera.position.z) || 1;
					const [dx, dz] = [camera.position.x / far, camera.position.z / far];
					at = { x: camera.position.x - dx * STAGE.ahead, z: camera.position.z - dz * STAGE.ahead, dx, dz };
				}
				const sea = (uCalm?.value ?? 1) * seaSwell(at.x, at.z, uTime?.value ?? 0);
				quay.position.set(at.x, sea + FREEBOARD, at.z);
				quay.rotation.y = Math.atan2(at.dz, -at.dx);
				if (figure) {
					figure.group.position.set(at.x, sea + FREEBOARD, at.z);
					// Facing the eye, and a little to one side of it.
					figure.group.rotation.y = Math.atan2(at.dx, at.dz) + 0.35;
					figure.pose(uTime?.value ?? 0, "idle", 0);
				}
				const ease = shown * shown * (3 - 2 * shown);
				from.copy(camera.position);
				eye.set(at.x + at.dx * STAGE.off, sea + FREEBOARD + STAGE.high, at.z + at.dz * STAGE.off);
				// Aimed at their feet, so they stand in the upper half of the picture, over the words.
				aim.set(at.x, sea + FREEBOARD - 0.01, at.z);
				// Where the opening shot was looking, to turn from.
				camera.getWorldDirection(look).multiplyScalar(STAGE.ahead).add(from);
				camera.position.lerpVectors(from, eye, ease);
				camera.up.lerp(UP, ease).normalize();
				camera.lookAt(look.lerp(aim, ease));
			};
		},
		/** For tests: where the figure stands, and whose look it wears. */
		debug: () => ({ on, shown, look: wearing, figure: figure ? figure.group.position.toArray() : null }),
	};
};
