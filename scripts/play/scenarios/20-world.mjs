/**
 * The wider world of the town: saving and coming back, drifting and anchoring, a second base and the lane to it, a
 * second storey, and the view from under the water.
 */
import { atLeast, atMost, close, equal, falsy, less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

/**
 * A Medium town with money, six decks and something on most of them, and the people its two houses have room for.
 * It is put at Hamlet from the start, which is what a town of this size comes to by itself, so that no tier is
 * reached part of the way through a scenario; `tier` puts it higher, and `plans` gives it plans learned.
 */
const town = async (ctx, { tier = 2, plans = [], ...world } = {}) => {
	const game = await ctx.open();
	await game.begin({ mode: "Medium", map: "High Seas", ...world });
	// No taxes, and nothing in the store: the purse then moves only when something is bought, and all of a price is
	// paid in credits, so prices can be checked to the credit. A yard tug tows what is ordered in.
	await game.call(`[g.testCredits(5000 - g.debug().credits), g.setTax("tax", 0), g.setTax("fishTax", 0), g.setTax("mineTax", 0), g.testYardTug(), g.testTier(${tier}), ${JSON.stringify(plans)}.map((id) => g.testTech(id))]`);
	const bare = await game.order(5);
	await game.call(`[g.testBuildAt(${bare[0]}, "house"), g.testBuildAt(${bare[1]}, "house"), g.testBuildAt(${bare[2]}, "solar"), g.testBuildAt(${bare[3]}, "farm"), g.testBuildAt(${bare[4]}, "fish"), g.testSettle(99)]`);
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
const SNAPSHOT = `({ residents: d.residents, decks: d.areas.map((a) => [a.i, a.use, a.level]).sort(), town: g.town(), tier: d.tier.n, renown: d.renown.total, built: [...d.tier.built].sort(), seen: d.story.seen, choices: d.story.choices, uppers: d.layers.map((l) => [l.under, l.above]), seabed: d.sunk, drift: [Math.round(d.drift.x), Math.round(d.drift.z)], anchorsUp: d.anchoring.up, bases: d.bases.length, tugs: d.tugs.length, ore: d.ore, goods: d.goods })`;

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
		about: "Leave the page and come back: Continue is offered and the town is as it was, decks, levels, taxes, residents, tier, Renown, what was read and all",
		async run(ctx) {
			const game = await town(ctx);
			const mine = await game.g(`d.areas.find((a) => a.use === "house").i`);
			await game.call(`g.setAbove(true)`);
			await sleep(700);
			const at = await game.deckAt(mine);
			await game.call(`[g.setTool("upgrade"), g.tap(${at.x}, ${at.y}), g.setTool(null), g.setAbove(false), g.setTax("fishTax", 35), g.testUpper(), g.testRenown(7), g.testBeat()]`);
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
			truthy(
				before.decks.some(([, use, level]) => use === "house" && level === 2),
				"a house was raised to level 2",
			);
			equal(before.uppers.length, 1, "upper decks");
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
			const decks = await game.g(`d.areas.length`);
			await game.click("[data-quit]", { dom: true });
			await game.waitDom(`document.body.dataset.screen === "menu" && !window.__game?.()`, { timeout: 30000, what: "the start screen after Quit" });
			await game.waitVisible("[data-continue]");
			await game.begin({ mode: "Easy" });
			equal(await game.g(`[d.areas.length, d.credits, d.tier.n]`), [2, 10, 0], "a new world's decks, credits and tier");
			less(2, decks, "the old town was bigger");
			await game.reload();
			await game.resume();
			equal(await game.g(`d.areas.length`), 2, "what Continue brings back is the new world");
		},
	},
	{
		name: "drift",
		about: "Haul the anchors up and the town drifts with the current, re-rating its water; drop them and it stops; too few anchors and it drags",
		async run(ctx) {
			const game = await town(ctx);
			const held = await game.g(`({ state: d.drift.state, hold: d.anchoring.hold, need: d.anchoring.need, anchors: d.anchoring.anchors, x: d.drift.x, z: d.drift.z })`);
			// Seven decks on one anchor that holds four: it drags.
			equal(held.need, 7, "platforms to hold");
			equal(held.state, "Dragging", "a town with less hold than platforms");
			await game.click("[data-town-open]");
			await game.waitText("[data-hud]", /KN [NESW]+ · HOLD 4 \/ 7/i);
			// Through the Sea list: another anchor, and it holds.
			await list(game, "sea");
			const purse = await purseOf(game);
			await game.click("[data-sea] [data-anchor-add]", { dom: true });
			await game.waitFor(`d.anchoring.anchors === 2`, { what: "a second anchor" });
			close(await spentSince(game, purse), 20, 1.5, "what an anchor costs");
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
			equal(back.slice(2), ["Anchored", 2], "the anchors after Continue");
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
			const home = await game.g(`({ decks: d.areas.length, residents: d.residents, objects: d.objects })`);
			// Founded through the Bases list: the view goes to the new base.
			await list(game, "bases");
			const purse = await game.g(`d.credits`);
			await game.click(`[data-bases] [data-found="${site}"]`, { dom: true });
			await game.waitFor(`d.bases.length === 2 && d.bases[1].active`, { timeout: 20000, what: "the second base to open" });
			const second = await game.g(`({ credits: d.credits, uses: d.areas.map((a) => a.use).sort(), residents: d.residents, state: d.drift.state, tier: d.tier.name, wet: d.swimmer.wet })`);
			// A shift's upkeep of the home decks may be paid between the two readings.
			const cost = purse - second.credits;
			truthy(cost >= 300 && cost <= 303, `what a second base costs, from the shared purse (${cost})`);
			equal(second.uses, ["bare", "port"], "a new base's decks");
			equal(second.residents, 0, "a new base's residents");
			equal(second.tier, "City", "the tier is shared");
			falsy(second.wet, "the player stands on the new base's quay");
			// Build it up: power to spare.
			const bare = await game.order(3);
			await game.call(`[g.testBuildAt(${bare[0]}, "solar"), g.testBuildAt(${bare[1]}, "solar"), g.testBuildAt(${bare[2]}, "solar"), g.testBuildAt(${bare[3]}, "farm")]`);
			await game.shifts(2);
			const spare = await game.g(`d.flow.powerMade - d.flow.powerUsed`);
			more(spare, 10, "power the second base has to spare");
			// Home again through the list: it is as it was left.
			await list(game, "bases");
			await game.click(`[data-bases] [data-go="0"]`, { dom: true });
			await game.waitFor(`d.bases[0].active && d.areas.length === ${home.decks}`, { timeout: 20000, what: "the home base to open" });
			equal(await game.g(`d.residents`), home.residents, "residents at home");
			// Nothing may pile up in the scene from going to and fro. (Boats and floats come and go, so the count moves
			// by a few; a leak would add a base's worth of meshes on every trip.)
			const counts = [await game.g(`d.objects`)];
			for (let trip = 0; trip < 3; trip++) {
				for (const [n, decks] of [
					[1, 5],
					[0, home.decks],
				]) {
					await list(game, "bases");
					await game.click(`[data-bases] [data-go="${n}"]`, { dom: true });
					await game.waitFor(`d.bases[${n}].active && d.areas.length === ${decks}`, { timeout: 20000, what: `base ${n} to open` });
				}
				counts.push(await game.g(`d.objects`));
			}
			ctx.note(`objects in the scene at home, after each of three round trips: ${counts.join(", ")}`);
			atMost(Math.max(...counts) - Math.min(...counts), 12, `the scene's object count stays level over three round trips (${counts})`);
			const summary = await game.g(`d.bases[1]`);
			equal(summary.residents, 0, "what home knows of the second base");
			// A lane between them brings the spare power home.
			// Home is made short of power first: a lane only carries what is wanted.
			const sun = await game.g(`d.areas.find((a) => a.use === "solar").i`);
			await game.call(`[g.testBuildAt(${sun}, "bare"), g.testBuildAt(${sun}, "mine")]`);
			less(await game.g(`d.flow.powered`), 1, "power at home with a mine in place of the solar deck");
			equal(await game.g(`d.flow.powerBy.lanes`), 0, "power by lane before there is one");
			equal(await game.call(`(() => { const was = g.debug().credits; return [g.connect(0, 1), was - g.debug().credits]; })()`), [true, 120], "the lane is opened, for what a lane costs");
			equal(await game.g(`d.lanes.pairs`), [[0, 1]], "lanes");
			await game.shifts(1);
			more(await game.g(`d.flow.powerBy.lanes`), 0, "power the lane brings");
			equal(await game.call(`g.connect(0, 1)`), false, "a second lane between the same two");
			// Both bases come back with the save.
			await game.reload();
			await game.resume();
			equal(await game.g(`[d.bases.length, d.bases.find((b) => b.active).n, d.lanes.pairs, d.areas.length]`), [2, 0, [[0, 1]], home.decks], "bases, the one in play, lanes and decks after Continue");
		},
	},
	{
		name: "bases-seen",
		about: "Another base, seen from the one in play, is drawn as what is built there: its decks, its builds at their real heights, where it lies; and the lane's boats go round the land between",
		timeout: 200000,
		async run(ctx) {
			const game = await town(ctx, { place: "Islands", map: undefined, tier: 4, plans: ["base", "lane"] });
			const home = await game.g(`({ decks: d.areas.length, tallest: Math.max(...d.areas.map((a) => (a.use === "bare" ? 0 : g.testExtents()[a.use]?.[a.level - 1]?.height ?? 0))) })`);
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
			more(seen[0].vertices, home.decks * 60, "there is more of it than a silhouette");
			more(seen[0].width, 4, "its footprint, in world units");
			more(seen[0].height, 0.9, "it stands as tall as its houses");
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
			await game.waitFor(`d.bases[0].active && d.areas.length === ${home.decks}`, { timeout: 20000, what: "the home base to open" });
			const back = await game.g(`d.outposts`);
			equal(
				back.map((o) => o.n),
				[1],
				"the base drawn from home",
			);
			less(back[0].vertices, seen[0].vertices, "a new base is less to draw than the town");
		},
	},
	{
		name: "upper",
		about: "An upper deck goes over a low build and not over one taller than its clearance; a house is built on it; nothing that needs the water is",
		async run(ctx) {
			const game = await town(ctx);
			const decks = await game.g(`Object.fromEntries(d.areas.map((a) => [a.use, a.i]))`);
			// A Hamlet may have one, once its plan is learned: until then the Supplier says where that is done.
			await game.click("[data-supplier]");
			await game.waitDom(`document.querySelector('[data-build] [data-id="upper"] b').textContent === "Workbench"`, { what: "the Supplier to say where the plan is learned" });
			equal(await game.dom(`document.querySelector('[data-build] [data-id="upper"]').hasAttribute("data-locked")`), true, "an upper deck without its plan is marked locked");
			await game.call(`g.testTech("upper")`);
			await game.waitDom(`document.querySelector('[data-build] [data-id="upper"] b').textContent === "60 credits"`, { what: "the Supplier to price an upper deck once its plan is learned" });
			// Through the Supplier, from above: Upper Deck, then tap the farm.
			await game.call(`g.setAbove(true)`);
			await sleep(700);
			await game.click('[data-build] [data-id="upper"]', { dom: true });
			const farm = await game.deckAt(decks.farm);
			const purse = await purseOf(game);
			await game.tap(farm.x, farm.y);
			await game.waitFor(`d.layers.length === 1`, { what: "an upper deck over the farm" });
			close(await spentSince(game, purse), 60, 1.5, "what an upper deck costs");
			const layer = await game.g(`d.layers[0]`);
			equal([layer.under, layer.below, layer.above], [decks.farm, "farm", "bare"], "the layer");
			// Nothing that stands taller than the clearance can go under one. Which builds those are is the models' business:
			// ask for their heights, put the tallest on a deck, and see it refused.
			const heights = await game.call(`g.testExtents().map(([id, levels]) => [id, levels[0][0]])`);
			const [tall, height] = heights.filter(([id]) => !["port", "aquarium", "station"].includes(id)).sort((p, q) => q[1] - p[1])[0];
			more(height, 0.9, `the tallest build (${tall}) against the clearance under an upper deck`);
			await game.call(`[g.testBuildAt(${decks.fish}, "bare"), g.testBuildAt(${decks.fish}, "${tall}")]`);
			equal(await game.call(`g.testUpper(${decks.fish})`), -1, `an upper deck over a ${tall}, ${height} tall`);
			equal(await game.g(`d.layers.length`), 1, "upper decks after one was refused");
			// A house goes on the upper deck; a fish pen does not.
			equal(await game.call(`g.testBuildAt(${layer.upper}, "fish")`), false, "a fish pen on an upper deck");
			await game.click('[data-build] [data-id="house"]', { dom: true });
			const up = await game.deckAt(layer.upper);
			await game.tap(up.x, up.y);
			await game.waitFor(`d.layers[0].above === "house"`, { what: "a house on the upper deck" });
			await game.call(`g.testSettle(99)`);
			const flow = await game.g(`({ jobs: d.flow.jobs, residents: d.residents, farms: d.flow.foodBy.farms })`);
			more(flow.farms, 0, "the farm underneath still grows");
			atLeast(flow.residents, 15, "three houses' residents");
			less(flow.jobs, 99, "jobs");
			// It counts as a platform for the anchors.
			equal(await game.g(`d.anchoring.need`), 8, "platforms to hold with an upper deck");
		},
	},
	{
		name: "below",
		about: "Below takes the view under the water and back; the Supplier then lists seabed builds, and a tap on the bottom places one",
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
			// The Supplier's list is the seabed's now.
			await game.click("[data-supplier]");
			const listed = await game.dom(`[...document.querySelectorAll("[data-build] button")].filter((b) => getComputedStyle(b).display !== "none" && !b.hidden).map((b) => b.dataset.id)`);
			for (const id of ["habitat", "foundation", "anchor"]) truthy(listed.includes(id), `${id} is listed below (${listed})`);
			falsy(listed.includes("house"), "a house is listed below");
			equal(await game.dom(`document.querySelector('[data-build] [data-id="foundation"] b').textContent`), "Town", "what a Hamlet is told of foundations: the tier they wait for");
			// A habitat on the bottom, clear of the town: tap the water's floor.
			await game.click('[data-build] [data-id="habitat"]', { dom: true });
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
			const listedAbove = await game.dom(`[...document.querySelectorAll("[data-build] button")].filter((b) => getComputedStyle(b).display !== "none" && !b.hidden).map((b) => b.dataset.id)`);
			truthy(listedAbove.includes("house") && !listedAbove.includes("habitat"), `the list above is the decks' again (${listedAbove})`);
		},
	},
];
