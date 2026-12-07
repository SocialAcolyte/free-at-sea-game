import { describe, expect, it } from "vitest";
import { foundIn, LORE, loreAt, loreBeat, loreCount, loreRead, type LoreWhere } from "@/game/lore";
import type { Cast } from "@/game/story";
import { seeded } from "./helpers";

const PLACES: LoreWhere[] = ["wreck", "camp", "beach", "radio", "gift"];

describe("the fragments", () => {
	it("have unique ids, plainly spelled", () => {
		const ids = LORE.map((l) => l.id);
		expect(ids.filter((id, n) => ids.indexOf(id) !== n)).toEqual([]);
		for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
	});

	it.each(LORE.map((l) => [l.id, l] as const))("%s has a title, a text and a place it turns up", (_id, lore) => {
		expect(PLACES).toContain(lore.where);
		expect(lore.title.trim().length).toBeGreaterThan(0);
		expect(lore.text.trim().length).toBeGreaterThan(20);
		expect(`${lore.title} ${lore.text}`).not.toMatch(/undefined|[{}]/);
		if (lore.by !== undefined) expect(lore.by.trim().length).toBeGreaterThan(0);
	});

	it("wait on nothing but being found: no level, no card told first, nobody named to give them", () => {
		for (const lore of LORE) for (const gone of ["level", "after", "giver"]) expect(lore, lore.id).not.toHaveProperty(gone);
	});

	it("turn up in every kind of place", () => {
		const count = loreCount(new Set());
		expect(count).toMatchObject({ found: 0, of: LORE.length });
		for (const place of PLACES) expect(count[place].of, place).toBeGreaterThan(0);
		expect(PLACES.reduce((sum, place) => sum + count[place].of, 0)).toBe(LORE.length);
	});
});

describe("finding them", () => {
	it("gives something up in every place from the start, with nothing read", () => {
		for (const place of PLACES) expect(loreAt(place, new Set())?.where, place).toBe(place);
	});

	it("gives up any fragment of the place that has not been found, and none of another place", () => {
		const open = (where: LoreWhere, seen: ReadonlySet<string>) => new Set(Array.from({ length: 200 }, (_, n) => loreAt(where, seen, { pick: n / 200 })?.id));
		for (const place of PLACES) {
			const there = LORE.filter((l) => l.where === place).map((l) => l.id);
			expect([...open(place, new Set())].sort(), place).toEqual([...there].sort());
			// One read is not given again; the rest still are.
			const read = there[0] as string;
			expect([...open(place, new Set([`lore:${read}`]))].sort(), place).toEqual(there.filter((id) => id !== read).sort());
		}
	});

	it("gives the first not yet found when no pick is made, and nothing once the place is read out", () => {
		for (const place of PLACES) {
			const there = LORE.filter((l) => l.where === place);
			expect(loreAt(place, new Set())).toBe(there[0]);
			expect(loreAt(place, new Set(there.map((l) => l.id)))).toBeUndefined();
		}
	});

	it("never gives the same one twice, and every one can be found", () => {
		const next = seeded(3);
		const seen = new Set<string>();
		const got: string[] = [];
		for (const place of PLACES) {
			for (let guard = 0; guard <= LORE.length; guard++) {
				const lore = loreAt(place, seen, { pick: next() });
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

	it("takes any pick, even one off either end", () => {
		for (const pick of [-3, 0, 0.5, 1, 7, Number.NaN]) {
			const lore = loreAt("wreck", new Set(), { pick: Number.isNaN(pick) ? undefined : pick });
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
			// It is shown when it is found: it has no condition of its own.
			expect(card).not.toHaveProperty("when");
			expect(card.choices[0]?.label).toBe(lore.where === "radio" ? "Switch it off" : lore.where === "gift" ? "Keep it" : "Put it in the log");
			expect(foundIn(new Set([card.id])).has(lore.id)).toBe(true);
		}
	});

	it("is held up by the survivor, or by whoever is named", () => {
		const first = LORE[0];
		if (!first) throw new Error("no lore");
		expect(loreBeat(first).who.name).toBe("You");
		const otto: Cast = { id: 12, name: "Otto Brandt", job: "Sailor" };
		expect(loreBeat(first, otto).who).toBe(otto);
	});
});
