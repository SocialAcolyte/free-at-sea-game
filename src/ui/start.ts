/**
 * The start screen's parts: a row of words with one chosen and what it means written under it, the line that says
 * what Continue would open, and the survey's table of sites.
 */
import type { WorldSave } from "../game/bases";
import { siteLines } from "../game/economy";
import { levelOf } from "../game/saga";
import { type MapSpec, MAPS, pips, RANKS, type Site } from "../game/world";
import { audio, esc } from "./app";

const listed = (into: HTMLElement, title: string, lines: string[]) => {
	const head = document.createElement("b");
	head.textContent = title;
	into.replaceChildren(
		...(title ? [head] : []),
		...lines.filter(Boolean).map((line) => {
			const span = document.createElement("span");
			span.textContent = line;
			return span;
		}),
	);
};

/**
 * A row of words, one chosen. What each does is written in lines under the row: every option's lines share the one
 * place, so the row does not move as the choice changes. Given `shared`, the lines go there instead, under a title,
 * for a step with several rows.
 */
export const chooser = <T extends { id: string; label: string }>(row: HTMLElement, items: readonly T[], initial: string | undefined, onPick: (item: T) => void, about?: (item: T) => string[], shared?: { into: HTMLElement; name: string }) => {
	let chosen = items.find((item) => item.id === initial) ?? (items[0] as T);
	const stack = document.createElement("div");
	stack.className = "about";
	if (about && !shared) row.after(stack);
	const blocks = items.map((item) => {
		const block = document.createElement("p");
		if (about && !shared) {
			listed(block, "", about(item));
			stack.append(block);
		}
		return block;
	});
	const tell = (item: T) => {
		if (about && shared) listed(shared.into, `${shared.name} · ${item.label}`, about(item));
	};
	const buttons = items.map((item) => {
		const button = document.createElement("button");
		button.type = "button";
		button.role = "radio";
		button.textContent = item.label;
		button.addEventListener("click", () => {
			chosen = item;
			paint();
			tell(item);
			audio.start().then(() => audio.choose());
			onPick(item);
		});
		// Pointing at an option, or reaching it by keyboard, shows what it would mean before it is chosen.
		for (const kind of ["pointerenter", "focus"] as const) button.addEventListener(kind, () => (shared ? tell(item) : show(item)));
		for (const kind of ["pointerleave", "blur"] as const) button.addEventListener(kind, () => (shared ? undefined : show(chosen)));
		row.append(button);
		return button;
	});
	// Left and right walk the row, as a group of radio buttons does.
	row.addEventListener("keydown", (event) => {
		const n = buttons.indexOf(document.activeElement as HTMLButtonElement);
		const to = event.key === "ArrowRight" ? buttons[(n + 1) % buttons.length] : event.key === "ArrowLeft" ? buttons[(n - 1 + buttons.length) % buttons.length] : null;
		if (n < 0 || !to) return;
		event.preventDefault();
		to.focus();
		to.click();
	});
	const show = (item: T) => blocks.forEach((block, i) => block.toggleAttribute("data-on", items[i] === item));
	const paint = () => {
		buttons.forEach((button, i) => {
			button.setAttribute("aria-checked", String(items[i] === chosen));
			button.tabIndex = items[i] === chosen ? 0 : -1;
		});
		show(chosen);
	};
	paint();
	return { get: () => chosen, tell: () => tell(chosen) };
};

/** What Continue would open: who, the day, the level or rank, and how many bases. */
export const savedLine = (world: WorldSave | null) => {
	if (!world) return "";
	const base = world.bases[world.active];
	const play = world.shared?.play ?? base?.save?.play ?? "mayor";
	const body = world.body as { name?: string; xp?: number } | undefined;
	const day = world.shared?.day ?? base?.save?.day ?? 1;
	const rank = RANKS[world.shared?.rank ?? base?.save?.rank ?? 0]?.label ?? "";
	const climate = MAPS.find((map) => map.id === world.map)?.label ?? "";
	return [
		play === "survival" ? `Colonist${body?.name ? ` ${body.name}` : ""}` : play === "colonist" ? "Mayor, on foot" : "Mayor",
		`Day ${day}`,
		play === "survival" ? `Level ${levelOf(body?.xp ?? 0)}` : rank,
		world.bases.length > 1 ? `${world.bases.length} bases` : (base?.name ?? ""),
		climate,
	]
		.filter(Boolean)
		.join(" · ");
};

const COLUMNS = [
	{ label: "Fish", of: (site: Site) => pips(site.fish, 0.5, 1.8) },
	{ label: "Ore", of: (site: Site) => pips(site.ore, 0.45, 2.1) },
	{ label: "Soil", of: (site: Site) => pips(site.soil, 0.65, 1.65) },
	{ label: "Shelter", of: (site: Site) => pips(-site.calm, -1.3, -0.6) },
] as const;

/** The survey as a table: a line for each site, a column for each thing its water and ground are good for, 1 to 5. The best in a column is marked. */
export const siteTable = (sites: readonly Site[], chosen: number) => {
	const best = COLUMNS.map((column) => Math.max(...sites.map((site) => column.of(site))));
	return `<p class="head" aria-hidden="true"><span></span>${COLUMNS.map((column) => `<span>${column.label}</span>`).join("")}</p>${sites
		.map(
			(site, n) =>
				`<button type="button" data-site="${n}" aria-pressed="${n === chosen}" aria-label="Site ${n + 1}: ${COLUMNS.map((column) => `${column.label} ${column.of(site)} of 5`).join(", ")}"><span class="name">Site ${n + 1}</span>${COLUMNS.map((column, c) => {
					const v = column.of(site);
					return `<span class="cell" ${v === best[c] ? "data-best" : ""}><b>${v}</b><span class="bar"><i style="width:${v * 20}%"></i></span></span>`;
				}).join("")}</button>`,
		)
		.join("")}`;
};

/** The chosen site's own numbers, under the table. */
export const siteAbout = (site: Site | undefined, n: number, map: MapSpec) => (site ? `<b>Site ${n + 1}</b>${siteLines(site, map).map((line) => `<span>${esc(line)}</span>`).join("")}` : "");
