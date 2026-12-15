/**
 * The open water's life, out in the world round the town: jellies drifting in the warm water and the cold, a ball of
 * sardines driven up by sailfish or tuna, a whale shark feeding at the surface, a school of hammerheads milling deep
 * by day, barracuda that hang and watch a swimmer, flying fish thrown up by a running boat, squid that rise to the
 * lights at night; and in the Arctic, lion's mane jellies, a herring shoal, belugas, narwhals and harp seals.
 *
 * And what makes a crossing of the open ocean: now and then (minutes apart, never on a schedule you could count on) a
 * pod of dolphins comes racing in from abeam to ride a running boat's bow, a sperm whale lies blowing far off and then
 * sounds with its flukes held up against the sky, and a hunt on a bait ball brings the boobies (the gannets, in the cold)
 * wheeling over it and plunging in, so a flock working the water marks the ball from a long way off.
 *
 * Each group lives at a place in the world (the town drifts past it, a swimmer can swim up to it) and goes about its
 * own life there. Groups are brought on and taken off only where nobody can see: far off, or deep under an eye that is
 * above the water (from there the sea hides everything under it). Every animal's height is kept as a depth under the
 * swell, and the shader puts it there with the clock and calm the sea is drawn by, so in a storm's sea nothing is
 * thrown up through the surface unless it means to be: a breath, a leap, a fin cutting the water.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { FRAGMENT, rooted, swaying, tinted } from "./shapes";
import { GUIDE } from "./fieldguide";
import { OCEANIC, type OceanicId } from "./oceanic";
import { SPECIES, type Species, type SpeciesId, SWIMMING, SWIMMING_FRAGMENT } from "./species";

/** Every animal the open water has a model for: its own (species.ts) and its visitors' (oceanic.ts). */
export type LifeId = SpeciesId | OceanicId;
const MODELS: Record<LifeId, () => Species> = { ...SPECIES, ...OCEANIC };
/** What the field guide has an entry for: only those are told of as seen. */
const KNOWN = new Set<string>(GUIDE.map((one) => one.id));

const TAU = Math.PI * 2;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (lo: number, hi: number, v: number) => {
	const t = clamp((v - lo) / (hi - lo));
	return t * t * (3 - 2 * t);
};
/** An angle brought within half a turn of nought. */
const wrap = (a: number) => a - TAU * Math.round(a / TAU);
const hash = (n: number) => {
	const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return v - Math.floor(v);
};

/** The sea's height at a point of the scene: `swell()` in the shaders, all three trains, at the clock and calm it is drawn by. */
export const seaHeight = (x: number, z: number, time: number, calm: number) => {
	const train = (dx: number, dz: number, length: number, amp: number, speed: number) => {
		const l = Math.hypot(dx, dz);
		return amp * Math.sin(((TAU / length) * (dx * x + dz * z)) / l - speed * time);
	};
	return calm * (train(1, 0.35, 46, 0.5, 0.52) + train(0.8, -0.6, 24, 0.22, 0.78) + train(-0.2, 1, 13, 0.085, 1.1));
};

/** How far off anything can be seen under the water, and how far out round the town life is kept going. */
export const SEEN = 70;
const KEEP = 95;

/** What lives in each climate: groups of each kind kept about the town. */
export type Kind = "jellies" | "stingers" | "manes" | "ball" | "whaleshark" | "hammerheads" | "barracuda" | "squid" | "belugas" | "narwhals" | "seals" | "bowriders" | "spermwhale";
export const LIFE: Record<string, readonly { kind: Kind; count: number }[]> = {
	lagoon: [
		{ kind: "jellies", count: 2 },
		{ kind: "ball", count: 1 },
		{ kind: "whaleshark", count: 1 },
		{ kind: "hammerheads", count: 1 },
		{ kind: "barracuda", count: 1 },
		{ kind: "squid", count: 1 },
	],
	"high-seas": [
		{ kind: "stingers", count: 2 },
		{ kind: "jellies", count: 1 },
		{ kind: "ball", count: 1 },
		{ kind: "hammerheads", count: 1 },
		{ kind: "squid", count: 2 },
	],
	"north-swell": [
		{ kind: "manes", count: 3 },
		{ kind: "ball", count: 1 },
		{ kind: "belugas", count: 1 },
		{ kind: "narwhals", count: 1 },
		{ kind: "seals", count: 1 },
	],
};
/** The species each kind of group is made of, in each climate (a ball's hunters differ). */
export const MEMBERS = (kind: Kind, climate: string): LifeId[] =>
	({
		jellies: ["moonjelly"],
		stingers: ["stinger"],
		manes: ["lionsmane"],
		ball: climate === "north-swell" ? ["herring"] : climate === "lagoon" ? ["sardine", "sailfish"] : ["sardine", "tuna", "sailfish"],
		whaleshark: ["whaleshark"],
		hammerheads: ["hammerhead"],
		barracuda: ["barracuda"],
		squid: ["squid"],
		belugas: ["beluga"],
		narwhals: ["narwhal"],
		seals: ["harpseal"],
		bowriders: ["dolphin"],
		spermwhale: ["spermwhale"],
	})[kind] as LifeId[];
/**
 * Flying fish are not kept in groups: they are put up by a boat running fast, in warm water and the open ocean. The
 * same water is where the visitors come: the bow-riding dolphins and the sperm whale (the cold has its orcas and
 * humpbacks, creatures.ts).
 */
export const FLIERS = ["lagoon", "high-seas"];
/** The plunge diver that works a bait ball in each climate: a booby in warm water and the open ocean, a gannet in the cold. */
export const BIRDS: Record<string, "booby" | "gannet"> = { lagoon: "booby", "high-seas": "booby", "north-swell": "gannet" };
/** How many birds a hunt brings, and the chance that a hunt brings any (a herring shoal driven up in the cold nearly always does). */
export const FLOCK: Record<string, { birds: number; chance: number }> = { lagoon: { birds: 9, chance: 0.6 }, "high-seas": { birds: 12, chance: 0.6 }, "north-swell": { birds: 14, chance: 0.85 } };

/** How many of each species can be drawn at once: room for a group or two more than a climate keeps. */
const ROOM: Record<LifeId, number> = { sardine: 460, herring: 460, tuna: 16, sailfish: 10, flyingfish: 28, barracuda: 10, whaleshark: 3, hammerhead: 30, squid: 60, moonjelly: 160, stinger: 140, lionsmane: 8, beluga: 12, narwhal: 10, harpseal: 8, dolphin: 12, spermwhale: 2, booby: 28, boobydive: 28, gannet: 32, gannetdive: 32 };

// ── The visitors' ways, in numbers ─────────────────────────────────────────────────────────────────────────────

/**
 * Bow-riding: the boat a pod will ride (on the water, running at `least` to `most` world units a second, in a sea no
 * rougher than `calm`); how long it must have been running in open water before one may come, and how long on average
 * one then takes to find it; the seconds before the first and between one and the next (each the least, and as much
 * again at most); and how long a pod rides before it peels away.
 */
export const RIDE = { least: 0.9, most: 5.2, calm: 2.4, after: 8, wait: 18, first: 35, again: 170, ride: 35 } as const;
/** The sperm whale: the seconds before the first and between one and the next (the least, and as much again at most), how far off it comes up, and how many times it blows before it sounds. */
export const SPERM = { first: 70, again: 240, near: 24, far: 42, blows: 3 } as const;

/**
 * Where a bow-rider keeps against a boat drawn at `size` (its hull about 1.7 of that long and 0.72 across), for a
 * dolphin `long` world units long: how far ahead of the boat's middle, how far to starboard (port is less than 0), and
 * how deep. Two on the pressure wave under the stem, one a little behind and below the other; two on the bow wave just
 * off either bow; two further out and back, on the quarter waves.
 */
export const station = (k: number, size: number, long: number): [ahead: number, side: number, depth: number] => {
	const bow = 0.85 * size;
	const half = 0.36 * size;
	const all: [number, number, number][] = [
		[bow + 0.55 * long + 0.03, 0.04, -0.09],
		[bow + 0.35 * long, -0.09, -0.16],
		[bow * 0.55, half + 0.11, -0.1],
		[bow * 0.5, -(half + 0.12), -0.12],
		[bow * 0.05, half + 0.38, -0.17],
		[-bow * 0.25, -(half + 0.42), -0.2],
	];
	return all[((k % all.length) + all.length) % all.length] as [number, number, number];
};

/** Something that swims after a moving point: where it is, how it is going, which way it faces. */
export interface Mover {
	x: number;
	y: number;
	z: number;
	vx: number;
	vy: number;
	vz: number;
	heading: number;
	pitch: number;
	speed: number;
}
/**
 * Swims a mover after a point that is itself going at `vx`, `vz`: at the point's own pace and enough more to close the
 * gap (`grip` of it each second), never faster than `most`, its way eased round rather than flung; it faces where it goes.
 */
export const pursue = (b: Mover, tx: number, ty: number, tz: number, vx: number, vz: number, most: number, dt: number, grip = 2.2) => {
	let [wx, wz] = [vx + (tx - b.x) * grip, vz + (tz - b.z) * grip];
	const wy = clamp((ty - b.y) * grip, -1.2, 1.2);
	const level = Math.hypot(wx, wz);
	if (level > most) [wx, wz] = [(wx * most) / level, (wz * most) / level];
	const k = Math.min(1, dt * 4);
	b.vx += (wx - b.vx) * k;
	b.vy += (wy - b.vy) * k;
	b.vz += (wz - b.vz) * k;
	b.x += b.vx * dt;
	b.y += b.vy * dt;
	b.z += b.vz * dt;
	b.speed = Math.hypot(b.vx, b.vz);
	if (b.speed > 0.04) b.heading += wrap(Math.atan2(b.vz, b.vx) - b.heading) * Math.min(1, dt * 6);
	b.pitch += (clamp(Math.atan2(b.vy, Math.max(b.speed, 0.3)), -0.7, 0.7) - b.pitch) * Math.min(1, dt * 4);
};

/**
 * A sperm whale sounding, `u` of the way through, for a whale `long` world units long that has been lying with its
 * middle at `log`: how far its middle is ahead of where it began, how high it is, and how far nose down. It goes on and
 * arches over, head down, so that its flukes come up out of the water; they stand there over the place where they rose,
 * and slide straight down out of sight as it goes under them.
 */
export const sounding = (u: number, long: number, log: number): [ahead: number, y: number, pitch: number] => {
	const half = long / 2;
	const tip = (y: number, pitch: number) => y + half * Math.sin(-pitch);
	// Over: on, and head down.
	const over = smooth(0.05, 0.4, Math.min(u, 0.4));
	const ahead0 = 0.3 * long * smooth(0, 0.4, Math.min(u, 0.4));
	const pitch0 = -0.8 * over;
	const y0 = log - 0.06 * long * smooth(0.1, 0.4, Math.min(u, 0.4));
	if (u <= 0.4) return [ahead0, y0, pitch0];
	// Flukes up, held, and down: their tip stays over one place, the rest of it swinging down under them.
	const pitch = -0.8 - 0.7 * smooth(0.4, 0.75, u);
	const rise = tip(y0, pitch0);
	const peak = 0.34 * long;
	const high = u < 0.58 ? rise + (peak - rise) * smooth(0.4, 0.58, u) : peak - (peak + 0.45 * long) * smooth(0.58, 1, u);
	return [ahead0 + half * (Math.cos(pitch) - Math.cos(pitch0)), high - half * Math.sin(-pitch), pitch];
};

// ── Drawing ────────────────────────────────────────────────────────────────────────────────────────────────────

/** One animal as it is drawn this frame: where it is (its height a depth under the swell), how it is turned, and how it moves. */
export interface Pose {
	x: number;
	y: number;
	z: number;
	heading: number;
	pitch: number;
	roll: number;
	size: number;
	phase: number;
	effort: number;
	/** 1: it may break the surface (a breath, a leap). */
	out: number;
	pose: number;
	glow: number;
	dark: number;
	grown: number;
}

/**
 * One kind of thing that swims, drawn as many times as it has room for in one mesh: an animal, or a machine built the
 * same way (droneView.ts). `afloat` false holds the copies where they are put (the gallery).
 */
export const createHerd = <Id extends string>(scene: TessellateScene, id: Id, species: Species, room: number, afloat: boolean) => {
	const material = scene.shader(SWIMMING, SWIMMING_FRAGMENT);
	// Kept out of the sun's view: they cast no shadow, and the shadow pass is spared drawing them.
	delete material.userData.depth;
	const pivot = Array.from({ length: 8 }, () => new THREE.Vector4());
	const swing = Array.from({ length: 8 }, () => new THREE.Vector4());
	species.rigs.forEach((rig, n) => {
		pivot[n + 1]?.set(rig.pivot[0], rig.pivot[1], rig.pivot[2], rig.move);
		swing[n + 1]?.set(...rig.swing);
	});
	const bend = species.bend;
	material.uniforms = {
		...material.uniforms,
		uPivot: { value: pivot },
		uSwing: { value: swing },
		uBody: { value: new THREE.Vector4(bend === "side" ? 1 : 0, bend === "up" ? 1 : 0, species.wave, 0.5) },
		uReach: { value: new THREE.Vector4(...species.reach, 0) },
		uGlowCol: { value: new THREE.Vector3(...species.glow) },
		uAfloat: { value: afloat ? 1 : 0 },
	};
	const state = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
	const look = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
	state.setUsage(THREE.DynamicDrawUsage);
	look.setUsage(THREE.DynamicDrawUsage);
	species.geometry.setAttribute("aState", state);
	species.geometry.setAttribute("aLook", look);
	const mesh = scene.adopt(new THREE.InstancedMesh(species.geometry, material, room));
	mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
	mesh.count = 0;
	mesh.visible = false;
	let n = 0;
	// Where this frame's copies are, all told: the scene leaves the mesh out when none of them is in view.
	const ball = new THREE.Sphere();
	const [least, most] = [new THREE.Vector3(), new THREE.Vector3()];
	let long = 0;
	species.geometry.computeBoundingSphere();
	const girth = (species.geometry.boundingSphere?.radius ?? 1) + (species.geometry.boundingSphere?.center.length() ?? 0);
	const matrix = mesh.instanceMatrix.array as Float32Array;
	const states = state.array as Float32Array;
	const looks = look.array as Float32Array;
	/** What was drawn, for the audit: each copy's pose, as far as the mesh's count (it is written over each frame, not emptied, which would let its store go). */
	const drawn: Pose[] = [];
	return {
		id,
		species,
		mesh,
		material,
		drawn,
		begin() {
			n = 0;
			least.setScalar(Infinity);
			most.setScalar(-Infinity);
			long = 0;
		},
		/** Draws one copy: `p` as it is, but at `x`, `z` in the scene. */
		put(p: Pose, x = p.x, z = p.z) {
			if (n >= room) return;
			// The frame: turned to its heading (about y), pitched (about z), rolled (about x), as three.js's "YZX" Euler.
			// Hundreds of copies a frame: plain numbers, nothing made to be thrown away.
			const a = Math.cos(p.roll);
			const b = Math.sin(p.roll);
			const c = Math.cos(-p.heading);
			const d = Math.sin(-p.heading);
			const e = Math.cos(p.pitch);
			const f = Math.sin(p.pitch);
			const s = species.length * p.size;
			const o = n * 16;
			matrix[o] = c * e * s;
			matrix[o + 1] = f * s;
			matrix[o + 2] = -d * e * s;
			matrix[o + 3] = 0;
			matrix[o + 4] = (b * d - a * c * f) * s;
			matrix[o + 5] = a * e * s;
			matrix[o + 6] = (a * d * f + b * c) * s;
			matrix[o + 7] = 0;
			matrix[o + 8] = (b * c * f + a * d) * s;
			matrix[o + 9] = -b * e * s;
			matrix[o + 10] = (a * c - b * d * f) * s;
			matrix[o + 11] = 0;
			matrix[o + 12] = x;
			matrix[o + 13] = p.y;
			matrix[o + 14] = z;
			matrix[o + 15] = 1;
			const k = n * 4;
			states[k] = p.phase;
			states[k + 1] = p.effort;
			states[k + 2] = p.out;
			states[k + 3] = p.pose;
			looks[k] = p.glow;
			looks[k + 1] = p.dark;
			looks[k + 2] = p.grown;
			drawn[n] = p;
			n++;
			least.set(Math.min(least.x, x), Math.min(least.y, p.y), Math.min(least.z, z));
			most.set(Math.max(most.x, x), Math.max(most.y, p.y), Math.max(most.z, z));
			long = Math.max(long, s);
		},
		end() {
			mesh.count = n;
			mesh.visible = n > 0;
			if (!n) return;
			// As far from the middle of them all as the farthest of them, and then as far again as any part of one reaches
			// from its own middle (a jelly's arms trail and sway: half as much again); and they ride the swell.
			ball.center.addVectors(least, most).multiplyScalar(0.5);
			ball.radius = least.distanceTo(most) / 2 + 1.5 * girth * long + 0.5;
			scene.bound(mesh, { ball, rides: true });
			mesh.instanceMatrix.clearUpdateRanges();
			mesh.instanceMatrix.addUpdateRange(0, n * 16);
			mesh.instanceMatrix.needsUpdate = true;
			state.clearUpdateRanges();
			state.addUpdateRange(0, n * 4);
			state.needsUpdate = true;
			look.clearUpdateRanges();
			look.addUpdateRange(0, n * 4);
			look.needsUpdate = true;
		},
		dispose() {
			scene.drop(mesh);
			species.geometry.dispose();
			material.dispose();
		},
	};
};

/** Every species drawn at once, each with as many copies as it has room for. `afloat` false holds them where they are put (the gallery). */
const stock = (scene: TessellateScene, afloat: boolean) => {
	const herds = new Map<LifeId, ReturnType<typeof herdOf>>();
	const herdOf = (id: LifeId, room: number) => createHerd(scene, id, MODELS[id](), room, afloat);
	return {
		herds,
		herd: (id: LifeId) => {
			let herd = herds.get(id);
			if (!herd) {
				herd = herdOf(id, ROOM[id]);
				herds.set(id, herd);
			}
			return herd;
		},
	};
};

// ── Living ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** One animal: where it is in the world (its height a depth under the swell), how it is going, and where it is in its beat. */
interface Body extends Pose {
	species: LifeId;
	speed: number;
	/** Its place in its group: an offset, a ring, a seed of its own. */
	ox: number;
	oy: number;
	oz: number;
	seed: number;
	/** What it is doing, and since when (a breath, a leap, a strike). */
	act: string;
	since: number;
	/** A leap: where it left the water, and how fast it was going up and along. (A swimmer after a moving point: how it is going.) */
	vx: number;
	vy: number;
	vz: number;
	/** When it next does what it does now and then (a breath), and a point it is making for (where a bird is diving). */
	due: number;
	gx: number;
	gz: number;
}
interface Group {
	/** Its own number, for as long as it lives. */
	id: number;
	kind: Kind;
	x: number;
	y: number;
	z: number;
	heading: number;
	/** Where it is making for, in the world. */
	tx: number;
	tz: number;
	born: number;
	seed: number;
	bodies: Body[];
	/** Whether any of it was drawn last frame; if not, it is lived at a few steps a second, and the time saved up till then. */
	shown: boolean;
	owed: number;
	/** A bait ball's shoal and its hunters, apart. */
	shoal: Body[];
	hunters: Body[];
	/** The group's own clock for what it does together: a hunt's turns, a pod's breaths. */
	stage: string;
	since: number;
	next: number;
	/** The birds working a bait ball, and whether they came to this hunt (`sure`: they always come, for a test). */
	birds: Body[];
	flock: boolean;
	sure: boolean;
	/** A visitor's own: the boat a pod rides (its place in the list, where it was and how it was going, in the world, and since when it has been no boat to ride) and until when; a whale's blows left. */
	boat: number;
	ride: { x: number; z: number; vx: number; vz: number; lost: number };
	until: number;
	left: number;
}

/** Everything round the town that the animals go by this frame. Places are the scene's (the world less the drift). */
export interface Around {
	/** The game's clock: the one the sea is drawn by. */
	time: number;
	drift: { x: number; z: number };
	eye: { x: number; y: number; z: number };
	/** The town (or, for a colonist, where they are): life is kept about it. */
	focus: { x: number; z: number; radius: number };
	/** The town's own decks: nothing comes up under them. */
	town: { x: number; z: number; radius: number };
	/** 0 by day to 1 at night. */
	night: number;
	/** How rough the sea is: 1 an ordinary swell, several times that in a storm. */
	calm: number;
	swimmer: { x: number; y: number; z: number } | null;
	/** Each boat about: `up` is how high it is over the water (an aircraft aloft) or, under 0, how deep (a sub); `size` the scale it is drawn at. */
	boats: readonly { x: number; z: number; heading: number; speed: number; up?: number; size?: number }[];
	/** Whether a point of the world is land, or water too shallow to swim in. */
	land: (x: number, z: number) => boolean;
}

interface Hooks {
	/** The climate whose life is kept about: fixed, or asked for each time groups are brought on, so that it can change as the sea does. `none` keeps nothing. */
	climate: string | (() => string);
	splash?: (size: number, x: number, z: number) => void;
	/** False: no groups are kept about the town; only those brought on (the gallery). */
	keep?: boolean;
}

const SPRAY = 160;

export const createPelagic = (scene: TessellateScene, hooks: Hooks) => {
	const { herd, herds } = stock(scene, true);
	// The birds, which keep their own height over the water (a bird high up is not lifted and dropped by the swell under it).
	const air = stock(scene, false);
	const climateNow = () => {
		const asked = typeof hooks.climate === "function" ? hooks.climate() : hooks.climate;
		return LIFE[asked] || asked === "none" ? asked : "lagoon";
	};
	let climate = climateNow();
	const groups: Group[] = [];
	const fliers: Body[] = [];
	let time = 0;
	let started = false;
	let nextFlush = 0;
	let born = 0;
	// The sea's clock and calm as it was last drawn: the spray is thrown from the surface as it is seen.
	const drawnSea = () => {
		const u = herd("moonjelly").material.uniforms as Record<string, { value: number }>;
		return { time: u.uTime?.value ?? time, calm: u.uCalm?.value ?? 1 };
	};

	// Spray: thrown up by a breath or a leap, falling back. Drops in the scene's own frame.
	const drop = tinted(new THREE.OctahedronGeometry(0.014, 0).scale(1, 2, 1), [0.86, 0.94, 0.98]);
	const sprayMesh = scene.adopt(new THREE.InstancedMesh(drop, scene.shader(rooted(), FRAGMENT, swaying(0)), SPRAY));
	sprayMesh.count = 0;
	delete (sprayMesh.material as THREE.Material).userData.depth;
	const drops = Array.from({ length: SPRAY }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 1, on: false }));
	let nextDrop = 0;
	const dummy = new THREE.Object3D();
	const UP = new THREE.Vector3(0, 1, 0);
	const flight = new THREE.Vector3();
	/**
	 * Throws spray up from the surface at a point of the world (or from `lift` over it: water running off a raised
	 * fluke), each drop leaning by `lean` for every unit it goes up: a whale's blow slanted forward.
	 */
	const throwUp = (wx: number, wz: number, count: number, up: number, out: number, size: number, ctx: Around, lift = 0, lean: readonly [number, number] = [0, 0]) => {
		const sea = drawnSea();
		const [x, z] = [wx - ctx.drift.x, wz - ctx.drift.z];
		const y = seaHeight(x, z, sea.time, sea.calm) + lift;
		for (let n = 0; n < count; n++) {
			const d = drops[nextDrop++ % SPRAY];
			if (!d) continue;
			const a = Math.random() * TAU;
			const r = Math.sqrt(Math.random()) * out;
			const vy = up * (0.45 + Math.random() * 0.75);
			Object.assign(d, { x: x + Math.cos(a) * r * 0.1, y, z: z + Math.sin(a) * r * 0.1, vx: Math.cos(a) * r + lean[0] * vy, vz: Math.sin(a) * r + lean[1] * vy, vy, size: size * (0.3 + 1.2 * Math.random() ** 2), life: 0, on: true });
		}
	};
	const ripple = (wx: number, wz: number, strength: number, ctx: Around) => scene.ripple(wx - ctx.drift.x, wz - ctx.drift.z, strength);

	const body = (species: LifeId, g: Group, n: number, extra: Partial<Body> = {}): Body => {
		const seed = hash(g.seed + n * 7.31);
		return { species, x: g.x, y: g.y, z: g.z, heading: g.heading, pitch: 0, roll: 0, size: 1, phase: seed * TAU, effort: 1, out: 0, pose: 0, glow: 0, dark: 0, grown: 1, speed: 0, ox: 0, oy: 0, oz: 0, seed, act: "", since: 0, vx: 0, vy: 0, vz: 0, due: 0, gx: 0, gz: 0, ...extra };
	};
	/** A bird's model, spread or folded, is drawn by the birds' own herds. */
	const flying = (id: LifeId) => id === "booby" || id === "boobydive" || id === "gannet" || id === "gannetdive";
	const spec = (id: LifeId) => (flying(id) ? air : { herd }).herd(id).species;

	/** The highest an animal may be under the swell, pitched as it is, for none of it to break the surface; deeper in a rough sea. */
	const ceiling = (b: Body, calm: number) => {
		const s = spec(b.species);
		const long = s.length * b.size;
		const up = Math.max(s.reachUp * Math.abs(Math.cos(b.pitch)) + 0.5 * Math.abs(Math.sin(b.pitch)), 0.02);
		// Every point is drawn at its depth under the swell where it is, so only its own reach above its middle counts; a
		// little more in a rough sea, where the water is never still enough to lie just under.
		return -(long * up) - 0.025 - 0.004 * Math.max(0, calm - 1);
	};
	/** How much deeper than usual a rough sea sends what keeps near the top. */
	const stormDepth = (calm: number) => clamp(0.1 * (calm - 1.3), 0, 0.9);

	/** Turns a body toward a point and swims it on at up to `most`, slowing as it arrives. */
	const steer = (b: Body, tx: number, ty: number, tz: number, most: number, dt: number, turn = 2.4, arrive = 1.6) => {
		const [dx, dy, dz] = [tx - b.x, ty - b.y, tz - b.z];
		const level = Math.hypot(dx, dz);
		const d = Math.hypot(level, dy);
		if (d > 0.02) {
			b.heading += wrap(Math.atan2(dz, dx) - b.heading) * Math.min(1, turn * dt);
			b.pitch += (clamp(Math.atan2(dy, Math.max(level, 0.05)), -0.9, 0.9) - b.pitch) * Math.min(1, turn * dt);
		} else b.pitch *= 1 - Math.min(1, dt * 2);
		b.speed += (Math.min(most, d * arrive) - b.speed) * Math.min(1, dt * 3);
		const level2 = Math.cos(b.pitch) * b.speed * dt;
		b.x += Math.cos(b.heading) * level2;
		b.z += Math.sin(b.heading) * level2;
		b.y += Math.sin(b.pitch) * b.speed * dt;
	};
	/** Moves a body's beat on by how fast it is going against its cruise. */
	const beat = (b: Body, dt: number, fixed = false) => {
		const s = spec(b.species);
		const pace = fixed ? 1 : clamp(b.speed / s.cruise, 0.45, 2.4);
		b.phase += TAU * s.beat * pace * dt;
		if (!fixed) b.effort += (clamp(0.5 + 0.5 * (b.speed / s.cruise), 0.4, 1.6) - b.effort) * Math.min(1, dt * 3);
	};

	/** Somewhere for a group to make for: about the town, clear of its decks and of land. */
	const roam = (g: Group, ctx: Around, near: number, far: number) => {
		const [fx, fz] = [ctx.focus.x + ctx.drift.x, ctx.focus.z + ctx.drift.z];
		const [cx, cz] = [ctx.town.x + ctx.drift.x, ctx.town.z + ctx.drift.z];
		for (let k = 0; k < 12; k++) {
			const a = Math.random() * TAU;
			const r = near + Math.random() * (far - near);
			const [x, z] = [fx + Math.cos(a) * r, fz + Math.sin(a) * r];
			if (Math.hypot(x - cx, z - cz) < ctx.town.radius + 3) continue;
			if (ctx.land(x, z) || ctx.land(x + 3, z) || ctx.land(x - 3, z) || ctx.land(x, z + 3) || ctx.land(x, z - 3)) continue;
			g.tx = x;
			g.tz = z;
			return;
		}
		g.tx = g.x;
		g.tz = g.z;
	};
	/** Moves a group's middle on toward where it is making for, at `pace`, choosing somewhere new when it is there. */
	const travel = (g: Group, ctx: Around, pace: number, dt: number, near: number, far: number) => {
		const [dx, dz] = [g.tx - g.x, g.tz - g.z];
		const d = Math.hypot(dx, dz);
		if (d < 1.5) return roam(g, ctx, near, far);
		const want = Math.atan2(dz, dx);
		g.heading += wrap(want - g.heading) * Math.min(1, dt * 0.4);
		// It does not swim into land: it turns away and looks for somewhere else.
		const [nx, nz] = [g.x + Math.cos(g.heading) * 3, g.z + Math.sin(g.heading) * 3];
		if (ctx.land(nx, nz)) {
			g.heading += dt * 1.5;
			if (Math.random() < dt) roam(g, ctx, near, far);
			return;
		}
		g.x += Math.cos(g.heading) * pace * dt;
		g.z += Math.sin(g.heading) * pace * dt;
	};
	/** Where the swimmer is in the world, if anyone is in the water. */
	const swimmerOf = (ctx: Around) => (ctx.swimmer ? { x: ctx.swimmer.x + ctx.drift.x, y: ctx.swimmer.y, z: ctx.swimmer.z + ctx.drift.z } : null);
	/** Whether a place could be seen from the eye just now: near enough, and under the water or at its top. */
	const seen = (x: number, y: number, z: number, ctx: Around) => {
		const under = ctx.eye.y < 0.05;
		const d = Math.hypot(x - ctx.eye.x - ctx.drift.x, z - ctx.eye.z - ctx.drift.z);
		return d < SEEN && (under || y > -0.35);
	};

	// ── Each kind of group: how it is made and how it lives ─────────────────────────────────────────────────

	const make = (kind: Kind, x: number, z: number, ctx: Around): Group => {
		const g: Group = {
			id: born,
			kind,
			x,
			y: -1,
			z,
			heading: Math.random() * TAU,
			tx: x,
			tz: z,
			born: time,
			seed: born++ * 3.17 + Math.random(),
			bodies: [],
			shown: true,
			owed: 0,
			shoal: [],
			hunters: [],
			stage: "",
			since: time,
			next: time + 10,
			birds: [],
			flock: false,
			sure: false,
			boat: -1,
			ride: { x: 0, z: 0, vx: 0, vz: 0, lost: 0 },
			until: 0,
			left: 0,
		};
		const members = MEMBERS(kind, climate);
		const first = members[0] ?? "moonjelly";
		const r = (n: number, k: number) => hash(g.seed + n * 1.3 + k * 7.7);
		if (kind === "bowriders" || kind === "spermwhale") return visitor(g, ctx);
		if (kind === "jellies" || kind === "stingers") {
			// A bloom: thick in the middle and thinning out, many to a few metres.
			const count = kind === "jellies" ? 48 + Math.floor(r(0, 1) * 14) : 52 + Math.floor(r(0, 2) * 12);
			for (let n = 0; n < count; n++) {
				const [a, d] = [r(n, 1) * TAU, r(n, 2) ** 0.8 * (kind === "jellies" ? 1.1 : 0.9)];
				g.bodies.push(body(first, g, n, { ox: Math.cos(a) * d, oz: Math.sin(a) * d, oy: r(n, 3), size: 0.7 + 0.6 * r(n, 4), pitch: Math.PI / 2, heading: r(n, 5) * TAU }));
			}
		} else if (kind === "manes") {
			const count = 1 + Math.floor(r(0, 1) * 2);
			for (let n = 0; n < count; n++) g.bodies.push(body(first, g, n, { ox: n * 1.4, oz: n * 0.6, oy: r(n, 3), size: 0.7 + 0.5 * r(n, 4), pitch: Math.PI / 2 }));
		} else if (kind === "ball") {
			for (let n = 0; n < 220; n++) {
				// A ring of its own round the ball's axis, a height in it, and where round it starts.
				const ring = 0.25 + 0.75 * Math.sqrt(r(n, 1));
				g.bodies.push(body(first, g, n, { ox: ring, oy: (r(n, 2) * 2 - 1) * Math.sqrt(1 - ring * ring * 0.8), oz: r(n, 3) * TAU, size: 0.85 + 0.3 * r(n, 4) }));
			}
			for (const hunter of members.slice(1)) {
				const count = hunter === "tuna" ? 7 : climate === "lagoon" ? 4 : 2;
				for (let n = 0; n < count; n++) g.bodies.push(body(hunter, g, 200 + g.bodies.length, { ox: n / count, size: 0.85 + 0.3 * r(n, 9), act: "circle" }));
			}
			g.stage = members.length > 1 ? "rest" : "";
			g.next = time + (members.length > 1 ? 8 + r(0, 5) * 10 : 20 + r(0, 5) * 40);
			// The birds that come to work it, each with a round of its own to wheel on: how wide, how high, where it starts.
			const bird = BIRDS[climate];
			if (bird) for (let n = 0; n < (FLOCK[climate]?.birds ?? 0); n++) g.birds.push(body(bird, g, 400 + n, { act: "away", ox: 1.1 + 1.7 * r(n, 11), oy: 0.8 + 1.5 * r(n, 12), oz: r(n, 13) * TAU, size: 0.88 + 0.24 * r(n, 14) }));
		} else if (kind === "whaleshark") {
			g.bodies.push(body(first, g, 0, { act: "feed" }));
			g.next = time + 40 + r(0, 1) * 40;
		} else if (kind === "hammerheads") {
			for (let n = 0; n < 12; n++) g.bodies.push(body(first, g, n, { ox: (r(n, 1) - 0.5) * 2.2, oy: (r(n, 2) - 0.5) * 0.7, oz: (r(n, 3) - 0.5) * 2.6, size: 0.8 + 0.4 * r(n, 4) }));
		} else if (kind === "barracuda") {
			for (let n = 0; n < 4; n++) g.bodies.push(body(first, g, n, { ox: (n - 1.5) * 0.35, oy: (r(n, 2) - 0.5) * 0.2, oz: (r(n, 3) - 0.5) * 0.5, size: 0.8 + 0.35 * r(n, 4) }));
		} else if (kind === "squid") {
			for (let n = 0; n < 16; n++) g.bodies.push(body(first, g, n, { ox: (r(n, 1) - 0.5) * 1.6, oy: (r(n, 2) - 0.5) * 0.5, oz: (r(n, 3) - 0.5) * 1.6, size: 0.75 + 0.5 * r(n, 4) }));
		} else if (kind === "belugas" || kind === "narwhals") {
			const count = kind === "belugas" ? 5 : 4;
			for (let n = 0; n < count; n++) {
				const calf = kind === "belugas" && n === count - 1;
				g.bodies.push(body(first, g, n, { ox: (r(n, 1) - 0.5) * 1.4 - n * 0.25, oy: (r(n, 2) - 0.5) * 0.2, oz: (r(n, 3) - 0.5) * 1.2, size: calf ? 0.55 : 0.85 + 0.25 * r(n, 4), dark: calf ? 0.6 : 0, grown: kind === "narwhals" ? (n < 2 ? 1 : 0) : 1 }));
			}
			g.next = time + 6 + r(0, 1) * 12;
		} else {
			for (let n = 0; n < 3; n++) g.bodies.push(body(first, g, n, { ox: (r(n, 1) - 0.5) * 2, oz: (r(n, 3) - 0.5) * 2, size: 0.85 + 0.3 * r(n, 4), act: "travel", since: time - r(n, 5) * 20 }));
		}
		for (const b of g.bodies) {
			b.x = g.x + b.ox;
			b.z = g.z + b.oz;
			b.y = -1;
		}
		g.shoal = g.bodies.filter((b) => b.species === "sardine" || b.species === "herring");
		g.hunters = g.bodies.filter((b) => !g.shoal.includes(b));
		roam(g, ctx, 6, 26);
		return g;
	};

	/** A jelly swarm: drifting with the water, each pulsing up a little and sinking back. Mauve stingers come up at night, and glow. */
	const jellies = (g: Group, ctx: Around, dt: number) => {
		const stinger = g.kind === "stingers";
		const mane = g.kind === "manes";
		// The water's own slow drift carries the swarm: a turn of it every few minutes.
		const current = 0.025 + 0.015 * Math.sin(g.seed);
		const way = g.seed + time * 0.004;
		g.x += Math.cos(way) * current * dt;
		g.z += Math.sin(way) * current * dt;
		// By day stingers keep down in the dark; at night they come up toward the top.
		const top = stinger ? -2.4 + 2.05 * smooth(0.25, 0.8, ctx.night) : mane ? -0.7 : -0.22;
		const span = stinger ? 0.7 : mane ? 0.8 : 0.7;
		const who = swimmerOf(ctx);
		for (const b of g.bodies) {
			beat(b, dt, true);
			const wobble = Math.sin(time * 0.13 + b.seed * 30);
			const tx = g.x + b.ox + 0.3 * Math.sin(time * 0.05 + b.seed * 9);
			const tz = g.z + b.oz + 0.3 * Math.cos(time * 0.04 + b.seed * 7);
			// Each beat lifts it; between them it settles.
			const lift = 0.012 * Math.sin(b.phase - 0.9);
			const ty = top - stormDepth(ctx.calm) - b.oy * span + 0.05 * wobble + lift;
			b.x += (tx - b.x) * Math.min(1, dt * 0.5);
			b.z += (tz - b.z) * Math.min(1, dt * 0.5);
			b.y += (ty - b.y) * Math.min(1, dt * 0.8);
			b.y = Math.min(b.y, ceiling(b, ctx.calm));
			// Bell up, leaning as the water takes it.
			b.pitch = Math.PI / 2 - 0.25 * Math.sin(time * 0.21 + b.seed * 13);
			b.heading += dt * 0.05 * Math.sin(b.seed * 40);
			b.effort = 1;
			// A stinger lights up when it is touched (or nearly), and glows softly all night.
			const near = who ? Math.hypot(who.x - b.x, who.y - b.y, who.z - b.z) : 9;
			if (stinger && near < 0.35) b.act = "flash";
			if (b.act === "flash") {
				b.glow = Math.min(2, b.glow + dt * 6);
				if (near > 0.5 && Math.random() < dt * 0.5) b.act = "";
			} else b.glow += ((stinger ? ctx.night * (0.55 + 0.45 * Math.sin(b.phase)) : 0) - b.glow) * Math.min(1, dt * 2);
		}
	};

	/**
	 * A bait ball: the shoal milling round its own axis, each fish on a ring of its own. Hunters circle it and drive it
	 * up toward the surface, then take it in turns to charge through it; the fish part round each one, leaving a hole
	 * where it goes. Between hunts the hunters drift off and the ball sinks and loosens. With nobody hunting it (the
	 * herring of the cold), it is a shoal travelling, still milling as it goes.
	 */
	const ball = (g: Group, ctx: Around, dt: number) => {
		const { shoal: fish, hunters } = g;
		const hunting = hunters.length > 0 && g.stage !== "rest";
		const who = swimmerOf(ctx);
		if (hunters.length && time > g.next) {
			g.stage = g.stage === "rest" ? "herd" : g.stage === "herd" ? "strike" : "rest";
			g.since = time;
			g.next = time + (g.stage === "herd" ? 12 : g.stage === "strike" ? 26 : 18) * (0.8 + 0.4 * Math.random());
			// Some hunts bring the birds; they stay until it is over.
			if (g.stage === "herd") g.flock = g.sure || Math.random() < (FLOCK[climate]?.chance ?? 0);
			if (g.stage === "rest") g.flock = false;
		}
		// With nobody hunting it under the water (the herring of the cold), the shoal comes up to feed now and then, and the gannets find it.
		if (!hunters.length && time > g.next) {
			g.stage = g.stage === "rise" ? "" : "rise";
			g.since = time;
			g.next = time + (g.stage === "rise" ? 30 + 15 * Math.random() : 70 + 70 * Math.random());
			g.flock = g.stage === "rise" && (g.sure || Math.random() < (FLOCK[climate]?.chance ?? 0));
		}
		const risen = g.stage === "rise";
		// The ball wanders slowly; driven, it hardly moves, but rises.
		if (!hunting) travel(g, ctx, hunters.length ? 0.06 : risen ? 0.05 : 0.14, dt, 6, 28);
		const R = (hunting ? 0.2 : 0.3) * (who && Math.hypot(who.x - g.x, who.z - g.z) < 1.4 ? 0.8 : 1);
		// Shy of a swimmer: the whole ball slides away from them.
		if (who) {
			const [dx, dz] = [g.x - who.x, g.z - who.z];
			const d = Math.hypot(dx, dz);
			if (d < R + 1.2 && d > 1e-3) {
				g.x += (dx / d) * 0.3 * dt;
				g.z += (dz / d) * 0.3 * dt;
			}
		}
		const depth = hunting ? -0.32 - R : hunters.length ? -1.4 : risen ? -0.4 - R : -0.9 - stormDepth(ctx.calm);
		g.y += (Math.min(depth, -R - 0.12) - stormDepth(ctx.calm) - g.y) * Math.min(1, dt * (hunting || risen ? 0.25 : 0.12));
		const spin = hunting ? 1.6 : 0.9;
		for (const b of fish) {
			const ring = b.ox * R;
			const a = b.oz + (time * spin * 0.25) / Math.max(b.ox, 0.3);
			// Four hundred fish, every frame: plain numbers, nothing made to be thrown away.
			let x = g.x + Math.cos(a) * ring;
			let y = g.y + b.oy * R * 0.75;
			let z = g.z + Math.sin(a) * ring;
			// Away from every hunter near it.
			for (let k = 0; k < hunters.length; k++) {
				const h = hunters[k] as (typeof hunters)[number];
				const dx = x - h.x;
				const dy = y - h.y;
				const dz = z - h.z;
				const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
				const hole = 0.14 * h.size;
				if (d < hole && d > 1e-4) {
					const push = (hole - d) * 1.3;
					x += (dx / d) * push;
					y += (dy / d) * push;
					z += (dz / d) * push;
				}
			}
			const vx = x - b.x;
			const vy = y - b.y;
			const vz = z - b.z;
			const moved = Math.sqrt(vx * vx + vy * vy + vz * vz);
			if (moved > 1e-5 && dt > 0) {
				b.heading += wrap(Math.atan2(vz, vx) - b.heading) * Math.min(1, dt * 8);
				b.pitch += (clamp(Math.atan2(vy, Math.sqrt(vx * vx + vz * vz)), -0.6, 0.6) - b.pitch) * Math.min(1, dt * 6);
				b.speed = moved / dt;
			}
			b.x = x;
			b.y = Math.min(y, ceiling(b, ctx.calm));
			b.z = z;
			beat(b, dt);
		}
		hunters.forEach((h, n) => {
			const s = spec(h.species);
			const sail = h.species === "sailfish";
			if (h.act === "leap") {
				// Clear of the water: up, over and back in, the body following its flight.
				h.x += h.vx * dt;
				h.z += h.vz * dt;
				h.vy -= 6 * dt;
				h.y += h.vy * dt;
				h.pitch = Math.atan2(h.vy, Math.hypot(h.vx, h.vz));
				h.roll += dt * (sail ? 2.2 : 0);
				h.out = 1;
				h.pose = sail ? 1 : 0;
				h.effort = 1.6;
				if (h.y < -0.08 && h.vy < 0) {
					ripple(h.x, h.z, sail ? 0.7 : 0.4, ctx);
					throwUp(h.x, h.z, sail ? 20 : 10, 1.6, 0.5, 0.7, ctx);
					hooks.splash?.(sail ? 0.8 : 0.4, h.x, h.z);
					Object.assign(h, { act: "circle", since: time, out: 0, roll: 0 });
				}
				h.phase += TAU * s.beat * dt;
				return;
			}
			const around = hunting ? R + 0.35 + 0.2 * Math.sin(n * 2.1) : 2.2 + n * 0.4;
			const a = time * (hunting ? 0.9 : 0.15) * (n % 2 ? 1 : -1) + h.ox * TAU;
			let [tx, ty, tz] = [g.x + Math.cos(a) * around, g.y + 0.15 * Math.sin(time * 0.7 + n * 1.9), g.z + Math.sin(a) * around];
			let most = s.cruise * (hunting ? 1.6 : 0.8);
			if (g.stage === "strike" && h.act === "circle" && Math.random() < dt * (h.species === "tuna" ? 0.25 : 0.12)) Object.assign(h, { act: "strike", since: time });
			if (h.act === "strike") {
				// Straight through the middle of the ball and out the far side, then round again.
				const t = time - h.since;
				const [dx, dz] = [g.x - h.x, g.z - h.z];
				if (t < 0.2) h.vx = Math.atan2(dz, dx);
				tx = h.x + Math.cos(h.vx) * 2;
				tz = h.z + Math.sin(h.vx) * 2;
				ty = g.y;
				most = s.cruise * 3.2;
				if (t > 2.2) {
					// Now and then a tuna's charge carries it clear out of the water; a sailfish leaps after one.
					const leap = Math.random() < (sail ? 0.35 : 0.25) && ctx.calm < 2.4 && g.y > -0.8;
					Object.assign(h, { act: leap ? "leap" : "circle", since: time });
					if (leap) {
						const ahead = h.speed * 0.8 + 0.4;
						Object.assign(h, { vx: Math.cos(h.heading) * ahead, vz: Math.sin(h.heading) * ahead, vy: sail ? 2.6 : 2, y: Math.min(h.y, -0.05) });
						ripple(h.x, h.z, 0.4, ctx);
						throwUp(h.x, h.z, 8, 1.2, 0.3, 0.5, ctx);
					}
				}
			}
			steer(h, tx, ty, tz, most, dt, h.act === "strike" ? 3.5 : 1.8, 2);
			h.y = Math.min(h.y, ceiling(h, ctx.calm));
			// The sail goes up to herd, and is folded down to charge.
			h.pose += ((sail && hunting && h.act !== "strike" ? 1 : 0.1) - h.pose) * Math.min(1, dt * 2);
			// A sailfish slashes with its bill as it charges.
			h.roll = h.act === "strike" && sail ? 0.6 * Math.sin(time * 9 + n) : h.roll * (1 - Math.min(1, dt * 3));
			beat(h, dt);
		});
		// The birds may dive once the fish are driven up near the top.
		if (g.birds.length) flock(g, ctx, dt, (hunting || risen) && g.y > -1);
	};

	/** The whale shark: slow, mouth open, along the surface where the plankton is, its fin and the top of its tail cutting the water; now and then a long dive. */
	const whaleShark = (g: Group, ctx: Around, dt: number) => {
		const b = g.bodies[0];
		if (!b) return;
		const s = spec(b.species);
		travel(g, ctx, s.cruise, dt, 8, 24);
		if (time > g.next) {
			b.act = b.act === "feed" ? "dive" : "feed";
			g.next = time + (b.act === "feed" ? 40 + Math.random() * 40 : 18 + Math.random() * 10);
		}
		const who = swimmerOf(ctx);
		let [tx, tz] = [g.x, g.z];
		// It gives a swimmer room: a slow turn aside, and a little deeper.
		let shy = 0;
		if (who) {
			const d = Math.hypot(who.x - b.x, who.z - b.z);
			if (d < 1.1) {
				shy = 1 - d / 1.1;
				tx = b.x + ((b.x - who.x) / Math.max(d, 0.01)) * 2;
				tz = b.z + ((b.z - who.z) / Math.max(d, 0.01)) * 2;
			}
		}
		// At the surface in all but a rough sea: there its back and fin may show.
		const calm = ctx.calm < 1.25;
		const surface = b.act === "feed" && calm && shy < 0.3;
		const ty = surface ? -0.06 : b.act === "feed" ? -0.45 - stormDepth(ctx.calm) : -1.6;
		steer(b, tx, ty, tz, s.cruise * (1 + shy), dt, 0.5, 0.5);
		b.pitch = clamp(b.pitch, -0.25, 0.25);
		// Come up to where only its back would break the water, it may go the rest of the way.
		b.out = surface && b.y > ceiling(b, ctx.calm) - 0.06 ? 1 : 0;
		if (!b.out) b.y = Math.min(b.y, ceiling(b, ctx.calm));
		b.pose += ((surface ? 1 : 0) - b.pose) * Math.min(1, dt);
		beat(b, dt);
		// Its fin through the surface leaves a mark on it.
		if (b.out && Math.floor(time * 1.5) !== Math.floor((time - dt) * 1.5)) ripple(b.x + Math.cos(b.heading) * 0.05, b.z + Math.sin(b.heading) * 0.05, 0.2, ctx);
	};

	/** A hammerhead school: by day all heading the same way in a loose disc, milling deep over one spot; at night they spread out and come up to hunt alone. */
	const hammerheads = (g: Group, ctx: Around, dt: number) => {
		const who = swimmerOf(ctx);
		// The spot they mill over drifts; a swimmer coming down among them pushes it off.
		travel(g, ctx, 0.04, dt, 10, 26);
		if (who) {
			const [dx, dz] = [g.x - who.x, g.z - who.z];
			const d = Math.hypot(dx, dz);
			if (d < 2.4 && d > 1e-3) {
				g.x += (dx / d) * 0.5 * dt;
				g.z += (dz / d) * 0.5 * dt;
			}
		}
		const night = smooth(0.3, 0.8, ctx.night);
		// The school goes round in a slow circle.
		const round = 2.6;
		const a = time * (0.3 / round) + g.seed;
		const [cx, cz] = [g.x + Math.cos(a) * round, g.z + Math.sin(a) * round];
		const heading = a + Math.PI / 2;
		const [c, s] = [Math.cos(heading), Math.sin(heading)];
		const depth = -2.7 + 1.4 * night;
		const spread = 1 + 3 * night;
		for (const b of g.bodies) {
			const sp = spec(b.species);
			const [ox, oz] = [b.ox * spread, b.oz * spread];
			const wander = night * 1.5;
			const tx = cx + ox * c - oz * s + wander * Math.sin(time * 0.1 + b.seed * 20);
			const tz = cz + ox * s + oz * c + wander * Math.cos(time * 0.09 + b.seed * 17);
			steer(b, tx, depth + b.oy * (1 + night), tz, sp.cruise * 1.3, dt, 1.2, 0.8);
			b.y = Math.min(b.y, ceiling(b, ctx.calm));
			beat(b, dt);
		}
	};

	/** Barracuda: they hang still, all facing one way; a swimmer near is watched, followed at a distance and faced; come at, they back off. */
	const barracuda = (g: Group, ctx: Around, dt: number) => {
		const who = swimmerOf(ctx);
		const near = who && Math.hypot(who.x - g.x, who.z - g.z) < 6 ? who : null;
		if (!near) travel(g, ctx, 0.05, dt, 7, 18);
		g.bodies.forEach((b, n) => {
			const sp = spec(b.species);
			if (near) {
				// Each holds a place of its own a little way off the swimmer, on the side it came from, at their depth.
				const from = Math.atan2(g.z - near.z, g.x - near.x) + (n - 1.5) * 0.35;
				const off = 0.75 + 0.15 * n;
				const [tx, tz] = [near.x + Math.cos(from) * off, near.z + Math.sin(from) * off];
				const close = Math.hypot(near.x - b.x, near.z - b.z);
				steer(b, tx, clamp(near.y + b.oy, -3, -0.15), tz, close < 0.5 ? sp.cruise * 2.5 : sp.cruise, dt, 1.5, 1.2);
				// Facing the swimmer, it holds there on its fins.
				if (Math.hypot(tx - b.x, tz - b.z) < 0.25) b.heading += wrap(Math.atan2(near.z - b.z, near.x - b.x) - b.heading) * Math.min(1, dt * 1.5);
			} else {
				const [c, s] = [Math.cos(g.heading), Math.sin(g.heading)];
				steer(b, g.x + b.ox * -s + b.oz * c, -0.7 + b.oy, g.z + b.ox * c + b.oz * s, sp.cruise * 0.6, dt, 1, 0.8);
			}
			b.y = Math.min(b.y, ceiling(b, ctx.calm));
			beat(b, dt);
			// Holding still is still work: the fins keep going, the body hardly.
			b.effort = Math.max(0.35, b.effort);
		});
	};

	/** Squid: only out at night, coming up from the deep to where the lights are, jetting in spurts; a swimmer scatters them. */
	const squid = (g: Group, ctx: Around, dt: number) => {
		const night = smooth(0.35, 0.75, ctx.night);
		const who = swimmerOf(ctx);
		// To the light: the town's, or a boat's.
		const lights = [{ x: ctx.town.x + ctx.drift.x, z: ctx.town.z + ctx.drift.z, r: ctx.town.radius + 1.5 }, ...ctx.boats.map((b) => ({ x: b.x + ctx.drift.x, z: b.z + ctx.drift.z, r: 1.2 }))];
		const lamp = lights.sort((p, q) => Math.hypot(p.x - g.x, p.z - g.z) - Math.hypot(q.x - g.x, q.z - g.z))[0];
		if (lamp && night > 0.5 && Math.hypot(lamp.x - g.x, lamp.z - g.z) < 30) {
			const a = Math.atan2(g.z - lamp.z, g.x - lamp.x) + dt * 0.05;
			[g.tx, g.tz] = [lamp.x + Math.cos(a) * (lamp.r + 1), lamp.z + Math.sin(a) * (lamp.r + 1)];
			travel(g, ctx, 0.2, dt, 6, 20);
		} else travel(g, ctx, 0.12, dt, 6, 24);
		const depth = -5.5 + 4.9 * night;
		for (const b of g.bodies) {
			const sp = spec(b.species);
			const scared = who !== null && Math.hypot(who.x - b.x, who.y - b.y, who.z - b.z) < 0.9;
			if (scared && b.act !== "flee") Object.assign(b, { act: "flee", since: time });
			if (b.act === "flee" && time - b.since > 2.5) b.act = "";
			let [tx, ty, tz] = [g.x + b.ox + 0.4 * Math.sin(time * 0.3 + b.seed * 10), depth + b.oy, g.z + b.oz + 0.4 * Math.cos(time * 0.27 + b.seed * 8)];
			if (b.act === "flee" && who) {
				const d = Math.max(0.05, Math.hypot(b.x - who.x, b.z - who.z));
				[tx, tz] = [b.x + ((b.x - who.x) / d) * 3, b.z + ((b.z - who.z) / d) * 3];
				ty = b.y - 0.3;
			}
			// Jetting: a spurt with every squeeze of the mantle.
			const spurt = 0.6 + 0.8 * Math.max(0, Math.sin(b.phase));
			steer(b, tx, ty, tz, sp.cruise * spurt * (b.act === "flee" ? 3.5 : 1), dt, 2, 1);
			b.pitch = clamp(b.pitch, -0.5, 0.5);
			b.y = Math.min(b.y, ceiling(b, ctx.calm));
			beat(b, dt);
			b.effort = b.act === "flee" ? 1.6 : 1;
			const flash = b.act === "flee" ? 1.6 * Math.max(0, 1 - (time - b.since) / 2.5) : 0;
			b.glow += (Math.max(flash, night * (0.45 + 0.35 * Math.sin(time * 1.3 + b.seed * 20))) - b.glow) * Math.min(1, dt * 4);
		}
	};

	/**
	 * Belugas and narwhals: a pod travelling a few metres down, coming up together every half minute or so to breathe,
	 * backs rolling out of the water with a low puff. Belugas are curious: a swimmer near is circled and looked at.
	 * Narwhals are shy: they turn away from a swimmer and go down. A bull narwhal now and then lifts his tusk clear.
	 */
	const whales = (g: Group, ctx: Around, dt: number) => {
		const shy = g.kind === "narwhals";
		const who = swimmerOf(ctx);
		const near = who && Math.hypot(who.x - g.x, who.z - g.z) < (shy ? 5 : 7) ? who : null;
		if (near && shy) {
			const d = Math.max(0.1, Math.hypot(g.x - near.x, g.z - near.z));
			[g.tx, g.tz] = [g.x + ((g.x - near.x) / d) * 8, g.z + ((g.z - near.z) / d) * 8];
			travel(g, ctx, 0.45, dt, 10, 26);
		} else if (!near) travel(g, ctx, 0.22, dt, 8, 26);
		// Breathing, all together: down for a while, then up.
		if (time > g.next && g.stage !== "up") {
			g.stage = "up";
			g.since = time;
		}
		if (g.stage === "up" && time - g.since > 9) {
			g.stage = "down";
			g.next = time + (shy && near ? 30 : 16) + Math.random() * 14;
		}
		const pod = g.bodies.length;
		g.bodies.forEach((b, n) => {
			const sp = spec(b.species);
			let [tx, ty, tz] = [g.x + b.ox * Math.cos(g.heading) - b.oz * Math.sin(g.heading), -0.7 + b.oy - stormDepth(ctx.calm) * 0.5, g.z + b.ox * Math.sin(g.heading) + b.oz * Math.cos(g.heading)];
			if (near && !shy) {
				// Round the swimmer, each at its own distance, at about their depth.
				const a = time * 0.25 + (n / pod) * TAU;
				const r = 0.9 + 0.3 * n;
				[tx, ty, tz] = [near.x + Math.cos(a) * r, clamp(near.y + b.oy, -1.6, -0.3), near.z + Math.sin(a) * r];
			}
			// Each comes up a moment after the one ahead of it.
			const t = time - g.since - n * 0.8;
			const up = g.stage === "up" && t > 0 && t < 7;
			const breathing = up && t > 2.2 && t < 5;
			if (up) ty = -0.03;
			steer(b, tx, ty, tz, sp.cruise * (up ? 1.1 : near && !shy ? 0.8 : shy && near ? 1.8 : 1), dt, 1.1, 0.9);
			b.out = breathing ? 1 : 0;
			if (!b.out) b.y = Math.min(b.y, ceiling(b, ctx.calm));
			else b.y = Math.min(b.y, -0.03);
			if (breathing && b.act !== "blow") {
				b.act = "blow";
				ripple(b.x, b.z, 0.3, ctx);
				throwUp(b.x + Math.cos(b.heading) * 0.06, b.z + Math.sin(b.heading) * 0.06, shy ? 6 : 8, 1.1, 0.06, 0.45, ctx);
			}
			if (!breathing) b.act = "";
			// A bull lifts his tusk out as he breathes, now and then.
			if (shy && breathing && b.grown > 0.5 && Math.sin(g.since * 3.1 + n) > 0.2) {
				b.pitch += (0.55 - b.pitch) * Math.min(1, dt * 2);
				b.y = -0.06;
			}
			// A beluga turns its head to look: the whole of it rolls a little toward the swimmer.
			b.roll = near && !shy ? 0.35 * Math.sin(time * 0.6 + n) : 0;
			beat(b, dt);
		});
	};

	/** Harp seals: they travel porpoising in a calm sea, hang upright at the surface with their heads out to breathe, and come to look at a swimmer, circling and rolling round them. */
	const seals = (g: Group, ctx: Around, dt: number) => {
		const who = swimmerOf(ctx);
		const near = who && Math.hypot(who.x - g.x, who.z - g.z) < 8 ? who : null;
		if (!near) travel(g, ctx, 0.25, dt, 5, 22);
		else [g.x, g.z] = [g.x + (near.x - g.x) * Math.min(1, dt * 0.2), g.z + (near.z - g.z) * Math.min(1, dt * 0.2)];
		g.bodies.forEach((b, n) => {
			const sp = spec(b.species);
			const t = time - b.since;
			if (b.act === "leap") {
				b.x += b.vx * dt;
				b.z += b.vz * dt;
				b.vy -= 5 * dt;
				b.y += b.vy * dt;
				b.pitch = Math.atan2(b.vy, Math.hypot(b.vx, b.vz));
				b.out = 1;
				if (b.y < -0.06 && b.vy < 0) {
					ripple(b.x, b.z, 0.25, ctx);
					throwUp(b.x, b.z, 5, 0.9, 0.2, 0.4, ctx);
					Object.assign(b, { act: "travel", since: time, out: 0 });
				}
				beat(b, dt);
				return;
			}
			if (b.act === "bottle") {
				// Upright in the water, its head out, breathing.
				b.pitch += (1.35 - b.pitch) * Math.min(1, dt * 2);
				const head = -sp.length * b.size * 0.36;
				b.y += (head - b.y) * Math.min(1, dt * 2);
				b.out = b.y > head - 0.05 ? 1 : 0;
				b.speed *= 1 - Math.min(1, dt * 2);
				b.effort = 0.4;
				b.phase += TAU * 0.3 * dt;
				if (t > 5) Object.assign(b, { act: "travel", since: time, out: 0 });
				return;
			}
			b.out = 0;
			let [tx, ty, tz] = [g.x + b.ox, -0.35 - stormDepth(ctx.calm), g.z + b.oz];
			if (near) {
				// Round the swimmer, close, rolling over as it goes.
				const a = time * (0.5 + 0.1 * n) * (n % 2 ? 1 : -1) + n * 2.1;
				const r = 0.45 + 0.2 * n;
				[tx, ty, tz] = [near.x + Math.cos(a) * r, clamp(near.y + 0.1 * Math.sin(time + n), -1.5, -0.2), near.z + Math.sin(a) * r];
				b.roll += dt * 1.6 * (n % 2 ? 1 : -1);
			} else b.roll *= 1 - Math.min(1, dt * 2);
			const far = Math.hypot(tx - b.x, tz - b.z);
			steer(b, tx, ty, tz, sp.cruise * (far > 3 ? 2.2 : 1.2), dt, 2, 1);
			b.y = Math.min(b.y, ceiling(b, ctx.calm));
			beat(b, dt);
			if (t > 22 + b.seed * 10) Object.assign(b, { act: "bottle", since: time });
			// Going fast on a calm sea it leaps clear as it goes.
			else if (far > 2.5 && b.speed > sp.cruise * 1.6 && ctx.calm < 1.8 && b.y > -0.4 && Math.random() < dt * 0.8) {
				const ahead = Math.max(b.speed, 0.5);
				Object.assign(b, { act: "leap", since: time, vx: Math.cos(b.heading) * ahead, vz: Math.sin(b.heading) * ahead, vy: 1.6, y: -0.05 });
				ripple(b.x, b.z, 0.2, ctx);
			}
		});
	};

	// ── The visitors: a pod come to ride a boat's bow, a sperm whale sounding, the birds that work a bait ball ──────

	/** The boat a pod would ride: the fastest on the water (not aloft, not down under it); its place in the list, or -1. */
	const rideable = (ctx: Around) => {
		let best = -1;
		ctx.boats.forEach((b, n) => {
			if (Math.abs(b.up ?? 0) < 0.08 && b.speed > (ctx.boats[best]?.speed ?? -1)) best = n;
		});
		return best;
	};
	/** Whether something can be seen from the eye just now: a bird that has flown off is nowhere. */
	const showing = (b: Body, ctx: Around) => b.act !== "away" && b.act !== "gone" && seen(b.x, b.y, b.z, ctx);

	/** A visitor brought on at its group's place: a pod come in to the boat that is running, or a whale come up from the deep to lie at the surface. */
	const visitor = (g: Group, ctx: Around): Group => {
		const r = (n: number, k: number) => hash(g.seed + n * 1.3 + k * 7.7);
		if (g.kind === "spermwhale") {
			// Broadside on to whoever might be looking, more or less, and coming up from far below.
			const [ex, ez] = [ctx.eye.x + ctx.drift.x, ctx.eye.z + ctx.drift.z];
			g.heading = Math.atan2(g.z - ez, g.x - ex) + (r(0, 2) < 0.5 ? 1 : -1) * (Math.PI / 2 + (r(0, 3) - 0.5) * 1.1);
			g.y = -2.2;
			g.stage = "rise";
			g.left = SPERM.blows + Math.floor(r(0, 1) * 2);
			g.bodies.push(body("spermwhale", g, 0, { heading: g.heading, size: 0.9 + 0.2 * r(0, 4), act: "rise" }));
			return g;
		}
		g.boat = rideable(ctx);
		const boat = ctx.boats[g.boat];
		const heading = boat?.heading ?? g.heading;
		g.ride = { x: boat ? boat.x + ctx.drift.x : g.x, z: boat ? boat.z + ctx.drift.z : g.z, vx: Math.cos(heading) * (boat?.speed ?? 0), vz: Math.sin(heading) * (boat?.speed ?? 0), lost: 0 };
		g.stage = "come";
		g.until = time + RIDE.ride * (1 + r(0, 1));
		g.next = time + 8 + r(0, 9) * 5;
		const count = 3 + Math.floor(r(0, 2) * 4);
		for (let n = 0; n < count; n++) {
			const calf = n === count - 1 && count > 3 && r(0, 3) < 0.5;
			g.bodies.push(body("dolphin", g, n, { ox: n, x: g.x + (r(n, 4) - 0.5) * 1.4, z: g.z + (r(n, 5) - 0.5) * 1.4, y: -0.6, heading, size: calf ? 0.62 : 0.9 + 0.2 * r(n, 6), dark: calf ? 0.2 : 0, act: "come", since: time - r(n, 7), due: time + 2 + r(n, 8) * 5 }));
		}
		return g;
	};

	/**
	 * Bow-riders: a pod come in from out on the beam, porpoising as it closes, takes up places on the boat's pressure
	 * wave under the stem and on the bow waves either side, and rides there at the boat's own speed hardly working its
	 * flukes: each comes up to breathe now and then with a puff, one turns on its side to look up at the boat, one on
	 * the bow wave leaps clear alongside; they trade places. When the boat slows, stops or runs faster than they can go,
	 * or once they have had enough of it, they peel away astern and go down.
	 */
	const bowRiders = (g: Group, ctx: Around, dt: number) => {
		const boat = ctx.boats[g.boat];
		const ride = g.ride;
		if (boat && dt > 0) {
			// The boat in the world, and how it is going: from where it has just been, smoothed; put somewhere at a stroke, by its heading.
			const [bx, bz] = [boat.x + ctx.drift.x, boat.z + ctx.drift.z];
			const [mx, mz] = [(bx - ride.x) / dt, (bz - ride.z) / dt];
			if (Math.hypot(mx, mz) < 12) {
				ride.vx += (mx - ride.vx) * Math.min(1, dt * 3);
				ride.vz += (mz - ride.vz) * Math.min(1, dt * 3);
			} else [ride.vx, ride.vz] = [Math.cos(boat.heading) * boat.speed, Math.sin(boat.heading) * boat.speed];
			[ride.x, ride.z] = [bx, bz];
		}
		const [fx, fz] = boat ? [Math.cos(boat.heading), Math.sin(boat.heading)] : [1, 0];
		// To starboard: the boat's own right hand.
		const [sx, sz] = [-fz, fx];
		const ahead = ride.vx * fx + ride.vz * fz;
		const fast = Math.hypot(ride.vx, ride.vz);
		const size = boat?.size ?? 0.7;
		const [bow, half] = [0.85 * size, 0.36 * size];
		const long = spec("dolphin").length;
		if (g.stage === "come" || g.stage === "ride") {
			// Still a boat to ride: on the water, going bow first fast enough and not too fast, in a sea they can ride.
			const good = boat !== undefined && Math.abs(boat.up ?? 0) < 0.08 && ahead > RIDE.least * 0.8 && ahead < RIDE.most + 0.4 && ctx.calm < RIDE.calm + 0.3;
			if (good) ride.lost = 0;
			else if (!ride.lost) ride.lost = time;
			if ((ride.lost && time - ride.lost > 3) || time > g.until || !boat) Object.assign(g, { stage: "leave", since: time });
			else if (g.stage === "come" && g.bodies.filter((b) => b.act !== "come" && b.act !== "leap").length * 2 >= g.bodies.length) g.stage = "ride";
			// Now and then two of them trade places.
			if (time > g.next && g.bodies.length > 1) {
				g.next = time + 7 + Math.random() * 6;
				const [a, b] = [g.bodies[Math.floor(Math.random() * g.bodies.length)], g.bodies[Math.floor(Math.random() * g.bodies.length)]];
				if (a && b && a !== b) [a.ox, b.ox] = [b.ox, a.ox];
			}
		}
		const leaving = g.stage === "leave";
		let [mx, mz, shown] = [0, 0, false];
		for (const b of g.bodies) {
			if (b.act === "gone") continue;
			const [a, side, deep] = station(b.ox, size, long);
			const sway = (k: number, w: number) => k * Math.sin(time * w + b.seed * 20);
			let [tx, tz] = [ride.x + fx * (a + sway(0.04, 0.7)) + sx * (side + sway(0.035, 0.9)), ride.z + fz * (a + sway(0.04, 0.7)) + sz * (side + sway(0.035, 0.9))];
			let ty = deep - 0.5 * stormDepth(ctx.calm);
			const gap = Math.hypot(tx - b.x, tz - b.z);
			if (b.act === "leap") {
				// Clear of the water: up and over at the pace it was going, and back in.
				b.x += b.vx * dt;
				b.z += b.vz * dt;
				b.vy -= 6.5 * dt;
				b.y += b.vy * dt;
				b.pitch = Math.atan2(b.vy, Math.max(Math.hypot(b.vx, b.vz), 0.3));
				b.out = 1;
				b.effort = 1.2;
				b.phase += TAU * 1.7 * dt;
				if (b.y < -0.04 && b.vy < 0) {
					ripple(b.x, b.z, 0.22, ctx);
					throwUp(b.x, b.z, 7, 1, 0.25, 0.5, ctx);
					hooks.splash?.(0.25, b.x, b.z);
					Object.assign(b, { act: leaving ? "leave" : gap < 0.6 ? "ride" : "come", since: time, out: 0 });
				}
			} else {
				// Not up through the hull: anywhere under it, it goes deep enough to pass beneath.
				const [lx, lz] = [b.x - ride.x, b.z - ride.z];
				const [la, ls] = [lx * fx + lz * fz, lx * sx + lz * sz];
				const under = Math.abs(ls) < half + 0.07 && la > -bow * 1.15 && la < bow + 0.03;
				if (leaving) {
					// Away: off to its own side and astern, and down.
					const away = ls < 0 ? -1 : 1;
					[tx, tz] = [b.x + (sx * away * 1.5 - fx * 0.6) * 2, b.z + (sz * away * 1.5 - fz * 0.6) * 2];
					pursue(b, tx, -1.1, tz, ride.vx * 0.3, ride.vz * 0.3, fast * 0.55 + 0.7, dt, 0.8);
					b.act = "leave";
					if (time - g.since > 2.5 && !seen(b.x, b.y, b.z, ctx)) b.act = "gone";
				} else if (b.act === "come") {
					// In to its place, aiming where its place will be by the time it is there; at the top, porpoising, while far.
					const lead = Math.min(2.5, gap / Math.max(1.5, fast + 1.5));
					const high = gap > 1.8 ? -0.1 : ty;
					pursue(b, tx + ride.vx * lead, under ? -0.45 : high, tz + ride.vz * lead, ride.vx, ride.vz, Math.min(6.5, Math.max(2.4, fast * 1.35 + 1.4)), dt, 1.2);
					if (gap > 1.8 && b.speed > 1.6 && ctx.calm < 2 && b.y > -0.22 && time - b.since > 0.7 + b.seed * 0.7) {
						Object.assign(b, { act: "leap", since: time, vx: b.vx, vz: b.vz, vy: 1 + 0.35 * b.seed, y: Math.max(b.y, -0.05) });
						ripple(b.x, b.z, 0.15, ctx);
						throwUp(b.x, b.z, 4, 0.8, 0.2, 0.4, ctx);
					}
					if (gap < 0.3) Object.assign(b, { act: "ride", since: time, due: time + 1 + Math.random() * 3 });
				} else {
					// Riding: held at its place by the boat's own wave, coming up to breathe now and then.
					if (b.act === "ride" && time > b.due && !under) Object.assign(b, { act: "breath", since: time });
					if (b.act === "breath") {
						ty = -0.028;
						if (b.y > -0.05 && b.gx < b.since) {
							b.gx = time;
							ripple(b.x + Math.cos(b.heading) * 0.06, b.z + Math.sin(b.heading) * 0.06, 0.12, ctx);
							throwUp(b.x + Math.cos(b.heading) * 0.06, b.z + Math.sin(b.heading) * 0.06, 4, 0.9, 0.05, 0.35, ctx);
						}
						if (time - b.since > 0.9) Object.assign(b, { act: "ride", due: time + 3.5 + Math.random() * 5 });
					}
					pursue(b, tx, under ? Math.min(ty, -0.4) : ty, tz, ride.vx, ride.vz, fast + 2.5, dt, 2.6);
					// One out on a bow wave now and then leaps clear alongside, keeping pace.
					if (b.act === "ride" && b.ox >= 2 && ctx.calm < 1.8 && gap < 0.25 && Math.random() < dt * 0.05) {
						Object.assign(b, { act: "leap", since: time, vx: ride.vx, vz: ride.vz, vy: 1.35 + 0.2 * b.seed, y: Math.max(b.y, -0.05) });
						ripple(b.x, b.z, 0.18, ctx);
						throwUp(b.x, b.z, 6, 1, 0.2, 0.45, ctx);
					}
				}
				b.out = b.act === "breath" ? 1 : 0;
				if (!b.out) b.y = Math.min(b.y, ceiling(b, ctx.calm));
				else b.y = Math.min(b.y, -0.02);
				// One under the stem turns on its side now and then, to look up at the boat.
				const look = b.ox <= 1 && b.act === "ride" && Math.sin(time * 0.23 + b.seed * 30) > 0.8 ? (b.seed > 0.5 ? 1.25 : -1.25) : 0;
				b.roll += (look - b.roll) * Math.min(1, dt * 1.8);
				beat(b, dt);
				// The boat's wave carries it: the flukes hardly move.
				if (b.act === "ride" || b.act === "breath") b.effort = 0.35 + 0.15 * Math.sin(time * 0.8 + b.seed * 9);
			}
			mx += b.x;
			mz += b.z;
			shown ||= b.act !== "gone";
		}
		const n = g.bodies.filter((b) => b.act !== "gone").length;
		if (n) [g.x, g.z] = [mx / n, mz / n];
		if (!shown || (leaving && time - g.since > 45 && !g.bodies.some((b) => showing(b, ctx)))) g.stage = "gone";
	};

	/**
	 * A sperm whale, far off: up from the deep to lie at the surface, the top of its head and its back out, blowing a few
	 * times (bushy, and slanted forward and to the left, from the blowhole at the front of its head); then it goes on,
	 * arches over head down, lifts its flukes up out of the water, streaming, and slides down under them.
	 */
	const sounder = (g: Group, ctx: Around, dt: number) => {
		const b = g.bodies[0];
		if (!b) return void (g.stage = "gone");
		const long = spec(b.species).length * b.size;
		const log = -spec(b.species).reachUp * long + 0.05;
		const [fx, fz] = [Math.cos(g.heading), Math.sin(g.heading)];
		const t = time - g.since;
		b.heading = g.heading;
		b.roll = 0;
		beat(b, dt);
		if (g.stage === "rise") {
			const u = clamp(t / 9);
			g.x += fx * 0.18 * dt;
			g.z += fz * 0.18 * dt;
			[b.x, b.z] = [g.x, g.z];
			b.y = g.y + (log - g.y) * smooth(0, 1, u);
			b.pitch = 0.14 * Math.sin(Math.PI * u);
			b.out = u > 0.85 ? 1 : 0;
			if (!b.out) b.y = Math.min(b.y, ceiling(b, ctx.calm));
			b.effort = 0.8;
			if (u >= 1) Object.assign(g, { stage: "log", since: time, next: time + 2 + Math.random() * 2 });
		} else if (g.stage === "log") {
			// Lying at the surface, creeping on, rising and falling a little with each breath.
			g.x += fx * 0.05 * dt;
			g.z += fz * 0.05 * dt;
			[b.x, b.z] = [g.x, g.z];
			b.y = log + 0.012 * Math.sin(time * 0.7);
			b.pitch = 0.02 * Math.sin(time * 0.5);
			b.out = 1;
			b.effort = 0.2;
			if (time > g.next) {
				if (g.left > 0) {
					g.left--;
					g.next = time + 7 + Math.random() * 3;
					// Its left hand, and the blowhole at the front of the head on that side.
					const [lx, lz] = [fz, -fx];
					const [hx, hz] = [b.x + fx * 0.47 * long + lx * 0.05 * long, b.z + fz * 0.47 * long + lz * 0.05 * long];
					throwUp(hx, hz, 30, 1.25, 0.12, 0.85, ctx, 0.02, [(fx * 0.8 + lx * 0.6) * 0.75, (fz * 0.8 + lz * 0.6) * 0.75]);
					ripple(hx, hz, 0.25, ctx);
				} else Object.assign(g, { stage: "sound", since: time, tx: g.x, tz: g.z });
			}
		} else if (g.stage === "sound") {
			const u = clamp(t / 12);
			const [on, y, pitch] = sounding(u, long, log);
			[b.x, b.z] = [g.tx + fx * on, g.tz + fz * on];
			[b.y, b.pitch] = [y, pitch];
			b.out = 1;
			b.effort = 0.3;
			// Where the tip of its tail is: water runs off the flukes as they stand, and they leave a slick as they go under.
			const [tx, tz] = [b.x - fx * Math.cos(pitch) * long * 0.5, b.z - fz * Math.cos(pitch) * long * 0.5];
			const tip = y + Math.sin(-pitch) * long * 0.5;
			if (tip > 0.04 && Math.floor(time * 4) !== Math.floor((time - dt) * 4)) throwUp(tx, tz, 3, 0.12, 0.12, 0.5, ctx, Math.max(0, tip - 0.06));
			if (u > 0.3 && u < 0.36 && g.left === 0) {
				g.left = -1;
				ripple(b.x, b.z, 0.45, ctx);
			}
			if (u > 0.9 && g.left === -1) {
				g.left = -2;
				ripple(tx, tz, 0.6, ctx);
				hooks.splash?.(0.6, tx, tz);
			}
			if (u >= 1) Object.assign(g, { stage: "deep", since: time });
		} else {
			// Gone down: on, and steeply, until it is out of anybody's sight.
			b.out = 0;
			b.pitch += (-1.2 - b.pitch) * Math.min(1, dt);
			b.x += fx * 0.15 * dt;
			b.z += fz * 0.15 * dt;
			b.y = Math.min(b.y - 0.35 * dt, ceiling(b, ctx.calm));
			b.effort = 0.9;
			[g.x, g.z] = [b.x, b.z];
			if (!seen(b.x, b.y, b.z, ctx) || t > 60) g.stage = "gone";
		}
	};

	/** A bird's model with its wings spread, and folded. */
	const spreadOf = (b: Body): LifeId => (b.species === "gannet" || b.species === "gannetdive" ? "gannet" : "booby");
	const foldedOf = (b: Body): LifeId => (b.species === "gannet" || b.species === "gannetdive" ? "gannetdive" : "boobydive");
	/**
	 * The birds over a bait ball. A hunt that brings them, they come in from far off and wheel over it, flapping and
	 * gliding, banked; with the shoal driven up near the top, one after another folds its wings and plunges in on a
	 * slant, a white spout where it goes; it comes up, sits a moment swallowing, patters off the water and climbs back
	 * up to wheel again. The hunt over, they fly off.
	 */
	const flock = (g: Group, ctx: Around, dt: number, feeding: boolean) => {
		const wanted = g.flock && ctx.night < 0.55 && ctx.calm < 2.6;
		const [ex, ez] = [ctx.eye.x + ctx.drift.x, ctx.eye.z + ctx.drift.z];
		for (const b of g.birds) {
			const t = time - b.since;
			if (b.act === "away") {
				if (!wanted) continue;
				// In from far off, from beyond the ball as the eye sees it: first specks, coming.
				const a = Math.atan2(g.z - ez, g.x - ex) + (b.seed - 0.5) * 1.6;
				const far = 34 + b.seed * 16;
				Object.assign(b, { x: g.x + Math.cos(a) * far, z: g.z + Math.sin(a) * far, y: 2.4 + b.seed, act: "wheel", since: time, vx: -Math.cos(a) * 1.5, vy: 0, vz: -Math.sin(a) * 1.5, heading: a + Math.PI, pitch: 0, roll: 0, species: spreadOf(b) });
				continue;
			}
			let flap: number;
			if (b.act === "wheel" || b.act === "leave") {
				b.species = spreadOf(b);
				b.out = 1;
				if (b.act === "wheel") {
					// Its own round over the ball, all but a few going the same way about.
					const way = b.seed > 0.22 ? 1 : -1;
					const at = b.oz + (time * 1.5 * way) / b.ox + 0.5 * way;
					const [cx, cz] = [g.x + Math.cos(at) * b.ox, g.z + Math.sin(at) * b.ox];
					pursue(b, cx, b.oy + 0.25 * Math.sin(time * 0.4 + b.seed * 9), cz, -Math.sin(at) * 1.5 * way, Math.cos(at) * 1.5 * way, 2.6, dt, 0.9);
					b.roll += (0.45 * way - b.roll) * Math.min(1, dt * 2);
					if (!wanted) Object.assign(b, { act: "leave", since: time });
					else if (feeding && b.y > 0.55 && t > 2 && Math.hypot(b.x - g.x, b.z - g.z) < b.ox + 1.2 && Math.random() < dt * 0.3) {
						// Onto the fish: a point at the top of the ball between it and the middle.
						const [jx, jz] = [(Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5];
						Object.assign(b, { act: "dive", since: time, gx: g.x + (b.x - g.x) * 0.35 + jx, gz: g.z + (b.z - g.z) * 0.35 + jz });
					}
				} else {
					// Off, climbing away on the way it was going; gone once it is out of sight.
					pursue(b, b.x + Math.cos(b.heading) * 6, 3, b.z + Math.sin(b.heading) * 6, Math.cos(b.heading) * 1.6, Math.sin(b.heading) * 1.6, 1.9, dt, 0.5);
					b.roll *= 1 - Math.min(1, dt * 2);
					if (Math.hypot(b.x - ex, b.z - ez) > SEEN + 10) b.act = "away";
					else if (wanted && t > 3) Object.assign(b, { act: "wheel", since: time });
				}
				// Flap and glide by turns, and flap climbing.
				flap = Math.sin(time * 0.9 + b.seed * 40) > -0.1 || b.vy > 0.25 ? 1 : 0;
			} else if (b.act === "dive") {
				// Wings folded back, an arrow, faster and faster down onto the point it chose.
				const [dx, dy, dz] = [b.gx - b.x, -0.05 - b.y, b.gz - b.z];
				const d = Math.max(Math.hypot(dx, dy, dz), 1e-3);
				const pace = Math.min(4.4, Math.hypot(b.vx, b.vy, b.vz) + 9 * dt);
				const k = Math.min(1, dt * 7);
				b.vx += ((dx / d) * pace - b.vx) * k;
				b.vy += ((dy / d) * pace - b.vy) * k;
				b.vz += ((dz / d) * pace - b.vz) * k;
				b.x += b.vx * dt;
				b.y += b.vy * dt;
				b.z += b.vz * dt;
				const level = Math.hypot(b.vx, b.vz);
				if (level > 0.1) b.heading = Math.atan2(b.vz, b.vx);
				b.pitch = Math.atan2(b.vy, level);
				b.roll += dt * 1.5 * (b.seed > 0.5 ? 1 : -1);
				// The wings go back a moment after it tips over.
				b.species = t < 0.18 ? spreadOf(b) : foldedOf(b);
				flap = 0;
				b.pose = 0.2;
				if (b.y <= 0) {
					throwUp(b.x, b.z, 10, 1.25, 0.1, 0.4, ctx);
					ripple(b.x, b.z, 0.15, ctx);
					if (Math.random() < 0.3) hooks.splash?.(0.12, b.x, b.z);
					Object.assign(b, { act: "under", since: time, y: 0, vy: Math.max(b.vy, -2), roll: 0, species: foldedOf(b) });
				}
			} else if (b.act === "under") {
				// Under, after the fish, and bobbing back up.
				b.vy = b.vy * Math.exp(-dt * 7) + 1.1 * dt;
				b.vx *= Math.exp(-dt * 4);
				b.vz *= Math.exp(-dt * 4);
				b.x += b.vx * dt;
				b.y = Math.min(0, b.y + b.vy * dt);
				b.z += b.vz * dt;
				b.pitch = clamp(Math.atan2(b.vy, Math.max(Math.hypot(b.vx, b.vz), 0.2)), -1.2, 0.8);
				b.out = 0;
				flap = 0;
				if ((t > 1.2 + b.seed && b.y > -0.03) || t > 3.5) Object.assign(b, { act: "sit", since: time, y: 0, pitch: 0, vx: 0, vy: 0, vz: 0 });
			} else if (b.act === "sit") {
				// On the water a moment, swallowing.
				b.out = 1;
				b.y = 0;
				b.pitch = 0.08;
				b.heading += dt * 0.2 * Math.sin(b.seed * 31);
				flap = 0;
				if (t > 1.5 + b.seed * 3) Object.assign(b, { act: "lift", since: time, species: spreadOf(b), speed: 0 });
			} else {
				// Off the water: running along it, wings beating hard, and up.
				const pace = Math.min(1.7, t * 1.4);
				[b.vx, b.vy, b.vz] = [Math.cos(b.heading) * pace, t < 0.55 ? 0 : 0.55, Math.sin(b.heading) * pace];
				b.x += b.vx * dt;
				b.z += b.vz * dt;
				b.y = t < 0.55 ? 0.015 : b.y + b.vy * dt;
				b.pitch = t < 0.55 ? 0.05 : 0.3;
				b.roll *= 1 - Math.min(1, dt * 3);
				b.out = 1;
				flap = 1.5;
				if (t < dt * 1.5) ripple(b.x, b.z, 0.08, ctx);
				if (b.y > 0.45) Object.assign(b, { act: wanted ? "wheel" : "leave", since: time });
			}
			// Flapping, the wings beat about the shoulder; gliding, they are held still, a little raised.
			b.effort += (flap - b.effort) * Math.min(1, dt * 5);
			b.pose += (1 - 0.7 * Math.min(1, b.effort) - b.pose) * Math.min(1, dt * 4);
			b.phase += TAU * spec(b.species).beat * (0.6 + 0.4 * Math.min(1, b.effort)) * dt;
		}
	};

	/** Flying fish put up by a boat running fast: out from under the bow, a glide on spread wings just over the swell, a touch and a scull of the tail, and another glide, then back in. */
	const flush = (ctx: Around) => {
		if (!FLIERS.includes(climate) || time < nextFlush) return;
		nextFlush = time + 0.6;
		const fast = ctx.boats.filter((b) => b.speed > 0.7 && Math.abs(b.up ?? 0) < 0.08);
		for (const boat of fast) {
			if (Math.random() > 0.45) continue;
			const [fx, fz] = [Math.cos(boat.heading), Math.sin(boat.heading)];
			const count = 2 + Math.floor(Math.random() * 4);
			const side = Math.random() < 0.5 ? 1 : -1;
			for (let n = 0; n < count && fliers.length < ROOM.flyingfish; n++) {
				const off = side * (0.2 + Math.random() * 0.3);
				const [x, z] = [boat.x + ctx.drift.x + fx * (0.4 + Math.random() * 0.4) - fz * off, boat.z + ctx.drift.z + fz * (0.4 + Math.random() * 0.4) + fx * off];
				if (ctx.land(x, z)) continue;
				const heading = boat.heading + side * (0.35 + Math.random() * 0.7);
				fliers.push({ ...body("flyingfish", { seed: Math.random() * 100 } as Group, n), x, y: -0.04, z, heading, act: "taxi", since: time, speed: 1.2 + Math.random() * 0.8, vy: 0.08 + Math.random() * 0.06, vx: 1 + Math.floor(Math.random() * 2) });
			}
		}
	};
	const fly = (ctx: Around, dt: number) => {
		for (let k = fliers.length - 1; k >= 0; k--) {
			const b = fliers[k] as Body;
			const t = time - b.since;
			b.x += Math.cos(b.heading) * b.speed * dt;
			b.z += Math.sin(b.heading) * b.speed * dt;
			b.out = 1;
			if (b.act === "taxi") {
				// Up through the surface, the tail sculling hard, the wings opening.
				b.y += (0.01 - b.y) * Math.min(1, dt * 8);
				b.pose = smooth(0, 0.35, t);
				b.effort = 1.6;
				b.pitch = 0.15;
				b.phase += TAU * 9 * dt;
				if (t > 0.35) {
					Object.assign(b, { act: "glide", since: time });
					ripple(b.x, b.z, 0.12, ctx);
				}
			} else if (b.act === "glide") {
				// Just over the swell, the height following its rise and fall; slowing as it goes, it settles.
				const long = 1.4 + b.seed * 1.4;
				const rise = Math.sin(Math.PI * Math.min(1, t / long));
				b.y = 0.02 + b.vy * rise;
				b.pitch = 0.12 * Math.cos(Math.PI * Math.min(1, t / long));
				b.roll = 0.15 * Math.sin(t * 2 + b.seed * 9);
				b.heading += dt * 0.2 * Math.sin(b.seed * 30);
				b.speed *= 1 - dt * 0.12;
				b.pose = 1;
				b.effort = 0;
				if (t > long) {
					if (b.vx > 1.5) Object.assign(b, { act: "taxi", since: time, vx: b.vx - 1, speed: b.speed + 0.3 });
					else Object.assign(b, { act: "dive", since: time });
					ripple(b.x, b.z, 0.1, ctx);
				}
			} else {
				b.y -= dt * 0.5;
				b.pitch = -0.5;
				b.pose = Math.max(0, 1 - t * 4);
				b.speed *= 1 - dt * 2;
				b.effort = 1;
				b.phase += TAU * 4 * dt;
				if (t > 0.6) fliers.splice(k, 1);
			}
		}
	};

	/** Keeps each climate's groups about the town: those gone too far are let go where nobody sees, and others brought on. */
	const keep = (ctx: Around) => {
		const [fx, fz] = [ctx.focus.x + ctx.drift.x, ctx.focus.z + ctx.drift.z];
		for (let k = groups.length - 1; k >= 0; k--) {
			const g = groups[k] as Group;
			const far = Math.hypot(g.x - fx, g.z - fz) > KEEP;
			// Squid are only about at night: by day they are let go once they have gone down out of sight.
			const daylight = g.kind === "squid" && ctx.night < 0.2 && g.bodies.every((b) => b.y < -3);
			if ((far || daylight) && !g.bodies.some((b) => seen(b.x, b.y, b.z, ctx)) && !g.birds.some((b) => showing(b, ctx))) groups.splice(k, 1);
		}
		climate = climateNow();
		for (const { kind, count } of LIFE[climate] ?? []) {
			if (kind === "squid" && ctx.night < 0.4) continue;
			let have = groups.filter((g) => g.kind === kind).length;
			for (let tries = 0; have < count && tries < 6; tries++) {
				const a = Math.random() * TAU;
				// At first anywhere about; after, only out where it cannot be seen arriving.
				const r = started ? 40 + Math.random() * 50 : 8 + Math.random() * 50;
				const [x, z] = [fx + Math.cos(a) * r, fz + Math.sin(a) * r];
				const [tx, tz] = [ctx.town.x + ctx.drift.x, ctx.town.z + ctx.drift.z];
				if (ctx.land(x, z) || Math.hypot(x - tx, z - tz) < ctx.town.radius + 4) continue;
				if (started && seen(x, -0.2, z, ctx)) continue;
				groups.push(make(kind, x, z, ctx));
				have++;
			}
		}
		started = true;
	};

	const LIVES: Record<Kind, (g: Group, ctx: Around, dt: number) => void> = { jellies, stingers: jellies, manes: jellies, ball, whaleshark: whaleShark, hammerheads, barracuda, squid, belugas: whales, narwhals: whales, seals, bowriders: bowRiders, spermwhale: sounder };

	/** When the visitors may next come, and how long a boat has been running in open water. */
	const visit = { pod: RIDE.first * (1 + Math.random()), whale: SPERM.first * (1 + Math.random()), run: 0 };
	/** Whether a point of the world is open sea: no land at it or `room` round it, and well off the town. */
	const open = (x: number, z: number, ctx: Around, room: number) => {
		const [cx, cz] = [ctx.town.x + ctx.drift.x, ctx.town.z + ctx.drift.z];
		if (Math.hypot(x - cx, z - cz) < ctx.town.radius + room) return false;
		for (let k = 0; k < 6; k++) if (ctx.land(x + Math.cos(k * 1.05) * room, z + Math.sin(k * 1.05) * room)) return false;
		return !ctx.land(x, z);
	};
	/**
	 * Brings the visitors, now and then, where they can be met: a pod to a boat that has been running for a while in
	 * open water (from out on its beam, where nobody sees them start); a sperm whale up from the deep, out ahead of a boat
	 * under way (or anywhere about one that is not), by day in a sea that lets it lie at the top.
	 */
	const visits = (ctx: Around, dt: number) => {
		if (!FLIERS.includes(climate)) {
			visit.run = 0;
			return;
		}
		const boat = ctx.boats[rideable(ctx)];
		const running = boat !== undefined && boat.speed >= RIDE.least && boat.speed <= RIDE.most && ctx.calm < RIDE.calm && open(boat.x + ctx.drift.x + Math.cos(boat.heading) * 4, boat.z + ctx.drift.z + Math.sin(boat.heading) * 4, ctx, 4);
		visit.run = running ? visit.run + dt : 0;
		if (boat && running && visit.run > RIDE.after && time > visit.pod && !groups.some((g) => g.kind === "bowriders") && Math.random() < dt / RIDE.wait) {
			const side = Math.random() < 0.5 ? 1 : -1;
			const [fx, fz] = [Math.cos(boat.heading), Math.sin(boat.heading)];
			const [on, off] = [3 + Math.random() * 4, side * (9 + Math.random() * 3)];
			const [x, z] = [boat.x + ctx.drift.x + fx * on - fz * off, boat.z + ctx.drift.z + fz * on + fx * off];
			if (open(x, z, ctx, 2) && !seen(x, -0.6, z, ctx)) {
				groups.push(make("bowriders", x, z, ctx));
				visit.pod = time + RIDE.again * (1 + Math.random());
			}
		}
		if (time > visit.whale) {
			// Tried again soon if there is nowhere for it just now.
			visit.whale = time + 12;
			if (ctx.night > 0.6 || ctx.calm > 2.2 || groups.some((g) => g.kind === "spermwhale")) return;
			const [fx, fz] = [ctx.focus.x + ctx.drift.x, ctx.focus.z + ctx.drift.z];
			const a = boat && boat.speed > 0.5 ? boat.heading + (Math.random() - 0.5) * 2.2 : Math.random() * TAU;
			const d = SPERM.near + Math.random() * (SPERM.far - SPERM.near);
			const [x, z] = [fx + Math.cos(a) * d, fz + Math.sin(a) * d];
			if (open(x, z, ctx, 4) && !seen(x, -2.2, z, ctx)) {
				groups.push(make("spermwhale", x, z, ctx));
				visit.whale = time + SPERM.again * (1 + Math.random());
			}
		}
	};
	let lastKeep = -Infinity;
	/** What a frame of all this costs, milliseconds, smoothed. */
	let cost = 0;

	let drawnTotal = 0;
	const drawnCount = () => drawnTotal;
	/** Draws every animal near enough to be seen, each at its place in the scene. */
	const draw = (ctx: Around) => {
		drawnTotal = 0;
		for (const h of herds.values()) h.begin();
		for (const h of air.herds.values()) h.begin();
		const under = ctx.eye.y < 0.05;
		const sea = drawnSea();
		/** A bird: its height is over the water, which lifts it with the swell when it is on or in the water and less the higher it flies. */
		const fly = (b: Body) => {
			if (b.act === "away") return;
			const x = b.x - ctx.drift.x;
			const z = b.z - ctx.drift.z;
			if (Math.hypot(x - ctx.eye.x, z - ctx.eye.z) > SEEN + 6 || (!under && b.y < -0.2)) return;
			const y = b.y;
			b.y = y + seaHeight(x, z, sea.time, sea.calm) * (y <= 0 ? 1 : clamp(1 - y / 0.8));
			air.herd(b.species).put(b, x, z);
			b.y = y;
			drawnTotal++;
		};
		const put = (b: Body) => {
			const x = b.x - ctx.drift.x;
			const z = b.z - ctx.drift.z;
			const d = Math.sqrt((x - ctx.eye.x) ** 2 + (z - ctx.eye.z) ** 2);
			if (d > SEEN + 6) return;
			// From above the water nothing well under it can be seen: it is not drawn.
			if (!under && b.y + spec(b.species).length * b.size < -0.25) return;
			// A shoal or a swarm far off is thinned to half: the eye cannot count them there.
			if (d > 28 && b.seed > 0.5 && ROOM[b.species] > 40) return;
			herd(b.species).put(b, x, z);
			drawnTotal++;
		};
		for (const g of groups) {
			const before = drawnCount();
			for (const b of g.bodies) if (b.act !== "gone") put(b);
			for (const b of g.birds) fly(b);
			g.shown = drawnCount() > before;
		}
		for (const b of fliers) put(b);
		for (const h of herds.values()) h.end();
		for (const h of air.herds.values()) h.end();
	};

	const sprayOn = (dt: number) => {
		let n = 0;
		for (const d of drops) {
			if (!d.on) continue;
			d.life += dt;
			d.vy -= 7 * dt;
			const drag = Math.exp(-dt * Math.max(0, 1.1 - d.size) * 1.6);
			d.vx *= drag;
			d.vz *= drag;
			d.x += d.vx * dt;
			d.y += d.vy * dt;
			d.z += d.vz * dt;
			if (d.life > 2.5 || (d.vy < 0 && d.life > 0.15 && d.y < -0.6)) d.on = false;
			if (!d.on) continue;
			const speed = Math.hypot(d.vx, d.vy, d.vz);
			const girth = d.size * Math.max(0.2, 1 - d.life * 0.5);
			dummy.position.set(d.x, d.y, d.z);
			dummy.scale.set(girth, girth * (0.45 + Math.min(speed * 0.5, 1.6)), girth);
			if (speed > 1e-3) dummy.quaternion.setFromUnitVectors(UP, flight.set(d.vx / speed, d.vy / speed, d.vz / speed));
			dummy.updateMatrix();
			sprayMesh.setMatrixAt(n++, dummy.matrix);
		}
		sprayMesh.count = n;
		sprayMesh.visible = n > 0;
		if (n) sprayMesh.instanceMatrix.needsUpdate = true;
	};

	return {
		/** One frame: every group lives on, groups are kept about the town, and what can be seen is drawn. */
		tick(dt: number, ctx: Around) {
			const began = performance.now();
			time = ctx.time;
			if (hooks.keep !== false && (time - lastKeep > 1 || !started)) {
				lastKeep = time;
				keep(ctx);
			}
			if (hooks.keep !== false) visits(ctx, dt);
			const [cx, cz] = [ctx.town.x + ctx.drift.x, ctx.town.z + ctx.drift.z];
			for (const g of groups) {
				// What nobody can see is lived in coarser steps: it costs a fifth as much and nobody can tell.
				g.owed += dt;
				if (!g.shown && g.owed < 0.2) continue;
				LIVES[g.kind](g, ctx, Math.min(g.owed, 0.25));
				g.owed = 0;
				// Kept off the town's decks and the rooms under them: whatever drifts in is eased back out. (Squid come to its light, but round it.)
				const off = Math.hypot(g.x - cx, g.z - cz);
				const room = ctx.town.radius + 2.5;
				if (g.kind !== "squid" && off < room && off > 1e-3) {
					g.x += ((g.x - cx) / off) * Math.min(room - off, 0.4 * dt);
					g.z += ((g.z - cz) / off) * Math.min(room - off, 0.4 * dt);
				}
			}
			// A visitor that has been and gone is let go.
			for (let k = groups.length - 1; k >= 0; k--) if ((groups[k] as Group).stage === "gone") groups.splice(k, 1);
			flush(ctx);
			fly(ctx, dt);
			draw(ctx);
			sprayOn(dt);
			cost += (performance.now() - began - cost) * 0.02;
		},
		/** The species in sight within `reach` of a point of the scene: from above the water only what is at its top. */
		sighted(x: number, y: number, z: number, reach: number, drift: { x: number; z: number }) {
			const under = y < 0;
			const found = new Set<LifeId>();
			for (const b of [...groups.flatMap((g) => g.bodies), ...fliers]) {
				if ((!under && b.y < -0.12 && !b.out) || b.act === "gone" || !KNOWN.has(b.species)) continue;
				if (Math.hypot(b.x - drift.x - x, b.y - y, b.z - drift.z - z) <= reach) found.add(b.species);
			}
			return [...found];
		},
		/** Each animal in sight within `reach` of a point of the scene, and where it is in the scene: the nearest of each species. */
		seen(x: number, y: number, z: number, reach: number, drift: { x: number; z: number }) {
			const under = y < 0;
			const found = new Map<LifeId, { id: string; x: number; y: number; z: number; d: number }>();
			for (const b of [...groups.flatMap((g) => g.bodies), ...fliers]) {
				// A diving bird is the same bird in the guide as the one flying.
				const species = b.species.replace(/dive$/, "") as LifeId;
				if ((!under && b.y < -0.12 && !b.out) || b.act === "gone" || !KNOWN.has(species)) continue;
				const d = Math.hypot(b.x - drift.x - x, b.y - y, b.z - drift.z - z);
				if (d <= reach && d < (found.get(species)?.d ?? Infinity)) found.set(species, { id: species, x: b.x - drift.x, y: b.y, z: b.z - drift.z, d });
			}
			return [...found.values()];
		},
		/**
		 * For tests: a group of a kind brought on now at a point of the world; its number (`id` in `debug()`). A bait ball
		 * brought on has its birds come to every hunt; a pod rides the fastest boat on the water; a whale comes up from
		 * just under the surface.
		 */
		bring(kind: Kind, x: number, z: number, ctx: Around) {
			const g = make(kind, x, z, ctx);
			[g.tx, g.tz] = [x, z];
			for (const b of g.bodies) b.y = -0.8;
			if (kind === "spermwhale") g.y = -0.8;
			g.sure = true;
			groups.push(g);
			return g.id;
		},
		/** For tests: flying fish put up now from a boat. */
		testFlush(ctx: Around) {
			nextFlush = 0;
			flush(ctx);
		},
		/**
		 * For tests: how far the highest point of each animal drawn is above the surface over it, worst first, as the
		 * shader draws it (each point lifted by the swell where it is, at the clock and calm the sea was last drawn by),
		 * before it is held under; leaps, breaths and fins meant to show are left out. Under 0 is under.
		 */
		audit() {
			const sea = drawnSea();
			const worst: { kind: LifeId; over: number }[] = [];
			const at = new THREE.Vector3();
			const m = new THREE.Matrix4();
			for (const h of herds.values()) {
				const s = h.species;
				const samples = [
					[0.5, 0, 0],
					[-0.5, 0, 0],
					[0, s.reachUp, 0],
					[0.2, s.reachUp * 0.8, 0],
					[-0.2, s.reachUp * 0.8, 0],
				] as const;
				const array = h.mesh.instanceMatrix.array as Float32Array;
				h.drawn.slice(0, h.mesh.count).forEach((p, n) => {
					if (p.out > 0.5) return;
					m.fromArray(array, n * 16);
					let over = -Infinity;
					// A point is drawn at its height under the swell plus the swell's height where it is: its height over the
					// surface there is what it was given.
					for (const [x, y, z] of samples) over = Math.max(over, at.set(x, y, z).applyMatrix4(m).y);
					worst.push({ kind: h.id, over });
				});
			}
			worst.sort((a, b) => b.over - a.over);
			return { calm: sea.calm, count: worst.length, worst: worst.slice(0, 5) };
		},
		debug: () => ({
			climate,
			groups: groups.map((g) => {
				// The middle of each species in the group.
				const mids: Record<string, { x: number; y: number; z: number; n: number }> = {};
				for (const b of g.bodies) {
					const m = (mids[b.species] ??= { x: 0, y: 0, z: 0, n: 0 });
					[m.x, m.y, m.z, m.n] = [m.x + b.x, m.y + b.y, m.z + b.z, m.n + 1];
				}
				for (const m of Object.values(mids)) [m.x, m.y, m.z] = [m.x / m.n, m.y / m.n, m.z / m.n];
				return {
					id: g.id,
					kind: g.kind,
					x: g.x,
					z: g.z,
					y: g.y,
					heading: g.heading,
					n: g.bodies.length,
					stage: g.stage,
					species: Object.keys(mids),
					mids,
					near: g.bodies.map((b) => ({ x: b.x, y: b.y, z: b.z, out: b.out, act: b.act, glow: b.glow, pitch: b.pitch, roll: b.roll, heading: b.heading, size: b.size })).slice(0, 6),
					birds: g.birds.filter((b) => b.act !== "away").map((b) => ({ x: b.x, y: b.y, z: b.z, act: b.act, species: b.species })),
					flock: g.flock,
					boat: g.boat,
				};
			}),
			fliers: fliers.map((b) => ({ x: b.x, y: b.y, z: b.z, act: b.act })),
			visits: { pod: visit.pod - time, whale: visit.whale - time, run: visit.run },
			cost,
			drawn: Object.fromEntries([...herds.values(), ...air.herds.values()].map((h) => [h.id, h.mesh.count])),
		}),
		dispose() {
			for (const h of [...herds.values(), ...air.herds.values()]) h.dispose();
			herds.clear();
			air.herds.clear();
			scene.drop(sprayMesh);
			drop.dispose();
		},
	};
};
export type Pelagic = ReturnType<typeof createPelagic>;

/** For the gallery: one of each species (or those named) in a row above the water, swimming on the spot; the clock may be held. */
export const createPelagicZoo = (scene: TessellateScene, only?: readonly string[], row = 0) => {
	const { herd, herds } = stock(scene, false);
	const ids = (Object.keys(MODELS) as LifeId[]).filter((id) => !only?.length || only.includes(id));
	let x = 0;
	const spots = ids.map((id) => {
		const long = herd(id).species.length;
		const at = x + long / 2;
		x += long + 0.25;
		return at;
	});
	const middle = only?.length ? (spots[0] ?? 0) : x / 2;
	return {
		ids,
		width: x,
		tick(time: number, turn = 0, pose = 1, roll = 0, y = 1.2, glow = 1) {
			for (const h of herds.values()) h.begin();
			ids.forEach((id, n) => {
				const s = herd(id).species;
				const jelly = s.bend === "none" && s.cruise < 0.05;
				herd(id).put({ x: (spots[n] ?? 0) - middle, y, z: row, heading: turn, pitch: jelly ? Math.PI / 2 : 0, roll, size: 1, phase: time * s.beat * TAU, effort: 1, out: 1, pose, glow, dark: 0, grown: 1 });
			});
			for (const h of herds.values()) h.end();
		},
	};
};
