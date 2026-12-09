/**
 * Old saves into the free builder (docs/pivot-plan.md, "Save migration"). A base from before the pivot stood on hex
 * decks with builds on them; afterwards a base is only what is built with the kit. This turns one into the other, base
 * by base, in the plan's order:
 *
 * 1. The kit and the bar are kept.
 * 2. The home quay becomes the starter raft (`STARTER_RAFT`), laid round the cell the quay's middle was over.
 * 3. Kit parts that stood on a deck get a floor, legs and a pontoon under them; everything else on the decks is refunded.
 * 4. The refund is what the platforms, builds, levels, upper decks, rooms and domes cost, times `GIVES_BACK`, at the
 *    world's prices, in credits; a platform on order gives back what was paid for it.
 * 5. Bunk materials for half the settlers (rounded up) go to the store. The settlers are kept.
 * 6. Ore in the ports' store and in the mines' heaps goes to the store as ore; goods and the pens' catch are paid out.
 * 7. Anchors and foundations are tied to the structure; rigs, kelp, habitats and coral stay where they are.
 * 8. Crops, households, owners, the yard's tugs and the decks themselves are dropped, and the marks are counted again.
 * 9. Other bases' summaries are dropped, to be measured again when each is next played.
 *
 * Pure: it reads the old save's shapes and writes new ones, and keeps the old builds' prices as they were, so the old
 * tables can be deleted. bases.ts runs it on every world saved before `WORLD_VERSION`, as it is read.
 */
import type { BaseRecord, WorldSave } from "./bases";
import type { BlockSave } from "./blocks";
import type { Save } from "./game";
import { migrateWorks, type WorksSave } from "./works";
import type { ItemId } from "./saga";

/** One cell of the hex raft, as an old save kept it: instance, slot q and r, deck kind. */
type Berth = readonly [i: number, q: number, r: number, kind: number];
/**
 * A base as it was saved before the free builder: what it is now, with the hex decks and everything that stood on
 * them, hung under them and over them, and the town's old trade. Read here and nowhere else; none of it is written again.
 */
export type OldSave = Save & {
	play?: string;
	shipped?: number;
	berths?: Berth[];
	uses?: [number, string][];
	levels?: [number, number][];
	crops?: [number, number][];
	homes?: [number, number, number][];
	owners?: [number, number][];
	tugs?: number;
	ore?: number;
	goods?: number;
	orders?: [number, number, string, number, [ItemId, number][]?][];
	stock?: [number, number][];
	uppers?: [number, number][];
	storeys?: [number, number][];
	air?: [number, number, number][];
	firsts?: [number, number][];
	lowers?: number[];
	sea?: [number, string[]][];
	domes?: [number, number, number, string][];
	since?: [string, number][];
};
/** The old save's fields that are dropped as it is carried over. */
const DROPPED = ["play", "shipped", "berths", "uses", "levels", "crops", "homes", "owners", "tugs", "ore", "goods", "orders", "stock", "uppers", "storeys", "air", "firsts", "lowers", "sea", "domes", "since"] as const;
/** A base saved as it is now, with any old fields it still carries left behind. */
export const dropOld = (old: OldSave): Save => {
	const out: Record<string, unknown> = { ...old };
	for (const key of DROPPED) delete out[key];
	return out as unknown as Save;
};

/** What was given back for anything taken down (blocks.ts `GIVES_BACK`). */
export const GIVES_BACK = 0.75;
/** The old builds' and platforms' prices in credits at Medium, as world.ts had them, frozen here for the refund. */
export const OLD_PRICES: Readonly<Record<string, number>> = {
	grass: 8, house: 20, fish: 25, farm: 20, mine: 80, solar: 45, factory: 160, port: 240, comms: 50, drones: 70, school: 120, clinic: 140, hall: 250, market: 90, greenhouse: 75, tidal: 110, aquarium: 150, wind: 60, lighthouse: 110, station: 180,
	flotation: 30, street: 12, dock: 18,
};
/** What a level cost against the build: to level 2, 3, 4 and 5. */
export const OLD_LEVELS = [1.5, 3, 5, 8] as const;
/** An upper deck, a room hung under a deck, and a dome (a room and a half). */
export const OLD_UPPER = 60;
export const OLD_LOWER = 90;
export const OLD_DOME = OLD_LOWER * 1.5;
/** What a ship paid for a unit of goods, and what a bunk is made of (blocks.ts `COSTS`). */
export const OLD_GOODS = 16;
export const BUNK_ITEMS: readonly [ItemId, number][] = [
	["wood", 2],
	["kelp", 2],
];

type Row = BlockSave[number];
/** The starter raft: 5 × 4 pontoons straddling the waterline (cell y −2), decked over at y −1; rails on three sides, the fourth (−z) the ladder side; a panel, a tank, a bunk, a lamp, the workbench, the fuel tank, and a cleat and the crane on the open side. */
const RAFT: { x: [number, number]; z: [number, number]; pontoon: number; deck: number } = { x: [-2, 2], z: [-2, 1], pontoon: -2, deck: -1 };
export const STARTER_RAFT: BlockSave = (() => {
	const rows: Row[] = [];
	for (let x = RAFT.x[0]; x <= RAFT.x[1]; x++)
		for (let z = RAFT.z[0]; z <= RAFT.z[1]; z++) {
			rows.push([x, RAFT.pontoon, z, "float", 0, 0, 0, 0, 0]);
			rows.push([x, RAFT.deck, z, "floor", 0, 0, 0, 0, 0]);
			// Edges by turn: 0 is +z, 1 is +x, 3 is −x.
			if (z === RAFT.z[1]) rows.push([x, RAFT.deck, z, "rail", 0, 0, 0, 0, 0]);
			if (x === RAFT.x[1]) rows.push([x, RAFT.deck, z, "rail", 1, 0, 0, 0, 0]);
			if (x === RAFT.x[0]) rows.push([x, RAFT.deck, z, "rail", 3, 0, 0, 0, 0]);
		}
	const y = RAFT.deck;
	rows.push([-2, y, 1, "solar", 0, 0, 0, 0, 0], [-1, y, 1, "tank", 0, 0, 0, 0, 0], [0, y, 1, "bunk", 0, 0, 0, 0, 0], [1, y, 1, "workbench", 0, 0, 0, 0, 0], [2, y, 1, "fueltank", 0, 0, 0, 0, 0], [2, y, -2, "lamp", 0, 0, 0, 0, 0], [0, y, -2, "cleat", 2, 0, 0, 0, 0], [-2, y, -2, "crane", 2, 0, 0, 0, 0]);
	return rows;
})();

/** The parts that go along a cell's edge, and the one that lies at its foot: everything else fills the cell. */
const EDGE_IDS = new Set(["wall", "window", "door", "rail", "hull", "glass", "lock", "cleat"]);
const slotKey = (row: Row) => {
	const [x, y, z, id, turn] = row;
	const slot = id === "floor" ? "f" : EDGE_IDS.has(id) ? `e${((Number(turn ?? 0) % 4) + 4) % 4}` : "c";
	return `${x},${y},${z},${slot}`;
};
/** What stands on the water to walk on: a floor at the foot of its cell, a pontoon or ballast filling it. */
const STANDS = new Set(["floor", "float", "ballast"]);

const SQRT3 = Math.sqrt(3);
/** A kit cell's side in the raft's units (blocks.ts `BLOCK`), and the hex decks' spacing in them (a hex of corner radius 1, pointy at ±z). */
const CELL = 0.125;
/** Whether a point (in the raft's units, from a deck's middle) is on that deck. */
const onHex = (x: number, z: number) => Math.abs(x) <= SQRT3 / 2 && Math.abs(z) + Math.abs(x) / SQRT3 <= 1;
/** The middle of the deck at hex (q, r) in the town's own frame, the decks being laid out from the base's site as the old raft laid them. */
const hexMiddle = (q: number, r: number, site: { x: number; z: number }) => ({ x: site.x + SQRT3 * (q + r / 2), z: site.z + 1.5 * r });
/**
 * The kit columns over the deck at hex (q, r), counted from the quay's hex (q0, r0), whose middle is at `quay` in the
 * kit grid's frame. The kit's grid has its origin at the town frame's own (game.ts `GRID`), and the decks were laid
 * out from the base's site: the quay's middle is the site, not the grid's origin, wherever the site is not the origin.
 */
export const columnsOver = (q: number, r: number, q0 = 0, r0 = 0, quay = { x: 0, z: 0 }): string[] => {
	const [cx, cz] = [quay.x + SQRT3 * (q - q0 + (r - r0) / 2), quay.z + 1.5 * (r - r0)];
	const out: string[] = [];
	for (let x = Math.floor((cx - 1) / CELL); x <= Math.ceil((cx + 1) / CELL); x++)
		for (let z = Math.floor((cz - 1) / CELL); z <= Math.ceil((cz + 1) / CELL); z++) if (onHex((x + 0.5) * CELL - cx, (z + 0.5) * CELL - cz)) out.push(`${x},${z}`);
	return out;
};

/** What one base gives back: credits, and things into the colonist's store. */
export interface Refund {
	credits: number;
	items: [ItemId, number][];
}

/** The price of a build at a level: the build and every level raised to. */
const builtAt = (use: string, level: number) => {
	const base = OLD_PRICES[use] ?? 0;
	let total = base;
	for (let n = 1; n < Math.min(5, Math.max(1, level)); n++) total += base * (OLD_LEVELS[n - 1] ?? 8);
	return total;
};

/** One base's save, old to new, and what it gives back. `prices` is the mode's price multiplier. A save with no decks is already new and is left as it is. */
export const migrateBase = (old: OldSave, prices = 1): { save: Save; refund: Refund } => {
	if (!old.berths?.length && !old.uses?.length) return { save: dropOld(old), refund: { credits: 0, items: [] } };
	const uses = new Map(old.uses ?? []);
	const levels = new Map(old.levels ?? []);
	const quay = old.berths?.[0];
	const [q0, r0] = quay ? [quay[1], quay[2]] : [0, 0];
	// Where the quay's middle is in the kit's frame, and the cell that is in: the starter raft is laid round it.
	const quayAt = hexMiddle(q0, r0, old.site ?? { x: 0, z: 0 });
	const [ox, oz] = [Math.floor(quayAt.x / CELL), Math.floor(quayAt.z / CELL)];
	let credits = 0;
	const items = new Map<ItemId, number>();
	const give = (id: ItemId, n: number) => n > 0 && items.set(id, (items.get(id) ?? 0) + n);

	// 2. The quay becomes the starter raft: its parts go where nothing already stands. The old raft's grid is the base's
	// own structure (works.ts, id 0); any other structure is kept as it is.
	const works = migrateWorks(old.kit);
	const home = (works.s.find((row) => row[0] === 0)?.[4] ?? []) as Row[];
	const kit: Row[] = home.map((row) => [...row] as Row);
	const taken = new Set(kit.map(slotKey));
	const put = (row: Row) => {
		const key = slotKey(row);
		if (taken.has(key)) return;
		taken.add(key);
		kit.push(row);
	};
	for (const row of STARTER_RAFT) put([row[0] + ox, row[1], row[2] + oz, ...row.slice(3)] as Row);

	// 3. Kit parts on a deck get a floor under them, legs down to the raft's deck, and a pontoon at the waterline.
	const decks = new Set((old.berths ?? []).flatMap(([, q, r]) => columnsOver(q, r, q0, r0, quayAt)));
	const columns = new Map<string, number>();
	for (const row of home) {
		const col = `${row[0]},${row[2]}`;
		if (decks.has(col)) columns.set(col, Math.min(columns.get(col) ?? Infinity, Number(row[1])));
	}
	for (const [col, low] of columns) {
		if (low < 0) continue;
		const [x, z] = col.split(",").map(Number) as [number, number];
		const standing = home.some((row) => row[0] === x && row[2] === z && STANDS.has(row[3]) && Number(row[1]) === low);
		if (!standing) put([x, low, z, "floor", 0, 0, 0, 0, 0]);
		for (let y = low - 1; y > RAFT.pontoon; y--) put([x, y, z, "leg", 0, 0, 0, 0, 0]);
		put([x, RAFT.pontoon, z, "float", 0, 0, 0, 0, 0]);
	}

	// 4. Everything on the decks, given back in part. The quay's own Port was given, not bought: only its levels are.
	for (const [i] of old.berths ?? []) {
		const use = uses.get(i) ?? "bare";
		const level = levels.get(i) ?? 1;
		const isQuay = quay !== undefined && i === quay[0];
		const platform = use === "street" || use === "dock" ? OLD_PRICES[use] ?? 0 : isQuay ? 0 : (OLD_PRICES.flotation ?? 0);
		const build = use === "street" || use === "dock" || use === "bare" ? 0 : builtAt(use, level) - (isQuay ? (OLD_PRICES[use] ?? 0) : 0);
		credits += (platform + build) * GIVES_BACK * prices;
	}
	// Upper decks over each deck (one, or as many as are stacked), and the builds on them.
	for (const [j] of old.uppers ?? []) {
		const storeys = new Map(old.storeys ?? []).get(j) ?? 1;
		credits += OLD_UPPER * storeys * GIVES_BACK * prices;
		for (let n = 1; n <= storeys; n++) {
			const use = uses.get(100000 * n + j);
			if (use) credits += builtAt(use, levels.get(100000 * n + j) ?? 1) * GIVES_BACK * prices;
		}
	}
	credits += ((old.lowers ?? []).length + (old.sea ?? []).reduce((sum, [, fits]) => sum + fits.length, 0)) * OLD_LOWER * GIVES_BACK * prices;
	credits += (old.domes ?? []).reduce((sum, [, , level]) => sum + Math.max(1, level), 0) * OLD_DOME * GIVES_BACK * prices;
	// A platform on order is given back whole: what was paid, in credits and in kind.
	for (const [, , , paid, bill] of old.orders ?? []) {
		credits += paid;
		for (const [id, n] of bill ?? []) give(id, n);
	}

	// 5. A bunk for every two settlers.
	const settlers = Math.max(1, old.settlers ?? 1);
	for (const [id, n] of BUNK_ITEMS) give(id, n * Math.ceil(settlers / 2));

	// 6. Ore to the store; goods and the pens' catch paid out.
	give("ore", Math.floor(old.ore ?? 0));
	credits += (old.goods ?? 0) * OLD_GOODS * prices;
	for (const [i, held] of old.stock ?? []) {
		if (uses.get(i) === "mine") give("ore", Math.floor(held));
		else if (uses.get(i) === "fish") credits += held;
	}

	// 7. The seabed: anchors and foundations held decks, and now hold the structure (deck 0).
	const seabed = (old.seabed ?? []).map(([kind, x, z, deck]) => [kind, x, z, kind === "anchor" || kind === "foundation" ? 0 : deck] as Save["seabed"][number]);

	// 8. What the decks were is dropped; the marks are counted again.
	const save: Save = {
		...dropOld(old),
		seabed,
		settlers,
		kit: { v: 2, s: [[0, 0, 0, 0, kit], ...works.s.filter((row) => row[0] !== 0)] } satisfies WorksSave,
		marks: undefined,
	};
	return { save, refund: { credits: Math.round(credits), items: [...items] } };
};

/** A whole world, old to new: each base migrated, its refund into the shared purse and the colonist's store, and every summary dropped to be measured again. `prices` is the mode's. */
export const migrateWorld = (world: WorldSave, prices = 1): WorldSave => {
	let credits = 0;
	const store = new Map<ItemId, number>(world.body?.store ?? []);
	const bases: BaseRecord[] = world.bases.map((base) => {
		if (!base.save) return { ...base, summary: null };
		const { save, refund } = migrateBase(base.save as OldSave, prices);
		credits += refund.credits;
		for (const [id, n] of refund.items) store.set(id, (store.get(id) ?? 0) + n);
		return { ...base, save, summary: null };
	});
	return {
		...world,
		bases,
		shared: world.shared ? { ...world.shared, credits: world.shared.credits + credits } : world.shared,
		body: world.body ? { ...world.body, store: [...store] } : world.body,
	};
};
