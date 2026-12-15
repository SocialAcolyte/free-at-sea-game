/**
 * What every part of the interface shares: the page's elements, the game in play, and what the player has chosen
 * and set, remembered between visits.
 */
import { createAudio } from "../game/audio";
import type { Game } from "../game/game";
import { touchMode } from "./input";
import { createKeys } from "./keys";

const PREFS_KEY = "free-at-sea:prefs:1";

export const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector) as T;
export const $$ = <T extends HTMLElement>(selector: string, within: ParentNode = document) => [...within.querySelectorAll<T>(selector)];
export const canvas = $<HTMLCanvasElement>("canvas[data-tessellate]");
export const body = document.body;

export interface Prefs {
	map?: string;
	place?: string;
	mode?: string;
	/** Creative: everything free and nothing to fear, whatever the difficulty marked. */
	creative?: boolean;
	name?: string;
	/** The name other players on the network see over this one. */
	player?: string;
	/** Who this player looks like: a look's id (skins.ts). */
	skin?: string;
	muted?: boolean;
	/** The first steps have been seen. */
	walked?: boolean;
	/** Whether the practice lake has been opened: until it has (and with no world saved), it is the first thing offered. */
	practised?: boolean;
	/** Loudness, 0 to 1: once the one level for everything, now only what the three below start from. */
	volume?: number;
	/** How loud the music, the effects and the ambience each are, 0 to 1. */
	levels?: { music?: number; effects?: number; ambience?: number };
	/** How far the view turns for a drag on foot, against the game's own: 1 is as built. */
	look?: number;
	invert?: boolean;
	/** Whether a click on the scene gives the view the mouse, behind the eyes: unset is yes. */
	capture?: boolean;
	/** Whether a blow, a bite or a bump is felt in the hand (a phone's buzz, a pad's rumble): unset is yes. */
	haptics?: boolean;
	/** Soft draws fewer pixels. */
	quality?: "sharp" | "soft";
	/** Unset follows the system's setting. */
	motion?: "full" | "reduced";
	/** Sounds that have nothing to show for themselves are said on the news line. */
	captions?: boolean;
	/** The key hints and the goal's words drawn on the play screen (F1): unset shows them for a first game's first half minute. */
	hints?: boolean;
	/** 30 draws thirty frames a second and no more: cooler, and easier on a battery. Unset draws as many as the screen shows. */
	frames?: 30;
}

export const prefs: Prefs = (() => {
	try {
		return JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Prefs;
	} catch {
		return {};
	}
})();
export const remember = () => {
	try {
		localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
	} catch {}
};
export const forget = () => {
	try {
		localStorage.removeItem(PREFS_KEY);
	} catch {}
};

export const audio = createAudio();
audio.setMuted(prefs.muted ?? false);
for (const which of ["music", "effects", "ambience"] as const) audio.setLevel(which, prefs.levels?.[which] ?? prefs.volume ?? 1);

/** The game in play and the few things the page's parts ask of each other. */
export const app = {
	game: null as Game | null,
	/** Goes to another base: set once the scene is up. */
	goTo: null as ((n: number) => void) | null,
	/** Opens or shuts the bag's list: set once it is built. */
	bagToggle: null as (() => void) | null,
	/** The game stands still while a sheet is over it. */
	paused: false,
	/** The report a player can copy and send (build, browser, errors, the game's account of itself): set once the page is up. */
	report: null as (() => string) | null,
	/** The picture as drawn, taken in the next frame (bugs.ts): set once the scene is up; null before. */
	grab: null as (() => Promise<Blob | null>) | null,
	/** `n` pictures of `n` frames running, one a frame, for what goes wrong between frames (bugs.ts). */
	burst: null as ((n: number) => Promise<(Blob | null)[]>) | null,
	/** The view in use and the setting of it, as its buttons do: from the eyes, from above, or below (bugs.ts). */
	view: null as { now: () => "eyes" | "above" | "below"; set: (to: "eyes" | "above" | "below") => boolean } | null,
	/** Draws a frame now: for when nothing else would. */
	redraw: (() => {}) as () => void,
	/** Gives the view the mouse again, where it may have it: set once the scene is up. */
	holdMouse: (() => {}) as () => void,
	/** Gives the mouse back, if the view has it: set once the scene is up. */
	dropMouse: (() => {}) as () => void,
};

/** Whether the things on the page should keep still: the player's own setting, or the system's. */
export const calm = () => (prefs.motion ? prefs.motion === "reduced" : matchMedia("(prefers-reduced-motion: reduce)").matches);
export const applyMotion = () => body.toggleAttribute("data-calm", calm());
applyMotion();
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", applyMotion);

/** A finger rather than a mouse and keys, just now (input.ts). */
export const touch = touchMode;

export const signed = (v: number, fmt: (n: number) => string) => `${v > 0 ? "+" : "−"}${fmt(Math.abs(v))}`;

/** Text that is safe inside markup and inside an attribute. */
export const esc = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

/** Replays an element's entry animation. */
export const again = (el: HTMLElement, attr = "data-on") => {
	el.removeAttribute(attr);
	void el.offsetWidth;
	el.setAttribute(attr, "");
};

/** The keys as this player has them (keys.ts), named as their own keyboard prints them where the browser can say. */
export const keys = createKeys(
	(() => {
		try {
			return localStorage;
		} catch {
			return null;
		}
	})(),
);
void (navigator as Navigator & { keyboard?: { getLayoutMap(): Promise<Iterable<[string, string]>> } }).keyboard
	?.getLayoutMap()
	.then((map) => keys.layout(map))
	.catch(() => {});
