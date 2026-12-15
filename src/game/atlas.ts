/**
 * Where the seas lie, from a world's seed. A world begun since there were seeds has its seas laid out at random, the
 * same for the same seed every time; one from before keeps the fixed atlas biomes.ts was written with.
 *
 * The atlas is a grid of hexagons `SEA_APART` across, each sea's middle in one of them, nudged off its centre a little.
 * The natural seas (and the lake) are a cluster round the middle of the grid, grown outward at random from it; the
 * mythical ones lie further out, never in a cell beside a natural sea's, so that each is a long way from wherever a
 * world is begun. A point belongs to the sea whose middle is nearest (biomes.ts `seasAt`), so the cells only say where
 * the middles go: the borders are drawn between them, whatever the shape of the cluster.
 *
 * Neighbours make sense: two seas whose waters meet are never more than one step apart in warmth (a volcano, the
 * tropics, the cool seas, the ice), so the Ice Field never lies against the Fire Islands or the Coral Isles; and a
 * mythical sea lies against the sea its finding is told by (the Ice Cathedral beyond the Ice Field, the Ship Graveyard
 * by Blue Water).
 *
 * A world of one sea (`one`) is that sea in every cell of the grid: its land again and again, and no other.
 *
 * Plain arithmetic, nothing drawn: the same seed gives the same atlas in every game, which is what lets two players
 * on one seed meet in the same seas.
 */

/** What the layout needs to know of a sea. */
export interface SeaKind {
	id: string;
	kind: "natural" | "mythical" | "gym";
	family: string;
}

/** A sea's middle on the atlas, in metres. */
export interface Placed {
	id: string;
	x: number;
	z: number;
}

/** The distance between neighbouring cells' centres, and how far a middle may be nudged off its own. */
export const CELL = 600;
export const NUDGE = 45;
/** How far out (in rings of cells) the natural seas may lie, the mythical ones, and a world of one sea. */
export const NEAR_RINGS = 2;
export const FAR_RINGS = 4;
export const ONE_RINGS = 3;

/** How warm a sea is: 3 a volcano, 2 the tropics, 1 the cool seas, 0 the ice. Neighbours differ by one at most. */
const WARMTH_OF: Record<string, number> = { volcano: 3 };
const FAMILY_WARMTH: Record<string, number> = { lagoon: 2, "high-seas": 1, "north-swell": 0 };
export const warmth = (sea: SeaKind) => WARMTH_OF[sea.id] ?? FAMILY_WARMTH[sea.family] ?? 1;

/** The sea each mythical one lies against, as the line it is found by tells it. */
export const ANCHOR: Record<string, string> = { cathedral: "ice", graveyard: "blue", drift: "volcano", drowned: "glow" };

/** A seed as typed, made a number: the same text the same number. */
export const seedNumber = (text: string) => {
	let h = 2166136261;
	for (const char of text.trim()) {
		h ^= char.codePointAt(0) ?? 0;
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
};

/** A seed for a world nobody gave one: a number of up to nine figures, as a player would type one. */
export const randomSeed = (random: () => number = Math.random) => String(1 + Math.floor(random() * 999_999_998));

const mulberry = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** A cell of the grid, by its two axial numbers, and its centre. */
type Cell = readonly [number, number];
const centre = ([q, r]: Cell) => [CELL * (q + r / 2), CELL * ((r * Math.sqrt(3)) / 2)] as const;
/** How many steps apart two cells are. */
const steps = (a: Cell, b: Cell) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[0] + a[1] - b[0] - b[1])) / 2;
const SIDES: readonly Cell[] = [
	[1, 0],
	[0, 1],
	[-1, 1],
	[-1, 0],
	[0, -1],
	[1, -1],
];
/** Every cell within `rings` of the middle, the middle first and then ring by ring. */
const cellsWithin = (rings: number): Cell[] => {
	const out: Cell[] = [];
	for (let q = -rings; q <= rings; q++) for (let r = -rings; r <= rings; r++) if (steps([q, r], [0, 0]) <= rings) out.push([q, r]);
	return out.sort((a, b) => steps(a, [0, 0]) - steps(b, [0, 0]) || a[0] - b[0] || a[1] - b[1]);
};

const shuffle = <T>(list: T[], random: () => number) => {
	for (let i = list.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[list[i], list[j]] = [list[j] as T, list[i] as T];
	}
	return list;
};

/**
 * A cell's centre nudged a little, as the seed says: a whole number of metres each way, within `NUDGE` of it. Whole
 * numbers and no sines, so that every browser makes the same atlas of a seed to the metre. The middle is not nudged.
 */
const nudged = (cell: Cell, random: () => number): [number, number] => {
	const [x, z] = centre(cell);
	let [dx, dz] = [NUDGE, NUDGE];
	while (dx * dx + dz * dz > NUDGE * NUDGE) [dx, dz] = [Math.floor(random() * (2 * NUDGE + 1)) - NUDGE, Math.floor(random() * (2 * NUDGE + 1)) - NUDGE];
	return cell[0] === 0 && cell[1] === 0 ? [0, 0] : [Math.round(x) + dx, Math.round(z) + dz];
};

/**
 * Which middles are neighbours, whose waters meet: two are if no third is nearer the point half way between them than
 * they are (the circle on the two as its diameter holds no other). Near enough the borders `seasAt` draws. Measured in
 * whole numbers, squared, so that no browser rounds a near thing the other way.
 */
export const neighbours = (at: readonly { x: number; z: number }[]) => {
	const out = at.map(() => new Set<number>());
	for (let i = 0; i < at.length; i++) {
		for (let j = i + 1; j < at.length; j++) {
			const [a, b] = [at[i] as { x: number; z: number }, at[j] as { x: number; z: number }];
			const across = (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
			if (at.some((c, k) => k !== i && k !== j && (2 * c.x - a.x - b.x) ** 2 + (2 * c.z - a.z - b.z) ** 2 < across)) continue;
			out[i]?.add(j);
			out[j]?.add(i);
		}
	}
	return out;
};

/** The cells a cluster of `count` grows into, out from the middle at random, within `rings`. */
const grow = (count: number, rings: number, random: () => number): Cell[] => {
	const taken: Cell[] = [[0, 0]];
	const has = (cell: Cell) => taken.some((one) => one[0] === cell[0] && one[1] === cell[1]);
	while (taken.length < count) {
		const edge: Cell[] = [];
		for (const cell of taken) for (const side of SIDES) {
			const next: Cell = [cell[0] + side[0], cell[1] + side[1]];
			if (steps(next, [0, 0]) <= rings && !has(next) && !edge.some((one) => one[0] === next[0] && one[1] === next[1])) edge.push(next);
		}
		// Nearer the middle is likelier, so the cluster is a cluster and not a line.
		const weights = edge.map((cell) => 1 / (1 + steps(cell, [0, 0])));
		let pick = random() * weights.reduce((a, b) => a + b, 0);
		let n = 0;
		while (n < edge.length - 1 && (pick -= weights[n] as number) > 0) n++;
		taken.push(edge[n] as Cell);
	}
	return taken;
};

/** One try at an atlas from where the dice are: null if its cells cannot be filled by the rules. */
const attempt = (seas: readonly SeaKind[], random: () => number): Placed[] | null => {
	const near = seas.filter((sea) => sea.kind !== "mythical");
	const far = seas.filter((sea) => sea.kind === "mythical");
	const home = grow(near.length, NEAR_RINGS, random);
	// The mythical seas: out beyond, never beside a natural sea's cell, and never two in one.
	const room = shuffle(
		cellsWithin(FAR_RINGS).filter((cell) => home.every((one) => steps(cell, one) >= 2)),
		random,
	);
	if (room.length < far.length) return null;
	const cells = [...home, ...room.slice(0, far.length)];
	const at = cells.map((cell) => {
		const [x, z] = nudged(cell, random);
		return { x, z };
	});
	const touching = neighbours(at);
	const placed: (SeaKind | null)[] = cells.map(() => null);
	const anchorOf = (id: string) => ANCHOR[id];
	const fits = (n: number, sea: SeaKind) => {
		for (const m of touching[n] ?? []) {
			const other = placed[m];
			if (other && Math.abs(warmth(other) - warmth(sea)) > 1) return false;
		}
		// A mythical sea and the one it lies against must meet, whichever is placed second.
		for (let m = 0; m < placed.length; m++) {
			const other = placed[m];
			if (!other) continue;
			if ((anchorOf(sea.id) === other.id || anchorOf(other.id) === sea.id) && !touching[n]?.has(m)) return false;
		}
		return true;
	};
	let tries = 0;
	const fill = (n: number, left: SeaKind[][]): boolean => {
		if (n === cells.length) return true;
		if (++tries > 4000) return false;
		const pool = n < home.length ? (left[0] as SeaKind[]) : (left[1] as SeaKind[]);
		for (const sea of shuffle([...pool], random)) {
			if (!fits(n, sea)) continue;
			placed[n] = sea;
			const rest = n < home.length ? [pool.filter((one) => one !== sea), left[1] as SeaKind[]] : [left[0] as SeaKind[], pool.filter((one) => one !== sea)];
			if (fill(n + 1, rest)) return true;
			placed[n] = null;
		}
		return false;
	};
	if (!fill(0, [near, far])) return null;
	return cells.map((_, n) => ({ id: (placed[n] as SeaKind).id, ...(at[n] as { x: number; z: number }) }));
};

/** The fixed fallback, should no try come right: the seas in order round the middle and out. Not met in practice. */
const plain = (seas: readonly SeaKind[]): Placed[] =>
	cellsWithin(FAR_RINGS)
		.slice(0, seas.length)
		.map((cell, n) => {
			const [x, z] = centre(cell);
			return { id: (seas[n] as SeaKind).id, x: Math.round(x), z: Math.round(z) };
		});

/**
 * The seas of a world on a seed: where each one's middle lies, the nearest the atlas's middle first. Given `one`, the
 * whole grid is that sea.
 */
export const layAtlas = (seed: string, seas: readonly SeaKind[], one?: string): Placed[] => {
	const random = mulberry(seedNumber(seed));
	if (one) return cellsWithin(ONE_RINGS).map((cell) => ({ id: one, ...(([x, z]) => ({ x, z }))(nudged(cell, random)) }));
	for (let n = 0; n < 60; n++) {
		const made = attempt(seas, random);
		if (made) return made.sort((a, b) => a.x * a.x + a.z * a.z - (b.x * b.x + b.z * b.z));
	}
	return plain(seas);
};
