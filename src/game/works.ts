/**
 * Structures: what is built freely (blocks.ts) stands in builds of their own, each on a grid of its own. A structure
 * has a frame, where the low corner of its cell 0, 0 lies across the water and how far it is turned (any angle, not
 * only a quarter), and holds its parts in cells of that grid, as one build of blocks.ts does. Height is the same for
 * all of them: a storey is a storey wherever it is, so a deck is at the level of the decks however it is turned.
 *
 * A foundation (a deck, a pontoon, ballast) set down where it fixes to nothing begins a structure of its own, turned
 * the way the builder looks; everything else is set down against what is already built: on a deck's edge, on a wall's
 * head, in a cell beside one. That is snapping (`snapIn`), worked out here so it can be tested without a page.
 *
 * Nothing here draws. Points are in the town's frame (the game's units, one is 12 m), with an `origin` added to every
 * frame for a build that is somewhere else (a friend's, beside their town).
 */
import { addTally, BLOCK, type BlockSave, type Blocks, type Cell, createBlocks, DECK_Y, EDGES, NO_TALLY, partOf, type Placed, RISE, type Slot, systemsFrom } from "./blocks";

/** Where a structure's grid lies: the low corner of its cell 0, 0 across the water, and how far it is turned (radians, as three.js turns about y). */
export interface Frame {
	x: number;
	z: number;
	yaw: number;
}
/** The first structure's: the base's own grid, as all of what was built lay before there were structures. */
export const BASE_FRAME: Frame = Object.freeze({ x: 0, z: 0, yaw: 0 });
const ZERO = Object.freeze({ x: 0, z: 0 });

/** A point across the water, in a frame's own terms (its grid's, before cells). */
export const toLocal = (f: Frame, x: number, z: number) => {
	const [dx, dz, c, s] = [x - f.x, z - f.z, Math.cos(f.yaw), Math.sin(f.yaw)];
	return { x: dx * c - dz * s, z: dx * s + dz * c };
};
/** A point of a frame's own, across the water in the town's frame. */
export const toWorld = (f: Frame, x: number, z: number) => {
	const [c, s] = [Math.cos(f.yaw), Math.sin(f.yaw)];
	return { x: f.x + x * c + z * s, z: f.z - x * s + z * c };
};
/** A way across the water (not a point), in a frame's own terms. */
export const wayIn = (f: Frame, dx: number, dz: number) => {
	const [c, s] = [Math.cos(f.yaw), Math.sin(f.yaw)];
	return { x: dx * c - dz * s, z: dx * s + dz * c };
};
/** A frame moved by `origin`: where it lies for a build that is not here (a friend's). */
export const shifted = (f: Frame, origin: { x: number; z: number }): Frame => (origin.x || origin.z ? { x: f.x + origin.x, z: f.z + origin.z, yaw: f.yaw } : f);
/** The cell of a frame a point is in. */
export const cellIn = (f: Frame, x: number, y: number, z: number): Cell => {
	const l = toLocal(f, x, z);
	return [Math.floor(l.x / BLOCK), Math.floor((y - DECK_Y) / RISE), Math.floor(l.z / BLOCK)];
};
/** The middle of a cell of a frame, in the town's frame. */
export const middleIn = (f: Frame, at: Cell) => {
	const w = toWorld(f, (at[0] + 0.5) * BLOCK, (at[2] + 0.5) * BLOCK);
	return { x: w.x, y: DECK_Y + (at[1] + 0.5) * RISE, z: w.z };
};
/** How high a cell's foot is, over the still water: the same in every frame. */
export const footOf = (at: Cell) => DECK_Y + at[1] * RISE;
/** The frame turned `yaw` whose cell 0, 0 has its middle at a point: where a structure begun there lies. */
export const frameAt = (x: number, z: number, yaw: number): Frame => {
	const h = BLOCK / 2;
	const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
	return { x: x - (h * c + h * s), z: z - (-h * s + h * c), yaw };
};
/** A frame's yaw that has its +z along a way across the water: a structure begun so faces whoever looks that way. */
export const yawAlong = (dx: number, dz: number) => Math.atan2(dx, dz);
/** The quarter of a frame a way across the water is nearest: 0 its +z, 1 its +x, as blocks.ts `EDGES` has them. */
export const quarterIn = (f: Frame, dx: number, dz: number) => {
	const l = wayIn(f, dx, dz);
	return ((Math.round(Math.atan2(l.x, l.z) / (Math.PI / 2)) % 4) + 4) % 4;
};

// ── Snapping ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** Parts a structure can be begun with: decks and what floats or sinks one. Anything else is set down on these. */
export const FOUNDATIONS: ReadonlySet<string> = new Set(["floor", "float", "ballast"]);
export const isFoundation = (id: string) => FOUNDATIONS.has(id);
/** Foundations that fill a cell: a pontoon's top, a block of ballast's, is a deck to what stands on it. */
const FILLED: ReadonlySet<string> = new Set(["float", "ballast"]);
/** What is in a slot of a cell of a structure, built or marked: the part's id, or null. */
export type Query = (x: number, y: number, z: number, slot: Slot) => string | null;
const SLOTS: readonly Slot[] = ["f", "c", "e0", "e1", "e2", "e3"];
const edge = (e: number) => `e${((e % 4) + 4) % 4}` as Slot;
/** What is in the edge between a cell and the next one over, on either's side of it. */
const edgeAt = (get: Query, x: number, y: number, z: number, e: number) => {
	const [ex, ez] = EDGES[((e % 4) + 4) % 4] ?? EDGES[0];
	return get(x, y, z, edge(e)) ?? get(x + ex, y, z + ez, edge(e + 2));
};
/** Whether a cell has a deck to stand on at its foot: a floor, or a pontoon (or ballast) filling the cell under it. */
const surface = (get: Query, x: number, y: number, z: number) => get(x, y, z, "f") !== null || FILLED.has(get(x, y - 1, z, "c") ?? "");
/** Whether any of a cell's four edges has a wall (or any edge part) in it, on either side of the line. */
const walled = (get: Query, x: number, y: number, z: number) => [0, 1, 2, 3].some((e) => edgeAt(get, x, y, z, e) !== null);
const SIDES6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;

/**
 * Whether a part would be fixed to what is built if it went in a slot of a cell: what it is set down on or against.
 * A deck goes out from a deck's edge, on top of walls (a ceiling), under walls or a machine, or on a pontoon; a
 * pontoon beside, over or under a pontoon or a deck; a wall (a window, a door, a rail…) along a deck's edge, on a
 * wall's head or under a ceiling; anything else that fills a cell (a roof, a stair, a machine) in a cell with
 * anything in it or beside one that has.
 */
export const fixedTo = (id: string, at: Cell, slot: Slot, get: Query): boolean => {
	const [x, y, z] = at;
	if (!partOf(id)) return false;
	const around = EDGES.map(([ex, ez]) => [x + ex, z + ez] as const);
	if (slot === "f") return around.some(([nx, nz]) => surface(get, nx, y, nz)) || FILLED.has(get(x, y - 1, z, "c") ?? "") || walled(get, x, y - 1, z) || walled(get, x, y, z) || get(x, y, z, "c") !== null;
	if (slot === "c" && FILLED.has(id))
		return (
			around.some(([nx, nz]) => FILLED.has(get(nx, y, nz, "c") ?? "") || get(nx, y + 1, nz, "f") !== null || get(nx, y, nz, "f") !== null) ||
			FILLED.has(get(x, y - 1, z, "c") ?? "") ||
			FILLED.has(get(x, y + 1, z, "c") ?? "") ||
			get(x, y + 1, z, "f") !== null ||
			get(x, y, z, "f") !== null
		);
	if (slot === "c") return SLOTS.some((one) => get(x, y, z, one) !== null) || walled(get, x, y, z) || SIDES6.some(([dx, dy, dz]) => SLOTS.some((one) => get(x + dx, y + dy, z + dz, one) !== null));
	const e = Number(slot[1]);
	const [ex, ez] = EDGES[e] ?? EDGES[0];
	return surface(get, x, y, z) || surface(get, x + ex, y, z + ez) || edgeAt(get, x, y - 1, z, e) !== null || get(x, y + 1, z, "f") !== null || get(x + ex, y + 1, z + ez, "f") !== null;
};

/** How near the aim a place must be to be snapped to, in the game's units: most of a cell (1.6 m). */
export const SNAP_REACH = 0.135;
/** How far from the middle of a cell, across it (a share of a cell each way), the aim is still "in the middle" of what is there. */
const MIDDLE = 0.25;
/** How much less height counts than distance across the water, in the nearness of a place to the aim. */
const UPRIGHT = 0.6;
export interface Snap {
	at: Cell;
	slot: Slot;
	/** How the part is turned there: which edge it is on, for a wall; for anything else the turn asked for. */
	turn: number;
	/** How near it is to the aim, less what is preferred about it: the nearest wins. */
	d: number;
}
/**
 * The place nearest a point (in a structure's own frame, `p`) that a part fixes to, among the cells round it: within
 * `SNAP_REACH`, its slot empty (and for a wall, the line it would stand on empty from either side). Where a wall
 * goes is the edge nearest; with the aim in the middle of a cell, the edge the builder faces (`turn`). `before` is
 * the cell the aim came from before it met what it struck: places in it are preferred, so a part goes on the near side.
 */
export const snapIn = (id: string, get: Query, p: { x: number; y: number; z: number }, want: { turn: number; before?: Cell | null }): Snap | null => {
	const part = partOf(id);
	if (!part) return null;
	const [cx, cy, cz] = [Math.floor(p.x / BLOCK), Math.floor((p.y - DECK_Y) / RISE), Math.floor(p.z / BLOCK)];
	const near = (ax: number, ay: number, az: number) => Math.hypot(ax - p.x, (ay - p.y) * UPRIGHT, az - p.z);
	const facing = ((want.turn % 4) + 4) % 4;
	// Looked at in the middle of a deck (or a machine) where the part would go itself, the place is taken: shown so,
	// not slid to the next place over. Toward its edge the aim snaps on out from it.
	if (part.slot !== "edge") {
		const slot: Slot = part.slot === "floor" ? "f" : "c";
		const [mx, mz] = [(cx + 0.5) * BLOCK, (cz + 0.5) * BLOCK];
		if (get(cx, cy, cz, slot) !== null && Math.abs(p.x - mx) < MIDDLE * BLOCK && Math.abs(p.z - mz) < MIDDLE * BLOCK) return { at: [cx, cy, cz], slot, turn: ((want.turn % 4) + 4) % 4, d: 0 };
	}
	let best: Snap | null = null;
	const offer = (at: Cell, slot: Slot, turn: number, d: number) => {
		const before = want.before;
		const pref = d - (before && before[0] === at[0] && before[1] === at[1] && before[2] === at[2] ? 0.02 : 0);
		if (d > SNAP_REACH || (best && best.d <= pref)) return;
		if (get(at[0], at[1], at[2], slot) !== null || !fixedTo(id, at, slot, get)) return;
		best = { at, slot, turn, d: pref };
	};
	for (let dy = -1; dy <= 1; dy++)
		for (let dx = -2; dx <= 2; dx++)
			for (let dz = -2; dz <= 2; dz++) {
				const at: Cell = [cx + dx, cy + dy, cz + dz];
				const [mx, foot, mz] = [(at[0] + 0.5) * BLOCK, DECK_Y + at[1] * RISE, (at[2] + 0.5) * BLOCK];
				if (part.slot === "floor") offer(at, "f", facing, near(mx, foot, mz));
				else if (part.slot === "fill") offer(at, "c", facing, near(mx, FILLED.has(id) ? foot + RISE / 2 : foot, mz));
				else
					for (let e = 0; e < 4; e++) {
						const [ex, ez] = EDGES[e] ?? EDGES[0];
						// The line taken from the other side already: a wall is not stood against a wall.
						if (get(at[0] + ex, at[1], at[2] + ez, edge(e + 2)) !== null) continue;
						// Faced, or on the deck's own side of its edge rather than out over the water, a little nearer.
						offer(at, edge(e), e, near(mx + (ex * BLOCK) / 2, foot, mz + (ez * BLOCK) / 2) - (e === facing ? 0.012 : 0) - (surface(get, at[0], at[1], at[2]) ? 0.004 : 0));
					}
			}
	return best;
};

// ── The structures ─────────────────────────────────────────────────────────────────────────────────────────────────

export interface Structure {
	id: number;
	frame: Frame;
	/** What is built in it. */
	blocks: Blocks;
	/** What is marked in it for the drones to build, and not built yet (game.ts keeps it from the drones' jobs). */
	plans: Blocks;
}
/** What is built, as saved: each structure's id, frame, and parts (blocks.ts `BlockSave`, cells of its own grid). */
export interface WorksSave {
	v: 2;
	s: [id: number, x: number, z: number, yaw: number, parts: BlockSave][];
}
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/**
 * Any save's build as structures: a save from before there were structures has one grid at the base's origin,
 * unturned, and is that structure (nothing moves); a save from since, checked; anything else, nothing built.
 */
export const migrateWorks = (saved: unknown): WorksSave => {
	if (Array.isArray(saved)) return { v: 2, s: [[0, 0, 0, 0, saved as BlockSave]] };
	const rows = saved && typeof saved === "object" ? (saved as { s?: unknown }).s : null;
	if (!Array.isArray(rows)) return { v: 2, s: [] };
	const out: WorksSave["s"] = [];
	for (const row of rows) {
		if (!Array.isArray(row) || !Number.isInteger(row[0]) || row[0] < 0 || !finite(row[1]) || !finite(row[2]) || !finite(row[3]) || !Array.isArray(row[4])) continue;
		if (out.some((one) => one[0] === row[0])) continue;
		out.push([row[0], row[1], row[2], row[3], row[4] as BlockSave]);
	}
	return { v: 2, s: out };
};
/** The parts of a save, wherever they are: for counting what is in it before it is set up. */
export const partsOfSave = (saved: unknown): BlockSave => migrateWorks(saved).s.flatMap((row) => row[4]);
const round6 = (v: number) => Math.round(v * 1e6) / 1e6;

type Box = readonly [number, number, number, number] | null;
/** Whether a point of a frame's own is within `pad` of the cells it has anything in. */
const inBox = (box: Box, x: number, z: number, pad: number) => !!box && x >= box[0] * BLOCK - pad && x <= (box[2] + 1) * BLOCK + pad && z >= box[1] * BLOCK - pad && z <= (box[3] + 1) * BLOCK + pad;
/** Whether a ray (in a frame's own terms, `d` a unit across the water or less) passes within `pad` of the cells it has anything in, within `far` of its start. */
const rayNearBox = (box: Box, from: { x: number; z: number }, d: { x: number; z: number }, far: number, pad: number) => {
	if (!box) return false;
	let [t0, t1] = [0, far];
	for (const [o, v, lo, hi] of [
		[from.x, d.x, box[0] * BLOCK - pad, (box[2] + 1) * BLOCK + pad],
		[from.z, d.z, box[1] * BLOCK - pad, (box[3] + 1) * BLOCK + pad],
	] as const) {
		if (Math.abs(v) < 1e-9) {
			if (o < lo || o > hi) return false;
			continue;
		}
		const [a, b] = [(lo - o) / v, (hi - o) / v];
		t0 = Math.max(t0, Math.min(a, b));
		t1 = Math.min(t1, Math.max(a, b));
		if (t0 > t1) return false;
	}
	return true;
};

/**
 * Every structure there is, from a save (either shape: `migrateWorks`). The first, id 0, is always there: the base's
 * own grid, at the town's origin, unturned. The rest come and stay (empty, they are not saved).
 */
export const createWorks = (saved?: unknown) => {
	const list: Structure[] = [];
	const byId = new Map<number, Structure>();
	let next = 1;
	const make = (id: number, frame: Frame, parts: BlockSave = []) => {
		const st: Structure = { id, frame: { x: frame.x, z: frame.z, yaw: frame.yaw }, blocks: createBlocks(parts, id), plans: createBlocks([], id) };
		list.push(st);
		byId.set(id, st);
		next = Math.max(next, id + 1);
		return st;
	};
	const rows = migrateWorks(saved).s;
	make(0, BASE_FRAME, rows.find((row) => row[0] === 0)?.[4] ?? []);
	for (const [id, x, z, yaw, parts] of rows) if (id !== 0) make(id, { x, z, yaw }, parts);
	/** How many structures have been begun since: so that `stamp` goes up with one begun empty. */
	let made = 0;

	/** The same questions, of what is built in every structure or of what is marked in every one. */
	const view = (pick: (st: Structure) => Blocks) => {
		const live = () => list.filter((st) => pick(st).size > 0);
		const api = {
			size: () => list.reduce((sum, st) => sum + pick(st).size, 0),
			/** Goes up whenever anything is put or taken anywhere. */
			stamp: () => list.reduce((sum, st) => sum + pick(st).stamp(), made),
			all: (): Placed[] => list.flatMap((st) => pick(st).all()),
			at: (s: number, x: number, y: number, z: number, slot: Slot) => {
				const st = byId.get(s);
				return st ? pick(st).at(x, y, z, slot) : null;
			},
			put: (s: number, x: number, y: number, z: number, id: string, turn = 0, colour = 0, born = 0, style = 0, pass = false, tier = 1, before = 0) => {
				const st = byId.get(s);
				return !!st && pick(st).put(x, y, z, id, turn, colour, born, style, pass, tier, before);
			},
			/** Raises a machine where it stands to a mark (blocks.ts `mark`). */
			mark: (s: number, x: number, y: number, z: number, slot: Slot, tier: number) => {
				const st = byId.get(s);
				return !!st && pick(st).mark(x, y, z, slot, tier);
			},
			take: (s: number, x: number, y: number, z: number, slot: Slot) => {
				const st = byId.get(s);
				return st ? pick(st).take(x, y, z, slot) : null;
			},
			/** The nearest strike along a ray across every structure (blocks.ts `cast`), and which structure it was in. */
			cast(from: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, reach: number, origin: { x: number; z: number } = ZERO, lift?: (x: number, z: number, y: number) => number) {
				let best: { hit: Placed; before: Cell; far: number; s: number } | null = null;
				const n = Math.hypot(dir.x, dir.y, dir.z) || 1;
				for (const st of live()) {
					const store = pick(st);
					const f = shifted(st.frame, origin);
					const [l, d] = [toLocal(f, from.x, from.z), wayIn(f, dir.x / n, dir.z / n)];
					if (!rayNearBox(store.box(), l, d, reach + 3, BLOCK)) continue;
					const down = lift
						? (x: number, z: number, y: number) => {
								const w = toWorld(f, x, z);
								return lift(w.x, w.z, y);
							}
						: undefined;
					const got = store.cast({ x: l.x, y: from.y, z: l.z }, { x: d.x, y: dir.y / n, z: d.z }, reach, ZERO, down);
					if (got && (!best || got.far < best.far)) best = { ...got, s: st.id };
				}
				return best;
			},
			/** The highest thing to stand on at a point among every structure, and whether any of them is in the way there (blocks.ts `underfoot`). */
			underfoot(x: number, z: number, feet: number, origin: { x: number; z: number } = ZERO, step?: number) {
				let top: number | null = null;
				let blocked = false;
				for (const st of live()) {
					const store = pick(st);
					const l = toLocal(shifted(st.frame, origin), x, z);
					if (!inBox(store.box(), l.x, l.z, BLOCK)) continue;
					const under = store.underfoot(l.x, l.z, feet, ZERO, step);
					if (under.top !== null && (top === null || under.top > top)) top = under.top;
					blocked ||= under.blocked;
				}
				return { top, blocked };
			},
			/** Whether anything built stops a swimmer at a point, or (`afoot`) a walker. */
			solidAt(x: number, y: number, z: number, origin: { x: number; z: number } = ZERO, afoot = false) {
				for (const st of live()) {
					const store = pick(st);
					const l = toLocal(shifted(st.frame, origin), x, z);
					if (inBox(store.box(), l.x, l.z, BLOCK) && store.solidAt(l.x, y, l.z, ZERO, afoot)) return true;
				}
				return false;
			},
			/** The room shut in from the sea that a point is in, if it is in one: its structure and cell. */
			roomAt(x: number, y: number, z: number, origin: { x: number; z: number } = ZERO): { s: number; at: Cell } | null {
				for (const st of live()) {
					const at = cellIn(shifted(st.frame, origin), x, y, z);
					if (pick(st).dry(at[0], at[1], at[2])) return { s: st.id, at };
				}
				return null;
			},
			dryAt: (x: number, y: number, z: number, origin: { x: number; z: number } = ZERO) => api.roomAt(x, y, z, origin) !== null,
			/** The room a point is in, if it is in one, and how full of the sea its cell there is (blocks.ts `water`): 0 pumped dry, 1 full. */
			wetAt(x: number, y: number, z: number, origin: { x: number; z: number } = ZERO): { s: number; at: Cell; water: number } | null {
				const room = api.roomAt(x, y, z, origin);
				const st = room ? byId.get(room.s) : undefined;
				return room && st ? { ...room, water: pick(st).water(room.at[0], room.at[1], room.at[2]) } : null;
			},
			/** The storeys with anything in them in the column of every structure a point is over. */
			stackAt(x: number, z: number, origin: { x: number; z: number } = ZERO): number[] {
				const out = new Set<number>();
				for (const st of live()) {
					const at = cellIn(shifted(st.frame, origin), x, 0, z);
					for (const y of pick(st).stack(at[0], at[2])) out.add(y);
				}
				return [...out].sort((a, b) => a - b);
			},
			/** What is at a point in any structure but one (`except`): for telling whether a part would go inside another build. */
			hitAt(x: number, y: number, z: number, origin: { x: number; z: number } = ZERO, except = -1) {
				for (const st of live()) {
					if (st.id === except) continue;
					const store = pick(st);
					const l = toLocal(shifted(st.frame, origin), x, z);
					if (!inBox(store.box(), l.x, l.z, BLOCK)) continue;
					const hit = store.hitAt(l.x, y, l.z, ZERO);
					if (hit) return hit;
				}
				return null;
			},
			/** All of it weighed against the sea together (blocks.ts `buoyancy`): each structure's weight and lift added. */
			buoyancy() {
				let [mass, lift, weightAt, liftAt, count, rooms] = [0, 0, 0, 0, 0, 0];
				for (const st of list) {
					const b = pick(st).buoyancy();
					[mass, lift, weightAt, liftAt, count, rooms] = [mass + b.mass, lift + b.lift, weightAt + b.weightHigh * b.mass, liftAt + b.liftHigh * b.lift, count + b.count, rooms + b.rooms];
				}
				const weightHigh = mass > 0 ? weightAt / mass : 0;
				const liftHigh = lift > 0 ? liftAt / lift : 0;
				return { mass, lift, spare: lift - mass, count, rooms, weightHigh, liftHigh, steady: lift > 0 && weightHigh <= liftHigh + 1.5 };
			},
			/** What all of it makes and uses in a day, and how many people that keeps (blocks.ts `systems`). */
			systems: () => systemsFrom(list.reduce((sum, st) => addTally(sum, pick(st).tally()), NO_TALLY)),
			/** What is under the water with open sea over it, in every structure (blocks.ts `settled`), and which each is in. */
			settled: (clock: number) => list.flatMap((st) => pick(st).settled(clock).map((one) => ({ ...one, s: st.id }))),
		};
		return api;
	};
	const built = view((st) => st.blocks);
	const plans = view((st) => st.plans);
	return {
		...built,
		/** What is marked for the drones, asked the same questions. */
		plans,
		list: (): readonly Structure[] => list,
		get: (id: number) => byId.get(id) ?? null,
		/** The first structure: the base's own grid. */
		base: () => byId.get(0) as Structure,
		/** A new structure, empty, with its grid where `frame` puts it. */
		add(frame: Frame) {
			made++;
			return make(next, frame);
		},
		/**
		 * Whether a part going in a slot of a cell of a structure (`s`, or -1 for one not begun yet, at `frame`) would be
		 * inside a part of another structure, built or marked: looked at across its floor, its fill, or along its wall.
		 */
		clash(s: number, frame: Frame, at: Cell, slot: Slot, origin: { x: number; z: number } = ZERO) {
			const foot = DECK_Y + at[1] * RISE;
			const points: [number, number, number][] = [];
			const k = [-0.36, 0, 0.36];
			if (slot === "f" || slot === "c") for (const a of k) for (const b of k) points.push([(at[0] + 0.5 + a) * BLOCK, slot === "f" ? foot + 0.004 : foot + RISE / 2, (at[2] + 0.5 + b) * BLOCK]);
			else {
				const [ex, ez] = EDGES[Number(slot[1])] ?? EDGES[0];
				for (const a of [-0.4, 0, 0.4]) for (const h of [0.3, 0.7]) points.push([(at[0] + 0.5 + (ex ? ex * 0.5 : a)) * BLOCK, foot + RISE * h, (at[2] + 0.5 + (ez ? ez * 0.5 : a)) * BLOCK]);
			}
			const f = shifted(frame, origin);
			return points.some(([x, y, z]) => {
				const w = toWorld(f, x, z);
				return built.hitAt(w.x, y, w.z, ZERO, s) !== null || plans.hitAt(w.x, y, w.z, ZERO, s) !== null;
			});
		},
		/**
		 * The place nearest a point (in the town's frame) that a part fixes to, in any structure (`snapIn`): places in
		 * the structure `hit` (the one the aim struck) are preferred. `turn` is how the part would be turned in a
		 * structure's frame, as the builder faces it there; `before` the cell the aim came from, in `hit`.
		 */
		snap(id: string, p: { x: number; y: number; z: number }, want: { turn: (f: Frame) => number; hit?: number; before?: Cell | null }, origin: { x: number; z: number } = ZERO) {
			let best: (Snap & { s: number }) | null = null;
			for (const st of list) {
				if (!st.blocks.size && !st.plans.size) continue;
				const f = shifted(st.frame, origin);
				const l = toLocal(f, p.x, p.z);
				if (!inBox(st.blocks.box(), l.x, l.z, 3 * BLOCK) && !inBox(st.plans.box(), l.x, l.z, 3 * BLOCK)) continue;
				const get: Query = (x, y, z, slot) => st.blocks.at(x, y, z, slot)?.id ?? st.plans.at(x, y, z, slot)?.id ?? null;
				const one = snapIn(id, get, { x: l.x, y: p.y, z: l.z }, { turn: want.turn(f), before: want.hit === st.id ? want.before : null });
				if (!one) continue;
				// The structure the aim struck is preferred: a part goes on what is looked at.
				const d = one.d - (want.hit === st.id ? 0.03 : 0);
				if (!best || d < best.d) best = { ...one, d, s: st.id };
			}
			return best;
		},
		save: (): WorksSave => ({ v: 2, s: list.filter((st) => st.id === 0 || st.blocks.size > 0).map((st) => [st.id, round6(st.frame.x), round6(st.frame.z), round6(st.frame.yaw), st.blocks.save()]) }),
	};
};
export type Works = ReturnType<typeof createWorks>;
