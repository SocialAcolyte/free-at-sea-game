/**
 * The size of what is built: the one measure of a base, shown as a number. It is the walkable cells of deck built
 * with the kit and the machines at work on it, added together. It only measures: nothing is opened or shut by it.
 * Rules only: nothing here draws or keeps state.
 */

/** What a body starts with: lives, items carried, seconds of breath, and swimming pace (a multiplier). */
export const START = { life: 3, carry: 16, breath: 24, pace: 1 } as const;

/** A floor's cells to the old hex platform: what the anchors' hold and the old counts of platforms go by. */
export const PLATFORM_CELLS = 10;

/**
 * The walkable cells of what is built: each floor and each pontoon's top (`top`, its height over the water in any unit)
 * at or above the waterline, counted once where a floor lies on a pontoon. `x` and `z` are the cell's place.
 */
export const cellsOf = (surfaces: Iterable<{ x: number; z: number; top: number }>): number => {
	const seen = new Set<string>();
	for (const { x, z, top } of surfaces) if (top >= -1e-6) seen.add(`${x},${z},${Math.round(top * 1000)}`);
	return seen.size;
};

/**
 * What counts as a machine, by part id: the working parts (power, water, food, the drones), the planter, and the
 * machines the kit adds. A tank holds water and a lamp only lights: neither is counted. Seabed builds are counted by
 * the game beside these.
 */
export const MACHINES: ReadonlySet<string> = new Set(["solar", "wind", "wave", "battery", "desal", "bed", "mussel", "kelp", "dock", "planter", "pen", "fueltank", "stall", "mast", "beacon", "labbench", "dredge"]);
export const isMachine = (id: string) => MACHINES.has(id);

/** The size of a base: its cells of deck and its machines, as one number. */
export const sizeOf = (cells: number, machines: number) => Math.max(0, Math.floor(cells)) + Math.max(0, Math.floor(machines));

/** Renown for each thing that marks progress: a first build, an entry in the field guide, lore read, a night through, and each mark of size passed. */
export const RENOWN = { build: 10, guide: 5, lore: 8, night: 6, size: 10 } as const;
/** The sizes that are each marked once, with Renown; past the last, every doubling. */
const MARKS = [50, 100, 200, 400] as const;
/** How many marks of size have been passed: the listed ones, then each doubling of the last. */
export const marksPassed = (size: number): number => {
	let passed = MARKS.filter((mark) => size >= mark).length;
	for (let next = (MARKS[MARKS.length - 1] ?? 400) * 2; size >= next; next *= 2) passed++;
	return passed;
};
