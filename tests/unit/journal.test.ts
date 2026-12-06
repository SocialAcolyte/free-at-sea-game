import { describe, expect, it } from "vitest";
import { GUIDE, guideGroups, HABITATS } from "@/game/fieldguide";
import { LORE, LORE_PLACES, loreGroups } from "@/game/lore";
import type { Journal } from "@/ui/fake";
import { journalList } from "@/ui/journalList";

/** A journal as the game gives it, with these guide entries and these fragments in. */
const journal = (guide: string[], lore: string[]): Journal => ({
	found: [
		...LORE.filter((l) => lore.includes(l.id)).map((l) => ({ id: l.id, title: l.title, text: l.text, where: l.where as string })),
		...GUIDE.filter((one) => guide.includes(one.id)).map((one) => ({ id: `guide:${one.id}`, title: one.title, text: one.text, where: `Field guide · ${one.latin}` })),
	],
	total: LORE.length + GUIDE.length,
	remembered: [],
	groups: [...loreGroups(new Set(lore)), ...guideGroups(new Set(guide))],
});

describe("where things are found", () => {
	it("puts every entry of the guide in one habitat, and every fragment in one place", () => {
		const placed = HABITATS.flatMap((habitat) => habitat.ids);
		expect([...placed].sort()).toEqual(GUIDE.map((one) => one.id).sort());
		expect(new Set(placed).size).toBe(placed.length);
		expect(LORE_PLACES.map((place) => place.id).sort()).toEqual([...new Set(LORE.map((l) => l.where))].sort());
		const counted = [...loreGroups(new Set()), ...guideGroups(new Set())].reduce((sum, group) => sum + group.of, 0);
		expect(counted).toBe(LORE.length + GUIDE.length);
	});

	it("says where to look in a line, without a full stop or an exclamation", () => {
		for (const group of [...HABITATS, ...LORE_PLACES]) {
			expect(group.label).toMatch(/^[A-Z]/);
			expect(group.look).toMatch(/^[A-Z][^.!]+$/);
		}
	});
});

describe("the journal's list", () => {
	it("heads each habitat with its own count", () => {
		const list = journalList(journal(["tang", "sergeant", "whale", "dolphin", "shark", "turtle"], ["manifest"]));
		const by = Object.fromEntries(list.map((head) => [head.label, head]));
		expect(by.Reef?.count).toBe("2 of 19");
		expect(by["Open water"]?.count).toBe("4 of 15");
		expect(by.Reef?.entries.map((each) => each.title)).toEqual(["Blue tang", "Sergeant major"]);
		expect(by.Reef?.more).toBe("17 more · On the seabed in warm water, swum close to");
		expect(by["Cold reef"]?.count).toBe("0 of 12");
		expect(by["Cold reef"]?.entries).toEqual([]);
	});

	it("never names what has not been found", () => {
		const found = ["tang", "whale"];
		const list = journalList(journal(found, []));
		const said = list.map((head) => [head.label, head.count, head.more, ...head.entries.map((each) => `${each.title} ${each.where}`)].join(" ")).join(" ");
		for (const one of GUIDE) {
			if (found.includes(one.id)) expect(said).toContain(one.title);
			else expect(said, one.title).not.toContain(one.title);
		}
		for (const fragment of LORE) expect(said, fragment.title).not.toContain(fragment.title);
	});

	it("has no line of where to look once a habitat is all in", () => {
		const hull = HABITATS.find((habitat) => habitat.id === "hull");
		const list = journalList(journal([...(hull?.ids ?? [])], []));
		const head = list.find((one) => one.id === "hull");
		expect(head?.count).toBe("4 of 4");
		expect(head?.more).toBe("");
	});

	it("lists a journal that does not say where things are found as one list", () => {
		const plain = { ...journal(["tang"], []), groups: undefined };
		expect(journalList(plain)).toEqual([{ id: "found", label: "Found", count: `1 of ${plain.total}`, entries: plain.found, more: "" }]);
		expect(journalList({ found: [], total: 24, remembered: [] })[0]?.more).toBe("Nothing found yet");
	});
});
