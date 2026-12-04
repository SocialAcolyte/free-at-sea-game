/**
 * Villages on stilts out on the open water, built and mostly left: small settlements of decks on piles joined by
 * plank walks, like the stilt villages of the reef coasts, each found somewhere between the town and the edge of the
 * chart. A village is fishers (huts, drying racks, a fish trap, canoes), salvage (scrap shacks, a derrick, buoys), a
 * garden (planters, a rain tank, a small wind turbine), or now and then a lighthouse on a rock-filled crib. Each has
 * a jetty a boat can lie alongside, a cache or two worth taking, a few lines of who built it, and sometimes somebody
 * who stayed.
 *
 * `planVillages` and `villageGround` are plain arithmetic, the same for a seed every time. `createVillages` draws
 * them: one mesh per village standing still on its piles, one for what floats beside it (canoes, buoys) riding the
 * swell, and one small mesh per cache so that a cache taken can be hidden.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FREEBOARD } from "@/lab/tessellate/layout";
import type { TessellateScene } from "@/lab/tessellate/scene";
import type { ItemId } from "./saga";
import { beam, blob, box, cone, FRAGMENT, gable, hip, LAMP, painted, post, type Rgb, riding, shade, STILL, turned, vertexRiding, wheel, WINDOW, type Xyz } from "./shapes";

// ---------------------------------------------------------------------------------------------------------------
// What a village is
// ---------------------------------------------------------------------------------------------------------------

export type VillageKind = "fishers" | "salvage" | "garden" | "lighthouse";
/** A deck on piles: round (`r` its radius) or square (`r` half its side, turned by `turn`). `top` is its walking height. */
export interface Platform {
	x: number;
	z: number;
	r: number;
	top: number;
	square: boolean;
	turn: number;
}
/** A plank walk between two platforms, by their place in `platforms`. */
export interface Walk {
	from: number;
	to: number;
}
export type HutStyle = "thatch" | "tin" | "scrap";
/** A hut standing on a platform (`on`), its door facing the platform's middle. `w` across the door's wall, `d` front to back. */
export interface Hut {
	x: number;
	z: number;
	turn: number;
	w: number;
	d: number;
	roof: Rgb;
	wall: Rgb;
	style: HutStyle;
	on: number;
}
export type FeatureKind = "rack" | "pots" | "trap" | "canoe" | "derrick" | "heap" | "buoy" | "planter" | "tank" | "turbine" | "crib" | "tower" | "flag" | "lamp";
/** Something a village has besides its huts. `on` is the platform it stands on (for the lamp at the jetty's end, the platform the jetty leaves from), or null for something in the water. */
export interface Feature {
	kind: FeatureKind;
	x: number;
	z: number;
	turn: number;
	on: number | null;
}
/** A crate or a barrel left on a deck, and what is in it. `y` is the deck it stands on. */
export interface Cache {
	id: string;
	x: number;
	z: number;
	y: number;
	items: [ItemId, number][];
}
/** The landing: a pier out from platform `from` to its end at `x`, `z`; `tie` is the water beside it where a boat lies. */
export interface Jetty {
	from: number;
	x: number;
	z: number;
	tie: { x: number; z: number };
}
/** Somebody who still lives there, where they are usually found, and what they say. */
export interface Resident {
	name: string;
	says: string[];
	x: number;
	z: number;
}
export interface Village {
	id: string;
	name: string;
	kind: VillageKind;
	/** Its middle, in the world's own frame (before any drift), and how far from there its farthest part reaches. */
	x: number;
	z: number;
	extent: number;
	platforms: Platform[];
	walks: Walk[];
	jetty: Jetty;
	huts: Hut[];
	features: Feature[];
	loot: Cache[];
	resident: Resident | null;
	lore: string;
	/** Built high on steel legs over a big sea, not low on timber piles. */
	rig?: boolean;
}

export interface VillageOptions {
	/** How far from the world's middle a village may stand. */
	reach: number;
	count: number;
	isLand: (x: number, z: number) => boolean;
	/** Circles kept empty: the town, the other bases, anything else that wants its water to itself. */
	keepClear: { x: number; z: number; r: number }[];
	/** How far above the usual height the decks stand: where the seas run big they are built up out of their reach, as rigs. */
	lift?: number;
}

/** No nearer the world's middle than this, no nearer another village than `APART`, and this far off any land. */
const NEAREST = 25;
const APART = 30;
const SHORE = 4;
/** Where the piles go down to: deep enough to be lost in the water. */
const FOOT = -1.5;
/** Half the width of a plank walk, and of the jetty, as far as walking on them goes. */
const WALK_HALF = 0.055;
const JETTY_HALF = 0.08;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------------------------------------------
// Chance, kept to a seed
// ---------------------------------------------------------------------------------------------------------------

type Rand = () => number;
const randOf = (seed: number): Rand => {
	let a = (Math.floor(seed) ^ Math.floor((seed - Math.floor(seed)) * 4294967296) ^ 0x9e3779b9) >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};
const hashOf = (text: string) => {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	return h >>> 0;
};
const pick = <T>(r: Rand, list: readonly T[]): T => list[Math.floor(r() * list.length)] as T;
const between = (r: Rand, lo: number, hi: number) => lo + (hi - lo) * r();
const whole = (r: Rand, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

// ---------------------------------------------------------------------------------------------------------------
// Where the decks are
// ---------------------------------------------------------------------------------------------------------------

/** How far a platform reaches from its middle at its farthest: a square's corner. */
const reachOf = (p: Platform) => (p.square ? p.r * Math.SQRT2 : p.r);
/** A world point in a square platform's own frame (the frame its boards are laid in). */
const inFrame = (p: Platform, x: number, z: number) => {
	const [dx, dz, c, s] = [x - p.x, z - p.z, Math.cos(p.turn), Math.sin(p.turn)];
	return [dx * c - dz * s, dx * s + dz * c] as const;
};
const onPlatform = (p: Platform, x: number, z: number, margin = 0) => {
	if (!p.square) return Math.hypot(x - p.x, z - p.z) <= p.r + margin;
	const [lx, lz] = inFrame(p, x, z);
	return Math.abs(lx) <= p.r + margin && Math.abs(lz) <= p.r + margin;
};
/** How far from a platform's middle its edge is, going out at angle `a` (0 is +x, a quarter turn is +z). */
const edgeOf = (p: Platform, a: number) => {
	if (!p.square) return p.r;
	const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
	const [ux, uz] = [Math.cos(a), Math.sin(a)];
	return p.r / Math.max(Math.abs(ux * c - uz * s), Math.abs(ux * s + uz * c), 1e-6);
};
const toSegment = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => {
	const [vx, vz] = [bx - ax, bz - az];
	const long = vx * vx + vz * vz;
	const t = long > 0 ? Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / long)) : 0;
	return { d: Math.hypot(x - ax - vx * t, z - az - vz * t), t };
};
const crosses = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number], d: readonly [number, number]) => {
	const side = (p: readonly [number, number], q: readonly [number, number], s: readonly [number, number]) => Math.sign((q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]));
	return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
};

/** The walkable height at a world point: the deck's top on a platform, a walk or a jetty, else null. Decks stand on piles, so the swell does not move them. */
export const villageGround = (villages: readonly Village[], x: number, z: number): number | null => {
	for (const v of villages) {
		if (Math.hypot(x - v.x, z - v.z) > v.extent + 0.5) continue;
		let deck: number | null = null;
		for (const p of v.platforms) if (onPlatform(p, x, z)) deck = Math.max(deck ?? -Infinity, p.top);
		if (deck !== null) return deck;
		for (const w of v.walks) {
			const [a, b] = [v.platforms[w.from], v.platforms[w.to]];
			if (!a || !b) continue;
			const { d, t } = toSegment(x, z, a.x, a.z, b.x, b.z);
			if (d <= WALK_HALF) return a.top + (b.top - a.top) * t;
		}
		const from = v.platforms[v.jetty.from];
		if (from && toSegment(x, z, from.x, from.z, v.jetty.x, v.jetty.z).d <= JETTY_HALF) return from.top;
	}
	return null;
};

/** How far round each kind of thing on a village's decks a walker is kept; what is not listed is stepped over or stands in the water. */
const FEATURE_GIRTH: Partial<Record<FeatureKind, number>> = { rack: 0.07, pots: 0.05, derrick: 0.07, heap: 0.07, planter: 0.06, tank: 0.08, turbine: 0.04, tower: 0.12, crib: 0.1 };
/** Whether something in a village is solid at a point in the world's frame: a hut's walls, or what stands on its decks. */
export const villageSolid = (villages: readonly Village[], x: number, z: number): boolean => {
	for (const v of villages) {
		if (Math.hypot(x - v.x, z - v.z) > v.extent + 0.5) continue;
		for (const h of v.huts) {
			const [dx, dz] = [x - h.x, z - h.z];
			const [lx, lz] = [dx * Math.cos(h.turn) - dz * Math.sin(h.turn), dx * Math.sin(h.turn) + dz * Math.cos(h.turn)];
			if (Math.abs(lx) < h.w / 2 + 0.02 && Math.abs(lz) < h.d / 2 + 0.02) return true;
		}
		for (const f of v.features) {
			const girth = f.on === null ? undefined : FEATURE_GIRTH[f.kind];
			if (girth !== undefined && Math.hypot(x - f.x, z - f.z) < girth) return true;
		}
	}
	return false;
};

// ---------------------------------------------------------------------------------------------------------------
// Names and lore
// ---------------------------------------------------------------------------------------------------------------

const ROOTS = ["Salt", "Kerr", "Brin", "Tam", "Orr", "Vell", "Marl", "Sedge", "Gull", "Tern", "Wrack", "Quill", "Hobb", "Pell", "Rook", "Sill", "Mott", "Cray", "Teal", "Dunn"];
const TAILS = ["reach", "mere", "holt", "wade", "fold", "rest", "lock", "hythe", "set"];
const FAMILIES = ["Kerrow", "Tamsel", "Orrin", "Vellan", "Pellow", "Brinnet", "Merrin", "Haskel", "Ostry", "Callo", "Dresset", "Wenning", "Sallis", "Abbery"];
const ROWS = ["Low Tide", "High Water", "Slack Water", "Neap", "Ebb", "Still Water", "Long Walk", "Lamp", "Net", "Reef"];
const GIVEN = ["Ama", "Ruel", "Dessa", "Pim", "Ottie", "Sabe", "Juno", "Teo", "Mirren", "Lalo", "Ysa", "Bram", "Noor", "Edda", "Kit", "Solly"];

const nameFor = (r: Rand, kind: VillageKind, family: string) => {
	if (kind === "lighthouse") return r() < 0.5 ? `${family} Light` : `${pick(r, ROOTS)} Reach Light`;
	const form = r();
	if (form < 0.4) {
		const [root, tail] = [pick(r, ROOTS), pick(r, TAILS)];
		return root.endsWith(tail[0] as string) ? `${root}${tail.slice(1)}` : `${root}${tail}`;
	}
	if (form < 0.75) return `${family} ${pick(r, ["Stilts", "Piles", "Landing", "Walks"])}`;
	return `${pick(r, ROWS)} Row`;
};

const BUILT: Record<VillageKind, readonly string[]> = {
	fishers: [
		"The {families} drove the piles for {name} by hand, one a day through a dry season, to be over the fish instead of rowing out to them.",
		"Four families came out from the mainland and built {name} on the edge of the reef. They fished the drop-off and dried the catch on the racks.",
		"The first hut at {name} stood on six piles. The rest were added as the families came, and the walks between them as the families married.",
		"The {families} fished here for three generations. The children swam before they walked, and most of the walks have no rails for that reason.",
	],
	salvage: [
		"{name} was built out of what the reef took off passing ships: hatch covers, deck plate, a wheelhouse door. The derrick came off a dredger.",
		"A salvage crew under {family} worked the wrecks on the shoal from here and slept over the job.",
		"Everything at {name} was somewhere else first. The huts are lined with chart paper, and the charts do not agree with each other.",
	],
	garden: [
		"{name} was a farm on piles: rain in the tank, wind for the pump, soil carried out from the island a sack at a time.",
		"The {families} grew greens here for the boats on the reef route and were paid in fish and diesel.",
		"The planters at {name} were filled with soil from the island, before anybody knew to leave the island alone.",
	],
	lighthouse: [
		"The light at {name} was put up on a crib of timber and rock to mark the shoal. The lamp was paraffin, then diesel, then a battery nobody changes.",
		"The harbour board built the tower on a rock-filled crib, then forgot it was theirs. The keepers' huts went up round it.",
	],
};
const EMPTY: Record<VillageKind, readonly string[]> = {
	fishers: [
		"They left in one season and folded the nets away. Somebody has unfolded them since.",
		"The fish went off the reef the year the island came up on the chart, and the families went after the fish.",
		"Nobody has slept here for some years. The racks are still strung, and the knots are new.",
		"The last family rowed for the mainland after a night they would not talk about. They left the lamps lit, and the lamps are lit still.",
	],
	salvage: [
		"The wrecks ran out before the crew did. They went looking for more and did not write.",
		"The crew were paid off in a hurry. There is still a load on the derrick's hook.",
		"They lifted something off the shoal that none of them would describe, and dropped it back the same night. Then they left.",
	],
	garden: [
		"The rains failed two years running and the tank ran dry. Things still grow in the planters, a little.",
		"The gardeners left with the last boat of the season. Somebody waters the planters. It does not rain that often.",
		"Nobody lives here. The turbine turns, the pump fills the tank, and the tank waters nothing in particular.",
	],
	lighthouse: [
		"The last keeper's log stops halfway down a page. The light still comes on at dusk.",
		"The board stopped paying the keepers the year of the wreck. The keepers stopped, and the light did not.",
	],
};
const STAYED: Record<VillageKind, readonly string[]> = {
	fishers: ["{resident} stayed when the rest went, and still sets the trap at the turn of the tide.", "{resident} is the last of the {families}, and keeps the walks mended for whoever comes back."],
	salvage: ["{resident} still works the shoal alone, and sells to anybody with a boat.", "{resident} kept the derrick when the crew left, and keeps it greased."],
	garden: ["{resident} still grows enough for one, and a little over for whoever calls.", "{resident} keeps the garden, and will trade a cutting for news."],
	lighthouse: ["{resident} keeps the light, unpaid, because somebody should.", "{resident} came out to relieve the keeper, found nobody to relieve, and stayed."],
};
const SAYS: Record<VillageKind | "any", readonly string[]> = {
	any: [
		"You came in by the channel. Most do. Mind the piles at low water.",
		"Take what is in the crates. It was left for whoever came, and you came.",
		"Mind the loose board on the long walk. Everybody finds it once.",
		"The lamps are lit at dusk. I do not light them, but I would not put them out.",
	],
	fishers: ["The fish come in under the huts at dusk, for the lamps. You only have to wait.", "The nets are mended. I did not mend them.", "Dry what you catch or eat it the same day. There is no third thing."],
	salvage: ["Everything on the shoal was somebody's once. Now it is whoever lifts it.", "If you bring up a bell, put it back.", "Steel lasts. Rope rots. People are somewhere in between."],
	garden: ["Rain is the only thing out here that comes when it says it will.", "Plant in the morning, water at night, and do not count the leaves.", "The soil came from the island. Some nights it is warmer than it should be."],
	lighthouse: ["The light is for the ships. There have not been ships for a long time. It is still for them.", "I count the beams at night. There are always one or two more than I wind.", "From the gallery you can see every lamp for twenty miles. Fewer than there were."],
};
const fill = (text: string, words: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, key: string) => words[key] ?? key);

const LOOT: Record<VillageKind, readonly ItemId[]> = {
	fishers: ["fish", "wood", "shell", "kelp"],
	salvage: ["scrap", "wood", "stone", "scrap"],
	garden: ["fruit", "kelp", "wood", "fruit"],
	lighthouse: ["stone", "scrap", "shell", "wood"],
};

// ---------------------------------------------------------------------------------------------------------------
// Paint
// ---------------------------------------------------------------------------------------------------------------

const WOVEN: readonly Rgb[] = [
	[0.72, 0.62, 0.42],
	[0.66, 0.56, 0.38],
	[0.6, 0.52, 0.38],
];
const PAINT: readonly Rgb[] = [
	[0.36, 0.6, 0.6],
	[0.8, 0.62, 0.32],
	[0.82, 0.5, 0.42],
	[0.9, 0.88, 0.82],
	[0.5, 0.66, 0.78],
	[0.48, 0.62, 0.42],
	[0.56, 0.46, 0.36],
];
const SCRAP: readonly Rgb[] = [
	[0.5, 0.3, 0.2],
	[0.5, 0.52, 0.54],
	[0.6, 0.26, 0.2],
	[0.76, 0.64, 0.3],
	[0.34, 0.42, 0.4],
];
const THATCH: readonly Rgb[] = [
	[0.66, 0.55, 0.32],
	[0.58, 0.48, 0.28],
	[0.52, 0.44, 0.3],
];
const TIN: readonly Rgb[] = [
	[0.58, 0.32, 0.2],
	[0.56, 0.58, 0.6],
	[0.68, 0.3, 0.24],
	[0.32, 0.44, 0.56],
	[0.34, 0.48, 0.38],
];

// ---------------------------------------------------------------------------------------------------------------
// Laying a village out
// ---------------------------------------------------------------------------------------------------------------

/** One village laid out round its own middle at 0, 0, before it is given a site. */
const lay = (r: Rand, id: string, takenNames: ReadonlySet<string>, lift = 0): Omit<Village, "x" | "z"> => {
	const roll = r();
	const kind: VillageKind = roll < 0.1 ? "lighthouse" : roll < 0.5 ? "fishers" : roll < 0.75 ? "salvage" : "garden";
	const family = pick(r, FAMILIES);
	let name = nameFor(r, kind, family);
	for (let n = 0; takenNames.has(name) && n < 40; n++) name = nameFor(r, kind, family);
	if (takenNames.has(name)) name = `${pick(r, ["Old", "Far", "Outer", "Little"])} ${name}`;

	// Platforms, each joined to one already there by a walk that crosses nothing.
	const platforms: Platform[] = [];
	const walks: Walk[] = [];
	const top = () => FREEBOARD + lift + between(r, -0.02, 0.02);
	if (kind === "lighthouse") platforms.push({ x: 0, z: 0, r: 0.42, top: top(), square: true, turn: r() * TAU });
	else platforms.push({ x: 0, z: 0, r: between(r, 0.5, 0.68), top: top(), square: r() < 0.3, turn: r() * TAU });
	const count = kind === "lighthouse" ? whole(r, 3, 4) : kind === "fishers" ? whole(r, 4, 7) : whole(r, 3, 6);
	const centre = (n: number) => [platforms[n]!.x, platforms[n]!.z] as const;
	const walkClear = (a: number, b: number, ax: number, az: number, bx: number, bz: number) =>
		platforms.every((p, n) => n === a || n === b || toSegment(p.x, p.z, ax, az, bx, bz).d > reachOf(p) + 0.08) &&
		walks.every((w) => w.from === a || w.to === a || w.from === b || w.to === b || !crosses([ax, az], [bx, bz], centre(w.from), centre(w.to)));
	for (let tries = 0; platforms.length < count && tries < 400; tries++) {
		const from = Math.floor(r() * platforms.length);
		const parent = platforms[from]!;
		const square = r() < 0.4;
		const size = between(r, 0.32, 0.6);
		const next: Platform = { x: 0, z: 0, r: size, top: top(), square, turn: r() * TAU };
		const a = r() * TAU;
		const far = reachOf(parent) + reachOf(next) + between(r, 0.35, 1.0);
		next.x = parent.x + Math.cos(a) * far;
		next.z = parent.z + Math.sin(a) * far;
		if (platforms.some((p) => Math.hypot(p.x - next.x, p.z - next.z) < reachOf(p) + reachOf(next) + 0.3)) continue;
		if (walks.some((w) => toSegment(next.x, next.z, ...centre(w.from), ...centre(w.to)).d < reachOf(next) + 0.12)) continue;
		if (!walkClear(from, platforms.length, parent.x, parent.z, next.x, next.z)) continue;
		walks.push({ from, to: platforms.length });
		platforms.push(next);
	}
	// Now and then a second way round, where two platforms stand close.
	if (r() < 0.5) {
		for (let a = 0; a < platforms.length && walks.length < platforms.length; a++) {
			for (let b = a + 1; b < platforms.length; b++) {
				const [pa, pb] = [platforms[a]!, platforms[b]!];
				if (walks.some((w) => (w.from === a && w.to === b) || (w.from === b && w.to === a))) continue;
				if (Math.hypot(pa.x - pb.x, pa.z - pb.z) - reachOf(pa) - reachOf(pb) > 0.9) continue;
				if (!walkClear(a, b, pa.x, pa.z, pb.x, pb.z)) continue;
				walks.push({ from: a, to: b });
				break;
			}
		}
	}

	/** Clear of every deck and walk by `margin`, leaving out platform `but` (the one a jetty leaves from). */
	const inWater = (x: number, z: number, margin: number, but = -1) =>
		platforms.every((p, n) => n === but || !onPlatform(p, x, z, margin)) && walks.every((w) => w.from === but || w.to === but || toSegment(x, z, ...centre(w.from), ...centre(w.to)).d > WALK_HALF + margin);

	// The jetty: out from a platform on the village's edge, away from the rest.
	const [mx, mz] = [platforms.reduce((s, p) => s + p.x, 0) / platforms.length, platforms.reduce((s, p) => s + p.z, 0) / platforms.length];
	let jetty: Jetty | null = null;
	const order = platforms.map((p, n) => [n, Math.hypot(p.x - mx, p.z - mz)] as const).sort((a, b) => b[1] - a[1]);
	for (let tries = 0; !jetty && tries < 200; tries++) {
		const from = (order[tries < 120 ? tries % Math.min(2, order.length) : tries % order.length] as readonly [number, number])[0];
		const p = platforms[from]!;
		const out = Math.hypot(p.x - mx, p.z - mz) > 0.1 ? Math.atan2(p.z - mz, p.x - mx) : r() * TAU;
		const a = out + (tries < 120 ? between(r, -0.7, 0.7) : r() * TAU);
		const [ux, uz] = [Math.cos(a), Math.sin(a)];
		const edge = edgeOf(p, a);
		const long = between(r, 0.7, 1.1);
		const [ex, ez] = [p.x + ux * (edge + long), p.z + uz * (edge + long)];
		const side = r() < 0.5 ? 1 : -1;
		const tie = { x: ex - ux * 0.15 - uz * side * 0.34, z: ez - uz * 0.15 + ux * side * 0.34 };
		let clear = inWater(tie.x, tie.z, 0.3) && inWater(ex + ux * 0.2, ez + uz * 0.2, 0.2);
		for (let s = edge + 0.08; clear && s <= edge + long; s += 0.08) clear = inWater(p.x + ux * s, p.z + uz * s, JETTY_HALF + 0.12, from) && (s < edge + 0.25 || inWater(p.x + ux * s, p.z + uz * s, JETTY_HALF + 0.12));
		if (clear && walks.some((w) => w.from !== from && w.to !== from && crosses([p.x, p.z], [ex, ez], centre(w.from), centre(w.to)))) clear = false;
		if (clear) jetty = { from, x: ex, z: ez, tie };
	}
	// Open water all round makes the first try good; this is for the impossible case, a jetty straight out of the hub.
	jetty ??= { from: 0, x: platforms[0]!.r + 0.9, z: 0, tie: { x: platforms[0]!.r + 0.75, z: 0.4 } };
	const landing = jetty;
	const jettyClear = (x: number, z: number, margin: number) => {
		const p = platforms[landing.from]!;
		return toSegment(x, z, p.x, p.z, landing.x, landing.z).d > JETTY_HALF + margin;
	};

	// Where on each platform is already spoken for: the mouths of walks and the jetty, then huts, then things.
	const held: { x: number; z: number; r: number }[][] = platforms.map(() => []);
	const exitsOf = (n: number) => {
		const p = platforms[n]!;
		const toward = [...walks.filter((w) => w.from === n || w.to === n).map((w) => platforms[w.from === n ? w.to : w.from]!), ...(landing.from === n ? [landing] : [])];
		return toward.map((q) => Math.atan2(q.z - p.z, q.x - p.x));
	};
	platforms.forEach((p, n) => {
		for (const a of exitsOf(n)) held[n]!.push({ x: p.x + Math.cos(a) * edgeOf(p, a), z: p.z + Math.sin(a) * edgeOf(p, a), r: 0.12 });
	});
	const free = (n: number, x: number, z: number, room: number) => held[n]!.every((o) => Math.hypot(o.x - x, o.z - z) >= o.r + room);
	/** A free spot on platform `n` with `room` round it, or null. */
	const spotOn = (n: number, room: number) => {
		const p = platforms[n]!;
		const inner = p.r - room - 0.03;
		if (inner <= 0) return null;
		for (let k = 0; k < 50; k++) {
			let x: number, z: number;
			if (p.square) {
				const [lx, lz, c, s] = [between(r, -inner, inner), between(r, -inner, inner), Math.cos(p.turn), Math.sin(p.turn)];
				[x, z] = [p.x + lx * c + lz * s, p.z - lx * s + lz * c];
			} else {
				const [a, d] = [r() * TAU, Math.sqrt(r()) * inner];
				[x, z] = [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d];
			}
			if (!free(n, x, z, room)) continue;
			held[n]!.push({ x, z, r: room });
			return { x, z };
		}
		return null;
	};
	/** A free spot near platform `n`'s edge, and the angle out from its middle to it. */
	const rimOn = (n: number, room: number, inset: number) => {
		const p = platforms[n]!;
		for (let k = 0; k < 30; k++) {
			const a = r() * TAU;
			const d = edgeOf(p, a) - inset;
			const [x, z] = [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d];
			if (!free(n, x, z, room)) continue;
			held[n]!.push({ x, z, r: room });
			return { x, z, a };
		}
		return null;
	};

	// Huts: pushed back to a platform's edge, away from the walks, door facing the open deck.
	const huts: Hut[] = [];
	const hutChance = { fishers: 0.85, salvage: 0.8, garden: 0.6, lighthouse: 0.75 }[kind];
	const styleOf = (): HutStyle => (kind === "salvage" ? (r() < 0.7 ? "scrap" : "tin") : kind === "lighthouse" ? "tin" : r() < (kind === "fishers" ? 0.6 : 0.5) ? "thatch" : "tin");
	const raise = (n: number, a: number, w0: number, d0: number) => {
		const p = platforms[n]!;
		const room = p.r - 0.035;
		let [w, d] = [Math.min(w0, room * 1.5), d0];
		let off: number;
		if (p.square) {
			d = Math.min(d, room * 1.6);
			off = room - d / 2;
		} else {
			off = Math.sqrt(Math.max(0, room * room - (w / 2) * (w / 2))) - d / 2;
			if (off < 0) {
				d = Math.max(0.16, d + off * 2);
				off = Math.max(0, Math.sqrt(Math.max(0, room * room - (w / 2) * (w / 2))) - d / 2);
			}
		}
		[w, d] = [Math.max(0.16, w), Math.max(0.16, d)];
		const [ux, uz] = [Math.cos(a), Math.sin(a)];
		const [x, z] = [p.x + ux * off, p.z + uz * off];
		const round = Math.hypot(w, d) / 2;
		if (!free(n, x, z, round)) return null;
		const style = styleOf();
		const wall = style === "scrap" ? pick(r, SCRAP) : style === "thatch" ? (r() < 0.6 ? pick(r, WOVEN) : pick(r, PAINT)) : kind === "lighthouse" ? PAINT[3]! : pick(r, PAINT);
		const roof = style === "thatch" ? pick(r, THATCH) : pick(r, TIN);
		const hut: Hut = { x, z, turn: Math.atan2(-ux, -uz), w, d, roof, wall, style, on: n };
		held[n]!.push({ x, z, r: round }, { x: x - ux * (d / 2 + 0.07), z: z - uz * (d / 2 + 0.07), r: 0.06 });
		huts.push(hut);
		return hut;
	};
	/** Which way out from a platform's middle is farthest from every walk: for a square, one of its four sides. */
	const quietest = (n: number, skip: number[] = []) => {
		const p = platforms[n]!;
		const exits = [...exitsOf(n), ...skip];
		const gap = (a: number) => Math.min(Math.PI, ...exits.map((e) => Math.abs(Math.atan2(Math.sin(a - e), Math.cos(a - e)))));
		const choices = p.square ? [0, 1, 2, 3].map((k) => -p.turn + (k * Math.PI) / 2) : Array.from({ length: 24 }, (_, k) => (k * TAU) / 24);
		return choices.reduce((best, a) => (gap(a) > gap(best) ? a : best), choices[0] as number);
	};
	platforms.forEach((p, n) => {
		if (kind === "lighthouse" && n === 0) return;
		if ((r() > hutChance || huts.length >= 8) && !(n === platforms.length - 1 && huts.length === 0)) return;
		const a = quietest(n);
		raise(n, a, between(r, 0.24, 0.34), between(r, 0.28, 0.4));
		if (p.r > 0.52 && huts.length < 8 && r() < 0.45) raise(n, quietest(n, [a]), between(r, 0.2, 0.26), between(r, 0.22, 0.3));
	});

	const features: Feature[] = [];
	const add = (kind: FeatureKind, x: number, z: number, turn: number, on: number | null) => features.push({ kind, x, z, turn, on });
	const anyPlatform = () => Math.floor(r() * platforms.length);
	/** Platform `n` if given, else each in turn from a random one, until one has room. */
	const tryOn = <T>(n: number | undefined, find: (n: number) => T | null) => {
		if (n !== undefined) return find(n) && n;
		const first = anyPlatform();
		for (let k = 0; k < platforms.length; k++) if (find((first + k) % platforms.length)) return (first + k) % platforms.length;
		return null;
	};
	const onDeck = (kind: FeatureKind, room: number, n?: number) =>
		tryOn(n, (m) => {
			const at = spotOn(m, room);
			if (at) add(kind, at.x, at.z, r() * TAU, m);
			return at;
		});
	const onRim = (kind: FeatureKind, room: number, inset: number, n?: number) =>
		tryOn(n, (m) => {
			const at = rimOn(m, room, inset);
			if (at) add(kind, at.x, at.z, Math.atan2(-Math.sin(at.a), Math.cos(at.a)), m);
			return at;
		});
	/** A spot in the water `off` out from platform `n`'s edge, clear of every deck: a canoe lies along the edge, a trap's fence runs out from it. */
	const alongside = (kind: FeatureKind, off: number, margin: number, n = anyPlatform()) => {
		const p = platforms[n]!;
		for (let k = 0; k < 30; k++) {
			const a = p.square ? -p.turn + (Math.floor(r() * 4) * Math.PI) / 2 : r() * TAU;
			const out = edgeOf(p, a) + off;
			const [x, z] = [p.x + Math.cos(a) * out, p.z + Math.sin(a) * out];
			if (!inWater(x, z, margin) || !jettyClear(x, z, margin) || features.some((f) => f.on === null && Math.hypot(f.x - x, f.z - z) < 0.5)) continue;
			if (kind === "trap" && !(inWater(x + Math.cos(a) * 0.65, z + Math.sin(a) * 0.65, 0.2) && jettyClear(x + Math.cos(a) * 0.65, z + Math.sin(a) * 0.65, 0.2))) continue;
			add(kind, x, z, kind === "canoe" ? Math.atan2(-Math.cos(a), -Math.sin(a)) : kind === "trap" ? Math.atan2(-Math.sin(a), Math.cos(a)) : r() * TAU, null);
			return true;
		}
		return false;
	};
	const tieUp = () => {
		const p = platforms[landing.from]!;
		const a = Math.atan2(landing.z - p.z, landing.x - p.x);
		const [ux, uz] = [Math.cos(a), Math.sin(a)];
		const side = Math.sign((landing.tie.x - landing.x) * -uz + (landing.tie.z - landing.z) * ux) || 1;
		const [x, z] = [landing.x - ux * 0.3 + uz * side * 0.13, landing.z - uz * 0.3 - ux * side * 0.13];
		if (inWater(x, z, 0.04)) add("canoe", x, z, Math.atan2(-uz, ux), null);
	};

	if (kind === "lighthouse") {
		const crib = platforms[0]!;
		add("crib", crib.x, crib.z, crib.turn, 0);
		add("tower", crib.x, crib.z, crib.turn, 0);
		held[0]!.push({ x: crib.x, z: crib.z, r: 0.2 });
		onRim("lamp", 0.04, 0.05, 0);
		for (let k = whole(r, 2, 3); k > 0; k--) alongside("buoy", between(r, 0.8, 1.6), 0.3);
		if (r() < 0.6) tieUp();
	} else {
		onRim("flag", 0.04, 0.06, 0);
		if (kind === "fishers") {
			for (let k = whole(r, 1, 2); k > 0; k--) onDeck("rack", 0.13);
			if (r() < 0.6) onDeck("pots", 0.07);
			alongside("trap", 0.55, 0.35);
			tieUp();
			if (r() < 0.6) alongside("canoe", 0.06, 0.03);
		} else if (kind === "salvage") {
			onRim("derrick", 0.12, 0.1);
			for (let k = whole(r, 2, 3); k > 0; k--) onDeck("heap", 0.1);
			for (let k = whole(r, 3, 5); k > 0; k--) alongside("buoy", between(r, 0.5, 1.4), 0.25);
			if (r() < 0.5) tieUp();
		} else {
			onDeck("tank", 0.1);
			onRim("turbine", 0.07, 0.08);
			for (let k = whole(r, 2, 4); k > 0; k--) onDeck("planter", 0.14);
			tieUp();
		}
	}
	for (let k = whole(r, 2, 3); k > 0; k--) onRim("lamp", 0.04, 0.05);
	{
		const p = platforms[landing.from]!;
		const a = Math.atan2(landing.z - p.z, landing.x - p.x);
		add("lamp", landing.x - Math.cos(a) * 0.05 - Math.sin(a) * 0.06, landing.z - Math.sin(a) * 0.05 + Math.cos(a) * 0.06, Math.atan2(-Math.sin(a), Math.cos(a)), landing.from);
	}

	// Caches: one or two, on a deck, holding a few of what this kind of village had about it.
	const loot: Cache[] = [];
	const caches = r() < 0.45 ? 2 : 1;
	for (let k = 0; loot.length < caches && k < 20; k++) {
		const n = huts.length && r() < 0.7 ? pick(r, huts).on : anyPlatform();
		const at = spotOn(n, 0.06);
		if (!at) continue;
		const items: [ItemId, number][] = [];
		const first = pick(r, LOOT[kind]);
		items.push([first, whole(r, 2, 6)]);
		const second = pick(r, LOOT[kind]);
		if (second !== first && r() < 0.6) items.push([second, whole(r, 2, 6)]);
		if (r() < 0.07) items.push(["pearl", 1]);
		loot.push({ id: `${id}:${loot.length}`, x: at.x, z: at.z, y: platforms[n]!.top, items });
	}

	// Somebody who stayed, found at their door.
	let resident: Resident | null = null;
	const home = huts.length ? pick(r, huts) : null;
	if (home && r() < (kind === "lighthouse" ? 0.5 : 0.3)) {
		const [fx, fz] = [Math.sin(home.turn), Math.cos(home.turn)];
		const said = [...SAYS[kind], ...SAYS.any];
		const says: string[] = [];
		while (says.length < 3) {
			const line = pick(r, said);
			if (!says.includes(line)) says.push(line);
		}
		resident = { name: `${pick(r, GIVEN)} ${family}`, says, x: home.x + fx * (home.d / 2 + 0.08), z: home.z + fz * (home.d / 2 + 0.08) };
	}
	const words = { name, family, families: family.endsWith("s") ? `${family}es` : `${family}s`, resident: resident?.name ?? "" };
	const lore = `${fill(pick(r, BUILT[kind]), words)} ${fill(pick(r, resident ? STAYED[kind] : EMPTY[kind]), words)}`;

	let extent = 0;
	for (const p of platforms) extent = Math.max(extent, Math.hypot(p.x, p.z) + reachOf(p));
	extent = Math.max(extent, Math.hypot(landing.x, landing.z) + 0.1, Math.hypot(landing.tie.x, landing.tie.z) + 0.5);
	for (const f of features) if (f.on === null) extent = Math.max(extent, Math.hypot(f.x, f.z) + (f.kind === "trap" ? 0.7 : 0.3));
	return { id, name, kind, extent, platforms, walks, jetty: landing, huts, features, loot, resident, lore, ...(lift > 1 ? { rig: true } : {}) };
};

/** The same village moved from 0, 0 to its site. */
const sited = (v: Omit<Village, "x" | "z">, x: number, z: number): Village => ({
	...v,
	x,
	z,
	platforms: v.platforms.map((p) => ({ ...p, x: p.x + x, z: p.z + z })),
	jetty: { ...v.jetty, x: v.jetty.x + x, z: v.jetty.z + z, tie: { x: v.jetty.tie.x + x, z: v.jetty.tie.z + z } },
	huts: v.huts.map((h) => ({ ...h, x: h.x + x, z: h.z + z })),
	features: v.features.map((f) => ({ ...f, x: f.x + x, z: f.z + z })),
	loot: v.loot.map((c) => ({ ...c, x: c.x + x, z: c.z + z })),
	resident: v.resident && { ...v.resident, x: v.resident.x + x, z: v.resident.z + z },
});

/** Whether there is land anywhere within `reach` of a point, looked for every three-quarters of a unit. */
const landNear = (isLand: (x: number, z: number) => boolean, x: number, z: number, reach: number) => {
	if (isLand(x, z)) return true;
	for (let d = reach; d > 0; d -= 0.75) {
		const around = Math.max(8, Math.ceil((TAU * d) / 0.75));
		for (let k = 0; k < around; k++) if (isLand(x + Math.cos((k / around) * TAU) * d, z + Math.sin((k / around) * TAU) * d)) return true;
	}
	return false;
};

/** Where the villages are for a world's seed, and everything about each: the same seed gives the same villages. As many as `count` as there is clear water for. */
export const planVillages = (seed: number, options: VillageOptions): Village[] => {
	const sites = randOf(seed);
	const out: Village[] = [];
	const names = new Set<string>();
	if (options.reach < NEAREST) return out;
	for (let n = 0; out.length < options.count && n < options.count * 3 + 6; n++) {
		const local = lay(randOf(hashOf(`${seed}:${n}`)), `village-${n}`, names, options.lift ?? 0);
		for (let tries = 0; tries < 300; tries++) {
			const a = sites() * TAU;
			const d = Math.sqrt(between(sites, NEAREST * NEAREST, options.reach * options.reach));
			const [x, z] = [Math.cos(a) * d, Math.sin(a) * d];
			if (out.some((v) => Math.hypot(v.x - x, v.z - z) < APART)) continue;
			if (options.keepClear.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + local.extent)) continue;
			if (landNear(options.isLand, x, z, local.extent + SHORE)) continue;
			out.push(sited(local, x, z));
			names.add(local.name);
			break;
		}
	}
	return out;
};

// ---------------------------------------------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------------------------------------------

const p = painted;
const WET: Rgb = [0.2, 0.25, 0.2];
const PILE: Rgb = [0.42, 0.35, 0.27];
const DECKS: readonly Rgb[] = [
	[0.62, 0.5, 0.36],
	[0.58, 0.53, 0.46],
	[0.68, 0.56, 0.4],
	[0.54, 0.45, 0.36],
];
const DARK: Rgb = [0.16, 0.13, 0.11];
const ROPE: Rgb = [0.72, 0.64, 0.46];
const NET: Rgb = [0.32, 0.4, 0.36];
const FISH: Rgb = [0.74, 0.76, 0.72];
const STEEL: Rgb = [0.44, 0.47, 0.5];
const RUST: Rgb = [0.52, 0.28, 0.17];
const YELLOW: Rgb = [0.86, 0.68, 0.18];
const STONE: Rgb = [0.48, 0.48, 0.46];
const SOIL: Rgb = [0.26, 0.19, 0.13];
const LEAF: readonly Rgb[] = [
	[0.3, 0.55, 0.24],
	[0.38, 0.6, 0.28],
	[0.24, 0.46, 0.22],
];
const FRUIT: readonly Rgb[] = [
	[0.9, 0.3, 0.2],
	[0.95, 0.7, 0.2],
	[0.8, 0.4, 0.6],
];
const WHITE: Rgb = [0.92, 0.9, 0.86];
const RED: Rgb = [0.74, 0.2, 0.16];
const HULLS: readonly Rgb[] = [
	[0.2, 0.5, 0.56],
	[0.78, 0.3, 0.22],
	[0.9, 0.74, 0.3],
	[0.86, 0.84, 0.78],
	[0.3, 0.42, 0.62],
];
const BUOYS: readonly Rgb[] = [
	[0.9, 0.36, 0.14],
	[0.92, 0.78, 0.2],
	[0.86, 0.86, 0.84],
	[0.74, 0.2, 0.16],
];
const FLAGS: readonly (readonly [Rgb, Rgb])[] = [
	[
		[0.9, 0.78, 0.24],
		[0.2, 0.46, 0.6],
	],
	[
		[0.86, 0.84, 0.8],
		[0.74, 0.22, 0.18],
	],
	[
		[0.3, 0.56, 0.36],
		[0.9, 0.86, 0.76],
	],
	[
		[0.86, 0.46, 0.2],
		[0.2, 0.2, 0.24],
	],
];

/** A round timber from one point to another, open at its ends and thinner at `b`: a pile, a stake, a pole. */
const pole = (a: Xyz, b: Xyz, r: number, sides = 5) => {
	const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
	const along = to.clone().sub(from);
	const g = new THREE.CylinderGeometry(r * 0.85, r, along.length(), sides, 1, true);
	g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
	const mid = from.add(to).multiplyScalar(0.5);
	return g.translate(mid.x, mid.y, mid.z);
};
/** A board or beam from one point to another, `wide` across and `thick` deep, broad face up. */
const slat = (a: Xyz, b: Xyz, wide: number, thick: number) => {
	const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
	const flat = Math.hypot(dx, dz);
	return new THREE.BoxGeometry(Math.hypot(flat, dy), thick, wide)
		.rotateZ(Math.atan2(dy, flat))
		.rotateY(Math.atan2(-dz, dx))
		.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
};
/** A rope between two points, sagging in the middle. */
const rope = (a: Xyz, b: Xyz, sag = 0.015, t = 0.005) => {
	const mid: Xyz = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2];
	return [p(slat(a, mid, t, t), ROPE), p(slat(mid, b, t, t), ROPE)];
};
/** A flat four-cornered board face up at height `y`: two triangles, wound to face the sky. */
const board = (corners: readonly (readonly [number, number])[], y: number) => {
	const at: number[] = [];
	const tri = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]) => {
		const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
		for (const [x, z] of up ? [a, b, c] : [a, c, b]) at.push(x, y, z);
	};
	const [a, b, c, d] = corners as [readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number]];
	tri(a, b, c);
	tri(a, c, d);
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
	return g;
};
/** A pile from the bottom of the water up to just under a deck, dark and weedy where the sea reaches it. */
const pile = (x: number, z: number, head: number, r: number, rand: Rand, thick = 0.022) => {
	const foot: Xyz = [x + between(rand, -0.05, 0.05), FOOT, z + between(rand, -0.05, 0.05)];
	const t = (0.07 - FOOT) / (head - FOOT);
	const mid: Xyz = [foot[0] + (x - foot[0]) * t, 0.07, foot[2] + (z - foot[2]) * t];
	return [p(pole(foot, mid, thick * r, 4), WET), p(pole(mid, [x, head, z], thick * 0.92 * r), PILE)];
};
const moved = (parts: THREE.BufferGeometry[], x: number, y: number, z: number, turn = 0) => parts.map((g) => g.rotateY(turn).translate(x, y, z));

/** A platform's deck, boards, bearers, piles, bracing and rails, in the village's own frame. `exits` are where walks and the jetty leave it. */
const deckParts = (pl: Platform, exits: readonly (readonly [number, number])[], wood: Rgb, rand: Rand, crib: boolean, lean: boolean) => {
	const parts: THREE.BufferGeometry[] = [];
	const { r, top } = pl;
	// Built about the platform's middle in its own frame, then turned and put in place.
	parts.push(p(pl.square ? box(2 * r, 0.05, 2 * r, 0, top - 0.029, 0) : post(r, 0.05, 0, top - 0.029, 0, 12), shade(wood, 0.66)));
	for (let z0 = -r + 0.004; z0 < r - 0.02; z0 += 0.056) {
		const z1 = Math.min(z0 + 0.05, r - 0.004);
		const half = pl.square ? r - 0.006 - rand() * 0.012 : Math.sqrt(Math.max(0, r * r - Math.max(z0 * z0, z1 * z1))) - 0.008;
		if (half < 0.03 || rand() < 0.04) continue;
		const tint: Rgb = rand() < 0.06 ? pick(rand, [[0.8, 0.74, 0.62], [0.4, 0.52, 0.6], [0.46, 0.4, 0.34]] as const) : shade(wood, between(rand, 0.86, 1.08));
		parts.push(p(board([[-half, z0], [half, z0], [half, z1], [-half, z1]], top), tint));
	}
	const span = pl.square ? r * 0.95 : Math.sqrt(r * r - 0.25 * r * r) * 0.95;
	for (const s of [-0.5, 0.5]) parts.push(p(box(0.03, 0.03, 2 * span, s * r, top - 0.07, 0), shade(PILE, 0.85)));
	// Piles: a ring (or the corners and sides of a square) and one in the middle; a lighthouse's crib is solid instead.
	const feet: [number, number][] = [];
	if (pl.square) {
		const k = r * 0.84;
		feet.push([-k, -k], [k, -k], [k, k], [-k, k]);
		if (r > 0.42) feet.push([0, -k], [k, 0], [0, k], [-k, 0]);
	} else {
		const around = Math.max(5, Math.round(r * 11));
		for (let n = 0; n < around; n++) feet.push([Math.cos((n / around) * TAU) * r * 0.84, Math.sin((n / around) * TAU) * r * 0.84]);
	}
	if (crib) {
		parts.push(p(box(2 * r * 0.98, 1.0, 2 * r * 0.98, 0, FOOT + 0.5, 0), WET), p(box(2 * r * 0.9, top + 0.44, 2 * r * 0.9, 0, (top - 0.06 - 0.5) / 2, 0), STONE));
		for (let y = -0.48, n = 0; y < top - 0.07; y += 0.062, n++) {
			for (const s of [-1, 1]) {
				const [a, b]: [Xyz, Xyz] = n % 2 ? [[s * r * 0.93, y, -r - 0.02], [s * r * 0.93, y, r + 0.02]] : [[-r - 0.02, y, s * r * 0.93], [r + 0.02, y, s * r * 0.93]];
				parts.push(p(pole(a, b, 0.032, 5), y < 0.08 ? WET : shade(PILE, n % 3 ? 1 : 0.88)));
			}
		}
		// Rock spilled out round its foot, awash.
		for (let n = 0; n < 7; n++) {
			const a = (n / 7) * TAU + rand();
			const out = r * 1.25 + between(rand, 0, 0.08);
			parts.push(p(blob(between(rand, 0.05, 0.09), Math.cos(a) * out, between(rand, -0.04, 0.02), Math.sin(a) * out, [1, 0.6, 1.1], 5, 3), shade(STONE, between(rand, 0.8, 1.05))));
		}
	} else {
		parts.push(...pile(0, 0, top - 0.054, 1.1, rand));
		for (const [x, z] of feet) parts.push(...pile(x, z, top - 0.054, 1, rand));
		// A few cross braces between neighbouring piles, above the water where they can be seen.
		for (let n = 0; n < feet.length; n += 2) {
			if (rand() < 0.4 || (pl.square && n >= 4)) continue;
			const [a, b] = [feet[n]!, feet[(n + 1) % feet.length]!];
			parts.push(p(slat([a[0], top - 0.08, a[1]], [b[0], -0.12, b[1]], 0.018, 0.01), shade(PILE, 0.8)));
		}
	}
	// Rails along part of the rim of some platforms, where somebody wanted one, left open where a walk comes on.
	const local = exits.map(([x, z]) => inFrame(pl, x, z));
	if (rand() < 0.5 && !lean) {
		const posts: (readonly [number, number] | null)[] = [];
		if (pl.square) {
			const k = r - 0.02;
			const each = Math.max(2, Math.round((2 * k) / 0.3));
			for (const [ax, az, bx, bz] of [[-k, -k, k, -k], [k, -k, k, k], [k, k, -k, k], [-k, k, -k, -k]] as const) for (let n = 0; n < each; n++) posts.push([ax + ((bx - ax) * n) / each, az + ((bz - az) * n) / each]);
		} else {
			const around = Math.max(8, Math.round((TAU * r) / 0.3));
			for (let n = 0; n < around; n++) posts.push([Math.cos((n / around) * TAU) * (r - 0.02), Math.sin((n / around) * TAU) * (r - 0.02)]);
		}
		const [from, much] = [Math.floor(rand() * posts.length), Math.ceil(posts.length * between(rand, 0.3, 0.6))];
		const kept = posts.map((q, n) => (q && (n - from + posts.length) % posts.length < much && local.every(([x, z]) => Math.hypot(x - q[0], z - q[1]) > 0.13) ? q : null));
		kept.forEach((q, n) => {
			if (!q) return;
			parts.push(p(box(0.014, 0.1, 0.014, q[0], top + 0.05, q[1]), shade(PILE, 0.9)));
			const next = kept[(n + 1) % kept.length];
			if (next && rand() > 0.12) parts.push(p(slat([q[0], top + 0.092, q[1]], [next[0], top + 0.092, next[1]], 0.006, 0.006), ROPE));
		});
	}
	return parts.map((g) => g.rotateY(pl.turn).translate(pl.x, 0, pl.z));
};

/** A hut, its floor at 0, door on its +z face; turned and put in place by the caller. */
const hutParts = (h: Hut, rand: Rand, lean: boolean) => {
	const { w, d, wall, roof } = h;
	const tall = between(rand, 0.19, 0.23);
	const sill = 0.014;
	const eave = sill + tall;
	const trim = shade(wall, 0.6);
	const door = rand() < 0.5 ? DARK : pick(rand, PAINT);
	const doorX = between(rand, -w * 0.2, w * 0.2);
	const parts = [
		p(box(w + 0.03, sill, d + 0.03, 0, sill / 2, 0), shade(PILE, 0.75)),
		p(box(w, tall, d, 0, sill + tall / 2, 0), wall),
		...[-1, 1].map((s) => p(box(0.016, tall + 0.01, 0.016, s * (w / 2), sill + tall / 2, d / 2), trim)),
		p(box(0.07, 0.15, 0.012, doorX, sill + 0.075, d / 2 + 0.004), door),
		p(box(0.09, 0.012, 0.016, doorX, sill + 0.155, d / 2 + 0.004), trim),
		p(box(0.1, 0.01, 0.04, doorX, 0.005, d / 2 + 0.03), shade(PILE, 0.8)),
	];
	const shutter = pick(rand, PAINT);
	for (const s of [-1, 1]) {
		if (rand() < 0.25) continue;
		const wz = between(rand, -d * 0.15, d * 0.15);
		parts.push(p(box(0.012, 0.05, 0.07, s * (w / 2 + 0.003), sill + tall * 0.62, wz), WINDOW));
		if (rand() < 0.6) parts.push(p(box(0.008, 0.056, 0.03, s * (w / 2 + 0.007), sill + tall * 0.62, wz + 0.052), shutter));
	}
	if (rand() < 0.4 && !lean) parts.push(p(box(0.022, 0.03, 0.022, doorX + 0.065, sill + 0.15, d / 2 + 0.03), LAMP), p(box(0.006, 0.006, 0.03, doorX + 0.065, sill + 0.168, d / 2 + 0.015), DARK));
	const rise = between(rand, 0.1, 0.15);
	const over = 0.045;
	if (h.style === "thatch") {
		parts.push(p(hip(w + 0.13, rise, d + 0.13, 0, eave - 0.022, 0), roof), p(hip(w + 0.05, rise * 0.72, d + 0.05, 0, eave + rise * 0.32, 0), shade(roof, 0.86)));
	} else if (h.style === "tin") {
		const drop = (over * rise) / (w / 2);
		for (const s of [-1, 1]) parts.push(p(slat([s * (w / 2 + over), eave - drop, 0], [0, eave + rise, 0], d + 2 * over, 0.012), s < 0 ? roof : shade(roof, 0.9)));
		parts.push(p(gable(w, rise * 0.94, d, 0, eave, 0), wall), p(box(0.026, 0.016, d + 2 * over, 0, eave + rise + 0.006, 0), shade(roof, 0.7)));
		if (rand() < 0.4) parts.push(p(post(0.01, 0.12, w * 0.25, eave + rise * 0.5 + 0.04, -d * 0.25, 5), DARK));
	} else {
		const [front, back] = [eave + 0.07, eave - 0.005];
		parts.push(p(slat([0, front, d / 2 + over], [0, back, -d / 2 - over], w + 2 * over, 0.012), roof), p(box(w, 0.07, 0.01, 0, eave + 0.035, d / 2 - 0.005), wall));
		for (const s of [-1, 1]) parts.push(p(faces3(s * (w / 2), eave, d / 2, eave + 0.07, -d / 2, eave - 0.005), wall));
		// Patches of other scrap on the walls and a rusted sheet on the roof.
		for (let n = whole(rand, 1, 3); n > 0; n--) {
			const s = rand() < 0.5 ? -1 : 1;
			parts.push(p(box(0.01, between(rand, 0.06, 0.12), between(rand, 0.07, 0.14), s * (w / 2 + 0.004), sill + between(rand, 0.05, tall - 0.06), between(rand, -d * 0.3, d * 0.3)), pick(rand, SCRAP)));
		}
		parts.push(p(slat([w * 0.1, front + 0.004, d * 0.2], [w * 0.1, back + 0.008 + (front - back) * 0.35, -d * 0.2], w * 0.45, 0.006), RUST));
		parts.push(p(post(0.011, 0.14, -w * 0.28, eave + 0.07, -d * 0.2, 5), DARK), p(box(0.03, 0.008, 0.03, -w * 0.28, eave + 0.145, -d * 0.2), DARK));
	}
	return parts;
};
/** The triangle closing one side of a lean-to roof, in the wall's plane at `x`. */
const faces3 = (x: number, y0: number, za: number, ya: number, zb: number, yb: number) => {
	const g = new THREE.BufferGeometry();
	const at = x > 0 ? [x, y0, za, x, ya, za, x, yb, zb, x, y0, za, x, yb, zb, x, y0, zb] : [x, y0, za, x, yb, zb, x, ya, za, x, y0, za, x, y0, zb, x, yb, zb];
	g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	g.computeVertexNormals();
	return g;
};

/** A plank walk from one platform's edge to the other's: two long boards on paired piles, a rope rail on one side of some. */
const walkParts = (a: Platform, b: Platform, wood: Rgb, rand: Rand, lean: boolean) => {
	const parts: THREE.BufferGeometry[] = [];
	const ang = Math.atan2(b.z - a.z, b.x - a.x);
	const [ux, uz] = [Math.cos(ang), Math.sin(ang)];
	const [nx, nz] = [-uz, ux];
	const apart = Math.hypot(b.x - a.x, b.z - a.z);
	const [s0, s1] = [edgeOf(a, ang) - 0.03, apart - edgeOf(b, ang + Math.PI) + 0.03];
	const at = (s: number, side: number): Xyz => [a.x + ux * s + nx * side, a.top + ((b.top - a.top) * s) / apart, a.z + uz * s + nz * side];
	for (const side of [-0.024, 0.024]) {
		const [from, to] = [at(s0, side), at(s1, side)];
		parts.push(p(slat([from[0], from[1] - 0.0095, from[2]], [to[0], to[1] - 0.0095, to[2]], 0.042, 0.014), shade(wood, between(rand, 0.88, 1.05))));
	}
	const long = s1 - s0;
	const pairs = Math.max(1, Math.floor(long / 0.42));
	for (let n = 0; n < pairs; n++) {
		const s = s0 + (long * (n + 0.5)) / pairs;
		const [l, r] = [at(s, -0.05), at(s, 0.05)];
		parts.push(...pile(l[0], l[2], l[1] - 0.02, 0.8, rand), ...pile(r[0], r[2], r[1] - 0.02, 0.8, rand));
		parts.push(p(slat([l[0], l[1] - 0.024, l[2]], [r[0], r[1] - 0.024, r[2]], 0.022, 0.016), shade(PILE, 0.85)));
	}
	if (rand() < 0.5 && !lean) {
		const side = rand() < 0.5 ? -0.05 : 0.05;
		const posts = Math.max(2, Math.round(long / 0.3) + 1);
		let last: Xyz | null = null;
		for (let n = 0; n < posts; n++) {
			const q = at(s0 + 0.03 + ((long - 0.06) * n) / (posts - 1), side);
			parts.push(p(box(0.012, 0.1, 0.012, q[0], q[1] + 0.05, q[2]), shade(PILE, 0.9)));
			const head: Xyz = [q[0], q[1] + 0.095, q[2]];
			if (last) parts.push(p(slat(last, head, 0.006, 0.006), ROPE));
			last = head;
		}
	}
	return parts;
};

/** The jetty: cross-boarded on two stringers and paired piles, bollards at its end and a ladder down to the water. */
const jettyParts = (pl: Platform, j: Jetty, wood: Rgb, rand: Rand) => {
	const parts: THREE.BufferGeometry[] = [];
	const ang = Math.atan2(j.z - pl.z, j.x - pl.x);
	const [ux, uz] = [Math.cos(ang), Math.sin(ang)];
	const [nx, nz] = [-uz, ux];
	const s0 = edgeOf(pl, ang) - 0.03;
	const s1 = Math.hypot(j.x - pl.x, j.z - pl.z);
	const at = (s: number, side: number, y = pl.top): Xyz => [pl.x + ux * s + nx * side, y, pl.z + uz * s + nz * side];
	for (let s = s0 + 0.034; s < s1 - 0.02; s += 0.054) {
		const e = Math.min(s + 0.048, s1);
		const c = [at(s, -0.075), at(e, -0.075), at(e, 0.075), at(s, 0.075)].map((q) => [q[0], q[2]] as const);
		if (rand() < 0.03) continue;
		parts.push(p(board(c, pl.top), shade(wood, between(rand, 0.84, 1.06))));
	}
	for (const side of [-0.055, 0.055]) parts.push(p(slat(at(s0, side, pl.top - 0.02), at(s1, side, pl.top - 0.02), 0.026, 0.03), shade(PILE, 0.85)));
	const pairs = Math.max(2, Math.ceil((s1 - s0) / 0.35));
	for (let n = 1; n <= pairs; n++) {
		const s = s0 + ((s1 - s0 - 0.03) * n) / pairs;
		for (const side of [-0.07, 0.07]) {
			const q = at(s, side);
			parts.push(...pile(q[0], q[2], pl.top - 0.035, 0.9, rand));
		}
	}
	for (const side of [-0.06, 0.06]) {
		const q = at(s1 - 0.03, side);
		parts.push(p(box(0.03, 0.05, 0.03, q[0], pl.top + 0.025, q[2]), DARK), p(box(0.038, 0.01, 0.038, q[0], pl.top + 0.052, q[2]), DARK));
	}
	// The ladder goes down on the side a boat lies.
	const side = Math.sign((j.tie.x - j.x) * nx + (j.tie.z - j.z) * nz) || 1;
	const rails = [-0.025, 0.025].map((o) => [at(s1 - 0.12 + o, side * 0.08), at(s1 - 0.12 + o, side * 0.08, -0.15)] as const);
	for (const [hi, lo] of rails) parts.push(p(slat(hi, lo, 0.01, 0.01), DARK));
	for (let y = pl.top - 0.06; y > -0.1; y -= 0.09) parts.push(p(slat(at(s1 - 0.145, side * 0.08, y), at(s1 - 0.095, side * 0.08, y), 0.008, 0.008), DARK));
	return parts;
};

/** Each feature's parts, made about its own spot (its foot at 0, its front toward +x), for the caller to turn and place. */
const featureParts = (kind: FeatureKind, rand: Rand, flag: readonly [Rgb, Rgb]): THREE.BufferGeometry[] => {
	switch (kind) {
		case "rack": {
			const parts = [...[-0.11, 0.11].flatMap((x) => [-1, 1].map((s) => p(slat([x, 0, s * 0.05], [x, 0.16, 0], 0.012, 0.012), PILE)))];
			parts.push(p(slat([-0.13, 0.16, 0], [0.13, 0.16, 0], 0.014, 0.014), PILE), ...rope([-0.11, 0.11, 0.02], [0.11, 0.11, 0.02], 0.01));
			for (let n = 0; n < 5; n++) parts.push(p(box(0.012, 0.045, 0.022, -0.08 + n * 0.04, 0.08, 0.02), shade(FISH, between(rand, 0.85, 1.05))));
			parts.push(p(box(0.2, 0.11, 0.004, 0, 0.1, -0.012), NET), p(slat([-0.1, 0.165, -0.004], [0.1, 0.165, -0.004], 0.03, 0.006), NET));
			return parts;
		}
		case "pots":
			return [p(wheel(0.03, 0.09, 0, 0.03, 0, 7).rotateY(Math.PI / 2), [0.6, 0.5, 0.32]), p(new THREE.ConeGeometry(0.03, 0.04, 7).rotateZ(-Math.PI / 2).translate(0.065, 0.03, 0), [0.56, 0.46, 0.3]), p(wheel(0.026, 0.08, 0.02, 0.085, 0.01, 7).rotateY(Math.PI / 2 + 0.3), [0.64, 0.54, 0.34]), ...rope([-0.05, 0.02, 0.02], [-0.12, 0.002, 0.05], 0.004)];
		case "trap": {
			const parts: THREE.BufferGeometry[] = [];
			for (let n = 0; n < 8; n++) {
				const a = (n / 8) * TAU;
				parts.push(p(pole([Math.cos(a) * 0.2, -0.5, Math.sin(a) * 0.2], [Math.cos(a) * 0.2, 0.14, Math.sin(a) * 0.2], 0.009, 4), PILE));
			}
			parts.push(p(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 8, 1, true).translate(0, -0.08, 0), NET));
			for (let n = 1; n <= 3; n++) parts.push(p(pole([0.2 + n * 0.13, -0.5, 0], [0.2 + n * 0.13, 0.12, 0], 0.009, 4), PILE));
			parts.push(p(box(0.4, 0.26, 0.004, 0.42, -0.06, 0), NET), ...[0, 1, 2].map((n) => p(blob(0.018, 0.25 + n * 0.12, 0.08, 0.008), BUOYS[0]!)));
			return parts;
		}
		case "canoe": {
			const hull = pick(rand, HULLS);
			const parts = [
				p(turned([[-0.23, 0.001], [-0.19, 0.02], [-0.1, 0.03], [0.08, 0.03], [0.18, 0.02], [0.24, 0.001]], 0.65, 1, 6).translate(0, 0.004, 0), hull),
				p(box(0.34, 0.004, 0.038, 0, 0.022, 0), shade(PILE, 0.7)),
				p(box(0.4, 0.008, 0.062, 0, 0.012, 0), pick(rand, HULLS.filter((c) => c !== hull))),
				p(box(0.012, 0.006, 0.058, 0.05, 0.026, 0), PILE),
				p(slat([-0.12, 0.028, -0.02], [0.06, 0.03, 0.022], 0.008, 0.004), PILE),
				p(box(0.05, 0.004, 0.022, 0.085, 0.031, 0.028), PILE),
			];
			if (rand() < 0.5) {
				for (const x of [-0.08, 0.08]) parts.push(p(slat([x, 0.026, 0], [x, 0.018, 0.17], 0.008, 0.008), PILE));
				parts.push(p(turned([[-0.16, 0.001], [-0.12, 0.011], [0.12, 0.011], [0.16, 0.001]], 1, 1, 5).translate(0, 0.004, 0.17), shade(PILE, 1.1)));
			}
			return parts;
		}
		case "buoy": {
			const tint = pick(rand, BUOYS);
			return [p(taper(0.024, 0.04, 0.07, 0.012), tint), p(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 7, 1, true).translate(0, 0.03, 0), WHITE), p(post(0.004, 0.1, 0, 0.09, 0, 4), DARK), p(box(0.03, 0.022, 0.004, 0, 0.13, 0), shade(tint, 0.9))];
		}
		case "derrick": {
			const apex: Xyz = [0.06, 0.42, 0];
			const tip: Xyz = [0.4, 0.3, 0];
			return [
				...[-1, 1].map((s) => p(slat([-0.02, 0, s * 0.08], apex, 0.02, 0.02), YELLOW)),
				p(slat(apex, [-0.2, 0, 0], 0.016, 0.016), YELLOW),
				p(slat([0.02, 0.05, 0], tip, 0.024, 0.024), RUST),
				p(slat(apex, tip, 0.005, 0.005), DARK),
				p(slat(tip, [0.4, -0.12, 0], 0.005, 0.005), DARK),
				p(box(0.02, 0.03, 0.02, 0.4, -0.135, 0), DARK),
				p(box(0.09, 0.06, 0.07, 0.4, -0.18, 0), pick(rand, [RUST, STEEL, [0.3, 0.36, 0.34]] as const)),
				p(wheel(0.035, 0.06, -0.08, 0.05, 0), DARK),
				p(box(0.1, 0.02, 0.09, -0.08, 0.01, 0), STEEL),
				p(slat([-0.08, 0.05, 0.035], [-0.05, 0.08, 0.06], 0.008, 0.008), STEEL),
			];
		}
		case "heap": {
			const parts: THREE.BufferGeometry[] = [];
			for (let n = whole(rand, 3, 4); n > 0; n--) {
				const [w, h, d] = [between(rand, 0.04, 0.08), between(rand, 0.015, 0.04), between(rand, 0.03, 0.07)];
				parts.push(p(box(w, h, d, between(rand, -0.04, 0.04), h / 2 + (n < 2 ? 0.02 : 0), between(rand, -0.04, 0.04)).rotateY(rand() * TAU), pick(rand, SCRAP)));
			}
			parts.push(p(new THREE.CylinderGeometry(0.035, 0.035, 0.024, 8).translate(0.06, 0.012, 0.03), [0.12, 0.12, 0.13]), p(post(0.028, 0.08, -0.06, 0.04, 0.03, 8), pick(rand, [[0.24, 0.4, 0.6], RUST, [0.3, 0.5, 0.32]] as const)));
			return parts;
		}
		case "planter": {
			const parts = [p(box(0.26, 0.06, 0.11, 0, 0.03, 0), shade(PILE, 1.15)), p(box(0.24, 0.006, 0.09, 0, 0.062, 0), SOIL)];
			for (let n = 0; n < 4; n++) {
				const x = -0.09 + n * 0.06;
				if (rand() < 0.5) parts.push(p(cone(0.026, between(rand, 0.05, 0.09), x, 0.09, between(rand, -0.02, 0.02), 5), pick(rand, LEAF)));
				else parts.push(p(blob(0.03, x, 0.085, 0, [1, 0.8, 1], 5, 3), pick(rand, LEAF)), ...(rand() < 0.6 ? [p(box(0.014, 0.014, 0.014, x + 0.014, 0.1, 0.018), pick(rand, FRUIT))] : []));
			}
			return parts;
		}
		case "tank": {
			const tint = pick(rand, [[0.24, 0.42, 0.6], [0.6, 0.62, 0.62], [0.16, 0.17, 0.18]] as const);
			return [
				...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.012, 0.08, 0.012, sx * 0.05, 0.04, sz * 0.05), PILE))),
				p(box(0.13, 0.012, 0.13, 0, 0.082, 0), PILE),
				p(post(0.065, 0.13, 0, 0.153, 0, 9), tint),
				...[0.12, 0.19].map((y) => p(new THREE.CylinderGeometry(0.068, 0.068, 0.008, 9, 1, true).translate(0, y, 0), shade(tint, 0.75))),
				p(cone(0.068, 0.03, 0, 0.233, 0, 9), shade(tint, 0.9)),
				p(slat([0.06, 0.11, 0], [0.1, 0.11, 0], 0.008, 0.008), STEEL),
				p(box(0.01, 0.02, 0.01, 0.1, 0.1, 0), STEEL),
			];
		}
		case "turbine": {
			const hub: Xyz = [0.035, 0.56, 0];
			return [
				p(pole([0, 0, 0], [0, 0.55, 0], 0.012, 5), WHITE),
				p(box(0.06, 0.026, 0.026, 0.005, 0.56, 0), WHITE),
				p(blob(0.014, hub[0], hub[1], hub[2]), DARK),
				...[0, 1, 2].map((n) => {
					const a = (n / 3) * TAU + 0.4;
					return p(slat(hub, [hub[0], hub[1] + Math.cos(a) * 0.13, Math.sin(a) * 0.13], 0.016, 0.004), WHITE);
				}),
				p(box(0.05, 0.04, 0.003, -0.05, 0.57, 0), WHITE),
				...[0, 1, 2].map((n) => p(slat([0, 0.4, 0], [Math.cos((n / 3) * TAU) * 0.14, 0, Math.sin((n / 3) * TAU) * 0.14], 0.003, 0.003), DARK)),
			];
		}
		case "tower": {
			const parts = [
				p(taper(0.16, 0.19, 0.8, 0.4, 8), WHITE),
				p(taper(0.145, 0.16, 0.2, 0.9, 8), RED),
				p(taper(0.13, 0.145, 0.36, 1.18, 8), WHITE),
				p(post(0.19, 0.022, 0, 1.37, 0, 10), DARK),
				p(new THREE.CylinderGeometry(0.185, 0.185, 0.06, 10, 1, true).translate(0, 1.41, 0), DARK),
				p(post(0.09, 0.13, 0, 1.445, 0, 8), LAMP),
				p(cone(0.115, 0.1, 0, 1.56, 0, 8), RED),
				p(blob(0.015, 0, 1.62, 0), DARK),
				p(box(0.012, 0.15, 0.07, 0.188, 0.075, 0), DARK),
			];
			for (const [y, out] of [[0.4, 0.175], [0.7, 0.164], [1.1, 0.141]] as const) parts.push(p(box(0.012, 0.045, 0.035, out - 0.004, y, 0), WINDOW));
			return parts;
		}
		case "flag": {
			const [a, b] = flag;
			const parts = [p(pole([0, 0, 0], [0, 0.62, 0], 0.009, 5), WHITE), p(slat([0.012, 0.62, 0], [0.012, 0.3, 0], 0.003, 0.003), ROPE)];
			for (let n = 0; n < 3; n++) {
				const bend = n % 2 ? 0.18 : -0.18;
				for (const [y, tint] of [[0.585, a], [0.545, b]] as const) parts.push(p(box(0.062, 0.04, 0.004, 0.035 + n * 0.06, y, 0).rotateY(bend * 0.5), tint));
			}
			return parts;
		}
		case "lamp":
			return [p(box(0.014, 0.24, 0.014, 0, 0.12, 0), DARK), p(box(0.05, 0.008, 0.008, 0.02, 0.235, 0), DARK), p(box(0.024, 0.032, 0.024, 0.04, 0.21, 0), LAMP), p(box(0.03, 0.008, 0.03, 0.04, 0.23, 0), DARK)];
		case "crib":
			return [];
	}
};
/** A tapered round body standing on `y`: a buoy's float, a tower's stage. */
const taper = (top: number, bottom: number, h: number, y: number, sides = 7) => new THREE.CylinderGeometry(top, bottom, h, sides).translate(0, y, 0);
/** Things that float rather than stand on the bottom. */
const AFLOAT = new Set<FeatureKind>(["canoe", "buoy"]);

/** The whole village in its own frame (its middle at 0, 0): what stands, and what floats beside it. Drawn `lean`, it leaves off rails and door lamps. */
const drawVillage = (v: Village, lean = false) => {
	const rand = randOf(hashOf(`${v.id}:${v.name}`));
	const wood = pick(rand, DECKS);
	const flag = pick(rand, FLAGS);
	const local = (x: number, z: number) => [x - v.x, z - v.z] as const;
	const platforms = v.platforms.map((q) => ({ ...q, x: q.x - v.x, z: q.z - v.z }));
	const still: THREE.BufferGeometry[] = [];
	const afloat: THREE.BufferGeometry[] = [];
	const [jx, jz] = local(v.jetty.x, v.jetty.z);
	const jetty: Jetty = { ...v.jetty, x: jx, z: jz, tie: { x: v.jetty.tie.x - v.x, z: v.jetty.tie.z - v.z } };
	platforms.forEach((pl, n) => {
		const exits: [number, number][] = [];
		for (const w of v.walks) {
			if (w.from !== n && w.to !== n) continue;
			const other = platforms[w.from === n ? w.to : w.from]!;
			const a = Math.atan2(other.z - pl.z, other.x - pl.x);
			exits.push([pl.x + Math.cos(a) * edgeOf(pl, a), pl.z + Math.sin(a) * edgeOf(pl, a)]);
		}
		if (jetty.from === n) {
			const a = Math.atan2(jetty.z - pl.z, jetty.x - pl.x);
			exits.push([pl.x + Math.cos(a) * edgeOf(pl, a), pl.z + Math.sin(a) * edgeOf(pl, a)]);
		}
		still.push(...deckParts(pl, exits, wood, rand, v.kind === "lighthouse" && n === 0, lean));
	});
	for (const w of v.walks) still.push(...walkParts(platforms[w.from]!, platforms[w.to]!, wood, rand, lean));
	still.push(...jettyParts(platforms[jetty.from]!, jetty, wood, rand));
	for (const h of v.huts) {
		const [x, z] = local(h.x, h.z);
		still.push(...moved(hutParts(h, rand, lean), x, platforms[h.on]!.top, z, h.turn));
	}
	for (const f of v.features) {
		const [x, z] = local(f.x, f.z);
		const y = f.on === null ? 0 : platforms[f.on]!.top;
		// What floats rides the swell where it lies, not at the village's middle.
		if (AFLOAT.has(f.kind)) afloat.push(...moved(featureParts(f.kind, rand, flag), x, y, z, f.turn).map((g) => riding(g, [x, 0, z])));
		else still.push(...moved(featureParts(f.kind, rand, flag), x, y, z, f.turn));
	}
	// The village's own canoe at the jetty is tied to it.
	const canoe = v.features.find((f) => f.kind === "canoe" && Math.hypot(f.x - v.jetty.x, f.z - v.jetty.z) < 0.5);
	if (canoe) {
		const pl = platforms[jetty.from]!;
		const a = Math.atan2(jetty.z - pl.z, jetty.x - pl.x);
		const [cx, cz] = local(canoe.x, canoe.z);
		// Its painter is made fast on the jetty and rides with the canoe at the other end.
		const [from, to]: [Xyz, Xyz] = [[jetty.x - Math.cos(a) * 0.08, pl.top + 0.03, jetty.z - Math.sin(a) * 0.08], [cx + Math.cos(a) * 0.2, 0.03, cz + Math.sin(a) * 0.2]];
		afloat.push(...rope(from, to, 0.05).map((g) => riding(g, [cx, 0, cz], 0, { from, to, end: 1 })));
	}
	return { still: mergeGeometries(still), afloat: afloat.length ? mergeGeometries(afloat) : null };
};

/** A cache as a crate (or two) or a barrel, with a sack beside it now and then; its foot at 0. */
const drawCache = (cache: Cache) => {
	const rand = randOf(hashOf(cache.id));
	const parts: THREE.BufferGeometry[] = [];
	if (rand() < 0.6) {
		const wood = shade(DECKS[0]!, between(rand, 0.9, 1.15));
		parts.push(p(box(0.08, 0.06, 0.07, 0, 0.03, 0), wood), ...[0.012, 0.048].map((y) => p(box(0.084, 0.01, 0.074, 0, y, 0), shade(wood, 0.6))));
		if (rand() < 0.4) parts.push(p(box(0.05, 0.04, 0.05, 0.005, 0.08, 0.004).rotateY(0.4), shade(wood, 1.08)), p(box(0.054, 0.008, 0.054, 0.005, 0.08, 0.004).rotateY(0.4), shade(wood, 0.6)));
	} else {
		const tint = pick(rand, [shade(DECKS[0]!, 0.9), [0.24, 0.4, 0.6], RUST] as const);
		parts.push(p(post(0.03, 0.085, 0, 0.0425, 0, 9), tint), ...[0.015, 0.07].map((y) => p(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 9, 1, true).translate(0, y, 0), DARK)), p(post(0.027, 0.004, 0, 0.087, 0, 9), shade(tint, 0.7)));
	}
	if (rand() < 0.5) parts.push(p(blob(0.026, 0.065, 0.02, 0.025, [1, 0.8, 1.2]), [0.62, 0.54, 0.38]));
	const turn = rand() * TAU;
	return mergeGeometries(parts.map((g) => g.rotateY(turn)));
};

const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute("position").count) / 3;
/** About as much as one village may cost to draw; one that comes out over it is drawn again, lean. */
const BUDGET = 5600;
/** A rig is steel where a village is timber: what stands on it keeps a little of its paint, the legs and decks none, and the legs are braced. */
const asRig = (g: THREE.BufferGeometry, deck: number) => {
	const [at, tint] = [g.getAttribute("position"), g.getAttribute("aTint")];
	if (!tint) return g;
	for (let i = 0; i < at.count; i++) {
		const [r, gr, b] = [tint.getX(i), tint.getY(i), tint.getZ(i)];
		const grey = 0.3 * r + 0.55 * gr + 0.15 * b;
		const keep = at.getY(i) > deck + 0.04 ? 0.45 : 0.08;
		tint.setXYZ(i, (grey * 0.86 + 0.04) * (1 - keep) + r * keep, (grey * 0.92 + 0.05) * (1 - keep) + gr * keep, (grey * 1.0 + 0.07) * (1 - keep) + b * keep);
	}
	return g;
};
const drawWithin = (v: Village) => {
	if (v.rig) {
		const made = drawVillage(v);
		const deck = Math.min(...v.platforms.map((p) => p.top));
		// Yellow bracing between the legs under each deck, and a band at the splash line: an oil rig's look.
		const YELLOW: Rgb = [0.92, 0.72, 0.14];
		const extra = v.platforms.flatMap((p) => {
			// In the village's own frame, as the rest of it is drawn.
			const legs = [0, 1, 2, 3].map((k) => [p.x - v.x + p.r * 0.7 * Math.cos(k * 1.5708 + p.turn + 0.785), p.z - v.z + p.r * 0.7 * Math.sin(k * 1.5708 + p.turn + 0.785)] as const);
			return legs.flatMap(([x, z], k) => {
				const [nx, nz] = legs[(k + 1) % 4] as readonly [number, number];
				return [
					painted(new THREE.CylinderGeometry(0.045, 0.05, p.top + 1.5, 8).translate(x, (p.top - 1.5) / 2, z), [0.5, 0.53, 0.57]),
					painted(new THREE.CylinderGeometry(0.052, 0.052, 0.14, 8).translate(x, 0.12, z), YELLOW),
					painted(beam([x, p.top - 0.08, z], [nx, p.top * 0.35, nz], 0.022), YELLOW),
					painted(beam([x, p.top * 0.35, z], [nx, p.top * 0.35, nz], 0.022), [0.5, 0.53, 0.57]),
				];
			});
		});
		const still = mergeGeometries([asRig(made.still, deck), ...extra]);
		made.still.dispose();
		return { still, afloat: made.afloat };
	}
	const full = drawVillage(v);
	if (triangles(full.still) + (full.afloat ? triangles(full.afloat) : 0) <= BUDGET) return full;
	full.still.dispose();
	full.afloat?.dispose();
	return drawVillage(v, true);
};

/** Draws the villages and keeps track of which caches have been taken. Every point it is asked about is in the world's own frame, before drift. */
export const createVillages = (scene: TessellateScene, villages: Village[]) => {
	const material = scene.shader(STILL, FRAGMENT);
	const afloatPaint = scene.shader(vertexRiding(1, 1), FRAGMENT);
	const drawn = villages.map((v) => {
		const { still, afloat } = drawWithin(v);
		const mesh = scene.adopt(new THREE.Mesh(still, material));
		const floats = afloat ? scene.adopt(new THREE.Mesh(afloat, afloatPaint)) : null;
		mesh.name = "village";
		if (floats) floats.name = "village:afloat";
		// Standing still, a village can be left out of a frame it is not in; adopting turns that off.
		mesh.frustumCulled = true;
		const caches = v.loot.map((cache) => {
			const box = scene.adopt(new THREE.Mesh(drawCache(cache), material));
			box.frustumCulled = true;
			return { cache, mesh: box, taken: false };
		});
		return { v, mesh, floats, caches };
	});
	const byId = new Map(drawn.flatMap((d) => d.caches.map((c) => [c.cache.id, c] as const)));
	const api = {
		/** Slides them with the world under a town that has drifted `dx`, `dz`. */
		shift(dx: number, dz: number) {
			for (const { v, mesh, floats, caches } of drawn) {
				mesh.position.set(v.x - dx, 0, v.z - dz);
				floats?.position.set(v.x - dx, 0, v.z - dz);
				for (const { cache, mesh: box } of caches) box.position.set(cache.x - dx, cache.y, cache.z - dz);
			}
		},
		/** The villages within `reach` of a point (counting from their nearest edge), nearest first, each with the caches in reach not yet taken. */
		near(x: number, z: number, reach: number) {
			return drawn
				.map((d) => ({ d, far: Math.hypot(d.v.x - x, d.v.z - z) - d.v.extent }))
				.filter(({ far }) => far <= reach)
				.sort((a, b) => a.far - b.far)
				.map(({ d }) => ({ village: d.v, loot: d.caches.filter((c) => !c.taken && Math.hypot(c.cache.x - x, c.cache.z - z) <= reach).map((c) => c.cache) }));
		},
		/** Takes a cache: it goes from the deck. False if there is no such cache or it was taken already. */
		take(lootId: string) {
			const c = byId.get(lootId);
			if (!c || c.taken) return false;
			c.taken = true;
			c.mesh.visible = false;
			return true;
		},
		/** Which caches are gone, as a save has it: those are hidden and every other is put back. */
		setTaken(ids: string[]) {
			const gone = new Set(ids);
			for (const c of byId.values()) {
				c.taken = gone.has(c.cache.id);
				c.mesh.visible = !c.taken;
			}
		},
		/** For tests: each village drawn, how much there is of it and which caches are left. */
		debug: () =>
			drawn.map(({ v, mesh, floats, caches }) => ({
				id: v.id,
				name: v.name,
				kind: v.kind,
				x: v.x,
				z: v.z,
				extent: v.extent,
				platforms: v.platforms.length,
				huts: v.huts.length,
				triangles: triangles(mesh.geometry) + (floats ? triangles(floats.geometry) : 0) + caches.reduce((s, c) => s + triangles(c.mesh.geometry), 0),
				caches: caches.map((c) => ({ id: c.cache.id, taken: c.taken, shown: c.mesh.visible })),
			})),
		dispose() {
			for (const { mesh, floats, caches } of drawn) {
				for (const m of [mesh, floats, ...caches.map((c) => c.mesh)]) {
					if (!m) continue;
					scene.drop(m);
					m.geometry.dispose();
				}
			}
			drawn.length = 0;
			byId.clear();
			material.dispose();
			afloatPaint.dispose();
		},
	};
	api.shift(0, 0);
	return api;
};
