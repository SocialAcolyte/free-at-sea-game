/**
 * The Supplier: call him up and his list comes with him, sorted into a few groups, one group out at a time. Every
 * item carries its price; what is locked says the tier it waits for, what cannot be paid for is dimmed, and the item
 * in hand (or under the pointer) is written out beside him: what it does, what it takes, what is missing.
 */
import { TIER_NAMES } from "../game/tiers";
import { face } from "../game/faces";
import { SUPPLIER } from "../game/game";
import { SEABED, type SeabedId } from "../game/seabed";
import { type BuildId, BUILDS, type PlatformId, PLATFORMS } from "../game/world";
import { $, $$, app, audio, body } from "./app";
import { ui } from "./hud";
import { tour } from "./tour";

type ToolId = BuildId | PlatformId | SeabedId | "clear" | "upgrade" | "upper" | "lower" | "dome";

const GROUPS: { id: string; label: string; ids: string[] }[] = [
	{ id: "platforms", label: "Platforms", ids: ["flotation", "street", "dock", "upper", "lower", "dome"] },
	{ id: "homes", label: "Homes", ids: ["house", "farm", "fish", "greenhouse"] },
	{ id: "power", label: "Power", ids: ["solar", "wind", "tidal"] },
	{ id: "industry", label: "Industry", ids: ["mine", "factory", "port", "drones", "market"] },
	{ id: "public", label: "Public", ids: ["grass", "school", "clinic", "hall", "comms", "lighthouse", "aquarium", "station"] },
	{ id: "sea", label: "Seabed", ids: SEABED.map((kind) => kind.id) },
	{ id: "work", label: "Work", ids: ["upgrade", "clear"] },
];

const build = $("[data-build]");
const word = $<HTMLButtonElement>("[data-supplier]");
const hand = $("[data-hand]");
const tabs = document.createElement("div");
tabs.className = "tabs";
tabs.setAttribute("role", "tablist");
tabs.setAttribute("aria-label", "Groups");
const shelf = document.createElement("div");
shelf.className = "shelf";
build.append(tabs, shelf);
$("[data-supplier-face]").innerHTML = face(SUPPLIER, "fine");

let map = "";
let peeked: string | null = null;

const items = () => $$<HTMLButtonElement>("button[data-id]", build);
const inHand = () => items().find((button) => button.getAttribute("aria-pressed") === "true")?.dataset.id ?? null;
const off = (button: HTMLButtonElement) => {
	const { only, layer } = button.dataset;
	const below = body.hasAttribute("data-below");
	return (only !== undefined && only !== map) || (layer !== undefined && (layer === "deep") !== below);
};

/** Puts away whatever is in hand. */
export const putAway = () => {
	for (const other of items()) other.setAttribute("aria-pressed", "false");
	app.game?.setTool(null);
	write();
};

/**
 * One of his builds taken in hand without his list out: picked from the parts picker's Town group by somebody on
 * their feet, who sets it down with a click on the deck they look at. Nothing, where it is not on sale here.
 */
export const holdBuild = (id: string) => {
	const button = items().find((one) => one.dataset.id === id);
	putAway();
	if (!button || button.hidden) return false;
	button.setAttribute("aria-pressed", "true");
	app.game?.setTool(id as ToolId);
	write();
	return true;
};

/** Which group is out; with none asked for, the one holding what is in hand, else the first with anything in it. */
const pick = (group?: string) => {
	const open = $$<HTMLElement>("[data-group]", shelf).filter((each) => !each.hasAttribute("data-empty"));
	const held = inHand();
	const want = group ?? build.dataset.group ?? "";
	const to = open.find((each) => each.dataset.group === want) ?? open.find((each) => held && each.querySelector(`[data-id="${held}"]`)) ?? open[0];
	build.dataset.group = to?.dataset.group ?? "";
	for (const each of $$<HTMLElement>("[data-group]", shelf)) each.hidden = each !== to;
	for (const tab of $$<HTMLButtonElement>("[data-tab]", tabs)) tab.setAttribute("aria-selected", String(tab.dataset.tab === build.dataset.group));
};

/** Hides what this climate or this side of the water does not sell, and the groups left with nothing in them. */
export const stock = (climate?: string) => {
	if (climate !== undefined) map = climate;
	for (const button of items()) button.hidden = off(button);
	for (const group of $$<HTMLElement>("[data-group]", shelf)) {
		const kept = $$<HTMLButtonElement>("button[data-id]", group).filter((button) => !button.hidden);
		group.toggleAttribute("data-empty", kept.length === 0);
		const tab = tabs.querySelector<HTMLButtonElement>(`[data-tab="${group.dataset.group}"]`);
		if (!tab) continue;
		tab.hidden = kept.length === 0;
		// A group with everything in it still locked says the first tier that opens any of it.
		const shut = kept.length > 0 && kept.every((button) => button.hasAttribute("data-locked"));
		const tiers = kept.map((button) => (TIER_NAMES as readonly string[]).indexOf(button.querySelector("b")?.textContent ?? "")).filter((at) => at > 0);
		tab.toggleAttribute("data-locked", shut);
		const note = tab.querySelector("small");
		if (note) note.textContent = shut ? (tiers.length ? (TIER_NAMES[Math.min(...tiers)] ?? "Locked") : "Locked") : "";
	}
	pick();
	write();
};

/** What a bill is short of, against what is carried and stowed. */
const missing = (bill: string) => {
	const game = app.game;
	if (!game) return "";
	const rows = game.bag().rows;
	const short = bill
		.split("·")
		.map((part) => /^\s*(\d+)\s+(.+?)\s*$/.exec(part))
		.flatMap((found) => {
			if (!found) return [];
			const [, n, name] = found;
			const row = rows.find((each) => each.label.toLowerCase() === (name ?? "").toLowerCase());
			const lack = Number(n) - ((row?.carried ?? 0) + (row?.stored ?? 0));
			return lack > 0 ? [`${lack} ${name}`] : [];
		});
	return short.length ? `Missing ${short.join(" · ")}` : "";
};

/** Writes out the item under the pointer, or else the one in hand. */
const write = () => {
	const id = peeked ?? inHand();
	const game = app.game;
	const button = id ? build.querySelector<HTMLButtonElement>(`button[data-id="${id}"]`) : null;
	const told = id && game && body.hasAttribute("data-shop") && button ? game.describe(id as ToolId) : null;
	hand.toggleAttribute("data-on", told !== null);
	if (!told || !button) return;
	const tag = button.querySelector("b")?.textContent ?? "";
	const credits = Number(build.dataset.credits || NaN);
	const cost = Number(button.dataset.cost || NaN);
	const why = button.hasAttribute("data-locked") ? (tag === "Workbench" ? "Locked: learn it at the workbench" : `Locked until ${tag}`) : !button.hasAttribute("data-dear") ? "" : "Short of credits";
	const key = `${told.title}|${told.lines.join("|")}|${why}|${id === inHand()}`;
	if (hand.dataset.key === key) return;
	hand.dataset.key = key;
	const title = document.createElement("b");
	title.textContent = told.title;
	const state = document.createElement("i");
	state.textContent = id === inHand() ? "In hand" : "";
	title.append(state);
	const warn = document.createElement("span");
	warn.className = "warn";
	warn.textContent = why;
	hand.replaceChildren(
		title,
		...(why ? [warn] : []),
		...told.lines.filter(Boolean).map((line) => {
			const span = document.createElement("span");
			span.textContent = line;
			return span;
		}),
	);
};

export const shop = (open: boolean) => {
	body.toggleAttribute("data-shop", open);
	word.setAttribute("aria-expanded", String(open));
	if (open) {
		audio.babble("fine");
		if (app.game) ui.talk(app.game.supplier("fine"));
		stock();
	} else {
		putAway();
		ui.talk(null);
	}
	write();
};
export const shopOpen = () => body.hasAttribute("data-shop");

word.addEventListener("click", () => shop(!shopOpen()));

// The list, group by group.
const tools: { id: ToolId; label: string; deep?: boolean; only?: string }[] = [...PLATFORMS, { id: "upper", label: "Upper Deck" }, { id: "lower", label: "Lower Deck" }, { id: "dome", label: "Glass Dome" }, ...BUILDS, { id: "upgrade", label: "Upgrade" }, ...SEABED.map((kind) => ({ ...kind, deep: true })), { id: "clear", label: "Clear" }];
const placed = new Set(GROUPS.flatMap((group) => group.ids));
for (const group of [...GROUPS, { id: "more", label: "More", ids: tools.filter((tool) => !placed.has(tool.id)).map((tool) => tool.id) }]) {
	if (!group.ids.length) continue;
	const tab = document.createElement("button");
	tab.type = "button";
	tab.dataset.tab = group.id;
	tab.setAttribute("role", "tab");
	tab.append(group.label, document.createElement("small"));
	tab.addEventListener("click", () => {
		pick(group.id);
		audio.ui();
	});
	tabs.append(tab);
	const row = document.createElement("div");
	row.className = "group";
	row.dataset.group = group.id;
	row.setAttribute("role", "tabpanel");
	row.setAttribute("aria-label", group.label);
	row.hidden = true;
	for (const id of group.ids) {
		const tool = tools.find((each) => each.id === id);
		if (!tool) continue;
		const button = document.createElement("button");
		button.type = "button";
		button.dataset.id = tool.id;
		if (tool.only) button.dataset.only = tool.only;
		// Seabed builds show while looking below, everything else while looking above; Clear does both.
		if (tool.id !== "clear") button.dataset.layer = tool.deep ? "deep" : "top";
		button.setAttribute("aria-pressed", "false");
		const name = document.createElement("span");
		name.textContent = tool.label;
		button.append(name, document.createElement("b"));
		button.addEventListener("click", () => {
			const on = button.getAttribute("aria-pressed") !== "true";
			putAway();
			button.setAttribute("aria-pressed", String(on));
			app.game?.setTool(on ? tool.id : null);
			audio.ui();
			if (on) tour.did("shop");
			write();
		});
		row.append(button);
	}
	shelf.append(row);
}

// Pointing at an item, or reaching it with the keyboard, writes it out; leaving goes back to what is in hand.
const peek = (event: Event) => {
	const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button[data-id]") : null;
	peeked = button?.dataset.id ?? null;
	write();
};
build.addEventListener("pointerover", peek);
build.addEventListener("focusin", peek);
build.addEventListener("pointerleave", () => {
	peeked = null;
	write();
});
build.addEventListener("focusout", () => {
	peeked = null;
	write();
});
// Prices and locks change as the purse and the tier do.
build.addEventListener("priced", () => stock());
