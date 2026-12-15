/**
 * The chart, the tech tree and the kit, as the game is to hand them over. Each is asked for through here, so a game
 * that does not have one yet simply has no map, no tree, no kit. With `?fake` in the address a small stand-in answers
 * instead, for building and looking at the interface before the real thing lands.
 */
import type { Game } from "../game/game";

export interface Chart {
	/** The world is the square from −half to +half, in metres. */
	half: number;
	/** Land height, or null for sea. */
	height(x: number, z: number): number | null;
	depth(x: number, z: number): number;
	me: { x: number; z: number; heading: number; where: "deck" | "water" | "under" | "land" | "boat" };
	town: { x: number; z: number; radius: number };
	bases: { x: number; z: number; name: string; active: boolean }[];
	sites: { n: number; x: number; z: number; taken: boolean; good: string }[];
	/** `told` marks a place heard of: it shows whether or not the water there has been seen. */
	marks: { kind: "wreck" | "camp" | "find" | "shoal" | "pod" | "shark" | "fire" | "tug" | "note" | "village" | "mission"; x: number; z: number; label: string; told?: boolean }[];
	seen(x: number, z: number): boolean;
	/** Every sea of the world (biomes.ts): where its middle is, whether it has been found, and how far off it is. Only those found are drawn; the rest lie under the fog. */
	seas?: { id: string; label: string; kind: string; x: number; z: number; known: boolean; here: boolean; far: number; landmark: string; found: string }[];
	/** Whether land, or water too near it for a pontoon, lies at a point: any sea's. */
	land?(x: number, z: number): boolean;
}

export interface TechNode {
	id: string;
	name: string;
	branch: string;
	tier: number;
	needs: string[];
	/** The tier the base must have reached for it to open. */
	at: number;
	cost: string;
	can: boolean;
	why: string;
	state: "locked" | "open" | "owned";
	gives: string[];
	/** What it costs thing by thing, and how much of each is to hand (carried and stowed): left out by an older game. */
	bill?: { id: string; label: string; need: number; have: number }[];
	/** Left over from the town's research: always false or left out, as everything is taught at the workbench. */
	town?: boolean;
}
export interface Tech {
	branches: string[];
	nodes: TechNode[];
}

export interface Kit {
	worn: { slot: string; id: string | null; name: string; does: string; options?: { id: string; name: string }[] }[];
	tools: { id: string; name: string; held: boolean; left: number; does: string }[];
	fittings: { id: string; name: string; fitted: boolean; does: string }[];
	/** Gear that is owned and not worn. */
	spare?: { id: string; name: string; slot: string; does: string }[];
}

export interface Journal {
	found: { id: string; title: string; text: string; where: string }[];
	total: number;
	/** Where things are found, place by place and habitat by habitat: which entries of each are in, of how many, and where to look for the rest. */
	groups?: { id: string; label: string; look: string; found: string[]; of: number }[];
	/** Which entries are missions in hand (by mission id, the entry's being `mission:<id>`), and the one the goal line follows. */
	missions?: { active: string[]; tracked: string | null };
}

type Extra = Partial<{
	journal(): Journal;
	missions: { track(id: string | null, steer?: boolean): boolean };
	chart(): Chart;
	tech(): Tech;
	learn(id: string): boolean;
	kit(): Kit;
	wearItem(id: string, on: boolean): void;
	holdTool(id: string | null): void;
}>;

export const FAKE = new URLSearchParams(location.search).has("fake");

const noise = (x: number, z: number) => Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.017 - 0.4) + 0.5 * Math.sin(x * 0.053 - z * 0.047) + 0.25 * Math.cos(x * 0.11 + z * 0.09);
const land = (x: number, z: number) => {
	const island = (cx: number, cz: number, r: number) => 1 - Math.hypot(x - cx, z - cz) / r;
	return Math.max(island(-70, -40, 90), island(110, 80, 55), island(40, -150, 40)) * 9 + noise(x, z) * 2.2;
};

const fakeChart = (game: Game): Chart => {
	const focus = game.focus();
	return {
		half: 260,
		height: (x, z) => (land(x, z) > 0 ? land(x, z) : null),
		depth: (x, z) => Math.max(0.4, -land(x, z) * 1.6),
		me: { x: focus.x + 6, z: focus.z + 4, heading: (performance.now() / 4000) % (Math.PI * 2), where: "deck" },
		town: { x: focus.x, z: focus.z, radius: focus.radius },
		bases: [
			{ x: focus.x, z: focus.z, name: "Home", active: true },
			{ x: -150, z: 120, name: "North Reach", active: false },
		],
		sites: [
			{ n: 1, x: 150, z: -90, taken: false, good: "Fish" },
			{ n: 2, x: -180, z: -150, taken: false, good: "Ore" },
			{ n: 3, x: 30, z: 190, taken: false, good: "Soil" },
		],
		marks: [
			{ kind: "wreck", x: 20, z: -60, label: "The supply barge" },
			{ kind: "camp", x: -60, z: -30, label: "Beach camp" },
			{ kind: "fire", x: -52, z: -22, label: "Torch" },
			{ kind: "find", x: -90, z: -70, label: "Fruit" },
			{ kind: "shoal", x: 90, z: 10, label: "Shoal" },
			{ kind: "pod", x: 60, z: 120, label: "Dolphins" },
			{ kind: "shark", x: 130, z: -20, label: "Shark" },
			{ kind: "tug", x: focus.x + 14, z: focus.z - 6, label: "Tug 1" },
			{ kind: "note", x: 110, z: 80, label: "Fresh water" },
		],
		seen: (x, z) => Math.hypot(x - focus.x, z - focus.z) < 190 + noise(x * 2, z * 2) * 30 || Math.hypot(x + 150, z - 120) < 70,
	};
};

const owned = new Set(["knife", "sling"]);
let held: string | null = "knife";
const wornNow: Record<string, string | null> = { Head: null, Body: "hide", Hands: null, Feet: "fins" };
const fakeTech = (): Tech => {
	const raw: [string, string, string, number, string[], number, string, string[]][] = [
		["knife", "Shell Knife", "Tools", 0, [], 1, "2 Shell", ["Cuts kelp and rope"]],
		["spear", "Spear", "Tools", 1, ["knife"], 3, "2 Driftwood · 1 Stone", ["A counter wounds a shark"]],
		["torch", "Torch", "Tools", 1, ["knife"], 2, "1 Driftwood · 1 Seagrass", ["Keeps the island safe at night", "Burns out in 90 s"]],
		["harpoon", "Harpoon", "Tools", 2, ["spear"], 8, "3 Scrap · 2 Rope", ["Reaches 6 m under water"]],
		["sling", "Sling Bag", "Body", 0, [], 1, "2 Seagrass", ["Bag +4"]],
		["hide", "Hide Vest", "Body", 1, ["sling"], 4, "3 Seagrass · 1 Shell", ["Armour 1: one bite costs no life"]],
		["fins", "Fins", "Body", 1, ["sling"], 5, "2 Scrap", ["Swims a third faster"]],
		["plate", "Scrap Plate", "Body", 2, ["hide"], 12, "6 Scrap", ["Armour 2"]],
		["bench", "Workbench", "Camp", 0, [], 2, "4 Driftwood", ["Where things are learned and made"]],
		["bed", "Bedroll", "Camp", 1, ["bench"], 3, "3 Seagrass", ["Sleep through to morning"]],
		["still", "Water Still", "Camp", 2, ["bench", "torch"], 9, "2 Scrap · 2 Shell", ["Hunger falls slower"]],
		["lamp", "Tug Lamp", "Boat", 0, [], 6, "2 Scrap · 1 Pearl", ["Sharks keep off the tug at night"]],
		["ram", "Bow Plate", "Boat", 1, ["lamp"], 14, "8 Scrap", ["The tug shrugs off a bump"]],
	];
	const nodes = raw.map(([id, name, branch, tier, needs, at, cost, gives]): TechNode => {
		const have = owned.has(id);
		const ready = needs.every((need) => owned.has(need));
		const can = !have && ready && at <= 4;
		return { id, name, branch, tier, needs, at, cost, can, why: have ? "" : !ready ? `Needs ${needs.filter((need) => !owned.has(need)).join(", ")}` : at > 4 ? "At Nation" : "", state: have ? "owned" : ready ? "open" : "locked", gives };
	});
	return { branches: ["Tools", "Body", "Camp", "Boat"], nodes };
};
const fakeKit = (): Kit => ({
	worn: Object.entries(wornNow).map(([slot, id]) => ({ slot, id, name: id === "hide" ? "Hide Vest" : id === "fins" ? "Fins" : "", does: id === "hide" ? "Armour 1" : id === "fins" ? "Swims a third faster" : "", options: slot === "Head" ? [{ id: "hat", name: "Reed Hat" }] : [] })),
	tools: [
		{ id: "knife", name: "Shell Knife", held: held === "knife", left: 0.8, does: "Cuts kelp and rope" },
		{ id: "torch", name: "Torch", held: held === "torch", left: 0.35, does: "Keeps sharks and the dark off" },
	],
	fittings: [
		{ id: "lamp", name: "Tug Lamp", fitted: true, does: "Sharks keep off the tug at night" },
		{ id: "ram", name: "Bow Plate", fitted: false, does: "The tug shrugs off a bump" },
	],
});

export const chartOf = (game: Game | null): Chart | null => {
	if (!game) return null;
	const real = (game as Game & Extra).chart;
	return typeof real === "function" ? real.call(game) : FAKE ? fakeChart(game) : null;
};

export const techOf = (game: Game | null): (Tech & { learn(id: string): boolean }) | null => {
	if (!game) return null;
	const extra = game as Game & Extra;
	if (typeof extra.tech === "function") return { ...extra.tech(), learn: (id) => extra.learn?.(id) ?? false };
	if (!FAKE) return null;
	return {
		...fakeTech(),
		learn: (id) => {
			owned.add(id);
			return true;
		},
	};
};

export const kitOf = (game: Game | null): (Kit & { wearItem(id: string, on: boolean): void; holdTool(id: string | null): void }) | null => {
	if (!game) return null;
	const extra = game as Game & Extra;
	if (typeof extra.kit === "function") return { ...extra.kit(), wearItem: (id, on) => extra.wearItem?.(id, on), holdTool: (id) => extra.holdTool?.(id) };
	if (!FAKE) return null;
	return {
		...fakeKit(),
		wearItem: (id, on) => {
			if (!on) for (const slot of Object.keys(wornNow)) if (wornNow[slot] === id) wornNow[slot] = null;
			if (on && id === "hat") wornNow.Head = "hat";
		},
		holdTool: (id) => {
			held = id;
		},
	};
};

export const journalOf = (game: Game | null): Journal | null => {
	if (!game) return null;
	const real = (game as Game & Extra).journal;
	if (typeof real === "function") return real.call(game);
	return FAKE
		? {
				found: [
					{ id: "a", title: "The barge's manifest", text: "Forty decks, six pods, one crane. Signed for at the yard by O. Quay. Not signed for at the other end.", where: "The wreck" },
					{ id: "b", title: "A child's drawing", text: "A town on the water, with a flag on every roof. Someone has written a name under it and rubbed it out.", where: "Beach camp" },
				],
				total: 24,
			}
		: null;
};

/** Whether the game has each of these to show: the words that open them are hidden until it does. */
export const has = (game: Game | null) => ({ chart: chartOf(game) !== null, tech: techOf(game) !== null, kit: kitOf(game) !== null });
