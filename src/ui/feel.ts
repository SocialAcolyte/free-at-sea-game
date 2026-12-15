/**
 * What is felt as well as seen and heard: a blow, a bite, a hull's bump, a plunge, a part set down, a refusal. On a
 * phone it is the buzz in the hand; with a game pad, its rumble; and for a bite the edge of the view reddens for a
 * moment. The player can turn the buzz and the rumble off in the settings.
 */
import "./feel.css";
import { body, prefs } from "./app";
import { type FeelKind, HAPTICS, hapticFor } from "./haptics";

export { type FeelKind, HAPTICS, hapticFor };

interface Rumbler {
	vibrationActuator?: { playEffect?: (type: string, params: { startDelay: number; duration: number; weakMagnitude: number; strongMagnitude: number }) => Promise<unknown> } | null;
}

/** For tests: every knock given, in order, whether or not there was anything to feel it with. */
const given: FeelKind[] = [];
export const feltSoFar = () => [...given];

/**
 * What is done, seen done (interaction frames): the mark the hand reaches for swells and settles as a thing is taken,
 * set down, boarded or struck, a part set down pops its place in the bar too, and a refusal shakes the mark. Each is
 * started over, so two in a row are each seen. With motion kept still it only brightens.
 */
export type Pop = FeelKind | "take";
const POPS: Record<Pop, "pop" | "hit" | "no" | null> = { take: "pop", plant: "pop", dock: "pop", plunge: null, strike: "hit", bite: "hit", deny: "no" };
/** For tests: every pop shown, in order. */
const popped: Pop[] = [];
export const poppedSoFar = () => [...popped];
const restart = (el: Element | null, how: string) => {
	if (!(el instanceof HTMLElement)) return;
	el.removeAttribute("data-pop");
	void el.offsetWidth;
	el.setAttribute("data-pop", how);
};
export const pop = (kind: Pop) => {
	const how = POPS[kind];
	if (!how) return;
	popped.push(kind);
	if (popped.length > 200) popped.shift();
	restart(document.querySelector(".dot"), how);
	if (kind === "plant") restart(document.querySelector(".hotbar [data-slot][aria-pressed='true']"), how);
};
for (const kind of ["animationend", "animationcancel"])
	addEventListener(kind, (event) => {
		if (event.target instanceof HTMLElement && event.target.hasAttribute("data-pop")) event.target.removeAttribute("data-pop");
	});

/** A knock, felt: buzzed on a phone, rumbled on any pad that can, and seen at the mark (`pop`). */
export const feel = (kind: FeelKind) => {
	given.push(kind);
	if (given.length > 200) given.shift();
	pop(kind);
	const how = hapticFor(kind, prefs.haptics !== false);
	if (!how) return;
	try {
		// A browser refuses a buzz before the page has been touched, and says so on the console: it is not asked until then.
		const touched = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? true;
		if (touched && typeof navigator.vibrate === "function") navigator.vibrate(how.buzz);
	} catch {}
	try {
		const pads = typeof navigator.getGamepads === "function" ? navigator.getGamepads() : [];
		for (const pad of pads as readonly (Rumbler | null)[]) void pad?.vibrationActuator?.playEffect?.("dual-rumble", { startDelay: 0, duration: how.rumble.ms, weakMagnitude: how.rumble.weak, strongMagnitude: how.rumble.strong })?.catch?.(() => {});
	} catch {}
};

/** Hurt: the rim of the view goes red and clears, in under half a second. Damage said once, not a tint that stays. */
let edge: HTMLElement | null = null;
export const hurt = () => {
	if (!edge) {
		edge = document.createElement("div");
		edge.className = "hurt";
		edge.setAttribute("aria-hidden", "true");
		edge.addEventListener("animationend", () => edge?.removeAttribute("data-on"));
		body.append(edge);
	}
	edge.removeAttribute("data-on");
	void edge.offsetWidth;
	edge.setAttribute("data-on", "");
	edge.dataset.count = String(Number(edge.dataset.count ?? 0) + 1);
};
