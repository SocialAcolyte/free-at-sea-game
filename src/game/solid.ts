/**
 * One answer to "what is solid here, and what is it": the ground of the world as the land, the seabed and the dig
 * field make it between them, what stands on it or over the water to be stood on (a village's decks, a friend's base,
 * the legends' isle), and what has been built with the kit. The seabed lies under everything; an island stands up out
 * of it (its flank going down to the seabed under the water); and whatever has been dug out of either (dig.ts) is let
 * down from the top of the two, through the layers under it to bedrock. Pure: it is handed how high each lies and
 * reads nothing else, in the world's own frame.
 *
 * Who asks it, and where from (game.ts and what it hands its queries to):
 * - `ground()` in game.ts, the ground to stand on: `standAt`, the land as far as it can be stood on or beached
 *   (scenery `ground`), then a village's decks, then a friend's base, then the island fish's back. Walkers, the
 *   tug's and the boats' shoals (`BEACHES_AT`, `slideAlong`, the hovercraft's `lift`), chests left ashore, the
 *   colonist's feet and every "is there land here" go through it.
 * - `walled()`, what a walker goes round on land (a house, a trunk, a hut): `walledAt`.
 * - `solidUnder()` / `landBottom()` / `terrainAt()`: the top of the ground under a point, the land's flank under the
 *   water, the dig let down into both: `heightAt` and `groundAt`. Parts set down, the swimmer's floor and walls at an
 *   island's flank and down a shaft, the eye's floor below, the aim ray's floor (`bedAlong`, `keepOverBed`), the
 *   work tool's aim, the barge's crates and the sea's life (seabed.ts `landInto`) all read these.
 * - What is built with the kit (works.ts `solidAt`, `underfoot`): `solidAt` and `restAt` take it in through `built`,
 *   so a camera, a part let fall or anything else asking about a point is told of it as of the land. The walker's and
 *   swimmer's own moves over the kit (doors, rooms, stairs, the hull's box `hullAt`) stay with works.ts and blocks.ts,
 *   which know a door from a wall; they are not ground.
 * - The camera (follow.ts `dive`, game.ts's view): kept over `heightAt` below the water and out of `solidAt` above it.
 * - What is left out, and why: the seabed's own heights (seabed.ts `floorAt`) where only the seabed is meant (where
 *   the reef grows, where a foundation goes down, what a rig drills); scatter.ts, which lays what grows on the land's
 *   own faces as it builds them; boats' `fend` against each other, which is one hull against another, not ground.
 */
import { bedrockAt, layerAt, type LayerId } from "./dig";

/** What is solid at a point: an island's ground, the seabed's, a part built with the kit, a village's deck, a friend's base or the legends' isle. */
export type Surface = "land" | "seabed" | "built" | "village" | "base" | "isle";

/** Something to stand on that is not the ground: a deck over the water, solid from its top down as far as it is thick. */
export interface Standing {
	surface: "village" | "base" | "isle";
	/** Its top at a point, null off it. */
	top: (x: number, z: number) => number | null;
	/** How far down from its top it is solid (a deck's planks; the fish's back down into the sea). */
	thick: number;
}

/** What is built with the kit, as works.ts knows it: in the world's frame. */
export interface Built {
	/** Whether anything built is in the way at a point. */
	solid: (x: number, y: number, z: number) => boolean;
	/** The highest top to stand on among what is built at a point, no higher than `under` (a step over it); null where nothing is. */
	top: (x: number, z: number, under: number) => number | null;
}

/** Where the ground's heights come from: all in units of the world's frame, the land null where there is none. */
export interface SolidSources {
	/** The seabed as it lies, nothing dug. */
	seabed: (x: number, z: number) => number;
	/** The land's surface as it was, its flank under the water too; null off it. */
	land: (x: number, z: number) => number | null;
	/** How far below its own height the ground has been dug (zero, or below). */
	dug: (x: number, z: number) => number;
	/** How far under the ground's own height bedrock lies (dig.ts `bedrockAt` by default). */
	bedrock?: (x: number, z: number) => number;
	/** The land as far as it can be stood on or beached, as dug (its flank near the water, not far under it); `land` where not given. */
	shore?: (x: number, z: number) => number | null;
	/** What else is stood on, in the order it is asked after the land. */
	standing?: readonly Standing[];
	/** Whether a building, a boulder, a trunk or a hut stands at a point: a walker goes round it. */
	walls?: (x: number, z: number) => boolean;
	/** What is built with the kit. */
	built?: Built | null;
	/**
	 * Caves (caves.ts `carvedAt`): whether a point under the ground's top lies in space carved out of it, a tunnel or a
	 * cave, open though the top is over it. Read only by `solidAt` and `outOf`; the ground's top is left as it is.
	 */
	carved?: ((x: number, y: number, z: number) => boolean) | null;
}

/** The ground at a point: its top, what it was before it was dug, whose it is, and the layer showing at the top. */
export interface Ground {
	/** The top of what is solid. */
	y: number;
	/** Where the top was before anything was dug. */
	bare: number;
	surface: "land" | "seabed";
	/** The layer the top is in (sand at an undug top), bedrock once dug down to it. */
	layer: LayerId;
	/** How far down it is dug, units (0 or more). */
	dug: number;
}

/** A top to stand or rest on, and what it is. */
export interface Top {
	y: number;
	surface: Surface;
}

export const createSolid = (src: SolidSources) => {
	const bedrock = src.bedrock ?? bedrockAt;
	const standing = src.standing ?? [];
	const groundAt = (x: number, z: number): Ground => {
		const seabed = src.seabed(x, z);
		const land = src.land(x, z);
		const onLand = land !== null && land >= seabed;
		const bare = onLand ? land : seabed;
		const dug = Math.max(0, -src.dug(x, z));
		return { y: bare - dug, bare, surface: onLand ? "land" : "seabed", layer: layerAt(dug, bedrock(x, z)).id, dug };
	};
	/** The ground to stand on at a point, and what it is: the land where it can be stood on, else a deck; null over open water. */
	const standAt = (x: number, z: number): Top | null => {
		const shore = src.shore ? src.shore(x, z) : src.land(x, z);
		if (shore !== null) return { y: shore, surface: "land" };
		for (const s of standing) {
			const y = s.top(x, z);
			if (y !== null) return { y, surface: s.surface };
		}
		return null;
	};
	/** What is solid at a point, or null in the open (water or air). */
	const solidAt = (x: number, y: number, z: number): { surface: Surface; layer: LayerId | null } | null => {
		if (src.built?.solid(x, y, z)) return { surface: "built", layer: null };
		for (const s of standing) {
			const top = s.top(x, z);
			if (top !== null && y <= top && y >= top - s.thick) return { surface: s.surface, layer: null };
		}
		const g = groundAt(x, z);
		if (y > g.y) return null;
		// Caves: carved out of the ground, open under it.
		if (src.carved?.(x, y, z)) return null;
		return { surface: g.surface, layer: layerAt(g.bare - y, bedrock(x, z)).id };
	};
	return {
		groundAt,
		/** Just the top of the ground at a point (the land, its flank, the seabed, as dug). */
		heightAt: (x: number, z: number) => groundAt(x, z).y,
		standAt,
		/** Just the height of the ground to stand on at a point (`standAt`), null over open water. */
		topAt(x: number, z: number): number | null {
			const shore = src.shore ? src.shore(x, z) : src.land(x, z);
			if (shore !== null) return shore;
			for (const s of standing) {
				const y = s.top(x, z);
				if (y !== null) return y;
			}
			return null;
		},
		/** Whether something stands at a point that a walker goes round. */
		walledAt: (x: number, z: number) => src.walls?.(x, z) ?? false,
		solidAt,
		/**
		 * Where something let fall at a point from a height comes to rest: on the highest of what is built, a deck and the
		 * ground that lies under it, and on what.
		 */
		restAt(x: number, z: number, from = 1e4): Top {
			const g = groundAt(x, z);
			let best: Top = { y: g.y, surface: g.surface };
			for (const s of standing) {
				const y = s.top(x, z);
				if (y !== null && y <= from && y > best.y) best = { y, surface: s.surface };
			}
			const built = src.built?.top(x, z, from);
			if (built !== null && built !== undefined && built <= from && built > best.y) best = { y: built, surface: "built" };
			return best;
		},
		/**
		 * The nearest height at or over `y` at a point that is clear of everything solid, with `clear` to spare: a camera or
		 * anything else found inside the land, a deck or a build is put on top of it. `built` false leaves what is built
		 * out (a view under the hull, from below).
		 */
		outOf(x: number, y: number, z: number, clear = 0, built = true): number {
			for (let n = 0; n < 6; n++) {
				const at = y - clear;
				const kit = built ? src.built : null;
				if (kit && (kit.solid(x, at, z) || kit.solid(x, y, z))) {
					const top = kit.top(x, z, 1e4);
					if (top === null || top + clear <= y) return y;
					y = top + clear + 1e-3;
					continue;
				}
				let deck: number | null = null;
				for (const s of standing) {
					const top = s.top(x, z);
					if (top !== null && at <= top && y >= top - s.thick) {
						deck = top;
						break;
					}
				}
				if (deck !== null) {
					y = deck + clear + 1e-3;
					continue;
				}
				const g = groundAt(x, z).y;
				// Caves: a point inside a tunnel is clear, though the ground's top is over it. The room to spare under it is the
				// tunnel's, which is lower than a camera's `clear`: tested at `at` instead, an eye in a tunnel is put on the hill.
				if (at < g && !src.carved?.(x, y, z)) {
					y = g + clear;
					continue;
				}
				return y;
			}
			return y;
		},
	};
};
export type Solid = ReturnType<typeof createSolid>;
