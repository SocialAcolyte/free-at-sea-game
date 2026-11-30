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
	{ wait: "learn", text: "Swim to the ladder and E climbs it. At the workbench K makes the first thing you can.", touch: "Climb the ladder. At the workbench, Menu, Tech: learn the first thing." },
	{ wait: "board", text: "E calls your tug, and E again boards it. W drives, A D steer, Shift is full speed.", touch: "Tap Call the tug, then Board. Push the stick to drive." },
	{ wait: "end", text: "The line under your readouts is what to do next. ? lists every key.", touch: "The line under your readouts is what to do next. Menu, Help lists the rest.", after: 10 },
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
let timer = 0;

const show = () => {
	const step = steps[at];
	el.hidden = !step;
	clearTimeout(timer);
	if (!step) return;
	text.textContent = (touch() && step.touch) || step.text;
	count.textContent = `${at + 1} of ${steps.length}`;
	el.style.animation = "none";
	void el.offsetWidth;
	el.style.animation = "";
	if (step.after)
		timer = window.setTimeout(() => {
			at++;
			if (at >= steps.length) stop();
			else show();
		}, step.after * 1000);
};

const stop = () => {
	if (steps === MAYOR) prefs.toured = true;
	else prefs.walked = true;
	at = -1;
	remember();
	show();
};

$("[data-tour-skip]").addEventListener("click", stop);

/** Things the game does not announce are watched for while their step is up: being in the water, and a first thing learned. */
const learned = () => techOf(app.game)?.nodes.filter((node) => node.state === "owned").length ?? 0;
let owned = 0;
setInterval(() => {
	const wait = steps[at]?.wait;
	if (wait === "swim" && app.game?.swimming()) tour.did("swim");
	if (wait === "learn" && learned() > owned) tour.did("learn");
	if (wait === "board" && app.game?.aboard()) tour.did("board");
}, 600);

export const tour = {
	/** Starts the steps for whoever is playing; `fresh` only if they have not been through them. */
	start(fresh = false) {
		const colonist = app.game?.colonist ?? false;
		if (fresh && (colonist ? prefs.walked : prefs.toured)) return;
		steps = !colonist ? MAYOR : app.game?.survival ? COLONIST : AFOOT;
		at = 0;
		owned = learned();
		show();
	},
	stop() {
		if (at >= 0) stop();
	},
	/** The view changed hands: the other one's steps do not apply. */
	leave() {
		at = -1;
		show();
	},
	did(what: string) {
		if (steps[at]?.wait !== what) return;
		at++;
		audio.choose();
		if (at >= steps.length) stop();
		else show();
	},
	get running() {
		return at >= 0;
	},
};
