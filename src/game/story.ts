/**
 * The story: a founding on borrowed money, a town that cannot agree what it wants to be, a Minister ashore who
 * means to have it numbered, a chapter for each rank, and three ways to end it. Beats are cards like any
 * visitor's; what the player answers is remembered and brought back later. Nothing here draws or keeps time: the
 * game asks which beat is due and applies what the answer says.
 *
 * It follows from Survival: everyone ashore has seen ten minutes of film of a quay off an island. A town carried
 * on from a Survival keeps that run's answers (`told`, `owed`, and the rest) beside its own, and a few lines here
 * look at them. A town founded fresh has none, and every such line has a plain form.
 *
 * Inside the town there are three minds, each with a face:
 *   the Charter   Tess Achebe, schoolteacher: be recognised by the Mainland, and get a postcode out of it
 *   the Drift     Ines Brine, first settler: be on no map at all
 *   the Ledger    Emil Moreau, chandler: sell a share and let somebody else do the worrying
 * and ashore there is Minister Voss, who signed the paper writing the barge off with all hands.
 */
import type { Mood } from "./faces";
import type { Effect } from "./incidents";

export interface Cast {
	id: number;
	name: string;
	job: string;
}
/**
 * The people who recur. Hale, Fenn, Voss and Sato also turn up among the ordinary visitors.
 *
 *   Otto Quay      keeps a ledger and speaks from it. Never says thank you; says "paid"
 *   Ines Brine     short, practical. Judges everything by the water
 *   Tess Achebe    talks about the children, and through them
 *   Emil Moreau    tells you what he made on it before he tells you what it was
 *   Cormac Vane    his name, his firm, a number, then "for good"
 *   Envoy Hale     delivers lines he did not write: "I am told to say". Notices the tea
 *   Ada Fenn       counts species. Blunt
 *   Minister Voss  "we". Never raises his voice and never says the town's name
 *   Rui Sato       one question at a time
 */
export const CAST = {
	otto: { id: 9001, name: "Otto Quay", job: "Supplier" },
	ines: { id: 7101, name: "Ines Brine", job: "First Settler" },
	vane: { id: 7102, name: "Cormac Vane", job: "Vane Deepwater" },
	tess: { id: 7103, name: "Tess Achebe", job: "Schoolteacher" },
	emil: { id: 7104, name: "Emil Moreau", job: "Chandler" },
	hale: { id: 7001, name: "Envoy Hale", job: "The Mainland" },
	fenn: { id: 7002, name: "Ada Fenn", job: "Reef Watch" },
	rui: { id: 7003, name: "Rui Sato", job: "The Daily Tide" },
	voss: { id: 7005, name: "Minister Voss", job: "Foreign Office" },
} as const satisfies Record<string, Cast>;

/** A chapter for each rank: its name, what it asks, and what reaching the next rank brings. */
export const CHAPTERS: readonly { title: string; goal: string; consequence: string }[] = [
	{ title: "The Quay", goal: "Feed the first households by net and by pen", consequence: "At Colony the Mainland notices: an envoy comes to count the decks, and visitors and tidal waves begin" },
	{ title: "First Winter", goal: "Wire every deck and open a school", consequence: "At Settlement Vane Deepwater makes his offer, the town meets, and envoys ask for tribute" },
	{ title: "The Offer", goal: "Ship goods and keep the harbour clear", consequence: "At Town the Mainland contests the flag: you choose how to keep it" },
	{ title: "Contested Water", goal: "Grow to a city on the path you chose", consequence: "At City the Minister comes himself, and it is settled" },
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
/** Whether Envoy Hale has reason to think well of the town. */
const warm = (c: Choices) => is(c, "hale", "tea", "owes");

const GOOD_PRESS: Effect = { label: "Good press", mood: 0.06, income: 1.1, seconds: 120 };

/** What earlier answers lend the town's case at the Sea Court, in Lawyers. */
export const courtHelp = (c: Choices) =>
	(is(c, "vane", "partner") ? 2 : 0) + (is(c, "lean", "flag") ? 1 : 0) + (is(c, "act", "seen") ? 1 : 0) - (is(c, "pledge", "broken") ? 1 : 0) - (is(c, "voss", "blames") ? 1 : 0) - (is(c, "notes", "sold") ? 1 : 0);
/** And at the treaty table, in Diplomats. */
export const treatyHelp = (c: Choices) =>
	(is(c, "reef", "ally") ? 2 : 0) + (warm(c) ? 1 : 0) + (is(c, "press", "open") ? 1 : 0) + (is(c, "flag", "under") ? 1 : 0) - (is(c, "voss", "blames") ? 1 : 0) - (is(c, "cable", "cut") ? 1 : 0);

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
		id: "tess",
		who: CAST.tess,
		mood: "happy",
		says: (c) =>
			`Tess Achebe. I showed my class ashore the film, the ten minutes on the quay. Eleven of them drew houses on the water. ${
				is(c, "told", "island") ? "One drew the beach at night, from the description. I took that one off the wall." : "One asked why nobody in it ever looks at the island. I had no answer."
			} I have come to teach on the houses.`,
		when: (v) => v.houses >= 3,
		delay: 15,
		choices: [{ label: "There will be a school", effect: { label: "A teacher aboard", mood: 0.03, seconds: 90 } }],
	},
	{
		id: "hale-first",
		who: CAST.hale,
		mood: "fine",
		says: "Envoy Hale, for the Mainland. I am told to say that the Minister has seen the film and does not regard it as a precedent. I am also told to count your decks. It is a long row back. May I come aboard?",
		when: (v) => v.rank >= 1,
		delay: 8,
		choices: [
			{ label: "Come aboard. There is tea", note: "Remembered", set: { hale: "tea" }, effect: { label: "The envoy stays for tea", mood: 0.02, seconds: 60 } },
			{ label: "Count them from the gangway", note: "Remembered", set: { hale: "gangway" }, news: "Envoy Hale counts from the gangway" },
		],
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
		says: "Ada Fenn, Reef Watch. We surveyed your water. Ines Brine sent us. Forty-one species inside the moorings. Cleanest town on the shelf, and we will say so.",
		when: (v) => is(v.choices, "pledge", "clean", "warned") && v.rank >= 3 && !v.fouled,
		delay: 30,
		choices: [{ label: "Thank her", set: { pledge: "kept", reef: "ally" }, effect: { label: "Reef Watch praise", mood: 0.06, income: 1.1, seconds: 180 } }],
	},
	{
		id: "press-first",
		who: CAST.rui,
		mood: "fine",
		says: (c) => `Rui Sato, The Daily Tide. ${c.told ? "I filmed the ten minutes this all started with." : "My paper filmed the ten minutes this all started with."} My editor wants to know what a whole town of it looks like. Do I get the decks, or the gangway?`,
		when: (v) => v.rank >= 1 && v.residents >= 30,
		delay: 25,
		choices: [
			{ label: "The run of the decks", ifHappy: true, note: "Works if the town is happy · Remembered", set: { press: "open" }, failSet: { press: "open" }, effect: GOOD_PRESS, failed: { label: "The Tide prints what it saw", mood: -0.05, seconds: 100 } },
			{ label: "Our own writers will brief you", needs: "Journalist", note: "Remembered", set: { press: "own" }, failSet: { press: "own" }, effect: GOOD_PRESS, failed: { label: "The Tide calls it a press release", mood: -0.03, seconds: 80 } },
			{ label: "No comment", note: "Remembered", set: { press: "shut" }, effect: { label: "Rumours", mood: -0.03, seconds: 60 } },
		],
	},
	{
		id: "vane",
		who: CAST.vane,
		mood: "happy",
		says: "Cormac Vane, Vane Deepwater. I have watched the film twice, which is twice more than my board. 300 credits today. In return my ships carry a tenth of your exports, for good.",
		when: (v) => v.rank >= 2,
		delay: 25,
		choices: [
			{ label: "Take the money", note: "+300 · ports paid −10% for good", gain: 300, set: { vane: "partner" }, news: "Vane Deepwater is a partner: ports paid −10%" },
			{ label: "Make it a loan", needs: "Lawyer", note: "+300 now · 400 due at Town", gain: 300, set: { vane: "loan" }, news: "Vane's loan: 400 credits due at Town", failSet: { vane: "refused" }, failed: { label: "Vane walks out: ports paid −20%", exports: 0.8, seconds: 90 } },
			{ label: "Decline", set: { vane: "refused" }, news: "Cormac Vane will remember that" },
		],
	},
	{
		id: "meeting",
		who: CAST.tess,
		mood: "fine",
		says: "The net shed was full last night. Three motions. Mine: apply to the Mainland for a charter, and get a postcode and a doctor's licence out of it. Ines Brine's: take the name off the quay and the cable off the seabed. Emil Moreau's: sell Cormac Vane a third and let him do the worrying. Nobody voted. They want to know which way the mayor leans.",
		when: (v) => v.rank >= 2 && Boolean(v.choices.vane),
		delay: 45,
		choices: [
			{ label: "A charter", note: "Remembered", set: { lean: "flag" }, effect: { label: "Charter petition: ports paid +10%", exports: 1.1, seconds: 150 } },
			{ label: "Off the map", note: "Remembered", set: { lean: "drift" }, effect: { label: "Left alone", mood: 0.05, seconds: 150 } },
			{ label: "Hear Moreau out", note: "+150 · Remembered", gain: 150, set: { lean: "ledger" }, news: "Emil Moreau opens a book of shares" },
		],
	},
	{
		id: "survey",
		who: CAST.hale,
		mood: "fine",
		says: (c) => `${warm(c) ? "Not my idea, for what that is worth. " : ""}The Ministry is sending four surveyors to the island in the film. The Minister wishes it shown that an island is an island. They need a boat and a pilot who knows that water, and yours do.`,
		when: (v) => v.rank >= 2 && Boolean(v.choices.hale),
		delay: 70,
		choices: [
			{ label: "Lend the boat. Have them off the beach by dark", note: "Remembered", set: { survey: "warned" }, news: "A boat goes to the island, with instructions" },
			{ label: "Lend the boat", note: "Remembered", set: { survey: "silent" }, news: "A boat goes to the island" },
			{ label: "No boat", note: "Remembered", set: { survey: "refused" }, news: "The Ministry will hire a boat elsewhere" },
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
		says: "You turned me down, so I bought the survey block next door. My rigs go in upstream of your pens. Nothing personal. I had four people on an island once and I do not take water personally.",
		when: (v) => is(v.choices, "vane", "refused") && v.rank >= 3,
		delay: 40,
		choices: [
			{ label: "Protest to the Mainland", needs: "Diplomat", help: (c) => (warm(c) ? 1 : 0), set: { vane: "rival" }, failSet: { vane: "rival" }, effect: { label: "Vane's licence pulled", mood: 0.04, seconds: 90 }, failed: { label: "Vane's rigs: fish −20%", fish: 0.8, seconds: 180 } },
			{ label: "Buy the block", cost: 250, set: { vane: "bought" }, news: "Vane's block is yours" },
			{ label: "Let him drill", set: { vane: "rival" }, effect: { label: "Vane's rigs: fish −20%", fish: 0.8, seconds: 180 } },
		],
	},
	{
		id: "survey-warned",
		who: CAST.hale,
		mood: "sad",
		says: "The surveyors were off the beach by dusk, as your pilot told them. One went back up for his theodolite. We have three surveyors and his notebook. The last page is a drawing of a table. The Minister has closed the island by order. I left out of my report who warned us. I have not forgotten.",
		when: (v) => v.rank >= 3 && is(v.choices, "survey", "warned"),
		delay: 35,
		choices: [{ label: "Give him a cup of tea", set: { hale: "owes" }, effect: { label: "The envoy owes you one", mood: 0.03, seconds: 90 } }],
	},
	{
		id: "survey-silent",
		who: CAST.hale,
		mood: "sad",
		says: "The survey boat came back on the tide with nobody in it. Supper was laid out on the thwart for four, untouched. The Minister calls it sabotage, and your pilot was the last to see them.",
		when: (v) => v.rank >= 3 && is(v.choices, "survey", "silent"),
		delay: 35,
		choices: [{ label: "We lent a boat. That is all", set: { voss: "blames" }, effect: { label: "Under suspicion: ports paid −10%", mood: -0.05, exports: 0.9, seconds: 150 } }],
	},
	{
		id: "survey-refused",
		who: CAST.hale,
		mood: "fine",
		says: "The Ministry hired a boat elsewhere. I am not permitted to say how the survey went. The island is closed by order and the boatman has retired. You might have told us something.",
		when: (v) => v.rank >= 3 && is(v.choices, "survey", "refused"),
		delay: 35,
		choices: [{ label: "It was in the film", news: "The island in the film is closed by order" }],
	},
	{
		id: "path",
		who: CAST.hale,
		mood: "fine",
		says: (c) =>
			warm(c)
				? "I am told to say that the Mainland does not recognise this town, and that the flag is to come down. Or you may tell me how you mean to keep it. I would take a moment over the answer."
				: "The Mainland does not recognise this town. Strike the flag, or tell me how you mean to keep it.",
		when: (v) => v.rank >= 3,
		delay: 12,
		choices: [
			{ label: "By the law of the sea", note: "Lawyers settle it at City", set: { path: "law" }, effect: { label: "Case filed at the Sea Court", mood: 0.03, seconds: 120 } },
			{ label: "By treaty", note: "A happy town or Diplomats settle it", set: { path: "treaty" }, effect: { label: "Talks open: ports paid +10%", exports: 1.1, seconds: 150 } },
			{ label: "By staying put", note: "A blockade now, a longer one at City", set: { path: "defiance" }, effect: { label: "Blockade", income: 0.7, mood: 0.04, seconds: 90 } },
		],
	},
	{
		id: "tess-flag",
		who: CAST.tess,
		mood: "happy",
		says: "The children have made a flag. A quay and a pod on blue, and somebody has put a fish in the corner that was not asked for. Envoy Hale says we may fly it under the Mainland's, a hand lower.",
		when: (v) => v.rank >= 3 && Boolean(v.choices.path),
		delay: 40,
		choices: [
			{ label: "Fly it alone", note: "Remembered", set: { flag: "alone" }, effect: { label: "Their own flag", mood: 0.05, seconds: 150 } },
			{ label: "A hand lower, for now", note: "Remembered", set: { flag: "under" }, effect: { label: "Flown under the Mainland's: ports paid +10%", exports: 1.1, seconds: 150 } },
		],
	},
	{
		id: "ines-cable",
		who: CAST.ines,
		mood: "fine",
		says: (c) => `The Mainland cable was cut at slack water last night. That was me. ${is(c, "lean", "drift") ? "You said off the map, and I took you at your word." : "A town on a cable is a town on a lead."}`,
		when: (v) => v.rank >= 3 && Boolean(v.choices.path) && !is(v.choices, "pledge", "broken"),
		delay: 80,
		choices: [
			{ label: "Splice it", cost: 60, note: "Remembered", set: { cable: "spliced" }, news: "The cable is spliced. Ines Brine says nothing" },
			{ label: "Leave it cut", note: "Ports paid −10% for a while · Remembered", set: { cable: "cut" }, effect: { label: "Off the cable: ports paid −10%", exports: 0.9, mood: 0.05, seconds: 180 } },
		],
	},
	{
		id: "emil-notes",
		who: CAST.emil,
		mood: "happy",
		says: (c) =>
			is(c, "vane", "partner", "loan", "repaid")
				? "Emil Moreau, chandler. I have been selling notes on my shed to Cormac Vane's people, at a profit. So has half the quayside. He holds paper on forty decks now. I thought the mayor should hear it from somebody who made money on it."
				: "Emil Moreau, chandler. I have been selling notes on my shed to a firm called Shelf Holdings, at a profit. So has half the quayside. It holds paper on forty decks now. I am told it has nothing to do with Cormac Vane. I am told a great many things.",
		when: (v) => v.rank >= 3 && Boolean(v.choices.lean),
		delay: 110,
		choices: [
			{ label: "Buy the notes back", cost: 200, note: "Remembered", set: { notes: "bought" }, news: "The notes are bought back" },
			{ label: "A by-law: no deck is owned from ashore", needs: "Lawyer", note: "Remembered", set: { notes: "barred" }, failSet: { notes: "sold" }, effect: { label: "Decks stay in the town", mood: 0.04, seconds: 120 }, failed: { label: "By-law struck down", mood: -0.03, seconds: 90 } },
			{ label: "It is their paper to sell", note: "Remembered", set: { notes: "sold" }, news: "Forty decks are owned from ashore" },
		],
	},
	{
		id: "voss-act",
		who: CAST.voss,
		mood: "fine",
		says: (c) =>
			`Minister Voss. I signed the paper that wrote a barge off with all hands. I then watched them eat soup on the evening news. We do not intend to be surprised twice. ${
				is(c, "voss", "blames") ? "You have already cost us four surveyors. " : ""
			}The Harbours Act goes to a vote this session: every floating structure numbered, licensed and moored to a Mainland port. Yours is the one the House will have in mind.`,
		when: (v) => v.rank >= 4,
		delay: 10,
		choices: [
			{ label: "Bring the committee out to see it", ifHappy: true, note: "Works if the town is happy · Remembered", set: { act: "seen" }, failSet: { act: "passed" }, effect: { label: "The committee was impressed", mood: 0.04, seconds: 120 }, failed: { label: "The committee saw enough", mood: -0.04, seconds: 120 } },
			{ label: "We will not be moored", note: "Remembered", set: { act: "defied" }, effect: { label: "Stood firm", mood: 0.04, seconds: 80 } },
			{ label: "What would it cost to be left out of it?", note: "A tenth of income for a while · Remembered", set: { act: "fee" }, effect: { label: "The Minister's exemption fee", income: 0.9, seconds: 180 } },
		],
	},
	{
		id: "court",
		who: CAST.voss,
		mood: "fine",
		says: (c) =>
			`The Sea Court sits. ${
				is(c, "pledge", "broken") ? "Ines Brine is on our witness list. " : is(c, "vane", "partner") ? "Vane's lawyers are on your side of the room. " : is(c, "notes", "sold") ? "We will be asking who owns the decks you say are yours. " : ""
			}${is(c, "voss", "blames") ? "We will also be asking about a boat. " : ""}Bring your case.`,
		when: (v) => v.rank >= 4 && is(v.choices, "path", "law") && !v.choices.recognised,
		delay: 30,
		again: 150,
		choices: [
			{ label: "Argue it", needs: "Lawyer", help: courtHelp, set: { recognised: "law" }, effect: { label: "The Sea Court rules for the town", mood: 0.08, income: 1.1, seconds: 180 }, failed: { label: "Case adjourned", mood: -0.03, seconds: 60 } },
			{ label: "Ask for more time", news: "The court will sit again" },
		],
	},
	{
		id: "treaty",
		who: CAST.voss,
		mood: "fine",
		says: (c) =>
			`${is(c, "reef", "ally") ? "Reef Watch speaks well of you. " : ""}${is(c, "cable", "cut") ? "We note the cable. " : ""}${is(c, "reef", "ally") ? "Show us a town worth a treaty." : "Sign as a protectorate, or show us a town worth a treaty."}`,
		when: (v) => v.rank >= 4 && is(v.choices, "path", "treaty") && !v.choices.recognised,
		delay: 30,
		again: 150,
		choices: [
			{ label: "Show them the town", ifHappy: true, note: "Works if the town is happy", set: { recognised: "treaty" }, effect: { label: "Treaty signed", mood: 0.08, income: 1.1, seconds: 180 }, failed: { label: "Talks stall", mood: -0.03, seconds: 60 } },
			{ label: "Send the diplomats", needs: "Diplomat", help: treatyHelp, set: { recognised: "treaty" }, effect: { label: "Treaty signed", mood: 0.08, income: 1.1, seconds: 180 }, failed: { label: "Talks stall", mood: -0.03, seconds: 60 } },
			{ label: "Ask for more time", news: "Minister Voss will call again" },
		],
	},
	{
		id: "siege",
		who: CAST.hale,
		mood: "sad",
		says: (c) =>
			`${is(c, "hale", "owes") ? "I asked to be the one to tell you. " : ""}The fleet is outside${is(c, "vane", "partner") ? ", and Vane's ships have gone home" : ""}. Nothing in or out until the flag comes down.${
				is(c, "cable", "cut") ? " I see you have saved us the trouble of cutting the cable." : ""
			}`,
		when: (v) => v.rank >= 4 && is(v.choices, "path", "defiance") && !v.choices.recognised && !v.choices.siege,
		delay: 30,
		again: 120,
		choices: [
			{ label: "Hold out", note: "Blockade for 150 seconds", set: { siege: "on" }, effect: { label: "Blockade", income: 0.5, exports: 0.5, seconds: 150 } },
			{ label: "Hold out, and run the line at night", needs: "Sailor", note: "Blockade for 150 seconds, lighter if it works", set: { siege: "on" }, failSet: { siege: "on" }, effect: { label: "Blockade", income: 0.7, exports: 0.6, seconds: 150 }, failed: { label: "Blockade", income: 0.45, exports: 0.5, seconds: 150 } },
			{ label: "Not yet", news: "Envoy Hale will be back" },
		],
	},
	{
		id: "siege-hale",
		who: CAST.hale,
		mood: "fine",
		says: "I am not here. The fleet's supply ship leaves on Thursdays and is back on Fridays. On Thursday nights the eastern picket is one cutter with a cook at the wheel. I did not say so.",
		when: (v) => is(v.choices, "siege", "on") && v.blockaded && !v.choices.recognised && warm(v.choices),
		delay: 25,
		choices: [{ label: "You were never here", effect: { label: "Boats through the line: income +30%", income: 1.3, mood: 0.03, seconds: 100 } }],
	},
	{
		id: "siege-over",
		who: CAST.hale,
		mood: "sad",
		says: (c) => (warm(c) ? "The fleet is going home. The Minister's words are that you cost more to starve than you are worth. Mine are different, and I will keep them." : "The fleet is going home. You cost more to starve than you are worth."),
		when: (v) => is(v.choices, "siege", "on") && !v.blockaded && !v.choices.recognised,
		delay: 3,
		choices: [{ label: "Raise the flag", set: { recognised: "defiance" }, effect: { label: "Blockade outlasted", mood: 0.1, seconds: 180 } }],
	},
	{
		id: "otto-ledger",
		who: CAST.otto,
		mood: "fine",
		says: (c) =>
			`Recognised. Good. A town that exists can be sent a bill. ${
				is(c, "owed", "keep")
					? "You once told a camera I could come and unbolt my decks. I have brought a spanner and an invoice. Pick one."
					: is(c, "owed", "pay")
						? "You once told a camera I would be paid deck by deck. I have counted the decks."
						: "One quay and one deck, on my credit, and interest since the day you cast off."
			}`,
		when: (v) => Boolean(v.choices.recognised),
		delay: 25,
		choices: [
			{ label: "Pay him", cost: 300, note: "Remembered", set: { otto: "paid" }, effect: { label: "The quay is paid off", mood: 0.04, seconds: 120 } },
			{ label: "Put it on the slate", note: "Remembered", set: { otto: "slate" }, news: "Otto Quay turns the page and writes it down again" },
		],
	},
];

/** The last thing Country takes, as the chosen path words it. */
export const recognition = (choices: Choices) => {
	const path = choices.path;
	return { label: path === "law" ? "Sea Court ruling" : path === "treaty" ? "Treaty signed" : path === "defiance" ? "Blockade outlasted" : "Answer the Mainland at Town", done: Boolean(choices.recognised) };
};

/** What the player has chosen so far, each as a short line. */
export const remembered = (choices: Choices): string[] => {
	const tables: [string, Record<string, string>][] = [
		["hale", { tea: "Gave Envoy Hale tea", gangway: "Kept Envoy Hale on the gangway", owes: "Envoy Hale owes the town one" }],
		["pledge", { clean: "Promised Ines Brine clean water", warned: "Ines Brine is waiting for the digging to move", broken: "Broke the clean-water promise", kept: "Kept the clean-water promise", dig: "Chose ore over clean water" }],
		["press", { open: "Gave The Daily Tide the run of the decks", own: "Briefed The Daily Tide yourselves", shut: "Told The Daily Tide no comment" }],
		["vane", { partner: "Vane Deepwater carries a tenth of exports", loan: "Owes Cormac Vane 400 credits at Town", repaid: "Paid Cormac Vane back in full", refused: "Turned Cormac Vane down", rival: "Cormac Vane drills next door", bought: "Bought Cormac Vane's block" }],
		["lean", { flag: "Leans to a Mainland charter", drift: "Leans to staying off the map", ledger: "Heard Emil Moreau out" }],
		["survey", { warned: "Lent the Ministry a boat, and a warning", silent: "Lent the Ministry a boat and said nothing", refused: "Refused the Ministry a boat" }],
		["voss", { blames: "Minister Voss blames the town for four surveyors" }],
		["path", { law: "Keeping the flag by law", treaty: "Keeping the flag by treaty", defiance: "Keeping the flag by staying put" }],
		["flag", { alone: "The children's flag flies alone", under: "The children's flag flies a hand under the Mainland's" }],
		["cable", { spliced: "Spliced the cable Ines Brine cut", cut: "Left the Mainland cable cut" }],
		["notes", { bought: "Bought back the notes on forty decks", barred: "No deck may be owned from ashore", sold: "Forty decks are owned from ashore" }],
		["act", { seen: "Showed the Harbours Act committee the town", passed: "The committee saw the town on a bad day", defied: "Told Minister Voss the town will not be moored", fee: "Paid to be left out of the Harbours Act" }],
		["otto", { paid: "Paid Otto Quay for the quay", slate: "Otto Quay's bill is on the slate" }],
	];
	const lines = tables.map(([key, table]) => table[choices[key] ?? ""]).filter((line): line is string => Boolean(line));
	if (choices.recognised) lines.push("Recognised");
	return lines;
};

export interface Ending {
	title: string;
	lines: string[];
}
/** How it ends when the last rank is reached: how it was won, then what became of the Act, the town's three minds, and the people. */
export const wonEnding = (choices: Choices, day: number): Ending => {
	const c = choices;
	const by = c.recognised ?? c.path ?? "law";
	const title = by === "treaty" ? "Independence by treaty" : by === "defiance" ? "Independence by defiance" : "Independence by law";
	const first =
		by === "treaty"
			? "Minister Voss signed. The Mainland buys what you ship and leaves the rest alone."
			: by === "defiance"
				? "The fleet went home. Nobody ashore signed anything, and nobody came back."
				: "The Sea Court ruled the water yours. The Mainland filed no appeal.";
	const act = is(c, "act", "seen")
		? "The Harbours Act was withdrawn. Minister Voss says it was never about one town."
		: is(c, "act", "defied")
			? "The Harbours Act passed. No floating structure has yet been found to number."
			: is(c, "act", "fee")
				? "The Harbours Act passed with one exemption. You paid for it."
				: is(c, "act", "passed")
					? "The Harbours Act passed. The number on the home quay was painted over the same night."
					: "";
	const minds = is(c, "notes", "sold")
		? "Forty decks are owned from ashore, and the owners have a vote."
		: is(c, "lean", "drift")
			? is(c, "cable", "cut")
				? "The town is on no Mainland chart. The post comes by boat."
				: "The town is on no Mainland chart. The cable is the only thing that knows where it is."
			: is(c, "flag", "alone")
				? "The children's flag flies alone, fish and all."
				: is(c, "flag", "under")
					? "The children's flag went up a hand, to the top of the pole."
					: is(c, "lean", "flag")
						? "Tess Achebe's school has a postcode."
						: "";
	const ines =
		c.pledge === "broken"
			? "Ines Brine left for the Reef Watch and did not come back."
			: c.pledge === "dig"
				? "Ines Brine fishes further out now, past the mines."
				: is(c, "cable", "cut")
					? "Ines Brine still fishes off the home quay. Nobody has asked her about the cable."
					: "Ines Brine still fishes off the home quay.";
	const vane = c.vane === "partner" ? "Vane Deepwater carries a tenth of everything, for good." : c.vane === "repaid" ? "Cormac Vane was paid in full." : c.vane === "rival" ? "Cormac Vane's rigs still stand next door." : c.vane === "bought" ? "Cormac Vane's block is yours." : "";
	const envoy = is(c, "voss", "blames")
		? "Nobody has asked about the four surveyors since."
		: is(c, "hale", "owes")
			? "Envoy Hale took early retirement and a berth on the east quay."
			: is(c, "hale", "tea")
				? "Envoy Hale still rows out, unofficially. He brings his own cup."
				: "";
	const otto = is(c, "otto", "slate") ? "Otto Quay still has the quay down as owed. He has stopped sending the bill." : "Otto Quay says the quay is paid off.";
	return { title, lines: [`Day ${day}`, first, act, minds, ines, vane, envoy, otto].filter(Boolean) };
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
	const decks = choices.vane === "partner" || choices.vane === "loan" || choices.notes === "sold" ? "Cormac Vane bought the decks for scrap." : "Otto Quay towed the quay back to the yard.";
	const voss = choices.act ? "Minister Voss had each deck numbered before it left." : choices.hale ? "Envoy Hale counted the decks out, as he had counted them in." : "";
	return { title: "Deserted", lines: [`Day ${day} · reached ${rank}`, why, decks, voss].filter(Boolean) };
};
