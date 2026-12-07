/**
 * The sea's legends as plain rules: which there are and whose stories they come from, where and when each is met
 * (`haunt`), how seldom, and how each meeting runs from its first sign to its end. Nothing here draws or sounds:
 * mythmodels.ts models them and mythworld.ts puts them in the sea and reads these.
 *
 * Every one of them is a story sailors really told, and is met the way the story has it: the kraken by its arms
 * round a boat in the dark, the serpent as a line of arches at dusk, the island that is a fish by landing on it.
 * A meeting is always given time to be read: a sign first, then the thing itself, and nothing that ends a game.
 */

export type MythId = "kraken" | "serpent" | "aspidochelone" | "selkie" | "dutchman" | "stelmo";

export interface Myth {
	id: MythId;
	name: string;
	/** Whose story it is. */
	tradition: string;
	/** Where and when it is met, in a line: for a mission's words, a harbour's talk. */
	found: string;
	/** Renown for the first sight of it, and for the most that can be had of the meeting (a kraken driven off, the island landed on). */
	renown: number;
	feat: { renown: number; label: string } | null;
	/** What is brought away from the best of the meeting: a thing no shop sells, kept in the save by its id. */
	relic: { id: string; name: string; text: string } | null;
	/**
	 * The mean wait for it, seconds of the game's clock, while everything it needs holds (a colonist's night is 130 s, dusk
	 * and dawn 70 s between them, daylight 126 s: a kraken is met about one night in three spent far out over deep water);
	 * and how long after a meeting before another.
	 */
	every: number;
	rest: number;
}

export const MYTHS: readonly Myth[] = [
	{
		id: "kraken",
		name: "Kraken",
		tradition: "Norway and Iceland: the sagas' hafgufa, and Bishop Pontoppidan's kraken of 1752",
		found: "Over deep water far from any town, at night or in a storm",
		renown: 150,
		feat: { renown: 250, label: "The kraken driven off" },
		relic: { id: "kraken-ring", name: "Sucker ring", text: "A hoop of horn as wide as a plate, toothed all round its inner edge: cut from an arm that came over the rail." },
		every: 240,
		rest: 900,
	},
	{
		id: "serpent",
		name: "Sea serpent",
		tradition: "The Norse Jörmungandr and the sea-orm of the northern coasts; the Leviathan of Job",
		found: "On open water at dusk and at first light, crossing the horizon",
		renown: 120,
		feat: { renown: 120, label: "The serpent alongside" },
		relic: { id: "serpent-scale", name: "Serpent's scale", text: "A scale as broad as a shield, green-black and thin as horn, left turning in the water where it went down." },
		every: 150,
		rest: 600,
	},
	{
		id: "aspidochelone",
		name: "Island fish",
		tradition: "The Greek Physiologus' aspidochelone; Saint Brendan's Jasconius; the zaratan of Sinbad's first voyage",
		found: "In warm and temperate seas far out, by day and in fair weather",
		renown: 150,
		feat: { renown: 200, label: "Stood on the island fish" },
		relic: { id: "island-moss", name: "Back moss", text: "A turf of salt grass and old barnacle from a back that had lain still long enough to grow trees." },
		every: 400,
		rest: 1200,
	},
	{
		id: "selkie",
		name: "Selkie",
		tradition: "Orkney, Shetland, the Faroes and the west of Ireland: the seal folk",
		found: "In cold and temperate water at dusk and under a bright moon, when the sea is quiet",
		renown: 100,
		feat: { renown: 150, label: "A selkie held your eye" },
		relic: null,
		every: 150,
		rest: 500,
	},
	{
		id: "dutchman",
		name: "Flying Dutchman",
		tradition: "Dutch and English sailors of the Cape run, from the 1700s",
		found: "Far out in a storm, or on a night with no moon",
		renown: 150,
		feat: { renown: 250, label: "Laid alongside the Dutchman" },
		relic: { id: "dutchman-lantern", name: "Stern lantern", text: "A ship's lantern of green horn and brass. It is cold, and it has never needed filling." },
		every: 120,
		rest: 1200,
	},
	{
		id: "stelmo",
		name: "St Elmo's fire",
		tradition: "Mediterranean sailors: the corposant, Saint Erasmus's light",
		found: "On a masthead in the heart of a storm",
		renown: 60,
		feat: null,
		relic: null,
		every: 20,
		rest: 240,
	},
];
export const MYTH_IDS = MYTHS.map((one) => one.id);
export const mythOf = (id: string) => MYTHS.find((one) => one.id === id);
/** Whether a field guide's entry is a legend's. */
export const isMyth = (id: string): id is MythId => MYTHS.some((one) => one.id === id);
/** What can be brought away from them, by id. */
export const RELICS = MYTHS.flatMap((one) => (one.relic ? [{ ...one.relic, from: one.id }] : []));

// ── Where and when ─────────────────────────────────────────────────────────────────────────────────────────────

/** What a legend goes by: the place and the hour, as the game can say them of whoever might meet it. */
export interface Haunted {
	/** How deep the sea is there, metres. */
	depth: number;
	/** How far from home (where the game began), metres. */
	far: number;
	/** 0 day to 1 night. */
	night: number;
	/** How much of the moon is lit, 0 new to 1 full. */
	moon: number;
	/** 0 fair to 1 the heart of a storm. */
	storm: number;
	/** The climate's id: "lagoon", "high-seas", "north-swell". */
	climate: string;
	/** Where whoever is there is: at a boat's helm, in the water, down in a sub, on a deck of the town, or on the land. */
	afloat: "boat" | "swim" | "sub" | "deck" | "shore";
	/** The biome's id, once the world has biomes: with it, a legend's place is its biome and not the depth and distance. */
	biome?: string;
}

/** The moon: a month of eight of the game's days. How much of it is lit on a day, 0 new to 1 full. */
export const MONTH = 8;
export const moonOn = (day: number) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (((day % MONTH) + MONTH) % MONTH)) / MONTH);

/** The half-light: 1 in the middle of dusk or dawn, less toward either end of them, 0 in full day or night. */
export const halfLight = (night: number) => (night > 0.02 && night < 0.97 ? Math.max(0.4, 1 - Math.abs(night - 0.5) / 0.38) : 0);

/**
 * The biomes each keeps to, by id (biomes.ts: the natural seas `blue`, `seas`, `ice`, `kelp`, and every mythical one,
 * `maelstrom`, `graveyard`, `drift`, `glow`, `drowned`, `cathedral`): read instead of the depth and the distance once a
 * place says which biome it is. The coasts, the lake and the stone forest keep none. St Elmo's fire keeps to none: it
 * is the storm's, wherever the storm is.
 */
export const HOMES: Record<MythId, readonly string[]> = {
	kraken: ["maelstrom", "graveyard", "drowned", "blue", "seas"],
	serpent: ["seas", "blue", "maelstrom", "drowned", "cathedral"],
	aspidochelone: ["blue", "drift", "glow", "seas"],
	selkie: ["ice", "cathedral", "kelp"],
	dutchman: ["graveyard", "maelstrom", "seas"],
	stelmo: [],
};

/**
 * Every legend as a mission can ask for it (missions.ts on the villages branch): its id and name, where and when it
 * is met in a line, the biomes it keeps to, and what a mission can want of it. `target` is what the magnifying glass
 * (or the bare eye) enters it as, `guide:<id>`, for an `observe` objective; `feat` is the Save's `feat:<id>`, set once
 * the meeting has been had to the full; `relic` is what is brought away from that, if anything.
 */
export const MYTH_SIGHTS = MYTHS.map((one) => ({
	id: one.id,
	name: one.name,
	found: one.found,
	biomes: HOMES[one.id],
	target: `guide:${one.id}`,
	feat: one.feat ? { id: `feat:${one.id}`, label: one.feat.label } : null,
	relic: one.relic?.id ?? null,
}));

/** The place: deep enough, far enough, the right sea. */
const place = (id: MythId, at: Haunted): boolean => {
	if (id === "stelmo") return true;
	if (at.biome !== undefined) return HOMES[id].includes(at.biome);
	switch (id) {
		case "kraken":
			return at.depth >= 90 && at.far >= 400;
		case "serpent":
			return at.depth >= 50 && at.far >= 200;
		case "aspidochelone":
			return at.depth >= 70 && at.far >= 500 && at.climate !== "north-swell";
		case "selkie":
			return at.climate !== "lagoon";
		case "dutchman":
			return at.far >= 400;
	}
};
/** The hour and the weather, 0 (not now) to 1. */
const hour = (id: MythId, at: Haunted): number => {
	switch (id) {
		case "kraken":
			return Math.max(at.night >= 0.6 ? 0.5 + 0.5 * (1 - at.moon) : 0, at.storm >= 0.5 ? at.storm : 0);
		case "serpent":
			return at.storm < 0.6 ? halfLight(at.night) : 0;
		case "aspidochelone":
			return at.night < 0.35 && at.storm < 0.25 ? 1 : 0;
		case "selkie":
			return at.storm < 0.3 ? Math.max(halfLight(at.night), at.night >= 0.6 && at.moon >= 0.6 ? at.moon : 0) : 0;
		case "dutchman":
			return Math.max(at.storm >= 0.5 ? at.storm : 0, at.night >= 0.7 && at.moon <= 0.25 ? 0.7 : 0);
		case "stelmo":
			return at.storm >= 0.7 ? 1 : 0;
	}
};
/** Who it shows itself to: the kraken and the fire want a boat; the rest are met from a boat or the water, and the seals from a deck too. */
const witness = (id: MythId, at: Haunted): boolean => {
	if (at.afloat === "shore") return false;
	if (id === "stelmo") return at.afloat === "boat";
	if (id === "kraken") return at.afloat === "boat" || at.afloat === "swim" || at.afloat === "sub";
	if (id === "selkie") return true;
	return at.afloat !== "deck";
};

/**
 * Whether a legend haunts a place and an hour, and how strongly: 0 (it is not met here now) to 1. Every one of them
 * is brought on through this and nothing else, so what they key off can be changed here alone: a place's biome is
 * read in place of its depth and distance as soon as the world says what biome it is.
 */
export const haunt = (id: MythId, at: Haunted): number => (place(id, at) && witness(id, at) ? Math.min(1, Math.max(0, hour(id, at))) : 0);

/** Whether a legend that haunts with strength `weight` comes in this step of `dt` seconds: `chance` is a number from 0 to 1 drawn for it. */
export const comes = (id: MythId, weight: number, dt: number, chance: number) => weight > 0 && chance < (weight * dt) / (mythOf(id)?.every ?? 600);

// ── The kraken ─────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The kraken's hold on a boat. The sea boils where it is coming up (`stir` seconds: the time to run, for it comes on
 * under the water no faster than `chase`), and if she is within `grasp` of it when it is up, it has her by the keel:
 * that takes `keel` of her way off. The arms come up in a ring round her (`rise`), and then one arm at a time rears
 * back (`rear`: the sign) and comes down across her. A blow as it comes down (the last `window` seconds of the
 * rearing) turns it; one that lands holds her, and each arm holding takes `drag` more of her way off. `need` arms
 * turned and it lets go; `roll` arms on her and she is rolled over (nobody is lost by it: she is righted like any
 * boat). A boat that keeps way on and drags it `tear` through the water tears free of it.
 */
export const KRAKEN = { stir: 7, chase: 1.1, grasp: 1.3, rise: 4.5, arms: 8, rear: 2.4, window: 0.75, fall: 0.35, between: 1.1, keel: 0.42, drag: 0.16, need: 3, roll: 3, tear: 2.4, sink: 6, miss: 0.4, pass: 26 } as const;

export type ArmState = "under" | "up" | "rearing" | "holding" | "struck" | "down";
export interface Kraken {
	phase: "stir" | "rise" | "grasp" | "sink" | "gone";
	/** Seconds in this phase. */
	since: number;
	arms: { state: ArmState; since: number }[];
	/** The arm that is rearing now, or -1. */
	rearing: number;
	/** Seconds until the next arm rears. */
	next: number;
	struck: number;
	holding: number;
	/** How far she has dragged it since it took hold, world units. */
	torn: number;
	/** How it ended, once it has. */
	end: "driven" | "rolled" | "escaped" | "spent" | null;
	/** Until a wasted blow's arm is back, seconds. */
	locked: number;
}
export type KrakenEvent = { what: "rise" } | { what: "grasp" } | { what: "rear"; arm: number } | { what: "hold"; arm: number } | { what: "struck"; arm: number } | { what: "end"; how: NonNullable<Kraken["end"]> } | { what: "gone" };

export const krakenBegin = (): Kraken => ({ phase: "stir", since: 0, arms: Array.from({ length: KRAKEN.arms }, () => ({ state: "under" as ArmState, since: 0 })), rearing: -1, next: 0, struck: 0, holding: 0, torn: 0, end: null, locked: 0 });

/** Sends every arm down and ends it. */
const letGo = (k: Kraken, how: NonNullable<Kraken["end"]>, events: KrakenEvent[]) => {
	if (k.end) return;
	k.end = how;
	k.phase = "sink";
	k.since = 0;
	k.rearing = -1;
	for (const arm of k.arms) if (arm.state !== "under" && arm.state !== "down") Object.assign(arm, { state: arm.state === "struck" ? "struck" : "down", since: arm.state === "struck" ? arm.since : 0 });
	events.push({ what: "end", how });
};

/**
 * Moves the kraken's hold on by `dt` seconds. `far` is how far the boat is from its middle, world units, and `way`
 * how far she has gone in the step. Returns what happened in the step, in order.
 */
export const krakenStep = (k: Kraken, dt: number, far: number, way = 0): KrakenEvent[] => {
	const events: KrakenEvent[] = [];
	if (k.phase === "gone") return events;
	k.since += dt;
	k.locked = Math.max(0, k.locked - dt);
	for (const arm of k.arms) arm.since += dt;
	if (k.phase === "rise" || k.phase === "grasp") {
		k.torn += Math.max(0, way);
		if (k.torn >= KRAKEN.tear || far > KRAKEN.grasp * 3) letGo(k, "escaped", events);
	}
	if (k.phase === "stir" && k.since >= KRAKEN.stir) {
		// She was not there when it came up: it goes back down, and nothing of it is seen.
		if (far > KRAKEN.grasp) letGo(k, "escaped", events);
		else {
			k.phase = "rise";
			k.since = 0;
			// They come up one after another round the ring.
			k.arms.forEach((arm, n) => Object.assign(arm, { state: "up", since: (-n * KRAKEN.rise * 0.45) / KRAKEN.arms }));
			events.push({ what: "rise" });
		}
	} else if (k.phase === "rise" && k.since >= KRAKEN.rise) {
		k.phase = "grasp";
		k.since = 0;
		k.next = KRAKEN.between;
		events.push({ what: "grasp" });
	} else if (k.phase === "grasp") {
		const rearing = k.arms[k.rearing];
		if (rearing && rearing.state === "rearing" && rearing.since >= KRAKEN.rear + KRAKEN.fall) {
			// Nothing turned it: it is on her.
			Object.assign(rearing, { state: "holding", since: 0 });
			events.push({ what: "hold", arm: k.rearing });
			k.holding++;
			k.rearing = -1;
			k.next = KRAKEN.between;
			if (k.holding >= KRAKEN.roll) letGo(k, "rolled", events);
		} else if (k.rearing < 0) {
			k.next -= dt;
			if (k.next <= 0) {
				// The arms take their turns from opposite sides of the ring, not round it in order.
				const order = [0, 4, 2, 6, 1, 5, 3, 7];
				const pick = order.find((n) => k.arms[n]?.state === "up");
				const arm = pick === undefined ? undefined : k.arms[pick];
				if (pick === undefined || !arm) letGo(k, "spent", events);
				else {
					Object.assign(arm, { state: "rearing", since: 0 });
					k.rearing = pick;
					events.push({ what: "rear", arm: pick });
				}
			}
		}
	} else if (k.phase === "sink" && k.since >= KRAKEN.sink) {
		k.phase = "gone";
		events.push({ what: "gone" });
	}
	return events;
};

/** The moment to strike the arm that is rearing: seconds from now until it opens and until it closes; null with no arm rearing. */
export const krakenCue = (k: Kraken): { opens: number; closes: number } | null => {
	const arm = k.arms[k.rearing];
	if (k.phase !== "grasp" || !arm || arm.state !== "rearing") return null;
	return { opens: KRAKEN.rear - KRAKEN.window - arm.since, closes: KRAKEN.rear + KRAKEN.fall - arm.since };
};

/**
 * A blow at the rearing arm. In its moment (a tenth of a second's grace either side) the arm is turned, "hit"; out of
 * it the blow is wasted, "miss", and the arm that swung it is out of place a moment. Null when there is nothing to
 * strike or the last wasted blow is not yet recovered from.
 */
export const krakenStrike = (k: Kraken, events: KrakenEvent[] = []): "hit" | "miss" | null => {
	const cue = krakenCue(k);
	if (!cue || k.locked > 0) return null;
	if (cue.opens > 0.1 || cue.closes < -0.1) {
		k.locked = KRAKEN.miss;
		return "miss";
	}
	const arm = k.arms[k.rearing];
	if (arm) Object.assign(arm, { state: "struck", since: 0 });
	events.push({ what: "struck", arm: k.rearing });
	k.struck++;
	k.rearing = -1;
	k.next = KRAKEN.between;
	if (k.struck >= KRAKEN.need) letGo(k, "driven", events);
	return "hit";
};

/** How much of her way a boat in its hold keeps: all of it until it has her, and less for every arm across her. */
export const krakenDrag = (k: Kraken | null) => (k && (k.phase === "rise" || k.phase === "grasp") ? Math.max(0.1, 1 - KRAKEN.keel - KRAKEN.drag * k.holding) : 1);

// ── The island fish ────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The island that is a fish. It lies asleep with its back out. Stood on (or with a boat against it) for `patience`
 * seconds it wakes: the back shudders for `shudder` seconds (the sign: time to get off, or to hold on to the boat),
 * and then it goes down over `dive` seconds, slowly, and whoever is on it is left swimming.
 */
export const ISLAND = { patience: 16, shudder: 7, dive: 16, stays: 600, rise: 30 } as const;
export interface Island {
	phase: "rising" | "asleep" | "shudder" | "dive" | "gone";
	since: number;
	/** Seconds it has been stood on, so far. */
	borne: number;
	landed: boolean;
}
export type IslandEvent = "landed" | "shudder" | "dive" | "gone";
export const islandBegin = (risen = false): Island => ({ phase: risen ? "asleep" : "rising", since: 0, borne: 0, landed: false });
/** Moves it on. `on` is whether anyone stands on it or lies against it just now; `left` whether everyone has gone far off (it goes back down unseen). */
export const islandStep = (s: Island, dt: number, on: boolean): IslandEvent[] => {
	const events: IslandEvent[] = [];
	if (s.phase === "gone") return events;
	s.since += dt;
	if (s.phase === "rising" && s.since >= ISLAND.rise) Object.assign(s, { phase: "asleep", since: 0 });
	else if (s.phase === "asleep") {
		if (on) {
			if (!s.landed) {
				s.landed = true;
				events.push("landed");
			}
			s.borne += dt;
		}
		if (s.borne >= ISLAND.patience || s.since >= ISLAND.stays) {
			Object.assign(s, { phase: "shudder", since: 0 });
			events.push("shudder");
		}
	} else if (s.phase === "shudder" && s.since >= ISLAND.shudder) {
		Object.assign(s, { phase: "dive", since: 0 });
		events.push("dive");
	} else if (s.phase === "dive" && s.since >= ISLAND.dive) {
		Object.assign(s, { phase: "gone", since: 0 });
		events.push("gone");
	}
	return events;
};
/** How far under its resting height the back is, as a share of the way down (0 afloat, 1 gone), and how hard it shakes (0 to 1). */
export const islandLie = (s: Island) => {
	const ease = (u: number) => u * u * (3 - 2 * u);
	const u = Math.min(1, s.since / (s.phase === "dive" ? ISLAND.dive : s.phase === "rising" ? ISLAND.rise : 1));
	return { down: s.phase === "gone" ? 1 : s.phase === "dive" ? ease(u) : s.phase === "rising" ? 1 - ease(u) : 0, shake: s.phase === "shudder" ? Math.min(1, s.since / 1.5) : s.phase === "dive" ? Math.max(0, 1 - s.since / 3) : 0 };
};

// ── The seal folk ──────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Selkies. They stand in the water and watch from `keep` off. Come at faster than `quiet` within `shy`, they are
 * gone. Lie still within `near` for `trust` seconds and one of them comes in to `close`, stands high out of the
 * water and holds the watcher's eye for `gaze` seconds; then they all go down together.
 */
export const SELKIE = { keep: 3.2, shy: 2.4, quiet: 0.25, near: 6, trust: 9, close: 0.9, gaze: 7, stays: 150, slip: 4 } as const;
export interface Selkies {
	phase: "watch" | "come" | "gaze" | "slip" | "gone";
	since: number;
	still: number;
	met: boolean;
}
export type SelkieEvent = "come" | "gaze" | "met" | "startled" | "slip" | "gone";
export const selkieBegin = (): Selkies => ({ phase: "watch", since: 0, still: 0, met: false });
/** Moves them on: `far` is how far the watcher is from the nearest of them, `speed` how fast the watcher moves, world units a second. */
export const selkieStep = (s: Selkies, dt: number, far: number, speed: number): SelkieEvent[] => {
	const events: SelkieEvent[] = [];
	if (s.phase === "gone") return events;
	s.since += dt;
	const slip = (why: SelkieEvent) => {
		Object.assign(s, { phase: "slip", since: 0 });
		events.push(why);
	};
	if (s.phase !== "slip" && far < SELKIE.shy && speed > SELKIE.quiet) slip("startled");
	else if (s.phase === "watch") {
		s.still = far < SELKIE.near && speed <= SELKIE.quiet ? s.still + dt : Math.max(0, s.still - dt * 2);
		if (s.still >= SELKIE.trust) {
			Object.assign(s, { phase: "come", since: 0 });
			events.push("come");
		} else if (s.since >= SELKIE.stays) slip("slip");
	} else if (s.phase === "come" && far <= SELKIE.close + 0.15) {
		Object.assign(s, { phase: "gaze", since: 0 });
		events.push("gaze");
	} else if (s.phase === "come" && s.since > 40) slip("slip");
	else if (s.phase === "gaze" && s.since >= SELKIE.gaze) {
		s.met = true;
		events.push("met");
		slip("slip");
	} else if (s.phase === "slip" && s.since >= SELKIE.slip) {
		Object.assign(s, { phase: "gone", since: 0 });
		events.push("gone");
	}
	return events;
};

// ── The Flying Dutchman ────────────────────────────────────────────────────────────────────────────────────────

/**
 * The Dutchman sails her course, into the wind, for `sails` seconds, or until something comes within `near` of her;
 * then she founders as she did: down by the head over `founder` seconds with every sail set, her lanterns the last
 * of her. Whoever lays a boat within `touch` of her before she is gone has touched her, once.
 */
export const DUTCHMAN = { sails: 150, near: 4.5, touch: 1.6, founder: 24, speed: 0.42 } as const;
export interface Dutchman {
	phase: "sail" | "founder" | "gone";
	since: number;
	touched: boolean;
}
export type DutchmanEvent = "founder" | "touched" | "gone";
export const dutchmanBegin = (): Dutchman => ({ phase: "sail", since: 0, touched: false });
export const dutchmanStep = (s: Dutchman, dt: number, far: number): DutchmanEvent[] => {
	const events: DutchmanEvent[] = [];
	if (s.phase === "gone") return events;
	s.since += dt;
	if (!s.touched && far <= DUTCHMAN.touch) {
		s.touched = true;
		events.push("touched");
	}
	if (s.phase === "sail" && (far <= DUTCHMAN.near || s.since >= DUTCHMAN.sails)) {
		Object.assign(s, { phase: "founder", since: 0 });
		events.push("founder");
	} else if (s.phase === "founder" && s.since >= DUTCHMAN.founder) {
		Object.assign(s, { phase: "gone", since: 0 });
		events.push("gone");
	}
	return events;
};
/** How far down she is, 0 afloat to 1 under; and how many of her three lanterns still burn. */
export const dutchmanLie = (s: Dutchman) => {
	const u = s.phase === "gone" ? 1 : s.phase === "founder" ? Math.min(1, s.since / DUTCHMAN.founder) : 0;
	return { down: u * u * (3 - 2 * u), lanterns: s.phase === "sail" ? 3 : u < 0.35 ? 3 : u < 0.6 ? 2 : u < 0.85 ? 1 : 0 };
};

// ── The serpent ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The serpent's passage: it comes up (`rise` seconds), goes its way with its coils out for `shows` seconds, and
 * sounds (`sound` seconds). `beside` is how far off a boat's beam it runs when it comes alongside, and `off` how far
 * out it crosses when it only crosses the horizon; `speed` is its own, world units a second.
 */
export const SERPENT_RUN = { rise: 7, shows: 46, sound: 9, beside: 1.5, off: 16, speed: 0.55, close: 5 } as const;
export interface Serpent {
	phase: "rise" | "show" | "sound" | "gone";
	since: number;
	/** Whether anyone has been close to it while its head was out. */
	close: boolean;
}
export type SerpentEvent = "show" | "close" | "sound" | "gone";
export const serpentBegin = (): Serpent => ({ phase: "rise", since: 0, close: false });
export const serpentStep = (s: Serpent, dt: number, far: number): SerpentEvent[] => {
	const events: SerpentEvent[] = [];
	if (s.phase === "gone") return events;
	s.since += dt;
	if (s.phase === "show" && !s.close && far <= SERPENT_RUN.close) {
		s.close = true;
		events.push("close");
	}
	if (s.phase === "rise" && s.since >= SERPENT_RUN.rise) {
		Object.assign(s, { phase: "show", since: 0 });
		events.push("show");
	} else if (s.phase === "show" && s.since >= SERPENT_RUN.shows) {
		Object.assign(s, { phase: "sound", since: 0 });
		events.push("sound");
	} else if (s.phase === "sound" && s.since >= SERPENT_RUN.sound) {
		Object.assign(s, { phase: "gone", since: 0 });
		events.push("gone");
	}
	return events;
};
/** How far out of the water its coils stand, 0 to 1. */
export const serpentOut = (s: Serpent) => {
	const ease = (u: number) => u * u * (3 - 2 * u);
	return s.phase === "show" ? 1 : s.phase === "rise" ? ease(Math.min(1, s.since / SERPENT_RUN.rise)) : s.phase === "sound" ? 1 - ease(Math.min(1, s.since / SERPENT_RUN.sound)) : 0;
};
