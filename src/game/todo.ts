/**
 * A colonist's standing goals: three small things to do at a time, drawn from what the game already counts, each with
 * a small reward. One done is paid and another takes its place. The first four are a new Colonist's first hour, in the
 * order it is lived: hands on something, a tool, a meal, a night on the water. Plain state and rules: the game says when something
 * has been counted, and reads the list. Nothing here draws or keeps time.
 */
import type { ItemId } from "./survive";

/** What is counted. `streak` is nights running ended afloat and `housed` everyone who lives in the town: those two are read as they stand. The rest (`boat` is the tug's fittings learned) are counted from when a goal is taken up. */
export type Count = "pearls" | "fish" | "gathered" | "streak" | "housed" | "boat" | "turned" | "trips" | "made" | "eaten" | "nights";
const AS_IT_STANDS: readonly Count[] = ["streak", "housed"];

export interface Goal {
	id: string;
	label: string;
	count: Count;
	of: number;
	/** Experience (Survival only) and things into the store. */
	xp: number;
	gift: [ItemId, number][];
	/** Offered once only. */
	once?: boolean;
	/** Offered only when this is so. */
	when?: (view: TodoView) => boolean;
}
/** What the game knows that decides whether a goal can be offered. */
export interface TodoView {
	knife: boolean;
	/** Fittings for the tug not yet learned. */
	boatLeft: number;
	/** Whether there is land to go ashore on. */
	land: boolean;
	/** Whether this is a Colonist's own story: the first hour's ladder is theirs. */
	ladder?: boolean;
}

/** The pool, in the order it is drawn from. */
export const GOALS: readonly Goal[] = [
	{ id: "take", label: "Take 3 things", count: "gathered", of: 3, xp: 6, gift: [["shell", 1]], once: true, when: (view) => view.ladder === true },
	{ id: "tool", label: "Make the first tool", count: "made", of: 1, xp: 10, gift: [["wood", 1]], once: true, when: (view) => view.ladder === true },
	{ id: "eat", label: "Eat a fish", count: "eaten", of: 1, xp: 6, gift: [["fish", 1]], once: true, when: (view) => view.ladder === true },
	{ id: "sleep", label: "Sleep afloat", count: "nights", of: 1, xp: 20, gift: [["wood", 2]], once: true, when: (view) => view.ladder === true },
	{ id: "fish", label: "Land 5 fish", count: "fish", of: 5, xp: 20, gift: [["wood", 1]] },
	{ id: "pearls", label: "Bring up 3 pearls", count: "pearls", of: 3, xp: 40, gift: [["scrap", 3]] },
	{ id: "second", label: "House a second person", count: "housed", of: 2, xp: 40, gift: [["wood", 3]], once: true },
	{ id: "afloat", label: "Sleep afloat 3 nights running", count: "streak", of: 3, xp: 60, gift: [["fish", 2]] },
	{ id: "boat", label: "Learn a fitting for your boat", count: "boat", of: 1, xp: 30, gift: [["kelp", 2]], when: (view) => view.boatLeft > 0 },
	{ id: "shark", label: "Turn a shark with the knife", count: "turned", of: 1, xp: 40, gift: [["pearl", 1]], when: (view) => view.knife },
	{ id: "trip", label: "Go ashore and be afloat again by dark", count: "trips", of: 1, xp: 25, gift: [["fruit", 2]], when: (view) => view.land },
	{ id: "gather", label: "Gather 12 things", count: "gathered", of: 12, xp: 20, gift: [["shell", 1]] },
];
/** How many stand at a time. */
export const STANDING = 3;

export interface TodoSave {
	counts: [Count, number][];
	/** Each standing goal and what its count stood at when it was taken up. */
	standing: [string, number][];
	/** Goals done, in the order they were done: the last of them decides what is drawn next. */
	done: string[];
}
export interface TodoItem {
	id: string;
	label: string;
	done: number;
	of: number;
	reward: string;
}

export const createTodo = (saved: TodoSave | null | undefined, options: { survival: boolean; label: (item: ItemId, n: number) => string }) => {
	const counts = new Map<Count, number>(saved?.counts ?? []);
	let standing = (saved?.standing ?? []).filter(([id]) => GOALS.some((goal) => goal.id === id));
	const done = [...(saved?.done ?? [])];
	const have = (count: Count) => counts.get(count) ?? 0;
	const rewardOf = (goal: Goal) => [...(options.survival ? [`${goal.xp} XP`] : []), ...goal.gift.map(([item, n]) => `${n} ${options.label(item, n)}`)].join(" · ");
	const progress = (goal: Goal, from: number) => Math.max(0, Math.min(goal.of, AS_IT_STANDS.includes(goal.count) ? have(goal.count) : have(goal.count) - from));
	/** Fills the list up to three from the pool: the next after the one last done, skipping what stands, what is done for good, what cannot be offered, and what is already so. */
	const draw = (view: TodoView) => {
		const last = GOALS.findIndex((goal) => goal.id === done[done.length - 1]);
		for (let n = 1; n <= GOALS.length && standing.length < STANDING; n++) {
			const goal = GOALS[(last + n + GOALS.length) % GOALS.length];
			if (!goal || standing.some(([id]) => id === goal.id)) continue;
			if ((goal.once && done.includes(goal.id)) || (goal.when && !goal.when(view))) continue;
			if (AS_IT_STANDS.includes(goal.count) && have(goal.count) >= goal.of) {
				// Already so: a one-off is done with, and a streak begins again.
				if (goal.once) continue;
				counts.set(goal.count, 0);
			}
			standing.push([goal.id, have(goal.count)]);
		}
	};
	return {
		/** Something has been counted: `by` more of it. */
		add(count: Count, by = 1) {
			counts.set(count, have(count) + by);
		},
		/** Something that is read as it stands: set to what it is now. */
		set(count: Count, to: number) {
			counts.set(count, to);
		},
		/** The goals done since last asked, each to be paid; the list is filled up again. */
		settle(view: TodoView): Goal[] {
			const paid: Goal[] = [];
			standing = standing.filter(([id, from]) => {
				const goal = GOALS.find((g) => g.id === id);
				if (!goal) return false;
				if (progress(goal, from) < goal.of) return true;
				paid.push(goal);
				done.push(goal.id);
				if (goal.count === "streak") counts.set("streak", 0);
				return false;
			});
			draw(view);
			return paid;
		},
		list: (): TodoItem[] =>
			standing.flatMap(([id, from]) => {
				const goal = GOALS.find((g) => g.id === id);
				return goal ? [{ id, label: goal.label, done: progress(goal, from), of: goal.of, reward: rewardOf(goal) }] : [];
			}),
		rewardOf,
		state: (): TodoSave => ({ counts: [...counts], standing: standing.map(([id, from]) => [id, from]), done: done.slice(-40) }),
	};
};
export type Todo = ReturnType<typeof createTodo>;
