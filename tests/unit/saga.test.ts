import { describe, expect, it } from "vitest";
import {
	actGoals,
	ENDING_FROM,
	endingCounts,
	CLOSING_LINE,
	CREDITS_PER_ITEM,
	due,
	ENDING,
	endingWaits,
	ITEMS,
	type ItemId,
	itemIn,
	LARGE_BASE,
	levelOf,
	levelProgress,
	materialsFor,
	MAX_LEVEL,
	mayorOpening,
	named,
	nextSagaBeat,
	NIGHT_LINES,
	SAGA_ACTS,
	SAGA_CAST,
	sagaAct,
	sagaComplete,
	sagaRemembered,
	type SagaView,
	soldBetween,
	START,
	statsAt,
	SURVIVAL_BEATS,
	SURVIVAL_OPENING,
	survivalEnding,
	survivorDetail,
	UNLOCK_AT,
	unlockedBetween,
	UNLOCKS,
	WATCH_LINES,
	worth,
	XP,
	XP_AT_MAX,
	xpFor,
} from "@/game/saga";
import { SEABED } from "@/game/seabed";
import type { Beat, Choices } from "@/game/story";
import { BUILDS, MAPS, PLATFORMS } from "@/game/world";
import { seeded, sum } from "./helpers";

const FIRSTS = ["dive", "ashore", "shark", "dolphin", "hurt", "resident", "storm", "base", "lane"];
const ITEM_IDS = Object.keys(ITEMS) as ItemId[];
/** Everything the Supplier sells a survivor, by the id its bill is drawn up under. */
const SOLD = [...BUILDS.map((b) => b.id), ...PLATFORMS.map((p) => p.id), ...SEABED.map((s) => s.id), "upper", "lower", "dome", "base", "lane"];
const text = (beat: Beat, choices: Choices = {}) => (typeof beat.says === "string" ? beat.says : beat.says(choices));
const everything = (choices: Choices = {}): SagaView => ({ level: MAX_LEVEL, night: 10000, residents: 10000, platforms: 10000, bases: 100, firsts: FIRSTS, choices });
const allCards = (): Beat[] => [...SURVIVAL_OPENING, ...SURVIVAL_BEATS.map((b) => b.beat), ...ENDING];
const list = (v: string | readonly string[] | undefined) => (v === undefined ? [] : typeof v === "string" ? [v] : [...v]);

/** One run through the whole of Survival with nothing held back, answering every card as `pick` says. */
const play = (pick: (n: number) => number) => {
	const seen = new Set<string>();
	const choices: Choices = {};
	const order: string[] = [];
	const answer = (beat: Beat) => {
		const choice = beat.choices[pick(beat.choices.length)];
		Object.assign(choices, choice?.set);
		seen.add(beat.id);
		order.push(beat.id);
	};
	for (const beat of SURVIVAL_OPENING) answer(beat);
	for (let guard = 0; guard <= SURVIVAL_BEATS.length; guard++) {
		const next = nextSagaBeat(everything(choices), seen);
		if (!next) break;
		answer(next.beat);
	}
	for (const beat of ENDING) answer(beat);
	return { seen, choices, order };
};
let played: ReturnType<typeof play>[] | undefined;
/** Many runs, each answering at random (the same every time the tests run). */
const runs = () => {
	if (played) return played;
	const next = seeded(11);
	played = [play(() => 0), play((n) => n - 1), ...Array.from({ length: 300 }, () => play((n) => Math.floor(next() * n)))];
	return played;
};

describe("levels", () => {
	it("start at 1 with nothing and end at 100", () => {
		expect(xpFor(1)).toBe(0);
		expect(xpFor(MAX_LEVEL)).toBe(XP_AT_MAX);
		expect(levelOf(0)).toBe(1);
		expect(levelOf(XP_AT_MAX)).toBe(MAX_LEVEL);
		expect(levelOf(XP_AT_MAX * 10)).toBe(MAX_LEVEL);
		expect(levelOf(-5)).toBe(1);
	});

	it("each cost more than the one before", () => {
		for (let n = 2; n <= MAX_LEVEL; n++) expect(xpFor(n), `level ${n}`).toBeGreaterThan(xpFor(n - 1));
		for (let n = 3; n <= MAX_LEVEL; n++) expect(xpFor(n) - xpFor(n - 1)).toBeGreaterThanOrEqual(xpFor(n - 1) - xpFor(n - 2) - 1);
	});

	it("are reached at exactly the experience they are said to take", () => {
		for (let n = 1; n <= MAX_LEVEL; n++) {
			expect(levelOf(xpFor(n)), `level ${n}`).toBe(n);
			if (n > 1) expect(levelOf(xpFor(n) - 1), `one short of level ${n}`).toBe(n - 1);
		}
	});

	it("match the table written above them", () => {
		const table: [number, number][] = [
			[2, 11],
			[5, 84],
			[10, 285],
			[20, 874],
			[30, 1649],
			[40, 2571],
			[50, 3621],
			[60, 4785],
			[70, 6051],
			[80, 7413],
			[90, 8865],
			[100, 10400],
		];
		for (const [level, xp] of table) expect(xpFor(level), `level ${level}`).toBe(xp);
	});

	it("clamp a level asked for off either end", () => {
		expect(xpFor(0)).toBe(0);
		expect(xpFor(-3)).toBe(0);
		expect(xpFor(MAX_LEVEL + 50)).toBe(XP_AT_MAX);
		expect(xpFor(10.9)).toBe(xpFor(10));
	});

	it("show progress through a level from none to all of it", () => {
		for (let xp = 0; xp <= XP_AT_MAX + 50; xp += 37) {
			const p = levelProgress(xp);
			expect(p).toBeGreaterThanOrEqual(0);
			expect(p).toBeLessThanOrEqual(1);
		}
		expect(levelProgress(xpFor(7))).toBe(0);
		expect(levelProgress(XP_AT_MAX)).toBe(1);
		expect(levelProgress((xpFor(40) + xpFor(41)) / 2)).toBeCloseTo(0.5, 1);
	});

	it("cannot be ground out by gathering alone, as the notes say", () => {
		expect(XP_AT_MAX / (XP.harvest ?? 1)).toBeGreaterThan(5000);
		for (const [what, xp] of Object.entries(XP)) expect(xp, what).toBeGreaterThan(0);
	});
});

describe("what a level brings", () => {
	it("starts a survivor with what the start says", () => {
		expect(statsAt(1)).toEqual({ ...START });
		expect(statsAt(0)).toEqual({ ...START });
	});

	it("only ever adds", () => {
		for (const unlock of UNLOCKS) {
			expect(unlock.amount).toBeGreaterThan(0);
			expect(unlock.line.length).toBeGreaterThan(0);
			expect(unlock.level).toBeGreaterThan(1);
			expect(unlock.level).toBeLessThanOrEqual(MAX_LEVEL);
		}
		for (let n = 2; n <= MAX_LEVEL; n++) {
			const [was, now] = [statsAt(n - 1), statsAt(n)];
			for (const kind of ["life", "carry", "breath", "pace"] as const) expect(now[kind]).toBeGreaterThanOrEqual(was[kind]);
		}
	});

	it("comes in order, one thing to a level", () => {
		const levels = UNLOCKS.map((u) => u.level);
		expect(levels).toEqual([...levels].sort((a, b) => a - b));
		expect(new Set(levels).size).toBe(levels.length);
	});

	it("adds up at the top to the start and every unlock", () => {
		const top = statsAt(MAX_LEVEL);
		for (const kind of ["life", "carry", "breath", "pace"] as const) expect(top[kind]).toBeCloseTo(START[kind] + sum(UNLOCKS.filter((u) => u.kind === kind).map((u) => u.amount)), 5);
	});

	it("lists what is earned between two levels, each once", () => {
		expect(unlockedBetween(0, MAX_LEVEL)).toEqual(UNLOCKS);
		expect(unlockedBetween(10, 10)).toEqual([]);
		const split = [...unlockedBetween(0, 37), ...unlockedBetween(37, MAX_LEVEL)];
		expect(split).toEqual(UNLOCKS);
		const first = UNLOCKS[0];
		if (first) {
			expect(unlockedBetween(first.level - 1, first.level)).toEqual([first]);
			expect(unlockedBetween(first.level, first.level + 1).includes(first)).toBe(false);
		}
	});
});

describe("what the Supplier sells, and when", () => {
	it("unlocks only things that exist", () => {
		for (const id of Object.keys(UNLOCK_AT)) expect(SOLD, id).toContain(id);
	});

	it("unlocks each at a level a survivor can reach, after the first", () => {
		for (const [id, level] of Object.entries(UNLOCK_AT)) {
			expect(Number.isInteger(level), id).toBe(true);
			expect(level, id).toBeGreaterThan(1);
			expect(level, id).toBeLessThanOrEqual(MAX_LEVEL);
		}
	});

	it("sells a bare deck and a house from the start, or nothing could be begun", () => {
		expect(UNLOCK_AT.flotation).toBeUndefined();
		expect(UNLOCK_AT.house).toBeUndefined();
	});

	it("sells something to eat and something to light it early", () => {
		expect(Math.min(UNLOCK_AT.fish ?? 1, UNLOCK_AT.farm ?? 1)).toBeLessThanOrEqual(5);
		expect(Math.min(UNLOCK_AT.solar ?? 1, UNLOCK_AT.wind ?? 1)).toBeLessThanOrEqual(10);
	});

	it("unlocks what the ending waits for well before the ending", () => {
		// A second base is one of the four things level 100 waits on.
		expect(UNLOCK_AT.base ?? 1).toBeLessThan(MAX_LEVEL);
		// A build is no use before what it works on: a factory needs a mine's ore, a lane a second base.
		expect(UNLOCK_AT.factory ?? 1).toBeGreaterThanOrEqual(UNLOCK_AT.mine ?? 1);
		expect(UNLOCK_AT.lane ?? 1).toBeGreaterThanOrEqual(UNLOCK_AT.base ?? 1);
	});

	it("lists what comes on sale between two levels, each once", () => {
		expect(soldBetween(0, MAX_LEVEL).sort()).toEqual(Object.keys(UNLOCK_AT).sort());
		expect([...soldBetween(0, 20), ...soldBetween(20, MAX_LEVEL)].sort()).toEqual(Object.keys(UNLOCK_AT).sort());
		expect(soldBetween(MAX_LEVEL, MAX_LEVEL + 10)).toEqual([]);
	});
});

describe("bills in materials", () => {
	it("charge nothing for what is free", () => {
		expect(materialsFor("house", 0)).toEqual({});
		expect(materialsFor("house", -20)).toEqual({});
		expect(materialsFor("house", Number.NaN)).toEqual({});
	});

	it.each(SOLD)("charge for %s in whole items that exist, a quarter of its credits in all", (id) => {
		for (const credits of [1, 7, 8, 20, 30, 45, 99, 160, 250, 300, 777, 4000]) {
			const bill = materialsFor(id, credits);
			const total = Math.max(2, Math.ceil(credits / CREDITS_PER_ITEM));
			expect(sum(Object.values(bill)), `${id} at ${credits}`).toBe(total);
			for (const [item, n] of Object.entries(bill)) {
				expect(ITEM_IDS, item).toContain(item);
				expect(Number.isInteger(n) && n > 0, `${n} ${item}`).toBe(true);
			}
		}
	});

	it("have a recipe of their own for every build but plain carpentry", () => {
		const plain = JSON.stringify(materialsFor("no such build", 4000));
		const carpentry = SOLD.filter((id) => JSON.stringify(materialsFor(id, 4000)) === plain);
		// A house and an upper deck are wood and scrap, which is what anything unknown is priced as.
		expect(carpentry.sort()).toEqual(["house", "upper"]);
	});

	it("never ask for food to build with in bulk", () => {
		// Fish is eaten; a bill that takes it would starve the builder.
		for (const id of SOLD) expect(materialsFor(id, 4000).fish, id).toBeUndefined();
	});

	it("grow with the price, and never ask for less of anything", () => {
		for (const id of SOLD) {
			let last = 0;
			for (let credits = 4; credits <= 600; credits += 4) {
				const total = sum(Object.values(materialsFor(id, credits)));
				expect(total).toBeGreaterThanOrEqual(last);
				last = total;
			}
		}
	});

	it("round pearls away on what is cheap", () => {
		expect(materialsFor("solar", 45).pearl ?? 0).toBeLessThanOrEqual(2);
		expect(materialsFor("hall", 250).pearl ?? 0).toBeGreaterThan(0);
	});
});

describe("things to gather", () => {
	it("are worth something, and food is said to feed", () => {
		for (const [id, item] of Object.entries(ITEMS)) {
			expect(item.value, id).toBeGreaterThan(0);
			expect(item.name.length).toBeGreaterThan(0);
			expect(item.plural.length).toBeGreaterThan(0);
			if (item.eat !== undefined) expect(item.eat).toBeGreaterThan(0);
		}
		expect(ITEM_IDS.some((id) => ITEMS[id].eat)).toBe(true);
	});

	it("go by a name on every map, and by another where they are not at home", () => {
		const maps = MAPS.map((m) => m.id);
		for (const id of ITEM_IDS) {
			const item = ITEMS[id];
			for (const map of item.maps ?? []) expect(maps, `${id} on ${map}`).toContain(map);
			for (const map of Object.keys(item.local ?? {})) expect(maps, `${id} on ${map}`).toContain(map);
			for (const map of maps) {
				const here = itemIn(id, map);
				expect(here.name.length).toBeGreaterThan(0);
				expect(here.value).toBe(item.value);
				expect(here.eat).toBe(item.eat);
				// Away from home it must have a stand-in: every recipe can be filled on every map.
				if (item.maps && !item.maps.includes(map)) expect(item.local?.[map], `${id} has no name on ${map}`).toBeDefined();
			}
		}
		expect(itemIn("kelp", "lagoon").name).toBe("Seagrass");
		expect(itemIn("kelp", "high-seas").name).toBe("Kelp");
	});

	it("sell for what they are worth", () => {
		expect(worth({})).toBe(0);
		expect(worth({ pearl: 2, shell: 3 })).toBe(2 * ITEMS.pearl.value + 3 * ITEMS.shell.value);
	});
});

describe("the cards", () => {
	it("have unique ids, across the opening, the run, the ending and the Mayor's first", () => {
		const ids = [...allCards().map((b) => b.id), mayorOpening().id];
		const twice = ids.filter((id, n) => ids.indexOf(id) !== n);
		expect(twice).toEqual([]);
	});

	it("each have something to say and something to answer", () => {
		for (const beat of allCards()) {
			expect(beat.choices.length, beat.id).toBeGreaterThan(0);
			for (const choice of beat.choices) expect(choice.label.length, beat.id).toBeGreaterThan(0);
			for (const run of [{}, ...runs().map((r) => r.choices)].slice(0, 40)) {
				const says = named(text(beat, run), "gaunt");
				expect(says.length, beat.id).toBeGreaterThan(10);
				expect(says, beat.id).not.toMatch(/[{}]|undefined|\[object/);
			}
		}
	});

	it("name the creature only through the four placeholders", () => {
		const lines = [...allCards().flatMap((b) => [text(b), ...b.choices.flatMap((c) => [c.label, c.note ?? "", c.news ?? ""])]), ...NIGHT_LINES, ...WATCH_LINES, ...UNLOCKS.map((u) => u.line)];
		for (const line of lines) for (const held of line.match(/\{[^}]*\}/g) ?? []) expect(["{lurker}", "{lurkers}", "{Lurker}", "{Lurkers}"], line).toContain(held);
		expect(named("{Lurker} and {lurkers}; {Lurkers} and a {lurker}.", "gaunt")).toBe("Gaunt and gaunts; Gaunts and a gaunt.");
		expect(named("{Lurkers}", "fox", "foxes")).toBe("Foxes");
	});

	it("have lines for the night and the watch", () => {
		expect(NIGHT_LINES.length).toBeGreaterThan(0);
		expect(WATCH_LINES.length).toBeGreaterThan(0);
		for (const line of [...NIGHT_LINES, ...WATCH_LINES]) expect(line.trim().length).toBeGreaterThan(0);
	});

	it("are spoken by people with a face of their own", () => {
		const ids = Object.values(SAGA_CAST).map((c) => c.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("wait only on firsts the game reports", () => {
		for (const { at, beat } of SURVIVAL_BEATS) if (at.first) expect(FIRSTS, beat.id).toContain(at.first);
	});

	it("wait only on levels, and on a town, that the run reaches before it ends", () => {
		for (const { at, beat } of SURVIVAL_BEATS) {
			expect(at.level ?? 1, beat.id).toBeLessThanOrEqual(MAX_LEVEL);
			expect(at.level ?? 1, beat.id).toBeGreaterThanOrEqual(1);
			for (const n of [at.night, at.residents, at.platforms, at.bases]) expect(n ?? 0, beat.id).toBeGreaterThanOrEqual(0);
		}
	});

	it("wait only on a choice that an earlier card offers", () => {
		const offered = new Map<string, Set<string>>();
		for (const beat of [...SURVIVAL_OPENING, ...SURVIVAL_BEATS.map((b) => b.beat)])
			for (const kept of beat.choices.flatMap((c) => [c.set, c.failSet])) for (const [key, value] of Object.entries(kept ?? {})) offered.set(key, (offered.get(key) ?? new Set()).add(value));
		for (const { at, beat } of SURVIVAL_BEATS) {
			for (const [key, wanted] of Object.entries(at.chosen ?? {})) {
				for (const value of list(wanted)) expect(offered.get(key)?.has(value), `${beat.id} waits on ${key}: ${value}, which no card sets`).toBe(true);
			}
		}
	});

	it("wait only on cards that exist, and never on themselves", () => {
		const ids = new Set([...SURVIVAL_OPENING, ...SURVIVAL_BEATS.map((b) => b.beat)].map((b) => b.id));
		for (const { at, beat } of SURVIVAL_BEATS) {
			for (const id of [...list(at.after), ...(at.afterAny ?? [])]) {
				expect(ids.has(id), `${beat.id} waits on ${id}`).toBe(true);
				expect(id).not.toBe(beat.id);
			}
		}
	});

	it("can each be told in some run, and every run ends", () => {
		const told = new Set(runs().flatMap((r) => r.order));
		const never = SURVIVAL_BEATS.map((b) => b.beat.id).filter((id) => !told.has(id));
		expect(never).toEqual([]);
		for (const run of runs()) expect(new Set(run.order).size).toBe(run.order.length);
	});

	it("come in an order that never has a card wait on one told after it", () => {
		for (const run of runs().slice(0, 50)) {
			for (const { at, beat } of SURVIVAL_BEATS) {
				const mine = run.order.indexOf(beat.id);
				if (mine < 0) continue;
				for (const id of list(at.after)) expect(run.order.indexOf(id), `${beat.id} after ${id}`).toBeLessThan(mine);
				for (const id of list(at.after)) expect(run.order.indexOf(id), `${beat.id} after ${id}`).toBeGreaterThanOrEqual(0);
			}
		}
	});

	it("give or take only things that exist, one entry to a choice", () => {
		for (const { beat, items } of SURVIVAL_BEATS) {
			if (!items) continue;
			expect(items.length, beat.id).toBe(beat.choices.length);
			for (const load of items) {
				for (const [item, n] of Object.entries(load ?? {})) {
					expect(ITEM_IDS, `${beat.id}: ${item}`).toContain(item);
					expect(Number.isInteger(n) && n !== 0, `${beat.id}: ${n} ${item}`).toBe(true);
				}
			}
		}
	});

	it("never make a choice that takes something the only choice", () => {
		for (const { beat, items } of SURVIVAL_BEATS) {
			if (!items) continue;
			const free = beat.choices.filter((_, n) => !Object.values(items[n] ?? {}).some((v) => v < 0));
			expect(free.length, `${beat.id} can only be answered by paying`).toBeGreaterThan(0);
		}
	});

	it("remember in words whatever a card says will be remembered", () => {
		const missing: string[] = [];
		for (const beat of allCards()) for (const choice of beat.choices) if (choice.note === "Remembered" && choice.set && sagaRemembered(choice.set).length === 0) missing.push(`${beat.id}: ${choice.label} ${JSON.stringify(choice.set)}`);
		expect(missing).toEqual([]);
	});

	it("belong to an act that exists", () => {
		for (const { act, beat } of SURVIVAL_BEATS) {
			if (act === undefined) continue;
			expect(Number.isInteger(act), beat.id).toBe(true);
			expect(act).toBeGreaterThanOrEqual(1);
			expect(act).toBeLessThanOrEqual(SAGA_ACTS.length);
		}
	});
});

describe("the acts", () => {
	it("each begin at a card that exists", () => {
		const ids = new Set(allCards().map((b) => b.id));
		for (const act of SAGA_ACTS) {
			expect(act.title.length).toBeGreaterThan(0);
			expect(ids.has(act.from), `${act.title} begins at ${act.from}`).toBe(true);
		}
	});

	it("are reached in order, and all of them in every run", () => {
		expect(sagaAct(new Set())).toBe(1);
		for (const run of runs().slice(0, 60)) {
			const seen = new Set<string>();
			let last = 1;
			for (const id of run.order) {
				seen.add(id);
				const act = sagaAct(seen);
				expect(act, `after ${id}`).toBeGreaterThanOrEqual(last);
				last = act;
			}
			expect(last).toBe(SAGA_ACTS.length);
		}
	});
});

describe("when a card is due", () => {
	const view = (extra: Partial<SagaView> = {}): SagaView => ({ level: 1, night: 0, residents: 0, platforms: 1, bases: 1, firsts: [], choices: {}, ...extra });

	it("takes everything asked for", () => {
		expect(due({}, view())).toBe(true);
		expect(due({ level: 5 }, view({ level: 4 }))).toBe(false);
		expect(due({ level: 5 }, view({ level: 5 }))).toBe(true);
		expect(due({ night: 2 }, view({ night: 1 }))).toBe(false);
		expect(due({ residents: 3, platforms: 4 }, view({ residents: 3, platforms: 3 }))).toBe(false);
		expect(due({ residents: 3, platforms: 4 }, view({ residents: 3, platforms: 4 }))).toBe(true);
		expect(due({ bases: 2 }, view())).toBe(false);
		expect(due({ bases: 2 }, view({ bases: 2 }))).toBe(true);
	});

	it("reads firsts from a list or a set", () => {
		expect(due({ first: "dive" }, view())).toBe(false);
		expect(due({ first: "dive" }, view({ firsts: ["dive"] }))).toBe(true);
		expect(due({ first: "dive" }, view({ firsts: new Set(["dive"]) }))).toBe(true);
	});

	it("takes a choice, or any one of several", () => {
		expect(due({ chosen: { camp: "beach" } }, view())).toBe(false);
		expect(due({ chosen: { camp: "beach" } }, view({ choices: { camp: "deck" } }))).toBe(false);
		expect(due({ chosen: { camp: "beach" } }, view({ choices: { camp: "beach" } }))).toBe(true);
		expect(due({ chosen: { camp: ["beach", "gift"] } }, view({ choices: { camp: "gift" } }))).toBe(true);
		expect(due({ chosen: { camp: ["beach", "gift"] } }, view({ choices: { camp: "deck" } }))).toBe(false);
	});

	it("waits for the cards it follows, when told which have been seen", () => {
		expect(due({ after: "a" }, view())).toBe(true);
		expect(due({ after: "a" }, view(), new Set())).toBe(false);
		expect(due({ after: ["a", "b"] }, view(), new Set(["a"]))).toBe(false);
		expect(due({ after: ["a", "b"] }, view(), new Set(["a", "b"]))).toBe(true);
		expect(due({ afterAny: ["a", "b"] }, view(), new Set(["c"]))).toBe(false);
		expect(due({ afterAny: ["a", "b"] }, view(), new Set(["b"]))).toBe(true);
	});

	it("brings the cards on in the order they are written, skipping those told", () => {
		const seen = new Set<string>();
		const first = nextSagaBeat(everything(), seen);
		expect(first).toBeDefined();
		seen.add(first?.beat.id ?? "");
		const second = nextSagaBeat(everything(), seen);
		expect(second?.beat.id).not.toBe(first?.beat.id);
		if (first && second) expect(SURVIVAL_BEATS.indexOf(second)).toBeGreaterThan(SURVIVAL_BEATS.indexOf(first));
		expect(nextSagaBeat(view(), new Set(SURVIVAL_BEATS.map((b) => b.beat.id)))).toBeUndefined();
	});

	it("brings nothing on a survivor who has done nothing yet", () => {
		expect(nextSagaBeat(view(), new Set(SURVIVAL_OPENING.map((b) => b.id)))).toBeUndefined();
	});
});

describe("the ending", () => {
	const large: SagaView = { level: MAX_LEVEL, night: LARGE_BASE.nights, residents: LARGE_BASE.residents, platforms: LARGE_BASE.platforms, bases: LARGE_BASE.bases, firsts: [], choices: {} };

	it("comes at level 100 with a large base, and not before", () => {
		expect(sagaComplete(large)).toBe(true);
		expect(endingWaits(large)).toEqual([]);
		expect(sagaComplete({ ...large, level: MAX_LEVEL - 1 })).toBe(false);
	});

	it("says each thing it still waits for", () => {
		for (const short of [{ residents: LARGE_BASE.residents - 1 }, { platforms: LARGE_BASE.platforms - 1 }, { bases: LARGE_BASE.bases - 1 }, { night: LARGE_BASE.nights - 1 }]) {
			const view = { ...large, ...short };
			expect(endingWaits(view)).toHaveLength(1);
			expect(sagaComplete(view)).toBe(false);
		}
		expect(endingWaits({ ...large, residents: 0, platforms: 0, bases: 1, night: 0 })).toHaveLength(4);
	});

	it("is a run of cards, then the closing line", () => {
		expect(ENDING.length).toBeGreaterThan(0);
		expect(CLOSING_LINE).toBe("Rumours spread around the world, and people began building floating communities of their own.");
		for (const run of runs().slice(0, 80)) {
			const ending = survivalEnding(run.choices, 31, 64);
			expect(ending.lines.at(-1)).toBe(CLOSING_LINE);
			expect(ending.lines[0]).toContain("31");
			expect(ending.lines[0]).toContain("64");
			for (const line of ending.lines) expect(named(line, "gaunt")).not.toMatch(/undefined|[{}]/);
		}
	});

	it("hands the Mayor a sentence about the survivor, whatever was chosen", () => {
		for (const run of runs().slice(0, 80)) {
			const detail = survivorDetail(run.choices);
			expect(detail.length).toBeGreaterThan(10);
			expect(detail).not.toMatch(/undefined|[{}]/);
		}
		expect(survivorDetail({}).length).toBeGreaterThan(10);
	});

	it("opens Mayor mode with the survivor by name, or with somebody", () => {
		const theirs = mayorOpening({ name: "Mara Voe", days: 31, residents: 64, detail: "They never once slept ashore." });
		expect(text(theirs)).toContain("Mara Voe");
		expect(text(theirs)).toContain("31");
		expect(text(theirs)).toContain("They never once slept ashore.");
		expect(text(mayorOpening())).toContain("Somebody");
		// It is the first card of a new town, and of no other.
		const view = { rank: 0, houses: 0, residents: 0, fouled: false, blockaded: false, choices: {} };
		expect(mayorOpening().when(view)).toBe(true);
		expect(mayorOpening().when({ ...view, houses: 1 })).toBe(false);
	});
});

describe("an act's line", () => {
	const run = { level: 1, night: 0, residents: 0, platforms: 2, bases: 1 };
	const knife = {
		name: "Shell knife",
		made: false,
		bill: [
			{ label: "Shells", have: 0, need: 2 },
			{ label: "Driftwood", have: 1, need: 1 },
		],
	};

	it("asks first for what the first tool takes, and the tool", () => {
		expect(actGoals(1, { ...run, tool: knife })).toEqual([
			{ label: "Shells 0 / 2", done: false },
			{ label: "Driftwood 1 / 1", done: true },
			{ label: "Shell knife", done: false },
		]);
	});

	it("then for a night afloat and somebody to share the quay, which is where the second act begins", () => {
		expect(actGoals(1, { ...run, tool: { ...knife, made: true } }).map((thing) => thing.label)).toEqual(["Nights 0 / 1", "People 0 / 1"]);
		expect(SAGA_ACTS[1]?.from).toBe("wren");
		expect(SURVIVAL_BEATS.find((b) => b.beat.id === "wren")?.at).toEqual({ first: "resident" });
	});

	it("asks in the second act for what opens the third", () => {
		expect(actGoals(2, { ...run, residents: 1, night: 2, tool: null }).map((thing) => thing.label)).toEqual(["People 1 / 3", "Platforms 2 / 5", "Nights 2 / 10"]);
		expect(SURVIVAL_BEATS.find((b) => b.beat.id === SAGA_ACTS[2]?.from)?.at).toEqual({ night: 10, residents: 3 });
	});

	it("shows what the ending waits for only from the act it can be reached in", () => {
		for (const act of [1, 2]) for (const thing of actGoals(act, { ...run, tool: knife })) expect(thing.label).not.toMatch(/\/ (100|60|40|30)$/);
		expect(actGoals(1, { ...run, tool: knife }).length).toBeLessThanOrEqual(3);
		expect(ENDING_FROM).toBe(3);
		for (const act of [3, 4]) expect(actGoals(act, { ...run, tool: null })).toEqual(endingCounts(run));
		// Whoever has the last level already is shown what the ending waits for, whatever the act.
		expect(actGoals(1, { ...run, level: MAX_LEVEL, tool: knife }).map((thing) => thing.label)).toContain("People 0 / 60");
		expect(endingCounts(run).map((thing) => thing.label)).toEqual(["Level 1 / 100", "People 0 / 60", "Platforms 2 / 40", "Bases 1 / 2", "Nights 0 / 30"]);
		expect(endingCounts({ level: MAX_LEVEL, night: LARGE_BASE.nights, residents: LARGE_BASE.residents, platforms: LARGE_BASE.platforms, bases: LARGE_BASE.bases }).every((thing) => thing.done)).toBe(true);
	});

	it("gives nothing for the opening's cards, and something for a first thing made", () => {
		expect(XP.made ?? 0).toBeGreaterThanOrEqual(xpFor(2));
		expect((XP.beat ?? 0) * SURVIVAL_OPENING.length).toBeGreaterThanOrEqual(xpFor(2));
	});
});
