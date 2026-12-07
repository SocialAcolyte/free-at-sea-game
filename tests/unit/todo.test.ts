import { describe, expect, it } from "vitest";
import { createTodo, GOALS, STANDING } from "@/game/todo";

const view = { knife: true, boatLeft: 3, land: true };
const make = (saved?: Parameters<typeof createTodo>[0]) => createTodo(saved, { label: (item, n) => (n === 1 ? item : `${item}s`) });
/** A list with the first hour behind it: the four goals every game opens with are done. */
const settled = () => make({ counts: [], standing: [], done: ["take", "tool", "eat", "sleep"] });

describe("the standing goals", () => {
	it("stand three at a time, from what can be offered", () => {
		const todo = settled();
		expect(todo.settle(view)).toEqual([]);
		expect(todo.list().map((item) => item.id)).toEqual(["fish", "pearls", "second"]);
		expect(todo.list().every((item) => item.done === 0 || item.id === "second")).toBe(true);
		expect(STANDING).toBe(3);
	});

	it("leave out what cannot be done yet", () => {
		const todo = settled();
		todo.settle(view);
		todo.add("fish", 5);
		todo.add("pearls", 3);
		todo.set("housed", 2);
		const paid = todo.settle({ knife: false, boatLeft: 0, land: false });
		expect(paid.map((goal) => goal.id)).toEqual(["fish", "pearls", "second"]);
		// No knife, nothing left to fit, no land: the shark, the fitting and the trip ashore are not offered.
		expect(todo.list().map((item) => item.id)).toEqual(["afloat", "gather", "fish"]);
	});

	it("count from when a goal is taken up, pay it once, and put another in its place", () => {
		const todo = settled();
		todo.settle(view);
		todo.add("pearls", 2);
		expect(todo.list().find((item) => item.id === "pearls")).toMatchObject({ done: 2, of: 3, reward: "Renown 8 · 3 scraps" });
		expect(todo.settle(view)).toEqual([]);
		todo.add("pearls", 4);
		const paid = todo.settle(view);
		expect(paid.map((goal) => goal.id)).toEqual(["pearls"]);
		expect(todo.settle(view)).toEqual([]);
		const next = todo.list();
		expect(next).toHaveLength(3);
		expect(next.some((item) => item.id === "pearls")).toBe(false);
		// The pearls brought up before a goal stood do not count toward it the next time round.
		expect(next.every((item) => item.done < item.of)).toBe(true);
	});

	it("read a run of nights as it stands, and begin it again once paid", () => {
		const todo = make({ counts: [], standing: [["afloat", 0]], done: [] });
		todo.add("streak");
		todo.add("streak");
		expect(todo.list()[0]).toMatchObject({ id: "afloat", done: 2 });
		todo.set("streak", 0);
		expect(todo.list()[0]?.done).toBe(0);
		for (let n = 0; n < 3; n++) todo.add("streak");
		expect(todo.settle(view).map((goal) => goal.id)).toContain("afloat");
		expect(todo.state().counts.find(([count]) => count === "streak")?.[1]).toBe(0);
	});

	it("offer a one-off once, and not at all if it is already so", () => {
		const todo = settled();
		todo.set("housed", 5);
		todo.settle(view);
		expect(todo.list().map((item) => item.id)).not.toContain("second");
	});

	it("say the reward as Renown first, then the things, in the game's own words", () => {
		const todo = settled();
		todo.settle(view);
		expect(todo.list().find((item) => item.id === "fish")?.reward).toBe("Renown 4 · 1 wood");
		for (const goal of GOALS) {
			expect(todo.rewardOf(goal), goal.id).toMatch(new RegExp(`^Renown ${goal.renown} · `));
			expect(todo.rewardOf(goal), goal.id).not.toMatch(/XP/);
		}
		expect(todo.rewardOf(GOALS.find((goal) => goal.id === "sleep") ?? (GOALS[0] as (typeof GOALS)[number]))).toBe("Renown 4 · 2 woods");
	});

	it("come back from a save as they were", () => {
		const todo = settled();
		todo.settle(view);
		todo.add("fish", 3);
		const again = make(todo.state());
		expect(again.state()).toEqual(todo.state());
		expect(again.list()).toEqual(todo.list());
		// A goal the game no longer has is dropped, not kept as a blank.
		expect(make({ counts: [], standing: [["gone", 0]], done: [] }).list()).toEqual([]);
	});

	it("has a reward for every goal, and no two alike in name", () => {
		expect(new Set(GOALS.map((goal) => goal.id)).size).toBe(GOALS.length);
		for (const goal of GOALS) {
			expect(Number.isInteger(goal.renown) && goal.renown >= 1, goal.id).toBe(true);
			expect(goal.gift.length > 0 && goal.of > 0, goal.id).toBe(true);
			expect(goal).not.toHaveProperty("xp");
		}
	});

	it("pays the most Renown for what takes longest", () => {
		const renown = Object.fromEntries(GOALS.map((goal) => [goal.id, goal.renown]));
		expect(renown).toEqual({ take: 1, tool: 2, eat: 1, sleep: 4, fish: 4, pearls: 8, second: 8, afloat: 12, boat: 6, shark: 8, trip: 5, gather: 4 });
	});

	it("open every game with the first hour, in the order it is lived", () => {
		const todo = make();
		const mine = view;
		expect(GOALS.slice(0, 4).map((goal) => goal.id)).toEqual(["take", "tool", "eat", "sleep"]);
		todo.settle(mine);
		expect(todo.list().map((item) => item.label)).toEqual(["Take 3 things", "Make the first tool", "Eat a fish"]);
		todo.add("gathered", 3);
		expect(todo.settle(mine).map((goal) => goal.id)).toEqual(["take"]);
		// The next rung takes its place, and each is asked once.
		expect(todo.list().map((item) => item.id)).toEqual(["tool", "eat", "sleep"]);
		todo.add("made");
		todo.add("eaten");
		todo.add("nights");
		expect(todo.settle(mine).map((goal) => goal.id)).toEqual(["tool", "eat", "sleep"]);
		expect(todo.list().map((item) => item.id)).toEqual(["fish", "pearls", "second"]);
		for (let n = 0; n < 40; n++) {
			todo.add("fish", 5);
			todo.add("pearls", 3);
			todo.add("gathered", 12);
			todo.settle(mine);
			expect(todo.list().some((item) => ["take", "tool", "eat", "sleep"].includes(item.id))).toBe(false);
		}
	});

	it("open the first hour whatever the game can offer: its four goals wait on nothing", () => {
		for (const goal of GOALS.slice(0, 4)) expect(goal.when, goal.id).toBeUndefined();
		for (const save of [undefined, null]) {
			const todo = make(save);
			todo.settle({ knife: false, boatLeft: 0, land: false });
			expect(todo.list().map((item) => item.id)).toEqual(["take", "tool", "eat"]);
		}
	});
});
