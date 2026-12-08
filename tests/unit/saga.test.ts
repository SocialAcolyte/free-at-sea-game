import { describe, expect, it } from "vitest";
import { CREDITS_PER_ITEM, GATHER_PER_MINUTE, ITEMS, type ItemId, itemIn, materialsFor, named, NIGHT_LINES, WATCH_LINES, worth } from "@/game/saga";
import { SEABED } from "@/game/seabed";
import { MAPS } from "@/game/world";
import { sum } from "./helpers";

const ITEM_IDS = Object.keys(ITEMS) as ItemId[];
/** Everything bought by its price, by the id its bill is drawn up under: the seabed builds, a new base and a lane. */
const SOLD = [...SEABED.map((s) => s.id as string), "base", "lane"];

describe("bills in materials", () => {
	it("stand four credits to an item, at ten items gathered a minute", () => {
		expect(CREDITS_PER_ITEM).toBe(4);
		expect(GATHER_PER_MINUTE).toBe(10);
		// A 20-credit anchor is five items; nothing that costs anything is fewer than two.
		expect(sum(Object.values(materialsFor("anchor", 20)))).toBe(5);
		expect(sum(Object.values(materialsFor("anchor", 1)))).toBe(2);
	});

	it("charge nothing for what is free", () => {
		expect(materialsFor("anchor", 0)).toEqual({});
		expect(materialsFor("anchor", -20)).toEqual({});
		expect(materialsFor("anchor", Number.NaN)).toEqual({});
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

	it("have a recipe of their own for every build, and plain carpentry for anything else", () => {
		const plain = JSON.stringify(materialsFor("no such build", 4000));
		expect(SOLD.filter((id) => JSON.stringify(materialsFor(id, 4000)) === plain)).toEqual([]);
		// The hex builds have gone: what is left of their names is priced as carpentry, wood and scrap.
		for (const gone of ["house", "port", "flotation", "upper", "dome"]) expect(JSON.stringify(materialsFor(gone, 4000)), gone).toBe(plain);
		expect(Object.keys(materialsFor("no such build", 4000)).sort()).toEqual(["scrap", "wood"]);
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

	it("never ask for pearls for anything bought by its price", () => {
		for (const id of SOLD) expect(materialsFor(id, 4000).pearl, id).toBeUndefined();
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

describe("the creature's name", () => {
	it("goes into a line through the four placeholders", () => {
		expect(named("{Lurker} and {lurkers}; {Lurkers} and a {lurker}.", "gaunt")).toBe("Gaunt and gaunts; Gaunts and a gaunt.");
		expect(named("{Lurkers}", "fox", "foxes")).toBe("Foxes");
	});

	it("is a lurker until it is called something else", () => {
		expect(named("A {lurker}. {Lurkers}")).toBe("A lurker. Lurkers");
		expect(named("Nothing to name")).toBe("Nothing to name");
	});
});

describe("the lines of the night and the watch", () => {
	it("are there, each with something to say", () => {
		expect(NIGHT_LINES.length).toBeGreaterThan(6);
		expect(WATCH_LINES.length).toBeGreaterThan(1);
		for (const line of [...NIGHT_LINES, ...WATCH_LINES]) expect(line.trim().length).toBeGreaterThan(0);
	});

	it("name the creature only through the four placeholders", () => {
		for (const line of [...NIGHT_LINES, ...WATCH_LINES]) {
			for (const held of line.match(/\{[^}]*\}/g) ?? []) expect(["{lurker}", "{lurkers}", "{Lurker}", "{Lurkers}"], line).toContain(held);
			expect(named(line, "gaunt"), line).not.toMatch(/[{}]/);
		}
	});

	it("keep the first six for dusk, before the creatures are out", () => {
		for (const line of NIGHT_LINES.slice(0, 6)) expect(line, line).not.toMatch(/\{/);
		expect(NIGHT_LINES[6]).toContain("{lurkers}");
	});

	it("are each said once", () => {
		const lines = [...NIGHT_LINES, ...WATCH_LINES];
		expect(new Set(lines).size).toBe(lines.length);
	});
});
