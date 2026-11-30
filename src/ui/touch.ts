/**
 * The Colonist's controls for a finger: a pad under the left thumb that holds the walking keys, a stretch of the right
 * side that looks about, and the few things the prompt line offers just now as large words under the right thumb.
 * It speaks to the page only through the keys it holds and the acts it asks for, the same ones the keyboard gives.
 */
import "./touch.css";

/** A push on the pad under this does nothing (a resting thumb); from the rim on, it is a run. */
export const DEAD = 0.18;
export const EDGE = 0.92;
/** The most action words under the right thumb at once. */
export const MOST = 4;

/** The walking keys as the pad holds them: how much of the time each is down, and Shift for a run. */
export interface Drive {
	w: number;
	a: number;
	s: number;
	d: number;
	shift: boolean;
}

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
	/** The key names the page keeps while held: "w", "a", "s", "d", "shift", " ", "c". Said again each frame while down. */
	hold(key: string, down: boolean): void;
	/** The names the page's keys map to: use, fish, jump, dive, eat, stow, tool, light, arm, boat, trawl and the rest. */
	act(name: string): void;
	/** Turns the view by pixels, as a drag does. */
	look(dx: number, dy: number): void;
	/** What the prompt line says now. */
	prompts(): Prompt[];
}

/** Up and down in the water, offered whenever the prompts speak of surfacing or diving. */
export const HOLDS: readonly Hold[] = [
	{ key: " ", label: "Surface" },
	{ key: "c", label: "Dive", act: "dive" },
];

const PAD_KEYS = ["w", "a", "s", "d"] as const;
/** Keys that walk, steer and look: the pad and the drag already are them. */
const WALKING = new Set(["w a s d", "w s", "a d", "w", "a", "s", "d", "drag", "scroll", "shift"]);
const WATERWAY = /\b(surfac\w*|dive|diving)\b/i;
const UP_OR_DOWN = new Set(["space", "c", "w"]);
/** Which acts win a place when there are more than fit: the strike first, the hand and the bag last. */
const RANK: Record<string, number> = { counter: 0, tool: 2, light: 2, eat: 3, stow: 3, sell: 3, bag: 4 };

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
 * A push as the walking keys. The longer axis is held for the push's strength, the shorter for its share of that, so
 * that over a few frames the keys come to the thumb's direction and how far it leans; a thumb nearly straight ahead
 * is taken as straight ahead.
 */
export const padDrive = (x: number, y: number): Drive => {
	const drive: Drive = { w: 0, a: 0, s: 0, d: 0, shift: false };
	const far = Math.min(1, Math.hypot(x, y));
	if (far < DEAD) return drive;
	const strength = Math.min(1, (far - DEAD) / (EDGE - DEAD));
	const long = Math.max(Math.abs(x), Math.abs(y));
	const share = (v: number) => (Math.abs(v) < 0.2 * long ? 0 : (strength * Math.abs(v)) / long);
	if (x > 0) drive.d = share(x);
	else if (x < 0) drive.a = share(x);
	if (y > 0) drive.w = share(y);
	else if (y < 0) drive.s = share(y);
	drive.shift = far >= EDGE;
	return drive;
};

/**
 * The keys down for this frame. A key wanted half the time is down every other frame: what is left over each frame is
 * carried to the next in `carry`, so the time held comes out right over a few frames.
 */
export const pulse = (drive: Drive, carry: Record<string, number>) => {
	const down = new Set<string>();
	for (const key of PAD_KEYS) {
		const want = drive[key];
		if (want <= 0 || want >= 0.999) {
			carry[key] = 0;
			if (want > 0) down.add(key);
			continue;
		}
		const sum = (carry[key] ?? 0) + want;
		if (sum >= 0.5) down.add(key);
		carry[key] = sum >= 0.5 ? sum - 1 : sum;
	}
	if (drive.shift) down.add("shift");
	return down;
};

const keyOf = (prompt: Prompt) => (prompt.key ?? "").trim().toLowerCase();
const upOrDown = (prompt: Prompt) => UP_OR_DOWN.has(keyOf(prompt)) && WATERWAY.test(prompt.label);

/**
 * What the right thumb is offered for these prompts: each keyed prompt with an act becomes a word, the most needed
 * first and no more than `MOST`; the walking and looking keys are left to the pad and the drag; and talk of surfacing
 * or diving brings the two held words for up and down in place of their keys.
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
	const pad = part("div", "touch-pad", element);
	pad.setAttribute("aria-hidden", "true");
	const ring = part("span", "touch-ring", pad);
	for (const glyph of ["▲", "▶", "▼", "◀"]) part("i", "", ring).textContent = glyph;
	const knob = part("b", "touch-knob", ring);
	knob.textContent = "●";
	const right = part("div", "touch-right", element);
	const acts = part("div", "touch-acts", right);
	const holdsBox = part("div", "touch-holds", right);

	let shown = false;

	// The pad. A thumb put down on the ring pushes from the ring's middle; put down elsewhere on the pad, the ring comes to it.
	let padFinger = -1;
	let middle = { x: 0, y: 0 };
	let radius = 1;
	let push = { x: 0, y: 0 };
	const carry: Record<string, number> = {};
	const padDown = new Set<string>();
	const lean = (event: PointerEvent) => {
		push = padVector(event.clientX - middle.x, event.clientY - middle.y, radius);
		knob.style.translate = `${push.x * radius}px ${-push.y * radius}px`;
	};
	const padRest = () => {
		padFinger = -1;
		push = { x: 0, y: 0 };
		ring.style.translate = knob.style.translate = "";
		delete pad.dataset.held;
	};
	pad.addEventListener("pointerdown", (event) => {
		if (padFinger !== -1) return;
		event.preventDefault();
		padFinger = event.pointerId;
		capture(pad, event);
		ring.style.translate = "";
		const box = ring.getBoundingClientRect();
		radius = box.width / 2 || 1;
		const home = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
		const onRing = Math.hypot(event.clientX - home.x, event.clientY - home.y) <= radius;
		middle = onRing ? home : { x: event.clientX, y: event.clientY };
		if (!onRing) ring.style.translate = `${middle.x - home.x}px ${middle.y - home.y}px`;
		pad.dataset.held = "";
		lean(event);
	});
	pad.addEventListener("pointermove", (event) => {
		if (event.pointerId === padFinger) lean(event);
	});
	for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const)
		pad.addEventListener(end, (event) => {
			if (event.pointerId === padFinger) padRest();
		});

	// The right side looks about, with one finger, while the other walks.
	let lookFinger = -1;
	let last = { x: 0, y: 0 };
	look.addEventListener("pointerdown", (event) => {
		if (lookFinger !== -1) return;
		event.preventDefault();
		lookFinger = event.pointerId;
		capture(look, event);
		last = { x: event.clientX, y: event.clientY };
	});
	look.addEventListener("pointermove", (event) => {
		if (event.pointerId !== lookFinger) return;
		const [dx, dy] = [event.clientX - last.x, event.clientY - last.y];
		last = { x: event.clientX, y: event.clientY };
		if (dx || dy) hooks.look(dx, dy);
	});
	for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const)
		look.addEventListener(end, (event) => {
			if (event.pointerId === lookFinger) lookFinger = -1;
		});

	// Up and down: made once, shown while the water is spoken of.
	const holds = HOLDS.map((hold) => {
		const button = part("button", "touch-hold", holdsBox);
		button.dataset.key = hold.key === " " ? "space" : hold.key;
		button.hidden = true;
		const glyph = document.createElement("i");
		glyph.textContent = hold.key === " " ? "▲" : "▼";
		const word = document.createElement("span");
		word.textContent = hold.label;
		button.append(glyph, word);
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

	// The action words, made again only when what they say changes.
	let said = "";
	let taps: { release(): void }[] = [];
	const offer = (list: Tap[], water: boolean) => {
		const now = JSON.stringify([list, water]);
		if (now === said) return;
		said = now;
		for (const tap of taps) tap.release();
		acts.replaceChildren();
		taps = list.map((tap) => {
			const button = part("button", "touch-act", acts);
			button.dataset.act = tap.act;
			button.textContent = tap.label;
			button.setAttribute("aria-label", `${tap.label} (${tap.key})`);
			// A key on a keyboard pressed while the word has it: the pointer's press has already acted.
			button.addEventListener("click", (event) => {
				if (event.detail === 0) hooks.act(tap.act);
			});
			return pressable(
				button,
				() => hooks.act(tap.act),
				() => {},
			);
		});
		for (const { button, press } of holds) {
			button.hidden = !water;
			if (!water) press.release();
		}
	};

	const letGo = () => {
		padRest();
		lookFinger = -1;
		for (const key of PAD_KEYS) carry[key] = 0;
		for (const key of padDown) hooks.hold(key, false);
		padDown.clear();
		for (const { press } of holds) press.release();
		for (const tap of taps) tap.release();
	};

	// A double tap anywhere on the controls must not zoom the page, nor a long press bring up the page's own menu.
	element.addEventListener("dblclick", (event) => event.preventDefault());
	element.addEventListener("contextmenu", (event) => event.preventDefault());
	if (!element.isConnected) document.body.append(element);

	return {
		element,
		/** Puts the controls up or away. They only come up on a page with a finger to use them, or with `?touch`. */
		show(on: boolean) {
			const next = on && wantsTouch(location.search, matchMedia("(any-pointer: coarse)").matches);
			if (next === shown) return;
			shown = next;
			element.toggleAttribute("data-on", shown);
			if (!shown) {
				letGo();
				said = "";
			}
		},
		/** Each frame: the pad's keys for this frame, and the words for what the prompts say now. */
		update() {
			if (!shown) return;
			const down = pulse(padDrive(push.x, push.y), carry);
			for (const key of [...PAD_KEYS, "shift"]) {
				if (down.has(key)) {
					padDown.add(key);
					hooks.hold(key, true);
				} else if (padDown.delete(key)) hooks.hold(key, false);
			}
			for (const { hold, press } of holds) if (press.held()) hooks.hold(hold.key, true);
			const { taps: list, holds: water } = buttonsFor(hooks.prompts());
			offer(list, water.length > 0);
		},
		dispose() {
			letGo();
			element.remove();
		},
	};
};
