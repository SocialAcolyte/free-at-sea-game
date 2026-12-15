/**
 * Which seas take their land and seabed from the generator (`field.ts`) rather than their bespoke plan, and with what
 * dials. Behind the address flag `?terrain=gen` (docs/terrain.md): without it nothing here is asked, and every sea is
 * built as it always was.
 */
import { type AtlasChoice, atlasInUse, biomeOf, useAtlas } from "../biomes";
import { createField, FIELD_REACH, type FieldTerrain } from "./field";
import type { TerrainSpec } from "./types";

/**
 * Whether generated terrain is on: `?terrain=gen` in the page's address. A worker has its own address, so the far
 * land's worker (farland.worker.ts) is told the page's with each asking (`terrainState` / `useTerrain`).
 */
export const terrain = { gen: typeof location !== "undefined" && /[?&]terrain=gen\b/.test(location.search) };

type Dials = Omit<TerrainSpec, "seed">;
/** The dials per sea (docs/terrain.md's table), by the sea's id, else by its family. */
const BY_ID: Record<string, Dials> = {
	isles: { warmth: 0.85, land: 0.4, rugged: 0.15, depth: 12, reef: 0.9 },
	volcano: { warmth: 0.9, land: 0.5, rugged: 0.8, depth: 14, reef: 0.5 },
	mangrove: { warmth: 0.85, land: 0.55, rugged: 0.1, depth: 8, reef: 0.5 },
	kelp: { warmth: 0.3, land: 0.35, rugged: 0.6, depth: 16, reef: 0 },
	karst: { warmth: 0.75, land: 0.6, rugged: 0.9, depth: 10, reef: 0.4 },
	ice: { warmth: 0.1, land: 0.45, rugged: 0.65, depth: 16, reef: 0 },
};
const BY_FAMILY: Record<string, Dials> = {
	lagoon: { warmth: 0.85, land: 0.4, rugged: 0.15, depth: 12, reef: 0.9 },
	"high-seas": { warmth: 0.55, land: 0.25, rugged: 0.5, depth: 20, reef: 0.3 },
	"north-swell": { warmth: 0.1, land: 0.45, rugged: 0.65, depth: 16, reef: 0 },
};
/** The seas whose land is generated under the flag: the natural ones that have land of their own. The mythical seas keep theirs. */
export const GENERATED_SEAS: ReadonlySet<string> = new Set(Object.keys(BY_ID));
/** Whether a sea's land is generated just now. */
export const generatedSea = (id: string) => terrain.gen && GENERATED_SEAS.has(id);

/** A word made a seed: the same text the same seed. */
const seedOf = (word: string) => {
	let h = 2166136261;
	for (const char of word) h = Math.imul(h ^ (char.codePointAt(0) ?? 0), 16777619);
	return h >>> 0;
};

/** Where a sea lies, and what it is: as a `BiomeSpec` has it. */
export interface SeaAt {
	id: string;
	family: string;
	x: number;
	z: number;
}
/** The world's seed as the seas were laid out on it (biomes.ts `atlasInUse`), or the fixed atlas's. */
const worldSeed = () => atlasInUse().seed ?? "classic";
/**
 * The spec for a sea: its dials, and a seed of its own from the world's seed, the sea and where it lies (so a world
 * of one sea has its sea in many places, each its own land, and another world other land).
 */
export const seaSpec = (sea: SeaAt | string, family?: string): TerrainSpec => {
	// By id alone (the lab): the sea where the world open now has it, or the fixed atlas.
	const at: SeaAt = typeof sea === "string" ? { ...biomeOf(sea), ...(family ? { family } : {}) } : sea;
	return { seed: seedOf(`${worldSeed()}:${at.id}:${Math.round(at.x)},${Math.round(at.z)}`), ...(BY_ID[at.id] ?? BY_FAMILY[at.family] ?? (BY_FAMILY.lagoon as Dials)) };
};

const fields = new Map<string, FieldTerrain>();
/** A sea's generated terrain, in the sea's own units (its middle at 0, 0): made once for each world and kept. */
export const seaField = (sea: SeaAt): FieldTerrain => {
	const spec = seaSpec(sea);
	const key = `${spec.seed}`;
	let field = fields.get(key);
	if (!field) {
		// A handful of seas at once is all that is ever near; a long voyage does not keep every one.
		if (fields.size > 24) fields.clear();
		fields.set(key, (field = createField(spec)));
	}
	return field;
};

/** How far from its middle a generated sea's land (and its shelf) is built. */
export const GEN_REACH = FIELD_REACH + 30;

/** What a worker must be told to build the same land as the page: whether it is generated, and the atlas the seas are laid on. */
export interface TerrainState {
	gen: boolean;
	atlas: AtlasChoice;
}
export const terrainState = (): TerrainState => ({ gen: terrain.gen, atlas: atlasInUse() });
/** Takes on what the page's `terrainState` said (in the far land's worker). */
export const useTerrain = (state: Partial<TerrainState> | undefined) => {
	if (!state) return;
	if (typeof state.gen === "boolean") terrain.gen = state.gen;
	if (state.atlas) useAtlas(state.atlas);
};
