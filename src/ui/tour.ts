/**
 * The first few minutes, taught by doing: one line at a time, each waiting for the player to do the thing it says.
 * A Mayor's steps are the town's; a Colonist's are their own two feet. Either can be skipped, and neither stops play.
 */
import { $, app, audio, prefs, remember, touch } from "./app";
import { techOf } from "./fake";

interface Step {
	/** What the player does to move on. */
	wait: string;
	text: string;
	/** The same, said for a finger. */
	touch?: string;
	/** Moves on by itself after this many seconds: for a thing the game cannot see being done. */
	after?: number;
}

const MAYOR: readonly Step[] = [
	{ wait: "look", text: "Drag to turn the view. Scroll to zoom.", touch: "Drag to turn the view. Pinch to zoom." },
	{ wait: "fish", text: "Tap open water beside the quay to cast a net." },
	{ wait: "shop", text: "Open the Supplier and pick Flotation." },
	{ wait: "order", text: "Tap a marked berth. The yard builds the platform." },
	{ wait: "moor", text: "A tug tows it in. Wait for it to moor." },
	{ wait: "build", text: "Supplier, Homes: pick House and tap the bare deck." },
	{ wait: "talk", text: "Tap the house to ask how they are." },
	{ wait: "collect", text: "Order another deck and build Fish. When its flag goes up, tap the pen." },
	{ wait: "hall", text: "Open Town Hall. Tax is the town's income." },
	{ wait: "place", text: "With a build in hand, point at a deck. The lines by the pointer say how it would do there.", touch: "With a build in hand, tap a deck. A bad spot says why.", after: 14 },
	{ wait: "end", text: "The line under the readouts is this chapter's goal. Menu, Help lists the rest.", after: 12 },
];

/** Survival's first minutes: over the rail, the first finds, the first thing made. After that the story's own cards lead. */
const COLONIST: readonly Step[] = [
	{ wait: "aim", text: "You are alone on a quay at sea. Gather what the water gives, make tools at the workbench, build a town of floating decks, and be found.", after: 10 },
	{ wait: "look", text: "Drag to look around.", touch: "Drag to look around." },
	{ wait: "walk", text: "W A S D to walk. Shift runs.", touch: "Push the stick to walk." },
	{ wait: "swim", text: "Into the sea: run at the rail, or press J.", touch: "Tap Vault the rail." },
	{ wait: "take", text: "Look at driftwood or scrap in the water. F takes it.", touch: "Look at driftwood or scrap in the water and tap Take." },
	{ wait: "climb", text: "Swim to the ladder. E climbs it.", touch: "Swim to the ladder and tap Climb." },
	{ wait: "learn", text: "At the workbench, K makes the first thing you can.", touch: "At the workbench, Menu, Tech: learn the first thing." },
	{ wait: "board", text: "E calls your tug. E again boards it.", touch: "Tap Call the tug, then Board." },
	{ wait: "drive", text: "W drives. A D steer. Shift is full speed.", touch: "Push the stick to drive.", after: 10 },
	{ wait: "end", text: "The line under your readouts is what to do next. ? lists every key.", touch: "The line under your readouts is what to do next. Menu, Help lists the rest.", after: 10 },
];

/** The practice lake: each thing there is to do, done once. Nothing here can go wrong, and nothing costs anything. */
const GYM: readonly Step[] = [
	{ wait: "look", text: "The lake: safe water, and everything is free. Drag to look around." },
	{ wait: "walk", text: "W A S D to walk. Shift runs.", touch: "Push the stick to walk." },
	{ wait: "swim", text: "Into the water: run at the rail, or press J.", touch: "Tap Vault the rail." },
	{ wait: "climb", text: "Swim to the ladder. E climbs it.", touch: "Swim to the ladder and tap Climb." },
	{ wait: "kit", text: "Pick a part with 1 to 9 and click to place it. Shift click takes it away.", touch: "Tap Build, pick a part and tap to place it." },
	{ wait: "board", text: "E calls your boat. E again boards it.", touch: "Tap Call the tug, then Board." },
	{ wait: "buoys", text: "W drives, A D steer. Pass three of the buoys.", touch: "Push the stick to drive. Pass three of the buoys." },
	{ wait: "rooms", text: "A deck carries rooms under it. On a deck, choose Lower Deck, and take the hatch down.", touch: "On a deck, tap Lower Deck, and take the hatch down." },
	{ wait: "end", text: "The channel in the east shore runs out to the sea. Menu, New World begins for real.", after: 16 },
];

/** A Mayor who goes on foot gets the short of it. */
const AFOOT: readonly Step[] = [
	{ wait: "look", text: "Drag to look around." },
	{ wait: "walk", text: "W A S D to walk. Shift runs.", touch: "Push the stick to walk." },
	{ wait: "act", text: "The list at the lower left is what the keys do here. Press one.", touch: "The list over the stick is what can be done here. Tap one." },
	{ wait: "end", text: "? lists every key.", touch: "Menu, Help lists every control.", after: 8 },
];

const el = $("[data-tour]");
const text = $("[data-tour-text]");
const count = $("[data-tour-count]");
let steps: readonly Step[] = MAYOR;
let at = -1;
/** Asked for, and waiting for the cards to be put away: nothing is said under one. */
let pending = false;
/** What has been done since the steps were asked for: a thing done before its step is reached is not asked for again. */
const done = new Set<string>();
let asked = 0;
/** Seconds the step that is up has been read: its `after` is counted only while it can be seen. */
let read = 0;

/** A card is up, or the Colonist's opening is still being told: the tour's line is hidden under it. */
const covered = () => "card" in document.body.dataset || app.game?.opened() === false;

const show = () => {
	// What was done on the way here is not asked for.
	while (steps[at] && done.has(steps[at]?.wait ?? "")) at++;
	if (at >= steps.length) return stop();
	const step = steps[at];
	el.hidden = !step;
	read = 0;
	if (!step) return;
	text.textContent = (touch() && step.touch) || step.text;
	count.textContent = `${at + 1} of ${steps.length}`;
	el.style.animation = "none";
	void el.offsetWidth;
	el.style.animation = "";
};

const stop = () => {
	// Practice teaches nothing off: the steps of a real world are still to come.
	if (steps === MAYOR) prefs.toured = true;
	else if (steps !== GYM) prefs.walked = true;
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
	if (steps === GYM && game) {
		const gym = game.gym();
		if (gym.parts > built) tour.did("kit");
		if (gym.buoys >= 3) tour.did("buoys");
		if (gym.rooms > 0) tour.did("rooms");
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
	/** Starts the steps for whoever is playing; `fresh` only if they have not been through them. The first is said once no card is up. */
	start(fresh = false) {
		const colonist = app.game?.colonist ?? false;
		const gym = app.game?.gym().on ?? false;
		if (fresh && !gym && (colonist ? prefs.walked : prefs.toured)) return;
		steps = gym ? GYM : !colonist ? MAYOR : app.game?.survival ? COLONIST : AFOOT;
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
