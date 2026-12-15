/**
 * Game feel, as plain arithmetic: the curves things ease along, how long a heavy knock holds the world still and how
 * hard each kind shakes the view, the moment of grace at an edge and the moment a key is kept for, and the ways a
 * walker who meets something gets on past it. game.ts and the interface use these; tests/unit/feel.test.ts checks them.
 *
 * (src/ui/feel.ts is the other half: what is felt in the hand and seen at the edge of the view.)
 */

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Curves from 0 to 1 over 0 to 1: slow in, slow out, or both. Anything outside 0 to 1 is held at the ends. */
export const easeIn = (t: number) => clamp01(t) ** 3;
export const easeOut = (t: number) => 1 - (1 - clamp01(t)) ** 3;
export const easeInOut = (t: number) => {
	const u = clamp01(t);
	return u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
};
/** A value `t` of the way from `a` to `b` along a curve. */
export const tween = (a: number, b: number, t: number, curve: (t: number) => number = easeInOut) => a + (b - a) * curve(t);

/**
 * The hold a heavy knock gives (hit-stop): for a moment the game's clock all but stands, so the blow is felt to land.
 * Anything that knocks the view by `from` or more holds it `least` to `most` seconds, the harder the longer; while it
 * holds, the clock runs at `pace`.
 */
export const HITSTOP = { least: 0.05, most: 0.08, from: 0.45, pace: 0.05 } as const;
/** How long a knock holds the world still, given how much it raised the view's trauma (0 to 1): nothing for a light one. */
export const hitstop = (jolt: number) => (jolt < HITSTOP.from ? 0 : HITSTOP.least + (HITSTOP.most - HITSTOP.least) * easeOut((jolt - HITSTOP.from) / (1 - HITSTOP.from)));
/** One frame of `dt` seconds through a hold of `hold` left: what the clock moves by, what is held back, and what is left of the hold. */
export const heldStep = (hold: number, dt: number, pace: number = HITSTOP.pace) => {
	if (!(hold > 0)) return { dt, held: 0, hold: 0 };
	const held = Math.min(hold, dt) * (1 - pace);
	return { dt: dt - held, held, hold: Math.max(0, hold - dt) };
};

/** How hard each kind of knock shakes the view (follow.ts `kick`, 0 to 1). Past `HITSTOP.from` it holds the world too. */
export const SHAKE = { strike: 0.5, bite: 0.7, soak: 0.8, plunge: 0.3, leap: 0.55, landing: 0.6, bump: 0.4 } as const;
export type ShakeKind = keyof typeof SHAKE;
/** The knock a kind gives, scaled (a harder hit, a longer fall), never past 1. */
export const shake = (kind: ShakeKind, scale = 1) => clamp01(SHAKE[kind] * scale);

/**
 * Grace at an edge (coyote time): stepped back from the edge of a deck, Jump still goes over it for this long. And a
 * key kept (jump buffering): Jump pressed a moment before the edge is reached is done when it is, if within this long.
 */
export const COYOTE = 0.15;
export const BUFFER = 0.2;
/** Whether something that happened at `at` is still within `span` seconds of `now`. Never for something not yet happened. */
export const within = (at: number | null | undefined, now: number, span: number) => at !== null && at !== undefined && now >= at && now - at <= span;

/**
 * The ways a walker who is stopped going straight may still go, as moves, with how much of the way they meant each
 * keeps: along each axis (sliding along a wall), and turned a little and a little more either way (round a corner,
 * through a doorway met off-centre). A turned move is shortened by how far it is turned.
 */
const TURNS = [0.45, -0.45, 0.9, -0.9];
export const slideTries = (sx: number, sz: number) => {
	const n2 = sx * sx + sz * sz;
	if (n2 < 1e-12) return [];
	const keep = (x: number, z: number) => (x * sx + z * sz) / n2;
	const tries = [
		{ x: sx, z: 0, axis: "x" as const },
		{ x: 0, z: sz, axis: "z" as const },
		...TURNS.map((a) => {
			const [c, s] = [Math.cos(a), Math.sin(a)];
			return { x: (sx * c - sz * s) * c, z: (sx * s + sz * c) * c, axis: null };
		}),
	];
	return tries.map((t) => ({ ...t, keep: keep(t.x, t.z) }));
};
/**
 * The best of those that `ok` lets through: the one that keeps the most of the way meant. Null where none keeps any
 * worth having (head on into a flat wall), and the walker stops, as before.
 */
export const slide = (sx: number, sz: number, ok: (dx: number, dz: number) => boolean, least = 0.05) => {
	let best: ReturnType<typeof slideTries>[number] | null = null;
	for (const t of slideTries(sx, sz)) if (t.keep >= least && (!best || t.keep > best.keep) && ok(t.x, t.z)) best = t;
	return best;
};

/**
 * Stepping up onto a small ledge ashore: a rise of no more than `STEP_UP` taken whatever its slope, so long as what is
 * beyond it (`beyond`, `ahead` further on) is ground that could be walked on. A steady steep slope is still too steep:
 * every step of it is followed by more of the same.
 */
export const STEP_UP = 0.035;
export const stepsUp = (here: number, to: number, beyond: number | null, ahead: number, slope: number) => to > here && to - here <= STEP_UP && beyond !== null && Math.abs(beyond - to) / ahead <= slope;
