import { describe, expect, it } from "vitest";
import { callingOf, type Mood, TRADES } from "@/game/faces";
import { bioOf, favourCards, favourFor, favourKey, favourMet, favourOpen, FAVOURS, type FavourView, mindOf, PATIENCE, SAYINGS, sayingOf } from "@/game/people";
import { ITEMS } from "@/game/saga";
import { SEABED } from "@/game/seabed";
import { START } from "@/game/tiers";
import { PARTS } from "@/game/blocks";
import { KIT_TO_COME } from "@/game/machines";

const MOODS: Mood[] = ["happy", "fine", "sad"];
/** Every job somebody in a town can have. */
const JOBS = [...new Set([...Object.values(TRADES), ...Array.from({ length: 4000 }, (_, id) => callingOf(id))])];
/** What a favour can ask to see built: the kit's parts, those it will have, and the seabed builds. */
const BUILD_IDS = [...PARTS, ...KIT_TO_COME, ...SEABED].map((b) => b.id as string);
const ITEM_IDS = Object.keys(ITEMS);
/** What the game says weighs on a household (`pressures` in game.ts), and things that hang over a town. */
const LABELS = ["Content", "Unhappy", "Hungry", "No power", "Off the grid", "Taxes", "Tax changes", "Congestion", "Neighbours", "No work", "Fouled water", "Oil", "Cold", "Climate", "Storm", "No town hall", "No services", "Something nobody mapped"];
const nothing = (): FavourView => ({ builds: {}, items: {}, residents: 0, tax: 50, parkNear: false });
const everything = (): FavourView => ({ builds: Object.fromEntries(BUILD_IDS.map((id) => [id, 9])), dry: Object.fromEntries(BUILD_IDS.map((id) => [id, 9])), items: Object.fromEntries(ITEM_IDS.map((id) => [id, 99])), residents: 2000, tax: 0, parkNear: true });

describe("a bio", () => {
	it("is two whole lines for anybody: how they reached the quay, and one small thing", () => {
		for (let id = 0; id < 3000; id++) {
			const bio = bioOf(id);
			expect(bio).toHaveLength(2);
			for (const line of bio) {
				expect(line.length, `${id}`).toBeGreaterThan(3);
				expect(line, `${id}`).not.toMatch(/undefined|null|\.\.$|[{}]/);
				expect(line.endsWith(".")).toBe(true);
			}
		}
	});

	it("is the same for the same person every time, and differs between people", () => {
		expect(bioOf(41)).toEqual(bioOf(41));
		const bios = new Set(Array.from({ length: 400 }, (_, id) => bioOf(id).join(" ")));
		expect(bios.size).toBeGreaterThan(20);
		// Both lines vary, each on its own.
		expect(new Set(Array.from({ length: 400 }, (_, id) => bioOf(id)[0])).size).toBeGreaterThan(3);
		expect(new Set(Array.from({ length: 400 }, (_, id) => bioOf(id)[1])).size).toBeGreaterThan(3);
	});
});

describe("what somebody says", () => {
	it("is a line, whatever weighs on them and however they feel", () => {
		const heard = new Set<string>();
		for (const label of LABELS) {
			for (const mood of MOODS) {
				for (let id = 0; id < 30; id++) {
					for (let turn = 0; turn < 4; turn++) {
						for (const night of [false, true]) {
							const line = sayingOf({ id, mood, label, job: JOBS[id % JOBS.length], turn, night });
							expect(line.length, `${label}/${mood}`).toBeGreaterThan(0);
							expect(line).not.toMatch(/undefined|null/);
							heard.add(line);
						}
					}
				}
			}
		}
		expect(heard.size).toBeGreaterThan(40);
	});

	it("moves on to another line when they are spoken to again", () => {
		const lines = new Set(Array.from({ length: 6 }, (_, turn) => sayingOf({ id: 3, mood: "sad", label: "Hungry", turn })));
		expect(lines.size).toBeGreaterThan(1);
	});

	it("is about arriving, for somebody who just has", () => {
		const said = sayingOf({ id: 3, mood: "happy", label: "Content", arrived: true });
		expect(Object.values(SAYINGS.new).flat()).toContain(said);
	});

	it("has lines for every mind, and none of them empty", () => {
		for (const [mind, lines] of Object.entries(SAYINGS)) {
			const all = Object.values(lines).flat();
			expect(all.length, mind).toBeGreaterThan(0);
			for (const line of all) expect(line.trim().length, mind).toBeGreaterThan(0);
		}
	});

	it("is about what weighs on them when something does", () => {
		expect(mindOf("Hungry", "sad")).toBe(mindOf("Hungry", "happy", { id: 99, turn: 4 }));
		expect(mindOf("Hungry", "sad")).not.toBe(mindOf("Taxes", "sad"));
		expect(["content", "proud", "gaunts"]).toContain(mindOf("Content", "happy"));
	});

	it("is about the beach after dark, and now and then by day, when nothing else weighs on them", () => {
		for (let id = 0; id < 200; id++) for (const mood of MOODS) expect(mindOf("Content", mood, { id, night: true })).toBe("gaunts");
		const byDay = Array.from({ length: 2000 }, (_, id) => mindOf("Content", "happy", { id }));
		const share = byDay.filter((mind) => mind === "gaunts").length / byDay.length;
		expect(share).toBeGreaterThan(0.2);
		expect(share).toBeLessThan(0.4);
		expect(new Set(byDay)).toEqual(new Set(["gaunts", "proud"]));
		expect(new Set(Array.from({ length: 2000 }, (_, id) => mindOf("Content", "sad", { id })))).toEqual(new Set(["gaunts", "content"]));
		// What weighs on them comes first, even at night.
		expect(mindOf("Hungry", "sad", { night: true })).toBe(mindOf("Hungry", "sad"));
	});

	it("has no mind left for the film, the press or the rules", () => {
		for (const gone of ["film", "press", "rules"]) expect(Object.keys(SAYINGS)).not.toContain(gone);
		for (const label of ["Rules", "Bad press", "Blockade", "Fever"]) expect(["content", "proud", "gaunts"]).toContain(mindOf(label, "fine"));
	});

	it("is now and then about their own work, when nothing is wrong and it is day", () => {
		const said = (job: string) => new Set(Array.from({ length: 60 }, (_, n) => sayingOf({ id: n % 20, mood: "happy", label: "Content", job, turn: Math.floor(n / 20) })));
		// A fisher and a teacher with nothing wrong do not say all the same things.
		expect([...said("Fisher")].some((line) => !said("Teacher").has(line))).toBe(true);
	});
});

describe("favours", () => {
	it("have unique ids, and every line they need", () => {
		const ids = FAVOURS.map((f) => f.id);
		expect(ids.filter((id, n) => ids.indexOf(id) !== n)).toEqual([]);
		for (const favour of FAVOURS) for (const line of [favour.ask, favour.short, favour.thanks, favour.sour]) expect(line.length, favour.id).toBeGreaterThan(0);
		expect(PATIENCE).toBeGreaterThan(0);
	});

	it.each(FAVOURS.map((f) => [f.id, f] as const))("%s wants something real, from somebody real, for a reward", (_id, favour) => {
		const w = favour.wants;
		expect(Object.keys(w).length).toBeGreaterThan(0);
		expect(Object.keys(favour.reward).length).toBeGreaterThan(0);
		if (w.build) expect(BUILD_IDS).toContain(w.build);
		if (w.item) expect(ITEM_IDS).toContain(w.item);
		for (const item of Object.keys(favour.reward.items ?? {})) expect(ITEM_IDS).toContain(item);
		for (const job of favour.who ?? []) expect(JOBS, `${favour.id} is asked by a ${job}`).toContain(job);
		if (w.item) expect(w.n ?? 1, "more than can be carried on a raft").toBeLessThanOrEqual(START.carry);
		for (const sum of [favour.reward.credits, favour.reward.renown, favour.from]) if (sum !== undefined) expect(Number.isInteger(sum) && sum > 0, favour.id).toBe(true);
		for (const n of Object.values(favour.reward.items ?? {})) expect(Number.isInteger(n) && n > 0, favour.id).toBe(true);
		// All favours belong to the one game: none says which it is for, or pays in the old experience.
		expect(favour).not.toHaveProperty("play");
		expect(favour.reward).not.toHaveProperty("xp");
		expect(w).not.toHaveProperty("level");
	});

	it("pay Renown for what is handed over, a fifth of the old experience", () => {
		const renown = Object.fromEntries(FAVOURS.filter((f) => f.reward.renown !== undefined).map((f) => [f.id, f.reward.renown]));
		expect(renown).toEqual({ "wood-for-a-bunk": 4, "a-shell-for-the-rail": 3, "fish-for-the-pot": 6, "stone-for-the-fire": 5, "a-lamp-on-the-far-quay": 6, "somewhere-green": 5, "a-pearl-to-send-home": 8, "ten-of-us": 12 });
		// Whatever is handed over out of the bag earns some.
		for (const favour of FAVOURS) if (favour.wants.item) expect(favour.reward.renown, favour.id).toBeGreaterThan(0);
	});

	it("can each be met, and are not met by a town with nothing", () => {
		for (const favour of FAVOURS) {
			expect(favourMet(favour, everything()), favour.id).toBe(true);
			expect(favourMet(favour, nothing()), favour.id).toBe(false);
		}
	});

	it("are not asked for what is already so, by the wrong trade, or of a town too small", () => {
		for (const favour of FAVOURS) {
			const job = favour.who?.[0] ?? "Teacher";
			if (favour.wants.item === undefined) expect(favourOpen(favour, job, everything()), favour.id).toBe(false);
			if (favour.from) expect(favourOpen(favour, job, nothing()), favour.id).toBe(false);
			if (favour.who) expect(favourOpen(favour, "Nobody's Job", { ...nothing(), residents: 2000 })).toBe(false);
		}
	});

	it("wait only for the town to have enough residents, whatever else it has", () => {
		for (const favour of FAVOURS.filter((f) => f.from)) {
			const job = favour.who?.[0] ?? "Teacher";
			const from = favour.from ?? 0;
			// "Ten people aboard" is met by the ten it waits for; every other is open from its count on.
			const town = (residents: number): FavourView => ({ ...nothing(), residents });
			expect(favourOpen(favour, job, town(from - 1)), favour.id).toBe(false);
			if (!favourMet(favour, town(from))) expect(favourOpen(favour, job, town(from)), favour.id).toBe(true);
			// Everything in the store and every build standing does not stand in for residents.
			expect(favourOpen(favour, job, { ...everything(), residents: from - 1 }), favour.id).toBe(false);
		}
	});

	it("ask for things out of the bag again, however much is held", () => {
		for (const favour of FAVOURS.filter((f) => f.wants.item !== undefined)) expect(favourOpen(favour, favour.who?.[0] ?? "Teacher", everything()), favour.id).toBe(true);
	});

	it("give everybody something to ask, on a raft and in a town", () => {
		for (const residents of [0, 300]) {
			for (const job of JOBS) expect(favourFor(7, job, { ...nothing(), residents, tax: 40 }, new Set()), `${job} among ${residents}`).toBeDefined();
		}
	});

	it("are the same one for the same person until it is done, then another or none", () => {
		const view = { ...nothing(), residents: 300, tax: 40 };
		const first = favourFor(7, "Teacher", view, new Set());
		expect(favourFor(7, "Teacher", view, new Set())).toBe(first);
		expect(favourFor(7, "Teacher", view, new Set([first?.id ?? ""]))).not.toBe(first);
		expect(favourFor(7, "Teacher", view, new Set(FAVOURS.map((f) => f.id)))).toBeUndefined();
	});

	it("come as three cards that remember how it went", () => {
		const who = { id: 1, name: "Mara Lind", job: "Teacher" };
		const ids = new Set<string>();
		for (const favour of FAVOURS) {
			const key = favourKey(favour);
			const { asks, thanks, sours, items } = favourCards(favour, who);
			expect(asks.choices.map((c) => c.set?.[key])).toEqual(["taken", "refused"]);
			expect(thanks.choices.map((c) => c.set?.[key])).toEqual(["done"]);
			expect(sours.choices.map((c) => c.set?.[key])).toEqual(["soured"]);
			expect(items).toHaveLength(thanks.choices.length);
			expect(thanks.choices[0]?.gain).toBe(favour.reward.credits);
			// Handing over takes what was wanted, and gives what is owed.
			if (favour.wants.item) expect(items[0]?.[favour.wants.item]).toBe((favour.reward.items?.[favour.wants.item] ?? 0) - (favour.wants.n ?? 1));
			for (const card of [asks, thanks, sours]) {
				expect(ids.has(card.id)).toBe(false);
				ids.add(card.id);
				expect(card.who).toBe(who);
				// A favour's cards are brought by the game, not by a condition of their own.
				expect(card).not.toHaveProperty("when");
			}
		}
	});
});

describe("a favour's reward, on its card", () => {
	const who = { id: 1, name: "Mara Lind", job: "Teacher" };
	const noteOf = (id: string) => {
		const favour = FAVOURS.find((f) => f.id === id);
		if (!favour) throw new Error(`no favour ${id}`);
		return favourCards(favour, who).thanks.choices[0]?.note;
	};

	it("reads as what comes into the store, then the Renown", () => {
		expect(noteOf("wood-for-a-bunk")).toBe("+3 fish · Renown +4");
		expect(noteOf("a-pearl-to-send-home")).toBe("+6 scrap · +6 wood · Renown +8");
		expect(noteOf("ten-of-us")).toBe("Renown +12");
	});

	it("says Renown for every favour that pays it, and never experience", () => {
		for (const favour of FAVOURS) {
			const note = favourCards(favour, who).thanks.choices[0]?.note ?? "";
			expect(note, favour.id).not.toMatch(/XP/);
			if (favour.reward.renown) expect(note, favour.id).toContain(`Renown +${favour.reward.renown}`);
			else expect(note, favour.id).not.toMatch(/Renown/);
			if (favour.reward.credits) expect(note, favour.id).toContain(`+${favour.reward.credits}`);
		}
	});

	it("asks on the first card for what is wanted, in a few words", () => {
		for (const favour of FAVOURS) expect(favourCards(favour, who).asks.choices[0]?.note).toBe(favour.short);
	});
});

describe("favours asked of the kit", () => {
	const view = (builds: Record<string, number>, dry: Record<string, number> = {}): FavourView => ({ builds, dry, items: {}, residents: 100, tax: 50, parkNear: false });
	const favour = (id: string) => FAVOURS.find((f) => f.id === id) as (typeof FAVOURS)[number];

	it("asks for parts by their id, in the numbers the plan has", () => {
		const wants = Object.fromEntries(FAVOURS.filter((f) => f.wants.build).map((f) => [f.id, [f.wants.build, f.wants.count ?? 1]]));
		expect(wants).toMatchObject({
			"a-lamp-on-the-far-quay": ["solar", 3],
			"somewhere-green": ["planter", 2],
			"a-school": ["desk", 2],
			"a-clinic": ["cot", 1],
			"more-pens": ["pen", 2],
			"a-mast": ["mast", 1],
			"a-light": ["beacon", 1],
			"somewhere-to-argue": ["table", 3],
			"something-to-look-at": ["glass", 4],
			"wind-on-the-east-side": ["wind", 2],
		});
	});

	it("counts them in the numbers asked", () => {
		expect(favourMet(favour("a-lamp-on-the-far-quay"), view({ solar: 2 }))).toBe(false);
		expect(favourMet(favour("a-lamp-on-the-far-quay"), view({ solar: 3 }))).toBe(true);
	});

	it("counts the hall's tables only where they stand in a dry room", () => {
		const hall = favour("somewhere-to-argue");
		expect(hall.wants.dry).toBe(true);
		expect(favourMet(hall, view({ table: 5 }))).toBe(false);
		expect(favourMet(hall, view({ table: 5 }, { table: 2 }))).toBe(false);
		expect(favourMet(hall, view({ table: 5 }, { table: 3 }))).toBe(true);
	});
});
