/**
 * The first few minutes, taught by doing: one line at a time, each waiting for the player to do the thing it says.
 * They can be skipped, and they never stop play.
 */
import { $, app, audio, prefs, remember, touch } from "./app";
import { techOf } from "./fake";
import { phone } from "./phone";

interface Step {
	/** What the player does to move on. */
	wait: string;
	text: string;
	/** The same, said for a finger. */
	touch?: string;
	/** The same on a phone: a few words, all its small line has room for. */
	phone?: string;
	/** Moves on by itself after this many seconds: for a thing the game cannot see being done. */
	after?: number;
}

/** The first minutes: over the rail, the first finds, the first thing made, the tug, and the first part built. After that the line under the readouts leads. */
const STEPS: readonly Step[] = [
	{ wait: "aim", text: "You are alone on a raft at sea. Gather what the water gives, make tools at the workbench, and build out from the raft.", after: 10, phone: "Gather, make tools, build out" },
	{ wait: "look", text: "Drag to look around.", touch: "Drag to look around.", phone: "Drag to look around" },
	{ wait: "walk", text: "W A S D to walk. Shift runs.", touch: "Push the stick to walk.", phone: "Push the stick to walk" },
	{ wait: "swim", text: "Into the sea: run at the rail, or press J.", touch: "Tap Vault the rail.", phone: "Tap Vault to jump in" },
	{ wait: "take", text: "Look at driftwood or scrap in the water. F takes it.", touch: "Look at driftwood or scrap in the water and tap Take.", phone: "Look at driftwood, tap Take" },
	{ wait: "climb", text: "Swim to the ladder. E climbs it.", touch: "Swim to the ladder and tap Climb.", phone: "Swim to the ladder, tap Climb" },
	{ wait: "learn", text: "At the workbench, K makes the first thing you can.", touch: "At the workbench, Menu, Tech: learn the first thing.", phone: "Menu, Tech: learn something" },
	{ wait: "board", text: "E calls your boat. E again boards it.", touch: "Tap Call, then Board.", phone: "Tap Call, then Board" },
	{ wait: "drive", text: "W drives. A D steer. Shift is full speed.", touch: "Push the stick to drive.", after: 10, phone: "Push the stick to drive" },
	{ wait: "kit", text: "Pick a part with 1 to 9 and click to place it. Build to reach further: deeper, and out to other seas.", touch: "Tap Build, pick a part and tap to place it.", after: 14, phone: "Tap Build, then tap to place" },
	{ wait: "end", text: "The line under your readouts is the chapter you are in, its goal and the next step: click it for why. ? lists every key.", touch: "The flag under your readouts is the chapter you are in: tap it for its goal and why. Menu, Help lists the rest.", after: 12, phone: "Tap the flag for the goal" },
];

/** The practice lake: each thing there is to do, done once, building out from the starter raft among them; the goal line asks for more with the kit. Nothing here can go wrong, and nothing costs anything. */
const GYM: readonly Step[] = [
	{ wait: "look", text: "The lake: safe water, and everything is free. Drag to look around.", phone: "The lake: drag to look around" },
	{ wait: "walk", text: "W A S D to walk. Shift runs.", touch: "Push the stick to walk.", phone: "Push the stick to walk" },
	{ wait: "swim", text: "Into the water: run at the rail, or press J.", touch: "Tap Vault the rail.", phone: "Tap Vault to jump in" },
	{ wait: "climb", text: "Swim to the ladder. E climbs it.", touch: "Swim to the ladder and tap Climb.", phone: "Swim to the ladder, tap Climb" },
	{ wait: "kit", text: "Pick a part with 1 to 9 and click to place it. Shift click takes it away.", touch: "Tap Build, pick a part and tap to place it.", phone: "Tap Build, then tap to place" },
	{ wait: "out", text: "The raft's open side has no rail. With a deck in hand, look out over it and click: the raft grows. Hold the button and look along to lay a row.", touch: "With a deck in hand, tap the water past the raft's open side: the raft grows.", phone: "Tap the water past the open side" },
	{ wait: "board", text: "E calls your boat. E again boards it.", touch: "Tap Call the tug, then Board.", phone: "Tap Call, then Board" },
	{ wait: "buoys", text: "W drives, A D steer. Pass three of the buoys.", touch: "Push the stick to drive. Pass three of the buoys.", phone: "Drive past three buoys" },
	{ wait: "end", text: "The channel in the east shore runs out to the sea. Menu, New World begins for real.", after: 16, phone: "Menu, New World when ready" },
];

const el = $("[data-tour]");
const text = $("[data-tour-text]");
const count = $("[data-tour-count]");
let steps: readonly Step[] = STEPS;
let at = -1;
/** Asked for, and waiting for the cards to be put away: nothing is said under one. */
let pending = false;
/** What has been done since the steps were asked for: a thing done before its step is reached is not asked for again. */
const done = new Set<string>();
let asked = 0;
/** Seconds the step that is up has been read: its `after` is counted only while it can be seen. */
let read = 0;

/** A card is up, or a chapter's (purpose.ts): the tour's line is hidden under it. */
const covered = () => "card" in document.body.dataset || "chapterCard" in document.body.dataset;

const show = () => {
	// What was done on the way here is not asked for.
	while (steps[at] && done.has(steps[at]?.wait ?? "")) at++;
	if (at >= steps.length) return stop();
	const step = steps[at];
	el.hidden = !step;
	read = 0;
	if (!step) return;
	text.textContent = (phone() && step.phone) || (touch() && step.touch) || step.text;
	count.textContent = `${at + 1} of ${steps.length}`;
	el.style.animation = "none";
	void el.offsetWidth;
	el.style.animation = "";
};

const stop = () => {
	// Practice teaches nothing off: the steps of a real world are still to come.
	if (steps !== GYM) prefs.walked = true;
	at = -1;
	pending = false;
	remember();
	show();
};

$("[data-tour-skip]").addEventListener("click", stop);

/** Things the game does not announce are watched for: being in the water, back on a deck, a first thing learned, aboard the tug. */
const learned = () => techOf(app.game)?.nodes.filter((node) => node.state === "owned").length ?? 0;
let owned = 0;
/** Parts standing when practice began: one more is a part placed. */
let built = 0;
const TICK = 0.3;
setInterval(() => {
	if (!pending && at < 0) return;
	const game = app.game;
	if (game?.swimming()) tour.did("swim");
	else if (done.has("swim") && game && !game.ashore() && !game.aboard()) tour.did("climb");
	if (learned() > owned) tour.did("learn");
	if (game?.aboard()) tour.did("board");
	if (game) {
		const gym = game.gym();
		if (gym.parts > built) tour.did("kit");
		if (steps === GYM && gym.out > 0) tour.did("out");
		if (steps === GYM && gym.buoys >= 3) tour.did("buoys");
	}
	if (covered() || app.paused) return;
	if (pending) {
		// A new town's first card comes a moment in: the first line waits for it.
		if (performance.now() - asked < 3000) return;
		pending = false;
		at = 0;
		return show();
	}
	const step = steps[at];
	if (!step?.after) return;
	read += TICK;
	if (read < step.after) return;
	at++;
	show();
}, TICK * 1000);

export const tour = {
	/** Starts the steps; `fresh` only if they have not been through before. The first is said once no card is up. */
	start(fresh = false) {
		const gym = app.game?.gym().on ?? false;
		if (fresh && !gym && prefs.walked) return;
		steps = gym ? GYM : STEPS;
		built = app.game?.gym().parts ?? 0;
		at = -1;
		done.clear();
		owned = learned();
		pending = true;
		asked = fresh ? performance.now() : 0;
		show();
	},
	stop() {
		if (at >= 0 || pending) stop();
	},
	/** The view changed hands: the other one's steps do not apply. */
	leave() {
		at = -1;
		pending = false;
		show();
	},
	did(what: string) {
		if (at < 0 && !pending) return;
		if (steps[at]?.wait !== what) {
			// Done before its step: counted, and that step is passed over when it is reached.
			if (steps.findIndex((step) => step.wait === what) > at) done.add(what);
			return;
		}
		done.add(what);
		at++;
		audio.choose();
		show();
	},
	get running() {
		return at >= 0 || pending;
	},
};
