import { describe, expect, it } from "vitest";
import { GUIDE, HABITATS } from "@/game/fieldguide";
import { factOf } from "@/game/telescope";
import {
	comes,
	DUTCHMAN,
	dutchmanBegin,
	dutchmanLie,
	dutchmanStep,
	halfLight,
	type Haunted,
	haunt,
	HOMES,
	ISLAND,
	islandBegin,
	islandLie,
	islandStep,
	isMyth,
	KRAKEN,
	type KrakenEvent,
	krakenBegin,
	krakenCue,
	krakenDrag,
	krakenStep,
	krakenStrike,
	MONTH,
	moonOn,
	MYTH_IDS,
	MYTH_SIGHTS,
	MYTHS,
	mythOf,
	RELICS,
	SELKIE,
	selkieBegin,
	selkieStep,
	SERPENT_RUN,
	serpentBegin,
	serpentOut,
	serpentStep,
} from "@/game/myth";

/** A boat far out over deep water in the open ocean at noon on a fair day, the moon half lit. */
const open: Haunted = { depth: 110, far: 900, night: 0, moon: 0.5, storm: 0, climate: "high-seas", afloat: "boat" };
const at = (more: Partial<Haunted>): Haunted => ({ ...open, ...more });

describe("where and when each legend is met", () => {
	it("meets none of them on a fair noon by the town", () => {
		for (const id of MYTH_IDS) expect(haunt(id, at({ far: 40, depth: 30 })), id).toBe(0);
	});

	it("meets the kraken over deep water far out, at night or in a storm, and more surely with no moon", () => {
		expect(haunt("kraken", open)).toBe(0);
		expect(haunt("kraken", at({ night: 1, moon: 0 }))).toBe(1);
		expect(haunt("kraken", at({ night: 1, moon: 1 }))).toBe(0.5);
		expect(haunt("kraken", at({ storm: 0.8 }))).toBe(0.8);
		expect(haunt("kraken", at({ night: 1, depth: 60 }))).toBe(0);
		expect(haunt("kraken", at({ night: 1, far: 200 }))).toBe(0);
		// Not from a deck of the town or the land; to a swimmer or a sub, yes (it passes under).
		expect(haunt("kraken", at({ night: 1, afloat: "deck" }))).toBe(0);
		expect(haunt("kraken", at({ night: 1, afloat: "shore" }))).toBe(0);
		expect(haunt("kraken", at({ night: 1, moon: 0, afloat: "swim" }))).toBe(1);
		expect(haunt("kraken", at({ night: 1, moon: 0, afloat: "sub" }))).toBe(1);
	});

	it("meets the serpent in the half-light, not in a storm", () => {
		expect(haunt("serpent", at({ night: 0.5 }))).toBe(1);
		expect(haunt("serpent", at({ night: 0.1 }))).toBeGreaterThan(0);
		expect(haunt("serpent", at({ night: 0 }))).toBe(0);
		expect(haunt("serpent", at({ night: 1 }))).toBe(0);
		expect(haunt("serpent", at({ night: 0.5, storm: 0.8 }))).toBe(0);
		expect(haunt("serpent", at({ night: 0.5, far: 100 }))).toBe(0);
	});

	it("meets the island fish by day in fair weather, out of the cold", () => {
		expect(haunt("aspidochelone", open)).toBe(1);
		expect(haunt("aspidochelone", at({ climate: "lagoon" }))).toBe(1);
		expect(haunt("aspidochelone", at({ climate: "north-swell" }))).toBe(0);
		expect(haunt("aspidochelone", at({ night: 0.8 }))).toBe(0);
		expect(haunt("aspidochelone", at({ storm: 0.5 }))).toBe(0);
		expect(haunt("aspidochelone", at({ far: 300 }))).toBe(0);
	});

	it("meets selkies in cold and temperate water at dusk or under a bright moon, even from the town's decks", () => {
		expect(haunt("selkie", at({ night: 0.5, climate: "north-swell" }))).toBe(1);
		expect(haunt("selkie", at({ night: 0.5, far: 20, depth: 20, afloat: "deck" }))).toBe(1);
		expect(haunt("selkie", at({ night: 1, moon: 0.9 }))).toBe(0.9);
		expect(haunt("selkie", at({ night: 1, moon: 0.2 }))).toBe(0);
		expect(haunt("selkie", at({ night: 0.5, climate: "lagoon" }))).toBe(0);
		expect(haunt("selkie", at({ night: 0.5, storm: 0.6 }))).toBe(0);
		expect(haunt("selkie", at({ night: 0.5, afloat: "shore" }))).toBe(0);
	});

	it("meets the Dutchman far out in a storm, or on a night with no moon", () => {
		expect(haunt("dutchman", at({ storm: 0.7 }))).toBe(0.7);
		expect(haunt("dutchman", at({ night: 1, moon: 0.1 }))).toBe(0.7);
		expect(haunt("dutchman", at({ night: 1, moon: 0.8 }))).toBe(0);
		expect(haunt("dutchman", at({ storm: 0.7, far: 100 }))).toBe(0);
	});

	it("lights St Elmo's fire only on a boat in the heart of a storm, anywhere", () => {
		expect(haunt("stelmo", at({ storm: 0.9, far: 10, depth: 10 }))).toBe(1);
		expect(haunt("stelmo", at({ storm: 0.5 }))).toBe(0);
		expect(haunt("stelmo", at({ storm: 0.9, afloat: "deck" }))).toBe(0);
		expect(haunt("stelmo", at({ storm: 0.9, afloat: "swim" }))).toBe(0);
	});

	it("goes by a place's biome in place of its depth and distance, once a place has one", () => {
		for (const id of MYTH_IDS) expect(Array.isArray(HOMES[id]), id).toBe(true);
		const night = at({ night: 1, moon: 0, far: 10, depth: 10 });
		expect(haunt("kraken", night)).toBe(0);
		expect(haunt("kraken", { ...night, biome: HOMES.kraken[0] ?? "" })).toBe(1);
		expect(haunt("kraken", { ...at({ night: 1, moon: 0 }), biome: "a-quiet-bay" })).toBe(0);
		// The hour still has to be right.
		expect(haunt("kraken", { ...open, biome: HOMES.kraken[0] ?? "" })).toBe(0);
		// The Dutchman and the kraken keep to the ship graveyard and the maelstrom; the seals to the ice; the island fish is not met in the ice.
		expect(haunt("dutchman", { ...at({ storm: 0.8 }), biome: "graveyard" })).toBe(0.8);
		expect(haunt("selkie", { ...at({ night: 0.5 }), biome: "ice" })).toBe(1);
		expect(haunt("aspidochelone", { ...open, biome: "ice" })).toBe(0);
	});

	it("lists each for a mission: its id, name, where it is found, and the guide entry the telescope makes of it", () => {
		expect(MYTH_SIGHTS.map((one) => one.id)).toEqual(MYTH_IDS);
		for (const one of MYTH_SIGHTS) {
			expect(one.target).toBe(`guide:${one.id}`);
			expect(
				GUIDE.some((entry) => `guide:${entry.id}` === one.target),
				one.id,
			).toBe(true);
			expect(one.name.length).toBeGreaterThan(0);
			expect(one.found.length).toBeGreaterThan(0);
			if (one.relic) expect(RELICS.some((relic) => relic.id === one.relic)).toBe(true);
		}
		expect(MYTH_SIGHTS.find((one) => one.id === "kraken")?.feat?.id).toBe("feat:kraken");
		expect(MYTH_SIGHTS.find((one) => one.id === "stelmo")?.feat).toBeNull();
	});

	it("has a moon that goes from new to full and back in a month", () => {
		expect(moonOn(0)).toBeCloseTo(0);
		expect(moonOn(MONTH / 2)).toBeCloseTo(1);
		expect(moonOn(MONTH)).toBeCloseTo(0);
		expect(moonOn(MONTH + 2)).toBeCloseTo(moonOn(2));
		expect(halfLight(0)).toBe(0);
		expect(halfLight(1)).toBe(0);
		expect(halfLight(0.5)).toBe(1);
	});

	it("comes seldom: by its mean wait, and never where it does not haunt", () => {
		expect(comes("kraken", 0, 1, 0)).toBe(false);
		expect(comes("kraken", 1, 1, 0.99)).toBe(false);
		expect(comes("kraken", 1, 1, 0)).toBe(true);
		// Over a long watch the count of comings is the watch over the mean wait.
		let [seed, came] = [1, 0];
		const random = () => {
			seed = (seed * 16807) % 2147483647;
			return seed / 2147483647;
		};
		const every = mythOf("kraken")?.every ?? 0;
		for (let t = 0; t < every * 200; t++) if (comes("kraken", 1, 1, random())) came++;
		expect(came).toBeGreaterThan(150);
		expect(came).toBeLessThan(260);
	});
});

describe("what there is of them to tell", () => {
	it("gives each a name, a tradition, where it is found, Renown, and an entry in the guide under Myth", () => {
		const myth = HABITATS.find((one) => one.id === "myth");
		expect(myth?.label).toBe("Myth");
		expect([...(myth?.ids ?? [])].sort()).toEqual([...MYTH_IDS].sort());
		for (const one of MYTHS) {
			expect(one.tradition.length, one.id).toBeGreaterThan(10);
			expect(one.found.length, one.id).toBeGreaterThan(10);
			expect(one.renown, one.id).toBeGreaterThanOrEqual(60);
			expect(one.rest, one.id).toBeGreaterThan(one.every);
			const entry = GUIDE.find((g) => g.id === one.id);
			expect(entry?.title, one.id).toBe(one.name);
			// The game's voice: plain sentences, and nothing shouted.
			expect(entry?.text, one.id).not.toMatch(/[!]/);
			expect(entry?.text.length, one.id).toBeGreaterThan(200);
			// Under the telescope it is said to be a myth, not given a length.
			expect(factOf(one.id), one.id).toBe("Myth");
			expect(isMyth(one.id)).toBe(true);
		}
		expect(isMyth("whale")).toBe(false);
		// A first sight of one is worth more than anything ordinary: the least of them a storm's fire.
		expect(Math.min(...MYTHS.filter((one) => one.id !== "stelmo").map((one) => one.renown))).toBeGreaterThanOrEqual(100);
	});

	it("names what is brought away from them, each once", () => {
		expect(RELICS.map((one) => one.id).sort()).toEqual(["dutchman-lantern", "island-moss", "kraken-ring", "serpent-scale"]);
		expect(new Set(RELICS.map((one) => one.id)).size).toBe(RELICS.length);
		for (const relic of RELICS) expect(relic.text.length, relic.id).toBeGreaterThan(40);
	});
});

/** Runs a kraken on in small steps until `until` holds or `most` seconds pass; `each` is called before every step. */
const runKraken = (k: ReturnType<typeof krakenBegin>, most: number, { far = 0, way = 0, each }: { far?: number; way?: number; each?: (events: KrakenEvent[]) => void } = {}) => {
	const all: KrakenEvent[] = [];
	for (let t = 0; t < most && k.phase !== "gone"; t += 0.05) {
		const events = krakenStep(k, 0.05, far, way * 0.05);
		all.push(...events);
		each?.(events);
	}
	return all;
};

describe("a kraken's hold on a boat", () => {
	it("gives its signs in order: the boil, the arms, then one arm rearing at a time", () => {
		const k = krakenBegin();
		expect(k.phase).toBe("stir");
		expect(k.arms.every((arm) => arm.state === "under")).toBe(true);
		const events = runKraken(k, KRAKEN.stir + KRAKEN.rise + KRAKEN.between + 0.2);
		expect(events.map((e) => e.what)).toEqual(["rise", "grasp", "rear"]);
		expect(k.arms.filter((arm) => arm.state === "rearing")).toHaveLength(1);
		// Nothing lands for the whole of a rearing: that long to see it and answer.
		const cue = krakenCue(k);
		expect(cue?.closes).toBeGreaterThan(KRAKEN.rear);
		expect(cue?.opens).toBeGreaterThan(1.2);
		expect((cue?.closes ?? 0) - (cue?.opens ?? 0)).toBeGreaterThanOrEqual(1);
	});

	it("never has her at all if she is not there when it comes up", () => {
		const k = krakenBegin();
		const events = runKraken(k, 60, { far: KRAKEN.grasp + 0.5 });
		expect(events.map((e) => (e.what === "end" ? e.how : e.what))).toEqual(["escaped", "gone"]);
		expect(k.arms.every((arm) => arm.state === "under")).toBe(true);
		expect(krakenDrag(k)).toBe(1);
	});

	it("is driven off by three arms turned in their moment, and none has landed", () => {
		const k = krakenBegin();
		const events = runKraken(k, 120, {
			each: () => {
				const cue = krakenCue(k);
				if (cue && cue.opens <= 0) expect(krakenStrike(k)).toBe("hit");
			},
		});
		expect(k.end).toBe("driven");
		expect(k.struck).toBe(KRAKEN.need);
		expect(k.holding).toBe(0);
		expect(events.some((e) => e.what === "hold")).toBe(false);
		expect(k.phase).toBe("gone");
	});

	it("wastes a blow struck too soon, and leaves the arm that swung it out of place a moment", () => {
		const k = krakenBegin();
		runKraken(k, KRAKEN.stir + KRAKEN.rise + KRAKEN.between + 0.2);
		expect(krakenStrike(k)).toBe("miss");
		expect(krakenStrike(k)).toBe(null);
		expect(k.struck).toBe(0);
		// The arm still rears; a blow in its moment still turns it.
		for (let t = 0; t < KRAKEN.rear - KRAKEN.window; t += 0.05) krakenStep(k, 0.05, 0);
		expect(krakenStrike(k)).toBe("hit");
		expect(k.struck).toBe(1);
		// With nothing rearing there is nothing to strike.
		expect(krakenStrike(krakenBegin())).toBe(null);
	});

	it("rolls a boat that does nothing, with three arms across her and no sooner than a quarter of a minute after the first sign", () => {
		const k = krakenBegin();
		let [t, holds] = [0, 0];
		const kept: number[] = [];
		const events = runKraken(k, 120, {
			each: (step) => {
				t += 0.05;
				if (step.some((e) => e.what === "hold")) {
					holds++;
					kept.push(krakenDrag(k));
				}
				if (step.some((e) => e.what === "end") && k.end === "rolled") expect(t).toBeGreaterThan(15);
			},
		});
		expect(k.end).toBe("rolled");
		expect(holds).toBe(KRAKEN.roll);
		// Each arm on her takes more of her way off, and never all of it.
		expect(kept[0]).toBeGreaterThan(kept[1] as number);
		expect(Math.min(...kept)).toBeGreaterThan(0);
		expect(events.filter((e) => e.what === "rear")).toHaveLength(KRAKEN.roll);
		expect(krakenDrag(k)).toBe(1);
	});

	it("is torn free of by a boat that keeps way on", () => {
		const k = krakenBegin();
		runKraken(k, KRAKEN.stir + 0.1);
		expect(k.phase).toBe("rise");
		expect(krakenDrag(k)).toBeLessThan(0.7);
		// Half a unit a second against its hold: clear in the time it takes to drag it `tear`.
		const events = runKraken(k, KRAKEN.tear / 0.5 + 0.2, { way: 0.5 });
		expect(k.end).toBe("escaped");
		expect(k.holding).toBeLessThan(KRAKEN.roll);
		expect(events.some((e) => e.what === "end")).toBe(true);
	});

	it("gives up when every arm has had its turn", () => {
		const k = krakenBegin();
		let hit = 0;
		runKraken(k, 200, {
			each: () => {
				// Two turned and the rest left alone would roll her: turn two and let two land, then turn none.
				const cue = krakenCue(k);
				if (cue && cue.opens <= 0 && hit < 2) {
					krakenStrike(k);
					hit++;
				}
			},
		});
		expect(["rolled", "spent"]).toContain(k.end);
	});
});

describe("the island fish", () => {
	it("comes up, lies asleep, and wakes only when it has been stood on a while", () => {
		const s = islandBegin();
		expect(s.phase).toBe("rising");
		expect(islandLie(s).down).toBe(1);
		for (let t = 0; t < ISLAND.rise + 0.1; t += 0.1) islandStep(s, 0.1, false);
		expect(s.phase).toBe("asleep");
		expect(islandLie(s).down).toBe(0);
		for (let t = 0; t < 60; t += 0.1) expect(islandStep(s, 0.1, false)).toEqual([]);
		const events: string[] = [];
		for (let t = 0; t < ISLAND.patience - 1; t += 0.1) events.push(...islandStep(s, 0.1, true));
		expect(events).toEqual(["landed"]);
		expect(s.phase).toBe("asleep");
	});

	it("shudders before it dives, long enough to get off it, and then goes down slowly", () => {
		const s = islandBegin(true);
		const events: string[] = [];
		let [shook, dived] = [-1, -1];
		for (let t = 0; t < 120 && s.phase !== "gone"; t += 0.1) {
			for (const event of islandStep(s, 0.1, true)) {
				events.push(event);
				if (event === "shudder") shook = t;
				if (event === "dive") dived = t;
			}
			if (s.phase === "shudder") expect(islandLie(s).down).toBe(0);
		}
		expect(events).toEqual(["landed", "shudder", "dive", "gone"]);
		expect(dived - shook).toBeGreaterThanOrEqual(ISLAND.shudder - 0.2);
		expect(ISLAND.shudder).toBeGreaterThanOrEqual(5);
		expect(ISLAND.dive).toBeGreaterThanOrEqual(10);
		expect(islandLie(s).down).toBe(1);
	});

	it("goes down by itself in the end if nobody ever lands", () => {
		const s = islandBegin(true);
		const events: string[] = [];
		for (let t = 0; t < ISLAND.stays + ISLAND.shudder + ISLAND.dive + 5; t += 0.5) events.push(...islandStep(s, 0.5, false));
		expect(events).toEqual(["shudder", "dive", "gone"]);
		expect(s.landed).toBe(false);
	});
});

describe("the seal folk", () => {
	it("watch from a way off, and come in to whoever lies still", () => {
		const s = selkieBegin();
		const events: string[] = [];
		for (let t = 0; t < SELKIE.trust + 0.5; t += 0.1) events.push(...selkieStep(s, 0.1, SELKIE.keep * 1.5, 0));
		expect(events).toEqual(["come"]);
		// It comes close, looks for a while, and then they all go.
		for (let t = 0; t < 1; t += 0.1) events.push(...selkieStep(s, 0.1, SELKIE.close, 0));
		expect(s.phase).toBe("gaze");
		for (let t = 0; t < SELKIE.gaze + SELKIE.slip + 0.5; t += 0.1) events.push(...selkieStep(s, 0.1, SELKIE.close, 0));
		expect(events).toEqual(["come", "gaze", "met", "slip", "gone"]);
		expect(s.met).toBe(true);
	});

	it("are gone if they are run at, and are not come up to by somebody under way", () => {
		const s = selkieBegin();
		expect(selkieStep(s, 0.1, SELKIE.shy - 0.2, SELKIE.quiet + 0.5)).toEqual(["startled"]);
		expect(s.phase).toBe("slip");
		expect(s.met).toBe(false);
		const moving = selkieBegin();
		for (let t = 0; t < 60; t += 0.1) selkieStep(moving, 0.1, SELKIE.keep * 1.5, SELKIE.quiet + 0.3);
		expect(moving.phase).toBe("watch");
		// Slowly and near does not startle them.
		expect(selkieStep(selkieBegin(), 0.1, SELKIE.shy - 0.2, SELKIE.quiet * 0.5)).toEqual([]);
	});

	it("do not stay for ever", () => {
		const s = selkieBegin();
		const events: string[] = [];
		for (let t = 0; t < SELKIE.stays + SELKIE.slip + 2; t += 0.5) events.push(...selkieStep(s, 0.5, 50, 0));
		expect(events).toEqual(["slip", "gone"]);
	});
});

describe("the Flying Dutchman", () => {
	it("sails her course, and founders as she did when anything comes near her", () => {
		const s = dutchmanBegin();
		for (let t = 0; t < 30; t += 0.5) expect(dutchmanStep(s, 0.5, 40)).toEqual([]);
		expect(dutchmanLie(s)).toEqual({ down: 0, lanterns: 3 });
		expect(dutchmanStep(s, 0.5, DUTCHMAN.near - 0.1)).toEqual(["founder"]);
		// Her lanterns go out one by one as she goes down, and are the last of her.
		const lit: number[] = [];
		for (let t = 0; t < DUTCHMAN.founder + 1 && s.phase !== "gone"; t += 0.5) {
			dutchmanStep(s, 0.5, 3);
			lit.push(dutchmanLie(s).lanterns);
		}
		expect([...new Set(lit)]).toEqual([3, 2, 1, 0]);
		expect(s.phase).toBe("gone");
		expect(s.touched).toBe(false);
	});

	it("can be touched once, by a boat laid against her before she is gone", () => {
		const s = dutchmanBegin();
		expect(dutchmanStep(s, 0.1, DUTCHMAN.touch - 0.1)).toEqual(["touched", "founder"]);
		expect(dutchmanStep(s, 0.1, DUTCHMAN.touch - 0.1)).toEqual([]);
		expect(s.touched).toBe(true);
	});

	it("goes down by herself when she has sailed her time", () => {
		const s = dutchmanBegin();
		const events: string[] = [];
		for (let t = 0; t < DUTCHMAN.sails + DUTCHMAN.founder + 2; t += 0.5) events.push(...dutchmanStep(s, 0.5, 99));
		expect(events).toEqual(["founder", "gone"]);
	});
});

describe("the sea serpent", () => {
	it("comes up from under, shows its coils a while, and sounds", () => {
		const s = serpentBegin();
		expect(serpentOut(s)).toBe(0);
		const events: string[] = [];
		let last = 0;
		for (let t = 0; t < SERPENT_RUN.rise + SERPENT_RUN.shows + SERPENT_RUN.sound + 1; t += 0.25) {
			events.push(...serpentStep(s, 0.25, 30));
			// It comes out of the water and goes back into it a little at a time, never at a jump.
			expect(Math.abs(serpentOut(s) - last)).toBeLessThan(0.12);
			last = serpentOut(s);
		}
		expect(events).toEqual(["show", "sound", "gone"]);
		expect(serpentOut(s)).toBe(0);
	});

	it("counts a meeting close to only while it is showing", () => {
		const s = serpentBegin();
		expect(serpentStep(s, 0.1, 1)).toEqual([]);
		for (let t = 0; t < SERPENT_RUN.rise; t += 0.1) serpentStep(s, 0.1, 30);
		expect(s.phase).toBe("show");
		expect(serpentStep(s, 0.1, SERPENT_RUN.close - 0.5)).toEqual(["close"]);
		expect(serpentStep(s, 0.1, SERPENT_RUN.close - 0.5)).toEqual([]);
	});
});
