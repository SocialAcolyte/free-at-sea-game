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
import { createFollow } from "./game/follow";
import { clearSave, createGame, type Game, loadSave, SUPPLIER, type Ui } from "./game/game";
import { createSurvey } from "./game/survey";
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
	type Site,
	surveySites,
	TAX_STEP,
} from "./game/world";

const PREFS_KEY = "free-at-sea:prefs:1";
const SLOW_FRAME = 1 / 38;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector) as T;
const canvas = $<HTMLCanvasElement>("canvas[data-tessellate]");
const body = document.body;

const prefs = (() => {
	try {
		return JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as { map?: string; place?: string; mode?: string; rule?: string; play?: string; muted?: boolean; toured?: boolean };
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

/** A row of words, one chosen. */
const chooser = <T extends { id: string; label: string }>(row: HTMLElement, items: readonly T[], initial: string | undefined, onPick: (item: T) => void) => {
	let chosen = items.find((item) => item.id === initial) ?? (items[0] as T);
	const buttons = items.map((item) => {
		const button = document.createElement("button");
		button.type = "button";
		button.role = "radio";
		button.textContent = item.label;
		button.addEventListener("click", () => {
			chosen = item;
			paint();
			audio.start().then(() => audio.choose());
			onPick(item);
		});
		row.append(button);
		return button;
	});
	const paint = () => buttons.forEach((button, i) => button.setAttribute("aria-checked", String(items[i] === chosen)));
	paint();
	return { get: () => chosen };
};

/** The tour: one line at a time, each waiting for the player to do the thing. */
const tour = (() => {
	const STEPS = [
		{ wait: "look", text: "Drag to look around. Scroll or pinch to zoom." },
		{ wait: "shop", text: "Call the Supplier and pick Flotation: a deck to build on." },
		{ wait: "order", text: "Tap a glowing berth. The yard builds a platform and a tug tows it in." },
		{ wait: "moor", text: "Queue as many as you like: the tugs work through them." },
		{ wait: "build", text: "Pick a House from the list and tap a bare deck." },
		{ wait: "talk", text: "Tap a house to ask how they are. Sad for too long, and they leave." },
		{ wait: "hall", text: "Open Town Hall. Tax is what pays you; too much makes people sad." },
		{ wait: "end", text: "Grow from a Base to a Country. If everyone leaves, it's over." },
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
		if (step.wait === "end") timer = window.setTimeout(() => stop(), 7000);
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
	let quiet = 0;
	const drift = (node: HTMLElement, x: number, y: number) => {
		const box = canvas.getBoundingClientRect();
		node.style.left = `${box.left + x}px`;
		node.style.top = `${box.top + y}px`;
		node.addEventListener("animationend", () => node.remove());
		el.floats.append(node);
	};
	return {
		hud({ credits, residents, jobs, platforms, day, phase, weather, mood, sad, tugs, tugsFree, rank, next, orders, effects: hanging }) {
			const key = `${credits}|${residents}|${jobs}|${platforms}|${day}|${phase}|${weather}|${sad}|${tugs}|${tugsFree}|${rank}|${orders}|${hanging.join()}`;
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
			el.residents.textContent = next ? `${residents} / ${next}` : String(residents);
			$("[data-rank]").textContent = rank;
			$("[data-orders]").textContent = orders ? `${orders} on order` : "";
			$("[data-effects]").textContent = hanging.join(" · ");
			el.platforms.textContent = String(platforms);
			$("[data-tugs]").textContent = `${tugsFree} / ${tugs}`;
			el.day.textContent = String(day);
			el.phase.textContent = weather === "Clear" ? phase : `${phase} · ${weather}`;
			el.sad.textContent = sad ? `${sad} sad` : "";
		},
		prices(costs, credits) {
			const key = `${credits}|${Object.values(costs).join()}`;
			if (key === priced) return;
			priced = key;
			for (const button of document.querySelectorAll<HTMLButtonElement>("[data-build] button[data-id]")) {
				const cost = costs[button.dataset.id ?? ""];
				const tag = button.querySelector("b");
				if (tag) tag.textContent = credits === null || cost === undefined ? "" : String(cost);
				button.toggleAttribute("data-dear", credits !== null && cost !== undefined && cost > credits);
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
		tip(text, x = 0, y = 0, dim = false) {
			el.tip.toggleAttribute("data-on", text !== null);
			if (text === null) return;
			el.tip.textContent = text;
			el.tip.toggleAttribute("data-dim", dim);
			const box = canvas.getBoundingClientRect();
			el.tip.style.translate = `${box.left + x + 16}px ${box.top + y + 18}px`;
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
		prompt(text) {
			const el = $("[data-prompt]");
			if (el.textContent !== (text ?? "")) el.textContent = text ?? "";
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
		lost(day) {
			$("[data-over-day]").textContent = `Day ${day}`;
			$("[data-over]").hidden = false;
		},
	};
})();

/** Town Hall: the tax, how the town is run, and its laws. */
const hall = (() => {
	const el = $("[data-hall]");
	const open = $<HTMLButtonElement>("[data-hall-open]");
	const paint = () => {
		if (!game) return;
		const town = game.town();
		const rate = (label: string, key: string, value: number) =>
			`<div class="tax"><span>${label}</span><button type="button" data-tax="${key}" data-by="-1" aria-label="Lower ${label}">−</button><b>${value}%</b><button type="button" data-tax="${key}" data-by="1" aria-label="Raise ${label}">+</button></div>`;
		const rule = GOVERNMENTS.find((g) => g.id === town.government);
		el.innerHTML = `
			<div class="set"><button type="button" aria-pressed="true" disabled>${rule?.label ?? ""}<small>${rule ? effects(rule) : ""}</small></button></div>
			${rate("Tax", "tax", town.tax)}${rate("Fish tax", "fishTax", town.fishTax)}${rate("Mining tax", "mineTax", town.mineTax)}
			<div class="set">${town.lawless ? "" : LAWS.map((law) => `<button type="button" data-law="${law.id}" aria-pressed="${town.laws.includes(law.id)}">${law.label}<small>${effects(law)}</small></button>`).join("")}</div>`;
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
		el.hidden = !el.hidden;
		$("[data-sea]").hidden = true;
		$("[data-sea-open]").setAttribute("aria-expanded", "false");
		open.setAttribute("aria-expanded", String(!el.hidden));
		audio.ui();
		paint();
		if (!el.hidden) tour.did("hall");
	});
})();
void hall;

/** The sea: how high the waves run, and the weather. */
(() => {
	const el = $("[data-sea]");
	const open = $<HTMLButtonElement>("[data-sea-open]");
	const KINDS = [null, "Clear", "Windy", "Storm"] as const;
	const paint = () => {
		if (!game) return;
		const sea = game.sea();
		el.innerHTML = `
			<div class="tax"><span>Waves</span><button type="button" data-waves="-1" aria-label="Lower waves">−</button><b>${Math.round(sea.waves * 100)}%</b><button type="button" data-waves="1" aria-label="Raise waves">+</button></div>
			<div class="set">${KINDS.map((kind) => `<button type="button" data-weather="${kind ?? "auto"}" aria-pressed="${sea.weather === kind}">${kind ?? "As it comes"}</button>`).join("")}</div>`;
	};
	el.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
		if (!button || !game) return;
		const { waves, weather } = button.dataset;
		if (waves) game.setWaves(game.sea().waves + Number(waves) * 0.25);
		if (weather) game.setWeather(weather === "auto" ? null : (weather as "Clear" | "Windy" | "Storm"));
		audio.ui();
		paint();
	});
	open.addEventListener("click", () => {
		el.hidden = !el.hidden;
		$("[data-hall]").hidden = true;
		$("[data-hall-open]").setAttribute("aria-expanded", "false");
		open.setAttribute("aria-expanded", String(!el.hidden));
		audio.ui();
		paint();
	});
})();

const start = async () => {
	const { createScene } = await import("@/lab/tessellate/scene");
	const compact = matchMedia("(max-width: 47.99rem)").matches;
	const scene = createScene(canvas, { compact });
	thinOut(scene);
	const still = reducedMotion();
	const save = loadSave();
	const usable = save && save.compact === compact ? save : null;

	const maps = chooser($("[data-maps]"), MAPS, prefs.map, (map) => {
		prefs.map = map.id;
		remember();
		audio.setSea(map.calm);
	});
	const scenery = createScenery(scene);
	const seabed = createSeabed(scene);
	// Looking below: the surface thins to glass so the seabed, the ore in it and the fish show.
	let below = false;
	let putAway: (() => void) | null = null;
	const lookBelow = (on: boolean) => {
		below = on;
		scene.seeBelow(on ? 0.22 : 1);
		body.toggleAttribute("data-below", on);
		game?.setBelow(on);
		putAway?.();
		for (const button of document.querySelectorAll("[data-below]")) button.setAttribute("aria-pressed", String(on));
		loop.redraw();
	};
	for (const button of document.querySelectorAll("[data-below]")) button.addEventListener("click", () => lookBelow(!below));
	const settle = (place: string) => clearWater(scene, scenery.show(place));
	const places = chooser($("[data-places]"), PLACES, prefs.place, (place) => {
		prefs.place = place.id;
		remember();
		settle(place.id);
	});
	settle(places.get().id);
	const rules = chooser($("[data-rules]"), GOVERNMENTS, prefs.rule, (rule) => {
		prefs.rule = rule.id;
		remember();
	});
	const PLAYS = [
		{ id: "mayor", label: "Mayor" },
		{ id: "colonist", label: "Colonist" },
	] as const;
	const plays = chooser($("[data-plays]"), PLAYS, prefs.play, (play) => {
		prefs.play = play.id;
		remember();
	});
	// The start screen asks one thing at a time.
	const menu = $("[data-menu]");
	const STEPS = ["", "The world", "Government", "Difficulty", "How you play"];
	const step = (to: number) => {
		const n = Math.min(STEPS.length - 1, Math.max(0, to));
		menu.dataset.step = String(n);
		$("[data-step-name]").textContent = STEPS[n] ?? "";
		audio.start().then(() => audio.ui());
	};
	$("[data-new]").addEventListener("click", () => step(1));
	$("[data-next]").addEventListener("click", () => step(Number(menu.dataset.step) + 1));
	$("[data-back]").addEventListener("click", () => step(Number(menu.dataset.step) - 1));
	const modes = chooser($("[data-modes]"), MODES, prefs.mode, (mode) => {
		prefs.mode = mode.id;
		remember();
	});

	let look = lookFor(maps.get(), maps.get().opens);
	let slow = 0;
	let clock = 0;

	// W A S D or the arrows slide the view while held; Home goes back to the raft.
	const held = new Set<string>();
	const steer = (dt: number) => {
		if (!eye() || !held.size) return;
		const x = Number(held.has("d") || held.has("arrowright")) - Number(held.has("a") || held.has("arrowleft"));
		const y = Number(held.has("s") || held.has("arrowdown")) - Number(held.has("w") || held.has("arrowup"));
		// A colonist's keys move them; a mayor's slide the view.
		if (game?.colonist) {
			// W A S D walk; the left and right arrows turn the head.
			const turn = Number(held.has("arrowright")) - Number(held.has("arrowleft"));
			if (turn) game.camera.turnBy(turn * 260 * dt, 0);
			const [sx, sy] = [Number(held.has("d")) - Number(held.has("a")), Number(held.has("w") || held.has("arrowup")) - Number(held.has("s") || held.has("arrowdown"))];
			return game.walk(sx, sy, dt);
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
		if (game) seabed.thin(game.fishLeft());
		const step = game?.tick(t, dt, box.width, box.height) ?? scouting?.step(dt);
		// On the start screen the sea wears whichever climate is chosen.
		const target = step?.look ?? lookFor(maps.get(), maps.get().opens);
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

	const found = (site: Site, government: string, place: string, from: ReturnType<typeof loadSave>) => {
		const play = from?.play ?? plays.get().id;
		body.dataset.play = play;
		const map = MAPS.find((m) => m.id === from?.map) ?? maps.get();
		const mode = MODES.find((m) => m.id === from?.mode) ?? modes.get();
		audio.setSea(map.calm);
		audio.rise();
		// The lab's opening shot gives the camera its heading: draw it once more in case no frame has run yet.
		scene.resize();
		scene.frame(clock, 0, undefined, look);
		game = createGame({ scene, seabed, place, site, government, play, compact, map, mode, audio, ui, save: from });
		scouting = null;
		body.dataset.screen = "play";
		loop.redraw();
		if (!prefs.toured && !from) tour.start();
	};

	const play = async (resume: boolean) => {
		if (game || scouting) return;
		await audio.start();
		const from = resume ? usable : null;
		const place = from?.place ?? places.get().id;
		const blocked = scenery.show(place);
		// The loose pontoons were only the start screen's: the yard builds every platform from here on.
		clearWater(scene, blocked, true);
		if (from) return found(from.site, from.government, place, from);
		clearSave();

		const sites = surveySites(blocked);
		const survey = createSurvey(scene, sites);
		scene.resize();
		scene.frame(clock, 0, undefined, look);
		const camera = createFollow(scene.camera, { x: 0, z: 0, radius: 30 });
		camera.turnBy(0, 70);
		let chosen = 0;
		const map = maps.get();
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
					`<button type="button" data-site="${n}" aria-pressed="${n === 0}">Site ${n + 1}<small>Fish ${dots(pips(site.fish, 0.5, 1.8))} · Ore ${dots(pips(site.ore, 0.45, 2.1))} · Soil ${dots(pips(site.soil, 0.65, 1.65))} · Shelter ${dots(pips(-site.calm, -1.3, -0.6))}</small></button>`,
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
			found(site, rules.get().id, place, null);
		};
		body.dataset.screen = "survey";
		loop.redraw();
	};

	$("[data-start]").addEventListener("click", () => play(false));
	const resume = $<HTMLButtonElement>("[data-continue]");
	resume.hidden = !usable;
	resume.addEventListener("click", () => play(true));
	$("[data-tour-open]").addEventListener("click", () => tour.start());
	$("[data-over-again]").addEventListener("click", () => location.reload());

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
			if (event.pointerType === "mouse" && game) canvas.style.cursor = game.hover(...local(event)) ? "pointer" : "";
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
		game?.tap(...local(event));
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
	addEventListener("keyup", (event) => held.delete(event.key.toLowerCase()));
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
	const tools: { id: BuildId | PlatformId | SeabedId | "clear" | "upgrade"; label: string; deep?: boolean }[] = [...PLATFORMS, ...BUILDS, { id: "upgrade", label: "Upgrade" }, ...SEABED.map((kind) => ({ ...kind, deep: true })), { id: "clear", label: "Clear" }];
	for (const { id, label, deep } of tools) {
		const button = document.createElement("button");
		button.type = "button";
		button.dataset.id = id;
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
			if (event.key.toLowerCase() === "e") game.act("use");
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
	Object.assign(window, { __audio: audio, __game: () => game });
};

start().catch((error) => console.warn("Tessellate: no WebGL scene", error));
export type { Mood };
