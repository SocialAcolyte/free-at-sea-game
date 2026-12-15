/**
 * The arc on the page (game/purpose.ts): the goal line is tapped for the why, and a chapter closed is a card that
 * says what was done, what opens, and that the game is saved: a good place to stop. The card waits until the
 * colonist is out of the water, a visitor's card waits under it, and the game stands still.
 */
import type { ChapterCard, Ending, PurposeView } from "../game/purpose";
import { app, audio, body, esc } from "./app";

/** One of the arc's places on the page: as index.html has it, or made here, so a page without it still starts. */
const place = (selector: string, make: () => HTMLElement): HTMLElement => document.querySelector<HTMLElement>(selector) ?? document.body.appendChild(make());
const aside = (attr: string, className: string) => () => {
	const made = document.createElement("aside");
	made.className = className;
	made.setAttribute(attr, "");
	made.hidden = true;
	return made;
};
const row = place("[data-goals]", () => document.createElement("p"));
const why = place("[data-purpose-why]", aside("data-purpose-why", "purpose-why"));
const card = place("[data-chapter-card]", aside("data-chapter-card", "chapter-card"));

/** The arc as the game has it now; null with no game, or one without the arc. */
const viewNow = (): PurposeView | null => app.game?.purpose() ?? null;
const readCard = (ending?: Ending) => app.game?.purposeRead(ending) ?? false;

const tick = (met: boolean) => `<i aria-hidden="true">${met ? "✓" : "·"}</i>`;

/** The why: the chapter, its goal, why it matters, its steps, what it opens, and the survey so far. */
const drawWhy = (view: PurposeView) => {
	const open = view.chapter;
	if (!open) {
		why.hidden = true;
		return;
	}
	const steps = view.steps
		.map((step) => `<li ${step.met ? "data-met" : ""}>${tick(step.met)}<span>${esc(step.label)}</span>${step.of > 1 ? `<em>${Math.floor(Math.min(step.done, step.of))} / ${step.of}${step.unit ? ` ${esc(step.unit)}` : ""}</em>` : ""}</li>`)
		.join("");
	const closed = view.closed.length ? `<p class="arc-so-far">The survey so far: ${view.closed.map((one) => `${esc(one.n)} ${esc(one.title)}`).join(" · ")}</p>` : "";
	const html = `<header><span class="label">Chapter ${esc(open.n)} of ${["I", "II", "III", "IV", "V", "VI"][open.of - 1] ?? open.of}</span><button type="button" data-purpose-close>Close</button></header><h2>${esc(open.title)}</h2><p class="arc-goal">${esc(open.goal)}</p><p class="arc-why">${esc(open.why)}</p><ul>${steps}</ul><p class="arc-opens"><span class="label">Opens</span> ${esc(open.opens)}</p>${closed}`;
	if (why.dataset.html !== html) {
		why.dataset.html = html;
		why.innerHTML = html;
	}
};

const showWhy = (on: boolean) => {
	const view = viewNow();
	if (on && view?.chapter) drawWhy(view);
	why.hidden = !(on && view?.chapter);
	body.toggleAttribute("data-purpose-why", !why.hidden);
	row.setAttribute("aria-expanded", String(!why.hidden));
};

row.addEventListener("click", (event) => {
	if (!row.hasAttribute("data-purpose")) return;
	event.stopPropagation();
	audio.choose();
	showWhy(why.hidden);
});
row.addEventListener("keydown", (event) => {
	if (!row.hasAttribute("data-purpose") || (event.key !== "Enter" && event.key !== " ")) return;
	event.preventDefault();
	showWhy(why.hidden);
});
why.addEventListener("click", (event) => {
	if ((event.target as Element).closest("[data-purpose-close]")) showWhy(false);
});

/** The card: a chapter closed and its recap, what opens next, and that it is saved; on the last, the two endings. */
const drawCard = (shut: ChapterCard) => {
	const lines = shut.lines.map((line) => `<li>${esc(line)}</li>`).join("");
	let html: string;
	if (shut.ending) {
		html = `<span class="label">The end</span><h2>${esc(shut.ending.title)}</h2><p class="arc-said">${esc(shut.ending.text)}</p><p class="arc-stop">Saved. The world is still here whenever you want it, and nothing in it is waiting on you.</p><p class="answers"><button type="button" data-chapter-on>Keep sailing</button><button type="button" data-chapter-stop>Stop here</button></p>`;
	} else if (shut.endings) {
		html = `<span class="label">Chapter ${esc(shut.n)} closed</span><h2>${esc(shut.title)}</h2><p class="arc-goal">✓ ${esc(shut.goal)}</p><ul>${lines}</ul><p class="arc-said">The survey is sent. What now?</p><p class="answers">${shut.endings.map((one) => `<button type="button" data-chapter-end="${esc(one.id)}">${esc(one.label)}</button>`).join("")}</p>`;
	} else {
		const next = shut.next ? `<p class="arc-next"><span class="label">Next</span> ${esc(shut.next.n)} · ${esc(shut.next.title)}: ${esc(shut.next.goal)}</p>` : "";
		html = `<span class="label">Chapter ${esc(shut.n)} closed</span><h2>${esc(shut.title)}</h2><p class="arc-goal">✓ ${esc(shut.goal)}</p><ul>${lines}</ul><p class="arc-opens"><span class="label">Opens</span> ${esc(shut.opens)}</p>${next}<p class="arc-stop">Saved. A good place to stop: the next chapter will be here when you come back.</p><p class="answers"><button type="button" data-chapter-on>Keep going</button><button type="button" data-chapter-stop>Stop here</button></p>`;
	}
	if (card.dataset.html === html) return;
	card.dataset.html = html;
	card.innerHTML = html;
	card.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
};

let up: string | null = null;
const putAway = () => {
	up = null;
	card.hidden = true;
	card.dataset.html = "";
	body.removeAttribute("data-chapter-card");
	app.paused = Boolean(body.dataset.sheet);
};
card.addEventListener("click", (event) => {
	const target = (event.target as Element).closest("button");
	if (!target) return;
	audio.choose();
	if (target.hasAttribute("data-chapter-end")) {
		readCard(target.getAttribute("data-chapter-end") as Ending);
		app.game?.save();
		const view = viewNow();
		if (view?.card) drawCard(view.card);
		return;
	}
	readCard();
	app.game?.save();
	if (target.hasAttribute("data-chapter-stop")) {
		// Stopping is leaving to the title, as the Menu's Leave does: the world is saved and waits.
		location.reload();
		return;
	}
	putAway();
});

/** A sheet is open, or the colonist is under the water: the card waits. A visitor's card waits under it instead. */
const busy = () => Boolean(body.dataset.sheet) || body.dataset.screen !== "play" || document.querySelector<HTMLElement>("[data-self-breath]")?.hidden === false;

const look = () => {
	const view = viewNow();
	if (!view) {
		if (up) putAway();
		return;
	}
	if (!why.hidden) drawWhy(view);
	if (!view.card) {
		if (up) putAway();
		return;
	}
	if (!up && busy()) return;
	if (!up) {
		up = view.card.id;
		card.hidden = false;
		body.toggleAttribute("data-chapter-card", true);
		showWhy(false);
		app.paused = true;
		audio.dawn();
		app.game?.save();
	}
	drawCard(view.card);
};
setInterval(() => {
	try {
		look();
	} catch (error) {
		console.warn("The arc's card could not be drawn", error);
	}
}, 400);
