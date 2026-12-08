/**
 * One play session: the raft and what is built on it, the tug that tows platforms in, the households who live and
 * work there and how they feel about it, the town's taxes, the tier it has climbed to, and the weather.
 */
import * as THREE from "three";
import { createRenown } from "./renown";
import { bodyAt, marksPassed, needsOf, openedBy, opensAt, RENOWN, tierAfter, tierGoals, tierLine, tierName, type TierView, upkeepOf } from "./tiers";
import { FREEBOARD, KIND } from "@/lab/tessellate/layout";
import type { Look, TessellateScene } from "@/lab/tessellate/scene";
import { type Area, areasOf, DARK_HOUSE, FOULED_MOOD, FOULED_MOST, foulAt, harbourOf, JAM_MOOD, type Node, previewOf, spoiled } from "./areas";
import type { BoatHeard, GameAudio, Space, Surface } from "./audio";
import { type createCreatures, SHARK, type Swimmer } from "./creatures";
import { createHarvest, type Find } from "./harvest";
import { createLurkers, lightOf, type Light } from "./lurkers";
import { isMyth, type MythId, mythOf, RELICS } from "./myth";
import { createMyth, type MythAround, type MythSaid, type Witness } from "./mythworld";
import { type Around, createPelagic, type Kind as LifeKind } from "./pelagic";
import { bedStorey, createFleet, type Dock, DRONE_COST, DRONES, drowned, type Env as DroneEnv, type FleetSave, SQUID } from "./drones";
import { createDroneView, type DroneScene } from "./droneView";
import { LURKER_NAME, prop } from "./props";
import { named, NIGHT_LINES, WATCH_LINES } from "./saga";
import { DECK_CHOP, drapedShare, FRAGMENT, glassFragment, LAMP, painted, STILL, tinted, vertex, vertexDraped } from "./shapes";
import { backOf, BAR_SLOTS, barFind, barFrom, barPlaceFor, type BarSave, barSave, type BarSlot, barStep, BLOCK, type BlockSave, type Blocks, cellAt, type Cell, COLOURS, DECK_Y as GRID_Y, EDGES, FREE, howMany, isFree, madeOf, packPart, partCost, type PartCost, type PartId, partOf, PARTS, type Placed, pricedAt, type Refusal, REFUSALS, RISE, shortOf, slotOf, stylesOf, sumCosts, unpackPart } from "./blocks";
import { BASE_FRAME, cellIn, createWorks, type Frame, frameAt, isFoundation, middleIn, partsOfSave, quarterIn, toWorld, type WorksSave, yawAlong } from "./works";
import { KIT } from "./kit";
import { createThumbs } from "./thumbs";
import { GUIDE, grownAt, growthStage, guideGroups } from "./fieldguide";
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
	CLIMB_REACH,
	DIVE,
	DOCK_REACH,
	DROP,
	FED,
	FINE,
	FINE_MOST,
	foodOf,
	HULL,
	HUNGRY,
	wreckNear,
	HUNGRY_BREATH,
	HUNGRY_PACE,
	ITEM_IDS,
	type ItemId,
	labelOf,
	LADDER_FOOT,
	LADDER_HEAD,
	LOSS,
	NET_EVERY,
	priceOf as itemPrice,
	SHOAL_REACH,
	SLOPE,
	SURVIVAL_CREDITS,
	SWIM,
	tierOfExperience,
	TOW,
	TUG_REACH,
	WADE,
} from "./survive";
import { createBoat, helmOf, scaleOf, subRide, TUG_DECK } from "./boat";
import { type Books, creditsOf, daylightOf, type Deck, explain, type Flow, flowOf, fmt, habitatLift, type KitSupply, kitSupply, platformLines, seabedLines, shortages, siteLines, specOf, statLines, sunOf, type Town, tradeOf, type Use, worthOf } from "./economy";
import type { Beat, Choices } from "./story";
import { callingOf, type Mood, nameOf, TRADES } from "./faces";
import { COLLAPSE, type Effect, odds } from "./incidents";
import { carried as wayKept, type EyeHeight, eyeAtRest, hop, passage, stepEye } from "./eyes";
import { createFollow } from "./follow";
import { type Body, createBodies, type Gait, RIGGED } from "./body";
import { createLiving } from "./living";
import { LORE, type Lore, loreAt, loreBeat, loreCount, loreGroups, loreRead } from "./lore";
import { bioOf, type Favour, FAVOURS, favourCards, favourFor, favourKey, favourMet, type FavourView, PATIENCE, sayingOf } from "./people";
import { BOW_LAMP, FIELDS, FIRE, fireReach, FITTING_IDS, guttering, nodeOf, RESEARCH, RESEARCH_GIVES, researchOf, TOOL_IDS } from "./tech";
import { BARREL, CAN, CANS_MOST, ENERGY, fill, FUEL_KINDS, type FuelKind, FUELS, fullTank, keptTank, levelOf as tankLevel, limpOf, litresIn, LOW, PUMP, RANGE_M, rangeOf, rangeText, run as runMotor, RUN_HOUR, SHORE, solarOf, STILL as BATCH, STORE_MOST, STORE_START, type FuelSave, type Tank, towFee } from "./fuel";
import { bearing, CRUISE, FLIGHT, fend, FULL, type Hull, pointOfSail, steer, SUB, type Towed, trail, TUG_ROOM, VESSELS, type VesselId } from "./helm";
import { type Berth, createRaft, HURRY } from "./raft";
import { createClock, createTimers, type Due, dueFrom } from "./timers";
import { buildParts, createModels, DOCK_DECK, DOME_RADIUS, extentOf, type Gap, RAIL_HALF, RAIL_OUT, SEA_FITS, type SeaFit, seaRoomSolid, turnOf, UPPER_HEIGHT, upperDeck } from "./models";
import type { createSeabed, SeabedId } from "./seabed";
import { STOWED } from "./gear";
import { createVillages, planVillages, styleFor, type Village, villageGround, villageSolid } from "./villages";
import { createNpcs, type Routine } from "./npcs";
import { createVillageLife, type LifeSave, type VillageLife } from "./villagelife";
import { createTrash, RUBBISH } from "./trash";
import { CHEST_REACH, CHEST_WOOD, chestGeometry, type ChestSave, type ChestSpot, CHESTS_PER_BOAT, chestsFrom, putIn, takeOut } from "./chests";
import { lookFor as lookForSeed, lookOf } from "./skins";
import { type Glide, glideTo, type Mods, MODS_MOST, modsKey } from "./net";
import { floorAt, SEABED } from "./seabed";
import { type BiomeSpec, BIOMES, biomeAt, biomeOf, climateAt, currentAt, entered, eyeCalm, fullMoon, GYM, heldWeather, HOARDS, seasAt, weedAt } from "./biomes";
import { type BaseRecord, clearWorld, goodFor, saveElsewhere, type Shared, storeWorld, type Summary, type WorldHost } from "./bases";
import { createOutposts } from "./outposts";
import { seaway } from "./lanes";
import { createTodo, FIRST_STEPS } from "./todo";
import type { createScenery } from "./scenery";
import { createSurvey } from "./survey";
import { createStructures, DECK, FINISH, type Prism } from "./structures";
import {
	BUILDS,
	type BuildId,
	type BuildSpec,
	CAST_EVERY,
	CAST_FOOD,
	CAST_PAY,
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
	DRONE_REACH,
	FISH_HOLD,
	LARDER,
	MINE_HOLD,
	RIG_HOLD,
	RIG_PAY,
	HARVEST,
	HOUSE_HOLDS,
	LEVEL_WORTH,
	MAX_LEVEL,
	fishAt,
	stormFury,
	weatherAt,
	lookFor,
	oreAt,
	type MapSpec,
	type ModeSpec,
	phaseAt,
	SHIFT,
	BUILD_TIME,
	type PlatformId,
	PLATFORMS,
	type Site,
	TAX_MAX,
	TAX_STEP,
	type Weather,
	WIND,
	AQUARIUM_MOOD,
	AQUARIUM_MOST,
	CORAL_MOOD,
	CORAL_MOST,
	LIGHTHOUSE_LIFT,
	LIGHTHOUSE_MOST,
	LIGHTHOUSE_WAVE,
	STATION_SCIENTISTS,
	ANCHOR_HOLDS,
	GOODS_PRICE,
	ORE_PER_GOODS,
	BASE_COST,
	CURRENT,
	CURRENT_EDGE,
	CURRENT_IN,
	DRAG,
	FOUNDATION_HOLDS,
	LANE_CARRIES,
	LANE_COST,
	pips,
	SEABED_REACH,
	siteAt,
	TUG_PUSH,
	UPPER_BUILDS,
	UPPER_CLEAR,
	MOST_STOREYS,
	LOWER_COST,
	SEA_ROOM,
	UPPER_COST,
} from "./world";

/** The save is the world's (`bases.ts`, key `free-at-sea:save:11`): this file writes one base's town into it. */
const QUERY = new URLSearchParams(location.search);
/** One splash of water brings a crop this much closer to ripe. */
const WATERING = 0.18;
const WATER_EVERY = 2.5;
/** Seconds a drone pad takes between harvests. */
const DRONE_EVERY = 2;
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
/** Seconds from the horn to the tidal wave reaching the decks. */
const WAVE_COMES = 16 / HURRY;
/** How near two tugs' middles come, and a tug's to a platform that is not its own. */
const TUG_APART = 1.7;
const TUG_OFF_TOW = 1.75;
/** Seconds a tax decision takes to sink in: another inside it annoys people. A flurry of steps this close together is one decision. */
const TAX_REST = 60;
const TAX_FLURRY = 6;
/** Mood lost for each tax decision made too soon, and the most that can build up. */
const TAX_UNREST = 0.05;
const TAX_UNREST_MOST = 3;
/** How near the colonist must be to board their tug, and the tug to a deck for them to step off. */
const BOARD_REACH = 3;
const STEP_REACH = 2.8;
const HOOK_REACH = 4;
/** Where the villages' seed starts, before the climate's own is added. */
const VILLAGE_SEED = 8090;
/** How near a cache must be to be taken, and how near a village to be found. */
const [CACHE_REACH, VILLAGE_FOUND] = [0.45, 1.2];
/** A colonist's eye level above the deck: they stand about 0.14 tall. */
const EYE = 0.13;
/** Keys the structures pool files berth markers under. */
const MARKER = -1000;
const AIM = -5000;
/** A flag on a pen or a mine with stock waiting; and the marks that show what a build would do where. */
const FLAG = -20000;
const AREA = -40000;
/** How full a producer is before it flies its flag, and before a drone bothers with it. */
const FLAG_AT = 0.5;
const DRONE_AT = 0.25;
/** Metres from a rig's head that a tap on the water collects its oil. */
const RIG_TAP = 2.6;
/** Seconds between story beats, so two never come on top of each other. */
const BEAT_REST = 60;
/** An upper deck is filed under the deck it stands over, this much higher. */
const UP = 100000;
const isUpper = (i: number) => i >= UP;
const lower = (i: number) => i % UP;
/** Which deck of a stack one is: 0 on the water, 1 the first over it, and so on up. */
const storeyOf = (i: number) => Math.floor(i / UP);
const up = (j: number, n: number) => (n <= 0 ? j : UP * n + j);
/** How far over (or under) the deck on the water a deck of a stack has its planks. */
const heightOf = (i: number) => UPPER_HEIGHT * storeyOf(i);
/** Decks in the air with no pontoon under them are numbered from here: clear of every pontoon's own number. */
const AIR = 50000;
/** The stair on a deck whose stair is on edge 0 (facing +x): where a walker is along it, as x, z from the deck's middle and height above it. */
const STAIR: readonly (readonly [number, number, number])[] = [
	[0.735, 0.34, 0],
	[0.735, -0.29, UPPER_HEIGHT / 2],
	[0.68, -0.37, UPPER_HEIGHT / 2],
	[0.625, -0.29, UPPER_HEIGHT / 2],
	[0.625, 0.29, UPPER_HEIGHT],
	[0.625, 0.44, UPPER_HEIGHT],
];
/** The well the stair comes up through, and how far in from an upper deck's rail a walker keeps. */
const WELL = { x0: 0.54, x1: 0.71, z0: -0.1, z1: 0.36 };
const UPPER_WALK = 0.76;
/** Seconds between looks at what the water under the town is good for. */
const RATE_EVERY = 1;
/** The supplier's face. */
export const SUPPLIER = 9001;

export interface Save {
	map: string;
	place: string;
	mode: string;
	compact: boolean;
	credits: number;
	day: number;
	cycle: number;
	tax: number;
	fishTax: number;
	mineTax: number;
	site: Site;
	/** Saves from when there were two ways to play say which this was ("mayor", "colonist" or "survival"): read once, to carry the town over, and not written again. */
	play?: string;
	berths: Berth[];
	uses: [number, Use][];
	/** Crop growth per farm, by pontoon instance. */
	crops: [number, number][];
	/** Each household: its house, its mood, how long it has been unhappy. */
	homes: [number, number, number][];
	/** Workplace → the house of the household that runs it. */
	owners: [number, number][];
	levels: [number, number][];
	tugs: number;
	/** What stands on the seabed: its kind, where, and for a foundation the deck it holds. */
	seabed: [SeabedId, number, number, number][];
	/** Colonist: how many have come to live here. */
	settlers: number;
	/** Ore and goods in the ports' store, and goods shipped since the founding. */
	ore: number;
	goods: number;
	shipped: number;
	/** The tier reached (tiers.ts), and the kinds of thing built once already. A save from before tiers has `rank` in its place. */
	tier?: number;
	rank?: number;
	built?: string[];
	/** How many of the residents' and the platforms' marks have been passed and paid in Renown. */
	marks?: [number, number];
	/** Platforms ordered and not yet moored: the berth each is for, its kind and what was paid. */
	orders?: [number, number, PlatformId, number, Bill?][];
	/** Tax decisions made too soon that people are still sore about, and seconds since the last decision. */
	unrest?: [number, number];
	/** Stock waiting at each fish pen (credits before tax) and mine (ore); oil at each rig, in step with `seabed`; food in the larder. */
	stock?: [number, number][];
	oil?: number[];
	larder?: number;
	/** What has been read and found (lore, by id), and what was answered to whoever asked a favour. */
	story?: { seen: string[]; choices: Record<string, string> };
	/** How far the town has drifted from where it was founded, in metres; a save without it is from before drift. */
	drift?: [number, number];
	/** Whether the anchors are hauled up. */
	anchorsUp?: boolean;
	/** Upper decks: the deck each stands over, and the edge its stair is on. Its own build is filed under 100000 + that deck. */
	uppers?: [number, number][];
	/** How many decks stand over each of those, where it is more than one. */
	storeys?: [number, number][];
	/** Decks built out over open water, with no deck on the water under them: each one's own number and the cell it is over; and the lowest deck each has. */
	air?: [number, number, number][];
	firsts?: [number, number][];
	/** Decks with a lower deck hung under them (the old way: one room each). */
	lowers?: number[];
	/** The rooms hung under each deck, a level at a time from the top: what each is fitted out as. */
	sea?: [number, string[]][];
	/** Glass domes under the water: each one's cell, the level its floor is at and what it is fitted out as. */
	domes?: [number, number, number, string][];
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
	/** When each dome (`dome:q,r`) and each deck's rooms (`sea:j`) went under the water, on the world's clock: what grows on them grows from then. */
	since?: [string, number][];
	/** Where the colonist is when they are off the decks: x, z in the town's metres, 1 in the water or 2 on land, and how deep. */
	me?: [number, number, number, number];
	/** Campfires ashore: where each is in the world, and the clock time it burns out. */
	fires?: [number, number, number][];
	/** The wreck's cargo already brought up, by crate. */
	crates?: number[];
	/** The town's research: what is done, and what is under way with the seconds it still takes. */
	research?: { done: string[]; doing: [string, number] | null };
	/** The day the Supplier last extended credit to a broke town. */
	lent?: number;
	/** Seconds until the next shift, the next visitor and the next disaster, and until a wave on its way lands. */
	due?: Partial<Due>;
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
export type Act = "use" | "hook" | "fish" | "jump" | "dive" | "rise" | "hold" | "feed" | "eat" | "stow" | "sell" | "bag" | "counter" | "tool" | "telescope" | "light" | "fire" | "sleep" | "make" | "trawl" | "arm" | "horn" | "map" | "tech" | "boat" | "chest" | "place" | "dig";

export interface Ui {
	/** The line of readouts. */
	hud(state: {
		credits: number | null;
		residents: number;
		jobs: number;
		goal: number;
		platforms: number;
		day: number;
		phase: string;
		weather: Weather;
		mood: Mood;
		sad: number;
		tugs: number;
		tugsFree: number;
		/** What hangs over the town just now. */
		effects: string[];
		/** The tier the base stands at, by name; the Renown earned; and credits a shift the decks cost to keep. */
		tier: string;
		renown: number;
		upkeep: number;
		orders: number;
		/** Power, food and water this shift: what is made, and what the town needs. */
		power: { made: number; needed: number };
		food: { made: number; needed: number };
		water: { made: number; needed: number };
		/** Ore and goods in the ports' store and how much of each it holds; null until the town mines or makes anything. */
		stock: { ore: number; goods: number; store: number } | null;
		/** Ships wanting a berth and berths there are; `jam` is how many times slower the harbour runs (1 is clear). */
		harbour: { traffic: number; capacity: number; jam: number };
		/** Producers at least half full and waiting to be collected. */
		collect: number;
		/** Food in the larder from fishing by hand. */
		larder: number;
		/** How the town is moving over the water: its speed, where it is heading, and what holds it. */
		drift: { knots: number; point: string; state: "Anchored" | "Dragging" | "Adrift" | "Aground" | "Pushed"; hold: number; need: number };
		/** Bases founded, and lanes between them. */
		bases: { count: number; lanes: number; name: string };
	}): void;
	/**
	 * The goal line: what the next tier takes, each as "label have / need" and met or not, under "To" and its name. A
	 * tracked mission's next step takes its place, named in `chapter` with an empty `label`. Null clears it.
	 */
	goals(next: { label: string; chapter?: string; items: { label: string; done: boolean }[] } | null): void;
	/** Which builds the credits stretch to. */
	prices(costs: Record<string, number>, credits: number | null, bills?: Record<string, { text: string; short: boolean }>): void;
	/** A number that floats up from a point on the canvas and fades. */
	float(text: string, x: number, y: number, tone?: "good" | "bad"): void;
	/** A face that floats up from a point on the canvas and fades. */
	floatFace(id: number, mood: Mood, x: number, y: number): void;
	/** A label by the pointer, with its numbers on the lines under it; null hides it. */
	tip(text: string | null, x?: number, y?: number, dim?: boolean, lines?: string[], clear?: { left: number; top: number; right: number; bottom: number } | null): void;
	/** A big word across the sky for a moment. */
	banner(text: string): void;
	/** Nudges a readout when it changes. */
	bump(which: "credits" | "residents"): void;
	/** Somebody speaks: their face, a scribble, a word for what's on their mind. */
	talk(person: { id: number; mood: Mood; label: string; name: string; job: string; bio?: string[]; says?: string } | null): void;
	/** Something the tour is waiting for has happened. */
	did(step: "order" | "moor" | "build" | "talk" | "fish" | "collect"): void;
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
	helm(state: { knots: number; astern: boolean; degrees: number; point: string; engine: string; tow: string | null; berth: string | null; fleet?: { id: string; name: string; on: boolean }[] | null; steer?: { label: string; degrees: number; point: string } | null; fuel?: FuelView | null } | null): void;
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
	/** The base has climbed to a tier: its name, and what it opens. */
	tier?(reached: { tier: number; name: string; opens: string[] }): void;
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

/** The supplier and the people who can be spoken to by name. */
const SUPPLIER_CARD = { id: SUPPLIER, name: "Otto Quay", job: "Supplier" };

const BERTH_PRISM: Prism[] = [[0, 0, 0.84, 0.06, -FREEBOARD + 0.03, FINISH.berth]];
/** The berth a hauled platform would take if let go now: a tall post in the middle of it. */
const AIM_PRISM: Prism[] = [
	[0, 0, 0.96, 0.1, -FREEBOARD + 0.03, FINISH.berth],
	[0, 0, 0.07, 1.1, -FREEBOARD + 0.1, FINISH.beacon],
];
type Rates = { tax: number; fishTax: number; mineTax: number };
const RATES = ["tax", "fishTax", "mineTax"] as const;
const ORDERED_PRISM: Prism[] = [[0, 0, 0.84, 0.06, -FREEBOARD + 0.03, FINISH.ordered]];
/** Stock waiting: a short red-and-white post at the deck's corner. */
const FLAG_PRISM: Prism[] = [[0.6, 0.34, 0.06, 0.46, 0, FINISH.beacon]];
/** A good spot and a bad one for the build in hand, on a bare deck; and the same hung over a deck it would help or harm. */
const SPOT_GOOD: Prism[] = [[0, 0, 0.3, 0.05, 0, FINISH.foliage]];
const SPOT_BAD: Prism[] = [[0, 0, 0.3, 0.05, 0, FINISH.beacon]];
const OVER_GOOD: Prism[] = [[0, 0, 0.2, 0.07, 0.9, FINISH.foliage]];
const OVER_BAD: Prism[] = [[0, 0, 0.2, 0.07, 0.9, FINISH.beacon]];
const isPlatform = (tool: unknown): tool is PlatformId => PLATFORMS.some((kind) => kind.id === tool);
const isSeabed = (tool: unknown): tool is SeabedId => SEABED.some((kind) => kind.id === tool);

/** Another player on the network, as `showPeers` is given them. */
type PeerSeen = { id: string; name: string; x: number; y: number; z: number; heading: number; vessel: string | null; tint: [number, number, number]; look?: string; tool?: string; up?: boolean; on?: "deck" | "land" | "water"; craft?: { x: number; z: number; heading: number; vessel: string }; base?: { x: number; z: number; decks: [number, number][]; town?: { berths: [number, number, number][]; uses: [number, string][]; levels: [number, number][]; uppers?: [number, number][] }; mk?: number; mods?: Mods } | null };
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
	const grow = scene.cells.getAttribute("aGrow") as THREE.InstancedBufferAttribute;
	const structures = createStructures(scene);
	const models = createModels(scene);
	/** People as they are seen, the hand before the eyes, gear and furniture, and what the water shows a swimmer. */
	const bodies = createBodies(scene);
	const hand = bodies.hand();
	/** How high the land stands at a point in the town's own metres; null where there is none. */
	/** Other players' decks, in the world's frame, each riding the swell under its own middle as ours do, and the middle of the town each is in. */
	const peerDecks: { x: number; z: number; bx: number; bz: number }[] = [];
	/** A friend's deck underfoot: its planks' height as this game draws them, riding the swell under the deck's own middle. */
	/** Where the colonist's feet were on a friend's build, over the still sea; and the top of such a build under a point (set once the builder is made). */
	const peerFoot = { y: 0.36 };
	let buildTopAt: ((x: number, z: number) => number | null) | null = null;
	const peerGround = (x: number, z: number): number | null => {
		const top = buildTopAt?.(x, z);
		if (top != null) return top;
		for (const deck of peerDecks) if (Math.abs(deck.x - x - adrift.x) < 0.95 && Math.abs(deck.z - z - adrift.z) < 0.95 && Math.hypot(deck.x - x - adrift.x, deck.z - z - adrift.z) < 0.93) return FREEBOARD + 0.03 + raft.deckLiftAt(deck.x - adrift.x, deck.z - adrift.z, x, z);
		return null;
	};
	/** The island fish's back, while it lies asleep (mythworld.ts): set once the legends are made. */
	let mythGround: (x: number, z: number) => number | null = () => null;
	const ground = (x: number, z: number) => scenery.ground(x + adrift.x, z + adrift.z) ?? villageGround(allVillages(), x + adrift.x, z + adrift.z) ?? peerGround(x, z) ?? mythGround(x, z);
	const walled = (x: number, z: number) => scenery.solid(x + adrift.x, z + adrift.z) || villageSolid(allVillages(), x + adrift.x, z + adrift.z);
	/** Things to gather, in the world's metres; and what lives on the land. */
	/** Where the supply barge went down: on the seabed a little way off the first quay, clear of the land. In the world's metres. */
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
	const finds = createHarvest(scene, { climate: climate.id, ground: scenery.ground, solid: scenery.solid, shoals: seabed.shoals(), taken: world.harvest, wreck: wreckAt, meadows: scenery.meadows() });
	const lurkers = createLurkers(scene, { ground: scenery.ground, solid: scenery.solid, treeLine: scenery.treeLine });
	// The open water's own life, out in the world about the town (pelagic.ts).
	const pelagic = createPelagic(scene, { climate: () => (seaNow.first.life === null && seaNow.share > 0.6 ? "none" : (seaNow.first.life ?? climate.id)), splash: (size, x, z) => audio.splash(size, { x: x - adrift.x, y: 0, z: z - adrift.z }) });
	// The sea's legends (mythworld.ts): what each meeting says is answered further down, once there is news to say it with.
	let mythSaid: (event: MythSaid) => void = () => {};
	const myth = createMyth(scene, { said: (event) => mythSaid(event), sound: (what, at) => audio.myth(what, at) });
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
			boats: tugs.filter((tug) => tug.placed !== false).map((tug) => ({ x: tug.x, z: tug.z, heading: tug.heading, speed: Math.abs(tug.speed) })),
			land: (x, z) => ground(x - adrift.x, z - adrift.z) !== null,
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
		if (me.move || me.level || me.cellar) return null;
		return { x: me.x, z: me.z, heading: 0, speed: me.wet ? Math.hypot(me.vx, me.vz) : Math.hypot(me.wx, me.wz), afloat: me.wet ? "swim" : me.ashore ? "shore" : "deck", depth: me.wet ? me.depth : 0, mast: 0 };
	};
	const gazing = new THREE.Vector3();
	const mythAround = (night: number): MythAround => {
		const home = raft.bounds();
		scene.camera.getWorldDirection(gazing);
		return { time, drift: adrift, eye: scene.camera.position, gaze: { x: gazing.x, z: gazing.z }, night, storm: stormNow, day, climate: climate.id, home: { x: home.x + adrift.x, z: home.z + adrift.z }, who: mythWho(), depthAt: (x, z) => -floorAt(x, z), land: (x, z) => ground(x - adrift.x, z - adrift.z) !== null, still: keepStill?.() ?? false, biome: (x, z) => biomeAt(x + origin[0], z + origin[1]).id };
	};
	/** Deck → the edge its boarding ladder hangs on. */
	const ladderOf = new Map<number, number>();
	let laddersStale = true;
	/** Deck → its level, 1 to 3. */
	const levels = new Map<number, number>(save?.levels ?? []);
	const uses = new Map<number, Use>();
	/** Farm pontoon → growth (0 seed → 1 ripe) and when it was last watered. */
	const crops = new Map<number, { growth: number; watered: number; rung: boolean }>();
	/** Fractions of a credit of upkeep carried from shift to shift. */
	let keepOwed = 0;
	/** Fractions of a credit each workplace is owed. */
	const owed = new Map<number, number>();
	/** House → its household's mood (0–1), seconds unhappy, and when it last showed it. */
	const homes = new Map<number, { mood: number; sad: number; cried: number }>(
		(save?.homes ?? []).map(([i, mood, sad]) => [i, { mood, sad, cried: 0 }]),
	);
	const owners = new Map<number, number>(save?.owners ?? []);

	let credits = shared?.credits ?? save?.credits ?? Math.min(SURVIVAL_CREDITS, mode.credits);
	let day = shared?.day ?? save?.day ?? 1;
	// `?t=0.8` opens at that point in the day, for looking at night.
	let cycle = shared?.cycle ?? save?.cycle ?? (Number(QUERY.get("t")) || map.opens);
	let tax = save?.tax ?? 20;
	let fishTax = save?.fishTax ?? 20;
	let mineTax = save?.mineTax ?? 20;
	/** Tax decisions made too soon that people are still sore about; seconds since the last decision; and the flurry of steps being made now. */
	let churn = save?.unrest?.[0] ?? 0;
	let rested = save?.unrest?.[1] ?? TAX_REST;
	let flurry: { from: Rates; quiet: number; charged: boolean } | null = null;
	/** A save from when there were two ways to play: a Mayor's town with its rank, or a Colonist's with levels, whose experience is taken for a tier. */
	const old = save && save.tier === undefined ? { tier: tierOfExperience(world.body?.xp ?? 0) } : null;
	/** The tier the base has climbed to (tiers.ts): it only goes up. An older save's rank, or its Colonist's level, is taken for the tier it had earned. */
	let tier = shared?.tier ?? save?.tier ?? Math.max(shared?.rank ?? save?.rank ?? 0, old?.tier ?? 0);
	/** The kinds of thing built once already: the first of each is marked with Renown. */
	const builtOnce = new Set<string>(save?.built ?? []);
	const marks = { residents: save?.marks?.[0] ?? -1, platforms: save?.marks?.[1] ?? -1 };
	/** Renown: what every kind of progress adds to (renown.ts), the world's own whichever base is in play. Said on the news line as it is gained. An older save starts with what its tier takes. */
	const renown = createRenown(shared?.renown ?? save?.renown ?? (old ? Math.max(needsOf(tier).renown, Math.round((world.body?.xp ?? 0) / 8)) : 0), (label, amount) => {
		ui.news(`${label} · Renown +${amount}`, "good");
		dirty = true;
	});
	/** Ore and goods in the ports' store, and goods shipped since the founding. */
	let ore = save?.ore ?? 0;
	let goods = save?.goods ?? 0;
	let shipped = shared?.shipped ?? save?.shipped ?? 0;
	let residents = 0;
	let jobs = 0;
	let tool: BuildId | PlatformId | SeabedId | "clear" | "upgrade" | "upper" | "lower" | "dome" | null = null;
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
	const tied = (b: { deck: number }) => b.deck >= 0;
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
	const sunken = (kind: string) => (areas(), serving.filter((b) => (b.kind as string) === kind));
	/** Reefs: habitats and coral nurseries both shelter fish, unless mining or a rig has spoiled them. */
	const reefs = () => (areas(), bed.reefs);
	/** Stock waiting where it was made: a pen's catch in credits before tax, a mine's heap in ore. */
	const stock = new Map<number, number>(save?.stock ?? []);
	const flagged = new Set<number>();
	/** Food kept from fishing by hand, and when the net was last cast. */
	let larder = save?.larder ?? 0;
	let lastCast = -100;
	/** What has been found and read, and what was answered to a favour. `telling` is the card that is up. */
	const told = shared?.story ?? save?.story;
	const story = { seen: new Set<string>(told?.seen ?? []), choices: { ...(told?.choices ?? {}) } as Choices };
	let telling: Beat | null = null;
	let nextBeat = 0;
	let lastTold = 0;
	/** What every deck gets from where it stands, worked out again whenever the town changes. */
	let areasStale = true;
	let areaMap = new Map<number, Area>();
	let nodeList: Node[] = [];
	const bed = { reefs: 0, kelp: 0, fouled: 0 };
	/** What the shipping lanes carry this shift: power and food in and out of this base, and what each other base is relieved of. */
	const lanes = { powerIn: 0, foodIn: 0, powerOut: 0, foodOut: 0, relief: new Map<number, { power: number; food: number }>() };
	/** What the parts built on the grid give the town a shift (economy.ts `kitSupply`), and the bunks among them: until they are set up, below, only the saved bunks, so a load keeps who sleeps in them. */
	const savedBeds = partsOfSave(save?.kit).reduce((sum, row) => sum + (partOf(String(row[3]))?.sleeps ?? 0), 0);
	let builtNow = (): KitSupply & { beds: number } => ({ power: 0, draw: 0, food: 0, grown: 0, beds: savedBeds });
	/** Fractions of a credit the other bases are owed, and what they and the lanes last brought in a shift. */
	let awayOwed = 0;
	const away = { income: 0, ore: 0, goods: 0, oreOut: 0, goodsOut: 0 };
	let areaMarks = 0;
	let hovered = -1;
	const droneAt = new Map<number, number>();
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
	let lastRipe = -10;
	let lastShift = OPENS + due.shift - SHIFT;
	let shiftsPaid = 0;
	let grewAt = 0;
	let size = { width: 1, height: 1 };
	/** Platforms on order: each pontoon the yard is building or has ready, and when it was ordered. */
	/** `bill` is what a colonist paid in materials; `idle` and `tried` are seconds it has lain finished with no tug to take it, and with one that cannot get its line on. */
	const orders = new Map<number, { since: number; kind: PlatformId; paid: number; urgent: boolean; bill?: Bill; idle?: number; tried?: number; warned?: boolean; then?: BuildId }>();
	let markers = 0;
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
		/** The way it is following, and what that was worked out for. */
		way: { path: { x: number; z: number }[]; gx: number; gz: number; at: number; stamp: number } | null;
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
		towing: -1,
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
		/** The platform on the line, and the berth it would take. */
		tow: { x: 0, z: 0, vx: 0, vz: 0 } as Towed,
		aim: "",
		bumped: 0,
		/** 0 on the decks, 1 on an upper deck; the deck that upper deck stands over; height above the lower deck; and, on a stair, how far along it and which way they came on. */
		level: 0,
		on: -1,
		y: 0,
		stair: null as null | { s: number; dir: 1 | -1; seg: number; base: number },
		/** Down in the rooms under deck `on`, and which level of them (1 the top). */
		cellar: false,
		deep: 1,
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
	const stretch = (made: THREE.Line, from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }) => {
		const ends = made.geometry.getAttribute("position") as THREE.BufferAttribute;
		ends.setXYZ(0, from.x, from.y, from.z);
		ends.setXYZ(1, to.x, to.y, to.z);
		ends.needsUpdate = true;
		made.geometry.computeBoundingSphere();
	};
	/** From a hauled platform to the berth it would take. */
	const aimLine = line();
	(aimLine.material as THREE.LineBasicMaterial).color.set(0xffd27a);
	let settlers = save?.settlers ?? 1;
	/** Campfires ashore, in the world's metres: each burns until a time on the world's clock. */
	const fires: { wx: number; wz: number; until: number; mesh: THREE.Object3D; lit: boolean }[] = [];
	/** The wreck's crates already brought up. */
	const lifted_ = new Set<number>(save?.crates ?? []);
	/** The town's research. */
	const research = { done: new Set<string>(save?.research?.done ?? []), doing: save?.research?.doing ? { id: save.research.doing[0], left: save.research.doing[1] } : (null as null | { id: string; left: number }) };
	const studied = (id: keyof typeof RESEARCH_GIVES) => research.done.has(id);
	const taxRest = () => (studied("clerks") ? RESEARCH_GIVES.clerks : TAX_REST);
	let lent = save?.lent ?? -1;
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
	const STEADY: Record<VesselId, number> = { tug: 3.4, dinghy: 1.6, skiff: 1.7, speedboat: 2.1, jetski: 1.5, sub: 2.6, plane: 1.9 };
	/** Over she goes: the boat rolls hull-up and whoever is aboard goes in beside it. E beside it rights it again, and it
	 * rights itself after a while. Nothing is lost by it, and in Creative as in anything else nobody is hurt. */
	const capsize = (tug: (typeof tugs)[number]) => {
		if (tug.upset !== undefined) return;
		tug.upset = time;
		tipping = 0;
		ui.news("Capsized: swim to her and E rights her", "bad");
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
			if (raft.state(at.deck) !== "moored") return null;
			const c = raft.spot(at.deck);
			const [x, z] = [c.x + at.dx, c.z + at.dz];
			return { x, y: raft.deckLift(x, z) + FREEBOARD + at.y + (at.dock ? DOCK_DECK : 0), z, yaw: chest.yaw };
		}
		const tug = tugs[0];
		if (!tug || tug.upset !== undefined || Math.abs(tug.roll ?? 0) > 0.3) return null;
		const [c, s] = [Math.cos(tug.heading), Math.sin(tug.heading)];
		const [x, z] = [tug.x + c * at.ahead - s * at.side, tug.z + s * at.ahead + c * at.side];
		// The height of the boat's floor where chests are lashed, in its model's units (each is drawn at its `scaleOf`).
		const deck = scaleOf(me.vessel) * { tug: TUG_DECK, dinghy: 0.02, skiff: 0.02, speedboat: 0.08, jetski: 0.1, sub: 0.6, plane: 0.12 }[me.vessel];
		// Where the boat's floor is drawn at that point: the swell under her middle (as much of it as a sub rides) and her
		// tilt across to it, as her shader lifts her, and any height she is flying at off a crest.
		const surface = raft.heightAt(tug.x, tug.z, 1);
		const tilt = raft.slopeAt(tug.x, tug.z, 1);
		const share = me.vessel === "sub" ? subRide(tug.depth ?? 0, calm) : 1;
		const lift = share * (surface + tilt.x * (x - tug.x) + tilt.z * (z - tug.z));
		const flying = (tug.depth ?? 0) > 0.02 ? 0 : Math.max(0, (tug.y ?? surface) - surface);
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
		if (me.wet || me.move || me.stair) return null;
		if (me.aboard >= 0) {
			const onBoat = chests.filter((c) => c.at.on === "boat").length;
			if (onBoat >= CHESTS_PER_BOAT || me.vessel === "sub") return null;
			// Lashed on the afterdeck, amidships, forward of the console, behind the seats or on a float, in model units.
			const [aft, beam] = ({ tug: [-0.72, 0.2], dinghy: [-0.12, 0.1], skiff: [0.26, 0.1], speedboat: [-0.5, 0.11], jetski: [-0.34, 0.05], sub: [0, 0], plane: [0.05, 0.34] } as const)[me.vessel];
			return { on: "boat", ahead: scaleOf(me.vessel) * aft, side: scaleOf(me.vessel) * beam * (onBoat ? 1 : -1) };
		}
		const yaw = follow.yaw();
		let [x, z] = [me.x - Math.cos(yaw) * 0.2, me.z - Math.sin(yaw) * 0.2];
		// Facing off the edge of a jetty or a shore, it goes down at their feet instead.
		if (me.ashore && ground(x, z) === null) [x, z] = [me.x, me.z];
		if (me.ashore) return ground(x, z) !== null ? { on: "land", x: x + adrift.x, z: z + adrift.z } : null;
		const deck = me.level ? me.on : raft.nearestDeck(x, z).i;
		if (deck < 0 || raft.nearestDeck(x, z).d > 0.9) return null;
		const c = raft.spot(deck);
		return { on: "deck", deck, dx: x - c.x, dz: z - c.z, y: me.y, dock: !me.level && uses.get(deck) === "dock" };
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
	let seamsStale = true;
	let yawWas = 0;
	/** A clock the tests can run ahead of the frame's. */
	const ticking = createClock(OPENS);
	let nextCall = 35;
	/** A friend's call is on the card: nothing else may take it. */
	let calling = false;
	const guests: { mesh: Body; until: number }[] = [];
	const addTug = () => {
		tugs.push({ x: 0, z: 0, heading: 0, speed: 0, turn: 0, kx: 0, kz: 0, placed: false, job: -1, sent: false, boat: createBoat(scene, "tug"), line: line(), way: null, called: null });
	};
	for (let n = 0; n < (save?.tugs ?? 1); n++) addTug();

	const spec = specOf;
	/** The fleet the town keeps: the player's own tug, a yard tug of its own from Outpost on, and one for each Port level. */
	const crew = () => {
		while (tugs.length < Math.max(weight("port"), tier >= opensAt("yardTug") ? 2 : 1)) addTug();
	};
	const price = (b: BuildSpec) => Math.round(b.cost * mode.prices);
	/** Credits a shift the decks cost to keep afloat (tiers.ts): what makes growing a choice. */
	const upkeep = () => (mode.creative ? 0 : Math.round(upkeepOf(raft.moored(), tier) * mode.prices * 10) / 10);
	const count = (id: Use) => [...uses.values()].filter((u) => u === id).length;
	/** Factories build platforms cheaper and faster. */
	const works = () => Math.min(5, weight("factory"));
	const platformCost = (kind: PlatformId) => (mode.creative ? 0 : Math.round((PLATFORMS.find((k) => k.id === kind)?.cost ?? 0) * mode.prices * (1 - 0.1 * works()) * (studied("bulk") ? RESEARCH_GIVES.bulk : 1)));
	/** A jammed harbour slows the yard as it slows the ports. */
	const buildTime = () => (BUILD_TIME / (1 + 0.5 * works())) * (1 + (harbour().jam - 1) * (studied("pilots") ? RESEARCH_GIVES.pilots : 1)) * (studied("yard") ? RESEARCH_GIVES.yard : 1);

	const sow = (i: number, growth: number) => {
		crops.set(i, { growth, watered: -10, rung: growth >= 1 });
		grow.setX(i, growth);
		grow.needsUpdate = true;
	};
	const level = (i: number) => levels.get(i) ?? 1;
	const worth = (i: number) => LEVEL_WORTH[level(i) - 1] ?? 1;
	const holds = (i: number) => (HOUSE_HOLDS[level(i) - 1] ?? 5) + Math.floor(hash(i, 2) * 2);
	/** Every deck of a kind, counted by level: two level-2 parks are worth four. */
	const weight = (id: Use) => [...uses].reduce((sum, [i, use]) => sum + (use === id ? level(i) : 0), 0);
	/** Each park's worth, multiplied by how many parks it is joined to; and the decks that front a street. */
	const parkBoost = new Map<number, number>();
	const onStreet = new Set<number>();
	const neighbourhoods = () => {
		parkBoost.clear();
		onStreet.clear();
		const seen = new Set<number>();
		for (const [i, use] of uses) {
			if (raft.state(i) !== "moored") continue;
			if (use === "street") for (const j of raft.around(i)) onStreet.add(j);
			if (use !== "grass" || seen.has(i)) continue;
			// Parks that touch are one park: every one in it is worth more for each of the others.
			const patch = [i];
			seen.add(i);
			for (const k of patch) {
				for (const j of raft.around(k)) {
					if (uses.get(j) === "grass" && !seen.has(j)) {
						seen.add(j);
						patch.push(j);
					}
				}
			}
			for (const k of patch) parkBoost.set(k, Math.min(3, 1 + 0.25 * (patch.length - 1)));
		}
	};
	/** Lays or lifts what joins deck `i` to each neighbour. */
	const relink = (i: number) => {
		if (isUpper(i)) return;
		const a = uses.get(i) ?? "bare";
		for (const j of hull.around(i)) {
			const b = uses.get(j) ?? "bare";
			const built = (use: Use) => use !== "bare" && use !== "grass" && use !== "street";
			// A street is a causeway: road to the next street, a path onto anything else it touches.
			void built;
			const kind = a === "grass" && b === "grass" ? "lawn" : a === "street" && b === "street" ? "road" : a === "street" || b === "street" ? "path" : null;
			models.link(`${Math.min(i, j)}-${Math.max(i, j)}`, kind, raft.spot(i), raft.spot(j));
		}
		// The deck and each of its neighbours are dressed for what now lies across their edges: rails to water, plates to decks, gates to streets.
		for (const k of [i, ...hull.around(i)]) dressUp(k);
	};
	/** What lies across each of deck `k`'s edges, for dressing it: open water, a street, a park or another deck. */
	const sidesOf = (k: number) =>
		raft.beside(k).map((j) => {
			const use = j < 0 ? null : (uses.get(j) ?? "bare");
			return use === null ? "water" : use === "street" ? "street" : use === "grass" ? "park" : "deck";
		});
	/** Whether what is built lies at a point at the height of the decks' planks, to be walked across their rims (set once the builder is made). */
	let laidAt: ((x: number, z: number) => boolean) | null = null;
	/**
	 * Where a gangway of built parts crosses each edge of deck `k` that is railed against open water: the stretches of
	 * that rail it lies across, along it as the rail is drawn. A street's and a dock's edges are left as they are.
	 */
	const gangways = (k: number, sides: readonly string[]): Gap[][] => {
		const use = uses.get(k) ?? "bare";
		const laid = laidAt;
		if (!laid || use === "street" || use === "dock") return sides.map(() => []);
		const c = raft.spot(k);
		const STEP = 0.01;
		return sides.map((side, n) => {
			if (side !== "water") return [];
			const a = (n * Math.PI) / 3;
			const runs: [number, number][] = [];
			for (let s = -RAIL_HALF; s <= RAIL_HALF + 1e-9; s += STEP) {
				if (!laid(c.x + RAIL_OUT * Math.cos(a) + s * Math.sin(a), c.z + RAIL_OUT * Math.sin(a) - s * Math.cos(a))) continue;
				const last = runs[runs.length - 1];
				if (last && s - last[1] < STEP * 1.5) last[1] = s;
				else runs.push([s, s]);
			}
			// Open a post's breadth past the planks either side.
			return runs.map(([from, to]): Gap => [Math.max(-RAIL_HALF, from - 0.012), Math.min(RAIL_HALF, to + 0.012)]);
		});
	};
	/** The gaps in a deck's rails as one string, empty if there are none; and what each deck's were when it was last dressed. */
	const gapsSaid = (gaps: readonly (readonly Gap[])[]) => (gaps.some((one) => one.length) ? gaps.map((one) => one.map(([a, b]) => `${a.toFixed(2)}:${b.toFixed(2)}`).join(",")).join("/") : "");
	const railGaps = new Map<number, string>();
	const dressUp = (k: number) => {
		if (isUpper(k) || raft.state(k) !== "moored") return;
		const sides = sidesOf(k);
		// The rail opens where a gangway of built parts is laid across it.
		const gaps = gangways(k, sides);
		railGaps.set(k, gapsSaid(gaps));
		// A deck with rooms hung under it has nothing hanging from its bottom: they would hang through the rooms.
		models.dress(k, raft.spot(k), uses.get(k) ?? "bare", sides, gaps, !lowers.has(k));
		// One boarding ladder to a deck with open water beside it, on the edge that looks most away from the town, and not where a gangway comes aboard. A dock is climbed straight onto; a causeway has no room for one.
		const use = uses.get(k) ?? "bare";
		const [c, b] = [raft.spot(k), raft.bounds()];
		const open = sides.map((side, n) => ({ n, out: side === "water" && !gaps[n]?.length ? (c.x - b.x) * Math.cos((n * Math.PI) / 3) + (c.z - b.z) * Math.sin((n * Math.PI) / 3) : Number.NEGATIVE_INFINITY })).sort((p, q) => q.out - p.out)[0];
		if (open && Number.isFinite(open.out) && use !== "dock" && use !== "street") ladderOf.set(k, open.n);
		else ladderOf.delete(k);
		laddersStale = true;
	};
	const greenery = () => [...uses].reduce((sum, [i, use]) => sum + (use === "grass" ? level(i) * (parkBoost.get(i) ?? 1) : 0), 0);

	/** The moored decks as a graph, and what each gets from where it stands. Worked out once after every change. */
	const areas = () => {
		if (!areasStale) return areaMap;
		areasStale = false;
		nodeList = raft
			.list()
			.filter((i) => raft.state(i) === "moored")
			.map((i) => ({ i, use: uses.get(i) ?? "bare", level: level(i), ...raft.spot(i), around: raft.around(i) }));
		// What the town has drifted away from serves it no longer.
		const b0 = raft.bounds();
		serving = sunk.filter((b) => tied(b) || Math.hypot(b.x - b0.x, b.z - b0.z) <= b0.radius + SEABED_REACH);
		areaMap = areasOf(nodeList, serving);
		// The seabed: reefs and kelp that mining or a rig has spoiled count for nothing, or for half.
		bed.reefs = bed.kelp = bed.fouled = 0;
		for (const b of serving) {
			const foul = spoiled(b, nodeList, serving);
			if (foul) bed.fouled++;
			if ((b.kind === "habitat" || b.kind === "coral") && !foul) bed.reefs++;
			if (b.kind === "kelp") bed.kelp += (0.5 + fishHere(b.x, b.z)) * (foul ? 0.5 : 1);
		}
		return areaMap;
	};
	/** The harbour: berths at ports and at docks still on open water, against the traffic. */
	const harbour = () => {
		const around = areas();
		let [ports, docks, shut] = [0, 0, 0];
		for (const n of nodeList) {
			if (n.use === "port") ports += worthOf(n.level);
			if (n.use === "dock") {
				if (around.get(n.i)?.open) docks++;
				else shut++;
			}
		}
		const cargo = flow.oreCould + flow.goodsCould;
		return { ...harbourOf(ports, docks, residents, cargo), ports, docks, shut, cargo };
	};
	/** What a pen or a mine holds before it must be collected. */
	const holdOf = (i: number) => (uses.get(i) === "fish" ? FISH_HOLD : uses.get(i) === "mine" ? MINE_HOLD : 0) * worth(i);
	const flag = (i: number) => {
		const on = holdOf(i) > 0 && (stock.get(i) ?? 0) >= FLAG_AT * holdOf(i) && raft.state(i) === "moored";
		if (on === flagged.has(i)) return;
		if (on) {
			flagged.add(i);
			structures.raise(FLAG - i, raft.spot(i), FLAG_PRISM, time);
		} else {
			flagged.delete(i);
			structures.clear(FLAG - i);
		}
	};
	const pile = (i: number, made: number) => {
		if (made <= 0 || holdOf(i) <= 0) return;
		stock.set(i, Math.min(holdOf(i), (stock.get(i) ?? 0) + made));
		flag(i);
	};

	const census = () => {
		residents = 0;
		jobs = 0;
		areasStale = true;
		neighbourhoods();
		// Every port, by level, keeps a tug.
		crew();
		for (const i of raft.list()) {
			if (raft.state(i) !== "moored") continue;
			const use = uses.get(i) ?? "bare";
			if (use === "house") residents += holds(i);
			jobs += (spec(use)?.jobs ?? 0) * level(i);
		}
		// Bunks built by hand, and the bunk rooms under the decks, house residents as houses do.
		residents += builtNow().beds;
		// A colonist's town holds only who has come: the houses and the bunks are room, not people.
		settlers = Math.max(1, Math.min(settlers, Math.max(1, residents)));
		residents = Math.min(residents, settlers);
	};
	const fishLeft = () => hanging.reduce((m, e) => m * (e.fish ?? 1), 1);
	/** The decks the last count of the town was made from, in step with its `decks`. */
	let counted: number[] = [];
	/** The town as the economy sees it, just now. */
	const townNow = (): Town => {
		const decks: Deck[] = [];
		counted = [];
		let room = 0;
		const around = areas();
		for (const [i, use] of uses) {
			if (raft.state(i) !== "moored") continue;
			if (use === "house") room += holds(i);
			counted.push(i);
			const area = around.get(i);
			decks.push({ use, level: level(i), holds: use === "house" ? holds(i) : 0, street: onStreet.has(i), near: area?.near ?? 1, grid: area?.grid ?? true, room: use === "mine" ? Math.max(0, holdOf(i) - (stock.get(i) ?? 0)) : 0 });
		}
		// A colonist's houses are only as full as the people who have come.
		const full = room ? Math.min(1, residents / room) : 1;
		for (const deck of decks) deck.holds *= full;
		return {
			decks,
			residents,
			fish: map.fish * fishLeft() * habitatLift(reefs()),
			mine: map.mine,
			crops: map.crops,
			sun: sunOf(climate, weather === "Storm"),
			wind: WIND[weather],
			daylight: daylightOf(cycle),
			kelp: bed.kelp,
			rigs: sunken("rig").length,
			rigOre: sunken("rig").reduce((sum, b) => sum + 0.5 + oreHere(b.x, b.z), 0),
			powerIn: lanes.powerIn,
			foodIn: lanes.foodIn,
			foodOut: lanes.foodOut,
			kit: builtNow(),
			ore,
			goods,
			// Vane Deepwater, once a partner, carries a tenth of everything for good.
			exports: hanging.reduce((m, e) => m * (e.exports ?? 1), 1) * (1 + LIGHTHOUSE_LIFT * Math.min(LIGHTHOUSE_MOST, weight("lighthouse"))) * (story.choices.vane === "partner" ? 0.9 : 1),
			jam: harbour().jam,
			larder,
		};
	};
	/** This shift's power, food, ore and goods: refreshed every frame and on every payday. */
	let flow: Flow = flowOf({ decks: [], residents: 0, fish: 1, mine: 1, crops: 1, sun: 1, wind: 1, kelp: 0, rigs: 0, rigOre: 0, ore: 0, goods: 0, exports: 1 });
	const at = (i: number) => raft.screen(i, size.width, size.height);
	const sight = new THREE.Raycaster();
	/** The pontoon under a point on screen. Up close, as a colonist is, the deck underfoot fills the view and has no outline to hit: there the ray is followed down to deck level instead. */
	const pickAt = (x: number, y: number, under = false) => {
		sight.setFromCamera(new THREE.Vector2((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), scene.camera);
		const { origin, direction } = sight.ray;
		// An upper deck is where the ray meets its planks: what shows of the deck below it, round its edge, is still that deck's.
		// `under` reaches the lower deck straight through the upper one.
		// From under the water, hanging another room or taking one away, the floor of a deck's rooms is what a tap lands on.
		if (below && (tool === "lower" || tool === "clear") && lowers.size && Math.abs(direction.y) > 1e-4) {
			for (const j of lowers.keys()) {
				const c = spotOf(j);
				const t = (bare.heightAt(c.x, c.z, bare.deckChop()) + FREEBOARD + seaFloor(seaLevels(j)) - origin.y) / direction.y;
				if (t > 0 && inHex(origin.x + direction.x * t - c.x, origin.z + direction.z * t - c.z, 0.9)) return j;
			}
		}
		if (!under && uppers.size && Math.abs(direction.y) > 1e-4) {
			let best = -1;
			let nearest = Infinity;
			for (const j of uppers.keys()) {
				if (stateOf(j) !== "moored") continue;
				const c = spotOf(j);
				for (let n = storeys(j); n >= firstOf(j); n--) {
					const t = (hull.heightAt(c.x, c.z, hull.deckChop()) + FREEBOARD + UPPER_HEIGHT * n - origin.y) / direction.y;
					if (t <= 0 || t >= nearest || !inHex(origin.x + direction.x * t - c.x, origin.z + direction.z * t - c.z, 0.955)) continue;
					best = up(j, n);
					nearest = t;
				}
			}
			if (best >= 0) return best;
		}
		const i = hull.pick(x, y, size.width, size.height);
		if (i >= 0) return i;
		if (Math.abs(direction.y) < 0.01) return -1;
		const t = (FREEBOARD - origin.y) / direction.y;
		if (t <= 0) return -1;
		const deck = raft.nearestDeck(origin.x + direction.x * t, origin.z + direction.z * t);
		return deck.d < 0.98 ? deck.i : -1;
	};
	/** Whether a point, measured from a deck's middle, is on a hexagon of that reach whose flat edges face 0°, 60° and so on. */
	const inHex = (x: number, z: number, reach: number) => [0, 1, 2].every((n) => Math.abs(x * Math.cos((n * Math.PI) / 3) + z * Math.sin((n * Math.PI) / 3)) <= reach * 0.866);
	/** Whether a build at a level can stand on deck `i`: on an upper deck only what is listed, clear of the stair's well; under one only what is low enough, clear of the stair. "" if it can, or why not. */
	const refused = (i: number, use: Use, to = 1): string => {
		if (use === "bare" || !uppers.has(lower(i))) return "";
		const free = edgeWith(i, use, to) >= 0;
		if (isUpper(i) && !UPPER_BUILDS.includes(use)) return "Not on an upper deck";
		// With a deck over it, whatever deck of the stack it is, a build has only the room between them.
		const tall = extentOf(use, to).height;
		if (storeyOf(i) < storeys(lower(i)) && tall > UPPER_CLEAR) return `Too tall under an upper deck: ${shown(tall)} m, room for ${shown(UPPER_CLEAR)}`;
		return free ? "" : "It would block the stair on every edge";
	};
	/** The edge the stair can take with `use` at a level on deck `i`, one of a pair of levels: where it is if that stays clear, else another both levels leave clear; -1 if there is none. */
	const edgeWith = (i: number, use: Use, to: number) => {
		const j = lower(i);
		const now = uppers.get(j) ?? 0;
		// The stair runs up the same edge of every deck in the stack: all of them must leave it clear.
		const others = Array.from({ length: storeys(j) + 1 }, (_, n) => up(j, n)).filter((deck) => deck !== i && (isUpper(deck) ? has(j, storeyOf(deck)) : !air.has(j)));
		const fits = (deck: number, what: Use, at: number, edge: number) => what === "bare" || (extentOf(what, at).clear[(edge + turnOf(what, deck)) % 6] ?? false);
		const ok = (edge: number) => fits(i, use, to, edge) && others.every((other) => fits(other, uses.get(other) ?? "bare", level(other), edge));
		return ok(now) ? now : ([0, 1, 2, 3, 4, 5].find(ok) ?? -1);
	};
	/** Moves a stair to the edge a new build leaves it, if it has to move. */
	const turnStair = (i: number, use: Use, to = 1) => {
		const j = lower(i);
		const edge = edgeWith(i, use, to);
		if (!uppers.has(j) || edge < 0 || edge === uppers.get(j)) return;
		uppers.set(j, edge);
		drawStack(j, true);
		if (me.on === j) Object.assign(me, { level: 0, y: 0, stair: null, on: -1 });
	};

	/** Fits pontoon `i` out as `use` at a level: its deck, what stands on it, its crop, who lives or works there. */
	const fit = (i: number, use: Use, instant = false, growth = 0, to = 1) => {
		models.clear(i);
		crops.delete(i);
		owed.delete(i);
		areasStale = true;
		// What was waiting to be collected goes with the build, unless it is only changing level.
		if (uses.has(i) && uses.get(i) !== use) stock.delete(i);
		if (flagged.delete(i)) structures.clear(FLAG - i);
		uses.set(i, use);
		if (use === "bare" || to === 1) levels.delete(i);
		else levels.set(i, to);
		if (isUpper(i)) {
			// An upper deck is planks on columns: it has no hull, no deck pattern and no crop of its own.
			if (use !== "bare") models.put(i, raft.spot(i), use, to, time, instant, heightOf(i));
		} else {
			grow.setX(i, -1);
			grow.needsUpdate = true;
			raft.setKind(i, use === "farm" || use === "grass" ? KIND.garden : use === "comms" ? KIND.hatch : KIND.plain);
			structures.deck(i, use === "fish" ? DECK.pool : use === "mine" ? DECK.ore : use === "port" ? DECK.quay : use === "drones" ? DECK.pad : DECK.lab);
			// The lab's own block never shows: every house is one of the game's.
			raft.showBuilding(i, false);
			// A street rides on a small float of its own; a dock is all pier, with no float drawn under it.
			raft.setGirth(i, use === "street" ? 0.42 : use === "dock" ? 0 : 0.955);
			if (use !== "bare") models.put(i, raft.spot(i), use, to, time, instant);
		}
		if (use === "farm") sow(i, growth);
		if (raft.state(i) === "moored") relink(i);

		if (use === "house") {
			if (!homes.has(i)) homes.set(i, { mood: 0.72, sad: 0, cried: time });
		} else {
			homes.delete(i);
		}
		if (spec(use)?.jobs) {
			// The household with the fewest businesses takes a new one on.
			if (!instant && !(owners.has(i) && homes.has(owners.get(i) ?? -1))) {
				let best = -1;
				let fewest = Infinity;
				for (const house of homes.keys()) {
					const n = [...owners.values()].filter((h) => h === house).length;
					if (n < fewest) {
						fewest = n;
						best = house;
					}
				}
				if (best >= 0) owners.set(i, best);
			}
		} else {
			owners.delete(i);
		}
	};

	/** Every base's platforms, and everything built: on the decks, on the seabed, and the domes under the water. */
	const platformsAll = () => raft.moored() + others().reduce((sum, { base }) => sum + (base.summary?.platforms ?? 2), 0);
	const buildsHere = () => [...uses].filter(([i, use]) => use !== "bare" && raft.state(i) === "moored").length + sunk.length + domes.size;
	const buildsAll = () => buildsHere() + others().reduce((sum, { base }) => sum + (base.summary?.builds ?? 0), 0);
	/** What the tiers count of the town (tiers.ts). */
	const tierView = (): TierView => ({
		residents: everyone(),
		platforms: platformsAll(),
		builds: buildsAll(),
		renown: renown.total(),
		food: { made: flow.foodMade, needed: flow.foodEaten },
		power: { made: flow.powerMade, needed: flow.powerUsed },
		water: { made: flow.waterMade, needed: flow.waterDrunk },
	});
	/** Something of a kind built: the first of each kind is marked with Renown. */
	const raised = (kind: string) => {
		if (builtOnce.has(kind)) return;
		builtOnce.add(kind);
		renown.gain(RENOWN.build, `First ${titleOf(kind)}`);
		dirty = true;
	};
	/** Residents and platforms past a mark, each paid once in Renown. A town counted for the first time is taken as it stands. */
	const growth = () => {
		const [people, decks] = [marksPassed("residents", everyone()), marksPassed("platforms", platformsAll())];
		if (marks.residents < 0 || marks.platforms < 0) return void Object.assign(marks, { residents: people, platforms: decks });
		if (people > marks.residents) {
			renown.gain(RENOWN.residents * (people - marks.residents), `${everyone()} residents`);
			marks.residents = people;
		}
		if (decks > marks.platforms) {
			renown.gain(RENOWN.platforms * (decks - marks.platforms), `${platformsAll()} platforms`);
			marks.platforms = decks;
		}
	};
	/** When a tier reached was last said across the view: for as long as its name stands no card is handed over it. */
	let tierSaidAt = -99;
	const TIER_SAYING = 7;
	const tierSaying = () => time - tierSaidAt < TIER_SAYING;
	/** The base climbs when it meets everything the next tier takes. There is no last tier. */
	const settle = () => {
		flow = flowOf(townNow());
		growth();
		const before = tier;
		tier = tierAfter(tier, tierView());
		if (tier === before) return;
		// The sea leaves a new Outpost alone for a day: the first wave comes no sooner.
		if (before < 1) nextDisaster = Math.max(nextDisaster, time + DAY_SECONDS);
		// A tier is a moment: its sound, its name across the view, what it opens, and what it adds to the body and the Renown.
		for (let n = before + 1; n <= tier; n++) {
			body.lives += bodyAt(n).life - bodyAt(n - 1).life;
			renown.gain(RENOWN.tier * n, tierName(n));
		}
		crew();
		audio.levelUp();
		audio.rise();
		const opens = mode.creative ? [] : openedBy(tier).map(titleOf);
		// The name across the view says it; where there is none to show it, the news line does.
		tierSaidAt = time;
		if (ui.tier) ui.tier({ tier, name: tierName(tier), opens });
		else ui.news(tierLine(tier, mode.creative ? () => "" : titleOf), "good");
		dirty = true;
	};

	/** Upper decks: the deck each stands over, and the edge its stair is on. */
	const uppers = new Map<number, number>(save?.uppers ?? []);
	/** How many decks stand over each deck that has any: one where nothing more is said. */
	const tops = new Map<number, number>(save?.storeys ?? []);
	const storeys = (j: number) => (uppers.has(j) ? Math.max(1, Math.min(MOST_STOREYS, tops.get(j) ?? 1)) : 0);
	/**
	 * Decks built out sideways, over open water: each stands over a cell of the raft's grid with nothing on the water
	 * under it, and has a number of its own in place of a pontoon's. `firsts` is the lowest deck there is over a cell:
	 * 1 over a deck on the water, the height it was built out at over open water.
	 */
	const air = new Map<number, { q: number; r: number }>((save?.air ?? []).map(([v, q, r]) => [v, { q, r }]));
	const firsts = new Map<number, number>(save?.firsts ?? []);
	/** Decks on the water with rooms hung under them, a level at a time from the top: what each level is fitted out as. */
	const FITS = SEA_FITS.map((f) => f.id);
	const lowers = new Map<number, SeaFit[]>([
		...(save?.lowers ?? []).map((j) => [j, ["lounge"]] as [number, SeaFit[]]),
		...(save?.sea ?? []).map(([j, fits]) => [j, fits.filter((f): f is SeaFit => FITS.includes(f as SeaFit)).slice(0, SEA_ROOM.levels)] as [number, SeaFit[]]),
	].filter(([, fits]) => fits.length > 0));
	/** How many levels of rooms hang under deck `j`. */
	const seaLevels = (j: number) => lowers.get(j)?.length ?? 0;
	/** How far under a deck's planks the floor of its rooms' level `n` (1 the top) is. */
	const seaFloor = (n: number) => SEA_ROOM.top - n * SEA_ROOM.height;
	/** Glass domes under the water, out over open water beside the town, by cell: the level their floor is at and what they are fitted out as. */
	const domes = new Map<string, { q: number; r: number; level: number; fit: SeaFit }>(
		(save?.domes ?? []).filter(([, , level, fit]) => level >= 1 && level <= SEA_ROOM.levels && FITS.includes(fit as SeaFit)).map(([q, r, level, fit]) => [`${q},${r}`, { q, r, level, fit: fit as SeaFit }]),
	);
	/** Rooms are filed by the deck they hang under; a dome by a number of its own from here, made from its cell. */
	const DOME_IDS = 8_000_000;
	const domeId = (q: number, r: number) => DOME_IDS + (q + 2000) * 4000 + (r + 2000);
	const domeOf = (id: number) => (id < DOME_IDS ? undefined : domes.get(`${Math.floor((id - DOME_IDS) / 4000) - 2000},${((id - DOME_IDS) % 4000) - 2000}`));
	/** Whether the room filed as `id` has a level `n` (1 the top). */
	const roomHas = (id: number, n: number) => (id >= DOME_IDS ? domeOf(id)?.level === n : seaLevels(id) >= n);
	/** What the room filed as `id` is fitted out as at level `n`. */
	const fitOf = (id: number, n: number): SeaFit => (id >= DOME_IDS ? domeOf(id)?.fit : lowers.get(id)?.[n - 1]) ?? "lounge";
	const firstOf = (j: number) => firsts.get(j) ?? 1;
	/** Whether there is a deck at storey `n` (1 and up) of the stack over `j`. */
	const has = (j: number, n: number) => uppers.has(j) && n >= firstOf(j) && n <= storeys(j);
	const spotOf = (j: number) => {
		const cell = air.get(j);
		return cell ? bare.slot(cell.q, cell.r) : bare.spot(j);
	};
	const stateOf = (j: number) => (air.has(j) ? ("moored" as const) : bare.state(j));
	/** Which cell lies across each edge: edge n faces n × 60° from +x toward +z. */
	const EDGE_CELLS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const;
	/** What stands in the cell across each of the six edges of `j`'s: a moored deck, a deck in the air, or -1. */
	const besideOf = (j: number) => {
		const cell = air.get(j) ?? bare.cell(j);
		if (!cell) return [-1, -1, -1, -1, -1, -1];
		return EDGE_CELLS.map(([dq, dr]) => {
			const [q, r] = [cell.q + dq, cell.r + dr];
			const moored = bare.at(q, r);
			if (moored >= 0) return moored;
			for (const [v, at] of air) if (at.q === q && at.r === r) return v;
			return -1;
		});
	};
	/** Which edges of level `n` (1 the top) of the rooms under `j` join a room at the same level under the deck beside. */
	const seaJoins = (j: number, n: number) => {
		const c = bare.cell(j);
		return c ? joinsAt(c.q, c.r, n) : [false, false, false, false, false, false];
	};
	/** Where the middle of the room filed as `id` is. */
	const roomSpot = (id: number) => {
		const d = domeOf(id);
		return d ? bare.slot(d.q, d.r) : spotOf(id);
	};
	/** The room at level `n` in a cell of the grid: the deck it hangs under, a dome, or -1. */
	const roomIn = (q: number, r: number, n: number) => {
		const j = bare.at(q, r);
		if (j >= 0) return seaLevels(j) >= n ? j : -1;
		const d = domes.get(`${q},${r}`);
		return d && d.level === n ? domeId(q, r) : -1;
	};
	/** Which edges of a cell join a room at level `n` in the cell across them. */
	const joinsAt = (q: number, r: number, n: number) => EDGE_CELLS.map(([dq, dr]) => roomIn(q + dq, r + dr, n) >= 0);
	/** Stands the dome in a cell as it is now (or takes it away), joined to whatever is beside it at its level, its wires down to the seabed. */
	const drawDome = (key: string) => {
		const d = domes.get(key);
		if (!d) return models.dome(key, null);
		const at = bare.slot(d.q, d.r);
		models.dome(key, at, d.level, joinsAt(d.q, d.r, d.level), d.fit, Math.max(0, seaFloor(d.level) - floorAt(at.x + adrift.x, at.z + adrift.z)));
	};
	/** Draws again the rooms in a cell and in every cell beside it: the tunnels between them come and go with them. */
	const drawNear = (q: number, r: number) => {
		for (const [dq, dr] of [[0, 0], ...EDGE_CELLS]) {
			const j = bare.at(q + dq, r + dr);
			if (j >= 0 && (lowers.has(j) || (dq === 0 && dr === 0))) drawSea(j);
			if (domes.has(`${q + dq},${r + dr}`)) drawDome(`${q + dq},${r + dr}`);
		}
	};
	/** Draws the rooms under deck `j`, each level joined to the rooms beside it at that level; and its hull without the weed and chain that would hang through them. */
	const drawSea = (j: number) => {
		models.lower(j, lowers.has(j) && stateOf(j) === "moored" ? spotOf(j) : null, (lowers.get(j) ?? []).map((fit, n) => ({ joins: seaJoins(j, n + 1), fit })));
		if (uses.has(j)) dressUp(j);
	};
	/** The edges of deck `n` of `j`'s stack with a deck at the same height across them, as bits for the deck's model (whose edge 0 is the stair's). */
	const openEdges = (j: number, n: number) => {
		const edge = uppers.get(j) ?? 0;
		return besideOf(j).reduce((bits, k, e) => (k >= 0 && has(k, n) ? bits | (1 << ((e - edge + 6) % 6)) : bits), 0);
	};
	/** Draws every deck of a stack: each on the one below, its stair on the stack's edge. */
	const drawStack = (j: number, instant: boolean, from = firstOf(j)) => {
		for (let n = Math.max(from, firstOf(j)); n <= storeys(j); n++) models.upper(up(j, n - 1), spotOf(j), uppers.get(j) ?? 0, time, instant, UPPER_HEIGHT * (n - 1), openEdges(j, n), air.has(j) && n === firstOf(j));
	};
	/** A stack and those beside it, drawn again: a deck gone up or come down changes which rails its neighbours wear. */
	const drawRound = (j: number) => {
		for (const k of besideOf(j)) if (k >= 0 && uppers.has(k)) drawStack(k, true);
	};
	const bare = createRaft(scene, {
		calm: () => calm,
		gardens: 0,
		origin: site,
		restore: save?.berths,
		onDock: (i) => {
			// It seats against its neighbours: a knock, the couplings going home, and the water thrown out of the seam.
			const seat = spotOf(i);
			audio.seat({ x: seat.x, y: FREEBOARD, z: seat.z });
			scene.ripple(seat.x, seat.z, 1.5);
			seamsStale = true;
			if (raft.hasBuilding(i)) setTimeout(() => audio.rise({ x: seat.x, y: FREEBOARD, z: seat.z }), 380);
		},
		onMoored: (i) => {
			for (const tug of tugs) if (tug.job === i) tug.job = -1;
			const kind = orders.get(i)?.kind ?? "flotation";
			const then = orders.get(i)?.then;
			orders.delete(i);
			const before = residents;
			fit(i, kind === "flotation" ? (then ?? "bare") : kind);
			if (then) raised(then);
			mark();
			showAreas();
			census();
			if (residents > before) {
				const p = at(i);
				ui.float(`+${residents - before}`, p.x, p.y - 8, "good");
				ui.bump("residents");
			}
			dirty = true;
			ui.did("moor");
			raised(kind);
			settle();
		},
	});
	const lifted = new THREE.Vector3();
	/** The raft with its upper decks: each is a deck like any other, filed under 100000 + the deck below, and the two are neighbours. */
	const hull = bare;
	let drawRoundAfter: number[] | null = null;
	const raft = {
		...hull,
		state: (i: number) => (isUpper(i) ? (has(lower(i), storeyOf(i)) ? stateOf(lower(i)) : undefined) : stateOf(i)),
		spot: (i: number) => spotOf(lower(i)),
		around: (i: number) =>
			isUpper(i)
				? [
						...(has(lower(i), storeyOf(i) - 1) || (storeyOf(i) === 1 && !air.has(lower(i))) ? [up(lower(i), storeyOf(i) - 1)] : []),
						...(has(lower(i), storeyOf(i) + 1) ? [up(lower(i), storeyOf(i) + 1)] : []),
						...besideOf(lower(i))
							.filter((j) => j >= 0 && has(j, storeyOf(i)))
							.map((j) => up(j, storeyOf(i))),
					]
				: [...hull.around(i), ...(uppers.has(i) ? [UP + i] : [])],
		list: () => [...hull.list(), ...[...uppers.keys()].flatMap((j) => Array.from({ length: storeys(j) - firstOf(j) + 1 }, (_, n) => up(j, firstOf(j) + n)))] as readonly number[],
		moored: () => hull.moored() + [...uppers.keys()].filter((j) => stateOf(j) === "moored").reduce((sum, j) => sum + storeys(j) - firstOf(j) + 1, 0),
		setKind: (i: number, kind: number) => (isUpper(i) ? undefined : hull.setKind(i, kind)),
		showBuilding: (i: number, on: boolean) => (isUpper(i) ? undefined : hull.showBuilding(i, on)),
		setGirth: (i: number, radius: number) => (isUpper(i) ? undefined : hull.setGirth(i, radius)),
		screen(i: number, width: number, height: number) {
			if (!isUpper(i)) return hull.screen(i, width, height);
			const c = spotOf(lower(i));
			lifted.set(c.x, hull.heightAt(c.x, c.z, hull.deckChop()) + FREEBOARD + heightOf(i), c.z).project(scene.camera);
			return { x: ((lifted.x + 1) / 2) * width, y: ((1 - lifted.y) / 2) * height };
		},
	};
	const follow = createFollow(scene.camera, hull.bounds(), keepStill);

	// A new base is its home quay and one bare deck.
	const OPENING: Use[] = ["port", "bare"];
	const savedUses = new Map(save?.uses ?? []);
	const savedCrops = new Map(save?.crops ?? []);
	for (const j of [...lowers.keys()]) if (stateOf(j) !== "moored") lowers.delete(j);
	for (const j of lowers.keys()) drawSea(j);
	for (const [key, d] of domes) {
		bare.close(d.q, d.r, true);
		drawDome(key);
	}
	for (const [j, edge] of uppers) {
		void edge;
		if (stateOf(j) === "moored") drawStack(j, true);
		else uppers.delete(j);
	}
	raft.list().forEach((i, n) => fit(i, savedUses.get(i) ?? (isUpper(i) ? "bare" : (OPENING[n] ?? "bare")), true, savedCrops.get(i) ?? 0.7, level(i)));
	const quay = raft.list()[0] ?? -1;
	// Every new base has one anchor down under its quay; a town from before drift has enough to hold what it had grown to.
	if (save?.drift === undefined && !sunk.some((b) => b.kind === "anchor")) {
		const piles = sunk.filter((b) => b.kind === "foundation").length;
		const short = Math.max(1, Math.ceil((hull.moored() - FOUNDATION_HOLDS * piles) / ANCHOR_HOLDS));
		for (const deck of hull.list().filter((i) => stateOf(i) === "moored" && !sunk.some((b) => b.deck === i)).slice(0, save ? short : 1)) {
			const spot = raft.spot(deck);
			sunk.push({ kind: "anchor", x: spot.x, z: spot.z, wx: spot.x + adrift.x, wz: spot.z + adrift.z, deck, held: 0, at: null });
		}
	}
	for (const b of sunk) stand(b);
	census();
	for (const i of [...stock.keys()]) {
		if (holdOf(i) > 0) flag(i);
		else stock.delete(i);
	}
	flow = flowOf(townNow());
	// Workplaces nobody runs yet go to the first household.
	const firstHome = homes.keys().next().value;
	if (firstHome !== undefined) for (const [i, use] of uses) if (spec(use)?.jobs && !owners.has(i)) owners.set(i, firstHome);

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
		const b = hull.bounds();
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
		const need = raft.moored();
		return { anchors, piles, hold, need, share: Math.min(1, hold / Math.max(1, need)) };
	};
	type Way = "Anchored" | "Dragging" | "Adrift" | "Aground" | "Pushed";
	const way = { vx: 0, vz: 0, state: "Anchored" as Way, since: -10, rated: -10, gone: 0, told: false };
	/** A tug's shove on the town, in metres a second. */
	const push = { x: 0, z: 0 };
	/** Which way the land lies from the town moved by `dx`, `dz`: the sum of the ways to each point round its edge that is on land or too near it, and how many there are. */
	const landward = (dx: number, dz: number) => {
		const b = hull.bounds();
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
	/** Slides the world under the town: the seabed, the land, the buoys and the other bases. */
	const slide = () => {
		seabed.shift(adrift.x, adrift.z);
		scenery.shift(adrift.x, adrift.z);
		buoys.shift(adrift.x, adrift.z, (n) => !siteTaken(n));
		outposts.shift(adrift.x, adrift.z);
		finds.shift(adrift.x, adrift.z);
		lurkers.shift(adrift.x, adrift.z);
		villages.shift(adrift.x, adrift.z);
		trash.shift(adrift.x, adrift.z);
		peerTowns.shift(adrift.x, adrift.z);
	};
	/** Rates the water under the town again, and says so when it has changed. */
	const rate = (quiet = false) => {
		const b = hull.bounds();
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
			if (way.told && time - way.since > 4) ui.news(state === "Anchored" ? "Anchored" : state === "Aground" ? "Aground: held by the shore" : state === "Dragging" ? `Dragging: hold ${h.hold} of ${h.need} platforms` : state === "Pushed" ? "The tug is pushing the town" : "Adrift", state === "Anchored" ? "good" : "bad");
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
				areasStale = true;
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
		areasStale = true;
		dirty = true;
	};
	/** Puts an anchor or a foundation under a deck. */
	const tie = (kind: SeabedId, deck: number) => {
		const spot = raft.spot(deck);
		const b = { kind, x: spot.x, z: spot.z, wx: spot.x + adrift.x, wz: spot.z + adrift.z, deck, held: 0, at: null };
		sunk.push(b);
		stand(b);
		areasStale = true;
		dirty = true;
	};

	// ── The other bases ──────────────────────────────────────────────────────────────────────────────────────────────
	const outposts = createOutposts(scene);
	const buoys = createSurvey(scene, host.sites);
	buoys.select(-1);
	const others = () => world.bases.map((base, n) => ({ base, n })).filter(({ n }) => n !== index);
	/** Where a base lies on the world's water. */
	const whereIs = (n: number) => {
		if (n === index) {
			const b = hull.bounds();
			return { x: b.x + adrift.x, z: b.z + adrift.z, radius: b.radius };
		}
		const base = world.bases[n];
		const [dx, dz] = base?.save?.drift ?? [0, 0];
		return { x: base?.summary?.x ?? (base?.at.x ?? 0) + dx, z: base?.summary?.z ?? (base?.at.z ?? 0) + dz, radius: base?.summary?.radius ?? 2.8 };
	};
	const siteTaken = (n: number) => {
		const site = host.sites[n];
		return !site || world.bases.some((base) => base.site === n || Math.hypot(base.at.x - site.x, base.at.z - site.z) < 12);
	};
	for (const { base, n } of others()) outposts.set(n, base);
	/** Everyone, in every base: what the ranks count. */
	const everyone = () => residents + others().reduce((sum, { base }) => sum + (base.summary?.residents ?? 0), 0);
	const connected = (a: number, b: number) => world.lanes.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
	/** What a base makes over what it needs each shift, before any lane: the live town for this one, the last measure for the rest. */
	const spare = (n: number) => {
		if (n === index) return { power: flow.powerMade - flow.powerBy.lanes - flow.powerUsed, food: flow.foodMade - flow.foodBy.larder - flow.foodBy.lanes - flow.foodEaten };
		const sum = world.bases[n]?.summary;
		return sum ? { power: sum.power.made - sum.power.used, food: sum.food.made - sum.food.eaten } : { power: 0, food: 0 };
	};
	/** Works out what each lane carries this shift: from the end with power or food to spare to the end that is short, up to what a lane carries. */
	const planLanes = () => {
		const left = world.bases.map((_, n) => spare(n));
		const got = world.bases.map(() => ({ power: 0, food: 0 }));
		const gave = world.bases.map(() => ({ power: 0, food: 0 }));
		for (const [a, b] of world.lanes) {
			for (const key of ["power", "food"] as const) {
				for (const [from, to] of [
					[a, b],
					[b, a],
				] as const) {
					const [have, want] = [left[from], left[to]];
					if (!have || !want || have[key] <= 0 || want[key] >= 0) continue;
					const sent = Math.min(have[key], -want[key], LANE_CARRIES[key]);
					have[key] -= sent;
					want[key] += sent;
					(got[to] as { power: number; food: number })[key] += sent;
					(gave[from] as { power: number; food: number })[key] += sent;
				}
			}
		}
		lanes.powerIn = got[index]?.power ?? 0;
		lanes.foodIn = got[index]?.food ?? 0;
		lanes.powerOut = gave[index]?.power ?? 0;
		lanes.foodOut = gave[index]?.food ?? 0;
		lanes.relief.clear();
		got.forEach((g, n) => {
			if (n !== index) lanes.relief.set(n, g);
		});
	};
	/** The shares of its food and power a base that is not being played has this shift, with what the lanes bring it. */
	const sharesOf = (n: number) => {
		const sum = world.bases[n]?.summary;
		const got = lanes.relief.get(n) ?? { power: 0, food: 0 };
		if (!sum) return { fed: 1, powered: 1 };
		return { fed: sum.food.eaten ? Math.min(1, (sum.food.made + got.food) / sum.food.eaten) : 1, powered: sum.power.used ? Math.min(1, (sum.power.made + got.power) / sum.power.used) : 1 };
	};
	/** What a base that is not being played pays in this shift: what it last made, more or less as it is better or worse fed and powered than it was then. */
	const awayPay = (n: number) => {
		const sum = world.bases[n]?.summary;
		if (!sum) return 0;
		const now = sharesOf(n);
		return (sum.income * (0.5 + 0.5 * Math.min(now.fed, now.powered))) / (0.5 + 0.5 * Math.min(sum.fed, sum.powered));
	};
	/** A shift at the bases that are not being played, and along the lanes: they pay in, their stores fill, and ore and goods move to where they are used and shipped. */
	const shipLanes = () => {
		planLanes();
		Object.assign(away, { income: 0, ore: 0, goods: 0, oreOut: 0, goodsOut: 0 });
		for (const { base, n } of others()) {
			const [sum, town] = [base.summary, base.save];
			if (!sum || !town) continue;
			away.income += awayPay(n);
			town.ore = Math.min(sum.store, Math.max(0, town.ore + sum.oreMade - sum.oreUsed - sum.shipOre));
			town.goods = Math.min(sum.store, Math.max(0, town.goods + sum.goodsMade - sum.shipGoods));
			shipped += sum.shipGoods;
		}
		// Ore goes from a base with no factory to one with; goods a base cannot ship go to one whose ports have room.
		const mine = { factory: weight("factory") > 0, ships: flow.ships, spare: Math.max(0, flow.ships - flow.shipGoods - flow.shipOre), store: flow.store };
		const stores = (n: number) => {
			const [sum, town] = [world.bases[n]?.summary, world.bases[n]?.save];
			if (n === index) return { ...mine, ore, goods, could: 0, made: 0, tax, put: (o: number, g: number) => ([ore, goods] = [ore + o, goods + g]) };
			if (!sum || !town) return null;
			return { factory: sum.factory, ships: sum.shipGoods + sum.shipOre + sum.shipSpare, spare: sum.shipSpare, store: sum.store, ore: town.ore, goods: town.goods, could: sum.goodsCould, made: sum.goodsMade, tax: town.tax, put: (o: number, g: number) => ([town.ore, town.goods] = [town.ore + o, town.goods + g]) };
		};
		for (const [a, b] of world.lanes) {
			for (const [from, to] of [
				[a, b],
				[b, a],
			] as const) {
				const [have, want] = [stores(from), stores(to)];
				if (!have || !want) continue;
				const sentOre = !have.factory && want.factory ? Math.min(LANE_CARRIES.ore, have.ore, Math.max(0, want.store - want.ore)) : 0;
				if (sentOre > 0.01) {
					have.put(-sentOre, 0);
					if (to === index) {
						want.put(sentOre, 0);
						away.ore += sentOre;
					} else {
						// A factory base that is not being played works it up at once, as far as its factories have room, and ships what its ports can.
						const worked = Math.max(0, Math.min(sentOre / ORE_PER_GOODS, want.could - want.made));
						const sold = Math.min(worked, want.spare);
						want.put(sentOre - worked * ORE_PER_GOODS, worked - sold);
						shipped += sold;
						away.income += sold * GOODS_PRICE * lift() * want.tax;
						if (from === index) away.oreOut += sentOre;
					}
				}
				const again = stores(from);
				const there = stores(to);
				if (!again || !there) continue;
				const sentGoods = Math.min(LANE_CARRIES.goods, Math.max(0, again.goods - again.ships), there.spare, Math.max(0, there.store - there.goods));
				if (sentGoods > 0.01) {
					again.put(0, -sentGoods);
					if (to === index) {
						there.put(0, sentGoods);
						away.goods += sentGoods;
					} else {
						shipped += sentGoods;
						away.income += sentGoods * GOODS_PRICE * lift() * there.tax;
						if (from === index) away.goodsOut += sentGoods;
					}
				}
			}
		}
		if (mode.creative) return;
		awayOwed += away.income;
		const whole = Math.floor(awayOwed);
		awayOwed -= whole;
		if (whole > 0) {
			credits += whole;
			ui.bump("credits");
		}
	};
	/** This base as the others will know it while it is not being played. */
	const summarise = (): Summary => {
		const b = hull.bounds();
		const made = takings(rates());
		const moods = [...homes.values()].map((home) => home.mood);
		return {
			residents,
			jobs,
			platforms: raft.moored(),
			builds: buildsHere(),
			power: { made: flow.powerMade - flow.powerBy.lanes, used: flow.powerUsed },
			food: { made: flow.foodMade - flow.foodBy.larder - flow.foodBy.lanes, eaten: flow.foodEaten },
			oreMade: flow.oreMade,
			oreUsed: flow.oreUsed,
			goodsMade: flow.goodsMade,
			goodsCould: flow.goodsCould,
			shipGoods: flow.shipGoods,
			shipOre: flow.shipOre,
			shipSpare: Math.max(0, flow.ships - flow.shipGoods - flow.shipOre),
			store: flow.store,
			factory: weight("factory") > 0,
			harbour: weight("port") + count("dock") > 0,
			income: mode.creative ? 0 : made.tax + made.fishTax + made.mineTax - upkeep(),
			fed: flow.fed,
			powered: flow.powered,
			mood: moodOf(moods.length ? moods.reduce((sum, m) => sum + m, 0) / moods.length : 0.7),
			x: b.x + adrift.x,
			z: b.z + adrift.z,
			radius: b.radius,
			anchored: holding().share >= 1,
		};
	};
	const foundCost = () => (mode.creative ? 0 : Math.round(BASE_COST * mode.prices * world.bases.length));
	const laneCost = () => (mode.creative ? 0 : Math.round(LANE_COST * mode.prices));
	/** Why a base cannot be founded on site `n`, or "". */
	const foundRefused = (n: number) =>
		siteTaken(n)
			? "A base is there already"
			: !mode.creative && tier < opensAt("base")
				? `At ${tierName(opensAt("base"))}`
				: !afford("base", foundCost())
					? `Takes ${tag("base", foundCost())}`
					: "";
	const laneRefused = (a: number, b: number) => {
		const harbour = (n: number) => (n === index ? weight("port") + count("dock") > 0 : (world.bases[n]?.summary?.harbour ?? true));
		return a === b || !world.bases[a] || !world.bases[b]
			? "No such base"
			: connected(a, b)
				? "Connected already"
				: !harbour(a) || !harbour(b)
					? "Each end needs a Port or a Dock"
					: !afford("lane", laneCost())
						? `Takes ${tag("lane", laneCost())}`
						: "";
	};
	/** What a base makes and what it is short of, in a few words each. */
	const tradeAt = (n: number) => {
		const s = spare(n);
		const sum = world.bases[n]?.summary;
		const got = n === index ? { power: lanes.powerIn, food: lanes.foodIn } : (lanes.relief.get(n) ?? { power: 0, food: 0 });
		const live = n === index;
		const made = { ore: live ? flow.oreMade - flow.oreUsed : (sum?.oreMade ?? 0) - (sum?.oreUsed ?? 0), goods: live ? flow.goodsMade : (sum?.goodsMade ?? 0) };
		const income = live ? (mode.creative ? 0 : Object.values(takings(rates())).reduce((sum2, v) => sum2 + v, 0)) : awayPay(n);
		return {
			makes: [s.power > 0.05 && `Power +${fmt(s.power)}`, s.food > 0.05 && `Food +${fmt(s.food)}`, made.ore > 0.05 && `Ore ${fmt(made.ore)}`, made.goods > 0.05 && `Goods ${fmt(made.goods)}`, income > 0.05 && `Credits ${fmt(income)}`].filter(Boolean) as string[],
			needs: [s.power + got.power < -0.05 && `Power −${fmt(-(s.power + got.power))}`, s.food + got.food < -0.05 && `Food −${fmt(-(s.food + got.food))}`, (live ? weight("factory") > 0 && flow.goodsMade < flow.goodsCould - 0.05 : !!sum?.factory && sum.goodsMade < sum.goodsCould - 0.05) && "Ore for its factories"].filter(Boolean) as string[],
			brought: [got.power > 0.05 && `Power ${fmt(got.power)}`, got.food > 0.05 && `Food ${fmt(got.food)}`].filter(Boolean) as string[],
		};
	};
	// Cargo boats: two to a lane, running it end to end.
	const cargo = new Map<string, { boat: ReturnType<typeof createBoat>; at: number; way: 1 | -1; wait: number; heading: number | undefined; x: number; z: number }[]>();
	/** Each lane's way over the water, worked out when either end moves: round the land and every town's decks. A hull's width is looked at either side. */
	const routes = new Map<string, { ends: { ax: number; az: number; bx: number; bz: number }; points: { x: number; z: number }[]; legs: number[]; length: number; bases: number }>();
	const LANE_KEEL = [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]] as const;
	const runLanes = (dt: number) => {
		const live = new Set(world.lanes.map(([a, b]) => `${a}-${b}`));
		for (const [key, pair] of cargo) {
			if (live.has(key)) continue;
			for (const one of pair) one.boat.remove();
			cargo.delete(key);
			routes.delete(key);
		}
		let wake = 6;
		for (const [a, b] of world.lanes) {
			const key = `${a}-${b}`;
			let pair = cargo.get(key);
			if (!pair) {
				pair = [0, 1].map((k) => ({ boat: createBoat(scene, "cargo"), at: k ? 0.5 : 0, way: (k ? -1 : 1) as 1 | -1, wait: 0, heading: undefined, x: 0, z: 0 }));
				cargo.set(key, pair);
			}
			const [p, q] = [whereIs(a), whereIs(b)];
			const [dx, dz] = [q.x - p.x, q.z - p.z];
			const far = Math.hypot(dx, dz) || 1;
			// From just off one base's edge to just off the other's, round whatever land and decks lie between.
			const [from, to] = [p.radius + 1.9, Math.max(p.radius + 2, far - q.radius - 1.9)];
			const ends = { ax: p.x + (dx / far) * from, az: p.z + (dz / far) * from, bx: p.x + (dx / far) * to, bz: p.z + (dz / far) * to };
			let route = routes.get(key);
			if (!route || Math.hypot(route.ends.ax - ends.ax, route.ends.az - ends.az) > 1.5 || Math.hypot(route.ends.bx - ends.bx, route.ends.bz - ends.bz) > 1.5 || route.bases !== world.bases.length) {
				const towns = world.bases.map((_, n) => whereIs(n));
				const inTheWay = (x: number, z: number) => towns.some((town) => Math.hypot(town.x - x, town.z - z) < town.radius + 1.5) || LANE_KEEL.some(([ox, oz]) => (scenery.ground(x + ox, z + oz) ?? -9) > -0.3);
				const points = [{ x: ends.ax, z: ends.az }, ...seaway({ x: ends.ax, z: ends.az }, { x: ends.bx, z: ends.bz }, inTheWay, 3)];
				const legs = points.slice(1).map((point, n) => Math.hypot(point.x - (points[n]?.x ?? 0), point.z - (points[n]?.z ?? 0)));
				route = { ends, points, legs, length: legs.reduce((sum, leg) => sum + leg, 0) || 1, bases: world.bases.length };
				routes.set(key, route);
			}
			for (const one of pair) {
				if (one.wait > 0) one.wait -= dt;
				else {
					one.at += (one.way * 2.4 * HURRY * dt) / Math.max(1, route.length);
					if (one.at >= 1 || one.at <= 0) {
						one.at = Math.min(1, Math.max(0, one.at));
						one.way = one.way > 0 ? -1 : 1;
						one.wait = 4;
					}
				}
				// Where it is along the way, and which leg it is on.
				let left = route.length * one.at;
				let n = 0;
				while (n < route.legs.length - 1 && left > (route.legs[n] ?? 0)) left -= route.legs[n++] ?? 0;
				const [u, v] = [route.points[n] ?? route.points[0], route.points[n + 1] ?? route.points[route.points.length - 1]] as [{ x: number; z: number }, { x: number; z: number }];
				const leg = Math.hypot(v.x - u.x, v.z - u.z) || 1;
				const [lx, lz] = [(v.x - u.x) / leg, (v.z - u.z) / leg];
				// A little to starboard of the line, so the two pass.
				const off = 0.9 * one.way;
				const [x, z] = [u.x + lx * left - lz * off - adrift.x, u.z + lz * left + lx * off - adrift.z];
				// It comes round onto a new leg, not about on the spot.
				const want = Math.atan2(lz * one.way, lx * one.way);
				one.heading = one.heading === undefined ? want : one.heading + Math.atan2(Math.sin(want - one.heading), Math.cos(want - one.heading)) * Math.min(1, dt * 2.5);
				one.boat.moveTo(x, z);
				one.boat.face(-one.heading);
				one.x = x;
				one.z = z;
				if (wake < 8) scene.wake(wake++, x, z, one.heading, one.wait > 0 ? 0 : 2.4);
			}
		}
		for (; wake < 8; wake++) scene.wake(wake, 0, 0, 0, 0);
	};

	/** Communications lift what the town takes; so, a little, does each patch of grass. */
	const bonus = () => {
		const comms = weight("comms");
		const passing = hanging.reduce((m, e) => m * (e.income ?? 1), 1);
		return passing * (1 + (comms ? 0.25 + 0.1 * (comms - 1) : 0) + Math.min(0.4, 0.02 * greenery()));
	};

	const earn = (amount: number, i: number) => {
		if (amount <= 0) return;
		credits += amount;
		const p = at(i);
		ui.float(`+${amount}`, p.x, p.y - 6, "good");
		ui.bump("credits");
	};


	const harvest = (i: number, byDrone = false) => {
		const crop = crops.get(i);
		if (!crop) return;
		crop.growth = 0;
		crop.rung = false;
		grow.setX(i, 0);
		grow.needsUpdate = true;
		if (byDrone) audio.ripe();
		else audio.harvest();
		earn(Math.round(((HARVEST * worth(i) * mode.wages * tax) / 100) * bonus()), i);
		settle();
	};

	/** Turns credits made into credits taken, before the rate. */
	const lift = () => (bonus() * mode.wages) / 100;
	/** What a pen's catch would pay if collected now, in whole credits. */
	const catchPay = (i: number) => (mode.creative ? 0 : Math.floor((stock.get(i) ?? 0) * lift() * fishTax + (owed.get(i) ?? 0)));
	/** Brings in what waits at a pen (paid for at the fish tax) or a mine (its heap, to the ports' store). False if there was nothing to take or nowhere to put it. */
	const collect = (i: number, byDrone = false) => {
		const use = uses.get(i);
		const have = stock.get(i) ?? 0;
		if (use === "fish") {
			const whole = catchPay(i);
			if (whole < 1) return false;
			owed.set(i, have * lift() * fishTax + (owed.get(i) ?? 0) - whole);
			stock.set(i, 0);
			flag(i);
			earn(whole, i);
			if (byDrone) audio.ripe();
			else audio.coin();
		} else if (use === "mine") {
			const take = Math.min(have, Math.max(0, flow.store - ore));
			if (take < 0.5) return false;
			ore += take;
			stock.set(i, have - take);
			flag(i);
			const p = at(i);
			ui.float(`+${fmt(take)} ore`, p.x, p.y - 6, "good");
			if (byDrone) audio.ripe();
			else audio.dock();
		} else return false;
		if (!byDrone) ui.did("collect");
		dirty = true;
		settle();
		return true;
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
	const oilPay = (rig: Rig) => (mode.creative ? 0 : Math.floor(rig.held * lift() * mineTax));
	/** Empties a rig's tank: paid for at the mining tax. */
	const pump = (rig: Rig, x: number, y: number, byDrone = false) => {
		const whole = oilPay(rig);
		if (whole < 1) return false;
		// A unit of what a rig holds is a barrel of crude: refined, it is fuel in the quay's tank as well as credits.
		fuelStore.oil = Math.min(STORE_MOST, fuelStore.oil + rig.held * BARREL);
		rig.held = 0;
		credits += whole;
		ui.float(`+${whole}`, x, y, "good");
		ui.bump("credits");
		audio.coin();
		if (!byDrone) ui.did("collect");
		dirty = true;
		return true;
	};
	/** How many producers are at least half full and waiting: pens, mines, rigs, and farms that are ripe. */
	const uncollected = () => [...stock].filter(([i, have]) => holdOf(i) > 0 && have >= FLAG_AT * holdOf(i)).length + sunken("rig").filter((b) => b.held >= FLAG_AT * RIG_HOLD).length + [...crops.values()].filter((crop) => crop.growth >= 1).length;
	/** Each drone pad makes one pickup at a time from what is in its reach: a ripe farm first, then whatever is fullest. */
	const fly = (now: number) => {
		for (const [pad, use] of uses) {
			if (use !== "drones" || raft.state(pad) !== "moored") continue;
			if (now - (droneAt.get(pad) ?? 0) < (DRONE_EVERY * (studied("drones") ? RESEARCH_GIVES.drones : 1)) / level(pad)) continue;
			const from = raft.spot(pad);
			const reach: number = DRONE_REACH[level(pad) - 1] ?? 5.4;
			const within = (to: { x: number; z: number }, by = reach) => Math.hypot(to.x - from.x, to.z - from.z) <= by;
			let best = 0;
			let go: (() => boolean) | null = null;
			for (const [i, crop] of crops) {
				if (crop.growth < 1 || raft.state(i) !== "moored" || !within(raft.spot(i))) continue;
				best = 2;
				go = () => {
					harvest(i, true);
					return true;
				};
				break;
			}
			for (const [i, have] of stock) {
				const full = have / (holdOf(i) || 1);
				if (full < DRONE_AT || full <= best || raft.state(i) !== "moored" || !within(raft.spot(i))) continue;
				if (uses.get(i) === "mine" ? flow.store - ore < 0.5 : catchPay(i) < 1) continue;
				best = full;
				go = () => collect(i, true);
			}
			for (const rig of sunken("rig")) {
				const full = rig.held / RIG_HOLD;
				if (full < DRONE_AT || full <= best || !within(rig, reach + 2) || oilPay(rig) < 1) continue;
				best = full;
				go = () => {
					const p = screenOf(rig.x, rig.z);
					return pump(rig, p.x, p.y, true);
				};
			}
			if (go?.()) droneAt.set(pad, now);
		}
	};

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
		return { rich, food: between(CAST_FOOD) * water, pay: mode.creative ? 0 : Math.max(1, Math.round(between(CAST_PAY) * water * mode.wages)) };
	};
	const netOut = () => Math.max(0, CAST_EVERY - (time - lastCast));
	/** Fishing by hand: food for the larder and a little to sell. */
	const cast = (wx: number, wz: number, sx: number, sy: number) => {
		const got = castYield(wx, wz);
		lastCast = time;
		larder = Math.min(LARDER, larder + got.food);
		ui.float(`+${fmt(got.food)} food`, sx, sy - 22, "good");
		if (got.pay) {
			credits += got.pay;
			ui.float(`+${got.pay}`, sx, sy, "good");
			ui.bump("credits");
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
		const off = raft.nearestDeck(point.x, point.z).d;
		// On a deck after all (the home quay answers to no pick), or far out at sea: nothing.
		if (off < 0.98 || off > CAST_REACH * 2) return;
		if (off > CAST_REACH) return ui.say(`Too far out: within ${shown(CAST_REACH)} m of a deck`, x, y);
		if (netOut() > 0) return ui.say(`Net is out · ${Math.ceil(netOut())} s`, x, y);
		cast(point.x, point.z, x, y);
	};
	/** Where a colonist on a dock or the quay throws their net: the water just outside it. */
	const fishingSpot = () => {
		const deck = raft.nearestDeck(me.x, me.z);
		const use = uses.get(deck.i);
		if (!Number.isFinite(deck.d) || (use !== "dock" && use !== "port") || raft.around(deck.i).length >= 6) return null;
		const b = raft.bounds();
		const [dx, dz] = [deck.x - b.x, deck.z - b.z];
		const d = Math.hypot(dx, dz) || 1;
		return { x: deck.x + (dx / d) * 1.8, z: deck.z + (dz / d) * 1.8 };
	};
	/** How many of a berth's six sides are open water: no deck there, and none on its way. */
	const openSides = (slot: { x: number; z: number }) =>
		6 -
		[...raft.decks(), ...raft.pending()].filter((p) => {
			const d = Math.hypot(p.x - slot.x, p.z - slot.z);
			return d > 0.1 && d < 1.9;
		}).length;
	/** Marks what the build in hand would do: every bare deck as a good or bad spot for it, and, over the deck pointed at, each neighbour it would help or harm. */
	const showAreas = (over = -1) => {
		for (let n = 0; n < areaMarks; n++) structures.clear(AREA - n);
		areaMarks = 0;
		hovered = over;
		if (tool === "dome") return void areas();
		if (tool === "lower") {
			areas();
			for (const node of nodeList) if (!lowerRefused(node.i)) structures.raise(AREA - areaMarks++, node, OVER_GOOD, time, true);
			return;
		}
		if (tool === "upper") {
			// Every deck an upper deck could stand over.
			areas();
			for (const node of nodeList) if (!upperRefused(node.i)) structures.raise(AREA - areaMarks++, node, raisedBy(OVER_GOOD, heightOf(node.i)), time, true);
			// And every empty place beside a deck in the air, where one can be built out sideways from it.
			const offered = new Set<string>();
			for (const j of uppers.keys()) {
				const cell = air.get(j) ?? bare.cell(j);
				if (!cell) continue;
				besideOf(j).forEach((k, e) => {
					const side = EDGE_CELLS[e];
					if (k >= 0 || !side || areaMarks > 60) return;
					for (let n = firstOf(j); n <= storeys(j); n++) {
						const key = `${cell.q + side[0]},${cell.r + side[1]},${n}`;
						if (offered.has(key)) continue;
						offered.add(key);
						structures.raise(AREA - areaMarks++, bare.slot(cell.q + side[0], cell.r + side[1]), raisedBy(OVER_GOOD, UPPER_HEIGHT * n - 0.04), time, true);
					}
				});
			}
			return;
		}
		if (!tool || isPlatform(tool) || isSeabed(tool) || tool === "clear" || tool === "upgrade") return;
		const before = areas();
		for (const node of nodeList) {
			if (node.use !== "bare") continue;
			if (refused(node.i, tool)) continue;
			const up = heightOf(node.i);
			const view = previewOf(tool, node.i, nodeList, serving, before);
			if (Math.abs(view.score) >= 1) structures.raise(AREA - areaMarks++, node, raisedBy(view.score > 0 ? SPOT_GOOD : SPOT_BAD, up), time, true);
			if (node.i !== over) continue;
			const told = new Set<number>();
			for (const other of view.others) {
				if (told.has(other.i)) continue;
				told.add(other.i);
				const at = nodeList.find((m) => m.i === other.i);
				if (at) structures.raise(AREA - areaMarks++, at, raisedBy(other.good ? OVER_GOOD : OVER_BAD, heightOf(at.i)), time, true);
			}
		}
	};

	const raisedBy = (prisms: Prism[], up: number): Prism[] => (up ? prisms.map(([dx, dz, radius, height, base, finish]) => [dx, dz, radius, height, base + up, finish] as const) : prisms);
	/** Why an upper deck cannot stand over deck `i`, or "" if it can; and the edge its stair would take. */
	const stairEdge = (i: number) => {
		const use = uses.get(i) ?? "bare";
		if (use === "bare") return 0;
		const size = extentOf(use, level(i));
		const turn = turnOf(use, i);
		return [0, 1, 2, 3, 4, 5].find((edge) => size.clear[(edge + turn) % 6]) ?? -1;
	};
	const upperRefused = (i: number): string => {
		const use = uses.get(i) ?? "bare";
		// Another deck goes on the top of the stack, whichever deck of it is tapped.
		if (storeyOf(i) < storeys(lower(i))) return "There is a deck over this one already: tap the top one";
		if (storeyOf(i) >= MOST_STOREYS) return `${MOST_STOREYS + 1} levels is the most`;
		if (raft.state(i) !== "moored") return "Not moored";
		if (use === "street" || use === "dock") return "Only over a full deck";
		if (use !== "bare" && extentOf(use, level(i)).height > UPPER_CLEAR) return `${spec(use)?.label ?? ""} is too tall to go under: ${shown(extentOf(use, level(i)).height)} m, room for ${shown(UPPER_CLEAR)}`;
		if (isUpper(i)) return edgeWith(i, use, level(i)) < 0 ? "No edge is clear for the stair" : "";
		return stairEdge(i) < 0 ? "No edge is clear for the stair" : "";
	};
	/** Where a deck can be built out sideways under a point on the screen: an empty cell, at the highest storey a deck beside it has. */
	const airSpot = (x: number, y: number): { q: number; r: number; n: number } | null => {
		sight.setFromCamera(new THREE.Vector2((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), scene.camera);
		const { origin, direction } = sight.ray;
		if (Math.abs(direction.y) < 1e-4) return null;
		for (let n = MOST_STOREYS; n >= 1; n--) {
			const c0 = raft.bounds();
			const t = (bare.heightAt(c0.x, c0.z, bare.deckChop()) + FREEBOARD + UPPER_HEIGHT * n - origin.y) / direction.y;
			if (t <= 0) continue;
			const cell = bare.cellAt(origin.x + direction.x * t, origin.z + direction.z * t);
			if (bare.at(cell.q, cell.r) >= 0 || [...air.values()].some((at) => at.q === cell.q && at.r === cell.r)) continue;
			const beside = EDGE_CELLS.some(([dq, dr]) => {
				const k = bare.at(cell.q + dq, cell.r + dr);
				const v = k >= 0 ? k : ([...air].find(([, at]) => at.q === cell.q + dq && at.r === cell.r + dr)?.[0] ?? -1);
				return v >= 0 && has(v, n);
			});
			if (beside) return { ...cell, n };
		}
		return null;
	};
	/** Builds a deck out over open water in a cell, at storey `n`: it hangs from the decks beside it, with no stair of its own. */
	const buildOut = (q: number, r: number, n: number) => {
		let v = AIR;
		while (air.has(v)) v++;
		air.set(v, { q, r });
		uppers.set(v, 0);
		firsts.set(v, n);
		tops.set(v, n);
		drawStack(v, false);
		fit(up(v, n), "bare");
		drawRound(v);
		census();
		settle();
		showAreas();
		dirty = true;
		return up(v, n);
	};
	/** Why another level of rooms cannot hang under deck `i`, or "". */
	const lowerRefused = (i: number): string => {
		const use = uses.get(i) ?? "bare";
		if (isUpper(i) || air.has(i)) return "Under a deck on the water";
		if (seaLevels(i) >= SEA_ROOM.levels) return `${SEA_ROOM.levels} levels down already`;
		if (raft.state(i) !== "moored") return "Not moored";
		if (use === "street" || use === "dock") return "Only under a full deck";
		if (sunk.some((b) => b.deck === i)) return "Held by a pile or anchor under it: no room";
		if (floorAt(spotOf(i).x + adrift.x, spotOf(i).z + adrift.z) > seaFloor(seaLevels(i) + 1) - 0.15) return "The water is too shallow here";
		return "";
	};
	const lowerCost = () => (mode.creative ? 0 : Math.round(LOWER_COST * mode.prices));
	/** A dome costs a room and a half: more glass, and the wires and sinkers to hold it down. */
	const domeCost = () => (mode.creative ? 0 : Math.round(LOWER_COST * 1.5 * mode.prices));
	/** The cell of the grid a point on screen looks at, at the height of the domes. */
	const cellUnder = (x: number, y: number) => {
		sight.setFromCamera(new THREE.Vector2((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), scene.camera);
		const { origin, direction } = sight.ray;
		const t = (FREEBOARD + seaFloor(1) + 0.3 - origin.y) / direction.y;
		if (Math.abs(direction.y) < 1e-4 || t <= 0 || t > 60) return null;
		return bare.cellAt(origin.x + direction.x * t, origin.z + direction.z * t);
	};
	/** Why a dome cannot stand in a cell with its floor at level `level`, or "". */
	const domeRefused = (q: number, r: number, level = 1): string => {
		if (bare.at(q, r) >= 0 || !bare.free(q, r)) return "A deck is here, or is on its way";
		for (const at of air.values()) if (at.q === q && at.r === r) return "Under a deck built out over the water";
		if (!EDGE_CELLS.some(([dq, dr]) => bare.at(q + dq, r + dr) >= 0 || domes.has(`${q + dq},${r + dr}`))) return "Only beside the town or another dome";
		const c = bare.slot(q, r);
		if (floorAt(c.x + adrift.x, c.z + adrift.z) > seaFloor(level) - 0.2) return "The water is too shallow here";
		return "";
	};
	/** Stands a dome in a cell; it joins whatever is beside it at its level. Its number. */
	const placeDome = (q: number, r: number, level = 1, fit: SeaFit = "lounge") => {
		domes.set(`${q},${r}`, { q, r, level, fit });
		bare.close(q, r, true);
		drawNear(q, r);
		builtAt = -1;
		census();
		dirty = true;
		return domeId(q, r);
	};
	/** Takes the dome in a cell away; whoever is in it is put in the sea under it. */
	const removeDome = (q: number, r: number) => {
		const key = `${q},${r}`;
		if (!domes.has(key)) return;
		if (me.cellar && me.on === domeId(q, r)) swimOut();
		domes.delete(key);
		bare.close(q, r, false);
		models.dome(key, null);
		drawNear(q, r);
		builtAt = -1;
		census();
		dirty = true;
	};
	/** Sets the dome in a cell a level deeper, or back up to the first from the last. Why not, or "". */
	const sinkDome = (q: number, r: number) => {
		const d = domes.get(`${q},${r}`);
		if (!d) return "No dome";
		const next = (d.level % SEA_ROOM.levels) + 1;
		const c = bare.slot(q, r);
		if (floorAt(c.x + adrift.x, c.z + adrift.z) > seaFloor(next) - 0.2) return "The water is too shallow for it deeper";
		if (me.cellar && me.on === domeId(q, r)) return "Not with you in it";
		d.level = next;
		drawNear(q, r);
		dirty = true;
		return "";
	};
	/** Hangs another level of rooms under deck `i`, under the last; it and the rooms beside it at that level are joined. Its number. */
	const sinkDeck = (i: number, fit?: SeaFit) => {
		const fits = lowers.get(i) ?? [];
		fits.push(fit ?? (["lounge", "bunks", "garden", "workshop"] as const)[fits.length % 4] ?? "lounge");
		lowers.set(i, fits);
		const c = bare.cell(i);
		if (c) drawNear(c.q, c.r);
		else drawSea(i);
		builtAt = -1;
		census();
		showAreas();
		dirty = true;
		return i;
	};
	/** Takes the bottom level of the rooms under deck `i` away (or all of them), with whoever is in it brought up a level. */
	const raiseLower = (i: number, all = false) => {
		const fits = lowers.get(i);
		if (!fits) return;
		fits.splice(all ? 0 : fits.length - 1);
		if (!fits.length) lowers.delete(i);
		if (me.cellar && me.on === i && me.deep > fits.length) {
			if (fits.length) Object.assign(me, { deep: fits.length, y: seaFloor(fits.length) });
			else Object.assign(me, { cellar: false, y: 0, deep: 1, on: -1 });
		}
		const c = bare.cell(i);
		if (c) drawNear(c.q, c.r);
		else drawSea(i);
		builtAt = -1;
		census();
		dirty = true;
	};
	const upperCost = () => (mode.creative ? 0 : Math.round(UPPER_COST * mode.prices));
	/** Stands an upper deck over deck `i`, its stair on the first edge the build below leaves clear. */
	const raise = (i: number) => {
		const j = lower(i);
		if (isUpper(i)) {
			// One more on a stack: on the same edge as the stairs under it.
			tops.set(j, storeys(j) + 1);
			drawStack(j, false, storeys(j));
			fit(up(j, storeys(j)), "bare");
			drawRound(j);
		} else {
			const edge = Math.max(0, stairEdge(i));
			uppers.set(i, edge);
			tops.delete(i);
			drawStack(i, false);
			fit(UP + i, "bare");
			drawRound(i);
		}
		census();
		settle();
		showAreas();
		dirty = true;
	};
	/** Takes the upper deck over deck `i` down, with whatever stood on it. */
	const lowerDeck = (i: number) => {
		if (!uppers.has(i)) return;
		// The top deck of the stack comes down; the last of them takes the stair's edge with it.
		const n = storeys(i);
		const top = up(i, n);
		fit(top, "bare");
		models.clear(top);
		uses.delete(top);
		levels.delete(top);
		models.upper(up(i, n - 1), null);
		if (n > firstOf(i)) tops.set(i, n - 1);
		else {
			// The last of them: the stack is gone, and a deck that hung in the air leaves nothing behind.
			drawRoundAfter = besideOf(i);
			uppers.delete(i);
			tops.delete(i);
			firsts.delete(i);
			air.delete(i);
		}
		for (const k of drawRoundAfter ?? besideOf(i)) if (k >= 0 && uppers.has(k)) drawStack(k, true);
		drawRoundAfter = null;
		if (me.on === i && me.level >= n) Object.assign(me, { level: 0, y: 0, stair: null, on: -1 });
		areasStale = true;
		census();
		settle();
		dirty = true;
	};
	const rates = (): Rates => ({ tax, fishTax, mineTax });
	const rateOf = (use: Use): keyof Rates => (use === "fish" ? "fishTax" : use === "mine" ? "mineTax" : "tax");
	/** What every deck and the ports' trade owe the town for a shift at the given rates: payday pays exactly this, and the Town Hall previews it. */
	const dues = (town: Town, decks: readonly number[], made: Flow, at: Rates) => {
		const lift = (bonus() * mode.wages) / 100;
		const trade = tradeOf(town, made);
		return {
			decks: town.decks.map((deck, n) => ({ i: decks[n] ?? -1, rate: rateOf(deck.use), due: creditsOf(deck, town, made) * lift * at[rateOf(deck.use)] })),
			trade: { tax: trade.general * at.tax * lift, fishTax: trade.fish * at.fishTax * lift, mineTax: trade.mine * at.mineTax * lift },
		};
	};
	/** A shift's takings under each of the three rates, at the given rates. */
	const takings = (at: Rates): Rates => {
		const town = townNow();
		const due = dues(town, counted, flowOf(town), at);
		const sum = { ...due.trade };
		for (const row of due.decks) sum[row.rate] += row.due;
		return sum;
	};
	const payday = () => {
		const town = townNow();
		const decks = counted;
		flow = flowOf(town);
		ore = flow.ore;
		goods = flow.goods;
		shipped += flow.shipGoods;
		larder = Math.max(0, larder - flow.larderUsed);
		// Each mine digs into its own heap, and each rig pumps into its own tank: neither is the town's until collected.
		town.decks.forEach((deck, n) => {
			if (deck.use === "mine") pile(decks[n] ?? -1, (flow.dug[n] ?? 0) * (studied("seams") ? RESEARCH_GIVES.seams : 1));
		});
		// A rig the town has drifted away from pumps nothing: nobody is there to work it.
		for (const b of sunken("rig")) b.held = Math.min(RIG_HOLD, b.held + (0.5 + oreHere(b.x, b.z)) * RIG_PAY);
		shipLanes();
		if (mode.creative) return;
		let paid = false;
		/** Pays what is due in whole credits and carries the fraction over. */
		const pay = (key: number, made: number, where: number) => {
			if (made <= 0) return;
			const due = (owed.get(key) ?? 0) + made;
			const whole = Math.floor(due);
			owed.set(key, due - whole);
			if (whole > 0) {
				earn(whole, where);
				paid = true;
			}
		};
		// A house pays rent for everyone under its roof; a fish pen sells its catch; a port takes its dues.
		const due = dues(town, decks, flow, rates());
		due.decks.forEach((row, n) => {
			// A pen's catch piles up at the pen, before tax, and is paid for when it is collected.
			const deck = town.decks[n];
			if (deck?.use === "fish") pile(row.i, creditsOf(deck, town, flow) * (studied("nets") ? RESEARCH_GIVES.nets : 1));
			else pay(row.i, row.due, row.i);
		});
		// The ports are paid for the goods and ore they ship and the food nobody ate; kelp comes up from below. Oil waits at the rig.
		const oil = town.rigOre * RIG_PAY * mineTax * ((bonus() * mode.wages) / 100);
		pay(-1, due.trade.tax + due.trade.fishTax + due.trade.mineTax - oil, quay);
		if (paid) audio.coin();
		// The decks' upkeep comes out of the purse a shift at a time, fractions carried: an empty purse owes nothing more.
		keepOwed += upkeep();
		const taken = Math.min(credits, Math.floor(keepOwed));
		keepOwed -= Math.floor(keepOwed);
		credits -= taken;
		settle();
	};

	/** The tax people feel: the general rate, pulled toward the fish and mining rates by how much of the town works in them. */
	const burden = (at: Rates = rates()) => {
		const [f, m] = [weight("fish") * 2, weight("mine") * 4];
		const rest = Math.max(4, residents / 2);
		return (at.tax * rest + at.fishTax * f + at.mineTax * m) / (rest + f + m);
	};
	/** What that burden does to a mood. */
	const taxMood = (at: Rates = rates()) => {
		const b = burden(at);
		return b > 10 ? -((b - 10) / 100) * 1.5 : ((10 - b) / 100) * 1.0;
	};

	const felt = { beside: 0, dark: 0 };
	/** What weighs on the town, each as how much it takes off (or adds to) a mood. */
	const pressures = () => {
		const houses = Math.max(1, homes.size);
		const around = areas();
		let [beside, dark] = [0, 0];
		for (const house of homes.keys()) {
			beside += around.get(house)?.mood ?? 0;
			if (around.get(house)?.grid === false) dark++;
		}
		// What the houses feel on average: each feels its own, and the difference is added for it in `deserved`.
		felt.beside = beside / houses;
		felt.dark = (DARK_HOUSE * dark) / houses;
		return {
			Taxes: taxMood(),
			Neighbours: felt.beside,
			"Off the grid": felt.dark,
			Congestion: -JAM_MOOD * (harbour().jam - 1),
			"Fouled water": -Math.min(FOULED_MOST, FOULED_MOOD * bed.fouled),
			"Tax changes": -TAX_UNREST * churn,
			"No work": residents > jobs ? -0.22 * (1 - jobs / Math.max(1, residents)) : 0,
			[map.mood < 0 ? "Cold" : "Climate"]: map.mood,
			...shortages(flow),
			Storm: weather === "Storm" ? -0.07 : 0,
			Oil: -Math.min(0.12, 0.03 * sunken("rig").length),
			...Object.fromEntries(hanging.filter((e) => e.mood).map((e) => [e.label, e.mood ?? 0])),
			Green: Math.min(0.25, (0.1 * greenery()) / houses),
			Streets: 0.08 * ([...homes.keys()].filter((house) => onStreet.has(house)).length / houses),
			Groceries: Math.min(0.1, 0.03 * weight("drones")),
			Aquarium: Math.min(AQUARIUM_MOST, AQUARIUM_MOOD * weight("aquarium")),
			Coral: Math.min(CORAL_MOST, CORAL_MOOD * sunken("coral").length),
			Services: Math.min(0.1, 0.025 * (weight("school") + weight("clinic"))),
			// Past 250 people a town needs a hall for every 250 and a school or clinic for every 125.
			"No town hall": weight("hall") < Math.floor(residents / 250) ? -0.18 : 0,
			"No services": weight("school") + weight("clinic") < Math.floor(residents / 125) && residents >= 250 ? -0.15 : 0,
			Signal: Math.min(0.08, 0.03 * weight("comms")),
		};
	};
	const weighing = () => Object.values(pressures()).reduce((sum, v) => sum + v, 0);
	/** What this house gets from its own neighbours and its own power line, in place of the town's average. */
	const own = (house: number) => {
		const area = areas().get(house);
		return { beside: area?.mood ?? 0, dark: area?.grid === false ? DARK_HOUSE : 0 };
	};
	const deserved = (house: number, total = weighing()) => {
		const mine = own(house);
		return Math.min(1, Math.max(0, 0.66 + mode.mood + (studied("market") ? RESEARCH_GIVES.market : 0) + (studied("festival") ? RESEARCH_GIVES.festival : 0) + (hash(house, 5) - 0.5) * 0.14 + total + (mine.beside - felt.beside) + (mine.dark - felt.dark)));
	};
	/** The one word a household would say is on its mind: the town's, or with `house` its own. */
	const grumble = (mood: Mood, house = -1) => {
		const all = { ...pressures(), ...(house >= 0 ? { Neighbours: own(house).beside, "Off the grid": own(house).dark } : {}) };
		const [worst, by] = Object.entries(all).sort((a, b) => a[1] - b[1])[0] ?? ["", 0];
		if (mood === "happy" || by > -0.02) return mood === "sad" ? "Unhappy" : "Content";
		return worst;
	};

	/** A household packs its house and its businesses onto a boat and goes. */
	const leave = (house: number) => {
		const from = raft.spot(house);
		const p = at(house);
		ui.float(`−${holds(house)}`, p.x, p.y - 20, "bad");
		ui.floatFace(house, "sad", p.x, p.y - 46);
		for (const [work, owner] of [...owners]) {
			if (owner !== house) continue;
			owners.delete(work);
			if (work !== quay) fit(work, "bare");
		}
		fit(house, "bare");
		const b = raft.bounds();
		const [dx, dz] = [from.x - b.x, from.z - b.z];
		const d = Math.hypot(dx, dz) || 1;
		const start = { x: b.x + (dx / d) * (b.radius + 1.4), z: b.z + (dz / d) * (b.radius + 1.4) };
		const boat = createBoat(scene, "mover");
		boat.moveTo(start.x, start.z);
		boat.face(Math.atan2(-dz, dx));
		boats.push({ boat, ...start, ux: dx / d, uz: dz / d, start: time });
		audio.castOff({ x: start.x, y: 0, z: start.z });
		census();
		ui.bump("residents");
		dirty = true;
		// The last household gone leaves the base empty, not over: the decks are still there to fill again.
		if (homes.size === 0 && !mode.creative) ui.news("The last household has left this base", "bad");
	};

	const feel = (dt: number) => {
		const ease = 1 - Math.exp(-dt / MOOD_LAG);
		const total = weighing();
		for (const [house, home] of [...homes]) {
			home.mood += (deserved(house, total) - home.mood) * ease;
			if (moodOf(home.mood) === "sad") {
				home.sad += dt;
				if (time - home.cried > 9) {
					home.cried = time;
					const p = at(house);
					ui.floatFace(house, "sad", p.x, p.y - 30);
				}
				if (home.sad > mode.patience) leave(house);
			} else {
				home.sad = Math.max(0, home.sad - dt * 0.5);
			}
		}
	};

	/** Marks the berths: amber where a platform is on its way, and cyan for every open one while placing. */
	const mark = () => {
		for (let n = 0; n < markers; n++) structures.clear(MARKER - n);
		markers = 0;
		const pending = raft.pending();
		for (const slot of pending) structures.raise(MARKER - markers++, slot, ORDERED_PRISM, time, true);
		// Every open berth shows while a platform is being picked, and while the colonist has one on the line.
		// So do they while a build is picked: tapped onto a berth, it is ordered platform and all.
		const picking = isPlatform(tool) || (tool !== null && tool !== "clear" && tool !== "upgrade" && tool !== "upper" && tool !== "lower" && tool !== "dome" && !isSeabed(tool));
		if (!picking && me.towing < 0) return;
		for (const slot of raft.openBerths()) {
			// A dock is only offered a berth that keeps a side on open water.
			if (tool === "dock" && openSides(slot) < 1) continue;
			if (!pending.some((p) => Math.hypot(p.x - slot.x, p.z - slot.z) < 0.1)) structures.raise(MARKER - markers++, slot, BERTH_PRISM, time, true);
		}
	};

	/** Whether the yard has finished a platform, and whether it is past waiting: on a line and moving, or sliding in. */
	const ready = (i: number) => time - (orders.get(i)?.since ?? 0) >= buildTime();
	const leftToBuild = (i: number) => Math.max(0, buildTime() - (time - (orders.get(i)?.since ?? 0)));
	const waiting = (i: number) => raft.state(i) === "towed" && raft.waiting(i);
	/** Where a new platform takes shape: on the water by the quay, clear of any other still waiting there. */
	const yardSpot = () => {
		const yard = raft.spot(quay);
		const b = raft.bounds();
		const from = Math.atan2(yard.z - b.z, yard.x - b.x) + 0.5;
		const lying = raft.tows();
		// Not on top of the colonist's own tug, wherever they have left it.
		const own = tugs[0]?.placed ? tugs[0] : null;
		for (let n = 0; n < 24; n++) {
			const a = from + (0.9 * n) / Math.max(1, (b.radius + 2.4) / 2.4);
			const at = { x: b.x + (b.radius + 2.4) * Math.cos(a), z: b.z + (b.radius + 2.4) * Math.sin(a) };
			if (!lying.some((tow) => Math.hypot(tow.x - at.x, tow.z - at.z) < 2.6) && !(own && Math.hypot(own.x - at.x, own.z - at.z) < 2.4)) return at;
		}
		return { x: b.x + (b.radius + 2.4) * Math.cos(from), z: b.z + (b.radius + 2.4) * Math.sin(from) };
	};
	/** Gives each finished platform nobody is on to an idle tug: one moved to the front first, then whichever tug and platform are nearest, a long wait counting for a little. */
	const dispatch = () => {
		const idle = tugs.filter((tug, n) => tug.placed && tug.job < 0 && n !== 0);
		const open = [...orders].filter(([i]) => ready(i) && waiting(i) && i !== me.towing && !tugs.some((tug) => tug.job === i));
		while (idle.length && open.length) {
			let low = Infinity;
			let pick: [number, number] = [0, 0];
			idle.forEach((tug, a) => {
				open.forEach(([i, order], b) => {
					const p = raft.afloat(i);
					const score = Math.hypot(p.x - tug.x, p.z - tug.z) - 0.2 * Math.min(60, time - order.since - buildTime()) - (order.urgent ? 1000 : 0);
					if (score < low) {
						low = score;
						pick = [a, b];
					}
				});
			});
			const tug = idle.splice(pick[0], 1)[0];
			const order = open.splice(pick[1], 1)[0];
			if (!tug || !order) break;
			tug.job = order[0];
			tug.sent = false;
			tug.way = null;
			audio.horn({ x: tug.x, y: 0.3, z: tug.z });
		}
	};
	/** The next point for a tug to make for on its way to `goal`: between the decks, never over one. The way is kept until the goal moves or the raft changes. */
	const wayTo = (tug: Tug, goal: { x: number; z: number }) => {
		const w = tug.way;
		if (!w || w.stamp !== raft.stamp() || Math.hypot(w.gx - goal.x, w.gz - goal.z) > 0.6 || time - w.at > 1.5) {
			tug.way = { path: raft.lane(tug, goal), gx: goal.x, gz: goal.z, at: time, stamp: raft.stamp() };
		}
		const path = tug.way?.path ?? [];
		while (path.length > 1 && Math.hypot((path[0]?.x ?? 0) - tug.x, (path[0]?.z ?? 0) - tug.z) < 0.4) path.shift();
		return path.length > 1 ? (path[0] ?? goal) : goal;
	};
	/** How fast the colonist's parked tug is eased out of the way; seconds a tug tries for a line before it throws it from where it is; and seconds a finished platform lies with no tug to take it before the yard has it back. */
	const PARKED_YIELD = 1.4;
	const ORDER_TRIES = 20;
	const ORDER_WAIT = 180;
	/** A finished platform with no tug that could ever take it (the only tug is the colonist's own, and they have not put a line on it) is not left marked for ever: it is said, and then the yard takes it back and returns what was paid. */
	const overdue = (dt: number) => {
		const fleet = tugs.some((tug, n) => tug.placed && n !== 0);
		for (const [i, order] of [...orders]) {
			if (fleet || !ready(i) || !waiting(i) || i === me.towing) {
				order.idle = 0;
				order.warned = false;
				continue;
			}
			order.idle = (order.idle ?? 0) + dt;
			const label = PLATFORMS.find((k) => k.id === order.kind)?.label ?? "platform";
			if (order.idle > ORDER_WAIT * 0.5 && !order.warned) {
				order.warned = true;
				ui.news(`The ${label.toLowerCase()} is lying at the yard: take it in tow from your tug, or the yard has it back in ${Math.round(ORDER_WAIT - order.idle)} s`, "bad");
			}
			if (order.idle <= ORDER_WAIT || !raft.scrap(i)) continue;
			orders.delete(i);
			credits += order.paid;
			for (const [item, count] of order.bill ?? []) body.store.set(item, (body.store.get(item) ?? 0) + count);
			const back = quoteText({ held: order.bill ?? [], buy: order.paid });
			if (order.paid) ui.bump("credits");
			ui.news(back ? `Nobody put a line on the ${label.toLowerCase()}: the yard has taken it back · ${back} returned` : `Nobody put a line on the ${label.toLowerCase()}: the yard has taken it back`, "bad");
			audio.castOff();
			mark();
			dirty = true;
		}
	};
	const wakes = new Map<number, { x: number; z: number; heading: number; speed: number; trail: number }>();
	const sail = (dt: number) => {
		const b = raft.bounds();
		const lead = (i: number, by: number) => {
			const p = raft.afloat(i);
			const [dx, dz] = [b.x - p.x, b.z - p.z];
			const d = Math.hypot(dx, dz) || 1;
			return { x: p.x + (dx / d) * by, z: p.z + (dz / d) * by };
		};
		const docks = [...uses].filter(([i, use]) => use === "dock" && raft.state(i) === "moored").map(([i]) => i);
		const lying = raft.tows();
		if (orders.size) dispatch();
		if (orders.size) overdue(dt);
		tugs.forEach((tug, n) => {
			// Idle tugs tie up off the docks, one to a dock; the rest lie off the raft, spaced round it.
			const berth = 0.4 + n * ((2 * Math.PI) / Math.max(8, tugs.length));
			let goal = { x: b.x + (b.radius + 1.6) * Math.cos(berth), z: b.z + (b.radius + 1.6) * Math.sin(berth) };
			const pier = docks[n];
			if (pier !== undefined) {
				const at = raft.spot(pier);
				const d = Math.hypot(at.x - b.x, at.z - b.z) || 1;
				goal = { x: at.x + ((at.x - b.x) / d) * 1.7, z: at.z + ((at.z - b.z) / d) * 1.7 };
			}
			if (!tug.placed) {
				tug.placed = true;
				Object.assign(tug, raft.clearOfDecks(goal.x, goal.z), { heading: Math.atan2(goal.z - b.z, goal.x - b.x) + Math.PI / 2 });
				tug.boat.moveTo(tug.x, tug.z);
				tug.boat.face(-tug.heading);
			}
			// The colonist's own tug does nothing by itself, but comes when it is whistled for.
			const mine = n === 0;
			if (mine) {
				tug.job = -1;
				if (me.aboard === 0) return;
				if (!tug.called) {
					// Left lying, it is never in the way of the work: a tug on a job, a platform under way or one at the yard eases it aside.
					const [wasX, wasZ] = [tug.x, tug.z];
					// Left with way on (they jumped from her), she carries it and loses it, as she does with the engine stopped.
					const coasting = Math.abs(tug.speed) > 0.02 && tug.upset === undefined;
					if (coasting) {
						steer(tug, 0, 0, false, dt, 1, 1, VESSELS[me.vessel].answers);
						tug.boat.face(-tug.heading);
					} else tug.speed = 0;
					const ease = (other: { x: number; z: number }, room: number) => {
						const [ox, oz] = [tug.x - other.x, tug.z - other.z];
						const off = Math.hypot(ox, oz);
						if (off >= room) return;
						const [ux, uz] = off > 1e-3 ? [ox / off, oz / off] : [Math.cos(n * 2.4 + 1), Math.sin(n * 2.4 + 1)];
						const by = Math.min(room - off, PARKED_YIELD * dt);
						[tug.x, tug.z] = [tug.x + ux * by, tug.z + uz * by];
					};
					for (const other of tugs) if (other !== tug && other.placed && other.job >= 0) ease(other, TUG_APART + 0.5);
					for (const tow of lying) ease(tow, TUG_OFF_TOW + 0.6);
					const [freeX, freeZ] = [tug.x, tug.z];
					Object.assign(tug, raft.clearOfDecks(tug.x, tug.z));
					// A deck or the land in her way stops her.
					if (coasting && Math.hypot(tug.x - freeX, tug.z - freeZ) > 1e-3) tug.speed *= Math.max(0, 1 - 6 * dt);
					if ((ground(tug.x, tug.z) ?? -9) > -0.3) Object.assign(tug, { x: wasX, z: wasZ, speed: 0 });
					tug.boat.moveTo(tug.x, tug.z);
					tug.line.visible = false;
					return;
				}
				goal = tug.called;
			}
			// Wherever it was called to, it stops on open water, clear of every deck.
			if (mine) goal = raft.clearOfDecks(goal.x, goal.z, TUG_ROOM + 0.05);
			let straight: { x: number; z: number } | null = null;
			let job = tug.job;
			// Moored, sliding in or cancelled: the job is done.
			if (job >= 0 && (!orders.has(job) || raft.state(job) !== "towed" || job === me.towing)) job = tug.job = -1;
			let towing = false;
			if (job >= 0) {
				const p = raft.afloat(job);
				if (raft.waiting(job)) {
					// Come up to it and, once the yard is done with it, take up the tow.
					goal = lead(job, 1.6);
					const order = orders.get(job);
					if (order && ready(job)) order.tried = (order.tried ?? 0) + dt;
					// Kept off it too long by whatever lies between, the line is thrown from where the tug is.
					if (ready(job) && (Math.hypot(p.x - tug.x, p.z - tug.z) < 2.8 || (order?.tried ?? 0) > ORDER_TRIES)) raft.go(job);
				} else if (raft.remaining(job) < 2) {
					// Nearly there: let go of the line and stand clear while it slides in.
					job = tug.job = -1;
					tug.way = null;
				} else {
					straight = raft.ahead(job, 1.7);
					towing = true;
				}
			}
			const next = straight ?? wayTo(tug, goal);
			raft.makeWay(tug.x, tug.z, 1.7, job);
			const [dx, dz] = [next.x - tug.x, next.z - tug.z];
			const d = Math.hypot(dx, dz);
			const [fx, fz] = [tug.x, tug.z];
			// Easing in to where it is going, so it settles there and does not hunt.
			const pace = TUG_SPEED * (studied("tugs") ? RESEARCH_GIVES.tugs : 1) * (straight ? 1 : Math.min(1, 0.25 + Math.hypot(goal.x - tug.x, goal.z - tug.z) / 1.2));
			const step = Math.min(d, pace * dt);
			if (d > 1e-3) {
				tug.x += (dx / d) * step;
				tug.z += (dz / d) * step;
			}
			// Tugs keep off each other, passing on the same hand; one with a tow, or with the colonist at the wheel, holds its course.
			const slide = Math.hypot(goal.x - tug.x, goal.z - tug.z) > 1.5 ? 0.6 : 0;
			const apart = (other: { x: number; z: number }, room: number, share: number, salt: number) => {
				let [ox, oz] = [tug.x - other.x, tug.z - other.z];
				let off = Math.hypot(ox, oz);
				if (off >= room || share <= 0) return;
				if (off < 1e-3) [ox, oz, off] = [Math.cos(salt * 2.4), Math.sin(salt * 2.4), 1];
				const push = Math.min((room - off) * share, 4 * TUG_SPEED * dt);
				tug.x += (ox / off) * push - (oz / off) * push * slide;
				tug.z += (oz / off) * push + (ox / off) * push * slide;
			};
			tugs.forEach((other, k) => {
				if (other === tug || !other.placed) return;
				// The colonist's tug left lying gives way itself (above): a working tug is not held off by it.
				if (k === 0 && me.aboard !== 0 && !other.called && job >= 0) return;
				const theirs = (k === 0) || (other.job >= 0 && !raft.waiting(other.job));
				apart(other, TUG_APART, theirs && !towing ? 1 : towing && !theirs ? 0 : 0.5, n);
			});
			// It goes round platforms on the water, its own included, and never through one.
			for (const tow of lying) apart(tow, tow.i === job ? 1.35 : TUG_OFF_TOW, 1, n + tow.i);
			// Whatever it is doing, a tug never sails over a deck.
			Object.assign(tug, raft.clearOfDecks(tug.x, tug.z, TUG_ROOM));
			if (Math.hypot(tug.x - fx, tug.z - fz) > 1e-4) tug.heading = Math.atan2(tug.z - fz, tug.x - fx);
			tug.speed = dt > 0 ? Math.hypot(tug.x - fx, tug.z - fz) / dt : 0;
			tug.boat.moveTo(tug.x, tug.z, dt);
			// Called to someone on the land, it comes as far as the shore and waits there.
			if (mine && [0.6, 0].some((d) => (ground(tug.x + Math.cos(tug.heading) * d, tug.z + Math.sin(tug.heading) * d) ?? -9) > -0.3)) Object.assign(tug, { x: fx, z: fz, speed: 0, called: null });
			if (mine && tug.called && Math.hypot(tug.called.x - tug.x, tug.called.z - tug.z) < 0.3) tug.speed = 0;
			// The line shows once the tug has the tow.
			const p = towing ? raft.afloat(job) : null;
			tug.line.visible = p !== null;
			if (p) stretch(tug.line, tug.boat.stern(), { x: p.x, y: FREEBOARD + 0.05, z: p.z });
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
			if (n < 6) scene.wake(n, tug.x, tug.z, heading, (tug.depth ?? 0) > 0.15 || (tug.alt ?? 0) > 0 ? 0 : speed, trail);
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
		ui.news(effect.label, (effect.mood ?? 0) < 0 || (effect.income ?? 1) < 1 || (effect.fish ?? 1) < 1 || (effect.exports ?? 1) < 1 ? "bad" : "good");
	};
	/** How many households follow a trade, bigger houses counting for more. */
	const skilled = (trade: string) => [...homes.keys()].reduce((sum, house) => sum + (callingOf(house) === trade ? level(house) : 0), trade === "Scientist" ? STATION_SCIENTISTS * weight("station") : 0);
	const happy = () => {
		const moods = [...homes.values()].map((home) => home.mood);
		return moods.length > 0 && moodOf(moods.reduce((sum, m) => sum + m, 0) / moods.length) === "happy";
	};

	/** What each answer on the card that is up gives or takes in things. */
	let tellingItems: readonly (Partial<Record<ItemId, number>> | undefined)[] | null = null;
	const owed_ = (n: number) => (Object.entries(tellingItems?.[n] ?? {}) as [ItemId, number][]).filter(([, count]) => count < 0);
	/** Answers the card: what was picked is paid for, tried, remembered, and brought to bear. */
	const answerBeat = (n: number) => {
		const beat = telling;
		const choice = beat?.choices[n];
		if (!beat || !choice) return;
		const cost = mode.creative ? 0 : (choice.cost ?? 0);
		if (cost > credits || owed_(n).some(([id, count]) => have(id) < -count)) return audio.deny();
		credits -= cost;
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
			if (choice.gain && !mode.creative) {
				credits += choice.gain;
				ui.bump("credits");
			}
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
		areasStale = true;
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
					const cost = mode.creative ? 0 : (choice.cost ?? 0);
					const have = choice.needs ? skilled(choice.needs) : 0;
					return {
						label: choice.label,
						note: [choice.needs && `${Math.max(0, have)} ${choice.needs}${have === 1 ? "" : "s"} · ${Math.round(odds(have) * 100)}%`, choice.note, cost > 0 && `${cost} credits`].filter(Boolean).join(" · "),
						dim: cost > credits,
					};
				}),
			},
			answerBeat,
		);
	};
	/** Something found that has a few lines to read: it goes on a card when they next have a hand free. */
	let pendingLore: Lore | null = null;
	const tell = () => {
		// Nothing to read while a shark is coming: the card would sit over the fight. Nor over a tier's name.
		if (time < nextBeat || hunted || fight.cue || !pendingLore || tierSaying()) return;
		const lore = pendingLore;
		pendingLore = null;
		showBeat(loreBeat(lore));
	};

	const disaster = () => {
		nextDisaster = time + 240 + Math.random() * 200;
		const strain = weight("fish") + 2 * weight("mine") + 5 * sunken("rig").length - greenery() - 2 * reefs() - sunken("kelp").length;
		if (strain > 5 && Math.random() < 0.55) {
			audio.hungry();
			ui.banner("Ecosystem collapse");
			hang(COLLAPSE);
			return;
		}
		// A wave is seen before it is felt: a long white ridge out on the water, coming in.
		audio.horn();
		ui.news("Tidal wave on the horizon", "bad");
		omen = { since: time, from: Math.random() * Math.PI * 2 };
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
		const warned = weight("comms") > 0;
		let lost = 0;
		for (const [i, use] of [...uses]) {
			if (use === "bare" || i === quay || raft.state(i) !== "moored" || raft.around(i).length >= 4) continue;
			// A deck on a foundation rides it out.
			if (sunk.some((b) => b.kind === "foundation" && b.deck === i)) continue;
			if (Math.random() > (warned ? 0.1 : 0.28) * (weight("lighthouse") > 0 ? LIGHTHOUSE_WAVE : 1)) continue;
			if (level(i) > 1) fit(i, use, false, 0, level(i) - 1);
			else fit(i, "bare");
			lost++;
		}
		census();
		if (lost) {
			audio.castOff();
			ui.news(`${lost} lost to the wave`, "bad");
		} else ui.news("The wave passed", "good");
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
		// What is lit only once the light goes: the post on the home quay, the tug's bow lamp.
		if (night > 0.15) {
			const dim = Math.min(1, (night - 0.15) / 0.3);
			const at = raft.spot(quay);
			const power = flick(3) * dim;
			// The post on the home quay: home is a light to make for.
			list.push({ x: at.x + POST[0], y: FREEBOARD + 0.42, z: at.z + POST[1], r: 1.4 * power, g: 0.8 * power, b: 0.4 * power, reach: 1.4 });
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
		// The builder drones' floodlights, nearest first: what they work on is lit by them.
		if (dronesOpen()) list.push(...droneView.lamps(rovFleet, droneScene(0), 3));
		// The renderer takes eight: the nearest to the eye.
		const eye = scene.camera.position;
		list.sort((p, q) => Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) - Math.hypot(q.x - eye.x, q.y - eye.y, q.z - eye.z));
		cast.call(scene, list.slice(0, 8));
		litNow = list.length;
	};
	let litNow = 0;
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
		return {
			calm,
			light: {
				...look.light,
				sun: shade(look.light.sun, dim * dim),
				zenith: shade(look.light.zenith, dim),
				horizon: shade(look.light.horizon, dim),
			},
		};
	};

	const upgradeCost = (i: number) => Math.round((spec(uses.get(i) ?? "bare")?.cost ?? 0) * ([1.5, 3, 5, 8][level(i) - 1] ?? 8) * mode.prices);
	/** Who lives at a house, for their card. */
	/** How many times each household has been spoken to this session: they do not say the same thing twice running. */
	const turns = new Map<number, number>();
	const person = (house: number, mood: Mood) => {
		const trade = [...owners].find(([, owner]) => owner === house)?.[0];
		const job = (trade !== undefined && TRADES[uses.get(trade) ?? ""]) || callingOf(house);
		const label = grumble(mood, house);
		const turn = turns.get(house) ?? 0;
		turns.set(house, turn + 1);
		return { id: house, mood, label, name: nameOf(house), job, bio: [...bioOf(house)], says: sayingOf({ id: house, mood, label, job, turn, night: lit === "night" }) };
	};
	/** What a favour is told of the town and the asker. */
	const favourView = (house: number): FavourView => ({
		builds: Object.fromEntries(BUILDS.map((b) => [b.id, weight(b.id)])),
		items: Object.fromEntries(ITEM_IDS.map((id) => [id, have(id)])),
		residents: everyone(),
		tax,
		parkNear: raft.around(house).some((j) => uses.get(j) === "grass"),
	});
	/** Somebody spoken to may have a favour to ask, to thank for, or to have given up on. True if a card went up. */
	const favourTalk = (house: number, job: string, mood: Mood) => {
		if (telling || calling) return false;
		const view = favourView(house);
		const over = new Set(FAVOURS.filter((f) => ["done", "soured", "refused"].includes(story.choices[favourKey(f)] ?? "")).map((f) => f.id));
		const favour = favourFor(house, job, view, over);
		if (!favour) {
			// With nothing to ask, somebody now and then has a thing to hand over: one of the fragments that are given, not found.
			const gift = everyone() >= 2 && hash(house, turns.get(house) ?? 0) < 0.34 ? loreAt("gift", story.seen) : undefined;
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

	/** The town's books, for the labels. */
	const books = (): Books => ({
		town: townNow(),
		flow,
		tax,
		fishTax,
		mineTax,
		lift: bonus() * mode.wages,
		ripens: mode.grow / map.crops,
		harvest: ((HARVEST * mode.wages * tax) / 100) * bonus(),
	});
	/** What a tap at this pontoon would do, as the label says it, and the deck's numbers under it. */
	const offer = (i: number): { label: string; dim?: boolean; lines?: string[] } | null => {
		const state = raft.state(i);
		if (state !== "moored") return null;
		const use = uses.get(i) ?? "bare";
		const area = areas().get(i);
		const live = { holds: holds(i), street: onStreet.has(i), near: area?.near ?? 1, grid: area?.grid ?? true };
		const next = use !== "bare" && use !== "street" && use !== "dock" && level(i) < MAX_LEVEL && !mode.creative ? upgradeCost(i) : null;
		// Where the deck stands among the levels, for whoever is reading its numbers.
		const storey = isUpper(i) ? ["Upper deck: up the stair from the deck below"] : uppers.has(i) ? [`Under an upper deck: only builds up to ${shown(UPPER_CLEAR)} m tall, clear of the stair`] : [];
		if (tool === "dome") return { label: "Glass Dome", dim: true, lines: ["Tap open water beside the town: the dome stands under it"] };
		if (tool === "lower") {
			const why = lowerRefused(lower(i));
			return { label: mode.creative ? "Lower Deck" : `Lower Deck · ${tag("lower", lowerCost())}`, dim: why !== "" || !afford("lower", lowerCost()), lines: [why, seaLevels(lower(i)) ? `Level ${seaLevels(lower(i)) + 1} of rooms, ${shown(-seaFloor(seaLevels(lower(i)) + 1))} m down` : `A room under this deck, ${shown(-seaFloor(1))} m down`].filter(Boolean) };
		}
		if (tool === "upper") {
			const why = upperRefused(i);
			return { label: mode.creative ? "Upper Deck" : `Upper Deck · ${tag("upper", upperCost())}`, dim: why !== "" || !afford("upper", upperCost()), lines: [why].filter(Boolean) };
		}
		if (tool === "clear") {
			if (isUpper(i) && use === "bare") return { label: "Remove Upper Deck", lines: ["Takes the upper deck and its stair down", "Nothing is refunded"] };
			return use === "bare" || use === "street" || use === "dock" || i === quay ? null : { label: `Clear ${spec(use)?.label ?? ""}`, lines: ["Removes the build: the deck stays", "Nothing is refunded"] };
		}
		if (tool === "upgrade") {
			const b = spec(use);
			if (!b || use === "street" || use === "dock") return null;
			if (level(i) >= MAX_LEVEL) return { label: `${b.label} · Top level`, dim: true, lines: statLines(use, level(i), books(), live) };
			const why = refused(i, use, level(i) + 1);
			if (why) return { label: `Upgrade ${b.label}`, dim: true, lines: [why, ...storey] };
			return {
				label: mode.creative ? `Upgrade ${b.label}` : `Upgrade ${b.label} · ${tag(use, upgradeCost(i))}`,
				dim: !afford(use, upgradeCost(i)),
				lines: [`At level ${level(i) + 1}:`, ...statLines(use, level(i) + 1, books())],
			};
		}
		if (use === "bare") {
			const b = tool && !isPlatform(tool) && !isSeabed(tool) ? spec(tool) : null;
			if (!b) return { label: isUpper(i) ? "Upper deck" : "Bare deck", dim: true, lines: ["Pick a build from the Supplier, then tap here", ...storey, ...(isUpper(i) ? [`Takes: ${UPPER_BUILDS.filter((id) => allowed(spec(id) ?? {})).map((id) => spec(id)?.label).join(", ")}`, "Clear takes the upper deck down"] : [])] };
			const why = refused(i, b.id);
			if (why) return { label: b.label, dim: true, lines: [why, ...storey] };
			// What this very spot would do to it, and it to the decks beside.
			const view = previewOf(b.id, i, nodeList, serving, areas());
			const here = [...view.self.map((note) => note.text), ...view.others.map((other) => other.text)];
			return { label: mode.creative ? b.label : `${b.label} · ${tag(b.id, price(b))}`, dim: !afford(b.id, price(b)), lines: here };
		}
		const lines = [...statLines(use, level(i), books(), live, next), ...storey];
		// What it gets from where it stands, and from what: its neighbours first, its power line last.
		const notes = area?.notes ?? [];
		lines.unshift(...notes.filter((note) => note.from >= 0 || !note.good).map((note) => note.text));
		lines.push(...notes.filter((note) => note.from < 0 && note.good).map((note) => note.text));
		const have = stock.get(i) ?? 0;
		if (use === "fish") {
			lines.unshift(have >= holdOf(i) - 0.01 ? `Full: ${fmt(have)} of catch waiting, the rest is going to waste` : `Waiting: ${fmt(have)} of ${fmt(holdOf(i))} catch · worth ${catchPay(i)} credits now`);
			return { label: catchPay(i) >= 1 ? `Fish ${level(i)} · Collect ${catchPay(i)}` : `Fish ${level(i)}`, lines };
		}
		if (use === "mine") {
			const room = flow.store - ore;
			lines.unshift(have >= holdOf(i) - 0.01 ? `Heap full at ${fmt(have)} ore: digging has stopped` : `Heap: ${fmt(have)} of ${fmt(holdOf(i))} ore`);
			if (room < 0.5 && have >= 0.5) lines.unshift("Port store full: a Factory uses ore, Ports and Docks ship it");
			return { label: have >= 0.5 ? `Mining ${level(i)} · Collect ${fmt(Math.min(have, Math.max(0, room)))} ore` : `Mining ${level(i)}`, dim: have >= 0.5 && room < 0.5, lines };
		}
		if (use === "house") {
			const home = homes.get(i);
			const mood = moodOf(home?.mood ?? 0.7);
			const left = Math.max(0, Math.round(mode.patience - (home?.sad ?? 0)));
			lines.unshift(mood === "sad" ? `Sad: ${grumble(mood, i)} · leaves in ${left} s` : `${mood === "happy" ? "Happy" : "Fine"}: ${grumble(mood, i)}`);
			return { label: `House ${level(i)}`, lines };
		}
		if (use === "grass") return { label: `Park ${level(i)}${(parkBoost.get(i) ?? 1) > 1 ? ` · ×${parkBoost.get(i)}` : ""}`, lines };
		const crop = crops.get(i);
		if (crop) {
			if (crop.growth >= 1) return { label: `Farm ${level(i)} · Harvest`, lines };
			return { label: `Farm ${level(i)} · Water · ${Math.round(crop.growth * 100)}% ripe`, dim: time - crop.watered < WATER_EVERY, lines };
		}
		const b = spec(use);
		return b ? { label: use === "street" || use === "dock" ? b.label : `${b.label} ${level(i)}`, lines } : null;
	};

	const upperLines = () => [`A deck ${shown(UPPER_HEIGHT)} m over this one, on columns, with a stair: up to ${MOST_STOREYS} can be stacked`, "It is a deck: tap it to build on it", "Tap beside a deck in the air to build out sideways from it", `On top: ${UPPER_BUILDS.filter((id) => allowed(spec(id) ?? {})).map((id) => spec(id)?.label).join(", ")}`, `Underneath: only what stands up to ${shown(UPPER_CLEAR)} m tall and leaves the stair clear`, "The two levels are neighbours: power and effects pass between them", "Counts as a platform for anchors · two levels is the most"];
	const persist = () => {
		if (gone) return;
		const moored = (i: number) => raft.state(i) === "moored";
		const data: Save = {
			map: map.id,
			place,
			mode: mode.id,
			compact,
			credits,
			day,
			cycle,
			tax,
			fishTax,
			mineTax,
			site,
			berths: raft.berths().filter(([i]) => moored(i)),
			uses: [...uses].filter(([i]) => moored(i)),
			crops: [...crops].map(([i, crop]) => [i, Math.round(crop.growth * 100) / 100]),
			homes: [...homes].map(([i, home]) => [i, Math.round(home.mood * 100) / 100, Math.round(home.sad)]),
			owners: [...owners],
			seabed: sunk.map((b) => [b.kind, Math.round(b.wx * 100) / 100, Math.round(b.wz * 100) / 100, b.deck]),
			drift: [Math.round(adrift.x * 100) / 100, Math.round(adrift.z * 100) / 100],
			anchorsUp,
			uppers: [...uppers].filter(([j]) => stateOf(j) === "moored"),
			storeys: [...uppers.keys()].filter((j) => stateOf(j) === "moored" && storeys(j) > 1).map((j) => [j, storeys(j)] as [number, number]),
			air: [...air].filter(([v]) => uppers.has(v)).map(([v, at]) => [v, at.q, at.r] as [number, number, number]),
			sea: [...lowers].filter(([j]) => stateOf(j) === "moored").map(([j, fits]) => [j, [...fits]] as [number, string[]]),
			domes: [...domes.values()].map((d) => [d.q, d.r, d.level, d.fit] as [number, number, number, string]),
			kit: kitWorks.save(),
			bar: barSave(bar),
			rovs: rovFleet.save(),
			guide: [...guide],
			renown: renown.total(),
			relics: [...relics, ...feats],
			since: [...since].map(([key, at]) => [key, Math.round(at)] as [string, number]),
			firsts: [...firsts].filter(([j]) => uppers.has(j)),
			settlers,
			ore: Math.round(ore * 10) / 10,
			goods: Math.round(goods * 10) / 10,
			shipped: Math.round(shipped * 10) / 10,
			tier,
			built: [...builtOnce],
			marks: [marks.residents, marks.platforms],
			levels: [...levels],
			tugs: tugs.length,
			orders: [...orders].flatMap(([i, order]): [number, number, PlatformId, number, Bill?][] => {
				const at = raft.state(i) === "towed" ? raft.berthOf(i) : null;
				if (!at) return [];
				const [x, z] = [Math.round(at.x * 100) / 100, Math.round(at.z * 100) / 100];
				return [order.bill ? [x, z, order.kind, order.paid, order.bill] : [x, z, order.kind, order.paid]];
			}),
			unrest: [Math.round(churn * 100) / 100, Math.round(rested)],
			stock: [...stock].filter(([i, have]) => moored(i) && have > 0).map(([i, have]) => [i, Math.round(have * 10) / 10]),
			oil: sunk.map((b) => Math.round(b.held)),
			larder: Math.round(larder * 10) / 10,
			story: { seen: [...story.seen], choices: { ...story.choices } },
			fires: fires.filter((f) => f.until > clock()).map((f) => [Math.round(f.wx * 100) / 100, Math.round(f.wz * 100) / 100, Math.round(f.until)]),
			crates: [...lifted_],
			research: { done: [...research.done], doing: research.doing ? [research.doing.id, Math.round(research.doing.left)] : null },
			lent,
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
			record.summary = summarise();
		}
		world.shared = { credits, day, cycle, tier, renown: renown.total(), shipped: data.shipped, story: { seen: [...story.seen], choices: { ...story.choices } } };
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
		lives: kept?.lives ?? bodyAt(tier).life,
		breath: kept?.breath ?? bodyAt(tier).breath,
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
	/** What the body can do: what the base's tier gives it, with what is worn and what practice has added. */
	const kit = () => {
		const base = bodyAt(tier);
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
	/** What the player has learned, holds and wears. A save from before the tree keeps every build its tier has opened. */
	const living = createLiving({
		creative: mode.creative,
		climate: climate.id,
		tier: () => tier,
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
	};
	/**
	 * The world's first hour, while the base is still a Raft: as long as it lasts and one of its steps is left (todo.ts
	 * `FIRST_STEPS`), that step is what the goal line asks for, one at a time. The other standing goals are paid as
	 * they are met, and not listed.
	 */
	const FIRST_HOUR = 3600;
	const firstStep = () => {
		if (clock() >= FIRST_HOUR || tier >= 1) return null;
		const step = todo.list().find((one) => FIRST_STEPS.includes(one.id));
		return step ? { label: "", chapter: "First steps", items: [{ label: `${step.label} · ${step.done} / ${step.of}`, done: false }] } : null;
	};
	/** What stands between the player and something the Supplier sells: its plan is not learned ("Workbench"), or the base's tier is short ("Outpost"); "" when it is sold. */
	const lockOf = (what: string) => living.lock(what);
	const titleOf = (id: string) => [...BUILDS, ...PLATFORMS, ...SEABED].find((kind) => kind.id === id)?.label ?? ({ upper: "Upper Deck", lower: "Lower Deck", dome: "Glass Dome", base: "A second base", lane: "Shipping lanes", grass: "Park", yardTug: "A yard tug", dinghy: "Sailboat", sub: "Mini-sub", drone: "Builder drones" } as Record<string, string>)[id] ?? id;
	/**
	 * What something costs just now: its bill in things, of which what is held is paid in kind, and credits for the
	 * rest at the same share of its price. So a full store builds for nothing and a full purse builds without gathering.
	 */
	const quote = (what: string, cost: number) => {
		const bill: Bill = billFor(what, cost);
		const total = bill.reduce((sum, [, n]) => sum + n, 0);
		const held: Bill = bill.map(([id, n]): [ItemId, number] => [id, Math.min(n, have(id))]).filter(([, n]) => n > 0);
		const short = total - held.reduce((sum, [, n]) => sum + n, 0);
		return { held, buy: total ? Math.ceil((cost * short) / total) : 0 };
	};
	const quoteText = ({ held, buy }: { held: Bill; buy: number }) => [...(held.length ? [billText(held, climate.id)] : []), ...(buy ? [`${buy} credits`] : [])].join(" · ");
	const tag = (what: string, cost: number) => lockOf(what) || quoteText(quote(what, cost));
	const afford = (what: string, cost: number) => mode.creative || (!lockOf(what) && credits >= quote(what, cost).buy);
	/** Takes what something costs, already known to be affordable: nothing is said. */
	const charge = (what: string, cost: number) => {
		if (!cost || mode.creative) return;
		const asked = quote(what, cost);
		for (const [id, n] of asked.held) draw(id, n);
		credits -= asked.buy;
	};
	/** What the last thing paid for took: the things, to give back if it is undone, and the credits. */
	let paidLast: { bill: Bill; credits: number } = { bill: [], credits: 0 };
	/** Pays for something: what is held of its materials out of the store and the bag, and credits for the rest. False, and said, if it cannot be met. */
	const pay = (what: string, cost: number, x: number, y: number) => {
		paidLast = { bill: [], credits: 0 };
		if (!cost || mode.creative) return true;
		const lock = lockOf(what);
		if (lock) {
			audio.deny();
			ui.float(lock === "Workbench" ? `${titleOf(what)}: learn it at the workbench` : `${titleOf(what)}: at ${lock}`, x, y, "bad");
			return false;
		}
		const asked = quote(what, cost);
		if (credits < asked.buy) {
			audio.deny();
			ui.float(`Short ${asked.buy - Math.floor(credits)} credits`, x, y, "bad");
			ui.bump("credits");
			return false;
		}
		for (const [id, n] of asked.held) draw(id, n);
		credits -= asked.buy;
		if (asked.buy) ui.bump("credits");
		paidLast = { bill: asked.held, credits: asked.buy };
		ui.float(`−${quoteText(asked)}`, x, y);
		return true;
	};
	/** The world's clock in seconds, for what comes back in time. */
	const clock = () => day * dayLength() + secondsInto(cycle);
	/** The deck the colonist stands on, when they stand on one. */
	const standing = () => (me.wet || me.ashore || me.aboard >= 0 || me.level || me.stair || me.move || me.cellar ? -1 : raft.nearestDeck(me.x, me.z).i);
	const atHarbour = () => {
		const use = uses.get(standing());
		return use === "port" || use === "dock";
	};
	const sellsFor = (id: ItemId) => Math.max(1, Math.round(itemPrice(id) * mode.wages));
	/** A village that buys, when the colonist is standing in one: the bag sells there as it does at a Port, at the village's prices. */
	const atMarket = () => (me.ashore && me.aboard < 0 ? life.market() : null);
	/** Everything in the bag goes into the store: only at a Port or a Dock. */
	const stow = () => {
		if (!(atHarbour() || atLocker() || atCache()) || carried() === 0) return audio.deny();
		const n = carried();
		hand.play("reach", 0.4);
		for (const [id, count] of body.bag) body.store.set(id, (body.store.get(id) ?? 0) + count);
		body.bag.clear();
		audio.dock();
		craneUntil = time + 16;
		ui.news(`Stowed ${n} · store holds ${stored()}`, "good");
		dirty = true;
	};
	/** Sells `n` of something at a Port or a Dock, from the bag and the store. */
	const sell = (id: ItemId, n: number) => {
		const market = atHarbour() ? null : atMarket();
		if (!(atHarbour() || market) || mode.creative) return audio.deny();
		const sold = draw(id, Math.min(n, have(id)), !market);
		if (!sold) return audio.deny();
		const each = market ? market.pays(id) : sellsFor(id);
		if (!market) craneUntil = time + 16;
		credits += sold * each;
		ui.float(`+${sold * each}`, size.width / 2, size.height * 0.55, "good");
		ui.bump("credits");
		audio.coin();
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
			return ui.news(me.ashore ? "Nothing to eat: look for fruit" : "Nothing to eat: cast a net from the quay with F", "bad");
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
	/** Whether a hull is in the way at a point on the water: a full deck's float is, a pier or a causeway is not. */
	const hullAt = (x: number, z: number) => {
		const deck = raft.nearestDeck(x, z);
		const use = uses.get(deck.i);
		return deck.d < 0.97 && use !== "dock" && use !== "street";
	};
	/** Hangs every ladder where it is now marked. */
	const hangLadders = () => {
		laddersStale = false;
		for (const i of [...ladderOf.keys()]) if (stateOf(i) !== "moored") ladderOf.delete(i);
		models.ladders([...ladderOf].map(([i, edge]) => ({ ...spotOf(i), edge })));
		strewFirst();
	};
	/**
	 * A new world's first driftwood: three pieces afloat within ten metres of the home quay's ladder, where the first
	 * swim begins and ends. Where they were laid is kept with the world, so they are the same finds every time it is
	 * opened; a world begun before there were any has none.
	 */
	let strewn = false;
	const strewFirst = () => {
		if (strewn) return;
		strewn = true;
		if (world.flotsam === undefined) {
			const edge = ladderOf.get(quay);
			world.flotsam = [];
			if (!save && world.bases.length === 1 && day === 1 && edge !== undefined) {
				const [c, a] = [spotOf(quay), (edge * Math.PI) / 3];
				const foot = { x: c.x + LADDER_FOOT * Math.cos(a), z: c.z + LADDER_FOOT * Math.sin(a) };
				for (const [r, turn] of [[0.45, 0], [0.62, 0.55], [0.75, -0.5], [0.7, 0.2], [0.55, -0.9], [0.6, 1]] as const) {
					const at = { x: foot.x + r * Math.cos(a + turn), z: foot.z + r * Math.sin(a + turn) };
					if (world.flotsam.length < 3 && raft.nearestDeck(at.x, at.z).d > 1.12 && ground(at.x, at.z) === null) world.flotsam.push([Math.round((at.x + adrift.x) * 100) / 100, Math.round((at.z + adrift.z) * 100) / 100]);
				}
			}
			dirty = true;
		}
		finds.strew(world.flotsam.map(([x, z]) => ({ x, z })));
	};
	/** The rail the colonist is at, if it has open water beyond: where a hop over it would land them. */
	const vaultSpot = () => {
		if (me.stair || me.wet || me.ashore || me.cellar) return null;
		const j = me.level ? me.on : raft.nearestDeck(me.x, me.z).i;
		if (j < 0 || stateOf(j) !== "moored") return null;
		// Out on what has been built past a deck's edge there is no rail of that deck's to vault.
		if (!me.level && raft.nearestDeck(me.x, me.z).d > 1.05) return null;
		const c = spotOf(j);
		const use = uses.get(j) ?? "bare";
		const sides = hull.beside(j);
		let best = -1;
		let most = me.level ? 0.5 : use === "street" ? 0.25 : 0.5;
		for (let n = 0; n < 6; n++) {
			if ((sides[n] ?? -1) >= 0) continue;
			const d = (me.x - c.x) * Math.cos((n * Math.PI) / 3) + (me.z - c.z) * Math.sin((n * Math.PI) / 3);
			if (d > most) [best, most] = [n, d];
		}
		if (best < 0) return null;
		const a = (best * Math.PI) / 3;
		// Just clear of the rail from where they stand, not out from the deck's middle.
		const along = -(me.x - c.x) * Math.sin(a) + (me.z - c.z) * Math.cos(a);
		const spot = { x: c.x + 1.28 * Math.cos(a) - along * Math.sin(a) * 0.8, z: c.z + 1.28 * Math.sin(a) + along * Math.cos(a) * 0.8 };
		const land = ground(spot.x, spot.z);
		if (raft.nearestDeck(spot.x, spot.z).d < 1 || (land !== null && land > -0.3)) return null;
		return { ...spot, high: me.level > 0, dock: use === "dock" };
	};
	/** The edge of what has been built of modules, with open water beyond the way the colonist is going or facing: where stepping off it lands them. */
	const ledgeSpot = () => {
		if (me.stair || me.wet || me.ashore || me.cellar || me.level || !kitWorks.size() || FREEBOARD + me.y < 0.05) return null;
		const on = kitWorks.underfoot(me.x, me.z, FREEBOARD + me.y, GRID);
		if (on.top === null || Math.abs(on.top - (FREEBOARD + me.y)) > 0.05) return null;
		const going = Math.hypot(me.wx, me.wz) > 0.05;
		const yaw = follow.yaw();
		const [dx, dz] = going ? [me.wx / Math.hypot(me.wx, me.wz), me.wz / Math.hypot(me.wx, me.wz)] : [-Math.cos(yaw), -Math.sin(yaw)];
		const spot = { x: me.x + dx * 0.22, z: me.z + dz * 0.22 };
		// Open water there: no deck, no land, and nothing built at any height they could land on.
		const land = ground(spot.x, spot.z);
		if (raft.nearestDeck(spot.x, spot.z).d < 1.05 || (land !== null && land > -0.3)) return null;
		for (const d of [0.08, 0.15, 0.22]) {
			const [x, z] = [me.x + dx * d, me.z + dz * d];
			if (d > 0.1 && kitWorks.stackAt(x, z, GRID).some((y) => y >= -2)) return null;
		}
		return { ...spot, high: me.y > 0.3 };
	};
	/** Over the side. From a deck's rail, an upper deck's or the tug's, into the water beside it. */
	const jump = () => {
		const tug = tugs[me.aboard];
		let spot: { x: number; z: number; high: boolean } | null = null;
		if (below) return audio.deny();
		// The way they were going and how fast, on their feet or with the boat under them: it goes over the side with them.
		let [wayX, wayZ] = [me.wx, me.wz];
		if (tug) {
			const side = raft.clearOfDecks(tug.x - Math.sin(tug.heading) * 0.75, tug.z + Math.cos(tug.heading) * 0.75, 1.1);
			const land = ground(side.x, side.z);
			if (land !== null && land > -0.3) return audio.deny();
			spot = { ...side, high: false };
			const going = tug.upset === undefined ? tug.speed : 0;
			[wayX, wayZ] = [Math.cos(tug.heading) * going, Math.sin(tug.heading) * going];
			// Off a boat under way they come down further along, where her way has taken them, if that is open water too.
			const on = Math.sign(going) * Math.min(1.4, Math.abs(going) * 0.3);
			const along = raft.clearOfDecks(side.x + Math.cos(tug.heading) * on, side.z + Math.sin(tug.heading) * on, 1.1);
			if (Math.abs(on) > 0.05 && (ground(along.x, along.z) ?? -9) <= -0.3 && Math.hypot(along.x - side.x - Math.cos(tug.heading) * on, along.z - side.z - Math.sin(tug.heading) * on) < 0.05) spot = { ...along, high: false };
			unhook();
			// She is left with her way on, and loses it as a boat does with nobody at the wheel; one that has gone over lies where she is.
			Object.assign(tug, { speed: going, turn: 0, kx: 0, kz: 0, called: null });
			me.aboard = -1;
			ui.helm(null);
		} else spot = vaultSpot() ?? ledgeSpot();
		if (!spot) return audio.deny();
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
				Object.assign(me, { x: to.x, z: to.z, wet: true, ashore: false, depth: to.high ? 0.9 : 0.4, rising: true, level: 0, on: -1, y: 0, stair: null, eye: -0.3, vx: dx * keep, vy: to.high ? -0.8 : -0.3, vz: dz * keep });
				bodies.breathe(to.x, -0.2, to.z, to.high ? 12 : 7);
				audio.plunge(to.high ? 1.6 : 1);
				scene.ripple(to.x, to.z, to.high ? 1.8 : 1);
			},
		};
	};
	/** The nearest way out of the water: a ladder, a dock, or the colonist's own tug. `d` is how far off it is. */
	const wayOut = (tugToo = true) => {
		let best: { kind: "ladder" | "dock" | "tug"; x: number; z: number; d: number; to: { x: number; z: number }; dock: boolean } | null = null;
		const offer = (kind: "ladder" | "dock" | "tug", x: number, z: number, to: { x: number; z: number }, reach: number) => {
			const d = Math.max(0, Math.hypot(me.x - x, me.z - z) - reach);
			if (!best || d < best.d) best = { kind, x, z, d, to, dock: kind === "dock" };
		};
		for (const [i, edge] of ladderOf) {
			if (stateOf(i) !== "moored") continue;
			const c = spotOf(i);
			const [ux, uz] = [Math.cos((edge * Math.PI) / 3), Math.sin((edge * Math.PI) / 3)];
			offer("ladder", c.x + LADDER_FOOT * ux, c.z + LADDER_FOOT * uz, { x: c.x + LADDER_HEAD * ux, z: c.z + LADDER_HEAD * uz }, CLIMB_REACH);
		}
		for (const [i, use] of uses) {
			if (use !== "dock" || raft.state(i) !== "moored") continue;
			const c = raft.spot(i);
			const d = Math.hypot(me.x - c.x, me.z - c.z) || 1;
			offer("dock", c.x, c.z, { x: c.x + ((me.x - c.x) / d) * 0.7, z: c.z + ((me.z - c.z) / d) * 0.7 }, DOCK_REACH);
		}
		const own = tugs[0];
		if (tugToo && own?.placed) offer("tug", own.x, own.z, { x: own.x, z: own.z }, TUG_REACH);
		return best as { kind: "ladder" | "dock" | "tug"; x: number; z: number; d: number; to: { x: number; z: number }; dock: boolean } | null;
	};
	/** Up a ladder, onto a dock or aboard the tug. */
	const climbOut = (out: NonNullable<ReturnType<typeof wayOut>>) => {
		const own = tugs[0];
		const aboard = out.kind === "tug" && own;
		const to = aboard
			? { x: own.x + Math.cos(own.heading) * 0.32, y: raft.heightAt(own.x, own.z, 1) + 0.62, z: own.z + Math.sin(own.heading) * 0.32 }
			: { x: out.to.x, y: raft.deckLift(out.to.x, out.to.z) + FREEBOARD + EYE + (out.dock ? DOCK_DECK : 0), z: out.to.z };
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
					Object.assign(own, raft.clearOfDecks(own.x, own.z, TUG_ROOM + 0.05), { speed: 0, turn: 0, kx: 0, kz: 0, called: null });
					follow.face(own.heading, helmOf(me.vessel).look);
				} else Object.assign(me, { x: out.to.x, z: out.to.z });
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
		const find = withinReach();
		if (!find) {
			hand.play("reach", 0.3);
			return audio.deny();
		}
		if (find.lies === "shoal" && time - me.netted < netWait()) return audio.deny();
		if (carried() >= kit().carry) {
			audio.deny();
			return ui.news("The bag is full: stow it at a Port or a Dock", "bad");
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
	/** A life is lost. The screen goes dark; they wake on the home quay with half of what was in the bag, or it is over. */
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
			// The last life: fished out by the town's tug and put back on the home quay, the bag gone and the town's purse lighter. Nothing ends.
			const fine = mode.creative ? 0 : Math.min(FINE_MOST, Math.ceil(credits * FINE));
			credits -= fine;
			body.lives = kit().life;
			ui.bump("credits");
			ui.news(fine ? `Rescued by the tug · The bag is lost · ${fine} credits` : "Rescued by the tug · The bag is lost", "bad");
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
		syncKit();
	};
	/** Puts the colonist on the home quay, looking at their town from close by. */
	// ── Fuel: what each boat runs on, what the quay has in its tank, and the cans carried (fuel.ts) ─────────────────────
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
	/** Litres of each fuel in the quay's tank, and full jerrycans carried. */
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
		const home = raft.spot(quay);
		Object.assign(me, { x: home.x + 0.45, z: home.z + 0.45, aboard: -1, towing: -1, ix: 0, iy: 0, level: 0, on: -1, y: 0, stair: null, wet: false, depth: 0, ashore: false, up: 0, rising: false, towed: false, move: null, trip: false });
		Object.assign(me, { vx: 0, vy: 0, vz: 0, wx: 0, wz: 0, work: null, trawl: false, lift: null, asleep: -1 });
		me.mesh ??= bodies.body(undefined, lookOf(skin));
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
			Object.assign(own, raft.clearOfDecks(x, z, TUG_ROOM + 0.05), { heading: depth, placed: true, speed: 0, turn: 0, kx: 0, kz: 0, called: null });
			own.boat.moveTo(own.x, own.z);
			own.boat.face(-own.heading);
			me.aboard = 0;
			follow.face(own.heading, helmOf(me.vessel).look);
		} else if (where === 2 && land !== null && land >= WADE) Object.assign(me, { x, z, ashore: true });
		else if (!hullAt(x, z) || depth >= HULL) Object.assign(me, { x, z, wet: true, depth: where === 1 ? depth : 0 });
	}
	// Platforms that were on order when the game was saved are back on the water by the quay, built and waiting.
	for (const [x, z, kind, paid, bill] of save?.orders ?? []) {
		const slot = raft.openBerths().find((open) => Math.hypot(open.x - x, open.z - z) < 0.2);
		const i = slot ? raft.launch(yardSpot()) : -1;
		if (slot && i >= 0 && raft.moorAt(i, slot.q, slot.r)) orders.set(i, { since: -1e6, kind, paid, urgent: false, bill });
	}
	if (orders.size) mark();
	/** Shows where the platform on the line would go if let go now: a post in that berth and a line to it. */
	const aim = () => {
		const target = me.towing >= 0 ? raft.dropTarget(me.towing, towReach()) : null;
		const key = target ? `${target.q},${target.r}` : "";
		if (key !== me.aim) {
			me.aim = key;
			structures.clear(AIM);
			if (target) structures.raise(AIM, target, AIM_PRISM, time, true);
		}
		aimLine.visible = target !== null;
		if (target) stretch(aimLine, { x: me.tow.x, y: FREEBOARD + 0.08, z: me.tow.z }, { x: target.x, y: 0.12, z: target.z });
		return target;
	};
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
	// The stair, as lengths along it.
	const flights = STAIR.slice(1).map((to, n) => Math.hypot(to[0] - (STAIR[n]?.[0] ?? 0), to[1] - (STAIR[n]?.[1] ?? 0)));
	const stairLength = flights.reduce((sum, d) => sum + d, 0);
	/** Where a walker `s` metres up the stair is: from the deck's middle, with the stair on edge 0. */
	const stairAt = (s: number) => {
		let left = Math.min(stairLength, Math.max(0, s));
		for (let n = 0; n < flights.length; n++) {
			const long = flights[n] ?? 0;
			if (left <= long || n === flights.length - 1) {
				const [a, b] = [STAIR[n] as readonly [number, number, number], STAIR[n + 1] as readonly [number, number, number]];
				const u = long ? Math.min(1, left / long) : 0;
				return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, y: a[2] + (b[2] - a[2]) * u, seg: n, turn: Math.atan2(b[1] - a[1], b[0] - a[0]) };
			}
			left -= long;
		}
		return { x: 0, z: 0, y: 0, seg: 0, turn: 0 };
	};
	/** A point measured from deck `j`'s middle with its stair on edge 0, and back again. */
	const onDeck = (j: number, x: number, z: number) => {
		const c = spotOf(j);
		const a = ((uppers.get(j) ?? 0) * Math.PI) / 3;
		const [dx, dz] = [x - c.x, z - c.z];
		return { x: dx * Math.cos(a) + dz * Math.sin(a), z: -dx * Math.sin(a) + dz * Math.cos(a) };
	};
	const offDeck = (j: number, x: number, z: number) => {
		const c = spotOf(j);
		const a = ((uppers.get(j) ?? 0) * Math.PI) / 3;
		return { x: c.x + x * Math.cos(a) - z * Math.sin(a), z: c.z + x * Math.sin(a) + z * Math.cos(a) };
	};
	/**
	 * Which stack's deck a walker on the colonist's level stands on at a point, or -1 if there is no floor there: the
	 * deck they are on or one beside it at the same height, inside its rail (but out to the very edge where another deck
	 * carries on from it), and not in a stair's well.
	 */
	const levelBase = (x: number, z: number) => {
		if (!me.level || me.on < 0) return -1;
		const near = [me.on, ...besideOf(me.on).filter((k) => k >= 0 && has(k, me.level))];
		let best = -1;
		let d = Infinity;
		for (const k of near) {
			const c = spotOf(k);
			const far = Math.hypot(c.x - x, c.z - z);
			if (far < d) [best, d] = [k, far];
		}
		if (best < 0 || !has(best, me.level)) return -1;
		const l = onDeck(best, x, z);
		// A deck built out sideways has no stair, so no well in its planks.
		const welled = !(air.has(best) && me.level === firstOf(best));
		if (welled && l.x > WELL.x0 && l.x < WELL.x1 && l.z > WELL.z0 && l.z < WELL.z1) return -1;
		if (inHex(l.x, l.z, UPPER_WALK / 0.866)) return best;
		if (!inHex(l.x, l.z, 1.02)) return -1;
		// Past the line of the rail: only where a deck at this height lies across that edge.
		return besideOf(best).some((k) => k >= 0 && has(k, me.level) && Math.hypot(spotOf(k).x - x, spotOf(k).z - z) < 1.14) ? best : -1;
	};
	/** Whether a walker on deck `j`'s upper deck can stand at a point: inside its rail, and not in the stair's well. */
	const upperFloor = (j: number, x: number, z: number) => {
		const l = onDeck(j, x, z);
		return inHex(l.x, l.z, UPPER_WALK / 0.866) && !(l.x > WELL.x0 && l.x < WELL.x1 && l.z > WELL.z0 && l.z < WELL.z1);
	};
	/** How far from a deck's middle a hull's bow, middle or stern is stopped: the deck's corners, and half a boat's beam. */
	const DECK_TOUCH = 1.12;
	/** How far the bow and the stern of each boat are from its middle, as each is drawn (see `scaleOf`). */
	const HULL_HALF: Record<VesselId, number> = { tug: 0.56, dinghy: 0.17, skiff: 0.2, speedboat: 0.31, jetski: 0.14, sub: 0.23, plane: 0.45 };
	// ── Free building: modules on a grid, set down by hand (blocks.ts), in structures each on a grid of its own (works.ts)
	const kitWorks = createWorks(save?.kit);
	/** Where a structure's grid lies (works.ts): the first's is the town's own. */
	const frameOf = (s: number): Frame => kitWorks.get(s)?.frame ?? BASE_FRAME;
	/** What the parts give the town, worked out again only when one is put or taken, or a room under a deck is; a bunk more or less is a resident more or less. */
	let builtAt = -1;
	let built = builtNow();
	builtNow = () => {
		if (kitWorks.stamp() === builtAt) return built;
		builtAt = kitWorks.stamp();
		const s = kitWorks.systems();
		const beds = built.beds;
		// The rooms under the decks: a bunk room sleeps four, and a garden grows greens under its lamps, a kilo and more a day for six kWh.
		const sea = [...[...lowers].filter(([j]) => stateOf(j) === "moored").flatMap(([, fits]) => fits), ...[...domes.values()].map((d) => d.fit)];
		const count = (fit: SeaFit) => sea.filter((f) => f === fit).length;
		const sleeps = s.beds + 4 * count("bunks");
		built = { ...kitSupply({ ...s, used: s.used + 6 * count("garden"), foodPowered: s.foodPowered + 1.2 * count("garden"), beds: sleeps }), beds: sleeps };
		if (sleeps !== beds) census();
		return built;
	};
	/**
	 * The grid lies still in the town's own frame; what is built on it is laid over the swell (as the decks ride it,
	 * without the chop on an ordinary sea): every point of it lifted by the water under it, so a pontoon, a wave float or
	 * a mussel line out over the water goes with the water there.
	 */
	const GRID = { x: 0, z: 0 };
	const gridAt = (() => {
		const c = raft.spot(quay);
		return { x: c.x, z: c.z };
	})();
	/** How far the swell lifts what is built on the grid at a point: the water just under it, as the decks ride it. */
	const blockLift = (x = gridAt.x, z = gridAt.z, y = 0) => raft.heightAt(x, z, raft.deckChop()) * drapedShare(y);
	/**
	 * How far the swell lifts what the colonist stands on, where they stand: a deck on the water rides its own middle
	 * and tilts across; a deck built out in the air rides the middle of its own cell, not the nearest deck's on the
	 * water; and what is built of modules rides as one piece with the grid. Feet stay on the planks they are on.
	 */
	const footLift = (x = me.x, z = me.z) => {
		if (me.level) {
			const j = levelBase(x, z);
			if (j >= 0 && air.has(j)) {
				const c = spotOf(j);
				return raft.deckLiftAt(c.x, c.z, x, z);
			}
		} else if (!me.cellar && kitWorks.size() && (me.y > 0.01 || me.y < -0.01 || raft.nearestDeck(x, z).d >= 1.02)) {
			const under = kitWorks.underfoot(x, z, FREEBOARD + me.y, GRID);
			if (under.top !== null && Math.abs(under.top - (FREEBOARD + me.y)) < 0.05) return blockLift(x, z, under.top);
		}
		return raft.deckLift(x, z);
	};
	// A part's own colours are on its corners (`aShade`); the paint the builder gave it is on each one set down (`aTint`).
	const blockShader = scene.shader(vertexDraped(DECK_CHOP).replace("attribute vec3 aTint;", "attribute vec3 aTint;\nattribute vec3 aShade;").replace("vTint = aTint;", "vTint = aTint * aShade;"), FRAGMENT);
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
			return { x: b.x + adrift.x, z: b.z + adrift.z, here: standing() >= 0 };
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
		credits: () => (mode.creative ? null : Math.floor(credits)),
		pay: (amount) => {
			if (mode.creative) return true;
			if (credits < amount) return false;
			credits -= amount;
			ui.bump("credits");
			dirty = true;
			return true;
		},
		earn: (amount) => {
			credits += amount;
			ui.bump("credits");
			dirty = true;
		},
		price: (item) => sellsFor(item),
		itemName: (item, n) => itemName(item, n),
		// Anything the base has by that name: a deck put to that use, a module built on the grid, a plan learned.
		built: (what) => [...uses.values()].filter((use) => (use as string) === what).length + kitWorks.all().filter((part) => part.id === what).length + (living.owned(what) ? 1 : 0),
		tier: () => tier + 1,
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
		busy: () => !!telling || !!fade || calling || tierSaying(),
		// The settlers wait until the base is more than a Raft, or the first night is behind it (the first day is day 1), for a quiet moment a little way into a sitting, and say nothing where they are asked to keep quiet.
		settlersAsk: () => (tier >= 1 || day >= 2) && time > 40 && QUERY.get("settlers") !== "quiet",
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
	let grownNow: { x: number; z: number; floor: number; stage?: number }[] = [];
	/** Where each of the other players' names stood when they were last drawn. */
	let peerNames: { name: string; x: number; y: number; z: number }[] = [];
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
			// What has grown on the town's own modules, seen out of the panes.
			for (const st of grownNow) {
				const id = (st.stage ?? 0) >= 3 ? (WARM ? "coral" : "kelp") : (st.stage ?? 0) >= 2 ? "mussel" : null;
				if (id) list.push({ x: st.x, y: st.floor + 0.25, z: st.z, size: 0.45, reach: TELESCOPE.murk, what: { name: guideName(id), guide: id, fact: factOf(id) } });
			}
			list.push({ x: wreckAt.x - adrift.x, y: floorAt(wreckAt.x, wreckAt.z) + 0.4, z: wreckAt.z - adrift.z, size: 1.5, reach: TELESCOPE.murk, what: { name: "The barge" } });
			return list;
		}
		// What there is to take, adrift or ashore: not what lies on the bottom.
		for (const find of finds.around(wx, wz, TELESCOPE.near, ["float", "land", "shoal"]).slice(0, 80)) {
			list.push({ x: find.x - adrift.x, y: Math.max(find.y, 0), z: find.z - adrift.z, size: find.lies === "shoal" ? 0.35 : 0.05, reach: TELESCOPE.near, what: { name: find.lies === "shoal" ? "Shoal" : itemName(find.item, find.gives), ...(find.lies === "shoal" ? { tag: "shoal" } : {}) } });
		}
		for (const peer of peerNames) list.push({ x: peer.x, y: peer.y - 0.25, z: peer.z, size: 0.3, reach: TELESCOPE.far, what: { name: peer.name } });
		// Boats: their own lying off, the rest of their fleet and the villages' boats.
		const own = tugs[0];
		if (own?.placed && me.aboard < 0) list.push({ x: own.x, y: 0.1, z: own.z, size: 0.3, reach: TELESCOPE.far, what: { name: `Your ${VESSELS[me.vessel].name.toLowerCase()}` } });
		for (const spare of spares) list.push({ x: spare.x - adrift.x, y: 0.1, z: spare.z - adrift.z, size: 0.3, reach: TELESCOPE.far, what: { name: VESSELS[spare.kind].name, tag: "boat", key: `spare:${spare.kind}:${Math.round(spare.x)}:${Math.round(spare.z)}` } });
		for (const boat of [...villageViews.values()].flatMap((one) => one.people.boats())) list.push({ x: boat.x - adrift.x, y: 0.1, z: boat.z - adrift.z, size: 0.25, reach: TELESCOPE.far, what: { name: VESSELS[boat.kind].name, tag: "boat", key: boat.id } });
		for (const sight of life.sights()) list.push({ x: sight.x - adrift.x, y: sight.y, z: sight.z - adrift.z, size: sight.size, reach: TELESCOPE.far, what: { name: sight.name, tag: "boat", key: sight.name } });
		// The places: the villages, the other bases, and the buoys over the sites not yet taken.
		for (const { village } of villages.near(wx, wz, TELESCOPE.far)) list.push({ x: village.x - adrift.x, y: 0.3, z: village.z - adrift.z, size: village.extent, reach: TELESCOPE.far + village.extent, what: { name: village.name } });
		for (const { base, n } of others()) {
			const at = whereIs(n);
			list.push({ x: at.x - adrift.x, y: 0.3, z: at.z - adrift.z, size: at.radius, reach: TELESCOPE.far, what: { name: base.name, fact: goodFor(base.at) } });
		}
		host.sites.forEach((site, n) => {
			if (!siteTaken(n)) list.push({ x: site.x - adrift.x, y: 0.4, z: site.z - adrift.z, size: 0.5, reach: TELESCOPE.far, what: { name: `Site ${n + 1}`, fact: goodFor(site) } });
		});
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
			if (found?.what.guide && !guide.has(found.what.guide) && !telling && !fade && !tierSaying()) enter(found.what.guide, { x: size.width / 2, y: size.height / 2 + field(size.width, size.height, scene.camera.fov).r * 0.6 });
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
	/** When what is under the water went under: what grows on the domes and rooms grows from then. */
	const since = new Map<string, number>(save?.since ?? []);
	let reefAt = -1;
	/**
	 * Tells the seabed what is built under the water round the town, and how far each is grown over, so that fish
	 * gather round it and things grow on it (the artificial-reef effect): each dome, each deck's stack of rooms, and the
	 * hulls of the decks that have none hung under them.
	 */
	const gatherReef = () => {
		const now = worldClock();
		const grown = (key: string) => {
			if (!since.has(key)) since.set(key, now);
			const stage = growthStage((now - (since.get(key) ?? now)) / DAY_SECONDS);
			for (const id of grownAt(stage, WARM)) enter(id);
			return stage;
		};
		const kept = new Set<string>();
		const list: Parameters<typeof seabed.gather>[0][number][] = [];
		for (const d of domes.values()) {
			const key = `dome:${d.q},${d.r}`;
			kept.add(key);
			const at = bare.slot(d.q, d.r);
			const open = EDGE_CELLS.map(([dq, dr]) => bare.at(d.q + dq, d.r + dr) < 0 && !domes.has(`${d.q + dq},${d.r + dr}`) && ![...air.values()].some((c) => c.q === d.q + dq && c.r === d.r + dr));
			list.push({ kind: "dome", x: at.x, z: at.z, floor: FREEBOARD + seaFloor(d.level), joins: [joinsAt(d.q, d.r, d.level)], stage: grown(key), open });
		}
		for (const [j, fits] of lowers) {
			if (stateOf(j) !== "moored") continue;
			const key = `sea:${j}`;
			kept.add(key);
			const at = spotOf(j);
			const c = bare.cell(j);
			const open = EDGE_CELLS.map(([dq, dr]) => !c || (!lowers.has(bare.at(c.q + dq, c.r + dr)) && !domes.has(`${c.q + dq},${c.r + dr}`)));
			list.push({ kind: "room", x: at.x, z: at.z, floor: FREEBOARD + seaFloor(1), levels: fits.length, joins: fits.map((_, n) => seaJoins(j, n + 1)), stage: grown(key), open });
		}
		for (const k of raft.list()) if (!isUpper(k) && !lowers.has(k) && stateOf(k) === "moored") list.push({ kind: "hull", x: spotOf(k).x, z: spotOf(k).z, floor: -0.6 });
		for (const key of [...since.keys()]) if (!kept.has(key)) since.delete(key);
		seabed.gather(list);
		grownNow = list;
	};
	const paintOf = (one: Placed): Rgb => COLOURS[one.colour]?.tint ?? OWN.get(`${one.id}:${one.style}`) ?? [1, 1, 1];
	/** One of something to draw: where it stands from the grid's own corner, turned (quarters, and `yaw` more for its structure's frame) and painted how. */
	interface Row {
		x: number;
		y: number;
		z: number;
		turn: number;
		tint: Rgb;
		yaw?: number;
	}
	type PieceLists = Map<string, { make: () => THREE.BufferGeometry; rows: Row[] }>;
	/** How each part is drawn in each style (and, for a roof, each step up a run of slopes), made once. */
	const kitMade = new Map<string, ReturnType<(typeof KIT)[PartId]>>();
	const kitOf = (id: PartId, style: number, step: number, cap = true) => {
		const k = `${id}:${style}:${step}:${cap}`;
		let made = kitMade.get(k);
		if (!made) {
			made = KIT[id](style, step, cap);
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
			list.rows.push(frame.yaw || frame.x || frame.z ? { ...row, x: w.x, z: w.z, yaw: (row.yaw ?? 0) + frame.yaw } : row);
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
			const made = kitOf(one.id, one.style, step, cap);
			const name = `${one.id}:${one.style}:${step}:${cap}`;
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
			store.put(frames.get(mods.s?.[n / 4] ?? 0) ?? 0, mods.d[n] ?? 0, mods.d[n + 1] ?? 0, mods.d[n + 2] ?? 0, what.id, what.turn, what.colour, 0, what.style, what.pass);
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
	laidAt = (x, z) => {
		if (!kitWorks.size()) return false;
		const { top } = kitWorks.underfoot(x, z, GRID_Y + 0.01, GRID);
		return top !== null && top > GRID_Y - 0.03;
	};
	/** After building: dresses again each deck whose rail a gangway has come to cross, or crosses no longer. */
	let gappedAt = -1;
	const regap = () => {
		if (kitWorks.stamp() === gappedAt) return;
		gappedAt = kitWorks.stamp();
		// Only decks near what lies at their height can have a gangway across them.
		let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
		for (const { at, s } of kitWorks.all()) {
			if (at[1] !== 0 && at[1] !== -1) continue;
			const c = middleIn(frameOf(s), at);
			[x0, x1, z0, z1] = [Math.min(x0, c.x - BLOCK), Math.max(x1, c.x + BLOCK), Math.min(z0, c.z - BLOCK), Math.max(z1, c.z + BLOCK)];
		}
		for (const k of raft.list()) {
			if (isUpper(k) || raft.state(k) !== "moored") continue;
			const c = raft.spot(k);
			const near = c.x > x0 - 1 && c.x < x1 + 1 && c.z > z0 - 1 && c.z < z1 + 1;
			if ((near || railGaps.get(k)) && gapsSaid(gangways(k, sidesOf(k))) !== (railGaps.get(k) ?? "")) dressUp(k);
		}
	};
	const drawBlocks = () => {
		regap();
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
			if ((one.slot !== "f" && one.slot !== "c") || one.at[1] > -3 || one.at[1] !== bedLevel(one.at[0], one.at[2], frame) || stood.has(`${one.at[0]},${one.at[2]}`)) continue;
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
			rows.forEach((row, n) => {
				const paint = row.tint;
				m.makeTranslation(row.x + ox, row.y, row.z + oz).multiply(turn.makeRotationY((row.yaw ?? 0) + (row.turn * Math.PI) / 2));
				mesh.setMatrixAt(n, m);
				tint.setXYZ(n, paint[0], paint[1], paint[2]);
			});
			mesh.count = rows.length;
			mesh.instanceMatrix.needsUpdate = true;
			tint.needsUpdate = true;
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
	const restore = (one: Placed) => kitWorks.put(one.s, one.at[0], one.at[1], one.at[2], one.id, one.turn, one.colour, one.born, one.style, one.pass);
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
			preview.yes = partShape(part.id, part.style, paintOf({ ...part, at: cell, slot: "c", born: 0, s: 0 }));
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
	/** Builder drones are a Hamlet's (tiers.ts): a raft or an outpost has not the hands to run them. Creative has them from the start. */
	const dronesOpen = () => mode.creative || tier >= opensAt("drone");
	/** Where the drones take parts on, and where the first of them live: slung under the home quay, below its hull. */
	const supplyAt = () => {
		const c = raft.spot(quay);
		return { x: c.x, y: -0.8, z: c.z };
	};
	/** The cradle they live in there hangs a little to one side of the quay's middle, clear of the mooring buoy and its chain. */
	const cradleAt = () => {
		const at = supplyAt();
		return { x: at.x - 0.45, y: at.y, z: at.z };
	};
	/** Where the drones live: the cradle under the home quay, and under every Drone dock built at the water's edge. */
	let docksAt = -1;
	let docksNow: Dock[] = [];
	const docks = () => {
		if (docksAt === kitWorks.stamp() && docksNow.length) return docksNow;
		docksAt = kitWorks.stamp();
		const built = kitWorks.all().filter((one) => one.id === "dock" && one.at[1] >= -2 && one.at[1] <= 0);
		docksNow = [{ key: "quay", ...supplyAt(), cradle: cradleAt() }, ...built.map((one) => ({ key: `${one.s ? `${one.s}:` : ""}${one.at.join()}`, ...middleIn(frameOf(one.s), one.at), y: Math.min(-0.12, GRID_Y + one.at[1] * RISE - 0.44) }))];
		return docksNow;
	};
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
	 * The drone dock the player is at, where drones are built: the cradle under the middle of the home quay, stood over;
	 * or a Drone dock built at the water's edge, stood or swum beside. Null before a Hamlet, and anywhere else.
	 */
	const DOCK_REACH_AT = 0.36;
	const dockHere = () => {
		if (!dronesOpen() || me.aboard >= 0 || me.move || me.level || me.stair || me.cellar || me.ashore || (me.wet && me.depth > 0.4)) return null;
		return docks().find((dock) => Math.hypot(dock.x - me.x, dock.z - me.z) < DOCK_REACH_AT) ?? null;
	};
	const droneEnv = (): DroneEnv => ({
		docks: docks(),
		supply: supplyAt(),
		floor: (x, z) => floorAt(x + adrift.x, z + adrift.z),
		power: powerShare(),
		night: nightShare,
		knacks: { thrust: living.owned("rovThrust"), rack: living.owned("rovRack"), lamps: living.owned("rovLamps"), shock: living.owned("rovShock") },
		rand: Math.random,
		calm: noSquid,
		// In Creative nothing is waited for long.
		pace: mode.creative ? 3 : 1,
		// Open water: not in what is built, nor in the rooms and domes under the water, nor in what stands on the seabed (a
		// mooring's sinker is a block of concrete ten metres across).
		clear: (x, y, z) => !kitWorks.solidAt(x, y, z, GRID) && !seaSolid(x, z, y) && !sunk.some((b) => Math.abs(b.x + 0.5 - x) < 0.54 && Math.abs(b.z + 0.4 - z) < 0.54 && y < floorAt(b.wx, b.wz) + 0.72),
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
					return floorAt(w.x + adrift.x, w.z + adrift.z);
				}),
			),
		);
	/** Where across a cell the seabed is asked after: its middle and its corners, so that on a slope no corner of what stands there is in the sand. */
	const BED_AT = [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]] as const;
	const overBed = (cell: Cell, frame: Frame = BASE_FRAME): Cell => (cell[1] < bedLevel(cell[0], cell[2], frame) ? [cell[0], bedLevel(cell[0], cell[2], frame), cell[2]] : cell);
	/** Why the drones cannot build in a cell (of a structure's frame), said; "" where they can. */
	const markRefused = (at: Cell, frame: Frame = BASE_FRAME): Refusal => {
		const m = middleIn(frame, at);
		if (at[1] < bedLevel(at[0], at[2], frame)) return "buried";
		if (seaSolid(m.x, m.z, m.y)) return "room";
		return !rovFleet.reached(m, docks()) ? "far" : "";
	};
	const fleetLine = () => {
		const c = rovFleet.counts(docks().length);
		return `Drones ${c.drones} · ${c.working} working · ${c.queued} ${c.queued === 1 ? "part" : "parts"} queued`;
	};
	const droneCost = (): PartCost => (mode.creative ? FREE : pricedAt(DRONE_COST, mode.prices));
	/** Another drone, for what one costs: it is launched from a dock with a berth free. */
	const buyDrone = () => {
		if (!dronesOpen()) {
			ui.news(`Builder drones: at ${tierName(opensAt("drone"))}`, "bad");
			return audio.deny();
		}
		const c = rovFleet.counts(docks().length);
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
		// Before a Hamlet there are no drones to run or to draw: the first comes to the quay with the tier.
		if (!dronesOpen()) return;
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
					refundPart(backOf(partPrice(had.id, had.style)));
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
	};
	/** A ray's nearest strike on what is built or what is marked to be, in any structure: which of the two it was, and which structure. */
	const castBoth = (eye: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, reach: number, lift?: (x: number, z: number, y: number) => number) => {
		const [real, plan] = [kitWorks.cast(eye, dir, reach, GRID, lift), plans.size() ? plans.cast(eye, dir, reach, GRID, lift) : null];
		if (plan && (!real || plan.far < real.far)) return { ...plan, plan: true };
		return real ? { ...real, plan: false } : null;
	};
	/** How far along a ray the seabed is, within `reach`; Infinity if it is not. */
	const bedAlong = (eye: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, reach: number) => {
		for (let t = 0.1; t <= reach; t += 0.04) if (eye.y + dir.y * t <= floorAt(eye.x + dir.x * t + adrift.x, eye.z + dir.z * t + adrift.z)) return t;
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
	const settleAim = (p: { x: number; y: number; z: number }, storey: (frame: Frame) => number, seen?: { hit: Placed; before: Cell; s: number; plan: boolean } | null, onDeck = false): Aim => {
		const [hit, plan] = [seen?.hit ?? null, seen?.plan];
		if (!building) return { hit, put: null, plan, p };
		const snap = kitWorks.snap(building, p, { turn: (f) => turnNow(f), hit: seen?.s, before: seen?.before ?? null }, GRID);
		if (snap) return { hit, put: snap.at, plan, on: siteOf(snap.s), turn: snap.turn, p };
		// The town's own decks are the base's ground: anything set on one, fixed to nothing else, lies square to the base's grid.
		if (onDeck) return { hit, put: cellIn(BASE_FRAME, p.x, p.y, p.z), plan, on: BASE_SITE, turn: turnNow(BASE_FRAME), p };
		const on: Spot = { s: -1, frame: frameAt(p.x, p.z, freeYaw()) };
		return { hit, put: [0, storey(on.frame), 0], plan, on, turn: turnNow(on.frame), why: isFoundation(building) ? undefined : "loose", p };
	};
	/** How far from a town deck's middle a point is still on it, all round its six sides. */
	const TOWN_DECK = 0.85;
	/** The storey of a point's height. */
	const storeyAt = (y: number) => Math.floor((y - GRID_Y) / RISE);
	/** For tests: a cell the hand is made to point at (of the first structure, or of `aimedSite`). */
	let aimedAt: Cell | null = null;
	let aimedSite: Spot | null = null;
	let aimedHit: { hit: Placed; plan: boolean } | null = null;
	/** How high the ground is at a point of the town's frame: the land where there is any, else the seabed. */
	const terrainAt = (x: number, z: number) => ground(x, z) ?? floorAt(x + adrift.x, z + adrift.z);
	/**
	 * The storey of the cell that stands on the ground at a point: on the land, sunk in by no more than a sixth of
	 * itself; on the seabed, clear of the sand and stood on piles (`bedLevel`), for the cell of a structure's frame there.
	 */
	const onGround = (x: number, z: number, frame: Frame = BASE_FRAME) => {
		const land = ground(x, z) ?? null;
		if (land !== null) return Math.ceil((land - FREEBOARD) / RISE - 0.15);
		const cell = cellIn(frame, x, 0, z);
		return bedLevel(cell[0], cell[2], frame);
	};
	/** Whether a cell (of a structure's frame) is in the ground: its middle under the land or the seabed there. Nothing is built inside either. */
	const buried = (at: Cell, frame: Frame = BASE_FRAME) => {
		const m = middleIn(frame, at);
		return m.y < terrainAt(m.x, m.z);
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
		// The level of the decks is somewhere to start from, over a deck or over open water (ashore, the land is).
		const t = dir.y < -0.02 && eye.y > FREEBOARD && !me.ashore ? (FREEBOARD - eye.y) / dir.y : Infinity;
		const level = t > 0 && t <= REACH ? { x: eye.x + dir.x * t, y: FREEBOARD + 0.01, z: eye.z + dir.z * t } : null;
		if (seen && seen.far <= Math.min(t, bed)) {
			const p = struck(eye, dir, seen);
			return settleAim(p, (f) => cellIn(f, p.x, p.y, p.z)[1], seen);
		}
		if (bed < t) return onBed(eye, dir, bed);
		// A deck laid at the level of the decks lies in that plane: struck a hair past it, it is still what is looked at.
		if (level) return settleAim(level, () => storeyAt(level.y), seen && seen.far <= t + 0.03 ? seen : null, raft.nearestDeck(level.x, level.z).d < TOWN_DECK);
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
	/** A part's cost in a style, credits at the mode's prices. */
	const partPrice = (id: string, style: number): PartCost => (mode.creative ? FREE : pricedAt(partCost(id, style), mode.prices));
	const costText = (cost: PartCost) => [billText(cost.items, climate.id), cost.credits > 0 ? `${cost.credits} credits` : ""].filter(Boolean).join(" · ");
	/** What is lacking to pay a cost, said: "" when it can be paid. */
	const lackOf = (cost: PartCost) => (isFree(cost) ? "" : costText(shortOf(cost, have, credits)));
	/** Pays a cost: its items out of the store first, then the bag, and its credits. */
	const payPart = (cost: PartCost, quiet = false) => {
		if (isFree(cost)) return;
		for (const [id, n] of cost.items) draw(id, n);
		if (cost.credits > 0) {
			credits -= cost.credits;
			ui.bump("credits");
		}
		// One part by hand is counted down on its place in the bar; anything more is said over the view.
		if (!quiet) ui.float(`−${costText(cost)}`, size.width / 2, size.height * 0.55);
		dirty = true;
	};
	/** Gives a cost back: its items into the store (the bag may be full), and its credits. */
	const refundPart = (cost: PartCost) => {
		if (isFree(cost)) return;
		for (const [id, n] of cost.items) body.store.set(id, (body.store.get(id) ?? 0) + n);
		if (cost.credits > 0) {
			credits += cost.credits;
			ui.bump("credits");
		}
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
		if (placedBy(at) === "drones" && !dronesOpen()) return "drones";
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
		refundPart(backOf(partPrice(hit.id, hit.style)));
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
			const can = howMany(each, have, credits);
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
		const owed = sumCosts(step.took.map((one) => backOf(partPrice(one.id, one.style))));
		const lacking = lackOf(owed);
		if (lacking) {
			undone.push(step);
			ui.news(`Undo: short ${lacking}`, "bad");
			return audio.deny();
		}
		refundPart(sumCosts(step.put.filter((one) => kitWorks.take(one.s, one.at[0], one.at[1], one.at[2], one.slot)).map((one) => partPrice(one.id, one.style))));
		payPart(sumCosts(step.took.filter((one) => restore(one)).map((one) => backOf(partPrice(one.id, one.style)))));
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
		const lack = free ? FREE : shortOf(cost, have, credits);
		return { id: slot.id, style: slot.style, colour: slot.colour, n: free ? null : Math.min(999, howMany(cost, have, credits)), lack: [...lack.items.map(([id]) => id as string), ...(lack.credits > 0 ? ["credits"] : [])] };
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
	/** What the colonist would stand on at a point, as a height over a deck's planks: a deck (0), or the top of a module they are on or can step up to. Null where there is nothing under them, or something in the way. */
	const standAt = (x: number, z: number): number | null => {
		const under = kitWorks.size() ? kitWorks.underfoot(x, z, FREEBOARD + me.y, GRID) : { top: null, blocked: false };
		if (under.blocked) return null;
		// Down in a room under the water the decks overhead are no floor of theirs.
		const deck = raft.nearestDeck(x, z).d < 1.02 && me.y <= 0.08 && me.y > -0.05 ? 0 : null;
		const top = under.top === null ? null : under.top - FREEBOARD;
		if (top === null) return deck;
		// Never down through a deck from on it: under a deck's planks is the hull.
		return deck === null ? (top > -0.02 || me.y < -0.05 || raft.nearestDeck(x, z).d >= 1.02 ? top : null) : Math.max(deck, top);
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
	/** Until when the quay's crane has something to lift: a bag stowed or a sale made sets it going for a round. */
	let craneUntil = 0;
	/**
	 * How hard what is built on a deck is at it: the crane lifts while the yard is building a platform, a household's
	 * boat is alongside, cargo is going out or something has just been landed; a farm's trolley goes round by day;
	 * rotors turn as the wind blows; drones fly by day.
	 */
	const working = (_owner: number, build: string) => {
		if (build === "port") return [...orders.keys()].some((i) => !ready(i)) || boats.length > 0 || time < craneUntil ? 1 : 0;
		if (build === "farm") return lit === "night" ? 0 : weather === "Storm" ? 0.4 : 1;
		if (build === "wind") return weather === "Storm" ? 1.7 : weather === "Windy" ? 1.2 : 0.35;
		if (build === "drones") return lit === "night" || weather === "Storm" ? 0 : 1;
		return 1;
	};
	/** Whether something solid stands at a point on the decks, for whoever is walking the level the colonist is on. */
	const hardAt = (x: number, z: number) => {
		if (me.cellar) {
			// In the rooms under the decks: what each is fitted out with, and the ladder up its middle.
			const j = seaAt(x, z, me.deep);
			if (j < 0) return false;
			const [lx, lz] = [x - roomSpot(j).x, z - roomSpot(j).z];
			return seaRoomSolid(fitOf(j, me.deep), lx, lz) || Math.hypot(lx - 0.5, lz) < 0.04;
		}
		const over = me.level ? levelBase(x, z) : -1;
		const j = me.level ? (over >= 0 ? over : me.on) : raft.nearestDeck(x, z).i;
		if (j < 0) return false;
		const c = spotOf(j);
		if (me.level) {
			// On a deck of a stack: what is built on it and stands on its planks, and the stair up to the next if there is one.
			if (models.solid(up(j, me.level - 1), x - c.x, z - c.z, up(j, me.level))) return true;
			if (!has(j, me.level + 1)) return false;
			if (models.stairSolid(up(j, me.level), x - c.x, z - c.z)) return true;
			const on = onDeck(j, x, z);
			return on.x > 0.675 && on.x < 0.795 && on.z > -0.45 && on.z < 0.22;
		}
		if (models.solid(j, x - c.x, z - c.z)) return true;
		// The home quay's furniture, and any chest put down on this deck.
		if (j === quay && ([[BENCH, 0.09], [BUNK, 0.1], [POST, 0.035]] as const).some(([at, r]) => Math.hypot(x - c.x - at[0], z - c.z - at[1]) < r)) return true;
		if (chests.some((chest) => chest.at.on === "deck" && chest.at.deck === j && chest.at.y === 0 && Math.hypot(x - c.x - chest.at.dx, z - c.z - chest.at.dz) < 0.045)) return true;
		if (!uppers.has(j)) return false;
		// The lower flight of the stair: walked up from its foot, not through from the side.
		const l = onDeck(j, x, z);
		return l.x > 0.675 && l.x < 0.795 && l.z > -0.45 && l.z < 0.22;
	};
	let wedged = 0;
	/** One frame on the stair: ahead goes on the way they were going, back goes back, and the view turns with the flights. */
	const climb = (iy: number, dt: number) => {
		const st = me.stair;
		if (!st) return;
		const want = iy > 0.05 ? st.dir : iy < -0.05 ? -st.dir : 0;
		st.s += want * 0.55 * Math.min(1, Math.abs(iy) / CRUISE) * dt;
		if (want) me.moving = time;
		const end = st.s <= 0 ? 0 : st.s >= stairLength ? 1 : -1;
		const p = stairAt(st.s);
		Object.assign(me, offDeck(me.on, p.x, p.z), { y: p.y + UPPER_HEIGHT * st.base });
		if (p.seg !== st.seg) {
			const was = stairAt(flights.slice(0, st.seg).reduce((sum, d) => sum + d, 0) + 0.001).turn;
			const turn = p.turn - was;
			follow.turnBy(Math.atan2(Math.sin(turn), Math.cos(turn)) / 0.006, 0, false, true);
			st.seg = p.seg;
		}
		if (end < 0) return;
		me.stair = null;
		me.level = st.base + end;
		me.y = UPPER_HEIGHT * me.level;
		if (!me.level) me.on = -1;
	};
	/** Lets go of whatever is on the colonist's line: it lies where it is until a tug takes it up. */
	const unhook = () => {
		if (me.towing < 0) return;
		me.towing = -1;
		mark();
		aim();
	};
	// ── The home quay's furniture, the wreck, fires and lights, the bunk, the workbench, the tug's fittings ──────────────
	/** Where the workbench, the bunk and the lamp post stand on the home quay, from its middle. */
	const BENCH = [-0.62, 0.3] as const;
	const BUNK = [0.18, 0.7] as const;
	const POST = [-0.2, -0.78] as const;
	const benchAt = () => ({ x: raft.spot(quay).x + BENCH[0], z: raft.spot(quay).z + BENCH[1] });
	const bunkAt = () => ({ x: raft.spot(quay).x + BUNK[0], z: raft.spot(quay).z + BUNK[1] });
	const onFoot = () => !me.wet && !me.ashore && me.aboard < 0 && !me.level && !me.stair && !me.move && !me.cellar;
	/** The hatch down to a lower deck, if the colonist stands by one on the deck over it: that deck. */
	const hatchHere = () => {
		if (!onFoot()) return -1;
		const j = raft.nearestDeck(me.x, me.z).i;
		return j >= 0 && lowers.has(j) && Math.hypot(spotOf(j).x + 0.5 - me.x, spotOf(j).z - me.z) < 0.3 ? j : -1;
	};
	/**
	 * Which room a point is in at level `n` (1 the top): the deck whose rooms it is in, or a dome; inside one, or along
	 * its half of a tunnel to the room beside it at that level. -1 where there is no floor.
	 */
	const seaAt = (x: number, z: number, n: number) => {
		const { q, r } = bare.cellAt(x, z);
		const id = roomIn(q, r, n);
		if (id < 0) return -1;
		const c = bare.slot(q, r);
		const [lx, lz] = [x - c.x, z - c.z];
		if (inHex(lx, lz, 0.78)) return id;
		const joins = joinsAt(q, r, n);
		for (let e = 0; e < 6; e++) {
			if (!joins[e]) continue;
			const [cos, sin] = [Math.cos((e * Math.PI) / 3), Math.sin((e * Math.PI) / 3)];
			const [along, across] = [lx * cos + lz * sin, -lx * sin + lz * cos];
			if (along > 0.5 && along < 0.9 && Math.abs(across) < 0.075) return id;
		}
		return -1;
	};
	/** Whether a point at height `y` in the world is inside the steel and glass of rooms under a deck or of a dome: solid, to a swimmer. */
	const seaSolid = (x: number, z: number, y: number) => {
		const { q, r } = bare.cellAt(x, z);
		const c = bare.slot(q, r);
		const [lx, lz] = [x - c.x, z - c.z];
		const j = bare.at(q, r);
		if (j >= 0) return lowers.has(j) && inHex(lx, lz, 0.9) && y > FREEBOARD + seaFloor(seaLevels(j)) - 0.07 && y < FREEBOARD + SEA_ROOM.top;
		const d = domes.get(`${q},${r}`);
		if (!d) return false;
		const [h, y0] = [Math.hypot(lx, lz), FREEBOARD + seaFloor(d.level)];
		return h < DOME_RADIUS + 0.05 && y > y0 - 0.07 && y < y0 + 0.06 + Math.sqrt(Math.max(0, (DOME_RADIUS + 0.03) ** 2 - h * h));
	};
	/** The dome whose moon pool a swimmer is under, near enough to climb up into it: its number, or -1. */
	const poolOver = () => {
		if (!me.wet || me.depth < 0.05) return -1;
		const { q, r } = bare.cellAt(me.x, me.z);
		const d = domes.get(`${q},${r}`);
		if (!d) return -1;
		const c = bare.slot(q, r);
		const y0 = FREEBOARD + seaFloor(d.level);
		return Math.hypot(me.x - c.x - 0.5, me.z - c.z) < 0.18 && -me.depth < y0 && -me.depth > y0 - 0.45 ? domeId(q, r) : -1;
	};
	/** Whether the colonist, down in the rooms, stands at the ladder (or a dome's moon pool) of the one they are in. */
	const atLadder = () => me.cellar && Math.hypot(roomSpot(me.on).x + 0.5 - me.x, roomSpot(me.on).z - me.z) < 0.24;
	/** Puts the colonist at the foot of the ladder in level `n` of the room filed as `j`. */
	/** Through a hatch, up or down a ladder, out by a moon pool: the feet are there at once, and the eye takes this long to follow, so it is a way gone and not a cut. */
	let passing: { from: { x: number; y: number; z: number }; since: number; lasts: number } | null = null;
	const pass = (lasts = 0.45) => {
		passing = { from: { ...eyeAt }, since: time, lasts };
	};
	const seaDown = (j: number, n: number) => {
		pass();
		const c = roomSpot(j);
		Object.assign(me, { cellar: true, on: j, deep: n, y: seaFloor(n), x: c.x + 0.36, z: c.z, wx: 0, wz: 0, level: 0, stair: null });
		audio.dock();
	};
	/** Out of a dome by its moon pool, into the sea under it. */
	const swimOut = () => {
		pass(0.5);
		const c = roomSpot(me.on);
		const y0 = FREEBOARD + seaFloor(me.deep);
		Object.assign(me, { cellar: false, deep: 1, on: -1, level: 0, stair: null, y: 0, x: c.x + 0.5, z: c.z, wet: true, depth: Math.max(0.1, -y0 + 0.14), rising: false, towed: false, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0 });
		audio.water();
	};
	/** Up the ladder a level (out of the hatch onto the deck from the top one), or down it, `down`; in a dome, down through the moon pool into the sea. Whether there was a way. */
	const useHatch = (down = false) => {
		if (me.cellar) {
			if (!atLadder()) return false;
			if (me.on >= DOME_IDS) {
				if (!down) return false;
				swimOut();
				return true;
			}
			if (down) {
				if (seaLevels(me.on) <= me.deep) return false;
				seaDown(me.on, me.deep + 1);
				ui.news(`Level ${me.deep} down`, "good");
				return true;
			}
			if (me.deep > 1) {
				seaDown(me.on, me.deep - 1);
				return true;
			}
			const c = spotOf(me.on);
			pass();
			Object.assign(me, { cellar: false, y: 0, deep: 1, x: c.x + 0.32, z: c.z, on: -1, wx: 0, wz: 0 });
			audio.dock();
			return true;
		}
		const j = hatchHere();
		if (j < 0) return false;
		seaDown(j, 1);
		ui.news("Lower deck", "good");
		return true;
	};
	/** Fits the room the colonist stands in out as the next thing: a lounge, bunks, a garden, a workshop. */
	const refit = () => {
		const j = seaAt(me.x, me.z, me.deep);
		if (j < 0) return false;
		const now = FITS[(FITS.indexOf(fitOf(j, me.deep)) + 1) % FITS.length] as SeaFit;
		const d = domeOf(j);
		const fits = lowers.get(j);
		if (d) {
			d.fit = now;
			drawDome(`${d.q},${d.r}`);
		} else if (fits) {
			fits[me.deep - 1] = now;
			drawSea(j);
		} else return false;
		builtAt = -1;
		census();
		dirty = true;
		audio.plant();
		ui.news(SEA_FITS.find((f) => f.id === now)?.label ?? "", "good");
		return true;
	};
	const atBench = () => onFoot() && Math.hypot(benchAt().x - me.x, benchAt().z - me.z) < 0.5;
	const atBunk = () => onFoot() && Math.hypot(bunkAt().x - me.x, bunkAt().z - me.z) < 0.5;
	for (const [id, off, turn] of [
		["workbench", BENCH, 1.05],
		["bunk", BUNK, 0.52],
		["torchPost", POST, 0],
	] as const) {
		const at = raft.spot(quay);
		bodies.piece(id, "deck", off, turn).position.set(at.x, FREEBOARD, at.z);
	}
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
		wreck.position.set(wreckAt.x - adrift.x, floorAt(wreckAt.x, wreckAt.z), wreckAt.z - adrift.z);
		for (const crate of crates) crate.mesh.position.set(crate.wx - adrift.x, floorAt(crate.wx, crate.wz), crate.wz - adrift.z);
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
	const towReach = () => (living.owned("boatArm") ? 2 : 1);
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
	const sleep = () => {
		if (!atBunk()) {
			audio.deny();
			return ui.news("The bunk is on the home quay", "bad");
		}
		if (!sleepy()) {
			audio.deny();
			return ui.news("Not tired: the bunk is for the evening and the night", "bad");
		}
		if (telling || calling) return audio.deny();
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
		for (const crop of crops.values()) crop.growth = Math.min(1, crop.growth + (seconds / mode.grow) * map.crops);
		for (const [i, crop] of crops) grow.setX(i, crop.growth);
		grow.needsUpdate = true;
		for (let n = 0; n < Math.min(12, Math.floor(seconds / SHIFT)); n++) payday();
		if (research.doing) research.doing.left -= seconds;
		dawn();
		lend();
		body.breath = kit().breath;
		warmth = 100;
		dirty = true;
		ui.fade(`Day ${day}`);
		ui.news(`Day ${day}: slept through the night`, "good");
		persist();
	};
	/** A town with nothing in the purse is lent a little by the Supplier, once a day: so nobody is ever stuck. */
	const lend = () => {
		if (mode.creative || credits >= 40 || lent === day || !homes.size) return;
		const sum = 80 * (studied("relief") ? 2 : 1);
		lent = day;
		credits += sum;
		ui.bump("credits");
		ui.news(`The Supplier extends ${sum} credits to see the town through`, "good");
		dirty = true;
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
			return ui.news("The workbench is on the home quay", "bad");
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
	const swellOn = (tug: (typeof tugs)[number], x: number, z: number) => raft.heightAt(x, z, 1) * (me.vessel === "sub" ? subRide(tug.depth ?? 0, calm) : 1);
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
		helmState.pull += ((VESSELS[me.vessel].flies && !me.crane ? me.up : 0) - helmState.pull) * Math.min(1, dt * 7);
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
					const from = crate ? floorAt(crate.wx, crate.wz) : (find?.y ?? 0);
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
	/** A plate across every seam between two moored decks, at walking height. */
	const seams = bodies.pieces("gangway", 600);
	const seamAt = new THREE.Matrix4();
	const seamTurn = new THREE.Quaternion();
	const UPWARD = new THREE.Vector3(0, 1, 0);
	const ONE = new THREE.Vector3(1, 1, 1);
	let seamsAt = -10;
	const joinUp = () => {
		seamsStale = false;
		seamsAt = time;
		let n = 0;
		for (const i of hull.list()) {
			if (stateOf(i) !== "moored") continue;
			const a = spotOf(i);
			for (const j of hull.beside(i)) {
				if (j <= i || stateOf(j) !== "moored" || n >= 600) continue;
				// A street already carries its road across the seam, and two parks their lawn: no plate over those.
				const [ua, ub] = [uses.get(i) ?? "bare", uses.get(j) ?? "bare"];
				if (ua === "street" || ub === "street" || (ua === "grass" && ub === "grass")) continue;
				const b = spotOf(j);
				seamAt.compose(new THREE.Vector3((a.x + b.x) / 2, FREEBOARD + 0.004, (a.z + b.z) / 2), seamTurn.setFromAxisAngle(UPWARD, -Math.atan2(b.z - a.z, b.x - a.x)), ONE);
				seams.setMatrixAt(n++, seamAt);
			}
		}
		seams.count = n;
		seams.instanceMatrix.needsUpdate = true;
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
				if (crate) crate.mesh.position.y = risen(floorAt(crate.wx, crate.wz), up, crate.wx - adrift.x, crate.wz - adrift.z);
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
		if (pushing) return "Pushing the town";
		if (iy > CRUISE + 0.05) return "Full ahead";
		if (iy > 0.05) return "Ahead";
		if (iy < -0.05) return tug.speed > 0.3 ? "Braking" : "Astern";
		return Math.abs(tug.speed) > 0.1 ? "Coasting" : "Stopped";
	};
	/** A sub's trim, and the bubbles from its thrusters: a few dozen small spheres that rise and fade, more the faster it goes. */
	let subPitch = 0;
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
	const VESSEL_ORDER: readonly VesselId[] = ["skiff", "tug", "dinghy", "speedboat", "jetski", "sub", "plane"];
	const nextVessel = (): VesselId | null => {
		const owned = VESSEL_ORDER.filter(hasBoat);
		if (owned.length < 2) return null;
		return owned[(owned.indexOf(me.vessel) + 1) % owned.length] ?? null;
	};
	/** Beside the home quay, stopped and on the surface: where one boat is left and another taken out. */
	const atQuay = (tug: (typeof tugs)[number]) => Math.abs(tug.speed) < 0.4 && (tug.depth ?? 0) < 0.05 && me.towing < 0 && Math.hypot(raft.spot(quay).x - tug.x, raft.spot(quay).z - tug.z) < 3.4;
	/** Where a boat can be changed for another: at the home quay, or in Creative anywhere on the surface. */
	const canChange = (tug: (typeof tugs)[number]) => atQuay(tug) || (mode.creative && (tug.depth ?? 0) < 0.05 && !(tug.alt ?? 0) && me.towing < 0);
	// ── Fuel at the helm and on the quay: burning it, running dry, filling up, a tow home (fuel.ts) ─────────────────────
	/** The sun on a panel just now, as the base's own panels count it: the hour's share of the day's, and the climate's, less in a storm. */
	const sunNow = () => daylightOf(cycle) * sunOf(climate, weather === "Storm");
	const tunedNow = () => living.owned("engine") && me.vessel === "tug";
	const nearQuay = (x: number, z: number) => Math.hypot(raft.spot(quay).x - x, raft.spot(quay).z - z) < 3.4;
	/** kW the quay's shore lead gives a battery lying beside it: only while the base makes more power than it uses. */
	const shoreFor = (id: VesselId, x: number, z: number) => (ENERGY[id].drive === "electric" && nearQuay(x, z) && flow.powerMade > flow.powerUsed ? SHORE : 0);
	/** What the motor did this frame: dead (dry, or flat), under oars, limping on its panel, kW from the panel, and the throttle it gave. */
	let motorNow = { dead: false, rowing: false, limp: false, solar: 0, level: 0 };
	/** The quay's pump is running into the boat alongside, and what has gone in since it began. */
	let pumping = false;
	const pumped: Record<FuelKind, number> = { bio: 0, oil: 0 };
	const boatWord = () => VESSELS[me.vessel].name.toLowerCase();
	const storeWord = () => FUEL_KINDS.filter((kind) => fuelStore[kind] >= 1).map((kind) => `${Math.round(fuelStore[kind])} L of ${FUELS[kind].name}`).join(", ") || "empty";
	const litresWord = (got: Record<FuelKind, number>) => FUEL_KINDS.filter((kind) => got[kind] >= 0.5).map((kind) => `${Math.round(got[kind])} L of ${FUELS[kind].name}`).join(", ");
	/** Where the fuel point and the still stand on the home quay, from its middle; the still only once it is learned. */
	const FUEL_POINT = [0.25, -0.62] as const;
	const FUEL_STILL = [-0.48, -0.5] as const;
	const fuelPointAt = () => ({ x: raft.spot(quay).x + FUEL_POINT[0], z: raft.spot(quay).z + FUEL_POINT[1] });
	const stillAt = () => ({ x: raft.spot(quay).x + FUEL_STILL[0], z: raft.spot(quay).z + FUEL_STILL[1] });
	const atFuelPoint = () => onFoot() && !mode.creative && Math.hypot(fuelPointAt().x - me.x, fuelPointAt().z - me.z) < 0.42;
	const atStill = () => onFoot() && !mode.creative && living.owned("still") && Math.hypot(stillAt().x - me.x, stillAt().z - me.z) < 0.42;
	const fuelPieces = (["fuelPoint", "fuelStill"] as const).map((id) => {
		// Each with its front to the middle of the quay.
		const off = id === "fuelPoint" ? FUEL_POINT : FUEL_STILL;
		const turn = Math.atan2(-off[0], -off[1]);
		const mesh = bodies.piece(id, "deck", off, turn);
		mesh.position.set(raft.spot(quay).x, FREEBOARD, raft.spot(quay).z);
		return { id, mesh };
	});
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
			ui.news(`${energy.drive === "electric" ? "Battery" : "Fuel"} low: ${rangeText(rangeOf(me.vessel, tank, { sun: sunNow(), laden: me.towing >= 0, tuned: tunedNow() })) || "a little"} left`, "bad");
		} else if (level > LOW + 0.05) warned.low = false;
	};
	/** The helm's fuel readout: a bar, how far it goes at the cruise, and what is going in. Nothing under sail, or in Creative. */
	const fuelView = (tug: (typeof tugs)[number]): FuelView | null => {
		const energy = ENERGY[me.vessel];
		if (energy.drive === "wind" || mode.creative) return null;
		const tank = tankOf(me.vessel);
		const level = tankLevel(me.vessel, tank);
		const range = rangeOf(me.vessel, tank, { sun: sunNow(), laden: me.towing >= 0, tuned: tunedNow() });
		const solar = solarOf(me.vessel, sunNow());
		const shore = shoreFor(me.vessel, tug.x, tug.z);
		const note = pumping ? "Fuelling" : shore > 0 && level < 0.999 ? "Charging at the quay" : solar >= 0.01 && (level < 0.999 || motorNow.level > 0.02) ? `Solar ${solar.toFixed(2)} kW` : "";
		return { label: energy.drive === "electric" ? "Battery" : "Fuel", level, range: level <= 0.001 ? "Empty" : Number.isFinite(range) ? `Range ${rangeText(range)}` : "", note, tone: level <= 0.001 ? "bad" : level < LOW ? "warn" : "" };
	};
	/** What the helm's line offers for the tank: filling up beside the quay, a can poured in, a tow home when it is low. */
	const fuelKeys = (tug: (typeof tugs)[number]): { key?: string; label: string; act?: Act }[] => {
		const energy = ENERGY[me.vessel];
		if (energy.drive === "wind" || mode.creative) return [];
		const tank = tankOf(me.vessel);
		const list: { key?: string; label: string; act?: Act }[] = [];
		if (energy.drive === "liquid") {
			const room = energy.holds - litresIn(tank);
			const can = FUEL_KINDS.find((kind) => cans[kind] > 0);
			if (pumping) list.push({ key: "G", label: "Stop fuelling", act: "feed" });
			else if (atQuay(tug) && room >= 1 && fuelStore.oil + fuelStore.bio >= 1) list.push({ key: "G", label: `Fill up: the quay has ${storeWord()}`, act: "feed" });
			else if (can && room >= 1) list.push({ key: "G", label: `Pour in a can of ${FUELS[can].name}`, act: "feed" });
			else if (atQuay(tug) && room >= 1) list.push({ label: "The quay's tank is dry" });
		}
		const home = raft.spot(quay);
		if (tankLevel(me.vessel, tank) < LOW && !nearQuay(tug.x, tug.z) && (tug.depth ?? 0) < 0.05 && !(tug.alt ?? 0)) list.push({ key: "H", label: `Whistle for a tow home: ${Math.min(Math.max(0, Math.floor(credits)), towFee(Math.hypot(home.x - tug.x, home.z - tug.z)))} credits`, act: "hold" });
		return list;
	};
	/** What the quay's fuel point and its still offer somebody standing at them. */
	const quayFuelKeys = (): { key?: string; label: string; act?: Act }[] => {
		const list: { key?: string; label: string; act?: Act }[] = [];
		if (atFuelPoint()) {
			const kind = FUEL_KINDS.find((one) => fuelStore[one] >= CAN);
			list.push(kind && cans.bio + cans.oil < CANS_MOST ? { key: "G", label: `Fill a jerrycan with ${FUELS[kind].name}: the quay has ${storeWord()}`, act: "feed" } : { label: `Fuel point: ${storeWord()}${cans.bio + cans.oil >= CANS_MOST ? ` · ${CANS_MOST} cans carried` : ""}` });
		}
		if (atStill()) {
			const fed = have("kelp") >= BATCH.kelp && have("fish") >= BATCH.fish;
			list.push(fed ? { key: "K", label: `Run the still: ${BATCH.kelp} ${itemName("kelp", 2).toLowerCase()} and ${BATCH.fish} ${itemName("fish").toLowerCase()} make ${BATCH.litres} L`, act: "make" } : { label: `Fuel still: wants ${BATCH.kelp} ${itemName("kelp", 2).toLowerCase()} and ${BATCH.fish} ${itemName("fish").toLowerCase()}` });
		}
		return list;
	};
	/** G at the helm: the quay's pump into the tank when she lies beside it, else a can from aboard. */
	const fillUp = () => {
		const tug = tugs[0];
		const energy = ENERGY[me.vessel];
		if (!tug || mode.creative) return audio.deny();
		if (energy.drive !== "liquid") {
			audio.deny();
			return ui.news(energy.drive === "wind" ? "She runs on the wind" : me.vessel === "skiff" ? "She charges in the sun, and faster beside the quay" : "She charges beside the quay");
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
			return ui.news(atQuay(tug) ? "The quay's tank is dry: run the still, or bring oil" : "No fuel aboard: fill a jerrycan at the quay", "bad");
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
		if (took) ui.news(`${full ? "Tank full" : "Fuelled"}: ${took} from the quay`, "good");
		dirty = true;
	};
	/** G at the fuel point, on foot: a jerrycan filled from the quay's tank, oil before bio-fuel. */
	const fillCan = () => {
		if (cans.bio + cans.oil >= CANS_MOST) {
			audio.deny();
			return ui.news(`${CANS_MOST} cans is all one person carries`, "bad");
		}
		const kind = FUEL_KINDS.find((one) => fuelStore[one] >= CAN);
		if (!kind) {
			audio.deny();
			return ui.news("Under a can's worth in the quay's tank", "bad");
		}
		fuelStore[kind] -= CAN;
		cans[kind]++;
		audio.pour();
		dirty = true;
		ui.news(`A jerrycan of ${FUELS[kind].name}: ${cans.bio + cans.oil} carried`, "good");
	};
	/** K at the still: a batch of bio-fuel from kelp and fish, into the quay's tank. */
	const pressFuel = () => {
		if (have("kelp") < BATCH.kelp || have("fish") < BATCH.fish) {
			audio.deny();
			return ui.news(`The still wants ${BATCH.kelp} ${itemName("kelp", 2).toLowerCase()} and ${BATCH.fish} ${itemName("fish").toLowerCase()}`, "bad");
		}
		if (fuelStore.bio + BATCH.litres > STORE_MOST) {
			audio.deny();
			return ui.news("The quay's tank is full", "bad");
		}
		draw("kelp", BATCH.kelp);
		draw("fish", BATCH.fish);
		fuelStore.bio += BATCH.litres;
		audio.pour();
		dirty = true;
		ui.news(`${BATCH.litres} L of bio-fuel into the quay's tank: ${storeWord()}`, "good");
	};
	/**
	 * Fuel from somewhere else (a village's pump, a trader, a find): `into` the boat the colonist is aboard, a can in
	 * the bag, or the quay's tank. Returns the litres that went in, for whoever sells it to charge for.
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
	 * H at the helm, low or dry and away from home: the Supplier's tug takes the boat's line and brings her in to the
	 * quay, for a callout and so much a hundred metres. Whoever cannot pay it all pays what they have.
	 */
	const towHome = () => {
		const tug = tugs[0];
		if (!tug || mode.creative || ENERGY[me.vessel].drive === "wind") return audio.deny();
		if (tankLevel(me.vessel, tankOf(me.vessel)) >= LOW) {
			audio.deny();
			return ui.news("She has enough to get home on", "bad");
		}
		if ((tug.depth ?? 0) > 0.05 || (tug.alt ?? 0) > 0) return audio.deny();
		const home = raft.spot(quay);
		const [dx, dz] = [tug.x - home.x, tug.z - home.z];
		const far = Math.hypot(dx, dz);
		if (far < 3.4) {
			audio.deny();
			return ui.news("She is at the quay", "bad");
		}
		const fee = Math.min(Math.max(0, Math.floor(credits)), towFee(far));
		credits -= fee;
		if (fee) ui.bump("credits");
		unhook();
		pass(1.2);
		// She is left lying off the quay on the side she was brought in from, bow to it.
		Object.assign(tug, raft.clearOfDecks(home.x + (dx / far) * 2.6, home.z + (dz / far) * 2.6, TUG_ROOM + 0.05), { heading: Math.atan2(-dz, -dx), speed: 0, turn: 0, kx: 0, kz: 0, called: null, roll: 0 });
		tug.boat.moveTo(tug.x, tug.z);
		tug.boat.face(-tug.heading);
		if (!above) follow.face(tug.heading, helmOf(me.vessel).look);
		audio.horn();
		dirty = true;
		ui.news(fee ? `The Supplier's tug brought her in: ${fee} credits` : "The Supplier's tug brought her in, and asked nothing", "good");
	};
	/** E away from the boat: she comes. One that is dry cannot, and is brought by the Supplier's tug for its fee; the skiff always can, on her panel or her oars. */
	const whistle = (own: (typeof tugs)[number]) => {
		const energy = ENERGY[me.vessel];
		const dry = !mode.creative && energy.drive !== "wind" && me.vessel !== "skiff" && tankLevel(me.vessel, tankOf(me.vessel)) <= 0.001;
		const fee = dry && !own.called ? Math.min(Math.max(0, Math.floor(credits)), towFee(Math.hypot(own.x - me.x, own.z - me.z))) : 0;
		credits -= fee;
		if (fee) ui.bump("credits");
		own.called = raft.clearOfDecks(me.x, me.z, TUG_ROOM + 0.05);
		own.way = null;
		audio.horn();
		return ui.news(dry ? `The ${boatWord()} is dry: the Supplier's tug brings her${fee ? `, for ${fee} credits` : ""}` : `${VESSELS[me.vessel].name} coming`, "good");
	};
	/** Every frame: the sun on a panel and the shore lead on a battery, for every boat nobody is driving; and the quay's pump while it runs. */
	const fuelTick = (dt: number) => {
		for (const piece of fuelPieces) piece.mesh.visible = piece.id === "fuelPoint" || living.owned("still") || mode.creative;
		if (mode.creative) return;
		const sun = sunNow();
		const own = tugs[0];
		const powered = flow.powerMade > flow.powerUsed;
		for (const id of VESSEL_ORDER) {
			if (ENERGY[id].drive !== "electric" || !hasBoat(id)) continue;
			const lying = spares.find((one) => one.kind === id);
			// The one out is run by its own helm while somebody is at it; one put away is at the quay.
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
		const range = rangeOf(me.vessel, tank, { sun: sunNow(), laden: me.towing >= 0, tuned: tunedNow() });
		return { drive: ENERGY[me.vessel].drive, level: mode.creative ? 1 : tankLevel(me.vessel, tank), bio: tank.bio, oil: tank.oil, kwh: tank.kwh, range: Number.isFinite(range) ? range * METRE : null, dead: motorNow.dead, rowing: motorNow.rowing, limp: motorNow.limp, solar: motorNow.solar, throttle: motorNow.level, pumping, shore: shoreFor(me.vessel, tug.x, tug.z), sun: sunNow(), store: { ...fuelStore }, cans: { ...cans } };
	};
	/** Boats left lying on the water when another was taken out away from the quay, in the world's frame: each can be swum to and boarded again. */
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
		// Away from the quay the boat left is left lying, and the new one put out beside it: there can be a tug, a sub and
		// a seaplane all out at once. At the quay one is put away for the other, as before.
		const beside = { x: tug.x - Math.sin(tug.heading) * 1.5, z: tug.z + Math.cos(tug.heading) * 1.5 };
		const room = !atQuay(tug) && !anywhere && (ground(beside.x, beside.z) ?? -9) < -0.3 && raft.nearestDeck(beside.x, beside.z).d > TUG_ROOM;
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
	const peers = new Map<string, { kind: VesselId | null; boat: ReturnType<typeof createBoat> | null; figure: ReturnType<typeof bodies.body> | null; tool?: string | null; crew?: Body | null; helm?: PeerHelm; decks: THREE.Mesh | null; deckKey: string; baseSeen?: object | null; parked?: { kind: string; boat: ReturnType<typeof createBoat> } | null; town?: { x: number; z: number; bx: number; bz: number }[]; beacon?: THREE.Mesh | null; glide: Glide }>();
	const dropPeer = (drawn: { boat: ReturnType<typeof createBoat> | null; figure: ReturnType<typeof bodies.body> | null; crew?: Body | null; decks: THREE.Mesh | null; parked?: { boat: ReturnType<typeof createBoat> } | null; beacon?: THREE.Mesh | null; town?: { x: number; z: number; bx: number; bz: number }[] }, id?: string) => {
		drawn.boat?.remove();
		if (id) drawn.parked?.boat.remove();
		if (id && drawn.beacon) scene.drop(drawn.beacon);
		if (id) {
			drawn.town = [];
			peerDecks.length = 0;
			for (const other of peers.values()) peerDecks.push(...(other.town ?? []));
		}
		if (drawn.figure) bodies.drop(drawn.figure);
		if (drawn.crew) bodies.drop(drawn.crew);
		if (drawn.decks) scene.drop(drawn.decks);
		if (id) peerTowns.clear(peerSlot(id));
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
	const beaconShape = painted(new THREE.OctahedronGeometry(0.06, 0).scale(0.7, 1.3, 0.7), [1, 0.86, 0.5]);
	const beaconPaint = scene.shader(STILL, FRAGMENT);
	/** The town as the others were last told of it, and when. */
	let townSaid: { at: number; dx: number; dz: number; text: string; base: { x: number; z: number; decks: [number, number][]; town: { berths: [number, number, number][]; uses: [number, string][]; levels: [number, number][]; uppers: [number, number][] }; mk?: number; mods?: Mods } } | null = null;
	/** What has been built freely, as the others were last sent it, and when. */
	let modsSaid: { at: number; stamp: number; mods: Mods } | null = null;
	/** Other players' towns, drawn by the same means as this world's other bases; each player has a slot of their own. */
	const peerTowns = (() => {
		const drawn = createOutposts(scene, true);
		return {
			set: (slot: number, record: BaseRecord) => {
				drawn.set(slot, record);
				drawn.shift(adrift.x, adrift.z);
			},
			clear: (slot: number) => drawn.clear(slot),
			debug: () => drawn.debug(),
			shift: (dx: number, dz: number) => drawn.shift(dx, dz),
			dispose: () => drawn.dispose(),
		};
	})();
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
	const slots = new Map<string, number>();
	const peerSlot = (id: string) => {
		let slot = slots.get(id);
		if (slot === undefined) {
			slot = 1000 + slots.size;
			slots.set(id, slot);
		}
		return slot;
	};
	/** E boards the tug, whistles for it or steps off; Space takes a waiting platform in tow or lets it go by a berth. */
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
		if (what === "place") return me.aboard < 0 ? placeBlock() : audio.deny();
		if (what === "dig") return me.aboard < 0 ? digBlock() : audio.deny();
		if (me.aboard >= 0 && myth.cue() && (what === "counter" || what === "hook")) return fendArm();
		if (what === "counter" || (me.wet && fight.cue && (what === "hook" || what === "fish"))) return strike();
		// Somebody on the decks to talk to: E has a word with them, even beside a cache (F opens that).
		if (what === "use" && me.aboard < 0 && !me.wet && life.use()) return;
		if ((what === "fish" || what === "use") && me.aboard < 0 && !me.wet && villageHere()?.cache && takeCache()) return;
		if ((what === "fish" || what === "use") && hoardHere() && takeHoard()) return;
		if (what === "boat") {
			changeBoat();
			return;
		}
		// At the helm G fills the tank (from the quay beside her, or a can aboard) and H whistles for a tow home; on
		// the quay G fills a can at the fuel point and K runs the still.
		if (what === "feed" && me.aboard === 0) return fillUp();
		if (what === "hold" && me.aboard === 0) return towHome();
		if (what === "feed" && atFuelPoint()) return fillCan();
		if (what === "make" && atStill() && !atBench()) return pressFuel();
		if (what === "fish" && me.aboard === 0 && me.vessel === "sub") {
			const tug = tugs[0];
			const got = tug && (tug.depth ?? 0) > 0.3 ? clawTarget(tug) : null;
			if (!got) return audio.deny();
			pocket(got.find, 0, true);
			return;
		}
		if ((what === "arm" || what === "trawl") && me.aboard >= 0 && me.vessel !== "tug") return audio.deny();
		if (what === "tool") {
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
		// Down in the rooms under the decks, making is fitting out the room stood in.
		if (what === "make" && me.cellar) return void refit();
		// At a drone dock (the cradle in the middle of the home quay, or a Drone dock built at the water's edge), K builds a drone.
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
		if (what === "stow") return stow();
		if (what === "sell") {
			for (const id of ITEM_IDS) if (foodOf(id) <= 0 && have(id) > 0) sell(id, have(id));
			return;
		}
		// Not out of a sub that is under: the hatch stays shut.
		if (what === "jump" && me.aboard === 0 && (tugs[0]?.depth ?? 0) > 0.05) return audio.deny();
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
			// Under a dome's moon pool: up the ladder into it, out of the water.
			const pool = poolOver();
			if (pool >= 0) {
				Object.assign(me, { wet: false, depth: 0, rising: false, towed: false, vx: 0, vy: 0, vz: 0 });
				seaDown(pool, domeOf(pool)?.level ?? 1);
				return ui.news("Glass dome", "good");
			}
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
		if (!tug && what === "use" && (me.cellar || hatchHere() >= 0) && useHatch()) return;
		if (!tug && me.cellar && what === "dive" && useHatch(true)) return;
		if (!tug && me.cellar) return audio.deny();
		if (!tug && (me.level || me.stair) && what !== "hook") {
			audio.deny();
			return ui.news("Go down to the deck first", "bad");
		}
		if (what === "fish") {
			const spot = tug ? null : fishingSpot();
			if (!spot) {
				audio.deny();
				return ui.news("Fish from a dock or the quay", "bad");
			}
			if (netOut() > 0) return audio.deny();
			// A cast from the quay lands food for the larder; often there is a fish in it for the bag as well.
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
				const deck = raft.nearestDeck(tug.x, tug.z);
				const shore = deck.d > STEP_REACH ? shoreSpot(tug) : null;
				if (shore) {
					// Bow on the sand: over it and ashore.
					unhook();
					Object.assign(me, { ...shore, aboard: -1, ashore: true, wet: false, trip: lightOf(cycle) === "day", wx: 0, wz: 0 });
					if (mythGround(shore.x, shore.z) === null) lurkers.landed(shore.x + adrift.x, shore.z + adrift.z);
					Object.assign(tug, { speed: 0, turn: 0, kx: 0, kz: 0, called: null });
					ui.helm(null);
					audio.dock();
					return;
				}
				if (deck.d > STEP_REACH) {
					audio.deny();
					return ui.news("Too far from a deck", "bad");
				}
				// A platform on the line is left lying where it is.
				unhook();
				const d = deck.d || 1;
				Object.assign(me, { x: deck.x + ((tug.x - deck.x) / d) * 0.6, z: deck.z + ((tug.z - deck.z) / d) * 0.6, aboard: -1 });
				Object.assign(tug, { speed: 0, turn: 0, kx: 0, kz: 0, called: null });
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
				Object.assign(own, raft.clearOfDecks(own.x, own.z, TUG_ROOM + 0.05), { speed: 0, turn: 0, kx: 0, kz: 0, called: null });
				follow.face(own.heading, helmOf(me.vessel).look);
				audio.horn();
			}
			return;
		}
		if (!tug) return;
		if (!VESSELS[me.vessel].tows) return;
		if (me.towing < 0) {
			const i = raft.waitingNear(tug.x, tug.z, HOOK_REACH);
			if (i < 0) return audio.deny();
			if (!ready(i)) {
				audio.deny();
				return ui.news(`Yard needs ${Math.ceil(leftToBuild(i))} s more`, "bad");
			}
			me.towing = i;
			const at = raft.afloat(i);
			me.tow = { x: at.x, z: at.z, vx: 0, vz: 0 };
			for (const other of tugs) if (other.job === i) other.job = -1;
			mark();
			audio.tow({ x: at.x, y: 0, z: at.z });
		} else if (raft.drop(me.towing, towReach())) {
			me.towing = -1;
			mark();
			aim();
			audio.dock();
		} else {
			audio.deny();
			ui.news("No berth near enough", "bad");
		}
	};
	/** A friend rings: ask them over, and if they like what they find they stay, and their family follows. */
	const ring = () => {
		nextCall = time + 45 + Math.random() * 40;
		const room = [...uses].reduce((sum, [i, use]) => sum + (use === "house" && raft.state(i) === "moored" ? holds(i) : 0), builtNow().beds);
		// Nobody ashore hears from the town until it has a mast to call from.
		// In Survival they are castaways who have seen the decks from the rocks: no mast is needed to hear them.
		if (telling || calling || room <= settlers || me.wet || me.move !== null) return;
		const id = 8000 + Math.floor(Math.random() * 900);
		const who = { id, name: nameOf(id), job: callingOf(id), mood: "happy" as Mood };
		audio.babble("happy");
		calling = true;
		ui.incident({ who, says: "I saw your decks from the rocks. I have not slept in three nights. Is there room?", choices: [{ label: "Come aboard", note: "", dim: false }, { label: "Not now", note: "", dim: false }] }, (n) => {
			calling = false;
			ui.incident(null);
			if (n !== 0) return;
			audio.choose();
			// They come in by boat, look round for a while, and make up their mind.
			const visitor = bodies.body([0.3 + 0.6 * hash(id, 1), 0.3 + 0.5 * hash(id, 2), 0.4 + 0.5 * hash(id, 3)], lookForSeed(id));
			const quayAt = raft.spot(quay);
			visitor.group.position.set(quayAt.x - 0.2, FREEBOARD, quayAt.z + 0.5);
			guests.push({ mesh: visitor, until: time + 25 });
			ui.news(`${who.name} is visiting`, "good");
			timers.after(time, 25 / HURRY, () => {
				if (gone) return;
				const liked = happy() || [...homes.values()].every((home) => moodOf(home.mood) !== "sad");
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
		const bed = -floorAt(nx + adrift.x, nz + adrift.z) - 0.12;
		if (depth > bed) {
			depth = bed;
			me.vy = Math.max(0, me.vy);
		}
		const land = ground(nx, nz);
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
		// The rooms under the decks and the glass domes are steel and glass: swum round, or into a dome by its moon pool from under it.
		if (!seaSolid(me.x, me.z, -me.depth) && seaSolid(nx, nz, -depth)) {
			if (!seaSolid(nx, nz, -me.depth)) {
				depth = me.depth;
				me.vy = 0;
			} else if (!seaSolid(nx, me.z, -depth)) {
				nz = me.z;
				me.vz = 0;
			} else if (!seaSolid(me.x, nz, -depth)) {
				nx = me.x;
				me.vx = 0;
			} else {
				[nx, nz, depth] = [me.x, me.z, me.depth];
				me.vx = me.vz = me.vy = 0;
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
	const landStep = (dt: number, ix: number, iy: number) => {
		body.breath = Math.min(kit().breath, body.breath + BREATH_BACK * dt);
		const here = ground(me.x, me.z);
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
		for (const [ux, uz] of [
			[me.wx, me.wz],
			[me.wx, 0],
			[0, me.wz],
		] as const) {
			const run = Math.hypot(ux, uz) * dt;
			if (run < 1e-6) continue;
			const [x, z] = [me.x + ux * dt, me.z + uz * dt];
			if (!stuck && peerBarred(me.x, knee, me.z, x, knee, z, true)) continue;
			const to = ground(x, z);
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
			if ((walled(x, z) && !walled(me.x, me.z)) || (to - here) / run > SLOPE || here - to > DROP) continue;
			Object.assign(me, { x, z });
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
		for (const i of raft.list()) {
			const use = uses.get(i);
			if (stateOf(i) !== "moored" || isUpper(i) || use === "dock" || use === "street") continue;
			const c = spotOf(i);
			// Only a hull the line runs through, between the two ends of it.
			const along = ((c.x - x) * (tx - x) + (c.z - z) * (tz - z)) / far;
			if (along < 0 || along > far || Math.abs((c.x - x) * nx + (c.z - z) * nz) > 1) continue;
			for (const side of [1, -1]) {
				const at = { x: c.x + nx * side * 1.3, z: c.z + nz * side * 1.3 };
				if (raft.nearestDeck(at.x, at.z).d < 1.1) continue;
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
		const way = flat < 0.3 ? "" : blocked ? ["round the quay", bend].filter(Boolean).join(" · ") : turned(ahead, right);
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
			const gait: Gait = me.asleep >= 0 ? "sleep" : me.move ? (me.move.arc < 0 ? "climb" : "vault") : me.wet ? (me.depth > 0.05 ? "dive" : speed > 0.12 ? "swim" : "tread") : me.stair ? "walk" : speed > 0.95 ? "run" : speed > 0.06 ? "walk" : "idle";
			me.mesh.pose(time, gait, speed);
			if (me.move) {
				const at = moveEye();
				me.mesh.group.position.set(at.x, at.y - EYE, at.z);
			} else if (me.asleep >= 0) {
				const bed = bunkAt();
				me.mesh.group.position.set(bed.x, raft.deckLift(bed.x, bed.z) + FREEBOARD + 0.1, bed.z);
			} else me.mesh.group.position.set(me.x, me.ashore ? (ground(me.x, me.z) ?? 0) : me.wet ? -0.09 - me.depth : footLift() + FREEBOARD + me.y + eyeLag, me.z);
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
		if (below && (belowSlide.x || belowSlide.y)) {
			// The view below swims where the keys send it, the way it is looking: no further than a long swim from whoever is looking.
			const yaw = follow.yaw();
			const [ix, iy] = [belowSlide.x, belowSlide.y];
			belowAt.x += (-Math.cos(yaw) * iy + Math.sin(yaw) * ix) * 1.5 * dt;
			belowAt.z += (-Math.sin(yaw) * iy - Math.cos(yaw) * ix) * 1.5 * dt;
			const far = Math.hypot(belowAt.x, belowAt.z);
			if (far > 14) Object.assign(belowAt, { x: (belowAt.x / far) * 14, z: (belowAt.z / far) * 14 });
		}
		if (time > reefAt + 0.5) {
			reefAt = time;
			gatherReef();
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
			ui.hotbar?.({ slots: barView.slots, at: barAt, pass: making.pass, turn: making.turn, why: ghost.visible ? ghostGoal.refused : "", tool: inHand ? { id: inHand, name: nodeOf(inHand)?.name ?? inHand, up: inHand === "telescope" && scope.up > 0.5 } : null });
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
		fuelTick(dt);
		if (me.aboard < 0) audio.motor(0, null);
		const tug = tugs[me.aboard];
		const [ix, iy] = me.held ? [me.held.ix, me.held.iy] : [me.ix, me.iy];
		push.x = push.z = 0;
		if (me.towing >= 0 && raft.state(me.towing) !== "towed") unhook();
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
			steer(tug, throttle, (me.crane ? 0 : ix) + kick, me.towing >= 0, dt, power, vessel.turn * (wasAloft ? FLIGHT.turn : 1), wasAloft ? FLIGHT.air : vessel.answers);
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
			// charged at the quay, and nowhere else.
			if (vessel.dives) {
				const floor = floorAt(tug.x + adrift.x, tug.z + adrift.z);
				// Flat, she drops her weight and comes up of herself: that takes no power.
				const flat = motorNow.dead;
				tug.depth = Math.min(Math.max(0, -floor - 0.5), Math.max(0, (tug.depth ?? 0) + (flat ? -SUB.blown : -me.up * SUB.rate) * dt));
				if (flat && tug.depth > 0.05 && !subSaid) ui.news("The battery is flat: coming up", "bad");
				subSaid = flat && tug.depth > 0.05;
			} else tug.depth = 0;
			// A seaplane gathers speed on the water, and with Space held past its lifting speed it flies: Space climbs, C dives,
			// and let slow it sinks back. It comes down on the water only: over land it holds a little above it.
			const surfaceHere = raft.heightAt(tug.x, tug.z, 1);
			if (vessel.flies) {
				const share = Math.abs(tug.speed) / (FULL * vessel.power);
				const aloft = (tug.alt ?? 0) > 0;
				if (aloft || (share >= FLIGHT.lift && me.up > 0)) {
					// She unsticks with a hop, clear of the water at once, whatever the length of the frame.
					let y = (aloft ? (tug.alt ?? 0) : surfaceHere + 0.06) + (share >= FLIGHT.lift ? me.up * FLIGHT.climb : -FLIGHT.sink) * dt;
					const land = ground(tug.x, tug.z);
					if (land !== null && land > -0.3) y = Math.max(y, land + 0.45);
					y = Math.min(FLIGHT.ceiling, y);
					// Climbing with flying speed on, she stays clear of a crest that comes up under her: only let down, or
					// too slow, does she touch. And she unsticks out of a trough as well as off a crest: a height is counted
					// from the sea's own level, where the bottom of a trough is below nothing, so she is lifted clear of that.
					const climbing = share >= FLIGHT.lift && me.up > 0;
					tug.alt = climbing ? Math.max(y, surfaceHere + 0.06, 0.02) : y > surfaceHere + 0.03 ? y : 0;
					if (aloft && !tug.alt) {
						audio.water();
						ui.news("Down on the water");
					} else if (!aloft && tug.alt) ui.news("Airborne", "good");
				} else tug.alt = 0;
				tug.boat.spin(dt * (6 + 40 * Math.min(1, share + 0.1 * Math.abs(iy))));
			} else tug.alt = 0;
			const aloftNow = (tug.alt ?? 0) > 0;
			if (!aloftNow) {
				// A sea's own current sets a hull down it, and weed takes her way off.
				const [ax, az] = [tug.x + adrift.x + origin[0], tug.z + adrift.z + origin[1]];
				const set = currentAt(ax, az);
				if ((set.vx || set.vz) && (ground(tug.x + set.vx * dt, tug.z + set.vz * dt) ?? -9) < -0.3) Object.assign(tug, { x: tug.x + set.vx * dt, z: tug.z + set.vz * dt });
				const weed = weedAt(ax, az);
				if (weed < 1) tug.speed *= Math.exp(-dt * (1 - weed) * 1.6);
			}
			// Land stops a hull: it can be put bow-on to a beach, and no further.
			if (!aloftNow && [0.6, 0, -0.6].some((d) => (ground(tug.x + Math.cos(tug.heading) * d, tug.z + Math.sin(tug.heading) * d) ?? -9) > -0.3) && ![0.6, 0, -0.6].some((d) => (ground(wasX + Math.cos(before) * d, wasZ + Math.sin(before) * d) ?? -9) > -0.3)) Object.assign(tug, { x: wasX, z: wasZ, heading: before, speed: 0, kx: 0, kz: 0 });
			const decks = raft.decks();
			// Decks, platforms lying on the water and the other tugs are bumped off where the hull really touches them: the
			// bow, the middle and the stern are each kept a deck's own breadth off, so a boat can lie alongside.
			const half = HULL_HALF[me.vessel];
			const touching = (solid: readonly { x: number; z: number }[], room: number) => {
				let most = 0;
				for (const d of [half, 0, -half]) {
					const [px, pz] = [tug.x + Math.cos(tug.heading) * d, tug.z + Math.sin(tug.heading) * d];
					const point = { ...tug, x: px, z: pz };
					most = Math.max(most, fend(point, solid, room));
					Object.assign(tug, { x: tug.x + point.x - px, z: tug.z + point.z - pz, speed: point.speed, kx: point.kx, kz: point.kz });
				}
				return most;
			};
			// A platform lying loose on the water is pushed along by a boat that runs into it, as far as nothing stops it:
			// a deck, the land or another platform in its way holds it, and then it holds the boat.
			let shoved = 0;
			if (!aloftNow) {
				const loose = raft.tows().filter((tow) => tow.i !== me.towing && tow.held);
				for (const tow of loose) {
					for (const d of [half, 0, -half]) {
						const [px, pz] = [tug.x + Math.cos(tug.heading) * d, tug.z + Math.sin(tug.heading) * d];
						const off = Math.hypot(tow.x - px, tow.z - pz);
						if (off >= DECK_TOUCH || off < 1e-3) continue;
						const [nx, nz] = [(tow.x - px) / off, (tow.z - pz) / off];
						let [x, z] = [tow.x + nx * (DECK_TOUCH - off), tow.z + nz * (DECK_TOUCH - off)];
						// What it is pushed against pushes back.
						for (const other of [...decks, ...loose.filter((one) => one !== tow)]) {
							const far = Math.hypot(x - other.x, z - other.z);
							if (far < 1.76 && far > 1e-3) [x, z] = [other.x + ((x - other.x) / far) * 1.76, other.z + ((z - other.z) / far) * 1.76];
						}
						if ((ground(x, z) ?? -9) > -0.3) continue;
						shoved = Math.max(shoved, Math.hypot(x - tow.x, z - tow.z));
						Object.assign(tow, { x, z });
						raft.haul(tow.i, x, z);
					}
				}
				// Pushing is slow work.
				if (shoved > 0) tug.speed *= Math.max(0, 1 - 2.2 * dt);
				// In a kraken's hold she makes what way she can against it.
				const kept = myth.drag();
				if (kept < 1) tug.speed *= Math.max(0, 1 - 3.4 * (1 - kept) * dt);
			}
			const hit = aloftNow
				? 0
				: Math.max(
						touching(decks, DECK_TOUCH),
						touching(
							raft.tows().filter((tow) => tow.i !== me.towing),
							DECK_TOUCH,
						),
						fend(
							tug,
							tugs.filter((other) => other !== tug && other.placed),
							1.3,
						),
					);
			// A bump can leave it pinned between two decks: there it is eased back out onto the water.
			if (!aloftNow && raft.nearestDeck(tug.x, tug.z).d < 0.9) Object.assign(tug, raft.clearOfDecks(tug.x, tug.z, DECK_TOUCH + 0.1));
			if (hit > 0.7 && time - me.bumped > 0.5) {
				me.bumped = time;
				audio.dock();
				// The harder she hits, the harder the knock.
				follow.kick(Math.min(0.7, 0.2 + 0.12 * hit));
			}
			// The view turns with the boat; a drag still looks about from the wheelhouse.
			follow.swing(tug.heading - before);
			if (me.towing >= 0) {
				// The platform on the line is as solid as the tug: decks, other platforms on the water and the land all stop it.
				const [towX, towZ] = [me.tow.x, me.tow.z];
				trail(me.tow, tug, [...decks, ...raft.tows().filter((tow) => tow.i !== me.towing)], dt);
				if ((ground(me.tow.x, me.tow.z) ?? -9) > -0.3) Object.assign(me.tow, { x: towX, z: towZ, vx: 0, vz: 0 });
				// Held fast, it holds the tug: the line does not stretch.
				if (Math.hypot(me.tow.x - tug.x, me.tow.z - tug.z) > 3.4) Object.assign(tug, { x: wasX, z: wasZ, speed: tug.speed * 0.5 });
				raft.haul(me.towing, me.tow.x, me.tow.z);
			}
			tug.boat.moveTo(tug.x, tug.z);
			tug.boat.face(-tug.heading);
			// Over the crest of a big wave, fast, the sea falls away quicker than the boat can: she flies, and comes down
			// with a smack. On the water she rides it; in the air she follows her own arc.
			const surface = raft.heightAt(tug.x, tug.z, 1);
			if (vessel.flies) Object.assign(tug, { y: aloftNow ? (tug.alt ?? 0) : surface, vy: 0, air: 0, sea: surface });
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
			const flying = vessel.dives ? 0 : Math.max(0, (tug.y ?? surface) - surface);
			tug.boat.sink((tug.depth ?? 0) - flying);
			// A sub noses down as it dives and up as it climbs, and leans into its speed; it streams bubbles from its
			// thrusters as fast as it goes. Every motor is heard, rising with the throttle.
			if (vessel.dives) {
				subPitch += ((me.up * 0.38 + Math.max(-0.12, Math.min(0.12, tug.speed * 0.03))) * ((tug.depth ?? 0) > 0.05 || me.up < 0 ? 1 : 0.2) - subPitch) * Math.min(1, dt * 3);
				tug.boat.pitch(subPitch);
				if ((tug.depth ?? 0) > 0.1) bubbleOut(tug, dt);
			} else if (vessel.flies) {
				// Nose up to climb and down to dive, and banked into a turn.
				tug.boat.pitch(aloftNow ? me.up * 0.22 : 0);
				// Banked into the turn: the wing on the inside of it goes down.
				tug.boat.trim(0, aloftNow ? Math.max(-0.5, Math.min(0.5, tug.turn * 0.45)) : 0);
			} else tug.boat.pitch(flying > 0.01 ? Math.max(-0.35, Math.min(0.35, (tug.vy ?? 0) * 0.3)) : 0);
			// A hard turn at speed in a big sea heels her over; held too long she goes over. A bad landing off a wave does
			// it at once. A sub under, or a seaplane in the air, cannot.
			if ((tug.depth ?? 0) < 0.05 && !aloftNow) {
				const strain = ((Math.abs(tug.turn) / (1.45 * vessel.turn)) * (Math.abs(tug.speed) / (FULL * vessel.power)) * calm * 2) / STEADY[me.vessel];
				tipping = Math.max(0, tipping + (strain > 1 ? (strain - 1) * 1.6 : -0.8) * dt);
				if (tipping > 1 || landedBadly) capsize(tug);
			} else tipping = 0;
			landedBadly = false;
			tug.roll = Math.sign(tug.turn || 1) * Math.min(0.55, tipping * 0.55);
			if (!vessel.sails && !(vessel.flies && aloftNow)) tug.boat.trim(0, tug.roll);
			// A motor with nothing to run on is silent; oars make no hum; an electric one whines quietly.
			const running = !vessel.sails && !(motorNow.dead && !motorNow.limp) && !motorNow.rowing;
			audio.motor(running ? Math.min(1, Math.abs(tug.speed) / (2.4 * vessel.power) + 0.15 * Math.abs(me.up) * (vessel.dives ? 1 : 0) + (ENERGY[me.vessel].drive === "electric" && motorNow.level < 0.02 ? 0 : 0.08)) : 0, vessel.sails ? null : me.vessel === "tug" || me.vessel === "sub" ? me.vessel : me.vessel === "skiff" ? "electric" : "skiff");
			tug.line.visible = me.towing >= 0;
			if (me.towing >= 0) stretch(tug.line, tug.boat.stern(), { x: me.tow.x, y: FREEBOARD + 0.05, z: me.tow.z });
			// Bow against a deck with the engine ahead, it pushes the whole town: as far as nothing holds it.
			const hard = raft.nearestDeck(tug.x, tug.z);
			const [tx, tz] = [hard.x - tug.x, hard.z - tug.z];
			const into = (Math.cos(tug.heading) * tx + Math.sin(tug.heading) * tz) / (Math.hypot(tx, tz) || 1);
			if (iy > 0.05 && me.towing < 0 && Math.hypot(hard.x - tug.x - Math.cos(tug.heading) * HULL_HALF[me.vessel], hard.z - tug.z - Math.sin(tug.heading) * HULL_HALF[me.vessel]) < DECK_TOUCH + 0.12 && into > 0.5) [push.x, push.z] = [Math.cos(tug.heading) * TUG_PUSH * iy * into, Math.sin(tug.heading) * TUG_PUSH * iy * into];
		} else if (me.wet) {
			const [px, pz, pd] = [me.x, me.z, me.depth];
			swimStep(dt, ix, iy);
			if (kitWorks.size() && me.wet) {
				const room = kitWorks.roomAt(me.x, -me.depth - 0.06, me.z, GRID);
				// What is built is as solid to a swimmer as to a walker; through a door into a room the sea is shut out of,
				// they stand up dry on its floor.
				if (barred(px, -pd - 0.06, pz, me.x, -me.depth - 0.06, me.z)) Object.assign(me, { x: px, z: pz, depth: pd, vx: 0, vy: 0, vz: 0 });
				else if (room) {
					Object.assign(me, { wet: false, ashore: false, depth: 0, rising: false, towed: false, level: 0, y: GRID_Y + room.at[1] * RISE - FREEBOARD, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0 });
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
		} else if (me.stair && storeys(me.on) > me.stair.base) {
			climb(iy, dt);
		} else {
			// An upper deck taken down from under them: back on the deck below.
			if ((me.level || me.stair) && (storeys(me.on) < Math.max(me.level, me.stair ? me.stair.base + 1 : 0) || (me.level > 0 && !me.stair && !has(me.on, me.level)))) Object.assign(me, { level: 0, y: 0, stair: null, on: -1 });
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
				// Walking onto the foot of a stair, or its head, takes them onto it.
				const by = me.level ? me.on : raft.nearestDeck(me.x, me.z).i;
				if (uppers.has(by) && !me.cellar) {
					const [at, going] = [onDeck(by, me.x, me.z), onDeck(by, spotOf(by).x + dx, spotOf(by).z + dz)];
					// The foot of the lower flight, and the open end of the well at the head of the upper one: walked into, not past.
					// On a deck with one over it and one under, both stairs are there, side by side: the one going up by the rail,
					// the one going down inside it.
					const [canUp, canDown] = [has(by, me.level + 1), me.level > 0 && (has(by, me.level - 1) || (me.level === 1 && !air.has(by)))];
					const upMouth = canUp && at.x > (canDown ? 0.68 : 0.62) && at.x < 0.85 && at.z > 0.2 && at.z < 0.46;
					const downMouth = canDown && at.x > 0.5 && at.x < (canUp ? 0.68 : 0.75) && at.z > 0.31 && at.z < 0.54;
					if ((upMouth || downMouth) && going.z < -0.35 && Math.abs(going.x) < 1.2 * -going.z) {
						me.on = by;
						me.wx = me.wz = 0;
						me.stair = upMouth ? { s: 0.001, dir: 1, seg: 0, base: me.level } : { s: stairLength - 0.001, dir: -1, seg: flights.length - 1, base: me.level - 1 };
						return climb(0, 0);
					}
				}
			}
			const ease = 1 - Math.exp(-dt / (n > 0.05 ? 0.11 : 0.08));
			me.wx += (tx - me.wx) * ease;
			me.wz += (tz - me.wz) * ease;
			const [sx, sz] = [me.wx * dt, me.wz * dt];
			if (Math.hypot(sx, sz) > 1e-5) {
				// What stands on the deck is solid: a build, the rails and posts round the rim, the stair up to a deck above.
				// Somebody who finds themselves inside something (set down there, or it was built round them) walks out of it.
				const floor = (x: number, z: number) => (me.cellar ? seaAt(x, z, me.deep) >= 0 : me.level ? levelBase(x, z) >= 0 : standAt(x, z) !== null);
				// Shut in on every side (set down in a gap between things): let out, rather than left there.
				// What stands on the decks is not in the way of somebody down in a room under them.
				const hard = (x: number, z: number) => (!me.level && !me.cellar && me.y < -0.05 ? false : hardAt(x, z));
				const penned = () => [0, 1, 2, 3, 4, 5, 6, 7].every((k) => !floor(me.x + 0.08 * Math.cos(k * 0.785), me.z + 0.08 * Math.sin(k * 0.785)) || hard(me.x + 0.08 * Math.cos(k * 0.785), me.z + 0.08 * Math.sin(k * 0.785)));
				const inside = hard(me.x, me.z) || (wedged > 1 && penned());
				// Up on modules, over the heads of what stands on the deck, none of that is in the way.
				// One module up is over the rail round a deck's rim (a metre high), though not over what is built in its middle.
				const atRim = (x: number, z: number) => {
					const near = raft.nearestDeck(x, z);
					if (near.i < 0) return true;
					const l = onDeck(near.i, x, z);
					return !inHex(l.x, l.z, 0.84);
				};
				const clear = (x: number, z: number) => {
					const up = standAt(x, z) ?? 0;
					// A floor laid across a deck's rim is a gangway through its rail.
					const laid = kitWorks.size() > 0 && kitWorks.underfoot(x, z, FREEBOARD + me.y, GRID).top !== null;
					return up > 0.2 || ((up > 0.1 || laid) && atRim(x, z));
				};
				const ok = (x: number, z: number) => floor(x, z) && !(!me.level && !me.cellar && barred(me.x, FREEBOARD + me.y + 0.06, me.z, x, FREEBOARD + me.y + 0.06, z, true)) && (inside || (!me.level && !me.cellar && clear(x, z)) || !hard(x, z));
				const [fromX, fromZ] = [me.x, me.z];
				if (ok(me.x + sx, me.z + sz)) Object.assign(me, { x: me.x + sx, z: me.z + sz });
				else if (!me.level && !me.cellar && FREEBOARD + me.y < -0.05 && standAt(me.x + sx, me.z + sz) === null && !barred(me.x, FREEBOARD + me.y + 0.06, me.z, me.x + sx, FREEBOARD + me.y + 0.06, me.z + sz, true) && !kitWorks.dryAt(me.x + sx, FREEBOARD + me.y + 0.06, me.z + sz, GRID)) {
					// Out of a room under the water by its door: into the sea, at the depth of its floor.
					Object.assign(me, { x: me.x + sx, z: me.z + sz, wet: true, depth: Math.max(0.1, -(FREEBOARD + me.y) - 0.07), y: 0, rising: false, vx: me.wx * 0.6, vy: 0, vz: me.wz * 0.6, wx: 0, wz: 0 });
					audio.water();
					return ui.prompt(null);
				} else {
					// At a run, a rail with open water beyond is taken in stride.
					const rail = sprint && time - vaulted > 0.8 ? (vaultSpot() ?? ledgeSpot()) : null;
					if (rail && (rail.x - me.x) * me.wx + (rail.z - me.z) * me.wz > 0.5 * Math.hypot(rail.x - me.x, rail.z - me.z) * Math.hypot(me.wx, me.wz)) {
						vaulted = time;
						jump();
						return ui.prompt(null);
					}
					if (ok(me.x + sx, me.z)) {
						me.x += sx;
						me.wz *= 0.5;
					} else if (ok(me.x, me.z + sz)) {
						me.z += sz;
						me.wx *= 0.5;
					} else me.wx = me.wz = 0;
				}
				// On the decks' own level the height underfoot is the deck's, or the top of whatever module is stood on.
				if (!me.level && !me.cellar) me.y = standAt(me.x, me.z) ?? me.y;
				// Along a tunnel into the room under the deck beside: that is the deck they are under now.
				if (me.cellar) me.on = seaAt(me.x, me.z, me.deep) >= 0 ? seaAt(me.x, me.z, me.deep) : me.on;
				// Across onto the deck beside, where one carries on at this height: that is the deck they are on now.
				if (me.level) {
					const now = levelBase(me.x, me.z);
					if (now >= 0) me.on = now;
				}
				// How long they have pushed at something without moving: after a second it is looked at whether they are shut in.
				wedged = Math.hypot(me.x - fromX, me.z - fromZ) < 1e-5 && n > 0.05 ? wedged + dt : 0;
				me.strode += Math.hypot(me.x - fromX, me.z - fromZ);
				if (Math.hypot(me.wx, me.wz) > 0.05) me.facing = Math.atan2(me.wx, me.wz);
			}
			// A deck that has gone from under them: back onto the nearest.
			const under = raft.nearestDeck(me.x, me.z);
			if (me.cellar && !roomHas(me.on, me.deep)) Object.assign(me, { cellar: false, y: 0, deep: 1, on: -1 });
			if (!me.level && !me.cellar && under.i >= 0 && under.d > 1.05 && standAt(me.x, me.z) === null) Object.assign(me, { x: under.x + ((me.x - under.x) / under.d) * 0.9, z: under.z + ((me.z - under.z) / under.d) * 0.9 });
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
		const droneKey: { key?: string; label: string; act?: Act }[] = dockHere() && !atBench() ? [{ key: "K", label: `Build a drone${costText(droneCost()) ? ` · ${costText(droneCost())}` : ""}`, act: "make" as const }] : [];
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
				...(me.towed ? [{ key: "H", label: "Let go", act: "hold" as const }, { label: "It goes where you look" }] : []),
				...(poolOver() >= 0
					? [{ key: "E", label: "Up into the dome", act: "use" as const }]
					: spareNear()
					? [{ key: "E", label: `Climb aboard the ${VESSELS[spareNear()?.kind ?? "tug"].name.toLowerCase()}`, act: "use" as const }]
					: tugs[0]?.upset !== undefined
					? out && out.d <= 0.001 && out.kind === "tug"
						? [{ key: "E", label: "Right the boat", act: "use" as const }]
						: [{ label: "Swim to the boat to right her" }]
					: out && out.d <= 0.001 && me.depth <= 0.5
						? [{ key: "E", label: out.kind === "ladder" ? "Climb the ladder" : out.kind === "dock" ? "Climb onto the dock" : `Climb aboard the ${VESSELS[me.vessel].name.toLowerCase()}`, act: "use" as const }]
						: !me.towed
							? [{ key: "E", label: tugs[0]?.called ? "Whistle again" : `Call the ${VESSELS[me.vessel].name.toLowerCase()}`, act: "use" as const }]
							: []),
				...(find ? [find.lies === "shoal" && time - me.netted < netWait() ? { label: "Net is out" } : { key: "F", label: takeWord(find), act: "fish" as const }] : []),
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
		const target = aim();
		if (time > nextCall) ring();
		const own = tugs[0];
		if (!tug) {
			const near = own ? Math.hypot(own.x - me.x, own.z - me.z) <= BOARD_REACH : false;
			const casting = !me.level && !me.stair && fishingSpot() !== null;
			if (below && me.aboard < 0)
				return ui.prompt([
					...(building ? [] : [{ key: "F", label: followed === null ? "Follow a drone" : "Follow the next drone", act: "fish" as const }]),
					...droneKey,
					{ label: fleetLine() },
					{ key: "W A S D", label: "Swim the view" },
					{ key: "Drag", label: "Look" },
					{ key: "Scroll", label: "Depth" },
					{ label: "Supplier: seabed builds" },
				]);
			if (me.stair) return ui.prompt([{ key: "W", label: me.stair.dir > 0 ? "Up the stair" : "Down the stair" }, { key: "S", label: "Back" }]);
			if (me.cellar) {
				// Down in the rooms under the decks: which level, what this one is fitted out as, and the ladder.
				const j = seaAt(me.x, me.z, me.deep);
				const fit = j >= 0 ? (SEA_FITS.find((f) => f.id === fitOf(j, me.deep))?.label ?? "") : "";
				const ladder = atLadder();
				const dome = me.on >= DOME_IDS;
				const deeper = !dome && seaLevels(me.on) > me.deep;
				return ui.prompt([
					{ label: dome ? `Glass dome · ${shown(-seaFloor(me.deep))} m down` : `Lower deck${seaLevels(me.on) > 1 ? ` · level ${me.deep} of ${seaLevels(me.on)}` : ""} · ${shown(-seaFloor(me.deep))} m down` },
					...(dome
						? ladder
							? [{ key: "C", label: "Out through the moon pool", act: "dive" as const }]
							: [{ label: "Moon pool: the yellow square" }]
						: ladder
						? [{ key: "E", label: me.deep > 1 ? "Up the ladder" : "Up the hatch", act: "use" as const }]
						: [{ label: "Ladder: by the wall, toward the hatch" }]),
					...(ladder && deeper ? [{ key: "C", label: "Down the ladder", act: "dive" as const }] : []),
					...(j >= 0 ? [{ key: "K", label: `Fit out: ${fit}`, act: "make" as const }] : []),
					...(fit === "Bunks" ? [{ label: "Sleeps 4" }] : fit === "Garden" ? [{ label: "Greens under lamps: 1.2 kg a day for 6 kWh" }] : []),
					...scopeKey,
					{ key: "W A S D", label: "Walk" },
					{ key: "Drag", label: "Look" },
				]);
			}
			const rail: { dock?: boolean; ledge?: boolean } | null = vaultSpot() ?? (ledgeSpot() ? { ledge: true } : null);
			if (me.level)
				return ui.prompt([
					{ label: me.level > 1 ? `Upper deck ${me.level}` : "Upper deck" },
					...(rail ? [{ key: "J", label: "Jump from the rail", act: "jump" as const }] : []),
					...scopeKey,
					{ key: "W A S D", label: "Walk" },
					{ label: me.level < storeys(me.on) ? "Stairs: up by the rail, down inside it" : "Stair: walk onto its head" },
				]);
			const stairHere = uppers.has(raft.nearestDeck(me.x, me.z).i);
			const ready = atBench() ? living.ready()[0] : undefined;
			ui.prompt([
				// One of the Supplier's builds held on foot: a click sets it on the deck looked at.
				...(tool && tool !== "clear" && tool !== "upgrade" && !building && !above ? [{ key: "Click", label: `Build: ${titleOf(tool)}` }] : []),
				...(atBench() ? [ready ? { key: "K", label: `Make: ${ready.name}`, act: "make" as const } : { key: "Tab", label: "Workbench", act: "tech" as const }] : []),
				...quayFuelKeys(),
				...(atBunk() ? [sleepy() ? { key: "Z", label: "Sleep till morning", act: "sleep" as const } : { label: "Bunk: sleep here from evening" }] : []),
				...(stairHere ? [{ label: "Stair: walk onto its foot" }] : []),
				...(hatchHere() >= 0 ? [{ key: "E", label: "Down the hatch", act: "use" as const }] : lowers.has(raft.nearestDeck(me.x, me.z).i) ? [{ label: "Hatch: the yellow square" }] : []),
				...(casting ? [netOut() > 0 ? { label: `Net is out · ${Math.ceil(netOut())} s` } : { key: "F", label: "Fish", act: "fish" as const }] : []),
				near ? { key: "E", label: `Board the ${boatWord()}`, act: "use" } : own?.called ? { key: "E", label: "Whistle again", act: "use" } : { key: "E", label: `Call the ${boatWord()}`, act: "use" },
				...(rail ? [{ key: "J", label: rail.dock ? "Step into the water" : rail.ledge ? "Jump in: or run off the edge" : "Vault the rail: or run at it", act: "jump" as const }] : []),
				...(atHarbour() && carried() > 0 ? [{ key: "T", label: "Stow the bag", act: "stow" as const }] : []),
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
		const hauled = me.towing >= 0;
		const lying = hauled || !VESSELS[me.vessel].tows ? -1 : raft.waitingNear(tug.x, tug.z, HOOK_REACH);
		const next = nextVessel();
		const ashore = raft.nearestDeck(tug.x, tug.z).d <= STEP_REACH;
		const beach = ashore ? null : shoreSpot(tug);
		const crane = hauled ? null : craneTarget();
		ui.prompt([
			...(myth.cue() ? [{ key: "Space", label: armCue.open ? "Strike" : "Strike when the ring meets the mark", act: "counter" as const }] : []),
			...(beach ? [{ key: "E", label: "Step ashore", act: "use" as const }] : []),
			...chestKey(),
			...fuelKeys(tug),
			...(next && canChange(tug) ? [{ key: "Y", label: `Change to the ${VESSELS[next].name.toLowerCase()}`, act: "boat" as const }] : []),
			...(VESSELS[me.vessel].flies ? [(tug.alt ?? 0) > 0 ? { key: "Space C", label: "Climb, dive" } : { key: "Shift Space", label: "Take off" }] : []),
			...(me.vessel === "sub" ? [{ key: "C", label: "Dive" }, { key: "Space", label: "Surface" }, ...((tug.depth ?? 0) > 0.3 ? [{ key: "F", label: clawTarget(tug) ? `Claw: ${clawTarget(tug)?.label}` : "Claw", act: "fish" as const }] : [])] : []),
			...(living.owned("boatNet") && me.vessel === "tug" ? [{ key: "N", label: me.trawl ? "Haul the trawl" : "Shoot the trawl", act: "trawl" as const }] : []),
			...(me.lift
				? [{ label: "Crane lifting" }]
				: me.crane
					? [{ key: "Space", label: crane ? `Hook ${crane.label}` : "Swing the hook over something", act: "hook" as const }, { key: "A D", label: "Swing" }, { key: "W S", label: "Reach" }, { key: "X", label: "Stow the crane", act: "arm" as const }]
					: living.owned("boatArm") && me.vessel === "tug"
						? [{ key: "X", label: crane ? `Work the crane: ${crane.label} in reach` : "Work the crane", act: "arm" as const }]
						: []),
			...(atLocker() && carried() > 0 ? [{ key: "T", label: "Stow in the locker", act: "stow" as const }] : []),
			...(Math.abs(tug.speed) < 1.2 && (tug.depth ?? 0) < 0.05 ? [{ key: "J", label: "Jump in", act: "jump" as const }] : []),
			...(hauled
				? [target ? { key: "Space", label: target.own ? "Moor in its berth" : "Moor in this berth", act: "hook" as const } : { label: "No berth in reach" }]
				: lying >= 0
					? [ready(lying) ? { key: "Space", label: "Take in tow", act: "hook" as const } : { label: `Yard needs ${Math.ceil(leftToBuild(lying))} s more` }]
					: []),
			...(ashore ? [{ key: "E", label: hauled ? "Step off, leave the tow" : "Step off", act: "use" as const }] : []),
			...scopeKey,
			...(!hauled && lying < 0 && !ashore && !me.crane && !me.lift ? (me.vessel === "dinghy" ? [{ key: "A D", label: "Tiller" }, { key: "S", label: "Spill the wind" }] : [{ key: "W S", label: motorNow.rowing || (motorNow.dead && ENERGY[me.vessel].oars > 0 && !motorNow.limp) ? (me.vessel === "skiff" ? "Oars" : "Paddle") : "Engine" }, { key: "A D", label: "Rudder" }, { key: "Shift", label: "Full ahead" }]) : []),
		]);
		const compass = bearing(Math.cos(tug.heading), Math.sin(tug.heading));
		const order = hauled ? orders.get(me.towing) : undefined;
		ui.helm({
			knots: Math.abs(tug.speed) * 1.94,
			astern: tug.speed < -0.05,
			degrees: compass.degrees,
			point: compass.point,
			engine: helmWord(tug, iy, way.state === "Pushed"),
			tow: hauled ? (PLATFORMS.find((kind) => kind.id === order?.kind)?.label ?? "Platform") : null,
			berth: hauled ? (target ? `${shown(target.d)} m` : "Out of reach") : null,
			// The boats there are to change to, the one in use first marked: at the quay, or anywhere in Creative.
			fleet: next && canChange(tug) ? VESSEL_ORDER.filter(hasBoat).map((id) => ({ id, name: VESSELS[id].name, on: id === me.vessel })) : null,
			// The bearing to the mark steered for, beside the boat's own heading.
			steer: ((to) => (to ? { label: to.label, degrees: to.degrees, point: to.point } : null))(steering()),
			fuel: fuelView(tug),
		});
	};

	/** What cancelling an order gives back: all of it while the yard is building, half once the platform is on the water. */
	const refund = (i: number) => {
		const paid = orders.get(i)?.paid ?? 0;
		return ready(i) ? Math.floor(paid / 2) : paid;
	};
	const fleet = () => {
		const b = raft.bounds();
		const toward = (i: number) => {
			const at = raft.berthOf(i);
			return at ? bearing(at.x - b.x, at.z - b.z).point : "";
		};
		const queue = [...orders.keys()];
		return {
			tugs: tugs.map((tug, n) => {
				const yours = n === 0;
				const job = tug.job;
				const doing = yours ? "yours" : job < 0 ? "idle" : !raft.waiting(job) ? "towing" : ready(job) ? "fetching" : "waiting";
				return { n, doing, order: job, queue: queue.indexOf(job) + 1, berth: job >= 0 ? toward(job) : "", free: !yours && doing !== "towing" };
			}),
			orders: queue.map((i, n) => {
				const order = orders.get(i);
				const state = raft.state(i);
				const left = Math.ceil(leftToBuild(i));
				const phase = state === "gliding" ? "mooring" : state === "towed" && !raft.waiting(i) ? "towing" : i === me.towing ? "on your line" : left > 0 ? "building" : "ready";
				return {
					i,
					queue: n + 1,
					kind: PLATFORMS.find((kind) => kind.id === order?.kind)?.label ?? "",
					berth: toward(i),
					left,
					phase,
					tug: tugs.findIndex((tug) => tug.job === i),
					urgent: order?.urgent ?? false,
					/** What cancelling gives back; null once it is past cancelling. */
					refund: state === "towed" ? refund(i) : null,
					/** Whether a tug can still be sent to it. */
					open: waiting(i) && i !== me.towing,
				};
			}),
		};
	};
	const taxes = () => {
		const now = rates();
		const made = takings(now);
		const total = weighing();
		const mood = taxMood(now);
		const sadAt = (shift: number) => [...homes.keys()].filter((house) => moodOf(deserved(house, total + shift)) === "sad").length;
		// A step now is free if it belongs to the decision being made, or the last one has sunk in.
		const sore = !mode.creative && !flurry && rested < taxRest() && churn < TAX_UNREST_MOST ? TAX_UNREST : 0;
		const step = (key: keyof Rates, by: number) => {
			const rate = now[key] + by;
			if (rate < 0 || rate > TAX_MAX) return null;
			const at = { ...now, [key]: rate };
			const shift = taxMood(at) - mood - sore;
			return { rate, income: takings(at)[key], mood: (taxMood(at) - mood) * 100, unrest: -sore * 100, sad: sadAt(shift) };
		};
		return {
			/** Credits a shift from all three, the decks' upkeep a shift, and one hand-harvest of a level-1 farm. */
			income: made.tax + made.fishTax + made.mineTax,
			upkeep: upkeep(),
			harvest: ((HARVEST * mode.wages * tax) / 100) * bonus(),
			/** Mood points the rates cost or give now, households heading for sad, mood points lost to changes made too soon, and seconds until a change is free again. */
			mood: mood * 100,
			sad: sadAt(0),
			unrest: -TAX_UNREST * churn * 100,
			wait: sore ? Math.ceil(taxRest() - rested) : 0,
			penalty: TAX_UNREST * 100,
			rest: taxRest(),
			step: TAX_STEP,
			rows: RATES.map((key) => ({ key, rate: now[key], income: made[key], down: step(key, -TAX_STEP), up: step(key, TAX_STEP) })),
		};
	};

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
		// A night ended afloat adds to the run of them; one ended on the land ends it.
		if (me.ashore) todo.set("streak", 0);
		else todo.add("streak");
		// On the gentlest difficulty a lost life is back by morning.
		if (mode.mends && body.lives < kit().life) body.lives++;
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
		if (!tug && me.wet && me.depth > 0.05) return { kind: "under", depth: me.depth };
		// A sub under the water is a small steel room.
		if (tug && (tug.depth ?? 0) > 0.3) return { kind: "room" };
		if (!tug && me.cellar) return { kind: me.on >= DOME_IDS ? "dome" : "room" };
		// A room built under the waterline that the sea is shut out of.
		if (!tug && !me.wet && !me.ashore && !me.level && FREEBOARD + me.y < -0.05 && kitWorks.size() > 0 && kitWorks.dryAt(me.x, FREEBOARD + me.y + 0.06, me.z, GRID)) return { kind: "room" };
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
		audio.setSpace(space);

		// The colonist's own body: a footfall every stride, a swish on every stroke,
		// the rungs of a ladder, both feet after a vault, and the air they let go under the water.
		if (onFoot && !me.wet && !me.move && me.asleep < 0) {
			if (Math.floor(me.strode / STRIDE) !== Math.floor(hearing.strode / STRIDE)) {
				const surface: Surface = me.ashore ? "sand" : me.cellar || space.kind === "room" ? "steel" : weather === "Storm" ? "wet" : "plank";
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
			if (speed > 0.08 && speed < 30 && !vessel.sails) boats.push({ id: `peer${id}`, x, y: 0, z, level: Math.min(1, speed / 2.4 + 0.1), kind: drawn.kind === "tug" || drawn.kind === "sub" ? drawn.kind : "skiff" });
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
	const costs = () => Object.fromEntries(BUILDS.map((b) => [b.id, price(b)])) as Record<BuildId, number>;

	return {
		/** Advances the game; returns what to hand `scene.frame()`. */
		tick(now: number, dt: number, width: number, height: number) {
			// No frame moves the game on by more than a short step, and the game's clock moves only by what it is stepped
			// by: a tab back from the background, or a stall, does not throw anything by the length of it.
			dt = Math.min(Math.max(0, dt), MAX_STEP);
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
			size = { width, height };
			raft.tick(now, 0);
			structures.tick(now);
			models.tick(now, working);
			drive(dt);
			planLanes();
			sail(dt);
			runLanes(dt);

			cycle = dayAfter(cycle, dt);
			if (cycle >= 1) {
				cycle -= 1;
				day++;
				audio.dawn();
				dirty = true;
				dawn();
				lend();
			}
			if (now > weatherUntil) forecast();
			finds.tick(clock());
			if (laddersStale) hangLadders();
			finds.attend(time, { x: scene.camera.position.x + adrift.x, y: scene.camera.position.y, z: scene.camera.position.z + adrift.z }, scene.camera.quaternion);
			shore(dt);
			bodily(dt);
			for (const guest of [...guests]) {
				// A visitor looks about: a few steps one way, a stand, a few steps back.
				const beat = ((guest.until - time) % 8) / 8;
				const pacing = beat > 0.25 && beat < 0.5 ? 1 : beat > 0.75 ? -1 : 0;
				guest.mesh.group.position.x += pacing * 0.09 * dt;
				guest.mesh.group.rotation.y = pacing >= 0 ? Math.PI / 2 : -Math.PI / 2;
				guest.mesh.group.position.y = raft.deckLift(guest.mesh.group.position.x, guest.mesh.group.position.z) + FREEBOARD;
				guest.mesh.pose(time, pacing ? "walk" : "idle", pacing ? 0.09 : 0);
				if (time < guest.until) continue;
				bodies.drop(guest.mesh);
				guests.splice(guests.indexOf(guest), 1);
			}
			// A flurry of tax steps closes into one decision; a decision left alone is forgiven in time.
			if (flurry) {
				flurry.quiet += dt;
				if (flurry.quiet > TAX_FLURRY) {
					flurry = null;
					rested = 0;
				}
			} else {
				rested += dt;
				if (churn > 0 && rested > taxRest()) churn = Math.max(0, churn - dt / taxRest());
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
			if (tier >= 1 && now > nextDisaster && !omen) disaster();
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

			let changed = false;
			const speed = (dt / mode.grow) * map.crops * (weather === "Storm" ? 0.6 : 1) * (studied("rotation") ? RESEARCH_GIVES.rotation : 1);
			// A crop grows a little every frame, over minutes; how far along it is drawn is sent to the GPU ten times a
			// second (and when it ripens), not sixty: every cell's growth goes each time any one of them changes.
			const shown = performance.now();
			const paint = shown - grewAt >= 100 || shown < grewAt;
			if (paint) grewAt = shown;
			for (const [i, crop] of crops) {
				if (crop.growth >= 1) continue;
				crop.growth = Math.min(1, crop.growth + speed);
				if (paint || crop.growth >= 1) {
					grow.setX(i, crop.growth);
					changed = true;
				}
				if (crop.growth >= 1 && !crop.rung) {
					crop.rung = true;
					if (now - lastRipe > 0.6) {
						lastRipe = now;
						audio.ripe();
					}
				}
			}
			if (changed) grow.needsUpdate = true;

			if (now - lastShift >= SHIFT) {
				// From when it was due, not from this frame: the shifts do not slip by a frame each.
				lastShift += SHIFT;
				shiftsPaid++;
				payday();
				dirty = true;
			}
			fly(now);
			feel(dt);

			flow = flowOf(townNow());
			const moods = [...homes.values()].map((home) => home.mood);
			// The goal line says one thing: the tracked mission's next step; else, in the first hour, its next step; else
			// what the next tier takes. Practice has its own steps (tour.ts), and none of these over them.
			ui.goals(world.gym ? null : (missionGoal() ?? firstStep() ?? tierGoals(tier + 1, tierView())));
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
				credits: mode.creative ? null : credits,
				residents,
				jobs,
				goal: 0,
				platforms: raft.moored(),
				day,
				phase: phaseAt(cycle),
				weather,
				mood: moodOf(moods.length ? moods.reduce((sum, m) => sum + m, 0) / moods.length : 0.7),
				sad: moods.filter((m) => moodOf(m) === "sad").length,
				tugs: tugs.length,
				tugsFree: tugs.filter((tug, n) => tug.job < 0 && n !== 0).length,
				effects: hanging.map((e) => e.label),
				tier: tierName(tier),
				renown: renown.total(),
				upkeep: upkeep(),
				orders: orders.size,
				power: { made: flow.powerMade, needed: flow.powerUsed },
				food: { made: flow.foodMade, needed: flow.foodEaten },
				water: { made: flow.waterMade, needed: flow.waterDrunk },
				stock: ore + goods > 0.05 || weight("mine") + weight("factory") > 0 ? { ore, goods, store: flow.store } : null,
				harbour: harbour(),
				collect: uncollected(),
				larder,
				drift: driftNow(),
				bases: { count: world.bases.length, lanes: world.lanes.length, name: world.bases[index]?.name ?? "" },
			});
			const listed: Record<string, number> = { ...costs(), upper: upperCost(), ...Object.fromEntries(PLATFORMS.map((kind) => [kind.id, platformCost(kind.id)])), ...Object.fromEntries(SEABED.map((kind) => [kind.id, sunkCost(kind.id)])) };
			// In Survival the Supplier is paid in what has been gathered: each price is a list of materials.
			ui.prices(listed, mode.creative ? null : credits, !mode.creative ? Object.fromEntries(Object.entries(listed).map(([id, cost]) => [id, { text: tag(id, cost), short: !afford(id, cost) }])) : undefined);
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
			if (seamsStale || now - seamsAt > 4) joinUp();
			if (research.doing) {
				research.doing.left -= dt;
				if (research.doing.left <= 0) {
					const done = researchOf(research.doing.id);
					research.done.add(research.doing.id);
					research.doing = null;
					audio.levelUp();
					ui.news(`Research done: ${done?.name ?? ""} · ${done?.gives[0] ?? ""}`, "good");
					areasStale = true;
					dirty = true;
				}
			}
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
					: { x: me.x, y: footLift() + FREEBOARD + EYE + me.y + (!me.level && !me.stair && uses.get(raft.nearestDeck(me.x, me.z).i) === "dock" ? DOCK_DECK : 0), z: me.z };
			// On their feet the eye comes after them: up a step without a jolt, down a drop as a short fall. On a stair
			// it is with them, step for step; put somewhere else altogether (or through a hatch, which is its own way), it is there.
			const afoot = !me.move && !tug && !me.wet && !me.ashore && me.asleep < 0;
			// It is their height on what they stand on that it follows, not the swell's: the deck's own rise and fall is theirs at once.
			const swell = footLift();
			if (afoot && !me.stair && !passing && Math.hypot(me.x - footWas.x, me.z - footWas.z) < 0.5) {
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
				const want = me.ashore ? (ground(me.x, me.z) ?? 0) + EYE : me.depth > 0.05 ? Math.max(-me.depth + top - 0.02, floorAt(me.x + adrift.x, me.z + adrift.z) + 0.17) : top + 0.04 + (keepStill?.() ? 0 : 0.012 * Math.sin(time * 2.4));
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
				const deep = Math.max(-Math.max(follow.plunge(), 9), floorAt(eye.x + adrift.x, eye.z + adrift.z) + 1.3);
				if (!tug) {
					eye.x += belowAt.x * sunkBy;
					eye.z += belowAt.z * sunkBy;
				}
				eye.y += ((chaseY() ?? Math.max(-Math.max(follow.plunge(), 9), floorAt(eye.x + adrift.x, eye.z + adrift.z) + 1.3)) - eye.y) * sunkBy * sunkBy * (3 - 2 * sunkBy);
			}
			// From above the view rides over wherever they are, close in.
			// Over a boat under way it keeps up with her and looks where she is going.
			const flat = above && !me.move ? follow.update({ x: tug ? tug.x : eye.x, z: tug ? tug.z : eye.z, radius: 2.6 }, dt, undefined, tug && tug.upset === undefined ? { heading: tug.heading, speed: tug.speed } : undefined) : follow.update(raft.bounds(), dt, eye);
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
						if (rides < 0) cam.position.y = Math.max(cam.position.y, floorAt(cam.position.x + adrift.x, cam.position.z + adrift.z) + 0.3);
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
				? view
				: (cam: THREE.PerspectiveCamera) => {
						view(cam);
						cam.quaternion.premultiply(eyeTilt);
						scopeView(cam);
					};
			return { view: spy ? spyView : leaning, look };
		},
		/** Picks what the next tap on a bare deck builds; "clear" strips a deck; null puts the tools away. */
		setTool(next: BuildId | PlatformId | SeabedId | "clear" | "upgrade" | "upper" | "lower" | "dome" | null) {
			tool = next;
			mark();
			showAreas();
		},
		tap(x: number, y: number, under = false) {
			dirty = true;
			// An upper deck: over a full deck whose build is low enough and leaves an edge clear for the stair.
			if (tool === "dome") {
				// Open water beside the town: a dome under it. Tapped again, it goes a level deeper.
				const cell = cellUnder(x, y);
				if (!cell) return;
				if (domes.has(`${cell.q},${cell.r}`)) {
					const why = sinkDome(cell.q, cell.r);
					if (why) return ui.say(why, x, y);
					audio.plant();
					return ui.say(`Level ${domes.get(`${cell.q},${cell.r}`)?.level ?? 1}: ${shown(-seaFloor(domes.get(`${cell.q},${cell.r}`)?.level ?? 1))} m down`, x, y);
				}
				const why = domeRefused(cell.q, cell.r);
				if (why) return ui.say(why, x, y);
				if (!pay("dome", domeCost(), x, y)) return ui.talk({ ...SUPPLIER_CARD, mood: "sad", label: "" });
				placeDome(cell.q, cell.r);
				raised("dome");
				audio.plant();
				return;
			}
			if (tool === "lower") {
				const picked = pickAt(x, y, true);
				if (picked < 0) return;
				const why = lowerRefused(lower(picked));
				if (why) return ui.say(why, x, y);
				if (!pay("lower", lowerCost(), x, y)) return ui.talk({ ...SUPPLIER_CARD, mood: "sad", label: "" });
				sinkDeck(lower(picked));
				raised("lower");
				audio.plant();
				return;
			}
			if (tool === "upper") {
				// Whichever deck of a stack is tapped, the new one goes on its top.
				const tapped = pickAt(x, y, true);
				if (tapped < 0) {
					// Out over open water beside a deck in the air: a deck built out sideways from it, at its height.
					const out = airSpot(x, y);
					if (!out) return;
					if (!pay("upper", upperCost(), x, y)) return ui.talk({ ...SUPPLIER_CARD, mood: "sad", label: "" });
					buildOut(out.q, out.r, out.n);
					raised("upper");
					audio.plant();
					setTimeout(() => audio.rise(), 200);
					return;
				}
				const i = up(lower(tapped), storeys(lower(tapped)));
				const why = upperRefused(i);
				if (why) return ui.say(why, x, y);
				if (!pay("upper", upperCost(), x, y)) return ui.talk({ ...SUPPLIER_CARD, mood: "sad", label: "" });
				raise(i);
				raised("upper");
				audio.plant();
				setTimeout(() => audio.rise(), 200);
				ui.talk({ ...SUPPLIER_CARD, mood: "happy", label: "" });
				return;
			}
			// Building on the seabed: a foundation goes under a deck, anything else where the tap lands on the bottom.
			if (isSeabed(tool)) {
				const kind = tool;
				if (!allowed(SEABED.find((k) => k.id === kind) ?? {})) return ui.say("Not in this climate", x, y);
				if (kind === "foundation" || kind === "anchor") {
					const deck = pickAt(x, y, true);
					if (deck < 0 || raft.state(deck) !== "moored") return audio.deny();
					if (sunk.some((b) => b.deck === deck)) return ui.say("This deck is held already", x, y);
					if (lowers.has(deck)) return ui.say("Rooms hang under this deck", x, y);
					if (!pay(kind, sunkCost(kind), x, y)) return;
					tie(kind, deck);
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
				areasStale = true;
				audio.rise();
				raised(kind);
				settle();
				return;
			}
			// Clearing the seabed: the nearest thing built there goes.
			if (tool === "clear" && below) {
				// A dome, where one is tapped.
				const cell = cellUnder(x, y);
				if (cell && domes.has(`${cell.q},${cell.r}`)) {
					removeDome(cell.q, cell.r);
					audio.castOff();
					return showAreas();
				}
				// The bottom level of the rooms under a deck, where one is tapped.
				const rooms = pickAt(x, y, true);
				if (rooms >= 0 && lowers.has(rooms)) {
					raiseLower(rooms);
					audio.castOff();
					return showAreas();
				}
				const point = seabed.pick(scene.camera, (x / size.width) * 2 - 1, 1 - (y / size.height) * 2);
				const n = point ? sunk.findIndex((b) => Math.hypot(b.wx - point.x, b.wz - point.z) < 3) : -1;
				const taken = sunk[n];
				if (!taken) return audio.deny();
				if (taken.at) seabed.remove(taken.at.x, taken.at.z);
				sunk.splice(n, 1);
				areasStale = true;
				audio.castOff();
				return;
			}
			// Ordering a platform: a tap on an open berth has the yard build one for it.
			if (isPlatform(tool)) {
				const kind = tool;
				const slot = raft.pickBerth(x, y, size.width, size.height);
				if (!slot) return;
				// A dock is a pier: it must keep a side on open water.
				const where = raft.openBerths().find((open) => open.q === slot.q && open.r === slot.r);
				if (kind === "dock" && where && openSides(where) < 1) return ui.say("A dock needs open water on one side", x, y);
				if (!raft.stock()) return ui.say("Yard is out of hulls", x, y);
				if (!pay(kind, platformCost(kind), x, y)) return ui.talk({ ...SUPPLIER_CARD, mood: "sad", label: "" });
				// It takes shape on the water by the quay, and waits there for a tug.
				const i = raft.launch(yardSpot());
				if (i >= 0 && raft.moorAt(i, slot.q, slot.r)) {
					orders.set(i, { since: time, kind, paid: paidLast.credits, urgent: false, bill: paidLast.bill.length ? paidLast.bill : undefined });
					audio.plant();
					ui.did("order");
				}
				mark();
				return;
			}
			const i = pickAt(x, y, under);
			// A build tapped onto an open berth: the yard builds a platform for it, and the build goes up the moment the
			// platform is moored. One tap for what was two orders and a wait between them.
			const wanted = i < 0 && tool && tool !== "clear" && tool !== "upgrade" && !below ? spec(tool) : null;
			const berthFor = wanted ? raft.pickBerth(x, y, size.width, size.height) : null;
			if (wanted && berthFor) {
				if (!allowed(wanted)) return ui.say("Not in this climate", x, y);
				if (!raft.stock()) return ui.say("Yard is out of hulls", x, y);
				if (!pay("flotation", platformCost("flotation"), x, y)) return ui.talk({ ...SUPPLIER_CARD, mood: "sad", label: "" });
				const hull = paidLast;
				const then = pay(wanted.id, price(wanted), x, y) ? wanted.id : undefined;
				const made = raft.launch(yardSpot());
				if (made >= 0 && raft.moorAt(made, berthFor.q, berthFor.r)) {
					orders.set(made, { since: time, kind: "flotation", paid: hull.credits, urgent: false, bill: hull.bill.length ? hull.bill : undefined, then });
					audio.plant();
					ui.did("order");
				}
				mark();
				return;
			}
			if (i < 0) return tapWater(x, y);
			if (raft.state(i) !== "moored") return;
			const use = uses.get(i) ?? "bare";
			if (tool === "clear") {
				// A bare upper deck comes down, stair and all.
				if (isUpper(i) && use === "bare") {
					lowerDeck(lower(i));
					audio.castOff();
					showAreas();
					return;
				}
				// Streets and docks are platforms in themselves: there is nothing on them to clear.
				if (use === "bare" || use === "street" || use === "dock" || i === quay) return audio.deny();
				fit(i, "bare");
				census();
				audio.castOff();
				showAreas();
				return;
			}
			if (tool === "upgrade") {
				if (use === "bare" || use === "street" || use === "dock" || level(i) >= MAX_LEVEL) return audio.deny();
				const why = refused(i, use, level(i) + 1);
				if (why) return ui.say(why, x, y);
				if (!pay(use, upgradeCost(i), x, y)) return ui.talk({ ...SUPPLIER_CARD, mood: "sad", label: "" });
				turnStair(i, use, level(i) + 1);
				const before = residents;
				fit(i, use, false, crops.get(i)?.growth ?? 0, level(i) + 1);
				census();
				audio.rise();
				if (residents > before) {
					const p = at(i);
					ui.float(`+${residents - before}`, p.x, p.y - 30, "good");
					ui.bump("residents");
				}
				ui.talk({ ...SUPPLIER_CARD, mood: "happy", label: "" });
				settle();
				return;
			}
			if (use === "bare") {
				const b = tool && !isSeabed(tool) ? spec(tool) : null;
				if (!b) return audio.deny();
				if (!allowed(b)) return ui.say("Not in this climate", x, y);
				const why = refused(i, b.id);
				if (why) return ui.say(why, x, y);
				if (!pay(b.id, price(b), x, y)) return ui.talk({ ...SUPPLIER_CARD, mood: "sad", label: "" });
				raised(b.id);
				turnStair(i, b.id);
				fit(i, b.id);
				census();
				audio.plant();
				if (b.id !== "grass" && b.id !== "farm" && b.id !== "fish") setTimeout(() => audio.rise(), 200);
				if (b.id === "house") {
					const p = at(i);
					ui.float(`+${holds(i)}`, p.x, p.y - 30, "good");
					ui.bump("residents");
				}
				ui.talk({ ...SUPPLIER_CARD, mood: "happy", label: "" });
				ui.did("build");
				settle();
				showAreas();
				return;
			}
			if (use === "house") {
				const mood = moodOf(homes.get(i)?.mood ?? 0.7);
				audio.babble(mood);
				const who = person(i, mood);
				ui.talk(who);
				ui.did("talk");
				favourTalk(i, who.job, mood);
				return;
			}
			const crop = crops.get(i);
			if (crop && crop.growth >= 1) return harvest(i);
			if (crop) {
				if (time - crop.watered < WATER_EVERY) return;
				crop.watered = time;
				crop.growth = Math.min(0.999, crop.growth + WATERING);
				audio.water();
				return;
			}
			// A pen with a catch waiting or a mine with a heap: a tap brings it in.
			if ((use === "fish" || use === "mine") && collect(i)) return;
			// A workplace: whoever runs it has a word.
			const owner = owners.get(i);
			if (owner !== undefined && homes.has(owner)) {
				const mood = moodOf(homes.get(owner)?.mood ?? 0.7);
				audio.babble(mood);
				const who = person(owner, mood);
				ui.talk(who);
				favourTalk(owner, who.job, mood);
			} else audio.ui();
		},
		/** For tests: where things are and what is going on. */
		debug: () => ({
			/** The game's clock, and seconds until what it is counting down to. */
			clock: time - OPENS,
			unsaved,
			due: { shift: lastShift + SHIFT - time, disaster: nextDisaster - time, wave: timers.left("wave", time), waiting: timers.size(), paid: shiftsPaid },
			/** The colonist off the decks: in the water or ashore, how deep, what they could climb, vault or take, and what the readout points at. */
			swimmer: { wet: me.wet, depth: me.depth, ashore: me.ashore, towed: me.towed, rising: me.rising, moving: me.move !== null, eye: { ...eyeAt }, ground: ground(me.x, me.z), floor: floorAt(me.x + adrift.x, me.z + adrift.z), exit: wayOut(), rail: vaultSpot(), reach: withinReach(), hint: (me.wet || me.ashore) ? pointer() : "", underHull: hullAt(me.x, me.z), warn: warning() },
			/** Lives, breath, hunger, the bag and the store, and what the tier gives the body. */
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
			movers: models.movers(),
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
			outposts: outposts.debug(),
			todo: todo.list(),
			cargo: [...cargo].map(([key, pair]) => ({ key, route: routes.get(key)?.points ?? [], boats: pair.map((one) => ({ x: one.x + adrift.x, z: one.z + adrift.z, ground: scenery.ground(one.x + adrift.x, one.z + adrift.z) })) })),
			ladders: [...ladderOf].map(([i, edge]) => ({ i, edge, ...spotOf(i) })),
			/** The tier the base stands at, what the next takes, and what is counted for it. */
			tier: { n: tier, name: tierName(tier), next: tierGoals(tier + 1, tierView()), view: tierView(), built: [...builtOnce], upkeep: upkeep() },
			/** The telescope: in the hand, how far up, how many times larger it makes the view and at what it is set, how far its round has closed in, the camera's look, and what is at the middle of the round. */
			telescope: { held: living.held() === "telescope", up: scope.up, atEye: hand.atEye ?? 0, power: scope.power, times: scope.times, closed: scope.closed, fov: scene.camera.fov, eyeFov: 68, spread: scope.spread, way: scope.way.toArray(), drift: { ...scope.drift }, line: scope.line, seen: scope.seen, handShown: hand.group.visible, can: scopeCan() },
			/** What is felt: the knock the view has taken and what it does to the eye, and the hold a blow leaves. */
			feel: { trauma: follow.trauma(), hitstop: Math.max(0, hitstop), ...follow.feel(), tool: living.held(), eyeLag, passing: passing !== null },
			/** What is felt: the knock the view has taken and what it does to the eye, the hold a blow leaves, and the lens. */
			me: { x: me.x, z: me.z, aboard: me.aboard, towing: me.towing, level: me.level, y: me.y, on: me.on, stair: me.stair && { ...me.stair, of: stairLength }, cellar: me.cellar, deep: me.deep },
			domes: [...domes.values()].map((d) => ({ ...d, id: domeId(d.q, d.r), ...bare.slot(d.q, d.r), joins: joinsAt(d.q, d.r, d.level).filter(Boolean).length })),
			sea: [...lowers].map(([j, fits]) => ({ j, x: spotOf(j).x, z: spotOf(j).z, fits: [...fits], joins: fits.map((_, n) => seaJoins(j, n + 1).filter(Boolean).length) })),
			/** Drift: how far the town has gone from its founding site, where it is in the world, how it is moving, the current there, and what the water is good for. */
			drift: { ...driftNow(), x: adrift.x, z: adrift.z, world: whereIs(index), vx: way.vx, vz: way.vz, stream: stream(), push: { ...push }, here, map: { fish: map.fish, mine: map.mine, crops: map.crops, calm: map.calm } },
			/** Anchoring: what is down, what it holds and what the town needs. */
			anchoring: { ...holding(), up: anchorsUp, tied: sunk.filter(tied).map((b) => ({ kind: b.kind, deck: b.deck, wx: b.wx, wz: b.wz, down: b.at !== null })) },
			/** The seabed: every build, where it lies from the town and in the world, and whether it still serves. */
			seabedBuilds: (areas(), sunk.map((b) => ({ kind: b.kind, x: b.x, z: b.z, wx: b.wx, wz: b.wz, deck: b.deck, serving: serving.includes(b) }))),
			/** Bases and lanes: every base, what it makes and needs, what the lanes carry this shift and what the others paid in last shift. */
			bases: world.bases.map((base, n) => ({ n, name: base.name, active: n === index, site: base.site, ...whereIs(n), residents: n === index ? residents : (base.summary?.residents ?? 0), ...tradeAt(n), ore: n === index ? ore : (base.save?.ore ?? 0), goods: n === index ? goods : (base.save?.goods ?? 0), pay: n === index ? 0 : awayPay(n) })),
			lanes: { pairs: world.lanes.map(([a, b]) => [a, b]), powerIn: lanes.powerIn, foodIn: lanes.foodIn, powerOut: lanes.powerOut, foodOut: lanes.foodOut, relief: [...lanes.relief], boats: [...cargo.values()].flat().length, away: { ...away } },
			everyone: everyone(),
			/** How many things are in the scene: it should be the same after going to another base and back. */
			objects: aimLine.parent?.children.length ?? 0,
			/** Layers: each upper deck, the deck under it, its stair's edge, and what stands on each level. */
			layers: [...uppers].map(([j, edge]) => ({ storeys: storeys(j), top: up(j, storeys(j)), under: j, upper: UP + j, edge, below: uses.get(j) ?? "bare", above: uses.get(UP + j) ?? "bare", ...spotOf(j) })),
			/** The camera: whether it is below, how far through the surface, and where it is. */
			camera: { below, above, sunk: follow.sunk(), plunge: follow.plunge(), x: scene.camera.position.x, y: scene.camera.position.y, z: scene.camera.position.z, yaw: follow.yaw(), floor: floorAt(scene.camera.position.x + adrift.x, scene.camera.position.z + adrift.z), dir: scene.camera.getWorldDirection(new THREE.Vector3()).toArray() },
			tugs: tugs.map((t) => ({ x: t.x, z: t.z, job: t.job, heading: t.heading, speed: t.speed, sent: t.sent, called: t.called, offDeck: raft.nearestDeck(t.x, t.z).d })),
			/** The colonist's tug at the wheel: how it is moving, what is on the line and how far that is from the nearest deck, and the berth it would take. */
			boat: (() => {
				const tug = tugs[me.aboard];
				const target = me.towing >= 0 ? raft.dropTarget(me.towing) : null;
				return tug ? { vessel: me.vessel, depth: tug.depth ?? 0, battery: tankOf(me.vessel).kwh, fuel: fuelDebug(tug), boom: me.boom, wind: windNow(), x: tug.x, z: tug.z, heading: tug.heading, speed: tug.speed, turn: tug.turn, input: me.held ?? { ix: me.ix, iy: me.iy }, tow: me.towing >= 0 ? { ...me.tow, offDeck: raft.nearestDeck(me.tow.x, me.tow.z).d, line: Math.hypot(me.tow.x - tug.x, me.tow.z - tug.z) } : null, target } : null;
			})(),
			fleet: fleet(),
			taxes: taxes(),
			/** What is learned, held and worn; the skills; what burns; the cold; armour; and whether the artist's figure, hand and gear are in. */
			living: { kit: living.kit(), owned: living.tech().nodes.filter((n) => n.state === "owned").map((n) => n.id), ready: living.ready().map((n) => n.id), skills: living.skills(), lit: living.lit(), burning: living.burning(), keeps: living.keeps(), armour: living.armour(), warmth, rig: RIGGED },
			/** How the body is moving: through the water, over the ground, where the stroke is, what is under the hand, and whether asleep. */
			motion: { vx: me.vx, vy: me.vy, vz: me.vz, wx: me.wx, wz: me.wz, stroke: me.stroke, strode: me.strode, facing: me.facing, work: me.work && { ...me.work, done: (time - me.work.since) / me.work.lasts }, asleep: me.asleep >= 0, trawl: me.trawl, lift: me.lift, crane: me.crane, hook: hookOver()?.toArray() ?? null },
			/** A shark fight: the moment that is open, blows landed, and the arm's lockout. */
			fight: { cue: fight.cue && { opens: fight.cue.opens - time, closes: fight.cue.closes - time }, hits: fight.hits, locked: Math.max(0, fight.locked - time), early: fight.early !== null, tells: fight.tells, rings: fight.rings, rangLate: fight.rangLate, asked: asked && { what: asked.what, ago: time - asked.at } },
			fires: fires.map((f) => ({ x: f.wx - adrift.x, z: f.wz - adrift.z, left: f.until - clock() })),
			lights: lightsNow(),
			seams: seams.count,
			research: { done: [...research.done], doing: research.doing && { ...research.doing } },
			seen: seen.reduce((sum, v) => sum + v, 0),
			unrest: { churn, rested, flurry: flurry !== null },
			/** Every platform on the water: where it is, whether it waits for a line, and how near it is to a moored deck. */
			tows: raft.tows().map((tow) => ({ ...tow, offDeck: raft.nearestDeck(tow.x, tow.z).d })), settlers, residents, credits, sunk: sunk.map((b) => b.kind), orders: [...orders].map(([i, order]) => ({ i, ...raft.afloat(i), state: raft.state(i), paid: order.paid, idle: order.idle ?? 0 })), homes: [...homes].map(([i, home]) => ({ i, mood: moodOf(home.mood), sad: home.sad })), berths: raft.openBerths().map((b) => ({ x: b.x, z: b.z })), nextCall, time, flow, ore, goods, shipped, pressures: pressures(),
			/** What each moored deck gets from where it stands: its output multiplier, a house's mood, its power line, and the reasons. */
			areas: (() => {
				const around = areas();
				return nodeList.map((n) => ({ i: n.i, use: n.use, level: n.level, x: n.x, z: n.z, beside: n.around, ...around.get(n.i), notes: (around.get(n.i)?.notes ?? []).map((note) => note.text) }));
			})(),
			/** Power reach: consumers no line reaches. */
			power: { offGrid: flow.offGrid, powered: flow.powered, dark: nodeList.filter((n) => areas().get(n.i)?.grid === false && (specOf(n.use)?.power ?? 0) < 0).map((n) => n.i) },
			/** Stock awaiting collection: at each pen and mine, at each rig, in the larder; and what collecting would pay. */
			stock: [...stock].map(([i, have]) => ({ i, use: uses.get(i), have, hold: holdOf(i), pay: uses.get(i) === "fish" ? catchPay(i) : 0, flagged: flagged.has(i) })),
			oil: sunk.filter((b) => b.kind === "rig").map((b) => ({ x: b.x, z: b.z, held: b.held, pay: oilPay(b) })),
			larder,
			netOut: netOut(),
			uncollected: uncollected(),
			seabed: { ...bed },
			/** Dock congestion: traffic against berths, working and shut-in docks, and what the yard takes to build now. */
			harbour: { ...harbour(), buildTime: buildTime() },
			/** What has been found and read, what was answered to a favour, the card that is up, and whether a villager is talking. */
			story: { seen: [...story.seen], choices: { ...story.choices }, telling: telling?.id ?? null, asking: life.talking() ? "village" : null },
		}),
		/** For tests: run a shift now; cast a net off the quay; collect from a deck (or everything); bring a fragment of lore on as its card; answer the card that is up. */
		testShift() {
			payday();
		},
		/** For tests: a tidal wave sets out for the decks now. */
		testWave() {
			tidalWave();
		},
		testCast() {
			// Into the nearest open berth: water beside the town.
			const water = raft.openBerths()[0] ?? raft.spot(quay);
			const p = at(quay);
			lastCast = -100;
			const got = castYield(water.x, water.z);
			cast(water.x, water.z, p.x, p.y);
			return { ...got, larder, credits };
		},
		testCollect(i?: number) {
			const from = i === undefined ? [...stock.keys()] : [i];
			const got = from.filter((deck) => collect(deck));
			if (i === undefined) for (const rig of sunk) if (rig.kind === "rig") pump(rig, size.width / 2, size.height / 2);
			return got;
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
		/** For tests: fit a given moored deck out, or strip it with "bare". */
		testBuildAt(i: number, use: Use) {
			if (raft.state(i) !== "moored" || refused(i, use)) return false;
			turnStair(i, use);
			fit(i, use);
			census();
			settle();
			return true;
		},
		/** For tests: order a platform for the first open berth, and fit the first bare deck out. */
		testOrder(kind: PlatformId = "flotation") {
			const slot = raft.openBerths()[0];
			if (!slot) return -1;
			const b = raft.bounds();
			const i = raft.launch({ x: b.x + b.radius + 2.4, z: b.z + 1 });
			// Nothing is charged for it, so nothing is recorded as paid: cancelled, it gives nothing back.
			if (i >= 0 && raft.moorAt(i, slot.q, slot.r)) orders.set(i, { since: time, kind, paid: 0, urgent: false });
			mark();
			return i;
		},
		testBuild(use: BuildId) {
			const deck = [...uses].find(([i, u]) => u === "bare" && raft.state(i) === "moored")?.[0];
			if (deck === undefined) return false;
			fit(deck, use);
			census();
			return true;
		},
		/** For tests: stand an upper deck over a deck (the first that can take one); move the town over the water; drop a seabed build at a point of the world; where a deck is on screen. */
		testUpper(i?: number) {
			const deck = i ?? raft.list().find((j) => !isUpper(j) && j !== quay && !upperRefused(j));
			if (deck === undefined || upperRefused(deck)) return -1;
			raise(deck);
			return up(lower(deck), storeys(lower(deck)));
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
			areasStale = true;
			slide();
			rate(true);
			return { ...adrift };
		},
		testSeabed(kind: SeabedId, wx: number, wz: number) {
			const b = { kind, x: wx - adrift.x, z: wz - adrift.z, wx, wz, deck: -1, held: 0, at: null };
			sunk.push(b);
			stand(b);
			areasStale = true;
			return sunk.length;
		},
		testScreen: (i: number) => at(i),
		/** For tests: where a point of the world's water is on screen. */
		testPoint: (wx: number, wz: number) => screenOf(wx - adrift.x, wz - adrift.z),
		/** For tests: how tall each build stands at each level, and which edges it leaves clear for a stair. */
		testExtents: () => BUILDS.map((b) => [b.id, [1, 2, 3].map((to) => [Math.round(extentOf(b.id, to).height * 100) / 100, extentOf(b.id, to).clear.map((c) => (c ? 1 : 0)).join("")])]),
		testCredits(amount: number) {
			credits += amount;
			return credits;
		},
		/** For tests: the base put at a tier (it only goes up), with what that gives the body; and Renown added, with whatever tier that brings. */
		testTier(to: number) {
			if (tier < 1 && to >= 1) nextDisaster = Math.max(nextDisaster, time + DAY_SECONDS);
			for (let n = tier + 1; n <= to; n++) body.lives += bodyAt(n).life - bodyAt(n - 1).life;
			tier = Math.max(tier, Math.floor(to));
			crew();
			return tierName(tier);
		},
		/** For tests: a yard tug put on before the tier that brings one, so that what is ordered is towed in without the player. */
		testYardTug() {
			if (tugs.length < 2) addTug();
			return tugs.length;
		},
		testRenown(n: number) {
			renown.gain(n, "Test");
			settle();
			return { renown: renown.total(), tier };
		},
		/** For tests: bring the next friend's call on now. */
		hurryCall() {
			nextCall = 0;
		},
		/** For tests: so many people have come to a colonist's town, as far as its houses have room. Returns how many live there. */
		testSettle(n: number) {
			settlers = Math.max(1, Math.round(n));
			census();
			// What they make and eat is counted again at once, not at the next frame.
			flow = flowOf(townNow());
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
		/**
		 * The picture of one of the Supplier's deck-scale builds (a house, a farm, a platform), on a deck of its own: ""
		 * for what has no model to draw.
		 */
		townThumb: (id: string) =>
			thumbs.of(
				`town:${id}`,
				() => {
					// The build alone, with no deck under it, so that it fills its picture; a bare platform is the deck itself.
					const parts = id === "upper" ? upperDeck(1) : id === "flotation" ? [painted(new THREE.CylinderGeometry(1, 1, 0.07, 6).translate(0, -0.035, 0), [0.6, 0.44, 0.27])] : buildParts(id, 1);
					const solid = (parts ?? []).filter((g) => g.getAttribute("aTint"));
					return solid.length ? { solid } : null;
				},
				{ round: 0.5, up: 0.6 },
			),
		/** How many pictures have been drawn: for a test that each is drawn once. */
		testThumbs: () => thumbs.count(),
		/** What a part costs here in a style, as the page pictures it: each thing it takes and how many, credits last. Nothing in Creative. */
		partBill(id: string, style = 0) {
			const cost = partPrice(id, style);
			return [...cost.items.map(([item, n]) => ({ item: item as string, n, have: have(item) })), ...(cost.credits > 0 ? [{ item: "credits", n: cost.credits, have: credits }] : [])];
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
			Object.assign(me, { x, z, wet: true, ashore: false, aboard: -1, depth: Math.max(0.1, -y), level: 0, y: 0, stair: null, move: null, cellar: false, rising: false, vx: 0, vy: 0, vz: 0 });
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
			...rovFleet.counts(docks().length),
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
		testBlocks: () => ({ lifts: { foot: footLift(), deck: raft.deckLift(me.x, me.z), grid: blockLift(me.x, me.z) }, ...kitWorks.buoyancy(), structures: kitWorks.list().filter((st) => st.blocks.size || st.plans.size).length, making: { ...making }, wet: me.wet, aim: building ? aimBlock() : null, bar: bar.map((slot) => slot?.id ?? null), barAt, at: cellAt(me.x, FREEBOARD + me.y - 0.01, me.z, GRID), y: me.y, building }),
		/** Takes out one boat by name, from the picker: where boats can be changed, and only one that is had. */
		chooseBoat(id: string) {
			const tug = tugs[0];
			if (!tug || !(id in VESSELS) || id === me.vessel) return;
			const want = id as VesselId;
			if (!hasBoat(want)) return audio.deny();
			changeBoat(want);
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
		/** The bag and the store, for its list: each thing, how many are carried and stowed, what one sells for and how much it feeds. */
		bag: () => ({
			name: body.name,
			count: carried(),
			limit: kit().carry,
			stored: stored(),
			harbour: atHarbour() || !!atMarket(),
			credits: !mode.creative,
			rows: ITEM_IDS.filter((id) => have(id) > 0).map((id) => ({ id, label: itemName(id, 2), carried: body.bag.get(id) ?? 0, stored: body.store.get(id) ?? 0, price: atHarbour() ? sellsFor(id) : (atMarket()?.pays(id) ?? sellsFor(id)), food: foodOf(id) })),
			// Full jerrycans carried, by what is in them, and what the quay's tank holds: nothing of either in Creative.
			cans: mode.creative ? [] : FUEL_KINDS.filter((kind) => cans[kind] > 0).map((kind) => ({ label: `Jerrycan of ${FUELS[kind].name}, ${CAN} L`, n: cans[kind] })),
			quayFuel: mode.creative ? "" : storeWord(),
		}),
		/** Eats one of something, or sells one or all of it at a Port or a Dock. */
		useItem(id: ItemId, what: "eat" | "sell" | "sellAll") {
			if (fade) return;
			if (what === "eat") eat(id);
			else sell(id, what === "sell" ? 1 : have(id));
		},
		/** For tests: into the water off the quay (or out of it), at a depth; onto the nearest land; beside the nearest find of a kind. */
		testSwim(on = true, depth = 0) {
			if (!on) return embark();
			const home = raft.spot(quay);
			const b = raft.bounds();
			const d = Math.hypot(home.x - b.x, home.z - b.z) || 1;
			const spot = raft.clearOfDecks(home.x + ((home.x - b.x) / d) * 1.6 + (d < 0.01 ? 1.6 : 0), home.z + ((home.z - b.z) / d) * 1.6, 1.4);
			Object.assign(me, { ...spot, aboard: -1, level: 0, stair: null, y: 0, wet: true, ashore: false, depth, rising: false, move: null });
		},
		testFind(item: ItemId, lies: Find["lies"]) {
			const find = finds.find(item, lies, me.x + adrift.x, me.z + adrift.z);
			if (!find) return null;
			const [x, z] = [find.x - adrift.x, find.z - adrift.z];
			// Within arm's reach of it (half a unit): a step east in the water, all but over it on the land, where the ground may fall away between.
			Object.assign(me, { x: x + (lies === "land" ? 0.12 : 0.3), z, aboard: -1, level: 0, stair: null, y: 0, move: null, wet: lies !== "land", ashore: lies === "land", depth: lies === "bed" ? -find.y - 0.3 : lies === "shoal" ? -find.y : 0, rising: false });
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
			Object.assign(me, { x: spot.x - adrift.x, z: spot.z - adrift.z, aboard: -1, level: 0, stair: null, y: 0, move: null, wet: false, ashore: true, depth: 0 });
			return { name: v.name, ground: ground(me.x, me.z) };
		},
		/** For tests: the heart of a storm (fury 0..1, null to let the forecast decide), and the boat's flights so far. */
		testStorm(fury: number | null) {
			stormForce = fury;
			forced = fury === null ? null : "Storm";
			weatherUntil = 0;
		},
		/** For tests: the boat the colonist is aboard put at a point in the world's frame, heading `heading`. */
		testSail(x: number, z: number, heading?: number) {
			const tug = tugs[me.aboard];
			if (!tug) return false;
			Object.assign(tug, { x: x - adrift.x, z: z - adrift.z, speed: 0, turn: 0, kx: 0, kz: 0, ...(heading === undefined ? {} : { heading }) });
			return true;
		},
		/**
		 * For tests: what is solid on the home quay, as offsets from its middle; the colonist stood at an offset on it;
		 * and the colonist walked straight at an offset for `seconds`, with where they end up.
		 */
		testSolids() {
			const c = raft.spot(quay);
			const out: { x: number; z: number; solid: boolean }[] = [];
			for (let x = -0.9; x <= 0.9; x += 0.06) for (let z = -0.9; z <= 0.9; z += 0.06) if (raft.nearestDeck(c.x + x, c.z + z).i === quay && Math.hypot(x, z) < 0.95) out.push({ x, z, solid: hardAt(c.x + x, c.z + z) });
			return out;
		},
		testStand(x: number, z: number) {
			const c = raft.spot(quay);
			Object.assign(me, { x: c.x + x, z: c.z + z, aboard: -1, wet: false, ashore: false, level: 0, y: 0, stair: null, move: null, wx: 0, wz: 0 });
		},
		testWalk(x: number, z: number, seconds: number) {
			const c = raft.spot(quay);
			follow.face(Math.atan2(c.z + z - me.z, c.x + x - me.x));
			me.held = { ix: 0, iy: 0.7 };
			this.testRun(seconds);
			me.held = null;
			return { x: me.x - c.x, z: me.z - c.z, wet: me.wet, inside: hardAt(me.x, me.z) };
		},
		/**
		 * For tests: the colonist stood on storey `n` of the stack over deck `j`, at a point measured from its middle with
		 * the stair on edge 0, and then walked along the deck's own -z (the way both stairs are entered) for `seconds`.
		 */
		testStair(j: number, n: number, x: number, z: number, seconds: number) {
			const at = offDeck(j, x, z);
			const to = offDeck(j, x, z - 1);
			Object.assign(me, { ...at, aboard: -1, wet: false, ashore: false, level: n, y: UPPER_HEIGHT * n, on: n ? j : -1, stair: null, move: null, wx: 0, wz: 0 });
			follow.face(Math.atan2(to.z - at.z, to.x - at.x));
			me.held = { ix: 0, iy: 0.7 };
			this.testRun(seconds);
			me.held = null;
			return { level: me.level, y: me.y, stair: me.stair !== null, on: me.on };
		},
		/** For tests: the colonist stood in the middle of an upper deck, then walked straight at the middle of another for `seconds`. */
		testCross(from: number, to: number, seconds: number) {
			const [a, b] = [spotOf(lower(from)), spotOf(lower(to))];
			Object.assign(me, { x: a.x - 0.3, z: a.z - 0.3, aboard: -1, wet: false, ashore: false, level: storeyOf(from), y: heightOf(from), on: lower(from), stair: null, move: null, wx: 0, wz: 0 });
			follow.face(Math.atan2(b.z - me.z, b.x - me.x));
			me.held = { ix: 0, iy: 0.7 };
			this.testRun(seconds);
			me.held = null;
			const ahead = [0.05, 0.1, 0.2].map((d) => {
				const [x, z] = [me.x + ((b.x - me.x) / Math.hypot(b.x - me.x, b.z - me.z)) * d, me.z + ((b.z - me.z) / Math.hypot(b.x - me.x, b.z - me.z)) * d];
				return `${levelBase(x, z)}${hardAt(x, z) ? "H" : "-"}`;
			});
			return { on: me.on, level: me.level, far: Math.hypot(b.x - me.x, b.z - me.z), wet: me.wet, ahead, fromA: Math.hypot(a.x - me.x, a.z - me.z), local: onDeck(me.on, me.x, me.z), y: me.y, stair: me.stair };
		},
		/** For tests: a deck built out over open water beside deck `i` (an upper deck's own number), across its edge `edge`. Its number, or -1. */
		testBuildOut(i: number, edge: number) {
			const cell = air.get(lower(i)) ?? bare.cell(lower(i));
			const side = EDGE_CELLS[edge];
			if (!cell || !side || !isUpper(i) || besideOf(lower(i))[edge] !== -1) return -1;
			return buildOut(cell.q + side[0], cell.r + side[1], storeyOf(i));
		},
		/** For tests: another level of rooms hung under deck `i` (the first that can take one), fitted out as `fit`; the deck's number, or -1. */
		testLower(i?: number, fit?: SeaFit) {
			// With none named, a deck with no rooms under it, beside one with rooms if there is one.
			const free = raft.list().filter((j) => !isUpper(j) && !lowers.has(j) && !lowerRefused(j));
			const deck = i ?? free.find((j) => besideOf(j).some((k) => lowers.has(k))) ?? free[0];
			if (deck === undefined || lowerRefused(deck)) return -1;
			return sinkDeck(deck, fit);
		},
		/** For tests: what holds deck `i` from the seabed (a pile or an anchor) taken up. How many were. */
		testUnpile(i: number) {
			const held = sunk.filter((b) => b.deck === i);
			for (const b of held) {
				if (b.at) seabed.remove(b.at.x, b.at.z);
				sunk.splice(sunk.indexOf(b), 1);
			}
			areasStale = true;
			return held.length;
		},
		/** For tests: the bottom level of rooms under deck `i` taken away. */
		testRaiseLower(i: number) {
			raiseLower(i);
			return seaLevels(i);
		},
		/** For tests: the colonist put at a point in level `n` of the room filed as `j` (a deck's, or a dome's), `dx`, `dz` from its middle. */
		testInSea(j: number, n: number, dx = 0.36, dz = 0) {
			seaDown(j, n);
			Object.assign(me, { x: roomSpot(j).x + dx, z: roomSpot(j).z + dz });
			return seaAt(me.x, me.z, n);
		},
		/** For tests: a dome stood beside deck `i`, across edge `edge` (the first edge with room for one, without), fitted out as `fit`. Its number, or -1. */
		testDome(i: number, edge?: number, fit: SeaFit = "lounge") {
			const c = bare.cell(i);
			if (!c) return -1;
			const free = EDGE_CELLS.map(([dq, dr]) => [c.q + dq, c.r + dr] as const).filter(([q, r], e) => (edge === undefined || e === edge) && !domes.has(`${q},${r}`) && !domeRefused(q, r));
			const [q, r] = free[0] ?? [];
			return q === undefined || r === undefined ? -1 : placeDome(q, r, 1, fit);
		},
		/** For tests: how deep the seabed is under a point of the world. */
		testFloor: (x: number, z: number) => floorAt(x, z),
		/** For tests: how many of each reef fish, bottom animal and growth are laid round the eye. */
		testReef: () => ({ ...seabed.reefCounts(), near: seabed.sighted(scene.camera.position.x, scene.camera.position.y, scene.camera.position.z, 2.5) }),
		/** For tests: everything under the water (domes, rooms) made `days` older, so what grows on it shows. */
		testAge(days: number) {
			gatherReef();
			for (const [key, at] of since) since.set(key, at - days * DAY_SECONDS);
			gatherReef();
			return seabed.reefCounts();
		},
		/** For tests: the dome numbered `id` sunk a level deeper; "" or why not. And taken away. */
		testSinkDome(id: number) {
			const d = domeOf(id);
			return d ? sinkDome(d.q, d.r) : "No dome";
		},
		testRemoveDome(id: number) {
			const d = domeOf(id);
			if (d) removeDome(d.q, d.r);
			return domes.size;
		},
		/** For tests: the colonist put in the sea under the moon pool of dome `id`, `below` under its floor. */
		testUnderPool(id: number, below = 0.15) {
			const d = domeOf(id);
			if (!d) return false;
			const c = bare.slot(d.q, d.r);
			Object.assign(me, { cellar: false, on: -1, deep: 1, aboard: -1, ashore: false, level: 0, y: 0, stair: null, move: null, x: c.x + 0.5, z: c.z, wet: true, depth: -(FREEBOARD + seaFloor(d.level)) + below, rising: false, towed: false, vx: 0, vy: 0, vz: 0 });
			return poolOver() === id;
		},
		testHatch(i: number) {
			const c = spotOf(lower(i));
			Object.assign(me, { x: c.x + 0.36, z: c.z, aboard: -1, wet: false, ashore: false, level: 0, y: 0, stair: null, move: null, cellar: false, wx: 0, wz: 0 });
			return hatchHere();
		},
		/** For tests: gives the quay's crane something to lift for `seconds`. */
		testCrane(seconds = 16) {
			craneUntil = time + seconds;
		},
		/** For tests: the view put at a point in the world's frame, looking at another; null gives it back. */
		testEye(x?: number, y?: number, z?: number, tx = 0, ty = 0, tz = 0, withBoat = false) {
			const own = tugs[0];
			spy = x === undefined || y === undefined || z === undefined ? null : { x, y, z, tx, ty, tz, ride: withBoat && own ? { x: own.x, z: own.z, ax: adrift.x, az: adrift.z } : null };
		},
		/** For tests: the platforms on the water, in the town's frame, and the decks. */
		testAfloat: () => ({ tows: raft.tows(), decks: raft.decks(), adrift: { ...adrift }, towing: me.towing, tow: { ...me.tow } }),
		/** For tests: each deck's rail where a gangway opens it, edge by edge, as stretches along the rail. */
		testRails: () => [...railGaps].filter(([, said]) => said).map(([k, said]) => ({ deck: k, edges: said.split("/").map((edge) => (edge ? edge.split(",").map((one) => one.split(":").map(Number)) : [])) })),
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
		testPeers: () => ({ builds: [...peerBuilds.values()].map((b) => ({ count: b.store.size(), x: b.base.x + b.o[0], z: b.base.z + b.o[1] })), towns: peerTowns.debug(), peers: [...peers].map(([id, p]) => ({ id, kind: p.kind, tool: p.tool ?? null, crew: Boolean(p.crew?.group.visible), x: (p.figure?.group.position.x ?? p.glide.x - adrift.x) + adrift.x, y: p.figure?.group.position.y ?? null, z: (p.figure?.group.position.z ?? p.glide.z - adrift.z) + adrift.z })) }),
		/** For tests: turns the view from the helm by `turn` radians off the bow (π looks aft). */
		testLook(turn: number) {
			const tug = tugs[me.aboard];
			if (tug) follow.face(tug.heading + turn, helmOf(me.vessel).look);
		},
		/** For tests: the chests about, where each stands and what is in it. */
		testChests: () => chests.map((c) => ({ id: c.id, on: c.at.on, items: [...c.items], visible: c.mesh.visible, at: chestPlace(c) })),
		/** For tests: how near the boat is to going over, and whether it has. */
		testUpset: () => ({ tipping, upset: tugs[0]?.upset !== undefined, roll: tugs[0]?.roll ?? 0 }),
		testAir: () => ({ calm, longest: longestAir, air: tugs[0]?.air ?? 0, lift: tugs[0] ? (tugs[0].y ?? 0) - raft.heightAt(tugs[0].x, tugs[0].z, 1) : 0, speed: tugs[0]?.speed ?? 0, alt: tugs[0]?.alt ?? 0 }),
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
		 * quay's tank (litres of each) and how many full cans are carried. Returns the fuel as `debug().boat.fuel` has it.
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
		 * a full tank (`full`), the quay's tank and the cans carried.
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
		/** Fuel from outside the base (a village's pump, a trader): into the boat the colonist is aboard, a can in the bag, or the quay's tank. Returns the litres taken. */
		takeFuel,
		/** A village's pump, as the villages' trading posts sell it: litres of oil into the boat out, or a can; false if nothing could be taken. */
		villageFuel,
		testShallows(over = 0.25) {
			const spot = scenery.meadowNear(me.x + adrift.x, me.z + adrift.z, 600);
			if (!spot) return null;
			Object.assign(me, { x: spot.x - adrift.x, z: spot.z - adrift.z, aboard: -1, level: 0, stair: null, y: 0, wet: true, ashore: false, depth: Math.max(0.05, -spot.y - over), rising: false, move: null });
			return spot;
		},
		testAshore(x?: number, z?: number) {
			if (x !== undefined && z !== undefined) {
				Object.assign(me, { x: x - adrift.x, z: z - adrift.z, aboard: -1, level: 0, stair: null, y: 0, move: null, wet: false, ashore: true, depth: 0 });
				return ground(me.x, me.z);
			}
			const find = finds.find("wood", "land", me.x + adrift.x, me.z + adrift.z) ?? finds.find("stone", "land", me.x + adrift.x, me.z + adrift.z);
			if (!find) return false;
			Object.assign(me, { x: find.x - adrift.x + 0.5, z: find.z - adrift.z, aboard: -1, level: 0, stair: null, y: 0, move: null, wet: false, ashore: true, depth: 0 });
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
			Object.assign(me, { x: x - adrift.x, z: z - adrift.z, aboard: -1, level: 0, stair: null, y: 0, wet: true, ashore: false, depth, rising: false, move: null, vx: 0, vy: 0, vz: 0 });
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
		/**
		 * The tree. The workbench's part is tools, gear, the boats' fittings and the plans for each build, paid in what has
		 * been gathered. The town's part is research: paid in credits, one piece at a time, each taking a while.
		 */
		tech() {
			const own = living.tech();
			return {
				branches: [...own.branches, ...FIELDS] as string[],
				nodes: [
					...own.nodes.map((node) => ({ ...node, town: false })),
					...RESEARCH.map((r) => {
						const done = research.done.has(r.id);
						const doing = research.doing?.id === r.id;
						const lacks = r.needs.filter((id) => !research.done.has(id)).map((id) => researchOf(id)?.name ?? id);
						const cost = mode.creative ? 0 : Math.round(r.cost * mode.prices);
						const early = !mode.creative && tier < r.at;
						const why = done ? "" : doing ? `Under way: ${Math.ceil(research.doing?.left ?? 0)} s` : lacks.length ? `Needs ${lacks.join(", ")}` : early ? `At ${tierName(r.at)}` : research.doing ? "One piece of research at a time" : credits < cost ? `Costs ${cost} credits` : "";
						return { id: r.id, name: r.name, branch: r.branch as string, tier: r.tier, needs: [...r.needs], at: r.at, cost: mode.creative ? `${r.seconds} s` : `${cost} credits · ${r.seconds} s`, can: !done && why === "", why, state: (done ? "owned" : lacks.length || early ? "locked" : "open") as "locked" | "open" | "owned", gives: [...r.gives], town: true };
					}),
				],
			};
		},
		/** Learns a node of the tree: a piece of research is begun from anywhere; anything else is learned or made at the workbench. False, with the reason said, if it cannot be. */
		learn(id: string) {
			const r = researchOf(id);
			if (r) {
				const node = this.tech().nodes.find((n) => n.id === id);
				if (!node?.can) {
					audio.deny();
					if (node?.why) ui.news(`${node.name}: ${node.why}`, "bad");
					return false;
				}
				if (!mode.creative) credits -= Math.round(r.cost * mode.prices);
				research.doing = { id, left: r.seconds };
				ui.bump("credits");
				audio.choose();
				ui.news(`Research begun: ${r.name} · ${r.seconds} s`, "good");
				dirty = true;
				return true;
			}
			if (!atBench() && !mode.creative) {
				audio.deny();
				ui.news("The workbench is on the home quay", "bad");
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
				found: [...log.entries.map(({ id, title, text, where }) => ({ id, title, text, where })), ...loreRead(story.seen).map((l) => ({ id: l.id, title: l.title, text: l.text, where: l.where as string })), ...GUIDE.filter((one) => guide.has(one.id)).map((one) => ({ id: `guide:${one.id}`, title: one.title, text: one.text, where: `Field guide · ${one.latin}` })), ...RELICS.filter((one) => relics.has(one.id)).map((one) => ({ id: `relic:${one.id}`, title: one.name, text: one.text, where: `Brought away · ${mythOf(one.from)?.name ?? ""}` }))],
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
			Object.assign(me, { x: spot.x - adrift.x, z: spot.z - adrift.z, aboard: -1, level: 0, stair: null, y: 0, move: null, wet: false, ashore: true, depth: 0 });
			return who ? { name: who.name, trade: who.trade, x: who.x, z: who.z } : { name: "Notice board", trade: "board", x: at.x, z: at.z };
		},
		/** What is worn, what can be held and which is in the hand, and the tug's fittings. */
		kit: () => living.kit(),
		wearItem(id: string, on: boolean) {
			living.wearItem(id, on);
			syncKit();
		},
		holdTool(id: string | null) {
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
			const mine = whereIs(index);
			const cell = (CHART.half * 2) / CHART.cells;
			const known = (x: number, z: number) => {
				const [cx, cz] = [Math.floor((x + CHART.half) / cell), Math.floor((z + CHART.half) / cell)];
				return cx >= 0 && cz >= 0 && cx < CHART.cells && cz < CHART.cells && seen[cx + cz * CHART.cells] === 1;
			};
			type Mark = { kind: "wreck" | "camp" | "find" | "shoal" | "pod" | "shark" | "fire" | "tug" | "lane" | "note" | "village" | "mission"; x: number; z: number; label: string; to?: { x: number; z: number }; told?: boolean };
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
			for (const [p, q] of world.lanes) {
				const [from, to] = [whereIs(p), whereIs(q)];
				marks.push({ kind: "lane", x: from.x, z: from.z, label: "Shipping lane", to: { x: to.x, z: to.z } });
			}
			return {
				half: CHART.half,
				height: (x: number, z: number) => scenery.ground(x, z),
				depth: (x: number, z: number) => -floorAt(x, z),
				me: { x: at.x + adrift.x, z: at.z + adrift.z, heading: tug ? tug.heading : follow.yaw() + Math.PI, where: (tug ? "boat" : me.ashore ? "land" : me.wet ? (me.depth > 0.05 ? "under" : "water") : "deck") as "deck" | "water" | "under" | "land" | "boat" },
				town: { x: b.x + adrift.x, z: b.z + adrift.z, radius: b.radius },
				bases: world.bases.map((base, n) => ({ ...whereIs(n), name: base.name, active: n === index })),
				sites: host.sites.map((s, n) => ({ n, x: s.x, z: s.z, taken: siteTaken(n), good: goodFor(s) })),
				marks,
				seen: known,
				seas: seasCharted(),
				land: (x: number, z: number) => scenery.blocked(x, z),
				/** How far the nearest base other than this one is, for a scale. */
				far: Math.hypot(mine.x, mine.z),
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
		/** For tests: something counted toward the standing goals. */
		testCount(count: Parameters<typeof todo.add>[0], by = 1) {
			todo.add(count, by);
			todoAt = -10;
		},
		/** For tests: where the bench, the bunk and the wreck are, in the town's metres; and the player put by one of them. */
		testPlaces: () => ({ fuel: fuelPointAt(), still: stillAt(), bench: benchAt(), bunk: bunkAt(), wreck: { x: wreckAt.x - adrift.x, z: wreckAt.z - adrift.z, floor: floorAt(wreckAt.x, wreckAt.z) }, crates: crates.map((c) => ({ n: c.n, x: c.wx - adrift.x, z: c.wz - adrift.z, up: lifted_.has(c.n) })) }),
		testGo(where: "bench" | "bunk" | "wreck" | "quay" | "fuel" | "still") {
			if (where === "quay") {
				// Aboard their boat, lying stopped off the home quay, within the reach of its pump and its shore lead.
				const own = tugs[0];
				if (!own) return;
				const home = raft.spot(quay);
				Object.assign(own, raft.clearOfDecks(home.x + 0.2, home.z - 2.3, TUG_ROOM + 0.05), { heading: 0, speed: 0, turn: 0, kx: 0, kz: 0, placed: true, called: null });
				own.boat.moveTo(own.x, own.z);
				own.boat.face(-own.heading);
				Object.assign(me, { aboard: 0, wet: false, ashore: false, move: null });
				return;
			}
			if (where === "fuel" || where === "still") {
				embark();
				const at = where === "fuel" ? fuelPointAt() : stillAt();
				const home = raft.spot(quay);
				// A step in from it toward the quay's middle, facing it.
				const far = Math.hypot(at.x - home.x, at.z - home.z) || 1;
				Object.assign(me, { x: at.x - ((at.x - home.x) / far) * 0.28, z: at.z - ((at.z - home.z) / far) * 0.28 });
				follow.face(Math.atan2(at.z - home.z, at.x - home.x), 0.25);
				ui.helm(null);
				return;
			}
			if (where === "wreck") {
				const own = tugs[0];
				if (!own) return;
				Object.assign(own, { x: wreckAt.x - adrift.x + 1, z: wreckAt.z - adrift.z + 1, speed: 0, turn: 0, placed: true });
				Object.assign(me, { aboard: 0, wet: false, ashore: false, move: null });
				return;
			}
			embark();
			Object.assign(me, where === "bench" ? benchAt() : bunkAt());
		},
		/** The fleet and the yard's order book, for the fleet view. */
		fleet,
		/** Cancels an order that has not started sliding into its berth: all of what was paid comes back while the yard is still building, half after. Returns the refund, or -1. */
		cancelOrder(i: number) {
			const order = orders.get(i);
			if (!order || raft.state(i) !== "towed") return -1;
			const back = refund(i);
			if (i === me.towing) unhook();
			if (!raft.scrap(i)) return -1;
			orders.delete(i);
			for (const tug of tugs) if (tug.job === i) Object.assign(tug, { job: -1, sent: false, way: null });
			credits += back;
			if (back) ui.bump("credits");
			ui.news(back ? `Order cancelled · ${back} back` : "Order cancelled");
			audio.castOff();
			mark();
			dirty = true;
			return back;
		},
		/** Moves an order to the front: the next idle tug takes it before any other. */
		frontOrder(i: number) {
			const order = orders.get(i);
			if (!order) return false;
			const rest = [...orders].filter(([j]) => j !== i);
			orders.clear();
			orders.set(i, { ...order, urgent: true });
			for (const [j, other] of rest) orders.set(j, { ...other, urgent: false });
			audio.ui();
			return true;
		},
		/** Sends tug `n` to order `i`, whoever else was on it. It waits by a platform the yard has not finished. False if the tug has a tow under way, is the colonist's, or the platform is already moving. */
		sendTug(n: number, i: number) {
			const tug = tugs[n];
			if (!tug || !orders.has(i) || !waiting(i) || i === me.towing || (n === 0)) return false;
			if (tug.job >= 0 && tug.job !== i && raft.state(tug.job) === "towed" && !raft.waiting(tug.job)) return false;
			for (const other of tugs) if (other.job === i) Object.assign(other, { job: -1, sent: false, way: null });
			Object.assign(tug, { job: i, sent: true, way: null });
			audio.horn({ x: tug.x, y: 0.3, z: tug.z });
			return true;
		},
		/** The three tax rates as the Town Hall shows them: what each brings in a shift now, and what a step either way would bring and do. */
		taxes,
		/** Whether the player is looking below: taps then land on the seabed. */
		setBelow(on: boolean) {
			below = on;
			// Whoever looks below, or stops, has set how much of the surface shows: the sea's own clearness is laid on again at the next look.
			glassNow = 1;
			if (!on) Object.assign(belowAt, { x: 0, z: 0 });
			follow.dive(on, (x, z) => floorAt(x + adrift.x, z + adrift.z));
			if (on) me.ix = me.iy = 0;
		},
		hover(x: number, y: number, under = false) {
			if (isSeabed(tool)) {
				const cost = sunkCost(tool);
				const name = SEABED.find((kind) => kind.id === tool)?.label ?? "";
				areas();
				if (tool === "foundation" || tool === "anchor") {
					const deck = pickAt(x, y, true);
					const held = deck >= 0 && (sunk.some((b) => b.deck === deck) || lowers.has(deck));
					const h = holding();
					ui.tip(deck < 0 ? name : cost ? `${name} · ${tag(tool, cost)}` : name, x, y, deck < 0 || held || !afford(tool, cost), [deck < 0 ? "Tap a deck: it goes underneath" : held ? (lowers.has(deck) ? "Rooms hang under this deck" : "This deck is held already") : "", `Hold now: ${h.hold} for ${h.need} platforms`].filter(Boolean), deck >= 0 ? boxOf(spotOf(lower(deck))) : null);
					return deck >= 0;
				}
				const point = seabed.pick(scene.camera, (x / size.width) * 2 - 1, 1 - (y / size.height) * 2);
				const local = point ? { x: point.x - adrift.x, z: point.z - adrift.z } : null;
				const b = hull.bounds();
				const off = local ? Math.hypot(local.x - b.x, local.z - b.z) - b.radius : 0;
				ui.tip(cost ? `${name} · ${tag(tool, cost)}` : name, x, y, !point || !afford(tool, cost), [
					...seabedLines(tool, point ? fishAt(point.x, point.z) : 0.5, point ? oreAt(point.x, point.z) : 0.5, books(), "here", local ? foulAt(local.x, local.z, nodeList, serving) : ""),
					!point ? (below ? "Point at the seabed: drag up to tip the view down" : "Point at the water over it, or look Below") : off > SEABED_REACH ? `Out of reach: ${shown(off)} m from the town's edge, serves it within ${shown(SEABED_REACH)}` : `Serves the town while within ${shown(SEABED_REACH)} m of its edge: a town that drifts leaves it behind`,
				]);
				return point !== null;
			}
			if (tool === "dome") {
				const cell = cellUnder(x, y);
				if (!cell) {
					ui.tip("Glass Dome", x, y, true, ["Point at open water beside the town"]);
					return false;
				}
				const there = domes.get(`${cell.q},${cell.r}`);
				const why = there ? "" : domeRefused(cell.q, cell.r);
				const cost = domeCost();
				ui.tip(there ? "Glass Dome · deeper" : cost ? `Glass Dome · ${tag("dome", cost)}` : "Glass Dome", x, y, why !== "" || (!there && !afford("dome", cost)), [
					why,
					there ? `Now level ${there.level}, ${shown(-seaFloor(there.level))} m down: tap to sink it a level` : `${shown(-seaFloor(1))} m down, held by wires to the seabed`,
					"Joins rooms and domes beside it at the same level",
					"Swim up into it through the moon pool, or walk in by a tunnel",
				].filter(Boolean));
				return why === "";
			}
			if (tool === "upper") {
				const tapped = pickAt(x, y, true);
				const deck = tapped >= 0 ? up(lower(tapped), storeys(lower(tapped))) : -1;
				const o = deck >= 0 ? offer(deck) : null;
				ui.tip(o?.label ?? null, x, y, o?.dim, o?.lines, tapped >= 0 ? boxOf(spotOf(lower(tapped))) : null);
				return o !== null && !o.dim;
			}
			if (isPlatform(tool)) {
				const slot = raft.pickBerth(x, y, size.width, size.height);
				const open = slot !== null;
				const cost = platformCost(tool);
				const name = PLATFORMS.find((kind) => kind.id === tool)?.label ?? "";
				const where = slot ? raft.openBerths().find((berth) => berth.q === slot.q && berth.r === slot.r) : undefined;
				const shut = tool === "dock" && where !== undefined && openSides(where) < 1;
				const jam = harbour().jam;
				ui.tip(open ? (cost ? `${name} · ${tag(tool, cost)}` : name) : null, x, y, shut || !afford(tool, cost), [...(shut ? ["No open water on any side: a dock cannot go here"] : []), ...(jam > 1.005 ? [`Harbour congested: the yard is ×${fmt(jam)} slower`] : [])], slot ? boxOf(bare.slot(slot.q, slot.r)) : null);
				return open;
			}
			const i = pickAt(x, y, under);
			// The deck pointed at, with a build in hand: the decks it would help or harm are marked.
			const spot = i >= 0 && raft.state(i) === "moored" && (uses.get(i) ?? "bare") === "bare" ? i : -1;
			if (spot !== hovered) showAreas(spot);
			if (i < 0 && !below) {
				// Open water: a rig's oil to collect, or a place to cast a net.
				const point = waterAt(x, y);
				const rig = point ? sunk.find((b) => b.kind === "rig" && Math.hypot(b.x - point.x, b.z - point.z) < RIG_TAP) : undefined;
				if (rig && !serving.includes(rig)) {
					ui.tip("Oil Rig · Out of reach", x, y, true, [`The town has drifted away: it serves within ${shown(SEABED_REACH)} m of the town's edge`, `Oil left in it: ${fmt(rig.held)}`]);
					return true;
				}
				if (rig) {
					ui.tip(oilPay(rig) >= 1 ? `Oil Rig · Collect ${oilPay(rig)}` : "Oil Rig", x, y, oilPay(rig) < 1, [`Oil waiting: ${fmt(rig.held)} of ${RIG_HOLD} before tax`, `Pumps ${fmt((0.5 + oreHere(rig.x, rig.z)) * RIG_PAY)} / shift · paid at ${mineTax}% mining tax when collected`]);
					return true;
				}
				// A survey buoy, or another base, out on the water.
				if (point) {
					const [wx, wz] = [point.x + adrift.x, point.z + adrift.z];
					const n = host.sites.findIndex((site, k) => !siteTaken(k) && Math.hypot(site.x - wx, site.z - wz) < 3.5);
					const site = host.sites[n];
					if (site) {
						const why = foundRefused(n);
						ui.tip(mode.creative ? `Site ${n + 1} · Found a base` : `Site ${n + 1} · Found a base · ${tag("base", foundCost())}`, x, y, why !== "", [why, `Good for: ${goodFor(site)}`, ...siteLines(site, climate), "Found it from Bases"].filter(Boolean));
						return true;
					}
					const other = others().find(({ n: k }) => Math.hypot(whereIs(k).x - wx, whereIs(k).z - wz) < whereIs(k).radius + 1.5);
					if (other) {
						const trade = tradeAt(other.n);
						ui.tip(`${other.base.name} · ${goodFor(other.base.at)}`, x, y, false, [`${other.base.summary?.residents ?? 0} residents on ${other.base.summary?.platforms ?? 2} platforms`, trade.makes.length ? `Makes: ${trade.makes.join(" · ")}` : "", trade.needs.length ? `Needs: ${trade.needs.join(" · ")}` : "", connected(index, other.n) ? "Connected by a shipping lane" : "No lane to it", "Go to it from Bases"].filter(Boolean));
						return true;
					}
				}
				const off = point ? raft.nearestDeck(point.x, point.z).d : Infinity;
				if (point && tool === null && off >= 0.98 && off <= CAST_REACH) {
					const got = castYield(point.x, point.z);
					const wait = netOut();
					ui.tip(wait > 0 ? `Net is out · ${Math.ceil(wait)} s` : "Cast a net", x, y, wait > 0, [`Here: ${fmt(got.food)} food for the larder${got.pay ? ` and ${got.pay} credits` : ""}`, `Fish in this water: ${Math.round(got.rich * 100)} of 100`, `Larder ${fmt(larder)} / ${LARDER}: eaten when a shift runs short`]);
					return true;
				}
			}
			if (i < 0 && below) {
				// The seabed: what stands there, and whether it still serves the town.
				const point = seabed.pick(scene.camera, (x / size.width) * 2 - 1, 1 - (y / size.height) * 2);
				const b = point ? sunk.find((one) => Math.hypot(one.wx - point.x, one.wz - point.z) < 3) : undefined;
				if (b && point) {
					areas();
					const name = SEABED.find((kind) => kind.id === b.kind)?.label ?? "";
					const out = !serving.includes(b);
					ui.tip(tool === "clear" ? `Clear ${name}` : out ? `${name} · Out of reach` : name, x, y, out, [out ? `The town has drifted away: it serves within ${shown(SEABED_REACH)} m of the town's edge` : "", b.kind === "anchor" && anchorsUp ? "Hauled up" : "", ...seabedLines(b.kind, fishAt(b.wx, b.wz), oreAt(b.wx, b.wz), books(), "here", foulAt(b.x, b.z, nodeList, serving))].filter(Boolean));
					return true;
				}
			}
			const o = i >= 0 ? offer(i) : null;
			// With something in hand the Supplier has it written out: the pointer says only what this deck does to it, beside the deck.
			ui.tip(o?.label ?? null, x, y, o?.dim, o?.lines, i >= 0 && tool !== null ? boxOf(spotOf(lower(i))) : null);
			return o !== null;
		},
		/** A readout, explained: where its number comes from. */
		explain(which: string): { title: string; lines: string[] } | null {
			const sign = (v: number) => `${v > 0 ? "+" : "−"}${fmt(Math.abs(v) * 100)}`;
			if (which === "credits") return mode.creative ? null : { title: "Credits", lines: [...explain.credits(books(), upkeep()), ...(world.bases.length > 1 ? [`Other bases +${fmt(others().reduce((sum, { n }) => sum + awayPay(n), 0))} / shift, from what each last made`] : [])] };
			if (which === "residents") return { title: "Residents", lines: [`${residents} in ${homes.size} house${homes.size === 1 ? "" : "s"}${builtNow().beds ? ` and ${builtNow().beds} bunk beds` : ""}`, ...(world.bases.length > 1 ? [`${everyone()} in all ${world.bases.length} bases: the tiers count everyone`] : []), "Each pays rent, eats food and can fill one job", "They come when a friend visits and likes the town", "A household sad for too long leaves, and takes its businesses"] };
			if (which === "jobs") return { title: "Jobs", lines: explain.jobs(flow, residents) };
			if (which === "power") return { title: "Power", lines: explain.power(flow) };
			if (which === "food") return { title: "Food", lines: explain.food(flow, larder) };
			if (which === "water") return { title: "Water", lines: explain.water(flow) };
			if (which === "stock") return { title: "Ore and goods", lines: explain.stock(townNow(), flow, [...stock].reduce((sum, [i, have]) => sum + (uses.get(i) === "mine" ? have : 0), 0)) };
			if (which === "harbour") {
				const h = harbour();
				return { title: h.jam > 1.005 ? "Harbour · Congested" : "Harbour", lines: explain.harbour(h, h.ports, h.docks, h.shut, residents, h.cargo) };
			}
			if (which === "collect") {
				const pens = [...stock].filter(([i, have]) => uses.get(i) === "fish" && have >= 1);
				const mines = [...stock].filter(([i, have]) => uses.get(i) === "mine" && have >= 0.5);
				const rigs = sunk.filter((b) => b.kind === "rig" && b.held >= 1);
				const ripe = [...crops.values()].filter((crop) => crop.growth >= 1).length;
				return {
					title: "Collect",
					lines: [
						`Fish pens: ${pens.reduce((sum, [i]) => sum + catchPay(i), 0)} credits waiting at ${pens.length}`,
						`Mines: ${fmt(mines.reduce((sum, [, have]) => sum + have, 0))} ore waiting at ${mines.length}`,
						...(rigs.length ? [`Rigs: ${rigs.reduce((sum, rig) => sum + oilPay(rig), 0)} credits of oil waiting at ${rigs.length}`] : []),
						`Farms: ${ripe} ripe`,
						"Tap each to collect. A flagged deck is half full; a full one makes nothing more",
						"A Drone pad collects everything in its reach",
					],
				};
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
						`Hold ${d.hold} for ${d.need} platforms: ${d.anchors} anchor${d.anchors === 1 ? "" : "s"} × ${ANCHOR_HOLDS}${d.up ? " (hauled up)" : ""}${d.piles ? ` · ${d.piles} foundation${d.piles === 1 ? "" : "s"} × ${FOUNDATION_HOLDS}` : ""}`,
						d.hold >= d.need ? "Held: the town does not move" : d.hold > 0 ? `Short of hold: it drags at ${Math.round(DRAG * (1 - d.hold / Math.max(1, d.need)) * 100)}% of the current` : "Nothing down: it goes with the current",
						d.state === "Aground" ? "Aground: the shore is holding it" : "",
						`Water here: Fish ${dots(pips(here.fish, 0.5, 1.8))} · Ore ${dots(pips(here.ore, 0.45, 2.1))} · Soil ${dots(pips(here.soil, 0.65, 1.65))} · Shelter ${dots(pips(-here.calm, -1.3, -0.6))}`,
						`${shown(Math.hypot(adrift.x, adrift.z))} m from where it was founded`,
						`Seabed builds serve within ${shown(SEABED_REACH)} m of the town's edge: ${serving.filter((b) => !tied(b)).length} in reach, ${sunk.length - serving.length} left behind`,
						"Sea: drop or haul up the anchors, and add one. The Supplier sells Anchors and Foundations below",
						"With nothing down, your tug pushes the town: bow against a deck, engine ahead",
					].filter(Boolean),
				};
			}
			if (which === "bases") {
				const rest = others();
				return {
					title: `${world.bases[index]?.name ?? ""} · ${goodFor(here)} water`,
					lines: [
						`${world.bases.length} base${world.bases.length === 1 ? "" : "s"} · ${world.lanes.length} lane${world.lanes.length === 1 ? "" : "s"} · ${everyone()} residents in all`,
						...rest.map(({ base, n }) => `${base.name}: ${base.summary?.residents ?? 0} residents · pays ${fmt(awayPay(n))} / shift${connected(index, n) ? " · lane" : ""}`),
						lanes.powerIn + lanes.foodIn > 0.05 ? `Lanes bring: ${[lanes.powerIn > 0.05 && `power ${fmt(lanes.powerIn)}`, lanes.foodIn > 0.05 && `food ${fmt(lanes.foodIn)}`].filter(Boolean).join(" · ")}` : "",
						lanes.powerOut + lanes.foodOut > 0.05 ? `Lanes take: ${[lanes.powerOut > 0.05 && `power ${fmt(lanes.powerOut)}`, lanes.foodOut > 0.05 && `food ${fmt(lanes.foodOut)}`].filter(Boolean).join(" · ")}` : "",
						away.ore + away.goods > 0.05 ? `Last shift the lanes landed: ${[away.ore > 0.05 && `ore ${fmt(away.ore)}`, away.goods > 0.05 && `goods ${fmt(away.goods)}`].filter(Boolean).join(" · ")}` : "",
						`A lane carries up to ${LANE_CARRIES.power} power, ${LANE_CARRIES.food} food, ${LANE_CARRIES.ore} ore and ${LANE_CARRIES.goods} goods a shift`,
						"Credits, the tier and Renown are shared. Bases lists them all",
					].filter(Boolean),
				};
			}
			if (which === "tugs") return { title: "Tugs", lines: [`${tugs.filter((tug, n) => tug.job < 0 && n !== 0).length} of ${tugs.length} idle`, "A tug tows each new platform from the yard to its berth", "Each Port level keeps one tug", "The first tug is yours to drive", "Fleet lists every tug and order"] };
			if (which === "mood") {
				const rows = Object.entries(pressures())
					.filter(([, v]) => Math.abs(v) >= 0.005)
					.sort((a, b) => a[1] - b[1]);
				return { title: "Mood", lines: [...rows.map(([label, v]) => `${label} ${sign(v)}`), mode.mood ? `Difficulty ${sign(mode.mood)}` : "", `Sad below 38 of 100. Sad for ${mode.patience} s, a household leaves`].filter(Boolean) };
			}
			if (which === "tier") {
				const next = tierGoals(tier + 1, tierView());
				const opens = openedBy(tier + 1).map(titleOf);
				return { title: tierName(tier), lines: [`Next: ${next.label}`, ...next.items.map((item) => `${item.done ? "Done" : "To do"}: ${item.label}`), ...(opens.length ? [`Opens ${opens.join(", ")}`] : [])] };
			}
			if (which === "renown") return { title: `Renown ${renown.total()}`, lines: renown.recent().slice(0, 6).map((gain) => `${gain.label} +${gain.amount}`) };
			return null;
		},
		/** What something in the Supplier's list is and does, in today's conditions and at today's tax. */
		describe(id: BuildId | PlatformId | SeabedId | "clear" | "upgrade" | "upper" | "lower" | "dome"): { title: string; lines: string[] } {
			const priced = (label: string, cost: number) => (mode.creative || !cost ? label : `${label} · ${tag(id, cost)}`);
			if (id === "dome") return { title: priced("Glass Dome", domeCost()), lines: [`A dome of glass under open water beside the town, ${shown(-seaFloor(1))} m down`, "Tap it again to sink it a level, down to four", "Joins rooms and domes beside it at the same level", "Swim in through its moon pool", "Pick it, then tap the water"] };
			if (id === "lower") return { title: priced("Lower Deck", lowerCost()), lines: [`A room with windows on the sea under a deck, ${shown(-seaFloor(1))} m down`, `Up to ${SEA_ROOM.levels} levels, one under the other, a ladder between`, "Rooms under decks side by side join at the same level", "Fitted out down there: lounge, bunks, garden or workshop", "Pick it, then tap a marked deck"] };
			if (id === "upper") return { title: priced("Upper Deck", upperCost()), lines: [...upperLines(), "Pick it, then tap a marked deck"] };
			if (id === "clear") return { title: "Clear", lines: ["Tap a build to remove it: the deck stays", "Nothing is refunded", "Below, it removes what stands on the seabed"] };
			if (id === "upgrade") return { title: "Upgrade", lines: ["Tap a build to raise it a level, to level 3", "Level 2 costs 1.5 × the build, level 3 costs 3 ×", "Output ×1.8, then ×3", "Jobs and power used ×2, then ×3"] };
			if (isPlatform(id)) return { title: priced(PLATFORMS.find((kind) => kind.id === id)?.label ?? "", platformCost(id)), lines: [...platformLines(id, buildTime()), "Pick it, then tap a marked berth"] };
			if (isSeabed(id)) return { title: priced(SEABED.find((kind) => kind.id === id)?.label ?? "", sunkCost(id)), lines: [...seabedLines(id, 0.5, 0.5, books(), "in ordinary water"), id === "foundation" || id === "anchor" ? "Pick it, then tap a deck" : `Serves the town while within ${shown(SEABED_REACH)} m of its edge`] };
			const b = spec(id);
			return b ? { title: priced(b.label, price(b)), lines: [b.about, ...statLines(b.id, 1, books())] } : { title: "", lines: [] };
		},
		/** The town's settings, for the town hall. */
		town: () => ({ climate: climate.id, tax, fishTax, mineTax }),
		/** A far sea's own store in reach, for tests and for whatever shows it: its name, or null. */
		hoard: () => hoardHere()?.mark.label ?? null,
		/** The practice lake: whether this world is practice, the targets reached, and how much has been built and hung under the decks. */
		gym: () => ({ on: world.gym === true, lake: seaNow.first.id === GYM, reached: [...practised], buoys: [...practised].filter((label) => label.startsWith("Buoy")).length, parts: kitWorks.size(), rooms: [...lowers.values()].reduce((sum, fits) => sum + fits.length, 0) }),
		/** For tests: the colonist put in the water of a sea, `dx`, `dz` from its middle, with its land built round them. Returns where that is in the world. */
		testBiome(id: string, dx = 0, dz = 0) {
			const sea = biomeOf(id);
			const [x, z] = [sea.x - origin[0] + dx, sea.z - origin[1] + dz];
			Object.assign(me, { x: x - adrift.x, z: z - adrift.z, wet: true, ashore: false, aboard: -1, depth: 0.02, level: 0, y: 0, stair: null, move: null, cellar: false, rising: false, vx: 0, vy: 0, vz: 0 });
			for (let n = 0; n < 6 && scenery.near(x, z); n++);
			seaChecked = -10;
			weatherUntil = 0;
			return { x, z };
		},
		/** The climate the water round the traveller goes by, for what swims in it: the sea's own family. */
		waters: () => seaNow.first.family as string,
		/** The seas (biomes.ts): the one the traveller is in, every sea and how far off, those found, and what each in view is known by. For anything that keys off a sea. */
		seas: () => ({ here: seaNow.first, share: seaNow.share, safe: safeNow(), origin, all: seasCharted(), marks: scenery.marks(), moon: fullMoon(day) }),
		/** The supplier's card. */
		supplier: (mood: Mood) => ({ ...SUPPLIER_CARD, mood, label: "" }),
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
		setTax(which: "tax" | "fishTax" | "mineTax", value: number) {
			const v = Math.min(TAX_MAX, Math.max(0, value));
			const before = rates();
			if (before[which] === v) return;
			// The first step of a flurry opens a decision; one made before the last has sunk in annoys people.
			if (!flurry) {
				flurry = { from: before, quiet: 0, charged: !mode.creative && rested < taxRest() };
				if (flurry.charged) churn = Math.min(TAX_UNREST_MOST, churn + 1);
			}
			flurry.quiet = 0;
			if (which === "tax") tax = v;
			else if (which === "fishTax") fishTax = v;
			else mineTax = v;
			// Stepped back to where it started: no decision was made.
			const now = rates();
			if (RATES.every((key) => now[key] === flurry?.from[key])) {
				if (flurry.charged) churn = Math.max(0, churn - 1);
				flurry = null;
			}
			dirty = true;
		},
		/** What the sea's animals keep company with: the colonist or their tug, or the town as a whole. */
		/** Whether the colonist is aboard a boat of their own. */
		aboard: () => me.aboard >= 0,
		/** The tier the base stands at (tiers.ts): its number from 0, and its name. */
		tier: () => ({ n: tier, name: tierName(tier) }),
		/** Where this player is, for the others on the network: in the world's own frame, and in what. */
		/** Whether a point in the world's frame is land, a village's decks or a town's: somewhere a boat cannot go. */
		blocked(x: number, z: number) {
			const [tx, tz] = [x - adrift.x, z - adrift.z];
			return (ground(tx, tz) ?? -9) > -0.3 || raft.nearestDeck(tx, tz).d < TUG_ROOM;
		},
		/** How far the world has drifted under the town: what is placed in the world's frame is drawn this much off. */
		drift: () => ({ x: adrift.x, z: adrift.z }),
		presence() {
			const tug = tugs[me.aboard];
			const at = tug ?? me;
			const centre = raft.bounds();
			const [x, z] = at ? [at.x, at.z] : [centre.x, centre.z];
			// In a boat: how deep it has dived, or how high it flies. On foot: above the still sea, on a deck or the land.
			const flying = tug ? Math.max(0, (tug.y ?? -9) - raft.heightAt(tug.x, tug.z, 1)) : 0;
			const onDock = !tug && !me.wet && !me.ashore && !me.level && !me.stair && uses.get(raft.nearestDeck(me.x, me.z).i) === "dock";
			// Standing on a friend's deck is standing on a deck: they draw it at its own height in their game.
			const visiting = !tug && me.ashore && peerGround(me.x, me.z) !== null;
			const y = tug ? ((tug.depth ?? 0) > 0.02 ? -(tug.depth ?? 0) : flying) : me.wet ? -me.depth : visiting ? FREEBOARD + 0.03 : me.ashore ? (ground(me.x, me.z) ?? 0) : FREEBOARD + me.y + (onDock ? DOCK_DECK : 0);
			// The town is the same object from one frame to the next until a second has gone by: the net sends it only when it is another.
			if (!townSaid || time - townSaid.at > 1 || townSaid.dx !== adrift.x || townSaid.dz !== adrift.z) {
				const made = {
					at: time,
					dx: adrift.x,
					dz: adrift.z,
					base: {
						x: (world.bases[index]?.at.x ?? 0) + adrift.x,
						z: (world.bases[index]?.at.z ?? 0) + adrift.z,
						decks: raft.decks().slice(0, 60).map((deck) => [Math.round((deck.x + adrift.x) * 100) / 100, Math.round((deck.z + adrift.z) * 100) / 100] as [number, number]),
						town: { berths: raft.berths().filter(([i]) => stateOf(i) === "moored").map(([i, q, r]) => [i, q, r] as [number, number, number]), uses: [...uses].filter(([i]) => stateOf(lower(i)) === "moored"), levels: [...levels], uppers: [...uppers] },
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
			const anchors: { id: string; name: string; x: number; y: number; z: number }[] = [];
			for (const peer of [...list, ...planted]) {
				seen.add(peer.id);
				let drawn = peers.get(peer.id);
				const kind = peer.vessel && peer.vessel in VESSELS ? (peer.vessel as VesselId) : null;
				if (!drawn || drawn.kind !== kind) {
					if (drawn) dropPeer(drawn);
					const now = performance.now();
					drawn = { kind, boat: kind ? createBoat(scene, kind) : null, figure: kind ? null : bodies.body(peer.tint, lookOf(peer.look)), decks: null, deckKey: drawn?.deckKey ?? "", baseSeen: drawn?.baseSeen, parked: drawn?.parked, town: drawn?.town, beacon: drawn?.beacon, glide: drawn?.glide ?? { x: peer.x, y: peer.y, z: peer.z, heading: peer.heading, tx: peer.x, ty: peer.y, tz: peer.z, th: peer.heading, vx: 0, vz: 0, heard: now, drawn: now } };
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
					const lift = peer.on === "land" ? 0 : wet ? (at.y > -0.3 ? raft.heightAt(x, z, 1) : 0) - 0.09 : raft.nearestDeck(x, z).d < 1.02 ? raft.deckLift(x, z) : peer.base ? raft.heightAt(peer.base.x - adrift.x, peer.base.z - adrift.z, raft.deckChop()) : raft.heightAt(x, z, raft.deckChop());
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
				// Their town, as the towns of other bases are drawn: its decks and every build at its own height, redrawn only
				// when it changes. One founded on this town's own spot is left out (it would stand through this one); they show
				// as a boat or a figure all the same.
				const town = peer.base?.town;
				hearBuild(peer.id, peer.base);
				// Looked at again only when another town has come over the network, not every frame.
				const key = peer.base === drawn.baseSeen ? drawn.deckKey : JSON.stringify([peer.base?.x, peer.base?.z, town ?? peer.base?.decks ?? []]);
				drawn.baseSeen = peer.base;
				if (key !== drawn.deckKey) {
					drawn.deckKey = key;
					const own = raft.decks().map((deck) => [deck.x + adrift.x, deck.z + adrift.z] as const);
					const atop = (peer.base?.decks ?? []).some(([dx, dz]) => own.some(([ox, oz]) => Math.hypot(dx - ox, dz - oz) < 1.2));
					const slot = peerSlot(peer.id);
					drawn.town = town && peer.base && !atop ? peer.base.decks.map(([dx, dz]) => ({ x: dx, z: dz, bx: peer.base?.x ?? dx, bz: peer.base?.z ?? dz })) : [];
					peerDecks.length = 0;
					for (const other of peers.values()) peerDecks.push(...(other.town ?? []));
					if (town && peer.base && !atop) peerTowns.set(slot, { site: -1, name: peer.name, at: { x: peer.base.x, z: peer.base.z }, save: { berths: town.berths, uses: town.uses, levels: town.levels, uppers: town.uppers ?? [], drift: [0, 0] }, summary: null } as unknown as BaseRecord);
					else peerTowns.clear(slot);
				}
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
				anchors.push({ id: peer.id, name: peer.name, x: mx, y: head + 0.2 * size, z: mz });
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
		focus() {
			const at = tugs[me.aboard] ?? me;
			return { x: at.x, z: at.z, radius: 2.5 };
		},
		/** The share of fish left in the water, for the view below. */
		fishLeft,
		camera: follow,
		save: persist,
		/** The drift and the anchors, for the Sea list: how the town is moving, what holds it, and what another anchor costs. */
		anchors: () => ({ ...driftNow(), cost: tag("anchor", anchorCost()), room: raft.list().some((i) => !isUpper(i) && raft.state(i) === "moored" && !sunk.some((b) => b.deck === i)) }),
		setAnchors,
		/** Drops one more anchor, under the first deck nothing holds. False if there is no such deck, or the credits are short. */
		addAnchor() {
			const deck = raft.list().find((i) => !isUpper(i) && raft.state(i) === "moored" && !sunk.some((b) => b.deck === i));
			if (deck === undefined) return false;
			const p = at(deck);
			if (!pay("anchor", anchorCost(), p.x, p.y)) return false;
			tie("anchor", deck);
			audio.dock();
			return true;
		},
		/** Every base and every site still open, for the Bases list. */
		bases() {
			const mine = whereIs(index);
			return {
				active: index,
				bases: world.bases.map((base, n) => {
					const at = whereIs(n);
					const trade = tradeAt(n);
					return {
						n,
						name: base.name,
						active: n === index,
						good: goodFor(n === index ? here : base.at),
						residents: n === index ? residents : (base.summary?.residents ?? 0),
						platforms: n === index ? raft.moored() : (base.summary?.platforms ?? 2),
						...trade,
						far: Math.hypot(at.x - mine.x, at.z - mine.z),
						anchored: n === index ? holding().share >= 1 : (base.summary?.anchored ?? true),
						lanes: world.bases.map((_, k) => k).filter((k) => k !== n && connected(n, k)),
						/** Lanes that could be opened from this base to another, and why not if not. */
						connect: world.bases.map((other, k) => ({ to: k, name: other.name, cost: tag("lane", laneCost()), why: laneRefused(n, k) })).filter((lane) => lane.to > n && !connected(n, lane.to)),
					};
				}),
				sites: host.sites.map((site, n) => ({ n, taken: siteTaken(n), cost: tag("base", foundCost()), why: foundRefused(n), good: goodFor(site), far: Math.hypot(site.x - mine.x, site.z - mine.z), lines: siteLines(site, climate) })),
			};
		},
		/** Founds a base on a surveyed site: paid for from the shared credits. Returns its number, or -1 with the reason said. */
		found(n: number, free = false) {
			const why = free ? (siteTaken(n) ? "A base is there already" : "") : foundRefused(n);
			const site = host.sites[n];
			if (why || !site) {
				audio.deny();
				ui.news(why || "No such site", "bad");
				return -1;
			}
			if (!free) charge("base", foundCost());
			raised("base");
			world.bases.push({ site: n, name: `Base ${world.bases.length + 1}`, at: site, save: null, summary: null });
			const made = world.bases.length - 1;
			outposts.set(made, world.bases[made] as (typeof world.bases)[number]);
			slide();
			audio.rise();
			ui.bump("credits");
			ui.news(`${world.bases[made]?.name} founded on Site ${n + 1}`, "good");
			dirty = true;
			persist();
			return made;
		},
		/** Opens a shipping lane between two bases. False, with the reason said, if it cannot be. */
		connect(a: number, b: number, free = false) {
			const why = free ? (connected(a, b) || a === b || !world.bases[a] || !world.bases[b] ? "Cannot connect" : "") : laneRefused(a, b);
			if (why) {
				audio.deny();
				ui.news(why, "bad");
				return false;
			}
			if (!free) charge("lane", laneCost());
			raised("lane");
			world.lanes.push([Math.min(a, b), Math.max(a, b)]);
			planLanes();
			audio.horn();
			ui.bump("credits");
			ui.news(`Lane open: ${world.bases[a]?.name} to ${world.bases[b]?.name}`, "good");
			dirty = true;
			persist();
			return true;
		},
		/** Saves this base and takes everything of it out of the scene: the view is going to another. */
		dispose() {
			persist();
			gone = true;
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
			for (const pair of cargo.values()) for (const one of pair) one.boat.remove();
			cargo.clear();
			scene.drop(aimLine);
			aimLine.geometry.dispose();
			me.mesh = null;
			guests.length = 0;
			bodies.dispose();
			finds.dispose();
			lurkers.dispose();
			pelagic.dispose();
			myth.dispose();
			droneView.dispose();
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
			for (const mesh of [ridge, ghost, preview.mesh, settling.mesh]) if (mesh) scene.drop(mesh);
			preview.yes?.dispose();
			preview.no?.dispose();
			settling.mesh?.geometry.dispose();
			ridge.geometry.dispose();
			peerTowns.dispose();
			villages.dispose();
			life.dispose();
			trash.dispose();
			ui.fade(null);
			models.dispose();
			structures.reset();
			hull.reset();
			seabed.clear();
			seabed.shift(0, 0);
			scenery.shift(0, 0);
			outposts.dispose();
			buoys.remove();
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
