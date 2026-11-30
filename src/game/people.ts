/**
 * Residents as people: where each came from and why, what is on their mind in words, and the small things they
 * ask for. All of it is data and pure functions: nothing here draws, keeps time or knows the game. A person is a
 * number (the deck their house stands on, as faces.ts takes it), and everything about them follows from it, so
 * the same person says the same things in every session.
 *
 * What the game passes in is what it already has: the word `grumble` gives for a household ("Hungry", "Taxes",
 * "Content"…), their mood, their job, and a few counts.
 */
import { chosen, type Mood, roll } from "./faces";
import type { Effect } from "./incidents";
import type { ItemId } from "./saga";
import type { Beat, Cast } from "./story";

// ---------------------------------------------------------------------------------------------------------------
// Who they are
// ---------------------------------------------------------------------------------------------------------------

/** Where on the Mainland a household came from. */
const FROM = [
	"a flat over a chip shop in Port Laurel",
	"the ninth floor of a block in Marram",
	"a terrace on Cinder Row",
	"a houseboat on the Saltings that never left its mooring",
	"a room behind a net loft in Low Harbour",
	"a bungalow in Thrift that the sea was already halfway into",
	"a caravan on the Marram dunes",
	"two rooms above a launderette in Port Laurel",
	"a farm inland, forty miles from any water",
	"a lighthouse keeper's cottage with no light left to keep",
	"a bedsit in Sandgate, shared with a boiler",
	"a pilot cutter laid up at Low Harbour",
] as const;

/** Why they left, for anybody. */
const WHY = [
	"The rent went up a third time",
	"Saw the film twice in one week",
	"The landlord sold the building with them in it",
	"Wanted a front door that goes up and down with the tide",
	"Lost a bet about whether it was real, and came to look",
	"Read that nobody out here has a postcode",
	"Their street flooded, and the water seemed to be making a point",
	"A cousin wrote from a quay and the letter smelled of fish and nothing else",
] as const;

/** Why they left, by what they do. */
const WHY_BY_JOB: Record<string, readonly string[]> = {
	Fisher: ["The quota ashore went to the big boats", "Twenty years on other people's trawlers"],
	Farmer: ["The soil ashore was sold for flats", "Wanted to see if beans would take on a deck"],
	Miner: ["The pit ashore shut, and the seabed had not", "Followed the ore"],
	Docker: ["The port ashore bought a crane that does not need lunch", "Knows how to stack a quay and wanted one to stack"],
	"Radio Operator": ["Heard the quay on the weather band before the papers had it", "Likes a clear horizon for the aerial"],
	"Drone Pilot": ["Ashore there are rules about flying over hats", "Delivered groceries in Marram until the lifts were mended"],
	Teacher: ["Thirty-eight to a class ashore", "The Schools Board wanted the tide tables taught as optional"],
	Doctor: ["Tired of a waiting room with a ticket machine", "Came out for a fever and did not go back"],
	Lawyer: ["Read the law of the sea for a client and stayed for the loophole", "Wanted to practise somewhere with no precedent"],
	Engineer: ["Wanted to build something that was allowed to move", "Mended a pontoon on holiday and kept the spanner"],
	Scientist: ["The grant was for three months of counting plankton", "Came to disprove the film"],
	Journalist: ["Sent to write six hundred words and has not filed them", "The Courier let a whole floor go"],
	Diplomat: ["Posted here by a Mainland office that has since been closed", "Prefers a negotiation with a view"],
	Cook: ["Ran a café ashore with a fish van parked outside it", "Wanted the catch an hour old, not a week"],
	Carpenter: ["Nobody ashore wants anything made of wood", "Built a staircase for a house that was then demolished"],
	Sailor: ["Was only ever ashore between boats", "Brought a boat out and it was needed"],
	Musician: ["The last hall in Port Laurel became a car park", "Heard how a quay sounds at night with rope on it"],
	Baker: ["The oven ashore belonged to the bank", "Wanted to see what sea air does to a crust"],
};

/** One small thing about them. */
const QUIRKS = [
	"Keeps a jar of Mainland soil on the windowsill",
	"Counts the decks every morning and has not said why",
	"Still locks the door, out of habit, with a key to a flat ashore",
	"Has not been in the water once",
	"Swims round the whole town before breakfast",
	"Names the gulls, and is strict about it",
	"Will not sit with their back to the open sea",
	"Writes to a sister ashore every week and reads the replies aloud",
	"Sleeps through storms and wakes when it is calm",
	"Is teaching a cormorant nothing in particular",
	"Hangs the washing by colour",
	"Has a barometer and an opinion about it",
	"Whistles on deck, which the sailors have asked them not to",
	"Knows the name of every boat that has ever tied up here",
	"Keeps the first shell they found, and it is not a good one",
	"Paints the door a new colour each spring",
	"Feeds the fish under the house and says they are not pets",
	"Still gets seasick, and has stopped mentioning it",
	"Waves at every boat, including the ones from the Ministry",
	"Has a chair that faces the Mainland and a chair that does not",
] as const;

/** Survival: how they got to the quay. */
const CAME_BY = [
	"Off the barge. Three nights up a tree with the light going out under it",
	"Off the barge. Came in on a hatch cover, kicking",
	"Off the barge. Four nights on a rock with company round the bottom of it",
	"Off the barge. Swam for the lamp",
	"Off the barge. Walked the reef at low water, in daylight, counting the hours",
	"Off the barge's raft. Saw the decks from the rocks and did not believe them",
	"Off the barge. Slept in the surf with a rope round one wrist",
] as const;

/** Survival: one small thing. */
const KEEPS = [
	"Sleeps facing the beach",
	"Sleeps facing away from the beach",
	"Has not set foot on the island since, by day or otherwise",
	"Goes ashore for wood at noon exactly and is back by one",
	"Counts heads at dusk whether or not anybody asked",
	"Has cut a notch in the rail for every night afloat",
	"Will not eat off a tin plate",
	"Keeps their boots on in the bunk",
	"Checks the lashings twice and then once more",
	"Talks to the dolphin as if it had been aboard too",
] as const;

/**
 * A resident's short bio: two lines. In a town, where they came from and why, then one small thing about them. In
 * Survival, how they reached the quay, then one small thing. `job` is the word the game shows for them.
 */
export const bioOf = (id: number, job: string, survival = false): [string, string] => {
	if (survival) return [`${chosen(CAME_BY, id, 3.3)}.`, `${chosen(KEEPS, id, 4.7)}.`];
	const reasons = WHY_BY_JOB[job];
	const why = reasons && roll(id, 6.1) < 0.7 ? chosen(reasons, id, 7.9) : chosen(WHY, id, 8.3);
	return [`From ${chosen(FROM, id, 2.9)}. ${why}.`, `${chosen(QUIRKS, id, 5.3)}.`];
};

// ---------------------------------------------------------------------------------------------------------------
// What is on their mind
// ---------------------------------------------------------------------------------------------------------------

/** The things a household can have on its mind. */
export type Mind =
	| "content"
	| "proud"
	| "hungry"
	| "dark"
	| "taxed"
	| "crowded"
	| "neighbours"
	| "bored"
	| "fouled"
	| "cold"
	| "storm"
	| "afraid"
	| "press"
	| "unserved"
	| "rules"
	| "gaunts"
	| "film"
	| "new";

/** The game's own word for what weighs on a household (`grumble`, or the label of what hangs over the town), as a mind. */
const MIND_OF: Record<string, Mind> = {
	Content: "content",
	Unhappy: "bored",
	Hungry: "hungry",
	"No power": "dark",
	"Off the grid": "dark",
	Taxes: "taxed",
	"Tax changes": "taxed",
	Congestion: "crowded",
	Neighbours: "neighbours",
	"No work": "bored",
	"Fouled water": "fouled",
	Oil: "fouled",
	"Ecosystem collapse": "fouled",
	Cold: "cold",
	Climate: "cold",
	Storm: "storm",
	Rules: "rules",
	"No town hall": "unserved",
	"No services": "unserved",
	Blockade: "afraid",
	Embargo: "afraid",
	Fever: "afraid",
	"Under suspicion: ports paid −10%": "afraid",
	"Numbered by the Mainland": "rules",
	"Bad press": "press",
	Rumours: "press",
	Protests: "press",
	"Broken promise": "fouled",
};

/**
 * The mind a household is in. `label` is what the game says weighs on it; a happy household with nothing wrong is
 * proud, and now and then anybody thinks about the film, or (in Survival, or in a town within sight of an island)
 * about the beach.
 */
export const mindOf = (label: string, mood: Mood, opts: { id?: number; survival?: boolean; night?: boolean; turn?: number } = {}): Mind => {
	const known = MIND_OF[label];
	if (known && known !== "content") return known;
	const chance = roll((opts.id ?? 0) + (opts.turn ?? 0) * 17, 11.3);
	if (opts.survival) return opts.night || chance < 0.45 ? "gaunts" : mood === "happy" ? "proud" : "content";
	if (chance < 0.15) return "film";
	return mood === "happy" ? "proud" : "content";
};

type Lines = Partial<Record<Mood, readonly string[]>>;

/** What people say, by what is on their mind and how they feel. A mood with no lines of its own borrows the nearest. */
export const SAYINGS: Record<Mind, Lines> = {
	content: {
		fine: ["Nothing to report. I mean that kindly.", "The deck is dry and the kettle works.", "Ask me again when something happens.", "It floats. I have stopped being surprised."],
		happy: ["I have not looked at the Mainland all week.", "Quiet. I came out here for quiet.", "I could not tell you what day it is. Good."],
		sad: ["It is fine. Everything is fine. Ask somebody else."],
	},
	proud: {
		happy: ["My sister ashore asked for a photograph of the door. Just the door.", "I told the excursion boat we were full. We are not. It felt good.", "We built that. It was sea last year.", "They can number it if they can catch it."],
		fine: ["It is a town now. I checked: there is a queue."],
	},
	hungry: {
		sad: ["Soup again, and less of it.", "The nets came up light. So did supper.", "I could eat the bait.", "There is a farm deck with nothing on it but a sign."],
		fine: ["We are eating. I would not say dining.", "More pens. That is all I will say. More pens."],
	},
	dark: {
		sad: ["I read by the neighbour's window.", "The line stops two decks short of us. I have measured.", "No power since Tuesday. The fish do not mind. I do.", "A town with one lamp is a boat."],
		fine: ["The lights dip when the factory starts. You get used to it. You should not have to."],
	},
	taxed: {
		sad: ["I left the Mainland to keep more of it. I am keeping less.", "The collector knows my door better than the postman.", "Every time I learn the rate, it is a different rate.", "Half for the town. The town had better be twice as good."],
		fine: ["It is a tax. I pay it. I would like to see a bench for it."],
	},
	crowded: {
		sad: ["The ore boat sat off the quay two days. So did my post.", "I have queued to leave my own street.", "The harbour is one boat wide and there are nine boats."],
		fine: ["Busy at the quay. Busy is good. This much busy is a queue."],
	},
	neighbours: {
		sad: ["There is a mine on one side of me and a factory on the other. I am the quiet one.", "I hang the washing out white and take it in grey.", "It hums. All night. Next door hums."],
		fine: ["I would move the house one deck over if anybody asked me."],
	},
	bored: {
		sad: ["I have painted the door four times.", "There is nothing for me to do out here but look at it.", "I came to work. Show me where.", "I have started counting waves. I am up to a great many."],
		fine: ["I would take a job. Any job with a roof."],
	},
	fouled: {
		sad: ["There is a colour on the water it did not have.", "The fish came up with their eyes shut.", "Ines Brine will not sell her catch this week. Ask her why.", "We came out for clean water. We brought the dirt with us."],
		fine: ["I would not swim on the east side. I am only saying."],
	},
	cold: {
		sad: ["The rope freezes to the cleat.", "I can see my breath indoors.", "Nobody in the film was wearing a coat."],
		fine: ["Cold, but it is our cold."],
	},
	storm: {
		sad: ["Everything not tied down is somebody else's now.", "I held the roof on by hand for an hour.", "The island would be dry. Nobody say it."],
		fine: ["It will blow through. It always has so far."],
	},
	afraid: {
		sad: ["I counted the ships outside. Then I stopped.", "Nothing has come in for days. Not even gulls.", "I keep a bag by the door. I am not proud of it."],
		fine: ["We have outlasted worse. I cannot think what, just now."],
		happy: ["Let them sit out there. We have fish and they have biscuits."],
	},
	press: {
		sad: ["My mother read it ashore and telephoned. I had to say it was partly true.", "They printed the photograph with the rust in it.", "I was quoted. I did not say it. I might have thought it."],
		fine: ["It is only the Courier. Nobody believes the Courier. Everybody reads it."],
	},
	unserved: {
		sad: ["There is nowhere to take a complaint. So here I am, taking it to you.", "The nearest doctor is a boat ride and a form.", "My boy is learning his letters off crate labels."],
		fine: ["A hall would be a start. A hall with a clock."],
	},
	rules: {
		sad: ["I did not row all this way to be told when to hang my washing.", "There is a by-law now about by-laws.", "They painted a number on my deck. I have painted a fish over it."],
		fine: ["The rules are fair. There are a lot of them, and they are fair."],
		happy: ["Somebody finally wrote down who sweeps the quay. It is not me."],
	},
	gaunts: {
		sad: ["There were more on the beach last night. I do not count them. I counted them.", "One of them stood where I came ashore. All night. On the exact stone.", "I do not look at the island after four."],
		fine: ["They do not come past the wet sand. I say it every evening and it is still true.", "I have stopped looking at the beach. I listen instead. There is nothing to hear.", "By day it is only an island. I keep telling myself which half of the day it is."],
		happy: ["Let them stand there. We have soup.", "I slept right through. First time. They were there. I slept anyway."],
	},
	film: {
		fine: ["I have seen the film eleven times. I still watch the beach behind them, not the quay.", "My class ashore drew the quay. One drew the island. I kept that one.", "Ten minutes of somebody standing on a deck, and here we all are.", "In the film nobody ever turns round to look at the island. Watch it again."],
		happy: ["I was ashore with rent due when it came on. I am not ashore now.", "They said it takes one quay and one pod. I counted. They were right."],
		sad: ["It looked warmer in the film."],
	},
	new: {
		fine: ["I have been here a day. Which way is the Mainland? Good. I will sit facing the other way.", "Where do I put my boots?", "Is it always this quiet? Do not tell me. Let me think it is."],
		happy: ["I have a door. It goes up and down. I have been watching it."],
	},
};

/** A line or two some trades have of their own when nothing is wrong. */
const JOB_LINES: Record<string, readonly string[]> = {
	Fisher: ["Nets full by ten. I had the afternoon to myself and did not know what to do with it.", "The fish do not know what a border is. I envy them."],
	Farmer: ["Beans on a deck. Do not tell the soil.", "Rain is rain. It does not care what it lands on."],
	Miner: ["It is the same dark as ashore, only wetter."],
	Docker: ["A tidy quay is a quay with nothing on it. I do not want a tidy quay."],
	"Radio Operator": ["The weather band still reads the forecast for the old barge route. Nobody has told them."],
	"Drone Pilot": ["I flew a loaf across the harbour in forty seconds. It arrived warm."],
	Teacher: ["They asked me today whether the Mainland floats. I said it has never tried."],
	Doctor: ["Mostly rope burn and splinters. I am not complaining."],
	Lawyer: ["There is no law out here that I did not read first. It is a short shelf."],
	Engineer: ["Everything here moves a little. You design for that, or you design twice."],
	Scientist: ["Forty-one species under the moorings. I have named six after people who annoyed me."],
	Journalist: ["I came to write six hundred words. I am on the second notebook."],
	Diplomat: ["Envoy Hale takes two sugars. That is the sort of thing that settles a treaty."],
	Cook: ["An hour from net to pot. Ashore that is called a delicacy. Here it is Tuesday."],
	Carpenter: ["Driftwood has already done its warping. It is honest timber."],
	Sailor: ["A town you can cast off. I keep looking for the tiller."],
	Musician: ["The whole place creaks in D. I have stopped fighting it."],
	Baker: ["Salt in the air, salt in the crust. They think it is a recipe."],
};

const order: Record<Mood, readonly Mood[]> = { happy: ["happy", "fine", "sad"], fine: ["fine", "happy", "sad"], sad: ["sad", "fine", "happy"] };
const linesFor = (mind: Mind, mood: Mood): readonly string[] => {
	for (const m of order[mood]) {
		const lines = SAYINGS[mind][m];
		if (lines?.length) return lines;
	}
	return SAYINGS.content.fine ?? [];
};

/**
 * What a resident says when spoken to. `label` is the word the game has for what weighs on them (`grumble`), or
 * the label of something hanging over the town. `turn` is how many times they have been spoken to: it moves them
 * on to another line. In Survival pass `survival`, and `night` after dark. The line may name the island's creature
 * as `{lurker}`: pass it through saga.ts `named` (none here do, so it is safe either way).
 */
export const sayingOf = (person: { id: number; mood: Mood; label: string; job?: string; turn?: number; survival?: boolean; night?: boolean; arrived?: boolean }): string => {
	const turn = person.turn ?? 0;
	const mind: Mind = person.arrived ? "new" : mindOf(person.label, person.mood, person);
	// With nothing wrong, every third thing somebody says is about their own work.
	const own = person.job && !person.survival && (mind === "content" || mind === "proud") && (turn + Math.floor(roll(person.id, 13.7) * 3)) % 3 === 0 ? JOB_LINES[person.job] : undefined;
	const lines = own ?? linesFor(mind, person.mood);
	const at = Math.floor(roll(person.id, 9.1) * lines.length) + turn;
	return lines[at % lines.length] ?? "";
};

// ---------------------------------------------------------------------------------------------------------------
// Favours
// ---------------------------------------------------------------------------------------------------------------

/**
 * What a favour waits for. Everything here is something the game already counts. More than one given: all must hold.
 *   build / count   that many of a build stand (a `BUILDS` or `SEABED` id, or "house"), summed over levels or not as the game likes
 *   item / n        that many of an item handed over (Survival): it is taken when the favour is done
 *   level           the colonist's level (Survival)
 *   residents       people in the town
 *   taxAtMost       the income tax, in percent, at or under this
 *   parkNear        a park beside the asker's own house
 */
export interface Wants {
	build?: string;
	count?: number;
	item?: ItemId;
	n?: number;
	level?: number;
	residents?: number;
	taxAtMost?: number;
	parkNear?: boolean;
}

/** What doing it brings. `credits` in a town; `items` and `xp` in Survival; `effect` hangs over the town in either. */
export interface Reward {
	credits?: number;
	xp?: number;
	items?: Partial<Record<ItemId, number>>;
	effect?: Effect;
}

export interface Favour {
	id: string;
	/** Which game it belongs to. */
	play: "survival" | "mayor";
	/** The jobs that ask it; anybody when left out. */
	who?: readonly string[];
	/** Not asked before this: residents in a town, level in Survival. */
	from?: number;
	ask: string;
	/** The request as a line for a list: "A school", "4 driftwood for Mara Lind". */
	short: string;
	wants: Wants;
	reward: Reward;
	thanks: string;
	/** Said when it has waited too long (`PATIENCE` seconds) or was refused. */
	sour: string;
}

/** Seconds a favour waits before it sours. Two days. */
export const PATIENCE = 420;

const glad = (label: string, mood = 0.03, seconds = 120): Effect => ({ label, mood, seconds });

export const FAVOURS: readonly Favour[] = [
	// ---- Survival: small things, paid in what is carried ----
	{
		id: "wood-for-a-bunk",
		play: "survival",
		ask: "I have been sleeping on a coil of rope. Four lengths of driftwood and I can knock up a bunk. I will not go and get it myself. You know why.",
		short: "4 driftwood for a bunk",
		wants: { item: "wood", n: 4 },
		reward: { items: { fish: 3 }, xp: 20 },
		thanks: "A bunk. With sides. I caught these while I waited, off the quay, facing the right way.",
		sour: "I have stopped noticing the rope. That is worse than noticing it.",
	},
	{
		id: "a-shell-for-the-rail",
		play: "survival",
		ask: "I am keeping count of the nights with shells along the rail. I am three short and I am not going down there for them.",
		short: "3 shells for the rail",
		wants: { item: "shell", n: 3 },
		reward: { items: { kelp: 4 }, xp: 15 },
		thanks: "Largest first. No. I will put them in any order I like.",
		sour: "I have lost count of the nights. I was three short and now I do not know what I am.",
	},
	{
		id: "fish-for-the-pot",
		play: "survival",
		who: ["Cook"],
		ask: "There are more mouths than fish. Five in the pot tonight and I can make it look like eight.",
		short: "5 fish for the pot",
		wants: { item: "fish", n: 5 },
		reward: { xp: 30, effect: glad("A proper supper", 0.04, 150) },
		thanks: "Eight bowls out of five fish. Do not ask what else is in it.",
		sour: "I made soup from the bones. Nobody said anything. That is how I know it was bad.",
	},
	{
		id: "stone-for-the-fire",
		play: "survival",
		ask: "The cooking fire is sitting on a drum lid and the lid is going. Six stones would make a hearth of it.",
		short: "6 stone for a hearth",
		wants: { item: "stone", n: 6 },
		reward: { items: { fruit: 3 }, xp: 25 },
		thanks: "A hearth. It makes it look as though we mean to stay.",
		sour: "The lid went. Supper went with it.",
	},
	{
		id: "a-lamp-on-the-far-quay",
		play: "survival",
		from: 12,
		ask: "From my pod you cannot see the lamp. I would sleep if I could see a light. One sun panel on a deck out my way.",
		short: "A solar deck",
		wants: { build: "solar", count: 1 },
		reward: { items: { scrap: 4 }, xp: 30 },
		thanks: "I can see it from the bunk. I looked at it for an hour and then I slept.",
		sour: "I have turned the bunk round. Now I cannot see the beach either. It is not the same thing.",
	},
	{
		id: "somewhere-green",
		play: "survival",
		from: 8,
		who: ["Farmer"],
		ask: "I have not stood on anything green by daylight without counting the hours. One deck of grass. I will keep it cut.",
		short: "A deck of grass",
		wants: { build: "grass", count: 1 },
		reward: { items: { fruit: 4 }, xp: 25 },
		thanks: "I took my boots off on it. Nobody watched the sun. Nobody had to.",
		sour: "I have been growing moss in a tin. It is not going well.",
	},
	{
		id: "a-pearl-to-send-home",
		play: "survival",
		from: 30,
		ask: "If we are ever found I want something to send my mother that is not a letter. One pearl. I will owe you.",
		short: "1 pearl",
		wants: { item: "pearl", n: 1 },
		reward: { items: { scrap: 6, wood: 6 }, xp: 40 },
		thanks: "She will say it is too much. She will be right. Take these, I salvaged them.",
		sour: "I have written the letter instead. It is not as good as a pearl.",
	},
	{
		id: "ten-of-us",
		play: "survival",
		from: 10,
		ask: "There was a man on the rocks to the west two days ago, waving. I could not reach him. If we were ten we could send a boat out for people like him.",
		short: "Ten people aboard",
		wants: { residents: 10 },
		reward: { xp: 60, effect: glad("Somebody keeps a lookout", 0.04, 180) },
		thanks: "Ten. I counted twice. I will take the first lookout.",
		sour: "He has stopped waving. I looked this morning.",
	},

	// ---- A town: things a mayor can build, or stop doing ----
	{
		id: "a-school",
		play: "mayor",
		who: ["Teacher"],
		ask: "I am teaching eleven children in a net shed. They can all tie a bowline and none of them can spell it.",
		short: "A school",
		wants: { build: "school", count: 1 },
		reward: { credits: 40, effect: glad("The school bell") },
		thanks: "A room with a door. I rang the bell myself, twice, for no reason.",
		sour: "Three of mine have gone back ashore for the term. I gave them a reading list. It was a short list.",
	},
	{
		id: "a-clinic",
		play: "mayor",
		who: ["Doctor"],
		from: 60,
		ask: "I set a wrist on a fish crate this morning. I would like a table that does not smell of mackerel.",
		short: "A clinic",
		wants: { build: "clinic", count: 1 },
		reward: { credits: 60, effect: glad("A doctor with a door") },
		thanks: "A table, a lamp and a door that shuts. I have hung my certificate. It is from the Mainland. Nobody need look closely.",
		sour: "I sent the wrist ashore to be done again properly. They charged her for both.",
	},
	{
		id: "a-park-by-the-door",
		play: "mayor",
		ask: "I can see four roofs and a crane from my window. I am not asking for a view. I am asking for something green in front of the crane.",
		short: "A park beside their house",
		wants: { parkNear: true },
		reward: { credits: 25, effect: glad("Something green") },
		thanks: "There is a bench. I sat on it. A gull sat on the other end. We have an arrangement.",
		sour: "I have put a pot plant on the sill. It is looking at the crane too.",
	},
	{
		id: "ease-the-tax",
		play: "mayor",
		from: 40,
		ask: "I worked out what I keep. It is less than I kept ashore, and ashore I had a bus. Bring it to twenty and I will stop doing the sum.",
		short: "Tax at 20% or under",
		wants: { taxAtMost: 20 },
		reward: { effect: glad("A fair rate", 0.04, 180) },
		thanks: "Twenty. I can do twenty in my head. Thank you for the arithmetic.",
		sour: "I have done the sum again. My brother has a spare room in Marram.",
	},
	{
		id: "more-pens",
		play: "mayor",
		who: ["Fisher", "Cook"],
		ask: "One more pen and I can stop choosing who gets the big fish. I do not like choosing.",
		short: "Another fish pen",
		wants: { build: "fish", count: 2 },
		reward: { credits: 30, effect: glad("Fish on every table") },
		thanks: "Big fish all round. I have saved you the cheeks. They are the best part and nobody ashore knows it.",
		sour: "I have been giving the big fish to whoever complains least. It is a bad system.",
	},
	{
		id: "a-mast",
		play: "mayor",
		who: ["Radio Operator", "Journalist"],
		from: 60,
		ask: "I am filing copy by holding the set over my head on the roof. A proper mast and the Mainland will hear us whether it wants to or not.",
		short: "A comms tower",
		wants: { build: "comms", count: 1 },
		reward: { credits: 50, effect: glad("Heard ashore") },
		thanks: "Four bars. I rang my editor. He said it sounded like I was next door. I said that was the idea.",
		sour: "I have been posting it. By boat. It arrives as history.",
	},
	{
		id: "a-light",
		play: "mayor",
		who: ["Sailor", "Docker", "Fisher"],
		from: 100,
		ask: "I came in last night on dead reckoning and a neighbour's kitchen window. Other harbours have a light.",
		short: "A lighthouse",
		wants: { build: "lighthouse", count: 1 },
		reward: { credits: 70, effect: glad("A light to come home on") },
		thanks: "I saw it from eleven miles. I knew which way home was before I knew where I was.",
		sour: "The neighbour has put up curtains. I am navigating by smell.",
	},
	{
		id: "somewhere-to-argue",
		play: "mayor",
		who: ["Lawyer", "Diplomat"],
		from: 150,
		ask: "The town meets in the net shed and votes by who shouts last. Give us a hall and I will write the standing orders for nothing.",
		short: "A town hall",
		wants: { build: "hall", count: 1 },
		reward: { credits: 80, effect: glad("Order, order", 0.04, 180) },
		thanks: "We sat for three hours and passed one motion, in order. It was beautiful.",
		sour: "Last night's meeting was settled by Emil Moreau standing on a crate. I have minuted it under protest.",
	},
	{
		id: "something-to-look-at",
		play: "mayor",
		who: ["Scientist", "Teacher"],
		from: 200,
		ask: "The children know every fish by price. I would like them to see one that is not for supper.",
		short: "An aquarium",
		wants: { build: "aquarium", count: 1 },
		reward: { credits: 60, effect: glad("Fish with names") },
		thanks: "They have named the grouper Minister Voss. I did not correct them.",
		sour: "I drew them a fish on the wall. They asked what it tasted like.",
	},
	{
		id: "wind-on-the-east-side",
		play: "mayor",
		who: ["Engineer"],
		from: 80,
		ask: "It blows a steady twelve knots across the east decks and we are doing nothing with it. That is a waste I can hear.",
		short: "A wind turbine",
		wants: { build: "wind", count: 1 },
		reward: { credits: 45, effect: glad("The east wind, put to work") },
		thanks: "It turned over at first light. I stood under it with a cup of tea like a man with a new car.",
		sour: "Still twelve knots. Still nothing. I have stopped going to the east side.",
	},
	{
		id: "a-reef-of-our-own",
		play: "mayor",
		who: ["Fisher", "Scientist"],
		from: 120,
		ask: "The Reef Watch counts what we kill. I would like them to have to count something we planted.",
		short: "A coral bed on the seabed",
		wants: { build: "coral", count: 1 },
		reward: { credits: 50, effect: glad("A planted reef", 0.04, 150) },
		thanks: "Three days down and there is already a wrasse living in it. It looks smug. It should.",
		sour: "Ada Fenn asked what we had put back. I changed the subject to the weather.",
	},
];

/** What the game tells a favour about the town and the asker. */
export interface FavourView {
	play: "survival" | "mayor";
	/** How many of each build stand, by id. */
	builds: Readonly<Record<string, number>>;
	/** What the colonist holds of each item (bag and store). */
	items?: Readonly<Partial<Record<ItemId, number>>>;
	level?: number;
	residents: number;
	/** Income tax, percent. */
	tax?: number;
	/** Whether the asker's own house has a park beside it. */
	parkNear?: boolean;
}

/** Whether what a favour wants is so. An item wanted is "so" when it is held: the game takes it on handing over. */
export const favourMet = (favour: Favour, view: FavourView): boolean => {
	const w = favour.wants;
	return (
		(w.build === undefined || (view.builds[w.build] ?? 0) >= (w.count ?? 1)) &&
		(w.item === undefined || (view.items?.[w.item] ?? 0) >= (w.n ?? 1)) &&
		(w.level === undefined || (view.level ?? 0) >= w.level) &&
		(w.residents === undefined || view.residents >= w.residents) &&
		(w.taxAtMost === undefined || (view.tax ?? 100) <= w.taxAtMost) &&
		(!w.parkNear || view.parkNear === true)
	);
};

/** Whether somebody with this job could ask it now: the right game, a big enough town, and not already so (items aside). */
export const favourOpen = (favour: Favour, job: string, view: FavourView): boolean =>
	favour.play === view.play &&
	(!favour.who || favour.who.includes(job)) &&
	(favour.from ?? 0) <= (view.play === "survival" ? (view.level ?? 0) : view.residents) &&
	(favour.wants.item !== undefined || !favourMet(favour, view));

/** The favour this person would ask now, if any: always the same one for the same person until it is done. */
export const favourFor = (id: number, job: string, view: FavourView, done: ReadonlySet<string>): Favour | undefined => {
	const open = FAVOURS.filter((favour) => !done.has(favour.id) && favourOpen(favour, job, view));
	return open.length ? chosen(open, id, 15.1) : undefined;
};

/** The key a favour's state is remembered under in the story's choices, and the id its cards are seen under. */
export const favourKey = (favour: Favour) => `favour:${favour.id}`;

/**
 * A favour as cards the game can already show (`showBeat`). `asks` offers it: taking it remembers
 * `favour:<id> = "taken"`, refusing remembers `"refused"`. `thanks` is for when `favourMet`: its one answer pays
 * the credits and hangs the effect, and `items` (to pass beside it, as Survival beats have them) takes what was
 * wanted and gives what is owed. `sours` is for when it has waited `PATIENCE` seconds.
 */
export const favourCards = (favour: Favour, who: Cast, mood: Mood = "fine") => {
	const key = favourKey(favour);
	const items: Partial<Record<ItemId, number>> = { ...favour.reward.items };
	if (favour.wants.item) items[favour.wants.item] = (items[favour.wants.item] ?? 0) - (favour.wants.n ?? 1);
	const paid = [favour.reward.credits && `+${favour.reward.credits}`, ...Object.entries(favour.reward.items ?? {}).map(([id, n]) => `+${n} ${id}`), favour.reward.xp && `+${favour.reward.xp} XP`].filter(Boolean).join(" · ");
	const asks: Beat = {
		id: `${key}:ask`,
		who,
		mood,
		says: favour.ask,
		when: () => true,
		choices: [
			{ label: "I will see to it", note: favour.short, set: { [key]: "taken" } },
			{ label: "Not now", set: { [key]: "refused" } },
		],
	};
	const thanks: Beat = {
		id: `${key}:thanks`,
		who,
		mood: "happy",
		says: favour.thanks,
		when: () => true,
		choices: [{ label: "Glad to", note: paid, gain: favour.reward.credits, effect: favour.reward.effect, set: { [key]: "done" } }],
	};
	const sours: Beat = {
		id: `${key}:sour`,
		who,
		mood: "sad",
		says: favour.sour,
		when: () => true,
		choices: [{ label: "Sorry", set: { [key]: "soured" }, effect: { label: "A favour forgotten", mood: -0.02, seconds: 90 } }],
	};
	return { asks, thanks, sours, items: [Object.keys(items).length ? items : undefined] as const };
};
