/**
 * The hidden things, for whoever goes looking. Nothing tells of them, and none of them changes how the game is won:
 *
 * - The pilot's sequence: up, up, down, down, left, right, left, right, B, A, typed at play. A rainbow and a falling
 *   star, and a word from the sea.
 * - The moon whale: on a night of full moon, out on the water, once in a world, a whale comes up beside you and
 *   breaches in the moonlight.
 * - The bottle from yourself: on the fiftieth day a bottle comes alongside with a note in it, in your own hand.
 * - The edge of the chart: zoom the map out past its widest a few times more, and the chart says what is past it.
 *
 * The rules are plain arithmetic, tested in tests/unit/eggs.test.ts; game.ts, main.ts and chart.ts do them.
 */

/** The pilot's sequence, as the keys' codes. */
export const SEQUENCE = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "KeyB", "KeyA"] as const;
/**
 * A listener for a sequence of keys: handed each key pressed, it says true on the last key of the sequence typed
 * in order. Only the last keys count, so a stray key before it (one Up too many) does not spoil it.
 */
export const listenFor = (keys: readonly string[] = SEQUENCE) => {
	let last: string[] = [];
	return (code: string) => {
		last = [...last, code].slice(-keys.length);
		if (last.length < keys.length || last.some((key, n) => key !== keys[n])) return false;
		last = [];
		return true;
	};
};
/** What the sea says to the pilot's sequence. */
export const SEQUENCE_LINE = "Fair winds and a following sea";

/** The moon whale: how often it comes, a second, on a full-moon night out on the water, until it has. About once in two minutes of such a night. */
export const MOON_WHALE = { chance: 1 / 120 } as const;
/** Whether the moon whale comes this second: on a full-moon night, out on the water (aboard or swimming, not ashore), not yet seen in this world. */
export const moonWhaleNow = (full: boolean, night: boolean, afloat: boolean, seen: boolean, roll: number) => full && night && afloat && !seen && roll < MOON_WHALE.chance;
export const MOON_WHALE_LINE = "A whale, silver under the full moon";

/** The bottle from yourself: the day it comes, and what is in it. */
export const BOTTLE_DAY = 50;
export const bottleLine = (name: string) => `A bottle comes alongside. Inside, in your own hand: "Day 1. If you are reading this, you stayed. ${name ? `${name}, ` : ""}well done."`;

/** The edge of the chart: how many times Further is pressed at the widest before the chart says what lies past it. */
export const EDGE_PRESSES = 4;
export const EDGE_LINE = "Past the edge of the chart: nothing but sea, and more of it";
