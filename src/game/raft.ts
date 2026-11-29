/**
 * The player's raft: tap a pontoon adrift and it glides in and moors to the platform.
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
const NEAR = 0.68;
/** How many metres of distance one more neighbour is worth when choosing where a pontoon moors. */
const ENCLOSED = 8;
const GLIDE = 2.8;
/** Share of the glide spent travelling; the building rises over the rest. */
const TRAVEL = 0.7;
const NEVER = 2;
const SIDES = [
	[1, 0],
	[1, -1],
	[0, -1],
	[-1, 0],
	[-1, 1],
	[0, 1],
] as const;

type State = "adrift" | "gliding" | "moored" | "gone";
interface Vec {
	x: number;
	z: number;
}

/** The lab's `swell()` height at calm 1, full chop: where a loose pontoon's deck sits. */
const swell = (x: number, z: number, t: number) => {
	const train = (dx: number, dz: number, length: number, a: number, speed: number) => {
		const l = Math.hypot(dx, dz);
		return a * Math.sin(((2 * Math.PI) / length) * ((dx / l) * x + (dz / l) * z) - speed * t);
	};
	return train(1, 0.35, 46, 0.5, 0.52) + train(0.8, -0.6, 24, 0.22, 0.78) + train(-0.2, 1, 13, 0.085, 1.1);
};

/** Call after one `scene.frame()`, so the camera is where the opening shot puts it. */
export const createRaft = (scene: TessellateScene) => {
	const { camera, plan, cells } = scene;
	const origin = { x: camera.position.x * NEAR, z: camera.position.z * NEAR };
	const slotAt = (q: number, r: number) => ({ x: origin.x + SQRT3 * (q + r / 2), z: origin.z + 1.5 * r });
	const timing = cells.getAttribute("aTiming") as THREE.InstancedBufferAttribute;
	const seed = cells.getAttribute("aSeed") as THREE.InstancedBufferAttribute;
	const shape = cells.getAttribute("aShape") as THREE.InstancedBufferAttribute;
	const homes = cells.getAttribute("aHome") as THREE.InstancedBufferAttribute;

	/** Pontoon instance → its building instance, which plan.ts places right after it. */
	const building = new Map<number, number>();
	const pontoons: number[] = [];
	for (let i = 0; i < plan.count; i++) {
		if (plan.kind[i] === KIND.building) continue;
		pontoons.push(i);
		if (plan.kind[i + 1] === KIND.building) building.set(i, i + 1);
	}

	const state = new Map<number, State>();
	const glides = new Map<number, number>();
	/** Pontoon → its shove: where its drift centre started and ends, and when. */
	const shoves = new Map<number, { from: Vec; to: Vec; start: number }>();
	const taken = new Set<string>();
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

	for (const i of pontoons) {
		for (const j of both(i)) timing.setY(j, NEVER);
		const h = home(i);
		if ((plan.timing[i * 2] ?? 0) < 0) {
			// The lab's first cell, already locked: the raft starts with it.
			state.set(i, "moored");
			taken.add("0,0");
			aim(i, slotAt(0, 0));
		} else if (Math.hypot(h.x * SPREAD - origin.x, h.z * SPREAD - origin.z) < CLEAR) {
			state.set(i, "gone");
			for (const j of both(i)) shape.setX(j, 0);
		} else {
			state.set(i, "adrift");
			for (const j of both(i)) timing.setX(j, NEVER);
		}
	}
	timing.needsUpdate = shape.needsUpdate = true;

	const total = [...state.values()].filter((s) => s !== "gone").length;
	let time = 0;

	/** Where pontoon `i` floats now: the lab's drift, worked out on the CPU. */
	const afloat = (i: number) => {
		const h = home(i);
		const rx = plan.rand[i * 4] ?? 0;
		const ry = plan.rand[i * 4 + 1] ?? 0;
		const x = h.x * SPREAD + (rx - 0.5) * 0.9 + 0.32 * Math.sin(time * 0.21 + rx * 40);
		const z = h.z * SPREAD + (ry - 0.5) * 0.9 + 0.32 * Math.cos(time * 0.17 + ry * 40);
		return new THREE.Vector3(x, swell(x, z, time) + FREEBOARD, z);
	};

	const point = new THREE.Vector3();
	/** The pontoon adrift under a screen point, nearest the camera if several overlap. */
	const pick = (clientX: number, clientY: number, width: number, height: number) => {
		const focal = height / 2 / Math.tan((camera.fov * Math.PI) / 360);
		let best = -1;
		let bestDistance = Infinity;
		for (const i of pontoons) {
			if (state.get(i) !== "adrift") continue;
			const at = afloat(i);
			const distance = at.distanceTo(camera.position);
			point.copy(at).project(camera);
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
				if (taken.has(`${nq},${nr}`)) continue;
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

	const moor = (i: number) => {
		const slot = nearestSlot(afloat(i));
		if (!slot) return false;
		taken.add(`${slot.q},${slot.r}`);
		const to = slotAt(slot.q, slot.r);
		aim(i, to);
		state.set(i, "gliding");
		glides.set(i, time);
		shoveFrom(to);
		return true;
	};

	/** Loose pontoons in the way of a new slot drift aside, by moving the centre they drift around. */
	const shoveFrom = (slot: Vec) => {
		for (const i of pontoons) {
			if (state.get(i) !== "adrift") continue;
			const h = shoves.get(i)?.to ?? home(i);
			const [dx, dz] = [h.x * SPREAD - slot.x, h.z * SPREAD - slot.z];
			const d = Math.hypot(dx, dz);
			if (d >= ROOM) continue;
			const [ux, uz] = d > 1e-3 ? [dx / d, dz / d] : [1, 0];
			const to = { x: (slot.x + ux * ROOM) / SPREAD, z: (slot.z + uz * ROOM) / SPREAD };
			shoves.set(i, { from: home(i), to, start: time });
		}
	};

	return {
		total,
		moored: () => taken.size,
		/** Centre of the raft's slots and the reach of its farthest deck edge from it. */
		bounds: () => {
			const slots = [...taken].map((key) => {
				const [q, r] = key.split(",").map(Number) as [number, number];
				return slotAt(q, r);
			});
			const x = slots.reduce((sum, p) => sum + p.x, 0) / slots.length;
			const z = slots.reduce((sum, p) => sum + p.z, 0) / slots.length;
			const radius = Math.max(...slots.map((p) => Math.hypot(p.x - x, p.z - z))) + 1;
			return { x, z, radius };
		},
		/** Call each frame with the scene's time and progress, before `frame()`. */
		tick(now: number, progress: number) {
			time = now;
			for (const [i, { from, to, start }] of shoves) {
				const u = smoothstep(0, 1, (now - start) / SHOVE);
				setHome(i, { x: from.x + (to.x - from.x) * u, z: from.z + (to.z - from.z) * u });
				if (u >= 1) shoves.delete(i);
			}
			if (!glides.size) return;
			for (const [i, start] of glides) {
				const e = clamp((now - start) / GLIDE);
				const travel = 0.07 * smoothstep(0, 1, e / TRAVEL);
				const rise = e < TRAVEL ? travel : 0.07 + 0.13 * smoothstep(TRAVEL, 1, e);
				const done = e >= 1;
				timing.setX(i, done ? -1 : progress - travel);
				const b = building.get(i);
				if (b !== undefined) timing.setX(b, done ? -1 : progress - rise);
				if (done) {
					glides.delete(i);
					state.set(i, "moored");
				}
			}
			timing.needsUpdate = true;
		},
		/** Moors whatever pontoon is under the point; true if one was. */
		tap(clientX: number, clientY: number, width: number, height: number) {
			const i = pick(clientX, clientY, width, height);
			return i >= 0 && moor(i);
		},
		/** Whether a pontoon adrift is under the point. */
		over: (clientX: number, clientY: number, width: number, height: number) =>
			pick(clientX, clientY, width, height) >= 0,
	};
};
