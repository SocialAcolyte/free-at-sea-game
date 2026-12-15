/**
 * One play session: the base built with the kit and the sea it floats on, the boats, the residents and how they feel
 * about it, the base's taxes, the size of what is built, and the weather.
 */
import * as THREE from "three";
import { createRenown } from "./renown";
import { createVista } from "./vista";
import { machineOf, marksOf, spentOn, upgradeCost, upgrades } from "./machines";
import { paidBefore, STARTER_RAFT } from "./migrate";
import { cellsOf, isMachine, marksPassed, PLATFORM_CELLS, RENOWN, sizeOf, START } from "./size";
import { FREEBOARD } from "@/lab/tessellate/layout";
import type { Look, TessellateScene } from "@/lab/tessellate/scene";
import type { BoatHeard, GameAudio, MotorKind, Space, Surface } from "./audio";
import { type createCreatures, SHARK, type Swimmer } from "./creatures";
import { createHarvest, type Find } from "./harvest";
import { createLurkers, lightOf, type Light } from "./lurkers";
import { type MythId, mythOf, RELICS } from "./myth";
import { createMyth, type MythAround, type MythSaid, type Witness } from "./mythworld";
import { type Around, createPelagic, type Kind as LifeKind } from "./pelagic";
import { bedStorey, createFleet, type Dock, DRONE_COST, DRONES, drowned, type Env as DroneEnv, type FleetSave, SQUID } from "./drones";
import { createDroneView, type DroneScene } from "./droneView";
import { createSnow } from "./snow";
import { createLeviathans } from "./leviathan";
import { LURKER_NAME } from "./props";
import { named, NIGHT_LINES, WATCH_LINES } from "./saga";
import { DECK_CHOP, drapedShare, FRAGMENT, glassFragment, GROUND_FRAGMENT, painted, STILL, tinted, vertex, vertexDraped } from "./shapes";
import { backOf, BAR_SLOTS, barFrom, barPlaceFor, type BarSave, barSave, type BarSlot, barStep, BLOCK, type BlockSave, type Blocks, CELL_M3, cellAt, type Cell, COLOURS, DECK_Y as GRID_Y, EDGES, FREE, howMany, isFree, madeOf, packPart, partCost, type PartCost, type PartId, partOf, PARTS, type Placed, type Refusal, REFUSALS, RISE, shortOf, slotOf, stylesOf, sumCosts, unpackPart } from "./blocks";
// landbuild: building and planting on the land.
import { Batch, flora, type Proto } from "./flora";
import { isPlantingKind, landStorey, PLANT_WHY, plantingRestore, plantingSave, type PlantingKind, type PlantingSave, PLANTING_KINDS, PLANTINGS, plantRefused, seedFrom, sizeOf as plantSize, stageOf as plantStage } from "./landbuild";
import { BASE_FRAME, cellIn, createWorks, type Frame, frameAt, isFoundation, middleIn, partsOfSave, quarterIn, toWorld, type WorksSave, yawAlong } from "./works";
import { CRANE as KIT_CRANE, KIT, kitMarked } from "./kit";
import { createThumbs } from "./thumbs";
import { ashoreGuide, GROWTH_GUIDE, GUIDE, grownAt, growthStage, guideGroups, guidePage } from "./fieldguide";
import { AT_THE_EYE, drift, factOf, field, magnified, powerBy, powerStep, raised as eased, scopeFov, type Sight, sightLine, TELESCOPE, under as underScope } from "./telescope";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Rgb } from "./shapes";
import {
	AFTER_STARVING,
	type Bill,
	billFor,
	billText,
	BREATH_BACK,
	BREATH_LOW,
	DIVE,
	DROP,
	FED,
	foodOf,
	HULL,
	HUNGRY,
	wreckNear,
	HUNGRY_BREATH,
	HUNGRY_PACE,
	ITEM_IDS,
	type ItemId,
	labelOf,
	LOSS,
	NET_EVERY,
	priceOf as itemPrice,
	SHOAL_REACH,
	SLOPE,
	SWIM,
	TOW,
	TUG_REACH,
	WADE,
} from "./survive";
import { createBoat, helmOf, scaleOf, slingOf, subRide, TUG_DECK } from "./boat";
import { type Contract, contractFor, DROP_LOW, DROP_REACH, LOAD_REACH, pickVillage } from "./cargo";
import { type Base, BEACON_WAVE, daylightOf, fmt, type KitFlow, kitExplain, kitFlowOf, kitShortages, type KitSupply, kitSupply, seabedLines, sunOf } from "./economy";
import type { Beat, Choices } from "./story";
import { callingOf, type Mood, nameOf, TRADES } from "./faces";
import { COLLAPSE, type Effect, odds } from "./incidents";
import { carried as wayKept, type EyeHeight, eyeAtRest, hop, passage, stepEye } from "./eyes";
import { createFollow } from "./follow";
import { BUFFER, COYOTE, hitstop as holdFor, shake, slide as slidePast, slideTries, stepsUp, within } from "./feel";
import { type Cheat, CHEATS, cheatOf, marks as cheatMarks } from "./cheats";
import { BOTTLE_DAY, bottleLine, MOON_WHALE_LINE, moonWhaleNow, SEQUENCE_LINE } from "./eggs";
import { type Body, createBodies, type Gait, RIGGED } from "./body";
import { createLiving } from "./living";
import { LORE, type Lore, loreAt, loreBeat, loreCount, loreGroups, loreRead } from "./lore";
import { bioOf, type Favour, FAVOURS, favourCards, favourFor, favourKey, favourMet, type FavourView, PATIENCE, sayingOf } from "./people";
import { BOW_LAMP, FIRE, fireReach, FITTING_IDS, guttering, nodeOf, TOOL_IDS } from "./tech";
import { BARREL, CAN, CANS_MOST, ENERGY, fill, FUEL_KINDS, type FuelKind, FUELS, fullTank, keptTank, levelOf as tankLevel, limpOf, litresIn, LOW, PUMP, RANGE_M, rangeOf, rangeText, run as runMotor, RUN_HOUR, SHORE, solarOf, STILL as BATCH, STORE_MOST, STORE_START, type FuelSave, type Tank } from "./fuel";
import { aeroOf, bankOf, createRun, fly, levelAt, mush, pointing } from "./aero";
import { airborne, bearing, CRUISE, fend, flightOf, FULL, type Hull, pointOfSail, steer, SUB, TUG_ROOM, VESSELS, type VesselId } from "./helm";
import { createSwell, HURRY } from "./swell";
import { createClock, createTimers, type Due, dueFrom } from "./timers";
import { createModels } from "./models";
import type { createSeabed, SeabedId } from "./seabed";
import { STOWED } from "./gear";
import { createVillages, planVillages, styleFor, type Village, villageGround, villageSolid } from "./villages";
import { createNpcs, type Routine } from "./npcs";
import { createVillageLife, type LifeSave, type VillageLife } from "./villagelife";
import { createTrash, RUBBISH } from "./trash";
import { CHEST_REACH, CHEST_WOOD, chestGeometry, type ChestSave, type ChestSpot, CHESTS_PER_BOAT, chestsFrom, putIn, takeOut } from "./chests";
import { lookFor as lookForSeed, lookOf } from "./skins";
import { type Glide, glideTo, type HitKind, type Mods, MODS_MOST, modsKey, shareWorld, type Town } from "./net"; // net
import { digInto, floorAt, FOULED_MOOD, FOULED_MOST, foulAt, landInto, rockAt, SEABED, seabedParts, spoiled, stackTopAt } from "./seabed";
import { bedrockAt, createDigField, type DigField, type DigSave, DRY_HOLE, drillOil, freshSpoil, isWork, LAYERS, layerAt, PART_PUMPS, rateOf, RECHARGE, RIG_DRILL, spoilOut, WORK_IDS, WORK_TOOLS, type WorkId, type WorkTool } from "./dig";
import { createSolid, type SolidSources } from "./solid";
import { type Caves, type CaveSave, type CaveSpot, createCaves, planCaves } from "./caves";
import { type CaveView, createCaveView } from "./caveview";
import { createWorkView } from "./digview";
import { Cover, grassClump } from "./scatter";
import { type BiomeSpec, BIOMES, biomeAt, biomeOf, climateAt, currentAt, entered, eyeCalm, fullMoon, GYM, heldWeather, HOARDS, seasAt, weedAt } from "./biomes";
import { saveElsewhere, type Shared, storeWorld, type WorldHost } from "./bases";
import { createTodo, FIRST_STEPS } from "./todo";
import { createPurpose, type Facts as PurposeFacts } from "./purpose"; // purpose
import { register as registerItem } from "./catalog";
import { ECO_ITEMS, LIFE, type LifeKind as EcoKind, PLANTS, type PlantKind, type SavedLife } from "./ecology";
import type { createScenery } from "./scenery";
import { createSpray } from "./spray";
import {
	CAST_EVERY,
	CAST_FOOD,
	CAST_REACH,
	dayAfter,
	dayLength,
	inWeather,
	STORM,
	stepsOf,
	DAY_SECONDS,
	MAX_STEP,
	secondsBetween,
	secondsInto,
	METRE,
	shown,
	LARDER,
	RIG_HOLD,
	RIG_PAY,
	fishAt,
	stormFury,
	weatherAt,
	lookFor,
	oreAt,
	type MapSpec,
	type ModeSpec,
	phaseAt,
	SHIFT,
	type Site,
	type Weather,
	WIND,
	AQUARIUM_MOOD,
	CORAL_MOOD,
	CORAL_MOST,
	STATION_SCIENTISTS,
	ANCHOR_HOLDS,
	CURRENT,
	CURRENT_EDGE,
	CURRENT_IN,
	DRAG,
	FOUNDATION_HOLDS,
	pips,
	SEABED_REACH,
	siteAt,
} from "./world";

/** The save is the world's (`bases.ts`, key `free-at-sea:save:11`): this file writes one base's town into it. */
const QUERY = new URLSearchParams(location.search);
/** Seconds for a mood to come most of the way to what the town deserves. */
const MOOD_LAG = 12;
const TUG_SPEED = 3.6 * HURRY;
/**
 * What the game's clock reads on its first frame. Not nought: much in this file is written as a time something last
 * happened, begun at nought (a thing last said, a net last thrown), meaning long enough ago not to matter, and the
 * clock used to open at however long the page had been up. It opens a fixed ten seconds on instead, the same for every
 * game: nothing waits on the page's age, and those are in the past as they were written to be.
 */
const OPENS = 10;
/** How far the view from above keeps off whatever is solid under it (the land, a deck, a build), metres. */
const CAMERA_CLEAR = 0.25;
/** How deep under the surface the open sea's schools swim, at the shallowest (pelagic.ts): ground nearer the top than this is too shallow for them. */
const SCHOOL_DEPTH = 1.5;
/** Seconds from the horn to the tidal wave reaching the decks. */
const WAVE_COMES = 16 / HURRY;
/** The size (size.ts) a base has before the sea sends its first tidal wave: a raft grown by thirty cells and a few machines. */
const WAVE_SIZE = 57;
/** How near the colonist must be to board their boat. */
const BOARD_REACH = 3;
/** Where the villages' seed starts, before the climate's own is added. */
const VILLAGE_SEED = 8090;
/** How near a cache must be to be taken, and how near a village to be found. */
const [CACHE_REACH, VILLAGE_FOUND] = [0.45, 1.2];
/** A colonist's eye level above the deck: they stand about 0.14 tall. */
const EYE = 0.13;
/** How full a rig is before it counts as waiting to be pumped. */
const FLAG_AT = 0.5;
/** Metres from a rig's head that a tap on the water collects its oil. */
const RIG_TAP = 2.6;
/** Seconds between story beats, so two never come on top of each other. */
const BEAT_REST = 60;
/** Seconds between looks at what the water under the town is good for. */
const RATE_EVERY = 1;

export interface Save {
	map: string;
	place: string;
	mode: string;
	compact: boolean;
	day: number;
	cycle: number;
	/** A save from before the town's money was cut may hold `tax`, `fishTax`, `mineTax` and `unrest`: they are not read. */
	site: Site;
	/** The base's mood, and how long it has been unhappy. */
	mood?: [number, number];
	/** What stands on the seabed: its kind, where, and whether it is tied to what is built (−1 if it is not). */
	seabed: [SeabedId, number, number, number][];
	/** The patches of the living bottom a player has planted in or let life go into (ecology.ts). */
	life?: SavedLife;
	/** landbuild: what the colonist has planted ashore and on the seabed, and the seeds carried. */
	plantings?: PlantingSave;
	/** Colonist: how many have come to live here. */
	settlers: number;
	/** The kinds of thing built once already. A save from before the size measure may hold `tier` and `rank`: they are not read. */
	built?: string[];
	/** How many marks of size have been passed and paid in Renown, as the second; the first is from when residents were counted, and is not read. */
	marks?: [number, number];
	/** Oil at each rig, in step with `seabed`; food in the larder. */
	oil?: number[];
	larder?: number;
	/** What waits in each fish pen and each dredge's hopper to be collected, by the part (structure, then cell). */
	hoppers?: [string, number][];
	/** What has been read and found (lore, by id), and what was answered to whoever asked a favour. */
	story?: { seen: string[]; choices: Record<string, string> };
	/** How far the town has drifted from where it was founded, in metres; a save without it is from before drift. */
	drift?: [number, number];
	/** Whether the anchors are hauled up. */
	anchorsUp?: boolean;
	/**
	 * Modules built freely (blocks.ts), in structures (works.ts): each structure's frame, and each part's cell in it and
	 * what it is. A save from before there were structures has the parts alone, all on the base's grid (`migrateWorks`).
	 */
	kit?: BlockSave | WorksSave;
	/** The bar of parts kept to hand (blocks.ts `barSave`). */
	bar?: BarSave;
	/** The builder drones (drones.ts): how many, what is marked for them, and what lies wrecked. */
	rovs?: FleetSave;
	/** What has been entered in the field guide (fieldguide.ts). */
	guide?: string[];
	/** Renown so far (renown.ts). */
	renown?: number;
	/** What has been brought away from the sea's legends, by id (myth.ts `RELICS`); and, as `feat:` and a legend's id, each meeting that has been had to the full. */
	relics?: string[];
	/** Where the colonist is when they are off the decks: x, z in the town's metres, 1 in the water or 2 on land, and how deep. */
	me?: [number, number, number, number];
	/** Campfires ashore: where each is in the world, and the clock time it burns out. */
	fires?: [number, number, number][];
	/** The wreck's cargo already brought up, by crate. */
	crates?: number[];
	/** Seconds until the next shift, the next visitor and the next disaster, and until a wave on its way lands. */
	due?: Partial<Due>;
	/** What has been dug out of the bottom (dig.ts); the sea standing in each structure's rooms (blocks.ts `saveSea`); the battery pack's charge. What is dug ashore is in `dig` too. */
	dig?: DigSave;
	/** Tunnels and caves carved into the rock (caves.ts), beside `dig`. */
	caves?: CaveSave;
	flooded?: [number, [number, number, number, number][]][];
	charge?: number;
}

/** What the colonist can be asked to do: by a key, or by a tap on its prompt. */
/**
 * `counter` strikes at a shark as it comes in; `tool` puts the next tool in the hand; `light` lights the torch or the lamp, or puts it out;
 * `fire` lays a campfire or feeds one; `sleep` is the bunk; `make` makes the first thing the workbench can; `trawl` and `arm` work the tug's fittings;
 * `horn` calls the pod. `bag`, `map` and `tech` are the interface's own: the game does nothing with them.
 */
/** The helm's fuel readout: what it is ("Battery", "Fuel"), how full (0 to 1), how far that goes, what is going in just now, and whether it is low or gone. */
export interface FuelView {
	label: string;
	level: number;
	range: string;
	note: string;
	tone: "" | "warn" | "bad";
}
export type Act = "use" | "hook" | "fish" | "jump" | "dive" | "rise" | "hold" | "feed" | "eat" | "stow" | "bag" | "counter" | "tool" | "telescope" | "light" | "fire" | "sleep" | "make" | "trawl" | "arm" | "horn" | "map" | "tech" | "boat" | "chest" | "place" | "dig" | "work";

export interface Ui {
	/** The line of readouts. */
	hud(state: {
		/** Who lives here (with a bunk), and who has come and waits for one. */
		residents: number;
		waiting: number;
		/** Cells of deck built with the kit. */
		cells: number;
		day: number;
		phase: string;
		weather: Weather;
		mood: Mood;
		sad: number;
		/** What hangs over the base just now. */
		effects: string[];
		/** The size of what is built (size.ts: cells and machines as one number), the machines among it, and the Renown earned. */
		size: number;
		machines: number;
		renown: number;
		/** Power, food and water this shift: what is made, and what the base needs. */
		power: { made: number; needed: number };
		food: { made: number; needed: number };
		water: { made: number; needed: number };
		/** Rigs at least half full and waiting to be pumped. */
		collect: number;
		/** Food in the larder from fishing by hand. */
		larder: number;
		/** How the town is moving over the water: its speed, where it is heading, and what holds it. */
		drift: { knots: number; point: string; state: "Anchored" | "Dragging" | "Adrift" | "Aground" | "Pushed"; hold: number; need: number };
	}): void;
	/**
	 * The goal line: a few things to do, each as "label have / need" and met or not, under "To" and its name. A
	 * tracked mission's next step takes its place, named in `chapter` with an empty `label`. Null clears it.
	 */
	goals(next: { label: string; chapter?: string; items: { label: string; done: boolean }[] } | null): void;
	/** A number that floats up from a point on the canvas and fades. */
	float(text: string, x: number, y: number, tone?: "good" | "bad"): void;
	/** A face that floats up from a point on the canvas and fades. */
	floatFace(id: number, mood: Mood, x: number, y: number): void;
	/** A label by the pointer, with its numbers on the lines under it; null hides it. */
	tip(text: string | null, x?: number, y?: number, dim?: boolean, lines?: string[], clear?: { left: number; top: number; right: number; bottom: number } | null): void;
	/** A big word across the sky for a moment. */
	banner(text: string): void;
	/** Nudges a readout when it changes. */
	bump(which: "residents"): void;
	/** Somebody speaks: their face, a scribble, a word for what's on their mind. */
	talk(person: { id: number; mood: Mood; label: string; name: string; job: string; bio?: string[]; says?: string } | null): void;
	/** Something the tour is waiting for has happened. */
	did(step: "build" | "talk" | "fish" | "collect"): void;
	/** Someone from outside wants an answer: their card, what they say, and the choices. */
	incident(card: { who: { id: number; name: string; job: string; mood: Mood }; says: string; choices: { label: string; note: string; dim: boolean }[] } | null, pick?: (n: number) => void): void;
	/** What the colonist can do just now: each a key and what it does, and for E and Space the act a tap on it performs. Null for nothing. */
	prompt(actions: { key?: string; label: string; act?: Act }[] | null): void;
	/**
	 * The colonist's own readouts: lives, breath (seconds, shown while it matters), how fed they are, the bag and the
	 * store, their level in Survival, a warning, and where the nearest thing to gather is. Null when nobody is living here.
	 */
	body(state: { lives: number; most: number; breath: { have: number; most: number } | null; fed: number; bag: { count: number; limit: number; stored: number }; warn: string; hint: string }): void;
	/** The screen goes dark over a line of words, or clears. */
	fade(text: string | null): void;
	/** Survival is finished: how it went, the closing line, and what can come next. */
	/** The tug's instruments while the colonist is aboard: knots, compass heading, what the engine is doing, and the tow; null ashore. */
	/**
	 * The bar of parts along the foot of the view, while a colonist is on foot or in the water: what each of its nine
	 * places holds (a part, its style and paint, how many of it can be paid for, or null where parts are free, and what
	 * it lacks), which place is chosen (-1: an empty hand), and why the mark is red just now (blocks.ts `REFUSALS`).
	 * Null when there is no bar.
	 */
	hotbar?(state: { slots: ({ id: string; style: number; colour: number; n: number | null; lack: string[] } | null)[]; at: number; pass: boolean; turn: number; why: string; tool?: { id: string; name: string; up: boolean } | null } | null): void;
	helm(state: { knots: number; astern: boolean; degrees: number; point: string; engine: string; fleet?: { id: string; name: string; on: boolean }[] | null; steer?: { label: string; degrees: number; point: string } | null; fuel?: FuelView | null } | null): void;
	/** A line of news across the top for a few seconds. */
	news(text: string, tone?: "good" | "bad"): void;
	/** The telescope coming to the eye and at it: the line that names what is at the middle of its round ("" for nothing), how strong it is, and how far the eyepiece's round has closed in over the view (0 to 1); null with it down. */
	telescope?(state: { line: string; power: number; closed: number; aperture: number } | null): void;
	/** A sound with nothing to show for itself, for whoever plays without the sound: which, and the way it came from if it has one. */
	heard?(sound: "thunder" | "conch" | "gasp" | "dusk", way?: string): void;
	/** A short word by the pointer for a moment: why something can't be done. */
	say(text: string, x: number, y: number): void;
	/** A shark is coming in: the moment to strike opens at `opens` and is over at `closes`, on the same clock as `now` (seconds). Null when it is past. */
	counter?(cue: { opens: number; closes: number; now: number } | null): void;
	/** What is running down just now, each 0 to 1: air, a torch, a fire, warmth, armour. Only those that apply. */
	meters?(list: { id: string; label: string; value: number; tone: "good" | "warn" | "bad" }[]): void;
	/** A colonist's standing goals, up to three: what each is, how far along, and what it pays. Said when it changes; an empty list when there are none. */
	todo?(list: { id: string; label: string; done: number; of: number; reward: string }[]): void;
	/** Something has gone into the bag (or, from the tug, the store): for a thing that flies there and a count that ticks. */
	took?(got: { item: string; label: string; n: number; carried: number; limit: number; stowed: boolean }): void;
	/** Work under the hand, 0 to 1, with what it is: cutting kelp, prying an oyster. Null when there is none. */
	work?(doing: { label: string; done: number } | null): void;
	/** Something has hit, been hit or been refused: felt in the hand, where the page has a way to (a phone's buzz, a pad's rumble). */
	feel?(kind: Feel): void;
	/** They are hurt: the edge of the view reddens for a moment. */
	hurt?(): void;
}

/** The knocks that are felt as well as heard. */
export type Feel = "strike" | "bite" | "dock" | "plunge" | "plant" | "deny";

interface Start {
	/** Who the colonist looks like: a look's id from skins.ts. */
	skin?: string;
	scene: TessellateScene;
	seabed: ReturnType<typeof createSeabed>;
	scenery: ReturnType<typeof createScenery>;
	/** The world this town is one base of. */
	host: WorldHost;
	place: string;
	site: Site;
	compact: boolean;
	map: MapSpec;
	mode: ModeSpec;
	audio: GameAudio;
	ui: Ui;
	save?: Save | null;
	/** The sea's animals: sharks that hunt a swimmer, a pod that keeps them company. */
	creatures: ReturnType<typeof createCreatures>;
	/** What the player is called, in a new world. */
	name?: string;
	/** Whether the view should keep still (the player's setting, or the system's): the head does not ride the step or the stroke. */
	calm?: () => boolean;
}

const hash = (i: number, salt: number) => {
	const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
	return x - Math.floor(x);
};

export const moodOf = (value: number): Mood => (value >= 0.6 ? "happy" : value >= 0.38 ? "fine" : "sad");

/** The first of the residents, by the id their names and faces are drawn from: the rest follow it. */
const RESIDENT = 8100;

/** The berth a hauled platform would take if let go now: a tall post in the middle of it. */
const isSeabed = (tool: unknown): tool is SeabedId => SEABED.some((kind) => kind.id === tool);

/** Another player on the network, as `showPeers` is given them. */
type PeerSeen = { id: string; name: string; x: number; y: number; z: number; heading: number; vessel: string | null; tint: [number, number, number]; look?: string; tool?: string; up?: boolean; on?: "deck" | "land" | "water"; craft?: { x: number; z: number; heading: number; vessel: string }; base?: { x: number; z: number; town?: Town; mk?: number; mods?: Mods } | null };
export const createGame = ({ scene, seabed, scenery, host, place, site, compact, map: climate, mode, audio: heard, ui, save, creatures, name: called, skin, calm: keepStill }: Start) => {
	const world = host.world;
	const index = world.active;
	/** Whatever is heard as a knock is felt as one too: every blow, bite, bump, plunge, part set down and refusal goes by here. */
	const knock =
		<A extends unknown[]>(kind: Feel, sound: (...args: A) => void) =>
		(...args: A) => {
			ui.feel?.(kind);
			sound(...args);
		};
	const audio: GameAudio = Object.assign(Object.create(heard) as GameAudio, { strike: knock("strike", heard.strike), bite: knock("bite", heard.bite), dock: knock("dock", heard.dock), plunge: knock("plunge", heard.plunge), plant: knock("plant", heard.plant), deny: knock("deny", heard.deny) });
	const shared: Shared | null = world.shared;
	/** Set when the view goes to another base: nothing that was waiting on a timer may touch this one after. */
	let gone = false;
	/** How far the town has drifted from its founding site. Everything in this file is in the town's own metres, with the raft where it was founded; the world is this much further on. */
	const adrift = { x: save?.drift?.[0] ?? 0, z: save?.drift?.[1] ?? 0 };
	// What a player planted and let go on the bottom, as it was saved.
	seabed.ecology.restore(save?.life);
	// landbuild: what the colonist has planted, and the seeds and cuttings carried to plant.
	const sown = plantingRestore(save?.plantings);
	/**
	 * Plants a growth (coral, kelp, seagrass, a rock) or lets an animal go on the bottom a stroke ahead of the eye
	 * (ecology.ts): what is planted grows from a sprig and spreads, and what lives there comes to it. Whether it took.
	 */
	const spawnLife = (kind: string, n = 8) => {
		const look = scene.camera.getWorldDirection(new THREE.Vector3());
		const flat = Math.hypot(look.x, look.z) || 1;
		const [x, z] = [scene.camera.position.x + (look.x / flat) * 0.35 + adrift.x, scene.camera.position.z + (look.z / flat) * 0.35 + adrift.z];
		if (kind in PLANTS) return seabed.ecology.plant(kind as PlantKind, x, z);
		if (kind in LIFE) {
			seabed.ecology.release(kind as EcoKind, x, z, n);
			return true;
		}
		return false;
	};
	// The sea's life in the picker, under Natural: a growth to plant, or spawn to let go, ahead of the eye.
	for (const item of ECO_ITEMS) registerItem({ id: `life:${item.ref}`, kind: "other", ref: item.ref, tab: "natural", label: item.label, icon: item.kind === "plant" ? "M0 9V-1M0-1Q-7-1-7-8Q0-8 0-1ZM0 2Q6 2 6-4Q0-4 0 2ZM-5 9H5" : "M-8 0Q-2-6 5 0Q-2 6-8 0ZM5 0L9-4V4Z", keywords: [item.words], creative: true, pick: () => void spawnLife(item.ref) });
	/** What the water under the town is good for, just now. */
	let here: Site = siteAt(site.x + adrift.x, site.z + adrift.z, host.blocked);
	// The water sets what the town makes, on top of the climate: it changes as the town drifts.
	const map = { ...climate, fish: climate.fish * here.fish, mine: climate.mine * here.ore, crops: climate.crops * here.soil, calm: climate.calm * here.calm };
	// The seas (biomes.ts): the one the traveller is in, and those found so far. What is made of them is further down (`seaTick`).
	/** Where the world's own middle lies on the atlas: a point of the world is this much further on there. */
	const origin: readonly [number, number] = world.origin ?? [0, 0];
	const seasKnown = new Set<string>(world.seas ?? [seasAt(origin[0], origin[1]).first.id]);
	let seaNow = seasAt(origin[0] + site.x, origin[1] + site.z);
	/** The climate felt where the traveller is: the sea's own, blended with its neighbour's near the border. */
	let ambient = climateAt(origin[0] + site.x, origin[1] + site.z);
	const fishHere = (x: number, z: number) => fishAt(x + adrift.x, z + adrift.z);
	const oreHere = (x: number, z: number) => oreAt(x + adrift.x, z + adrift.z);
	const models = createModels(scene);
	/** People as they are seen, the hand before the eyes, gear and furniture, and what the water shows a swimmer. */
	const bodies = createBodies(scene);
	const hand = bodies.hand();
	/** The tool in the hand for digging, mining, draining or drilling (dig.ts), in place of the hand's own tools: or none. */
	let workTool: WorkId | null = null;
	/** landbuild: the seed in hand to plant, picked from the Natural tab: a click (a tap) puts it in the ground ahead. */
	let seedHeld: PlantingKind | null = null;
	/** How high the land stands at a point in the town's own metres; null where there is none. */
	/** Where the colonist's feet were on a friend's build, over the still sea; and the top of such a build under a point (set once the builder is made). */
	const peerFoot = { y: 0.36 };
	let buildTopAt: ((x: number, z: number) => number | null) | null = null;
	const peerGround = (x: number, z: number): number | null => buildTopAt?.(x, z) ?? null;
	/** Caves (caves.ts) hook: the tunnels carved into the rock and their view, once made (with the dig field, below). */
	let caveRef: { caves: Caves; view: CaveView } | null = null;
	/** Caves hook: a walker's feet, and when last walked (`landStep`): a tunnel's floor is found from them. */
	const walkerFoot = { y: null as number | null, x: 0, z: 0 };
	/**
	 * Caves hook: the floor a walker stands on in a tunnel near them (caves.ts `floorIn`), under the hill's top; null
	 * anywhere else, where the ground's top is the floor as ever.
	 */
	const caveFoot = (x: number, z: number) => {
		const caves = caveRef?.caves;
		if (!me.ashore) walkerFoot.y = null; // off the land: the feet are found afresh on coming ashore, not after a sleep
		if (walkerFoot.y === null || !caves?.any || !me.ashore || Math.hypot(x - me.x, z - me.z) > 0.6) return null;
		// The body a hand wide: a floor hard by the tunnel's wall or its end is none, so the face is kept off the rock.
		return caves.floorIn(x + adrift.x, walkerFoot.y, z + adrift.z, 0.06, 0.3, 0.14, 0.05);
	};
	/** The island fish's back, while it lies asleep (mythworld.ts): set once the legends are made. */
	let mythGround: (x: number, z: number) => number | null = () => null;
	/** The ground to stand on at a point of the town's frame (solid.ts `standAt`): the land, a village's deck, a friend's base, the fish's back; null over open water. */
	const ground = (x: number, z: number) => caveFoot(x, z) ?? solid.topAt(x + adrift.x, z + adrift.z);
	/** Whether a house, a trunk, a boulder or a hut stands at a point of the town's frame: a walker goes round it. */
	const walled = (x: number, z: number) => solid.walledAt(x + adrift.x, z + adrift.z);
	/** The land's surface at a point of the town's frame, down its flank under the water too, as dug: nothing passes into it. Null off the land. */
	const landBottom = (x: number, z: number) => {
		const g = solid.groundAt(x + adrift.x, z + adrift.z);
		return g.surface === "land" ? g.y : null;
	};
	/** What is dug out of the ground (dig.ts), once it is made (below): the solid ground lays it over the land and the seabed. */
	let dugRef: DigField | null = null;
	/**
	 * Everything solid in the world (solid.ts), in the world's frame: the seabed, the islands standing on it and what is
	 * dug out of both; the land as far as it is stood on; the villages' decks, a friend's base and the fish's back; and,
	 * once the kit's works are made (`solidFrom.built`, below), what is built with the kit.
	 */
	const solidFrom: SolidSources = {
		// (A stack of rock standing on the bottom is the bottom there: nothing swims or walks through it. One dug under is let down with the ground.)
		seabed: (x, z) => Math.max(floorAt(x, z), stackTopAt(x, z) ?? -Infinity) - (dugRef?.at(x, z) ?? 0),
		land: (x, z) => scenery.bottom(x, z, true),
		dug: (x, z) => dugRef?.at(x, z) ?? 0,
		// Caves (caves.ts) hook: a tunnel is open under the ground's top.
		carved: (x, y, z) => caveRef?.caves.carvedAt(x, y, z) ?? false,
		shore: (x, z) => scenery.ground(x, z),
		standing: [
			{ surface: "village", top: (x, z) => villageGround(allVillages(), x, z), thick: 0.12 },
			{ surface: "base", top: (x, z) => peerGround(x - adrift.x, z - adrift.z), thick: 0.12 },
			{ surface: "isle", top: (x, z) => mythGround(x - adrift.x, z - adrift.z), thick: 1 },
		],
		walls: (x, z) => scenery.solid(x, z) || villageSolid(allVillages(), x, z),
	};
	const solid = createSolid(solidFrom);
	/** The top of the solid ground under a point of the town's frame: the seabed, or the land's flank where an island stands on it, as dug. */
	const solidUnder = (x: number, z: number) => solid.heightAt(x + adrift.x, z + adrift.z);
	/**
	 * The view from above kept out of whatever is solid where it is (solid.ts `outOf`): over a hill it rides over the
	 * hill, over a build over the build, over a deck over the deck. Under the water it keeps off the ground only: the
	 * view up at a hull from beneath is one to keep.
	 */
	const keepOut = (at: THREE.Vector3, dt: number) => {
		// Up at once, down eased: low over a busy shore the ground, decks and builds under the view change from one frame
		// to the next, and a view dropped straight back after each shook. It is never let into what is solid.
		const need = Math.max(0, solid.outOf(at.x + adrift.x, at.y, at.z + adrift.z, CAMERA_CLEAR, at.y >= 0) - at.y);
		lifted = Math.max(need, lifted + (need - lifted) * Math.min(1, dt * 2.5));
		at.y += lifted;
	};
	/** How far the view from above is held up out of what is solid under it, eased (see `keepOut`). */
	let lifted = 0;
	/** Things to gather, in the world's metres; and what lives on the land. */
	/** Where the supply barge went down: on the seabed a little way off the starter raft, clear of the land. In the world's metres. */
	const wreckAt = wreckNear(world.bases[0]?.at ?? site, scenery.ground);
	// Where the seas run big (the Arctic, the High Seas) a village is a rig, built up on steel legs out of their reach.
	const villageLift = climate.calm > 1.3 ? 1.5 : climate.calm > 0.8 ? 0.45 : 0;
	// The stilt villages: the same for everyone in a climate (the seed is the climate's), so players on one network share
	// them; any that would stand on one of this world's towns are left out.
	/** How a village standing at a point of the world is built: as the sea it stands in builds them (biomes.ts `village`), or as its climate does where that sea has none of its own. */
	const villageStyleAt = (x: number, z: number) => biomeAt(x + origin[0], z + origin[1]).village ?? styleFor(climate.id);
	const villageList = planVillages(VILLAGE_SEED + [...climate.id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7), { reach: 140, count: 9, isLand: (x, z) => scenery.ground(x, z) !== null, keepClear: [], lift: villageLift, style: villageStyleAt, story: true }).filter((v) => world.bases.every((base) => Math.hypot(base.site >= 0 ? (host.sites[base.site]?.x ?? 1e9) - v.x : 1e9, base.site >= 0 ? (host.sites[base.site]?.z ?? 1e9) - v.z : 1e9) > v.extent + 8));
	const villageLog = { seen: new Set(world.villages?.seen ?? []), taken: new Set(world.villages?.taken ?? []) };
	/** For tests: seconds the villagers' clock is run ahead of the wall's. */
	let villageSkew = 0;
	// Beyond the home waters the sea goes on, square after square, each with villages of its own from its own seed:
	// planned and drawn as they are neared, let go when far behind. The same everywhere for everyone in a climate.
	const SEA_SQUARE = 220;
	const villageViews = new Map<string, { list: Village[]; view: ReturnType<typeof createVillages>; people: ReturnType<typeof createNpcs> }>();
	const villageSeed = VILLAGE_SEED + [...climate.id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7);
	const addVillages = (key: string, list: Village[]) => {
		const view = createVillages(scene, list);
		view.setTaken([...villageLog.taken]);
		view.shift(adrift.x, adrift.z);
		// The people of the villages and their boats. The boats are on a clock every player shares, so two players see
		// the same boats about the same errands.
		const people = createNpcs(scene, {
			villages: list,
			away: () => life.away(),
			isLand: (x, z) => scenery.ground(x, z) !== null,
			person: (seed) => bodies.body(undefined, lookForSeed(seed)),
			drop: (body) => bodies.drop(body),
			seed: villageSeed + key.length * 131,
			keepClear: world.bases.map((base) => ({ x: base.at.x, z: base.at.z, r: 12 })),
		});
		people.shift(adrift.x, adrift.z);
		villageViews.set(key, { list, view, people });
	};
	addVillages("home", villageList);
	const allVillages = () => [...villageViews.values()].flatMap((one) => one.list);
	/** A village moved by `dx`, `dz` and renamed for its square, so its caches are its own in the save. */
	const relocated = (village: Village, dx: number, dz: number, square: string): Village => {
		const move = (value: unknown): unknown => {
			if (Array.isArray(value)) return value.map(move);
			if (!value || typeof value !== "object") return value;
			const out: Record<string, unknown> = {};
			for (const [k, v] of Object.entries(value)) out[k] = move(v);
			if (typeof out.x === "number" && typeof out.z === "number") Object.assign(out, { x: out.x + dx, z: out.z + dz });
			return out;
		};
		const moved = move(village) as Village;
		moved.id = `${square}/${village.id}`;
		moved.loot = moved.loot.map((cache) => ({ ...cache, id: `${square}/${cache.id}` }));
		// Only the home waters' villages are the ones the missions run through.
		moved.story = false;
		return moved;
	};
	let roamedAt = -10;
	const roam = () => {
		// Something fast (the seaplane makes 18 units a second) is looked ahead of: the squares round where it will be in
		// ten seconds are planted as well as the ones round where it is, and looked for twice as often, so a village is
		// on the water a square and more ahead of it and never comes up under its nose.
		const riding = tugs[me.aboard];
		const fast = riding && Math.abs(riding.speed) > 6 ? riding : null;
		if (time - roamedAt < (fast ? 1 : 2)) return;
		roamedAt = time;
		const at = (tugs[me.aboard] ?? me);
		const [wx, wz] = [at.x + adrift.x, at.z + adrift.z];
		const [cx, cz] = [Math.round(wx / SEA_SQUARE), Math.round(wz / SEA_SQUARE)];
		const lead = fast ? Math.min(SEA_SQUARE, Math.abs(fast.speed) * 10) : 0;
		const [ax, az] = fast ? [Math.round((wx + Math.cos(fast.heading) * lead) / SEA_SQUARE), Math.round((wz + Math.sin(fast.heading) * lead) / SEA_SQUARE)] : [cx, cz];
		const wanted = new Set<string>();
		for (const [mx, mz] of [[cx, cz], [ax, az]] as const) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) wanted.add(`${mx + dx},${mz + dz}`);
		for (const key of wanted) {
			const [sx, sz] = key.split(",").map(Number) as [number, number];
			if ((sx === 0 && sz === 0) || villageViews.has(key)) continue;
			const [ox, oz] = [sx * SEA_SQUARE, sz * SEA_SQUARE];
			// Another sea's land may not be standing yet: where it will be is asked of every sea's plan. Each village is
			// built as the sea it stands in builds them.
			const planned = planVillages(villageSeed + sx * 7919 + sz * 104729, { reach: 95, count: 4, isLand: (x, z) => scenery.ground(x + ox, z + oz) !== null || scenery.blocked(x + ox, z + oz), keepClear: [], lift: villageLift, style: (x, z) => villageStyleAt(x + ox, z + oz) });
			const near = allVillages();
			addVillages(
				key,
				planned.map((v) => relocated(v, ox, oz, key)).filter((v) => near.every((o) => Math.hypot(o.x - v.x, o.z - v.z) > 30)),
			);
		}
		for (const [key, one] of villageViews) {
			if (key === "home") continue;
			const [sx, sz] = key.split(",").map(Number) as [number, number];
			if (Math.abs(sx - cx) > 2 || Math.abs(sz - cz) > 2) {
				one.view.dispose();
				one.people.dispose();
				villageViews.delete(key);
			}
		}
	};
	const villages = {
		near: (x: number, z: number, reach: number) => [...villageViews.values()].flatMap((one) => one.view.near(x, z, reach)),
		take: (id: string) => [...villageViews.values()].some((one) => one.view.take(id)),
		shift: (dx: number, dz: number) => {
			for (const one of villageViews.values()) {
				one.view.shift(dx, dz);
				one.people.shift(dx, dz);
			}
		},
		dispose: () => {
			for (const one of villageViews.values()) {
				one.view.dispose();
				one.people.dispose();
			}
			villageViews.clear();
		},
		/** The villagers and their boats about their day, drawn round wherever the colonist is; and the smoke of the nearest village's chimneys. */
		tick: (dt: number) => {
			const at = (tugs[me.aboard] ?? me);
			const near = { x: at.x + adrift.x, z: at.z + adrift.z };
			// By day they work, at dusk they come to the hearth, at night and in a storm they are indoors.
			const light = lightOf(cycle);
			const routine: Routine = weather === "Storm" || light === "night" ? "home" : light === "dusk" ? "gather" : "work";
			const eye = me.aboard < 0 && !me.wet ? { x: me.x + adrift.x, z: me.z + adrift.z } : null;
			for (const one of villageViews.values()) {
				one.people.tick(Date.now() / 1000 + villageSkew, dt, near, { routine, eye });
				one.view.smoke(time, near, weather === "Storm" ? 1 : weather === "Windy" ? 0.6 : 0.15);
			}
		},
		/** Someone near enough to talk to, in the world's frame. */
		person: (x: number, z: number, reach = 0.45) => {
			for (const one of villageViews.values()) {
				const found = one.people.nearest(x, z, reach);
				if (found) return found;
			}
			return null;
		},
		hold: (id: string | null) => {
			for (const one of villageViews.values()) one.people.hold(id);
		},
		roster: (village: string) => {
			for (const one of villageViews.values()) {
				const found = one.people.roster(village);
				if (found) return found;
			}
			return null;
		},
	};
	const finds = createHarvest(scene, { climate: climate.id, ground: scenery.ground, solid: scenery.solid, floor: (x, z) => solid.heightAt(x, z), shoals: seabed.shoals(), taken: world.harvest, wreck: wreckAt, meadows: scenery.meadows() });
	const lurkers = createLurkers(scene, { ground: scenery.ground, solid: scenery.solid, treeLine: scenery.treeLine });
	// The open water's own life, out in the world about the town (pelagic.ts).
	const pelagic = createPelagic(scene, { climate: () => (seaNow.first.life === null && seaNow.share > 0.6 ? "none" : (seaNow.first.life ?? climate.id)), splash: (size, x, z) => audio.splash(size, { x: x - adrift.x, y: 0, z: z - adrift.z }) });
	// The sea's legends (mythworld.ts): what each meeting says is answered further down, once there is news to say it with.
	let mythSaid: (event: MythSaid) => void = () => {};
	const myth = createMyth(scene, { said: (event) => mythSaid(event), sound: (what, at) => audio.myth(what, at) });
	// The sky over the open water: the night's band of stars and its shooting stars, and a rainbow after rain (vista.ts).
	const vista = createVista(scene);
	mythGround = myth.ground;
	/** What that life goes by this frame: the clock, the drift, the eye, the town, any swimmer and boats, the night and the sea. */
	const lifeAround = (night: number): Around => {
		const home = raft.bounds();
		const at = tugs[me.aboard] ?? me;
		return {
			time,
			drift: adrift,
			eye: scene.camera.position,
			focus: { x: at.x, z: at.z, radius: 2.5 },
			town: home,
			night,
			calm,
			swimmer: me.wet && me.aboard < 0 ? { x: me.x, y: -me.depth, z: me.z } : null,
			boats: tugs.filter((tug) => tug.placed !== false).map((tug) => ({ x: tug.x, z: tug.z, heading: tug.heading, speed: Math.abs(tug.speed), up: (tug.alt ?? 0) - (tug.depth ?? 0), size: scaleOf(me.vessel) })),
			// Land, or ground (an island's flank, the seabed) nearer the surface than a school swims (solid.ts).
			land: (x, z) => ground(x - adrift.x, z - adrift.z) !== null || solid.heightAt(x, z) > -SCHOOL_DEPTH,
		};
	};
	/** How high each boat's masthead stands over the sea, world units: where the storm's fire shows. */
	const MASTHEAD: Record<string, readonly [up: number, forward: number]> = { tug: [0.735, 0.084], dinghy: [0.48, 0.07], skiff: [0.3, 0], speedboat: [0.32, 0], jetski: [0.24, 0], sub: [0.3, 0], plane: [0.34, 0] };
	/** How hard it is blowing, 0 fair to 1 the heart of a storm: a storm is half of that anywhere, and all of it at its heart. */
	let stormNow = 0;
	/** Whoever might meet one of the sea's legends: the player, wherever they are. */
	const mythWho = (): Witness | null => {
		const tug = tugs[me.aboard];
		if (tug) return (tug.alt ?? 0) > 0.05 ? null : { x: tug.x, z: tug.z, heading: tug.heading, speed: Math.abs(tug.speed), afloat: (tug.depth ?? 0) > 0.05 ? "sub" : "boat", depth: tug.depth ?? 0, mast: MASTHEAD[me.vessel]?.[0] ?? 0.4, stepped: MASTHEAD[me.vessel]?.[1] ?? 0 };
		if (me.move) return null;
		return { x: me.x, z: me.z, heading: 0, speed: me.wet ? Math.hypot(me.vx, me.vz) : Math.hypot(me.wx, me.wz), afloat: me.wet ? "swim" : me.ashore ? "shore" : "deck", depth: me.wet ? me.depth : 0, mast: 0 };
	};
	const gazing = new THREE.Vector3();
	const mythAround = (night: number): MythAround => {
		const home = raft.bounds();
		scene.camera.getWorldDirection(gazing);
		return { time, drift: adrift, eye: scene.camera.position, gaze: { x: gazing.x, z: gazing.z }, night, storm: stormNow, day, climate: climate.id, home: { x: home.x + adrift.x, z: home.z + adrift.z }, who: mythWho(), depthAt: (x, z) => -floorAt(x, z), land: (x, z) => ground(x - adrift.x, z - adrift.z) !== null, still: keepStill?.() ?? false, biome: (x, z) => biomeAt(x + origin[0], z + origin[1]).id };
	};
	/** The base's one mood (0–1), the seconds it has been unhappy, and when it last showed it. An older save's households are taken at their average. */
	const townMood = { mood: save?.mood?.[0] ?? 0.72, sad: save?.mood?.[1] ?? 0, cried: 0 };

	let day = shared?.day ?? save?.day ?? 1;
	// `?t=0.8` opens at that point in the day, for looking at night.
	let cycle = shared?.cycle ?? save?.cycle ?? (Number(QUERY.get("t")) || map.opens);
	/** The kinds of thing built once already: the first of each is marked with Renown. */
	const builtOnce = new Set<string>(save?.built ?? []);
	const marks = { size: save?.marks?.[1] ?? -1 };
	/** Renown: what every kind of progress adds to (renown.ts). Said on the news line as it is gained. A save from when there were two ways to play starts with its Colonist's experience. */
	const renown = createRenown(shared?.renown ?? save?.renown ?? Math.round((world.body?.xp ?? 0) / 8), (label, amount) => {
		ui.news(`${label} · Renown +${amount}`, "good");
		dirty = true;
	});
	let residents = 0;
	/** The seabed build in hand: the next tap on the bottom (or, for a foundation or an anchor, on a deck) builds it. */
	let tool: SeabedId | null = null;
	/**
	 * What has been built on the seabed. `x`, `z` are in the town's own metres, kept in step with where the thing lies in
	 * the world (`wx`, `wz`) as the town drifts over it. One tied to a deck (`deck` ≥ 0) goes with the town instead.
	 * `at` is where its model stands in the world; null while it is hauled up.
	 */
	const sunk: { kind: SeabedId; x: number; z: number; wx: number; wz: number; deck: number; held: number; at: { x: number; z: number } | null }[] = (save?.seabed ?? []).map(([kind, wx, wz, deck], n) => ({
		kind,
		x: wx - adrift.x,
		z: wz - adrift.z,
		wx,
		wz,
		deck,
		held: save?.oil?.[n] ?? 0,
		at: null,
	}));
	let anchorsUp = save?.anchorsUp ?? false;
	/** The `deck` of an anchor or a foundation tied to what is built with the kit: it goes with the town as one under a deck does. */
	const KIT_TIED = -2;
	const tied = (b: { deck: number }) => b.deck >= 0 || b.deck === KIT_TIED;
	/** Stands each seabed build's model where it lies now; an anchor hauled up has none. */
	const stand = (b: (typeof sunk)[number]) => {
		const down = !(b.kind === "anchor" && anchorsUp);
		if (b.at && (!down || Math.hypot(b.at.x - b.wx, b.at.z - b.wz) > 1.2)) {
			seabed.remove(b.at.x, b.at.z);
			b.at = null;
		}
		if (down && !b.at) {
			b.at = { x: b.wx, z: b.wz };
			seabed.place(b.kind, b.wx, b.wz);
		}
	};
	/** What on the seabed still serves the town: within reach of its edge, or tied to one of its decks. Worked out with the areas. */
	let serving: typeof sunk = [];
	const sunken = (kind: string) => (rateBed(), serving.filter((b) => (b.kind as string) === kind));
	/** Reefs: habitats and coral nurseries both shelter fish, unless mining or a rig has spoiled them. */
	const reefs = () => (rateBed(), bed.reefs);
	/** Food kept from fishing by hand, and when the net was last cast. */
	let larder = save?.larder ?? 0;
	/** What waits in each fish pen (fish) and dredge's hopper (ore), by the part's key: filled a shift at a time. */
	const hoppers = new Map<string, number>((save?.hoppers ?? []).filter(([key, n]) => typeof key === "string" && Number.isFinite(n) && n > 0));
	let lastCast = -100;
	/** What has been found and read, and what was answered to a favour. `telling` is the card that is up. */
	const told = shared?.story ?? save?.story;
	const story = { seen: new Set<string>(told?.seen ?? []), choices: { ...(told?.choices ?? {}) } as Choices };
	let telling: Beat | null = null;
	let nextBeat = 0;
	let lastTold = 0;
	/** What the seabed gives the base, worked out again whenever the base or the seabed changes. */
	let bedStale = true;
	const bed = { reefs: 0, kelp: 0, fouled: 0 };
	/** What the parts built on the grid give the town a shift (economy.ts `kitSupply`), and the bunks among them: until they are set up, below, only the saved bunks, so a load keeps who sleeps in them. */
	const savedBeds = partsOfSave(save?.kit).reduce((sum, row) => sum + (partOf(String(row[3]))?.sleeps ?? 0), 0);
	let builtNow = (): KitSupply & { beds: number } => ({ power: 0, draw: 0, food: 0, grown: 0, beds: savedBeds });
	/** What the tiers and the favours count of what is built with the kit (set up once the grid is, below). */
	/** A beacon lit over the base (set further down, with the parts' places). */
	let beaconLit = () => false;
	let kitTally = (): { cells: number; machines: number; afloat: boolean; below: number; counts: Map<string, number>; dry: Map<string, number> } => ({ cells: 0, machines: 0, afloat: false, below: 0, counts: new Map(), dry: new Map() });
	/** Whether a build belongs to this climate: one marked `only` for another cannot go up here. */
	const allowed = (kind: object) => {
		const only = "only" in kind ? (kind.only as string | undefined) : undefined;
		return !only || only === climate.id;
	};
	const sunkCost = (kind: SeabedId) => (mode.creative ? 0 : Math.round((SEABED.find((k) => k.id === kind)?.cost ?? 0) * mode.prices));
	let time = OPENS;
	let dirty = true;
	// The game's clock starts at OPENS on its first frame (`ticking`), however long the page has been open, so what is
	// counted from here is counted from the game's opening, not the page's: a world carried on takes up its shift, its
	// visitor and its next disaster where the save left them.
	const due = dueFrom(save?.due, { shift: SHIFT, incident: 90, disaster: 200 });
	/** What is to happen later, on the game's clock. */
	const timers = createTimers();
	let lastSave = OPENS;
	let lastShift = OPENS + due.shift - SHIFT;
	let shiftsPaid = 0;
	let size = { width: 1, height: 1 };
	let weather: Weather = QUERY.get("weather") === "storm" ? "Storm" : "Clear";
	let weatherUntil = 50;
	let calm = map.calm;
	/** The player's own hand on the sea: wave height against the climate's, and a weather they've asked for. */
	let waves = 1;
	let forced: Weather | null = null;
	/** What hangs over the town, each until a time; and when the sea next does something. */
	const hanging: (Effect & { until: number })[] = [];
	// `?events=1` brings the first disaster on at once, for testing.
	let nextDisaster = QUERY.get("events") ? 25 : OPENS + due.disaster;
	let surge = due.wave === undefined ? 0 : OPENS + due.wave;
	let below = false;
	const boats: { boat: ReturnType<typeof createBoat>; x: number; z: number; ux: number; uz: number; start: number }[] = [];
	/** The fleet: each tug, the pontoon it is working (-1 when idle) and its tow line. */
	type Tug = Hull & {
		placed: boolean;
		job: number;
		/** Sent to its job by hand: it waits by a platform the yard has not finished. */
		sent: boolean;
		boat: ReturnType<typeof createBoat>;
		line: THREE.Line;
		/** The colonist's tug, whistled for: where it is to come to. */
		called: { x: number; z: number } | null;
		/** How far under the surface it is: only a sub goes down. */
		depth?: number;
		/** Height above the still sea and how fast it is rising: off the top of a big wave it leaves the water. */
		y?: number;
		vy?: number;
		/** The sea's height under it last frame, and how long it has been in the air. */
		sea?: number;
		air?: number;
		/** A seaplane in the air: how high it flies above the still sea; 0 on the water. */
		alt?: number;
		/** An aircraft's whole attitude while she flies free (aero.ts), so she can loop and roll; and how much of the swell her hull rides (1 on the water, 0 up in the air or a hovercraft over land). */
		att?: THREE.Quaternion;
		ridden?: number;
		/** When it went over, while it lies hull-up; and how far it is rolled now, radians (π is keel to the sky). */
		upset?: number;
		roll?: number;
	};
	const tugs: Tug[] = [];
	/** The player seen from above instead of through their own eyes: the planning view. Only the view changes. */
	let above = false;
	/**
	 * The boat a colonist has out. A new one starts in the solar skiff; a world saved before boats burned fuel had the
	 * tug, and keeps it; and a test may ask to be given any boat, with full tanks, from the start (`?boat=tug`).
	 */
	const askedBoat = ((asked) => (asked && asked in VESSELS ? (asked as VesselId) : null))(QUERY.get("boat"));
	const fuelKept = world.body?.fuel;
	const givenBoats = new Set<VesselId>([...(fuelKept?.given ?? []), ...(world.body && !fuelKept ? (["tug"] as const) : []), ...(askedBoat ? [askedBoat] : [])]);
	const startVessel: VesselId = fuelKept?.vessel ?? askedBoat ?? (world.body ? "tug" : "skiff");
	const me = {
		/** In the water, and how far under its surface; or on the land. */
		wet: false,
		depth: 0,
		ashore: false,
		/** Up or down in the water, −1 to 1; coming up without being asked; and holding a dolphin's fin, and the way it tows. */
		up: 0,
		rising: false,
		towed: false,
		hx: 1,
		hz: 0,
		/** A hop over a rail or a climb up a ladder under way: the eye goes from one place to another, and then something happens. */
		move: null as null | { since: number; lasts: number; from: { x: number; y: number; z: number }; to: { x: number; y: number; z: number }; arc: number; then: () => void },
		/** Where the eye was last frame, eased; when the net was last thrown into a shoal; and whether this trip ashore began by day. */
		eye: 0,
		netted: -10,
		trip: false,
		x: 0,
		z: 0,
		aboard: -1,
		moving: 0,
		mesh: null as Body | null,
		/** How they are moving through the water and over the ground, metres a second; where the stroke is in its beat; how far the legs have gone; and whether Shift is down. */
		vx: 0,
		vy: 0,
		vz: 0,
		wx: 0,
		wz: 0,
		stroke: 0,
		strode: 0,
		bob: 0,
		sprint: false,
		facing: 0,
		/** Something under the hand that takes a moment: the find, when it began and how long it takes. */
		work: null as null | { id: number; since: number; lasts: number; label: string; beat: number },
		/** The tug's trawl is out; the crane is lifting, and what and since when. */
		trawl: false,
		lift: null as null | { id: number; crate: number; since: number },
		/** Working the tug's crane by hand: how far it is swung (radians, toward port), how far out it reaches (0 folded to 1 at full stretch). */
		crane: null as null | { slew: number; reach: number },
		/** Which of their boats the colonist has out, and the dinghy's boom as trimmed. */
		vessel: startVessel,
		boom: 0,
		/** Asleep in the bunk since. */
		asleep: -1,
		/** The wheel and throttle, or the legs: right and ahead, each −1 to 1. A test can hold them. */
		ix: 0,
		iy: 0,
		held: null as { ix: number; iy: number } | null,
		bumped: 0,
		/** Height over the planks of the decks: the top of what is built that they stand on. */
		y: 0,
	};
	const line = () => {
		const made = scene.adopt(
			new THREE.Line(
				new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)),
				new THREE.LineBasicMaterial({ color: 0x1a1c20 }),
			),
		);
		made.visible = false;
		return made;
	};
	// A new base is the castaway alone: the starter raft's bunk is theirs until somebody comes by the radio or a friend's visit.
	let settlers = save?.settlers ?? 0;
	/** Campfires ashore, in the world's metres: each burns until a time on the world's clock. */
	const fires: { wx: number; wz: number; until: number; mesh: THREE.Object3D; lit: boolean }[] = [];
	/** The wreck's crates already brought up. */
	const lifted_ = new Set<number>(save?.crates ?? []);
	/** Where the player has been within sight of, on a coarse grid over the world: the chart's fog. */
	const CHART = { half: 140, cells: 56, sight: 24 } as const;
	const seen = new Uint8Array(CHART.cells * CHART.cells);
	{
		const packed = world.body?.chart ?? "";
		for (let n = 0; n < seen.length && n < packed.length * 6; n++) seen[n] = ((packed.charCodeAt(Math.floor(n / 6)) - 48) >> (n % 6)) & 1;
	}
	/** The fog as a string: six cells to a character. */
	const packSeen = () => {
		let out = "";
		for (let n = 0; n < seen.length; n += 6) {
			let bits = 0;
			for (let k = 0; k < 6; k++) bits |= (seen[n + k] ?? 0) << k;
			out += String.fromCharCode(48 + bits);
		}
		return out;
	};
	/** Warmth in cold water, 100 to 0, and seconds spent at 0. */
	let warmth = 100;
	let frozen = 0;
	/** A shark fight: the moment to strike that is open, good blows landed so far, and until when a wasted blow leaves the arm useless. */
	const fight = {
		cue: null as null | { opens: number; closes: number; round: number; ran: boolean; rung: boolean },
		hits: 0,
		locked: 0,
		/** When a blow was asked for a moment before it could count: it is struck as the moment opens. */
		early: null as number | null,
		/** For tests: how many times the soft tick (the ring is up) and the bright one (strike now) have been played, and how late after the moment opened the last bright one was. */
		tells: 0,
		rings: 0,
		rangLate: 0,
	};
	/** A blow may be asked for this long before its moment and still be struck as it opens; a wasted one leaves the arm out of place this long. */
	const [COUNTER_EARLY, COUNTER_MISS] = [0.2, 0.35];
	/** What was asked for while a vault or a climb was under way, and when: done as it ends, if that is soon enough. */
	let asked: { what: Act; at: number } | null = null;
	const ACT_KEPT = 0.25;
	/** A clean blow holds the world still for a moment, so it is felt to land: seconds of that hold left, and how slowly the clock runs through it. */
	let hitstop = 0;
	const [HITSTOP, HITSTOP_PACE] = [0.08, 0.05];
	/** The view's trauma as the last frame began: a knock that raises it far enough in one frame holds the world as a blow does (feel.ts). */
	let traumaWas = 0;
	/** The hidden things found in this world (eggs.ts): true the first time one is found, and false ever after. */
	const foundEgg = (id: string) => {
		const found = (world.eggs ??= []);
		if (found.includes(id)) return false;
		found.push(id);
		dirty = true;
		return true;
	};
	/** The last edge of a deck stood at with open water past it, and when; and when Jump was pressed with no edge to go over yet. */
	let edgeSeen: { x: number; z: number; high: boolean; at: number } | null = null;
	let jumpAsked: number | null = null;
	/** In a race with friends: the share of its way the player's craft is given, a little over 1 behind the leader and a little under it in the lead (race.ts `bandOf`). */
	let racePace = 1;
	/** Seconds before the bite that a blow at a charging shark counts (a little less each time it comes again), and how slow the sea runs meanwhile. */
	/** What pulls a boat back down off a wave, in world units a second a second: lighter than real gravity, so a big sea
 * taken fast gives a proper flight. */
	const AIR_PULL = 1.3;
	/** For tests: how deep into a storm to take the sea, whatever the forecast says. */
	let stormForce: number | null = null;
	/** The longest flight off a wave so far, seconds. */
	let longestAir = 0;
	/** How near the boat is to going over: it builds in a hard turn at speed in a big sea and goes over past 1. */
	let tipping = 0;
	let landedBadly = false;
	/** How much each boat takes before it goes over: a tug is hard to roll, a jet ski easy. */
	const STEADY: Record<VesselId, number> = { tug: 3.4, dinghy: 1.6, skiff: 1.7, speedboat: 2.1, jetski: 1.5, sub: 2.6, plane: 1.9, mbr2: 2.2, be12: 3, be200: 3.2, lun: 5, blimp: 9, v6: 9, hover: 1.4, srn6: 2.8 };
	/** Over she goes: the boat rolls hull-up and whoever is aboard goes in beside it. E beside it rights it again, and it
	 * rights itself after a while. Nothing is lost by it, and in Creative as in anything else nobody is hurt. */
	const capsize = (tug: (typeof tugs)[number]) => {
		if (tug.upset !== undefined) return;
		tug.upset = time;
		tipping = 0;
		ui.news("Capsized: swim to her and E rights her", "bad");
		audio.capsize({ x: tug.x, y: 0, z: tug.z });
		audio.plunge(1.6);
		follow.kick(0.85);
		scene.ripple(tug.x, tug.z, 2);
		me.crane = null;
		me.trawl = false;
		jump();
		// Hard against land there is nowhere to go in: she comes back up where she is.
		if (me.aboard === 0) tug.upset = undefined;
	};
	/** Chests put down about the world: where each stands, what is in it, and its mesh. */
	type Chest = { id: string; at: ChestSpot; yaw: number; items: Map<string, number>; mesh: THREE.Mesh };
	const chestShape = chestGeometry();
	const chestPaint = scene.shader(STILL, FRAGMENT);
	const chests: Chest[] = [];
	const addChest = (save: ChestSave) => {
		const mesh = scene.adopt(new THREE.Mesh(chestShape, chestPaint));
		mesh.name = "chest";
		const chest: Chest = { id: save.id, at: save.at, yaw: save.yaw, items: new Map(save.items), mesh };
		chests.push(chest);
		return chest;
	};
	for (const save of chestsFrom(world.chests)) addChest(save);
	/** Where a chest is now, in the town's frame, and how it is turned; null when it cannot be seen (its boat upturned or
	 * gone). */
	const chestPlace = (chest: Chest): { x: number; y: number; z: number; yaw: number } | null => {
		const at = chest.at;
		if (at.on === "land") {
			const [x, z] = [at.x - adrift.x, at.z - adrift.z];
			return { x, y: ground(x, z) ?? 0, z, yaw: chest.yaw };
		}
		if (at.on === "deck") {
			// On a deck built with the kit (deck −1): where it stands in the town's frame, on the floor it was set on, riding
			// the swell with it. One left on a hex deck (an old save's) went with the decks.
			if (at.deck >= 0) return null;
			const [x, z] = [at.dx, at.dz];
			return { x, y: raft.heightAt(x, z, raft.deckChop()) + FREEBOARD + at.y, z, yaw: chest.yaw };
		}
		const tug = tugs[0];
		if (!tug || tug.upset !== undefined || Math.abs(tug.roll ?? 0) > 0.3) return null;
		const [c, s] = [Math.cos(tug.heading), Math.sin(tug.heading)];
		const [x, z] = [tug.x + c * at.ahead - s * at.side, tug.z + s * at.ahead + c * at.side];
		// The height of the boat's floor where chests are lashed, in its model's units (each is drawn at its `scaleOf`).
		const deck = scaleOf(me.vessel) * (({ tug: TUG_DECK, dinghy: 0.02, skiff: 0.02, speedboat: 0.08, jetski: 0.1, sub: 0.6, plane: 0.12 } as Partial<Record<VesselId, number>>)[me.vessel] ?? Math.max(0, slingOf(me.vessel)?.[1] ?? 0));
		// Where the boat's floor is drawn at that point: the swell under her middle (as much of it as a sub rides) and her
		// tilt across to it, as her shader lifts her, and any height she is flying at off a crest.
		const surface = raft.heightAt(tug.x, tug.z, 1);
		const tilt = raft.slopeAt(tug.x, tug.z, 1);
		const share = me.vessel === "sub" ? subRide(tug.depth ?? 0, calm) : (tug.ridden ?? 1);
		const lift = share * (surface + tilt.x * (x - tug.x) + tilt.z * (z - tug.z));
		const flying = (tug.depth ?? 0) > 0.02 ? 0 : Math.max(0, (tug.y ?? surface) - surface * share);
		return { x, y: lift - (tug.depth ?? 0) + flying + deck, z, yaw: -tug.heading + chest.yaw };
	};
	const placeChests = () => {
		for (const chest of chests) {
			const at = chestPlace(chest);
			chest.mesh.visible = at !== null;
			if (!at) continue;
			chest.mesh.position.set(at.x, at.y, at.z);
			chest.mesh.rotation.y = at.yaw;
		}
	};
	/** The chest within reach: aboard, one lashed on the boat; on foot, the nearest standing near enough. */
	const chestNear = () => {
		if (me.wet || me.move) return null;
		if (me.aboard >= 0) return chests.find((c) => c.at.on === "boat") ?? null;
		let best: Chest | null = null;
		let d = CHEST_REACH;
		for (const chest of chests) {
			const at = chestPlace(chest);
			if (!at || chest.at.on === "boat") continue;
			const far = Math.hypot(at.x - me.x, at.z - me.z);
			if (far < d) [best, d] = [chest, far];
		}
		return best;
	};
	/** Where a new chest would go: a step in front, on whatever is underfoot there; null where none can stand. */
	const chestSpot = (): ChestSpot | null => {
		if (me.wet || me.move) return null;
		if (me.aboard >= 0) {
			const onBoat = chests.filter((c) => c.at.on === "boat").length;
			if (onBoat >= CHESTS_PER_BOAT || me.vessel === "sub" || VESSELS[me.vessel].floats) return null;
			// Lashed on the afterdeck, amidships, forward of the console, behind the seats or on a float, in model units.
			const [aft, beam] = ({ tug: [-0.72, 0.2], dinghy: [-0.12, 0.1], skiff: [0.26, 0.1], speedboat: [-0.5, 0.11], jetski: [-0.34, 0.05], sub: [0, 0], plane: [0.05, 0.34] } as Partial<Record<VesselId, readonly [number, number]>>)[me.vessel] ?? [slingOf(me.vessel)?.[0] ?? 0, 0.1];
			return { on: "boat", ahead: scaleOf(me.vessel) * aft, side: scaleOf(me.vessel) * beam * (onBoat ? 1 : -1) };
		}
		const yaw = follow.yaw();
		let [x, z] = [me.x - Math.cos(yaw) * 0.2, me.z - Math.sin(yaw) * 0.2];
		// Facing off the edge of a jetty or a shore, it goes down at their feet instead.
		if (me.ashore && ground(x, z) === null) [x, z] = [me.x, me.z];
		if (me.ashore) return ground(x, z) !== null ? { on: "land", x: x + adrift.x, z: z + adrift.z } : null;
		// On a deck built with the kit: a step in front if the floor goes on there at the same height, or else at their feet.
		if (!onKitDeck()) return null;
		const feet = FREEBOARD + me.y;
		const ahead = kitWorks.underfoot(x, z, feet + 0.03, GRID).top;
		if (ahead === null || Math.abs(ahead - feet) > 0.03 || kitWorks.solidAt(x, feet + 0.05, z, GRID, true)) [x, z] = [me.x, me.z];
		return { on: "deck", deck: -1, dx: x, dz: z, y: me.y, dock: false };
	};
	const chestKey = () => {
		const near = chestNear();
		if (near) return [{ key: "Enter", label: carried() > 0 ? "Put the bag in the chest" : near.items.size ? "Take from the chest" : "Chest: empty", act: "chest" as const }];
		const spot = chestSpot();
		const wood = have("wood");
		return spot && (mode.creative || wood >= CHEST_WOOD) ? [{ key: "Enter", label: spot.on === "boat" ? "Lash a chest aboard" : "Put down a chest", act: "chest" as const }] : [];
	};
	/** P: the chest in reach is filled from the bag, or emptied into it; with none in reach, one is put down. */
	const chestAct = () => {
		const near = chestNear();
		if (near) {
			hand.play("reach", 0.4);
			if (carried() > 0) {
				const n = putIn(body.bag, near.items);
				ui.news(`${n} into the chest`, "good");
			} else {
				const n = takeOut(near.items, body.bag, kit().carry);
				if (!n) return audio.deny();
				ui.news(`${n} out of the chest`, "good");
			}
			audio.dock();
			dirty = true;
			return persist();
		}
		const spot = chestSpot();
		if (!spot) return audio.deny();
		if (!mode.creative && draw("wood", CHEST_WOOD) < CHEST_WOOD) return audio.deny();
		const chest = addChest({ id: `chest-${Date.now().toString(36)}-${chests.length}`, at: spot, yaw: spot.on === "boat" ? 0 : -follow.yaw(), items: [] });
		placeChests();
		hand.play("pull", 0.5);
		audio.dock();
		ui.news(spot.on === "boat" ? "Chest lashed aboard" : "Chest put down", "good");
		dirty = true;
		persist();
		return chest;
	};
	const rightBoat = (tug: (typeof tugs)[number]) => {
		tug.upset = undefined;
		tipping = 0;
		audio.dock();
		ui.news("Righted", "good");
	};
	const [COUNTER_WINDOW, COUNTER_PACE] = [0.65, 0.5];
	let podAir = false;
	let exhale = 0;
	let vaulted = -10;
	let horned = -1000;
	/** Fish taken from each shoal since it last scattered: it gives so many, then is gone a while. */
	const netted = new Map<number, number>();
	const SHOAL_HOLDS = 5;
	let yawWas = 0;
	/** A clock the tests can run ahead of the frame's. */
	const ticking = createClock(OPENS);
	let nextCall = 35;
	/** A friend's call is on the card: nothing else may take it. */
	let calling = false;
	const guests: { mesh: Body; until: number }[] = [];
	const addTug = () => {
		tugs.push({ x: 0, z: 0, heading: 0, speed: 0, turn: 0, kx: 0, kz: 0, placed: false, job: -1, sent: false, boat: createBoat(scene, "tug"), line: line(), called: null });
	};
	addTug();

	/** The fleet the base keeps: the player's own boat. */
	const crew = () => {
		while (tugs.length < 1) addTug();
	};
	/** What on the seabed still serves the base, and what its reefs and kelp are worth: worked out once after every change. */
	const rateBed = () => {
		if (!bedStale) return;
		bedStale = false;
		// What the base has drifted away from serves it no longer.
		const b0 = raft.bounds();
		serving = sunk.filter((b) => tied(b) || Math.hypot(b.x - b0.x, b.z - b0.z) <= b0.radius + SEABED_REACH);
		// The seabed: reefs and kelp that a rig has spoiled count for nothing, or for half.
		bed.reefs = bed.kelp = bed.fouled = 0;
		for (const b of serving) {
			const foul = spoiled(b, serving);
			if (foul) bed.fouled++;
			if ((b.kind === "habitat" || b.kind === "coral") && !foul) bed.reefs++;
			if (b.kind === "kelp") bed.kelp += (0.5 + fishHere(b.x, b.z)) * (foul ? 0.5 : 1);
		}
	};

	/** Who lives here: those who have come and have a bunk. The rest wait for a bed; nobody is sent away for want of one. */
	const census = () => {
		bedStale = true;
		crew();
		residents = Math.min(settlers, builtNow().beds);
	};
	const fishLeft = () => hanging.reduce((m, e) => m * (e.fish ?? 1), 1);
	/** The base as the kit-only flow sees it, just now (economy.ts `kitFlowOf`). */
	const baseNow = (): Base => {
		return {
			residents,
			sun: sunOf(climate, weather === "Storm"),
			wind: WIND[weather],
			daylight: daylightOf(cycle),
			kit: builtNow(),
			kelp: bed.kelp,
			rigs: sunken("rig").length,
			larder,
		};
	};
	/** This shift's power, food and water: refreshed every frame and on every payday. */
	let flow: KitFlow = kitFlowOf({ residents: 0, sun: 1, wind: 1, kelp: 0, rigs: 0 });
	const homeOnScreen = new THREE.Vector3();
	/** Where home is on the screen: the middle of the starter raft. */
	const at = () => {
		const c = homeSpot();
		homeOnScreen.set(c.x, FREEBOARD, c.z).project(scene.camera);
		return { x: ((homeOnScreen.x + 1) / 2) * size.width, y: ((1 - homeOnScreen.y) / 2) * size.height };
	};

	/** The size of what is built: cells of kit deck, and machines at work with what stands on the seabed. */
	const cellsAll = () => kitTally().cells;
	const machinesAll = () => kitTally().machines + sunk.length;
	/** Size added for tests (`testSize`), as if that much more had been built. */
	let grownBy = 0;
	/** The size of what is built (size.ts): cells of deck and machines, as one number. */
	const sizeNow = () => sizeOf(cellsAll(), machinesAll()) + grownBy;
	/** Whether the base was under `WAVE_SIZE` when last counted: null before the first count. */
	let small: boolean | null = null;
	/** Something of a kind built: the first of each kind is marked with Renown. */
	const raised = (kind: string) => {
		if (builtOnce.has(kind)) return;
		builtOnce.add(kind);
		renown.gain(RENOWN.build, `First ${titleOf(kind)}`);
		dirty = true;
	};
	/** Marks of size passed, each paid once in Renown. A base counted for the first time is taken as it stands. */
	const growth = () => {
		// The sea leaves a base that has just grown past a raft alone for a day: the first wave comes no sooner.
		const big = sizeNow() >= WAVE_SIZE;
		if (small === true && big) nextDisaster = Math.max(nextDisaster, time + DAY_SECONDS);
		small = !big;
		const passed = marksPassed(sizeNow());
		if (marks.size < 0) return void (marks.size = passed);
		if (passed > marks.size) {
			renown.gain(RENOWN.size * (passed - marks.size), `Size ${sizeNow()}`);
			marks.size = passed;
		}
	};
	/** What is built is counted again: the shift's flow, and the marks of size passed. */
	const settle = () => {
		flow = kitFlowOf(baseNow());
		growth();
	};

	/** What is built with the kit, as a box across the water: found once the kit is (below). */
	let kitBox = (): readonly [number, number, number, number] | null => null;
	const raft = createSwell({ calm: () => calm, origin: site, around: () => kitBox() });
	const follow = createFollow(scene.camera, raft.bounds(), keepStill);
	/** Home: where the colonist wakes, the drones hang and the boat comes back to. The middle of the starter raft, or of what stands of the kit's first structure. */
	let homeSpot = (): { x: number; z: number } => ({ x: site.x, z: site.z });
	// A new base's anchor is tied to its starter raft: down off the raft's open edge, its chain to the kit.
	if (!save) {
		const [x, z] = [site.x, site.z - 0.45];
		sunk.push({ kind: "anchor", x, z, wx: x + adrift.x, wz: z + adrift.z, deck: KIT_TIED, held: 0, at: null });
	}
	for (const b of sunk) stand(b);
	census();
	flow = kitFlowOf(baseNow());

	// ── Drift ────────────────────────────────────────────────────────────────────────────────────────────────────────
	const smooth = (a: number, b: number, v: number) => {
		const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
		return t * t * (3 - 2 * t);
	};
	/** The current where the town is: it swings round slowly with the days, runs harder in wind and storm, and turns back toward the middle of the map at its edge. */
	const stream = () => {
		const clock = (day + cycle) * DAY_SECONDS;
		const angle = 0.6 + 1.3 * Math.sin(clock / 97 + 1.1) + 0.8 * Math.sin(clock / 41 + 2.3);
		const pace = CURRENT * (0.75 + 0.25 * Math.sin(clock / 63)) * CURRENT_IN[weather];
		let [vx, vz] = [pace * Math.cos(angle), pace * Math.sin(angle)];
		const b = raft.bounds();
		const [wx, wz] = [b.x + adrift.x, b.z + adrift.z];
		const far = Math.hypot(wx, wz);
		const back = smooth(CURRENT_EDGE[0], CURRENT_EDGE[1], far);
		// A lake has no current.
		if (homeSafe) return { vx: 0, vz: 0 };
		if (back > 0) [vx, vz] = [vx * (1 - back) - (wx / far) * pace * 1.2 * back, vz * (1 - back) - (wz / far) * pace * 1.2 * back];
		return { vx, vz };
	};
	/** What holds the town: each anchor that is down and each foundation holds so many platforms. */
	const holding = () => {
		const anchors = sunk.filter((b) => b.kind === "anchor").length;
		const piles = sunk.filter((b) => b.kind === "foundation").length;
		const hold = FOUNDATION_HOLDS * piles + (anchorsUp ? 0 : ANCHOR_HOLDS * anchors);
		// What must be held: what is built with the kit, a platform to each ten cells of it.
		const need = Math.ceil(kitTally().cells / PLATFORM_CELLS);
		return { anchors, piles, hold, need, share: Math.min(1, hold / Math.max(1, need)) };
	};
	type Way = "Anchored" | "Dragging" | "Adrift" | "Aground" | "Pushed";
	const way = { vx: 0, vz: 0, state: "Anchored" as Way, since: -10, rated: -10, gone: 0, told: false };
	/** A tug's shove on the town, in metres a second. */
	const push = { x: 0, z: 0 };
	/** Which way the land lies from the town moved by `dx`, `dz`: the sum of the ways to each point round its edge that is on land or too near it, and how many there are. */
	const landward = (dx: number, dz: number) => {
		const b = raft.bounds();
		const [x, z] = [b.x + adrift.x + dx, b.z + adrift.z + dz];
		const to = { x: 0, z: 0, count: host.blocked(x, z) ? 1 : 0 };
		for (let k = 0; k < 8; k++) {
			const [ux, uz] = [Math.cos(k * 0.785), Math.sin(k * 0.785)];
			if (!host.blocked(x + (b.radius + 3) * ux, z + (b.radius + 3) * uz)) continue;
			to.x += ux;
			to.z += uz;
			to.count++;
		}
		return to;
	};
	/** Whether the town can move by `dx`, `dz`: onto clear water, or, if it has grown against a shore, anywhere but further onto it. */
	const offLand = (dx: number, dz: number) => {
		if (landward(dx, dz).count === 0) return true;
		const now = landward(0, 0);
		return now.count > 0 && dx * now.x + dz * now.z <= 0;
	};
	/** Slides the world under the town: the seabed and the land. */
	const slide = () => {
		seabed.shift(adrift.x, adrift.z);
		scenery.shift(adrift.x, adrift.z);
		finds.shift(adrift.x, adrift.z);
		lurkers.shift(adrift.x, adrift.z);
		villages.shift(adrift.x, adrift.z);
		trash.shift(adrift.x, adrift.z);
		caveRef?.view.shift(adrift.x, adrift.z);
	};
	/** Rates the water under the town again, and says so when it has changed. */
	const rate = (quiet = false) => {
		const b = raft.bounds();
		const next = siteAt(b.x + adrift.x, b.z + adrift.z, host.blocked);
		const marks = (s: Site) => [pips(s.fish, 0.5, 1.8), pips(s.ore, 0.45, 2.1), pips(s.soil, 0.65, 1.65)];
		const [was, now] = [marks(here), marks(next)];
		here = next;
		Object.assign(map, { fish: climate.fish * here.fish, mine: climate.mine * here.ore, crops: climate.crops * here.soil, calm: climate.calm * here.calm });
		if (quiet) return;
		["Fish", "Ore", "Soil"].forEach((label, n) => {
			if (now[n] !== was[n]) ui.news(`${label} ${(now[n] ?? 0) > (was[n] ?? 0) ? "richer" : "poorer"} here: ${now[n]} of 5`, (now[n] ?? 0) > (was[n] ?? 0) ? "good" : "bad");
		});
	};
	/** One frame of the current on the town. */
	const drive = (dt: number) => {
		const h = holding();
		const slip = h.share >= 1 ? 0 : h.hold > 0 ? DRAG * (1 - h.share) : 1;
		const s = stream();
		const shoved = Math.hypot(push.x, push.z) > 0.01 && h.share < 1;
		let [mx, mz] = [(s.vx * slip + push.x * (1 - h.share)) * dt, (s.vz * slip + push.z * (1 - h.share)) * dt];
		let aground = false;
		if ((mx || mz) && !offLand(mx, mz)) {
			if (offLand(mx, 0)) mz = 0;
			else if (offLand(0, mz)) mx = 0;
			else {
				mx = mz = 0;
				aground = true;
			}
		}
		const state: Way = h.share >= 1 ? "Anchored" : aground ? "Aground" : shoved ? "Pushed" : h.hold > 0 ? "Dragging" : "Adrift";
		if (state !== way.state) {
			way.state = state;
			// Not on arriving at a base: only when it changes while it is being watched.
			if (way.told && time - way.since > 4) ui.news(state === "Anchored" ? "Anchored" : state === "Aground" ? "Aground: held by the shore" : state === "Dragging" ? `Dragging: anchors hold ${h.hold * PLATFORM_CELLS} of ${kitTally().cells} cells` : state === "Pushed" ? "The tug is pushing the base" : "Adrift", state === "Anchored" ? "good" : "bad");
			way.since = time;
		}
		way.told = true;
		if (dt > 0) [way.vx, way.vz] = [mx / dt, mz / dt];
		if (mx || mz) {
			adrift.x += mx;
			adrift.z += mz;
			// Someone in the water or on the land stays where they are in the world: the town goes on without them.
			if ((me.wet || me.ashore) && me.aboard < 0) [me.x, me.z] = [me.x - mx, me.z - mz];
			for (const b of sunk) {
				if (tied(b)) {
					// What is tied to a deck goes with the town, dragged over the bottom.
					[b.wx, b.wz] = [b.x + adrift.x, b.z + adrift.z];
					stand(b);
				} else [b.x, b.z] = [b.wx - adrift.x, b.wz - adrift.z];
			}
			// What stands where is looked at again every quarter of a metre, and the save is brought up to date.
			way.gone += Math.hypot(mx, mz);
			if (way.gone > 0.25) {
				way.gone = 0;
				bedStale = true;
				dirty = true;
			}
		}
		slide();
		if (time - way.rated > RATE_EVERY) {
			way.rated = time;
			rate();
		}
	};
	/** The drift as the readout says it. */
	const driftNow = () => {
		const h = holding();
		const speed = Math.hypot(way.vx, way.vz);
		const going = bearing(way.vx, way.vz);
		return { knots: speed * 1.94, point: speed > 1e-4 ? going.point : "", degrees: going.degrees, state: way.state, hold: h.hold, need: h.need, anchors: h.anchors, piles: h.piles, up: anchorsUp };
	};
	const anchorCost = () => sunkCost("anchor");
	/** Hauls every anchor up, or drops them where the town now lies. */
	const setAnchors = (down: boolean) => {
		if (anchorsUp === !down) return;
		anchorsUp = !down;
		for (const b of sunk) if (b.kind === "anchor") stand(b);
		audio[down ? "dock" : "castOff"]();
		bedStale = true;
		dirty = true;
	};
	/** Puts an anchor or a foundation down off what is built with the kit, at `spot` (the town's own metres). */
	const tie = (kind: SeabedId, spot: { x: number; z: number }) => {
		const b = { kind, x: spot.x, z: spot.z, wx: spot.x + adrift.x, wz: spot.z + adrift.z, deck: KIT_TIED, held: 0, at: null };
		sunk.push(b);
		stand(b);
		bedStale = true;
		dirty = true;
	};
	/** How many anchors and foundations what is built with the kit has room for: one to each platform's worth of cells. */
	const kitTieRoom = () => Math.ceil(kitTally().cells / PLATFORM_CELLS) - sunk.filter((b) => b.deck === KIT_TIED).length;
	/** Where the next anchor goes off what is built with the kit: round its edge, each a fresh way from the last. */
	const kitTieSpot = () => {
		const box = kitBox();
		if (!box) return null;
		const [x, z] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
		const turn = sunk.filter((b) => b.deck === KIT_TIED).length * 2.4;
		const [ux, uz] = [Math.sin(turn), -Math.cos(turn)];
		// Out from the middle to just past the edge of the box, the way it faces.
		const reach = Math.min((box[2] - box[0]) / 2 / Math.max(1e-3, Math.abs(ux)), (box[3] - box[1]) / 2 / Math.max(1e-3, Math.abs(uz))) + 0.3;
		return { x: x + ux * reach, z: z + uz * reach };
	};
	const sight = new THREE.Raycaster();
	/** Where a tap on the screen lands on what is built with the kit, or on the water just round it: the town's own metres, or null. */
	const kitTapSpot = (x: number, y: number) => {
		const box = kitBox();
		if (!box) return null;
		sight.setFromCamera(new THREE.Vector2((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), scene.camera);
		const { origin, direction } = sight.ray;
		if (direction.y > -0.01) return null;
		const t = (FREEBOARD - origin.y) / direction.y;
		const [px, pz] = [origin.x + direction.x * t, origin.z + direction.z * t];
		const by = 0.6;
		return px > box[0] - by && px < box[2] + by && pz > box[1] - by && pz < box[3] + by ? { x: px, z: pz } : null;
	};

	/** Where the base lies on the world's water. */
	const whereIs = () => {
		const b = raft.bounds();
		return { x: b.x + adrift.x, z: b.z + adrift.z, radius: b.radius };
	};
	const spotOn = new THREE.Vector3();
	/** Where a point on the water is on the canvas. */
	const screenOf = (x: number, z: number) => {
		spotOn.set(x, 0.2, z).project(scene.camera);
		return { x: ((spotOn.x + 1) / 2) * size.width, y: ((1 - spotOn.y) / 2) * size.height };
	};
	/** The box a deck, or a berth, centred on `c` takes on the canvas: what is said about it is written clear of it. */
	const boxOf = (c: { x: number; z: number }) => {
		const corners = [0, 1, 2, 3, 4, 5].map((n) => screenOf(c.x + Math.cos(Math.PI / 6 + (n * Math.PI) / 3), c.z + Math.sin(Math.PI / 6 + (n * Math.PI) / 3)));
		return { left: Math.min(...corners.map((p) => p.x)), top: Math.min(...corners.map((p) => p.y)), right: Math.max(...corners.map((p) => p.x)), bottom: Math.max(...corners.map((p) => p.y)) };
	};
	type Rig = (typeof sunk)[number];
	/** The whole barrels of crude waiting in a rig's tank. */
	const oilPay = (rig: Rig) => (mode.creative ? 0 : Math.floor(rig.held));
	/** Empties a rig's tank into the raft's fuel tank. */
	const pump = (rig: Rig, x: number, y: number, byDrone = false) => {
		const whole = oilPay(rig);
		if (whole < 1) return false;
		// A unit of what a rig holds is a barrel of crude: refined, it is fuel in the raft's fuel tank.
		fuelStore.oil = Math.min(STORE_MOST, fuelStore.oil + rig.held * BARREL);
		rig.held = 0;
		ui.float(`+${whole} ${whole === 1 ? "barrel" : "barrels"} of oil`, x, y, "good");
		audio.coin();
		if (!byDrone) ui.did("collect");
		dirty = true;
		return true;
	};
	/** How many rigs are at least half full and waiting. */
	const uncollected = () => sunken("rig").filter((b) => b.held >= FLAG_AT * RIG_HOLD).length;

	/** Where a point on the canvas meets the water. */
	const waterAt = (x: number, y: number) => {
		sight.setFromCamera(new THREE.Vector2((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), scene.camera);
		const { origin, direction } = sight.ray;
		if (direction.y >= -0.01 || origin.y <= 0) return null;
		const t = -origin.y / direction.y;
		return { x: origin.x + direction.x * t, z: origin.z + direction.z * t };
	};
	/** What a net thrown at a point brings in: more where the fish are thick. */
	const castYield = (x: number, z: number) => {
		const rich = fishHere(x, z);
		// The climate's water, and how thick the fish are just here: the site's own richness is already in `rich`.
		const water = climate.fish * fishLeft();
		const between = (ends: readonly [number, number]) => ends[0] + (ends[1] - ends[0]) * rich;
		return { rich, food: between(CAST_FOOD) * water, fish: mode.creative ? 0 : Math.max(1, Math.round((1 + 2 * rich) * water)) };
	};
	const netOut = () => Math.max(0, CAST_EVERY - (time - lastCast));
	/** Fishing by hand: food for the larder and a few fish for the store. */
	const cast = (wx: number, wz: number, sx: number, sy: number) => {
		const got = castYield(wx, wz);
		lastCast = time;
		larder = Math.min(LARDER, larder + got.food);
		ui.float(`+${fmt(got.food)} food`, sx, sy - 22, "good");
		// What the net brings up besides is fish into the store, to eat or to trade.
		if (got.fish) {
			body.store.set("fish", (body.store.get("fish") ?? 0) + got.fish);
			ui.float(`+${got.fish} ${itemName("fish", got.fish).toLowerCase()}`, sx, sy, "good");
		}
		audio.water();
		ui.did("fish");
		dirty = true;
		settle();
	};
	/** A tap on open water: over a rig it collects the oil; near the town it casts a net. */
	const tapWater = (x: number, y: number) => {
		if (below) return;
		const point = waterAt(x, y);
		if (!point) return;
		const rig = sunken("rig").find((b) => Math.hypot(b.x - point.x, b.z - point.z) < RIG_TAP);
		if (rig && pump(rig, x, y)) return;
		const off = offBase(point.x, point.z);
		// Over what is built after all, or far out at sea: nothing.
		if (off <= 0 || off > CAST_REACH * 2) return;
		if (off > CAST_REACH) return ui.say(`Too far out: within ${shown(CAST_REACH)} m of your base`, x, y);
		if (netOut() > 0) return ui.say(`Net is out · ${Math.ceil(netOut())} s`, x, y);
		cast(point.x, point.z, x, y);
	};
	/** Where a net goes from a deck built with the kit: over its nearest side to open water, a way out. */
	const fishingSpot = () => {
		const over = kitVaultSpot();
		if (!over) return null;
		const d = Math.hypot(over.x - me.x, over.z - me.z) || 1;
		return { x: me.x + ((over.x - me.x) / d) * (d + 1), z: me.z + ((over.z - me.z) / d) * (d + 1) };
	};
	const payday = () => {
		flow = kitFlowOf(baseNow());
		larder = Math.max(0, larder - flow.larderUsed);
		// A rig pumps into its own tank: it is not the base's until collected. One the base has drifted away from pumps nothing.
		for (const b of sunken("rig")) b.held = Math.min(RIG_HOLD, b.held + (0.5 + oreHere(b.x, b.z)) * RIG_PAY);
		fillHoppers();
		if (mode.creative) return;
		// Now and then somebody who lives here has a word to say: a favour to ask, or to thank for.
		if (residents > 0 && hash(shiftsPaid, 11) < 0.34) speak();
		settle();
	};

	/** What weighs on the base, each as how much it takes off (or adds to) the mood. */
	const pressures = () => {
		const kit = kitTally();
		const n = (id: string) => kit.counts.get(id) ?? 0;
		return {
			"Fouled water": -Math.min(FOULED_MOST, FOULED_MOOD * bed.fouled),
			[map.mood < 0 ? "Cold" : "Climate"]: map.mood,
			...kitShortages(flow),
			Storm: weather === "Storm" ? -0.07 : 0,
			Oil: -Math.min(0.12, 0.03 * sunken("rig").length),
			...Object.fromEntries(hanging.filter((e) => e.mood).map((e) => [e.label, e.mood ?? 0])),
			Green: Math.min(0.25, 0.04 * n("planter")),
			"View room": kit.below > 0 && n("glass") >= 4 ? AQUARIUM_MOOD : 0,
			Coral: Math.min(CORAL_MOST, CORAL_MOOD * sunken("coral").length),
			Services: Math.min(0.1, 0.025 * (n("desk") + n("cot"))),
			// Past 250 people a base needs a desk or a cot for every 125.
			"No services": n("desk") + n("cot") < Math.floor(residents / 125) && residents >= 250 ? -0.15 : 0,
			Signal: Math.min(0.08, 0.03 * n("mast")),
		};
	};
	const weighing = () => Object.values(pressures()).reduce((sum, v) => sum + v, 0);
	/** The mood the base deserves: where its mood is heading. */
	const deserved = (total = weighing()) => Math.min(1, Math.max(0, 0.66 + mode.mood + total));
	/** The one word the base would say is on its mind. */
	const grumble = (mood: Mood) => {
		const [worst, by] = Object.entries(pressures()).sort((a, b) => a[1] - b[1])[0] ?? ["", 0];
		if (mood === "happy" || by > -0.02) return mood === "sad" ? "Unhappy" : "Content";
		return worst;
	};

	/** Somebody packs a bag onto a boat and goes: the bunk is free for the next to come. */
	const leave = () => {
		settlers = Math.max(0, settlers - 1);
		townMood.sad = 0;
		const b = raft.bounds();
		const p = at();
		ui.float("−1", p.x, p.y - 20, "bad");
		ui.floatFace(RESIDENT, "sad", p.x, p.y - 46);
		const start = { x: b.x + b.radius + 1.4, z: b.z };
		const boat = createBoat(scene, "mover");
		boat.moveTo(start.x, start.z);
		boat.face(0);
		boats.push({ boat, ...start, ux: 1, uz: 0, start: time });
		audio.castOff({ x: start.x, y: 0, z: start.z });
		census();
		ui.bump("residents");
		dirty = true;
		if (residents === 0 && !mode.creative) ui.news("The last resident has left this base", "bad");
	};

	const feel = (dt: number) => {
		if (residents === 0) return;
		townMood.mood += (deserved() - townMood.mood) * (1 - Math.exp(-dt / MOOD_LAG));
		if (moodOf(townMood.mood) !== "sad") {
			townMood.sad = Math.max(0, townMood.sad - dt * 0.5);
			return;
		}
		townMood.sad += dt;
		if (time - townMood.cried > 9) {
			townMood.cried = time;
			const p = at();
			ui.floatFace(RESIDENT, "sad", p.x, p.y - 30);
		}
		if (townMood.sad > mode.patience) leave();
	};

	const wakes = new Map<number, { x: number; z: number; heading: number; speed: number; trail: number }>();
	/** The colonist's boat: it lies where it was left, carrying any way it had, and comes when it is whistled for. */
	const sail = (dt: number) => {
		const b = raft.bounds();
		tugs.forEach((tug, n) => {
			tug.job = -1;
			// It starts moored at a cleat on the starter raft, where there is one, or else lying off the raft.
			if (!tug.placed) {
				tug.placed = true;
				const berth = 0.4 + n * ((2 * Math.PI) / Math.max(8, tugs.length));
				const off = { x: b.x + (b.radius + 1.6) * Math.cos(berth), z: b.z + (b.radius + 1.6) * Math.sin(berth) };
				const tied = n === 0 ? cleatBerth({ ...homeSpot(), heading: 0 }) : null;
				if (tied) Object.assign(tug, tied.boat, { heading: tied.heading });
				else Object.assign(tug, off, { heading: Math.atan2(off.z - b.z, off.x - b.x) + Math.PI / 2 });
				tug.boat.moveTo(tug.x, tug.z);
				tug.boat.face(-tug.heading);
			}
			if (me.aboard === n) return;
			tug.line.visible = false;
			if (!tug.called) {
				const [wasX, wasZ] = [tug.x, tug.z];
				// Left with way on (they jumped from her), she carries it and loses it, as she does with the engine stopped.
				const coasting = Math.abs(tug.speed) > 0.02 && tug.upset === undefined;
				if (coasting) {
					steer(tug, 0, 0, false, dt, 1, 1, VESSELS[me.vessel].answers);
					tug.boat.face(-tug.heading);
				} else tug.speed = 0;
				// The land in her way stops her.
				if ((ground(tug.x, tug.z) ?? -9) > -0.3) Object.assign(tug, { x: wasX, z: wasZ, speed: 0 });
				tug.boat.moveTo(tug.x, tug.z);
				return;
			}
			const goal = tug.called;
			const [dx, dz] = [goal.x - tug.x, goal.z - tug.z];
			const d = Math.hypot(dx, dz);
			const [fx, fz] = [tug.x, tug.z];
			// Easing in to where it is going, so it settles there and does not hunt.
			const pace = TUG_SPEED * Math.min(1, 0.25 + d / 1.2);
			const step = Math.min(d, pace * dt);
			if (d > 1e-3) {
				tug.x += (dx / d) * step;
				tug.z += (dz / d) * step;
			}
			if (Math.hypot(tug.x - fx, tug.z - fz) > 1e-4) tug.heading = Math.atan2(tug.z - fz, tug.x - fx);
			tug.speed = dt > 0 ? Math.hypot(tug.x - fx, tug.z - fz) / dt : 0;
			tug.boat.moveTo(tug.x, tug.z, dt);
			// Called to someone on the land, it comes as far as the shore and waits there.
			if ([0.6, 0].some((d) => (ground(tug.x + Math.cos(tug.heading) * d, tug.z + Math.sin(tug.heading) * d) ?? -9) > -0.3)) Object.assign(tug, { x: fx, z: fz, speed: 0, called: null });
			if (tug.called && Math.hypot(tug.called.x - tug.x, tug.called.z - tug.z) < 0.3) tug.speed = 0;
		});
		// Every tug under way lays a wake: its speed and heading are read from how it has just moved, and it reaches no
		// further astern than the boat has come on this course, so it grows out behind a boat that sets off, and starts
		// again when it turns about. A sub under the water leaves none.
		tugs.forEach((tug, n) => {
			const was = wakes.get(n) ?? { x: tug.x, z: tug.z, heading: 0, speed: 0, trail: 0 };
			const [dx, dz] = [tug.x - was.x, tug.z - was.z];
			const moved = Math.hypot(dx, dz);
			const speed = dt > 0 ? was.speed + (Math.min(moved / dt, 6) - was.speed) * Math.min(1, dt * 1.6) : 0;
			const heading = moved > 1e-4 ? Math.atan2(dz, dx) : was.heading;
			const about = Math.cos(heading - was.heading) < 0;
			const trail = about ? 0 : Math.min(17, was.trail * (moved > 1e-4 ? 1 : Math.exp(-dt * 0.3)) + moved * (0.4 + 0.6 * Math.max(0, Math.cos(heading - was.heading))));
			wakes.set(n, { x: tug.x, z: tug.z, heading, speed, trail });
			// An aircraft low over the water still furrows it: her wash leaves a wake that fades out as she climbs away, and
			// is gone some fifteen metres up.
			const skim = (tug.alt ?? 0) > 0 ? Math.max(0, 1 - ((tug.alt ?? 0) - raft.heightAt(tug.x, tug.z, 1)) / 1.3) : 1;
			if (n < 6) scene.wake(n, tug.x, tug.z, heading, (tug.depth ?? 0) > 0.15 ? 0 : speed * skim * ((tug.alt ?? 0) > 0 ? 0.8 : 1), trail);
		});
		for (const boat of [...boats]) {
			const age = time - boat.start;
			boat.boat.moveTo(boat.x + boat.ux * age * 1.6, boat.z + boat.uz * age * 1.6);
			if (age > 90) {
				boat.boat.remove();
				boats.splice(boats.indexOf(boat), 1);
			}
		}
	};

	const hang = (effect: Effect | undefined) => {
		if (!effect) return;
		hanging.push({ ...effect, until: time + effect.seconds });
		ui.news(effect.label, (effect.mood ?? 0) < 0 || (effect.fish ?? 1) < 1 ? "bad" : "good");
	};
	/** How many residents follow a trade, and the lab benches count for Scientists. */
	const skilled = (trade: string) => Array.from({ length: residents }, (_, n) => RESIDENT + n).filter((who) => callingOf(who) === trade).length + (trade === "Scientist" ? STATION_SCIENTISTS * (kitTally().counts.get("labbench") ?? 0) : 0);
	const happy = () => residents > 0 && moodOf(townMood.mood) === "happy";

	/** What each answer on the card that is up gives or takes in things. */
	let tellingItems: readonly (Partial<Record<ItemId, number>> | undefined)[] | null = null;
	const owed_ = (n: number) => (Object.entries(tellingItems?.[n] ?? {}) as [ItemId, number][]).filter(([, count]) => count < 0);
	/** Answers the card: what was picked is paid for, tried, remembered, and brought to bear. */
	const answerBeat = (n: number) => {
		const beat = telling;
		const choice = beat?.choices[n];
		if (!beat || !choice) return;
		if (owed_(n).some(([id, count]) => have(id) < -count)) return audio.deny();
		// What the answer gives goes to the store; what it takes comes out of the store or the bag.
		for (const [id, count] of Object.entries(tellingItems?.[n] ?? {}) as [ItemId, number][]) {
			if (count < 0) draw(id, -count);
			else body.store.set(id, (body.store.get(id) ?? 0) + count);
		}
		telling = null;
		ui.incident(null);
		const worked = choice.needs ? Math.random() < odds(skilled(choice.needs)) : choice.ifHappy ? happy() : true;
		const kept = worked ? choice.set : choice.failSet;
		if (kept) Object.assign(story.choices, kept);
		// A favour taken is timed from now; one done pays what it promised in Renown.
		for (const [key, value] of Object.entries(kept ?? {})) {
			if (!key.startsWith("favour:")) continue;
			if (value === "taken") story.choices[`${key}:at`] = String(Math.round(clock()));
			const favour: Favour | undefined = FAVOURS.find((f) => favourKey(f) === key);
			if (value === "done" && favour?.reward.renown) renown.gain(favour.reward.renown, favour.short);
		}
		if (worked) {
			audio.choose();
			hang(choice.effect);
			if (!choice.effect && choice.news) ui.news(choice.news);
		} else {
			audio.hungry();
			hang(choice.failed);
		}
		// Something found and read is entered in the journal, and marked.
		if (!story.seen.has(beat.id)) {
			story.seen.add(beat.id);
			if (beat.id.startsWith("lore:")) renown.gain(RENOWN.lore, "Found and read");
		}
		nextBeat = time + BEAT_REST;
		dirty = true;
		bedStale = true;
		settle();
	};
	const showBeat = (beat: Beat, items: typeof tellingItems = null) => {
		telling = beat;
		tellingItems = items;
		audio.babble(beat.mood);
		ui.incident(
			{
				who: { ...beat.who, mood: beat.mood },
				says: named_(typeof beat.says === "string" ? beat.says : beat.says(story.choices)),
				choices: beat.choices.map((choice, n) => {
					if (owed_(n).some(([id, count]) => inHand(id) < -count)) return { label: choice.label, note: choice.note ?? "", dim: true };
					const have = choice.needs ? skilled(choice.needs) : 0;
					return {
						label: choice.label,
						note: [choice.needs && `${Math.max(0, have)} ${choice.needs}${have === 1 ? "" : "s"} · ${Math.round(odds(have) * 100)}%`, choice.note].filter(Boolean).join(" · "),
						dim: false,
					};
				}),
			},
			answerBeat,
		);
	};
	/** Something found that has a few lines to read: it goes on a card when they next have a hand free. */
	let pendingLore: Lore | null = null;
	const tell = () => {
		// Nothing to read while a shark is coming: the card would sit over the fight.
		if (time < nextBeat || hunted || fight.cue || !pendingLore) return;
		const lore = pendingLore;
		pendingLore = null;
		showBeat(loreBeat(lore));
	};

	const disaster = () => {
		nextDisaster = time + 240 + Math.random() * 200;
		const strain = (kitTally().counts.get("pen") ?? 0) + 5 * sunken("rig").length - 0.5 * (kitTally().counts.get("planter") ?? 0) - 2 * reefs() - sunken("kelp").length;
		if (strain > 5 && Math.random() < 0.55) {
			audio.hungry();
			ui.banner("Ecosystem collapse");
			hang(COLLAPSE);
			return;
		}
		// A wave is seen before it is felt: a long white ridge out on the water, coming in. A radio mast hears of it as it
		// rises, and sounds the horn; without one nobody says so until it is near.
		omen = { since: time, from: Math.random() * Math.PI * 2 };
		if (mastUp()) {
			audio.horn();
			ui.news("The radio: a tidal wave on the horizon. Lash down what is loose", "bad");
		}
	};
	/** A tidal wave on its way: when it was sighted and the bearing it comes from. It is `WAVE.warns` seconds from the horizon to the town. */
	let omen: { since: number; from: number } | null = null;
	const WAVE = { warns: 24, far: 42, past: 45, long: 150 } as const;
	const ridge = (() => {
		// A swell's back, long across and low, pale along its crest and the sea's own colour at its foot.
		const shape = tinted(new THREE.CylinderGeometry(1, 1, WAVE.long, 14, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(2.2, 0.75, 1), (_, y) => (y > 0.5 ? [0.9, 0.95, 0.97] : y > 0.25 ? [0.42, 0.66, 0.74] : [0.1, 0.32, 0.44]));
		const mesh = scene.adopt(new THREE.Mesh(shape, scene.shader(STILL, FRAGMENT)));
		mesh.name = "wave:front";
		mesh.frustumCulled = false;
		mesh.visible = false;
		return mesh;
	})();
	/** Moves the wave's front in from the horizon, lets the wave break when it reaches the town, and carries the front on through and away. */
	const runOmen = () => {
		if (!omen) return;
		const t = time - omen.since;
		const b = raft.bounds();
		const off = WAVE.far * (1 - t / WAVE.warns);
		if (off < -WAVE.past || gone) {
			omen = null;
			ridge.visible = false;
			return;
		}
		ridge.visible = true;
		ridge.position.set(b.x + off * Math.cos(omen.from), -0.05, b.z + off * Math.sin(omen.from));
		// Lying across the way it runs; lower as it leaves.
		ridge.rotation.y = -omen.from;
		ridge.scale.y = Math.max(0.05, Math.min(1, t / 3, (off + WAVE.past) / WAVE.past));
		if (t >= WAVE.warns && surge < omen.since) tidalWave();
	};
	const tidalWave = () => {
		audio.horn();
		ui.banner("Tidal wave");
		surge = time + WAVE_COMES;
		timers.after(time, WAVE_COMES, waveLands, "wave");
	};
	/**
	 * The wave reaches the decks: some of what stood on the outer ones is gone, fewer with a mast to give warning.
	 * Counted on the game's clock, so it waits under the Menu, and a save made while it is coming keeps it.
	 */
	const waveLands = () => {
		if (gone) return;
		// What stands out in the open on the decks the wave comes over first is washed off: fewer with the mast's warning
		// to lash things down, half as many again with a beacon high over the base.
		const lost = washed(omen?.from ?? Math.random() * Math.PI * 2);
		census();
		if (!lost.length) return ui.news("The wave passed: nothing lost", "good");
		const names = [...new Set(lost)].map((id) => {
			const n = lost.filter((one) => one === id).length;
			return `${n} ${(partOf(id)?.label ?? id).toLowerCase()}${n > 1 ? "s" : ""}`;
		});
		ui.news(`The wave took ${names.join(", ")}`, "bad");
		dirty = true;
	};
	if (due.wave !== undefined) timers.after(OPENS, due.wave, waveLands, "wave");

	/** Where the weather is read: wherever the colonist is (aboard, swimming, ashore), or the town's middle. In the world's frame. */
	const weatherSpot = () => {
		const at = (tugs[me.aboard] ?? me);
		return { x: at.x + adrift.x, z: at.z + adrift.z };
	};
	// ── The seas (biomes.ts): the one the traveller is in, what it makes of the light and the water, and those found so far ──
	let seaChecked = -10;
	let glassNow = 1;
	/** Whether the water here is a sea's safe water: no shark comes, nothing walks the shore, the weather holds. */
	const safeNow = () => seaNow.first.safe && seaNow.share > 0.6;
	/** Whether the town itself lies in safe water: no current carries it. */
	const homeSafe = seasAt(origin[0] + site.x, origin[1] + site.z).first.safe;
	/** The sea height here against the climate the town's sums go by: another sea's own, and nearly none in a standing storm's eye. */
	const seaHeight = () => {
		const spot = weatherSpot();
		return (ambient.calm / Math.max(0.01, climate.calm)) * eyeCalm(spot.x + origin[0], spot.z + origin[1]);
	};
	/** The light's own climate this frame: the town's numbers, the traveller's sky and water. */
	const seaMap = (night: number): MapSpec => {
		const spot = weatherSpot();
		ambient = climateAt(spot.x + origin[0], spot.z + origin[1], night);
		return { ...map, zenith: ambient.zenith, horizon: ambient.horizon, sun: ambient.sun, deep: ambient.deep };
	};
	/** Keeps the land round the traveller standing, the mist and the water's clearness the sea's own, and enters a sea the first time it is come into. */
	const seaTick = (night: number) => {
		if (time - seaChecked < 0.5) return;
		seaChecked = time;
		const spot = weatherSpot();
		const [ax, az] = [spot.x + origin[0], spot.z + origin[1]];
		const was = seaNow.first;
		seaNow = seasAt(ax, az);
		scenery.near(spot.x, spot.z);
		scene.weather({ mist: ambient.mist, murk: ambient.murk });
		// Clear water shows what is under it from above: the surface thins as such a sea is come into.
		const glass = Math.round(ambient.glass * 20) / 20;
		if (glass !== glassNow && !below) {
			glassNow = glass;
			scene.seeBelow(glass);
		}
		if (seaNow.first !== was && seaNow.share > 0.6) ui.banner(seaNow.first.label);
		// On the lake, what has been practised: a buoy passed under way, a jetty walked, the float reached.
		if (seaNow.first.id === GYM) {
			const afoot = me.aboard < 0;
			for (const mark of scenery.marks()) {
				if (mark.biome !== GYM || mark.kind !== "target" || Math.hypot(mark.x - spot.x, mark.z - spot.z) > mark.r) continue;
				if (mark.label.startsWith("Buoy") ? !afoot : afoot) practised.add(mark.label);
			}
		}
		const found = entered(ax, az, seasKnown, { night, day });
		if (!found) return;
		seasKnown.add(found.id);
		world.seas = [...seasKnown];
		dirty = true;
		renown.gain(found.renown, `${found.kind === "mythical" ? "Found" : "A new sea"}: ${found.label}`);
	};
	/** The lake's practice targets reached so far, by name. */
	const practised = new Set<string>();
	/** Every sea as the chart shows it: where it is in the world, whether it has been found, and how far off its middle is. */
	const seasCharted = () => {
		const spot = weatherSpot();
		return BIOMES.map((biome: BiomeSpec) => ({ id: biome.id, label: biome.label, kind: biome.kind, x: biome.x - origin[0], z: biome.z - origin[1], known: seasKnown.has(biome.id), here: biome === seaNow.first, far: Math.hypot(biome.x - origin[0] - spot.x, biome.z - origin[1] - spot.z), landmark: biome.landmark, found: biome.found?.line ?? "" }));
	};
	/** The weather is the region's (`weatherAt`): looked at every few seconds, and said when it changes. A held weather (Sea panel, tests) overrides it. */
	/**
	 * A new world's first weather is fair, wherever it was founded, until its second morning. A held weather (`forced`)
	 * is not this one's to change.
	 */
	const fairStart = () => QUERY.get("weather") !== "storm" && day < 2;
	/** The region's weather over a point of the world now. */
	const skyAt = (x: number, z: number): Weather => heldWeather(x + origin[0], z + origin[1]) ?? (fairStart() ? "Clear" : weatherAt(x, z, clock(), climateAt(x + origin[0], z + origin[1]).storms));
	const forecast = () => {
		const was = weather;
		const spot = weatherSpot();
		weather = forced ?? skyAt(spot.x, spot.z);
		weatherUntil = time + 4;
		if (weather === was) return;
		// Rain is a storm's; a windy day is heard as wind (the ambience has it from `soundscape`).
		audio.setRain(weather === "Storm" ? 1 : 0);
		if (weather === "Storm") ui.news(`Into a storm: a heavy sea to swim and to steer in. Every light reaches ${Math.round((1 - STORM.light) * 100)}% less`, "bad");
		else if (was === "Storm") ui.news("Out of the storm", "good");
		nextThunder = time + 3 + Math.random() * 5;
	};
	/** What lies ahead of a boat: a storm within about fifteen units on its course. */
	const stormAhead = (tug: (typeof tugs)[number]) => {
		if (forced || weather === "Storm") return false;
		const [wx, wz] = [tug.x + adrift.x + Math.cos(tug.heading) * 15, tug.z + adrift.z + Math.sin(tug.heading) * 15];
		return skyAt(wx, wz) === "Storm";
	};
	/** What the renderer makes of the weather (rain, lightning, spray), when it is in this build; and the thunder, which is the game's to play either way. */
	let weatherFx: { update(time: number, dt: number, state: { kind: Weather; eye: { x: number; y: number; z: number }; night: number; under: boolean; calm: number }): { flash: number; thunder: boolean; from?: number }; dispose(): void } | null = null;
	let nextThunder = 0;
	for (const load of Object.values(import.meta.glob("./weather.ts"))) {
		load()
			.then((file) => {
				const made = (file as { createWeather?: (scene: TessellateScene) => NonNullable<typeof weatherFx> }).createWeather?.(scene) ?? null;
				if (gone) made?.dispose();
				else weatherFx = made;
			})
			.catch(() => {});
	}
	const storm = (dt: number, night: number) => {
		const eye = scene.camera.position;
		const under = below || (me.wet && me.depth > 0.05);
		let thunder = false;
		let from: number | undefined;
		if (weatherFx) {
			try {
				({ thunder, from } = weatherFx.update(time, dt, { kind: weather, eye: { x: eye.x, y: eye.y, z: eye.z }, night, under, calm }));
			} catch {
				weatherFx = null;
			}
		} else if (weather === "Storm" && time > nextThunder) {
			// Without the renderer's lightning there is still thunder, every so often.
			nextThunder = time + 7 + Math.random() * 9;
			thunder = true;
		}
		if (thunder) {
			const near = under ? 0.25 : 0.4 + Math.random() * 0.6;
			audio.thunder(near, from ?? Math.random() * Math.PI * 2);
			// A clap close overhead is felt.
			if (near > 0.72) follow.kick((near - 0.6) * 0.9);
			// Which way it came from: on foot as the eye looks, from above by the compass.
			ui.heard?.("thunder", from === undefined ? "" : wayOf(Math.cos(from), Math.sin(from)));
		}
	};
	/** Every flame and lamp that is lit just now, for the renderer: where, what colour, how far it throws. */
	const flameAt = new THREE.Vector3();
	/** The renderer's pool of light is about two thirds of the reach it is given: a torch's is given this many times the distance it holds the Gaunts at, so they stand lit at its edge. */
	const LIT = 2.2;
	const shine = (night: number) => {
		const cast = (scene as unknown as { lights?: (list: { x: number; y: number; z: number; r: number; g: number; b: number; reach: number }[]) => void }).lights;
		if (!cast) return;
		const list: { x: number; y: number; z: number; r: number; g: number; b: number; reach: number }[] = [];
		const flick = (seed: number) => 0.88 + 0.08 * Math.sin(time * 11 + seed) + 0.04 * Math.sin(time * 23.7 + seed * 2);
		const now = clock();
		const wet = wetLight();
		const flame = living.burning();
		if (flame && me.asleep < 0) {
			const tug = tugs[me.aboard];
			const held = (above ? me.mesh?.lightAt?.(flameAt) : hand.lightAt?.(flameAt)) ?? null;
			const at = held ?? (tug ? { x: tug.x, y: 0.7, z: tug.z } : { x: eyeAt.x, y: eyeAt.y + 0.02, z: eyeAt.z });
			if (flame.id === "torch") {
				// Guttering, it sinks and jumps.
				const dying = guttering(flame.seconds);
				const power = (1 - 0.55 * dying) * (dying > 0 ? 0.7 + 0.3 * Math.sin(time * 17) * Math.sin(time * 7.3 + 1) + 0.3 : flick(1));
				list.push({ x: at.x, y: at.y, z: at.z, r: 1.4 * power, g: 0.72 * power, b: 0.28 * power, reach: Math.max(0.4, living.keeps(time) * wet * LIT) });
			} else list.push({ x: at.x, y: at.y, z: at.z, r: 1.25, g: 0.95, b: 0.6, reach: Math.max(0.4, living.keeps(time) * wet * LIT * 0.6) });
		}
		for (const fire of fires) {
			if (fire.until <= now) continue;
			const low = fireReach(fire.until - now) / FIRE.keeps;
			const power = flick(fire.wx) * low;
			list.push({ x: fire.wx - adrift.x, y: (scenery.ground(fire.wx, fire.wz) ?? 0) + 0.1, z: fire.wz - adrift.z, r: 1.7 * power, g: 0.7 * power, b: 0.22 * power, reach: Math.max(0.5, fireReach(fire.until - now) * wet * 1.2) });
		}
		// What is lit only once the light goes: the lamps built with the kit, the tug's bow lamp.
		if (night > 0.15) {
			const dim = Math.min(1, (night - 0.15) / 0.3);
			const power = flick(3) * dim;
			// The lamps on the decks, the nearest three: home is a light to make for.
			for (const spot of [...partSpots("lamp")].sort((a, b) => Math.hypot(a.x - eyeAt.x, a.z - eyeAt.z) - Math.hypot(b.x - eyeAt.x, b.z - eyeAt.z)).slice(0, 3)) {
					// The lamp hangs off its post toward the way the part is turned.
					const yaw = frameOf(spot.one.s).yaw + (spot.one.turn * Math.PI) / 2;
					const [x, z] = [spot.x + Math.sin(yaw) * 0.026, spot.z + Math.cos(yaw) * 0.026];
					list.push({ x, y: spot.y + blockLift(x, z, spot.y) + 0.15, z, r: 1.4 * power, g: 0.8 * power, b: 0.4 * power, reach: 1.4 });
				}
			// Under a full moon the Ice Cathedral's spires and its altar are lit from within.
			if (fullMoon(day)) for (const mark of scenery.marks()) if (mark.biome === "cathedral" && mark.kind !== "gate") list.push({ x: mark.x - adrift.x, y: mark.kind === "landmark" ? 16 : 3, z: mark.z - adrift.z, r: 0.5 * dim, g: 1.3 * dim, b: 1.9 * dim, reach: mark.kind === "landmark" ? 46 : 14 });
			// The tug shows a light at night whether or not the bow lamp is fitted, so it can be found; the bow lamp throws one ahead of the stem.
			const own = tugs[0];
			if (own?.placed) {
				const lamp = living.owned("boatLamp");
				const ahead = lamp ? 1.1 : 0.2;
				list.push({ x: own.x + Math.cos(own.heading) * ahead, y: lamp ? 0.3 : 0.55, z: own.z + Math.sin(own.heading) * ahead, r: 1.2 * dim, g: 1.05 * dim, b: 0.8 * dim, reach: lamp ? 1.2 * wet : 0.6 });
			}
		}
		// What the sea's legends carry: a ghost ship's lanterns, the storm's fire on a masthead.
		list.push(...myth.lights());
		// A village's hearth and ovens, and its lamps once the light goes.
		for (const one of villageViews.values()) list.push(...one.view.lamps(time, night, scene.camera.position));
		// The builder drones' floodlights, nearest first: what they work on is lit by them.
		list.push(...droneView.lamps(rovFleet, droneScene(0), 3));
		// The renderer takes eight: the nearest to the eye.
		const eye = scene.camera.position;
		list.sort((p, q) => Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) - Math.hypot(q.x - eye.x, q.y - eye.y, q.z - eye.z));
		cast.call(scene, list.slice(0, 8));
		litNow = list.length;
	};
	let litNow = 0;
	/** How much of the day's light reaches the swimmer's eye (1 all of it): less the further down a dug hole they are. */
	let gloom = 1;
	const gloomFor = () => {
		if (!me.wet || me.aboard >= 0 || below) return 1;
		const [wx, wz] = [me.x + adrift.x, me.z + adrift.z];
		const walled = digField.size ? Math.max(0, solid.groundAt(wx, wz).bare + me.depth) : 0;
		// (The sea itself takes the light from what lies deep, by its depth, in the scene's own shading.)
		return Math.max(0.12, Math.exp(-walled * 0.45));
	};
	const under = (look: Look, dt: number): Look => {
		// A storm's sea builds toward its heart: out on open water, far from any town, up to six times a calm one. The sea
		// eases from one weather to the next rather than jumping.
		const spot = weatherSpot();
		const home = raft.bounds();
		const open = !forced ? Math.min(1, Math.max(0, (Math.hypot(spot.x - adrift.x - home.x, spot.z - adrift.z - home.z) - 15) / 40)) : 0;
		// A storm that a sea holds is at its full height all through its ring.
		const fury = stormForce ?? (weather !== "Storm" ? 0 : !forced && heldWeather(spot.x + origin[0], spot.z + origin[1]) === "Storm" ? 0.5 : stormFury(spot.x, spot.z, clock(), ambient.storms) * open);
		const [rough, dim] = weather === "Storm" ? [2 + 4 * fury, 0.55 - 0.15 * fury] : weather === "Windy" ? [1.35, 0.9] : [1, 1];
		stormNow = weather === "Storm" ? 0.5 + 0.5 * fury : 0;
		const shade = (c: readonly [number, number, number], by: number) => [c[0] * by, c[1] * by, c[2] * by] as const;
		const wanted = map.calm * seaHeight() * rough * waves * (time < surge ? 3.4 : 1);
		// About two seconds to build or ease: a storm's heart is felt coming.
		calm += (wanted - calm) * (1 - Math.exp(-dt / 2));
		// Down a hole dug in the bottom, walled in, less of the day comes to a swimmer than to one in the open water at
		// that depth: some fifty metres down a shaft it is all but night.
		gloom += (gloomFor() - gloom) * (1 - Math.exp(-dt / 0.6));
		return {
			calm,
			light: {
				...look.light,
				sun: shade(look.light.sun, dim * dim * gloom),
				zenith: shade(look.light.zenith, dim * gloom),
				horizon: shade(look.light.horizon, dim * gloom),
				deep: shade(look.light.deep, gloom),
			},
		};
	};

	/** How many times each resident has been spoken to this session: they do not say the same thing twice running. */
	const turns = new Map<number, number>();
	/** The trades the base's parts make of its residents (faces.ts `TRADES`): one resident to each part that has one, in turn. */
	const tradesHere = () => [...kitTally().counts].flatMap(([id, n]) => Array.from({ length: TRADES[id] ? n : 0 }, () => TRADES[id] ?? ""));
	/** Who resident `who` is, for their card. */
	const person = (who: number, mood: Mood) => {
		const job = tradesHere()[who - RESIDENT] || callingOf(who);
		const label = grumble(mood);
		const turn = turns.get(who) ?? 0;
		turns.set(who, turn + 1);
		return { id: who, mood, label, name: nameOf(who), job, bio: [...bioOf(who)], says: sayingOf({ id: who, mood, label, job, turn, night: lit === "night" }) };
	};
	/** Whether a planter stands within three cells of the bunk resident `who` sleeps in. Two sleep to a bunk. */
	const planterNear = (who: number) => {
		const all = kitWorks.all();
		const bunks = all.filter((one) => one.id === "bunk");
		const bunk = bunks[Math.floor((who - RESIDENT) / 2) % Math.max(1, bunks.length)];
		return !!bunk && all.some((one) => (one.id as string) === "planter" && one.s === bunk.s && one.at.every((v, n) => Math.abs(v - (bunk.at[n] ?? 0)) <= 3));
	};
	/** What a favour is told of the base and the asker: the kit's parts and the seabed's builds by kind. */
	const favourView = (who: number): FavourView => {
		const kit = kitTally();
		const builds: Record<string, number> = Object.fromEntries(kit.counts);
		for (const b of sunk) builds[b.kind] = (builds[b.kind] ?? 0) + 1;
		return { builds, dry: Object.fromEntries(kit.dry), items: Object.fromEntries(ITEM_IDS.map((id) => [id, have(id)])), residents: residents, parkNear: planterNear(who) };
	};
	/** Somebody spoken to may have a favour to ask, to thank for, or to have given up on. True if a card went up. */
	const favourTalk = (house: number, job: string, mood: Mood) => {
		if (telling || calling) return false;
		const view = favourView(house);
		const over = new Set(FAVOURS.filter((f) => ["done", "soured", "refused"].includes(story.choices[favourKey(f)] ?? "")).map((f) => f.id));
		const favour = favourFor(house, job, view, over);
		if (!favour) {
			// With nothing to ask, somebody now and then has a thing to hand over: one of the fragments that are given, not found.
			const gift = residents >= 2 && hash(house, turns.get(house) ?? 0) < 0.34 ? loreAt("gift", story.seen) : undefined;
			if (gift) showBeat(loreBeat(gift, { id: house, name: nameOf(house), job }));
			return gift !== undefined;
		}
		const key = favourKey(favour);
		const cards = favourCards(favour, { id: house, name: nameOf(house), job }, mood);
		if (!story.choices[key]) showBeat(cards.asks);
		else if (favourMet(favour, view)) showBeat(cards.thanks, cards.items);
		else if (clock() - Number(story.choices[`${key}:at`] ?? clock()) > PATIENCE) showBeat(cards.sours);
		else return false;
		return true;
	};

	/** One of the residents speaks up, in turn: a favour asked or thanked for, or a few words. */
	const speak = () => {
		if (telling || calling || residents < 1) return;
		const who = RESIDENT + (shiftsPaid % residents);
		const mood = moodOf(townMood.mood);
		const one = person(who, mood);
		if (favourTalk(who, one.job, mood)) return;
		audio.babble(mood);
		ui.talk(one);
	};

	const persist = () => {
		if (gone) return;
		const data: Save = {
			map: map.id,
			place,
			mode: mode.id,
			compact,
			day,
			cycle,
			site,
			mood: [Math.round(townMood.mood * 100) / 100, Math.round(townMood.sad)],
			seabed: sunk.map((b) => [b.kind, Math.round(b.wx * 100) / 100, Math.round(b.wz * 100) / 100, b.deck]),
			life: seabed.ecology.save(),
			plantings: plantingSave(sown.plants, sown.seeds),
			drift: [Math.round(adrift.x * 100) / 100, Math.round(adrift.z * 100) / 100],
			anchorsUp,
			kit: kitWorks.save(),
			bar: barSave(bar),
			rovs: rovFleet.save(),
			guide: [...guide],
			renown: renown.total(),
			relics: [...relics, ...feats],
			settlers,
			built: [...builtOnce],
			marks: [0, marks.size],
			oil: sunk.map((b) => Math.round(b.held)),
			larder: Math.round(larder * 10) / 10,
			hoppers: [...hoppers].filter(([, n]) => n > 0).map(([key, n]) => [key, Math.round(n * 100) / 100] as [string, number]),
			story: { seen: [...story.seen], choices: { ...story.choices } },
			fires: fires.filter((f) => f.until > clock()).map((f) => [Math.round(f.wx * 100) / 100, Math.round(f.wz * 100) / 100, Math.round(f.until)]),
			crates: [...lifted_],
			dig: digField.save(),
			caves: caveRef?.caves.save(),
			flooded: kitWorks
				.list()
				.map((st): [number, [number, number, number, number][]] => [st.id, st.blocks.saveSea()])
				.filter(([, rows]) => rows.length > 0),
			charge: Math.round(workCharge * 100) / 100,
			due: {
				shift: Math.round(Math.min(SHIFT, Math.max(0, lastShift + SHIFT - time)) * 10) / 10,
				disaster: Math.round(Math.max(0, nextDisaster - time)),
				...(timers.left("wave", time) === null ? {} : { wave: Math.round((timers.left("wave", time) ?? 0) * 10) / 10 }),
			},
			// In the water (1), on the land (2), or aboard their tug (3: where it lies and how it heads).
			me:
				me.aboard === 0 && tugs[0]?.placed
					? [Math.round(tugs[0].x * 100) / 100, Math.round(tugs[0].z * 100) / 100, 3, Math.round(tugs[0].heading * 100) / 100]
					: me.aboard < 0 && !me.move && (me.wet || me.ashore)
						? [Math.round(me.x * 100) / 100, Math.round(me.z * 100) / 100, me.wet ? 1 : 2, Math.round(me.depth * 100) / 100]
						: undefined,
		};
		world.body = {
			lives: body.lives,
			breath: Math.round(body.breath * 10) / 10,
			hunger: Math.round(body.hunger * 10) / 10,
			bag: [...body.bag],
			store: [...body.store],
			friends: body.friends,
			nights: body.nights,
			harvested: body.harvested,
			escaped: body.escaped,
			taught: body.taught,
			name: body.name,
			kit: living.state(),
			chart: packSeen(),
			todo: todo.state(),
			purpose: purpose.state(), // purpose
			fuel: fuelState(),
		};
		world.harvest = finds.state();
		world.villages = { seen: [...villageLog.seen], taken: [...villageLog.taken] };
		world.quests = life.save();
		world.trash = { taken: trash.taken(), kg: cleaned.kg, pieces: cleaned.pieces };
		world.chests = chests.map((c) => ({ id: c.id, at: c.at, yaw: c.yaw, items: [...c.items] }));
		const record = world.bases[index];
		if (record) {
			record.save = data;
		}
		world.shared = { day, cycle, renown: renown.total(), shipped: world.shared?.shipped ?? 0, story: { seen: [...story.seen], choices: { ...story.choices } } };
		world.active = index;
		// A save that does not go is said once, not every few seconds; and again if it fails after going.
		const kept = storeWorld(world);
		// Practice is never kept, and that is not news.
		if (!kept && !unsaved && !world.gym) ui.news(saveElsewhere() ? "Open in another tab: not saved here" : "Could not save", "bad");
		unsaved = !kept;
	};
	let unsaved = false;

	// ── The colonist's own body: lives, breath, hunger, the bag and the store, and in Survival what they have learned ──
	const kept = world.body;
	const body = {
		lives: kept?.lives ?? START.life,
		breath: kept?.breath ?? START.breath,
		hunger: kept?.hunger ?? FED,
		bag: new Map<ItemId, number>(kept?.bag ?? []),
		store: new Map<ItemId, number>(kept?.store ?? []),
		friends: kept?.friends ?? 0,
		nights: kept?.nights ?? 0,
		harvested: kept?.harvested ?? 0,
		escaped: kept?.escaped ?? 0,
		/** Whether a shark has been met under the ring: the first to come that close does no harm. */
		taught: kept?.taught ?? (kept ? kept.escaped > 0 || (kept.firsts ?? []).includes("hurt") : false),
		name: kept?.name || called || nameOf(8001 + Math.floor(Math.random() * 400)),
	};
	/** What the body can do: what it starts with, with what is worn and what practice has added. */
	const kit = () => {
		const base = START;
		return { ...base, breath: base.breath + living.breath(), pace: base.pace * living.swimPace() };
	};
	const carried = () => [...body.bag.values()].reduce((sum, n) => sum + n, 0);
	const stored = () => [...body.store.values()].reduce((sum, n) => sum + n, 0);
	const have = (id: ItemId) => (body.bag.get(id) ?? 0) + (body.store.get(id) ?? 0);
	const inHand = have;
	const named_ = (text: string) => named(text, LURKER_NAME, `${LURKER_NAME}s`);
	const itemName = (id: ItemId, n = 1) => labelOf(id, climate.id, n);
	/** Puts up to `n` of something in the bag, as far as there is room; returns how many went in. */
	const put = (id: ItemId, n: number) => {
		const add = Math.max(0, Math.min(n, kit().carry - carried()));
		if (add > 0) body.bag.set(id, (body.bag.get(id) ?? 0) + add);
		dirty = true;
		return add;
	};
	/** Takes `n` of something: from the store first when that is allowed, then from the bag. */
	const draw = (id: ItemId, n: number, fromStore = true) => {
		let left = n;
		for (const pile of fromStore ? [body.store, body.bag] : [body.bag]) {
			const take = Math.min(left, pile.get(id) ?? 0);
			if (take <= 0) continue;
			left -= take;
			if ((pile.get(id) ?? 0) - take <= 0) pile.delete(id);
			else pile.set(id, (pile.get(id) ?? 0) - take);
		}
		dirty = true;
		return n - left;
	};
	/** What the player has learned, holds and wears. A save from before the tree keeps every build it could have built. */
	const living = createLiving({
		creative: mode.creative,
		climate: climate.id,
		have: (id) => have(id),
		draw: (id, n) => draw(id, n),
		billText: (bill) => billText(bill, climate.id),
		news: (text, tone) => ui.news(text, tone),
		touch: () => {
			dirty = true;
		},
		saved: kept?.kit ?? null,
		grandfather: kept !== null && kept !== undefined && (kept.xp ?? 0) > 0,
	});
	/** The colonist's standing goals: three small things at a time, each paid when done. */
	const todo = createTodo(kept?.todo, { label: (item, n) => labelOf(item, climate.id, n).toLowerCase() });
	{
		// What the standing goals count, the missions hear of too.
		const add = todo.add.bind(todo);
		todo.add = (count, by = 1) => {
			add(count, by);
			life.counted(count, by);
		};
	}
	let todoAt = -10;
	const todoView = () => ({ knife: living.has("knife"), boatLeft: FITTING_IDS.filter((id) => !living.owned(id)).length, land: scenery.hasLand() });
	/** Looked at twice a second: what stands is counted, what is done is paid and replaced, and the page is told when the list changes. */
	const errands = () => {
		if (time - todoAt < 0.5) return;
		todoAt = time;
		todo.set("housed", Math.max(settlers, residents));
		todo.set("boat", FITTING_IDS.filter((id) => living.owned(id)).length);
		for (const goal of todo.settle(todoView())) {
			if (goal.renown) renown.gain(goal.renown, goal.label);
			for (const [item, n] of goal.gift) body.store.set(item, (body.store.get(item) ?? 0) + n);
			audio.coin();
			ui.news(`Done: ${goal.label} · ${todo.rewardOf(goal)}${goal.gift.length ? " into the store" : ""}`, "good");
			dirty = true;
		}
		if (purpose.update(purposeFacts()).length) dirty = true; // purpose
	};
	// purpose: the arc's chapters (purpose.ts), told what stands with the standing goals; quiet in practice and Creative.
	const purpose = createPurpose(kept?.purpose, { on: !world.gym && !mode.creative });
	const purposeFacts = (): PurposeFacts => {
		const counts = new Map(todo.state().counts);
		const craft = tugs[me.aboard];
		return {
			...{ gathered: counts.get("gathered") ?? 0, made: counts.get("made") ?? 0, eaten: counts.get("eaten") ?? 0, nights: counts.get("nights") ?? 0, pearls: counts.get("pearls") ?? 0, trips: counts.get("trips") ?? 0 },
			depth: me.wet ? me.depth * METRE : 0,
			dug: digField.size ? Math.max(0, -digField.at(me.x + adrift.x, me.z + adrift.z) * METRE) : 0,
			cave: caveSwimFloor() !== null ? 1 : 0,
			gems: have("gem"),
			planted: sown.plants.filter((p) => PLANTINGS[p.kind].land).length,
			seas: seasKnown.size,
			aloft: (craft?.alt ?? 0) > 0.05 ? 1 : 0,
			mast: partSpots("mast").length,
			lore: [...story.seen].filter((id) => id.startsWith("lore:")).length,
			guide: guide.size,
			day,
			owns: (id) => living.owned(id),
		};
	};
	/**
	 * The world's first hour, while the base is still a Raft: as long as it lasts and one of its steps is left (todo.ts
	 * `FIRST_STEPS`), that step is what the goal line asks for, one at a time. The other standing goals are paid as
	 * they are met, and not listed.
	 */
	const FIRST_HOUR = 3600;
	const firstStep = () => {
		if (clock() >= FIRST_HOUR) return null;
		const step = todo.list().find((one) => FIRST_STEPS.includes(one.id));
		return step ? { label: "", chapter: "First steps", items: [{ label: `${step.label} · ${step.done} / ${step.of}`, done: false }] } : null;
	};
	/** What practice on the lake asks of the kit, beyond the steps (tour.ts): decks laid out from the starter raft, a room shut in, a machine set down, and the buoys. */
	const GYM_DECKS = 6;
	/** The starter raft as practice began: what is built beyond it is what has been practised. */
	let gymFrom: { cells: number; machines: number } | null = null;
	let gymAt = -1;
	let gymBuilt = { out: 0, machines: 0, rooms: 0 };
	const gymDone = () => {
		if (gymAt !== kitWorks.stamp()) {
			gymAt = kitWorks.stamp();
			const t = kitTally();
			gymFrom ??= { cells: t.cells, machines: t.machines };
			gymBuilt = { out: Math.max(0, t.cells - gymFrom.cells), machines: Math.max(0, t.machines - gymFrom.machines), rooms: kitWorks.buoyancy().rooms };
		}
		return { ...gymBuilt, buoys: [...practised].filter((label) => label.startsWith("Buoy")).length };
	};
	const gymGoals = () => {
		const done = gymDone();
		return {
			label: "",
			chapter: "Practice",
			items: [
				{ label: `Decks out from the raft ${Math.min(done.out, GYM_DECKS)} / ${GYM_DECKS}`, done: done.out >= GYM_DECKS },
				{ label: "A room walled and decked over", done: done.rooms > 0 },
				{ label: "A machine set down", done: done.machines > 0 },
				{ label: `Buoys ${Math.min(done.buoys, 3)} / 3`, done: done.buoys >= 3 },
			],
		};
	};
	/** What stands between the player and something to be built: its plan is not learned ("Workbench"); "" when it is sold. */
	const lockOf = (what: string) => living.lock(what);
	const titleOf = (id: string) => [...SEABED, ...PARTS].find((kind) => kind.id === id)?.label ?? ({ dinghy: "Sailboat", sub: "Mini-sub", drone: "Builder drones" } as Record<string, string>)[id] ?? id;
	/** What something costs just now: its bill in things, what of it is held, and what is short. */
	const quote = (what: string, cost: number) => {
		const bill: Bill = billFor(what, cost);
		const held: Bill = bill.map(([id, n]): [ItemId, number] => [id, Math.min(n, have(id))]).filter(([, n]) => n > 0);
		const short: Bill = bill.filter(([id, n]) => have(id) < n).map(([id, n]) => [id, n - have(id)]);
		return { bill, held, short };
	};
	const tag = (what: string, cost: number) => lockOf(what) || billText(quote(what, cost).bill, climate.id);
	const afford = (what: string, cost: number) => mode.creative || (!lockOf(what) && !quote(what, cost).short.length);
	/** Pays for something out of the store and the bag. False, and said, if it cannot be met. */
	const pay = (what: string, cost: number, x: number, y: number) => {
		if (!cost || mode.creative) return true;
		const lock = lockOf(what);
		if (lock) {
			audio.deny();
			ui.float(lock === "Workbench" ? `${titleOf(what)}: learn it at the workbench` : `${titleOf(what)}: at ${lock}`, x, y, "bad");
			return false;
		}
		const asked = quote(what, cost);
		if (asked.short.length) {
			audio.deny();
			ui.float(`Short ${billText(asked.short, climate.id)}`, x, y, "bad");
			return false;
		}
		for (const [id, n] of asked.bill) draw(id, n);
		if (asked.bill.length) ui.float(`−${billText(asked.bill, climate.id)}`, x, y);
		return true;
	};
	/** The world's clock in seconds, for what comes back in time. */
	const clock = () => day * dayLength() + secondsInto(cycle);
	/** At a stall built with the kit: the store is to hand there. */
	const atHarbour = () => partHere("stall") !== null;
	/** What one of something is worth in a trade. */
	const sellsFor = (id: ItemId) => Math.max(1, Math.round(itemPrice(id)));
	/** On foot on a deck the base has built with the kit: anywhere on it, the bag can be stowed in the base's store. */
	const onKitDeck = () => {
		if (!onFoot() || !kitWorks.size()) return false;
		const feet = FREEBOARD + me.y;
		const top = kitWorks.underfoot(me.x, me.z, feet + 0.03, GRID).top;
		return top !== null && Math.abs(top - feet) < 0.06;
	};
	const stow = () => {
		if (!(atHarbour() || atLocker() || atCache() || onKitDeck()) || carried() === 0) return audio.deny();
		const n = carried();
		hand.play("reach", 0.4);
		for (const [id, count] of body.bag) body.store.set(id, (body.store.get(id) ?? 0) + count);
		body.bag.clear();
		audio.dock();
		craneUntil = time + 16;
		ui.news(`Stowed ${n} · store holds ${stored()}`, "good");
		dirty = true;
	};
	/** What a meal out of the town's larder is worth to a hungry colonist. */
	const LARDER_MEAL = 20;
	/** Eats one of something, or of whatever food there is: out of the bag, or the store too when standing at it. */
	const eat = (id?: ItemId) => {
		const reach = (item: ItemId) => (atHarbour() ? have(item) : (body.bag.get(item) ?? 0));
		const food = id ?? ITEM_IDS.filter((item) => foodOf(item) > 0 && reach(item) > 0).sort((a, b) => foodOf(a) - foodOf(b))[0];
		if (body.hunger > FED - 4) {
			audio.deny();
			return ui.news("Not hungry", "bad");
		}
		if (!food || foodOf(food) <= 0 || reach(food) <= 0) {
			// Nothing carried: on the decks there is the town's larder to eat from.
			if (!id && !me.wet && !me.ashore && larder >= 1) {
				larder -= 1;
				body.hunger = Math.min(FED, body.hunger + LARDER_MEAL);
				audio.munch();
				ui.news("Ate from the larder", "good");
				dirty = true;
				return;
			}
			audio.deny();
			return ui.news(me.ashore ? "Nothing to eat: look for fruit" : "Nothing to eat: cast a net from the deck with F", "bad");
		}
		draw(food, 1, atHarbour());
		if (food === "fish") todo.add("eaten");
		body.hunger = Math.min(FED, body.hunger + foodOf(food) * living.meal());
		hand.play("eat", 0.7);
		audio.munch();
	};

	// ── Getting into the water and out of it ─────────────────────────────────────────────────────────────────────────
	/** Where the eye was last frame. */
	const eyeAt = { x: 0, y: 0, z: 0 };
	/** How far the swell had lifted what is built, under the eye, when it was put there. */
	let eyeLift = 0;
	/** Whether what is built is in the way at a point on the water. */
	const hullAt = (x: number, z: number) => inKitBox(x, z, 0.04);
	/** Whether a point is over what is built with the kit, or within `by` of the box round it. */
	const inKitBox = (x: number, z: number, by: number) => {
		const box = kitBox();
		const out = BLOCK / 2 + by;
		return !!box && x > box[0] - out && x < box[2] + out && z > box[1] - out && z < box[3] + out;
	};
	/**
	 * A new world's first driftwood: three pieces afloat off the starter raft's open edge, where the first swim begins
	 * and ends. Where they were laid is kept with the world, so they are the same finds every time it is
	 * opened; a world begun before there were any has none.
	 */
	let strewn = false;
	const strewFirst = () => {
		if (strewn) return;
		strewn = true;
		if (world.flotsam === undefined) {
			world.flotsam = [];
			if (!save && world.bases.length === 1 && day === 1) {
				// Off the starter raft's open edge, where the cleat is.
				const [c, a] = [homeSpot(), -Math.PI / 2];
				const foot = { x: c.x + 0.3 * Math.cos(a), z: c.z + 0.3 * Math.sin(a) };
				for (const [r, turn] of [[0.45, 0], [0.62, 0.55], [0.75, -0.5], [0.7, 0.2], [0.55, -0.9], [0.6, 1]] as const) {
					const at = { x: foot.x + r * Math.cos(a + turn), z: foot.z + r * Math.sin(a + turn) };
					if (world.flotsam.length < 3 && !inKitBox(at.x, at.z, 0.12) && ground(at.x, at.z) === null) world.flotsam.push([Math.round((at.x + adrift.x) * 100) / 100, Math.round((at.z + adrift.z) * 100) / 100]);
				}
			}
			dirty = true;
		}
		// Under each piece of driftwood, deeper each time, hangs a piece of the wreck's salvage: the first dive.
		finds.strew(
			world.flotsam.map(([x, z]) => ({ x, z })),
			world.flotsam.map(([x, z], n) => ({ x: x + 0.3, y: -1.1 - 0.45 * n, z: z + 0.3 })),
		);
		if (!save && day === 1 && world.flotsam.length) ui.news("Salvage from the wreck hangs under the raft: dive for it");
	};
	/** The edge of what has been built of modules, with open water beyond the way the colonist is going or facing: where stepping off it lands them. */
	const ledgeSpot = () => {
		if (me.wet || me.ashore || !kitWorks.size() || FREEBOARD + me.y < 0.05) return null;
		const on = kitWorks.underfoot(me.x, me.z, FREEBOARD + me.y, GRID);
		if (on.top === null || Math.abs(on.top - (FREEBOARD + me.y)) > 0.05) return null;
		const going = Math.hypot(me.wx, me.wz) > 0.05;
		const yaw = follow.yaw();
		const [dx, dz] = going ? [me.wx / Math.hypot(me.wx, me.wz), me.wz / Math.hypot(me.wx, me.wz)] : [-Math.cos(yaw), -Math.sin(yaw)];
		const spot = { x: me.x + dx * 0.22, z: me.z + dz * 0.22 };
		// Open water there: no deck, no land, and nothing built at any height they could land on.
		const land = ground(spot.x, spot.z);
		if (land !== null && land > -0.3) return null;
		for (const d of [0.08, 0.15, 0.22]) {
			const [x, z] = [me.x + dx * d, me.z + dz * d];
			if (d > 0.1 && kitWorks.stackAt(x, z, GRID).some((y) => y >= -2)) return null;
		}
		return { ...spot, high: me.y > 0.3 };
	};
	/** How far a swimmer reaches up for the edge of a deck built with the kit. */
	const KIT_CLIMB = 0.3;
	/** A deck built with the kit whose edge is low enough over the water to be hauled up onto from it (a storey or less), nearest a swimmer: the edge, and a step in from it. */
	const kitEdgeNear = () => {
		if (!me.wet || !kitWorks.size()) return null;
		let best: { x: number; z: number; to: { x: number; z: number }; top: number; d: number } | null = null;
		for (let k = 0; k < 16; k++) {
			const [ux, uz] = [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)];
			for (let d = 0; d <= 0.6; d += 0.04) {
				if (best && d >= best.d) break;
				const [x, z] = [me.x + ux * d, me.z + uz * d];
				const top = kitWorks.underfoot(x, z, 0.4, GRID).top;
				if (top === null) continue;
				if (top < 0 || top > 0.36) break;
				// Hauled up and over the edge, a rail or what stands along it too, to the first clear deck beyond.
				for (let on = 0.06; on <= 0.42; on += 0.04) {
					const [tx, tz] = [x + ux * on, z + uz * on];
					const there = kitWorks.underfoot(tx, tz, top + 0.03, GRID);
					if (there.blocked || there.top === null || Math.abs(there.top - top) > 0.06) continue;
					best = { x, z, to: { x: tx, z: tz }, top, d };
					break;
				}
				break;
			}
		}
		return best;
	};
	/** Over the edge of a deck built with the kit, rail or no rail: the nearest way to open water from where they stand, the way they face first. */
	const kitVaultSpot = () => {
		if (me.wet || me.ashore || !kitWorks.size()) return null;
		const feet = FREEBOARD + me.y;
		const on = kitWorks.underfoot(me.x, me.z, feet + 0.03, GRID);
		if (on.top === null || Math.abs(on.top - feet) > 0.06) return null;
		const yaw = follow.yaw();
		let best: { x: number; z: number; d: number } | null = null;
		for (let k = 0; k < 16; k++) {
			const a = Math.atan2(-Math.sin(yaw), -Math.cos(yaw)) + (k * Math.PI) / 8;
			const [ux, uz] = [Math.cos(a), Math.sin(a)];
			for (let d = 0.04; d <= 0.7; d += 0.04) {
				if (best && d >= best.d - 1e-6) break;
				const [x, z] = [me.x + ux * d, me.z + uz * d];
				if (kitWorks.stackAt(x, z, GRID).some((y) => y >= -2)) continue;
				const spot = { x: me.x + ux * (d + 0.1), z: me.z + uz * (d + 0.1) };
				const land = ground(spot.x, spot.z);
				if ((land !== null && land > -0.3) || kitWorks.stackAt(spot.x, spot.z, GRID).some((y) => y >= -2)) break;
				best = { ...spot, d };
				break;
			}
		}
		return best && best.d <= 0.45 ? { x: best.x, z: best.z, high: feet > 0.6 } : null;
	};
	/** Over the side. From the edge of what is built, or from the boat, into the water beside it. */
	const jump = () => {
		const tug = tugs[me.aboard];
		let spot: { x: number; z: number; high: boolean } | null = null;
		if (below) return audio.deny();
		// The way they were going and how fast, on their feet or with the boat under them: it goes over the side with them.
		let [wayX, wayZ] = [me.wx, me.wz];
		if (tug) {
			const side = { x: tug.x - Math.sin(tug.heading) * 0.75, z: tug.z + Math.cos(tug.heading) * 0.75 };
			const land = ground(side.x, side.z);
			if (land !== null && land > -0.3) return audio.deny();
			spot = { ...side, high: false };
			const going = tug.upset === undefined ? tug.speed : 0;
			[wayX, wayZ] = [Math.cos(tug.heading) * going, Math.sin(tug.heading) * going];
			// Off a boat under way they come down further along, where her way has taken them, if that is open water too.
			const on = Math.sign(going) * Math.min(1.4, Math.abs(going) * 0.3);
			const along = { x: side.x + Math.cos(tug.heading) * on, z: side.z + Math.sin(tug.heading) * on };
			if (Math.abs(on) > 0.05 && (ground(along.x, along.z) ?? -9) <= -0.3) spot = { ...along, high: false };
			// She is left with her way on, and loses it as a boat does with nobody at the wheel; one that has gone over lies where she is.
			Object.assign(tug, { speed: going, turn: 0, kx: 0, kz: 0, called: null });
			me.aboard = -1;
			ui.helm(null);
		} else spot = ledgeSpot() ?? kitVaultSpot();
		// Just stepped back from the edge, it is still there to go over for a moment (feel.ts `COYOTE`), if the water past it is still open.
		const seen = edgeSeen;
		if (!spot && !tug && !me.wet && !me.ashore && seen && within(seen.at, time, COYOTE)) {
			const land = ground(seen.x, seen.z);
			if ((land === null || land <= -0.3) && !kitWorks.stackAt(seen.x, seen.z, GRID).some((y) => y >= -2)) spot = { x: seen.x, z: seen.z, high: seen.high };
		}
		// Pressed a moment before the edge is reached, it is kept, and done when it is (feel.ts `BUFFER`); refused only if it is not.
		if (!spot && !tug && !me.wet && !me.ashore && kitWorks.size()) {
			jumpAsked = time;
			return;
		}
		if (!spot) return audio.deny();
		jumpAsked = null;
		edgeSeen = null;
		const to = spot;
		hand.play("pull", to.high ? 0.8 : 0.5);
		Object.assign(me, { wx: 0, wz: 0, work: null });
		const entry = Math.hypot(wayX, wayZ);
		const from = { ...eyeAt };
		me.move = {
			since: time,
			lasts: to.high ? 0.85 : 0.55,
			from,
			to: { x: to.x, y: 0.03, z: to.z },
			arc: to.high ? 0.1 : 0.14,
			then: () => {
				// They go in the way they were going (from a stand, the way they hopped), with most of the speed they had, and carry on under for a moment.
				const [hx, hz] = [to.x - from.x, to.z - from.z];
				const [dx, dz] = entry > 0.3 ? [wayX / entry, wayZ / entry] : Math.hypot(hx, hz) > 1e-3 ? [hx / Math.hypot(hx, hz), hz / Math.hypot(hx, hz)] : [-Math.cos(follow.yaw()), -Math.sin(follow.yaw())];
				const keep = wayKept(entry);
				Object.assign(me, { x: to.x, z: to.z, wet: true, ashore: false, depth: to.high ? 0.9 : 0.4, rising: true, y: 0, eye: -0.3, vx: dx * keep, vy: to.high ? -0.8 : -0.3, vz: dz * keep });
				bodies.breathe(to.x, -0.2, to.z, to.high ? 12 : 7);
				audio.plunge(to.high ? 1.6 : 1);
				// The water hits back: lightly off a low deck, and from up high hard enough to hold the world a moment.
				follow.kick(shake(to.high ? "leap" : "plunge"));
				scene.ripple(to.x, to.z, to.high ? 1.8 : 1);
			},
		};
	};
	/** The nearest way out of the water: a ladder, a dock, or the colonist's own tug. `d` is how far off it is. */
	const wayOut = (tugToo = true) => {
		let best: { kind: "ladder" | "tug"; x: number; z: number; d: number; to: { x: number; z: number }; top?: number } | null = null;
		const offer = (kind: "ladder" | "tug", x: number, z: number, to: { x: number; z: number }, reach: number, top?: number) => {
			const d = Math.max(0, Math.hypot(me.x - x, me.z - z) - reach);
			if (!best || d < best.d) best = { kind, x, z, d, to, top };
		};
		// The edge of a deck built with the kit, low over the water: hauled up onto it, as up a ladder.
		const low = kitEdgeNear();
		if (low) offer("ladder", low.x, low.z, low.to, KIT_CLIMB, low.top);
		const own = tugs[0];
		if (tugToo && own?.placed) offer("tug", own.x, own.z, { x: own.x, z: own.z }, TUG_REACH);
		return best as { kind: "ladder" | "tug"; x: number; z: number; d: number; to: { x: number; z: number }; top?: number } | null;
	};
	/** Up onto the edge of what is built, or aboard the boat. */
	const climbOut = (out: NonNullable<ReturnType<typeof wayOut>>) => {
		const own = tugs[0];
		const aboard = out.kind === "tug" && own;
		const to = aboard
			? { x: own.x + Math.cos(own.heading) * 0.32, y: raft.heightAt(own.x, own.z, 1) + 0.62, z: own.z + Math.sin(own.heading) * 0.32 }
			: { x: out.to.x, y: blockLift(out.to.x, out.to.z) + (out.top ?? 0) + EYE, z: out.to.z };
		me.towed = false;
		audio.water();
		hand.play("climb", out.kind === "ladder" ? 1.1 : 0.7);
		Object.assign(me, { vx: 0, vy: 0, vz: 0, work: null });
		me.move = {
			since: time,
			lasts: out.kind === "ladder" ? 1.1 : 0.7,
			from: { ...eyeAt },
			to,
			arc: -1,
			then: () => {
				Object.assign(me, { wet: false, depth: 0, rising: false, towed: false });
				if (aboard) {
					me.aboard = 0;
					Object.assign(own, { speed: 0, turn: 0, kx: 0, kz: 0, called: null });
					follow.face(own.heading, helmOf(me.vessel).look);
				} else Object.assign(me, { x: out.to.x, z: out.to.z, y: (out.top ?? 0) - FREEBOARD });
				audio.dock();
			},
		};
	};
	/** Where the tug's bow can put someone on dry land, if it is against a shore. */
	const shoreSpot = (tug: { x: number; z: number; heading: number }) => {
		for (let d = 0.7; d < 2.3; d += 0.15) {
			for (const turn of [0, 0.5, -0.5]) {
				const [x, z] = [tug.x + Math.cos(tug.heading + turn) * d, tug.z + Math.sin(tug.heading + turn) * d];
				const land = ground(x, z);
				if (land !== null && land > 0.02 && !walled(x, z)) return { x, z };
			}
		}
		return null;
	};
	/** The way the eyes look, as a direction in the world. */
	const gaze = () => {
		const [yaw, pitch] = [follow.yaw(), follow.pitch()];
		return { x: -Math.cos(pitch) * Math.cos(yaw), y: -Math.sin(pitch), z: -Math.cos(pitch) * Math.sin(yaw) };
	};
	/** How far the hand reaches for a thing looked at. */
	const ARM = 0.5;
	/** How near one of the pod must be to take its fin, and to be fed. */
	const POD_HOLD = 1.3;
	const POD_FEED = 1.6;
	/** What the hand would take: the thing looked at within reach, on the seabed, afloat or ashore, or a shoal to net from. */
	const withinReach = (): Find | null => {
		if (!(me.wet || me.ashore) || me.aboard >= 0) return null;
		const f = gaze();
		return finds.aimed(me.x + adrift.x, me.wet ? -me.depth : (ground(me.x, me.z) ?? 0) + EYE, me.z + adrift.z, f.x, f.y, f.z, ARM, SHOAL_REACH);
	};
	/** What takes a moment to get loose, and the word for doing it. Anything else is simply taken. */
	const WORK: Record<string, { verb: string; doing: string; seconds: number }> = {
		"kelp:bed": { verb: "Cut", doing: "Cutting", seconds: 2.4 },
		"pearl:bed": { verb: "Pry out", doing: "Prying out", seconds: 3 },
		"ore:bed": { verb: "Work loose", doing: "Working loose", seconds: 2 },
		"scrap:bed": { verb: "Wrench free", doing: "Wrenching free", seconds: 1.6 },
		"stone:bed": { verb: "Lift", doing: "Lifting", seconds: 1 },
		"fruit:land": { verb: "Pick", doing: "Picking", seconds: 0.5 },
	};
	const workFor = (find: Find) => {
		const work = WORK[`${find.item}:${find.lies}`];
		if (!work) return null;
		const knife = living.has("knife") && (find.item === "kelp" || find.item === "pearl");
		return { ...work, seconds: work.seconds * (knife ? 0.35 : 1) * living.work(), knife };
	};
	/** What a shoal is fished with: the net or the spear if one is in the hand, else whichever there is, else bare hands. */
	const shoalTool = (): "net" | "spear" | null => {
		const held = living.held();
		if (held === "net" || held === "spear") return held;
		return living.has("net") ? "net" : living.has("spear") ? "spear" : null;
	};
	/** A shoal draws together and loosens on a slow beat: a throw while it is bunched takes one more. */
	const bunched = (find: Find) => (time / 3.2 + find.id * 0.37) % 1 < 0.3;
	const netWait = () => (shoalTool() === "spear" ? 0.7 : NET_EVERY);
	/** The words on the prompt for taking a thing. */
	const takeWord = (find: Find) => {
		if (find.lies === "shoal") return shoalTool() === "spear" ? "Spear a fish" : bunched(find) ? "Net now: the shoal is bunched" : "Net a fish";
		const work = workFor(find);
		return `${work?.verb ?? "Take"} ${itemName(find.item, find.gives).toLowerCase()}`;
	};
	/** A thing comes away in the hand: into the bag (or, lifted by the tug, into the store). `more` is what skill or a tool adds. */
	const pocket = (find: Find, more = 0, stowed = false) => {
		if (find.lies === "shoal") {
			const taken = (netted.get(find.id) ?? 0) + 1;
			if (taken >= SHOAL_HOLDS) {
				netted.delete(find.id);
				finds.take(find.id, clock());
				ui.news("The shoal has scattered: it gathers again in a while");
			} else netted.set(find.id, taken);
		} else finds.take(find.id, clock());
		let got = find.gives + more;
		if (stowed) body.store.set(find.item, (body.store.get(find.item) ?? 0) + got);
		else got = put(find.item, got);
		body.harvested += got;
		// landbuild: a palm's fruit gives a nut to plant, driftwood a sapling, kelp a seagrass sprig: none when nothing went into the bag.
		const seed = got > 0 ? seedFrom(find.item) : null;
		if (seed) sown.seeds.set(seed, (sown.seeds.get(seed) ?? 0) + 1);
		todo.add("gathered", got);
		if (find.item === "pearl") todo.add("pearls", got);
		if (find.item === "fish") todo.add("fish", got);
		audio.pickup(find.item);
		ui.float(`+${got} ${itemName(find.item, got)}`, size.width / 2, size.height * 0.56, "good");
		ui.took?.({ item: find.item, label: itemName(find.item, got), n: got, carried: carried(), limit: kit().carry, stowed });
		living.practise("forage", got);
		dirty = true;
		// What turns up with it: a page in the scrap, a bottle in the driftwood, something left in the old camp.
		if (pendingLore || find.lies === "shoal") return;
		const pick = Math.random();
		const byWreck = Math.hypot(find.x - wreckAt.x, find.z - wreckAt.z) < 8;
		const where = find.item === "scrap" && (byWreck || Math.random() < 0.12) ? "wreck" : find.item === "wood" && find.lies !== "bed" && Math.random() < 0.08 ? "beach" : find.lies === "land" && lightOf(cycle) === "day" && Math.random() < 0.3 ? "camp" : null;
		if (where) pendingLore = loreAt(where, story.seen, { pick }) ?? null;
	};
	const gather = () => {
		if (me.work) return;
		// landbuild: a grown plant within reach is taken from first.
		if (reapSown()) return;
		const find = withinReach();
		if (!find) {
			// landbuild: with nothing else in reach ashore, a pull at the wild grass underfoot, a tuft to plant now and then.
			if (pullTuft()) return;
			hand.play("reach", 0.3);
			return audio.deny();
		}
		if (find.lies === "shoal" && time - me.netted < netWait()) return audio.deny();
		if (carried() >= kit().carry) {
			audio.deny();
			return ui.news("The bag is full: stow it on your raft", "bad");
		}
		if (find.lies === "shoal") {
			const tool = shoalTool();
			if (tool && living.held() !== tool) hold(tool);
			hand.play(tool === "spear" ? "thrust" : "throw", 0.4);
			me.netted = time;
			return pocket(find, (tool === "net" ? 1 : 0) + (bunched(find) ? 1 : 0));
		}
		const work = workFor(find);
		if (!work) {
			hand.play("grab", 0.3);
			return pocket(find);
		}
		if (work.knife && living.held() !== "knife") hold("knife");
		hand.play("reach", 0.25);
		me.work = { id: find.id, since: time, lasts: work.seconds, label: `${work.doing} ${itemName(find.item, 2).toLowerCase()}`, beat: time };
	};
	/** Work under the hand goes on while they stay by it; it is lost if they drift off. */
	const labour = () => {
		const work = me.work;
		if (!work) return;
		const find = finds.get(work.id);
		const near = find && finds.ready(work.id) && (me.wet || me.ashore) && Math.hypot(find.x - me.x - adrift.x, find.z - me.z - adrift.z) < ARM + 0.4 && Math.abs(find.y - (me.wet ? -me.depth : (ground(me.x, me.z) ?? 0))) < ARM + 0.4;
		const done = (time - work.since) / work.lasts;
		if (!find || !near) {
			me.work = null;
			ui.work?.(null);
			return;
		}
		if (done >= 1) {
			me.work = null;
			ui.work?.(null);
			hand.play("grab", 0.3);
			return pocket(find, find.item === "kelp" && living.has("knife") ? 1 : 0);
		}
		if (time - work.beat > 0.45) {
			work.beat = time;
			hand.play("swing", 0.4);
			audio.work();
			if (me.depth > 0.05) bodies.breathe(find.x - adrift.x, find.y + 0.1, find.z - adrift.z, 1, 0.6);
		}
		ui.work?.({ label: work.label, done });
	};
	/** A life is lost. The screen goes dark; they wake on the starter raft with half of what was in the bag, or it is over. */
	let fade: null | { since: number; turned: boolean; why: "shark" | "drowned" | "starved" | "lurker" | "cold" } = null;
	const loseLife = (why: "shark" | "drowned" | "starved" | "lurker" | "cold") => {
		if (fade) return;
		// In Creative nothing can kill: the body is made whole again instead.
		if (mode.creative) {
			Object.assign(body, { breath: kit().breath, hunger: FED });
			warmth = 100;
			return;
		}
		body.lives = Math.max(0, body.lives - 1);
		me.towed = false;
		me.move = null;
		creatures.calm();
		audio.bite();
		if (why === "shark" || why === "lurker") {
			follow.kick(0.9);
			ui.hurt?.();
		}
		fade = { since: time, turned: false, why };
		const said = { shark: "A shark took you", drowned: "Out of breath", starved: "Nothing left to eat", lurker: `The ${LURKER_NAME}s reached you`, cold: "The cold took you" }[why];
		Object.assign(me, { work: null, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0 });
		fight.cue = null;
		ui.counter?.(null);
		ui.work?.(null);
		ui.fade(body.lives > 0 ? `${said} · ${body.lives} ${body.lives === 1 ? "life" : "lives"} left` : said);
		dirty = true;
	};
	/** Half way through the dark: what the lost life costs, and where they wake. */
	const wake = (why: "shark" | "drowned" | "starved" | "lurker" | "cold") => {
		// A life costs half of what was in the bag; the last of them costs all of it.
		for (const [id, n] of [...body.bag]) {
			const left = body.lives <= 0 ? 0 : n - Math.ceil(n * LOSS);
			if (left > 0) body.bag.set(id, left);
			else body.bag.delete(id);
		}
		if (body.lives <= 0) {
			// The last life: fished out by the town's tug and put back on the starter raft, the bag gone. Nothing ends.
			body.lives = kit().life;
			ui.news("Rescued by the tug · The bag is lost", "bad");
		}
		embark();
		body.breath = kit().breath;
		if (why === "starved") body.hunger = AFTER_STARVING;
		ui.helm(null);
		persist();
	};

	/** Shows on the figure and in the hand what is worn and held. */
	const syncKit = () => {
		const held = living.held();
		hand.hold(held);
		if (!me.mesh) return;
		me.mesh.hold(held);
		for (const id of ["mask", "fins", "tank", "wetsuit", "vest", "helmet", "greaves", "boots"] as const) me.mesh.wear(id, living.wearing(id));
	};
	const hold = (id: string | null) => {
		living.holdTool(id);
		if (id) [workTool, seedHeld] = [null, null];
		syncKit();
	};
	/** Puts the colonist on the starter raft, looking at their town from close by. */
	// ── Fuel: what each boat runs on, what the raft has in its tank, and the cans carried (fuel.ts) ─────────────────────
	/** Each boat's tank or battery. A boat is full when it is first had: built, learned or given. */
	const tanks = new Map<VesselId, Tank>((Object.entries(fuelKept?.tanks ?? {}) as [VesselId, [number, number, number]][]).filter(([id]) => id in ENERGY).map(([id, kept]) => [id, keptTank(id, kept)]));
	const tankOf = (id: VesselId) => {
		let tank = tanks.get(id);
		if (!tank) {
			tank = fullTank(id);
			tanks.set(id, tank);
		}
		return tank;
	};
	/** Litres of each fuel in the raft's fuel tank, and full jerrycans carried. */
	const fuelStore: Record<FuelKind, number> = { bio: fuelKept?.store[0] ?? STORE_START.bio, oil: fuelKept?.store[1] ?? STORE_START.oil };
	const cans: Record<FuelKind, number> = { bio: fuelKept?.cans[0] ?? 0, oil: fuelKept?.cans[1] ?? 0 };
	/** Whether a boat is the colonist's to take out: the skiff always, one given, one learned, or any in Creative. */
	const hasBoat = (id: VesselId) => id === "skiff" || givenBoats.has(id) || living.owned(id) || mode.creative;
	/** What the first boat is drawn as: the colonist's own while there is one, a tug of the fleet for a Mayor. */
	let ownKind: VesselId = "tug";
	const fitOwn = () => {
		const own = tugs[0];
		const want = me.vessel;
		if (!own || ownKind === want) return;
		own.boat.remove();
		own.boat = createBoat(scene, want);
		ownKind = want;
		own.boat.moveTo(own.x, own.z);
		own.boat.face(-own.heading);
	};
	const fuelState = (): FuelSave => ({
		vessel: me.vessel,
		tanks: Object.fromEntries([...tanks].map(([id, tank]) => [id, [Math.round(tank.bio * 10) / 10, Math.round(tank.oil * 10) / 10, Math.round(tank.kwh * 100) / 100]])),
		store: [Math.round(fuelStore.bio), Math.round(fuelStore.oil)],
		cans: [cans.bio, cans.oil],
		given: [...givenBoats],
	});
	const embark = () => {
		fitOwn();
		const home = homeSpot();
		// In the middle of the starter raft's deck.
		Object.assign(me, { x: home.x, z: home.z, aboard: -1, ix: 0, iy: 0, y: -RISE, wet: false, depth: 0, ashore: false, up: 0, rising: false, towed: false, move: null, trip: false });
		Object.assign(me, { vx: 0, vy: 0, vz: 0, wx: 0, wz: 0, work: null, trawl: false, lift: null, asleep: -1 });
		me.mesh ??= bodies.body(undefined, lookOf(skin));
		// Looking out over the raft's open side (−z, the ladder side, where the boat is tied and the first driftwood
		// floats): the open water and what is to be done, not the back row's bunk and tank a step away.
		follow.face(-Math.PI / 2, 0.05, true);
		syncKit();
	};
	embark();
	// Saved in the water or on the land: that is where they still are.
	if (save?.me) {
		const [x, z, where, depth] = save.me;
		const land = ground(x, z);
		const own = tugs[0];
		if (where === 3 && own) {
			// Aboard the tug: it lies where it lay, heading as it headed, with them at the wheel.
			Object.assign(own, { x, z, heading: depth, placed: true, speed: 0, turn: 0, kx: 0, kz: 0, called: null });
			own.boat.moveTo(own.x, own.z);
			own.boat.face(-own.heading);
			me.aboard = 0;
			follow.face(own.heading, helmOf(me.vessel).look);
		} else if (where === 2 && land !== null && land >= WADE) Object.assign(me, { x, z, ashore: true });
		else if (!hullAt(x, z) || depth >= HULL) Object.assign(me, { x, z, wet: true, depth: where === 1 ? depth : 0 });
	}
	/** The wheel and throttle while aboard, the legs ashore: `ix` right, `iy` ahead, each −1 to 1. Call every frame. */
	const walk = (ix: number, iy: number) => {
		// A diver hangs under the deck they went in from: the legs and the wheel wait for them.
		// At a boat's wheel, looking below, the boat is still driven.
		const still = below && me.aboard < 0;
		// Looking below, the keys slide the view over the water instead: the way to get about what is being built down there.
		belowSlide.x = still ? Math.max(-1, Math.min(1, ix)) : 0;
		belowSlide.y = still ? Math.max(-1, Math.min(1, iy)) : 0;
		me.ix = still ? 0 : Math.max(-1, Math.min(1, ix));
		me.iy = still ? 0 : Math.max(-1, Math.min(1, iy));
	};
	/** Up or down in the water while it is held: 1 for the surface, −1 for the deep. */
	const swim = (up: number) => {
		me.up = Math.max(-1, Math.min(1, up));
	};
	/** How far the bow and the stern of each boat are from its middle, as each is drawn (see `scaleOf`). */
	/**
	 * Lets a hull that has run into something keep the part of its way that runs along it: moved from (`wasX`, `wasZ`)
	 * along x alone, or along z alone, whichever `free` allows and goes further, losing a share of its speed. False if
	 * neither does, and it is left where it was put.
	 */
	const slideAlong = (tug: (typeof tugs)[number], wasX: number, wasZ: number, free: (x: number, z: number) => boolean) => {
		const [dx, dz] = [tug.x - wasX, tug.z - wasZ];
		const ways = ([[wasX + dx, wasZ], [wasX, wasZ + dz]] as const).filter(([x, z]) => free(x, z)).sort((a, b) => Math.hypot(b[0] - wasX, b[1] - wasZ) - Math.hypot(a[0] - wasX, a[1] - wasZ));
		const way = ways[0];
		if (!way || Math.hypot(way[0] - wasX, way[1] - wasZ) < 1e-5) return false;
		const kept = Math.hypot(way[0] - wasX, way[1] - wasZ) / Math.max(1e-5, Math.hypot(dx, dz));
		Object.assign(tug, { x: way[0], z: way[1], speed: tug.speed * Math.max(0.5, kept) });
		return true;
	};
	/**
	 * How high the bottom may come under each hull before she is aground and goes no further (world units below the
	 * still water, a unit being 12 m): about her draught. The small boats run up onto a beach, the bigger lie off it.
	 */
	const BEACHES_AT: Partial<Record<VesselId, number>> = { dinghy: -0.02, skiff: -0.025, jetski: -0.02, speedboat: -0.04, plane: -0.04, mbr2: -0.08, sub: -0.15, tug: -0.18, be12: -0.1, be200: -0.12, lun: -0.25 };
		/** The most a hovercraft's skirt climbs at once: a beach's slope, a low step; not a cliff. */
	const HOVER_STEP = 0.12;
	/** What each boat's motor sounds like (audio.ts). */
	const MOTOR_OF: Record<VesselId, MotorKind> = { tug: "tug", dinghy: "skiff", skiff: "electric", speedboat: "skiff", jetski: "skiff", sub: "sub", plane: "prop", mbr2: "prop", be12: "turbo", be200: "jet", lun: "jets", blimp: "airship", v6: "airship", hover: "fan", srn6: "cushion" };
	/** A loop or a roll under way, asked for with a double tap, and the taps that ask: the last sign each key had and when it was pressed. */
	const stunt = { doing: null as "loop" | "roll" | null, sign: 0, until: 0, left: 0, up: 0, side: 0, at: { up: -9, side: -9 }, dir: { up: 0, side: 0 } };
	/** How heavily each aircraft answers the stick when flying free (aero.ts `aeroOf`): the seaplane nimblest, the big flying boats slowest. */
	const AERO_WEIGHT: Partial<Record<VesselId, number>> = { plane: 1, mbr2: 1.3, be12: 1.6, be200: 1.8 };
	const HULL_HALF: Record<VesselId, number> = { tug: 0.56, dinghy: 0.17, skiff: 0.2, speedboat: 0.31, jetski: 0.14, sub: 0.23, plane: 0.45, mbr2: 0.57, be12: 0.95, be200: 1, lun: 1.85, blimp: 0.3, v6: 0.5, hover: 0.19, srn6: 0.52 };
	/** How far a craft reaches from its middle as it is seen: its hull, or an airship's envelope over its gondola. */
	const VIEW_HALF: Record<VesselId, number> = { ...HULL_HALF, blimp: 1.2, v6: 2.4 };
	// ── Free building: modules on a grid, set down by hand (blocks.ts), in structures each on a grid of its own (works.ts)
	const kitWorks = createWorks(save?.kit);
	/** Where a structure's grid lies (works.ts): the first's is the town's own. */
	const frameOf = (s: number): Frame => kitWorks.get(s)?.frame ?? BASE_FRAME;
	// A new base begins on its starter raft (migrate.ts `STARTER_RAFT`), laid in the first structure where the starter raft
	// used to be: pontoons at the waterline, a deck over them, rails on three sides, and what a castaway starts with.
	// The same cell migrate.ts lays an old base's starter raft round: the one the raft's middle was in.
	const homeCell = [Math.floor(site.x / BLOCK), Math.floor(site.z / BLOCK)] as const;
	if (!save) for (const [x, y, z, id, turn] of STARTER_RAFT) kitWorks.put(0, Number(x) + homeCell[0], Number(y), Number(z) + homeCell[1], String(id), Number(turn ?? 0), 0, 0);
	// ── Digging, mining, draining and drilling (dig.ts; what it looks like, digview.ts) ────────────────────────────────
	/** What has been dug out of the bottom here: the seabed asks it the ground's height everywhere from now on. */
	const digField = createDigField(save?.dig);
	dugRef = digField;
	digInto(digField);
	seabed.dug();
	scenery.digInto(digField);
	finds.settle(); // the finds laid before the dug ground was read: put down into the pits
	// ── Caves (caves.ts, caveview.ts) hook: tunnels cut into the rock as a volume, under the ground's top. ──
	/**
	 * Where a natural cave might open, round a point of the world: the steepest place on the land's flank in each
	 * square 12 units (144 m) a side, on a fixed lattice so the same land gives the same places, facing downhill.
	 */
	const caveSpots = (cx: number, cz: number, reach = 96): CaveSpot[] => {
		const [STEP, SQUARE] = [2.5, 12];
		// Read off the land as it was made, not as dug, round a centre fixed to the region: the same places after a load and for everyone.
		[cx, cz] = [Math.round(cx / 48) * 48, Math.round(cz / 48) * 48];
		const bare = (x: number, z: number) => solid.groundAt(x, z).bare;
		const best = new Map<string, CaveSpot & { steep: number }>();
		for (let x = Math.round((cx - reach) / STEP) * STEP; x <= cx + reach; x += STEP)
			for (let z = Math.round((cz - reach) / STEP) * STEP; z <= cz + reach; z += STEP) {
				const g = solid.groundAt(x, z);
				// Not at the tide line: a mouth's ball (0.12 under the top, up to 0.18 round) there dips under the sea's level,
				// and the sea's face shows through the cut beach as a flat disc in a pit. Under the water, or dry hillside.
				if (g.surface !== "land" || g.bare < -1.5 || g.bare > 1.5 || Math.abs(g.bare) < 0.45) continue;
				const [gx, gz] = [bare(x + 0.1, z) - bare(x - 0.1, z), bare(x, z + 0.1) - bare(x, z - 0.1)];
				const steep = Math.hypot(gx, gz) / 0.2;
				if (steep < 1) continue;
				const k = `${Math.floor(x / SQUARE)},${Math.floor(z / SQUARE)}`;
				if ((best.get(k)?.steep ?? 0) < steep) best.set(k, { x, z, out: [-gx, -gz], steep });
			}
		return [...best.values()].map(({ x, z, out }) => ({ x, z, out }));
	};
	{
		const caves = createCaves({ top: (x, z) => solid.heightAt(x, z), bare: (x, z) => solid.groundAt(x, z).bare }, save?.caves);
		caveRef = { caves, view: createCaveView(scene, caves) };
		// A few natural caves to find, the same for everyone in a climate: from the steep flanks of the land near home.
		caves.addNatural(planCaves(villageSeed ^ 0x5ca7e, caveSpots(adrift.x, adrift.z), { ...caves.ground, top: caves.ground.bare })); // the land undug: the same caves after a load
		caveRef.view.shift(adrift.x, adrift.z);
		caveRef.view.rebuild();
		// Nothing grows over a mouth, where the land's faces are cut away: grass there would stand on air.
		scenery.mouthsInto((x, z) => caves.mouths().some((m) => Math.hypot(x - m.x, z - m.z) < m.r));
		for (const m of caves.mouths()) scenery.dug(m.x - m.r, m.z - m.r, m.x + m.r, m.z + m.r); // what was laid before it knew
	}
	const worldNet = shareWorld({ dig: digField, caves: () => caveRef, plants: sown.plants, today: () => day + cycle, scenery, seabed, changed: () => void (dirty = true) }); // net: the ground dug, tunnelled and planted, shared with friends on the same seas
	// The living bottom keeps out of the islands: it is told where their land is, down their flanks.
	landInto((x, z) => solid.heightAt(x, z));
	// The sea left standing in rooms when the game was last saved; rooms the save says nothing of are dry.
	for (const [s, rows] of Array.isArray(save?.flooded) ? save.flooded : []) kitWorks.get(s)?.blocks.loadSea(rows);
	const workView = createWorkView(scene);
	/** What strokes have dug and not yet come to a whole thing. */
	const spoil = freshSpoil();
	/** Pits ashore dug down under the sea's level, said once each. */
	const flooded = new Set<string>();
	/** The battery pack the powered tools run on: 0 flat to 1 full. It charges on the decks of home. */
	let workCharge = Number.isFinite(save?.charge) ? Math.max(0, Math.min(1, save?.charge ?? 1)) : 1;
	/** Whether the tool is at work: held to it (the mouse's button down), or a tap's stroke still going; the next stroke's time; the last word said, and when. */
	const working = { held: false, until: 0, next: 0, said: "", saidAt: -9, rig: null as (typeof sunk)[number] | null, rigUntil: 0 };
	const workDir = new THREE.Vector3();
	/** A room's sea a swimmer stands up out of (a share of its storey, about waist-deep), and one a walker is swept off their feet by. */
	const STAND_WET = 0.35;
	const SWEPT_WET = 0.45;
	/** The tool in hand, picked from the Tools tab: the bar's part and the hand's own tool are put down for it. */
	const pickWork = (id: WorkId | null) => {
		if (id) {
			barChoose(-1);
			hold(null);
			tool = null;
			seedHeld = null;
		}
		workTool = id;
		workView.hold(id, hand.group.parent);
		if (id) ui.news(`In hand: ${WORK_TOOLS[id].name}`);
	};
	const WORK_ICONS: Record<WorkId, string> = {
		shovel: "M-8 8L2-2M2-2L6-8L9-5L4-1Z",
		dredge: "M-9 6Q-4 9 0 4T8-4M8-4L5-8M8-4L9.5 0",
		pick: "M-7 8L3-3M-4-7Q3-9 9-3",
		drill: "M-8 3H2V-3H-8ZM2 0H9M-5 3V8",
		pump: "M-3-8H3V8H-3ZM0-8V-10M-6-10H6M3 4H9V9",
	};
	for (const id of WORK_IDS) registerItem({ id: `work:${id}`, kind: "other", ref: id, tab: "tool", label: WORK_TOOLS[id].name, icon: WORK_ICONS[id], keywords: [id, WORK_TOOLS[id].verb, WORK_TOOLS[id].about, "tool hand dig mine drill drain"], pick: () => pickWork(id) });
	/** Says a word about the work, but not the same one over and over. */
	const workSay = (text: string, tone?: "good" | "bad") => {
		if (working.said === text && time - working.saidAt < 4) return;
		[working.said, working.saidAt] = [text, time];
		ui.news(text, tone);
	};
	/** Puts what came up into the bag (as far as there is room), and says so over the work. */
	const gainWork = (items: Partial<Record<ItemId, number>>) => {
		for (const [id, n] of Object.entries(items) as [ItemId, number][]) {
			if (!(n > 0)) continue;
			const got = put(id, n);
			if (got < n) workSay("The bag is full: stow it on your raft", "bad");
			if (!got) continue;
			body.harvested += got;
			todo.add("gathered", got);
			ui.float(`+${got} ${itemName(id, got)}`, size.width / 2, size.height * 0.56, "good");
			ui.took?.({ item: id, label: itemName(id, got), n: got, carried: carried(), limit: kit().carry, stowed: false });
		}
	};
	/** Where the tool meets the bottom or the land: along the look from the eyes, within its reach (in the town's frame). */
	const workAim = (reach: number) => {
		const dir = scene.camera.getWorldDirection(workDir);
		// From outside the body the look starts at the head, not at the camera behind it.
		const eye = outside() ? { x: me.x, y: me.wet ? -me.depth + 0.1 : FREEBOARD + me.y + 0.12, z: me.z } : scene.camera.position;
		for (let t = 0.02; t <= reach + 0.1; t += 0.01) {
			const [x, y, z] = [eye.x + dir.x * t, eye.y + dir.y * t, eye.z + dir.z * t];
			// The ground the stroke lands on, the land's or the seabed's, as dug (solid.ts).
			const bed = solid.groundAt(x + adrift.x, z + adrift.z);
			if (y <= bed.y) return { x, y: bed.y, z, land: bed.surface === "land" };
		}
		return null;
	};
	/** The room a point of the colonist is in, and how full of the sea it is there. */
	const roomHere = () => kitWorks.wetAt(me.x, me.wet ? -me.depth - 0.06 : FREEBOARD + me.y + 0.06, me.z, GRID);
	/** A rig whose drill string can be worked from here: within a few metres of its head across the water. */
	const rigToDrill = () => (me.aboard < 0 ? (sunken("rig").find((b) => Math.hypot(b.x - me.x, b.z - me.z) < RIG_DRILL) ?? null) : null);
	/** One stroke of the tool in hand, of `gap` seconds' work. */
	const stroke = (spec: WorkTool, gap: number) => {
		if (spec.powered && !mode.creative) {
			if (workCharge <= 0) return workSay(`The ${spec.name.toLowerCase()}'s battery is flat: it charges on the deck`, "bad");
			workCharge = Math.max(0, workCharge - spec.drain * gap);
		}
		if (spec.kind === "pump") {
			const room = roomHere();
			const st = room ? kitWorks.get(room.s) : null;
			if (!room || !st) return workSay("Pump inside a room shut in from the sea");
			const took = st.blocks.pump(room.at[0], room.at[1], room.at[2], (spec.pumps * gap) / CELL_M3);
			if (took <= 0) return workSay("The room is dry");
			hand.play("pull", 0.3);
			audio.pumping(st.blocks.room(room.at[0], room.at[1], room.at[2]) ?? 0); // Sound (audio.ts): the pump's hum and the water's gurgle, thinner as the room empties.
			if ((st.blocks.room(room.at[0], room.at[1], room.at[2])?.held ?? 0) <= 0) workSay("Pumped dry", "good");
			dirty = true;
			return;
		}
		// A drill over a rig drives its string down into the oil.
		const rig = spec.id === "drill" ? rigToDrill() : null;
		if (rig) {
			const rich = oreHere(rig.x, rig.z);
			[working.rig, working.rigUntil] = [rig, time + 1.2];
			audio.rigDrill(true); // Sound (audio.ts): the drill string's deep drone, kept up by each stroke and fading when they stop.
			if (rich < DRY_HOLE) return workSay("A dry hole: no oil under this rig", "bad");
			const was = rig.held;
			rig.held = Math.min(RIG_HOLD, rig.held + drillOil(rich, gap, RIG_PAY));
			if (rig.held > was) audio.glug(); // Sound (audio.ts): oil coming up the string.
			if (rig.held >= RIG_HOLD && was < RIG_HOLD) workSay("The rig's tank is full: collect it", "good");
			dirty = true;
			return;
		}
		// Caves (caves.ts) hook: a stroke at a steep face, under an overhang or along a tunnel cuts into the rock as a volume.
		if (caveStroke(spec, gap)) return;
		const aim = workAim(spec.reach);
		if (!aim) return workSay(me.wet ? "Nothing in reach: swim down to the bottom" : "Nothing in reach");
		if (aim.land) {
			// Ashore the ground is dug as the bottom is: sand and earth by the shovel, rock by the pick. Not where a trunk,
			// a boulder or a house stands, nor through a jetty's deck.
			const [lx, lz] = [aim.x + adrift.x, aim.z + adrift.z];
			if (scenery.solid(lx, lz) || walled(aim.x, aim.z)) return workSay("Something stands there");
			if (scenery.decked(lx, lz)) return workSay("A deck is in the way"); // terrain: not dug through a jetty's deck (scenery `decked`).
			const cover = scenery.cover(lx, lz);
			const got = sink(spec, gap, lx, lz, cover === Cover.rock ? 1 : cover === Cover.sand ? 0 : 0.25, oreHere(aim.x, aim.z));
			if (!got) return;
			const r = Math.max(spec.radius, SHAFT_WIDE) + 0.05;
			scenery.dug(lx - r, lz - r, lx + r, lz + r);
			seabed.dug([...got]);
			// Dug down under the sea's level, the sea comes into the pit.
			const low = scenery.ground(lx, lz);
			if (low !== null && low < 0 && !flooded.has(`${Math.round(lx * 20)},${Math.round(lz * 20)}`)) {
				flooded.add(`${Math.round(lx * 20)},${Math.round(lz * 20)}`);
				workSay("The sea comes in");
			}
			dirty = true;
			return;
		}
		const [wx, wz] = [aim.x + adrift.x, aim.z + adrift.z];
		// What grows there comes away first, and what lives there is scared off; kelp and weed come up as kelp.
		if (!seabed.ecology.isCleared(wx, wz)) {
			const taken = seabed.ecology.clear(wx, wz, spec.radius * 1.8 + 0.05);
			if (taken > 0) gainWork({ kelp: Math.max(1, Math.round(taken / 4)) });
		}
		const got = sink(spec, gap, wx, wz, rockAt(wx, wz), oreAt(wx, wz));
		if (!got) return;
		seabed.dug([...got]);
		dirty = true;
	};
	/**
	 * One stroke of a digging or mining tool into the ground at a point of the world, through the layers under it
	 * (dig.ts `LAYERS`): sand and clay to anything, stone and the deep rock to the pick and the drill only, each slower
	 * the harder it is; and bedrock to nothing, the tool thrown back off it with a ring. `surface` is how much of the
	 * top layer is rock where it lies (bare rock, sand). What came up goes in the bag; the chunks it touched come back,
	 * or null when nothing was dug.
	 */
	/** The least half-width a hole is sunk to (dig.ts `shaftWall`): its foot some 2.4 m across, room for a swimmer and their view down it. */
	const SHAFT_WIDE = 0.14;
	const sink = (spec: WorkTool, gap: number, wx: number, wz: number, surface: number, rich: number) => {
		const bed = bedrockAt(wx, wz);
		const layer = LAYERS.find((l) => l.id === solid.groundAt(wx, wz).layer) ?? layerAt(-digField.at(wx, wz), bed);
		if (layer.id === "bedrock") {
			hand.play("swing", 0.15);
			audio.bedrock();
			workSay("Bedrock", "bad");
			return null;
		}
		if (!layer.shovel && spec.kind === "dig") {
			audio.bedrock();
			workSay(`${layer.id === "ore" ? "Deep rock" : "Stone"}: the pick or the drill`, "bad");
			return null;
		}
		const hard = Math.min(1, layer.id === "sand" ? Math.max(layer.hard, surface) : layer.hard);
		const got = digField.lower(wx, wz, Math.max(spec.radius, SHAFT_WIDE), rateOf(spec, hard) * gap, () => hard, bed, true);
		if (!got.touched.size) {
			audio.bedrock();
			workSay("Bedrock", "bad");
			return null;
		}
		worldNet.dug(wx, wz, Math.max(spec.radius, SHAFT_WIDE)); // net
		hand.play(spec.powered ? "thrust" : "swing", 0.3);
		audio.workStroke(layer.id, spec.id, hard); // Sound (audio.ts): one stroke, by the layer it bites and the tool.
		gainWork(spoilOut(spoil, got.sand, got.rock, rich, Math.random, layer.id));
		return got.touched;
	};
	// ── Caves (caves.ts) hook: the stroke into a face and the swimmer in a tunnel ────────────────────────────────────
	/**
	 * A stroke of a digging or mining tool cut into the rock as a volume, where the dig field's lowering cannot reach:
	 * the look more across than down, and what it meets a steep face, the rock under the ground's top (an overhang, a
	 * shaft's side, a tunnel's end), or anything with the eye already in a tunnel. A ball the tool's width bites in as
	 * far as a stroke of it lowers the ground. False leaves the stroke to the dig field.
	 */
	/** How far over the swimmer's middle a tunnel cut level is centred. */
	const CAVE_DROP = 0.03;
	const caveStroke = (spec: WorkTool, gap: number) => {
		const caves = caveRef?.caves;
		if (!caves || spec.kind === "pump") return false;
		const dir = scene.camera.getWorldDirection(workDir);
		const foot = me.ashore ? (ground(me.x, me.z) ?? 0) : FREEBOARD + me.y;
		const eye = outside() ? { x: me.x, y: me.wet ? -me.depth + 0.1 : foot + 0.12, z: me.z } : scene.camera.position;
		const inTunnel = caves.carvedAt(eye.x + adrift.x, eye.y, eye.z + adrift.z);
		const r = Math.max(spec.radius, SHAFT_WIDE);
		if (!inTunnel && Math.abs(dir.y) > 0.6) return false;
		// Cut level, the look is taken from the body's middle, not the eye, so the tunnel fits the body: its floor under
		// the feet, its roof over the head. Up or down a tunnel, from the eye.
		// On foot the floor is kept a hand under the feet, so a tunnel walked along as it is cut keeps level.
		const from = Math.abs(dir.y) < 0.6 ? { x: eye.x, y: me.wet ? -me.depth + CAVE_DROP : foot + r - 0.02, z: eye.z } : eye;
		let hit: { x: number; y: number; z: number } | null = null;
		let along = inTunnel;
		for (let t = 0.02; t <= spec.reach + 0.1 && !hit; t += 0.01) {
			const [x, y, z] = [from.x + dir.x * t + adrift.x, from.y + dir.y * t, from.z + dir.z * t + adrift.z];
			if (caves.insideRock(x, y, z)) hit = { x, y, z };
			else along ||= caves.carvedAt(x, y, z);
		}
		// Looking along a tunnel to its end out of reach: swim or walk in to it (the land over it is not dug instead).
		if (!hit) return along ? (workSay("Nothing in reach: go in to the tunnel's end"), true) : false;
		const top = solid.heightAt(hit.x, hit.z);
		const slope = Math.hypot(solid.heightAt(hit.x + 0.04, hit.z) - solid.heightAt(hit.x - 0.04, hit.z), solid.heightAt(hit.x, hit.z + 0.04) - solid.heightAt(hit.x, hit.z - 0.04)) / 0.08;
		// A gentle slope's top is the dig field's to lower, unless a tunnel is begun there.
		if (!inTunnel && top - hit.y < 0.04 && slope < 1.2 && caves.carvedDist(hit.x, hit.y, hit.z) > 0.04) return false;
		const layer = layerAt(Math.max(0, solid.groundAt(hit.x, hit.z).bare - hit.y), bedrockAt(hit.x, hit.z));
		const bite = Math.max(0.03, rateOf(spec, Math.min(1, layer.hard)) * gap);
		const got = caves.carve(hit.x + dir.x * (bite - r), hit.y + dir.y * (bite - r), hit.z + dir.z * (bite - r), r, spec, spoil, oreAt(hit.x, hit.z));
		if (got.refused === "bedrock") {
			hand.play("swing", 0.15);
			audio.bedrock();
			workSay("Bedrock", "bad");
			return true;
		}
		if (got.refused === "hard") {
			audio.bedrock();
			workSay(`${layer.id === "ore" ? "Deep rock" : "Stone"}: the pick or the drill`, "bad");
			return true;
		}
		caveRef?.view.update(got.remesh);
		if (got.remesh.length) worldNet.carved(spec.id, hit.x + dir.x * (bite - r), hit.y + dir.y * (bite - r), hit.z + dir.z * (bite - r), r); // net
		if (got.refused) return true;
		hand.play(spec.powered ? "thrust" : "swing", 0.3);
		audio.workStroke(layer.id, spec.id); // Sound (audio.ts): one stroke, by the layer it bites and the tool.
		gainWork(got.items);
		dirty = true;
		return true;
	};
	/** A swimmer's floor in a tunnel (caves.ts `floorIn`), for the eye to keep over; null out of one. */
	const caveSwimFloor = () => (caveRef?.caves.any && me.wet ? caveRef.caves.floorIn(me.x + adrift.x, -me.depth, me.z + adrift.z, 0, 0.3, 0.06) : null);
	/** Whether a swimmer's body fits at a point of the town's frame (`y` their middle): no rock at their middle, feet or head. */
	const CAVE_BODY = [0, -0.05, 0, 0, 0, 0, 0, 0.04, 0, 0.04, 0, 0, -0.04, 0, 0, 0, 0, 0.04, 0, 0, -0.04];
	const caveFits = (caves: Caves, x: number, y: number, z: number) => {
		for (let n = 0; n < CAVE_BODY.length; n += 3) if (caves.insideRock(x + CAVE_BODY[n]! + adrift.x, y + CAVE_BODY[n + 1]!, z + CAVE_BODY[n + 2]! + adrift.z)) return false;
		return true;
	};
	/** The ways a blocked stroke is tried again, a part of it at a time: 1 takes the new x, depth or z, 0 keeps the old. */
	const CAVE_TRIES = [1, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 0, 1, 0];
	/**
	 * A swimmer's move where a tunnel is: from or into carved space, the rock is wall, floor and roof, and they slide
	 * along it. The move to make, as [x, depth, z], or null where no tunnel is (the ground's top is the wall as ever).
	 */
	const caveSwim = (nx: number, depth: number, nz: number): [number, number, number] | null => {
		const caves = caveRef?.caves;
		if (!caves?.any) return null;
		const [ax, az] = [adrift.x, adrift.z];
		if (!caves.carvedAt(nx + ax, -depth, nz + az) && !caves.carvedAt(me.x + ax, -me.depth, me.z + az)) return null;
		if (caveFits(caves, nx, -depth, nz)) return [nx, depth, nz];
		for (let n = 0; n < CAVE_TRIES.length; n += 3) {
			const [x, d, z] = [CAVE_TRIES[n] ? nx : me.x, CAVE_TRIES[n + 1] ? depth : me.depth, CAVE_TRIES[n + 2] ? nz : me.z];
			if (caveFits(caves, x, -d, z)) return [x, d, z];
		}
		me.vx = me.vy = me.vz = 0;
		return [me.x, me.depth, me.z];
	};
	/** Each frame: the tool at work while it is held to it, the pumps in the rooms, the sea in them drawn, a walker swept off their feet by it. */
	const workTick = (dt: number) => {
		const spec = workTool ? WORK_TOOLS[workTool] : null;
		const busy = !!spec && me.aboard < 0 && !me.move && me.asleep < 0 && !fade && (working.held || time < working.until);
		if (busy && spec && time >= working.next) {
			const gap = spec.powered || spec.kind === "pump" ? 0.2 : 0.45;
			working.next = time + gap;
			stroke(spec, gap);
		}
		// The battery charges on the decks of home, or aboard.
		if (!busy && (me.aboard >= 0 || (!me.wet && !me.ashore))) workCharge = Math.min(1, workCharge + RECHARGE * dt);
		const fist = hand.fist?.(new THREE.Vector3()) ?? null;
		workView.pose(fist, busy, dt, !outside() && hand.group.visible && me.aboard < 0);
		const rig = time < working.rigUntil ? working.rig : null;
		workView.drill(rig ? { x: rig.x, z: rig.z, floor: floorAt(rig.wx, rig.wz), top: 0.1 } : null);
		workView.tick(dt);
		caveRef?.view.tick();
		// Sump pumps standing in a room take the sea out of it, a cell's worth in a few seconds.
		pumpRooms(dt);
		drawPools();
		// On foot under the water in a room the sea has come back into: swept off their feet, swimming.
		if (me.aboard < 0 && !me.wet && !me.ashore && !me.move && FREEBOARD + me.y < -0.05) {
			const room = roomHere();
			if (room && room.water > SWEPT_WET) {
				Object.assign(me, { wet: true, depth: Math.max(0.1, -(FREEBOARD + me.y) - 0.07), y: 0, rising: false, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0 });
				audio.water();
				workSay("The sea is in", "bad");
			}
		}
	};
	/**
	 * Whether a way from one point to another (across the water, at a height) goes through a door of a structure that
	 * is not a lock door: the sea goes through such a door with whoever opens it.
	 */
	const openDoor = (s: number, x0: number, z0: number, x1: number, z1: number, y: number) => {
		const frame = frameOf(s);
		const [a, b] = [cellIn(frame, x0, y, z0), cellIn(frame, x1, y, z1)];
		const e = EDGES.findIndex(([ex, ez]) => ex === b[0] - a[0] && ez === b[2] - a[2]);
		if (e < 0 || a[1] !== b[1]) return false;
		const door = kitWorks.at(s, a[0], a[1], a[2], `e${e}` as Placed["slot"]) ?? kitWorks.at(s, b[0], b[1], b[2], `e${(e + 2) % 4}` as Placed["slot"]);
		return !!door && door.id !== "lock" && partOf(door.id)?.walk === "door";
	};
	/** The word for the tool in hand on the prompt line: the button held (or the word tapped) works it. */
	const workKeys = (): { key?: string; label: string; act?: Act }[] => {
		if (!workTool || me.aboard >= 0) return [];
		const spec = WORK_TOOLS[workTool];
		const charge = spec.powered && !mode.creative ? ` · ${Math.round(workCharge * 100)}%` : "";
		const room = spec.kind === "pump" ? roomHere() : null;
		const label = spec.id === "drill" && rigToDrill() ? "Drill oil" : room ? `Pump · ${Math.round(room.water * 100)}%` : spec.verb;
		return [{ key: "Hold click", label: `${label}${charge}`, act: "work" }];
	};
	/** The sump pumps built, found again when what is built changes. */
	let pumpsAt = -1;
	let pumpParts: Placed[] = [];
	const pumpRooms = (dt: number) => {
		if (pumpsAt !== kitWorks.stamp()) [pumpsAt, pumpParts] = [kitWorks.stamp(), kitWorks.all().filter((one) => one.id === "pump")];
		for (const one of pumpParts) kitWorks.get(one.s)?.blocks.pump(one.at[0], one.at[1], one.at[2], (PART_PUMPS * dt) / CELL_M3);
	};
	/** The top of the sea in each room, drawn again when it rises or falls (and now and then for the swell over it). */
	let poolsKey = "";
	let poolsAt = 0;
	const drawPools = () => {
		const key = `${kitWorks.stamp()}:${kitWorks.list().reduce((sum, st) => sum + st.blocks.wetStamp(), 0)}`;
		if (key === poolsKey && (time - poolsAt < 0.3 || poolsKey.endsWith(":none"))) return;
		const cells: { corners: [number, number][]; y: number }[] = [];
		for (const st of kitWorks.list()) {
			if (!st.blocks.size) continue;
			for (const [x, y, z, fill] of st.blocks.pools()) {
				const top = GRID_Y + (y + Math.min(0.985, fill)) * RISE;
				const corners = ([[0, 0], [1, 0], [1, 1], [0, 1]] as const).map(([a, b]) => {
					const w = toWorld(st.frame, (x + a) * B, (z + b) * B);
					return [w.x, w.z] as [number, number];
				});
				const m = middleIn(st.frame, [x, y, z]);
				cells.push({ corners, y: top + blockLift(m.x, m.z, top) });
			}
		}
		poolsKey = cells.length ? key : `${key}:none`;
		poolsAt = time;
		workView.pools(cells);
	};
	let kitBoxAt = -1;
	let kitBoxNow: readonly [number, number, number, number] | null = null;
	kitBox = () => {
		if (kitBoxAt === kitWorks.stamp()) return kitBoxNow;
		kitBoxAt = kitWorks.stamp();
		let box: [number, number, number, number] | null = null;
		for (const one of kitWorks.all()) {
			if (one.at[1] < -3) continue;
			const m = middleIn(frameOf(one.s), one.at);
			box = box ? [Math.min(box[0], m.x), Math.min(box[1], m.z), Math.max(box[2], m.x), Math.max(box[3], m.z)] : [m.x, m.z, m.x, m.z];
		}
		return (kitBoxNow = box);
	};
	/** How far a point lies off the base: from the edge of what is built with the kit (0 over it). */
	const offBase = (x: number, z: number) => {
		const box = kitBox();
		return box ? Math.hypot(Math.max(box[0] - BLOCK / 2 - x, 0, x - box[2] - BLOCK / 2), Math.max(box[1] - BLOCK / 2 - z, 0, z - box[3] - BLOCK / 2)) : Infinity;
	};
	/** The starter raft's middle, while any of it stands: the middle of its deck. */
	const starterAt = (): { x: number; z: number } | null => {
		const [x0, x1, z0, z1] = [homeCell[0] - 2, homeCell[0] + 2, homeCell[1] - 2, homeCell[1] + 1];
		const decks = kitWorks.all().filter((one) => one.s === 0 && one.id === "floor" && one.at[0] >= x0 && one.at[0] <= x1 && one.at[2] >= z0 && one.at[2] <= z1);
		if (!decks.length) return null;
		return { x: decks.reduce((sum, one) => sum + (one.at[0] + 0.5) * BLOCK, 0) / decks.length, z: decks.reduce((sum, one) => sum + (one.at[2] + 0.5) * BLOCK, 0) / decks.length };
	};
	let homeAt = -1;
	let homeNow: { x: number; z: number } = homeSpot();
	homeSpot = () => {
		if (homeAt !== kitWorks.stamp()) [homeAt, homeNow] = [kitWorks.stamp(), starterAt() ?? homeNow];
		return homeNow;
	};
	/** What the parts give the town, worked out again only when one is put or taken; a bunk more or less is a resident more or less. */
	let builtAt = -1;
	let built = builtNow();
	builtNow = () => {
		if (kitWorks.stamp() === builtAt) return built;
		builtAt = kitWorks.stamp();
		const s = kitWorks.systems();
		const beds = built.beds;
		built = { ...kitSupply(s), beds: s.beds };
		if (s.beds !== beds) census();
		return built;
	};
	/**
	 * The grid lies still in the town's own frame; what is built on it is laid over the swell (as the decks ride it,
	 * without the chop on an ordinary sea): every point of it lifted by the water under it, so a pontoon, a wave float or
	 * a mussel line out over the water goes with the water there.
	 */
	const GRID = { x: 0, z: 0 };
	// What is built with the kit is solid to everything that asks the world (solid.ts), in the world's frame.
	solidFrom.built = {
		solid: (x, y, z) => kitWorks.size() > 0 && kitWorks.solidAt(x - adrift.x, y, z - adrift.z, GRID),
		top: (x, z, under) => (kitWorks.size() ? kitWorks.underfoot(x - adrift.x, z - adrift.z, under, GRID).top : null),
	};
	const gridAt = (() => {
		const c = homeSpot();
		return { x: c.x, z: c.z };
	})();
	/** How far the swell lifts what is built on the grid at a point: the water just under it, as the decks ride it. */
	const blockLift = (x = gridAt.x, z = gridAt.z, y = 0) => (ground(x, z) !== null ? 0 /* landbuild: held still on the land */ : raft.heightAt(x, z, raft.deckChop()) * drapedShare(y));
	/**
	 * How far the swell lifts what the colonist stands on, where they stand: what is built of modules rides as one piece
	 * with the grid. Feet stay on the planks they are on.
	 */
	const footLift = (x = me.x, z = me.z) => {
		if (kitWorks.size()) {
			const under = kitWorks.underfoot(x, z, FREEBOARD + me.y, GRID);
			if (under.top !== null && Math.abs(under.top - (FREEBOARD + me.y)) < 0.05) return blockLift(x, z, under.top);
		}
		return raft.deckLift(x, z);
	};
	// A part's own colours are on its corners (`aShade`); the paint the builder gave it is on each one set down (`aTint`).
	// landbuild: `aStill` holds a piece on the land out of the swell (0, as for a mesh without it, rides it).
	const blockShader = scene.shader(vertexDraped(DECK_CHOP).replace("attribute vec3 aTint;", "attribute vec3 aTint;\nattribute vec3 aShade;\nattribute float aStill;").replace("vTint = aTint;", "vTint = aTint * aShade;").replace("w.y += s.x;", "s *= 1. - aStill;\n\tw.y += s.x;"), FRAGMENT);
	/**
	 * A shape's pieces, each drawn about the middle of its cell's foot with the piece facing +z, so a quarter turn about
	 * the vertical turns it: what is painted the module's colour, what is glass, and what is dark (a door's leaf).
	 */
	const B = BLOCK;
	const piece = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
	/** What is seen through: drawn after the rest, and thinly. */
	const glassShader = scene.shader(blockShader.vertexShader.slice(blockShader.vertexShader.indexOf("attribute vec3 aTint;")), glassFragment(0.34));
	glassShader.transparent = true;
	glassShader.depthWrite = false;
	/** What is walked through, drawn so while building: there to see, plainly not there to stop anybody. */
	const ghostShader = scene.shader(blockShader.vertexShader.slice(blockShader.vertexShader.indexOf("attribute vec3 aTint;")), FRAGMENT.replace("vWorld)), 1.);", "vWorld)), .42);"));
	ghostShader.transparent = true;
	ghostShader.depthWrite = false;
	/**
	 * What is marked for the drones and not built yet: the part itself, seen through and lit of its own in blueprint
	 * blue so that it shows at any depth; what is marked to come away shows red (a paint redder than any paint is).
	 */
	const planShader = scene.shader(
		blockShader.vertexShader.slice(blockShader.vertexShader.indexOf("attribute vec3 aTint;")),
		FRAGMENT.replace("gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1.);", "vec3 plan = mix(vec3(.3, 1., 1.), vec3(1., .22, .16), step(1.5, vTint.r));\n\tgl_FragColor = vec4(grade(mix(haze(col, cameraPosition, vWorld), plan * (.7 + .3 * abs(N.y)), .86)), .5 + .12 * sin(uTime * 3.));"),
	);
	planShader.transparent = true;
	planShader.depthWrite = false;
	/** One instanced mesh for each piece of each shape, grown as it fills. */
	type PieceSet = Map<string, { mesh: THREE.InstancedMesh; room: number; make: () => THREE.BufferGeometry }>;
	const pieces: PieceSet = new Map();
	const pieceMesh = (name: string, make: () => THREE.BufferGeometry, need: number, pieces: PieceSet) => {
		let made = pieces.get(name);
		if (!made || made.room < need) {
			if (made) scene.drop(made.mesh);
			const room = Math.max(128, need * 2);
			const g = make();
			g.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3));
			// landbuild: 1 where a piece stands on the land, held still rather than draped over the swell.
			g.setAttribute("aStill", new THREE.InstancedBufferAttribute(new Float32Array(room), 1));
			const see = name.endsWith(":plan") ? planShader : name.endsWith(":glass") ? glassShader : name.endsWith(":ghost") ? ghostShader : null;
			const mesh = scene.adopt(new THREE.InstancedMesh(g, see ?? blockShader, room));
			mesh.name = `block:${name}`;
			if (see) mesh.renderOrder = 2;
			mesh.frustumCulled = false;
			mesh.position.set(gridAt.x, 0, gridAt.z);
			made = { mesh, room, make };
			pieces.set(name, made);
		}
		return made.mesh;
	};
	/** Pieces as one geometry for a mesh of many: what each is painted goes on its corners as `aShade` (white where it has none). */
	const flat = (makers: (() => THREE.BufferGeometry)[]) => () => {
		const merged = mergeGeometries(makers.map((make) => {
			const g = make();
			const plain = g.index ? g.toNonIndexed() : g;
			plain.deleteAttribute("uv");
			const own = plain.getAttribute("aTint");
			plain.setAttribute("aShade", own ?? new THREE.BufferAttribute(new Float32Array(plain.getAttribute("position").count * 3).fill(1), 3));
			plain.deleteAttribute("aTint");
			return plain;
		}));
		return merged;
	};
	/** What each part is painted when the builder gives it no paint. */
	const OWN = new Map(PARTS.flatMap((part) => stylesOf(part.id).map((_, style) => [`${part.id}:${style}`, KIT[part.id](style).own] as const)));
	let blocksDrawn = "";
	/** Whether parts can be taken in hand to build with: on in every mode (outside Creative each part costs what it is made of). The tests can switch it. */
	let freeBuild = true;
	const belowSlide = { x: 0, y: 0 };
	/** How far the view below has been swum from over whoever is looking. */
	const belowAt = { x: 0, z: 0 };
	let lookedAt = 0;
	/** The world's clock in seconds: what is set down under the water grows over from when it was. */
	const worldClock = () => (day + cycle) * DAY_SECONDS;
	// ── The field guide: animals entered on sight, growths as they settle on what has been built (fieldguide.ts) ───────
	const guide = new Set<string>(save?.guide ?? []);
	/** Fuel into the tanks, where a boat has tanks: null until there are any, and then no village sells fuel. (The fuel module sets this.) */
	/** A village pump fills the boat out, or a can (fuel.ts by way of `villageFuel`, further down). */
	const refuel = (litres: number) => villageFuel(litres);
	/** Life in the villages (villagelife.ts): talking, the notice boards, buying and selling, and the missions they give. */
	const life: VillageLife = createVillageLife(scene, {
		save: world.quests as LifeSave | undefined,
		villages: () => allVillages(),
		people: { nearest: (x, z, reach) => villages.person(x, z, reach), hold: (id) => villages.hold(id), roster: (id) => villages.roster(id) },
		me: () => {
			const tug = tugs[me.aboard];
			const at = tug ?? me;
			const afloat = tug && (tug.depth ?? 0) <= 0.2 && (tug.alt ?? 0) <= 0;
			return { x: at.x + adrift.x, z: at.z + adrift.z, afoot: me.aboard < 0 && !me.wet, wet: me.wet && me.aboard < 0, depth: me.depth, boat: tug && afloat ? { x: tug.x + adrift.x, z: tug.z + adrift.z, heading: tug.heading } : null };
		},
		home: () => {
			const b = raft.bounds();
			return { x: b.x + adrift.x, z: b.z + adrift.z, here: onKitDeck() };
		},
		card: (card, pick) => ui.incident(card, pick),
		news: (text, tone) => ui.news(text, tone),
		sound: (what) => (what === "talk" ? audio.babble("fine") : what === "take" ? audio.choose() : what === "done" ? audio.rise() : what === "coin" ? audio.coin() : audio.deny()),
		has: (item) => have(item),
		give: (item, n) => {
			// What does not fit in the bag goes to the store: a reward is never lost for want of room.
			const left = n - put(item, n);
			if (left > 0) body.store.set(item, (body.store.get(item) ?? 0) + left);
		},
		take: (item, n) => void draw(item, n),
		carried: (item) => body.bag.get(item) ?? 0,
		takeCarried: (item, n) => void draw(item, n, false),
		free: () => mode.creative,
		price: (item) => sellsFor(item),
		itemName: (item, n) => itemName(item, n),
		// Anything the base has by that name: a module built on the grid, a plan learned.
		built: (what) => kitWorks.all().filter((part) => part.id === what).length + (living.owned(what) ? 1 : 0),
		size: () => sizeNow(),
		renown,
		plan: (id) => {
			if (living.owned(id)) return;
			living.grant(id);
			syncKit();
			ui.news(`Learned: ${nodeOf(id)?.name ?? id}`, "good");
		},
		settler: (name, trade) => {
			settlers += 1;
			census();
			ui.news(`${name}, the ${trade.toLowerCase()}, has moved to your base`, "good");
			settle();
			dirty = true;
		},
		light: () => lightOf(cycle),
		weather: () => weather,
		now: () => clock(),
		day: () => day,
		floor: (x, z) => floorAt(x, z),
		isLand: (x, z) => scenery.ground(x, z) !== null,
		drift: () => adrift,
		touch: () => {
			dirty = true;
		},
		lookAt: (x, z) => follow.face(Math.atan2(z - adrift.z - me.z, x - adrift.x - me.x), -0.16),
		refuel,
		busy: () => !!telling || !!fade || calling,
		// Only somebody living on the base asks (a castaway alone has nobody to); they wait until the base is more than a Raft, or the first night is behind it (the first day is day 1), for a quiet moment a little way into a sitting, and say nothing where they are asked to keep quiet.
		settlersAsk: () => residents > 0 && time > 40 && QUERY.get("settlers") !== "quiet",
		settlerFace: () => ({ id: 8200 + index, name: nameOf(8200 + index), job: `${callingOf(8200 + index)} · ${world.bases[index]?.name ?? "Home"}` }),
	});
	const toTell: string[] = [];
	let toldAt = -10;
	/** Enters something in the guide. An animal is named beside itself, `at` being where it is on the canvas; a growth is said on the news line. */
	const enter = (id: string, at?: { x: number; y: number }) => {
		const entry = GUIDE.find((one) => one.id === id);
		if (!entry || guide.has(id)) return;
		guide.add(id);
		life.entered(id);
		// Every entry adds to the Renown, said with its name rather than on a line of its own.
		renown.gain(RENOWN.guide, entry.title, true);
		const said = `${entry.title} · Renown +${RENOWN.guide}`;
		if (at) ui.float(said, at.x, at.y, "good");
		// Said when there is quiet for it: it does not talk over other news.
		else toTell.push(said);
		// One of the sea's legends, seen: that is a thing to have seen.
		const legend = mythOf(id);
		if (legend) renown.gain(legend.renown, `${legend.name} sighted`);
		dirty = true;
	};
	/** What has been brought away from the legends (myth.ts): each once. */
	const relics = new Set<string>((save?.relics ?? []).filter((id) => !id.startsWith("feat:")));
	const takeRelic = (from: MythId) => {
		const relic = mythOf(from)?.relic;
		if (!relic || relics.has(relic.id)) return;
		relics.add(relic.id);
		ui.news(`Brought away: ${relic.name.toLowerCase()}`, "good");
		dirty = true;
	};
	/** The most that can be had of a meeting, done: its Renown, once a save, and what is brought away from it. */
	const feats = new Set<string>((save?.relics ?? []).filter((id) => id.startsWith("feat:")));
	const feat = (id: MythId) => {
		const legend = mythOf(id);
		if (!legend?.feat || feats.has(`feat:${id}`)) return;
		feats.add(`feat:${id}`);
		renown.gain(legend.feat.renown, legend.feat.label);
		takeRelic(id);
		dirty = true;
	};
	/** How far off a legend is known for what it is by the bare eye: they are large, and like nothing else. */
	const MYTH_REACH = 22;
	/** How near an animal must be to be entered, world units (25 m); the reef's small things, a few strokes. */
	const GUIDE_REACH = 25 / METRE;
	const REEF_REACH = 1.4;
	/** Where a point of the scene is on the canvas, if it is in the view: not behind the eye, and not at the very edge. */
	const inView = (x: number, y: number, z: number) => {
		spotOn.set(x, y, z).project(scene.camera);
		return spotOn.z < 1 && Math.abs(spotOn.x) < 0.9 && Math.abs(spotOn.y) < 0.9 ? { x: ((spotOn.x + 1) / 2) * size.width, y: ((1 - spotOn.y) / 2) * size.height } : null;
	};
	/** Looks for animals to enter: only what is in the view and near, one at a time, and never under a card. */
	const spotAnimals = () => {
		if (telling || fade) return;
		const near = [...(creatures?.seen(eyeAt.x, eyeAt.y, eyeAt.z, GUIDE_REACH) ?? []), ...pelagic.seen(eyeAt.x, eyeAt.y, eyeAt.z, GUIDE_REACH, adrift), ...seabed.seen(eyeAt.x, eyeAt.y, eyeAt.z, REEF_REACH), ...myth.seen(eyeAt.x, eyeAt.y, eyeAt.z, MYTH_REACH)];
		for (const one of near) {
			if (guide.has(one.id)) continue;
			const at = inView(one.x, one.y, one.z);
			if (!at) continue;
			enter(one.id, at);
			return;
		}
		// Then what grows on the bottom near the eye, and a gull over something adrift, seen as the animals are; and stood
		// ashore, what grows on that sea's land, named in the middle of the view (fieldguide.ts).
		const [wx, wz] = [eyeAt.x + adrift.x, eyeAt.z + adrift.z];
		for (const [kind, id] of Object.entries(GROWTH_GUIDE)) {
			const one = guide.has(id) ? null : seabed.ecology.nearest(kind as PlantKind, wx, wz);
			const at = one && Math.hypot(one.x - wx, one.y - eyeAt.y, one.z - wz) < REEF_REACH ? inView(one.x - adrift.x, one.y, one.z - adrift.z) : null;
			if (at) return enter(id, at);
		}
		const gull = guide.has("gull") ? undefined : finds.marks().gulls.find((one) => Math.hypot(one.x - wx, one.z - wz) < GUIDE_REACH && inView(one.x - adrift.x, 0.55, one.z - adrift.z));
		if (gull) return enter("gull", inView(gull.x - adrift.x, 0.55, gull.z - adrift.z) ?? undefined);
		const grows = me.ashore && me.aboard < 0 ? ashoreGuide(biomeAt(me.x + adrift.x + origin[0], me.z + adrift.z + origin[1])).find((id) => !guide.has(id)) : undefined;
		if (grows) enter(grows, { x: size.width / 2, y: size.height * 0.62 });
	};
	// ── The telescope (telescope.ts): raised to the eye it is drawn out, and the view becomes the eyepiece's: the eye's
	// own camera narrowed by its strength, masked by the page to the eyepiece's round. What is at the middle of the round
	// is named from much further off than the bare eye can tell anything, and an animal at the surface is entered ──────
	/** `tag` says what kind of thing it is to a mission that wants something looked at: left out, an animal is `guide:<id>`. */
	type Looked = { name: string; guide?: string; fact?: string; tag?: string; key?: string };
	const scope = {
		/** Asked for: held (a key, the mouse's right button), or put up and left there (a tapped word, a pad's button). */
		held: false,
		latched: false,
		/** How far through raising it is, 0 to 1 by the clock; the hand and the view ease it. */
		up: 0,
		power: TELESCOPE.start as number,
		/** How many times larger the view is now (1, the bare eye's, until it is at the eye), and how far the eyepiece's round has closed in, 0 to 1. */
		times: 1,
		closed: 0,
		/** The view through it as it was last drawn: the way it looks, and the tangent of half the angle the round takes in. */
		way: new THREE.Vector3(0, 0, -1),
		spread: 0,
		lookedAt: -10,
		line: "",
		keep: -10,
		seen: null as (Looked & { far: number }) | null,
		/** How far the hand and the swell have turned the view, radians. */
		drift: { yaw: 0, pitch: 0 },
	};
	/** What stands under the water round the town and how far each is grown over, as the seabed was last told. */
	/** Where each of the other players' names stood when they were last drawn. */
	let peerNames: { name: string; x: number; y: number; z: number; body: number }[] = [];
	/** Animals too large for a point: about how far each reaches from its middle. */
	const BIG: Record<string, number> = { whale: 0.6, whaleshark: 0.45, orca: 0.3, ray: 0.25, beluga: 0.2, narwhal: 0.2, shark: 0.14, hammerhead: 0.14, dolphin: 0.12, kraken: 0.5, serpent: 0.3, aspidochelone: 1.2, dutchman: 1, selkie: 0.08, stelmo: 0.1 };
	const guideName = (id: string) => GUIDE.find((one) => one.id === id)?.title ?? id;
	/** Under the water, swimming: no telescope is any use there, and one at the eye comes down. */
	const submerged = () => me.wet && me.depth > 0.05;
	/**
	 * Whether the telescope can be put to the eye now: in the hand, and the hand before their own eyes (not from above,
	 * asleep, at work, under the water or shut in a sub that is under). On deck, ashore, at a helm (one hand off it), in a
	 * boat, swimming at the surface, and from a dome or a sea room through its panes, it can.
	 */
	const scopeCan = () => living.held() === "telescope" && !outside() && !fade && me.asleep < 0 && !me.move && !me.work && !building && !submerged() && hand.group.parent?.visible !== false;
	/**
	 * Raises and lowers the telescope with the clock, and from how far up it is, how many times larger the view is and how
	 * far the eyepiece's round has closed in: the hand brings it to the eye first, and then the view narrows. Returns how
	 * far up it is, for the hand.
	 */
	const scopeTick = (dt: number) => {
		if (!scopeCan()) scope.latched = false;
		const want = scopeCan() && (scope.held || scope.latched) && !telling;
		scope.up = Math.max(0, Math.min(1, scope.up + ((want ? 1 : -1) * dt) / TELESCOPE.raise));
		const up = eased(scope.up);
		scope.times = living.held() === "telescope" ? magnified(up, scope.power) : 1;
		const k = Math.min(1, Math.max(0, (up - AT_THE_EYE) / 0.3));
		scope.closed = living.held() === "telescope" ? k * k * (3 - 2 * k) : 0;
		follow.steadied(scope.times);
		const swell = me.ashore ? 0 : Math.min(1, Math.max(0, (calm - 0.4) / 2.4));
		const wander = drift(time, swell, keepStill?.() ?? false);
		const on = scope.closed;
		[scope.drift.yaw, scope.drift.pitch] = [wander.yaw * on, wander.pitch * on];
		return scope.up;
	};
	/**
	 * The view through it, put on the camera once the eyes have placed it: turned a little by the hand and the swell,
	 * and narrowed. What way it then looks and how wide its round is are kept for naming what is at the middle.
	 */
	const scopeView = (cam: THREE.PerspectiveCamera) => {
		if (scope.times <= 1.0001 && scope.closed === 0) return;
		if (scope.drift.yaw) cam.rotateY(scope.drift.yaw);
		if (scope.drift.pitch) cam.rotateX(scope.drift.pitch);
		cam.fov = scopeFov(cam.fov, scope.times);
		cam.updateProjectionMatrix();
		cam.updateMatrixWorld();
		cam.getWorldDirection(scope.way);
		scope.spread = field(size.width, size.height, cam.fov).spread;
	};
	/** The land the middle of the round falls on, if any is there before `far`: where, and the place's word for it. */
	const LAND_WORDS: Record<string, string> = { islands: "Island", coast: "The coast", canal: "The canal bank", lake: "The shore" };
	const landAhead = (eye: THREE.Vector3, way: THREE.Vector3, far: number) => {
		if (!scenery.hasLand()) return null;
		for (let d = 0.6; d < far; d += Math.max(0.25, d * 0.015)) {
			const [x, y, z] = [eye.x + way.x * d, eye.y + way.y * d, eye.z + way.z * d];
			const high = scenery.ground(x + adrift.x, z + adrift.z);
			if (high !== null && high > 0.02 && y <= high) {
				// Its height: the highest of the land about where the look met it.
				let top = high;
				for (const out of [2, 5, 9]) for (let n = 0; n < 12; n++) top = Math.max(top, scenery.ground(x + adrift.x + Math.cos(n * 0.524) * out, z + adrift.z + Math.sin(n * 0.524) * out) ?? 0);
				return { x, y, z, far: d, name: LAND_WORDS[place] ?? "Land", fact: `Rises to ${shown(top)} m` };
			}
		}
		return null;
	};
	/** Everything about that the telescope can name, in the scene's frame. */
	const scopeSights = (): Sight<Looked>[] => {
		const eye = scene.camera.position;
		const [wx, wz] = [eye.x + adrift.x, eye.z + adrift.z];
		const list: Sight<Looked>[] = [];
		const animal = (one: { id: string; x: number; y: number; z: number }, reach: number) => list.push({ x: one.x, y: one.y, z: one.z, size: BIG[one.id] ?? 0.07, reach, what: { name: guideName(one.id), guide: one.id, fact: factOf(one.id) } });
		// From over the water, what is at the top of it: whatever is awash, a fin, a back, a blow. The sea's animals answer
		// for the nearest of each kind to a point: asked from points out along the line it looks, each for the stretch round it.
		const dry = eye.y >= 0;
		const reach = dry ? TELESCOPE.reach : TELESCOPE.murk;
		// Something of it through the surface: a large animal's middle is further down than a fin or a fluke it shows.
		const awash = (one: { id: string; y: number }) => one.y > -TELESCOPE.awash - 0.6 * (BIG[one.id] ?? 0);
		for (let along = 0; along < reach; along += Math.max(2, along * 0.35)) {
			const [x, z] = [eye.x + scope.way.x * along, eye.z + scope.way.z * along];
			const round = Math.max(2.5, along * 0.4);
			const y = dry ? 0 : eye.y + scope.way.y * along;
			for (const one of creatures.seen(x, y, z, round)) if (!dry || awash(one)) animal(one, reach);
			for (const one of pelagic.seen(x, y, z, round, adrift)) if (!dry || awash(one)) animal(one, reach);
			// The reef's small things only from among them, through a dome's panes: from over the water they are not seen.
			if (!dry) for (const one of seabed.seen(x, y, z, Math.min(round, TELESCOPE.murk))) animal(one, TELESCOPE.murk);
		}
		// The sea's legends are known through it from as far off as a ship is.
		for (const one of myth.seen(eye.x, eye.y, eye.z, TELESCOPE.far)) animal(one, TELESCOPE.far);
		if (!dry) {
			list.push({ x: wreckAt.x - adrift.x, y: floorAt(wreckAt.x, wreckAt.z) + 0.4, z: wreckAt.z - adrift.z, size: 1.5, reach: TELESCOPE.murk, what: { name: "The barge" } });
			return list;
		}
		// What there is to take, adrift or ashore: not what lies on the bottom.
		for (const find of finds.around(wx, wz, TELESCOPE.near, ["float", "land", "shoal"]).slice(0, 80)) {
			list.push({ x: find.x - adrift.x, y: Math.max(find.y, 0), z: find.z - adrift.z, size: find.lies === "shoal" ? 0.35 : 0.05, reach: TELESCOPE.near, what: { name: find.lies === "shoal" ? "Shoal" : itemName(find.item, find.gives), ...(find.lies === "shoal" ? { tag: "shoal" } : {}) } });
		}
		for (const peer of peerNames) list.push({ x: peer.x, y: peer.body, z: peer.z, size: 0.3, reach: TELESCOPE.far, what: { name: peer.name } });
		// Boats: their own lying off, the rest of their fleet and the villages' boats.
		const own = tugs[0];
		if (own?.placed && me.aboard < 0) list.push({ x: own.x, y: 0.1, z: own.z, size: 0.3, reach: TELESCOPE.far, what: { name: `Your ${VESSELS[me.vessel].name.toLowerCase()}` } });
		for (const spare of spares) list.push({ x: spare.x - adrift.x, y: 0.1, z: spare.z - adrift.z, size: 0.3, reach: TELESCOPE.far, what: { name: VESSELS[spare.kind].name, tag: "boat", key: `spare:${spare.kind}:${Math.round(spare.x)}:${Math.round(spare.z)}` } });
		for (const boat of [...villageViews.values()].flatMap((one) => one.people.boats())) list.push({ x: boat.x - adrift.x, y: 0.1, z: boat.z - adrift.z, size: 0.25, reach: TELESCOPE.far, what: { name: VESSELS[boat.kind].name, tag: "boat", key: boat.id } });
		for (const sight of life.sights()) list.push({ x: sight.x - adrift.x, y: sight.y, z: sight.z - adrift.z, size: sight.size, reach: TELESCOPE.far, what: { name: sight.name, tag: "boat", key: sight.name } });
		// The places: the villages.
		for (const { village } of villages.near(wx, wz, TELESCOPE.far)) list.push({ x: village.x - adrift.x, y: 0.3, z: village.z - adrift.z, size: village.extent, reach: TELESCOPE.far + village.extent, what: { name: village.name } });
		return list;
	};
	/** With the telescope at the eye: names what is at the middle of the round, a few times a second, and enters an animal seen through it. */
	const scopeTell = () => {
		const at = scope.closed >= 1 && scope.times > 1.0001;
		if (!at) {
			if (scope.seen || scope.line) [scope.seen, scope.line] = [null, ""];
			return void ui.telescope?.(scope.closed > 0 ? { line: "", power: Math.round(scope.power), closed: scope.closed, aperture: TELESCOPE.aperture } : null);
		}
		if (time - scope.lookedAt >= 0.12 || time < scope.lookedAt) {
			scope.lookedAt = time;
			const eye = scene.camera.position;
			const found = underScope(scopeSights(), eye, scope.way, scope.spread);
			// Nothing else there: the land it falls on, if it falls on any nearer than the eye can tell a coast from.
			const land = found ? null : eye.y >= 0 ? landAhead(eye, scope.way, TELESCOPE.far) : null;
			scope.seen = found ? { ...found.what, far: found.far } : land ? { name: land.name, fact: land.fact, tag: "land", far: land.far } : null;
			// The line stays a moment after the round has left a thing, so it does not flicker as a hand moves.
			if (scope.seen) [scope.line, scope.keep] = [sightLine(scope.seen.name, scope.seen.far, scope.seen.fact), time + 0.4];
			else if (time > scope.keep) scope.line = "";
			// An animal seen through it goes into the guide, its name said under the round.
			if (found?.what.guide && !guide.has(found.what.guide) && !telling && !fade) enter(found.what.guide, { x: size.width / 2, y: size.height / 2 + field(size.width, size.height, scene.camera.fov).r * 0.6 });
			// A mission may have been waiting for just this to be looked at: each thing counts once.
			if (found) life.observed(found.what.tag ?? (found.what.guide ? `guide:${found.what.guide}` : ""), found.what.key ?? found.what.name);
		}
		ui.telescope?.({ line: scope.line, power: Math.round(scope.power), closed: scope.closed, aperture: TELESCOPE.aperture });
	};
	const WARM = climate.id === "lagoon";
	/** What has grown on the modules under the water: how many at each stage. */
	const reef = [0, 0, 0, 0];
	/** What grows on a module's top, a stage at a time, drawn about the middle of the cell's foot like the pieces. */
	const tuft = (r: number, h: number, x: number, z: number, lean = 0) => new THREE.ConeGeometry(r, h, 5).translate(0, h / 2, 0).rotateZ(lean).translate(x, 0, z);
	const SPOTS = [[-0.3, -0.26], [0.22, -0.3], [0.32, 0.12], [-0.12, 0.3], [0.02, -0.02], [-0.34, 0.08]] as const;
	const GROWTHS: { name: string; stage: number; tint: Rgb; make: (() => THREE.BufferGeometry)[] }[] = [
		{ name: "film", stage: 1, tint: [0.3, 0.46, 0.22], make: [() => piece(B * 0.94, B * 0.025, B * 0.94, 0, 0, 0)] },
		{ name: "barnacle", stage: 2, tint: [0.86, 0.84, 0.76], make: SPOTS.slice(0, 4).map(([x, z]) => () => tuft(B * 0.07, B * 0.07, x * B, z * B)) },
		{ name: "mussel", stage: 2, tint: [0.12, 0.15, 0.26], make: SPOTS.slice(3).map(([x, z], n) => () => new THREE.SphereGeometry(B * 0.07, 5, 3).scale(1.5, 0.7, 0.8).rotateY(n * 1.3).translate(x * B + B * 0.1, B * 0.05, z * B - B * 0.1)) },
		WARM
			? { name: "coral", stage: 3, tint: [1, 0.5, 0.22], make: SPOTS.flatMap(([x, z], n) => [() => tuft(B * 0.075, B * (0.5 + 0.12 * (n % 3)), x * B, z * B, 0.35 * (n % 2 ? 1 : -1)), () => tuft(B * 0.06, B * 0.34, x * B * 0.8, z * B * 0.8, 0.6 * (n % 2 ? -1 : 1))]) }
			: { name: "kelp", stage: 3, tint: [0.44, 0.4, 0.13], make: SPOTS.slice(0, 5).map(([x, z], n) => () => new THREE.BoxGeometry(B * 0.16, B * (1.3 + 0.3 * (n % 3)), B * 0.02).translate(0, B * (0.65 + 0.15 * (n % 3)), 0).rotateZ(0.14 * (n % 2 ? 1 : -1)).rotateY(n * 1.1).translate(x * B, 0, z * B)) },
		// With the large growth come anemones (magenta with green tentacles in warm water; white plumose ones in cold) and sponge.
		WARM
			? {
					name: "anemone",
					stage: 3,
					tint: [1, 1, 1],
					make: ([[0.36, 0.3], [-0.2, -0.36]] as const).flatMap(([x, z]) => [
						() => painted(new THREE.CylinderGeometry(B * 0.05, B * 0.06, B * 0.08, 6).translate(x * B, B * 0.04, z * B), [0.82, 0.2, 0.45]),
						...[0, 1, 2, 3, 4, 5, 6].map((n) => () => painted(new THREE.ConeGeometry(B * 0.016, B * 0.1, 3).translate(0, B * 0.05, 0).rotateZ(0.75).rotateY(n * 0.9).translate(x * B, B * 0.075, z * B), [0.62, 0.78, 0.42])),
					]),
				}
			: {
					name: "plumose",
					stage: 3,
					tint: [1, 1, 1],
					make: ([[0.36, 0.3], [-0.2, -0.36], [0.08, 0.4]] as const).flatMap(([x, z], n) => [() => painted(new THREE.CylinderGeometry(B * 0.03, B * 0.045, B * (0.2 + 0.06 * n), 6).translate(x * B, B * (0.1 + 0.03 * n), z * B), n === 1 ? [0.95, 0.6, 0.36] : [0.94, 0.92, 0.88]), () => painted(new THREE.SphereGeometry(B * 0.065, 6, 3).scale(1, 0.55, 1).translate(x * B, B * (0.21 + 0.06 * n), z * B), n === 1 ? [1, 0.72, 0.45] : [0.99, 0.97, 0.93])]),
				},
		{ name: "sponge", stage: 3, tint: [0.95, 0.72, 0.24], make: [() => new THREE.SphereGeometry(B * 0.08, 6, 3).scale(1.3, 0.5, 1).translate(-0.06 * B, B * 0.02, 0.36 * B), () => new THREE.SphereGeometry(B * 0.05, 6, 3).scale(1.2, 0.6, 1).translate(0.04 * B, B * 0.02, 0.4 * B)] },
	];
	const paintOf = (one: Placed): Rgb => COLOURS[one.colour]?.tint ?? OWN.get(`${one.id}:${one.style}`) ?? [1, 1, 1];
	/** One of something to draw: where it stands from the grid's own corner, turned (quarters, and `yaw` more for its structure's frame) and painted how. */
	interface Row {
		x: number;
		y: number;
		z: number;
		turn: number;
		tint: Rgb;
		yaw?: number;
		/** landbuild: stands on the land, so does not ride the swell. */
		still?: boolean;
	}
	type PieceLists = Map<string, { make: () => THREE.BufferGeometry; rows: Row[] }>;
	/** How each part is drawn in each style (and, for a roof, each step up a run of slopes), made once. */
	const kitMade = new Map<string, ReturnType<(typeof KIT)[PartId]>>();
	const kitOf = (id: PartId, style: number, step: number, cap = true, mark = 1) => {
		const k = `${id}:${style}:${step}:${cap}:${mark}`;
		let made = kitMade.get(k);
		if (!made) {
			made = kitMarked(id, style, step, cap, mark);
			kitMade.set(k, made);
		}
		return made;
	};
	const POSTED = new Set<PartId>(["wall", "window", "door", "hull", "glass", "lock"]);
	/** The way a wall on each edge runs, from its −x end to its +x end as it is drawn: [x, z]. */
	const RUNS = [[1, 0], [0, -1], [-1, 0], [0, 1]] as const;
	/**
	 * The pieces a build is drawn as, each part's listed under the mesh it is an instance of; and a post wherever a run
	 * of wall ends or turns. A structure's parts are laid out in its own frame (works.ts): `add` takes a row in the
	 * frame's own terms and lists it where the frame puts it, turned with it, so every structure's are in the same
	 * lists and one mesh draws each piece wherever it is.
	 */
	const piecesOf = (all: readonly Placed[], store: Blocks, ghosts = false, frame: Frame = BASE_FRAME, lists: PieceLists = new Map()) => {
		const add = (name: string, make: () => THREE.BufferGeometry, row: Row) => {
			const list = lists.get(name) ?? { make, rows: [] };
			const w = frame.yaw || frame.x || frame.z ? toWorld(frame, row.x, row.z) : row;
			// landbuild: a piece over the land is held still.
			const still = ground(w.x, w.z) !== null;
			list.rows.push(frame.yaw || frame.x || frame.z ? { ...row, x: w.x, z: w.z, yaw: (row.yaw ?? 0) + frame.yaw, still } : { ...row, still });
			lists.set(name, list);
		};
		const posts = new Set<string>();
		for (const one of all) {
			const row = { x: (one.at[0] + 0.5) * B, y: GRID_Y + one.at[1] * RISE, z: (one.at[2] + 0.5) * B, turn: one.turn };
			// A roof slope climbs on from the slopes below it that rise the same way: one long slope, up to three cells.
			let [step, cap] = [0, true];
			if (one.id === "roof") {
				const [dx, dz] = EDGES[one.turn] ?? EDGES[0];
				const same = (k: number) => {
					const there = store.at(one.at[0] + dx * k, one.at[1], one.at[2] + dz * k, "c");
					return there?.id === "roof" && there.turn === one.turn;
				};
				while (step < 2 && same(step + 1)) step++;
				// Uphill, another slope carries on: the ridge's cap is on that one.
				cap = step === 2 || !same(-1);
			}
			const made = kitOf(one.id, one.style, step, cap, one.tier);
			const name = `${one.id}:${one.style}:${step}:${cap}${one.tier > 1 ? `:mk${one.tier}` : ""}`;
			// Whatever is walked through shows as a ghost while building, so it can be told from what is solid.
			const ghost = one.pass && ghosts ? ":ghost" : "";
			if (made.paint.length) add(`${name}:paint${ghost}`, () => flat(made.paint.map((g) => () => g.clone()))(), { ...row, tint: paintOf(one) });
			if (made.fixed.length) add(`${name}:fixed${ghost}`, () => flat(made.fixed.map((g) => () => g.clone()))(), { ...row, tint: [1, 1, 1] });
			if (made.glass?.length) add(`${name}:glass`, () => flat((made.glass ?? []).map((g) => () => g.clone()))(), { ...row, tint: [1, 1, 1] });
			if (!POSTED.has(one.id)) continue;
			const e = Number(one.slot[1]);
			const [ex, ez] = EDGES[e] ?? EDGES[0];
			const [rx, rz] = RUNS[e] ?? RUNS[0];
			for (const end of [-1, 1]) {
				const next = store.at(one.at[0] + rx * end, one.at[1], one.at[2] + rz * end, one.slot);
				if (next && POSTED.has(next.id)) continue;
				// The corner of the grid this end of the wall is at.
				const [lx, lz] = [one.at[0] + 0.5 + ex * 0.5 + rx * end * 0.5, one.at[2] + 0.5 + ez * 0.5 + rz * end * 0.5];
				const k = `${lx},${one.at[1]},${lz}`;
				if (posts.has(k)) continue;
				posts.add(k);
				add("post:fixed", () => flat([() => painted(piece(0.036, RISE, 0.036, 0, 0, 0), [0.97, 0.96, 0.92])])(), { x: lx * B, y: GRID_Y + one.at[1] * RISE, z: lz * B, turn: 0, tint: one.id === "wall" || one.id === "window" || one.id === "door" ? [1, 1, 1] : [0.44, 0.48, 0.52] });
			}
		}
		return { lists, add };
	};
	/** What friends have built on their own grids, as heard over the network: drawn and stood on here. Each is `o` from its town's middle, its structures each where its frame puts it from there. */
	const peerBuilds = new Map<string, { key: number; store: ReturnType<typeof createWorks>; pieces: PieceSet; o: [number, number]; base: { x: number; z: number } }>();
	const dropBuild = (id: string) => {
		const build = peerBuilds.get(id);
		if (!build) return;
		for (const { mesh } of build.pieces.values()) {
			scene.drop(mesh);
			mesh.geometry.dispose();
		}
		peerBuilds.delete(id);
	};
	/** A friend's town as heard: draws what they have built on it, again only when it is another build. */
	const hearBuild = (id: string, base: { x: number; z: number; mk?: number; mods?: Mods } | null | undefined) => {
		const had = peerBuilds.get(id);
		if (!base || (base.mk === undefined && !base.mods)) return dropBuild(id);
		if (had) had.base = { x: base.x, z: base.z };
		const mods = base.mods;
		if (!mods || mods.k !== base.mk || had?.key === mods.k) return;
		dropBuild(id);
		const store = createWorks();
		// Its structures, each where it lies from the grid's origin; a build from before there were any is all on the first.
		const frames = new Map<number, number>([[0, 0]]);
		for (let n = 0; n + 3 < (mods.f?.length ?? 0); n += 4) {
			const [sid, x, z, yaw] = [mods.f?.[n] ?? 0, mods.f?.[n + 1] ?? 0, mods.f?.[n + 2] ?? 0, mods.f?.[n + 3] ?? 0];
			if (sid !== 0 && !frames.has(sid)) frames.set(sid, store.add({ x, z, yaw }).id);
		}
		for (let n = 0; n + 3 < mods.d.length; n += 4) {
			const what = unpackPart(mods.d[n + 3] ?? 0);
			store.put(frames.get(mods.s?.[n / 4] ?? 0) ?? 0, mods.d[n] ?? 0, mods.d[n + 1] ?? 0, mods.d[n + 2] ?? 0, what.id, what.turn, what.colour, 0, what.style, what.pass, what.tier);
		}
		// A friend building where it can be heard: their part goes down over there.
		if (had) audio.plant({ x: base.x + mods.o[0] - adrift.x, y: FREEBOARD, z: base.z + mods.o[1] - adrift.z });
		const build = { key: mods.k, store, pieces: new Map() as PieceSet, o: mods.o, base: { x: base.x, z: base.z } };
		const lists: PieceLists = new Map();
		for (const st of store.list()) piecesOf(st.blocks.all(), st.blocks, false, st.frame, lists);
		layPieces(build.pieces, lists, mods.o[0], mods.o[1]);
		for (const made of build.pieces.values()) made.mesh.visible = made.mesh.count > 0;
		peerBuilds.set(id, build);
	};
	/** Keeps friends' builds where their towns are as the world slides, and finds what of them is underfoot. */
	const placeBuilds = () => {
		for (const build of peerBuilds.values()) for (const { mesh } of build.pieces.values()) mesh.position.set(build.base.x - adrift.x, 0, build.base.z - adrift.z);
		const top = buildTop(me.x, me.z, peerFoot.y);
		peerFoot.y = top ?? FREEBOARD;
	};
	/** Where cell 0, 0, 0 of a friend's grid has its low corner in this game's frame: their town's middle, and their grid's place from it. */
	const peerOrigin = (build: { o: [number, number]; base: { x: number; z: number } }) => ({ x: build.base.x + build.o[0] - adrift.x, z: build.base.z + build.o[1] - adrift.z });
	/**
	 * What of a friend's build is under a point, for somebody whose feet are at `foot` over the still sea: the top they
	 * stand on or can step up to, out of the water, or the floor of a room under it that is shut from the sea (`room`).
	 * A swimmer climbs out only onto what is within reach of where they swim; the rest is in their way or over their head.
	 */
	const buildUnder = (x: number, z: number, foot: number): { top: number; room: boolean } | null => {
		const feet = me.wet ? Math.min(foot, 0.28 - me.depth) : foot;
		for (const build of peerBuilds.values()) {
			const at = peerOrigin(build);
			const { top } = build.store.underfoot(x, z, feet, at);
			if (top === null) continue;
			if (top > 0.05) return { top, room: false };
			if (!me.wet && build.store.dryAt(x, top + 0.03, z, at)) return { top, room: true };
		}
		return null;
	};
	const buildTop = (x: number, z: number, foot: number): number | null => buildUnder(x, z, foot)?.top ?? null;
	/** Whether a walker is down in a room of a friend's build that the sea is shut out of. */
	const inPeerRoom = (x: number, z: number) => buildUnder(x, z, peerFoot.y)?.room === true;
	/** The floor of a friend's room the sea is shut out of, where a swimmer's body is at a point (each x, y, z); null if they are not in one. */
	const peerRoom = (x: number, y: number, z: number): number | null => {
		for (const build of peerBuilds.values()) {
			const at = peerOrigin(build);
			const room = build.store.roomAt(x, y, z, at);
			if (!room) continue;
			const foot = GRID_Y + room.at[1] * RISE;
			return build.store.underfoot(x, z, foot + 0.03, at).top ?? foot;
		}
		return null;
	};
	buildTopAt = (x, z) => {
		const top = buildTop(x, z, peerFoot.y);
		const mine = [...peerBuilds.values()][0];
		return top === null || !mine ? null : top + raft.heightAt(x, z, raft.deckChop()) * drapedShare(top);
	};
	/** Whether anything built stands across the way from one point to another (each x, y, z): looked at every hand's breadth, so a long stride does not carry through a wall. */
	const barredIn = (store: ReturnType<typeof createWorks>, origin: { x: number; z: number }, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, afoot: boolean) => {
		if (!store.size()) return false;
		const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 0.012));
		for (let i = 1; i <= n; i++) if (store.solidAt(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, z0 + ((z1 - z0) * i) / n, origin, afoot)) return true;
		return false;
	};
	const barred = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, afoot = false) => barredIn(kitWorks, GRID, x0, y0, z0, x1, y1, z1, afoot);
	/** The same across what friends have built, heights over the still sea: their walls and machines are as solid as one's own, their doors as open. */
	const peerBarred = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, afoot = false) => {
		for (const build of peerBuilds.values()) if (barredIn(build.store, peerOrigin(build), x0, y0, z0, x1, y1, z1, afoot)) return true;
		return false;
	};
	const drawBlocks = () => {
		// Drawn again when something is built or taken away, and every half day as what is under the water grows over.
		const ghosts = building !== null;
		const stamp = `${kitWorks.stamp()}:${Math.floor(worldClock() / (DAY_SECONDS / 2))}:${ghosts}:${rovFleet.stamp()}`;
		if (blocksDrawn === stamp) return;
		blocksDrawn = stamp;
		// Every structure's parts in the same lists, each laid out where its frame puts it: one mesh a piece for all of them.
		const lists: PieceLists = new Map();
		reef.fill(0);
		for (const st of kitWorks.list()) {
			if (!st.blocks.size) continue;
			const { add } = piecesOf(st.blocks.all(), st.blocks, ghosts, st.frame, lists);
			for (const { at, top, age } of st.blocks.settled(worldClock())) {
				const stage = growthStage(age / DAY_SECONDS);
				reef[stage] = (reef[stage] ?? 0) + 1;
				if (!stage) continue;
				// It stands on the part's top: a floor's is at the foot of its cell, a pontoon's at the head of it.
				for (const growth of GROWTHS) if (stage >= growth.stage) add(`grow:${growth.name}`, flat(growth.make), { x: (at[0] + 0.5) * B, y: GRID_Y + at[1] * RISE + top, z: (at[2] + 0.5) * B, turn: (at[0] * 7 + at[2] * 3) & 3, tint: growth.tint });
				for (const id of grownAt(stage, WARM)) enter(id);
			}
			footings(st.blocks.all(), st.frame, (name, make, row) => add(`${name}:fixed`, make, row));
		}
		layPieces(pieces, lists, -gridAt.x, -gridAt.z);
		// What is marked for the drones: each part as a blueprint where it will stand, and a red mark on each part to come away.
		const plannedLists: PieceLists = new Map();
		for (const st of kitWorks.list()) {
			if (!st.plans.size) continue;
			const planned = piecesOf(st.plans.all(), st.plans, false, st.frame, plannedLists);
			footings(st.plans.all(), st.frame, (name, make, row) => planned.add(`${name}:fixed`, make, row));
		}
		const marked: PieceLists = new Map([...plannedLists].map(([name, list]) => [`${name}:plan`, list]));
		for (const job of rovFleet.jobs()) {
			if (job.kind !== "take") continue;
			const shape = job.slot === "f" ? "floor" : job.slot === "c" ? "cell" : "edge";
			const list = marked.get(`mark:${shape}:plan`) ?? { make: flat([() => (shape === "floor" ? piece(B * 1.02, 0.03, B * 1.02, 0, -0.022, 0) : shape === "cell" ? piece(B * 1.02, RISE * 1.02, B * 1.02, 0, -0.002, 0) : piece(B * 1.02, RISE, 0.03, 0, 0, B / 2 - 0.008))]), rows: [] };
			const f = frameOf(job.s);
			const w = toWorld(f, (job.at[0] + 0.5) * B, (job.at[2] + 0.5) * B);
			list.rows.push({ x: w.x, y: GRID_Y + job.at[1] * RISE, z: w.z, turn: job.slot === "f" || job.slot === "c" ? 0 : Number(job.slot[1]), tint: [2, 0, 0], yaw: f.yaw });
			marked.set(`mark:${shape}:plan`, list);
		}
		layPieces(planPieces, marked, -gridAt.x, -gridAt.z);
	};
	const planPieces: PieceSet = new Map();
	/**
	 * What stands on the seabed stands on piles: a floor or anything filling a cell in the lowest storey there is over
	 * the sand, with nothing under it, has four steel legs driven down from its corners, braced across. They are drawn
	 * longer than the gap can be, and the sand hides the rest.
	 */
	const PILE = 0.42;
	const pileMake = flat([
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => () => painted(piece(0.014, PILE, 0.014, sx * (B / 2 - 0.012), -PILE - 0.02, sz * (B / 2 - 0.012)), [0.4, 0.44, 0.48]))),
		...[-1, 1].map((s) => () => painted(piece(B - 0.02, 0.008, 0.008, 0, -0.07, s * (B / 2 - 0.012)), [0.34, 0.37, 0.4])),
		...[-1, 1].map((s) => () => painted(piece(0.008, 0.008, B - 0.02, s * (B / 2 - 0.012), -0.07, 0), [0.34, 0.37, 0.4])),
	]);
	const footings = (all: readonly Placed[], frame: Frame, add: (name: string, make: () => THREE.BufferGeometry, row: Row) => void) => {
		const stood = new Set<string>();
		for (const one of all) {
			// landbuild: the lowest course on the land stands on posts too, down to the ground under its low side.
			const onLand = (one.slot === "f" || one.slot === "c") && one.at[1] === landLevel(one.at[0], one.at[2], frame);
			if (!onLand && ((one.slot !== "f" && one.slot !== "c") || one.at[1] > -3 || one.at[1] !== bedLevel(one.at[0], one.at[2], frame) || stood.has(`${one.at[0]},${one.at[2]}`))) continue;
			if (stood.has(`${one.at[0]},${one.at[2]}`)) continue;
			if (one.slot === "c" && partOf(one.id)?.walk === "none") continue;
			stood.add(`${one.at[0]},${one.at[2]}`);
			add("pile", pileMake, { x: (one.at[0] + 0.5) * B, y: GRID_Y + one.at[1] * RISE, z: (one.at[2] + 0.5) * B, turn: 0, tint: [1, 1, 1] });
		}
	};
	/** Lays lists of pieces out as instanced meshes: each module at its cell, `ox`, `oz` from where the meshes stand. */
	const layPieces = (pieces: PieceSet, lists: PieceLists, ox: number, oz: number) => {
		for (const made of pieces.values()) made.mesh.count = 0;
		const [m, turn] = [new THREE.Matrix4(), new THREE.Matrix4()];
		for (const [name, { make, rows }] of lists) {
			const mesh = pieceMesh(name, make, rows.length, pieces);
			const tint = mesh.geometry.getAttribute("aTint") as THREE.InstancedBufferAttribute;
			const still = mesh.geometry.getAttribute("aStill") as THREE.InstancedBufferAttribute | undefined;
			rows.forEach((row, n) => {
				const paint = row.tint;
				m.makeTranslation(row.x + ox, row.y, row.z + oz).multiply(turn.makeRotationY((row.yaw ?? 0) + (row.turn * Math.PI) / 2));
				mesh.setMatrixAt(n, m);
				tint.setXYZ(n, paint[0], paint[1], paint[2]);
				still?.setX(n, row.still ? 1 : 0);
			});
			mesh.count = rows.length;
			mesh.instanceMatrix.needsUpdate = true;
			tint.needsUpdate = true;
			if (still) still.needsUpdate = true;
		}
		for (const made of pieces.values()) made.mesh.visible = made.mesh.count > 0;
	};
	/** The module in hand, while building; null when not. And the shape it is being set down as, turned and painted how. */
	let building: PartId | null = null;
	const making = { turn: 0, colour: 0, style: 0, pass: false };
	/** How far a structure begun with nothing to fix to is turned past the way the builder looks, in fine steps (`FINE_TURN`). */
	let fineTurn = 0;
	/**
	 * The bar: nine places of parts kept to hand, and which of them is chosen (-1 for none: an empty hand). The part in
	 * hand, its style and its paint are the chosen place's; changing either changes the place.
	 */
	const bar = barFrom(save?.bar);
	let barAt = -1;
	const barSync = () => {
		const slot = bar[barAt] ?? null;
		building = slot?.id ?? null;
		if (slot) Object.assign(making, { style: slot.style, colour: slot.colour });
	};
	/** Chooses a place of the bar (-1 for none): what is in it is in hand at once. */
	const barChoose = (at: number) => {
		barAt = Number.isInteger(at) && at >= 0 && at < BAR_SLOTS ? at : -1;
		if (barAt >= 0) [workTool, seedHeld] = [null, null];
		barSync();
	};
	/** Puts a part in a place of the bar (null empties it). */
	const barPut = (at: number, slot: BarSlot | null) => {
		if (!Number.isInteger(at) || at < 0 || at >= BAR_SLOTS) return;
		const part = slot ? partOf(slot.id) : undefined;
		bar[at] = slot && part ? { id: slot.id, style: slot.style >= 0 && slot.style < stylesOf(slot.id).length ? slot.style : 0, colour: COLOURS[slot.colour] ? slot.colour : 0 } : null;
		barSync();
		dirty = true;
	};
	/** A part's pictures, drawn once each (thumbs.ts). */
	const thumbs = createThumbs(scene);
	/** What was built and taken away, a step at a time, to be undone; and the last part set down, to fill on from. */
	const undone: { put: Placed[]; took: Placed[] }[] = [];
	let lastPut: Placed | null = null;
	/** When a part was last set down or taken away by hand, by the game's clock. */
	let partBuiltAt = -99;
	const remember = (step: { put: Placed[]; took: Placed[] }) => {
		if (!step.put.length && !step.took.length) return;
		undone.push(step);
		if (undone.length > 200) undone.shift();
	};
	/** Puts a part back as it was. */
	const restore = (one: Placed) => kitWorks.put(one.s, one.at[0], one.at[1], one.at[2], one.id, one.turn, one.colour, one.born, one.style, one.pass, one.tier, one.before);
	/** Takes the part in hand: its first style if the one in hand is not one it comes in. */
	const takeUp = (id: PartId | null) => {
		if (!id) return barChoose(-1);
		if (id === building) return;
		const want = { id, style: 0, colour: making.colour };
		const at = barPlaceFor(bar, barAt, bar.find((slot) => slot?.id === id) ?? want);
		if (bar[at]?.id !== id) barPut(at, want);
		barChoose(at);
	};
	/** Shows where the part in hand would go: a slab for a floor, a panel on the edge for a wall, the whole cell for what fills one. */
	const ghost = (() => {
		const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
		g.deleteAttribute("uv");
		// Thin enough to see the part through (the part itself is drawn inside it, `preview`, as it will stand), and lit of
		// its own, so that it shows as plainly on the seabed in the murk as it does on deck: the water's haze would leave a
		// plain one the colour of the water. (One material wherever it is: none to be made ready the moment the hand first
		// points under the water.)
		const thin = scene.shader(STILL, FRAGMENT.replace("gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1.);", "gl_FragColor = vec4(grade(mix(haze(col, cameraPosition, vWorld), vTint * (.72 + .28 * abs(N.y)), .82)), .34);"));
		thin.transparent = true;
		thin.depthWrite = false;
		const mesh = scene.adopt(new THREE.Mesh(painted(g, [1, 0.95, 0.6]), thin));
		mesh.renderOrder = 3;
		mesh.visible = false;
		return mesh;
	})();
	/** A part of the kit as one geometry with its paint on (what is glass left out): for the copy that shows where it will go, and the one that settles. */
	const partShape = (id: PartId, style: number, tint: Rgb, all?: Rgb) => {
		const kit = KIT[id](style);
		const pieces = [...kit.paint.map((g) => [g, tint] as const), ...kit.fixed.map((g) => [g, [1, 1, 1] as Rgb] as const)].map(([g, by]) => {
			const plain = g.index ? g.toNonIndexed() : g;
			plain.deleteAttribute("uv");
			const at = plain.getAttribute("aTint");
			for (let i = 0; i < at.count; i++) at.setXYZ(i, all ? all[0] : at.getX(i) * by[0], all ? all[1] : at.getY(i) * by[1], all ? all[2] : at.getZ(i) * by[2]);
			return plain;
		});
		return mergeGeometries(pieces);
	};
	/**
	 * The part in hand, drawn where it would go, turned as it would stand and seen through: the thing itself, not a
	 * box for it. Red all over where it cannot go. Made again only when another part, style or paint is in hand.
	 */
	const preview = (() => {
		const seen = scene.shader(STILL, FRAGMENT.replace("vWorld)), 1.);", "vWorld)), .62);"));
		seen.transparent = true;
		seen.depthWrite = false;
		const mesh = scene.adopt(new THREE.Mesh(new THREE.BufferGeometry(), seen));
		mesh.renderOrder = 4;
		mesh.visible = false;
		return { mesh, key: "", yes: null as THREE.BufferGeometry | null, no: null as THREE.BufferGeometry | null, shown: false };
	})();
	const previewStep = (cell: Cell | null, refused: boolean, dt: number, frame: Frame = BASE_FRAME, turn = 0) => {
		const part = cell ? partInHand() : null;
		if (!cell || !part) {
			preview.mesh.visible = preview.shown = false;
			return;
		}
		const key = `${part.id}:${part.style}:${part.colour}`;
		if (key !== preview.key) {
			preview.yes?.dispose();
			preview.no?.dispose();
			preview.yes = partShape(part.id, part.style, paintOf({ ...part, at: cell, slot: "c", born: 0, s: 0, tier: 1 }));
			preview.no = partShape(part.id, part.style, [1, 1, 1], [0.95, 0.24, 0.2]);
			preview.key = key;
		}
		const shape = refused ? preview.no : preview.yes;
		if (!shape) return;
		preview.mesh.geometry = shape;
		const c = middleIn(frame, cell);
		const foot = GRID_Y + cell[1] * RISE;
		// A deck's boards lie just under the foot of their cell, where a deck's own planks would hide them: shown a hair proud.
		const proud = partOf(part.id)?.slot === "floor" ? 0.006 : 0;
		const to = new THREE.Vector3(c.x, foot + proud + blockLift(c.x, c.z, foot), c.z);
		// It slides to the next cell with the mark; from nowhere, or from far off, it is simply there.
		if (preview.shown && preview.mesh.position.distanceTo(to) < 3 * B && dt > 0) preview.mesh.position.lerp(to, 1 - Math.exp(-GHOST_RATE * dt));
		else preview.mesh.position.copy(to);
		// Turned with its structure's frame (any angle), and a quarter at a time in it.
		preview.mesh.rotation.y = frame.yaw + (turn * Math.PI) / 2;
		preview.mesh.visible = preview.shown = true;
	};
	/** The same shape in red, for where the part cannot go; and where the mark is on its way to, so that it slides from cell to cell. */
	const ghostPaint = { yes: ghost.geometry, no: painted(ghost.geometry.clone(), [0.95, 0.24, 0.2]) };
	const ghostGoal = { position: new THREE.Vector3(), scale: new THREE.Vector3(), shown: false, refused: "" };
	const GHOST_RATE = 26;
	/** The way the colonist (or the view, below) looks, across the water. */
	const lookWay = () => ({ x: -Math.cos(follow.yaw()), z: -Math.sin(follow.yaw()) });
	/** The quarter of a structure's frame the colonist (or the view, below) looks along: a part set down faces that way. */
	const facing = (frame: Frame = BASE_FRAME) => quarterIn(frame, lookWay().x, lookWay().z);
	/** How the part in hand would be turned where it is set down now, in a structure's frame: a wall on the far side of its cell, a roof rising away, a stair climbing away. */
	const turnNow = (frame: Frame = BASE_FRAME) => (((facing(frame) + making.turn + (building === "roof" ? 2 : 0)) % 4) + 4) % 4;
	/** One fine turn of a structure begun with nothing to fix to: 15°, the Turn key with Shift. */
	const FINE_TURN = Math.PI / 12;
	/** How a structure begun now would lie: along the way the builder looks, and turned as much more as they have turned it. */
	const freeYaw = () => yawAlong(lookWay().x, lookWay().z) + fineTurn * FINE_TURN;
	// ── Builder drones (drones.ts): what is marked under the water is theirs to build ───────────────────────────────────
	/** What is marked to be built and is not built yet, kept as a build of its own: drawn as blueprints, aimed at and built against like the real thing. */
	const plans = kitWorks.plans;
	const rovFleet = createFleet(save?.rovs);
	// A job in a structure of its own is where that structure's frame puts its cell.
	rovFleet.place((job) => (job.s ? middleIn(frameOf(job.s), job.at) : null));
	for (const job of rovFleet.jobs()) if (job.kind === "put" && job.part) plans.put(job.s, job.at[0], job.at[1], job.at[2], job.part.id, job.part.turn, job.part.colour, 0, job.part.style, job.part.pass);
	const droneView = createDroneView(scene);
	/** The specks that hang in the sea, for an eye under it (snow.ts). */
	const seaSnow = createSnow(scene);
	const leviathans = createLeviathans(scene, (x, z) => floorAt(x + adrift.x, z + adrift.z));
	/** Where the drones take parts on, and where the first of them live: slung under the starter raft, below its hull. */
	const supplyAt = () => {
		const c = homeSpot();
		return { x: c.x, y: -0.8, z: c.z };
	};
	/** The cradle they live in there hangs a little to one side of the raft's middle, clear of the mooring buoy and its chain. */
	const cradleAt = () => {
		const at = supplyAt();
		return { x: at.x - 0.45, y: at.y, z: at.z };
	};
	/** Where the drones live: the cradle under the starter raft, and under every Drone dock built at the water's edge. */
	let docksAt = -1;
	let docksNow: Dock[] = [];
	const docks = () => {
		if (docksAt === kitWorks.stamp() && docksNow.length) return docksNow;
		docksAt = kitWorks.stamp();
		const built = kitWorks.all().filter((one) => one.id === "dock" && one.at[1] >= -2 && one.at[1] <= 0);
		docksNow = [{ key: "quay", ...supplyAt(), cradle: cradleAt() }, ...built.map((one) => ({ key: `${one.s ? `${one.s}:` : ""}${one.at.join()}`, ...middleIn(frameOf(one.s), one.at), y: Math.min(-0.12, GRID_Y + one.at[1] * RISE - 0.44) }))];
		return docksNow;
	};
	/** The docks' berths, counted in docks of Mk I's four: a dock at a higher mark houses more (machines.ts). */
	const dockBerths = () => docks().length + kitWorks.all().reduce((sum, one) => (one.id === "dock" && one.at[1] >= -2 && one.at[1] <= 0 ? sum + (machineOf("dock", one.tier)?.drones ?? 4) / 4 - 1 : sum), 0);
	/** How much of the power the kit asks for it has: a dock short of power charges its drones that much slower. */
	let poweredAt = -1;
	let poweredNow = 1;
	const powerShare = () => {
		if (poweredAt !== kitWorks.stamp()) {
			const s = kitWorks.systems();
			[poweredAt, poweredNow] = [kitWorks.stamp(), s.used > 0 ? Math.min(1, s.made / s.used) : 1];
		}
		return poweredNow;
	};
	/** How dark it is, 0 by day to 1 at night, as the scene was last lit; and (for tests) whether squid are kept away. */
	let nightShare = 0;
	let noSquid = false;
	/**
	 * The drone dock the player is at, where drones are built: the cradle under the middle of the starter raft, stood over;
	 * or a Drone dock built at the water's edge, stood or swum beside. Null before a Hamlet, and anywhere else.
	 */
	const DOCK_REACH_AT = 0.36;
	const dockHere = () => {
		if (me.aboard >= 0 || me.move || me.ashore || (me.wet && me.depth > 0.4)) return null;
		return docks().find((dock) => Math.hypot(dock.x - me.x, dock.z - me.z) < DOCK_REACH_AT) ?? null;
	};
	const droneEnv = (): DroneEnv => ({
		docks: docks(),
		supply: supplyAt(),
		floor: (x, z) => solidUnder(x, z),
		power: powerShare(),
		night: nightShare,
		knacks: { thrust: living.owned("rovThrust"), rack: living.owned("rovRack"), lamps: living.owned("rovLamps"), shock: living.owned("rovShock") },
		rand: Math.random,
		calm: noSquid,
		// In Creative nothing is waited for long.
		pace: mode.creative ? 3 : 1,
		// Open water: not in what is built, nor in what stands on the seabed (a mooring's sinker is a block of concrete ten
		// metres across).
		clear: (x, y, z) => !solid.solidAt(x + adrift.x, y, z + adrift.z) && !sunk.some((b) => Math.abs(b.x + 0.5 - x) < 0.54 && Math.abs(b.z + 0.4 - z) < 0.54 && y < floorAt(b.wx, b.wz) + 0.72),
	});
	const droneScene = (dt: number): DroneScene => ({ time, dt, lift: (x, y, z) => blockLift(x, z, y), sea: (x, z) => raft.heightAt(x, z, 1), night: nightShare, eye: scene.camera.position, under: scene.camera.position.y < 0, cradles: [cradleAt()] });
	/** Whether a part set in a cell goes down by hand now, or is marked for the drones to build: under the water it is theirs. */
	const placedBy = (at: Cell): "hand" | "drones" => (drowned(at) ? "drones" : "hand");
	/** The lowest storey a cell can be at in its column (of a structure's frame): standing on the seabed there. */
	const bedLevel = (x: number, z: number, frame: Frame = BASE_FRAME) =>
		bedStorey(
			Math.max(
				...BED_AT.map(([dx, dz]) => {
					const w = toWorld(frame, (x + dx) * B, (z + dz) * B);
					return solidUnder(w.x, w.z);
				}),
			),
		);
	/** Where across a cell the seabed is asked after: its middle and its corners, so that on a slope no corner of what stands there is in the sand. */
	const BED_AT = [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]] as const;
	/**
	 * landbuild: the lowest storey a cell can be at in its column where it stands on the land: its foot on the highest
	 * ground under its middle and corners (a hair into it allowed), so on a slope no corner is in the hill and the low
	 * side stands on posts (`footings`). Null where none of it is over the land.
	 */
	const landLevel = (x: number, z: number, frame: Frame = BASE_FRAME): number | null => {
		let top = -Infinity;
		for (const [dx, dz] of BED_AT) {
			const w = toWorld(frame, (x + dx) * B, (z + dz) * B);
			const land = ground(w.x, w.z);
			if (land !== null && land > top) top = land;
		}
		return top === -Infinity ? null : landStorey(top);
	};
	const overBed = (cell: Cell, frame: Frame = BASE_FRAME): Cell => (cell[1] < bedLevel(cell[0], cell[2], frame) ? [cell[0], bedLevel(cell[0], cell[2], frame), cell[2]] : cell);
	/** Why the drones cannot build in a cell (of a structure's frame), said; "" where they can. */
	const markRefused = (at: Cell, frame: Frame = BASE_FRAME): Refusal => {
		const m = middleIn(frame, at);
		if (at[1] < bedLevel(at[0], at[2], frame)) return "buried";
		return !rovFleet.reached(m, docks()) ? "far" : "";
	};
	const fleetLine = () => {
		const c = rovFleet.counts(dockBerths());
		return `Drones ${c.drones} · ${c.working} working · ${c.queued} ${c.queued === 1 ? "part" : "parts"} queued`;
	};
	const droneCost = (): PartCost => (mode.creative ? FREE : DRONE_COST);
	/** Another drone, for what one costs: it is launched from a dock with a berth free. */
	const buyDrone = () => {
		const c = rovFleet.counts(dockBerths());
		if (c.drones >= c.berths || c.drones >= DRONES.most) {
			ui.news(c.drones >= DRONES.most ? `${DRONES.most} drones is the most a base runs` : `No berth free: a Drone dock houses ${DRONES.berths} more`, "bad");
			return audio.deny();
		}
		const lacking = lackOf(droneCost());
		if (lacking) {
			ui.news(`Drone: short ${lacking}`, "bad");
			return audio.deny();
		}
		payPart(droneCost());
		rovFleet.add();
		ui.news(`Drone ${rovFleet.owned} launched · they build what is marked under the water`, "good");
		audio.plant();
		dirty = true;
	};
	/**
	 * Marks a part to be built in a cell by the drones: the hand's placing, under the water (`placeBlock`). Its cost is
	 * held from now, and given back if the mark is taken away. Says why not, or "" when it is marked.
	 */
	const markPart = (at: Cell, part: PartSpec, site: Spot = BASE_SITE): Refusal => {
		const slot = slotOf(part.id, part.turn);
		const s = begin(site);
		if (!slot || !plans.put(s, at[0], at[1], at[2], part.id, part.turn, part.colour, 0, part.style, part.pass)) return "taken";
		const one = plans.at(s, at[0], at[1], at[2], slot);
		if (!one) return "taken";
		const cost = partPrice(part.id, part.style);
		payPart(cost, true);
		rovFleet.mark("put", at, slot, { id: one.id, turn: one.turn, colour: one.colour, style: one.style, pass: one.pass }, cost, s, middleIn(frameOf(s), at));
		lastPut = one;
		audio.plant();
		if (!markSaid) ui.news("Marked: the drones build what is under the water", "good");
		markSaid = true;
		dirty = true;
		return "";
	};
	let markSaid = false;
	/** The drone the view below goes along with, if it is following one. */
	let followed: number | null = null;
	const followNext = () => {
		const out = rovFleet.drones();
		if (!out.length) return audio.deny();
		const at = out.findIndex((drone) => drone.id === followed);
		// Past the last of them, the view is let go again.
		const next = at + 1 < out.length ? out[at + 1] : at < 0 ? (out.find((drone) => drone.state !== "docked") ?? out[0]) : undefined;
		followed = next?.id ?? null;
		ui.news(next ? `Following drone ${out.indexOf(next) + 1} of ${out.length}` : "The view is yours again", "good");
	};
	/** How deep the view below goes while it follows a drone: beside it. */
	const chaseY = () => {
		const drone = followed === null ? undefined : rovFleet.drones().find((one) => one.id === followed);
		return drone ? Math.min(-0.2, drone.y + blockLift(drone.x, drone.z, drone.y) + 0.1) : null;
	};
	let droneBuilt = 0;
	/** One frame of the drones: they go on with what is marked, and what they did is done to the build; the squid and the wrecks. */
	const runDrones = (dt: number) => {
		for (const e of rovFleet.step(dt, droneEnv())) {
			if (e.type === "built") {
				const [job, part] = [e.job, e.job.part];
				plans.take(job.s, job.at[0], job.at[1], job.at[2], job.slot);
				// Set down as the hand sets one down (`putPart`), paid for already when it was marked. Somebody has built
				// there in the meantime: what was held for it is given back.
				if (!part || putPart(job.at, { id: part.id as PartId, style: part.style, colour: part.colour, turn: part.turn, pass: part.pass }, true, false, siteOf(job.s))) refundPart(job.cost);
				else if (++droneBuilt === 1) renown.gain(2, "Built under the water");
				dirty = true;
			} else if (e.type === "took") {
				const had = kitWorks.at(e.job.s, e.job.at[0], e.job.at[1], e.job.at[2], e.job.slot);
				if (had && kitWorks.take(had.s, had.at[0], had.at[1], had.at[2], had.slot)) {
					refundPart(backOf(spentPrice(had)));
					audio.castOff();
				}
				dirty = true;
			} else if (e.type === "salvaged") {
				body.store.set("scrap", (body.store.get("scrap") ?? 0) + e.scrap);
				ui.news(`A drone brought the wreck up: +${e.scrap} scrap`, "good");
				dirty = true;
			} else if (e.stage === "near") ui.news("A squid is closing on a drone: drive it off, or the drone is lost", "bad");
			else if (e.stage === "ink") droneView.ink(e.x, e.y, e.z);
			else if (e.stage === "grab") ui.news("The squid has the drone", "bad");
			else if (e.stage === "shock") {
				droneView.burst(e.x, e.y, e.z);
				ui.news("Shock plates: the squid let go", "good");
			} else if (e.stage === "wreck") {
				droneView.burst(e.x, e.y, e.z);
				ui.news(`A squid wrecked a drone: ${rovFleet.owned} left · its scrap lies on the seabed`, "bad");
				if (followed === e.drone) followed = null;
				dirty = true;
			} else if (e.stage === "off") ui.news("The squid is driven off", "good");
		}
		// The sub, or a boat right over it, sends a squid off; a swimmer or the sub among the wrecks takes the scrap.
		const tug = tugs[me.aboard];
		const at = tug ? { x: tug.x, y: -(tug.depth ?? 0), z: tug.z } : me.wet ? { x: me.x, y: -me.depth, z: me.z } : null;
		if (at) {
			if (tug && rovFleet.squid()) rovFleet.scare(at.x, at.y, at.z, SQUID.scare);
			const scrap = rovFleet.pickUp(at.x, at.y, at.z, tug ? 0.6 : 0.35);
			if (scrap) {
				body.store.set("scrap", (body.store.get("scrap") ?? 0) + scrap);
				ui.news(`Salvage: +${scrap} scrap from the wrecked drone`, "good");
				dirty = true;
			}
		}
		if (below && followed !== null) {
			// The view goes along beside the drone it follows, a little behind it the way the view looks.
			const drone = rovFleet.drones().find((one) => one.id === followed);
			if (!drone || belowSlide.x || belowSlide.y) followed = null;
			else {
				const yaw = follow.yaw();
				Object.assign(belowAt, { x: drone.x + Math.cos(yaw) * 0.42 - me.x, z: drone.z + Math.sin(yaw) * 0.42 - me.z });
			}
		} else if (!below) followed = null;
		droneView.draw(rovFleet, droneScene(dt));
		seaSnow.draw(scene.camera.position.y < 0);
		leviathans.draw(time, dt, scene.camera.position, scene.camera.position.y < 0);
	};
	/** A ray's nearest strike on what is built or what is marked to be, in any structure: which of the two it was, and which structure. */
	const castBoth = (eye: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, reach: number, lift?: (x: number, z: number, y: number) => number) => {
		const [real, plan] = [kitWorks.cast(eye, dir, reach, GRID, lift), plans.size() ? plans.cast(eye, dir, reach, GRID, lift) : null];
		if (plan && (!real || plan.far < real.far)) return { ...plan, plan: true };
		return real ? { ...real, plan: false } : null;
	};
	/** How far along a ray the seabed is, within `reach`; Infinity if it is not. */
	const bedAlong = (eye: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, reach: number) => {
		// The land is met as the seabed is: a part aimed into an island stands on it, not inside it.
		for (let t = 0.1; t <= reach; t += 0.04) if (eye.y + dir.y * t <= solidUnder(eye.x + dir.x * t, eye.z + dir.z * t)) return t;
		return Infinity;
	};
	/** Where a part is to go: a structure (works.ts) by its id, or (-1) one to be begun, with the frame it would have. */
	interface Spot {
		s: number;
		frame: Frame;
	}
	const BASE_SITE: Spot = { s: 0, frame: BASE_FRAME };
	const siteOf = (s: number): Spot => ({ s, frame: frameOf(s) });
	/** The structure a site is: begun now, where its frame says, if it is not one yet. */
	const begin = (site: Spot) => (site.s >= 0 && kitWorks.get(site.s) ? site.s : kitWorks.add(site.frame).id);
	/** A structure as whoever else (a test, a drone's caller) names it: by id, or by an aim's `on`, whose frame finds the one since begun there. */
	type TestOn = number | { s: number; frame: Frame } | null;
	const spotFor = (on?: TestOn): Spot => {
		if (on === undefined || on === null) return BASE_SITE;
		if (typeof on === "number") return siteOf(on);
		if (on.s >= 0) return siteOf(on.s);
		const st = kitWorks.list().find((one) => Math.abs(one.frame.x - on.frame.x) < 1e-4 && Math.abs(one.frame.z - on.frame.z) < 1e-4 && Math.abs(one.frame.yaw - on.frame.yaw) < 1e-4);
		return st ? siteOf(st.id) : { s: -1, frame: on.frame };
	};
	/**
	 * Where the hand points while building: the module looked at (to take away), and where the part in hand would go
	 * (`put`, a cell of the structure `on`, turned `turn` there); `plan` when what is looked at is only marked; `why`
	 * when the part cannot go there whatever else is so (nothing to fix it to).
	 */
	interface Aim {
		hit: Placed | null;
		put: Cell | null;
		plan?: boolean;
		on?: Spot;
		turn?: number;
		why?: Refusal;
		/** The point the aim came to, in the town's frame. */
		p?: { x: number; y: number; z: number };
	}
	/**
	 * Where the part in hand goes, from a point the aim has come to (in the town's frame, the grid's still one): the
	 * place nearest it that fixes to what is built, in whichever structure (works.ts `snap`), preferring the one the
	 * aim struck (`seen`). Failing that a foundation begins a structure of its own there, turned the way the builder
	 * looks, its first cell at the storey `storey` gives in its frame; anything else is shown there, refused.
	 */
	const settleAim = (p: { x: number; y: number; z: number }, storey: (frame: Frame) => number, seen?: { hit: Placed; before: Cell; s: number; plan: boolean } | null): Aim => {
		const [hit, plan] = [seen?.hit ?? null, seen?.plan];
		if (!building) return { hit, put: null, plan, p };
		const snap = kitWorks.snap(building, p, { turn: (f) => turnNow(f), hit: seen?.s, before: seen?.before ?? null }, GRID);
		if (snap) return { hit, put: snap.at, plan, on: siteOf(snap.s), turn: snap.turn, p };
		const on: Spot = { s: -1, frame: frameAt(p.x, p.z, freeYaw()) };
		return { hit, put: [0, storey(on.frame), 0], plan, on, turn: turnNow(on.frame), why: isFoundation(building) ? undefined : "loose", p };
	};
	/** The storey of a point's height. */
	const storeyAt = (y: number) => Math.floor((y - GRID_Y) / RISE);
	/** For tests: a cell the hand is made to point at (of the first structure, or of `aimedSite`). */
	let aimedAt: Cell | null = null;
	let aimedSite: Spot | null = null;
	let aimedHit: { hit: Placed; plan: boolean } | null = null;
	/** How high the ground is at a point of the town's frame: the land where there is any, else the seabed. */
	const terrainAt = (x: number, z: number) => ground(x, z) ?? solidUnder(x, z);
	/**
	 * The storey of the cell that stands on the ground at a point: on the land, sunk in by no more than a sixth of
	 * itself; on the seabed, clear of the sand and stood on piles (`bedLevel`), for the cell of a structure's frame there.
	 */
	const onGround = (x: number, z: number, frame: Frame = BASE_FRAME) => {
		const cell = cellIn(frame, x, 0, z);
		// landbuild: on the land, the cell that rests on the highest ground under its footprint (`landLevel`).
		const land = landLevel(cell[0], cell[2], frame);
		if (land !== null) return land;
		return bedLevel(cell[0], cell[2], frame);
	};
	/** Whether a cell (of a structure's frame) is in the ground: its middle under the land or the seabed there, or (landbuild) below the storey that rests on the land. Nothing is built inside either. */
	const buried = (at: Cell, frame: Frame = BASE_FRAME) => {
		const m = middleIn(frame, at);
		if (m.y < terrainAt(m.x, m.z)) return true;
		const land = landLevel(at[0], at[2], frame);
		return land !== null && at[1] < land;
	};
	/**
	 * The aim at the seabed (or the land), where a ray from the eye comes down on it `far` along: what stands on it
	 * there. A part stands clear of the ground, so it is where the ray crosses that part's foot that it is shown: what
	 * the eye sees it put on, and strikes again when it looks there.
	 */
	const onBed = (eye: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, far: number): Aim => {
		const [bx, bz] = [eye.x + dir.x * far, eye.z + dir.z * far];
		const foot = GRID_Y + onGround(bx, bz) * RISE;
		const t = dir.y < -1e-6 ? (foot - eye.y) / dir.y : far;
		const [x, z] = t > 0 && t < far ? [eye.x + dir.x * t, eye.z + dir.z * t] : [bx, bz];
		const middle = (frame: Frame) => {
			const m = middleIn(frame, cellIn(frame, x, 0, z));
			return onGround(m.x, m.z, frame);
		};
		return settleAim({ x, y: foot + 0.001, z }, middle);
	};
	/** The aim at a part a ray struck, a hair short of it: on its near side (lifted by the swell where it is drawn, `lift`, the point brought down to the grid's still frame). */
	const struck = (eye: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, seen: NonNullable<ReturnType<typeof castBoth>>, lift?: (x: number, z: number, y: number) => number) => {
		const n = Math.hypot(dir.x, dir.y, dir.z) || 1;
		const t = Math.max(0, seen.far - 0.006);
		const [x, y, z] = [eye.x + (dir.x / n) * t, eye.y + (dir.y / n) * t, eye.z + (dir.z / n) * t];
		return { x, y: y - (lift ? lift(x, z, y) : 0), z };
	};
	const aimBlock = (): Aim => {
		if (aimedHit) return { ...aimedHit, put: null };
		if (aimedAt) {
			const on = aimedSite ?? BASE_SITE;
			return { hit: null, put: aimedAt, on, turn: turnNow(on.frame) };
		}
		/** Under the water a cell is never in the seabed: what is aimed into it stands on it. */
		const keepOverBed = (aim: Aim): Aim => (aim.put && aim.on ? { ...aim, put: overBed(aim.put, aim.on.frame) } : aim);
		if (below) {
			// Looking below, it is the view that builds: where its middle points, far further than an arm reaches. A
			// module looked at is built against; failing that the seabed is built on; failing that, open water a little ahead.
			// The ray is the view's own, through the world as it is drawn: the parts are draped over the swell, each lifted
			// by the water under it (less of it the deeper it is), so the ray is brought down by the lift at each point
			// along it (`blocks.cast`), not by the lift under the camera, which is some other wave's. The seabed does not
			// ride the swell: it is met where the ray itself goes under it.
			const cam = scene.camera;
			const d = cam.getWorldDirection(new THREE.Vector3());
			const eye = { x: cam.position.x, y: cam.position.y, z: cam.position.z };
			const REACH = 8;
			const seen = castBoth(eye, d, REACH, blockLift);
			const bed = bedAlong(eye, d, REACH);
			if (seen && seen.far <= bed) {
				const p = struck(eye, d, seen, blockLift);
				return keepOverBed(settleAim(p, (f) => cellIn(f, p.x, p.y, p.z)[1], seen));
			}
			// On the seabed: the cell that stands on it there.
			if (Number.isFinite(bed)) return onBed(eye, d, bed);
			// Open water a little ahead: the cell that is drawn there, under the wave that is over it.
			const [ax, ay, az] = [eye.x + d.x * 1.2, eye.y + d.y * 1.2, eye.z + d.z * 1.2];
			const y = Math.min(ay - blockLift(ax, az, ay), -0.02);
			return keepOverBed(settleAim({ x: ax, y, z: az }, () => storeyAt(y)));
		}
		const [yaw, pitch] = [follow.yaw(), follow.pitch()];
		const dir = { x: -Math.cos(pitch) * Math.cos(yaw), y: -Math.sin(pitch), z: -Math.cos(pitch) * Math.sin(yaw) };
		// The eye's height over the grid, with the swell that was under it when it was put there: taken with this
		// moment's swell instead, the mark (found before the eye is moved each frame) and a click (found after) could
		// come out a hair apart, and name different cells where the ray grazes a deck.
		const eye = { x: eyeAt.x, y: eyeAt.y - eyeLift, z: eyeAt.z };
		const REACH = 1.7;
		const seen = castBoth(eye, dir, REACH);
		// The ground the look comes down on, ashore or under a swimmer: a part stands on the land, or on the seabed.
		let bed = Infinity;
		if (me.ashore || me.wet) {
			for (let far = 0.08; far <= REACH; far += 0.04) {
				if (eye.y + dir.y * far > terrainAt(eye.x + dir.x * far, eye.z + dir.z * far)) continue;
				bed = far;
				break;
			}
		}
		// The level of the deck stood on is somewhere to start from, over a deck or over open water (ashore, the land is).
		const plane = FREEBOARD + (!me.wet ? me.y : 0);
		const t = dir.y < -0.02 && eye.y > plane && !me.ashore ? (plane - eye.y) / dir.y : Infinity;
		const level = t > 0 && t <= REACH ? { x: eye.x + dir.x * t, y: plane + 0.01, z: eye.z + dir.z * t } : null;
		if (seen && seen.far <= Math.min(t, bed)) {
			const p = struck(eye, dir, seen);
			return settleAim(p, (f) => cellIn(f, p.x, p.y, p.z)[1], seen);
		}
		if (bed < t) return onBed(eye, dir, bed);
		// A deck laid at the level of the decks lies in that plane: struck a hair past it, it is still what is looked at.
		if (level) return settleAim(level, () => storeyAt(level.y), seen && seen.far <= t + 0.03 ? seen : null);
		// Past an arm's reach, down through the water: what is built or marked under it, or the seabed. It is the drones
		// that go there, so the mark reaches as far as the eye picks a cell out. (Ashore the hand builds on the land, no further than it reaches.)
		if (!me.ashore && (me.wet || dir.y < -0.02)) {
			const DEEP = 6;
			const [far, deep] = [castBoth(eye, dir, DEEP), bedAlong(eye, dir, DEEP)];
			if (far && far.far <= deep && (drowned(far.hit.at) || drowned(far.before))) {
				const p = struck(eye, dir, far);
				const aim = keepOverBed(settleAim(p, (f) => cellIn(f, p.x, p.y, p.z)[1], far));
				return { ...aim, hit: drowned(far.hit.at) ? far.hit : null, put: aim.put && drowned(aim.put) ? aim.put : null };
			}
			if (Number.isFinite(deep) && !(far && far.far <= deep)) return onBed(eye, dir, deep);
		}
		// In the water a module is set down in the open sea, an arm's length ahead: a seastead is begun from nothing.
		if (me.wet) {
			const p = { x: eye.x + dir.x * 0.5, y: eye.y + dir.y * 0.5, z: eye.z + dir.z * 0.5 };
			return keepOverBed(settleAim(p, () => storeyAt(p.y)));
		}
		return { hit: null, put: null };
	};
	/** Whether a cell (of a structure's frame) has the colonist standing in it: nothing is built round their own legs. */
	const occupied = (cell: Cell, frame: Frame = BASE_FRAME) => {
		if (!building || partOf(building)?.slot !== "fill") return false;
		const mine = cellIn(frame, me.x, me.wet ? -me.depth - 0.1 : FREEBOARD + me.y + 0.02, me.z);
		return cell[0] === mine[0] && cell[2] === mine[2] && cell[1] === mine[1];
	};
	// ── What the builder's parts cost: nothing in Creative; otherwise what they are made of (blocks.ts `COSTS`) ──────────
	/** A part's cost in a style. */
	const partPrice = (id: string, style: number): PartCost => (mode.creative ? FREE : partCost(id, style));
	/** All a part where it stands has cost: itself, and every upgrade a machine has had (machines.ts `spentOn`); for one built before the town's money was cut, only what it was paid in things (migrate.ts `paidBefore`). */
	const spentPrice = (one: Placed): PartCost => (one.before && !mode.creative ? paidBefore(one.id, one.style, one.before, one.tier, partPrice(one.id, one.style)) : spentOn(one.id, one.tier, partPrice(one.id, one.style)));
	// ── Machine marks: a machine looked at is raised a mark where it stands (K), the same cell, the same slot ──────────
	/** The machine looked at that can be raised a mark, built (not only marked for the drones), within an arm's reach. */
	const machineAimed = (): Placed | null => {
		if (me.aboard >= 0 || above) return null;
		const aim = aimBlock();
		const hit = aim.plan ? null : aim.hit;
		return hit && upgrades(hit.id) ? hit : null;
	};
	/** What raising a machine to its next mark costs, priced as its parts are; null at its last mark. */
	const markPrice = (one: Placed): PartCost | null => upgradeCost(one.id, one.tier, partPrice(one.id, one.style));
	/** A machine's next mark, if it has one past the mark it is at. */
	const nextMark = (one: Placed) => (one.tier < marksOf(one.id) ? machineOf(one.id, one.tier + 1) : undefined);
	/** The prompt for the machine looked at: what K raises it to, and for what; or why not yet. */
	const markKeys = (): { key?: string; label: string; act?: Act }[] => {
		const one = machineAimed();
		if (!one) return [];
		const next = nextMark(one);
		const name = partOf(one.id)?.label ?? one.id;
		if (!next) return [{ label: `${name} · ${machineOf(one.id, one.tier)?.label ?? ""}: its last mark` }];
		const cost = markPrice(one);
		return [{ key: "K", label: `Upgrade to ${next.label.split(" · ")[0]}${cost && costText(cost) ? ` · ${costText(cost)}` : ""}`, act: "make" }];
	};
	/** Raises the machine looked at a mark, paid for: a look of its own at once, and what it makes from now. */
	const upgradeAimed = () => {
		const one = machineAimed();
		const cost = one ? markPrice(one) : null;
		if (!one || !cost) return audio.deny();
		const lacking = lackOf(cost);
		if (lacking) {
			ui.news(`Upgrade: short ${lacking}`, "bad");
			return audio.deny();
		}
		if (!kitWorks.mark(one.s, one.at[0], one.at[1], one.at[2], one.slot, one.tier + 1)) return audio.deny();
		payPart(cost);
		// Undo does not reach past an upgrade: what was set down before it is the machine as it now is.
		undone.length = 0;
		lastPut = null;
		hand.play("reach", 0.25);
		audio.plant(middleIn(frameOf(one.s), one.at), madeOf(one.id, one.style));
		ui.news(`${partOf(one.id)?.label ?? ""}: ${machineOf(one.id, one.tier + 1)?.label ?? ""}`, "good");
		dirty = true;
	};
	const costText = (cost: PartCost) => billText(cost.items, climate.id);
	/** What is lacking to pay a cost, said: "" when it can be paid. */
	const lackOf = (cost: PartCost) => (isFree(cost) ? "" : costText(shortOf(cost, have)));
	/** Pays a cost: its items out of the store first, then the bag. */
	const payPart = (cost: PartCost, quiet = false) => {
		if (isFree(cost)) return;
		for (const [id, n] of cost.items) draw(id, n);
		// One part by hand is counted down on its place in the bar; anything more is said over the view.
		if (!quiet) ui.float(`−${costText(cost)}`, size.width / 2, size.height * 0.55);
		dirty = true;
	};
	/** Gives a cost back: its items into the store (the bag may be full). */
	const refundPart = (cost: PartCost) => {
		if (isFree(cost)) return;
		for (const [id, n] of cost.items) body.store.set(id, (body.store.get(id) ?? 0) + n);
		ui.float(`+${costText(cost)}`, size.width / 2, size.height * 0.55, "good");
		dirty = true;
	};
	/** A part as it would be set down: what it is, in which style and paint, turned how (a quarter turn each), solid or walked through. */
	interface PartSpec {
		id: PartId;
		style: number;
		colour: number;
		turn: number;
		pass: boolean;
	}
	/** The part in hand as it would go down now, or null with an empty hand. */
	const partInHand = (turn = turnNow()): PartSpec | null => (building ? { id: building, style: making.style, colour: making.colour, turn, pass: making.pass } : null);
	/**
	 * Why a part cannot go in a cell, in a word (blocks.ts `REFUSALS` has the words); "" where it can. Any cell there
	 * is may be asked about: in the air, under the water, on the seabed. `free` leaves what it costs out of it.
	 */
	const cellRefused = (at: Cell, part: Pick<PartSpec, "id" | "style" | "turn">, free = false, site: Spot = BASE_SITE): Refusal => {
		if (kitWorks.size() >= 20000) return "full";
		if (!at.every(Number.isInteger) || buried(at, site.frame)) return "buried";
		const slot = slotOf(part.id, part.turn);
		if (!slot || (site.s >= 0 && (kitWorks.at(site.s, at[0], at[1], at[2], slot) || plans.at(site.s, at[0], at[1], at[2], slot)))) return "taken";
		// Structures may stand close, even overlap to look at, but no part goes inside a part of another.
		if (kitWorks.clash(site.s, site.frame, at, slot, GRID)) return "overlap";
		return !free && lackOf(partPrice(part.id, part.style)) ? "short" : "";
	};
	/**
	 * The same for the part in hand, by hand: nothing is built round the builder's own legs; and under the water, where
	 * it is marked for the drones, only where they can build and reach. The mark shows it before any click does.
	 */
	const putRefused = (aim: Aim & { put: Cell }): Refusal => {
		const [at, site] = [aim.put, aim.on ?? BASE_SITE];
		const part = partInHand(aim.turn ?? turnNow(site.frame));
		if (!part) return "nothing";
		// Not a foundation, and nothing to fix it to.
		if (aim.why) return aim.why;
		if (!below && occupied(at, site.frame)) return "standing";
		const why = cellRefused(at, part, false, site);
		if (why && why !== "short") return why;
		return (placedBy(at) === "drones" ? markRefused(at, site.frame) : "") || why;
	};
	/**
	 * The button held with a part in hand: after a moment a part goes down where the hand points, and then another in
	 * each new cell the hand comes to on that level as the view is swept or they walk on, so a row is laid in one press.
	 */
	let laying: { since: number; last: number; cells: Set<string>; level: number | null; yaw: number; pitch: number; x: number; z: number } | null = null;
	const [LAY_AFTER, LAY_EVERY] = [0.22, 0.1];
	const layOn = (aim: Aim | null) => {
		const put = aim?.put ?? null;
		if (!laying || !aim || !put || !building || time - laying.since < LAY_AFTER || time - laying.last < LAY_EVERY) return;
		const key = `${aim.on?.s ?? 0}:${put.join()}`;
		if (laying.cells.has(key) || (laying.level !== null && put[1] !== laying.level)) return;
		// Held still, nothing more is built: the hand has to come to the next cell.
		const moved = Math.abs(follow.yaw() - laying.yaw) + Math.abs(follow.pitch() - laying.pitch) > 0.012 || Math.hypot(me.x - laying.x, me.z - laying.z) > 0.04;
		if ((laying.cells.size > 0 && !moved) || putRefused({ ...aim, put })) return;
		const had = kitWorks.size() + plans.size();
		placeBlock();
		if (kitWorks.size() + plans.size() === had) return;
		laying.cells.add(key);
		Object.assign(laying, { last: time, level: laying.level ?? put[1], yaw: follow.yaw(), pitch: follow.pitch(), x: me.x, z: me.z });
	};
	/**
	 * Sets a part down in a cell: any cell, whoever is doing it (the hand, or a builder drone under the water). It is
	 * paid for unless `free`, settles with a pop and sounds of what it is made of. Set down by `hand` it can be undone
	 * and a fill goes on from it; a drone's is neither. Says why not (`cellRefused`), or "" when it is down.
	 */
	const putPart = (at: Cell, part: PartSpec, free = false, hand = true, site: Spot = BASE_SITE): Refusal => {
		const why = cellRefused(at, part, free, site);
		if (why) return why;
		// A foundation with nothing to fix to begins a structure of its own here.
		const s = begin(site);
		if (!kitWorks.put(s, at[0], at[1], at[2], part.id, part.turn, part.colour, worldClock(), part.style, part.pass)) return "taken";
		if (!free) payPart(partPrice(part.id, part.style), true);
		const slot = slotOf(part.id, part.turn);
		const one = slot ? kitWorks.at(s, at[0], at[1], at[2], slot) : null;
		if (hand) lastPut = one;
		if (one) {
			if (hand) remember({ put: [one], took: [] });
			settlePart(one);
		}
		partBuiltAt = time;
		// The first of each kind of part is marked with Renown, as the town's first of each build was.
		raised(part.id);
		audio.plant(middleIn(frameOf(s), at), madeOf(part.id, part.style));
		dirty = true;
		return "";
	};
	const placeBlock = () => {
		const aim = building ? aimBlock() : null;
		const [at, site] = [aim?.put ?? null, aim?.on ?? BASE_SITE];
		const part = partInHand(aim?.turn ?? turnNow(site.frame));
		if (!part || !at || !aim) return audio.deny();
		// Above the water it goes down at once; under it, it is marked for the drones to build.
		const why = putRefused({ ...aim, put: at }) || (placedBy(at) === "drones" ? markPart(at, part, site) : putPart(at, part, false, true, site));
		if (!why) return hand.play("reach", 0.25);
		// Short of what it is made of: said once in words too, since a red mark alone does not say of what.
		if (why === "short") ui.news(`${partOf(part.id)?.label ?? ""}: short ${lackOf(partPrice(part.id, part.style))}`, "bad");
		// Where the drones cannot build or cannot get to, or nothing to fix it to: said, since the mark's sign does not say which.
		else if (why === "room" || why === "far" || why === "drones" || why === "loose" || why === "overlap") ui.news(REFUSALS[why], "bad");
		audio.deny();
	};
	/**
	 * A part just set down settles: a copy of it a little too big, drawn over it for a moment, shrinking onto it with
	 * a small bounce. One mesh, used again for each.
	 */
	const SETTLE = 0.2;
	const settling = { mesh: null as THREE.Mesh | null, key: "", since: -1, at: null as Placed | null };
	const settlePart = (one: Placed) => {
		const key = `${one.id}:${one.style}:${one.colour}`;
		if (settling.key !== key) {
			const merged = partShape(one.id, one.style, paintOf(one));
			if (!merged) return;
			settling.mesh?.geometry.dispose();
			if (settling.mesh) settling.mesh.geometry = merged;
			else settling.mesh = scene.adopt(new THREE.Mesh(merged, scene.shader(STILL, FRAGMENT)));
			settling.key = key;
		}
		Object.assign(settling, { since: time, at: one });
	};
	const settleStep = () => {
		const { mesh, at } = settling;
		if (!mesh) return;
		const through = at ? (time - settling.since) / SETTLE : 1;
		mesh.visible = at !== null && through >= 0 && through < 1 && !keepStill?.();
		if (!mesh.visible || !at) return;
		const frame = frameOf(at.s);
		const [c, foot] = [middleIn(frame, at.at), GRID_Y + at.at[1] * RISE];
		// A little too big at first, a little too small on the way, then its own size: a pop, over in a fifth of a second.
		const size = 1 + 0.16 * Math.cos(through * Math.PI * 1.5) * (1 - through);
		mesh.position.set(c.x, foot + blockLift(c.x, c.z, foot) + (RISE / 2) * (1 - size), c.z);
		mesh.rotation.y = frame.yaw + (at.turn * Math.PI) / 2;
		mesh.scale.setScalar(size);
	};
	const digBlock = () => {
		const aim = building || barShown() ? aimBlock() : null;
		const hit = aim?.hit ?? null;
		if (hit && aim?.plan) {
			// Only marked: the mark is taken away, and what was held for it comes back whole.
			const job = rovFleet.jobAt(hit.at, hit.slot, "put", hit.s);
			if (!job || !plans.take(hit.s, hit.at[0], hit.at[1], hit.at[2], hit.slot)) return audio.deny();
			rovFleet.cancel(job.id);
			refundPart(job.cost);
			hand.play("pull", 0.25);
			audio.castOff();
			dirty = true;
			return;
		}
		if (hit && placedBy(hit.at) === "drones") {
			// Under the water it is a drone that takes it out: marked to come away, or the mark taken off again.
			const job = rovFleet.jobAt(hit.at, hit.slot, "take", hit.s);
			if (job) rovFleet.cancel(job.id);
			else rovFleet.mark("take", hit.at, hit.slot, { id: hit.id, turn: hit.turn, colour: hit.colour, style: hit.style, pass: hit.pass }, FREE, hit.s, middleIn(frameOf(hit.s), hit.at));
			ui.news(job ? "It stays" : "Marked to come away: a drone takes it out", "good");
			hand.play("pull", 0.25);
			audio.castOff();
			dirty = true;
			return;
		}
		if (!hit || !kitWorks.take(hit.s, hit.at[0], hit.at[1], hit.at[2], hit.slot)) return audio.deny();
		refundPart(backOf(spentPrice(hit)));
		remember({ put: [], took: [hit] });
		partBuiltAt = time;
		hand.play("pull", 0.25);
		audio.castOff();
		dirty = true;
	};
	/**
	 * Fills from the last part set down to where the hand points with the part in hand, turned and painted the same:
	 * a row of wall or rail along one line, or a floor, a block of pontoons or anything that fills a cell over the whole
	 * box between the two. No more than 600 at a time.
	 */
	const fillBlock = () => {
		const aim = building ? aimBlock() : null;
		const from = lastPut;
		if (!building || !aim?.put || !from || from.id !== building) return audio.deny();
		// Within the structure the last part is in: the cell of its grid the hand points into, whatever the aim snapped to.
		const [s, frame] = [from.s, frameOf(from.s)];
		const at: Cell = (aim.on?.s ?? 0) === s || !aim.p ? aim.put : [cellIn(frame, aim.p.x, aim.p.y, aim.p.z)[0], aim.put[1], cellIn(frame, aim.p.x, aim.p.y, aim.p.z)[2]];
		const edge = partOf(building)?.slot === "edge";
		const [x0, x1, y0, y1, z0, z1] = [Math.min(from.at[0], at[0]), Math.max(from.at[0], at[0]), Math.min(from.at[1], at[1]), Math.max(from.at[1], at[1]), Math.min(from.at[2], at[2]), Math.max(from.at[2], at[2])];
		const run = edge && (from.turn % 2 === 0 ? z0 === z1 : x0 === x1);
		if (edge && !run) return audio.deny();
		if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 600) return audio.deny();
		const put: Placed[] = [];
		/** Those of them under the water: marked for the drones, not built. */
		const marks: Placed[] = [];
		for (let x = x0; x <= x1; x++)
			for (let y = y0; y <= y1; y++)
				for (let z = z0; z <= z1; z++) {
					if (kitWorks.size() + plans.size() >= 20000) break;
					// Not inside another structure's parts.
					if (kitWorks.clash(s, frame, [x, y, z], from.slot, GRID)) continue;
					if (placedBy([x, y, z]) === "drones") {
						if (markRefused([x, y, z], frame) || kitWorks.at(s, x, y, z, from.slot) || !plans.put(s, x, y, z, building, from.turn, from.colour, 0, from.style, from.pass)) continue;
						const one = plans.at(s, x, y, z, from.slot);
						if (one) marks.push(one);
						continue;
					}
					if (!kitWorks.put(s, x, y, z, building, from.turn, from.colour, worldClock(), from.style, from.pass)) continue;
					const one = kitWorks.at(s, x, y, z, from.slot);
					if (one) put.push(one);
				}
		if (!put.length && !marks.length) return audio.deny();
		// The whole fill is paid for, or none of it is built: short, it is all taken up again, and how many could be is said.
		const each = partPrice(building, from.style);
		const lacking = lackOf(sumCosts([each], put.length + marks.length));
		if (lacking) {
			for (const one of put) kitWorks.take(one.s, one.at[0], one.at[1], one.at[2], one.slot);
			for (const one of marks) plans.take(one.s, one.at[0], one.at[1], one.at[2], one.slot);
			const can = howMany(each, have);
			ui.news(`Fill of ${put.length + marks.length}: short ${lacking} · enough for ${can}`, "bad");
			return audio.deny();
		}
		payPart(sumCosts([each], put.length + marks.length));
		for (const one of marks) rovFleet.mark("put", one.at, one.slot, { id: one.id, turn: one.turn, colour: one.colour, style: one.style, pass: one.pass }, each, s, middleIn(frame, one.at));
		remember({ put, took: [] });
		lastPut = put[put.length - 1] ?? marks[marks.length - 1] ?? lastPut;
		hand.play("reach", 0.25);
		audio.plant();
		ui.news(`${put.length + marks.length} ${partOf(building)?.label.toLowerCase() ?? "parts"}${marks.length ? ` · ${marks.length} marked for the drones` : ""}`, "good");
		dirty = true;
	};
	/** Takes back the last thing done: what was set down comes away, what was taken away goes back. */
	const undoBlock = () => {
		const step = undone.pop();
		if (!step) return audio.deny();
		// Exactly as it was: what was set down is paid back in full, and what was taken away is paid for again at what it gave back.
		const owed = sumCosts(step.took.map((one) => backOf(spentPrice(one))));
		const lacking = lackOf(owed);
		if (lacking) {
			undone.push(step);
			ui.news(`Undo: short ${lacking}`, "bad");
			return audio.deny();
		}
		refundPart(sumCosts(step.put.filter((one) => kitWorks.take(one.s, one.at[0], one.at[1], one.at[2], one.slot)).map((one) => partPrice(one.id, one.style))));
		payPart(sumCosts(step.took.filter((one) => restore(one)).map((one) => backOf(spentPrice(one)))));
		lastPut = null;
		audio.castOff();
		dirty = true;
	};
	/** Takes in hand the part looked at, in its style, paint and turn, solid or not as it is. */
	const copyBlock = () => {
		const hit = barShown() ? aimBlock().hit : null;
		if (!hit) return audio.deny();
		// Into the bar: the place that already holds exactly this, else the place chosen (the first empty one with an empty hand).
		const want = { id: hit.id, style: hit.style, colour: hit.colour };
		const at = barPlaceFor(bar, barAt, want);
		barPut(at, want);
		barChoose(at);
		Object.assign(making, { pass: hit.pass, turn: (((hit.turn - facing(frameOf(hit.s)) - (hit.id === "roof" ? 2 : 0)) % 4) + 4) % 4 });
		audio.plant();
	};
	/** Whether the bar is out: for a colonist on their feet or in the water, wherever parts can be built. */
	const barShown = () => freeBuild && me.aboard < 0;
	/** What a place of the bar holds, as the page draws it: how many of it can be paid for (null where parts are free), and what it is short of. */
	const barSeen = (slot: BarSlot | null) => {
		if (!slot) return null;
		const cost = partPrice(slot.id, slot.style);
		const free = mode.creative || isFree(cost);
		const lack = free ? FREE : shortOf(cost, have);
		return { id: slot.id, style: slot.style, colour: slot.colour, n: free ? null : Math.min(999, howMany(cost, have)), lack: lack.items.map(([id]) => id as string) };
	};
	const barView = { key: "", at: -1, slots: [] as ReturnType<typeof barSeen>[] };
	/** What has been built, weighed and counted, in a few lines: for the picker, where there is room to read. */
	const builtSaid = () => {
		const b = kitWorks.buoyancy();
		const s = kitWorks.systems();
		const n1 = (v: number) => (v >= 100 ? Math.round(v).toLocaleString("en") : String(Math.round(v * 10) / 10));
		// The town's units are small for one part: a mussel line is 0.03 food a shift.
		const n2 = (v: number) => (v >= 10 ? n1(v) : String(Math.round(v * 100) / 100));
		const grown = reef.slice(1).reduce((sum, v) => sum + v, 0);
		const tonnes = (v: number) => `${Math.round(Math.abs(v)).toLocaleString("en")} t`;
		const lines = [
			...(b.count ? [`${b.count} parts${b.rooms ? ` · ${Math.round(b.rooms * 6.75)} m³ of room` : ""} · weigh ${tonnes(b.mass)} · sea lifts ${tonnes(b.lift)} · ${b.spare >= 0 ? "floats, spare" : "sinks, short"} ${tonnes(b.spare)}${b.lift > 0 ? (b.steady ? " · steady" : " · top-heavy") : ""}`] : []),
			...(s.beds ? [`Bunks for ${s.beds}`] : []),
			...(s.made || s.used || s.water || s.food || s.idle.length ? [`Power ${n1(s.made)} kWh a day, ${n1(s.used)} used · water ${n1(s.water)} m³ · food ${n1(s.food)} kg · keeps ${s.keeps} ${s.keeps === 1 ? "person" : "people"}${s.keeps < 1000 ? `, short of ${s.short}` : ""}${s.idle.length ? ` · idle: ${s.idle.join(", ").toLowerCase()}` : ""}`] : []),
			// What of it goes to the town, in the town's own units a shift (economy.ts `kitSupply`): as its power, food and water readouts count it.
			...(flow.powerBy.parts || flow.powerTo.parts || flow.foodBy.parts || flow.waterBy.parts || s.beds ? [`To the town a shift: power +${n2(flow.powerBy.parts)}${flow.powerTo.parts ? `, uses ${n2(flow.powerTo.parts)}` : ""} · food +${n2(flow.foodBy.parts)}${flow.waterBy.parts ? ` · water +${n2(flow.waterBy.parts)}` : ""}${s.beds ? ` · beds ${s.beds}` : ""}`] : []),
			...(grown ? [`Grown over: ${grown} parts${reef[3] ? ` · ${reef[3]} with ${WARM ? "coral" : "kelp"}` : ""}`] : []),
			// The builder drones: under the water a click marks a part, and they build it.
			`${fleetLine()} · under the water a click marks, and they build`,
		];
		return { lines, figures: { parts: b.count, spare: Math.round(b.spare), afloat: b.spare >= 0, steady: b.lift > 0 && b.steady, made: n1(s.made), used: n1(s.used), water: n1(s.water), food: n1(s.food), keeps: s.keeps, beds: s.beds } };
	};
	/** What the colonist would stand on at a point, as a height over the planks of the decks: the top of a module they are on or can step up to. Null where there is nothing under them, or something in the way. */
	const standAt = (x: number, z: number): number | null => {
		const under = kitWorks.size() ? kitWorks.underfoot(x, z, FREEBOARD + me.y, GRID) : { top: null, blocked: false };
		if (under.blocked) return null;
		return under.top === null ? null : under.top - FREEBOARD;
	};
	// ── What the kit adds up to, for the tiers and the favours (tiers.ts) ─────────────────────────────────────────────────
	let tallyAt = -1;
	let tally = kitTally();
	kitTally = () => {
		if (kitWorks.stamp() === tallyAt) return tally;
		tallyAt = kitWorks.stamp();
		// Every structure's parts: each in its own grid, so a cell is told apart by the structure it is in.
		const all = kitWorks.all();
		const counts = new Map<string, number>();
		// What stands in a room shut in from the sea, by kind: a favour can ask for a table in one.
		const dry = new Map<string, number>();
		let below = 0;
		const surfaces: { x: number; z: number; top: number }[] = [];
		for (const one of all) {
			counts.set(one.id, (counts.get(one.id) ?? 0) + 1);
			const [x, y, z] = one.at;
			const part = partOf(one.id);
			// A floor is walked on at the foot of its cell, a pontoon on the top of its own.
			if (part?.walk === "stand" && !one.pass) surfaces.push({ x: x + one.s * 1e6, z, top: GRID_Y + (part.slot === "floor" ? y : y + 1) * RISE });
			const foot = GRID_Y + y * RISE;
			const shut = kitWorks.get(one.s)?.blocks.dry(x, y, z) ?? false;
			if (shut) dry.set(one.id, (dry.get(one.id) ?? 0) + 1);
			if (foot < 0 && shut) below = Math.max(below, Math.ceil(-foot / RISE - 1e-6));
		}
		const machines = all.filter((one) => isMachine(one.id)).length;
		const lift = kitWorks.buoyancy();
		const afloat = lift.count > 0 && lift.spare >= 0 && lift.steady;
		tally = { cells: cellsOf(surfaces), machines, afloat, below, counts, dry };
		return tally;
	};
	/**
	 * Where each part of a kind that is built stands, in the town's frame: the middle of its cell across the water (an
	 * edge part's, the middle of its edge) and the foot of its cell. Found again only when something is built or taken.
	 */
	type PartSpot = { x: number; y: number; z: number; one: Placed };
	let spotsAt = -1;
	let spotsNow = new Map<string, PartSpot[]>();
	const partSpots = (id: string): readonly PartSpot[] => {
		if (spotsAt !== kitWorks.stamp()) {
			spotsAt = kitWorks.stamp();
			spotsNow = new Map();
			for (const one of kitWorks.all()) {
				const f = frameOf(one.s);
				const [ex, ez] = one.slot[0] === "e" ? (EDGES[Number(one.slot[1])] ?? EDGES[0]) : [0, 0];
				const w = toWorld(f, (one.at[0] + 0.5 + ex * 0.5) * B, (one.at[2] + 0.5 + ez * 0.5) * B);
				const list = spotsNow.get(one.id) ?? [];
				list.push({ x: w.x, y: GRID_Y + one.at[1] * RISE, z: w.z, one });
				spotsNow.set(one.id, list);
			}
		}
		return spotsNow.get(id) ?? [];
	};
	/** The part of a kind nearest a point across the water, within `reach`, and how far off it is; null if none is. */
	const nearestPart = (id: string, x: number, z: number, reach = Infinity): (PartSpot & { d: number }) | null => {
		let best: (PartSpot & { d: number }) | null = null;
		for (const spot of partSpots(id)) {
			const d = Math.hypot(spot.x - x, spot.z - z);
			if (d <= reach && (!best || d < best.d)) best = { ...spot, d };
		}
		return best;
	};
	/** For tests: where the part of a kind nearest the starter raft's middle stands, or the middle itself. */
	const placeOf = (id: string) => {
		const home = homeSpot();
		const spot = nearestPart(id, home.x, home.z);
		return spot ? { x: spot.x, z: spot.z } : { x: home.x, z: home.z };
	};
	/** Whether a part has open sky over it: nothing over it in its column but rails and the like. */
	const openSky = (one: Placed) => {
		const blocks = kitWorks.get(one.s)?.blocks;
		if (!blocks) return false;
		return !blocks.stack(one.at[0], one.at[2]).some((y) => y > one.at[1] && (blocks.at(one.at[0], y, one.at[2], "f") || blocks.at(one.at[0], y, one.at[2], "c")));
	};
	/** A radio mast at work: under open sky, with the power it asks for. */
	const mastUp = () => partSpots("mast").some((spot) => openSky(spot.one) && spot.y >= 0);
	/** A beacon lit over the base: two storeys up or more over the water, under open sky. */
	beaconLit = () => partSpots("beacon").some((spot) => spot.y >= 2 * RISE && openSky(spot.one));
	/** What a wave can wash off the decks: what stands in the open and is not built in. */
	const WASHED: ReadonlySet<string> = new Set(["planter", "solar", "wind", "lamp", "awning", "table", "bed", "stall", "desk", "post"]);
	/** Of what stands exposed on the decks, the share a wave washes off: less with warning, half that with a beacon. */
	const WASH_SHARE = 0.15;
	const MAST_SAVES = 0.4;
	/**
	 * The wave from bearing `from` reaches the decks: of what can be washed off that stands under open sky above the
	 * water, the parts nearest the way it comes are taken, `WASH_SHARE` of them (less for the mast, half for the beacon,
	 * economy.ts `BEACON_WAVE`). Returns what was taken, by id.
	 */
	const washed = (from: number): string[] => {
		if (mode.creative) return [];
		const exposed = kitWorks.all().filter((one) => WASHED.has(one.id) && GRID_Y + one.at[1] * RISE >= 0 && openSky(one) && !(kitWorks.get(one.s)?.blocks.dry(one.at[0], one.at[1], one.at[2]) ?? false));
		const share = WASH_SHARE * (mastUp() ? 1 - MAST_SAVES : 1) * (beaconLit() ? BEACON_WAVE : 1);
		const want = exposed.length * share;
		const n = Math.min(exposed.length, Math.floor(want) + (Math.random() < want - Math.floor(want) ? 1 : 0));
		if (n <= 0) return [];
		const [dx, dz] = [Math.cos(from), Math.sin(from)];
		const toward = (one: Placed) => {
			const m = middleIn(frameOf(one.s), one.at);
			return m.x * dx + m.z * dz;
		};
		const taken = exposed.sort((a, b) => toward(b) - toward(a)).slice(0, n);
		for (const one of taken) kitWorks.take(one.s, one.at[0], one.at[1], one.at[2], one.slot);
		return taken.map((one) => one.id);
	};
	/**
	 * Fish pens, dredges and planters fill a shift at a time, each into its own net, hopper or bed, to be collected: a pen
	 * with fish from the water it is in, a dredge with ore off the seabed (with the power it asks for), a planter with
	 * fruit, under open sky. Each holds so much and no more. From a Hamlet, a drone dock's drones bring in what waits
	 * within their reach of it, into the store.
	 */
	const HOPPER = { pen: { item: "fish" as ItemId, day: 2, most: 8 }, dredge: { item: "ore" as ItemId, day: 3, most: 12 }, planter: { item: "fruit" as ItemId, day: 1, most: 4 } } as const;
	const HOPPER_IDS = ["pen", "dredge", "planter"] as const;
	const hopperKey = (one: Placed) => `${one.s}:${one.at.join(",")}`;
	/** Whether a pen or a dredge is where it works, wholly under the water; a planter, under open sky. */
	const hopperWorks = (one: Placed) => (one.id === "planter" ? openSky(one) : GRID_Y + (one.at[1] + 1) * RISE <= 0.12 && GRID_Y + one.at[1] * RISE < 0);
	const fillHoppers = () => {
		const live = new Set<string>();
		for (const id of HOPPER_IDS) {
			const spec = HOPPER[id];
			for (const { one } of partSpots(id)) {
				const key = hopperKey(one);
				live.add(key);
				if (!hopperWorks(one)) continue;
				const pace = (id === "dredge" ? Math.min(1, flow.powered) : 1) * markWorth(one);
				hoppers.set(key, Math.min(spec.most, (hoppers.get(key) ?? 0) + (spec.day * pace * SHIFT) / DAY_SECONDS));
			}
		}
		// What was in a pen or a hopper taken away goes with it.
		for (const key of [...hoppers.keys()]) if (!live.has(key)) hoppers.delete(key);
		// The drones bring in what is waiting near a dock they live in.
		const reach = 3.2;
		for (const id of HOPPER_IDS) {
			for (const spot of partSpots(id)) {
				const key = hopperKey(spot.one);
				const n = Math.floor(hoppers.get(key) ?? 0);
				if (n < 1) continue;
				const dock = partSpots("dock").find((d) => Math.hypot(d.x - spot.x, d.z - spot.z) < reach * markReach(d.one));
				if (!dock) continue;
				body.store.set(HOPPER[id].item, (body.store.get(HOPPER[id].item) ?? 0) + n);
				hoppers.set(key, (hoppers.get(key) ?? 0) - n);
			}
		}
	};
	/** The pen or the dredge the colonist is over or beside, and what waits in it. */
	const hopperHere = () => {
		if (me.aboard >= 0 || me.move || me.ashore) return null;
		for (const id of HOPPER_IDS) {
			const spot = nearestPart(id, me.x, me.z, 0.32);
			if (spot) return { id, spot, n: Math.floor(hoppers.get(hopperKey(spot.one)) ?? 0) };
		}
		return null;
	};
	/** What a part's mark makes against its Mk I, and how far it reaches against Mk I's (machines.ts). */
	const markWorth = (one: Placed) => machineOf(one.id, one.tier)?.worth ?? 1;
	const markReach = (one: Placed) => machineOf(one.id, one.tier)?.reach ?? 1;
	/** What collecting from each is called, what it is while it fills, what is said when it is empty and when it is collected. */
	const HOPPER_WORDS = {
		pen: { take: "Haul the pen", filling: "Fish pen: filling", empty: "Nothing in the pen yet: it fills over the day", took: "Hauled the pen" },
		dredge: { take: "Empty the hopper", filling: "Dredge: filling", empty: "The hopper is empty: it fills over the day", took: "Emptied the hopper" },
		planter: { take: "Pick the planter", filling: "Planter: ripening", empty: "Nothing ripe yet: it fills over the day", took: "Picked the planter" },
	} as const;
	/** The line for a pen, a dredge or a planter the colonist is at. */
	const hopperKeys = (): { key?: string; label: string; act?: Act }[] => {
		const at = hopperHere();
		if (!at) return [];
		const what = itemName(HOPPER[at.id].item, at.n).toLowerCase();
		const words = HOPPER_WORDS[at.id];
		return [at.n >= 1 ? { key: "F", label: `${words.take}: ${at.n} ${what}`, act: "fish" } : { label: words.filling }];
	};
	/** F at a pen, a dredge or a planter: what waits in it into the bag, and the store for what does not fit. */
	const haulHopper = () => {
		const at = hopperHere();
		if (!at) return false;
		const spec = HOPPER[at.id];
		if (at.n < 1) {
			audio.deny();
			ui.news(HOPPER_WORDS[at.id].empty, "bad");
			return true;
		}
		const got = put(spec.item, at.n);
		if (got < at.n) body.store.set(spec.item, (body.store.get(spec.item) ?? 0) + at.n - got);
		hoppers.set(hopperKey(at.spot.one), (hoppers.get(hopperKey(at.spot.one)) ?? 0) - at.n);
		hand.play("reach", 0.5);
		audio.choose();
		ui.news(`${HOPPER_WORDS[at.id].took}: ${at.n} ${itemName(spec.item, at.n).toLowerCase()}${got < at.n ? `, ${at.n - got} to the store` : ""}`, "good");
		dirty = true;
		return true;
	};
	/** How near a mooring cleat a boat must lie to be made fast to it: some 10 m, from her middle. */
	const CLEAT_REACH = 0.85;
	/**
	 * The cleat a boat is near enough to berth at, and the berth: where she lies alongside it, her heading along the
	 * deck's edge, and where whoever steps off stands on the deck (the foot of the cleat's cell, a step in from its edge).
	 */
	const cleatBerth = (tug: { x: number; z: number; heading: number }) => {
		const cleat = nearestPart("cleat", tug.x, tug.z, CLEAT_REACH);
		if (!cleat) return null;
		const f = frameOf(cleat.one.s);
		const e = Number(cleat.one.slot[1]);
		const [ex, ez] = EDGES[e] ?? EDGES[0];
		const mid = middleIn(f, cleat.one.at);
		const out = toWorld(f, (cleat.one.at[0] + 0.5 + ex * 1.6) * B, (cleat.one.at[2] + 0.5 + ez * 1.6) * B);
		const [nx, nz] = [out.x - mid.x, out.z - mid.z];
		const n = Math.hypot(nx, nz) || 1;
		// She lies with her side to the edge: her heading along it, whichever way she came in nearer to.
		const along = Math.atan2(nx / n, -nz / n);
		const heading = Math.cos(along - tug.heading) >= 0 ? along : along + Math.PI;
		const beam = 0.09;
		const boat = { x: cleat.x + (nx / n) * beam, z: cleat.z + (nz / n) * beam };
		const deck = { x: mid.x - (nx / n) * B * 0.15, z: mid.z - (nz / n) * B * 0.15, y: cleat.y - FREEBOARD };
		return { cleat, boat, heading, deck, d: cleat.d };
	};
	/** How near a part one must stand to use it: in the next cell to it, a hand's reach past its edge. */
	const PART_REACH = 0.2;
	/** The part of a kind the colonist stands at, on foot on the same storey as it: null if none. */
	const partHere = (id: string) => {
		const feet = FREEBOARD + me.y;
		let best: (PartSpot & { d: number }) | null = null;
		for (const spot of partSpots(id)) {
			const d = Math.hypot(spot.x - me.x, spot.z - me.z);
			if (d <= PART_REACH && Math.abs(spot.y - feet) < RISE * 0.6 && (!best || d < best.d)) best = { ...spot, d };
		}
		return best;
	};

	// ── Rubbish adrift, and taking it out of the sea (trash.ts) ────────────────────────────────────────────────────────
	const trash = createTrash(scene, { seed: VILLAGE_SEED + 77, isLand: (x, z) => scenery.ground(x, z) !== null, taken: world.trash?.taken ?? [] });
	trash.shift(adrift.x, adrift.z);
	const cleaned = { kg: world.trash?.kg ?? 0, pieces: world.trash?.pieces ?? 0, said: 0, since: 0 };
	/** A boat sailed through rubbish, or a swimmer among it, takes it out of the sea: it is gone for good, and the worst of it (lost net) is worth a little as scrap. */
	const cleanUp = () => {
		const tug = tugs[me.aboard];
		const at = tug ?? me;
		trash.roam(at.x + adrift.x, at.z + adrift.z);
		if (!tug && !me.wet) return;
		if (tug && ((tug.depth ?? 0) > 0.2 || (tug.alt ?? 0) > 0)) return;
		const got = trash.sweep(at.x + adrift.x, at.z + adrift.z, tug ? (me.trawl ? 1.1 : 0.55) : 0.3);
		if (!got.length) return;
		const kg = got.reduce((sum, piece) => sum + (RUBBISH.find((one) => one.id === piece.kind)?.kg ?? 0), 0);
		cleaned.kg += kg;
		cleaned.pieces += got.length;
		cleaned.since += got.length;
		life.counted("trash", got.length);
		const nets = got.filter((piece) => piece.kind === "net").length;
		if (nets) body.store.set("scrap", (body.store.get("scrap") ?? 0) + nets);
		audio.water();
		if (nets || time - cleaned.said > 4) {
			cleaned.said = time;
			const weight = cleaned.kg >= 10 ? `${Math.round(cleaned.kg)} kg` : `${cleaned.kg.toFixed(1)} kg`;
			ui.news(nets ? `Ghost net out of the sea · ${cleaned.pieces} pieces, ${weight}` : `Rubbish out of the sea · ${cleaned.pieces} pieces, ${weight}`, "good");
		}
		dirty = true;
	};
	/** Until when the raft's crane has something to lift: a bag stowed or a sale made sets it going for a round. */
	let craneUntil = 0;
	const craneHooks = new Map<string, { hook: ReturnType<typeof models.craneHook>; clock: number; out: number; drop: number; post: { x: number; z: number } }>();
	/** A crane's round, in seconds: down and up at the deck, out along the jib, down and up over the water, back. */
	const CRANE_ROUND = 9;
	const workCranes = (dt: number) => {
		const seen = new Set<string>();
		const busy = boats.length > 0 || time < craneUntil;
		for (const one of kitWorks.all()) {
			if (one.id !== "crane") continue;
			const key = `${one.s}:${one.at.join(",")}`;
			seen.add(key);
			let crane = craneHooks.get(key);
			if (!crane) craneHooks.set(key, (crane = { hook: models.craneHook(0.16), clock: 0, out: 0, drop: 0, post: { x: 0, z: 0 } }));
			// Stopped where it is with nothing to lift; through the round while there is.
			if (busy) crane.clock = (crane.clock + dt) % CRANE_ROUND;
			const t = crane.clock / CRANE_ROUND;
			// Its share of the way out along the jib, and how far the load is let down, at each point of the round.
			const out = t < 0.22 ? 0 : t < 0.45 ? (t - 0.22) / 0.23 : t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
			const dip = (u: number) => Math.sin(Math.min(1, Math.max(0, u)) * Math.PI);
			const drop = t < 0.22 ? dip(t / 0.22) : t >= 0.45 && t < 0.72 ? dip((t - 0.45) / 0.27) : 0;
			const frame = frameOf(one.s);
			const [c, foot] = [middleIn(frame, one.at), GRID_Y + one.at[1] * RISE];
			const yaw = frame.yaw + (one.turn * Math.PI) / 2;
			const [ux, uz] = [Math.sin(yaw), Math.cos(yaw)];
			const along = KIT_CRANE.post + 0.05 + out * (KIT_CRANE.reach - KIT_CRANE.post - 0.07);
			const [x, z] = [c.x + ux * along, c.z + uz * along];
			// The hook's material (models.craneHook) rides the deck swell in its own vertex shader, as the jib does in
			// blockShader: placed here in the still frame, or it takes the swell twice and bobs above and below the jib.
			const jib = foot + KIT_CRANE.height - 0.012;
			// Down to the deck inboard; out over the water, down to the water's face (less the swell the shader adds there).
			const low = out > 0.5 ? raft.heightAt(x, z, 1) - blockLift(x, z, foot) + 0.03 : foot + 0.04;
			const hang = 0.03 + drop * Math.max(0, jib - 0.03 - low - 0.02);
			Object.assign(crane, { out: along - KIT_CRANE.post, drop: hang, post: { x: c.x + ux * KIT_CRANE.post, z: c.z + uz * KIT_CRANE.post } });
			const { carriage, falls, load } = crane.hook;
			for (const mesh of [carriage, falls, load]) {
				mesh.visible = true;
				mesh.rotation.y = yaw + Math.PI / 2;
			}
			carriage.position.set(x, jib, z);
			falls.position.set(x, jib, z);
			falls.scale.y = hang;
			load.position.set(x, jib - hang, z);
		}
		for (const [key, crane] of craneHooks) {
			if (seen.has(key)) continue;
			for (const mesh of [crane.hook.carriage, crane.hook.falls, crane.hook.load]) models.drop(mesh);
			craneHooks.delete(key);
		}
	};
	/** Whether they are on foot on a deck: not in the water, ashore, aboard or in the middle of a climb. */
	const onFoot = () => !me.wet && !me.ashore && me.aboard < 0 && !me.move;
	/** Onto the land or a deck from the water: the feet are there at once, and the eye takes this long to follow, so it is a way gone and not a cut. */
	let passing: { from: { x: number; y: number; z: number }; since: number; lasts: number } | null = null;
	const pass = (lasts = 0.45) => {
		passing = { from: { ...eyeAt }, since: time, lasts };
	};
	/** At a workbench built with the kit. */
	const atBench = () => onFoot() && partHere("workbench") !== null;
	/** At a bed to sleep in: a bunk or a sick-bay cot built with the kit. */
	const bedHere = () => (onFoot() ? (partHere("bunk") ?? partHere("cot")) : null);
	const atBunk = () => bedHere() !== null;
	/** The barge on the seabed, and its cargo round it: six crates only the tug's crane can bring up. */
	const wreck = bodies.piece("wreck");
	wreck.rotation.y = 0.7;
	const crates = [0, 1, 2, 3, 4, 5].map((n) => {
		const [a, r] = [n * 1.05 + 0.4, 1.9 + (n % 3) * 0.7];
		const [wx, wz] = [wreckAt.x + r * Math.cos(a), wreckAt.z + r * Math.sin(a)];
		const mesh = bodies.piece("crate");
		mesh.rotation.y = n * 0.9;
		mesh.visible = !lifted_.has(n);
		return { n, wx, wz, mesh };
	});
	/** What a crate holds. */
	const CRATE: [ItemId, number][] = [["scrap", 5], ["wood", 3]];
	/** Sets the wreck, its crates and the fires where they lie from a town that has drifted. */
	const lay = () => {
		wreck.position.set(wreckAt.x - adrift.x, solid.heightAt(wreckAt.x, wreckAt.z), wreckAt.z - adrift.z);
		for (const crate of crates) crate.mesh.position.set(crate.wx - adrift.x, solid.heightAt(crate.wx, crate.wz), crate.wz - adrift.z);
		const now = clock();
		for (const fire of fires) {
			fire.lit = fire.until > now;
			fire.mesh.position.set(fire.wx - adrift.x, scenery.ground(fire.wx, fire.wz) ?? 0, fire.wz - adrift.z);
			// Burning, it flickers; out, it is a low ring of stones.
			fire.mesh.scale.set(1, fire.lit ? 1 + 0.1 * Math.sin(time * 11 + fire.wx) : 0.3, 1);
		}
	};
	const kindle = (wx: number, wz: number, until: number) => {
		const fire = { wx, wz, until, mesh: bodies.piece("campfire"), lit: true };
		fires.push(fire);
		return fire;
	};
	for (const [wx, wz, until] of save?.fires ?? []) kindle(wx, wz, until);
	/** Every light the Gaunts will not stand in, in the world's metres: the one in the hand, each fire, the tug's bow lamp. */
	/** In a storm the rain beats every flame down: each keeps the Gaunts off a quarter less. */
	const wetLight = () => (weather === "Storm" ? STORM.light : 1);
	const lightsNow = () => {
		const list: { x: number; z: number; r: number }[] = [];
		const keeps = living.keeps(time) * wetLight();
		if (keeps > 0 && me.ashore) list.push({ x: me.x + adrift.x, z: me.z + adrift.z, r: keeps });
		const now = clock();
		for (const fire of fires) if (fire.until > now) list.push({ x: fire.wx, z: fire.wz, r: fireReach(fire.until - now) * wetLight() });
		const own = tugs[0];
		if (own?.placed && living.owned("boatLamp")) list.push({ x: own.x + adrift.x, z: own.z + adrift.z, r: BOW_LAMP.keeps * wetLight() });
		return list;
	};
	/** How near a fire is "by it": to feed it, to stow at it, to be warmed. */
	const BY_FIRE = 0.6;
	/** The burning fire they stand by, if any. */
	const fireNear = (reach = BY_FIRE) => {
		if (!me.ashore) return null;
		const now = clock();
		return fires.find((fire) => fire.until > now && Math.hypot(fire.wx - me.x - adrift.x, fire.wz - me.z - adrift.z) < reach) ?? null;
	};
	const atLocker = () => me.aboard >= 0 && living.owned("locker");
	const atCache = () => living.owned("cache") && fireNear() !== null;
	/** Lays a campfire ashore, or puts a log on the one they stand by. */
	const layFire = () => {
		if (!me.ashore) return audio.deny();
		if (!living.owned("fire")) {
			audio.deny();
			return ui.news("A fire needs a fire ring: learn it at the workbench", "bad");
		}
		const now = clock();
		const wood = body.bag.get("wood") ?? 0;
		const by = fireNear();
		hand.play("reach", 0.5);
		if (by) {
			if (wood < 1) {
				audio.deny();
				return ui.news("No driftwood in the bag", "bad");
			}
			draw("wood", 1, false);
			by.until = Math.min(now + FIRE.most, by.until + FIRE.log);
			audio.flare();
			return ui.news(`A log on the fire: ${Math.round(by.until - now)} s of it`, "good");
		}
		if (wood < FIRE.wood) {
			audio.deny();
			return ui.news(`A fire takes ${FIRE.wood} driftwood in the bag`, "bad");
		}
		const f = gaze();
		const flat = Math.hypot(f.x, f.z) || 1;
		let [wx, wz] = [me.x + adrift.x + (f.x / flat) * 0.3, me.z + adrift.z + (f.z / flat) * 0.3];
		if ((scenery.ground(wx, wz) ?? 0) < 0.08 || scenery.solid(wx, wz)) [wx, wz] = [me.x + adrift.x, me.z + adrift.z];
		draw("wood", FIRE.wood, false);
		// A dead ring near by is lit again; otherwise a new one, and the oldest goes when there are three.
		const dead = fires.find((fire) => Math.hypot(fire.wx - wx, fire.wz - wz) < 0.8);
		if (dead) dead.until = now + FIRE.burns;
		else {
			if (fires.length >= 3) {
				const old = fires.shift();
				if (old) bodies.remove(old.mesh);
			}
			kindle(wx, wz, now + FIRE.burns);
		}
		audio.flare();
		dirty = true;
		ui.news(`The fire is lit: ${FIRE.burns} s. The ${LURKER_NAME}s keep ${shown(FIRE.keeps * wetLight())} m off it. Feed it`, "good");
	};
	/** The hour the bunk can be slept in from, and the hour they wake. */
	const BEDTIME = 0.55;
	const MORNING = 0.03;
	const sleepy = () => cycle >= BEDTIME;
	/** The bed slept in, where they lie till morning. */
	let sleptIn: { x: number; y: number; z: number } | null = null;
	const sleep = () => {
		if (!atBunk()) {
			audio.deny();
			return ui.news("Sleep in a bunk: stand beside one", "bad");
		}
		if (!sleepy()) {
			audio.deny();
			return ui.news("Not tired: the bunk is for the evening and the night", "bad");
		}
		if (telling || calling) return audio.deny();
		sleptIn = bedHere();
		Object.assign(me, { asleep: time, wx: 0, wz: 0 });
		living.light(false);
		audio.dusk();
		ui.fade("Asleep");
		ui.prompt(null);
	};
	/** The night goes by while they sleep: the town works its shifts, the crops grow, hunger comes on at half its pace, and it is morning. */
	const wakeUp = () => {
		const passed = 1 - cycle + MORNING;
		const seconds = secondsBetween(cycle, 1 + MORNING);
		cycle = MORNING;
		day++;
		audio.dawn();
		body.hunger = Math.max(6, body.hunger - passed * FED * 0.5 * living.hunger() * mode.hunger);
		for (let n = 0; n < Math.min(12, Math.floor(seconds / SHIFT)); n++) payday();
		dawn();
		body.breath = kit().breath;
		warmth = 100;
		dirty = true;
		ui.fade(`Day ${day}`);
		ui.news(`Day ${day}: slept through the night`, "good");
		persist();
	};
	/** A blow at a shark. It counts only as the shark comes in, in the moment before it bites, and only when it is looked at. */
	const strike = () => {
		if (!me.wet || me.aboard >= 0 || time < fight.locked) return;
		const tool = living.held();
		const h = creatures.hunt();
		const cue = fight.cue;
		// A moment early is not a miss: the arm is drawn back, and the blow goes in as the moment opens. (The moment
		// opens as the shark starts its run; until it has, a blow that would be on time is early too.)
		const coming = h.mode === "charge" || h.mode === "warn" || h.mode === "reel";
		if (cue && coming && fight.early === null && time >= cue.opens - 0.08 - COUNTER_EARLY && (time < cue.opens - 0.08 || (h.mode !== "charge" && time < cue.closes))) {
			fight.early = time;
			return;
		}
		// One kept too long (the run began later than it looked) is let go, with nothing lost by it.
		if (fight.early !== null && cue && coming && (time < cue.opens - 0.08 || h.mode !== "charge")) return;
		fight.early = null;
		hand.play(tool === "spear" ? "thrust" : "swing", 0.28);
		if (h.mode !== "charge" || !cue || time < cue.opens - 0.08 || time > cue.closes + 0.08) {
			// A blow at nothing: the arm is out of place for a moment, a shorter one than the moment to strike is.
			fight.locked = time + COUNTER_MISS;
			if (h.mode === "charge" || h.mode === "warn" || h.mode === "reel") ui.news(cue && time > cue.closes ? "Too late" : "Too soon: strike when the ring meets the mark", "bad");
			return audio.deny();
		}
		const off = Math.hypot(h.x - me.x, h.y + me.depth, h.z - me.z) || 1;
		const f = gaze();
		const facing = ((h.x - me.x) * f.x + (h.y + me.depth) * f.y + (h.z - me.z) * f.z) / off;
		if (facing < 0.4) {
			fight.locked = time + COUNTER_MISS;
			ui.news("You struck at empty water: face it", "bad");
			return audio.deny();
		}
		// The later in the moment, the nearer it is and the cleaner the blow.
		const clean = (time - cue.opens) / Math.max(0.05, cue.closes - cue.opens) > 0.35;
		const need = tool === "spear" ? 1 : tool === "knife" ? 2 : 3;
		fight.hits += clean || tool === "spear" ? 1 : 0.5;
		fight.cue = null;
		ui.counter?.(null);
		audio.strike(clean, h);
		follow.kick(clean ? 0.5 : 0.3);
		if (clean) hitstop = HITSTOP;
		scene.ripple(h.x, h.z, 0.9);
		if (fight.hits >= need) {
			creatures.parry(true, tool === "spear" ? SHARK.rest * 3 : SHARK.rest);
			hunted = false;
			fight.hits = 0;
			body.taught = true;
			body.escaped++;
			if (tool === "knife") todo.add("turned");
			ui.news(tool === "spear" ? "The spear went in: it will not be back for a while" : "It has had enough: the shark turns away", "good");
		} else {
			creatures.parry(false);
			const left = Math.ceil(need - fight.hits);
			ui.news(`${clean ? "A clean blow" : "A glancing blow"}: it swings wide and comes again · ${left} more`, "good");
		}
	};
	/**
	 * A kraken's arm rearing over the boat: the ring is up for it as it is for a shark, and a blow in its moment turns
	 * the arm. `open` while the moment is.
	 */
	const armCue = { up: false, open: false };
	const armRing = () => {
		const cue = me.aboard >= 0 ? myth.cue() : null;
		if (cue) {
			ui.counter?.({ opens: time + cue.opens, closes: time + cue.closes, now: time });
			const open = cue.opens <= 0 && cue.closes >= 0;
			if (open && !armCue.open) audio.cue();
			Object.assign(armCue, { up: true, open });
		} else if (armCue.up) {
			Object.assign(armCue, { up: false, open: false });
			if (!fight.cue) ui.counter?.(null);
		}
	};
	/** A blow at the arm that is coming down: with whatever is in the hand, or the boathook. */
	const fendArm = () => {
		const got = myth.strike();
		if (got === null) return;
		hand.play(living.held() === "spear" ? "thrust" : "swing", 0.28);
		if (got === "miss") {
			ui.news("Too soon: strike when the ring meets the mark", "bad");
			return audio.deny();
		}
		const hold = myth.hold();
		audio.strike(true, hold ? { x: hold.x, y: 0.4, z: hold.z } : null);
		follow.kick(0.5);
		hitstop = HITSTOP;
	};
	mythSaid = (event) => {
		const hold = myth.hold();
		const left = hold ? Math.max(0, 3 - hold.struck) : 0;
		if (event.id === "kraken") {
			if (event.what === "stir") ui.news("The sea is boiling ahead: something is coming up under her", "bad");
			else if (event.what === "rise") {
				audio.fin(true, hold ? { x: hold.x, y: 0, z: hold.z } : null);
				ui.news("It has her by the keel, and its arms are coming up round her", "bad");
			} else if (event.what === "rear") audio.tell();
			else if (event.what === "hold") {
				follow.kick(0.8);
				ui.news(`An arm is across her · ${hold?.holding ?? 1} on`, "bad");
			} else if (event.what === "struck" && left > 0) ui.news(`The arm lets go and slides under · ${left} more`, "good");
			else if (event.what === "driven") {
				ui.news("The kraken has had enough: it lets her go", "good");
				feat("kraken");
			} else if (event.what === "rolled") {
				const tug = tugs[me.aboard];
				if (tug) capsize(tug);
			} else if (event.what === "escaped") ui.news((hold?.torn ?? 0) > 0.5 ? "She tears free of it" : "Whatever it was is astern, and gone down", "good");
			else if (event.what === "spent") ui.news("The arms slide back under, one after another", "good");
			else if (event.what === "passed") {
				follow.kick(0.25);
				ui.news("Something vast went under you. It looked.");
			}
		} else if (event.id === "serpent") {
			if (event.what === "close") feat("serpent");
			else if (event.what === "sound") ui.news("The coils go under, one after another");
		} else if (event.id === "aspidochelone") {
			if (event.what === "landed") {
				ui.news("The ground here is warm, and it gives a little underfoot");
				feat("aspidochelone");
			} else if (event.what === "shudder") {
				follow.kick(0.35);
				ui.news("The island shudders: get off it", "bad");
			} else if (event.what === "dive") ui.news("The island is going down");
		} else if (event.id === "selkie") {
			if (event.what === "come") ui.news("One of the seals is coming in: keep still");
			else if (event.what === "met") {
				ui.news("It held your eye a long moment, and went under", "good");
				feat("selkie");
			} else if (event.what === "startled") ui.news("The seals are gone, without a ring on the water");
		} else if (event.id === "dutchman") {
			if (event.what === "founder") ui.news("She is going down as she went down then: all standing");
			else if (event.what === "touched") {
				follow.kick(0.2);
				feat("dutchman");
			}
		} else if (event.what === "lit") ui.news("St Elmo's fire on the masthead: the storm is at its height");
	};
	/** Something made at the workbench for the first time: it is counted, and in Survival it is experience. */
	const made = () => {
		todo.add("made");
	};
	/** Makes the first thing the workbench can make just now. */
	const make = () => {
		if (!atBench() && !mode.creative) {
			audio.deny();
			return ui.news("Things are made at a workbench: stand beside one", "bad");
		}
		const next = living.ready()[0];
		if (!next) {
			audio.deny();
			const want = living.tech().nodes.find((n) => n.state === "open");
			return ui.news(want ? `${want.name}: ${want.why}` : "Nothing to make yet", "bad");
		}
		hand.play("swing", 0.5);
		const again = living.owned(next.id);
		if (living.learn(next.id)) {
			audio.plant();
			if (!again) made();
		}
		syncKit();
	};
	/** What the crane could lift from where the tug lies: a crate of the wreck's, or the nearest thing on the bottom or afloat. */
	const CRANE = 4.6;
	/** How far from the hook, across the water, a thing can be and still be hooked. */
	const UNDER_HOOK = 0.9;
	/** Radians either side of the bow the crane may not swing into: the wheelhouse is there. */
	const CRANE_CLEAR = 0.75;
	const craneTarget = () => {
		const tug = tugs[me.aboard];
		if (!tug || !living.owned("boatArm")) return null;
		// Worked by hand, the crane takes what is under its hook; otherwise whatever is nearest within its reach.
		const hook = me.crane ? hookOver() : null;
		if (me.crane && !hook) return null;
		const [wx, wz] = hook ? [hook.x + adrift.x, hook.z + adrift.z] : [tug.x + adrift.x, tug.z + adrift.z];
		if (hook) {
			const crate = crates.find((c) => !lifted_.has(c.n) && Math.hypot(c.wx - wx, c.wz - wz) < UNDER_HOOK);
			if (crate) return { id: -1, crate: crate.n, label: "a crate off the wreck" };
			const find = finds.around(wx, wz, UNDER_HOOK, ["bed", "float"])[0];
			return find ? { id: find.id, crate: -1, label: itemName(find.item, find.gives).toLowerCase() } : null;
		}
		const crate = crates.filter((c) => !lifted_.has(c.n) && Math.hypot(c.wx - wx, c.wz - wz) < CRANE).sort((p, q) => Math.hypot(p.wx - wx, p.wz - wz) - Math.hypot(q.wx - wx, q.wz - wz))[0];
		if (crate) return { id: -1, crate: crate.n, label: "a crate off the wreck" };
		const find = finds.around(wx, wz, CRANE, ["bed", "float"])[0];
		return find ? { id: find.id, crate: -1, label: itemName(find.item, find.gives).toLowerCase() } : null;
	};
	/** The tug's fittings, each a model that rides with the hull. Made when first owned. */
	const fitted = new Map<string, THREE.Object3D>();
	/** Fish the trawl has taken since it was shot. */
	let trawled = 0;
	const FITTINGS: Record<string, readonly [number, number, number]> = { boatArm: [-0.2, 0.158, 0.1], boatNet: [-0.52, 0.128, 0], boatLamp: [0.5, 0.188, 0] };
	/**
	 * The helm of the boat the colonist is in, as it is drawn: the eye, where the body sits or stands, and where each hand
	 * holds the wheel, tiller, bars, stick or yoke, which turns with the helm. Each is a point of the hull's own model, so
	 * the eye is where a person would be and the fists stay on the control however hard it is put over.
	 */
	const helmState = { turn: 0, side: 1, swing: 0, pull: 0 };
	/** How high the shader lifts a point of the hull off its matrix: the swell under it (a sub under water feels less of it). */
	const swellOn = (tug: (typeof tugs)[number], x: number, z: number) => raft.heightAt(x, z, 1) * (me.vessel === "sub" ? subRide(tug.depth ?? 0, calm) : (tug.ridden ?? 1));
	const helmNow = (tug: (typeof tugs)[number]) => {
		const at = tug.boat.helm(helmState.swing);
		if (!at) return null;
		for (const v of [at.eye, at.body?.at, at.right?.at, at.left?.at]) if (v) v.y += swellOn(tug, v.x, v.z);
		return at;
	};
	/** Each frame: the helm put over as the rudder is, smoothly, and a dinghy's helm sitting out on the side away from the sail. */
	const steerHelm = (tug: (typeof tugs)[number], dt: number) => {
		const [ix] = me.held ? [me.held.ix] : [me.ix];
		helmState.turn += ((me.crane ? 0 : Math.max(-1, Math.min(1, ix))) - helmState.turn) * Math.min(1, dt * 7);
		// The boom out to starboard puts the helm on the port side, and the other way about; it crosses as she goes about,
		// once the boom is well over, not while the sail only flaps head to wind.
		if (Math.abs(me.boom) > 0.3) helmState.side = me.boom > 0 ? -1 : 1;
		helmState.swing += (helmState.side - helmState.swing) * Math.min(1, dt * 2.5);
		// A seaplane's yoke comes back as she is put to climb, and goes forward to dive.
		helmState.pull += ((airborne(me.vessel) && !me.crane ? me.up : 0) - helmState.pull) * Math.min(1, dt * 7);
		tug.boat.steer(helmState.turn, helmState.side, helmState.pull);
	};
	/**
	 * How the view at a helm leans with the boat: her heel and pitch and the slope of the swell under her, eased in and
	 * taken at half, so the horizon tips as she rolls without turning the stomach. Level away from a helm.
	 */
	const eyeTilt = new THREE.Quaternion();
	const tilting = { want: new THREE.Quaternion(), yaw: new THREE.Quaternion(), swell: new THREE.Quaternion(), level: new THREE.Quaternion(), euler: new THREE.Euler(0, 0, 0, "YXZ"), normal: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };
	const leanEye = (tug: (typeof tugs)[number] | null, dt: number) => {
		const { want, yaw, swell, level, euler, normal, up } = tilting;
		want.identity();
		if (tug?.att && (tug.alt ?? 0) > 0 && !flightOf(me.vessel).ground && VESSELS[me.vessel].flies) {
			// Flying free the view is hers entirely: looped, it goes over with her; rolled, it rolls. Her yaw is the view's
			// own, so only what is left of her attitude without it tilts the view, at once.
			want.copy(tug.att).multiply(yaw.setFromAxisAngle(up, -tug.heading).invert());
			eyeTilt.copy(want);
			return;
		}
		if (tug) {
			tug.boat.attitude(want);
			euler.setFromQuaternion(want, "YXZ");
			want.multiply(yaw.setFromAxisAngle(up, euler.y).invert());
			const e = 0.05;
			const slope = (dx: number, dz: number) => (swellOn(tug, tug.x + dx, tug.z + dz) - swellOn(tug, tug.x - dx, tug.z - dz)) / (2 * e);
			normal.set(-slope(e, 0), 1, -slope(0, e)).normalize();
			want.premultiply(swell.setFromUnitVectors(up, normal));
			want.slerpQuaternions(level, want.clone(), 0.5);
		}
		eyeTilt.slerp(want, 1 - Math.exp(-6 * dt));
	};
	const toView = (v: THREE.Vector3) => bodies.toView(v.clone()).toArray();
	const viewGrip = (grip: { at: THREE.Vector3; along: THREE.Vector3 } | null) => {
		if (!grip) return null;
		const at = toView(grip.at);
		const tip = toView(grip.at.clone().add(grip.along.clone().multiplyScalar(0.01)));
		return { at, along: [(tip[0] - at[0]) / 0.01, (tip[1] - at[1]) / 0.01, (tip[2] - at[2]) / 0.01] as [number, number, number] };
	};
	/** For tests: where the fists are drawn against where the control is held, in the view's frame. */
	let gripsSeen: { right: number | null; left: number | null; turn: number; at: number[]; figure: boolean } = { right: null, left: null, turn: 0, at: [], figure: false };
	/** The left hand, once it has been wanted. */
	let lefty: ReturnType<typeof bodies.hand> | null = null;
	/** The crane, posed as it is worked: stowed, swung and reached out by hand, the wire paid down to what it lifts. */
	let crane: ReturnType<typeof bodies.arm> | null = null;
	const cranePose = { slew: STOWED.slew, lift: STOWED.lift, knuckle: STOWED.knuckle, drop: 0, extend: 1 };
	/** A ring on the water under the hook: white, and gold when something is in reach of it. */
	let hookRing: { plain: THREE.Mesh; lit: THREE.Mesh } | null = null;
	const ringOf = (tint: [number, number, number]) => {
		// It lies on the water as the water lies there, tilted with it.
		const ring = scene.adopt(new THREE.Mesh(painted(new THREE.TorusGeometry(1, 0.028, 4, 48).rotateX(Math.PI / 2), tint), scene.shader(vertex(1, 1), FRAGMENT)));
		ring.name = "ring";
		ring.frustumCulled = false;
		ring.visible = false;
		return ring;
	};
	const hookWorld = new THREE.Vector3();
	/** Where the hook hangs over the water now, in the town's frame; null with no crane fitted. */
	const hookOver = () => {
		if (!crane?.group.visible) return null;
		crane.group.updateMatrixWorld(true);
		return crane.group.localToWorld(crane.hookAt(hookWorld));
	};
	/** Where something on the crane's hook is, `up` of the way from `from` on the bottom to the surface over it, wherever the surface is just then. */
	const risen = (from: number, up: number, x: number, z: number) => from * (1 - up) + up * raft.heightAt(x, z, 1);
	const fitOut = () => {
		const own = tugs[0];
		if (living.owned("boatArm") && me.vessel === "tug") {
			crane ??= bodies.arm();
			crane.group.visible = own?.placed ?? false;
			if (own) {
				const [ox, oy, oz] = FITTINGS.boatArm as readonly [number, number, number];
				const [c, s] = [Math.cos(own.heading), Math.sin(own.heading)];
				crane.group.position.set(own.x + c * ox - s * oz, oy - 0.06, own.z + s * ox + c * oz);
				crane.group.rotation.y = -own.heading;
				crane.group.scale.setScalar(2.2);
				// Out and working when it is taken in hand, the boom unfolding and then the jib running out; folded away when not.
				const unfold = me.crane ? Math.min(1, me.crane.reach) : 0;
				const want = me.crane ? { slew: me.crane.slew, lift: 0.95 - 0.75 * unfold, knuckle: -1.75 + 1.55 * unfold, extend: 1 + 1.6 * Math.max(0, me.crane.reach - 1) } : { ...STOWED, extend: 1 };
				const k = Math.min(1, 0.1);
				cranePose.slew += (want.slew - cranePose.slew) * k;
				cranePose.lift += (want.lift - cranePose.lift) * k;
				cranePose.knuckle += (want.knuckle - cranePose.knuckle) * k;
				cranePose.extend += (want.extend - cranePose.extend) * k;
				// The wire goes down to what is on the hook, and comes up with it.
				let drop = 0;
				if (me.lift && me.crane) {
					const hook = hookOver();
					const up = Math.min(1, (time - me.lift.since) / 2.2);
					const crate = crates[me.lift.crate];
					const find = me.lift.crate < 0 ? finds.get(me.lift.id) : null;
					const from = crate ? solid.heightAt(crate.wx, crate.wz) : (find?.y ?? 0);
					// The wire is drawn riding the swell with the boat: it is paid down to where what is on the hook is drawn.
					const at = crate ? { x: crate.wx - adrift.x, z: crate.wz - adrift.z } : find ? { x: find.x - adrift.x, z: find.z - adrift.z } : null;
					if (hook && at) drop = Math.max(0, hook.y + cranePose.drop - (risen(from, up, at.x, at.z) - raft.heightAt(hook.x, hook.z, 1))) * (up < 0.15 ? up / 0.15 : 1);
				}
				cranePose.drop += (drop - cranePose.drop) * 0.3;
				crane.pose(cranePose.slew, cranePose.lift, cranePose.knuckle, cranePose.drop, cranePose.extend);
				// The ring under the hook, while the crane is in hand.
				hookRing ??= { plain: ringOf([0.95, 0.95, 0.9]), lit: ringOf([1, 0.8, 0.2]) };
				const hook = me.crane && !me.lift ? hookOver() : null;
				const target = hook ? craneTarget() : null;
				for (const [ring, on] of [[hookRing.plain, hook && !target], [hookRing.lit, hook && target]] as const) {
					ring.visible = Boolean(on);
					if (hook && on) {
						ring.position.set(hook.x, 0.02, hook.z);
						ring.scale.setScalar(UNDER_HOOK * (target ? 0.92 + 0.08 * Math.sin(time * 6) : 1));
					}
				}
			}
		} else if (crane) crane.group.visible = false;
		if (hookRing && (!crane?.group.visible || !me.crane)) hookRing.plain.visible = hookRing.lit.visible = false;
		for (const [id, [ox, oy, oz]] of Object.entries(FITTINGS)) {
			if (id === "boatArm") continue;
			// The trawl streams astern while it is shot; folded on its gantry while it is not.
			const shot = id === "boatNet" && me.trawl;
			const other = fitted.get(id === "boatNet" ? "boatNetOut" : "");
			if (other) other.visible = false;
			if (shot && living.owned(id) && me.vessel === "tug" && own) {
				let out = fitted.get("boatNetOut");
				if (!out) {
					out = bodies.piece("boatNetOut", "afloat");
					fitted.set("boatNetOut", out);
				}
				out.visible = own.placed;
				const [c, s] = [Math.cos(own.heading), Math.sin(own.heading)];
				out.position.set(own.x + c * ox - s * oz, oy, own.z + s * ox + c * oz);
				out.rotation.y = -own.heading;
				const folded = fitted.get(id);
				if (folded) folded.visible = false;
				continue;
			}
			if (!living.owned(id) || me.vessel !== "tug") {
				const gone = fitted.get(id);
				if (gone) gone.visible = false;
				continue;
			}
			let mesh = fitted.get(id);
			if (!mesh) {
				mesh = bodies.piece(id as "boatArm" | "boatNet" | "boatLamp", "afloat");
				fitted.set(id, mesh);
			}
			mesh.visible = own?.placed ?? false;
			if (!own) continue;
			const [c, s] = [Math.cos(own.heading), Math.sin(own.heading)];
			mesh.position.set(own.x + c * ox - s * oz, oy, own.z + s * ox + c * oz);
			// The crane swings out over what it is lifting.
			mesh.rotation.y = -own.heading;
		}
	};
	/** The parts of a colonist's day that are not walking or steering: work under the hand, what burns, the cold, a shark coming in, the chart, the tug's gear. */
	let fogAt = -1;
	let coldSaid = false;
	let gutterSaid = false;
	let gutterAt = 0;
	const tend = (dt: number) => {
		labour();
		visitVillages();
		const went = living.burn(dt, me.wet && me.aboard < 0);
		if (went) {
			audio.snuff();
			ui.news(went === "doused" ? "The water put the light out" : went === "torch" ? "The torch has burnt out" : "The lamp is dry: a fish fills it", "bad");
			syncKit();
		}
		// A torch does not switch off: through its last quarter it sputters and sinks, and says so.
		const flame = living.burning();
		const dying = flame?.id === "torch" ? guttering(flame.seconds) : 0;
		if (dying > 0 && flame) {
			if (!gutterSaid) ui.news(me.ashore && lit === "night" ? `The torch is guttering: ${Math.ceil(flame.seconds)} s. The ${LURKER_NAME}s press in` : `The torch is guttering: ${Math.ceil(flame.seconds)} s`, "bad");
			gutterSaid = true;
			if (time >= gutterAt) {
				gutterAt = time + 1.5 - dying + Math.random() * 0.3;
				audio.gutter(dying);
			}
		} else gutterSaid = false;
		// The cold of the north: it comes on in the water and goes off on deck, faster by a fire.
		if (climate.id === "north-swell") {
			if (me.wet && me.aboard < 0) warmth = Math.max(0, warmth - dt * (100 / 70) * living.chill());
			else warmth = Math.min(100, warmth + dt * (100 / 25) * (fireNear(FIRE.keeps) ? 3 : 1));
			if (warmth < 35 && !coldSaid) ui.news("The cold is getting in: get out and warm up", "bad");
			coldSaid = warmth < 35;
			frozen = warmth <= 0 && me.wet ? frozen + dt : 0;
			if (frozen > 25) {
				frozen = 0;
				warmth = 40;
				loseLife("cold");
			}
		}
		armRing();
		// A shark coming in. The ring comes up as it starts its run (or swings round to come again) and closes on the
		// moment it rolls to bite: from then until the jaws, a blow counts, and the sea slows while it can be struck.
		// The view comes round to it, so the blow is not lost for want of looking.
		const h = creatures.hunt();
		const inWater = me.wet && me.aboard < 0 && !me.move;
		if (inWater && (h.mode === "warn" || h.mode === "charge" || h.mode === "reel")) {
			const off = Math.max(0, Math.hypot(h.x - me.x, h.y + me.depth, h.z - me.z) - 0.35);
			// Seconds until the jaws: the rest of the run, or of the circling first and then a run from its ring.
			const ahead = h.mode === "charge" ? 0 : h.mode === "warn" ? Math.max(0, SHARK.warn - h.since) : Math.max(0, Math.max(1.3, SHARK.reel - 0.3 * h.round) - h.since);
			const eta = h.mode === "charge" ? off / h.speed : ahead + 1.6 / h.speed;
			const window = Math.max(0.4, COUNTER_WINDOW - 0.05 * h.round);
			if (!fight.cue || fight.cue.round !== h.round) {
				fight.cue = { opens: time + Math.max(0, eta - window), closes: time + eta, round: h.round, ran: h.mode === "charge", rung: false };
				// The ring is up: a soft tick says so. The bright one is kept for the moment itself.
				audio.tell();
				fight.tells++;
			} else if (h.mode === "charge") {
				// Once it is running the real distance is known: the ring is set to it once, and the end follows it in.
				if (!fight.cue.ran && time < fight.cue.opens && Math.abs(time + Math.max(0, eta - window) - fight.cue.opens) > 0.2) fight.cue.opens = time + Math.max(0, eta - window);
				fight.cue.ran = true;
				fight.cue.closes = Math.max(fight.cue.opens + 0.15, time + eta);
			}
			ui.counter?.({ opens: fight.cue.opens, closes: fight.cue.closes, now: time });
			if (!fight.cue.rung && time >= fight.cue.opens) {
				fight.cue.rung = true;
				audio.cue();
				fight.rings++;
				fight.rangLate = time - fight.cue.opens;
			}
			// A blow asked for a moment early is struck now that it can count; one that has waited too long is forgotten.
			if (fight.early !== null && time - fight.early > COUNTER_EARLY + 0.15) fight.early = null;
			else if (fight.early !== null && h.mode === "charge" && time >= fight.cue.opens - 0.08) strike();
			const bearing = Math.atan2(h.z - me.z, h.x - me.x) + Math.PI;
			const turn = Math.atan2(Math.sin(bearing - follow.yaw()), Math.cos(bearing - follow.yaw()));
			if (Math.abs(turn) > 0.05) follow.turnBy((turn * Math.min(1, dt * 3.5)) / 0.006, 0, false, true);
		} else if (fight.cue) {
			fight.cue = null;
			fight.early = null;
			ui.counter?.(null);
		}
		// The chart: everything within sight of where they are has been seen.
		if (time - fogAt > 0.5) {
			fogAt = time;
			const at = tugs[me.aboard] ?? me;
			const cell = (CHART.half * 2) / CHART.cells;
			const [cx, cz] = [Math.floor((at.x + adrift.x + CHART.half) / cell), Math.floor((at.z + adrift.z + CHART.half) / cell)];
			const span = Math.ceil(CHART.sight / cell);
			for (let x = cx - span; x <= cx + span; x++) {
				for (let z = cz - span; z <= cz + span; z++) {
					if (x < 0 || z < 0 || x >= CHART.cells || z >= CHART.cells || Math.hypot(x - cx, z - cz) * cell > CHART.sight) continue;
					if (!seen[x + z * CHART.cells]) dirty = true;
					seen[x + z * CHART.cells] = 1;
				}
			}
		}
		// The tug's gear.
		const tug = tugs[me.aboard];
		if (!tug) Object.assign(me, { trawl: false, lift: null, crane: null });
		if (tug && me.trawl && Math.abs(tug.speed) > 0.35 && time - me.netted > 1.5) {
			const shoal = finds.around(tug.x + adrift.x, tug.z + adrift.z, SHOAL_REACH + 0.8, ["shoal"])[0];
			if (shoal) {
				me.netted = time;
				pocket(shoal, 0, true);
				trawled++;
			} else if (time - me.netted > 5) {
				// Away from a shoal the net still takes the odd fish, more where the fishing is good.
				me.netted = time;
				if (Math.random() < 0.3 + 0.55 * fishHere(tug.x, tug.z)) {
					body.store.set("fish", (body.store.get("fish") ?? 0) + 1);
					dirty = true;
					trawled++;
					audio.harvest();
					ui.news(`A fish in the trawl · ${trawled} this haul`, "good");
				}
			}
		}
		if (!me.trawl) trawled = 0;
		if (tug && me.lift) {
			const up = (time - me.lift.since) / 2.2;
			if (Math.abs(tug.speed) > 1) me.lift = null;
			else if (up >= 1) {
				const lift = me.lift;
				me.lift = null;
				const crate = crates[lift.crate];
				const find = finds.get(lift.id);
				if (crate && !lifted_.has(crate.n)) {
					lifted_.add(crate.n);
					crate.mesh.visible = false;
					for (const [item, count] of CRATE) body.store.set(item, (body.store.get(item) ?? 0) + count);
					audio.seat();
					ui.news(`A crate off the wreck: ${billText(CRATE, climate.id)}, into the locker`, "good");
					dirty = true;
				} else if (find && finds.ready(find.id)) pocket(find, 0, true);
			} else if (me.lift.crate >= 0) {
				// The crate comes up on the hook.
				const crate = crates[me.lift.crate];
				if (crate) crate.mesh.position.y = risen(solid.heightAt(crate.wx, crate.wz), up, crate.wx - adrift.x, crate.wz - adrift.z);
			}
		}
	};
	/** The wind over the water: the bearing it blows from, wandering slowly through the day, and how hard, by the weather. */
	const windNow = () => ({ from: 0.8 + 0.6 * Math.sin(time / 240) + 0.2 * Math.sin(time / 53), strength: weather === "Storm" ? 1.35 : weather === "Windy" ? 1.15 : 0.85 });
	let subSaid = false;
	/** The helm's word for how the boat is going: the point of sail in the dinghy, depth and battery in a sub under, else the engine. */
	const helmWord = (tug: (typeof tugs)[number], iy: number, pushing: boolean) => {
		if (me.vessel === "dinghy") {
			const wind = windNow();
			return `${iy < -0.05 ? "Sail spilled" : pointOfSail(tug.heading, wind.from).name} · wind from the ${bearing(Math.cos(wind.from), Math.sin(wind.from)).point}`;
		}
		if (me.vessel === "sub" && (tug.depth ?? 0) > 0.02) return `${shown(tug.depth ?? 0)} m down`;
		if (pumping) return "Fuelling";
		if (motorNow.dead && !mode.creative) {
			const electric = ENERGY[me.vessel].drive === "electric";
			if (motorNow.rowing) return electric ? "Battery flat: rowing" : "Out of fuel: paddling";
			if (motorNow.limp) return "Battery flat: on the panel alone";
			return (tug.alt ?? 0) > 0 ? "Out of fuel: gliding" : electric ? "Battery flat" : Math.abs(tug.speed) > 0.1 ? "Out of fuel: drifting" : "Out of fuel";
		}
		if (me.trawl) return Math.abs(tug.speed) > 0.35 ? `Trawling · ${trawled} fish` : "Trawl out: get way on";
		if (stormAhead(tug)) return "Storm ahead";
		if (pushing) return "Pushing the base";
		if (iy > CRUISE + 0.05) return "Full ahead";
		if (iy > 0.05) return "Ahead";
		if (iy < -0.05) return tug.speed > 0.3 ? "Braking" : "Astern";
		return Math.abs(tug.speed) > 0.1 ? "Coasting" : "Stopped";
	};
	/** A sub's trim, and the bubbles from its thrusters: a few dozen small spheres that rise and fade, more the faster it goes. */
	let subPitch = 0;
	// ── Spray: white water off a flying boat's step, a hovercraft's skirt and the wash under whatever flies low (spray.ts)
	const spray = createSpray(scene);
	/** The flying boat at the helm's run over the water: her hull's trim, porpoising, and how she last met the water (aero.ts). */
	const hullRun = createRun();
	/** A plume where a hull leaves the water or comes down on it: `size` 0 to 1. */
	const splash = (tug: (typeof tugs)[number], size: number) => spray.burst(tug.x, raft.heightAt(tug.x, tug.z, 1), tug.z, tug.heading, Math.abs(tug.speed), size);
	/** How full the Be-200's tanks are, 0 to 1: she fills them skimming on the water and lets them go with F. */
	let scooped = 0;
	/** The spray a craft throws as it goes, this frame. */
	const sprayFrom = (tug: (typeof tugs)[number], dt: number) => {
		const v = VESSELS[me.vessel];
		const surface = raft.heightAt(tug.x, tug.z, 1);
		const overWater = (ground(tug.x, tug.z) ?? -9) < surface - 0.05;
		const share = Math.min(1, Math.abs(tug.speed) / (FULL * v.power));
		const half = HULL_HALF[me.vessel];
		const [c, s] = [Math.cos(tug.heading), Math.sin(tug.heading)];
		const alt = tug.alt ?? 0;
		if (!overWater || (tug.depth ?? 0) > 0.05) return;
		if (v.hovers) {
			// The cushion's air escaping under the skirt drives a ring of spray out all round it, thicker as it goes.
			spray.ring(tug.x, surface, tug.z, tug.heading, half * 1.05, half * 0.55, 50 + 220 * share, dt);
		} else if (alt > 0) {
			// Low over the sea, the wash of the propellers (or the cushion itself, for the Lun) flattens a ring of it.
			const low = alt - surface;
			const reach = flightOf(me.vessel).ground ? 1.4 : v.floats ? 0.8 : 1.6;
			if (low < reach) {
				const near = 1 - low / reach;
				spray.ring(tug.x, surface, tug.z, tug.heading, half * (0.7 + low), half * (0.7 + low), near * (v.floats ? 25 : flightOf(me.vessel).ground ? 260 : 160) * Math.max(0.35, share), dt, 0.5);
				// Fast and low, the wash tears a sheet of spray off the sea behind her, and a skin of it either side, like
				// wind over a gust's patch of water: the lower and faster, the more.
				if (!v.floats && share > 0.3) {
					const tear = near * near * share;
					spray.tail(tug.x - c * half * 1.2, surface, tug.z - s * half * 1.2, tug.heading, Math.abs(tug.speed) * 0.6, 220 * tear, dt);
					for (const side of [-1, 1]) spray.tail(tug.x - c * half * 0.6 - s * side * half * 0.9, surface, tug.z - s * half * 0.6 + c * side * half * 0.9, tug.heading + side * 0.5, Math.abs(tug.speed) * 0.35, 90 * tear, dt);
					if (tear > 0.5 && Math.random() < dt * 4) follow.kick(0.08 * tear);
				}
			}
		} else if ((v.flies && share > 0.12) || ((me.vessel === "speedboat" || me.vessel === "jetski") && share > 0.5)) {
			// On the step, or a fast boat's jet: a rooster tail astern.
			if (v.flies) spray.run(tug.x, surface, tug.z, tug.heading, Math.abs(tug.speed), Math.abs(tug.speed) / (FULL * v.power * flightOf(me.vessel).lift), half, dt);
			else spray.tail(tug.x - c * half * 0.9, surface, tug.z - s * half * 0.9, tug.heading, Math.abs(tug.speed), 40 * share, dt);
		}
		// Skimming fast on the water, the Be-200 lowers her scoops and fills her tanks: 12 t in 14 s, here in four.
		if (v.scoops && alt === 0 && share > 0.3 && scooped < 1) {
			scooped = Math.min(1, scooped + dt / 4);
			audio.scoop({ x: tug.x, y: surface, z: tug.z });
			spray.tail(tug.x - c * half * 0.2, surface, tug.z - s * half * 0.2, tug.heading, Math.abs(tug.speed), 160, dt);
			if (scooped >= 1) ui.news("Tanks full: F lets the water go", "good");
		}
	};
	/** The Be-200 lets her water go: a curtain of it falls from her belly. Returns where it will come down, or null with the tanks empty. */
	const dropWater = (tug: (typeof tugs)[number]) => {
		if (scooped <= 0.05) return null;
		const [c, s] = [Math.cos(tug.heading), Math.sin(tug.heading)];
		const y = (tug.alt ?? 0) || raft.heightAt(tug.x, tug.z, 1);
		spray.curtain(tug.x, y, tug.z, tug.heading, Math.abs(tug.speed), HULL_HALF[me.vessel] * 0.5, Math.round(260 * scooped));
		// It carries on with her way as it falls: about where she will be in the time it takes to come down.
		const fall = Math.sqrt((2 * Math.max(0.1, y)) / (9.81 / 12));
		audio.release(scooped, { x: tug.x, y, z: tug.z }, fall);
		const lands = { x: tug.x + c * Math.abs(tug.speed) * 0.7 * Math.min(fall, 1.5), z: tug.z + s * Math.abs(tug.speed) * 0.7 * Math.min(fall, 1.5), load: scooped };
		scooped = 0;
		ui.news("Water away", "good");
		return lands;
	};
	/**
	 * A game with friends (match.ts), while one that allows it is under way: who may be soaked, where they are in the
	 * world's own frame (as `presence` says where we are), and what to tell when one is. Set by main.ts.
	 */
	let arena: { targets: () => { id: string; x: number; y: number; z: number }[]; soak: (id: string, kind: HitKind, push: { dx: number; dz: number }) => void } | null = null;
	let shotAt = -Infinity;
	/** A shove from a soaking, in units a second, eased off over a second or two; and the engine drowned until `stalled`. */
	const shove = { x: 0, z: 0 };
	let stalled = -Infinity;
	/** Flares in the air: each a lit ball that streaks ahead and falls slowly, burning out. */
	const flares: { mesh: THREE.Mesh; born: number; vx: number; vy: number; vz: number }[] = [];
	const flareShape = painted(new THREE.IcosahedronGeometry(0.05, 1), [2.2, 0.9, 0.5]);
	const flarePaint = scene.shader(STILL, FRAGMENT);
	const flaresFly = (dt: number) => {
		for (const f of flares) {
			if (!f.mesh.visible) continue;
			if (time - f.born > 2.2) {
				f.mesh.visible = false;
				continue;
			}
			f.vy -= 0.25 * dt;
			f.mesh.position.x += f.vx * dt;
			f.mesh.position.y += f.vy * dt;
			f.mesh.position.z += f.vz * dt;
			f.mesh.scale.setScalar(1 - ((time - f.born) / 2.2) ** 3);
		}
	};
	/**
	 * F at the helm in a game that allows it: a boat's water cannon (a fire monitor, some 50 m of throw: four units)
	 * soaks whoever is in a narrow cone ahead; an aircraft fires a flare, which dazzles whoever it passes near, out to
	 * ten units; a Be-200 with full tanks lets her water go, and whoever it comes down on is soaked through. Nothing
	 * hurts: a soaking shoves a boat and drowns its engine a moment, and rocks a small one, which may go over.
	 */
	const fire = (tug: (typeof tugs)[number]) => {
		const targets = arena?.targets() ?? [];
		if (!arena || !targets.length) return false;
		const [c, s] = [Math.cos(tug.heading), Math.sin(tug.heading)];
		const [wx, wz] = [tug.x + adrift.x, tug.z + adrift.z];
		const aloft = (tug.alt ?? 0) > 0;
		if (VESSELS[me.vessel].scoops && scooped > 0.05) {
			const lands = dropWater(tug);
			if (!lands) return false;
			for (const t of targets) if (t.y < 1.5 && Math.hypot(t.x - (lands.x + adrift.x), t.z - (lands.z + adrift.z)) < 0.8 + 1.2 * lands.load) arena.soak(t.id, "bomb", { dx: c * 0.6, dz: s * 0.6 });
			return true;
		}
		const kind: HitKind = aloft ? "flare" : "jet";
		if (time - shotAt < (kind === "flare" ? 2 : 0.5)) return true;
		shotAt = time;
		const half = HULL_HALF[me.vessel];
		const y = aloft ? (tug.alt ?? 0) : raft.heightAt(tug.x, tug.z, 1) + 0.12;
		const [reach, cone] = kind === "flare" ? [10, 0.3] : [4, 0.28];
		if (kind === "jet") {
			spray.jet(tug.x + c * half * 0.9, y, tug.z + s * half * 0.9, tug.heading, reach);
			audio.cannon({ x: tug.x, y, z: tug.z });
		} else {
			let flare = flares.find((f) => !f.mesh.visible);
			if (!flare && flares.length < 8) {
				const mesh = scene.adopt(new THREE.Mesh(flareShape, flarePaint));
				mesh.name = "flare";
				flare = { mesh, born: 0, vx: 0, vy: 0, vz: 0 };
				flares.push(flare);
			}
			if (flare) {
				const v = Math.abs(tug.speed) + 5;
				Object.assign(flare, { born: time, vx: c * v, vy: 0.4, vz: s * v });
				flare.mesh.position.set(tug.x + c * half, y, tug.z + s * half);
				flare.mesh.scale.setScalar(1);
				flare.mesh.visible = true;
			}
			audio.flareShot({ x: tug.x, y, z: tug.z });
		}
		const myY = aloft ? y : 0;
		const hit = targets
			.map((t) => ({ t, d: Math.hypot(t.x - wx, t.z - wz), off: Math.abs(Math.atan2(Math.sin(Math.atan2(t.z - wz, t.x - wx) - tug.heading), Math.cos(Math.atan2(t.z - wz, t.x - wx) - tug.heading))) }))
			.filter(({ t, d, off }) => d <= reach && d > 0.05 && off <= cone && (kind === "flare" || Math.abs(t.y - myY) < 1))
			.sort((a, b) => a.d - b.d)[0];
		if (hit) arena.soak(hit.t.id, kind, kind === "jet" ? { dx: c * 1.4, dz: s * 1.4 } : { dx: 0, dz: 0 });
		return true;
	};
	/** Soaked by another player in a game: shoved along `push`, the engine drowned a moment, and a small boat rocked toward going over. */
	const soaked = (kind: HitKind, from: string, push: { dx: number; dz: number }) => {
		const tug = me.aboard === 0 ? tugs[0] : undefined;
		audio.soaked(kind);
		if (kind === "flare") {
			follow.kick(0.3);
			return ui.news(`Dazzled by ${from}'s flare`, "bad");
		}
		const heavy = kind === "bomb";
		ui.news(heavy ? `${from} dropped a load of water on you` : `Soaked by ${from}`, "bad");
		if (!tug) return;
		shove.x += push.dx * (heavy ? 0.6 : 1);
		shove.z += push.dz * (heavy ? 0.6 : 1);
		stalled = time + (heavy ? 3 : 1.2);
		splash(tug, heavy ? 1.2 : 0.5);
		follow.kick(heavy ? 0.8 : 0.35);
		if ((tug.alt ?? 0) <= 0 && !VESSELS[me.vessel].floats) {
			tipping += (heavy ? 1.6 : 1) / STEADY[me.vessel];
			if (tipping > 1) capsize(tug);
		}
	};
	/**
	 * Cargo by air (cargo.ts): the crates aboard and the village they are for, kept with the world, so that a load is
	 * still aboard after a reload. Drawn hanging from the sling under her, or on deck in a hovercraft.
	 */
	let freight: Contract | null = (() => {
		const c = world.cargo;
		return c && typeof c.to === "string" && typeof c.name === "string" && [c.x, c.z, c.crates, c.pay].every((n) => typeof n === "number" && Number.isFinite(n)) ? c : null;
	})();
	const crateMesh = scene.adopt(new THREE.Mesh(mergeGeometries([painted(new THREE.BoxGeometry(0.11, 0.08, 0.11).translate(0, -0.04, 0), [0.62, 0.45, 0.26]), painted(new THREE.BoxGeometry(0.115, 0.012, 0.115).translate(0, -0.015, 0), [0.32, 0.22, 0.12]), painted(new THREE.BoxGeometry(0.115, 0.012, 0.115).translate(0, -0.065, 0), [0.32, 0.22, 0.12]), painted(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 4).translate(0, 0.045, 0), [0.2, 0.2, 0.2])]), scene.shader(STILL, FRAGMENT)));
	crateMesh.name = "freight";
	crateMesh.visible = false;
	/** Where the crates are, under her or on her deck; hidden with none aboard or nobody at the helm. */
	const crateShow = () => {
		const tug = me.aboard === 0 ? tugs[0] : undefined;
		crateMesh.visible = Boolean(freight && tug && VESSELS[me.vessel].holds);
		if (!crateMesh.visible || !tug) return;
		const sling = slingOf(me.vessel) ?? [0, 0, 0];
		const k = scaleOf(me.vessel);
		const [c, s] = [Math.cos(tug.heading), Math.sin(tug.heading)];
		const [sx, sy, sz] = [sling[0] * k, sling[1] * k, sling[2] * k];
		const slung = VESSELS[me.vessel].flies || VESSELS[me.vessel].floats;
		const base = tug.y ?? raft.heightAt(tug.x, tug.z, 1);
		crateMesh.position.set(tug.x + c * sx - s * sz, base + sy + (slung ? -0.02 : 0.09), tug.z + s * sx + c * sz);
		crateMesh.rotation.y = -tug.heading;
		const n = freight?.crates ?? 1;
		crateMesh.scale.set(1 + (n - 1) * 0.25, 1 + (n - 1) * 0.12, 1);
	};
	const homeHere = (tug: (typeof tugs)[number]) => {
		const b = raft.bounds();
		return Math.hypot(tug.x - b.x, tug.z - b.z) < b.radius + LOAD_REACH + HULL_HALF[me.vessel];
	};
	/** How high she is over the sea under her. */
	const overSea = (tug: (typeof tugs)[number]) => Math.max(0, (tug.y ?? 0) - raft.heightAt(tug.x, tug.z, 1));
	/** What a load is worth in Renown when it is handed over: a tenth of what it is worth. */
	const cargoRenown = (worth: number) => Math.max(1, Math.round(worth / 10));
	/** The load on offer at home: the village the day picks, and what it is worth. */
	const cargoOffer = (tug: (typeof tugs)[number]) => {
		const holds = VESSELS[me.vessel].holds ?? 0;
		if (!holds || freight || !homeHere(tug) || overSea(tug) > DROP_LOW) return null;
		const from = { x: tug.x + adrift.x, z: tug.z + adrift.z };
		const village = pickVillage(allVillages(), from, day);
		return village ? contractFor(village, from, holds, Boolean(VESSELS[me.vessel].floats)) : null;
	};
	const cargoThere = (tug: (typeof tugs)[number]) => Boolean(freight && Math.hypot(tug.x + adrift.x - freight.x, tug.z + adrift.z - freight.z) < DROP_REACH + HULL_HALF[me.vessel] && overSea(tug) <= DROP_LOW && Math.abs(tug.speed) < 1.5);
	/** T at the helm: loads the crates at home, or hands them over at their village. */
	const cargoAct = () => {
		const tug = tugs[0];
		if (!tug || me.aboard !== 0 || !VESSELS[me.vessel].holds) return false;
		if (freight && cargoThere(tug)) {
			const paid = freight;
			freight = null;
			world.cargo = null;
			audio.cargo("paid", paid.crates);
			renown.gain(cargoRenown(paid.pay), `Cargo for ${paid.name}`);
			ui.news(`${paid.crates} ${paid.crates === 1 ? "crate" : "crates"} handed over at ${paid.name}: Renown ${cargoRenown(paid.pay)}`, "good");
			persist();
			return true;
		}
		if (freight && homeHere(tug) && overSea(tug) <= DROP_LOW) {
			audio.cargo("unload", freight.crates);
			ui.news(`The crates for ${freight.name} are taken off again`);
			freight = null;
			world.cargo = null;
			persist();
			return true;
		}
		const offer = cargoOffer(tug);
		if (!offer) return false;
		freight = offer;
		world.cargo = offer;
		audio.cargo("load", offer.crates);
		ui.news(`${offer.crates} ${offer.crates === 1 ? "crate" : "crates"} aboard for ${offer.name}: Renown ${cargoRenown(offer.pay)} there`, "good");
		persist();
		return true;
	};
	/** What the helm says of the freight: what is on offer, where it is going, or that she is there. */
	const cargoKeys = (tug: (typeof tugs)[number]) => {
		if (!VESSELS[me.vessel].holds) return [];
		if (freight) {
			if (cargoThere(tug)) return [{ key: "T", label: `Hand over the crates · ${freight.pay}`, act: "stow" as const }];
			const [dx, dz] = [freight.x - (tug.x + adrift.x), freight.z - (tug.z + adrift.z)];
			const d = Math.hypot(dx, dz);
			if (homeHere(tug) && overSea(tug) <= DROP_LOW) return [{ key: "T", label: `Unload the crates for ${freight.name}`, act: "stow" as const }];
			return [{ label: `Cargo for ${freight.name}: ${(d * 0.012).toFixed(1)} km ${wayOf(dx / (d || 1), dz / (d || 1))}${d < DROP_REACH * 3 ? ", come down low" : ""}` }];
		}
		const offer = cargoOffer(tug);
		return offer ? [{ key: "T", label: `Load ${offer.crates} ${offer.crates === 1 ? "crate" : "crates"} for ${offer.name} · ${offer.pay}`, act: "stow" as const }] : [];
	};
	const bubbles: { mesh: THREE.Mesh; born: number; vx: number; vy: number; vz: number }[] = [];
	let bubbleDue = 0;
	const bubbleOut = (tug: (typeof tugs)[number], dt: number) => {
		bubbleDue += dt * (4 + Math.abs(tug.speed) * 14 + Math.abs(me.up) * 6);
		while (bubbleDue >= 1) {
			bubbleDue -= 1;
			let bubble = bubbles.find((b) => !b.mesh.visible);
			if (!bubble && bubbles.length < 48) {
				const mesh = scene.adopt(new THREE.Mesh(painted(new THREE.IcosahedronGeometry(1, 0), [0.85, 0.95, 1]), scene.shader(STILL, FRAGMENT)));
				mesh.frustumCulled = false;
				mesh.name = "bubble";
				bubble = { mesh, born: 0, vx: 0, vy: 0, vz: 0 };
				bubbles.push(bubble);
			}
			if (!bubble) break;
			const side = Math.random() < 0.5 ? -1 : 1;
			const [c, s] = [Math.cos(tug.heading), Math.sin(tug.heading)];
			// From either thruster, astern and to the side.
			const [ax, az] = [-0.48 * 0.7, side * 0.32 * 0.7];
			// Out of the thrusters where the sub is drawn, lifted as much as she is by the swell.
			const [bx, bz] = [tug.x + c * ax - s * az, tug.z + s * ax + c * az];
			bubble.mesh.position.set(bx, -(tug.depth ?? 0) + 0.05 + swellOn(tug, bx, bz), bz);
			bubble.mesh.scale.setScalar(0.008 + Math.random() * 0.012);
			Object.assign(bubble, { born: time, vx: -c * 0.3 * Math.sign(tug.speed || 1) + (Math.random() - 0.5) * 0.1, vy: 0.25 + Math.random() * 0.2, vz: -s * 0.3 * Math.sign(tug.speed || 1) + (Math.random() - 0.5) * 0.1 });
			bubble.mesh.visible = true;
		}
	};
	const bubblesRise = (dt: number) => {
		for (const b of bubbles) {
			if (!b.mesh.visible) continue;
			b.mesh.position.x += b.vx * dt;
			b.mesh.position.y += b.vy * dt;
			b.mesh.position.z += b.vz * dt;
			b.vx *= 1 - dt;
			b.vz *= 1 - dt;
			// A bubble is gone at the surface, wherever the surface is just then.
			if (time - b.born > 2.5 || b.mesh.position.y > raft.heightAt(b.mesh.position.x, b.mesh.position.z, 1) - 0.02) b.mesh.visible = false;
		}
	};
	/** The boats the colonist owns, in the order Y goes through them; the one after the boat they have out, or null with only the skiff. */
	const VESSEL_ORDER: readonly VesselId[] = ["skiff", "tug", "dinghy", "speedboat", "jetski", "sub", "hover", "srn6", "plane", "mbr2", "be12", "be200", "lun", "blimp", "v6"];
	const nextVessel = (): VesselId | null => {
		const owned = VESSEL_ORDER.filter(hasBoat);
		if (owned.length < 2) return null;
		return owned[(owned.indexOf(me.vessel) + 1) % owned.length] ?? null;
	};
	/** How near a fuel tank built with the kit a boat lies to be filled from it, its hose run out: some 8 m. */
	const HOSE = 0.7;
	/** Stopped and on the surface beside a fuel tank built with the kit: where one boat is left and another taken out, and filled up. */
	const atQuay = (tug: (typeof tugs)[number]) => Math.abs(tug.speed) < 0.4 && (tug.depth ?? 0) < 0.05 && nearestPart("fueltank", tug.x, tug.z, HOSE + HULL_HALF[me.vessel]) !== null;
	/** Where a boat can be changed for another: at a fuel tank, or in Creative anywhere on the surface. */
	const canChange = (tug: (typeof tugs)[number]) => atQuay(tug) || (mode.creative && (tug.depth ?? 0) < 0.05 && !(tug.alt ?? 0));
	// ── Fuel at the helm and at the base: burning it, running dry, filling up, a tow home (fuel.ts) ─────────────────────
	/** The sun on a panel just now, as the base's own panels count it: the hour's share of the day's, and the climate's, less in a storm. */
	const sunNow = () => daylightOf(cycle) * sunOf(climate, weather === "Storm");
	const tunedNow = () => living.owned("engine") && me.vessel === "tug";
	const nearQuay = (x: number, z: number) => Math.hypot(homeSpot().x - x, homeSpot().z - z) < 3.4;
	/** kW the base's shore lead gives a battery lying beside it: only while the base makes more power than it uses. */
	const shoreFor = (id: VesselId, x: number, z: number) => (ENERGY[id].drive === "electric" && nearQuay(x, z) && flow.powerMade > flow.powerUsed ? SHORE : 0);
	/** What the motor did this frame: dead (dry, or flat), under oars, limping on its panel, kW from the panel, and the throttle it gave. */
	let motorNow = { dead: false, rowing: false, limp: false, solar: 0, level: 0 };
	/** A fuel tank's pump is running into the boat alongside, and what has gone in since it began. */
	let pumping = false;
	const pumped: Record<FuelKind, number> = { bio: 0, oil: 0 };
	const boatWord = () => VESSELS[me.vessel].name.toLowerCase();
	const storeWord = () => FUEL_KINDS.filter((kind) => fuelStore[kind] >= 1).map((kind) => `${Math.round(fuelStore[kind])} L of ${FUELS[kind].name}`).join(", ") || "empty";
	const litresWord = (got: Record<FuelKind, number>) => FUEL_KINDS.filter((kind) => got[kind] >= 0.5).map((kind) => `${Math.round(got[kind])} L of ${FUELS[kind].name}`).join(", ");
	/** At a fuel tank built with the kit: to fill a can, and to run the still once it is learned. */
	const atFuelPoint = () => onFoot() && !mode.creative && partHere("fueltank") !== null;
	const atStill = () => atFuelPoint() && living.owned("still");
	/** Whether K runs the still rather than the workbench: away from the bench, or nearer the fuel tank than the bench. */
	const stillFirst = () => atStill() && (!atBench() || (partHere("fueltank")?.d ?? Infinity) <= (partHere("workbench")?.d ?? Infinity));
	/** Says once that a tank is low, and once that it is dry, with a sound for each: again only after it has been filled. */
	let warned = { vessel: me.vessel, low: false, dead: false, at: -100 };
	const fuelWarn = (tug: (typeof tugs)[number], dead: boolean, working: boolean) => {
		if (warned.vessel !== me.vessel) warned = { vessel: me.vessel, low: false, dead: false, at: -100 };
		const energy = ENERGY[me.vessel];
		if (energy.drive === "wind" || mode.creative) return;
		const tank = tankOf(me.vessel);
		const level = tankLevel(me.vessel, tank);
		if (dead && working && !warned.dead) {
			warned.dead = true;
			if (time - warned.at > 15) {
				warned.at = time;
				audio.stall();
				const can = cans.bio + cans.oil > 0;
				// A sub under the water says its own: it is coming up.
				if (!(VESSELS[me.vessel].dives && (tug.depth ?? 0) > 0.05))
					ui.news(
						energy.drive === "liquid"
							? (tug.alt ?? 0) > 0
								? "Out of fuel: the engine has stopped. Glide her down"
								: `Out of fuel: the engine has stopped${can ? ". G pours in a can" : energy.oars > 0 ? ". W paddles; H whistles for a tow" : ". H whistles for a tow"}`
							: limpOf(me.vessel, sunNow()) > 0.05
								? "The battery is flat: she runs on the panel alone"
								: energy.oars > 0
									? "The battery is flat: out oars"
									: "The battery is flat. H whistles for a tow",
						"bad",
					);
			}
		} else if (!dead) warned.dead = false;
		if (!dead && level < LOW && level > 0 && !warned.low) {
			warned.low = true;
			audio.lowFuel();
			ui.news(`${energy.drive === "electric" ? "Battery" : "Fuel"} low: ${rangeText(rangeOf(me.vessel, tank, { sun: sunNow(), laden: false, tuned: tunedNow() })) || "a little"} left`, "bad");
		} else if (level > LOW + 0.05) warned.low = false;
	};
	/** The helm's fuel readout: a bar, how far it goes at the cruise, and what is going in. Nothing under sail, or in Creative. */
	const fuelView = (tug: (typeof tugs)[number]): FuelView | null => {
		const energy = ENERGY[me.vessel];
		if (energy.drive === "wind" || mode.creative) return null;
		const tank = tankOf(me.vessel);
		const level = tankLevel(me.vessel, tank);
		const range = rangeOf(me.vessel, tank, { sun: sunNow(), laden: false, tuned: tunedNow() });
		const solar = solarOf(me.vessel, sunNow());
		const shore = shoreFor(me.vessel, tug.x, tug.z);
		const note = pumping ? "Fuelling" : shore > 0 && level < 0.999 ? "Charging at home" : solar >= 0.01 && (level < 0.999 || motorNow.level > 0.02) ? `Solar ${solar.toFixed(2)} kW` : "";
		return { label: energy.drive === "electric" ? "Battery" : "Fuel", level, range: level <= 0.001 ? "Empty" : Number.isFinite(range) ? `Range ${rangeText(range)}` : "", note, tone: level <= 0.001 ? "bad" : level < LOW ? "warn" : "" };
	};
	/** What the helm's line offers for the tank: filling up beside the raft, a can poured in, a tow home when it is low. */
	const fuelKeys = (tug: (typeof tugs)[number]): { key?: string; label: string; act?: Act }[] => {
		const energy = ENERGY[me.vessel];
		if (energy.drive === "wind" || mode.creative) return [];
		const tank = tankOf(me.vessel);
		const list: { key?: string; label: string; act?: Act }[] = [];
		if (energy.drive === "liquid") {
			const room = energy.holds - litresIn(tank);
			const can = FUEL_KINDS.find((kind) => cans[kind] > 0);
			if (pumping) list.push({ key: "G", label: "Stop fuelling", act: "feed" });
			else if (atQuay(tug) && room >= 1 && fuelStore.oil + fuelStore.bio >= 1) list.push({ key: "G", label: `Fill up: the fuel tank has ${storeWord()}`, act: "feed" });
			else if (can && room >= 1) list.push({ key: "G", label: `Pour in a can of ${FUELS[can].name}`, act: "feed" });
			else if (atQuay(tug) && room >= 1) list.push({ label: "The fuel tank is dry" });
		}
		const home = homeSpot();
		if (tankLevel(me.vessel, tank) < LOW && !nearQuay(tug.x, tug.z) && (tug.depth ?? 0) < 0.05 && !(tug.alt ?? 0)) list.push({ key: "H", label: "Whistle for a tow home", act: "hold" });
		return list;
	};
	/** What the raft's fuel point and its still offer somebody standing at them. */
	const quayFuelKeys = (): { key?: string; label: string; act?: Act }[] => {
		const list: { key?: string; label: string; act?: Act }[] = [];
		if (atFuelPoint()) {
			const kind = FUEL_KINDS.find((one) => fuelStore[one] >= CAN);
			list.push(kind && cans.bio + cans.oil < CANS_MOST ? { key: "G", label: `Fill a jerrycan with ${FUELS[kind].name}: the fuel tank has ${storeWord()}`, act: "feed" } : { label: `Fuel point: ${storeWord()}${cans.bio + cans.oil >= CANS_MOST ? ` · ${CANS_MOST} cans carried` : ""}` });
		}
		if (stillFirst()) {
			const fed = have("kelp") >= BATCH.kelp && have("fish") >= BATCH.fish;
			list.push(fed ? { key: "K", label: `Run the still: ${BATCH.kelp} ${itemName("kelp", 2).toLowerCase()} and ${BATCH.fish} ${itemName("fish").toLowerCase()} make ${BATCH.litres} L`, act: "make" } : { label: `Fuel still: wants ${BATCH.kelp} ${itemName("kelp", 2).toLowerCase()} and ${BATCH.fish} ${itemName("fish").toLowerCase()}` });
		}
		return list;
	};
	/** G at the helm: the raft's pump into the tank when she lies beside it, else a can from aboard. */
	const fillUp = () => {
		const tug = tugs[0];
		const energy = ENERGY[me.vessel];
		if (!tug || mode.creative) return audio.deny();
		if (energy.drive !== "liquid") {
			audio.deny();
			return ui.news(energy.drive === "wind" ? "She runs on the wind" : me.vessel === "skiff" ? "She charges in the sun, and faster at home" : "She charges at home");
		}
		if (pumping) return stopPump();
		const tank = tankOf(me.vessel);
		const room = energy.holds - litresIn(tank);
		const beside = atQuay(tug) && fuelStore.oil + fuelStore.bio >= 1;
		const can = FUEL_KINDS.find((kind) => cans[kind] > 0);
		if (room < 1) {
			audio.deny();
			return ui.news("The tank is full");
		}
		if (beside) {
			pumping = true;
			pumped.bio = pumped.oil = 0;
			return audio.pour();
		}
		if (!can) {
			audio.deny();
			return ui.news(atQuay(tug) ? "The fuel tank is dry: run the still, or bring oil" : "No fuel aboard: fill a jerrycan at a fuel tank", "bad");
		}
		cans[can]--;
		const took = fill(me.vessel, tank, can, CAN);
		audio.pour();
		dirty = true;
		ui.news(`A can of ${FUELS[can].name} in the tank: ${Math.round(took)} L`, "good");
	};
	const stopPump = () => {
		if (!pumping) return;
		pumping = false;
		const full = ENERGY[me.vessel].holds - litresIn(tankOf(me.vessel)) < 1;
		const took = litresWord(pumped);
		if (took) ui.news(`${full ? "Tank full" : "Fuelled"}: ${took} from the fuel tank`, "good");
		dirty = true;
	};
	/** G at the fuel point, on foot: a jerrycan filled from the raft's fuel tank, oil before bio-fuel. */
	const fillCan = () => {
		if (cans.bio + cans.oil >= CANS_MOST) {
			audio.deny();
			return ui.news(`${CANS_MOST} cans is all one person carries`, "bad");
		}
		const kind = FUEL_KINDS.find((one) => fuelStore[one] >= CAN);
		if (!kind) {
			audio.deny();
			return ui.news("Under a can's worth in the fuel tank", "bad");
		}
		fuelStore[kind] -= CAN;
		cans[kind]++;
		audio.pour();
		dirty = true;
		ui.news(`A jerrycan of ${FUELS[kind].name}: ${cans.bio + cans.oil} carried`, "good");
	};
	/** K at the still: a batch of bio-fuel from kelp and fish, into the raft's fuel tank. */
	const pressFuel = () => {
		if (have("kelp") < BATCH.kelp || have("fish") < BATCH.fish) {
			audio.deny();
			return ui.news(`The still wants ${BATCH.kelp} ${itemName("kelp", 2).toLowerCase()} and ${BATCH.fish} ${itemName("fish").toLowerCase()}`, "bad");
		}
		if (fuelStore.bio + BATCH.litres > STORE_MOST) {
			audio.deny();
			return ui.news("The fuel tank is full", "bad");
		}
		draw("kelp", BATCH.kelp);
		draw("fish", BATCH.fish);
		fuelStore.bio += BATCH.litres;
		audio.pour();
		dirty = true;
		ui.news(`${BATCH.litres} L of bio-fuel into the fuel tank: ${storeWord()}`, "good");
	};
	/**
	 * Fuel from somewhere else (a village's pump, a trader, a find): `into` the boat the colonist is aboard, a can in
	 * the bag, or the raft's fuel tank. Returns the litres that went in, for whoever sells it to charge for.
	 */
	const takeFuel = (kind: FuelKind, litres: number, into: "tank" | "can" | "store") => {
		let took = 0;
		if (into === "tank") took = me.aboard === 0 ? fill(me.vessel, tankOf(me.vessel), kind, litres) : 0;
		else if (into === "can") {
			took = Math.max(0, Math.min(Math.floor(litres / CAN), CANS_MOST - cans.bio - cans.oil)) * CAN;
			cans[kind] += took / CAN;
		} else {
			took = Math.max(0, Math.min(litres, STORE_MOST - fuelStore[kind]));
			fuelStore[kind] += took;
		}
		if (took > 0) dirty = true;
		return took;
	};
	/**
	 * A village's pump: what a trading post sells as fuel (`{ fuel: 20 }`, villagelife.ts's `refuel` hook) is refined
	 * oil. It goes into the boat out if she burns it, lies within a short row of the post, and has room for all of it;
	 * else into a jerrycan in the bag; else into what room her tank has. False if none of it could be taken (an electric
	 * boat and two cans carried, or a full tank and two cans), and then the post charges nothing.
	 *
	 * The villages' own line is `const refuel: ((litres: number) => boolean) | null = null`, above this in the closure:
	 * where the two meet it becomes `const refuel = (litres: number) => villageFuel(litres)`, called only once talking.
	 */
	const villageFuel = (litres: number) => {
		if (mode.creative || !(litres > 0)) return false;
		const own = tugs[0];
		const energy = ENERGY[me.vessel];
		const near = own?.placed && (me.aboard === 0 || Math.hypot(own.x - me.x, own.z - me.z) < 12);
		const tank = tankOf(me.vessel);
		const room = near && energy.drive === "liquid" ? energy.holds - litresIn(tank) : 0;
		let took = 0;
		if (room >= litres) took = fill(me.vessel, tank, "oil", litres);
		else if (litres >= CAN && cans.bio + cans.oil < CANS_MOST) took = takeFuel("oil", litres, "can");
		else if (room >= 1) took = fill(me.vessel, tank, "oil", litres);
		if (took > 0) {
			dirty = true;
			audio.pour();
		}
		return took > 0;
	};
	/**
	 * H at the helm, low or dry and away from home: a salvage tug takes the boat's line and brings her in to the
	 * raft, for a callout and so much a hundred metres. Whoever cannot pay it all pays what they have.
	 */
	const towHome = () => {
		const tug = tugs[0];
		if (!tug || mode.creative || ENERGY[me.vessel].drive === "wind") return audio.deny();
		if (tankLevel(me.vessel, tankOf(me.vessel)) >= LOW) {
			audio.deny();
			return ui.news("She has enough to get home on", "bad");
		}
		if ((tug.depth ?? 0) > 0.05 || (tug.alt ?? 0) > 0) return audio.deny();
		const home = homeSpot();
		const [dx, dz] = [tug.x - home.x, tug.z - home.z];
		const far = Math.hypot(dx, dz);
		if (far < 3.4) {
			audio.deny();
			return ui.news("She is home", "bad");
		}
		pass(1.2);
		// She is left lying off the base on the side she was brought in from, bow to it.
		Object.assign(tug, { x: home.x + (dx / far) * 2.6, z: home.z + (dz / far) * 2.6, heading: Math.atan2(-dz, -dx), speed: 0, turn: 0, kx: 0, kz: 0, called: null, roll: 0 });
		tug.boat.moveTo(tug.x, tug.z);
		tug.boat.face(-tug.heading);
		if (!above) follow.face(tug.heading, helmOf(me.vessel).look);
		audio.horn();
		dirty = true;
		ui.news("A salvage tug brought her in", "good");
	};
	/** E away from the boat: she comes. One that is dry cannot, and is brought by a salvage tug; the skiff always can, on her panel or her oars. */
	const whistle = (own: (typeof tugs)[number]) => {
		const energy = ENERGY[me.vessel];
		const dry = !mode.creative && energy.drive !== "wind" && me.vessel !== "skiff" && tankLevel(me.vessel, tankOf(me.vessel)) <= 0.001;
		own.called = { x: me.x, z: me.z };
		audio.horn();
		return ui.news(dry ? `The ${boatWord()} is dry: a salvage tug brings her` : `${VESSELS[me.vessel].name} coming`, "good");
	};
	/** Every frame: the sun on a panel and the shore lead on a battery, for every boat nobody is driving; and the raft's pump while it runs. */
	const fuelTick = (dt: number) => {
		if (mode.creative) return;
		const sun = sunNow();
		const own = tugs[0];
		const powered = flow.powerMade > flow.powerUsed;
		for (const id of VESSEL_ORDER) {
			if (ENERGY[id].drive !== "electric" || !hasBoat(id)) continue;
			const lying = spares.find((one) => one.kind === id);
			// The one out is run by its own helm while somebody is at it; one put away is at the raft.
			if (id === me.vessel) {
				if (me.aboard !== 0 && own?.placed) runMotor(id, tankOf(id), 0, dt, { sun, shore: shoreFor(id, own.x, own.z) });
			} else runMotor(id, tankOf(id), 0, dt, { sun, shore: lying ? shoreFor(id, lying.x - adrift.x, lying.z - adrift.z) : powered ? SHORE : 0 });
		}
		if (!pumping) return;
		const tug = tugs[0];
		if (!tug || me.aboard !== 0 || !atQuay(tug) || ENERGY[me.vessel].drive !== "liquid") return stopPump();
		let left = PUMP * dt;
		for (const kind of FUEL_KINDS) {
			const took = fill(me.vessel, tankOf(me.vessel), kind, Math.min(left, fuelStore[kind]));
			fuelStore[kind] -= took;
			pumped[kind] += took;
			left -= took;
		}
		if (ENERGY[me.vessel].holds - litresIn(tankOf(me.vessel)) < 0.01 || fuelStore.oil + fuelStore.bio < 0.01) stopPump();
	};
	/** For tests and the chart: what is in the boat out, how far it goes, and what the motor is doing. */
	const fuelDebug = (tug: (typeof tugs)[number]) => {
		const tank = tankOf(me.vessel);
		const range = rangeOf(me.vessel, tank, { sun: sunNow(), laden: false, tuned: tunedNow() });
		return { drive: ENERGY[me.vessel].drive, level: mode.creative ? 1 : tankLevel(me.vessel, tank), bio: tank.bio, oil: tank.oil, kwh: tank.kwh, range: Number.isFinite(range) ? range * METRE : null, dead: motorNow.dead, rowing: motorNow.rowing, limp: motorNow.limp, solar: motorNow.solar, throttle: motorNow.level, pumping, shore: shoreFor(me.vessel, tug.x, tug.z), sun: sunNow(), store: { ...fuelStore }, cans: { ...cans } };
	};
	/** Boats left lying on the water when another was taken out away from the raft, in the world's frame: each can be swum to and boarded again. */
	const spares: { kind: VesselId; x: number; z: number; heading: number; boat: ReturnType<typeof createBoat> }[] = [];
	const placeFleet = () => {
		for (const one of spares) {
			one.boat.moveTo(one.x - adrift.x, one.z - adrift.z);
			one.boat.face(-one.heading);
		}
	};
	/** A boat lying within a climb of the swimmer, nearer than their own. */
	const spareNear = () => {
		if (!me.wet || me.aboard >= 0) return null;
		const own = tugs[0];
		const mine = own?.placed && own.upset === undefined ? Math.hypot(own.x - me.x, own.z - me.z) : Infinity;
		let best: (typeof spares)[number] | null = null;
		let d = Math.min(mine, 1.5);
		for (const one of spares) {
			const far = Math.hypot(one.x - adrift.x - me.x, one.z - adrift.z - me.z);
			if (far < d) [best, d] = [one, far];
		}
		return best;
	};
	/** The colonist's boat becomes one that was lying: the one they had lies where it was. */
	const takeSpare = (spare: (typeof spares)[number]) => {
		const tug = tugs[0];
		if (!tug) return;
		const left = { kind: me.vessel, x: tug.x + adrift.x, z: tug.z + adrift.z, heading: tug.heading, boat: tug.boat };
		left.boat.sink(0);
		left.boat.pitch(0);
		left.boat.trim(0, 0);
		spares.splice(spares.indexOf(spare), 1, left);
		Object.assign(me, { vessel: spare.kind, crane: null, lift: null, trawl: false, boom: 0 });
		ownKind = spare.kind;
		Object.assign(tug, { x: spare.x - adrift.x, z: spare.z - adrift.z, heading: spare.heading, speed: 0, turn: 0, kx: 0, kz: 0, alt: 0, y: undefined, vy: 0, air: 0, depth: 0, upset: undefined, roll: 0, called: null, boat: spare.boat });
		placeFleet();
	};
	const changeBoat = (to?: VesselId, anywhere = false) => {
		const tug = tugs[0];
		const next = to ?? nextVessel();
		if (!tug || me.aboard !== 0 || !next || (!anywhere && !canChange(tug))) return audio.deny();
		const lying = spares.find((one) => one.kind === next);
		// Away from the raft the boat left is left lying, and the new one put out beside it: there can be a tug, a sub and
		// a seaplane all out at once. At the raft one is put away for the other, as before.
		const beside = { x: tug.x - Math.sin(tug.heading) * 1.5, z: tug.z + Math.cos(tug.heading) * 1.5 };
		const room = !atQuay(tug) && !anywhere && (ground(beside.x, beside.z) ?? -9) < -0.3 && offBase(beside.x, beside.z) > TUG_ROOM;
		if (lying) takeSpare(lying);
		else if (room) {
			const left = { kind: me.vessel, x: tug.x + adrift.x, z: tug.z + adrift.z, heading: tug.heading, boat: tug.boat };
			left.boat.sink(0);
			left.boat.pitch(0);
			left.boat.trim(0, 0);
			if (spares.length >= 8) spares.shift()?.boat.remove();
			spares.push(left);
			Object.assign(tug, { ...beside, boat: createBoat(scene, next) });
			placeFleet();
		} else {
			tug.boat.remove();
			tug.boat = createBoat(scene, next);
		}
		Object.assign(me, { vessel: next, crane: null, lift: null, trawl: false, boom: 0 });
		ownKind = next;
		pumping = false;
		Object.assign(tug, { alt: 0, y: undefined, vy: 0, air: 0 });
		tug.boat.moveTo(tug.x, tug.z);
		tug.boat.face(-tug.heading);
		tug.depth = 0;
		// At the new helm the view looks over its bow, tipped down so its control is in sight.
		if (!above) follow.face(tug.heading, helmOf(next).look);
		audio.horn();
		ui.news(lying ? `Aboard the ${VESSELS[next].name.toLowerCase()}` : room ? `Out in the ${VESSELS[next].name.toLowerCase()}: the ${VESSELS[left0(spares)].name.toLowerCase()} lies here` : `Out in the ${VESSELS[next].name.toLowerCase()}`, "good");
	};
	const left0 = (list: typeof spares) => list[list.length - 1]?.kind ?? "tug";
	/** What lies on the bottom in front of the sub's claw: within reach of the bow and near its depth. */
	const clawTarget = (tug: (typeof tugs)[number]) => {
		const [x, z] = [tug.x + Math.cos(tug.heading) * 0.45 + adrift.x, tug.z + Math.sin(tug.heading) * 0.45 + adrift.z];
		const find = finds.around(x, z, 0.9, ["bed"]).find((f) => Math.abs(f.y + (tug.depth ?? 0)) < 1.4 && finds.ready(f.id));
		return find ? { find, label: itemName(find.item, find.gives).toLowerCase() } : null;
	};
	/** What the music plays to, and how full: a celebration at the end, a storm, under the water, out on a boat, night, the town, or the harbour. */
	const moodNow = (night: number): ["festival" | "storm" | "below" | "sailing" | "night" | "town" | "harbour", number] => {
		const tug = tugs[me.aboard];
		// Well under the water a storm is somebody else's: the music goes below with the diver.
		const deep = Math.max(me.wet ? me.depth : 0, tug?.depth ?? 0);
		if (weather === "Storm" && deep <= 1) return ["storm", 0.7];
		if (below || (me.wet && me.depth > 0.3) || (tug?.depth ?? 0) > 0.3) return ["below", 0.5];
		if (tug && Math.abs(tug.speed) > 0.6) return ["sailing", Math.min(1, Math.abs(tug.speed) / 3)];
		if (night > 0.6) return ["night", 0.4];
		return ["harbour", 0.5];
	};
	/** The tracked mission as the goal line shows it: its title, and its next step with how far along it is. Null with none in hand. */
	const missionGoal = () => {
		const next = life.goal();
		return next && { label: "", chapter: `Mission · ${next.title}`, items: [{ label: `${next.objective}${next.count ? ` · ${next.count}` : ""}`, done: next.ready }] };
	};
	/** The village the colonist is in or beside, and a cache within reach of their hand. In the world's frame. */
	const villageHere = () => {
		const at = tugs[me.aboard] ?? me;
		const [wx, wz] = [at.x + adrift.x, at.z + adrift.z];
		const near = villages.near(wx, wz, VILLAGE_FOUND)[0] ?? null;
		if (!near) return null;
		const cache = me.aboard < 0 ? (near.loot.find((c) => !villageLog.taken.has(c.id) && Math.hypot(c.x - wx, c.z - wz) < CACHE_REACH) ?? null) : null;
		return { village: near.village, cache };
	};
	/** A far sea's own store within reach of the colonist, on foot or in the water, that has not been emptied: the temple, the altar, a ship's hold. */
	const hoardsTaken = new Set<string>(world.hoards ?? []);
	/** What is still in a store begun on: more than a bag holds is left for another trip. */
	const hoardsLeft = new Map<string, Record<string, number>>(Object.entries(world.hoardsLeft ?? {}));
	const hoardHere = () => {
		if (me.aboard >= 0) return null;
		const [wx, wz] = [me.x + adrift.x, me.z + adrift.z];
		const mark = scenery.marks().find((one) => one.kind === "cache" && HOARDS[one.biome] && !hoardsTaken.has(`${one.biome}/${one.label}`) && Math.hypot(one.x - wx, one.z - wz) < one.r + 1.5);
		if (!mark) return null;
		const key = `${mark.biome}/${mark.label}`;
		const hoard = HOARDS[mark.biome] as (typeof HOARDS)[string];
		return { mark, key, hoard, left: hoardsLeft.get(key) ?? Object.fromEntries(hoard.items) };
	};
	const takeHoard = () => {
		const here = hoardHere();
		if (!here) return false;
		if (kit().carry - carried() <= 0) {
			ui.news("The bag is full", "bad");
			audio.deny();
			return true;
		}
		const first = !hoardsLeft.has(here.key);
		const got: string[] = [];
		const left: Record<string, number> = {};
		for (const [item, n] of Object.entries(here.left)) {
			const add = put(item as ItemId, n);
			if (add > 0) got.push(`${add} ${itemName(item as ItemId, add).toLowerCase()}`);
			if (n - add > 0) left[item] = n - add;
		}
		if (Object.keys(left).length) hoardsLeft.set(here.key, left);
		else {
			hoardsLeft.delete(here.key);
			hoardsTaken.add(here.key);
		}
		world.hoards = [...hoardsTaken];
		world.hoardsLeft = Object.fromEntries(hoardsLeft);
		hand.play("grab", 0.4);
		audio.seat();
		ui.news(`${here.mark.label}: ${got.join(", ")}${Object.keys(left).length ? "; more is left" : ""}`, "good");
		if (first) renown.gain(here.hoard.renown, here.mark.label);
		dirty = true;
		return true;
	};
	/** Finding a village for the first time: its name and its story, on a card, and something for the finding. */
	const visitVillages = () => {
		const here = villageHere();
		if (!here || villageLog.seen.has(here.village.id) || telling || fade || life.talking()) return;
		villageLog.seen.add(here.village.id);
		dirty = true;
		audio.village();
		renown.gain(5, `Found ${here.village.name}`);
		life.arrive(here.village);
	};
	/** Takes the cache in reach: what is in it goes into the bag, as far as there is room. */
	const takeCache = () => {
		const here = villageHere();
		if (!here?.cache) return false;
		for (const [item, n] of here.cache.items) put(item, n);
		villageLog.taken.add(here.cache.id);
		villages.take(here.cache.id);
		hand.play("grab", 0.4);
		audio.seat();
		ui.news(`From the cache: ${here.cache.items.map(([item, n]) => `${n} ${itemName(item, n).toLowerCase()}`).join(", ")}`, "good");
		dirty = true;
		return true;
	};
	/**
	 * How another player's helm is drawn, from what the network tells of them: the rudder from how fast their heading
	 * turns, a dinghy's boom as the wind here sets it (and so the side its helm sits out on), and the clock it was last
	 * worked out by.
	 */
	type PeerHelm = { heading: number; at: number; turn: number; boom: number; swing: number };
	/** Puts another player at the helm of the boat they are drawn in, as the colonist's own is drawn: the same pose. */
	const crewPeer = (drawn: { crew?: Body | null; helm?: PeerHelm }, boat: ReturnType<typeof createBoat>, kind: VesselId, peer: PeerSeen, at: { heading: number; y: number }, now: number) => {
		drawn.crew ??= bodies.body(peer.tint, lookOf(peer.look));
		const helm = (drawn.helm ??= { heading: at.heading, at: now, turn: 0, boom: 0, swing: 1 });
		const dt = Math.min(0.25, Math.max(1e-3, (now - helm.at) / 1000));
		const rate = Math.atan2(Math.sin(at.heading - helm.heading), Math.cos(at.heading - helm.heading)) / dt;
		helm.turn += (Math.max(-1, Math.min(1, rate / 0.6)) - helm.turn) * Math.min(1, dt * 5);
		Object.assign(helm, { heading: at.heading, at: now });
		if (VESSELS[kind].sails) {
			const sail = pointOfSail(at.heading, windNow().from);
			helm.boom += (sail.boom - helm.boom) * Math.min(1, dt * 2.5);
			boat.trim(helm.boom, Math.sign(helm.boom) * 0.12 * sail.share);
		}
		const side = Math.abs(helm.boom) > 0.3 ? (helm.boom > 0 ? -1 : 1) : Math.sign(helm.swing) || 1;
		helm.swing += (side - helm.swing) * Math.min(1, dt * 2.5);
		boat.steer(helm.turn, side);
		const seat = boat.helm(helm.swing);
		// Lifted on the swell as the hull is (a sub under water feels less of it).
		const share = kind === "sub" ? subRide(-at.y, calm) : 1;
		if (seat) for (const v of [seat.eye, seat.body?.at, seat.right?.at, seat.left?.at]) if (v) v.y += raft.heightAt(v.x, v.z, 1) * share;
		drawn.crew.group.visible = holdHelm(drawn.crew, boat, seat);
	};
	/** The other players on the network, as drawn: see `showPeers`. */
	const peers = new Map<string, { kind: VesselId | null; boat: ReturnType<typeof createBoat> | null; figure: ReturnType<typeof bodies.body> | null; tool?: string | null; crew?: Body | null; helm?: PeerHelm; parked?: { kind: string; boat: ReturnType<typeof createBoat> } | null; beacon?: THREE.Mesh | null; glide: Glide }>();
	const dropPeer = (drawn: { boat: ReturnType<typeof createBoat> | null; figure: ReturnType<typeof bodies.body> | null; crew?: Body | null; parked?: { boat: ReturnType<typeof createBoat> } | null; beacon?: THREE.Mesh | null }, id?: string) => {
		drawn.boat?.remove();
		if (id) drawn.parked?.boat.remove();
		if (id && drawn.beacon) scene.drop(drawn.beacon);
		if (drawn.figure) bodies.drop(drawn.figure);
		if (drawn.crew) bodies.drop(drawn.crew);
		if (id) dropBuild(id);
	};
	let spy: { x: number; y: number; z: number; tx: number; ty: number; tz: number; ride: { x: number; z: number; ax: number; az: number } | null } | null = null;
	const spyView = (cam: THREE.PerspectiveCamera) => {
		if (!spy) return;
		// Fixed in the world; or, riding with the colonist's boat, moved as she has moved (and drifted, with the town) since it was set.
		const own = tugs[0];
		const [mx, mz] = spy.ride && own ? [own.x - spy.ride.x - spy.ride.ax, own.z - spy.ride.z - spy.ride.az] : [-adrift.x, -adrift.z];
		cam.position.set(spy.x + mx, spy.y, spy.z + mz);
		cam.up.set(0, 1, 0);
		cam.lookAt(spy.tx + mx, spy.ty, spy.tz + mz);
	};
	// A game left alone shows itself off: after three quarters of a minute with no key, touch or move of the pointer the
	// eye goes slowly round the colonist, out and in and up and down as it goes, until the player comes back.
	const IDLE_AFTER = 45;
	let touched = performance.now();
	let touring = false;
	const stir = () => {
		touched = Math.max(touched, performance.now());
		if (!touring) return;
		touring = false;
		spy = null;
	};
	const STIRS = ["keydown", "pointerdown", "pointermove", "wheel", "touchstart"] as const;
	for (const heard of STIRS) addEventListener(heard, stir, { passive: true, capture: true });
	const tour = () => {
		// (Not under a test's hand, nor over a view a test has posed.)
		if (navigator.webdriver || (spy && !touring)) return;
		const idle = (performance.now() - touched) / 1000 - IDLE_AFTER;
		if (idle < 0) return;
		touring = true;
		const [cx, cz] = [me.x + adrift.x, me.z + adrift.z];
		const under = me.wet && me.depth > 1;
		const turn = idle * 0.085;
		const out = under ? 3 + Math.sin(idle * 0.06) : 8 + 3.5 * Math.sin(idle * 0.045);
		const high = under ? -me.depth + 0.5 + 0.4 * Math.sin(idle * 0.08) : 1.6 + 2.6 * (0.5 - 0.5 * Math.cos(idle * 0.06));
		spy = { x: cx + out * Math.cos(turn), y: high, z: cz + out * Math.sin(turn), tx: cx, ty: under ? -me.depth : 0.5, tz: cz, ride: null };
	};
	const beaconShape = painted(new THREE.OctahedronGeometry(0.06, 0).scale(0.7, 1.3, 0.7), [1, 0.86, 0.5]);
	const beaconPaint = scene.shader(STILL, FRAGMENT);
	/** The town as the others were last told of it, and when. */
	let townSaid: { at: number; dx: number; dz: number; text: string; base: { x: number; z: number; town: Town; mk?: number; mods?: Mods } } | null = null;
	/** What has been built freely, as the others were last sent it, and when. */
	let modsSaid: { at: number; stamp: number; mods: Mods } | null = null;
	/** What goes with a town's message of what is built on the grid: which build it is, every time; the build itself when it is another, and every few seconds for whoever has just come. */
	const saidMods = (): { mk?: number; mods?: Mods } => {
		if (!kitWorks.size()) return {};
		// The build is packed again only when it has been changed. Its key is made from what it is (`modsKey`), not from
		// the count of changes, which starts from nought whenever a base is opened: a friend who has one base's build
		// is not left looking at it after the view has gone to another.
		const stamp = kitWorks.stamp();
		if (modsSaid && modsSaid.stamp === stamp && time - modsSaid.at < 4) return { mk: modsSaid.mods.k };
		let mods = modsSaid?.stamp === stamp ? modsSaid.mods : null;
		if (!mods) {
			const o: [number, number] = [-(world.bases[index]?.at.x ?? 0), -(world.bases[index]?.at.z ?? 0)];
			const all = kitWorks.all().slice(0, MODS_MOST);
			const d = all.flatMap((one) => [one.at[0], one.at[1], one.at[2], packPart(one)]);
			// Where there are structures besides the first, each one's frame and which each part is in; else as before there were any.
			const many = all.some((one) => one.s !== 0);
			const f = many ? kitWorks.list().flatMap((st) => (st.id && st.blocks.size ? [st.id, st.frame.x, st.frame.z, st.frame.yaw] : [])) : [];
			const which = many ? all.map((one) => one.s) : [];
			mods = many ? { k: modsKey(o, [...d, ...f, ...which]), o, d, f, s: which } : { k: modsKey(o, d), o, d };
		}
		modsSaid = { at: time, stamp, mods };
		return { mk: mods.k, mods };
	};
	const planted: PeerSeen[] = [];
	/** E boards the boat, whistles for it or steps off. */
	const act = (what: Act) => {
		if (what === "bag" || what === "map" || what === "tech") return;
		// Asked for in the middle of a vault or a climb, it is kept: done as they land, if they land within a moment.
		if (!fade && me.move && me.asleep < 0) asked = { what, at: time };
		if (fade || me.move || me.asleep >= 0) return;
		// Building is done on foot, in the water and under it alike.
		// With the bar out, or looking below: another drone; and below with nothing in hand, the view goes with one.
		if (what === "fish" && below && me.aboard < 0 && !building) return followNext();
		// A blow at a squid within reach sends it off whatever it has hold of.
		if (me.wet && me.aboard < 0 && (what === "counter" || what === "hook" || what === "fish") && rovFleet.scare(me.x, -me.depth, me.z)) {
			hand.play(living.held() === "spear" ? "thrust" : "swing", 0.28);
			return ui.news("The squid lets go and jets away", "good");
		}
		// A tap on the work word: a stroke or two of the tool in hand, as a click on the scene gives.
		if (what === "work") return seedHeld ? void sowHeld() /* landbuild */ : workTool && me.aboard < 0 ? void (working.until = time + 0.5) : audio.deny();
		if (what === "place") return me.aboard < 0 ? placeBlock() : audio.deny();
		if (what === "dig") return me.aboard < 0 ? digBlock() : audio.deny();
		if (me.aboard >= 0 && myth.cue() && (what === "counter" || what === "hook")) return fendArm();
		if (what === "counter" || (me.wet && fight.cue && (what === "hook" || what === "fish"))) return strike();
		// Somebody on the decks to talk to: E has a word with them, even beside a cache (F opens that).
		if (what === "use" && me.aboard < 0 && !me.wet && life.use()) return;
		if ((what === "fish" || what === "use") && me.aboard < 0 && !me.wet && villageHere()?.cache && takeCache()) return;
		if ((what === "fish" || what === "use") && hoardHere() && takeHoard()) return;
		// At a fish pen or a dredge, on its deck or swimming by it, F takes in what waits in it.
		if (what === "fish" && me.aboard < 0 && haulHopper()) return;
		if (what === "boat") {
			changeBoat();
			return;
		}
		// At the helm G fills the tank (from the raft beside her, or a can aboard) and H whistles for a tow home; on
		// the raft G fills a can at the fuel point and K runs the still.
		if (what === "feed" && me.aboard === 0) return fillUp();
		if (what === "hold" && me.aboard === 0) return towHome();
		if (what === "feed" && atFuelPoint()) return fillCan();
		if (what === "make" && stillFirst()) return pressFuel();
		// In a game with friends that allows it, F at the helm soaks: a water cannon, a flare from the air, or a Be-200's load.
		if (what === "fish" && me.aboard === 0 && arena && tugs[0] && fire(tugs[0])) return;
		if (what === "fish" && me.aboard === 0 && VESSELS[me.vessel].scoops) {
			const tug = tugs[0];
			if (!tug || !dropWater(tug)) return audio.deny();
			return;
		}
		if (what === "fish" && me.aboard === 0 && me.vessel === "sub") {
			const tug = tugs[0];
			const got = tug && (tug.depth ?? 0) > 0.3 ? clawTarget(tug) : null;
			if (!got) return audio.deny();
			pocket(got.find, 0, true);
			return;
		}
		if ((what === "arm" || what === "trawl") && me.aboard >= 0 && me.vessel !== "tug") return audio.deny();
		if (what === "tool") {
			[workTool, seedHeld] = [null, null];
			const held = living.cycle();
			syncKit();
			hand.play("raise", 0.3);
			return ui.news(held ? `In hand: ${nodeOf(held)?.name ?? held}` : "Bare hands");
		}
		if (what === "telescope") {
			if (!scopeCan()) return audio.deny();
			scope.latched = !(scope.latched || scope.held);
			return;
		}
		if (what === "light") {
			if (me.wet) return audio.deny();
			const on = living.light();
			syncKit();
			if (!on) return;
			hand.play("raise", 0.5);
			audio.flare();
			const burning = living.burning();
			return ui.news(`${burning?.id === "lamp" ? "The lamp" : "The torch"} is lit: ${Math.round(burning?.seconds ?? 0)} s`, "good");
		}
		if (what === "fire") return layFire();
		if (what === "sleep") return sleep();
		// Looking at a machine, K raises it a mark where it stands.
		if (what === "make" && machineAimed()) return upgradeAimed();
		// At a drone dock (the cradle in the middle of the starter raft, or a Drone dock built at the water's edge), K builds a drone.
		if (what === "make" && dockHere() && !atBench()) return buyDrone();
		if (what === "make") return make();
		if (what === "horn") {
			if (!me.wet || !living.owned("horn") || time - horned < 120) return audio.deny();
			horned = time;
			audio.conch();
			ui.heard?.("conch");
			creatures.summon();
			return ui.news(`The conch carries: the ${creatures.pod().kind}s will come`, "good");
		}
		if (what === "trawl") {
			if (me.aboard < 0 || !living.owned("boatNet")) return audio.deny();
			me.trawl = !me.trawl;
			audio.castOff();
			return ui.news(me.trawl ? "Trawl shot: drag it through a shoal" : "Trawl hauled", "good");
		}
		if (what === "arm") {
			const tug = tugs[me.aboard];
			if (!tug || !living.owned("boatArm") || me.lift) return audio.deny();
			// X takes the crane in hand, or puts it away.
			if (me.crane) {
				me.crane = null;
				return ui.news("Crane stowed");
			}
			if (Math.abs(tug.speed) > 0.8) {
				audio.deny();
				return ui.news("Stop the tug to work the crane", "bad");
			}
			me.crane = { slew: Math.PI / 2, reach: 0.6 };
			audio.tow();
			return ui.news("At the crane: A D swing it, W S reach out or in, Space drops the hook", "good");
		}
		if (what === "hook" && me.crane && me.aboard >= 0) {
			if (me.lift) return audio.deny();
			const target = craneTarget();
			if (!target) {
				audio.deny();
				return ui.news("Nothing under the hook: swing it over something", "bad");
			}
			me.lift = { id: target.id, crate: target.crate, since: time };
			audio.tow();
			return;
		}
		if (what === "eat") return eat();
		if (what === "stow" && me.aboard === 0 && !(atLocker() && carried() > 0) && cargoAct()) return;
		if (what === "stow") return stow();
		// Not out of a sub that is under: the hatch stays shut.
		if (what === "jump" && me.aboard === 0 && ((tugs[0]?.depth ?? 0) > 0.05 || (tugs[0]?.alt ?? 0) > 0)) return audio.deny();
		if (what === "jump") return jump();
		if (what === "chest") return chestAct();
		if (me.wet) {
			const pod = creatures.pod();
			if (what === "fish") return gather();
			if (what === "dive" && me.depth <= 0.05) return void Object.assign(me, { depth: 0.6, rising: false, towed: false });
			if (what === "rise") return void (me.rising = true);
			if (what === "hold") {
				if (me.towed) return letGo();
				if (!pod.with || pod.far > 1.8) return audio.deny();
				me.towed = true;
				hand.play("grab", 0.4);
				ui.news("On a fin: it goes where you look", "good");
				audio.dolphin();
				return;
			}
			if (what === "feed") {
				if ((body.bag.get("fish") ?? 0) < 1 || !creatures.feed()) return audio.deny();
				draw("fish", 1, false);
				hand.play("throw", 0.4);
				body.friends++;
				audio.dolphin();
				return ui.news(`Fed: the ${pod.kind}s stay longer, and come back sooner`, "good");
			}
			if (what !== "use") return;
			// A boat left lying, nearer than their own: that is the one they climb into.
			const spare = spareNear();
			if (spare) takeSpare(spare);
			const out = wayOut();
			const reach = out && out.d <= 0.001;
			const own = tugs[0];
			if (own && own.upset !== undefined) return out && reach && out.kind === "tug" ? rightBoat(own) : audio.deny();
			if (out && reach && me.depth <= 0.5) return climbOut(out);
			if (!own) return audio.deny();
			// Nothing to climb in reach: whistle, and the tug comes to the water nearest.
			return whistle(own);
		}
		if (what === "feed" && !me.wet) {
			if (!living.fill()) return audio.deny();
			audio.water();
			return ui.news("The lamp is full", "good");
		}
		if (me.ashore && what === "fish") return gather();
		if (me.ashore && what !== "use") return;
		const tug = tugs[me.aboard];
		if (what === "fish") {
			const spot = tug ? null : fishingSpot();
			if (!spot) {
				audio.deny();
				return ui.news("Fish from the edge of a deck, looking out over open water", "bad");
			}
			if (netOut() > 0) return audio.deny();
			// A cast from the raft lands food for the larder; often there is a fish in it for the bag as well.
			if (put("fish", 1)) {
				body.harvested++;
				todo.add("fish");
				todo.add("gathered");
				ui.float("+1 fish in the bag", size.width / 2, size.height * 0.52, "good");
			} else ui.news("Bag full: the catch goes to the larder", "bad");
			return cast(spot.x, spot.z, size.width / 2, size.height * 0.6);
		}
		if (what === "use") {
			if (tug) {
				const shore = shoreSpot(tug);
				if (shore) {
					// Bow on the sand: over it and ashore.
					Object.assign(me, { ...shore, aboard: -1, ashore: true, wet: false, trip: lightOf(cycle) === "day", wx: 0, wz: 0 });
					if (mythGround(shore.x, shore.z) === null) lurkers.landed(shore.x + adrift.x, shore.z + adrift.z);
					Object.assign(tug, { speed: 0, turn: 0, kx: 0, kz: 0, called: null });
					ui.helm(null);
					audio.dock();
					return;
				}
				// Alongside a mooring cleat she is made fast there, and they step up onto the deck it is on.
				const berth = cleatBerth(tug);
				if (!berth) {
					audio.deny();
					return ui.news("Too far from a deck: come alongside a mooring cleat", "bad");
				}
				Object.assign(me, { x: berth.deck.x, z: berth.deck.z, y: berth.deck.y, aboard: -1, wet: false });
				Object.assign(tug, { x: berth.boat.x, z: berth.boat.z, heading: berth.heading, speed: 0, turn: 0, kx: 0, kz: 0, called: null });
				tug.boat.moveTo(tug.x, tug.z);
				tug.boat.face(-tug.heading);
				ui.helm(null);
				audio.dock();
			} else {
				const own = tugs[0];
				if (!own) return audio.deny();
				if (Math.hypot(own.x - me.x, own.z - me.z) > BOARD_REACH) {
					// Too far to step aboard: whistle, and it comes to the water nearest.
					return whistle(own);
				}
				// Boarding from the sand before dark ends a trip ashore.
				if (me.ashore && me.trip && lightOf(cycle) !== "night" && tripped !== day) {
					tripped = day;
					todo.add("trips");
				}
				Object.assign(me, { aboard: 0, ashore: false, trip: false });
				// It casts off from open water, never from on top of a deck.
				Object.assign(own, { speed: 0, turn: 0, kx: 0, kz: 0, called: null });
				follow.face(own.heading, helmOf(me.vessel).look);
				audio.horn();
			}
			return;
		}
	};
	/** A friend rings: ask them over, and if they like what they find they stay, and their family follows. */
	const ring = () => {
		// With a radio mast up they hear of the base sooner, and call twice as often.
		nextCall = time + (45 + Math.random() * 40) * (mastUp() ? 0.5 : 1);
		// Only with a bunk free: a settler has somewhere to sleep.
		const room = builtNow().beds;
		// Nobody ashore hears from the town until it has a mast to call from.
		// In Survival they are castaways who have seen the decks from the rocks: no mast is needed to hear them.
		// Nobody calls where they are asked to keep quiet (as settlersAsk), so a test's clicks are not covered by the card.
		if (telling || calling || room <= settlers || me.wet || me.move !== null || QUERY.get("settlers") === "quiet") return;
		const id = 8000 + Math.floor(Math.random() * 900);
		const who = { id, name: nameOf(id), job: callingOf(id), mood: "happy" as Mood };
		audio.babble("happy");
		calling = true;
		ui.incident({ who, says: "I saw your raft from the rocks. I have not slept in three nights. Is there room?", choices: [{ label: "Come aboard", note: "", dim: false }, { label: "Not now", note: "", dim: false }] }, (n) => {
			calling = false;
			ui.incident(null);
			if (n !== 0) return;
			audio.choose();
			// They come in by boat, look round for a while, and make up their mind.
			const visitor = bodies.body([0.3 + 0.6 * hash(id, 1), 0.3 + 0.5 * hash(id, 2), 0.4 + 0.5 * hash(id, 3)], lookForSeed(id));
			const quayAt = homeSpot();
			// On the starter raft's open half, a step from where the colonist came aboard: its floor, a storey under
			// FREEBOARD, is found under them each frame.
			visitor.group.position.set(quayAt.x + 0.1, FREEBOARD - RISE, quayAt.z - 0.12);
			guests.push({ mesh: visitor, until: time + 25 });
			ui.news(`${who.name} is visiting`, "good");
			timers.after(time, 25 / HURRY, () => {
				if (gone) return;
				const liked = happy() || moodOf(townMood.mood) !== "sad";
				if (liked) {
					settlers += 1;
					census();
					ui.news(`${who.name} is staying`, "good");
					audio.rise();
					settle();
					timers.after(time, 40 / HURRY, () => {
						if (gone) return;
						const kin = 2 + Math.floor(Math.random() * 3);
						settlers += kin;
						census();
						ui.news(`${who.name}'s family has come`, "good");
						audio.rise();
						settle();
					});
				} else {
					ui.news(`${who.name} went home`, "bad");
					audio.hungry();
				}
			});
		});
	};
	/** A hop or a climb under way: where the eye is along it. A hop is one arc; a climb goes up first, then in over the rail. */
	const moveEye = () => {
		const m = me.move;
		if (!m) return { ...eyeAt };
		const u = Math.min(1, Math.max(0, (time - m.since) / m.lasts));
		const ease = (a: number, b: number) => {
			const t = Math.min(1, Math.max(0, (u - a) / (b - a)));
			return t * t * (3 - 2 * t);
		};
		if (m.arc >= 0) {
			// A hop: a short crouch, then the arc.
			const h = hop(u);
			return { x: m.from.x + (m.to.x - m.from.x) * h.across, y: m.from.y + (m.to.y - m.from.y) * h.arc + m.arc * Math.sin(Math.PI * h.arc) - h.dip, z: m.from.z + (m.to.z - m.from.z) * h.across };
		}
		const [across, up] = [ease(0.45, 1), ease(0, 0.75)];
		return { x: m.from.x + (m.to.x - m.from.x) * across, y: m.from.y + (m.to.y - m.from.y) * up, z: m.from.z + (m.to.z - m.from.z) * across };
	};
	let puffs = 0;
	/** Lets go of the dolphin. */
	const letGo = () => {
		me.towed = false;
	};
	/**
	 * One frame in the water. They swim the way they look: along the surface, down when they look down and kick, up when
	 * they look up. Each stroke is a push and a glide on it; the water takes the way off them when they stop, and the air
	 * in them lifts them a little. Space and C trim up and down. Under the surface breath runs down.
	 */
	const swimStep = (dt: number, ix: number, iy: number) => {
		const hungry = body.hunger <= 0;
		const chilled = warmth <= 0;
		const pace = (hungry ? HUNGRY_PACE : 1) * (chilled ? 0.6 : 1) * kit().pace;
		const [yaw, pitch] = [follow.yaw(), follow.pitch()];
		const under = me.depth > 0.05;
		const sprint = iy > CRUISE + 0.05;
		let [wantX, wantY, wantZ] = [0, 0, 0];
		let thrust = 0;
		if (me.towed) {
			if (!creatures.pod().with) letGo();
			else {
				// On a fin: it goes where they look, along the surface.
				[me.hx, me.hz] = [-Math.cos(yaw), -Math.sin(yaw)];
				const speed = TOW * (living.owned("trust") ? 1.33 : 1);
				[wantX, wantY, wantZ] = [me.hx * speed, 1.5, me.hz * speed];
				me.moving = time;
			}
		}
		if (!me.towed) {
			const n = Math.hypot(ix, iy);
			if (n > 0.05 && !me.work) {
				const ahead = iy > 0.05 ? (sprint ? 1 : 0.72) : iy < -0.05 ? -0.45 : 0;
				const side = ix * 0.5;
				// A heavy sea is hard going on top; under it the water is quiet.
				const top = (under ? DIVE * 1.3 : SWIM * 1.6 * inWeather(STORM.swim, weather)) * pace;
				// On the surface ahead is along the water, until they look well down and kick: then they go under.
				const steep = under || (pitch > 0.3 && ahead > 0);
				const level = steep ? Math.cos(pitch) : 1;
				wantX = (-Math.cos(yaw) * level * ahead + Math.sin(yaw) * side) * top;
				wantZ = (-Math.sin(yaw) * level * ahead - Math.cos(yaw) * side) * top;
				wantY = steep ? -Math.sin(pitch) * ahead * top : 0;
				if (wantY < 0) wantY *= living.sink();
				thrust = Math.min(1, Math.abs(ahead) + Math.abs(side));
				me.moving = time;
			}
			const lift = me.rising ? 1 : me.up;
			if (lift && (under || lift < 0)) {
				wantY += lift * DIVE * pace * (lift > 0 ? 1.5 : 1.1 * living.sink());
				thrust = Math.max(thrust, 0.6);
			}
			if (me.rising && (Math.abs(me.up) > 0.1 || !under)) me.rising = false;
			// Left alone under water, the air in them lifts them slowly.
			if (under && thrust === 0 && living.floats()) wantY += 0.09;
		}
		// Stroke and glide.
		if (thrust > 0) me.stroke += dt * (sprint ? 1.45 : 1.05);
		const beat = Math.max(0, Math.sin(me.stroke * Math.PI * 2));
		const pulse = thrust > 0 ? 0.6 + 1.6 * beat * beat : 1;
		const ease = 1 - Math.exp(-dt / (me.towed ? 0.15 : thrust > 0 ? 0.3 : 0.8));
		// A sea's own current carries a swimmer with it.
		const carried = currentAt(me.x + adrift.x + origin[0], me.z + adrift.z + origin[1]);
		me.vx += (wantX * pulse + carried.vx * 0.6 - me.vx) * ease;
		me.vy += (wantY * pulse - me.vy) * ease;
		me.vz += (wantZ * pulse + carried.vz * 0.6 - me.vz) * ease;
		const [vx, vy, vz] = [me.vx, me.vy, me.vz];
		const fast = Math.hypot(vx, vy, vz);
		me.bob = (under ? 0.008 : 0.016) * Math.sin(me.stroke * Math.PI * 2) * Math.min(1, fast / 0.6);
		let [nx, nz] = [me.x + vx * dt, me.z + vz * dt];
		let depth = Math.max(0, me.depth - vy * dt);
		// The seabed is a floor; so is land where it shelves under the water, and its flank is a wall.
		// The side of a hole dug in the bottom is a wall: down in it, a swimmer is not lifted up and out of it by swimming
		// at its side, but slides along it.
		// Caves hook: in or going into a tunnel (cut sideways from a pit, say), its rock is the wall and floor (caveSwim), not the pit's.
		const inCave = !!caveRef && (caveRef.caves.carvedAt(nx + adrift.x, -depth, nz + adrift.z) || caveRef.caves.carvedAt(me.x + adrift.x, -me.depth, me.z + adrift.z));
		if (!inCave && digField.size && (digField.at(nx + adrift.x, nz + adrift.z) < -0.01 || digField.at(me.x + adrift.x, me.z + adrift.z) < -0.01)) {
			const clear = (x: number, z: number) => -depth >= solidUnder(x, z) + 0.08;
			if (!clear(nx, nz)) {
				if (clear(nx, me.z)) [nz, me.vz] = [me.z, 0];
				else if (clear(me.x, nz)) [nx, me.vx] = [me.x, 0];
				else [nx, nz, me.vx, me.vz] = [me.x, me.z, 0, 0];
			}
		}
		const bed = -floorAt(nx + adrift.x, nz + adrift.z) - 0.12;
		if (depth > bed && !inCave) {
			depth = bed;
			me.vy = Math.max(0, me.vy);
		}
		// Under the water the land's flank goes on down to the seabed: as much a wall as its shore.
		// Caves (caves.ts) hook: in a tunnel the rock round the swimmer is wall, floor and roof, not the ground's top.
		const caving = caveSwim(nx, depth, nz);
		if (caving) [nx, depth, nz] = caving;
		const land = caving ? null : (ground(nx, nz) ?? landBottom(nx, nz));
		if (land !== null) {
			if (-depth < land - 0.35) {
				[nx, nz] = [me.x, me.z];
				me.vx = me.vz = 0;
			} else {
				depth = Math.min(depth, Math.max(0, -land - 0.06));
				if (depth <= 0.05 && land > WADE) {
					// Shallow enough to stand: they wade out, keeping the way they had.
					Object.assign(me, { x: nx, z: nz, wet: false, ashore: true, depth: 0, rising: false, towed: false, trip: lightOf(cycle) === "day", wx: me.vx * 0.6, wz: me.vz * 0.6, vx: 0, vy: 0, vz: 0, work: null });
					if (mythGround(nx, nz) === null) lurkers.landed(nx + adrift.x, nz + adrift.z);
					audio.water();
					return;
				}
			}
		}
		// A hull cannot be swum through: along it on the surface, under it from below.
		if (depth < HULL && hullAt(nx, nz)) {
			if (!hullAt(nx, me.z)) {
				nz = me.z;
				me.vz = 0;
			} else if (!hullAt(me.x, nz)) {
				nx = me.x;
				me.vx = 0;
			} else if (me.depth >= HULL - 0.01) {
				depth = HULL;
				me.vy = Math.min(0, me.vy);
				// Coming up under the town, they are carried out along the hull toward open water.
				if (vy > 0) {
					const b = raft.bounds();
					const off = Math.hypot(nx - b.x, nz - b.z);
					const [ux, uz] = off > 0.05 ? [(nx - b.x) / off, (nz - b.z) / off] : [1, 0];
					[nx, nz] = [nx + ux * SWIM * 1.5 * dt, nz + uz * SWIM * 1.5 * dt];
				}
			} else {
				[nx, nz] = [me.x, me.z];
				me.vx = me.vz = 0;
			}
		}
		living.practise("swim", Math.hypot(nx - me.x, nz - me.z, depth - me.depth));
		Object.assign(me, { x: nx, z: nz, depth });
		if (fast > 0.1) me.facing = Math.atan2(vx, vz);
		if (under && depth <= 0.05) {
			// Through the surface: a breath, and the water closing behind.
			me.depth = 0;
			me.vy = 0;
			me.rising = false;
			audio.breath();
			scene.ripple(me.x, me.z, 0.5);
		}
		if (!under && depth > 0.05) {
			audio.plunge(0.5);
			bodies.breathe(eyeAt.x, -0.05, eyeAt.z, 6, 0.6);
			exhale = 1.2;
		}
		if (me.depth > 0.05) {
			living.practise("dive", dt);
			// Air let go as they swim: more of it when they work hard, and a stream when it is nearly gone.
			exhale -= dt;
			if (exhale <= 0) {
				exhale = body.breath < BREATH_LOW ? 0.3 : sprint && thrust > 0 ? 0.7 : 1.6;
				// Let go at the corner of the mouth, to one side and then the other, and small: a breath never rises across what is being looked at (a shark coming in, least of all).
				puffs++;
				const side = puffs % 2 ? 0.085 : -0.085;
				bodies.breathe(eyeAt.x - Math.cos(yaw) * 0.03 + Math.sin(yaw) * side, eyeAt.y - 0.08, eyeAt.z - Math.sin(yaw) * 0.03 - Math.cos(yaw) * side, body.breath < BREATH_LOW ? 1 : 2, 0.45);
			}
			const before = body.breath;
			const pod = creatures.pod();
			const rate = (hungry ? HUNGRY_BREATH : 1) * (sprint && thrust > 0 ? 1.35 : 1) * living.breathRate() * (chilled ? 1.3 : 1);
			if (pod.guards) {
				// With the pod close they are nudged up for air between strokes: breath lasts, and with its trust comes back.
				body.breath = living.owned("trust") ? Math.min(kit().breath, body.breath + 1.5 * dt) : Math.max(0, body.breath - dt * rate * 0.35);
				if (!podAir) ui.news(`The ${pod.kind}s stay close: your breath lasts`, "good");
				podAir = true;
			} else {
				podAir = false;
				body.breath = Math.max(0, body.breath - dt * rate);
			}
			if (before > BREATH_LOW && body.breath <= BREATH_LOW) {
				audio.gasp();
				ui.heard?.("gasp");
				ui.news(`Breath low: ${BREATH_LOW} s`, "bad");
			}
			if (body.breath <= 0) {
				// With the pod about, they are pushed up to the air; without, it costs a life.
				if (pod.guards) {
					body.breath = 2.5;
					me.rising = true;
					me.up = 0;
					ui.news(`The ${pod.kind}s push you to the surface`, "good");
					audio.dolphin();
				} else loseLife("drowned");
			}
		} else body.breath = Math.min(kit().breath, body.breath + BREATH_BACK * inWeather(STORM.air, weather) * dt);
	};
	/** How fast the legs go for a push on the stick: a walk for W, a run for Shift. */
	const legs = (ix: number, iy: number) => 1.25 * Math.min(1, Math.max(Math.min(Math.abs(iy), iy < 0 ? CRUISE : 1), Math.abs(ix) * CRUISE)) ** 1.8 * living.walkPace() * (body.hunger <= 0 ? HUNGRY_PACE : 1);
	/** One frame on land: up what can be climbed, round what is built, slower through the wash, and into the sea where it deepens. */
	// ── landbuild: planting. Young plants put in the ground ashore or on the seabed grow over the days, drawn instanced. ──
	const plantPieces: PieceSet = new Map();
	const LEAF: Rgb = [0.28, 0.52, 0.2];
	const BARK: Rgb = [0.45, 0.33, 0.2];
	/** A model of the scenery's (flora.ts) as one geometry for the pieces' meshes, `s` across and `tall` high. */
	const sceneryShape = (model: Proto | THREE.BufferGeometry, s: number, tall = s) => {
		let g = model instanceof THREE.BufferGeometry ? model.clone() : new THREE.BufferGeometry();
		if (!(model instanceof THREE.BufferGeometry)) {
			g.setAttribute("position", new THREE.BufferAttribute(model.position.slice(), 3));
			g.setAttribute("normal", new THREE.BufferAttribute(model.normal.slice(), 3));
			g.setAttribute("aTint", new THREE.BufferAttribute(model.tint.slice(), 3));
		}
		if (g.index) g = g.toNonIndexed();
		return g.scale(s, tall, s);
	};
	/**
	 * A plant's shape at full size, scaled by `k`: built of the kit's own pieces, lit as they are; once grown, the
	 * scenery's own palm and tree (flora.ts) and the scatter's grass, as the wild ones on the islands are drawn.
	 */
	const plantShape = (kind: string, k: number, grown = false) => {
		if (grown && kind === "grass") return flat([() => sceneryShape(grassClump(), 0.16, 0.22)]);
		if (grown && kind === "seagrass") return flat([() => sceneryShape(grassClump(8, 2), 0.1, 0.08)]);
		const h = (n: number) => n * k;
		if (kind === "palm")
			return flat([() => painted(piece(h(0.012), h(0.2), h(0.012), 0, 0, 0), BARK), ...[0, 1, 2, 3, 4].map((n) => () => painted(piece(h(0.09), h(0.006), h(0.022), h(0.04), h(0.195), 0).rotateY((n * Math.PI * 2) / 5), LEAF))]);
		if (kind === "broadleaf") return flat([() => painted(piece(h(0.016), h(0.12), h(0.016), 0, 0, 0), BARK), () => painted(piece(h(0.11), h(0.09), h(0.11), 0, h(0.1), 0), [0.22, 0.45, 0.18])]);
		const tint: Rgb = kind === "seagrass" ? [0.2, 0.5, 0.3] : [0.55, 0.62, 0.3];
		return flat([0, 1, 2, 3, 4, 5].map((n) => () => painted(piece(h(0.004), h(0.05 + 0.01 * (n % 3)), h(0.002), h(0.012) * Math.cos(n), 0, h(0.012) * Math.sin(n)), tint)));
	};
	/** What the plants were last drawn as: redrawn when one is put in, taken from or grows a stage. */
	let plantsDrawn = "";
	/** Grown palms and trees, stamped as the wild ones are (flora.ts `Batch`) and drawn in the land's own look; and how many. */
	let plantTrees: THREE.Mesh | null = null;
	let plantTreesDrawn = 0;
	const tendPlantings = () => {
		const now = day + cycle;
		const seen = sown.plants.map((p) => plantStage(p, now)).join("") + sown.plants.length;
		if (seen === plantsDrawn) return;
		plantsDrawn = seen;
		audio.grown(sown.plants.map((p) => ({ id: `${p.x},${p.z}`, stage: plantStage(p, now), x: p.x - adrift.x, z: p.z - adrift.z }))); // sound
		const lists: PieceLists = new Map();
		const trees = new Batch();
		plantTreesDrawn = 0;
		for (const p of sown.plants) {
			const stage = plantStage(p, now);
			const name = `plant:${p.kind}:${stage}`;
			const k = plantSize(p, p.day + ([0.2, 0.6, 1][stage] ?? 1) * PLANTINGS[p.kind].days);
			const [x, z] = [p.x - adrift.x, p.z - adrift.z];
			const y = PLANTINGS[p.kind].land ? (ground(x, z) ?? solidUnder(x, z)) : solidUnder(x, z);
			if (stage === 2 && (p.kind === "palm" || p.kind === "broadleaf")) {
				// Sized, turned and picked among the few made as the shore's palms and the edge's trees are (scenery.ts).
				const pick = Math.floor(Math.abs(p.x * 97 + p.z * 31) * 1000);
				const k2 = (pick % 997) / 997;
				if (p.kind === "palm") trees.put(flora("palm", pick), x, y - 0.02, z, k2 * Math.PI * 2, 0.9 + 0.6 * k2, 0.9 + 0.6 * k2);
				else trees.put(flora(WARM ? "jungle" : "oak", pick), x, y - 0.02, z, k2 * Math.PI * 2, 0.85 + 0.5 * k2, 0.85 + 0.5 * k2);
				plantTreesDrawn++;
				continue;
			}
			const list = lists.get(name) ?? { make: plantShape(p.kind, k, stage === 2), rows: [] };
			// The scatter's grass is painted pale, to take its ground's green: given the plant's own here.
			const tint: Rgb = stage === 2 && p.kind === "grass" ? [0.62, 0.7, 0.34] : stage === 2 && p.kind === "seagrass" ? [0.24, 0.55, 0.32] : [1, 1, 1];
			list.rows.push({ x, y: y - 0.004, z, turn: Math.floor(Math.abs(p.x * 97 + p.z * 31)) % 4, tint, still: true });
			lists.set(name, list);
		}
		layPieces(plantPieces, lists, -gridAt.x, -gridAt.z);
		if (!plantTrees && plantTreesDrawn) {
			plantTrees = scene.adopt(new THREE.Mesh(new THREE.BufferGeometry(), scene.shader(STILL, GROUND_FRAGMENT)));
			plantTrees.name = "plant:trees";
			plantTrees.frustumCulled = false;
		}
		if (plantTrees) {
			plantTrees.geometry.dispose();
			plantTrees.geometry = trees.geometry();
			plantTrees.visible = plantTreesDrawn > 0;
		}
	};
	/**
	 * Plants a seed of `kind` at a point of the town's frame: on the land for a land plant, on the seabed for seagrass.
	 * Outside Creative it takes a seed from those carried. Says why not, in words; "" when it is in.
	 */
	const plantAt = (kind: string, x: number, z: number): string => {
		if (!isPlantingKind(kind)) return "Nothing to plant";
		const one = PLANTINGS[kind];
		if (!mode.creative && (sown.seeds.get(kind) ?? 0) < 1) return `No ${one.seed.toLowerCase()} to plant`;
		const g = solid.groundAt(x + adrift.x, z + adrift.z);
		const land = ground(x, z);
		const d = 0.03;
		const [ex, ez] = [(ground(x + d, z) ?? g.y) - (ground(x - d, z) ?? g.y), (ground(x, z + d) ?? g.y) - (ground(x, z - d) ?? g.y)];
		const why = plantRefused(kind, { land, bed: g.y, slope: Math.hypot(ex, ez) / (2 * d), rock: g.layer === "bedrock" || g.layer === "stone" || walled(x, z), warm: WARM ? 1 : climate.id === "polar" ? 0.1 : 0.5, covered: builtOver(x, z), taken: scenery.solid(x + adrift.x, z + adrift.z) || sown.plants.some((p) => Math.hypot(p.x - adrift.x - x, p.z - adrift.z - z) < 0.03) });
		if (why) return PLANT_WHY[why];
		if (sown.plants.length >= 400) return "That is as much as one person tends";
		if (!mode.creative) sown.seeds.set(kind, (sown.seeds.get(kind) ?? 1) - 1);
		sown.plants.push({ kind, x: x + adrift.x, z: z + adrift.z, day: day + cycle });
		worldNet.planted(sown.plants[sown.plants.length - 1]!); // net
		audio.sow(!one.land); // sound
		dirty = true;
		return "";
	};
	/** Takes from a grown plant near a point of the town's frame: what it gives, and it grows back from young. Null if none is grown there. */
	const harvestPlantAt = (x: number, z: number, reach = 0.08) => {
		const now = day + cycle;
		const near = sown.plants.find((p) => plantStage(p, now) === 2 && Math.hypot(p.x - adrift.x - x, p.z - adrift.z - z) < reach);
		if (!near) return null;
		const item = near.kind === "palm" ? "fruit" : near.kind === "broadleaf" ? "wood" : near.kind === "seagrass" ? "kelp" : null;
		// With no room in the bag it is left grown, to be taken from later.
		if (item && put(item, 1) < 1) return "full";
		if (!item) sown.seeds.set(near.kind, (sown.seeds.get(near.kind) ?? 0) + 1);
		near.day = now - PLANTINGS[near.kind].days * 0.4;
		worldNet.reaped(near); // net
		dirty = true;
		return item ?? near.kind;
	};
	/** landbuild: a point a short way ahead of the colonist, where the eyes are turned (the town's frame). */
	const sowSpot = (ahead: number) => {
		const look = scene.camera.getWorldDirection(new THREE.Vector3());
		const flat = Math.hypot(look.x, look.z) || 1;
		return [me.x + (look.x / flat) * ahead, me.z + (look.z / flat) * ahead] as const;
	};
	/** landbuild: whether anything built stands over a point of the town's frame: a floor, a deck, a pier, a roof. */
	const builtOver = (x: number, z: number) => kitWorks.size() > 0 && kitWorks.underfoot(x, z, 99, GRID).top !== null;
	/** landbuild: how far from the colonist a seed can be put in (units: about 4 m). */
	const SOW_REACH = 0.32;
	const sowRay = new THREE.Raycaster();
	/** landbuild: where a look through a point of the screen meets the ground, the land or the seabed (the town's frame); null if it does not, within a few strides. */
	const sowAim = (px: number, py: number) => {
		sowRay.setFromCamera(new THREE.Vector2((px / size.width) * 2 - 1, 1 - (py / size.height) * 2), scene.camera);
		const { origin: o, direction: d } = sowRay.ray;
		for (let t = 0.005; t <= 1.6; t += 0.004) {
			const [x, y, z] = [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t];
			if (y <= solid.groundAt(x + adrift.x, z + adrift.z).y) return { x, z, far: Math.hypot(x - me.x, z - me.z) };
		}
		return null;
	};
	/** landbuild: puts the seed in hand in the ground where the pointer is (the middle of the view without one), or says why not. */
	const sowHeld = (px = size.width / 2, py = size.height / 2) => {
		const kind = seedHeld;
		if (!kind || me.aboard >= 0) return audio.deny();
		const aim = sowAim(px, py);
		const why = !aim || aim.far > SOW_REACH ? "Too far to reach: come closer" : plantAt(kind, aim.x, aim.z);
		if (why) {
			audio.deny();
			return ui.news(why, "bad");
		}
		hand.play("reach", 0.3);
		const left = sown.seeds.get(kind) ?? 0;
		ui.news(mode.creative ? `Planted: ${PLANTINGS[kind].label}` : `Planted: ${PLANTINGS[kind].label} · ${left} ${PLANTINGS[kind].seed.toLowerCase()} left`, "good");
	};
	/** landbuild: picks a seed to plant: the bar's part and the tools are put down for it. */
	const pickSeed = (kind: PlantingKind) => {
		pickWork(null);
		barChoose(-1);
		hold(null);
		tool = null;
		seedHeld = kind;
		const n = sown.seeds.get(kind) ?? 0;
		ui.news(mode.creative || n > 0 ? `In hand: ${PLANTINGS[kind].seed}` : `No ${PLANTINGS[kind].seed.toLowerCase()} carried: gather to find one`, mode.creative || n > 0 ? undefined : "bad");
	};
	for (const kind of PLANTING_KINDS) registerItem({ id: `seed:${kind}`, kind: "other", ref: kind, tab: "natural", label: `${PLANTINGS[kind].seed} (plant ${PLANTINGS[kind].label.toLowerCase()})`, icon: PLANTINGS[kind].icon, keywords: ["seed plant sow grow garden", PLANTINGS[kind].seed.toLowerCase(), PLANTINGS[kind].label.toLowerCase()], pick: () => pickSeed(kind) });
	/** landbuild: takes from a grown plant within reach ahead; whether there was one. */
	const reapSown = () => {
		if (me.aboard >= 0) return false;
		const got = harvestPlantAt(...sowSpot(0.04), 0.1);
		if (!got) return false;
		if (got === "full") {
			audio.deny();
			ui.news("Bag full: stow it on your raft", "bad");
			return true;
		}
		hand.play("grab", 0.3);
		audio.reap(me.wet, got); // sound
		// What it gives is a seed again too, as a wild one's is: a nut from the fruit, a sapling from the wood, a sprig from the kelp.
		const seed = seedFrom(got);
		if (seed) sown.seeds.set(seed, (sown.seeds.get(seed) ?? 0) + 1);
		ui.float(`+1 ${isPlantingKind(got) ? PLANTINGS[got].seed : itemName(got as ItemId)}`, size.width / 2, size.height * 0.56, "good");
		return true;
	};
	/** landbuild: pulls at the wild grass underfoot ashore (sand, open ground, the wood's floor): every third pull comes up a tuft with its roots. Whether there was grass to pull. */
	let tuftPulls = 0;
	const pullTuft = () => {
		if (!me.ashore || me.wet || me.aboard >= 0 || shoreOn !== null) return false;
		const cover = scenery.cover(me.x + adrift.x, me.z + adrift.z);
		if (cover !== Cover.open && cover !== Cover.wood && cover !== Cover.sand) return false;
		hand.play("grab", 0.3);
		if (++tuftPulls % 3) {
			ui.news("Only loose blades: pull again");
			return true;
		}
		sown.seeds.set("grass", (sown.seeds.get("grass") ?? 0) + 1);
		ui.float(`+1 ${PLANTINGS.grass.seed}`, size.width / 2, size.height * 0.56, "good");
		dirty = true;
		return true;
	};
	/** landbuild: the top of what is built that the colonist stands on ashore (a floor laid on the land), or null on the bare land. */
	let shoreOn: number | null = null;
	/** landbuild: the height of the feet ashore: on the land, or on what is built over it. */
	const shoreFeet = () => (shoreOn !== null && me.ashore ? shoreOn : (ground(me.x, me.z) ?? 0));
	const landStep = (dt: number, ix: number, iy: number) => {
		body.breath = Math.min(kit().breath, body.breath + BREATH_BACK * dt);
		// Caves hook: the feet a tunnel's floor is found from, begun again each time they come ashore or are put elsewhere (not after a sleep).
		if (Math.hypot(me.x - walkerFoot.x, me.z - walkerFoot.z) > 0.5) walkerFoot.y = null;
		[walkerFoot.x, walkerFoot.z] = [me.x, me.z];
		const here = ground(me.x, me.z);
		walkerFoot.y = here;
		// landbuild: still on what is built here (a floor, a stair), or off it (taken away, or walked off).
		if (shoreOn !== null) {
			const top = kitWorks.size() ? kitWorks.underfoot(me.x, me.z, shoreOn, GRID).top : null;
			shoreOn = top !== null && Math.abs(top - shoreOn) < 0.22 && top > (here ?? -1) + 0.004 ? top : null;
		}
		if (here === null || (here < WADE - 0.05 && !inPeerRoom(me.x, me.z))) {
			// The land has gone from under them: the town they are measured from has drifted, or the tide of a test.
			Object.assign(me, { ashore: false, wet: true, depth: 0 });
			return;
		}
		const n = Math.hypot(ix, iy);
		let [tx, tz] = [0, 0];
		if (n > 0.05 && !me.work) {
			const yaw = follow.yaw();
			const [dx, dz] = [(-Math.cos(yaw) * iy + Math.sin(yaw) * ix) / n, (-Math.sin(yaw) * iy - Math.cos(yaw) * ix) / n];
			me.moving = time;
			// Knee deep in the wash, the water drags at the legs.
			const speed = legs(ix, iy) * (here < 0.04 ? 0.62 : 1);
			[tx, tz] = [dx * speed, dz * speed];
		}
		const ease = 1 - Math.exp(-dt / (n > 0.05 ? 0.12 : 0.09));
		me.wx += (tx - me.wx) * ease;
		me.wz += (tz - me.wz) * ease;
		const going = Math.hypot(me.wx, me.wz);
		if (going < 0.01) return;
		me.facing = Math.atan2(me.wx, me.wz);
		// What friends have built stops a walker on it as one's own does, at their feet; somebody set down inside it walks out.
		const knee = peerFoot.y + 0.06;
		const stuck = peerBuilds.size > 0 && peerBarred(me.x, knee, me.z, me.x, knee, me.z, true);
		// Straight on; else along whatever is in the way, or round its corner, whichever keeps the most of the way (feel.ts `slideTries`).
		const ways = slideTries(me.wx, me.wz)
			.filter((t) => t.keep > 1e-3)
			.sort((a, b) => b.keep - a.keep);
		for (const [ux, uz] of [[me.wx, me.wz] as const, ...ways.map((t) => [t.x, t.z] as const)]) {
			const run = Math.hypot(ux, uz) * dt;
			if (run < 1e-6) continue;
			const [x, z] = [me.x + ux * dt, me.z + uz * dt];
			if (!stuck && peerBarred(me.x, knee, me.z, x, knee, z, true)) continue;
			const to = ground(x, z);
			// landbuild: what is built on the land is walked on and stopped by, as on the decks: its walls in the way at the
			// knee, its floors and stairs stood on where they are over the ground.
			if (kitWorks.size() && here !== null) {
				const feet = shoreOn ?? here;
				// At the knee and at the head: a hut's walls on a floor a little over the ground stop a walker as much as one on it.
				if (barred(me.x, feet + 0.06, me.z, x, feet + 0.06, z, true) || barred(me.x, feet + 0.15, me.z, x, feet + 0.15, z, true)) continue;
				const on = kitWorks.underfoot(x, z, feet, GRID);
				if (on.blocked) continue;
				if (on.top !== null && to !== null && to >= WADE && on.top > to + 0.004) {
					Object.assign(me, { x, z });
					shoreOn = on.top;
					me.strode += run;
					return;
				}
				if (shoreOn !== null && to !== null && to >= WADE) {
					if (shoreOn - to > DROP) continue;
					Object.assign(me, { x, z });
					shoreOn = null;
					me.strode += run;
					return;
				}
			}
			if (to === null || (to < WADE && !inPeerRoom(x, z))) {
				// Off the sand and into the sea, still going the way they were; out of a friend's room under the water by its door, at the depth of its floor.
				Object.assign(me, { x, z, ashore: false, wet: true, depth: peerFoot.y < -0.05 ? Math.max(0.1, -peerFoot.y - 0.07) : 0, rising: false, vx: ux * 0.7, vy: 0, vz: uz * 0.7, wx: 0, wz: 0 });
				scene.ripple(x, z, 0.4);
				audio.water();
				if (me.trip && lightOf(cycle) !== "night" && tripped !== day) {
					tripped = day;
					todo.add("trips");
				}
				me.trip = false;
				return;
			}
			// What is built or grown is solid; somebody set down inside something walks out of it.
			// A small ledge with ground on it that can be walked is stepped up onto, however sudden (feel.ts `stepsUp`).
			const ledge = () => stepsUp(here, to, ground(x + (ux * dt * 0.05) / run, z + (uz * dt * 0.05) / run), 0.05, SLOPE);
			if ((walled(x, z) && !walled(me.x, me.z)) || ((to - here) / run > SLOPE && !ledge()) || here - to > DROP) continue;
			Object.assign(me, { x, z });
			[walkerFoot.y, walkerFoot.x, walkerFoot.z] = [ground(x, z), x, z];
			me.strode += run;
			if (here < 0.04 && Math.floor(me.strode / 0.4) !== Math.floor((me.strode - run) / 0.4)) scene.ripple(x, z, 0.2);
			return;
		}
		me.wx = me.wz = 0;
	};
	/** The day a trip ashore was last counted: one a day. */
	let tripped = -1;
	/** Which way a thing lies from where the eye looks, given how far off it is each way: ahead, behind, left or right; "" underfoot. */
	const wayOf = (ax: number, az: number) => {
		const yaw = follow.yaw();
		// Ahead is the way the eye looks; right is a quarter turn clockwise of it, seen from above.
		const ahead = -Math.cos(yaw) * ax - Math.sin(yaw) * az;
		const right = Math.sin(yaw) * ax - Math.cos(yaw) * az;
		return Math.hypot(ax, az) < 0.3 ? "" : Math.abs(ahead) >= Math.abs(right) ? (ahead > 0 ? "ahead" : "behind") : right > 0 ? "right" : "left";
	};
	/** The mark being steered for, picked on the chart: what to call it and where it is in the world. One at a time. */
	let steered: { label: string; x: number; z: number } | null = null;
	life.steerWith((mark) => {
		steered = mark ? { label: mark.label, x: mark.x, z: mark.z } : null;
		if (steered) ui.news(`Steering for ${steered.label}`);
	});
	/** Within this of the mark it has been reached, and is let go. */
	const ARRIVED = 1.5;
	/** How the mark steered for lies from the player now: how far, which way as the eye looks, and its compass bearing. Reaching it lets it go. */
	const steering = () => {
		if (!steered) return null;
		const at = tugs[me.aboard] ?? me;
		const [dx, dz] = [steered.x - (at.x + adrift.x), steered.z - (at.z + adrift.z)];
		const d = Math.hypot(dx, dz);
		if (d < ARRIVED) {
			ui.news(`${steered.label} · Here`, "good");
			audio.choose();
			steered = null;
			return null;
		}
		return { label: steered.label, d, way: wayOf(dx, dz), ...bearing(dx, dz) };
	};
	/** The hint line while a mark is steered for: "Site 5 · 520 m · left". */
	const steerLine = () => {
		const to = steering();
		return to ? [to.label, `${Math.max(1, shown(to.d))} m`, to.way].filter(Boolean).join(" · ") : "";
	};
	/**
	 * The way round the hulls between a swimmer and a point: the corner to make for first, just clear of a hull that
	 * lies across the straight line, on the side that makes the shorter swim. Null if there is no clear corner.
	 */
	const wayRound = (x: number, z: number, tx: number, tz: number) => {
		const far = Math.hypot(tx - x, tz - z) || 1;
		const [nx, nz] = [-(tz - z) / far, (tx - x) / far];
		let best: { x: number; z: number; swim: number } | null = null;
		// What is built with the kit: round the side of its box the shorter way, just clear of its corners.
		const box = kitBox();
		if (box) {
			const c = { x: (box[0] + box[2]) / 2, z: (box[1] + box[3]) / 2 };
			const reach = Math.hypot(box[2] - box[0], box[3] - box[1]) / 2 + BLOCK / 2 + 0.25;
			for (const side of [1, -1]) {
				const at = { x: c.x + nx * side * reach, z: c.z + nz * side * reach };
				const swim = Math.hypot(at.x - x, at.z - z) + Math.hypot(tx - at.x, tz - at.z);
				if (!best || swim < best.swim) best = { ...at, swim };
			}
		}
		return best;
	};
	/** The nearest thing worth swimming or walking to, as a few words: what, how far, and which way from where they look. */
	const pointer = () => {
		const [wx, wy, wz] = [me.x + adrift.x, me.wet ? -me.depth : (ground(me.x, me.z) ?? 0), me.z + adrift.z];
		const find = finds.nearest(wx, wy, wz, 30, me.ashore ? ["land"] : ["bed", "float", "shoal"]);
		if (!find) return "";
		const yaw = follow.yaw();
		const [ax, az] = [find.x - wx, find.z - wz];
		const flat = Math.hypot(ax, az);
		// Ahead is the way the eye looks; right is a quarter turn clockwise of it, seen from above.
		const ahead = -Math.cos(yaw) * ax - Math.sin(yaw) * az;
		const right = Math.sin(yaw) * ax - Math.cos(yaw) * az;
		const turned = (fore: number, side: number) => (Math.abs(fore) >= Math.abs(side) ? (fore > 0 ? "ahead" : "behind") : side > 0 ? "right" : "left");
		// A straight line that runs through a hull is no way to swim: the way is round it, by whichever side is shorter.
		const blocked = me.wet && flat > 0.3 && Array.from({ length: Math.floor(flat / 0.2) }, (_, k) => (k + 0.5) * 0.2).some((d) => d < flat - 0.2 && hullAt(me.x + (ax / flat) * d, me.z + (az / flat) * d));
		const round = blocked ? wayRound(me.x, me.z, find.x - adrift.x, find.z - adrift.z) : null;
		const bend = round ? turned(-Math.cos(yaw) * (round.x - me.x) - Math.sin(yaw) * (round.z - me.z), Math.sin(yaw) * (round.x - me.x) - Math.cos(yaw) * (round.z - me.z)) : "";
		const way = flat < 0.3 ? "" : blocked ? ["round the base", bend].filter(Boolean).join(" · ") : turned(ahead, right);
		const drop = find.y - wy;
		return [find.lies === "shoal" ? "Shoal" : itemName(find.item), `${Math.max(1, shown(find.d))} m`, way, drop < -0.25 ? `${shown(-drop)} m down` : drop > 0.25 ? `${shown(drop)} m up` : ""].filter(Boolean).join(" · ");
	};
	/** A figure faces +z; a boat's bow is +x of its own frame. */
	const QUARTER = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
	/** Someone at a boat's helm as it is drawn: sitting or standing where the helm is, turned with the hull, hands on the control. False if nobody can be. */
	const holdHelm = (who: Body, boat: ReturnType<typeof createBoat>, helm: ReturnType<ReturnType<typeof createBoat>["helm"]>) => {
		if (!helm?.body) return false;
		const group = who.group;
		group.position.copy(helm.body.at);
		group.quaternion.copy(boat.attitude(group.quaternion)).multiply(QUARTER);
		group.updateMatrixWorld(true);
		const local = (grip: { at: THREE.Vector3 } | null) => (grip ? group.worldToLocal(grip.at.clone()) : null);
		who.steer?.({ seated: helm.body.seated, feet: helm.body.feet, left: local(helm.left), right: local(helm.right) });
		who.pose(time, helm.body.seated ? "sit" : "idle", 0);
		return true;
	};
	/**
	 * Whether the colonist is looked at from outside themself just now. The view takes a moment to go between their
	 * eyes and above: the figure is there for as much of that as the view is outside their head, and the hand before
	 * the eyes for the rest.
	 */
	const outside = () => (above ? follow.blend() > 0.12 : follow.blend() < 0.8);
	/** The colonist as a figure, for when they are seen from above: walking, running, swimming, vaulting, climbing, asleep. */
	const showBody = () => {
		if (me.mesh) {
			// Seen through their own eyes, the colonist never sees themself; from above they are a figure that walks, runs,
			// swims, vaults and climbs, and stands or sits at the helm of their boat with their hands on its control.
			const tug = tugs[me.aboard];
			const helm = tug && !me.move && tug.upset === undefined ? helmNow(tug) : null;
			me.mesh.group.visible = outside() && (me.aboard < 0 || Boolean(helm?.body));
			if (tug && holdHelm(me.mesh, tug.boat, helm)) return;
			me.mesh.steer?.(null);
			const speed = me.wet ? Math.hypot(me.vx, me.vy, me.vz) : Math.hypot(me.wx, me.wz);
			const gait: Gait = me.asleep >= 0 ? "sleep" : me.move ? (me.move.arc < 0 ? "climb" : "vault") : me.wet ? (me.depth > 0.05 ? "dive" : speed > 0.12 ? "swim" : "tread") : speed > 0.95 ? "run" : speed > 0.06 ? "walk" : "idle";
			me.mesh.pose(time, gait, speed);
			if (me.move) {
				const at = moveEye();
				me.mesh.group.position.set(at.x, at.y - EYE, at.z);
			} else if (me.asleep >= 0) {
				const bed = sleptIn ?? { x: me.x, y: footLift() + FREEBOARD + me.y, z: me.z };
				me.mesh.group.position.set(bed.x, bed.y + (sleptIn ? blockLift(bed.x, bed.z, bed.y) : 0) + 0.1, bed.z);
			} else me.mesh.group.position.set(me.x, me.ashore ? shoreFeet() /* landbuild */ : me.wet ? -0.09 - me.depth : footLift() + FREEBOARD + me.y + eyeLag, me.z);
			me.mesh.group.rotation.y = me.facing;
		}
	};
	/** Each frame of a colonist's life: where they stand or how the tug answers the wheel, what is on the line, what they can do. */
	/** Creative: everything learned and fitted from the start, and the body kept full, so there is only building and exploring. */
	let creativeReady = false;
	const keepCreative = () => {
		if (!mode.creative) return;
		if (!creativeReady) {
			creativeReady = true;
			for (const node of living.tech().nodes) living.grant(node.id);
			syncKit();
		}
		Object.assign(body, { breath: kit().breath, hunger: FED });
		warmth = 100;
	};
	/** The view lifted above by going flat out in a boat, to be let down again when the throttle eases; and whether the colonist was in the water last frame. */
	let liftedForSpeed = false;
	let wasWet = false;
	/** The eye's height on foot, which comes after the feet (eyes.ts); how far it is from where they are; and where the feet were last frame. */
	let footEye: EyeHeight = eyeAtRest(0);
	let eyeLag = 0;
	const footWas = { x: 0, z: 0 };
	const live = (dt: number) => {
		keepCreative();
		cleanUp();
		drawBlocks();
		placeBuilds();
		runDrones(dt);
		tendPlantings();
		workTick(dt);
		if (below && (belowSlide.x || belowSlide.y)) {
			// The view below swims where the keys send it, the way it is looking: no further than a long swim from whoever is looking.
			const yaw = follow.yaw();
			const [ix, iy] = [belowSlide.x, belowSlide.y];
			belowAt.x += (-Math.cos(yaw) * iy + Math.sin(yaw) * ix) * 1.5 * dt;
			belowAt.z += (-Math.sin(yaw) * iy - Math.cos(yaw) * ix) * 1.5 * dt;
			const far = Math.hypot(belowAt.x, belowAt.z);
			if (far > 14) Object.assign(belowAt, { x: (belowAt.x / far) * 14, z: (belowAt.z / far) * 14 });
		}
		if (time > lookedAt + 1) {
			lookedAt = time;
			spotAnimals();
			if (toTell.length && time - toldAt > 5 && time - cleaned.said > 5) {
				toldAt = time;
				ui.news(`Field guide: ${toTell.shift()}`, "good");
			}
		}
		{
			// The cell the hand is on shows while building: where a module would go, or failing that the one looked at.
			const aim = building && barShown() ? aimBlock() : null;
			const cell = aim?.put ?? aim?.hit?.at ?? null;
			// The frame of the structure it is in (or would begin): the mark is turned with it, at whatever angle.
			const frame = aim?.put ? (aim.on?.frame ?? BASE_FRAME) : frameOf(aim?.hit?.s ?? 0);
			ghost.visible = cell !== null;
			// Red where the part cannot go: somebody stands there, the place is taken, there is not the stuff for it, nothing to fix it to, or no more can be built.
			ghostGoal.refused = aim?.put ? putRefused({ ...aim, put: aim.put }) : "";
			ghost.geometry = ghostGoal.refused ? ghostPaint.no : ghostPaint.yes;
			if (!building || me.aboard >= 0) laying = null;
			layOn(aim);
			const [wasAt, wasSize] = [ghostGoal.position.copy(ghost.position), ghostGoal.scale.copy(ghost.scale)];
			if (cell && building) {
				const foot = GRID_Y + cell[1] * RISE;
				const slot = aim?.put ? slotOf(building, aim.turn ?? turnNow(frame)) : (aim?.hit?.slot ?? "c");
				// Where in its cell, in the frame's own terms: the middle of its foot, or the middle of the edge it is on.
				const [ex, ez] = slot && slot !== "f" && slot !== "c" ? (EDGES[Number(slot[1])] ?? EDGES[0]) : [0, 0];
				const at = toWorld(frame, (cell[0] + 0.5) * B + ex * (B / 2 - 0.008), (cell[2] + 0.5) * B + ez * (B / 2 - 0.008));
				const lift = blockLift(at.x, at.z, foot);
				ghost.rotation.y = frame.yaw;
				if (slot === "f") {
					ghost.position.set(at.x, foot + lift - 0.02, at.z);
					ghost.scale.set(B, 0.026, B);
				} else if (slot === "c" || !slot) {
					ghost.position.set(at.x, foot + lift, at.z);
					ghost.scale.set(B * 0.98, RISE * 0.98, B * 0.98);
				} else {
					ghost.position.set(at.x, foot + lift, at.z);
					ghost.scale.set(ex ? 0.022 : B, RISE, ez ? 0.022 : B);
				}
				// It slides to the next cell, quickly; from nowhere, or from far off, it is simply there.
				if (ghostGoal.shown && wasAt.distanceTo(ghost.position) < 3 * B && dt > 0) {
					const k = 1 - Math.exp(-GHOST_RATE * dt);
					ghost.position.copy(wasAt.lerp(ghost.position, k));
					ghost.scale.copy(wasSize.lerp(ghost.scale, k));
				}
			}
			ghostGoal.shown = ghost.visible;
			previewStep(aim?.put ?? null, ghostGoal.refused !== "", dt, aim?.on?.frame ?? BASE_FRAME, aim?.turn ?? 0);
		}
		settleStep();
		// The bar of parts along the foot of the view: what each place holds, which is chosen, and why the mark is red.
		if (barShown()) {
			// What each place can pay for is counted again a few times a second, and at once when the bar itself changes.
			const key = barSave(bar).join("|");
			if (key !== barView.key || time - barView.at > 0.2 || time < barView.at) Object.assign(barView, { key, at: time, slots: bar.map(barSeen) });
			const inHand = living.held();
			ui.hotbar?.({ slots: barView.slots, at: barAt, pass: making.pass, turn: making.turn, why: ghost.visible ? ghostGoal.refused : "", tool: seedHeld /* landbuild */ ? { id: `seed:${seedHeld}`, name: `${PLANTINGS[seedHeld].seed}: ${mode.creative ? "plenty" : (sown.seeds.get(seedHeld) ?? 0)}`, up: false } : inHand ? { id: inHand, name: nodeOf(inHand)?.name ?? inHand, up: inHand === "telescope" && scope.up > 0.5 } : null });
		} else ui.hotbar?.(null);
		placeChests();
		placeFleet();
		// A capsized boat rolls over and lies keel up, drifting; after a while it comes back up on its own.
		const mine = tugs[0];
		if (mine && (mine.upset !== undefined || Math.abs(mine.roll ?? 0) > 0.01) && me.aboard !== 0) {
			if (mine.upset !== undefined && time - mine.upset > 14) rightBoat(mine);
			const want = mine.upset !== undefined ? Math.PI : 0;
			mine.roll = (mine.roll ?? 0) + (want - (mine.roll ?? 0)) * Math.min(1, dt * (mine.upset !== undefined ? 2.2 : 3));
			mine.boat.trim(0, mine.roll);
			// Rolled about its waterline the hull would go under: it is lifted as it turns so the keel shows.
			mine.boat.sink(-0.13 * Math.min(1, Math.abs(mine.roll ?? 0) / Math.PI));
		}
		roam();
		villages.tick(dt);
		life.tick(dt);
		// Into the water from anywhere, the view goes back behind their own eyes.
		if (me.wet && !wasWet && me.aboard < 0) {
			above = false;
			liftedForSpeed = false;
		}
		wasWet = me.wet;
		bubblesRise(dt);
		spray.update(dt, (x, z) => raft.heightAt(x, z, 1));
		flaresFly(dt);
		crateShow();
		// A shove from a soaking carries the boat off her line, and eases off.
		const shoved = me.aboard === 0 ? tugs[0] : undefined;
		if (shoved && (Math.abs(shove.x) > 0.01 || Math.abs(shove.z) > 0.01)) {
			const [nx, nz] = [shoved.x + shove.x * dt, shoved.z + shove.z * dt];
			if ((ground(nx, nz) ?? -9) <= -0.3 || VESSELS[me.vessel].hovers) Object.assign(shoved, { x: nx, z: nz });
			const k = Math.exp(-dt * 1.6);
			shove.x *= k;
			shove.z *= k;
		} else shove.x = shove.z = 0;
		// In a race with friends, a little more of her way behind the leader and a little less in the lead (race.ts
		// `bandOf`): added along her course, as a shove is, and never onto land unless she is in the air over it.
		if (shoved && racePace !== 1 && shoved.upset === undefined) {
			const extra = shoved.speed * (racePace - 1) * dt;
			const course = shoved.course ?? shoved.heading;
			const [nx, nz] = [shoved.x + Math.cos(course) * extra, shoved.z + Math.sin(course) * extra];
			if ((ground(nx, nz) ?? -9) <= -0.3 || VESSELS[me.vessel].hovers || (shoved.alt ?? 0) > 0) Object.assign(shoved, { x: nx, z: nz });
		}
		fuelTick(dt);
		if (me.aboard < 0) audio.motor(0, null);
		const tug = tugs[me.aboard];
		const [ix, iy] = me.held ? [me.held.ix, me.held.iy] : [me.ix, me.iy];
		push.x = push.z = 0;
		if (fade || me.asleep >= 0) return ui.prompt(null);
		if (me.move) {
			// Over the rail or up the ladder: nothing else until they are there.
			if (time - me.move.since >= me.move.lasts) {
				const then = me.move.then;
				me.move = null;
				then();
				const kept = asked;
				asked = null;
				if (kept && time - kept.at <= ACT_KEPT && !me.move) act(kept.what);
			}
			return ui.prompt(null);
		}
		if (tug) {
			const before = tug.heading;
			const [wasX, wasZ] = [tug.x, tug.z];
			// In a storm the engine has less to give and the wheel kicks in the hand.
			const kick = (1 - inWeather(1 - STORM.kick, weather)) * (0.7 * Math.sin(time * 1.9 + 0.4) + 0.3 * Math.sin(time * 4.3)) * Math.min(1, Math.abs(tug.speed) / 1.2);
			// At the crane the keys work the crane, and the tug lies where it is.
			if (me.crane) {
				// It swings anywhere but forward over the wheelhouse: kept out of the sector either side of the bow.
				const swung = me.crane.slew - ix * dt * 1.3;
				const fromBow = Math.atan2(Math.sin(swung), Math.cos(swung));
				me.crane.slew = Math.abs(fromBow) < CRANE_CLEAR ? Math.sign(fromBow || 1) * CRANE_CLEAR : swung;
				me.crane.reach = Math.min(2, Math.max(0, me.crane.reach + iy * dt * 0.8));
				if (Math.abs(tug.speed) > 1) me.crane = null;
			}
			// Each boat has its own speed and handiness; a sail goes as the wind lets it, and S spills the wind from it.
			const vessel = VESSELS[me.vessel];
			const flight = flightOf(me.vessel);
			const wind = windNow();
			const sail = vessel.sails ? pointOfSail(tug.heading, wind.from) : null;
			const tuned = tunedNow();
			const power = (tuned ? 1.2 : 1) * inWeather(STORM.helm, weather) * vessel.power * (sail ? sail.share * wind.strength : 1);
			const asked = me.crane ? 0 : sail ? (iy < -0.05 ? 0 : Math.max(CRUISE, iy)) : iy * (me.trawl ? 0.84 : 1);
			// The motor gives what its tank or its battery lets it (fuel.ts): all that is asked, a flat battery's panel's
			// worth by day, or nothing. A sub's thrusters work to take her down and bring her up as well as along.
			const wasAloft = (tug.alt ?? 0) > 0;
			const demand = sail ? 0 : Math.max(Math.abs(asked), vessel.dives ? 0.7 * Math.abs(me.up) : 0);
			const ran = sail || mode.creative ? null : runMotor(me.vessel, tankOf(me.vessel), demand, dt, { sun: sunNow(), under: (tug.depth ?? 0) > 0.05, tuned, shore: pumping ? 0 : shoreFor(me.vessel, tug.x, tug.z) });
			const given = !ran ? 1 : demand > 0.02 ? Math.abs(ran.throttle) / demand : ran.dead ? 0 : 1;
			// With the motor dead there are the oars, or a paddle, in a boat light enough for them.
			const rowed = ran?.dead && !wasAloft && (tug.depth ?? 0) < 0.05 ? ENERGY[me.vessel].oars / (FULL * vessel.power) : 0;
			const throttle = sail ? asked : Math.sign(asked) * Math.max(Math.abs(asked) * given, Math.abs(asked) > 0.05 ? Math.min(rowed, Math.abs(asked)) : 0);
			motorNow = { dead: Boolean(ran?.dead), rowing: Boolean(ran?.dead) && rowed > 0 && Math.abs(asked) > 0.05 && Math.abs(asked) * given < rowed, limp: Boolean(ran?.dead) && given > 0, solar: ran?.solar ?? 0, level: sail ? 0 : Math.abs(throttle) };
			fuelWarn(tug, ran?.dead ?? false, demand > 0.02 || (tug.depth ?? 0) > 0.05);
			// In the air a seaplane answers as an aeroplane does: slower to gather and far slower to lose her speed, and wider in the turn.
			// Flying free, she is turned by her bank (aero.ts), not by a rudder.
			const free = wasAloft && vessel.flies && !flight.ground;
			steer(tug, time < stalled ? 0 : throttle, free ? 0 : (me.crane ? 0 : ix) + kick, false, dt, power, vessel.turn * (wasAloft ? flight.turn : 1), wasAloft || vessel.floats ? flight.air : vessel.answers, vessel.slip ?? 0);
			// Flat out (Shift) in a boat on the surface the view lifts above, to see where it is going; eased back, it comes
			// down to the helm again, if it was lifted for the speed rather than by hand.
			const flatOut = iy > CRUISE + 0.05 && (tug.depth ?? 0) < 0.05 && !me.crane;
			if (flatOut && !above) {
				above = true;
				liftedForSpeed = true;
			} else if (!flatOut && liftedForSpeed && above) {
				above = false;
				liftedForSpeed = false;
			}
			if (sail) {
				// The boom swings across as the wind comes over, and she heels to it the harder she is pressed.
				me.boom += ((iy < -0.05 ? sail.boom * 1.4 : sail.boom) - me.boom) * Math.min(1, dt * 2.5);
				const heel = Math.sign(me.boom) * Math.min(0.32, 0.3 * sail.share * wind.strength * Math.min(1, Math.abs(tug.speed) / 2)) * (iy < -0.05 ? 0.3 : 1);
				tug.boat.trim(me.boom, heel + (tug.roll ?? 0));
			}
			// A sub goes down while C is held and up while Space is, no deeper than half a metre off the bottom, on its battery:
			// charged at the raft, and nowhere else.
			if (vessel.dives) {
				const floor = solidUnder(tug.x, tug.z);
				// Flat, she drops her weight and comes up of herself: that takes no power.
				const flat = motorNow.dead;
				tug.depth = Math.min(Math.max(0, -floor - 0.5), Math.max(0, (tug.depth ?? 0) + (flat ? -SUB.blown : -me.up * SUB.rate) * dt));
				if (flat && tug.depth > 0.05 && !subSaid) ui.news("The battery is flat: coming up", "bad");
				subSaid = flat && tug.depth > 0.05;
			} else tug.depth = 0;
			// A seaplane gathers speed on the water, and with Space held past its lifting speed it flies: Space climbs, C dives,
			// and let slow it sinks back. It comes down on the water only: over land it holds a little above it. An
			// ekranoplan is held to its cushion over the surface; an airship rises and sinks at any speed, and hangs.
			const surfaceHere = raft.heightAt(tug.x, tug.z, 1);
			if (vessel.flies) {
				const share = Math.abs(tug.speed) / (FULL * vessel.power);
				const aloft = (tug.alt ?? 0) > 0;
				if (aloft || (share >= flight.lift && me.up > 0)) {
					// She unsticks with a hop, clear of the water at once, whatever the length of the frame.
					let y = (aloft ? (tug.alt ?? 0) : surfaceHere + 0.06) + (share >= flight.lift ? me.up * flight.climb : -flight.sink) * dt;
					// Flying free (all but the ekranoplan, held to her cushion), Space and C pitch her and A and D roll her, and
					// held they loop and roll her right round; she climbs and dives as her bow points, and goes over the sea as
					// far as it points along it. Off the water she leaves nose up.
					let bad = false;
					if (!flight.ground) {
						if (!aloft || !tug.att) tug.att = levelAt(tug.heading, tug.att, aloft ? 0 : hullRun.trim);
						const aero = aeroOf(AERO_WEIGHT[me.vessel] ?? 1);
						// A double tap of Space or C loops her, of A or D rolls her right round; held, they climb and bank.
						const tapped = (key: "up" | "side", now: number) => {
							const sign = Math.abs(now) > 0.5 ? Math.sign(now) : 0;
							const was = stunt[key];
							stunt[key] = sign;
							if (!sign || was) return 0;
							const again = time - stunt.at[key] < 0.32 && stunt.dir[key] === sign;
							stunt.at[key] = time;
							stunt.dir[key] = sign;
							return again ? sign : 0;
						};
						const reach = Math.min(1, 0.35 + 0.65 * (share / flight.lift));
						// A loop wants room under her, some 100 m (its circle is her speed over her pitch rate across), and a roll
						// a wingspan or two: asked for lower, the taps are let pass and she only climbs or banks.
						const room = (tug.alt ?? 0) - surfaceHere;
						const loop = aloft ? tapped("up", me.up) * (room > 8 ? 1 : 0) : 0;
						const roll = aloft ? tapped("side", ix) * (room > 1.5 ? 1 : 0) : 0;
						if (loop && !stunt.doing) Object.assign(stunt, { doing: "loop", sign: loop, until: time + (6 * Math.PI) / (aero.pitchRate * reach), left: 2 * Math.PI });
						else if (roll && !stunt.doing) Object.assign(stunt, { doing: "roll", sign: roll, until: time + (6 * Math.PI) / (aero.rollRate * reach), left: 2 * Math.PI });
						// A loop or a roll is over once she has turned right round (`until` only a long stop), however her speed slowed it.
						if (stunt.doing && (stunt.left <= 0 || time >= stunt.until || !aloft)) stunt.doing = null;
						const way = fly(tug.att, stunt.doing === "loop" ? stunt.sign : aloft ? me.up : 0.6, stunt.doing === "roll" ? stunt.sign : aloft ? ix : 0, share / flight.lift, dt, aero, stunt.doing !== null, Math.abs(tug.speed));
						if (stunt.doing) stunt.left -= Math.abs(stunt.doing === "loop" ? way.nose : way.wing);
						tug.heading = way.heading;
						tug.speed += way.gained;
						Object.assign(tug, { x: wasX + (tug.x - wasX) * Math.cos(way.climb), z: wasZ + (tug.z - wasZ) * Math.cos(way.climb) });
						// Too slow, she sinks as well, the faster the slower she goes; let down near the water with the stick left
						// alone, she flares, her nose eased up to settle onto it.
						const slow = mush(share / flight.lift, flight.sink);
						y = (aloft ? (tug.alt ?? 0) : surfaceHere + 0.06) + Math.max(aloft ? -99 : 0.02, Math.abs(tug.speed) * Math.sin(way.climb)) * dt - slow * dt;
						if (aloft && !me.up && !stunt.doing && y - surfaceHere < 1 && way.climb < -0.08) tug.att.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.min(-way.climb - 0.05, dt * 0.8)));
						// Come down steep, or hard on a wing, or on her back, and she goes in; anything near level she lands.
						bad = Math.abs(way.bank) > 0.8 || way.climb < -0.5;
						// Up where the air is too thin for her, she will climb no more: her nose is let down.
						if (y > flight.ceiling && way.climb > 0) tug.att.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.min(way.climb, dt)));
					}
					const land = ground(tug.x, tug.z);
					if (land !== null && land > -0.3) y = Math.max(y, land + 0.45);
					// In ground effect the ceiling rides the surface under her: over a crest she is lifted with it.
					y = Math.min(flight.ground ? Math.max(surfaceHere, land ?? -9) + flight.ceiling : flight.ceiling, y);
					// Climbing with flying speed on, she stays clear of a crest that comes up under her: only let down, or
					// too slow, does she touch. And she unsticks out of a trough as well as off a crest: a height is counted
					// from the sea's own level, where the bottom of a trough is below nothing, so she is lifted clear of that.
					const climbing = flight.ground ? share >= flight.lift && me.up > 0 : !aloft;
					tug.alt = climbing ? Math.max(y, surfaceHere + 0.06, 0.02) : y > surfaceHere + 0.03 ? y : 0;
					if (aloft && !tug.alt) {
						// How she meets the water (aero.ts): kissed on, put down firmly, skipped off it again too fast or too
						// hard, or dug in and over; the water takes her way off as it does.
						const met = hullRun.land(flight.ground ? undefined : tug.att, Math.abs(tug.speed), share / flight.lift, flight.sink);
						if (bad || met.kind === "over") landedBadly = true;
						tug.speed *= met.keep;
						if (met.kind === "bounce") tug.alt = surfaceHere + 0.06;
						else if (tug.att) levelAt(tug.heading, tug.att);
						audio.touchdown(met.size, { x: tug.x, y: surfaceHere, z: tug.z });
						splash(tug, met.size);
						follow.kick(met.kick);
						ui.news(met.said, met.kind === "kiss" ? "good" : met.kind === "over" ? "bad" : undefined);
					} else if (!aloft && tug.alt) {
						// The key she was lifted off with is not a first tap of a stunt.
						Object.assign(stunt, { up: Math.abs(me.up) > 0.5 ? Math.sign(me.up) : 0, side: Math.abs(ix) > 0.5 ? Math.sign(ix) : 0, at: { up: -9, side: -9 }, doing: null });
						audio.unstick(0.8, { x: tug.x, y: surfaceHere, z: tug.z });
						splash(tug, 0.8);
						follow.kick(0.3);
						ui.news(flight.ground ? "On the cushion" : "Airborne", "good");
					}
				} else tug.alt = 0;
				tug.boat.spin(dt * (6 + 40 * Math.min(1, share + 0.1 * Math.abs(iy))));
			} else if (vessel.floats) {
				// An airship weighs off light on its gas: Space rises and C valves it down, at any speed or none. It
				// settles on the water on its gondola's bumper; over land it keeps its height above the trees.
				const aloft = (tug.alt ?? 0) > 0;
				// Off the water she lifts clear at once, as a ship let go does: else a frame's rise would never clear the swell.
				// High up, where there is nothing to hit, she is let rise and sink faster: three thousand metres is minutes, not an hour.
				let y = aloft ? (tug.alt ?? 0) + me.up * flight.climb * Math.min(4, 1 + (tug.alt ?? 0) / 60) * dt : me.up > 0 ? surfaceHere + 0.05 + me.up * flight.climb * dt : surfaceHere;
				const land = ground(tug.x, tug.z);
				if (land !== null && land > -0.3) y = Math.max(y, land + 0.5);
				y = Math.min(flight.ceiling, y);
				tug.alt = y > surfaceHere + 0.03 ? y : 0;
				if (aloft && !tug.alt) {
					audio.touchdown(0.25, { x: tug.x, y: surfaceHere, z: tug.z });
					ui.news("Settled on the water");
				} else if (!aloft && tug.alt) {
					audio.unstick(0.2, { x: tug.x, y: surfaceHere, z: tug.z });
					ui.news("Up ship", "good");
				}
				// The wind carries her: the bigger, the more she is set down it, and the harder she is to hold.
				if (tug.alt) {
					const set = 0.35 * wind.strength * (me.vessel === "v6" ? 1.3 : 1);
					Object.assign(tug, { x: tug.x - Math.cos(wind.from) * set * dt, z: tug.z - Math.sin(wind.from) * set * dt });
				}
				tug.boat.spin(dt * (4 + 30 * Math.min(1, Math.abs(tug.speed) / (FULL * vessel.power) + 0.1 * Math.abs(iy))));
			} else {
				tug.alt = 0;
				if (vessel.hovers) tug.boat.spin(dt * (10 + 40 * Math.min(1, Math.abs(tug.speed) / (FULL * vessel.power) + 0.2 * Math.abs(iy))));
			}
			const aloftNow = (tug.alt ?? 0) > 0;
			if (!aloftNow && !vessel.hovers) {
				// A sea's own current sets a hull down it, and weed takes her way off. A hovercraft rides over both.
				const [ax, az] = [tug.x + adrift.x + origin[0], tug.z + adrift.z + origin[1]];
				const set = currentAt(ax, az);
				if ((set.vx || set.vz) && (ground(tug.x + set.vx * dt, tug.z + set.vz * dt) ?? -9) < -0.3) Object.assign(tug, { x: tug.x + set.vx * dt, z: tug.z + set.vz * dt });
				const weed = weedAt(ax, az);
				if (weed < 1) tug.speed *= Math.exp(-dt * (1 - weed) * 1.6);
			}
			// Land stops a hull: it can be put bow-on to a beach, and no further. A hovercraft runs up the beach and on, but
			// not up a cliff: ground that rises more than a step in its length stops it.
			if (vessel.hovers) {
				// Over land it goes where the ground lets it: up a beach and over the dunes and the grass, slowed the steeper
				// the climb and quickened going down, and only a real cliff turns it away, sliding along it rather than stopped.
				const lift = (x: number, z: number) => Math.max(raft.heightAt(x, z, 1), ground(x, z) ?? -9);
				const half = HULL_HALF[me.vessel];
				const run = half + Math.hypot(tug.x - wasX, tug.z - wasZ);
				const slope = (lift(tug.x + Math.cos(tug.heading) * half, tug.z + Math.sin(tug.heading) * half) - lift(wasX, wasZ) - HOVER_STEP) / run;
				if (slope > 1.4) {
					const slid = slideAlong(tug, wasX, wasZ, (x, z) => (lift(x + Math.cos(tug.heading) * half, z + Math.sin(tug.heading) * half) - lift(wasX, wasZ) - HOVER_STEP) / run <= 1.4);
					if (!slid) Object.assign(tug, { x: wasX, z: wasZ, heading: before, speed: tug.speed * -0.2, kx: 0, kz: 0 });
				} else if (slope > 0) tug.speed *= Math.exp(-dt * slope * 1.6);
				else if (lift(tug.x, tug.z) > raft.heightAt(tug.x, tug.z, 1) + 0.05) tug.speed *= 1 + Math.min(0.4, -slope) * dt;
			} else if (!aloftNow) {
				// A hull runs in until her own draught touches: a skiff or a jet ski up onto the sand of a beach, to be
				// stepped off ashore, a tug and the flying boats out where the water still floats them. The bottom drags at her
				// over the last of it, so she grinds to a stop with her bow on the beach, and backs off again astern.
				const half = HULL_HALF[me.vessel];
				const shoal = BEACHES_AT[me.vessel] ?? -0.3;
				const ends = [half, 0, -half];
				const under = (x: number, z: number, heading: number) => Math.max(...ends.map((d) => ground(x + Math.cos(heading) * d, z + Math.sin(heading) * d) ?? -9));
				const touching = under(tug.x, tug.z, tug.heading);
				if (touching > shoal - 0.12 && tug.speed > 0) tug.speed *= Math.exp(-dt * 7 * Math.min(1, (touching - shoal + 0.12) / 0.12));
				if (touching > shoal && under(wasX, wasZ, before) <= shoal) {
				// A hull put at a shore she cannot run up glances off along it, as a game's walls let a player slide,
				// rather than stopping dead; only bow-on, with nowhere to slide, does she stop, and she is felt to hit.
				const wet = (x: number, z: number) => under(x, z, tug.heading) <= shoal;
				const hard = Math.abs(tug.speed);
				if (!slideAlong(tug, wasX, wasZ, wet)) {
					Object.assign(tug, { x: wasX, z: wasZ, heading: before, speed: 0, kx: 0, kz: 0 });
					if (hard > 0.6 && time - me.bumped > 0.5) {
						me.bumped = time;
						audio.dock();
						follow.kick(Math.min(0.7, 0.15 + 0.1 * hard));
					}
				}
				}
			}
			// What is built with the kit at the waterline (pontoons, decks low over the water) stops a hull where it touches,
			// along her length from stem to stern, as land does; she can lie alongside it.
			if (!aloftNow && kitWorks.size()) {
				const along = [1, 0.5, 0, -0.5, -1].map((k) => k * HULL_HALF[me.vessel]);
				const inKit = (x: number, z: number, heading: number) => along.some((d) => kitWorks.stackAt(x + Math.cos(heading) * d, z + Math.sin(heading) * d, GRID).some((y) => y >= -2 && y <= -1));
				if (inKit(tug.x, tug.z, tug.heading) && !inKit(wasX, wasZ, before)) {
					if (Math.abs(tug.speed) > 0.3 && time - me.bumped > 0.5) {
						me.bumped = time;
						audio.dock();
						follow.kick(Math.min(0.7, 0.2 + 0.12 * Math.abs(tug.speed)));
					}
					Object.assign(tug, { x: wasX, z: wasZ, heading: before, speed: 0, kx: 0, kz: 0 });
				}
			}
			if (!aloftNow) {
				// In a kraken's hold she makes what way she can against it.
				const kept = myth.drag();
				if (kept < 1) tug.speed *= Math.max(0, 1 - 3.4 * (1 - kept) * dt);
			}
			// The other boats out are bumped off where the hull really touches them.
			const hit = aloftNow
				? 0
				: fend(
						tug,
						tugs.filter((other) => other !== tug && other.placed),
						1.3,
					);
			// A hard bump is felt.
			if (hit > 0.7 && time - me.bumped > 0.5) {
				me.bumped = time;
				audio.dock();
				// The harder she hits, the harder the knock.
				follow.kick(Math.min(0.7, 0.2 + 0.12 * hit));
			}
			// The view turns with the boat; a drag still looks about from the wheelhouse. The short way round: flying, her
			// heading is read off her attitude and comes back from π to −π once a circle, which is no turn at all.
			follow.swing(Math.atan2(Math.sin(tug.heading - before), Math.cos(tug.heading - before)));
			tug.boat.moveTo(tug.x, tug.z);
			tug.boat.face(-tug.heading);
			// Over the crest of a big wave, fast, the sea falls away quicker than the boat can: she flies, and comes down
			// with a smack. On the water she rides it; in the air she follows her own arc.
			const surface = raft.heightAt(tug.x, tug.z, 1);
			if (vessel.flies || vessel.floats) Object.assign(tug, { y: aloftNow ? (tug.alt ?? 0) : surface, vy: 0, air: 0, sea: surface });
			else if (vessel.hovers) {
				// On its cushion it rides the sea or the land, whichever is under it, a hand's breadth clear.
				const land = ground(tug.x, tug.z);
				const under = land !== null && land > surface ? land + 0.02 : surface;
				tug.y = (tug.y ?? under) + (under - (tug.y ?? under)) * Math.min(1, dt * 9);
				Object.assign(tug, { vy: 0, air: 0, sea: surface });
			}
			else if (!vessel.dives && dt > 0) {
				// She is never let fall slower than the water under her falls of itself: a boat lying still rides the
				// biggest sea down off its crests. Only her own way over a crest, faster than it falls away, lifts her off.
				// And a boat with hardly any way on (a quarter of full ahead) is not thrown at all, however fast the sea gets up.
				const fall = (tug.vy ?? 0) - Math.max(AIR_PULL, -1.05 * raft.lurchAt(tug.x, tug.z, 1)) * dt;
				const next = (tug.y ?? surface) + fall * dt;
				if (next <= surface || (!tug.air && Math.abs(tug.speed) < 0.25 * FULL * vessel.power)) {
					longestAir = Math.max(longestAir, tug.air ?? 0);
					// Down from a long flight with the helm hard over, she catches a chine and goes over.
					if ((tug.air ?? 0) > 1.3 && Math.abs(tug.turn) > 0.55 * VESSELS[me.vessel].turn) landedBadly = true;
					if ((tug.air ?? 0) > 0.35) {
						audio.dock();
						follow.kick(Math.min(0.75, 0.25 + 0.3 * (tug.air ?? 0)));
						if ((tug.air ?? 0) > 0.8) ui.news(`Airtime ${(tug.air ?? 0).toFixed(1)} s`);
					}
					// The sea's own rise is what throws her, up to a point: a hull lifts off a crest, it is not shot from it.
					tug.vy = Math.max(-6, Math.min(1.3, (surface - (tug.sea ?? surface)) / dt));
					tug.y = surface;
					tug.air = 0;
				} else {
					tug.vy = fall;
					tug.y = next;
					tug.air = (tug.air ?? 0) + dt;
				}
				tug.sea = surface;
			} else if (vessel.dives) Object.assign(tug, { y: surface, vy: 0, air: 0, sea: surface });
			// Up off the water the hull rides less and less of the swell, and a few metres up none: an aircraft is not rocked
			// by waves far below her, nor a hovercraft by the sea over dry land. Eased, so nothing jumps at the shore.
			const over = (tug.y ?? surface) - surface;
			const landUnder = vessel.hovers ? ground(tug.x, tug.z) : null;
			const rideWant = aloftNow ? Math.max(0, Math.min(1, 1 - (over - 0.1) / 0.5)) : landUnder !== null && landUnder > surface ? 0 : 1;
			tug.ridden = (tug.ridden ?? 1) + (rideWant - (tug.ridden ?? 1)) * Math.min(1, dt * (aloftNow ? 6 : 3));
			tug.boat.ride(tug.ridden);
			const flying = vessel.dives ? 0 : Math.max(0, (tug.y ?? surface) - surface * tug.ridden);
			tug.boat.sink((tug.depth ?? 0) - flying);
			sprayFrom(tug, dt);
			// A sub noses down as it dives and up as it climbs, and leans into its speed; it streams bubbles from its
			// thrusters as fast as it goes. Every motor is heard, rising with the throttle.
			if (vessel.dives) {
				subPitch += ((me.up * 0.38 + Math.max(-0.12, Math.min(0.12, tug.speed * 0.03))) * ((tug.depth ?? 0) > 0.05 || me.up < 0 ? 1 : 0.2) - subPitch) * Math.min(1, dt * 3);
				tug.boat.pitch(subPitch);
				if ((tug.depth ?? 0) > 0.1) bubbleOut(tug, dt);
			} else if (vessel.floats) {
				// An airship pitches gently as she is driven up or down, and hardly leans in a turn.
				tug.boat.pitch(me.up * 0.09);
				tug.boat.trim(0, Math.max(-0.08, Math.min(0.08, tug.turn * 0.12)));
			} else if (vessel.flies && aloftNow && tug.att && !flight.ground) tug.boat.orient(tug.att);
			else if (vessel.flies) {
				// Nose up to climb and down to dive, and banked into a turn.
				tug.boat.pitch(aloftNow ? me.up * 0.22 : hullRun.step(Math.abs(tug.speed) / (FULL * vessel.power * flight.lift), me.up, dt));
				// Banked into the turn: the wing on the inside of it goes down.
				tug.boat.trim(0, aloftNow ? Math.max(-0.5, Math.min(0.5, tug.turn * 0.45)) : 0);
			} else tug.boat.pitch(flying > 0.01 ? Math.max(-0.35, Math.min(0.35, (tug.vy ?? 0) * 0.3)) : 0);
			// A hard turn at speed in a big sea heels her over; held too long she goes over. A bad landing off a wave does
			// it at once. A sub under, or a seaplane in the air, cannot.
			if ((tug.depth ?? 0) < 0.05 && !aloftNow && !vessel.floats) {
				const strain = ((Math.abs(tug.turn) / (1.45 * vessel.turn)) * (Math.abs(tug.speed) / (FULL * vessel.power)) * calm * 2) / STEADY[me.vessel];
				tipping = Math.max(0, tipping + (strain > 1 ? (strain - 1) * 1.6 : -0.8) * dt);
				if (tipping > 1 || landedBadly) capsize(tug);
			} else tipping = 0;
			landedBadly = false;
			tug.roll = Math.sign(tug.turn || 1) * Math.min(0.55, tipping * 0.55);
			if (!vessel.sails && !(airborne(me.vessel) && (aloftNow || vessel.floats))) tug.boat.trim(0, tug.roll);
			// A motor with nothing to run on is silent; oars make no hum; an electric one whines quietly.
			const running = !vessel.sails && !(motorNow.dead && !motorNow.limp) && !motorNow.rowing;
			audio.motor(running ? Math.min(1, Math.abs(tug.speed) / (2.4 * vessel.power) + 0.15 * Math.abs(me.up) * (vessel.dives ? 1 : 0) + (ENERGY[me.vessel].drive === "electric" && motorNow.level < 0.02 ? 0 : 0.08)) : 0, vessel.sails ? null : MOTOR_OF[me.vessel]);
			tug.line.visible = false;
		} else if (me.wet) {
			const [px, pz, pd] = [me.x, me.z, me.depth];
			swimStep(dt, ix, iy);
			if (kitWorks.size() && me.wet) {
				const room = kitWorks.wetAt(me.x, -me.depth - 0.06, me.z, GRID);
				// In through a door that is not a lock: the sea comes in with them, and the room is full of it again.
				if (room && !barred(px, -pd - 0.06, pz, me.x, -me.depth - 0.06, me.z) && !kitWorks.roomAt(px, -pd - 0.06, pz, GRID) && openDoor(room.s, px, pz, me.x, me.z, -me.depth - 0.06)) {
					kitWorks.get(room.s)?.blocks.flood(room.at[0], room.at[1], room.at[2]);
					room.water = 1;
				}
				// What is built is as solid to a swimmer as to a walker; through a door into a room the sea is shut out of
				// (pumped out of, as far as their waist), they stand up dry on its floor.
				if (barred(px, -pd - 0.06, pz, me.x, -me.depth - 0.06, me.z)) Object.assign(me, { x: px, z: pz, depth: pd, vx: 0, vy: 0, vz: 0 });
				// Swimming in a room the sea is in: its floor and roof hold them in as its walls do.
				else if (!room && kitWorks.roomAt(px, -pd - 0.06, pz, GRID) && kitWorks.roomAt(me.x, -pd - 0.06, me.z, GRID)) Object.assign(me, { depth: pd, vy: 0 });
				else if (room && room.water < STAND_WET) {
					Object.assign(me, { wet: false, ashore: false, depth: 0, rising: false, towed: false, y: GRID_Y + room.at[1] * RISE - FREEBOARD, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0 });
					me.y = standAt(me.x, me.z) ?? me.y;
					audio.dock();
					ui.news("Dry inside", "good");
				}
			}
			if (peerBuilds.size && me.wet) {
				// A friend's build is as solid to a swimmer as one's own, and their rooms under the water as dry inside.
				if (peerBarred(px, -pd - 0.06, pz, me.x, -me.depth - 0.06, me.z)) Object.assign(me, { x: px, z: pz, depth: pd, vx: 0, vy: 0, vz: 0 });
				else {
					const floor = peerRoom(me.x, -me.depth - 0.06, me.z);
					if (floor !== null) {
						Object.assign(me, { wet: false, ashore: true, depth: 0, rising: false, towed: false, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0 });
						peerFoot.y = floor;
						audio.dock();
						ui.news("Dry inside", "good");
					}
				}
			}
		} else if (me.ashore) {
			landStep(dt, ix, iy);
		} else {
			// On foot: the legs take a moment to get going and to stop; only where there is deck underfoot, sliding along an edge rather than stopping dead.
			const n = Math.hypot(ix, iy);
			const sprint = iy > CRUISE + 0.05;
			let [tx, tz] = [0, 0];
			if (n > 0.05 && me.asleep < 0) {
				const yaw = follow.yaw();
				const [dx, dz] = [(-Math.cos(yaw) * iy + Math.sin(yaw) * ix) / n, (-Math.sin(yaw) * iy - Math.cos(yaw) * ix) / n];
				me.moving = time;
				const speed = legs(ix, iy);
				[tx, tz] = [dx * speed, dz * speed];
			}
			const ease = 1 - Math.exp(-dt / (n > 0.05 ? 0.11 : 0.08));
			me.wx += (tx - me.wx) * ease;
			me.wz += (tz - me.wz) * ease;
			const [sx, sz] = [me.wx * dt, me.wz * dt];
			if (Math.hypot(sx, sz) > 1e-5) {
				// Only where there is something to stand on, and not through what is built.
				const ok = (x: number, z: number) => standAt(x, z) !== null && !barred(me.x, FREEBOARD + me.y + 0.06, me.z, x, FREEBOARD + me.y + 0.06, z, true);
				const [fromX, fromZ] = [me.x, me.z];
				if (ok(me.x + sx, me.z + sz)) Object.assign(me, { x: me.x + sx, z: me.z + sz });
				else if (FREEBOARD + me.y < -0.05 && standAt(me.x + sx, me.z + sz) === null && !barred(me.x, FREEBOARD + me.y + 0.06, me.z, me.x + sx, FREEBOARD + me.y + 0.06, me.z + sz, true) && !kitWorks.dryAt(me.x + sx, FREEBOARD + me.y + 0.06, me.z + sz, GRID)) {
					// Out of a room under the water by its door: into the sea, at the depth of its floor. A door that is not a
					// lock lets the sea in behind them.
					const left = kitWorks.roomAt(me.x, FREEBOARD + me.y + 0.06, me.z, GRID);
					if (left && openDoor(left.s, me.x, me.z, me.x + sx, me.z + sz, FREEBOARD + me.y + 0.06)) kitWorks.get(left.s)?.blocks.flood(left.at[0], left.at[1], left.at[2]);
					Object.assign(me, { x: me.x + sx, z: me.z + sz, wet: true, depth: Math.max(0.1, -(FREEBOARD + me.y) - 0.07), y: 0, rising: false, vx: me.wx * 0.6, vy: 0, vz: me.wz * 0.6, wx: 0, wz: 0 });
					audio.water();
					return ui.prompt(null);
				} else {
					// At a run, a rail with open water beyond is taken in stride.
					const rail = sprint && time - vaulted > 0.8 ? ledgeSpot() : null;
					if (rail && (rail.x - me.x) * me.wx + (rail.z - me.z) * me.wz > 0.5 * Math.hypot(rail.x - me.x, rail.z - me.z) * Math.hypot(me.wx, me.wz)) {
						vaulted = time;
						jump();
						return ui.prompt(null);
					}
					// Along a wall, or round the corner of one or through a doorway met a little off its middle: whichever
					// keeps the most of the way meant (feel.ts `slide`). Head on into a flat wall, they stop.
					const past = slidePast(sx, sz, (dx, dz) => ok(me.x + dx, me.z + dz), 1e-3);
					if (past) {
						Object.assign(me, { x: me.x + past.x, z: me.z + past.z });
						if (past.axis === "x") me.wz *= 0.5;
						if (past.axis === "z") me.wx *= 0.5;
					} else me.wx = me.wz = 0;
				}
				// The height underfoot is the top of whatever module is stood on.
				me.y = standAt(me.x, me.z) ?? me.y;
				me.strode += Math.hypot(me.x - fromX, me.z - fromZ);
				if (Math.hypot(me.wx, me.wz) > 0.05) me.facing = Math.atan2(me.wx, me.wz);
			}
			if (kitWorks.size()) {
				// The edge last stood at, for a moment's grace after stepping back from it; and a Jump kept from a moment ago, done now the edge is here.
				// Either way over: the edge they walk at, or the nearest one in a vault's reach (stepping back turns the walk away from it).
				const edge = ledgeSpot() ?? kitVaultSpot();
				if (edge) edgeSeen = { ...edge, at: time };
				if (jumpAsked !== null) {
					if (!within(jumpAsked, time, BUFFER)) {
						if (time - jumpAsked < BUFFER + 0.25) audio.deny();
						jumpAsked = null;
					} else if (edge) {
						jumpAsked = null;
						jump();
						return ui.prompt(null);
					}
				}
			}
			body.breath = Math.min(kit().breath, body.breath + BREATH_BACK * dt);
		}
		if (tug) body.breath = Math.min(kit().breath, body.breath + BREATH_BACK * dt);
		// What every prompt ends with: the bag, and something to eat when there is room for it.
		const food = ITEM_IDS.some((id) => foodOf(id) > 0 && (atHarbour() ? have(id) : (body.bag.get(id) ?? 0)) > 0);
		const tooled = living.kit().tools.length > 0;
		const inHandNow = living.held();
		const scopeKey: { key?: string; label: string; act?: Act }[] = inHandNow === "telescope" && scopeCan() ? (scope.up > 0.5 ? [{ key: "`", label: "Lower the telescope", act: "telescope" as const }, { key: "- =", label: `${Math.round(scope.power)}×` }] : [{ key: "`", label: "Raise the telescope", act: "telescope" as const }]) : [];
		const toolKey: { key?: string; label: string; act?: Act }[] = tooled ? [{ key: "Q", label: inHandNow ? `In hand: ${nodeOf(inHandNow)?.name ?? inHandNow}` : "Bare hands", act: "tool" as const }, ...scopeKey] : [];
		// At a drone dock: K builds another drone, as the workbench's K makes a tool.
		const marking = markKeys();
		const droneKey: { key?: string; label: string; act?: Act }[] = marking.length ? marking : dockHere() && !atBench() ? [{ key: "K", label: `Build a drone${costText(droneCost()) ? ` · ${costText(droneCost())}` : ""}`, act: "make" as const }] : [];
		const canLight = !me.wet && (living.has("torch") || living.owned("lamp"));
		const lightKey: { key?: string; label: string; act?: Act }[] = canLight ? [{ key: "L", label: living.lit() ? "Put the light out" : living.held() === "lamp" || !living.has("torch") ? "Light the lamp" : "Light the torch", act: "light" as const }] : [];
		const kitchen: { key?: string; label: string; act?: Act }[] = [...((food || (!me.wet && !me.ashore && larder >= 1)) && body.hunger <= FED - 4 ? [{ key: "R", label: "Eat", act: "eat" as const }] : []), { key: "B", label: "Bag", act: "bag" as const }];
		if (!tug && me.wet) {
			const out = wayOut();
			const pod = creatures.pod();
			const find = withinReach();
			const under = me.depth > 0.05;
			bodies.point(find && find.lies !== "shoal" && !me.work && !above ? { x: find.x - adrift.x, y: find.y, z: find.z - adrift.z } : null, time);
			if (me.work) return ui.prompt([{ label: `${me.work.label} · ${Math.round(Math.min(1, (time - me.work.since) / me.work.lasts) * 100)}%` }, { label: "Stay by it" }]);
			const hunt = creatures.hunt().mode;
			if (fight.cue && time >= fight.cue.opens) return ui.prompt([{ key: "Space", label: living.held() === "spear" ? "Thrust" : "Strike", act: "counter" as const }]);
			if (hunt === "charge" || hunt === "warn" || hunt === "reel") return ui.prompt([{ key: "Space", label: "Strike when the ring meets the mark", act: "counter" as const }, ...toolKey]);
			return ui.prompt([
				...workKeys(),
				...(me.towed ? [{ key: "H", label: "Let go", act: "hold" as const }, { label: "It goes where you look" }] : []),
				...(spareNear()
					? [{ key: "E", label: `Climb aboard the ${VESSELS[spareNear()?.kind ?? "tug"].name.toLowerCase()}`, act: "use" as const }]
					: tugs[0]?.upset !== undefined
					? out && out.d <= 0.001 && out.kind === "tug"
						? [{ key: "E", label: "Right the boat", act: "use" as const }]
						: [{ label: "Swim to the boat to right her" }]
					: out && out.d <= 0.001 && me.depth <= 0.5
						? [{ key: "E", label: out.kind === "ladder" ? "Climb onto the deck" : `Climb aboard the ${VESSELS[me.vessel].name.toLowerCase()}`, act: "use" as const }]
						: !me.towed
							? [{ key: "E", label: tugs[0]?.called ? "Whistle again" : `Call the ${VESSELS[me.vessel].name.toLowerCase()}`, act: "use" as const }]
							: []),
				...(hopperHere() ? hopperKeys() : find ? [find.lies === "shoal" && time - me.netted < netWait() ? { label: "Net is out" } : { key: "F", label: takeWord(find), act: "fish" as const }] : []),
				...(living.owned("horn") && !pod.with && time - horned >= 120 ? [{ key: "N", label: "Blow the conch", act: "horn" as const }] : []),
				...(pod.with && pod.far < POD_HOLD && !me.towed ? [{ key: "H", label: `Hold a ${pod.kind}`, act: "hold" as const }] : []),
				...(pod.with && pod.far < POD_FEED && (body.bag.get("fish") ?? 0) > 0 ? [{ key: "G", label: "Feed it a fish", act: "feed" as const }] : []),
				...(me.towed ? [] : under ? [{ key: "W", label: "Swim where you look" }, { key: "Space", label: "Surface", act: "rise" as const }] : [{ key: "W", label: "Swim: look down to dive" }, { key: "Shift", label: "Fast" }]),
				...toolKey,
				...droneKey,
				...(under && hullAt(me.x, me.z) ? [{ label: "Under the hull" }] : []),
				...(under ? [] : kitchen),
			]);
		}
		if (!tug && me.ashore) {
			const find = withinReach();
			const own = tugs[0];
			const near = own ? Math.hypot(own.x - me.x, own.z - me.z) <= BOARD_REACH : false;
			bodies.point(find && !me.work && !above ? { x: find.x - adrift.x, y: find.y, z: find.z - adrift.z } : null, time);
			if (me.work) return ui.prompt([{ label: `${me.work.label} · ${Math.round(Math.min(1, (time - me.work.since) / me.work.lasts) * 100)}%` }]);
			const by = fireNear();
			const wood = body.bag.get("wood") ?? 0;
			return ui.prompt([
				...workKeys(),
				...(find ? [{ key: "F", label: takeWord(find), act: "fish" as const }] : []),
				...lightKey,
				...(living.owned("fire") && (by ? wood >= 1 : wood >= FIRE.wood) ? [{ key: "V", label: by ? "Put a log on the fire" : "Lay a fire", act: "fire" as const }] : []),
				...(by ? [{ label: `Fire: ${Math.round(by.until - clock())} s` }] : []),
				...(atCache() && carried() > 0 ? [{ key: "T", label: "Stow at the cache", act: "stow" as const }] : []),
				...chestKey(),
				...(hoardHere() ? [{ key: "F", label: `Take from ${hoardHere()?.mark.label.replace(/^The /, "the ").replace(/^A /, "a ") ?? ""}`, act: "fish" as const }] : []),
				...(villageHere()?.cache ? [{ key: "F", label: `Open the ${villageHere()?.village.name ?? ""} cache`, act: "fish" as const }] : villageHere() ? [{ label: villageHere()?.village.name ?? "" }] : []),
				...((word) => (word ? [{ key: "E", label: word.label, act: "use" as const }] : []))(life.prompt()),
				...(living.owned("lamp") && (body.bag.get("fish") ?? 0) > 0 ? [{ key: "G", label: "Fill the lamp", act: "feed" as const }] : []),
				...toolKey,
				near ? { key: "E", label: `Board the ${boatWord()}`, act: "use" } : own?.called ? { key: "E", label: "Whistle again", act: "use" } : { key: "E", label: `Call the ${boatWord()}`, act: "use" },
				{ key: "W A S D", label: "Walk" },
				{ label: "Walk into the sea to swim" },
				...kitchen,
			]);
		}
		bodies.point(null);
		if (time > nextCall) ring();
		const own = tugs[0];
		if (!tug) {
			const near = own ? Math.hypot(own.x - me.x, own.z - me.z) <= BOARD_REACH : false;
			const casting = fishingSpot() !== null;
			if (below && me.aboard < 0)
				return ui.prompt([
					...(building ? [] : [{ key: "F", label: followed === null ? "Follow a drone" : "Follow the next drone", act: "fish" as const }]),
					...droneKey,
					{ label: fleetLine() },
					{ key: "W A S D", label: "Swim the view" },
					{ key: "Drag", label: "Look" },
					{ key: "Scroll", label: "Depth" },
					{ label: "Seabed builds: in the parts picker" },
				]);
			const rail: { ledge?: boolean } | null = ledgeSpot() ? { ledge: true } : kitVaultSpot() ? {} : null;
			const ready = atBench() ? living.ready()[0] : undefined;
			ui.prompt([
				...workKeys(),
				...(atBench() ? [ready ? { key: "K", label: `Make: ${ready.name}`, act: "make" as const } : { key: "Tab", label: "Workbench", act: "tech" as const }] : []),
				...quayFuelKeys(),
				...hopperKeys(),
				...(partHere("stall") ? [{ key: "B", label: "Stall: the bag and the store", act: "bag" as const }] : []),
				...(atBunk() ? [sleepy() ? { key: "Z", label: "Sleep till morning", act: "sleep" as const } : { label: "Bunk: sleep here from evening" }] : []),
				...(casting ? [netOut() > 0 ? { label: `Net is out · ${Math.ceil(netOut())} s` } : { key: "F", label: "Fish", act: "fish" as const }] : []),
				near ? { key: "E", label: `Board the ${boatWord()}`, act: "use" } : own?.called ? { key: "E", label: "Whistle again", act: "use" } : { key: "E", label: `Call the ${boatWord()}`, act: "use" },
				...(rail ? [{ key: "J", label: rail.ledge ? "Jump in: or run off the edge" : "Vault the rail: or run at it", act: "jump" as const }] : []),
				...((atHarbour() || onKitDeck()) && carried() > 0 ? [{ key: "T", label: "Stow the bag", act: "stow" as const }] : []),
				...chestKey(),
				...lightKey,
				...scopeKey,
				...droneKey,
				{ key: "W A S D", label: "Walk" },
				{ key: "Shift", label: "Run" },
				{ key: "Drag", label: "Look" },
				...kitchen,
			]);
			return;
		}
		// Off the boat since this frame began (over the side, or capsized): the instruments go.
		if (tugs[me.aboard] !== tug) return ui.helm(null);
		const next = nextVessel();
		// Alongside a mooring cleat: made fast there, they step up onto its deck.
		const ashore = cleatBerth(tug) !== null;
		const beach = shoreSpot(tug);
		const crane = craneTarget();
		ui.prompt([
			...(myth.cue() ? [{ key: "Space", label: armCue.open ? "Strike" : "Strike when the ring meets the mark", act: "counter" as const }] : []),
			...(beach ? [{ key: "E", label: "Step ashore", act: "use" as const }] : []),
			...chestKey(),
			...fuelKeys(tug),
			...(next && canChange(tug) ? [{ key: "Y", label: `Change to the ${VESSELS[next].name.toLowerCase()}`, act: "boat" as const }] : []),
			...(VESSELS[me.vessel].floats
				? [{ key: "Space C", label: (tug.alt ?? 0) > 0 ? "Rise, sink" : "Up ship" }]
				: VESSELS[me.vessel].flies
					? [(tug.alt ?? 0) > 0 ? { key: "Space C", label: flightOf(me.vessel).ground ? "Lift, settle" : "Climb, dive; twice, loop" } : { key: "Shift Space", label: flightOf(me.vessel).ground ? "Onto the cushion" : "Take off" }]
					: []),
			...(VESSELS[me.vessel].scoops ? [scooped > 0.05 ? { key: "F", label: `Let the water go · ${Math.round(scooped * 100)}%`, act: "fish" as const } : { label: "Skim fast to scoop" }] : []),
			...(me.vessel === "sub" ? [{ key: "C", label: "Dive" }, { key: "Space", label: "Surface" }, ...((tug.depth ?? 0) > 0.3 ? [{ key: "F", label: clawTarget(tug) ? `Claw: ${clawTarget(tug)?.label}` : "Claw", act: "fish" as const }] : [])] : []),
			...(living.owned("boatNet") && me.vessel === "tug" ? [{ key: "N", label: me.trawl ? "Haul the trawl" : "Shoot the trawl", act: "trawl" as const }] : []),
			...(me.lift
				? [{ label: "Crane lifting" }]
				: me.crane
					? [{ key: "Space", label: crane ? `Hook ${crane.label}` : "Swing the hook over something", act: "hook" as const }, { key: "A D", label: "Swing" }, { key: "W S", label: "Reach" }, { key: "X", label: "Stow the crane", act: "arm" as const }]
					: living.owned("boatArm") && me.vessel === "tug"
						? [{ key: "X", label: crane ? `Work the crane: ${crane.label} in reach` : "Work the crane", act: "arm" as const }]
						: []),
			...(atLocker() && carried() > 0 ? [{ key: "T", label: "Stow in the locker", act: "stow" as const }] : cargoKeys(tug)),
			...(Math.abs(tug.speed) < 1.2 && (tug.depth ?? 0) < 0.05 && !((tug.alt ?? 0) > 0) ? [{ key: "J", label: "Jump in", act: "jump" as const }] : []),
			...(ashore && !beach ? [{ key: "E", label: "Step off", act: "use" as const }] : []),
			...scopeKey,
			...(!ashore && !me.crane && !me.lift ? (me.vessel === "dinghy" ? [{ key: "A D", label: "Tiller" }, { key: "S", label: "Spill the wind" }] : [{ key: "W S", label: motorNow.rowing || (motorNow.dead && ENERGY[me.vessel].oars > 0 && !motorNow.limp) ? (me.vessel === "skiff" ? "Oars" : "Paddle") : "Engine" }, { key: "A D", label: VESSELS[me.vessel].flies && !flightOf(me.vessel).ground && (tug.alt ?? 0) > 0 ? "Bank; twice, roll" : "Rudder" }, { key: "Shift", label: "Full ahead" }]) : []),
		]);
		const compass = bearing(Math.cos(tug.heading), Math.sin(tug.heading));
		ui.helm({
			knots: Math.abs(tug.speed) * 1.94,
			astern: tug.speed < -0.05,
			degrees: compass.degrees,
			point: compass.point,
			engine: helmWord(tug, iy, way.state === "Pushed"),
			// The boats there are to change to, the one in use first marked: at a fuel tank, or anywhere in Creative.
			fleet: next && canChange(tug) ? VESSEL_ORDER.filter(hasBoat).map((id) => ({ id, name: VESSELS[id].name, on: id === me.vessel })) : null,
			// The bearing to the mark steered for, beside the boat's own heading.
			steer: ((to) => (to ? { label: to.label, degrees: to.degrees, point: to.point } : null))(steering()),
			fuel: fuelView(tug),
		});
	};

	/** The fleet: every boat the base keeps and what it is doing. */
	const fleet = () => ({
		tugs: tugs.map((tug, n) => {
			const yours = n === 0;
			return { n, doing: yours ? "yours" : "idle", order: -1, queue: 0, berth: "", free: !yours };
		}),
	});

	/** The land's own: what is out on it, what is said as the light goes, and what it costs to be there after dark. */
	let lit: Light = lightOf(cycle);
	let spoke = -100;
	let watched = 0;
	let shoreNear = Infinity;
	let radioDay = -1;
	const shore = (dt: number) => {
		const light = lightOf(cycle);
		const at = (tugs[me.aboard] ?? me);
		const who = !scenery.hasLand() || safeNow() ? null : { x: at.x + adrift.x, z: at.z + adrift.z, ashore: me.ashore && me.aboard < 0 && !fade, lights: lightsNow() };
		const seen = lurkers.tick(dt, light, who, inWeather(STORM.bold, weather));
		shoreNear = seen.out > 0 ? seen.near : Infinity;
		if (seen.hit && me.ashore) {
			const took = living.absorb("lurker");
			if (took) {
				audio.bite();
				syncKit();
				ui.news(took.spent ? `The ${took.name.toLowerCase()} took the blow, and is done for` : `The ${took.name.toLowerCase()} took the blow`, "bad");
			} else loseLife("lurker");
		}
		const was = lit;
		lit = light;
		const pick = (lines: readonly string[], from: number, to: number) => named_(lines[from + Math.floor(Math.random() * (to - from))] ?? "");
		if (light === "dusk" && was === "day" && (me.ashore || seen.out > 0)) {
			audio.eerie();
			ui.news(pick(NIGHT_LINES, 0, 6), "bad");
			spoke = time;
		}
		// The radio from the scrap, once a night, heard afloat.
		if (light === "night" && !me.ashore && !me.wet && radioDay !== day && loreCount(story.seen).wreck.found > 0 && !pendingLore) {
			radioDay = day;
			pendingLore = loreAt("radio", story.seen, { pick: Math.random() }) ?? null;
		}
		if (light !== "night" || seen.out === 0 || time - spoke < (me.ashore ? 7 : 24)) return;
		spoke = time;
		if (me.ashore) {
			audio.eerie();
			ui.news(pick(NIGHT_LINES, 6, NIGHT_LINES.length), "bad");
		} else if (seen.near < 12) ui.news(named_(WATCH_LINES[watched++ % WATCH_LINES.length] ?? ""));
	};
	let slept = false;
	/** The body through a frame: sleep, the dark after a life is lost, and hunger. */
	let hungry = false;
	const bodily = (dt: number) => {
		if (me.asleep >= 0) {
			const t = time - me.asleep;
			if (t > 1.4 && !slept) {
				slept = true;
				wakeUp();
			}
			if (t > 3) {
				me.asleep = -1;
				slept = false;
				ui.fade(null);
			}
			return;
		}
		if (fade) {
			const t = time - fade.since;
			if (!fade.turned && t > 0.9) {
				fade.turned = true;
				wake(fade.why);
			}
			if (t > 2) {
				fade = null;
				ui.fade(null);
			}
			return;
		}
		// Hunger comes on as fast as the difficulty has it; a Colonist's first day never takes them under the hungry mark.
		body.hunger = Math.max(day < 2 ? Math.min(body.hunger, HUNGRY) : 0, body.hunger - ((dt * FED) / DAY_SECONDS) * living.hunger() * mode.hunger);
		if (body.hunger < HUNGRY && !hungry) {
			audio.hungry();
			ui.news("Hungry: eat, or it costs a life", "bad");
		}
		hungry = body.hunger < HUNGRY;
		if (body.hunger <= 0 && !me.move) loseLife("starved");
	};
	/** A new day: in Survival a night ended alive and afloat counts; a colonist gets a lost life back. */
	const dawn = () => {
		if (fade) return;
		life.dawn();
		// A hidden thing (eggs.ts): on the fiftieth morning, a bottle with a note in it from the player themselves.
		if (day === BOTTLE_DAY && !world.gym && foundEgg("bottle")) ui.news(bottleLine(body.name), "good");
		// A night ended afloat adds to the run of them; one ended on the land ends it.
		if (me.ashore) todo.set("streak", 0);
		else todo.add("streak");
		// On the gentlest difficulty a lost life is back by morning; anywhere, with a sick-bay cot to be nursed in.
		if ((mode.mends || partSpots("cot").length > 0) && body.lives < kit().life) {
			body.lives++;
			if (!mode.mends) ui.news("Nursed in the sick bay: a life mended", "good");
		}
		if (me.ashore) return;
		body.nights++;
		todo.add("nights");
		renown.gain(RENOWN.night, `Night ${body.nights}`);
	};
	/** The shark's hunt, as the swimmer is told it; and whether this one has come close enough to bring the ring up. */
	let hunted = false;
	let ringShown = false;
	/** What hangs over the colonist just now, in a few words. */
	const warning = () => {
		const hold = me.aboard >= 0 ? myth.hold() : null;
		if (hold?.phase === "stir") return "The sea is boiling: get clear of it";
		if (hold && armCue.open) return "Strike";
		if (hold?.phase === "rise" || hold?.phase === "grasp") return `Kraken: strike each arm as the ring meets the mark, or keep way on and tear free${hold.holding ? ` · ${hold.holding} on her` : ""}`;
		const hunt = creatures.hunt().mode;
		if (me.wet && hunt === "circle") return "Shark circling";
		if (me.wet && fight.cue && time >= fight.cue.opens) return "Strike";
		if (me.wet && (hunt === "warn" || hunt === "charge" || hunt === "reel")) return "Shark closing: strike when the ring meets the mark";
		if (climate.id === "north-swell" && me.wet && warmth <= 0) return "Freezing: get out of the water";
		if (me.ashore && lit === "night" && shoreNear < Infinity && lightsNow().some((l) => Math.hypot(l.x - me.x - adrift.x, l.z - me.z - adrift.z) < l.r)) return guttering(living.burning()?.id === "torch" ? (living.burning()?.seconds ?? 99) : 99) > 0 ? `${LURKER_NAME}s ${Math.max(1, shown(shoreNear))} m: the torch is dying` : `${LURKER_NAME}s ${Math.max(1, shown(shoreNear))} m: they keep off the light`;
		if (me.ashore && lit === "night" && shoreNear < Infinity) return `${LURKER_NAME}s ${Math.max(1, shown(shoreNear))} m: get to the water`;
		if (lit === "night" && me.ashore) return "Night: get to the water";
		if (lit === "dusk" && (me.ashore || shoreNear < Infinity)) return `Dusk: the ${LURKER_NAME}s come out at dark`;
		if (body.hunger <= 0) return "Starving";
		if (climate.id === "north-swell" && me.wet && warmth < 35) return "Cold: get out and warm up";
		const burning = living.burning();
		if (burning && burning.seconds < 20) return `${burning.id === "torch" ? "Torch" : "Lamp"}: ${Math.ceil(burning.seconds)} s`;
		return "";
	};
	/**
	 * What is heard, said to the audio once a frame: the place the ear is in and where it is, the air there, the
	 * colonist's own footfalls and strokes, the other boats under way, and how near a danger is.
	 */
	const hearing = { strode: 0, stroke: 0, rung: -1, vault: false, bubbles: 3, forward: new THREE.Vector3(), up: new THREE.Vector3(), peers: new Map<string, { x: number; z: number }>(), at: 0 };
	/** How far a walker goes between one footfall and the next: two or so to the second at a walk, nearer four at a run. */
	const STRIDE = 0.28;
	const spaceNow = (): Space => {
		const eye = scene.camera.position;
		const tug = tugs[me.aboard];
		// Sound (audio.ts): below the dug ground, down a shaft or along a tunnel (caves.ts), the close dark ring of a cave, flooded or dry.
		if (!tug) { const g = solid.groundAt(me.x + adrift.x, me.z + adrift.z), feet = me.wet ? -me.depth : me.ashore ? g.y : FREEBOARD + me.y; if ((g.dug > 0.1 && g.bare - feet > 0.2) || caveRef?.caves.carvedAt(me.x + adrift.x, feet + 0.05, me.z + adrift.z)) return { kind: "cave", depth: Math.max(0, g.bare - feet), wet: me.wet }; }
		if (!tug && me.wet && me.depth > 0.05) return { kind: "under", depth: me.depth };
		// A sub under the water is a small steel room.
		if (tug && (tug.depth ?? 0) > 0.3) return { kind: "room" };
		// A room built under the waterline that the sea is shut out of.
		if (!tug && !me.wet && !me.ashore && FREEBOARD + me.y < -0.05 && kitWorks.size() > 0 && kitWorks.dryAt(me.x, FREEBOARD + me.y + 0.06, me.z, GRID)) return { kind: "room" };
		if (below) return { kind: "under", depth: Math.max(0, -eye.y) };
		return { kind: "open" };
	};
	const soundscape = (dt: number, night: number) => {
		const camera = scene.camera;
		const tug = tugs[me.aboard];
		const onFoot = !tug;
		// The ear is the eye; seen from above it is where the eye is looking, so that a town is not heard from the sky.
		camera.getWorldDirection(hearing.forward);
		hearing.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
		const ear = { x: camera.position.x, y: camera.position.y, z: camera.position.z };
		if (above) Object.assign(ear, { x: tug?.x ?? me.x, y: eyeAt.y, z: tug?.z ?? me.z });
		audio.setListener(ear, hearing.forward, hearing.up);

		const space = spaceNow();
		const flame = me.asleep < 0 && living.burning() ? 0.55 : 0;
		const now = clock();
		const fire = fires.reduce((most, one) => (one.until > now ? Math.max(most, 1 - Math.hypot(one.wx - adrift.x - ear.x, one.wz - adrift.z - ear.z) / 3) : most), flame);
		const home = raft.bounds();
		const going = tug ? Math.abs(tug.speed) : 0;
		audio.setAmbience({
			wind: (weather === "Storm" ? 0.9 : weather === "Windy" ? 0.55 : 0.1) + (climate.id === "north-swell" ? 0.1 : 0) + Math.min(0.4, going / 6),
			under: space.kind === "under" ? (space.depth ?? 0) / 4 : 0,
			night,
			ashore: me.ashore && !tug,
			cold: climate.id === "north-swell",
			tropics: climate.id === "lagoon",
			storm: weather === "Storm",
			residents: Math.hypot(ear.x - home.x, ear.z - home.z) < home.radius + 6 ? residents : 0,
			fire,
			wash: tug && (tug.depth ?? 0) < 0.3 ? Math.min(1, going / 2.6) : 0,
		});
		audio.ambience({ shore: me.ashore && !tug ? { x: me.x, z: me.z, land: ground, cover: (x, z) => scenery.cover(x + adrift.x, z + adrift.z) } : null, reef: space.kind === "under" ? () => Math.min(...seabed.seen(ear.x, ear.y, ear.z, 4).map((one) => Math.hypot(one.x - ear.x, one.y - ear.y, one.z - ear.z))) : null }); // sound
		audio.setSpace(space);

		// The colonist's own body: a footfall every stride, a swish on every stroke,
		// the rungs of a ladder, both feet after a vault, and the air they let go under the water.
		if (onFoot && !me.wet && !me.move && me.asleep < 0) {
			if (Math.floor(me.strode / STRIDE) !== Math.floor(hearing.strode / STRIDE)) {
				const surface: Surface = me.ashore ? "sand" : space.kind === "room" ? "steel" : weather === "Storm" ? "wet" : "plank";
				audio.step(surface, Math.hypot(me.wx, me.wz) / 1.2);
			}
		}
		hearing.strode = me.strode;
		if (onFoot && me.wet && Math.floor(me.stroke + 0.85) !== Math.floor(hearing.stroke + 0.85)) audio.stroke(me.depth > 0.05);
		hearing.stroke = me.stroke;
		if (onFoot && me.move) {
			const rung = me.move.arc < 0 ? Math.floor(Math.min(0.999, (time - me.move.since) / me.move.lasts) * 4) : -1;
			if (rung !== hearing.rung && rung >= 0) audio.rung();
			hearing.rung = rung;
			hearing.vault = me.move.arc >= 0;
		} else {
			if (hearing.vault && onFoot && !me.wet) audio.land(0.5);
			hearing.vault = false;
			hearing.rung = -1;
		}
		if (onFoot && me.wet && me.depth > 0.05) {
			hearing.bubbles -= dt;
			if (hearing.bubbles <= 0) {
				hearing.bubbles = 2.5 + Math.random() * 3.5;
				audio.bubbles(3 + Math.floor(Math.random() * 3));
			}
		} else hearing.bubbles = 1.2;

		// Every other boat under way: the supply tugs, and friends in theirs.
		const boats: BoatHeard[] = [];
		tugs.forEach((other, n) => {
			if (other === tug || other.placed === false || Math.abs(other.speed) < 0.08) return;
			// The town's own fleet is heard all day, a whole fleet at once: it is kept further down.
			boats.push({ id: `tug${n}`, x: other.x, y: -(other.depth ?? 0), z: other.z, level: Math.min(1, Math.abs(other.speed) / 2.4 + 0.1), kind: "tug" });
		});
		const since = Math.max(0.001, time - hearing.at);
		for (const [id, drawn] of peers) {
			if (!drawn.boat || !drawn.kind) {
				hearing.peers.delete(id);
				continue;
			}
			const [x, z] = [drawn.glide.x - adrift.x, drawn.glide.z - adrift.z];
			const was = hearing.peers.get(id);
			const speed = was ? Math.hypot(x - was.x, z - was.z) / since : 0;
			hearing.peers.set(id, { x, z });
			const vessel = VESSELS[drawn.kind];
			if (speed > 0.08 && speed < 30 && !vessel.sails) boats.push({ id: `peer${id}`, x, y: 0, z, level: Math.min(1, speed / 2.4 + 0.1), kind: MOTOR_OF[drawn.kind] });
		}
		hearing.at = time;
		audio.boats(boats);

		// A shark's interest, and the last of the breath, are in the music.
		const hunt = creatures.hunt();
		const inWater = onFoot && me.wet && !me.move;
		const shark = !inWater ? 0 : hunt.mode === "charge" || hunt.mode === "reel" ? 1 : hunt.mode === "warn" ? 0.75 : hunt.mode === "circle" || hunted ? 0.45 : 0;
		const air = inWater && me.depth > 0.05 && !mode.creative ? Math.max(0, 1 - body.breath / Math.max(1, BREATH_LOW)) * 0.8 : 0;
		audio.setDanger(Math.max(shark, air));
	};
	let wasNight = lookFor(map, cycle).light.night > 0.5;
	/** How dark the last frame was: what a sea that glows by night is lit by in this one. */
	let nightWas = lookFor(map, cycle).light.night;
	/** The hour a picture is lit for, as a share of the day, while one is being taken; null otherwise. */
	let pictureAt: number | null = null;

	return {
		/** Advances the game; returns what to hand `scene.frame()`. */
		tick(now: number, dt: number, width: number, height: number) {
			// No frame moves the game on by more than a short step, and the game's clock moves only by what it is stepped
			// by: a tab back from the background, or a stall, does not throw anything by the length of it.
			dt = Math.min(Math.max(0, dt), MAX_STEP);
			// Any knock heavy enough (a hull into something at speed, a hard landing off a wave, a bite, a soaking, a leap
			// from high) holds the world a moment as a clean blow does: by how far it shook the view since the last frame.
			const trauma = follow.trauma();
			hitstop = Math.max(hitstop, holdFor(trauma - traumaWas));
			traumaWas = trauma;
			if (hitstop > 0) {
				// A blow just landed: for the length of the hold the game's clock all but stands, and what it missed is left out.
				const held = Math.min(hitstop, dt) * (1 - HITSTOP_PACE);
				hitstop -= dt;
				ticking.skip(-held);
				dt -= held;
			}
			now = ticking.at(now, dt);
			time = now;
			timers.drain(now);
			// The living bottom grows on the game's time; what first moves into a player's planting is told.
			seabed.ecology.age(dt);
			for (const one of seabed.ecology.arrivals().slice(0, 1)) ui.news(`${LIFE[one.life].label} moved in`, "good");
			size = { width, height };
			raft.tick(now);
			workCranes(dt);
			drive(dt);
			sail(dt);

			cycle = dayAfter(cycle, dt);
			if (cycle >= 1) {
				cycle -= 1;
				day++;
				audio.dawn();
				dirty = true;
				dawn();
			}
			if (now > weatherUntil) forecast();
			finds.tick(clock());
			strewFirst();
			finds.attend(time, { x: scene.camera.position.x + adrift.x, y: scene.camera.position.y, z: scene.camera.position.z + adrift.z }, scene.camera.quaternion);
			shore(dt);
			bodily(dt);
			for (const guest of [...guests]) {
				// A visitor looks about: a few steps one way, a stand, a few steps back.
				const beat = ((guest.until - time) % 8) / 8;
				const pacing = beat > 0.25 && beat < 0.5 ? 1 : beat > 0.75 ? -1 : 0;
				const at = guest.mesh.group.position;
				// The kit's deck stands a storey under FREEBOARD: they stand on its floor, and never pace off it or into a machine.
				const deckAt = (x: number) => {
					const under = kitWorks.underfoot(x, at.z, FREEBOARD - RISE, GRID);
					return under.blocked ? null : under.top;
				};
				if (!kitWorks.size() || deckAt(at.x + pacing * 0.09 * dt) !== null) at.x += pacing * 0.09 * dt;
				guest.mesh.group.rotation.y = pacing >= 0 ? Math.PI / 2 : -Math.PI / 2;
				const top = kitWorks.size() ? deckAt(at.x) : null;
				at.y = top !== null ? top + blockLift(at.x, at.z, top) : raft.deckLift(at.x, at.z) + FREEBOARD;
				guest.mesh.pose(time, pacing ? "walk" : "idle", pacing ? 0.09 : 0);
				if (time < guest.until) continue;
				bodies.drop(guest.mesh);
				guests.splice(guests.indexOf(guest), 1);
			}
			for (let n = hanging.length - 1; n >= 0; n--) if (now > (hanging[n]?.until ?? 0)) hanging.splice(n, 1);
			// Nobody is handed a card while they are in the water, over a rail or in the dark.
			// Nor at the helm of a boat under way, nor in the middle of building: a card would cover what they are doing.
			const underWay = Math.abs(tugs[me.aboard]?.speed ?? 0) > 0.15;
			const busy = me.wet || me.move !== null || fade !== null || (me.ashore && lit === "night") || underWay || time - partBuiltAt < 8;
			// What has been found waits for a free hand: looked at once a second.
			if (!telling && !calling && !busy && now - lastTold > 1) {
				lastTold = now;
				tell();
			}
			if (sizeNow() >= WAVE_SIZE && now > nextDisaster && !omen) disaster();
			runOmen();
			// For a picture the light is whatever hour has been asked for; the day itself goes on as it was.
			const look = under(lookFor(seaMap(nightWas), pictureAt ?? cycle), dt);
			nightWas = look.light.night;
			seaTick(nightWas);
			// What lies wholly under the water is not drawn for an eye above a sea it cannot see into.
			scenery.below(scene.camera.position.y < 0.5 || below || glassNow < 1);
			pelagic.tick(dt, lifeAround(look.light.night));
			myth.tick(dt, mythAround(look.light.night));
			nightShare = look.light.night;
			const night = look.light.night > 0.5;
			if (night && !wasNight && pictureAt === null) {
				audio.dusk();
				ui.heard?.("dusk");
			}
			if (pictureAt === null) wasNight = night;
			audio.setNight(look.light.night);
			audio.setMood(...moodNow(look.light.night));
			audio.setSea(calm);
			soundscape(dt, look.light.night);
			storm(dt, look.light.night);
			vista.tick(time, dt, look.light.night);
			// A hidden thing (eggs.ts): on a full-moon night out on the water, once in a world, a whale comes up and breaches.
			const afloat = (me.aboard >= 0 || me.wet) && !me.ashore && !world.gym;
			if (dt > 0 && moonWhaleNow(fullMoon(day), lightOf(cycle) === "night", afloat, world.eggs?.includes("moon") ?? false, Math.random() / dt) && foundEgg("moon")) {
				creatures.hurry(true);
				ui.news(MOON_WHALE_LINE, "good");
			}

			if (now - lastShift >= SHIFT) {
				// From when it was due, not from this frame: the shifts do not slip by a frame each.
				lastShift += SHIFT;
				shiftsPaid++;
				payday();
				dirty = true;
			}
			feel(dt);

			flow = kitFlowOf(baseNow());
			// The goal line says one thing: the tracked mission's next step; else, in the first hour, its next step; else
			// nothing. Practice has its own steps (tour.ts) and its own goals: what to build with the kit.
			ui.goals(world.gym ? gymGoals() : (missionGoal() ?? purpose.line() ?? firstStep())); // purpose: the chapter's goal and its next step
			ui.body(
				{
							lives: body.lives,
							most: kit().life,
							breath: me.wet && (me.depth > 0.05 || body.breath < kit().breath - 0.05) ? { have: body.breath, most: kit().breath } : null,
							fed: body.hunger,
							bag: { count: carried(), limit: kit().carry, stored: stored() },
							warn: warning(),
							// A mark steered for has the line to itself; without one it is the nearest thing worth going to, in the water or ashore.
							hint: steerLine() || ((me.wet || me.ashore) && me.aboard < 0 ? pointer() : ""),
						},
			);
			ui.hud({
				residents,
				waiting: Math.max(0, settlers - residents),
				cells: kitTally().cells,
				day,
				phase: phaseAt(cycle),
				weather,
				mood: moodOf(townMood.mood),
				sad: residents && moodOf(townMood.mood) === "sad" ? residents : 0,
				effects: hanging.map((e) => e.label),
				size: sizeNow(),
				machines: machinesAll(),
				renown: renown.total(),
				power: { made: flow.powerMade, needed: flow.powerUsed },
				food: { made: flow.foodMade, needed: flow.foodEaten },
				water: { made: flow.waterMade, needed: flow.waterDrunk },
				collect: uncollected(),
				larder,
				drift: driftNow(),
			});
			if (dirty && now - lastSave > 3) {
				lastSave = now;
				dirty = false;
				persist();
			}
			tend(dt);
			live(dt);
			errands();
			showBody();
			lay();
			fitOut();
			if (ui.meters) {
				const list: { id: string; label: string; value: number; tone: "good" | "warn" | "bad" }[] = [];
				const tone = (v: number): "good" | "warn" | "bad" => (v > 0.5 ? "good" : v > 0.22 ? "warn" : "bad");
				const air = body.breath / Math.max(1, kit().breath);
				if (me.wet && (me.depth > 0.05 || air < 0.99)) list.push({ id: "air", label: "Air", value: air, tone: tone(air) });
				const burning = living.burning();
				const sinking = burning?.id === "torch" && guttering(burning.seconds) > 0;
				if (burning) list.push({ id: burning.id, label: sinking ? "Torch, dying" : burning.id === "torch" ? "Torch" : "Lamp", value: burning.left, tone: sinking ? "bad" : tone(burning.left) });
				const by = fireNear(FIRE.keeps * 1.5);
				if (by) list.push({ id: "fire", label: "Fire", value: Math.min(1, (by.until - clock()) / FIRE.most), tone: by.until - clock() < FIRE.fades ? "bad" : tone((by.until - clock()) / FIRE.burns) });
				if (climate.id === "north-swell" && warmth < 99) list.push({ id: "warmth", label: "Warmth", value: warmth / 100, tone: tone(warmth / 100) });
				const plate = living.armour();
				if (plate.most > 0) list.push({ id: "armour", label: "Armour", value: plate.have / plate.most, tone: tone(plate.have / plate.most) });
				ui.meters(list);
			}
			// Through the colonist's eyes: standing on a deck, or up in the tug's wheelhouse.
			const tug = tugs[me.aboard];
			const off = !tug && (me.wet || me.ashore || me.move !== null);
			let helmAt: ReturnType<typeof helmNow> = null;
			const eye = me.move
				? moveEye()
				: tug
					? (() => {
							// The helm's place in each boat, as its model has it: the tug's flying bridge, the dinghy's side deck, the
							// skiff's console, the speedboat's bucket seat, the jet ski's saddle, the sub's dome, the seaplane's cockpit.
							steerHelm(tug, dt);
							helmAt = helmNow(tug);
							return helmAt ? { x: helmAt.eye.x, y: helmAt.eye.y, z: helmAt.eye.z } : { x: tug.x, y: raft.heightAt(tug.x, tug.z, 1) + 0.3, z: tug.z };
						})()
					: { x: me.x, y: footLift() + FREEBOARD + EYE + me.y, z: me.z };
			// On their feet the eye comes after them: up a step without a jolt, down a drop as a short fall. Put somewhere
			// else altogether, it is there.
			const afoot = !me.move && !tug && !me.wet && !me.ashore && me.asleep < 0;
			// It is their height on what they stand on that it follows, not the swell's: the deck's own rise and fall is theirs at once.
			const swell = footLift();
			if (afoot && !passing && Math.hypot(me.x - footWas.x, me.z - footWas.z) < 0.5) {
				footEye = stepEye(footEye, eye.y - swell, dt, EYE - 0.045);
				eyeLag = footEye.y + swell - eye.y;
				eye.y = footEye.y + swell;
			} else {
				footEye = eyeAtRest(eye.y - swell);
				eyeLag = 0;
			}
			[footWas.x, footWas.z] = [me.x, me.z];
			if (!me.move && !tug && (me.wet || me.ashore)) {
				// Swimming, the eye rides at the waterline or goes under with them; ashore, it follows the ground. The body rides
				// the swell, crest and trough alike, and the eye with it: held up at the calm sea's level over a storm's trough, it
				// would be left in the air above the swimmer and whatever swims with them.
				const top = raft.heightAt(me.x, me.z, 1);
				// Down at the bottom the eye keeps over the sand's ripples and the rock, whatever the swell over it.
				const want = me.ashore ? shoreFeet() /* landbuild */ + EYE : me.depth > 0.05 ? Math.max(-me.depth + top - 0.02, (caveSwimFloor() ?? solidUnder(me.x, me.z)) + 0.17) : top + 0.04 + (keepStill?.() ? 0 : 0.012 * Math.sin(time * 2.4));
				me.eye += (want - me.eye) * Math.min(1, dt * 12);
				eye.y = me.eye;
			} else me.eye = eye.y;
			// The head rides the stroke in the water and the step on foot.
			if (!me.move && !tug && !keepStill?.()) eye.y += me.wet ? me.bob : 0.009 * Math.abs(Math.sin((me.strode / 0.36) * Math.PI)) * Math.min(1, Math.hypot(me.wx, me.wz) / 0.6);
			if (passing) {
				// Through a hatch: from where the eye was to where it is now, over the time the way takes.
				const u = (time - passing.since) / passing.lasts;
				if (u >= 1 || me.move || tug) passing = null;
				else {
					const k = passage(u);
					Object.assign(eye, { x: passing.from.x + (eye.x - passing.from.x) * k, y: passing.from.y + (eye.y - passing.from.y) * k, z: passing.from.z + (eye.z - passing.from.z) * k });
				}
			}
			Object.assign(eyeAt, eye);
			eyeLift = blockLift(eye.x, eye.z, eye.y);
			// A dive: straight down from where they are, as deep as the wheel has set, and never into the seabed.
			const sunkBy = off ? 0 : follow.sunk();
			if (sunkBy > 0) {
				// From a boat, Below goes down to just over the bottom, where the reef, the weed and the fish are, not into the blue between.
				const deep = Math.max(-Math.max(follow.plunge(), 9), solidUnder(eye.x, eye.z) + 1.3);
				if (!tug) {
					eye.x += belowAt.x * sunkBy;
					eye.z += belowAt.z * sunkBy;
				}
				eye.y += ((chaseY() ?? Math.max(-Math.max(follow.plunge(), 9), solidUnder(eye.x, eye.z) + 1.3)) - eye.y) * sunkBy * sunkBy * (3 - 2 * sunkBy);
			}
			// From above the view rides over wherever they are, close in: as close as the base is small, so a starter raft is
			// seen whole and near, a grown base as before. Over a boat under way it keeps up with her and looks where she is going.
			// The bigger the craft, the further back: the Lun and the V6 are seen whole.
			const flat = above && !me.move ? follow.update({ x: tug ? tug.x : eye.x, z: tug ? tug.z : eye.z, radius: tug ? Math.max(2.6, 3.2 * VIEW_HALF[me.vessel]) : Math.min(2.6, Math.max(0.7, raft.bounds().radius * 1.3)) }, dt, undefined, tug && tug.upset === undefined ? { heading: tug.heading, speed: tug.speed, turn: tug.turn, flying: (tug.alt ?? 0) > 0 } : undefined) : follow.update(raft.bounds(), dt, eye);
			// From above, the view goes down with a sub and up with a seaplane: it is the boat it rides over, not the
			// water. Under the surface it closes in until it is under too, so the sub is seen and not the waves over it.
			const rides = above && !me.move && tug ? ((tug.depth ?? 0) > 0.05 ? -(tug.depth ?? 0) : (tug.alt ?? 0)) : 0;
			const view = rides
				? (cam: THREE.PerspectiveCamera) => {
						flat(cam);
						cam.position.y += rides;
						if (rides < 0 && cam.position.y > -0.3) {
							const k = Math.max(0.12, (-0.3 - rides) / (cam.position.y - rides));
							cam.position.set(eye.x + (cam.position.x - eye.x) * k, rides + (cam.position.y - rides) * k, eye.z + (cam.position.z - eye.z) * k);
						}
						if (rides < 0) cam.position.y = Math.max(cam.position.y, solidUnder(cam.position.x, cam.position.z) + 0.3);
					}
				: flat;
			// The right hand, before the eyes: it sways with the stride and the stroke, and trails a turn of the head.
			const yawNow = follow.yaw();
			const going = me.wet ? Math.hypot(me.vx, me.vy, me.vz) : Math.hypot(me.wx, me.wz);
			// A swimmer under way pulls with the arm, stroke after stroke, quicker the faster they go.
			const stroking = me.wet && !tug && !me.move && time - me.moving < 0.2 && going > 0.08;
			if (stroking && !hand.busy && time >= fight.locked && !fight.cue) hand.play("stroke", Math.max(0.6, 1.05 - 0.35 * Math.min(1, going / 0.9)));
			// At the helm the view leans as she does, and both fists are on the control, where it is drawn this frame: the
			// hands are hung on the eye first, leaning with it.
			leanEye(tug && !above && !me.move && sunkBy < 0.1 ? tug : null, dt);
			bodies.aim(eye, yawNow, follow.pitch(), !outside() && !fade && me.asleep < 0 && !(tug && sunkBy > 0.1), eyeTilt);
			const atHelm = tug && helmAt && !me.move && !above && sunkBy < 0.1 ? helmAt : null;
			const [right, left] = [viewGrip(atHelm?.right ?? null), viewGrip(atHelm?.left ?? null)];
			const sway = { moving: time - me.moving < 0.2 ? Math.min(1, going / 0.9) : 0, wet: me.wet, under: me.depth > 0.05, turn: Math.max(-1, Math.min(1, (yawNow - yawWas) / Math.max(dt, 1e-3) / 3)), alight: living.burning()?.id === "torch" };
			// A telescope put to the eye takes the right hand off whatever it held.
			const lifting = scopeTick(dt);
			hand.update(time, dt, { ...sway, helm: lifting > 0 ? null : right, telescope: lifting });
			me.mesh?.raise?.(lifting > 0.5 ? 1 : 0);
			scopeTell();
			const other = left ? bodies.leftHand() : null;
			if (other) other.update(time, dt, { ...sway, helm: left });
			if (lefty) lefty.group.visible = left !== null;
			lefty = other ?? lefty;
			// How far each fist is from where the control is held, as drawn: nothing at all once the hand has closed on it.
			const fistOff = (who: typeof hand | null, grip: typeof right) => (who?.fist && grip ? who.fist().distanceTo(new THREE.Vector3(...grip.at)) : null);
			gripsSeen = { right: fistOff(hand, right), left: fistOff(other, left), turn: helmState.turn, at: [...((right ?? left)?.at ?? [])], figure: Boolean(me.mesh?.group.visible) };
			yawWas = yawNow;
			bodies.tick(time, dt, me.wet && me.depth > 0.05 && !tug ? eye : null);
			shine(look.light.night);
			// Through a telescope at the eye, last of all: the view narrowed, and turned a little by the hand and the swell.
			const leaning = above
				? (cam: THREE.PerspectiveCamera) => {
						view(cam);
						keepOut(cam.position, dt);
					}
				: (cam: THREE.PerspectiveCamera) => {
						view(cam);
						cam.quaternion.premultiply(eyeTilt);
						scopeView(cam);
					};
			tour();
			return { view: spy ? spyView : leaning, look };
		},
		/** Picks what the next tap on the seabed builds; null puts it away. */
		setTool(next: SeabedId | null) {
			tool = next;
			if (next) seedHeld = null;
		},
		tap(x: number, y: number, under = false) {
			dirty = true;
			// With a tool for digging in hand a click is a stroke of it, where the eyes are on.
			if (workTool && me.aboard < 0) return void (working.until = time + 0.45);
			// landbuild: with a seed in hand a click plants it a short way ahead, on the land or the seabed.
			if (seedHeld) return void sowHeld(x, y);
			// Building on the seabed: a foundation or an anchor goes down off what is built, anything else where the tap lands on the bottom.
			if (isSeabed(tool)) {
				const kind = tool;
				if (!allowed(SEABED.find((k) => k.id === kind) ?? {})) return ui.say("Not in this climate", x, y);
				if (kind === "foundation" || kind === "anchor") {
					// Off what is built with the kit: where the tap lands on the water by it, or on it.
					const kit = kitTapSpot(x, y);
					if (!kit) return audio.deny();
					if (kitTieRoom() <= 0) return ui.say("What is built here is held already", x, y);
					if (!pay(kind, sunkCost(kind), x, y)) return;
					tie(kind, kit);
				} else {
					// Where the tap lands on the bottom, in the world's metres.
					const point = seabed.pick(scene.camera, (x / size.width) * 2 - 1, 1 - (y / size.height) * 2);
					if (!point) return;
					if (sunk.some((b) => Math.hypot(b.wx - point.x, b.wz - point.z) < 4)) return ui.say("Too close", x, y);
					if (!pay(kind, sunkCost(kind), x, y)) return;
					const b = { kind, x: point.x - adrift.x, z: point.z - adrift.z, wx: point.x, wz: point.z, deck: -1, held: 0, at: null };
					sunk.push(b);
					stand(b);
				}
				bedStale = true;
				audio.rise();
				raised(kind);
				settle();
				return;
			}
			void under;
			return tapWater(x, y);
		},
		/** For tests: where things are and what is going on. */
		debug: () => ({
			/** The game's clock, and seconds until what it is counting down to. */
			clock: time - OPENS,
			unsaved,
			due: { shift: lastShift + SHIFT - time, disaster: nextDisaster - time, wave: timers.left("wave", time), waiting: timers.size(), paid: shiftsPaid },
			/** The colonist off the decks: in the water or ashore, how deep, what they could climb, vault or take, and what the readout points at. */
			swimmer: { wet: me.wet, depth: me.depth, gloom, ashore: me.ashore, towed: me.towed, rising: me.rising, moving: me.move !== null, eye: { ...eyeAt }, ground: ground(me.x, me.z), floor: floorAt(me.x + adrift.x, me.z + adrift.z), exit: wayOut(), rail: kitVaultSpot(), reach: withinReach(), hint: (me.wet || me.ashore) ? pointer() : "", underHull: hullAt(me.x, me.z), warn: warning() },
			/** Lives, breath, hunger, the bag and the store, and what the body can do. */
			body: { lives: body.lives, breath: body.breath, hunger: body.hunger, bag: Object.fromEntries(body.bag), store: Object.fromEntries(body.store), carried: carried(), friends: body.friends, kit: kit(), nights: body.nights, harvested: body.harvested, escaped: body.escaped, name: body.name, fading: fade !== null },
			harvest: finds.debug(),
			/** What shows where the finds are (gulls, glints), a new world's first driftwood, and how the first minutes stand: the shark's lesson, what the first rank has seen done, the sea's next doing and the wave on its way. */
			marks: { ...finds.marks(), flotsam: (world.flotsam ?? []).map(([x, z]) => ({ x: x - adrift.x, z: z - adrift.z, there: finds.around(x, z, 0.05, ["float"]).length > 0 })) },
			renown: { total: renown.total(), recent: renown.recent() },
			biome: { clear: !scenery.blocked(raft.bounds().x + adrift.x, raft.bounds().z + adrift.z), hoards: [...hoardsTaken], id: seaNow.first.id, label: seaNow.first.label, share: seaNow.share, next: seaNow.second.id, safe: safeNow(), known: [...seasKnown], origin: [...origin], calm: ambient.calm, mist: ambient.mist, murk: ambient.murk, glass: glassNow, moon: fullMoon(day), land: scenery.info().regions, marks: scenery.marks() },
			onboard: { taught: body.taught, fair: fairStart(), nextDisaster, wave: omen ? { since: time - omen.since, off: Math.hypot(ridge.position.x - raft.bounds().x, ridge.position.z - raft.bounds().z), shown: ridge.visible } : null, surge: Math.max(0, surge - time), zoom: follow.zoom(), guide: [...guide] },
			life: pelagic.debug(),
			myth: { ...myth.debug(), about: myth.about(), relics: [...relics], feats: [...feats], storm: stormNow, cue: armCue.open, who: mythWho()?.afloat ?? null },
			shark: creatures.hunt(),
			/** What moves on the builds: the crane's hook, a farm's trolley; each about its deck's middle. */
			movers: [...[...craneHooks.values()].flatMap((one) => (Object.entries(one.hook) as [string, THREE.Mesh][]).map(([kind, mesh]) => ({ build: "crane", go: 0, kind, shown: mesh.visible, out: one.out, drop: one.drop, x: mesh.position.x - one.post.x, y: mesh.position.y, z: mesh.position.z - one.post.z })))],
			/** The stilt villages: how many, which are found, what is taken, and the one in reach. */
			/** The villagers and their boats near the colonist, square by square. */
			npcs: [...villageViews.values()].map((one) => one.people.debug()),
			/** The missions: what is in hand and how far along, what is done, the goal line, and what they have put in the water. */
			missions: life.debug(),
			villages: { count: allVillages().length, squares: [...villageViews.keys()], list: allVillages().map((v) => ({ id: v.id, name: v.name, kind: v.kind, style: v.style, story: v.story, x: v.x, z: v.z, extent: v.extent, jetty: { ...v.jetty.tie, y: (v.platforms[v.jetty.from]?.top ?? FREEBOARD) - FREEBOARD }, people: v.roles.length, caches: v.loot.map((c) => ({ id: c.id, x: c.x, z: c.z })) })), seen: [...villageLog.seen], taken: [...villageLog.taken], here: villageHere()?.village.name ?? null, cache: villageHere()?.cache?.id ?? null },
			/** The helm's wheel, if it is showing: where it is and how far it is turned; and the crane's ring. */
			helm: { ...gripsSeen, side: helmState.side, pull: helmState.pull, eye: { ...eyeAt }, tilt: 2 * Math.acos(Math.min(1, Math.abs(eyeTilt.w))) },
			pod: creatures.pod(),
			/** The land: the light, what is out on it, and how near. */
			shore: { light: lit, near: shoreNear, out: lurkers.debug(), land: scenery.hasLand(), lights: lightsNow(), shining: litNow, meadows: scenery.meadowCount() },
			weather: { kind: weather, fx: weatherFx !== null },
			todo: todo.list(),
			/** The size of what is built, and what is counted for it. */
			size: { size: sizeNow(), cells: cellsAll(), machines: machinesAll(), built: [...builtOnce] },
			/** The telescope: in the hand, how far up, how many times larger it makes the view and at what it is set, how far its round has closed in, the camera's look, and what is at the middle of the round. */
			telescope: { held: living.held() === "telescope", up: scope.up, atEye: hand.atEye ?? 0, power: scope.power, times: scope.times, closed: scope.closed, fov: scene.camera.fov, eyeFov: 68, spread: scope.spread, way: scope.way.toArray(), drift: { ...scope.drift }, line: scope.line, seen: scope.seen, handShown: hand.group.visible, can: scopeCan() },
			/** What is felt: the knock the view has taken and what it does to the eye, and the hold a blow leaves. */
			feel: { trauma: follow.trauma(), hitstop: Math.max(0, hitstop), ...follow.feel(), tool: living.held(), eyeLag, passing: passing !== null },
			/** What is felt: the knock the view has taken and what it does to the eye, the hold a blow leaves, and the lens. */
			me: { x: me.x, z: me.z, aboard: me.aboard, y: me.y },
			/** Drift: how far the town has gone from its founding site, where it is in the world, how it is moving, the current there, and what the water is good for. */
			drift: { ...driftNow(), x: adrift.x, z: adrift.z, world: whereIs(), vx: way.vx, vz: way.vz, stream: stream(), push: { ...push }, here, map: { fish: map.fish, mine: map.mine, crops: map.crops, calm: map.calm } },
			/** Anchoring: what is down, what it holds and what the town needs. */
			anchoring: { ...holding(), up: anchorsUp, tied: sunk.filter(tied).map((b) => ({ kind: b.kind, deck: b.deck, wx: b.wx, wz: b.wz, down: b.at !== null })) },
			/** The seabed: every build, where it lies from the town and in the world, and whether it still serves. */
			seabedBuilds: (rateBed(), sunk.map((b) => ({ kind: b.kind, x: b.x, z: b.z, wx: b.wx, wz: b.wz, deck: b.deck, serving: serving.includes(b) }))),
			/** How many things are in the scene: it should be the same after going to another base and back. */
			objects: wreck.parent?.children.length ?? 0,
			/** The camera: whether it is below, how far through the surface, and where it is. */
			camera: { below, above, sunk: follow.sunk(), plunge: follow.plunge(), x: scene.camera.position.x, y: scene.camera.position.y, z: scene.camera.position.z, yaw: follow.yaw(), floor: floorAt(scene.camera.position.x + adrift.x, scene.camera.position.z + adrift.z), dir: scene.camera.getWorldDirection(new THREE.Vector3()).toArray() },
			tugs: tugs.map((t) => ({ x: t.x, z: t.z, job: t.job, heading: t.heading, speed: t.speed, sent: t.sent, called: t.called, offDeck: offBase(t.x, t.z) })),
			/** The colonist's boat at the wheel: how it is moving. */
			boat: (() => {
				const tug = tugs[me.aboard];
				return tug ? { vessel: me.vessel, depth: tug.depth ?? 0, battery: tankOf(me.vessel).kwh, fuel: fuelDebug(tug), boom: me.boom, wind: windNow(), x: tug.x, z: tug.z, heading: tug.heading, speed: tug.speed, turn: tug.turn, input: me.held ?? { ix: me.ix, iy: me.iy } } : null;
			})(),
			fleet: fleet(),
			/** What is learned, held and worn; the skills; what burns; the cold; armour; and whether the artist's figure, hand and gear are in. */
			living: { kit: living.kit(), owned: living.tech().nodes.filter((n) => n.state === "owned").map((n) => n.id), ready: living.ready().map((n) => n.id), skills: living.skills(), lit: living.lit(), burning: living.burning(), keeps: living.keeps(), armour: living.armour(), warmth, rig: RIGGED },
			/** How the body is moving: through the water, over the ground, where the stroke is, what is under the hand, and whether asleep. */
			motion: { vx: me.vx, vy: me.vy, vz: me.vz, wx: me.wx, wz: me.wz, stroke: me.stroke, strode: me.strode, facing: me.facing, work: me.work && { ...me.work, done: (time - me.work.since) / me.work.lasts }, asleep: me.asleep >= 0, trawl: me.trawl, lift: me.lift, crane: me.crane, hook: hookOver()?.toArray() ?? null },
			/** A shark fight: the moment that is open, blows landed, and the arm's lockout. */
			fight: { cue: fight.cue && { opens: fight.cue.opens - time, closes: fight.cue.closes - time }, hits: fight.hits, locked: Math.max(0, fight.locked - time), early: fight.early !== null, tells: fight.tells, rings: fight.rings, rangLate: fight.rangLate, asked: asked && { what: asked.what, ago: time - asked.at } },
			fires: fires.map((f) => ({ x: f.wx - adrift.x, z: f.wz - adrift.z, left: f.until - clock() })),
			lights: lightsNow(),
			seen: seen.reduce((sum, v) => sum + v, 0),
			settlers, residents, sunk: sunk.map((b) => b.kind), mood: { mood: moodOf(townMood.mood), level: townMood.mood, sad: townMood.sad }, waiting: Math.max(0, settlers - residents), kit: { ...kitTally(), counts: Object.fromEntries(kitTally().counts), dry: Object.fromEntries(kitTally().dry) }, hoppers: Object.fromEntries(hoppers), nextCall, time, flow, pressures: pressures(),
			/** Power: what share of what is wanted there is. */
			power: { powered: flow.powered },
			oil: sunk.filter((b) => b.kind === "rig").map((b) => ({ x: b.x, z: b.z, held: b.held, pay: oilPay(b) })),
			larder,
			netOut: netOut(),
			uncollected: uncollected(),
			seabed: { ...bed },
			/** What has been found and read, what was answered to a favour, the card that is up, and whether a villager is talking. */
			story: { seen: [...story.seen], choices: { ...story.choices }, telling: telling?.id ?? null, asking: life.talking() ? "village" : null },
		}),
		/** For tests: run a shift now; cast a net off the raft; collect from a deck (or everything); bring a fragment of lore on as its card; answer the card that is up. */
		testShift() {
			payday();
		},
		/** For tests: a tidal wave sets out for the decks now. */
		testWave() {
			tidalWave();
		},
		testCast() {
			// Just off the edge of what is built.
			const b = raft.bounds();
			const water = { x: b.x + b.radius + 0.4, z: b.z };
			const p = at();
			lastCast = -100;
			const got = castYield(water.x, water.z);
			cast(water.x, water.z, p.x, p.y);
			return { ...got, larder, fish: body.store.get("fish") ?? 0, caught: got.fish };
		},
		testCollect() {
			for (const rig of sunk) if (rig.kind === "rig") pump(rig, size.width / 2, size.height / 2);
			return [];
		},
		testBeat(id?: string) {
			const lore = id ? LORE.find((l) => l.id === id) : loreAt("beach", story.seen);
			if (!lore || telling) return null;
			showBeat(loreBeat(lore));
			return `lore:${lore.id}`;
		},
		testAnswer(n = 0) {
			if (telling) answerBeat(n);
			else if (life.talking()) life.answer(n);
			else return false;
			return true;
		},
		testDrift(dx: number, dz: number) {
			adrift.x += dx;
			adrift.z += dz;
			for (const b of sunk) {
				if (tied(b)) {
					[b.wx, b.wz] = [b.x + adrift.x, b.z + adrift.z];
					stand(b);
				} else [b.x, b.z] = [b.wx - adrift.x, b.wz - adrift.z];
			}
			bedStale = true;
			slide();
			rate(true);
			return { ...adrift };
		},
		testSeabed(kind: SeabedId, wx: number, wz: number) {
			const b = { kind, x: wx - adrift.x, z: wz - adrift.z, wx, wz, deck: -1, held: 0, at: null };
			sunk.push(b);
			stand(b);
			bedStale = true;
			return sunk.length;
		},
		/** For tests: where the base's middle is on screen. */
		testScreen: () => at(),
		/** For tests: where a point of the world's water is on screen. */
		testPoint: (wx: number, wz: number) => screenOf(wx - adrift.x, wz - adrift.z),
		/** For tests: Renown added. */
		/** For tests: the base grown to at least size `to`, as if that much more had been built. Returns the size. */
		testSize(to: number) {
			grownBy += Math.max(0, Math.floor(to) - sizeNow());
			settle();
			return sizeNow();
		},
		testRenown(n: number) {
			renown.gain(n, "Test");
			settle();
			return { renown: renown.total(), size: sizeNow() };
		},
		/** For tests: bring the next friend's call on now. */
		hurryCall() {
			nextCall = 0;
		},
		/** For tests: so many people have come to the base. Returns how many live there: those with a bunk. */
		testSettle(n: number) {
			settlers = Math.max(1, Math.round(n));
			census();
			// What they make and eat is counted again at once, not at the next frame.
			flow = kitFlowOf(baseNow());
			return residents;
		},
		/** Whether the colonist is being watched from above. */
		get above() {
			return above;
		},
		/** Lifts the view above the colonist, or puts it back behind their eyes. Nothing else changes. */
		setAbove(on: boolean) {
			above = on;
			liftedForSpeed = false;
		},
		/** Steers for a mark picked on the chart, by what to call it and where it is in the world; null lets it go. One at a time, and reaching it lets it go. */
		steerFor(mark: { label: string; x: number; z: number } | null) {
			steered = mark ? { label: mark.label, x: mark.x, z: mark.z } : null;
		},
		steeredFor: () => (steered ? { ...steered } : null),
		/** Picture: the scene is lit for an hour of its own choosing while it is on, and the day goes on underneath as it was. */
		picture(on: boolean) {
			pictureAt = on ? cycle : null;
		},
		/** Steps the hour a picture is lit for, round the clock. Says the hour it now is, 0 to 24. */
		pictureHour(by: number) {
			if (pictureAt === null) return -1;
			pictureAt = (((pictureAt + by / 24) % 1) + 1) % 1;
			return Math.round(pictureAt * 24) % 24;
		},
		walk,
		swim,
		act,
		/** The telescope: held to the eye for as long as it is asked for (`true`). */
		telescope(on: boolean) {
			scope.held = on;
		},
		/** Whether it is in the hand and could be put up; and whether it is up. */
		telescopeReady: () => scopeCan(),
		telescopeUp: () => scope.up > 0.5,
		/** Its strength changed, by a wheel's `factor` or a key's step (1 stronger, −1 weaker). False with it down: the wheel is the view's. */
		telescopePower(by: { factor: number } | { step: 1 | -1 }) {
			if (scope.up <= 0.5) return false;
			scope.power = "factor" in by ? powerBy(scope.power, by.factor) : powerStep(scope.power, by.step);
			return true;
		},
		/** Whether the colonist has a module in hand, to build with; and takes module `n` (1 and up) in hand, or puts it away (the same again, or 0). */
		building: () => building !== null,
		/** The button is held, or let go, with a part in hand: held, parts are laid along a row as the hand moves. Let go, says how many were. */
		builderHold(on: boolean) {
			const laid = laying?.cells.size ?? 0;
			laying = on && building && barShown() ? { since: time, last: -1, cells: new Set(), level: null, yaw: follow.yaw(), pitch: follow.pitch(), x: me.x, z: me.z } : null;
			return on ? 0 : laid;
		},
		/** For tests: the mark that shows where a part would go: where it is, whether it is red and why. */
		testGhost: () => ({ part: preview.shown ? preview.key : "", shown: ghost.visible, x: ghost.position.x, y: ghost.position.y, z: ghost.position.z, red: ghost.geometry === ghostPaint.no, why: ghostGoal.refused }),
		/**
		 * A number key: takes the part in place `n` of the bar (1 to 9) in hand; the same again, or any other number,
		 * empties the hand. False where there is no bar.
		 */
		pickBlock(n: number) {
			if (!barShown()) return false;
			barChoose(n - 1 === barAt ? -1 : n - 1);
			if (building) audio.ui();
			return true;
		},
		/** The wheel, or a pad's bumper: the next place of the bar (`by` 1) or the one before (-1), the empty hand between the last and the first. */
		barStep(by: number) {
			if (!barShown()) return false;
			barChoose(barStep(barAt, by));
			if (building) audio.ui();
			return true;
		},
		/** The bar as it is: its nine places, which is chosen, and how the part in hand would go down. */
		bar: () => ({ slots: bar.map((slot) => (slot ? { ...slot } : null)), at: barAt, pass: making.pass, turn: making.turn, shown: barShown(), free: mode.creative }),
		/** Chooses a place of the bar without taking a turn about it: from a tap on it, or the picker. -1 empties the hand. */
		barChoose(at: number) {
			if (barShown()) barChoose(at);
		},
		/** Puts a part in a place of the bar, in a style and a paint; null empties the place. */
		barSet(at: number, slot: { id: string; style?: number; colour?: number } | null) {
			if (!barShown()) return;
			const part = slot ? partOf(slot.id) : undefined;
			barPut(at, slot && part ? { id: part.id as PartId, style: slot.style ?? 0, colour: slot.colour ?? 0 } : null);
		},
		/** Two places of the bar change over: a part dragged from one to another. The chosen place stays where it is. */
		barSwap(a: number, b: number) {
			if (!barShown() || ![a, b].every((n) => Number.isInteger(n) && n >= 0 && n < BAR_SLOTS)) return;
			[bar[a], bar[b]] = [bar[b] ?? null, bar[a] ?? null];
			barSync();
			dirty = true;
		},
		/** A part's picture, as an image's address: drawn the first time it is asked for and kept (thumbs.ts). */
		thumb: (id: string, style = 0, colour = 0) => (partOf(id) ? thumbs.part(id as PartId, style, colour) : ""),
		/** A seabed build's picture, as an image's address, for the parts picker: the build alone, filling its picture. */
		seaThumb: (id: SeabedId) =>
			thumbs.of(
				`sea:${id}`,
				() => {
					const solid = seabedParts(id).filter((g) => g.getAttribute("aTint"));
					return solid.length ? { solid } : null;
				},
				{ round: 0.5, up: 0.6 },
			),
		/** How many pictures have been drawn: for a test that each is drawn once. */
		testThumbs: () => thumbs.count(),
		/** What a part costs here in a style, as the page pictures it: each thing it takes and how many. Nothing in Creative. */
		partBill(id: string, style = 0) {
			return partPrice(id, style).items.map(([item, n]) => ({ item: item as string, n, have: have(item) }));
		},
		/** What has been built, weighed and counted, a line each. */
		builtSaid: () => builtSaid(),
		/**
		 * The builder, for whoever else sets parts down (a builder drone under the water): where the hand points, the
		 * part in hand as it would go down, why a part cannot go in a cell (any cell: in the air, under the water, on
		 * the seabed; "" where it can, and `REFUSALS` has each reason in words), and setting one down there. Who does
		 * it and how long they take is the caller's affair: `place` builds at once, pays unless `free`, and can be undone.
		 */
		builder: {
			aim: () => aimBlock(),
			inHand: () => partInHand(),
			refused: (at: Cell, part: { id: PartId; style: number; turn: number } | null = partInHand(), free = false, on?: TestOn): Refusal => (part ? cellRefused(at, part, free, spotFor(on)) : "nothing"),
			why: (refusal: Refusal) => (refusal ? REFUSALS[refusal] : ""),
			place: (at: Cell, part: { id: PartId; style: number; colour: number; turn: number; pass: boolean } | null = partInHand(), free = false, on?: TestOn): Refusal => (part ? putPart(at, part, free, true, spotFor(on)) : "nothing"),
			onGround: (x: number, z: number, on?: TestOn) => onGround(x, z, spotFor(on).frame),
		},
		/** For tests: the colonist walks on a heading (radians, +x toward +z) for `seconds`; and the view tipped by `down` radians from level. */
		testHead(heading: number, seconds: number) {
			follow.face(heading);
			me.held = { ix: 0, iy: 0.7 };
			this.testRun(seconds);
			me.held = null;
			return { x: me.x, z: me.z, y: me.y, wet: me.wet };
		},
		testTip(heading: number, down: number) {
			follow.face(heading);
			follow.tipTo(down);
			this.testRun(0.4);
			return follow.pitch();
		},
		/** For tests: the colonist put in the sea at a point of the town's frame (y below the water's level); and swum on a heading for `seconds`. */
		testSwimAt(x: number, y: number, z: number) {
			Object.assign(me, { x, z, wet: true, ashore: false, aboard: -1, depth: Math.max(0.1, -y), y: 0, move: null, rising: false, vx: 0, vy: 0, vz: 0 });
		},
		testSwimDir(heading: number, seconds: number) {
			follow.face(heading);
			me.held = { ix: 0, iy: 0.7 };
			this.testRun(seconds);
			me.held = null;
			return { x: me.x, z: me.z, depth: me.depth, wet: me.wet };
		},
		/** From the builder's rows: the material, shape or paint with that place in its row; a quarter turn more, or a fine one. */
		builderPick(row: "build" | "fit" | "live" | "styles" | "colours" | "turn" | "fine" | "pass", n = 0) {
			if (!barShown()) return;
			if (row === "build" || row === "fit" || row === "live") takeUp(PARTS.filter((m) => m.group === row)[n]?.id ?? building);
			const slot = bar[barAt];
			if (row === "styles" && slot) {
				const kinds = stylesOf(slot.id).length;
				barPut(barAt, { ...slot, style: ((n % kinds) + kinds) % kinds });
			}
			if (row === "colours" && slot) barPut(barAt, { ...slot, colour: ((n % COLOURS.length) + COLOURS.length) % COLOURS.length });
			if (row === "turn") making.turn = (making.turn + 1) % 4;
			// A finer turn, for a structure begun with nothing to fix to: 15° at a time, round to where it began.
			if (row === "fine") fineTurn = (fineTurn + 1) % 6;
			if (row === "pass") making.pass = !making.pass;
			if (row === "turn" || row === "fine" || row === "pass" || row === "styles" || row === "colours") audio.ui();
		},
		/** The next (1) or last (-1) part, style or paint, from the keys. */
		builderStep(row: "shapes" | "styles" | "colours", by: number) {
			if (row === "colours") return this.builderPick("colours", making.colour + by);
			if (row === "styles") return this.builderPick("styles", making.style + by);
			this.barStep(by);
		},
		/** Undoes the last thing built or taken away; fills on from the last part to the hand; takes in hand the part looked at. */
		builderUndo: () => (barShown() ? (undoBlock(), true) : false),
		builderFill: () => (building && barShown() ? fillBlock() : undefined),
		builderCopy: () => (barShown() ? copyBlock() : undefined),
		/** Takes away the part looked at, with or without one in hand. */
		builderDig: () => (barShown() ? digBlock() : undefined),
		/**
		 * For tests: a module put straight into a cell; what is built; and where the hand points. Cells are of the first
		 * structure (the base's own grid) unless a structure is named (`on`: its id, or an aim's `on` as `testBlocks`
		 * gives it, whose frame finds the structure begun there).
		 */
		testBlock: (x: number, y: number, z: number, id: string, turn = 0, colour = 0, style = 0, pass = false, on?: TestOn) => kitWorks.put(spotFor(on).s, x, y, z, id, turn, colour, 0, style, pass),
		testDry: (x: number, y: number, z: number, on?: TestOn) => kitWorks.get(spotFor(on).s)?.blocks.dry(x, y, z) ?? false,
		/** The low corner of a cell (of the first structure, or `on`), where it is in the town's frame, and the swell's lift over its middle. */
		testCellAt: (cell: [number, number, number], on?: TestOn) => {
			const frame = spotFor(on).frame;
			const corner = { ...toWorld(frame, cell[0] * B, cell[2] * B), y: GRID_Y + cell[1] * RISE };
			const m = middleIn(frame, cell);
			return { ...corner, lift: blockLift(m.x, m.z, corner.y), middle: { x: m.x, z: m.z } };
		},
		testBorn: (x: number, y: number, z: number, id: string, daysAgo: number) => kitWorks.put(0, x, y, z, id, 0, 0, worldClock() - daysAgo * DAY_SECONDS),
		/** For tests: every structure there is, its frame and how many parts it has (built, and marked). */
		testStructures: () => kitWorks.list().map((st) => ({ id: st.id, frame: { ...st.frame }, count: st.blocks.size, plans: st.plans.size, parts: st.blocks.all().map((one) => ({ at: one.at, slot: one.slot, id: one.id, turn: one.turn })) })),
		/** For tests: what a point of the town's frame is in, for a walker (`underfoot`) and in which structure's room. */
		testWorksAt: (x: number, y: number, z: number) => ({ under: kitWorks.underfoot(x, z, y, GRID), solid: kitWorks.solidAt(x, y, z, GRID, true), room: kitWorks.roomAt(x, y, z, GRID) }),
		/** For tests: a free foundation's turn, in fine steps (15° each), as Shift with the Turn key gives. */
		testFine: (steps: number) => void (fineTurn = steps),
		/** Enters everything in the guide at once, unsaid: for a test that is listening for other news. */
		testKnown: () => GUIDE.forEach((one) => guide.add(one.id)),
		/** Enters these in the guide, unsaid. */
		testSee: (ids: string[]) => ids.forEach((id) => guide.add(id)),
		testFreeBuild: () => void (freeBuild = true),
		/** For tests: the builder drones: the rovFleet's line and counts, each drone, what is marked, the squid and the wrecks; and what of them is drawn. */
		testDrones: () => ({
			line: fleetLine(),
			...rovFleet.counts(dockBerths()),
			docks: docks(),
			drones: rovFleet.drones().map((drone) => ({ id: drone.id, x: drone.x, y: drone.y, z: drone.z, heading: drone.heading, state: drone.state, charge: drone.charge, load: drone.load.length, dock: drone.dock })),
			jobs: rovFleet.jobs().map((job) => ({ kind: job.kind, at: job.at, slot: job.slot, by: job.by })),
			plans: plans.size(),
			squid: rovFleet.squid(),
			wrecks: rovFleet.wrecks().map((wreck) => ({ ...wreck })),
			followed,
			drawn: droneView.debug(),
		}),
		/** For tests: another drone, paid for or (`free`) not; squid kept away, or let come; one brought on now from `far` off. */
		testDroneAdd: (free = true) => (free ? rovFleet.add() : (buyDrone(), rovFleet.owned)),
		testSquidOff: (on = true) => void (noSquid = on),
		/** For tests: a part set in a cell as a click there would set it (by hand above the water, marked for the drones under it), turned as asked; and one taken away so. */
		testMark(x: number, y: number, z: number, id: PartId, turn = 0, style = 0, on?: TestOn) {
			const was = { building, aimedAt, aimedSite, turn: making.turn, style: making.style };
			[building, aimedAt, aimedSite, making.style] = [id, [x, y, z], spotFor(on), style];
			making.turn = (((turn - facing(spotFor(on).frame) - (id === "roof" ? 2 : 0)) % 4) + 4) % 4;
			const had = kitWorks.size() + plans.size();
			placeBlock();
			[building, aimedAt, aimedSite, making.turn, making.style] = [was.building, was.aimedAt, was.aimedSite, was.turn, was.style];
			return kitWorks.size() + plans.size() > had;
		},
		/** For tests: the part in a cell's slot taken away as a Shift-click on it would: by hand, by a mark for the drones, or (only marked) its mark taken off. */
		testDig(x: number, y: number, z: number, slot: Placed["slot"], on?: TestOn) {
			const s = spotFor(on).s;
			const [real, plan] = [kitWorks.at(s, x, y, z, slot), plans.at(s, x, y, z, slot)];
			const hit = real ?? plan;
			if (!hit) return false;
			const was = building;
			[building, aimedHit] = [building ?? "floor", { hit, plan: !real }];
			digBlock();
			[building, aimedHit] = [was, null];
			return true;
		},
		/** For tests: the lowest storey a cell can be at in a column of the grid: standing on the seabed there. */
		testBed: (x: number, z: number, on?: TestOn) => bedLevel(x, z, spotFor(on).frame),
		/** For tests: what somebody with their feet at a point of the grid would stand on there (a height over the still sea), or null. */
		testFloorUnder: (x: number, y: number, z: number, on?: TestOn) => {
			const m = middleIn(spotFor(on).frame, [x, y, z]);
			return kitWorks.underfoot(m.x, m.z, GRID_Y + y * RISE + 0.03, GRID).top;
		},
		testSquid: (far?: number) => rovFleet.bring(droneEnv(), far),
		/** For tests: the last part set down, to fill on from; the hand made to point at a cell; and a fill to it. */
		testLastPut: (x: number, y: number, z: number, slot: "f" | "c" | "e0" | "e1" | "e2" | "e3", on?: TestOn) => void (lastPut = kitWorks.at(spotFor(on).s, x, y, z, slot)),
		testAimAt: (x: number | null, y = 0, z = 0, on?: TestOn) => void ([aimedAt, aimedSite] = x === null ? [null, null] : [[x, y, z], spotFor(on)]),
		/**
		 * For tests: the view through the colonist's eyes turned to look at a point of the town's frame (as still as the
		 * grid: the swell's lift there added), and where the hand points then.
		 */
		testLookAt(x: number, y: number, z: number) {
			const eye = { x: eyeAt.x, y: eyeAt.y - eyeLift, z: eyeAt.z };
			const [dx, dy, dz] = [x - eye.x, y - eye.y, z - eye.z];
			follow.face(Math.atan2(dz, dx), Math.atan2(-dy, Math.hypot(dx, dz)));
			this.testRun(0.4);
			return building ? aimBlock() : null;
		},
		/** For tests: the view turned on the middle of a cell as it is drawn this moment (lifted by the swell over it), and where the hand points then. */
		testLookAtDrawn(x: number, y: number, z: number, on?: TestOn) {
			const m = middleIn(spotFor(on).frame, [x, y, z]);
			const lift = blockLift(m.x, m.z, m.y);
			scene.camera.lookAt(m.x, m.y + lift, m.z);
			scene.camera.updateMatrixWorld();
			return { lift, eye: scene.camera.position.toArray(), aim: building ? aimBlock() : null };
		},
		testFill: () => {
			fillBlock();
			aimedAt = null;
		},
		/** For tests: the height of the sea at a point of the town's frame, as it is drawn (chop and all), or as moored decks and what is built ride it (`deck`). */
		testSea: (x: number, z: number, deck = false) => raft.heightAt(x, z, deck ? raft.deckChop() : 1),
		/** For tests: the game's clock, and the clock the sea was last drawn by. They must be the same. */
		testClocks: () => ({ game: time, drawn: scene.drawnAt() }),
		testGuide: () => ({ entered: [...guide], reef: [...reef], systems: kitWorks.systems() }),
		testBlocks: () => ({ lifts: { foot: footLift(), deck: raft.deckLift(me.x, me.z), grid: blockLift(me.x, me.z) }, ...kitWorks.buoyancy(), structures: kitWorks.list().filter((st) => st.blocks.size || st.plans.size).length, making: { ...making }, wet: me.wet, aim: building ? aimBlock() : null, bar: bar.map((slot) => slot?.id ?? null), barAt, at: cellAt(me.x, FREEBOARD + me.y - 0.01, me.z, GRID), home: [...homeCell], y: me.y, building }),
		/** Takes out one boat by name, from the picker: where boats can be changed, and only one that is had. */
		chooseBoat(id: string) {
			const tug = tugs[0];
			if (!tug || !(id in VESSELS) || id === me.vessel) return;
			const want = id as VesselId;
			if (!hasBoat(want)) return audio.deny();
			changeBoat(want);
		},
		/** Creative's picker: at the helm of any boat or aircraft at once, put out wherever the colonist's own lies. False outside Creative. */
		takeVessel(id: string) {
			const tug = tugs[0];
			if (!mode.creative || !tug || !(id in VESSELS)) return false;
			const want = id as VesselId;
			if (me.aboard !== 0) Object.assign(me, { aboard: 0, wet: false, ashore: false, move: null });
			if (want !== me.vessel) changeBoat(want, true);
			return me.vessel === want;
		},
		/** Whether the player is in the water. */
		swimming: () => me.wet && me.aboard < 0,
		/** At a boat's wheel. */
		atHelm: () => me.aboard >= 0,
		/** Whether the colonist is on the land or between places: there is no looking below from there. */
		ashore: () => me.aboard < 0 && (me.ashore || me.move !== null),
		/** Whoever is in the water, as the sea's animals see them; null on a deck, a boat or the land. */
		swimmer: (): Swimmer | null => (!me.wet || me.aboard >= 0 || me.move || fade || safeNow() ? null : { x: me.x, y: -me.depth, z: me.z, under: hullAt(me.x, me.z), bait: body.bag.get("fish") ?? 0, keen: mode.shark, shallow: ground(me.x, me.z) !== null, held: me.towed, hx: me.hx, hz: me.hz, friends: body.friends }),
		/** A shark's hunt moves on. */
		sharkStage(stage: "circling" | "closing" | "gone", driven = false) {
			if (stage === "closing") ringShown = true;
			if (stage === "circling") {
				hunted = true;
				ringShown = false;
				fight.hits = 0;
				audio.fin(false, creatures.hunt());
				ui.news("Shark circling", "bad");
			} else if (stage === "closing") {
				audio.fin(true, creatures.hunt());
				ui.news(living.held() === "spear" ? "Shark closing: Space to thrust when the ring meets the mark" : "Shark closing: Space to strike when the ring meets the mark", "bad");
			} else if (hunted) {
				hunted = false;
				if (ringShown) body.taught = true;
				if (fade) return;
				ui.news(driven ? `The ${creatures.pod().kind}s drove the shark off` : "The shark has gone", "good");
				body.escaped++;
			}
		},
		bitten() {
			hunted = false;
			fight.hits = 0;
			fight.cue = null;
			ui.counter?.(null);
			// The first shark of a save is a lesson: it comes in under the ring, bumps, and goes. From the second, the bite is real.
			const lesson = !body.taught;
			body.taught = true;
			dirty = true;
			if (mode.creative || lesson) {
				follow.kick(0.4);
				return ui.news("The shark bumped you and turned away");
			}
			const took = living.absorb("shark");
			if (took) {
				audio.bite(creatures.hunt());
				follow.kick(0.7);
				ui.hurt?.();
				syncKit();
				return ui.news(took.spent ? `The ${took.name.toLowerCase()} took the bite, and is done for` : `The ${took.name.toLowerCase()} took the bite`, "bad");
			}
			loseLife("shark");
		},
		podStage(stage: "came" | "left") {
			const kind = creatures.pod().kind;
			ui.news(stage === "came" ? `${kind === "orca" ? "Orcas" : "Dolphins"} are with you` : `The ${kind}s have gone`, stage === "came" ? "good" : undefined);
		},
		/** The bag and the store, for its list: each thing, how many are carried and stowed, and how much it feeds. */
		bag: () => ({
			name: body.name,
			count: carried(),
			limit: kit().carry,
			stored: stored(),
			harbour: atHarbour(),
			rows: ITEM_IDS.filter((id) => have(id) > 0).map((id) => ({ id, label: itemName(id, 2), carried: body.bag.get(id) ?? 0, stored: body.store.get(id) ?? 0, food: foodOf(id) })),
			// Full jerrycans carried, by what is in them, and what the raft's fuel tank holds: nothing of either in Creative.
			cans: mode.creative ? [] : FUEL_KINDS.filter((kind) => cans[kind] > 0).map((kind) => ({ label: `Jerrycan of ${FUELS[kind].name}, ${CAN} L`, n: cans[kind] })),
			quayFuel: mode.creative ? "" : storeWord(),
		}),
		/** Eats one of something. */
		useItem(id: ItemId, what: "eat") {
			if (fade) return;
			if (what === "eat") eat(id);
		},
		/** For tests: into the water off the base (or out of it), at a depth; onto the nearest land; beside the nearest find of a kind. */
		testSwim(on = true, depth = 0) {
			if (!on) return embark();
			const home = homeSpot();
			const spot = { x: home.x + 1.6, z: home.z };
			// Clear of whatever is built with the kit: out past its east side, level with its middle.
			const box = kitBox();
			if (box && spot.x > box[0] - 0.5 && spot.x < box[2] + 0.5 && spot.z > box[1] - 0.5 && spot.z < box[3] + 0.5) Object.assign(spot, { x: box[2] + 0.6, z: (box[1] + box[3]) / 2 });
			Object.assign(me, { ...spot, aboard: -1, y: 0, wet: true, ashore: false, depth, rising: false, move: null });
		},
		testFind(item: ItemId, lies: Find["lies"]) {
			const find = finds.find(item, lies, me.x + adrift.x, me.z + adrift.z);
			if (!find) return null;
			const [x, z] = [find.x - adrift.x, find.z - adrift.z];
			// Within arm's reach of it (half a unit): a step east in the water, all but over it on the land, where the ground may fall away between.
			Object.assign(me, { x: x + (lies === "land" ? 0.12 : 0.3), z, aboard: -1, y: 0, move: null, wet: lies !== "land", ashore: lies === "land", depth: lies === "bed" ? -find.y - 0.3 : lies === "shoal" ? -find.y : 0, rising: false });
			return find;
		},
		/** For tests: into the water over the nearest thick seagrass, `over` units above it (or at the surface if it is shallower than that); null if the place has none. */
		/** For tests: ashore on village `n`'s jetty (or beside cache `cache` of it), in the world's frame; null if there is no such village. */
		testVillage(n = 0, cache = -1) {
			const v = villageList[n];
			if (!v) return null;
			const at = cache >= 0 ? v.loot[cache] : { x: v.jetty.x, z: v.jetty.z };
			if (!at) return null;
			// On the deck beside it: from the spot, toward the village's middle, until there is deck underfoot.
			let spot = { x: at.x, z: at.z };
			for (let k = 0; k <= 10 && villageGround(allVillages(), spot.x, spot.z) === null; k++) spot = { x: at.x + ((v.x - at.x) * k) / 20, z: at.z + ((v.z - at.z) * k) / 20 };
			Object.assign(me, { x: spot.x - adrift.x, z: spot.z - adrift.z, aboard: -1, y: 0, move: null, wet: false, ashore: true, depth: 0 });
			return { name: v.name, ground: ground(me.x, me.z) };
		},
		/** For tests: the heart of a storm (fury 0..1, null to let the forecast decide), and the boat's flights so far. */
		testStorm(fury: number | null) {
			stormForce = fury;
			forced = fury === null ? null : "Storm";
			weatherUntil = 0;
		},
		/** For tests: the crates aboard for a village, and what is on offer here (cargo.ts); and how the boat is shoved and stalled by a soaking. */
		testFreight: () => ({ aboard: freight, offer: tugs[0] && me.aboard === 0 ? cargoOffer(tugs[0]) : null, there: Boolean(tugs[0] && cargoThere(tugs[0])), shove: { ...shove }, stalled: Math.max(0, stalled - time), tipping, upset: tugs[0]?.upset !== undefined, course: tugs[0]?.course ?? null, heading: tugs[0]?.heading ?? 0 }),
		/** For tests: the boat the colonist is aboard put at a point in the world's frame, heading `heading`. */
		testSail(x: number, z: number, heading?: number) {
			const tug = tugs[me.aboard];
			if (!tug) return false;
			Object.assign(tug, { x: x - adrift.x, z: z - adrift.z, speed: 0, turn: 0, kx: 0, kz: 0, ...(heading === undefined ? {} : { heading }) });
			return true;
		},
		/**
		 * For tests: what is solid on the starter raft's deck, as offsets from its middle; the colonist stood at an offset on it;
		 * and the colonist walked straight at an offset for `seconds`, with where they end up.
		 */
		testSolids() {
			const c = homeSpot();
			const out: { x: number; z: number; solid: boolean }[] = [];
			// Every point with deck underfoot, and whether something stands there.
			const feet = FREEBOARD - RISE;
			for (let x = -0.9; x <= 0.9; x += 0.03)
				for (let z = -0.9; z <= 0.9; z += 0.03) {
					const under = kitWorks.underfoot(c.x + x, c.z + z, feet + 0.03, GRID);
					if (under.top !== null && Math.abs(under.top - feet) < 0.02) out.push({ x, z, solid: under.blocked });
				}
			return out;
		},
		/** For tests: the colonist stood at a point from home's middle, at `y`: by default on what is built with the kit there (a deck of the starter raft's, or one laid a storey up), else at the decks' level. */
		testStand(x: number, z: number, at?: number) {
			const c = homeSpot();
			const top = kitWorks.size() ? kitWorks.underfoot(c.x + x, c.z + z, FREEBOARD + 0.3, GRID).top : null;
			const y = at ?? (top !== null && top >= 0 ? top - FREEBOARD : 0);
			Object.assign(me, { x: c.x + x, z: c.z + z, aboard: -1, wet: false, ashore: false, y, move: null, wx: 0, wz: 0 });
		},
		testWalk(x: number, z: number, seconds: number) {
			const c = homeSpot();
			follow.face(Math.atan2(c.z + z - me.z, c.x + x - me.x));
			me.held = { ix: 0, iy: 0.7 };
			this.testRun(seconds);
			me.held = null;
			return { x: me.x - c.x, z: me.z - c.z, wet: me.wet, inside: kitWorks.underfoot(me.x, me.z, FREEBOARD + me.y + 0.03, GRID).blocked };
		},
		/** For tests: how deep the seabed is under a point of the world. */
		testFloor: (x: number, z: number) => floorAt(x, z),
		/** For tests: how many of each reef fish, bottom animal and growth are laid round the eye. */
		/** For tests: plants a growth or lets an animal go a stroke ahead of the eye (see `spawnLife`). */
		testSpawnLife: (kind: string, n = 8) => spawnLife(kind, n),
		/** For tests: the living bottom round the eye: what grows, what lives, what is drawn and what it costs. */
		testEcology: (on?: boolean) => {
			if (on !== undefined) seabed.ecology.switch(on);
			return seabed.ecology.report();
		},
		/** For tests: lets `seconds` go by for the sea's growth and life alone. */
		testEcoGrow: (seconds: number) => seabed.ecology.grow(seconds),
		/** Clears a circle of the bottom at a point of the view's frame (digging, draining, mining do it in the world's). */
		testEcoClear: (x: number, z: number, r: number) => seabed.ecology.clear(x + adrift.x, z + adrift.z, r),
		/** For tests: the nearest growth of a kind to the eye, in the view's frame. */
		testEcoNear(kind: string) {
			const at = seabed.ecology.nearest(kind as PlantKind, scene.camera.position.x + adrift.x, scene.camera.position.z + adrift.z);
			return at && { ...at, x: at.x - adrift.x, z: at.z - adrift.z };
		},
		/** For tests: the rock stacks and arches nearest the view, of how many. */
		/** For tests: the leviathans, which are shown and where. */
		testLeviathans: () => leviathans.debug(),
		testCrags: () => ({ count: seabed.crags().length, near: seabed.crags(scene.camera.position.x, scene.camera.position.z).slice(0, 4) }),
		testReef: () => ({ ...seabed.reefCounts(), near: seabed.sighted(scene.camera.position.x, scene.camera.position.y, scene.camera.position.z, 2.5) }),
		/** For tests: gives the cranes something to lift for `seconds`. */
		testCrane(seconds = 16) {
			craneUntil = time + seconds;
		},
		/** For tests: the view put at a point in the world's frame, looking at another; null gives it back. */
		testEye(x?: number, y?: number, z?: number, tx = 0, ty = 0, tz = 0, withBoat = false) {
			const own = tugs[0];
			touring = false;
			touched = x === undefined ? performance.now() : Infinity;
			spy = x === undefined || y === undefined || z === undefined ? null : { x, y, z, tx, ty, tz, ride: withBoat && own ? { x: own.x, z: own.z, ax: adrift.x, az: adrift.z } : null };
		},
		/** For tests: the box round what is built, in the town's frame, and how far the town has drifted. */
		testAfloat: () => ({ kit: kitBox(), adrift: { ...adrift } }),
		/** For tests: the rubbish near, what has been cleared, and the colonist's boat put on the nearest piece. */
		testTrash() {
			const tug = tugs[me.aboard];
			const at = tug ?? me;
			trash.roam(at.x + adrift.x, at.z + adrift.z);
			const near = trash.pieces().sort((a, b) => Math.hypot(a.x - at.x - adrift.x, a.z - at.z - adrift.z) - Math.hypot(b.x - at.x - adrift.x, b.z - at.z - adrift.z))[0] ?? null;
			return { left: trash.left(), near, kg: cleaned.kg, pieces: cleaned.pieces, scrap: body.store.get("scrap") ?? 0 };
		},
		/** For tests: the boats left lying. */
		testFleet: () => spares.map((one) => ({ kind: one.kind, x: one.x, z: one.z })),
		/** For tests: the other players as drawn (where, how high, what they are in) and their towns. */
		/** Stands in for players on the network: drawn with the rest until taken away. And the height of what is underfoot at a point. */
		testPlant: (list: PeerSeen[]) => void planted.splice(0, planted.length, ...list),
		testGround: (x: number, z: number) => ground(x - adrift.x, z - adrift.z),
		/** For tests: the underside of the rock over a point of the world (an overhang's roof, an arch), or null under open sky. */
		testRoof: (x: number, z: number) => scenery.roof(x, z),
		/** For tests: the ways to steer through the land standing (an arch, a cave into a lagoon), in the world's frame. */
		testWays: () => scenery.ways(),
		testPeers: () => ({ builds: [...peerBuilds.values()].map((b) => ({ count: b.store.size(), x: b.base.x + b.o[0], z: b.base.z + b.o[1] })), peers: [...peers].map(([id, p]) => ({ id, kind: p.kind, tool: p.tool ?? null, crew: Boolean(p.crew?.group.visible), x: (p.figure?.group.position.x ?? p.glide.x - adrift.x) + adrift.x, y: p.figure?.group.position.y ?? null, z: (p.figure?.group.position.z ?? p.glide.z - adrift.z) + adrift.z })) }),
		/** For tests: turns the view from the helm by `turn` radians off the bow (π looks aft). */
		testLook(turn: number) {
			const tug = tugs[me.aboard];
			if (tug) follow.face(tug.heading + turn, helmOf(me.vessel).look);
		},
		/** For tests: the chests about, where each stands and what is in it. */
		testChests: () => chests.map((c) => ({ id: c.id, on: c.at.on, items: [...c.items], visible: c.mesh.visible, at: chestPlace(c) })),
		/** For tests: how near the boat is to going over, and whether it has. */
		testUpset: () => ({ tipping, upset: tugs[0]?.upset !== undefined, roll: tugs[0]?.roll ?? 0 }),
		testAir: () => ({ calm, longest: longestAir, air: tugs[0]?.air ?? 0, lift: tugs[0] ? (tugs[0].y ?? 0) - raft.heightAt(tugs[0].x, tugs[0].z, 1) : 0, speed: tugs[0]?.speed ?? 0, alt: tugs[0]?.alt ?? 0, ridden: tugs[0]?.ridden ?? 1, stunt: stunt.doing, trim: hullRun.trim, landed: hullRun.last, ...(tugs[0]?.att ? { climb: pointing(tugs[0].att).climb, bank: bankOf(tugs[0].att) } : { climb: 0, bank: 0 }) }),
		/** For tests: puts the colonist's chosen boat out wherever the tug lies, aboard it. */
		/** For tests: puts the colonist's chosen boat out wherever their own lies, aboard it, hers to keep, with full tanks. */
		testVessel(id: VesselId) {
			if (me.aboard !== 0) Object.assign(me, { aboard: 0, wet: false, ashore: false, move: null });
			givenBoats.add(id);
			tanks.set(id, fullTank(id));
			if (id !== me.vessel) changeBoat(id, true);
			return me.vessel;
		},
		/**
		 * For tests: sets what is in the boat out (`level` 0 to 1 of her tank or battery, of `kind` for a tank), in the
		 * raft's fuel tank (litres of each) and how many full cans are carried. Returns the fuel as `debug().boat.fuel` has it.
		 */
		testFuel(set: { level?: number; kind?: FuelKind; store?: Partial<Record<FuelKind, number>>; cans?: Partial<Record<FuelKind, number>> } = {}) {
			const tank = tankOf(me.vessel);
			if (set.level !== undefined) {
				const holds = ENERGY[me.vessel].holds * Math.max(0, Math.min(1, set.level));
				Object.assign(tank, { bio: 0, oil: 0, kwh: 0 }, ENERGY[me.vessel].drive === "electric" ? { kwh: holds } : ENERGY[me.vessel].drive === "liquid" ? { [set.kind ?? "oil"]: holds } : {});
			}
			Object.assign(fuelStore, set.store);
			Object.assign(cans, set.cans);
			const tug = tugs[0];
			return tug ? fuelDebug(tug) : null;
		},
		/**
		 * Fuel, for the chart, a hotbar or a village's pump: the boat out and what is in her, how far each boat the
		 * colonist has would go from here on what is in it (metres at the cruise; null without end), each boat's range on
		 * a full tank (`full`), the raft's fuel tank and the cans carried.
		 */
		fuel() {
			const sun = sunNow();
			return {
				vessel: me.vessel,
				level: tankLevel(me.vessel, tankOf(me.vessel)),
				ranges: Object.fromEntries(VESSEL_ORDER.filter(hasBoat).map((id) => [id, ((units) => (Number.isFinite(units) ? Math.round(units * METRE) : null))(rangeOf(id, tankOf(id), { sun, tuned: id === "tug" && living.owned("engine") }))])) as Partial<Record<VesselId, number | null>>,
				full: RANGE_M,
				/** Seconds under way that burn an hour's fuel (fuel.ts): what a test reckons a burn by. */
				hour: RUN_HOUR,
				store: { ...fuelStore },
				cans: { ...cans },
			};
		},
		/** Fuel from outside the base (a village's pump, a trader): into the boat the colonist is aboard, a can in the bag, or the raft's fuel tank. Returns the litres taken. */
		takeFuel,
		/** A village's pump, as the villages' trading posts sell it: litres of oil into the boat out, or a can; false if nothing could be taken. */
		villageFuel,
		testShallows(over = 0.25) {
			const spot = scenery.meadowNear(me.x + adrift.x, me.z + adrift.z, 600);
			if (!spot) return null;
			Object.assign(me, { x: spot.x - adrift.x, z: spot.z - adrift.z, aboard: -1, y: 0, wet: true, ashore: false, depth: Math.max(0.05, -spot.y - over), rising: false, move: null });
			return spot;
		},
		testAshore(x?: number, z?: number) {
			if (x !== undefined && z !== undefined) {
				Object.assign(me, { x: x - adrift.x, z: z - adrift.z, aboard: -1, y: 0, move: null, wet: false, ashore: true, depth: 0 });
				return ground(me.x, me.z);
			}
			const find = finds.find("wood", "land", me.x + adrift.x, me.z + adrift.z) ?? finds.find("stone", "land", me.x + adrift.x, me.z + adrift.z);
			if (!find) return false;
			Object.assign(me, { x: find.x - adrift.x + 0.5, z: find.z - adrift.z, aboard: -1, y: 0, move: null, wet: false, ashore: true, depth: 0 });
			return ground(me.x, me.z);
		},
		/** For tests: the nearest shark comes for the swimmer; the pod comes now; things into the bag or the store; lives, hunger and breath set. */
		testShark: () => creatures.testShark(),
		/** For tests: the boat they are in goes over. */
		testCapsize() {
			const tug = tugs[me.aboard];
			if (tug) capsize(tug);
		},
		/** For tests: the first shark's lesson counted as had, so the next shark bites. */
		testTaught() {
			body.taught = true;
		},
		/** For tests: the sea's next doing brought on now. */
		testDisaster() {
			nextDisaster = 0;
		},
		/** For tests: a group of the open water's life brought on at a point of the world; how far each animal drawn is over the surface; flying fish put up from the boats. */
		testLife: (kind: LifeKind, x: number, z: number) => pelagic.bring(kind, x, z, lifeAround(lookFor(map, cycle).light.night)),
		/** For tests: where the middle of one species of the open water's life is, in the scene (of the group with this number, if one is given); null with none of it about. */
		testLifeAt(species: string, id?: number) {
			const at = pelagic
				.debug()
				.groups.filter((group) => id === undefined || group.id === id)
				.map((group) => group.mids[species])
				.find(Boolean);
			return at ? { x: at.x - adrift.x, y: at.y, z: at.z - adrift.z } : null;
		},
		testAudit: () => pelagic.audit(),
		/** For tests: a shooting star now, or a rainbow for half a minute; and what of the sky's own is shown. */
		testVista: (what?: "meteor" | "rainbow") => vista.test(what),
		testFlush: () => pelagic.testFlush(lifeAround(lookFor(map, cycle).light.night)),
		testPod: () => creatures.testPod(),
		/** For tests: one of the sea's legends now, whatever the hour (`near` close by: the serpent alongside, the island a short sail off); every body of theirs as drawn; and what has been brought away. */
		testMyth(id: MythId, near = false) {
			myth.hurry();
			return myth.summon(id, mythAround(lookFor(map, cycle).light.night), near);
		},
		testMythCensus: () => myth.census(),
		/** For tests: the view turned to look along a bearing. */
		testFace: (heading: number) => follow.face(heading),
		/** For tests: the colonist put in the water at a point of the world's frame. */
		testPut(x: number, z: number, depth = 0) {
			Object.assign(me, { x: x - adrift.x, z: z - adrift.z, aboard: -1, y: 0, wet: true, ashore: false, depth, rising: false, move: null, vx: 0, vy: 0, vz: 0 });
		},
		/** What has been brought away from the sea's legends, by id (myth.ts `RELICS`). */
		relics: () => [...relics],
		testGive(item: ItemId, n = 1, stowed = false) {
			if (stowed) body.store.set(item, (body.store.get(item) ?? 0) + n);
			else put(item, n);
			return have(item);
		},
		/** For tests: the bag emptied, as if what was in it had been put away. */
		testEmptyBag() {
			body.bag.clear();
		},
		testBody(set: { lives?: number; hunger?: number; breath?: number }) {
			Object.assign(body, set);
		},
		/** For tests: the clock put to a point of the day (0.62 dusk, 0.74 night). */
		testNight(at = 0.74) {
			cycle = at;
		},
		/** For tests: holds the wheel and throttle (or the legs) at a setting whatever the keys say; null lets go. */
		testDrive(ix: number | null, iy = 0) {
			me.held = ix === null ? null : { ix, iy };
		},
		/** The tree: tools, gear, the boats' fittings and the plans for each build, paid in what has been gathered. */
		tech() {
			const own = living.tech();
			// What each costs thing by thing, with how much of it is to hand, for whoever draws the cost as more than words.
			return { branches: [...own.branches] as string[], nodes: own.nodes.map((node) => ({ ...node, town: false, bill: (nodeOf(node.id)?.bill ?? []).map(([id, n]) => ({ id: id as string, label: itemName(id, n), need: n, have: have(id) })) })) };
		},
		/** Whether things can be made here: beside a workbench, or anywhere in Creative. */
		benchNear: () => atBench() || mode.creative,
		/** Learns a node of the tree at the workbench. False, with the reason said, if it cannot be. */
		learn(id: string) {
			if (!atBench() && !mode.creative) {
				audio.deny();
				ui.news("Things are learned at a workbench: stand beside one", "bad");
				return false;
			}
			const again = living.owned(id);
			const done = living.learn(id);
			if (done && !again) made();
			if (done) {
				audio.plant();
				hand.play("swing", 0.5);
			} else audio.deny();
			syncKit();
			return done;
		},
		/** What has been found and read, and what the run is remembered for: for a journal. */
		journal: () => {
			// The mission log comes first: what is in hand, each step and how far along, then what is done.
			const log = life.log();
			const [inHand, done] = [log.entries.filter((one) => one.state === "active"), log.entries.filter((one) => one.state === "done")];
			return {
				found: [...log.entries.map(({ id, title, text, where }) => ({ id, title, text, where })), ...loreRead(story.seen).map((l) => ({ id: l.id, title: l.title, text: l.text, where: l.where as string })), ...GUIDE.filter((one) => guide.has(one.id)).map((one) => ({ id: `guide:${one.id}`, title: one.title, text: guidePage(one.id), where: `Field guide · ${one.latin}` })), ...RELICS.filter((one) => relics.has(one.id)).map((one) => ({ id: `relic:${one.id}`, title: one.name, text: one.text, where: `Brought away · ${mythOf(one.from)?.name ?? ""}` }))],
				total: loreCount(story.seen).of + GUIDE.length + RELICS.length + log.entries.length,
				groups: [
					...(inHand.length ? [{ id: "missions", label: "Missions in hand", look: "", found: inHand.map((one) => one.id), of: inHand.length }] : []),
					{ id: "missions-done", label: "Missions done", look: "Ask in the villages, at their notice boards, and at home", found: done.map((one) => one.id), of: Math.max(log.of, done.length) },
					...loreGroups(story.seen),
					...guideGroups(guide),
					{ id: "relics", label: "Brought away", look: "What a legend leaves with whoever meets it well", found: RELICS.filter((one) => relics.has(one.id)).map((one) => `relic:${one.id}`), of: RELICS.length },
				],
				/** Which entries are missions in hand, and the one the goal line follows. */
				missions: { active: inHand.map((one) => one.id.slice(8)), tracked: life.missions.tracked() },
			};
		},
		/**
		 * The missions, for whoever draws the goal line or lists them: `active()` is every mission in hand with each step
		 * and how far along it is, the tracked one first; `next()` is the tracked mission's next step (its title, the step,
		 * a count such as "2 of 6", and where it is in the world if it is anywhere), null with nothing in hand; `track`
		 * chooses which mission that is, and with `steer` sets the chart's "Steer for" to where its next step is.
		 */
		missions: {
			active: () => life.active(),
			next: () => life.goal(),
			track: (id: string | null, steer = false) => life.track(id, steer),
			log: () => life.log(),
		},
		/** For tests: the villagers' clock run on by so many seconds; a mission taken, or everything it waits on said to have happened. */
		testVillagers(seconds: number) {
			villageSkew += seconds;
		},
		/** For tests: who lives on a village and what each is doing; and a time of day that is dusk. */
		testRoster: (village: string) => villages.roster(village),
		testLeave: () => life.leave(),
		testDusk: () => Array.from({ length: 200 }, (_, n) => n / 200).find((at) => lightOf(at) === "dusk" && lightOf(at + 0.01) === "dusk") ?? 0.7,
		testMission(id: string, what: "take" | "note", kind?: string, key?: string, n = 1) {
			if (what === "take") return life.missions.take(id, clock());
			return life.missions.note(kind as Parameters<typeof life.missions.note>[0], key ?? "", n);
		},
		/** For tests: the colonist stood beside somebody of a village (by trade), or at its notice board; null if there is no such person out of doors. */
		testVillager(village: string, trade: string) {
			const v = allVillages().find((one) => one.id === village);
			if (!v) return null;
			const board = trade === "board" ? v.features.find((f) => f.kind === "board") : null;
			const who = board ? null : villages.roster(village)?.find((one) => one.trade === trade && !one.indoors && !one.away);
			const at = board ?? who;
			if (!at) return null;
			// Beside them, on the side toward the middle of the deck they are on, wherever there is deck to stand on.
			const deck = v.platforms.reduce((best, pl) => (Math.hypot(pl.x - at.x, pl.z - at.z) < Math.hypot(best.x - at.x, best.z - at.z) ? pl : best), v.platforms[0]!);
			const toward = Math.atan2(deck.z - at.z, deck.x - at.x);
			let spot = { x: at.x, z: at.z };
			for (const [off, far] of [[0, board ? 0.13 : 0.2], [0.8, 0.2], [-0.8, 0.2], [1.6, 0.2], [-1.6, 0.2], [Math.PI, 0.2], [0, 0.14], [0, 0.28]] as const) {
				const [x, z] = [at.x + Math.cos(toward + off) * far, at.z + Math.sin(toward + off) * far];
				if (villageGround([v], x, z) !== null && !villageSolid([v], x, z)) {
					spot = { x, z };
					break;
				}
			}
			Object.assign(me, { x: spot.x - adrift.x, z: spot.z - adrift.z, aboard: -1, y: 0, move: null, wet: false, ashore: true, depth: 0 });
			return who ? { name: who.name, trade: who.trade, x: who.x, z: who.z } : { name: "Notice board", trade: "board", x: at.x, z: at.z };
		},
		/** What is worn, what can be held and which is in the hand, and the tug's fittings. */
		kit: () => living.kit(),
		wearItem(id: string, on: boolean) {
			living.wearItem(id, on);
			syncKit();
		},
		/** The tool in hand for digging, mining, draining or drilling (dig.ts), or none; and putting one in hand (null puts it down). */
		workTool: () => workTool,
		pickWork: (id: string | null) => pickWork(id && isWork(id) ? id : null),
		/** The mouse's button held down on the scene (or let go) with such a tool in hand: it works for as long as it is. Whether there is one. */
		workHold(on: boolean) {
			working.held = on && !!workTool && me.aboard < 0;
			return !!workTool;
		},
		/** For tests: what digging has done: how deep the bottom is dug at a point (town frame), what is drawn, the charge, and the rigs' tanks. */
		/** For tests (caves.ts hook): the natural caves seeded near home: how many, their passages and mouths, the places looked at, and the first. */
		testNatural: () => {
			const passages = caveRef?.caves.passages() ?? [];
			const caves = passages.filter((p, n) => n === 0 || passages[n - 1]?.b !== p.a).length;
			return { caves, passages: passages.length, mouths: caveRef?.caves.mouths().length ?? 0, spots: caveSpots(adrift.x, adrift.z).length, first: passages[0]?.a.map((v) => Math.round(v * 1000) / 1000) ?? null };
		},
		/** For tests (caves.ts hook): the tunnels carved, drawn, and whether a point of the town's frame is in one or in rock. */
		testCaves: (x = me.x, y = me.wet ? -me.depth : FREEBOARD + me.y, z = me.z) => ({ chunks: caveRef?.caves.size ?? 0, view: caveRef?.view.debug() ?? null, carved: caveRef?.caves.carvedAt(x + adrift.x, y, z + adrift.z) ?? false, rock: caveRef?.caves.insideRock(x + adrift.x, y, z + adrift.z) ?? false, top: solid.heightAt(x + adrift.x, z + adrift.z), me: { x: me.x, z: me.z, depth: me.depth, wet: me.wet } }),
		testWork: (x = me.x, z = me.z) => ({ tool: workTool, dug: digField.at(x + adrift.x, z + adrift.z), floor: floorAt(x + adrift.x, z + adrift.z), chunks: digField.size, holes: seabed.holes().length, charge: workCharge, view: workView.debug(), rigs: sunken("rig").map((b) => ({ x: b.x, z: b.z, held: b.held, rich: oreHere(b.x, b.z) })), cleared: seabed.ecology.isCleared(x + adrift.x, z + adrift.z), ore: oreHere(x, z), rock: rockAt(x + adrift.x, z + adrift.z), adrift: { ...adrift } }),
		/** For tests: `seconds` of the tool in hand at work, a stroke at a time, as holding the button would. */
		testWorkFor(seconds: number) {
			const spec = workTool ? WORK_TOOLS[workTool] : null;
			if (!spec) return false;
			const gap = spec.powered || spec.kind === "pump" ? 0.2 : 0.45;
			for (let t = 0; t < seconds; t += gap) stroke(spec, gap);
			return true;
		},
		/** For tests: the land at a point of the town's frame: its top, its surface down its flank, the seabed, how far it is dug, and whether anything stands there. */
		/**
		 * For tests: what the one solid world says at a point of the world (solid.ts): what it is inside, the ground, what is
		 * stood on there, where a thing let fall from `y` rests; and, within `reach`, how many finds lie on the bottom and
		 * how many of them inside something.
		 */
		/** landbuild: plants a seed at a point of the world (`testAshore`'s frame); says why not, or "". */
		testSow: (kind: string, x: number, z: number) => plantAt(kind, x - adrift.x, z - adrift.z),
		/** landbuild: takes from a grown plant at a point of the world. */
		testHarvestSown: (x: number, z: number) => harvestPlantAt(x - adrift.x, z - adrift.z),
		/** landbuild: what is planted (stage 0 to 2, and how grown), and the seeds carried. */
		testSown: () => ({ plants: sown.plants.map((p) => ({ ...p, stage: plantStage(p, day + cycle), size: plantSize(p, day + cycle) })), seeds: Object.fromEntries(sown.seeds), held: seedHeld, drawn: [...plantPieces.values()].reduce((n, m) => n + m.mesh.count, 0) + plantTreesDrawn }),
		/** landbuild: for tests: where a look through a point of the screen meets the ground (the world's frame), and how far that is from the colonist. */
		testSowAim: (px: number, py: number) => {
			const aim = sowAim(px, py);
			return aim ? { x: aim.x + adrift.x, z: aim.z + adrift.z, far: aim.far } : null;
		},
		/** landbuild: for tests: what the land is at a point of the world (scatter.ts `Cover`: 1 sand, 2 open, 3 wood, 4 rock; 0 none). */
		testCover: (x: number, z: number) => scenery.cover(x, z),
		/** landbuild: for tests: ages what is planted by `days`, as that many days going by does. */
		testAgeSown: (days: number) => {
			for (const p of sown.plants) p.day -= days;
		},
		/** landbuild: for tests: whether the colonist is ashore, the height of their feet, and what built top they stand on (null on the bare land). */
		testShoreFeet: () => ({ ashore: me.ashore, feet: shoreFeet(), on: shoreOn, x: me.x, z: me.z }),
		testSolid: (x: number, y: number, z: number, reach = 0) => {
			const bed = reach > 0 ? finds.around(x, z, reach, ["bed"]) : [];
			return { inside: solid.solidAt(x, y, z), ground: solid.groundAt(x, z), stand: solid.standAt(x, z), rest: solid.restAt(x, z, y), finds: bed.length, buried: bed.filter((f) => solid.solidAt(f.x, f.y + 0.02, f.z) !== null).length };
		},
		/** For tests: where the camera and the colonist are in the world, and what each is inside by the one solid world (null for nothing). */
		testSolidHere: () => {
			const c = scene.camera.position;
			const y = me.wet ? -me.depth : me.ashore ? shoreFeet() /* landbuild */ + 0.02 : FREEBOARD + me.y + 0.02;
			return {
				camera: { x: c.x + adrift.x, y: c.y, z: c.z + adrift.z, inside: solid.solidAt(c.x + adrift.x, c.y, c.z + adrift.z), ground: solid.heightAt(c.x + adrift.x, c.z + adrift.z) },
				colonist: { x: me.x + adrift.x, y, z: me.z + adrift.z, wet: me.wet, ashore: me.ashore, inside: solid.solidAt(me.x + adrift.x, y, me.z + adrift.z) },
			};
		},
		testLand: (x: number, z: number) => ({ ground: ground(x, z), bottom: landBottom(x, z), solidGround: solid.groundAt(x + adrift.x, z + adrift.z), floor: floorAt(x + adrift.x, z + adrift.z), dug: digField.at(x + adrift.x, z + adrift.z), solid: walled(x, z), cover: scenery.cover(x + adrift.x, z + adrift.z), terrain: terrainAt(x, z) }),
		/** For tests: where a part in hand would go now (`aimBlock`): its cell, its foot's height, and the ground under its middle. */
		testAimNow: () => {
			const aim = aimBlock();
			if (!aim.put || !aim.on) return null;
			const m = middleIn(aim.on.frame, aim.put);
			return { put: aim.put, foot: GRID_Y + aim.put[1] * RISE, x: m.x, z: m.z, ground: terrainAt(m.x, m.z), why: aim.why ?? null };
		},
		/** For tests: the room a cell is in pumped out at once, as a pump would in time. What was taken, in cells' worth. */
		testDrain: (x: number, y: number, z: number, on?: TestOn) => kitWorks.get(spotFor(on).s)?.blocks.pump(x, y, z, 1e6) ?? 0,
		/** For tests: how full of the sea a cell of a structure is (blocks.ts `water`), and the room round it. */
		testWater: (x: number, y: number, z: number, on?: TestOn) => {
			const blocks = kitWorks.get(spotFor(on).s)?.blocks;
			return { water: blocks?.water(x, y, z) ?? 0, room: blocks?.room(x, y, z) ?? null, here: roomHere() };
		},
		holdTool(id: string | null) {
			// In Creative every tool is to hand: one not yet had is had at once.
			if (id && mode.creative && !living.has(id)) living.grant(id);
			hold(id);
		},
		/**
		 * The chart, in the world's metres: north is −z. `heading` is the way the player looks or the tug points, as an
		 * angle from +x toward +z. Only what has come within sight is shown.
		 */
		chart() {
			const tug = tugs[me.aboard];
			const at = tug ?? me;
			const b = raft.bounds();
			const cell = (CHART.half * 2) / CHART.cells;
			const known = (x: number, z: number) => {
				const [cx, cz] = [Math.floor((x + CHART.half) / cell), Math.floor((z + CHART.half) / cell)];
				return cx >= 0 && cz >= 0 && cx < CHART.cells && cz < CHART.cells && seen[cx + cz * CHART.cells] === 1;
			};
			type Mark = { kind: "wreck" | "camp" | "find" | "shoal" | "pod" | "shark" | "fire" | "tug" | "note" | "village" | "mission"; x: number; z: number; label: string; to?: { x: number; z: number }; told?: boolean };
			const marks: Mark[] = [];
			// The villages found or heard of, and where the tracked mission sends you: on the chart whether or not the water between has been seen.
			for (const mark of life.marks(villageLog.seen)) marks.push(mark);
			if (known(wreckAt.x, wreckAt.z)) marks.push({ kind: "wreck", x: wreckAt.x, z: wreckAt.z, label: crates.some((c) => !lifted_.has(c.n)) ? "The barge: cargo still down" : "The barge" });
			const now = clock();
			for (const fire of fires) marks.push({ kind: fire.until > now ? "fire" : "camp", x: fire.wx, z: fire.wz, label: fire.until > now ? `Fire: ${Math.round(fire.until - now)} s` : "Cold fire ring" });
			const landing = lurkers.landing();
			if (landing) marks.push({ kind: "note", x: landing.x, z: landing.z, label: "Came ashore here" });
			const [wx, wz] = [at.x + adrift.x, at.z + adrift.z];
			for (const shoal of finds.around(wx, wz, CHART.half * 3, ["shoal"])) if (known(shoal.x, shoal.z)) marks.push({ kind: "shoal", x: shoal.x, z: shoal.z, label: "Shoal" });
			for (const find of finds.around(wx, wz, 32, me.ashore ? ["land"] : ["bed", "float", "land"]).slice(0, 14)) marks.push({ kind: "find", x: find.x, z: find.z, label: itemName(find.item) });
			const pod = creatures.debug().pod;
			if (pod) marks.push({ kind: "pod", x: pod.x + adrift.x, z: pod.z + adrift.z, label: creatures.pod().kind === "orca" ? "Orcas" : "Dolphins" });
			const hunt = creatures.hunt();
			if (hunt.mode !== "none" && hunt.mode !== "away") marks.push({ kind: "shark", x: hunt.x + adrift.x, z: hunt.z + adrift.z, label: "Shark" });
			const own = tugs[0];
			if (own?.placed && me.aboard < 0) marks.push({ kind: "tug", x: own.x + adrift.x, z: own.z + adrift.z, label: "Your tug" });
			return {
				half: CHART.half,
				height: (x: number, z: number) => scenery.ground(x, z),
				depth: (x: number, z: number) => -floorAt(x, z),
				me: { x: at.x + adrift.x, z: at.z + adrift.z, heading: tug ? tug.heading : follow.yaw() + Math.PI, where: (tug ? "boat" : me.ashore ? "land" : me.wet ? (me.depth > 0.05 ? "under" : "water") : "deck") as "deck" | "water" | "under" | "land" | "boat" },
				town: { x: b.x + adrift.x, z: b.z + adrift.z, radius: b.radius },
				bases: [{ ...whereIs(), name: world.bases[index]?.name ?? "Home", active: true }],
				marks,
				seen: known,
				seas: seasCharted(),
				land: (x: number, z: number) => scenery.blocked(x, z),
				/** How far the base is from the middle of the world, for a scale. */
				far: Math.hypot(whereIs().x, whereIs().z),
			};
		},
		/** For tests: runs the game on by so many seconds at once, the sea's animals with it. Nothing is drawn. */
		testRun(seconds: number, step = 0.05) {
			// However long a step is asked for, the game is moved on in steps no longer than a frame may be.
			for (const each of stepsOf(seconds, Math.min(step, MAX_STEP))) {
				creatures.tick(each, this.focus());
				this.tick(ticking.skip(each), each, size.width, size.height);
			}
			return time;
		},
		/** For tests: a node of the tree owned outright, with what it needs; the cold set; a fire laid where they stand; the shark's charge begun. */
		testTech(id: string) {
			living.grant(id);
			syncKit();
			return living.kit();
		},
		/** For tests: a tool put in the hand; the telescope put up and left there, or taken down; its strength set. */
		testHold(id: string | null) {
			hold(id);
			return living.held();
		},
		testTelescope(up: boolean, power?: number) {
			scope.latched = up && scopeCan();
			if (power) scope.power = powerBy(power, 1);
			return scope.latched;
		},
		/** For tests: a whale brought on now, far off (one that breaches, or not, if it is said); and where each animal of a kind is drawn now, in the scene, within `reach` of the eye. */
		testWhale(breach?: boolean) {
			creatures.hurry(breach);
		},
		testSeen: (kind: string, reach = 60) => creatures.seen(scene.camera.position.x, 0, scene.camera.position.z, reach).filter((one) => one.id === kind),
		testWarmth(value: number) {
			warmth = value;
		},
		testFire(seconds: number = FIRE.burns) {
			return kindle(me.x + adrift.x + 0.4, me.z + adrift.z, clock() + seconds);
		},
		testClock: () => ({ time, cycle, day, clock: clock() }),
		/** The colonist's standing goals, as the page is told them. */
		todo: () => todo.list(),
		// purpose: the arc as the page shows it; its card read (an ending picked on the last); for tests, a chapter opened.
		purpose: () => purpose.view(),
		purposeRead: (ending?: "home" | "stay") => purpose.read(ending),
		testChapter(index: number) {
			purpose.jump(index, purposeFacts());
		},
		/** For tests: something counted toward the standing goals. */
		testCount(count: Parameters<typeof todo.add>[0], by = 1) {
			todo.add(count, by);
			todoAt = -10;
		},
		/** For tests: where the bench, the bunk and the wreck are, in the town's metres; and the player put by one of them. */
		testPlaces: () => ({ fuel: placeOf("fueltank"), still: placeOf("fueltank"), bench: placeOf("workbench"), bunk: placeOf("bunk"), wreck: { x: wreckAt.x - adrift.x, z: wreckAt.z - adrift.z, floor: floorAt(wreckAt.x, wreckAt.z) }, crates: crates.map((c) => ({ n: c.n, x: c.wx - adrift.x, z: c.wz - adrift.z, up: lifted_.has(c.n) })) }),
		testGo(where: "bench" | "bunk" | "wreck" | "home" | "fuel" | "still") {
			const own = tugs[0];
			if (where === "wreck") {
				if (!own) return;
				Object.assign(own, { x: wreckAt.x - adrift.x + 1, z: wreckAt.z - adrift.z + 1, speed: 0, turn: 0, placed: true });
				Object.assign(me, { aboard: 0, wet: false, ashore: false, move: null });
				return;
			}
			// Aboard their boat at the starter raft's cleat, within reach of the fuel tank's hose; or beside the part that
			// does it, a step in from it toward the raft's middle, facing it.
			if (where === "home") {
				const tied = cleatBerth({ ...homeSpot(), heading: 0 });
				if (!own || !tied) return;
				Object.assign(own, tied.boat, { heading: tied.heading, speed: 0, turn: 0, kx: 0, kz: 0, placed: true, called: null });
				own.boat.moveTo(own.x, own.z);
				own.boat.face(-own.heading);
				Object.assign(me, { aboard: 0, wet: false, ashore: false, move: null });
				return;
			}
			embark();
			const id = where === "bench" ? "workbench" : where === "bunk" ? "bunk" : "fueltank";
			const home = homeSpot();
			const spot = nearestPart(id, home.x, home.z);
			if (!spot) return;
			// Straight in from its row (the starter raft's machines stand in a row along its back), so that it, not its neighbour, is the part nearest.
			const side = Math.sign(spot.z - home.z) || 1;
			Object.assign(me, { x: spot.x, z: spot.z - side * 0.13, y: spot.y - FREEBOARD });
			follow.face(Math.atan2(side, 0), 0.25);
			ui.helm(null);
		},
		/** The fleet and the yard's order book, for the fleet view. */
		fleet,
		/** Whether the player is looking below: taps then land on the seabed. */
		setBelow(on: boolean) {
			below = on;
			// Whoever looks below, or stops, has set how much of the surface shows: the sea's own clearness is laid on again at the next look.
			glassNow = 1;
			if (!on) Object.assign(belowAt, { x: 0, z: 0 });
			follow.dive(on, (x, z) => {
				// The view rides over the bottom, and over a hole too narrow for it to go down without its sides in sight.
				let top = solidUnder(x, z);
				for (let k = 0; k < 8; k++) top = Math.max(top, solidUnder(x + 0.18 * Math.cos((k * Math.PI) / 4), z + 0.18 * Math.sin((k * Math.PI) / 4)));
				return top;
			});
			if (on) me.ix = me.iy = 0;
		},
		hover(x: number, y: number, under = false) {
			if (isSeabed(tool)) {
				const cost = sunkCost(tool);
				const name = SEABED.find((kind) => kind.id === tool)?.label ?? "";
				rateBed();
				if (tool === "foundation" || tool === "anchor") {
					// Off what is built with the kit, where the tap lands on it or on the water by it.
					const kit = kitTapSpot(x, y);
					const held = kitTieRoom() <= 0;
					const h = holding();
					ui.tip(kit && cost ? `${name} · ${tag(tool, cost)}` : name, x, y, !kit || held || !afford(tool, cost), [!kit ? "Tap your base: it goes down off it" : held ? "What is built here is held already" : "", `Holds ${h.hold} of the ${h.need} your base needs`].filter(Boolean), kit ? boxOf(kit) : null);
					return kit !== null;
				}
				const point = seabed.pick(scene.camera, (x / size.width) * 2 - 1, 1 - (y / size.height) * 2);
				const local = point ? { x: point.x - adrift.x, z: point.z - adrift.z } : null;
				const b = raft.bounds();
				const off = local ? Math.hypot(local.x - b.x, local.z - b.z) - b.radius : 0;
				ui.tip(cost ? `${name} · ${tag(tool, cost)}` : name, x, y, !point || !afford(tool, cost), [
					...seabedLines(tool, point ? fishAt(point.x, point.z) : 0.5, point ? oreAt(point.x, point.z) : 0.5, "here", local ? foulAt(local.x, local.z, serving) : ""),
					!point ? (below ? "Point at the seabed: drag up to tip the view down" : "Point at the water over it, or look Below") : off > SEABED_REACH ? `Out of reach: ${shown(off)} m from the town's edge, serves it within ${shown(SEABED_REACH)}` : `Serves the town while within ${shown(SEABED_REACH)} m of its edge: a town that drifts leaves it behind`,
				]);
				return point !== null;
			}
			void under;
			if (!below) {
				// Open water: a rig's oil to collect, or a place to cast a net.
				const point = waterAt(x, y);
				const rig = point ? sunk.find((b) => b.kind === "rig" && Math.hypot(b.x - point.x, b.z - point.z) < RIG_TAP) : undefined;
				if (rig && !serving.includes(rig)) {
					ui.tip("Oil Rig · Out of reach", x, y, true, [`The town has drifted away: it serves within ${shown(SEABED_REACH)} m of the town's edge`, `Oil left in it: ${fmt(rig.held)}`]);
					return true;
				}
				if (rig) {
					ui.tip(oilPay(rig) >= 1 ? `Oil Rig · Collect ${oilPay(rig)}` : "Oil Rig", x, y, oilPay(rig) < 1, [`Oil waiting: ${fmt(rig.held)} of ${RIG_HOLD} barrels`, `Pumps ${fmt((0.5 + oreHere(rig.x, rig.z)) * RIG_PAY)} / shift · into the fuel tank when collected`]);
					return true;
				}
				const off = point ? offBase(point.x, point.z) : Infinity;
				if (point && tool === null && off > 0 && off <= CAST_REACH) {
					const got = castYield(point.x, point.z);
					const wait = netOut();
					ui.tip(wait > 0 ? `Net is out · ${Math.ceil(wait)} s` : "Cast a net", x, y, wait > 0, [`Here: ${fmt(got.food)} food for the larder${got.fish ? ` and ${got.fish} fish for the store` : ""}`, `Fish in this water: ${Math.round(got.rich * 100)} of 100`, `Larder ${fmt(larder)} / ${LARDER}: eaten when a shift runs short`]);
					return true;
				}
			}
			if (below) {
				// The seabed: what stands there, and whether it still serves the town.
				const point = seabed.pick(scene.camera, (x / size.width) * 2 - 1, 1 - (y / size.height) * 2);
				const b = point ? sunk.find((one) => Math.hypot(one.wx - point.x, one.wz - point.z) < 3) : undefined;
				if (b && point) {
					rateBed();
					const name = SEABED.find((kind) => kind.id === b.kind)?.label ?? "";
					const out = !serving.includes(b);
					ui.tip(tool === "clear" ? `Clear ${name}` : out ? `${name} · Out of reach` : name, x, y, out, [out ? `The town has drifted away: it serves within ${shown(SEABED_REACH)} m of the town's edge` : "", b.kind === "anchor" && anchorsUp ? "Hauled up" : "", ...seabedLines(b.kind, fishAt(b.wx, b.wz), oreAt(b.wx, b.wz), "here", foulAt(b.x, b.z, serving))].filter(Boolean));
					return true;
				}
			}
			ui.tip(null);
			return false;
		},
		/** A readout, explained: where its number comes from. */
		explain(which: string): { title: string; lines: string[] } | null {
			const sign = (v: number) => `${v > 0 ? "+" : "−"}${fmt(Math.abs(v) * 100)}`;
			if (which === "residents") return { title: "Residents", lines: [`${residents} with a bunk, of ${builtNow().beds} bunk beds`, ...(settlers > residents ? [`${settlers - residents} more waiting for a bed`] : []), "Each pays rent, and eats, drinks and draws power", "They come when a friend visits and likes the base", "When the base is sad for too long, somebody leaves"] };
			if (which === "cells") return { title: "Deck", lines: [`${kitTally().cells} cells of deck built with the kit`, `${kitTally().machines} machines at work`].filter(Boolean) };
			if (which === "power") return { title: "Power", lines: kitExplain.power(flow) };
			if (which === "food") return { title: "Food", lines: kitExplain.food(flow, larder) };
			if (which === "water") return { title: "Water", lines: kitExplain.water(flow) };
			if (which === "collect") {
				const rigs = sunk.filter((b) => b.kind === "rig" && b.held >= 1);
				return { title: "Collect", lines: [`Rigs: ${rigs.reduce((sum, rig) => sum + oilPay(rig), 0)} barrels of oil waiting at ${rigs.length}`, "Tap a rig to pump it into the fuel tank"] };
			}
			if (which === "drift") {
				const d = driftNow();
				const s = stream();
				const flowing = bearing(s.vx, s.vz);
				const dots = (n: number) => "●".repeat(n) + "○".repeat(5 - n);
				return {
					title: d.state === "Anchored" ? "Anchored" : `${d.state} · ${fmt(d.knots)} kn ${d.point}`,
					lines: [
						`Current ${fmt(Math.hypot(s.vx, s.vz) * 1.94)} kn toward ${flowing.point}: it swings round with the days${weather === "Clear" ? "" : ` · ×${CURRENT_IN[weather]} in ${weather.toLowerCase()} weather`}`,
						`Holds ${d.hold * PLATFORM_CELLS} of ${kitTally().cells} cells built: ${d.anchors} anchor${d.anchors === 1 ? "" : "s"} × ${ANCHOR_HOLDS * PLATFORM_CELLS}${d.up ? " (hauled up)" : ""}${d.piles ? ` · ${d.piles} foundation${d.piles === 1 ? "" : "s"} × ${FOUNDATION_HOLDS * PLATFORM_CELLS}` : ""}`,
						d.hold >= d.need ? "Held: the base does not move" : d.hold > 0 ? `Short of hold: it drags at ${Math.round(DRAG * (1 - d.hold / Math.max(1, d.need)) * 100)}% of the current` : "Nothing down: it goes with the current",
						d.state === "Aground" ? "Aground: the shore is holding it" : "",
						`Water here: Fish ${dots(pips(here.fish, 0.5, 1.8))} · Ore ${dots(pips(here.ore, 0.45, 2.1))} · Soil ${dots(pips(here.soil, 0.65, 1.65))} · Shelter ${dots(pips(-here.calm, -1.3, -0.6))}`,
						`${shown(Math.hypot(adrift.x, adrift.z))} m from where it was founded`,
						`Seabed builds serve within ${shown(SEABED_REACH)} m of the town's edge: ${serving.filter((b) => !tied(b)).length} in reach, ${sunk.length - serving.length} left behind`,
						"Sea: drop or haul up the anchors, and add one. Anchors and Foundations are built from the Seabed group of the parts",
						"With nothing down, your tug pushes the base: bow against its hull, engine ahead",
					].filter(Boolean),
				};
			}
			if (which === "mood") {
				const rows = Object.entries(pressures())
					.filter(([, v]) => Math.abs(v) >= 0.005)
					.sort((a, b) => a[1] - b[1]);
				return { title: "Mood", lines: [...rows.map(([label, v]) => `${label} ${sign(v)}`), mode.mood ? `Difficulty ${sign(mode.mood)}` : "", `Sad below 38 of 100. Sad for ${mode.patience} s, somebody leaves`].filter(Boolean) };
			}
			if (which === "size") return { title: `Size ${sizeNow()}`, lines: [`${cellsAll()} cells of deck built with the kit`, `${machinesAll()} machines at work, with what stands on the seabed`, "Size is cells and machines together: it only measures"] };
			if (which === "renown") return { title: `Renown ${renown.total()}`, lines: renown.recent().slice(0, 6).map((gain) => `${gain.label} +${gain.amount}`) };
			return null;
		},
		/** What a seabed build is and does, in today's conditions and at today's tax. */
		describe(id: SeabedId): { title: string; lines: string[] } {
			const cost = sunkCost(id);
			const label = SEABED.find((kind) => kind.id === id)?.label ?? "";
			return { title: mode.creative || !cost ? label : `${label} · ${tag(id, cost)}`, lines: [...seabedLines(id, 0.5, 0.5, "in ordinary water"), id === "foundation" || id === "anchor" ? "Pick it, then tap your base" : `Serves the base within ${shown(SEABED_REACH)} m of its edge`] };
		},
		/** The town's settings, for the town hall. */
		town: () => ({ climate: climate.id }),
		/** A far sea's own store in reach, for tests and for whatever shows it: its name, or null. */
		hoard: () => hoardHere()?.mark.label ?? null,
		/** The practice lake: whether this world is practice, the targets reached, and how much has been built. */
		gym: () => ({ on: world.gym === true, lake: seaNow.first.id === GYM, reached: [...practised], parts: kitWorks.size(), ...gymDone() }),
		/** For tests: the colonist put in the water of a sea, `dx`, `dz` from its middle, with its land built round them. Returns where that is in the world. */
		testBiome(id: string, dx = 0, dz = 0) {
			const sea = biomeOf(id);
			const [x, z] = [sea.x - origin[0] + dx, sea.z - origin[1] + dz];
			Object.assign(me, { x: x - adrift.x, z: z - adrift.z, wet: true, ashore: false, aboard: -1, depth: 0.02, y: 0, move: null, rising: false, vx: 0, vy: 0, vz: 0 });
			for (let n = 0; n < 6 && scenery.near(x, z); n++);
			seaChecked = -10;
			weatherUntil = 0;
			return { x, z };
		},
		/** The climate the water round the traveller goes by, for what swims in it: the sea's own family. */
		waters: () => seaNow.first.family as string,
		/** The seas (biomes.ts): the one the traveller is in, every sea and how far off, those found, and what each in view is known by. For anything that keys off a sea. */
		seas: () => ({ here: seaNow.first, share: seaNow.share, safe: safeNow(), origin, all: seasCharted(), marks: scenery.marks(), moon: fullMoon(day) }),
		/** The player's hand on the sea. */
		sea: () => ({ waves, weather: forced }),
		setWaves(value: number) {
			waves = Math.min(3, Math.max(0, value));
		},
		setWeather(kind: Weather | null) {
			// Any case will do: "storm" is the Storm.
			forced = kind === null ? null : ((kind.charAt(0).toUpperCase() + kind.slice(1).toLowerCase()) as Weather);
			weatherUntil = 0;
		},
		/** What the sea's animals keep company with: the colonist or their tug, or the town as a whole. */
		/** Whether the colonist is aboard a boat of their own. */
		aboard: () => me.aboard >= 0,
		/** The size of what is built (size.ts): cells of deck and machines, as one number. */
		size: () => sizeNow(),
		/** Where this player is, for the others on the network: in the world's own frame, and in what. */
		/** Whether a point in the world's frame is land: somewhere a boat cannot go. */
		blocked(x: number, z: number) {
			return (ground(x - adrift.x, z - adrift.z) ?? -9) > -0.3;
		},
		/** How far the world has drifted under the town: what is placed in the world's frame is drawn this much off. */
		drift: () => ({ x: adrift.x, z: adrift.z }),
		/** A game with friends that allows soaking (match.ts): who may be soaked, and what to tell when one is; null when there is none. */
		arena(given: typeof arena) {
			arena = given;
		},
		/** Soaked by another player's water cannon, flare or water drop. */
		soaked,
		presence() {
			const tug = tugs[me.aboard];
			const at = tug ?? me;
			const centre = raft.bounds();
			const [x, z] = at ? [at.x, at.z] : [centre.x, centre.z];
			// In a boat: how deep it has dived, or how high it flies. On foot: above the still sea, on a deck or the land.
			const flying = tug ? Math.max(0, (tug.y ?? -9) - raft.heightAt(tug.x, tug.z, 1)) : 0;
			// Standing on a friend's deck is standing on a deck: they draw it at its own height in their game.
			const visiting = !tug && me.ashore && peerGround(me.x, me.z) !== null;
			const y = tug ? ((tug.depth ?? 0) > 0.02 ? -(tug.depth ?? 0) : flying) : me.wet ? -me.depth : visiting ? FREEBOARD + 0.03 : me.ashore ? shoreFeet() /* landbuild */ : FREEBOARD + me.y;
			// The town is the same object from one frame to the next until a second has gone by: the net sends it only when it is another.
			if (!townSaid || time - townSaid.at > 1 || townSaid.dx !== adrift.x || townSaid.dz !== adrift.z) {
				const made = {
					at: time,
					dx: adrift.x,
					dz: adrift.z,
					base: {
						x: (world.bases[index]?.at.x ?? 0) + adrift.x,
						z: (world.bases[index]?.at.z ?? 0) + adrift.z,
						// What the base comes to; what is built of it goes in `mods` (net.ts `Town`).
						town: { cells: kitTally().cells, machines: kitTally().machines + sunk.length, residents },
						...saidMods(),
					},
				};
				// Looked at once a second, and the same object while nothing in it is other than it was: that is how the
				// net knows the town has not changed, and need not be sent again.
				const text = JSON.stringify(made.base);
				townSaid = townSaid && townSaid.text === text ? { ...townSaid, at: time } : { ...made, text };
			}
			const lying = !tug && tugs[0]?.placed && tugs[0].upset === undefined ? tugs[0] : null;
			return {
				craft: lying ? { x: lying.x + adrift.x, z: lying.z + adrift.z, heading: lying.heading, vessel: me.vessel as string } : undefined,
				on: tug ? undefined : me.wet ? ("water" as const) : me.ashore && !visiting ? ("land" as const) : ("deck" as const),
				name: body.name,
				x: x + adrift.x,
				y,
				z: z + adrift.z,
				heading: tug ? tug.heading : follow.yaw() + Math.PI,
				vessel: tug ? me.vessel : null,
				tint: [0.95, 0.72, 0.1] as [number, number, number],
				// What is in the hand, for the others to see: a light only while it burns; and a telescope at the eye.
				...(living.held() && (living.lit() || (living.held() !== "torch" && living.held() !== "lamp")) ? { tool: living.held() as string, ...(scope.up > 0.5 ? { up: true } : {}) } : {}),
				base: townSaid.base,
			};
		},
		/**
		 * The other players on the network, drawn where they are: their boat if they are in one, else a figure on the
		 * water or the decks, and the footprint of their town. Returns where each one's name goes, in the scene's frame.
		 */
		showPeers(list: readonly PeerSeen[]) {
			const seen = new Set<string>();
			const anchors: { id: string; name: string; x: number; y: number; z: number; body: number }[] = [];
			for (const peer of [...list, ...planted]) {
				seen.add(peer.id);
				let drawn = peers.get(peer.id);
				const kind = peer.vessel && peer.vessel in VESSELS ? (peer.vessel as VesselId) : null;
				if (!drawn || drawn.kind !== kind) {
					if (drawn) dropPeer(drawn);
					const now = performance.now();
					drawn = { kind, boat: kind ? createBoat(scene, kind) : null, figure: kind ? null : bodies.body(peer.tint, lookOf(peer.look)), parked: drawn?.parked, beacon: drawn?.beacon, glide: drawn?.glide ?? { x: peer.x, y: peer.y, z: peer.z, heading: peer.heading, tx: peer.x, ty: peer.y, tz: peer.z, th: peer.heading, vx: 0, vz: 0, heard: now, drawn: now } };
					peers.set(peer.id, drawn);
				}
				const at = glideTo(drawn.glide, peer, performance.now());
				const [x, z] = [at.x - adrift.x, at.z - adrift.z];
				if (drawn.boat) {
					drawn.boat.moveTo(x, z);
					drawn.boat.face(-at.heading);
					// Under the water by as much as it has dived; over it by as much as it flies.
					drawn.boat.sink(-at.y);
					// And whoever it is at the helm, steering.
					if (drawn.kind) crewPeer(drawn, drawn.boat, drawn.kind, peer, at, performance.now());
				}
				if (drawn.figure) {
					// Their own figure, in their own look: swimming in the water, walking or standing on a deck.
					const going = Math.hypot(at.vx, at.vz);
					// Their height is told from the still sea: here it is put on the sea as this game has it. Their town is drawn
					// riding the swell at its middle, so on its decks they ride with it; in the water, with the water they are in.
					const wet = peer.on ? peer.on === "water" : at.y < -0.02;
					const lift = peer.on === "land" ? 0 : wet ? (at.y > -0.3 ? raft.heightAt(x, z, 1) : 0) - 0.09 : peer.base ? raft.heightAt(peer.base.x - adrift.x, peer.base.z - adrift.z, raft.deckChop()) : raft.heightAt(x, z, raft.deckChop());
					drawn.figure.group.position.set(x, at.y + lift, z);
					drawn.figure.group.rotation.y = -at.heading + Math.PI / 2;
					// What is in their hand, and a telescope drawn out at their eye.
					const tool = (TOOL_IDS as readonly string[]).includes(peer.tool ?? "") ? (peer.tool as (typeof TOOL_IDS)[number]) : null;
					if (tool !== drawn.tool) drawn.figure.hold(tool);
					drawn.tool = tool;
					drawn.figure.raise?.(tool === "telescope" && peer.up ? 1 : 0);
					drawn.figure.pose(time, wet ? (going > 0.1 ? "swim" : "tread") : going > 0.8 ? "run" : going > 0.06 ? "walk" : "idle", going);
				}
				// Their boat, lying where they left it.
				const left = !drawn.boat && peer.craft && peer.craft.vessel in VESSELS ? peer.craft : null;
				if (drawn.parked && (!left || drawn.parked.kind !== left.vessel)) {
					drawn.parked.boat.remove();
					drawn.parked = null;
				}
				if (left) {
					drawn.parked ??= { kind: left.vessel, boat: createBoat(scene, left.vessel as VesselId) };
					drawn.parked.boat.moveTo(left.x - adrift.x, left.z - adrift.z);
					drawn.parked.boat.face(-left.heading);
				}
				// What they have built, as they built it.
				hearBuild(peer.id, peer.base);
				// A marker over each of them that turns and can be seen from far off, in any weather: gold, lit at night.
				const [mx, mz] = [x, z];
				const head = drawn.boat ? Math.max(0, at.y) + 1.1 + raft.heightAt(x, z, 1) : (drawn.figure?.group.position.y ?? 0) + 0.34;
				drawn.beacon ??= scene.adopt(new THREE.Mesh(beaconShape, beaconPaint));
				const eyeFar = Math.hypot(scene.camera.position.x - mx, scene.camera.position.z - mz, scene.camera.position.y - head);
				const size = Math.min(2.2, Math.max(0.35, eyeFar / 26));
				drawn.beacon.position.set(mx, head + 0.06 * size + 0.03 * Math.sin(time * 2), mz);
				drawn.beacon.rotation.y = time * 1.5;
				drawn.beacon.scale.setScalar(size);
				// A marker is the page's, not the sea's: it is not seen through a telescope.
				drawn.beacon.visible = scope.closed === 0;
				// Where a telescope finds them: the boat's hull or their own middle, not the marker over them that it does not show.
				anchors.push({ id: peer.id, name: peer.name, x: mx, y: head + 0.2 * size, z: mz, body: head - (drawn.boat ? 1 : 0.26) });
			}
			for (const [id, drawn] of peers) {
				if (seen.has(id)) continue;
				dropPeer(drawn, id);
				peers.delete(id);
			}
			peerNames = anchors;
			return anchors;
		},
		/** How fast the sea's animals run against the clock: slowed while a shark can be struck. */
		/** The game's own clock, in seconds: it falls behind the frames' after a stall, and the sea must be drawn by it, since everything that rides the sea is placed by it. */
		clockNow: () => time,
		pace: () => (hitstop > 0 ? HITSTOP_PACE : (fight.cue && time >= fight.cue.opens && time <= fight.cue.closes) || armCue.open ? COUNTER_PACE : 1),
		/**
		 * A code typed at the Menu (cheats.ts): done at once, and the world marked for good as one a code was used in.
		 * Returns what it did, or null for anything that is no code.
		 */
		cheat(typed: string): string | null {
			const code: Cheat | null = cheatOf(typed);
			if (!code) {
				audio.deny();
				return null;
			}
			let said = CHEATS.find((one) => one.code === code.code)?.says ?? "";
			switch (code.id) {
				case "tech":
					for (const node of living.tech().nodes) living.grant(node.id);
					syncKit();
					break;
				case "fly":
					// The seaplane brought round, fuelled, and the colonist put at its controls.
					if (me.aboard !== 0) Object.assign(me, { aboard: 0, wet: false, ashore: false, move: null });
					givenBoats.add("plane");
					tanks.set("plane", fullTank("plane"));
					if (me.vessel !== "plane") changeBoat("plane", true);
					break;
				case "time":
					cycle = Number(code.arg);
					break;
				case "weather":
					forced = code.arg ? (code.arg as Weather) : null;
					weatherUntil = 0;
					break;
				case "mend":
					Object.assign(body, { lives: Math.max(body.lives, kit().life), breath: kit().breath, hunger: FED });
					break;
				case "list":
					said = CHEATS.map((one) => one.code).join(" · ");
					break;
			}
			if (cheatMarks(code)) world.cheated = true;
			dirty = true;
			audio.choose();
			ui.news(said, "good");
			return said;
		},
		/** Whether a code has ever been used in this world. */
		cheated: () => world.cheated === true,
		/** A hidden thing (eggs.ts): the pilot's sequence typed at play brings a rainbow and a falling star, and a word from the sea. */
		sequence() {
			vista.test("rainbow");
			vista.test("meteor");
			ui.news(SEQUENCE_LINE, "good");
			foundEgg("sequence");
		},
		/** In a race with friends, the share of her way the player's craft is given (race.ts `bandOf`): held to 0.9 to 1.1 whatever is asked. */
		band(pace: number) {
			racePace = Number.isFinite(pace) ? Math.min(1.1, Math.max(0.9, pace)) : 1;
		},
		/** For tests: the share of her way the craft is given just now. */
		banded: () => racePace,
		/** For tests: the edge of the deck to go over from here, if there is one; the last one stood at, and when; and a Jump kept for when one comes. */
		testEdge: () => ({ edge: ledgeSpot() ?? kitVaultSpot(), seen: edgeSeen, asked: jumpAsked, time }),
		focus() {
			const at = tugs[me.aboard] ?? me;
			return { x: at.x, z: at.z, radius: 2.5 };
		},
		/** The share of fish left in the water, for the view below. */
		fishLeft,
		camera: follow,
		save: persist,
		/** The drift and the anchors, for the Sea list: how the town is moving, what holds it, and what another anchor costs. */
		anchors: () => ({ ...driftNow(), cost: tag("anchor", anchorCost()), room: kitTieRoom() > 0 }),
		setAnchors,
		/** Drops one more anchor off what is built with the kit. False if there is no room for one, or what it takes is short. */
		addAnchor() {
			const spot = kitTieRoom() > 0 ? kitTieSpot() : null;
			if (!spot) return false;
			if (!pay("anchor", anchorCost(), size.width / 2, size.height / 2)) return false;
			tie("anchor", spot);
			audio.dock();
			return true;
		},
		/** Saves this base and takes everything of it out of the scene: the view is going to another. */
		dispose() {
			persist();
			gone = true;
			for (const heard of STIRS) removeEventListener(heard, stir, { capture: true });
			timers.clear();
			follow.steadied(1);
			ui.telescope?.(null);
			// The sea's own mist and clearness are this world's: the next one begins with none.
			scene.weather({ mist: 0, murk: 1 });
			if (glassNow < 1) scene.seeBelow(1);
			scenery.below(true);
			for (const tug of tugs) {
				tug.boat.remove();
				scene.drop(tug.line);
				tug.line.geometry.dispose();
			}
			for (const boat of boats) boat.boat.remove();
			me.mesh = null;
			guests.length = 0;
			bodies.dispose();
			finds.dispose();
			lurkers.dispose();
			pelagic.dispose();
			myth.dispose();
			vista.dispose();
			droneView.dispose();
			seaSnow.dispose();
			leviathans.dispose();
			weatherFx?.dispose();
			weatherFx = null;
			(scene as unknown as { lights?: (list: never[]) => void }).lights?.([]);
			for (const gone of [hookRing?.plain, hookRing?.lit, ...bubbles.map((b) => b.mesh)]) if (gone) scene.drop(gone);
			audio.motor(0, null);
			// Each with its id: its parked boat, its beacon and what it has built go too.
			for (const [id, drawn] of peers) dropPeer(drawn, id);
			peers.clear();
			// What this base drew of its own that is not anyone else's to clear: the wave's front, the marks of where a part
			// would go and of a part settling, every built part, and the chests. Left, each base visited added them again.
			for (const set of [pieces, planPieces])
				for (const { mesh } of set.values()) {
					scene.drop(mesh);
					mesh.geometry.dispose();
				}
			pieces.clear();
			planPieces.clear();
			for (const chest of chests) scene.drop(chest.mesh);
			chests.length = 0;
			for (const crane of craneHooks.values()) for (const mesh of [crane.hook.carriage, crane.hook.falls, crane.hook.load]) models.drop(mesh);
			craneHooks.clear();
			for (const mesh of [ridge, ghost, preview.mesh, settling.mesh]) if (mesh) scene.drop(mesh);
			preview.yes?.dispose();
			preview.no?.dispose();
			settling.mesh?.geometry.dispose();
			ridge.geometry.dispose();
			villages.dispose();
			life.dispose();
			trash.dispose();
			ui.fade(null);
			models.dispose();
			workView.dispose();
			caveRef?.view.dispose(); // Caves (caveview.ts): the tunnels drawn go with the game.
			caveRef = null;
			worldNet.close(); // net
			digInto(null);
			landInto(null);
			seabed.dug();
			scenery.digInto(null);
			seabed.clear();
			seabed.shift(0, 0);
			scenery.shift(0, 0);
			for (let n = 0; n < 8; n++) scene.wake(n, 0, 0, 0, 0);
			follow.dive(false);
			ui.prompt(null);
			ui.helm(null);
			ui.incident(null);
			ui.tip(null);
			ui.talk(null);
		},
	};
};

export type Game = ReturnType<typeof createGame>;
