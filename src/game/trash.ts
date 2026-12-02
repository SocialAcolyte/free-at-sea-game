/**
 * Rubbish adrift: what the sea really carries (drink bottles, carrier bags, polystyrene, lost fishing net) gathered
 * by the currents into loose patches, as it is in the gyres. A boat sailed through a patch, or a swimmer, takes it out
 * of the water for good: it does not come back. Where it lies is the same for everyone in a climate, from a seed.
 *
 * Weights are what such things weigh: a 1.5 l PET bottle 30 g, a carrier bag 8 g, a broken fish box of expanded
 * polystyrene 400 g, a length of lost gill net with its floats 9 kg. Ghost net is the worst of it: it goes on fishing.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { FRAGMENT, painted, type Rgb, vertexMany } from "./shapes";

export const RUBBISH = [
	{ id: "bottle", label: "Bottle", kg: 0.03, share: 0.46 },
	{ id: "bag", label: "Bag", kg: 0.008, share: 0.3 },
	{ id: "foam", label: "Polystyrene", kg: 0.4, share: 0.16 },
	{ id: "net", label: "Ghost net", kg: 9, share: 0.08 },
] as const;
export type RubbishId = (typeof RUBBISH)[number]["id"];
export interface Piece {
	id: string;
	kind: RubbishId;
	x: number;
	z: number;
	turn: number;
}

/** The sea is laid out in squares this far across, each with its own patches. */
export const TRASH_SQUARE = 110;

const hash = (a: number, b: number, c: number) => {
	const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
	return v - Math.floor(v);
};

/** The rubbish of one square of sea, `sx`, `sz`: a few patches, each a scatter round a middle. Land is left clear. */
export const planTrash = (seed: number, sx: number, sz: number, isLand: (x: number, z: number) => boolean = () => false): Piece[] => {
	const out: Piece[] = [];
	const patches = 3 + Math.floor(hash(seed, sx, sz) * 3);
	for (let p = 0; p < patches; p++) {
		const [cx, cz] = [(sx + hash(seed + p, sx, sz + 1) - 0.5) * TRASH_SQUARE, (sz + hash(seed + p, sx + 1, sz) - 0.5) * TRASH_SQUARE];
		const count = 10 + Math.floor(hash(seed + p, sx + 2, sz + 2) * 14);
		const spread = 2.5 + hash(seed + p, sx + 3, sz) * 4;
		for (let n = 0; n < count; n++) {
			const a = hash(seed + p * 31 + n, sx, sz + 5) * Math.PI * 2;
			const r = Math.sqrt(hash(seed + p * 31 + n, sx + 5, sz)) * spread;
			const [x, z] = [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
			if (isLand(x, z)) continue;
			let roll = hash(seed + p * 31 + n, sx + 7, sz + 7);
			let kind: RubbishId = "bottle";
			for (const one of RUBBISH) {
				if (roll < one.share) {
					kind = one.id;
					break;
				}
				roll -= one.share;
			}
			out.push({ id: `${sx},${sz}:${p}:${n}`, kind, x, z, turn: a * 3 });
		}
	}
	return out;
};

const WHITE: Rgb = [0.93, 0.93, 0.9];
const SHAPES: Record<RubbishId, () => THREE.BufferGeometry> = {
	bottle: () => mergeGeometries([painted(new THREE.CylinderGeometry(0.012, 0.012, 0.045, 6).rotateZ(Math.PI / 2).translate(0, 0.006, 0), [0.62, 0.84, 0.9]), painted(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 5).rotateZ(Math.PI / 2).translate(0.028, 0.006, 0), [0.2, 0.45, 0.8])]),
	bag: () => mergeGeometries([painted(new THREE.SphereGeometry(0.028, 6, 3).scale(1, 0.18, 0.8).translate(0, 0.004, 0), WHITE), painted(new THREE.BoxGeometry(0.03, 0.003, 0.006).translate(0.03, 0.006, 0.01), WHITE)]),
	foam: () => mergeGeometries([painted(new THREE.BoxGeometry(0.06, 0.03, 0.045).translate(0, 0.008, 0), WHITE), painted(new THREE.BoxGeometry(0.025, 0.02, 0.03).rotateY(0.6).translate(0.05, 0.006, 0.03), [0.88, 0.9, 0.9])]),
	net: () =>
		mergeGeometries([
			painted(new THREE.TorusGeometry(0.1, 0.008, 4, 9).rotateX(Math.PI / 2).scale(1, 1, 0.7), [0.16, 0.42, 0.34]),
			painted(new THREE.TorusGeometry(0.06, 0.007, 4, 8).rotateX(Math.PI / 2).translate(0.04, -0.01, 0.02), [0.2, 0.5, 0.4]),
			...[0, 2.1, 4.2].map((a) => painted(new THREE.SphereGeometry(0.018, 6, 4).translate(Math.cos(a) * 0.1, 0.012, Math.sin(a) * 0.07), [0.95, 0.5, 0.12])),
		]),
};

/** Draws the rubbish near a point and takes pieces out. Every point it is asked about is in the world's own frame, before drift. */
export const createTrash = (scene: TessellateScene, options: { seed: number; isLand: (x: number, z: number) => boolean; taken: readonly string[] }) => {
	const material = scene.shader(vertexMany(1, 0.5), FRAGMENT);
	const taken = new Set(options.taken);
	const squares = new Map<string, Piece[]>();
	const meshes = new Map<RubbishId, { mesh: THREE.InstancedMesh; room: number }>();
	let drift = { x: 0, z: 0 };
	let stale = true;
	let centre = { sx: NaN, sz: NaN };
	const all = () => [...squares.values()].flat().filter((piece) => !taken.has(piece.id));
	const placing = new THREE.Matrix4();
	const draw = () => {
		stale = false;
		const left = all();
		for (const { id } of RUBBISH) {
			const mine = left.filter((piece) => piece.kind === id);
			let made = meshes.get(id);
			if (!made || made.room < mine.length) {
				if (made) scene.drop(made.mesh);
				const room = Math.max(64, mine.length * 2);
				// Drawn three times life size: a bottle on the open sea is a speck, and this is to be seen from a wheelhouse.
				const mesh = scene.adopt(new THREE.InstancedMesh(SHAPES[id]().scale(3, 3, 3), material, room));
				mesh.frustumCulled = false;
				made = { mesh, room };
				meshes.set(id, made);
			}
			mine.forEach((piece, n) => made?.mesh.setMatrixAt(n, placing.makeRotationY(piece.turn).setPosition(piece.x - drift.x, 0, piece.z - drift.z)));
			made.mesh.count = mine.length;
			made.mesh.visible = mine.length > 0;
			made.mesh.instanceMatrix.needsUpdate = true;
		}
	};
	return {
		/** Keeps the squares round a point of the world laid out, and lets go of those far behind. */
		roam(x: number, z: number) {
			const [sx, sz] = [Math.round(x / TRASH_SQUARE), Math.round(z / TRASH_SQUARE)];
			if (sx !== centre.sx || sz !== centre.sz) {
				centre = { sx, sz };
				for (let dx = -1; dx <= 1; dx++) {
					for (let dz = -1; dz <= 1; dz++) {
						const key = `${sx + dx},${sz + dz}`;
						if (!squares.has(key)) squares.set(key, planTrash(options.seed, sx + dx, sz + dz, options.isLand));
					}
				}
				for (const key of [...squares.keys()]) {
					const [kx, kz] = key.split(",").map(Number) as [number, number];
					if (Math.abs(kx - sx) > 1 || Math.abs(kz - sz) > 1) squares.delete(key);
				}
				stale = true;
			}
			if (stale) draw();
		},
		/** Takes out of the sea every piece within `reach` of a point; what was taken. */
		sweep(x: number, z: number, reach: number) {
			const got = all().filter((piece) => Math.hypot(piece.x - x, piece.z - z) <= reach);
			for (const piece of got) taken.add(piece.id);
			if (got.length) stale = true;
			return got;
		},
		/** How far the nearest piece is from a point, or Infinity. */
		nearest: (x: number, z: number) => all().reduce((least, piece) => Math.min(least, Math.hypot(piece.x - x, piece.z - z)), Infinity),
		/** Slides it with the world under a town that has drifted `dx`, `dz`. */
		shift(dx: number, dz: number) {
			drift = { x: dx, z: dz };
			stale = true;
		},
		left: () => all().length,
		pieces: () => all(),
		/** What has been taken, for the save: the latest few thousand. */
		taken: () => [...taken].slice(-4000),
		dispose() {
			for (const { mesh } of meshes.values()) {
				scene.drop(mesh);
				mesh.geometry.dispose();
			}
			meshes.clear();
			material.dispose();
		},
	};
};
