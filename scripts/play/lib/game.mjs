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
		 * A new world through the menus, as a player makes one: New → who you are → (for a Mayor: the world, the
		 * government) → difficulty → Start → a site on the survey → Establish. `play` is "Mayor" or "Colonist". A Mayor's
		 * world is on open water unless a `sea` (or, as the scenarios were first written, a `place` of "Islands") is asked
		 * for: the start screen's own choice is the Coral Isles, and the scenarios that say nothing of land were written
		 * for none. `map` is the climate the scenario wants ("Tropics", "High Seas", "Arctic"): the sea is the open one of
		 * that climate, or with "Islands" the one with land in it.
		 */
		async begin({ play = "Mayor", mode = "Medium", map, place, sea, government, weather, site = 0, name } = {}) {
			const seaFor = { "Open Ocean": { Tropics: "Blue Water", "High Seas": "High Seas", Arctic: "Ice Field" }, Islands: { Tropics: "Coral Isles", "High Seas": "Kelp Coast", Arctic: "Ice Field" } };
			const wanted = sea ?? seaFor[place ?? "Open Ocean"]?.[map ?? "Tropics"] ?? "Blue Water";
			await game.click("[data-new]");
			await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "who"`, { what: "the who-you-are step" });
			await game.choose("plays", play);
			if (name) await dom(`(() => { const input = document.querySelector("[data-name]"); input.value = ${js(name)}; input.dispatchEvent(new Event("input")); })()`);
			const steps = play === "Mayor" ? ["world", "rule", "mode"] : ["mode"];
			for (const step of steps) {
				await game.click("[data-next]");
				await game.waitDom(`document.querySelector("[data-menu]").dataset.step === ${js(step)}`, { what: `the ${step} step` });
				if (step === "world") {
					await game.choose("seas", wanted);
					if (weather) await game.choose("weathers", weather);
				}
				if (step === "rule" && government) await game.choose("rules", government);
				if (step === "mode") await game.choose("modes", mode);
			}
			await game.click("[data-start]");
			await game.waitDom(`document.body.dataset.screen === "survey"`, { what: "the survey" });
			await game.click(`[data-site="${site}"]`, { dom: true });
			await game.click("[data-establish]");
			await game.started();
		},
		/** Continues the saved world from the start screen. */
		async resume() {
			await game.waitVisible("[data-continue]", { what: "Continue to be offered" });
			await game.click("[data-continue]");
			await game.started();
		},
		/**
		 * Waits for a game to be running and drawing, and puts the tour away if it came up. A new Mayor's view opens close
		 * on the quay and eases out over some seconds: it is put where it comes to rest at once, so that a place worked
		 * out on the canvas is still there when it is clicked. `{ opening: true }` leaves the view to open as it does.
		 */
		async started({ opening = false } = {}) {
			await game.waitDom(`document.body.dataset.screen === "play" && !!window.__game?.()`, { timeout: 20000, what: "the game to start" });
			await dom(`document.querySelector("[data-tour-skip]")?.click()`);
			const t0 = await call("g.debug().time");
			await until(async () => (await call("g.debug().time")) > t0, { what: "the game's clock to run" });
			if (!opening && !(await call(`g.colonist`))) {
				const near = await call(`g.debug().camera.y`);
				await call(`g.camera.zoomTo(1, true)`);
				// A frame drawn from there, so that what is asked of the canvas next is asked of this view.
				await until(async () => Math.abs((await call(`g.debug().camera.y`)) - near) > 0.3, { timeout: 3000, what: "the view to be drawn from where it rests" }).catch(() => {});
			}
		},
		/** The card that is up, if one is: a story beat's or a visitor's id. */
		card: () => g(`d.story.telling ?? d.story.asking ?? d.saga?.telling ?? null`),
		/**
		 * Waits for a card to come up (a new town's first comes a second or two in), answers it with choice `n`,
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
		 * Orders `n` platforms of a kind and waits for the tugs to moor them all. Returns the decks that are now
		 * moored and bare. Use with `?fast=10`: a tug crossing the water at its own pace takes most of a minute.
		 */
		async order(n = 1, kind = "flotation", { timeout = 60000 } = {}) {
			// The town has only so many open berths at a time: order what there is room for, wait, and go again.
			for (let left = n; left > 0;) {
				const before = await g("d.areas.length");
				let placed = 0;
				while (placed < left && (await call(`g.testOrder(${js(kind)})`)) >= 0) placed++;
				if (!placed) throw new Error(`No open berth for a ${kind}: ${left} of ${n} still to order`);
				await game.waitFor(`d.areas.length >= ${before + placed} && d.orders.length === 0`, { timeout, what: `${placed} ${kind} to be moored` });
				left -= placed;
			}
			return g(`d.areas.filter((a) => a.use === "bare").map((a) => a.i)`);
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
		async tapDeck(i) {
			const at = await call(`g.testScreen(${i})`);
			await game.tap(at.x, at.y);
		},
		/** Where a moored deck is on the screen. */
		deckAt: (i) => call(`g.testScreen(${i})`),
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
