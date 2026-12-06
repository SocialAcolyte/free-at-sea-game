/**
 * The colonist's body as the game uses it: an articulated figure for when they are seen from outside, the right arm
 * and hand for when the view is through their eyes, the pieces of gear and furniture, and the small things the water
 * needs (bubbles from a diver, motes that pass a swimmer, a mark over what the hand would take).
 *
 * The figure, the hand and the gear are the artist's (`rig.ts`, `gear.ts`). They are looked for when the game is
 * built; where one has not landed yet a plain stand-in is used, so nothing here waits on them.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { createBoatArm } from "./gear";
import type { Look } from "./skins";
import { box, DECK_CHOP, DECK_LEAN, FRAGMENT, painted, type Rgb, STILL, vertex, vertexMany } from "./shapes";

export type Gait = "idle" | "walk" | "run" | "swim" | "tread" | "dive" | "vault" | "climb" | "fall" | "sleep" | "sit" | "hurt";
export type ToolId = "knife" | "spear" | "torch" | "net" | "lamp" | "hammer" | "glass";
export type GearId = "mask" | "fins" | "tank" | "wetsuit" | "vest" | "helmet" | "greaves" | "boots";
export type HandAction = "idle" | "reach" | "grab" | "swing" | "thrust" | "throw" | "pull" | "raise" | "stroke" | "climb" | "eat";
export type GearPiece = ToolId | GearId | "bunk" | "workbench" | "fuelPoint" | "fuelStill" | "jerrycan" | "campfire" | "torchPost" | "boatArm" | "boatNet" | "boatNetOut" | "boatLamp" | "gangway" | "coupling" | "wreck" | "crate";

export interface Body {
	group: THREE.Group;
	height: number;
	pose(time: number, gait: Gait, speed: number): void;
	wear(id: GearId, on: boolean): void;
	hold(id: ToolId | null): void;
	/** Where the flame or lamp in the hand is, in the world; null with neither held. The artist's figure has it. */
	lightAt?(out?: THREE.Vector3): THREE.Vector3 | null;
	/** At a boat's helm: sitting or standing, the hands on the control (points in the group's frame); null lets go. The artist's figure has it. */
	steer?(helm: { seated: boolean; feet: number; left: THREE.Vector3 | null; right: THREE.Vector3 | null } | null): void;
	/** A magnifying glass in the hand raised to the eye (1) or carried (0). The artist's figure has it. */
	raise?(to: number, now?: boolean): void;
}
export interface Hand {
	group: THREE.Group;
	hold(id: ToolId | null): void;
	play(action: HandAction, seconds?: number): void;
	/** Whether an action is still running. */
	readonly busy?: boolean;
	/** `helm`, when given, is where the fist holds a boat's control in the view's frame, and the way it runs through it: the hand closes on it there. */
	update(time: number, dt: number, sway: { moving: number; wet: boolean; under: boolean; turn: number; helm?: { at: readonly [number, number, number]; along: readonly [number, number, number] } | null; alight?: boolean; glass?: number }): void;
	/** The magnifying glass: how far it is raised to the eye (eased, 0 to 1), the picture its glass shows there, and a camera aimed through it (see `rig.ts`). The artist's hand has them. */
	readonly atEye?: number;
	show?(map: THREE.Texture | null): void;
	look?(camera: THREE.PerspectiveCamera, lens: THREE.PerspectiveCamera, power: number): { way: THREE.Vector3; spread: number; span: number } | null;
	lightAt?(out?: THREE.Vector3): THREE.Vector3 | null;
	/** Where the middle of the fist is in the view's frame. The artist's hand has it. */
	fist?(out?: THREE.Vector3): THREE.Vector3;
}
/** How the artist's figure is given a material of the scene's making: see `SkinMaker` in `rig.ts`. */
type SkinMaker = (vertex: string, fragment: string, own: Record<string, THREE.IUniform>) => THREE.ShaderMaterial;
interface RigFile {
	createBody?: (tint?: [number, number, number], material?: THREE.Material | SkinMaker, look?: Look) => Body;
	createHand?: (tint?: [number, number, number], material?: THREE.Material | SkinMaker, left?: boolean) => Hand;
}
interface GearFile {
	gear?: (id: GearPiece) => THREE.BufferGeometry;
}
let rig: RigFile | undefined;
let gearFile: GearFile | undefined;
/** Whether the artist's figure, hand and gear are in this build: for tests. */
export const RIGGED = { body: false, hand: false, gear: false };
// Each is fetched as the game loads, well before a town is founded. One that is missing or does not build is done without.
for (const load of Object.values(import.meta.glob("./rig.ts"))) {
	load()
		.then((file) => {
			rig = file as RigFile;
			RIGGED.body = typeof rig.createBody === "function";
			RIGGED.hand = typeof rig.createHand === "function";
		})
		.catch(() => {});
}
for (const load of Object.values(import.meta.glob("./gear.ts"))) {
	load()
		.then((file) => {
			gearFile = file as GearFile;
			RIGGED.gear = typeof gearFile.gear === "function";
		})
		.catch(() => {});
}

const merge = (parts: THREE.BufferGeometry[]) => {
	const count = parts.reduce((sum, part) => sum + part.getAttribute("position").count, 0);
	const [position, normal, tint] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3)];
	let at = 0;
	for (const part of parts) {
		position.set(part.getAttribute("position").array as Float32Array, at);
		normal.set(part.getAttribute("normal").array as Float32Array, at);
		tint.set(part.getAttribute("aTint").array as Float32Array, at);
		at += part.getAttribute("position").count * 3;
	}
	const made = new THREE.BufferGeometry();
	made.setAttribute("position", new THREE.BufferAttribute(position, 3));
	made.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
	made.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	return made;
};
const p = (geometry: THREE.BufferGeometry, tint: Rgb) => painted(geometry, tint);
const WOOD: Rgb = [0.52, 0.36, 0.2];
const STEEL: Rgb = [0.45, 0.48, 0.5];
const ROPE: Rgb = [0.78, 0.68, 0.46];
const EMBER: Rgb = [1.7, 0.7, 0.2];

/** A plain stand-in for a piece the artist has not made yet, to the same conventions: its base on y = 0, its middle on the axis, about life size against a deck one metre across the flats. */
const standIn = (id: GearPiece): THREE.BufferGeometry => {
	switch (id) {
		case "bunk":
			return merge([p(box(0.34, 0.03, 0.16, 0, 0.07, 0), WOOD), p(box(0.3, 0.025, 0.14, 0, 0.098, 0), [0.85, 0.82, 0.72]), p(box(0.07, 0.03, 0.12, -0.11, 0.122, 0), [0.75, 0.3, 0.25]), ...[-0.16, 0.16].flatMap((x) => [-0.07, 0.07].map((z) => p(box(0.02, 0.07, 0.02, x, 0.035, z), WOOD)))]);
		case "workbench":
			return merge([p(box(0.3, 0.025, 0.14, 0, 0.13, 0), WOOD), ...[-0.13, 0.13].flatMap((x) => [-0.05, 0.05].map((z) => p(box(0.02, 0.13, 0.02, x, 0.065, z), WOOD))), p(box(0.08, 0.03, 0.05, 0.06, 0.158, 0), STEEL), p(box(0.012, 0.012, 0.1, -0.07, 0.15, 0), STEEL)]);
		case "campfire":
			return merge([...[0, 1, 2, 3, 4, 5].map((n) => p(box(0.05, 0.035, 0.05, 0.11 * Math.cos(n * 1.047), 0.018, 0.11 * Math.sin(n * 1.047)), [0.5, 0.5, 0.48])), p(box(0.16, 0.025, 0.03, 0, 0.03, 0), WOOD), p(box(0.03, 0.025, 0.16, 0, 0.05, 0), WOOD), p(new THREE.ConeGeometry(0.05, 0.14, 5).translate(0, 0.13, 0), EMBER)]);
		case "torchPost":
			return merge([p(box(0.018, 0.3, 0.018, 0, 0.15, 0), WOOD), p(box(0.04, 0.04, 0.04, 0, 0.32, 0), EMBER)]);
		case "torch":
			return merge([p(box(0.012, 0.16, 0.012, 0, 0.08, 0), WOOD), p(box(0.03, 0.04, 0.03, 0, 0.18, 0), EMBER)]);
		case "lamp":
			return merge([p(box(0.04, 0.05, 0.04, 0, 0.025, 0), STEEL), p(box(0.03, 0.03, 0.03, 0, 0.065, 0), EMBER)]);
		case "knife":
			return merge([p(box(0.012, 0.05, 0.016, 0, 0.025, 0), WOOD), p(box(0.006, 0.07, 0.02, 0, 0.085, 0), [0.92, 0.9, 0.84])]);
		case "spear":
			return merge([p(box(0.01, 0.42, 0.01, 0, 0.21, 0), WOOD), p(new THREE.ConeGeometry(0.014, 0.06, 4).translate(0, 0.45, 0), STEEL)]);
		case "net":
			return merge([p(box(0.01, 0.2, 0.01, 0, 0.1, 0), WOOD), p(new THREE.TorusGeometry(0.06, 0.006, 4, 8).translate(0, 0.26, 0), ROPE)]);
		case "hammer":
			return merge([p(box(0.012, 0.12, 0.012, 0, 0.06, 0), WOOD), p(box(0.05, 0.025, 0.025, 0, 0.125, 0), STEEL)]);
		case "glass":
			return merge([p(box(0.012, 0.1, 0.012, 0, 0.05, 0), WOOD), p(new THREE.TorusGeometry(0.035, 0.006, 4, 10).translate(0, 0.14, 0), [0.83, 0.62, 0.22])]);
		case "boatArm":
			return merge([p(box(0.05, 0.3, 0.05, 0, 0.15, 0), STEEL), p(box(0.42, 0.03, 0.03, 0.2, 0.3, 0), [0.9, 0.7, 0.1]), p(box(0.008, 0.16, 0.008, 0.4, 0.22, 0), ROPE)]);
		case "boatNet":
			return merge([p(box(0.03, 0.2, 0.03, 0, 0.1, 0.16), STEEL), p(box(0.03, 0.2, 0.03, 0, 0.1, -0.16), STEEL), p(box(0.03, 0.02, 0.34, 0, 0.2, 0), STEEL), p(box(0.16, 0.1, 0.3, -0.06, 0.08, 0), ROPE)]);
		case "boatLamp":
			return merge([p(box(0.016, 0.2, 0.016, 0, 0.1, 0), STEEL), p(box(0.05, 0.05, 0.05, 0, 0.22, 0), EMBER)]);
		case "gangway":
			return merge([p(box(0.3, 0.012, 0.16, 0, 0.006, 0), [0.62, 0.6, 0.55]), p(box(0.3, 0.004, 0.012, 0, 0.014, 0.05), [0.85, 0.75, 0.2]), p(box(0.3, 0.004, 0.012, 0, 0.014, -0.05), [0.85, 0.75, 0.2])]);
		case "coupling":
			return merge([p(box(0.14, 0.03, 0.05, 0, 0.015, 0), STEEL), p(box(0.03, 0.045, 0.07, 0.04, 0.022, 0), [0.25, 0.27, 0.3]), p(box(0.03, 0.045, 0.07, -0.04, 0.022, 0), [0.25, 0.27, 0.3])]);
		case "wreck":
			return merge([p(box(2.6, 0.5, 0.9, 0, 0.25, 0), [0.36, 0.3, 0.26]), p(box(0.7, 0.5, 0.7, -0.7, 0.75, 0), [0.5, 0.42, 0.34]), p(box(1.1, 0.08, 1.0, 0.6, 0.54, 0.1), [0.42, 0.4, 0.38]), p(box(0.06, 0.9, 0.06, 0.2, 0.9, 0), STEEL)]);
		case "crate":
			return merge([p(box(0.22, 0.2, 0.22, 0, 0.1, 0), WOOD), p(box(0.24, 0.02, 0.03, 0, 0.1, 0.1), STEEL), p(box(0.24, 0.02, 0.03, 0, 0.1, -0.1), STEEL)]);
		default:
			return merge([p(box(0.05, 0.05, 0.05, 0, 0.025, 0), STEEL)]);
	}
};
const made = new Map<string, THREE.BufferGeometry>();
/** The geometry for a piece of gear or furniture: the artist's where there is one. */
export const gearOf = (id: GearPiece): THREE.BufferGeometry => {
	let geometry = made.get(id);
	if (geometry) return geometry;
	try {
		geometry = gearFile?.gear?.(id);
	} catch {
		geometry = undefined;
	}
	geometry ??= standIn(id);
	made.set(id, geometry);
	return geometry;
};

/** The stand-in figure: a trunk, a head and four limbs that swing with the gait, lying flat to swim. */
const plainBody = (material: THREE.Material, tint: Rgb): Body => {
	const group = new THREE.Group();
	const lean = new THREE.Group();
	group.add(lean);
	const part = (geometry: THREE.BufferGeometry, colour: Rgb, x: number, y: number) => {
		const mesh = new THREE.Mesh(painted(geometry, colour), material);
		mesh.position.set(x, y, 0);
		mesh.frustumCulled = false;
		lean.add(mesh);
		return mesh;
	};
	part(box(0.045, 0.055, 0.03, 0, 0, 0), tint, 0, 0.095);
	part(box(0.032, 0.032, 0.032, 0, 0, 0), [0.92, 0.72, 0.58], 0, 0.142);
	const limbs = [
		part(box(0.016, 0.065, 0.018, 0, -0.032, 0), [0.2, 0.25, 0.4], -0.012, 0.068),
		part(box(0.016, 0.065, 0.018, 0, -0.032, 0), [0.2, 0.25, 0.4], 0.012, 0.068),
		part(box(0.012, 0.055, 0.014, 0, -0.027, 0), tint, -0.03, 0.12),
		part(box(0.012, 0.055, 0.014, 0, -0.027, 0), tint, 0.03, 0.12),
	];
	return {
		group,
		height: 0.16,
		pose(time, gait, speed) {
			const flat = gait === "swim" || gait === "dive" || gait === "sleep";
			lean.rotation.x = gait === "sleep" ? -Math.PI / 2 : flat ? Math.PI / 2.2 : gait === "run" ? 0.18 : gait === "vault" ? 0.6 : 0;
			lean.position.y = gait === "sleep" ? 0.03 : 0;
			const beat = gait === "idle" || gait === "sit" || gait === "sleep" ? 0 : gait === "run" ? 13 : gait === "walk" ? 8 : 5;
			const swing = (beat ? Math.sin(time * beat) : 0) * (gait === "run" ? 0.9 : 0.55) * Math.min(1, 0.4 + speed);
			limbs.forEach((limb, n) => {
				limb.rotation.x = (n === 0 || n === 3 ? swing : -swing) + (flat && n > 1 ? Math.PI : 0);
			});
		},
		wear() {},
		hold() {},
	};
};

/** The stand-in arm: a forearm and a fist at the lower right of the view, which reaches, thrusts and strokes. */
const plainHand = (material: THREE.Material): Hand => {
	const group = new THREE.Group();
	const arm = new THREE.Group();
	group.add(arm);
	const skin: Rgb = [0.92, 0.72, 0.58];
	const forearm = new THREE.Mesh(painted(box(0.028, 0.028, 0.16, 0, 0, 0.05), [0.95, 0.72, 0.1]), material);
	const fist = new THREE.Mesh(painted(box(0.034, 0.034, 0.04, 0, 0, -0.045), skin), material);
	const held = new THREE.Mesh(new THREE.BufferGeometry(), material);
	held.position.set(0, 0.012, -0.05);
	held.rotation.x = -0.9;
	for (const mesh of [forearm, fist, held]) {
		mesh.frustumCulled = false;
		arm.add(mesh);
	}
	held.visible = false;
	let action: HandAction = "idle";
	let since = 0;
	let lasts = 0.3;
	let clock = 0;
	return {
		group,
		hold(id) {
			held.visible = id !== null;
			if (id) held.geometry = gearOf(id);
		},
		play(next, seconds = 0.35) {
			action = next;
			since = clock;
			lasts = seconds;
		},
		update(time, _dt, sway) {
			clock = time;
			const u = action === "idle" ? 1 : Math.min(1, (time - since) / lasts);
			if (u >= 1 && action !== "stroke") action = "idle";
			const beat = Math.sin(Math.PI * u);
			const bob = Math.sin(time * (sway.wet ? 3 : 9)) * 0.006 * sway.moving;
			let [x, y, z, rx, ry] = [0.085, -0.075 + bob, -0.19, 0.25, -0.2 - sway.turn * 0.15];
			if (action === "reach" || action === "grab") [y, z, rx] = [y + 0.03 * beat, z - 0.09 * beat, rx - 0.5 * beat];
			if (action === "thrust") [x, z, y] = [x - 0.04 * beat, z - 0.16 * beat, y + 0.02 * beat];
			if (action === "swing") [ry, z, rx] = [ry + 1.1 * beat, z - 0.05 * beat, rx - 0.3 * beat];
			if (action === "throw") [y, z, rx] = [y + 0.08 * beat, z - 0.1 * beat, rx - 1 * beat];
			if (action === "pull" || action === "climb") [y, rx] = [y + 0.09 * Math.cos(Math.PI * u * 2) * (1 - u), rx - 0.9 * beat];
			if (action === "raise") [y, rx] = [y + 0.07 * beat, rx - 0.4 * beat];
			if (action === "eat") [x, y, z, rx] = [x - 0.07 * beat, y + 0.06 * beat, z + 0.05 * beat, rx - 1.1 * beat];
			if (sway.wet && sway.moving > 0.05 && action === "idle") {
				// The stroke: out ahead, then drawn back down and past.
				const s = (time * 1.1) % 1;
				[y, z, rx] = [y - 0.03 + 0.05 * Math.sin(s * Math.PI * 2), z - 0.1 * Math.cos(s * Math.PI * 2) * sway.moving, rx - 0.5 * Math.sin(s * Math.PI * 2) * sway.moving];
			}
			arm.position.set(x, y, z);
			arm.rotation.set(rx, ry, 0);
		},
	};
};

export const createBodies = (scene: TessellateScene) => {
	const material = scene.shader(STILL, FRAGMENT);
	/** People are lit as the town is: by the scene's sun, in its shadows and its weather, and they cast shadows of their own. */
	const lit: SkinMaker = (vertex, fragment, own) => scene.shader(vertex, fragment, own);
	// What rides on a boat leans with the water as the boat does, all the way, so it stays where it is on her.
	const afloat = scene.shader(vertex(1, 1), FRAGMENT);
	const onDeck = scene.shader(vertex(DECK_CHOP, DECK_LEAN), FRAGMENT);
	const holder = new THREE.Group();
	holder.rotation.order = "YXZ";
	scene.adopt(holder);
	let hand: Hand | null = null;
	let left: Hand | null | undefined;
	const all = new Set<THREE.Object3D>([holder]);

	// Bubbles a diver breathes out, and motes that hang in the water and slide past a swimmer.
	const bead = painted(new THREE.OctahedronGeometry(0.012, 1), [0.82, 0.93, 1]);
	const bubbles = Array.from({ length: 36 }, () => {
		const mesh = scene.adopt(new THREE.Mesh(bead, material));
		mesh.visible = false;
		return { mesh, vy: 0, wob: 0, life: 0, size: 1 };
	});
	let nextBubble = 0;
	const speck = painted(new THREE.OctahedronGeometry(0.004, 0), [0.75, 0.86, 0.8]);
	const motes = new THREE.InstancedMesh(speck, material, 90);
	motes.frustumCulled = false;
	motes.visible = false;
	scene.adopt(motes);
	const moteAt = Array.from({ length: 90 }, (_, n) => new THREE.Vector3(((n * 0.618034) % 1) * 2 - 1, ((n * 0.754877) % 1) * 2 - 1, ((n * 0.56984) % 1) * 2 - 1));
	const placing = new THREE.Matrix4();
	const BOX = 2.2;
	const wrap = (v: number, mid: number) => mid + ((((v - mid + BOX) % (2 * BOX)) + 2 * BOX) % (2 * BOX)) - BOX;

	// The mark over what the hand would take: a small diamond that turns.
	const mark = scene.adopt(new THREE.Mesh(painted(new THREE.OctahedronGeometry(0.035, 0).scale(1, 1.5, 1), [1.5, 1.25, 0.4]), material));
	mark.visible = false;
	all.add(mark);
	for (const b of bubbles) all.add(b.mesh);
	all.add(motes);

	return {
		/** A person: the artist's articulated figure, or the stand-in. It is in the scene until dropped. */
		body(tint: Rgb = [0.95, 0.72, 0.1], look?: Look): Body {
			let body: Body | null = null;
			try {
				body = rig?.createBody?.([tint[0], tint[1], tint[2]], lit, look) ?? null;
			} catch {
				body = null;
			}
			body ??= plainBody(material, tint);
			body.group.traverse((child) => {
				child.frustumCulled = false;
			});
			// Its meshes cast shadows through their materials' depth twins.
			body.group.userData.casts = true;
			scene.adopt(body.group);
			all.add(body.group);
			return body;
		},
		drop(body: Body) {
			scene.drop(body.group);
			all.delete(body.group);
		},
		/** The right hand, hung in front of the eyes. Call `aim` every frame with where the eyes are and how they look. */
		hand(): Hand {
			if (hand) return hand;
			try {
				hand = rig?.createHand?.(undefined, lit) ?? null;
			} catch {
				hand = null;
			}
			hand ??= plainHand(material);
			hand.group.traverse((child) => {
				child.frustumCulled = false;
				// Drawn over the world, so the arm never pokes through a rail or a hull.
				child.renderOrder = 10;
			});
			holder.add(hand.group);
			return hand;
		},
		/**
		 * The left hand, for a control held in both: the right one mirrored, hung before the eyes beside it. It shows only
		 * while it is given something to hold; null where the artist's hand is not in this build.
		 */
		leftHand(): Hand | null {
			if (left !== undefined) return left;
			try {
				left = rig?.createHand?.(undefined, lit, true) ?? null;
			} catch {
				left = null;
			}
			if (!left) return null;
			left.group.traverse((child) => {
				child.frustumCulled = false;
				child.renderOrder = 10;
			});
			left.group.visible = false;
			holder.add(left.group);
			return left;
		},
		aim(eye: { x: number; y: number; z: number }, yaw: number, pitch: number, shown: boolean, lean?: THREE.Quaternion) {
			holder.visible = shown;
			holder.position.set(eye.x, eye.y, eye.z);
			// The camera looks along (−cos yaw, ·, −sin yaw): the holder's −z is turned onto that; then leant as the view is
			// at a boat's helm.
			holder.rotation.set(-pitch, Math.PI / 2 - yaw, 0);
			if (lean) holder.quaternion.premultiply(lean);
		},
		/**
		 * A piece of gear or furniture standing in the world: still, afloat like a boat, or on a deck. One on a deck is put
		 * at the deck's middle and stands `off` from it, turned by `turn`, so it rides the swell exactly as the deck does.
		 */
		piece(id: GearPiece, ride: "still" | "afloat" | "deck" = "still", off: readonly [number, number] = [0, 0], turn = 0) {
			const geometry = ride === "deck" ? gearOf(id).clone().rotateY(turn).translate(off[0], 0, off[1]) : gearOf(id);
			const mesh = scene.adopt(new THREE.Mesh(geometry, ride === "afloat" ? afloat : ride === "deck" ? onDeck : material));
			all.add(mesh);
			return mesh;
		},
		/** A point of the world in the frame the first-person hand is drawn in. */
		toView(point: THREE.Vector3) {
			holder.updateMatrixWorld(true);
			return holder.worldToLocal(point);
		},
		/** The tug's knuckle-boom crane, in pieces that can be posed (see `createBoatArm`), riding the swell with the tug. */
		arm() {
			const made = createBoatArm(afloat);
			scene.adopt(made.group);
			all.add(made.group);
			return made;
		},
		/** Many of one piece that ride the swell, each under its own middle: couplings between decks. */
		pieces(id: GearPiece, count: number) {
			const mesh = scene.adopt(new THREE.InstancedMesh(gearOf(id), scene.shader(vertexMany(DECK_CHOP, DECK_LEAN), FRAGMENT), count));
			mesh.frustumCulled = false;
			mesh.count = 0;
			all.add(mesh);
			return mesh;
		},
		remove(object: THREE.Object3D) {
			scene.drop(object);
			all.delete(object);
		},
		/** A breath let go under water: `n` bubbles from a point, which rise and wobble and are gone at the surface. */
		breathe(x: number, y: number, z: number, n = 1, size = 1) {
			for (let k = 0; k < n; k++) {
				const b = bubbles[nextBubble++ % bubbles.length];
				if (!b) continue;
				b.mesh.position.set(x + (Math.random() - 0.5) * 0.06, y + (Math.random() - 0.5) * 0.03, z + (Math.random() - 0.5) * 0.06);
				b.mesh.visible = true;
				Object.assign(b, { vy: 0.5 + Math.random() * 0.45, wob: Math.random() * 6, life: 0, size: size * (0.5 + Math.random()) });
			}
		},
		/** One frame for the bubbles, the motes round a point under water, and the mark. */
		tick(time: number, dt: number, at: { x: number; y: number; z: number } | null) {
			for (const b of bubbles) {
				if (!b.mesh.visible) continue;
				b.life += dt;
				b.mesh.position.y += b.vy * dt;
				b.mesh.position.x += Math.sin(time * 7 + b.wob) * 0.05 * dt;
				b.mesh.position.z += Math.cos(time * 6 + b.wob) * 0.05 * dt;
				b.mesh.scale.setScalar(b.size * (1 + b.life * 0.5));
				if (b.mesh.position.y > -0.02 || b.life > 6) b.mesh.visible = false;
			}
			motes.visible = at !== null;
			if (at) {
				moteAt.forEach((m, n) => {
					// Each hangs where it is in the world and drifts a little: the swimmer moves through them.
					const y = Math.min(-0.08, wrap(m.y * BOX + Math.sin(time * 0.3 + n) * 0.05, at.y));
					placing.makeTranslation(wrap(m.x * BOX + Math.sin(time * 0.21 + n * 1.3) * 0.06, at.x), y, wrap(m.z * BOX + Math.cos(time * 0.17 + n) * 0.06, at.z));
					motes.setMatrixAt(n, placing);
				});
				motes.instanceMatrix.needsUpdate = true;
			}
			if (mark.visible) mark.rotation.y = time * 2.4;
		},
		/** Shows the mark over a point, or hides it. */
		point(at: { x: number; y: number; z: number } | null, time = 0) {
			mark.visible = at !== null;
			if (at) mark.position.set(at.x, at.y + 0.16 + 0.02 * Math.sin(time * 3), at.z);
		},
		dispose() {
			for (const object of all) scene.drop(object);
			all.clear();
		},
	};
};
export type Bodies = ReturnType<typeof createBodies>;
