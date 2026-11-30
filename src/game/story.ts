/**
 * The story: a founding on borrowed money, a few people who keep coming back, a chapter for each rank, and three
 * ways to end it. Beats are cards like any visitor's; what the player answers is remembered and brought back later.
 * Nothing here draws or keeps time: the game asks which beat is due and applies what the answer says.
 */
import type { Mood } from "./faces";
import type { Effect } from "./incidents";

export interface Cast {
	id: number;
	name: string;
	job: string;
}
/** The people who recur. Hale, Fenn and Voss also turn up among the ordinary visitors. */
export const CAST = {
	otto: { id: 9001, name: "Otto Quay", job: "Supplier" },
	ines: { id: 7101, name: "Ines Brine", job: "First Settler" },
	vane: { id: 7102, name: "Cormac Vane", job: "Vane Deepwater" },
	hale: { id: 7001, name: "Envoy Hale", job: "The Mainland" },
	fenn: { id: 7002, name: "Ada Fenn", job: "Reef Watch" },
	voss: { id: 7005, name: "Minister Voss", job: "Foreign Office" },
} as const satisfies Record<string, Cast>;

/** A chapter for each rank: its name, what it asks, and what reaching the next rank brings. */
export const CHAPTERS: readonly { title: string; goal: string; consequence: string }[] = [
	{ title: "The Quay", goal: "Feed the first households by net and by pen", consequence: "At Colony the Mainland notices: visitors and tidal waves begin" },
	{ title: "First Winter", goal: "Wire every deck and open a school", consequence: "At Settlement Vane Deepwater makes his offer, and envoys ask for tribute" },
	{ title: "The Offer", goal: "Ship goods and keep the harbour clear", consequence: "At Town the Mainland contests the flag: you choose how to keep it" },
	{ title: "Contested Water", goal: "Grow to a city on the path you chose", consequence: "At City the Mainland comes to settle it" },
	{ title: "The Reckoning", goal: "Win recognition your way, then grow into a country", consequence: "At Country the town is free, by law, by treaty or by defiance" },
	{ title: "Free at Sea", goal: "", consequence: "" },
];

/** What the player has chosen, by name; and what the game can see of the town. */
export type Choices = Record<string, string>;
export interface StoryView {
	rank: number;
	houses: number;
	residents: number;
	/** A mine or factory beside a fish pen, or a reef spoiled. */
	fouled: boolean;
	/** Whether the town is under a blockade just now. */
	blockaded: boolean;
	choices: Choices;
}

export interface StoryChoice {
	label: string;
	note?: string;
	/** Remembered when picked (and it works). */
	set?: Choices;
	/** Remembered when it calls on a trade or on a happy town and that fails. */
	failSet?: Choices;
	effect?: Effect;
	failed?: Effect;
	/** The trade it calls on, and extra hands earlier choices lend or take away. */
	needs?: string;
	help?: (choices: Choices) => number;
	ifHappy?: boolean;
	/** Credits it costs, or brings in. */
	cost?: number;
	gain?: number;
	/** The line of news when it is done. */
	news?: string;
}

export interface Beat {
	id: string;
	who: Cast;
	mood: Mood;
	says: string | ((choices: Choices) => string);
	when: (view: StoryView) => boolean;
	/** Seconds it must have been due before it is shown. */
	delay?: number;
	/** Seconds before it can come again while it is still due; left out, it comes once. */
	again?: number;
	choices: StoryChoice[];
}

const is = (choices: Choices, key: string, ...values: string[]) => values.includes(choices[key] ?? "");

export const BEATS: readonly Beat[] = [
	{
		id: "founding",
		who: CAST.otto,
		mood: "fine",
		says: "One quay and one deck, on my credit. The Mainland says you will be back by winter. Cast a net off the quay and prove them wrong.",
		when: (v) => v.rank === 0 && v.houses === 0,
		delay: 2,
		choices: [{ label: "Cast off", news: "Chapter 1 · The Quay" }],
	},
	{
		id: "ines",
		who: CAST.ines,
		mood: "happy",
		says: "First in. I gave up a flat ashore for this. I fish, so keep the water worth fishing.",
		when: (v) => v.houses >= 1,
		delay: 6,
		choices: [{ label: "Welcome aboard", effect: { label: "First settler", mood: 0.04, seconds: 90 } }],
	},
	{
		id: "pledge",
		who: CAST.ines,
		mood: "fine",
		says: "People ashore ask what kind of town this is. Promise me no digging beside the pens or over the reef.",
		when: (v) => v.rank >= 1,
		delay: 20,
		choices: [
			{ label: "Promise clean water", note: "Remembered", set: { pledge: "clean" }, effect: { label: "Clean-water pledge", mood: 0.05, seconds: 150 } },
			{ label: "Ore pays the bills", note: "Remembered", set: { pledge: "dig" }, effect: { label: "Miners sign on: income +10%", income: 1.1, seconds: 150 } },
		],
	},
	{
		id: "pledge-broken",
		who: CAST.ines,
		mood: "sad",
		says: "You promised clean water. There is digging on top of the fish.",
		when: (v) => is(v.choices, "pledge", "clean") && v.fouled,
		delay: 15,
		choices: [
			{ label: "We will move it", note: "90 seconds", set: { pledge: "warned" }, news: "Ines Brine gives it 90 seconds" },
			{ label: "It stays", set: { pledge: "broken" }, effect: { label: "Broken promise", mood: -0.08, seconds: 180 } },
		],
	},
	{
		id: "ines-leaves",
		who: CAST.ines,
		mood: "sad",
		says: "Ninety seconds, you said. I am taking my boat to the Reef Watch.",
		when: (v) => is(v.choices, "pledge", "warned") && v.fouled,
		delay: 90,
		choices: [{ label: "Let her go", set: { pledge: "broken" }, effect: { label: "Broken promise", mood: -0.08, seconds: 180 } }],
	},
	{
		id: "pledge-kept",
		who: CAST.fenn,
		mood: "happy",
		says: "Reef Watch surveyed your water. Ines Brine sent us. Cleanest town on the shelf, and we will say so.",
		when: (v) => is(v.choices, "pledge", "clean", "warned") && v.rank >= 3 && !v.fouled,
		delay: 30,
		choices: [{ label: "Thank her", set: { pledge: "kept", reef: "ally" }, effect: { label: "Reef Watch praise", mood: 0.06, income: 1.1, seconds: 180 } }],
	},
	{
		id: "vane",
		who: CAST.vane,
		mood: "happy",
		says: "Cormac Vane, Vane Deepwater. 300 credits today. In return my ships carry a tenth of your exports, for good.",
		when: (v) => v.rank >= 2,
		delay: 25,
		choices: [
			{ label: "Take the money", note: "+300 · ports paid −10% for good", gain: 300, set: { vane: "partner" }, news: "Vane Deepwater is a partner: ports paid −10%" },
			{ label: "Make it a loan", needs: "Lawyer", note: "+300 now · 400 due at Town", gain: 300, set: { vane: "loan" }, news: "Vane's loan: 400 credits due at Town", failSet: { vane: "refused" }, failed: { label: "Vane walks out: ports paid −20%", exports: 0.8, seconds: 90 } },
			{ label: "Decline", set: { vane: "refused" }, news: "Cormac Vane will remember that" },
		],
	},
	{
		id: "vane-due",
		who: CAST.vane,
		mood: "fine",
		says: "The loan is due. 400 credits, or my ships take their tenth after all.",
		when: (v) => is(v.choices, "vane", "loan") && v.rank >= 3,
		delay: 20,
		choices: [
			{ label: "Pay him", cost: 400, set: { vane: "repaid" }, effect: { label: "Debt cleared", mood: 0.03, seconds: 90 } },
			{ label: "Give him the tenth", note: "Ports paid −10% for good", set: { vane: "partner" }, news: "Vane Deepwater is a partner: ports paid −10%" },
		],
	},
	{
		id: "vane-rival",
		who: CAST.vane,
		mood: "fine",
		says: "You turned me down, so I bought the survey block next door. My rigs go in upstream of your pens.",
		when: (v) => is(v.choices, "vane", "refused") && v.rank >= 3,
		delay: 40,
		choices: [
			{ label: "Protest to the Mainland", needs: "Diplomat", set: { vane: "rival" }, failSet: { vane: "rival" }, effect: { label: "Vane's licence pulled", mood: 0.04, seconds: 90 }, failed: { label: "Vane's rigs: fish −20%", fish: 0.8, seconds: 180 } },
			{ label: "Buy the block", cost: 250, set: { vane: "bought" }, news: "Vane's block is yours" },
			{ label: "Let him drill", set: { vane: "rival" }, effect: { label: "Vane's rigs: fish −20%", fish: 0.8, seconds: 180 } },
		],
	},
	{
		id: "path",
		who: CAST.hale,
		mood: "fine",
		says: "The Mainland does not recognise this town. Strike the flag, or tell me how you mean to keep it.",
		when: (v) => v.rank >= 3,
		delay: 12,
		choices: [
			{ label: "By the law of the sea", note: "Lawyers settle it at City", set: { path: "law" }, effect: { label: "Case filed at the Sea Court", mood: 0.03, seconds: 120 } },
			{ label: "By treaty", note: "A happy town or Diplomats settle it", set: { path: "treaty" }, effect: { label: "Talks open: ports paid +10%", exports: 1.1, seconds: 150 } },
			{ label: "By staying put", note: "A blockade now, a longer one at City", set: { path: "defiance" }, effect: { label: "Blockade", income: 0.7, mood: 0.04, seconds: 90 } },
		],
	},
	{
		id: "court",
		who: CAST.voss,
		mood: "fine",
		says: (c) => (is(c, "pledge", "broken") ? "The Sea Court sits. Ines Brine is on our witness list. Bring your case." : is(c, "vane", "partner") ? "The Sea Court sits. Vane's lawyers are on your side of the room. Bring your case." : "The Sea Court sits. Bring your case."),
		when: (v) => v.rank >= 4 && is(v.choices, "path", "law") && !v.choices.recognised,
		delay: 30,
		again: 150,
		choices: [
			{ label: "Argue it", needs: "Lawyer", help: (c) => (is(c, "vane", "partner") ? 2 : 0) - (is(c, "pledge", "broken") ? 1 : 0), set: { recognised: "law" }, effect: { label: "The Sea Court rules for the town", mood: 0.08, income: 1.1, seconds: 180 }, failed: { label: "Case adjourned", mood: -0.03, seconds: 60 } },
			{ label: "Ask for more time", news: "The court will sit again" },
		],
	},
	{
		id: "treaty",
		who: CAST.voss,
		mood: "fine",
		says: (c) => (is(c, "reef", "ally") ? "Reef Watch speaks well of you. Show me a town worth a treaty." : "Sign as a protectorate, or show me a town worth a treaty."),
		when: (v) => v.rank >= 4 && is(v.choices, "path", "treaty") && !v.choices.recognised,
		delay: 30,
		again: 150,
		choices: [
			{ label: "Show them the town", ifHappy: true, note: "Works if the town is happy", set: { recognised: "treaty" }, effect: { label: "Treaty signed", mood: 0.08, income: 1.1, seconds: 180 }, failed: { label: "Talks stall", mood: -0.03, seconds: 60 } },
			{ label: "Send the diplomats", needs: "Diplomat", help: (c) => (is(c, "reef", "ally") ? 2 : 0), set: { recognised: "treaty" }, effect: { label: "Treaty signed", mood: 0.08, income: 1.1, seconds: 180 }, failed: { label: "Talks stall", mood: -0.03, seconds: 60 } },
			{ label: "Ask for more time", news: "Minister Voss will call again" },
		],
	},
	{
		id: "siege",
		who: CAST.hale,
		mood: "sad",
		says: (c) => (is(c, "vane", "partner") ? "The fleet is outside, and Vane's ships have gone home. Nothing in or out until the flag comes down." : "The fleet is outside. Nothing in or out until the flag comes down."),
		when: (v) => v.rank >= 4 && is(v.choices, "path", "defiance") && !v.choices.recognised && !v.choices.siege,
		delay: 30,
		again: 120,
		choices: [
			{ label: "Hold out", note: "Blockade for 150 seconds", set: { siege: "on" }, effect: { label: "Blockade", income: 0.5, exports: 0.5, seconds: 150 } },
			{ label: "Not yet", news: "Envoy Hale will be back" },
		],
	},
	{
		id: "siege-over",
		who: CAST.hale,
		mood: "sad",
		says: "The fleet is going home. You cost more to starve than you are worth.",
		when: (v) => is(v.choices, "siege", "on") && !v.blockaded && !v.choices.recognised,
		delay: 3,
		choices: [{ label: "Raise the flag", set: { recognised: "defiance" }, effect: { label: "Blockade outlasted", mood: 0.1, seconds: 180 } }],
	},
];

/** The last thing Country takes, as the chosen path words it. */
export const recognition = (choices: Choices) => {
	const path = choices.path;
	return { label: path === "law" ? "Sea Court ruling" : path === "treaty" ? "Treaty signed" : path === "defiance" ? "Blockade outlasted" : "Answer the Mainland at Town", done: Boolean(choices.recognised) };
};

/** What the player has chosen so far, each as a short line. */
export const remembered = (choices: Choices): string[] => {
	const lines: string[] = [];
	const pledge: Record<string, string> = { clean: "Promised Ines Brine clean water", warned: "Ines Brine is waiting for the digging to move", broken: "Broke the clean-water promise", kept: "Kept the clean-water promise", dig: "Chose ore over clean water" };
	const vane: Record<string, string> = { partner: "Vane Deepwater carries a tenth of exports", loan: "Owes Cormac Vane 400 credits at Town", repaid: "Paid Cormac Vane back in full", refused: "Turned Cormac Vane down", rival: "Cormac Vane drills next door", bought: "Bought Cormac Vane's block" };
	const path: Record<string, string> = { law: "Keeping the flag by law", treaty: "Keeping the flag by treaty", defiance: "Keeping the flag by staying put" };
	for (const [key, table] of [
		["pledge", pledge],
		["vane", vane],
		["path", path],
	] as const) {
		const line = table[choices[key] ?? ""];
		if (line) lines.push(line);
	}
	if (choices.recognised) lines.push("Recognised");
	return lines;
};

export interface Ending {
	title: string;
	lines: string[];
}
/** How it ends when the last rank is reached. */
export const wonEnding = (choices: Choices, day: number): Ending => {
	const by = choices.recognised ?? choices.path ?? "law";
	const title = by === "treaty" ? "Independence by treaty" : by === "defiance" ? "Independence by defiance" : "Independence by law";
	const first = by === "treaty" ? "Minister Voss signed. The Mainland buys what you ship and leaves the rest alone." : by === "defiance" ? "Envoy Hale's fleet went home. Nobody ashore signed anything, and nobody came back." : "The Sea Court ruled the water yours. Envoy Hale filed no appeal.";
	const ines = choices.pledge === "broken" ? "Ines Brine left for the Reef Watch and did not come back." : choices.pledge === "dig" ? "Ines Brine fishes further out now, past the mines." : "Ines Brine still fishes off the home quay.";
	const vane = choices.vane === "partner" ? "Vane Deepwater carries a tenth of everything, for good." : choices.vane === "repaid" ? "Cormac Vane was paid in full." : choices.vane === "rival" ? "Cormac Vane's rigs still stand next door." : choices.vane === "bought" ? "Cormac Vane's block is yours." : "";
	return { title, lines: [`Day ${day}`, first, ines, vane, "Otto Quay says the quay is paid off."].filter(Boolean) };
};
/** How it ends when the last household goes. `worst` is what weighed heaviest on them. */
export const lostEnding = (choices: Choices, day: number, rank: string, worst: string, blockaded: boolean): Ending => {
	const why =
		blockaded && choices.path === "defiance"
			? "The blockade held longer than the town did."
			: worst === "Hungry"
				? "The larder emptied before the nets filled."
				: worst === "No power" || worst === "Off the grid"
					? "The lights went out and nobody stayed to fix them."
					: worst === "Taxes" || worst === "Tax changes"
						? "They said the Mainland taxed them less."
						: worst === "No work"
							? "There was nothing for them to do out here."
							: worst === "Congestion"
								? "The boats queued at the quay until people stopped waiting."
								: worst === "Fouled water" || worst === "Oil"
									? "The water went bad and the fishers went first."
									: "The last household packed its boat.";
	return { title: "Deserted", lines: [`Day ${day} · reached ${rank}`, why, choices.vane === "partner" || choices.vane === "loan" ? "Cormac Vane bought the decks for scrap." : "Otto Quay towed the quay back to the yard."] };
};
