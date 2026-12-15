/**
 * The signs the play screen shows in place of words: the readouts' (a heart for lives, a star for Renown, the sun
 * or the moon for the time of day), the corner's, the helm's and the news line's. Each is a path about the origin
 * within ten units of it, stroked with a round pen, as the touch buttons' signs are (touch.ts), whose signs this
 * set takes in as well. The words stay in the page beside each sign, drawn at no size (`.word`, hud.css): a screen
 * reader and the play scenarios still read them, and the hints (F1, or Settings) draw them again.
 */
import { ICONS } from "./touch";

const ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
const hex = (x: number, y: number, r: number) => `${[0, 1, 2, 3, 4, 5].map((n) => `${n ? "L" : "M"}${(x + Math.cos((n * Math.PI) / 3) * r).toFixed(1)} ${(y + Math.sin((n * Math.PI) / 3) * r).toFixed(1)}`).join("")}Z`;
const rays = (r0: number, r1: number, n = 8) =>
	Array.from({ length: n }, (_, k) => {
		const a = (k * 2 * Math.PI) / n;
		return `M${(Math.cos(a) * r0).toFixed(1)} ${(Math.sin(a) * r0).toFixed(1)}L${(Math.cos(a) * r1).toFixed(1)} ${(Math.sin(a) * r1).toFixed(1)}`;
	}).join("");

const SIGNS: Record<string, string> = {
	lives: "M0 8.5Q-9.5 2-9.5-3.5Q-9.5-8.5-5-8.5Q-2-8.5 0-5Q2-8.5 5-8.5Q9.5-8.5 9.5-3.5Q9.5 2 0 8.5Z",
	fed: "M-8.5-1H8.5Q8.5 8 0 8T-8.5-1ZM-2.5-3.5Q-1-8 3.5-9",
	breath: `${ring(-3, 3, 4.5)}${ring(4.5, -3.5, 3)}${ring(-2, -7, 1.6)}`,
	renown: "M0-9.5L2.8-3.4L9.4-2.9L4.4 1.5L5.9 8L0 4.6L-5.9 8L-4.4 1.5L-9.4-2.9L-2.8-3.4Z",
	tier: "M-8 1L0-6L8 1M-8 8L0 1L8 8",
	day: `${ring(0, 0, 4)}${rays(6.2, 9.5)}`,
	night: "M3.5-8.5A8.5 8.5 0 1 0 8.5 4A6.5 6.5 0 0 1 3.5-8.5Z",
	dawn: "M-6 3A6 6 0 0 1 6 3M-9.5 3H9.5M-6 7H6M0-5V-9M-6.4-2.4L-8.6-4.6M6.4-2.4L8.6-4.6",
	windy: "M-9.5-4H4Q7.5-4 7.5-7T4-9.5M-9.5 0H7Q9.5 0 9.5 3T6.5 6M-9.5 4H1",
	storm: "M-6 2Q-9.5 2-9.5-1.5Q-9.5-5-6-5Q-5-9.5 0-9.5Q5-9.5 6-5Q9.5-5 9.5-1.5Q9.5 2 6 2ZM1 2L-2 6.5H2L-1 10",
	goal: "M-6 9.5V-9M-6-8.5H7L4-4.5L7-.5H-6",
	residents: `${ring(0, -4.6, 3.4)}M-7.5 9Q-7.5 1.4 0 1.4Q7.5 1.4 7.5 9`,
	mood: `${ring(0, 0, 8.5)}M-3.5 2.5Q0 5.5 3.5 2.5M-3-2.5h.1M3-2.5h.1`,
	deck: hex(0, 0, 8.5),
	power: "M2-9.5L-6 1.5H0L-2 9.5L6-1.5H0Z",
	food: "M-8.5-1H8.5Q8.5 8 0 8T-8.5-1ZM-2.5-3.5Q-1-8 3.5-9",
	water: "M0-9.5Q7 -1 7 3Q7 9.5 0 9.5Q-7 9.5-7 3Q-7-1 0-9.5Z",
	collect: "M-9-2H9V8.5H-9ZM-9-2L-6-8H6L9-2M-2 2H2",
	drift: "M0-9V8M-4.5-6.5H4.5M-8 2Q-8 8.5 0 8.5Q8 8.5 8 2M-9.5 4L-8 2L-6 4M9.5 4L8 2L6 4",
	bases: `${hex(-3.2, 2.6, 6)}${hex(5.6, -5, 3.6)}`,
	town: "M-8.5 9V-1.5L0-9L8.5-1.5V9ZM-2.5 9V3H2.5V9",
	hall: "M-9.5 9H9.5M-8.5-4.5L0-9.5L8.5-4.5ZM-6-4.5V6M-2-4.5V6M2-4.5V6M6-4.5V6M-8.5 6H8.5",
	fleet: "M-9.5 2H9.5L6 8H-6ZM0 2V-9.5L6-1H0",
	sea: "M-9.5-4Q-4.8-7.6 0-4T9.5-4M-9.5 1Q-4.8-2.6 0 1T9.5 1M-9.5 6Q-4.8 2.4 0 6T9.5 6",
	journal: "M0-6.5Q-4-9.5-9-8V7.5Q-4 6 0 9Q4 6 9 7.5V-8Q4-9.5 0-6.5ZM0-6.5V9",
	chart: "M-9.5-6.5L-3-9L3-6.5L9.5-9V6.5L3 9L-3 6.5L-9.5 9ZM-3-9V6.5M3-6.5V9",
	settings: `${ring(0, 0, 3)}M-1.6-9.5H1.6L2.4-6.6L5-5.2L7.8-6.3L9.4-3.6L7.4-1.5V1.5L9.4 3.6L7.8 6.3L5 5.2L2.4 6.6L1.6 9.5H-1.6L-2.4 6.6L-5 5.2L-7.8 6.3L-9.4 3.6L-7.4 1.5V-1.5L-9.4-3.6L-7.8-6.3L-5-5.2L-2.4-6.6Z`,
	hints: `${ring(0, 0, 9)}M-3-3Q-3-6.5 0-6.5Q3.2-6.5 3.2-3.5Q3.2-1.2 0-.2V2.2M0 5.6h.1`,
	speed: "M-9 5A9 9 0 1 1 9 5M0 3L5-5M-9 5H-6.5M9 5H6.5M0-6V-8.5",
	heading: `${ring(0, 0, 9)}M0-7L3 0L0 7L-3 0Z`,
	fuel: "M-7 9V-7.5Q-7-9-5.5-9H2.5Q4-9 4-7.5V9M-9 9H6M-5-6H2V-1.5H-5ZM4-3H6.5Q8-3 8-1.5V5Q8 6.5 9 6.5",
	battery: "M-8.5-5H7.5V5H-8.5ZM7.5-2H9.5V2H7.5M-1-3.5L-3.5 .5H1L-1.5 3.5",
	range: "M-9 7Q-2 7 0 0Q2-7 9-7M5-9.5L9-7L6.5-3",
	sun: `${ring(0, 0, 4)}${rays(6.2, 9.5)}`,
	steer: `${ring(0, 0, 9)}${ring(0, 0, 4.5)}${ring(0, 0, 0.6)}`,
	full: "M-9.5-6.5L-1.5 0L-9.5 6.5ZM.5-6.5L8.5 0L.5 6.5Z",
	ahead: "M-5-7.5L6 0L-5 7.5Z",
	astern: "M5-7.5L-6 0L5 7.5Z",
	stop: "M-6-6H6V6H-6Z",
	coast: "M-9 0H9M-5-4L-9 0L-5 4M5-4L9 0L5 4",
	warn: "M0-9L9.5 8H-9.5ZM0-3V2.5M0 5h.1",
	/** Bedrock: a pick over layered rock, its lowest band solid. */
	bedrock: "M-9 9H9V5H-9ZM-9 2H9M-9-1H9M-6-9L4-1M1-9Q5-9 8-5",
	info: `${ring(0, 0, 9)}M0-1V5.5M0-4.5h.1`,
	plane: "M0-9.5Q1.6-9.5 1.6-6V-2L9.5 2.5V4.5L1.6 2V6L4 8V9.5L0 8.5L-4 9.5V8L-1.6 6V2L-9.5 4.5V2.5L-1.6-2V-6Q-1.6-9.5 0-9.5Z",
	found: `${ring(-2, -2, 6)}M2.5 2.5L9 9`,
	shark: "M-9.5 6Q-2 2.5 2-9Q3.5-2 9.5 6Z",
	sound: "M-8-3H-4L3-8.5V8.5L-4 3H-8ZM6-4Q8.5 0 6 4",
	keys: "M-9.5-5.5H9.5V6H-9.5ZM-6.5-2.5h.1M-3-2.5h.1M.5-2.5h.1M4-2.5h.1M7-2.5h.1M-4.5 2.5H4.5",
};

/** The sign for a name: this set's own, else a touch button's, else a plain dot. */
export const pathOf = (name: string) => SIGNS[name] ?? ICONS[name] ?? ICONS.dot ?? "";
export const hasSign = (name: string) => name in SIGNS || name in ICONS;

/** A sign as markup, for a line built from a string: hidden from a screen reader, which hears the word beside it. */
export const sign = (name: string) => `<svg class="sign" viewBox="-11 -11 22 22" aria-hidden="true" data-sign="${name}"><path d="${pathOf(name)}"/></svg>`;

/** A sign as an element. */
export const signEl = (name: string) => {
	const box = document.createElement("span");
	box.innerHTML = sign(name);
	return box.firstElementChild as SVGSVGElement;
};

/** The words that stand at the head of a readout, and the sign each becomes. */
const WORD_SIGNS: Record<string, string> = {
	lives: "lives",
	fed: "fed",
	bag: "bag",
	breath: "breath",
	renown: "renown",
	size: "tier",
	day: "day",
	residents: "residents",
	mood: "mood",
	deck: "deck",
	power: "power",
	food: "food",
	water: "water",
	collect: "collect",
};

/**
 * Each readout of the corner at the top left whose first words are a name ("Lives 3", "Renown 5"): the name is put
 * in a word that is drawn at no size and its sign is set before it. Run once, over the page as it is written.
 */
export const signReadouts = (root: ParentNode) => {
	for (const part of root.querySelectorAll<HTMLElement>("[data-status] p > span")) {
		const first = part.firstChild;
		if (!first || first.nodeType !== Node.TEXT_NODE) continue;
		const said = (first.textContent ?? "").trim();
		const name = WORD_SIGNS[said.toLowerCase()];
		if (!name) continue;
		const word = document.createElement("span");
		word.className = "word";
		word.textContent = `${said} `;
		first.replaceWith(signEl(name), word);
		part.dataset.sign = name;
		part.title ||= said;
	}
};

/** The corner's buttons, by what they open, and the sign each shows. */
const CORNER: [string, string][] = [
	["[data-town-open]", "town"],
	["[data-bag-open]", "bag"],
	["[data-fleet-open]", "fleet"],
	["[data-sea-open]", "sea"],
	["[data-tech-open]", "tech"],
	["[data-journal-open]", "journal"],
	["[data-chart-open]", "chart"],
	['[data-view="eyes"]', "eyes"],
	['[data-view="above"]', "above"],
	['[data-view="below"]', "below"],
	["[data-settings-gear]", "settings"],
	["[data-menu-open]", "menu"],
];

/** The corner's words made signs: each keeps its word, at no size, and says it as its name and its tip. */
export const signCorner = (root: ParentNode) => {
	for (const [selector, name] of CORNER) {
		const button = root.querySelector<HTMLElement>(`[data-corner] ${selector}`);
		if (!button || button.querySelector(".sign")) continue;
		const said = button.textContent.trim();
		const word = document.createElement("span");
		word.className = "word";
		word.textContent = said;
		button.replaceChildren(signEl(name), word);
		button.classList.add("signed");
		if (!button.hasAttribute("aria-label")) button.setAttribute("aria-label", said);
		const key = { bag: "B", chart: "M", tech: "Tab", journal: "U", menu: "P", settings: "" }[name];
		button.title = key ? `${said} (${key})` : said;
	}
};

/** The sign for the time of day, from the phase's name. */
export const phaseSign = (phase: string) => (/night|dark|midnight/i.test(phase) ? "night" : /dawn|dusk|evening|sunrise|sunset/i.test(phase) ? "dawn" : "day");

/** The sign for what the engine is doing, from the helm's word for it. */
export const engineSign = (engine: string) =>
	/^full/i.test(engine)
		? "full"
		: /^ahead|^pushing|^trawling/i.test(engine)
			? "ahead"
			: /^astern|^braking/i.test(engine)
				? "astern"
				: /^stopped|^out of|flat/i.test(engine)
					? "stop"
					: /^coasting|drifting|gliding/i.test(engine)
						? "coast"
						: /storm/i.test(engine)
							? "storm"
							: /fuelling/i.test(engine)
								? "fuel"
								: /down/i.test(engine)
									? "dive"
									: "ahead";

/** The sign for a line of news, from its words and its tone. */
export const newsSign = (text: string, tone?: string) => {
	const t = text.toLowerCase();
	if (/bedrock/.test(t)) return "bedrock";
	if (/renown/.test(t)) return "renown";
	if (/airborne|takeoff|take off|aloft|landed|alight/.test(t)) return "plane";
	if (/thunder|storm|wave|squall/.test(t)) return "storm";
	if (/shark|bit|bitten|bump/.test(t)) return "shark";
	if (/fuel|tank|battery|jerrycan/.test(t)) return "fuel";
	if (/found|discover|spotted|sighted/.test(t)) return "found";
	if (/took|taken|caught|\+\d+\s+[a-z]/.test(t)) return "bag";
	if (/life|lives|drown|rescued/.test(t)) return "lives";
	if (/hungry|ate|eat|food|fish/.test(t)) return "fed";
	if (/resident|settler|arriv|aboard/.test(t)) return "residents";
	if (/conch|gasp|dusk/.test(t)) return "sound";
	if (tone === "bad" || tone === "warn" || /can't|cannot|no room|full|too |need/.test(t)) return "warn";
	return "info";
};

/** The number a line of news turns on, if it has one: "+5", "−3", "12". */
export const newsNumber = (text: string) => {
	const signed = /([+−-]\s?\d+(?:[.,]\d+)?)/.exec(text);
	if (signed?.[1]) return signed[1].replace(/\s/g, "");
	return /\b(\d+(?:[.,]\d+)?)\b/.exec(text)?.[1] ?? "";
};
