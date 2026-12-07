/**
 * Cards: somebody says a thing and the player answers it. A fragment found and read (lore.ts) and a favour asked,
 * thanked for or given up on (people.ts) are both cards, and what was answered is remembered by name. Nothing here
 * draws or keeps time.
 */
import type { Mood } from "./faces";
import type { Effect } from "./incidents";

export interface Cast {
	id: number;
	name: string;
	job: string;
}

/** What the player has answered, by name. */
export type Choices = Record<string, string>;

export interface StoryChoice {
	label: string;
	note?: string;
	/** Remembered when picked (and it works). */
	set?: Choices;
	/** Remembered when it calls on a trade or on a happy town and that fails. */
	failSet?: Choices;
	effect?: Effect;
	failed?: Effect;
	/** The trade it calls on: the more of them live in the town, the likelier it works. */
	needs?: string;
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
	choices: StoryChoice[];
}
