/**
 * The inventory (I, or B, or the corner's Bag): a window in the middle of the scene with tabs along its top. Bag
 * shows what is carried in slots, what is stowed on the raft, what is worn and what is held; each tab after it is a
 * branch of what can be made, as cards that are ready, made, or waiting on something. Picking a slot or a card says
 * more about it beside the grid, with what can be done with it here: eat, wear, hold, make.
 *
 * Tab and Shift+Tab step through the tabs, the arrows walk the slots, Enter does what the picked thing's first button
 * does, and I (or B, or Escape) shuts it. A card that is ready is made by a double click too.
 */
import type { ItemId } from "../game/survive";
import { $, app, audio, esc, keys } from "./app";
import { kitOf, type TechNode, techOf } from "./fake";
import { signOf } from "./glyphs";
import { onSheet, sheet, sheetOpen } from "./sheets";
import { tour } from "./tour";
import "./pack.css";

const el = $("[data-pack]");
const tabsEl = $("[data-pack-tabs]");
const mainEl = $("[data-pack-main]");
const sideEl = $("[data-pack-side]");

/** "bag", or a branch of the tree. */
let tab = "bag";
/** What is picked: `item:wood`, `can:n`, `worn:Head`, `spare:id`, `tool:id`, `fit:id`, or a node of the tree by its id. */
let picked: string | null = null;
/** Whether only what can be made now is shown. */
let only = false;
let built = "";

// ── Signs: one small line drawing to each thing, stroked with a round pen (as glyphs.ts's) ─────────────────────────
const ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
const ROCK = "M-8 4.5L-6.5-3.5L-.5-7L7-3.5L8.5 4L2.5 7.5L-5 7.5Z";
const ITEM_SIGNS: Record<ItemId, string> = {
	wood: `M-9-3.5H6.5M-9 3.5H6.5M-9-3.5V3.5${ring(6.5, 0, 3.5)}${ring(6.5, 0, 1.2)}M-5-3.5L-3-1.5M-2 3.5L0 1.5`,
	scrap: "M-8-1.5L-1.5-8L1.5-5L-5 1.5ZM-1 2.5L5.5-4L8.5-1L2 5.5ZM-6.5 4.5L-3 8M2-8.5L4-6.5",
	stone: ROCK,
	shell: "M-8.5 2Q-8.5-8.5 0-8.5Q8.5-8.5 8.5 2L4 6H-4ZM0-8.5V6M-4.6-7L-2 6M4.6-7L2 6M-3.5 6V8.5H3.5V6",
	kelp: "M0 9.5Q-4.5 4.5 0 0Q4.5-4.5 0-9.5M0 9.5Q4.5 6 7 1.5M0 3Q-5.5 1.5-7-3M2 -3Q6-4 7.5-7.5",
	ore: `${ROCK}M-3-1.5L-1.5-2.5M2.5 1L4 .5M-1 3.5L.5 3`,
	pearl: `${ring(0, 1, 6.5)}M-3.2-1.6Q-2-4 .8-4`,
	gem: "M-8.5-2L-4.5-7.5H4.5L8.5-2L0 8.5ZM-8.5-2H8.5M-4.5-7.5L-2-2L0 8.5L2-2L4.5-7.5",
	fish: "M-9.5 0Q-3-6.5 4-2L9.5-6.5V6.5L4 2Q-3 6.5-9.5 0ZM-5.5-1V-.9",
	fruit: `${ring(0, 1.5, 6.5)}M0-5Q0-8 2-9.5M0-5Q3.5-8.5 6.5-6.5`,
};
const SLOT_SIGNS: Record<string, string> = {
	Head: "M-7 3Q-7-7 0-7Q7-7 7 3ZM-9.5 3H9.5",
	Face: "M-8-4.5H8V.5Q8 5 4.5 5H3L1 2H-1L-3 5H-4.5Q-8 5-8 .5Z",
	Body: "M-4-8L-8-4.5L-5.5-1.5V8H5.5V-1.5L8-4.5L4-8Q0-4.5-4-8Z",
	Chest: "M-4-8L-8-4.5L-5.5-1.5V8H5.5V-1.5L8-4.5L4-8Q0-4.5-4-8ZM-5.5 2H5.5",
	Back: "M-6-7H6V8H-6ZM-6-2H6M-3-7V-9H3V-7",
	Legs: "M-6-8H6L5 8H1.5L0-2L-1.5 8H-5Z",
	Feet: "M-2.6-9.2H2.6L8 7.4L0 3.6L-8 7.4Z",
	Hands: "M-5 8V-1L-7-5M-2 -1V-8M1-1V-8.5M4-1V-7M-5 8H5V-2",
};
const PLAIN = "M0-8.5L8.5 0L0 8.5L-8.5 0Z";
const BOAT = "M-9.8 1.6L-6.6 6.8H6.6L9.8 1.6ZM-3.6 1.6V-4.6H3.6V1.6";
const CAN = "M-6-6H6V9H-6ZM-6-6L-3-9H3M-3-9V-6M-2 0H2";
const BAG = "M-7.5-4H7.5L6.5 9H-6.5ZM-3.5-4V-6.5A3.5 3.5 0 0 1 3.5-6.5V-4";
const LOCK = "M-5-1H5V8H-5ZM-3-1V-4A3 3 0 0 1 3-4V-1";
const TICK = "M-6 0L-2 4.5L6.5-5";
/** The colour each thing is drawn in: wood is brown, kelp green, a gem sea-blue; and each branch of what is made its own. */
const TINTS: Record<string, string> = {
	wood: "oklch(0.74 0.1 65)",
	scrap: "oklch(0.8 0.03 240)",
	stone: "oklch(0.76 0.02 90)",
	shell: "oklch(0.84 0.08 20)",
	kelp: "oklch(0.8 0.15 145)",
	ore: "oklch(0.76 0.14 50)",
	pearl: "oklch(0.95 0.02 300)",
	gem: "oklch(0.84 0.13 200)",
	fish: "oklch(0.8 0.1 235)",
	fruit: "oklch(0.76 0.17 25)",
	can: "oklch(0.82 0.14 95)",
	Water: "oklch(0.82 0.11 210)",
	Land: "oklch(0.82 0.14 140)",
	Boat: "oklch(0.83 0.12 75)",
	Air: "oklch(0.86 0.07 250)",
	Building: "oklch(0.84 0.07 60)",
	People: "oklch(0.82 0.1 10)",
};
const tintOf = (id: string) => TINTS[id] ?? "oklch(0.86 0.03 240)";
const sign = (path: string, tint = "") => `<svg viewBox="-11 -11 22 22" aria-hidden="true"${tint ? ` style="--tint:${tint}"` : ""}><path d="${path}" /></svg>`;
const itemSign = (id: string) => sign(ITEM_SIGNS[id as ItemId] ?? PLAIN, tintOf(id));

/** Whether a workbench is to hand, where things are made: the game says, and an older game is taken at its word. */
const atBench = () => {
	const game = app.game as (typeof app.game & { benchNear?: () => boolean }) | null;
	return game?.benchNear?.() ?? true;
};

// ── The tabs ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const tabsOf = () => {
	const tech = techOf(app.game);
	return ["bag", ...(tech?.branches ?? [])];
};
const tabsHtml = () => {
	const tech = techOf(app.game);
	const branches = tech?.branches ?? [];
	const ready = (branch: string) => tech?.nodes.filter((node) => node.branch === branch && node.can).length ?? 0;
	const button = (id: string, label: string, path: string, count = 0) =>
		`<button type="button" role="tab" data-tab="${esc(id)}" aria-selected="${tab === id}" title="${esc(label)}" style="--tint:${tintOf(id)}">${sign(path)}<span>${esc(label)}</span>${count ? `<i title="${count} ready to make">${count}</i>` : ""}</button>`;
	return `${button("bag", "Bag", BAG)}${branches.length ? `<span class="pack-make">Make</span>${branches.map((branch) => button(branch, branch, signOf("", branch), ready(branch))).join("")}` : ""}`;
};

// ── Bag ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
type Bag = ReturnType<NonNullable<typeof app.game>["bag"]>;
type KitNow = NonNullable<ReturnType<typeof kitOf>>;
const tile = (key: string, icon: string, name: string, count: string | number, extra = "", attrs = "") =>
	`<button type="button" class="pack-slot" data-pick="${esc(key)}" aria-pressed="${picked === key}" title="${esc(name)}" aria-label="${esc(count !== "" ? `${name}: ${count}` : name)}" ${attrs}>${icon}<span class="pack-name">${esc(name)}</span>${count !== "" ? `<b>${esc(String(count))}</b>` : ""}${extra}</button>`;
const wear = (left: number) => `<span class="pack-wear" role="img" aria-label="${Math.round(left * 100)}% left"><i style="width:${Math.round(Math.min(1, Math.max(0, left)) * 100)}%"></i></span>`;

/** Where each thing worn sits about the figure: [row, column], the figure standing in the middle column. */
const DOLL: Record<string, [number, number]> = { Head: [1, 1], Face: [1, 3], Body: [2, 1], Chest: [2, 3], Legs: [3, 1], Back: [3, 3], Feet: [4, 1], Hands: [4, 3] };
const FIGURE = `<svg class="pack-figure" viewBox="0 0 60 150" aria-hidden="true"><path d="M30 6a11 11 0 1 0 .01 0ZM18 34H42Q50 34 52 44L56 78H48L45 54V92L43 144H33L30 100L27 144H17L15 92V54L12 78H4L8 44Q10 34 18 34Z" /></svg>`;

const bagMain = (bag: Bag, kit: KitNow | null) => {
	const carried = bag.rows.filter((row) => row.carried > 0);
	const slots = [...carried.map((row) => tile(`item:${row.id}`, itemSign(row.id), row.label, row.carried, "", `style="--tint:${tintOf(row.id)}"`)), ...bag.cans.map((can, n) => tile(`can:${n}`, sign(CAN, tintOf("can")), can.label, can.n, "", `style="--tint:${tintOf("can")}"`))];
	const empty = Math.max(0, Math.max(12, Math.ceil(slots.length / 6) * 6) - slots.length);
	const stowed = bag.rows.filter((row) => row.stored > 0);
	const full = bag.limit ? bag.count / bag.limit : 0;
	const worn = kit
		? `<section class="pack-group pack-doll-box">
				<h3>Worn</h3>
				<div class="pack-doll">${FIGURE}${kit.worn
					.map((slot) => {
						const at = DOLL[slot.slot];
						return tile(`worn:${slot.slot}`, sign(SLOT_SIGNS[slot.slot] ?? PLAIN), slot.id ? slot.name : slot.slot, "", "", `${slot.id ? "data-on" : "data-bare"}${at ? ` style="grid-area:${at[0]} / ${at[1]}"` : ""}`);
					})
					.join("")}</div>
				${kit.spare?.length ? `<h3>Spare</h3><div class="pack-grid pack-small">${kit.spare.map((gear) => tile(`spare:${gear.id}`, sign(SLOT_SIGNS[gear.slot] ?? PLAIN), gear.name, "")).join("")}</div>` : ""}
			</section>`
		: "";
	return `${worn}<div class="pack-stacks">
		<section class="pack-group">
			<h3>Carried <small>${bag.count} / ${bag.limit}</small><span class="pack-fill" role="img" aria-label="${bag.count} of ${bag.limit}"><i style="width:${Math.round(Math.min(1, full) * 100)}%" ${full >= 1 ? "data-full" : ""}></i></span></h3>
			<div class="pack-grid">${slots.join("")}${'<span class="pack-slot" data-empty></span>'.repeat(empty)}</div>
		</section>
		${stowed.length ? `<section class="pack-group"><h3>On the raft <small>${bag.stored}</small></h3><div class="pack-grid pack-small">${stowed.map((row) => tile(`item:${row.id}`, itemSign(row.id), row.label, row.stored, "", `data-stowed style="--tint:${tintOf(row.id)}"`)).join("")}</div></section>` : ""}
		${
			kit
				? `<section class="pack-group"><h3>Tools</h3>${kit.tools.length ? `<div class="pack-grid pack-small">${kit.tools.map((tool) => tile(`tool:${tool.id}`, sign(signOf(tool.id)), tool.name, tool.left > 1 ? Math.round(tool.left) : "", `${tool.left <= 1 ? wear(tool.left) : ""}${tool.held ? '<span class="pack-under">In hand</span>' : ""}`, tool.held ? "data-held" : "")).join("")}</div>` : '<p class="pack-note pack-dim">None yet. Make them in the tabs above.</p>'}</section>
				${kit.fittings.length ? `<section class="pack-group"><h3>Boat</h3><div class="pack-grid pack-small">${kit.fittings.map((fit) => tile(`fit:${fit.id}`, sign(signOf(fit.id, "Boat") || BOAT), fit.name, "", "", fit.fitted ? "data-on" : "data-bare")).join("")}</div></section>` : ""}`
				: ""
		}</div>`;
};

const head = (icon: string, name: string, sub = "", tint = "") => `<div class="pack-head"${tint ? ` style="--tint:${tint}"` : ""}>${icon}<div><h3>${esc(name)}</h3>${sub ? `<p>${esc(sub)}</p>` : ""}</div></div>`;
const bagSide = (bag: Bag, kit: KitNow | null) => {
	const [kind, id] = picked ? [picked.slice(0, picked.indexOf(":")), picked.slice(picked.indexOf(":") + 1)] : ["", ""];
	const act = (attrs: string, label: string, off = false, key = "") => `<button type="button" class="pack-act" ${attrs} ${off ? "disabled" : ""}>${esc(label)}${key ? ` <kbd>${esc(key)}</kbd>` : ""}</button>`;
	const stat = (label: string, value: string | number) => `<div><dt>${esc(label)}</dt><dd>${esc(String(value))}</dd></div>`;
	if (kind === "item") {
		const row = bag.rows.find((one) => one.id === id);
		if (row) {
			const canEat = row.food > 0 && (row.carried > 0 || (bag.harbour && row.stored > 0));
			return `${head(itemSign(row.id), row.label, row.food ? "Food" : "Material", tintOf(row.id))}
				<dl class="pack-stats">${stat("Carried", row.carried)}${stat("On the raft", row.stored)}${row.food ? stat("Feeds", row.food) : ""}</dl>
				<div class="pack-acts">${row.food ? act(`data-do="eat" data-item="${esc(row.id)}" data-primary data-go`, "Eat", !canEat, "Enter") : ""}${bag.harbour && bag.count ? act('data-do="stow"', "Stow the bag", false, keys.name("stow")) : ""}</div>`;
		}
	}
	if (kind === "can") {
		const can = bag.cans[Number(id)];
		if (can) return `${head(sign(CAN, tintOf("can")), can.label, "Fuel", tintOf("can"))}<p class="pack-note">Pour it into the tank at the helm (${esc(keys.name("feed"))}).</p>`;
	}
	if (kit && kind === "worn") {
		const slot = kit.worn.find((one) => one.slot === id);
		if (slot) return `${head(sign(SLOT_SIGNS[slot.slot] ?? PLAIN), slot.id ? slot.name : "Nothing worn", slot.slot)}${slot.does ? `<p class="pack-gives">${esc(slot.does)}</p>` : ""}<div class="pack-acts">${slot.id ? act(`data-wear="${esc(slot.id)}" data-on="0" data-primary`, "Take off", false, "Enter") : ""}</div>${slot.id ? "" : '<p class="pack-note pack-dim">Make something to wear in the tabs above.</p>'}`;
	}
	if (kit && kind === "spare") {
		const gear = kit.spare?.find((one) => one.id === id);
		if (gear) return `${head(sign(SLOT_SIGNS[gear.slot] ?? PLAIN), gear.name, `${gear.slot} · spare`)}${gear.does ? `<p class="pack-gives">${esc(gear.does)}</p>` : ""}<div class="pack-acts">${act(`data-wear="${esc(gear.id)}" data-on="1" data-primary data-go`, "Wear", false, "Enter")}</div>`;
	}
	if (kit && kind === "tool") {
		const tool = kit.tools.find((one) => one.id === id);
		if (tool) return `${head(sign(signOf(tool.id)), tool.name, tool.held ? "In hand" : "Tool")}${tool.left <= 1 ? wear(tool.left) : ""}<p class="pack-gives">${esc(tool.does)}</p><div class="pack-acts">${act(`data-hold="${tool.held ? "" : esc(tool.id)}" data-primary ${tool.held ? "" : "data-go"}`, tool.held ? "Put away" : "Hold", false, "Enter")}</div>`;
	}
	if (kit && kind === "fit") {
		const fit = kit.fittings.find((one) => one.id === id);
		if (fit) return `${head(sign(signOf(fit.id, "Boat")), fit.name, fit.fitted ? "Fitted" : "Not fitted", tintOf("Boat"))}<p class="pack-gives">${esc(fit.does)}</p>${fit.fitted ? "" : '<p class="pack-note pack-dim">Made in the Boat tab, at a workbench.</p>'}`;
	}
	return `${head(sign(BAG), bag.name, "Your bag")}
		<dl class="pack-stats">${stat("Carried", `${bag.count} / ${bag.limit}`)}${stat("On the raft", bag.stored)}${bag.quayFuel ? stat("Fuel", bag.quayFuel) : ""}</dl>
		<div class="pack-acts">${bag.harbour && bag.count ? act('data-do="stow" data-primary data-go', "Stow the bag", false, "Enter") : ""}</div>
		<p class="pack-note pack-dim">Half of what is carried is lost with a life. What is stowed is safe.</p>`;
};

// ── Make ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const ORDER = { open: 0, owned: 1, locked: 2 } as const;
const stateOf = (node: TechNode) => (node.can ? "ready" : node.state === "owned" ? (node.why ? "spent" : "made") : node.state === "open" ? "short" : "locked");
const STATE_SAYS: Record<string, string> = { ready: "Ready", made: "Made", spent: "Make again", short: "Short", locked: "Locked" };
const nodesOf = (branch: string) =>
	(techOf(app.game)?.nodes ?? []).filter((node) => node.branch === branch).sort((a, b) => Number(b.can) - Number(a.can) || ORDER[a.state] - ORDER[b.state] || a.tier - b.tier || a.name.localeCompare(b.name));
const shown = (branch: string) => nodesOf(branch).filter((node) => !only || node.can);
/** What a thing costs, as a chip to each ingredient: its sign, and how much is to hand of how much it takes. */
const chips = (node: TechNode) =>
	node.bill
		? node.bill.length
			? node.bill.map((part) => `<span class="pack-chip" style="--tint:${tintOf(part.id)}" ${part.have >= part.need ? "data-ok" : ""} title="${esc(part.label)}: ${part.have} of ${part.need}">${itemSign(part.id)}${part.need}</span>`).join("")
			: '<span class="pack-chip" data-ok>Free</span>'
		: `<span class="pack-cost">${esc(node.cost || "Free")}</span>`;
const makeMain = (branch: string) => {
	const all = nodesOf(branch);
	if (!all.length) return '<p class="pack-note">Nothing to make here yet.</p>';
	const nodes = shown(branch);
	const made = all.filter((node) => node.state === "owned").length;
	const bag = app.game?.bag();
	const stock = bag?.rows.filter((row) => row.carried + row.stored > 0) ?? [];
	return `<div class="pack-bar" style="--tint:${tintOf(branch)}">
			<h3>${esc(branch)} <small>${made} / ${all.length} made</small><span class="pack-fill"><i style="width:${Math.round((made / all.length) * 100)}%"></i></span></h3>
			<button type="button" class="pack-only" data-only aria-pressed="${only}">Can make now</button>
		</div>
		${
			nodes.length
				? `<div class="pack-cards" style="--tint:${tintOf(branch)}">${nodes
						.map((node) => {
							const state = stateOf(node);
							const mark = state === "made" ? sign(TICK) : state === "locked" ? sign(LOCK) : "";
							return `<button type="button" class="pack-card" data-pick="${esc(node.id)}" data-state="${state}" aria-pressed="${picked === node.id}" title="${esc(`${node.name}: ${STATE_SAYS[state]}`)}"><span class="pack-art">${sign(signOf(node.id, node.branch))}</span><span class="pack-name">${esc(node.name)}</span><span class="pack-chips">${state === "made" ? '<span class="pack-cost">Made</span>' : chips(node)}</span>${mark ? `<span class="pack-mark">${mark}</span>` : ""}</button>`;
						})
						.join("")}</div>`
				: '<p class="pack-note">Nothing here can be made right now. Gather more, or turn the filter off.</p>'
		}
		<div class="pack-stock" aria-label="What you have">${stock.length ? stock.map((row) => `<span class="pack-chip" style="--tint:${tintOf(row.id)}" title="${esc(row.label)}: ${row.carried} carried, ${row.stored} on the raft">${itemSign(row.id)}${row.carried + row.stored}</span>`).join("") : '<span class="pack-note pack-dim">No materials yet</span>'}</div>`;
};
const makeSide = (branch: string) => {
	const tech = techOf(app.game);
	const node = tech?.nodes.find((one) => one.id === picked && one.branch === branch);
	if (!tech || !node) return '<p class="pack-note pack-dim">Pick something to make.</p>';
	const state = stateOf(node);
	const name = (id: string) => tech.nodes.find((one) => one.id === id)?.name ?? id;
	const bench = atBench();
	const lacks = node.needs.filter((id) => tech.nodes.find((one) => one.id === id)?.state !== "owned");
	const say = node.can ? (bench ? "" : "Stand beside a workbench to make it") : state === "made" ? "" : node.why;
	return `${head(sign(signOf(node.id, node.branch)), node.name, `${node.branch} · ${STATE_SAYS[state] ?? ""}`, tintOf(node.branch))}
		${node.gives.length ? `<ul class="pack-gives">${node.gives.map((one) => `<li>${esc(one)}</li>`).join("")}</ul>` : ""}
		${
			state === "made"
				? ""
				: node.bill
					? node.bill.length
						? `<div class="pack-bill"><h3>Takes</h3>${node.bill.map((part) => `<div class="pack-part" style="--tint:${tintOf(part.id)}" ${part.have >= part.need ? "data-ok" : ""}>${itemSign(part.id)}<span>${esc(part.label)}</span><b>${Math.min(part.have, 999)} / ${part.need}</b><span class="pack-fill"><i style="width:${Math.round(Math.min(1, part.have / part.need) * 100)}%"></i></span></div>`).join("")}</div>`
						: ""
					: `<dl class="pack-stats"><div><dt>Costs</dt><dd>${esc(node.cost || "Nothing")}</dd></div></dl>`
		}
		${lacks.length ? `<div class="pack-bill"><h3>Make first</h3>${lacks.map((id) => `<button type="button" class="pack-need" data-jump="${esc(id)}">${sign(LOCK)}${esc(name(id))}</button>`).join("")}</div>` : ""}
		${say && !lacks.length ? `<p class="pack-why" ${node.can && !bench ? "" : "data-bad"}>${esc(say)}</p>` : ""}
		<div class="pack-acts">${state === "made" ? `<p class="pack-done">${sign(TICK)}Made: it is yours</p>` : `<button type="button" class="pack-act pack-go" data-make="${esc(node.id)}" data-primary ${node.can && bench ? "" : "disabled"}>${state === "spent" ? "Make another" : "Make"} <kbd>Enter</kbd></button>`}</div>`;
};

// ── Drawing it ───────────────────────────────────────────────────────────────────────────────────────────────────────
const paint = () => {
	const game = app.game;
	if (!game || el.hidden) return;
	if (!tabsOf().includes(tab)) tab = "bag";
	const bag = game.bag();
	const kit = kitOf(game);
	// Nothing picked, or what was picked has gone: the first thing that can be made, or nothing.
	if (tab !== "bag" && !shown(tab).some((node) => node.id === picked)) picked = (shown(tab).find((node) => node.can) ?? shown(tab)[0])?.id ?? null;
	const html = [tabsHtml(), tab === "bag" ? bagMain(bag, kit) : makeMain(tab), tab === "bag" ? bagSide(bag, kit) : makeSide(tab)];
	const key = html.join("\u0000");
	if (key === built) return;
	built = key;
	const kept = document.activeElement instanceof HTMLElement && el.contains(document.activeElement) ? { ...document.activeElement.dataset } : null;
	tabsEl.innerHTML = html[0]!;
	mainEl.innerHTML = html[1]!;
	sideEl.innerHTML = html[2]!;
	mainEl.dataset.tab = tab === "bag" ? "bag" : "make";
	if (kept) {
		const [name, value] = Object.entries(kept).find(([k]) => ["pick", "tab", "make", "do", "wear", "hold", "only", "jump"].includes(k)) ?? [];
		if (name) el.querySelector<HTMLElement>(`[data-${name}="${CSS.escape(value ?? "")}"]`)?.focus({ preventScroll: true });
	}
};
const go = (to: string) => {
	if (to === tab) return;
	tab = to;
	picked = null;
	audio.ui();
	paint();
	tabsEl.querySelector<HTMLElement>(`[data-tab="${CSS.escape(to)}"]`)?.focus({ preventScroll: true });
};

/** Opens the inventory (on a tab, if one is named), or shuts it when it is up. */
export const togglePack = (to?: string) => {
	if (sheetOpen() === "pack") return sheet(null);
	if (to) {
		tab = to;
		picked = null;
	}
	sheet("pack");
};
export const packOpen = () => sheetOpen() === "pack";

const make = (id: string) => {
	const tech = techOf(app.game);
	if (!tech) return;
	tech.learn(id);
	built = "";
	paint();
};

el.addEventListener("click", (event) => {
	const target = event.target as Element;
	const tabButton = target.closest<HTMLElement>("[data-tab]");
	if (tabButton) return go(tabButton.dataset.tab!);
	const pick = target.closest<HTMLElement>("[data-pick]");
	if (pick) {
		picked = pick.dataset.pick ?? null;
		audio.ui();
		paint();
		return;
	}
	const button = target.closest<HTMLButtonElement>("button");
	if (button?.dataset.only !== undefined) {
		only = !only;
		audio.ui();
		return paint();
	}
	// A thing that must be made first: over to it, on whichever tab it is.
	if (button?.dataset.jump) {
		const to = techOf(app.game)?.nodes.find((one) => one.id === button.dataset.jump);
		if (!to) return;
		tab = to.branch;
		only = false;
		picked = to.id;
		audio.ui();
		return paint();
	}
	const game = app.game;
	if (!button || !game || button.disabled) return;
	const { make: node, do: what, item, wear: gear, on, hold } = button.dataset;
	if (node) return make(node);
	if (what === "stow") game.act("stow");
	else if (what === "eat" && item) game.useItem(item as ItemId, "eat");
	else if (gear) kitOf(game)?.wearItem(gear, on === "1");
	else if (hold !== undefined) kitOf(game)?.holdTool(hold || null);
	else return;
	audio.ui();
	built = "";
	paint();
});
// A card that is ready is made by a double click.
el.addEventListener("dblclick", (event) => {
	const card = (event.target as Element).closest<HTMLElement>(".pack-card[data-state='ready'], .pack-card[data-state='spent']");
	if (card?.dataset.pick && atBench()) make(card.dataset.pick);
});

/** The slots and cards as they are drawn, and the one nearest the picked one in a direction. */
const cells = () => [...mainEl.querySelectorAll<HTMLElement>("[data-pick]")];
const nearest = (list: HTMLElement[], from: HTMLElement, dx: number, dy: number) => {
	const mid = (one: HTMLElement) => {
		const box = one.getBoundingClientRect();
		return [box.left + box.width / 2, box.top + box.height / 2] as const;
	};
	const [x, y] = mid(from);
	let [best, least] = [null as HTMLElement | null, Infinity];
	for (const one of list) {
		if (one === from) continue;
		const [ox, oy] = mid(one);
		const [along, across] = dx ? [(ox - x) * dx, Math.abs(oy - y)] : [(oy - y) * dy, Math.abs(ox - x)];
		if (along < 4) continue;
		const far = along + across * 3;
		if (far < least) [best, least] = [one, far];
	}
	return best;
};
addEventListener(
	"keydown",
	(event) => {
		if (!packOpen() || event.metaKey || event.ctrlKey || event.altKey) return;
		const stop = () => {
			event.preventDefault();
			event.stopImmediatePropagation();
		};
		// Its own key, or the bag's, shuts it again.
		if (!event.repeat && (event.code === keys.code("pack") || event.code === keys.code("bag"))) {
			stop();
			return sheet(null);
		}
		if (event.key === "Tab") {
			stop();
			const all = tabsOf();
			return go(all[(all.indexOf(tab) + (event.shiftKey ? all.length - 1 : 1)) % all.length]!);
		}
		const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[event.key];
		if (step) {
			stop();
			const list = cells();
			if (!list.length) return;
			const from = list.find((one) => one.dataset.pick === picked);
			const next = from ? (nearest(list, from, step[0], step[1]) ?? from) : list[0]!;
			picked = next.dataset.pick ?? null;
			paint();
			mainEl.querySelector<HTMLElement>(`[data-pick="${CSS.escape(picked ?? "")}"]`)?.focus({ preventScroll: false });
			return;
		}
		if (event.key === "Enter" && !event.repeat) {
			const primary = sideEl.querySelector<HTMLButtonElement>("[data-primary]:not([disabled])");
			if (primary) {
				stop();
				primary.click();
			}
		}
	},
	true,
);

onSheet("pack", (open) => {
	$("[data-bag-open]").setAttribute("aria-expanded", String(open));
	if (!open) return;
	built = "";
	paint();
	tour.did("bag");
});
$("[data-bag-open]").addEventListener("click", () => {
	audio.ui();
	togglePack("bag");
});
app.bagToggle = () => togglePack("bag");
setInterval(paint, 300);
