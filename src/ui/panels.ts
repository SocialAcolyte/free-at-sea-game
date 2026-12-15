/**
 * The corner's lists: Sea, Fleet, and for a Colonist the Town's own readouts. One is open at a
 * time, each under its title with a Close beside it; Escape shuts whichever is open and gives the keyboard back.
 */
import { $, app, audio, body } from "./app";
import { ui } from "./hud";

const PANELS = ["sea", "fleet", "town"] as const;
export type PanelName = (typeof PANELS)[number];
const inner = (el: HTMLElement) => el.querySelector<HTMLElement>("[data-body]") as HTMLElement;
let opener: HTMLElement | null = null;

/** Opens one list and shuts the rest; asked for the one already open, it shuts it. Null shuts them all. */
export const panel = (name: PanelName | null, toggle = true) => {
	let shown: PanelName | null = null;
	for (const other of PANELS) {
		const el = $(`[data-${other}]`);
		const on = other === name && (!toggle || el.hidden);
		el.hidden = !on;
		$(`[data-${other}-open]`).setAttribute("aria-expanded", String(on));
		if (on) shown = other;
	}
	if (shown) body.dataset.panel = shown;
	else delete body.dataset.panel;
	ui.tip(null);
	return shown !== null;
};
export const panelOpen = () => body.dataset.panel ?? null;

/** Shuts the open list and hands the keyboard back to the word that opened it. */
export const closePanel = () => {
	if (!panelOpen()) return false;
	panel(null);
	opener?.focus({ preventScroll: true });
	opener?.blur();
	return true;
};

const opens = (name: PanelName, then: (shown: boolean) => void) => {
	const word = $<HTMLButtonElement>(`[data-${name}-open]`);
	const toggle = () => {
		const shown = panel(name);
		audio.ui();
		if (shown) opener = word;
		then(shown);
	};
	word.addEventListener("click", toggle);
	return toggle;
};

for (const close of document.querySelectorAll("[data-panel-close]"))
	close.addEventListener("click", () => {
		closePanel();
		audio.ui();
	});

/** The fleet: every boat the base keeps and what it is doing. */
(() => {
	const el = $("[data-fleet]");
	const into = inner(el);
	const DOING: Record<string, string> = { idle: "Idle", yours: "Yours" };
	let built = "?";
	const paint = () => {
		const game = app.game;
		if (!game || el.hidden) return;
		const fleet = game.fleet();
		const key = String(fleet.tugs.length);
		if (key !== built) {
			built = key;
			into.innerHTML = `
				<h3>Tugs</h3>
				<div class="rows">${fleet.tugs.map((tug) => `<p class="line"><span>Tug ${tug.n + 1}</span><b data-tug="${tug.n}"></b></p>`).join("")}</div>`;
		}
		for (const tug of fleet.tugs) {
			const node = into.querySelector<HTMLElement>(`[data-tug="${tug.n}"]`);
			const text = DOING[tug.doing] ?? "";
			if (node && node.textContent !== text) node.textContent = text;
		}
	};
	opens("fleet", () => {
		built = "?";
		paint();
	});
	setInterval(paint, 300);
})();

/** The sea: what holds the town, how high the waves run, and the weather. */
(() => {
	const el = $("[data-sea]");
	const into = inner(el);
	const KINDS = [null, "Clear", "Windy", "Storm"] as const;
	const WEATHERS: Record<string, string> = {
		auto: "The weather follows the climate",
		Clear: "Holds the weather clear|Solar at full",
		Windy: "Holds a wind|A rougher sea|Wind turbines ×1.5",
		Storm: "Holds a storm|Solar halved · wind turbines ×2|Mood −7 · crops grow 40% slower",
	};
	const paint = () => {
		const game = app.game;
		if (!game) return;
		const sea = game.sea();
		const hold = game.anchors();
		const state = hold.state === "Anchored" || hold.state === "Aground" ? hold.state : `${hold.state} · ${(Math.round(hold.knots * 100) / 100).toFixed(2)} kn ${hold.point}`;
		const kept = document.activeElement instanceof HTMLElement && into.contains(document.activeElement) ? document.activeElement.dataset : null;
		into.innerHTML = `
			<h3>Anchors</h3>
			<div class="rows">
				<p class="line" data-about-title="Drift" data-about="An unanchored base goes with the current|Each anchor down holds 40 cells of what you've built, each Foundation 80|Short of hold, it drags at half the current for the share it is short|The water under the base sets its fish, ore, soil and shelter"><span>${state}</span><b>Hold ${hold.hold} / ${hold.need}</b><span class="acts">
					${hold.anchors ? `<button type="button" data-anchors="${hold.up ? "down" : "up"}" data-about-title="${hold.up ? "Drop anchors" : "Haul up anchors"}" data-about="${hold.up ? "Lets every anchor go where the base lies now" : "Hauls every anchor up: the base goes with the current|Foundations stay where they are"}">${hold.up ? "Drop anchors" : "Haul up"}</button>` : ""}
					${hold.room ? `<button type="button" data-anchor-add data-about-title="Anchor" data-about="One more anchor, off the base where nothing holds it yet|Holds 40 cells of what you've built">Anchor${hold.cost ? ` · ${hold.cost}` : ""}</button>` : ""}
				</span></p>
			</div>
			<h3>Waves</h3>
			<div class="stepper" data-about-title="Waves" data-about="Wave height against the climate's own|Changes how the sea looks and sounds, nothing else"><span>Height</span><button type="button" data-waves="-1" aria-label="Lower waves">−</button><b>${Math.round(sea.waves * 100)}%</b><button type="button" data-waves="1" aria-label="Raise waves">+</button></div>
			<h3>Weather</h3>
			<div class="set">${KINDS.map((kind) => `<button type="button" data-weather="${kind ?? "auto"}" data-about-title="${kind ?? "As it comes"}" data-about="${WEATHERS[kind ?? "auto"]}" aria-pressed="${sea.weather === kind}">${kind ?? "As it comes"}${sea.weather === kind ? `<small>${kind ? "Held" : "Chosen"}</small>` : ""}</button>`).join("")}</div>`;
		if (kept) into.querySelector<HTMLElement>(kept.waves ? `[data-waves="${kept.waves}"]` : kept.weather ? `[data-weather="${kept.weather}"]` : "[data-anchors], [data-anchor-add]")?.focus();
	};
	into.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
		const game = app.game;
		if (!button || !game) return;
		const { waves, weather, anchors } = button.dataset;
		if (anchors) game.setAnchors(anchors === "down");
		if ("anchorAdd" in button.dataset && !game.addAnchor()) audio.deny();
		ui.tip(null);
		if (waves) game.setWaves(game.sea().waves + Number(waves) * 0.25);
		if (weather) game.setWeather(weather === "auto" ? null : (weather as "Clear" | "Windy" | "Storm"));
		audio.ui();
		paint();
	});
	opens("sea", paint);
	// The drift changes as the town moves: the line is kept up to date while the list is open.
	let shown = "";
	setInterval(() => {
		const game = app.game;
		if (!game || el.hidden) return;
		const hold = game.anchors();
		const key = `${hold.state}${Math.round(hold.knots * 100)}${hold.point}${hold.hold}${hold.need}${hold.up}${hold.room}${hold.cost}`;
		if (key !== shown && !into.querySelector(":hover, :focus")) {
			shown = key;
			paint();
		}
	}, 500);
})();

/** A Colonist's Town: the town's readouts and its lists, which stay out of the way until asked for. */
opens("town", () => {});
$("[data-town]").addEventListener("click", (event) => {
	const to = (event.target as Element).closest<HTMLButtonElement>("[data-list]")?.dataset.list;
	if (to) $(`[data-${to}-open]`).click();
});
