/**
 * The Controls sheet: the keys for where the player is now (on foot, in the water, at the helm, building, or above the
 * town), a group at a time, the one that applies open first. Each key is a word: press it, then the key to use
 * instead. Reset at the foot puts every key back. The table itself is `keys.ts`.
 */
import { $, app, audio, esc, keys } from "./app";
import { bindable, linesFor, type Where, whereNow, WHERES } from "./keys";
import { controlsFor, onSheet, sheetOpen } from "./sheets";

const TOUCH: [string, string][] = [
	["Stick", "Walk, and run at its edge; on the tug, the wheel and throttle"],
	["Drag", "Look; two fingers zoom"],
	["Tap", "Do what a click does: take, build what is in hand"],
	["The big button", "What can be done here; the small ones beside it, Jump, Up and Down"],
	["A part in hand", "Place, Remove and Turn by the thumb; the dots for the rest"],
];
const BASE = ["Each bunk sleeps two: settlers come when a bunk is free", "The next tier counts cells of deck, machines, residents and what the base makes", "Each anchor holds 40 cells of what you've built: a base with too few drifts"];
const SELF = ["The hand takes what you look at: the mark turns over it and the list names it", "Half of what is carried is lost with a life; the store is safe", "A lit torch keeps the island's night off; it burns out", "Sleep in the bunk brings the morning"];

const groups = $("[data-help-view]");
const list = $("[data-help-keys]");
const acts = $("[data-help-acts]");
/** The group that is out, and the key that is waiting to be given a new place. */
let shown: Where = "foot";
let waiting: string | null = null;

const paint = () => {
	const page = controlsFor();
	const row = (key: string, does: string) => `<div><dt>${key}</dt><dd>${esc(does)}</dd></div>`;
	$("[data-help-notes]").innerHTML = [...SELF, ...BASE].map((line) => `<span>${line}</span>`).join("");
	// A finger has no keys to change: what it does, in a few lines.
	if (page.touch) {
		groups.replaceChildren();
		acts.hidden = true;
		list.innerHTML = TOUCH.map(([key, does]) => row(esc(key), does)).join("");
		return;
	}
	const offered = WHERES;
	const kept = document.activeElement instanceof HTMLElement ? document.activeElement.dataset : null;
	groups.innerHTML = offered.map(({ id, label }) => `<button type="button" role="tab" data-help-group="${id}" aria-selected="${id === shown}">${label}</button>`).join("");
	const lines = linesFor(shown);
	// The lists this game does not have are left out.
	const has = (id: string) => (id === "map" ? page.chart : id === "tech" ? page.tech : id === "journal" ? page.journal : true);
	list.innerHTML = [
		...lines.keys.filter(({ id }) => has(id)).map(({ id, does }) => {
			const says = does;
			const name = waiting === id ? "Press a key" : esc(keys.name(id));
			return row(`<button type="button" data-rebind="${id}" ${waiting === id ? "data-waiting" : ""} aria-label="${esc(says)}: ${name}">${name}</button>`, says);
		}),
		...lines.fixed.map(({ keys: key, does }) => row(esc(key), does)),
	].join("");
	acts.hidden = false;
	$("[data-keys-reset]").toggleAttribute("data-dim", !keys.changed());
	if (kept?.rebind) list.querySelector<HTMLElement>(`[data-rebind="${kept.rebind}"]`)?.focus();
	else if (kept?.helpGroup) groups.querySelector<HTMLElement>(`[data-help-group="${kept.helpGroup}"]`)?.focus();
};

groups.addEventListener("click", (event) => {
	const to = (event.target as Element).closest<HTMLElement>("[data-help-group]")?.dataset.helpGroup as Where | undefined;
	if (!to) return;
	shown = to;
	waiting = null;
	audio.ui();
	paint();
});
list.addEventListener("click", (event) => {
	const id = (event.target as Element).closest<HTMLElement>("[data-rebind]")?.dataset.rebind;
	if (!id) return;
	waiting = waiting === id ? null : id;
	audio.ui();
	paint();
});
$("[data-keys-reset]").addEventListener("click", () => {
	waiting = null;
	keys.reset();
	audio.ui();
	paint();
});
// The key pressed while one is waiting is its new place, and does nothing else. Escape leaves it as it was.
addEventListener(
	"keydown",
	(event) => {
		if (waiting === null || sheetOpen() !== "help") return;
		event.preventDefault();
		event.stopImmediatePropagation();
		const id = waiting;
		if (event.key !== "Escape" && !bindable(event.code)) return;
		waiting = null;
		if (event.key !== "Escape") {
			keys.learn(event.code, event.key);
			keys.set(id, event.code);
			audio.choose();
		}
		paint();
		list.querySelector<HTMLElement>(`[data-rebind="${id}"]`)?.focus();
	},
	true,
);
keys.watch(() => {
	if (sheetOpen() === "help") paint();
});

onSheet("help", (open) => {
	waiting = null;
	if (!open) return;
	shown = whereNow(app.game);
	paint();
});
