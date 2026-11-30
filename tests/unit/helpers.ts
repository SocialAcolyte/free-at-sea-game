import type { Deck, Town, Use } from "@/game/economy";
import type { Node } from "@/game/areas";

/** A `Storage` kept in memory. */
export const memoryStorage = (): Storage => {
	const map = new Map<string, string>();
	return {
		get length() {
			return map.size;
		},
		clear: () => map.clear(),
		getItem: (key) => map.get(key) ?? null,
		key: (n) => [...map.keys()][n] ?? null,
		removeItem: (key) => void map.delete(key),
		setItem: (key, value) => void map.set(key, String(value)),
	};
};

/** A deck as the economy sees it. */
export const deck = (use: Use, extra: Partial<Deck> = {}): Deck => ({ use, level: 1, holds: 0, street: false, ...extra });

/** A town on ordinary water with nothing in store; `decks` and anything else as given. */
export const town = (decks: Deck[], extra: Partial<Town> = {}): Town => ({ decks, residents: 0, fish: 1, mine: 1, crops: 1, sun: 1, wind: 1, kelp: 0, rigs: 0, rigOre: 0, ore: 0, goods: 0, exports: 1, ...extra });

/**
 * Decks in a row, each beside the next: `row("solar", "bare", "house")`. Positions are a deck's width apart.
 * Good enough for the rules that only ask who is beside whom.
 */
export const row = (...uses: Use[]): Node[] => uses.map((use, i) => ({ i, use, level: 1, x: i * 1.8, z: 0, around: [i - 1, i + 1].filter((j) => j >= 0 && j < uses.length) }));

/** One deck in the middle (index 0) with the given decks on its sides. */
export const ringed = (middle: Use, ...around: Use[]): Node[] => [
	{ i: 0, use: middle, level: 1, x: 0, z: 0, around: around.map((_, k) => k + 1) },
	...around.map((use, k) => ({ i: k + 1, use, level: 1, x: 1.8 * Math.cos((k * Math.PI) / 3), z: 1.8 * Math.sin((k * Math.PI) / 3), around: [0] })),
];

/** A repeatable stream of numbers in [0, 1), for property-style tests. */
export const seeded = (seed: number) => () => {
	seed = (seed * 1664525 + 1013904223) >>> 0;
	return seed / 2 ** 32;
};

export const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
