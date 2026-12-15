/**
 * The living bottom: rocks, coral and plants as places to live, and the animals that live in each. Reef fish school
 * round coral, small silver fish over the seagrass and in the kelp, perch among the kelp of cold water; crabs walk the
 * rocks and the sand, starfish and urchins sit on the rock.
 *
 * The world is cut into square patches. A patch's wild growth is laid from the world's seed and its water (warm or
 * cold), the same every time, so a patch dropped when the eye has gone and laid again on its return is as it was. What
 * a player plants or lets go marks the patch as touched: it is kept from then on, and grows.
 *
 * Everything grows toward what the patch can hold. A coral or a plant grows from a sprig to full size, and once grown
 * sends out more onto free bottom near it; each kind of animal fills a patch up to what its homes there can carry, as
 * a sum of each home's worth to it by how far grown that home is. A player sees a planted patch fill in: the sprig
 * grows, fish come to it, and it spreads.
 *
 * The model (`EcologyModel`) is plain arithmetic, tested on its own; `createEcology` draws it: one instanced mesh for
 * each kind of growth and of animal, the fish schooled by boids.ts.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { Boids, HIDE, PECK, type Waters } from "./boids";
import { LIVING as FRAGMENT, type Rgb } from "./shapes";

// ---------------------------------------------------------------------------------------------------------------
// What grows and what lives
// ---------------------------------------------------------------------------------------------------------------

export type PlantKind = "branch" | "brain" | "table" | "fan" | "kelp" | "seagrass" | "rock";
export type FishKind = "damsel" | "anthias" | "silverside" | "perch";
export type CritterKind = "crab" | "starfish" | "urchin";
export type LifeKind = FishKind | CritterKind;
/** A patch's kind of bottom, as it is laid wild. */
export type Ground = "reef" | "meadow" | "kelp" | "rock" | "sand";

export interface PlantSpec {
	label: string;
	/** Which water it grows in: warm, cold, or either (null). Out of it, it grows a fifth as fast and never spreads. */
	warm: boolean | null;
	/** The share of its full size it grows a second. */
	grow: number;
	/** The chance a second that a grown one sends out another. */
	spread: number;
	/** How far off it sends them, and how far apart it keeps from its neighbours. */
	reach: number;
	/** Its full size, smallest and largest, in world units (its height for kelp, its breadth for the rest). */
	size: readonly [number, number];
}
export const PLANTS: Record<PlantKind, PlantSpec> = {
	branch: { label: "Branching Coral", warm: true, grow: 1 / 90, spread: 1 / 240, reach: 0.3, size: [0.16, 0.28] },
	brain: { label: "Brain Coral", warm: true, grow: 1 / 150, spread: 1 / 600, reach: 0.3, size: [0.12, 0.24] },
	table: { label: "Table Coral", warm: true, grow: 1 / 120, spread: 1 / 400, reach: 0.36, size: [0.13, 0.24] },
	fan: { label: "Sea Fan", warm: true, grow: 1 / 100, spread: 1 / 400, reach: 0.35, size: [0.14, 0.24] },
	kelp: { label: "Kelp", warm: false, grow: 1 / 45, spread: 1 / 90, reach: 0.45, size: [1.3, 2.8] },
	seagrass: { label: "Seagrass", warm: null, grow: 1 / 30, spread: 1 / 40, reach: 0.22, size: [0.7, 1.1] },
	rock: { label: "Rock", warm: null, grow: 1, spread: 0, reach: 0.3, size: [0.08, 0.34] },
};
export const PLANT_KINDS = Object.keys(PLANTS) as PlantKind[];

export interface LifeSpec {
	label: string;
	fish: boolean;
	/** What each home is worth to it: how many it carries, fully grown. `sand` is a bare patch's own worth. */
	homes: Partial<Record<PlantKind | "sand", number>>;
	/** How many a second come to a patch that can hold them and has none; and how fast they breed toward what it holds. */
	arrive: number;
	breed: number;
	/** Its length in world units. */
	length: number;
	/** Its entry in the field guide (fieldguide.ts). */
	guide: string;
	/** Lives only in cold water (a saithe is no reef fish): warm patches carry none. */
	cold?: boolean;
	/** For a fish: how high over the bottom it swims, and how far it roams from its home. */
	over?: readonly [number, number];
	roam?: number;
}
export const LIFE: Record<LifeKind, LifeSpec> = {
	damsel: { label: "Blue Chromis", guide: "chromis", fish: true, homes: { branch: 6, table: 2, brain: 1.5 }, arrive: 1 / 6, breed: 0.08, length: 0.032, over: [0.12, 0.3], roam: 0.2 },
	anthias: { label: "Sea Goldie", guide: "anthias", fish: true, homes: { table: 5, fan: 3, branch: 1.5 }, arrive: 1 / 8, breed: 0.07, length: 0.04, over: [0.2, 0.45], roam: 0.42 },
	silverside: { label: "Silverside", guide: "silverside", fish: true, homes: { seagrass: 3, kelp: 1.5 }, arrive: 1 / 5, breed: 0.1, length: 0.028, over: [0.12, 0.35], roam: 0.7 },
	perch: { label: "Saithe", guide: "pollock", cold: true, fish: true, homes: { kelp: 2.2, rock: 0.4 }, arrive: 1 / 10, breed: 0.05, length: 0.06, over: [0.3, 1.2], roam: 0.8 },
	crab: { label: "Rock Crab", guide: "rockcrab", fish: false, homes: { rock: 1.6, sand: 0.4, kelp: 0.3 }, arrive: 1 / 12, breed: 0.04, length: 0.04 },
	starfish: { label: "Sea Star", guide: "seastar", fish: false, homes: { rock: 1, brain: 0.5, seagrass: 0.25 }, arrive: 1 / 20, breed: 0.02, length: 0.05 },
	urchin: { label: "Sea Urchin", guide: "urchin", fish: false, homes: { rock: 0.9, kelp: 0.5 }, arrive: 1 / 20, breed: 0.02, length: 0.035 },
};
export const LIFE_KINDS = Object.keys(LIFE) as LifeKind[];
export const FISH_KINDS = LIFE_KINDS.filter((k) => LIFE[k].fish) as FishKind[];
export const CRITTER_KINDS = LIFE_KINDS.filter((k) => !LIFE[k].fish) as CritterKind[];

/** A patch's side, world units (18 m). */
export const PATCH = 1.5;
/** The most growing things on a patch, and the most of any one animal. */
export const PATCH_PLANTS = 24;
export const PATCH_MOST = 26;

export interface Plant {
	kind: PlantKind;
	x: number;
	z: number;
	/** Its full size (see `PlantSpec.size`). */
	size: number;
	/** How far grown, 0 to 1. */
	grown: number;
	/** Which way it is turned, and a number of its own for its colour. */
	turn: number;
	tone: number;
}
export interface Patch {
	ix: number;
	iz: number;
	ground: Ground;
	/** How warm its water is, 0 to 1. */
	warm: number;
	plants: Plant[];
	/** How many of each animal it holds, fractions and all. */
	pop: Record<LifeKind, number>;
	/** Planted in or let go into by a player: kept when the eye is far. */
	touched: boolean;
	/** Something a player planted grows on it: the arrival of each animal there is told. */
	owned?: boolean;
}

/** A number from 0 to 1 for whole numbers, the same every time. */
export const hash3 = (a: number, b: number, c: number) => {
	let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	h ^= h >>> 16;
	return (h >>> 0) / 4294967296;
};
/** A stream of numbers from 0 to 1 from a seed: the same seed, the same stream. */
export const stream = (seed: number) => {
	let s = seed | 0;
	return () => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};
const none = (): Record<LifeKind, number> => ({ damsel: 0, anthias: 0, silverside: 0, perch: 0, crab: 0, starfish: 0, urchin: 0 });

/** What kind of bottom a patch is, wild: patches come in neighbourhoods three across, so reefs and meadows are wider than one. */
export const groundOf = (ix: number, iz: number, seed: number, warm: number): Ground => {
	const zone = 0.7 * hash3(Math.floor(ix / 3), Math.floor(iz / 3), seed) + 0.3 * hash3(ix, iz, seed + 1);
	if (warm > 0.5) return zone < 0.34 ? "reef" : zone < 0.56 ? "meadow" : zone < 0.7 ? "rock" : "sand";
	return zone < 0.4 ? "kelp" : zone < 0.6 ? "rock" : zone < 0.72 ? "meadow" : "sand";
};

/** What grows wild on a kind of bottom: each kind and how many, at most. */
const WILD: Record<Ground, readonly (readonly [PlantKind, number])[]> = {
	reef: [
		["rock", 3],
		["branch", 6],
		["brain", 3],
		["table", 3],
		["fan", 3],
	],
	meadow: [
		["seagrass", 16],
		["rock", 1],
	],
	kelp: [
		["kelp", 6],
		["rock", 3],
		["seagrass", 1],
	],
	rock: [
		["rock", 5],
		["fan", 1],
	],
	sand: [["rock", 1]],
};

/** Whether a kind of growth is at home in water this warm. */
export const suited = (kind: PlantKind, warm: number) => PLANTS[kind].warm === null || PLANTS[kind].warm === warm > 0.5;

/** What each animal's homes on a patch carry: the sum of each home's worth by how far it is grown. */
export const carrying = (patch: Pick<Patch, "plants"> & { warm?: number }, kind: LifeKind) => {
	const homes = LIFE[kind].homes;
	if (LIFE[kind].cold && (patch.warm ?? 0) > 0.5) return 0;
	let k = 0;
	for (const p of patch.plants) k += (homes[p.kind] ?? 0) * p.grown;
	// Bare sand carries a little of what lives on sand, the less the more grows on it.
	k += (homes.sand ?? 0) * Math.max(0, 1 - patch.plants.length / 6);
	return Math.min(PATCH_MOST, k);
};

export interface EcologyOptions {
	seed: number;
	/** How warm the water is at a point, 0 to 1. */
	warmAt: (x: number, z: number) => number;
	/** How rocky the bottom is at a point, 0 to 1 (the seabed's own ground): rocky ground is laid as rock, or kelp in cold water. */
	rockyAt?: (x: number, z: number) => number;
}

/** A player's patch as the save keeps it: where, its growth, how many of each animal, and whether they planted in it. */
export type SavedPatch = [ix: number, iz: number, plants: [kind: number, x: number, z: number, size: number, grown: number, turn: number, tone: number][], pop: number[], owned: 0 | 1];
const r3 = (v: number) => Math.round(v * 1000) / 1000;
/** The whole of the living bottom a save keeps: the touched patches, and the ground cleared (dug, drained, mined) where nothing grows back. */
export interface SavedLife {
	patches: SavedPatch[];
	cleared: [x: number, z: number, r: number][];
}

/** Something that has come to live in what a player planted: for the news. */
export interface Arrival {
	life: LifeKind;
	x: number;
	z: number;
}

export class EcologyModel {
	readonly patches = new Map<string, Patch>();
	seed: number;
	readonly warmAt: (x: number, z: number) => number;
	readonly rockyAt: (x: number, z: number) => number;
	private random: () => number;
	/** What has moved into a player's planting since last asked (`arrivals`). */
	private arrived: Arrival[] = [];
	/** Ground cleared of growth, where nothing spreads back by itself: [x, z, r]. */
	cleared: [number, number, number][] = [];
	/** Goes up whenever something is planted, spreads or is dropped: the drawing is laid again. */
	version = 0;

	constructor({ seed, warmAt, rockyAt }: EcologyOptions) {
		this.seed = seed;
		this.warmAt = warmAt;
		this.rockyAt = rockyAt ?? (() => 0);
		this.random = stream(seed * 7 + 1);
	}

	static key(ix: number, iz: number) {
		return `${ix},${iz}`;
	}

	/** A patch as it is laid wild: its growth from the seed, its animals near what it carries. */
	wild(ix: number, iz: number): Patch {
		const [cx, cz] = [(ix + 0.5) * PATCH, (iz + 0.5) * PATCH];
		const warm = this.warmAt(cx, cz);
		// Where the seabed itself is rock, coral grows on it in warm water and kelp holds on to it in cold, with bare rock
		// between.
		const rocky = this.rockyAt(cx, cz) > 0.5;
		const ground = rocky ? (hash3(ix, iz, this.seed + 3) < 0.3 ? "rock" : warm > 0.5 ? "reef" : "kelp") : groundOf(ix, iz, this.seed, warm);
		const plants: Plant[] = [];
		let n = 0;
		for (const [kind, most] of WILD[ground]) {
			if (!suited(kind, warm)) continue;
			const count = Math.round(most * (0.4 + 0.6 * hash3(ix, iz, this.seed + 11 + n)));
			for (let k = 0; k < count; k++, n++) {
				const r = (seed: number) => hash3(ix * 31 + k, iz * 17 + n, this.seed + seed);
				const spec = PLANTS[kind];
				// A reef grows in heads: its coral crowds round two or three knots on the patch, as a bommie is crowded. The rest
				// is scattered over the patch.
				let [x, z] = [cx + (r(2) - 0.5) * PATCH * 0.92, cz + (r(3) - 0.5) * PATCH * 0.92];
				if (ground === "reef" || ground === "kelp") {
					const knot = Math.floor(r(8) * 3);
					const [kx, kz] = [cx + (hash3(ix, iz * 3 + knot, this.seed + 50) - 0.5) * PATCH * 0.6, cz + (hash3(ix * 3 + knot, iz, this.seed + 51) - 0.5) * PATCH * 0.6];
					const [a, d] = [r(2) * Math.PI * 2, Math.sqrt(r(3)) * (ground === "reef" ? 0.32 : 0.45)];
					[x, z] = [kx + Math.cos(a) * d, kz + Math.sin(a) * d];
				}
				if (plants.some((p) => Math.hypot(p.x - x, p.z - z) < Math.min(spec.reach, PLANTS[p.kind].reach) * 0.4)) continue;
				plants.push({ kind, x, z, size: spec.size[0] + (spec.size[1] - spec.size[0]) * r(4), grown: 0.55 + 0.45 * r(5), turn: r(6) * Math.PI * 2, tone: r(7) });
			}
		}
		const patch: Patch = { ix, iz, ground, warm, plants, pop: none(), touched: false };
		for (const kind of LIFE_KINDS) patch.pop[kind] = carrying(patch, kind) * (0.6 + 0.3 * hash3(ix, iz, this.seed + 40 + LIFE_KINDS.indexOf(kind)));
		return patch;
	}

	/** The patch over a point, laid if it was not. */
	patchAt(x: number, z: number) {
		const [ix, iz] = [Math.floor(x / PATCH), Math.floor(z / PATCH)];
		const key = EcologyModel.key(ix, iz);
		let patch = this.patches.get(key);
		if (!patch) {
			patch = this.wild(ix, iz);
			this.patches.set(key, patch);
			this.version++;
		}
		return patch;
	}

	/** Lays the patches within `near` of a point, and drops untouched ones beyond `far`. */
	around(x: number, z: number, near: number, far: number) {
		const reach = Math.ceil(near / PATCH);
		const [ix, iz] = [Math.floor(x / PATCH), Math.floor(z / PATCH)];
		for (let dx = -reach; dx <= reach; dx++)
			for (let dz = -reach; dz <= reach; dz++) {
				const [px, pz] = [(ix + dx + 0.5) * PATCH, (iz + dz + 0.5) * PATCH];
				if (Math.hypot(px - x, pz - z) <= near) this.patchAt(px, pz);
			}
		for (const [key, patch] of this.patches) {
			if (patch.touched) continue;
			if (Math.hypot((patch.ix + 0.5) * PATCH - x, (patch.iz + 0.5) * PATCH - z) > far) {
				this.patches.delete(key);
				this.version++;
			}
		}
	}

	/** Whether there is room at a point for a kind of growth: on a patch not full, clear of what grows there. */
	room(kind: PlantKind, x: number, z: number) {
		const patch = this.patchAt(x, z);
		if (patch.plants.length >= PATCH_PLANTS) return false;
		const reach = PLANTS[kind].reach * 0.45;
		// Its neighbours are on this patch or the next ones: asked of the eight round it as well.
		for (let dx = -1; dx <= 1; dx++)
			for (let dz = -1; dz <= 1; dz++) {
				const next = this.patches.get(EcologyModel.key(patch.ix + dx, patch.iz + dz));
				if (next?.plants.some((p) => Math.hypot(p.x - x, p.z - z) < Math.max(reach, PLANTS[p.kind].reach * 0.45))) return false;
			}
		return true;
	}

	/** Plants a sprig of a kind of growth at a point (or a rock, whole). The plant, or null when there is no room. */
	plant(kind: PlantKind, x: number, z: number, grown = 0.08, byPlayer = true): Plant | null {
		if (!this.room(kind, x, z)) return null;
		const patch = this.patchAt(x, z);
		const spec = PLANTS[kind];
		const r = this.random;
		const plant: Plant = { kind, x, z, size: spec.size[0] + (spec.size[1] - spec.size[0]) * r(), grown: kind === "rock" ? 1 : grown, turn: r() * Math.PI * 2, tone: r() };
		patch.plants.push(plant);
		patch.touched = true;
		if (byPlayer && kind !== "rock") patch.owned = true;
		this.version++;
		return plant;
	}

	/** Lets `n` of an animal go at a point: they live there if it can carry them, and wander off (dwindle) if not. */
	release(kind: LifeKind, x: number, z: number, n = 6) {
		const patch = this.patchAt(x, z);
		patch.pop[kind] += n;
		patch.touched = true;
		this.version++;
		return patch;
	}

	/** Takes a plant away (it has been dug up, say). */
	uproot(plant: Plant) {
		for (const patch of this.patches.values()) {
			const at = patch.plants.indexOf(plant);
			if (at >= 0) {
				patch.plants.splice(at, 1);
				patch.touched = true;
				this.version++;
				return true;
			}
		}
		return false;
	}

	/** Time goes by: growth grows and spreads, animals come and breed toward what their patch can carry. */
	tick(dt: number) {
		if (dt <= 0) return;
		const sprouts: [PlantKind, number, number][] = [];
		for (const patch of this.patches.values()) {
			for (const p of patch.plants) {
				const spec = PLANTS[p.kind];
				const fits = suited(p.kind, patch.warm);
				if (p.grown < 1) p.grown = Math.min(1, p.grown + spec.grow * dt * (fits ? 1 : 0.2));
				if (fits && spec.spread > 0 && p.grown > 0.7 && this.random() < spec.spread * dt) {
					const a = this.random() * Math.PI * 2;
					const d = spec.reach * (0.6 + 0.8 * this.random());
					sprouts.push([p.kind, p.x + Math.cos(a) * d, p.z + Math.sin(a) * d]);
				}
			}
			for (const kind of LIFE_KINDS) {
				const spec = LIFE[kind];
				const k = carrying(patch, kind);
				let n = patch.pop[kind];
				const was = n;
				if (n > k) n = Math.max(k, n - (n - k) * 0.08 * dt - 0.02 * dt);
				else if (k >= 1 && n < 1) n += spec.arrive * dt;
				else if (k > 0) n += spec.breed * n * (1 - n / k) * dt;
				patch.pop[kind] = Math.max(0, n);
				if (patch.owned && was < 1 && patch.pop[kind] >= 1) this.arrived.push({ life: kind, x: (patch.ix + 0.5) * PATCH, z: (patch.iz + 0.5) * PATCH });
			}
		}
		// A sprout takes only on a patch already laid, where there is room, and never on cleared ground.
		for (const [kind, x, z] of sprouts) {
			const [ix, iz] = [Math.floor(x / PATCH), Math.floor(z / PATCH)];
			if (!this.patches.has(EcologyModel.key(ix, iz)) || this.isCleared(x, z)) continue;
			// A wild patch spread onto stays wild: laid again as it was when the eye comes back. A touched one keeps it.
			const patch = this.patches.get(EcologyModel.key(ix, iz))!;
			const was = patch.touched;
			this.plant(kind, x, z, 0.05, false);
			patch.touched = was;
		}
	}

	/** Whether a point lies in ground that has been cleared. */
	isCleared(x: number, z: number) {
		return this.cleared.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) <= r);
	}

	/**
	 * Clears a circle of the bottom (dug, drained, mined): every growth in it is taken away, rocks and all, the patches it
	 * touches are kept (and saved) as they are left, and their animals are frightened off: what the patch can no longer
	 * carry goes at once, and half of the rest. Nothing spreads back into it by itself. How many growths were taken.
	 */
	clear(x: number, z: number, r: number) {
		let taken = 0;
		const reach = Math.ceil(r / PATCH) + 1;
		const [ix, iz] = [Math.floor(x / PATCH), Math.floor(z / PATCH)];
		for (let dx = -reach; dx <= reach; dx++)
			for (let dz = -reach; dz <= reach; dz++) {
				const [px, pz] = [(ix + dx) * PATCH, (iz + dz) * PATCH];
				// Only patches the circle reaches into: the nearest point of the square to its middle.
				const [nx, nz] = [Math.min(Math.max(x, px), px + PATCH), Math.min(Math.max(z, pz), pz + PATCH)];
				if (Math.hypot(nx - x, nz - z) > r) continue;
				const patch = this.patchAt(px + PATCH / 2, pz + PATCH / 2);
				const before = patch.plants.length;
				patch.plants = patch.plants.filter((p) => Math.hypot(p.x - x, p.z - z) > r);
				taken += before - patch.plants.length;
				patch.touched = true;
				for (const kind of LIFE_KINDS) patch.pop[kind] = Math.min(patch.pop[kind], carrying(patch, kind)) * 0.5;
			}
		this.cleared.push([r3(x), r3(z), r3(r)]);
		this.version++;
		return taken;
	}

	/** What has moved into a player's planting since last asked, each kind once a patch. */
	arrivals() {
		const out = this.arrived;
		this.arrived = [];
		return out;
	}

	/** The patches a player has planted in, let go into or cleared, and the ground cleared, for the save. */
	save(): SavedLife {
		return { patches: this.savePatches(), cleared: this.cleared.map((c) => [...c]) };
	}

	private savePatches(): SavedPatch[] {
		return [...this.patches.values()]
			.filter((p) => p.touched)
			.map((p) => [p.ix, p.iz, p.plants.map((q) => [PLANT_KINDS.indexOf(q.kind), r3(q.x), r3(q.z), r3(q.size), r3(q.grown), r3(q.turn), r3(q.tone)]), LIFE_KINDS.map((k) => r3(p.pop[k])), p.owned ? 1 : 0]);
	}

	/** Puts back the patches a save kept, in place of whatever is laid there. Anything unreadable in it is passed over. */
	restore(saved: SavedLife | readonly SavedPatch[] | undefined) {
		const list = Array.isArray(saved) ? (saved as readonly SavedPatch[]) : ((saved as SavedLife | undefined)?.patches ?? []);
		if (saved && !Array.isArray(saved)) this.cleared = ((saved as SavedLife).cleared ?? []).filter((c) => c.length === 3 && c.every(Number.isFinite)).map((c) => [...c]);
		for (const one of list) {
			const [ix, iz, plants, pop, owned] = one;
			if (!Number.isFinite(ix) || !Number.isFinite(iz) || !Array.isArray(plants)) continue;
			const wild = this.wild(ix, iz);
			wild.plants = plants.filter(([k]) => PLANT_KINDS[k] !== undefined).map(([k, x, z, size, grown, turn, tone]) => ({ kind: PLANT_KINDS[k]!, x, z, size, grown, turn, tone }));
			LIFE_KINDS.forEach((k, n) => (wild.pop[k] = Number(pop[n]) || 0));
			wild.touched = true;
			wild.owned = owned === 1;
			this.patches.set(EcologyModel.key(ix, iz), wild);
		}
		this.version++;
	}

	/** How many of each animal, whole ones, and of each kind of growth, on the patches laid. */
	counts() {
		const life = none();
		const plants = Object.fromEntries(PLANT_KINDS.map((k) => [k, 0])) as Record<PlantKind, number>;
		for (const patch of this.patches.values()) {
			for (const kind of LIFE_KINDS) life[kind] += Math.floor(patch.pop[kind]);
			for (const p of patch.plants) plants[p.kind]++;
		}
		return { life, plants, patches: this.patches.size };
	}
}

// ---------------------------------------------------------------------------------------------------------------
// Shapes: each a unit about its own foot, painted, smooth where it is soft and rough where it is stone
// ---------------------------------------------------------------------------------------------------------------

type Geo = THREE.BufferGeometry;
type Paint = Rgb | ((x: number, y: number, z: number, nx: number, ny: number, nz: number) => Rgb);
const lerp3 = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Paints a part by where each corner is and which way it faces; smooth normals are worked out first where it has an index. */
const paint = (g: Geo, colour: Paint): Geo => {
	if (!g.hasAttribute("normal") || g.index) g.computeVertexNormals();
	const flat = g.index ? g.toNonIndexed() : g;
	const at = flat.getAttribute("position");
	const nm = flat.getAttribute("normal");
	const tint = new Float32Array(at.count * 3);
	for (let i = 0; i < at.count; i++) tint.set(typeof colour === "function" ? colour(at.getX(i), at.getY(i), at.getZ(i), nm.getX(i), nm.getY(i), nm.getZ(i)) : colour, i * 3);
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	if (flat.hasAttribute("uv")) flat.deleteAttribute("uv");
	return flat;
};
const merged = (parts: Geo[]) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
/** Smooth value noise in three dimensions, 0 to 1. */
const noise3 = (x: number, y: number, z: number, seed = 0) => {
	const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
	const [fx, fy, fz] = [x - ix, y - iy, z - iz];
	const [ux, uy, uz] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)];
	const h = (a: number, b: number, c: number) => hash3(ix + a, iy + b + seed * 131, iz + c);
	const l = (a: number, b: number, t: number) => a + (b - a) * t;
	return l(l(l(h(0, 0, 0), h(1, 0, 0), ux), l(h(0, 1, 0), h(1, 1, 0), ux), uy), l(l(h(0, 0, 1), h(1, 0, 1), ux), l(h(0, 1, 1), h(1, 1, 1), ux), uy), uz);
};
const fbm = (x: number, y: number, z: number, seed = 0) => noise3(x, y, z, seed) * 0.55 + noise3(x * 2.1, y * 2.1, z * 2.1, seed + 1) * 0.3 + noise3(x * 4.3, y * 4.3, z * 4.3, seed + 2) * 0.15;
/** A round bar from one point to another, its ends rounded over. */
const limb = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, sides = 6, capped = true) => {
	const length = a.distanceTo(b);
	const g = new THREE.CylinderGeometry(r1, r0, length, sides, 1, true).translate(0, length / 2, 0);
	const out = capped ? merged([g, new THREE.SphereGeometry(r1, sides, 2, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, length, 0)]) : g;
	out.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
	return out.translate(a.x, a.y, a.z);
};

/**
 * Staghorn-like branching coral: a stub that forks, and forks again, thinning to pale growing tips. A unit tall, near
 * enough. Seen from afar (`far`) it is the same tree, its limbs three-sided and its last forks run on to points in place
 * of the tips: a fifth of the faces, and at that distance the same shape.
 */
const branchCoral = (far = false): Geo => {
	const parts: Geo[] = [];
	const r = stream(5);
	const grow = (from: THREE.Vector3, dir: THREE.Vector3, length: number, radius: number, depth: number) => {
		const last = far && depth === 1;
		const to = from.clone().addScaledVector(dir, last ? length * 1.7 : length);
		const tipT = depth === 0 || last ? 1 : 0;
		parts.push(
			paint(far ? limb(from, to, radius, last ? radius * 0.25 : radius * 0.72, 3, false) : limb(from, to, radius, radius * 0.72, 5, depth === 0), (_x, y) => {
				const t = clamp01((y - 0.15) / 0.8);
				return lerp3([0.42, 0.28, 0.3], [0.86, 0.72, 0.74], Math.max(t * t, tipT * 0.6));
			}),
		);
		if (depth === 0 || last) {
			// The same draws from the stream as the near tree, so the far one stands where it does and leans as it leans.
			if (last) for (let k = 0; k < 6; k++) r();
			return;
		}
		const forks = depth > 2 ? 3 : 2;
		for (let k = 0; k < forks; k++) {
			const spin = (k / forks) * Math.PI * 2 + r() * 1.2;
			const lean = 0.35 + r() * 0.35;
			const side = new THREE.Vector3(Math.cos(spin), 0, Math.sin(spin));
			const next = dir
				.clone()
				.multiplyScalar(Math.cos(lean))
				.addScaledVector(side, Math.sin(lean))
				.add(new THREE.Vector3(0, 0.25, 0))
				.normalize();
			grow(to, next, length * (0.72 + 0.12 * r()), radius * 0.7, depth - 1);
		}
	};
	for (let k = 0; k < 3; k++) {
		const a = (k / 3) * Math.PI * 2 + 0.4;
		grow(new THREE.Vector3(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08), new THREE.Vector3(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize(), 0.3, 0.06, 3);
	}
	return merged(parts);
};

/** A brain coral: a dome grooved all over in winding ridges, the grooves dark. A unit across. Seen from afar (`far`), a plain dome the colour the grooves and ridges make together. */
const brainCoral = (far = false): Geo => {
	if (far) {
		const g = new THREE.SphereGeometry(0.5, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2);
		const at = g.getAttribute("position");
		for (let i = 0; i < at.count; i++) {
			const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
			const k = 1 - 0.02 + 0.06 * (fbm(x * 3, y * 3, z * 3, 4) - 0.5);
			at.setXYZ(i, x * k, y * 0.62 * k - 0.02, z * k);
		}
		return paint(g, lerp3([0.3, 0.26, 0.12], [0.72, 0.66, 0.34], 0.6));
	}
	const g = new THREE.SphereGeometry(0.5, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
	const at = g.getAttribute("position");
	const ridge = (x: number, y: number, z: number) => Math.abs(Math.sin(x * 26 + Math.sin(z * 11) * 2.4 + Math.sin(y * 9) * 1.5));
	for (let i = 0; i < at.count; i++) {
		const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
		const k = 1 - 0.05 * (1 - ridge(x, y, z)) + 0.06 * (fbm(x * 3, y * 3, z * 3, 4) - 0.5);
		at.setXYZ(i, x * k, y * 0.62 * k - 0.02, z * k);
	}
	return paint(g, (x, y, z) => lerp3([0.3, 0.26, 0.12], [0.72, 0.66, 0.34], ridge(x, y / 0.62, z) ** 0.6));
};

/** A table coral: a short trunk under a wide flat plate, ridged from the middle out, its rim pale and curling up. A unit across. */
const tableCoral = (): Geo => {
	const plate = new THREE.CircleGeometry(0.5, 48, 0, Math.PI * 2);
	plate.rotateX(-Math.PI / 2);
	const at = plate.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const [x, z] = [at.getX(i), at.getZ(i)];
		const r = Math.hypot(x, z);
		const a = Math.atan2(z, x);
		const lobe = 1 + 0.08 * Math.sin(a * 7) + 0.05 * Math.sin(a * 13 + 1);
		at.setXYZ(i, x * lobe, 0.32 + r * r * 0.45 + 0.012 * Math.sin(a * 40), z * lobe);
	}
	const top = paint(plate, (x, _y, z) => lerp3([0.38, 0.4, 0.3], [0.7, 0.78, 0.62], clamp01(Math.hypot(x, z) * 2.2 - 0.4)));
	const under = top.clone();
	under.translate(0, -0.03, 0);
	const stem = paint(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.02, 0.32, 0), 0.09, 0.06, 8), [0.48, 0.42, 0.3]);
	return merged([top, under, stem]);
};

/** A sea fan: a lace of branches in one plane, standing across the current, darker veins in it. A unit tall. From afar (`far`), the lace alone. */
const seaFan = (far = false): Geo => {
	const parts: Geo[] = [];
	const lace = new THREE.CircleGeometry(0.5, 24, 0, Math.PI);
	const at = lace.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const [x, y] = [at.getX(i), at.getY(i)];
		const k = 0.88 + 0.12 * Math.sin(Math.atan2(y, x) * 6 + 1);
		at.setXYZ(i, x * k, y * k * 1.7 + 0.04, 0.03 * Math.sin(x * 9));
	}
	parts.push(paint(lace, far ? [0.62, 0.29, 0.55] : (x, y) => (Math.sin(x * 70 + y * 30) * Math.sin(y * 64 - x * 20) > 0.25 ? [0.5, 0.2, 0.46] : [0.72, 0.36, 0.62])));
	if (far) return parts[0]!;
	const r = stream(9);
	for (let k = 0; k < 7; k++) {
		const a = -1.2 + (k / 6) * 2.4 + (r() - 0.5) * 0.2;
		const mid = new THREE.Vector3(0.26 * Math.sin(a), 0.05 + 0.42 * Math.cos(a), 0.01);
		parts.push(paint(limb(new THREE.Vector3(0, 0.02, 0), mid, 0.018, 0.012, 4), [0.42, 0.16, 0.38]));
		parts.push(paint(limb(mid, new THREE.Vector3(0.42 * Math.sin(a * 1.1), 0.05 + 0.8 * Math.cos(a * 0.9), 0.02), 0.012, 0.007, 4), [0.42, 0.16, 0.38]));
	}
	return merged(parts);
};

/**
 * Giant kelp: three thin stipes wandering up from one holdfast, each hung its whole length with long olive-to-amber
 * blades, one off each gas float, on alternate sides, lifted and streaming in the current. In x and z it is drawn at
 * its own size (world units); it is a unit tall, stretched to its height, so a blade is long and narrow on a tall frond.
 */
const kelpFrond = (far = false): Geo => {
	const parts: Geo[] = [];
	const r = stream(17);
	// From afar, fewer and broader blades and no floats: a stand still reads as a mass, at a quarter of the faces.
	const blades = far ? 7 : 18;
	const breadth = far ? 1.6 : 1;
	parts.push(paint(new THREE.SphereGeometry(0.05, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1), [0.24, 0.15, 0.06]));
	for (let stipe = 0; stipe < 3; stipe++) {
		const lean = (stipe / 3) * Math.PI * 2 + 0.5;
		const reach = 0.025 + 0.02 * stipe;
		const top = 1 - stipe * 0.14;
		const path = (y: number) => new THREE.Vector3(Math.cos(lean) * reach * Math.sqrt(y) + 0.02 * Math.sin(y * 5 + stipe), y * top, Math.sin(lean) * reach * Math.sqrt(y) + 0.02 * Math.cos(y * 4 + stipe));
		const joints = far ? 3 : 6;
		for (let k = 0; k < joints; k++) parts.push(paint(limb(path(k / joints), path((k + 1) / joints), 0.006, 0.005, 3, false), [0.34, 0.19, 0.05]));
		// Eighteen blades a stipe, floats on every other: a stand is seen in its hundreds, and it reads as a mass.
		for (let n = 0; n < blades; n++) {
			const t = 0.06 + (n / blades) * 0.94;
			const at0 = path(t);
			const side = (n % 2 ? 1 : -1) * (0.8 + 0.4 * r());
			const turn = lean + side * 1.3 + (r() - 0.5) * 0.5;
			const long = 0.07 + 0.05 * r();
			const blade = new THREE.PlaneGeometry(1, 1, 1, 3);
			const at = blade.getAttribute("position");
			// Narrow at the float, widest past its middle, a point at its end; rising off the stipe and bending out.
			for (let i = 0; i < at.count; i++) {
				const [u, v] = [at.getX(i), at.getY(i) + 0.5];
				const width = 0.05 * breadth * Math.sin(Math.PI * Math.min(1, 0.1 + v * 0.95)) ** 0.7;
				at.setXYZ(i, 0.012 + v * 0.13 + u * width, v * long * (1 - 0.3 * v), u * width * 0.25 + 0.012 * Math.sin(v * 9 + u * 6 + n));
			}
			blade.rotateY(turn).translate(at0.x, at0.y, at0.z);
			// Lighter the higher a blade is, toward the light; and each a little its own.
			const shade = (0.72 + 0.42 * t) * (0.9 + 0.2 * r());
			// Olive-brown at the float to amber at the tip. The water takes the red out first and lays its blue-green over
			// what is left, so a blade laid on yellow reads yellow-green under it: it is laid on red-brown, little green in it.
			parts.push(paint(blade, (_x, by) => lerp3([0.38 * shade, 0.17 * shade, 0.045 * shade], [1 * shade, 0.43 * shade, 0.06 * shade], clamp01((by - at0.y) / long + 0.15))));
			if (n % 2 === 0 && !far) parts.push(paint(new THREE.OctahedronGeometry(0.008, 0).scale(1, 1.5, 1).translate(at0.x, at0.y, at0.z), [0.62, 0.32, 0.07]));
		}
	}
	return merged(parts);
};

/** A tuft of seagrass: long flat blades, each a strip bending outward from the root. A unit across is a clump 0.4 wide. */
const seagrassClump = (): Geo => {
	const parts: Geo[] = [];
	const r = stream(3);
	for (let n = 0; n < 30; n++) {
		const a = r() * Math.PI * 2;
		const d = Math.sqrt(r()) * 0.18;
		const tall = 0.06 + 0.07 * r();
		const lean = 0.15 + 0.45 * r();
		const blade = new THREE.PlaneGeometry(1, 1, 1, 3);
		const at = blade.getAttribute("position");
		for (let i = 0; i < at.count; i++) {
			const [u, v] = [at.getX(i), at.getY(i) + 0.5];
			at.setXYZ(i, u * 0.01 * (1 - 0.5 * v), v * tall, v * v * tall * lean);
		}
		blade.rotateY(a).translate(Math.cos(a) * d, 0, Math.sin(a) * d);
		const tone = 0.8 + 0.4 * r();
		parts.push(paint(blade, (_x, y) => lerp3([0.1 * tone, 0.26 * tone, 0.1 * tone], [0.36 * tone, 0.56 * tone, 0.2 * tone], clamp01(y / 0.13))));
	}
	return merged(parts);
};

/** A rock: a lump broken by noise, flattened, weed and pink crust on what faces up. A unit across. */
const rockLump = (): Geo => {
	// Two steps of rounding, not three: a lump is seen in its hundreds, and at 1,280 faces each the rocks alone came to
	// most of a million on a busy shore. Flat-shaded, a fifth of that reads the same.
	const g = new THREE.IcosahedronGeometry(0.5, 2);
	const at = g.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
		const k = 0.62 + 0.75 * fbm(x * 2.4 + 3, y * 2.4, z * 2.4, 7);
		// Broken faces: the noise stepped, as stone fractures.
		const stepped = Math.round(k * 6) / 6;
		const kk = k * 0.45 + stepped * 0.55;
		at.setXYZ(i, x * kk, Math.max(-0.08, y * kk * 0.78), z * kk);
	}
	return paint(mergeVertexIndex(g), (x, y, z, _nx, ny) => {
		const spot = fbm(x * 6, y * 6, z * 6, 2);
		const stone = lerp3([0.09, 0.08, 0.07], [0.24, 0.2, 0.15], spot);
		const up = clamp01((ny - 0.55) * 2.5);
		return lerp3(stone, spot > 0.62 ? [0.46, 0.24, 0.3] : [0.2, 0.24, 0.12], up * 0.55);
	});
};
/** An icosahedron's corners are each made several times over, one for each face; joined, its normals come out smooth. */
const mergeVertexIndex = (g: Geo) => {
	const at = g.getAttribute("position");
	const seen = new Map<string, number>();
	const keep: number[] = [];
	const index: number[] = [];
	for (let i = 0; i < at.count; i++) {
		const key = `${at.getX(i).toFixed(4)},${at.getY(i).toFixed(4)},${at.getZ(i).toFixed(4)}`;
		let j = seen.get(key);
		if (j === undefined) {
			j = keep.length / 3;
			seen.set(key, j);
			keep.push(at.getX(i), at.getY(i), at.getZ(i));
		}
		index.push(j);
	}
	const out = new THREE.BufferGeometry();
	out.setAttribute("position", new THREE.Float32BufferAttribute(keep, 3));
	out.setIndex(index);
	return out;
};

/** A fish a unit long, nose to +x, fins flat, eyes; `colour` paints it by where a point is. Deep bodies for reef fish. */
const fishShape = (deep: number, colour: (x: number, y: number, z: number) => Rgb, fork = 0.6): Geo => {
	// Ten round and six along: a fish is seen in its hundreds, a few centimetres on the screen, and twelve by eight read no better.
	const body = new THREE.SphereGeometry(0.5, 10, 6);
	const at = body.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
		// Thickest a third back from the nose, narrowing to the root of the tail.
		const t = x + 0.5;
		const girth = t > 0.7 ? 0.62 + 0.38 * Math.cos(((t - 0.7) / 0.3) * Math.PI * 0.5) : 0.22 + 0.78 * Math.sin((t / 0.7) * Math.PI * 0.5) ** 0.8;
		at.setXYZ(i, x * 0.9 + 0.03, y * 2 * deep * girth, z * 0.2 * girth);
	}
	const parts: Geo[] = [paint(body, colour)];
	const flatFin = (outline: readonly (readonly [number, number])[], c: Rgb) => paint(new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), 3), c);
	const finTint = colour(-0.4, 0.1, 0);
	parts.push(
		// The tail, forked: a notch cut back into it.
		flatFin(
			[
				[-0.36, deep * 0.12],
				[-0.62, deep * 1.0],
				[-0.62 + 0.12 * fork, 0],
				[-0.62, -deep * 1.0],
				[-0.36, -deep * 0.12],
			],
			finTint,
		),
		flatFin(
			[
				[0.14, deep * 0.8],
				[-0.08, deep * 1.25],
				[-0.32, deep * 0.4],
			],
			finTint,
		),
		flatFin(
			[
				[-0.04, -deep * 0.75],
				[-0.18, -deep * 1.1],
				[-0.3, -deep * 0.35],
			],
			finTint,
		),
	);
	// Eyes: a dark bead each side, eight faces apiece, where a ball took thirty-six.
	for (const s of [1, -1]) parts.push(paint(new THREE.OctahedronGeometry(0.045, 0).scale(1, 1, 0.6).translate(0.33, deep * 0.25, s * 0.06), [0.04, 0.04, 0.05]));
	return merged(parts);
};

/** A crab: a broad shell, eight legs splayed, two claws held up. A unit across. */
const crabShape = (): Geo => {
	const shell: Rgb = [0.78, 0.32, 0.16];
	const parts: Geo[] = [paint(new THREE.SphereGeometry(0.3, 16, 8).scale(1.2, 0.42, 0.9).translate(0, 0.2, 0), (_x, y) => lerp3([0.55, 0.2, 0.1], shell, clamp01((y - 0.12) * 8)))];
	for (const s of [1, -1]) {
		for (let k = 0; k < 4; k++) {
			const x = -0.18 + k * 0.12;
			const knee = new THREE.Vector3(x - 0.03, 0.26, s * 0.36);
			parts.push(paint(limb(new THREE.Vector3(x, 0.16, s * 0.22), knee, 0.04, 0.035, 4), shell), paint(limb(knee, new THREE.Vector3(x - 0.07, 0, s * 0.46), 0.035, 0.018, 4), shell));
		}
		const elbow = new THREE.Vector3(0.42, 0.3, s * 0.25);
		parts.push(paint(limb(new THREE.Vector3(0.25, 0.2, s * 0.18), elbow, 0.04, 0.04, 5), shell), paint(new THREE.SphereGeometry(0.1, 8, 5).scale(1.5, 0.7, 0.8).translate(0.55, 0.32, s * 0.24), [0.85, 0.42, 0.22]));
		parts.push(paint(new THREE.SphereGeometry(0.03, 5, 3).translate(0.32, 0.32, s * 0.08), [0.05, 0.05, 0.05]));
	}
	return merged(parts);
};

/** A sea star: five arms tapering from a raised middle, knobbed along their backs. A unit across. */
const starShape = (): Geo => {
	const g = new THREE.CylinderGeometry(0.5, 0.5, 0.1, 80, 1).translate(0, 0.05, 0);
	const at = g.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
		const a = Math.atan2(z, x);
		const arm = 0.18 + 0.82 * Math.pow(0.5 + 0.5 * Math.cos(a * 5), 3);
		const r = Math.hypot(x, z);
		const k = r > 1e-4 ? arm : 0;
		const top = y > 0.05 ? 0.06 * (1 - r * k * 1.4) + 0.02 : 0;
		at.setXYZ(i, x * k, y > 0.05 ? 0.05 + Math.max(0.01, top) : 0.005, z * k);
	}
	return paint(g, (x, _y, z) => (Math.sin(x * 60) * Math.sin(z * 60) > 0.5 ? [0.98, 0.78, 0.5] : [0.88, 0.36, 0.14]));
};

/** A sea urchin: a ball of long spines, dark purple. A unit across. */
const urchinShape = (): Geo => {
	const parts: Geo[] = [paint(new THREE.SphereGeometry(0.22, 12, 8).scale(1, 0.8, 1).translate(0, 0.18, 0), [0.16, 0.08, 0.16])];
	const pts = new THREE.IcosahedronGeometry(1, 1).getAttribute("position");
	const done = new Set<string>();
	for (let i = 0; i < pts.count; i++) {
		const v = new THREE.Vector3(pts.getX(i), pts.getY(i), pts.getZ(i)).normalize();
		const key = v.toArray().map((n) => n.toFixed(2)).join();
		if (done.has(key) || v.y < -0.4) continue;
		done.add(key);
		const from = v.clone().multiplyScalar(0.18).add(new THREE.Vector3(0, 0.18, 0));
		parts.push(paint(limb(from, from.clone().addScaledVector(v, 0.3), 0.012, 0.003, 3), [0.24, 0.1, 0.26]));
	}
	return merged(parts);
};

// ---------------------------------------------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------------------------------------------

/**
 * What grows: each copy stands on its own foot, its tint times the copy's own (`iTint`); swaying in the current the
 * more the higher a point is up it (`uSway`, by how tall the copy is), and never up through the surface.
 */
const GROWING = `
attribute vec3 aTint;
attribute vec3 iTint;
uniform float uSway;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(position, 1.);
	vec3 foot = m[3].xyz;
	float h = max(position.y, 0.);
	float bend = h * h * uSway * length(m[1].xyz);
	float ph = uTime * .8 + foot.x * .37 + foot.z * .29;
	w.x += bend * (sin(ph + h * 1.7) + .35 * sin(ph * 2.3 + h * 4.));
	w.z += bend * .6 * cos(ph * .7 + h * 1.3);
	w.y = min(w.y, swell(w.xz, 1.).x - .1);
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal);
	vTint = aTint * iTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/**
 * A fish of a school: placed by the boids each frame (`instanceMatrix`); its body waved from the nose back, the tail
 * thrown hardest, at its own beat (`iSwim.x`, radians) and as hard as it is swimming (`iSwim.y`).
 */
const SCHOOLING = `
attribute vec3 aTint;
attribute vec3 iTint;
attribute vec2 iSwim;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	vec3 p = position;
	float aft = clamp(.3 - p.x, 0., 1.);
	float wave = sin(iSwim.x - p.x * 6.);
	p.z += wave * aft * aft * (.35 + .4 * iSwim.y);
	p.z += sin(iSwim.x) * .02;
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(p, 1.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal);
	vTint = aTint * iTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/**
 * A fish's paint, as everything's (shapes.ts `FRAGMENT`), and the silver of its sides: a flank is a mirror, and
 * where it turns the light let down through the surface toward the eye it flashes. That flash is what shows a school
 * in the water from far off, long before the fish do; it is the paler paint (a silver belly and side) that mirrors.
 */
const FISH_FRAGMENT = (() => {
	const end = "\tgl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1.);";
	if (!FRAGMENT.includes(end)) throw new Error("ecology.ts: FISH_FRAGMENT found no last line to change");
	const flash = `
	vec3 fishEye = normalize(cameraPosition - vWorld);
	vec3 fishSide = dot(N, fishEye) < 0. ? -N : N;
	vec3 fishDown = normalize(vec3(uSunDir.x * .6, max(uSunDir.y, .2), uSunDir.z * .6));
	float fishSilver = smoothstep(.35, .75, dot(paint, vec3(.3, .5, .2))) * (1. - smoothstep(.1, .35, max(paint.r, max(paint.g, paint.b)) - min(paint.r, min(paint.g, paint.b))));
	vec3 fishMirror = reflect(-fishEye, fishSide);
	float fishGlint = pow(max(dot(fishMirror, fishDown), 0.), 12.) * 2.2 + pow(max(fishMirror.y, 0.), 3.) * .35;
	float fishSeen = step(0., sunk) * exp(-length(vWorld - cameraPosition) * mix(.006, .028, uUnder));
	col += (uSunCol * .8 + murk() * .6) * fishGlint * fishSilver * fishSeen * (1. - .85 * uNight) * (1. - .6 * uOvercast);
`;
	return FRAGMENT.replace(end, `${flash}${end}`);
})();

// ---------------------------------------------------------------------------------------------------------------
// Drawing it
// ---------------------------------------------------------------------------------------------------------------

/**
 * Each growth's mesh: its shape, how many can show, how it sways, and the tints its copies are given; and for the
 * heavy ones a plainer shape (`far`) drawn for the copies past `FAR_LOD` from the eye, where the detail is lost in the
 * water anyway and most of the copies are. How tall it stands and how wide it spreads, by its size: where the fish that
 * keep to it hover and feed (`tall`, `wide`).
 */
const GROWTHS: Record<PlantKind, { make: () => Geo; far?: () => Geo; room: number; sway: number; tints: readonly Rgb[]; tall: number; wide: number }> = {
	branch: {
		make: branchCoral,
		far: () => branchCoral(true),
		tall: 0.85,
		wide: 0.32,
		room: 500,
		sway: 0,
		tints: [
			[1, 0.75, 1],
			[0.7, 0.85, 1.15],
			[1.15, 1, 0.7],
			[1.1, 0.7, 0.62],
			[0.8, 1.1, 0.85],
		],
	},
	brain: {
		make: brainCoral,
		far: () => brainCoral(true),
		tall: 0.3,
		wide: 0.45,
		room: 300,
		sway: 0,
		tints: [
			[1, 1, 1],
			[0.8, 1.1, 0.8],
			[1.1, 0.85, 0.7],
		],
	},
	table: {
		make: tableCoral,
		tall: 0.48,
		wide: 0.5,
		room: 300,
		sway: 0,
		tints: [
			[1, 1, 1],
			[0.75, 1, 1.1],
			[1.15, 0.95, 0.7],
		],
	},
	fan: {
		make: seaFan,
		far: () => seaFan(true),
		tall: 0.85,
		wide: 0.3,
		room: 300,
		sway: 0.12,
		tints: [
			[1, 1, 1],
			[1.3, 0.6, 0.4],
			[1.3, 1.1, 0.35],
		],
	},
	kelp: { make: kelpFrond, far: () => kelpFrond(true), tall: 1, wide: 0.05, room: 700, sway: 0.1, tints: [[1, 1, 1], [0.92, 0.9, 0.85], [1.08, 0.95, 0.85]] },
	seagrass: { make: seagrassClump, tall: 0.12, wide: 0.2, room: 1400, sway: 6, tints: [[1, 1, 1], [0.85, 1.05, 0.9], [1.1, 1, 0.8]] },
	rock: { make: rockLump, tall: 0.35, wide: 0.42, room: 700, sway: 0, tints: [[1, 1, 1], [0.9, 0.95, 1.05], [1.08, 1, 0.92], [0.8, 0.82, 0.85]] },
};

/**
 * Each fish's shape and how many can swim at once; how fast; how often one goes down to feed at what it keeps to, and
 * whether, frightened, it dives into it (a chromis into its coral head) or darts off with its school (silversides).
 * `over`: how high over the top of what it keeps to it hovers, at the least and the most.
 */
const SCHOOLS: Record<FishKind, { make: () => Geo; room: number; tints: readonly Rgb[]; slow: number; fast: number; peck: number; hides: boolean; over: readonly [number, number] }> = {
	damsel: {
		make: () => fishShape(0.26, (x, y) => lerp3([0.08, 0.34, 0.62], [0.35, 0.85, 0.86], clamp01(0.5 - y * 3 + x * 0.4))),
		room: 340,
		tints: [[1, 1, 1], [0.85, 1.1, 1]],
		slow: 0.04,
		fast: 0.35,
		peck: 0.06,
		hides: true,
		over: [0.02, 0.14],
	},
	anthias: {
		make: () => fishShape(0.2, (x, y) => lerp3([0.98, 0.44, 0.22], [1, 0.72, 0.6], clamp01(0.4 - y * 4 + (x > 0.25 && Math.abs(y - 0.02) < 0.02 ? 0.6 : 0))), 1),
		room: 260,
		tints: [[1, 1, 1], [1, 0.8, 1]],
		slow: 0.05,
		fast: 0.4,
		peck: 0.04,
		hides: true,
		over: [0.06, 0.3],
	},
	silverside: {
		make: () => fishShape(0.13, (_x, y) => (Math.abs(y) < 0.018 ? [0.55, 0.75, 0.85] : y > 0 ? [0.32, 0.46, 0.5] : [0.88, 0.9, 0.9])),
		room: 420,
		tints: [[1, 1, 1]],
		slow: 0.07,
		fast: 0.55,
		peck: 0.02,
		hides: false,
		over: [0.08, 0.3],
	},
	perch: {
		// Saithe: green-black above, a pale line along the side, silver below.
		make: () => fishShape(0.17, (_x, y) => (Math.abs(y + 0.01) < 0.012 ? [0.7, 0.74, 0.66] : y > 0 ? lerp3([0.14, 0.2, 0.16], [0.3, 0.36, 0.3], clamp01(1 - y * 8)) : lerp3([0.55, 0.6, 0.6], [0.85, 0.88, 0.86], clamp01(-y * 6)))),
		room: 320,
		tints: [[1, 1, 1], [1.1, 0.95, 0.8]],
		slow: 0.05,
		fast: 0.4,
		peck: 0.04,
		hides: false,
		over: [0.1, 0.9],
	},
};
const CRITTERS: Record<CritterKind, { make: () => Geo; room: number; tints: readonly Rgb[] }> = {
	crab: { make: crabShape, room: 160, tints: [[1, 1, 1], [0.8, 0.9, 1.1], [1.1, 0.9, 0.6]] },
	starfish: { make: starShape, room: 160, tints: [[1, 1, 1], [0.9, 0.5, 1.1], [1.1, 0.9, 0.4]] },
	urchin: { make: urchinShape, room: 160, tints: [[1, 1, 1], [0.6, 1, 0.6]] },
};

export interface EcologyHooks {
	/** The bottom's height under a point of the world. */
	floor: (x: number, z: number) => number;
	warmAt: (x: number, z: number) => number;
	rockyAt?: (x: number, z: number) => number;
	seed?: number;
	/** Told when a circle of the bottom is cleared, so what else stands there can go too. */
	onClear?: (x: number, z: number, r: number) => void;
}

/** What the reef's animals (reef.ts) keep to, of each growth: its kind of home there. */
const HOME_OF: Record<PlantKind, "stag" | "coral" | "rock" | "kelp" | "grass"> = { branch: "stag", brain: "coral", table: "coral", fan: "coral", rock: "rock", kelp: "kelp", seagrass: "grass" };

/** How far round the eye patches are laid, and how far before they are dropped; how far fish are drawn. */
export const ECO_NEAR = 10;
export const ECO_FAR = 13;
const FISH_SEEN = 6.5;
/** Past this from the eye, only every other fish is drawn, and past `FISH_FEWEST` one in four: out there a school is a glitter of specks, and as many specks read the same. */
const FISH_FEWER = 3.6;
const FISH_FEWEST = 5;
/** How far from the eye (in three dimensions: looked down on from the surface, all of it is far) the heavy growths are drawn in full; past it, in their plainer shapes. */
export const FAR_LOD = 2.4;
/** How long the heights of the bottom asked for the fish and the growth are trusted before they are asked again (dug ground, a raised island). */
const FLOOR_FRESH = 2;
/** The fish's heights of the bottom are kept on a grid this fine, and read between its corners. */
const FLOOR_CELL = 0.03;
const FLOOR_ROOM = 1 << 13;
/** How far from the eye each growth is drawn: what is small is lost in the water sooner than what is big. */
const DRAWN: Record<PlantKind, number> = { branch: 10.5, brain: 10.5, table: 10.5, fan: 10, kelp: 11, seagrass: 8, rock: 10.5 };
/** And the animals on the bottom. */
const CRAWLERS_SEEN = 5.5;

export const createEcology = (scene: TessellateScene, { floor, warmAt, rockyAt, seed = 1, onClear }: EcologyHooks) => {
	/** A fright where the bottom was just cleared: [x, y, z, reach, seconds left]. */
	const scare = new Float32Array(5);
	const model = new EcologyModel({ seed, warmAt, rockyAt });
	const group = scene.adopt(new THREE.Group());
	group.name = "ecology";
	type Mesh = THREE.InstancedMesh<Geo, THREE.ShaderMaterial>;
	const made = (geometry: Geo, room: number, vertex: string, own: Record<string, THREE.IUniform>, fragment = FRAGMENT): Mesh => {
		geometry.setAttribute("iTint", new THREE.InstancedBufferAttribute(new Float32Array(room * 3).fill(1), 3));
		const mesh = new THREE.InstancedMesh(geometry, scene.shader(vertex, fragment, own), room);
		mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		mesh.count = 0;
		mesh.frustumCulled = false;
		group.add(mesh);
		return mesh;
	};
	const growths = Object.fromEntries(PLANT_KINDS.map((kind) => [kind, made(GROWTHS[kind].make(), GROWTHS[kind].room, GROWING, { uSway: { value: GROWTHS[kind].sway } })])) as Record<PlantKind, Mesh>;
	/** The plainer shapes of the heavy growths, for the copies far from the eye: the same tints and sway. */
	const distant = {} as Partial<Record<PlantKind, Mesh>>;
	for (const kind of PLANT_KINDS) {
		const far = GROWTHS[kind].far;
		if (far) distant[kind] = made(far(), GROWTHS[kind].room, GROWING, { uSway: { value: GROWTHS[kind].sway } });
	}
	const critters = Object.fromEntries(CRITTER_KINDS.map((kind) => [kind, made(CRITTERS[kind].make(), CRITTERS[kind].room, GROWING, { uSway: { value: 0 } })])) as Record<CritterKind, Mesh>;
	const fishMeshes = {} as Record<FishKind, Mesh>;
	const swims = {} as Record<FishKind, THREE.InstancedBufferAttribute>;
	const schools = {} as Record<FishKind, Boids>;
	/** Which patch each fish's slot belongs to. */
	const owners = {} as Record<FishKind, string[]>;
	for (const kind of FISH_KINDS) {
		const spec = SCHOOLS[kind];
		const geometry = spec.make();
		const swim = new THREE.InstancedBufferAttribute(new Float32Array(spec.room * 2), 2);
		swim.setUsage(THREE.DynamicDrawUsage);
		geometry.setAttribute("iSwim", swim);
		fishMeshes[kind] = made(geometry, spec.room, SCHOOLING, {}, FISH_FRAGMENT);
		swims[kind] = swim;
		const length = LIFE[kind].length;
		schools[kind] = new Boids({ room: spec.room, slow: spec.slow, fast: spec.fast, sight: length * 4, apart: length * 1.3, share: 0.25, peck: spec.peck, hides: spec.hides });
		owners[kind] = [];
	}

	const m = new THREE.Matrix4();
	const q = new THREE.Quaternion();
	const v = new THREE.Vector3();
	const s = new THREE.Vector3();
	const UP = new THREE.Vector3(0, 1, 0);
	const tintOf = (mesh: THREE.InstancedMesh) => mesh.geometry.getAttribute("iTint") as THREE.InstancedBufferAttribute;
	/** Shows a mesh only while it has copies to draw: an empty one costs a draw call all the same. */
	const showing = (mesh: Mesh, n: number) => {
		mesh.count = n;
		mesh.visible = n > 0;
	};

	// The height of the bottom is noise and the solid world, and asking it is the dearest thing the fish do: every fish
	// asks it every frame, ahead of where it swims. So it is asked once for each corner of a fine grid and kept (a table
	// keyed by the corner, the newest kept where two fall in one place), and read between the corners. What grows asks
	// once for each plant. Both are forgotten every `FLOOR_FRESH` seconds, and when the bottom is dug, so a changed bottom
	// is soon seen.
	const cornerKey = new Int32Array(FLOOR_ROOM * 2);
	const cornerAt = new Float32Array(FLOOR_ROOM);
	const cornerAge = new Uint32Array(FLOOR_ROOM);
	let floorAge = 1;
	let plantFloor = new WeakMap<Plant, number>();
	const forget = () => {
		floorAge++;
		plantFloor = new WeakMap();
	};
	const corner = (ix: number, iz: number) => {
		const h = (Math.imul(ix, 73856093) ^ Math.imul(iz, 19349663)) & (FLOOR_ROOM - 1);
		if (cornerAge[h] === floorAge && cornerKey[h * 2] === ix && cornerKey[h * 2 + 1] === iz) return cornerAt[h]!;
		const y = floor(ix * FLOOR_CELL, iz * FLOOR_CELL);
		cornerKey[h * 2] = ix;
		cornerKey[h * 2 + 1] = iz;
		cornerAt[h] = y;
		cornerAge[h] = floorAge;
		return y;
	};
	const fishFloor = (x: number, z: number) => {
		const fx = x / FLOOR_CELL;
		const fz = z / FLOOR_CELL;
		const ix = Math.floor(fx);
		const iz = Math.floor(fz);
		const tx = fx - ix;
		const tz = fz - iz;
		const a = corner(ix, iz);
		const b = corner(ix + 1, iz);
		const c = corner(ix, iz + 1);
		const d = corner(ix + 1, iz + 1);
		return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
	};
	const floorOf = (p: Plant) => {
		let y = plantFloor.get(p);
		if (y === undefined) plantFloor.set(p, (y = floor(p.x, p.z)));
		return y;
	};

	/** Lays every growth's copies where they stand, at the size they have grown to: the heavy ones far from the eye in their plainer shapes. */
	const at = Object.fromEntries(PLANT_KINDS.map((k) => [k, 0])) as Record<PlantKind, number>;
	const atFar = Object.fromEntries(PLANT_KINDS.map((k) => [k, 0])) as Record<PlantKind, number>;
	const layGrowth = (ex: number, ey: number, ez: number) => {
		for (const kind of PLANT_KINDS) at[kind] = atFar[kind] = 0;
		for (const patch of model.patches.values())
			for (const p of patch.plants) {
				const d2 = (p.x - ex) ** 2 + (p.z - ez) ** 2;
				if (d2 > DRAWN[p.kind] ** 2) continue;
				// Where an island stands over the patch its bottom is the land: nothing grows out of it in the air.
				const py = floorOf(p);
				if (py > -0.04) continue;
				const far = distant[p.kind] && d2 + (py - ey) ** 2 > FAR_LOD * FAR_LOD;
				const mesh = far ? distant[p.kind]! : growths[p.kind];
				const count = far ? atFar : at;
				const n = count[p.kind];
				if (n >= GROWTHS[p.kind].room) continue;
				count[p.kind]++;
				const g = 0.12 + 0.88 * p.grown;
				q.setFromAxisAngle(UP, p.turn);
				// Kelp is drawn at its own breadth and stretched to its height; the rest grow every way at once.
				if (p.kind === "kelp") s.set(0.6 + 0.4 * p.grown, p.size * p.grown + 0.05, 0.6 + 0.4 * p.grown);
				else if (p.kind === "rock") s.set(p.size, p.size, p.size);
				else s.setScalar(p.size * g);
				v.set(p.x, py - (p.kind === "rock" ? p.size * 0.06 : 0.004), p.z);
				m.compose(v, q, s);
				mesh.setMatrixAt(n, m);
				const tints = GROWTHS[p.kind].tints;
				const tint = tints[Math.floor(p.tone * tints.length) % tints.length]!;
				// Something just planted shows paler, as new growth does.
				const fresh = 1 - p.grown;
				tintOf(mesh).setXYZ(n, tint[0] + fresh * 0.3, tint[1] + fresh * 0.3, tint[2] + fresh * 0.3);
			}
		for (const kind of PLANT_KINDS)
			for (const [mesh, n] of [
				[growths[kind], at[kind]],
				[distant[kind], atFar[kind]],
			] as const) {
				if (!mesh) continue;
				showing(mesh, n);
				mesh.instanceMatrix.needsUpdate = true;
				tintOf(mesh).needsUpdate = true;
			}
	};

	/** The animals on the bottom: each patch's whole ones, near the homes they keep to, walking if they are crabs. */
	const crawlers: { kind: CritterKind; x: number; y: number; z: number; ax: number; az: number; turn: number; phase: number; tone: number; size: number }[] = [];
	const layCritters = (ex: number, ez: number) => {
		crawlers.length = 0;
		for (const patch of model.patches.values()) {
			if (Math.hypot((patch.ix + 0.5) * PATCH - ex, (patch.iz + 0.5) * PATCH - ez) > CRAWLERS_SEEN + PATCH) continue;
			for (const kind of CRITTER_KINDS) {
				const n = Math.min(8, Math.floor(patch.pop[kind]));
				const homes = patch.plants.filter((p) => (LIFE[kind].homes[p.kind] ?? 0) > 0);
				for (let k = 0; k < n; k++) {
					const r = (salt: number) => hash3(patch.ix * 13 + k, patch.iz * 7 + CRITTER_KINDS.indexOf(kind), model.seed + salt);
					const home = homes.length ? homes[Math.floor(r(1) * homes.length)]! : null;
					// At the foot of its home, on the side the noise puts it; on open sand anywhere on the patch.
					const a = r(2) * Math.PI * 2;
					const off = home ? (home.kind === "rock" ? home.size * 0.45 : 0.12) + r(3) * 0.12 : 0;
					const [x, z] = home ? [home.x + Math.cos(a) * off, home.z + Math.sin(a) * off] : [(patch.ix + r(4)) * PATCH, (patch.iz + r(5)) * PATCH];
					crawlers.push({ kind, x, y: floor(x, z), z, ax: x, az: z, turn: r(6) * Math.PI * 2, phase: r(7) * 100, tone: r(8), size: LIFE[kind].length * (0.8 + 0.4 * r(9)) });
				}
			}
		}
	};
	let frames = 0;
	const moveCritters = (clock: number) => {
		const at = { crab: 0, starfish: 0, urchin: 0 } as Record<CritterKind, number>;
		frames++;
		for (let k = 0; k < crawlers.length; k++) {
			const c = crawlers[k]!;
			const mesh = critters[c.kind];
			const n = at[c.kind];
			if (n >= CRITTERS[c.kind].room) continue;
			at[c.kind]++;
			if (c.kind === "crab") {
				// A crab picks its way about its spot, sideways, stopping and going.
				const t = clock * 0.18 + c.phase;
				const go = Math.max(0, Math.sin(t * 2.3));
				c.x = c.ax + 0.09 * Math.sin(t) * (0.5 + go);
				c.z = c.az + 0.09 * Math.cos(t * 0.8) * (0.5 + go);
				// It goes a hair's breadth a frame: the bottom under it is asked again one frame in three.
				if ((k + frames) % 3 === 0) c.y = floor(c.x, c.z);
			}
			q.setFromAxisAngle(UP, c.turn + (c.kind === "crab" ? 0.3 * Math.sin(clock * 0.2 + c.phase) : 0));
			// On land out of the water (an island over its spot) it is not drawn.
			const cy = c.y;
			s.setScalar(cy > -0.04 ? 0 : c.size);
			v.set(c.x, cy + 0.002, c.z);
			m.compose(v, q, s);
			mesh.setMatrixAt(n, m);
			const tints = CRITTERS[c.kind].tints;
			const tint = tints[Math.floor(c.tone * tints.length) % tints.length]!;
			tintOf(mesh).setXYZ(n, tint[0], tint[1], tint[2]);
		}
		for (const kind of CRITTER_KINDS) {
			showing(critters[kind], at[kind]);
			critters[kind].instanceMatrix.needsUpdate = true;
			tintOf(critters[kind]).needsUpdate = true;
		}
	};

	/** Gives each patch the fish it holds, nearest patches first, as many as the school has room for. */
	const random = stream(seed * 13 + 5);
	const settle = (ex: number, ez: number) => {
		const patches = [...model.patches.entries()].sort(([, a], [, b]) => Math.hypot((a.ix + 0.5) * PATCH - ex, (a.iz + 0.5) * PATCH - ez) - Math.hypot((b.ix + 0.5) * PATCH - ex, (b.iz + 0.5) * PATCH - ez));
		for (const kind of FISH_KINDS) {
			const school = schools[kind];
			const owner = owners[kind];
			const want = new Map<string, number>();
			let left = school.o.room;
			for (const [key, patch] of patches) {
				const n = Math.min(left, Math.min(PATCH_MOST, Math.floor(patch.pop[kind])));
				if (n > 0) want.set(key, n);
				left -= n;
				if (left <= 0) break;
			}
			const have = new Map<string, number>();
			for (let i = school.count - 1; i >= 0; i--) {
				const key = owner[i]!;
				const got = have.get(key) ?? 0;
				if (got >= (want.get(key) ?? 0)) {
					const moved = school.remove(i);
					if (moved >= 0) owner[i] = owner[moved]!;
					owner.length = school.count;
				} else have.set(key, got + 1);
			}
			const spec = LIFE[kind];
			const keeps = SCHOOLS[kind];
			for (const [key, n] of want) {
				const patch = model.patches.get(key)!;
				// What it keeps to: weighed by what each is worth to it and how far grown, so a cloud of chromis hangs over the
				// big branching heads more than the young ones, and none over a sprig.
				const homes = patch.plants.filter((p) => (spec.homes[p.kind] ?? 0) > 0 && p.grown > 0.15);
				let worth = 0;
				for (const p of homes) worth += (spec.homes[p.kind] ?? 0) * p.grown;
				for (let k = have.get(key) ?? 0; k < n; k++) {
					let home: Plant | null = null;
					for (let pick = random() * worth, h = 0; h < homes.length && !home; h++) if ((pick -= (spec.homes[homes[h]!.kind] ?? 0) * homes[h]!.grown) <= 0 || h === homes.length - 1) home = homes[h]!;
					const [hx, hz] = home ? [home.x, home.z] : [(patch.ix + 0.5) * PATCH, (patch.iz + 0.5) * PATCH];
					const ground = home ? floorOf(home) : floor(hx, hz);
					// How tall and wide what it keeps to stands: kelp to its height, the rest by their size as grown.
					const grownSize = home ? (home.kind === "kelp" ? home.size * home.grown : home.size * (0.12 + 0.88 * home.grown)) : 0;
					const tall = home ? grownSize * (home.kind === "kelp" ? 1 : GROWTHS[home.kind].tall) : 0;
					const wide = home ? Math.max(0.03, (home.kind === "kelp" ? 1 : grownSize) * GROWTHS[home.kind].wide) : 0;
					const [lo, hi] = spec.over ?? [0.2, 0.4];
					// Over a coral head or a rock it hovers a little over the top; in kelp anywhere up the frond; on open bottom, as it likes.
					const hy = !home ? ground + lo + (hi - lo) * random() : home.kind === "kelp" ? ground + lo + (Math.max(lo, tall) - lo) * random() : ground + tall + keeps.over[0] + (keeps.over[1] - keeps.over[0]) * random();
					// A newcomer comes in from the edge of its home's reach, not out of nothing in the middle of it.
					const a = random() * Math.PI * 2;
					const roam = Math.max(spec.roam ?? 0.4, wide * 2.5);
					// Each a little its own size; and among the saithe a few old big ones, twice the rest.
					const size = kind === "perch" && random() < 0.08 ? 1.7 + 0.5 * random() : 0.85 + 0.3 * random();
					const slot = school.add(hx + Math.cos(a) * roam, hy, hz + Math.sin(a) * roam, hx, hy, hz, roam, random, size);
					if (slot < 0) break;
					if (home && home.kind !== "rock") school.keepTo(slot, hx, ground + tall, hz, wide, tall);
					owner[slot] = key;
				}
			}
		}
	};

	const threats = new Float32Array(4 * 6);
	const waters: Waters = { floor: fishFloor, ceiling: -0.25, threats, threatCount: 0 };
	/** Adds something that frightens the fish, if there is room for it. */
	const threaten = (x: number, y: number, z: number, reach: number) => {
		const t = waters.threatCount;
		if (t * 4 >= threats.length) return;
		threats[t * 4] = x;
		threats[t * 4 + 1] = y;
		threats[t * 4 + 2] = z;
		threats[t * 4 + 3] = reach;
		waters.threatCount = t + 1;
	};
	// The boats on the water over them: looked for among what is in the scene once a second (a hull is named for its
	// kind, boat.ts), then followed each frame. A hull going over shallow water sends what is under it off; going fast,
	// further.
	const boats: THREE.Object3D[] = [];
	const boatWas = new Float32Array(8 * 2);
	let boatsLooked = 1e9;
	const lookForBoats = () => {
		boats.length = 0;
		const root = group.parent;
		if (!root) return;
		for (const one of root.children) if (one !== group && one.name.startsWith("boat:") && boats.length < 8) boats.push(one);
		boatWas.fill(NaN);
	};
	const eyeWas = { x: NaN, y: NaN, z: NaN, pace: 0 };
	const FWD = new THREE.Vector3();
	const SIDE = new THREE.Vector3();
	const LIFT = new THREE.Vector3();
	/** Puts each near fish's copy where its boid is, nosed along its way, and its beat. */
	const drawFish = (kind: FishKind, ex: number, ez: number) => {
		const school = schools[kind];
		const mesh = fishMeshes[kind];
		const out = mesh.instanceMatrix.array as Float32Array;
		const swim = swims[kind].array as Float32Array;
		const tint = tintOf(mesh).array as Float32Array;
		const tints = SCHOOLS[kind].tints;
		const length = LIFE[kind].length;
		let n = 0;
		for (let i = 0; i < school.count; i++) {
			const x = school.pos[i * 3]!;
			const y = school.pos[i * 3 + 1]!;
			const z = school.pos[i * 3 + 2]!;
			const d2 = (x - ex) * (x - ex) + (z - ez) * (z - ez);
			if (d2 > FISH_SEEN * FISH_SEEN || (d2 > FISH_FEWER * FISH_FEWER && i & (d2 > FISH_FEWEST * FISH_FEWEST ? 3 : 1))) continue;
			FWD.set(school.vel[i * 3]!, school.vel[i * 3 + 1]! * 0.6, school.vel[i * 3 + 2]).normalize();
			SIDE.crossVectors(FWD, UP);
			if (SIDE.lengthSq() < 1e-6) SIDE.set(0, 0, 1);
			SIDE.normalize();
			LIFT.crossVectors(SIDE, FWD);
			const size = length * school.size[i]!;
			const k = n * 16;
			// Columns: the fish's nose (x) along its way, its back (y) up, its flank (z) across; all at its size.
			out[k] = FWD.x * size;
			out[k + 1] = FWD.y * size;
			out[k + 2] = FWD.z * size;
			out[k + 3] = 0;
			out[k + 4] = LIFT.x * size;
			out[k + 5] = LIFT.y * size;
			out[k + 6] = LIFT.z * size;
			out[k + 7] = 0;
			out[k + 8] = SIDE.x * size;
			out[k + 9] = SIDE.y * size;
			out[k + 10] = SIDE.z * size;
			out[k + 11] = 0;
			out[k + 12] = x;
			out[k + 13] = y;
			out[k + 14] = z;
			out[k + 15] = 1;
			swim[n * 2] = school.beat[i]!;
			swim[n * 2 + 1] = Math.min(1, school.speed(i) / school.o.fast);
			const t = tints[i % tints.length]!;
			tint[n * 3] = t[0];
			tint[n * 3 + 1] = t[1];
			tint[n * 3 + 2] = t[2];
			n++;
		}
		showing(mesh, n);
		mesh.instanceMatrix.needsUpdate = true;
		swims[kind].needsUpdate = true;
		tintOf(mesh).needsUpdate = true;
	};

	let clock = 0;
	let since = { grow: 1e9, settle: 1e9, version: -1, floor: 0 };
	let shown = false;
	let enabled = true;
	let ageing = 0;
	const cost = { boids: 0, model: 0, draw: 0, fish: 0, steered: 0 };
	const ease = (was: number, now: number) => was * 0.9 + now * 0.1;

	return {
		model,
		group,
		/** Slides it under the view as the town drifts: it is drawn `dx`, `dz` back. */
		shift(dx: number, dz: number) {
			group.position.set(-dx, 0, -dz);
		},
		/**
		 * A frame: `eye` is where the looking is from in the world's own frame; `show` whether the bottom can be seen. The
		 * model is moved on four times a second; the fish every frame, only while they can be seen.
		 */
		tick(dt: number, eye: { x: number; y: number; z: number }, show: boolean) {
			if (!enabled) return;
			clock += dt;
			since.grow += dt;
			since.settle += dt;
			const t0 = performance.now();
			if (since.grow >= 0.25) model.around(eye.x, eye.z, ECO_NEAR, ECO_FAR);
			const t1 = performance.now();
			cost.model = ease(cost.model, t1 - t0);
			group.visible = show;
			if (!show) {
				if (shown) for (const kind of FISH_KINDS) showing(fishMeshes[kind], 0);
				shown = false;
				if (since.grow >= 0.25) since.grow = 0;
				return;
			}
			since.floor += dt;
			if (since.floor >= FLOOR_FRESH) {
				forget();
				since.floor = 0;
			}
			if (!shown || since.grow >= 0.25) {
				layGrowth(eye.x, eye.y, eye.z);
				if (since.version !== model.version || since.settle > 1) {
					layCritters(eye.x, eye.z);
					settle(eye.x, eye.z);
					since.settle = 0;
					since.version = model.version;
				}
				since.grow = 0;
			}
			shown = true;
			const t2 = performance.now();
			// What frightens the fish. The swimmer (the eye): one who hangs still is let come within a few metres, one who
			// comes on fast sends them off from further. Ground just cleared. And the boats going over.
			const moved = Math.hypot(eye.x - eyeWas.x, eye.y - eyeWas.y, eye.z - eyeWas.z);
			eyeWas.pace = Number.isFinite(moved) && dt > 0 && moved < 1 ? eyeWas.pace * 0.85 + (moved / dt) * 0.15 : 0;
			Object.assign(eyeWas, { x: eye.x, y: eye.y, z: eye.z });
			waters.threatCount = 0;
			threaten(eye.x, eye.y, eye.z, 0.2 + Math.min(0.3, eyeWas.pace * 0.35));
			if (scare[4]! > 0) {
				scare[4] = scare[4]! - dt;
				threaten(scare[0]!, scare[1]!, scare[2]!, scare[3]!);
			}
			boatsLooked += dt;
			if (boatsLooked > 1) {
				lookForBoats();
				boatsLooked = 0;
			}
			for (let b = 0; b < boats.length; b++) {
				const boat = boats[b]!;
				// The boat is in the scene's frame; the fish in the world's, which the group is slid back from.
				const bx = boat.position.x - group.position.x;
				const bz = boat.position.z - group.position.z;
				const pace = Number.isFinite(boatWas[b * 2]!) && dt > 0 ? Math.hypot(bx - boatWas[b * 2]!, bz - boatWas[b * 2 + 1]!) / dt : 0;
				boatWas[b * 2] = bx;
				boatWas[b * 2 + 1] = bz;
				if (!boat.visible || boat.position.y < -0.6 || boat.position.y > 0.6 || (bx - eye.x) ** 2 + (bz - eye.z) ** 2 > FISH_SEEN * FISH_SEEN) continue;
				threaten(bx, waters.ceiling, bz, 0.45 + Math.min(0.5, pace * 0.5));
			}
			let steered = 0;
			let fish = 0;
			const near = { x: eye.x, y: eye.y, z: eye.z, near: FISH_SEEN, seldom: 8 };
			for (const kind of FISH_KINDS) {
				schools[kind].step(Math.min(dt, 0.1), waters, near);
				steered += schools[kind].steered;
				fish += schools[kind].count;
			}
			const t3 = performance.now();
			for (const kind of FISH_KINDS) drawFish(kind, eye.x, eye.z);
			moveCritters(clock);
			const t4 = performance.now();
			cost.boids = ease(cost.boids, t3 - t2);
			cost.draw = ease(cost.draw, t4 - t3 + (t2 - t1));
			cost.fish = fish;
			cost.steered = steered;
		},
		/**
		 * The game's time going by (`dt`, game seconds): the growth grows and spreads, the animals come and breed. Worked
		 * out four times a game second; the drawing catches up on its next frame.
		 */
		age(dt: number) {
			if (!enabled) return;
			ageing += dt;
			if (ageing < 0.25) return;
			const t0 = performance.now();
			model.tick(ageing);
			ageing = 0;
			cost.model = ease(cost.model, performance.now() - t0);
		},
		/** What has come to live in a player's planting since last asked. */
		arrivals: () => model.arrivals(),
		/** The patches a player has touched, for the save; and putting them back from one. */
		save: () => model.save(),
		restore(saved: SavedLife | readonly SavedPatch[] | undefined) {
			model.restore(saved);
			onClear?.(0, 0, 0);
			forget();
			since.grow = 1e9;
			since.version = -1;
		},
		/**
		 * What grows round a point (the world's frame) as the reef's animals see homes: coral heads, rocks, kelp and seagrass
		 * within `reach`. The patches there are laid if they were not.
		 */
		homes(cx: number, cz: number, reach: number) {
			model.around(cx, cz, ECO_NEAR, ECO_FAR);
			const out: { kind: (typeof HOME_OF)[PlantKind]; x: number; y: number; z: number; size: number; warm: boolean }[] = [];
			for (const patch of model.patches.values())
				for (const p of patch.plants) {
					if (Math.hypot(p.x - cx, p.z - cz) > reach || (p.kind === "rock" && p.size < 0.16)) continue;
					const size = p.kind === "kelp" ? 0.3 : p.size * (0.12 + 0.88 * p.grown);
					out.push({ kind: HOME_OF[p.kind], x: p.x, y: floor(p.x, p.z), z: p.z, size, warm: patch.warm > 0.5 });
				}
			return out;
		},
		/** The guide ids of the fish and animals within `reach` of a point of the world, each with where the nearest is. */
		seen(x: number, y: number, z: number, reach: number) {
			const found = new Map<string, { id: string; x: number; y: number; z: number; d: number }>();
			const near = (id: string, px: number, py: number, pz: number) => {
				const d = Math.hypot(px - x, py - y, pz - z);
				if (d <= reach && d < (found.get(id)?.d ?? Infinity)) found.set(id, { id, x: px, y: py, z: pz, d });
			};
			for (const kind of FISH_KINDS) {
				const school = schools[kind];
				for (let i = 0; i < school.count; i++) if (!school.far[i]) near(LIFE[kind].guide, school.pos[i * 3]!, school.pos[i * 3 + 1]!, school.pos[i * 3 + 2]!);
			}
			for (const c of crawlers) near(LIFE[c.kind].guide, c.x, c.y, c.z);
			return [...found.values()];
		},
		/**
		 * Clears a circle of the bottom at a point of the world (see `EcologyModel.clear`), and the fish there scatter from it
		 * for a few seconds. `onClear` (the seabed) clears its own pieces there too. How many growths were taken.
		 */
		clear(x: number, z: number, r: number) {
			const taken = model.clear(x, z, r);
			scare.set([x, floor(x, z) + 0.2, z, r + 0.4, 3]);
			forget();
			since.grow = 1e9;
			since.version = -1;
			onClear?.(x, z, r);
			return taken;
		},
		/** Whether a point of the world lies in cleared ground: for the seabed's own pieces. */
		isCleared: (x: number, z: number) => model.isCleared(x, z),
		/** Plants a sprig of something, or sets down a rock, at a point of the world. Whether there was room. */
		plant(kind: PlantKind, x: number, z: number) {
			const done = model.plant(kind, x, z);
			since.grow = 1e9;
			return !!done;
		},
		/** Lets some of an animal go at a point of the world. */
		release(kind: LifeKind, x: number, z: number, n = 8) {
			model.release(kind, x, z, n);
			since.grow = 1e9;
			since.version = -1;
		},
		/** For tests and the readout: what is laid, what swims, and what it costs, milliseconds a frame. */
		report() {
			const drawn = Object.fromEntries(FISH_KINDS.map((k) => [k, fishMeshes[k].count]));
			const plants = Object.fromEntries(PLANT_KINDS.map((k) => [k, growths[k].count + (distant[k]?.count ?? 0)]));
			const plainer = Object.fromEntries(PLANT_KINDS.filter((k) => distant[k]).map((k) => [k, distant[k]!.count]));
			const feeding = Object.fromEntries(FISH_KINDS.map((k) => [k, schools[k].mode.subarray(0, schools[k].count).reduce((n, m) => n + (m === PECK ? 1 : 0), 0)]));
			const hiding = Object.fromEntries(FISH_KINDS.map((k) => [k, schools[k].mode.subarray(0, schools[k].count).reduce((n, m) => n + (m === HIDE ? 1 : 0), 0)]));
			return { ...model.counts(), drawn, drawnPlants: plants, plainer, feeding, hiding, cost: { ...cost } };
		},
		/** Turns the whole of it off (nothing drawn, nothing moved) or on again: for measuring what it costs. */
		switch(on: boolean) {
			enabled = on;
			if (!on) group.visible = false;
		},
		/** Lets time go by for the growth and the animals alone, a second at a time: for tests and for a night slept through. */
		grow(seconds: number) {
			for (let left = seconds; left > 0; left -= 1) model.tick(Math.min(1, left));
			since.grow = 1e9;
			since.version = -1;
		},
		/** The nearest growth of a kind to a point of the world, or null: for tests and for pointing a player at one. */
		nearest(kind: PlantKind, x: number, z: number) {
			let best: Plant | null = null;
			for (const patch of model.patches.values()) for (const p of patch.plants) if (p.kind === kind && (!best || Math.hypot(p.x - x, p.z - z) < Math.hypot(best.x - x, best.z - z))) best = p;
			return best && { x: best.x, y: floor(best.x, best.z), z: best.z, size: best.size, grown: best.grown };
		},
		/** Lays everything afresh (another seed, or another water): for a new world, and for tests. */
		reseed(n: number) {
			model.seed = n;
			model.patches.clear();
			model.version++;
			since = { grow: 1e9, settle: 1e9, version: -1, floor: 0 };
			forget();
		},
	};
};
export type Ecology = ReturnType<typeof createEcology>;

/** What a player can set down: each growth and each animal, with what it is called; for the picker. */
export const ECO_ITEMS: readonly { ref: string; kind: "plant" | "life"; label: string; words: string }[] = [
	...PLANT_KINDS.map((k) => ({ ref: k, kind: "plant" as const, label: PLANTS[k].label, words: `${k} ${PLANTS[k].warm === true ? "coral reef warm" : PLANTS[k].warm === false ? "cold seaweed" : ""} underwater seabed grow` })),
	...LIFE_KINDS.map((k) => ({ ref: k, kind: "life" as const, label: `${LIFE[k].label} Spawn`, words: `${k} ${LIFE[k].fish ? "fish school eggs" : "animal"} spawn underwater` })),
];
