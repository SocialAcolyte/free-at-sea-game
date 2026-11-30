import { describe, expect, it } from "vitest";
import { callingOf, type Mood, TRADES } from "@/game/faces";
import { bioOf, favourCards, favourFor, favourKey, favourMet, favourOpen, FAVOURS, type FavourView, mindOf, PATIENCE, SAYINGS, sayingOf } from "@/game/people";
import { ITEMS, START, UNLOCK_AT } from "@/game/saga";
import { SEABED } from "@/game/seabed";
import { BUILDS } from "@/game/world";

const MOODS: Mood[] = ["happy", "fine", "sad"];
/** Every job somebody in a town can have. */
const JOBS = [...new Set([...Object.values(TRADES), ...Array.from({ length: 4000 }, (_, id) => callingOf(id))])];
const BUILD_IDS = [...BUILDS, ...SEABED].map((b) => b.id as string);
const ITEM_IDS = Object.keys(ITEMS);
/** What the game says weighs on a household (`pressures` in game.ts), and things that hang over a town. */
const LABELS = [
	"Content",
	"Unhappy",
	"Hungry",
	"No power",
	"Off the grid",
	"Taxes",
	"Tax changes",
	"Congestion",
	"Neighbours",
	"No work",
	"Fouled water",
	"Oil",
	"Cold",
	"Climate",
	"Storm",
	"Rules",
	"No town hall",
	"No services",
	"Blockade",
	"Bad press",
	"Fever",
	"Something nobody mapped",
];
const nothing = (play: "survival" | "mayor"): FavourView => ({ play, builds: {}, items: {}, level: 0, residents: 0, tax: 50, parkNear: false });
const everything = (play: "survival" | "mayor"): FavourView => ({ play, builds: Object.fromEntries(BUILD_IDS.map((id) => [id, 9])), items: Object.fromEntries(ITEM_IDS.map((id) => [id, 99])), level: 100, residents: 2000, tax: 0, parkNear: true });

describe("a bio", () => {
	it("is two whole lines for anybody, in a town or on the quay", () => {
		for (let id = 0; id < 300; id++) {
			for (const job of JOBS) {
				for (const survival of [false, true]) {
					const bio = bioOf(id, job, survival);
					expect(bio).toHaveLength(2);
					for (const line of bio) {
						expect(line.length, `${id} ${job}`).toBeGreaterThan(3);
						expect(line, `${id} ${job}`).not.toMatch(/undefined|null|\.\.$|[{}]/);
						expect(line.endsWith(".")).toBe(true);
					}
				}
			}
		}
	});

	it("is the same for the same person every time, and differs between people", () => {
		expect(bioOf(41, "Teacher")).toEqual(bioOf(41, "Teacher"));
		expect(new Set(Array.from({ length: 200 }, (_, id) => bioOf(id, "Teacher").join(" "))).size).toBeGreaterThan(50);
	});
});

describe("what somebody says", () => {
	it("is a line, whatever weighs on them and however they feel", () => {
		const heard = new Set<string>();
		for (const label of LABELS) {
			for (const mood of MOODS) {
				for (let id = 0; id < 30; id++) {
					for (let turn = 0; turn < 4; turn++) {
						for (const survival of [false, true]) {
							const line = sayingOf({ id, mood, label, job: JOBS[id % JOBS.length], turn, survival, night: turn % 2 === 0 });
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
		expect(["content", "proud", "film"]).toContain(mindOf("Content", "happy"));
		expect(mindOf("Content", "fine", { survival: true, night: true })).toBe("gaunts");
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
		if (favour.play === "mayor") {
			// A town has no bag and no level.
			expect(w.item ?? w.level ?? favour.reward.items ?? favour.reward.xp).toBeUndefined();
		} else {
			expect(favour.reward.credits).toBeUndefined();
			if (w.build) expect(UNLOCK_AT[w.build] ?? 0, `asks for a ${w.build} before it is sold`).toBeLessThanOrEqual(favour.from ?? 0);
			if (w.item) expect(w.n ?? 1, "more than a survivor can carry at the start").toBeLessThanOrEqual(START.carry);
		}
	});

	it("can each be met, and are not met by a town with nothing", () => {
		for (const favour of FAVOURS) {
			expect(favourMet(favour, everything(favour.play)), favour.id).toBe(true);
			expect(favourMet(favour, nothing(favour.play)), favour.id).toBe(false);
		}
	});

	it("are not asked for what is already so, in the wrong game, or of a town too small", () => {
		for (const favour of FAVOURS) {
			const job = favour.who?.[0] ?? "Teacher";
			const other = favour.play === "mayor" ? "survival" : "mayor";
			expect(favourOpen(favour, job, { ...nothing(other), level: 100, residents: 2000 }), favour.id).toBe(false);
			if (favour.wants.item === undefined) expect(favourOpen(favour, job, everything(favour.play)), favour.id).toBe(false);
			if (favour.from) expect(favourOpen(favour, job, nothing(favour.play)), favour.id).toBe(false);
			if (favour.who) expect(favourOpen(favour, "Nobody's Job", { ...nothing(favour.play), level: 100, residents: 2000 })).toBe(false);
		}
	});

	it("give everybody something to ask, in either game", () => {
		for (const play of ["survival", "mayor"] as const) {
			for (const job of JOBS) expect(favourFor(7, job, { ...nothing(play), level: 50, residents: 300, tax: 40 }, new Set()), `${job} in ${play}`).toBeDefined();
		}
	});

	it("are the same one for the same person until it is done, then another or none", () => {
		const view = { ...nothing("mayor"), residents: 300, tax: 40 };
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
			}
		}
	});
});
