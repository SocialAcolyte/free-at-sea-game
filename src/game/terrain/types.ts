/**
 * The contract between the terrain generator (field.ts) and what is laid on it by rule (place.ts): one sample of
 * the generated world at a point, land and seabed alike. Units are the world's (one unit is 12 m), y up, the sea's
 * surface at 0. Everything here is pure data; nothing reads three.js.
 */

/** What the ground is made of at the top, as the rules see it. */
export type Ground = "sand" | "soil" | "grass" | "rock" | "cliff" | "mud" | "gravel" | "reef" | "ice" | "snow";

/** A sample of the generated terrain at one point. */
export interface Sample {
	/** Height of the solid top: above 0 is land, below 0 the seabed. */
	height: number;
	/** Steepness, 0 flat to 1 vertical (sine of the slope). */
	slope: number;
	/** The ground at the top. */
	ground: Ground;
	/** How wet the land is (0 dry to 1 marsh); under water, 1. */
	wet: number;
	/** Light reaching the bottom under water (1 at the surface, falling with depth); 1 on land. */
	light: number;
	/** Warmth of the sea or air here, 0 polar to 1 tropical: from the sea's climate. */
	warmth: number;
	/** Shelter from the open sea's swell and wind, 0 exposed to 1 a calm lagoon or lee. */
	shelter: number;
	/** How far inland (positive, units) or out from the shore (negative) the point is. */
	shore: number;
	/** Which island this belongs to (an index), or -1 for open seabed. */
	island: number;
	/** A stable random number for this point in 0..1, for variety that keeps between visits. */
	grain: number;
}

/** What a sea asks of its terrain: the rules' inputs, chosen per sea by its biome (biomes.ts). */
export interface TerrainSpec {
	/** The world seed and the sea's own, so each sea differs and keeps between visits. */
	seed: number;
	/** 0 polar to 1 tropical. */
	warmth: number;
	/** How much land: 0 open ocean to 1 an archipelago. */
	land: number;
	/** How rugged: 0 low sandy cays to 1 karst towers and cliffs. */
	rugged: number;
	/** How deep the open seabed lies (units, positive). */
	depth: number;
	/** How much reef the shallows grow, 0 to 1. */
	reef: number;
}

/** A generated sea's terrain: sample any point, and the islands it made. */
export interface Terrain {
	spec: TerrainSpec;
	sample(x: number, z: number): Sample;
	/** Each island's middle, its reach (units) and its highest point. */
	islands: readonly { x: number; z: number; radius: number; peak: number }[];
}

/** One thing laid by rule: a plant, rock or prop kind, where, how big, which way, and a seed for its own shape. */
export interface Placed {
	kind: string;
	x: number;
	y: number;
	z: number;
	scale: number;
	turn: number;
	seed: number;
}
