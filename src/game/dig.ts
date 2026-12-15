/**
 * Digging, mining, draining and drilling: the ground lowered where it is dug, what comes up out of it, the tools that
 * do it, and oil drawn up by a rig's drill string.
 *
 * The seabed's own shape (seabed.ts `floorAt`) is a sum of long waves, the same for everyone, and the land's is the
 * scenery's (scenery.ts). What has been dug out of either is kept here as a field of offsets, how far below its own
 * height the ground now lies at each point of a lattice 0.6 m apart, in chunks of 16 by 16 points so a stroke of a
 * shovel touches one chunk or two and only those are drawn again. The seabed and the land read the field for every
 * question asked of the ground, so a hole is as deep to a swimmer, a walker, a fish and the camera as it looks.
 *
 * Nothing here draws or touches the page. Lengths are the game's units (one is 12 m).
 */
import type { ItemId } from "./props";
import { METRE } from "./world";

/**
 * The lattice: a point every 0.6 m, 16 to a chunk's side (9.6 m). `most` is as deep as the field holds (60 m): bedrock
 * (`bedrockAt`) lies a little above it everywhere, and no tool goes through that.
 */
export const DIG = { cell: 0.05, chunk: 16, most: 5 } as const;

// ── The ground on the way down ──────────────────────────────────────────────────────────────────────────────────────

export type LayerId = "sand" | "clay" | "stone" | "ore" | "bedrock";
/**
 * What lies under the ground's own height, layer on layer: loose sand (soil ashore), packed clay and silt, stone, the
 * deep ore-bearing rock, and bedrock under it all. Each from `top` (units under the ground's height) down; `hard` is
 * how much of it is as rock to a tool (0 sand to 1 the hardest a tool cuts); `shovel` whether a shovel bites it at all.
 */
export interface Layer {
	id: LayerId;
	top: number;
	hard: number;
	shovel: boolean;
	/** Its colour in the side of a hole. */
	paint: readonly [number, number, number];
}
export const LAYERS: readonly Layer[] = [
	{ id: "sand", top: 0, hard: 0, shovel: true, paint: [0.78, 0.66, 0.42] },
	{ id: "clay", top: 0.15, hard: 0.35, shovel: true, paint: [0.62, 0.34, 0.2] },
	{ id: "stone", top: 0.7, hard: 0.75, shovel: false, paint: [0.56, 0.56, 0.58] },
	{ id: "ore", top: 2, hard: 1, shovel: false, paint: [0.5, 0.24, 0.17] },
	{ id: "bedrock", top: Infinity, hard: Infinity, shovel: false, paint: [0.1, 0.1, 0.13] },
];
/**
 * How far under the ground's own height bedrock lies at a point of the world, units: some 50 m, rising and falling a
 * few metres from place to place.
 */
export const bedrockAt = (x: number, z: number) => Math.min(DIG.most - 0.02, 4.1 + 0.35 * Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.17 - 0.4) + 0.15 * Math.sin((x - z) * 0.53));
/** The layer at `depth` units under the ground's own height, with bedrock at `bed`. */
export const layerAt = (depth: number, bed: number): Layer => {
	if (depth >= bed - 0.004) return LAYERS[4] as Layer;
	let at = LAYERS[0] as Layer;
	for (const layer of LAYERS) if (depth >= layer.top && layer.id !== "bedrock") at = layer;
	return at;
};
/**
 * The colour of a hole's side or floor at `depth` (units under the ground's height) with bedrock at `bed`: what was on
 * top (`top`, the ground's own paint) for the first hand's breadth, then each layer's, blended a little at the joins;
 * bedrock dark at the bottom.
 */
export const layerTint = (depth: number, bed: number, top: readonly [number, number, number]): [number, number, number] => {
	if (depth <= 0.004) return [top[0], top[1], top[2]];
	if (depth >= bed - 0.01) return [...(LAYERS[4] as Layer).paint];
	const layer = layerAt(depth, bed);
	const n = LAYERS.indexOf(layer);
	const next = LAYERS[n + 1] as Layer;
	// Into the next layer's colour over the last 0.6 m above it, and the first hand's breadth from what was on top.
	const into = next.id === "bedrock" ? Math.max(0, Math.min(1, (depth - (bed - 0.08)) / 0.07)) : Math.max(0, Math.min(1, (depth - (next.top - 0.05)) / 0.05));
	const fresh = Math.min(1, depth / 0.02);
	const [a, b] = [layer.paint, next.paint];
	// Laid down in beds: each band of the layer a little lighter or darker than the next, and a dark seam where one
	// layer meets the one under it.
	const bed_ = 1 + 0.07 * Math.sin(depth * 97) * Math.sin(depth * 23 + 1);
	const seam = Math.abs(depth - layer.top) < 0.008 && layer.top > 0 ? 0.6 : 1;
	return [0, 1, 2].map((k) => top[k]! * (1 - fresh) + (a[k]! * (1 - into) + b[k]! * into) * fresh * bed_ * seam) as [number, number, number];
};

/** What a tool does: digs (sand first, rock slowly), mines (rock first), or pumps the sea out of a room. */
export type WorkKind = "dig" | "mine" | "pump";
export type WorkId = "shovel" | "dredge" | "pick" | "drill" | "pump";
export interface WorkTool {
	id: WorkId;
	name: string;
	/** The short word on its prompt. */
	verb: string;
	kind: WorkKind;
	/** Run on a battery pack (`charge`), not on the arm. */
	powered: boolean;
	/** How far round the point it works, units. */
	radius: number;
	/** How fast it lowers sand and rock at its middle, units a second. */
	sand: number;
	rock: number;
	/** How far from the eye it reaches, units. */
	reach: number;
	/** Share of a full battery used each second it runs. */
	drain: number;
	/** For a pump: cubic metres of sea a second. */
	pumps: number;
	about: string;
}
/**
 * The tools. A shovel moves sand at a person's pace (a metre deeper every two strokes or so) and soft rock a quarter as fast; a
 * suction dredge's hose takes sand away four times as fast on a battery. A pick breaks rock by hand, three times the shovel's pace; a rock
 * drill does it fast, and on a rig turns the drill string that reaches the oil. The hand pump empties a sealed room of
 * a cell's 6.75 m³ in about fourteen seconds of pumping.
 */
export const WORK_TOOLS: Record<WorkId, WorkTool> = {
	shovel: { id: "shovel", name: "Shovel", verb: "Dig", kind: "dig", powered: false, radius: 0.12, sand: 0.12, rock: 0.03, reach: 0.4, drain: 0, pumps: 0, about: "A long-handled shovel: sand and silt out of the bottom by hand; slow on rock" },
	dredge: { id: "dredge", name: "Suction dredge", verb: "Dredge", kind: "dig", powered: true, radius: 0.2, sand: 0.4, rock: 0.04, reach: 0.55, drain: 1 / 90, pumps: 0, about: "A hose and a battery pump that sucks the sand away: four shovels' worth" },
	pick: { id: "pick", name: "Pick", verb: "Mine", kind: "mine", powered: false, radius: 0.08, sand: 0.05, rock: 0.1, reach: 0.4, drain: 0, pumps: 0, about: "A miner's pick: breaks rock into stone, and ore where the ground is rich" },
	drill: { id: "drill", name: "Rock drill", verb: "Drill", kind: "mine", powered: true, radius: 0.1, sand: 0.1, rock: 0.35, reach: 0.5, drain: 1 / 60, pumps: 0, about: "A battery hammer drill: rock and ore fast, and on an oil rig it turns the drill string" },
	pump: { id: "pump", name: "Hand pump", verb: "Pump", kind: "pump", powered: false, radius: 0, sand: 0, rock: 0, reach: 0.3, drain: 0, pumps: 0.5, about: "A bilge pump and its hose: the sea out of a sealed room, a cell in a quarter of a minute" },
};
export const WORK_IDS = Object.keys(WORK_TOOLS) as WorkId[];
export const isWork = (id: string): id is WorkId => id in WORK_TOOLS;
/** A placed pump (a part of the kit, blocks.ts `pump`): cubic metres a second it takes out of the room it stands in, with power. */
export const PART_PUMPS = 2;
/** A battery pack's charge back each second, on the decks of home. */
export const RECHARGE = 1 / 20;

/** How fast a tool lowers ground that is `rock` (0 sand to 1 bare rock) at its middle, units a second. */
export const rateOf = (tool: WorkTool, rock: number) => tool.sand * (1 - rock) + tool.rock * rock;
/** How far a point `d` from the middle of a stroke is lowered, as a share of the middle's: a smooth bowl. */
export const falloff = (d: number, r: number) => (d >= r ? 0 : (1 - (d / r) ** 2) ** 2);

/** How tall the bands a hole's side is drawn in are (`sliceFace`): 0.36 m, so the layers show crisp in it. */
export const BAND = 0.03;

/** How much of a shaft's depth the ground a distance `d` from its middle goes down with: all of it across most of the tool's width, none at its edge. */
export const shaftWall = (d: number, r: number) => (d <= r * 0.72 ? 1 : d >= r ? 0 : 1 - (d - r * 0.72) / (r * 0.28));

/**
 * A face cut along level planes `step` apart (at whole multiples of it), so that a steep face, a hole's side, is in
 * bands one above another and each can be painted for the layer it is in. Faces lower than a step come back whole.
 * Each piece is handed to `emit` as its three corners; the cuts fall on the same points of an edge for both faces
 * that share it, so no gap opens between them.
 */
export const sliceFace = (a: readonly [number, number, number], b: readonly [number, number, number], c: readonly [number, number, number], step: number, emit: (p: [number, number, number], q: [number, number, number], r: [number, number, number]) => void) => {
	const lo = Math.min(a[1], b[1], c[1]);
	const hi = Math.max(a[1], b[1], c[1]);
	const first = Math.floor(lo / step) + 1;
	const last = Math.ceil(hi / step) - 1;
	if (!(step > 0) || first > last || last - first > 4000) {
		emit([...a], [...b], [...c]);
		return;
	}
	type P = [number, number, number];
	const cut = (p: P, q: P, y: number): P => {
		const t = (y - p[1]) / (q[1] - p[1]);
		return [p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t];
	};
	// The polygon left above each plane, from the bottom up: what is under the plane is a band, and goes out.
	let poly: P[] = [[...a], [...b], [...c]];
	const out = (band: P[]) => {
		for (let i = 1; i + 1 < band.length; i++) emit([...band[0]!], [...band[i]!], [...band[i + 1]!]);
	};
	for (let n = first; n <= last + 1 && poly.length >= 3; n++) {
		if (n > last) {
			out(poly);
			break;
		}
		const y = n * step;
		const [under, over]: [P[], P[]] = [[], []];
		for (let i = 0; i < poly.length; i++) {
			const [p, q] = [poly[i]!, poly[(i + 1) % poly.length]!];
			const [pu, qu] = [p[1] <= y, q[1] <= y];
			(pu ? under : over).push(p);
			if (pu !== qu) {
				const x = cut(p, q, y);
				under.push(x);
				over.push([...x]);
			}
		}
		if (under.length >= 3) out(under);
		poly = over;
	}
};

/** A save of the field: each chunk with anything dug in it, its place and its points in millimetres of units (rounded). */
export type DigSave = [number, number, number[]][];

const key = (cx: number, cz: number) => `${cx},${cz}`;

/** The ground dug out of the seabed: a lattice of offsets (zero or below), chunked. */
export const createDigField = (saved?: unknown) => {
	const { cell, chunk, most } = DIG;
	const chunks = new Map<string, Float32Array>();
	let stamp = 0;
	const get = (ix: number, iz: number) => {
		const data = chunks.get(key(Math.floor(ix / chunk), Math.floor(iz / chunk)));
		if (!data) return 0;
		return data[(((ix % chunk) + chunk) % chunk) * chunk + (((iz % chunk) + chunk) % chunk)] ?? 0;
	};
	const set = (ix: number, iz: number, v: number) => {
		const k = key(Math.floor(ix / chunk), Math.floor(iz / chunk));
		let data = chunks.get(k);
		if (!data) {
			if (v === 0) return;
			data = new Float32Array(chunk * chunk);
			chunks.set(k, data);
		}
		data[(((ix % chunk) + chunk) % chunk) * chunk + (((iz % chunk) + chunk) % chunk)] = v;
	};
	if (Array.isArray(saved))
		for (const row of saved as unknown[]) {
			if (!Array.isArray(row) || !Number.isInteger(row[0]) || !Number.isInteger(row[1]) || !Array.isArray(row[2])) continue;
			const values = row[2] as unknown[];
			if (values.length !== chunk * chunk) continue;
			const data = new Float32Array(chunk * chunk);
			values.forEach((v, n) => {
				data[n] = Number.isFinite(v) ? Math.max(-most, Math.min(0, Number(v) / 1000)) : 0;
			});
			chunks.set(key(row[0] as number, row[1] as number), data);
		}
	const at = (x: number, z: number) => {
		if (!chunks.size) return 0;
		const [fx, fz] = [x / cell, z / cell];
		const [ix, iz] = [Math.floor(fx), Math.floor(fz)];
		const [tx, tz] = [fx - ix, fz - iz];
		const [a, b, c, d] = [get(ix, iz), get(ix + 1, iz), get(ix, iz + 1), get(ix + 1, iz + 1)];
		return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
	};
	return {
		/** Goes up whenever anything is dug. */
		stamp: () => stamp,
		/** How many chunks have anything dug in them. */
		get size() {
			return chunks.size;
		},
		/** How far below its own height the ground lies at a point (zero, or below): between the lattice's points, smoothly. */
		at: (x: number, z: number) => at(x, z),
		/** The deepest the ground is dug anywhere in a box across the water: what the coarser ground must lie under there. */
		deepest(x0: number, z0: number, x1: number, z1: number) {
			if (!chunks.size) return 0;
			let low = 0;
			const [i0, i1, j0, j1] = [Math.floor(x0 / cell), Math.ceil(x1 / cell), Math.floor(z0 / cell), Math.ceil(z1 / cell)];
			for (let cx = Math.floor(i0 / chunk); cx <= Math.floor(i1 / chunk); cx++)
				for (let cz = Math.floor(j0 / chunk); cz <= Math.floor(j1 / chunk); cz++) {
					const data = chunks.get(key(cx, cz));
					if (!data) continue;
					for (let i = Math.max(i0, cx * chunk); i <= Math.min(i1, cx * chunk + chunk - 1); i++)
						for (let j = Math.max(j0, cz * chunk); j <= Math.min(j1, cz * chunk + chunk - 1); j++) low = Math.min(low, data[(i - cx * chunk) * chunk + (j - cz * chunk)] ?? 0);
				}
			return low;
		},
		/**
		 * Lowers the ground round a point by `depth` at its middle, less toward the rim (`falloff`), never past `most`
		 * under its own height. `hard` says how much of a point is rock (0 to 1), so what came out of it can be told
		 * apart. What was taken, in cubic metres of sand and of rock, and the chunks touched (to be drawn again).
		 */
		lower(x: number, z: number, r: number, depth: number, hard: (x: number, z: number) => number = () => 0, deepest: number = most, shaft = false) {
			let [sand, rock] = [0, 0];
			const touched = new Set<string>();
			if (!(r > 0) || !(depth > 0)) return { sand, rock, touched };
			const floorTo = -Math.min(most, Math.max(0, deepest));
			// Sunk as a shaft, the ground across the tool's width goes down together to the middle's next depth, flat at
			// the bottom and steep at the sides (`shaftWall`), rather than as a bowl that would narrow to a point.
			const bottom = shaft ? at(x, z) - depth : 0;
			for (let ix = Math.ceil((x - r) / cell); ix <= Math.floor((x + r) / cell); ix++)
				for (let iz = Math.ceil((z - r) / cell); iz <= Math.floor((z + r) / cell); iz++) {
					const d = Math.hypot(ix * cell - x, iz * cell - z);
					const w = falloff(d, r);
					if (w <= 0) continue;
					const was = get(ix, iz);
					const now = Math.max(floorTo, shaft ? Math.min(was, was - depth * w, bottom * shaftWall(d, r)) : was - depth * w);
					if (now >= was) continue;
					set(ix, iz, now);
					touched.add(key(Math.floor(ix / chunk), Math.floor(iz / chunk)));
					// Each point stands for a square of ground a lattice step on a side.
					const m3 = (was - now) * cell * cell * METRE ** 3;
					const h = Math.max(0, Math.min(1, hard(ix * cell, iz * cell)));
					sand += m3 * (1 - h);
					rock += m3 * h;
				}
			if (touched.size) stamp++;
			return { sand, rock, touched };
		},
		/** The chunks with anything dug in them, as their lattice's first point (`cx`, `cz` in chunks). */
		keys: () => [...chunks.keys()].map((k) => k.split(",").map(Number) as [number, number]),
		/** A chunk's offsets, point by point (x then z), or null with nothing dug in it. */
		chunk: (cx: number, cz: number) => chunks.get(key(cx, cz)) ?? null,
		/** Everything put back as it was. */
		reset() {
			chunks.clear();
			stamp++;
		},
		save: (): DigSave => [...chunks].filter(([, data]) => data.some((v) => v < 0)).map(([k, data]) => [...(k.split(",").map(Number) as [number, number]), [...data].map((v) => Math.round(v * 1000))]),
	};
};
export type DigField = ReturnType<typeof createDigField>;

// ── What comes up ───────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Cubic metres of each that make one thing in the bag. Sand is spoil, heaped aside: what it gives is what was in it
 * (a shell a cubic metre or so, a pearl one time in a hundred, now and then a piece of scrap). Rock breaks into stone,
 * a stone to half a cubic metre; where the ground is rich, ore comes out of it with the stone. Deep down, in the
 * ore-bearing rock over bedrock and nowhere else, an aquamarine (`gem`) turns up one time in fifty for each cubic metre
 * broken, by a drill or a pick or out of a cave's wall; in the clay something old now and then.
 */
export const YIELD = { stone: 0.5, ore: 0.9, shell: 1.2, pearl: 0.01, scrap: 0.04, gem: 0.02, relic: 0.02 } as const;
/** What has been dug and not yet come to a whole thing: carried from one stroke to the next. */
export interface Spoil {
	sand: number;
	rock: number;
	ore: number;
}
export const freshSpoil = (): Spoil => ({ sand: 0, rock: 0, ore: 0 });
/**
 * Adds what a stroke took (`sand` and `rock` in m³, `rich` the ore in the ground 0 to 1) to what is carried, and
 * takes out of it what has come to whole things. `roll` is a fair 0 to 1 (Math.random), for the finds in sand.
 */
export const spoilOut = (spoil: Spoil, sand: number, rock: number, rich: number, roll: () => number = Math.random, layer: LayerId = "sand") => {
	const out: Partial<Record<ItemId, number>> = {};
	const add = (id: ItemId, n: number) => {
		if (n > 0) out[id] = (out[id] ?? 0) + n;
	};
	spoil.sand += Math.max(0, sand);
	// Rich ground is part ore: as much of the rock as the ore in it, past the first fifth; the deep rock is richer, and
	// now and then an aquamarine comes out of it, or something old out of the clay.
	const oreShare = Math.max(0, Math.min(0.9, (rich - 0.2) * 1.2 + (layer === "ore" ? 0.35 : layer === "stone" ? 0.08 : 0)));
	if (rock > 0 && (layer === "ore" || layer === "clay")) {
		const r = roll();
		if (r < rock * (layer === "ore" ? YIELD.gem : YIELD.relic)) add(layer === "ore" ? "gem" : "scrap", 1);
	}
	spoil.rock += Math.max(0, rock) * (1 - oreShare);
	spoil.ore += Math.max(0, rock) * oreShare;
	const stones = Math.floor(spoil.rock / YIELD.stone);
	spoil.rock -= stones * YIELD.stone;
	add("stone", stones);
	const ores = Math.floor(spoil.ore / YIELD.ore);
	spoil.ore -= ores * YIELD.ore;
	add("ore", ores);
	// Each whole cubic metre of sand sifted turns up what it held.
	while (spoil.sand >= YIELD.shell) {
		spoil.sand -= YIELD.shell;
		add("shell", 1);
		const r = roll();
		if (r < YIELD.pearl) add("pearl", 1);
		else if (r < YIELD.pearl + YIELD.scrap) add("scrap", 1);
	}
	return out;
};


// ── Oil ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Seconds of drilling that bring up a shift's pumping (`RIG_PAY` at the richest), and the least oil worth drilling for. */
export const DRILL_SHIFT = 20;
export const DRY_HOLE = 0.12;
/**
 * Barrels a rig's drill string brings up in `seconds` over ground `rich` (0 to 1) in oil, of a shift's `pay`: nothing
 * over a dry hole, and over the richest ground a shift's worth in `DRILL_SHIFT` seconds.
 */
export const drillOil = (rich: number, seconds: number, pay: number) => (rich < DRY_HOLE ? 0 : ((Math.min(1, rich) - DRY_HOLE) / (1 - DRY_HOLE)) * pay * (Math.max(0, seconds) / DRILL_SHIFT));
/** Metres from a rig's head (across the water) its drill can be worked: on it, or swimming down its legs. */
export const RIG_DRILL = 0.6;
