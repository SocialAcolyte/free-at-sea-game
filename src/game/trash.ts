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
/** A line from one point to another, `t` thick: a strand of net, a handle. */
const strand = (a: readonly [number, number, number], b: readonly [number, number, number], t: number) => {
	const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
	const along = to.clone().sub(from);
	const g = new THREE.BoxGeometry(t, along.length(), t);
	g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
	const mid = from.add(to).multiplyScalar(0.5);
	return g.translate(mid.x, mid.y, mid.z);
};
const SHAPES: Record<RubbishId, () => THREE.BufferGeometry> = {
	// A drink bottle lying on its side, riding high as an empty one does: body, shoulder, neck and a blue cap.
	bottle: () =>
		mergeGeometries([
			painted(
				new THREE.LatheGeometry(
					[
						[0.0001, -0.024],
						[0.01, -0.024],
						[0.012, -0.02],
						[0.012, 0.006],
						[0.0105, 0.012],
						[0.006, 0.018],
						[0.005, 0.022],
						[0.0001, 0.022],
					].map(([r, y]) => new THREE.Vector2(r, y)),
					7,
				)
					.rotateZ(-Math.PI / 2)
					.translate(0, 0.006, 0),
				[0.62, 0.84, 0.9],
			),
			painted(new THREE.CylinderGeometry(0.0062, 0.0062, 0.006, 6).rotateZ(Math.PI / 2).translate(0.025, 0.006, 0), [0.2, 0.45, 0.8]),
			// The label, a band round the middle.
			painted(new THREE.CylinderGeometry(0.0124, 0.0124, 0.014, 7).rotateZ(Math.PI / 2).translate(-0.004, 0.006, 0), [0.85, 0.3, 0.2]),
		]),
	// A carrier bag, mostly sunk and spread on the water, its two handles up.
	bag: () =>
		mergeGeometries([
			painted(new THREE.SphereGeometry(0.028, 7, 3).scale(1, 0.16, 0.8).translate(0, 0.003, 0), WHITE),
			...[-1, 1].map((side) => painted(new THREE.TorusGeometry(0.008, 0.0016, 3, 7, Math.PI).translate(0.028, 0.004, side * 0.009), WHITE)),
		]),
	// A broken corner of a polystyrene fish box: its floor and two walls, the broken edges ragged.
	foam: () =>
		mergeGeometries([
			painted(new THREE.BoxGeometry(0.06, 0.008, 0.045).translate(0, 0.002, 0), WHITE),
			painted(new THREE.BoxGeometry(0.06, 0.03, 0.008).translate(0, 0.013, -0.0185), [0.9, 0.91, 0.9]),
			painted(new THREE.BoxGeometry(0.008, 0.03, 0.045).translate(-0.026, 0.013, 0), [0.88, 0.9, 0.9]),
			painted(new THREE.BoxGeometry(0.02, 0.018, 0.008).rotateY(0.3).translate(0.034, 0.008, -0.016), WHITE),
			painted(new THREE.BoxGeometry(0.025, 0.012, 0.02).rotateY(0.6).translate(0.05, 0.004, 0.03), [0.88, 0.9, 0.9]),
		]),
	// Lost gill net: a tangled heap of mesh lying in a hump on the water, with its float line and floats.
	net: () => {
		const MESH: Rgb = [0.18, 0.42, 0.36];
		const lift = (x: number, z: number) => 0.022 * Math.max(0, 1 - (x / 0.1) ** 2 - (z / 0.07) ** 2) + 0.002;
		const lines: THREE.BufferGeometry[] = [];
		for (let n = -4; n <= 4; n++) {
			// Strands one way and the other, each crooked across the heap.
			const across = Array.from({ length: 5 }, (_, k) => {
				const t = k / 4 - 0.5;
				const [x, z] = [t * 0.2 + 0.006 * Math.sin(n * 3 + k), n * 0.016 + 0.008 * Math.sin(k * 2.3 + n)];
				return [x, lift(x, z), z] as const;
			});
			const along = Array.from({ length: 4 }, (_, k) => {
				const t = k / 3 - 0.5;
				const [x, z] = [n * 0.022 + 0.008 * Math.sin(k * 1.7 + n), t * 0.15 + 0.006 * Math.cos(n * 2 + k)];
				return [x, lift(x, z), z] as const;
			});
			for (const path of [across, along]) for (let k = 1; k < path.length; k++) lines.push(painted(strand(path[k - 1] as never, path[k] as never, 0.003), n % 3 ? MESH : [0.22, 0.5, 0.44]));
		}
		const head = [-0.11, -0.04, 0.03, 0.1].map((x, k) => [x, 0.006, 0.075 + 0.01 * Math.sin(k * 2)] as const);
		for (let k = 1; k < head.length; k++) lines.push(painted(strand(head[k - 1] as never, head[k] as never, 0.005), [0.7, 0.68, 0.6]));
		return mergeGeometries([...lines, ...head.slice(0, 3).map(([x, , z]) => painted(new THREE.SphereGeometry(0.014, 6, 4).scale(1.4, 0.9, 1).translate(x + 0.035, 0.008, z), [0.95, 0.5, 0.12]))]);
	},
};

/** One piece of rubbish as it is drawn on the sea: three times life size, to be seen from a wheelhouse. */
export const rubbishShape = (id: RubbishId) => SHAPES[id]().scale(3, 3, 3);

/** Draws the rubbish near a point and takes pieces out. Every point it is asked about is in the world's own frame, before drift. */
export const createTrash = (scene: TessellateScene, options: { seed: number; isLand: (x: number, z: number) => boolean; taken: readonly string[] }) => {
	const material = scene.shader(vertexMany(1, 0.5), FRAGMENT);
	const taken = new Set(options.taken);
	const squares = new Map<string, Piece[]>();
	/**
	 * A mesh for each kind of rubbish in each square of sea: one out of view is not drawn. (One for each patch, as there
	 * used to be, left out more of what is behind the eye but cost some fifty draw calls a frame at the base, where a
	 * square costs a dozen or so and a few tens of thousands of small triangles more.) Each is laid where its pieces lie
	 * in the world, and the mesh itself is moved as the world slides under a drifting town, not its pieces one by one.
	 */
	const drawn = new Map<string, { mesh: THREE.InstancedMesh; pieces: Piece[]; square: string }>();
	const shapes = new Map<RubbishId, THREE.BufferGeometry>();
	const drift = { x: 0, z: 0 };
	let centre = { sx: NaN, sz: NaN };
	const placing = new THREE.Matrix4();
	const NONE: Piece[] = [];
	/** Lays the pieces of one mesh that are still in the water. */
	const lay = (one: { mesh: THREE.InstancedMesh; pieces: Piece[] }) => {
		let n = 0;
		for (const piece of one.pieces) if (!taken.has(piece.id)) one.mesh.setMatrixAt(n++, placing.makeRotationY(piece.turn).setPosition(piece.x, 0, piece.z));
		one.mesh.count = n;
		one.mesh.visible = n > 0;
		one.mesh.instanceMatrix.needsUpdate = true;
	};
	const draw = (square: string, pieces: readonly Piece[]) => {
		for (const piece of pieces) {
			const key = `${square}:${piece.kind}`;
			const one = drawn.get(key);
			if (one) one.pieces.push(piece);
			else drawn.set(key, { mesh: null as unknown as THREE.InstancedMesh, pieces: [piece], square });
		}
		for (const one of drawn.values()) {
			if (one.mesh) continue;
			const kind = (one.pieces[0] as Piece).kind;
			let shape = shapes.get(kind);
			if (!shape) shapes.set(kind, (shape = rubbishShape(kind)));
			one.mesh = scene.adopt(new THREE.InstancedMesh(shape, material, one.pieces.length));
			one.mesh.name = `trash:${kind}`;
			one.mesh.position.set(-drift.x, 0, -drift.z);
			// Measured with every piece there; a piece taken out leaves the bounds as they were.
			one.pieces.forEach((piece, n) => one.mesh.setMatrixAt(n, placing.makeRotationY(piece.turn).setPosition(piece.x, 0, piece.z)));
			scene.bound(one.mesh, { rides: true });
			lay(one);
		}
	};
	const undraw = (square: string) => {
		for (const [key, one] of drawn) {
			if (one.square !== square) continue;
			scene.drop(one.mesh);
			one.mesh.dispose();
			drawn.delete(key);
		}
	};
	return {
		/** Keeps the squares round a point of the world laid out, and lets go of those far behind. */
		roam(x: number, z: number) {
			const [sx, sz] = [Math.round(x / TRASH_SQUARE), Math.round(z / TRASH_SQUARE)];
			if (sx === centre.sx && sz === centre.sz) return;
			centre = { sx, sz };
			for (let dx = -1; dx <= 1; dx++) {
				for (let dz = -1; dz <= 1; dz++) {
					const key = `${sx + dx},${sz + dz}`;
					if (squares.has(key)) continue;
					const pieces = planTrash(options.seed, sx + dx, sz + dz, options.isLand);
					squares.set(key, pieces);
					draw(key, pieces);
				}
			}
			for (const key of [...squares.keys()]) {
				const [kx, kz] = key.split(",").map(Number) as [number, number];
				if (Math.abs(kx - sx) <= 1 && Math.abs(kz - sz) <= 1) continue;
				squares.delete(key);
				undraw(key);
			}
		},
		/** Takes out of the sea every piece within `reach` of a point; what was taken. */
		sweep(x: number, z: number, reach: number) {
			let got = NONE;
			for (const one of drawn.values()) {
				let hit = false;
				for (const piece of one.pieces) {
					if (Math.abs(piece.x - x) > reach || Math.abs(piece.z - z) > reach || taken.has(piece.id) || Math.hypot(piece.x - x, piece.z - z) > reach) continue;
					taken.add(piece.id);
					if (got === NONE) got = [];
					got.push(piece);
					hit = true;
				}
				if (hit) lay(one);
			}
			return got;
		},
		/** How far the nearest piece is from a point, or Infinity. */
		nearest(x: number, z: number) {
			let least = Infinity;
			for (const pieces of squares.values()) for (const piece of pieces) if (!taken.has(piece.id)) least = Math.min(least, Math.hypot(piece.x - x, piece.z - z));
			return least;
		},
		/** Slides it with the world under a town that has drifted `dx`, `dz`. */
		shift(dx: number, dz: number) {
			if (dx === drift.x && dz === drift.z) return;
			drift.x = dx;
			drift.z = dz;
			for (const { mesh } of drawn.values()) mesh.position.set(-dx, 0, -dz);
		},
		left() {
			let n = 0;
			for (const pieces of squares.values()) for (const piece of pieces) if (!taken.has(piece.id)) n++;
			return n;
		},
		pieces: () => [...squares.values()].flat().filter((piece) => !taken.has(piece.id)),
		/** What has been taken, for the save: the latest few thousand. */
		taken: () => [...taken].slice(-4000),
		dispose() {
			for (const { mesh } of drawn.values()) {
				scene.drop(mesh);
				mesh.dispose();
			}
			drawn.clear();
			for (const shape of shapes.values()) shape.dispose();
			shapes.clear();
			material.dispose();
		},
	};
};
