/**
 * The first ten minutes, for somebody who has never played: fair weather on the first day, the premise read, a goal
 * that is the next step, hunger and a shark that teach before they cost, finds that can be seen, a field guide that
 * is filled by looking, levels that are earned, a start screen that asks one thing at a time, a survey that is a
 * choice, and a Mayor's first rank that asks for what the first steps teach.
 */
import { atLeast, atMost, close, equal, falsy, includes, less, matches, more, truthy } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

/** A new world through the menus without putting the first steps away: `game.begin` skips them. */
const enter = async (game, play, { mode } = {}) => {
	await game.click("[data-new]");
	await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "who"`, { what: "the who-you-are step" });
	await game.choose("plays", play);
	for (const step of play === "Mayor" ? ["world", "rule", "mode"] : ["mode"]) {
		await game.click("[data-next]");
		await game.waitDom(`document.querySelector("[data-menu]").dataset.step === ${JSON.stringify(step)}`, { what: `the ${step} step` });
	}
	if (mode) await game.choose("modes", mode);
	await game.click("[data-start]");
	await game.waitDom(`document.body.dataset.screen === "survey"`, { what: "the survey" });
	await game.click("[data-establish]");
	await game.waitDom(`document.body.dataset.screen === "play" && !!window.__game?.()`, { timeout: 20000, what: "the game to start" });
};
/** A new Colonist with the opening told and the first steps put away. */
const colonist = async (ctx, { mode = "Medium", site = 0, ...options } = {}) => {
	const game = await ctx.open(options);
	await game.begin({ play: "Colonist", mode, name: "Mara Voe", site });
	await game.call(`g.testOpening(true)`);
	await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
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

const SCENARIOS = [
	{
		name: "clear-first-day",
		about: "A new world is in fair weather wherever it is founded: a Colonist's for the first 240 s on every site, a Mayor's in every climate until Colony; a weather chosen on the start screen is held instead",
		timeout: 420000,
		async run(ctx) {
			for (let site = 0; site < 6; site++) {
				const game = await colonist(ctx, { site, slot: `clear-colonist-${site}` });
				equal(await skies(game, 240), ["Clear"], `the weather over a Colonist's first 240 s on site ${site + 1}`);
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
					const game = await ctx.open({ slot: `clear-mayor-${map}-${site}` });
					await game.begin({ play: "Mayor", map, site });
					equal(await skies(game, 240), ["Clear"], `the weather over a Mayor's first 240 s in the ${map}, site ${site + 1}`);
					if (site === 0) {
						await game.call(`g.testRank(1)`);
						falsy(await game.g(`d.onboard.fair`), "the fair start is over at Colony");
					}
					await game.close();
				}
			}
			// A Mayor who asked for a storm on the start screen has one from the first second.
			const stormy = await ctx.open({ slot: "clear-storm" });
			await stormy.begin({ play: "Mayor", weather: "Storm" });
			await stormy.waitFor(`d.weather.kind === "Storm"`, { what: "the storm that was chosen" });
		},
	},
	{
		name: "premise",
		about: "A Colonist's first line is said when the opening has been told, and stays ten seconds of being seen; what was done before its step is not asked for; a Mayor's first line waits for Otto's card",
		timeout: 150000,
		query: { fast: "1" },
		async run(ctx) {
			const game = await ctx.open();
			await game.load();
			await enter(game, "Colonist");
			// Four cards, and nothing of the tour under them. The view is turned while the third is up.
			for (let n = 0; n < 4; n++) {
				await game.waitFor(`d.saga.telling && d.saga.kind === "opening"`, { timeout: 20000, what: `opening card ${n + 1}` });
				await game.waitVisible("[data-incident]");
				await sleep(900);
				equal(await game.dom(TOUR), "", `the tour under opening card ${n + 1}`);
				if (n === 2) await game.page.drag(1040, 420, 1120, 420);
				await game.answer(0, { click: true });
			}
			const premise = await until(async () => (await game.dom(TOUR)) || false, { timeout: 8000, what: "the premise, once the opening is told" });
			matches(premise, /1 OF 10 \| You are alone on a quay at sea\. Gather what the water gives, make tools at the workbench, build a town of floating decks, and be found\./i, "the first line");
			await sleep(7000);
			matches(await game.dom(TOUR), /You are alone on a quay/i, "the premise, seven seconds on");
			// The view was turned under a card: that step is passed over, and the next is to walk.
			const next = await until(
				async () => {
					const said = await game.dom(TOUR);
					return /You are alone/i.test(said) ? false : said;
				},
				{ timeout: 8000, what: "the line after the premise" },
			);
			matches(next, /3 OF 10 \| W A S D to walk/i, "the step after the premise, the look already done");
			await game.hold("w", 500);
			matches(
				await until(
					async () => {
						const said = await game.dom(TOUR);
						return /4 OF 10/.test(said) ? said : false;
					},
					{ what: "the step into the sea" },
				),
				/Into the sea/i,
				"after walking",
			);
			await game.page.press("j");
			matches(
				await until(
					async () => {
						const said = await game.dom(TOUR);
						return /5 OF 10/.test(said) ? said : false;
					},
					{ what: "the step to take something" },
				),
				/F takes it/i,
				"in the water",
			);
			// One thing to do in each line from here: the ladder, the workbench, the tug, its helm.
			await game.call(`[g.testFind("wood", "float"), g.camera.face(Math.PI)]`);
			await until(async () => /TAKE/i.test(await game.text("[data-prompt]")), { what: "Take to be offered" });
			await game.page.press("f");
			equal(
				await until(
					async () => {
						const said = await game.dom(TOUR);
						return /6 OF 10/.test(said) ? said : false;
					},
					{ what: "the ladder's step" },
				),
				"6 OF 10 | Swim to the ladder. E climbs it. | SKIP",
				"the ladder has a line of its own",
			);
			await game.call(`g.testSwim(false)`);
			equal(
				await until(
					async () => {
						const said = await game.dom(TOUR);
						return /7 OF 10/.test(said) ? said : false;
					},
					{ what: "the workbench's step" },
				),
				"7 OF 10 | At the workbench, K makes the first thing you can. | SKIP",
				"the workbench has a line of its own",
			);
			await game.close();

			// A Mayor: the first line is not said under Otto's card.
			const mayor = await ctx.open({ slot: "premise-mayor" });
			await mayor.load();
			await enter(mayor, "Mayor");
			await until(() => mayor.card(), { timeout: 15000, what: "Otto's card" });
			await sleep(3500);
			equal(await mayor.dom(TOUR), "", "the tour under Otto's card");
			await mayor.answer(0, { click: true });
			matches(await until(async () => (await mayor.dom(TOUR)) || false, { timeout: 8000, what: "a Mayor's first line" }), /1 OF 11 \| Drag to turn the view/i, "a Mayor's first line, after the card");
		},
	},
	{
		name: "act-line",
		about: "The line under a Colonist's readouts is the act's next things as label have / need; the ending's five counts are in the Journal until the third act; the standing goals open with the first hour",
		async run(ctx) {
			const game = await colonist(ctx);
			const line = await game.waitText("[data-goals]", /THE WRECK/i);
			matches(line, /^COLONIST · MARA VOE · THE WRECK \| DRIFTWOOD 0 \/ 1 \| SHELLS 0 \/ 2 \| SHELL KNIFE$/i, "the first act's line");
			falsy(/\/ (100|60|40|30)\b|TO BE FOUND/i.test(line), `the ending's counts in the first act (${line})`);
			equal((await game.call(`g.journal()`)).ending, ["Level 1 / 100", "People 0 / 60", "Platforms 2 / 40", "Bases 1 / 2", "Nights 0 / 30"], "the ending's counts, in the Journal");
			await game.page.press("u");
			includes(await game.waitText("[data-journal-list]", /TO BE FOUND/i), "Nights 0 / 30", "the Journal's list");
			await game.page.press("Escape");
			matches(await game.waitText("[data-todo]", /TAKE 3 THINGS/i), /TAKE 3 THINGS \| 0 OF 3 \| MAKE THE FIRST TOOL \| 0 OF 1 \| EAT A FISH \| 0 OF 1/i, "the first hour's goals");
			// What the knife takes is counted as it is gathered, and the knife made moves the line on.
			await game.call(`[g.testGive("shell", 2), g.testGive("wood", 1)]`);
			matches(await game.waitText("[data-goals]", /SHELLS 2 \/ 2/i), /DRIFTWOOD 1 \/ 1 \| SHELLS 2 \/ 2 \| SHELL KNIFE$/i, "with the shells and the wood in the bag");
			await game.call(`g.testGo("bench")`);
			await until(async () => /MAKE/i.test(await game.text("[data-prompt]")), { what: "Make to be offered at the workbench" });
			await game.page.press("k");
			await game.waitFor(`d.living.owned.includes("knife")`, { what: "the knife to be made" });
			matches(await game.waitText("[data-goals]", /NIGHTS/i), /THE WRECK \| NIGHTS 0 \/ 1 \| PEOPLE 0 \/ 1$/i, "the line once the knife is made");
			await game.waitText("[data-todo]", /SLEEP AFLOAT/i);
			falsy(/MAKE THE FIRST TOOL/i.test(await game.text("[data-todo]")), "the tool's goal, once it is made");
			// A card does not come over somebody building: it waits until they have stopped.
			await game.call(`[g.testFreeBuild(), g.pickBlock(1)]`);
			truthy(await game.call(`g.building()`), "a part in hand");
			await game.call(`[g.testSwim(true), g.testRun(0.5)]`);
			await game.page.press("j").catch(() => {});
			await game.call(`[g.testSwim(false), g.testRun(0.2)]`);
			if (!(await game.g(`d.body.firsts.includes("dive")`))) {
				await game.call(`g.pickBlock(1)`);
				await game.page.press("j");
				await game.waitFor(`d.swimmer.wet && !d.swimmer.moving && d.body.firsts.includes("dive")`, { what: "the first time in the water" });
				await game.call(`[g.testSwim(false), g.pickBlock(1)]`);
			}
			// A part set down this moment: the card that is due waits while they are at it, and comes once they have stopped (a part merely held in the hand, as one now always may be, keeps no card away).
			const cell = (await game.call(`g.testBlocks()`)).at;
			equal(await game.call(`g.builder.place([${cell[0] + 3}, 0, ${cell[2]}], { id: "floor", style: 0, colour: 0, turn: 0, pass: false }, true)`), "", "a deck set down");
			await game.call(`g.testRun(4)`);
			equal(await game.g(`[d.saga.telling, !!g.building()]`), [null, true], "the card that is due, in the middle of building");
			await game.waitFor(`d.saga.telling === "dive"`, { timeout: 15000, what: "the card, once the building has stopped" });
			truthy(await game.call(`g.building()`), "the part still in hand");
		},
	},
	{
		name: "easy-idle",
		about: "The difficulty step tells a Colonist their own difficulty; on Easy hunger comes on at 0.6 of the pace, the first day never goes under hungry, and somebody who only stands on the quay is alive at 600 s",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.load();
			await game.click("[data-new]");
			await game.choose("plays", "Colonist");
			await game.click("[data-next]");
			await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "mode"`, { what: "the difficulty step" });
			await game.choose("modes", "Easy");
			const lines = await game.text('[data-step-of="mode"] .about [data-on]');
			matches(lines, /3 LIVES · ONE BACK EACH DAWN \| A FISH LASTS 88 S · FED LASTS 350 S \| A SHARK COMES AFTER 139 S IN OPEN WATER · THE FIRST ONLY CIRCLES \| A LOST LIFE TAKES 50% OF THE BAG/i, "Easy, as a Colonist is told it");
			falsy(/CREDITS|PRICES|HOUSEHOLD|CROPS/i.test(lines), `a Mayor's lines shown to a Colonist (${lines})`);
			await game.click("[data-back]");
			await game.choose("plays", "Mayor");
			for (let n = 0; n < 3; n++) await game.click("[data-next]");
			matches(await game.text('[data-step-of="mode"] .about [data-on]'), /START WITH 450 CREDITS/i, "Easy, as a Mayor is told it");
			await game.close();

			const idle = await colonist(ctx, { mode: "Easy", slot: "easy-idle-play" });
			const log = [];
			for (let t = 20; t <= 600; t += 20) {
				await idle.call(`g.testRun(20, 0.1)`);
				const s = await idle.g(`({ lives: d.body.lives, hunger: d.body.hunger, lost: d.lost, day: g.testClock().day })`);
				if (t % 120 === 0) log.push(`${t} s: day ${s.day}, fed ${Math.round(s.hunger)}, ${s.lives} lives`);
				if (s.day < 2) atLeast(s.hunger, 20, `Fed on the first day, at ${t} s`);
				if (t === 200) close(s.hunger, 100 - (200 * 100 * 0.6) / 210, 3, "Fed after 200 s on Easy");
				falsy(s.lost, `lost at ${t} s`);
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
		about: "The first shark of a save comes in under the ring, bumps and goes: no life lost. The second is real",
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testSwim(true), g.testRun(0.3)]`);
			equal(await game.g(`[d.onboard.taught, d.body.lives]`), [false, 3], "before any shark");
			const hunt = async () => {
				await game.call(`g.testShark()`);
				const seen = { ring: false, modes: new Set() };
				for (let k = 0; k < 400; k++) {
					await game.call(`g.testRun(0.1)`);
					const s = await game.g(`({ mode: d.shark.mode, cue: !!d.fight.cue, card: d.saga.telling })`);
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
			const after = await game.g(`({ lives: d.body.lives, hurt: d.body.firsts.includes("hurt"), wet: d.swimmer.wet, escaped: d.body.escaped, xp: d.body.xp })`);
			equal([after.lives, after.hurt, after.wet], [3, false, true], "lives, and still in the water, after the first shark");
			matches(await game.text("[data-news]"), /BUMPED YOU AND TURNED AWAY/i, "what the first shark did");
			// The card that tells of it comes after, back on the quay, with nothing lost.
			await game.call(`g.testSwim(false)`);
			const cards = [];
			for (let n = 0; n < 4 && !cards.includes("shark"); n++) cards.push(await game.answer(0, { timeout: 30000 }));
			truthy(cards.includes("shark"), `the shark's card (${cards})`);
			equal(await game.g(`d.body.lives`), 3, "lives when the card is read");
			await sleep(300);
			for (let n = 0; n < 3 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
			await game.call(`[g.testSwim(true), g.testRun(0.3)]`);
			const second = await hunt();
			truthy(second.modes.has("charge"), "the second shark came in");
			await game.waitFor(`d.body.lives === 2`, { timeout: 20000, what: "the second shark to take a life" });
			// A save from before knew sharks already: no lesson is owed.
			await game.reload();
			await game.resume();
			truthy(await game.g(`d.onboard.taught`), "the lesson stays had");
		},
	},
	{
		name: "first-wood",
		about: "A new save has three pieces of driftwood within 10 m of the ladder, a gull over each and one sitting on it; scrap and shells glint near the eye; a line through a hull reads round the quay; following the line, something is in the bag within 45 s",
		timeout: 150000,
		query: { fast: "1" },
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.setWeather("Clear"), g.testRun(0.3)]`);
			const laid = await game.g(
				`({ flotsam: d.marks.flotsam, ladder: d.ladders.find((l) => l.i === d.areas.find((a) => a.use === "port").i) ?? d.ladders[0], gulls: d.marks.gulls, sitting: d.marks.sitting, drift: d.drift, decks: d.areas.map((a) => ({ x: a.x, z: a.z })) })`,
			);
			equal(laid.flotsam.length, 3, "pieces of driftwood laid for a new save");
			const foot = { x: laid.ladder.x + 0.98 * Math.cos((laid.ladder.edge * Math.PI) / 3), z: laid.ladder.z + 0.98 * Math.sin((laid.ladder.edge * Math.PI) / 3) };
			for (const piece of laid.flotsam) {
				truthy(piece.there, "the piece is there to take");
				atMost(Math.hypot(piece.x - foot.x, piece.z - foot.z) * 12, 10, "metres from the ladder's foot to a piece");
				for (const deck of laid.decks) more(Math.hypot(piece.x - deck.x, piece.z - deck.z), 1.05, "clear of every hull");
				truthy(
					laid.gulls.some((gull) => gull.item === "wood" && Math.hypot(gull.x - laid.drift.x - piece.x, gull.z - laid.drift.z - piece.z) < 0.05),
					"a gull over the piece",
				);
			}
			atLeast(laid.sitting, 3, "gulls sitting on the driftwood");

			// The line points round a hull, never through it.
			const through = (from, to, hull) => {
				const far = Math.hypot(to.x - from.x, to.z - from.z);
				for (let d = 0.1; d < far - 0.2; d += 0.05) if (laid.decks.some((deck) => Math.hypot(from.x + ((to.x - from.x) / far) * d - deck.x, from.z + ((to.z - from.z) / far) * d - deck.z) < hull)) return true;
				return false;
			};
			let round = 0;
			let straight = 0;
			// From all round the town, just off its hulls, at the surface.
			const spots = laid.decks
				.flatMap((deck) => Array.from({ length: 8 }, (_, k) => ({ x: deck.x + 1.35 * Math.cos(k * 0.785 + 0.3), z: deck.z + 1.35 * Math.sin(k * 0.785 + 0.3) })))
				.filter((at) => laid.decks.every((deck) => Math.hypot(at.x - deck.x, at.z - deck.z) > 1.15));
			for (const at of spots) {
				await game.call(`[g.testSwimAt(${at.x}, -0.1, ${at.z}), g.testRun(0.1)]`);
				const s = await game.g(`({ hint: d.swimmer.hint, x: d.me.x, z: d.me.z })`);
				const metres = Number(/· (\d+) m/.exec(s.hint)?.[1] ?? 0);
				// Which thing it points at is the nearest: when that is one of the pieces, whether a hull is in the way is known.
				const nearest = laid.flotsam.map((p) => ({ p, d: Math.hypot(p.x - s.x, p.z - s.z) })).sort((a, b) => a.d - b.d)[0];
				if (!/^Driftwood/.test(s.hint) || Math.abs(nearest.d * 12 - metres) > 1.5) continue;
				// Where the line only grazes a hull, either reading will do.
				const [inside, clear] = [through(s, nearest.p, 0.8), !through(s, nearest.p, 1.05)];
				if (inside) truthy(/round the quay/.test(s.hint), `"${s.hint}" with a hull in the way`);
				if (clear) falsy(/round the quay/.test(s.hint), `"${s.hint}" with open water all the way`);
				round += inside ? 1 : 0;
				straight += clear ? 1 : 0;
			}
			atLeast(straight, 1, "times the line read a plain bearing over open water");
			atLeast(round, 1, "times the line read round the quay with a hull in the way");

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

			// A newcomer on the quay: over the rail, then whatever the line says.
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
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Medium", name: "Mara Voe" });
			// Under the opening's cards nothing is entered, whatever swims past.
			await game.waitFor(`d.saga.telling && d.saga.kind === "opening"`, { timeout: 20000, what: "the first opening card" });
			const eye0 = await game.g(`({ x: d.swimmer.eye.x + d.drift.x, z: d.swimmer.eye.z + d.drift.z })`);
			await game.call(`[g.testLife("ball", ${eye0.x + 1}, ${eye0.z + 0.5}), g.testRun(6)]`);
			equal(await game.g(`d.onboard.guide`), [], "entries made under an opening card");
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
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
			ctx.note(`whale shark group ${far} left unentered at 60 m; barracuda entered at 18 m once faced`);
		},
	},
	{
		name: "levels",
		about: "The opening's cards give no experience; the first of a thing made does; the level line names one new thing",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Medium", name: "Mara Voe" });
			for (let n = 0; n < 4; n++) {
				await game.waitFor(`d.saga.telling && d.saga.kind === "opening"`, { timeout: 20000, what: `opening card ${n + 1}` });
				await game.answer(0);
			}
			await game.waitFor(`d.body.opened === 4`, { what: "the opening to be told" });
			equal(await game.g(`[d.body.xp, d.body.level]`), [0, 1], "experience and level after the opening");
			// The knife, made: the first thing made is worth a level.
			await game.call(`[g.testGive("shell", 2), g.testGive("wood", 1), g.testGo("bench")]`);
			await until(async () => /MAKE/i.test(await game.text("[data-prompt]")), { what: "Make to be offered" });
			await game.page.press("k");
			await game.waitFor(`d.living.owned.includes("knife")`, { what: "the knife to be made" });
			const made = await game.g(`[d.body.xp, d.body.level]`);
			equal(made, [12, 2], "experience and level with the knife made");
			const line = await game.waitText("[data-news]", /LEVEL 2/i);
			matches(line, /^LEVEL 2 · NOW AT THE WORKBENCH: [^,·]+$/i, "the level line");
			// Many levels at once still name one thing.
			await game.call(`g.testXp(400)`);
			const many = await game.waitText("[data-news]", /LEVEL 1\d/i);
			falsy(/ MORE$|AND \d+ MORE|, /i.test(many.replace(/^.*NOW AT THE WORKBENCH: /i, "")), `the level line lists more than one thing (${many})`);
		},
	},
	{
		name: "start-flow",
		about: "The first screen is New World alone, and with a save Continue, its line and Other worlds; the character is chosen under Who you are, and stands on the quay behind",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.load();
			const first = async () =>
				game.dom(`[...document.querySelectorAll('[data-step-of="start"] *')].filter((el) => el.children.length === 0 && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden" && el.textContent.trim()).map((el) => el.textContent.trim())`);
			equal(await first(), ["New World"], "what the first screen offers with nothing saved");
			await game.click("[data-new]");
			await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "who"`, { what: "the who-you-are step" });
			const names = await game.dom(`[...document.querySelectorAll('[data-step-of="who"] [data-looks] button')].map((b) => b.textContent)`);
			equal(names.length, 14, "characters to choose from, under Who you are");
			await until(async () => (await game.dom(`window.__stage.debug().shown`)) >= 1, { what: "the view to come to the figure" });
			const stood = await game.dom(`window.__stage.debug()`);
			equal([stood.on, stood.look, Array.isArray(stood.figure)], [true, "deckhand", true], "the figure on the quay");
			// On the canvas, in the upper half of the picture.
			const where = await game.dom(`(() => { const s = window.__scene; const v = s.camera.position.clone().set(...window.__stage.debug().figure).project(s.camera); return { x: v.x, y: v.y, z: v.z }; })()`);
			truthy(where.z < 1 && Math.abs(where.x) < 0.3 && where.y > -0.2 && where.y < 0.6, `where the figure stands in the view (${JSON.stringify(where)})`);
			await game.dom(`[...document.querySelectorAll("[data-looks] button")].find((b) => b.textContent === "Pilot").click()`);
			equal((await game.dom(`window.__stage.debug()`)).look, "pilot", "the figure wears the look picked");
			await game.choose("plays", "Colonist");
			await game.click("[data-next]");
			await until(async () => (await game.dom(`window.__stage.debug().shown`)) === 0, { what: "the view to go back from the figure" });
			await game.click("[data-start]");
			await game.waitDom(`document.body.dataset.screen === "survey"`, { what: "the survey" });
			await game.click("[data-establish]");
			await game.started();
			await game.reload();
			const again = await first();
			equal(again.slice(0, 2), ["New World", "Continue"], "the first screen with a save");
			matches(again[2], /^Colonist/, "the saved line");
			equal(again.slice(3, 4), ["Other worlds"], "the worlds, once there is one");
			equal(again.filter((text) => /^new world$/i.test(text)).length, 1, "things called New World");
			equal(again.filter((text) => /character|deckhand/i.test(text)).length, 0, "the character on the first screen");
		},
	},
	{
		name: "survey",
		about: "A Colonist's survey is the island, the wreck and the shelter; a Mayor's opens on the best site all round, and no site is as good as another in everything and better in something",
		timeout: 120000,
		async run(ctx) {
			const rows = (game) =>
				game.dom(
					`[...document.querySelectorAll("[data-sites] [data-site]")].map((row) => ({ pressed: row.getAttribute("aria-pressed") === "true", cells: [...row.querySelectorAll(".cell b")].map((b) => b.textContent), best: [...row.querySelectorAll(".cell")].map((cell) => cell.hasAttribute("data-best")) }))`,
				);
			const head = (game) => game.dom(`[...document.querySelectorAll("[data-sites] .head span")].map((span) => span.textContent).filter(Boolean)`);
			const game = await ctx.open();
			await game.load();
			await game.click("[data-new]");
			await game.choose("plays", "Colonist");
			await game.click("[data-next]");
			await game.click("[data-start]");
			await game.waitDom(`document.body.dataset.screen === "survey"`, { what: "the survey" });
			equal(await head(game), ["Island", "Wreck", "Shelter"], "a Colonist's columns");
			const afoot = await rows(game);
			atLeast(afoot.length, 3, "sites surveyed");
			for (const row of afoot) truthy(/^\d+ m$/.test(row.cells[0]) && /^\d+ m$/.test(row.cells[1]) && /^[1-5]$/.test(row.cells[2]), `a row reads in metres and a rating (${row.cells})`);
			equal(afoot.filter((row) => row.pressed).length, 1, "one site chosen to begin with");
			matches(await game.text("[data-site-about]"), /ISLAND \d+ M OFF \| WRECK \d+ M DOWN · \d+ M OFF \| WAVES/i, "the chosen site, as a Colonist reads it");
			await game.close();

			for (const place of ["Islands", "Open Ocean"]) {
				const mayor = await ctx.open({ slot: `survey-${place}` });
				await mayor.load();
				await mayor.click("[data-new]");
				await mayor.choose("plays", "Mayor");
				await mayor.click("[data-next]");
				await mayor.choose("places", place);
				for (let n = 0; n < 2; n++) await mayor.click("[data-next]");
				await mayor.click("[data-start]");
				await mayor.waitDom(`document.body.dataset.screen === "survey"`, { what: "the survey" });
				equal(await head(mayor), ["Fish", "Ore", "Soil", "Shelter"], "a Mayor's columns");
				const sites = (await rows(mayor)).map((row) => ({ ...row, v: row.cells.map(Number) }));
				atLeast(sites.length, 4, `sites surveyed on ${place}`);
				for (const a of sites) for (const b of sites) falsy(a !== b && a.v.every((v, c) => v >= b.v[c]) && a.v.some((v, c) => v > b.v[c]), `${place}: site ${a.v} is as good as ${b.v} in everything and better in something`);
				for (let c = 0; c < 4; c++)
					truthy(
						sites.some((site) => site.best[c]),
						`${place}: somebody leads column ${c + 1}`,
					);
				const sums = sites.map((site) => site.v.reduce((sum, v) => sum + v, 0));
				equal(sums[sites.findIndex((site) => site.pressed)], Math.max(...sums), `${place}: the site the survey opens on is the best all round (${sums})`);
				ctx.note(`${place}: ${sites.map((site) => site.v.join("")).join(" ")}, opens on site ${sites.findIndex((site) => site.pressed) + 1}`);
				await mayor.close();
			}
		},
	},
	{
		name: "mayor-pacing",
		about: "A Mayor's world is the Islands unless another is picked, and opens close on the quay; Colony also asks for a catch collected and a tax set; the first wave is a day after Colony at the soonest, and is seen coming; no card comes with a part in hand",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.load();
			await game.click("[data-new]");
			await game.choose("plays", "Mayor");
			await game.click("[data-next]");
			equal(await game.dom(`document.querySelector('[data-places] [aria-checked="true"]').textContent`), "Islands", "the place a Mayor's world is in unless another is picked");
			for (let n = 0; n < 2; n++) await game.click("[data-next]");
			await game.click("[data-start]");
			await game.waitDom(`document.body.dataset.screen === "survey"`, { what: "the survey" });
			await game.click("[data-establish]");
			await game.started({ opening: true });
			// Close on the quay, then out to the whole of it.
			const zoom0 = await game.g(`d.onboard.zoom`);
			less(zoom0, 0.6, "how close the view opens");
			await game.call(`g.testRun(12)`);
			close(await game.g(`d.onboard.zoom`), 1, 0.02, "the view eased out after the first card's reading");
			if (await game.card()) await game.answer(0);

			// Colony asks for the two things the first steps teach.
			const asked = async () => Object.fromEntries((await game.g(`d.goals.items`)).map((item) => [item.label, item.done]));
			equal([(await asked())["A catch collected"], (await asked())["A tax set"]], [false, false], "what Colony asks, at the founding");
			await game.call(`g.setTax("tax", 12)`);
			equal((await asked())["A tax set"], true, "a tax set");
			equal(await game.g(`d.onboard.learnt`), { collected: false, taxed: true }, "what has been done once");
			await game.call(`g.testCredits(2000)`);
			const bare = await game.order(3);
			await game.call(`[g.testBuildAt(${bare[0]}, "house"), g.testBuildAt(${bare[1]}, "house"), g.testBuildAt(${bare[2]}, "fish")]`);
			await game.shifts(10);
			const pen = await game.g(`d.stock.find((s) => s.use === "fish")`);
			more(pen.have, 0, "a pen's catch after ten shifts");
			equal((await asked())["A catch collected"], false, "a catch waiting is not a catch collected");
			equal(await game.call(`g.testCollect(${pen.i})`), [pen.i], "what was collected");
			equal((await asked())["A catch collected"], true, "a catch collected");
			matches((await game.call(`g.explain("rank")`)).lines.join(" | "), /Done: A catch collected \| Done: A tax set/, "the rank's own account");

			equal(await game.g(`d.rank`), "Base", "the rank before the town has grown");

			// At Colony the sea leaves the town alone for a day; then a wave is seen coming before it breaks.
			const t0 = await game.g(`d.time`);
			await game.call(`g.testRank(1)`);
			atLeast((await game.g(`d.onboard.nextDisaster`)) - t0, 209, "seconds from Colony to the first wave, at the soonest");
			await game.call(`[g.testRun(150), 0]`);
			equal(await game.g(`[d.onboard.wave, d.onboard.surge]`), [null, 0], "no wave 150 s after Colony");
			// Brought on: the front is out on the water, coming in, for twenty-four seconds before anything breaks.
			for (let k = 0; k < 6 && !(await game.g(`d.onboard.wave`)); k++) await game.call(`[g.testDisaster(), g.testRun(0.2)]`);
			const sighted = await game.g(`({ wave: d.onboard.wave, surge: d.onboard.surge, banner: document.querySelector("[data-banner]")?.textContent ?? "" })`);
			truthy(sighted.wave?.shown, "the wave's front is drawn");
			more(sighted.wave.off, 35, "how far off the front is when first seen");
			equal(sighted.surge, 0, "nothing has broken yet");
			matches(await game.text("[data-news]"), /TIDAL WAVE ON THE HORIZON/i, "the news of it");
			await game.call(`g.testRun(10)`);
			const coming = await game.g(`d.onboard`);
			less(coming.wave.off, sighted.wave.off - 14, "the front ten seconds on");
			equal(coming.surge, 0, "still nothing has broken");
			await game.call(`g.testRun(14.5)`);
			more(await game.g(`d.onboard.surge`), 0, "the wave breaks when the front reaches the town");
		},
	},
];

// On the survey as it is now, whatever the suite's other scenarios were written on.
export default SCENARIOS.map((scenario) => ({ ...scenario, query: { survey: "2", ...scenario.query } }));
