/**
 * Free at Sea, the game. The world is the lab's Tessellate scene (`src/lab/tessellate`); this file is its page
 * script: it brings up the scene, runs the loop, takes the pointer and the keys, and opens a world. The words around
 * the scene live in `src/ui`: the readouts and cards (`hud`), the corner's lists (`panels`), the Supplier
 * (`supplier`), the sheets (`sheets`, `chart`, `tech`), the first steps (`tour`), the start screen's parts (`start`)
 * and the line that says what is being made while it is (`loading`).
 */
import "@fontsource/anton";
import { Vector3 } from "three";
import { onFrame } from "@/lab/lib/motion";
import type { Mood } from "./game/faces";
import { clearWater, thinOut } from "./game/raft";
import { type BiomeSpec, BIOMES, biomeForSave, biomeLines, biomeOf, GYM, HOME } from "./game/biomes";
import { clearOrigin, createScenery } from "./game/scenery";
import { createSeabed, floorAt, SEABED } from "./game/seabed";
import { createCreatures } from "./game/creatures";
import { createFollow } from "./game/follow";
import { createStage } from "./game/stage";
import { CRUISE, SLOW } from "./game/helm";
import { type Act, createGame, type Game } from "./game/game";
import { createNet, type Presence } from "./game/net";
import { createRace } from "./game/race";
import { createRaceLine, racersNear } from "./ui/racing";
import { createLobby } from "./ui/lobby";
import { claimSave, clearWorld, exportWorld, loadBackup, loadWorld, newWorld, saveBroken, storeWorld, type WorldHost } from "./game/bases";
import { createSurvey } from "./game/survey";
import { climateLines, modeLines } from "./game/economy";
import { bestSite, type BuildId, lookFor, MAPS, MODES, mixLook, shown, surveySites } from "./game/world";
import { wreckNear } from "./game/survive";
import { $, $$, app, audio, body, calm, canvas, keys, prefs, remember, touch as touchOnly } from "./ui/app";
import { chartKey, chartPoint, toggleChart } from "./ui/chart";
import "./ui/controls";
import { FAKE } from "./ui/fake";
import { answerCard, cueUp, currentPrompts, tipUnder, ui } from "./ui/hud";
import { buttonsFor, createTouch, lookRate, wantsTouch } from "./ui/touch";
import { BUTTON, FACES, justPressed, PAD_DEAD, PAD_OUTER, readPad } from "./ui/pad";
import { toggleJournal } from "./ui/journal";
import { watchLayout } from "./ui/layout";
import { panel, panelOpen } from "./ui/panels";
import { picker, pickerKeyDown, pickerOpen, togglePicker } from "./ui/hotbar";
import { importSave, quality, sheet, sheetOpen, shut, toggleSheet } from "./ui/sheets";
import { bestAfoot, chooser, savedLine, siteAbout, siteAboutAfoot, siteTable, siteTableAfoot } from "./ui/start";
import { holdBuild, putAway, shop, shopOpen, stock } from "./ui/supplier";
import { techKey, toggleTech } from "./ui/tech";
import { tour } from "./ui/tour";
import { loading } from "./ui/loading";
import { reportOf, watchErrors } from "./ui/report";

const SLOW_FRAME = 1 / 38;
/** Frames in a row that must throw before the player is told the game is stuck: about half a second. */
const CRASH_RUN = 30;
/** A mouse held by the view turns it by this much of what a drag of the same length does: a hand moves a mouse much further than it drags one. */
const MOUSE_HELD = 0.45;
/** The longest the start screen waits, in milliseconds, for its programs to be made ready, and then for its first picture. */
const START_PATIENCE = 6000;

watchLayout();

let game: Game | null = null;
/** The game in play, for every part of the page. */
const play_ = (next: Game | null) => {
	game = next;
	app.game = next;
};
// A Town build picked from the parts picker goes to the player where they stand: the hand is emptied of parts, the
// build is held as the Supplier would hand it over, and the next click on the deck looked at sets it down. From above
// a tap does the same, as it always has.
app.townPick = (id) => {
	if (!game) return;
	game.barChoose(-1);
	if (!holdBuild(id)) return;
	if (!game.above) app.holdMouse();
};

/** Asks the game to do a thing; an act it does not know yet is let pass. */
const act = (what: string) => {
	try {
		game?.act(what as Act);
	} catch {}
	tour.did("act");
};

const start = async () => {
	// What is made before the start screen is made a part at a time, the screen drawn between: the line says which.
	await loading.stage("The sea");
	const { createScene } = await import("@/lab/tessellate/scene");
	const compact = matchMedia("(max-width: 47.99rem)").matches;
	// A phone, held either way: the lightest drawing the scene has.
	const lite = matchMedia("(any-pointer: coarse)").matches && Math.min(innerWidth, innerHeight) < 600;
	const scene = createScene(canvas, { compact: compact || lite, lite });
	thinOut(scene);
	quality(() => scene.coarsen());
	// A save that cannot be read is put by, not lost, and the copy made before the last visit's first write is offered in its place.
	const kept = loadWorld();
	const saved = kept ?? loadBackup();
	/** The world in play: its bases, and the survey they were founded from. */
	let host: WorldHost | null = null;

	const worldAbout = { into: $("[data-world-about]") };
	await loading.stage("The seabed");
	// The land's own ground is set up first (the rock round a tower's foot is the seabed's too); a sea's land is raised below.
	const scenery = createScenery(scene);
	const seabed = createSeabed(scene);
	await loading.stage("Life in the water");
	// Whales, dolphins, sharks and the rest: on the start screen they keep to the middle of the water, in a game to the town.
	const creatures = createCreatures(scene, {
		climate: () => game?.waters() ?? theMap().id,
		// A lake has none of the sea's animals: not in a game there, and not behind the start screen while it is the sea shown.
		none: () => (game ? game.seas().here.life === null && game.seas().share > 0.6 : theSea().life === null),
		// In a game they are heard from where they are; on the start screen, where nobody is listening from anywhere, as they are.
		whale: (x, z) => audio.whale(game ? { x, y: 0, z } : null),
		dolphin: (x, z) => audio.dolphin(game ? { x, y: 0, z } : null),
		splash: (size, x, z) => audio.splash(size, game ? { x, y: 0, z } : null),
		swimmer: () => game?.swimmer() ?? null,
		shark: (stage, driven) => game?.sharkStage(stage, driven),
		bite: () => game?.bitten(),
		pod: (stage) => game?.podStage(stage),
	});
	// Looking below. On the survey the surface thins to glass so the seabed, the ore in it and the fish show; in a game
	// the view itself goes under, mirrored in the surface.
	let below = false;
	const lookBelow = (on: boolean) => {
		// A swimmer has no view to send below: they go under themselves, or come up.
		if (game?.swimming()) return game.act((game.swimmer()?.y ?? 0) < -0.05 ? "rise" : "dive");
		if (on && game?.ashore()) return;
		below = on;
		scene.seeBelow(on && !game ? 0.22 : 1);
		body.toggleAttribute("data-below", on);
		game?.setBelow(on);
		putAway();
		for (const button of $$("button[data-below]")) button.setAttribute("aria-pressed", String(on));
		// The Supplier's list follows: seabed builds below, the rest above.
		stock();
		loop.redraw();
	};
	for (const button of $$("button[data-below]")) button.addEventListener("click", () => lookBelow(!below));
	// The land in the preview is dressed for the place and the climate chosen. Dressing it takes a moment, so it is done only when one of them has changed.
	let settled = "";
	const settle = () => {
		const key = thePlace();
		if (key === settled) return;
		settled = key;
		clearWater(scene, scenery.show(thePlace()));
	};
	// The sea a world is begun in: every natural one, the gentlest first. The mythical ones are found, not chosen, and the lake is the practice button's.
	const seas = chooser(
		$("[data-seas]"),
		BIOMES.filter((biome) => biome.start && biome.kind === "natural"),
		// Land in sight unless open water is asked for: a first town is easier to read against an island.
		BIOMES.some((biome) => biome.id === prefs.place && biome.start) ? prefs.place : HOME,
		(sea) => {
			prefs.place = sea.id;
			remember();
			audio.setSea(sea.map.calm);
			settle();
		},
		(sea) => [...biomeLines(sea), ...climateLines(sea.map, SEABED)],
		{ ...worldAbout, name: "Sea" },
	);
	const named = $<HTMLInputElement>("[data-name]");
	named.value = prefs.name ?? "";
	named.addEventListener("input", () => {
		prefs.name = named.value.trim().slice(0, 18);
		remember();
	});
	// Typing a name must not steer anything.
	for (const kind of ["keydown", "keyup"] as const) named.addEventListener(kind, (event) => event.stopPropagation());
	/** Set while the practice lake is being opened: the sea is the lake, whatever is chosen. */
	let practising = false;
	/**
	 * Where the world is: its sea (biomes.ts), and the climate that sea goes by. This is the one seam the start screen's
	 * world step hangs on: whatever chooses a sea or a site answers through these, and the rest of the page asks nobody else.
	 */
	const theSea = (): BiomeSpec => (practising ? biomeOf(GYM) : seas.get());
	const theMap = () => theSea().map;
	const thePlace = () => theSea().id;
	await loading.stage("The land");
	settle();
	seas.tell();
	// The start screen asks one thing at a time: what you look like, then where and how hard.
	const menu = $("[data-menu]");
	const STEPS = ["start", "look", "world"] as const;
	const NAMES: Record<string, string> = { start: "", look: "Your look", world: "The world" };
	const step = (by: number) => {
		const at = Math.max(0, STEPS.indexOf((menu.dataset.step ?? "start") as (typeof STEPS)[number]));
		const n = Math.min(STEPS.length - 1, Math.max(0, at + by));
		const to = STEPS[n] ?? "start";
		menu.dataset.step = to;
		menu.toggleAttribute("data-last", to === STEPS[STEPS.length - 1]);
		$("[data-step-name]").textContent = NAMES[to] ?? "";
		$("[data-step-count]").textContent = n ? `${n} of ${STEPS.length - 1}` : "";
		stage.show(to === "look", prefs.skin);
		audio.start().then(() => audio.ui());
	};
	$("[data-new]").addEventListener("click", () => step(1));
	$("[data-next]").addEventListener("click", () => step(1));
	$("[data-back]").addEventListener("click", () => step(-1));
	// How hard: one of three. Creative is a switch beside them: on, everything is free and nothing can kill, whatever is marked.
	const modes = chooser(
		$("[data-modes]"),
		MODES.filter((mode) => !mode.creative),
		prefs.mode,
		(mode) => {
			prefs.mode = mode.id;
			remember();
		},
		(mode) => modeLines(mode),
		{ ...worldAbout, name: "Difficulty" },
	);
	const creative = $<HTMLButtonElement>("[data-creative]");
	const CREATIVE = MODES.find((mode) => mode.creative);
	/** Creative's own lines, in the place the world's rows share. */
	const tellCreative = () => {
		if (!CREATIVE) return;
		const head = document.createElement("b");
		head.textContent = "Creative";
		worldAbout.into.replaceChildren(
			head,
			...(prefs.creative ? modeLines(CREATIVE) : ["Off"]).map((line) => {
				const span = document.createElement("span");
				span.textContent = line;
				return span;
			}),
		);
	};
	const markCreative = () => {
		creative.setAttribute("aria-pressed", String(prefs.creative === true));
		$("[data-modes]").toggleAttribute("data-off", prefs.creative === true);
	};
	creative.addEventListener("click", () => {
		prefs.creative = !prefs.creative;
		remember();
		markCreative();
		tellCreative();
		audio.start().then(() => audio.choose());
	});
	for (const kind of ["pointerenter", "focus"] as const) creative.addEventListener(kind, tellCreative);
	markCreative();
	seas.tell();
	/** The difficulty a new world is made with. */
	const theMode = () => (prefs.creative && CREATIVE ? CREATIVE : modes.get());

	let look = lookFor(theMap(), theMap().opens);
	/** False once another tab is found to have this world. */
	let saveHere = true;
	let slow = 0;
	let clock = 0;
	/** Seconds the clock has stood still under a sheet: the game's time leaves them out. */
	let skew = 0;
	let lastView: Parameters<typeof scene.frame>[2];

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
			const what = button?.dataset.act;
			// A tapped prompt must not keep the keyboard: Space would press it again.
			button?.blur();
			if (what === "bag") app.bagToggle?.();
			else if (what) act(what);
		});
	})();
	/** On foot the view turns as fast as the player has set it, and the other way up if they like. */
	const afoot = () => (game ? !game.above : false);
	/** The left thumb's stick on a phone: a push like the corner stick's, as far as it is leaned. */
	const thumb = { x: 0, y: 0 };
	/** What the prompts' words ask for, from a finger or a pad's button: the bag and the tree are the page's own. */
	const promptAct = (name: string) => {
		if (name === "bag") return app.bagToggle?.();
		if (name === "tech") return toggleSheet("tech");
		act(name);
	};
	/**
	 * A game pad, read each frame: the left stick walks or works the wheel, the right turns the view, the triggers
	 * are ahead and astern at a helm, the bumpers are Space and C, the face buttons do what the prompt line offers
	 * (the four a phone would show as words), and Start is the Menu.
	 */
	const pad = { x: 0, y: 0, throttle: 0, driven: false, up: false, down: false, was: [] as boolean[] };
	/** The mouse's right button, down on the scene with no part in hand: the telescope is held to the eye by it. */
	let scopeButton = false;
	const padRest = () => Object.assign(pad, { x: 0, y: 0, throttle: 0, driven: false, up: false, down: false });
	const pollPad = (dt: number) => {
		const all = typeof navigator.getGamepads === "function" ? [...navigator.getGamepads()] : [];
		const found = all.find((one) => one?.connected && one.mapping === "standard") ?? all.find((one) => one?.connected);
		if (!found) {
			pad.was = [];
			return padRest();
		}
		const read = readPad(found);
		const fresh = justPressed(read.pressed, pad.was);
		pad.was = read.pressed;
		if (body.dataset.screen !== "play" || !game) return padRest();
		if (fresh.includes(BUTTON.start)) toggleSheet("pause");
		if (sheetOpen() || shopOpen()) return padRest();
		Object.assign(pad, { x: read.move.x, y: read.move.y, throttle: read.throttle, driven: read.driven, up: read.up, down: read.down });
		const turn = lookRate(read.look.x, read.look.y, dt, PAD_DEAD, PAD_OUTER);
		if (turn.dx || turn.dy) {
			game.camera.turnBy(turn.dx * (prefs.look ?? 1), turn.dy * (prefs.look ?? 1) * (prefs.invert ? -1 : 1));
			tour.did("look");
		}
		// On dry feet the bumpers go along the bar of parts, and with a part in hand the triggers place and remove; Back opens the picker.
		const barOut = game.bar().shown && !pickerOpen();
		const dry = barOut && !game.swimming() && !cueUp();
		if (fresh.includes(BUTTON.back) && game.bar().shown) togglePicker();
		if (barOut && fresh.includes(BUTTON.padRight)) game.barStep(1);
		if (barOut && fresh.includes(BUTTON.padLeft)) game.barStep(-1);
		if (barOut && game.building() && fresh.includes(BUTTON.leftTrigger)) act("place");
		if (barOut && game.building() && fresh.includes(BUTTON.rightTrigger)) act("dig");
		// Otherwise the bumpers are Space and C: pressed, what those keys do; held, up and down in the water.
		if (fresh.includes(BUTTON.rightBumper)) {
			if (dry) game.barStep(1);
			else act(cueUp() ? "counter" : "hook");
		}
		if (fresh.includes(BUTTON.leftBumper)) {
			if (dry) game.barStep(-1);
			else act("dive");
		}
		// The right stick pressed puts the telescope up or down; with it up, the pad's up and down make it stronger and weaker.
		if (fresh.includes(BUTTON.rightStick)) act("telescope");
		if (fresh.includes(BUTTON.padUp)) game.telescopePower({ step: 1 });
		if (fresh.includes(BUTTON.padDown)) game.telescopePower({ step: -1 });
		// The face buttons are the words a phone shows for these prompts: the same four, in the same order.
		const acts = buttonsFor(currentPrompts()).taps.map((tap) => tap.act);
		FACES.forEach((button, n) => {
			if (!fresh.includes(button)) return;
			// While the counter's ring is up, any of the four is the counter.
			if (cueUp()) return act("counter");
			const what = acts[n];
			if (what) promptAct(what);
		});
	};
	// Under the Menu the frames stand still, and the pad with them: Start is still looked for, to put the Menu away.
	setInterval(() => {
		if (app.paused) pollPad(0);
	}, 60);
	const unit = (v: number) => Math.max(-1, Math.min(1, v));
	// Caps Lock on is slow ahead at the helm: read off every key, since the lock is a state, not a key held.
	let capsOn = false;
	const readCaps = (event: KeyboardEvent) => void (capsOn = event.getModifierState?.("CapsLock") ?? false);
	addEventListener("keydown", readCaps, true);
	addEventListener("keyup", readCaps, true);
	const steer = (dt: number) => {
		pollPad(dt);
		if (!game || sheetOpen()) return;
		// W and S are ahead and astern, A and D the rudder (on foot, a step to the side); the left and right arrows turn the head. Shift is full ahead.
		const turn = Number(held.has("arrowright")) - Number(held.has("arrowleft"));
		if (turn) game.camera.turnBy(turn * 260 * dt * (prefs.look ?? 1), 0);
		const ahead = held.has("w") || held.has("arrowup") ? (held.has("shift") ? 1 : capsOn && game.atHelm() ? SLOW : CRUISE) : 0;
		const [sx, sy] = [Number(held.has("d")) - Number(held.has("a")), ahead - Number(held.has("s") || held.has("arrowdown"))];
		// In the water Space is up and C is down, for as long as each is held.
		game.swim(Number(held.has(" ") || pad.up) - Number(held.has("c") || pad.down));
		// The telescope is at the eye for as long as its key, or the mouse's right button, is down.
		game.telescope(held.has("telescope") || scopeButton);
		// The keys come first; failing them, a stick's push goes to the legs or the wheel whole, as far as it is leaned.
		const [ax, ay] = [sx || unit(push.x + thumb.x + pad.x), sy || (pad.driven && game.atHelm() ? pad.throttle : unit(push.y + thumb.y + pad.y))];
		if (ax || ay) tour.did("walk");
		game.walk(ax, ay);
	};

	// Others on the same network, when the game is served by the relay (scripts/net/serve.mjs): each one's boat or
	// figure is drawn where they are, with their name over it, and their coming and going is said.
	const net = createNet();
	net.on("join", (peer) => ui.news(`${peer.name} is on the water with you`, "good"));
	net.on("leave", (peer) => ui.news(`${peer.name} has gone`));
	const names = document.createElement("div");
	names.setAttribute("data-peers", "");
	document.body.append(names);
	const nameAt = new Map<string, HTMLElement>();
	/** Who is away just now (the Menu up, the tab hidden, the connection dropped): their name says so. */
	const awayNow = new Set<string>();
	// A hidden tab draws no frames, and so says nothing: once a second it says again where it was, so that it is not
	// taken to have left. `beat` does nothing while frames are running.
	window.setInterval(() => net.beat(), 1000);
	const projected = new Vector3();
	// Who you are, shown: the chosen character on a quay in the scene behind the step that asks.
	const stage = createStage(scene);
	createLobby(net, $("[data-step-of=start]"), $("[data-step-of=look]"), (look) => stage.show(menu.dataset.step === "look", look));
	// Racing another player: a course of buoys laid ahead of whoever challenges, a count, and the first round wins.
	/**
	 * Each player's world is their own, so their towns may be founded on the same spot, or far out of sight of each
	 * other. Whoever plays together is put together: everybody but the player whose id sorts first is set `aside`,
	 * beside that player's town. They tell everybody they are `aside` from where their own game has them and take it
	 * off whatever they are told, so in every game alike the towns lie side by side. Decided once, on meeting, and kept.
	 */
	const aside = { x: 0, z: 0 };
	let asideDone = false;
	const setAside = (playing: Game) => {
		const id = net.self();
		if (asideDone || !id) return;
		const mine = playing.presence().base;
		const towns = net.peers().flatMap((p) => (p.playing !== false && p.base ? [{ id: p.id, ...p.base }] : []));
		const host = towns.filter((t) => t.id < id).sort((a, b) => (a.id < b.id ? -1 : 1))[0];
		if (!host) return;
		asideDone = true;
		const far = Math.hypot(host.x - mine.x, host.z - mine.z);
		// Near enough to see and not on top of each other: as they are.
		if (far >= 12 && far <= 30) return;
		// The nearest water beside the host's town clear of every other, looked for round the compass and then further out.
		const first = [...id].reduce((n, c) => n + c.charCodeAt(0), 0) % 8;
		for (let ring = 1; ring <= 3; ring++) {
			for (let k = 0; k < 8; k++) {
				const turn = ((first + k) * Math.PI) / 4 + 0.4;
				const [x, z] = [host.x + 16 * ring * Math.cos(turn), host.z + 16 * ring * Math.sin(turn)];
				if (towns.some((t) => Math.hypot(t.x - x, t.z - z) < 13)) continue;
				if ([[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].some(([ox, oz]) => playing.blocked(x + (ox ?? 0), z + (oz ?? 0)))) continue;
				Object.assign(aside, { x: Math.round(x - mine.x), z: Math.round(z - mine.z) });
				return;
			}
		}
		Object.assign(aside, { x: Math.round(host.x + 16 - mine.x), z: Math.round(host.z + 8 - mine.z) });
	};
	/** A town as told or as heard, moved by `aside`: the same object for the same town, so it is sent and drawn once. */
	const movedTowns = new WeakMap<object, { sign: number; x: number; z: number; town: NonNullable<Presence["base"]> }>();
	const movedTown = (base: NonNullable<Presence["base"]>, sign: number) => {
		if (!aside.x && !aside.z) return base;
		const made = movedTowns.get(base);
		if (made && made.sign === sign && made.x === aside.x && made.z === aside.z) return made.town;
		const town = { ...base, x: base.x + sign * aside.x, z: base.z + sign * aside.z, decks: base.decks.map(([x, z]) => [x + sign * aside.x, z + sign * aside.z] as [number, number]) };
		movedTowns.set(base, { sign, x: aside.x, z: aside.z, town });
		return town;
	};
	/** The others as this game sees them. */
	const peersHere = () => (aside.x || aside.z ? net.peers().map((p) => ({ ...p, x: p.x - aside.x, z: p.z - aside.z, craft: p.craft && { ...p.craft, x: p.craft.x - aside.x, z: p.craft.z - aside.z }, base: p.base ? movedTown(p.base, -1) : p.base })) : net.peers());
	const racer = () => {
		const p = game ? game.presence() : null;
		return p ? { id: net.self(), name: prefs.player || p.name, x: p.x + aside.x, z: p.z + aside.z, heading: p.heading } : { id: null, name: "", x: 0, z: 0 };
	};
	// A race is run in the frame everybody shares: what this game is told of a course has `aside` taken off to draw it.
	const race = createRace(scene, net, racer, { land: (x, z) => game?.blocked(x - aside.x, z - aside.z) ?? false });
	const raceNear = () => {
		if (!game) return [];
		const p = game.presence();
		return racersNear({ x: p.x + aside.x, z: p.z + aside.z }, net.peers().filter((peer) => peer.id !== net.self()));
	};
	const raceAct = (what: string) => {
		const s = race.state();
		if (what.startsWith("race:")) return race.challenge(what.slice(5));
		if (what === "yes") return race.answer(true);
		if (what === "no") return race.answer(false);
		if (what === "quit" || what === "done") return race.quit();
		// O: says yes to a challenge, challenges the nearest, or puts away a finished race.
		if (what === "o") {
			if (s.phase === "challenged" && s.offer === "in") return race.answer(true);
			if (s.phase === "finished" && s.winner !== null) return race.quit();
			const first = raceNear()[0];
			if (s.phase === "idle" && first) return race.challenge(first.id);
		}
		if (what === "i" && s.phase === "challenged" && s.offer === "in") return race.answer(false);
		return false;
	};
	const raceLine = createRaceLine($("[data-race]"), raceAct, (key) => keys.text(key));
	/** On the start screen, still: the others see this one as choosing. */
	const waiting = () => net.send({ name: prefs.player || "A player", x: 0, y: 0, z: 0, heading: 0, vessel: null, tint: [0.95, 0.72, 0.1], playing: false });
	const together = (playing: Game, box: DOMRect, away = false) => {
		setAside(playing);
		const me = playing.presence();
		net.send({ ...me, ...(away ? { away } : {}), x: me.x + aside.x, z: me.z + aside.z, craft: me.craft && { ...me.craft, x: me.craft.x + aside.x, z: me.craft.z + aside.z }, base: movedTown(me.base, 1), name: prefs.player || me.name, look: prefs.skin });
		const about = peersHere().filter((peer) => peer.playing !== false);
		awayNow.clear();
		for (const peer of about) if (peer.away) awayNow.add(peer.id);
		const anchors = playing.showPeers(about);
		const here = new Set(anchors.map((a) => a.id));
		for (const [id, label] of nameAt) {
			if (here.has(id)) continue;
			label.remove();
			nameAt.delete(id);
		}
		for (const anchor of anchors) {
			let label = nameAt.get(anchor.id);
			if (!label) {
				label = document.createElement("span");
				names.append(label);
				nameAt.set(anchor.id, label);
			}
			label.textContent = awayNow.has(anchor.id) ? `${anchor.name} · away` : anchor.name;
			projected.set(anchor.x, anchor.y, anchor.z).project(scene.camera);
			const shown = projected.z < 1 && Math.abs(projected.x) < 1.1 && Math.abs(projected.y) < 1.1;
			label.hidden = !shown;
			if (shown) label.style.transform = `translate(${((projected.x + 1) / 2) * box.width}px, ${((1 - projected.y) / 2) * box.height}px) translate(-50%, -100%)`;
		}
	};
	// On a phone or a tablet: a pad to move, a side to look with, and the prompt line's actions as buttons.
	const touch = createTouch({
		hold: (key, down) => (down ? held.add(key) : held.delete(key)),
		stick: (x, y) => Object.assign(thumb, { x, y }),
		act: promptAct,
		// A finger dragged over the view is followed at once; the stick, a rate, eases as a held key does.
		look: (dx, dy, direct) => game?.camera.turnBy(dx * (prefs.look ?? 1), dy * (prefs.look ?? 1) * (prefs.invert ? -1 : 1), direct),
		prompts: currentPrompts,
	});
	/**
	 * Picture: the readouts, the prompts and every other word go, the view is freed from the body (it lifts above
	 * them, as Above does), the hour the scene is lit for can be stepped, and the same key again saves what is
	 * drawn as a PNG. Escape leaves. A finger has no keys: a tap saves the picture and leaves.
	 */
	let picture = false;
	let snapping = false;
	let wasAbove = false;
	const setPicture = (on: boolean) => {
		if (on === picture || !game) return;
		picture = on;
		body.toggleAttribute("data-picture", on);
		if (on) {
			sheet(null);
			panel(null);
			putAway();
			ui.tip(null);
			wasAbove = game.above;
		}
		game.setAbove(on ? true : wasAbove);
		game.picture(on);
		held.clear();
		style();
		audio.ui();
		loop.redraw();
	};
	const keep = (blob: Blob) => {
		const name = `free-at-sea-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-")}.png`;
		const link = document.createElement("a");
		link.href = URL.createObjectURL(blob);
		link.download = name;
		link.click();
		window.setTimeout(() => URL.revokeObjectURL(link.href), 4000);
		audio.choose();
		// For a test to see that a picture was made, and of what.
		void blob.slice(0, 8).arrayBuffer().then((head) => Object.assign(window, { __picture: { name, type: blob.type, size: blob.size, head: [...new Uint8Array(head)] } }));
	};
	const snap = () => {
		snapping = true;
		loop.redraw();
	};
	$("[data-picture-open]").addEventListener("click", () => setPicture(true));
	let shownView = "";
	// What goes wrong is kept, for a report; and a game that goes on throwing says so, once, and saves what it has.
	const faults = watchErrors();
	app.report = () => reportOf({ userAgent: navigator.userAgent, mode: game ? `${host?.world.mode ?? ""} ${host?.world.map ?? ""}`.trim() : "start screen", errors: faults.list(), game: game ? game.debug() : null });
	let crashed = false;
	const onError = (error: unknown, run: number) => {
		// The first of a run is logged and told to the console; a frame that throws sixty times a second is not logged sixty times.
		if (run === 1) {
			faults.add(error);
			console.error("Free at Sea: a frame failed", error);
		}
		if (run !== CRASH_RUN || crashed) return;
		crashed = true;
		try {
			game?.save();
		} catch {}
		ui.news("The game hit an error and may be stuck: it is saved. Settings has a report to copy", "bad");
	};
	/**
	 * A game just opened: its programs are "due" to be made ready, or being made ready ("on"); and how many times that
	 * has been begun. The sea behind the start screen is made ready the same way before it is first drawn (see the end
	 * of `start`), so it begins "on".
	 */
	let warming: "" | "due" | "on" = "on";
	let warmings = 0;
	let [owed, drawnAt] = [0, -1];
	// `?gpu` in the address: a line in the corner saying what the drawing costs.
	const gauge = new URLSearchParams(location.search).has("gpu") ? document.body.appendChild(Object.assign(document.createElement("pre"), { style: "position:fixed;left:.5rem;bottom:.5rem;z-index:99;margin:0;padding:.2rem .4rem;font:11px/1.3 ui-monospace,monospace;color:#fff;background:#0009;pointer-events:none" })) : null;
	let gaugedAt = 0;
	/** While the Menu is up: the size of the canvas when the picture under it was last drawn (0 when it has not been), and when that was. */
	let [parked, parkedAt] = [0, 0];
	let boxed: DOMRect | null = null;
	let live = false;
	/** Kept when the canvas is first drawn to: a picture of the sea is on it, with everything made for it so far. */
	let pictured = () => {};
	const drawn = new Promise<void>((resolve) => (pictured = resolve));
	for (const kind of ["resize", "scroll", "orientationchange"]) addEventListener(kind, () => (boxed = null), { passive: true });
	const loop = onFrame(canvas, (time, passed) => {
		// Thirty frames a second, for whoever has asked for it (a phone that runs hot, a laptop on its battery): a frame
		// that comes sooner than that after the last one drawn is let go by, and its time is owed to the next.
		const dt = Math.min(passed + owed, 0.1);
		if (prefs.frames === 30 && time - drawnAt < 1 / 30 - 0.004 && time >= drawnAt) {
			owed = dt;
			return;
		}
		owed = 0;
		drawnAt = time;
		const began = performance.now();
		audio.setPaused(Boolean(app.paused && game));
		// Under the Menu the clock stands still: the same frame is drawn until it is put away.
		if (app.paused && game) {
			skew = time - clock;
			// It is the same picture, so it is not drawn sixty times a second: once, again whenever the canvas is given a
			// new size under it (which clears it), and twice a second besides.
			if (parked === canvas.width * 8192 + canvas.height && time - parkedAt < 0.5 && time >= parkedAt) return;
			parked = canvas.width * 8192 + canvas.height;
			parkedAt = time;
			scene.frame(game.clockNow(), 0, lastView, look);
			// Still on the water for the others, where they stopped: a friend with the Menu up has not left, and a race
			// is not forfeited by looking at the settings.
			together(game, canvas.getBoundingClientRect(), true);
			race.tick(clock, 0);
			return;
		}
		// The clock runs whatever the system says about motion: what keeps still for that is the view (the game is asked
		// `calm`), never the game itself.
		parked = 0;
		const t = time - skew;
		clock = t;
		// Where the canvas is on the page: measured when it is resized or the page is, not in every frame (which makes
		// the browser lay the page out again whenever anything on it has changed since the last).
		const box = (boxed ??= canvas.getBoundingClientRect());
		steer(dt);
		seabed.tick(dt);
		creatures.tick(dt * (game?.pace() ?? 1), game?.focus() ?? { x: 0, z: 0, radius: 8 });
		if (game) seabed.thin(game.fishLeft());
		const posed = game || scouting ? undefined : stage.step(dt);
		const step = game?.tick(t, dt, box.width, box.height) ?? scouting?.step(dt) ?? (posed ? { view: posed, look: undefined } : undefined);
		// On the start screen the sea wears whichever climate is chosen.
		const target = step?.look ?? lookFor(theMap(), theMap().opens);
		look = mixLook(look, target, 1 - Math.exp(-(game ? 3 : 2.2) * dt));
		lastView = step?.view;
		// A game just opened has run its first frame by now, and put the last of its things in the scene (the villages
		// near, what lies round the eye). Its programs are asked for here, all of them at once and off the main thread
		// where the browser can, and until they are ready the game goes on (and the eye with it) but the picture on the screen stays.
		if (warming === "due") {
			warming = "on";
			const mine = ++warmings;
			const ready = () => {
				// Unless another game has been opened since, and is waiting for its own.
				if (mine !== warmings) return;
				warming = "";
				loop.redraw();
			};
			void scene.warm().then(ready, ready);
		}
		// The sea and the decks are drawn by the game's clock, not the frames': whoever stands on a deck is placed by
		// the game's, and the two part company at the first stall.
		scene.frame(game ? game.clockNow() : t, 0, step?.view, look, !warming);
		// A picture is taken in the frame it was drawn in, while what was drawn is still there to read.
		if (snapping) {
			snapping = false;
			canvas.toBlob((blob) => blob && keep(blob), "image/png");
		}
		// The canvas is marked as drawn to once, and again if the context was lost: not in every frame, and not while
		// nothing is drawn because the programs are still being made ready.
		if (!live && !warming) {
			live = true;
			canvas.setAttribute("data-live", "");
			pictured();
		}
		if (game) together(game, box);
		else waiting();
		if (game) race.shift(game.drift().x + aside.x, game.drift().z + aside.z);
		race.tick(t, dt);
		raceLine.show(game ? { state: race.state(), near: raceNear() } : null);
		touch.show(Boolean(game) && !sheetOpen() && !shopOpen());
		touch.update();
		// Anything over the scene, or a view that is not from the eyes, has the mouse back.
		if (mouseHeld() && !eyesNow()) dropMouse();
		// The scene is told what the frame cost here, and keeps its pixel ratio to what the GPU has time for.
		if (!warming) scene.pace(performance.now() - began, prefs.frames === 30 ? 1000 / 30 : 0);
		if (gauge && time - gaugedAt > 0.5) {
			gaugedAt = time;
			const cost = scene.cost();
			gauge.textContent = `GPU ${cost.gpu.toFixed(1)} ms (9 in 10 under ${cost.gpu90.toFixed(1)}) · frames ${cost.gap95.toFixed(1)} ms apart at worst · ×${cost.ratio} · ${cost.calls} draws ${Math.round(cost.triangles / 1000)}k triangles · ${cost.programs} programs`;
		}
		// The game may change the view by itself (full speed, into the water): the marks follow.
		if (game && `${game.above}${below}` !== shownView) {
			shownView = `${game.above}${below}`;
			style();
		}

		slow = dt > SLOW_FRAME ? slow + 1 : Math.max(slow - 1, 0);
		if (slow > 45) {
			slow = 0;
			scene.coarsen();
		}
	}, { onError });
	app.redraw = () => loop.redraw();

	/** The survey before founding: fly between candidate sites, then establish on one. */
	let scouting: { camera: ReturnType<typeof createFollow>; step: (dt: number) => { view: (cam: import("three").PerspectiveCamera) => void; look: typeof look } } | null = null;
	const eye = () => game?.camera ?? scouting?.camera ?? null;

	const viewButtons = [...document.querySelectorAll<HTMLButtonElement>("[data-view]")];
	const markViews = () => {
		const now = below ? "below" : game?.above ? "above" : "eyes";
		for (const button of viewButtons) button.setAttribute("aria-pressed", String(button.dataset.view === now));
	};
	// The boats over the instruments: a name taken out by a click.
	$("[data-boats]").addEventListener("click", (event) => {
		const id = (event.target as HTMLElement).closest<HTMLElement>("[data-boat]")?.dataset.boat;
		if (id && game) game.chooseBoat(id);
	});
	for (const button of viewButtons)
		button.addEventListener("click", () => {
			if (!game) return;
			const want = button.dataset.view;
			if (want === "below") {
				if (!below) lookBelow(true);
			} else {
				if (below) lookBelow(false);
				game.setAbove(want === "above");
			}
			style();
			held.clear();
		});
	/** Marks the page for the view in use: from the eyes, from above (the planning view, where a tap builds), or below. */
	const style = () => {
		body.toggleAttribute("data-above", game?.above ?? false);
		markViews();
		// The map and the tech tree show their words once the game has them.
		const extra = game as unknown as Record<string, unknown> | null;
		for (const [name, on] of [
			["chart", FAKE || typeof extra?.chart === "function"],
			["tech", FAKE || typeof extra?.tech === "function"],
			["journal", FAKE || typeof extra?.journal === "function"],
		] as const) {
			$(`[data-${name}-open]`).hidden = !on;
			$(`[data-list="${name}"]`).hidden = !on;
		}
	};
	/** Opens the base the world says is the one in play. `fresh` is a world just founded. */
	const enter = (fresh: boolean) => {
		if (!host) return;
		const world = host.world;
		const base = world.bases[world.active];
		if (!base) return;
		// The sea it was begun in, and the climate its builds and names go by: a world from before there were seas keeps its own.
		const sea = biomeForSave(world.place, world.map);
		const map = { ...sea.map, id: MAPS.some((m) => m.id === world.map) ? world.map : sea.family };
		const mode = MODES.find((m) => m.id === world.mode) ?? theMode();
		audio.setSea(map.calm);
		audio.rise();
		// The lab's opening shot gives the camera its heading: draw it once more in case no frame has run yet.
		scene.resize();
		scene.frame(clock, 0, undefined, look);
		// The seabed grows coral in warm water and kelp in cold; between the two it has both by region.
		seabed.waters(map.id === "lagoon" ? "warm" : map.id === "north-swell" ? "cold" : null);
		play_(createGame({ calm, scene, seabed, scenery, host, place: world.place, site: base.at, compact, map, mode, audio, ui, save: base.save, creatures, name: prefs.name || undefined, skin: prefs.skin }));
		// Everything the game has put in the scene is drawn with programs the GPU has not seen: thirty of them, which
		// used to be compiled inside the first two frames (a third of a second each, the page frozen). They are made
		// ready first (see the loop): the game runs from its first frame, and the picture waits for them.
		warming = "due";
		// The Supplier lists only what this climate allows.
		stock(map.id);
		scouting = null;
		body.dataset.screen = "play";
		if (below) game?.setBelow(true);
		style();
		loop.redraw();
		// The first steps, for whoever has not taken them.
		if (fresh) tour.start(true);
	};
	/** Saves the base in play, takes it out of the scene and opens another in its place. */
	app.goTo = (n: number) => {
		if (!game || !host || !host.world.bases[n] || n === host.world.active) return;
		game.dispose();
		play_(null);
		host.world.active = n;
		storeWorld(host.world);
		putAway();
		held.clear();
		panel(null);
		enter(false);
		ui.banner(host.world.bases[n]?.name ?? "");
	};

	/** Set from the first press of New World's Start or of Continue: a second press while the world is being made does nothing. */
	let making = false;
	const play = async (resume: boolean) => {
		if (game || scouting || making) return;
		making = true;
		stage.strike();
		await audio.start();
		const from = resume ? saved : null;
		const sea = from ? biomeForSave(from.place, from.map) : theSea();
		const place = sea.id;
		// A world is made a part at a time, the line under the title saying which.
		loading.begin("world");
		await loading.stage("The land");
		// A world from before there were seas is set down in its sea wherever none of its towns would stand on the land.
		if (from && !from.origin) from.origin = clearOrigin(sea, from.bases.map((base) => [base.summary?.x ?? base.at.x + (base.save?.drift?.[0] ?? 0), base.summary?.z ?? base.at.z + (base.save?.drift?.[1] ?? 0), (base.summary?.radius ?? 12) + 14] as const));
		scenery.frame(from?.origin ?? [sea.x, sea.z]);
		for (let n = 0; n < 4 && scenery.near(0, 0); n++);
		const blocked = (x: number, z: number) => scenery.blocked(x, z);
		// The loose pontoons were only the start screen's: the yard builds every platform from here on.
		clearWater(scene, blocked, true);
		// A world keeps the survey it was founded from: its bases know their sites by number. (`?survey=1` founds a new
		// one on the survey as it was before sites were chosen to differ: the browser suite's older scenarios were written
		// on its first site.)
		const surveyed = from ? (from.survey ?? 1) : Number(new URLSearchParams(location.search).get("survey")) || 2;
		await loading.stage("The sites");
		const sites = surveySites(blocked, surveyed);
		if (from) {
			host = { world: from, sites, blocked };
			await loading.stage("The town");
			enter(false);
			return loading.done();
		}
		// Practice is not kept, and does not take the place of a world that is.
		if (!practising) clearWorld();

		const survey = createSurvey(scene, sites);
		scene.resize();
		scene.frame(clock, 0, undefined, look);
		const camera = createFollow(scene.camera, { x: 0, z: 0, radius: 30 });
		camera.turnBy(0, 70);
		const map = theMap();
		// With land in sight a site is read by what is in reach on foot: the island to swim to, the wreck to dive on, the
		// shelter. On open ocean it is read by what a town will make there. Either opens on the best all round.
		const walked = scenery.hasLand()
			? sites.map((site) => {
					const wreck = wreckNear(site, scenery.ground);
					let island = 0;
					for (let r = 2; r <= 120 && !island; r += 1) if (Array.from({ length: 16 }, (_, k) => (k * Math.PI) / 8).some((a) => scenery.ground(site.x + r * Math.cos(a), site.z + r * Math.sin(a)) !== null)) island = r;
					return { island: shown(island || 120), depth: shown(-floorAt(wreck.x, wreck.z)), wreck: shown(Math.hypot(wreck.x - site.x, wreck.z - site.z)) };
				})
			: null;
		const table = (n: number) => (walked ? siteTableAfoot(sites, walked, n) : siteTable(sites, n));
		const told = (n: number) => (walked ? siteAboutAfoot(sites[n], walked[n], n, map) : siteAbout(sites[n], n, map));
		let chosen = walked ? bestAfoot(sites, walked) : bestSite(sites);
		scouting = {
			camera,
			step: (dt) => {
				const site = sites[chosen] ?? { x: 0, z: 0 };
				return { view: camera.update({ x: site.x, z: site.z, radius: 24 }, dt), look: lookFor(map, map.opens) };
			},
		};
		const list = $("[data-sites]");
		const about = $("[data-site-about]");
		list.toggleAttribute("data-afoot", walked !== null);
		list.innerHTML = table(chosen);
		about.innerHTML = told(chosen);
		survey.select(chosen);
		const choose = (button: HTMLButtonElement) => {
			chosen = Number(button.dataset.site);
			for (const other of list.querySelectorAll("button")) other.setAttribute("aria-pressed", String(other === button));
			about.innerHTML = told(chosen);
			survey.select(chosen);
			camera.home();
			camera.turnBy(0, 70);
			audio.choose();
		};
		list.onclick = (event) => {
			const button = (event.target as Element).closest<HTMLButtonElement>("[data-site]");
			if (button) choose(button);
		};
		// Up and down walk the table.
		list.onkeydown = (event) => {
			const rows = $$<HTMLButtonElement>("[data-site]", list);
			const to = rows[rows.indexOf(document.activeElement as HTMLButtonElement) + (event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : NaN)];
			if (!to) return;
			event.preventDefault();
			to.focus();
			choose(to);
		};
		$("[data-establish]").onclick = async () => {
			const site = sites[chosen];
			if (!site || host) return;
			survey.remove();
			if (below) lookBelow(false);
			// The first base, on the chosen site: the other five stay surveyed, to found later.
			host = { world: { ...newWorld(sea.family, place, theMode().id, compact, site, chosen, surveyed), origin: [sea.x, sea.z], seas: [sea.id] }, sites, blocked };
			loading.begin("world");
			await loading.stage("The town");
			try {
				enter(true);
			} catch (error) {
				failed(error);
			}
			loading.done();
		};
		// The practice lake is not surveyed: it opens on its first site, with everything free.
		if (practising) {
			const site = sites[0];
			practising = false;
			if (!site) return loading.done();
			survey.remove();
			host = { world: { ...newWorld(sea.family, place, "creative", compact, site, 0, surveyed), origin: [sea.x, sea.z], seas: [sea.id], gym: true, shared: null }, sites, blocked };
			await loading.stage("The town");
			try {
				enter(true);
			} catch (error) {
				failed(error);
			}
			return loading.done();
		}
		loading.done();
		body.dataset.screen = "survey";
		loop.redraw();
	};

	// A world that fails to open says so, rather than leaving the menu sitting there.
	const failed = (error: unknown) => {
		console.error("Free at Sea: could not open the world", error);
		ui.news("Could not open the world: reload and try again", "bad");
	};
	$("[data-start]").addEventListener("click", () => void play(false).catch(failed));
	// The lake: practice, as a Colonist in safe fresh water with everything free. Nothing of it is saved.
	const practice = $<HTMLButtonElement>("[data-practice]");
	// A new player's first start is the lake: calm, safe water to learn in, before a world of their own on the open sea.
	if (!saved && !prefs.walked && !prefs.practised) {
		practice.parentElement?.prepend(practice);
		practice.toggleAttribute("data-first", true);
	}
	practice.addEventListener("click", () => {
		prefs.practised = true;
		remember();
		practising = true;
		void play(false).catch((error: unknown) => {
			practising = false;
			failed(error);
		});
	});
	const resume = $<HTMLButtonElement>("[data-continue]");
	resume.hidden = !saved;
	const savedNote = () => {
		const line = savedLine(saved);
		const broken = saveBroken() ? (saved ? "The save could not be read: this is the copy from before it" : "The save could not be read: it is kept, and can be exported from Settings") : "";
		const other = saveHere ? "" : "Open in another tab: nothing is saved here";
		$("[data-saved]").textContent = [line, broken, other].filter(Boolean).join(" · ");
	};
	savedNote();
	// One tab to a world: a second one plays without saving, and says so.
	void claimSave().then((mine) => {
		if (mine) return;
		saveHere = false;
		savedNote();
		ui.news("Open in another tab: nothing is saved here", "bad");
	});
	resume.addEventListener("click", () => void play(true).catch(failed));

	// Anything with numbers behind it says so when pointed at: the readouts, the Town Hall, the lists. (The Supplier's items are written out beside him instead.)
	const hint = (target: Element): { title: string; lines: string[] } | null => {
		const readout = target.closest<HTMLElement>("[data-explain]");
		if (readout) return game?.explain(readout.dataset.explain ?? "") ?? null;
		const told = target.closest<HTMLElement>("[data-about]");
		return told?.dataset.about ? { title: told.dataset.aboutTitle ?? "", lines: told.dataset.about.split("|") } : null;
	};
	let hinted: Element | null = null;
	const point = (event: { target: EventTarget | null; clientX: number; clientY: number }) => {
		const target = event.target instanceof Element ? event.target.closest("[data-explain], [data-about]") : null;
		if (!target) {
			if (hinted) ui.tip(null);
			hinted = null;
			return;
		}
		const told = hint(target);
		hinted = target;
		if (!told) return ui.tip(null);
		// A word in the corner says its piece under the corner, clear of the readouts beside it.
		if (target.closest("[data-corner]")) return tipUnder(target, told.title, told.lines);
		const box = canvas.getBoundingClientRect();
		ui.tip(told.title, event.clientX - box.left, event.clientY - box.top, false, told.lines);
	};
	document.addEventListener("pointerover", point);
	document.addEventListener("pointermove", (event) => {
		if (hinted) point(event);
	});
	// Reached by keyboard, a thing says the same beside itself.
	document.addEventListener("focusin", (event) => {
		const target = event.target instanceof HTMLElement && event.target.matches(":focus-visible") ? event.target : null;
		if (!target) return;
		const box = target.getBoundingClientRect();
		point({ target, clientX: box.left, clientY: box.bottom });
	});
	document.addEventListener("focusout", () => {
		if (hinted) ui.tip(null);
		hinted = null;
	});
	// A word pressed with the pointer does not keep the keyboard: Space and the letters stay the game's.
	document.addEventListener("click", (event) => {
		const at = document.activeElement;
		if (event.detail > 0 && at instanceof HTMLButtonElement && !sheetOpen()) at.blur();
	});

	/**
	 * Behind someone's eyes a mouse is held by the view: a click on the scene takes it, and from then on the mouse
	 * turns the head with no button down, as in any game played from the eyes. Escape gives it back, and so does
	 * anything that opens over the scene. A drag with the button held still turns the view wherever the mouse is not held.
	 */
	const mouseHeld = () => document.pointerLockElement === canvas;
	const eyesNow = () => afoot() && !below && !sheetOpen() && !shopOpen() && !panelOpen() && !pickerOpen() && !app.paused && body.dataset.screen === "play";
	const holdMouse = () => {
		// `?mouse=drag` in the address leaves the mouse free whatever is set, for whoever would rather drag.
		if (mouseHeld() || prefs.capture === false || new URLSearchParams(location.search).get("mouse") === "drag" || !eyesNow() || !canvas.requestPointerLock) return;
		try {
			// Raw counts where the browser has them: the system's pointer acceleration is no help to an aim.
			const asked = canvas.requestPointerLock({ unadjustedMovement: true }) as Promise<void> | undefined;
			asked?.catch?.(() => Promise.resolve(canvas.requestPointerLock()).catch(() => {}));
		} catch {}
	};
	const dropMouse = () => {
		if (mouseHeld()) document.exitPointerLock();
	};
	app.dropMouse = dropMouse;
	app.holdMouse = holdMouse;
	document.addEventListener("pointerlockchange", () => {
		body.toggleAttribute("data-mouse-held", mouseHeld());
		held.clear();
		pointers.clear();
		game?.builderHold(false);
		ui.tip(null);
	});
	const local = (event: MouseEvent) => {
		const box = canvas.getBoundingClientRect();
		// Held, the mouse points where the eyes do: at the middle of the view.
		if (mouseHeld()) return [box.width / 2, box.height / 2] as const;
		return [event.clientX - box.left, event.clientY - box.top] as const;
	};
	// A press that travels is a camera move, not a tap.
	const pointers = new Map<number, { x: number; y: number }>();
	let travelled = 0;
	let spread = 0;
	let countered = false;
	let laid = false;
	const gap = () => {
		const [a, b] = [...pointers.values()];
		return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
	};
	canvas.addEventListener("contextmenu", (event) => {
		event.preventDefault();
		if (game?.building() && travelled < 6) act("dig");
	});
	canvas.addEventListener("pointerdown", (event) => {
		if (pointers.size === 0) travelled = 0;
		// While the counter's ring is up, a press is the counter.
		countered = cueUp() && event.button === 0;
		if (countered) act("counter");
		// With the mouse held by the view and a part in hand, the button held lays parts along a row as the view is swept.
		laid = false;
		if (event.button === 2 && event.pointerType === "mouse" && game?.telescopeReady()) scopeButton = true;
		// The middle button copies the part looked at into the bar, with or without one in hand.
		if (event.button === 1 && event.pointerType === "mouse" && game) {
			event.preventDefault();
			game.builderCopy();
		}
		if (mouseHeld() && game?.building() && event.button === 0 && !countered && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey) game.builderHold(true);
		pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		spread = gap();
		try {
			canvas.setPointerCapture(event.pointerId);
		} catch {}
	});
	canvas.addEventListener("pointermove", (event) => {
		if (mouseHeld()) {
			// The mouse's own travel turns the head at once, with no easing after it. (A browser now and then reports one wild count: it is let go by.)
			const [mx, my] = [event.movementX, event.movementY];
			if (!game || Math.abs(mx) > 400 || Math.abs(my) > 400 || !(mx || my)) return;
			const k = MOUSE_HELD * (prefs.look ?? 1);
			game.camera.turnBy(mx * k, my * k * (prefs.invert ? -1 : 1), true);
			tour.did("look");
			loop.redraw();
			return;
		}
		const last = pointers.get(event.pointerId);
		if (!last) {
			// With a part of the kit in hand the decks say nothing: the pointer is the hand, and the prompts say what it does.
			if (game?.building()) ui.tip(null);
			else if (event.pointerType === "mouse" && game && !picture) canvas.style.cursor = game.hover(...local(event), event.altKey) ? "pointer" : "";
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
			if (spread && now && !game?.telescopePower({ factor: now / spread })) cam.zoomBy(spread / now);
			spread = now;
			cam.slideBy(dx / 2, dy / 2);
		} else if (!scopeButton && (event.buttons & 2 || event.buttons & 4 || event.shiftKey)) {
			cam.slideBy(dx, dy);
		} else {
			const k = afoot() ? (prefs.look ?? 1) : 1;
			// On foot the view is where the drag has it at once; above, it eases round.
			cam.turnBy(dx * k, dy * k * (afoot() && prefs.invert ? -1 : 1), afoot());
		}
		tour.did("look");
		loop.redraw();
	});
	for (const end of ["pointerup", "pointercancel"] as const) {
		canvas.addEventListener(end, (event) => {
			pointers.delete(event.pointerId);
			spread = 0;
			if (event.button === 2 || end === "pointercancel") scopeButton = false;
			if (event.button === 0) laid = (game?.builderHold(false) ?? 0) > 0;
		});
	}
	let fingered = false;
	canvas.addEventListener("pointerup", (event) => {
		fingered = event.pointerType === "touch";
	});
	canvas.addEventListener("click", (event) => {
		// A press that laid a row has done its building.
		if (travelled >= 6 || countered || laid) return;
		// In Picture nothing is built or asked; a finger's tap saves the picture and leaves.
		if (picture) {
			if (fingered) {
				snap();
				window.setTimeout(() => setPicture(false), 300);
			}
			return;
		}
		// A mouse's click on the scene, behind the eyes, is also what gives the view the mouse.
		if ((event as PointerEvent).pointerType !== "touch" && (event as PointerEvent).pointerType !== "pen" && !wantsTouch(location.search, touchOnly())) holdMouse();
		// With a module in hand a click builds, and with Shift takes away.
		if (game?.building()) {
			// Alt takes the look of the part looked at; Cmd (Ctrl off a Mac) fills from the last part to here.
			if (event.altKey) return void game.builderCopy();
			if (event.metaKey || event.ctrlKey) return void game.builderFill();
			return void act(event.shiftKey ? "dig" : "place");
		}
		// Alt reaches the deck under an upper deck.
		game?.tap(...local(event), event.altKey);
		loop.redraw();
	});
	canvas.addEventListener("pointerleave", () => ui.tip(null));
	// A middle button's press on the scene is the copy, never the browser's own scrolling.
	canvas.addEventListener("mousedown", (event) => {
		if (event.button === 1) event.preventDefault();
	});
	/** How far the wheel has turned toward the next place of the bar. */
	let wheeled = 0;
	canvas.addEventListener(
		"wheel",
		(event) => {
			event.preventDefault();
			// With the telescope at the eye the wheel is its strength: away is stronger.
			if (game?.telescopePower({ factor: Math.exp(-event.deltaY * 0.002) })) return;
			// Behind the eyes the wheel goes along the bar of parts: a notch a place, a trackpad's slide a place for each notch's worth.
			if (game && afoot() && !below && !game.above && game.bar().shown) {
				wheeled = Math.sign(event.deltaY) === Math.sign(wheeled) ? wheeled + event.deltaY : event.deltaY;
				if (Math.abs(wheeled) < 40) return;
				game.barStep(Math.sign(wheeled));
				wheeled = 0;
				return;
			}
			eye()?.zoomBy(Math.exp(event.deltaY * 0.0015));
			tour.did("look");
		},
		{ passive: false },
	);
	/** Keys that are held under their own names whatever the table says: the arrows turn the head, Shift is full ahead. */
	const HELD = new Set(["arrowup", "arrowdown", "arrowleft", "arrowright", "shift"]);
	/** What a key is held down as: the walking keys by their place on the keyboard (keys.ts), so they sit together on any layout. */
	const heldAs = (event: KeyboardEvent) => keys.at(event.code)?.hold ?? (HELD.has(event.key.toLowerCase()) ? event.key.toLowerCase() : null);
	addEventListener("keyup", (event) => {
		const name = heldAs(event);
		if (name) held.delete(name);
		if (name === " " && game && !(event.target instanceof HTMLButtonElement)) event.preventDefault();
	});
	addEventListener("blur", () => {
		held.clear();
		scopeButton = false;
	});

	// What each key in the table (keys.ts) does when it is pressed: most are a thing asked of the game.
	const PRESSED: Record<string, () => void> = {
		use: () => act("use"),
		fish: () => act("fish"),
		jump: () => act("jump"),
		dive: () => act("dive"),
		hold: () => act("hold"),
		feed: () => act("feed"),
		eat: () => act("eat"),
		stow: () => act("stow"),
		tool: () => act("tool"),
		light: () => act("light"),
		telescopeMore: () => void game?.telescopePower({ step: 1 }),
		telescopeLess: () => void game?.telescopePower({ step: -1 }),
		fire: () => act("fire"),
		sleep: () => act("sleep"),
		make: () => act("make"),
		arm: () => act("arm"),
		boat: () => act("boat"),
		chest: () => act("chest"),
		// The horn in the water, the trawl at the helm.
		horn: () => act(game?.swimming() ? "horn" : "trawl"),
		bag: () => app.bagToggle?.(),
		race: () => void raceAct("o"),
		raceNo: () => void raceAct("i"),
		// The key that is up in the water is the strike, the tow and the hook when pressed.
		up: () => act(cueUp() ? "counter" : "hook"),
	};
	// The same while building: the part, its style, its paint, a quarter turn, and whether it can be walked through.
	const BUILDING: Record<string, (shift: boolean) => void> = {
		paintPrev: () => game?.builderStep("colours", -1),
		paintNext: () => game?.builderStep("colours", 1),
		// With Shift, a fine turn (15°) of a new foundation that is fixed to nothing.
		turn: (shift) => game?.builderPick(shift ? "fine" : "turn"),
		style: (shift) => game?.builderStep("styles", shift ? -1 : 1),
		pass: () => game?.builderPick("pass"),
	};
	addEventListener("keydown", (event) => {
		const key = event.key.toLowerCase();
		keys.learn(event.code, event.key);
		const bound = keys.at(event.code)?.id;
		// Undo while building, before Z is taken for sleep.
		if (key === "z" && (event.metaKey || event.ctrlKey) && body.dataset.screen === "play" && !sheetOpen() && game?.bar().shown) {
			event.preventDefault();
			game.builderUndo();
			return;
		}
		const on = event.target instanceof HTMLElement ? event.target : null;
		const word = on?.closest("button, a, input, select, textarea") ?? null;
		if (event.key === "Escape") {
			// Escape leaves Picture; else it shuts the topmost thing; with nothing open it puts the build away.
			if (picture) setPicture(false);
			else if (pickerOpen()) picker(false);
			else if (!shut()) {
				putAway();
				game?.pickBlock(0);
			}
			ui.tip(null);
			return;
		}
		// A word that has the keyboard takes Space and Enter for itself.
		if (word && (event.key === " " || event.key === "Enter")) return;
		if (body.dataset.screen !== "play") {
			if (event.key === "Home") eye()?.home();
			return;
		}
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		if (event.key === "?" || event.key === "F1") {
			event.preventDefault();
			return toggleSheet("help");
		}
		// In Picture the keys are the picture's: its own key saves it, the part keys step the hour, and the walking keys still walk.
		if (picture) {
			if (bound === "picture" && !event.repeat) snap();
			else if (bound === "shapePrev" || bound === "shapeNext") game?.pictureHour(bound === "shapeNext" ? 1 : -1);
			const name = heldAs(event);
			if (name) held.add(name);
			return;
		}
		// The picker of parts has the keys while it is out: its own key shuts it, the arrows walk it, a number chooses the place to fill.
		if (pickerOpen()) {
			if (bound === "parts" && !event.repeat) picker(false);
			else if (pickerKeyDown(event)) event.preventDefault();
			return;
		}
		if (bound === "parts" && !event.repeat && !sheetOpen() && !panelOpen() && !shopOpen() && !(on instanceof HTMLInputElement || on instanceof HTMLTextAreaElement) && game?.bar().shown) {
			event.preventDefault();
			held.clear();
			return togglePicker();
		}
		if (bound === "picture" && !event.repeat && !sheetOpen()) return setPicture(true);
		if (bound === "menu" && !event.repeat) return toggleSheet("pause");
		if (bound === "map" && !event.repeat) return toggleChart();
		if (bound === "journal" && !event.repeat) return toggleJournal();
		// The tech tree's key (Tab, until it is changed) opens it while nothing is open and no word has the keyboard; anywhere else Tab walks the words, as it always does.
		if (bound === "tech" && !sheetOpen() && !panelOpen() && !shopOpen() && (!on || on === body) && $("[data-tech-open]").hidden === false) {
			event.preventDefault();
			return toggleTech();
		}
		if (sheetOpen()) {
			if (chartKey(event.key) || techKey(event.key)) event.preventDefault();
			return;
		}
		// A card's answers, by the number beside each.
		if (/^[1-9]$/.test(event.key) && !event.repeat && answerCard(Number(event.key) - 1)) return;
		// The number keys take a building module in hand; 0 puts it away.
		if (/^[0-9]$/.test(event.key) && !event.repeat && game && (event.key !== "0" || game.building()) && game.pickBlock(event.key === "0" ? 99 : Number(event.key))) return;
		if (event.key === "Home") eye()?.home();
		if (game && !event.repeat && bound) {
			if (bound === "up") event.preventDefault();
			PRESSED[bound]?.();
			// The keys either side of the bar's own go along it, with or without a part in hand.
			if (bound === "shapePrev" || bound === "shapeNext") game.barStep(bound === "shapeNext" ? 1 : -1);
			if (game.building()) BUILDING[bound]?.(event.shiftKey);
		}
		const name = heldAs(event);
		if (name) held.add(name);
	});

	addEventListener("pagehide", () => game?.save());
	// A tab put in the background may never be seen again (a phone drops it without a word): it saves as it goes.
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) game?.save();
	});
	// On a phone the first tap takes the page full screen and holds it sideways, where the browser allows either.
	if (lite) {
		const sideways = () => {
			const lock = (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock;
			const hold = () => lock?.call(screen.orientation, "landscape").catch(() => {});
			// Not every phone's browser has full screen (an iPhone's has not): there it is only held sideways, where it can be.
			const full = (document.documentElement as Partial<HTMLElement>).requestFullscreen;
			if (!document.fullscreenElement && full) void full.call(document.documentElement, { navigationUI: "hide" }).then(hold, hold);
			else void hold();
		};
		addEventListener("pointerup", sideways, { once: true });
	}

	new ResizeObserver(() => {
		boxed = null;
		scene.resize();
		loop.redraw();
	}).observe(canvas);
	addEventListener("orientationchange", () => {
		held.clear();
		ui.tip(null);
	});
	canvas.addEventListener("webglcontextlost", () => {
		live = false;
		canvas.removeAttribute("data-live");
	});

	// The last part of the making: the programs the sea, the land and the life in it are drawn with are made ready (off
	// the main thread where the browser can, so the line goes on moving), and the start screen waits for the first
	// picture. Until then it is mist, and the sea comes up through it whole: never an empty sea that fills in later.
	await loading.stage("First light");
	const mine = ++warmings;
	await scene.warm(START_PATIENCE);
	if (mine === warmings) warming = "";
	loop.redraw();
	// A tab put away while loading draws nothing until it is looked at: the start screen does not wait on it for ever.
	await Promise.race([drawn, new Promise((done) => window.setTimeout(done, START_PATIENCE))]);
	loading.done();
	body.dataset.screen = "menu";
	// For checking from the console that sound is running.
	Object.assign(window, { __scene: scene, __racing: { race, near: () => raceNear(), act: raceAct, aside }, __audio: audio, __stage: stage, __game: () => game, __pictureSnap: () => snap(), __chartPoint: chartPoint, __creatures: creatures, __ui: ui, __sheet: sheet, __shop: shop, __report: () => app.report?.() ?? "", __loading: loading, __net: net, __saves: { export: exportWorld, import: importSave } });
};

start().catch((error) => console.warn("Tessellate: no WebGL scene", error));
export type { BuildId, Mood };
