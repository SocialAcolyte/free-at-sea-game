/**
 * Things to gather: shells, pearls, ore and kelp on the seabed, wood and scrap afloat, wood, shells, stone and fruit
 * ashore, and fish in the shoals. Each lies at a fixed place in the world, is gone once taken, and comes back slowly.
 * Everything here is in the world's own metres; the meshes slide with the seabed as the town drifts.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { prop } from "./props";
import { floorAt } from "./seabed";
import { FRAGMENT, vertexMany } from "./shapes";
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
	/** One mesh for each kind of thing in each kind of place; a find's slot in it. */
	const pools = new Map<string, { mesh: THREE.InstancedMesh; ids: number[] }>();
	const slot = new Map<number, { mesh: THREE.InstancedMesh; at: number }>();
	for (const find of finds) {
		if (find.lies === "shoal") continue;
		const key = `${find.item}:${find.lies === "float" ? "float" : "still"}`;
		let pool = pools.get(key);
		if (!pool) {
			const count = finds.filter((other) => other.lies !== "shoal" && other.item === find.item && (other.lies === "float") === (find.lies === "float")).length;
			const mesh = scene.adopt(new THREE.InstancedMesh(prop(find.item), find.lies === "float" ? afloat : still, count));
			mesh.name = `harvest:${key}`;
			mesh.frustumCulled = false;
			pool = { mesh, ids: [] };
			pools.set(key, pool);
		}
		slot.set(find.id, { mesh: pool.mesh, at: pool.ids.length });
		pool.ids.push(find.id);
	}
	const placing = new THREE.Matrix4();
	const turn = new THREE.Quaternion();
	const UP = new THREE.Vector3(0, 1, 0);
	const show = (find: Find, on: boolean) => {
		const where = slot.get(find.id);
		if (!where) return;
		// Drawn at twice life size, so a shell can be seen from a swimmer's length away.
		const s = on ? 1.8 + 0.6 * hashed(find.id, 3) : 0;
		// Afloat, a thing sits a little into the water.
		placing.compose(new THREE.Vector3(find.x, find.lies === "float" ? -0.02 : find.y, find.z), turn.setFromAxisAngle(UP, hashed(find.id, 5) * Math.PI * 2), new THREE.Vector3(s, s, s));
		where.mesh.setMatrixAt(where.at, placing);
		where.mesh.instanceMatrix.needsUpdate = true;
	};
	for (const find of finds) show(find, !out.has(find.id));

	const ready = (find: Find) => !out.has(find.id);
	return {
		/** The nearest thing still there within `reach` of a point of the world; a shoal counts from its middle, out to `shoalReach`. */
		near(x: number, y: number, z: number, reach: number, shoalReach: number): Find | null {
			let best: Find | null = null;
			let nearest = Infinity;
			for (const find of finds) {
				if (!ready(find)) continue;
				const d = Math.hypot(find.x - x, find.y - y, find.z - z);
				const within = find.lies === "shoal" ? shoalReach : reach;
				if (d > within || d / within >= nearest) continue;
				best = find;
				nearest = d / within;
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
			for (const find of finds) {
				if (!ready(find)) continue;
				const [dx, dy, dz] = [find.x - x, find.y - y, find.z - z];
				const within = find.lies === "shoal" ? shoalReach : reach;
				if (Math.abs(dx) > within || Math.abs(dz) > within) continue;
				const d = Math.hypot(dx, dy, dz);
				if (d > within) continue;
				const facing = d > 1e-3 ? (dx * fx + dy * fy + dz * fz) / d : 1;
				if (d > within * 0.4 && facing < 0.3) continue;
				const score = d / within - 0.7 * Math.max(0, facing);
				if (score < least) [best, least] = [find, score];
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
			let best: (Find & { d: number }) | null = null;
			for (const find of finds) {
				if (!ready(find) || !lies.includes(find.lies)) continue;
				const d = Math.hypot(find.x - x, find.y - y, find.z - z);
				if (d < reach && (!best || d < best.d)) best = { ...find, d };
			}
			return best;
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
		},
	};
};
export type Harvest = ReturnType<typeof createHarvest>;
