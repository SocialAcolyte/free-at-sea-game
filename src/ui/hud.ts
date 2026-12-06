/**
 * What the game tells the page: the readouts, the Colonist's own, the prompts, the news line, the banner, the cards,
 * the numbers that float up, and how it ends. This is the `Ui` the game is given.
 */
import { fmt } from "../game/economy";
import { face, scribble } from "../game/faces";
import { type Act, SUPPLIER, type Ui } from "../game/game";
import { $, $$, again, app, body, calm, canvas, esc, keys, prefs } from "./app";
import { feel, type FeelKind, hurt } from "./feel";
import { tour } from "./tour";

const el = {
	credits: $("[data-credits]"),
	creditsRow: $("[data-hud-credits]"),
	jobs: $("[data-jobs]"),
	residents: $("[data-residents]"),
	residentsRow: $("[data-hud-residents]"),
	platforms: $("[data-platforms]"),
	day: $("[data-day]"),
	phase: $("[data-phase]"),
	mood: $("[data-mood]"),
	sad: $("[data-sad]"),
	tip: $("[data-tip]"),
	glass: $("[data-glass]"),
	floats: $("[data-floats]"),
	banner: $("[data-banner]"),
	talk: $("[data-talk]"),
	talkFace: $("[data-talk-face]"),
	talkWords: $("[data-talk-words]"),
	talkLabel: $("[data-talk-label]"),
	incident: $("[data-incident]"),
	prompt: $("[data-prompt]"),
	news: $("[data-news]"),
	self: $("[data-self]"),
	helm: $("[data-helm]"),
};

/** Sets an element's words only when they change: nothing is redrawn for a number that stood still. */
const put = (selector: string, text: string) => {
	const node = $(selector);
	if (node && node.textContent !== text) node.textContent = text;
	return node;
};

/** An ending's lines, one under another. */
const told = (into: HTMLElement, lines: string[]) =>
	into.replaceChildren(
		...lines.map((line) => {
			const span = document.createElement("span");
			span.textContent = line;
			return span;
		}),
	);

const drift = (node: HTMLElement, x: number, y: number) => {
	const box = canvas.getBoundingClientRect();
	node.style.left = `${box.left + x}px`;
	node.style.top = `${box.top + y}px`;
	node.addEventListener("animationend", () => node.remove());
	// With nothing moving there is no animation to end it.
	window.setTimeout(() => node.remove(), 2600);
	el.floats.append(node);
};

/**
 * The prompts keep a set order, so one coming or going moves as little as it can: the notes on top, then what E, F, J
 * and the rest do here, then the bag, and the keys that walk and look at the foot, where they always are.
 */
const KEY_ORDER = ["g", "h", "c", "space", "j", "f", "e"];
const BAG_ACTS = new Set<Act>(["bag", "eat", "stow", "sell"]);
const MOVE_KEYS = new Set(["w a s d", "w s", "a d", "w", "s", "drag", "scroll", "shift"]);
const placeOf = ({ key, act }: { key?: string; act?: Act }) => {
	const on = (key ?? "").toLowerCase();
	if (act && BAG_ACTS.has(act)) return { kind: "bag", order: 200 + (act === "bag" ? 9 : 0) };
	if (!act && on && MOVE_KEYS.has(on)) return { kind: "move", order: 300 + (on === "drag" ? 9 : on === "scroll" ? 8 : 0) };
	if (!on) return { kind: "note", order: 0 };
	const n = KEY_ORDER.indexOf(on);
	return { kind: "act", order: 100 + (n < 0 ? 0 : n + 1) };
};

let last = "";
let priced = "?";
let mooded = "";
let goaled = "?";
let tipped = "";
let quiet = 0;
let newsGone = 0;
let newsAt = -1e9;
/** The sounds that are said in a word when asked for, and when each was last said. */
const SOUNDS = { thunder: "Thunder", conch: "Conch", gasp: "Gasp", dusk: "Dusk" } as const;
const heardAt: Partial<Record<keyof typeof SOUNDS, number>> = {};
let heardLater = 0;
let answer: ((n: number) => void) | null = null;
let answers = 0;

/** The game's `Ui`, and the newer things it may call if it has them: the tell in a shark fight, and the thin meters. */
export interface Extras {
	heard(sound: keyof typeof SOUNDS, way?: string): void;
	glass(state: { line: string; power: number; x: number; y: number; r: number } | null): void;
	counter(cue: { opens: number; closes: number; now: number } | null): void;
	meters(list: { id: string; label: string; value: number; tone: "good" | "warn" | "bad" }[]): void;
	took(got: { item: string; label: string; n: number; carried: number; limit: number; stowed: boolean }): void;
	work(doing: { label: string; done: number } | null): void;
	feel(kind: FeelKind): void;
	hurt(): void;
	todo(list: Todo[]): void;
}
interface Todo {
	id: string;
	label: string;
	done: number;
	of: number;
	reward: string;
}

/** The kit's groups of parts by the name the game gives each row, and which is out: the picker shows one at a time. */
const KIT_GROUPS: Record<string, string> = { build: "Build", fit: "Fit", live: "Live" };
let builderGroup = "";
let builderHeld = "";
let builderState: Parameters<NonNullable<Ui["builder"]>>[0] = null;
$("[data-builder]").addEventListener("click", (event) => {
	const to = (event.target as Element).closest<HTMLElement>("[data-group]")?.dataset.group;
	if (!to || to === builderGroup) return;
	builderGroup = to;
	ui.builder?.(builderState);
});

/** What the tech tree asks of the Colonist's readouts: their level, and whether the workbench is in reach just now. */
export const selfNow = { level: null as number | null, bench: false };

/**
 * The small standing goals, under the goal line: each a name, a thin line that fills and "2 of 3". One that is met
 * says what it brought, for a few seconds, and goes.
 */
const todo = (() => {
	const into = $("[data-todo]");
	const met = new Map<string, number>();
	const LINGER = 6000;
	let key = "";
	let timer = 0;
	const show = (list: Todo[]) => {
		const now = performance.now();
		for (const each of list) if (each.done >= each.of && !met.has(each.id)) met.set(each.id, now);
		for (const id of [...met.keys()]) if (!list.some((each) => each.id === id && each.done >= each.of)) met.delete(id);
		const shown = list.filter((each) => now - (met.get(each.id) ?? now) < LINGER).slice(0, 3);
		const next = shown.map((each) => `${each.id}|${each.label}|${each.done}|${each.of}|${each.reward}`).join();
		if (next === key) return;
		key = next;
		into.hidden = shown.length === 0;
		const had = new Set($$("[data-todo-item][data-met]", into).map((item) => item.dataset.todoItem));
		into.innerHTML = shown
			.map((each) => {
				const share = Math.round((100 * Math.min(each.done, each.of)) / Math.max(1, each.of));
				return each.done >= each.of
					? `<p data-todo-item="${esc(each.id)}" data-met ${had.has(each.id) ? "" : "data-on"}><span>${esc(each.label)}</span><b>${esc(each.reward)}</b></p>`
					: `<p data-todo-item="${esc(each.id)}"><span>${esc(each.label)}</span><span class="bar"><i style="width:${share}%"></i></span><em>${each.done} of ${each.of}</em></p>`;
			})
			.join("");
		// A met one is taken away when its few seconds are up, whether or not the game speaks again.
		clearTimeout(timer);
		if (shown.some((each) => each.done >= each.of)) timer = window.setTimeout(() => show(list), LINGER + 50);
	};
	return show;
})();

/**
 * The counter's tell: a ring at the middle of the view closes on a mark, and the press must meet it while the two
 * touch. The word under it says the same for anyone who is not watching the ring.
 */
const cue = (() => {
	const into = $("[data-cue]");
	const ring = $("[data-cue-ring]");
	const word = $("[data-cue-word]");
	const [REST, WIDE] = [18, 54];
	let at: { opens: number; closes: number; lead: number; skew: number } | null = null;
	let frame = 0;
	const hide = () => {
		at = null;
		into.hidden = true;
		body.removeAttribute("data-cue-on");
		cancelAnimationFrame(frame);
	};
	const draw = () => {
		if (!at) return;
		const t = performance.now() / 1000 - at.skew;
		if (t > at.closes + 0.3) return hide();
		const state = t < at.opens ? "wait" : t <= at.closes ? "now" : "late";
		const left = Math.min(1, Math.max(0, (at.opens - t) / at.lead));
		// With motion reduced the ring does not close: it waits wide, then is on the mark.
		ring.setAttribute("r", String(calm() ? (state === "wait" ? WIDE : REST) : REST + (WIDE - REST) * left));
		if (into.dataset.state !== state) {
			into.dataset.state = state;
			word.textContent = state === "wait" ? "Wait" : state === "now" ? "Now" : "Late";
		}
		frame = requestAnimationFrame(draw);
	};
	return {
		set(next: { opens: number; closes: number; now: number } | null) {
			if (!next) return hide();
			const fresh = !at || Math.abs(at.opens - next.opens) > 0.01;
			at = { opens: next.opens, closes: next.closes, lead: fresh ? Math.max(0.25, next.opens - next.now) : (at?.lead ?? 1), skew: performance.now() / 1000 - next.now };
			into.hidden = false;
			body.setAttribute("data-cue-on", "");
			cancelAnimationFrame(frame);
			draw();
		},
		get up() {
			return at !== null;
		},
	};
})();
/** What the prompt line says now: the touch controls make their buttons from it. */
let lastPrompts: readonly { key?: string; label: string; act?: string }[] = [];
export const currentPrompts = () => lastPrompts.map((p) => ({ ...p }));
/** Whether the counter's ring is on screen: a press then answers it. */
export const cueUp = () => cue.up;

/** The tip's words: built again only when they change, since its place follows the pointer. */
const tipWords = (text: string, lines: string[]) => {
	const key = `${text}|${lines.join("|")}`;
	if (key === tipped) return;
	tipped = key;
	const title = document.createElement("b");
	title.textContent = text;
	el.tip.replaceChildren(
		title,
		...lines.filter(Boolean).map((line) => {
			const span = document.createElement("span");
			span.textContent = line;
			return span;
		}),
	);
};

/**
 * What a word in the corner says of itself is written under the corner, from the word's own left edge and never off
 * the right of the page. It does not follow the pointer, and it drops below any readout that reaches that far across.
 */
export const tipUnder = (word: Element, text: string, lines: string[]) => {
	el.tip.setAttribute("data-on", "");
	el.tip.toggleAttribute("data-dim", false);
	tipWords(text, lines);
	const corner = $("[data-corner]").getBoundingClientRect();
	const [w, h] = [el.tip.offsetWidth, el.tip.offsetHeight];
	const left = Math.max(8, Math.min(word.getBoundingClientRect().left, corner.right - w));
	let top = corner.bottom + 4;
	const crossed = $$("[data-status] p > *, [data-status] [data-todo] > *").some((part) => {
		const box = part.getBoundingClientRect();
		return box.width > 0 && box.right > left && box.left < left + w && box.bottom > top && box.top < top + h;
	});
	if (crossed) top = $("[data-status]").getBoundingClientRect().bottom + 4;
	el.tip.style.translate = `${Math.round(left)}px ${Math.round(top)}px`;
};

export const ui: Ui & Extras = {
	todo,
	// What was just taken rises beside the bag's count, which nudges as it ticks.
	took(got) {
		const at = $("[data-self-bag]");
		const box = at.getBoundingClientRect();
		const span = document.createElement("span");
		span.className = "good took";
		span.textContent = `+${got.n} ${got.label}${got.stowed ? " · Stowed" : ""}`;
		span.style.left = `${Math.round(box.left)}px`;
		span.style.top = `${Math.round(box.bottom + 34)}px`;
		span.addEventListener("animationend", () => span.remove());
		window.setTimeout(() => span.remove(), 2600);
		el.floats.append(span);
		const row = at.parentElement;
		row?.classList.remove("bump");
		void row?.offsetWidth;
		row?.classList.add("bump");
		tour.did("take");
	},
	// Work that takes a moment (cutting, prying): a thin line under the aim point fills as it is done.
	work(doing) {
		const into = $("[data-work]");
		into.hidden = doing === null;
		if (!doing) return;
		put("[data-work-label]", doing.label);
		$("[data-work-done]").style.width = `${Math.round(Math.min(1, Math.max(0, doing.done)) * 100)}%`;
	},
	counter: (next) => cue.set(next),
	feel,
	hurt,
	meters(list) {
		const into = $("[data-meters]");
		const key = list.map((each) => `${each.id}|${each.label}|${each.tone}`).join();
		if (into.dataset.key !== key) {
			into.dataset.key = key;
			into.innerHTML = list.map((each) => `<span data-meter="${esc(each.id)}" data-tone="${each.tone}">${esc(each.label)} <span class="bar"><i></i></span><em>${each.tone === "bad" ? "Low" : ""}</em></span>`).join("");
		}
		list.forEach((each, n) => {
			const bar = into.children[n]?.querySelector<HTMLElement>("i");
			const wide = `${Math.round(Math.min(1, Math.max(0, each.value)) * 100)}%`;
			if (bar && bar.style.width !== wide) bar.style.width = wide;
		});
		// The game's own air line stands in for the one kept here.
		body.toggleAttribute("data-air-meter", list.some((each) => each.id === "air"));
	},
	hud({ credits, residents, jobs, platforms, day, phase, weather, mood, sad, tugs, tugsFree, rank, orders, effects: hanging, power, food, water, stock, harbour, collect, larder, drift, bases }) {
		const pair = (of: { made: number; needed: number }) => `${fmt(of.made)} / ${fmt(of.needed)}`;
		const key = `${drift.state}${Math.round(drift.knots * 100)}${drift.point}${drift.hold}/${drift.need}|${bases.count}/${bases.lanes}/${bases.name}|${credits}|${residents}|${jobs}|${platforms}|${day}|${phase}|${weather}|${sad}|${tugs}|${tugsFree}|${rank}|${orders}|${hanging.join()}|${pair(power)}|${pair(food)}|${pair(water)}|${stock ? `${fmt(stock.ore)}/${fmt(stock.goods)}/${stock.store}` : ""}|${fmt(harbour.traffic)}/${fmt(harbour.capacity)}|${collect}|${Math.round(larder)}`;
		if (mood !== mooded) {
			mooded = mood;
			el.mood.innerHTML = face(7, mood);
			el.mood.setAttribute("aria-label", { happy: "Happy", fine: "Fine", sad: "Sad" }[mood]);
		}
		if (key === last) return;
		last = key;
		el.creditsRow.hidden = credits === null;
		el.credits.textContent = String(credits ?? "");
		el.jobs.textContent = String(jobs);
		el.jobs.parentElement?.toggleAttribute("data-short", jobs > residents);
		el.residents.textContent = String(residents);
		const readout = (name: string, of: { made: number; needed: number }) => {
			const b = $(`[data-${name}]`);
			b.textContent = pair(of);
			b.parentElement?.toggleAttribute("data-short", of.made < of.needed);
		};
		readout("power", power);
		readout("food", food);
		readout("water", water);
		$("[data-hud-stock]").hidden = stock === null;
		put("[data-ore]", fmt(stock?.ore ?? 0));
		put("[data-goods]", fmt(stock?.goods ?? 0));
		put("[data-larder]", larder >= 0.5 ? `Larder ${Math.round(larder)}` : "");
		$("[data-hud-collect]").hidden = collect === 0;
		put("[data-collect]", String(collect));
		// The harbour says nothing until a ship wants a berth.
		const jammed = harbour.jam > 1.005;
		$("[data-hud-harbour]").hidden = harbour.traffic <= 0 && !jammed;
		const berths = put("[data-harbour]", `${fmt(harbour.traffic)} / ${fmt(harbour.capacity)}`);
		berths.parentElement?.toggleAttribute("data-short", jammed);
		put("[data-jam]", jammed ? `Congested ×${fmt(harbour.jam)}` : "");
		put("[data-rank]", rank);
		put("[data-orders]", orders ? `${orders} on order` : "");
		put("[data-effects]", hanging.join(" · "));
		el.platforms.textContent = String(platforms);
		// The tugs matter once there is more than one, or something for one to fetch.
		$("[data-hud-tugs]").hidden = tugs < 2 && orders === 0;
		put("[data-tugs]", `${tugsFree} / ${tugs}`);
		el.day.textContent = String(day);
		const when = weather === "Clear" ? phase : `${phase} · ${weather}`;
		el.phase.textContent = when;
		put("[data-self-day]", String(day));
		put("[data-self-phase]", when);
		put("[data-fade-day]", String(day));
		put("[data-fade-phase]", when);
		el.sad.textContent = sad ? `${sad} sad` : "";
		// Drift: moving, the town shows its speed and heading and the hold it is short of. Held, the word is there to be read out and is not drawn. Pointing at it says the rest.
		const moving = drift.state !== "Anchored" && drift.state !== "Aground";
		const going = put("[data-drift]", moving ? `${drift.state} ${(Math.round(drift.knots * 100) / 100).toFixed(2)} kn ${drift.point} · Hold ${drift.hold} / ${drift.need}` : drift.state);
		going.toggleAttribute("data-warn", drift.state !== "Anchored");
		going.toggleAttribute("data-held", drift.state === "Anchored");
		$("[data-hud-bases]").hidden = bases.count < 2;
		put("[data-base]", `${bases.name} · 1 of ${bases.count}${bases.lanes ? ` · ${bases.lanes} lane${bases.lanes === 1 ? "" : "s"}` : ""}`);
	},
	prices(costs, credits, bills) {
		const key = `${credits}|${Object.values(costs).join()}|${bills ? Object.values(bills).map((bill) => `${bill.text}${bill.short}`).join() : ""}`;
		if (key === priced) return;
		priced = key;
		body.toggleAttribute("data-bills", bills !== undefined);
		const build = $("[data-build]");
		for (const button of $$<HTMLButtonElement>("button[data-id]", build)) {
			const id = button.dataset.id ?? "";
			const cost = costs[id];
			// In Survival each price is the materials it takes, or the level it waits for.
			const bill = bills?.[id];
			const tag = button.querySelector("b");
			const text = bill ? bill.text : credits === null || cost === undefined ? "" : String(cost);
			if (tag && tag.textContent !== text) tag.textContent = text;
			// A bill that is not a list of materials is a lock: the level it waits for, or the workbench it is learned at.
			const locked = bill ? bill.text !== "" && !/^\d/.test(bill.text) : false;
			button.toggleAttribute("data-locked", locked);
			button.toggleAttribute("data-dear", bill ? bill.short : credits !== null && cost !== undefined && cost > credits);
			button.dataset.cost = cost === undefined ? "" : String(cost);
		}
		build.dataset.credits = credits === null ? "" : String(credits);
		build.dispatchEvent(new Event("priced"));
	},
	float(text, x, y, tone) {
		const span = document.createElement("span");
		span.textContent = text;
		if (tone) span.className = tone;
		drift(span, x, y);
	},
	floatFace(id, mood, x, y) {
		const span = document.createElement("span");
		span.className = "face";
		span.innerHTML = face(id, mood);
		drift(span, x, y);
	},
	goals(next) {
		const key = next ? `${next.chapter}|${next.label}|${next.items.map((item) => `${item.label}${item.done}`).join()}` : "";
		if (key === goaled) return;
		goaled = key;
		const row = $("[data-goals]");
		row.replaceChildren();
		if (!next) return;
		const head = document.createElement("i");
		head.textContent = [next.chapter, next.label ? `To ${next.label}` : ""].filter(Boolean).join(" · ");
		row.append(head);
		const met = next.items.filter((item) => item.done).length;
		// On a small screen the met ones fold into a count.
		if (met) {
			const tally = document.createElement("em");
			tally.textContent = `${met} of ${next.items.length} met`;
			row.append(tally);
		}
		for (const item of next.items) {
			const span = document.createElement("span");
			span.textContent = item.label;
			span.toggleAttribute("data-done", item.done);
			if (item.done) span.setAttribute("aria-label", `${item.label}: met`);
			row.append(span);
		}
	},
	tip(text, x = 0, y = 0, dim = false, lines = [], clear = null) {
		el.tip.toggleAttribute("data-on", text !== null);
		if (text === null) return;
		tipWords(text, lines);
		el.tip.toggleAttribute("data-dim", dim);
		// Beside the pointer, kept on screen: it flips above or left when it would run off the edge.
		const box = canvas.getBoundingClientRect();
		const [w, h] = [el.tip.offsetWidth, el.tip.offsetHeight];
		const [px, py] = [box.left + x, box.top + y];
		let left = px + 16 + w > innerWidth - 8 ? Math.max(8, px - 12 - w) : px + 16;
		let top = py + 18 + h > innerHeight - 8 ? Math.max(8, py - 10 - h) : py + 18;
		if (clear) {
			// About a deck, with something in hand: written beside the deck, level with the pointer, and not on it. To
			// its right, else its left, else over it.
			const [l, t, r, b] = [box.left + clear.left, box.top + clear.top, box.left + clear.right, box.top + clear.bottom];
			left = r + 12;
			top = Math.min(Math.max(8, py - h / 2), innerHeight - 8 - h);
			if (left + w > innerWidth - 8) left = l - 12 - w;
			if (left < 8) {
				left = Math.min(Math.max(8, px - w / 2), innerWidth - 8 - w);
				top = t - 10 - h < 8 ? b + 10 : t - 10 - h;
			}
		}
		el.tip.style.translate = `${Math.round(left)}px ${Math.round(top)}px`;
	},
	banner(text) {
		el.banner.textContent = text;
		again(el.banner);
	},
	bump(which) {
		const row = which === "credits" ? el.creditsRow : el.residentsRow;
		row.classList.remove("bump");
		void row.offsetWidth;
		row.classList.add("bump");
	},
	talk(person) {
		clearTimeout(quiet);
		el.talk.toggleAttribute("data-on", person !== null);
		if (!person) return;
		el.talkFace.innerHTML = face(person.id, person.mood);
		el.talkWords.innerHTML = scribble(person.id === SUPPLIER ? 5 : 8);
		put("[data-talk-name]", person.name);
		put("[data-talk-job]", person.job);
		el.talkLabel.textContent = person.label || { happy: "Happy", fine: "Fine", sad: "Sad" }[person.mood];
		// Who they are, in a line or two, and what they said: the scribble is still the picture of it.
		const more = person as typeof person & { bio?: string[]; says?: string };
		$("[data-talk-bio]").replaceChildren(
			...(more.bio ?? []).slice(0, 2).map((line) => {
				const span = document.createElement("span");
				span.textContent = line;
				return span;
			}),
		);
		put("[data-talk-says]", more.says ?? "");
		el.talk.dataset.mood = person.mood;
		// The supplier stays on the line while the shop is open; anyone else says their piece and goes.
		quiet = window.setTimeout(() => {
			if (body.hasAttribute("data-shop") && app.game) ui.talk(app.game.supplier("fine"));
			else el.talk.removeAttribute("data-on");
		}, 5200 + Math.min(6000, (more.says?.length ?? 0) * 55));
	},
	did: (step) => tour.did(step),
	incident(card, pick) {
		const into = el.incident;
		into.hidden = card === null;
		body.toggleAttribute("data-card", card !== null);
		answer = card ? (pick ?? null) : null;
		answers = card?.choices.length ?? 0;
		if (!card) return;
		into.innerHTML = `<span class="who">${face(card.who.id, card.who.mood)}</span><span class="said"><strong>${esc(card.who.name)}</strong><span class="job"><span>${esc(card.who.job)}</span></span><p>${card.says}</p><span class="answers">${card.choices
			.map((choice, n) => `<button type="button" data-answer="${n}" ${choice.dim ? "data-dear" : ""}><i aria-hidden="true">${n + 1}</i><span>${choice.label}<small>${choice.note}</small></span></button>`)
			.join("")}</span></span>`;
		into.onclick = (event) => {
			const button = (event.target as Element).closest<HTMLButtonElement>("[data-answer]");
			if (button) pick?.(Number(button.dataset.answer));
		};
	},
	prompt(actions) {
		lastPrompts = actions ?? [];
		const into = el.prompt;
		// Drawn again when what it says changes, or when a key in it has been given a new place.
		const key = `${keys.version}${JSON.stringify(actions ?? [])}`;
		selfNow.bench = actions?.some((action) => action.act === "tech" || action.act === "make") ?? false;
		if (into.dataset.key === key) return;
		into.dataset.key = key;
		if (actions?.some((action) => action.act)) tour.did("ready");
		// Each is a key and a word to read; the ones a key acts on can be tapped instead.
		into.replaceChildren(
			...(actions ?? []).map((action) => {
				const { key: on, label, act } = action;
				const item = document.createElement(act ? "button" : "span");
				if (act) {
					(item as HTMLButtonElement).type = "button";
					item.dataset.act = act;
				}
				const { kind, order } = placeOf(action);
				item.dataset.kind = kind;
				item.style.order = String(order);
				const name = document.createElement("i");
				name.textContent = keys.text(on ?? "");
				const word = document.createElement("span");
				word.textContent = label;
				item.append(name, word);
				return item;
			}),
		);
	},
	builder(state) {
		const bar = $("[data-builder]");
		bar.hidden = state === null;
		body.toggleAttribute("data-building", state !== null);
		builderState = state;
		// The kit is three groups of parts, and one of them is out at a time: the one the part in hand is in, until
		// another is asked for by name. Their names are the first row.
		const groups = state ? state.rows.filter((one) => KIT_GROUPS[one.name] !== undefined) : [];
		const holds = groups.find((one) => one.list.some((part) => part.on))?.name ?? "";
		if (holds !== builderHeld || !groups.some((one) => one.name === builderGroup)) builderGroup = holds || (groups[0]?.name ?? "");
		builderHeld = holds;
		const said = state ? `${builderGroup}${JSON.stringify(state)}` : "";
		if (bar.dataset.key === said) return;
		bar.dataset.key = said;
		const row = (name: string, list: { label: string; on: boolean }[]) => {
			const line = document.createElement("p");
			line.dataset.row = name;
			line.hidden = KIT_GROUPS[name] !== undefined && name !== builderGroup;
			line.append(
				...list.map((one, n) => {
					const button = document.createElement("button");
					button.type = "button";
					button.dataset.pick = String(n);
					button.setAttribute("aria-pressed", String(one.on));
					button.textContent = one.label;
					return button;
				}),
			);
			return line;
		};
		const toggle = (name: string, label: string, on: boolean) => {
			const button = document.createElement("button");
			button.type = "button";
			button.dataset[name] = "";
			button.setAttribute("aria-pressed", String(on));
			button.textContent = label;
			return button;
		};
		const names = document.createElement("p");
		names.dataset.groups = "";
		names.append(
			...groups.map((one) => {
				const button = document.createElement("button");
				button.type = "button";
				button.dataset.group = one.name;
				button.setAttribute("aria-pressed", String(one.name === builderGroup));
				button.textContent = KIT_GROUPS[one.name] ?? one.name;
				return button;
			}),
		);
		bar.replaceChildren(...(state ? [...(groups.length > 1 ? [names] : []), ...state.rows.map((one) => row(one.name, one.list))] : []));
		if (state) bar.lastElementChild?.append(toggle("turn", "Turn", false), toggle("pass", state.pass ? "Walk-through" : "Solid", state.pass));
		// Outside Creative: what the part in hand costs, and what is held of each thing it takes, short ones marked.
		if (state?.cost) {
			const line = document.createElement("p");
			line.dataset.cost = "";
			const need = document.createElement("span");
			need.dataset.need = "";
			need.textContent = `Cost ${state.cost.need}`;
			const held = document.createElement("span");
			held.dataset.have = "";
			held.append(
				"Have ",
				...state.cost.have.flatMap((one, n) => {
					const span = document.createElement("span");
					span.textContent = one.text;
					span.toggleAttribute("data-short", one.short);
					return n ? [" · ", span] : [span];
				}),
			);
			line.append(need, ...(state.cost.have.length ? [held] : []));
			bar.prepend(line);
		}
	},
	helm(state) {
		el.helm.hidden = state === null;
		body.toggleAttribute("data-helm-on", state !== null);
		// The boats to change to, by name: built again only when the list or the one in use changes, so a click lands.
		const fleet = state?.fleet ?? null;
		const boats = $("[data-boats]");
		boats.hidden = fleet === null;
		const key = fleet ? fleet.map((one) => `${one.id}${one.on ? "*" : ""}`).join(" ") : "";
		if (boats.dataset.key !== key) {
			boats.dataset.key = key;
			boats.replaceChildren(
				...(fleet ?? []).map((one) => {
					const button = document.createElement("button");
					button.type = "button";
					button.dataset.boat = one.id;
					button.setAttribute("aria-pressed", String(one.on));
					button.textContent = one.name;
					return button;
				}),
			);
		}
		if (!state) return;
		put("[data-helm-knots]", (Math.round(state.knots * 10) / 10).toFixed(1));
		put("[data-helm-way]", state.astern ? "kn astern" : "kn");
		put("[data-helm-heading]", `${String(state.degrees).padStart(3, "0")}°`);
		put("[data-helm-point]", state.point);
		put("[data-helm-engine]", state.engine);
		// The tank or the battery: a plain bar, how far it goes, and what is going into it. Low is amber, empty is red.
		const fuel = state.fuel ?? null;
		const gauge = $("[data-helm-fuel]");
		gauge.hidden = fuel === null;
		if (fuel) {
			gauge.dataset.tone = fuel.tone;
			put("[data-helm-fuel-label]", fuel.label);
			const bar = gauge.querySelector<HTMLElement>(".bar");
			const width = `${Math.round(Math.min(1, Math.max(0, fuel.level)) * 100)}%`;
			const fill = bar?.querySelector<HTMLElement>("i");
			if (fill && fill.style.width !== width) fill.style.width = width;
			bar?.setAttribute("aria-label", `${fuel.label} ${width}`);
			put("[data-helm-range]", fuel.range);
			put("[data-helm-sun]", fuel.note);
		}
		$("[data-helm-towing]").hidden = state.tow === null;
		put("[data-helm-tow]", state.tow ?? "");
		put("[data-helm-berth]", state.berth ? `Berth ${state.berth}` : "");
		// The mark steered for, and the bearing to it.
		$("[data-helm-steer]").hidden = !state.steer;
		put("[data-helm-mark]", state.steer?.label ?? "");
		put("[data-helm-bearing]", state.steer ? `${String(state.steer.degrees).padStart(3, "0")}°` : "");
		put("[data-helm-toward]", state.steer?.point ?? "");
	},
	// A sound said in a word, for whoever has asked for that (Settings): on the news line, as news is. It waits for news
	// that has only just come up to have been read, and the same sound is not said again within a few seconds.
	// The magnifying glass at the eye: what is under its lens, named in a line beside it, and how strong the glass is.
	glass(state) {
		const into = el.glass;
		if (!state) {
			if (!into.hidden) into.hidden = true;
			return;
		}
		const box = canvas.getBoundingClientRect();
		// Beside the lens; over it where a thumb's words stand beside it, and under it where the view is too narrow for either.
		const at = document.querySelector(".touch[data-on]") ? "over" : state.x + state.r + 16 * 14 > box.width ? "under" : "beside";
		into.hidden = false;
		if (into.dataset.at !== at) into.dataset.at = at;
		into.style.left = `${Math.round(box.left + (at === "beside" ? state.x + state.r : state.x))}px`;
		into.style.top = `${Math.round(box.top + (at === "beside" ? state.y : at === "over" ? state.y - state.r : state.y + state.r))}px`;
		const [name, strength] = [into.children[0] as HTMLElement, into.children[1] as HTMLElement];
		if (name.textContent !== state.line) name.textContent = state.line;
		const power = `${state.power}×`;
		if (strength.textContent !== power) strength.textContent = power;
	},
	heard(sound, way) {
		if (!prefs.captions) return;
		const now = performance.now();
		if (now - (heardAt[sound] ?? -1e9) < 6000) return;
		const fresh = el.news.hasAttribute("data-on") && !el.news.hasAttribute("data-sound") ? 3000 - (now - newsAt) : 0;
		if (fresh > 0) {
			clearTimeout(heardLater);
			heardLater = window.setTimeout(() => ui.heard(sound, way), fresh + 50);
			return;
		}
		heardAt[sound] = now;
		ui.news([SOUNDS[sound], way].filter(Boolean).join(" · "));
		el.news.setAttribute("data-sound", sound);
	},
	news(text, tone) {
		newsAt = performance.now();
		el.news.removeAttribute("data-sound");
		el.news.textContent = text;
		el.news.dataset.tone = tone ?? "";
		again(el.news);
		// Said and gone: the line gives back the room it took, and the tour's line and the race come back up under it.
		clearTimeout(newsGone);
		newsGone = window.setTimeout(() => el.news.removeAttribute("data-on"), 4700);
	},
	say(text, x, y) {
		ui.tip(text, x, y);
		window.setTimeout(() => ui.tip(null), 1400);
	},
	body(state) {
		el.self.hidden = state === null;
		selfNow.level = state?.level?.level ?? null;
		if (!state) return;
		put("[data-self-lives]", `${state.lives}`);
		$("[data-self-lives]").parentElement?.toggleAttribute("data-short", state.lives <= 1);
		const air = $("[data-self-breath]");
		air.hidden = state.breath === null;
		if (state.breath) {
			$("[data-self-air]").style.width = `${Math.round((100 * state.breath.have) / state.breath.most)}%`;
			put("[data-self-seconds]", `${Math.ceil(state.breath.have)} s`);
			air.toggleAttribute("data-short", state.breath.have <= 7);
		}
		$("[data-self-food]").style.width = `${Math.round(state.fed)}%`;
		$("[data-self-fed]").toggleAttribute("data-short", state.fed < 20);
		put("[data-self-fedword]", state.fed < 20 ? "Hungry" : "");
		put("[data-self-bag]", `${state.bag.count} / ${state.bag.limit}`);
		$("[data-self-bag]").parentElement?.toggleAttribute("data-short", state.bag.count >= state.bag.limit);
		put("[data-self-store]", [state.bag.count >= state.bag.limit ? "Full" : "", state.bag.stored ? `Store ${state.bag.stored}` : ""].filter(Boolean).join(" · "));
		$("[data-self-levels]").hidden = state.level === null;
		put("[data-self-level]", `${state.level?.level ?? ""}`);
		$("[data-self-progress]").style.width = `${state.level?.span ? Math.round((100 * state.level.into) / state.level.span) : 0}%`;
		put("[data-self-xp]", state.level?.span ? `${state.level.into} / ${state.level.span}` : "");
		put("[data-self-warn]", state.warn);
		put("[data-self-hint]", state.hint);
	},
	fade(text) {
		const into = $("[data-fade]");
		into.toggleAttribute("data-on", text !== null);
		if (text !== null) put("[data-fade-text]", text);
	},
	closing(ending) {
		put("[data-closing-day]", ending.lines[0] ?? "");
		told($("[data-closing-lines]"), ending.lines.slice(1, -1));
		put("[data-closing-line]", ending.lines[ending.lines.length - 1] ?? "");
		$("[data-closing]").hidden = false;
	},
	lost(_day, ending) {
		put("[data-over-title]", ending.title);
		put("[data-over-day]", ending.lines[0] ?? "");
		told($("[data-over-lines]"), ending.lines.slice(1));
		$("[data-over]").hidden = false;
	},
	won(_day, ending) {
		put("[data-won-day]", `${ending.title.replace("Independence ", "")} · ${ending.lines[0] ?? ""}`);
		told($("[data-won-lines]"), ending.lines.slice(1));
		$("[data-won]").hidden = false;
	},
};

/** A card's answers, by the number beside each. */
export const answerCard = (n: number) => {
	if (!answer || n < 0 || n >= answers) return false;
	answer(n);
	return true;
};
