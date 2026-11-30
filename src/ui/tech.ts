/**
 * The tech tree: each branch a column of names, a step in for each tier, with a drawn line from what a thing needs to
 * the thing itself. A name says in words whether it is owned, open or locked; picking one says what it gives, what it
 * costs, and, when it cannot be learned, why.
 */
import { $, $$, app, audio, esc } from "./app";
import { type TechNode, techOf } from "./fake";
import { onSheet, sheetOpen, toggleSheet } from "./sheets";

const el = $("[data-tech]");
const tree = $("[data-tree]");
const detail = $("[data-tech-node]");
let chosen = "";
let built = "";

/** A name's own small line: owned, under way, or what it waits for and costs. A Colonist's waits for a level; a Mayor's research says its reason in the lines beside the tree. */
const stateLine = (node: TechNode) =>
	node.state === "owned"
		? "Owned"
		: node.why.startsWith("Under way")
			? node.why
			: [node.state === "locked" ? "Locked" : "", app.game?.colonist ? `Level ${node.level}` : "", node.cost].filter(Boolean).join(" · ");

/** The lines from each need to what it opens: an elbow down a branch, a curve across to another. */
const lines = (nodes: TechNode[]) => {
	const svg = tree.querySelector<SVGSVGElement>("svg");
	if (!svg) return;
	const frame = tree.getBoundingClientRect();
	const [w, h] = [tree.scrollWidth, tree.scrollHeight];
	svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
	svg.style.width = `${w}px`;
	svg.style.height = `${h}px`;
	const spot = (id: string) => {
		const box = tree.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"] b`)?.getBoundingClientRect();
		return box ? { left: box.left - frame.left + tree.scrollLeft, right: box.right - frame.left + tree.scrollLeft, top: box.top - frame.top + tree.scrollTop, bottom: box.bottom - frame.top + tree.scrollTop, mid: (box.top + box.bottom) / 2 - frame.top + tree.scrollTop } : null;
	};
	const paths: string[] = [];
	for (const node of nodes)
		for (const need of node.needs) {
			const [from, to] = [spot(need), spot(node.id)];
			const parent = nodes.find((other) => other.id === need);
			if (!from || !to || !parent) continue;
			const solid = parent.state === "owned";
			const near = parent.branch === node.branch && to.top > from.bottom;
			const d = near ? `M ${from.left + 5} ${from.bottom + 1} V ${to.mid} H ${to.left - 5}` : `M ${from.right + 6} ${from.mid} C ${from.right + 40} ${from.mid}, ${to.left - 40} ${to.mid}, ${to.left - 6} ${to.mid}`;
			paths.push(`<path d="${d}" ${solid ? "" : 'stroke-dasharray="3 4"'} ${node.id === chosen || need === chosen ? 'data-lit=""' : ""} ${near ? "" : 'data-far=""'}/>`);
		}
	svg.innerHTML = paths.join("");
};

const show = (node: TechNode | undefined, all: TechNode[]) => {
	if (!node) return void detail.replaceChildren();
	const names = node.needs.map((id) => all.find((other) => other.id === id)?.name ?? id);
	detail.innerHTML = `<h3>${esc(node.name)}</h3>
		<p class="note">${node.gives.map((line) => `<span>${esc(line)}</span>`).join("")}</p>
		<p class="note"><span>${esc(stateLine(node))}</span>${names.length ? `<span>Needs ${esc(names.join(", "))}</span>` : ""}${node.why && node.state !== "owned" ? `<span class="warn">${esc(node.why)}</span>` : ""}</p>
		${node.state === "owned" ? "" : `<button type="button" data-learn="${esc(node.id)}" ${node.can ? "" : 'aria-disabled="true" data-dear'}>${app.game?.colonist ? "Learn" : "Begin"}</button>`}`;
};

const paint = () => {
	const tech = techOf(app.game);
	if (!tech || el.hidden) return;
	const key = JSON.stringify([tech.branches, tech.nodes.map((node) => [node.id, node.state, node.can, node.cost, node.level, node.why]), chosen]);
	if (key === built) return;
	built = key;
	if (!tech.nodes.some((node) => node.id === chosen)) chosen = tech.nodes.find((node) => node.can)?.id ?? tech.nodes[0]?.id ?? "";
	const kept = document.activeElement instanceof HTMLElement && tree.contains(document.activeElement) ? document.activeElement.dataset.node : null;
	tree.innerHTML = `<svg aria-hidden="true"></svg>${tech.branches
		.map(
			(branch) =>
				`<div class="branch"><h3>${esc(branch)}</h3>${tech.nodes
					.filter((node) => node.branch === branch)
					.sort((a, b) => a.tier - b.tier)
					.map((node) => `<button type="button" data-node="${esc(node.id)}" data-state="${node.state}" style="--tier:${node.tier}" aria-pressed="${node.id === chosen}"><b>${esc(node.name)}</b><small>${esc(stateLine(node))}</small></button>`)
					.join("")}</div>`,
		)
		.join("")}`;
	if (kept) tree.querySelector<HTMLElement>(`[data-node="${CSS.escape(kept)}"]`)?.focus();
	show(
		tech.nodes.find((node) => node.id === chosen),
		tech.nodes,
	);
	lines(tech.nodes);
};

tree.addEventListener("click", (event) => {
	const button = (event.target as Element).closest<HTMLButtonElement>("[data-node]");
	if (!button) return;
	chosen = button.dataset.node ?? "";
	audio.ui();
	paint();
});
// Up and down walk the names of a branch, left and right cross to the next.
tree.addEventListener("keydown", (event) => {
	const at = document.activeElement instanceof HTMLElement ? document.activeElement.closest<HTMLElement>("[data-node]") : null;
	if (!at || !event.key.startsWith("Arrow")) return;
	const branch = at.parentElement;
	const mine = $$<HTMLElement>("[data-node]", branch ?? tree);
	const columns = $$<HTMLElement>(".branch", tree);
	const n = mine.indexOf(at);
	const side = columns[columns.indexOf(branch as HTMLElement) + (event.key === "ArrowRight" ? 1 : -1)];
	const to = event.key === "ArrowDown" ? mine[n + 1] : event.key === "ArrowUp" ? mine[n - 1] : side ? $$<HTMLElement>("[data-node]", side)[Math.min(n, $$("[data-node]", side).length - 1)] : undefined;
	if (!to) return;
	event.preventDefault();
	event.stopPropagation();
	to.focus();
	to.click();
});
detail.addEventListener("click", (event) => {
	const button = (event.target as Element).closest<HTMLButtonElement>("[data-learn]");
	const tech = techOf(app.game);
	if (!button || !tech) return;
	if (button.hasAttribute("aria-disabled") || !tech.learn(button.dataset.learn ?? "")) return void audio.deny();
	audio.choose();
	built = "";
	paint();
});

let timer = 0;
onSheet("tech", (open) => {
	clearInterval(timer);
	if (!open) return;
	// A Mayor's tree is research, paid for and waited on; a Colonist's is what their hands have learned.
	const title = el.querySelector("h2");
	if (title) title.textContent = app.game?.colonist ? "Tech" : "Research";
	built = "";
	paint();
	timer = window.setInterval(paint, 500);
});
addEventListener("resize", () => {
	if (sheetOpen() !== "tech") return;
	built = "";
	paint();
});

export const toggleTech = () => {
	if (!techOf(app.game)) return;
	toggleSheet("tech");
	audio.ui();
};
$("[data-tech-open]").addEventListener("click", toggleTech);
