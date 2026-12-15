/**
 * The wider world of the base: saving and coming back, drifting and anchoring, a second base and the lane to it, and
 * the view from under the water.
 */
import { atLeast, close, equal, falsy, more, truthy } from "../lib/expect.mjs";
import { row, sleep } from "../lib/game.mjs";

/**
 * A Medium base with money and thirty decks laid with the kit off the raft: five bunks and the ten people who sleep
 * in them, panels, beds and a desalinator; `plans` gives it plans learned.
 */
const town = async (ctx, { plans = [], ...world } = {}) => {
	const game = await ctx.open();
	await game.begin({ mode: "Medium", map: "High Seas", ...world });
	// A full store: what is held then moves only when something is bought, in the things it is made of.
	await game.call(`[...["wood", "scrap", "stone", "shell", "kelp", "ore"].map((id) => g.testGive(id, 200, true)), ${JSON.stringify(plans)}.map((id) => g.testTech(id))]`);
	// What the starter raft has, for what is laid here to be counted from.
	game.atStart = await game.g(`({ cells: d.kit.cells, bunk: d.kit.counts.bunk ?? 0 })`);
	await game.lay([...row("floor", 30), ...row("bunk", 5), ...row("solar", 20, 5), ...row("bed", 4, 25), ...row("desal", 1, 29)]);
	await game.call(`g.testSettle(10)`);
	return game;
};
/** Opens one of the town's lists (hall, fleet, sea) the way a player does: the corner's Town word, then the list's own. */
const list = async (game, name) => {
	if (await game.visible(`[data-${name}]`)) return;
	if (!(await game.dom(`document.querySelector("[data-town-open]").getAttribute("aria-expanded") === "true"`))) await game.click("[data-town-open]");
	await game.click(`[data-town] [data-list="${name}"]`);
	await game.waitVisible(`[data-${name}]`);
};
/** All that is held, the store and the bag, as a count of things. */
const purseOf = (game) => game.g(`({ things: [d.body.store, d.body.bag].flatMap((held) => Object.values(held)).reduce((a, b) => a + b, 0) })`);
/** How many things have been spent since `was`. */
const spentSince = async (game, was) => was.things - (await purseOf(game)).things;
/** What a save must bring back. */
const SNAPSHOT = `({ residents: d.residents, town: g.town(), size: d.size.size, renown: d.renown.total, built: [...d.size.built].sort(), seen: d.story.seen, choices: d.story.choices, kit: d.kit.counts, cells: d.kit.cells, seabed: d.sunk, drift: [Math.round(d.drift.x), Math.round(d.drift.z)], anchorsUp: d.anchoring.up, tugs: d.tugs.length, ore: d.ore, goods: d.goods })`;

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
		about: "Leave the page and come back: Continue is offered and the base is as it was, its kit, residents, size, Renown, what was read and all",
		async run(ctx) {
			const game = await town(ctx);
			await game.call(`[g.testRenown(7), g.testBeat()]`);
			// Something found and read is kept with the town.
			const read = await game.answer(0);
			await game.call(`g.testShift()`);
			const before = await game.g(SNAPSHOT);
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
			// It goes on from where it was, not from the start.
			const clock = await game.g(`d.time`);
			await game.shifts(2);
			// A resident may speak up at a shift (game.ts speak), and a card up holds the clock: it is answered first.
			for (let n = 0; n < 3 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
			await game.call(`g.testRun(0.5)`);
			more(await game.g(`d.time`), clock, "the clock after two shifts in the continued town");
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
			equal(await game.g(`d.kit.cells`), game.atStart.cells, "a new world's starter raft");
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
			more(await spentSince(game, purse), 0, "an anchor paid for in things");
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
		name: "below",
		about: "Below takes the view under the water and back; a seabed build picked from the parts picker goes down by a tap on the bottom",
		async run(ctx) {
			const game = await town(ctx, { plans: ["habitat"] });
			// The view eases up to the eye once the town is laid: it is read when it has.
			await game.waitFor(`d.camera.y > 0`, { what: "the view to settle above the water" });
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
			more(await spentSince(game, purse), 0, "a habitat paid for in things");
			// And back up.
			await game.click('[data-view="eyes"]');
			await game.waitFor(`!d.camera.below && d.camera.y > 0`, { what: "the view to come back up" });
		},
	},
];
