/**
 * Missions: how the game is got on with. Somebody in a village, or one of your own settlers, asks for something;
 * the game can tell when it is done; and what it pays is Renown, materials, a plan, a settler for the base, or a
 * place told of and marked on the chart. Each village has a chain of them that is that village's story and ends by
 * sending you on to the next; each has a notice board of small jobs that can be done over and over; and the settlers
 * at home have a few of their own.
 *
 * Everything here is plain data and plain rules: nothing draws, nothing keeps time. The game says what has happened
 * (`note`), answers what stands (`MissionView`), and is told what to pay (`MissionHost`). Who gives a mission, where
 * it sends you and what it wants looked at are all ids, so a new village kind, biome or animal is new rows and no new
 * code: a place is `village:<kind>`, `biome:<id>` or `home`; something to be looked at through the telescope is
 * `guide:<id>` (a Field Guide entry) or any tag the game puts on a sight.
 */
import type { ItemId } from "./survive";

// ---------------------------------------------------------------------------------------------------------------
// What a mission is
// ---------------------------------------------------------------------------------------------------------------

/** Where somebody who gives missions is found: a village of a kind (and their trade there), your own base, or a village's notice board. */
export type Giver = { at: string; trade: string } | { at: "base" } | { at: "board" };

export type Objective =
	/** Have `n` of something to hand over. It is taken when the mission is handed in. */
	| { kind: "deliver"; item: ItemId; n: number; label: string }
	/** Have `n` (1 if left out) of a build, module or plan at the base: `what` is its id there. */
	| { kind: "build"; what: string; n?: number; label: string }
	/** The base has reached tier `n`, counted from 1 for a Raft (tiers.ts counts it 0): 2 is Outpost, 3 Hamlet. */
	| { kind: "tier"; n: number; label: string }
	/** Come within reach of a place; `within` is seconds from taking the mission (a race against the clock). */
	| { kind: "reach"; place: string; within?: number; label: string }
	/** Enter `n` new things in the Field Guide after taking the mission, from `habitats` if given (fieldguide.ts ids), else from anywhere. */
	| { kind: "species"; n: number; habitats?: readonly string[]; label: string }
	/** Put the telescope on something `n` times (1 if left out): `target` is `guide:<id>` or a sight's tag. */
	| { kind: "observe"; target: string; n?: number; label: string }
	/** Something the game counts, `n` more of it after taking the mission: "fish", "pearls", "trash", "gathered"… */
	| { kind: "count"; what: string; n: number; label: string }
	/** Bring up a lost thing: `prop` is a row of `PROPS`, lying on the bottom near its place. */
	| { kind: "fetch"; prop: string; label: string }
	/** Take something adrift in tow and bring it to a place: a rescue, or a tow. `prop` is a row of `PROPS`. */
	| { kind: "tow"; prop: string; to: string; label: string }
	/** Carry somebody to a place: they come aboard when the mission is taken. */
	| { kind: "ferry"; to: string; label: string }
	/** See a night through at a place. */
	| { kind: "night"; place: string; label: string }
	/** Have a word with somebody: a village kind and a trade. */
	| { kind: "speak"; at: string; trade: string; label: string };

export interface Reward {
	renown: number;
	items?: readonly (readonly [ItemId, number])[];
	credits?: number;
	/** A plan learned: an id of tech.ts. */
	plan?: string;
	/** Somebody of the giver's village moves to your base: their trade there. */
	settler?: string;
	/** A place told of: it goes on the chart. */
	mark?: string;
}

export interface Mission {
	id: string;
	/** The chain it belongs to: a village kind, "home", or "board". */
	chain: string;
	title: string;
	giver: Giver;
	/** What they say when they ask, in their own voice. */
	ask: string;
	/** What they say while it is not yet done, and when it is. */
	waiting: string;
	thanks: string;
	/** For a mission that ends with a word to somebody else: what they say to it. */
	reply?: string;
	objectives: readonly Objective[];
	/** Objectives are done in the order given: a later one is not counted until those before it are done. */
	ordered?: boolean;
	reward: Reward;
	/** The mission that must be done first. */
	after?: string;
	/** Offered only once the base is at this tier. */
	tier?: number;
	/** Done as soon as its objectives are, wherever you are; otherwise it is handed in to whoever gave it. */
	auto?: boolean;
	/** Can be taken again once done. */
	repeat?: boolean;
	/** Places told of when it is taken (they go on the chart), and a plan lent with it. */
	tells?: readonly string[];
	lends?: string;
}

/** Something a mission puts in the world: adrift to be towed in, or on the bottom to be brought up. `far` is how far from its place it lies, in world units. */
export interface Prop {
	label: string;
	shape: "skiff" | "drums" | "hull" | "buoy" | "box";
	lies: "afloat" | "bed";
	near: string;
	far: readonly [number, number];
}
export const PROPS: Record<string, Prop> = {
	"lost-skiff": { label: "The skiff adrift", shape: "skiff", lies: "afloat", near: "village:fishing", far: [14, 22] },
	"smoker-knife": { label: "The smoker's knife", shape: "box", lies: "bed", near: "village:fishing", far: [2.2, 3.4] },
	"fuel-drums": { label: "The string of drums", shape: "drums", lies: "afloat", near: "village:post", far: [16, 26] },
	"gale-hull": { label: "The hull off the bar", shape: "hull", lies: "afloat", near: "village:boatyard", far: [18, 28] },
	"weight-belt": { label: "The weight belt", shape: "box", lies: "bed", near: "village:pearl", far: [2.5, 4] },
	"bell-buoy": { label: "The bell buoy", shape: "buoy", lies: "afloat", near: "village:light", far: [16, 24] },
	"sensor-string": { label: "The instrument string", shape: "box", lies: "bed", near: "village:station", far: [3, 5] },
};

/** The villages in the order their chains send you on: each one's last mission tells of the next. */
export const CHAIN_ORDER = ["fishing", "post", "boatyard", "salt", "pearl", "light", "station"] as const;

const deliver = (item: ItemId, n: number, label: string): Objective => ({ kind: "deliver", item, n, label });

export const MISSIONS: readonly Mission[] = [
	// ---- Home: your own settlers ----
	{
		id: "home-smoke",
		chain: "home",
		title: "Smoke to the east",
		giver: { at: "base" },
		ask: "There is smoke over the water some mornings. The same place each time, and too thin for a ship. Somebody is cooking breakfast out there. I would like to know who.",
		waiting: "The smoke was there again at first light. Thin, and straight up.",
		thanks: "A village on legs. And they fish. Then we are not the only fools out here, which is a comfort.",
		objectives: [{ kind: "reach", place: "village:fishing", label: "Find the village the smoke comes from" }],
		reward: { renown: 10, items: [["wood", 3]] },
		tells: ["village:fishing"],
		auto: true,
	},
	{
		id: "home-larder",
		chain: "home",
		title: "Something put by",
		giver: { at: "base" },
		ask: "We eat what was caught that day, and one bad day we will not eat. Land six fish and I will show you how full a shelf can look.",
		waiting: "The shelf is still mostly shelf.",
		thanks: "Six. I have laid them out so they look like more. It is a skill.",
		objectives: [{ kind: "count", what: "fish", n: 6, label: "Land 6 fish" }],
		reward: { renown: 10, items: [["fruit", 2]] },
		after: "home-smoke",
		auto: true,
	},
	{
		id: "home-guide",
		chain: "home",
		title: "What is down there",
		giver: { at: "base" },
		ask: "Something bumped the hull last night and nobody could say what. I would sleep better with names for things. Put five animals in the Field Guide.",
		waiting: "It bumped again. Smaller than I thought, or further off.",
		thanks: "Five names. The thing that bumps is probably one of them. I have decided it is the turtle.",
		objectives: [{ kind: "species", n: 5, label: "Enter 5 animals in the Field Guide" }],
		reward: { renown: 20, items: [["shell", 2]] },
		after: "home-smoke",
		auto: true,
	},
	{
		id: "home-night",
		chain: "home",
		title: "A night away",
		giver: { at: "base" },
		ask: "You have never slept anywhere but here. Stay a night at one of the villages and come back and tell us what they do after dark. We have run out of things to tell each other.",
		waiting: "Go on. We will keep a lamp lit and pretend it is for you.",
		thanks: "They sit round a fire and say very little. So do we. I had hoped for more.",
		objectives: [{ kind: "night", place: "village:any", label: "See a night through at a village" }],
		reward: { renown: 15, items: [["fish", 3]] },
		after: "home-larder",
		auto: true,
	},
	{
		id: "home-grow",
		chain: "home",
		title: "Room for more",
		giver: { at: "base" },
		ask: "People ask whether there is room, and I say there is, and then I count the beds. Bring the base up a tier and I can stop counting.",
		waiting: "Somebody slept on the nets last night. They said it was fine. It was not fine.",
		thanks: "A second tier. I have counted the beds again and for once I ran out of people first.",
		objectives: [{ kind: "tier", n: 2, label: "Bring your base to Outpost" }],
		reward: { renown: 30, items: [["wood", 6]] },
		after: "home-night",
		auto: true,
	},
	{
		id: "home-slick",
		chain: "home",
		title: "What the current brings",
		giver: { at: "base" },
		ask: "The current has left a raft of rubbish to windward and every tide brings a little of it to us. Clear eight pieces. More if you are enjoying yourself.",
		waiting: "A bottle came alongside this morning. It had been somewhere. It did not say where.",
		thanks: "Clean water to windward. It will not last, and it is very good while it does.",
		objectives: [{ kind: "count", what: "trash", n: 8, label: "Clear 8 pieces of rubbish from the water" }],
		reward: { renown: 8, items: [["scrap", 3]] },
		after: "home-larder",
		auto: true,
		repeat: true,
	},

	// ---- The fishing village ----
	{
		id: "fish-twine",
		chain: "fishing",
		title: "Twine for the nets",
		giver: { at: "fishing", trade: "Net-mender" },
		ask: "A net is holes tied together, and mine has more hole than tie. I twist the twine from kelp. Six lengths and the boats go out tomorrow with something to throw.",
		waiting: "Six of kelp. Long ones, if they come long.",
		thanks: "Good and green. Come back at dusk and you will not find the hole I am mending now.",
		objectives: [deliver("kelp", 6, "Bring 6 kelp to the net-mender")],
		reward: { renown: 15, items: [["fish", 4]] },
	},
	{
		id: "fish-skiff",
		chain: "fishing",
		title: "The skiff that slipped",
		giver: { at: "fishing", trade: "Skipper" },
		ask: "A skiff slipped her painter on the ebb last night. She will be down the wind by now, not far, and nobody in her. Get a line on her and bring her to the jetty before she finds something hard.",
		waiting: "She is still out there. A boat adrift goes where the wind goes, and so should you.",
		thanks: "Not a mark on her. Whoever tied that knot is mending nets for a week.",
		objectives: [{ kind: "tow", prop: "lost-skiff", to: "village:fishing", label: "Tow the drifting skiff back to the jetty" }],
		reward: { renown: 25, items: [["wood", 6]] },
		after: "fish-twine",
	},
	{
		id: "fish-shoal",
		chain: "fishing",
		title: "Where the shoal went",
		giver: { at: "fishing", trade: "Trap-setter" },
		ask: "The trap has come up empty four tides running. The fish have not gone, they have moved. Take the telescope and find me a shoal. I only want to know they are somewhere.",
		waiting: "Look for the birds first. The birds know before we do.",
		thanks: "Then they have gone out to the deep edge, and I have been setting in the wrong water. Keep the telescope. You see further with it than I do.",
		objectives: [{ kind: "observe", target: "shoal", label: "Find a shoal with the telescope" }],
		reward: { renown: 20, items: [["fish", 3]] },
		after: "fish-twine",
		lends: "telescope",
	},
	{
		id: "fish-knife",
		chain: "fishing",
		title: "The smoker's knife",
		giver: { at: "fishing", trade: "Smoker" },
		ask: "My filleting knife went through the boards of the jetty. It was my mother's and it is on the bottom looking up at me. I do not swim. Nobody here believes that, and it is true.",
		waiting: "It is under the jetty, a little way out. It will be the only clean thing down there.",
		thanks: "That is the one. She would have gone in after it herself, and told me so.",
		objectives: [{ kind: "fetch", prop: "smoker-knife", label: "Dive for the knife under the jetty" }],
		reward: { renown: 20, items: [["fish", 6]] },
		after: "fish-skiff",
	},
	{
		id: "fish-tally",
		chain: "fishing",
		title: "The tally",
		giver: { at: "fishing", trade: "Skipper" },
		ask: "We sell our smoked fish to the trading post and the trader pays on the tally. The tally has to get there. You have a boat and a face he has not been cheated by yet. Take it to him.",
		waiting: "The post is marked on your chart. Give the tally to the trader and nobody else.",
		thanks: "He counted it twice and paid once. That is as well as it ever goes.",
		reply: "The fishers' tally. Let me see it. Forty smoked, less two for the gulls. I will pay on thirty-eight and they will say forty. Tell them it is paid.",
		objectives: [{ kind: "speak", at: "post", trade: "Trader", label: "Take the tally to the trader at the post" }],
		reward: { renown: 30, credits: 40 },
		after: "fish-knife",
		tells: ["village:post"],
		auto: true,
	},

	// ---- The trading post ----
	{
		id: "post-scales",
		chain: "post",
		title: "Short weight",
		giver: { at: "post", trade: "Trader" },
		ask: "My scales weigh light, and everybody knows it, and they bring it up every time. Eight of scrap makes new pans. Then they will have to find something else to say to me.",
		waiting: "Eight of scrap. I will weigh it on the old pans, so bring nine.",
		thanks: "True to the grain. I have told everyone. Two of them have asked for the old scales back.",
		objectives: [deliver("scrap", 8, "Bring 8 scrap to the trader")],
		reward: { renown: 20, credits: 60 },
	},
	{
		id: "post-passage",
		chain: "post",
		title: "A passage",
		giver: { at: "post", trade: "Cook" },
		ask: "My sister is at the fishing village and I have not seen her since the rains. The ferry goes when the ferryman feels like it. Take me across and I will bring back the recipe she has been keeping from me.",
		waiting: "I am packed. It is one bag and a pot.",
		thanks: "She gave me the recipe. It is the one I gave her, with less salt.",
		objectives: [{ kind: "ferry", to: "village:fishing", label: "Carry the cook to the fishing village" }],
		reward: { renown: 30, items: [["fruit", 6]] },
		after: "post-scales",
		auto: true,
	},
	{
		id: "post-drums",
		chain: "post",
		title: "Drums for the pump",
		giver: { at: "post", trade: "Pump-hand" },
		ask: "The supply lighter came through in a swell and a string of fuel drums went over her side. They float, and they are roped together. Tow them in and the pump runs another month.",
		waiting: "They are downwind of us and getting more so.",
		thanks: "All there, and the bungs held. The first fill is yours, when you have something that burns it.",
		objectives: [{ kind: "tow", prop: "fuel-drums", to: "village:post", label: "Tow the string of drums to the post" }],
		reward: { renown: 30, credits: 80 },
		after: "post-scales",
	},
	{
		id: "post-mail",
		chain: "post",
		title: "The mail run",
		giver: { at: "post", trade: "Postmaster" },
		ask: "There is a bag for the boatyard and it has a tide to catch. My skiff is on the slip with her bottom out. Take the bag. If it is there inside four minutes it is the mail. After that it is only letters.",
		waiting: "Four minutes from when you took it. The yard is on your chart.",
		thanks: "On the tide. The shipwright signed for it, which he has never once done for me.",
		objectives: [{ kind: "reach", place: "village:boatyard", within: 240, label: "Reach the boatyard with the mail inside 4 minutes" }],
		reward: { renown: 35, credits: 50 },
		after: "post-passage",
		tells: ["village:boatyard"],
		auto: true,
	},
	{
		id: "post-berth",
		chain: "post",
		title: "A place to call",
		giver: { at: "post", trade: "Trader" },
		ask: "I would send a lighter to your place if there were anywhere to put her alongside. Build a mooring cleat at the water's edge. My porter says he will go and work it, and he has not offered to do anything in six years.",
		waiting: "A cleat. Somewhere a lighter can lie without anybody holding her off.",
		thanks: "Then you are on the round. The porter has gone ahead with his bag. Do not let him tell you he is owed for the passage.",
		objectives: [{ kind: "build", what: "cleat", label: "Build a mooring cleat at your base" }],
		reward: { renown: 40, settler: "Porter" },
		after: "post-mail",
	},

	// ---- The boatyard ----
	{
		id: "yard-ribs",
		chain: "boatyard",
		title: "Ribs",
		giver: { at: "boatyard", trade: "Shipwright" },
		ask: "There is a keel on the slip and nothing standing on it. A boat wants ribs before she wants anything, and I am ten lengths short of a boat.",
		waiting: "Ten of wood. Straight if you can find straight.",
		thanks: "That will do for ribs. Come and see her in a week. She will look like a fish somebody has eaten.",
		objectives: [deliver("wood", 10, "Bring 10 wood to the shipwright")],
		reward: { renown: 20, items: [["scrap", 4]] },
	},
	{
		id: "yard-caulk",
		chain: "boatyard",
		title: "What keeps the sea out",
		giver: { at: "boatyard", trade: "Caulker" },
		ask: "Between every two planks there is a gap, and the sea knows about all of them. I pack them with kelp fibre and seal it with burnt shell. Six kelp, four shell.",
		waiting: "Six kelp and four shell. The sea is patient and I am not.",
		thanks: "Tight as a drum. She will weep for a day and then she will stop, the same as anybody.",
		objectives: [deliver("kelp", 6, "Bring 6 kelp to the caulker"), deliver("shell", 4, "Bring 4 shell to the caulker")],
		reward: { renown: 20, items: [["wood", 4]] },
		after: "yard-ribs",
	},
	{
		id: "yard-hull",
		chain: "boatyard",
		title: "The hull off the bar",
		giver: { at: "boatyard", trade: "Sawyer" },
		ask: "There has been a hull lying off the bar since the gale. Nobody has come for her. Good planking, most of it, and the worm has not found her yet. Tow her in and I will have her in boards by the new moon.",
		waiting: "She lies low and she tows like a wet dog. Take it slowly.",
		thanks: "Larch on oak. Somebody built her properly and then lost her. We will use every plank.",
		objectives: [{ kind: "tow", prop: "gale-hull", to: "village:boatyard", label: "Tow the hull to the boatyard" }],
		reward: { renown: 35, items: [["wood", 8]] },
		after: "yard-ribs",
	},
	{
		id: "yard-trial",
		chain: "boatyard",
		title: "First water",
		giver: { at: "boatyard", trade: "Shipwright" },
		ask: "She went down the slip this morning and she floats, which is the first thing. The second is whether she will go somewhere and come back. Run out to the salt works and home again, and tell me how the sea treats a hull at that distance.",
		waiting: "Out to the salt works and back to us. I will be on the slip, not looking.",
		thanks: "Out and back and dry. Here is the plan for the lamp I fit to her bow. You will want it before you want it.",
		objectives: [
			{ kind: "reach", place: "village:salt", label: "Run out to the salt works" },
			{ kind: "reach", place: "village:boatyard", label: "Come back to the boatyard" },
		],
		ordered: true,
		reward: { renown: 40, plan: "boatLamp" },
		after: "yard-hull",
		tells: ["village:salt"],
	},
	{
		id: "yard-bench",
		chain: "boatyard",
		title: "A bench of her own",
		giver: { at: "boatyard", trade: "Apprentice" },
		ask: "I have swept this yard for three years and I can scarf a plank better than the sawyer, and he knows it. If your place had room for a bench I would come and build you things. Tier two would do. I would not sweep.",
		waiting: "Tier two. I will bring my own tools. I have been keeping them where he cannot see them.",
		thanks: "I told the shipwright. He said good, and then he said who will sweep. I am coming on the next tide.",
		objectives: [{ kind: "tier", n: 2, label: "Bring your base to Outpost" }],
		reward: { renown: 40, settler: "Apprentice" },
		after: "yard-trial",
	},

	// ---- The salt works ----
	{
		id: "salt-wall",
		chain: "salt",
		title: "The pan wall",
		giver: { at: "salt", trade: "Salt-master" },
		ask: "A pan is a wall with brine behind it. The spring tides took a corner of the long pan and a season of salt went back where it came from. Eight of stone and it will stand again.",
		waiting: "Eight of stone. Flat ones stack. Round ones roll, and then I say things.",
		thanks: "It holds. You can hear a pan that holds. It makes no sound at all.",
		objectives: [deliver("stone", 8, "Bring 8 stone to the salt-master")],
		reward: { renown: 20, credits: 50 },
	},
	{
		id: "salt-watch",
		chain: "salt",
		title: "Who rakes at night",
		giver: { at: "salt", trade: "Raker" },
		ask: "Every morning the far pan has been raked and none of us raked it. Neat rows, better than mine. Stay the night here and watch. I would do it myself, but I would rather it was you who saw.",
		waiting: "The far pan. Do not light anything. Whatever it is, it rakes in the dark.",
		thanks: "You saw nothing, and it is raked. Then it is the wind, or it is somebody who does not want thanking. I will leave it at that.",
		objectives: [{ kind: "night", place: "village:salt", label: "See a night through at the salt works" }],
		reward: { renown: 25, credits: 40 },
		after: "salt-wall",
	},
	{
		id: "salt-barrel",
		chain: "salt",
		title: "Salt wants fish",
		giver: { at: "salt", trade: "Boiler" },
		ask: "We have more salt than anything to put it on. Eight fish, and I will lay them down in a barrel the way it was done before ice. Half the barrel is yours when it has stood.",
		waiting: "Eight fish, fresh. Salt keeps a fish. It does not bring one back.",
		thanks: "Packed head to tail. It will keep until whoever opens it has forgotten who packed it.",
		objectives: [deliver("fish", 8, "Bring 8 fish to the boiler")],
		reward: { renown: 20, items: [["fruit", 4]] },
		after: "salt-wall",
	},
	{
		id: "salt-intake",
		chain: "salt",
		title: "The intake",
		giver: { at: "salt", trade: "Carrier" },
		ask: "The sea comes into the pans through one sluice, and so does everything in it. Bottles, line, half a crate. Ten pieces out of the water round here and the brine runs clean for a while.",
		waiting: "Ten pieces. You will not have to look hard.",
		thanks: "Clear through. I pulled a shoe out of the sluice last year, and I am still hoping not to find the other.",
		objectives: [{ kind: "count", what: "trash", n: 10, label: "Clear 10 pieces of rubbish from the water" }],
		reward: { renown: 30, credits: 40 },
		after: "salt-watch",
	},
	{
		id: "salt-sack",
		chain: "salt",
		title: "A sack for the divers",
		giver: { at: "salt", trade: "Salt-master" },
		ask: "The pearl divers sweat out more salt in a day than we rake, and they send for a sack every season. This is the sack. Give it to the dive-master and say it is the coarse, as asked.",
		waiting: "The divers' platform is on your chart. The dive-master, and it is the coarse.",
		thanks: "She said it was the fine. It is always the fine when it gets there. Thank you for carrying it.",
		reply: "The salt. He will have told you it is the coarse. It is the fine. It is always the fine. Put it by the kettle, and thank him.",
		objectives: [{ kind: "speak", at: "pearl", trade: "Dive-master", label: "Take the sack to the dive-master" }],
		reward: { renown: 30, credits: 60 },
		after: "salt-intake",
		tells: ["village:pearl"],
		auto: true,
	},

	// ---- The pearl divers ----
	{
		id: "pearl-string",
		chain: "pearl",
		title: "Three for the string",
		giver: { at: "pearl", trade: "Grader" },
		ask: "A string is forty pearls that agree with each other, and I have thirty-seven that do. Bring me three. I will know by looking whether they belong, and so will you after a while.",
		waiting: "Three pearls. Do not rub them on your sleeve. I can tell.",
		thanks: "Two belong. The third I will pay you for and put in a drawer. That is how drawers get full.",
		objectives: [deliver("pearl", 3, "Bring 3 pearls to the grader")],
		reward: { renown: 30, credits: 120 },
	},
	{
		id: "pearl-belt",
		chain: "pearl",
		title: "The weight belt",
		giver: { at: "pearl", trade: "Diver" },
		ask: "I came up too fast yesterday and let my belt go to do it. Lead, and my grandfather's buckle. It is straight down from the platform, where the bottom drops. I am not to dive for two days. You are.",
		waiting: "Straight down and a little out. It will have landed buckle up. He was like that.",
		thanks: "Buckle up. I said so. Two days dry, and then I will go and look at where it lay.",
		objectives: [{ kind: "fetch", prop: "weight-belt", label: "Dive for the weight belt under the platform" }],
		reward: { renown: 25, items: [["pearl", 1]] },
		after: "pearl-string",
	},
	{
		id: "pearl-bed",
		chain: "pearl",
		title: "What lives on the bed",
		giver: { at: "pearl", trade: "Dive-master" },
		ask: "An oyster bed is only as good as its neighbours. I want to know who is living down there this year. Put four bottom animals in your Field Guide and read me their names. I will tell you which are trouble.",
		waiting: "Four from the bottom. Go down slowly. They were there first.",
		thanks: "None of those is trouble. One of them is supper, and I will not say which while it can hear.",
		objectives: [{ kind: "species", n: 4, habitats: ["reef", "coldreef"], label: "Enter 4 seabed animals in the Field Guide" }],
		reward: { renown: 35, items: [["shell", 6]] },
		after: "pearl-string",
	},
	{
		id: "pearl-grey",
		chain: "pearl",
		title: "The grey one",
		giver: { at: "pearl", trade: "Tender" },
		ask: "There is a grey one that follows the boat in at dusk. The divers say it is nothing, and they say it without turning their backs. Put your telescope on it and tell me its fins. Round at the tips, or not.",
		waiting: "From the boat, with the telescope, when its fin is up. You do not need to be near it to see its fins.",
		thanks: "Round at the tips. Then it is the kind that follows, and it will go on following. I would rather know.",
		objectives: [{ kind: "observe", target: "guide:shark", label: "Put the telescope on the shark" }],
		reward: { renown: 30, credits: 60 },
		after: "pearl-belt",
	},
	{
		id: "pearl-dark",
		chain: "pearl",
		title: "Two nights dark",
		giver: { at: "pearl", trade: "Dive-master" },
		ask: "We dive at dusk and come home by the light, and the light has been out two nights. Nobody has come from there and nobody here will go, because then it would be something. Go and ask the keeper. Ask it gently.",
		waiting: "The light is on your chart. The keeper is proud. Ask about the weather first.",
		thanks: "A cracked burner. Only that. I had it as a great deal worse, and I am not going to tell you what.",
		reply: "They sent you to ask about the light. Of course they did. The burner cracked. There is a storm lantern in the gallery and my pride is down here with me. Tell them a week.",
		objectives: [{ kind: "speak", at: "light", trade: "Keeper", label: "Ask the keeper why the light is out" }],
		reward: { renown: 30, items: [["pearl", 1]] },
		after: "pearl-grey",
		tells: ["village:light"],
		auto: true,
	},

	// ---- The lighthouse ----
	{
		id: "light-burner",
		chain: "light",
		title: "The burner",
		giver: { at: "light", trade: "Keeper" },
		ask: "The burner cracked on the second night of the cold. I have had a storm lantern in the gallery since, and a storm lantern is an apology. Six of scrap and four of ore and I can cast a new one.",
		waiting: "Six scrap, four ore. The lantern is still up there, apologising.",
		thanks: "She is burning clean. Twenty miles. Go out tonight and look back at it. I never can.",
		objectives: [deliver("scrap", 6, "Bring 6 scrap to the keeper"), deliver("ore", 4, "Bring 4 ore to the keeper")],
		reward: { renown: 30, credits: 80 },
	},
	{
		id: "light-watch",
		chain: "light",
		title: "The middle watch",
		giver: { at: "light", trade: "Under-keeper" },
		ask: "The lamp is wound at dusk and at midnight and I have not slept through a night since the spring. Stand the middle watch for me once. You do not have to do anything. Somebody has to be awake when it turns.",
		waiting: "Be here from dark until it is light. That is all the watch is.",
		thanks: "I slept nine hours and dreamed about the stairs. I am told that passes.",
		objectives: [{ kind: "night", place: "village:light", label: "See a night through at the lighthouse" }],
		reward: { renown: 30, items: [["fish", 4]] },
		after: "light-burner",
	},
	{
		id: "light-log",
		chain: "light",
		title: "What passes",
		giver: { at: "light", trade: "Keeper" },
		ask: "The log wants every vessel that passes, and my eyes want a rest. Take a telescope and enter three boats for me. Any three. The board that reads the log has never once come to check, and I will not have it said I gave them a reason.",
		waiting: "Three boats through the telescope. A boat at a jetty counts. It passed once.",
		thanks: "Three, in a hand that is not mine. Somebody will wonder about that in a hundred years. Good.",
		objectives: [{ kind: "observe", target: "boat", n: 3, label: "Put the telescope on 3 boats" }],
		reward: { renown: 30, credits: 60 },
		after: "light-burner",
	},
	{
		id: "light-bell",
		chain: "light",
		title: "The bell buoy",
		giver: { at: "light", trade: "Pilot" },
		ask: "The bell buoy on the shoal parted her chain in the blow. She is wandering about ringing at nothing, and a bell in the wrong place is worse than no bell. Tow her home and I will shackle her on new chain.",
		waiting: "You will hear her before you see her. Follow the bell.",
		thanks: "Home, and quiet. She goes back on the shoal at slack water. Here is how I rig a locker, for your trouble.",
		objectives: [{ kind: "tow", prop: "bell-buoy", to: "village:light", label: "Tow the bell buoy back to the light" }],
		reward: { renown: 35, plan: "locker" },
		after: "light-watch",
	},
	{
		id: "light-station",
		chain: "light",
		title: "The far lamp",
		giver: { at: "light", trade: "Keeper" },
		ask: "From the gallery on a clear night there is one lamp further out than mine, and it is green. People who count things, I am told. They have never called here and I have never asked. You go where you like. Go and see what they count.",
		waiting: "Further out than us, and green. I have marked where I think it is. Have a word with whoever is in charge.",
		thanks: "They count fish. All that way out, to count fish. I count ships. I suppose somebody must do each.",
		reply: "From the lighthouse. We see it every night and took it for automatic. Tell the keeper we count fish, and that the green lamp is so the supply boat can find us. It has never once helped.",
		objectives: [{ kind: "speak", at: "station", trade: "Station chief", label: "Speak to the chief at the research station" }],
		reward: { renown: 40, credits: 80 },
		after: "light-bell",
		tells: ["village:station"],
		auto: true,
	},

	// ---- The research station ----
	{
		id: "station-samples",
		chain: "station",
		title: "Samples",
		giver: { at: "station", trade: "Biologist" },
		ask: "I am meant to send home a sample of everything that grows here, and I am one person with one bucket. Four kelp and four shell would be two shelves I can stop apologising for.",
		waiting: "Four kelp, four shell. Whole, please. A half is a different sample.",
		thanks: "Labelled and shelved. You are in the notebook as the collector. It is the only fame I can offer.",
		objectives: [deliver("kelp", 4, "Bring 4 kelp to the biologist"), deliver("shell", 4, "Bring 4 shell to the biologist")],
		reward: { renown: 30, credits: 70 },
	},
	{
		id: "station-count",
		chain: "station",
		title: "The count",
		giver: { at: "station", trade: "Station chief" },
		ask: "We are here to count what lives in this water and we have counted what swims past the window. You go everywhere. Enter ten more in your Field Guide and let me copy it. I will put your name on the paper, after mine.",
		waiting: "Ten new entries. Anything at all, so long as it is alive and you have seen it yourself.",
		thanks: "Ten. That is more than the station managed last year, and I will be writing it up so that this does not show.",
		objectives: [{ kind: "species", n: 10, label: "Enter 10 more animals in the Field Guide" }],
		reward: { renown: 50, credits: 120 },
		after: "station-samples",
	},
	{
		id: "station-string",
		chain: "station",
		title: "The instrument string",
		giver: { at: "station", trade: "Dive tech" },
		ask: "There is a string of instruments on the bottom under us, and it has stopped answering. Either it is broken or it is sulking. Bring it up and I will find out which. Mind the cable. It cost more than I do.",
		waiting: "Under the station, on the bottom. It is yellow. It is the only yellow thing down there.",
		thanks: "A crab was sitting in the connector. That is the whole fault. I am going to write it up as biofouling.",
		objectives: [{ kind: "fetch", prop: "sensor-string", label: "Dive for the instrument string under the station" }],
		reward: { renown: 40, items: [["scrap", 6]] },
		after: "station-samples",
	},
	{
		id: "station-wings",
		chain: "station",
		title: "Wingspan",
		giver: { at: "station", trade: "Biologist" },
		ask: "A manta is told from every other manta by the marks on its belly, and nobody has ever counted the ones here. Put your telescope on one for me. From above will do, when it comes up. I only need to be able to say that there is one.",
		waiting: "A manta ray, through the telescope. They come up where the plankton is, and the plankton comes up at dusk.",
		thanks: "Then there is one. One is a population, in the first paper. In the second paper you find the other.",
		objectives: [{ kind: "observe", target: "guide:ray", label: "Put the telescope on a manta ray" }],
		reward: { renown: 40, credits: 80 },
		after: "station-count",
	},
	{
		id: "station-bench",
		chain: "station",
		title: "Somewhere warmer to count",
		giver: { at: "station", trade: "Station chief" },
		ask: "The grant ends with the season and they will take the station away in pieces. My biologist would rather stay out here than go home and teach. If your place were a Hamlet it would have room for a bench and a bucket. She needs very little else.",
		waiting: "Tier three. She has started packing the notebooks, which is how I know she means it.",
		thanks: "She has gone ahead with nine boxes. Eight are notebooks. Look after her. She will not notice if you do not.",
		objectives: [{ kind: "tier", n: 3, label: "Bring your base to Hamlet" }],
		reward: { renown: 60, settler: "Biologist" },
		after: "station-wings",
	},

	// ---- The notice board: small jobs, taken as often as they come up ----
	{
		id: "board-fish",
		chain: "board",
		title: "Fish for the smokehouse",
		giver: { at: "board" },
		ask: "Wanted: 5 fish, fresh, for the smokehouse. Paid on the day.",
		waiting: "",
		thanks: "Taken down and paid.",
		objectives: [deliver("fish", 5, "Bring 5 fish")],
		reward: { renown: 4, credits: 30 },
		repeat: true,
	},
	{
		id: "board-wood",
		chain: "board",
		title: "Planking",
		giver: { at: "board" },
		ask: "Wanted: 6 wood for the long walk. Two boards are through and a third is thinking about it.",
		waiting: "",
		thanks: "Taken down and paid.",
		objectives: [deliver("wood", 6, "Bring 6 wood")],
		reward: { renown: 4, credits: 25 },
		repeat: true,
	},
	{
		id: "board-kelp",
		chain: "board",
		title: "Kelp for twine",
		giver: { at: "board" },
		ask: "Wanted: 5 kelp for twine. Any length.",
		waiting: "",
		thanks: "Taken down and paid.",
		objectives: [deliver("kelp", 5, "Bring 5 kelp")],
		reward: { renown: 3, credits: 20 },
		repeat: true,
	},
	{
		id: "board-scrap",
		chain: "board",
		title: "Iron for the forge",
		giver: { at: "board" },
		ask: "Wanted: 5 scrap. Rust is no objection.",
		waiting: "",
		thanks: "Taken down and paid.",
		objectives: [deliver("scrap", 5, "Bring 5 scrap")],
		reward: { renown: 4, credits: 30 },
		repeat: true,
	},
	{
		id: "board-shell",
		chain: "board",
		title: "Shell for lime",
		giver: { at: "board" },
		ask: "Wanted: 4 shell, to burn for lime. Empty ones.",
		waiting: "",
		thanks: "Taken down and paid.",
		objectives: [deliver("shell", 4, "Bring 4 shell")],
		reward: { renown: 3, credits: 20 },
		repeat: true,
	},
	{
		id: "board-stone",
		chain: "board",
		title: "Ballast",
		giver: { at: "board" },
		ask: "Wanted: 5 stone for ballast. The new skiff sits like a cork.",
		waiting: "",
		thanks: "Taken down and paid.",
		objectives: [deliver("stone", 5, "Bring 5 stone")],
		reward: { renown: 3, credits: 20 },
		repeat: true,
	},
	{
		id: "board-channel",
		chain: "board",
		title: "Clear the channel",
		giver: { at: "board" },
		ask: "The channel wants clearing. 5 pieces of rubbish out of the water, any water. Paid by the piece, near enough.",
		waiting: "",
		thanks: "Taken down and paid.",
		objectives: [{ kind: "count", what: "trash", n: 5, label: "Clear 5 pieces of rubbish" }],
		reward: { renown: 5, credits: 25 },
		repeat: true,
		auto: true,
	},
	{
		id: "board-wall",
		chain: "board",
		title: "One for the wall",
		giver: { at: "board" },
		ask: "The children keep a wall of every animal anybody has seen. It wants a new one. Enter something in your Field Guide and come and draw it.",
		waiting: "",
		thanks: "Drawn on the wall. It has too many fins. Nobody minds.",
		objectives: [{ kind: "species", n: 1, label: "Enter 1 new animal in the Field Guide" }],
		reward: { renown: 6, credits: 15 },
		repeat: true,
	},
	{
		id: "board-pearl",
		chain: "board",
		title: "A pearl for a wedding",
		giver: { at: "board" },
		ask: "Wanted: 1 pearl, for a wedding. It need not be round. Neither of them is.",
		waiting: "",
		thanks: "Taken down and paid.",
		objectives: [deliver("pearl", 1, "Bring 1 pearl")],
		reward: { renown: 6, credits: 50 },
		repeat: true,
	},
];

const BY_ID = new Map(MISSIONS.map((m) => [m.id, m]));
export const missionOf = (id: string) => BY_ID.get(id);
/** The jobs a notice board can carry, in the order they are drawn from. */
export const BOARD_JOBS = MISSIONS.filter((m) => m.chain === "board");
/** How many jobs a board shows at a time. */
export const BOARD_SHOWS = 3;
/** The jobs on a village's board on a day: three of them, the same for everybody that day, different the next. */
export const boardFor = (village: string, day: number): Mission[] => {
	let h = 2166136261;
	for (const c of `${village}:${Math.floor(day)}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
	const first = (h >>> 0) % BOARD_JOBS.length;
	const step = 1 + ((h >>> 8) % (BOARD_JOBS.length - 1));
	const out: Mission[] = [];
	for (let k = 0; out.length < BOARD_SHOWS && k < BOARD_JOBS.length; k++) {
		const job = BOARD_JOBS[(first + k * step) % BOARD_JOBS.length] as Mission;
		if (!out.includes(job)) out.push(job);
	}
	return out;
};

// ---------------------------------------------------------------------------------------------------------------
// What the game is asked and told
// ---------------------------------------------------------------------------------------------------------------

/** What stands, as the game answers it. */
export interface MissionView {
	/** How many of something are in the bag and the store. */
	has(item: ItemId): number;
	/** How many of a build, module or plan the base has. */
	built(what: string): number;
	tier(): number;
	/** The game's clock, seconds. */
	now: number;
}
/** What the game does when a mission pays, or takes what it was owed. */
export interface MissionHost {
	renown(amount: number, label: string): void;
	give(item: ItemId, n: number): void;
	/** Takes `n` of something from the bag and the store. */
	take(item: ItemId, n: number): void;
	credits(amount: number): void;
	plan(id: string): void;
	/** Somebody moves to the base: the village kind they come from, and their trade there. */
	settler(from: string, trade: string, mission: Mission): void;
	/** A place has been told of. */
	told?(place: string): void;
}

export type Status = "open" | "active" | "done";
interface Held {
	/** Progress on each objective that is counted or latched (the rest are read as they stand). */
	p: number[];
	/** The game's clock when it was taken. */
	at: number;
	/** The village it was taken in (a board job is handed in at any board; a chain mission to whoever gave it). */
	from?: string;
}
export interface MissionSave {
	active: [string, Held][];
	/** Each mission done, and how many times. */
	done: [string, number][];
	tracked: string | null;
	told: string[];
}

export interface Progress {
	label: string;
	done: number;
	of: number;
	met: boolean;
	/** Where it sends you, if anywhere: a place key. */
	place?: string;
	/** Seconds left, for one against the clock. */
	left?: number;
}
export interface ActiveMission {
	mission: Mission;
	objectives: Progress[];
	/** Every objective is met: it can be handed in (or, if it is done wherever you are, it is about to be). */
	ready: boolean;
	tracked: boolean;
}
/** The HUD's goal line: the tracked mission and the first thing in it still to do. */
export interface GoalLine {
	id: string;
	title: string;
	/** "Bring 6 kelp to the net-mender". */
	objective: string;
	/** "2 of 6", or "" when it is one thing done or not. */
	count: string;
	/** Where to go for it: a place key, to steer for. */
	place: string | null;
	ready: boolean;
}
export type NoteKind = "reach" | "species" | "observe" | "count" | "fetch" | "tow" | "night" | "speak";

/** Whether an objective is one the game counts or latches as things happen, not one read as it stands. */
const counted = (o: Objective) => o.kind !== "deliver" && o.kind !== "build" && o.kind !== "tier";
const wanted = (o: Objective) => ("n" in o && o.n !== undefined ? o.n : 1);
/** Where an objective sends you. */
const placeOf = (o: Objective, mission: Mission): string | undefined => {
	if (o.kind === "reach" || o.kind === "night") return o.place === "village:any" ? undefined : o.place;
	if (o.kind === "tow" || o.kind === "ferry") return o.to;
	if (o.kind === "speak") return `village:${o.at}`;
	if (o.kind === "fetch") return PROPS[o.prop]?.near;
	if ((o.kind === "deliver" || o.kind === "observe" || o.kind === "species" || o.kind === "count") && "trade" in mission.giver) return `village:${mission.giver.at}`;
	return undefined;
};
/** A place key matches what happened there: `village:any` is any village. */
const samePlace = (want: string, got: string) => want === got || (want === "village:any" && got.startsWith("village:"));

/** What a reward is, in a few words: "Renown 20 · 4 fish · a settler". `name` says what an item is called here. */
export const rewardText = (reward: Reward, name: (item: ItemId, n: number) => string = (item) => item): string =>
	[`Renown ${reward.renown}`, ...(reward.items ?? []).map(([item, n]) => `${n} ${name(item, n)}`), ...(reward.credits ? [`${reward.credits} credits`] : []), ...(reward.plan ? ["a plan"] : []), ...(reward.settler ? ["a settler"] : []), ...(reward.mark ? ["a place on the chart"] : [])].join(
		" · ",
	);

export const createMissions = (saved: MissionSave | undefined, host: MissionHost) => {
	const active = new Map<string, Held>((saved?.active ?? []).filter(([id]) => BY_ID.has(id)).map(([id, held]) => [id, { p: [...held.p], at: held.at, ...(held.from ? { from: held.from } : {}) }]));
	const done = new Map<string, number>((saved?.done ?? []).filter(([id]) => BY_ID.has(id)));
	const told = new Set<string>(saved?.told ?? []);
	let tracked: string | null = saved?.tracked && active.has(saved.tracked) ? saved.tracked : null;

	const statusOf = (id: string): Status => (active.has(id) ? "active" : done.has(id) && !BY_ID.get(id)?.repeat ? "done" : "open");
	/** Whether a mission can be offered: not held, not finished for good, what comes before it done, the base big enough. */
	const offered = (m: Mission, view?: Pick<MissionView, "tier">) => statusOf(m.id) === "open" && (!m.after || done.has(m.after)) && (!m.tier || !view || view.tier() >= m.tier);

	const progressOf = (m: Mission, held: Held, view: MissionView): Progress[] => {
		let open = true;
		return m.objectives.map((o, i) => {
			const of = wanted(o);
			const got = o.kind === "deliver" ? view.has(o.item) : o.kind === "build" ? view.built(o.what) : o.kind === "tier" ? view.tier() : (held.p[i] ?? 0);
			// In an ordered mission nothing counts until what comes before it is done.
			const met = open && got >= of;
			if (m.ordered && !met) open = false;
			const place = placeOf(o, m);
			const left = o.kind === "reach" && o.within !== undefined ? Math.max(0, o.within - (view.now - held.at)) : undefined;
			return { label: o.label, done: Math.min(of, Math.max(0, got)), of, met, ...(place ? { place } : {}), ...(left !== undefined ? { left } : {}) };
		});
	};
	const readyIn = (m: Mission, held: Held, view: MissionView) => progressOf(m, held, view).every((p) => p.met);

	const tell = (place: string) => {
		if (told.has(place)) return;
		told.add(place);
		host.told?.(place);
	};
	/** Pays a mission and closes it. */
	const finish = (m: Mission) => {
		const held = active.get(m.id);
		if (!held) return false;
		for (const o of m.objectives) if (o.kind === "deliver") host.take(o.item, o.n);
		active.delete(m.id);
		done.set(m.id, (done.get(m.id) ?? 0) + 1);
		if (tracked === m.id) tracked = [...active.keys()][0] ?? null;
		for (const [item, n] of m.reward.items ?? []) host.give(item, n);
		if (m.reward.credits) host.credits(m.reward.credits);
		if (m.reward.plan) host.plan(m.reward.plan);
		if (m.reward.settler) host.settler(m.chain, m.reward.settler, m);
		if (m.reward.mark) tell(m.reward.mark);
		host.renown(m.reward.renown, m.chain === "board" ? "A job done" : `Mission done: ${m.title}`);
		return true;
	};

	const api = {
		status: statusOf,
		/** How many times a mission has been done. */
		times: (id: string) => done.get(id) ?? 0,
		/** The mission somebody would give now: the first of theirs that is open. Null if they have none. */
		offerFrom(at: string, trade: string, view?: Pick<MissionView, "tier">): Mission | null {
			return MISSIONS.find((m) => "trade" in m.giver && m.giver.at === at && m.giver.trade === trade && offered(m, view)) ?? null;
		},
		/** The mission of theirs that is in hand, if any. */
		heldFrom(at: string, trade: string): Mission | null {
			return MISSIONS.find((m) => "trade" in m.giver && m.giver.at === at && m.giver.trade === trade && active.has(m.id)) ?? null;
		},
		/** What a settler at the base would ask next. */
		offerAtBase(view?: Pick<MissionView, "tier">): Mission | null {
			return MISSIONS.find((m) => m.giver.at === "base" && offered(m, view)) ?? null;
		},
		/** A village's board on a day: each job on it, and whether it is in hand. */
		board(village: string, day: number) {
			return boardFor(village, day).map((mission) => ({ mission, status: statusOf(mission.id) }));
		},
		/** Whether a chain is finished: every mission in it that does not repeat. */
		chainDone(chain: string) {
			const all = MISSIONS.filter((m) => m.chain === chain && !m.repeat);
			return all.length > 0 && all.every((m) => done.has(m.id));
		},
		/** How far along a chain is: done of how many. */
		chain(chain: string) {
			const all = MISSIONS.filter((m) => m.chain === chain && !m.repeat);
			return { done: all.filter((m) => done.has(m.id)).length, of: all.length };
		},
		/** Takes a mission on. False if it is not on offer. `from` is the village it was taken in. */
		take(id: string, now: number, from?: string) {
			const m = BY_ID.get(id);
			if (!m || !offered(m)) return false;
			active.set(id, { p: m.objectives.map(() => 0), at: now, ...(from ? { from } : {}) });
			for (const place of m.tells ?? []) tell(place);
			if (m.lends) host.plan(m.lends);
			tracked ??= id;
			return true;
		},
		/** Gives a mission up: it can be taken again. */
		drop(id: string) {
			if (!active.delete(id)) return false;
			if (tracked === id) tracked = [...active.keys()][0] ?? null;
			return true;
		},
		/** Whether a mission in hand has everything it asked for. */
		ready(id: string, view: MissionView) {
			const [m, held] = [BY_ID.get(id), active.get(id)];
			return !!m && !!held && readyIn(m, held, view);
		},
		/** Hands a mission in to whoever gave it: paid if it is ready. */
		handIn(id: string, view: MissionView) {
			const m = BY_ID.get(id);
			if (!m || !api.ready(id, view)) return false;
			return finish(m);
		},
		/**
		 * Something has happened that a mission may have been waiting for: a place reached, a new entry in the guide
		 * (`id` its habitat), a sight through the telescope, something counted, a prop brought up or towed in, a night seen
		 * through at a place, a word had with somebody (`id` is "kind:trade").
		 */
		note(kind: NoteKind, id: string, n = 1) {
			let any = false;
			for (const [mid, held] of active) {
				const m = BY_ID.get(mid) as Mission;
				let open = true;
				m.objectives.forEach((o, i) => {
					const of = wanted(o);
					const before = held.p[i] ?? 0;
					const blocked = m.ordered && !open;
					const hit =
						!blocked &&
						((o.kind === "reach" && kind === "reach" && samePlace(o.place, id)) ||
							(o.kind === "ferry" && kind === "reach" && samePlace(o.to, id)) ||
							(o.kind === "night" && kind === "night" && samePlace(o.place, id)) ||
							(o.kind === "species" && kind === "species" && (!o.habitats || o.habitats.includes(id))) ||
							(o.kind === "observe" && kind === "observe" && o.target === id) ||
							(o.kind === "count" && kind === "count" && o.what === id) ||
							(o.kind === "fetch" && kind === "fetch" && o.prop === id) ||
							(o.kind === "tow" && kind === "tow" && o.prop === id) ||
							(o.kind === "speak" && kind === "speak" && `${o.at}:${o.trade}` === id));
					if (hit && before < of) {
						held.p[i] = Math.min(of, before + n);
						any = true;
					}
					// What is read as it stands cannot be known here; it never holds up an ordered mission's later, counted steps.
					if (m.ordered && counted(o) && (held.p[i] ?? 0) < of) open = false;
				});
			}
			return any;
		},
		/**
		 * Looked at now and then: a mission that is done wherever you are is paid, and one against the clock that has
		 * run out is lost (it can be taken again). Says which.
		 */
		settle(view: MissionView) {
			const paid: Mission[] = [];
			const lost: Mission[] = [];
			for (const [id, held] of [...active]) {
				const m = BY_ID.get(id) as Mission;
				const late = m.objectives.some((o, i) => o.kind === "reach" && o.within !== undefined && (held.p[i] ?? 0) < 1 && view.now - held.at > o.within);
				if (late) {
					api.drop(id);
					lost.push(m);
				} else if (m.auto && readyIn(m, held, view) && finish(m)) paid.push(m);
			}
			return { paid, lost };
		},
		/** Every mission in hand, the tracked one first, with how far along each is. */
		active(view: MissionView): ActiveMission[] {
			return [...active]
				.map(([id, held]) => {
					const mission = BY_ID.get(id) as Mission;
					const objectives = progressOf(mission, held, view);
					return { mission, objectives, ready: objectives.every((p) => p.met), tracked: id === tracked };
				})
				.sort((a, b) => Number(b.tracked) - Number(a.tracked));
		},
		/** The mission whose next step the HUD shows, and steers for. */
		tracked: () => tracked,
		track(id: string | null) {
			if (id !== null && !active.has(id)) return false;
			tracked = id;
			return true;
		},
		/** The goal line: the tracked mission's next objective. Null with nothing in hand. */
		next(view: MissionView): GoalLine | null {
			const one = api.active(view)[0];
			if (!one) return null;
			const at = one.objectives.find((p) => !p.met);
			const giver = one.mission.giver;
			if (!at) {
				// Everything asked for is in hand: what is left is to take it back.
				const back = "trade" in giver ? `village:${giver.at}` : null;
				return { id: one.mission.id, title: one.mission.title, objective: "trade" in giver ? `Go back to the ${giver.trade.toLowerCase()}` : giver.at === "board" ? "Hand it in at a notice board" : "Done", count: "", place: back, ready: true };
			}
			const clock = at.left !== undefined ? ` · ${Math.floor(at.left / 60)}:${String(Math.floor(at.left % 60)).padStart(2, "0")}` : "";
			return { id: one.mission.id, title: one.mission.title, objective: `${at.label}${clock}`, count: at.of > 1 ? `${at.done} of ${at.of}` : "", place: at.place ?? null, ready: false };
		},
		/** Who has moved to the base, as `kind:trade`. */
		moved: () => MISSIONS.filter((m) => m.reward.settler && done.has(m.id)).map((m) => `${m.chain}:${m.reward.settler}`),
		/** Places told of, for the chart. */
		told: () => [...told],
		tell,
		/** Props that missions in hand have put in the world and that are not yet brought in. */
		props() {
			const out: { id: string; prop: Prop; mission: string; to: string | null }[] = [];
			for (const [id, held] of active) {
				const m = BY_ID.get(id) as Mission;
				m.objectives.forEach((o, i) => {
					if ((o.kind !== "fetch" && o.kind !== "tow") || (held.p[i] ?? 0) >= 1) return;
					const prop = PROPS[o.prop];
					if (prop) out.push({ id: o.prop, prop, mission: id, to: o.kind === "tow" ? o.to : null });
				});
			}
			return out;
		},
		/** Who is being carried somewhere just now: the mission, and the place they are bound for. */
		passengers() {
			const out: { mission: Mission; to: string }[] = [];
			for (const [id, held] of active) {
				const m = BY_ID.get(id) as Mission;
				m.objectives.forEach((o, i) => {
					if (o.kind === "ferry" && (held.p[i] ?? 0) < 1) out.push({ mission: m, to: o.to });
				});
			}
			return out;
		},
		/**
		 * The mission log, for the journal: what is in hand (with each step and how far along it is), then what is done,
		 * newest chains last. Each is an entry with a title, a line of where it is from, and its text.
		 */
		log(view: MissionView, name: (item: ItemId, n: number) => string = (item) => item) {
			const from = (m: Mission) => ("trade" in m.giver ? `The ${m.giver.trade.toLowerCase()} · ${CHAIN_LABEL[m.chain] ?? m.chain}` : m.giver.at === "board" ? "A notice board" : "Your settlers");
			const inHand = api.active(view).map(({ mission, objectives, ready }) => ({
				id: `mission:${mission.id}`,
				title: mission.title,
				where: `${from(mission)} · ${ready ? "Ready to hand in" : "In hand"}`,
				text: `${mission.ask}\n\n${objectives.map((p) => `${p.met ? "Done" : "To do"}: ${p.label}${p.of > 1 ? ` (${p.done} of ${p.of})` : ""}`).join("\n")}\n\nPays: ${rewardText(mission.reward, name)}`,
				state: "active" as const,
			}));
			const finished = MISSIONS.filter((m) => done.has(m.id) && !active.has(m.id)).map((mission) => ({
				id: `mission:${mission.id}`,
				title: mission.title,
				where: `${from(mission)} · Done${(done.get(mission.id) ?? 0) > 1 ? ` ${done.get(mission.id)} times` : ""}`,
				text: `${mission.ask}\n\n${mission.thanks}`,
				state: "done" as const,
			}));
			return { entries: [...inHand, ...finished], of: MISSIONS.filter((m) => !m.repeat).length, done: MISSIONS.filter((m) => !m.repeat && done.has(m.id)).length };
		},
		save: (): MissionSave => ({ active: [...active].map(([id, held]) => [id, { p: [...held.p], at: held.at, ...(held.from ? { from: held.from } : {}) }]), done: [...done], tracked, told: [...told] }),
	};
	return api;
};
export type Missions = ReturnType<typeof createMissions>;

/** What each chain is called in the log. */
export const CHAIN_LABEL: Record<string, string> = { home: "Home", fishing: "The fishing village", post: "The trading post", boatyard: "The boatyard", salt: "The salt works", pearl: "The pearl divers", light: "The lighthouse", station: "The research station", board: "Notice board" };

// ---------------------------------------------------------------------------------------------------------------
// What villagers say when there is nothing to ask
// ---------------------------------------------------------------------------------------------------------------

/** What a villager knows of the moment they are spoken to. */
export interface TalkView {
	light: "day" | "dusk" | "night";
	weather: "Clear" | "Windy" | "Storm";
	/** The base's tier, and Renown so far. */
	tier: number;
	renown: number;
	/** Missions of this village's chain done, and of how many. */
	done: number;
	of: number;
	/** Whether they have been spoken to before. */
	met: boolean;
	/** A number that is theirs and changes each time they are spoken to: which line of several. */
	turn: number;
}

const HELLO: Record<string, readonly string[]> = {
	fishing: ["You came in by the channel. Most do. Mind the piles at low water.", "A boat we do not know. Tie up where you like. The jetty is everybody's."],
	post: ["If you are buying, I am the one you want. If you are selling, I am still the one you want.", "New face. You will be from the place with the hexagons. People talk, and they talk here."],
	boatyard: ["Mind the slip. It is greased, and it does not care who you are.", "If you have come about a boat, there is a queue. It is a short queue. It is still a queue."],
	salt: ["Walk on the boards, not the pans. A footprint in a pan is there until the spring.", "You will want to squint. It is the white. We stopped noticing years ago."],
	pearl: ["Quietly, if you would. There are people under us, working.", "You will have come about pearls. Everybody does. Stay for the soup instead. The soup is better."],
	light: ["You are the first up the ladder since the supply boat. Wipe your feet. I do not know why I said that.", "A visitor. I will put it in the log. It will be the longest entry this month."],
	station: ["Please do not touch the yellow cable. Everything else you may touch.", "Are you the relief? No. Nobody is ever the relief."],
};
const BY_DAY: Record<string, readonly string[]> = {
	fishing: [
		"We set the trap on the ebb and lift it on the flood. In between we mend things.",
		"The boats go out at first light and come back when they are full or when they are tired.",
		"Salt the fish, hang the fish, turn the fish. Then you can sleep.",
		"The children swim before they walk. That is why half the walks have no rails.",
	],
	post: ["Everything here was somewhere else last month and will be somewhere else next month. I only stand in between.", "Fuel, rope, lamp oil, news. The news is free and worth it.", "I take pearls, fish, scrap and promises. I pay least for promises."],
	boatyard: ["A boat is a hole in the water that you keep the water out of. Everything else is opinion.", "Measure twice, cut once, and then find it was the other plank.", "She will be done when she is done. I say that to everyone, and it has been true every time."],
	salt: ["Sun and wind do the work. We rake, and take the credit.", "A good day here is one where nothing happens to a great deal of water.", "The first crust is the fine. We keep that. What we sell is what is under it."],
	pearl: ["Forty breaths a day, each one a little longer than is sensible.", "You open a hundred to find one, and the one is never the one you wanted.", "The bed is leased from nobody. We look after it as if somebody were watching."],
	light: ["The lamp wants winding at dusk and again at midnight. I do not mind the stairs.", "I keep a log. Nobody reads it. I keep it anyway.", "From the gallery you can see every lamp for twenty miles. There are more than there were, since you came."],
	station: ["We measure the water every hour. It is slightly different every hour. That is the finding so far.", "The grant says three years. The sea has not been told.", "If it swims past the window it goes in the book. The book is mostly the same six fish."],
};
const AT_DUSK: readonly string[] = ["We sit out when the light goes. Nobody decided it. It is only what happens.", "The boards are warm until the sun is down. Sit, if you like.", "This is the hour for saying what went wrong today. It does not take long."];
const AT_NIGHT: readonly string[] = ["You are up late, or I am. Mind the edge. The dark takes a step off every walk.", "The lamps are lit. If you are going on, go before the moon is down."];
const IN_WIND: readonly string[] = ["Wind is getting up. The boats came in early, and that is all the forecast we have.", "It will blow before it rains. Tie your boat as if you did not trust her."];
const IN_STORM: readonly string[] = ["Get under a roof. We talk when it has finished.", "Not now. Everything that can be lashed is lashed, and I am counting the things that cannot."];
const GROWN: readonly string[] = ["They say your place has a second tier now. Somebody here saw it from the water and has not stopped describing it.", "Your lamps show from here at night now. We used to be the only ones."];
const KNOWN: readonly string[] = ["People know your boat when it comes round the point now. They put the kettle on. I am only telling you what I have seen.", "You have been useful up and down this water. It gets about."];
const SETTLED: Record<string, readonly string[]> = {
	fishing: ["The nets are whole, the skiff is home and the tally is paid. I cannot think of a thing to ask you for, and I have tried."],
	post: ["The scales are true and the pump is full. I have run out of complaints, and it is bad for trade."],
	boatyard: ["She is launched and she steers. There is another keel on the slip already. There is always another keel."],
	salt: ["The pans hold and the brine runs clean. Whatever rakes the far pan is still raking it."],
	pearl: ["The string is forty and the light is lit. We dive at dusk again."],
	light: ["She burns clean and the bell is back on the shoal. I have nothing to put in the log but weather."],
	station: ["The count is in and the paper is written. Your name is on it. It is spelled nearly right."],
};

/** What a villager of a kind of village says when spoken to and they have nothing to ask: by the hour, the weather, how far you have come, and what is done here. */
export const smallTalk = (kind: string, view: TalkView): string => {
	const pick = (list: readonly string[]) => list[((view.turn % list.length) + list.length) % list.length] as string;
	if (view.weather === "Storm") return pick(IN_STORM);
	if (!view.met) return pick(HELLO[kind] ?? HELLO.fishing!);
	if (view.light === "night") return pick(AT_NIGHT);
	// One line in three is about you, once there is something to say about you; else it is about here.
	const about = [...(view.of > 0 && view.done >= view.of ? (SETTLED[kind] ?? []) : []), ...(view.tier >= 2 ? GROWN : []), ...(view.renown >= 150 ? KNOWN : [])];
	if (about.length && view.turn % 3 === 2) return pick(about);
	if (view.weather === "Windy" && view.turn % 2 === 1) return pick(IN_WIND);
	if (view.light === "dusk") return pick(AT_DUSK);
	return pick(BY_DAY[kind] ?? BY_DAY.fishing!);
};
