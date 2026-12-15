/**
 * The villages: small settlements out on the water, each there for a reason and each lived in. A fishing village
 * (smokehouse, drying racks, nets on their poles, a fish trap, canoes), a boatyard (a hull in frames, a slip, a
 * timber stack), a salt works (pans, white heaps, a boiling house), pearl divers (a dive ladder, shell heaps, a
 * sorting table, a longline of floats), a trading post (a store with an awning, a fuel pump, a crane), a lighthouse
 * and its keepers, and a research station (a lab cabin, an instrument mast, an A-frame over the side). Every one has
 * a common deck with a hearth where people sit at dusk and a notice board, a landing with a jetty a boat can lie at,
 * homes with windows that light at night and chimneys that smoke, and a crate or two put by for whoever calls.
 *
 * How one is built follows the water it stands in (`VillageStyle`): thatch on bamboo piles over a reef, long
 * boardwalks among mangroves, tarred timber and painted clapboard on a cold coast, cabins and tents on an ice camp;
 * where the seas run big the decks are lifted on steel legs.
 *
 * `planVillages`, `villageGround` and `villageSolid` are plain arithmetic, the same for a seed every time.
 * `createVillages` draws them: one mesh per village standing still on its piles, one for what floats beside it
 * riding the swell, one small mesh per cache so that a cache taken can be hidden, and a few puffs of smoke over the
 * chimneys of whichever village is nearest.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FREEBOARD } from "@/lab/tessellate/layout";
import type { TessellateScene } from "@/lab/tessellate/scene";
import type { ItemId } from "./survive";
import { blob, box, cone, dome, FRAGMENT, gable, hip, LAMP, painted, post, type Rgb, riding, shade, STILL, STILL_MANY, taper, turned, vertexRiding, wheel, WINDOW, type Xyz } from "./shapes";

// ---------------------------------------------------------------------------------------------------------------
// What a village is
// ---------------------------------------------------------------------------------------------------------------

/** Why a village is there. In the order the missions send you from one to the next. */
export const VILLAGE_KINDS = ["fishing", "post", "boatyard", "salt", "pearl", "light", "station"] as const;
export type VillageKind = (typeof VILLAGE_KINDS)[number];
/** How it is built, which follows the water it stands in. */
export type VillageStyle = "stilt" | "boardwalk" | "harbour" | "ice";
/** The style for each climate and biome there is; anything not listed is built as a reef village. Biomes are added here. */
export const STYLE_FOR: Record<string, VillageStyle> = { lagoon: "stilt", reef: "stilt", mangrove: "boardwalk", "high-seas": "harbour", coast: "harbour", "cold-coast": "harbour", "north-swell": "ice", arctic: "ice", ice: "ice" };
export const styleFor = (climate: string): VillageStyle => STYLE_FOR[climate] ?? "stilt";

/** A deck on piles: round (`r` its radius) or square (`r` half its side, turned by `turn`). `top` is its walking height. */
export interface Platform {
	x: number;
	z: number;
	r: number;
	top: number;
	square: boolean;
	turn: number;
	/** What the deck is for: the common where people gather, the landing the jetty leaves, the work deck, a home deck, a lighthouse's crib. */
	role: "common" | "landing" | "work" | "home" | "crib";
}
/** A plank walk between two platforms, by their place in `platforms`. */
export interface Walk {
	from: number;
	to: number;
}
/** A thatched house, a round hut under a cone of thatch, a clapboard house under a pitched roof, a work shed, a cabin, a tent. */
export type HutForm = "thatch" | "round" | "gable" | "shed" | "cabin" | "tent";
export type HutUse = "home" | "store" | "smokehouse" | "boathouse" | "boiling" | "loft" | "keeper" | "lab";
/** A building standing on a platform (`on`), its door facing the platform's middle. `w` across the door's wall, `d` front to back, `tall` to its eaves. */
export interface Hut {
	x: number;
	z: number;
	turn: number;
	w: number;
	d: number;
	tall: number;
	form: HutForm;
	use: HutUse;
	wall: Rgb;
	roof: Rgb;
	/** A stove inside: a stack on the roof, and smoke from it. */
	chimney: boolean;
	on: number;
	/** A stilt house: its floor this far over the deck on posts of its own, with steps up to the door. */
	raised?: number;
}
export type FeatureKind =
	| "lamp"
	| "flag"
	| "board"
	| "hearth"
	| "bench"
	| "crates"
	| "barrel"
	| "line"
	| "planter"
	| "rack"
	| "nets"
	| "pots"
	| "trap"
	| "canoe"
	| "slip"
	| "frame"
	| "timber"
	| "sawhorse"
	| "pan"
	| "saltheap"
	| "windpump"
	| "ladder"
	| "shells"
	| "table"
	| "longline"
	| "pump"
	| "drums"
	| "crane"
	| "crib"
	| "tower"
	| "bell"
	| "mast"
	| "solar"
	| "aframe"
	| "tank"
	| "buoy"
	| "garden"
	| "hauled"
	| "rod"
	| "oven";
/** Something a village has besides its buildings. `on` is the platform it stands on (for the lamp at the jetty's end, the platform the jetty leaves from), or null for something in the water. */
export interface Feature {
	kind: FeatureKind;
	x: number;
	z: number;
	turn: number;
	on: number | null;
}
/** A crate or a barrel put by on a deck for whoever calls, and what is in it. `y` is the deck it stands on. */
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
/** Something a village sells: `n` of an item, or so much fuel (for whoever fits tanks: see `sells` in game.ts). */
export interface Ware {
	id: string;
	label: string;
	price: number;
	item?: ItemId;
	n?: number;
	fuel?: number;
}
/** Somebody a village has: their trade, and where their work is (feature kinds, `hut:<use>`, `jetty`, `hearth`), nearest first. */
export interface Role {
	trade: string;
	at: readonly string[];
}
export interface Village {
	id: string;
	name: string;
	kind: VillageKind;
	style: VillageStyle;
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
	/** A few sentences of why it is here. */
	lore: string;
	/** One of the villages the missions' chains run through: the home waters have one of each kind. */
	story: boolean;
	/** Who lives here, by trade: four to ten of them. */
	roles: Role[];
	/** What it sells, and what it pays over the odds for (a share of the usual price). */
	sells: Ware[];
	buys: Partial<Record<ItemId, number>>;
	/** Where its chimneys end, for smoke: in the world's frame. */
	smokes: { x: number; y: number; z: number }[];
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
	/** How they are built: one style for all, or by where each stands (a biome's). A reef village if left out. */
	style?: VillageStyle | ((x: number, z: number) => VillageStyle);
	/** The home waters: the seven nearest are one of each kind, nearest first in the order the missions run, with the names the missions know them by. */
	story?: boolean;
}

/** No nearer the world's middle than this, no nearer another village than `APART`, and this far off any land. */
const NEAREST = 25;
const APART = 30;
const SHORE = 4;
/** How far a village may reach from its middle: sites are chosen with this much room before the village is laid out. */
const ROOM = 4.6;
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

/** How much room each kind of thing takes on a deck, as a circle round its spot. What is not listed stands in the water or is stepped over. */
export const FEATURE_ROOM: Partial<Record<FeatureKind, number>> = {
	lamp: 0.035,
	flag: 0.035,
	board: 0.07,
	hearth: 0.1,
	bench: 0.07,
	crates: 0.08,
	barrel: 0.045,
	line: 0.05,
	planter: 0.1,
	rack: 0.13,
	nets: 0.14,
	pots: 0.07,
	slip: 0.2,
	frame: 0.2,
	timber: 0.13,
	sawhorse: 0.09,
	pan: 0.15,
	saltheap: 0.08,
	windpump: 0.06,
	ladder: 0.05,
	shells: 0.09,
	table: 0.1,
	pump: 0.07,
	drums: 0.1,
	crane: 0.12,
	tower: 0.22,
	bell: 0.06,
	mast: 0.06,
	solar: 0.12,
	aframe: 0.12,
	tank: 0.1,
	garden: 0.12,
	hauled: 0.1,
	rod: 0.035,
	oven: 0.07,
};
/** The things somebody works at: a villager whose trade it is stands beside one by day. */
export const WORKED: ReadonlySet<FeatureKind> = new Set<FeatureKind>(["rack", "nets", "pots", "slip", "frame", "timber", "sawhorse", "pan", "saltheap", "windpump", "ladder", "shells", "table", "pump", "drums", "crane", "tower", "bell", "mast", "solar", "aframe", "tank", "crates", "planter", "garden", "rod", "oven", "hauled"]);
/** Whether something in a village is solid at a point in the world's frame: a building's walls, or what stands on its decks. */
export const villageSolid = (villages: readonly Village[], x: number, z: number): boolean => {
	for (const v of villages) {
		if (Math.hypot(x - v.x, z - v.z) > v.extent + 0.5) continue;
		for (const h of v.huts) {
			const [dx, dz] = [x - h.x, z - h.z];
			const [lx, lz] = [dx * Math.cos(h.turn) - dz * Math.sin(h.turn), dx * Math.sin(h.turn) + dz * Math.cos(h.turn)];
			if (Math.abs(lx) < h.w / 2 + 0.02 && Math.abs(lz) < h.d / 2 + 0.02) return true;
		}
		for (const f of v.features) {
			const girth = f.on === null ? undefined : FEATURE_ROOM[f.kind];
			// Only the bulk of a thing stops a walker, a little inside the room it is given.
			if (girth !== undefined && Math.hypot(x - f.x, z - f.z) < girth * 0.6) return true;
		}
	}
	return false;
};

// ---------------------------------------------------------------------------------------------------------------
// Who lives there, what they sell, and why it is there
// ---------------------------------------------------------------------------------------------------------------

/** The people of each kind of village, the ones the missions ask for first. A village has the first few of its list. */
export const ROSTER: Record<VillageKind, { roles: readonly Role[]; people: readonly [number, number] }> = {
	fishing: {
		people: [6, 8],
		roles: [
			{ trade: "Skipper", at: ["jetty", "pots"] },
			{ trade: "Net-mender", at: ["nets"] },
			{ trade: "Smoker", at: ["hut:smokehouse", "rack"] },
			{ trade: "Trap-setter", at: ["pots", "jetty", "rod"] },
			{ trade: "Deckhand", at: ["rack", "jetty", "hauled"] },
			{ trade: "Elder", at: ["hearth", "garden", "planter"] },
			{ trade: "Fisher", at: ["rod", "jetty", "nets"] },
			{ trade: "Fish-wife", at: ["rack", "oven", "garden", "planter"] },
		],
	},
	post: {
		people: [6, 7],
		roles: [
			{ trade: "Trader", at: ["hut:store"] },
			{ trade: "Pump-hand", at: ["pump", "drums"] },
			{ trade: "Postmaster", at: ["hut:store", "crates"] },
			{ trade: "Cook", at: ["hearth", "oven", "garden"] },
			{ trade: "Porter", at: ["crates", "crane"] },
			{ trade: "Ferryman", at: ["jetty", "rod"] },
			{ trade: "Clerk", at: ["hut:store", "crates"] },
		],
	},
	boatyard: {
		people: [5, 6],
		roles: [
			{ trade: "Shipwright", at: ["frame", "slip"] },
			{ trade: "Caulker", at: ["slip", "frame", "hauled"] },
			{ trade: "Sawyer", at: ["timber", "sawhorse"] },
			{ trade: "Apprentice", at: ["sawhorse", "timber"] },
			{ trade: "Sailmaker", at: ["hut:loft", "line"] },
			{ trade: "Rigger", at: ["jetty", "frame"] },
		],
	},
	salt: {
		people: [4, 5],
		roles: [
			{ trade: "Salt-master", at: ["pan", "saltheap"] },
			{ trade: "Raker", at: ["pan"] },
			{ trade: "Boiler", at: ["hut:boiling"] },
			{ trade: "Carrier", at: ["saltheap", "jetty"] },
			{ trade: "Pan-hand", at: ["windpump", "pan"] },
		],
	},
	pearl: {
		people: [5, 6],
		roles: [
			{ trade: "Dive-master", at: ["ladder"] },
			{ trade: "Grader", at: ["table"] },
			{ trade: "Diver", at: ["ladder", "shells"] },
			{ trade: "Tender", at: ["jetty", "rod"] },
			{ trade: "Shell-opener", at: ["shells", "table"] },
			{ trade: "Cook", at: ["hearth", "oven", "garden"] },
		],
	},
	light: {
		people: [4, 4],
		roles: [
			{ trade: "Keeper", at: ["tower"] },
			{ trade: "Under-keeper", at: ["bell", "tower"] },
			{ trade: "Pilot", at: ["jetty", "rod"] },
			{ trade: "Cook", at: ["hearth", "garden", "planter"] },
		],
	},
	station: {
		people: [5, 5],
		roles: [
			{ trade: "Station chief", at: ["hut:lab"] },
			{ trade: "Biologist", at: ["table", "tank"] },
			{ trade: "Dive tech", at: ["aframe"] },
			{ trade: "Radio operator", at: ["mast", "solar"] },
			{ trade: "Cook", at: ["hearth", "garden"] },
		],
	},
};

const SELLS: Record<VillageKind, readonly Ware[]> = {
	fishing: [{ id: "smoked", label: "Smoked fish", price: 10, item: "fish", n: 3 }],
	post: [
		{ id: "timber", label: "Planks", price: 20, item: "wood", n: 4 },
		{ id: "iron", label: "Scrap iron", price: 24, item: "scrap", n: 3 },
		{ id: "provisions", label: "Provisions", price: 18, item: "fruit", n: 3 },
		{ id: "twine", label: "Kelp twine", price: 14, item: "kelp", n: 4 },
		{ id: "fuel", label: "Fuel", price: 30, fuel: 20 },
	],
	boatyard: [{ id: "offcuts", label: "Offcuts", price: 16, item: "wood", n: 4 }],
	salt: [{ id: "saltfish", label: "Salt fish", price: 12, item: "fish", n: 4 }],
	pearl: [{ id: "shell", label: "Oyster shell", price: 10, item: "shell", n: 4 }],
	light: [],
	station: [],
};
const BUYS: Record<VillageKind, Partial<Record<ItemId, number>>> = {
	fishing: { kelp: 1.3, wood: 1.1 },
	post: { wood: 1.2, scrap: 1.2, stone: 1.2, shell: 1.2, kelp: 1.2, ore: 1.2, pearl: 1.2, fish: 1.2, fruit: 1.2 },
	boatyard: { wood: 1.4, scrap: 1.2 },
	salt: { stone: 1.4, fish: 1.2 },
	pearl: { pearl: 1.5 },
	light: { scrap: 1.3, ore: 1.3 },
	station: { shell: 1.3, kelp: 1.3 },
};

/** The names the missions know the home waters' villages by. */
export const STORY_NAMES: Record<VillageKind, string> = { fishing: "Tamsel Row", post: "Halfway Post", boatyard: "Orrin's Slip", salt: "Whitepans", pearl: "Deepwade Beds", light: "Merrin Light", station: "Station Nine" };
/** What each kind is called, as a label. */
export const KIND_LABEL: Record<VillageKind, string> = { fishing: "Fishing village", post: "Trading post", boatyard: "Boatyard", salt: "Salt works", pearl: "Pearl divers", light: "Lighthouse", station: "Research station" };

const ROOTS = ["Salt", "Kerr", "Brin", "Tam", "Orr", "Vell", "Marl", "Sedge", "Gull", "Tern", "Wrack", "Quill", "Hobb", "Pell", "Rook", "Sill", "Mott", "Cray", "Teal", "Dunn"];
const FAMILIES = ["Kerrow", "Tamsel", "Orrin", "Vellan", "Pellow", "Brinnet", "Merrin", "Haskel", "Ostry", "Callo", "Dresset", "Wenning", "Sallis", "Abbery"];
const NUMBERS = ["Two", "Four", "Five", "Seven", "Eleven", "Twelve"];
const nameFor = (r: Rand, kind: VillageKind) => {
	const [family, root] = [pick(r, FAMILIES), pick(r, ROOTS)];
	if (kind === "fishing") return `${family} ${pick(r, ["Row", "Stilts", "Landing", "Walks"])}`;
	if (kind === "post") return `${pick(r, ["Slack Water", "Low Tide", "Long Reach", "Far", "Ebb", "Neap"])} Post`;
	if (kind === "boatyard") return `${family}'s ${pick(r, ["Slip", "Yard"])}`;
	if (kind === "salt") return r() < 0.5 ? `${root}pans` : `${root} Salt Works`;
	if (kind === "pearl") return `${root}wade ${pick(r, ["Beds", "Deep"])}`;
	if (kind === "light") return `${family} Light`;
	return `Station ${pick(r, NUMBERS)}`;
};

/** Why each kind is there, and how it goes on: one of each is put together for a village. */
const WHY: Record<VillageKind, readonly string[]> = {
	fishing: [
		"{name} was built over the fish, to save rowing out to them. The first house stood on six piles and the rest came as the families did.",
		"Four families drove the piles for {name} by hand, one a day through a dry season, where the reef drops into deep water and the shoals turn.",
	],
	post: ["{name} stands where three boat routes cross, and that is the whole of the reason for it. Everything that goes anywhere out here goes by its jetty.", "{name} began as one drum of fuel and somebody to guard it. The store grew round the drum."],
	boatyard: ["Every boat on this water was built or mended on the slip at {name}. The yard is older than any of the boats and has outlasted most of them.", "{name} was put where a current brings driftwood in on every tide. The yard has never bought a plank it could wait for."],
	salt: ["At {name} the sea is let into shallow pans and left to the sun. What is left behind is raked, drained and sold by the sack.", "{name} makes salt from seawater and weather. It was built on the one bank the spring tides only just cover."],
	pearl: ["Under {name} the bottom shelves away, and oysters grow along the edge of it. The village is a platform to dive from and somewhere to breathe afterwards.", "{name} is built over an oyster bed that five families have dived for longer than anybody has written down."],
	light: ["The light at {name} was put up on a crib of timber and rock to mark the shoal. The board that built it has forgotten it. The keepers have not.", "{name} marks the one hard thing in forty miles of water. It has been lit every night but two."],
	station: ["{name} was put here to count what lives in this water. It was funded for three years, some time ago.", "{name} is a laboratory on legs. It measures the sea every hour and sends the numbers to people who have never seen it."],
};
const NOW: Record<VillageKind, readonly string[]> = {
	fishing: ["The boats go out at first light, the smokehouse is lit by noon, and at dusk everybody sits round the hearth.", "They fish, smoke what they catch, and sell what they do not eat to the trading post."],
	post: ["It buys what you have and sells what you lack, and the news is free.", "The trader weighs everything and the pump-hand counts drums. Between them they know where every boat is."],
	boatyard: ["There is a hull in frames on the deck and another promised. The shipwright has never been heard to name a day.", "The saw runs all morning and the caulking mallets all afternoon."],
	salt: ["Four people work it, and a fifth that nobody has seen rakes the far pan at night.", "On a still day you can hear the brine tick as it dries."],
	pearl: ["The divers go down at dusk and come home by the lighthouse.", "Forty dives a day between them, and a pearl in one shell out of a hundred."],
	light: ["Two keepers wind the lamp at dusk and midnight. A pilot takes boats through the shoal for a fish or a favour.", "The log has an entry for every night, and most of them are about the weather."],
	station: ["Five people live in it. They would like more visitors and have nowhere to put them.", "They put a green lamp on the mast so the supply boat can find them. It has never once helped."],
};
const fill = (text: string, words: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, key: string) => words[key] ?? key);

const LOOT: Record<VillageKind, readonly ItemId[]> = {
	fishing: ["fish", "kelp", "shell", "wood"],
	post: ["wood", "scrap", "fruit", "kelp"],
	boatyard: ["wood", "wood", "scrap", "kelp"],
	salt: ["stone", "fish", "shell", "wood"],
	pearl: ["shell", "shell", "fish", "kelp"],
	light: ["scrap", "stone", "wood", "fish"],
	station: ["scrap", "fruit", "shell", "kelp"],
};

// ---------------------------------------------------------------------------------------------------------------
// Paint
// ---------------------------------------------------------------------------------------------------------------

interface Palette {
	decks: readonly Rgb[];
	pile: Rgb;
	walls: readonly Rgb[];
	roofs: readonly Rgb[];
	trim: Rgb;
}
/** Each style's timber and paint. */
const PALETTE: Record<VillageStyle, Palette> = {
	// Sun-bleached bamboo and palm thatch, a little bright paint on a door.
	stilt: {
		decks: [
			[0.66, 0.55, 0.38],
			[0.62, 0.52, 0.4],
			[0.7, 0.58, 0.4],
		],
		pile: [0.44, 0.36, 0.27],
		walls: [
			[0.72, 0.62, 0.42],
			[0.66, 0.56, 0.38],
			[0.36, 0.6, 0.6],
			[0.82, 0.62, 0.34],
			[0.9, 0.88, 0.82],
		],
		roofs: [
			[0.64, 0.54, 0.32],
			[0.56, 0.47, 0.28],
			[0.6, 0.34, 0.22],
		],
		trim: [0.9, 0.86, 0.76],
	},
	// Grey driftwood and rusting tin among the mangroves.
	boardwalk: {
		decks: [
			[0.52, 0.5, 0.46],
			[0.56, 0.52, 0.44],
			[0.48, 0.46, 0.42],
		],
		pile: [0.36, 0.33, 0.29],
		walls: [
			[0.5, 0.56, 0.46],
			[0.6, 0.56, 0.46],
			[0.4, 0.5, 0.52],
			[0.66, 0.6, 0.44],
		],
		roofs: [
			[0.56, 0.34, 0.22],
			[0.5, 0.52, 0.52],
			[0.34, 0.44, 0.36],
		],
		trim: [0.82, 0.8, 0.72],
	},
	// Tarred piles, painted clapboard, slate: a cold coast's harbour.
	harbour: {
		decks: [
			[0.42, 0.36, 0.3],
			[0.46, 0.4, 0.34],
			[0.38, 0.34, 0.3],
		],
		pile: [0.2, 0.17, 0.15],
		walls: [
			[0.62, 0.2, 0.16],
			[0.84, 0.72, 0.36],
			[0.9, 0.9, 0.86],
			[0.26, 0.4, 0.5],
			[0.36, 0.46, 0.36],
		],
		roofs: [
			[0.26, 0.28, 0.32],
			[0.2, 0.2, 0.22],
			[0.44, 0.24, 0.18],
		],
		trim: [0.94, 0.93, 0.9],
	},
	// Steel, plywood and snow, and paint bright enough to be found in a white-out.
	ice: {
		decks: [
			[0.78, 0.82, 0.86],
			[0.72, 0.77, 0.82],
			[0.84, 0.86, 0.88],
		],
		pile: [0.42, 0.46, 0.5],
		walls: [
			[0.86, 0.36, 0.14],
			[0.8, 0.18, 0.14],
			[0.92, 0.72, 0.16],
			[0.2, 0.42, 0.6],
		],
		roofs: [
			[0.9, 0.92, 0.94],
			[0.84, 0.87, 0.9],
		],
		trim: [0.94, 0.95, 0.96],
	},
};

// ---------------------------------------------------------------------------------------------------------------
// Laying a village out
// ---------------------------------------------------------------------------------------------------------------

/** How many home decks stand round the common, and how many more stand out beyond those. */
const HOMES: Record<VillageKind, readonly [number, number]> = { fishing: [4, 1], post: [3, 0], boatyard: [2, 0], salt: [2, 0], pearl: [3, 0], light: [1, 0], station: [2, 0] };

type Local = Omit<Village, "x" | "z">;
/** Where on a building's plan its chimney stands, in its own frame. */
const chimneyAt = (h: Hut) => [h.w * 0.24, -h.d * 0.18] as const;

/** One village laid out round its own middle at 0, 0, before it is given a site. */
const lay = (r: Rand, id: string, kind: VillageKind, style: VillageStyle, name: string, story: boolean, lift = 0): Local => {
	const paint = PALETTE[style];
	const square = style === "harbour" || style === "ice";
	const spread = style === "boardwalk" ? 1.6 : 1;
	const top = () => FREEBOARD + lift + between(r, -0.015, 0.015);
	const platforms: Platform[] = [];
	const walks: Walk[] = [];
	const centre = (n: number) => [platforms[n]!.x, platforms[n]!.z] as const;
	const walkClear = (a: number, b: number, ax: number, az: number, bx: number, bz: number) =>
		platforms.every((p, n) => n === a || n === b || toSegment(p.x, p.z, ax, az, bx, bz).d > reachOf(p) + 0.08) &&
		walks.every((w) => w.from === a || w.to === a || w.from === b || w.to === b || !crosses([ax, az], [bx, bz], centre(w.from), centre(w.to)));
	/**
	 * A new deck out from deck `from` at about angle `a`, joined to it by a walk: tried a little to either side and a
	 * little further out until it stands clear of the rest. -1 if there is nowhere for it.
	 */
	const out = (from: number, a0: number, size: number, role: Platform["role"], isSquare: boolean, gap0 = between(r, 0.38, 0.62) * spread) => {
		const parent = platforms[from]!;
		for (let k = 0; k < 9; k++) {
			const a = a0 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.16;
			const gap = gap0 + Math.floor(k / 3) * 0.14;
			const next: Platform = { x: 0, z: 0, r: size, top: top(), square: isSquare, turn: isSquare ? -a : r() * TAU, role };
			const far = edgeOf(parent, a) + size + gap;
			[next.x, next.z] = [parent.x + Math.cos(a) * far, parent.z + Math.sin(a) * far];
			// It faces the deck it is walked to from, so those two are clear of each other by the gap; of the others it keeps well off, corners and all.
			if (platforms.some((p, n) => n !== from && Math.hypot(p.x - next.x, p.z - next.z) < reachOf(p) + reachOf(next) + 0.24)) continue;
			if (walks.some((w) => w.from !== from && w.to !== from && toSegment(next.x, next.z, ...centre(w.from), ...centre(w.to)).d < reachOf(next) + 0.12)) continue;
			if (walks.some((w) => (w.from === from || w.to === from) && toSegment(next.x, next.z, ...centre(w.from), ...centre(w.to)).d < reachOf(next) + 0.1)) continue;
			if (!walkClear(from, platforms.length, parent.x, parent.z, next.x, next.z)) continue;
			walks.push({ from, to: platforms.length });
			platforms.push(next);
			return platforms.length - 1;
		}
		return -1;
	};

	// The middle: the common, where the hearth and the board are. A lighthouse's middle is its crib, and its common stands off it.
	const a0 = r() * TAU;
	if (kind === "light") platforms.push({ x: 0, z: 0, r: 0.42, top: top(), square: true, turn: r() * TAU, role: "crib" });
	else platforms.push({ x: 0, z: 0, r: between(r, 0.58, 0.68), top: top(), square: square || r() < 0.25, turn: square ? -a0 : r() * TAU, role: "common" });
	const core = kind === "light" ? Math.max(0, out(0, a0 + Math.PI + between(r, -0.3, 0.3), 0.52, "common", square, 0.4)) : 0;
	// The landing toward the open water, and the work deck away from it.
	const landing = out(kind === "light" ? 0 : core, a0, between(r, 0.36, 0.42), "landing", true);
	const work = kind === "light" ? 0 : out(core, a0 + Math.PI + between(r, -0.35, 0.35), kind === "boatyard" || kind === "salt" ? between(r, 0.66, 0.72) : between(r, 0.56, 0.64), "work", square || kind === "salt" || kind === "boatyard");
	// Homes round the common, on either hand.
	const [ringHomes, outerHomes] = HOMES[kind];
	const slots = [1.2, -1.2, 2.2, -2.2].map((off) => a0 + off + between(r, -0.12, 0.12));
	const homes: number[] = [];
	for (let k = 0; k < slots.length && homes.length < ringHomes; k++) {
		const n = out(core, slots[k]!, between(r, 0.38, 0.47), "home", square || r() < 0.4);
		if (n >= 0) homes.push(n);
	}
	for (let k = 0; k < outerHomes && homes.length; k++) {
		const from = homes[k % homes.length]!;
		const p = platforms[from]!;
		const n = out(from, Math.atan2(p.z - platforms[core]!.z, p.x - platforms[core]!.x) + between(r, -0.5, 0.5), between(r, 0.36, 0.44), "home", square || r() < 0.4);
		if (n >= 0) homes.push(n);
	}
	// A second way round, between neighbours that stand close.
	for (let a = 1; a < platforms.length; a++) {
		for (let b = a + 1; b < platforms.length && walks.length < platforms.length + 1; b++) {
			const [pa, pb] = [platforms[a]!, platforms[b]!];
			if (walks.some((w) => (w.from === a && w.to === b) || (w.from === b && w.to === a))) continue;
			if (Math.hypot(pa.x - pb.x, pa.z - pb.z) - reachOf(pa) - reachOf(pb) > 0.7 * spread || r() < 0.4) continue;
			if (walkClear(a, b, pa.x, pa.z, pb.x, pb.z)) walks.push({ from: a, to: b });
		}
	}

	/** Clear of every deck and walk by `margin`, leaving out platform `but` (the one a jetty leaves from). */
	const inWater = (x: number, z: number, margin: number, but = -1) =>
		platforms.every((p, n) => n === but || !onPlatform(p, x, z, margin)) && walks.every((w) => w.from === but || w.to === but || toSegment(x, z, ...centre(w.from), ...centre(w.to)).d > WALK_HALF + margin);

	// The jetty: out from the landing, away from the rest.
	let jetty: Jetty | null = null;
	const jettyFrom = landing >= 0 ? landing : core;
	for (let tries = 0; !jetty && tries < 80; tries++) {
		const from = tries < 50 ? jettyFrom : Math.floor(r() * platforms.length);
		const p = platforms[from]!;
		const a = tries < 50 ? a0 + (tries ? between(r, -0.6, 0.6) : 0) : r() * TAU;
		const [ux, uz] = [Math.cos(a), Math.sin(a)];
		const edge = edgeOf(p, a);
		const long = between(r, 0.8, 1.15);
		const [ex, ez] = [p.x + ux * (edge + long), p.z + uz * (edge + long)];
		const side = r() < 0.5 ? 1 : -1;
		const tie = { x: ex - ux * 0.15 - uz * side * 0.34, z: ez - uz * 0.15 + ux * side * 0.34 };
		let clear = inWater(tie.x, tie.z, 0.3) && inWater(ex + ux * 0.2, ez + uz * 0.2, 0.2);
		for (let s = edge + 0.08; clear && s <= edge + long; s += 0.08) clear = inWater(p.x + ux * s, p.z + uz * s, JETTY_HALF + 0.12, from) && (s < edge + 0.25 || inWater(p.x + ux * s, p.z + uz * s, JETTY_HALF + 0.12));
		if (clear && walks.some((w) => w.from !== from && w.to !== from && crosses([p.x, p.z], [ex, ez], centre(w.from), centre(w.to)))) clear = false;
		if (clear) jetty = { from, x: ex, z: ez, tie };
	}
	// Open water all round makes the first try good; this is for the impossible case, a jetty straight out of the middle.
	jetty ??= { from: 0, x: platforms[0]!.r + 0.9, z: 0, tie: { x: platforms[0]!.r + 0.75, z: 0.4 } };
	const pier = jetty;
	const jettyClear = (x: number, z: number, margin: number) => {
		const p = platforms[pier.from]!;
		return toSegment(x, z, p.x, p.z, pier.x, pier.z).d > JETTY_HALF + margin;
	};

	// Where on each platform is already spoken for: the mouths of walks and the jetty, then buildings, then things.
	const held: { x: number; z: number; r: number }[][] = platforms.map(() => []);
	const exitsOf = (n: number) => {
		const p = platforms[n]!;
		const toward = [...walks.filter((w) => w.from === n || w.to === n).map((w) => platforms[w.from === n ? w.to : w.from]!), ...(pier.from === n ? [pier] : [])];
		return toward.map((q) => Math.atan2(q.z - p.z, q.x - p.x));
	};
	/** Keeps a way clear across deck `n` from a point to the deck's middle (on the common, to the ring round the hearth): nothing is put down in it. */
	const lane = (n: number, x: number, z: number) => {
		const p = platforms[n]!;
		const far = Math.hypot(p.x - x, p.z - z);
		const stop = p.role === "common" ? 0.32 : 0;
		for (let d = 0.07; d < far - stop; d += 0.07) held[n]!.push({ x: x + ((p.x - x) * d) / far, z: z + ((p.z - z) * d) / far, r: 0.04 });
	};
	platforms.forEach((p, n) => {
		for (const a of exitsOf(n)) {
			const [x, z] = [p.x + Math.cos(a) * edgeOf(p, a), p.z + Math.sin(a) * edgeOf(p, a)];
			held[n]!.push({ x, z, r: 0.13 });
			lane(n, x, z);
		}
		if (p.role !== "common" && p.role !== "crib") held[n]!.push({ x: p.x, z: p.z, r: 0.05 });
	});
	const free = (n: number, x: number, z: number, room: number) => held[n]!.every((o) => Math.hypot(o.x - x, o.z - z) >= o.r + room);
	/** A free spot on platform `n` with `room` round it, or null. (`rr` is the chance it is chosen by: the village's own unless said.) */
	const spotOn = (n: number, room: number, rr: Rand = r) => {
		const p = platforms[n]!;
		const inner = p.r - room - 0.03;
		if (inner <= 0) return null;
		for (let k = 0; k < 200; k++) {
			let x: number, z: number;
			if (p.square) {
				const [lx, lz, c, s] = [between(rr, -inner, inner), between(rr, -inner, inner), Math.cos(p.turn), Math.sin(p.turn)];
				[x, z] = [p.x + lx * c + lz * s, p.z - lx * s + lz * c];
			} else {
				const [a, d] = [rr() * TAU, Math.sqrt(rr()) * inner];
				[x, z] = [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d];
			}
			if (!free(n, x, z, room)) continue;
			held[n]!.push({ x, z, r: room });
			return { x, z };
		}
		return null;
	};
	/** A free spot near platform `n`'s edge, and the angle out from its middle to it. */
	const rimOn = (n: number, room: number, inset: number, rr: Rand = r) => {
		const p = platforms[n]!;
		for (let k = 0; k < 40; k++) {
			const a = p.square ? -p.turn + (Math.floor(rr() * 4) * Math.PI) / 2 + between(rr, -0.5, 0.5) : rr() * TAU;
			const d = edgeOf(p, a) - inset;
			const [x, z] = [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d];
			if (!free(n, x, z, room)) continue;
			held[n]!.push({ x, z, r: room });
			return { x, z, a };
		}
		return null;
	};
	/** Which way out from a platform's middle is farthest from every walk: for a square, one of its four sides. */
	const quietest = (n: number, skip: number[] = []) => {
		const p = platforms[n]!;
		const exits = [...exitsOf(n), ...skip];
		const gap = (a: number) => Math.min(Math.PI, ...exits.map((e) => Math.abs(Math.atan2(Math.sin(a - e), Math.cos(a - e)))));
		const choices = p.square ? [0, 1, 2, 3].map((k) => -p.turn + (k * Math.PI) / 2) : Array.from({ length: 24 }, (_, k) => (k * TAU) / 24);
		return choices.reduce((best, a) => (gap(a) > gap(best) ? a : best), choices[0] as number);
	};

	// Buildings: pushed back to a platform's edge, away from the walks, door facing the open deck.
	const huts: Hut[] = [];
	/** A house as this water builds them: over a reef thatch, square or round, and now and then boards; among the mangroves mostly boards. */
	const homeForm = (): HutForm => {
		const u = r();
		if (style === "stilt") return u < 0.4 ? "thatch" : u < 0.68 ? "round" : "gable";
		if (style === "boardwalk") return u < 0.18 ? "thatch" : u < 0.3 ? "round" : "gable";
		return style === "harbour" ? "gable" : u < 0.6 ? "cabin" : "tent";
	};
	const raise = (n: number, a: number, w0: number, d0: number, use: HutUse, form: HutForm = homeForm()) => {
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
		// Clear of what is there already, walls and doorstep both. (The lanes kept open across the deck are thin: a wall may stand beside one, not on it.)
		const step = { x: x - ux * (d / 2 + 0.07), z: z - uz * (d / 2 + 0.07) };
		if (!held[n]!.every((o) => Math.hypot(o.x - x, o.z - z) >= o.r + (o.r <= 0.05 ? Math.min(w, d) / 2 : round * 0.9)) || !held[n]!.every((o) => o.r <= 0.05 || Math.hypot(o.x - step.x, o.z - step.z) >= o.r + 0.05)) return null;
		const wall = form === "thatch" || form === "round" ? pick(r, paint.walls.slice(0, 3)) : form === "tent" ? ([0.86, 0.5, 0.16] as Rgb) : use === "keeper" || use === "lab" ? paint.trim : pick(r, paint.walls);
		const roof = form === "thatch" || form === "round" ? pick(r, paint.roofs.slice(0, 2)) : pick(r, paint.roofs);
		const chimney = use === "smokehouse" || use === "boiling" || ((use === "home" || use === "keeper") && form !== "tent" && r() < (style === "harbour" || style === "ice" ? 0.9 : 0.5));
		const hut: Hut = { x, z, turn: Math.atan2(-ux, -uz), w, d, tall: use === "smokehouse" ? 0.27 : use === "store" || use === "loft" ? 0.24 : between(r, 0.19, 0.22), form, use, wall, roof, chimney, on: n };
		held[n]!.push({ x, z, r: round }, { ...step, r: 0.06 });
		lane(n, step.x, step.z);
		huts.push(hut);
		return hut;
	};

	/** A building on deck `n` wherever one will go: at the quietest side first, then any side, then smaller. Null only if the deck is full. */
	const build = (n: number, w: number, d: number, use: HutUse, form: HutForm = homeForm()) => {
		for (const size of [1, 0.85, 0.72]) {
			const first = quietest(n);
			for (let k = 0; k < 12; k++) {
				const hut = raise(n, first + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (platforms[n]!.square ? Math.PI / 2 : TAU / 12), w * size, d * size, use, form);
				if (hut) return hut;
			}
		}
		return null;
	};

	const features: Feature[] = [];
	const add = (what: FeatureKind, x: number, z: number, turn: number, on: number | null) => features.push({ kind: what, x, z, turn, on });
	const anyPlatform = () => Math.floor(r() * platforms.length);
	/** Platform `n` if given, else each in turn from a random one, until one has room. */
	const tryOn = <T>(n: number | undefined, find: (n: number) => T | null) => {
		if (n !== undefined && n >= 0) return find(n) && n;
		const first = anyPlatform();
		for (let k = 0; k < platforms.length; k++) if (find((first + k) % platforms.length)) return (first + k) % platforms.length;
		return null;
	};
	/** On a deck, its front turned to the deck's middle. */
	const onDeck = (what: FeatureKind, n?: number) =>
		tryOn(n, (m) => {
			const at = spotOn(m, FEATURE_ROOM[what] ?? 0.05);
			if (at) add(what, at.x, at.z, Math.atan2(at.z - platforms[m]!.z, platforms[m]!.x - at.x), m);
			return at;
		});
	/** On deck `n` if it will go there, else on whichever deck has room: for what a village is not itself without. */
	const need = (what: FeatureKind, n?: number) => onDeck(what, n) ?? onDeck(what);
	/** At a deck's edge, its front out over the water. */
	const onRim = (what: FeatureKind, inset: number, n?: number) =>
		tryOn(n, (m) => {
			const at = rimOn(m, FEATURE_ROOM[what] ?? 0.05, inset);
			if (at) add(what, at.x, at.z, Math.atan2(-Math.sin(at.a), Math.cos(at.a)), m);
			return at;
		});
	/** A spot in the water `off` out from platform `n`'s edge, clear of every deck: a canoe lies along the edge, a trap's fence runs out from it. */
	const alongside = (what: FeatureKind, off: number, margin: number, n = anyPlatform()) => {
		const p = platforms[n]!;
		for (let k = 0; k < 30; k++) {
			const a = p.square ? -p.turn + (Math.floor(r() * 4) * Math.PI) / 2 : r() * TAU;
			const far = edgeOf(p, a) + off;
			const [x, z] = [p.x + Math.cos(a) * far, p.z + Math.sin(a) * far];
			if (!inWater(x, z, margin) || !jettyClear(x, z, margin) || features.some((f) => f.on === null && Math.hypot(f.x - x, f.z - z) < 0.5)) continue;
			if (what === "trap" && !(inWater(x + Math.cos(a) * 0.65, z + Math.sin(a) * 0.65, 0.2) && jettyClear(x + Math.cos(a) * 0.65, z + Math.sin(a) * 0.65, 0.2))) continue;
			add(what, x, z, what === "canoe" ? Math.atan2(-Math.cos(a), -Math.sin(a)) : what === "trap" ? Math.atan2(-Math.sin(a), Math.cos(a)) : what === "longline" ? Math.atan2(-Math.cos(a), -Math.sin(a)) : r() * TAU, null);
			return true;
		}
		return false;
	};
	/** The village's own boat, made fast near the jetty's end on the side nobody lies. */
	const tieUp = () => {
		const p = platforms[pier.from]!;
		const a = Math.atan2(pier.z - p.z, pier.x - p.x);
		const [ux, uz] = [Math.cos(a), Math.sin(a)];
		const side = Math.sign((pier.tie.x - pier.x) * -uz + (pier.tie.z - pier.z) * ux) || 1;
		const [x, z] = [pier.x - ux * 0.3 + uz * side * 0.13, pier.z - uz * 0.3 - ux * side * 0.13];
		if (inWater(x, z, 0.04)) add("canoe", x, z, Math.atan2(-uz, ux), null);
	};

	// The common: a hearth in the middle of it with benches round, the notice board and the flag at its edge.
	{
		const p = platforms[core]!;
		// A trading post's store stands on the common itself, and the hearth is moved over to leave it room.
		const store = kind === "post" ? build(core, 0.4, 0.3, "store", "gable") : null;
		const away = store ? Math.atan2(p.z - store.z, p.x - store.x) : 0;
		const [hx, hz] = store ? [p.x + Math.cos(away) * 0.2, p.z + Math.sin(away) * 0.2] : [p.x, p.z];
		add("hearth", hx, hz, r() * TAU, core);
		held[core]!.push({ x: hx, z: hz, r: 0.27 });
		const a = quietest(core);
		for (const k of [0, 1, 2]) {
			const at = a + 0.9 + (k * TAU) / 3;
			const [x, z] = [hx + Math.cos(at) * 0.2, hz + Math.sin(at) * 0.2];
			if (!store || Math.hypot(x - store.x, z - store.z) > Math.hypot(store.w, store.d) / 2 + 0.08) add("bench", x, z, -at, core);
		}
	}
	const workDeck = work >= 0 ? work : core;
	const home0 = homes[0] ?? core;
	if (kind === "fishing") {
		build(workDeck, 0.22, 0.24, "smokehouse", "gable");
		need("rack", workDeck);
		need("nets", workDeck);
		onDeck("rack");
		onDeck("pots", landing);
		onDeck("nets", home0);
		alongside("trap", 0.55, 0.35);
		tieUp();
		alongside("canoe", 0.06, 0.03);
		alongside("canoe", 0.06, 0.03);
	} else if (kind === "post") {
		build(workDeck, 0.3, 0.26, "boathouse", "shed");
		need("pump", workDeck);
		need("drums", workDeck);
		need("crates", workDeck);
		onDeck("crates", landing);
		onRim("crane", 0.12, workDeck);
		tieUp();
		alongside("buoy", 1.1, 0.3);
	} else if (kind === "boatyard") {
		build(workDeck, 0.34, 0.28, "boathouse", "shed");
		need("frame", workDeck);
		onRim("slip", 0.02, workDeck);
		need("timber", workDeck);
		onDeck("sawhorse", workDeck);
		onDeck("timber", landing);
		build(home0, 0.3, 0.26, "loft", "gable");
		tieUp();
		alongside("canoe", 0.06, 0.03, workDeck);
	} else if (kind === "salt") {
		need("pan", workDeck);
		for (let k = 0; k < 3; k++) onDeck("pan", workDeck);
		need("saltheap", workDeck);
		onDeck("saltheap", landing);
		onRim("windpump", 0.07, workDeck);
		build(home0, 0.26, 0.26, "boiling", "gable");
		tieUp();
	} else if (kind === "pearl") {
		build(workDeck, 0.28, 0.24, "boathouse", "shed");
		onRim("ladder", 0.03, workDeck);
		need("shells", workDeck);
		need("table", workDeck);
		onDeck("shells", workDeck);
		alongside("longline", 0.7, 0.4, workDeck);
		tieUp();
		alongside("canoe", 0.06, 0.03, workDeck);
	} else if (kind === "light") {
		const crib = platforms[0]!;
		add("crib", crib.x, crib.z, crib.turn, 0);
		add("tower", crib.x, crib.z, crib.turn, 0);
		held[0]!.push({ x: crib.x, z: crib.z, r: 0.24 });
		onRim("bell", 0.06, core);
		onDeck("drums", landing);
		build(home0, 0.34, 0.28, "keeper", style === "ice" ? "cabin" : "gable");
		for (let k = whole(r, 2, 3); k > 0; k--) alongside("buoy", between(r, 0.8, 1.6), 0.3);
		tieUp();
	} else {
		build(workDeck, 0.4, 0.28, "lab", "cabin");
		need("mast", workDeck);
		need("table", workDeck);
		onRim("aframe", 0.1, workDeck);
		onDeck("tank", landing);
		onDeck("solar", home0);
		onDeck("solar");
		alongside("buoy", 1.0, 0.3);
		tieUp();
	}
	onRim("board", 0.09, core);
	onRim("flag", 0.06, core);
	// Homes: a house on each home deck, a second where there is room, and what a household keeps outside.
	for (const n of homes) {
		const a = quietest(n);
		// The first house on a deck is somebody's home, whatever else stands there.
		build(n, between(r, 0.26, 0.34), between(r, 0.26, 0.34), "home");
		if (platforms[n]!.r > 0.44 && r() < 0.5) raise(n, quietest(n, [a]), between(r, 0.2, 0.26), between(r, 0.22, 0.28), "home");
		onDeck(pick(r, style === "ice" ? (["barrel", "crates", "drums"] as const) : (["planter", "line", "barrel", "bench"] as const)), n);
		if (r() < 0.4) onDeck(style === "ice" ? "barrel" : "planter", n);
	}
	// A village with no home deck to its name still has somewhere to sleep.
	for (let n = 0; n < platforms.length && !huts.some((h) => h.use === "home" || h.use === "keeper"); n++) if (platforms[n]!.role !== "crib") build(n, 0.26, 0.24, "home");
	if (landing >= 0) {
		onDeck("barrel", landing);
		if (kind !== "post") onDeck("crates", landing);
	}
	// Lamps: one at each deck's edge, and one at the jetty's end.
	platforms.forEach((_, n) => onRim("lamp", 0.05, n));
	{
		const p = platforms[pier.from]!;
		const a = Math.atan2(pier.z - p.z, pier.x - p.x);
		add("lamp", pier.x - Math.cos(a) * 0.05 - Math.sin(a) * 0.06, pier.z - Math.sin(a) * 0.05 + Math.cos(a) * 0.06, Math.atan2(-Math.sin(a), Math.cos(a)), pier.from);
	}

	// Caches: one or two put by on a deck for whoever calls, holding a few of what this kind of village has about it.
	const loot: Cache[] = [];
	const caches = r() < 0.45 ? 2 : 1;
	for (let k = 0; loot.length < caches && k < 40; k++) {
		const n = k < 10 && landing >= 0 && loot.length === 0 ? landing : anyPlatform();
		const at = spotOn(n, 0.06);
		if (!at) continue;
		const items: [ItemId, number][] = [];
		const first = pick(r, LOOT[kind]);
		items.push([first, whole(r, 2, 5)]);
		const second = pick(r, LOOT[kind]);
		if (second !== first && r() < 0.6) items.push([second, whole(r, 2, 4)]);
		loot.push({ id: `${id}:${loot.length}`, x: at.x, z: at.z, y: platforms[n]!.top, items });
	}

	// What makes it lived in, chosen by a chance of its own so that the decks, the houses and the caches stand where they
	// always have: some houses up on stilts of their own, a garden, a canoe hauled out and turned over, a line out for
	// fish, a clay oven, and racks and washing out to dry.
	const q = randOf(hashOf(`${id}:lived`));
	const warm = style === "stilt" || style === "boardwalk";
	// A village of many decks has the most of everything already: it is spared a few of these, to keep it to its triangles.
	const big = platforms.length >= 7;
	for (const h of huts) if (warm && h.use === "home" && !big && q() < 0.45) h.raised = between(q, 0.05, 0.08);
	const placeOn = (what: FeatureKind, n: number) => {
		if (n < 0) return false;
		const at = spotOn(n, FEATURE_ROOM[what] ?? 0.05, q);
		if (at) add(what, at.x, at.z, Math.atan2(at.z - platforms[n]!.z, platforms[n]!.x - at.x), n);
		return !!at;
	};
	const rimAt = (what: FeatureKind, inset: number, n: number) => {
		if (n < 0) return false;
		const at = rimOn(n, FEATURE_ROOM[what] ?? 0.05, inset, q);
		if (at) add(what, at.x, at.z, Math.atan2(-Math.sin(at.a), Math.cos(at.a)), n);
		return !!at;
	};
	/** A canoe hauled out on deck `n`, lying along its edge on trestles, keel up: its middle and both its ends kept clear. */
	const haul = (n: number) => {
		const p = platforms[n];
		if (!p || p.role === "crib") return false;
		for (let k = 0; k < 30; k++) {
			const a = p.square ? -p.turn + (Math.floor(q() * 4) * Math.PI) / 2 + between(q, -0.3, 0.3) : q() * TAU;
			const d = edgeOf(p, a) - 0.13;
			const [x, z] = [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d];
			const ends = [-1, 1].map((s) => ({ x: x - Math.sin(a) * s * 0.15, z: z + Math.cos(a) * s * 0.15 }));
			if (!free(n, x, z, 0.09) || !ends.every((e) => free(n, e.x, e.z, 0.05) && onPlatform(p, e.x, e.z, -0.05))) continue;
			held[n]!.push({ x, z, r: 0.09 }, ...ends.map((e) => ({ ...e, r: 0.05 })));
			add("hauled", x, z, Math.atan2(-Math.sin(a), Math.cos(a)) + Math.PI / 2, n);
			return true;
		}
		return false;
	};
	const shuffled = [...homes];
	for (let k = shuffled.length - 1; k > 0; k--) {
		const m = Math.floor(q() * (k + 1));
		[shuffled[k], shuffled[m]] = [shuffled[m]!, shuffled[k]!];
	}
	// A garden on a home deck or two: greens in a raised bed, and where it is warm a banana.
	if (style !== "ice") for (const n of shuffled.slice(0, warm && kind !== "fishing" ? 2 : 1)) placeOn("garden", n);
	// The village's boats out of the water: one hauled up and turned over, for mending or for the season.
	if (!big && !haul(landing)) haul(shuffled[0] ?? -1);
	if (kind === "pearl") haul(shuffled[1] ?? work);
	// Lines out for the pot: off the landing, and off a home deck where somebody fishes for supper.
	rimAt("rod", 0.035, landing);
	if (!big && (kind === "fishing" || q() < 0.5)) rimAt("rod", 0.035, shuffled[0] ?? core);
	// A clay oven where the weather is kind, and fish and washing out to dry.
	if (warm && !big) placeOn("oven", shuffled[1] ?? shuffled[0] ?? core);
	if (kind !== "fishing" && style !== "ice" && q() < 0.7) placeOn("rack", shuffled[0] ?? landing);
	if (style !== "ice" && q() < 0.6) placeOn("line", shuffled[shuffled.length - 1] ?? core);

	const roster = ROSTER[kind];
	const people = Math.min(roster.roles.length, whole(r, roster.people[0], roster.people[1]));
	const lore = `${fill(pick(r, WHY[kind]), { name })} ${pick(r, NOW[kind])}`;
	const smokes = huts
		.filter((h) => h.chimney)
		.map((h) => {
			const [lx, lz] = chimneyAt(h);
			return { x: h.x + lx * Math.cos(h.turn) + lz * Math.sin(h.turn), y: platforms[h.on]!.top + (h.raised ?? 0) + h.tall + 0.21, z: h.z - lx * Math.sin(h.turn) + lz * Math.cos(h.turn) };
		});
	smokes.push({ x: platforms[core]!.x, y: platforms[core]!.top + 0.08, z: platforms[core]!.z });
	// And from the mouth of a clay oven.
	for (const f of features) if (f.kind === "oven" && f.on !== null) smokes.push({ x: f.x, y: platforms[f.on]!.top + 0.13, z: f.z });

	let extent = 0;
	for (const p of platforms) extent = Math.max(extent, Math.hypot(p.x, p.z) + reachOf(p));
	extent = Math.max(extent, Math.hypot(pier.x, pier.z) + 0.1, Math.hypot(pier.tie.x, pier.tie.z) + 0.5);
	for (const f of features) if (f.on === null) extent = Math.max(extent, Math.hypot(f.x, f.z) + (f.kind === "trap" || f.kind === "longline" ? 0.7 : 0.3));
	return { id, name, kind, style, extent, platforms, walks, jetty: pier, huts, features, loot, lore, story, roles: roster.roles.slice(0, people), sells: [...SELLS[kind]], buys: { ...BUYS[kind] }, smokes, ...(lift > 1 ? { rig: true } : {}) };
};

/** The same village moved from 0, 0 to its site. */
const sited = (v: Local, x: number, z: number): Village => ({
	...v,
	x,
	z,
	platforms: v.platforms.map((p) => ({ ...p, x: p.x + x, z: p.z + z })),
	jetty: { ...v.jetty, x: v.jetty.x + x, z: v.jetty.z + z, tie: { x: v.jetty.tie.x + x, z: v.jetty.tie.z + z } },
	huts: v.huts.map((h) => ({ ...h, x: h.x + x, z: h.z + z })),
	features: v.features.map((f) => ({ ...f, x: f.x + x, z: f.z + z })),
	loot: v.loot.map((c) => ({ ...c, x: c.x + x, z: c.z + z })),
	smokes: v.smokes.map((s) => ({ ...s, x: s.x + x, z: s.z + z })),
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

/**
 * Where the villages are for a world's seed, and everything about each: the same seed gives the same villages. As
 * many as `count` as there is clear water for, nearest the middle first. In the home waters (`story`) the first seven
 * are one of each kind in the order the missions run, so the fishing village is the nearest and the research station
 * the farthest; any more, and all of them elsewhere, are of whatever kind chance gives.
 */
export const planVillages = (seed: number, options: VillageOptions): Village[] => {
	const chance = randOf(seed);
	const sites: { x: number; z: number }[] = [];
	if (options.reach < NEAREST) return [];
	for (let n = 0; sites.length < options.count && n < options.count * 3 + 6; n++) {
		for (let tries = 0; tries < 300; tries++) {
			const a = chance() * TAU;
			const d = Math.sqrt(between(chance, NEAREST * NEAREST, options.reach * options.reach));
			const [x, z] = [Math.cos(a) * d, Math.sin(a) * d];
			if (sites.some((v) => Math.hypot(v.x - x, v.z - z) < APART)) continue;
			if (options.keepClear.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + ROOM)) continue;
			if (landNear(options.isLand, x, z, ROOM + SHORE)) continue;
			sites.push({ x, z });
			break;
		}
	}
	sites.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
	const names = new Set<string>();
	return sites.map(({ x, z }, n) => {
		const r = randOf(hashOf(`${seed}:${n}`));
		const story = !!options.story && n < VILLAGE_KINDS.length;
		const kind = story ? VILLAGE_KINDS[n]! : pick(r, VILLAGE_KINDS);
		let name = story ? STORY_NAMES[kind] : nameFor(r, kind);
		for (let k = 0; names.has(name) && k < 40; k++) name = nameFor(r, kind);
		if (names.has(name)) name = `${pick(r, ["Old", "Far", "Outer", "Little"])} ${name}`;
		names.add(name);
		const style = typeof options.style === "function" ? options.style(x, z) : (options.style ?? "stilt");
		return sited(lay(r, `village-${n}`, kind, style, name, story, options.lift ?? 0), x, z);
	});
};

// ---------------------------------------------------------------------------------------------------------------
// Drawing: timber
// ---------------------------------------------------------------------------------------------------------------

const p = painted;
const WET: Rgb = [0.2, 0.25, 0.2];
const DARK: Rgb = [0.16, 0.13, 0.11];
const ROPE: Rgb = [0.72, 0.64, 0.46];
const NET: Rgb = [0.3, 0.42, 0.4];
const FISH: Rgb = [0.74, 0.76, 0.72];
const STEEL: Rgb = [0.46, 0.49, 0.52];
const RUST: Rgb = [0.52, 0.28, 0.17];
const YELLOW: Rgb = [0.88, 0.7, 0.16];
const STONE: Rgb = [0.5, 0.5, 0.48];
const SOIL: Rgb = [0.26, 0.19, 0.13];
const SALT: Rgb = [0.95, 0.95, 0.93];
const BRINE: Rgb = [0.56, 0.7, 0.72];
const SHELL: Rgb = [0.86, 0.82, 0.74];
const CANVAS: Rgb = [0.84, 0.8, 0.68];
const FRESH: Rgb = [0.78, 0.66, 0.44];
const WHITE: Rgb = [0.93, 0.92, 0.88];
const RED: Rgb = [0.74, 0.2, 0.16];
const EMBER: Rgb = [1.5, 0.62, 0.2];
/** A flame's tongues: painted past 1.2 in red, so they glow as a lamp does. */
const FLAME: Rgb = [1.6, 0.86, 0.3];
const FLAME_DEEP: Rgb = [1.45, 0.5, 0.16];
const CLAY: Rgb = [0.7, 0.44, 0.3];
const BANANA: Rgb = [0.44, 0.66, 0.28];
/** Woven mats before a door: palm in two tones. */
const MATS: readonly (readonly [Rgb, Rgb])[] = [
	[
		[0.78, 0.68, 0.46],
		[0.56, 0.36, 0.22],
	],
	[
		[0.74, 0.66, 0.5],
		[0.3, 0.44, 0.5],
	],
	[
		[0.8, 0.7, 0.48],
		[0.66, 0.26, 0.2],
	],
];
const LEAF: readonly Rgb[] = [
	[0.3, 0.55, 0.24],
	[0.38, 0.6, 0.28],
	[0.24, 0.46, 0.22],
];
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
const CLOTHES: readonly Rgb[] = [
	[0.86, 0.84, 0.8],
	[0.3, 0.46, 0.66],
	[0.8, 0.36, 0.3],
	[0.9, 0.76, 0.34],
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
const rope = (a: Xyz, b: Xyz, sag = 0.015, t = 0.005, tint: Rgb = ROPE) => {
	const mid: Xyz = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2];
	return [p(slat(a, mid, t, t), tint), p(slat(mid, b, t, t), tint)];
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
/** A triangle of wall standing in the plane x = `x`: the side of a lean-to's roof. */
const cheek = (x: number, y0: number, za: number, ya: number, zb: number, yb: number) => {
	const g = new THREE.BufferGeometry();
	const at = x > 0 ? [x, y0, za, x, ya, za, x, yb, zb, x, y0, za, x, yb, zb, x, y0, zb] : [x, y0, za, x, yb, zb, x, ya, za, x, y0, za, x, y0, zb, x, yb, zb];
	g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	g.computeVertexNormals();
	return g;
};
const moved = (parts: THREE.BufferGeometry[], x: number, y: number, z: number, turn = 0) => parts.map((g) => g.rotateY(turn).translate(x, y, z));

/** How a village's legs are made: timber piles weeded at the waterline, or a rig's steel with a yellow band where the sea reaches. */
interface Legs {
	rig: boolean;
	pile: Rgb;
}
/** A pile from the bottom of the water up to just under a deck. */
const pile = (x: number, z: number, head: number, r: number, rand: Rand, legs: Legs, thick = 0.022) => {
	if (legs.rig) return [p(new THREE.CylinderGeometry(thick * 1.5 * r, thick * 1.7 * r, head - FOOT, 7, 1, true).translate(x, (head + FOOT) / 2, z), STEEL), p(new THREE.CylinderGeometry(thick * 1.8 * r, thick * 1.8 * r, 0.12, 7, 1, true).translate(x, 0.1, z), YELLOW)];
	const foot: Xyz = [x + between(rand, -0.05, 0.05), FOOT, z + between(rand, -0.05, 0.05)];
	const t = (0.07 - FOOT) / (head - FOOT);
	const mid: Xyz = [foot[0] + (x - foot[0]) * t, 0.07, foot[2] + (z - foot[2]) * t];
	return [p(pole(foot, mid, thick * r, 4), WET), p(pole(mid, [x, head, z], thick * 0.92 * r), legs.pile)];
};

/**
 * A platform's deck, boards, bearers, piles, bracing and rails, in the village's own frame. `exits` are where walks and
 * the jetty leave it, and where something hangs over its edge; `paths` are where feet come onto it and go from it (the
 * walks, the jetty and the doors), and a worn way runs from each to the deck's middle.
 */
const deckParts = (pl: Platform, exits: readonly (readonly [number, number])[], wood: Rgb, rand: Rand, legs: Legs, style: VillageStyle, paths: readonly (readonly [number, number])[] = []) => {
	const parts: THREE.BufferGeometry[] = [];
	const { r, top } = pl;
	// Built about the platform's middle in its own frame, then turned and put in place.
	parts.push(p(pl.square ? box(2 * r, 0.05, 2 * r, 0, top - 0.029, 0) : post(r, 0.05, 0, top - 0.029, 0, 14), shade(wood, 0.66)));
	for (let z0 = -r + 0.004; z0 < r - 0.02; z0 += 0.056) {
		const z1 = Math.min(z0 + 0.05, r - 0.004);
		const half = pl.square ? r - 0.006 - rand() * 0.012 : Math.sqrt(Math.max(0, r * r - Math.max(z0 * z0, z1 * z1))) - 0.008;
		if (half < 0.03) continue;
		// Snow lies in drifts on an ice camp's decks; elsewhere a board now and then is newer than its neighbours.
		const tint: Rgb = style === "ice" ? (rand() < 0.3 ? shade(wood, 0.8) : shade(wood, between(rand, 0.98, 1.1))) : rand() < 0.07 ? shade(wood, 1.22) : shade(wood, between(rand, 0.86, 1.08));
		parts.push(p(board([[-half, z0], [half, z0], [half, z1], [-half, z1]], top), tint));
	}
	// The ways feet have worn across the boards, darker for what they bring up from the water and the cook-fires; on the
	// common they stop at the ring round the hearth. Each bends a little on its way.
	const worn: Rgb = style === "ice" ? shade(wood, 0.88) : style === "harbour" ? shade(wood, 0.82) : [wood[0] * 0.84, wood[1] * 0.8, wood[2] * 0.72];
	for (const [wx, wz] of paths) {
		const [lx, lz] = inFrame(pl, wx, wz);
		const far = Math.hypot(lx, lz);
		const stop = pl.role === "common" ? 0.3 : 0.07;
		if (far - stop < 0.1) continue;
		const [ux, uz] = [-lx / far, -lz / far];
		const [nx, nz] = [-uz, ux];
		const from = [lx + ux * 0.03, lz + uz * 0.03] as const;
		const to = [lx + ux * (far - stop), lz + uz * (far - stop)] as const;
		const bend = between(rand, -0.02, 0.02);
		const mid = [(from[0] + to[0]) / 2 + nx * bend, (from[1] + to[1]) / 2 + nz * bend] as const;
		const halves = [0.042, 0.036, 0.026];
		const along = [from, mid, to];
		for (let k = 0; k < 2; k++) {
			const [a, b, ha, hb] = [along[k]!, along[k + 1]!, halves[k]!, halves[k + 1]!];
			parts.push(p(board([[a[0] + nx * ha, a[1] + nz * ha], [b[0] + nx * hb, b[1] + nz * hb], [b[0] - nx * hb, b[1] - nz * hb], [a[0] - nx * ha, a[1] - nz * ha]], top + 0.0015 + k * 0.0002), shade(worn, between(rand, 0.96, 1.04))));
		}
	}
	const span = pl.square ? r * 0.95 : Math.sqrt(r * r - 0.25 * r * r) * 0.95;
	for (const s of [-0.5, 0.5]) parts.push(p(box(0.03, 0.03, 2 * span, s * r, top - 0.07, 0), shade(legs.pile, 0.85)));
	const feet: [number, number][] = [];
	if (pl.square) {
		const k = r * 0.84;
		feet.push([-k, -k], [k, -k], [k, k], [-k, k]);
		if (r > 0.42) feet.push([0, -k], [k, 0], [0, k], [-k, 0]);
	} else {
		const around = Math.max(5, Math.round(r * 11));
		for (let n = 0; n < around; n++) feet.push([Math.cos((n / around) * TAU) * r * 0.84, Math.sin((n / around) * TAU) * r * 0.84]);
	}
	if (pl.role === "crib") {
		// A lighthouse stands on a crib: squared timber laid log-cabin fashion and filled with rock.
		parts.push(p(box(2 * r * 0.98, 1.0, 2 * r * 0.98, 0, FOOT + 0.5, 0), WET), p(box(2 * r * 0.9, top + 0.44, 2 * r * 0.9, 0, (top - 0.06 - 0.5) / 2, 0), STONE));
		for (let y = -0.48, n = 0; y < top - 0.07; y += 0.062, n++) {
			for (const s of [-1, 1]) {
				const [a, b]: [Xyz, Xyz] = n % 2 ? [[s * r * 0.93, y, -r - 0.02], [s * r * 0.93, y, r + 0.02]] : [[-r - 0.02, y, s * r * 0.93], [r + 0.02, y, s * r * 0.93]];
				parts.push(p(pole(a, b, 0.032, 5), y < 0.08 ? WET : shade(legs.pile, n % 3 ? 1 : 0.88)));
			}
		}
		for (let n = 0; n < 7; n++) {
			const a = (n / 7) * TAU + rand();
			const far = r * 1.25 + between(rand, 0, 0.08);
			parts.push(p(blob(between(rand, 0.05, 0.09), Math.cos(a) * far, between(rand, -0.04, 0.02), Math.sin(a) * far, [1, 0.6, 1.1], 5, 3), shade(STONE, between(rand, 0.8, 1.05))));
		}
	} else {
		parts.push(...pile(0, 0, top - 0.054, 1.1, rand, legs));
		for (const [x, z] of feet) parts.push(...pile(x, z, top - 0.054, 1, rand, legs));
		// Cross braces between neighbouring piles, above the water where they can be seen.
		for (let n = 0; n < feet.length; n += 2) {
			if (rand() < 0.3 || (pl.square && n >= 4 && !legs.rig)) continue;
			const [a, b] = [feet[n]!, feet[(n + 1) % feet.length]!];
			parts.push(p(slat([a[0], top - 0.08, a[1]], [b[0], legs.rig ? top * 0.3 : -0.12, b[1]], 0.018, 0.01), legs.rig ? YELLOW : shade(legs.pile, 0.8)));
		}
	}
	// A rail round the deck where nothing leaves it: posts and a rope, or a top rail of timber on a cold coast.
	const local = exits.map(([x, z]) => inFrame(pl, x, z));
	const posts: (readonly [number, number])[] = [];
	if (pl.square) {
		const k = r - 0.02;
		const each = Math.max(2, Math.round((2 * k) / 0.28));
		for (const [ax, az, bx, bz] of [[-k, -k, k, -k], [k, -k, k, k], [k, k, -k, k], [-k, k, -k, -k]] as const) for (let n = 0; n < each; n++) posts.push([ax + ((bx - ax) * n) / each, az + ((bz - az) * n) / each]);
	} else {
		const around = Math.max(8, Math.round((TAU * r) / 0.28));
		for (let n = 0; n < around; n++) posts.push([Math.cos((n / around) * TAU) * (r - 0.02), Math.sin((n / around) * TAU) * (r - 0.02)]);
	}
	// Somewhere the rail is left open: a deck is worked from, and a rail all round would be in the way.
	const [gapFrom, gapLong] = [Math.floor(rand() * posts.length), pl.role === "home" ? Math.ceil(posts.length * 0.2) : Math.ceil(posts.length * 0.45)];
	const kept = posts.map((q, n) => ((n - gapFrom + posts.length) % posts.length >= gapLong && local.every(([x, z]) => Math.hypot(x - q[0], z - q[1]) > 0.15) ? q : null));
	kept.forEach((q, n) => {
		if (!q) return;
		parts.push(p(box(0.014, 0.1, 0.014, q[0], top + 0.05, q[1]), shade(legs.pile, 0.9)));
		const next = kept[(n + 1) % kept.length];
		if (!next) return;
		if (style === "harbour" || style === "ice") parts.push(p(slat([q[0], top + 0.098, q[1]], [next[0], top + 0.098, next[1]], 0.012, 0.008), style === "ice" ? YELLOW : shade(wood, 0.8)));
		else parts.push(...rope([q[0], top + 0.092, q[1]], [next[0], top + 0.092, next[1]], 0.008, 0.006));
	});
	return parts.map((g) => g.rotateY(pl.turn).translate(pl.x, 0, pl.z));
};

/** A plank walk from one platform's edge to the other's: three long boards on paired piles, a rope rail on one side. */
const walkParts = (a: Platform, b: Platform, wood: Rgb, rand: Rand, legs: Legs, glows: Glow[] = [], lanterns = 0.45) => {
	const parts: THREE.BufferGeometry[] = [];
	const ang = Math.atan2(b.z - a.z, b.x - a.x);
	const [ux, uz] = [Math.cos(ang), Math.sin(ang)];
	const [nx, nz] = [-uz, ux];
	const apart = Math.hypot(b.x - a.x, b.z - a.z);
	const [s0, s1] = [edgeOf(a, ang) - 0.03, apart - edgeOf(b, ang + Math.PI) + 0.03];
	const at = (s: number, side: number): Xyz => [a.x + ux * s + nx * side, a.top + ((b.top - a.top) * s) / apart, a.z + uz * s + nz * side];
	for (const side of [-0.036, 0, 0.036]) {
		const [from, to] = [at(s0, side), at(s1, side)];
		parts.push(p(slat([from[0], from[1] - 0.0095, from[2]], [to[0], to[1] - 0.0095, to[2]], 0.032, 0.014), shade(wood, between(rand, 0.86, 1.06))));
	}
	const long = s1 - s0;
	const pairs = Math.max(1, Math.floor(long / 0.42));
	for (let n = 0; n < pairs; n++) {
		const s = s0 + (long * (n + 0.5)) / pairs;
		const [l, r] = [at(s, -0.05), at(s, 0.05)];
		parts.push(...pile(l[0], l[2], l[1] - 0.02, 0.8, rand, legs), ...pile(r[0], r[2], r[1] - 0.02, 0.8, rand, legs));
		parts.push(p(slat([l[0], l[1] - 0.024, l[2]], [r[0], r[1] - 0.024, r[2]], 0.022, 0.016), shade(legs.pile, 0.85)));
	}
	const side = rand() < 0.5 ? -0.056 : 0.056;
	const posts = Math.max(2, Math.round(long / 0.3) + 1);
	// A lantern hung out over the boards from the middle post of most walks: the way across is lit at night.
	const lantern = posts >= 3 && rand() < lanterns ? Math.floor(posts / 2) : -1;
	let last: Xyz | null = null;
	for (let n = 0; n < posts; n++) {
		const q = at(s0 + 0.03 + ((long - 0.06) * n) / (posts - 1), side);
		parts.push(p(box(0.012, 0.1, 0.012, q[0], q[1] + 0.05, q[2]), shade(legs.pile, 0.9)));
		const head: Xyz = [q[0], q[1] + 0.095, q[2]];
		if (last) parts.push(...rope(last, head, 0.01, 0.006));
		last = head;
		if (n === lantern) {
			const toward = -Math.sign(side) * 0.034;
			const hook: Xyz = [q[0] + nx * toward, q[1] + 0.11, q[2] + nz * toward];
			parts.push(p(slat([q[0], q[1] + 0.1, q[2]], hook, 0.006, 0.006), DARK));
			parts.push(p(box(0.018, 0.024, 0.018, hook[0], hook[1] - 0.026, hook[2]), LAMP), p(box(0.024, 0.006, 0.024, hook[0], hook[1] - 0.012, hook[2]), DARK));
			glows.push({ x: hook[0], y: hook[1] - 0.026, z: hook[2], fire: false });
		}
	}
	return parts;
};

/** The jetty: cross-boarded on two stringers and paired piles, bollards at its end, tyres hung for fenders and a ladder down to the water. */
const jettyParts = (pl: Platform, j: Jetty, wood: Rgb, rand: Rand, legs: Legs) => {
	const parts: THREE.BufferGeometry[] = [];
	const ang = Math.atan2(j.z - pl.z, j.x - pl.x);
	const [ux, uz] = [Math.cos(ang), Math.sin(ang)];
	const [nx, nz] = [-uz, ux];
	const s0 = edgeOf(pl, ang) - 0.03;
	const s1 = Math.hypot(j.x - pl.x, j.z - pl.z);
	const at = (s: number, side: number, y = pl.top): Xyz => [pl.x + ux * s + nx * side, y, pl.z + uz * s + nz * side];
	for (let s = s0 + 0.034; s < s1 - 0.02; s += 0.054) {
		const e = Math.min(s + 0.048, s1);
		const c = [at(s, -0.078), at(e, -0.078), at(e, 0.078), at(s, 0.078)].map((q) => [q[0], q[2]] as const);
		parts.push(p(board(c, pl.top), shade(wood, between(rand, 0.84, 1.06))));
	}
	for (const side of [-0.058, 0.058]) parts.push(p(slat(at(s0, side, pl.top - 0.02), at(s1, side, pl.top - 0.02), 0.026, 0.03), shade(legs.pile, 0.85)));
	const pairs = Math.max(2, Math.ceil((s1 - s0) / 0.35));
	for (let n = 1; n <= pairs; n++) {
		const s = s0 + ((s1 - s0 - 0.03) * n) / pairs;
		for (const side of [-0.072, 0.072]) {
			const q = at(s, side);
			// The last pair stand proud of the boards: something to put a line round.
			parts.push(...pile(q[0], q[2], pl.top + (n === pairs ? 0.05 : -0.035), 0.9, rand, legs));
		}
	}
	for (const side of [-0.06, 0.06]) {
		const q = at(s1 - 0.16, side);
		parts.push(p(post(0.016, 0.05, q[0], pl.top + 0.025, q[2], 6), DARK), p(post(0.022, 0.01, q[0], pl.top + 0.052, q[2], 6), DARK));
	}
	// The side a boat lies has the ladder and the fenders.
	const side = Math.sign((j.tie.x - j.x) * nx + (j.tie.z - j.z) * nz) || 1;
	const rails = [-0.025, 0.025].map((o) => [at(s1 - 0.12 + o, side * 0.085), at(s1 - 0.12 + o, side * 0.085, -0.15)] as const);
	for (const [hi, lo] of rails) parts.push(p(slat(hi, lo, 0.01, 0.01), DARK));
	for (let y = pl.top - 0.06; y > -0.1; y -= 0.09) parts.push(p(slat(at(s1 - 0.145, side * 0.085, y), at(s1 - 0.095, side * 0.085, y), 0.008, 0.008), DARK));
	for (const s of [s1 - 0.32, s1 - 0.5]) {
		if (s < s0 + 0.1) continue;
		const q = at(s, side * 0.092, pl.top - 0.09);
		parts.push(p(new THREE.TorusGeometry(0.028, 0.011, 4, 8).rotateY(-ang).translate(q[0], q[1], q[2]), [0.1, 0.1, 0.11]), p(slat(at(s, side * 0.085, pl.top), at(s, side * 0.09, pl.top - 0.065), 0.005, 0.005), ROPE));
	}
	return parts;
};

// ---------------------------------------------------------------------------------------------------------------
// Drawing: buildings
// ---------------------------------------------------------------------------------------------------------------

/** A window on the wall at x = ±w/2: a pane in a frame, a shutter folded back beside it. */
const sideWindow = (s: number, w: number, y: number, z: number, trim: Rgb, shutter: Rgb | null) => [
	p(box(0.012, 0.052, 0.066, s * (w / 2 + 0.003), y, z), WINDOW),
	p(box(0.014, 0.008, 0.08, s * (w / 2 + 0.004), y - 0.03, z), trim),
	p(box(0.014, 0.006, 0.08, s * (w / 2 + 0.004), y + 0.029, z), trim),
	...(shutter ? [p(box(0.008, 0.056, 0.03, s * (w / 2 + 0.007), y, z + 0.05), shutter)] : []),
];
/** A window on the front wall, beside the door. */
const frontWindow = (x: number, d: number, y: number, trim: Rgb) => [p(box(0.056, 0.05, 0.012, x, y, d / 2 + 0.003), WINDOW), p(box(0.07, 0.008, 0.014, x, y - 0.029, d / 2 + 0.004), trim), p(box(0.006, 0.05, 0.014, x, y, d / 2 + 0.005), trim)];
/** A door in its frame on the front wall, with a step. */
const doorway = (x: number, d: number, sill: number, door: Rgb, trim: Rgb, step: Rgb) => [
	p(box(0.07, 0.15, 0.012, x, sill + 0.075, d / 2 + 0.004), door),
	p(box(0.09, 0.012, 0.016, x, sill + 0.156, d / 2 + 0.004), trim),
	...[-1, 1].map((s) => p(box(0.01, 0.15, 0.016, x + s * 0.04, sill + 0.075, d / 2 + 0.004), trim)),
	p(box(0.11, 0.012, 0.045, x, 0.006, d / 2 + 0.03), step),
	p(box(0.008, 0.008, 0.008, x + 0.022, sill + 0.07, d / 2 + 0.012), DARK),
];
/** A stack through a roof, with its cap. */
const stack = (x: number, z: number, from: number, to: number, tint: Rgb) => [p(box(0.036, to - from, 0.036, x, (from + to) / 2, z), tint), p(box(0.046, 0.01, 0.046, x, to, z), shade(tint, 0.7))];

/** A building, its floor at 0, door on its +z face; turned and put in place by the caller. */
const hutParts = (h: Hut, rand: Rand, paint: Palette, style: VillageStyle = "stilt", doorsteps = 0.55) => {
	const { w, d, wall, roof, tall } = h;
	const sill = 0.014;
	const eave = sill + tall;
	const trim = paint.trim;
	const timber = shade(paint.pile, 0.9);
	const doorTint = pick(rand, [DARK, shade(wall, 0.55), ...paint.walls]);
	const doorX = between(rand, -w * 0.18, w * 0.18);
	const [cx, cz] = chimneyAt(h);
	const top = h.tall + 0.21;
	const parts: THREE.BufferGeometry[] = [p(box(w + 0.03, sill, d + 0.03, 0, sill / 2, 0), shade(paint.pile, 0.8))];
	const windows = () => {
		const shutter = rand() < 0.6 ? pick(rand, paint.walls) : null;
		for (const s of [-1, 1]) parts.push(...sideWindow(s, w, sill + tall * 0.6, between(rand, -d * 0.12, d * 0.12), trim, shutter));
		if (w > 0.27) parts.push(...frontWindow(doorX + (doorX > 0 ? -0.1 : 0.1), d, sill + tall * 0.6, trim));
	};

	if (h.form === "thatch") {
		// Woven walls between corner posts under a deep hipped thatch, with a veranda over the door.
		parts.push(p(box(w, tall, d, 0, sill + tall / 2, 0), wall));
		for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(p(box(0.018, tall + 0.01, 0.018, sx * (w / 2), sill + tall / 2, sz * (d / 2)), timber));
		for (const y of [0.33, 0.66]) parts.push(p(box(w + 0.006, 0.006, d + 0.006, 0, sill + tall * y, 0), shade(wall, 0.82)));
		parts.push(...doorway(doorX, d, sill, doorTint, timber, shade(paint.pile, 0.9)));
		windows();
		const rise = 0.15;
		parts.push(p(hip(w + 0.16, rise, d + 0.16, 0, eave - 0.03, 0), roof), p(hip(w + 0.06, rise * 0.75, d + 0.06, 0, eave + rise * 0.34, 0), shade(roof, 0.86)), p(box(0.05, 0.014, 0.05, 0, eave + rise * 0.98, 0), shade(roof, 0.7)));
		// The veranda: two posts and a strip of thatch.
		for (const s of [-1, 1]) parts.push(p(box(0.012, tall * 0.86, 0.012, s * (w / 2 - 0.01), tall * 0.43, d / 2 + 0.1), timber));
		parts.push(p(box(w + 0.1, 0.014, 0.14, 0, 0, 0).rotateX(0.32).translate(0, eave - 0.035, d / 2 + 0.06), shade(roof, 0.92)));
		if (h.chimney) parts.push(...stack(cx, cz, eave, top, STONE));
	} else if (h.form === "round") {
		// A round house: a woven wall on a ring of posts under a deep cone of thatch, with a knot of thatch at its peak.
		// The wall has nine faces and one of them looks straight out of the door.
		const R = Math.min(w, d) / 2;
		const face = R * Math.cos(Math.PI / 9);
		parts.push(p(new THREE.CylinderGeometry(R, R, tall, 9, 1, true, Math.PI / 9).translate(0, sill + tall / 2, 0), wall));
		for (const y of [0.33, 0.66]) parts.push(p(new THREE.CylinderGeometry(R + 0.004, R + 0.004, 0.006, 9, 1, true, Math.PI / 9).translate(0, sill + tall * y, 0), shade(wall, 0.82)));
		for (let n = 0; n < 9; n += 2) {
			const a = Math.PI / 9 + (n * TAU) / 9;
			parts.push(p(box(0.016, tall + 0.01, 0.016, Math.sin(a) * R, sill + tall / 2, Math.cos(a) * R), timber));
		}
		parts.push(...doorway(0, 2 * face, sill, doorTint, timber, shade(paint.pile, 0.9)));
		for (const s of [-1, 1]) parts.push(...frontWindow(0, 2 * face, sill + tall * 0.6, trim).map((g) => g.rotateY((s * 4 * Math.PI) / 9)));
		const rise = 0.17;
		parts.push(p(cone(R + 0.1, rise, 0, eave - 0.03 + rise / 2, 0, 9), roof), p(cone(R + 0.035, rise * 0.72, 0, eave + rise * 0.42, 0, 9), shade(roof, 0.86)), p(post(0.014, 0.045, 0, eave + rise - 0.01, 0, 5), shade(roof, 0.7)));
		if (h.chimney) parts.push(...stack(cx * 0.5, cz * 0.5, eave, top, STONE));
	} else if (h.form === "gable") {
		// Boarded walls under a pitched roof with eaves, bargeboards and a ridge; the smokehouse is tall and narrow with vents.
		parts.push(p(box(w, tall, d, 0, sill + tall / 2, 0), wall));
		for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(p(box(0.014, tall, 0.014, sx * (w / 2 + 0.002), sill + tall / 2, sz * (d / 2 + 0.002)), trim));
		// Clapboard: the shadow lines of the boards.
		for (let y = sill + 0.04; y < eave - 0.02; y += 0.045) parts.push(p(box(w + 0.004, 0.004, d + 0.004, 0, y, 0), shade(wall, 0.84)));
		parts.push(...doorway(doorX, d, sill, doorTint, trim, shade(paint.pile, 1.1)));
		if (h.use !== "smokehouse") windows();
		const rise = h.use === "smokehouse" ? 0.09 : 0.12;
		const over = 0.045;
		const drop = (over * rise) / (w / 2);
		for (const s of [-1, 1]) parts.push(p(slat([s * (w / 2 + over), eave - drop, 0], [0, eave + rise, 0], d + 2 * over, 0.014), s < 0 ? roof : shade(roof, 0.9)));
		parts.push(p(gable(w, rise * 0.96, d, 0, eave, 0), wall), p(box(0.03, 0.014, d + 2 * over + 0.01, 0, eave + rise + 0.006, 0), shade(roof, 0.7)));
		for (const sz of [-1, 1]) for (const s of [-1, 1]) parts.push(p(slat([s * (w / 2 + over), eave - drop + 0.004, sz * (d / 2 + over)], [0, eave + rise + 0.004, sz * (d / 2 + over)], 0.008, 0.02), trim));
		if (h.use === "smokehouse") {
			// Slatted vents under the eaves, and a rail of fish by the wall.
			for (const s of [-1, 1]) for (const y of [0.74, 0.84]) parts.push(p(box(0.008, 0.012, d * 0.6, s * (w / 2 + 0.004), sill + tall * y, 0), DARK));
			for (let n = 0; n < 4; n++) parts.push(p(box(0.012, 0.04, 0.02, -w / 2 - 0.03, sill + 0.13, -0.05 + n * 0.035), shade(FISH, between(rand, 0.7, 0.95))));
			parts.push(p(slat([-w / 2 - 0.03, sill + 0.155, -0.08], [-w / 2 - 0.03, sill + 0.155, 0.08], 0.008, 0.008), timber));
		}
		if (h.use === "store") {
			// The trader's striped awning over a counter, a sign above it, and sacks by the door.
			const tint = pick(rand, FLAGS);
			for (let n = 0; n < 6; n++) parts.push(p(box(w / 6, 0.006, 0.16, 0, 0, 0).rotateX(0.34).translate(-w / 2 + (n + 0.5) * (w / 6), eave - 0.055, d / 2 + 0.075), tint[n % 2]!));
			for (const s of [-1, 1]) parts.push(p(box(0.01, tall * 0.74, 0.01, s * (w / 2 - 0.01), tall * 0.37, d / 2 + 0.145), timber));
			parts.push(p(box(w * 0.42, 0.012, 0.05, -w * 0.24, 0.085, d / 2 + 0.09), shade(paint.pile, 1.4)), p(box(w * 0.42, 0.07, 0.008, -w * 0.24, 0.045, d / 2 + 0.11), shade(wall, 0.8)));
			parts.push(p(box(w * 0.5, 0.045, 0.01, 0, eave + rise * 0.45, d / 2 + over + 0.008), WHITE), p(box(w * 0.4, 0.008, 0.012, 0, eave + rise * 0.45, d / 2 + over + 0.012), DARK));
			for (let n = 0; n < 3; n++) parts.push(p(blob(0.03, w * 0.32 + (n % 2) * 0.03, 0.025 + (n === 2 ? 0.04 : 0), d / 2 + 0.07 + (n === 1 ? 0.04 : 0), [1, 0.75, 1.1], 6, 4), [0.66, 0.58, 0.42]));
		}
		if (h.chimney) parts.push(...stack(cx, cz, eave + rise * 0.3, top, h.use === "smokehouse" || h.use === "boiling" ? RUST : STONE));
		// A lamp by the door.
		parts.push(p(box(0.02, 0.028, 0.02, doorX + 0.066, sill + 0.15, d / 2 + 0.03), LAMP), p(box(0.006, 0.006, 0.03, doorX + 0.066, sill + 0.168, d / 2 + 0.015), DARK));
	} else if (h.form === "shed") {
		// A boathouse or work shed: three walls and a lean-to roof, open to the deck, with a bench and tools inside it.
		const [front, back] = [eave + 0.07, eave - 0.01];
		const over = 0.04;
		parts.push(p(box(w, tall, 0.012, 0, sill + tall / 2, -d / 2 + 0.006), wall));
		for (const s of [-1, 1]) parts.push(p(box(0.012, tall, d, s * (w / 2 - 0.006), sill + tall / 2, 0), s < 0 ? wall : shade(wall, 0.92)), p(cheek(s * (w / 2 - 0.006), eave, d / 2, front, -d / 2, back), wall));
		for (const s of [-1, 1]) parts.push(p(box(0.018, front - sill, 0.018, s * (w / 2 - 0.009), (front + sill) / 2, d / 2 - 0.009), timber));
		parts.push(p(box(w + 2 * over, 0.012, Math.hypot(d + 2 * over, front - back), 0, 0, 0).rotateX(-Math.atan2(front - back, d + 2 * over)).translate(0, (front + back) / 2 + 0.006, 0), roof), p(box(w, 0.016, 0.018, 0, front - 0.012, d / 2 - 0.009), timber));
		parts.push(p(box(w * 0.7, 0.012, 0.05, 0, 0.09, -d / 2 + 0.04), shade(paint.pile, 1.4)), ...[-1, 1].map((s) => p(box(0.012, 0.08, 0.04, s * w * 0.3, 0.05, -d / 2 + 0.04), timber)));
		for (let n = 0; n < 4; n++) parts.push(p(box(0.008, between(rand, 0.03, 0.06), 0.004, -w * 0.25 + n * w * 0.16, sill + tall * 0.7, -d / 2 + 0.016), n % 2 ? STEEL : shade(paint.pile, 1.5)));
		parts.push(p(new THREE.TorusGeometry(0.026, 0.009, 4, 8).rotateX(Math.PI / 2).translate(w * 0.28, 0.022, 0), ROPE), p(new THREE.TorusGeometry(0.02, 0.008, 4, 8).rotateX(Math.PI / 2).translate(w * 0.28, 0.036, 0), ROPE));
		parts.push(p(box(0.02, 0.028, 0.02, -w / 2 + 0.03, front - 0.04, d / 2 - 0.02), LAMP));
	} else if (h.form === "cabin") {
		// A prefabricated cabin: panelled walls on a steel skid, a low roof, small square windows, a hatch of a door.
		parts.push(p(box(w, tall, d, 0, sill + tall / 2, 0), wall), p(box(w + 0.01, 0.03, d + 0.01, 0, sill + tall * 0.25, 0), shade(wall, 0.8)));
		for (let n = 1; n < 4; n++) parts.push(p(box(0.004, tall, d + 0.004, -w / 2 + (n * w) / 4, sill + tall / 2, 0), shade(wall, 0.86)));
		for (const s of [-1, 1]) parts.push(p(box(w + 0.05, 0.018, 0.02, 0, 0.009, s * d * 0.4), STEEL));
		parts.push(p(box(w + 0.03, 0.012, d + 0.03, 0, eave + 0.006, 0), roof), p(box(w * 0.7, 0.012, d + 0.03, 0, eave + 0.017, 0), shade(roof, 0.97)));
		parts.push(p(box(0.074, 0.16, 0.012, doorX, sill + 0.08, d / 2 + 0.004), shade(wall, 0.7)), p(box(0.03, 0.03, 0.014, doorX, sill + 0.115, d / 2 + 0.005), WINDOW), p(box(0.11, 0.012, 0.05, doorX, 0.006, d / 2 + 0.03), STEEL));
		for (const s of [-1, 1]) parts.push(p(box(0.012, 0.046, 0.07, s * (w / 2 + 0.003), sill + tall * 0.62, 0), WINDOW), p(box(0.008, 0.058, 0.082, s * (w / 2 + 0.001), sill + tall * 0.62, 0), shade(wall, 0.7)));
		parts.push(p(box(0.05, 0.044, 0.012, doorX + (doorX > 0 ? -0.11 : 0.11), sill + tall * 0.62, d / 2 + 0.003), WINDOW));
		if (h.use === "lab") parts.push(p(post(0.003, 0.2, -w * 0.3, eave + 0.11, -d * 0.2, 4), DARK), p(box(0.06, 0.05, 0.05, w * 0.25, eave + 0.04, d * 0.2), STEEL), p(post(0.03, 0.01, w * 0.25, eave + 0.07, d * 0.2, 8), DARK));
		if (h.chimney) parts.push(p(post(0.012, top - eave, cx, (top + eave) / 2, cz, 6), DARK), p(cone(0.02, 0.016, cx, top + 0.006, cz, 6), DARK));
		parts.push(p(box(0.02, 0.026, 0.02, doorX + 0.066, sill + 0.16, d / 2 + 0.02), LAMP));
	} else {
		// A ridge tent on a ply floor, guyed down against the wind, its flap tied back.
		const rise = tall + 0.05;
		parts.push(p(gable(w, rise, d, 0, sill, 0), wall), p(box(0.012, 0.012, d + 0.03, 0, sill + rise + 0.004, 0), DARK));
		parts.push(p(box(0.05, 0.11, 0.008, 0, sill + 0.055, d / 2 + 0.003), DARK));
		for (const s of [-1, 1]) for (const z of [-d / 2, d / 2]) parts.push(...rope([s * w * 0.3, sill + rise * 0.4, z], [s * (w / 2 + 0.07), 0.005, z + Math.sign(z) * 0.04], 0.002, 0.004, DARK), p(box(0.008, 0.02, 0.008, s * (w / 2 + 0.07), 0.01, z + Math.sign(z) * 0.04), DARK));
		parts.push(p(box(0.03, 0.03, 0.01, -0.07, sill + rise * 0.3, d / 2 + 0.003), WINDOW));
	}
	// A stilt house stands on legs of its own over the deck, with steps up to the door along its front.
	const lift = h.raised ?? 0;
	const side = doorX > 0 ? -1 : 1;
	const front = h.form === "round" ? (Math.min(w, d) / 2) * Math.cos(Math.PI / 9) : d / 2;
	const steps = Math.max(2, Math.round(lift / 0.026));
	if (lift > 0) {
		for (const g of parts) g.translate(0, lift, 0);
		const [hx, hz] = h.form === "round" ? [Math.min(w, d) * 0.34, Math.min(w, d) * 0.34] : [w / 2 - 0.012, d / 2 - 0.012];
		for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(p(box(0.022, lift, 0.022, sx * hx, lift / 2, sz * hz), timber));
		parts.push(p(slat([-hx, 0.006, -hz], [hx, lift - 0.006, -hz + 0.0001], 0.012, 0.008), shade(timber, 0.85)), p(slat([-hx, 0.006, hz], [-hx, lift - 0.006, -hz], 0.012, 0.008), shade(timber, 0.85)));
		// The steps run down from the doorstep toward the open side of the front.
		for (let n = 1; n <= steps; n++) parts.push(p(box(0.03, 0.008, 0.05, doorX + side * (0.055 + n * 0.03), lift * (1 - n / (steps + 1)), front + 0.03), shade(paint.pile, between(rand, 0.95, 1.15))));
		parts.push(p(slat([doorX + side * 0.06, lift, front + 0.058], [doorX + side * (0.07 + steps * 0.03), 0, front + 0.058], 0.012, 0.006), timber));
	}
	// Somebody lives here: a mat before the door (or at the foot of its steps), a pot of something growing, a water jar.
	if (h.use === "home" && style !== "ice" && rand() < doorsteps) {
		if (style === "stilt" || style === "boardwalk") {
			const [a, b] = pick(rand, MATS);
			const [mx, mz] = lift > 0 ? [doorX + side * (0.1 + steps * 0.03), front + 0.06] : [doorX, front + 0.09];
			parts.push(p(box(0.1, 0.003, 0.055, mx, 0.0015, mz), a), p(box(0.1, 0.004, 0.012, mx, 0.002, mz), b));
			parts.push(p(taper(0.017, 0.022, 0.05, doorX - side * 0.075, 0.025, front + 0.035, 5), CLAY), p(post(0.014, 0.005, doorX - side * 0.075, 0.05, front + 0.035, 5), shade(CLAY, 0.65)));
		}
		const bloom = style === "harbour" ? pick(rand, [RED, YELLOW, [0.86, 0.5, 0.7]] as const) : pick(rand, LEAF);
		const [px, pz] = [lift > 0 ? doorX - side * 0.13 : doorX + side * 0.085, front + 0.04];
		parts.push(p(taper(0.02, 0.015, 0.028, px, 0.014, pz, 5), style === "harbour" ? shade(CLAY, 0.9) : CLAY), p(blob(0.026, px, 0.045, pz, [1, 0.8, 1], 5, 3), bloom));
		if (style === "harbour") parts.push(p(blob(0.018, px + 0.01, 0.034, pz, [1, 0.8, 1], 5, 3), pick(rand, LEAF)));
	}
	return parts;
};

// ---------------------------------------------------------------------------------------------------------------
// Drawing: what stands on the decks and lies beside them
// ---------------------------------------------------------------------------------------------------------------

/** A canoe: a narrow hull with a painted sheer, thwarts and a paddle, and for some an outrigger. */
const canoeParts = (rand: Rand, wood: Rgb) => {
	const hull = pick(rand, HULLS);
	const parts = [
		p(turned([[-0.23, 0.001], [-0.19, 0.02], [-0.1, 0.03], [0.08, 0.03], [0.18, 0.02], [0.24, 0.001]], 0.65, 1, 6).translate(0, 0.004, 0), hull),
		p(box(0.34, 0.004, 0.038, 0, 0.022, 0), shade(wood, 0.7)),
		p(box(0.4, 0.008, 0.062, 0, 0.012, 0), pick(rand, HULLS.filter((c) => c !== hull))),
		p(box(0.012, 0.006, 0.058, 0.05, 0.026, 0), wood),
		p(box(0.012, 0.006, 0.05, -0.08, 0.026, 0), wood),
		p(slat([-0.12, 0.028, -0.02], [0.06, 0.03, 0.022], 0.008, 0.004), wood),
		p(box(0.05, 0.004, 0.022, 0.085, 0.031, 0.028), wood),
	];
	if (rand() < 0.5) {
		for (const x of [-0.08, 0.08]) parts.push(p(slat([x, 0.026, 0], [x, 0.018, 0.17], 0.008, 0.008), wood));
		parts.push(p(turned([[-0.16, 0.001], [-0.12, 0.011], [0.12, 0.011], [0.16, 0.001]], 1, 1, 5).translate(0, 0.004, 0.17), shade(wood, 1.1)));
	}
	return parts;
};
/** A fuel drum, stood up or lying along z. */
const drum = (x: number, y: number, z: number, lying: boolean, tint: Rgb) =>
	[new THREE.CylinderGeometry(0.034, 0.034, 0.1, 9), new THREE.CylinderGeometry(0.036, 0.036, 0.008, 9, 1, true).translate(0, 0.025, 0), new THREE.CylinderGeometry(0.036, 0.036, 0.008, 9, 1, true).translate(0, -0.025, 0)].map((one, n) =>
		p(lying ? one.rotateX(Math.PI / 2).translate(x, y, z) : one.translate(x, y, z), n ? shade(tint, 0.7) : tint),
	);

/** Each feature's parts, made about its own spot (its foot at 0, its front toward +x), for the caller to turn and place. */
const featureParts = (kind: FeatureKind, rand: Rand, flag: readonly [Rgb, Rgb], paint: Palette, style: VillageStyle = "stilt"): THREE.BufferGeometry[] => {
	const wood = shade(paint.pile, 1.1);
	switch (kind) {
		case "lamp":
			return [p(box(0.014, 0.24, 0.014, 0, 0.12, 0), DARK), p(box(0.05, 0.008, 0.008, 0.02, 0.235, 0), DARK), p(box(0.024, 0.032, 0.024, 0.04, 0.21, 0), LAMP), p(box(0.03, 0.008, 0.03, 0.04, 0.23, 0), DARK)];
		case "flag": {
			const [a, b] = flag;
			const parts = [p(pole([0, 0, 0], [0, 0.62, 0], 0.009, 5), WHITE), p(slat([0.012, 0.62, 0], [0.012, 0.3, 0], 0.003, 0.003), ROPE)];
			for (let n = 0; n < 3; n++) for (const [y, tint] of [[0.585, a], [0.545, b]] as const) parts.push(p(box(0.062, 0.04, 0.004, 0.035 + n * 0.06, y, 0).rotateY((n % 2 ? 0.18 : -0.18) * 0.5), tint));
			return parts;
		}
		case "board": {
			// The notice board: two posts, a boarded panel under a little roof, and papers pinned to the side that faces the deck (−x).
			const parts = [...[-1, 1].map((s) => p(box(0.014, 0.2, 0.014, 0, 0.1, s * 0.07), wood)), p(box(0.012, 0.11, 0.15, 0, 0.13, 0), shade(wood, 1.5)), p(box(0.07, 0.008, 0.18, 0, 0.2, 0), paint.roofs[0]!)];
			const papers: readonly Rgb[] = [WHITE, [0.92, 0.86, 0.6], [0.8, 0.86, 0.9], WHITE];
			for (let n = 0; n < 4; n++) parts.push(p(box(0.004, between(rand, 0.03, 0.045), 0.028, -0.008, 0.115 + (n % 2) * 0.035 + between(rand, -0.006, 0.006), -0.05 + n * 0.034), papers[n]!));
			return parts;
		}
		case "hearth": {
			// A fire bowl on a slab of stone, the embers lit, an iron tripod over it with a pot.
			const parts = [p(post(0.085, 0.014, 0, 0.007, 0, 9), STONE), p(taper(0.06, 0.04, 0.035, 0, 0.032, 0, 8), DARK), p(post(0.05, 0.008, 0, 0.05, 0, 8), EMBER)];
			for (let n = 0; n < 3; n++) parts.push(p(pole([Math.cos((n / 3) * TAU) * 0.07, 0.014, Math.sin((n / 3) * TAU) * 0.07], [0, 0.17, 0], 0.005, 4), DARK));
			parts.push(p(slat([0, 0.165, 0.001], [0, 0.1, 0], 0.003, 0.003), DARK), p(taper(0.022, 0.016, 0.03, 0, 0.085, 0, 7), DARK));
			for (let n = 0; n < 3; n++) parts.push(p(pole([-0.04 + n * 0.03, 0.05, -0.03], [0.02 + n * 0.01, 0.06, 0.03], 0.008, 4), shade(paint.pile, 0.7)));
			// The fire itself: tongues of flame up round the pot, which glow at night and light the faces round it.
			for (let n = 0; n < 4; n++) {
				const a = (n / 4) * TAU + 0.4;
				parts.push(p(cone(0.016, between(rand, 0.045, 0.07), Math.cos(a) * 0.024, 0.075, Math.sin(a) * 0.024, 5).rotateY(a), n % 2 ? FLAME : FLAME_DEEP));
			}
			// A ring of stones round the slab, and the firewood stacked by it.
			for (let n = 0; n < 7; n++) {
				const a = (n / 7) * TAU + between(rand, -0.1, 0.1);
				parts.push(p(blob(between(rand, 0.02, 0.026), Math.cos(a) * 0.09, 0.016, Math.sin(a) * 0.09, [1.2, 0.7, 1], 4, 2), shade(STONE, between(rand, 0.8, 1.1))));
			}
			for (let n = 0; n < 3; n++) {
				const [y, z] = [0.012 + (n % 2) * 0.018, -0.05 + n * 0.02 - (n % 2) * 0.01];
				parts.push(p(pole([0.13, y, z], [0.13 + between(rand, -0.01, 0.01), y, z + 0.11], 0.01, 5), shade(paint.pile, between(rand, 0.7, 1.05))));
			}
			return parts;
		}
		case "bench":
			return [p(box(0.04, 0.008, 0.13, 0, 0.045, 0), shade(wood, 1.3)), ...[-1, 1].map((s) => p(box(0.034, 0.042, 0.01, 0, 0.021, s * 0.05), wood))];
		case "crates": {
			const tint = shade(paint.decks[0]!, between(rand, 0.9, 1.15));
			return [
				p(box(0.08, 0.06, 0.07, 0, 0.03, 0), tint),
				...[0.012, 0.048].map((y) => p(box(0.084, 0.01, 0.074, 0, y, 0), shade(tint, 0.6))),
				p(box(0.06, 0.05, 0.06, 0.008, 0.085, 0.004).rotateY(0.4), shade(tint, 1.08)),
				p(box(0.064, 0.008, 0.064, 0.008, 0.085, 0.004).rotateY(0.4), shade(tint, 0.6)),
				p(blob(0.03, -0.075, 0.024, 0.03, [1, 0.8, 1.2], 6, 4), [0.64, 0.56, 0.4]),
			];
		}
		case "barrel": {
			const tint = pick(rand, [shade(paint.decks[0]!, 0.9), [0.24, 0.4, 0.6], RUST] as const);
			return [p(post(0.03, 0.085, 0, 0.0425, 0, 9), tint), ...[0.015, 0.07].map((y) => p(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 9, 1, true).translate(0, y, 0), DARK)), p(post(0.027, 0.004, 0, 0.087, 0, 9), shade(tint, 0.7))];
		}
		case "line": {
			// A washing line between two poles.
			const parts = [...[-1, 1].map((s) => p(box(0.012, 0.19, 0.012, 0, 0.095, s * 0.11), wood)), p(slat([0, 0.18, -0.11], [0, 0.18, 0.11], 0.004, 0.004), ROPE)];
			for (let n = 0; n < 4; n++) {
				const long = between(rand, 0.05, 0.08);
				parts.push(p(box(0.004, long, 0.04, 0, 0.178 - long / 2, -0.075 + n * 0.05), pick(rand, CLOTHES)));
			}
			return parts;
		}
		case "planter": {
			const parts = [p(box(0.11, 0.06, 0.2, 0, 0.03, 0), shade(wood, 1.15)), p(box(0.09, 0.006, 0.18, 0, 0.062, 0), SOIL)];
			for (let n = 0; n < 4; n++) {
				const z = -0.07 + n * 0.046;
				if (rand() < 0.5) parts.push(p(cone(0.026, between(rand, 0.05, 0.09), between(rand, -0.02, 0.02), 0.09, z, 5), pick(rand, LEAF)));
				else parts.push(p(blob(0.03, 0, 0.085, z, [1, 0.8, 1], 5, 3), pick(rand, LEAF)));
			}
			return parts;
		}
		case "rack": {
			// A drying rack: split fish hung in rows from three rails on an A-frame.
			const parts = [...[-0.11, 0.11].flatMap((z) => [-1, 1].map((s) => p(slat([s * 0.05, 0, z], [0, 0.17, z + 0.0001], 0.012, 0.012), wood)))];
			for (const [x, y] of [[0, 0.17], [-0.025, 0.09], [0.025, 0.09]] as const) parts.push(p(box(0.012, 0.012, 0.26, x, y, 0), wood));
			for (let n = 0; n < 6; n++) parts.push(p(box(0.02, 0.05, 0.012, 0, 0.14, -0.1 + n * 0.04), shade(FISH, between(rand, 0.8, 1.05))), p(box(0.018, 0.04, 0.01, n % 2 ? 0.025 : -0.025, 0.065, -0.1 + n * 0.04), shade(FISH, between(rand, 0.7, 0.95))));
			return parts;
		}
		case "nets": {
			// Nets hung to dry between three poles, with cork floats along the head rope and a heap of net at the foot.
			const parts: THREE.BufferGeometry[] = [];
			const heads: Xyz[] = [-0.13, 0, 0.13].map((z, n) => [n === 1 ? 0.03 : 0, 0.24, z]);
			for (const [x, , z] of heads) parts.push(p(pole([x, 0, z], [x, 0.25, z], 0.008, 5), wood));
			for (let n = 0; n < 2; n++) {
				const [a, b] = [heads[n]!, heads[n + 1]!];
				const turn = Math.atan2(b[0] - a[0], b[2] - a[2]);
				parts.push(p(box(0.004, 0.19, Math.hypot(b[0] - a[0], b[2] - a[2]), 0, 0, 0).rotateY(turn).translate((a[0] + b[0]) / 2, 0.135, (a[2] + b[2]) / 2), NET), ...rope(a, b, 0.012, 0.005));
				for (let k = 1; k < 4; k++) parts.push(p(box(0.012, 0.012, 0.016, a[0] + ((b[0] - a[0]) * k) / 4, 0.232, a[2] + ((b[2] - a[2]) * k) / 4), BUOYS[k % 2]!));
			}
			parts.push(p(blob(0.05, -0.05, 0.016, 0.05, [1, 0.4, 1.2], 6, 3), shade(NET, 0.85)));
			return parts;
		}
		case "pots":
			return [
				p(wheel(0.03, 0.09, 0, 0.03, 0, 7).rotateY(Math.PI / 2), [0.6, 0.5, 0.32]),
				p(new THREE.ConeGeometry(0.03, 0.04, 7).rotateZ(-Math.PI / 2).translate(0.065, 0.03, 0), [0.56, 0.46, 0.3]),
				p(wheel(0.026, 0.08, 0.02, 0.085, 0.01, 7).rotateY(Math.PI / 2 + 0.3), [0.64, 0.54, 0.34]),
				p(wheel(0.028, 0.085, -0.01, 0.03, 0.07, 7).rotateY(Math.PI / 2 - 0.2), [0.58, 0.48, 0.3]),
				...rope([-0.05, 0.02, 0.02], [-0.12, 0.002, 0.05], 0.004),
				p(blob(0.018, -0.12, 0.016, 0.05), BUOYS[0]!),
			];
		case "trap": {
			// A fish trap: a ring of stakes hung with net, and a fence of stakes leading the fish in.
			const parts: THREE.BufferGeometry[] = [];
			for (let n = 0; n < 8; n++) {
				const a = (n / 8) * TAU;
				parts.push(p(pole([Math.cos(a) * 0.2, -0.5, Math.sin(a) * 0.2], [Math.cos(a) * 0.2, 0.14, Math.sin(a) * 0.2], 0.009, 4), wood));
			}
			parts.push(p(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 8, 1, true).translate(0, -0.08, 0), NET));
			for (let n = 1; n <= 3; n++) parts.push(p(pole([0.2 + n * 0.13, -0.5, 0], [0.2 + n * 0.13, 0.12, 0], 0.009, 4), wood));
			parts.push(p(box(0.4, 0.26, 0.004, 0.42, -0.06, 0), NET), ...[0, 1, 2].map((n) => p(blob(0.018, 0.25 + n * 0.12, 0.08, 0.008), BUOYS[0]!)));
			return parts;
		}
		case "canoe":
			return canoeParts(rand, wood);
		case "slip": {
			// The slipway: two greased rails on trestles running down off the deck into the water, with a winch at its head.
			const parts: THREE.BufferGeometry[] = [];
			for (const s of [-1, 1]) parts.push(p(slat([-0.16, 0.012, s * 0.07], [0.5, -0.36, s * 0.07], 0.022, 0.022), wood));
			for (const x of [0.12, 0.3, 0.46]) {
				const y = 0.012 - ((x + 0.16) / 0.66) * 0.372;
				parts.push(p(box(0.02, 0.016, 0.2, x, y - 0.012, 0), shade(wood, 0.85)), ...[-1, 1].map((s) => p(pole([x, -1.2, s * 0.09], [x, y - 0.02, s * 0.09], 0.014, 4), WET)));
			}
			parts.push(p(box(0.06, 0.05, 0.06, -0.17, 0.03, 0), STEEL), p(wheel(0.03, 0.05, -0.17, 0.075, 0, 8), DARK), p(slat([-0.17, 0.075, 0], [0.02, -0.04, 0], 0.004, 0.004), DARK), p(box(0.012, 0.07, 0.012, -0.2, 0.09, 0.03), STEEL));
			return parts;
		}
		case "frame": {
			// A hull in frames: the keel on blocks, the stem and stern posts, ribs set up along it, the first strakes on one side, and shores holding it upright.
			const parts: THREE.BufferGeometry[] = [];
			parts.push(p(box(0.04, 0.03, 0.34, 0, 0.045, 0), FRESH), ...[-0.12, 0, 0.12].map((z) => p(box(0.07, 0.03, 0.04, 0, 0.015, z), shade(wood, 0.8))));
			parts.push(p(box(0.022, 0.13, 0.022, 0, 0, 0).rotateX(0.36).translate(0, 0.11, 0.19), FRESH), p(box(0.022, 0.1, 0.022, 0, 0, 0).rotateX(-0.27).translate(0, 0.095, -0.182), FRESH));
			for (let n = 0; n < 6; n++) {
				const z = -0.13 + n * 0.052;
				const half = 0.075 * (1 - Math.pow(Math.abs(z) / 0.2, 2));
				for (const s of [-1, 1]) parts.push(p(slat([0, 0.06, z], [s * half * 0.8, 0.1, z + 0.0001], 0.012, 0.01), FRESH), p(slat([s * half * 0.8, 0.1, z], [s * half, 0.16, z + 0.0001], 0.012, 0.01), FRESH));
			}
			for (const y of [0.09, 0.115]) parts.push(p(box(0.006, 0.02, 0.26, 0.066, y, 0), shade(FRESH, 0.9)));
			for (const [s, z] of [[-1, -0.08], [1, -0.08], [-1, 0.09], [1, 0.09]] as const) parts.push(p(slat([s * 0.15, 0, z], [s * 0.07, 0.13, z + 0.0001], 0.01, 0.01), wood));
			return parts;
		}
		case "timber": {
			// A stack of sawn planks on bearers, the top ones askew.
			const parts = [...[-0.08, 0.08].map((z) => p(box(0.13, 0.014, 0.02, 0, 0.007, z), shade(wood, 0.8)))];
			for (let layer = 0; layer < 4; layer++) for (let n = 0; n < 3; n++) parts.push(p(box(0.034, 0.012, 0.24, -0.04 + n * 0.04, 0.022 + layer * 0.018, layer === 3 ? between(rand, -0.02, 0.02) : 0).rotateY(layer === 3 ? between(rand, -0.06, 0.06) : 0), shade(FRESH, between(rand, 0.85, 1.05))));
			return parts;
		}
		case "sawhorse":
			return [
				...[-0.07, 0.07].flatMap((z) => [-1, 1].map((s) => p(slat([s * 0.045, 0, z], [0, 0.085, z + 0.0001], 0.012, 0.012), wood))),
				p(box(0.022, 0.016, 0.18, 0, 0.09, 0), wood),
				p(box(0.05, 0.012, 0.26, 0.004, 0.105, 0.02).rotateY(0.25), FRESH),
				p(box(0.004, 0.04, 0.09, 0.03, 0.125, -0.02).rotateY(0.25), STEEL),
				p(blob(0.04, 0.03, 0.006, 0.02, [1, 0.2, 1.3], 6, 3), [0.82, 0.72, 0.5]),
			];
		case "pan": {
			// A salt pan: a shallow boarded tray with brine in it and a white crust forming along its edges, a rake laid across.
			const parts = [p(box(0.2, 0.022, 0.26, 0, 0.011, 0), shade(wood, 0.9)), p(box(0.18, 0.004, 0.24, 0, 0.024, 0), BRINE)];
			for (const [w, d, x, z] of [[0.18, 0.03, 0, -0.105], [0.03, 0.2, -0.075, 0.01], [0.06, 0.05, 0.05, 0.08]] as const) parts.push(p(box(w, 0.005, d, x, 0.027, z), shade(SALT, between(rand, 0.94, 1))));
			if (rand() < 0.6) parts.push(p(slat([-0.08, 0.035, -0.06], [0.1, 0.05, 0.1], 0.008, 0.008), wood), p(box(0.012, 0.012, 0.06, -0.08, 0.034, -0.06).rotateY(0.7), wood));
			return parts;
		}
		case "saltheap":
			return [p(cone(0.07, 0.085, 0, 0.0425, 0, 9), SALT), p(cone(0.045, 0.055, 0.07, 0.0275, 0.03, 8), shade(SALT, 0.96)), p(blob(0.03, -0.05, 0.022, 0.06, [1, 0.8, 1.1], 6, 4), CANVAS), p(blob(0.03, -0.07, 0.022, 0.01, [1, 0.8, 1.1], 6, 4), shade(CANVAS, 0.92)), p(slat([0.02, 0.01, -0.08], [0.06, 0.1, -0.05], 0.008, 0.008), wood)];
		case "windpump": {
			// A small wind pump: a lattice mast, six canvas sails on a wheel, a tail, and a pipe down to the brine.
			const hub: Xyz = [0.03, 0.42, 0];
			const parts = [...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(pole([sx * 0.04, 0, sz * 0.04], [sx * 0.008, 0.42, sz * 0.008], 0.006, 4), wood)))];
			for (const y of [0.12, 0.26]) parts.push(p(box(0.07 - y * 0.12, 0.006, 0.07 - y * 0.12, 0, y, 0), wood));
			for (let n = 0; n < 6; n++) {
				const a = (n / 6) * TAU;
				parts.push(p(box(0.004, 0.1, 0.03, 0, 0.05, 0).rotateX(a).translate(hub[0], hub[1], hub[2]), CANVAS));
			}
			parts.push(p(blob(0.012, hub[0], hub[1], hub[2]), DARK), p(box(0.07, 0.04, 0.003, -0.05, 0.42, 0), RED), p(post(0.006, 0.4, 0, 0.2, 0, 4), STEEL));
			return parts;
		}
		case "ladder": {
			// The dive ladder: a lower stage hung off the deck's edge at the water, a ladder down past it, and a weighted shot line with its float.
			const parts = [p(box(0.16, 0.012, 0.2, 0.1, -0.02, 0), shade(wood, 1.3)), ...[-1, 1].map((s) => p(pole([0.16, -1.2, s * 0.08], [0.16, 0.1, s * 0.08], 0.012, 4), wood))];
			for (const s of [-1, 1]) parts.push(p(slat([0.01, 0, s * 0.03], [0.05, -0.5, s * 0.03], 0.01, 0.01), DARK));
			for (let n = 0; n < 6; n++) parts.push(p(box(0.008, 0.008, 0.06, 0.012 + n * 0.007, -0.03 - n * 0.08, 0), DARK));
			parts.push(p(slat([0.16, 0.1, 0.08], [0.2, -0.6, 0.08], 0.004, 0.004), ROPE), p(blob(0.02, 0.16, 0.11, 0.08), BUOYS[0]!), p(box(0.03, 0.02, 0.05, 0.1, -0.004, -0.05), STONE), p(box(0.05, 0.03, 0.04, 0.09, 0, 0.04), NET));
			return parts;
		}
		case "shells": {
			// A midden of opened oyster shell, and a basket of ones still shut.
			const parts = [p(cone(0.08, 0.05, 0, 0.025, 0, 9), SHELL)];
			for (let n = 0; n < 7; n++) parts.push(p(blob(0.018, between(rand, -0.07, 0.07), between(rand, 0.01, 0.045), between(rand, -0.07, 0.07), [1, 0.35, 1.2], 5, 3), shade(SHELL, between(rand, 0.8, 1.05))));
			parts.push(p(taper(0.035, 0.028, 0.04, 0.09, 0.02, 0.04, 8), [0.6, 0.5, 0.32]), p(post(0.03, 0.006, 0.09, 0.04, 0.04, 8), [0.3, 0.3, 0.28]));
			return parts;
		}
		case "table": {
			// A sorting table under a square of canvas: trays, a lamp, something being looked at closely.
			const parts = [p(box(0.1, 0.012, 0.18, 0, 0.085, 0), shade(wood, 1.4)), ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.012, 0.08, 0.012, sx * 0.04, 0.04, sz * 0.08), wood)))];
			for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(p(box(0.008, 0.2, 0.008, sx * 0.06, 0.1, sz * 0.1), wood));
			parts.push(p(slat([-0.07, 0.2, 0], [0.07, 0.215, 0], 0.22, 0.004), CANVAS));
			parts.push(p(box(0.04, 0.006, 0.05, 0.01, 0.094, -0.05), shade(wood, 0.8)), p(box(0.04, 0.006, 0.05, -0.01, 0.094, 0.04), WHITE), p(blob(0.006, -0.01, 0.1, 0.04), [0.96, 0.95, 0.92]), p(blob(0.005, 0, 0.1, 0.05), [0.92, 0.9, 0.94]), p(box(0.016, 0.022, 0.016, 0.03, 0.102, 0.07), LAMP));
			return parts;
		}
		case "longline": {
			// A longline of floats over the oyster ropes: a row of buoys with a spar at each end.
			const parts: THREE.BufferGeometry[] = [];
			for (let n = 0; n < 6; n++) parts.push(p(blob(0.03, -0.3 + n * 0.12, 0.012, 0, [1, 0.9, 1], 7, 4), BUOYS[n % 2 ? 1 : 0]!), p(box(0.004, 0.5, 0.004, -0.3 + n * 0.12, -0.25, 0), DARK));
			parts.push(p(slat([-0.34, 0.012, 0], [0.34, 0.012, 0], 0.005, 0.005), ROPE), ...[-0.36, 0.36].map((x) => p(pole([x, -0.2, 0], [x, 0.22, 0], 0.008, 4), wood)), p(box(0.04, 0.03, 0.004, 0.38, 0.2, 0), RED));
			return parts;
		}
		case "pump":
			// The fuel pump: a cabinet with a glass dial and a hose, on a steel tray.
			return [
				p(box(0.12, 0.012, 0.1, 0, 0.006, 0), STEEL),
				p(box(0.06, 0.16, 0.05, 0, 0.092, 0), RED),
				p(box(0.064, 0.03, 0.054, 0, 0.19, 0), WHITE),
				p(box(0.006, 0.036, 0.036, -0.032, 0.14, 0), WINDOW),
				p(box(0.008, 0.07, 0.008, 0, 0.11, 0.032), DARK),
				...rope([0, 0.15, -0.028], [0.03, 0.03, -0.06], 0.03, 0.006, DARK),
				p(box(0.012, 0.03, 0.012, 0.03, 0.04, -0.06), STEEL),
				p(box(0.004, 0.02, 0.03, -0.032, 0.07, 0), YELLOW),
			];
		case "drums": {
			// Fuel drums on a rack, three lying and one stood on end with a funnel in it.
			const tint = pick(rand, [[0.2, 0.36, 0.56], RED, [0.22, 0.44, 0.3]] as const);
			return [p(box(0.16, 0.012, 0.12, 0, 0.012, 0), shade(wood, 0.8)), ...drum(-0.04, 0.052, 0, true, tint), ...drum(0.035, 0.052, 0, true, shade(tint, 0.85)), ...drum(0, 0.115, 0, true, RUST), ...drum(0.07, 0.05, -0.1, false, tint), p(cone(0.02, 0.03, 0.07, 0.115, -0.1, 7), STEEL)];
		}
		case "crane": {
			// A hand crane at the deck's edge: a post, a jib over the water with a block and a slung crate, a winch at its foot.
			const tip: Xyz = [0.34, 0.34, 0];
			return [
				p(post(0.016, 0.36, 0, 0.18, 0, 7), wood),
				p(slat([0, 0.3, 0], tip, 0.022, 0.022), wood),
				p(slat([0, 0.12, 0], [0.16, 0.32, 0], 0.014, 0.014), wood),
				p(slat([0, 0.36, 0], tip, 0.004, 0.004), DARK),
				p(box(0.004, 0.29, 0.004, 0.34, 0.195, 0), DARK),
				p(box(0.02, 0.03, 0.02, 0.34, 0.04, 0), DARK),
				p(box(0.08, 0.06, 0.07, 0.34, -0.02, 0), shade(paint.decks[0]!, 1.1)),
				p(wheel(0.03, 0.05, -0.05, 0.05, 0, 8), DARK),
				p(box(0.08, 0.02, 0.07, -0.05, 0.01, 0), STEEL),
				p(slat([-0.05, 0.05, 0.03], [-0.02, 0.085, 0.045], 0.008, 0.008), STEEL),
			];
		}
		case "crib":
			return [];
		case "tower": {
			// The light: a tapered tower in bands, a gallery with a rail, the lantern lit under a red cap, a door and windows up its side.
			const parts = [
				p(taper(0.16, 0.19, 0.8, 0, 0.4, 0, 9), WHITE),
				p(taper(0.145, 0.16, 0.2, 0, 0.9, 0, 9), RED),
				p(taper(0.13, 0.145, 0.36, 0, 1.18, 0, 9), WHITE),
				p(post(0.2, 0.022, 0, 1.37, 0, 10), DARK),
				p(post(0.09, 0.13, 0, 1.445, 0, 8), LAMP),
				p(cone(0.115, 0.1, 0, 1.56, 0, 8), RED),
				p(blob(0.015, 0, 1.62, 0), DARK),
				p(box(0.012, 0.15, 0.07, 0.188, 0.075, 0), DARK),
				p(box(0.016, 0.012, 0.09, 0.19, 0.156, 0), WHITE),
			];
			for (let n = 0; n < 10; n++) {
				const [a, b] = [(n / 10) * TAU, ((n + 1) / 10) * TAU];
				parts.push(p(box(0.008, 0.07, 0.008, Math.cos(a) * 0.19, 1.415, Math.sin(a) * 0.19), DARK), p(slat([Math.cos(a) * 0.19, 1.45, Math.sin(a) * 0.19], [Math.cos(b) * 0.19, 1.45, Math.sin(b) * 0.19], 0.006, 0.006), DARK));
			}
			for (const [y, far] of [[0.4, 0.175], [0.7, 0.164], [1.1, 0.141]] as const) parts.push(p(box(0.012, 0.045, 0.035, far - 0.004, y, 0), WINDOW));
			return parts;
		}
		case "bell":
			// A fog bell in a frame, with its rope.
			return [...[-1, 1].map((s) => p(box(0.014, 0.2, 0.014, 0, 0.1, s * 0.05), wood)), p(box(0.02, 0.014, 0.13, 0, 0.2, 0), wood), p(taper(0.016, 0.036, 0.05, 0, 0.15, 0, 8), [0.72, 0.56, 0.24]), p(box(0.004, 0.09, 0.004, 0, 0.085, 0.01), ROPE)];
		case "mast": {
			// An instrument mast: guyed, with a wind vane, an anemometer's cups, a boxed sensor and a green lamp at its head.
			const parts = [p(post(0.008, 0.7, 0, 0.35, 0, 5), STEEL), p(box(0.14, 0.006, 0.006, 0, 0.6, 0), STEEL), p(box(0.03, 0.04, 0.03, 0, 0.3, 0.02), WHITE), p(blob(0.014, 0, 0.71, 0), [0.3, 1.0, 0.5])];
			for (let n = 0; n < 3; n++) parts.push(p(blob(0.012, 0.07 + Math.cos((n / 3) * TAU) * 0.022, 0.615, Math.sin((n / 3) * TAU) * 0.022, [1, 1, 1], 5, 3), DARK), p(slat([0, 0.5, 0], [Math.cos((n / 3) * TAU + 0.5) * 0.16, 0, Math.sin((n / 3) * TAU + 0.5) * 0.16], 0.003, 0.003), DARK));
			parts.push(p(box(0.05, 0.03, 0.003, -0.085, 0.615, 0), RED), p(box(0.004, 0.04, 0.004, -0.07, 0.62, 0), STEEL));
			return parts;
		}
		case "solar":
			return [
				...[-1, 1].map((s) => p(box(0.01, 0.14, 0.01, -0.05, 0.07, s * 0.08), STEEL)),
				...[-1, 1].map((s) => p(box(0.01, 0.05, 0.01, 0.05, 0.025, s * 0.08), STEEL)),
				p(slat([-0.065, 0.15, 0], [0.065, 0.045, 0], 0.2, 0.008), [0.12, 0.16, 0.3]),
				...[-0.05, 0, 0.05].map((z) => p(slat([-0.066, 0.156, z], [0.066, 0.051, z], 0.004, 0.004), WHITE)),
			];
		case "aframe": {
			// An A-frame over the side with a winch drum and a yellow cable going down: for instruments, and for divers.
			const top: Xyz = [0.16, 0.36, 0];
			return [
				...[-1, 1].map((s) => p(slat([-0.02, 0, s * 0.09], top, 0.022, 0.022), YELLOW)),
				p(box(0.014, 0.014, 0.1, 0.06, 0.16, 0), YELLOW),
				p(slat(top, [-0.16, 0, 0], 0.014, 0.014), STEEL),
				p(box(0.006, 0.86, 0.006, 0.16, -0.1, 0), YELLOW),
				p(box(0.03, 0.03, 0.03, 0.16, 0.33, 0), DARK),
				p(wheel(0.04, 0.07, -0.09, 0.06, 0, 8), YELLOW),
				p(box(0.1, 0.02, 0.1, -0.09, 0.01, 0), STEEL),
				p(box(0.04, 0.06, 0.03, -0.1, 0.05, 0.07), STEEL),
			];
		}
		case "tank": {
			const tint = pick(rand, [[0.24, 0.42, 0.6], [0.62, 0.64, 0.64], [0.16, 0.17, 0.18]] as const);
			return [
				...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.012, 0.08, 0.012, sx * 0.05, 0.04, sz * 0.05), wood))),
				p(box(0.13, 0.012, 0.13, 0, 0.082, 0), wood),
				p(post(0.065, 0.13, 0, 0.153, 0, 9), tint),
				...[0.12, 0.19].map((y) => p(new THREE.CylinderGeometry(0.068, 0.068, 0.008, 9, 1, true).translate(0, y, 0), shade(tint, 0.75))),
				p(cone(0.068, 0.03, 0, 0.233, 0, 9), shade(tint, 0.9)),
				p(slat([0.06, 0.11, 0], [0.1, 0.11, 0], 0.008, 0.008), STEEL),
				p(box(0.01, 0.02, 0.01, 0.1, 0.1, 0), STEEL),
			];
		}
		case "garden": {
			// A raised bed of greens in rows; where it is warm a banana at its back, on a cold coast beans up a tepee of
			// canes; and a clay jar of water at its corner.
			const parts = [p(box(0.15, 0.034, 0.23, 0, 0.017, 0), shade(wood, 1.12)), p(box(0.13, 0.006, 0.21, 0, 0.035, 0), SOIL)];
			for (const x of [0.035, -0.005]) for (let n = 0; n < 3; n++) parts.push(p(blob(between(rand, 0.018, 0.024), x + between(rand, -0.006, 0.006), 0.046, -0.07 + n * 0.07, [1, 0.75, 1], 4, 2), pick(rand, LEAF)));
			if (style === "stilt" || style === "boardwalk") {
				const [bx, bz, tall] = [-0.045, 0.07, between(rand, 0.16, 0.2)];
				parts.push(p(taper(0.011, 0.017, tall, bx, 0.035 + tall / 2, bz, 5), [0.42, 0.46, 0.26]));
				for (let n = 0; n < 4; n++) {
					const a = (n / 4) * TAU + between(rand, -0.3, 0.3);
					const [ux, uz] = [Math.cos(a), Math.sin(a)];
					const head: Xyz = [bx, 0.035 + tall, bz];
					const mid: Xyz = [bx + ux * 0.07, head[1] + 0.03, bz + uz * 0.07];
					const tip: Xyz = [bx + ux * 0.12, head[1] - 0.02, bz + uz * 0.12];
					parts.push(p(slat(head, mid, 0.04, 0.004), shade(BANANA, between(rand, 0.85, 1.05))), p(slat(mid, tip, 0.034, 0.004), shade(BANANA, between(rand, 0.95, 1.15))));
				}
			} else {
				for (let n = 0; n < 3; n++) {
					const a = (n / 3) * TAU;
					parts.push(p(pole([-0.04 + Math.cos(a) * 0.035, 0.035, 0.06 + Math.sin(a) * 0.035], [-0.04, 0.2, 0.06], 0.004, 4), FRESH));
					parts.push(p(blob(0.02, -0.04 + Math.cos(a) * 0.02, 0.1 + n * 0.03, 0.06 + Math.sin(a) * 0.02, [1, 1.2, 1], 5, 3), pick(rand, LEAF)));
				}
			}
			parts.push(p(taper(0.016, 0.022, 0.05, 0.085, 0.025, -0.1, 6), CLAY));
			return parts;
		}
		case "hauled": {
			// A canoe hauled out of the water and turned keel up on two trestles: for the season, or to be mended.
			const hull = pick(rand, HULLS);
			const parts: THREE.BufferGeometry[] = [];
			for (const x of [-0.09, 0.09]) {
				for (const s of [-1, 1]) parts.push(p(slat([x, 0, s * 0.035], [x, 0.06, 0.0001], 0.01, 0.01), wood));
				parts.push(p(box(0.018, 0.012, 0.07, x, 0.062, 0), wood));
			}
			parts.push(p(turned([[-0.16, 0.001], [-0.13, 0.016], [-0.06, 0.028], [0.06, 0.028], [0.13, 0.016], [0.17, 0.001]], 0.7, 1, 6).translate(0, 0.088, 0), hull));
			parts.push(p(box(0.3, 0.008, 0.06, 0, 0.088, 0), pick(rand, HULLS.filter((c) => c !== hull))), p(box(0.26, 0.006, 0.008, 0, 0.108, 0), shade(hull, 1.3)));
			// Its paddle leant against a trestle.
			parts.push(p(slat([0.1, 0, 0.06], [0.12, 0.1, 0.03], 0.008, 0.004), wood), p(box(0.012, 0.004, 0.026, 0.1, 0.008, 0.062).rotateZ(0.3), wood));
			return parts;
		}
		case "rod":
			// A line out for supper: a rod in a holder at the deck's edge, bent out over the water, and a bucket beside it.
			return [
				p(box(0.012, 0.06, 0.012, 0, 0.03, 0), wood),
				p(slat([-0.03, 0.02, 0], [0.12, 0.14, 0.01], 0.006, 0.006), shade(wood, 1.3)),
				p(slat([0.12, 0.14, 0.01], [0.22, 0.17, 0.02], 0.004, 0.004), DARK),
				p(slat([0.22, 0.17, 0.02], [0.25, -0.36, 0.03], 0.002, 0.002), WHITE),
				p(taper(0.022, 0.018, 0.036, -0.05, 0.018, 0.05, 7), pick(rand, [[0.3, 0.46, 0.62], RED, CLAY] as const)),
				p(box(0.03, 0.006, 0.012, -0.05, 0.034, 0.05).rotateY(0.6), FISH),
			];
		case "oven": {
			// A clay oven on a stone slab: its mouth toward the deck with the fire in it, a little flue on top, wood by it.
			const parts = [p(post(0.07, 0.02, 0, 0.01, 0, 9), STONE), p(dome(0.06, 0, 0.02, 0, 8).scale(1, 1.15, 1), CLAY), p(post(0.012, 0.03, -0.01, 0.1, 0, 6), shade(CLAY, 0.8))];
			parts.push(p(box(0.02, 0.034, 0.04, 0.052, 0.04, 0), shade(CLAY, 0.5)), p(box(0.006, 0.022, 0.028, 0.058, 0.036, 0), EMBER));
			for (let n = 0; n < 3; n++) parts.push(p(pole([-0.02 + n * 0.012, 0.01 + (n % 2) * 0.015, 0.08], [0.06 + n * 0.012, 0.01 + (n % 2) * 0.015, 0.09], 0.009, 5), shade(paint.pile, 0.9)));
			return parts;
		}
		case "buoy": {
			const tint = pick(rand, BUOYS);
			return [p(taper(0.024, 0.04, 0.07, 0, 0.012, 0, 7), tint), p(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 7, 1, true).translate(0, 0.03, 0), WHITE), p(post(0.004, 0.1, 0, 0.09, 0, 4), DARK), p(box(0.03, 0.022, 0.004, 0, 0.13, 0), shade(tint, 0.9))];
		}
	}
};
/** Things that float rather than stand on the bottom. */
const AFLOAT = new Set<FeatureKind>(["canoe", "buoy", "longline"]);
/** Things that hang over a deck's edge: the rail is left open for them. */
const OVERSIDE = new Set<FeatureKind>(["slip", "ladder", "crane", "aframe", "rod"]);

/** A flame or a lamp of a village, in its own frame: what the renderer lights the decks round it by at night. */
interface Glow {
	x: number;
	y: number;
	z: number;
	/** A fire (the hearth, an oven) burns day and night; a lamp is lit when the light goes. */
	fire: boolean;
}

/** The whole village in its own frame (its middle at 0, 0): what stands, what floats beside it, and its flames and lamps. */
const drawVillage = (v: Village) => {
	const rand = randOf(hashOf(`${v.id}:${v.name}`));
	const paint = PALETTE[v.style];
	const wood = pick(rand, paint.decks);
	const flag = pick(rand, FLAGS);
	const legs: Legs = { rig: !!v.rig, pile: paint.pile };
	const local = (x: number, z: number) => [x - v.x, z - v.z] as const;
	const platforms = v.platforms.map((q) => ({ ...q, x: q.x - v.x, z: q.z - v.z }));
	const still: THREE.BufferGeometry[] = [];
	const afloat: THREE.BufferGeometry[] = [];
	const [jx, jz] = local(v.jetty.x, v.jetty.z);
	const jetty: Jetty = { ...v.jetty, x: jx, z: jz, tie: { x: v.jetty.tie.x - v.x, z: v.jetty.tie.z - v.z } };
	const glows: Glow[] = [];
	platforms.forEach((pl, n) => {
		const exits: [number, number][] = [];
		// Where feet come onto this deck: its walks, the jetty, and the doorsteps of its houses.
		const doors = v.huts.filter((h) => h.on === n).map((h) => [h.x - v.x + Math.sin(h.turn) * (h.d / 2 + 0.07), h.z - v.z + Math.cos(h.turn) * (h.d / 2 + 0.07)] as [number, number]);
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
		const paths = [...exits, ...doors];
		for (const f of v.features) if (f.on === n && OVERSIDE.has(f.kind)) exits.push([...local(f.x, f.z)]);
		still.push(...deckParts(pl, exits, wood, rand, legs, v.style, paths));
	});
	for (const w of v.walks) still.push(...walkParts(platforms[w.from]!, platforms[w.to]!, wood, rand, legs, glows, v.platforms.length >= 7 ? 0.2 : 0.45));
	still.push(...jettyParts(platforms[jetty.from]!, jetty, wood, rand, legs));
	for (const h of v.huts) {
		const [x, z] = local(h.x, h.z);
		still.push(...moved(hutParts(h, rand, paint, v.style, v.platforms.length >= 7 ? 0.3 : 0.55), x, platforms[h.on]!.top, z, h.turn));
	}
	for (const f of v.features) {
		const [x, z] = local(f.x, f.z);
		const y = f.on === null ? 0 : platforms[f.on]!.top;
		// What floats rides the swell where it lies, not at the village's middle.
		if (AFLOAT.has(f.kind)) afloat.push(...moved(featureParts(f.kind, rand, flag, paint, v.style), x, y, z, f.turn).map((g) => riding(g, [x, 0, z])));
		else still.push(...moved(featureParts(f.kind, rand, flag, paint, v.style), x, y, z, f.turn));
		if (f.kind === "hearth") glows.push({ x, y: y + 0.1, z, fire: true });
		else if (f.kind === "oven") glows.push({ x: x + Math.cos(f.turn) * 0.06, y: y + 0.04, z: z - Math.sin(f.turn) * 0.06, fire: true });
		else if (f.kind === "lamp") glows.push({ x: x + Math.cos(f.turn) * 0.04, y: y + 0.21, z: z - Math.sin(f.turn) * 0.04, fire: false });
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
	return { still: mergeGeometries(still), afloat: afloat.length ? mergeGeometries(afloat) : null, glows };
};

/** A cache as a crate with its lid ajar, or a barrel, with a sack beside it now and then; its foot at 0. */
const drawCache = (cache: Cache) => {
	const rand = randOf(hashOf(cache.id));
	const parts: THREE.BufferGeometry[] = [];
	if (rand() < 0.6) {
		const wood: Rgb = shade([0.62, 0.5, 0.36], between(rand, 0.9, 1.15));
		parts.push(p(box(0.08, 0.06, 0.07, 0, 0.03, 0), wood), ...[0.012, 0.048].map((y) => p(box(0.084, 0.01, 0.074, 0, y, 0), shade(wood, 0.6))), p(box(0.084, 0.008, 0.074, 0.006, 0.066, 0).rotateY(0.12), shade(wood, 1.1)));
	} else {
		const tint = pick(rand, [[0.56, 0.45, 0.32], [0.24, 0.4, 0.6], RUST] as const);
		parts.push(p(post(0.03, 0.085, 0, 0.0425, 0, 9), tint), ...[0.015, 0.07].map((y) => p(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 9, 1, true).translate(0, y, 0), DARK)), p(post(0.027, 0.004, 0, 0.087, 0, 9), shade(tint, 0.7)));
	}
	if (rand() < 0.5) parts.push(p(blob(0.026, 0.065, 0.02, 0.025, [1, 0.8, 1.2]), [0.62, 0.54, 0.38]));
	const turn = rand() * TAU;
	return mergeGeometries(parts.map((g) => g.rotateY(turn)));
};

const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute("position").count) / 3;

/** How many puffs stand over one chimney, how long one lasts (seconds), and how far off a village's smoke is drawn. */
const PUFFS = 5;
const PUFF_LIFE = 6;
const SMOKE_REACH = 60;
/** How near the eye must be to a village (from its edge) for its flames and lamps to light anything, and how many of its lamps do at once. */
const LAMP_REACH = 12;
const LAMPS_LIT = 4;

/** Draws the villages and keeps track of which caches have been taken. Every point it is asked about is in the world's own frame, before drift. */
export const createVillages = (scene: TessellateScene, villages: Village[]) => {
	const material = scene.shader(STILL, FRAGMENT);
	const manyMaterial = scene.shader(STILL_MANY, FRAGMENT);
	const afloatPaint = scene.shader(vertexRiding(1, 1), FRAGMENT);
	const drawn = villages.map((v) => {
		const { still, afloat, glows } = drawVillage(v);
		const mesh = scene.adopt(new THREE.Mesh(still, material));
		const floats = afloat ? scene.adopt(new THREE.Mesh(afloat, afloatPaint)) : null;
		mesh.name = "village";
		if (floats) floats.name = "village:afloat";
		// Standing still, a village can be left out of a frame it is not in; adopting turns that off. What floats by it
		// rides the swell, so the scene is told so and leaves it out of a frame (and the sun's view) it is not in.
		mesh.frustumCulled = true;
		if (floats) scene.bound(floats, { rides: true });
		const caches = v.loot.map((cache) => {
			const crate = scene.adopt(new THREE.Mesh(drawCache(cache), material));
			crate.frustumCulled = true;
			return { cache, mesh: crate, taken: false };
		});
		return { v, mesh, floats, caches, glows };
	});
	const byId = new Map(drawn.flatMap((d) => d.caches.map((c) => [c.cache.id, c] as const)));
	// Smoke: a handful of grey puffs over the chimneys of whichever village is nearest, all drawn at once.
	const puffShape = p(blob(0.036, 0, 0, 0, [1, 0.85, 1], 6, 4), [0.7, 0.7, 0.7]);
	let puffs: THREE.InstancedMesh | null = null;
	const puffAt = new THREE.Matrix4();
	let [sx, sz] = [0, 0];
	const api = {
		/** Slides them with the world under a town that has drifted `dx`, `dz`. */
		shift(dx: number, dz: number) {
			[sx, sz] = [dx, dz];
			for (const { v, mesh, floats, caches } of drawn) {
				mesh.position.set(v.x - dx, 0, v.z - dz);
				floats?.position.set(v.x - dx, 0, v.z - dz);
				for (const { cache, mesh: crate } of caches) crate.position.set(cache.x - dx, cache.y, cache.z - dz);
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
		/**
		 * The smoke of the village nearest `near` (a point in the world's frame), if one is within sight: each chimney's
		 * puffs rise, swell and thin, leaning with the wind. `wind` is how hard it blows (0 to 1); in a gale there is none
		 * to see. Returns how many puffs are showing.
		 */
		smoke(time: number, near: { x: number; z: number }, wind = 0.2) {
			let from: Village | null = null;
			let far = SMOKE_REACH;
			for (const { v } of drawn) {
				const d = Math.hypot(v.x - near.x, v.z - near.z) - v.extent;
				if (d < far) [from, far] = [v, d];
			}
			const want = from && wind < 0.9 ? from.smokes.length * PUFFS : 0;
			if (want > (puffs?.instanceMatrix.count ?? 0)) {
				// Room for more puffs than the last village had: made again, larger.
				if (puffs) {
					scene.drop(puffs);
					puffs.dispose();
				}
				puffs = scene.adopt(new THREE.InstancedMesh(puffShape, manyMaterial, want));
				puffs.name = "village:smoke";
			}
			if (!puffs) return want;
			puffs.count = want;
			puffs.visible = want > 0;
			for (let n = 0; n < want && from; n++) {
				const at = from.smokes[Math.floor(n / PUFFS)]!;
				const age = (time / PUFF_LIFE + (n % PUFFS) / PUFFS + Math.floor(n / PUFFS) * 0.37) % 1;
				const lean = 0.25 + wind * 1.4;
				// A puff swells a little as it rises and is gone by the top: there is no fading here, so it is shrunk away at the end.
				// Big enough, and close enough one behind the next, that a chimney's puffs run together into one plume.
				const size = (0.4 + age * 1.5) * Math.min(1, (1 - age) * 2.5) * Math.min(1, age * 6);
				puffAt.makeScale(size, size * 0.9, size).setPosition(at.x - sx + age * age * lean + Math.sin(time * 0.7 + n) * 0.012, at.y + age * 0.45, at.z - sz + age * age * lean * 0.5);
				puffs.setMatrixAt(n, puffAt);
			}
			if (want) puffs.instanceMatrix.needsUpdate = true;
			return want;
		},
		/**
		 * The flames and lamps of the village nearest `eye` (a point in the scene's frame, as the camera is), for the renderer
		 * to light the decks, walls and faces round them by: the fires always (there is little to see of it by day), the
		 * lamps nearest the eye once the light goes. Each is in the scene's frame. None if no village is near enough to see by.
		 */
		lamps(time: number, night: number, eye: { x: number; z: number }) {
			let from: (typeof drawn)[number] | null = null;
			let far = LAMP_REACH;
			for (const d of drawn) {
				const off = Math.hypot(d.v.x - sx - eye.x, d.v.z - sz - eye.z) - d.v.extent;
				if (off < far) [from, far] = [d, off];
			}
			if (!from) return [];
			const { v, glows } = from;
			const flick = (seed: number) => 0.84 + 0.1 * Math.sin(time * 9 + seed) + 0.06 * Math.sin(time * 21.3 + seed * 1.7);
			const at = (g: Glow) => ({ x: v.x - sx + g.x, y: g.y, z: v.z - sz + g.z });
			const out = glows.filter((g) => g.fire).map((g, n) => ({ ...at(g), r: 1.6 * flick(n), g: 0.74 * flick(n), b: 0.26 * flick(n), reach: 1.1 }));
			if (night > 0.15) {
				const dim = Math.min(1, (night - 0.15) / 0.3);
				const lit = glows
					.filter((g) => !g.fire)
					.map(at)
					.sort((a, b) => Math.hypot(a.x - eye.x, a.z - eye.z) - Math.hypot(b.x - eye.x, b.z - eye.z))
					.slice(0, LAMPS_LIT);
				for (const [n, one] of lit.entries()) out.push({ ...one, r: 1.35 * dim * flick(n + 5), g: 0.98 * dim * flick(n + 5), b: 0.52 * dim, reach: 0.75 });
			}
			return out;
		},
		/** For tests: each village drawn, how much there is of it and which caches are left. */
		debug: () =>
			drawn.map(({ v, mesh, floats, caches }) => ({
				id: v.id,
				name: v.name,
				kind: v.kind,
				style: v.style,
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
			if (puffs) {
				scene.drop(puffs);
				puffs.dispose();
				puffs = null;
			}
			puffShape.dispose();
			drawn.length = 0;
			byId.clear();
			material.dispose();
			manyMaterial.dispose();
			afloatPaint.dispose();
		},
	};
	api.shift(0, 0);
	return api;
};
