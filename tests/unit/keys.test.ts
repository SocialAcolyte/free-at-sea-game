import { describe, expect, it } from "vitest";
import { bindable, createKeys, FIXED, KEYS, linesFor, plainName, whereNow, WHERES } from "@/ui/keys";
import { memoryStorage } from "./helpers";

describe("the table of keys", () => {
	it("gives every act one key and every key one act", () => {
		const ids = KEYS.map((def) => def.id);
		const codes = KEYS.map((def) => def.code);
		expect(new Set(ids).size).toBe(ids.length);
		expect(new Set(codes).size).toBe(codes.length);
		for (const def of KEYS) expect(bindable(def.code), `${def.id} on ${def.code}`).toBe(true);
	});

	it("lists every key in Controls, under a group that exists, with a label", () => {
		const groups = new Set(WHERES.map((where) => where.id));
		for (const def of [...KEYS, ...FIXED]) {
			const under = Object.entries(def.says);
			expect(under.length, "id" in def ? def.id : def.keys).toBeGreaterThan(0);
			for (const [where, label] of under) {
				expect(groups.has(where as never)).toBe(true);
				expect(label).toMatch(/\S/);
				expect(label, "labels, not exclamations").not.toMatch(/!/);
			}
		}
		for (const { id } of WHERES) expect(linesFor(id).keys.length + linesFor(id).fixed.length, id).toBeGreaterThan(3);
	});

	it("keeps the walking keys where they are on the keyboard, whatever is printed on them", () => {
		const keys = createKeys(memoryStorage());
		expect(["KeyW", "KeyA", "KeyS", "KeyD"].map((code) => keys.at(code)?.hold)).toEqual(["w", "a", "s", "d"]);
		expect(keys.text("W A S D")).toBe("W A S D");
		// An AZERTY board prints Z Q S D on those four places.
		keys.layout([
			["KeyW", "z"],
			["KeyA", "q"],
			["KeyS", "s"],
			["KeyD", "d"],
			["KeyQ", "a"],
			["KeyZ", "w"],
		]);
		expect(["KeyW", "KeyA", "KeyS", "KeyD"].map((code) => keys.at(code)?.hold)).toEqual(["w", "a", "s", "d"]);
		expect(keys.text("W A S D")).toBe("Z Q S D");
		expect(keys.name("tool")).toBe("A");
		expect(keys.name("sleep")).toBe("W");
	});

	it("takes the number pad's Enter for Enter", () => {
		const keys = createKeys(memoryStorage());
		expect(keys.at("NumpadEnter")?.id).toBe("chest");
	});

	it("learns what a key prints when it is pressed", () => {
		const keys = createKeys(memoryStorage());
		const before = keys.version;
		keys.learn("KeyW", "z");
		expect(keys.name("ahead")).toBe("Z");
		expect(keys.version).toBeGreaterThan(before);
		// A key with a name of its own keeps it.
		keys.learn("Space", " ");
		expect(keys.name("up")).toBe("Space");
	});
});

describe("changing a key", () => {
	it("moves the act, renames the prompt and is remembered", () => {
		const store = memoryStorage();
		const keys = createKeys(store);
		expect(keys.at("KeyF")?.id).toBe("fish");
		expect(keys.set("fish", "IntlBackslash")).toBe(true);
		expect(keys.at("IntlBackslash")?.id).toBe("fish");
		expect(keys.at("KeyF")).toBeUndefined();
		expect(keys.text("F")).toBe("<");
		expect(keys.changed()).toBe(true);
		const again = createKeys(store);
		expect(again.code("fish")).toBe("IntlBackslash");
		expect(again.text("F")).toBe("<");
	});

	it("holds the telescope up on whatever key it is given, and names that key in its prompt", () => {
		const store = memoryStorage();
		const keys = createKeys(store);
		expect(keys.at("Backquote")?.hold).toBe("telescope");
		expect(keys.at("Equal")?.id).toBe("telescopeMore");
		expect(keys.at("Minus")?.id).toBe("telescopeLess");
		expect(keys.text("`")).toBe("`");
		expect(keys.text("- =")).toBe("- =");
		// Moved to X, the key that worked the crane changes places with it.
		expect(keys.set("telescope", "KeyX")).toBe(true);
		expect(keys.at("KeyX")?.hold).toBe("telescope");
		expect(keys.at("Backquote")?.id).toBe("arm");
		expect(keys.text("`")).toBe("X");
		expect(createKeys(store).at("KeyX")?.id).toBe("telescope");
	});

	it("keeps a key that was saved for the magnifying glass, as the telescope's", () => {
		const store = memoryStorage();
		store.setItem("free-at-sea:keys:1", JSON.stringify({ glass: "KeyX", arm: "Backquote", glassMore: "KeyU", journal: "Equal" }));
		const keys = createKeys(store);
		expect(keys.code("telescope")).toBe("KeyX");
		expect(keys.at("KeyX")?.hold).toBe("telescope");
		expect(keys.code("telescopeMore")).toBe("KeyU");
		expect(keys.code("journal")).toBe("Equal");
		expect(keys.code("arm")).toBe("Backquote");
		// Saved again, it is saved under the telescope's name.
		keys.set("fish", "KeyG");
		const saved = JSON.parse(store.getItem("free-at-sea:keys:1") ?? "{}") as Record<string, string>;
		expect(saved.telescope).toBe("KeyX");
		expect(saved).not.toHaveProperty("glass");
	});

	it("changes places with whatever had the key, so nothing is left without one", () => {
		const keys = createKeys(memoryStorage());
		keys.set("fish", "KeyG");
		expect(keys.at("KeyG")?.id).toBe("fish");
		expect(keys.at("KeyF")?.id).toBe("feed");
		expect(keys.text("F")).toBe("G");
		expect(keys.text("G")).toBe("F");
		const codes = KEYS.map((def) => keys.code(def.id));
		expect(new Set(codes).size).toBe(codes.length);
		// And back again leaves nothing changed.
		keys.set("fish", "KeyF");
		expect(keys.changed()).toBe(false);
	});

	it("refuses the keys that are not to give away", () => {
		const keys = createKeys(memoryStorage());
		for (const code of ["Escape", "Digit1", "ShiftLeft", "MetaLeft", "ArrowUp", "F1", ""]) {
			expect(keys.set("fish", code), code).toBe(false);
			expect(keys.code("fish")).toBe("KeyF");
		}
		expect(keys.set("no such act", "KeyF")).toBe(false);
	});

	it("names only the keys that are in the table", () => {
		const keys = createKeys(memoryStorage());
		keys.set("ahead", "KeyI");
		expect(keys.text("W A S D")).toBe("I A S D");
		expect(keys.text("Space C")).toBe("Space C");
		for (const said of ["Drag", "Shift click", "1-9", "0", "Scroll", "Cmd Z", "Drag · Scroll"]) expect(keys.text(said)).toBe(said);
		expect(keys.text("[ ] ;")).toBe("[ ] ;");
	});

	it("goes back to the table on Reset, and tells whoever is drawing from it", () => {
		const store = memoryStorage();
		const keys = createKeys(store);
		let told = 0;
		keys.watch(() => told++);
		keys.set("fish", "KeyG");
		keys.set("ahead", "KeyI");
		expect(told).toBe(2);
		keys.reset();
		expect(told).toBe(3);
		expect(keys.changed()).toBe(false);
		expect(KEYS.every((def) => keys.code(def.id) === def.code)).toBe(true);
		expect(createKeys(store).changed()).toBe(false);
	});

	it("drops a saved key that is no longer one to give, or that two acts were saved on", () => {
		const store = memoryStorage();
		store.setItem("free-at-sea:keys:1", JSON.stringify({ fish: "Escape", feed: "KeyX", hold: "KeyX", gone: "KeyQ" }));
		const keys = createKeys(store);
		expect(keys.code("fish")).toBe("KeyF");
		const codes = KEYS.map((def) => keys.code(def.id));
		expect(new Set(codes).size).toBe(codes.length);
		store.setItem("free-at-sea:keys:1", "not json");
		expect(createKeys(store).changed()).toBe(false);
	});
});

describe("which keys Controls opens on", () => {
	const game = (over: Partial<{ above: boolean; building: boolean; aboard: boolean; swimming: boolean }>) => ({
		above: over.above ?? false,
		building: () => over.building ?? false,
		aboard: () => over.aboard ?? false,
		swimming: () => over.swimming ?? false,
	});
	it("is where the player is", () => {
		expect(whereNow(null)).toBe("foot");
		expect(whereNow(game({}))).toBe("foot");
		expect(whereNow(game({ above: true }))).toBe("above");
		expect(whereNow(game({ swimming: true }))).toBe("water");
		expect(whereNow(game({ aboard: true }))).toBe("helm");
		expect(whereNow(game({ building: true, aboard: true }))).toBe("build");
	});

	it("is the view from above only when the player is not building, aboard or in the water", () => {
		expect(whereNow(game({ above: true, building: true }))).toBe("build");
		expect(whereNow(game({ above: true, aboard: true }))).toBe("helm");
		expect(whereNow(game({ above: true, swimming: true }))).toBe("water");
	});

	it("has no line from above for the walking keys or Home: the player is always on foot", () => {
		for (const id of ["ahead", "back", "left", "right"]) expect(KEYS.find((def) => def.id === id)?.says, id).not.toHaveProperty("above");
		expect(FIXED.some((def) => def.keys === "Home")).toBe(false);
		expect(linesFor("above").keys.map((def) => def.id)).not.toEqual(expect.arrayContaining(["ahead"]));
	});

	it("names a place on the keyboard as a QWERTY board prints it", () => {
		expect(plainName("KeyF")).toBe("F");
		expect(plainName("Space")).toBe("Space");
		expect(plainName("BracketLeft")).toBe("[");
		expect(plainName("Digit4")).toBe("4");
	});
});
