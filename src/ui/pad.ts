/**
 * A game pad in the hands: its sticks as pushes, and its buttons as the keys and acts the keyboard gives. Plain
 * numbers only, so it can be checked outside a browser; the page polls the pad each frame and feeds what comes back
 * to the same places the keys go.
 */
import { CRUISE } from "../game/helm";

/** A stick does nothing inside `DEAD` of its middle (its own slack), and is right over from `OUTER` on (few reach their rim). */
export const PAD_DEAD = 0.15;
export const PAD_OUTER = 0.95;
/** A trigger is pressed from here on. */
export const TRIGGER = 0.08;

/**
 * A stick's push with the slack taken out of its middle, measured from the edge of that slack and round the whole
 * circle, so that no way is favoured and nothing snaps to an axis: 0 inside `dead`, 1 from `outer` on, even between.
 */
export const radial = (x: number, y: number, dead = PAD_DEAD, outer = PAD_OUTER) => {
	const far = Math.hypot(x, y);
	if (!(far > dead)) return { x: 0, y: 0, far: 0 };
	const size = Math.min(1, (far - dead) / (outer - dead));
	return { x: (x / far) * size, y: (y / far) * size, far: size };
};

/**
 * A push as the legs take it. Most of the stick's travel is the walk, slow to brisk; its outer band is the run (or,
 * at a wheel, full ahead), which the game reads as a push ahead of more than `CRUISE`.
 */
export const strideOf = (x: number, y: number, dead: number, run: number) => {
	const far = Math.min(1, Math.hypot(x, y));
	if (!(far > dead)) return { x: 0, y: 0 };
	const size = far >= run ? 1 : (CRUISE * (far - dead)) / (run - dead);
	return { x: (x / far) * size, y: (y / far) * size };
};

/** The standard pad's buttons, by their place in its list. */
export const BUTTON = { south: 0, east: 1, west: 2, north: 3, leftBumper: 4, rightBumper: 5, leftTrigger: 6, rightTrigger: 7, back: 8, start: 9, leftStick: 10, rightStick: 11, padUp: 12, padDown: 13, padLeft: 14, padRight: 15 } as const;
/** The four face buttons, in the order the prompts are given to them: the nearest under the thumb first. */
export const FACES = [BUTTON.south, BUTTON.west, BUTTON.east, BUTTON.north] as const;
export const FACE_NAMES = ["A", "X", "B", "Y"] as const;
/** The left stick runs from this far out. */
export const PAD_RUN = 0.86;

/** What a pad gives the page: only what it needs of a browser's `Gamepad`. */
export interface PadLike {
	axes: readonly number[];
	buttons: readonly { pressed: boolean; value: number }[];
}

/** One reading of a pad. Up the stick is ahead, as on the keys. */
export interface PadRead {
	/** The left stick as a walk or a wheel: right and ahead, each −1 to 1. */
	move: { x: number; y: number };
	/** The right stick as it lies, right and up: the look-rate curve takes the slack out of it. */
	look: { x: number; y: number };
	/** The triggers: ahead less astern, −1 to 1, and whether either is pressed at all. */
	throttle: number;
	driven: boolean;
	/** Held down: the bumpers (Space and C), and every button by its place. */
	up: boolean;
	down: boolean;
	pressed: boolean[];
}

export const readPad = (pad: PadLike): PadRead => {
	const axis = (n: number) => pad.axes[n] ?? 0;
	const value = (n: number) => pad.buttons[n]?.value ?? 0;
	const move = strideOf(axis(0), -axis(1), PAD_DEAD, PAD_RUN);
	const [ahead, astern] = [value(BUTTON.rightTrigger), value(BUTTON.leftTrigger)];
	const squeeze = (v: number) => (v > TRIGGER ? (v - TRIGGER) / (1 - TRIGGER) : 0);
	return {
		move,
		look: { x: axis(2), y: -axis(3) },
		throttle: squeeze(ahead) - squeeze(astern),
		driven: ahead > TRIGGER || astern > TRIGGER,
		up: pad.buttons[BUTTON.rightBumper]?.pressed ?? false,
		down: pad.buttons[BUTTON.leftBumper]?.pressed ?? false,
		pressed: pad.buttons.map((b) => b.pressed),
	};
};

/** The buttons that have just gone down: pressed now and not in `before`. */
export const justPressed = (now: readonly boolean[], before: readonly boolean[]) => now.flatMap((down, n) => (down && !before[n] ? [n] : []));
