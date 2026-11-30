/**
 * One play session: the raft and what is built on it, the tug that tows platforms in, the households who live and
 * work there and how they feel about it, the town's taxes and laws, and the weather.
 */
import * as THREE from "three";
import { FREEBOARD, KIND } from "@/lab/tessellate/layout";
import type { Look, TessellateScene } from "@/lab/tessellate/scene";
import { type Area, areasOf, DARK_HOUSE, FOULED_MOOD, FOULED_MOST, foulAt, harbourOf, JAM_MOOD, type Node, previewOf, spoiled } from "./areas";
import type { GameAudio } from "./audio";
import { createBoat } from "./boat";
import { type Books, creditsOf, type Deck, explain, type Flow, flowOf, fmt, habitatLift, needLine, platformLines, seabedLines, shortages, specOf, statLines, sunOf, type Town, tradeOf, type Use, worthOf } from "./economy";
import { BEATS, type Beat, CHAPTERS, type Choices, type Ending, lostEnding, recognition, remembered, type StoryView, wonEnding } from "./story";
import { callingOf, type Mood, nameOf, TRADES } from "./faces";
import { type Choice, COLLAPSE, type Effect, INCIDENTS, type Incident, odds } from "./incidents";
import { createFollow } from "./follow";
import { bearing, CRUISE, fend, type Hull, steer, type Towed, trail, TUG_ROOM } from "./helm";
import { type Berth, createRaft, HURRY } from "./raft";
import { createModels, DOCK_DECK } from "./models";
import type { createSeabed, SeabedId } from "./seabed";
import { SEABED } from "./seabed";
import { createStructures, DECK, FINISH, type Prism } from "./structures";
import {
	BUILDS,
	type BuildId,
	type BuildSpec,
	CAST_EVERY,
	CAST_FOOD,
	CAST_PAY,
	CAST_REACH,
	DAY_SECONDS,
	DRONE_REACH,
	FISH_HOLD,
	LARDER,
	MINE_HOLD,
	RIG_HOLD,
	RIG_PAY,
	GOVERNMENTS,
	HARVEST,
	HOUSE_HOLDS,
	LEVEL_WORTH,
	MAX_LEVEL,
	LAWS,
	fishAt,
	lookFor,
	oreAt,
	type MapSpec,
	type ModeSpec,
	phaseAt,
	SHIFT,
	BUILD_TIME,
	type PlatformId,
	PLATFORMS,
	RANKS,
	type Site,
	TAX_MAX,
	TAX_STEP,
	type Weather,
	WON,
	WIND,
	AQUARIUM_MOOD,
	AQUARIUM_MOST,
	CORAL_MOOD,
	CORAL_MOST,
	LIGHTHOUSE_LIFT,
	LIGHTHOUSE_MOST,
	LIGHTHOUSE_WAVE,
	STATION_SCIENTISTS,
} from "./world";

/** `?slot=name` keeps a separate save, for testing beside a real game. */
const QUERY = new URLSearchParams(location.search);
const SAVE_KEY = `free-at-sea:save:10${QUERY.get("slot") ?? ""}`;
/** The save before this one: read once if there is no newer, so a town in progress carries over. Everything added since has a default. */
const OLD_SAVE_KEY = `free-at-sea:save:9${QUERY.get("slot") ?? ""}`;
/** One splash of water brings a crop this much closer to ripe. */
const WATERING = 0.18;
const WATER_EVERY = 2.5;
/** Seconds a drone pad takes between harvests. */
const DRONE_EVERY = 2;
/** Seconds for a mood to come most of the way to what the town deserves. */
const MOOD_LAG = 12;
const TUG_SPEED = 2.3 * HURRY;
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
const BOARD_REACH = 4.5;
const STEP_REACH = 3.6;
const HOOK_REACH = 4;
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
const BEAT_REST = 22;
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
	won: boolean;
	tax: number;
	fishTax: number;
	mineTax: number;
	site: Site;
	/** Mayor: run the town from above. Colonist: live in it. */
	play: string;
	government: string;
	laws: string[];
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
	/** Ore and goods in the ports' store, goods shipped since the founding, and the rank reached. */
	ore: number;
	goods: number;
	shipped: number;
	rank: number;
	/** Platforms ordered and not yet moored: the berth each is for, its kind and what was paid. */
	orders?: [number, number, PlatformId, number][];
	/** Tax decisions made too soon that people are still sore about, and seconds since the last decision. */
	unrest?: [number, number];
	/** Stock waiting at each fish pen (credits before tax) and mine (ore); oil at each rig, in step with `seabed`; food in the larder. */
	stock?: [number, number][];
	oil?: number[];
	larder?: number;
	/** The story: beats already told, and what was chosen. */
	story?: { seen: string[]; choices: Record<string, string> };
}

export const loadSave = (): Save | null => {
	try {
		const save = JSON.parse(localStorage.getItem(SAVE_KEY) ?? localStorage.getItem(OLD_SAVE_KEY) ?? "null") as Save | null;
		return save && Array.isArray(save.berths) && save.berths.length > 0 && Array.isArray(save.homes) ? save : null;
	} catch {
		return null;
	}
};

export const clearSave = () => {
	try {
		localStorage.removeItem(SAVE_KEY);
		localStorage.removeItem(OLD_SAVE_KEY);
	} catch {}
};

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
		rank: string;
		/** Residents the next rank takes; 0 at the top. */
		next: number;
		orders: number;
		/** Power and food this shift: what is made, and what the town needs. */
		power: { made: number; needed: number };
		food: { made: number; needed: number };
		/** Ore and goods in the ports' store and how much of each it holds; null until the town mines or makes anything. */
		stock: { ore: number; goods: number; store: number } | null;
		/** Ships wanting a berth and berths there are; `jam` is how many times slower the harbour runs (1 is clear). */
		harbour: { traffic: number; capacity: number; jam: number };
		/** Producers at least half full and waiting to be collected. */
		collect: number;
		/** Food in the larder from fishing by hand. */
		larder: number;
	}): void;
	/** What the next rank takes, each met or not, under the chapter's name; null at the top. */
	goals(next: { label: string; chapter?: string; items: { label: string; done: boolean }[] } | null): void;
	/** Which builds the credits stretch to. */
	prices(costs: Record<string, number>, credits: number | null): void;
	/** A number that floats up from a point on the canvas and fades. */
	float(text: string, x: number, y: number, tone?: "good" | "bad"): void;
	/** A face that floats up from a point on the canvas and fades. */
	floatFace(id: number, mood: Mood, x: number, y: number): void;
	/** A label by the pointer, with its numbers on the lines under it; null hides it. */
	tip(text: string | null, x?: number, y?: number, dim?: boolean, lines?: string[]): void;
	/** A big word across the sky for a moment. */
	banner(text: string): void;
	/** Nudges a readout when it changes. */
	bump(which: "credits" | "residents"): void;
	/** Somebody speaks: their face, a scribble, a word for what's on their mind. */
	talk(person: { id: number; mood: Mood; label: string; name: string; job: string } | null): void;
	/** Something the tour is waiting for has happened. */
	did(step: "order" | "moor" | "build" | "talk" | "fish" | "collect"): void;
	/** Someone from outside wants an answer: their card, what they say, and the choices. */
	incident(card: { who: Incident["who"]; says: string; choices: { label: string; note: string; dim: boolean }[] } | null, pick?: (n: number) => void): void;
	/** What the colonist can do just now: each a key and what it does, and for E and Space the act a tap on it performs. Null for nothing. */
	prompt(actions: { key?: string; label: string; act?: "use" | "hook" | "fish" }[] | null): void;
	/** The tug's instruments while the colonist is aboard: knots, compass heading, what the engine is doing, and the tow; null ashore. */
	helm(state: { knots: number; astern: boolean; degrees: number; point: string; engine: string; tow: string | null; berth: string | null } | null): void;
	/** A line of news across the top for a few seconds. */
	news(text: string, tone?: "good" | "bad"): void;
	/** A short word by the pointer for a moment: why something can't be done. */
	say(text: string, x: number, y: number): void;
	/** Everyone has gone: how it ended. */
	lost(day: number, ending: Ending): void;
	/** The last rank is reached: the town is a country, by the way it chose. */
	won(day: number, ending: Ending): void;
}

interface Start {
	scene: TessellateScene;
	seabed: ReturnType<typeof createSeabed>;
	place: string;
	site: Site;
	government: string;
	play: string;
	compact: boolean;
	map: MapSpec;
	mode: ModeSpec;
	audio: GameAudio;
	ui: Ui;
	save?: Save | null;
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

export const createGame = ({ scene, seabed, place, site, government: chosen, play, compact, map: climate, mode, audio, ui, save }: Start) => {
	// The site sets what the water here is good for, on top of the climate.
	const map = { ...climate, fish: climate.fish * site.fish, mine: climate.mine * site.ore, crops: climate.crops * site.soil, calm: climate.calm * site.calm };
	const grow = scene.cells.getAttribute("aGrow") as THREE.InstancedBufferAttribute;
	const structures = createStructures(scene);
	const models = createModels(scene);
	/** Deck → its level, 1 to 3. */
	const levels = new Map<number, number>(save?.levels ?? []);
	const uses = new Map<number, Use>();
	/** Farm pontoon → growth (0 seed → 1 ripe) and when it was last watered. */
	const crops = new Map<number, { growth: number; watered: number; rung: boolean }>();
	/** Fractions of a credit each workplace is owed. */
	const owed = new Map<number, number>();
	/** House → its household's mood (0–1), seconds unhappy, and when it last showed it. */
	const homes = new Map<number, { mood: number; sad: number; cried: number }>(
		(save?.homes ?? []).map(([i, mood, sad]) => [i, { mood, sad, cried: 0 }]),
	);
	const owners = new Map<number, number>(save?.owners ?? []);
	const laws = new Set<string>(save?.laws ?? []);

	let credits = save?.credits ?? mode.credits;
	let day = save?.day ?? 1;
	// `?t=0.8` opens at that point in the day, for looking at night.
	let cycle = save?.cycle ?? (Number(QUERY.get("t")) || map.opens);
	let won = save?.won ?? false;
	let lost = false;
	let tax = save?.tax ?? 20;
	let fishTax = save?.fishTax ?? 20;
	let mineTax = save?.mineTax ?? 20;
	/** Tax decisions made too soon that people are still sore about; seconds since the last decision; and the flurry of steps being made now. */
	let churn = save?.unrest?.[0] ?? 0;
	let rested = save?.unrest?.[1] ?? TAX_REST;
	let flurry: { from: Rates; quiet: number; charged: boolean } | null = null;
	const government = save?.government ?? chosen;
	let rank = save?.rank ?? 0;
	/** Ore and goods in the ports' store, and goods shipped since the founding. */
	let ore = save?.ore ?? 0;
	let goods = save?.goods ?? 0;
	let shipped = save?.shipped ?? 0;
	let residents = 0;
	let jobs = 0;
	let tool: BuildId | PlatformId | SeabedId | "clear" | "upgrade" | null = null;
	/** What has been built on the seabed. */
	const sunk: { kind: SeabedId; x: number; z: number; deck: number; held: number }[] = (save?.seabed ?? []).map(([kind, x, z, deck], n) => ({ kind, x, z, deck, held: save?.oil?.[n] ?? 0 }));
	for (const b of sunk) seabed.place(b.kind, b.x, b.z);
	const sunken = (kind: string) => sunk.filter((b) => (b.kind as string) === kind);
	/** Reefs: habitats and coral nurseries both shelter fish, unless mining or a rig has spoiled them. */
	const reefs = () => (areas(), bed.reefs);
	/** Stock waiting where it was made: a pen's catch in credits before tax, a mine's heap in ore. */
	const stock = new Map<number, number>(save?.stock ?? []);
	const flagged = new Set<number>();
	/** Food kept from fishing by hand, and when the net was last cast. */
	let larder = save?.larder ?? 0;
	let lastCast = -100;
	/** The story so far. `telling` is the beat on the card; `dueSince` when each became due this session; `snoozed` when one may come again. */
	const story = { seen: new Set<string>(save?.story?.seen ?? []), choices: { ...(save?.story?.choices ?? {}) } as Choices };
	let telling: Beat | null = null;
	const dueSince = new Map<string, number>();
	const snoozed = new Map<string, number>();
	let nextBeat = 0;
	let lastTold = 0;
	/** What every deck gets from where it stands, worked out again whenever the town changes. */
	let areasStale = true;
	let areaMap = new Map<number, Area>();
	let nodeList: Node[] = [];
	const bed = { reefs: 0, kelp: 0, fouled: 0 };
	let areaMarks = 0;
	let hovered = -1;
	const droneAt = new Map<number, number>();
	/** Whether a build belongs to this climate: one marked `only` for another cannot go up here. */
	const allowed = (kind: object) => {
		const only = "only" in kind ? (kind.only as string | undefined) : undefined;
		return !only || only === climate.id;
	};
	const sunkCost = (kind: SeabedId) => (mode.creative ? 0 : Math.round((SEABED.find((k) => k.id === kind)?.cost ?? 0) * mode.prices));
	let time = 0;
	let dirty = true;
	let lastSave = 0;
	let lastRipe = -10;
	let lastShift = 0;
	let size = { width: 1, height: 1 };
	/** Platforms on order: each pontoon the yard is building or has ready, and when it was ordered. */
	const orders = new Map<number, { since: number; kind: PlatformId; paid: number; urgent: boolean }>();
	let markers = 0;
	let weather: Weather = QUERY.get("weather") === "storm" ? "Storm" : "Clear";
	let weatherUntil = 50;
	let calm = map.calm;
	/** The player's own hand on the sea: wave height against the climate's, and a weather they've asked for. */
	let waves = 1;
	let forced: Weather | null = null;
	/** What hangs over the town, each until a time; the visitor waiting for an answer; and when the next things come. */
	const hanging: (Effect & { until: number })[] = [];
	let asking: Incident | null = null;
	// `?events=1` brings the first visitor and the first disaster on at once, for testing.
	let nextIncident = QUERY.get("events") ? 6 : 90;
	let nextDisaster = QUERY.get("events") ? 25 : 200;
	let surge = 0;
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
	};
	const tugs: Tug[] = [];
	/** Colonist: living in the town. The player is a figure on the decks, the first tug is theirs to drive, and people come because they are asked. The style can be changed in play. */
	let colonist = play === "colonist";
	const me = {
		x: 0,
		z: 0,
		aboard: -1,
		towing: -1,
		moving: 0,
		mesh: null as THREE.Mesh | null,
		/** The wheel and throttle, or the legs: right and ahead, each −1 to 1. A test can hold them. */
		ix: 0,
		iy: 0,
		held: null as { ix: number; iy: number } | null,
		/** The platform on the line, and the berth it would take. */
		tow: { x: 0, z: 0, vx: 0, vz: 0 } as Towed,
		aim: "",
		bumped: 0,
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
	let nextCall = 35;
	/** A friend's call is on the card: nothing else may take it. */
	let calling = false;
	const guests: { mesh: THREE.Mesh; until: number }[] = [];
	const addTug = () => {
		tugs.push({ x: 0, z: 0, heading: 0, speed: 0, turn: 0, kx: 0, kz: 0, placed: false, job: -1, sent: false, boat: createBoat(scene, "tug"), line: line(), way: null, called: null });
	};
	for (let n = 0; n < (save?.tugs ?? 1); n++) addTug();

	const spec = specOf;
	const rule = () => GOVERNMENTS.find((g) => g.id === government) ?? (GOVERNMENTS[0] as (typeof GOVERNMENTS)[number]);
	const passed = () => LAWS.filter((law) => laws.has(law.id));
	const price = (b: BuildSpec) => Math.round(b.cost * mode.prices * rule().prices);
	const count = (id: Use) => [...uses.values()].filter((u) => u === id).length;
	/** Factories build platforms cheaper and faster. */
	const works = () => Math.min(5, weight("factory"));
	const platformCost = (kind: PlatformId) => (mode.creative ? 0 : Math.round((PLATFORMS.find((k) => k.id === kind)?.cost ?? 0) * mode.prices * rule().prices * (1 - 0.1 * works())));
	/** A jammed harbour slows the yard as it slows the ports. */
	const buildTime = () => (BUILD_TIME / (1 + 0.5 * works())) * harbour().jam;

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
		const a = uses.get(i) ?? "bare";
		for (const j of raft.around(i)) {
			const b = uses.get(j) ?? "bare";
			const built = (use: Use) => use !== "bare" && use !== "grass" && use !== "street";
			// A street is a causeway: road to the next street, a path onto anything else it touches.
			void built;
			const kind = a === "grass" && b === "grass" ? "lawn" : a === "street" && b === "street" ? "road" : a === "street" || b === "street" ? "path" : null;
			models.link(`${Math.min(i, j)}-${Math.max(i, j)}`, kind, raft.spot(i), raft.spot(j));
		}
		// The deck and each of its neighbours are dressed for what now lies across their edges: rails to water, plates to decks, gates to streets.
		for (const k of [i, ...raft.around(i)]) dressUp(k);
	};
	const dressUp = (k: number) => {
		if (raft.state(k) !== "moored") return;
		const sides = raft.beside(k).map((j) => {
			const use = j < 0 ? null : (uses.get(j) ?? "bare");
			return use === null ? "water" : use === "street" ? "street" : use === "grass" ? "park" : "deck";
		});
		models.dress(k, raft.spot(k), uses.get(k) ?? "bare", sides);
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
		areaMap = areasOf(nodeList, sunk);
		// The seabed: reefs and kelp that mining or a rig has spoiled count for nothing, or for half.
		bed.reefs = bed.kelp = bed.fouled = 0;
		for (const b of sunk) {
			const foul = spoiled(b, nodeList, sunk);
			if (foul) bed.fouled++;
			if ((b.kind === "habitat" || b.kind === "coral") && !foul) bed.reefs++;
			if (b.kind === "kelp") bed.kelp += (0.5 + fishAt(b.x, b.z)) * (foul ? 0.5 : 1);
		}
		return areaMap;
	};
	/** The harbour: berths at ports and at docks still on open water, against the traffic. */
	const harbour = () => {
		const around = areas();
		let [ports, docks, shut] = [0, 0, 0];
		for (const n of nodeList) {
			if (n.use === "port") ports += worthOf(n.level);
			if (n.use === "dock") around.get(n.i)?.open ? docks++ : shut++;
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
		while (tugs.length < weight("port")) addTug();
		for (const i of raft.list()) {
			if (raft.state(i) !== "moored") continue;
			const use = uses.get(i) ?? "bare";
			if (use === "house") residents += holds(i);
			jobs += (spec(use)?.jobs ?? 0) * level(i);
		}
		// A colonist's town holds only who has come: the houses are room, not people.
		if (colonist) {
			settlers = Math.max(1, Math.min(settlers, Math.max(1, residents)));
			residents = Math.min(residents, settlers);
		}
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
			kelp: bed.kelp,
			rigs: sunken("rig").length,
			rigOre: sunken("rig").reduce((sum, b) => sum + 0.5 + oreAt(b.x, b.z), 0),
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
	const pickAt = (x: number, y: number) => {
		const i = raft.pick(x, y, size.width, size.height);
		if (i >= 0) return i;
		sight.setFromCamera(new THREE.Vector2((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), scene.camera);
		const { origin, direction } = sight.ray;
		if (direction.y >= -0.01) return -1;
		const t = (FREEBOARD - origin.y) / direction.y;
		const deck = raft.nearestDeck(origin.x + direction.x * t, origin.z + direction.z * t);
		return deck.d < 0.98 ? deck.i : -1;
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
		grow.setX(i, -1);
		grow.needsUpdate = true;
		uses.set(i, use);
		if (use === "bare" || to === 1) levels.delete(i);
		else levels.set(i, to);
		raft.setKind(i, use === "farm" || use === "grass" ? KIND.garden : use === "comms" ? KIND.hatch : KIND.plain);
		structures.deck(
			i,
			use === "fish" ? DECK.pool : use === "mine" ? DECK.ore : use === "port" ? DECK.quay : use === "drones" ? DECK.pad : DECK.lab,
		);
		// The lab's own block never shows: every house is one of the game's.
		raft.showBuilding(i, false);
		// A street rides on a small float of its own; a dock is all pier, with no float drawn under it.
		raft.setGirth(i, use === "street" ? 0.42 : use === "dock" ? 0 : 0.955);
		if (use !== "bare") models.put(i, raft.spot(i), use, to, time, instant);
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

	const sadHomes = () => [...homes.values()].filter((home) => moodOf(home.mood) === "sad").length;
	/** What rank `n` takes, each met or not. */
	const goalsFor = (n: number) => {
		const r = RANKS[n];
		if (!r) return null;
		const sad = sadHomes();
		const berths = harbour();
		return {
			label: r.label,
			chapter: n >= 1 ? `Chapter ${n} · ${CHAPTERS[n - 1]?.title ?? ""}` : "",
			items: [
				{ label: `Residents ${residents} / ${r.at}`, done: residents >= r.at },
				...r.needs.map((need) => needLine(need, flow, (use) => weight(use) > 0, sad, berths, recognition(story.choices))),
				...(r.goods ? [{ label: `Goods shipped ${Math.floor(shipped)} / ${r.goods}`, done: shipped >= r.goods }] : []),
			],
		};
	};
	/** The town is promoted when it meets everything the next rank takes; the last rank is the goal. */
	const settle = () => {
		flow = flowOf(townNow());
		const before = rank;
		for (let next = goalsFor(rank + 1); next?.items.every((item) => item.done); next = goalsFor(rank + 1)) rank++;
		if (rank === before) return;
		const top = rank === RANKS.length - 1;
		if (top && !won) {
			won = true;
			audio.win();
			ui.banner(WON);
			ui.won(day, wonEnding(story.choices, day));
		} else {
			audio.rise();
			ui.banner(RANKS[rank]?.label ?? "");
			// A new rank opens a chapter: its name and what it asks.
			const chapter = CHAPTERS[rank];
			if (chapter?.goal) ui.news(`Chapter ${rank + 1} · ${chapter.title} · ${chapter.goal}`, "good");
		}
		dirty = true;
	};

	const raft = createRaft(scene, {
		calm: () => calm,
		gardens: 0,
		origin: site,
		restore: save?.berths,
		onDock: (i) => {
			audio.dock();
			if (raft.hasBuilding(i)) setTimeout(() => audio.rise(), 380);
		},
		onMoored: (i) => {
			for (const tug of tugs) if (tug.job === i) tug.job = -1;
			const kind = orders.get(i)?.kind ?? "flotation";
			orders.delete(i);
			const before = residents;
			fit(i, kind === "flotation" ? "bare" : kind);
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
			settle();
		},
	});
	const follow = createFollow(scene.camera, raft.bounds());

	// A new base is its home quay and one bare deck.
	const OPENING: Use[] = ["port", "bare"];
	const savedUses = new Map(save?.uses ?? []);
	const savedCrops = new Map(save?.crops ?? []);
	raft.list().forEach((i, n) => fit(i, savedUses.get(i) ?? OPENING[n] ?? "bare", true, savedCrops.get(i) ?? 0.7, level(i)));
	const quay = raft.list()[0] ?? -1;
	census();
	for (const i of [...stock.keys()]) {
		if (holdOf(i) > 0) flag(i);
		else stock.delete(i);
	}
	flow = flowOf(townNow());
	// Workplaces nobody runs yet go to the first household.
	const firstHome = homes.keys().next().value;
	if (firstHome !== undefined) for (const [i, use] of uses) if (spec(use)?.jobs && !owners.has(i)) owners.set(i, firstHome);

	/** Communications lift what the town takes; so, a little, does each patch of grass. */
	const bonus = () => {
		const comms = weight("comms");
		const policy = hanging.reduce((m, e) => m * (e.income ?? 1), passed().reduce((m, law) => m * law.income, rule().income));
		return policy * (1 + (comms ? 0.25 + 0.1 * (comms - 1) : 0) + Math.min(0.4, 0.02 * greenery()));
	};

	const earn = (amount: number, i: number) => {
		if (amount <= 0) return;
		credits += amount;
		const p = at(i);
		ui.float(`+${amount}`, p.x, p.y - 6, "good");
		ui.bump("credits");
	};

	const spend = (cost: number, x: number, y: number) => {
		if (!cost || mode.creative) return true;
		if (credits < cost) {
			audio.deny();
			ui.float(`${cost}`, x, y, "bad");
			ui.bump("credits");
			return false;
		}
		credits -= cost;
		ui.float(`−${cost}`, x, y);
		ui.bump("credits");
		return true;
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
	type Rig = (typeof sunk)[number];
	const oilPay = (rig: Rig) => (mode.creative ? 0 : Math.floor(rig.held * lift() * mineTax));
	/** Empties a rig's tank: paid for at the mining tax. */
	const pump = (rig: Rig, x: number, y: number, byDrone = false) => {
		const whole = oilPay(rig);
		if (whole < 1) return false;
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
	const uncollected = () => [...stock].filter(([i, have]) => holdOf(i) > 0 && have >= FLAG_AT * holdOf(i)).length + sunk.filter((b) => b.kind === "rig" && b.held >= FLAG_AT * RIG_HOLD).length + [...crops.values()].filter((crop) => crop.growth >= 1).length;
	/** Each drone pad makes one pickup at a time from what is in its reach: a ripe farm first, then whatever is fullest. */
	const fly = (now: number) => {
		for (const [pad, use] of uses) {
			if (use !== "drones" || raft.state(pad) !== "moored") continue;
			if (now - (droneAt.get(pad) ?? 0) < DRONE_EVERY / level(pad)) continue;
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
			for (const rig of sunk) {
				const full = rig.held / RIG_HOLD;
				if (rig.kind !== "rig" || full < DRONE_AT || full <= best || !within(rig, reach + 2) || oilPay(rig) < 1) continue;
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
		const rich = fishAt(x, z);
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
		const rig = sunk.find((b) => b.kind === "rig" && Math.hypot(b.x - point.x, b.z - point.z) < RIG_TAP);
		if (rig && pump(rig, x, y)) return;
		const off = raft.nearestDeck(point.x, point.z).d;
		// On a deck after all (the home quay answers to no pick), or far out at sea: nothing.
		if (off < 0.98 || off > CAST_REACH * 2) return;
		if (off > CAST_REACH) return ui.say(`Too far out: within ${CAST_REACH} m of a deck`, x, y);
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
		if (!tool || isPlatform(tool) || isSeabed(tool) || tool === "clear" || tool === "upgrade") return;
		const before = areas();
		for (const node of nodeList) {
			if (node.use !== "bare") continue;
			const view = previewOf(tool, node.i, nodeList, sunk, before);
			if (Math.abs(view.score) >= 1) structures.raise(AREA - areaMarks++, node, view.score > 0 ? SPOT_GOOD : SPOT_BAD, time, true);
			if (node.i !== over) continue;
			const told = new Set<number>();
			for (const other of view.others) {
				if (told.has(other.i)) continue;
				told.add(other.i);
				const at = nodeList.find((m) => m.i === other.i);
				if (at) structures.raise(AREA - areaMarks++, at, other.good ? OVER_GOOD : OVER_BAD, time, true);
			}
		}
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
			if (deck.use === "mine") pile(decks[n] ?? -1, flow.dug[n] ?? 0);
		});
		for (const b of sunk) if (b.kind === "rig") b.held = Math.min(RIG_HOLD, b.held + (0.5 + oreAt(b.x, b.z)) * RIG_PAY);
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
			if (deck?.use === "fish") pile(row.i, creditsOf(deck, town, flow));
			else pay(row.i, row.due, row.i);
		});
		// The ports are paid for the goods and ore they ship and the food nobody ate; kelp comes up from below. Oil waits at the rig.
		const oil = town.rigOre * RIG_PAY * mineTax * ((bonus() * mode.wages) / 100);
		pay(-1, due.trade.tax + due.trade.fishTax + due.trade.mineTax - oil, quay);
		if (paid) audio.coin();
		const upkeep = passed().reduce((sum, law) => sum + law.upkeep, 0);
		if (upkeep) credits = Math.max(0, credits - upkeep);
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
		return b > 10 ? -((b - 10) / 100) * 1.5 * rule().sting : ((10 - b) / 100) * 1.0;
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
			Rules: rule().mood + passed().reduce((sum, law) => sum + law.mood, 0),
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
		return Math.min(1, Math.max(0, 0.66 + mode.mood + (hash(house, 5) - 0.5) * 0.14 + total + (mine.beside - felt.beside) + (mine.dark - felt.dark)));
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
		audio.castOff();
		census();
		ui.bump("residents");
		dirty = true;
		if (homes.size === 0 && !mode.creative) {
			lost = true;
			audio.lose();
			clearSave();
			const worst = Object.entries(pressures()).sort((a, b) => a[1] - b[1])[0]?.[0] ?? "";
			ui.lost(day, lostEnding(story.choices, day, RANKS[rank]?.label ?? "", worst, blockaded()));
		}
	};

	const blockaded = () => hanging.some((e) => e.label === "Blockade");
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
		if (!isPlatform(tool) && me.towing < 0) return;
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
		for (let n = 0; n < 24; n++) {
			const a = from + (0.9 * n) / Math.max(1, (b.radius + 2.4) / 2.4);
			const at = { x: b.x + (b.radius + 2.4) * Math.cos(a), z: b.z + (b.radius + 2.4) * Math.sin(a) };
			if (!lying.some((tow) => Math.hypot(tow.x - at.x, tow.z - at.z) < 2.6)) return at;
		}
		return { x: b.x + (b.radius + 2.4) * Math.cos(from), z: b.z + (b.radius + 2.4) * Math.sin(from) };
	};
	/** Gives each finished platform nobody is on to an idle tug: one moved to the front first, then whichever tug and platform are nearest, a long wait counting for a little. */
	const dispatch = () => {
		const idle = tugs.filter((tug, n) => tug.placed && tug.job < 0 && !(colonist && n === 0));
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
			audio.horn();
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
	const wakes = new Map<number, { x: number; z: number; heading: number; speed: number }>();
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
			const mine = colonist && n === 0;
			if (mine) {
				tug.job = -1;
				if (me.aboard === 0) return;
				if (!tug.called) {
					Object.assign(tug, raft.clearOfDecks(tug.x, tug.z));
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
					if (ready(job) && Math.hypot(p.x - tug.x, p.z - tug.z) < 2.8) raft.go(job);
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
			const pace = TUG_SPEED * (straight ? 1 : Math.min(1, 0.25 + Math.hypot(goal.x - tug.x, goal.z - tug.z) / 1.2));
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
				const theirs = (colonist && k === 0) || (other.job >= 0 && !raft.waiting(other.job));
				apart(other, TUG_APART, theirs && !towing ? 1 : towing && !theirs ? 0 : 0.5, n);
			});
			// It goes round platforms on the water, its own included, and never through one.
			for (const tow of lying) apart(tow, tow.i === job ? 1.35 : TUG_OFF_TOW, 1, n + tow.i);
			// Whatever it is doing, a tug never sails over a deck.
			Object.assign(tug, raft.clearOfDecks(tug.x, tug.z, TUG_ROOM));
			if (Math.hypot(tug.x - fx, tug.z - fz) > 1e-4) tug.heading = Math.atan2(tug.z - fz, tug.x - fx);
			tug.speed = dt > 0 ? Math.hypot(tug.x - fx, tug.z - fz) / dt : 0;
			tug.boat.moveTo(tug.x, tug.z, dt);
			if (mine && tug.called && Math.hypot(tug.called.x - tug.x, tug.called.z - tug.z) < 0.3) tug.speed = 0;
			// The line shows once the tug has the tow.
			const p = towing ? raft.afloat(job) : null;
			tug.line.visible = p !== null;
			if (p) stretch(tug.line, tug.boat.stern(), { x: p.x, y: FREEBOARD + 0.05, z: p.z });
		});
		// Every tug under way lays a wake: its speed and heading are read from how it has just moved.
		tugs.forEach((tug, n) => {
			const was = wakes.get(n) ?? { x: tug.x, z: tug.z, heading: 0, speed: 0 };
			const [dx, dz] = [tug.x - was.x, tug.z - was.z];
			const moved = Math.hypot(dx, dz);
			const speed = dt > 0 ? was.speed + (Math.min(moved / dt, 6) - was.speed) * Math.min(1, dt * 4) : 0;
			const heading = moved > 1e-4 ? Math.atan2(dz, dx) : was.heading;
			wakes.set(n, { x: tug.x, z: tug.z, heading, speed });
			if (n < 6) scene.wake(n, tug.x, tug.z, heading, speed);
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
	const priceOf = (choice: Choice) => Math.max(choice.cost ?? 0, Math.round(credits * (choice.share ?? 0)));

	const answer = (n: number) => {
		const incident = asking;
		const choice = incident?.choices[n];
		if (!incident || !choice) return;
		const cost = mode.creative ? 0 : priceOf(choice);
		if (cost > credits) return audio.deny();
		credits -= cost;
		asking = null;
		ui.incident(null);
		// A trade's answer works by its numbers; showing people round works if they are happy; anything else just happens.
		const worked = choice.needs ? Math.random() < odds(skilled(choice.needs) + (choice.help?.(story.choices) ?? 0)) : choice.ifHappy ? happy() : true;
		if (worked) {
			audio.choose();
			hang(choice.won);
			if (!choice.won) ui.news("Settled", "good");
		} else {
			audio.hungry();
			hang(choice.failed);
		}
		nextIncident = time + 100 + Math.random() * 70;
		dirty = true;
	};

	const visit = () => {
		const open = INCIDENTS.filter((incident) => residents >= incident.from && !incident.unless?.(story.choices));
		const incident = open[Math.floor(Math.random() * open.length)];
		if (!incident) {
			nextIncident = time + 30;
			return;
		}
		asking = incident;
		audio.babble(incident.who.mood);
		ui.incident(
			{
				who: incident.who,
				says: incident.says,
				choices: incident.choices.map((choice) => {
					const cost = mode.creative ? 0 : priceOf(choice);
					const have = Math.max(0, choice.needs ? skilled(choice.needs) + (choice.help?.(story.choices) ?? 0) : 0);
					return {
						label: choice.label,
						note: [choice.needs && `${have} ${choice.needs}${have === 1 ? "" : "s"} · ${Math.round(odds(have) * 100)}%`, cost > 0 && `${cost} credits`].filter(Boolean).join(" · "),
						dim: cost > credits,
					};
				}),
			},
			answer,
		);
	};

	/** What the story can see of the town. */
	const storyView = (): StoryView => ({
		rank: (areas(), rank),
		houses: homes.size,
		residents,
		fouled: bed.fouled > 0 || nodeList.some((n) => n.use === "fish" && n.around.some((j) => uses.get(j) === "mine" || uses.get(j) === "factory")),
		blockaded: blockaded(),
		choices: story.choices,
	});
	/** Answers the beat on the card: what was picked is paid for, tried, remembered, and brought to bear. */
	const answerBeat = (n: number) => {
		const beat = telling;
		const choice = beat?.choices[n];
		if (!beat || !choice) return;
		const cost = mode.creative ? 0 : (choice.cost ?? 0);
		if (cost > credits) return audio.deny();
		credits -= cost;
		telling = null;
		ui.incident(null);
		const worked = choice.needs ? Math.random() < odds(skilled(choice.needs) + (choice.help?.(story.choices) ?? 0)) : choice.ifHappy ? happy() : true;
		const kept = worked ? choice.set : choice.failSet;
		if (kept) Object.assign(story.choices, kept);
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
		// A beat that can come again does, until an answer to it is remembered.
		if (beat.again && !kept) snoozed.set(beat.id, time + beat.again);
		else story.seen.add(beat.id);
		nextBeat = time + BEAT_REST;
		nextIncident = Math.max(nextIncident, time + 45);
		dirty = true;
		areasStale = true;
		settle();
	};
	const showBeat = (beat: Beat) => {
		telling = beat;
		audio.babble(beat.mood);
		ui.incident(
			{
				who: { ...beat.who, mood: beat.mood },
				says: typeof beat.says === "string" ? beat.says : beat.says(story.choices),
				choices: beat.choices.map((choice) => {
					const cost = mode.creative ? 0 : (choice.cost ?? 0);
					const have = choice.needs ? skilled(choice.needs) + (choice.help?.(story.choices) ?? 0) : 0;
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
	/** Brings on the next beat that is due and has waited its time. */
	const tell = () => {
		if (time < nextBeat) return;
		const view = storyView();
		for (const beat of BEATS) {
			if (story.seen.has(beat.id) || time < (snoozed.get(beat.id) ?? 0)) continue;
			if (!beat.when(view)) {
				dueSince.delete(beat.id);
				continue;
			}
			const since = dueSince.get(beat.id) ?? time;
			dueSince.set(beat.id, since);
			if (time - since >= (beat.delay ?? 0)) return showBeat(beat);
		}
	};

	/** The sea's own doing: a tidal wave over the outer decks, or the fishing giving out. */
	const disaster = () => {
		nextDisaster = time + 240 + Math.random() * 200;
		const strain = weight("fish") + 2 * weight("mine") + 5 * sunken("rig").length - greenery() - 2 * reefs() - sunken("kelp").length;
		if (strain > 5 && Math.random() < 0.55) {
			audio.hungry();
			ui.banner("Ecosystem collapse");
			hang(COLLAPSE);
			return;
		}
		audio.horn();
		ui.banner("Tidal wave");
		surge = time + 16;
		// When it has passed, some of what stood on the outer decks is gone: fewer with a mast to give warning.
		const warned = weight("comms") > 0;
		window.setTimeout(() => {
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
		}, 16000 / HURRY);
	};

	const forecast = () => {
		const r = Math.random();
		weather = forced ?? (r < map.storms ? "Storm" : r < map.storms + 0.3 ? "Windy" : "Clear");
		weatherUntil = time + (weather === "Storm" ? 25 + Math.random() * 25 : 40 + Math.random() * 50);
		audio.setRain(weather === "Storm" ? 1 : weather === "Windy" ? 0.12 : 0);
	};
	const under = (look: Look): Look => {
		const [rough, dim] = weather === "Storm" ? [2, 0.55] : weather === "Windy" ? [1.35, 0.9] : [1, 1];
		const shade = (c: readonly [number, number, number], by: number) => [c[0] * by, c[1] * by, c[2] * by] as const;
		calm = map.calm * rough * waves * (time < surge ? 3.4 : 1);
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

	const upgradeCost = (i: number) => Math.round((spec(uses.get(i) ?? "bare")?.cost ?? 0) * (level(i) === 1 ? 1.5 : 3) * mode.prices * rule().prices);
	/** Who lives at a house, for their card. */
	const person = (house: number, mood: Mood) => {
		const trade = [...owners].find(([, owner]) => owner === house)?.[0];
		return { id: house, mood, label: grumble(mood, house), name: nameOf(house), job: (trade !== undefined && TRADES[uses.get(trade) ?? ""]) || callingOf(house) };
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
		if (tool === "clear") return use === "bare" || use === "street" || use === "dock" || i === quay ? null : { label: `Clear ${spec(use)?.label ?? ""}`, lines: ["Removes the build: the deck stays", "Nothing is refunded"] };
		if (tool === "upgrade") {
			const b = spec(use);
			if (!b || use === "street" || use === "dock") return null;
			if (level(i) >= MAX_LEVEL) return { label: `${b.label} · Top level`, dim: true, lines: statLines(use, level(i), books(), live) };
			return {
				label: mode.creative ? `Upgrade ${b.label}` : `Upgrade ${b.label} · ${upgradeCost(i)}`,
				dim: !mode.creative && credits < upgradeCost(i),
				lines: [`At level ${level(i) + 1}:`, ...statLines(use, level(i) + 1, books())],
			};
		}
		if (use === "bare") {
			const b = tool && !isPlatform(tool) && !isSeabed(tool) ? spec(tool) : null;
			if (!b) return { label: "Bare deck", dim: true, lines: ["Pick a build from the Supplier, then tap here"] };
			// What this very spot would do to it, and it to the decks beside.
			const view = previewOf(b.id, i, nodeList, sunk, areas());
			const here = [...view.self.map((note) => note.text), ...view.others.map((other) => other.text)];
			return { label: mode.creative ? b.label : `${b.label} · ${price(b)}`, dim: !mode.creative && credits < price(b), lines: [...(here.length ? ["On this deck:", ...here, "In general:"] : []), ...statLines(b.id, 1, books())] };
		}
		const lines = statLines(use, level(i), books(), live, next);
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

	const persist = () => {
		if (lost) return;
		const moored = (i: number) => raft.state(i) === "moored";
		const data: Save = {
			map: map.id,
			place,
			mode: mode.id,
			compact,
			credits,
			day,
			cycle,
			won,
			tax,
			fishTax,
			mineTax,
			site,
			play: colonist ? "colonist" : "mayor",
			government,
			laws: [...laws],
			berths: raft.berths().filter(([i]) => moored(i)),
			uses: [...uses].filter(([i]) => moored(i)),
			crops: [...crops].map(([i, crop]) => [i, Math.round(crop.growth * 100) / 100]),
			homes: [...homes].map(([i, home]) => [i, Math.round(home.mood * 100) / 100, Math.round(home.sad)]),
			owners: [...owners],
			seabed: sunk.map((b) => [b.kind, b.x, b.z, b.deck]),
			settlers,
			ore: Math.round(ore * 10) / 10,
			goods: Math.round(goods * 10) / 10,
			shipped: Math.round(shipped * 10) / 10,
			rank,
			levels: [...levels],
			tugs: tugs.length,
			orders: [...orders].flatMap(([i, order]): [number, number, PlatformId, number][] => {
				const at = raft.state(i) === "towed" ? raft.berthOf(i) : null;
				return at ? [[Math.round(at.x * 100) / 100, Math.round(at.z * 100) / 100, order.kind, order.paid]] : [];
			}),
			unrest: [Math.round(churn * 100) / 100, Math.round(rested)],
			stock: [...stock].filter(([i, have]) => moored(i) && have > 0).map(([i, have]) => [i, Math.round(have * 10) / 10]),
			oil: sunk.map((b) => Math.round(b.held)),
			larder: Math.round(larder * 10) / 10,
			story: { seen: [...story.seen], choices: { ...story.choices } },
		};
		try {
			localStorage.setItem(SAVE_KEY, JSON.stringify(data));
		} catch {}
	};

	/** Puts the colonist on the home quay, looking at their town from close by. */
	const embark = () => {
		const home = raft.spot(quay);
		Object.assign(me, { x: home.x + 0.45, z: home.z + 0.45, aboard: -1, towing: -1, ix: 0, iy: 0 });
		me.mesh ??= models.figure();
	};
	if (colonist) embark();
	// Platforms that were on order when the game was saved are back on the water by the quay, built and waiting.
	for (const [x, z, kind, paid] of save?.orders ?? []) {
		const slot = raft.openBerths().find((open) => Math.hypot(open.x - x, open.z - z) < 0.2);
		const i = slot ? raft.launch(yardSpot()) : -1;
		if (slot && i >= 0 && raft.moorAt(i, slot.q, slot.r)) orders.set(i, { since: -1e6, kind, paid, urgent: false });
	}
	if (orders.size) mark();
	/** Shows where the platform on the line would go if let go now: a post in that berth and a line to it. */
	const aim = () => {
		const target = me.towing >= 0 ? raft.dropTarget(me.towing) : null;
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
		me.ix = Math.max(-1, Math.min(1, ix));
		me.iy = Math.max(-1, Math.min(1, iy));
	};
	/** Lets go of whatever is on the colonist's line: it lies where it is until a tug takes it up. */
	const unhook = () => {
		if (me.towing < 0) return;
		me.towing = -1;
		mark();
		aim();
	};
	/** E boards the tug, whistles for it or steps off; Space takes a waiting platform in tow or lets it go by a berth. */
	const act = (what: "use" | "hook" | "fish") => {
		if (!colonist || lost) return;
		const tug = tugs[me.aboard];
		if (what === "fish") {
			const spot = tug ? null : fishingSpot();
			if (!spot) {
				audio.deny();
				return ui.news("Fish from a dock or the quay", "bad");
			}
			if (netOut() > 0) return audio.deny();
			return cast(spot.x, spot.z, size.width / 2, size.height * 0.6);
		}
		if (what === "use") {
			if (tug) {
				const deck = raft.nearestDeck(tug.x, tug.z);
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
					own.called = raft.clearOfDecks(me.x, me.z, TUG_ROOM + 0.05);
					own.way = null;
					audio.horn();
					return ui.news("Tug coming", "good");
				}
				me.aboard = 0;
				// It casts off from open water, never from on top of a deck.
				Object.assign(own, raft.clearOfDecks(own.x, own.z, TUG_ROOM + 0.05), { speed: 0, turn: 0, kx: 0, kz: 0, called: null });
				follow.face(own.heading);
				audio.horn();
			}
			return;
		}
		if (!tug) return;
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
			audio.tow();
		} else if (raft.drop(me.towing)) {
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
		const room = [...uses].reduce((sum, [i, use]) => sum + (use === "house" && raft.state(i) === "moored" ? holds(i) : 0), 0);
		// Nobody ashore hears from the town until it has a mast to call from.
		if (asking || telling || calling || room <= settlers || weight("comms") === 0) return;
		const id = 8000 + Math.floor(Math.random() * 900);
		const who = { id, name: nameOf(id), job: callingOf(id), mood: "happy" as Mood };
		audio.babble("happy");
		calling = true;
		ui.incident({ who, says: "I hear you've moved out to sea. Can I come and look?", choices: [{ label: "Come over", note: "", dim: false }, { label: "Not now", note: "", dim: false }] }, (n) => {
			calling = false;
			ui.incident(null);
			if (n !== 0) return;
			audio.choose();
			// They come in by boat, look round for a while, and make up their mind.
			const visitor = models.figure([0.3 + 0.6 * hash(id, 1), 0.3 + 0.5 * hash(id, 2), 0.4 + 0.5 * hash(id, 3)]);
			const quayAt = raft.spot(quay);
			visitor.position.set(quayAt.x - 0.2, FREEBOARD, quayAt.z + 0.5);
			guests.push({ mesh: visitor, until: time + 25 });
			ui.news(`${who.name} is visiting`, "good");
			window.setTimeout(() => {
				const liked = happy() || [...homes.values()].every((home) => moodOf(home.mood) !== "sad");
				if (liked && !lost) {
					settlers += 1;
					census();
					ui.news(`${who.name} is staying`, "good");
					audio.rise();
					settle();
					window.setTimeout(() => {
						if (lost) return;
						settlers += 2 + Math.floor(Math.random() * 3);
						census();
						ui.news(`${who.name}'s family has come`, "good");
						audio.rise();
						settle();
					}, 40000 / HURRY);
				} else {
					ui.news(`${who.name} went home`, "bad");
					audio.hungry();
				}
			}, 25000 / HURRY);
		});
	};
	/** Each frame of a colonist's life: where they stand or how the tug answers the wheel, what is on the line, what they can do. */
	const live = (dt: number) => {
		const tug = tugs[me.aboard];
		const [ix, iy] = me.held ? [me.held.ix, me.held.iy] : [me.ix, me.iy];
		if (me.towing >= 0 && raft.state(me.towing) !== "towed") unhook();
		if (tug) {
			const before = tug.heading;
			steer(tug, iy, ix, me.towing >= 0, dt);
			const decks = raft.decks();
			// Decks, platforms lying on the water and the other tugs are all bumped off, not passed through.
			const hit = Math.max(
				fend(tug, decks, TUG_ROOM),
				fend(
					tug,
					raft.tows().filter((tow) => tow.i !== me.towing),
					1.55,
				),
				fend(
					tug,
					tugs.filter((other) => other !== tug && other.placed),
					1.3,
				),
			);
			// A bump can leave it pinned between two decks: there it is eased back out onto the water.
			if (raft.nearestDeck(tug.x, tug.z).d < TUG_ROOM - 0.35) Object.assign(tug, raft.clearOfDecks(tug.x, tug.z, TUG_ROOM));
			if (hit > 0.7 && time - me.bumped > 0.5) {
				me.bumped = time;
				audio.dock();
			}
			// The view turns with the boat; a drag still looks about from the wheelhouse.
			follow.swing(tug.heading - before);
			if (me.towing >= 0) {
				trail(me.tow, tug, decks, dt);
				raft.haul(me.towing, me.tow.x, me.tow.z);
			}
			tug.boat.moveTo(tug.x, tug.z);
			tug.boat.face(-tug.heading);
			tug.line.visible = me.towing >= 0;
			if (me.towing >= 0) stretch(tug.line, tug.boat.stern(), { x: me.tow.x, y: FREEBOARD + 0.05, z: me.tow.z });
		} else {
			// On foot: only where there is deck underfoot, sliding along an edge rather than stopping dead.
			const n = Math.hypot(ix, iy);
			if (n > 0.05) {
				const yaw = follow.yaw();
				const [dx, dz] = [(-Math.cos(yaw) * iy + Math.sin(yaw) * ix) / n, (-Math.sin(yaw) * iy - Math.cos(yaw) * ix) / n];
				me.moving = time;
				// Walking pace sideways and backwards; ahead, as fast as the stick or Shift asks.
				const pace = 0.8 * Math.min(1, Math.max(Math.min(Math.abs(iy), iy < 0 ? CRUISE : 1), Math.abs(ix) * CRUISE)) * dt;
				const ok = (x: number, z: number) => raft.nearestDeck(x, z).d < 1.02;
				if (ok(me.x + dx * pace, me.z + dz * pace)) Object.assign(me, { x: me.x + dx * pace, z: me.z + dz * pace });
				else if (ok(me.x + dx * pace, me.z)) me.x += dx * pace;
				else if (ok(me.x, me.z + dz * pace)) me.z += dz * pace;
				if (me.mesh) me.mesh.rotation.y = Math.atan2(dx, dz);
			}
			// A deck that has gone from under them: back onto the nearest.
			const under = raft.nearestDeck(me.x, me.z);
			if (under.i >= 0 && under.d > 1.05) Object.assign(me, { x: under.x + ((me.x - under.x) / under.d) * 0.9, z: under.z + ((me.z - under.z) / under.d) * 0.9 });
		}
		if (me.mesh) {
			// Seen through their own eyes, the colonist never sees themself.
			me.mesh.visible = false;
			const stride = time - me.moving < 0.15 ? Math.abs(Math.sin(time * 11)) * 0.008 : 0;
			me.mesh.position.set(me.x, FREEBOARD + stride, me.z);
		}
		const target = aim();
		if (!lost && time > nextCall) ring();
		const own = tugs[0];
		if (!tug) {
			const near = own ? Math.hypot(own.x - me.x, own.z - me.z) <= BOARD_REACH : false;
			const casting = fishingSpot() !== null;
			ui.prompt([
				...(casting ? [netOut() > 0 ? { label: `Net is out · ${Math.ceil(netOut())} s` } : { key: "F", label: "Fish", act: "fish" as const }] : []),
				near ? { key: "E", label: "Board the tug", act: "use" } : own?.called ? { key: "E", label: "Whistle again", act: "use" } : { key: "E", label: "Call the tug", act: "use" },
				{ key: "W A S D", label: "Walk" },
				{ key: "Drag", label: "Look" },
			]);
			return;
		}
		const hauled = me.towing >= 0;
		const lying = hauled ? -1 : raft.waitingNear(tug.x, tug.z, HOOK_REACH);
		const ashore = raft.nearestDeck(tug.x, tug.z).d <= STEP_REACH;
		ui.prompt([
			...(hauled
				? [target ? { key: "Space", label: target.own ? "Moor in its berth" : "Moor in this berth", act: "hook" as const } : { label: "No berth in reach" }]
				: lying >= 0
					? [ready(lying) ? { key: "Space", label: "Take in tow", act: "hook" as const } : { label: `Yard needs ${Math.ceil(leftToBuild(lying))} s more` }]
					: []),
			...(ashore ? [{ key: "E", label: hauled ? "Step off, leave the tow" : "Step off", act: "use" as const }] : []),
			...(!hauled && lying < 0 && !ashore ? [{ key: "W S", label: "Engine" }, { key: "A D", label: "Rudder" }, { key: "Shift", label: "Full ahead" }] : []),
		]);
		const compass = bearing(Math.cos(tug.heading), Math.sin(tug.heading));
		const order = hauled ? orders.get(me.towing) : undefined;
		ui.helm({
			knots: Math.abs(tug.speed) * 1.94,
			astern: tug.speed < -0.05,
			degrees: compass.degrees,
			point: compass.point,
			engine: iy > CRUISE + 0.05 ? "Full ahead" : iy > 0.05 ? "Ahead" : iy < -0.05 ? (tug.speed > 0.3 ? "Braking" : "Astern") : Math.abs(tug.speed) > 0.1 ? "Coasting" : "Stopped",
			tow: hauled ? (PLATFORMS.find((kind) => kind.id === order?.kind)?.label ?? "Platform") : null,
			berth: hauled ? (target ? `${fmt(target.d)} m` : "Out of reach") : null,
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
				const yours = colonist && n === 0;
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
		const sore = !mode.creative && !flurry && rested < TAX_REST && churn < TAX_UNREST_MOST ? TAX_UNREST : 0;
		const step = (key: keyof Rates, by: number) => {
			const rate = now[key] + by;
			if (rate < 0 || rate > TAX_MAX) return null;
			const at = { ...now, [key]: rate };
			const shift = taxMood(at) - mood - sore;
			return { rate, income: takings(at)[key], mood: (taxMood(at) - mood) * 100, unrest: -sore * 100, sad: sadAt(shift) };
		};
		return {
			/** Credits a shift from all three, the laws' upkeep a shift, and one hand-harvest of a level-1 farm. */
			income: made.tax + made.fishTax + made.mineTax,
			upkeep: passed().reduce((sum, law) => sum + law.upkeep, 0),
			harvest: ((HARVEST * mode.wages * tax) / 100) * bonus(),
			/** Mood points the rates cost or give now, households heading for sad, mood points lost to changes made too soon, and seconds until a change is free again. */
			mood: mood * 100,
			sad: sadAt(0),
			unrest: -TAX_UNREST * churn * 100,
			wait: sore ? Math.ceil(TAX_REST - rested) : 0,
			penalty: TAX_UNREST * 100,
			rest: TAX_REST,
			step: TAX_STEP,
			rows: RATES.map((key) => ({ key, rate: now[key], income: made[key], down: step(key, -TAX_STEP), up: step(key, TAX_STEP) })),
		};
	};

	let wasNight = lookFor(map, cycle).light.night > 0.5;
	const costs = () => Object.fromEntries(BUILDS.map((b) => [b.id, price(b)])) as Record<BuildId, number>;

	return {
		/** Advances the game; returns what to hand `scene.frame()`. */
		tick(now: number, dt: number, width: number, height: number) {
			time = now;
			size = { width, height };
			raft.tick(now, 0);
			structures.tick(now);
			models.tick(now);
			sail(dt);

			cycle += dt / DAY_SECONDS;
			if (cycle >= 1) {
				cycle -= 1;
				day++;
				audio.dawn();
				dirty = true;
			}
			if (now > weatherUntil) forecast();
			for (const guest of [...guests]) {
				if (time < guest.until) continue;
				models.drop(guest.mesh);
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
				if (churn > 0 && rested > TAX_REST) churn = Math.max(0, churn - dt / TAX_REST);
			}
			for (let n = hanging.length - 1; n >= 0; n--) if (now > (hanging[n]?.until ?? 0)) hanging.splice(n, 1);
			if (!lost && !asking && !telling && !calling && now > nextIncident) visit();
			// The story is looked at once a second.
			if (!lost && !asking && !telling && !calling && now - lastTold > 1) {
				lastTold = now;
				tell();
			}
			if (!lost && rank >= 1 && now > nextDisaster) disaster();
			const look = under(lookFor(map, cycle));
			const night = look.light.night > 0.5;
			if (night && !wasNight) audio.dusk();
			wasNight = night;
			audio.setNight(look.light.night);
			audio.setSea(calm);

			if (!lost) {
				let changed = false;
				const speed = (dt / mode.grow) * map.crops * (weather === "Storm" ? 0.6 : 1);
				for (const [i, crop] of crops) {
					if (crop.growth >= 1) continue;
					crop.growth = Math.min(1, crop.growth + speed);
					grow.setX(i, crop.growth);
					changed = true;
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
					lastShift = now;
					payday();
					dirty = true;
				}
				fly(now);
				feel(dt);
			}

			flow = flowOf(townNow());
			const moods = [...homes.values()].map((home) => home.mood);
			ui.goals(goalsFor(rank + 1));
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
				tugsFree: tugs.filter((tug, n) => tug.job < 0 && !(colonist && n === 0)).length,
				effects: hanging.map((e) => e.label),
				rank: RANKS[rank]?.label ?? "",
				next: RANKS[rank + 1]?.at ?? 0,
				orders: orders.size,
				power: { made: flow.powerMade, needed: flow.powerUsed },
				food: { made: flow.foodMade, needed: flow.foodEaten },
				stock: ore + goods > 0.05 || weight("mine") + weight("factory") > 0 ? { ore, goods, store: flow.store } : null,
				harbour: harbour(),
				collect: uncollected(),
				larder,
			});
			ui.prices({ ...costs(), ...Object.fromEntries(PLATFORMS.map((kind) => [kind.id, platformCost(kind.id)])), ...Object.fromEntries(SEABED.map((kind) => [kind.id, sunkCost(kind.id)])) }, mode.creative ? null : credits);
			if (dirty && now - lastSave > 3) {
				lastSave = now;
				dirty = false;
				persist();
			}
			if (colonist) live(dt);
			if (colonist) {
				// Through the colonist's eyes: standing on a deck, or up in the tug's wheelhouse.
				const tug = tugs[me.aboard];
				const eye = tug
					? { x: tug.x + Math.cos(tug.heading) * 0.32, y: raft.heightAt(tug.x, tug.z, 1) + 0.62, z: tug.z + Math.sin(tug.heading) * 0.32 }
					: { x: me.x, y: raft.heightAt(me.x, me.z, 0) + FREEBOARD + EYE + (uses.get(raft.nearestDeck(me.x, me.z).i) === "dock" ? DOCK_DECK : 0), z: me.z };
				return { view: follow.update(raft.bounds(), dt, eye), look };
			}
			return { view: follow.update(raft.bounds(), dt), look };
		},
		/** Picks what the next tap on a bare deck builds; "clear" strips a deck; null puts the tools away. */
		setTool(next: BuildId | PlatformId | SeabedId | "clear" | "upgrade" | null) {
			tool = next;
			mark();
			showAreas();
		},
		tap(x: number, y: number) {
			if (lost) return;
			dirty = true;
			// Building on the seabed: a foundation goes under a deck, anything else where the tap lands on the bottom.
			if (isSeabed(tool)) {
				const kind = tool;
				if (!allowed(SEABED.find((k) => k.id === kind) ?? {})) return ui.say("Not in this climate", x, y);
				if (kind === "foundation") {
					const deck = pickAt(x, y);
					if (deck < 0 || raft.state(deck) !== "moored" || sunk.some((b) => b.deck === deck)) return audio.deny();
					if (!spend(sunkCost(kind), x, y)) return;
					const spot = raft.spot(deck);
					sunk.push({ kind, x: spot.x, z: spot.z, deck, held: 0 });
					seabed.place(kind, spot.x, spot.z);
				} else {
					const point = seabed.pick(scene.camera, (x / size.width) * 2 - 1, 1 - (y / size.height) * 2);
					if (!point) return;
					if (sunk.some((b) => Math.hypot(b.x - point.x, b.z - point.z) < 4)) return ui.say("Too close", x, y);
					if (!spend(sunkCost(kind), x, y)) return;
					sunk.push({ kind, ...point, deck: -1, held: 0 });
					seabed.place(kind, point.x, point.z);
				}
				areasStale = true;
				audio.rise();
				return;
			}
			// Clearing the seabed: the nearest thing built there goes.
			if (tool === "clear" && below) {
				const point = seabed.pick(scene.camera, (x / size.width) * 2 - 1, 1 - (y / size.height) * 2);
				const n = point ? sunk.findIndex((b) => Math.hypot(b.x - point.x, b.z - point.z) < 3) : -1;
				const gone = sunk[n];
				if (!gone) return audio.deny();
				seabed.remove(gone.x, gone.z);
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
				if (!spend(platformCost(kind), x, y)) return ui.talk({ ...SUPPLIER_CARD, mood: "sad", label: "" });
				// It takes shape on the water by the quay, and waits there for a tug.
				const i = raft.launch(yardSpot());
				if (i >= 0 && raft.moorAt(i, slot.q, slot.r)) {
					orders.set(i, { since: time, kind, paid: platformCost(kind), urgent: false });
					audio.plant();
					ui.did("order");
				}
				mark();
				return;
			}
			const i = pickAt(x, y);
			if (i < 0) return tapWater(x, y);
			if (raft.state(i) !== "moored") return;
			const use = uses.get(i) ?? "bare";
			if (tool === "clear") {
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
				if (!spend(upgradeCost(i), x, y)) return ui.talk({ ...SUPPLIER_CARD, mood: "sad", label: "" });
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
				if (!spend(price(b), x, y)) return ui.talk({ ...SUPPLIER_CARD, mood: "sad", label: "" });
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
				ui.talk(person(i, mood));
				ui.did("talk");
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
				ui.talk(person(owner, mood));
			} else audio.ui();
		},
		/** For tests: where things are and what is going on. */
		debug: () => ({
			play: colonist ? "colonist" : "mayor",
			me: { x: me.x, z: me.z, aboard: me.aboard, towing: me.towing },
			tugs: tugs.map((t) => ({ x: t.x, z: t.z, job: t.job, heading: t.heading, speed: t.speed, sent: t.sent, called: t.called, offDeck: raft.nearestDeck(t.x, t.z).d })),
			/** The colonist's tug at the wheel: how it is moving, what is on the line and how far that is from the nearest deck, and the berth it would take. */
			boat: (() => {
				const tug = tugs[me.aboard];
				const target = me.towing >= 0 ? raft.dropTarget(me.towing) : null;
				return tug ? { x: tug.x, z: tug.z, heading: tug.heading, speed: tug.speed, turn: tug.turn, input: me.held ?? { ix: me.ix, iy: me.iy }, tow: me.towing >= 0 ? { ...me.tow, offDeck: raft.nearestDeck(me.tow.x, me.tow.z).d, line: Math.hypot(me.tow.x - tug.x, me.tow.z - tug.z) } : null, target } : null;
			})(),
			fleet: fleet(),
			taxes: taxes(),
			unrest: { churn, rested, flurry: flurry !== null },
			/** Every platform on the water: where it is, whether it waits for a line, and how near it is to a moored deck. */
			tows: raft.tows().map((tow) => ({ ...tow, offDeck: raft.nearestDeck(tow.x, tow.z).d })), settlers, residents, credits, sunk: sunk.map((b) => b.kind), orders: [...orders.keys()].map((i) => ({ i, ...raft.afloat(i), state: raft.state(i) })), berths: raft.openBerths().map((b) => ({ x: b.x, z: b.z })), nextCall, time, rank: RANKS[rank]?.label, goals: goalsFor(rank + 1), flow, ore, goods, shipped, pressures: pressures(),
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
			/** The story: chapter, beats told, what was chosen, and the beat on the card. */
			story: { chapter: rank + 1, title: CHAPTERS[rank]?.title, seen: [...story.seen], choices: { ...story.choices }, telling: telling?.id ?? null, asking: asking?.id ?? null, remembered: remembered(story.choices), view: storyView() },
		}),
		/** For tests: run a shift now; cast a net off the quay; collect from a deck (or everything); bring a story beat on; answer the card that is up. */
		testShift() {
			payday();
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
			const beat = id ? BEATS.find((b) => b.id === id) : BEATS.find((b) => !story.seen.has(b.id) && b.when(storyView()));
			if (!beat || asking || telling) return null;
			showBeat(beat);
			return beat.id;
		},
		testAnswer(n = 0) {
			if (telling) answerBeat(n);
			else if (asking) answer(n);
			else return false;
			return true;
		},
		/** For tests: fit a given moored deck out, or strip it with "bare". */
		testBuildAt(i: number, use: Use) {
			if (raft.state(i) !== "moored") return false;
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
			if (i >= 0 && raft.moorAt(i, slot.q, slot.r)) orders.set(i, { since: time, kind, paid: platformCost(kind), urgent: false });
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
		/** For tests: bring the next friend's call on now. */
		hurryCall() {
			nextCall = 0;
		},
		/** Whether the player lives in the town: then the keys move them, not the camera. */
		get colonist() {
			return colonist;
		},
		/** Changes how the game is played, in play. To colonist: the player is put on the home quay, the first tug becomes theirs, and the town holds who it holds now. To mayor: the view goes back above, anything on their line is left lying for the fleet, and their tug rejoins it. */
		setPlay(next: "mayor" | "colonist") {
			if (lost || (next === "colonist") === colonist) return;
			const own = tugs[0];
			if (next === "colonist") {
				// Whatever the first tug was doing, it stops: a platform it had under way waits for another line.
				if (own && own.job >= 0 && raft.state(own.job) === "towed" && !raft.waiting(own.job)) raft.hold(own.job);
				if (own) Object.assign(own, { job: -1, sent: false, way: null, called: null, speed: 0, turn: 0, kx: 0, kz: 0 });
				if (own) own.line.visible = false;
				colonist = true;
				settlers = Math.max(1, residents);
				nextCall = time + 35;
				embark();
			} else {
				unhook();
				colonist = false;
				me.aboard = -1;
				if (own) Object.assign(own, { way: null, called: null, speed: 0, turn: 0, kx: 0, kz: 0 });
				if (own) own.line.visible = false;
				ui.prompt(null);
				ui.helm(null);
			}
			census();
			settle();
			mark();
			ui.bump("residents");
			dirty = true;
			persist();
		},
		walk,
		act,
		/** For tests: holds the wheel and throttle (or the legs) at a setting whatever the keys say; null lets go. */
		testDrive(ix: number | null, iy = 0) {
			me.held = ix === null ? null : { ix, iy };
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
			if (!tug || !orders.has(i) || !waiting(i) || i === me.towing || (colonist && n === 0)) return false;
			if (tug.job >= 0 && tug.job !== i && raft.state(tug.job) === "towed" && !raft.waiting(tug.job)) return false;
			for (const other of tugs) if (other.job === i) Object.assign(other, { job: -1, sent: false, way: null });
			Object.assign(tug, { job: i, sent: true, way: null });
			audio.horn();
			return true;
		},
		/** The three tax rates as the Town Hall shows them: what each brings in a shift now, and what a step either way would bring and do. */
		taxes,
		/** Whether the player is looking below: taps then land on the seabed. */
		setBelow(on: boolean) {
			below = on;
		},
		hover(x: number, y: number) {
			if (isSeabed(tool)) {
				const cost = sunkCost(tool);
				const name = SEABED.find((kind) => kind.id === tool)?.label ?? "";
				const point = seabed.pick(scene.camera, (x / size.width) * 2 - 1, 1 - (y / size.height) * 2);
				areas();
				ui.tip(cost ? `${name} · ${cost}` : name, x, y, !mode.creative && credits < cost, seabedLines(tool, point ? fishAt(point.x, point.z) : 0.5, point ? oreAt(point.x, point.z) : 0.5, books(), "here", point ? foulAt(point.x, point.z, nodeList, sunk) : ""));
				return true;
			}
			if (isPlatform(tool)) {
				const slot = raft.pickBerth(x, y, size.width, size.height);
				const open = slot !== null;
				const cost = platformCost(tool);
				const name = PLATFORMS.find((kind) => kind.id === tool)?.label ?? "";
				const where = slot ? raft.openBerths().find((berth) => berth.q === slot.q && berth.r === slot.r) : undefined;
				const shut = tool === "dock" && where !== undefined && openSides(where) < 1;
				const jam = harbour().jam;
				ui.tip(open ? (cost ? `${name} · ${cost}` : name) : null, x, y, shut || (!mode.creative && credits < cost), [...(shut ? ["No open water on any side: a dock cannot go here"] : []), ...platformLines(tool, buildTime()), ...(jam > 1.005 ? [`Harbour congested: the yard is ×${fmt(jam)} slower`] : [])]);
				return open;
			}
			const i = pickAt(x, y);
			// The deck pointed at, with a build in hand: the decks it would help or harm are marked.
			const spot = i >= 0 && raft.state(i) === "moored" && (uses.get(i) ?? "bare") === "bare" ? i : -1;
			if (spot !== hovered) showAreas(spot);
			if (i < 0 && !below) {
				// Open water: a rig's oil to collect, or a place to cast a net.
				const point = waterAt(x, y);
				const rig = point ? sunk.find((b) => b.kind === "rig" && Math.hypot(b.x - point.x, b.z - point.z) < RIG_TAP) : undefined;
				if (rig) {
					ui.tip(oilPay(rig) >= 1 ? `Oil Rig · Collect ${oilPay(rig)}` : "Oil Rig", x, y, oilPay(rig) < 1, [`Oil waiting: ${fmt(rig.held)} of ${RIG_HOLD} before tax`, `Pumps ${fmt((0.5 + oreAt(rig.x, rig.z)) * RIG_PAY)} / shift · paid at ${mineTax}% mining tax when collected`]);
					return true;
				}
				const off = point ? raft.nearestDeck(point.x, point.z).d : Infinity;
				if (point && tool === null && off >= 0.98 && off <= CAST_REACH) {
					const got = castYield(point.x, point.z);
					const wait = netOut();
					ui.tip(wait > 0 ? `Net is out · ${Math.ceil(wait)} s` : "Cast a net", x, y, wait > 0, [`Here: ${fmt(got.food)} food for the larder${got.pay ? ` and ${got.pay} credits` : ""}`, `Fish in this water: ${Math.round(got.rich * 100)} of 100`, `Larder ${fmt(larder)} / ${LARDER}: eaten when a shift runs short`]);
					return true;
				}
			}
			const o = i >= 0 ? offer(i) : null;
			ui.tip(o?.label ?? null, x, y, o?.dim, o?.lines);
			return o !== null;
		},
		/** A readout, explained: where its number comes from. */
		explain(which: string): { title: string; lines: string[] } | null {
			const sign = (v: number) => `${v > 0 ? "+" : "−"}${fmt(Math.abs(v) * 100)}`;
			if (which === "credits") return mode.creative ? null : { title: "Credits", lines: explain.credits(books(), passed().reduce((sum, law) => sum + law.upkeep, 0)) };
			if (which === "residents") return { title: "Residents", lines: [`${residents} in ${homes.size} house${homes.size === 1 ? "" : "s"}`, "Each pays rent, eats food and can fill one job", colonist ? "They come when a friend visits and likes the town" : "A house fills as soon as it is built", "A household sad for too long leaves, and takes its businesses"] };
			if (which === "jobs") return { title: "Jobs", lines: explain.jobs(flow, residents) };
			if (which === "power") return { title: "Power", lines: explain.power(flow) };
			if (which === "food") return { title: "Food", lines: explain.food(flow, larder) };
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
			if (which === "tugs") return { title: "Tugs", lines: [`${tugs.filter((tug, n) => tug.job < 0 && !(colonist && n === 0)).length} of ${tugs.length} idle`, "A tug tows each new platform from the yard to its berth", "Each Port level keeps one tug", colonist ? "The first tug is yours to drive" : "Fleet lists every tug and order"] };
			if (which === "mood") {
				const rows = Object.entries(pressures())
					.filter(([, v]) => Math.abs(v) >= 0.005)
					.sort((a, b) => a[1] - b[1]);
				return { title: "Mood", lines: [...rows.map(([label, v]) => `${label} ${sign(v)}`), mode.mood ? `Difficulty ${sign(mode.mood)}` : "", `Sad below 38 of 100. Sad for ${mode.patience} s, a household leaves`].filter(Boolean) };
			}
			if (which === "rank") {
				const next = goalsFor(rank + 1);
				const chapter = CHAPTERS[rank];
				const told = remembered(story.choices);
				return {
					title: RANKS[rank]?.label ?? "",
					lines: [
						...(chapter ? [`Chapter ${rank + 1} · ${chapter.title}`, chapter.goal, chapter.consequence].filter(Boolean) : []),
						...(next ? [`Next: ${next.label}`, ...next.items.map((item) => `${item.done ? "Done" : "To do"}: ${item.label}`)] : ["The last rank: the town is a country"]),
						...(told.length ? ["So far:", ...told] : []),
					],
				};
			}
			return null;
		},
		/** What something in the Supplier's list is and does, in today's conditions and at today's tax. */
		describe(id: BuildId | PlatformId | SeabedId | "clear" | "upgrade"): { title: string; lines: string[] } {
			const priced = (label: string, cost: number) => (mode.creative || !cost ? label : `${label} · ${cost} credits`);
			if (id === "clear") return { title: "Clear", lines: ["Tap a build to remove it: the deck stays", "Nothing is refunded", "Below, it removes what stands on the seabed"] };
			if (id === "upgrade") return { title: "Upgrade", lines: ["Tap a build to raise it a level, to level 3", "Level 2 costs 1.5 × the build, level 3 costs 3 ×", "Output ×1.8, then ×3", "Jobs and power used ×2, then ×3"] };
			if (isPlatform(id)) return { title: priced(PLATFORMS.find((kind) => kind.id === id)?.label ?? "", platformCost(id)), lines: [...platformLines(id, buildTime()), "Pick it, then tap a marked berth"] };
			if (isSeabed(id)) return { title: priced(SEABED.find((kind) => kind.id === id)?.label ?? "", sunkCost(id)), lines: seabedLines(id, 0.5, 0.5, books(), "in ordinary water") };
			const b = spec(id);
			return b ? { title: priced(b.label, price(b)), lines: [b.about, ...statLines(b.id, 1, books())] } : { title: "", lines: [] };
		},
		/** The town's settings, for the town hall. */
		town: () => ({ climate: climate.id, tax, fishTax, mineTax, government, laws: [...laws], lawless: rule().lawless ?? false }),
		/** The supplier's card. */
		supplier: (mood: Mood) => ({ ...SUPPLIER_CARD, mood, label: "" }),
		/** The player's hand on the sea. */
		sea: () => ({ waves, weather: forced }),
		setWaves(value: number) {
			waves = Math.min(3, Math.max(0, value));
		},
		setWeather(kind: Weather | null) {
			forced = kind;
			weatherUntil = 0;
		},
		setTax(which: "tax" | "fishTax" | "mineTax", value: number) {
			const v = Math.min(TAX_MAX, Math.max(0, value));
			const before = rates();
			if (before[which] === v) return;
			// The first step of a flurry opens a decision; one made before the last has sunk in annoys people.
			if (!flurry) {
				flurry = { from: before, quiet: 0, charged: !mode.creative && rested < TAX_REST };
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
		toggleLaw(id: string) {
			if (rule().lawless) return;
			if (!laws.delete(id)) laws.add(id);
			dirty = true;
		},
		/** What the sea's animals keep company with: the colonist or their tug, or the town as a whole. */
		focus() {
			if (colonist) {
				const at = tugs[me.aboard] ?? me;
				return { x: at.x, z: at.z, radius: 2.5 };
			}
			return raft.bounds();
		},
		/** The share of fish left in the water, for the view below. */
		fishLeft,
		camera: follow,
		save: persist,
	};
};

export type Game = ReturnType<typeof createGame>;
