/**
 * The keys: one table of what can be done and the key that does it. The page's keydown reads it, the prompts and the
 * race line name their keys from it, and the Controls sheet lists it and lets each key be changed.
 *
 * A key is kept as the place it has on the keyboard (`KeyboardEvent.code`), not the letter printed on it, so the four
 * walking keys sit together on any layout. What is shown is the letter that layout prints there, where the browser
 * can say (`navigator.keyboard`) or once the key has been pressed; until then, the letter a QWERTY board has.
 *
 * This module does not touch the page: `tests/unit/keys.test.ts` runs it in Node.
 */

/** Where a key is listed in Controls. */
export type Where = "foot" | "water" | "helm" | "build" | "above" | "lists";

export const WHERES: readonly { id: Where; label: string }[] = [
	{ id: "foot", label: "On foot" },
	{ id: "water", label: "In the water" },
	{ id: "helm", label: "At the helm" },
	{ id: "build", label: "Building" },
	{ id: "above", label: "From above" },
	{ id: "lists", label: "Lists" },
];

export interface KeyDef {
	/** What the key does, as the page knows it. */
	id: string;
	/** The place on the keyboard it has until it is changed. */
	code: string;
	/** What it is held down as, for the keys that work for as long as they are down: w a s d, space (" ") and c. */
	hold?: string;
	/** What Controls says it does, in each group it is listed under. */
	says: Partial<Record<Where, string>>;
}

/** A line of Controls that cannot be changed: the mouse, the modifiers, the numbers. */
export interface FixedDef {
	keys: string;
	says: Partial<Record<Where, string>>;
}

export const KEYS: readonly KeyDef[] = [
	{ id: "ahead", code: "KeyW", hold: "w", says: { foot: "Walk ahead", water: "Swim where you look", helm: "Ahead" } },
	{ id: "back", code: "KeyS", hold: "s", says: { foot: "Walk back", water: "Swim back", helm: "Astern" } },
	{ id: "left", code: "KeyA", hold: "a", says: { foot: "Step left", water: "Swim left", helm: "Rudder left" } },
	{ id: "right", code: "KeyD", hold: "d", says: { foot: "Step right", water: "Swim right", helm: "Rudder right" } },
	{ id: "up", code: "Space", hold: " ", says: { water: "Up; strike a shark when the ring meets the mark", helm: "At the crane, drop the hook" } },
	{ id: "dive", code: "KeyC", hold: "c", says: { water: "Dive, down", helm: "In the sub, go down" } },
	{ id: "use", code: "KeyE", says: { foot: "Use: board, climb, call your boat", water: "Call your boat, climb out", helm: "Step off" } },
	{ id: "fish", code: "KeyF", says: { foot: "Take or work what the hand is on; fish", water: "Take what the hand is on", helm: "In the sub, the claw" } },
	{ id: "jump", code: "KeyJ", says: { foot: "Jump, vault the rail" } },
	{ id: "tool", code: "KeyQ", says: { foot: "Next tool in hand" } },
	{ id: "telescope", code: "Backquote", hold: "telescope", says: { foot: "Held: the telescope to the eye", water: "Held: the telescope to the eye, at the surface", helm: "Held: the telescope to the eye, one hand off the wheel" } },
	{ id: "telescopeMore", code: "Equal", says: { foot: "The telescope: stronger" } },
	{ id: "telescopeLess", code: "Minus", says: { foot: "The telescope: weaker" } },
	{ id: "light", code: "KeyL", says: { foot: "Light the torch" } },
	{ id: "fire", code: "KeyV", says: { foot: "Ashore: lay or feed a fire" } },
	{ id: "sleep", code: "KeyZ", says: { foot: "Sleep at the bunk, from late afternoon" } },
	{ id: "make", code: "KeyK", says: { foot: "At the workbench: make what you can; at the fuel still, run a batch; at a drone dock, build a drone" } },
	{ id: "chest", code: "Enter", says: { foot: "Put down a chest where you stand; beside one, fill it from the bag or empty it back" } },
	{ id: "eat", code: "KeyR", says: { foot: "Eat" } },
	{ id: "stow", code: "KeyT", says: { foot: "Stow the bag on your raft" } },
	{ id: "hold", code: "KeyH", says: { water: "Hold a dolphin, let go", helm: "Low on fuel, away from home: whistle for a tow" } },
	{ id: "feed", code: "KeyG", says: { foot: "On deck, fill the lamp with a fish; at the fuel point, fill a jerrycan", water: "Feed a dolphin", helm: "Fill the tank: at your raft's fuel tank, or from a jerrycan" } },
	{ id: "horn", code: "KeyN", says: { water: "The horn", helm: "The trawl" } },
	{ id: "arm", code: "KeyX", says: { helm: "Stopped: take the crane in hand, or stow it" } },
	{ id: "boat", code: "KeyY", says: { helm: "Beside your raft, or anywhere in Creative: change boat" } },
	{ id: "race", code: "KeyO", says: { foot: "Near another player: challenge them to a race, or say yes to theirs" } },
	{ id: "raceNo", code: "Delete", says: { foot: "Say no to a race" } },
	{ id: "parts", code: "Backspace", says: { build: "Every part: the picker" } },
	{ id: "shapePrev", code: "BracketLeft", says: { build: "The bar: the part before" } },
	{ id: "shapeNext", code: "BracketRight", says: { build: "The bar: the part after" } },
	{ id: "style", code: "Semicolon", says: { build: "Style" } },
	{ id: "paintPrev", code: "Comma", says: { build: "Paint before" } },
	{ id: "paintNext", code: "Period", says: { build: "Paint after" } },
	{ id: "turn", code: "Slash", says: { build: "Turn" } },
	{ id: "pass", code: "Quote", says: { build: "Solid, walk-through" } },
	{ id: "pack", code: "KeyI", says: { lists: "Inventory: what you carry, and what you can make" } },
	{ id: "bag", code: "KeyB", says: { lists: "Inventory, at the bag" } },
	{ id: "map", code: "KeyM", says: { lists: "Map" } },
	{ id: "tech", code: "Tab", says: { lists: "Tech" } },
	{ id: "journal", code: "KeyU", says: { lists: "Journal" } },
	{ id: "menu", code: "KeyP", says: { lists: "Menu" } },
	{ id: "picture", code: "Backslash", says: { lists: "Picture: the scene alone; again saves it, the part keys step the hour, Escape leaves" } },
];

export const FIXED: readonly FixedDef[] = [
	{ keys: "Shift", says: { foot: "Run", water: "Sprint-swim", helm: "Full ahead" } },
	{ keys: "Caps Lock", says: { helm: "On: W is slow ahead, the pace a solar boat's panel keeps up with" } },
	{ keys: "Arrows", says: { foot: "Turn", water: "Turn", helm: "Turn the head" } },
	{ keys: "Drag", says: { foot: "Look", water: "Look", helm: "Look", above: "Turn the view" } },
	{ keys: "Shift drag", says: { above: "Slide the view" } },
	{ keys: "Scroll", says: { above: "Zoom" } },
	{ keys: "Tap", says: { above: "Build what is in hand, ask a house, collect, cast a net" } },
	{ keys: "Alt tap", says: { above: "The deck under an upper deck" } },
	{ keys: "Right button", says: { foot: "Held: the telescope to the eye" } },
	{ keys: "Scroll", says: { foot: "The bar: the next part, the one before; at the eye, the telescope: stronger, weaker", water: "The bar: the next part, the one before" } },
	{ keys: "1 to 9", says: { foot: "The bar: take a part in hand", water: "The bar: take a part in hand", build: "Take a part of the bar in hand; the same again puts it away" } },
	{ keys: "Click", says: { water: "Counter, while the ring is up", build: "Place; held, a row" } },
	{ keys: "Right click", says: { build: "Remove" } },
	{ keys: "Shift click", says: { build: "Remove" } },
	{ keys: "Middle click", says: { build: "Copy the part looked at into the bar" } },
	{ keys: "Alt click", says: { build: "Copy the part looked at into the bar" } },
	{ keys: "Shift /", says: { build: "Turn a new foundation 15°, one fixed to nothing" } },
	{ keys: "Scroll", says: { build: "The bar: the next part, the one before" } },
	{ keys: "0", says: { build: "Empty hand" } },
	{ keys: "Pad bumpers", says: { build: "On dry feet, the bar: the next part, the one before (the pad's left and right anywhere)" } },
	{ keys: "Pad triggers", says: { build: "The left places, the right removes" } },
	{ keys: "Pad Back", says: { build: "Every part: the picker" } },
	{ keys: "Cmd Z", says: { build: "Undo" } },
	{ keys: "Cmd click", says: { build: "Fill from the last" } },
	{ keys: "?", says: { lists: "This list" } },
	{ keys: "F1", says: { lists: "Key hints on the screen, or off" } },
	{ keys: "1 2 3", says: { lists: "Answer a card" } },
	{ keys: "Escape", says: { lists: "Close a list, empty the hand" } },
];

/** Keys that stay what they are: Escape shuts things, the numbers answer cards and pick parts, the modifiers modify. */
const KEPT = /^(Escape|Digit\d|Numpad\d|F1|Home|Arrow(Up|Down|Left|Right)|(Shift|Control|Alt|Meta)(Left|Right)|OS(Left|Right)|ContextMenu|CapsLock|)$/;
export const bindable = (code: string) => !KEPT.test(code);

const NAMES: Record<string, string> = {
	Space: "Space",
	Enter: "Enter",
	NumpadEnter: "Enter",
	Tab: "Tab",
	Backspace: "Backspace",
	Delete: "Delete",
	BracketLeft: "[",
	BracketRight: "]",
	Semicolon: ";",
	Quote: "'",
	Comma: ",",
	Period: ".",
	Slash: "/",
	Backslash: "\\",
	Backquote: "`",
	Minus: "-",
	Equal: "=",
	IntlBackslash: "<",
};

/** What a QWERTY board prints at a place on the keyboard. */
export const plainName = (code: string) => NAMES[code] ?? (/^Key[A-Z]$/.test(code) ? code.slice(3) : /^Digit\d$/.test(code) ? code.slice(5) : code);

export interface KeyStore {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
	removeItem(key: string): void;
}

const STORE_KEY = "free-at-sea:keys:1";
/** Things that have been renamed since a key could be saved for them: a key saved for the magnifying glass is the telescope's. */
const RENAMED: Record<string, string> = { glass: "telescope", glassMore: "telescopeMore", glassLess: "telescopeLess" };

/** The keys as one player has them: the table, with what they have changed laid over it. */
export const createKeys = (store: KeyStore | null) => {
	const changed = new Map<string, string>();
	/** What this keyboard prints at each place, as far as is known. */
	const printed = new Map<string, string>();
	const watchers = new Set<() => void>();
	let version = 0;
	try {
		const saved = JSON.parse(store?.getItem(STORE_KEY) ?? "{}") as Record<string, unknown>;
		for (const [was, now] of Object.entries(RENAMED)) if (was in saved && !(now in saved)) saved[now] = saved[was];
		for (const def of KEYS) {
			const code = saved[def.id];
			if (typeof code === "string" && bindable(code) && code !== def.code) changed.set(def.id, code);
		}
	} catch {}
	const codeOf = (id: string) => changed.get(id) ?? KEYS.find((def) => def.id === id)?.code ?? "";
	// Two things on one key (a save from a table that has since grown): whichever of them was moved there goes back.
	for (let again = true; again;) {
		again = false;
		for (const def of KEYS) {
			if (!changed.has(def.id) || !KEYS.some((other) => other !== def && codeOf(other.id) === codeOf(def.id))) continue;
			changed.delete(def.id);
			again = true;
		}
	}
	const told = () => {
		version++;
		for (const watch of watchers) watch();
	};
	const save = () => {
		try {
			if (changed.size) store?.setItem(STORE_KEY, JSON.stringify(Object.fromEntries(changed)));
			else store?.removeItem(STORE_KEY);
		} catch {}
	};
	const nameOf = (code: string) => {
		const letter = printed.get(code);
		return letter && letter.trim() && !NAMES[code] ? letter.toUpperCase() : plainName(code);
	};
	const keys = {
		/** Counts up each time a key or a key's name changes: what is drawn from the table is drawn again. */
		get version() {
			return version;
		},
		/** The place on the keyboard that does a thing. */
		code: codeOf,
		/** What is done at a place on the keyboard, if anything. */
		at: (code: string) => KEYS.find((def) => codeOf(def.id) === (code === "NumpadEnter" ? "Enter" : code)),
		/** The key's name as this keyboard prints it. */
		name: (id: string) => nameOf(codeOf(id)),
		nameOf,
		/**
		 * Gives a thing a new key. A key that did something else changes places with it, so nothing is left without
		 * one. False for a key that cannot be given away (Escape, the numbers, the modifiers).
		 */
		set(id: string, code: string) {
			const def = KEYS.find((one) => one.id === id);
			if (!def || !bindable(code)) return false;
			const was = codeOf(id);
			if (was === code) return true;
			const other = keys.at(code);
			for (const [one, to] of [[def, code], ...(other ? [[other, was]] : [])] as [KeyDef, string][]) {
				if (to === one.code) changed.delete(one.id);
				else changed.set(one.id, to);
			}
			save();
			told();
			return true;
		},
		/** Every key back to the table's. */
		reset() {
			if (!changed.size) return;
			changed.clear();
			save();
			told();
		},
		changed: () => changed.size > 0,
		/** A key was pressed: what this keyboard prints at its place is now known. */
		learn(code: string, key: string) {
			if (!code || key.length !== 1 || printed.get(code) === key) return;
			printed.set(code, key);
			if (KEYS.some((def) => codeOf(def.id) === code)) told();
		},
		/** The whole layout at once, where the browser can give it. */
		layout(map: Iterable<[string, string]>) {
			for (const [code, key] of map) if (key.length === 1) printed.set(code, key);
			told();
		},
		/**
		 * A prompt's keys as they are now. The game names keys as the table first had them ("E", "W A S D", "Space
		 * C"): each one that is in the table is named again from it, and anything else (Drag, Shift, 1-9) is left.
		 */
		text(said: string) {
			return said
				.split(" ")
				.map((word) => {
					const def = KEYS.find((one) => plainName(one.code).toLowerCase() === word.toLowerCase());
					return def ? keys.name(def.id) : word;
				})
				.join(" ");
		},
		watch(watch: () => void) {
			watchers.add(watch);
			return () => watchers.delete(watch);
		},
	};
	return keys;
};

export type Keys = ReturnType<typeof createKeys>;

/** Which group of Controls applies now. */
export const whereNow = (game: { above: boolean; building(): boolean; aboard(): boolean; swimming(): boolean } | null): Where => (!game ? "foot" : game.building() ? "build" : game.aboard() ? "helm" : game.swimming() ? "water" : game.above ? "above" : "foot");

/** The lines of one group: the keys that can be changed, then the ones that cannot. */
export const linesFor = (where: Where) => ({
	keys: KEYS.filter((def) => def.says[where] !== undefined).map((def) => ({ id: def.id, does: def.says[where] ?? "" })),
	fixed: FIXED.filter((def) => def.says[where] !== undefined).map((def) => ({ keys: def.keys, does: def.says[where] ?? "" })),
});
