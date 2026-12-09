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

/** A repeatable stream of numbers in [0, 1), for property-style tests. */
export const seeded = (seed: number) => () => {
	seed = (seed * 1664525 + 1013904223) >>> 0;
	return seed / 2 ** 32;
};

export const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
