/**
 * The day across the scroll: its keyframes of light, and the light at any moment between them. Game: kept apart from
 * the scene, which draws by it, so that what only wants the light (the game's maps and its turning day, `world.ts`)
 * does not bring the whole of the scene, and three.js with it, into whatever loads it.
 */
import { lerp, smoothstep } from "@/lab/lib/motion";

type Rgb = readonly [number, number, number];

interface Light {
	at: number;
	zenith: Rgb;
	horizon: Rgb;
	sun: Rgb;
	deep: Rgb;
	/** Sun elevation, degrees. */
	elevation: number;
	night: number;
}

/** The day across the scroll: cool morning, high noon, dusk, then lamplight. */
const DAY: readonly Light[] = [
	{
		at: 0,
		zenith: [0.03, 0.11, 0.36],
		horizon: [0.36, 0.54, 0.8],
		sun: [2.9, 2.3, 1.6],
		deep: [0.01, 0.045, 0.09],
		elevation: 15,
		night: 0,
	},
	{
		at: 0.45,
		zenith: [0.07, 0.22, 0.52],
		horizon: [0.56, 0.72, 0.88],
		sun: [2.5, 2.4, 2.2],
		deep: [0.012, 0.062, 0.12],
		elevation: 44,
		night: 0,
	},
	{
		at: 0.72,
		zenith: [0.07, 0.2, 0.48],
		horizon: [0.6, 0.7, 0.82],
		sun: [2.6, 2.35, 2],
		deep: [0.012, 0.058, 0.11],
		elevation: 34,
		night: 0,
	},
	{
		at: 0.84,
		zenith: [0.08, 0.17, 0.4],
		horizon: [0.78, 0.6, 0.46],
		sun: [2.7, 2.05, 1.4],
		deep: [0.011, 0.046, 0.09],
		elevation: 20,
		night: 0.04,
	},
	// Game: the sun sets. Low and deep orange on the horizon, then under it and out, before the same light comes
	// back up as the moon: the disc used to stop nine degrees up, dim, and climb again.
	{
		at: 0.9,
		zenith: [0.065, 0.12, 0.3],
		horizon: [0.74, 0.45, 0.31],
		sun: [2.3, 1.05, 0.4],
		deep: [0.009, 0.034, 0.072],
		elevation: 3,
		night: 0.3,
	},
	{
		at: 0.93,
		zenith: [0.035, 0.06, 0.16],
		horizon: [0.42, 0.24, 0.2],
		sun: [0, 0, 0],
		deep: [0.005, 0.02, 0.05],
		elevation: -4,
		night: 0.8,
	},
	{
		at: 1,
		zenith: [0.03, 0.05, 0.12],
		horizon: [0.08, 0.11, 0.2],
		sun: [0.3, 0.37, 0.55],
		deep: [0.004, 0.013, 0.034],
		elevation: 38,
		night: 1,
	},
];

const mix3 = (a: Rgb, b: Rgb, t: number): Rgb => [
	lerp(a[0], b[0], t),
	lerp(a[1], b[1], t),
	lerp(a[2], b[2], t),
];

/** Game: one moment's light, and the look a frame can be given in place of the scroll's. */
export type Sky = Omit<Light, "at">;
export interface Look {
	light: Sky;
	calm: number;
}

export const lightAt = (p: number): Sky => {
	const next = DAY.findIndex((k) => k.at >= p);
	const b = DAY[Math.max(next, 0)] ?? DAY[0];
	const a = DAY[Math.max(next - 1, 0)] ?? b;
	if (!a || !b) throw new Error("No light keyframes");
	const t = a === b ? 0 : smoothstep(a.at, b.at, p);
	return {
		zenith: mix3(a.zenith, b.zenith, t),
		horizon: mix3(a.horizon, b.horizon, t),
		sun: mix3(a.sun, b.sun, t),
		deep: mix3(a.deep, b.deep, t),
		elevation: lerp(a.elevation, b.elevation, t),
		night: lerp(a.night, b.night, t),
	};
};
