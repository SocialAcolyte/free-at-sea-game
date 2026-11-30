/**
 * The tech tree, drawn as a chart: each thing a small sign in a ring with its name written along the line that leaves
 * it, tiers running left to right, a band of rows to each branch, and a curve from what a thing needs to the thing
 * itself. Owned is a filled ring on a solid line; open is a bright ring on a line that moves; locked is faint and says
 * what it waits for. It pans and zooms like the map, walks by the arrow keys along its lines, and the thing picked is
 * written out beside it with what it gives, what it costs and what is short.
 */
import { $, again, app, audio, calm, esc, touch } from "./app";
import { type TechNode, techOf } from "./fake";
import { signOf } from "./glyphs";
import { selfNow } from "./hud";
import { onSheet, sheetOpen, toggleSheet } from "./sheets";

const NS = "http://www.w3.org/2000/svg";
const el = $("[data-tech]");
const svg = $("[data-tree]") as unknown as SVGSVGElement;
const over = $("[data-tree-over]") as unknown as SVGSVGElement;
const detail = $("[data-tech-node]");

/** The chart's own lengths: a ring's radius, where a name starts and its line ends, a column, a row, the gap between branches. */
const R = 19;
const LABEL = R + 9;
const END = LABEL + 150;
const COL = 250;
const ROW = 54;
const BAND = 36;
const FAN = COL - R - END;

interface Spot {
	node: TechNode;
	x: number;
	y: number;
	up: Spot | null;
	kids: Spot[];
	g: SVGGElement;
	sub: SVGTextElement;
	arc: SVGCircleElement;
}
interface Link {
	from: Spot;
	to: Spot;
	path: SVGPathElement;
	/** The line under a name, from its ring to where its curves leave: `to` is then the same thing as `from`. */
	trunk: boolean;
}

const make = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, into?: Element) => {
	const node = document.createElementNS(NS, tag);
	for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
	into?.append(node);
	return node;
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const world = make("g", { class: "world" }, svg);
const bandsG = make("g", { class: "bands" }, world);
const linksG = make("g", { class: "links" }, world);
const nodesG = make("g", { class: "nodes" }, world);

let spots = new Map<string, Spot>();
let links: Link[] = [];
let box = { x0: 0, y0: 0, x1: 1, y1: 1 };
let shape = "";
let state = "";
let chosen = "";
const view = { x: 0, y: 0, k: 1 };

/** Words cut to a width, as a chart's small notes are: measured, not guessed. */
const ruler = document.createElement("canvas").getContext("2d");
const fit = (text: string, wide: number) => {
	if (!ruler) return text;
	ruler.font = `600 10.5px system-ui, sans-serif`;
	const size = (words: string) => ruler.measureText(words.toUpperCase()).width + words.length * 0.84;
	if (size(text) <= wide) return text;
	let cut = text;
	while (cut.length > 1 && size(`${cut}…`) > wide) cut = cut.slice(0, -1);
	return `${cut.trimEnd()}…`;
};

/** A Mayor's research under way: the seconds left, and the share of it done. */
const doing = (node: TechNode) => {
	const left = /^Under way: (\d+) s/.exec(node.why);
	if (!left) return null;
	const all = Number(/(\d+) s$/.exec(node.cost)?.[1] ?? 0);
	return { left: Number(left[1]), done: all > 0 ? clamp(1 - Number(left[1]) / all, 0, 1) : 0 };
};
/** The small note under a name: nothing once owned; else the seconds left, what it waits for, what is short, or what it costs. */
const noteOf = (node: TechNode) => {
	if (node.state === "owned") return "";
	const under = doing(node);
	if (under) return `${under.left} s`;
	if (node.state === "locked") return node.why || "Locked";
	if (node.why.startsWith("Short") || node.why.startsWith("Costs") || node.why.startsWith("Spent")) return node.why;
	return node.cost || (node.can ? "Ready" : node.why);
};
const wordOf = (node: TechNode) => (node.state === "owned" ? (app.game?.colonist ? "Owned" : "Done") : doing(node) ? "Under way" : node.state === "locked" ? "Locked" : node.can ? "Ready" : "Open");

/**
 * Where everything goes. A branch is a tree of its own, laid out so that no two of its lines cross: each leaf takes
 * the next row, and a thing with leaves sits at the middle of them. A second need, or one in another branch, is only a
 * line.
 */
const build = (branches: string[], nodes: TechNode[]) => {
	bandsG.replaceChildren();
	linksG.replaceChildren();
	nodesG.replaceChildren();
	spots = new Map();
	links = [];
	const tiers = [...new Set(nodes.map((node) => node.tier))].sort((a, b) => a - b);
	for (const node of nodes) {
		const g = make("g", { "data-node": node.id, role: "button", tabindex: -1 }, nodesG);
		make("rect", { class: "hit", x: -R - 6, y: -ROW / 2, width: R + 6 + END, height: ROW }, g);
		make("circle", { class: "beacon", r: R }, g);
		make("circle", { class: "ripple", r: R }, g);
		make("circle", { class: "pick", r: R + 7 }, g);
		make("circle", { class: "disc", r: R }, g);
		const arc = make("circle", { class: "arc", r: R + 3.5, pathLength: 1, transform: "rotate(-90)" }, g);
		make("path", { class: "sign", d: signOf(node.id, node.branch), transform: "scale(1.12)" }, g);
		make("text", { class: "name", x: LABEL, y: -5 }, g).textContent = node.name;
		const sub = make("text", { class: "sub", x: LABEL, y: 12 }, g);
		spots.set(node.id, { node, x: tiers.indexOf(node.tier) * COL, y: 0, up: null, kids: [], g, sub, arc });
	}
	// What a thing hangs from: the first of its needs in its own branch and an earlier tier.
	for (const spot of spots.values()) {
		const up = spot.node.needs.map((id) => spots.get(id)).find((need) => need && need.node.branch === spot.node.branch && need.x < spot.x);
		if (!up) continue;
		spot.up = up;
		up.kids.push(spot);
	}
	let y = 0;
	const place = (spot: Spot): number => {
		if (spot.kids.length === 0) {
			spot.y = y;
			y += ROW;
		} else {
			const at = spot.kids.map(place);
			spot.y = ((at[0] ?? 0) + (at[at.length - 1] ?? 0)) / 2;
		}
		return spot.y;
	};
	const named = [...branches, ...new Set(nodes.map((node) => node.branch).filter((branch) => !branches.includes(branch)))];
	for (const branch of named) {
		const mine = [...spots.values()].filter((spot) => spot.node.branch === branch);
		if (mine.length === 0) continue;
		const top = y;
		for (const root of mine.filter((spot) => !spot.up)) place(root);
		make("text", { class: "branch", x: -R - 30, y: (top + y - ROW) / 2 }, bandsG).textContent = branch;
		y += BAND;
	}
	for (const spot of spots.values()) spot.g.setAttribute("transform", `translate(${spot.x} ${spot.y})`);
	// The lines: one under each name that something hangs from, and a curve from its end to each thing that needs it.
	const trunked = new Set<Spot>();
	for (const to of spots.values())
		for (const id of to.node.needs) {
			const from = spots.get(id);
			if (!from) continue;
			const ahead = to.x > from.x;
			if (ahead && !trunked.has(from)) {
				trunked.add(from);
				links.push({ from, to: from, trunk: true, path: make("path", { d: `M${from.x + R} ${from.y}H${from.x + END}` }, linksG) });
			}
			const [x1, x2] = [from.x + END, from.x + COL - R];
			const d = ahead
				? `M${x1} ${from.y}C${x1 + FAN * 0.55} ${from.y} ${x2 - FAN * 0.55} ${to.y} ${x2} ${to.y}${to.x - R > x2 ? `H${to.x - R}` : ""}`
				: `M${from.x} ${from.y + Math.sign(to.y - from.y || 1) * R}C${from.x} ${(from.y + to.y) / 2} ${to.x - R - 40} ${to.y} ${to.x - R} ${to.y}`;
			links.push({ from, to, trunk: false, path: make("path", { d, ...(from.node.branch === to.node.branch ? {} : { "data-far": "" }) }, linksG) });
		}
	box = { x0: -R - 190, y0: -ROW * 0.8, x1: (tiers.length - 1) * COL + END + 30, y1: y - BAND - ROW + ROW * 0.8 };
	sketch();
};

/** Everything a thing rests on, back to the roots: itself with it. */
const wayTo = (id: string) => {
	const way = new Set<string>();
	const walk = (at: string) => {
		if (way.has(at) || !spots.has(at)) return;
		way.add(at);
		for (const need of spots.get(at)?.node.needs ?? []) walk(need);
	};
	walk(id);
	return way;
};

/** How each thing stands now, written onto what is already drawn: nothing is rebuilt, so nothing that is moving starts again. */
const dress = (nodes: TechNode[]) => {
	const way = wayTo(chosen);
	for (const node of nodes) {
		const spot = spots.get(node.id);
		if (!spot) continue;
		spot.node = node;
		const g = spot.g;
		const under = doing(node);
		g.dataset.state = node.state;
		g.toggleAttribute("data-can", node.can);
		g.toggleAttribute("data-doing", under !== null);
		g.toggleAttribute("data-way", way.has(node.id));
		g.setAttribute("aria-pressed", String(node.id === chosen));
		g.setAttribute("tabindex", node.id === chosen ? "0" : "-1");
		const note = noteOf(node);
		g.setAttribute("aria-label", `${node.name}: ${wordOf(node)}${note && note !== wordOf(node) ? `, ${note}` : ""}`);
		const cut = fit(note, END - LABEL);
		if (spot.sub.textContent !== cut) spot.sub.textContent = cut;
		spot.sub.toggleAttribute("data-short", node.state === "open" && /^(Short|Costs)/.test(node.why));
		spot.arc.style.strokeDasharray = `${under ? under.done.toFixed(3) : 0} 1`;
	}
	for (const link of links) {
		const [from, to] = [link.from.node, link.to.node];
		link.path.dataset.state = from.state !== "owned" ? "locked" : link.trunk || to.state === "owned" ? "owned" : to.state === "open" ? "open" : "locked";
		link.path.toggleAttribute("data-way", way.has(to.id) && way.has(from.id) && (!link.trunk || from.id !== chosen));
	}
	sketch();
};

/** The part of the sheet the tree has to itself: the thing picked is written out to its right, or under it on a tall screen. */
const room = () => {
	const [w, h] = [svg.clientWidth, svg.clientHeight];
	const words = detail.getBoundingClientRect();
	const beside = words.left > w * 0.4;
	const top = Math.round(el.querySelector("header")?.getBoundingClientRect().bottom ?? 60);
	return { left: 0, top, right: beside ? words.left - 12 : w, bottom: beside ? h : Math.min(h, words.top - 8), w, h };
};

const hold = () => {
	const at = room();
	const most = Math.min((at.right - at.left) / (box.x1 - box.x0), (at.bottom - at.top) / (box.y1 - box.y0));
	view.k = clamp(view.k, clamp(most, 0.4, 0.62), 1.7);
	const [cx, cy] = [(at.left + at.right) / 2, (at.top + at.bottom) / 2];
	view.x = clamp(view.x, cx - box.x1 * view.k, cx - box.x0 * view.k);
	view.y = clamp(view.y, cy - box.y1 * view.k, cy - box.y0 * view.k);
};
const apply = () => {
	hold();
	world.setAttribute("transform", `translate(${view.x.toFixed(1)} ${view.y.toFixed(1)}) scale(${view.k.toFixed(4)})`);
	frameOver();
};

/** The view eased to another: at once when motion is reduced. */
let gliding = 0;
const glide = (to: { x: number; y: number; k?: number }, ms = 260) => {
	cancelAnimationFrame(gliding);
	const from = { ...view };
	const k = to.k ?? view.k;
	if (calm() || ms <= 0 || el.hidden) {
		Object.assign(view, { x: to.x, y: to.y, k });
		return apply();
	}
	const began = performance.now();
	const step = (now: number) => {
		const t = clamp((now - began) / ms, 0, 1);
		const e = 1 - (1 - t) ** 3;
		Object.assign(view, { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, k: from.k + (k - from.k) * e });
		apply();
		if (t < 1) gliding = requestAnimationFrame(step);
	};
	gliding = requestAnimationFrame(step);
};

const zoom = (factor: number, px?: number, py?: number) => {
	cancelAnimationFrame(gliding);
	const at = room();
	const [ox, oy] = [px ?? (at.left + at.right) / 2, py ?? (at.top + at.bottom) / 2];
	const [wx, wy] = [(ox - view.x) / view.k, (oy - view.y) / view.k];
	view.k *= factor;
	hold();
	view.x = ox - wx * view.k;
	view.y = oy - wy * view.k;
	apply();
};

/** Brings a thing wholly into the tree's room, moving the view no further than that takes. */
const reveal = (spot: Spot, ms = 220) => {
	const at = room();
	const pad = 26;
	const [l, r, t, b] = [view.x + (spot.x - R - 8) * view.k, view.x + (spot.x + END) * view.k, view.y + (spot.y - ROW / 2) * view.k, view.y + (spot.y + ROW / 2) * view.k];
	const wide = r - l > at.right - at.left - pad * 2;
	const dx = l < at.left + pad || wide ? at.left + pad - l : r > at.right - pad ? at.right - pad - r : 0;
	const dy = t < at.top + pad ? at.top + pad - t : b > at.bottom - pad ? at.bottom - pad - b : 0;
	if (dx || dy) glide({ x: view.x + dx, y: view.y + dy }, ms);
};

/** The view put where the next things to learn are: all of them if they fit, else the one picked. */
const seek = (ms = 0) => {
	const all = [...spots.values()];
	const ready = all.filter((spot) => spot.node.can);
	const next = ready.length ? ready : all.filter((spot) => spot.node.state === "open");
	const aim = [...(next.length ? next : all.slice(0, 1)), ...next.flatMap((spot) => (spot.up ? [spot.up] : []))];
	const at = room();
	const [w, h] = [at.right - at.left, at.bottom - at.top];
	// A small tree is drawn as large as will fit; a large one at a size its names read at.
	const k = Math.max(clamp(h / 760, touch() ? 0.82 : 0.9, 1.25), Math.min(1.3, (w / (box.x1 - box.x0)) * 0.97, (h / (box.y1 - box.y0)) * 0.9));
	const x1 = Math.max(...aim.map((s) => s.x + END));
	let [x0, y0, y1] = [Math.min(...aim.map((s) => s.x - R)), Math.min(...aim.map((s) => s.y - ROW / 2)), Math.max(...aim.map((s) => s.y + ROW / 2))];
	const mine = spots.get(chosen);
	const pad = Math.min(46, w * 0.05) / k;
	// Too many to show at once: the one picked, with as much of what follows it as there is room for.
	if (mine && (x1 - x0) * k > w - 56) x0 = mine.x - R;
	if (mine && (y1 - y0) * k > h - 56) [y0, y1] = [mine.y, mine.y];
	// They stand at the left of the view, so that what they lead to is in it; the first tier brings the branches' names with it.
	const [wide, tall] = [w / k, h / k];
	let left = x0 - pad;
	if (x0 - box.x0 < 230 && x0 + R + COL + END <= box.x0 + wide) left = box.x0;
	// No more empty water than there has to be: a tree that fits is put in the middle, one that does not stops at its own edge.
	left = wide >= box.x1 - box.x0 ? (box.x0 + box.x1 - wide) / 2 : Math.min(left, box.x1 - wide);
	const top = tall >= box.y1 - box.y0 ? (box.y0 + box.y1 - tall) / 2 : clamp((y0 + y1 - tall) / 2, box.y0, box.y1 - tall);
	glide({ x: at.left - left * k, y: at.top - top * k, k }, ms);
};

/** The small overview: the whole tree as points, and the corners of what the view has in it. */
const sketch = () => {
	const [w, h] = [box.x1 - box.x0, box.y1 - box.y0];
	over.setAttribute("viewBox", `${box.x0} ${box.y0} ${w} ${h}`);
	over.style.aspectRatio = `${w} / ${h}`;
	const unit = w / Math.max(1, over.clientWidth || 170);
	over.replaceChildren();
	for (const link of links) if (!link.trunk) make("path", { d: `M${link.from.x} ${link.from.y}L${link.to.x} ${link.to.y}`, "stroke-width": unit * 0.8, "data-state": link.path.dataset.state ?? "" }, over);
	for (const spot of spots.values()) make("circle", { cx: spot.x, cy: spot.y, r: unit * (spot.node.id === chosen ? 4 : 2.6), "stroke-width": unit * 1.1, "data-state": spot.node.state, ...(spot.node.can ? { "data-can": "" } : {}), ...(spot.node.id === chosen ? { "data-picked": "" } : {}) }, over);
	make("path", { class: "frame", "stroke-width": unit * 1.2 }, over);
	frameOver();
};
const frameOver = () => {
	const frame = over.querySelector(".frame");
	if (!frame) return;
	const [x0, y0, x1, y1] = [Math.max(box.x0, -view.x / view.k), Math.max(box.y0, -view.y / view.k), Math.min(box.x1, (svg.clientWidth - view.x) / view.k), Math.min(box.y1, (svg.clientHeight - view.y) / view.k)];
	const tick = Math.min(60, (x1 - x0) / 3, (y1 - y0) / 3);
	frame.setAttribute("d", `M${x0} ${y0 + tick}V${y0}H${x0 + tick}M${x1 - tick} ${y0}H${x1}V${y0 + tick}M${x1} ${y1 - tick}V${y1}H${x1 - tick}M${x0 + tick} ${y1}H${x0}V${y1 - tick}`);
	// With the whole tree in view there is nothing for an overview to say.
	over.toggleAttribute("data-all", x0 <= box.x0 + 40 && y0 <= box.y0 + 20 && x1 >= box.x1 - 40 && y1 >= box.y1 - 20);
};

/** Why a thing cannot be learned just now, in a line; "" when it can. A Colonist learns at the workbench and nowhere else. */
const stops = (node: TechNode) => {
	if (!node.can) return node.why || "Locked";
	if (app.game?.colonist && !selfNow.bench && node.cost !== "") return "At the workbench on the home quay";
	return "";
};

/** The thing picked, written out: what it gives, what it takes, what it rests on, and the word that learns it. */
let written = "";
let writtenId = "";
const write = (node: TechNode | undefined, all: TechNode[]) => {
	if (!node) return void detail.replaceChildren();
	const colonist = app.game?.colonist ?? false;
	const under = doing(node);
	const why = node.state === "owned" ? "" : stops(node);
	const key = JSON.stringify([node, why, selfNow.level, colonist]);
	if (key === written) return;
	const fresh = node.id !== writtenId;
	written = key;
	writtenId = node.id;
	// What is short, by its name: "Short 2 Shells · 1 Driftwood" beside "3 Shells · 1 Driftwood".
	const stem = (part: string) =>
		part
			.replace(/^\d+\s*/, "")
			.toLowerCase()
			.replace(/s$/, "");
	const short = new Map((node.why.startsWith("Short ") ? node.why.slice(6).split(" · ") : []).map((part) => [stem(part), Number(/^\d+/.exec(part)?.[0] ?? 0)] as const));
	const costs = node.cost ? node.cost.split(" · ") : [];
	const takes = costs.find((part) => /^\d+ s$/.test(part));
	const bill = costs
		.filter((part) => part !== takes)
		.map((part) => {
			const lack = short.get(stem(part)) ?? (node.why.startsWith("Costs") ? -1 : 0);
			return `<span ${lack ? "data-short" : ""}>${esc(part)}${lack > 0 ? `<i>${lack} short</i>` : lack < 0 ? "<i>Short</i>" : ""}</span>`;
		})
		.join("");
	const needs = node.needs.map((id) => all.find((other) => other.id === id)).filter((need): need is TechNode => need !== undefined);
	const level = colonist && app.game?.survival && node.level > 1 ? node.level : 0;
	const below = level > 0 && selfNow.level !== null && selfNow.level < level;
	const row = (label: string, inner: string) => (inner ? `<div><dt>${label}</dt><dd>${inner}</dd></div>` : "");
	const head = `<p class="where">${esc(node.branch)}<i>${esc(wordOf(node))}</i></p>
		<h3><svg viewBox="-13 -13 26 26" aria-hidden="true"><path d="${signOf(node.id, node.branch)}"/></svg><span>${esc(node.name)}</span></h3>
		<p class="gives">${node.gives.map((line) => `<span>${esc(line)}</span>`).join("")}</p>`;
	const terms =
		node.state === "owned"
			? ""
			: `<dl>${row("Level", level ? `<span ${below ? "data-short" : ""}>${level}${below ? `<i>You are ${selfNow.level}</i>` : ""}</span>` : "")}${row("Cost", bill)}${row("Takes", takes ? `<span>${esc(takes)}</span>` : "")}${row("Needs", needs.map((need) => `<span ${need.state === "owned" ? "" : "data-short"}>${esc(need.name)}</span>`).join(""))}</dl>`;
	const word = colonist ? (node.why.startsWith("Spent") ? "Make" : "Learn") : "Begin";
	// The reason is said once: where the list above already marks what is short, the line under the word need not repeat it.
	const said = why.startsWith("Short ") || why.startsWith("Needs ") || (below && why.startsWith("Level")) ? "" : why;
	const act =
		node.state === "owned"
			? ""
			: under
				? `<p class="under"><b>Under way</b><i>${under.left} s</i><span class="bar"><i style="width:${Math.round(under.done * 100)}%"></i></span></p>`
				: `<p class="act"><button type="button" data-learn="${esc(node.id)}" ${why ? 'aria-disabled="true" data-dear' : ""}>${word}</button>${said ? `<span class="why">${esc(said)}</span>` : ""}</p>`;
	const kept = document.activeElement instanceof HTMLElement && detail.contains(document.activeElement);
	detail.innerHTML = head + terms + act;
	if (fresh) again(detail);
	if (kept) detail.querySelector<HTMLElement>("[data-learn]")?.focus({ preventScroll: true });
};

const paint = () => {
	const tech = techOf(app.game);
	if (!tech || el.hidden) return;
	const outline = JSON.stringify([tech.branches, tech.nodes.map((node) => [node.id, node.name, node.branch, node.tier, node.needs])]);
	if (outline !== shape) {
		shape = outline;
		state = "";
		build(tech.branches, tech.nodes);
	}
	if (!tech.nodes.some((node) => node.id === chosen)) chosen = (tech.nodes.find((node) => node.can) ?? tech.nodes.find((node) => node.state === "open") ?? tech.nodes[0])?.id ?? "";
	const now = JSON.stringify([tech.nodes.map((node) => [node.state, node.can, node.cost, node.why]), chosen]);
	if (now !== state) {
		state = now;
		dress(tech.nodes);
	}
	write(
		tech.nodes.find((node) => node.id === chosen),
		tech.nodes,
	);
};

/** Picks a thing: its way back to the roots lights, it is written out, and the view moves if it must to show it. */
const pick = (id: string, focus = true) => {
	const spot = spots.get(id);
	if (!spot) return;
	if (id !== chosen) audio.ui();
	chosen = id;
	paint();
	if (focus) spot.g.focus({ preventScroll: true });
	reveal(spot);
};

/** A short change on a thing just learned: the line to it is drawn, the ring fills and a ripple leaves it, and what it opens wakes. */
const mark = (id: string, was: Map<string, string>) => {
	const spot = spots.get(id);
	if (!spot || calm()) return;
	const drawn: SVGElement[] = [];
	const just: Element[] = [spot.g];
	spot.g.dataset.just = spot.node.state === "owned" ? "learned" : "begun";
	if (spot.node.state === "owned") {
		for (const link of links) {
			if (link.trunk ? link.from !== spot : link.to !== spot) continue;
			drawn.push(make("path", { class: "ink", d: link.path.getAttribute("d") ?? "", pathLength: 1, style: `animation-delay:${link.trunk ? 0.55 : 0}s` }, linksG));
		}
		for (const kid of spots.values())
			if (kid.node.needs.includes(id) && kid.node.state === "open" && was.get(kid.node.id) === "locked") {
				kid.g.dataset.just = "opened";
				just.push(kid.g);
			}
	}
	window.setTimeout(() => {
		for (const path of drawn) path.remove();
		for (const g of just) g.removeAttribute("data-just");
	}, 1500);
};

const learn = () => {
	const tech = techOf(app.game);
	const node = tech?.nodes.find((each) => each.id === chosen);
	if (!tech || !node || node.state === "owned" || doing(node)) return;
	const was = new Map(tech.nodes.map((each) => [each.id, each.state]));
	if (stops(node) || !tech.learn(node.id)) {
		audio.deny();
		const act = detail.querySelector<HTMLElement>(".act");
		if (act) again(act, "data-no");
		return;
	}
	audio.choose();
	paint();
	mark(node.id, was);
};

/** A press that travels drags the tree; one that does not picks what is under it. Two fingers spread and close it. */
const fingers = new Map<number, { x: number; y: number }>();
let travelled = 0;
let spread = 0;
const gap = () => {
	const [a, b] = [...fingers.values()];
	return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
};
const below = (px: number, py: number) => {
	const [wx, wy] = [(px - view.x) / view.k, (py - view.y) / view.k];
	const reach = Math.max(ROW / 2, 24 / view.k);
	return [...spots.values()].filter((spot) => Math.abs(wy - spot.y) <= reach && wx >= spot.x - R - 14 / view.k && wx <= spot.x + END).sort((a, b) => Math.abs(wy - a.y) - Math.abs(wy - b.y))[0];
};
svg.addEventListener("pointerdown", (event) => {
	if (fingers.size === 0) travelled = 0;
	fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
	spread = gap();
	cancelAnimationFrame(gliding);
	try {
		svg.setPointerCapture(event.pointerId);
	} catch {}
});
svg.addEventListener("pointermove", (event) => {
	const last = fingers.get(event.pointerId);
	if (!last) return;
	const [dx, dy] = [event.clientX - last.x, event.clientY - last.y];
	fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
	travelled += Math.hypot(dx, dy);
	if (fingers.size >= 2) {
		const now = gap();
		const [a, b] = [...fingers.values()];
		const frame = svg.getBoundingClientRect();
		if (spread && now && a && b) zoom(now / spread, (a.x + b.x) / 2 - frame.left, (a.y + b.y) / 2 - frame.top);
		spread = now;
	}
	if (travelled < 6) return;
	svg.toggleAttribute("data-held", true);
	view.x += dx / Math.max(1, fingers.size);
	view.y += dy / Math.max(1, fingers.size);
	apply();
});
for (const end of ["pointerup", "pointercancel"] as const)
	svg.addEventListener(end, (event) => {
		fingers.delete(event.pointerId);
		spread = 0;
		svg.removeAttribute("data-held");
		if (end !== "pointerup" || travelled >= 6) return;
		const frame = svg.getBoundingClientRect();
		const spot = below(event.clientX - frame.left, event.clientY - frame.top);
		if (spot) pick(spot.node.id);
	});
svg.addEventListener(
	"wheel",
	(event) => {
		event.preventDefault();
		const frame = svg.getBoundingClientRect();
		zoom(Math.exp(-event.deltaY * 0.0015), event.clientX - frame.left, event.clientY - frame.top);
	},
	{ passive: false },
);
// A thing reached by Tab is picked, as one reached by an arrow is.
svg.addEventListener("focusin", (event) => {
	const id = (event.target as Element).closest<SVGGElement>("[data-node]")?.dataset.node;
	if (id && id !== chosen) pick(id, false);
});

/** The overview takes a press as "go here". */
const go = (event: PointerEvent) => {
	const frame = over.getBoundingClientRect();
	const [wx, wy] = [box.x0 + ((event.clientX - frame.left) / frame.width) * (box.x1 - box.x0), box.y0 + ((event.clientY - frame.top) / frame.height) * (box.y1 - box.y0)];
	const at = room();
	glide({ x: (at.left + at.right) / 2 - wx * view.k, y: (at.top + at.bottom) / 2 - wy * view.k }, 0);
};
over.addEventListener("pointerdown", (event) => {
	try {
		over.setPointerCapture(event.pointerId);
	} catch {}
	go(event);
});
over.addEventListener("pointermove", (event) => {
	if (event.buttons || event.pointerType === "touch") go(event);
});

detail.addEventListener("click", (event) => {
	if ((event.target as Element).closest("[data-learn]")) learn();
});
$("[data-tree-next]").addEventListener("click", () => {
	const tech = techOf(app.game);
	const ready = tech?.nodes.filter((node) => node.can) ?? [];
	// Each press goes on to the next thing that can be learned, and round again.
	const next = ready[(ready.findIndex((node) => node.id === chosen) + 1) % Math.max(1, ready.length)];
	if (next) pick(next.id, false);
	seek(260);
});
$("[data-tree-in]").addEventListener("click", () => zoom(1.3));
$("[data-tree-out]").addEventListener("click", () => zoom(1 / 1.3));

/**
 * The tree's own keys, while it is up: the arrows walk its lines (right to what a thing opens, left to what it rests
 * on, up and down its column), Enter learns, + and − zoom, 0 finds what can be learned. Says whether it took the key.
 */
export const techKey = (key: string) => {
	if (sheetOpen() !== "tech") return false;
	const at = spots.get(chosen);
	const column = (x: number) => [...spots.values()].filter((spot) => spot.x === x).sort((a, b) => a.y - b.y);
	const nearest = (list: Spot[]) => (at ? [...list].sort((a, b) => Math.abs(a.y - at.y) - Math.abs(b.y - at.y))[0] : undefined);
	let to: Spot | undefined;
	if (key === "ArrowRight" && at) to = nearest(at.kids) ?? nearest(column(at.x + COL).filter((spot) => spot.node.branch === at.node.branch));
	else if (key === "ArrowLeft" && at) to = at.up ?? nearest(at.node.needs.map((id) => spots.get(id)).filter((spot): spot is Spot => spot !== undefined));
	else if ((key === "ArrowUp" || key === "ArrowDown") && at) {
		const mine = column(at.x);
		to = mine[mine.indexOf(at) + (key === "ArrowDown" ? 1 : -1)];
	} else if (key === "Enter" || key === " ") learn();
	else if (key === "+" || key === "=") zoom(1.3);
	else if (key === "-" || key === "_") zoom(1 / 1.3);
	else if (key === "0" || key === "Home") seek(260);
	else return false;
	if (to) pick(to.node.id);
	return true;
};

let timer = 0;
onSheet("tech", (open) => {
	clearInterval(timer);
	if (!open) return;
	// A Mayor's tree is research, paid for and waited on; a Colonist's is what their hands have learned.
	const title = el.querySelector("h2");
	if (title) title.textContent = app.game?.colonist ? "Tech" : "Research";
	written = state = "";
	const tech = techOf(app.game);
	// It opens on what can be learned next.
	const ready = tech?.nodes.find((node) => node.can);
	if (ready && !tech?.nodes.find((node) => node.id === chosen)?.can) chosen = ready.id;
	paint();
	seek();
	timer = window.setInterval(paint, 400);
	// The sheet gives the keyboard to its Close; the tree takes it, so that Enter learns and does not shut.
	requestAnimationFrame(() => spots.get(chosen)?.g.focus({ preventScroll: true }));
});
addEventListener("resize", () => {
	if (sheetOpen() !== "tech") return;
	apply();
	sketch();
});

export const toggleTech = () => {
	if (!techOf(app.game)) return;
	toggleSheet("tech");
	audio.ui();
};
$("[data-tech-open]").addEventListener("click", toggleTech);
