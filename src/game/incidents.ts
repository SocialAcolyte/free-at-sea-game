/**
 * The outside world: people who turn up wanting something once the town is big enough to notice, and what the sea
 * does on its own. How a visit goes depends on who lives in the town: a choice that calls on a trade works better
 * the more of that trade there are.
 */
import type { Mood } from "./faces";

/** Something that hangs over the town for a while. */
export interface Effect {
	label: string;
	/** Multiplies what the town takes in. */
	income?: number;
	/** Added to every mood. */
	mood?: number;
	/** Multiplies what fishing makes. */
	fish?: number;
	/** Multiplies what ports are paid for ore and goods. */
	exports?: number;
	seconds: number;
}

export interface Choice {
	label: string;
	/** The trade this calls on: the more of them, the likelier it works. */
	needs?: string;
	/** Credits it costs, as a share of what the town holds (with a floor). */
	share?: number;
	cost?: number;
	/** What follows if it works (or always, with no trade called on), and if it doesn't. */
	won?: Effect;
	failed?: Effect;
	/** Works only if the town is, on the whole, happy. */
	ifHappy?: boolean;
	/** Extra hands (or fewer) that what the player chose earlier in the story lends this answer. */
	help?: (choices: Record<string, string>) => number;
}

export interface Incident {
	id: string;
	/** Residents before they take an interest. */
	from: number;
	who: { id: number; name: string; job: string; mood: Mood };
	says: string;
	choices: Choice[];
	/** Does not come once the story has gone this way. */
	unless?: (choices: Record<string, string>) => boolean;
}

const BLOCKADE: Effect = { label: "Blockade", income: 0.6, seconds: 90 };
const EMBARGO: Effect = { label: "Embargo", income: 0.5, mood: -0.04, seconds: 100 };
const PROTEST: Effect = { label: "Protests", mood: -0.08, fish: 0.8, seconds: 90 };
const BAD_PRESS: Effect = { label: "Bad press", mood: -0.07, seconds: 100 };
const GOOD_PRESS: Effect = { label: "Good press", mood: 0.06, income: 1.1, seconds: 120 };
const STOOD_FIRM: Effect = { label: "Stood firm", mood: 0.04, seconds: 80 };

const CONTRACT: Effect = { label: "Export contract: ports paid +30%", exports: 1.3, seconds: 150 };
const BIG_CONTRACT: Effect = { label: "Export contract: ports paid +60%", exports: 1.6, seconds: 150 };
const NO_BUYER: Effect = { label: "No buyer: ports paid −20%", exports: 0.8, seconds: 90 };

const TRIPPERS: Effect = { label: "Day-trippers: income +15%", income: 1.15, seconds: 90 };
const FED_TRIPPERS: Effect = { label: "Day-trippers, well fed: income +30%", income: 1.3, mood: 0.03, seconds: 100 };
const NUMBERED: Effect = { label: "Numbered by the Mainland", mood: -0.05, seconds: 120 };
const FINED: Effect = { label: "Harbours Office fine: income −10%", income: 0.9, seconds: 100 };
const RUMOURS: Effect = { label: "Rumours", mood: -0.03, seconds: 60 };

const HALE = { id: 7001, name: "Envoy Hale", job: "The Mainland" } as const;
const FENN = { id: 7002, name: "Ada Fenn", job: "Reef Watch" } as const;
const SATO = { id: 7003, name: "Rui Sato", job: "The Daily Tide" } as const;
const CASTELL = { id: 7006, name: "Lin Castell", job: "Mainland Buyer" } as const;

type Told = Record<string, string>;
const warm = (c: Told) => c.hale === "tea" || c.hale === "owes";

/**
 * The visitors. Several come in more than one form: the same face with a different thing to say, by how they
 * were treated the first time (the story's `hale`, `press`, `reef` and `pledge`), each shut off from the others
 * by `unless`. Every calling in faces.ts is called on by somebody.
 */
export const INCIDENTS: readonly Incident[] = [
	// ---- Lin Castell buys ----
	{
		id: "buyer",
		from: 30,
		who: { ...CASTELL, mood: "happy" },
		says: "Lin Castell. We will take all the ore and goods your ports can ship, at a better price than you are getting.",
		unless: (c) => c.vane === "partner",
		choices: [
			{ label: "Sign", won: CONTRACT },
			{ label: "Bargain for more", needs: "Lawyer", won: BIG_CONTRACT, failed: NO_BUYER },
			{ label: "Decline" },
		],
	},
	{
		id: "buyer-vane",
		from: 30,
		who: { ...CASTELL, job: "Vane Deepwater", mood: "fine" },
		says: "Lin Castell. I buy for Cormac Vane now. Same ore, same goods, his price. He says to tell you it is a good one.",
		unless: (c) => c.vane !== "partner",
		choices: [
			{ label: "Sign", won: CONTRACT },
			{ label: "Bargain for more", needs: "Lawyer", help: () => -1, won: BIG_CONTRACT, failed: NO_BUYER },
			{ label: "Decline" },
		],
	},

	// ---- Envoy Hale, for the Mainland: he remembers the gangway, and the tea ----
	{
		id: "tribute",
		from: 60,
		who: { ...HALE, mood: "fine" },
		says: "You are in our waters. We will have a fifth of what you hold.",
		// Once recognised, nobody comes for tribute. A case at the Sea Court, or talks, make the matching answer stronger.
		unless: (c) => Boolean(c.recognised) || Boolean(c.hale),
		choices: [
			{ label: "Pay", share: 0.2, cost: 30 },
			{ label: "Cite the law of the sea", needs: "Lawyer", help: (c) => (c.path === "law" ? 2 : 0), won: STOOD_FIRM, failed: BLOCKADE },
			{ label: "Talk them down", needs: "Diplomat", help: (c) => (c.path === "treaty" ? 2 : 0), won: STOOD_FIRM, failed: BLOCKADE },
			{ label: "Refuse", won: BLOCKADE },
		],
	},
	{
		id: "tribute-tea",
		from: 60,
		who: { ...HALE, mood: "fine" },
		says: "Envoy Hale again. I am told to ask for a fifth of what you hold. I have told them your tea is better than ours. It did not come off the figure.",
		unless: (c) => Boolean(c.recognised) || !warm(c),
		choices: [
			{ label: "Pay", share: 0.15, cost: 30 },
			{ label: "Talk it down over a pot", needs: "Diplomat", help: (c) => 1 + (c.path === "treaty" ? 2 : 0) + (c.hale === "owes" ? 1 : 0), won: STOOD_FIRM, failed: BLOCKADE },
			{ label: "Cite the law of the sea", needs: "Lawyer", help: (c) => (c.path === "law" ? 2 : 0), won: STOOD_FIRM, failed: BLOCKADE },
			{ label: "Refuse", won: BLOCKADE },
		],
	},
	{
		id: "tribute-gangway",
		from: 60,
		who: { ...HALE, mood: "sad" },
		says: "A quarter of what you hold. It was a fifth. I will wait on the gangway. I know where it is.",
		unless: (c) => Boolean(c.recognised) || c.hale !== "gangway",
		choices: [
			{ label: "Pay", share: 0.25, cost: 40 },
			{ label: "Cite the law of the sea", needs: "Lawyer", help: (c) => (c.path === "law" ? 2 : 0), won: STOOD_FIRM, failed: BLOCKADE },
			{ label: "Talk him down", needs: "Diplomat", help: (c) => (c.path === "treaty" ? 2 : 0) - 1, won: STOOD_FIRM, failed: BLOCKADE },
			{ label: "Refuse", won: BLOCKADE },
		],
	},

	// ---- Ada Fenn, Reef Watch: she remembers the promise ----
	{
		id: "reef",
		from: 60,
		who: { ...FENN, mood: "sad" },
		says: "Your works are killing the reef. Stop, or we make noise.",
		unless: (c) => c.reef === "ally" || c.pledge === "broken",
		choices: [
			{ label: "Publish our survey", needs: "Scientist", help: (c) => (c.reef === "ally" || c.pledge === "kept" ? 3 : c.pledge === "broken" ? -1 : c.pledge === "clean" ? 1 : 0), won: GOOD_PRESS, failed: PROTEST },
			{ label: "Fit filters", needs: "Engineer", cost: 40, won: STOOD_FIRM, failed: PROTEST },
			{ label: "Ignore them", won: PROTEST },
		],
	},
	{
		id: "reef-ally",
		from: 60,
		who: { ...FENN, mood: "happy" },
		says: "Reef Watch would like to moor a survey buoy off your east side for a season. It counts what your pens put in the water. I expect to like the number.",
		unless: (c) => c.reef !== "ally" || c.pledge === "broken",
		choices: [
			{ label: "Moor it", won: { label: "Reef Watch buoy", mood: 0.04, seconds: 120 } },
			{ label: "Have our scientists run it with you", needs: "Scientist", help: () => 2, won: GOOD_PRESS, failed: { label: "Reef Watch buoy", mood: 0.02, seconds: 90 } },
			{ label: "Not on our water", won: RUMOURS },
		],
	},
	{
		id: "reef-broken",
		from: 60,
		who: { ...FENN, mood: "sad" },
		says: "Ines Brine showed us where to dive. Nineteen species where there were forty-one. We have photographs, and she has agreed to the caption.",
		unless: (c) => c.pledge !== "broken",
		choices: [
			{ label: "Fit filters", needs: "Engineer", cost: 60, won: STOOD_FIRM, failed: PROTEST },
			{ label: "Answer with our own survey", needs: "Scientist", help: () => -1, won: STOOD_FIRM, failed: BAD_PRESS },
			{ label: "Close the works by the pens for a season", won: { label: "Works closed by the pens: income −15%", income: 0.85, mood: 0.03, seconds: 120 } },
			{ label: "Ignore them", won: PROTEST },
		],
	},

	// ---- The press: Rui Sato remembers what he was given, and the Courier was never given anything ----
	{
		id: "press",
		from: 40,
		who: { ...SATO, mood: "fine" },
		says: "We are writing about your town. Care to comment?",
		unless: (c) => Boolean(c.press),
		choices: [
			{ label: "Show them round", ifHappy: true, won: GOOD_PRESS, failed: BAD_PRESS },
			{ label: "Tell our own story", needs: "Journalist", won: GOOD_PRESS, failed: BAD_PRESS },
			{ label: "No comment", won: RUMOURS },
		],
	},
	{
		id: "press-open",
		from: 40,
		who: { ...SATO, mood: "happy" },
		says: "Rui Sato. You gave me the run of the decks last time, so I am asking before I write. They are showing the film again ashore. What should I look at?",
		unless: (c) => c.press !== "open",
		choices: [
			{ label: "Anything you like", ifHappy: true, won: GOOD_PRESS, failed: { label: "A fair piece, and not a kind one", mood: -0.03, seconds: 80 } },
			{ label: "Walk him round the school", needs: "Teacher", help: () => 1, won: GOOD_PRESS, failed: RUMOURS },
			{ label: "Not this week" },
		],
	},
	{
		id: "press-own",
		from: 40,
		who: { ...SATO, mood: "fine" },
		says: "Rui Sato. Your writers briefed me last time. It read very well. This time I would like to talk to somebody who is not paid to talk to me.",
		unless: (c) => c.press !== "own",
		choices: [
			{ label: "Pick anyone on the quay", ifHappy: true, won: GOOD_PRESS, failed: BAD_PRESS },
			{ label: "Our writers will sit in", needs: "Journalist", help: () => -1, won: GOOD_PRESS, failed: BAD_PRESS },
			{ label: "No comment", won: RUMOURS },
		],
	},
	{
		id: "press-shut",
		from: 40,
		who: { ...SATO, mood: "sad" },
		says: "Rui Sato. Last time you had no comment, so I spoke to the households that left. I have their side. I am offering you yours.",
		unless: (c) => c.press !== "shut",
		choices: [
			{ label: "Show him round after all", ifHappy: true, won: { label: "A fair piece", mood: 0.03, seconds: 100 }, failed: BAD_PRESS },
			{ label: "Tell our own story", needs: "Journalist", help: () => -1, won: GOOD_PRESS, failed: BAD_PRESS },
			{ label: "No comment", won: BAD_PRESS },
		],
	},
	{
		id: "courier",
		from: 50,
		who: { id: 7007, name: "Dell Marlow", job: "Mainland Courier", mood: "happy" },
		says: "Dell Marlow, Mainland Courier. Our readers want to know what you are hiding out here. I have the headline already. You may have the second paragraph.",
		choices: [
			{ label: "Give her supper and a bunk", needs: "Cook", won: { label: "The Courier liked the soup", mood: 0.04, seconds: 100 }, failed: BAD_PRESS },
			{ label: "Have the band play her off the quay", needs: "Musician", won: STOOD_FIRM, failed: BAD_PRESS },
			{ label: "Answer in The Daily Tide", needs: "Journalist", help: (c) => (c.press === "open" ? 2 : c.press === "shut" ? -1 : 0), won: GOOD_PRESS, failed: BAD_PRESS },
			{ label: "Send her back", won: BAD_PRESS },
		],
	},

	// ---- The Harbours Office, which works for Minister Voss ----
	{
		id: "inspector",
		from: 45,
		who: { id: 7008, name: "Inspector Pell", job: "Harbours Office", mood: "fine" },
		says: "Inspector Pell, Harbours Office. Every floating structure is to carry a Mainland number, a hand high, in white. I have brought the paint.",
		unless: (c) => Boolean(c.recognised),
		choices: [
			{ label: "Let him paint", won: NUMBERED },
			{ label: "Our carpenters will fit number plates. In time", needs: "Carpenter", won: STOOD_FIRM, failed: FINED },
			{ label: "Cite the law of the sea", needs: "Lawyer", help: (c) => (c.path === "law" ? 2 : 0), won: STOOD_FIRM, failed: FINED },
			{ label: "Take the paint", won: BLOCKADE },
		],
	},
	{
		id: "bailiff",
		from: 50,
		who: { id: 7009, name: "Bailiff Crane", job: "Mainland Rents", mood: "fine" },
		says: "Two households aboard left flats ashore with the rent owing. I have the papers. Hand them over, or settle it.",
		unless: (c) => Boolean(c.recognised),
		choices: [
			{ label: "Settle it", share: 0.08, cost: 30 },
			{ label: "Contest the papers", needs: "Lawyer", won: STOOD_FIRM, failed: FINED },
			{ label: "Ask Envoy Hale to lose the file", needs: "Diplomat", help: (c) => (warm(c) ? 2 : c.hale === "gangway" ? -1 : 0), won: STOOD_FIRM, failed: FINED },
			{ label: "They live here now", won: { label: "Stood by its own", mood: 0.05, income: 0.9, seconds: 100 } },
		],
	},
	{
		id: "examiner",
		from: 70,
		who: { id: 7010, name: "Examiner Hobb", job: "Mainland Schools Board", mood: "fine" },
		says: "Examiner Hobb, Schools Board. Certificates from your school are not recognised ashore. I have the Mainland papers with me, if anyone cares to sit them.",
		choices: [
			{ label: "Sit the children for them", needs: "Teacher", won: { label: "Certificates good ashore", mood: 0.06, seconds: 150 }, failed: { label: "Poor marks", mood: -0.04, seconds: 90 } },
			{ label: "Set him our papers instead", needs: "Scientist", won: STOOD_FIRM, failed: RUMOURS },
			{ label: "We mark our own", won: { label: "Stood firm", mood: 0.02, seconds: 60 } },
		],
	},

	// ---- People who saw the film ----
	{
		id: "trippers",
		from: 35,
		who: { id: 7011, name: "Skipper Yuki Mare", job: "Excursion Boat", mood: "happy" },
		says: "Forty aboard, all from the Mainland, all seen the film. They would like to walk on a deck, buy a shell and be told which way the island is.",
		choices: [
			{ label: "Open the quay for the day", won: TRIPPERS },
			{ label: "Feed them", needs: "Baker", won: FED_TRIPPERS, failed: { label: "The bread ran out", mood: -0.03, seconds: 60 } },
			{ label: "Turn the boat round", won: RUMOURS },
		],
	},
	{
		id: "drama",
		from: 90,
		who: { id: 7012, name: "Anders Tanaka", job: "Tideline Pictures", mood: "happy" },
		says: "Anders Tanaka, Tideline Pictures. We are making the quay into a drama. Six parts. We would like your east side for a month, and somebody to play the cook.",
		choices: [
			{ label: "Rent them the east side", won: { label: "Film crew aboard: income +20%", income: 1.2, mood: -0.02, seconds: 120 } },
			{ label: "Only if the town plays itself", ifHappy: true, won: GOOD_PRESS, failed: BAD_PRESS },
			{ label: "Our musicians score it, or nobody does", needs: "Musician", won: { label: "The town's tune is on every wireless", mood: 0.07, seconds: 150 }, failed: RUMOURS },
			{ label: "No" },
		],
	},
	{
		id: "trawler",
		from: 30,
		who: { id: 7013, name: "Skipper Idris Holm", job: "Mainland Trawler", mood: "sad" },
		says: "Mainland trawler, engine gone, weather coming. The harbour master ashore says we are not to put in at an unrecognised port. I am asking anyway.",
		choices: [
			{ label: "Tow them in", needs: "Sailor", won: GOOD_PRESS, failed: { label: "The tow parted", mood: -0.03, seconds: 60 } },
			{ label: "Mend the engine at the quay", needs: "Engineer", won: { label: "The trawlermen talk", mood: 0.05, seconds: 120 }, failed: RUMOURS },
			{ label: "Hold them off", won: BAD_PRESS },
		],
	},

	// ---- Harbour Health ----
	{
		id: "fever",
		from: 80,
		who: { id: 7004, name: "Nurse Okoro", job: "Harbour Health", mood: "sad" },
		says: "There is a fever going round the decks.",
		choices: [
			{ label: "Send the doctors", needs: "Doctor", won: STOOD_FIRM, failed: { label: "Fever", mood: -0.1, income: 0.8, seconds: 90 } },
			{ label: "Buy medicine", share: 0.1, cost: 40 },
			{ label: "Wait it out", won: { label: "Fever", mood: -0.1, income: 0.8, seconds: 90 } },
		],
	},

	// ---- The Minister, if the story has not already brought him ----
	{
		id: "independence",
		from: 150,
		who: { id: 7005, name: "Minister Voss", job: "Foreign Office", mood: "sad" },
		says: "Call yourselves a country and we cut your cables.",
		// Once the town has told Envoy Hale how it means to keep its flag, the story carries this on.
		unless: (c) => Boolean(c.path),
		choices: [
			{ label: "Negotiate recognition", needs: "Diplomat", won: { label: "Recognised", mood: 0.08, income: 1.1, seconds: 180 }, failed: EMBARGO },
			{ label: "Take it to court", needs: "Lawyer", won: { label: "Recognised", mood: 0.08, income: 1.1, seconds: 180 }, failed: EMBARGO },
			{ label: "Back down", won: { label: "Humbled", mood: -0.1, seconds: 90 } },
		],
	},
];

/** How likely a choice that calls on a trade is to work, with `skilled` of that trade in town. */
export const odds = (skilled: number) => Math.min(0.92, 0.2 + 0.18 * skilled);

export const COLLAPSE: Effect = { label: "Ecosystem collapse", fish: 0.25, mood: -0.03, seconds: 150 };
