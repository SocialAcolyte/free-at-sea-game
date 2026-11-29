/**
 * One play session: the raft and what is built on it, the tug that tows platforms in, the households who live and
 * work there and how they feel about it, the town's taxes and laws, and the weather.
 */
import * as THREE from "three";
import { FREEBOARD, KIND } from "@/lab/tessellate/layout";
import type { Look, TessellateScene } from "@/lab/tessellate/scene";
import type { GameAudio } from "./audio";
import { createBoat } from "./boat";
import { callingOf, type Mood, nameOf, TRADES } from "./faces";
import { type Choice, COLLAPSE, type Effect, INCIDENTS, type Incident, odds } from "./incidents";
import { createFollow } from "./follow";
import { type Berth, createRaft, HURRY } from "./raft";
import { createModels } from "./models";
import type { createSeabed, SeabedId } from "./seabed";
import { SEABED } from "./seabed";
import { createStructures, DECK, FINISH, type Prism } from "./structures";
import {
	BUILDS,
	type BuildId,
	type BuildSpec,
	DAY_SECONDS,
	GOVERNMENTS,
	HARVEST,
	HOUSE_HOLDS,
	LEVEL_WORTH,
	MAX_LEVEL,
	RENT,
	LAWS,
	fishAt,
	lookFor,
	oreAt,
	type MapSpec,
	type ModeSpec,
	phaseAt,
	SHIFT,
	BUILD_TIME,
	FIXED,
	type PlatformId,
	PLATFORMS,
	RANKS,
	type Site,
	TAX_MAX,
	type Weather,
} from "./world";

/** `?slot=name` keeps a separate save, for testing beside a real game. */
const QUERY = new URLSearchParams(location.search);
const SAVE_KEY = `free-at-sea:save:7${QUERY.get("slot") ?? ""}`;
/** One splash of water brings a crop this much closer to ripe. */
const WATERING = 0.18;
const WATER_EVERY = 2.5;
/** Seconds a drone pad takes between harvests. */
const DRONE_EVERY = 2;
/** Seconds for a mood to come most of the way to what the town deserves. */
const MOOD_LAG = 12;
const TUG_SPEED = 2.3 * HURRY;
/** A colonist's eye level above the deck: they stand about 0.14 tall. */
const EYE = 0.13;
/** Keys the structures pool files berth markers under. */
const MARKER = -1000;
/** The supplier's face. */
export const SUPPLIER = 9001;

/** What a deck is: bare, or something built. */
type Use = BuildId | "bare";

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
}

export const loadSave = (): Save | null => {
	try {
		const save = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") as Save | null;
		return save && Array.isArray(save.berths) && save.berths.length > 0 && Array.isArray(save.homes) ? save : null;
	} catch {
		return null;
	}
};

export const clearSave = () => {
	try {
		localStorage.removeItem(SAVE_KEY);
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
	}): void;
	/** Which builds the credits stretch to. */
	prices(costs: Record<string, number>, credits: number | null): void;
	/** A number that floats up from a point on the canvas and fades. */
	float(text: string, x: number, y: number, tone?: "good" | "bad"): void;
	/** A face that floats up from a point on the canvas and fades. */
	floatFace(id: number, mood: Mood, x: number, y: number): void;
	/** A label by the pointer; null hides it. */
	tip(text: string | null, x?: number, y?: number, dim?: boolean): void;
	/** A big word across the sky for a moment. */
	banner(text: string): void;
	/** Nudges a readout when it changes. */
	bump(which: "credits" | "residents"): void;
	/** Somebody speaks: their face, a scribble, a word for what's on their mind. */
	talk(person: { id: number; mood: Mood; label: string; name: string; job: string } | null): void;
	/** Something the tour is waiting for has happened. */
	did(step: "order" | "moor" | "build" | "talk"): void;
	/** Someone from outside wants an answer: their card, what they say, and the choices. */
	incident(card: { who: Incident["who"]; says: string; choices: { label: string; note: string; dim: boolean }[] } | null, pick?: (n: number) => void): void;
	/** What the colonist can do just now, as a line of keys; null for nothing. */
	prompt(text: string | null): void;
	/** A line of news across the top for a few seconds. */
	news(text: string, tone?: "good" | "bad"): void;
	/** A short word by the pointer for a moment: why something can't be done. */
	say(text: string, x: number, y: number): void;
	/** Everyone has gone. */
	lost(day: number): void;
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
const ORDERED_PRISM: Prism[] = [[0, 0, 0.84, 0.06, -FREEBOARD + 0.03, FINISH.ordered]];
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
	const government = save?.government ?? chosen;
	let rank = 0;
	let residents = 0;
	let jobs = 0;
	let tool: BuildId | PlatformId | SeabedId | "clear" | "upgrade" | null = null;
	/** What has been built on the seabed. */
	const sunk: { kind: SeabedId; x: number; z: number; deck: number }[] = (save?.seabed ?? []).map(([kind, x, z, deck]) => ({ kind, x, z, deck }));
	for (const b of sunk) seabed.place(b.kind, b.x, b.z);
	const sunken = (kind: SeabedId) => sunk.filter((b) => b.kind === kind);
	const sunkCost = (kind: SeabedId) => (mode.creative ? 0 : Math.round((SEABED.find((k) => k.id === kind)?.cost ?? 0) * mode.prices));
	let time = 0;
	let dirty = true;
	let lastSave = 0;
	let lastRipe = -10;
	let lastShift = 0;
	let lastDrone = 0;
	let size = { width: 1, height: 1 };
	/** Platforms on order: each pontoon the yard is building or has ready, and when it was ordered. */
	const orders = new Map<number, { since: number; kind: PlatformId }>();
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
	const tugs: { x: number; z: number; placed: boolean; job: number; boat: ReturnType<typeof createBoat>; line: THREE.Line; hx: number; hz: number }[] = [];
	/** Colonist: living in the town. The player is a figure on the decks, the first tug is theirs to drive, and people come because they are asked. */
	const colonist = play === "colonist";
	const me = { x: 0, z: 0, aboard: -1, towing: -1, moving: 0, mesh: null as THREE.Mesh | null };
	let settlers = save?.settlers ?? 1;
	let nextCall = 35;
	const guests: { mesh: THREE.Mesh; until: number }[] = [];
	const addTug = () => {
		const line = scene.adopt(
			new THREE.Line(
				new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)),
				new THREE.LineBasicMaterial({ color: 0x1a1c20 }),
			),
		);
		line.visible = false;
		tugs.push({ x: 0, z: 0, placed: false, job: -1, boat: createBoat(scene, "tug"), line, hx: 1, hz: 0 });
	};
	for (let n = 0; n < (save?.tugs ?? 1); n++) addTug();

	const spec = (id: Use) => BUILDS.find((b) => b.id === id) ?? FIXED.find((b) => b.id === id);
	const rule = () => GOVERNMENTS.find((g) => g.id === government) ?? (GOVERNMENTS[0] as (typeof GOVERNMENTS)[number]);
	const passed = () => LAWS.filter((law) => laws.has(law.id));
	const price = (b: BuildSpec) => Math.round(b.cost * mode.prices * rule().prices);
	const count = (id: Use) => [...uses.values()].filter((u) => u === id).length;
	/** Factories build platforms cheaper and faster. */
	const works = () => Math.min(5, weight("factory"));
	const platformCost = (kind: PlatformId) => (mode.creative ? 0 : Math.round((PLATFORMS.find((k) => k.id === kind)?.cost ?? 0) * mode.prices * rule().prices * (1 - 0.1 * works())));
	const buildTime = () => BUILD_TIME / (1 + 0.5 * works());
	const rateFor = (use: Use) => (use === "fish" ? fishTax : use === "mine" ? mineTax : tax);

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
	};
	const greenery = () => [...uses].reduce((sum, [i, use]) => sum + (use === "grass" ? level(i) * (parkBoost.get(i) ?? 1) : 0), 0);

	const census = () => {
		residents = 0;
		jobs = 0;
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

	/** The town is promoted as it grows; the last rank is the goal. */
	const settle = () => {
		let now = 0;
		RANKS.forEach((r, n) => {
			if (residents >= r.at) now = n;
		});
		if (now <= rank) return;
		rank = now;
		const top = rank === RANKS.length - 1;
		if (top && !won) {
			won = true;
			audio.win();
		} else audio.rise();
		ui.banner(RANKS[rank]?.label ?? "");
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
	RANKS.forEach((r, n) => {
		if (residents >= r.at) rank = n;
	});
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

	const payday = () => {
		if (mode.creative) return;
		const staffed = jobs ? Math.min(1, residents / jobs) : 0;
		const lift = bonus() / 100;
		// The sun pays by day, less under cloud, more in the tropics.
		const sun = (1 - lookFor(map, cycle).light.night) * (weather === "Storm" ? 0.4 : 1) * (0.6 + 0.5 * map.crops);
		let paid = false;
		for (const [i, use] of uses) {
			if (raft.state(i) !== "moored") continue;
			// A workplace makes what its staff can; a house pays in for everyone under its roof.
			const made =
				(use === "house"
					? holds(i) * RENT
					: (spec(use)?.pay ?? 0) * worth(i) * (use === "fish" ? map.fish * hanging.reduce((m, e) => m * (e.fish ?? 1), 1) * Math.min(1.6, 1 + 0.06 * sunken("habitat").length) : use === "mine" ? map.mine : use === "solar" ? sun : 1) * (spec(use)?.jobs ? staffed : 1)) *
				lift *
				rateFor(use) *
				(onStreet.has(i) ? (use === "house" ? 1.25 : 1.15) : 1);
			if (!made) continue;
			const due = (owed.get(i) ?? 0) + made * mode.wages;
			const whole = Math.floor(due);
			owed.set(i, due - whole);
			if (whole > 0) {
				earn(whole, i);
				paid = true;
			}
		}
		// Under the water: kelp pays a little where the sea is rich, a rig a lot where the ground is.
		const deep = sunken("kelp").reduce((sum, b) => sum + 5 * (0.5 + fishAt(b.x, b.z)) * fishTax, 0) + sunken("rig").reduce((sum, b) => sum + 34 * (0.5 + oreAt(b.x, b.z)) * mineTax, 0);
		const dueDeep = (owed.get(-1) ?? 0) + deep * lift * mode.wages;
		owed.set(-1, dueDeep - Math.floor(dueDeep));
		if (Math.floor(dueDeep) > 0) {
			credits += Math.floor(dueDeep);
			ui.bump("credits");
			paid = true;
		}
		if (paid) audio.coin();
		const upkeep = passed().reduce((sum, law) => sum + law.upkeep, 0);
		if (upkeep) credits = Math.max(0, credits - upkeep);
	};

	/** The tax people feel: the general rate, pulled toward the fish and mining rates by how much of the town works in them. */
	const burden = () => {
		const [f, m] = [weight("fish") * 2, weight("mine") * 4];
		const rest = Math.max(4, residents / 2);
		return (tax * rest + fishTax * f + mineTax * m) / (rest + f + m);
	};

	/** What weighs on the town, each as how much it takes off (or adds to) a mood. */
	const pressures = () => {
		const houses = Math.max(1, homes.size);
		return {
			Taxes: (burden() > 10 ? -((burden() - 10) / 100) * 1.5 : ((10 - burden()) / 100) * 1.0) * (burden() > 10 ? rule().sting : 1),
			"No work": residents > jobs ? -0.22 * (1 - jobs / Math.max(1, residents)) : 0,
			[map.mood < 0 ? "Cold" : "Climate"]: map.mood,
			Storm: weather === "Storm" ? -0.07 : 0,
			Oil: -Math.min(0.12, 0.03 * sunken("rig").length),
			...Object.fromEntries(hanging.filter((e) => e.mood).map((e) => [e.label, e.mood ?? 0])),
			Rules: rule().mood + passed().reduce((sum, law) => sum + law.mood, 0),
			Green: Math.min(0.25, (0.1 * greenery()) / houses),
			Streets: 0.08 * ([...homes.keys()].filter((house) => onStreet.has(house)).length / houses),
			Groceries: Math.min(0.1, 0.03 * weight("drones")),
			Services: Math.min(0.1, 0.025 * (weight("school") + weight("clinic"))),
			// Past 250 people a town needs a hall for every 250 and a school or clinic for every 125.
			"No town hall": weight("hall") < Math.floor(residents / 250) ? -0.18 : 0,
			"No services": weight("school") + weight("clinic") < Math.floor(residents / 125) && residents >= 250 ? -0.15 : 0,
			Signal: Math.min(0.08, 0.03 * weight("comms")),
		};
	};
	const deserved = (house: number) => {
		const total = Object.values(pressures()).reduce((sum, v) => sum + v, 0);
		return Math.min(1, Math.max(0, 0.66 + mode.mood + (hash(house, 5) - 0.5) * 0.14 + total));
	};
	/** The one word a household would say is on its mind. */
	const grumble = (mood: Mood) => {
		const [worst, by] = Object.entries(pressures()).sort((a, b) => a[1] - b[1])[0] ?? ["", 0];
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
			ui.lost(day);
		}
	};

	const feel = (dt: number) => {
		const ease = 1 - Math.exp(-dt / MOOD_LAG);
		for (const [house, home] of [...homes]) {
			home.mood += (deserved(house) - home.mood) * ease;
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
		if (!isPlatform(tool)) return;
		for (const slot of raft.openBerths()) {
			if (!pending.some((p) => Math.hypot(p.x - slot.x, p.z - slot.z) < 0.1)) structures.raise(MARKER - markers++, slot, BERTH_PRISM, time, true);
		}
	};

	const sail = (dt: number) => {
		const b = raft.bounds();
		const lead = (i: number, by: number) => {
			const p = raft.afloat(i);
			const [dx, dz] = [b.x - p.x, b.z - p.z];
			const d = Math.hypot(dx, dz) || 1;
			return { x: p.x + (dx / d) * by, z: p.z + (dz / d) * by };
		};
		const docks = [...uses].filter(([i, use]) => use === "dock" && raft.state(i) === "moored").map(([i]) => i);
		tugs.forEach((tug, n) => {
			// Idle tugs lie off the raft, spaced round it.
			const berth = 0.4 + n * 0.8;
			let goal = { x: b.x + (b.radius + 1.6) * Math.cos(berth), z: b.z + (b.radius + 1.6) * Math.sin(berth) };
			// With docks, tugs tie up off them instead.
			const pier = docks[n % Math.max(1, docks.length)];
			if (pier !== undefined) {
				const at = raft.spot(pier);
				const d = Math.hypot(at.x - b.x, at.z - b.z) || 1;
				goal = { x: at.x + ((at.x - b.x) / d) * 1.7, z: at.z + ((at.z - b.z) / d) * 1.7 };
			}
			let direct = false;
			// The colonist's own tug does nothing by itself.
			const mine = colonist && n === 0;
			if (tug.job < 0 && !mine) {
				// An idle tug takes the oldest platform the yard has ready that no other tug is on.
				for (const [i, { since }] of orders) {
					if (time - since < buildTime() || i === me.towing || tugs.some((other) => other.job === i)) continue;
					tug.job = i;
					audio.horn();
					break;
				}
			}
			const job = tug.job;
			const state = job >= 0 ? raft.state(job) : undefined;
			if (state === "towed") {
				const p = raft.afloat(job);
				if (raft.waiting(job)) {
					// Come up to it, then take up the tow.
					goal = lead(job, 1.6);
					if (Math.hypot(p.x - tug.x, p.z - tug.z) < 2.4) raft.go(job);
				} else {
					const way = raft.heading(job);
					if (way) {
						goal = { x: p.x + way.x * 1.7, z: p.z + way.z * 1.7 };
						direct = true;
					}
				}
			} else if (state === "gliding") goal = lead(job, -2.2);
			else if (job >= 0) tug.job = -1;

			if (!tug.placed) {
				tug.placed = true;
				tug.x = goal.x;
				tug.z = goal.z;
				tug.boat.moveTo(tug.x, tug.z);
			}
			if (mine) {
				tug.boat.moveTo(tug.x, tug.z, dt);
				const hauled = me.towing >= 0 ? raft.afloat(me.towing) : null;
				tug.line.visible = hauled !== null;
				if (hauled) {
					const from = tug.boat.stern();
					const ends = tug.line.geometry.getAttribute("position") as THREE.BufferAttribute;
					ends.setXYZ(0, from.x, from.y, from.z);
					ends.setXYZ(1, hauled.x, FREEBOARD + 0.05, hauled.z);
					ends.needsUpdate = true;
				}
				return;
			}
			// Round the raft, never across it.
			if (!direct) goal = raft.route(tug, goal)[0] ?? goal;
			raft.makeWay(tug.x, tug.z, 1.7, job);
			const [dx, dz] = [goal.x - tug.x, goal.z - tug.z];
			const d = Math.hypot(dx, dz);
			const step = Math.min(d, TUG_SPEED * dt);
			if (d > 1e-3) {
				tug.x += (dx / d) * step;
				tug.z += (dz / d) * step;
			}
			// Whatever it is doing, a tug never sails over a deck.
			Object.assign(tug, raft.clearOfDecks(tug.x, tug.z));
			tug.boat.moveTo(tug.x, tug.z, dt);
			// The line shows once the tug is up with its pontoon.
			const p = job >= 0 ? raft.afloat(job) : null;
			tug.line.visible = p !== null && state !== "moored" && Math.hypot(p.x - tug.x, p.z - tug.z) < 3.2;
			if (p && tug.line.visible) {
				const from = tug.boat.stern();
				const ends = tug.line.geometry.getAttribute("position") as THREE.BufferAttribute;
				ends.setXYZ(0, from.x, from.y, from.z);
				ends.setXYZ(1, p.x, FREEBOARD + 0.05, p.z);
				ends.needsUpdate = true;
			}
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
		ui.news(effect.label, (effect.mood ?? 0) < 0 || (effect.income ?? 1) < 1 || (effect.fish ?? 1) < 1 ? "bad" : "good");
	};
	/** How many households follow a trade, bigger houses counting for more. */
	const skilled = (trade: string) => [...homes.keys()].reduce((sum, house) => sum + (callingOf(house) === trade ? level(house) : 0), 0);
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
		const worked = choice.needs ? Math.random() < odds(skilled(choice.needs)) : choice.ifHappy ? happy() : true;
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
		const open = INCIDENTS.filter((incident) => residents >= incident.from);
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
					const have = choice.needs ? skilled(choice.needs) : 0;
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

	/** The sea's own doing: a tidal wave over the outer decks, or the fishing giving out. */
	const disaster = () => {
		nextDisaster = time + 240 + Math.random() * 200;
		const strain = weight("fish") + 2 * weight("mine") + 5 * sunken("rig").length - greenery() - 2 * sunken("habitat").length - sunken("kelp").length;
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
				if (Math.random() > (warned ? 0.1 : 0.28)) continue;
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
		return { id: house, mood, label: grumble(mood), name: nameOf(house), job: (trade !== undefined && TRADES[uses.get(trade) ?? ""]) || callingOf(house) };
	};

	/** What a tap at this pontoon would do, as the label says it. */
	const offer = (i: number): { label: string; dim?: boolean } | null => {
		const state = raft.state(i);
		if (state !== "moored") return null;
		const use = uses.get(i) ?? "bare";
		if (tool === "clear") return use === "bare" || i === quay ? null : { label: `Clear ${spec(use)?.label ?? ""}` };
		if (tool === "upgrade") {
			const b = spec(use);
			if (!b) return null;
			if (level(i) >= MAX_LEVEL) return { label: `${b.label} · Top level`, dim: true };
			return { label: mode.creative ? `Upgrade ${b.label}` : `Upgrade ${b.label} · ${upgradeCost(i)}`, dim: !mode.creative && credits < upgradeCost(i) };
		}
		if (use === "bare") {
			const b = tool && !isPlatform(tool) && !isSeabed(tool) ? spec(tool) : null;
			if (!b) return { label: "Bare deck", dim: true };
			return { label: mode.creative ? b.label : `${b.label} · ${price(b)}`, dim: !mode.creative && credits < price(b) };
		}
		if (use === "house") return { label: `House ${level(i)} · ${holds(i)}${onStreet.has(i) ? " · on a street" : ""}` };
		if (use === "grass") return { label: `Park ${level(i)}${(parkBoost.get(i) ?? 1) > 1 ? ` · ×${parkBoost.get(i)}` : ""}` };
		const crop = crops.get(i);
		if (crop) {
			if (crop.growth >= 1) return { label: "Harvest" };
			return { label: "Water", dim: time - crop.watered < WATER_EVERY };
		}
		const b = spec(use);
		return b ? { label: b.jobs ? `${b.label} ${level(i)} · ${b.jobs * level(i)} jobs` : `${b.label} ${level(i)}` } : null;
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
			play,
			government,
			laws: [...laws],
			berths: raft.berths().filter(([i]) => moored(i)),
			uses: [...uses].filter(([i]) => moored(i)),
			crops: [...crops].map(([i, crop]) => [i, Math.round(crop.growth * 100) / 100]),
			homes: [...homes].map(([i, home]) => [i, Math.round(home.mood * 100) / 100, Math.round(home.sad)]),
			owners: [...owners],
			seabed: sunk.map((b) => [b.kind, b.x, b.z, b.deck]),
			settlers,
			levels: [...levels],
			tugs: tugs.length,
		};
		try {
			localStorage.setItem(SAVE_KEY, JSON.stringify(data));
		} catch {}
	};

	// The colonist starts on the quay, looking at their town from close by.
	if (colonist) {
		const home = raft.spot(quay);
		me.x = home.x + 0.45;
		me.z = home.z + 0.45;
		me.mesh = models.figure();
	}
	/** Moves the colonist, or the tug they are on, across the screen: `ix` right, `iy` up. */
	const walk = (ix: number, iy: number, dt: number) => {
		if (!colonist || (!ix && !iy)) return;
		const yaw = follow.yaw();
		const n = Math.hypot(ix, iy);
		const [dx, dz] = [(-Math.cos(yaw) * iy + Math.sin(yaw) * ix) / n, (-Math.sin(yaw) * iy - Math.cos(yaw) * ix) / n];
		me.moving = time;
		const tug = tugs[me.aboard];
		if (tug) {
			const pace = (me.towing >= 0 ? 1.3 : 2.2) * dt;
			Object.assign(tug, raft.clearOfDecks(tug.x + dx * pace, tug.z + dz * pace), { hx: dx, hz: dz });
			return;
		}
		// On foot: only where there is deck underfoot, sliding along an edge rather than stopping dead.
		const pace = 0.55 * dt;
		const ok = (x: number, z: number) => raft.nearestDeck(x, z).d < 1.02;
		if (ok(me.x + dx * pace, me.z + dz * pace)) Object.assign(me, { x: me.x + dx * pace, z: me.z + dz * pace });
		else if (ok(me.x + dx * pace, me.z)) me.x += dx * pace;
		else if (ok(me.x, me.z + dz * pace)) me.z += dz * pace;
		if (me.mesh) me.mesh.rotation.y = Math.atan2(dx, dz);
	};
	/** E boards the tug or steps off it; Space takes a waiting platform in tow or lets it go by a berth. */
	const act = (what: "use" | "hook") => {
		if (!colonist || lost) return;
		const tug = tugs[me.aboard];
		if (what === "use") {
			if (tug) {
				const deck = raft.nearestDeck(tug.x, tug.z);
				if (deck.d > 3 || me.towing >= 0) return audio.deny();
				const d = deck.d || 1;
				Object.assign(me, { x: deck.x + ((tug.x - deck.x) / d) * 0.6, z: deck.z + ((tug.z - deck.z) / d) * 0.6, aboard: -1 });
				audio.dock();
			} else {
				const own = tugs[0];
				if (!own || Math.hypot(own.x - me.x, own.z - me.z) > 3.4) return audio.deny();
				me.aboard = 0;
				audio.horn();
			}
			return;
		}
		if (!tug) return;
		if (me.towing < 0) {
			const i = raft.waitingNear(tug.x, tug.z, 3.4);
			if (i < 0 || time - (orders.get(i)?.since ?? 0) < buildTime()) return audio.deny();
			me.towing = i;
			audio.tow();
		} else if (raft.drop(me.towing)) {
			me.towing = -1;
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
		if (asking || room <= settlers) return;
		const id = 8000 + Math.floor(Math.random() * 900);
		const who = { id, name: nameOf(id), job: callingOf(id), mood: "happy" as Mood };
		audio.babble("happy");
		ui.incident({ who, says: "I hear you've moved out to sea. Can I come and look?", choices: [{ label: "Come over", note: "", dim: false }, { label: "Not now", note: "", dim: false }] }, (n) => {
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
	/** Each frame of a colonist's life: where they stand, what they are towing, who has come, what they can do. */
	const live = (dt: number) => {
		void dt;
		const tug = tugs[me.aboard];
		if (me.mesh) {
			// Seen through their own eyes, the colonist never sees themself.
			me.mesh.visible = false;
			const stride = time - me.moving < 0.15 ? Math.abs(Math.sin(time * 11)) * 0.008 : 0;
			me.mesh.position.set(me.x, FREEBOARD + stride, me.z);
		}
		if (tug && me.towing >= 0) raft.haul(me.towing, tug.x - tug.hx * 2, tug.z - tug.hz * 2);
		if (me.towing >= 0 && raft.state(me.towing) !== "towed") me.towing = -1;
		for (const guest of [...guests]) {
			if (time < guest.until) continue;
			models.drop(guest.mesh);
			guests.splice(guests.indexOf(guest), 1);
		}
		if (!lost && time > nextCall) ring();
		const own = tugs[0];
		ui.prompt(
			tug
				? me.towing >= 0
					? "Space · let go by a berth"
					: raft.waitingNear(tug.x, tug.z, 3.4) >= 0
						? "Space · take in tow"
						: raft.nearestDeck(tug.x, tug.z).d < 3
							? "E · step off"
							: "W A S D · steer   Drag · look"
				: own && Math.hypot(own.x - me.x, own.z - me.z) < 3.4
					? "E · board the tug"
					: "W A S D · walk   Drag · look",
		);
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
			for (let n = hanging.length - 1; n >= 0; n--) if (now > (hanging[n]?.until ?? 0)) hanging.splice(n, 1);
			if (!lost && !asking && now > nextIncident) visit();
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
				// Each drone pad brings in one ripe farm at a time.
				const pads = weight("drones");
				if (pads && now - lastDrone >= DRONE_EVERY / pads) {
					lastDrone = now;
					for (const [i, crop] of crops) {
						if (crop.growth >= 1) {
							harvest(i, true);
							break;
						}
					}
				}
				feel(dt);
			}

			const moods = [...homes.values()].map((home) => home.mood);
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
				tugsFree: tugs.filter((tug) => tug.job < 0).length,
				effects: hanging.map((e) => e.label),
				rank: RANKS[rank]?.label ?? "",
				next: RANKS[rank + 1]?.at ?? 0,
				orders: orders.size,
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
				const eye = tug ? { x: tug.x + tug.hx * 0.32, y: raft.heightAt(tug.x, tug.z, 1) + 0.62, z: tug.z + tug.hz * 0.32 } : { x: me.x, y: raft.heightAt(me.x, me.z, 0) + FREEBOARD + EYE, z: me.z };
				return { view: follow.update(raft.bounds(), dt, eye), look };
			}
			return { view: follow.update(raft.bounds(), dt), look };
		},
		/** Picks what the next tap on a bare deck builds; "clear" strips a deck; null puts the tools away. */
		setTool(next: BuildId | PlatformId | SeabedId | "clear" | "upgrade" | null) {
			tool = next;
			mark();
		},
		tap(x: number, y: number) {
			if (lost) return;
			dirty = true;
			// Building on the seabed: a foundation goes under a deck, anything else where the tap lands on the bottom.
			if (isSeabed(tool)) {
				const kind = tool;
				if (kind === "foundation") {
					const deck = pickAt(x, y);
					if (deck < 0 || raft.state(deck) !== "moored" || sunk.some((b) => b.deck === deck)) return audio.deny();
					if (!spend(sunkCost(kind), x, y)) return;
					const spot = raft.spot(deck);
					sunk.push({ kind, x: spot.x, z: spot.z, deck });
					seabed.place(kind, spot.x, spot.z);
				} else {
					const point = seabed.pick(scene.camera, (x / size.width) * 2 - 1, 1 - (y / size.height) * 2);
					if (!point) return;
					if (sunk.some((b) => Math.hypot(b.x - point.x, b.z - point.z) < 4)) return ui.say("Too close", x, y);
					if (!spend(sunkCost(kind), x, y)) return;
					sunk.push({ kind, ...point, deck: -1 });
					seabed.place(kind, point.x, point.z);
				}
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
				audio.castOff();
				return;
			}
			// Ordering a platform: a tap on an open berth has the yard build one for it.
			if (isPlatform(tool)) {
				const kind = tool;
				const slot = raft.pickBerth(x, y, size.width, size.height);
				if (!slot) return;
				if (!raft.stock()) return ui.say("Yard is out of hulls", x, y);
				if (!spend(platformCost(kind), x, y)) return ui.talk({ ...SUPPLIER_CARD, mood: "sad", label: "" });
				// It takes shape on the water by the quay, and waits there for a tug.
				const yard = raft.spot(quay);
				const b = raft.bounds();
				const a = Math.atan2(yard.z - b.z, yard.x - b.x) + 0.5 + 0.45 * orders.size;
				const i = raft.launch({ x: b.x + (b.radius + 2.4) * Math.cos(a), z: b.z + (b.radius + 2.4) * Math.sin(a) });
				if (i >= 0 && raft.moorAt(i, slot.q, slot.r)) {
					orders.set(i, { since: time, kind });
					audio.plant();
					ui.did("order");
				}
				mark();
				return;
			}
			const i = pickAt(x, y);
			if (i < 0) return;
			if (raft.state(i) !== "moored") return;
			const use = uses.get(i) ?? "bare";
			if (tool === "clear") {
				// Streets and docks are platforms in themselves: there is nothing on them to clear.
				if (use === "bare" || use === "street" || use === "dock" || i === quay) return audio.deny();
				fit(i, "bare");
				census();
				audio.castOff();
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
			// A workplace: whoever runs it has a word.
			const owner = owners.get(i);
			if (owner !== undefined && homes.has(owner)) {
				const mood = moodOf(homes.get(owner)?.mood ?? 0.7);
				audio.babble(mood);
				ui.talk(person(owner, mood));
			} else audio.ui();
		},
		/** For tests: where things are and what is going on. */
		debug: () => ({ me: { x: me.x, z: me.z, aboard: me.aboard, towing: me.towing }, tugs: tugs.map((t) => ({ x: t.x, z: t.z, job: t.job })), settlers, residents, credits, sunk: sunk.map((b) => b.kind), orders: [...orders.keys()].map((i) => ({ i, ...raft.afloat(i), state: raft.state(i) })), berths: raft.openBerths().map((b) => ({ x: b.x, z: b.z })), nextCall, time }),
		/** For tests: order a platform for the first open berth, and fit the first bare deck out. */
		testOrder(kind: PlatformId = "flotation") {
			const slot = raft.openBerths()[0];
			if (!slot) return -1;
			const b = raft.bounds();
			const i = raft.launch({ x: b.x + b.radius + 2.4, z: b.z + 1 });
			if (i >= 0 && raft.moorAt(i, slot.q, slot.r)) orders.set(i, { since: time, kind });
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
		colonist,
		walk,
		act,
		/** Whether the player is looking below: taps then land on the seabed. */
		setBelow(on: boolean) {
			below = on;
		},
		hover(x: number, y: number) {
			if (isSeabed(tool)) {
				const cost = sunkCost(tool);
				const name = SEABED.find((kind) => kind.id === tool)?.label ?? "";
				ui.tip(cost ? `${name} · ${cost}` : name, x, y, !mode.creative && credits < cost);
				return true;
			}
			if (isPlatform(tool)) {
				const open = raft.pickBerth(x, y, size.width, size.height) !== null;
				const cost = platformCost(tool);
				const name = PLATFORMS.find((kind) => kind.id === tool)?.label ?? "";
				ui.tip(open ? (cost ? `${name} · ${cost}` : name) : null, x, y, !mode.creative && credits < cost);
				return open;
			}
			const i = pickAt(x, y);
			const o = i >= 0 ? offer(i) : null;
			ui.tip(o?.label ?? null, x, y, o?.dim);
			return o !== null;
		},
		/** The town's settings, for the town hall. */
		town: () => ({ tax, fishTax, mineTax, government, laws: [...laws], lawless: rule().lawless ?? false }),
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
			if (which === "tax") tax = v;
			else if (which === "fishTax") fishTax = v;
			else mineTax = v;
			dirty = true;
		},
		toggleLaw(id: string) {
			if (rule().lawless) return;
			if (!laws.delete(id)) laws.add(id);
			dirty = true;
		},
		/** The share of fish left in the water, for the view below. */
		fishLeft: () => hanging.reduce((m, e) => m * (e.fish ?? 1), 1),
		camera: follow,
		save: persist,
	};
};

export type Game = ReturnType<typeof createGame>;
