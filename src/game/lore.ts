/**
 * Things that can be found and read: pages of the barge's log, notes from the camp that was on the island first,
 * what the tide leaves, what the radio says when nobody is calling, and what people hand over. Each is a few
 * lines. They can be read in any order, and no one of them says what the island is.
 *
 * All of it is data and pure functions. A line may name the creature as `{lurker}` or `{lurkers}`: pass text
 * through saga.ts `named`. Which have been found is for the game to keep: the simplest way is `loreBeat`, whose
 * card id (`lore:<id>`) lands in the story's `seen` when it is answered, so `foundIn(seen)` needs nothing new saved.
 */
import type { Beat, Cast } from "./story";

/** Where a fragment turns up. */
export type LoreWhere =
	/** In the scrap round the barge on the seabed. */
	| "wreck"
	/** In the old camp behind the first trees, by day. */
	| "camp"
	/** Along the tide line, with the driftwood. */
	| "beach"
	/** On the radio from the scrap, at night, afloat (after the `radio` beat). */
	| "radio"
	/** Handed over by somebody: `giver` says who. */
	| "gift";

export interface Lore {
	id: string;
	where: LoreWhere;
	/** What it is, as the card's heading. */
	title: string;
	text: string;
	/** Who wrote it, or handed it over (a `SAGA_CAST` or `CAST` key, for gifts). */
	by?: string;
	giver?: string;
	/** Survival: not found before this level, so the first things read are the plain ones. */
	level?: number;
	/** Gifts: the beat that must have been told first. */
	after?: string;
}

export const LORE: readonly Lore[] = [
	// ---- The wreck: the barge's own papers ----
	{
		id: "manifest",
		where: "wreck",
		title: "Cargo manifest, in a drum lid",
		text: "Otto Quay's yard. Forty decks, flotation, lashings. Five place settings, tin. Consigned: Vane Deepwater survey party, north beach. Paid in advance. In the margin, another hand: they asked for timber first. Then they rang back.",
	},
	{
		id: "log-order",
		where: "wreck",
		title: "Barge log, a page",
		by: "hesper",
		text: "Yard relayed the camp's amended order by radio. I took it down as given. 'Not timber. Not tents. Decks. Things that float. As many as the barge will carry.' Asked the yard what a survey party wants with forty decks. Yard said they pay on time.",
	},
	{
		id: "log-course",
		where: "wreck",
		title: "Barge log, a page",
		by: "hesper",
		level: 12,
		text: "Raised the camp at dusk on the lamp. No answer. Raised them again at eight bells. A light on the beach, low, not moving. Several lights. They did not signal. Stood off for the night. Entered as: camp not keeping a watch.",
	},
	{
		id: "log-galley",
		where: "wreck",
		title: "Galley book, a page",
		by: "wren",
		level: 20,
		text: "Supper for the watch. Duff. Knocking from below at ten, slow, like somebody wanting to be let in. Stove pipe again. Banked the stove. Turned in.",
	},
	{
		id: "log-last",
		where: "wreck",
		title: "Barge log, the last page",
		by: "hesper",
		level: 30,
		text: "Struck at twenty past eleven. Nothing on the chart. Sounded four fathoms where there are forty. Whatever we are on, it was not here on Tuesday. Crew to the raft. Cargo is breaking loose and floating, which is what it is for.",
	},
	{
		id: "wage-book",
		where: "wreck",
		title: "Wage book, swollen shut",
		level: 8,
		text: "The pages have set like a brick. The last one that turns lists the crew and what each is owed. Yours is there. The total has been added up twice, in two inks, and comes to the same sum both times.",
	},
	{
		id: "crate-label",
		where: "wreck",
		title: "Label off a crate",
		text: "V.D. SURVEY. TABLEWARE, TIN. 5. Somebody at the yard has crossed out the 5, written 4, crossed that out and written 5 again.",
	},

	// ---- The camp: four surveyors, and what they wrote down ----
	{
		id: "camp-day-two",
		where: "camp",
		title: "Survey notebook, day 2",
		text: "Good water, good timber, flat ground behind the trees. Lisle says it is the best site Deepwater has ever sent us to and wants to know what is wrong with it. Somebody has been through the stores. Nothing taken. The tins are stacked by size.",
	},
	{
		id: "camp-first-night",
		where: "camp",
		title: "Survey notebook, day 3",
		text: "Four of them on the beach last night, standing. Four of us. Abbot said: one each. Nobody laughed. They were gone by sunrise and the sand was smooth where they had been. Smoothed.",
	},
	{
		id: "camp-tide",
		where: "camp",
		title: "Survey notebook, a table of figures",
		level: 10,
		text: "Staked the beach at one-yard intervals and watched six nights. They do not stop at the water. They stop where the water has been that day. On the spring tide they stood eleven yards higher than on the neap. Abbot's theory is salt. Lisle's is manners.",
	},
	{
		id: "camp-holes",
		where: "camp",
		title: "Survey notebook, day 9",
		level: 15,
		text: "The flat ground behind the trees is not flat. Holes, in rows, grown over. We did not dig them. Each is the length of a bunk. We counted and then Ferrow told us to stop counting, and then he went back in the evening and counted again.",
	},
	{
		id: "camp-fifth",
		where: "camp",
		title: "Survey notebook, day 12",
		level: 15,
		text: "Abbot laid five places for supper. Said he had not noticed. We ate. In the morning the fifth plate had been moved a hand to the left and there was sand on the bench. The plate was clean. It was cleaner than ours.",
	},
	{
		id: "camp-radio",
		where: "camp",
		title: "Carbon of a radio message",
		level: 22,
		text: "TO OTTO QUAY, YARD. AMEND ORDER. NOT TIMBER. DECKS. WE WILL SURVEY FROM THE WATER. SEND AS MANY AS YOU HAVE. DO NOT SEND ANYBODY WHO MEANS TO STAY ASHORE. FERROW.",
	},
	{
		id: "camp-lisle",
		where: "camp",
		title: "Survey notebook, day 20",
		level: 28,
		text: "Lisle no longer comes down to the boat at dusk. She says the table is laid, and it would be rude. She is quite well. She eats. She says they have never once sat down, and she thinks nobody has ever asked them to.",
	},
	{
		id: "camp-last",
		where: "camp",
		title: "Survey notebook, the last page",
		level: 40,
		text: "Three nights in the boat on my own. The decks have not come. They stand on the beach and Lisle and Abbot stand with them, I think. It is hard to pick them out now. I am very tired of treading water. I am going up to supper. Ferrow.",
	},
	{
		id: "camp-bunk",
		where: "camp",
		title: "Scratched on a bunk post",
		text: "A tally in fives, cut with a knife. Thirty-one nights. After the thirty-first there is one more mark, longer than the rest, cut by somebody much taller.",
	},

	// ---- The beach: what the tide leaves ----
	{
		id: "stake",
		where: "beach",
		title: "A survey stake",
		text: "Driven in above the tide line and painted in bands, a yard apart. Somebody has pencilled a date against each band, and beside each date a number. The numbers go up.",
	},
	{
		id: "boots",
		where: "beach",
		title: "A pair of boots",
		level: 40,
		text: "Side by side at the top of the wet sand, toes to the water. They are dry inside, and they have been cleaned. There is a name inked in the lining: T. HOLLIS. Nobody on the quay is called Hollis.",
	},
	{
		id: "bottle",
		where: "beach",
		title: "A note in a bottle",
		level: 45,
		text: "B. I had the cans. I saw you look back, so do not carry it about. Do not come for me either. They have been very civil. I am not hungry and I do not think I am going to be. T.",
	},
	{
		id: "shell-row",
		where: "beach",
		title: "A row of shells",
		level: 6,
		text: "Nineteen, along the top of the wet sand, largest first, each a finger apart. You pick up the smallest. In the morning there are nineteen again, and the row has closed up.",
	},
	{
		id: "ketch-board",
		where: "beach",
		title: "A name board",
		level: 35,
		text: "KITTIWAKE, in gilt, off a ketch. On the back somebody small has drawn a mast with a figure at the top of it and a great many figures at the bottom. The one at the top is smiling. So, on inspection, are the others.",
	},

	// ---- The radio: a minute at a time ----
	{
		id: "radio-weather",
		where: "radio",
		title: "The radio, 02:10",
		text: "…sea areas. Marram, Thrift, Low Harbour: south-westerly four, rain later, good. Barge route north: no vessels reporting. No vessels reporting. No vessels reporting. That is the end of the forecast.",
	},
	{
		id: "radio-deepwater",
		where: "radio",
		title: "The radio, 03:40",
		level: 55,
		text: "Camp, this is Deepwater. Your last was unclear. Say again how many you are. You said four on Monday. On Thursday you said five. Camp, we need a number for the wage sheet.",
	},
	{
		id: "radio-coastguard",
		where: "radio",
		title: "The radio, 23:55",
		level: 60,
		text: "Coastguard, Port Laurel. To the station calling nightly on the weather band: this frequency is for the forecast. The barge you name was lost with all hands. If this is a joke it has gone on a long time.",
	},
	{
		id: "radio-places",
		where: "radio",
		title: "The radio, 04:00",
		level: 70,
		text: "A voice, very close, with no static on it at all. It reads no call sign. It says: how many are you. Then, after a while: and how many places. The cell dies. The voice goes on for some seconds after it has.",
	},

	// ---- Handed over ----
	{
		id: "pim-drawing",
		where: "gift",
		giver: "pim",
		after: "pim-draws",
		title: "Pim's drawing",
		text: "Two sheets pinned edge to edge. A figure as tall as both, in pencil, pressed hard. Long hands. No face. Beside it, small, a child with an arm up. Not waving. Being measured against.",
	},
	{
		id: "pim-table",
		where: "gift",
		giver: "pim",
		after: "pim-shell",
		title: "Pim's second drawing",
		text: "A table seen from above. Plates all round it, more than there are sides to sit at. One plate is coloured in. Pim says that one is yours and will not say who told Pim so.",
	},
	{
		id: "edda-valuation",
		where: "gift",
		giver: "edda",
		after: "edda-back",
		title: "Edda Mare's valuation",
		text: "ISLAND. Fresh water: ample. Timber: ample. Soil: see overleaf. Residents: nil. Value: nil. Reason for nil value: see overleaf. Overleaf there is one line. 'I would not insure it.'",
	},
	{
		id: "paz-tally",
		where: "gift",
		giver: "paz",
		after: "paz-beans",
		title: "Paz Reyes's seed book",
		text: "Between the bean rows and the rainfall she has drawn the ground behind the trees. Rows of nine. She has marked which holes are grown over and which are fresh. The fresh ones are nearest the camp. Against them she has written: this year.",
	},
	{
		id: "noor-clipping",
		where: "gift",
		giver: "noor",
		after: "contact",
		title: "A newspaper cutting",
		text: "BARGE LOST WITH ALL HANDS. A column of names, yours among them. A spokesman for the Foreign Office, Minister Voss, said the route had been surveyed and was considered safe. Vane Deepwater declined to say what its party on the island had reported. It has not reported since.",
	},
];

/** The fragments read so far, from the ids of the cards seen (`loreBeat`), or from a plain set of lore ids. */
export const foundIn = (seen: ReadonlySet<string>): Set<string> => new Set(LORE.filter((l) => seen.has(`lore:${l.id}`) || seen.has(l.id)).map((l) => l.id));

/**
 * The next fragment a place gives up, or nothing: one not yet found, whose level has been reached and (for gifts)
 * whose beat has been told. `pick` is a number from 0 up to 1 (say `Math.random()`): which of those it is.
 */
export const loreAt = (where: LoreWhere, seen: ReadonlySet<string>, opts: { level?: number; pick?: number; giver?: string } = {}): Lore | undefined => {
	const found = foundIn(seen);
	const open = LORE.filter((l) => l.where === where && !found.has(l.id) && (l.level ?? 0) <= (opts.level ?? Number.POSITIVE_INFINITY) && (!l.after || seen.has(l.after)) && (!opts.giver || l.giver === opts.giver));
	return open[Math.floor(Math.min(0.999999, Math.max(0, opts.pick ?? 0)) * open.length)];
};

/** How much has been read: in all, and place by place. */
export const loreCount = (seen: ReadonlySet<string>) => {
	const found = foundIn(seen);
	const by = (where: LoreWhere) => ({ found: LORE.filter((l) => l.where === where && found.has(l.id)).length, of: LORE.filter((l) => l.where === where).length });
	return { found: found.size, of: LORE.length, wreck: by("wreck"), camp: by("camp"), beach: by("beach"), radio: by("radio"), gift: by("gift") };
};

/** The places things are found, as the journal heads them, and where to look for what has not been. */
export const LORE_PLACES: readonly { id: LoreWhere; label: string; look: string }[] = [
	{ id: "wreck", label: "The wreck", look: "In the scrap round the barge on the seabed" },
	{ id: "camp", label: "The old camp", look: "Behind the first trees, by day" },
	{ id: "beach", label: "The tide line", look: "Along the tide line, with the driftwood" },
	{ id: "radio", label: "The radio", look: "On the radio from the scrap, at night, afloat" },
	{ id: "gift", label: "Handed over", look: "From the people met" },
];

/** The lore's part of the journal's groups: each place, which of its fragments have been read, and of how many. */
export const loreGroups = (seen: ReadonlySet<string>) => {
	const found = foundIn(seen);
	return LORE_PLACES.map(({ id, label, look }) => ({ id, label, look, found: LORE.filter((l) => l.where === id && found.has(l.id)).map((l) => l.id), of: LORE.filter((l) => l.where === id).length }));
};

/** The fragments read, in the order they are written here, for a journal. */
export const loreRead = (seen: ReadonlySet<string>): Lore[] => {
	const found = foundIn(seen);
	return LORE.filter((l) => found.has(l.id));
};

const FINDER: Cast = { id: 8001, name: "You", job: "Survivor" };

/**
 * A fragment as a card the game can already show (`showBeat`): the title, then the text. Its id is `lore:<id>`,
 * so answering it marks it found. `who` is whoever holds it up: the survivor by default, the giver for a gift.
 */
export const loreBeat = (lore: Lore, who: Cast = FINDER): Beat => ({
	id: `lore:${lore.id}`,
	who,
	mood: "fine",
	says: `${lore.title}. ${lore.text}`,
	when: () => true,
	choices: [{ label: lore.where === "radio" ? "Switch it off" : lore.where === "gift" ? "Keep it" : "Put it in the log" }],
});
