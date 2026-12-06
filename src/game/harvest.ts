/**
 * Things to gather: shells, pearls, ore and kelp on the seabed, wood and scrap afloat, wood, shells, stone and fruit
 * ashore, and fish in the shoals. Each lies at a fixed place in the world, is gone once taken, and comes back slowly.
 * Everything here is in the world's own metres; the meshes slide with the seabed as the town drifts.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { prop } from "./props";
import { floorAt } from "./seabed";
import { FRAGMENT, painted, type Rgb, vertexMany } from "./shapes";
import type { ItemId } from "./survive";
import { fishAt, oreAt } from "./world";

/** Where a thing lies: on the seabed, afloat, on land, or swimming in a shoal. */
export type Lies = "bed" | "float" | "land" | "shoal";
export interface Find {
	id: number;
	item: ItemId;
	lies: Lies;
	x: number;
	y: number;
	z: number;
	/** How many it gives, and seconds until it is back. */
	gives: number;
	back: number;
}

/** Seconds a thing takes to come back once taken. */
export const BACK = 240;
export const SHOAL_BACK = 25;
/** The world is searched this far from its middle, in squares this wide. */
const REACH = 140;
const CELL = 9;
/** The squares the finds are drawn in. */
const SQUARE = 32;
/** What each climate holds: the share of seabed finds that are pearls, ore on rich ground and kelp where the fish are; the share of squares with something afloat, and how much of that is wood. Pearls and shells in the Tropics, scrap on the High Seas, ore and kelp in the Arctic. */
const CLIMATE: Record<string, { pearl: number; ore: number; kelp: number; afloat: number; wood: number }> = {
	lagoon: { pearl: 0.1, ore: 0.45, kelp: 0.35, afloat: 0.3, wood: 0.6 },
	"high-seas": { pearl: 0.05, ore: 0.6, kelp: 0.5, afloat: 0.46, wood: 0.35 },
	"north-swell": { pearl: 0.03, ore: 0.85, kelp: 0.75, afloat: 0.3, wood: 0.7 },
};

/** Stays where it is put: for what lies on the seabed and on land, many at once. */
const STILL_MANY = `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(position, 1.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/**
 * What shows where a find is, in the world and not on the page. Gulls keep to what floats: one glides round over each
 * piece within `GULLS.far` of the eye and one sits on the driftwood, so flotsam can be seen from a deck or a swimmer's
 * eye-level before the thing itself can. Scrap and shells catch the light: a glint on each within `GLINT.far`, which
 * flashes as the eye moves past it.
 */
const GULLS = { far: 9, most: 12, round: 0.45, high: 0.55, turn: 0.5 } as const;
const GLINT = { far: 1.25, most: 16, size: 0.05 } as const;
const GULL_WHITE: Rgb = [0.95, 0.95, 0.93];
const GULL_GREY: Rgb = [0.6, 0.64, 0.7];
const GULL_DARK: Rgb = [0.14, 0.14, 0.16];
const GULL_BILL: Rgb = [0.95, 0.72, 0.12];
const blob = (rx: number, ry: number, rz: number, x: number, y: number, z: number, tint: Rgb) => painted(new THREE.SphereGeometry(1, 8, 5).scale(rx, ry, rz).translate(x, y, z), tint);
/** A gull, bill along +x, at about two and a half times life so it reads from a hundred metres: gliding with its wings out and a little raised, or sitting with them folded. */
const gull = (gliding: boolean) => {
	const parts = [blob(0.06, 0.026, 0.028, 0, 0, 0, GULL_WHITE), blob(0.02, 0.019, 0.018, 0.058, 0.016, 0, GULL_WHITE), painted(new THREE.ConeGeometry(0.007, 0.03, 5).rotateZ(-Math.PI / 2).translate(0.088, 0.012, 0), GULL_BILL), blob(0.03, 0.006, 0.016, -0.07, 0.004, 0, GULL_DARK)];
	if (gliding) {
		for (const side of [1, -1]) {
			// The arm of the wing, grey, and the hand, swept back and black at the tip.
			parts.push(painted(new THREE.BoxGeometry(0.05, 0.006, 0.085).translate(0.004, 0, 0.042 * side).rotateX(-0.22 * side).translate(0, 0.012, 0), GULL_GREY));
			parts.push(painted(new THREE.BoxGeometry(0.036, 0.005, 0.08).translate(-0.012, 0, 0.04 * side).rotateY(-0.3 * side).rotateX(-0.05 * side).translate(0, 0.03, 0.083 * side), GULL_DARK));
		}
	} else {
		parts.push(blob(0.05, 0.016, 0.027, -0.012, 0.012, 0, GULL_GREY));
		// Two legs, to stand on what it has found.
		for (const side of [1, -1]) parts.push(painted(new THREE.BoxGeometry(0.004, 0.03, 0.004).translate(0.005, -0.035, 0.01 * side), GULL_BILL));
	}
	return mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part))) as THREE.BufferGeometry;
};
/** A glint: a four-pointed star, its tint past 1 so the light it throws is its own (see `FRAGMENT`'s lamp). */
const glintStar = () => {
	const sliver = (sx: number, sy: number) => painted(new THREE.OctahedronGeometry(1, 0).scale(sx, sy, 0.1), [1.5, 1.5, 1.4]);
	return mergeGeometries([sliver(1, 0.13), sliver(0.13, 1), sliver(0.3, 0.3)].map((part) => (part.index ? part.toNonIndexed() : part))) as THREE.BufferGeometry;
};

const hashed = (n: number, salt: number) => {
	const v = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
	return v - Math.floor(v);
};

interface Options {
	climate: string;
	/** How high the land stands at a point of the world; null where there is none. */
	ground: (x: number, z: number) => number | null;
	solid: (x: number, z: number) => boolean;
	shoals: readonly { x: number; y: number; z: number }[];
	/** What was taken and is not back yet: each find and the clock time it returns. */
	taken?: [number, number][];
	/** Where the barge lies on the seabed: plate and timber are strewn round it. */
	wreck?: { x: number; z: number };
	/** Seagrass meadows on the shelf, in the world: where a lagoon's cut weed is found, rather than on the deep floor. */
	meadows?: readonly { x: number; y: number; z: number }[];
}

export const createHarvest = (scene: TessellateScene, { climate, ground, solid, shoals, taken, wreck, meadows }: Options) => {
	const holds = CLIMATE[climate] ?? (CLIMATE["high-seas"] as (typeof CLIMATE)[string]);
	const finds: Find[] = [];
	const add = (item: ItemId, lies: Lies, x: number, y: number, z: number, gives: number, back = BACK) => {
		finds.push({ id: finds.length, item, lies, x, y, z, gives, back });
	};
	const span = Math.floor(REACH / CELL);
	for (let cx = -span; cx < span; cx++) {
		for (let cz = -span; cz < span; cz++) {
			const n = (cx + 64) * 128 + cz + 64;
			const at = (salt: number) => [(cx + hashed(n, salt)) * CELL, (cz + hashed(n, salt + 0.5)) * CELL] as const;
			// The seabed: ore where the ground is rich, kelp where the fish are, shells everywhere and a pearl now and then.
			for (let k = 0; k < 2; k++) {
				if (hashed(n, k * 7 + 1) > (k ? 0.4 : 0.72)) continue;
				const [x, z] = at(k * 7 + 2);
				if (ground(x, z) !== null) continue;
				const pick = hashed(n, k * 7 + 4);
				const other = hashed(n, k * 7 + 5);
				// Wreckage and loose rock lie about everywhere, so nothing a build takes is out of reach on open ocean.
				const item: ItemId = oreAt(x, z) > 0.5 && pick < holds.ore ? "ore" : fishAt(x, z) > 0.45 && pick < holds.kelp ? "kelp" : other < holds.pearl ? "pearl" : other > 0.8 ? "scrap" : other > 0.66 ? "stone" : "shell";
				// In a lagoon the weed is seagrass, and seagrass grows in the meadows on the shelf: the find is put in one (it keeps its number).
				const meadow = item === "kelp" && climate === "lagoon" && meadows?.length ? meadows[Math.floor(hashed(n, k * 7 + 6) * meadows.length)] : undefined;
				if (meadow) add(item, "bed", meadow.x + (hashed(n, k * 7 + 8) - 0.5) * 0.6, meadow.y, meadow.z + (hashed(n, k * 7 + 9) - 0.5) * 0.6, 1);
				else add(item, "bed", x, floorAt(x, z), z, item === "kelp" ? 2 : item === "ore" && pick < 0.25 ? 2 : 1);
			}
			// Afloat: driftwood and wreckage.
			if (hashed(n, 31) < holds.afloat) {
				const [x, z] = at(32);
				const pick = hashed(n, 33);
				if (ground(x, z) === null) add(pick > 0.92 ? "fruit" : pick < holds.wood * 0.92 ? "wood" : "scrap", "float", x, 0, z, hashed(n, 34) < 0.4 ? 2 : 1);
			}
			// Ashore: driftwood and shells on the sand, stone and fruit higher up.
			for (let k = 0; k < 14; k++) {
				const [x, z] = at(40 + k * 3);
				const h = ground(x, z);
				if (h === null || h < 0.08 || solid(x, z)) continue;
				const tilt = Math.max(Math.abs((ground(x + 0.4, z) ?? h) - h), Math.abs((ground(x, z + 0.4) ?? h) - h));
				if (tilt > 0.5) continue;
				const pick = hashed(n, 41 + k * 3);
				if (h < 0.8) {
					// Driftwood and scrap lie with their waterline at 0: on the sand they are lifted clear of it.
					if (pick < 0.45) add("wood", "land", x, h + 0.02, z, 2);
					else if (pick < 0.75) add("shell", "land", x, h, z, 1);
				} else if (pick < 0.1) add("stone", "land", x, h, z, 1);
				else if (pick < 0.2) add("fruit", "land", x, h, z, 2, 180);
			}
		}
	}
	shoals.forEach((shoal) => add("fish", "shoal", shoal.x, shoal.y, shoal.z, 1, SHOAL_BACK));
	// Round the wreck: what spilled when it went down. Added last, so every older find keeps its number.
	if (wreck) {
		for (let k = 0; k < 14; k++) {
			const [a, r] = [k * 2.4 + hashed(k, 71) * 0.8, 1.6 + hashed(k, 72) * 4.2];
			const [x, z] = [wreck.x + r * Math.cos(a), wreck.z + r * Math.sin(a)];
			if (ground(x, z) === null) add(k % 3 === 2 ? "wood" : "scrap", "bed", x, floorAt(x, z), z, k % 4 === 0 ? 2 : 1, BACK * 2);
		}
	}

	const still = scene.shader(STILL_MANY, FRAGMENT);
	const afloat = scene.shader(vertexMany(1, 0.6), FRAGMENT);
	const out = new Map<number, number>(taken ?? []);
	/**
	 * One mesh for each kind of thing in each kind of place in each square of the world, and a find's slot in it. In
	 * squares, so that only those in view are drawn; and what is on the seabed apart from what is ashore, because the
	 * sea hides the one from above and not the other (see the scene's `Traits`).
	 */
	const pools = new Map<string, { mesh: THREE.InstancedMesh; ids: number[]; lies: Lies }>();
	const slot = new Map<number, { mesh: THREE.InstancedMesh; at: number }>();
	const keyOf = (find: Find) => `${find.item}:${find.lies}:${Math.floor(find.x / SQUARE)},${Math.floor(find.z / SQUARE)}`;
	const sorted = new Map<string, Find[]>();
	for (const find of finds) {
		if (find.lies === "shoal") continue;
		const list = sorted.get(keyOf(find));
		if (list) list.push(find);
		else sorted.set(keyOf(find), [find]);
	}
	for (const [key, list] of sorted) {
		const first = list[0] as Find;
		const mesh = scene.adopt(new THREE.InstancedMesh(prop(first.item), first.lies === "float" ? afloat : still, list.length));
		mesh.name = `harvest:${first.item}:${first.lies === "float" ? "float" : "still"}`;
		pools.set(key, { mesh, ids: list.map((find) => find.id), lies: first.lies });
		list.forEach((find, at) => slot.set(find.id, { mesh, at }));
	}
	const placing = new THREE.Matrix4();
	const turn = new THREE.Quaternion();
	const UP = new THREE.Vector3(0, 1, 0);
	const [spot, size] = [new THREE.Vector3(), new THREE.Vector3()];
	const show = (find: Find, on: boolean) => {
		const where = slot.get(find.id);
		if (!where) return;
		// Drawn at twice life size, so a shell can be seen from a swimmer's length away.
		const s = on ? 1.8 + 0.6 * hashed(find.id, 3) : 0;
		// Afloat, a thing sits a little into the water.
		placing.compose(spot.set(find.x, find.lies === "float" ? -0.02 : find.y, find.z), turn.setFromAxisAngle(UP, hashed(find.id, 5) * Math.PI * 2), size.set(s, s, s));
		where.mesh.setMatrixAt(where.at, placing);
		where.mesh.instanceMatrix.needsUpdate = true;
	};
	// Measured with everything there, so a square's bounds hold whatever comes back to it.
	for (const find of finds) show(find, true);
	for (const { mesh, lies } of pools.values()) scene.bound(mesh, lies === "bed" ? { sunk: true } : { rides: lies === "float" });
	for (const find of finds) if (out.has(find.id)) show(find, false);

	const ready = (find: Find) => !out.has(find.id);
	// The gulls and the glints: a few of each, put where the nearest finds are and moved each frame.
	const birds = { glide: scene.adopt(new THREE.InstancedMesh(gull(true), still, GULLS.most)), sit: scene.adopt(new THREE.InstancedMesh(gull(false), afloat, GULLS.most)) };
	const glints = scene.adopt(new THREE.InstancedMesh(glintStar(), still, GLINT.most));
	const extras = [birds.glide, birds.sit, glints];
	birds.glide.name = "gull:glide";
	birds.sit.name = "gull:sit";
	glints.name = "glint";
	for (const mesh of extras) {
		mesh.frustumCulled = false;
		mesh.count = 0;
	}
	/** The finds marked just now, and when and from where they were picked: looked at again each second, and whenever the eye has gone on. */
	let marked = { at: -10, x: 0, z: 0, floats: [] as Find[], bright: [] as Find[] };
	const [lean, yaw, bank] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
	const ALONG = new THREE.Vector3(1, 0, 0);
	// The finds by where they lie, in squares, so that what is in reach of a hand is found among a few dozen of them
	// and not by going through every one in the world each frame.
	const GRID = 16;
	const gridKey = (gx: number, gz: number) => (gx + 512) * 1024 + gz + 512;
	const grid = new Map<number, Find[]>();
	for (const find of finds) {
		const key = gridKey(Math.floor(find.x / GRID), Math.floor(find.z / GRID));
		const list = grid.get(key);
		if (list) list.push(find);
		else grid.set(key, [find]);
	}
	return {
		/**
		 * Draws the gulls and the glints for this frame. `eye` is the eye in the world's metres, and `facing` the way it
		 * looks, for the glints to face.
		 */
		attend(time: number, eye: { x: number; y: number; z: number }, facing: THREE.Quaternion) {
			if (time - marked.at > 1 || time < marked.at || Math.hypot(eye.x - marked.x, eye.z - marked.z) > 0.4) {
				const near = (lies: (find: Find) => boolean, far: number, most: number) =>
					finds
						.filter((find) => ready(find) && lies(find) && Math.abs(find.x - eye.x) < far && Math.abs(find.z - eye.z) < far && Math.hypot(find.x - eye.x, find.y - eye.y, find.z - eye.z) < far)
						.sort((p, q) => Math.hypot(p.x - eye.x, p.z - eye.z) - Math.hypot(q.x - eye.x, q.z - eye.z))
						.slice(0, most);
				marked = { at: time, x: eye.x, z: eye.z, floats: near((find) => find.lies === "float", GULLS.far, GULLS.most), bright: near((find) => find.lies !== "shoal" && (find.item === "scrap" || find.item === "shell"), GLINT.far, GLINT.most) };
			}
			let sitting = 0;
			marked.floats.forEach((find, n) => {
				// Round and round over it, banked into the turn, rising and falling a little.
				const a = time * GULLS.turn * (find.id % 2 ? 1 : -1) + find.id * 1.9;
				const way = find.id % 2 ? 1 : -1;
				spot.set(find.x + GULLS.round * Math.cos(a), GULLS.high + 0.08 * Math.sin(time * 0.6 + find.id), find.z + GULLS.round * Math.sin(a));
				yaw.setFromAxisAngle(UP, -(a + (way * Math.PI) / 2));
				bank.setFromAxisAngle(ALONG, way * 0.4);
				placing.compose(spot, lean.copy(yaw).multiply(bank), size.setScalar(1));
				birds.glide.setMatrixAt(n, placing);
				if (find.item !== "wood") return;
				// On the wood itself, looking about.
				placing.compose(spot.set(find.x, 0.075, find.z), yaw.setFromAxisAngle(UP, find.id * 2.3 + 0.5 * Math.sin(time * 0.4 + find.id)), size.setScalar(1));
				birds.sit.setMatrixAt(sitting++, placing);
			});
			birds.glide.count = marked.floats.length;
			birds.sit.count = sitting;
			let lit = 0;
			for (const find of marked.bright) {
				// It flashes as the light comes off it toward the eye: with the eye's own movement, and a little by itself.
				const flash = Math.max(0, Math.sin(time * 1.7 + find.id * 2.4 + eye.x * 3.1 + eye.y * 2.7 + eye.z * 2.3)) ** 4;
				if (flash < 0.06) continue;
				placing.compose(spot.set(find.x, find.y + (find.lies === "float" ? 0.06 : 0.045), find.z), facing, size.setScalar(GLINT.size * flash));
				glints.setMatrixAt(lit++, placing);
			}
			glints.count = lit;
			for (const mesh of extras) mesh.instanceMatrix.needsUpdate = true;
		},
		/**
		 * Lays driftwood afloat at points of the world, for a new save's first minutes: each is a find like any other but
		 * does not come back once taken. Called once for a world, with the same points each time it is opened.
		 */
		strew(points: readonly { x: number; z: number }[]) {
			if (!points.length) return;
			const mesh = scene.adopt(new THREE.InstancedMesh(prop("wood"), afloat, points.length));
			mesh.name = "harvest:wood:float";
			mesh.frustumCulled = false;
			mesh.position.copy(birds.glide.position);
			pools.set("wood:strewn", { mesh, ids: [], lies: "float" });
			points.forEach((point, n) => {
				const find: Find = { id: finds.length, item: "wood", lies: "float", x: point.x, y: 0, z: point.z, gives: 1, back: 1e9 };
				finds.push(find);
				// In the squares too, or no hand would find it.
				const key = gridKey(Math.floor(find.x / GRID), Math.floor(find.z / GRID));
				const list = grid.get(key);
				if (list) list.push(find);
				else grid.set(key, [find]);
				slot.set(find.id, { mesh, at: n });
				show(find, !out.has(find.id));
			});
			marked.at = -10;
		},
		/** For tests: where the gulls and the glints are drawn now. */
		marks: () => ({ gulls: marked.floats.map((find) => ({ id: find.id, item: find.item, x: find.x, z: find.z })), sitting: birds.sit.count, glints: glints.count, bright: marked.bright.map((find) => find.id) }),
		/** The nearest thing still there within `reach` of a point of the world; a shoal counts from its middle, out to `shoalReach`. */
		near(x: number, y: number, z: number, reach: number, shoalReach: number): Find | null {
			let best: Find | null = null;
			let nearest = Infinity;
			const most = Math.max(reach, shoalReach);
			for (let gx = Math.floor((x - most) / GRID); gx <= Math.floor((x + most) / GRID); gx++) {
				for (let gz = Math.floor((z - most) / GRID); gz <= Math.floor((z + most) / GRID); gz++) {
					const list = grid.get(gridKey(gx, gz));
					if (!list) continue;
					for (const find of list) {
						if (!ready(find)) continue;
						const d = Math.sqrt((find.x - x) ** 2 + (find.y - y) ** 2 + (find.z - z) ** 2);
						const within = find.lies === "shoal" ? shoalReach : reach;
						// Of two as near for their reach, the one with the lower number, as when they were gone through in order.
						if (d > within || d / within > nearest || (d / within === nearest && best && find.id > best.id)) continue;
						best = find;
						nearest = d / within;
					}
				}
			}
			return best;
		},
		/**
		 * What the hand would take: of the things within `reach` of the eye, the one most nearly looked at. Anything within
		 * arm's length counts wherever the eyes are; further off it must be ahead. `fx`, `fy`, `fz` is the way the eyes look.
		 */
		aimed(x: number, y: number, z: number, fx: number, fy: number, fz: number, reach: number, shoalReach: number): Find | null {
			let best: Find | null = null;
			let least = Infinity;
			const most = Math.max(reach, shoalReach);
			for (let gx = Math.floor((x - most) / GRID); gx <= Math.floor((x + most) / GRID); gx++) {
				for (let gz = Math.floor((z - most) / GRID); gz <= Math.floor((z + most) / GRID); gz++) {
					const list = grid.get(gridKey(gx, gz));
					if (!list) continue;
					for (const find of list) {
						if (!ready(find)) continue;
						const dx = find.x - x;
						const dy = find.y - y;
						const dz = find.z - z;
						const within = find.lies === "shoal" ? shoalReach : reach;
						if (Math.abs(dx) > within || Math.abs(dz) > within) continue;
						const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
						if (d > within) continue;
						const facing = d > 1e-3 ? (dx * fx + dy * fy + dz * fz) / d : 1;
						if (d > within * 0.4 && facing < 0.3) continue;
						const score = d / within - 0.7 * Math.max(0, facing);
						if (score < least || (score === least && best && find.id < best.id)) {
							best = find;
							least = score;
						}
					}
				}
			}
			return best;
		},
		/** A find by its number, and whether it is there to take. */
		get: (id: number): Find | null => finds[id] ?? null,
		ready: (id: number) => finds[id] !== undefined && !out.has(id),
		/** Everything of a kind that is there now within `reach` of a point, nearest first: for the chart and the crane. */
		around(x: number, z: number, reach: number, lies: readonly Lies[]) {
			return finds
				.filter((find) => ready(find) && lies.includes(find.lies) && Math.hypot(find.x - x, find.z - z) < reach)
				.sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z));
		},
		/** The nearest thing still there, however far, out to `reach`: for pointing the way. Shoals too, when `fish` is asked for. */
		nearest(x: number, y: number, z: number, reach: number, lies: readonly Lies[]): (Find & { d: number }) | null {
			let best: Find | null = null;
			let least = reach;
			for (const find of finds) {
				if (out.has(find.id) || !lies.includes(find.lies)) continue;
				const dx = find.x - x;
				const dz = find.z - z;
				if (Math.abs(dx) >= least || Math.abs(dz) >= least) continue;
				const dy = find.y - y;
				const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
				if (d < least) {
					best = find;
					least = d;
				}
			}
			return best ? { ...best, d: least } : null;
		},
		/** Takes a find: it is gone until the clock reaches `now` and its time back. */
		take(id: number, now: number) {
			const find = finds[id];
			if (!find || out.has(id)) return false;
			out.set(id, now + find.back);
			show(find, false);
			return true;
		},
		/** Brings back whatever is due. `now` is the world's clock, in seconds. */
		tick(now: number) {
			for (const [id, back] of out) {
				if (now < back) continue;
				out.delete(id);
				const find = finds[id];
				if (find) show(find, true);
			}
		},
		/** Slides everything with the world under a town that has drifted `dx`, `dz`. */
		shift(dx: number, dz: number) {
			for (const { mesh } of pools.values()) mesh.position.set(-dx, 0, -dz);
			for (const mesh of extras) mesh.position.set(-dx, 0, -dz);
		},
		/** What is taken and when it is back, for the save. */
		state: (): [number, number][] => [...out].map(([id, back]) => [id, Math.round(back)]),
		/** For tests: how many of each there are, and how many are gone. */
		debug: () => ({
			total: finds.length,
			taken: out.size,
			kinds: finds.reduce<Record<string, number>>((sum, find) => {
				const key = `${find.item}:${find.lies}`;
				sum[key] = (sum[key] ?? 0) + 1;
				return sum;
			}, {}),
		}),
		/** For tests: the nearest find of a kind to a point, taken or not. */
		find(item: ItemId, lies: Lies, x: number, z: number) {
			return finds.filter((find) => find.item === item && find.lies === lies && ready(find)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] ?? null;
		},
		dispose() {
			for (const { mesh } of pools.values()) {
				scene.drop(mesh);
				mesh.geometry.dispose();
				mesh.dispose();
			}
			pools.clear();
			for (const mesh of extras) {
				scene.drop(mesh);
				mesh.geometry.dispose();
				mesh.dispose();
			}
		},
	};
};
export type Harvest = ReturnType<typeof createHarvest>;
