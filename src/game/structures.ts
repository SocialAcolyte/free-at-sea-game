/**
 * What stands on a deck. Each structure is a few of the lab's hex prisms, drawn from the spare instances the scene
 * keeps after its own cells, with a finish from `hex.frag`.
 */
import type * as THREE from "three";
import { FREEBOARD } from "@/lab/tessellate/layout";
import type { TessellateScene } from "@/lab/tessellate/scene";

/** `SPREAD` in the lab's scene.ts. */
const SPREAD = 1.9;
const NEVER = 2;
const RISE = 0.9;

/** Prism finishes in hex.frag. */
export const FINISH = { house: 0, steel: 1, foliage: 2, beacon: 3, container: 4, puck: 5, drone: 6, berth: 7, ordered: 8 } as const;
/** Deck patterns in hex.frag. */
export const DECK = { lab: 0, pool: 1, ore: 2, quay: 3, pad: 4 } as const;

/** One prism: offset from the deck centre, radius, height, height of its base above the deck, finish. */
export type Prism = readonly [dx: number, dz: number, radius: number, height: number, base: number, finish: number];

export const createStructures = (scene: TessellateScene) => {
	const { cells, spare } = scene;
	const attr = (name: string) => cells.getAttribute(name) as THREE.InstancedBufferAttribute;
	const [home, seed, timing, shape, style] = [attr("aHome"), attr("aSeed"), attr("aTiming"), attr("aShape"), attr("aStyle")];
	const free = Array.from({ length: spare.count }, (_, n) => spare.start + spare.count - 1 - n);
	const owned = new Map<number, number[]>();
	/** Prism instance → its offset from its owner's centre. */
	const offsets = new Map<number, readonly [number, number]>();
	const rising = new Map<number, number>();

	return {
		/** Stands `prisms` on pontoon `owner`, whose deck centre is `at`; they rise unless `instant`. */
		raise(owner: number, at: { x: number; z: number }, prisms: readonly Prism[], now: number, instant = false) {
			const mine = owned.get(owner) ?? [];
			for (const [dx, dz, radius, height, base, finish] of prisms) {
				const j = free.pop();
				if (j === undefined) break;
				// Home and seed alike: the prism sits at home × spread whatever its lock, so it never drifts.
				const [x, z] = [(at.x + dx) / SPREAD, (at.z + dz) / SPREAD];
				home.setXY(j, x, z);
				seed.setXY(j, x, z);
				shape.setXYZ(j, radius, height, FREEBOARD + base);
				style.setX(j, finish);
				timing.setXY(j, instant ? -1 : -0.07, NEVER);
				if (!instant) rising.set(j, now);
				offsets.set(j, [dx, dz]);
				mine.push(j);
			}
			owned.set(owner, mine);
			home.needsUpdate = seed.needsUpdate = shape.needsUpdate = style.needsUpdate = timing.needsUpdate = true;
		},
		/** Carries everything standing on `owner` to a new centre: boats. */
		move(owner: number, at: { x: number; z: number }) {
			for (const j of owned.get(owner) ?? []) {
				const [dx, dz] = offsets.get(j) ?? [0, 0];
				const [x, z] = [(at.x + dx) / SPREAD, (at.z + dz) / SPREAD];
				home.setXY(j, x, z);
				seed.setXY(j, x, z);
			}
			home.needsUpdate = seed.needsUpdate = true;
		},
		/** Takes down whatever stands on `owner`. */
		clear(owner: number) {
			for (const j of owned.get(owner) ?? []) {
				shape.setX(j, 0);
				timing.setX(j, NEVER);
				rising.delete(j);
				offsets.delete(j);
				free.push(j);
			}
			owned.delete(owner);
			shape.needsUpdate = timing.needsUpdate = true;
		},
		/** Takes everything down: the scene is going to another town. */
		reset() {
			for (const owner of [...owned.keys()]) this.clear(owner);
		},
		/** The pattern on pontoon `i`'s own deck. */
		deck(i: number, pattern: number) {
			style.setX(i, pattern);
			style.needsUpdate = true;
		},
		tick(now: number) {
			if (!rising.size) return;
			for (const [j, start] of rising) {
				const e = Math.min((now - start) / RISE, 1);
				const ease = e * e * (3 - 2 * e);
				timing.setX(j, e >= 1 ? -1 : -0.07 - 0.13 * ease);
				if (e >= 1) rising.delete(j);
			}
			timing.needsUpdate = true;
		},
	};
};
