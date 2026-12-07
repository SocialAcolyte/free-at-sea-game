/**
 * What hangs over a town for a while: what an answer on a card brings, and what the sea does on its own.
 */

/** Something that hangs over the town for a while. */
export interface Effect {
	label: string;
	/** Multiplies what the town takes in. */
	income?: number;
	/** Added to every mood. */
	mood?: number;
	/** Multiplies what fishing makes. */
	fish?: number;
	/** Multiplies what ports are paid for ore and goods. */
	exports?: number;
	seconds: number;
}

/** How likely a choice that calls on a trade is to work, with `skilled` of that trade in town. */
export const odds = (skilled: number) => Math.min(0.92, 0.2 + 0.18 * skilled);

export const COLLAPSE: Effect = { label: "Ecosystem collapse", fish: 0.25, mood: -0.03, seconds: 150 };
