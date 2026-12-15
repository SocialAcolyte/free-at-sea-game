/**
 * Tunnels and caves: the ground as a volume where it has been carved, so a tunnel can be cut sideways into a hillside
 * or an underwater cliff, under a roof that stays up. The dig field (dig.ts) lowers the ground's top and can make a
 * pit or a shaft but never an overhang; what is cut here is space taken out of the rock under the top, anywhere above
 * bedrock.
 *
 * The volume is a lattice of points `CAVE.cell` apart (0.05 units, 0.6 m: the dig field's own lattice, so a tunnel's
 * wall is as fine as a pit's, and a 3.4 m tunnel is some six points across), in chunks of 16³ points (9.6 m a side,
 * the dig field's chunk). Each point keeps how far it lies from carved space, signed (below 0 inside it), in an Int8
 * of 1/32 of a cell, clamped to four cells either way: 4 KB a chunk. A chunk exists only where something was carved;
 * everywhere else the rock is whole. Natural caves (`planCaves`) are not stored: they are a few rods said from the
 * world's seed, the same for everyone, and read as if carved.
 *
 * The ground itself is handed in (`CaveGround`): the top as dug, so it can sit on solid.ts or anything else, and the
 * top as it was, from which the layers are counted down (dig.ts `layerAt`) to bedrock, which nothing cuts.
 *
 * Nothing here draws (caveview.ts does). Lengths are the game's units (one is 12 m).
 */
import { bedrockAt, DIG, type Layer, type LayerId, layerAt, type Spoil, spoilOut, type WorkTool } from "./dig";
import type { ItemId } from "./props";
import { METRE } from "./world";

/** The lattice: a point every 0.6 m, 16 to a chunk's side; how far (cells) a point's distance to carved space is kept. */
export const CAVE = { cell: DIG.cell, chunk: 16, far: 4 } as const;
/** Steps of the stored distance in a cell (Int8: ±127 is ±4 cells). */
const Q = 127 / CAVE.far;

/** The ground the volume is cut out of, in the world's frame, units. */
export interface CaveGround {
	/** The top of the ground at a point, as dug (solid.ts `heightAt`). */
	top: (x: number, z: number) => number;
	/** Where the top was before anything was dug: the layers are counted down from it. `top` where not given. */
	bare?: (x: number, z: number) => number;
	/** How far under `bare` bedrock lies (dig.ts `bedrockAt` by default). */
	bedrock?: (x: number, z: number) => number;
}

/** A natural cave's passage: a rod from `a` to `b`, `r` round. */
export interface Passage {
	a: readonly [number, number, number];
	b: readonly [number, number, number];
	r: number;
}

/** Why a stroke cut nothing. */
export type CaveRefusal = "bedrock" | "hard" | "air";

export interface Carved {
	/** Cubic metres of sand (and soft ground) and of rock that came out. */
	sand: number;
	rock: number;
	/** The layer most of it came out of. */
	layer: LayerId | null;
	/** What came up, through dig.ts `spoilOut` (with a `spoil` handed in). */
	items: Partial<Record<ItemId, number>>;
	/** Null when something was cut; else why not. */
	refused: CaveRefusal | null;
	/** Chunks whose mesh changed, as [cx, cy, cz]. */
	remesh: [number, number, number][];
}

/** A chunk of a save: its place, and its points run-length coded as value, count, value, count… */
export type CaveChunkSave = [number, number, number, number[]];
/** A save of the volume: each chunk with anything carved in it (`c`), and the mouths where tunnels open to the day (`m`, [x, y, z, r]). */
export interface CaveSave {
	c: CaveChunkSave[];
	m: [number, number, number, number][];
}
/** A ball of carved space that reaches the ground's top: where the land's and the seabed's own faces are cut away (caveview.ts). */
export interface Mouth {
	x: number;
	y: number;
	z: number;
	r: number;
}
/**
 * As many mouths as are kept. Past it, the one standing closest to another goes (it cuts little the other does not),
 * never simply the oldest: a tunnel stays open at its entrance however much has been dug since.
 */
export const MOUTHS_KEPT = 1024;
/** The four ways round a body, for `floorIn`'s width; and the heights its sides are felt at. */
const SIDES = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1],
] as const;
const FLANKS = [0.06, 0.12] as const;

const key = (cx: number, cy: number, cz: number) => `${cx},${cy},${cz}`;
const unkey = (k: string) => k.split(",").map(Number) as [number, number, number];

/** A rod's distance: below 0 inside it. */
const rodDistance = (x: number, y: number, z: number, p: Passage) => {
	const [bx, by, bz] = [p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]];
	const [px, py, pz] = [x - p.a[0], y - p.a[1], z - p.a[2]];
	const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1)));
	return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - p.r;
};

/** Run-length codes a chunk's points. */
const pack = (data: Int8Array) => {
	const out: number[] = [];
	for (let n = 0; n < data.length; ) {
		const v = data[n]!;
		let run = 1;
		while (n + run < data.length && data[n + run] === v) run++;
		out.push(v, run);
		n += run;
	}
	return out;
};
const unpack = (runs: readonly unknown[], size: number): Int8Array | null => {
	const data = new Int8Array(size).fill(127);
	let n = 0;
	for (let r = 0; r + 1 < runs.length; r += 2) {
		const [v, count] = [Number(runs[r]), Number(runs[r + 1])];
		if (!Number.isInteger(v) || !Number.isInteger(count) || count < 1 || n + count > size) return null;
		data.fill(Math.max(-127, Math.min(127, v)), n, n + count);
		n += count;
	}
	return n === size ? data : null;
};

export const createCaves = (ground: CaveGround, saved?: unknown) => {
	const { cell, chunk, far } = CAVE;
	const size = chunk * chunk * chunk;
	const bare = ground.bare ?? ground.top;
	const bedrock = ground.bedrock ?? bedrockAt;
	const chunks = new Map<string, Int8Array>();
	const natural: { p: Passage; lo: [number, number, number]; hi: [number, number, number] }[] = [];
	let stamp = 0;
	/** Mouths cut by strokes (saved), and those of the natural caves (said again from the seed). */
	const mouths: Mouth[] = [];
	const wildMouths: Mouth[] = [];
	/** Both lists as one, made again only when either changes (asked for every frame). */
	let allMouths: readonly Mouth[] = mouths;
	let mouthsDirty = false;
	const addMouth = (m: Mouth, into: Mouth[]) => {
		// A stroke at a mouth moves its ball a little: one well inside another's ball, and no wider, adds nothing to it.
		for (const o of into) if (o.r >= m.r - 1e-6 && Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z) < Math.max(0.04, 0.5 * o.r)) return;
		into.push(m);
		mouthsDirty = true;
		if (into.length <= MOUTHS_KEPT) return;
		// Too many: the one nearest another goes, and of the two the smaller.
		let [worst, gap] = [0, Infinity];
		for (let a = 0; a < into.length; a++)
			for (let b = a + 1; b < into.length; b++) {
				const [p, q] = [into[a] as Mouth, into[b] as Mouth];
				const d = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) - Math.min(p.r, q.r);
				if (d < gap) [worst, gap] = [p.r < q.r ? a : b, d];
			}
		into.splice(worst, 1);
	};
	// Saves made before mouths were kept are a bare list of chunks.
	const old = Array.isArray(saved) ? saved : null;
	const rows = old ?? (saved && typeof saved === "object" && Array.isArray((saved as { c?: unknown }).c) ? (saved as { c: unknown[] }).c : []);
	const savedMouths = !old && saved && typeof saved === "object" && Array.isArray((saved as { m?: unknown }).m) ? (saved as { m: unknown[] }).m : [];
	for (const m of savedMouths) if (Array.isArray(m) && m.length === 4 && m.every((v) => Number.isFinite(v)) && Number(m[3]) > 0) addMouth({ x: Number(m[0]), y: Number(m[1]), z: Number(m[2]), r: Number(m[3]) }, mouths);
	{
		for (const row of rows as unknown[]) {
			if (!Array.isArray(row) || row.length !== 4 || !row.slice(0, 3).every(Number.isInteger) || !Array.isArray(row[3])) continue;
			const data = unpack(row[3] as unknown[], size);
			if (data) chunks.set(key(row[0] as number, row[1] as number, row[2] as number), data);
		}
	}
	const local = (i: number) => ((i % chunk) + chunk) % chunk;
	const slot = (i: number, j: number, k: number) => local(i) + chunk * (local(j) + chunk * local(k));
	const chunkOf = (i: number) => Math.floor(i / chunk);
	/** The stored distance to carved space at a lattice point, units (`far` cells where nothing was carved near). */
	const stored = (i: number, j: number, k: number) => {
		const data = chunks.get(key(chunkOf(i), chunkOf(j), chunkOf(k)));
		return data ? (data[slot(i, j, k)]! / Q) * cell : far * cell;
	};
	/** The natural caves' distance at a point of the world, units: far off them. */
	const wild = (x: number, y: number, z: number) => {
		let d = far * cell;
		for (const n of natural) {
			if (x < n.lo[0] || y < n.lo[1] || z < n.lo[2] || x > n.hi[0] || y > n.hi[1] || z > n.hi[2]) continue;
			d = Math.min(d, rodDistance(x, y, z, n.p));
		}
		return d;
	};
	/** Distance to carved space at a lattice point, stored and natural together. */
	const pointCarved = (i: number, j: number, k: number) => Math.min(stored(i, j, k), natural.length ? wild(i * cell, j * cell, k * cell) : far * cell);
	/** Distance to carved space anywhere: the lattice's trilinearly, and the natural caves' exactly. */
	const carvedDist = (x: number, y: number, z: number) => {
		let d = far * cell;
		if (chunks.size) {
			const [fx, fy, fz] = [x / cell, y / cell, z / cell];
			const [i, j, k] = [Math.floor(fx), Math.floor(fy), Math.floor(fz)];
			const [tx, ty, tz] = [fx - i, fy - j, fz - k];
			const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
			const row = (jj: number, kk: number) => lerp(stored(i, jj, kk), stored(i + 1, jj, kk), tx);
			d = lerp(lerp(row(j, k), row(j + 1, k), ty), lerp(row(j, k + 1), row(j + 1, k + 1), ty), tz);
		}
		return natural.length ? Math.min(d, wild(x, y, z)) : d;
	};
	/** Whether a point lies at or under bedrock. */
	const inBedrock = (x: number, y: number, z: number) => bare(x, z) - y >= bedrock(x, z) - 0.004;
	/**
	 * The rock's density at a point: below 0 inside rock, above 0 in the open (air, water, or carved space). Under the
	 * ground's top and outside every carved space; bedrock is never carved out.
	 */
	const densityAt = (x: number, y: number, z: number) => {
		const s = y - ground.top(x, z);
		if (s >= 0 || (!chunks.size && !natural.length)) return s;
		if (inBedrock(x, y, z)) return s;
		return Math.max(s, -carvedDist(x, y, z));
	};
	const densityRock = (x: number, y: number, z: number) => densityAt(x, y, z) < 0;
	/** How much of the stretch of lattice round a point is rock, 0 to 1, from its density. */
	const fill = (s: number) => Math.max(0, Math.min(1, 0.5 - s / cell));
	return {
		/** Goes up whenever anything is carved. */
		stamp: () => stamp,
		/** How many chunks have anything carved in them. */
		get size() {
			return chunks.size;
		},
		/** Whether any carved or natural space exists at all: when not, the ground is just its top. */
		get any() {
			return chunks.size > 0 || natural.length > 0;
		},
		densityAt,
		/** Whether a point is inside rock: under the ground's top and not in carved space. */
		insideRock: (x: number, y: number, z: number) => densityAt(x, y, z) < 0,
		/** Whether a point under the ground's top lies in carved space (a tunnel, a cave): open, though the ground's top is over it. */
		carvedAt: (x: number, y: number, z: number) => {
			if (!chunks.size && !natural.length) return false;
			return y < ground.top(x, z) && !inBedrock(x, y, z) && carvedDist(x, y, z) < 0;
		},
		/** Distance to carved space at a point, units, below 0 in it (`far` cells off it). */
		carvedDist,
		/** The same at a lattice point, exactly, for the mesher. */
		pointCarved,
		/**
		 * Cuts a ball `r` round a point out of the rock with a tool: only what the tool can cut (the shovel and the dredge
		 * no stone, nothing bedrock), and what came out of it as dig.ts says (`spoilOut` with the `spoil` carried from
		 * stroke to stroke, `rich` the ore in the ground, 0 to 1). The chunks to draw again come back with it.
		 */
		carve(x: number, y: number, z: number, r: number, tool: WorkTool, spoil?: Spoil, rich = 0, roll: () => number = Math.random): Carved {
			const out: Carved = { sand: 0, rock: 0, layer: null, items: {}, refused: null, remesh: [] };
			if (!(r > 0)) return { ...out, refused: "air" };
			const by = new Map<LayerId, number>();
			const remesh = new Set<string>();
			let [hitBed, hitHard, any, opens] = [false, false, false, false];
			const reach = r + far * cell;
			const m3 = cell * cell * cell * METRE ** 3;
			for (let k = Math.ceil((z - reach) / cell); k <= Math.floor((z + reach) / cell); k++)
				for (let i = Math.ceil((x - reach) / cell); i <= Math.floor((x + reach) / cell); i++) {
					const [px, pz] = [i * cell, k * cell];
					const top = ground.top(px, pz);
					const [b, bed] = [bare(px, pz), bedrock(px, pz)];
					for (let j = Math.ceil((y - reach) / cell); j <= Math.floor((y + reach) / cell); j++) {
						const py = j * cell;
						const d = Math.hypot(px - x, py - y, pz - z) - r;
						// Cut up to the top: a mouth, where the ground's own faces must open.
						if (d < 0 && py >= top - cell) opens = true;
						// Over the top there is nothing to cut, and nothing to keep a distance for.
						if (py > top + 2 * cell) continue;
						if (d >= far * cell) continue;
						const depth = b - py;
						const layer: Layer = layerAt(Math.max(0, depth), bed);
						if (layer.id === "bedrock") {
							if (d < 0) hitBed = true;
							continue;
						}
						if (!layer.shovel && tool.kind === "dig") {
							if (d < 0) hitHard = true;
							continue;
						}
						const was = stored(i, j, k);
						if (d >= was) continue;
						// The share of rock round the point, before and after: what came out of it.
						const s0 = Math.max(py - top, -Math.min(was, natural.length ? wild(px, py, pz) : far * cell));
						const s1 = Math.max(py - top, -Math.min(d, natural.length ? wild(px, py, pz) : far * cell));
						const took = (fill(s0) - fill(s1)) * m3;
						const kk = key(chunkOf(i), chunkOf(j), chunkOf(k));
						const q = Math.max(-127, Math.min(127, Math.round((d / cell) * Q)));
						let data = chunks.get(kk);
						// A chunk is made only for a point it changes: none stands empty.
						if (q >= (data ? data[slot(i, j, k)]! : 127)) continue;
						if (!data) {
							data = new Int8Array(size).fill(127);
							chunks.set(kk, data);
						}
						data[slot(i, j, k)] = q;
						for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (let e = -1; e <= 1; e++) remesh.add(key(chunkOf(i + a), chunkOf(j + c), chunkOf(k + e)));
						if (took > 0) {
							any = true;
							const hard = layer.hard;
							out.sand += took * (1 - hard);
							out.rock += took * hard;
							by.set(layer.id, (by.get(layer.id) ?? 0) + took);
						}
					}
				}
			out.remesh = [...remesh].map(unkey);
			if (remesh.size) stamp++;
			if (opens && remesh.size) addMouth({ x, y, z, r }, mouths);
			if (!any) {
				out.refused = hitBed ? "bedrock" : hitHard ? "hard" : "air";
				return out;
			}
			out.layer = [...by].sort((p, q) => q[1] - p[1])[0]?.[0] ?? null;
			if (spoil) out.items = spoilOut(spoil, out.sand, out.rock, rich, roll, out.layer ?? "sand");
			return out;
		},
		/** Adds natural caves (`planCaves`): read as carved, never stored or saved. */
		addNatural(passages: readonly Passage[]) {
			for (const p of passages) {
				const pad = p.r + far * cell;
				// A passage whose end reaches the top opens there.
				for (const e of [p.a, p.b]) if (e[1] + p.r > ground.top(e[0], e[2]) - cell) addMouth({ x: e[0], y: e[1], z: e[2], r: p.r }, wildMouths);
				natural.push({ p, lo: [Math.min(p.a[0], p.b[0]) - pad, Math.min(p.a[1], p.b[1]) - pad, Math.min(p.a[2], p.b[2]) - pad], hi: [Math.max(p.a[0], p.b[0]) + pad, Math.max(p.a[1], p.b[1]) + pad, Math.max(p.a[2], p.b[2]) + pad] });
			}
			if (passages.length) stamp++;
		},
		/** Where tunnels and caves open to the day, the natural caves' too: the balls to cut the ground's own faces away in. */
		mouths: (): readonly Mouth[] => {
			if (mouthsDirty) [allMouths, mouthsDirty] = [wildMouths.length ? [...mouths, ...wildMouths] : mouths, false];
			return allMouths;
		},
		/**
		 * The floor of a tunnel to stand on at a point, for a walker whose feet are at `y`: the highest top of rock at most
		 * `up` over the feet (a step) and `down` under them, with `room` of carved space over it. Null where no tunnel is
		 * there (the ground's top is the floor, as ever) or it is too low to stand in. With `wide`, the body is that
		 * wide: a floor hard by a wall is none, so the face is kept off the rock.
		 */
		floorIn(x: number, y: number, z: number, up = 0.06, down = 0.3, room = 0.14, wide = 0): number | null {
			if (!chunks.size && !natural.length) return null;
			for (let f = y + up; f >= y - down; f -= 0.01) {
				if (!densityRock(x, f - 0.005, z) || densityRock(x, f + 0.01, z)) continue;
				if (carvedDist(x, f + 0.03, z) >= 0 || f + 0.03 >= ground.top(x, z)) return null;
				for (let h = 0.04; h <= room; h += 0.04) if (densityRock(x, f + h, z)) return null;
				if (wide > 0) for (const [dx, dz] of SIDES) for (const h of FLANKS) if (h <= room && densityRock(x + dx * wide, f + h, z + dz * wide)) return null;
				return f;
			}
			return null;
		},
		/** The natural caves' passages. */
		passages: () => natural.map((n) => n.p),
		/**
		 * Every chunk that may have a carved face in it, as [cx, cy, cz]: the carved ones and their neighbours (a face
		 * belongs to the chunk its grid edge starts in), and those the natural caves pass through.
		 */
		keys(): [number, number, number][] {
			const all = new Set<string>();
			for (const k of chunks.keys()) {
				const [cx, cy, cz] = unkey(k);
				for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) all.add(key(cx + a, cy + b, cz + c));
			}
			for (const n of natural)
				for (let cx = Math.floor(n.lo[0] / cell / chunk) - 1; cx <= Math.floor(n.hi[0] / cell / chunk); cx++)
					for (let cy = Math.floor(n.lo[1] / cell / chunk) - 1; cy <= Math.floor(n.hi[1] / cell / chunk); cy++)
						for (let cz = Math.floor(n.lo[2] / cell / chunk) - 1; cz <= Math.floor(n.hi[2] / cell / chunk); cz++) all.add(key(cx, cy, cz));
			return [...all].map(unkey);
		},
		/** Whether a chunk holds anything carved (natural caves aside). */
		has: (cx: number, cy: number, cz: number) => chunks.has(key(cx, cy, cz)),
		/** The ground handed in. */
		ground: { top: ground.top, bare, bedrock },
		/** Everything put back as it was (the natural caves stay). */
		reset() {
			chunks.clear();
			mouths.length = 0;
			mouthsDirty = true;
			stamp++;
		},
		save: (): CaveSave => ({
			c: [...chunks].filter(([, data]) => data.some((v) => v < 127)).map(([k, data]) => [...unkey(k), pack(data)]),
			m: mouths.map((m) => [m.x, m.y, m.z, m.r].map((v) => Math.round(v * 1e4) / 1e4) as [number, number, number, number]),
		}),
	};
};
export type Caves = ReturnType<typeof createCaves>;

// ── Natural caves ───────────────────────────────────────────────────────────────────────────────────────────────────

/** A fair 0 to 1 from a whole number (mulberry32). */
const rng = (seed: number) => {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

/** A place a cave might be: a point on an island's hillside or an underwater cliff, and which way is out of it. */
export interface CaveSpot {
	x: number;
	z: number;
	/** The way out of the hill, across the water (need not be unit length). */
	out: readonly [number, number];
}

/** How rare: one place in so many gets a cave. */
export const CAVE_ODDS = 6;

/**
 * The natural caves of a world, from its seed and the places a cave might open (`spots`, a few per island and cliff):
 * about one in `CAVE_ODDS`, each a winding passage some 40 to 90 m long running in from its mouth and down, a chamber
 * at its end, kept well above bedrock. The same seed and places give the same caves for everyone.
 */
export const planCaves = (seed: number, spots: readonly CaveSpot[], ground: CaveGround): Passage[] => {
	const bedrock = ground.bedrock ?? bedrockAt;
	const bare = ground.bare ?? ground.top;
	const passages: Passage[] = [];
	for (const spot of spots) {
		// Each place's own roll, from the seed and where it is: the same place gives the same cave whatever else is asked.
		const roll = rng(Math.imul(seed, 2654435761) ^ Math.imul(Math.round(spot.x * 97), 31) ^ Math.imul(Math.round(spot.z * 89), 7919));
		if (Math.floor(roll() * CAVE_ODDS) !== 0) continue;
		const len = Math.hypot(spot.out[0], spot.out[1]) || 1;
		// In: against the way out.
		let [dx, dz] = [-spot.out[0] / len, -spot.out[1] / len];
		const mouth = ground.top(spot.x, spot.z);
		let at: [number, number, number] = [spot.x, mouth - 0.12, spot.z];
		const legs = 4 + Math.floor(roll() * 4);
		for (let leg = 0; leg < legs; leg++) {
			const turn = (roll() - 0.5) * 0.9;
			[dx, dz] = [dx * Math.cos(turn) - dz * Math.sin(turn), dx * Math.sin(turn) + dz * Math.cos(turn)];
			const step = 0.6 + roll() * 0.4;
			const fall = -(0.05 + roll() * 0.25);
			const [nx, nz] = [at[0] + dx * step, at[2] + dz * step];
			// Never nearer bedrock than a third of the way down to it, nor out of the top.
			const floor = bare(nx, nz) - bedrock(nx, nz) * 0.66;
			const ny = Math.max(floor, Math.min(ground.top(nx, nz) - 0.25, at[1] + fall));
			const r = 0.12 + roll() * 0.06 + (leg === legs - 1 ? 0.1 : 0);
			// Each leg starts where the last ended: the same point, so a cave's legs can be told as one.
			const b: [number, number, number] = [nx, ny, nz];
			passages.push({ a: at, b, r });
			at = b;
		}
	}
	return passages;
};
