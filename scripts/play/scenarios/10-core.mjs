/**
 * The one game: the start screen's steps, the line that says what is being made, a base climbing its tiers, Renown,
 * what the decks cost to keep, the planning view, and a save from before there was one game carried over.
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
		about: "New World asks for a look, then the world and how hard, then a site: nothing asks who you are or how the town is governed, and the game opens on foot at Raft with the first step under the readouts",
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
			const d = await game.g(`({ tier: d.tier.n, name: d.tier.name, wet: d.swimmer.wet, above: d.camera.above ?? g.above, lives: d.body.lives, credits: d.credits })`);
			equal([d.tier, d.name], [0, "Raft"], "a new base is a Raft");
			falsy(d.above, "seen through the player's own eyes");
			equal(d.lives, 3, "three lives");
			// The goal line says one thing: the first hour's first step. What Outpost takes is the tier's own account.
			matches(await game.waitText("[data-goals]", /First steps/i), /^First steps \| Take 3 things · 0 \/ 3$/i, "the goal line is the first step, and only that");
			matches((await game.call(`g.explain("tier")`)).lines.join(" | "), /Platforms \d+ \/ 3.*Builds \d+ \/ 4.*Renown 0 \/ 20/i, "the next tier's needs, each as have / need");
			matches(await game.text("[data-self]"), /Raft[\s|]*Renown[\s|]*0/i, "the tier and the Renown are among the readouts");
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
		name: "tier-up",
		about: "A base that has what the next tier takes climbs to it: the name crosses the view with what it opens, Renown is given, and the goal line moves on to the tier after",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium" });
			await game.call(`[g.testGive("wood", 60, true), g.testGive("scrap", 60, true), g.testGive("kelp", 30, true), g.testCredits(200), g.testYardTug()]`);
			const before = await game.g(`({ renown: d.renown.total, tier: d.tier.n })`);
			equal(before, { renown: 0, tier: 0 }, "a Raft, with no Renown yet");
			await game.order(2);
			await game.waitFor(`d.renown.total >= 10`, { what: "Renown for the first platform" });
			const decks = await game.g(`d.areas.filter((a) => a.use === "bare").map((a) => a.i)`);
			await game.call(`g.setTool("house")`);
			await game.call(`g.setAbove(true)`);
			await sleep(600);
			// Outpost takes four builds: the quay, its anchor, and a house on each of two decks.
			await game.tapDeck(decks[0]);
			await game.tapDeck(decks[1]);
			await game.waitFor(`d.areas.filter((a) => a.use === "house").length >= 2`, { what: "two houses built by taps from above" });
			await game.call(`[g.setTool(null), g.testShift()]`);
			const reached = await game.waitFor(`d.tier.n >= 1 && d.tier`, { what: "the base to reach Outpost" });
			equal(reached.name, "Outpost", "the second tier is Outpost");
			await game.waitVisible("[data-tierup]", { what: "the tier's name across the view" });
			matches(await game.text("[data-tierup-name]"), /^Outpost$/i, "it says the tier");
			includes(await game.text("[data-tierup-opens]"), "Opens", "and what it opens");
			await shot(game, "07-tier-up");
			atLeast(await game.g(`d.renown.total`), 20 + 30, "the first builds and the tier itself each gave Renown");
			matches(await game.waitText("[data-goals]", /To Hamlet/i), /Residents \d+ \/ 5/i, "the goal line is now Hamlet's needs");
			await game.call(`g.setAbove(false)`);
			await game.waitHidden("[data-tierup]", { timeout: 12000 });
			await shot(game, "08-hud-tier-1");
		},
	},
	{
		name: "tiers-gate",
		about: "What a tier has not opened the Supplier will not build, and says the tier it waits for; reached, it is sold",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium" });
			await game.call(`[g.testGive("wood", 40, true), g.testGive("kelp", 40, true), g.testGive("scrap", 40, true), g.testGive("fruit", 10, true)]`);
			const tech = await game.call(`g.tech().nodes.filter((n) => ["farm", "fish", "nets"].includes(n.id)).map((n) => [n.id, n.at, n.state, n.why])`);
			equal(tech.find((row) => row[0] === "farm")?.slice(1, 3), [1, "locked"], "a farm's plan waits for Outpost");
			includes(tech.find((row) => row[0] === "fish")?.[3], "Outpost", "and a plan with nothing else in its way says so");
			includes(tech.find((row) => row[0] === "nets")?.[3], "Outpost", "the town's research waits for a tier too");
			equal(await game.call(`g.testTier(1)`), "Outpost", "the base is put at Outpost");
			const open = await game.call(`g.tech().nodes.find((n) => n.id === "fish").state`);
			equal(open, "open", "what Outpost opens can now be learned");
			equal(await game.call(`g.tier()`), { n: 1, name: "Outpost" }, "the game says its tier");
		},
	},
	{
		name: "upkeep",
		about: "Decks cost credits a shift to keep, the more of them the more: the purse is drawn on each shift and never goes under nought",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium" });
			equal(await game.g(`d.tier.upkeep`), 0, "the first few decks cost nothing to keep");
			await game.call(`[g.testGive("wood", 200, true), g.testGive("scrap", 200, true), g.testGive("kelp", 100, true), g.testYardTug()]`);
			await game.order(6);
			const keep = await game.g(`d.tier.upkeep`);
			more(keep, 0, "seven decks cost something each shift");
			await game.call(`g.testCredits(100 - g.debug().credits)`);
			const was = await game.g(`d.credits`);
			await game.shifts(4);
			const now = await game.g(`d.credits`);
			less(now, was, "the purse is lighter for four shifts of upkeep");
			atLeast(now, was - Math.ceil(keep * 4) - 1, "by what the upkeep comes to and no more");
			await game.call(`g.testCredits(-g.debug().credits)`);
			await game.shifts(3);
			equal(await game.g(`d.credits`), 0, "an empty purse is not driven under nought");
			includes((await game.call(`g.explain("credits")`)).lines.join(" | "), "Upkeep of the decks", "and the credits readout names it");
		},
	},
	{
		name: "last-life",
		about: "Losing the last life ends nothing: the player wakes on the home quay with the bag gone, the purse lighter and the lives back",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium" });
			await game.call(`[g.testCredits(100), g.testGive("shell", 6), g.testBody({ lives: 1 }), g.testSwim(true, 2)]`);
			await game.call(`g.testBody({ breath: 0 })`);
			await game.waitFor(`d.body.fading`, { what: "the screen to go dark" });
			await game.waitFor(`!d.body.fading && !d.swimmer.wet`, { timeout: 12000, what: "to wake on the quay" });
			const d = await game.g(`({ lives: d.body.lives, bag: d.body.carried, credits: d.credits, time: d.time })`);
			equal(d.lives, 3, "the lives are back");
			equal(d.bag, 0, "the bag is gone");
			less(d.credits, 110, "the town paid for the rescue");
			falsy(await game.exists("[data-over]"), "there is no ending to show");
			await sleep(500);
			more(await game.g(`d.time`), d.time, "and the game goes on");
		},
	},
	{
		name: "planning-view",
		about: "Above lifts the view over the base and leaves the player where they stand: the Supplier's pick is built by a tap, and Eyes puts the view back",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative" });
			await game.call(`g.testTier(1)`);
			await game.order(5);
			await game.click('[data-view="above"]');
			await game.waitFor(`g.above`, { what: "the view to lift" });
			truthy(await game.dom(`document.body.hasAttribute("data-above")`), "the page is marked for the view from above");
			const stood = await game.g(`[d.me?.x ?? g.presence().x, d.me?.z ?? g.presence().z]`);
			await game.click("[data-supplier]");
			await game.click('[data-build] button[data-id="house"]', { dom: true });
			const bare = await game.g(`d.areas.filter((a) => a.use === "bare").map((a) => a.i)`);
			await sleep(700);
			await game.tapDeck(bare[0]);
			await game.tapDeck(bare[1]);
			await game.waitFor(`d.areas.filter((a) => a.use === "house").length >= 2`, { what: "two houses built by taps from above" });
			await game.call(`[g.setTool("solar")]`);
			await game.tapDeck(bare[2]);
			await sleep(800);
			await shot(game, "10-planning-view");
			equal(await game.g(`[d.me?.x ?? g.presence().x, d.me?.z ?? g.presence().z]`), stood, "the player has not moved");
			await game.click('[data-view="eyes"]');
			await game.waitFor(`!g.above`, { what: "the view to come back behind the eyes" });
		},
	},
	{
		name: "tier-four",
		about: "A base grown to a City says so in its readouts, with the next tier's needs under them and what a City has opened on sale",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative" });
			await game.call(`g.testTier(1)`);
			await game.order(12);
			const bare = await game.g(`d.areas.filter((a) => a.use === "bare").map((a) => a.i)`);
			const plan = ["house", "house", "house", "fish", "farm", "solar", "house", "grass", "house", "fish", "solar", "house"];
			await game.call(`g.setAbove(true)`);
			await sleep(600);
			for (const [n, use] of plan.entries()) {
				await game.call(`g.setTool(${JSON.stringify(use)})`);
				await game.tapDeck(bare[n]);
			}
			await game.call(`[g.setTool(null), g.testSettle(40), g.testTier(4), g.testRenown(600), g.testShift()]`);
			equal(await game.g(`d.tier.name`), "City", "the base is a City");
			matches(await game.waitText("[data-goals]", /To Nation/i), /Platforms \d+ \/ 40.*Builds \d+ \/ 34.*Residents \d+ \/ 100/is, "Nation's needs are the line under the readouts");
			await game.call(`g.setAbove(false)`);
			await sleep(1200);
			matches(await game.text("[data-self]"), /City[\s|]*Renown[\s|]*\d+/i, "City and the Renown among the readouts");
			await shot(game, "09-hud-tier-4");
			await game.click("[data-town-open]");
			matches(await game.waitText(".town", /Credits|Residents/i), /Power.*Food.*Water/is, "the town's power, food and water are behind the Town word");
			await shot(game, "09b-town-readouts");
		},
	},
	{
		name: "tiers-beyond",
		about: "There is no last tier: past Nation the name takes a numeral, and each tier asks for more than the one before",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative" });
			equal(await game.call(`g.testTier(5)`), "Nation", "the sixth tier is Nation");
			matches(await game.waitText("[data-goals]", /To Nation II/i), /Residents \d+ \/ 150/i, "Nation II is next, and takes half as many again");
			equal(await game.call(`g.testTier(8)`), "Nation IV", "and so on up");
			await game.waitText("[data-goals]", /To Nation V/i);
		},
	},
	{
		name: "old-saves",
		about: "A Mayor's save and a Colonist's from before there was one game both open in it: the town, the purse and what was learned are kept, the rank or the level becomes a tier, and nothing asks for a government",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium" });
			await game.call(`[g.testGive("wood", 80, true), g.testGive("scrap", 80, true), g.testGive("kelp", 40, true), g.testYardTug()]`);
			await game.order(3);
			await game.call(`[g.testCredits(250), g.save()]`);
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
			includes(await game.text("[data-saved]"), "Hamlet", "Continue says the tier the old rank comes to");
			await game.resume();
			const d = await game.g(`({ tier: d.tier.name, credits: d.credits, day: g.testClock().day, renown: d.renown.total, platforms: d.areas.length })`);
			equal(d.tier, "Hamlet", "a Settlement is a Hamlet");
			equal([d.credits, d.day], [777, 9], "the purse and the day are kept");
			atLeast(d.renown, 80, "with the Renown a Hamlet takes");
			atLeast(d.platforms, 4, "and every deck");
			falsy(await game.g(`d.swimmer.wet`), "the player stands on the quay");
			equal(await game.call(`Object.keys(g.town()).sort()`), ["climate", "fishTax", "mineTax", "tax"], "the town has taxes and no government");
		},
	},
];
