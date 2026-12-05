/**
 * What keeps a game from being lost: a frame that throws does not stop the picture, what went wrong is kept for a
 * report, and a save is not silently lost to a full store, a bad write or a second tab.
 */
import { equal, falsy, includes, matches, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const SAVE = (slot) => `free-at-sea:save:12${slot}`;
const started = (game) => game.waitDom(`document.body.dataset.screen === "play" && !!window.__game?.()`, { timeout: 20000, what: "the game to start" });

export default [
	{
		name: "crash",
		about: "Frames that throw do not stop the game: the picture goes on when they stop, the player is told once, the error is kept with the build, and Settings has the build and a report to copy",
		async run(ctx) {
			const game = await ctx.open({ quiet: [/a frame failed/, /test crash/] });
			await game.begin({ play: "Mayor", mode: "Creative" });
			// Forty frames in a row throw from inside the game's own tick.
			await game.dom(`(() => { const g = window.__game(); const tick = g.tick; let n = 0; g.tick = function (...args) { if (n++ < 40) throw new Error("test crash"); return tick.apply(this, args); }; })()`);
			await game.waitText("[data-news]", /hit an error/i, { timeout: 8000 });
			const t0 = await game.call(`g.debug().time`);
			await game.waitFor(`d.time > ${t0} + 0.5`, { what: "the game to run on after the frames that threw" });
			const kept = await game.dom(`JSON.parse(sessionStorage.getItem("free-at-sea:errors:1") ?? "[]")`);
			equal(kept.length, 1, "one entry for the run of errors, not one a frame");
			includes(kept[0].message, "test crash", "what went wrong");
			truthy(kept[0].time && kept[0].stack && kept[0].build, "with when, where and which build");
			const report = JSON.parse(await game.dom(`window.__report()`));
			matches(report.build, /^\S+ \S+ \d{4}-\d\d-\d\d$/, "the build: version, commit, day");
			truthy(report.userAgent.includes("Chrome"), "the browser");
			includes(report.mode, "mayor", "how it is being played");
			equal(report.errors.length, 1, "the errors");
			equal([report.game.play, typeof report.game.clock, Array.isArray(report.game.areas)], ["mayor", "number", true], "and the game's account of itself");
			more(60000, JSON.stringify(report).length, "short enough to paste");
			ctx.note(`the report is ${JSON.stringify(report).length} characters`);
			// A promise nobody caught is kept too.
			await game.dom(`void Promise.reject(new Error("test crash, uncaught"))`);
			await game.waitDom(`JSON.parse(sessionStorage.getItem("free-at-sea:errors:1")).length === 2`, { what: "the rejection to be kept" });
			await game.dom(`window.__sheet("pause")`);
			const settings = await game.text("[data-settings]");
			includes(settings, `Build ${report.build}`, "Settings names the build");
			for (const word of ["Copy report", "Export save", "Import save"]) includes(settings, word, "Settings offers it");
			falsy(/[!]/.test(settings), "no exclamation marks");
		},
	},
	{
		name: "save-broken",
		about: "A save that cannot be read is put by as it was found, the copy from before the last visit is offered in its place, and a new game does not erase it",
		async run(ctx) {
			const game = await ctx.open();
			const slot = new URL(game.url).searchParams.get("slot");
			await game.begin({ play: "Mayor", mode: "Creative" });
			await game.call(`[g.testCredits(1111), g.save()]`);
			// A second visit: its first save puts the first visit's by.
			await game.reload();
			await game.resume();
			await game.call(`[g.testCredits(2222), g.save()]`);
			equal(await game.dom(`JSON.parse(localStorage.getItem("free-at-sea:bak:12${slot}")).shared.credits`), 1111, "the save from before this visit is put by");
			// The save is cut short, as by a write that did not finish.
			const cut = await game.dom(`(() => { const cut = localStorage.getItem(${JSON.stringify(SAVE(slot))}).slice(0, 200); window.__game().dispose(); localStorage.setItem(${JSON.stringify(SAVE(slot))}, cut); return cut; })()`);
			await game.page.preload(`addEventListener("pagehide", (event) => event.stopImmediatePropagation(), true);`);
			await game.reload();
			equal(await game.dom(`localStorage.getItem("free-at-sea:broken:12${slot}")`), cut, "the broken save is kept as it was found");
			includes(await game.text("[data-saved]"), "could not be read", "the start screen says so");
			await game.resume();
			equal(await game.g(`d.credits`), 1111, "Continue opens the copy from before");
			await game.call(`g.save()`);
			equal(await game.dom(`JSON.parse(localStorage.getItem(${JSON.stringify(SAVE(slot))})).shared.credits`), 1111, "and it is saved as the world again");
			equal(await game.dom(`localStorage.getItem("free-at-sea:broken:12${slot}")`), cut, "with the broken one still put by");
		},
	},
	{
		name: "two-tabs",
		about: "A world that another tab has open is played without saving, and says so: the two cannot overwrite each other",
		async run(ctx) {
			const game = await ctx.open();
			const slot = new URL(game.url).searchParams.get("slot");
			// The other tab, as this page sees it: the world's lock is already held.
			await game.page.preload(`navigator.locks.request(${JSON.stringify(SAVE(slot))}, () => new Promise(() => {}));`);
			await game.reload();
			await game.waitText("[data-saved]", /another tab/i);
			await game.begin({ play: "Mayor", mode: "Creative" });
			await game.call(`g.save()`);
			truthy(await game.g(`d.unsaved`), "the game knows it did not save");
			matches(await game.text("[data-news]"), /another tab/i, "and has said why");
			equal(await game.dom(`localStorage.getItem(${JSON.stringify(SAVE(slot))})`), null, "nothing is written");
		},
	},
	{
		name: "save-file",
		about: "The save is written when the tab is hidden; exported, changed and imported, it is the world that Continue opens, with the one it replaced put by",
		async run(ctx) {
			const game = await ctx.open();
			const slot = new URL(game.url).searchParams.get("slot");
			await game.begin({ play: "Mayor", mode: "Creative" });
			await game.call(`g.testCredits(3333)`);
			await game.dom(`(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); })()`);
			equal(await game.dom(`JSON.parse(localStorage.getItem(${JSON.stringify(SAVE(slot))})).shared.credits`), 3333, "hiding the tab saves");
			const file = JSON.parse(await game.dom(`window.__saves.export()`));
			equal(file.shared.credits, 3333, "the export is the save");
			falsy(await game.dom(`window.__saves.import("{ not a save")`), "a file that is not a save is refused");
			truthy(await game.g(`d.time >= 0`), "and the game in play carries on");
			file.shared.credits = 4444;
			await game.dom(`void setTimeout(() => window.__saves.import(${JSON.stringify(JSON.stringify(file))}), 0)`);
			await sleep(300);
			await game.waitDom(`document.body.dataset.screen === "menu"`, { timeout: 30000, what: "the start screen after the import" });
			await game.resume();
			equal(await game.g(`d.credits`), 4444, "Continue opens what was imported");
		},
	},
];
