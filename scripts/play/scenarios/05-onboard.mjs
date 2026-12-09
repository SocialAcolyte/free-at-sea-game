/**
 * The first ten minutes, for somebody who has never played: fair weather on the first day, the premise read, a goal
 * that is the next step, hunger and a shark that teach before they cost, finds that can be seen, a field guide that
 * is filled by looking, a start screen that asks one thing at a time, a survey that is a choice, and a sea that
 * leaves a new base alone until it is an Outpost.
 */
import { atLeast, atMost, close, equal, falsy, includes, less, matches, more, truthy } from "../lib/expect.mjs";
import { seaFor, sleep, until } from "../lib/game.mjs";

/** A new world through the menus without putting the first steps away: `game.begin` skips them. */
const enter = async (game, { mode } = {}) => {
	await game.click("[data-new]");
	await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "look"`, { what: "the step that asks for a look" });
	await game.click("[data-next]");
	await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "world"`, { what: "the step that asks for the world" });
	if (mode) await game.choose("modes", mode);
	await game.click("[data-start]");
	await game.waitDom(`document.body.dataset.screen === "survey"`, { timeout: 20000, what: "the survey" });
	await game.click("[data-establish]");
	await game.waitDom(`document.body.dataset.screen === "play" && !!window.__game?.()`, { timeout: 20000, what: "the game to start" });
};
/** A new world with the first steps put away: somebody standing on the starter raft. */
const fresh = async (ctx, { mode = "Medium", site = 0, map, place, ...options } = {}) => {
	const game = await ctx.open(options);
	await game.begin({ mode, name: "Mara Voe", site, map, place });
	return game;
};
/** The weather every ten seconds of `seconds` of the game's clock, as the kinds seen. */
const skies = async (game, seconds) => {
	const seen = new Set();
	for (let t = 0; t < seconds; t += 10) {
		await game.call(`g.testRun(10, 0.1)`);
		seen.add(await game.g(`d.weather.kind`));
	}
	return [...seen];
};
const TOUR = `(() => { const el = document.querySelector("[data-tour]"); return el.hidden || getComputedStyle(el).display === "none" ? "" : el.innerText.replace(/\\s*\\n+\\s*/g, " | "); })()`;
/** Waits for the tour's line to be at step `n`, and returns the line. */
const step = (game, n, what) =>
	until(
		async () => {
			const said = await game.dom(TOUR);
			return new RegExp(`^${n} OF \\d+`, "i").test(said) ? said : false;
		},
		{ timeout: 15000, what },
	);

const SCENARIOS = [
	{
		name: "clear-first-day",
		about: "A new world is in fair weather wherever it is founded, on every site and in every climate, until its second morning; a storm asked for in the address is held instead",
		timeout: 420000,
		async run(ctx) {
			for (let site = 0; site < 6; site++) {
				const game = await fresh(ctx, { site, slot: `clear-site-${site}` });
				equal(await skies(game, 240), ["Clear"], `the weather over the first 240 s on site ${site + 1}`);
				truthy(await game.g(`d.onboard.fair`), "still the first day");
				if (site === 0) {
					// From the second morning the weather is the region's again.
					await game.call(`[g.testBody({ hunger: 100 }), g.testRun(260, 0.1)]`);
					atLeast((await game.call(`g.testClock()`)).day, 2, "the day after another 260 s");
					falsy(await game.g(`d.onboard.fair`), "the fair start is over on the second morning");
				}
				await game.close();
			}
			for (const map of ["Tropics", "High Seas", "Arctic"]) {
				for (const site of [0, 3]) {
					const game = await fresh(ctx, { map, site, place: "Open Ocean", slot: `clear-${map}-${site}` });
					equal(await skies(game, 240), ["Clear"], `the weather over the first 240 s in the ${map} on open ocean, site ${site + 1}`);
					truthy(await game.g(`d.onboard.fair`), "still the first day");
					await game.close();
				}
			}
			// A world opened with a storm asked for has one from the first second.
			const stormy = await fresh(ctx, { slot: "clear-storm", query: { weather: "storm" } });
			await stormy.waitFor(`d.weather.kind === "Storm"`, { what: "the storm that was asked for" });
			falsy(await stormy.g(`d.onboard.fair`), "and its first day is not held fair");
		},
	},
	{
		name: "premise",
		about: "A new player's first line is the premise, said once the game is up, and it stays ten seconds of being seen; what was done before its step is not asked for; each step after waits for the thing it says; and nothing of it is said over a card",
		timeout: 150000,
		query: { fast: "1" },
		async run(ctx) {
			const game = await ctx.open();
			await game.load();
			await enter(game);
			equal(await game.dom(TOUR), "", "the tour in the game's first moment");
			const premise = await until(async () => (await game.dom(TOUR)) || false, { timeout: 8000, what: "the premise" });
			matches(premise, /^1 OF 11 \| You are alone on a raft at sea\. Gather what the water gives, make tools at the workbench, and build out from the raft\./i, "the first line");
			// The view is turned while the premise is up.
			await game.page.drag(1040, 420, 1120, 420);
			await sleep(7000);
			matches(await game.dom(TOUR), /You are alone on a raft/i, "the premise, seven seconds on");
			// The view was turned under the premise: that step is passed over, and the next is to walk.
			const next = await until(
				async () => {
					const said = await game.dom(TOUR);
					return /You are alone/i.test(said) ? false : said;
				},
				{ timeout: 8000, what: "the line after the premise" },
			);
			matches(next, /^3 OF 11 \| W A S D to walk/i, "the step after the premise, the look already done");
			await game.hold("w", 500);
			matches(await step(game, 4, "the step into the sea"), /Into the sea/i, "after walking");
			// A card found is read with nothing of the tour under it, and the step is there again when it is put away.
			await game.call(`g.testBeat()`);
			await game.waitVisible("[data-incident]");
			await sleep(600);
			falsy(await game.visible("[data-tour]"), "the tour under a card");
			await game.answer(0, { click: true });
			await game.waitVisible("[data-tour]", { what: "the tour again once the card is put away" });
			matches(await game.dom(TOUR), /^4 OF 11/i, "the same step as before the card");
			await game.page.press("j");
			matches(await step(game, 5, "the step to take something"), /F takes it/i, "in the water");
			// One thing to do in each line from here: the ladder, the workbench, the tug, its helm.
			// Over the side by the tug (the colonist comes aboard looking out over the open side, where it is tied): the hull may
			// nudge the swimmer off the piece between the look and the key, so it is found and pressed for again until taken.
			await until(
				async () => {
					if ((await game.g(`Object.values(d.body.bag).reduce((a, b) => a + b, 0)`)) > 0) return true;
					await game.call(`[g.testFind("wood", "float"), g.camera.face(Math.PI, 0.05, true), g.testRun(0.1)]`);
					if (/TAKE/i.test(await game.text("[data-prompt]"))) await game.page.press("f");
					await sleep(300);
					return false;
				},
				{ timeout: 15000, what: "a piece of driftwood taken" },
			);
			matches(await step(game, 6, "the ladder's step"), /^6 OF 11 \| Swim to the ladder\. E climbs it\. \| SKIP$/i, "the ladder has a line of its own");
			await game.call(`g.testSwim(false)`);
			matches(await step(game, 7, "the workbench's step"), /^7 OF 11 \| At the workbench, K makes the first thing you can\. \| SKIP$/i, "the workbench has a line of its own");
			// The first thing made moves it on to the tug.
			await game.call(`[g.testGive("shell", 2), g.testGive("wood", 1), g.testGo("bench")]`);
			await until(async () => /MAKE/i.test(await game.text("[data-prompt]")), { what: "Make to be offered at the workbench" });
			await game.page.press("k");
			matches(await step(game, 8, "the tug's step"), /E calls your boat/i, "with the first thing made");
			// Skipped, the steps are not said again to the same player.
			await game.click("[data-tour-skip]");
			equal(await game.dom(TOUR), "", "the tour once skipped");
			truthy(await game.dom(`JSON.parse(localStorage.getItem("free-at-sea:prefs:1")).walked`), "and it is remembered as walked");
		},
	},
	{
		name: "first-goals",
		about: "The goal line says one thing: in the first hour, its next step, counted as it is done, with no list of goals under it; each step done brings the next on, and once the base is an Outpost the line is the next tier's needs",
		async run(ctx) {
			const game = await fresh(ctx);
			matches(await game.waitText("[data-goals]", /FIRST STEPS/i), /^FIRST STEPS \| TAKE 3 THINGS · 0 \/ 3$/i, "the line at the founding: the first step, and only that");
			equal(await game.text("[data-todo]"), "", "no list of goals under it");
			includes((await game.call(`g.explain("tier")`)).lines.join(" | "), "Cells 20 / 50 | To do: Machines 3 / 7", "what Outpost takes is in the tier's own account: thirty cells and four machines more than a new base starts with");
			const needs = Object.fromEntries((await game.g(`d.tier.next.items`)).map((item) => [item.label.split(" ")[0], item.done]));
			equal([needs.Cells, needs.Machines, needs.Renown], [false, false, false], "a new starter raft has neither the cells of deck, the machines nor the Renown Outpost takes");
			// Three things taken: the step is done, paid in Renown, and the next is the first tool.
			await game.call(`g.testCount("gathered", 3)`);
			matches(await game.waitText("[data-goals]", /FIRST TOOL/i), /^FIRST STEPS \| MAKE THE FIRST TOOL · 0 \/ 1$/i, "the next step");
			// The knife made is the first tool, and a meal is next.
			await game.call(`[g.testGive("shell", 2), g.testGive("wood", 1), g.testGo("bench")]`);
			await until(async () => /MAKE/i.test(await game.text("[data-prompt]")), { what: "Make to be offered at the workbench" });
			await game.page.press("k");
			await game.waitFor(`d.living.owned.includes("knife")`, { what: "the knife to be made" });
			matches(await game.waitText("[data-goals]", /EAT A FISH/i), /^FIRST STEPS \| EAT A FISH · 0 \/ 1$/i, "the step after the tool");
			atLeast(await game.g(`d.renown.total`), 3, "the steps done gave their Renown");
			equal(await game.text("[data-todo]"), "", "and still no list under the line");
			// An Outpost is past the first steps: the line is what Hamlet takes.
			equal(await game.call(`g.testTier(1)`), "Outpost", "the base is put at Outpost");
			matches(await game.waitText("[data-goals]", /TO HAMLET/i), /RESIDENTS \d+ \/ 5/i, "the next tier's needs");
		},
	},
	{
		name: "easy-idle",
		about: "The world step says what Easy means for the body and for the town; on Easy hunger comes on at 0.6 of the pace, the first day never goes under hungry, and somebody who only stands on the raft is alive at 600 s",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.load();
			await game.click("[data-new]");
			await game.click("[data-next]");
			await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "world"`, { what: "the world step" });
			await game.choose("modes", "Easy");
			const lines = await game.text("[data-world-about]");
			matches(
				lines,
				/DIFFICULTY · EASY \| 3 LIVES · ONE BACK EACH DAWN \| A FISH LASTS 88 S · FED LASTS 350 S \| A SHARK COMES AFTER 139 S IN OPEN WATER · THE FIRST ONLY CIRCLES \| A LOST LIFE TAKES 50% OF THE BAG · THE LAST TAKES ALL OF IT \| PRICES ×[\d.]+ · INCOME ×[\d.]+/i,
				"Easy, as it is told",
			);
			falsy(/START WITH \d+ CREDITS/i.test(lines), `a purse to start with is promised (${lines})`);
			await game.close();

			const idle = await fresh(ctx, { mode: "Easy", slot: "easy-idle-play" });
			const log = [];
			for (let t = 20; t <= 600; t += 20) {
				await idle.call(`g.testRun(20, 0.1)`);
				const s = await idle.g(`({ lives: d.body.lives, hunger: d.body.hunger, fading: d.body.fading, day: g.testClock().day })`);
				if (t % 120 === 0) log.push(`${t} s: day ${s.day}, fed ${Math.round(s.hunger)}, ${s.lives} lives`);
				if (s.day < 2) atLeast(s.hunger, 20, `Fed on the first day, at ${t} s`);
				if (t === 200) close(s.hunger, 100 - (200 * 100 * 0.6) / 210, 3, "Fed after 200 s on Easy");
				falsy(s.fading, `a life being lost at ${t} s`);
				more(s.lives, 0, `lives at ${t} s`);
			}
			ctx.note(log.join(" · "));
			// A life lost is back at dawn, on Easy.
			await idle.call(`[g.testBody({ lives: 1, hunger: 100 }), g.testNight(0.98), g.testRun(12, 0.1)]`);
			await idle.waitFor(`d.body.lives === 2`, { what: "a life back at dawn" });
		},
	},
	{
		name: "first-shark",
		about: "The first shark of a save comes in under the ring, bumps and goes: no life lost and nothing taken from the bag. The second is real",
		timeout: 120000,
		async run(ctx) {
			const game = await fresh(ctx);
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testGive("shell", 4), g.testSwim(true), g.testRun(0.3)]`);
			equal(await game.g(`[d.onboard.taught, d.body.lives, d.body.carried]`), [false, 3, 4], "before any shark");
			const hunt = async () => {
				await game.call(`g.testShark()`);
				const seen = { ring: false, modes: new Set() };
				for (let k = 0; k < 400; k++) {
					await game.call(`g.testRun(0.1)`);
					const s = await game.g(`({ mode: d.shark.mode, cue: !!d.fight.cue })`);
					seen.modes.add(s.mode);
					seen.ring ||= s.cue;
					if (seen.modes.has("charge") && (s.mode === "away" || s.mode === "none")) break;
				}
				return seen;
			};
			const first = await hunt();
			truthy(first.ring, "the ring came up for the first shark");
			truthy(first.modes.has("circle") && first.modes.has("warn") && first.modes.has("charge"), `it circled, closed and came in (${[...first.modes]})`);
			await game.waitFor(`d.onboard.taught`, { what: "the lesson to be had" });
			const after = await game.g(`({ lives: d.body.lives, wet: d.swimmer.wet, carried: d.body.carried, card: d.story.telling ?? null })`);
			equal([after.lives, after.wet, after.carried], [3, true, 4], "lives, still in the water, and the bag, after the first shark");
			equal(after.card, null, "no card is put up about it");
			matches(await game.text("[data-news]"), /BUMPED YOU AND TURNED AWAY/i, "what the first shark did");
			const second = await hunt();
			truthy(second.modes.has("charge"), "the second shark came in");
			await game.waitFor(`d.body.lives === 2`, { timeout: 20000, what: "the second shark to take a life" });
			await game.waitFor(`!d.body.fading`, { timeout: 12000, what: "to come round" });
			equal(await game.g(`d.body.carried`), 2, "a life before the last costs half the bag");
			// A save from before knew sharks already: no lesson is owed.
			await game.reload();
			await game.resume();
			truthy(await game.g(`d.onboard.taught`), "the lesson stays had");
		},
	},
	{
		name: "first-wood",
		about: "A new save has three pieces of driftwood within 10 m of the ladder, a gull over each and one sitting on it; scrap and shells glint near the eye; a line through a hull reads round the raft; following the line, something is in the bag within 45 s",
		timeout: 150000,
		query: { fast: "1" },
		async run(ctx) {
			const game = await fresh(ctx);
			await game.call(`[g.setWeather("Clear"), g.testRun(0.3)]`);
			const laid = await game.g(`({ flotsam: d.marks.flotsam, gulls: d.marks.gulls, sitting: d.marks.sitting, drift: d.drift, box: g.testAfloat().kit })`);
			equal(laid.flotsam.length, 3, "pieces of driftwood laid for a new save");
			// The starter raft: the box round its parts' middles, a cell's half wider all round. Its open edge is to -z.
			const half = 0.0625;
			const [x0, z0, x1, z1] = [laid.box[0] - half, laid.box[1] - half, laid.box[2] + half, laid.box[3] + half];
			const foot = { x: (x0 + x1) / 2, z: z0 };
			const inRaft = (x, z, by) => x > x0 - by && x < x1 + by && z > z0 - by && z < z1 + by;
			for (const piece of laid.flotsam) {
				truthy(piece.there, "the piece is there to take");
				atMost(Math.hypot(piece.x - foot.x, piece.z - foot.z) * 12, 10, "metres from the raft's open edge to a piece");
				falsy(inRaft(piece.x, piece.z, 0.1), "clear of the raft");
				truthy(
					laid.gulls.some((gull) => gull.item === "wood" && Math.hypot(gull.x - laid.drift.x - piece.x, gull.z - laid.drift.z - piece.z) < 0.05),
					"a gull over the piece",
				);
			}
			atLeast(laid.sitting, 3, "gulls sitting on the driftwood");

			// The line points round the raft, never through it.
			const through = (from, to, by) => {
				const far = Math.hypot(to.x - from.x, to.z - from.z);
				for (let d = 0.1; d < far - 0.2; d += 0.02) if (inRaft(from.x + ((to.x - from.x) / far) * d, from.z + ((to.z - from.z) / far) * d, by)) return true;
				return false;
			};
			let round = 0;
			let straight = 0;
			// From all round the raft, just off it, at the surface.
			const middle = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
			const spots = Array.from({ length: 16 }, (_, k) => ({ x: middle.x + 0.55 * Math.cos(k * 0.393 + 0.2), z: middle.z + 0.55 * Math.sin(k * 0.393 + 0.2) })).filter((at) => !inRaft(at.x, at.z, 0.12));
			for (const at of spots) {
				await game.call(`[g.testSwimAt(${at.x}, -0.1, ${at.z}), g.testRun(0.1)]`);
				const s = await game.g(`({ hint: d.swimmer.hint, x: d.me.x, z: d.me.z })`);
				const metres = Number(/· (\d+) m/.exec(s.hint)?.[1] ?? 0);
				// Which thing it points at is the nearest: when that is one of the pieces, whether a hull is in the way is known.
				const nearest = laid.flotsam.map((p) => ({ p, d: Math.hypot(p.x - s.x, p.z - s.z) })).sort((a, b) => a.d - b.d)[0];
				if (!/^Driftwood/.test(s.hint) || Math.abs(nearest.d * 12 - metres) > 1.5) continue;
				// Where the line only grazes a hull, either reading will do.
				const [inside, clear] = [through(s, nearest.p, -0.03), !through(s, nearest.p, 0.08)];
				if (inside) truthy(/round the base/.test(s.hint), `"${s.hint}" with the raft in the way`);
				if (clear) falsy(/round the base/.test(s.hint), `"${s.hint}" with open water all the way`);
				round += inside ? 1 : 0;
				straight += clear ? 1 : 0;
			}
			atLeast(straight, 1, "times the line read a plain bearing over open water");
			atLeast(round, 1, "times the line read round the base with the raft in the way");

			// Scrap and shells near the eye glint; far off they do not.
			await game.call(`[g.testFind("shell", "bed"), g.testRun(0.3)]`);
			let glints = 0;
			let bright = 0;
			for (let k = 0; k < 30; k++) {
				await game.call(`g.testRun(0.15)`);
				const m = await game.g(`d.marks`);
				glints = Math.max(glints, m.glints);
				bright = Math.max(bright, m.bright.length);
			}
			atLeast(bright, 1, "scrap or shells near enough to glint");
			atLeast(glints, 1, "glints drawn in four and a half seconds beside a shell");

			// A newcomer on the raft: over the rail, then whatever the line says.
			await game.call(`g.testSwim(false)`);
			await sleep(300);
			const before = await game.g(`d.body.carried`);
			const began = Date.now();
			await game.page.press("j");
			await game.waitFor(`d.swimmer.wet && !d.swimmer.moving`, { what: "to be in the water" });
			while (Date.now() - began < 45000) {
				const s = await game.g(`({ hint: d.swimmer.hint, carried: d.body.carried })`);
				if (s.carried > before) break;
				if (/TAKE/i.test(await game.text("[data-prompt]"))) {
					await game.page.press("f");
					await sleep(400);
					continue;
				}
				// Round a hull or straight at it, the last word is the way to turn.
				const hint = s.hint.toLowerCase();
				if (hint.includes("behind")) await game.page.drag(300, 400, 900, 400, 10);
				else if (hint.includes("left")) await game.page.drag(640, 400, 520, 400);
				else if (hint.includes("right")) await game.page.drag(640, 400, 760, 400);
				else {
					await game.hold("w", 500);
					await game.page.press("f");
				}
				await sleep(120);
			}
			const took = (Date.now() - began) / 1000;
			more(await game.g(`d.body.carried`), before, "things in the bag after following the line for 45 s");
			ctx.note(`a first thing in hand ${took.toFixed(0)} s after going over the rail`);
		},
	},
	{
		name: "field-guide",
		about: "An animal is entered in the Field Guide only when it is in the view, within 25 m and no card is up, and its name is said beside it, not on the news line",
		timeout: 120000,
		query: { fast: "1" },
		async run(ctx) {
			const game = await fresh(ctx);
			// Under a card nothing is entered, whatever swims past.
			await game.call(`g.testBeat()`);
			await game.waitFor(`d.story.telling`, { what: "a card to be up" });
			const eye0 = await game.g(`({ x: d.swimmer.eye.x + d.drift.x, z: d.swimmer.eye.z + d.drift.z })`);
			await game.call(`[g.testLife("ball", ${eye0.x + 1}, ${eye0.z + 0.5}), g.testRun(6)]`);
			equal(await game.g(`d.onboard.guide`), [], "entries made under a card");
			await game.answer(0);
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.2)]`);
			const out = async () => {
				const home = await game.g(`({ x: d.swimmer.eye.x, z: d.swimmer.eye.z, dx: d.drift.x, dz: d.drift.z })`);
				for (let a = 0; a < 6.3; a += 0.5) {
					const [x, z] = [home.x + Math.cos(a) * 14, home.z + Math.sin(a) * 14];
					if (await game.call(`[0, 1, 2, 3, 4, 5].every((k) => g.testGround(${x + home.dx} + Math.cos(k) * 4, ${z + home.dz} + Math.sin(k) * 4) === null)`)) return { x, z };
				}
				throw new Error("no open water about the town");
			};
			const at = await out();
			await game.call(`[g.testSwimAt(${at.x}, -0.5, ${at.z}), g.testRun(0.3)]`);
			const before = await game.g(`d.onboard.guide`);
			const me = await game.g(`({ x: d.swimmer.eye.x + d.drift.x, z: d.swimmer.eye.z + d.drift.z })`);
			const settle = async (heading) => {
				await game.call(`g.testTip(${heading}, 0.1)`);
				// Frames drawn, so the view is the one just set; then a few looks.
				await sleep(400);
				for (let k = 0; k < 4; k++) {
					await game.call(`g.testRun(1.1)`);
					await sleep(120);
				}
			};
			// A whale shark 60 m off, dead ahead: too far.
			const far = await game.call(`g.testLife("whaleshark", ${me.x + 5}, ${me.z})`);
			await settle(0);
			falsy((await game.g(`d.onboard.guide`)).includes("whaleshark"), "a whale shark 60 m off, in the view");
			// Barracuda 18 m off, behind the eye: near, not seen.
			await game.call(`g.testLife("barracuda", ${me.x - 1.5}, ${me.z})`);
			await settle(0);
			falsy((await game.g(`d.onboard.guide`)).includes("barracuda"), "barracuda 18 m behind the eye");
			// Turned to face them: entered, and named beside them.
			await game.call(`g.testTip(${Math.PI}, 0.1)`);
			await sleep(400);
			let named = "";
			for (let k = 0; k < 12 && !named; k++) {
				await game.call(`g.testRun(0.6)`);
				named = await game.dom(`[...document.querySelectorAll("[data-floats] span")].map((span) => span.textContent).find((text) => /barracuda/i.test(text)) ?? ""`);
			}
			truthy((await game.g(`d.onboard.guide`)).includes("barracuda"), `barracuda 18 m off, faced (the guide has ${await game.g(`d.onboard.guide`)}, and had ${before})`);
			matches(named, /barracuda/i, "the name said beside the animal");
			falsy(/FIELD GUIDE/i.test(await game.text("[data-news]")), `the news line (${await game.text("[data-news]")})`);
			truthy(
				(await game.call(`g.journal()`)).found.some((each) => each.id === "guide:barracuda"),
				"the entry is in the Journal",
			);
			atLeast(await game.g(`d.renown.total`), 5, "and the entry gave its Renown");
			ctx.note(`whale shark group ${far} left unentered at 60 m; barracuda entered at 18 m once faced`);
		},
	},
	{
		name: "start-flow",
		about: "The first screen is New World alone, and with a save Continue, its line and Other worlds; the look is chosen on its own step, with the figure standing on the raft behind",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.load();
			const first = async () =>
				game.dom(`[...document.querySelectorAll('[data-step-of="start"] *')].filter((el) => el.children.length === 0 && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden" && el.textContent.trim()).map((el) => el.textContent.trim())`);
			equal(await first(), ["Lake", "New World"], "what the first screen offers a new player: practice on the lake first, or a world");
			await game.click("[data-new]");
			await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "look"`, { what: "the step that asks for a look" });
			equal(await game.dom(`document.querySelectorAll('[data-looks] button').length`), 14, "looks to choose from");
			await until(async () => (await game.dom(`window.__stage.debug().shown`)) >= 1, { what: "the view to come to the figure" });
			const stood = await game.dom(`window.__stage.debug()`);
			equal([stood.on, stood.look, Array.isArray(stood.figure)], [true, "deckhand", true], "the figure on the raft");
			// On the canvas, in the upper half of the picture.
			const where = await game.dom(`(() => { const s = window.__scene; const v = s.camera.position.clone().set(...window.__stage.debug().figure).project(s.camera); return { x: v.x, y: v.y, z: v.z }; })()`);
			truthy(where.z < 1 && Math.abs(where.x) < 0.3 && where.y > -0.2 && where.y < 0.6, `where the figure stands in the view (${JSON.stringify(where)})`);
			await game.click("[data-looks] button:nth-of-type(4)");
			const worn = (await game.dom(`window.__stage.debug()`)).look;
			truthy(worn && worn !== "deckhand", `the figure wears the look picked (${worn})`);
			equal(await game.dom(`JSON.parse(localStorage.getItem("free-at-sea:prefs:1")).skin`), worn, "and it is the look that is kept");
			await game.dom(`(() => { const input = document.querySelector("[data-name]"); input.value = "Mara Voe"; input.dispatchEvent(new Event("input")); })()`);
			await game.click("[data-next]");
			await until(async () => (await game.dom(`window.__stage.debug().shown`)) === 0, { what: "the view to go back from the figure" });
			await game.click("[data-start]");
			await game.waitDom(`document.body.dataset.screen === "survey"`, { what: "the survey" });
			await game.click("[data-establish]");
			await game.started();
			equal(await game.g(`d.body.name`), "Mara Voe", "the name given is the player's");
			await game.reload();
			const again = await first();
			equal(again.slice(0, 3), ["New World", "Continue", "Lake"], "the first screen with a save");
			matches(again[3], /^Mara Voe · Day 1 · Raft/, "the saved line");
			equal(again.slice(4, 5), ["Other worlds"], "the worlds, once there is one");
			equal(again.filter((text) => /^new world$/i.test(text)).length, 1, "things called New World");
			equal(again.filter((text) => /character|deckhand/i.test(text)).length, 0, "the look on the first screen");
		},
	},
	{
		name: "survey",
		about: "With land in sight the survey is the island, the wreck and the shelter, in metres; on open ocean it is what a town makes there and opens on the best site all round, and no site is as good as another in everything and better in something",
		timeout: 120000,
		async run(ctx) {
			const rows = (game) =>
				game.dom(
					`[...document.querySelectorAll("[data-sites] [data-site]")].map((row) => ({ pressed: row.getAttribute("aria-pressed") === "true", cells: [...row.querySelectorAll(".cell b")].map((b) => b.textContent), best: [...row.querySelectorAll(".cell")].map((cell) => cell.hasAttribute("data-best")) }))`,
				);
			const head = (game) => game.dom(`[...document.querySelectorAll("[data-sites] .head span")].map((span) => span.textContent).filter(Boolean)`);
			const survey = async (game, place) => {
				await game.load();
				await game.click("[data-new]");
				await game.click("[data-next]");
				await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "world"`, { what: "the world step" });
				if (place) await game.choose("seas", seaFor(place));
				await game.click("[data-start]");
				await game.waitDom(`document.body.dataset.screen === "survey"`, { timeout: 20000, what: "the survey" });
			};
			const game = await ctx.open();
			await survey(game);
			equal(await head(game), ["Island", "Wreck", "Shelter"], "the columns among the islands");
			const afoot = await rows(game);
			atLeast(afoot.length, 3, "sites surveyed");
			for (const row of afoot) truthy(/^\d+ m$/.test(row.cells[0]) && /^\d+ m$/.test(row.cells[1]) && /^[1-5]$/.test(row.cells[2]), `a row reads in metres and a rating (${row.cells})`);
			equal(afoot.filter((row) => row.pressed).length, 1, "one site chosen to begin with");
			for (let c = 0; c < 3; c++)
				truthy(
					afoot.some((row) => row.best[c]),
					`somebody leads column ${c + 1} among the islands`,
				);
			matches(await game.text("[data-site-about]"), /ISLAND \d+ M OFF \| WRECK \d+ M DOWN · \d+ M OFF \| WAVES/i, "the chosen site, as it is read on foot");
			await game.close();

			const ocean = await ctx.open({ slot: "survey-ocean" });
			await survey(ocean, "Open Ocean");
			equal(await head(ocean), ["Fish", "Ore", "Soil", "Shelter"], "the columns on open ocean");
			const sites = (await rows(ocean)).map((row) => ({ ...row, v: row.cells.map(Number) }));
			atLeast(sites.length, 4, "sites surveyed on open ocean");
			for (const a of sites) for (const b of sites) falsy(a !== b && a.v.every((v, c) => v >= b.v[c]) && a.v.some((v, c) => v > b.v[c]), `site ${a.v} is as good as ${b.v} in everything and better in something`);
			for (let c = 0; c < 4; c++)
				truthy(
					sites.some((site) => site.best[c]),
					`somebody leads column ${c + 1}`,
				);
			const sums = sites.map((site) => site.v.reduce((sum, v) => sum + v, 0));
			equal(sums[sites.findIndex((site) => site.pressed)], Math.max(...sums), `the site the survey opens on is the best all round (${sums})`);
			matches(await ocean.text("[data-site-about]"), /FISH ×[\d.]+ · ORE ×[\d.]+ · SOIL ×[\d.]+ \| WAVES ×[\d.]+/i, "the chosen site, as a town reads it");
			ctx.note(`open ocean: ${sites.map((site) => site.v.join("")).join(" ")}, opens on site ${sites.findIndex((site) => site.pressed) + 1}`);
		},
	},
	{
		name: "first-wave",
		about: "A new world is the Islands unless another place is picked; the sea leaves a Raft alone, the first wave is a day after Outpost at the soonest, and it is seen coming before it breaks; the radio tells of a wave only with a mast up",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.load();
			await game.click("[data-new]");
			await game.click("[data-next]");
			await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "world"`, { what: "the world step" });
			equal(await game.dom(`document.querySelector('[data-seas] [aria-checked="true"]').textContent`), "Coral Isles", "the sea a world is in unless another is picked");
			await game.click("[data-start]");
			await game.waitDom(`document.body.dataset.screen === "survey"`, { timeout: 20000, what: "the survey" });
			await game.click("[data-establish]");
			await game.started();
			close(await game.g(`d.onboard.zoom`), 1, 0.02, "the view is not held close on the raft");

			// A Raft is left alone however long it stays one: a day and a half on, nothing has come.
			await game.call(`[g.testBody({ hunger: 100 }), g.testRun(320, 0.1)]`);
			equal(await game.g(`[d.tier.n, d.onboard.wave, d.onboard.surge]`), [0, null, 0], "no wave over a Raft after 320 s");
			falsy(/TIDAL WAVE/i.test(await game.text("[data-news]")), "and no news of one");

			// At Outpost the sea leaves the town alone for a day; then a wave is seen coming before it breaks.
			const t0 = await game.g(`d.time`);
			equal(await game.call(`g.testTier(1)`), "Outpost", "the base is put at Outpost");
			atLeast((await game.g(`d.onboard.nextDisaster`)) - t0, 209, "seconds from Outpost to the first wave, at the soonest");
			await game.call(`[g.testBody({ hunger: 100 }), g.testRun(150), 0]`);
			equal(await game.g(`[d.onboard.wave, d.onboard.surge]`), [null, 0], "no wave 150 s after Outpost");
			// Brought on: the front is out on the water, coming in, for twenty-four seconds before anything breaks.
			for (let k = 0; k < 6 && !(await game.g(`d.onboard.wave`)); k++) await game.call(`[g.testDisaster(), g.testRun(0.2)]`);
			const sighted = await game.g(`({ wave: d.onboard.wave, surge: d.onboard.surge })`);
			truthy(sighted.wave?.shown, "the wave's front is drawn");
			more(sighted.wave.off, 35, "how far off the front is when first seen");
			equal(sighted.surge, 0, "nothing has broken yet");
			// No radio mast on the starter raft: nobody tells of it.
			falsy(/TIDAL WAVE/i.test(await game.text("[data-news]")), "no news of it without a mast");
			await game.call(`g.testRun(10)`);
			const coming = await game.g(`d.onboard`);
			less(coming.wave.off, sighted.wave.off - 14, "the front ten seconds on");
			equal(coming.surge, 0, "still nothing has broken");
			await game.call(`g.testRun(14.5)`);
			more(await game.g(`d.onboard.surge`), 0, "the wave breaks when the front reaches the town");
			// A radio mast up on the raft, under open sky: the next wave is heard of as it rises.
			await game.call(`[g.testBody({ hunger: 100 }), g.testRun(50)]`);
			await game.waitFor(`!d.onboard.wave`, { what: "the first wave to have gone by" });
			equal(await game.lay([[-1, -1, -1, "mast"]]), 1, "a radio mast on the starter raft");
			for (let k = 0; k < 6 && !(await game.g(`d.onboard.wave`)); k++) await game.call(`[g.testDisaster(), g.testRun(0.2)]`);
			truthy((await game.g(`d.onboard.wave`))?.shown, "the next wave's front is drawn");
			matches(await game.text("[data-news]"), /TIDAL WAVE ON THE HORIZON/i, "the radio's news of it");
		},
	},
];

// On the survey as it is now, whatever the suite's other scenarios were written on.
export default SCENARIOS.map((scenario) => ({ ...scenario, query: { survey: "2", ...scenario.query } }));
