/**
 * What lives on the land. By day there is nothing to see. At dusk they stand at the tree line and watch; at night they
 * come for anyone ashore. They keep to the land: they will not enter the water and cannot reach a deck or a boat,
 * which is why the town floats. Everything here is in the world's own metres.
 */
import type * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { createLurker } from "./props";
import { FRAGMENT, STILL } from "./shapes";
import { DAWN, DUSK, NIGHT, stepsOf } from "./world";

/**
 * How many there are; world units a second they move when they hunt and when they only follow along the shore (a
 * colonist walks at 0.66 and runs at 1.25, so a run gets away and a walk does not); how near is a blow (they stand 0.33
 * tall: an arm's length); how near they will stand at first; how far off they notice anybody; seconds before they
 * start to hunt, seconds the shore is left alone after a blow, and seconds they hang back when the light they were
 * held at goes out. Driven off or sent back by the day, they run for the trees at `flee` times their pace, and are gone
 * once they are `lost` from the eye (and have run at least `off` seconds), or after `away` seconds however near. All in
 * world units: a person is 0.14 tall.
 */
export const LURKERS = { count: 5, pace: 0.75, drift: 0.32, hit: 0.2, apart: 2.4, sight: 45, rise: 2.5, rest: 8, daze: 1.5, crowd: 0.26, flee: 1.6, off: 2.5, lost: 14, away: 10 } as const;
/** The least land under them: they stop where the sand goes under the water. */
const DRY = 0.06;

export type Light = "day" | "dusk" | "night";
/** The part of the day's turn that is dusk, and that is night. */
export const lightOf = (cycle: number): Light => {
	const c = ((cycle % 1) + 1) % 1;
	return c >= DUSK && c < NIGHT ? "dusk" : c >= NIGHT && c < DAWN ? "night" : "day";
};

interface Options {
	ground: (x: number, z: number) => number | null;
	solid: (x: number, z: number) => boolean;
	treeLine: (x: number, z: number, reach: number) => { x: number; z: number; d: number }[];
}

export const createLurkers = (scene: TessellateScene, { ground, solid, treeLine }: Options) => {
	const skin = scene.shader(STILL, FRAGMENT);
	const made = Array.from({ length: LURKERS.count }, () => {
		const lurker = createLurker(skin);
		lurker.group.visible = false;
		scene.adopt(lurker.group as THREE.Object3D);
		return { ...lurker, x: 0, z: 0, out: false, since: 0, held: false, dazed: 0, state: "hidden" as "hidden" | "watching" | "stalking" | "chasing" | "fleeing", facing: 0 };
	});
	const slid = { x: 0, z: 0 };
	let time = 0;
	let rest = 0;
	/** Where somebody last came ashore: they wait for them there the next night. */
	let landing: { x: number; z: number } | null = null;
	const dry = (x: number, z: number) => {
		const h = ground(x, z);
		return h !== null && h >= DRY && !solid(x, z);
	};
	/** Stands them at the tree line nearest a point, no nearer than `apart` to it and a little apart from each other. */
	const place = (x: number, z: number, apart: number) => {
		const spots: { x: number; z: number }[] = [];
		const fits = (p: { x: number; z: number }) => dry(p.x, p.z) && Math.hypot(p.x - x, p.z - z) >= apart && spots.every((q) => Math.hypot(p.x - q.x, p.z - q.z) > 0.7);
		for (const tree of treeLine(x, z, LURKERS.sight)) {
			if (spots.length >= made.length) break;
			const p = { x: tree.x + 0.4, z: tree.z + 0.3 };
			if (fits(p)) spots.push(p);
		}
		// No trees near: wherever there is dry land round about, the higher the better.
		for (let ring = 0; ring < 4 && spots.length < made.length; ring++) {
			for (let k = 0; k < 10 && spots.length < made.length; k++) {
				const a = k * 0.628 + ring * 0.31;
				const p = { x: x + (apart + 0.4 + ring * 1.5) * Math.cos(a), z: z + (apart + 0.4 + ring * 1.5) * Math.sin(a) };
				if (fits(p) && (ground(p.x, p.z) ?? 0) > 0.3) spots.push(p);
			}
		}
		made.forEach((lurker, n) => {
			const spot = spots[n];
			lurker.out = spot !== undefined;
			if (spot) Object.assign(lurker, { x: spot.x, z: spot.z, since: time, state: "watching", held: false, dazed: 0 });
		});
		return spots.length;
	};
	/** Whether one that has been running off long enough is gone: out of sight of the eye, or run off long enough however near it is. */
	const gone = (lurker: (typeof made)[number]) => {
		const ran = time - lurker.since;
		if (ran < LURKERS.off) return false;
		// The eye is in the town's frame, which is the world's moved by however far the town has drifted.
		const eye = (scene as Partial<TessellateScene>).camera?.position;
		return ran > LURKERS.away || !eye || Math.hypot(lurker.x - eye.x - slid.x, lurker.z - eye.z - slid.z) > LURKERS.lost;
	};
	/** Runs one off over dry land, away from `from` (or on the way it faces): back into the trees, not standing where it was turned. */
	const flee = (lurker: (typeof made)[number], dt: number, from: { x: number; z: number } | null) => {
		const off = from ? Math.hypot(lurker.x - from.x, lurker.z - from.z) : 0;
		// It faces the way it runs: away from whoever turned it.
		const away = off > 1e-3 && from ? Math.atan2(lurker.x - from.x, lurker.z - from.z) : lurker.facing;
		const step = LURKERS.pace * LURKERS.flee * dt;
		for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) {
			const [nx, nz] = [lurker.x + Math.sin(away + turn) * step, lurker.z + Math.cos(away + turn) * step];
			if (!dry(nx, nz)) continue;
			[lurker.x, lurker.z, lurker.facing] = [nx, nz, away + turn];
			return;
		}
		lurker.facing = away;
	};
	return {
		/**
		 * One frame. `who` is the player in the world, and whether they stand on land; `bold` is how much faster than their
		 * pace they come (a storm). Returns how many are out, how far the nearest is, and whether one has reached them. A
		 * long frame is taken in short steps, so nothing is thrown by the length of it.
		 */
		tick(dt: number, light: Light, who: { x: number; z: number; ashore: boolean; lights?: readonly { x: number; z: number; r: number }[] } | null, bold = 1) {
			const steps = stepsOf(dt);
			let seen = this.step(steps[0] ?? 0, light, who, bold);
			for (const step of steps.slice(1)) {
				const next = this.step(step, light, who, bold);
				seen = { ...next, hit: seen.hit || next.hit };
				if (next.hit) break;
			}
			return seen;
		},
		step(dt: number, light: Light, who: { x: number; z: number; ashore: boolean; lights?: readonly { x: number; z: number; r: number }[] } | null, bold = 1) {
			const lights = who?.lights ?? [];
			/** Whether a point is inside somebody's light: they will not stand in it. */
			const bright = (x: number, z: number) => lights.some((l) => Math.hypot(l.x - x, l.z - z) < l.r);
			time += dt;
			const out = made.filter((lurker) => lurker.out);
			let hit = false;
			if (light === "day" || !who) {
				// Daylight: back into the trees.
				for (const lurker of out) {
					if (lurker.state !== "fleeing") Object.assign(lurker, { state: "fleeing", since: time });
					flee(lurker, dt, who);
					if (gone(lurker)) lurker.out = false;
				}
			} else {
				if (out.length === 0 && time > rest && treeLine(who.x, who.z, LURKERS.sight).length + (who.ashore ? 1 : 0) > 0) {
					// They remember a landing place, if it is within sight of whoever is about.
					const from = landing && !who.ashore && Math.hypot(landing.x - who.x, landing.z - who.z) < LURKERS.sight ? landing : who;
					place(from.x, from.z, from === who ? LURKERS.apart : 1.2);
				}
				for (const lurker of made) {
					if (!lurker.out) continue;
					const [dx, dz] = [who.x - lurker.x, who.z - lurker.z];
					const d = Math.hypot(dx, dz) || 1;
					if (lurker.state === "fleeing") {
						flee(lurker, dt, who);
						if (gone(lurker)) lurker.out = false;
						continue;
					}
					lurker.facing = Math.atan2(dx, dz);
					const hunting = light === "night" && who.ashore && time - lurker.since > LURKERS.rise;
					// At night they come along the shore after someone in the water, as far as the land goes.
					const following = light === "night" && !who.ashore && d < LURKERS.sight;
					const pace = (hunting ? LURKERS.pace : following ? LURKERS.drift : 0) * bold;
					let moved = false;
					let stopped = false;
					if (pace > 0 && d > 0.05 && time >= lurker.dazed) {
						const step = Math.min(d, pace * dt);
						for (const [ux, uz] of [
							[dx / d, dz / d],
							[dx / d, 0],
							[0, dz / d],
						] as const) {
							const [nx, nz] = [lurker.x + ux * step, lurker.z + uz * step];
							if (bright(nx, nz)) stopped = true;
							// They do not stand in each other: the one behind waits for the one in front, never the other way about.
							const crowded = made.some((other) => {
								if (other === lurker || !other.out) return false;
								const [was, now] = [Math.hypot(other.x - lurker.x, other.z - lurker.z), Math.hypot(other.x - nx, other.z - nz)];
								const [theirs, mine] = [Math.hypot(who.x - other.x, who.z - other.z), d];
								return now < LURKERS.crowd && now < was && (theirs < mine || (theirs === mine && made.indexOf(other) < made.indexOf(lurker)));
							});
							if (!dry(nx, nz) || bright(nx, nz) || crowded) continue;
							[lurker.x, lurker.z] = [nx, nz];
							moved = true;
							break;
						}
					}
					// Caught in a light that has come to them, they back out of it: as far as its edge and no farther.
					const l = lights.find((q) => Math.hypot(q.x - lurker.x, q.z - lurker.z) < q.r);
					if (l) {
						const off = Math.hypot(lurker.x - l.x, lurker.z - l.z);
						const [ux, uz] = off > 1e-4 ? [(lurker.x - l.x) / off, (lurker.z - l.z) / off] : [Math.cos(lurker.facing + Math.PI), Math.sin(lurker.facing + Math.PI)];
						const back = Math.min(LURKERS.pace * 1.6 * dt, l.r - off + 0.02);
						const [bx, bz] = [lurker.x + ux * back, lurker.z + uz * back];
						if (dry(bx, bz)) [lurker.x, lurker.z] = [bx, bz];
						moved = true;
						stopped = true;
					}
					// The light that held them has gone out (not merely sunk: they follow a sinking light in): they hang back a moment before they come.
					const lightNear = stopped || lights.some((q) => Math.hypot(q.x - lurker.x, q.z - lurker.z) < q.r + 0.25);
					if (lurker.held && !lightNear && hunting) lurker.dazed = time + LURKERS.daze;
					lurker.held = lightNear;
					lurker.state = hunting && moved ? "chasing" : following && moved ? "stalking" : "watching";
					if (hunting && time >= lurker.dazed && d < LURKERS.hit && !bright(who.x, who.z)) hit = true;
				}
				if (hit) {
					// One blow and they draw back: the shore is left alone for a moment.
					rest = time + LURKERS.rest;
					for (const lurker of made) if (lurker.out) Object.assign(lurker, { state: "fleeing", since: time });
				}
			}
			let near = Infinity;
			for (const lurker of made) {
				lurker.group.visible = lurker.out;
				lurker.pose(time, lurker.out ? lurker.state : "hidden", lurker.state === "chasing" ? LURKERS.pace : lurker.state === "fleeing" ? LURKERS.pace * LURKERS.flee : lurker.state === "stalking" ? LURKERS.drift : 0);
				if (!lurker.out) continue;
				lurker.group.position.set(lurker.x - slid.x, ground(lurker.x, lurker.z) ?? 0, lurker.z - slid.z);
				lurker.group.rotation.y = lurker.facing;
				if (who && lurker.state !== "fleeing") near = Math.min(near, Math.hypot(who.x - lurker.x, who.z - lurker.z));
			}
			return { out: made.filter((lurker) => lurker.out).length, near, hit };
		},
		/** Somebody has come ashore here: it is remembered. */
		landed(x: number, z: number) {
			landing = { x, z };
		},
		landing: () => landing,
		shift(dx: number, dz: number) {
			slid.x = dx;
			slid.z = dz;
		},
		/** For tests: where each one is and what it is doing. */
		debug: () => made.filter((lurker) => lurker.out).map((lurker) => ({ x: lurker.x, z: lurker.z, state: lurker.state, dazed: Math.max(0, lurker.dazed - time) })),
		dispose() {
			for (const lurker of made) scene.drop(lurker.group as THREE.Object3D);
		},
	};
};
