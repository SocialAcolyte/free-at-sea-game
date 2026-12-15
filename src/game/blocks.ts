/**
 * Free building: parts that snap together on a grid, set down one at a time anywhere a hand can reach: on a deck, out
 * over the water, down under it. A cell is 1.5 m square and a storey (3 m) high. It can hold a floor at its foot, a
 * wall on each of its four edges, and one thing filling it (a pontoon, a roof, a stair, a machine), so a room is
 * walls round the cells one walks in, not a ring of cells given up to being wall.
 *
 * Every part has what it really weighs and what it pushes aside when it is under the water, so the whole of what has
 * been built can be weighed against the sea (Archimedes: it floats if the sea it displaces weighs more than it does).
 *
 * Nothing here draws (kit.ts has the models). A cell is three whole numbers, x and z across the water and y up; cell
 * y = 0 has its foot at a deck's planks (`DECK_Y` over the water). Lengths are the game's units: one is 12 m.
 */
import { machineOf, markOf } from "./machines";
import type { ItemId } from "./props";

/** A cell's side across the water, in the game's units: 1.5 m. */
export const BLOCK = 0.125;
/** A cell's height, a storey: 3 m. */
export const RISE = 0.25;
/** A cell's volume in cubic metres. */
export const CELL_M3 = 6.75;
/** Sea water, kg to the cubic metre. */
export const SEA_DENSITY = 1025;
/** How high above the water's own level a deck's planks are: what stands on a deck starts here. */
export const DECK_Y = 0.36;
/** How near a wall's line stops somebody walking, and how near a ray must pass to strike it. */
const WALL_NEAR = 0.026;
/** Half the width of a doorway. */
const DOOR_HALF = 0.04;
/** Half the width of what stands in the way of a post or a lamp. */
const POST_HALF = 0.02;

/**
 * The parts. `slot` is where in a cell one goes: "floor" at its foot, "edge" along one side (turned to choose which),
 * "fill" in the middle of it, one to a cell. `kg` is what one weighs as built; `m3` is the water one pushes aside when
 * wholly under it (a pontoon is foam in a skin: nearly its whole cell; a wall only its own thickness). `seals` ones
 * keep the sea out of a room they close. `walk` is what one is to somebody on foot: "stand" is stood on, "stop" is in
 * the way, "door" is walked through in its middle, "stair" is climbed, "none" is not there at all.
 * The life-support figures are a day's, for one, from docs/sea-facts.md.
 */
/** The finishes walls, windows and doors share, so a window matches the wall it is in. */
export const CLAD = ["Boards", "Shingles", "Render", "Corrugated"];
/** Solar roof tiles: a roof's worth of panel, 1.5 kWh a day from a cell's slope under open sky. */
const SOLAR_ROOF = 4;
/**
 * Rain caught off a roof into a tank, m³ a day: a cell's 2.25 m² under 1,000 mm of rain a year (about the world's
 * average; the wet tropics get twice that) at a runoff factor of 0.9, as for tile or metal (docs/sea-facts.md). Some
 * 5.5 litres a day: a roof of some 18 cells waters one person.
 */
export const RAIN_ROOF = (2.25 * 1 * 0.9) / 365;
/** What a battery bank holds for the night, kWh: some 40 kWh of lead-acid in its 1.2 tonnes, used to half so it lasts. */
export const BANK_KWH = 20;
export const PARTS = [
	{ id: "floor", label: "Deck", slot: "floor", kg: 190, m3: 0.35, seals: true, walk: "stand", group: "build", about: "Larch boards on joists: a floor, and the roof of the room under it", styles: ["Boards", "Grating", "Concrete", "Tiles"] },
	{ id: "wall", label: "Wall", slot: "edge", kg: 230, m3: 0.3, seals: true, walk: "stop", group: "build", about: "Lapped boards on a frame, 3 m to the plate", styles: CLAD },
	{ id: "window", label: "Window", slot: "edge", kg: 210, m3: 0.3, seals: true, walk: "stop", group: "build", about: "A sash window with shutters, in a boarded wall", styles: CLAD },
	{ id: "door", label: "Door", slot: "edge", kg: 200, m3: 0.3, seals: true, walk: "door", group: "build", about: "A panelled door: shut behind whoever goes through", styles: CLAD },
	{ id: "rail", label: "Rail", slot: "edge", kg: 30, m3: 0.02, seals: false, walk: "stop", group: "build", about: "A hand rail on turned posts, a metre high", styles: ["Timber", "Steel", "Rope", "Half wall"] },
	{ id: "roof", label: "Roof", slot: "fill", kg: 260, m3: 0.4, seals: true, walk: "stop", group: "build", about: "Clay tile on battens: one slope, rising away from whoever lays it", styles: ["Clay tile", "Slate", "Corrugated", "Palm thatch", "Solar tiles"] },
	{ id: "stair", label: "Stair", slot: "fill", kg: 160, m3: 0.2, seals: false, walk: "stair", group: "build", about: "A ship's stair: up a storey in a cell's length", styles: ["Timber", "Steel"] },
	{ id: "float", label: "Pontoon", slot: "fill", kg: 380, m3: 6.2, seals: true, walk: "stand", group: "build", about: "Foam in a moulded skin: 380 kg, and lifts 6 tonnes when it is under", styles: ["Foam pontoon", "Steel drums", "Concrete caisson"] },
	{ id: "ballast", label: "Ballast", slot: "fill", kg: 14000, m3: 6.2, seals: true, walk: "stand", group: "build", about: "Cast concrete, 14 tonnes: low down, it steadies what stands over it" },
	{ id: "leg", label: "Steel leg", slot: "fill", kg: 120, m3: 0.05, seals: false, walk: "none", group: "build", about: "Galvanised tube with a flange at each end: the sea runs past it" },
	{ id: "hull", label: "Hull wall", slot: "edge", kg: 900, m3: 0.4, seals: true, walk: "stop", group: "build", about: "Steel plate between frames, with a port of thick glass: for rooms under the water", styles: ["With a port", "Plain plate"] },
	{ id: "glass", label: "Glass wall", slot: "edge", kg: 700, m3: 0.4, seals: true, walk: "stop", group: "build", about: "Cast acrylic in a steel frame, as an aquarium's: for looking out from under the water", styles: ["Framed", "One sheet"] },
	{ id: "lock", label: "Lock door", slot: "edge", kg: 800, m3: 0.4, seals: true, walk: "door", group: "build", about: "A round pressure door in a steel wall: the way into a dry room from the sea" },
	// ── Fittings: what makes a room somewhere to live. ──
	{ id: "post", label: "Post", slot: "fill", kg: 70, m3: 0.03, seals: false, walk: "post", group: "fit", about: "A post or a column in the middle of a cell: walked round, not stopped by", styles: ["Timber", "Steel column"] },
	{ id: "lamp", label: "Lamp", slot: "fill", kg: 25, m3: 0.01, seals: false, walk: "post", group: "fit", about: "A lamp on a post, lit after dark", styles: ["Lantern", "Street lamp"] },
	{ id: "awning", label: "Awning", slot: "fill", kg: 20, m3: 0, seals: false, walk: "none", group: "fit", about: "Striped canvas on a frame, over the cell outside a wall: turn it to face the wall", styles: ["Striped", "Plain"] },
	{ id: "bunk", label: "Bunk", slot: "fill", kg: 90, m3: 0.1, seals: false, walk: "stop", group: "fit", about: "Two berths, one over the other: sleeps two", sleeps: 2 },
	{ id: "table", label: "Table", slot: "fill", kg: 40, m3: 0.05, seals: false, walk: "stop", group: "fit", about: "A table and two chairs" },
	{ id: "planter", label: "Planter", slot: "fill", kg: 300, m3: 0.2, seals: false, walk: "stop", group: "fit", about: "A raised bed of herbs and greens, 10 kg a year from 2 m² of soil: 0.03 kg a day, under open sky", food: 0.03, needs: "sky" },
	// ── What keeps people alive out there. ──
	{ id: "solar", label: "Solar panel", slot: "fill", kg: 60, m3: 0.05, seals: false, walk: "stop", group: "live", about: "220 W/m² at peak, 15% of that round the clock: 1.8 kWh a day, under open sky", power: 1.8, needs: "sky" },
	{ id: "wind", label: "Marine turbine", slot: "fill", kg: 90, m3: 0.05, seals: false, walk: "stop", group: "live", about: "400 W in a 24-knot wind, a quarter of that on the average day: 2.4 kWh a day, under open sky", power: 2.4, needs: "sky" },
	{ id: "wave", label: "Wave float", slot: "fill", kg: 1800, m3: 4, seals: false, walk: "stop", group: "live", about: "A 10 kW floater on an arm, a fifth of that on the average sea: 48 kWh a day, at the waterline", power: 48, needs: "waterline" },
	{ id: "battery", label: "Battery bank", slot: "fill", kg: 1200, m3: 1.5, seals: false, walk: "stop", group: "live", about: "Carries the night for the panels: 20 kWh, half its 40 kWh of lead-acid", power: 0 },
	{ id: "desal", label: "Reverse osmosis", slot: "fill", kg: 400, m3: 0.8, seals: false, walk: "stop", group: "live", about: "Sea water through a membrane: 1 m³ of fresh a day for 4.5 kWh", power: -4.5, water: 1 },
	{ id: "tank", label: "Water tank", slot: "fill", kg: 250, m3: 3.2, seals: false, walk: "stop", group: "live", about: "3 m³ of fresh water, and the rain off whatever roof drains to it" },
	{ id: "bed", label: "Hydroponic bed", slot: "fill", kg: 180, m3: 0.3, seals: false, walk: "stop", group: "live", about: "Lettuce under cover, 32 kg per m² a year: 0.2 kg a day, for 0.6 kWh of pumps and light", power: -0.6, food: 0.2 },
	{ id: "mussel", label: "Mussel line", slot: "fill", kg: 60, m3: 0.05, seals: false, walk: "none", group: "live", about: "Rope under the water, 11 kg of mussels a metre a year: 0.25 kg a day, and they clean the water they feed from", food: 0.25, needs: "under" },
	{ id: "kelp", label: "Kelp line", slot: "fill", kg: 40, m3: 0.05, seals: false, walk: "none", group: "live", about: "Sugar kelp, 6 to 9 kg a metre of line a year: 0.18 kg a day, under the water", food: 0.18, needs: "under" },
	// ── What builds where no hand can. ──
	{ id: "dock", label: "Drone dock", slot: "fill", kg: 650, m3: 0.4, seals: false, walk: "stop", group: "live", about: "A gantry and cradle at the water's edge: houses four builder drones and charges them, 2 kWh a day; they build what is marked under the water", power: -2 },
	// ── What the town's old builds did, as parts (docs/pivot-plan.md): kept after the rest, so a part's number never changes. ──
	{ id: "pen", label: "Fish pen", slot: "fill", kg: 150, m3: 0.1, seals: false, walk: "none", group: "live", about: "A net hung under the water from a ring of floats: half a kilo of fish a day, piling up in it to be collected", needs: "under" },
	{ id: "workbench", label: "Workbench", slot: "fill", kg: 120, m3: 0.1, seals: false, walk: "stop", group: "fit", about: "A timber bench with a vice and the tools hung over it: where things are made" },
	{ id: "fueltank", label: "Fuel tank", slot: "fill", kg: 420, m3: 0.6, seals: false, walk: "stop", group: "fit", about: "A bunded steel tank and a pump with its hose: the base's fuel, and a boat moored near is filled from it" },
	{ id: "cleat", label: "Mooring cleat", slot: "edge", kg: 15, m3: 0.01, seals: false, walk: "none", group: "fit", about: "A cast cleat on a fender board at a deck's edge: boats berth against it" },
	{ id: "stall", label: "Trade stall", slot: "fill", kg: 140, m3: 0.1, seals: false, walk: "stop", group: "fit", about: "A counter under a striped awning: the bag and the store are to hand here" },
	{ id: "mast", label: "Radio mast", slot: "fill", kg: 90, m3: 0.05, seals: false, walk: "stop", group: "live", about: "A guyed aerial and a set in a box: hears a wave coming, and lets settlers call; 0.5 kWh a day, under open sky", power: -0.5, needs: "sky" },
	{ id: "beacon", label: "Beacon", slot: "fill", kg: 220, m3: 0.1, seals: false, walk: "stop", group: "live", about: "A lantern room on a stone base: two storeys up or more, it halves what a wave takes", needs: "sky" },
	{ id: "cot", label: "Sick-bay cot", slot: "fill", kg: 60, m3: 0.05, seals: false, walk: "stop", group: "fit", about: "A cot and a cabinet of dressings: sleeps one, and a life lost mends here at dawn", sleeps: 1 },
	{ id: "desk", label: "Desk", slot: "fill", kg: 45, m3: 0.05, seals: false, walk: "stop", group: "fit", about: "A schoolroom desk and its bench, a slate and a lamp: a service the base can count on" },
	{ id: "labbench", label: "Lab bench", slot: "fill", kg: 200, m3: 0.15, seals: false, walk: "stop", group: "live", about: "A bench of glassware, a microscope and a fume hood, for 1.5 kWh a day: it counts as scientists at work", power: -1.5 },
	{ id: "dredge", label: "Dredge", slot: "fill", kg: 2200, m3: 1.2, seals: false, walk: "stop", group: "live", about: "A suction head on a boom, and a hopper: ore up off the seabed, for 3 kWh a day, under the water", power: -3, needs: "under" },
	{ id: "crane", label: "Crane", slot: "fill", kg: 320, m3: 0.15, seals: false, walk: "stop", group: "fit", about: "A slewing jib on a post, out over the deck's edge: it swings what is stowed or sold between the deck and a boat alongside" },
	// ── Glass, and what was missing from the frame of a house: kept after the rest, as above. ──
	{ id: "pane", label: "Glass pane", slot: "edge", kg: 60, m3: 0.05, seals: true, walk: "stop", group: "build", about: "A storey of float glass in a slim frame, or butt-jointed with no frame at all: a wall to see through, above the water", styles: ["Framed", "Frameless"] },
	{ id: "glassblock", label: "Glass block", slot: "fill", kg: 1100, m3: 2.4, seals: true, walk: "stop", group: "build", about: "Hollow blocks of pressed glass laid in mortar: a cell of solid wall that lets the light through" },
	{ id: "glassfloor", label: "Glass floor", slot: "floor", kg: 240, m3: 0.3, seals: true, walk: "stand", group: "build", about: "Laminated glass on a steel frame: a floor to stand on and see the sea under", styles: ["Framed", "One sheet"] },
	{ id: "ladder", label: "Ladder", slot: "fill", kg: 30, m3: 0.03, seals: false, walk: "stair", group: "build", about: "A steep ladder up a storey, where a stair will not fit", styles: ["Timber", "Steel"] },
	{ id: "gate", label: "Gate", slot: "edge", kg: 35, m3: 0.02, seals: false, walk: "door", group: "build", about: "A rail with a gate in it, standing open: walked through in its middle", styles: ["Timber", "Steel"] },
	{ id: "bench", label: "Bench", slot: "fill", kg: 35, m3: 0.04, seals: false, walk: "stop", group: "fit", about: "A slatted bench to sit and look at the sea from" },
	// ── Plants for the decks: what makes a raft look lived on. ──
	{ id: "palm", label: "Potted palm", slot: "fill", kg: 80, m3: 0.05, seals: false, walk: "post", group: "fit", about: "A young coconut palm in a glazed pot: walked round" },
	{ id: "flowers", label: "Flower box", slot: "edge", kg: 45, m3: 0.03, seals: false, walk: "stop", group: "fit", about: "A timber box of flowers along a deck's edge", styles: ["Geraniums", "Marigolds", "Lavender"] },
	{ id: "herbs", label: "Herb pots", slot: "fill", kg: 30, m3: 0.02, seals: false, walk: "stop", group: "fit", about: "Basil, mint and thyme in clay pots: a handful a day for the pot, under open sky", food: 0.01, needs: "sky" },
	{ id: "vines", label: "Hanging vines", slot: "edge", kg: 12, m3: 0, seals: false, walk: "none", group: "fit", about: "Ivy and bougainvillea trailing from a beam along a cell's edge", styles: ["Ivy", "Bougainvillea"] },
	// ── Draining a room under the water (dig.ts): kept after the rest, as above. ──
	{ id: "pump", label: "Sump pump", slot: "fill", kg: 140, m3: 0.15, seals: false, walk: "stop", group: "live", about: "An electric pump on a room's floor, its hose out through the wall: the sea out of a room shut in under the water, 2 m³ a second, for 1 kWh a day", power: -1 },
] as const;
/**
 * What one person needs in a day, to live out there: water, power, and food. Water is 100 litres: twice the basic
 * 50 that covers drinking, cooking, washing and a toilet (Gleick), a little more than a cruising crew's comfortable
 * 70 to 80, for a home with laundry.
 */
export const NEEDS = { water: 0.1, power: 3, food: 1.8 } as const;

export type PartId = (typeof PARTS)[number]["id"];
type PartSpec = { id: string; label: string; slot: "floor" | "edge" | "fill"; kg: number; m3: number; seals: boolean; walk: "stand" | "stop" | "door" | "stair" | "post" | "none"; group: string; about: string; power?: number; water?: number; food?: number; needs?: string; sleeps?: number; styles?: readonly string[] };
/** The styles a part comes in: just the one, for most machines. */
export const stylesOf = (id: string): readonly string[] => partOf(id)?.styles ?? ["Standard"];
export const partOf = (id: string): PartSpec | undefined => PARTS.find((m) => m.id === id);

/**
 * What a part costs outside Creative, from what it is made of, all of it gathered: a driftwood baulk, a sheet of scrap
 * off the wreck, a stone off the beach, a bundle of kelp for rope and mulch, shells for glass, ore dug for what is cast.
 * A cell is 1.5 m square, so one item stands for roughly 60 to 100 kg of what goes into it; the heaviest parts (ballast,
 * a wave float) are charged less than their tonnes would say, so they can be built at all. A list is one cost a style,
 * in the order of the part's styles; one cost is for them all.
 */
type Price = Partial<Record<ItemId, number>>;
export const COSTS: Record<PartId, readonly Price[]> = {
	// Larch boards on joists; open steel grating; a poured slab on scrap rebar; tiles bedded on boards.
	floor: [{ wood: 3 }, { scrap: 2 }, { stone: 3, scrap: 1 }, { wood: 2, stone: 1 }],
	// Boarded and shingled frames are all timber; render is lime and stone on the frame; corrugated is sheet over it.
	wall: [{ wood: 3 }, { wood: 3 }, { wood: 2, stone: 2 }, { wood: 2, scrap: 1 }],
	// A boarded frame with a sash glazed in glass of shell and stone (docs/loop.md: glass is shell and stone).
	window: [{ wood: 2, shell: 2, stone: 1 }],
	// A panelled door: timber, and its hinges and latch from scrap.
	door: [{ wood: 3, scrap: 1 }],
	rail: [{ wood: 1 }, { scrap: 1 }, { wood: 1, kelp: 1 }, { wood: 2 }],
	// Battens on rafters, under clay or slate (stone), sheet, thatch (kelp stands in for palm), or solar tiles: glass on cells cast from ore.
	roof: [{ wood: 2, stone: 2 }, { wood: 2, stone: 2 }, { wood: 2, scrap: 2 }, { wood: 2, kelp: 3 }, { wood: 2, shell: 2, stone: 1, ore: 1 }],
	stair: [{ wood: 2 }, { scrap: 2 }],
	// Bundled kelp and timber; oil drums are welded from the wreck; a caisson is cast from stone.
	float: [{ kelp: 4, wood: 1 }, { scrap: 4 }, { stone: 5, scrap: 1 }],
	// Fourteen tonnes of concrete: stone for the aggregate, and shells burnt for the lime.
	ballast: [{ stone: 10, shell: 2 }],
	leg: [{ scrap: 2 }],
	// Plate rolled from ore between frames of scrap (docs/loop.md: hull walls and lock doors are ore).
	hull: [{ scrap: 4, ore: 2 }, { scrap: 5, ore: 2 }],
	// Thick glass of shell and stone: framed in steel, or one sheet.
	glass: [{ scrap: 2, shell: 4, stone: 2 }, { scrap: 1, shell: 5, stone: 3 }],
	// A round door cast from ore, with its seals and dogs machined.
	lock: [{ scrap: 4, ore: 3 }],
	post: [{ wood: 1 }, { scrap: 1 }],
	lamp: [{ scrap: 1, shell: 1 }, { scrap: 2, shell: 1 }],
	// A frame, and a cover of woven kelp.
	awning: [{ wood: 1, kelp: 2 }],
	// Two timber berths on mattresses stuffed with dried kelp, as eelgrass mattresses were.
	bunk: [{ wood: 2, kelp: 2 }],
	table: [{ wood: 1 }],
	// A timber bed of kelp mulch.
	planter: [{ wood: 2, kelp: 3 }],
	// Machines are cast from ore on frames of scrap (docs/loop.md); the best of them take a pearl as well.
	solar: [{ scrap: 2, ore: 1, shell: 2, stone: 1 }],
	wind: [{ scrap: 3, ore: 2, wood: 1 }],
	wave: [{ scrap: 8, ore: 5, pearl: 1 }],
	battery: [{ scrap: 2, ore: 4, pearl: 1 }],
	desal: [{ scrap: 3, ore: 2, shell: 1 }],
	// Welded from drums and plate off the wreck.
	tank: [{ scrap: 3 }],
	// A timber trough on a scrap stand, with its pump and lights.
	bed: [{ wood: 1, scrap: 2, kelp: 2 }],
	// Rope laid from kelp, held down by a stone.
	mussel: [{ kelp: 3, stone: 1 }],
	kelp: [{ kelp: 2, stone: 1 }],
	// A welded gantry, with its winch and chargers.
	dock: [{ scrap: 8, ore: 3 }],
	// Netting laid from kelp on a timber ring, a float of scrap.
	pen: [{ kelp: 3, wood: 2, scrap: 1 }],
	workbench: [{ wood: 3, scrap: 1 }],
	// A tank welded from plate, with its pump and hose.
	fueltank: [{ scrap: 4, ore: 1 }],
	cleat: [{ wood: 2, scrap: 1 }],
	// A counter of boards under a kelp awning.
	stall: [{ wood: 4, kelp: 1 }],
	mast: [{ scrap: 3, ore: 2 }],
	beacon: [{ stone: 3, scrap: 2, ore: 1 }],
	cot: [{ wood: 2, kelp: 4 }],
	desk: [{ wood: 2 }],
	labbench: [{ scrap: 3, ore: 2 }],
	dredge: [{ scrap: 6, ore: 3 }],
	// A post and jib of scrap, a winch off the wreck.
	crane: [{ scrap: 4, wood: 1 }],
	// Glass is made of shell and stone; a pane's frame is scrap. Glass blocks are laid in lime and stone.
	pane: [{ scrap: 1, shell: 2, stone: 1 }, { shell: 2, stone: 1 }],
	glassblock: [{ stone: 2, shell: 3 }],
	glassfloor: [{ scrap: 2, shell: 3, stone: 1 }, { scrap: 1, shell: 4, stone: 2 }],
	ladder: [{ wood: 1 }, { scrap: 1 }],
	gate: [{ wood: 2, scrap: 1 }, { scrap: 2 }],
	bench: [{ wood: 2 }],
	// A pot of stone and kelp mulch, and a palm grown from a nut found on the tide.
	palm: [{ stone: 1, kelp: 2, wood: 1 }],
	flowers: [{ wood: 1, kelp: 2 }],
	herbs: [{ stone: 1, kelp: 1 }],
	vines: [{ kelp: 2 }],
	// A pump and its motor, on a frame of scrap.
	pump: [{ scrap: 2, ore: 1 }],
};
/** A part's cost: the items it takes, in the order they are listed. */
export interface PartCost {
	items: [ItemId, number][];
}
export const FREE: PartCost = { items: [] };
/** What taking a part away gives back of what it cost. */
export const GIVES_BACK = 0.75;
const costFrom = (price: Price): PartCost => ({ items: (Object.entries(price) as [ItemId, number][]).filter(([, n]) => n > 0) });
/** What a part costs in a style, at Medium's prices. */
export const partCost = (id: string, style = 0): PartCost => {
	const prices: readonly Price[] = id in COSTS ? COSTS[id as PartId] : [];
	const price = prices[style] ?? prices[0];
	return price ? costFrom(price) : FREE;
};
/** Several costs added together, each `times` over. */
export const sumCosts = (costs: readonly PartCost[], times = 1): PartCost => {
	const items = new Map<ItemId, number>();
	for (const cost of costs) for (const [id, n] of cost.items) items.set(id, (items.get(id) ?? 0) + n * times);
	return { items: [...items] };
};
/** What comes back when a part is taken away: most of each thing it cost, rounded. */
export const backOf = (cost: PartCost): PartCost => ({ items: cost.items.map(([id, n]) => [id, Math.round(n * GIVES_BACK)] as [ItemId, number]).filter(([, n]) => n > 0) });
export const isFree = (cost: PartCost) => cost.items.every(([, n]) => n <= 0);
/** What is lacking to pay a cost, with `have` of each item: FREE when it can be paid. */
export const shortOf = (cost: PartCost, have: (id: ItemId) => number): PartCost => ({
	items: cost.items.filter(([id, n]) => have(id) < n).map(([id, n]) => [id, n - have(id)]),
});
/** How many times over a cost can be paid. */
export const howMany = (cost: PartCost, have: (id: ItemId) => number) => Math.min(Infinity, ...cost.items.filter(([, n]) => n > 0).map(([id, n]) => Math.floor(have(id) / n)));

/** Paints. The first is the part's own. */
export const COLOURS = [
	{ id: "own", label: "Own", tint: null },
	{ id: "white", label: "White", tint: [0.95, 0.94, 0.9] },
	{ id: "sand", label: "Sand", tint: [0.95, 0.86, 0.6] },
	{ id: "coral", label: "Coral", tint: [0.93, 0.62, 0.55] },
	{ id: "sky", label: "Sky", tint: [0.68, 0.8, 0.88] },
	{ id: "sage", label: "Sage", tint: [0.72, 0.84, 0.74] },
	{ id: "navy", label: "Navy", tint: [0.22, 0.32, 0.5] },
	{ id: "slate", label: "Slate", tint: [0.4, 0.44, 0.5] },
] as const;

/**
 * The bar: nine places along the foot of the view, each holding a part in a style and a paint, ready to be set down.
 * A number key or the wheel takes one in hand; the picker (every part there is, as pictures) fills them. A place may
 * be empty: with it chosen the hand is empty too.
 */
export interface BarSlot {
	id: PartId;
	style: number;
	colour: number;
}
export type Bar = (BarSlot | null)[];
export const BAR_SLOTS = 9;
/** What the bar holds to begin with: enough to build a house on the water. */
export const BAR_START: readonly PartId[] = ["floor", "wall", "window", "door", "rail", "roof", "stair", "float", "lamp"];
/** The bar as saved: each place a part's id, style and paint, or null. */
export type BarSave = ([string, number?, number?] | null)[];
const slotFrom = (id: unknown, style: unknown = 0, colour: unknown = 0): BarSlot | null => {
	const part = typeof id === "string" ? partOf(id) : undefined;
	if (!part) return null;
	const [s, c] = [Number(style) || 0, Number(colour) || 0];
	return { id: part.id as PartId, style: Number.isInteger(s) && s >= 0 && s < stylesOf(part.id).length ? s : 0, colour: Number.isInteger(c) && COLOURS[c] ? c : 0 };
};
/** A bar from a save: the starting one where there is none, and nothing in a place whose part is no longer made. */
export const barFrom = (saved?: unknown): Bar => {
	if (!Array.isArray(saved)) return BAR_START.map((id) => slotFrom(id));
	return Array.from({ length: BAR_SLOTS }, (_, n) => {
		const row: unknown = saved[n];
		return Array.isArray(row) ? slotFrom(row[0], row[1], row[2]) : null;
	});
};
export const barSave = (bar: Bar): BarSave => bar.map((slot) => (slot ? [slot.id, slot.style, slot.colour] : null));
/** The place a part of exactly this look is in, or -1. */
export const barFind = (bar: Bar, want: BarSlot) => bar.findIndex((slot) => slot !== null && slot.id === want.id && slot.style === want.style && slot.colour === want.colour);
/**
 * The place the wheel comes to from `at`, `by` places on: the nine round and round, with the empty hand (-1) between
 * the last and the first, so the wheel alone can put a part away.
 */
export const barStep = (at: number, by: number) => ((((at + 1 + by) % (BAR_SLOTS + 1)) + BAR_SLOTS + 1) % (BAR_SLOTS + 1)) - 1;
/**
 * Where a part taken from the picker (or copied off what is built) goes: the place it is already in, else the place
 * chosen, else the first empty one, else the first.
 */
export const barPlaceFor = (bar: Bar, at: number, want: BarSlot) => {
	const had = barFind(bar, want);
	if (had >= 0) return had;
	if (at >= 0 && at < BAR_SLOTS) return at;
	const empty = bar.findIndex((slot) => slot === null);
	return empty >= 0 ? empty : 0;
};
/**
 * What a part is mostly made of, for the sound it makes set down and the picture of what it lacks: the first thing on
 * its bill, or "bought" for what has nothing on it.
 */
export const madeOf = (id: string, style = 0): ItemId | "bought" => partCost(id, style).items[0]?.[0] ?? "bought";
/**
 * Why a part cannot go in a cell, as the game says it in a word, and in words for whoever asks (a drone refused a
 * cell says the same). "" is no refusal.
 */
export const REFUSALS = {
	nothing: "No part in hand",
	standing: "Somebody is standing there",
	full: "No more parts can be built",
	taken: "A part is there already",
	buried: "That is inside the ground",
	short: "Not enough to make it",
	// Under the water the drones build (drones.ts): not inside a room or dome, nor out of their reach.
	room: "In a room under the water",
	far: "Out of the drones' reach: build a Drone dock nearer",
	// The drones are a Hamlet's (tiers.ts): before then nothing is built under the water.
	drones: "Builder drones come with a Hamlet",
	// Building as structures do (works.ts): a part that is not a foundation goes only where it fixes to one.
	loose: "Nothing to fix it to: start on a deck or a pontoon",
	overlap: "Another build is in the way",
} as const;
export type Refusal = keyof typeof REFUSALS | "";

export type Cell = readonly [number, number, number];
/** Where in its cell a part is: the floor, the fill, or one of the four edges (0 is +z, 1 is +x, 2 is −z, 3 is −x). */
export type Slot = "f" | "c" | "e0" | "e1" | "e2" | "e3";
/** One part where it stands: its cell and slot, what it is, how many quarter turns it is turned, and its paint (an index into `COLOURS`). */
export interface Placed {
	at: Cell;
	slot: Slot;
	id: PartId;
	turn: number;
	colour: number;
	/** When it was set down, by the world's clock in seconds: what grows on it under the water grows from then. */
	born: number;
	/** Which of its styles it is (an index into `stylesOf`). */
	style: number;
	/** Walked and swum through as if it were not there, and keeps no sea out: a curtain, a hatch, a secret way in. */
	pass: boolean;
	/** The structure it is part of (works.ts): 0 is the first, the base's own grid. */
	s: number;
	/** Its mark, for a machine that upgrades where it stands (machines.ts): 1 is Mk I, and every part that does not upgrade. */
	tier: number;
	/**
	 * For a part built before the town's money was cut, the mark it had then: it was paid for partly in credits, and
	 * gives back only what it was paid in things (migrate.ts `paidBefore`). Not there for anything built since.
	 */
	before?: number;
}
/** What a part placed so is to somebody on foot, and whether it keeps the sea out. */
const walkOf = (one: Placed | undefined) => (!one ? undefined : one.pass ? "none" : partOf(one.id)?.walk);
const sealsOf = (one: Placed | undefined) => !!one && !one.pass && (partOf(one.id)?.seals ?? false);
const ckey = (x: number, y: number, z: number) => `${x},${y},${z}`;
const key = (x: number, y: number, z: number, slot: Slot) => `${x},${y},${z},${slot}`;
const quarter = (turn: number) => ((Math.round(turn) % 4) + 4) % 4;
/** The slot a part of a kind, turned so, goes in. */
export const slotOf = (id: string, turn = 0): Slot | null => {
	const part = partOf(id);
	return !part ? null : part.slot === "floor" ? "f" : part.slot === "fill" ? "c" : (`e${quarter(turn)}` as Slot);
};
/** The way each edge faces, out of its cell: [x, z]. */
export const EDGES = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

/**
 * The cell a point is in. `origin` is where cell 0, 0, 0 has its low corner across the water; cell y = 0 has its
 * foot at the planks of a deck (`DECK_Y` over the water), so a storey or two down is under the water.
 */
export const cellAt = (x: number, y: number, z: number, origin: { x: number; z: number }): Cell => [Math.floor((x - origin.x) / BLOCK), Math.floor((y - DECK_Y) / RISE), Math.floor((z - origin.z) / BLOCK)];
/** The low corner of a cell. */
export const cornerOf = ([x, y, z]: Cell, origin: { x: number; z: number }) => ({ x: origin.x + x * BLOCK, y: DECK_Y + y * RISE, z: origin.z + z * BLOCK });

/**
 * A part as saved: its cell, what it is, its turn, its paint, when it was set down, its style, whether it is walked
 * through, its mark (a save from before marks has none: Mk I), and for a part built before the town's money was cut,
 * the mark it had then (`Placed.before`).
 */
export type BlockSave = [number, number, number, string, number?, number?, number?, number?, number?, number?, number?][];
/** Where a part's mark starts in `packPart`: above its kind, which has ten bits of its own. */
const MARK_BIT = 2 ** 20;
/** A part's kind, style, turn, paint, whether it is walked through, and its mark, as one number, for sending; and back. A number from before marks unpacks at Mk I. */
export const packPart = (one: { id: string; turn: number; colour: number; style?: number; pass?: boolean; tier?: number }) =>
	(markOf(one.id, one.tier ?? 1) - 1) * MARK_BIT + ((((PARTS.findIndex((m) => m.id === one.id) * 8 + ((one.style ?? 0) & 7)) * 4 + (one.turn & 3)) * 16 + (one.colour & 15)) * 2 + (one.pass ? 1 : 0));
export const unpackPart = (code: number) => {
	const id = PARTS[Math.floor(code / 1024) % 1024]?.id ?? "floor";
	return { id, style: Math.floor(code / 128) % 8, turn: Math.floor(code / 32) % 4, colour: Math.floor(code / 2) % 16, pass: code % 2 === 1, tier: markOf(id, Math.floor(code / MARK_BIT) + 1) };
};

/**
 * What a build makes and uses in a day, before it is worked out how many it keeps (`systemsFrom`): kept apart so that
 * several builds (works.ts) can be added together and worked out as one.
 */
export interface Tally {
	made: number;
	used: number;
	pumped: number;
	foodFree: number;
	foodPowered: number;
	store: number;
	beds: number;
	solar: number;
	wind: number;
	bank: number;
	roofs: number;
	idle: string[];
}
export const NO_TALLY: Tally = { made: 0, used: 0, pumped: 0, foodFree: 0, foodPowered: 0, store: 0, beds: 0, solar: 0, wind: 0, bank: 0, roofs: 0, idle: [] };
/** Two tallies as one. */
export const addTally = (a: Tally, b: Tally): Tally => ({
	made: a.made + b.made,
	used: a.used + b.used,
	pumped: a.pumped + b.pumped,
	foodFree: a.foodFree + b.foodFree,
	foodPowered: a.foodPowered + b.foodPowered,
	store: a.store + b.store,
	beds: a.beds + b.beds,
	solar: a.solar + b.solar,
	wind: a.wind + b.wind,
	bank: a.bank + b.bank,
	roofs: a.roofs + b.roofs,
	idle: [...a.idle, ...b.idle],
});
/**
 * What a tally comes to: what it makes and uses in a day, and how many people that keeps: power (kWh), fresh water
 * (m³) and food (kg), whichever of the three runs short first setting the number (see `systems`).
 */
export const systemsFrom = (t: Tally) => {
	const { made, used, pumped, foodFree, foodPowered, store, beds, solar, wind, bank, roofs } = t;
	// Rain is caught only where there is a tank to run it into.
	const rain = store > 0 ? roofs * RAIN_ROOF : 0;
	// With too little power, what runs on it (the membranes, the beds) makes that much less; a mussel line needs none.
	const run = used > 0 ? Math.min(1, made / used) : 1;
	const [freshWater, grown] = [rain + pumped * run, foodFree + foodPowered * run];
	const spare = Math.max(0, made - used);
	const people = { power: spare / NEEDS.power, water: freshWater / NEEDS.water, food: grown / NEEDS.food };
	const keeps = Math.floor(Math.min(people.power, people.water, people.food) + 1e-9);
	const short = (Object.entries(people) as [keyof typeof people, number][]).sort((a, b) => a[1] - b[1])[0]?.[0] ?? "power";
	return { made, used, water: freshWater, rain, pumped, food: grown, foodFree, foodPowered, solar, wind, bank, store, keeps, short, idle: [...new Set(t.idle)], beds };
};

export const createBlocks = (saved: BlockSave = [], s = 0) => {
	const parts = new Map<string, Placed>();
	const get = (x: number, y: number, z: number, slot: Slot) => parts.get(key(x, y, z, slot));
	/** Whether a cell is taken up by something the sea cannot be in: a pontoon, a roof. */
	const filled = (x: number, y: number, z: number) => sealsOf(get(x, y, z, "c"));
	/** Whether the sea can pass from a cell to the next one over, the way `d` goes: not through a wall on either's side of the face between, nor a floor. */
	const open = (x: number, y: number, z: number, d: readonly [number, number, number]) => {
		if (d[1] > 0) return !sealsOf(get(x, y + 1, z, "f"));
		if (d[1] < 0) return !sealsOf(get(x, y, z, "f"));
		const e = EDGES.findIndex(([ex, ez]) => ex === d[0] && ez === d[2]);
		return !sealsOf(get(x, y, z, `e${e}` as Slot)) && !sealsOf(get(x + d[0], y, z + d[2], `e${(e + 2) % 4}` as Slot));
	};
	const SIDES6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;
	/** Empty cells the sea cannot reach, shut in by parts that seal: found again whenever anything changes. */
	let airAt = -1;
	let air = new Set<string>();
	/** The cells taken up by parts that seal as the shut-in cells were last found: one emptied since held no sea. */
	let filledWas = new Set<string>();
	const findAir = () => {
		if (airAt === stamp) return air;
		airAt = stamp;
		// Too big a build to look through: the rooms are left as they were last found, and the sea in them with them.
		const found = shutIn();
		if (!found) return air;
		air = found;
		// A cell opened to the sea holds none of its own any more; one shut in just now that was open to the sea, under
		// the water, is shut in full of it (as deep as the sea outside stands in it), to be pumped out. One that was taken
		// up by a part that sealed (a fill taken out of a dry room) held no sea, and is as dry as it was.
		for (const k of sea.keys()) if (!air.has(k)) sea.delete(k);
		if (airWas) {
			for (const k of air) {
				if (airWas.has(k) || filledWas.has(k)) continue;
				const full = under(Number(k.split(",")[1]));
				if (full > 0) sea.set(k, full);
			}
			if (air.size !== airWas.size || [...air].some((k) => !airWas?.has(k))) wetStamp++;
		}
		airWas = air;
		filledWas = new Set([...parts.values()].filter((one) => one.slot === "c" && sealsOf(one)).map(({ at }) => ckey(at[0], at[1], at[2])));
		return air;
	};
	/** The empty cells the sea cannot reach from outside the build; null for a build too big to look through. */
	const shutIn = (): Set<string> | null => {
		const air = new Set<string>();
		if (!parts.size) return air;
		let [x0, x1, y0, y1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
		for (const { at } of parts.values()) [x0, x1, y0, y1, z0, z1] = [Math.min(x0, at[0]), Math.max(x1, at[0]), Math.min(y0, at[1]), Math.max(y1, at[1]), Math.min(z0, at[2]), Math.max(z1, at[2])];
		[x0, x1, y0, y1, z0, z1] = [x0 - 1, x1 + 1, y0 - 1, y1 + 1, z0 - 1, z1 + 1];
		if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 4_000_000) return null;
		// Everything the sea reaches from outside the box; what is left empty is shut in.
		const reached = new Set<string>();
		const queue: [number, number, number][] = [[x0, y0, z0]];
		reached.add(ckey(x0, y0, z0));
		while (queue.length) {
			const [x, y, z] = queue.pop() as [number, number, number];
			for (const d of SIDES6) {
				const [nx, ny, nz] = [x + d[0], y + d[1], z + d[2]];
				if (nx < x0 || nx > x1 || ny < y0 || ny > y1 || nz < z0 || nz > z1) continue;
				const k = ckey(nx, ny, nz);
				if (reached.has(k) || filled(nx, ny, nz) || !open(x, y, z, d)) continue;
				reached.add(k);
				queue.push([nx, ny, nz]);
			}
		}
		for (let x = x0 + 1; x < x1; x++) for (let y = y0 + 1; y < y1; y++) for (let z = z0 + 1; z < z1; z++) if (!reached.has(ckey(x, y, z)) && !filled(x, y, z)) air.add(ckey(x, y, z));
		return air;
	};
	// ── The sea in a room: shut in with it, pumped out of it, let back in ──
	/** How full of the sea each shut-in cell is: 0 dry to 1 full to its ceiling. Rooms there before this game began are dry. */
	const sea = new Map<string, number>();
	/** The shut-in cells as last found: those not among them are new, and full of whatever sea was round them. */
	let airWas: Set<string> | null = null;
	/** Goes up whenever the sea in a room rises or falls, or a room is opened or closed. */
	let wetStamp = 0;
	/** Each room: its shut-in cells, joined where the sea in one could run into the next. Found again with what is built. */
	let roomsAt = -1;
	let roomOf = new Map<string, number>();
	let roomCells: string[][] = [];
	const rooms = () => {
		const air = findAir();
		if (roomsAt === stamp) return { roomOf, roomCells };
		roomsAt = stamp;
		roomOf = new Map();
		roomCells = [];
		for (const start of air) {
			if (roomOf.has(start)) continue;
			const n = roomCells.length;
			const cells = [start];
			roomOf.set(start, n);
			for (let i = 0; i < cells.length; i++) {
				const [x, y, z] = (cells[i] as string).split(",").map(Number) as [number, number, number];
				for (const d of SIDES6) {
					const k = ckey(x + d[0], y + d[1], z + d[2]);
					if (!air.has(k) || roomOf.has(k) || !open(x, y, z, d)) continue;
					roomOf.set(k, n);
					cells.push(k);
				}
			}
			roomCells.push(cells);
		}
		return { roomOf, roomCells };
	};
	/** The room a cell is in: its cells, or null if the cell is not shut in. */
	const roomWith = (x: number, y: number, z: number) => {
		const { roomOf: of, roomCells: cells } = rooms();
		const n = of.get(ckey(x, y, z));
		return n === undefined ? null : (cells[n] ?? null);
	};
	/** How much sea a room holds, in cells' worth. */
	const held = (cells: readonly string[]) => cells.reduce((sum, k) => sum + (sea.get(k) ?? 0), 0);
	/**
	 * Lets `volume` cells' worth of sea stand in a room as water does: the lowest storey filled first, then the next.
	 * No cell is filled higher than the sea outside stands in it (a room is never pumped full).
	 */
	const settle = (cells: readonly string[], volume: number) => {
		const storeys = new Map<number, string[]>();
		for (const k of cells) {
			const y = Number(k.split(",")[1]);
			storeys.set(y, [...(storeys.get(y) ?? []), k]);
			sea.delete(k);
		}
		let left = Math.max(0, volume);
		for (const y of [...storeys.keys()].sort((a, b) => a - b)) {
			const here = storeys.get(y) ?? [];
			const fill = Math.min(under(y), left / here.length);
			if (fill <= 1e-6) break;
			for (const k of here) sea.set(k, fill);
			left -= fill * here.length;
		}
		wetStamp++;
	};
	/** Each column's storeys with anything in them, lowest first: walking asks about columns many times a frame. */
	const columns = new Map<string, number[]>();
	const column = (x: number, z: number) => columns.get(`${x},${z}`) ?? [];
	const reindex = (x: number, z: number, y: number, on: boolean) => {
		const k = `${x},${z}`;
		const list = column(x, z);
		if (on) {
			if (!list.includes(y)) columns.set(k, [...list, y].sort((a, b) => a - b));
			return;
		}
		if ((["f", "c", "e0", "e1", "e2", "e3"] as const).some((slot) => parts.has(key(x, y, z, slot)))) return;
		const left = list.filter((v) => v !== y);
		if (left.length) columns.set(k, left);
		else columns.delete(k);
	};
	/** How much of a cell is under the still water: all of it, none, or the part of one that lies across the waterline. */
	const under = (y: number) => Math.min(1, Math.max(0, -(DECK_Y + y * RISE) / RISE));
	/**
	 * What is at a point, if anything is: a thing filling its cell, a floor's boards (they lie just under the foot of
	 * their cell), or a wall within a hand's breadth of its line. A rail is only a metre high.
	 */
	const pointHit = (px: number, py: number, pz: number): Placed | null => {
		const [x, y, z] = [Math.floor(px / BLOCK), Math.floor((py - DECK_Y) / RISE), Math.floor(pz / BLOCK)];
		if (!columns.has(`${x},${z}`) && !columns.has(`${x + 1},${z}`) && !columns.has(`${x - 1},${z}`) && !columns.has(`${x},${z + 1}`) && !columns.has(`${x},${z - 1}`)) return null;
		const [lx, ly, lz] = [px - x * BLOCK, py - DECK_Y - y * RISE, pz - z * BLOCK];
		const fill = get(x, y, z, "c");
		// A post is only where it stands, in the middle of its cell.
		if (fill && (partOf(fill.id)?.walk !== "post" || (Math.abs(lx - BLOCK / 2) < POST_HALF && Math.abs(lz - BLOCK / 2) < POST_HALF))) return fill;
		if (ly < 0.012) {
			const floor = get(x, y, z, "f");
			if (floor) return floor;
		}
		if (ly > RISE - 0.03) {
			const floor = get(x, y + 1, z, "f");
			if (floor) return floor;
		}
		const far = [BLOCK - lz, BLOCK - lx, lz, lx];
		for (let e = 0; e < 4; e++) {
			const wall = (far[e] ?? 1) < WALL_NEAR ? get(x, y, z, `e${e}` as Slot) : undefined;
			if (wall && (wall.id !== "rail" || ly < 0.085)) return wall;
		}
		return null;
	};
	/** What `systems` is worked out from, before it is. */
	const tally = (): Tally => {
		let [made, used, pumped, foodFree, foodPowered, store, beds, solar, wind, bank, roofs] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
		const idle: string[] = [];
		for (const { at, id, style, tier } of parts.values()) {
			const part = partOf(id);
			beds += part?.sleeps ?? 0;
			// A machine at a higher mark makes (and uses) what that mark does, in the same place.
			const mk = machineOf(id, tier);
			// Only what the part itself makes or uses is raised: a fish pen's catch goes to its hopper, not the larder.
			const scaled = (own: number | undefined, given: number | undefined) => (own === undefined || !mk ? own : (given ?? own * mk.worth));
			const marked = part && mk ? { ...part, power: scaled(part.power, mk.power), water: scaled((part as { water?: number }).water, mk.water), food: scaled((part as { food?: number }).food, mk.food) } : part;
			const m = id === "roof" && style === SOLAR_ROOF ? { label: "Solar roof", power: 1.5, needs: "sky" } : marked;
			// Open sky: nothing over it but rails and the like. A floor or anything filling a cell overhead is a roof to it.
			const roofed = column(at[0], at[2]).some((y) => y > at[1] && (get(at[0], y, at[2], "f") || get(at[0], y, at[2], "c")));
			// Every roof the rain falls on drains to the tanks, solar tiles and all.
			if (id === "roof" && !roofed && DECK_Y + at[1] * RISE >= 0) roofs++;
			if (!m || (m.power === undefined && (m as { water?: number }).water === undefined && (m as { food?: number }).food === undefined && id !== "tank")) continue;
			const [low, high] = [DECK_Y + at[1] * RISE, DECK_Y + (at[1] + 1) * RISE];
			const ok = m.needs === "sky" ? !roofed && low >= 0 : m.needs === "under" ? high <= 0.12 && low < 0 : m.needs === "waterline" ? low < 0.12 && high > -0.12 : true;
			if (!ok) {
				idle.push(m.label);
				continue;
			}
			if ((m.power ?? 0) > 0) made += m.power ?? 0;
			else used -= m.power ?? 0;
			if (id === "solar" || id === "roof") solar += m.power ?? 0;
			if (id === "wind") wind += m.power ?? 0;
			pumped += (m as { water?: number }).water ?? 0;
			if ((m.power ?? 0) < 0) foodPowered += (m as { food?: number }).food ?? 0;
			else foodFree += (m as { food?: number }).food ?? 0;
			if (id === "tank") store += 3;
			if (id === "battery") bank += mk?.bank ?? BANK_KWH;
		}
		return { made, used, pumped, foodFree, foodPowered, store, beds, solar, wind, bank, roofs, idle };
	};
	let stamp = 0;
	let boxAt = -1;
	let boxNow: [number, number, number, number] | null = null;
	const api = {
		get size() {
			return parts.size;
		},
		/** Goes up whenever anything is put or taken: what draws them looks at this. */
		stamp: () => stamp,
		/** The storeys of one column of the grid that have anything in them. */
		stack: (x: number, z: number): readonly number[] => column(x, z),
		at: (x: number, y: number, z: number, slot: Slot) => get(x, y, z, slot) ?? null,
		all: () => [...parts.values()],
		/** Whether a cell is shut in from the sea: a room, dry however deep it is once it has been pumped out. */
		dry: (x: number, y: number, z: number) => findAir().has(ckey(x, y, z)),
		/** How full of the sea a shut-in cell is: 0 dry (or not shut in) to 1 full to its ceiling. */
		water: (x: number, y: number, z: number) => (findAir().has(ckey(x, y, z)) ? (sea.get(ckey(x, y, z)) ?? 0) : 0),
		/** Goes up whenever the sea in a room rises or falls: what draws it looks at this. */
		wetStamp: () => (findAir(), wetStamp),
		/** The room a cell is in, as its cells and the sea in it (cells' worth), or null if the cell is not shut in. */
		room(x: number, y: number, z: number) {
			const cells = roomWith(x, y, z);
			return cells ? { cells: cells.map((k) => k.split(",").map(Number) as unknown as Cell), held: held(cells), most: cells.reduce((sum, k) => sum + under(Number(k.split(",")[1])), 0) } : null;
		},
		/** Takes `cells` cells' worth of sea out of the room a cell is in (a cell is 6.75 m³). What was taken. */
		pump(x: number, y: number, z: number, cells: number) {
			const room = roomWith(x, y, z);
			if (!room || !(cells > 0)) return 0;
			const had = held(room);
			if (had <= 0) return 0;
			const took = Math.min(had, cells);
			settle(room, had - took);
			return took;
		},
		/** Lets the sea into the room a cell is in, as far as it stands outside: a door opened under the water. Whether any came in. */
		flood(x: number, y: number, z: number) {
			const room = roomWith(x, y, z);
			if (!room) return false;
			const most = room.reduce((sum, k) => sum + under(Number(k.split(",")[1])), 0);
			if (held(room) >= most - 1e-6) return false;
			settle(room, most);
			return true;
		},
		/** Every shut-in cell with any sea in it, and how full it is: for drawing the water's top in each room. */
		pools: () => {
			const air = findAir();
			return [...sea].filter(([k, v]) => v > 0.001 && air.has(k)).map(([k, v]) => [...(k.split(",").map(Number) as [number, number, number]), v] as [number, number, number, number]);
		},
		/** The sea in its rooms, for the save: each wet cell and how full it is, in hundredths. */
		saveSea: () => [...sea].filter(([, v]) => v > 0.001).map(([k, v]) => [...(k.split(",").map(Number) as [number, number, number]), Math.round(v * 100)] as [number, number, number, number]),
		/** Puts back the sea in its rooms from a save; a cell that is not shut in any more is left out. */
		loadSea(rows: unknown) {
			if (!Array.isArray(rows)) return;
			const air = findAir();
			for (const row of rows) {
				if (!Array.isArray(row) || row.length < 4 || !row.every(Number.isFinite)) continue;
				const k = ckey(row[0], row[1], row[2]);
				if (air.has(k)) sea.set(k, Math.max(0, Math.min(1, row[3] / 100)));
			}
			wetStamp++;
		},
		/** What is at a point, if anything is (as a ray or a walker would meet it): for telling whether another build is in the way. */
		hitAt: (x: number, y: number, z: number, origin: { x: number; z: number }) => pointHit(x - origin.x, y, z - origin.z),
		/** The low and high cells of what is built, across the water (x0, z0, x1, z1), or null with nothing built: kept until it changes. */
		box() {
			if (boxAt !== stamp) {
				boxAt = stamp;
				boxNow = null;
				for (const k of columns.keys()) {
					const [x, z] = k.split(",").map(Number) as [number, number];
					boxNow = boxNow ? [Math.min(boxNow[0], x), Math.min(boxNow[1], z), Math.max(boxNow[2], x), Math.max(boxNow[3], z)] : [x, z, x, z];
				}
			}
			return boxNow;
		},
		/** Whether what is at a point stops a swimmer, or (`afoot`) somebody walking: anything but the middle of a doorway, a leg or a line. */
		solidAt(x: number, y: number, z: number, origin: { x: number; z: number }, afoot = false) {
			const hit = pointHit(x - origin.x, y, z - origin.z);
			if (!hit) return false;
			const walk = walkOf(hit);
			if (walk === "none") return false;
			// To somebody walking, a floor is underfoot and a stair is the way up: neither is in the way.
			if (afoot && (hit.slot === "f" || walk === "stair")) return false;
			if (walk !== "door") return true;
			const e = Number(hit.slot[1]);
			const along = e % 2 ? z - origin.z - (hit.at[2] + 0.5) * BLOCK : x - origin.x - (hit.at[0] + 0.5) * BLOCK;
			return Math.abs(along) > DOOR_HALF;
		},
		/** Puts a part in a cell, turned and painted. False if its place there is taken, or it is not a part or a paint there is. */
		put(x: number, y: number, z: number, id: string, turn = 0, colour = 0, born = 0, style = 0, pass = false, tier = 1, before = 0) {
			const slot = slotOf(id, turn);
			if (!slot || ![x, y, z].every(Number.isInteger) || parts.has(key(x, y, z, slot)) || !COLOURS[colour]) return false;
			const kinds = stylesOf(id).length;
			parts.set(key(x, y, z, slot), { at: [x, y, z], slot, id: id as PartId, turn: quarter(turn), colour, born: Number.isFinite(born) ? born : 0, style: Number.isInteger(style) && style >= 0 && style < kinds ? style : 0, pass: !!pass, s, tier: markOf(id, tier), ...(before >= 1 ? { before: markOf(id, before) } : {}) });
			reindex(x, z, y, true);
			stamp++;
			return true;
		},
		/** Raises a machine where it stands to a mark (kept within the marks it has): same cell, same slot. False if nothing is there or the mark is the same. */
		mark(x: number, y: number, z: number, slot: Slot, tier: number) {
			const there = get(x, y, z, slot);
			const to = there ? markOf(there.id, tier) : 1;
			if (!there || to === there.tier) return false;
			parts.set(key(x, y, z, slot), { ...there, tier: to });
			stamp++;
			return true;
		},
		/** Takes a part out of its place in a cell. Its id, or null if there was none. */
		take(x: number, y: number, z: number, slot: Slot) {
			const there = get(x, y, z, slot);
			if (!there) return null;
			parts.delete(key(x, y, z, slot));
			reindex(x, z, y, false);
			stamp++;
			return there.id;
		},
		/**
		 * Along a ray from `from` in direction `dir` (need not be a unit), out to `reach`: the first part it meets and
		 * the cell the ray was in just before it struck (where another would go). Null if it meets none.
		 *
		 * What is built is drawn draped over the swell, each point of it lifted by the water under that point (less of
		 * it the deeper it is). A ray through the world as drawn is given `lift` (the swell's lift at a point of the
		 * water, at a height): each step along it is then brought down by the lift there before the parts are asked, so
		 * what the ray strikes is what is seen under it, whatever the wave between the eye and the part. Without `lift`
		 * the ray is in the grid's own still frame. The lift is read every few steps (it changes over metres, not millimetres).
		 * `reach` is how far from the eye a part is where it is built, not where the swell has it drawn: a part in reach
		 * stays in reach as it rides up and down, and one out of it stays out.
		 */
		cast(from: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, reach: number, origin: { x: number; z: number }, lift?: (x: number, z: number, y: number) => number): { hit: Placed; before: Cell; far: number } | null {
			if (!parts.size) return null;
			const n = Math.hypot(dir.x, dir.y, dir.z) || 1;
			const d = [dir.x / n, dir.y / n, dir.z / n] as const;
			const STEP = 0.008;
			const EVERY = 6;
			let up = lift ? lift(from.x, from.z, from.y) : 0;
			let before = cellAt(from.x, from.y - up, from.z, origin);
			// However high the swell has a part drawn, it is not more than a few storeys from where it is built.
			const most = lift ? reach + 3 : reach;
			for (let t = STEP, k = 1; t <= most; t += STEP, k++) {
				const [x, z] = [from.x + d[0] * t, from.z + d[2] * t];
				if (lift && k % EVERY === 0) up = lift(x, z, from.y + d[1] * t);
				const y = from.y + d[1] * t - up;
				if (lift && Math.hypot(d[0] * t, y - from.y, d[2] * t) > reach) {
					if (t > reach + Math.abs(up)) break;
					before = cellAt(x, y, z, origin);
					continue;
				}
				const hit = pointHit(x - origin.x, y, z - origin.z);
				if (hit) return { hit, before, far: t };
				before = cellAt(x, y, z, origin);
			}
			return null;
		},
		/**
		 * For somebody whose feet are at height `feet` (the game's units, above the water's level) at a point: the
		 * highest thing they could be standing on or step up onto there (a floor, the top of a pontoon, a stair as far
		 * up it as they are), or null if there is none under them; and whether something stands in their way there (a
		 * wall's line, the jamb of a door, a machine).
		 */
		underfoot(x: number, z: number, feet: number, origin: { x: number; z: number }, step = 0.07) {
			const [cx, , cz] = cellAt(x, 0, z, origin);
			const [lx, lz] = [x - origin.x - cx * BLOCK, z - origin.z - cz * BLOCK];
			let top: number | null = null;
			// A stair is a slope: somebody on it or stepping onto it goes up it as far as their stride takes them, more than a step.
			const offer = (h: number, slope = false) => {
				if (h <= feet + (slope ? 0.2 : step) && (top === null || h > top)) top = h;
			};
			for (const y of column(cx, cz)) {
				const foot = DECK_Y + y * RISE;
				if (walkOf(get(cx, y, cz, "f")) === "stand") offer(foot);
				const fill = get(cx, y, cz, "c");
				const walk = walkOf(fill);
				if (walk === "stand") offer(foot + RISE);
				if (walk === "stair" && fill) {
					// Up it the way it faces: its foot at the near edge, its head a storey up at the far one.
					const [ex, ez] = EDGES[fill.turn] ?? EDGES[0];
					const along = ex ? (ex > 0 ? lx : BLOCK - lx) : ez > 0 ? lz : BLOCK - lz;
					offer(foot + RISE * Math.min(1, Math.max(0, along / BLOCK)), true);
				}
			}
			const stand = top ?? feet;
			const sy = Math.floor((stand + 0.03 - DECK_Y) / RISE);
			let blocked = false;
			const fill = get(cx, sy, cz, "c");
			const fillWalk = walkOf(fill);
			if (fillWalk === "stop") blocked = true;
			if (fillWalk === "post" && Math.abs(lx - BLOCK / 2) < POST_HALF + 0.012 && Math.abs(lz - BLOCK / 2) < POST_HALF + 0.012) blocked = true;
			const far = [BLOCK - lz, BLOCK - lx, lz, lx];
			for (let e = 0; e < 4 && !blocked; e++) {
				if ((far[e] ?? 1) >= WALL_NEAR) continue;
				const [ex, ez] = EDGES[e] ?? EDGES[0];
				for (const wall of [get(cx, sy, cz, `e${e}` as Slot), get(cx + ex, sy, cz + ez, `e${(e + 2) % 4}` as Slot)]) {
					const walk = walkOf(wall);
					const along = (e % 2 ? lz : lx) - BLOCK / 2;
					if (walk === "stop" || (walk === "door" && Math.abs(along) > DOOR_HALF)) blocked = true;
				}
			}
			return { top: top as number | null, blocked };
		},
		/**
		 * The whole of it weighed against the sea, in tonnes: what it weighs, what the water it sits in pushes back
		 * with (each part under the water its own volume, one across the waterline the share of it that is under, and
		 * every dry room the whole of its air), and the difference. And whether it would ride steady: where the weight
		 * is against where the lift is, in metres above the water.
		 */
		buoyancy() {
			let [mass, lift, weightAt, liftAt] = [0, 0, 0, 0];
			for (const one of parts.values()) {
				const part = partOf(one.id);
				if (!part) continue;
				// A floor lies at the foot of its cell and a pontoon fills its own: each is under as far as that is.
				const share = part.slot === "floor" ? (DECK_Y + one.at[1] * RISE < 0 ? 1 : 0) : under(one.at[1]);
				const middle = (DECK_Y + (one.at[1] + (part.slot === "floor" ? 0 : 0.5)) * RISE) * 12;
				mass += part.kg / 1000;
				weightAt += (part.kg / 1000) * middle;
				const up = (SEA_DENSITY * part.m3 * share) / 1000;
				lift += up;
				liftAt += up * middle;
			}
			// A room the sea is shut out of pushes aside its whole volume of it: that is what a hull is.
			let rooms = 0;
			for (const k of findAir()) {
				const y = Number(k.split(",")[1]);
				rooms++;
				// What of the room is still full of the sea lifts nothing.
				const up = (SEA_DENSITY * CELL_M3 * Math.max(0, under(y) - (sea.get(k) ?? 0))) / 1000;
				lift += up;
				liftAt += up * (DECK_Y + (y + 0.5) * RISE) * 12;
			}
			const weightHigh = mass > 0 ? weightAt / mass : 0;
			const liftHigh = lift > 0 ? liftAt / lift : 0;
			return { mass, lift, spare: lift - mass, count: parts.size, rooms, weightHigh, liftHigh, steady: lift > 0 && weightHigh <= liftHigh + 1.5 };
		},
		/**
		 * What it makes and uses in a day, and how many people that keeps: power (kWh), fresh water (m³) and food (kg),
		 * each part doing its work only where it can (a panel under open sky, a mussel line under the water, a wave
		 * float at the waterline), and whichever of the three runs short first setting the number. `foodFree` and
		 * `foodPowered` are the food from parts that need no power and from those that run on it, at full power, and
		 * `rain` and `pumped` the same for water: what the town is given (economy.ts `kitSupply`), where the town's own
		 * power can run them. `solar` and `wind` are the shares of `made` that the sun and the wind make, on the average
		 * day, for the town to turn with its weather and the hour; `bank` is the kWh the battery banks hold.
		 */
		systems() {
			return systemsFrom(tally());
		},
		/** What `systems` is worked out from, before it is: for adding several builds together (works.ts). */
		tally,
		/**
		 * What is under the water with open sea over it, where life settles: each floor and each solid thing filling a
		 * cell, with how high its top is (above the foot of its own cell) and how long it has been down (`clock` is the
		 * world's, in seconds). The inside of a dry room grows nothing.
		 */
		settled(clock: number) {
			const out: { at: Cell; top: number; age: number }[] = [];
			const dry = findAir();
			for (const one of parts.values()) {
				const part = partOf(one.id);
				const [x, y, z] = one.at;
				if (!part || walkOf(one) !== "stand") continue;
				const top = part.slot === "floor" ? 0 : RISE;
				if (DECK_Y + y * RISE + top > 0) continue;
				// What it would grow up into: its own cell for a floor, the one above for a pontoon.
				const over = part.slot === "floor" ? y : y + 1;
				if (dry.has(ckey(x, over, z)) || get(x, over, z, "c") || (part.slot !== "floor" && get(x, over, z, "f"))) continue;
				out.push({ at: one.at, top, age: Math.max(0, clock - one.born) });
			}
			return out;
		},
		save: (): BlockSave =>
			[...parts.values()].map(({ at, id, turn, colour, born, style, pass, tier, before }) =>
				before ? [at[0], at[1], at[2], id, turn, colour, Math.round(born), style, pass ? 1 : 0, tier, before] : tier > 1 ? [at[0], at[1], at[2], id, turn, colour, Math.round(born), style, pass ? 1 : 0, tier] : [at[0], at[1], at[2], id, turn, colour, Math.round(born), style, pass ? 1 : 0],
			),
	};
	for (const row of saved) if (Array.isArray(row) && typeof row[3] === "string") api.put(Number(row[0]), Number(row[1]), Number(row[2]), row[3], Number(row[4] ?? 0), Number(row[5] ?? 0), Number(row[6] ?? 0), Number(row[7] ?? 0), row[8] === 1, Number(row[9] ?? 1), Number(row[10] ?? 0));
	stamp = 0;
	airAt = -1;
	boxAt = -1;
	// What was built before this game began is as it was left: its rooms dry, unless the save says what sea is in them.
	findAir();
	return api;
};
export type Blocks = ReturnType<typeof createBlocks>;
