/**
 * Where a thing stands, and what that does: what its neighbours add or take, how far power reaches, whether a dock
 * still has water beside it, and how crowded the harbour is. Plain arithmetic with nothing drawn: the game hands it
 * the decks as a graph and reads back, for each, its numbers and the reasons in words.
 */
import type { Use } from "./economy";
import { shown } from "./world";

/** Decks power travels from where it is made. Stepping onto a street is free: streets carry it as far as they run. */
export const POWER_REACH = 3;
/** What an off-grid fish pen, mine, factory, aquarium or station still manages by hand. */
export const OFF_GRID = 0.25;
/** Mood a house with no power line loses. */
export const DARK_HOUSE = -0.12;
/** Metres from a seabed rig that its power comes ashore, and that its spill reaches pens, houses, reefs and kelp. */
export const RIG_REACH = 6;
export const RIG_FOUL = 8;
/** Metres from a mining deck that a habitat, coral nursery or kelp farm is spoiled. */
export const MINE_FOUL = 4;
/** What a fish pen loses for each neighbour that fouls its water, and the least it keeps. */
export const PEN_BY_MINE = 0.25;
export const PEN_BY_FACTORY = 0.15;
export const PEN_BY_RIG = 0.25;
export const PEN_LEAST = 0.25;
/** A reef (habitat or coral) within this many metres of a pen feeds it. */
export const REEF_REACH = 7;
export const REEF_NEAR = 0.08;
export const REEF_NEAR_MOST = 0.24;
/** A farm beside heavy works, and beside a fish pen (fish meal). */
export const FARM_BY_WORKS = 0.2;
export const FARM_BY_PEN = 0.1;
export const FARM_LEAST = 0.4;
/** A factory beside a mine or a port: ore and goods go straight across. */
export const FACTORY_BY_LINK = 0.1;
/** What a house feels from each neighbour, and the most either way. */
export const HOUSE_BY: Partial<Record<Use, number>> = { mine: -0.06, factory: -0.05, grass: 0.03, school: 0.03, clinic: 0.03, aquarium: 0.02 };
export const HOUSE_BY_BUSY_PORT = -0.04;
export const HOUSE_BY_RIG = -0.04;
export const HOUSE_WORST = -0.15;
export const HOUSE_BEST = 0.12;
/** Mood the whole town loses for each reef or kelp bed spoiled, and the most. */
export const FOULED_MOOD = 0.02;
export const FOULED_MOST = 0.1;
/** Ships a port (per level's worth) and a working dock can turn round, and what makes traffic. */
export const PORT_BERTHS = 4;
export const DOCK_BERTHS = 3;
export const TRAFFIC_PER_RESIDENT = 1 / 25;
export const TRAFFIC_PER_CARGO = 1 / 5;
/** The worst a jam gets, and the mood each point of it costs. */
export const JAM_MOST = 3;
export const JAM_MOOD = 0.05;

const LABEL: Partial<Record<Use, string>> = { mine: "Mining", factory: "Factory", grass: "Park", school: "School", clinic: "Clinic", aquarium: "Aquarium", fish: "Fish", port: "Port", solar: "Solar", wind: "Wind Turbine", tidal: "Tidal Generator", street: "Street", house: "House", farm: "Farm" };
const named = (use: Use) => LABEL[use] ?? use;
const pct = (v: number) => `${v > 0 ? "+" : "−"}${Math.round(Math.abs(v) * 100)}%`;
const pts = (v: number) => `${v > 0 ? "+" : "−"}${Math.round(Math.abs(v) * 100)}`;

/** A moored deck: what is on it, where it is, and the moored decks on its sides. */
export interface Node {
	i: number;
	use: Use;
	level: number;
	x: number;
	z: number;
	around: number[];
}
/** Something on the seabed. */
export interface Sunk {
	kind: string;
	x: number;
	z: number;
}
/** One thing a deck gets from where it stands. */
export interface Note {
	text: string;
	good: boolean;
	/** The deck it comes from, when it is one. */
	from: number;
}
export interface Area {
	/** Multiplies what the deck makes. */
	near: number;
	/** Added to the household's mood, for a house. */
	mood: number;
	/** Whether power reaches it, how many decks off the nearest generation is, and what that is. */
	grid: boolean;
	hops: number;
	source: string;
	/** For a dock: whether a side is still on open water. */
	open: boolean;
	notes: Note[];
}

const MAKES_POWER: readonly Use[] = ["solar", "wind", "port", "tidal"];
/** What needs a power line to run. */
export const NEEDS_POWER: readonly Use[] = ["house", "fish", "mine", "factory", "comms", "drones", "school", "clinic", "hall", "aquarium", "lighthouse", "station", "market", "greenhouse"];
const reefKind = (kind: string) => kind === "habitat" || kind === "coral";

/** How many decks each deck is from generation: streets cost nothing to cross. */
const powerHops = (nodes: readonly Node[], sunk: readonly Sunk[]) => {
	const by = new Map(nodes.map((n) => [n.i, n]));
	const hops = new Map<number, { d: number; source: string }>();
	const queue: number[] = [];
	const seed = (i: number, d: number, source: string) => {
		const had = hops.get(i);
		if (had && had.d <= d) return;
		hops.set(i, { d, source });
		queue.push(i);
	};
	for (const n of nodes) if (MAKES_POWER.includes(n.use)) seed(n.i, 0, named(n.use));
	// A rig's cable comes up at every deck near it.
	for (const rig of sunk) if (rig.kind === "rig") for (const n of nodes) if (Math.hypot(n.x - rig.x, n.z - rig.z) <= RIG_REACH) seed(n.i, n.use === "street" ? 0 : 1, "Oil Rig");
	for (let head = 0; head < queue.length; head++) {
		const i = queue[head] as number;
		const at = hops.get(i);
		const node = by.get(i);
		if (!at || !node) continue;
		for (const j of node.around) {
			const next = by.get(j);
			if (next) seed(j, at.d + (next.use === "street" ? 0 : 1), at.source);
		}
	}
	return hops;
};

/** What every deck gets from where it stands. */
export const areasOf = (nodes: readonly Node[], sunk: readonly Sunk[]): Map<number, Area> => {
	const by = new Map(nodes.map((n) => [n.i, n]));
	const hops = powerHops(nodes, sunk);
	const rigs = sunk.filter((b) => b.kind === "rig");
	const out = new Map<number, Area>();
	for (const n of nodes) {
		const notes: Note[] = [];
		const beside = n.around.map((j) => by.get(j)).filter((m): m is Node => m !== undefined);
		const rigsNear = rigs.filter((rig) => Math.hypot(rig.x - n.x, rig.z - n.z) <= RIG_FOUL).length;
		let near = 1;
		let mood = 0;
		if (n.use === "fish") {
			for (const m of beside) {
				const cut = m.use === "mine" ? PEN_BY_MINE : m.use === "factory" ? PEN_BY_FACTORY : 0;
				if (!cut) continue;
				near -= cut;
				notes.push({ text: `${named(m.use)} beside it: catch ${pct(-cut)}`, good: false, from: m.i });
			}
			if (rigsNear) {
				near -= PEN_BY_RIG * rigsNear;
				notes.push({ text: `Oil rig within ${shown(RIG_FOUL)} m: catch ${pct(-PEN_BY_RIG * rigsNear)}`, good: false, from: -1 });
			}
			near = Math.max(PEN_LEAST, near);
			const reefs = sunk.filter((b) => reefKind(b.kind) && !spoiled(b, nodes, sunk) && Math.hypot(b.x - n.x, b.z - n.z) <= REEF_REACH).length;
			if (reefs) {
				const lift = Math.min(REEF_NEAR_MOST, REEF_NEAR * reefs);
				near += lift;
				notes.push({ text: `Reef within ${shown(REEF_REACH)} m: catch ${pct(lift)}`, good: true, from: -1 });
			}
		} else if (n.use === "farm") {
			let pen = false;
			for (const m of beside) {
				if (m.use === "mine" || m.use === "factory") {
					near -= FARM_BY_WORKS;
					notes.push({ text: `${named(m.use)} beside it: crop ${pct(-FARM_BY_WORKS)}`, good: false, from: m.i });
				} else if (m.use === "fish" && !pen) {
					pen = true;
					near += FARM_BY_PEN;
					notes.push({ text: `Fish beside it: crop ${pct(FARM_BY_PEN)}`, good: true, from: m.i });
				}
			}
			near = Math.max(FARM_LEAST, near);
		} else if (n.use === "factory") {
			for (const kind of ["mine", "port"] as const) {
				const m = beside.find((other) => other.use === kind);
				if (!m) continue;
				near += FACTORY_BY_LINK;
				notes.push({ text: `${named(kind)} beside it: goods ${pct(FACTORY_BY_LINK)}`, good: true, from: m.i });
			}
		} else if (n.use === "house") {
			for (const m of beside) {
				const felt = m.use === "port" ? (m.level >= 2 ? HOUSE_BY_BUSY_PORT : 0) : m.use === "grass" ? (HOUSE_BY.grass ?? 0) * m.level : (HOUSE_BY[m.use] ?? 0);
				if (!felt) continue;
				mood += felt;
				notes.push({ text: `${m.use === "port" ? "Busy port" : named(m.use)} beside it: mood ${pts(felt)}`, good: felt > 0, from: m.i });
			}
			if (rigsNear) {
				mood += HOUSE_BY_RIG * rigsNear;
				notes.push({ text: `Oil rig within ${shown(RIG_FOUL)} m: mood ${pts(HOUSE_BY_RIG * rigsNear)}`, good: false, from: -1 });
			}
			mood = Math.min(HOUSE_BEST, Math.max(HOUSE_WORST, mood));
		}
		const at = hops.get(n.i);
		const grid = (at?.d ?? Infinity) <= POWER_REACH;
		if (NEEDS_POWER.includes(n.use)) {
			if (grid) notes.push({ text: at?.d ? `Power: ${at.d} deck${at.d === 1 ? "" : "s"} from ${at.source}, reach ${POWER_REACH}` : `Power: on a Street from ${at?.source ?? ""}`, good: true, from: -1 });
			else if (n.use === "house") notes.push({ text: at ? `No power line: ${at.d} decks from ${at.source}, reach ${POWER_REACH}. Mood ${pts(DARK_HOUSE)}` : `No power line: nothing makes power. Mood ${pts(DARK_HOUSE)}`, good: false, from: -1 });
			else notes.push({ text: at ? `No power line: ${at.d} decks from ${at.source}, reach ${POWER_REACH}` : "No power line: nothing makes power", good: false, from: -1 });
			if (!grid) notes.push({ text: "Build Solar nearer, or lay Streets to carry power", good: false, from: -1 });
		}
		const open = n.around.length < 6;
		if (n.use === "dock") notes.push(open ? { text: `On open water: turns round ${DOCK_BERTHS} ships`, good: true, from: -1 } : { text: "Shut in on every side: no ship can reach it", good: false, from: -1 });
		out.set(n.i, { near, mood, grid, hops: at?.d ?? Infinity, source: at?.source ?? "", open, notes });
	}
	return out;
};

/** Whether a reef or kelp bed is spoiled by a mining deck or a rig near it. */
export const spoiled = (b: Sunk, nodes: readonly Node[], sunk: readonly Sunk[]) =>
	(reefKind(b.kind) || b.kind === "kelp") && (nodes.some((n) => n.use === "mine" && Math.hypot(n.x - b.x, n.z - b.z) <= MINE_FOUL) || sunk.some((rig) => rig.kind === "rig" && Math.hypot(rig.x - b.x, rig.z - b.z) <= RIG_FOUL));

/** Why a spot on the seabed would be spoiled, or "". */
export const foulAt = (x: number, z: number, nodes: readonly Node[], sunk: readonly Sunk[]) =>
	nodes.some((n) => n.use === "mine" && Math.hypot(n.x - x, n.z - z) <= MINE_FOUL) ? `Within ${shown(MINE_FOUL)} m of Mining: spoiled` : sunk.some((rig) => rig.kind === "rig" && Math.hypot(rig.x - x, rig.z - z) <= RIG_FOUL) ? `Within ${shown(RIG_FOUL)} m of an Oil Rig: spoiled` : "";

/** The harbour: ships it can turn round, the traffic it has, and how badly it is jammed (1 is clear). */
export const harbourOf = (ports: number, docks: number, residents: number, cargo: number) => {
	const capacity = PORT_BERTHS * ports + DOCK_BERTHS * docks;
	const traffic = residents * TRAFFIC_PER_RESIDENT + cargo * TRAFFIC_PER_CARGO;
	return { capacity, traffic, jam: Math.min(JAM_MOST, Math.max(1, capacity > 0 ? traffic / capacity : traffic > 0 ? JAM_MOST : 1)) };
};

/**
 * What putting `use` on bare deck `at` would do: to itself there, and to each deck beside it. The town is worked out
 * twice, with and without it, and the two compared, so every rule above is counted and none is written out again.
 */
export const previewOf = (use: Use, at: number, nodes: readonly Node[], sunk: readonly Sunk[], before: Map<number, Area>) => {
	const after = areasOf(
		nodes.map((n) => (n.i === at ? { ...n, use, level: 1 } : n)),
		sunk,
	);
	const here = after.get(at);
	const self = (here?.notes ?? []).map((note) => ({ ...note }));
	const others: { i: number; good: boolean; text: string }[] = [];
	const by = new Map(nodes.map((n) => [n.i, n]));
	for (const [i, area] of after) {
		if (i === at) continue;
		const was = before.get(i);
		const node = by.get(i);
		if (!was || !node) continue;
		const output = area.near - was.near;
		const mood = area.mood - was.mood;
		const lit = area.grid && !was.grid && NEEDS_POWER.includes(node.use);
		if (Math.abs(output) > 1e-6) others.push({ i, good: output > 0, text: `${named(node.use)} beside it: its output ${pct(output)}` });
		if (Math.abs(mood) > 1e-6) others.push({ i, good: mood > 0, text: `House beside it: its mood ${pts(mood)}` });
		if (lit) others.push({ i, good: true, text: `Brings power to a ${named(node.use)}` });
	}
	const offGrid = NEEDS_POWER.includes(use) && !(here?.grid ?? false);
	const score = (here ? here.near - 1 + here.mood : 0) * 100 + others.reduce((sum, o) => sum + (o.good ? 1 : -1), 0) * 5 - (offGrid ? 50 : 0);
	return { self, others, offGrid, score };
};
