/**
 * The game, as a test sees it: a page, and the handful of things a scenario does over and over. Start a new world
 * through the menus, ask the running game a question (`window.__game()` and its `debug()`), wait for something to
 * be true, read and click what is on the page.
 */
import { sleep, until } from "./chrome.mjs";

export { sleep, until };

/** What a page may say on its console without the run failing. Anything else at error level fails the scenario. */
const QUIET = [
	// Chrome's own notes about the software GPU and reading pixels back for screenshots.
	/GPU stall due to ReadPixels/,
	/Automatic fallback to software WebGL/,
	/GroupMarkerNotSet/,
	// No favicon is served.
	/favicon\.ico/,
];

const js = (value) => JSON.stringify(value);
/**
 * The sea (biomes.ts) a scenario written for a place and a climate means: "Islands" is the sea with land in it of that
 * climate, "Open Ocean" the open one. The climate is the Tropics unless another is named.
 */
/**
 * `n` of a part on the cells off the starter raft from the `from`th on, in rows of ten, for `game.lay`: decks (a "floor"), or
 * what stands on them. The cells begin 14 out from the colonist's, clear of the raft.
 */
export const row = (id, n, from = 0) => Array.from({ length: n }, (_, k) => [14 + ((from + k) % 10), 0, Math.floor((from + k) / 10), id]);
/**
 * A dry room built with the kit `Y` storeys down and `X` cells out from home's cell, three cells by two, as the
 * colonist's "below-build" scenario builds one: decks under and over it, glass along one side, hull round the rest
 * and a lock door at one end. The colonist swims in through the door and stands in it. Returns its middle cell.
 */
export const dryRoom = async (game, X = 26, Y = -4) => {
	const [hx, hz] = (await game.call(`g.testBlocks()`)).home;
	const put = (x, y, z, id, turn = 0) => `g.testBlock(${hx + x}, ${y}, ${hz + z}, ${js(id)}, ${turn}, 0)`;
	const parts = [];
	for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) parts.push(put(X + x, Y, z, "floor"), put(X + x, Y + 1, z, "floor"));
	for (let x = 0; x < 3; x++) parts.push(put(X + x, Y, 1, "glass", 0), put(X + x, Y, 0, "hull", 2));
	for (const z of [0, 1]) parts.push(put(X + 2, Y, z, "hull", 1));
	parts.push(put(X, Y, 0, "hull", 3), put(X, Y, 1, "lock", 3));
	await game.call(`[${parts.join(", ")}]`);
	// A room sealed under the sea starts full of it: pumped dry before anyone goes in.
	await game.call(`g.testDrain(${hx + X + 1}, ${Y}, ${hz})`);
	// Swum in through the lock door, as the colonist would.
	const door = await game.call(`g.testCellAt(${js([hx + X - 1, Y, hz + 1])})`);
	// Turned to face the door at once: the colonist comes aboard looking another way, and a turn eased into would carry
	// the first strokes off past the door.
	await game.call(`[g.testSwimAt(${door.x + 0.07}, ${door.y + 0.1}, ${door.z + 0.0625}), g.camera.face(0, 0.05, true), g.testHead(0, 0.1)]`);
	await game.call(`g.testSwimDir(0, 3)`);
	return [hx + X + 1, Y, hz];
};
/**
 * A walk laid with the kit clear of the starter raft, to its west, for walking further than the raft is wide (7.5 m):
 * `length` cells along +x and `width` across, pontoons at the waterline decked over at the raft's own level, as the
 * starter raft is laid. Returns the middle of its west end from home, in `g.testStand`'s terms.
 */
export const walkway = async (game, { length = 20, width = 5, from = -40 } = {}) => {
	const [hx, hz] = (await game.call(`g.testBlocks()`)).home;
	const z0 = hz - Math.floor(width / 2);
	await game.call(`(() => { for (let x = 0; x < ${length}; x++) for (let z = 0; z < ${width}; z++) { g.testBlock(${hx + from} + x, -2, ${z0} + z, "float"); g.testBlock(${hx + from} + x, -1, ${z0} + z, "floor"); } })()`);
	const home = await game.call(`(g.testStand(0, 0), { x: g.debug().me.x, z: g.debug().me.z })`);
	const end = (await game.call(`g.testCellAt(${js([hx + from, -1, hz])})`)).middle;
	return { x: end.x - home.x, z: end.z - home.z };
};
export const seaFor = (place = "Islands", map = "Tropics") =>
	({ "Open Ocean": { Tropics: "Blue Water", "High Seas": "High Seas", Arctic: "Ice Field" }, Islands: { Tropics: "Coral Isles", "High Seas": "Kelp Coast", Arctic: "Ice Field" } })[place]?.[map] ?? "Coral Isles";

export const openGame = async (browser, base, { slot = "play", query = {}, quiet = [] } = {}) => {
	const page = await browser.newPage();
	// A click on the scene would give the view the mouse, and every click after it would land on the scene: the suite
	// plays with the mouse free unless a scenario asks for it held (`query: { mouse: "held" }`).
	const params = new URLSearchParams({ slot, mouse: "drag", ...query });
	const url = `${base}/?${params}`;

	/** Evaluates `expr` with `g` (the game) and `d` (its `debug()`) in scope, and brings the answer back. */
	const g = async (expr) => {
		const out = await page.eval(`JSON.stringify((() => { const g = window.__game(); if (!g) throw new Error("no game is running"); const d = g.debug(); return (${expr}); })() ?? null)`);
		return JSON.parse(out);
	};
	/** The same without `debug()`, for calls made many times a second. */
	const call = async (expr) => JSON.parse(await page.eval(`JSON.stringify((() => { const g = window.__game(); if (!g) throw new Error("no game is running"); return (${expr}); })() ?? null)`));
	const dom = async (expr) => JSON.parse(await page.eval(`JSON.stringify((() => (${expr}))() ?? null)`));

	let lastText = "";
	const game = {
		page,
		url,
		g,
		call,
		dom,
		/** Waits until `expr` (with `g` and `d` in scope) is truthy; returns what it was. */
		waitFor: (expr, { timeout = 15000, what = expr } = {}) => until(() => g(expr), { timeout, what }),
		/** Waits until a page expression is truthy. */
		waitDom: (expr, { timeout = 10000, what = expr } = {}) => until(() => dom(expr), { timeout, what }),
		/** An element's text, on one line; "" if it is not there. */
		text: (selector) => dom(`(document.querySelector(${js(selector)})?.innerText ?? "").replace(/\\s*\\n+\\s*/g, " | ").trim()`),
		/** An element's words whether or not it is showing, with a space between its parts. */
		words: (selector) => dom(`[...(document.querySelector(${js(selector)})?.childNodes ?? [])].map((node) => node.textContent.trim()).filter(Boolean).join(" ")`),
		/** Waits for an element's text to match, and returns the text: the readouts are redrawn a few times a second. */
		waitText: (selector, pattern, opts = {}) =>
			until(
				async () => {
					const text = await game.text(selector);
					lastText = text;
					// Wrapped, so that matching an empty readout counts as an answer.
					return pattern.test(text) ? [text] : false;
				},
				{ what: `${selector} to read ${pattern}`, ...opts },
			).then(
				([text]) => text,
				(error) => {
					throw new Error(`${error.message}; it reads "${lastText}"`);
				},
			),
		/** The middle of an element, as [x, y] on the page: somewhere for the pointer to go. */
		centre: (selector) => dom(`(() => { const box = document.querySelector(${js(selector)})?.getBoundingClientRect(); return box ? [box.x + box.width / 2, box.y + box.height / 2] : null; })()`),
		exists: (selector) => dom(`!!document.querySelector(${js(selector)})`),
		/** Whether an element is there and can be seen: laid out, not hidden, not transparent. */
		visible: (selector) =>
			dom(
				`(() => { const el = document.querySelector(${js(selector)}); if (!el) return false; const box = el.getBoundingClientRect(); const style = getComputedStyle(el); return box.width > 0 && box.height > 0 && style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity) > 0.05; })()`,
			),
		waitVisible: (selector, opts = {}) => until(() => game.visible(selector), { what: `${selector} to show`, ...opts }),
		waitHidden: (selector, opts = {}) => until(async () => !(await game.visible(selector)), { what: `${selector} to go`, ...opts }),
		/**
		 * Clicks an element the way a player does: the pointer goes to its middle and presses. Fails if it is not
		 * there, cannot be seen, or something else is on top of it. `{ dom: true }` calls its click handler directly,
		 * for controls that are scrolled out of a list.
		 */
		async click(selector, { dom: direct = false, timeout = 8000 } = {}) {
			const at = await until(
				() =>
					dom(`(() => {
						const el = document.querySelector(${js(selector)});
						if (!el) return null;
						if (${direct}) { el.click(); return { direct: true }; }
						el.scrollIntoView({ block: "nearest", inline: "nearest" });
						const box = el.getBoundingClientRect();
						if (box.width === 0 || box.height === 0) return null;
						const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
						const top = document.elementFromPoint(x, y);
						if (!top || !(el === top || el.contains(top) || top.contains(el))) return null;
						if (el.disabled) return null;
						return { x, y };
					})()`),
				{ timeout, what: `${selector} to be there, in view and uncovered` },
			);
			if (!at.direct) await page.click(at.x, at.y);
		},
		/** Picks an option, by its label, in one of the start screen's rows (`[data-seas]`, `[data-modes]`…). */
		async choose(group, label) {
			const done = await dom(
				`(() => { const row = document.querySelector('[data-${group}]'); const b = [...(row?.querySelectorAll("button") ?? [])].find((b) => b.firstChild?.textContent?.trim().toLowerCase() === ${js(label)}.toLowerCase() || b.textContent.trim().toLowerCase() === ${js(label)}.toLowerCase()); if (!b) return [...(row?.querySelectorAll("button") ?? [])].map((b) => b.textContent.trim()); b.click(); return true; })()`,
			);
			if (done !== true) throw new Error(`No "${label}" among [data-${group}]: there is ${js(done)}`);
		},
		/** Loads the page fresh and waits for the start screen. */
		async load() {
			await page.goto(url);
			await game.waitDom(`document.body.dataset.screen === "menu"`, { timeout: 30000, what: "the start screen" });
		},
		/** Reloads the page, as a player closing and reopening the tab; the game saves on the way out. */
		async reload() {
			await page.reload();
			await game.waitDom(`document.body.dataset.screen === "menu"`, { timeout: 30000, what: "the start screen after a reload" });
		},
		/**
		 * A new world through the menus, as a player makes one: New World → your look → the world (sea, difficulty) →
		 * Start → a site on the survey → Establish. `mode` is "Easy", "Medium", "Hard" or "Creative" (Creative is the
		 * switch beside the three). The sea is `sea` if one is named; else, as the scenarios were first written, the one
		 * for a `place` ("Islands", the default, or "Open Ocean") and a climate `map` ("Tropics", "High Seas", "Arctic"):
		 * the Coral Isles unless one is asked for. `look` is a look's number, from 1. `seed` is typed as the seed the seas
		 * are laid out on, and `one` makes the world all of the sea chosen (on a phone both are behind More).
		 */
		async begin({ mode = "Medium", map, place = "Islands", sea, site = 0, name, look, seed, one = false } = {}) {
			const wanted = sea ?? seaFor(place, map);
			await game.click("[data-new]");
			await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "look"`, { what: "the step that asks for a look" });
			if (look) await game.click(`[data-looks] button:nth-of-type(${look})`);
			if (name) await dom(`(() => { const input = document.querySelector("[data-name]"); input.value = ${js(name)}; input.dispatchEvent(new Event("input")); })()`);
			// On a phone the look and the world are one screen: there is no Next.
			if (await game.visible("[data-next]")) {
				await game.click("[data-next]");
				await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "world"`, { what: "the step that asks for the world" });
			}
			await game.choose("seas", wanted);
			const creative = mode === "Creative";
			if ((await dom(`document.querySelector("[data-creative]").getAttribute("aria-pressed") === "true"`)) !== creative) await game.click("[data-creative]");
			if (!creative) await game.choose("modes", mode);
			if ((seed !== undefined || one) && !(await game.visible("[data-seed]"))) await game.click("[data-world-more]");
			if (seed !== undefined) await dom(`(() => { const input = document.querySelector("[data-seed]"); input.value = ${js(seed)}; input.dispatchEvent(new Event("input")); })()`);
			if ((await dom(`document.querySelector("[data-one]").getAttribute("aria-pressed") === "true"`)) !== one) await game.click("[data-one]");
			await game.click("[data-start]");
			await game.waitDom(`document.body.dataset.screen === "survey"`, { timeout: 20000, what: "the survey" });
			await game.click(`[data-site="${site}"]`, { dom: true });
			await game.click("[data-establish]");
			await game.started();
		},
		/** Continues the saved world from the start screen. */
		async resume() {
			// On a phone Play goes on with the saved world.
			await until(async () => (await game.visible("[data-continue]")) || ((await game.visible("[data-play]")) && !(await game.dom(`document.querySelector("[data-continue]").hidden`))), { what: "Continue to be offered" });
			await game.click((await game.visible("[data-continue]")) ? "[data-continue]" : "[data-play]");
			await game.started();
		},
		/** Waits for a game to be running and drawing, and puts the tour away if it came up. */
		async started() {
			await game.waitDom(`document.body.dataset.screen === "play" && !!window.__game?.()`, { timeout: 20000, what: "the game to start" });
			await dom(`document.querySelector("[data-tour-skip]")?.click()`);
			const t0 = await call("g.debug().time");
			await until(async () => (await call("g.debug().time")) > t0, { what: "the game's clock to run" });
		},
		/** The card that is up, if one is: a fragment found, or a favour asked. */
		card: () => g(`d.story.telling ?? null`),
		/**
		 * Waits for a card to come up, answers it with choice `n`,
		 * and returns its id. With `{ click: true }` the answer is a click on the card's own button.
		 */
		async answer(n = 0, { timeout = 15000, click = false } = {}) {
			const id = await until(() => game.card(), { timeout, what: "a card to come up" });
			if (click) await game.click(`[data-incident] button:nth-of-type(${n + 1})`, { dom: true });
			else await call(`g.testAnswer(${n})`);
			await until(async () => (await game.card()) !== id, { what: `the ${id} card to be put away` });
			return id;
		},
		/** Runs `n` shifts now. */
		async shifts(n = 1) {
			for (let k = 0; k < n; k++) await call("g.testShift()");
		},
		/**
		 * Lays parts of the kit as the colonist would, each `[dx, y, dz, id]` from the cell the colonist stands in on
		 * the quay (`row` makes them). Returns how many went down.
		 */
		async lay(parts) {
			await call(`[g.testStand(0, 0), g.testRun(0.3)]`);
			const at = (await call(`g.testBlocks()`)).at;
			return call(`(() => { let n = 0; for (const [x, y, z, id] of ${js(parts)}) if (g.testBlock(${at[0]} + x, y, ${at[2]} + z, id)) n++; return n; })()`);
		},
		/**
		 * Taps a deck (or any point of the canvas): with the pointer when the canvas is what is under it there, and
		 * straight into the game when a panel is in the way, as a player would have to move the view to do.
		 */
		async tap(x, y) {
			const clear = await dom(`document.elementFromPoint(${x}, ${y})?.tagName === "CANVAS"`);
			if (clear) await page.click(x, y);
			else await call(`g.tap(${x}, ${y}, g.debug().camera.below)`);
		},
		/** Holds a key down for a while. */
		async hold(name, ms) {
			await page.keyDown(name);
			await sleep(ms);
			await page.keyUp(name);
		},
		/** Errors the page has raised that are not on the quiet list. */
		problems: () => page.errors.filter((line) => ![...QUIET, ...quiet].some((pattern) => pattern.test(line))),
		close: () => page.close(),
	};
	return game;
};
