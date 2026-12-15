/**
 * The paint of generated terrain, per face, coloured by its ground the way scenery.ts paints its islands: palettes
 * taken from the bespoke land (scenery's climates, karst's limestone, seabed's sands), mixed by the sea's warmth.
 * Shared by the game's generated land (scenery.ts under `?terrain=gen`) and the lab (`src/lab/terrain/mesh.ts`).
 */
import type { Ground, Sample } from "./types";

export type Rgb = readonly [number, number, number];
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Warm palettes (scenery's lagoon, karst's lime and coral) and cold ones (north-swell), mixed by the sea's warmth. */
const WARM: Record<Ground, Rgb> = {
	sand: [0.86, 0.78, 0.58],
	soil: [0.46, 0.38, 0.26],
	grass: [0.38, 0.6, 0.24],
	rock: [0.5, 0.44, 0.38],
	cliff: [0.58, 0.58, 0.55],
	mud: [0.36, 0.38, 0.3],
	gravel: [0.55, 0.52, 0.46],
	reef: [0.74, 0.5, 0.42],
	ice: [0.82, 0.9, 0.95],
	snow: [0.94, 0.95, 0.97],
};
const COLD: Record<Ground, Rgb> = {
	sand: [0.66, 0.62, 0.52],
	soil: [0.36, 0.32, 0.26],
	grass: [0.34, 0.44, 0.26],
	rock: [0.42, 0.42, 0.42],
	cliff: [0.36, 0.37, 0.38],
	mud: [0.3, 0.33, 0.3],
	gravel: [0.48, 0.47, 0.45],
	reef: [0.5, 0.45, 0.42],
	ice: [0.82, 0.9, 0.95],
	snow: [0.94, 0.95, 0.97],
};
const LIME2: Rgb = [0.43, 0.45, 0.44];
const WET_ROCK: Rgb = [0.27, 0.25, 0.23];
const OYSTER: Rgb = [0.6, 0.58, 0.52];
const SLIME: Rgb = [0.26, 0.4, 0.2];
const SHOAL: Rgb = [0.74, 0.8, 0.64];
const SEA_SAND: Rgb = [0.78, 0.78, 0.64];
const SILT: Rgb = [0.3, 0.4, 0.42];
const DEEP_ROCK: Rgb = [0.36, 0.42, 0.38];
const CORAL: readonly Rgb[] = [
	[0.85, 0.45, 0.4],
	[0.9, 0.62, 0.3],
	[0.62, 0.42, 0.68],
	[0.45, 0.62, 0.55],
	[0.92, 0.78, 0.5],
];
const DEEP_WARM: Rgb = [0.1, 0.32, 0.38];
const DEEP_COLD: Rgb = [0.07, 0.15, 0.19];
const FOREST: Rgb = [0.22, 0.4, 0.16];

/** One face's paint, from the sample at its middle. */
export const paint = (s: Sample, y: number, warmth: number): Rgb => {
	const pal = (g: Ground) => mixRgb(COLD[g], WARM[g], warmth);
	const g = s.grain;
	let c: Rgb;
	switch (s.ground) {
		case "cliff":
		case "rock": {
			// Strata: bands of bedding up the face, as scenery's cliffs and karst's walls have.
			const band = Math.floor(y / 0.42 + g * 0.6) & 1;
			c = band ? pal(s.ground) : mixRgb(pal(s.ground), LIME2, 0.6);
			// The tide band and the wet foot.
			if (y < 0.15 && y > -0.6) c = mixRgb(y > -0.1 ? OYSTER : SLIME, c, 0.35);
			else if (y <= -0.6) c = mixRgb(WET_ROCK, DEEP_ROCK, Math.min(1, -y / 6));
			break;
		}
		case "reef":
			c = mixRgb(CORAL[Math.floor(g * CORAL.length)]!, SHOAL, 0.25 + 0.3 * (1 - s.light));
			break;
		case "sand":
			if (y < -0.08) c = mixRgb(SHOAL, mixRgb(SEA_SAND, SILT, Math.min(1, -y / 18)), Math.min(1, -y / 3));
			else c = mixRgb(pal("sand"), [0.8, 0.71, 0.52], y < 0.12 ? 1 : 0);
			break;
		case "mud":
			c = y < 0 ? mixRgb(SILT, [0.22, 0.32, 0.2], s.shelter * 0.6) : pal("mud");
			break;
		case "grass":
			// Three tones of green, and forest where it is sheltered and wet.
			c = s.wet > 0.55 && s.shelter > 0.4 ? mixRgb(FOREST, pal("grass"), g * 0.5) : mixRgb(pal("grass"), [0.5, 0.62, 0.3], g * 0.5);
			break;
		default:
			c = pal(s.ground);
	}
	// As scenery paints its shallows: what is under water goes to the sea's deep colour over the first few units
	// down, so the shelf shows as a pale halo and the open floor as deep water, even through opaque water.
	if (y < -0.06) c = mixRgb(c, mixRgb(DEEP_COLD, DEEP_WARM, warmth), 0.25 + 0.7 * Math.min(1, Math.max(0, (-y - 0.6) / 5)));
	const tone = 0.92 + 0.16 * g;
	return [c[0] * tone, c[1] * tone, c[2] * tone];
};
