/**
 * The Colonist's controls for a finger, two sticks as in any game held sideways: one under the left thumb that walks
 * (as far and as fast as it is pushed), one under the right that turns the view (a drag anywhere on the right half
 * does too, a tap there is a tap on the scene, and two fingers there zoom), and above the right stick the few things
 * the prompt line offers just now, as buttons. It speaks to the page only through the push it gives, the keys it
 * holds and the acts it asks for. While it is up the page itself never zooms, scrolls or offers its own menus.
 */
import "./touch.css";
import { touchMode } from "./input";
import { strideOf } from "./pad";

/** A push on the pad under this does nothing (a resting thumb); from `EDGE` on, the outer fifth of it, it is a run. */
export const DEAD = 0.18;
export const EDGE = 0.8;
/** The most action words under the right thumb at once. */
export const MOST = 4;
/** How fast the right stick turns the view held all the way over, in drag pixels a second. */
export const LOOK_RATE = 520;

/** The right stick's push as a turn of the view for `dt` seconds: gentle near the middle for aiming, quick at the rim. */
export const lookRate = (x: number, y: number, dt: number, dead = DEAD, outer = 1) => {
	const far = Math.hypot(x, y);
	if (far < dead) return { dx: 0, dy: 0 };
	const k = (Math.min(1, (far - dead) / (outer - dead)) ** 2 * LOOK_RATE * dt) / far;
	return { dx: x * k, dy: -y * k * 0.6 };
};

/** One line of the game's prompts: the key, the word, and what pressing it asks for. */
export interface Prompt {
	key?: string;
	label: string;
	act?: string;
}

/** A word pressed once for an act. */
export interface Tap {
	key: string;
	label: string;
	act: string;
}

/** A word held down for as long as a key is: Space to come up, C to go down. */
export interface Hold {
	key: " " | "c";
	label: string;
	/** Asked for as the word is pressed, as the key's own press does. */
	act?: string;
}

export interface TouchHooks {
	/** The key names the page keeps while held: " " and "c". Said again each frame while down. */
	hold(key: string, down: boolean): void;
	/** The left stick's push, right and ahead, each −1 to 1: said each frame, and (0, 0) once as it is let go. */
	stick(x: number, y: number): void;
	/** The names the page's keys map to: use, fish, jump, dive, eat, stow, tool, light, arm, boat, trawl and the rest. */
	act(name: string): void;
	/** Turns the view by pixels, as a drag does. `direct` is a finger on the view itself, followed at once; without it the turn eases, as the stick's does. */
	look(dx: number, dy: number, direct?: boolean): void;
	/** What the prompt line says now. */
	prompts(): Prompt[];
	/** A finger put down on the view and lifted where it was: what a click on the scene does. */
	tap?(x: number, y: number): void;
	/** Two fingers on the view spread (`factor` over 1) or pinched together. */
	zoom?(factor: number): void;
}

/** Up and down in the water, offered whenever the prompts speak of surfacing or diving. */
export const HOLDS: readonly Hold[] = [
	{ key: " ", label: "Surface" },
	{ key: "c", label: "Dive", act: "dive" },
];

/** Keys that walk, steer and look: the pad and the drag already are them. */
const WALKING = new Set(["w a s d", "w s", "a d", "w", "a", "s", "d", "drag", "scroll", "shift"]);
const WATERWAY = /\b(surfac\w*|dive|diving)\b/i;
const UP_OR_DOWN = new Set(["space", "c", "w"]);
/** Which acts win a place when there are more than fit: the strike first, the hand and the bag last. */
const RANK: Record<string, number> = { counter: 0, tool: 2, light: 2, eat: 3, stow: 3, bag: 4 };

/** Whether this page gets the finger's controls: any coarse pointer, or `?touch` in the address to try them with a mouse. */
export const wantsTouch = (search: string, coarse: boolean) => coarse || new URLSearchParams(search).has("touch");

/** The thumb's offset from the pad's middle, in pixels, as a push of at most one; up the screen is ahead. */
export const padVector = (dx: number, dy: number, radius: number) => {
	let [x, y] = [dx / (radius || 1), -dy / (radius || 1)];
	const far = Math.hypot(x, y);
	if (far > 1) [x, y] = [x / far, y / far];
	return { x, y };
};

/**
 * The thumb's push as the legs take it: nothing for a resting thumb, then the walk from a creep to a brisk pace,
 * measured from the edge of the play in the middle, and a run from `EDGE` out. The way pushed is the way walked, to the degree.
 */
export const padPush = (x: number, y: number) => strideOf(x, y, DEAD, EDGE);

/**
 * A prompt's words as a button says them: the first clause, the rest being for whoever reads the prompt line ("Vault
 * the rail: or run at it" is "Vault the rail"). The whole of it stays the button's name for a screen reader.
 */
export const shortLabel = (label: string) => label.split(/\s*(?:[:·(]|\s[-–—]\s)/)[0]?.trim() || label;

/** How far a finger may wander and how long it may stay down for its press on the view to be a tap and not a look. */
export const TAP = { px: 10, ms: 350 } as const;

const keyOf = (prompt: Prompt) => (prompt.key ?? "").trim().toLowerCase();
/** At the helm of an aircraft: taking off, climbing and diving, upping ship, lifting onto the cushion. Space is up there too. */
const AIRWAY = /\b(take off|climb\w*|rise|sink|up ship|lift|settle|cushion)\b/i;
const upOrDown = (prompt: Prompt) => (UP_OR_DOWN.has(keyOf(prompt)) && WATERWAY.test(prompt.label)) || (keyOf(prompt).includes("space") && AIRWAY.test(prompt.label));

/**
 * What the right thumb is offered for these prompts: each keyed prompt with an act becomes a word, the most needed
 * first and no more than `MOST`; the walking and looking keys are left to the pad and the drag; and talk of surfacing
 * or diving, or at an aircraft's helm of taking off, climbing or rising, brings the two held words for up and down in
 * place of their keys: the stick pushed to its edge is full ahead, and Up held then lifts her off.
 */
export const buttonsFor = (prompts: readonly Prompt[]) => {
	const holds = prompts.some(upOrDown) ? [...HOLDS] : [];
	const taps: Tap[] = prompts
		.flatMap((prompt, at) => (prompt.act && keyOf(prompt) && !WALKING.has(keyOf(prompt)) && !upOrDown(prompt) ? [{ tap: { key: prompt.key ?? "", label: prompt.label, act: prompt.act }, at }] : []))
		.sort((one, two) => (RANK[one.tap.act] ?? 1) - (RANK[two.tap.act] ?? 1) || one.at - two.at)
		.slice(0, MOST)
		.map(({ tap }) => tap);
	return { taps, holds };
};

/**
 * Each act as a drawn sign, one path about the origin within ten units of it (as the bar's and the tech tree's are
 * drawn): what a button by the right thumb shows instead of the prompt's words.
 */
const ring = (r: number) => `M${-r} 0a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
export const ICONS: Record<string, string> = {
	fish: "M3-9.5V2.5A5.5 5.5 0 0 1-8 2.5V-1L-5 1.5",
	hook: "M3-9.5V2.5A5.5 5.5 0 0 1-8 2.5V-1L-5 1.5",
	use: "M-2-8.5H7.5V8.5H-2M-9.5 0H3M-1-4L3 0L-1 4",
	tech: "M-8 8.5L2-1.5M-1-5.5L4.5-9.5L9.5-4.5L5.5 1Z",
	make: "M-8 8.5L2-1.5M-1-5.5L4.5-9.5L9.5-4.5L5.5 1Z",
	jump: "M0 5V-8.5M-5.5-3L0-8.5L5.5-3M-8 9H8",
	eat: "M-8.5-1H8.5Q8.5 8 0 8T-8.5-1ZM-2.5-3.5Q-1-8 3.5-9",
	stow: "M-8.5-1.5V8.5H8.5V-1.5M0-9.5V3.5M-4-.5L0 3.5L4-.5",
	sleep: "M4.5-8A8.5 8.5 0 1 0 8.5 3.5A6.5 6.5 0 0 1 4.5-8Z",
	light: "M0 9.5Q-7 9.5-7 3Q-7-2-1-9.5Q0-3 3.5-3Q2.5-6 3.5-7.5Q7-3 7 3Q7 9.5 0 9.5Z",
	fire: "M0 9.5Q-7 9.5-7 3Q-7-2-1-9.5Q0-3 3.5-3Q2.5-6 3.5-7.5Q7-3 7 3Q7 9.5 0 9.5Z",
	feed: "M-9.5 0Q-3-7 5-2L9.5-6V6L5 2Q-3 7-9.5 0Z",
	hold: "M-6 9V-2M-6-2V-7.5M-2-2V-9M2-2V-8M6-1V-6M-6 9H6V-1",
	arm: "M-8 9V-7.5H8M-8-7.5L3-1M6-7.5V1M4 1H8",
	boat: "M-9.5 2H9.5L6 8H-6ZM0 2V-9.5L6-1H0",
	trawl: "M-8-8L8 8M8-8L-8 8M-8 0H8M0-8V8",
	counter: "M0-9.5L2.5-2.5L9.5 0L2.5 2.5L0 9.5L-2.5 2.5L-9.5 0L-2.5-2.5Z",
	horn: "M-8-3H-4L5-8.5V8.5L-4 3H-8Z",
	chest: "M-9-2H9V8.5H-9ZM-9-2Q-9-8.5 0-8.5T9-2M-2 1.5H2",
	race: "M-6 9.5V-9M-6-8.5H7L4-4.5L7-.5H-6",
	raceNo: "M-7-7L7 7M7-7L-7 7",
	tool: "M-8 8L1-1M1-1A5 5 0 1 0 6-8L3-5L1-6L0-4Z",
	telescope: "M-9 4L6-6L8-3L-7 7ZM-1 3L-4 9.5M-1 3L2 9.5",
	rise: "M0 8V-8M-6-2L0-8L6-2",
	dive: "M0-8V8M-6 2L0 8L6 2",
	bag: "M-7.5-4H7.5L6.5 9H-6.5ZM-3.5-4V-6.5A3.5 3.5 0 0 1 3.5-6.5V-4",
	run: "M-7-6L-1 0L-7 6M1-6L7 0L1 6",
	eyes: `M-9.5 0Q0-8.5 9.5 0Q0 8.5-9.5 0Z${ring(3)}`,
	above: "M-9 3L0-6L9 3M-9 9L0 0L9 9",
	below: "M-9.5-6Q-5-9-.5-6T9.5-6M0-2.5V9M-4 5L0 9L4 5",
	menu: "M-8-6H8M-8 0H8M-8 6H8",
	more: "M-6 0h.1M0 0h.1M6 0h.1",
	dot: ring(3),
	/** A spade: digging, mining, draining and drilling with the tool in hand. */
	work: "M-8 8L2-2M2-2L6-8L9-5L4-1Z",
};
const NS = "http://www.w3.org/2000/svg";
/** A sign drawn for a button: hidden from a screen reader, which hears the button's name. */
export const icon = (name: string) => {
	const svg = document.createElementNS(NS, "svg");
	svg.setAttribute("viewBox", "-11 -11 22 22");
	svg.setAttribute("aria-hidden", "true");
	svg.dataset.icon = name;
	const line = document.createElementNS(NS, "path");
	line.setAttribute("d", ICONS[name] ?? ICONS.dot ?? "");
	svg.append(line);
	return svg;
};

/** The one word a button by the right thumb says under its sign, if it says one: the prompt's first word, mostly. */
const WORDS: Record<string, string> = { tech: "Bench", make: "Make", counter: "Strike", arm: "Crane", trawl: "Trawl", horn: "Horn", race: "Race", raceNo: "No", bag: "Bag", rise: "Up", dive: "Down" };
export const wordFor = (tap: { act: string; label: string }) => {
	const said = shortLabel(tap.label);
	if (/^step off\b/i.test(said)) return "Leave";
	const first = WORDS[tap.act] ?? said.split(/\s+/)[0] ?? "";
	return first.length > 9 ? (WORDS[tap.act] ?? first.slice(0, 9)) : first;
};
/** The sign for a button: its act's, but a hand for what is taken out of the water, which the hook's act does too. */
export const iconFor = (tap: { act: string; label: string }) => (/^(take|gather|pick|grab)\b/i.test(tap.label) ? "hold" : tap.act);
/** Jump has a sign and no word; so have the small ones beside the main button. */
export const WORDLESS = new Set(["jump"]);

/** Which acts stand first by the right thumb: a strike, then whatever the hand is on and the boat, then the rest; the bag is its count's, at the top. */
const FIRST: Record<string, number> = { counter: 0, work: 1, fish: 1, use: 2, hook: 2, tech: 3, make: 3, sleep: 4, jump: 8, eat: 6, stow: 6, tool: 9, light: 7 };

/**
 * What the right thumb is given on a phone: one main button for the thing most wanted just now, and beside it at most
 * one other thing that can be done, Jump when it can be (a sign, no word), and Surface and Dive while in the water. The
 * bag is not one of them: its count at the top opens it.
 */
export const clusterFor = (prompts: readonly Prompt[]) => {
	const { taps, holds } = buttonsFor(prompts.filter((prompt) => prompt.act !== "bag"));
	const ranked = [...taps].sort((one, two) => (FIRST[one.act] ?? 5) - (FIRST[two.act] ?? 5));
	const jump = ranked.find((tap) => tap.act === "jump") ?? null;
	const rest = ranked.filter((tap) => tap.act !== "jump");
	const main = rest[0] ?? jump;
	const other = rest[1] ?? null;
	return { main, jump: main === jump ? null : jump, other, holds };
};

/** Holds a pointer to the element it pressed, so a thumb that slides off still lets go there. */
const capture = (target: HTMLElement, event: PointerEvent) => {
	try {
		target.setPointerCapture(event.pointerId);
	} catch {}
};

const part = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, into: HTMLElement) => {
	const node = document.createElement(tag);
	node.className = name;
	into.append(node);
	return node;
};

/** A word that is down while one finger is on it: `down` as it is pressed, `up` as that finger lifts or is taken away. */
const pressable = (button: HTMLButtonElement, down: () => void, up: () => void) => {
	let finger = -1;
	button.type = "button";
	button.tabIndex = -1;
	button.addEventListener("pointerdown", (event) => {
		if (finger !== -1) return;
		event.preventDefault();
		finger = event.pointerId;
		capture(button, event);
		button.dataset.pressed = "";
		down();
	});
	const lift = (event: PointerEvent) => {
		if (event.pointerId !== finger) return;
		finger = -1;
		delete button.dataset.pressed;
		up();
	};
	for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const) button.addEventListener(end, lift);
	return {
		/** Lets go without a finger lifting: the word is going, or the controls are put away. */
		release() {
			if (finger === -1) return;
			finger = -1;
			delete button.dataset.pressed;
			up();
		},
		held: () => finger !== -1,
	};
};

export const createTouch = (hooks: TouchHooks) => {
	const element = document.createElement("div");
	element.className = "touch";
	element.setAttribute("role", "group");
	element.setAttribute("aria-label", "Touch controls");

	const look = part("div", "touch-look", element);
	look.setAttribute("aria-hidden", "true");
	/** The stick: a ring and a knob, and the sign for a run lit while the thumb is out in the ring's outer band. A
	 * thumb put down on the ring pushes from its middle; put down elsewhere on the stick's ground, the ring comes to it. */
	const stick = (name: string) => {
		const ground = part("div", name, element);
		ground.setAttribute("aria-hidden", "true");
		const ring = part("span", "touch-ring", ground);
		const run = part("i", "touch-run", ring);
		run.append(icon("run"));
		const knob = part("b", "touch-knob", ring);
		let finger = -1;
		let middle = { x: 0, y: 0 };
		let radius = 1;
		const state = { push: { x: 0, y: 0 } };
		const lean = (event: PointerEvent) => {
			state.push = padVector(event.clientX - middle.x, event.clientY - middle.y, radius);
			knob.style.translate = `${state.push.x * radius}px ${-state.push.y * radius}px`;
			ground.toggleAttribute("data-run", Math.hypot(state.push.x, state.push.y) >= EDGE);
		};
		const rest = () => {
			finger = -1;
			state.push = { x: 0, y: 0 };
			ring.style.translate = knob.style.translate = "";
			delete ground.dataset.held;
			delete ground.dataset.run;
		};
		ground.addEventListener("pointerdown", (event) => {
			if (finger !== -1) return;
			event.preventDefault();
			finger = event.pointerId;
			capture(ground, event);
			ring.style.translate = "";
			const box = ring.getBoundingClientRect();
			radius = box.width / 2 || 1;
			const home = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
			const onRing = Math.hypot(event.clientX - home.x, event.clientY - home.y) <= radius;
			middle = onRing ? home : { x: event.clientX, y: event.clientY };
			if (!onRing) ring.style.translate = `${middle.x - home.x}px ${middle.y - home.y}px`;
			ground.dataset.held = "";
			lean(event);
		});
		ground.addEventListener("pointermove", (event) => {
			if (event.pointerId === finger) lean(event);
		});
		for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const)
			ground.addEventListener(end, (event) => {
				if (event.pointerId === finger) rest();
			});
		return { state, rest };
	};
	const pad = stick("touch-pad");
	const right = part("div", "touch-right", element);

	let shown = false;
	let pushed = false;

	// The rest of the screen looks about, with one finger, while the other walks. A finger that is put down and lifted
	// where it was, quickly, is a tap on the scene; two fingers there zoom, and turn nothing.
	const fingers = new Map<number, { x: number; y: number; t: number; travel: number }>();
	let lookFinger = -1;
	let spread = 0;
	let pinched = false;
	const gap = () => {
		const [a, b] = [...fingers.values()];
		return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
	};
	look.addEventListener("pointerdown", (event) => {
		event.preventDefault();
		if (fingers.size >= 2) return;
		capture(look, event);
		fingers.set(event.pointerId, { x: event.clientX, y: event.clientY, t: performance.now(), travel: 0 });
		if (fingers.size === 1) {
			lookFinger = event.pointerId;
			pinched = false;
		} else {
			lookFinger = -1;
			pinched = true;
			spread = gap();
		}
	});
	look.addEventListener("pointermove", (event) => {
		const finger = fingers.get(event.pointerId);
		if (!finger) return;
		const [dx, dy] = [event.clientX - finger.x, event.clientY - finger.y];
		finger.x = event.clientX;
		finger.y = event.clientY;
		finger.travel += Math.hypot(dx, dy);
		if (fingers.size >= 2) {
			const now = gap();
			if (spread > 0 && now > 0 && Math.abs(now - spread) > 0.5) hooks.zoom?.(now / spread);
			spread = now;
			return;
		}
		if (event.pointerId === lookFinger && (dx || dy)) hooks.look(dx, dy, true);
	});
	for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const)
		look.addEventListener(end, (event) => {
			const finger = fingers.get(event.pointerId);
			if (!finger) return;
			fingers.delete(event.pointerId);
			if (event.pointerId === lookFinger) lookFinger = -1;
			if (fingers.size === 0) spread = 0;
			const tapped = end === "pointerup" && !pinched && fingers.size === 0 && finger.travel < TAP.px && performance.now() - finger.t < TAP.ms;
			if (tapped) hooks.tap?.(event.clientX, event.clientY);
		});

	// Up and down in the water: made once, shown while the water is spoken of. A sign each, held.
	const holds = HOLDS.map((hold) => {
		const button = part("button", "touch-hold", right);
		button.dataset.key = hold.key === " " ? "space" : hold.key;
		button.hidden = true;
		button.setAttribute("aria-label", hold.label);
		button.append(icon(hold.key === " " ? "rise" : "dive"));
		const press = pressable(
			button,
			() => {
				if (hold.act) hooks.act(hold.act);
				hooks.hold(hold.key, true);
			},
			() => hooks.hold(hold.key, false),
		);
		return { hold, button, press };
	});

	// The buttons for what can be done, made again only when what they offer changes. Each has a place by the thumb
	// (`data-at`): "main", the big one in the corner; "a" above it, "b" beside it, "c" between.
	let said = "";
	let taps: { button: HTMLButtonElement; release(): void }[] = [];
	const button = (tap: Tap, at: string) => {
		const made = part("button", "touch-act", right);
		made.dataset.act = tap.act;
		made.dataset.at = at;
		made.setAttribute("aria-label", tap.label);
		made.append(icon(iconFor(tap)));
		const word = at === "main" && !WORDLESS.has(tap.act) ? wordFor(tap) : "";
		if (word) part("span", "", made).textContent = word;
		// A key on a keyboard pressed while the button has it: the pointer's press has already acted.
		made.addEventListener("click", (event) => {
			if (event.detail === 0) hooks.act(tap.act);
		});
		return {
			button: made,
			...pressable(
				made,
				() => hooks.act(tap.act),
				() => {},
			),
		};
	};
	const offer = (cluster: ReturnType<typeof clusterFor>) => {
		const water = cluster.holds.length > 0;
		const smalls = ["a", "b", "c"];
		const places = { holds: water ? [smalls.shift(), smalls.shift()] : [], jump: cluster.jump ? smalls.shift() : undefined, other: cluster.other ? smalls.shift() : undefined };
		const now = JSON.stringify([cluster.main, cluster.jump, cluster.other, water]);
		if (now === said) return;
		said = now;
		for (const tap of taps) {
			tap.release();
			tap.button.remove();
		}
		taps = [];
		if (cluster.main) taps.push(button(cluster.main, "main"));
		if (cluster.jump && places.jump) taps.push(button(cluster.jump, places.jump));
		if (cluster.other && places.other) taps.push(button(cluster.other, places.other));
		holds.forEach(({ button: held, press }, n) => {
			held.hidden = !water;
			held.dataset.at = places.holds[n] ?? "";
			if (!water) press.release();
		});
	};

	// The view, from the corner: one sign that goes the round of the eyes, above and below, in place of three words.
	const views = document.querySelector<HTMLElement>("[data-corner]");
	const viewButton = document.createElement("button");
	viewButton.type = "button";
	viewButton.className = "touch-view";
	views?.querySelector("[data-menu-open]")?.before(viewButton);
	const VIEWS = ["eyes", "above", "below"];
	const viewNow = () => document.querySelector<HTMLElement>('[data-view][aria-pressed="true"]')?.dataset.view ?? "eyes";
	viewButton.addEventListener("click", () => {
		const from = viewNow();
		// The next view along that will come: Below is not to be had ashore, and then it is the eyes again.
		for (let step = 1; step < VIEWS.length; step++) {
			const want = VIEWS[(VIEWS.indexOf(from) + step) % VIEWS.length];
			document.querySelector<HTMLButtonElement>(`[data-view="${want}"]`)?.click();
			if (viewNow() !== from) return;
		}
	});
	let viewShown = "";
	const markView = () => {
		const now = viewNow();
		if (now === viewShown) return;
		viewShown = now;
		viewButton.replaceChildren(icon(now));
		viewButton.dataset.view = now;
		viewButton.setAttribute("aria-label", `View: ${now === "eyes" ? "your own eyes" : now}. Next: ${VIEWS[(VIEWS.indexOf(now) + 1) % VIEWS.length]}`);
	};
	// The bag's count at the top opens the bag.
	document
		.querySelector("[data-self-bag]")
		?.parentElement?.addEventListener("click", () => {
			if (shown) hooks.act("bag");
		});

	const letGo = () => {
		pad.rest();
		lookFinger = -1;
		fingers.clear();
		spread = 0;
		if (pushed) hooks.stick(0, 0);
		pushed = false;
		for (const { press } of holds) press.release();
		for (const tap of taps) tap.release();
	};

	// A double tap anywhere on the controls must not zoom the page, nor a long press bring up the page's own menu.
	element.addEventListener("dblclick", (event) => event.preventDefault());
	element.addEventListener("contextmenu", (event) => event.preventDefault());
	if (!element.isConnected) document.body.append(element);
	// Nor anywhere else while playing by touch: Safari zooms the page for a pinch whatever the stylesheet says, and offers
	// to save a picture of the bar's parts for a long press.
	const playing = () => shown;
	for (const gesture of ["gesturestart", "gesturechange"]) document.addEventListener(gesture, (event) => playing() && event.preventDefault(), { passive: false });
	document.addEventListener("dblclick", (event) => playing() && event.preventDefault(), { passive: false });
	document.addEventListener("contextmenu", (event) => playing() && !(event.target as Element | null)?.closest?.("input, textarea") && event.preventDefault());
	document.addEventListener("touchmove", (event) => playing() && event.touches.length > 1 && event.cancelable && event.preventDefault(), { passive: false });

	return {
		element,
		/** Puts the controls up or away. They only come up while the game is played by a finger (input.ts), or with `?touch`. */
		show(on: boolean) {
			const next = on && touchMode();
			if (next === shown) return;
			shown = next;
			element.toggleAttribute("data-on", shown);
			document.body.toggleAttribute("data-touch", shown);
			if (!shown) {
				letGo();
				said = "";
			}
		},
		/** Each frame: the stick's push, and the buttons for what the prompts say now. */
		update() {
			if (!shown) return;
			const push = padPush(pad.state.push.x, pad.state.push.y);
			if (push.x || push.y || pushed) hooks.stick(push.x, push.y);
			pushed = Boolean(push.x || push.y);
			for (const { hold, press } of holds) if (press.held()) hooks.hold(hold.key, true);
			offer(clusterFor(hooks.prompts()));
			markView();
		},
		dispose() {
			letGo();
			viewButton.remove();
			element.remove();
		},
	};
};
