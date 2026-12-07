/**
 * The start screen's parts: a row of words with one chosen and what it means written under it, the line that says
 * what Continue would open, and the survey's table of sites.
 */
import type { WorldSave } from "../game/bases";
import { siteLines } from "../game/economy";
import { tierOfExperience } from "../game/survive";
import { tierName } from "../game/tiers";
import { biomeForSave } from "../game/biomes";
import { type MapSpec, SITE_COLUMNS, type Site } from "../game/world";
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
	// The shared place is held open for the longest of every option's lines, unseen beside it: pointing at a row with
	// fewer (a short difficulty after a long sea) does not move the rows over it, nor out from under the pointer.
	if (about && shared)
		for (const item of items) {
			const ghost = document.createElement("p");
			ghost.ariaHidden = "true";
			listed(ghost, `${shared.name} · ${item.label}`, about(item));
			shared.into.parentElement?.append(ghost);
		}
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
	return {
		get: () => chosen,
		tell: () => tell(chosen),
		/** Writes every option's lines again: what they say depends on something chosen elsewhere. */
		retell() {
			if (about && !shared) items.forEach((item, i) => blocks[i] && listed(blocks[i], "", about(item)));
		},
	};
};

/** What Continue would open: who, the day, the tier, and how many bases. A save from before tiers says the tier it will open at. */
export const savedLine = (world: WorldSave | null) => {
	if (!world) return "";
	const base = world.bases[world.active];
	const body = world.body;
	const day = world.shared?.day ?? base?.save?.day ?? 1;
	const tier = world.shared?.tier ?? base?.save?.tier ?? Math.max(world.shared?.rank ?? base?.save?.rank ?? 0, tierOfExperience(body?.xp ?? 0));
	// The sea it was begun in: a world from before there were seas is in the one its place and climate are now.
	const sea = biomeForSave(world.place, world.map).label;
	return [body?.name ?? "", `Day ${day}`, tierName(tier), world.bases.length > 1 ? `${world.bases.length} bases` : (base?.name ?? ""), sea].filter(Boolean).join(" · ");
};

const COLUMNS = SITE_COLUMNS;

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

/** A site as someone on foot meets it: metres to the nearest land, and how deep the wreck lies and how far off. */
export interface Afoot {
	island: number;
	depth: number;
	wreck: number;
}
const SHELTER = SITE_COLUMNS[SITE_COLUMNS.length - 1] as (typeof SITE_COLUMNS)[number];
/** How good each of the three is on foot, 0 to 1, against the other sites: a near island, a shallow wreck, shelter. */
const afootShares = (sites: readonly Site[], afoot: readonly Afoot[]) => {
	const span = (values: number[]) => [Math.min(...values), Math.max(...values)] as const;
	const [island, depth] = [span(afoot.map((a) => a.island)), span(afoot.map((a) => a.depth))];
	const share = (v: number, [least, most]: readonly [number, number]) => (most > least ? 1 - (v - least) / (most - least) : 1);
	return sites.map((site, n) => [share(afoot[n]?.island ?? 0, island), share(afoot[n]?.depth ?? 0, depth), SHELTER.of(site) / 5] as const);
};
/** The site somebody on foot would do best on: the highest of the three taken together, the earliest of equals. */
export const bestAfoot = (sites: readonly Site[], afoot: readonly Afoot[]) => {
	const sums = afootShares(sites, afoot).map((shares) => shares.reduce((sum, v) => sum + v, 0));
	return Math.max(0, sums.indexOf(Math.max(...sums)));
};
/** The survey as it is read on foot: for each site the swim to the island, the dive to the wreck, and the shelter. The best in a column is marked. */
export const siteTableAfoot = (sites: readonly Site[], afoot: readonly Afoot[], chosen: number) => {
	const shares = afootShares(sites, afoot);
	const best = [0, 1, 2].map((c) => Math.max(...shares.map((row) => row[c] ?? 0)));
	const said = (n: number) => [`${afoot[n]?.island ?? 0} m`, `${afoot[n]?.depth ?? 0} m`, String(SHELTER.of(sites[n] as Site))];
	return `<p class="head" aria-hidden="true"><span></span><span>Island</span><span>Wreck</span><span>Shelter</span></p>${sites
		.map(
			(_, n) =>
				`<button type="button" data-site="${n}" aria-pressed="${n === chosen}" aria-label="Site ${n + 1}: island ${afoot[n]?.island ?? 0} metres off, wreck ${afoot[n]?.depth ?? 0} metres down, shelter ${SHELTER.of(sites[n] as Site)} of 5"><span class="name">Site ${n + 1}</span>${said(n)
					.map((text, c) => `<span class="cell" ${(shares[n]?.[c] ?? 0) >= (best[c] ?? 0) ? "data-best" : ""}><b>${text}</b><span class="bar"><i style="width:${Math.round(20 + 80 * (shares[n]?.[c] ?? 0))}%"></i></span></span>`)
					.join("")}</button>`,
		)
		.join("")}`;
};
/** The chosen site's own numbers on foot, under the table. */
export const siteAboutAfoot = (site: Site | undefined, afoot: Afoot | undefined, n: number, map: MapSpec) =>
	site && afoot
		? `<b>Site ${n + 1}</b>${[`Island ${afoot.island} m off`, `Wreck ${afoot.depth} m down · ${afoot.wreck} m off`, `Waves ×${Math.round(site.calm * map.calm * 100) / 100}${site.calm < 0.7 ? " · sheltered by land" : ""}`].map((line) => `<span>${esc(line)}</span>`).join("")}`
		: "";

/** The chosen site's own numbers, under the table. */
export const siteAbout = (site: Site | undefined, n: number, map: MapSpec) => (site ? `<b>Site ${n + 1}</b>${siteLines(site, map).map((line) => `<span>${esc(line)}</span>`).join("")}` : "");
