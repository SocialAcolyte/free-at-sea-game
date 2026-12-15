/**
 * The arc: why the game is played and where it ends. The barge's last hand finishes the survey the Deepwater party
 * never could, from the water: six chapters, each one goal, each a page of the survey, each closing with a short
 * recap and a save, and then a choice of two endings (docs/purpose.md).
 *
 * A chapter's goal is met by its steps, read from what the game already counts (the standing goals' counts in todo.ts,
 * what is learned at the workbench, how deep, how far): counted from when the chapter opened, and met in any order.
 * Nothing here is random, nothing is timed, nothing is lost by being away, and nothing grows for its own sake. Plain
 * state and rules: the game says what stands (`update`), and reads the goal line, the chapter and the card to show.
 */

/** What the game tells the arc, twice a second. Counts are totals, ever; the rest are read as they stand now. */
export type Fact =
	/** Things gathered, things made at the workbench, fish eaten, nights ended afloat, pearls brought up, trips ashore and back by dark (todo.ts counts). */
	| "gathered"
	| "made"
	| "eaten"
	| "nights"
	| "pearls"
	| "trips"
	/** Metres under the water now, and metres dug below the ground where the colonist is now. */
	| "depth"
	| "dug"
	/** 1 while in a cave. */
	| "cave"
	/** Aquamarines held. */
	| "gems"
	/** Things planted on the land. */
	| "planted"
	/** Seas known, the home sea among them. */
	| "seas"
	/** 1 while flying. */
	| "aloft"
	/** Radio masts standing. */
	| "mast"
	/** Pages of what happened here found and read (lore.ts), and entries in the Field Guide. */
	| "lore"
	| "guide"
	/** The day of the calendar. */
	| "day";
export type Facts = Record<Fact, number> & { owns(id: string): boolean };

/** How a step reads its fact: `count`, the total gained since the chapter opened; `most`, the most it has stood at since; `stands`, as it is now. */
type How = "count" | "most" | "stands";
export interface Step {
	id: string;
	label: string;
	fact?: Fact;
	how?: How;
	of: number;
	/** Said after the count: "m". */
	unit?: string;
	/** Met when any of these is learned at the workbench. */
	owns?: readonly string[];
}

export interface Chapter {
	id: string;
	/** Its number, as it is written: "I". */
	n: string;
	title: string;
	/** The one thing to do, in a line. */
	goal: string;
	/** Why it matters here, in a few sentences: what tapping the goal line says. */
	why: string;
	/** What closing it opens: something new to see or do. */
	opens: string;
	steps: readonly Step[];
	/** The recap's own lines, from what stands now, what stood when the chapter opened, and the most each stood at since. */
	recap: (now: Facts, from: Record<Fact, number>, best: Record<Fact, number>) => string[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const since = (now: Facts, from: Record<Fact, number>, fact: Fact) => Math.max(0, now[fact] - from[fact]);

export const CHAPTERS: readonly Chapter[] = [
	{
		id: "afloat",
		n: "I",
		title: "Afloat",
		goal: "Get through the first night afloat",
		why: "The barge struck a shoal that was not on the chart, and the island it found is not safe after dark. The raft is the one place they do not come. Gather what the water gives, make a first tool, eat, and see one night through on the decks: everything after starts from there.",
		opens: "The workbench's tree, and the reef shelf under the raft",
		steps: [
			{ id: "take", label: "Take 3 things", fact: "gathered", how: "count", of: 3 },
			{ id: "tool", label: "Make the first tool", fact: "made", how: "count", of: 1 },
			{ id: "eat", label: "Eat a fish", fact: "eaten", how: "count", of: 1 },
			{ id: "sleep", label: "Sleep a night afloat", fact: "nights", how: "count", of: 1 },
		],
		recap: (now, from) => [plural(since(now, from, "gathered"), "thing") + " gathered", plural(since(now, from, "made"), "thing") + " made", plural(since(now, from, "nights"), "night") + " afloat"],
	},
	{
		id: "shelf",
		n: "II",
		title: "The Shelf",
		goal: "Bring a pearl up from the reef shelf",
		why: "The barge's log sounded four fathoms where the chart said forty: the bottom here has come up. Under the raft the shelf runs down from 10 m to 25 m, and on it lie the pearls the survey meant to grind its lenses from. Go down and see what the sea is now. A mask buys the breath to stay.",
		opens: "The shelf's life in the Field Guide, pearls for lenses, and the land by day",
		steps: [
			{ id: "mask", label: "Make the shell-glass mask", owns: ["mask"], of: 1 },
			{ id: "dive", label: "Dive past 10 m", fact: "depth", how: "most", of: 10, unit: "m" },
			{ id: "pearl", label: "Bring up a pearl", fact: "pearls", how: "count", of: 1 },
		],
		recap: (now, from, best) => [`Down to ${Math.round(best.depth)} m`, plural(since(now, from, "pearls"), "pearl") + " brought up", plural(since(now, from, "guide"), "creature") + " entered in the Field Guide"],
	},
	{
		id: "ashore",
		n: "III",
		title: "Ashore",
		goal: "Make a footing on the land, and be afloat by dark",
		why: "The survey camp lived ashore and did not come back. Their notes say what the land is good for: timber, stone, soil and fruit, by day. Plant there and build there, but be on the water by dusk: the Gaunts stop where the sea has been.",
		opens: "Building and planting on the land, and stone for the pick",
		steps: [
			{ id: "trip", label: "Go ashore and be afloat again by dark", fact: "trips", how: "count", of: 1 },
			{ id: "plant", label: "Plant 3 things on the land", fact: "planted", how: "count", of: 3 },
			{ id: "light", label: "Make a light against the dark", owns: ["torch", "lamp", "fire"], of: 1 },
		],
		recap: (now, from) => [plural(since(now, from, "trips"), "trip") + " ashore and back", plural(since(now, from, "planted"), "thing") + " planted"],
	},
	{
		id: "stone",
		n: "IV",
		title: "Under the Stone",
		goal: "Bring up an aquamarine from the ore rock",
		why: "Whatever lifted the island lifted the seabed with it. Under the sand there is clay, then stone at 8 m, ore rock at 24 m and bedrock at 50 m. The survey wanted to know what the island stands on. The deep rock is cut through with caves, and in it lies the sea-blue aquamarine.",
		opens: "Ore and gems for the best machines, and the caves",
		steps: [
			{ id: "stone", label: "Dig down to the stone", fact: "dug", how: "most", of: 8, unit: "m" },
			{ id: "ore", label: "Cut into the ore rock", fact: "dug", how: "most", of: 24, unit: "m" },
			{ id: "cave", label: "Find a cave in the rock", fact: "cave", how: "most", of: 1 },
			{ id: "gem", label: "Bring up an aquamarine", fact: "gems", how: "stands", of: 1 },
		],
		recap: (now, _from, best) => [`Dug to ${Math.round(best.dug)} m`, plural(now.gems, "aquamarine") + " in hand"],
	},
	{
		id: "beyond",
		n: "V",
		title: "Beyond",
		goal: "Chart three seas past your own",
		why: "The survey never got past the island. Out past the horizon lie other seas, a day's run apart: mangrove, kelp, ice, fire, and stranger water found only by night, fog or storm. Each is a page nobody has written. The tug takes you to the next one; the far ones are reached by air.",
		opens: "The far seas, their islands and their legends",
		steps: [
			{ id: "tug", label: "Learn the tug", owns: ["tug"], of: 1 },
			{ id: "sea", label: "Reach a new sea", fact: "seas", how: "count", of: 1 },
			{ id: "fly", label: "Take to the air", fact: "aloft", how: "most", of: 1 },
			{ id: "seas", label: "Chart three new seas", fact: "seas", how: "count", of: 3 },
		],
		recap: (now, from) => [plural(since(now, from, "seas"), "new sea") + " charted", plural(now.seas, "sea") + " known in all"],
	},
	{
		id: "survey",
		n: "VI",
		title: "The Survey",
		goal: "Send the survey home to Port Laurel",
		why: "Port Laurel thinks the barge was lost with all hands, and the yard still sends people to live ashore. Read back what happened here, put what lives in the sea in the Field Guide, put up a radio mast and send the survey. Then the choice is yours: go home with it, or stay.",
		opens: "The ending",
		steps: [
			{ id: "pages", label: "Find 6 pages of what happened here", fact: "lore", how: "stands", of: 6 },
			{ id: "guide", label: "Enter 20 creatures in the Field Guide", fact: "guide", how: "stands", of: 20 },
			{ id: "mast", label: "Put up a radio mast", fact: "mast", how: "stands", of: 1 },
		],
		recap: (now) => [plural(now.lore, "page") + " of what happened here", plural(now.guide, "creature") + " in the Field Guide", plural(now.seas, "sea") + " charted"],
	},
];

export type Ending = "home" | "stay";
export const ENDINGS: Record<Ending, { title: string; choice: string; text: string }> = {
	home: {
		title: "Home",
		choice: "Go home with it",
		text: "The survey went out on the weather band at two in the morning, and Port Laurel answered. The yard stopped sending people ashore. A boat came on the fourth day, and you went home with the notebook. The raft is still out there, riding to its anchor, whenever you want to look at it again.",
	},
	stay: {
		title: "Free at Sea",
		choice: "Stay",
		text: "The survey went out, Port Laurel answered, and you told them not to send a boat. The yard stopped sending people ashore. You stayed: a home that floats and dives, and the whole sea to look at. Nothing out there is waiting on you.",
	},
};

export interface PurposeSave {
	/** The chapter open, by index; `CHAPTERS.length` once the last is closed. */
	at: number;
	/** What stood when it opened. */
	from: Partial<Record<Fact, number>>;
	/** The most each fact has stood at since it opened. */
	best: Partial<Record<Fact, number>>;
	/** Steps of it met: met stays met. */
	met: string[];
	/** Chapters closed, with the day and what the recap said. */
	closed: { id: string; day: number; lines: string[] }[];
	/** A chapter closed whose card has not been read yet: shown again on coming back. */
	card: string | null;
	ending: Ending | null;
}

export interface StepView {
	id: string;
	label: string;
	done: number;
	of: number;
	unit: string;
	met: boolean;
}
export interface ChapterCard {
	id: string;
	n: string;
	title: string;
	goal: string;
	lines: string[];
	opens: string;
	/** The chapter that opens next; null after the last. */
	next: { n: string; title: string; goal: string } | null;
	/** The two endings, on the last chapter's card, until one is picked. */
	endings: { id: Ending; label: string }[] | null;
	/** The ending picked: its card says how it ended. */
	ending: { id: Ending; title: string; text: string } | null;
}
export interface PurposeView {
	on: boolean;
	/** The chapter open: null before the arc begins, and after the ending. */
	chapter: { id: string; n: string; title: string; goal: string; why: string; opens: string; index: number; of: number } | null;
	steps: StepView[];
	/** The first step not yet met. */
	next: StepView | null;
	closed: { id: string; n: string; title: string; day: number; lines: string[] }[];
	card: ChapterCard | null;
	ending: Ending | null;
}
/** The goal line as the HUD's `goals` takes it, with the short form shown when the words are off. */
export interface PurposeLine {
	label: string;
	chapter: string;
	items: { label: string; done: boolean }[];
	brief: string;
	purpose: true;
}

const ZERO = (): Record<Fact, number> => ({ gathered: 0, made: 0, eaten: 0, nights: 0, pearls: 0, trips: 0, depth: 0, dug: 0, cave: 0, gems: 0, planted: 0, seas: 0, aloft: 0, mast: 0, lore: 0, guide: 0, day: 1 });
const FACTS = Object.keys(ZERO()) as Fact[];
const numbers = (facts: Facts): Record<Fact, number> => Object.fromEntries(FACTS.map((fact) => [fact, facts[fact]])) as Record<Fact, number>;

/** How far along a step is, from what stands, what stood when its chapter opened, and the most since. */
export const progressOf = (step: Step, now: Facts, from: Partial<Record<Fact, number>>, best: Partial<Record<Fact, number>>): number => {
	if (step.owns) return step.owns.some((id) => now.owns(id)) ? 1 : 0;
	if (!step.fact) return 0;
	const fact = step.fact;
	if (step.how === "stands") return Math.max(0, now[fact]);
	if (step.how === "most") return Math.max(0, best[fact] ?? 0, now[fact]);
	return Math.max(0, now[fact] - (from[fact] ?? 0));
};

/** What a step's count says: "4 / 10 m", or nothing for one thing done or not. */
export const countOf = (step: StepView) => (step.of > 1 ? ` · ${Math.floor(Math.min(step.done, step.of))} / ${step.of}${step.unit ? ` ${step.unit}` : ""}` : "");

/**
 * The arc as it stands. `on` is false in practice and in Creative: it says nothing and closes nothing. A world saved
 * before the arc was written catches up quietly on its first look: chapters whose steps it has already done, counted
 * as totals, are closed without cards, and it opens at the first it has not.
 */
export const createPurpose = (saved: PurposeSave | null | undefined, { on = true }: { on?: boolean } = {}) => {
	const state: PurposeSave = saved
		? { at: saved.at, from: { ...saved.from }, best: { ...saved.best }, met: [...saved.met], closed: saved.closed.map((one) => ({ ...one, lines: [...one.lines] })), card: saved.card, ending: saved.ending }
		: { at: 0, from: {}, best: {}, met: [], closed: [], card: null, ending: null };
	/** No save of the arc: its first look counts every total from nothing, and closes quietly. */
	let catching = !saved;
	let last: Facts | null = null;

	const chapter = () => CHAPTERS[state.at] ?? null;
	const stepsOf = (now: Facts | null): StepView[] => {
		const open = chapter();
		if (!open) return [];
		return open.steps.map((step) => {
			const met = state.met.includes(step.id);
			const done = now ? progressOf(step, now, state.from, state.best) : 0;
			return { id: step.id, label: step.label, done: met ? Math.max(done, step.of) : done, of: step.of, unit: step.unit ?? "", met };
		});
	};
	const open = (now: Facts) => {
		state.from = catching ? { ...ZERO(), day: now.day } : numbers(now);
		state.best = {};
		state.met = [];
	};
	const cardOf = (id: string | null): ChapterCard | null => {
		const index = CHAPTERS.findIndex((one) => one.id === id);
		const shut = CHAPTERS[index];
		const record = state.closed.find((one) => one.id === id);
		if (!shut || !record) return null;
		const next = CHAPTERS[index + 1];
		const last = index === CHAPTERS.length - 1;
		const ending = state.ending ? { id: state.ending, ...ENDINGS[state.ending] } : null;
		return {
			id: shut.id,
			n: shut.n,
			title: shut.title,
			goal: shut.goal,
			lines: record.lines,
			opens: shut.opens,
			next: next ? { n: next.n, title: next.title, goal: next.goal } : null,
			endings: last && !state.ending ? (Object.keys(ENDINGS) as Ending[]).map((one) => ({ id: one, label: ENDINGS[one].choice })) : null,
			ending: last ? ending : null,
		};
	};

	const api = {
		on,
		/**
		 * What stands now: steps met are latched, and a chapter whose steps are all met closes, its recap written and its
		 * card waiting to be read. Returns the chapters closed by this look (closed quietly when catching up).
		 */
		update(now: Facts): string[] {
			last = now;
			if (!on) return [];
			const shut: string[] = [];
			if (catching && state.at === 0 && state.closed.length === 0) open(now);
			for (let guard = 0; guard < CHAPTERS.length; guard++) {
				const current = chapter();
				if (!current) break;
				for (const fact of FACTS) state.best[fact] = Math.max(state.best[fact] ?? 0, now[fact]);
				for (const step of current.steps) if (!state.met.includes(step.id) && progressOf(step, now, state.from, state.best) >= step.of) state.met.push(step.id);
				if (!current.steps.every((step) => state.met.includes(step.id))) break;
				const from = { ...ZERO(), ...state.from } as Record<Fact, number>;
				const days = Math.max(0, Math.floor(now.day) - Math.floor(from.day));
				const best = { ...ZERO(), ...state.best } as Record<Fact, number>;
				const lines = [days > 0 ? `Days ${Math.floor(from.day)} to ${Math.floor(now.day)}` : `Day ${Math.floor(now.day)}`, ...current.recap(now, from, best)];
				state.closed.push({ id: current.id, day: Math.floor(now.day), lines });
				if (!catching) state.card = current.id;
				shut.push(current.id);
				state.at++;
				open(now);
			}
			catching = false;
			return shut;
		},
		/** The goal line: the chapter, its goal, and the next step with how far along. Null when off and after the ending. */
		line(): PurposeLine | null {
			const open = chapter();
			if (!on || !open) return null;
			const steps = stepsOf(last);
			const next = steps.find((step) => !step.met) ?? null;
			const met = steps.filter((step) => step.met).length;
			return {
				label: "",
				chapter: `${open.n} · ${open.title}`,
				items: [{ label: open.goal, done: false }, ...(next ? [{ label: `${next.label}${countOf(next)}`, done: false }] : [])],
				brief: `${open.n} · ${open.title} · ${met}/${steps.length}`,
				purpose: true,
			};
		},
		view(): PurposeView {
			const open = chapter();
			const steps = stepsOf(last);
			return {
				on,
				chapter: on && open ? { id: open.id, n: open.n, title: open.title, goal: open.goal, why: open.why, opens: open.opens, index: state.at, of: CHAPTERS.length } : null,
				steps,
				next: steps.find((step) => !step.met) ?? null,
				closed: state.closed.flatMap((one) => {
					const spec = CHAPTERS.find((c) => c.id === one.id);
					return spec ? [{ id: one.id, n: spec.n, title: spec.title, day: one.day, lines: one.lines }] : [];
				}),
				card: on ? cardOf(state.card) : null,
				ending: state.ending,
			};
		},
		/**
		 * The card has been read. On the last chapter's card an ending is picked first: the card then says how it ended,
		 * and is read again to put it away.
		 */
		read(ending?: Ending) {
			const last = CHAPTERS[CHAPTERS.length - 1];
			if (state.card === last?.id && !state.ending) {
				if (!ending) return false;
				state.ending = ending;
				return true;
			}
			state.card = null;
			return true;
		},
		/** For tests: the chapter at `index` opened now, the ones before it closed with nothing said. */
		jump(index: number, now: Facts) {
			last = now;
			while (state.at < Math.min(index, CHAPTERS.length)) {
				const one = CHAPTERS[state.at];
				if (one && !state.closed.some((c) => c.id === one.id)) state.closed.push({ id: one.id, day: Math.floor(now.day), lines: [] });
				state.at++;
			}
			state.card = null;
			catching = false;
			open(now);
		},
		state: (): PurposeSave => ({ at: state.at, from: { ...state.from }, best: { ...state.best }, met: [...state.met], closed: state.closed.map((one) => ({ ...one, lines: [...one.lines] })), card: state.card, ending: state.ending }),
	};
	return api;
};
export type Purpose = ReturnType<typeof createPurpose>;
