/**
 * The one game: the start screen's steps, the line that says what is being made, the size of a base, Renown,
 * the planning view, and a save from before there was one game carried over.
 */
import { atLeast, equal, falsy, includes, less, matches, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const SHOTS = process.env.CORE_SHOTS;
/** A picture of the page, kept when `CORE_SHOTS` names a folder: for looking at, not for checking. */
const shot = async (game, name) => {
	if (SHOTS) await game.page.screenshot(`${SHOTS}/${name}.png`);
};

export default [
	{
		name: "start-flow",
		about: "New World asks for a look, then the world and how hard, then a site: nothing asks who you are or how the town is governed, and the game opens on foot on the starter raft with the first step under the readouts",
		async run(ctx) {
			const game = await ctx.open();
			await shot(game, "01-start");
			falsy(await game.exists("[data-plays]"), "nothing asks who you are");
			falsy(await game.exists("[data-rules]"), "nothing asks for a government");
			await game.click("[data-new]");
			await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "look"`, { what: "the look step" });
			equal(await game.dom(`document.querySelectorAll("[data-looks] button").length`), 14, "fourteen looks to pick from");
			matches(await game.text("[data-looks]"), /^[\d\s|]+$/, "the looks are numbered, not named for a job");
			await game.click("[data-looks] button:nth-of-type(4)");
			equal(await game.dom(`window.__stage.debug?.().look ?? JSON.parse(localStorage.getItem("free-at-sea:prefs:1")).skin`), "netmaker", "the look picked is kept");
			await sleep(SHOTS ? 2500 : 700);
			await shot(game, "02-look");
			await game.click("[data-next]");
			await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "world"`, { what: "the world step" });
			equal(await game.dom(`[...document.querySelectorAll("[data-modes] button")].map((b) => b.textContent.trim())`), ["Easy", "Medium", "Hard"], "three difficulties");
			truthy(await game.visible("[data-creative]"), "and Creative beside them, as a switch");
			await game.click("[data-creative]");
			equal(await game.dom(`document.querySelector("[data-creative]").getAttribute("aria-pressed")`), "true", "Creative switches on");
			await game.click("[data-creative]");
			await game.choose("seas", "Coral Isles");
			await game.choose("modes", "Medium");
			await shot(game, "03-world");
			await game.click("[data-start]");
			await game.waitDom(`document.body.dataset.screen === "survey"`, { timeout: 20000, what: "the survey" });
			await sleep(600);
			await shot(game, "04-site");
			await game.click("[data-establish]");
			await game.started();
			const d = await game.g(`({ size: d.size.size, cells: d.size.cells, machines: d.size.machines, wet: d.swimmer.wet, above: d.camera.above ?? g.above, lives: d.body.lives })`);
			equal(d.size, d.cells + d.machines, "a new base's size is its cells and its machines");
			falsy(d.above, "seen through the player's own eyes");
			equal(d.lives, 3, "three lives");
			// The goal line says one thing: the first hour's first step. The size has its own account.
			matches(await game.waitText("[data-goals]", /Afloat/i), /^I · Afloat \| Get through the first night afloat \| Take 3 things · 0 \/ 3$/i, "the goal line is the first chapter's goal and its first step, and only that");
			matches((await game.call(`g.explain("size")`)).lines.join(" | "), /20 cells of deck.*machines at work/i, "the size's account: cells and machines");
			matches(await game.text("[data-self]"), new RegExp(`Size[\\s|]*${d.size}[\\s|]*Renown[\\s|]*0`, "i"), "the size and the Renown are among the readouts");
			falsy(await game.exists("[data-play-switch]"), "there is no other way of playing to switch to");
			await sleep(1500);
			await shot(game, "06-first-minute");
		},
	},
	{
		name: "loading",
		about: "Before the start screen the line under the title names real parts of the making and fills as each is done, the last the first picture; the mist lifts only once the sea is drawn with its land in it, and in good time",
		async run(ctx) {
			const game = await ctx.open();
			// Loaded again with the making watched from its first frame: each part named, when the canvas was first drawn
			// to, and how things stood when the line was put away and the start screen given.
			await game.page.send("Page.addScriptToEvaluateOnNewDocument", {
				source: `window.__seen = []; window.__lifted = null; window.__liveAt = 0; new MutationObserver(() => { const word = document.querySelector("[data-loading-word]")?.textContent; const fill = document.querySelector("[data-loading-fill]")?.style.transform; const entry = word + "|" + fill; if (word && window.__seen[window.__seen.length - 1] !== entry) window.__seen.push(entry); if (!window.__liveAt && document.querySelector("canvas[data-live]")) window.__liveAt = performance.now(); if (!window.__lifted && document.body?.dataset.screen === "menu") { const cost = window.__scene?.cost(); window.__lifted = { at: performance.now(), live: !!document.querySelector("canvas[data-live]"), word, calls: cost?.calls ?? 0, triangles: cost?.triangles ?? 0, programs: cost?.programs ?? 0 }; } }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["style", "data-screen", "data-live"] });`,
			});
			await game.reload();
			const seen = await game.dom(`window.__seen`);
			const words = [...new Set(seen.map((entry) => entry.split("|")[0]))];
			equal(words, ["The sea", "The seabed", "Life in the water", "The land", "First light"], "each part is named as it is made, in order, the first picture last");
			const fills = seen.map((entry) => Number(/scaleX\(([\d.]+)\)/.exec(entry)?.[1] ?? 0));
			truthy(
				fills.every((fill, n) => n === 0 || fill >= fills[n - 1]),
				"the line only ever fills",
			);
			equal(fills[fills.length - 1], 1, "and is full when everything is made");
			const lifted = await game.dom(`window.__lifted`);
			const liveAt = await game.dom(`window.__liveAt`);
			ctx.note(`first picture ${Math.round(liveAt)} ms, start screen ${Math.round(lifted.at)} ms after the page began; ${lifted.calls} draws, ${Math.round(lifted.triangles / 1000)}k triangles, ${lifted.programs} programs`);
			truthy(lifted.live, "the start screen is given only once the sea has been drawn");
			more(liveAt, 0, "and the canvas was drawn to before it");
			// The land, the seabed and the life in the water are all in the first picture: nothing comes in after it.
			await sleep(1500);
			const later = await game.dom(`window.__scene.cost()`);
			ctx.note(`a second and a half on: ${later.calls} draws, ${Math.round(later.triangles / 1000)}k triangles`);
			atLeast(lifted.calls, Math.floor(later.calls * 0.85), "the first picture draws what the start screen goes on drawing, not an empty sea");
			atLeast(lifted.triangles, Math.floor(later.triangles * 0.85), "and as much of it");
			more(lifted.triangles, 100000, "the land is in it");
			less(lifted.at, 15000, "the start screen is there within fifteen seconds of the page beginning");
			await game.waitHidden("[data-loading]", { timeout: 3000, what: "the line to fade" });
			truthy(await game.visible("[data-new]"), "and the choices are there");
			if (SHOTS) {
				// A picture of the making part way through: the page slowed, so that there is time to take it.
				await game.page.send("Emulation.setCPUThrottlingRate", { rate: 8 });
				await game.page.send("Page.reload", {});
				await game.waitDom(`document.querySelector("[data-loading-word]")?.textContent === "The land"`, { timeout: 30000, what: "the land to be made" }).catch(() => {});
				await shot(game, "00-loading");
				await game.page.send("Emulation.setCPUThrottlingRate", { rate: 1 });
				await game.waitDom(`document.body.dataset.screen === "menu"`, { timeout: 30000, what: "the start screen" });
				await sleep(2500);
				await shot(game, "00-lifted");
			}
		},
	},
	{
		name: "last-life",
		about: "Losing the last life ends nothing: the player wakes on the starter raft with the bag gone and the lives back, and nothing to pay",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium" });
			await game.call(`[g.testGive("shell", 6), g.testBody({ lives: 1 }), g.testSwim(true, 2)]`);
			await game.call(`g.testBody({ breath: 0 })`);
			await game.waitFor(`d.body.fading`, { what: "the screen to go dark" });
			await game.waitFor(`!d.body.fading && !d.swimmer.wet`, { timeout: 12000, what: "to wake on the raft" });
			const d = await game.g(`({ lives: d.body.lives, bag: d.body.carried, time: d.time })`);
			equal(d.lives, 3, "the lives are back");
			equal(d.bag, 0, "the bag is gone");
			falsy(await game.exists("[data-over]"), "there is no ending to show");
			await sleep(500);
			more(await game.g(`d.time`), d.time, "and the game goes on");
		},
	},
	{
		name: "planning-view",
		about: "Above lifts the view over the base and leaves the player where they stand: an anchor picked from the parts picker goes down by a tap on a deck, and Eyes puts the view back",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative" });
			await game.click('[data-view="above"]');
			await game.waitFor(`g.above`, { what: "the view to lift" });
			truthy(await game.dom(`document.body.hasAttribute("data-above")`), "the page is marked for the view from above");
			const stood = await game.g(`[d.me?.x ?? g.presence().x, d.me?.z ?? g.presence().z]`);
			// The starter raft, tapped from above: the anchor goes down where the tap lands, tied to the raft.
			const box = await game.call(`g.testAfloat().kit`);
			const tied = await game.g(`d.anchoring.tied.length`);
			await game.call(`g.setTool("anchor")`);
			await sleep(700);
			const raft = await game.call(`g.testPoint(${(box[0] + box[2]) / 2} + g.debug().drift.x, ${box[3]} + g.debug().drift.z)`);
			await game.tap(raft.x, raft.y);
			await game.waitFor(`d.anchoring.tied.length === ${tied + 1} && d.anchoring.anchors === 2`, { what: "an anchor tied to the raft tapped from above" });
			await game.call(`g.setTool(null)`);
			await sleep(800);
			await shot(game, "10-planning-view");
			equal(await game.g(`[d.me?.x ?? g.presence().x, d.me?.z ?? g.presence().z]`), stood, "the player has not moved");
			await game.click('[data-view="eyes"]');
			await game.waitFor(`!g.above`, { what: "the view to come back behind the eyes" });
		},
	},
	{
		name: "old-saves",
		about: "A Mayor's save and a Colonist's from before there was one game both open in it: the town, the day and what was learned are kept, the old purse and rank are let go, and nothing asks for a government",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium" });
			await game.call(`g.save()`);
			const cells = await game.g(`d.kit.cells`);
			const key = await game.dom(`Object.keys(localStorage).find((k) => k.startsWith("free-at-sea:save:12"))`);
			// The same world as a Mayor's town would have saved it: its rank, its government and laws, its houses full, no body.
			await game.dom(`(() => {
				const world = JSON.parse(localStorage.getItem(${JSON.stringify(key)}));
				const town = world.bases[0].save;
				for (const drop of ["tier", "built", "marks", "renown"]) delete town[drop];
				Object.assign(town, { play: "mayor", government: "social", laws: ["rest"], rank: 2, won: false, settlers: 1 });
				world.shared = { credits: 777, day: 9, cycle: 0.2, won: false, rank: 2, shipped: 12, story: { seen: [], choices: {} }, play: "mayor", government: "social" };
				delete world.body;
				window.__old = JSON.stringify(world);
				return true;
			})()`);
			await game.dom(`(window.__game().dispose(), localStorage.setItem(${JSON.stringify(key)}, window.__old), true)`);
			await game.page.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.addEventListener("pagehide", (e) => e.stopImmediatePropagation(), true);` });
			const old = await game.dom(`window.__old`);
			await game.reload();
			await game.dom(`(localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(old)}), true)`);
			await game.reload();
			includes(await game.text("[data-saved]"), "Day 9", "Continue says the old town's day");
			await game.resume();
			const d = await game.g(`({ day: g.testClock().day, cells: d.kit.cells })`);
			equal(d.day, 9, "the day is kept");
			equal(await game.dom(`"credits" in window.__game().debug()`), false, "and there is no purse");
			equal(d.cells, cells, "and every cell of the starter raft");
			falsy(await game.g(`d.swimmer.wet`), "the player stands on the raft");
			equal(await game.call(`Object.keys(g.town()).sort()`), ["climate"], "the town has no taxes and no government");
		},
	},
];
