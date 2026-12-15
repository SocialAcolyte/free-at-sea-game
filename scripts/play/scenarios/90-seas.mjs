/**
 * The seas: one world of biomes. A world begins in a sea chosen on the start screen; the others lie round it and are
 * come into by travelling, each with its own land, light and water; the mythical ones are found; the lake is practice.
 * `pictures` saves a view of every sea from the water, from the air and from under it to test-results/shots/.
 */
import { mkdirSync } from "node:fs";
import { atLeast, equal, falsy, includes, less, matches, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const SHOTS = "test-results/shots";
const NATURAL = ["Coral Isles", "Blue Water", "Fire Islands", "Mangrove Coast", "Kelp Coast", "High Seas", "Stone Forest", "Ice Field"];
const MYTHICAL = ["glow", "drift", "graveyard", "maelstrom", "drowned", "cathedral"];

/** A player in Creative in the Coral Isles at midday, the opening put away. */
const colonist = async (ctx) => {
	const game = await ctx.open();
	await game.begin({ mode: "Creative", name: "Mara Voe" });
	await game.call(`[g.testNight(0.3), g.testRun(1)]`);
	return game;
};
/** Puts the colonist in a sea's water and lets the game catch up with where they are. */
const go = async (game, id, dx = 0, dz = 0) => {
	const at = await game.call(`g.testBiome(${JSON.stringify(id)}, ${dx}, ${dz})`);
	await game.call(`g.testRun(1.2)`);
	return at;
};

/** Where each sea is looked at from, in its own metres: [eye], [what is looked at]. */
const VIEWS = {
	isles: {
		water: [
			[-18, 1.4, -28],
			[-62, 6, -70],
		],
		air: [
			[50, 95, 70],
			[-30, 0, -40],
		],
		under: [
			[-44, -1.4, -50],
			[-62, -1.2, -70],
		],
	},
	blue: {
		water: [
			[0, 1.5, 0],
			[40, 1, 12],
		],
		air: [
			[0, 80, 0],
			[60, 0, 20],
		],
		under: [
			[0, -3, 0],
			[12, -4, 3],
		],
	},
	volcano: {
		water: [
			[18, 1.6, -14],
			[92, 17, -84],
		],
		air: [
			[-30, 95, 50],
			[80, 8, -70],
		],
		under: [
			[48, -2, -44],
			[70, -2.4, -64],
		],
	},
	mangrove: {
		water: [
			[14, 1.2, 62],
			[6, 2.4, 104],
		],
		air: [
			[30, 75, -20],
			[0, 0, 100],
		],
		under: [
			[-70, -0.9, 33],
			[-78, -0.4, 45],
		],
	},
	kelp: {
		water: [
			[-36, 1.6, -26],
			[-80, 7, -76],
		],
		air: [
			[30, 95, 30],
			[-40, 0, -60],
		],
		under: [
			[-50, -3, -102],
			[-60, -3, -94],
		],
	},
	seas: {
		water: [
			[0, 1.5, 0],
			[40, 1, 12],
		],
		air: [
			[0, 80, 0],
			[60, 0, 20],
		],
		under: [
			[0, -3, 0],
			[12, -4, 3],
		],
	},
	karst: {
		water: [
			[-18, 1.5, -16],
			[-64, 13, -70],
		],
		air: [
			[70, 105, 90],
			[-20, 0, -20],
		],
		under: [
			[-54, -2, -56],
			[-64, -2, -70],
		],
	},
	ice: {
		water: [
			[-56, 1.6, -36],
			[-122, 4, -98],
		],
		air: [
			[10, 100, 10],
			[-100, 0, -80],
		],
		under: [
			[-82, -3, -70],
			[-122, -5, -98],
		],
	},
	lake: {
		water: [
			[24, 1.5, 14],
			[-70, 7, -88],
		],
		air: [
			[150, 170, 130],
			[0, 0, 0],
		],
		under: [
			[-40, -1, -58],
			[-66, -0.6, -84],
		],
	},
	glow: {
		water: [
			[36, 1.6, -46],
			[66, 4, -72],
		],
		air: [
			[10, 80, 0],
			[66, 0, -72],
		],
		under: [
			[52, -1.4, -58],
			[66, -1, -72],
		],
		night: 0.8,
	},
	drift: {
		water: [
			[28, 1.6, -58],
			[62, 3, -84],
		],
		air: [
			[10, 70, -30],
			[62, 0, -84],
		],
		under: [
			[42, -4.4, -68],
			[62, -2, -84],
		],
	},
	graveyard: {
		water: [
			[30, 1.6, -28],
			[70, 8, -60],
		],
		air: [
			[10, 75, 0],
			[60, 0, -50],
		],
		under: [
			[-52, -2.2, -40],
			[-40, -1, -50],
		],
	},
	maelstrom: {
		water: [
			[-15, 1.6, -11],
			[6, 4, 4],
		],
		air: [
			[0, 125, 12],
			[0, 0, 0],
		],
		under: [
			[10, -3, 10],
			[0, -3, 0],
		],
	},
	drowned: {
		water: [
			[8, 2.2, -8],
			[40, 4, -30],
		],
		air: [
			[-14, 62, 34],
			[10, -5, -5],
		],
		under: [
			[22, -5, -15],
			[-10, -5, 8],
		],
	},
	cathedral: {
		water: [
			[-78, 2, 0],
			[40, 15, 0],
		],
		air: [
			[-70, 75, 78],
			[10, 6, 0],
		],
		under: [
			[-22, -3, 0],
			[30, -3, 0],
		],
	},
};

export default [
	{
		name: "start",
		about: "The start screen offers the natural seas with what each is, the Coral Isles first, and the lake as practice; a Mayor's world begun in the Kelp Coast is there, in its climate, with its land standing",
		timeout: 90000,
		async run(ctx) {
			const game = await ctx.open();
			await game.load();
			truthy(await game.visible("[data-practice]"), "the lake is offered on the first step");
			equal(await game.text("[data-practice]"), "LAKE", "what the practice button says");
			await game.click("[data-new]");
			await game.click("[data-next]");
			await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "world"`, { what: "the world step" });
			const offered = await game.dom(`[...document.querySelectorAll("[data-seas] button")].map((b) => b.textContent)`);
			equal(offered, NATURAL, "the seas a world can be begun in: every natural one, none of the mythical, and not the lake");
			equal(await game.dom(`document.querySelector('[data-seas] [aria-checked="true"]').textContent`), "Coral Isles", "the gentlest is chosen to begin with");
			falsy(await game.exists("[data-places]"), "no row of places");
			falsy(await game.exists("[data-maps]"), "no row of climates");
			await game.choose("seas", "Kelp Coast");
			const about = await game.text("[data-world-about]");
			matches(about, /KELP COAST/i, "the sea chosen is named over its lines");
			matches(about, /sea stacks/i, "what its land is");
			matches(about, /HAZARDS/i, "what is dangerous there");
			falsy(/[!]/.test(about), "no exclamation marks");
			await game.close();

			const kelp = await ctx.open({ slot: "kelp" });
			await kelp.begin({ mode: "Creative", sea: "Kelp Coast" });
			const d = await kelp.g(`({ biome: d.biome, climate: g.town().climate, land: d.shore.land })`);
			equal(d.biome.id, "kelp", "the sea the world is in");
			equal(d.climate, "high-seas", "the climate its builds go by");
			truthy(d.land, "its land is standing");
			includes(d.biome.land.map((r) => r.id).join(" "), "kelp", "the sea's own land is built");
			equal(d.biome.known, ["kelp"], "the only sea found is the one begun in");
			equal(d.biome.origin, [-300, -520], "the world's middle is the sea's own, on the atlas");
			atLeast(d.biome.marks.filter((m) => m.kind === "landmark").length, 2, "landmarks to steer by");
		},
	},
	{
		name: "travel",
		about:
			"The world is one: a colonist who goes to another sea is in it, with its light, water and land, is told its name, gains Renown the first time and never again, and the chart shows it from under the fog; land far behind is let go and the home sea's is kept",
		timeout: 150000,
		async run(ctx) {
			const game = await colonist(ctx);
			const home = await game.g(`d.biome`);
			equal(home.id, "isles", "a new world begins in the Coral Isles");
			equal(home.known, ["isles"], "found to begin with");
			equal(
				home.land.map((r) => r.id),
				["isles"],
				"only the home sea's land stands",
			);
			const renown = await game.g(`d.renown.total`);

			// Half way to Blue Water the sea is half each: nothing found yet.
			await go(game, "isles", 300, 0);
			const border = await game.g(`d.biome`);
			less(border.share, 0.6, "on the border neither sea is all there is");
			equal(border.known, ["isles"], "a border is not an arrival");

			await go(game, "blue");
			const blue = await game.g(`d.biome`);
			equal(blue.id, "blue", "in Blue Water");
			equal(blue.share, 1, "well inside it");
			includes(blue.known.join(" "), "blue", "found");
			equal(await game.g(`d.renown.total`), renown + 10, "Renown for a new sea");
			matches(JSON.stringify(await game.g(`d.renown.recent[0]`)), /A new sea: Blue Water/, "said as what it is");
			await go(game, "isles", 20, 20);
			await go(game, "blue");
			equal(await game.g(`d.renown.total`), renown + 10, "and only the first time");

			// A sea with land: it is built as it is neared, and can be stood on.
			const at = await go(game, "kelp", -40, -30);
			const kelp = await game.g(`d.biome`);
			equal(kelp.id, "kelp", "in the Kelp Coast");
			includes(kelp.land.map((r) => r.id).join(" "), "kelp", "its land stands");
			includes(kelp.land.map((r) => r.id).join(" "), "isles", "and the home sea's is kept");
			more(await game.call(`g.testGround(${at.x - 38}, ${at.z - 44})`), 0.2, "a headland to stand on");
			less(kelp.land.find((r) => r.id === "kelp").triangles, 400000, "a sea's land is drawn in a reasonable number of faces");
			more(kelp.calm, 1, "its sea is the High Seas' kind, not the lagoon's");

			// The chart: the seas found are on it by name, the rest are not; each says how far off it is.
			const chart = await game.call(`(() => { const c = g.chart(); return { seas: c.seas.map((s) => ({ id: s.id, known: s.known, far: Math.round(s.far), here: s.here })), land: c.land(${at.x - 38}, ${at.z - 44}) }; })()`);
			equal(
				chart.seas
					.filter((s) => s.known)
					.map((s) => s.id)
					.sort(),
				["blue", "isles", "kelp"],
				"the seas on the chart",
			);
			equal(chart.seas.find((s) => s.here).id, "kelp", "the one the colonist is in");
			more(chart.seas.find((s) => s.id === "cathedral").far, 1000, "a mythical sea is a long way off");
			truthy(chart.land, "the chart knows the sea's land");

			// Far away the land behind is let go; the home sea's never is.
			await go(game, "drowned");
			const far = await game.g(`d.biome`);
			equal(far.land.map((r) => r.id).sort(), ["drowned", "isles"], "the land standing, a long way from the Kelp Coast");
			less(far.glass, 1, "clear water: the surface shows what is under it");
			less(far.murk, 0.5, "and a diver sees far");
		},
	},
	{
		name: "mythical",
		about:
			"The mythical seas are found, each in its own way: the Glowing Sea only by night, the Maelstrom in the calm eye of a storm that never leaves, the Ship Graveyard becalmed in fog, the others by going far enough; each is real land with something to steer by",
		timeout: 150000,
		async run(ctx) {
			const game = await colonist(ctx);
			// By day the Glowing Sea is water like any other.
			await go(game, "glow", 30, 0);
			falsy((await game.g(`d.biome.known`)).includes("glow"), "by day it is not found");
			await game.call(`[g.testNight(0.8), g.testRun(1.5)]`);
			truthy((await game.g(`d.biome.known`)).includes("glow"), "by night it is");
			matches(JSON.stringify(await game.g(`d.renown.recent[0]`)), /Found: Glowing Sea/, "said as a thing found");
			await game.call(`[g.testNight(0.3), g.testRun(0.5)]`);

			// The Maelstrom: storm all round, a still eye.
			await go(game, "maelstrom", 150, 0);
			await game.call(`g.testRun(5)`);
			equal(await game.g(`d.weather.kind`), "Storm", "in the ring the storm stands");
			falsy((await game.g(`d.biome.known`)).includes("maelstrom"), "the storm is not the finding of it");
			const before = await game.g(`d.me`);
			await game.call(`g.testRun(3)`);
			const after = await game.g(`d.me`);
			more(Math.hypot(after.x - before.x, after.z - before.z), 0.5, "the whirl carries a swimmer round");
			await go(game, "maelstrom", 12, 8);
			await game.call(`g.testRun(5)`);
			equal(await game.g(`d.weather.kind`), "Clear", "the eye is clear");
			truthy((await game.g(`d.biome.known`)).includes("maelstrom"), "found in the eye");

			// The Ship Graveyard: fog, no wind, weed.
			await go(game, "graveyard", 20, 20);
			await game.call(`g.testRun(4)`);
			const yard = await game.g(`({ biome: d.biome, weather: d.weather.kind })`);
			more(yard.biome.mist, 0.5, "a fog bank");
			less(yard.biome.calm, 0.1, "becalmed");
			equal(yard.weather, "Clear", "no storm comes here");
			atLeast(yard.biome.marks.filter((m) => m.biome === "graveyard").length, 8, "the hulks");

			for (const id of ["drift", "drowned", "cathedral"]) {
				await go(game, id, 20, 10);
				const here = await game.g(`d.biome`);
				truthy(here.known.includes(id), `${id}: found by reaching it`);
				truthy(
					here.marks.some((m) => m.biome === id && m.kind === "landmark"),
					`${id}: something to steer by`,
				);
				more(here.land.find((r) => r.id === id)?.triangles ?? 0, 5000, `${id}: modelled land`);
			}
			equal((await game.g(`d.biome.known`)).filter((id) => MYTHICAL.includes(id)).length, 6, "all six found");

			// What a far sea keeps is taken once, by hand, and is worth Renown.
			await go(game, "drowned", 20, 10);
			const temple = (await game.g(`d.biome.marks`)).find((m) => m.biome === "drowned" && m.kind === "cache");
			const drift = await game.g(`d.drift`);
			await game.call(`[g.testSwimAt(${temple.x} - ${drift.x}, -3, ${temple.z} - ${drift.z}), g.testRun(0.6)]`);
			equal(await game.call(`g.hoard()`), "The temple", "the temple is in reach of a diver");
			const [pearls, renown] = [await game.g(`d.body.bag.pearl ?? 0`), await game.g(`d.renown.total`)];
			await game.call(`[g.act("fish"), g.testRun(0.3)]`);
			more(await game.g(`d.body.bag.pearl ?? 0`), pearls, "pearls out of the temple");
			const worth = await game.g(`d.renown.total`);
			more(worth, renown, "and Renown for it");
			// More than a bag holds: the rest waits for another trip, and the Renown is not given twice.
			equal(await game.call(`g.hoard()`), "The temple", "what the bag cannot carry is left in it");
			for (let trip = 0; trip < 4 && (await game.call(`g.hoard()`)); trip++) await game.call(`[g.testEmptyBag(), g.act("fish"), g.testRun(0.3)]`);
			equal(await game.call(`g.hoard()`), null, "emptied in a few trips");
			equal(await game.g(`d.renown.total`), worth, "Renown once");
			includes((await game.g(`d.biome.hoards`)).join(" "), "drowned/The temple", "and kept as taken");
		},
	},
	{
		name: "lake",
		about:
			"The lake is practice: reached from the start screen, a player in Creative on flat fresh water where no shark comes, no storm, no current and no hunger; its prompts teach by doing, building out from the starter raft among them, and its goals say what to build with the kit; nothing of it is saved; and the channel leads out to the real sea",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.load();
			await game.click("[data-practice]");
			// Not `started()`, which puts the first steps away: here they are what is looked for.
			await game.waitDom(`document.body.dataset.screen === "play" && !!window.__game?.()`, { timeout: 20000, what: "the lake to open" });
			const d = await game.g(`({ biome: d.biome, calm: d.drift.map.calm })`);
			equal(d.biome.id, "lake", "on the lake");
			truthy(d.biome.safe, "safe water");
			truthy(await game.call(`g.gym().on`), "a practice world");
			less(d.calm, 0.1, "flat calm");
			atLeast(d.biome.marks.filter((m) => m.biome === "lake" && m.kind === "target").length, 9, "jetties, buoys and a float to practise on");
			await game.waitDom(`!document.querySelector("[data-tour]").hidden`, { timeout: 15000, what: "the practice prompts" });
			matches(await game.text("[data-tour-text]"), /lake/i, "the first prompt says where this is");
			matches(await game.text("[data-tour-count]"), /1 of 9/i, "nine things to do");
			mkdirSync(SHOTS, { recursive: true });
			await sleep(500);
			await game.page.screenshot(`${SHOTS}/sea-gym.png`);
			// Its own goals say what to build with the kit, from the starter raft out.
			const goals = await game.text("[data-goals]");
			for (const goal of [/Practice/i, /Decks out from the raft 0 \/ 6/i, /A room/i, /A machine/i, /Buoys 0 \/ 3/i]) matches(goals, goal, "the practice goals");
			// A deck laid looking out over the raft's open side: the raft grows, and the step and the goal count it.
			await game.call(`[g.testStand(0.125, -0.17), g.camera.face(-Math.PI / 2, 0.6), g.testRun(0.4), g.pickBlock(1), g.testRun(0.1), g.act("place"), g.testRun(0.3)]`);
			equal((await game.call(`g.gym()`)).out, 1, "a deck laid out from the raft");
			await game.waitText("[data-goals]", /Decks out from the raft 1 \/ 6/i);
			await game.call(`[g.pickBlock(1), g.testRun(0.1)]`);

			// No shark comes for a swimmer, in any weather the sky has elsewhere.
			await game.call(`[g.testSwim(true), g.testRun(40)]`);
			equal(await game.call(`g.swimmer()`), null, "nothing is told there is a swimmer to hunt");
			equal(await game.g(`d.weather.kind`), "Clear", "the weather holds");
			// No current: the town stays where it is.
			const drift = await game.g(`d.drift`);
			equal([drift.vx, drift.vz], [0, 0], "no current carries the town");
			// A buoy passed under way is counted; one swum past is not.
			const buoy = (await game.g(`d.biome.marks`)).find((m) => m.label === "Buoy 1");
			await game.call(`[g.testSwimAt(${buoy.x} - ${drift.x}, 0, ${buoy.z} - ${drift.z}), g.testRun(1.2)]`);
			equal(await game.call(`g.gym().buoys`), 0, "swimming past a buoy is not sailing past it");

			// Nothing is saved, and whatever was saved before is still there.
			await game.call(`g.save?.()`);
			await game.reload();
			falsy(await game.visible("[data-continue]"), "practice leaves nothing to continue");

			// Out of the lake the sea is the real one.
			await game.click("[data-practice]");
			await game.started();
			await go(game, "isles", 0, 0);
			const out = await game.g(`d.biome`);
			equal(out.id, "isles", "through the channel and on: the Coral Isles");
			falsy(out.safe, "which are not safe water");
			// The chart drawn back: the two seas found, the rest under fog.
			await game.dom(`(window.dispatchEvent(new KeyboardEvent("keydown", { key: "m", code: "KeyM", bubbles: true })), true)`);
			await sleep(600);
			for (let n = 0; n < 9; n++) await game.dom(`(window.dispatchEvent(new KeyboardEvent("keydown", { key: "-", code: "Minus", bubbles: true })), true)`);
			await sleep(600);
			await game.page.screenshot(`${SHOTS}/sea-chart-fog.png`);
		},
	},
	{
		name: "old-saves",
		about: "A world saved as a place and a climate opens in the sea nearest what it was, keeps its climate, and is set down where its town is clear of the land",
		timeout: 120000,
		async run(ctx) {
			for (const [place, map, sea, climate] of [
				["coast", "lagoon", "mangrove", "lagoon"],
				["islands", "high-seas", "kelp", "high-seas"],
				["ocean", "north-swell", "ice", "north-swell"],
				["lake", "lagoon", "lake", "lagoon"],
			]) {
				const game = await ctx.open({ slot: `old-${place}` });
				await game.begin({ mode: "Creative" });
				await game.call(`g.save?.()`);
				await game.reload();
				// The save as it was written before there were seas: a place, a climate, and nothing of where it lies. It is
				// rewritten on the start screen, where nothing is saving, and read when the page is next opened.
				await game.dom(
					`(() => { const key = Object.keys(localStorage).find((k) => k.startsWith("free-at-sea:save:12")); const world = JSON.parse(localStorage.getItem(key)); world.place = ${JSON.stringify(place)}; world.map = ${JSON.stringify(map)}; delete world.origin; delete world.seas; localStorage.setItem(key, JSON.stringify(world)); return true; })()`,
				);
				await game.reload();
				await game.resume();
				const d = await game.g(`({ biome: d.biome, climate: g.town().climate, drift: d.drift })`);
				equal(d.biome.id, sea, `${place} in ${map}: the sea it is in now`);
				equal(d.climate, climate, `${place} in ${map}: its climate is kept`);
				truthy(d.biome.clear, `${place} in ${map}: the town is clear of the land`);
				ctx.note(`${place}/${map} → ${sea} at ${d.biome.origin}`);
				await game.close();
			}
		},
	},
	{
		name: "seeds",
		about:
			"A new world's seas are laid out from its seed: the same seed the same seas wherever the world is begun, another seed others; One sea makes the world all of one sea; the seed is kept with the world, and one is made at random if none is typed and shown on the chart",
		timeout: 240000,
		// Not the fixed atlas the other scenarios keep: a new world as a player makes one.
		query: { atlas: "" },
		async run(ctx) {
			/** Every sea of a game and where its middle lies on the atlas, in order. */
			const atlas = (game) => game.g(`g.seas().all.map((s) => [s.id, s.x + d.biome.origin[0], s.z + d.biome.origin[1]]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]))`);
			const saved = async (game) => {
				await game.call(`g.save?.()`);
				// Every page of the suite shares one store: this page's world is under its own slot.
				return game.dom(
					`(() => { const key = "free-at-sea:save:12" + new URLSearchParams(location.search).get("slot"); const world = JSON.parse(localStorage.getItem(key)); return { seed: world.seed ?? null, one: world.one ?? null, origin: world.origin }; })()`,
				);
			};
			const kelp = await ctx.open({ slot: "seed-kelp" });
			await kelp.begin({ mode: "Creative", sea: "Kelp Coast", seed: "harbour" });
			const laid = await atlas(kelp);
			equal(laid.length, 15, "every sea in the world once");
			equal((await kelp.g(`d.biome`)).id, "kelp", "begun in the Kelp Coast");
			equal(await saved(kelp), { seed: "harbour", one: null, origin: laid.find(([id]) => id === "kelp").slice(1) }, "the seed kept with the world, and its middle the Kelp Coast's");

			const fire = await ctx.open({ slot: "seed-fire" });
			await fire.begin({ mode: "Creative", sea: "Fire Islands", seed: "harbour" });
			equal((await fire.g(`d.biome`)).id, "volcano", "the second begun in the Fire Islands");
			equal(await atlas(fire), laid, "the same seed lays the same seas in the same places, wherever the world was begun");
			await fire.close();

			const other = await ctx.open({ slot: "seed-other" });
			await other.begin({ mode: "Creative", sea: "Kelp Coast", seed: "another" });
			truthy(JSON.stringify(await atlas(other)) !== JSON.stringify(laid), "another seed lays them out another way");
			await other.close();

			// Kept: opened again, the world is on its own seas.
			await kelp.reload();
			await kelp.resume();
			equal(await atlas(kelp), laid, "the world opened again on the seas of its seed");
			await kelp.close();

			const ice = await ctx.open({ slot: "seed-one" });
			await ice.begin({ mode: "Creative", sea: "Ice Field", seed: "x", one: true });
			const all = await atlas(ice);
			equal([...new Set(all.map(([id]) => id))], ["ice"], "a world of one sea is that sea and no other");
			more(all.length, 20, "the one sea again and again");
			equal((await saved(ice)).one, "ice", "kept as a world of one sea");
			await ice.close();

			// No seed typed: one at random, kept, and shown on the chart.
			const random = await ctx.open({ slot: "seed-random" });
			await random.begin({ mode: "Creative" });
			const { seed } = await saved(random);
			matches(seed, /^\d{1,9}$/, "a seed made at random");
			await random.dom(`(window.dispatchEvent(new KeyboardEvent("keydown", { key: "m", code: "KeyM", bubbles: true })), true)`);
			await sleep(600);
			includes(await random.text("[data-chart-note]"), `Seed ${seed}`, "the chart says the seed");
			ctx.note(`harbour: ${laid.map(([id, x, z]) => `${id} ${x},${z}`).join("; ")}`);
		},
	},
	{
		name: "pictures",
		about: "Every sea is drawn, from the water, from the air and from under it, with its own land standing; the pictures are saved for looking at",
		timeout: 400000,
		async run(ctx) {
			mkdirSync(SHOTS, { recursive: true });
			const game = await colonist(ctx);
			await game.dom(`(document.body.setAttribute("data-picture", ""), true)`);
			for (const [id, views] of Object.entries(VIEWS)) {
				for (const kind of ["water", "air", "under"]) {
					const [eye, to] = views[kind];
					const at = await game.call(`g.testBiome(${JSON.stringify(id)}, ${eye[0]}, ${eye[2]})`);
					const [ox, oz] = [at.x - eye[0], at.z - eye[2]];
					await game.call(`[g.testNight(${views.night ?? 0.3}), g.testRun(1.6), g.testEye(${ox + eye[0]}, ${eye[1]}, ${oz + eye[2]}, ${ox + to[0]}, ${to[1]}, ${oz + to[2]}), g.testRun(0.3)]`);
					await sleep(700);
					await game.page.screenshot(`${SHOTS}/sea-${id}-${kind}.png`);
				}
				const here = await game.g(`d.biome`);
				equal(here.id, id, `${id}: the sea the pictures were taken in`);
				ctx.note(`${id}: ${JSON.stringify(here.land)}`);
			}
			// The lake as its practice opens, and the chart drawn back to show the seas found.
			await game.call(`[g.testEye(), g.testBiome("isles", 10, 10), g.testNight(0.3), g.testRun(1)]`);
			await game.dom(`(document.body.removeAttribute("data-picture"), true)`);
			await game.dom(`(window.dispatchEvent(new KeyboardEvent("keydown", { key: "m", code: "KeyM", bubbles: true })), true)`);
			await sleep(600);
			for (let n = 0; n < 9; n++) await game.dom(`(window.dispatchEvent(new KeyboardEvent("keydown", { key: "-", code: "Minus", bubbles: true })), true)`);
			await sleep(600);
			await game.page.screenshot(`${SHOTS}/sea-chart.png`);
		},
	},
];
