/**
 * The player's raft: pontoons adrift glide in and moor to the platform, and can be cast off again.
 *
 * Drives Tessellate's own per-cell attributes instead of its scroll script. A cell drifts around `aHome * uSpread`
 * and moors at `aSeed * uSpread + aHome - aSeed` (its raft never joins the city, so spread stays put). Keeping
 * `aHome` and setting `aSeed = (slot - aHome) / (uSpread - 1)` moors it at `slot` with no jump from where it floats;
 * walking `aTiming.x` below the progress glides it there, and lets its building rise after it.
 */
import * as THREE from "three";
import { clamp, smoothstep } from "@/lab/lib/motion";
import { FREEBOARD, KIND } from "@/lab/tessellate/layout";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { lane } from "./lanes";

/** Hull depth below the waterline: `DRAFT` in the lab's layout.ts. */
const DRAFT = 0.6;
/** `SPREAD` in the lab's scene.ts. */
const SPREAD = 1.9;
const SQRT3 = Math.sqrt(3);
/** Open water cleared around the first platform at the start. */
const CLEAR = 4.5;
/** Loose pontoons nearer than this to a new slot are shoved out to it. */
const ROOM = 2.9;
const SHOVE = 1.4;
/** Where along the line from the camera to the centre the raft sits: near enough to watch it grow. */
const NEAR = 0.66;
/** How many metres of distance one more neighbour is worth when choosing where a pontoon moors. */
const ENCLOSED = 8;
const GLIDE = 2.8;
/** Share of the glide spent travelling; the building rises over the rest. */
const TRAVEL = 0.7;
const NEVER = 2;
/** How fast the tug tows, and how wide it swings round the raft, in metres. */
/** `?fast=10` hurries the boats, for testing. */
export const HURRY = Number(new URLSearchParams(location.search).get("fast")) || 1;
const TOW_SPEED = 2.6 * HURRY;
const BERTH = 1.3;
/** How far from a free berth a hauled platform can be let go and still slide into it. */
const REACH = 4.6;
const CLEARANCE = 2.6;
/** Share of the lab's loose pontoons kept on the water. */
const KEPT = 0.36;
const SIDES = [
	[1, 0],
	[1, -1],
	[0, -1],
	[-1, 0],
	[-1, 1],
	[0, 1],
] as const;

type State = "adrift" | "towed" | "gliding" | "moored" | "leaving" | "gone";
interface Vec {
	x: number;
	z: number;
}

/** One moored cell, as saved: instance, slot q and r, deck kind. */
export type Berth = readonly [i: number, q: number, r: number, kind: number];

export interface RaftOptions {
	/** Swell height against the lab's sea, as the scene is drawing it. */
	calm: () => number;
	/** Share of loose plain decks that drift in as gardens. */
	gardens: number;
	/** Where on the water the raft is founded; by default, in front of the lab's opening shot. */
	origin?: { x: number; z: number };
	/** A saved raft to rebuild in place of the starting three. */
	restore?: readonly Berth[];
	/** No decks to start with: a new base stands on what is built with the kit (game.ts lays its starter raft). */
	none?: boolean;
	/** What is built with the kit, as a box across the water (x0, z0, x1, z1): what the raft's bounds take in as well. */
	around?: () => readonly [number, number, number, number] | null;
	/** A pontoon has touched the raft. */
	onDock?: (i: number) => void;
	/** It is locked, and its building is up. */
	onMoored?: (i: number) => void;
}

/** The lab's `swell()` height; loose decks ride all three trains, moored ones not the shortest. */
const swell = (x: number, z: number, t: number, chop: number) => {
	const train = (dx: number, dz: number, length: number, a: number, speed: number) => {
		const l = Math.hypot(dx, dz);
		return a * Math.sin(((2 * Math.PI) / length) * ((dx / l) * x + (dz / l) * z) - speed * t);
	};
	return train(1, 0.35, 46, 0.5, 0.52) + train(0.8, -0.6, 24, 0.22, 0.78) + chop * train(-0.2, 1, 13, 0.085, 1.1);
};

/**
 * How far moored things go with the sea rather than lie steady on it, for a sea as rough as `calm`: 0 on an ordinary
 * sea, 1 in a storm's. The twin of `rough()` in the shaders: a moored deck rides that share of the chop, and leans
 * `deckLeanOf` of the swell's slope.
 */
export const roughOf = (calm: number) => smoothstep(1, 4, calm);
export const deckLeanOf = (calm: number) => 0.15 + 0.85 * roughOf(calm);

/** How fast `swell` at a point is gathering speed upward: its second derivative in time. */
const lurch = (x: number, z: number, t: number, chop: number) => {
	const train = (dx: number, dz: number, length: number, a: number, speed: number) => {
		const l = Math.hypot(dx, dz);
		return -speed * speed * a * Math.sin(((2 * Math.PI) / length) * ((dx / l) * x + (dz / l) * z) - speed * t);
	};
	return train(1, 0.35, 46, 0.5, 0.52) + train(0.8, -0.6, 24, 0.22, 0.78) + chop * train(-0.2, 1, 13, 0.085, 1.1);
};

const hash = (i: number) => {
	const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};

/** Takes most of the lab's loose pontoons off the water, the same ones every time. Call once, before anything is drawn. */
export const thinOut = (scene: TessellateScene) => {
	const { plan, cells } = scene;
	const shape = cells.getAttribute("aShape") as THREE.InstancedBufferAttribute;
	for (let i = 0; i < plan.count; i++) {
		// The lab's own blocks never show: the game stands its own houses on the decks.
		if (plan.kind[i] === KIND.building) {
			shape.setX(i, 0);
			continue;
		}
		if ((plan.timing[i * 2] ?? 0) < 0 || hash(i * 3 + 1) < KEPT) continue;
		shape.setX(i, 0);
	}
	shape.needsUpdate = true;
};

const thinned = new WeakMap<object, Float32Array>();
/** Takes loose pontoons off any water a place has put land on, and puts back the ones it hasn't. Call before a game starts. */
export const clearWater = (scene: TessellateScene, blocked: (x: number, z: number) => boolean, every = false) => {
	const { plan, cells } = scene;
	const shape = cells.getAttribute("aShape") as THREE.InstancedBufferAttribute;
	const home = cells.getAttribute("aHome") as THREE.InstancedBufferAttribute;
	let base = thinned.get(scene);
	if (!base) {
		base = Float32Array.from({ length: plan.count }, (_, i) => shape.getX(i));
		thinned.set(scene, base);
	}
	for (let i = 0; i < plan.count; i++) {
		const first = (plan.timing[i * 2] ?? 0) < 0 || (plan.kind[i] === KIND.building && (plan.timing[(i - 1) * 2] ?? 0) < 0);
		shape.setX(i, every || (!first && blocked(home.getX(i) * SPREAD, home.getY(i) * SPREAD)) ? 0 : (base[i] ?? 0));
	}
	shape.needsUpdate = true;
};

/** Call after one `scene.frame()`, so the camera is where the opening shot puts it. */
export const createRaft = (scene: TessellateScene, options: RaftOptions) => {
	const { camera, plan, cells } = scene;
	const origin = options.origin ?? { x: camera.position.x * NEAR, z: camera.position.z * NEAR };
	const slotAt = (q: number, r: number) => ({ x: origin.x + SQRT3 * (q + r / 2), z: origin.z + 1.5 * r });
	const timing = cells.getAttribute("aTiming") as THREE.InstancedBufferAttribute;
	const seed = cells.getAttribute("aSeed") as THREE.InstancedBufferAttribute;
	const shape = cells.getAttribute("aShape") as THREE.InstancedBufferAttribute;
	const homes = cells.getAttribute("aHome") as THREE.InstancedBufferAttribute;
	const kinds = cells.getAttribute("aKind") as THREE.InstancedBufferAttribute;

	/** Pontoon instance → its building instance, which plan.ts places right after it. */
	const building = new Map<number, number>();
	const pontoons: number[] = [];
	for (let i = 0; i < plan.count; i++) {
		if (plan.kind[i] === KIND.building) continue;
		pontoons.push(i);
		if (plan.kind[i + 1] === KIND.building) building.set(i, i + 1);
	}

	const state = new Map<number, State>();
	const glides = new Map<number, { start: number; length: number; docked: boolean; from: Vec; to: Vec }>();
	const leaving = new Map<number, number>();
	/** Pontoons on the tug's line: the way round to their berth, and where they are along it. */
	const tows = new Map<number, { path: Vec[]; at: Vec; heading: Vec; to: Vec; last: number; held: boolean; stamp: number }>();
	/** Goes up whenever a berth is taken, filled or freed: ways across the water worked out before it are stale. */
	let stamp = 0;
	/** Pontoon → its shove: where its drift centre started and ends, and when. */
	const shoves = new Map<number, { from: Vec; to: Vec; start: number }>();
	const taken = new Set<string>();
	/** Cells no platform may be berthed in: where a glass dome stands under the water. */
	const closed = new Set<string>();
	/** Moored pontoons, oldest first, and where each sits. */
	const order: number[] = [];
	const berth = new Map<number, { q: number; r: number }>();
	/** The first platforms are never cast off. */
	let keep = 1;

	const home = (i: number): Vec => ({ x: homes.getX(i), z: homes.getY(i) });
	const both = (i: number) => [i, ...(building.has(i) ? [building.get(i) as number] : [])];
	const setHome = (i: number, { x, z }: Vec) => {
		for (const j of both(i)) homes.setXY(j, x, z);
		homes.needsUpdate = true;
	};
	/** Points pontoon `i` (with its building) at `slot`; it moors there as its lock rises. */
	const aim = (i: number, slot: Vec) => {
		const h = home(i);
		for (const j of both(i)) seed.setXY(j, (slot.x - h.x) / (SPREAD - 1), (slot.z - h.z) / (SPREAD - 1));
		seed.needsUpdate = true;
	};
	/** A lab building's own radius; it is drawn at 0 until its pontoon is a house, so its roof never fights the deck. */
	const girth = new Map<number, number>();
	const showBuilding = (i: number, on: boolean) => {
		const b = building.get(i);
		if (b === undefined) return;
		shape.setX(b, on ? (girth.get(b) ?? 0.5) : 0);
		shape.needsUpdate = true;
	};
	const setKind = (i: number, kind: number) => {
		kinds.setX(i, kind);
		kinds.needsUpdate = true;
	};

	let first = -1;
	for (const b of building.values()) {
		girth.set(b, shape.getX(b));
		shape.setX(b, 0);
	}
	/** Pontoons not on the water yet: the yard builds from these. */
	const pool: number[] = [];
	for (const i of pontoons) {
		// The lab's one cell that starts locked is the home quay: note it before its timing is overwritten.
		const home = (plan.timing[i * 2] ?? 0) < 0 && first < 0;
		for (const j of both(i)) timing.setXY(j, NEVER, NEVER);
		if (home) {
			first = i;
			continue;
		}
		state.set(i, "gone");
		shape.setX(i, 0);
		pool.push(i);
	}
	// A scene another raft has had: none of its cells is locked any more, so the first pontoon is the home quay.
	if (first < 0) {
		first = pool.shift() ?? -1;
		state.delete(first);
	}
	timing.needsUpdate = shape.needsUpdate = true;
	const revive = (i: number) => {
		shape.setX(i, 0.955);
		shape.needsUpdate = true;
		const n = pool.indexOf(i);
		if (n >= 0) pool.splice(n, 1);
	};

	const total = pontoons.length;
	let time = 0;

	/** A point moved straight out from the raft's middle until it is clear of every berth. */
	const clearOf = (x: number, z: number) => {
		const slots = [...taken].map((key) => {
			const [q, r] = key.split(",").map(Number) as [number, number];
			return slotAt(q, r);
		});
		const cx = slots.reduce((sum, p) => sum + p.x, 0) / slots.length;
		const cz = slots.reduce((sum, p) => sum + p.z, 0) / slots.length;
		let [ux, uz] = [x - cx, z - cz];
		const d = Math.hypot(ux, uz);
		[ux, uz] = d > 1e-3 ? [ux / d, uz / d] : [1, 0];
		for (let n = 0; n < 80 && slots.some((p) => Math.hypot(p.x - x, p.z - z) < ROOM); n++) {
			x += ux * 0.6;
			z += uz * 0.6;
		}
		return { x, z };
	};

	/** Loose pontoons in the way of a new berth drift out past the raft, by moving the centre they drift around. */
	const shoveFrom = (slot: Vec, at: number) => {
		for (const i of pontoons) {
			if (state.get(i) !== "adrift") continue;
			const h = shoves.get(i)?.to ?? home(i);
			if (Math.hypot(h.x * SPREAD - slot.x, h.z * SPREAD - slot.z) >= ROOM) continue;
			const out = clearOf(h.x * SPREAD, h.z * SPREAD);
			shoves.set(i, { from: home(i), to: { x: out.x / SPREAD, z: out.z / SPREAD }, start: at });
		}
	};

	/** Loose pontoons near a moving boat or tow drift aside for it. */
	const makeWay = (x: number, z: number, room: number, at: number, except = -1) => {
		for (const i of pontoons) {
			if (i === except || state.get(i) !== "adrift") continue;
			const h = shoves.get(i)?.to ?? home(i);
			const [dx, dz] = [h.x * SPREAD - x, h.z * SPREAD - z];
			const d = Math.hypot(dx, dz);
			if (d >= room) continue;
			const [ux, uz] = d > 1e-3 ? [dx / d, dz / d] : [1, 0];
			const out = clearOf(x + ux * (room + 0.8), z + uz * (room + 0.8));
			shoves.set(i, { from: home(i), to: { x: out.x / SPREAD, z: out.z / SPREAD }, start: at });
		}
	};

	/** The way from one point on the water to another that goes round the raft, not through it. */
	const route = (from: Vec, to: Vec): Vec[] => {
		const b = bounds();
		const ring = b.radius + CLEARANCE;
		const [ax, az, bx, bz] = [from.x - b.x, from.z - b.z, to.x - b.x, to.z - b.z];
		// Nearest the straight line comes to the raft's middle.
		const [dx, dz] = [bx - ax, bz - az];
		const along = Math.min(1, Math.max(0, -(ax * dx + az * dz) / (dx * dx + dz * dz || 1)));
		if (Math.hypot(ax + dx * along, az + dz * along) >= ring - 0.05) return [to];
		const start = Math.atan2(az, ax);
		let sweep = Math.atan2(bz, bx) - start;
		sweep = Math.atan2(Math.sin(sweep), Math.cos(sweep));
		const path: Vec[] = [];
		const steps = Math.max(1, Math.ceil(Math.abs(sweep) / 0.3));
		for (let n = Math.hypot(ax, az) > ring + 0.5 ? 0 : 1; n <= steps; n++) {
			const a = start + (sweep * n) / steps;
			path.push({ x: b.x + ring * Math.cos(a), z: b.z + ring * Math.sin(a) });
		}
		path.push(to);
		return path;
	};

	/** Moors `i` at a slot at once: the start of a game, or a saved one. */
	const place = (i: number, q: number, r: number, kind?: number) => {
		if (taken.has(`${q},${r}`) || state.get(i) === "moored") return;
		revive(i);
		stamp++;
		taken.add(`${q},${r}`);
		berth.set(i, { q, r });
		order.push(i);
		state.set(i, "moored");
		aim(i, slotAt(q, r));
		for (const j of both(i)) timing.setX(j, -1);
		timing.needsUpdate = true;
		if (kind !== undefined) setKind(i, kind);
		shoveFrom(slotAt(q, r), -Infinity);
	};

	if (options.restore?.length) {
		// Saves from before the quay had an id of its own filed it under -1.
		for (const [i, q, r, kind] of options.restore) place(i < 0 ? first : i, q, r, kind);
		keep = Math.min(3, order.length);
	} else if (!options.none) {
		// The home quay and one bare deck beside it.
		place(first, 0, 0);
		const second = pool[pool.length - 1];
		if (second !== undefined) place(second, 1, 0, KIND.plain);
		keep = order.length;
	}

	/** Where pontoon `i`'s deck centre is now: the lab's placement, worked out on the CPU. */
	const where = (i: number) => {
		const calm = options.calm();
		const slot = berth.get(i);
		if (slot && state.get(i) === "moored") {
			const { x, z } = slotAt(slot.q, slot.r);
			return new THREE.Vector3(x, calm * swell(x, z, time, roughOf(calm)) + FREEBOARD, z);
		}
		const h = home(i);
		const rx = plan.rand[i * 4] ?? 0;
		const ry = plan.rand[i * 4 + 1] ?? 0;
		const x = h.x * SPREAD + (rx - 0.5) * 0.9 + 0.32 * Math.sin(time * 0.21 + rx * 40);
		const z = h.z * SPREAD + (ry - 0.5) * 0.9 + 0.32 * Math.cos(time * 0.17 + ry * 40);
		return new THREE.Vector3(x, calm * swell(x, z, time, 1) + FREEBOARD, z);
	};

	const roof = (i: number) => {
		const b = building.get(i);
		return b === undefined || shape.getX(b) === 0 ? 0 : shape.getY(b);
	};

	const point = new THREE.Vector3();
	/** The pontoon, adrift or moored, under a screen point: nearest the camera if several overlap. */
	const pick = (clientX: number, clientY: number, width: number, height: number) => {
		const focal = height / 2 / Math.tan((camera.fov * Math.PI) / 360);
		let best = -1;
		let bestDistance = Infinity;
		for (const i of pontoons) {
			const s = state.get(i);
			if (s !== "adrift" && s !== "moored") continue;
			const at = where(i);
			const distance = at.distanceTo(camera.position);
			if (distance > 420) continue;
			point.set(at.x, at.y + (s === "moored" ? roof(i) : 0), at.z).project(camera);
			if (point.z > 1) continue;
			const sx = ((point.x + 1) / 2) * width;
			const top = ((1 - point.y) / 2) * height;
			// The hull below the deck shows too: span down to its base.
			point.set(at.x, at.y - FREEBOARD - DRAFT, at.z).project(camera);
			const bottom = ((1 - point.y) / 2) * height;
			const reach = Math.max((0.95 * focal) / distance, 6);
			// The deck is a hexagon flattened on screen by the view's pitch.
			const flat = reach * Math.max(Math.abs(at.y - camera.position.y) / distance, 0.25);
			const dy = clientY < top ? top - clientY : Math.max(clientY - bottom, 0);
			const off = Math.hypot((clientX - sx) / reach, dy / flat);
			if (off <= 1.1 && distance < bestDistance) {
				best = i;
				bestDistance = distance;
			}
		}
		return best;
	};

	/** The free slot on the raft's edge that is most enclosed, nearest `from` among those: the raft grows round. */
	const nearestSlot = (from: THREE.Vector3) => {
		let best: { q: number; r: number } | null = null;
		let bestScore = Infinity;
		const around = (q: number, r: number) =>
			SIDES.filter(([dq, dr]) => taken.has(`${q + dq},${r + dr}`)).length;
		for (const key of taken) {
			const [q, r] = key.split(",").map(Number) as [number, number];
			for (const [dq, dr] of SIDES) {
				const [nq, nr] = [q + dq, r + dr];
				if (taken.has(`${nq},${nr}`) || closed.has(`${nq},${nr}`)) continue;
				const s = slotAt(nq, nr);
				const score = Math.hypot(s.x - from.x, s.z - from.z) - ENCLOSED * around(nq, nr);
				if (score < bestScore) {
					bestScore = score;
					best = { q: nq, r: nr };
				}
			}
		}
		return best;
	};

	/** Berths with a platform actually moored in them, not ones only spoken for. */
	// Asked for many times a frame, and the same until the raft changes (`stamp`): gone through once for each stamp. Each is given where it lies too.
	let mooredNow: { q: number; r: number; x: number; z: number; i: number }[] = [];
	let mooredAt = -1;
	const settled = (): readonly { q: number; r: number; x: number; z: number; i: number }[] => {
		if (mooredAt === stamp) return mooredNow;
		mooredAt = stamp;
		mooredNow = [];
		for (const [i, slot] of berth) if (state.get(i) === "moored") mooredNow.push({ q: slot.q, r: slot.r, ...slotAt(slot.q, slot.r), i });
		return mooredNow;
	};
	// Asked for many times a frame, and the same until the raft changes (`stamp`): worked out once for each stamp.
	let bounded: { readonly x: number; readonly z: number; readonly radius: number; stamp: number } | null = null;
	const bounds = (): { readonly x: number; readonly z: number; readonly radius: number } => {
		const box = options.around?.() ?? null;
		if (bounded?.stamp === stamp && !box) return bounded;
		// Each deck's middle stands for the deck, a deck's corner radius round it; the kit's box by its four corners.
		const slots = settled().map(({ q, r }) => slotAt(q, r));
		const corners = box ? [{ x: box[0], z: box[1] }, { x: box[2], z: box[1] }, { x: box[0], z: box[3] }, { x: box[2], z: box[3] }] : [];
		const all = [...slots, ...corners];
		if (!all.length) {
			bounded = { x: origin.x, z: origin.z, radius: 1, stamp };
			return bounded;
		}
		const x = all.reduce((sum, p) => sum + p.x, 0) / all.length;
		const z = all.reduce((sum, p) => sum + p.z, 0) / all.length;
		const radius = Math.max(...slots.map((p) => Math.hypot(p.x - x, p.z - z) + 1), ...corners.map((p) => Math.hypot(p.x - x, p.z - z) + 0.2));
		bounded = { x, z, radius, stamp };
		return bounded;
	};

	/** The way for a tow from where it is to just off its berth, over free water: no deck, and no berth another platform is coming to, is crossed. */
	const chart = (i: number, at: Vec, to: Vec): Vec[] => {
		const own = berth.get(i);
		if (Math.hypot(to.x - at.x, to.z - at.z) <= BERTH + 0.05) return [];
		const others = [...taken].filter((key) => !own || key !== `${own.q},${own.r}`);
		const solid = others.map((key) => {
			const [q, r] = key.split(",").map(Number) as [number, number];
			return slotAt(q, r);
		});
		const free = new Set(others);
		const path = lane(origin, (q, r) => free.has(`${q},${r}`), at, to, solid, 1.7);
		if (!path) {
			// Walled in: come at it from open water the old way.
			const b = bounds();
			const [dx, dz] = [to.x - b.x, to.z - b.z];
			const d = Math.hypot(dx, dz) || 1;
			return route(at, { x: to.x + (dx / d) * BERTH, z: to.z + (dz / d) * BERTH });
		}
		// It comes alongside just off the berth, on the side it arrives from, and slides in from there.
		const before = path[path.length - 2] ?? at;
		const [dx, dz] = [before.x - to.x, before.z - to.z];
		const d = Math.hypot(dx, dz) || 1;
		path[path.length - 1] = { x: to.x + (dx / d) * Math.min(BERTH, d), z: to.z + (dz / d) * Math.min(BERTH, d) };
		return path;
	};
	/** The nearest free berth within reach of a hauled platform, its own or another; null if none is near. */
	const dropTarget = (i: number, far = 1) => {
		const tow = tows.get(i);
		const own = berth.get(i);
		if (!tow || !own) return null;
		// A berth is only slid into over open water: one with a deck lying across the way in is not offered.
		const decks = settled().map(({ q, r }) => slotAt(q, r));
		const open = (to: Vec) => {
			const far = Math.hypot(to.x - tow.at.x, to.z - tow.at.z);
			for (let k = 1; k * 0.3 < far - 1; k++) {
				const [x, z] = [tow.at.x + ((to.x - tow.at.x) * k * 0.3) / far, tow.at.z + ((to.z - tow.at.z) * k * 0.3) / far];
				if (decks.some((deck) => Math.hypot(deck.x - x, deck.z - z) < 1.45)) return false;
			}
			return true;
		};
		let best = { ...own, ...slotAt(own.q, own.r), own: true };
		let bestD = open(best) ? Math.hypot(best.x - tow.at.x, best.z - tow.at.z) : Infinity;
		const seen = new Set<string>();
		for (const { q, r } of settled()) {
			for (const [dq, dr] of SIDES) {
				const [nq, nr] = [q + dq, r + dr];
				const key = `${nq},${nr}`;
				if (taken.has(key) || closed.has(key) || seen.has(key)) continue;
				seen.add(key);
				const slot = slotAt(nq, nr);
				const d = Math.hypot(slot.x - tow.at.x, slot.z - tow.at.z);
				if (d < bestD && open(slot)) {
					bestD = d;
					best = { q: nq, r: nr, ...slot, own: false };
				}
			}
		}
		return bestD > REACH * far ? null : { ...best, d: bestD };
	};

	/**
	 * How far the swell lifts the deck of a moored deck whose middle is at `cx`, `cz`, at a point of it, as decks are
	 * drawn: the swell under its middle, and its tilt across to the point.
	 */
	const deckLiftAt = (cx: number, cz: number, x: number, z: number) => {
		const calm = options.calm();
		const chop = roughOf(calm);
		const h = (px: number, pz: number) => calm * swell(px, pz, time, chop);
		const e = 0.02;
		const [gx, gz] = [(h(cx + e, cz) - h(cx - e, cz)) / (2 * e), (h(cx, cz + e) - h(cx, cz - e)) / (2 * e)];
		return h(cx, cz) + deckLeanOf(calm) * (gx * (x - cx) + gz * (z - cz));
	};
	return {
		total,
		/** Takes every pontoon off the water and unlocks it: the scene is going to another raft. */
		reset() {
			for (const i of pontoons) {
				for (const j of both(i)) timing.setXY(j, NEVER, NEVER);
				shape.setX(i, 0);
			}
			timing.needsUpdate = shape.needsUpdate = true;
		},
		moored: () => settled().length,
		/** Moored pontoons, oldest first. */
		list: () => order as readonly number[],
		berths: (): Berth[] =>
			order.map((i) => {
				const slot = berth.get(i) ?? { q: 0, r: 0 };
				return [i, slot.q, slot.r, kinds.getX(i)] as const;
			}),
		state: (i: number) => state.get(i),
		kind: (i: number) => kinds.getX(i),
		setKind,
		hasBuilding: (i: number) => building.has(i),
		showBuilding,
		/** People a pontoon's building houses, by its height; 0 without one. */
		residents: (i: number) => {
			const b = building.get(i);
			return b === undefined ? 0 : 2 + Math.round(shape.getY(b) * 3);
		},
		/** Centre of the raft's slots and the reach of its farthest deck edge from it. */
		bounds,
		/** Call each frame with the scene's time and progress, before `frame()`. */
		tick(now: number, progress: number) {
			time = now;
			for (const [i, { from, to, start }] of shoves) {
				const u = smoothstep(0, 1, (now - start) / SHOVE);
				setHome(i, { x: from.x + (to.x - from.x) * u, z: from.z + (to.z - from.z) * u });
				if (u >= 1) shoves.delete(i);
			}
			for (const [i, tow] of tows) {
				let left = tow.held ? 0 : TOW_SPEED * Math.min(now - tow.last, 0.1);
				tow.last = now;
				if (tow.held) continue;
				// The raft has changed since the way was worked out: work it out again from here.
				if (tow.stamp !== stamp) {
					tow.stamp = stamp;
					tow.path = chart(i, tow.at, tow.to);
				}
				while (left > 0 && tow.path.length) {
					const next = tow.path[0] as Vec;
					const [dx, dz] = [next.x - tow.at.x, next.z - tow.at.z];
					const d = Math.hypot(dx, dz);
					if (d > 1e-4) tow.heading = { x: dx / d, z: dz / d };
					if (d <= left) {
						tow.at = next;
						tow.path.shift();
						left -= d;
					} else {
						tow.at = { x: tow.at.x + (dx / d) * left, z: tow.at.z + (dz / d) * left };
						left = 0;
					}
				}
				setHome(i, { x: tow.at.x / SPREAD, z: tow.at.z / SPREAD });
				makeWay(tow.at.x, tow.at.z, 2.5, now, i);
				if (!tow.path.length) {
					// Alongside: let go of the line and slide into the berth.
					tows.delete(i);
					aim(i, tow.to);
					state.set(i, "gliding");
					glides.set(i, { start: now, length: 1.6, docked: false, from: tow.at, to: tow.to });
				}
			}
			if (!glides.size && !leaving.size) return;
			for (const [i, glide] of glides) {
				const e = clamp((now - glide.start) / glide.length);
				const travel = 0.07 * smoothstep(0, 1, e / TRAVEL);
				const rise = e < TRAVEL ? travel : 0.07 + 0.13 * smoothstep(TRAVEL, 1, e);
				const done = e >= 1;
				timing.setX(i, done ? -1 : progress - travel);
				const b = building.get(i);
				if (b !== undefined) timing.setX(b, done ? -1 : progress - rise);
				if (e >= TRAVEL && !glide.docked) {
					glide.docked = true;
					options.onDock?.(i);
				}
				if (done) {
					glides.delete(i);
					state.set(i, "moored");
					stamp++;
					options.onMoored?.(i);
				}
			}
			for (const [i, start] of leaving) {
				const e = clamp((now - start) / GLIDE);
				const u = 1 - smoothstep(0, 1, e);
				timing.setX(i, e >= 1 ? NEVER : progress - 0.07 * u);
				const b = building.get(i);
				if (b !== undefined) timing.setX(b, e >= 1 ? NEVER : progress - 0.2 * u);
				if (e >= 1) {
					leaving.delete(i);
					state.set(i, "adrift");
				}
			}
			timing.needsUpdate = true;
		},
		pick,
		/** Open berths on the raft's edge: where a pontoon can be towed to. */
		openBerths() {
			const open = new Map<string, { q: number; r: number; x: number; z: number }>();
			for (const { q, r } of settled()) {
				for (const [dq, dr] of SIDES) {
					const [nq, nr] = [q + dq, r + dr];
					const k = `${nq},${nr}`;
					if (!taken.has(k) && !closed.has(k) && !open.has(k)) open.set(k, { q: nq, r: nr, ...slotAt(nq, nr) });
				}
			}
			return [...open.values()];
		},
		/** The open berth under a screen point, if any. */
		pickBerth(clientX: number, clientY: number, width: number, height: number) {
			const focal = height / 2 / Math.tan((camera.fov * Math.PI) / 360);
			let best: { q: number; r: number } | null = null;
			let bestOff = 1.15;
			for (const slot of this.openBerths()) {
				point.set(slot.x, 0.1, slot.z);
				const distance = point.distanceTo(camera.position);
				const down = Math.max(Math.abs(camera.position.y) / distance, 0.25);
				point.project(camera);
				if (point.z > 1) continue;
				const reach = Math.max((0.95 * focal) / distance, 8);
				const off = Math.hypot((clientX - ((point.x + 1) / 2) * width) / reach, (clientY - ((1 - point.y) / 2) * height) / (reach * down));
				if (off < bestOff) {
					bestOff = off;
					best = { q: slot.q, r: slot.r };
				}
			}
			return best;
		},
		/** Where a pontoon is on the water now: adrift, under tow or moored. */
		afloat(i: number) {
			const tow = tows.get(i);
			if (tow) return tow.at;
			const glide = glides.get(i);
			if (!glide) {
				const at = where(i);
				return { x: at.x, z: at.z };
			}
			const e = clamp((time - glide.start) / glide.length);
			const lock = smoothstep(0, 1, smoothstep(0, 1, e / TRAVEL));
			return { x: glide.from.x + (glide.to.x - glide.from.x) * lock, z: glide.from.z + (glide.to.z - glide.from.z) * lock };
		},
		/** Which way a pontoon under tow is heading, as a unit vector; null if it isn't. */
		heading: (i: number) => (tows.get(i)?.held ? null : (tows.get(i)?.heading ?? null)),
		/** Whether a pontoon with a berth is still waiting for its tug; and the tug taking up the tow. */
		waiting: (i: number) => tows.get(i)?.held ?? false,
		go(i: number) {
			const tow = tows.get(i);
			if (!tow) return;
			tow.held = false;
			tow.last = time;
			tow.stamp = stamp;
			tow.path = chart(i, tow.at, tow.to);
		},
		/** Stops a platform under tow where it is, to wait for a line again. */
		hold(i: number) {
			const tow = tows.get(i);
			if (tow) tow.held = true;
		},
		/** The point `by` metres further along a tow's way: where its tug should be. Null if it isn't under way. */
		ahead(i: number, by: number): Vec | null {
			const tow = tows.get(i);
			if (!tow || tow.held) return null;
			let from = tow.at;
			let left = by;
			for (const next of tow.path) {
				const d = Math.hypot(next.x - from.x, next.z - from.z);
				if (d >= left) return { x: from.x + ((next.x - from.x) / (d || 1)) * left, z: from.z + ((next.z - from.z) / (d || 1)) * left };
				left -= d;
				from = next;
			}
			return { x: from.x + tow.heading.x * left, z: from.z + tow.heading.z * left };
		},
		/** Metres a tow still has to go before it lets go and slides in; 0 if it isn't under way. */
		remaining(i: number) {
			const tow = tows.get(i);
			if (!tow || tow.held) return 0;
			let from = tow.at;
			let sum = 0;
			for (const next of tow.path) {
				sum += Math.hypot(next.x - from.x, next.z - from.z);
				from = next;
			}
			return sum;
		},
		/** Every platform on the water with a berth to go to: where it is and whether it is waiting for a line. */
		tows: () => [...tows].map(([i, tow]) => ({ i, x: tow.at.x, z: tow.at.z, held: tow.held })),
		/** Where the middle of a cell of the raft's grid is; the cell a pontoon is berthed in; the moored pontoon in a cell (-1 if none); the cell a point is in. */
		slot: (q: number, r: number) => slotAt(q, r),
		cell: (i: number) => berth.get(i),
		at: (q: number, r: number) => {
			for (const [i, slot] of berth) if (slot.q === q && slot.r === r && state.get(i) === "moored") return i;
			return -1;
		},
		/** Whether no platform has a berth in a cell, nor is on its way to one there. */
		free: (q: number, r: number) => !taken.has(`${q},${r}`),
		/** Shuts a cell to platforms (`on`), or opens it again: a dome stands there. */
		close(q: number, r: number, on: boolean) {
			if (on) closed.add(`${q},${r}`);
			else closed.delete(`${q},${r}`);
		},
		cellAt: (x: number, z: number) => {
			const r = Math.round((z - origin.z) / 1.5);
			const q = Math.round((x - origin.x) / SQRT3 - r / 2);
			// The rounding is right but for near a corner: the nearest of the cell and its neighbours is the one.
			let best = { q, r };
			let d = Infinity;
			for (const [dq, dr] of [[0, 0], ...SIDES]) {
				const at = slotAt(q + (dq as number), r + (dr as number));
				const far = Math.hypot(at.x - x, at.z - z);
				if (far < d) [best, d] = [{ q: q + (dq as number), r: r + (dr as number) }, far];
			}
			return best;
		},
		/** The centres of the moored decks. */
		decks: () => settled().map(({ q, r }) => slotAt(q, r)),
		/** Where a platform's berth is, whether it has reached it yet or not. */
		berthOf(i: number) {
			const slot = berth.get(i);
			return slot ? slotAt(slot.q, slot.r) : null;
		},
		/** Changes whenever the raft does: a way worked out under another stamp may be stale. */
		stamp: () => stamp,
		/** A boat's way from one point on the water to another: between the decks where there is room, round them where there isn't. */
		lane(from: Vec, to: Vec): Vec[] {
			const slots = settled();
			const full = new Set(slots.map(({ q, r }) => `${q},${r}`));
			const path = lane(
				origin,
				(q, r) => full.has(`${q},${r}`),
				from,
				to,
				slots.map(({ q, r }) => slotAt(q, r)),
				1.5,
			);
			return path ?? route(from, to);
		},
		/** Takes a platform that has not been moored off the water and frees its berth: an order cancelled. False if it is past stopping. */
		scrap(i: number) {
			const slot = berth.get(i);
			if (!tows.has(i) || !slot || state.get(i) !== "towed") return false;
			tows.delete(i);
			taken.delete(`${slot.q},${slot.r}`);
			berth.delete(i);
			const n = order.indexOf(i);
			if (n >= 0) order.splice(n, 1);
			state.set(i, "gone");
			for (const j of both(i)) timing.setXY(j, NEVER, NEVER);
			timing.needsUpdate = true;
			shape.setX(i, 0);
			shape.needsUpdate = true;
			pool.push(i);
			stamp++;
			return true;
		},
		dropTarget,
		route,
		/** Loose pontoons within `room` of a point drift aside. */
		makeWay: (x: number, z: number, room: number, except = -1) => makeWay(x, z, room, time, except),
		/** Has the tug tow pontoon `i` round to the open berth `q`, `r`; false if it can't. */
		moorAt(i: number, q: number, r: number) {
			if (state.get(i) !== "adrift" || taken.has(`${q},${r}`) || closed.has(`${q},${r}`)) return false;
			const from = where(i);
			const to = slotAt(q, r);
			const at = { x: from.x, z: from.z };
			stamp++;
			taken.add(`${q},${r}`);
			berth.set(i, { q, r });
			order.push(i);
			shoves.delete(i);
			state.set(i, "towed");
			// It waits where it is until a tug has its line on it.
			// Its way round is worked out when the line goes on: the raft may have grown by then.
			tows.set(i, { path: [], at, heading: { x: 0, z: 0 }, to, last: time, held: true, stamp });
			shoveFrom(to, time);
			return true;
		},
		/** The moored pontoons on the six sides of moored pontoon `i`. */
		/** What lies across each of deck `i`'s six edges, edge n facing n × 60° from +x toward +z: a moored pontoon, or -1 for water. */
		beside(i: number) {
			const slot = berth.get(i);
			if (!slot) return [-1, -1, -1, -1, -1, -1];
			const EDGES = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const;
			return EDGES.map(([dq, dr]) => {
				for (const [j, other] of berth) if (j !== i && state.get(j) === "moored" && other.q === slot.q + dq && other.r === slot.r + dr) return j;
				return -1;
			});
		},
		around(i: number) {
			const slot = berth.get(i);
			if (!slot) return [];
			const found: number[] = [];
			for (const [j, other] of berth) {
				if (j === i || state.get(j) !== "moored") continue;
				if (SIDES.some(([dq, dr]) => other.q === slot.q + dq && other.r === slot.r + dr)) found.push(j);
			}
			return found;
		},
		/** A point on the water moved clear of every moored deck: boats go round platforms, never through. */
		clearOfDecks(x: number, z: number, room = 1.45) {
			const decks = settled();
			for (let pass = 0; pass < 3; pass++) {
				for (let n = 0; n < decks.length; n++) {
					const slot = decks[n] as (typeof decks)[number];
					const dx = x - slot.x;
					const dz = z - slot.z;
					if (Math.abs(dx) >= room || Math.abs(dz) >= room) continue;
					const d = Math.hypot(dx, dz);
					if (d >= room) continue;
					x = slot.x + (d > 1e-3 ? dx / d : 1) * room;
					z = slot.z + (d > 1e-3 ? dz / d : 0) * room;
				}
			}
			return { x, z };
		},
		/** How high the water stands at a point just now: decks ride the long swell, loose things the chop too. */
		heightAt: (x: number, z: number, chop: number) => options.calm() * swell(x, z, time, chop),
		/** How fast the water at a point is gathering speed upward just now (m/s²; below zero as a crest falls away under it). */
		lurchAt: (x: number, z: number, chop: number) => options.calm() * lurch(x, z, time, chop),
		/** Which way the water slopes at a point, rise over run along x and z: what something riding it is tilted to. */
		slopeAt(x: number, z: number, chop: number) {
			const e = 0.02;
			const h = (px: number, pz: number) => options.calm() * swell(px, pz, time, chop);
			return { x: (h(x + e, z) - h(x - e, z)) / (2 * e), z: (h(x, z + e) - h(x, z - e)) / (2 * e) };
		},
		/** How much of the chop a moored deck rides just now (none on an ordinary sea, all of it in a storm's). */
		deckChop: () => roughOf(options.calm()),
		deckLiftAt,
		/**
		 * How far the swell lifts a deck's surface at a point, as the deck is drawn: the swell under the deck's middle,
		 * and the deck's tilt across to the point (a seventh of the water's slope, more in a storm's sea). Whoever stands
		 * on a deck stands on this, so the deck does not rise and fall through them.
		 */
		deckLift(x: number, z: number) {
			let [cx, cz, best] = [x, z, Infinity];
			for (const [i, slot] of berth) {
				if (state.get(i) !== "moored") continue;
				const at = slotAt(slot.q, slot.r);
				const d = Math.hypot(at.x - x, at.z - z);
				if (d < best) [cx, cz, best] = [at.x, at.z, d];
			}
			return deckLiftAt(cx, cz, x, z);
		},
		/** The moored deck whose centre is nearest a point, and how far off it is. */
		nearestDeck(x: number, z: number) {
			const decks = settled();
			let best = null as (typeof decks)[number] | null;
			let least = Infinity;
			for (let n = 0; n < decks.length; n++) {
				const at = decks[n] as (typeof decks)[number];
				const d = Math.hypot(at.x - x, at.z - z);
				if (d < least) {
					best = at;
					least = d;
				}
			}
			return best ? { i: best.i, d: least, x: best.x, z: best.z } : { i: -1, d: Infinity, x: 0, z: 0 };
		},
		/** The nearest platform waiting for a tow within `reach` of a point, or -1. */
		waitingNear(x: number, z: number, reach: number) {
			let best = -1;
			let bestD = reach;
			for (const [i, tow] of tows) {
				const d = Math.hypot(tow.at.x - x, tow.at.z - z);
				if (tow.held && d < bestD) {
					bestD = d;
					best = i;
				}
			}
			return best;
		},
		/** Drags a waiting platform to a point: a tug with a line on it, steered by hand. */
		haul(i: number, x: number, z: number) {
			const tow = tows.get(i);
			if (!tow?.held) return;
			tow.at = { x, z };
			setHome(i, { x: x / SPREAD, z: z / SPREAD });
			makeWay(x, z, 2.2, time, i);
		},
		/** Lets a hauled platform go: it slides into the nearest free berth within reach, its own or another. False if none is near. */
		drop(i: number, far = 1) {
			const tow = tows.get(i);
			const own = berth.get(i);
			const best = dropTarget(i, far);
			if (!tow || !own || !best) return false;
			stamp++;
			taken.delete(`${own.q},${own.r}`);
			taken.add(`${best.q},${best.r}`);
			berth.set(i, { q: best.q, r: best.r });
			tows.delete(i);
			aim(i, best);
			state.set(i, "gliding");
			glides.set(i, { start: time, length: 1.8, docked: false, from: tow.at, to: { x: best.x, z: best.z } });
			return true;
		},
		/** Berths spoken for by a platform still on its way. */
		pending() {
			return [...berth].filter(([i]) => state.get(i) !== "moored").map(([, slot]) => slotAt(slot.q, slot.r));
		},
		/** How wide pontoon `i`'s own float is drawn: a full deck, a causeway's small float, or nothing under a pier. */
		setGirth(i: number, radius: number) {
			shape.setX(i, radius);
			shape.needsUpdate = true;
		},
		/** How many platforms the yard can still build. */
		stock: () => pool.length,
		/** Floats a newly built pontoon at a point on the water; returns it, or -1 if there are none left to build. */
		launch(at: { x: number; z: number }) {
			const i = pool.pop();
			if (i === undefined) return -1;
			revive(i);
			const out = clearOf(at.x, at.z);
			setHome(i, { x: out.x / SPREAD, z: out.z / SPREAD });
			for (const j of both(i)) timing.setX(j, NEVER);
			timing.needsUpdate = true;
			setKind(i, KIND.plain);
			state.set(i, "adrift");
			return i;
		},
		/** Lets the newest platform go; returns it, or -1 if only the first ones are left. */
		castOff() {
			const i = order[order.length - 1];
			if (i === undefined || order.length <= keep || state.get(i) !== "moored") return -1;
			order.pop();
			const slot = berth.get(i);
			if (!slot) return -1;
			// It drifts off to open water past the raft's edge, not back under it.
			const at = slotAt(slot.q, slot.r);
			const b = bounds();
			const [dx, dz] = [at.x - b.x, at.z - b.z];
			const d = Math.hypot(dx, dz) || 1;
			setHome(i, { x: (b.x + (dx / d) * (b.radius + 5)) / SPREAD, z: (b.z + (dz / d) * (b.radius + 5)) / SPREAD });
			aim(i, at);
			stamp++;
			taken.delete(`${slot.q},${slot.r}`);
			berth.delete(i);
			state.set(i, "leaving");
			leaving.set(i, time);
			return i;
		},
		/** Where moored pontoon `i` sits on the water. */
		spot(i: number) {
			const slot = berth.get(i) ?? { q: 0, r: 0 };
			return slotAt(slot.q, slot.r);
		},
		/** Where pontoon `i` is on a canvas of the given size, in its pixels. */
		screen(i: number, width: number, height: number) {
			const at = where(i);
			point.set(at.x, at.y + roof(i), at.z).project(camera);
			return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
		},
	};
};

export type Raft = ReturnType<typeof createRaft>;
