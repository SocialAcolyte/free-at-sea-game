/**
 * Everything that can be taken in hand from the picker, in one list: the kit's parts (blocks.ts), what is built on
 * the seabed (seabed.ts), the tools (tech.ts) and the boats and aircraft (helm.ts). Each has the tab it is found
 * under, a drawn sign for where there is no picture of the thing itself, and the words it is found by.
 *
 * Other parts of the game add their own with `register` (the sea's life, say, under Natural); the picker asks
 * `catalogVersion` whether anything has come since it last drew. Nothing here draws or touches the page.
 */
import { PARTS } from "./blocks";
import { VESSELS, type VesselId } from "./helm";
import { SEABED } from "./seabed";
import { nodeOf, TOOL_IDS } from "./tech";

/** The picker's five tabs. */
export type Tab = "electrical" | "natural" | "construction" | "tool" | "vehicle";
/** What an item is, and so what picking it does: a part goes to the bar, a seabed build to the next tap on the bottom, a tool to the hand, a vehicle out on the water. Anything else is the registering code's own affair (`pick`). */
export type Kind = "part" | "sea" | "tool" | "vessel" | "other";
export interface CatalogItem {
	/** Unique across the catalog: the kind and what it names, as "part:pane". */
	id: string;
	kind: Kind;
	/** What it names in its own list: a part's id, a seabed build's, a tool's or a vessel's. */
	ref: string;
	tab: Tab;
	/** Its name, said to a screen reader and shown when pointed at; never written on the picker. */
	label: string;
	/** A sign: one path about the origin, within ten units of it, stroked with a round pen (as glyphs.ts draws them). */
	icon: string;
	/** What else it is found by, in lower case. */
	keywords: readonly string[];
	/** Only in Creative: a tool or a vehicle, which outside it is had from its own screen. */
	creative?: boolean;
	/** For an item of kind "other": what picking it does. */
	pick?: () => void;
	/** A picture of it, as an image's address, where it has one (the sea's life, say): drawn in place of the sign. */
	picture?: () => string;
}

const ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

/** The tabs, in order, each with its sign: a bolt, a leaf, a brick wall, a wrench, a boat. */
export const TABS: readonly { id: Tab; label: string; icon: string }[] = [
	{ id: "construction", label: "Construction", icon: "M-9.5-7.5H9.5V7.5H-9.5ZM-9.5-2.5H9.5M-9.5 2.5H9.5M-3-7.5V-2.5M5-7.5V-2.5M1-2.5V2.5M-6-2.5V2.5M-3 2.5V7.5M5 2.5V7.5" },
	{ id: "electrical", label: "Electrical", icon: "M2-9.5L-6 1.5H-.5L-2 9.5L6-1.5H.5Z" },
	{ id: "natural", label: "Natural", icon: "M-8 8Q-8-6 8-8Q8 6-6 6.5M-8 8L2-2" },
	{ id: "tool", label: "Tools", icon: "M-8.5 8.5L1-1M1-1Q-1-6 3.5-8.5L5-7L2.5-3.5L4 -2L7.5-4.5L8.8-3Q6.5 1.5 1.5-.5" },
	{ id: "vehicle", label: "Vehicles", icon: "M-9.8 1.6L-6.6 6.8H6.6L9.8 1.6ZM-3.6 1.6V-4.6H3.6V1.6M0-4.6V-9M-1.2-1.6H1.2" },
];
export const TAB_IDS: readonly Tab[] = TABS.map((tab) => tab.id);

/** Signs for things with no picture of their own: the tools and the vehicles, and a plain one. */
export const ICONS = {
	plain: "M0-8.5L8.5 0L0 8.5L-8.5 0ZM0-3V3M-3 0H3",
	boat: "M-9.8 1.6L-6.6 6.8H6.6L9.8 1.6ZM-3.6 1.6V-4.6H3.6V1.6",
	sail: "M-9.5 4L-6.5 8H6.5L9.5 4ZM0 4V-9.5L7 2H0M-1.5-7L-7 2H-1.5",
	fast: "M-9.8 2L-7 6.5H7.5L9.8 2ZM-5 2L-1.5-3H4.5L6 2M-8.5-1.5H-4.5M-9.5-4.5H-2.5",
	jetski: "M-9.5 5Q-4 8.5 8.5 5L9.5 2H-3L-6.5 0ZM-1 2L1.5-4.5H4.5M2.5-6.5H6.5",
	sub: "M-9 1Q-9-4 -3-4H5Q9.5-4 9.5 1Q9.5 5 5 5H-3Q-9 5-9 1ZM-1-4V-8H3.5V-4M-9 1H-10M6 0.5a1.2 1.2 0 1 0 0.1 0",
	plane: "M-9.5 0H9.5M-1-.2L-4.5-7.5H-2L3.5-.2M-1 .2L-4.5 7.5H-2L3.5.2M-9.5 0L-8.5-4H-7L-6.5 0M6.5 0Q9.5 0 9.5 1.5",
	blimp: "M-9 -1.5Q-9-7 0-7Q9-7 9-1.5Q9 4 0 4Q-9 4-9-1.5ZM-9-1.5L-10.5-5M-9-1.5L-10.5 2M-2.5 4V6.5H3V4",
	hover: "M-9.5 4.5Q-9.5 7.5-6 7.5H6Q9.5 7.5 9.5 4.5ZM-8 4.5V0H6L8 4.5M-4 0V-4H3V0M4.5-4V-8.5M2-8.5H7",
	knife: "M-8.8 7.2L-4.6 3M-7.2 8.8L-3 4.6M-8.8 7.2L-7.2 8.8M-6.2 1L-1 6.2M-4.4 2.8L5.5-9L8.6-5.6Q6.5 2-2.8 4.4",
	spear: "M-8 8L8-8M8-8L2.5-7M8-8L7-2.5M-5 2.5L-2.5 5",
	net: `${ring(2.5, -2.5, 5.5)}M-8 8L-1.4 1.4M.5-7.6L7.6-.5M-2.4-4.6L4.6 2.4M4.6-7.4L-2.4-.4M7.4-4.6L.4 2.4`,
	telescope: "M-9.5 4.5L-8.3 6.6L-5.2 4.8L-6.4 2.7ZM-6.4 2.7L-4.4 6.2L.5 3.4L-1.5-.1ZM-1.5-.1L1.2 4.6L7.3 1L4.6-3.7ZM4.6-3.7L7.6 1.5L9.8.2L6.8-5Z",
	torch: "M-2.6 0H2.6L1.2 9H-1.2ZM0-9.5Q6-3.5 2.8 0M0-9.5Q-6-3.5-2.8 0M0-4.5Q1.9-2.4 .8 0",
	lamp: "M-3.6-2H3.6L4.8 8H-4.8ZM-2.6-2V-4.6H2.6V-2M-2-4.6Q-2-9.5 0-9.5Q2-9.5 2-4.6M0 5.6Q2.3 3.4 0 .8Q-2.3 3.4 0 5.6Z",
	crane: "M-5.5 8.5V-6.5L7-3.5M-5.5-1L.6-5M7-3.5V2.5M7 2.5Q4.5 2.5 4.5 5Q4.5 7.2 7 7.2M-8.5 8.5H-2.5",
	glass: "M-7.5-9.5H7.5V9.5H-7.5ZM-3.5 4L3.5-3M-.5 6.5L5.5.5",
	plant: "M0 9V-1M0-1Q-7-1-7-8Q0-8 0-1ZM0 2Q6 2 6-4Q0-4 0 2ZM-5 9H5",
	sea: "M-9.5-3Q-4.8-6.6 0-3T9.5-3M-9.5 3Q-4.8-.6 0 3T9.5 3",
} as const;

/** Each part's tab where its group would not put it, and a sign; the rest go by their group (build and fit: Construction; live: Electrical). */
const PART_TAB: Partial<Record<string, Tab>> = {
	lamp: "electrical",
	tank: "construction",
	planter: "natural",
	mussel: "natural",
	kelp: "natural",
	pen: "natural",
	bed: "natural",
	palm: "natural",
	flowers: "natural",
	herbs: "natural",
	vines: "natural",
	crane: "tool",
	workbench: "tool",
	beacon: "electrical",
	fueltank: "construction",
};
/** What else a part is found by: what it is made of, what it does, what it is called elsewhere. */
const PART_WORDS: Partial<Record<string, string>> = {
	floor: "deck boards platform grating concrete tiles",
	wall: "boards shingles render corrugated cladding",
	window: "glass sash shutters",
	door: "entrance way in",
	rail: "railing fence balustrade",
	roof: "tile slate thatch solar",
	stair: "steps stairs up",
	float: "pontoon foam drums caisson buoyancy",
	ballast: "concrete weight keel",
	leg: "pile pillar steel stilt",
	hull: "steel plate porthole underwater",
	glass: "acrylic aquarium underwater window see-through",
	lock: "airlock pressure door underwater",
	post: "column pillar",
	lamp: "light lantern street",
	awning: "canvas shade",
	bunk: "bed sleep berth",
	table: "chairs dining",
	planter: "garden soil herbs greens plant",
	solar: "power panel sun electric",
	wind: "power turbine electric",
	wave: "power energy electric",
	battery: "power store electric bank",
	desal: "water fresh membrane reverse osmosis",
	tank: "water store rain",
	bed: "hydroponic lettuce food plant",
	mussel: "shellfish food rope line",
	kelp: "seaweed food line",
	dock: "drone builder",
	pen: "fish farm net",
	workbench: "make craft vice",
	fueltank: "fuel diesel pump",
	cleat: "mooring berth rope",
	stall: "shop trade market",
	mast: "radio aerial antenna",
	beacon: "lighthouse lantern",
	cot: "sick bay medical bed",
	desk: "school",
	labbench: "lab research science microscope",
	dredge: "mining ore seabed",
	crane: "jib winch lift hoist",
	pane: "glass window clear see-through glazing",
	glassblock: "glass brick clear see-through",
	glassfloor: "glass clear see-through",
	ladder: "climb up rungs",
	gate: "rail fence door",
	bench: "seat sit",
	palm: "tree plant pot coconut",
	flowers: "plant geranium marigold lavender bloom",
	herbs: "plant basil mint thyme pots",
	vines: "plant ivy bougainvillea hanging creeper",
	pump: "drain water bilge sump dry room electric",
};
const SEA_TAB: Partial<Record<string, Tab>> = { kelp: "natural", habitat: "natural", coral: "natural", rig: "electrical" };
const SEA_WORDS: Partial<Record<string, string>> = { kelp: "seaweed farm seabed", habitat: "fish reef seabed", rig: "oil seabed", foundation: "seabed base", coral: "reef seabed nursery", anchor: "mooring seabed" };
const VESSEL_ICON: Partial<Record<string, string>> = { dinghy: ICONS.sail, speedboat: ICONS.fast, jetski: ICONS.jetski, sub: ICONS.sub, plane: ICONS.plane, mbr2: ICONS.plane, be12: ICONS.plane, be200: ICONS.plane, lun: ICONS.plane, blimp: ICONS.blimp, v6: ICONS.blimp, hover: ICONS.hover, srn6: ICONS.hover };
const VESSEL_WORDS = (id: VesselId): string => {
	const spec = VESSELS[id];
	return ["boat", spec.flies ? "aircraft plane fly" : "", spec.floats ? "airship fly" : "", spec.dives ? "submarine dive" : "", spec.hovers ? "hovercraft" : "", spec.sails ? "sail" : ""].join(" ");
};
const words = (...from: (string | undefined)[]) => [...new Set(from.join(" ").toLowerCase().split(/[\s,·]+/).filter(Boolean))];

const items: CatalogItem[] = [];
let version = 0;

/** Adds an item, or puts it in place of one with the same id. Returns it as kept. */
export const register = (item: Omit<CatalogItem, "id" | "keywords"> & { id?: string; keywords?: readonly string[] }): CatalogItem => {
	const kept: CatalogItem = { ...item, id: item.id ?? `${item.kind}:${item.ref}`, keywords: words(...(item.keywords ?? [])) };
	const at = items.findIndex((one) => one.id === kept.id);
	if (at >= 0) items[at] = kept;
	else items.push(kept);
	version++;
	return kept;
};
/** Takes an item out by id. */
export const unregister = (id: string) => {
	const at = items.findIndex((one) => one.id === id);
	if (at >= 0) {
		items.splice(at, 1);
		version++;
	}
};
/** Goes up each time something is added or taken out. */
export const catalogVersion = () => version;
export const catalog = (): readonly CatalogItem[] => items;
export const itemOf = (id: string) => items.find((one) => one.id === id);
/** A tab's items in the order they came. Outside Creative the Creative-only ones are left out. */
export const inTab = (tab: Tab, creative = true, from: readonly CatalogItem[] = items) => from.filter((one) => one.tab === tab && (creative || !one.creative));

/**
 * How well an item answers what was typed: 0 is not at all. Every word typed must be found, at the start of a word of
 * its name (best), at the start of one it is found by, or anywhere in either.
 */
export const score = (item: CatalogItem, query: string) => {
	const typed = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
	if (!typed.length) return 0;
	const name = item.label.toLowerCase();
	const named = words(name);
	let total = 0;
	for (const word of typed) {
		const best = name.startsWith(word) ? 8 : named.some((one) => one.startsWith(word)) ? 6 : item.keywords.some((one) => one.startsWith(word)) ? 4 : name.includes(word) || item.keywords.some((one) => one.includes(word)) ? 1 : 0;
		if (!best) return 0;
		total += best;
	}
	return total;
};
/** What answers a search, across every tab, best first and in the catalog's order between equals. */
export const search = (query: string, from: readonly CatalogItem[] = items, creative = true) =>
	from
		.filter((one) => creative || !one.creative)
		.map((one, n) => ({ one, n, s: score(one, query) }))
		.filter((hit) => hit.s > 0)
		.sort((a, b) => b.s - a.s || a.n - b.n)
		.map((hit) => hit.one);

// ── What the game has to begin with ──────────────────────────────────────────────────────────────────────────────
for (const part of PARTS) {
	const tab = PART_TAB[part.id] ?? (part.group === "live" ? "electrical" : "construction");
	const glassy = ["pane", "glassblock", "glassfloor", "glass", "window"].includes(part.id);
	register({ kind: "part", ref: part.id, tab, label: part.label, icon: glassy ? ICONS.glass : tab === "natural" ? ICONS.plant : (TABS.find((one) => one.id === tab)?.icon ?? ICONS.plain), keywords: [PART_WORDS[part.id] ?? "", "styles" in part ? part.styles.join(" ") : ""] });
}
for (const build of SEABED) {
	const tab = SEA_TAB[build.id] ?? "construction";
	register({ kind: "sea", ref: build.id, tab, label: build.label, icon: tab === "natural" ? ICONS.plant : ICONS.sea, keywords: [SEA_WORDS[build.id] ?? "", "underwater"] });
}
for (const id of TOOL_IDS) register({ kind: "tool", ref: id, tab: "tool", label: nodeOf(id)?.name ?? id, icon: ICONS[id], keywords: [id, "tool hand", nodeOf(id)?.gives[0] ?? ""], creative: true });
for (const id of Object.keys(VESSELS) as VesselId[]) register({ kind: "vessel", ref: id, tab: "vehicle", label: VESSELS[id].name, icon: VESSEL_ICON[id] ?? ICONS.boat, keywords: [id, VESSEL_WORDS(id)], creative: true });
