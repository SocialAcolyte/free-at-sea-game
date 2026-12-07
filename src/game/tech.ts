/**
 * What the player can learn to make, and what the town can research. The player's tree is learned at the workbench
 * on the home quay and paid for in what has been gathered: tools for the hand, gear to wear, fittings for a boat, the
 * boats themselves (the skiff is theirs from the start; the tug and the rest are learned), and the plans for each
 * thing the Supplier builds. The town's is paid in credits and takes time.
 * Nothing here draws or keeps time: the game reads these tables.
 */
import { DRONES, KNACKS, SQUID } from "./drones";
import { ENERGY, FUELS, RANGE_M, rangeText, STILL } from "./fuel";
import { TELESCOPE } from "./telescope";
import { opensAt } from "./tiers";
import type { Bill, ItemId } from "./survive";
import { METRE, shown } from "./world";

export type Branch = "Water" | "Land" | "Boat" | "Building" | "People";
export const BRANCHES: readonly Branch[] = ["Water", "Land", "Boat", "Building", "People"];

/** What a node is once it is learned: something held, something worn, something on the tug, a plan the Supplier builds from, or a knack. */
export type NodeKind = "tool" | "gear" | "fitting" | "build" | "knack";

export interface TechNode {
	id: string;
	name: string;
	branch: Branch;
	tier: number;
	needs: readonly string[];
	/** The tier the base must have reached for it to open (tiers.ts). */
	at: number;
	bill: Bill;
	kind: NodeKind;
	/** What it does, as short lines. */
	gives: readonly string[];
	/** A build that belongs to one climate: the node is left out anywhere else. */
	only?: string;
	/** For gear: the slot it is worn in. */
	slot?: "face" | "feet" | "back" | "body" | "chest" | "head" | "legs";
}

const node = (id: string, name: string, branch: Branch, tier: number, needs: string[], at: number, bill: [ItemId, number][], kind: NodeKind, gives: string[], more: Partial<TechNode> = {}): TechNode => ({ id, name, branch, tier, needs, at, bill, kind, gives, ...more });

/**
 * Lights, against a Colonist's night of 130 seconds after 50 of dusk (`world.ts`: `DAY_PARTS`). A torch is a third of a
 * night and gutters through its last quarter; a fire is laid for a minute and must be fed, half a minute a log; a lamp
 * sees out the whole night on one fill and does not gutter. Distances are world units (a person is 0.14 tall): a torch
 * holds the Gaunts four body-lengths off, near enough to see their eyes. `keeps` is that distance; `low` is the share of
 * it left as the light dies.
 */
export const TORCH = { burns: 50, keeps: 0.6, gutter: 0.25, low: 0.5 } as const;
export const LAMP = { burns: 160, keeps: 0.95, fades: 10, low: 0.6 } as const;
export const FIRE = { burns: 60, log: 30, most: 180, keeps: 1.2, wood: 3, fades: 15, low: 0.5 } as const;
export const BOW_LAMP = { keeps: 1.6 } as const;
/** How far gone a torch with `seconds` left is: 0 while it burns well, rising to 1 through its last quarter. */
export const guttering = (seconds: number) => Math.max(0, Math.min(1, 1 - seconds / (TORCH.burns * TORCH.gutter)));
/** How far a torch with `seconds` left keeps the Gaunts off at moment `t`: steady, then shrinking and flickering to `low` of it, then nothing. */
export const torchReach = (seconds: number, t = 0) => {
	if (seconds <= 0) return 0;
	const g = guttering(seconds);
	if (g <= 0) return TORCH.keeps;
	const flicker = 0.5 * (Math.sin(t * 17) + Math.sin(t * 7.3 + 1));
	return TORCH.keeps * Math.max(TORCH.low * 0.85, 1 - (1 - TORCH.low) * g + 0.14 * g * flicker);
};
/** A lamp dims over its last seconds, without the flicker; a fire sinks as it burns down. */
export const lampReach = (seconds: number) => (seconds <= 0 ? 0 : LAMP.keeps * (seconds >= LAMP.fades ? 1 : LAMP.low + ((1 - LAMP.low) * seconds) / LAMP.fades));
export const fireReach = (seconds: number) => (seconds <= 0 ? 0 : FIRE.keeps * (seconds >= FIRE.fades ? 1 : FIRE.low + ((1 - FIRE.low) * seconds) / FIRE.fades));
/** Breath a mask and a bottle add, the share fins add to a swimmer's pace and boots to a walker's, and how much slower a suit lets the cold in. */
export const GEAR = { mask: 8, tank: 25, fins: 0.25, boots: 0.2, suit: 3, belt: 0.5 } as const;
/** Blows each piece of armour takes before it is spent. */
export const ARMOUR: Record<string, number> = { vest: 2, helmet: 1, greaves: 1 };
/** How much more a meal feeds once there is a smoking rack. */
export const SMOKED = 1.5;

const plans = (id: string, name: string, branch: Branch, tier: number, needs: string[], bill: [ItemId, number][], gives: string, more: Partial<TechNode> = {}) => node(id, name, branch, tier, needs, opensAt(id), bill, "build", [gives, "The Supplier builds it from here on"], more);

/** The colonist's tree. A build's node carries the build's own id, so the Supplier's list and the tree agree. */
export const TREE: readonly TechNode[] = [
	// ── Water ──
	node("knife", "Shell knife", "Water", 1, [], 0, [["shell", 2], ["wood", 1]], "tool", ["Cuts kelp in a third of the time, and one more comes up", "Opens oysters faster", "A shark turns after two good blows, not three"]),
	node("net", "Hand net", "Water", 2, ["knife"], 0, [["kelp", 3], ["wood", 1]], "tool", ["Two fish a throw from a shoal", "Three when the shoal is bunched"]),
	node("mask", "Shell-glass mask", "Water", 2, ["knife"], 0, [["shell", 3], ["kelp", 1]], "gear", [`${GEAR.mask} seconds more breath`], { slot: "face" }),
	node("spear", "Fish spear", "Water", 2, ["knife"], 0, [["wood", 2], ["scrap", 1], ["kelp", 1]], "tool", ["Takes fish from a shoal with no wait", "One good thrust wounds a shark: it stays away three times as long"]),
	node("fins", "Drum-plate fins", "Water", 3, ["mask"], 0, [["scrap", 3], ["kelp", 2]], "gear", ["Swim a quarter faster"], { slot: "feet" }),
	node("vest", "Plate vest", "Water", 3, ["spear"], 0, [["scrap", 4], ["kelp", 2]], "gear", ["Takes two bites before it is spent", "A bite it takes costs no life"], { slot: "chest" }),
	node("wetsuit", "Kelp-cloth suit", "Water", 3, ["mask"], 1, [["kelp", 6], ["scrap", 1]], "gear", ["Cold water takes three times as long to chill you", "Breath runs a tenth slower"], { slot: "body" }),
	node("horn", "Conch horn", "Water", 3, ["net"], 1, [["shell", 4], ["pearl", 1]], "knack", ["Blow it in the water and the pod comes", "Once every two minutes"]),
	node("tank", "Air bottle", "Water", 4, ["fins"], 1, [["scrap", 4], ["kelp", 2], ["pearl", 1]], "gear", [`${GEAR.tank} seconds more breath`], { slot: "back" }),
	node("belt", "Weight belt", "Water", 4, ["fins"], 1, [["stone", 3], ["kelp", 2]], "knack", ["Go down half as fast again", "No drifting up when you stop"]),
	node("trust", "The pod's trust", "Water", 4, ["horn"], 2, [["fish", 6]], "knack", ["A fin tows you a third faster", "Near the pod your breath comes back under water"]),
	node("telescope", "Telescope", "Water", 1, [], 0, [["scrap", 2], ["shell", 1], ["wood", 1]], "tool", ["Raised to the eye, it names what is at the middle of its round", `Animals at the surface are entered in the Field Guide from ${shown(TELESCOPE.reach)} m off, not 25`, `From ${TELESCOPE.least} to ${TELESCOPE.most} times larger`]),
	// ── Land ──
	node("torch", "Torch", "Land", 1, [], 0, [["wood", 1], ["kelp", 1]], "tool", [`Burns ${TORCH.burns} seconds once lit`, `The Gaunts keep ${shown(TORCH.keeps)} m off its light`, "It gutters before it dies: they press in", "Burnt out, it is gone: make another"]),
	node("fire", "Fire ring", "Land", 2, ["torch"], 0, [["stone", 2]], "knack", [`Lay a campfire ashore for ${FIRE.wood} driftwood`, `It burns ${FIRE.burns} seconds; each log adds ${FIRE.log}`, `The Gaunts keep ${shown(FIRE.keeps)} m off, and it warms you`]),
	node("boots", "Rope sandals", "Land", 2, ["torch"], 0, [["kelp", 3], ["wood", 1]], "gear", ["Walk and run a fifth faster on land and deck"], { slot: "feet" }),
	node("smoke", "Smoking rack", "Land", 3, ["fire"], 0, [["wood", 3], ["stone", 2]], "knack", ["Every meal feeds half as much again"]),
	node("cache", "Beach cache", "Land", 3, ["fire"], 0, [["wood", 4], ["stone", 2]], "knack", ["Stow the bag at a burning campfire", "What is stowed is never lost with a life"]),
	node("helmet", "Drum-lid helmet", "Land", 3, ["fire"], 1, [["scrap", 3], ["kelp", 1]], "gear", ["Takes one blow before it is spent"], { slot: "head" }),
	node("lamp", "Oil lamp", "Land", 3, ["fire"], 1, [["scrap", 2], ["shell", 1], ["fish", 2]], "tool", [`Burns ${LAMP.burns} seconds on a fill`, `The Gaunts keep ${shown(LAMP.keeps)} m off, steady to the last`, "One fish fills it again"]),
	node("greaves", "Shin plates", "Land", 4, ["helmet"], 1, [["scrap", 3], ["kelp", 2]], "gear", ["Take one blow before they are spent"], { slot: "legs" }),
	// ── Boat ──
	node("locker", "Deck locker", "Boat", 1, [], 0, [["wood", 3], ["scrap", 1]], "fitting", ["Stow the bag aboard your boat", "It is the same store as the quay's"]),
	node("tug", "Harbour tug", "Boat", 2, ["locker"], 0, [["scrap", 5], ["wood", 4]], "fitting", ["Takes a platform in tow, and carries the trawl and the crane", `${ENERGY.tug.about}: ${rangeText(RANGE_M.tug / METRE)} at the cruise`, "Fill her at the quay, or from a jerrycan"]),
	node("still", "Fuel still", "Boat", 3, ["tug"], 0, [["scrap", 3], ["stone", 2]], "knack", [`At the quay: ${STILL.kelp} kelp and ${STILL.fish} fish make ${STILL.litres} L of bio-fuel`, `Bio-fuel takes a boat ${Math.round(FUELS.bio.energy * 100)}% as far as oil`]),
	node("boatNet", "Trawl net", "Boat", 3, ["tug"], 0, [["kelp", 6], ["wood", 2]], "fitting", ["Shoot it at the tug's helm and drag it through a shoal", "A fish every second and a half, into the locker", "The tug is a sixth slower with it out"]),
	node("boatLamp", "Bow lamp", "Boat", 2, ["locker"], 0, [["scrap", 2], ["shell", 1], ["fish", 1]], "fitting", [`Beached at night, the Gaunts keep ${shown(BOW_LAMP.keeps)} m off your boat`]),
	node("boatArm", "Crane arm", "Boat", 4, ["boatNet"], 1, [["scrap", 5], ["wood", 2]], "fitting", ["Lifts what lies under or beside the tug into the locker", "Brings up the wreck's cargo, which no swimmer can", "A platform on the line seats from twice as far"]),
	node("engine", "Tuned engine", "Boat", 4, ["boatNet"], 1, [["scrap", 4], ["ore", 2]], "fitting", ["The tug is a fifth faster, and burns a fifth more"]),
	node("dinghy", "Sailboat", "Boat", 2, ["locker"], 0, [["wood", 4], ["kelp", 3]], "fitting", ["A small boat that sails on the wind: no engine, no noise, no fuel", "Y at the quay changes boat", "Fastest on a reach; head to wind she stops"]),
	node("jetski", "Jet ski", "Boat", 3, ["tug"], 1, [["scrap", 5], ["kelp", 2]], "fitting", ["Small, quick and the quickest to turn", `${ENERGY.jetski.about}: ${rangeText(RANGE_M.jetski / METRE)} at the cruise`, "Too light to tow"]),
	node("speedboat", "Speedboat", "Boat", 4, ["jetski"], 1, [["scrap", 6], ["wood", 2]], "fitting", ["Over twice the tug's speed: fast enough to fly off a storm's seas", `${ENERGY.speedboat.about}: ${rangeText(RANGE_M.speedboat / METRE)} at the cruise`, "Too light to tow"]),
	node("plane", "Seaplane", "Boat", 5, ["speedboat"], 2, [["scrap", 9], ["ore", 3], ["wood", 3]], "fitting", ["Gather speed, hold Space and she lifts off", "Space climbs, C dives; she comes down on the water, never on land", `${ENERGY.plane.about}: ${rangeText(RANGE_M.plane / METRE)} at the cruise`]),
	node("sub", "Mini-sub", "Boat", 5, ["engine"], 2, [["scrap", 8], ["ore", 3], ["pearl", 1]], "fitting", ["Down to the seabed: C dives, Space comes up", "F works the claw: what lies in front of it goes in the locker", `${ENERGY.sub.about}: charged at the quay`]),
	// ── Building ──
	plans("street", "Causeway plans", "Building", 1, [], [["wood", 2]], "Streets: decks beside one earn more"),
	plans("fish", "Fish pens", "Building", 1, [], [["kelp", 2], ["wood", 1]], "Pens: food, and a catch to collect"),
	plans("farm", "Deck farm", "Building", 2, ["fish"], [["wood", 2], ["fruit", 1]], "Farms: food each shift and a crop"),
	plans("grass", "Park", "Building", 2, ["street"], [["wood", 1], ["fruit", 1]], "Parks lift every household's mood"),
	plans("greenhouse", "Greenhouse", "Building", 3, ["farm"], [["scrap", 3], ["shell", 2]], "Food under glass, whatever the weather"),
	plans("market", "Market", "Building", 4, ["farm"], [["wood", 4], ["fruit", 2]], "Stalls round a square: trade income"),
	plans("tidal", "Tidal generator", "Building", 5, ["solar"], [["scrap", 5], ["ore", 2]], "Power from the swell, day and night"),
	plans("solar", "Solar plans", "Building", 2, ["street"], [["scrap", 3], ["shell", 2]], "Power for decks within three"),
	plans("kelp", "Kelp farm", "Building", 3, ["fish"], [["kelp", 4]], "Kelp from the seabed", { only: "north-swell" }),
	plans("lower", "Lower deck", "Building", 4, ["upper"], [["scrap", 5], ["shell", 3]], "A room of glass under a deck, down in the water"),
	plans("dome", "Glass dome", "Building", 5, ["lower"], [["scrap", 6], ["shell", 5]], "A dome of glass under the water, out beside the town"),
	plans("upper", "Upper deck", "Building", 3, ["solar"], [["scrap", 4], ["wood", 3]], "A second deck over the first"),
	plans("habitat", "Fish habitat", "Building", 3, ["farm"], [["stone", 3], ["shell", 2]], "A reef on the seabed that shelters fish"),
	plans("coral", "Coral nursery", "Building", 4, ["habitat"], [["shell", 4], ["stone", 2]], "Coral on the seabed lifts mood", { only: "lagoon" }),
	plans("mine", "Seabed mining", "Building", 4, ["upper"], [["ore", 4], ["scrap", 3]], "Digs ore into a heap"),
	plans("drones", "Drone pad", "Building", 4, ["solar"], [["scrap", 4], ["pearl", 1]], "Collects from farms, pens and mines"),
	plans("wind", "Wind turbine", "Building", 4, ["solar"], [["scrap", 4], ["wood", 2]], "Power, more in wind and storm", { only: "high-seas" }),
	// The builder drones (drones.ts): what a fleet learns.
	node("rovRack", "Drone racks", "Building", 2, [], 2, [["scrap", 3], ["wood", 2]], "knack", [`Each builder drone carries ${KNACKS.rack} parts a trip, not ${DRONES.carry}`]),
	node("rovLamps", "Drone floodlights", "Building", 3, ["rovRack"], 2, [["scrap", 3], ["shell", 2]], "knack", ["Brighter lamps on every builder drone", "Squid come half as often"]),
	node("rovThrust", "Tuned drone thrusters", "Building", 4, ["rovRack"], 2, [["scrap", 5], ["ore", 1]], "knack", [`Builder drones swim ${Math.round((KNACKS.thrust - 1) * 100)}% faster`]),
	node("rovShock", "Shock plates", "Building", 5, ["rovLamps"], 2, [["scrap", 5], ["pearl", 1]], "knack", [`A drone a squid takes hold of throws it off ${Math.round(SQUID.shock * 100)} times in 100`]),
	plans("foundation", "Foundations", "Building", 5, ["mine"], [["stone", 5], ["ore", 2]], "Piles to the seabed hold more decks than an anchor"),
	plans("factory", "Factory", "Building", 5, ["mine"], [["ore", 5], ["scrap", 4]], "Turns ore into goods"),
	plans("lighthouse", "Lighthouse", "Building", 6, ["factory"], [["stone", 5], ["shell", 3]], "Ports are paid more; waves take less", { only: "high-seas" }),
	plans("port", "Port", "Building", 6, ["factory"], [["scrap", 6], ["wood", 4]], "Another port: berths and a store"),
	plans("aquarium", "Aquarium", "Building", 7, ["port"], [["shell", 6], ["pearl", 2]], "Visitors pay to come", { only: "lagoon" }),
	plans("rig", "Oil rig", "Building", 7, ["port"], [["ore", 8], ["scrap", 6]], "Oil from under the seabed", { only: "north-swell" }),
	// ── People ──
	node("bunks", "Spare bunks", "People", 1, [], 0, [["wood", 3], ["kelp", 2]], "knack", ["Castaways call twice as soon when there is room"]),
	plans("comms", "Signal mast", "People", 2, ["bunks"], [["scrap", 3], ["shell", 1]], "Raises all income; warns of waves"),
	node("galley", "Galley", "People", 2, ["bunks"], 1, [["stone", 3], ["scrap", 2]], "knack", ["Hunger comes on a quarter slower"]),
	plans("school", "School", "People", 3, ["comms"], [["wood", 5], ["shell", 3]], "A service the town needs to grow"),
	plans("clinic", "Clinic", "People", 4, ["school"], [["kelp", 5], ["pearl", 1]], "A service; and a bed for you"),
	plans("base", "A second base", "People", 5, ["clinic"], [["scrap", 6], ["wood", 6]], "Found another quay on a surveyed site"),
	plans("station", "Research station", "People", 5, ["clinic"], [["scrap", 5], ["pearl", 2]], "Grant income; counts as scientists", { only: "north-swell" }),
	plans("lane", "Shipping lanes", "People", 6, ["base"], [["wood", 6], ["kelp", 6]], "Lanes carry food and power between bases"),
	plans("hall", "Town hall", "People", 6, ["clinic"], [["stone", 6], ["pearl", 2]], "Governs 250 residents a level"),
];

const BY_ID = new Map(TREE.map((n) => [n.id, n]));
export const nodeOf = (id: string) => BY_ID.get(id);
/** Whether something the Supplier sells has a plan in the tree: without the plan it is not sold. */
export const planned = (id: string) => BY_ID.get(id)?.kind === "build";
/** The tree as it stands in a climate. */
export const treeFor = (climate: string) => TREE.filter((n) => !n.only || n.only === climate);

/** The tools the hand can hold, in the order Q cycles them; and what is worn where. */
export const TOOL_IDS = ["knife", "spear", "net", "telescope", "torch", "lamp"] as const;
export type HeldId = (typeof TOOL_IDS)[number];
export const GEAR_IDS = ["mask", "fins", "boots", "tank", "wetsuit", "vest", "helmet", "greaves"] as const;
export const FITTING_IDS = ["locker", "boatNet", "boatLamp", "boatArm", "engine"] as const;
/** Things that are used up and made again at their node's price. */
export const SPENDS = new Set(["torch", "vest", "helmet", "greaves"]);

// ── The town's research ────────────────────────────────────────────────────────────────────────────────────────────

export type Field = "Industry" | "Harbour" | "Civic";
export const FIELDS: readonly Field[] = ["Industry", "Harbour", "Civic"];
export interface Research {
	id: string;
	name: string;
	branch: Field;
	tier: number;
	needs: readonly string[];
	/** The tier the base must have reached, credits, and seconds it takes. */
	at: number;
	cost: number;
	seconds: number;
	gives: readonly string[];
}
const study = (id: string, name: string, branch: Field, tier: number, needs: string[], at: number, cost: number, seconds: number, gives: string[]): Research => ({ id, name, branch, tier, needs, at, cost, seconds, gives });

/** What each piece of research changes, as numbers the game reads. */
export const RESEARCH_GIVES = { nets: 1.15, rotation: 1.25, seams: 1.2, yard: 0.75, bulk: 0.9, tugs: 1.25, drones: 0.6, pilots: 0.8, market: 0.03, clerks: 40, festival: 0.04, relief: 0.5 } as const;

export const RESEARCH: readonly Research[] = [
	study("nets", "Finer nets", "Industry", 1, [], 1, 60, 45, ["Fish pens land 15% more"]),
	study("rotation", "Crop rotation", "Industry", 1, [], 1, 50, 45, ["Crops ripen a quarter faster"]),
	study("seams", "Seam survey", "Industry", 2, ["nets"], 2, 140, 75, ["Mines dig a fifth more"]),
	study("drones", "Quick drones", "Industry", 2, ["rotation"], 2, 120, 60, ["Drone pads collect in 60% of the time"]),
	study("yard", "Yard cranes", "Harbour", 1, [], 1, 70, 45, ["Platforms are built in three quarters of the time"]),
	study("bulk", "Bulk orders", "Harbour", 2, ["yard"], 2, 150, 75, ["Platforms cost a tenth less"]),
	study("tugs", "Tug overhaul", "Harbour", 2, ["yard"], 2, 110, 60, ["The fleet's tugs are a quarter faster"]),
	study("pilots", "Harbour pilots", "Harbour", 3, ["bulk", "tugs"], 3, 260, 100, ["A jammed harbour slows the yard a fifth less"]),
	study("market", "Night market", "Civic", 1, [], 1, 60, 45, ["Every household a little happier"]),
	study("clerks", "Tax clerks", "Civic", 2, ["market"], 2, 130, 60, ["A tax change sinks in after 40 seconds, not 60"]),
	study("festival", "Founding day", "Civic", 2, ["market"], 2, 160, 75, ["Every household happier again"]),
	study("relief", "Relief fund", "Civic", 3, ["clerks", "festival"], 3, 280, 100, ["A broke town is lent twice as much, once a day"]),
];
export const researchOf = (id: string) => RESEARCH.find((r) => r.id === id);
