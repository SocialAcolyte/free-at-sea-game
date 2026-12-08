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
export const bioOf = (id: number): [string, string] => [`${chosen(CAME_BY, id, 3.3)}.`, `${chosen(KEEPS, id, 4.7)}.`];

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
	| "unserved"
	| "gaunts"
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
	"No town hall": "unserved",
	"No services": "unserved",
};

/**
 * The mind a household is in. `label` is what the game says weighs on it; a happy household with nothing wrong is
 * proud, and now and then anybody thinks about the film, or (in Survival, or in a town within sight of an island)
 * about the beach.
 */
export const mindOf = (label: string, mood: Mood, opts: { id?: number; night?: boolean; turn?: number } = {}): Mind => {
	const known = MIND_OF[label];
	if (known && known !== "content") return known;
	const chance = roll((opts.id ?? 0) + (opts.turn ?? 0) * 17, 11.3);
	return opts.night || chance < 0.3 ? "gaunts" : mood === "happy" ? "proud" : "content";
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
		sad: ["The rope freezes to the cleat.", "I can see my breath indoors."],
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
	unserved: {
		sad: ["There is nowhere to take a complaint. So here I am, taking it to you.", "The nearest doctor is a boat ride and a form.", "My boy is learning his letters off crate labels."],
		fine: ["A hall would be a start. A hall with a clock."],
	},
	gaunts: {
		sad: ["There were more on the beach last night. I do not count them. I counted them.", "One of them stood where I came ashore. All night. On the exact stone.", "I do not look at the island after four."],
		fine: ["They do not come past the wet sand. I say it every evening and it is still true.", "I have stopped looking at the beach. I listen instead. There is nothing to hear.", "By day it is only an island. I keep telling myself which half of the day it is."],
		happy: ["Let them stand there. We have soup.", "I slept right through. First time. They were there. I slept anyway."],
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
export const sayingOf = (person: { id: number; mood: Mood; label: string; job?: string; turn?: number; night?: boolean; arrived?: boolean }): string => {
	const turn = person.turn ?? 0;
	const mind: Mind = person.arrived ? "new" : mindOf(person.label, person.mood, person);
	// With nothing wrong, every third thing somebody says is about their own work.
	const own = person.job && (mind === "content" || mind === "proud") && (turn + Math.floor(roll(person.id, 13.7) * 3)) % 3 === 0 ? JOB_LINES[person.job] : undefined;
	const lines = own ?? linesFor(mind, person.mood);
	const at = Math.floor(roll(person.id, 9.1) * lines.length) + turn;
	return lines[at % lines.length] ?? "";
};

// ---------------------------------------------------------------------------------------------------------------
// Favours
// ---------------------------------------------------------------------------------------------------------------

/**
 * What a favour waits for. Everything here is something the game already counts. More than one given: all must hold.
 *   build / count   that many of a part built with the kit stand (a blocks.ts part id, or one of machines.ts `KIT_TO_COME`), or of a seabed build
 *   dry             and they must stand in a dry room
 *   item / n        that many of an item handed over (Survival): it is taken when the favour is done
 *   residents       people in the town
 *   taxAtMost       the income tax, in percent, at or under this
 *   parkNear        a planter within three cells of the asker's own bunk
 */
export interface Wants {
	build?: string;
	count?: number;
	dry?: boolean;
	item?: ItemId;
	n?: number;
	residents?: number;
	taxAtMost?: number;
	parkNear?: boolean;
}

/** What doing it brings: credits, things into the store, Renown, and an `effect` that hangs over the town. */
export interface Reward {
	credits?: number;
	renown?: number;
	items?: Partial<Record<ItemId, number>>;
	effect?: Effect;
}

export interface Favour {
	id: string;
	/** The jobs that ask it; anybody when left out. */
	who?: readonly string[];
	/** Not asked before the town has this many residents. */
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
		ask: "I have been sleeping on a coil of rope. Four lengths of driftwood and I can knock up a bunk. I will not go and get it myself. You know why.",
		short: "4 driftwood for a bunk",
		wants: { item: "wood", n: 4 },
		reward: { items: { fish: 3 }, renown: 4 },
		thanks: "A bunk. With sides. I caught these while I waited, off the quay, facing the right way.",
		sour: "I have stopped noticing the rope. That is worse than noticing it.",
	},
	{
		id: "a-shell-for-the-rail",
		ask: "I am keeping count of the nights with shells along the rail. I am three short and I am not going down there for them.",
		short: "3 shells for the rail",
		wants: { item: "shell", n: 3 },
		reward: { items: { kelp: 4 }, renown: 3 },
		thanks: "Largest first. No. I will put them in any order I like.",
		sour: "I have lost count of the nights. I was three short and now I do not know what I am.",
	},
	{
		id: "fish-for-the-pot",
		who: ["Cook"],
		ask: "There are more mouths than fish. Five in the pot tonight and I can make it look like eight.",
		short: "5 fish for the pot",
		wants: { item: "fish", n: 5 },
		reward: { renown: 6, effect: glad("A proper supper", 0.04, 150) },
		thanks: "Eight bowls out of five fish. Do not ask what else is in it.",
		sour: "I made soup from the bones. Nobody said anything. That is how I know it was bad.",
	},
	{
		id: "stone-for-the-fire",
		ask: "The cooking fire is sitting on a drum lid and the lid is going. Six stones would make a hearth of it.",
		short: "6 stone for a hearth",
		wants: { item: "stone", n: 6 },
		reward: { items: { fruit: 3 }, renown: 5 },
		thanks: "A hearth. It makes it look as though we mean to stay.",
		sour: "The lid went. Supper went with it.",
	},
	{
		id: "a-lamp-on-the-far-quay",
		from: 3,
		ask: "From my pod you cannot see the lamp. I would sleep if I could see a light. Three sun panels out my way and the lamp could burn all night.",
		short: "3 solar panels",
		wants: { build: "solar", count: 3 },
		reward: { items: { scrap: 4 }, renown: 6 },
		thanks: "I can see it from the bunk. I looked at it for an hour and then I slept.",
		sour: "I have turned the bunk round. Now I cannot see the beach either. It is not the same thing.",
	},
	{
		id: "somewhere-green",
		from: 2,
		who: ["Farmer"],
		ask: "I have not stood on anything green by daylight without counting the hours. Two planters. I will keep them watered.",
		short: "2 planters",
		wants: { build: "planter", count: 2 },
		reward: { items: { fruit: 4 }, renown: 5 },
		thanks: "I took my boots off on it. Nobody watched the sun. Nobody had to.",
		sour: "I have been growing moss in a tin. It is not going well.",
	},
	{
		id: "a-pearl-to-send-home",
		from: 8,
		ask: "If we are ever found I want something to send my mother that is not a letter. One pearl. I will owe you.",
		short: "1 pearl",
		wants: { item: "pearl", n: 1 },
		reward: { items: { scrap: 6, wood: 6 }, renown: 8 },
		thanks: "She will say it is too much. She will be right. Take these, I salvaged them.",
		sour: "I have written the letter instead. It is not as good as a pearl.",
	},
	{
		id: "ten-of-us",
		from: 4,
		ask: "There was a man on the rocks to the west two days ago, waving. I could not reach him. If we were ten we could send a boat out for people like him.",
		short: "Ten people aboard",
		wants: { residents: 10 },
		reward: { renown: 12, effect: glad("Somebody keeps a lookout", 0.04, 180) },
		thanks: "Ten. I counted twice. I will take the first lookout.",
		sour: "He has stopped waving. I looked this morning.",
	},

	// ---- A town: things it can build, or stop doing ----
	{
		id: "a-school",
		who: ["Teacher"],
		ask: "I am teaching eleven children in a net shed. They can all tie a bowline and none of them can spell it.",
		short: "2 desks for a schoolroom",
		wants: { build: "desk", count: 2 },
		reward: { credits: 40, effect: glad("The school bell") },
		thanks: "A room with a door. I rang the bell myself, twice, for no reason.",
		sour: "Three of mine have gone back ashore for the term. I gave them a reading list. It was a short list.",
	},
	{
		id: "a-clinic",
		who: ["Doctor"],
		from: 12,
		ask: "I set a wrist on a fish crate this morning. I would like a table that does not smell of mackerel.",
		short: "A sick-bay cot",
		wants: { build: "cot", count: 1 },
		reward: { credits: 60, effect: glad("A doctor with a door") },
		thanks: "A table, a lamp and a door that shuts. I have hung my certificate. It is from the Mainland. Nobody need look closely.",
		sour: "I sent the wrist ashore to be done again properly. They charged her for both.",
	},
	{
		id: "a-park-by-the-door",
		ask: "I can see four roofs and a crane from my bunk. I am not asking for a view. I am asking for something green in front of the crane.",
		short: "A planter by their bunk",
		wants: { parkNear: true },
		reward: { credits: 25, effect: glad("Something green") },
		thanks: "There is a bench. I sat on it. A gull sat on the other end. We have an arrangement.",
		sour: "I have put a pot plant on the sill. It is looking at the crane too.",
	},
	{
		id: "ease-the-tax",
		from: 8,
		ask: "I worked out what I keep. It is less than I kept ashore, and ashore I had a bus. Bring it to twenty and I will stop doing the sum.",
		short: "Tax at 20% or under",
		wants: { taxAtMost: 20 },
		reward: { effect: glad("A fair rate", 0.04, 180) },
		thanks: "Twenty. I can do twenty in my head. Thank you for the arithmetic.",
		sour: "I have done the sum again. My brother has a spare room in Marram.",
	},
	{
		id: "more-pens",
		who: ["Fisher", "Cook"],
		ask: "One more pen and I can stop choosing who gets the big fish. I do not like choosing.",
		short: "2 fish pens",
		wants: { build: "pen", count: 2 },
		reward: { credits: 30, effect: glad("Fish on every table") },
		thanks: "Big fish all round. I have saved you the cheeks. They are the best part and nobody ashore knows it.",
		sour: "I have been giving the big fish to whoever complains least. It is a bad system.",
	},
	{
		id: "a-mast",
		who: ["Radio Operator", "Journalist"],
		from: 12,
		ask: "I am filing copy by holding the set over my head on the roof. A proper mast and the Mainland will hear us whether it wants to or not.",
		short: "A radio mast",
		wants: { build: "mast", count: 1 },
		reward: { credits: 50, effect: glad("Heard ashore") },
		thanks: "Four bars. I rang my editor. He said it sounded like I was next door. I said that was the idea.",
		sour: "I have been posting it. By boat. It arrives as history.",
	},
	{
		id: "a-light",
		who: ["Sailor", "Docker", "Fisher"],
		from: 20,
		ask: "I came in last night on dead reckoning and a neighbour's kitchen window. Other harbours have a light.",
		short: "A beacon",
		wants: { build: "beacon", count: 1 },
		reward: { credits: 70, effect: glad("A light to come home on") },
		thanks: "I saw it from eleven miles. I knew which way home was before I knew where I was.",
		sour: "The neighbour has put up curtains. I am navigating by smell.",
	},
	{
		id: "somewhere-to-argue",
		who: ["Lawyer", "Diplomat"],
		from: 30,
		ask: "The town meets in the net shed and votes by who shouts last. Give us three tables in a dry room and I will write the standing orders for nothing.",
		short: "3 tables in a dry room",
		wants: { build: "table", count: 3, dry: true },
		reward: { credits: 80, effect: glad("Order, order", 0.04, 180) },
		thanks: "We sat for three hours and passed one motion, in order. It was beautiful.",
		sour: "Last night's meeting was settled by Emil Moreau standing on a crate. I have minuted it under protest.",
	},
	{
		id: "something-to-look-at",
		who: ["Scientist", "Teacher"],
		from: 40,
		ask: "The children know every fish by price. I would like them to see one that is not for supper. Four panes of glass under the water would do it.",
		short: "4 glass walls",
		wants: { build: "glass", count: 4 },
		reward: { credits: 60, effect: glad("Fish with names") },
		thanks: "They have named the grouper Minister Voss. I did not correct them.",
		sour: "I drew them a fish on the wall. They asked what it tasted like.",
	},
	{
		id: "wind-on-the-east-side",
		who: ["Engineer"],
		from: 16,
		ask: "It blows a steady twelve knots across the east decks and we are doing nothing with it. That is a waste I can hear.",
		short: "2 wind turbines",
		wants: { build: "wind", count: 2 },
		reward: { credits: 45, effect: glad("The east wind, put to work") },
		thanks: "It turned over at first light. I stood under it with a cup of tea like a man with a new car.",
		sour: "Still twelve knots. Still nothing. I have stopped going to the east side.",
	},
	{
		id: "a-reef-of-our-own",
		who: ["Fisher", "Scientist"],
		from: 24,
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
	/** How many of each part built with the kit stand, by id, and of each seabed build. */
	builds: Readonly<Record<string, number>>;
	/** Of those, how many stand in a dry room. */
	dry?: Readonly<Record<string, number>>;
	/** What the colonist holds of each item (bag and store). */
	items?: Readonly<Partial<Record<ItemId, number>>>;
	residents: number;
	/** Income tax, percent. */
	tax?: number;
	/** Whether the asker's own bunk has a planter within three cells of it. */
	parkNear?: boolean;
}

/** Whether what a favour wants is so. An item wanted is "so" when it is held: the game takes it on handing over. */
export const favourMet = (favour: Favour, view: FavourView): boolean => {
	const w = favour.wants;
	return (
		(w.build === undefined || ((w.dry ? view.dry : view.builds)?.[w.build] ?? 0) >= (w.count ?? 1)) &&
		(w.item === undefined || (view.items?.[w.item] ?? 0) >= (w.n ?? 1)) &&
		(w.residents === undefined || view.residents >= w.residents) &&
		(w.taxAtMost === undefined || (view.tax ?? 100) <= w.taxAtMost) &&
		(!w.parkNear || view.parkNear === true)
	);
};

/** Whether somebody with this job could ask it now: a big enough town, and not already so (items aside). */
export const favourOpen = (favour: Favour, job: string, view: FavourView): boolean =>
	(!favour.who || favour.who.includes(job)) &&
	(favour.from ?? 0) <= view.residents &&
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
	const paid = [favour.reward.credits && `+${favour.reward.credits}`, ...Object.entries(favour.reward.items ?? {}).map(([id, n]) => `+${n} ${id}`), favour.reward.renown && `Renown +${favour.reward.renown}`].filter(Boolean).join(" · ");
	const asks: Beat = {
		id: `${key}:ask`,
		who,
		mood,
		says: favour.ask,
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
		choices: [{ label: "Glad to", note: paid, gain: favour.reward.credits, effect: favour.reward.effect, set: { [key]: "done" } }],
	};
	const sours: Beat = {
		id: `${key}:sour`,
		who,
		mood: "sad",
		says: favour.sour,
		choices: [{ label: "Sorry", set: { [key]: "soured" }, effect: { label: "A favour forgotten", mood: -0.02, seconds: 90 } }],
	};
	return { asks, thanks, sours, items: [Object.keys(items).length ? items : undefined] as const };
};
