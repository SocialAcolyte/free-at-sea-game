/**
 * The height the colonist sees from, on their feet. The feet are wherever the deck or the module under them is, at
 * once; the eye comes after them: up a small rise quickly and without a jolt, down a drop as a short fall that
 * gathers speed and gives a little at the knees on landing. Plain numbers only, so it can be checked outside a browser.
 */

/** Where the eye is, how fast it is moving (up is positive), and whether it is falling. */
export interface EyeHeight {
	y: number;
	v: number;
	falling: boolean;
}

/** How quickly the eye comes to its place (a second, critically damped), and how far down a step is before it is a fall. */
export const EYE_RATE = 14;
export const EYE_DROP = 0.08;
/** What pulls it down in a fall, world units a second a second, and the most of the fall's speed the knees take up on landing. */
export const EYE_FALL = 12;
export const EYE_GIVE = 0.7;
/** A change of height this great is not a step or a fall: they were put somewhere else, and the eye is there at once. */
export const EYE_MOVED = 1.2;

export const eyeAtRest = (y: number): EyeHeight => ({ y, v: 0, falling: false });

/**
 * One frame: the eye goes toward `want`, the height it has with the feet where they are now. It is never more than
 * `sink` below that: what is underfoot is solid, and the eye stays out of it, so a rise taller than that is partly
 * taken at once.
 */
export const stepEye = (eye: EyeHeight, want: number, dt: number, sink = Infinity): EyeHeight => {
	if (dt <= 0) return eye;
	if (Math.abs(want - eye.y) > EYE_MOVED) return eyeAtRest(want);
	if (eye.falling || want < eye.y - EYE_DROP) {
		// A drop: it falls, faster the further, and lands with what speed it has, less what is past giving.
		const v = Math.min(eye.v, 0) - EYE_FALL * dt;
		const y = eye.y + v * dt;
		if (y > want) return { y, v, falling: true };
		return { y: want, v: Math.max(v, -EYE_GIVE), falling: false };
	}
	// A rise, a small step down, or the give after a landing: a spring with no bounce in it.
	const x = eye.y - want;
	const c = eye.v + EYE_RATE * x;
	const e = Math.exp(-EYE_RATE * dt);
	const next = { y: want + (x + c * dt) * e, v: (eye.v - EYE_RATE * c * dt) * e, falling: false };
	if (next.y < want - sink) return { y: want - sink, v: Math.max(0, next.v), falling: false };
	return Math.abs(next.y - want) < 1e-4 && Math.abs(next.v) < 1e-3 ? eyeAtRest(want) : next;
};

/** A hatch gone through, a ladder taken: how far along the way there the eye is after `u` of its time, 0 to 1, starting and ending gently. */
export const passage = (u: number) => {
	const t = Math.min(1, Math.max(0, u));
	return t * t * (3 - 2 * t);
};

/**
 * A hop over a rail, `u` of the way through it (0 to 1): a short crouch first, in which they hardly leave the spot and
 * the eye dips, then the arc. Returns how far across they are (0 to 1), how far through the arc (0 to 1) and the dip.
 */
export const CROUCH = { share: 0.16, dip: 0.03, creep: 0.06 };
export const hop = (u: number) => {
	const t = Math.min(1, Math.max(0, u));
	if (t < CROUCH.share) {
		const k = t / CROUCH.share;
		return { across: CROUCH.creep * k * k, arc: 0, dip: CROUCH.dip * Math.sin(Math.PI * k * 0.5) };
	}
	const s = (t - CROUCH.share) / (1 - CROUCH.share);
	// Out of the crouch the eye comes up as it goes: the dip is gone by a third of the arc.
	return { across: CROUCH.creep + (1 - CROUCH.creep) * s, arc: s, dip: CROUCH.dip * Math.max(0, 1 - 3 * s) };
};

/** What of the speed they went over the rail with is still theirs in the water, and the least and most of it. */
export const CARRY = { share: 0.7, least: 0.5, most: 2.4 };
/** The speed carried into the water from a speed of `entry` before the jump. */
export const carried = (entry: number) => Math.min(CARRY.most, Math.max(CARRY.least, CARRY.share * Math.abs(entry)));
