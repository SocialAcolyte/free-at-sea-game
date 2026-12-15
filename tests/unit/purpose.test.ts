import { describe, expect, it } from "vitest";
import { CHAPTERS, countOf, createPurpose, ENDINGS, type Fact, type Facts, type PurposeSave } from "@/game/purpose";

/** What the game would say: nothing done yet, on day 1, plus what is given. */
const facts = (set: Partial<Record<Fact, number>> = {}, owned: string[] = []): Facts => ({
	gathered: 0,
	made: 0,
	eaten: 0,
	nights: 0,
	pearls: 0,
	trips: 0,
	depth: 0,
	dug: 0,
	cave: 0,
	gems: 0,
	planted: 0,
	seas: 1,
	aloft: 0,
	mast: 0,
	lore: 0,
	guide: 0,
	day: 1,
	...set,
	owns: (id: string) => owned.includes(id),
});

/** A new game's arc, having had its first look. */
const fresh = () => {
	const purpose = createPurpose(null);
	purpose.update(facts());
	return purpose;
};

describe("the arc", () => {
	it("is six chapters, each with one goal, a why, what it opens and its steps", () => {
		expect(CHAPTERS.length).toBeGreaterThanOrEqual(4);
		expect(CHAPTERS.length).toBeLessThanOrEqual(6);
		expect(new Set(CHAPTERS.map((one) => one.id)).size).toBe(CHAPTERS.length);
		for (const one of CHAPTERS) {
			expect(one.goal.length).toBeGreaterThan(8);
			expect(one.why.length).toBeGreaterThan(60);
			expect(one.opens.length).toBeGreaterThan(4);
			expect(one.steps.length).toBeGreaterThan(0);
			for (const step of one.steps) expect(step.owns || step.fact).toBeTruthy();
		}
		expect(Object.keys(ENDINGS)).toEqual(["home", "stay"]);
	});

	it("opens at chapter I with its goal on the line and its first step under it", () => {
		const purpose = fresh();
		const line = purpose.line();
		expect(line?.chapter).toBe("I · Afloat");
		expect(line?.items.map((item) => item.label)).toEqual(["Get through the first night afloat", "Take 3 things · 0 / 3"]);
		expect(line?.brief).toBe("I · Afloat · 0/4");
		const view = purpose.view();
		expect(view.chapter?.why).toMatch(/raft is the one place/);
		expect(view.card).toBeNull();
	});

	it("counts each step from when the chapter opened, in any order, and moves the line on to the first not met", () => {
		const purpose = fresh();
		purpose.update(facts({ gathered: 2 }));
		expect(purpose.line()?.items[1]?.label).toBe("Take 3 things · 2 / 3");
		// A fish eaten before the tool is made is not asked for again.
		purpose.update(facts({ gathered: 3, eaten: 1 }));
		expect(purpose.line()?.items[1]?.label).toBe("Make the first tool");
		purpose.update(facts({ gathered: 3, eaten: 1, made: 1 }));
		expect(purpose.line()?.items[1]?.label).toBe("Sleep a night afloat");
		expect(purpose.view().steps.map((step) => step.met)).toEqual([true, true, true, false]);
		expect(purpose.line()?.brief).toBe("I · Afloat · 3/4");
	});

	it("closes a chapter when its steps are met: a recap, a card to read, and the next chapter open", () => {
		const purpose = fresh();
		const shut = purpose.update(facts({ gathered: 5, made: 1, eaten: 1, nights: 1, day: 2 }));
		expect(shut).toEqual(["afloat"]);
		const view = purpose.view();
		expect(view.card?.title).toBe("Afloat");
		expect(view.card?.lines).toEqual(["Days 1 to 2", "5 things gathered", "1 thing made", "1 night afloat"]);
		expect(view.card?.next).toEqual({ n: "II", title: "The Shelf", goal: "Bring a pearl up from the reef shelf" });
		expect(view.chapter?.id).toBe("shelf");
		expect(purpose.line()?.items.map((item) => item.label)).toEqual(["Bring a pearl up from the reef shelf", "Make the shell-glass mask"]);
		// Read, it goes; the record of it stays.
		expect(purpose.read()).toBe(true);
		expect(purpose.view().card).toBeNull();
		expect(purpose.view().closed.map((one) => one.id)).toEqual(["afloat"]);
	});

	it("plays chapter II: the mask, a dive past 10 m that is remembered after coming up, and a pearl brought up after it opened", () => {
		const purpose = fresh();
		const done = { gathered: 5, made: 1, eaten: 1, nights: 1, pearls: 2, day: 2 };
		purpose.update(facts(done));
		purpose.read();
		// Pearls brought up before the chapter opened do not count.
		expect(purpose.view().steps.find((step) => step.id === "pearl")?.done).toBe(0);
		purpose.update(facts(done, ["knife", "mask"]));
		purpose.update(facts({ ...done, depth: 6 }, ["knife", "mask"]));
		expect(purpose.line()?.items[1]?.label).toBe("Dive past 10 m · 6 / 10 m");
		purpose.update(facts({ ...done, depth: 12 }, ["knife", "mask"]));
		// Back at the surface: the depth reached stays reached.
		purpose.update(facts({ ...done, depth: 0 }, ["knife", "mask"]));
		expect(purpose.line()?.items[1]?.label).toBe("Bring up a pearl");
		const shut = purpose.update(facts({ ...done, pearls: 3, guide: 4, day: 3 }, ["knife", "mask"]));
		expect(shut).toEqual(["shelf"]);
		expect(purpose.view().card?.lines).toEqual(["Days 2 to 3", "Down to 12 m", "1 pearl brought up", "4 creatures entered in the Field Guide"]);
		expect(purpose.view().chapter?.id).toBe("ashore");
	});

	it("keeps going where it stood across a save, card and all", () => {
		const purpose = fresh();
		purpose.update(facts({ gathered: 3, made: 1 }));
		const saved = JSON.parse(JSON.stringify(purpose.state())) as PurposeSave;
		const again = createPurpose(saved);
		// A save's own counts are not taken as totals: nothing is closed by coming back.
		expect(again.update(facts({ gathered: 3, made: 1 }))).toEqual([]);
		expect(again.view().steps.map((step) => step.met)).toEqual([true, true, false, false]);
		again.update(facts({ gathered: 3, made: 1, eaten: 1, nights: 1, day: 2 }));
		const unread = createPurpose(JSON.parse(JSON.stringify(again.state())) as PurposeSave);
		unread.update(facts({ gathered: 3, made: 1, eaten: 1, nights: 1, day: 2 }));
		expect(unread.view().card?.id).toBe("afloat");
	});

	it("lets a world from before the arc catch up quietly, at the first chapter it has not done", () => {
		const purpose = createPurpose(undefined);
		const shut = purpose.update(facts({ gathered: 80, made: 6, eaten: 9, nights: 12, pearls: 4, day: 14 }, ["knife", "mask"]));
		expect(shut).toEqual(["afloat"]);
		expect(purpose.view().card).toBeNull();
		expect(purpose.view().chapter?.id).toBe("shelf");
		// The depth is not in an old save: it is the one step left.
		expect(purpose.view().next?.id).toBe("dive");
	});

	it("ends with a choice of two endings, and says nothing more after", () => {
		const purpose = fresh();
		purpose.jump(CHAPTERS.length - 1, facts({ day: 30 }));
		expect(purpose.view().chapter?.id).toBe("survey");
		purpose.update(facts({ lore: 6, guide: 20, mast: 1, day: 31 }));
		const card = purpose.view().card;
		expect(card?.next).toBeNull();
		expect(card?.endings?.map((one) => one.id)).toEqual(["home", "stay"]);
		// The card cannot be put away without a choice.
		expect(purpose.read()).toBe(false);
		expect(purpose.read("stay")).toBe(true);
		expect(purpose.view().card?.ending?.title).toBe("Free at Sea");
		expect(purpose.view().card?.endings).toBeNull();
		purpose.read();
		expect(purpose.view().card).toBeNull();
		expect(purpose.view().ending).toBe("stay");
		expect(purpose.view().chapter).toBeNull();
		expect(purpose.line()).toBeNull();
		expect(purpose.update(facts({ lore: 9, guide: 40, mast: 2, day: 60 }))).toEqual([]);
	});

	it("is quiet in practice and Creative", () => {
		const purpose = createPurpose(null, { on: false });
		expect(purpose.update(facts({ gathered: 9, made: 2, eaten: 2, nights: 3 }))).toEqual([]);
		expect(purpose.line()).toBeNull();
		expect(purpose.view().chapter).toBeNull();
	});

	it("has nothing in it that runs on a clock, rewards at random, or grows for its own sake", () => {
		const purpose = fresh();
		// The same facts give the same answer however often or late they are looked at.
		for (let n = 0; n < 50; n++) purpose.update(facts({ gathered: 1, day: 1 + n }));
		expect(purpose.view().chapter?.id).toBe("afloat");
		expect(purpose.view().steps[0]?.done).toBe(1);
		expect(JSON.stringify(purpose.state())).not.toMatch(/streak|login|daily/i);
		// Every chapter ends: its steps have a finite count to reach.
		for (const one of CHAPTERS) for (const step of one.steps) expect(Number.isFinite(step.of) && step.of > 0).toBe(true);
	});

	it("says a count only where there is more than one thing to do", () => {
		expect(countOf({ id: "a", label: "", done: 4, of: 10, unit: "m", met: false })).toBe(" · 4 / 10 m");
		expect(countOf({ id: "a", label: "", done: 0, of: 1, unit: "", met: false })).toBe("");
		expect(countOf({ id: "a", label: "", done: 9, of: 3, unit: "", met: true })).toBe(" · 3 / 3");
	});
});
