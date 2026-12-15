/**
 * Building by pictures. Along the foot of the view, nine parts kept to hand, each drawn as the part itself (the game
 * renders them: thumbs.ts) with a thin line under the one in hand, and how many of it can be made where parts cost
 * anything. A number key, the wheel, a tap or a pad's bumper takes one in hand; over the bar, small drawn signs say
 * what else the hand can do (turn it, its next style, its next paint, solid or walked through, undo).
 *
 * One key opens the picker: everything there is (catalog.ts), as pictures under five tabs drawn as signs, with a search
 * across them all; a part's styles as variations and the paints as a row of swatches. A click puts a part in the place
 * of the bar that is chosen; a drag puts it in any place. Nothing here is written out but what is typed and the name of
 * the part the mouse points at; every picture has its name for a screen reader.
 */
import { BAR_SLOTS, COLOURS, type PartId, partOf, REFUSALS, stylesOf } from "../game/blocks";
import { catalog, type CatalogItem, catalogVersion, inTab, itemOf, search, type Tab, TAB_IDS, TABS } from "../game/catalog";
import type { SeabedId } from "../game/seabed";
import { $, $$, app, audio, body, keys, prefs } from "./app";
import { signOf } from "./glyphs";
import { touchMode } from "./input";

/** How many of the bar's places a phone shows: fewer and bigger, the picker after them (touch.css hides the rest). */
export const PHONE_SLOTS = 5;

type BarState = { slots: ({ id: string; style: number; colour: number; n: number | null; lack: string[] } | null)[]; at: number; pass: boolean; turn: number; why: string; tool?: { id: string; name: string; up: boolean } | null } | null;

const NS = "http://www.w3.org/2000/svg";
/** A sign: one path about the origin, within ten units of it, stroked with a round pen (as glyphs.ts draws the tech tree's). */
const sign = (path: string, label = "") => {
	const svg = document.createElementNS(NS, "svg");
	svg.setAttribute("viewBox", "-11 -11 22 22");
	svg.setAttribute("aria-hidden", "true");
	if (label) svg.dataset.sign = label;
	const line = document.createElementNS(NS, "path");
	line.setAttribute("d", path);
	svg.append(line);
	return svg;
};
const ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
/** What parts are made of: a baulk of driftwood, a nut off the wreck, a stone, a frond of kelp, a shell, a lump of ore, a pearl, an aquamarine. */
const MADE: Record<string, { path: string; label: string }> = {
	wood: { path: "M-9 3.5L4.5-8L9-3.5L-4.5 8ZM-5.5 3.5L3-3.5M-2 5.5L5.5-.5", label: "Driftwood" },
	scrap: { path: `M8.5 0L4.3 7.4H-4.3L-8.5 0L-4.3-7.4H4.3Z${ring(0, 0, 3.2)}`, label: "Scrap" },
	stone: { path: "M-8.5 3.5L-5.5-4.5L1.5-8L8.5-2.5L6.5 5.5L-2.5 8ZM-5.5-4.5L-.5-1.5L1.5-8M-.5-1.5L6.5 5.5", label: "Stone" },
	kelp: { path: "M0 9.5Q-6.5 4.5 0 0Q6.5-4.5 0-9.5M0 0Q5.5 1.5 7.5-3M0 4.5Q-5.5 4.5-7.5 .5", label: "Kelp" },
	shell: { path: "M0 8.5L-8.5-1.5Q0-12 8.5-1.5ZM0 8.5L-4.5-6M0 8.5V-7.5M0 8.5L4.5-6", label: "Shell" },
	ore: { path: `M-7.5 2L-4.5-6.5L3-7.5L8.5-1L5.5 6.5L-3 8.5Z${ring(-0.5, 0, 2.4)}`, label: "Ore" },
	pearl: { path: `${ring(0, 0, 7)}M-3-3.5a4 4 0 0 1 3.5-1.5`, label: "Pearl" },
	gem: { path: "M-4.5-9.5H4.5L9-3.5L0 9.5L-9-3.5ZM-9-3.5H9M-4.5-9.5L-2-3.5L0 9.5L2-3.5L4.5-9.5", label: "Aquamarine" },
};
const SIGNS = {
	turn: "M7.5 1.5A7.5 7.5 0 1 1 3.5-6.6M3.5-10V-3.2L9-6.6Z",
	style: "M-9-2.5H2.5V9H-9ZM-3.5-2.5V-9H9V3.5H2.5",
	paint: "M0-9.5Q7.5 0 7.5 3.2A7.5 7.5 0 0 1-7.5 3.2Q-7.5 0 0-9.5Z",
	solid: "M-7.5-7.5H7.5V7.5H-7.5ZM-7.5-2.5H7.5M-7.5 2.5H7.5",
	through: "M-7.5-3V-7.5H-3M3-7.5H7.5V-3M7.5 3V7.5H3M-3 7.5H-7.5V3M-9.5 0H3.5M0-3.5L3.5 0L0 3.5",
	undo: "M-7-2.5H2.5Q8-2.5 8 2.8T2.5 8H-3.5M-7-2.5L-2.8-6.7M-7-2.5L-2.8 1.7",
	// A dropper: the look of the part looked at, taken up.
	copy: "M3.5-9.5L9.5-3.5M1.5-7.5L7.5-1.5M5.2-4.8L-4.5 4.9L-8.5 8.5L-8-4.6L1.7-.5M-6.4 2.5H.3",
	place: "M0-8.5V8.5M-8.5 0H8.5",
	dig: "M-8.5 0H8.5",
	more3: "M-8 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0",
	more: [-6.5, 0, 6.5].flatMap((y) => [-6.5, 0, 6.5].map((x) => `M${x - 1.8} ${y - 1.8}h3.6v3.6h-3.6Z`)).join(""),
	close: "M-7-7L7 7M7-7L-7 7",
	// Why the mark is red.
	taken: "M-8.5-8.5H8.5V8.5H-8.5ZM-3.5-3.5H3.5V3.5H-3.5Z",
	standing: "M-4.5-9Q-1.5-9-1.5-5V1Q-1.5 3.5-4.5 3.5T-7.5 1V-5Q-7.5-9-4.5-9ZM4.5-3.5Q7.5-3.5 7.5 .5V6.5Q7.5 9 4.5 9T1.5 6.5V.5Q1.5-3.5 4.5-3.5Z",
	buried: "M-9.5-2H9.5M-5 1.5H5V9H-5ZM-8-2L-5.5-6M-2-2L.5-6M4-2L6.5-6",
	full: "M-8.5-8.5H8.5V8.5H-8.5ZM-8.5 0H8.5M0-8.5V8.5",
	// What has been built, counted: how it floats, power, water, food, who it keeps, bunks.
	afloat: "M-9.5 2.5Q-7 .5-4.8 2.5T-.2 2.5T4.5 2.5T9.5 2.5M-5.5 2V-4.5H5.5V2M-5.5 5.5V7H5.5V5.5",
	power: "M2-9.5L-6 1.5H-.5L-2 9.5L6-1.5H.5Z",
	water: "M0-9Q6.5 0 6.5 3A6.5 6.5 0 0 1-6.5 3Q-6.5 0 0-9ZM-3 3.5Q-3 6.5 0 6.5",
	food: "M-8 8Q-8-6 8-8Q8 6-6 6.5M-8 8L2-2",
	keeps: `${ring(0, -5.5, 3.2)}M-6.5 9V4Q-6.5-.5 0-.5T6.5 4V9`,
	beds: "M-9-5V8M9 1V8M-9 4.5H9M-9 1H9M-9 1V-1.5H-4V1",
} as const;

const partName = (id: string, style = 0) => {
	const part = partOf(id);
	if (!part) return "";
	const kinds = stylesOf(id);
	return kinds.length > 1 ? `${part.label} · ${kinds[style] ?? kinds[0]}` : part.label;
};

// ── The bar ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const bar = $("[data-hotbar]");
const hints = document.createElement("p");
hints.className = "hints";
const row = document.createElement("div");
row.className = "slots";
row.setAttribute("role", "toolbar");
row.setAttribute("aria-label", "Parts to hand");
const named = document.createElement("p");
named.className = "named";
named.setAttribute("aria-live", "polite");
bar.append(hints, row, named);
/** Why the mark is red, drawn by the middle of the view, and said for whoever cannot see it. */
const why = document.createElement("p");
why.className = "why";
why.hidden = true;
const whySaid = document.createElement("span");
whySaid.className = "sr";
why.append(whySaid);
bar.after(why);

const slots = Array.from({ length: BAR_SLOTS }, (_, n) => {
	const button = document.createElement("button");
	button.type = "button";
	button.dataset.slot = String(n);
	button.setAttribute("aria-pressed", "false");
	const picture = document.createElement("img");
	picture.alt = "";
	picture.draggable = false;
	const count = document.createElement("b");
	const lack = document.createElement("i");
	button.append(picture, count, lack);
	row.append(button);
	return { button, picture, count, lack, key: "" };
});
const more = document.createElement("button");
more.type = "button";
more.dataset.pickerOpen = "";
more.setAttribute("aria-label", "Every part");
more.setAttribute("aria-expanded", "false");
more.append(sign(SIGNS.more));
row.append(more);
/** The tool in hand, drawn as the tech tree draws it and never named on the bar: the telescope is raised from here, any other is changed for the next. */
const tool = document.createElement("button");
tool.type = "button";
tool.dataset.barTool = "";
tool.hidden = true;
row.prepend(tool);
tool.addEventListener("click", (event) => {
	const game = app.game;
	if (!game) return;
	game.act(tool.dataset.barTool === "telescope" ? "telescope" : "tool");
	audio.ui();
	if (event.detail > 0) tool.blur();
});
const drawTool = (held: { id: string; name: string; up: boolean } | null | undefined) => {
	tool.hidden = !held;
	if (!held) return;
	tool.setAttribute("aria-pressed", String(held.up));
	tool.setAttribute("aria-label", held.id === "telescope" ? (held.up ? `${held.name}: lower it` : `${held.name}: raise it`) : held.name);
	if (tool.dataset.barTool === held.id) return;
	tool.dataset.barTool = held.id;
	// A seed in hand (landbuild) is drawn as the picker draws it.
	tool.replaceChildren(sign(itemOf(held.id)?.icon ?? signOf(held.id), held.id));
};

/**
 * What the hand can do with the part in it: each a drawn sign, with its key beside it where there are keys. For a
 * finger each says its word as well (`word`), and the ones a mouse's buttons and Cmd Z do are there too: set down,
 * take away, copy and undo.
 */
const HINTS: { id: "place" | "turn" | "style" | "paint" | "pass" | "copy" | "undo" | "dig"; key: () => string; label: string; word: (pass: boolean) => string }[] = [
	{ id: "place", key: () => "", label: "Set the part down", word: () => "Place" },
	{ id: "dig", key: () => "", label: "Take away the part looked at", word: () => "Remove" },
	{ id: "turn", key: () => keys.name("turn"), label: "Turn", word: () => "Turn" },
	{ id: "style", key: () => keys.name("style"), label: "Next style", word: () => "Style" },
	{ id: "paint", key: () => keys.name("paintNext"), label: "Next paint", word: () => "Paint" },
	{ id: "pass", key: () => keys.name("pass"), label: "Solid or walked through", word: (pass) => (pass ? "Walk thru" : "Solid") },
	{ id: "copy", key: () => "", label: "Copy the part looked at", word: () => "Copy" },
	{ id: "undo", key: () => "", label: "Undo", word: () => "Undo" },
];
const hintButtons = new Map<string, HTMLButtonElement>();
/**
 * For a finger the hand's three big ones (set down, take away, turn) are by the right thumb, and the rest wait in a
 * tray that one more button opens. With a mouse and keys the tray is nothing of its own: its signs are in the row.
 */
const tray = document.createElement("span");
tray.className = "tray";
const trayOpen = document.createElement("button");
trayOpen.type = "button";
trayOpen.dataset.tray = "";
trayOpen.setAttribute("aria-label", "More: style, paint, solid, copy, undo");
trayOpen.setAttribute("aria-expanded", "false");
trayOpen.append(sign(SIGNS.more3));
const TRAYED = new Set(["style", "paint", "pass", "copy", "undo"]);
/** Opens the tray, or shuts it. */
export const toggleTray = (open = trayOpen.getAttribute("aria-expanded") !== "true") => {
	trayOpen.setAttribute("aria-expanded", String(open));
	tray.toggleAttribute("data-open", open);
};
trayOpen.addEventListener("click", () => {
	toggleTray();
	audio.ui();
});
let hintsKey = "";
const drawHints = (state: NonNullable<BarState>) => {
	const slot = state.slots[state.at] ?? null;
	const key = `${keys.version}|${slot?.id ?? ""}|${slot?.colour ?? 0}|${state.pass}|${slot ? stylesOf(slot.id).length : 0}`;
	if (key === hintsKey) return;
	hintsKey = key;
	hints.hidden = !slot;
	if (!slot) toggleTray(false);
	if (!slot) return;
	if (!hintButtons.size) {
		for (const hint of HINTS) {
			const button = document.createElement("button");
			button.type = "button";
			button.dataset.do = hint.id;
			button.setAttribute("aria-label", hint.label);
			hintButtons.set(hint.id, button);
			(TRAYED.has(hint.id) ? tray : hints).append(button);
		}
		hints.append(trayOpen, tray);
	}
	for (const hint of HINTS) {
		const button = hintButtons.get(hint.id);
		if (!button) continue;
		const path = hint.id === "pass" ? (state.pass ? SIGNS.through : SIGNS.solid) : SIGNS[hint.id];
		const drawn = sign(path, hint.id);
		// The paint's sign is filled with the paint the part has: its own shows as an empty drop.
		const tint = hint.id === "paint" ? COLOURS[slot.colour]?.tint : null;
		if (tint) drawn.style.setProperty("--fill", `rgb(${tint.map((v) => Math.round(v * 255)).join(" ")})`);
		const letter = document.createElement("kbd");
		letter.textContent = hint.key();
		const word = document.createElement("span");
		word.className = "word";
		word.textContent = hint.word(state.pass);
		button.replaceChildren(drawn, word, ...(hint.key() ? [letter] : []));
		if (hint.id === "pass") button.setAttribute("aria-pressed", String(state.pass));
		// A part with one style has no next one.
		if (hint.id === "style") button.hidden = stylesOf(slot.id).length < 2;
	}
};

let shownAt = -2;
let shownPart = "";
let nameTimer = 0;
/** The name of the part in hand, for a moment when it changes: long enough to read, then the pictures alone. Kept up where sounds are written out. */
const sayName = (text: string) => {
	named.textContent = text;
	named.toggleAttribute("data-on", text !== "");
	window.clearTimeout(nameTimer);
	if (text && !prefs.captions) nameTimer = window.setTimeout(() => named.removeAttribute("data-on"), 1400);
};

let lastState: BarState = null;
/** Draws the bar: each place again only when what it holds has changed. */
export const drawBar = (state: BarState) => {
	lastState = state;
	bar.hidden = state === null;
	body.toggleAttribute("data-bar", state !== null);
	const holding = state ? (state.slots[state.at] ?? null) : null;
	body.toggleAttribute("data-building", holding !== null);
	why.hidden = !state?.why || state.why === "nothing";
	if (!state) {
		if (pickerOpen()) picker(false);
		return;
	}
	const game = app.game;
	drawTool(state.tool);
	slots.forEach((slot, n) => {
		const held = state.slots[n] ?? null;
		const key = held ? `${held.id}:${held.style}:${held.colour}:${held.n}:${held.lack.join()}:${n === state.at}` : `-:${n === state.at}`;
		if (key === slot.key) return;
		slot.key = key;
		slot.button.setAttribute("aria-pressed", String(n === state.at));
		slot.button.toggleAttribute("data-empty", !held);
		slot.button.toggleAttribute("data-short", !!held && held.n === 0);
		slot.button.setAttribute("aria-label", held ? `${n + 1}: ${partName(held.id, held.style)}${held.colour ? `, ${COLOURS[held.colour]?.label ?? ""}` : ""}${held.n === null ? "" : `, enough for ${held.n}`}` : `${n + 1}: empty`);
		const of = held ? `${held.id}:${held.style}:${held.colour}` : "";
		if (slot.picture.dataset.of !== of) {
			slot.picture.dataset.of = of;
			const url = held && game ? game.thumb(held.id, held.style, held.colour) : "";
			if (url) slot.picture.src = url;
			else slot.picture.removeAttribute("src");
			slot.picture.hidden = !url;
		}
		// How many can be made; with none, what is lacking, drawn.
		slot.count.textContent = held && held.n !== null && held.n > 0 ? String(held.n) : "";
		slot.lack.replaceChildren(...(held && held.n === 0 ? held.lack.slice(0, 3).map((id) => sign(MADE[id]?.path ?? SIGNS.full, id)) : []));
	});
	drawHints(state);
	const part = holding ? `${holding.id}:${holding.style}:${holding.colour}` : "";
	if (state.at !== shownAt || part !== shownPart) {
		const first = shownAt === -2;
		[shownAt, shownPart] = [state.at, part];
		if (!first) sayName(holding ? `${partName(holding.id, holding.style)}${holding.colour ? ` · ${COLOURS[holding.colour]?.label ?? ""}` : ""}` : "");
	}
	if (!why.hidden && why.dataset.why !== `${state.why}|${holding?.lack.join() ?? ""}`) {
		why.dataset.why = `${state.why}|${holding?.lack.join() ?? ""}`;
		// Short of what it is made of: the things lacking, drawn. Anything else has a sign of its own.
		const drawn = state.why === "short" ? (holding?.lack ?? []).slice(0, 3).map((id) => sign(MADE[id]?.path ?? SIGNS.full, id)) : [sign(state.why === "taken" || state.why === "standing" || state.why === "buried" ? SIGNS[state.why] : state.why === "overlap" ? SIGNS.taken : SIGNS.full, state.why)];
		whySaid.textContent = state.why in REFUSALS ? REFUSALS[state.why as keyof typeof REFUSALS] : "";
		why.replaceChildren(...drawn, whySaid);
	}
	if (pickerOpen()) drawPicker();
};

row.addEventListener("click", (event) => {
	const game = app.game;
	const on = (event.target as Element).closest<HTMLElement>("[data-slot]");
	if (!game || !on || dragged) return;
	const n = Number(on.dataset.slot);
	// With the picker out a place is chosen to be filled; without it, a tap takes the part in hand (the same again puts it away).
	if (pickerOpen()) game.barChoose(n);
	else game.pickBlock(n + 1);
	audio.ui();
	// A press of the pointer leaves the keyboard with the game: Space is still up, not this place again.
	if (event.detail > 0 && !pickerOpen()) on.blur();
});
hints.addEventListener("click", (event) => {
	const game = app.game;
	const what = (event.target as Element).closest<HTMLElement>("[data-do]")?.dataset.do;
	if (!game || !what) return;
	if (what === "turn" || what === "pass") game.builderPick(what);
	if (what === "style") game.builderStep("styles", 1);
	if (what === "paint") game.builderStep("colours", 1);
	if (what === "undo") game.builderUndo();
	if (what === "copy") game.builderCopy();
	if (what === "dig") game.builderDig();
	if (what === "place") game.act("place");
	if (event.detail > 0) (event.target as Element).closest<HTMLElement>("[data-do]")?.blur();
});
// A name under the pointer or the keyboard's place: the one thing here that is written out.
for (const hear of ["pointerover", "focusin"] as const) {
	bar.addEventListener(hear, (event) => {
		const on = (event.target as Element).closest<HTMLElement>("[data-slot], [data-do], [data-picker-open]");
		const label = on?.getAttribute("aria-label") ?? "";
		if (on && label && !on.hasAttribute("data-empty")) sayName(label.replace(/^\d: /, "").replace(/, enough for \d+$/, ""));
	});
}

// ── The picker ──────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Five tabs drawn as signs (construction, electrical, natural, tools, vehicles: catalog.ts), each a grid of pictures;
 * a magnifier, or `/`, or any letter typed, opens a search across them all by name and the words each is found by.
 * Nothing is written but what is typed and the name of the one pointed at. Tools and vehicles are Creative's.
 */
const sheet = $("[data-picker]");
const tablist = document.createElement("div");
tablist.className = "tabs";
tablist.setAttribute("role", "tablist");
tablist.setAttribute("aria-label", "Kinds");
const find = document.createElement("label");
find.className = "find";
const findSign = document.createElement("button");
findSign.type = "button";
findSign.dataset.find = "";
findSign.setAttribute("aria-label", "Search");
findSign.title = "Search ( / )";
findSign.append(sign(`${ring(-2, -2, 6)}M2.5 2.5L9 9`));
const findText = document.createElement("input");
findText.type = "search";
findText.dataset.findText = "";
findText.setAttribute("aria-label", "Search every kind");
findText.autocomplete = "off";
findText.spellcheck = false;
find.append(findSign, findText);
const head = document.createElement("div");
head.className = "head";
head.append(tablist, find);
const groups = document.createElement("div");
groups.className = "groups";
const variants = document.createElement("div");
variants.className = "variants";
variants.setAttribute("role", "group");
variants.setAttribute("aria-label", "Styles");
const paints = document.createElement("div");
paints.className = "paints";
paints.setAttribute("role", "group");
paints.setAttribute("aria-label", "Paints");
const told = document.createElement("p");
told.className = "told";
told.setAttribute("aria-live", "polite");
const figures = document.createElement("p");
figures.className = "figures";
const shut = document.createElement("button");
shut.type = "button";
shut.className = "shut";
shut.dataset.pickerClose = "";
shut.setAttribute("aria-label", "Close");
shut.append(sign(SIGNS.close));
/** The styles and the paints side by side, and the name with what is built beside it: on a short screen each pair is one line. */
const looks = document.createElement("div");
looks.className = "looks";
looks.append(variants, paints);
const says = document.createElement("div");
says.className = "says";
says.append(told, figures);
sheet.append(shut, head, groups, looks, says);

/** The tab that is out, kept while the page is; and what is typed in the search, "" for none. */
let tab: Tab = "construction";
let query = "";
const creativeNow = () => app.game?.bar().free === true;

/** Pictures are drawn a few to a frame, so that opening the picker does not hold the game up while sixty are made. */
const waiting: { picture: HTMLImageElement; make: () => string }[] = [];
let drawing = 0;
const drawSome = () => {
	drawing = 0;
	for (let n = 0; n < 6 && waiting.length; n++) {
		const next = waiting.shift();
		if (!next) break;
		const url = next.make();
		if (url) next.picture.src = url;
		next.picture.hidden = !url;
		next.picture.closest("button")?.toggleAttribute("data-plain", !url);
	}
	if (waiting.length) drawing = requestAnimationFrame(drawSome);
};
const later = (picture: HTMLImageElement, make: () => string) => {
	waiting.push({ picture, make });
	if (!drawing) drawing = requestAnimationFrame(drawSome);
};
const tile = (label: string, data: Record<string, string>, make: () => string) => {
	const button = document.createElement("button");
	button.type = "button";
	button.className = "tile";
	Object.assign(button.dataset, data);
	button.setAttribute("aria-label", label);
	button.title = label;
	const picture = document.createElement("img");
	picture.alt = "";
	picture.draggable = false;
	picture.hidden = true;
	button.append(picture);
	later(picture, make);
	return button;
};
/** A thing with no picture of its own (a tool, a vehicle), drawn as its sign. */
const signTile = (label: string, data: Record<string, string>, path: string) => {
	const button = document.createElement("button");
	button.type = "button";
	button.className = "tile";
	button.dataset.signed = "";
	Object.assign(button.dataset, data);
	button.setAttribute("aria-label", label);
	button.title = label;
	button.append(sign(path));
	return button;
};
/** An item of the catalog as a picture to pick: a part or a seabed build drawn as itself, anything else as its sign. */
const itemTile = (item: CatalogItem) => {
	const data = { item: item.id, in: item.tab };
	if (item.kind === "part") return tile(item.label, { ...data, part: item.ref }, () => app.game?.thumb(item.ref, 0, 0) ?? "");
	if (item.kind === "sea") return tile(item.label, { ...data, sea: item.ref }, () => app.game?.seaThumb(item.ref as SeabedId) ?? "");
	const picture = item.picture;
	if (picture) return tile(item.label, { ...data, [item.kind]: item.ref }, picture);
	return signTile(item.label, { ...data, [item.kind]: item.ref }, item.icon);
};

/** The part whose styles are out: the one last pointed at or picked. */
let looked: PartId | null = null;
let builtFor = -1;
const build = () => {
	if (builtFor === catalogVersion()) return;
	builtFor = catalogVersion();
	tablist.replaceChildren(
		...TABS.map((one) => {
			const button = document.createElement("button");
			button.type = "button";
			button.dataset.tab = one.id;
			button.setAttribute("role", "tab");
			button.setAttribute("aria-label", one.label);
			button.title = one.label;
			button.append(sign(one.icon, one.id));
			return button;
		}),
	);
	groups.replaceChildren(
		...TABS.map((one) => {
			const box = document.createElement("div");
			box.className = "group";
			box.dataset.group = one.id;
			box.setAttribute("role", "tabpanel");
			box.setAttribute("aria-label", one.label);
			box.append(...inTab(one.id, true, catalog()).map(itemTile));
			return box;
		}),
	);
	if (!paints.childElementCount)
		paints.replaceChildren(
			...COLOURS.map((colour, n) => {
				const button = document.createElement("button");
				button.type = "button";
				button.dataset.paint = String(n);
				button.setAttribute("aria-label", colour.label);
				button.setAttribute("aria-pressed", "false");
				if (colour.tint) button.style.setProperty("--paint", `rgb(${colour.tint.map((v) => Math.round(v * 255)).join(" ")})`);
				return button;
			}),
		);
};

/** Shows the tab that is out, or what answers the search across every tab, best first. */
const sift = () => {
	const creative = creativeNow();
	const found = query.trim() ? search(query, catalog(), creative) : null;
	const rank = new Map((found ?? []).map((one, n) => [one.id, n]));
	groups.toggleAttribute("data-searching", found !== null);
	groups.toggleAttribute("data-none", found !== null && found.length === 0);
	for (const box of $$<HTMLElement>(".group", groups)) {
		let any = false;
		for (const one of $$<HTMLElement>("[data-item]", box)) {
			const item = itemOf(one.dataset.item ?? "");
			const shown = !!item && (creative || !item.creative) && (found === null || rank.has(item.id));
			one.hidden = !shown;
			one.style.order = found ? String(rank.get(item?.id ?? "") ?? 0) : "";
			any ||= shown;
		}
		box.hidden = found ? !any : box.dataset.group !== tab;
		box.toggleAttribute("data-empty", !any);
	}
	for (const one of $$<HTMLButtonElement>("[data-tab]", tablist)) {
		one.setAttribute("aria-selected", String(found === null && one.dataset.tab === tab));
		one.tabIndex = one.dataset.tab === tab ? 0 : -1;
		// A tab with nothing in it here (the vehicles, outside Creative) is not there.
		one.hidden = inTab(one.dataset.tab as Tab, creative, catalog()).length === 0;
	}
	find.toggleAttribute("data-open", found !== null || document.activeElement === findText);
};
/** Brings a tab out, leaving any search, and the keyboard to its first picture. */
export const pickerTab = (to: Tab | 1 | -1, focus = true) => {
	const shown = TAB_IDS.filter((id) => !tablist.querySelector<HTMLElement>(`[data-tab="${id}"]`)?.hidden);
	tab = to === 1 || to === -1 ? (shown[(shown.indexOf(tab) + to + shown.length) % shown.length] ?? tab) : to;
	query = "";
	findText.value = "";
	sift();
	hush();
	audio.ui();
	if (focus) firstShown()?.focus({ preventScroll: true });
};
const firstShown = () => $$<HTMLButtonElement>("button.tile", groups).filter((one) => !one.hidden && one.offsetParent !== null).sort((a, b) => Number(a.style.order || 0) - Number(b.style.order || 0))[0];
/** Opens the search with the keyboard in it, and what was typed to open it. */
const openFind = (typed = "") => {
	find.toggleAttribute("data-open", true);
	findText.focus({ preventScroll: true });
	if (typed) {
		findText.value += typed;
		query = findText.value;
		sift();
	}
};
findSign.addEventListener("click", () => (find.hasAttribute("data-open") && !query ? (findText.blur(), find.removeAttribute("data-open")) : openFind()));
findText.addEventListener("input", () => {
	query = findText.value;
	sift();
	hush();
});
/** The name of what was pointed at is let go when what is shown changes under it (a finger's tap leaves the pointer where it was). */
const hush = () => {
	delete told.dataset.held;
	told.dataset.key = "";
	told.replaceChildren();
	pickerKey = "";
	drawPicker();
};
findText.addEventListener("blur", () => {
	if (!query.trim()) find.removeAttribute("data-open");
});
findText.addEventListener("keydown", (event) => {
	// Enter takes the best of what is found and puts the picker away, to build with it at once.
	if (event.key === "Enter") {
		event.preventDefault();
		event.stopPropagation();
		const best = firstShown();
		if (!best) return audio.deny();
		best.click();
		if (best.dataset.part) picker(false);
	}
	if (event.key === "ArrowDown") {
		event.preventDefault();
		firstShown()?.focus({ preventScroll: true });
	}
});
tablist.addEventListener("click", (event) => {
	const on = (event.target as Element).closest<HTMLElement>("[data-tab]");
	if (on?.dataset.tab) pickerTab(on.dataset.tab as Tab, event.detail === 0);
});
/** Whether the search has the keyboard: what is typed is a word, not a key of the game's. */
export const pickerTyping = () => pickerOpen() && document.activeElement === findText;
/** Escape: a search is let go first, then the picker is put away. */
export const pickerBack = () => {
	if (query || find.hasAttribute("data-open")) {
		query = "";
		findText.value = "";
		findText.blur();
		find.removeAttribute("data-open");
		sift();
		return;
	}
	picker(false);
};

/** What a part takes, drawn: each thing it is made of and how many, the ones short marked. */
const bill = (id: string, style: number) => {
	const span = document.createElement("span");
	span.className = "bill";
	const rows = app.game?.partBill(id, style) ?? [];
	span.setAttribute("aria-label", rows.length ? `Takes ${rows.map((one) => `${one.n} ${MADE[one.item]?.label ?? one.item}`).join(", ")}` : "");
	span.append(
		...rows.map((one) => {
			const each = document.createElement("span");
			each.toggleAttribute("data-short", one.have < one.n);
			each.append(sign(MADE[one.item]?.path ?? SIGNS.full, one.item), String(one.n));
			return each;
		}),
	);
	return span;
};
/** Names the part pointed at, with its bill; `quiet`, the name is there for a screen reader only and the bill is all that shows. */
const tell = (id: PartId | null, style = 0, words = "", quiet = false) => {
	const key = `${id}|${style}|${words}|${quiet}`;
	if (told.dataset.key === key) return;
	told.dataset.key = key;
	if (!id) {
		const said = document.createElement("span");
		said.textContent = words;
		if (quiet) said.className = "sr";
		return void told.replaceChildren(said);
	}
	const name = document.createElement("b");
	name.textContent = partName(id, style);
	if (quiet) name.className = "sr";
	told.replaceChildren(name, bill(id, style));
};

let pickerKey = "";
/** The picker as the bar now is: which part is in the chosen place, its styles, its paint, and what has been built. */
const drawPicker = () => {
	const game = app.game;
	const state = lastState;
	if (!game || !state) return;
	const held = state.slots[state.at] ?? null;
	looked ??= (held?.id as PartId | undefined) ?? null;
	const key = `${state.at}|${held?.id}|${held?.style}|${held?.colour}|${looked}|${state.slots.map((slot) => slot?.n ?? "").join()}`;
	if (key === pickerKey) return;
	pickerKey = key;
	for (const one of $$<HTMLButtonElement>("[data-part]", groups)) one.setAttribute("aria-pressed", String(one.dataset.part === held?.id));
	// The styles of the part looked at, each a picture in the paint the chosen place has.
	const kinds = looked ? stylesOf(looked) : [];
	/** The chosen place's part, where it is the one looked at: its styles are shown in that place's paint, and its style is the one marked. */
	const mine = held && held.id === looked ? held : null;
	const shownFor = `${looked}|${mine?.colour ?? 0}`;
	if (variants.dataset.key !== shownFor) {
		variants.dataset.key = shownFor;
		const part = looked;
		const colour = mine?.colour ?? 0;
		variants.replaceChildren(...(part && kinds.length > 1 ? kinds.map((label, n) => tile(`${partOf(part)?.label ?? ""} · ${label}`, { part, style: String(n) }, () => app.game?.thumb(part, n, colour) ?? "")) : []));
	}
	for (const one of $$<HTMLButtonElement>("[data-style]", variants)) one.setAttribute("aria-pressed", String(mine !== null && Number(one.dataset.style) === mine.style));
	for (const one of $$<HTMLButtonElement>("[data-paint]", paints)) one.setAttribute("aria-pressed", String(held !== null && Number(one.dataset.paint) === held.colour));
	paints.toggleAttribute("data-off", held === null);
	if (!told.dataset.held) tell(looked, mine?.style ?? 0, "", true);
	// What has been built, counted: signs and figures, with the whole of it in words for whoever asks.
	const said = game.builtSaid();
	const f = said.figures;
	const figure = (name: keyof typeof SIGNS, value: string, tone = "") => {
		const span = document.createElement("span");
		span.dataset.figure = name;
		if (tone) span.dataset.tone = tone;
		span.append(sign(SIGNS[name], name), value);
		return span;
	};
	figures.setAttribute("aria-label", said.lines.join(". "));
	figures.title = said.lines.join("\n");
	figures.replaceChildren(
		...(f.parts
			? [
					figure("afloat", `${f.spare >= 0 ? "+" : "−"}${Math.abs(f.spare).toLocaleString("en")} t`, f.afloat ? (f.steady ? "good" : "warn") : "bad"),
					...(Number(f.made) || Number(f.used) ? [figure("power", `${f.made}/${f.used}`)] : []),
					...(Number(f.water) ? [figure("water", f.water)] : []),
					...(Number(f.food) ? [figure("food", f.food)] : []),
					...(Number(f.made) || Number(f.water) || Number(f.food) ? [figure("keeps", String(f.keeps), f.keeps > 0 ? "good" : "warn")] : []),
					...(f.beds ? [figure("beds", String(f.beds))] : []),
				]
			: []),
	);
};
export const pickerOpen = () => !sheet.hidden;
let hadMouse = false;
/** Opens the picker, or shuts it. Open, the mouse is the pointer's again, and the place of the bar to fill is chosen: the one in hand, else the first empty one. */
export const picker = (open: boolean) => {
	const game = app.game;
	if (open === pickerOpen() || (open && (!game || !lastState))) return;
	sheet.hidden = !open;
	body.toggleAttribute("data-picker-open", open);
	more.setAttribute("aria-expanded", String(open));
	if (!open) {
		waiting.length = 0;
		looked = null;
		delete told.dataset.held;
		query = "";
		findText.value = "";
		find.removeAttribute("data-open");
		if (document.activeElement instanceof HTMLElement && sheet.contains(document.activeElement)) document.activeElement.blur();
		// The view has the mouse back if it had it: the next click is then a part set down, not the mouse given over.
		if (hadMouse) app.holdMouse();
		return;
	}
	hadMouse = document.pointerLockElement !== null;
	app.dropMouse();
	build();
	// Pictures not drawn when it was last put away are asked for again.
	for (const one of $$<HTMLImageElement>("button.tile img[hidden]", groups)) {
		const button = one.closest<HTMLElement>("button");
		const item = itemOf(button?.dataset.item ?? "");
		if (item?.kind === "part") later(one, () => app.game?.thumb(item.ref, 0, 0) ?? "");
		else if (item?.kind === "sea") later(one, () => app.game?.seaThumb(item.ref as SeabedId) ?? "");
	}
	const state = lastState;
	// A phone shows the bar's first few places only: the place to fill is one of those.
	const most = touchMode() ? PHONE_SLOTS : BAR_SLOTS;
	if (game && state && (state.at < 0 || state.at >= most)) {
		const empty = state.slots.slice(0, most).findIndex((slot) => slot === null);
		game.barChoose(empty >= 0 ? empty : state.at < 0 ? 0 : most - 1);
	}
	// The tab of the part in hand is the one out.
	const holding = state ? (state.slots[state.at] ?? null) : null;
	const its = holding ? itemOf(`part:${holding.id}`) : undefined;
	if (its) tab = its.tab;
	sift();
	pickerKey = "";
	looked = null;
	audio.ui();
	(groups.querySelector<HTMLButtonElement>(`[data-part="${holding?.id ?? ""}"]:not([hidden])`) ?? firstShown())?.focus({ preventScroll: true });
};
export const togglePicker = () => picker(!pickerOpen());
more.addEventListener("click", togglePicker);
shut.addEventListener("click", () => picker(false));

/** Puts a part in a place of the bar, in the style and paint it was last given there or its first. */
const give = (at: number, id: string, style?: number) => {
	const game = app.game;
	if (!game || at < 0) return;
	const had = lastState?.slots[at] ?? null;
	game.barSet(at, { id, style: style ?? (had?.id === id ? had.style : 0), colour: had?.id === id ? had.colour : 0 });
	game.barChoose(at);
	audio.choose();
};
/** A seabed build picked: the hand is emptied of parts, the game holds the build, and the next tap on the bottom builds it. */
const sea = (id: SeabedId) => {
	picker(false);
	app.game?.barChoose(-1);
	app.game?.setTool(id);
};
/** Anything else picked: a tool into the hand, a boat or an aircraft to be at the helm of (Creative), or what its own code does. */
const take = (item: CatalogItem) => {
	const game = app.game;
	if (!game) return;
	if (item.kind === "tool") {
		picker(false);
		game.barChoose(-1);
		game.holdTool(item.ref);
		return audio.choose();
	}
	if (item.kind === "vessel") {
		picker(false);
		if (!game.takeVessel(item.ref)) return audio.deny();
		return audio.choose();
	}
	if (item.pick) {
		picker(false);
		item.pick();
		audio.choose();
	}
};
sheet.addEventListener("click", (event) => {
	const game = app.game;
	const target = event.target as Element;
	if (!game || !lastState || dragged) return;
	// A click on the dimmed scene, not on anything, shuts it.
	if (target === sheet || target === groups || target === looks || target === says || target === head) return picker(false);
	const at = lastState.at;
	const paint = target.closest<HTMLElement>("[data-paint]");
	const held = lastState.slots[at] ?? null;
	if (paint && held) {
		game.barSet(at, { ...held, colour: Number(paint.dataset.paint) });
		return audio.ui();
	}
	const pick = target.closest<HTMLElement>("[data-part]");
	if (pick?.dataset.part) {
		looked = pick.dataset.part as PartId;
		return give(at, pick.dataset.part, pick.dataset.style === undefined ? undefined : Number(pick.dataset.style));
	}
	const under = target.closest<HTMLElement>("[data-sea]");
	if (under?.dataset.sea) return sea(under.dataset.sea as SeabedId);
	const other = itemOf(target.closest<HTMLElement>("[data-item]")?.dataset.item ?? "");
	if (other) take(other);
});
/**
 * Pointing at a picture names it, for as long as it is pointed at, and brings its styles out. Coming to it with the
 * keyboard does the same but says the name only to a screen reader, and a tab is never named but so: the signs alone.
 */
const point = (event: Event) => {
	const on = (event.target as Element).closest<HTMLElement>("[data-part], [data-item], [data-paint], [data-figure], [data-tab]");
	if (!on) return;
	told.dataset.held = "1";
	const quiet = event.type === "focusin" || on.dataset.tab !== undefined;
	if (on.dataset.part) {
		if (on.dataset.style === undefined && looked !== on.dataset.part) {
			looked = on.dataset.part as PartId;
			pickerKey = "";
			drawPicker();
		}
		const held = lastState?.slots[lastState.at] ?? null;
		return tell(on.dataset.part as PartId, Number(on.dataset.style ?? (held?.id === on.dataset.part ? held.style : 0)), "", quiet);
	}
	tell(null, 0, on.dataset.figure ? (figures.getAttribute("aria-label") ?? "") : (on.getAttribute("aria-label") ?? ""), quiet);
};
sheet.addEventListener("pointerover", point);
sheet.addEventListener("focusin", point);
/** The pictures the keyboard can come to, in the order they are seen: along each row, then down. */
const walkable = () =>
	$$<HTMLButtonElement>("button.tile, [data-paint]", sheet)
		.filter((one) => !one.hidden && one.offsetParent !== null)
		.map((one) => ({ one, box: one.getBoundingClientRect() }))
		.sort((a, b) => (Math.abs(a.box.top - b.box.top) > a.box.height / 2 ? a.box.top - b.box.top : a.box.left - b.box.left));
/**
 * The picker's own keys: the arrows walk the pictures (up and down a row at a time), Q and E or Tab and Shift Tab
 * change the tab, a number chooses the place to fill, and `/` or any letter starts a search. True if the key was its.
 */
export const pickerKeyDown = (event: KeyboardEvent) => {
	if (!pickerOpen()) return false;
	const typing = document.activeElement === findText;
	if (event.key === "Tab") {
		pickerTab(event.shiftKey ? -1 : 1);
		return true;
	}
	if (typing) return false;
	if (/^[1-9]$/.test(event.key)) {
		app.game?.barChoose(Number(event.key) - 1);
		return true;
	}
	const letter = event.key.length === 1 ? event.key.toLowerCase() : "";
	if (letter === "q" || letter === "e") {
		pickerTab(letter === "e" ? 1 : -1);
		return true;
	}
	if (letter === "/") {
		openFind();
		return true;
	}
	if (/^[a-z]$/.test(letter)) {
		openFind(event.key);
		return true;
	}
	const [dx, dy] = event.key === "ArrowRight" ? [1, 0] : event.key === "ArrowLeft" ? [-1, 0] : event.key === "ArrowDown" ? [0, 1] : event.key === "ArrowUp" ? [0, -1] : [0, 0];
	if (!dx && !dy) return false;
	const all = walkable();
	const at = all.findIndex((one) => one.one === document.activeElement);
	const from = all[at];
	if (!from) {
		all[0]?.one.focus();
		return true;
	}
	if (dx) {
		all[(at + dx + all.length) % all.length]?.one.focus();
		return true;
	}
	// Up or down: the nearest picture in the next row that way.
	const [x, y] = [from.box.left + from.box.width / 2, from.box.top + from.box.height / 2];
	const next = all
		.filter((one) => (one.box.top + one.box.height / 2 - y) * dy > from.box.height / 2)
		.map((one) => ({ one: one.one, far: Math.abs(one.box.top + one.box.height / 2 - y) * 3 + Math.abs(one.box.left + one.box.width / 2 - x) }))
		.sort((a, b) => a.far - b.far)[0];
	if (next) next.one.focus();
	else if (dy < 0) tablist.querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`)?.focus();
	return true;
};

// ── Dragging: a part from the picker onto a place of the bar, one place onto another, or off the bar to empty it ─────
let dragged = false;
let drag: { from: { part: string; style?: number } | { slot: number }; x: number; y: number; ghost: HTMLImageElement | null; src: string } | null = null;
const dragStart = (event: PointerEvent) => {
	if (!pickerOpen() || event.button !== 0) return;
	const on = (event.target as Element).closest<HTMLElement>("[data-part], [data-slot]");
	if (!on) return;
	const src = on.querySelector("img")?.getAttribute("src") ?? "";
	if (!src) return;
	drag = { from: on.dataset.part ? { part: on.dataset.part, ...(on.dataset.style === undefined ? {} : { style: Number(on.dataset.style) }) } : { slot: Number(on.dataset.slot) }, x: event.clientX, y: event.clientY, ghost: null, src };
	dragged = false;
};
sheet.addEventListener("pointerdown", dragStart);
row.addEventListener("pointerdown", dragStart);
addEventListener("pointermove", (event) => {
	if (!drag) return;
	if (!drag.ghost) {
		if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 8) return;
		drag.ghost = document.createElement("img");
		drag.ghost.className = "hotbar-drag";
		drag.ghost.alt = "";
		drag.ghost.src = drag.src;
		body.append(drag.ghost);
		dragged = true;
	}
	drag.ghost.style.translate = `${event.clientX}px ${event.clientY}px`;
	const over = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-slot]");
	for (const slot of slots) slot.button.toggleAttribute("data-over", slot.button === over);
});
const dragEnd = (event: PointerEvent) => {
	const was = drag;
	drag = null;
	for (const slot of slots) slot.button.removeAttribute("data-over");
	if (!was?.ghost) return;
	was.ghost.remove();
	// The click that ends a drag is the drag's, not a pick.
	window.setTimeout(() => (dragged = false), 0);
	const game = app.game;
	const over = event.type === "pointerup" ? document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-slot]") : null;
	if (!game) return;
	if ("part" in was.from) {
		if (over) give(Number(over.dataset.slot), was.from.part, was.from.style);
		return;
	}
	if (over) game.barSwap(was.from.slot, Number(over.dataset.slot));
	else if (event.type === "pointerup" && !document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-hotbar]")) game.barSet(was.from.slot, null);
	audio.ui();
};
addEventListener("pointerup", dragEnd);
addEventListener("pointercancel", dragEnd);
