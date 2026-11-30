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

export const INCIDENTS: readonly Incident[] = [
	{
		id: "buyer",
		from: 30,
		who: { id: 7006, name: "Lin Castell", job: "Mainland Buyer", mood: "happy" },
		says: "We will take all the ore and goods your ports can ship, at a better price.",
		choices: [
			{ label: "Sign", won: CONTRACT },
			{ label: "Bargain for more", needs: "Lawyer", won: BIG_CONTRACT, failed: NO_BUYER },
			{ label: "Decline" },
		],
	},
	{
		id: "tribute",
		from: 60,
		who: { id: 7001, name: "Envoy Hale", job: "The Mainland", mood: "fine" },
		says: "You are in our waters. We will have a fifth of what you hold.",
		// Once recognised, nobody comes for tribute. A case at the Sea Court, or talks, make the matching answer stronger.
		unless: (c) => Boolean(c.recognised),
		choices: [
			{ label: "Pay", share: 0.2, cost: 30 },
			{ label: "Cite the law of the sea", needs: "Lawyer", help: (c) => (c.path === "law" ? 2 : 0), won: STOOD_FIRM, failed: BLOCKADE },
			{ label: "Talk them down", needs: "Diplomat", help: (c) => (c.path === "treaty" ? 2 : 0), won: STOOD_FIRM, failed: BLOCKADE },
			{ label: "Refuse", won: BLOCKADE },
		],
	},
	{
		id: "reef",
		from: 60,
		who: { id: 7002, name: "Ada Fenn", job: "Reef Watch", mood: "sad" },
		says: "Your works are killing the reef. Stop, or we make noise.",
		choices: [
			// Reef Watch remembers a promise kept, and one broken.
			{ label: "Publish our survey", needs: "Scientist", help: (c) => (c.reef === "ally" || c.pledge === "kept" ? 3 : c.pledge === "broken" ? -1 : c.pledge === "clean" ? 1 : 0), won: GOOD_PRESS, failed: PROTEST },
			{ label: "Fit filters", needs: "Engineer", cost: 40, won: STOOD_FIRM, failed: PROTEST },
			{ label: "Ignore them", won: PROTEST },
		],
	},
	{
		id: "press",
		from: 40,
		who: { id: 7003, name: "Rui Sato", job: "The Daily Tide", mood: "fine" },
		says: "We are writing about your town. Care to comment?",
		choices: [
			{ label: "Show them round", ifHappy: true, won: GOOD_PRESS, failed: BAD_PRESS },
			{ label: "Tell our own story", needs: "Journalist", won: GOOD_PRESS, failed: BAD_PRESS },
			{ label: "No comment", won: { label: "Rumours", mood: -0.03, seconds: 60 } },
		],
	},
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
