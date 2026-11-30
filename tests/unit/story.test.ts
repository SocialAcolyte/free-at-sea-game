import { describe, expect, it } from "vitest";
import { callingOf, TRADES } from "@/game/faces";
import { COLLAPSE, type Effect, INCIDENTS, odds } from "@/game/incidents";
import { BEATS, CAST, CHAPTERS, type Choices, lostEnding, recognition, remembered, type StoryView, wonEnding } from "@/game/story";
import { ENDING, SURVIVAL_BEATS, SURVIVAL_OPENING } from "@/game/saga";
import { RANKS } from "@/game/world";
import { seeded } from "./helpers";

/** Choices that note which keys are looked at. */
const watched = (choices: Choices, read: Set<string>): Choices =>
	new Proxy(choices, {
		get: (target, key) => {
			if (typeof key === "string") read.add(key);
			return target[key as string];
		},
	});

/** Every town the story could be shown, for one set of choices. */
const views = (choices: Choices): StoryView[] => {
	const out: StoryView[] = [];
	for (let rank = 0; rank < RANKS.length; rank++) for (const houses of [0, 3]) for (const fouled of [false, true]) for (const blockaded of [false, true]) out.push({ rank, houses, residents: RANKS[rank]?.at ?? 0, fouled, blockaded, choices });
	return out;
};

/**
 * Many games played through: the town climbs the ranks, and at each step one of the beats that is due is answered at
 * random (and, where an answer can fail, fails at random). Beats come once unless they say `again`. The same every
 * time the tests run. Used to show what can happen, and to gather every set of choices a game can come to.
 */
const playthroughs = () => {
	const next = seeded(5);
	const states = new Map<string, Choices>([["[]", {}]]);
	const told = new Set<string>();
	const finals: Choices[] = [];
	for (let run = 0; run < 400; run++) {
		const choices: Choices = {};
		const seen = new Set<string>();
		let rank = 0;
		for (let step = 0; step < 400 && rank < RANKS.length; step++) {
			const view: StoryView = { rank, houses: step === 0 ? 0 : 3, residents: RANKS[rank]?.at ?? 0, fouled: next() < 0.3, blockaded: next() < 0.2, choices };
			const due = BEATS.filter((beat) => (!seen.has(beat.id) || beat.again !== undefined) && beat.when(view));
			const beat = due[Math.floor(next() * due.length)];
			// Nothing more to tell at this rank (or one more look in case a change of water brings something on): grow.
			if (!beat || (seen.has(beat.id) && next() < 0.7)) {
				if (next() < 0.5) rank++;
				continue;
			}
			seen.add(beat.id);
			told.add(beat.id);
			const choice = beat.choices[Math.floor(next() * beat.choices.length)];
			const fails = (choice?.needs !== undefined || choice?.ifHappy === true) && next() < 0.5;
			Object.assign(choices, fails ? choice.failSet : choice?.set);
			states.set(JSON.stringify(Object.entries(choices).sort()), { ...choices });
		}
		finals.push({ ...choices });
	}
	return { states: [...states.values()], told, finals };
};
let reached: ReturnType<typeof playthroughs> | undefined;
const reachable = () => (reached ??= playthroughs());

const effectsOf = () => [...BEATS.flatMap((b) => b.choices.flatMap((c) => [c.effect, c.failed])), ...INCIDENTS.flatMap((i) => i.choices.flatMap((c) => [c.won, c.failed])), COLLAPSE].filter((e): e is Effect => e !== undefined);

describe("the beats", () => {
	it("have unique ids", () => {
		const ids = BEATS.map((b) => b.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it.each(BEATS.map((b) => [b.id, b] as const))("%s has something to say and something to answer", (_id, beat) => {
		expect(beat.choices.length).toBeGreaterThan(0);
		for (const choice of beat.choices) expect(choice.label.length).toBeGreaterThan(0);
		const { states } = reachable();
		for (const choices of states) {
			const says = typeof beat.says === "string" ? beat.says : beat.says(choices);
			expect(says.length).toBeGreaterThan(10);
			expect(says).not.toMatch(/undefined|\{/);
		}
		expect(beat.delay ?? 0).toBeGreaterThanOrEqual(0);
	});

	it("can each come up in some game", () => {
		const { told } = reachable();
		for (const beat of BEATS) expect(told.has(beat.id), `${beat.id} can never be due`).toBe(true);
	});

	it("only ever look at a choice that some beat sets", () => {
		const set = new Set(BEATS.flatMap((b) => b.choices.flatMap((c) => [...Object.keys(c.set ?? {}), ...Object.keys(c.failSet ?? {})])));
		const read = new Set<string>();
		for (const choices of reachable().states) {
			const eyes = watched(choices, read);
			for (const beat of BEATS) {
				for (const view of views(eyes)) beat.when(view);
				if (typeof beat.says !== "string") beat.says(eyes);
				for (const choice of beat.choices) choice.help?.(eyes);
			}
			for (const incident of INCIDENTS) {
				incident.unless?.(eyes);
				for (const choice of incident.choices) choice.help?.(eyes);
			}
			recognition(eyes);
			wonEnding(eyes, 1);
			lostEnding(eyes, 1, "Town", "Hungry", true);
		}
		// A Survival carried on as a town brings its own answers with it: those count as set too.
		const carried = new Set([...SURVIVAL_OPENING, ...SURVIVAL_BEATS.map((b) => b.beat), ...ENDING].flatMap((b) => b.choices.flatMap((c) => Object.keys(c.set ?? {}))));
		expect([...read].filter((key) => !set.has(key) && !carried.has(key))).toEqual([]);
		// And nothing is set that nobody ever reads.
		expect([...set].filter((key) => !read.has(key))).toEqual([]);
	});

	it("compare a choice only against values it can have", () => {
		// What each key can be set to, against what the story's own tables know how to word.
		const values = new Map<string, Set<string>>();
		for (const kept of BEATS.flatMap((b) => b.choices.flatMap((c) => [c.set, c.failSet]))) for (const [key, value] of Object.entries(kept ?? {})) values.set(key, (values.get(key) ?? new Set()).add(value));
		for (const key of ["pledge", "vane", "path"]) for (const value of values.get(key) ?? []) expect(remembered({ [key]: value }), `${key}: ${value} has no line`).toHaveLength(1);
	});

	it("remember in words whatever a card says will be remembered", () => {
		for (const beat of BEATS) for (const choice of beat.choices) if (choice.note === "Remembered") expect(remembered(choice.set ?? {}).length, `${beat.id}: ${choice.label}`).toBeGreaterThan(0);
	});

	it("call only on trades somebody in a town can have", () => {
		const trades = new Set([...Object.values(TRADES), ...Array.from({ length: 4000 }, (_, id) => callingOf(id))]);
		const needs = [...BEATS.flatMap((b) => b.choices), ...INCIDENTS.flatMap((i) => i.choices)].flatMap((c) => (c.needs ? [c.needs] : []));
		expect(needs.length).toBeGreaterThan(0);
		for (const need of needs) expect(trades.has(need), need).toBe(true);
	});

	it("say what happens when a choice that can fail does", () => {
		for (const beat of BEATS) for (const choice of beat.choices) if (choice.needs || choice.ifHappy) expect(choice.failed ?? choice.failSet, `${beat.id}: ${choice.label}`).toBeDefined();
	});

	it("never charge and pay on the same answer, and never a negative sum", () => {
		for (const beat of BEATS) {
			for (const choice of beat.choices) {
				expect((choice.cost ?? 0) >= 0 && (choice.gain ?? 0) >= 0).toBe(true);
				expect(Boolean(choice.cost) && Boolean(choice.gain)).toBe(false);
			}
		}
	});
});

describe("the paths to recognition", () => {
	const { states } = reachable();

	it.each(["law", "treaty", "defiance"])("can be won by %s", (path) => {
		expect(states.some((c) => c.path === path && c.recognised === path)).toBe(true);
	});

	it("are won only by the means of the path that was chosen", () => {
		for (const choices of states) if (choices.recognised) expect(choices.recognised, JSON.stringify(choices)).toBe(choices.path);
	});

	it("can be won in most games that reach the top, whatever was answered on the way", () => {
		const { finals } = reachable();
		const won = finals.filter((c) => c.recognised).length;
		expect(won / finals.length).toBeGreaterThan(0.5);
	});

	it("are each settled only on the path that was chosen", () => {
		const settles = BEATS.filter((b) => b.choices.some((c) => c.set?.recognised));
		expect(settles.length).toBeGreaterThanOrEqual(3);
		for (const beat of settles) {
			const by = new Set(beat.choices.flatMap((c) => (c.set?.recognised ? [c.set.recognised] : [])));
			expect(by.size, beat.id).toBe(1);
			const [path] = [...by] as [string];
			for (const other of ["law", "treaty", "defiance", ""]) {
				// A siege is only ever begun on the path of defiance.
				const due = views({ path: other, ...(other === "defiance" ? { siege: "on" } : {}) }).some((view) => beat.when(view));
				expect(due, `${beat.id} on the path of ${other || "nothing"}`).toBe(other === path);
			}
			// And never again once it is settled.
			expect(views({ path, siege: "on", recognised: path }).some((view) => beat.when(view))).toBe(false);
		}
	});

	it("word the last need by the path chosen", () => {
		expect(recognition({})).toEqual({ label: "Answer the Mainland at Town", done: false });
		expect(recognition({ path: "law" })).toEqual({ label: "Sea Court ruling", done: false });
		expect(recognition({ path: "treaty", recognised: "treaty" })).toEqual({ label: "Treaty signed", done: true });
		expect(recognition({ path: "defiance" }).label).toBe("Blockade outlasted");
	});

	it("offer the choice of path before the rank that needs it settled", () => {
		const path = BEATS.find((b) => b.id === "path");
		const at = (rank: number) => path?.when({ rank, houses: 5, residents: 500, fouled: false, blockaded: false, choices: {} });
		const asks = RANKS.findIndex((r) => r.needs.includes("recognised"));
		expect([...Array(asks).keys()].some((rank) => at(rank))).toBe(true);
	});
});

describe("chapters", () => {
	it("are one to a rank", () => {
		expect(CHAPTERS).toHaveLength(RANKS.length);
		for (const chapter of CHAPTERS) expect(chapter.title.length).toBeGreaterThan(0);
	});
});

describe("the cast", () => {
	it("have unique ids, and the visitors among them keep the same face", () => {
		const ids = Object.values(CAST).map((c) => c.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const person of Object.values(CAST)) {
			const visitor = INCIDENTS.find((i) => i.who.name === person.name);
			if (visitor) expect(visitor.who).toMatchObject({ id: person.id, job: person.job });
		}
		for (const incident of INCIDENTS) {
			const known = Object.values(CAST).find((c) => c.id === incident.who.id);
			if (known) expect(known.name).toBe(incident.who.name);
		}
	});
});

describe("endings", () => {
	it("are worded for every game that can be won", () => {
		for (const choices of reachable().states) {
			const ending = wonEnding(choices, 42);
			expect(ending.title).toMatch(/^Independence by (law|treaty|defiance)$/);
			expect(ending.lines[0]).toBe("Day 42");
			for (const line of ending.lines) expect(line).not.toMatch(/undefined|null/);
		}
		expect(wonEnding({ path: "treaty", recognised: "treaty" }, 1).title).toBe("Independence by treaty");
		expect(wonEnding({ path: "defiance", recognised: "defiance" }, 1).title).toBe("Independence by defiance");
		expect(wonEnding({}, 1).title).toBe("Independence by law");
	});

	it("say why a town was deserted", () => {
		const why = (worst: string, choices: Choices = {}, blockaded = false) => lostEnding(choices, 9, "Colony", worst, blockaded).lines[1];
		const reasons = ["Hungry", "No power", "Off the grid", "Taxes", "Tax changes", "No work", "Congestion", "Fouled water", "Oil"].map((worst) => why(worst));
		for (const reason of reasons) expect(reason).not.toBe(why("anything else"));
		expect(why("Hungry", { path: "defiance" }, true)).toBe("The blockade held longer than the town did.");
		expect(why("Hungry", { path: "law" }, true)).toBe(why("Hungry"));
		expect(lostEnding({ vane: "loan" }, 9, "Town", "", false).lines[2]).toMatch(/Vane/);
		expect(lostEnding({}, 9, "Town", "", false)).toMatchObject({ title: "Deserted", lines: ["Day 9 · reached Town", "The last household packed its boat.", "Otto Quay towed the quay back to the yard."] });
	});
});

describe("visitors", () => {
	it("have unique ids and come only to a town big enough to notice", () => {
		const ids = INCIDENTS.map((i) => i.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const incident of INCIDENTS) {
			expect(incident.from).toBeGreaterThan(0);
			expect(incident.from).toBeLessThanOrEqual(RANKS.at(-1)?.at ?? 0);
			expect(incident.choices.length).toBeGreaterThanOrEqual(2);
			expect(incident.says.length).toBeGreaterThan(10);
		}
	});

	it("say what happens when a choice that can fail does", () => {
		for (const incident of INCIDENTS) for (const choice of incident.choices) if (choice.needs || choice.ifHappy) expect(choice.failed, `${incident.id}: ${choice.label}`).toBeDefined();
	});

	it("always leave an answer that costs nothing and calls on nobody", () => {
		for (const incident of INCIDENTS)
			expect(
				incident.choices.some((c) => !c.needs && !c.cost && !c.share && !c.ifHappy),
				incident.id,
			).toBe(true);
	});

	it("charge a share of the purse between none and all of it", () => {
		for (const choice of INCIDENTS.flatMap((i) => i.choices)) {
			if (choice.share !== undefined) {
				expect(choice.share).toBeGreaterThan(0);
				expect(choice.share).toBeLessThan(1);
			}
			if (choice.cost !== undefined) expect(choice.cost).toBeGreaterThan(0);
		}
	});

	it("stop asking for tribute once the town is recognised, and leave independence to the story once a path is chosen", () => {
		const unless = (id: string, choices: Choices) => INCIDENTS.find((i) => i.id === id)?.unless?.(choices);
		expect(unless("tribute", {})).toBe(false);
		expect(unless("tribute", { recognised: "law" })).toBe(true);
		expect(unless("independence", {})).toBe(false);
		expect(unless("independence", { path: "treaty" })).toBe(true);
	});

	it("lend a hand where the story went that way", () => {
		const help = (id: string, label: string, choices: Choices) =>
			INCIDENTS.find((i) => i.id === id)
				?.choices.find((c) => c.label === label)
				?.help?.(choices);
		expect(help("tribute", "Cite the law of the sea", { path: "law" })).toBe(2);
		expect(help("tribute", "Cite the law of the sea", { path: "treaty" })).toBe(0);
		expect(help("tribute", "Talk them down", { path: "treaty" })).toBe(2);
		expect(help("reef", "Publish our survey", { pledge: "kept" })).toBe(3);
		expect(help("reef", "Publish our survey", { pledge: "broken" })).toBe(-1);
		expect(help("reef", "Publish our survey", {})).toBe(0);
	});
});

describe("the odds", () => {
	it("start at one in five with nobody of the trade, and rise with each", () => {
		expect(odds(0)).toBeCloseTo(0.2);
		for (let n = 0; n < 4; n++) expect(odds(n + 1)).toBeGreaterThan(odds(n));
	});

	it("are never a certainty, and never below nothing", () => {
		expect(odds(100)).toBe(0.92);
		// Help from the story can be negative: with nobody of the trade that takes the count under zero.
		expect(odds(-1)).toBeGreaterThanOrEqual(0);
	});
});

describe("what hangs over a town", () => {
	it("lasts a while, has a name, and multiplies by something above nothing", () => {
		for (const effect of effectsOf()) {
			expect(effect.label.length).toBeGreaterThan(0);
			expect(effect.seconds).toBeGreaterThan(0);
			for (const factor of [effect.income, effect.fish, effect.exports]) if (factor !== undefined) expect(factor).toBeGreaterThan(0);
			if (effect.mood !== undefined) expect(Math.abs(effect.mood)).toBeLessThanOrEqual(0.2);
		}
	});

	it("says in its label what it does to the ports, when it says a figure at all", () => {
		for (const effect of effectsOf()) {
			const said = /ports paid ([+−])(\d+)%/.exec(effect.label);
			if (said) expect(effect.exports).toBeCloseTo(1 + (said[1] === "+" ? 1 : -1) * (Number(said[2]) / 100));
			const fish = /fish ([+−])(\d+)%/.exec(effect.label);
			if (fish) expect(effect.fish).toBeCloseTo(1 + (fish[1] === "+" ? 1 : -1) * (Number(fish[2]) / 100));
			const income = /income ([+−])(\d+)%/.exec(effect.label);
			if (income) expect(effect.income).toBeCloseTo(1 + (income[1] === "+" ? 1 : -1) * (Number(income[2]) / 100));
		}
	});
});
