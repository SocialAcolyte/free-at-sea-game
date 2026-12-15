/**
 * The base, from the start screen: founding it, what the kit it is built with makes, who sleeps in it, what a shift
 * pays. The hex raft it is founded on is only a floor: nothing is ordered or built on it.
 */
import { atLeast, close, equal, falsy, includes, less, matches, more, truthy } from "../lib/expect.mjs";
import { row } from "../lib/game.mjs";

/** A Creative world: everything is free and nobody leaves, so a scenario can lay out exactly the base it wants. */
const creative = async (ctx, world = {}) => {
	const game = await ctx.open();
	await game.begin({ mode: "Creative", ...world });
	return game;
};

/** Stands the colonist on the raft in clear weather, for the kit to be laid off it. */
const onQuay = (game) => game.call(`[g.setWeather("Clear"), g.testStand(0, 0), g.testRun(0.3)]`);

export default [
	{
		name: "moving-parts",
		about: "The starter raft's crane stands still with nothing to lift; given a load its hook runs out along the jib over the water and back, lowering the load at each end",
		async run(ctx) {
			const game = await creative(ctx);
			const at = async () => game.g(`Object.fromEntries(d.movers.filter((m) => m.build === "crane").map((m) => [m.kind, m]))`);
			await game.call(`g.testRun(0.5)`);
			const start = await at();
			truthy(start.carriage?.shown && start.load?.shown, "the crane's hook and its load are out on the starter raft");
			// With nothing to lift it stands still.
			const idle = [];
			for (let n = 0; n < 6; n++) {
				await game.call(`g.testRun(1)`);
				idle.push(await at());
			}
			less(Math.max(...idle.map((m) => m.carriage.out)) - Math.min(...idle.map((m) => m.carriage.out)), 0.001, "the hook stays where it is with nothing to lift");
			// Given a load, it runs its round: out past the deck's edge (a cell and a half along the jib) and back.
			await game.call(`g.testCrane(40)`);
			const seen = [];
			for (let n = 0; n < 24; n++) {
				await game.call(`g.testRun(0.5)`);
				seen.push(await at());
			}
			more(Math.max(...seen.map((m) => m.carriage.out)) - Math.min(...seen.map((m) => m.carriage.out)), 0.15, "how far the hook runs along the jib");
			more(Math.max(...seen.map((m) => m.load.y)) - Math.min(...seen.map((m) => m.load.y)), 0.1, "how far the load is lowered");
		},
	},
	{
		name: "planter-pick",
		about: "A planter under open sky ripens fruit a shift at a time, to be picked with F beside it; a drone dock's drones bring in what is ripe into the store",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium" });
			await game.call(`[g.setWeather("Clear"), g.testStand(0, 0), g.testRun(0.3)]`);
			const at = (await game.call(`g.testBlocks()`)).at;
			equal(await game.lay([[-1, -1, -1, "planter"]]), 1, "a planter on the starter raft");
			const ripe = async () => Object.values(await game.g(`d.hoppers`)).reduce((sum, n) => sum + n, 0);
			for (let k = 0; k < 80 && (await ripe()) < 1; k++) await game.call(`g.testShift()`);
			const n = Math.floor(await ripe());
			atLeast(n, 1, "fruit ripe on the planter after some shifts");
			// Beside it, F picks what is ripe into the bag.
			const me = await game.g(`({ x: d.me.x, z: d.me.z })`);
			const by = (await game.call(`g.testCellAt([${at[0]}, -1, ${at[2] - 1}])`)).middle;
			await game.call(`[g.testStand(${by.x - me.x}, ${by.z - me.z}, -0.25), g.testRun(0.3)]`);
			matches(await game.waitText("[data-prompt]", /PICK THE PLANTER/i), /PICK THE PLANTER: \d+ FRUIT/i, "what F does beside a ripe planter");
			const bag = await game.g(`d.body.bag.fruit ?? 0`);
			await game.page.press("f");
			await game.waitFor(`(d.body.bag.fruit ?? 0) > ${bag}`, { what: "the fruit to be in the bag" });
			equal((await game.g(`d.body.bag.fruit ?? 0`)) - bag, n, "fruit picked");
			less(await ripe(), 1, "what is left on the planter");
			// With no drone dock, what ripens waits to be picked.
			for (let k = 0; k < 80 && (await ripe()) < 1; k++) await game.call(`g.testShift()`);
			atLeast(await ripe(), 1, "ripe again, and nobody has picked it");
			// With a drone dock on the raft, the drones bring it in.
			equal(await game.lay([[1, -1, -2, "dock"]]), 1, "a drone dock on the raft");
			const store = await game.g(`d.body.store.fruit ?? 0`);
			await game.call(`g.testShift()`);
			atLeast((await game.g(`d.body.store.fruit ?? 0`)) - store, 1, "fruit the drones brought into the store");
			less(await ripe(), 1, "what the drones left on the planter");
		},
	},
	{
		name: "found",
		about: "New World, a look, the world and how hard, a site, Establish: the starter raft built with the kit and no hex decks, the player's own tug, its size in its account, and no Supplier to buy from",
		async run(ctx) {
			const game = await ctx.open();
			equal(await game.visible("[data-continue]"), false, "Continue is offered with nothing saved");
			await game.begin({ mode: "Medium", map: "High Seas", place: "Open Ocean" });
			const start = await game.g(`({ residents: d.residents, tugs: d.tugs.length, size: g.size(), town: g.town(), drift: d.drift.state, wet: d.swimmer.wet, card: d.story.telling ?? null, cells: d.kit.cells, counts: d.kit.counts, y: d.me.y })`);
			equal(start.residents, 0, "residents at the founding");
			equal(start.tugs, 1, "tugs at the founding: the player's own");
			more(start.size, 20, "the size at the founding: the starter raft's cells and its machines");
			equal(start.town.climate, "high-seas", "the climate chosen");
			equal(Object.keys(start.town).sort(), ["climate"], "what a base is run by: no taxes");
			equal(start.drift, "Anchored", "a new base is anchored");
			equal(start.cells, 20, "the starter raft's cells of deck");
			equal(
				["float", "floor", "rail", "solar", "tank", "bunk", "workbench", "fueltank", "lamp", "cleat", "crane"].map((id) => start.counts[id] ?? 0),
				[20, 20, 13, 1, 1, 1, 1, 1, 1, 1, 1],
				"the starter raft: pontoons decked over, rails on three sides, a panel, a tank, a bunk, the workbench, the fuel tank, a lamp, a cleat and the crane",
			);
			equal([start.wet, start.card, start.y], [false, null, -0.25], "the player stands on the starter raft's deck, with no card to read first");
			// The readouts say what the game says: the body's own at once, the base's behind the Town word.
			matches(await game.waitText("[data-goals]", /AFLOAT/i), /TAKE 3 THINGS/i, "the goal line: the first chapter and its first step");
			includes((await game.call(`g.explain("size")`)).lines.join(" | "), "20 cells of deck", "and the size's account");
			matches(await game.text("[data-self]"), new RegExp(`SIZE[\\s|]*${start.size}`, "i"), "the size among the body's readouts");
			falsy(await game.exists("[data-supplier]"), "there is no Supplier to open");
			falsy(await game.exists("[data-build]"), "nor a list of his");
			await game.click("[data-town-open]");
			const hud = await game.waitText("[data-hud]", /DECK \| 20/i);
			falsy(/CREDITS/i.test(hud), `there is no purse among the readouts (${hud})`);
			matches(hud, /ANCHORED/i, "the drift readout");
			falsy(/PLATFORMS|JOBS|STOCK|HARBOUR/i.test(hud), `the platforms, jobs, stock and harbour readouts are gone (${hud})`);
		},
	},
	{
		name: "seabed-picker",
		about: "The parts picker has the seabed builds where the town's used to be",
		async run(ctx) {
			const game = await creative(ctx);
			await game.click(`[data-hotbar] [data-picker-open]`);
			await game.waitVisible("[data-picker]");
			const seabed = await game.dom(`[...document.querySelectorAll("[data-picker] [data-sea]")].map((el) => el.dataset.sea)`);
			equal(seabed.sort(), ["anchor", "coral", "foundation", "habitat", "kelp", "rig"], "every seabed build is in the picker");
			falsy(await game.exists("[data-picker] [data-town]"), "and no deck-scale build of the old town");
		},
	},
	{
		name: "kit-flows",
		about: "Power, food and water come from the parts laid: panels make power, a hydroponic bed food, a desalinator water; a bunk sleeps two, whoever has no bunk waits and the readout says so, and too many mouths for the water make the base short",
		async run(ctx) {
			const game = await creative(ctx, { map: "High Seas" });
			await onQuay(game);
			// What the starter raft has already: counted against, so what is laid here is what is added.
			const start = await game.g(`({ cells: d.kit.cells, machines: d.kit.machines, bunks: d.kit.counts.bunk ?? 0 })`);
			const laid = await game.lay([...row("floor", 8), ...row("bunk", 2), ...row("solar", 2, 2), ...row("bed", 1, 4), ...row("desal", 1, 5)]);
			equal(laid, 14, "eight decks and six parts on them");
			await game.call(`[g.testRun(0.3), g.testSettle(10)]`);
			const one = await game.g(
				`({ residents: d.residents, waiting: d.waiting, cells: d.kit.cells, machines: d.kit.machines, power: d.flow.powerBy.parts, used: d.flow.powerUsed, food: d.flow.foodBy.parts, water: d.flow.waterBy.parts, drunk: d.flow.waterDrunk })`,
			);
			equal([one.cells - start.cells, one.machines - start.machines], [8, 4], "eight cells of deck more, and the panels, the bed and the desalinator are machines");
			const sleep = (start.bunks + 2) * 2;
			equal([one.residents, one.waiting], [sleep, 10 - sleep], "two bunks more, and the raft's own, sleep two each; the rest of the ten who came wait for a bunk");
			more(one.power, 0, "the panels make power");
			more(one.used, 0, "the sleepers and the machines draw it");
			more(one.food, 0, "the bed grows food");
			more(one.water, 0, "the desalinator makes water");
			close(one.drunk, one.residents * 0.2, 1e-6, "what the residents drink");
			await game.click("[data-town-open]");
			matches(await game.waitText("[data-hud]", /WAITING FOR A BUNK/i), new RegExp(`${10 - sleep} WAITING FOR A BUNK`, "i"), "the readout says who waits for a bunk");
			const told = (await game.call(`g.explain("residents")`)).lines.join(" | ");
			includes(told, `${sleep} with a bunk`, "the residents readout counts the bunks");
			includes(told, `${10 - sleep} more waiting`, "and who waits");
			// Many more bunks than one desalinator can water: water runs short, mood falls, and it shows.
			equal(await game.lay([...row("floor", 60, 10), ...row("bunk", 60, 10)]), 120, "sixty decks more, a bunk on each");
			await game.call(`[g.testRun(0.3), g.testSettle(200)]`);
			await game.waitFor(`d.flow.watered < 1`, { what: "the water to run short" });
			const dry = await game.g(`({ made: d.flow.waterMade, drunk: d.flow.waterDrunk, watered: d.flow.watered, residents: d.residents })`);
			equal(dry.residents, (start.bunks + 62) * 2, "two in each of the sixty-two bunks laid and the raft's own");
			close(dry.watered, dry.made / dry.drunk, 1e-6, "the share of water there is");
			less((await game.g(`d.pressures`)).Thirsty, 0, "mood lost to the shortage");
			await game.waitDom(`document.querySelector("[data-water]").parentElement.hasAttribute("data-short")`, { what: "the water readout to be marked short" });
			truthy(
				(await game.call(`g.explain("water")`)).lines.some((line) => /^Short: mood −/.test(line)),
				"and it says why",
			);
		},
	},
];
