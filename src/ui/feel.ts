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

/** A knock, felt: buzzed on a phone, rumbled on any pad that can. */
export const feel = (kind: FeelKind) => {
	given.push(kind);
	if (given.length > 200) given.shift();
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
