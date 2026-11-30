/**
 * Free at Sea, the game. The world is the lab's Tessellate scene (`src/lab/tessellate`); this file is its page
 * script grown into a start screen, a game loop and the words around it.
 */
import "@fontsource/anton";
import { onFrame, reducedMotion } from "@/lab/lib/motion";
import { createAudio } from "./game/audio";
import { face, type Mood, scribble } from "./game/faces";
import { clearWater, thinOut } from "./game/raft";
import { createScenery, PLACES } from "./game/scenery";
import { createSeabed, SEABED, type SeabedId } from "./game/seabed";
import { createCreatures } from "./game/creatures";
import { createFollow } from "./game/follow";
import { CRUISE } from "./game/helm";
import { type Act, createGame, type Game, SUPPLIER, type Ui } from "./game/game";
import type { ItemId } from "./game/survive";
import { clearWorld, loadWorld, newWorld, storeWorld, type WorldHost } from "./game/bases";
import { createSurvey } from "./game/survey";
import { climateLines, fmt, modeLines, placeLines, playLines, policyLines, siteLines, taxLines } from "./game/economy";
import {
	BUILDS,
	type BuildId,
	effects,
	GOVERNMENTS,
	LAWS,
	lookFor,
	MAPS,
	MODES,
	mixLook,
	pips,
	type PlatformId,
	PLATFORMS,
	surveySites,
	TAX_STEP,
} from "./game/world";

const PREFS_KEY = "free-at-sea:prefs:1";
const SLOW_FRAME = 1 / 38;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector) as T;
const canvas = $<HTMLCanvasElement>("canvas[data-tessellate]");

// Where the HUD ends, so news and cards sit under it however many rows it wraps to.
{
	const hud = $("[data-hud]");
	const measure = () => document.documentElement.style.setProperty("--hud-end", `${Math.round(hud.getBoundingClientRect().bottom)}px`);
	new ResizeObserver(measure).observe(hud);
	addEventListener("resize", measure);
}
const body = document.body;

const prefs = (() => {
	try {
		return JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as { map?: string; place?: string; mode?: string; rule?: string; play?: string; weather?: string; name?: string; muted?: boolean; toured?: boolean };
	} catch {
		return {};
	}
})();
const remember = () => {
	try {
		localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
	} catch {}
};

const audio = createAudio();
audio.setMuted(prefs.muted ?? false);

let game: Game | null = null;
/** Goes to another base: set once the scene is up. */
let goTo: ((n: number) => void) | null = null;
/** Opens or shuts the bag's list: set once it is built. */
let bagToggle: (() => void) | null = null;

/** A row of words, one chosen. */
const chooser = <T extends { id: string; label: string }>(row: HTMLElement, items: readonly T[], initial: string | undefined, onPick: (item: T) => void, about?: (item: T) => string[]) => {
	let chosen = items.find((item) => item.id === initial) ?? (items[0] as T);
	// What the chosen one does, in a line under the row; hovering any of them shows the same by the pointer.
	const line = document.createElement("p");
	line.className = "about";
	if (about) row.after(line);
	const buttons = items.map((item) => {
		const button = document.createElement("button");
		button.type = "button";
		button.role = "radio";
		button.textContent = item.label;
		if (about) {
			button.dataset.about = about(item).join("|");
			button.dataset.aboutTitle = item.label;
		}
		button.addEventListener("click", () => {
			chosen = item;
			paint();
			audio.start().then(() => audio.choose());
			onPick(item);
		});
		row.append(button);
		return button;
	});
	const paint = () => {
		buttons.forEach((button, i) => button.setAttribute("aria-checked", String(items[i] === chosen)));
		line.textContent = about?.(chosen).join(" · ") ?? "";
	};
	paint();
	return { get: () => chosen };
};

/** The tour: one line at a time, each waiting for the player to do the thing. */
const tour = (() => {
	const STEPS = [
		{ wait: "look", text: "Drag to look around. Scroll or pinch to zoom." },
		{ wait: "fish", text: "Tap open water beside the quay to cast a net: food for the larder and a few credits. Richer water lands more. As a colonist, stand on the quay and press F." },
		{ wait: "shop", text: "Open the Supplier. Point at anything in the list to see what it makes and needs. Pick Flotation." },
		{ wait: "order", text: "Tap a marked berth. The yard builds the platform and a tug tows it in." },
		{ wait: "moor", text: "Wait for the tug to moor it. You can order more berths meanwhile." },
		{ wait: "build", text: "Pick House and tap the bare deck. Residents pay rent, eat food and use power." },
		{ wait: "talk", text: "Tap the house to ask how they are. A household that stays sad leaves." },
		{ wait: "collect", text: "Order another deck and build Fish. Its catch piles up at the pen and a flag goes up: tap the pen to collect. Mines and rigs work the same; a Drone pad collects for you." },
		{ wait: "hall", text: "Open Town Hall. Tax is your income: a higher rate pays more and costs mood." },
		{ wait: "place", text: "Pick any build and point at a bare deck: green marks a good spot, red a bad one, and the lines say why. Mining beside Fish or a House is bad. Press Escape to put it away." },
		{ wait: "end", text: "Power reaches 3 decks from Solar or a Port; Streets carry it further. Docks on the town's edge keep the Harbour clear. Each anchor holds 4 platforms: a town with too few drifts, and Sea drops more. The line under the readouts is this chapter's goal. Reach Country to win." },
	] as const;
	const el = $("[data-tour]");
	const text = $("[data-tour-text]");
	let at = -1;
	let timer = 0;
	const show = () => {
		const step = STEPS[at];
		el.hidden = !step;
		if (!step) return;
		text.textContent = step.text;
		el.style.animation = "none";
		void el.offsetWidth;
		el.style.animation = "";
		clearTimeout(timer);
		if (step.wait === "end") timer = window.setTimeout(() => stop(), 16000);
		// Pointing is not something the game reports: this step moves on by itself.
		if (step.wait === "place")
			timer = window.setTimeout(() => {
				at++;
				show();
			}, 16000);
	};
	const stop = () => {
		at = -1;
		prefs.toured = true;
		remember();
		show();
	};
	$("[data-tour-skip]").addEventListener("click", stop);
	return {
		start() {
			at = 0;
			show();
		},
		did(what: string) {
			if (STEPS[at]?.wait !== what) return;
			at++;
			audio.choose();
			show();
		},
	};
})();

const ui: Ui = (() => {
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
		floats: $("[data-floats]"),
		banner: $("[data-banner]"),
		talk: $("[data-talk]"),
		talkFace: $("[data-talk-face]"),
		talkWords: $("[data-talk-words]"),
		talkLabel: $("[data-talk-label]"),
	};
	let last = "";
	let priced = "?";
	let mooded = "";
	let goaled = "?";
	let tipped = "";
	let quiet = 0;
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
		el.floats.append(node);
	};
	return {
		hud({ credits, residents, jobs, platforms, day, phase, weather, mood, sad, tugs, tugsFree, rank, orders, effects: hanging, power, food, stock, harbour, collect, larder, drift, bases }) {
			const pair = (of: { made: number; needed: number }) => `${fmt(of.made)} / ${fmt(of.needed)}`;
			const key = `${drift.state}${Math.round(drift.knots * 100)}${drift.point}${drift.hold}/${drift.need}|${bases.count}/${bases.lanes}/${bases.name}|${credits}|${residents}|${jobs}|${platforms}|${day}|${phase}|${weather}|${sad}|${tugs}|${tugsFree}|${rank}|${orders}|${hanging.join()}|${pair(power)}|${pair(food)}|${stock ? `${fmt(stock.ore)}/${fmt(stock.goods)}/${stock.store}` : ""}|${fmt(harbour.traffic)}/${fmt(harbour.capacity)}|${collect}|${Math.round(larder)}`;
			if (mood !== mooded) {
				mooded = mood;
				el.mood.innerHTML = face(7, mood);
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
			$("[data-hud-stock]").hidden = stock === null;
			$("[data-ore]").textContent = fmt(stock?.ore ?? 0);
			$("[data-goods]").textContent = fmt(stock?.goods ?? 0);
			$("[data-larder]").textContent = larder >= 0.5 ? `Larder ${Math.round(larder)}` : "";
			$("[data-hud-collect]").hidden = collect === 0;
			$("[data-collect]").textContent = String(collect);
			const berths = $("[data-harbour]");
			berths.textContent = `${fmt(harbour.traffic)} / ${fmt(harbour.capacity)}`;
			berths.parentElement?.toggleAttribute("data-short", harbour.jam > 1.005);
			$("[data-jam]").textContent = harbour.jam > 1.005 ? `Congested ×${fmt(harbour.jam)}` : "";
			$("[data-rank]").textContent = rank;
			$("[data-orders]").textContent = orders ? `${orders} on order` : "";
			$("[data-effects]").textContent = hanging.join(" · ");
			el.platforms.textContent = String(platforms);
			$("[data-tugs]").textContent = `${tugsFree} / ${tugs}`;
			el.day.textContent = String(day);
			el.phase.textContent = weather === "Clear" ? phase : `${phase} · ${weather}`;
			el.sad.textContent = sad ? `${sad} sad` : "";
			// Drift: how fast and which way the town is going, and what holds it.
			const moving = drift.state !== "Anchored" && drift.state !== "Aground";
			const going = $("[data-drift]");
			// Held, it is one word; moving, its speed and heading and the hold it is short of. Pointing at it says the rest.
			going.textContent = moving ? `${(Math.round(drift.knots * 100) / 100).toFixed(2)} kn ${drift.point} · Hold ${drift.hold} / ${drift.need}` : drift.state;
			going.toggleAttribute("data-warn", drift.state !== "Anchored");
			$("[data-hud-bases]").hidden = bases.count < 2;
			$("[data-base]").textContent = `${bases.name} · 1 of ${bases.count}${bases.lanes ? ` · ${bases.lanes} lane${bases.lanes === 1 ? "" : "s"}` : ""}`;
		},
		prices(costs, credits, bills) {
			const key = `${credits}|${Object.values(costs).join()}|${bills ? Object.values(bills).map((bill) => `${bill.text}${bill.short}`).join() : ""}`;
			if (key === priced) return;
			priced = key;
			body.toggleAttribute("data-bills", bills !== undefined);
			for (const button of document.querySelectorAll<HTMLButtonElement>("[data-build] button[data-id]")) {
				const cost = costs[button.dataset.id ?? ""];
				// In Survival each price is the materials it takes.
				const bill = bills?.[button.dataset.id ?? ""];
				const tag = button.querySelector("b");
				if (tag) tag.textContent = bill ? bill.text : credits === null || cost === undefined ? "" : String(cost);
				button.toggleAttribute("data-dear", bill ? bill.short : credits !== null && cost !== undefined && cost > credits);
			}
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
			head.textContent = next.chapter ? `${next.chapter} · To ${next.label}` : `To ${next.label}`;
			row.append(head);
			for (const item of next.items) {
				const span = document.createElement("span");
				span.textContent = item.label;
				span.toggleAttribute("data-done", item.done);
				row.append(span);
			}
		},
		tip(text, x = 0, y = 0, dim = false, lines = []) {
			el.tip.toggleAttribute("data-on", text !== null);
			if (text === null) return;
			// The words are only rebuilt when they change; the place follows the pointer.
			const key = `${text}|${lines.join("|")}`;
			if (key !== tipped) {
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
			}
			el.tip.toggleAttribute("data-dim", dim);
			// Beside the pointer, kept on screen: it flips above or left when it would run off the edge.
			const box = canvas.getBoundingClientRect();
			const [w, h] = [el.tip.offsetWidth, el.tip.offsetHeight];
			const [px, py] = [box.left + x, box.top + y];
			const left = px + 16 + w > innerWidth - 8 ? Math.max(8, px - 12 - w) : px + 16;
			const top = py + 18 + h > innerHeight - 8 ? Math.max(8, py - 10 - h) : py + 18;
			el.tip.style.translate = `${left}px ${top}px`;
		},
		banner(text) {
			el.banner.textContent = text;
			el.banner.removeAttribute("data-on");
			void el.banner.offsetWidth;
			el.banner.setAttribute("data-on", "");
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
			$("[data-talk-name]").textContent = person.name;
			$("[data-talk-job]").textContent = person.job;
			el.talkLabel.textContent = person.label || { happy: "Happy", fine: "Fine", sad: "Sad" }[person.mood];
			el.talk.dataset.mood = person.mood;
			// The supplier stays on the line while the shop is open; anyone else says their piece and goes.
			quiet = window.setTimeout(() => {
				if (body.hasAttribute("data-shop") && game) ui.talk(game.supplier("fine"));
				else el.talk.removeAttribute("data-on");
			}, 5200);
		},
		did: (step) => tour.did(step),
		incident(card, pick) {
			const el = $("[data-incident]");
			el.hidden = card === null;
			if (!card) return;
			el.innerHTML = `<span class="who">${face(card.who.id, card.who.mood)}</span><span class="said"><strong>${card.who.name}</strong><span class="job"><span>${card.who.job}</span></span><p>${card.says}</p><span class="answers">${card.choices.map((choice, n) => `<button type="button" data-answer="${n}" ${choice.dim ? "data-dear" : ""}>${choice.label}<small>${choice.note}</small></button>`).join("")}</span></span>`;
			el.onclick = (event) => {
				const button = (event.target as Element).closest<HTMLButtonElement>("[data-answer]");
				if (button) pick?.(Number(button.dataset.answer));
			};
		},
		prompt(actions) {
			const el = $("[data-prompt]");
			const key = JSON.stringify(actions ?? []);
			if (el.dataset.key === key) return;
			el.dataset.key = key;
			// Each is a word to read; the ones a key acts on can be tapped instead.
			el.replaceChildren(
				...(actions ?? []).map(({ key: on, label, act }) => {
					const item = document.createElement(act ? "button" : "span");
					if (act) {
						(item as HTMLButtonElement).type = "button";
						item.dataset.act = act;
					}
					const name = document.createElement("i");
					name.textContent = on ?? "";
					item.append(...(on ? [name] : []), label);
					return item;
				}),
			);
		},
		helm(state) {
			const el = $("[data-helm]");
			el.hidden = state === null;
			if (!state) return;
			const set = (name: string, text: string) => {
				const node = $(`[data-helm-${name}]`);
				if (node.textContent !== text) node.textContent = text;
			};
			set("knots", (Math.round(state.knots * 10) / 10).toFixed(1));
			set("way", state.astern ? "kn astern" : "kn");
			set("heading", `${String(state.degrees).padStart(3, "0")}°`);
			set("point", state.point);
			set("engine", state.engine);
			$("[data-helm-towing]").hidden = state.tow === null;
			set("tow", state.tow ?? "");
			set("berth", state.berth ? `Berth ${state.berth}` : "");
		},
		news(text, tone) {
			const el = $("[data-news]");
			el.textContent = text;
			el.dataset.tone = tone ?? "";
			el.removeAttribute("data-on");
			void el.offsetWidth;
			el.setAttribute("data-on", "");
		},
		say(text, x, y) {
			ui.tip(text, x, y);
			window.setTimeout(() => ui.tip(null), 1400);
		},
		body(state) {
			const el = $("[data-self]");
			el.hidden = state === null;
			if (!state) return;
			const set = (name: string, text: string) => {
				const node = $(`[data-self-${name}]`);
				if (node.textContent !== text) node.textContent = text;
			};
			set("lives", `${state.lives}`);
			$("[data-self-lives]").parentElement?.toggleAttribute("data-short", state.lives <= 1);
			const air = $("[data-self-breath]");
			air.hidden = state.breath === null;
			if (state.breath) {
				$("[data-self-air]").style.width = `${Math.round((100 * state.breath.have) / state.breath.most)}%`;
				set("seconds", `${Math.ceil(state.breath.have)} s`);
				air.toggleAttribute("data-short", state.breath.have <= 7);
			}
			$("[data-self-food]").style.width = `${Math.round(state.fed)}%`;
			$("[data-self-fed]").toggleAttribute("data-short", state.fed < 20);
			set("bag", `${state.bag.count} / ${state.bag.limit}`);
			$("[data-self-bag]").parentElement?.toggleAttribute("data-short", state.bag.count >= state.bag.limit);
			set("store", state.bag.stored ? `Store ${state.bag.stored}` : "");
			$("[data-self-levels]").hidden = state.level === null;
			set("level", `${state.level?.level ?? ""}`);
			set("xp", state.level && state.level.span ? `${state.level.into} / ${state.level.span}` : "");
			set("warn", state.warn);
			set("hint", state.hint);
		},
		fade(text) {
			const el = $("[data-fade]");
			el.toggleAttribute("data-on", text !== null);
			if (text !== null) $("[data-fade-text]").textContent = text;
		},
		closing(ending) {
			$("[data-closing-day]").textContent = ending.lines[0] ?? "";
			told($("[data-closing-lines]"), ending.lines.slice(1, -1));
			$("[data-closing-line]").textContent = ending.lines[ending.lines.length - 1] ?? "";
			$("[data-closing]").hidden = false;
		},
		lost(_day, ending) {
			$("[data-over-title]").textContent = ending.title;
			$("[data-over-day]").textContent = ending.lines[0] ?? "";
			told($("[data-over-lines]"), ending.lines.slice(1));
			$("[data-over]").hidden = false;
		},
		won(_day, ending) {
			$("[data-won-day]").textContent = `${ending.title.replace("Independence ", "")} · ${ending.lines[0] ?? ""}`;
			told($("[data-won-lines]"), ending.lines.slice(1));
			$("[data-won]").hidden = false;
		},
	};
})();

/** One of the corner's lists is open at a time. */
const PANELS = ["hall", "sea", "fleet", "bases", "bag"] as const;
const panel = (name: (typeof PANELS)[number] | null, toggle = true) => {
	let shown = false;
	for (const other of PANELS) {
		const el = $(`[data-${other}]`);
		const on = other === name && (!toggle || el.hidden);
		el.hidden = !on;
		$(`[data-${other}-open]`).setAttribute("aria-expanded", String(on));
		shown ||= on;
	}
	return shown;
};
const signed = (v: number) => `${v > 0 ? "+" : "−"}${fmt(Math.abs(v))}`;

/** Town Hall: the tax, how the town is run, and its laws. */
const hall = (() => {
	const el = $("[data-hall]");
	const open = $<HTMLButtonElement>("[data-hall-open]");
	const LABELS = { tax: "Tax", fishTax: "Fish tax", mineTax: "Mining tax" } as const;
	/** The numbers under each rate: what it brings now, and what a step down or up would bring and do. They change as the town does, so only they are rewritten while the list is open. */
	const figures = () => {
		if (!game || el.hidden) return;
		const town = game.town();
		const sting = GOVERNMENTS.find((g) => g.id === town.government)?.sting ?? 1;
		const taxes = game.taxes();
		const put = (selector: string, text: string) => {
			const node = el.querySelector<HTMLElement>(selector);
			if (node && node.textContent !== text) node.textContent = text;
		};
		put("[data-takings]", `Taxes ${fmt(taxes.income)} / shift${taxes.upkeep ? ` · Laws −${taxes.upkeep}` : ""}`);
		put("[data-unrest]", [taxes.unrest < -0.05 ? `Tax changes: mood ${signed(taxes.unrest)}` : "", taxes.wait ? `A change in the next ${taxes.wait} s: mood −${fmt(taxes.penalty)}` : ""].filter(Boolean).join(" · "));
		for (const row of taxes.rows) {
			const told = (step: typeof row.up) =>
				step ? [`${step.rate}%`, `${fmt(step.income)} / shift`, Math.abs(step.mood) >= 0.05 ? `Mood ${signed(step.mood)}` : "", step.unrest ? `Too soon ${signed(step.unrest)}` : "", step.sad !== taxes.sad ? `${step.sad} sad` : ""].filter(Boolean).join(" · ") : "";
			put(`[data-yield="${row.key}"] [data-now]`, `Now ${fmt(row.income)} / shift`);
			put(`[data-yield="${row.key}"] [data-down]`, told(row.down));
			put(`[data-yield="${row.key}"] [data-up]`, told(row.up));
			const about = [
				...taxLines(row.key, sting),
				row.key === "tax" ? `One hand harvest pays ${fmt(taxes.harvest)} on top` : "",
				`A change within ${taxes.rest} s of the last decision: mood −${fmt(taxes.penalty)} for a while`,
				"Steps a few seconds apart are one decision",
			]
				.filter(Boolean)
				.join("|");
			const line = el.querySelector<HTMLElement>(`[data-rate="${row.key}"]`);
			if (line && line.dataset.about !== about) line.dataset.about = about;
		}
	};
	const paint = () => {
		if (!game) return;
		const town = game.town();
		const rate = (key: "tax" | "fishTax" | "mineTax", value: number) =>
			`<div class="tax" data-rate="${key}" data-about-title="${LABELS[key]} ${value}%"><span>${LABELS[key]}</span><button type="button" data-tax="${key}" data-by="-1" aria-label="Lower ${LABELS[key]}">−</button><b>${value}%</b><button type="button" data-tax="${key}" data-by="1" aria-label="Raise ${LABELS[key]}">+</button></div>
			<p class="yield" data-yield="${key}"><span data-now></span><span data-down></span><span data-up></span></p>`;
		const rule = GOVERNMENTS.find((g) => g.id === town.government);
		el.innerHTML = `
			<div class="set"><button type="button" aria-pressed="true" data-about-title="${rule?.label ?? ""}" data-about="${rule ? policyLines(rule).join("|") : ""}">${rule?.label ?? ""}<small>${rule ? effects(rule) : ""}</small></button></div>
			<p class="yield"><span data-takings></span><span class="warn" data-unrest></span></p>
			${rate("tax", town.tax)}${rate("fishTax", town.fishTax)}${rate("mineTax", town.mineTax)}
			<div class="set">${town.lawless ? "" : LAWS.map((law) => `<button type="button" data-law="${law.id}" data-about-title="${law.label}" data-about="${[...policyLines(law), town.laws.includes(law.id) ? "In force: tap to repeal" : "Tap to pass"].join("|")}" aria-pressed="${town.laws.includes(law.id)}">${law.label}<small>${effects(law)}</small></button>`).join("")}</div>`;
		figures();
	};
	el.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
		if (!button || !game) return;
		const { tax, by, law } = button.dataset;
		const town = game.town();
		if (tax === "tax" || tax === "fishTax" || tax === "mineTax") game.setTax(tax, town[tax] + Number(by) * TAX_STEP);
		if (law) game.toggleLaw(law);
		audio.ui();
		paint();
	});
	open.addEventListener("click", () => {
		const shown = panel("hall");
		audio.ui();
		paint();
		if (shown) tour.did("hall");
	});
	setInterval(figures, 500);
})();
void hall;

/** The fleet: every tug and what it is doing, and the yard's orders, which can be cancelled, moved to the front or given a tug. */
(() => {
	const el = $("[data-fleet]");
	const open = $<HTMLButtonElement>("[data-fleet-open]");
	const DOING: Record<string, string> = { idle: "Idle", yours: "Yours", fetching: "Fetching", waiting: "Waiting by", towing: "Towing" };
	let built = "?";
	const paint = () => {
		if (!game || el.hidden) return;
		const fleet = game.fleet();
		const free = fleet.tugs.filter((tug) => tug.free).slice(0, 6);
		const doing = (tug: (typeof fleet.tugs)[number]) => (tug.order < 0 ? (DOING[tug.doing] ?? "") : `${DOING[tug.doing] ?? ""} ${tug.queue}${tug.doing === "waiting" ? "" : ` to ${tug.berth}`}`);
		const phase = (order: (typeof fleet.orders)[number]) => (order.phase === "building" ? `Building ${order.left} s` : `${order.phase[0]?.toUpperCase()}${order.phase.slice(1)}`) + (order.tug >= 0 ? ` · Tug ${order.tug + 1}` : "");
		// The rows are rebuilt only when what they offer changes; the words that tick are rewritten in place.
		const key = JSON.stringify([fleet.tugs.length, free.map((tug) => tug.n), fleet.orders.map((order) => [order.i, order.refund, order.open, order.urgent, order.tug])]);
		if (key !== built) {
			built = key;
			el.innerHTML = `
				<div class="rows">${fleet.tugs.map((tug) => `<p><span>Tug ${tug.n + 1}</span><b data-tug="${tug.n}"></b></p>`).join("")}</div>
				<div class="rows">${
					fleet.orders.length
						? fleet.orders
								.map(
									(order) => `<p><span>${order.queue} · ${order.kind} · ${order.berth}</span><b data-order="${order.i}"></b><span class="acts">${[
										order.open && order.queue > 1 ? `<button type="button" data-front="${order.i}" data-about-title="First" data-about="The next idle tug takes this order before any other">First</button>` : "",
										...(order.open ? free.filter((tug) => tug.n !== order.tug).map((tug) => `<button type="button" data-send="${tug.n}" data-to="${order.i}" data-about-title="Tug ${tug.n + 1}" data-about="Sends this tug to this order|It waits by a platform the yard has not finished">Tug ${tug.n + 1}</button>`) : []),
										order.refund !== null ? `<button type="button" data-cancel="${order.i}" data-about-title="Cancel" data-about="Scraps the platform and frees its berth|All of the price back while it is building, half after">Cancel${order.refund ? ` +${order.refund}` : ""}</button>` : "",
									].join("")}</span></p>`,
								)
								.join("")
						: "<p><span>No orders</span></p>"
				}</div>`;
		}
		const put = (selector: string, text: string) => {
			const node = el.querySelector<HTMLElement>(selector);
			if (node && node.textContent !== text) node.textContent = text;
		};
		for (const tug of fleet.tugs) put(`[data-tug="${tug.n}"]`, doing(tug));
		for (const order of fleet.orders) put(`[data-order="${order.i}"]`, phase(order));
	};
	el.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
		if (!button || !game) return;
		const { front, send, to, cancel } = button.dataset;
		if (front) game.frontOrder(Number(front));
		if (send && to && !game.sendTug(Number(send), Number(to))) audio.deny();
		if (cancel) game.cancelOrder(Number(cancel));
		ui.tip(null);
		paint();
	});
	open.addEventListener("click", () => {
		panel("fleet");
		audio.ui();
		built = "?";
		paint();
	});
	setInterval(paint, 300);
})();

/** The sea: how high the waves run, and the weather. */
(() => {
	const el = $("[data-sea]");
	const open = $<HTMLButtonElement>("[data-sea-open]");
	const KINDS = [null, "Clear", "Windy", "Storm"] as const;
	const WEATHERS: Record<string, string> = {
		auto: "The weather follows the climate",
		Clear: "Holds the weather clear|Solar at full",
		Windy: "Holds a wind|A rougher sea|Wind turbines ×1.5",
		Storm: "Holds a storm|Solar halved · wind turbines ×2|Mood −7 · crops grow 40% slower",
	};
	const paint = () => {
		if (!game) return;
		const sea = game.sea();
		const hold = game.anchors();
		const state = hold.state === "Anchored" || hold.state === "Aground" ? hold.state : `${hold.state} · ${(Math.round(hold.knots * 100) / 100).toFixed(2)} kn ${hold.point}`;
		el.innerHTML = `
			<div class="rows">
				<p data-about-title="Drift" data-about="An unanchored town goes with the current|Each anchor down holds 4 platforms, each Foundation 8|Short of hold, it drags at half the current for the share it is short|The water under the town sets its fish, ore, soil and shelter"><span>${state}</span><b>Hold ${hold.hold} / ${hold.need}</b><span class="acts">
					${hold.anchors ? `<button type="button" data-anchors="${hold.up ? "down" : "up"}" data-about-title="${hold.up ? "Drop anchors" : "Haul up anchors"}" data-about="${hold.up ? "Lets every anchor go where the town lies now" : "Hauls every anchor up: the town goes with the current|Foundations stay where they are"}">${hold.up ? "Drop anchors" : "Haul up"}</button>` : ""}
					${hold.room ? `<button type="button" data-anchor-add data-about-title="Anchor" data-about="One more anchor, under the first deck nothing holds|Holds 4 platforms">Anchor${hold.cost ? ` · ${hold.cost}` : ""}</button>` : ""}
				</span></p>
			</div>
			<div class="tax" data-about-title="Waves" data-about="Wave height against the climate's own|Changes how the sea looks and sounds, nothing else"><span>Waves</span><button type="button" data-waves="-1" aria-label="Lower waves">−</button><b>${Math.round(sea.waves * 100)}%</b><button type="button" data-waves="1" aria-label="Raise waves">+</button></div>
			<div class="set">${KINDS.map((kind) => `<button type="button" data-weather="${kind ?? "auto"}" data-about-title="${kind ?? "As it comes"}" data-about="${WEATHERS[kind ?? "auto"]}" aria-pressed="${sea.weather === kind}">${kind ?? "As it comes"}</button>`).join("")}</div>`;
	};
	el.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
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
	open.addEventListener("click", () => {
		panel("sea");
		audio.ui();
		paint();
	});
	// The drift changes as the town moves: the line is kept up to date while the list is open.
	let shown = "";
	setInterval(() => {
		if (!game || el.hidden) return;
		const hold = game.anchors();
		const key = `${hold.state}${Math.round(hold.knots * 100)}${hold.point}${hold.hold}${hold.need}${hold.up}${hold.room}${hold.cost}`;
		if (key !== shown && !el.querySelector(":hover")) {
			shown = key;
			paint();
		}
	}, 500);
})();

/** Bases: every base with what it makes and needs, the lanes between them, and the sites still open. */
(() => {
	const el = $("[data-bases]");
	const open = $<HTMLButtonElement>("[data-bases-open]");
	let built = "";
	const paint = () => {
		if (!game || el.hidden) return;
		const view = game.bases();
		const html = `
			<div class="rows">${view.bases
				.map(
					(base) => `<p data-about-title="${base.name}" data-about="${[`Good for: ${base.good}`, base.active ? "You are here" : `${Math.round(base.far)} m away`, base.anchored ? "Anchored" : "Not held: it drifts while you are there", base.lanes.length ? `Lanes to: ${base.lanes.map((k) => view.bases[k]?.name).join(", ")}` : "No lanes"].join("|")}"><span>${base.name} · ${base.good}</span><b>${base.residents} residents · ${base.platforms} platforms</b><span class="acts">${[
						base.active ? "" : `<button type="button" data-go="${base.n}" data-about-title="Go to ${base.name}" data-about="Saves this base and takes the view to that one|This one carries on from what it last made">Go to</button>`,
						...base.connect.map((lane) => `<button type="button" data-lane="${base.n}" data-to="${lane.to}" ${lane.why ? "data-dear" : ""} data-about-title="Lane to ${lane.name}" data-about="${[lane.why, "A shipping lane between the two", "Each shift it carries spare power and food to the end that is short", "Ore goes to the end with a Factory; goods to the end whose ports have room"].filter(Boolean).join("|")}">Lane to ${lane.name}${lane.cost ? ` · ${lane.cost}` : ""}</button>`),
					].join("")}</span></p>
					<p class="yield"><span>${base.makes.length ? `Makes ${base.makes.join(" · ")}` : "Makes nothing yet"}</span><span class="${base.needs.length ? "warn" : ""}">${base.needs.length ? `Needs ${base.needs.join(" · ")}` : ""}</span><span>${base.brought.length ? `Lanes bring ${base.brought.join(" · ")}` : ""}</span></p>`,
				)
				.join("")}</div>
			<div class="rows">${view.sites
				.filter((site) => !site.taken)
				.map(
					(site) =>
						`<p data-about-title="Site ${site.n + 1}" data-about="${[site.why, ...site.lines, "A new base is a quay, one deck and one anchor"].filter(Boolean).join("|")}"><span>Site ${site.n + 1} · ${site.good}</span><b>${Math.round(site.far)} m</b><span class="acts"><button type="button" data-found="${site.n}" ${site.why ? "data-dear" : ""}>Found${site.cost ? ` · ${site.cost}` : ""}</button></span></p>`,
				)
				.join("")}</div>`;
		if (html === built || el.querySelector(":hover")) return;
		built = html;
		el.innerHTML = html;
	};
	el.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
		if (!button || !game) return;
		const { go, lane, to, found } = button.dataset;
		ui.tip(null);
		if (go) goTo?.(Number(go));
		if (lane && to) game.connect(Number(lane), Number(to));
		if (found) {
			const made = game.found(Number(found));
			if (made >= 0) goTo?.(made);
		}
		built = "";
		el.innerHTML = "";
		paint();
	});
	open.addEventListener("click", () => {
		panel("bases");
		audio.ui();
		built = "";
		paint();
	});
	setInterval(paint, 600);
})();


/** The bag: what is carried and what is stowed, each with what can be done with it here. */
(() => {
	const el = $("[data-bag]");
	const open = $<HTMLButtonElement>("[data-bag-open]");
	let built = "";
	const paint = () => {
		if (!game || el.hidden) return;
		if (!game.colonist) return void panel(null);
		const bag = game.bag();
		const html = `<p class="yield"><span>${bag.name}</span><span>Bag ${bag.count} / ${bag.limit}</span><span>Store ${bag.stored}</span><span>${bag.harbour ? "At the harbour: stow, sell, eat from the store" : "Stow and sell at a Port or a Dock"}</span></p><div class="rows">${
			bag.rows.length
				? bag.rows
						.map(
							(row) =>
								`<p><span>${row.label}</span><b>${row.carried}</b><span>${row.stored ? `${row.stored} stowed` : ""}</span><span class="acts">${row.food ? `<button type="button" data-item="${row.id}" data-do="eat" ${row.carried || (bag.harbour && row.stored) ? "" : "data-dear"}>Eat · ${row.food}</button>` : ""}${bag.credits ? `<button type="button" data-item="${row.id}" data-do="sell" ${bag.harbour ? "" : "data-dear"}>Sell 1 · ${row.price}</button><button type="button" data-item="${row.id}" data-do="sellAll" ${bag.harbour ? "" : "data-dear"}>All · ${row.price * (row.carried + row.stored)}</button>` : ""}</span></p>`,
						)
						.join("")
				: "<p><span>Nothing yet: swim, dive and gather</span></p>"
		}</div>${bag.harbour && bag.count ? '<p class="set"><button type="button" data-stow>Stow the bag</button></p>' : ""}`;
		if (html === built) return;
		built = html;
		el.innerHTML = html;
	};
	el.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
		if (!button || !game) return;
		const { item, do: what } = button.dataset;
		if (button.hasAttribute("data-stow")) game.act("stow");
		else if (item && (what === "eat" || what === "sell" || what === "sellAll")) game.useItem(item as ItemId, what);
		paint();
	});
	const toggle = () => {
		panel("bag");
		audio.ui();
		built = "";
		paint();
	};
	open.addEventListener("click", toggle);
	bagToggle = toggle;
	setInterval(paint, 300);
})();

const start = async () => {
	const { createScene } = await import("@/lab/tessellate/scene");
	const compact = matchMedia("(max-width: 47.99rem)").matches;
	const scene = createScene(canvas, { compact });
	thinOut(scene);
	const still = reducedMotion();
	const saved = loadWorld();
	/** The world in play: its bases, and the survey they were founded from. */
	let host: WorldHost | null = null;

	const maps = chooser(
		$("[data-maps]"),
		MAPS,
		prefs.map,
		(map) => {
			prefs.map = map.id;
			remember();
			audio.setSea(map.calm);
		},
		(map) => climateLines(map, SEABED),
	);
	const scenery = createScenery(scene);
	const seabed = createSeabed(scene);
	// Whales, dolphins, sharks and the rest: on the start screen they keep to the middle of the water, in a game to the town.
	const creatures = createCreatures(scene, {
		climate: () => game?.town().climate ?? theMap().id,
		whale: () => audio.whale(),
		dolphin: () => audio.dolphin(),
		splash: (size) => audio.splash(size),
		swimmer: () => game?.swimmer() ?? null,
		shark: (stage, driven) => game?.sharkStage(stage, driven),
		bite: () => game?.bitten(),
		pod: (stage) => game?.podStage(stage),
	});
	// Looking below. On the survey the surface thins to glass so the seabed, the ore in it and the fish show; in a game
	// the view itself goes under, mirrored in the surface.
	let below = false;
	let putAway: (() => void) | null = null;
	const lookBelow = (on: boolean) => {
		// A swimmer has no view to send below: they go under themselves, or come up.
		if (game?.swimming()) return game.act((game.swimmer()?.y ?? 0) < -0.05 ? "rise" : "dive");
		if (on && game?.ashore()) return;
		below = on;
		scene.seeBelow(on && !game ? 0.22 : 1);
		body.toggleAttribute("data-below", on);
		game?.setBelow(on);
		putAway?.();
		for (const button of document.querySelectorAll("[data-below]")) button.setAttribute("aria-pressed", String(on));
		loop.redraw();
	};
	for (const button of document.querySelectorAll("[data-below]")) button.addEventListener("click", () => lookBelow(!below));
	const settle = (place: string) => clearWater(scene, scenery.show(place));
	const places = chooser(
		$("[data-places]"),
		PLACES,
		prefs.place,
		(place) => {
			prefs.place = place.id;
			remember();
			settle(place.id);
		},
		(place) => placeLines(place.id),
	);
	settle(places.get().id);
	const rules = chooser(
		$("[data-rules]"),
		GOVERNMENTS,
		prefs.rule,
		(rule) => {
			prefs.rule = rule.id;
			remember();
		},
		policyLines,
	);
	// The colonist's own story comes first; a Mayor's towns are what came after it. (Inside, the colonist's game is "survival".)
	const PLAYS = [
		{ id: "survival", label: "Colonist" },
		{ id: "mayor", label: "Mayor" },
	] as const;
	const naming = $("[data-name-row]");
	const named = $<HTMLInputElement>("[data-name]");
	named.value = prefs.name ?? "";
	named.addEventListener("input", () => {
		prefs.name = named.value.trim().slice(0, 18);
		remember();
	});
	// Typing a name must not steer anything.
	for (const kind of ["keydown", "keyup"] as const) named.addEventListener(kind, (event) => event.stopPropagation());
	const plays = chooser(
		$("[data-plays]"),
		PLAYS,
		prefs.play === "survival" ? "survival" : prefs.play ? "mayor" : undefined,
		(play) => {
			prefs.play = play.id;
			remember();
			naming.hidden = play.id !== "survival";
			settle(thePlace());
		},
		(play) => playLines(play.id),
	);
	naming.hidden = plays.get().id !== "survival";
	// A colonist's story is always the tropical islands; a Mayor picks the map.
	const lone = () => plays.get().id === "survival";
	const theMap = () => (lone() ? (MAPS.find((m) => m.id === "lagoon") ?? maps.get()) : maps.get());
	const thePlace = () => (lone() ? "islands" : places.get().id);
	settle(thePlace());
	// The weather a Mayor's world opens in; "As it comes" leaves it to the climate.
	const WEATHER_OPENS = [
		{ id: "auto", label: "As it comes" },
		{ id: "Clear", label: "Clear" },
		{ id: "Windy", label: "Windy" },
		{ id: "Storm", label: "Storm" },
	] as const;
	const WEATHER_LINES: Record<string, string[]> = {
		auto: ["The weather follows the climate"],
		Clear: ["Holds the weather clear", "Solar at full", "The current runs slow"],
		Windy: ["Holds a steady wind", "Wind turbines at their best", "The current runs faster"],
		Storm: ["Holds a storm", "Hard on residents and on anchors", "For those who want it rough"],
	};
	const weathers = chooser(
		$("[data-weathers]"),
		WEATHER_OPENS,
		prefs.weather,
		(weather) => {
			prefs.weather = weather.id;
			remember();
		},
		(weather) => WEATHER_LINES[weather.id] ?? [],
	);
	// The start screen asks one thing at a time: who you are, then what that one chooses.
	const menu = $("[data-menu]");
	const NAMES: Record<string, string> = { start: "", who: "Who you are", world: "The world", rule: "Government", mode: "Difficulty" };
	const path = () => (lone() ? ["start", "who", "mode"] : ["start", "who", "world", "rule", "mode"]);
	const step = (by: number) => {
		const steps = path();
		const at = Math.max(0, steps.indexOf(menu.dataset.step ?? "start"));
		const to = steps[Math.min(steps.length - 1, Math.max(0, at + by))] ?? "start";
		menu.dataset.step = to;
		menu.toggleAttribute("data-last", to === steps[steps.length - 1]);
		$("[data-step-name]").textContent = NAMES[to] ?? "";
		audio.start().then(() => audio.ui());
	};
	$("[data-new]").addEventListener("click", () => step(1));
	$("[data-next]").addEventListener("click", () => step(1));
	$("[data-back]").addEventListener("click", () => step(-1));
	const modes = chooser(
		$("[data-modes]"),
		MODES,
		prefs.mode,
		(mode) => {
			prefs.mode = mode.id;
			remember();
		},
		modeLines,
	);

	let look = lookFor(theMap(), theMap().opens);
	let slow = 0;
	let clock = 0;

	// W A S D or the arrows slide the view while held; Home goes back to the raft.
	const held = new Set<string>();
	/** The stick in the corner, for a colonist with no keyboard: pushed from its middle, it walks them or works the tug's wheel and throttle. */
	const push = { x: 0, y: 0 };
	(() => {
		const stick = $("[data-stick]");
		const knob = $("[data-stick-knob]");
		let finger = -1;
		const lean = (event: PointerEvent) => {
			const box = stick.getBoundingClientRect();
			let [x, y] = [(event.clientX - box.left - box.width / 2) / (box.width / 2), (event.clientY - box.top - box.height / 2) / (box.height / 2)];
			const far = Math.hypot(x, y);
			if (far > 1) [x, y] = [x / far, y / far];
			// A little play in the middle, so a resting thumb does nothing.
			[push.x, push.y] = far < 0.18 ? [0, 0] : [x, -y];
			knob.style.translate = `${x * box.width * 0.5}px ${y * box.height * 0.5}px`;
		};
		const rest = (event: PointerEvent) => {
			if (event.pointerId !== finger) return;
			finger = -1;
			[push.x, push.y] = [0, 0];
			knob.style.translate = "";
			stick.removeAttribute("data-held");
		};
		stick.addEventListener("pointerdown", (event) => {
			event.preventDefault();
			finger = event.pointerId;
			stick.setAttribute("data-held", "");
			try {
				stick.setPointerCapture(event.pointerId);
			} catch {}
			lean(event);
		});
		stick.addEventListener("pointermove", (event) => {
			if (event.pointerId === finger) lean(event);
		});
		stick.addEventListener("pointerup", rest);
		stick.addEventListener("pointercancel", rest);
		// The prompts are the E and Space keys for a finger.
		$("[data-prompt]").addEventListener("click", (event) => {
			const button = (event.target as Element).closest<HTMLElement>("[data-act]");
			const act = button?.dataset.act;
			// A tapped prompt must not keep the keyboard: Space would press it again.
			button?.blur();
			if (act === "bag") bagToggle?.();
			else if (act) game?.act(act as Act);
		});
	})();
	const steer = (dt: number) => {
		if (!eye()) return;
		const x = Number(held.has("d") || held.has("arrowright")) - Number(held.has("a") || held.has("arrowleft"));
		const y = Number(held.has("s") || held.has("arrowdown")) - Number(held.has("w") || held.has("arrowup"));
		// A colonist's keys move them; a mayor's slide the view.
		if (game?.colonist) {
			// W and S are ahead and astern, A and D the rudder (on foot, a step to the side); the left and right arrows turn the head. Shift is full ahead.
			const turn = Number(held.has("arrowright")) - Number(held.has("arrowleft"));
			if (turn) game.camera.turnBy(turn * 260 * dt, 0);
			const ahead = held.has("w") || held.has("arrowup") ? (held.has("shift") ? 1 : CRUISE) : 0;
			const [sx, sy] = [Number(held.has("d")) - Number(held.has("a")), ahead - Number(held.has("s") || held.has("arrowdown"))];
			// In the water Space is up and C is down, for as long as each is held.
			game.swim(Number(held.has(" ")) - Number(held.has("c")));
			return game.walk(sx || push.x, sy || push.y);
		}
		if (x || y) {
			eye()?.slideBy(-x * 520 * dt, -y * 520 * dt);
			tour.did("look");
		}
	};

	const loop = onFrame(canvas, (time, dt) => {
		const t = still ? 12 : time;
		clock = t;
		const box = canvas.getBoundingClientRect();
		steer(dt);
		seabed.tick(dt);
		creatures.tick(dt, game?.focus() ?? { x: 0, z: 0, radius: 8 });
		if (game) seabed.thin(game.fishLeft());
		const step = game?.tick(t, dt, box.width, box.height) ?? scouting?.step(dt);
		// On the start screen the sea wears whichever climate is chosen.
		const target = step?.look ?? lookFor(theMap(), theMap().opens);
		look = mixLook(look, target, 1 - Math.exp(-(game ? 3 : 2.2) * dt));
		scene.frame(t, 0, step?.view, look);
		canvas.setAttribute("data-live", "");

		slow = dt > SLOW_FRAME ? slow + 1 : Math.max(slow - 1, 0);
		if (slow > 45) {
			slow = 0;
			scene.coarsen();
		}
	});

	/** The survey before founding: fly between candidate sites, then establish on one. */
	let scouting: { camera: ReturnType<typeof createFollow>; step: (dt: number) => { view: (cam: import("three").PerspectiveCamera) => void; look: typeof look } } | null = null;
	const eye = () => game?.camera ?? scouting?.camera ?? null;

	/** How the game is being played shows in the corner as the other way, to change to. */
	const swap = $<HTMLButtonElement>("[data-play-switch]");
	const style = (colonist: boolean, survival = false) => {
		body.dataset.play = colonist ? "colonist" : "mayor";
		body.toggleAttribute("data-survival", survival);
		// Whoever is playing, the corner offers the other view: on foot, or from above.
		const high = survival ? (game?.above ?? false) : !colonist;
		body.toggleAttribute("data-above", survival && high);
		swap.hidden = false;
		swap.textContent = high ? "On foot" : "Above";
		swap.dataset.aboutTitle = high ? "See it on foot" : "See it from above";
		swap.dataset.about = (survival
			? high
				? ["Back behind your own eyes"]
				: ["The view lifts above you", "You still walk, swim and gather", "Drag turns it, the wheel brings it closer"]
			: high
				? ["Puts you on the home quay, on foot", "The first tug becomes yours to drive", "The town keeps who lives there now", "New residents come only when a friend visits"]
				: ["The view goes back above the town", "Your tug rejoins the fleet", "A platform on your line waits for a tug", "Every house fills"]
		).join("|");
	};
	swap.addEventListener("click", () => {
		if (!game) return;
		if (game.survival) game.setAbove(!game.above);
		else game.setPlay(game.colonist ? "mayor" : "colonist");
		style(game.colonist, game.survival);
		held.clear();
		ui.tip(null);
		audio.choose();
		loop.redraw();
	});
	/** Opens the base the world says is the one in play. `fresh` is a world just founded. */
	const enter = (fresh: boolean) => {
		if (!host) return;
		const world = host.world;
		const base = world.bases[world.active];
		if (!base) return;
		const play = world.shared?.play ?? plays.get().id;
		style(play === "colonist" || play === "survival", play === "survival");
		const map = MAPS.find((m) => m.id === world.map) ?? theMap();
		const mode = MODES.find((m) => m.id === world.mode) ?? modes.get();
		audio.setSea(map.calm);
		audio.rise();
		// The lab's opening shot gives the camera its heading: draw it once more in case no frame has run yet.
		scene.resize();
		scene.frame(clock, 0, undefined, look);
		game = createGame({ scene, seabed, scenery, host, place: world.place, site: base.at, government: world.shared?.government ?? (play === "survival" ? (GOVERNMENTS[0]?.id ?? rules.get().id) : rules.get().id), play, compact, map, mode, audio, ui, save: base.save, creatures, name: prefs.name || undefined });
		// The Supplier lists only what this climate allows.
		for (const button of document.querySelectorAll<HTMLButtonElement>("[data-build] button[data-only]")) button.hidden = button.dataset.only !== map.id;
		scouting = null;
		body.dataset.screen = "play";
		if (below) game.setBelow(true);
		// A Mayor's new world opens in the weather they chose.
		if (fresh && play !== "survival" && weathers.get().id !== "auto") game.setWeather(weathers.get().id as "Clear" | "Windy" | "Storm");
		style(play === "colonist" || play === "survival", play === "survival");
		loop.redraw();
		// Survival opens on its own story; the tour is the town's.
		if (!prefs.toured && fresh && play !== "survival") tour.start();
	};
	/** Saves the base in play, takes it out of the scene and opens another in its place. */
	goTo = (n: number) => {
		if (!game || !host || !host.world.bases[n] || n === host.world.active) return;
		game.dispose();
		game = null;
		host.world.active = n;
		storeWorld(host.world);
		putAway?.();
		held.clear();
		panel(null);
		enter(false);
		ui.banner(host.world.bases[n]?.name ?? "");
	};

	const play = async (resume: boolean) => {
		if (game || scouting) return;
		await audio.start();
		const from = resume ? saved : null;
		const place = from?.place ?? thePlace();
		const blocked = scenery.show(place);
		// The loose pontoons were only the start screen's: the yard builds every platform from here on.
		clearWater(scene, blocked, true);
		const sites = surveySites(blocked);
		if (from) {
			host = { world: from, sites, blocked };
			return enter(false);
		}
		clearWorld();

		const survey = createSurvey(scene, sites);
		scene.resize();
		scene.frame(clock, 0, undefined, look);
		const camera = createFollow(scene.camera, { x: 0, z: 0, radius: 30 });
		camera.turnBy(0, 70);
		let chosen = 0;
		const map = theMap();
		scouting = {
			camera,
			step: (dt) => {
				const site = sites[chosen] ?? { x: 0, z: 0 };
				return { view: camera.update({ x: site.x, z: site.z, radius: 24 }, dt), look: lookFor(map, map.opens) };
			},
		};
		const list = $("[data-sites]");
		const dots = (n: number) => "●".repeat(n) + "○".repeat(5 - n);
		list.innerHTML = sites
			.map(
				(site, n) =>
					`<button type="button" data-site="${n}" data-about-title="Site ${n + 1}" data-about="${siteLines(site, map).join("|")}" aria-pressed="${n === 0}">Site ${n + 1}<small>Fish ${dots(pips(site.fish, 0.5, 1.8))} · Ore ${dots(pips(site.ore, 0.45, 2.1))} · Soil ${dots(pips(site.soil, 0.65, 1.65))} · Shelter ${dots(pips(-site.calm, -1.3, -0.6))}</small></button>`,
			)
			.join("");
		survey.select(0);
		list.onclick = (event) => {
			const button = (event.target as Element).closest<HTMLButtonElement>("[data-site]");
			if (!button) return;
			chosen = Number(button.dataset.site);
			for (const other of list.querySelectorAll("button")) other.setAttribute("aria-pressed", String(other === button));
			survey.select(chosen);
			camera.home();
			camera.turnBy(0, 70);
			audio.choose();
		};
		$("[data-establish]").onclick = () => {
			const site = sites[chosen];
			if (!site) return;
			survey.remove();
			if (below) lookBelow(false);
			// The first base, on the chosen site: the other five stay surveyed, to found later.
			host = { world: newWorld(map.id, place, modes.get().id, compact, site, chosen), sites, blocked };
			enter(true);
		};
		body.dataset.screen = "survey";
		loop.redraw();
	};

	$("[data-start]").addEventListener("click", () => play(false));
	const resume = $<HTMLButtonElement>("[data-continue]");
	resume.hidden = !saved;
	resume.addEventListener("click", () => play(true));
	$("[data-tour-open]").addEventListener("click", () => tour.start());
	$("[data-over-again]").addEventListener("click", () => location.reload());
	// After Survival: carry this world on as its Mayor, or found a new community from the start screen.
	$("[data-closing-mayor]").addEventListener("click", () => {
		if (!game?.retire() || !host) return;
		game.dispose();
		game = null;
		$("[data-closing]").hidden = true;
		held.clear();
		panel(null);
		enter(false);
		ui.banner("Mayor");
	});
	$("[data-closing-new]").addEventListener("click", () => {
		game?.save();
		location.reload();
	});
	$("[data-won-on]").addEventListener("click", () => {
		$("[data-won]").hidden = true;
	});

	// Anything with numbers behind it says so when pointed at: the Supplier's list, the readouts, the Town Hall, the menus.
	const hint = (target: Element): { title: string; lines: string[] } | null => {
		const item = target.closest<HTMLElement>("[data-build] button[data-id]");
		if (item) return game?.describe(item.dataset.id as BuildId) ?? null;
		const readout = target.closest<HTMLElement>("[data-explain]");
		if (readout) return game?.explain(readout.dataset.explain ?? "") ?? null;
		const told = target.closest<HTMLElement>("[data-about]");
		return told?.dataset.about ? { title: told.dataset.aboutTitle ?? "", lines: told.dataset.about.split("|") } : null;
	};
	let hinted: Element | null = null;
	const point = (event: PointerEvent) => {
		const target = event.target instanceof Element ? event.target.closest("[data-build] button[data-id], [data-explain], [data-about]") : null;
		if (!target) {
			if (hinted) ui.tip(null);
			hinted = null;
			return;
		}
		const told = hint(target);
		hinted = target;
		if (!told) return ui.tip(null);
		const box = canvas.getBoundingClientRect();
		ui.tip(told.title, event.clientX - box.left, event.clientY - box.top, false, told.lines);
	};
	document.addEventListener("pointerover", point);
	document.addEventListener("pointermove", (event) => {
		if (hinted) point(event);
	});

	const local = (event: MouseEvent) => {
		const box = canvas.getBoundingClientRect();
		return [event.clientX - box.left, event.clientY - box.top] as const;
	};
	// A press that travels is a camera move, not a tap.
	const pointers = new Map<number, { x: number; y: number }>();
	let travelled = 0;
	let spread = 0;
	const gap = () => {
		const [a, b] = [...pointers.values()];
		return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
	};
	canvas.addEventListener("contextmenu", (event) => event.preventDefault());
	canvas.addEventListener("pointerdown", (event) => {
		if (pointers.size === 0) travelled = 0;
		pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		spread = gap();
		try {
			canvas.setPointerCapture(event.pointerId);
		} catch {}
	});
	canvas.addEventListener("pointermove", (event) => {
		const last = pointers.get(event.pointerId);
		if (!last) {
			if (event.pointerType === "mouse" && game) canvas.style.cursor = game.hover(...local(event), event.altKey) ? "pointer" : "";
			return;
		}
		const [dx, dy] = [event.clientX - last.x, event.clientY - last.y];
		pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		travelled += Math.hypot(dx, dy);
		const cam = eye();
		if (!cam || travelled < 6) return;
		ui.tip(null);
		if (pointers.size >= 2) {
			// Two fingers: pinch to zoom, move together to slide.
			const now = gap();
			if (spread && now) cam.zoomBy(spread / now);
			spread = now;
			cam.slideBy(dx / 2, dy / 2);
		} else if (event.buttons & 2 || event.buttons & 4 || event.shiftKey) {
			cam.slideBy(dx, dy);
		} else {
			cam.turnBy(dx, dy);
		}
		tour.did("look");
		loop.redraw();
	});
	for (const end of ["pointerup", "pointercancel"] as const) {
		canvas.addEventListener(end, (event) => {
			pointers.delete(event.pointerId);
			spread = 0;
		});
	}
	canvas.addEventListener("click", (event) => {
		if (travelled >= 6) return;
		// Alt reaches the deck under an upper deck.
		game?.tap(...local(event), event.altKey);
		loop.redraw();
	});
	canvas.addEventListener("pointerleave", () => ui.tip(null));
	canvas.addEventListener(
		"wheel",
		(event) => {
			event.preventDefault();
			eye()?.zoomBy(Math.exp(event.deltaY * 0.0015));
			tour.did("look");
		},
		{ passive: false },
	);
	addEventListener("keyup", (event) => {
		held.delete(event.key.toLowerCase());
		if (event.key === " " && game?.colonist) event.preventDefault();
	});
	addEventListener("blur", () => held.clear());

	// The Supplier: call him up and his list comes with him. Pick from it, then tap a bare deck.
	const build = $("[data-build]");
	const supplier = $<HTMLButtonElement>("[data-supplier]");
	$("[data-supplier-face]").innerHTML = face(SUPPLIER, "fine");
	putAway = () => {
		for (const other of build.querySelectorAll("button")) other.setAttribute("aria-pressed", "false");
		game?.setTool(null);
	};
	const shop = (open: boolean) => {
		body.toggleAttribute("data-shop", open);
		supplier.setAttribute("aria-expanded", String(open));
		if (open) {
			audio.babble("fine");
			if (game) ui.talk(game.supplier("fine"));
		} else {
			putAway?.();
			ui.talk(null);
		}
	};
	supplier.addEventListener("click", () => shop(!body.hasAttribute("data-shop")));
	const tools: { id: BuildId | PlatformId | SeabedId | "clear" | "upgrade" | "upper"; label: string; deep?: boolean; only?: string }[] = [...PLATFORMS, { id: "upper", label: "Upper Deck" }, ...BUILDS, { id: "upgrade", label: "Upgrade" }, ...SEABED.map((kind) => ({ ...kind, deep: true })), { id: "clear", label: "Clear" }];
	for (const { id, label, deep, only } of tools) {
		const button = document.createElement("button");
		button.type = "button";
		button.dataset.id = id;
		if (only) button.dataset.only = only;
		// Seabed builds show while looking below, everything else while looking above; Clear does both.
		if (id !== "clear") button.dataset.layer = deep ? "deep" : "top";
		button.setAttribute("aria-pressed", "false");
		button.append(label, document.createElement("b"));
		button.addEventListener("click", () => {
			const on = button.getAttribute("aria-pressed") !== "true";
			putAway?.();
			button.setAttribute("aria-pressed", String(on));
			game?.setTool(on ? id : null);
			audio.ui();
			if (on) tour.did("shop");
		});
		build.append(button);
	}
	addEventListener("keydown", (event) => {
		if (event.key === "Escape") putAway?.();
		if (event.key === "Home") eye()?.home();
		if (game?.colonist && !event.repeat) {
			const KEYS: Record<string, Act> = { e: "use", f: "fish", j: "jump", c: "dive", h: "hold", g: "feed", r: "eat", t: "stow" };
			const act = KEYS[event.key.toLowerCase()];
			if (act) game.act(act);
			if (event.key.toLowerCase() === "b") bagToggle?.();
			if (event.key === " ") {
				event.preventDefault();
				game.act("hook");
			}
		}
		held.add(event.key.toLowerCase());
	});

	const sound = $<HTMLButtonElement>("[data-sound]");
	sound.setAttribute("aria-pressed", String(!audio.muted));
	sound.addEventListener("click", () => {
		audio.setMuted(!audio.muted);
		prefs.muted = audio.muted;
		remember();
		sound.setAttribute("aria-pressed", String(!audio.muted));
		audio.ui();
	});
	$("[data-quit]").addEventListener("click", () => {
		game?.save();
		location.reload();
	});
	addEventListener("pagehide", () => game?.save());

	new ResizeObserver(() => {
		scene.resize();
		loop.redraw();
	}).observe(canvas);
	canvas.addEventListener("webglcontextlost", () => canvas.removeAttribute("data-live"));

	body.dataset.screen = "menu";
	// For checking from the console that sound is running.
	Object.assign(window, { __audio: audio, __game: () => game, __creatures: creatures });
};

start().catch((error) => console.warn("Tessellate: no WebGL scene", error));
export type { Mood };
