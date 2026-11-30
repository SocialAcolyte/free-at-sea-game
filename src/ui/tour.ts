/**
 * The first few minutes, taught by doing: one line at a time, each waiting for the player to do the thing it says.
 * A Mayor's steps are the town's; a Colonist's are their own two feet. Either can be skipped, and neither stops play.
 */
import { $, app, audio, prefs, remember, touch } from "./app";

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

const COLONIST: readonly Step[] = [
	{ wait: "look", text: "Drag to look around." },
	{ wait: "walk", text: "W A S D to walk.", touch: "Push the stick to walk." },
	{ wait: "act", text: "The list at the lower right is what the keys do here. Press one.", touch: "The list at the lower right is what can be done here. Tap one." },
	{ wait: "bag", text: "B opens the bag.", touch: "Tap Bag." },
	{ wait: "end", text: "Press ? for every control.", touch: "Menu, Help lists every control.", after: 10 },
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

export const tour = {
	/** Starts the steps for whoever is playing; `fresh` only if they have not been through them. */
	start(fresh = false) {
		const colonist = app.game?.colonist ?? false;
		if (fresh && (colonist ? prefs.walked : prefs.toured)) return;
		steps = colonist ? COLONIST : MAYOR;
		at = 0;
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
