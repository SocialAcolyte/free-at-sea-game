/**
 * Whether the game is played by a finger just now, or by keys and a mouse. A phone or a tablet with nothing else to
 * point with is played by touch from the start and stays so, as is any page with `?touch` in its address. A screen
 * that can be touched and has a mouse or a trackpad as well (a laptop with a touch screen, a tablet with a keyboard
 * case) goes by what was used last: a finger on the glass brings the sticks and the buttons up, a key or the mouse
 * puts them away and the keys' names come back. Anything else is played by keys until it is touched.
 *
 * The page is told on its root as `data-input="touch"` or `"keys"`, for whatever is drawn differently for a finger.
 */
import { wantsTouch } from "./touch";

const query = (media: string) => typeof matchMedia === "function" && matchMedia(media).matches;

/** Keys that say nothing about how the game is being played: a modifier pressed with a tap, the system's own keys. */
const BYSTANDERS = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "Tab", "Escape", "Unidentified", "AudioVolumeUp", "AudioVolumeDown", "AudioVolumeMute"]);

let on = false;
let started = false;
const watchers = new Set<(touch: boolean) => void>();

const set = (next: boolean) => {
	if (next === on && started) return;
	on = next;
	document.documentElement.dataset.input = on ? "touch" : "keys";
	for (const watch of watchers) watch(on);
};

/** Whether the game is played by touch now. */
export const touchMode = () => {
	if (!started) startInput();
	return on;
};

/** Called whenever that changes. */
export const watchInput = (watch: (touch: boolean) => void) => {
	watchers.add(watch);
	return () => watchers.delete(watch);
};

/** Begins listening for which is used. Called once, by the first to ask. */
export const startInput = () => {
	if (started || typeof window === "undefined") return;
	const forced = new URLSearchParams(location.search).has("touch");
	/** A mouse, a trackpad or a pen that hovers is there besides: the keys can take over from the finger, and back. */
	const either = () => !forced && query("(any-pointer: fine)");
	set(wantsTouch(location.search, query("(any-pointer: coarse)")));
	started = true;
	addEventListener(
		"pointerdown",
		(event) => {
			if (event.pointerType === "touch") set(true);
			else if (event.pointerType === "mouse" && either()) set(false);
		},
		{ capture: true, passive: true },
	);
	addEventListener(
		"keydown",
		(event) => {
			if (either() && !BYSTANDERS.has(event.key)) set(false);
		},
		{ capture: true, passive: true },
	);
};
