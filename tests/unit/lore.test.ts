import { describe, expect, it } from "vitest";
import { foundIn, LORE, loreAt, loreBeat, loreCount, loreRead, type LoreWhere } from "@/game/lore";
import { ENDING, MAX_LEVEL, SAGA_CAST, SURVIVAL_BEATS, SURVIVAL_OPENING } from "@/game/saga";
import { BEATS, CAST } from "@/game/story";
import { seeded } from "./helpers";

const PLACES: LoreWhere[] = ["wreck", "camp", "beach", "radio", "gift"];
const BEAT_IDS = new Set([...SURVIVAL_OPENING, ...SURVIVAL_BEATS.map((b) => b.beat), ...ENDING, ...BEATS].map((b) => b.id));
const PEOPLE = new Set([...Object.keys(SAGA_CAST), ...Object.keys(CAST)]);

describe("the fragments", () => {
	it("have unique ids, none of them a story card's", () => {
		const ids = LORE.map((l) => l.id);
		expect(ids.filter((id, n) => ids.indexOf(id) !== n)).toEqual([]);
		for (const lore of LORE) expect(BEAT_IDS.has(`lore:${lore.id}`)).toBe(false);
	});

	it.each(LORE.map((l) => [l.id, l] as const))("%s has a title, a text and a place it turns up", (_id, lore) => {
		expect(PLACES).toContain(lore.where);
		expect(lore.title.trim().length).toBeGreaterThan(0);
		expect(lore.text.trim().length).toBeGreaterThan(20);
		expect(`${lore.title} ${lore.text}`).not.toMatch(/undefined|[{}]/);
		expect(lore.level ?? 1).toBeGreaterThanOrEqual(1);
		expect(lore.level ?? 1).toBeLessThanOrEqual(MAX_LEVEL);
	});

	it("are handed over only by somebody in the cast, after a card that exists", () => {
		for (const lore of LORE) {
			if (lore.where === "gift") expect(PEOPLE.has(lore.giver ?? ""), `${lore.id} is given by ${lore.giver}`).toBe(true);
			else expect(lore.giver, `${lore.id} is not a gift`).toBeUndefined();
			if (lore.after) expect(BEAT_IDS.has(lore.after), `${lore.id} comes after ${lore.after}`).toBe(true);
			if (lore.by && lore.where === "gift") expect(PEOPLE.has(lore.by) || lore.by.length > 0).toBe(true);
		}
	});

	it("turn up in every kind of place", () => {
		const count = loreCount(new Set());
		expect(count).toMatchObject({ found: 0, of: LORE.length });
		for (const place of PLACES) expect(count[place].of, place).toBeGreaterThan(0);
		expect(PLACES.reduce((sum, place) => sum + count[place].of, 0)).toBe(LORE.length);
	});
});

describe("finding them", () => {
	it("gives something up at level 1, before any card has been told", () => {
		expect(loreAt("wreck", new Set(), { level: 1 })).toBeDefined();
	});

	it("gives up nothing below its level, and no gift before its card", () => {
		for (const lore of LORE) {
			if ((lore.level ?? 0) > 1) {
				for (let pick = 0; pick < 1; pick += 0.05) expect(loreAt(lore.where, new Set(lore.after ? [lore.after] : []), { level: (lore.level ?? 0) - 1, pick })?.id).not.toBe(lore.id);
			}
			if (lore.after) for (let pick = 0; pick < 1; pick += 0.05) expect(loreAt(lore.where, new Set(), { level: MAX_LEVEL, pick })?.id).not.toBe(lore.id);
		}
	});

	it("never gives the same one twice, and every one can be found", () => {
		const next = seeded(3);
		const seen = new Set<string>(BEAT_IDS);
		const got: string[] = [];
		for (const place of PLACES) {
			for (let guard = 0; guard <= LORE.length; guard++) {
				const lore = loreAt(place, seen, { level: MAX_LEVEL, pick: next() });
				if (!lore) break;
				expect(lore.where).toBe(place);
				expect(got).not.toContain(lore.id);
				got.push(lore.id);
				seen.add(loreBeat(lore).id);
			}
		}
		expect(got.sort()).toEqual(LORE.map((l) => l.id).sort());
		expect(loreCount(seen)).toMatchObject({ found: LORE.length, of: LORE.length });
		expect(loreRead(seen)).toEqual([...LORE]);
	});

	it("asks one giver only for what is theirs to give", () => {
		const seen = new Set<string>(BEAT_IDS);
		for (const giver of new Set(LORE.filter((l) => l.where === "gift").map((l) => l.giver ?? ""))) {
			for (let pick = 0; pick < 1; pick += 0.1) expect(loreAt("gift", seen, { level: MAX_LEVEL, pick, giver })?.giver).toBe(giver);
		}
		expect(loreAt("gift", seen, { level: MAX_LEVEL, giver: "nobody at all" })).toBeUndefined();
	});

	it("takes any pick, even one off either end", () => {
		for (const pick of [-3, 0, 0.5, 1, 7, Number.NaN]) {
			const lore = loreAt("wreck", new Set(), { level: MAX_LEVEL, pick: Number.isNaN(pick) ? undefined : pick });
			expect(lore?.where).toBe("wreck");
		}
	});

	it("counts as found by its card's id or its own", () => {
		const first = LORE[0];
		if (!first) throw new Error("no lore");
		expect([...foundIn(new Set([`lore:${first.id}`]))]).toEqual([first.id]);
		expect([...foundIn(new Set([first.id]))]).toEqual([first.id]);
		expect(foundIn(new Set(["something else"])).size).toBe(0);
	});
});

describe("a fragment's card", () => {
	it("reads the title and the text, has one answer, and is seen under an id that marks it found", () => {
		for (const lore of LORE) {
			const card = loreBeat(lore);
			expect(card.id).toBe(`lore:${lore.id}`);
			expect(card.says).toBe(`${lore.title}. ${lore.text}`);
			expect(card.choices).toHaveLength(1);
			expect(card.when({ rank: 0, houses: 0, residents: 0, fouled: false, blockaded: false, choices: {} })).toBe(true);
			expect(foundIn(new Set([card.id])).has(lore.id)).toBe(true);
		}
	});

	it("is held up by the survivor, or by whoever is named", () => {
		const first = LORE[0];
		if (!first) throw new Error("no lore");
		expect(loreBeat(first).who.name).toBe("You");
		expect(loreBeat(first, CAST.otto).who).toBe(CAST.otto);
	});
});
