/**
 * The sea under the base: how high the swell stands at a point and how it lifts what floats there, and where the base
 * is on the water. The base is only what is built with the kit; it rides the swell as the shaders draw it.
 */
import { smoothstep } from "@/lab/lib/motion";

/** `?fast=10` hurries the boats and the sea's warnings, for testing. */
export const HURRY = Number(new URLSearchParams(location.search).get("fast")) || 1;

/** The lab's `swell()` height: things afloat ride all three trains, what is built not the shortest. */
const swell = (x: number, z: number, t: number, chop: number) => {
	const train = (dx: number, dz: number, length: number, a: number, speed: number) => {
		const l = Math.hypot(dx, dz);
		return a * Math.sin(((2 * Math.PI) / length) * ((dx / l) * x + (dz / l) * z) - speed * t);
	};
	return train(1, 0.35, 46, 0.5, 0.52) + train(0.8, -0.6, 24, 0.22, 0.78) + chop * train(-0.2, 1, 13, 0.085, 1.1);
};

/** How fast `swell` at a point is gathering speed upward: its second derivative in time. */
const lurch = (x: number, z: number, t: number, chop: number) => {
	const train = (dx: number, dz: number, length: number, a: number, speed: number) => {
		const l = Math.hypot(dx, dz);
		return -speed * speed * a * Math.sin(((2 * Math.PI) / length) * ((dx / l) * x + (dz / l) * z) - speed * t);
	};
	return train(1, 0.35, 46, 0.5, 0.52) + train(0.8, -0.6, 24, 0.22, 0.78) + chop * train(-0.2, 1, 13, 0.085, 1.1);
};

/**
 * How far what is built goes with the sea rather than lie steady on it, for a sea as rough as `calm`: 0 on an ordinary
 * sea, 1 in a storm's. The twin of `rough()` in the shaders: a deck rides that share of the chop, and leans `deckLeanOf`
 * of the swell's slope.
 */
export const roughOf = (calm: number) => smoothstep(1, 4, calm);
export const deckLeanOf = (calm: number) => 0.15 + 0.85 * roughOf(calm);

export interface SwellOptions {
	/** Swell height against the lab's sea, as the scene is drawing it. */
	calm: () => number;
	/** Where the base was founded on the water: its middle until anything is built. */
	origin: { x: number; z: number };
	/** What is built with the kit, as a box across the water (x0, z0, x1, z1); null if nothing is. */
	around: () => readonly [number, number, number, number] | null;
}

export const createSwell = (options: SwellOptions) => {
	let time = 0;
	const height = (x: number, z: number, chop: number) => options.calm() * swell(x, z, time, chop);
	/**
	 * How far the swell lifts a deck's surface at a point, the deck's middle being at `cx`, `cz`: the swell under that
	 * middle, and the deck's tilt across to the point (a seventh of the water's slope, more in a storm's sea).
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
		/** Call each frame with the scene's time, before `frame()`. */
		tick(now: number) {
			time = now;
		},
		/** The base's middle on the water and the reach of what is built from it: the box of the kit, or the site where nothing is. */
		bounds(): { readonly x: number; readonly z: number; readonly radius: number } {
			const box = options.around();
			if (!box) return { x: options.origin.x, z: options.origin.z, radius: 1 };
			const [x, z] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
			return { x, z, radius: Math.hypot(box[2] - box[0], box[3] - box[1]) / 2 + 0.2 };
		},
		/** How high the water stands at a point just now: what is built rides the long swell, loose things the chop too. */
		heightAt: height,
		/** How fast the water at a point is gathering speed upward just now (m/s²; below zero as a crest falls away under it). */
		lurchAt: (x: number, z: number, chop: number) => options.calm() * lurch(x, z, time, chop),
		/** Which way the water slopes at a point, rise over run along x and z: what something riding it is tilted to. */
		slopeAt(x: number, z: number, chop: number) {
			const e = 0.02;
			return { x: (height(x + e, z, chop) - height(x - e, z, chop)) / (2 * e), z: (height(x, z + e, chop) - height(x, z - e, chop)) / (2 * e) };
		},
		/** How much of the chop what is built rides just now (none on an ordinary sea, all of it in a storm's). */
		deckChop: () => roughOf(options.calm()),
		deckLiftAt,
		/** How far the swell lifts a deck at a point under it: whoever stands on it stands on this, so it does not rise and fall through them. */
		deckLift: (x: number, z: number) => deckLiftAt(x, z, x, z),
	};
};

export type Swell = ReturnType<typeof createSwell>;
