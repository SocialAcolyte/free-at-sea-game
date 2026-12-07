/**
 * Renown: the one number that only ever goes up. Missions done, things found, a base grown: each gives some. Anything in
 * the game that marks progress calls `gain`; the tiers a base climbs and what they unlock are read from `total`.
 */
export interface Renown {
	/**
	 * Adds `amount` (whole, above zero) for a reason said in a few words: "Mission done", "A new species". Returns the
	 * new total. `quiet` keeps it from being said: for a gain that is said in a place of its own.
	 */
	gain(amount: number, label: string, quiet?: boolean): number;
	total(): number;
	/** The last few gains, newest first: what for, how much, and the total after. */
	recent(): readonly { label: string; amount: number; total: number }[];
}

export const createRenown = (saved = 0, said?: (label: string, amount: number, total: number) => void): Renown => {
	let total = Math.max(0, Math.floor(saved));
	const log: { label: string; amount: number; total: number }[] = [];
	return {
		gain(amount, label, quiet = false) {
			const by = Math.floor(amount);
			if (!(by > 0)) return total;
			total += by;
			log.unshift({ label, amount: by, total });
			log.length = Math.min(log.length, 12);
			if (!quiet) said?.(label, by, total);
			return total;
		},
		total: () => total,
		recent: () => log,
	};
};
