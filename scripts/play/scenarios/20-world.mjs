/**
 * The wider world of the base: saving and coming back, drifting and anchoring, a second base and the lane to it, and
 * the view from under the water.
 */
import { atLeast, atMost, close, equal, falsy, less, more, truthy } from "../lib/expect.mjs";
import { row, sleep } from "../lib/game.mjs";

/**
 * A Medium base with money and thirty decks laid with the kit off the quay: five bunks and the ten people who sleep
 * in them, panels, beds and a desalinator. It is put at Hamlet from the start, which is what a base of this size comes
 * to by itself, so that no tier is reached part of the way through a scenario; `tier` puts it higher, and `plans`
 * gives it plans learned.
 */
const town = async (ctx, { tier = 2, plans = [], ...world } = {}) => {
	const game = await ctx.open();
	await game.begin({ mode: "Medium", map: "High Seas", ...world });
	// No taxes, and nothing in the store: the purse then moves only when something is bought, and all of a price is
	// paid in credits, so prices can be checked to the credit.
	await game.call(`[g.testCredits(5000 - g.debug().credits), g.setTax("tax", 0), g.setTax("fishTax", 0), g.setTax("mineTax", 0), g.testTier(${tier}), ${JSON.stringify(plans)}.map((id) => g.testTech(id))]`);
	// What the starter raft has, for what is laid here to be counted from.
	game.atStart = await game.g(`({ cells: d.kit.cells, bunk: d.kit.counts.bunk ?? 0 })`);
	await game.lay([...row("floor", 30), ...row("bunk", 5), ...row("solar", 20, 5), ...row("bed", 4, 25), ...row("desal", 1, 29)]);
	await game.call(`g.testSettle(10)`);
	return game;
};
/** Opens one of the town's lists (hall, bases, fleet, sea) the way a player does: the corner's Town word, then the list's own. */
const list = async (game, name) => {
	if (await game.visible(`[data-${name}]`)) return;
	if (!(await game.dom(`document.querySelector("[data-town-open]").getAttribute("aria-expanded") === "true"`))) await game.click("[data-town-open]");
	await game.click(`[data-town] [data-list="${name}"]`);
	await game.waitVisible(`[data-${name}]`);
};
/** The purse, with how many shifts have been paid and what the decks cost to keep each shift. */
const purseOf = (game) => game.g(`({ credits: d.credits, paid: d.due.paid, keep: d.tier.upkeep })`);
/** What has been spent since `was`, leaving out the decks' upkeep for the shifts paid meanwhile: within a credit, as fractions of upkeep are carried. */
const spentSince = async (game, was) => {
	const now = await purseOf(game);
	return was.credits - now.credits - Math.max(was.keep, now.keep) * (now.paid - was.paid);
};
/** What a save must bring back. */
const SNAPSHOT = `({ residents: d.residents, decks: d.areas.map((a) => [a.i, a.use, a.level]).sort(), town: g.town(), tier: d.tier.n, renown: d.renown.total, built: [...d.tier.built].sort(), seen: d.story.seen, choices: d.story.choices, kit: d.kit.counts, cells: d.kit.cells, seabed: d.sunk, drift: [Math.round(d.drift.x), Math.round(d.drift.z)], anchorsUp: d.anchoring.up, bases: d.bases.length, tugs: d.tugs.length, ore: d.ore, goods: d.goods })`;

export default [
	{
		name: "rigs",
		about: "In the Arctic, where the seas run big, the villages are rigs: decks on steel legs well clear of the waves",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", map: "Arctic" });
			const rigs = await game.g(`d.villages.list`);
			more(rigs.length, 2, "villages in the Arctic");
			const v = rigs[0];
			await game.call(`[g.setWeather("Windy"), g.testNight(0.3), g.testEye?.(${v.x + v.extent + 2.5}, 1.6, ${v.z + v.extent + 1.5}, ${v.x}, 1.2, ${v.z}), g.testRun(0.2)]`);
			await sleep(400);
			await game.page.screenshot("test-results/shots/rig.png");
		},
	},
	{
		name: "save",
		about: "Leave the page and come back: Continue is offered and the base is as it was, its kit, taxes, residents, tier, Renown, what was read and all",
		async run(ctx) {
			const game = await town(ctx);
			await game.call(`[g.setTax("fishTax", 35), g.testRenown(7), g.testBeat()]`);
			// Something found and read is kept with the town.
			const read = await game.answer(0);
			await game.call(`g.testShift()`);
			const before = await game.g(SNAPSHOT);
			const purse = await game.g(`d.credits`);
			equal(before.town.fishTax, 35, "the fish tax set");
			equal(before.tier, 2, "a Hamlet");
			atLeast(before.renown, 7, "the Renown earned");
			atLeast(before.residents, 10, "the people who have come");
			truthy(before.seen.includes(read), `what was read is remembered (${before.seen})`);
			equal([before.cells - game.atStart.cells, before.kit.bunk - game.atStart.bunk], [30, 5], "the kit laid, beside the starter raft's");
			const day = await game.g(`d.time`);
			await game.reload();
			falsy(await game.dom(`!!window.__game?.()`), "a game is running before Continue is pressed");
			await game.resume();
			const after = await game.g(SNAPSHOT);
			equal(after, before, "the town after Continue");
			// With no tax set the purse only pays the decks' upkeep, a shift at a time: it is what it was, less a shift or two of that.
			const kept = await game.g(`d.credits`);
			truthy(kept <= purse && kept >= purse - 6, `the purse after Continue (${kept} of ${purse})`);
			// It goes on from where it was, not from the start.
			await game.call(`g.setTax("tax", 20)`);
			await game.shifts(2);
			more(await game.g(`d.credits`), kept, "credits after two shifts in the continued town");
			truthy(day > 0, "the clock ran");
			// A second reload, without playing, is the same again.
			const again = await game.g(SNAPSHOT);
			await game.reload();
			await game.resume();
			equal(await game.g(SNAPSHOT), again, "the town after a second Continue");
		},
	},
	{
		name: "quit",
		about: "The Quit button saves and returns to the start screen; a New world there replaces the old save",
		async run(ctx) {
			const game = await town(ctx);
			const cells = await game.g(`d.kit.cells`);
			await game.click("[data-quit]", { dom: true });
			await game.waitDom(`document.body.dataset.screen === "menu" && !window.__game?.()`, { timeout: 30000, what: "the start screen after Quit" });
			await game.waitVisible("[data-continue]");
			await game.begin({ mode: "Easy" });
			equal(await game.g(`[d.areas.length, d.kit.cells, d.credits, d.tier.n]`), [0, game.atStart.cells, 10, 0], "a new world's decks (its starter raft alone), credits and tier");
			more(cells, game.atStart.cells, "the old base had more built than a starter raft");
			await game.reload();
			await game.resume();
			equal(await game.g(`d.kit.cells`), game.atStart.cells, "what Continue brings back is the new world");
		},
	},
	{
		name: "drift",
		about: "Haul the anchors up and the base drifts with the current, re-rating its water; drop them and it stops",
		async run(ctx) {
			const game = await town(ctx);
			const held = await game.g(`({ state: d.drift.state, hold: d.anchoring.hold, need: d.anchoring.need, anchors: d.anchoring.anchors, x: d.drift.x, z: d.drift.z })`);
			// What is built with the kit is held a platform's worth to each ten cells: the starter raft's and all that was laid,
			// more than the one anchor a base begins with holds.
			const cells = await game.g(`d.kit.cells`);
			equal(held.need, Math.ceil(cells / 10), `platforms to hold, for ${cells} cells`);
			equal(held.hold, 4, "what one anchor holds");
			more(held.need, held.hold, "more to hold than one anchor holds");
			await game.waitFor(`d.drift.state === "Dragging"`, { what: "a base short of hold to drag" });
			// Through the Sea list: another anchor, and as many more as it takes, and it holds.
			await list(game, "sea");
			const purse = await purseOf(game);
			await game.click("[data-sea] [data-anchor-add]", { dom: true });
			await game.waitFor(`d.anchoring.anchors === 2`, { what: "a second anchor" });
			close(await spentSince(game, purse), 20, 1.5, "what an anchor costs");
			const anchors = Math.ceil(held.need / held.hold);
			for (let n = 3; n <= anchors; n++) {
				await game.click("[data-sea] [data-anchor-add]", { dom: true });
				await game.waitFor(`d.anchoring.anchors === ${n}`, { what: `anchor ${n}` });
			}
			await game.waitFor(`d.drift.state === "Anchored"`, { what: "the town to hold" });
			const still = await game.g(`[d.drift.x, d.drift.z]`);
			await sleep(1200);
			equal(await game.g(`[d.drift.x, d.drift.z]`), still, "an anchored town stays where it is");
			// Haul them up: it is adrift, and it moves.
			await game.click("[data-sea] [data-anchors]", { dom: true });
			await game.waitFor(`d.anchoring.up && d.drift.state === "Adrift"`, { what: "the anchors to come up" });
			await game.waitFor(`Math.hypot(d.drift.x - ${still[0]}, d.drift.z - ${still[1]}) > 0.15`, { timeout: 30000, what: "the town to drift" });
			more(await game.g(`d.drift.knots`), 0, "its speed adrift");
			// A long way on, the water is rated afresh, and what was built on the seabed stays behind.
			const here = await game.g(`d.drift.here`);
			await game.call(`g.testDrift(40, 25)`);
			const there = await game.g(`d.drift.here`);
			truthy(here.fish !== there.fish || here.ore !== there.ore || here.soil !== there.soil, "the water 47 m on is rated differently");
			// Drop them: it stops where it is.
			await game.click("[data-sea] [data-anchors]", { dom: true });
			await game.waitFor(`!d.anchoring.up && d.drift.state === "Anchored"`, { what: "the anchors to bite" });
			const stopped = await game.g(`[d.drift.x, d.drift.z]`);
			await sleep(1000);
			equal(await game.g(`[d.drift.x, d.drift.z]`), stopped, "it stays put once anchored again");
			more(Math.hypot(stopped[0] - held.x, stopped[1] - held.z), 40, "how far it has come");
			// The drift is saved with the town.
			await game.reload();
			await game.resume();
			const back = await game.g(`[d.drift.x, d.drift.z, d.drift.state, d.anchoring.anchors]`);
			close(back[0], stopped[0], 0.01, "drift east after Continue");
			close(back[1], stopped[1], 0.01, "drift south after Continue");
			equal(back.slice(2), ["Anchored", anchors], "the anchors after Continue");
		},
	},
	{
		name: "bases",
		about: "Found a second base on a surveyed site, play it, go home, open a lane: credits are shared, each town is its own, the lane carries power and food",
		timeout: 200000,
		async run(ctx) {
			const game = await town(ctx, { place: "Open Ocean" });
			// Refused below the tier it takes, and the list says which that is.
			const site = await game.g(`g.bases().sites.find((s) => !s.taken).n`);
			equal(await game.call(`g.found(${site})`), -1, "founding below a City");
			equal(await game.g(`d.bases.length`), 1, "bases after a refusal");
			equal(await game.g(`g.bases().sites.find((s) => s.n === ${site}).why`), "At City", "why it is refused");
			equal(await game.call(`g.testTier(4)`), "City", "the base is put at City");
			// The plans for a base and for a lane are learned at the workbench: here they are given.
			equal(await game.g(`g.bases().sites.find((s) => s.n === ${site}).cost`), "Workbench", "a City without the plan is told where it is learned");
			await game.call(`[g.testTech("base"), g.testTech("lane")]`);
			const home = await game.g(`({ cells: d.kit.cells, residents: d.residents, objects: d.objects })`);
			// Founded through the Bases list: the view goes to the new base.
			await list(game, "bases");
			const purse = await game.g(`d.credits`);
			await game.click(`[data-bases] [data-found="${site}"]`, { dom: true });
			await game.waitFor(`d.bases.length === 2 && d.bases[1].active`, { timeout: 20000, what: "the second base to open" });
			const second = await game.g(`({ credits: d.credits, uses: d.areas.map((a) => a.use).sort(), cells: d.kit.cells, residents: d.residents, state: d.drift.state, tier: d.tier.name, wet: d.swimmer.wet })`);
			// A shift's upkeep of the home decks may be paid between the two readings.
			const cost = purse - second.credits;
			truthy(cost >= 300 && cost <= 303, `what a second base costs, from the shared purse (${cost})`);
			equal([second.uses, second.cells], [[], game.atStart.cells], "a new base: a starter raft of its own, and no hex decks");
			equal(second.residents, 0, "a new base's residents");
			equal(second.tier, "City", "the tier is shared");
			falsy(second.wet, "the player stands on the new base's starter raft");
			// Build it up: power to spare.
			await game.lay([...row("floor", 30), ...row("solar", 30)]);
			const away = await game.g(`d.kit.cells`);
			await game.call(`[g.setWeather("Clear"), g.testRun(0.3)]`);
			await game.shifts(2);
			const spare = await game.g(`d.flow.powerMade - d.flow.powerUsed`);
			more(spare, 1, "power the second base has to spare");
			// Home again through the list: it is as it was left.
			await list(game, "bases");
			await game.click(`[data-bases] [data-go="0"]`, { dom: true });
			await game.waitFor(`d.bases[0].active && d.kit.cells === ${home.cells}`, { timeout: 20000, what: "the home base to open" });
			equal(await game.g(`d.residents`), home.residents, "residents at home");
			// Nothing may pile up in the scene from going to and fro. (Boats and floats come and go, so the count moves
			// by a few; a leak would add a base's worth of meshes on every trip.)
			const counts = [await game.g(`d.objects`)];
			for (let trip = 0; trip < 3; trip++) {
				for (const [n, cells] of [
					[1, away],
					[0, home.cells],
				]) {
					await list(game, "bases");
					await game.click(`[data-bases] [data-go="${n}"]`, { dom: true });
					await game.waitFor(`d.bases[${n}].active && d.kit.cells === ${cells}`, { timeout: 20000, what: `base ${n} to open` });
				}
				counts.push(await game.g(`d.objects`));
			}
			ctx.note(`objects in the scene at home, after each of three round trips: ${counts.join(", ")}`);
			atMost(Math.max(...counts) - Math.min(...counts), 12, `the scene's object count stays level over three round trips (${counts})`);
			const summary = await game.g(`d.bases[1]`);
			equal(summary.residents, 0, "what home knows of the second base");
			// A lane between them brings the spare power home.
			// Home is made short of power first: a lane only carries what is wanted. Thirty bunks more, full, draw more than two panels make.
			await game.lay([...row("floor", 30, 10), ...row("bunk", 30, 10)]);
			await game.call(`[g.testSettle(99), g.testRun(0.3)]`);
			less(await game.g(`d.flow.powered`), 1, "power at home with sixty more sleepers");
			equal(await game.g(`d.flow.powerBy.lanes`), 0, "power by lane before there is one");
			equal(await game.call(`(() => { const was = g.debug().credits; return [g.connect(0, 1), was - g.debug().credits]; })()`), [true, 120], "the lane is opened, for what a lane costs");
			equal(await game.g(`d.lanes.pairs`), [[0, 1]], "lanes");
			await game.shifts(1);
			more(await game.g(`d.flow.powerBy.lanes`), 0, "power the lane brings");
			equal(await game.call(`g.connect(0, 1)`), false, "a second lane between the same two");
			// Both bases come back with the save.
			const built = await game.g(`d.kit.cells`);
			await game.reload();
			await game.resume();
			equal(await game.g(`[d.bases.length, d.bases.find((b) => b.active).n, d.lanes.pairs, d.kit.cells]`), [2, 0, [[0, 1]], built], "bases, the one in play, lanes and home's kit after Continue");
		},
	},
	{
		name: "bases-seen",
		about: "Another base, seen from the one in play, is drawn from its kit: every part of it, a flag over it, where it lies; and the lane's boats go round the land between",
		timeout: 200000,
		async run(ctx) {
			const game = await town(ctx, { place: "Islands", map: undefined, tier: 4, plans: ["base", "lane"] });
			const home = await game.g(`({ cells: d.kit.cells })`);
			equal(await game.g(`d.outposts`), [], "nothing else to draw with one base");
			const site = await game.g(`g.bases().sites.find((s) => !s.taken).n`);
			await list(game, "bases");
			await game.click(`[data-bases] [data-found="${site}"]`, { dom: true });
			await game.waitFor(`d.bases.length === 2 && d.bases[1].active`, { timeout: 20000, what: "the second base to open" });
			// From the new base, home is drawn from its save.
			const seen = await game.g(`d.outposts`);
			equal(
				seen.map((o) => o.n),
				[0],
				"the base drawn from the second",
			);
			more(seen[0].vertices, home.cells * 30, "every cell of its kit is drawn");
			// Its decks were laid in rows of ten cells (`row`): ten cells across is 1.25 units.
			more(seen[0].width, 1.2, "its footprint, in world units");
			more(seen[0].height, 0.9, "its flag stands over it");
			const far = Math.hypot(seen[0].x - (await game.g(`g.focus().x + d.drift.x`)), seen[0].z - (await game.g(`g.focus().z + d.drift.z`)));
			more(far, 30, "how far off it lies");
			// Looked at, it is on the screen.
			await game.call(`g.camera.face(Math.atan2(${seen[0].z} - (g.focus().z + g.debug().drift.z), ${seen[0].x} - (g.focus().x + g.debug().drift.x)))`);
			await sleep(1500);
			const at = await game.call(`g.testPoint(${seen[0].x}, ${seen[0].z})`);
			truthy(at && at.x > 100 && at.x < 1180 && at.y > 50 && at.y < 700, `where it is on screen (${JSON.stringify(at)})`);
			// A lane: its boats keep to the water.
			equal(await game.call(`g.connect(0, 1)`), true, "the lane is opened");
			await game.call(`g.testRun(2)`);
			const lane = await game.g(`d.cargo[0]`);
			atLeast(lane.route.length, 2, "the lane has a way worked out");
			let highest = -9;
			for (let n = 0; n < 40; n++) {
				await game.call(`g.testRun(3)`);
				for (const boat of (await game.g(`d.cargo[0].boats`)) ?? []) highest = Math.max(highest, boat.ground ?? -9);
			}
			less(highest, -0.3, "the shallowest water under a cargo boat over two minutes");
			// Home again: the second base, two decks of it, is what is drawn now.
			await list(game, "bases");
			await game.click(`[data-bases] [data-go="0"]`, { dom: true });
			await game.waitFor(`d.bases[0].active && d.kit.cells === ${home.cells}`, { timeout: 20000, what: "the home base to open" });
			const back = await game.g(`d.outposts`);
			equal(
				back.map((o) => o.n),
				[1],
				"the base drawn from home",
			);
			// A new base has nothing built yet but what it was begun with: less to draw than home's kit.
			atMost(back[0].vertices, seen[0].vertices, "a new base is no more to draw than home");
		},
	},
	{
		name: "below",
		about: "Below takes the view under the water and back; a seabed build picked from the parts picker goes down by a tap on the bottom",
		async run(ctx) {
			const game = await town(ctx, { plans: ["habitat"] });
			const above = await game.g(`d.camera`);
			equal(above.below, false, "the view at first");
			more(above.y, 0, "the camera's height above the water");
			await game.click('[data-view="below"]');
			await game.waitFor(`d.camera.below && d.camera.y < 0 && d.camera.plunge > 0.99`, { what: "the view to go under" });
			const under = await game.g(`d.camera`);
			more(under.y, under.floor, "the camera stays above the seabed");
			equal(await game.dom(`document.body.hasAttribute("data-below")`), true, "the page knows it is below");
			// A habitat on the bottom, clear of the base: picked from the parts picker, then a tap on the water's floor.
			await game.click(`[data-hotbar] [data-picker-open]`);
			await game.waitVisible("[data-picker]");
			await game.click('[data-picker] [data-sea="habitat"]', { dom: true });
			await game.waitHidden("[data-picker]", { what: "the picker to close on the pick" });
			// From under the town the view looks up at the hulls: it is tipped down at the bottom, and tapped there.
			const before = await game.g(`d.sunk.length`);
			await game.call(`g.testTip(0.6, 0.7)`);
			await sleep(600);
			const purse = await purseOf(game);
			for (const [x, y] of [
				[900, 520],
				[1000, 440],
				[1100, 560],
				[760, 600],
				[500, 560],
				[1150, 300],
			]) {
				await game.tap(x, y);
				await sleep(300);
				if ((await game.g(`d.sunk.length`)) > before) break;
			}
			equal(await game.g(`d.sunk.filter((kind) => kind === "habitat").length`), 1, "habitats on the seabed");
			close(await spentSince(game, purse), 50, 1.5, "what a habitat costs");
			// And back up.
			await game.click('[data-view="eyes"]');
			await game.waitFor(`!d.camera.below && d.camera.y > 0`, { what: "the view to come back up" });
		},
	},
];
