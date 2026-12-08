/**
 * The base, from the start screen: founding it, what the kit it is built with makes, who sleeps in it, what a shift
 * pays, and the taxes. The hex raft it is founded on is only a floor: nothing is ordered or built on it.
 */
import { atLeast, close, equal, falsy, includes, less, matches, more, truthy } from "../lib/expect.mjs";
import { row } from "../lib/game.mjs";

/** A Creative world: everything is free and nobody leaves, so a scenario can lay out exactly the base it wants. */
const creative = async (ctx, world = {}) => {
	const game = await ctx.open();
	await game.begin({ mode: "Creative", ...world });
	return game;
};

/** Opens one of the base's lists (hall, bases, fleet, sea) the way a player does: the corner's Town word, then the list's own. */
const list = async (game, name) => {
	if (await game.visible(`[data-${name}]`)) return;
	if (!(await game.dom(`document.querySelector("[data-town-open]").getAttribute("aria-expanded") === "true"`))) await game.click("[data-town-open]");
	await game.click(`[data-town] [data-list="${name}"]`);
	await game.waitVisible(`[data-${name}]`);
};

/** Stands the colonist on the quay in clear weather, for the kit to be laid off it. */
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
		about: "A planter under open sky ripens fruit a shift at a time, to be picked with F beside it; from a Hamlet a drone dock's drones bring in what is ripe into the store",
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
			// A Raft has no drones: what ripens waits to be picked.
			for (let k = 0; k < 80 && (await ripe()) < 1; k++) await game.call(`g.testShift()`);
			atLeast(await ripe(), 1, "ripe again, and nobody has picked it");
			// At a Hamlet, with a drone dock on the raft, the drones bring it in.
			equal(await game.call(`g.testTier(2)`), "Hamlet", "the base is put at Hamlet");
			equal(await game.lay([[1, -1, -2, "dock"]]), 1, "a drone dock on the raft");
			const store = await game.g(`d.body.store.fruit ?? 0`);
			await game.call(`g.testShift()`);
			atLeast((await game.g(`d.body.store.fruit ?? 0`)) - store, 1, "fruit the drones brought into the store");
			less(await ripe(), 1, "what the drones left on the planter");
		},
	},
	{
		name: "found",
		about: "New World, a look, the world and how hard, a site, Establish: the starter raft built with the kit and no hex decks, the player's own tug, a few credits, a Raft with Outpost's needs in its account, and no Supplier to buy from",
		async run(ctx) {
			const game = await ctx.open();
			equal(await game.visible("[data-continue]"), false, "Continue is offered with nothing saved");
			await game.begin({ mode: "Medium", map: "High Seas", place: "Open Ocean" });
			const start = await game.g(
				`({ credits: d.credits, residents: d.residents, uses: d.areas.map((a) => a.use), tugs: d.tugs.length, tier: g.tier(), town: g.town(), drift: d.drift.state, bases: d.bases.length, wet: d.swimmer.wet, card: d.story.telling ?? null, cells: d.kit.cells, counts: d.kit.counts, y: d.me.y })`,
			);
			equal(start.credits, 10, "credits a Medium base begins with");
			equal(start.residents, 0, "residents at the founding");
			equal(start.uses, [], "no hex decks: the base is built with the kit from the start");
			equal(start.tugs, 1, "tugs at the founding: the player's own");
			equal(start.tier, { n: 0, name: "Raft" }, "the tier at the founding");
			equal(start.town.climate, "high-seas", "the climate chosen");
			equal(Object.keys(start.town).sort(), ["climate", "fishTax", "mineTax", "tax"], "what a base is run by");
			equal(start.drift, "Anchored", "a new base is anchored");
			equal(start.bases, 1, "bases");
			equal(start.cells, 20, "the starter raft's cells of deck");
			equal(
				["float", "floor", "rail", "solar", "tank", "bunk", "workbench", "fueltank", "lamp", "cleat", "crane"].map((id) => start.counts[id] ?? 0),
				[20, 20, 13, 1, 1, 1, 1, 1, 1, 1, 1],
				"the starter raft: pontoons decked over, rails on three sides, a panel, a tank, a bunk, the workbench, the fuel tank, a lamp, a cleat and the crane",
			);
			equal([start.wet, start.card, start.y], [false, null, -0.25], "the player stands on the starter raft's deck, with no card to read first");
			// The readouts say what the game says: the body's own at once, the base's behind the Town word.
			matches(await game.waitText("[data-goals]", /FIRST STEPS/i), /TAKE 3 THINGS/i, "the goal line: the first step");
			includes((await game.call(`g.explain("tier")`)).lines.join(" | "), "Cells 20 / 50", "and what Outpost takes in the tier's account");
			matches(await game.text("[data-self]"), /RAFT/i, "the tier among the body's readouts");
			falsy(await game.exists("[data-supplier]"), "there is no Supplier to open");
			falsy(await game.exists("[data-build]"), "nor a list of his");
			await game.click("[data-town-open]");
			const hud = await game.waitText("[data-hud]", /CREDITS \| 10/i);
			matches(hud, /DECK \| 20/i, "the deck readout counts the kit's cells");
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
			// Water is asked for from Town on: a Hamlet's next tier counts it, and counts it short.
			await game.call(`g.testTier(2)`);
			const next = await game.g(`d.tier.next`);
			equal(next.label, "Town", "the tier after Hamlet");
			equal(next.items.find((item) => /^Water /.test(item.label))?.done, false, `the next tier asks for water, and has not got it (${next.items.map((item) => item.label).join(" | ")})`);
		},
	},
	{
		name: "pay",
		about: "A shift pays the base its tax on rent from everyone with a bunk; a higher tax pays more and costs mood; the decks' upkeep grows with the cells; the Town Hall has the three rates and nothing of a government",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Easy", map: "High Seas" });
			// A Hamlet from the start, which is what this base comes to: no tier is reached part of the way through.
			await game.call(`[g.testCredits(2000), g.testTier(2)]`);
			await onQuay(game);
			await game.lay([...row("floor", 10), ...row("bunk", 5), ...row("bed", 2, 5), ...row("desal", 1, 7), ...row("solar", 2, 8)]);
			await game.call(`[g.testRun(0.3), g.testSettle(10)]`);
			equal(await game.g(`d.residents`), 10, "five bunks sleep ten, who pay rent");
			// What a shift is said to bring in is what it brings in.
			const said = await game.g(`d.taxes.income - d.taxes.upkeep`);
			more(said, 0, "income a shift at the opening tax");
			includes((await game.call(`g.explain("credits")`)).lines.join(" | "), "Rent", "the credits readout names the rent");
			// Each payer is paid in whole credits and carries its fraction over, so ten shifts are within a few credits of ten quotes.
			const purse = await game.g(`d.credits`);
			await game.shifts(10);
			close((await game.g(`d.credits`)) - purse, said * 10, 4, "what ten shifts paid against ten times the quote");
			// The Town Hall shows the three rates; raising the general one quotes more income and less mood.
			await list(game, "hall");
			const hall = await game.text("[data-hall]");
			for (const word of ["Taxes", "Fish tax", "Mining tax"]) includes(hall, word, "the Town Hall panel");
			falsy(/democracy|government|law|day of rest/i.test(hall), `the Town Hall has a government or laws in it (${hall})`);
			const before = await game.g(`({ rate: d.taxes.rows[0].rate, up: d.taxes.rows[0].up, income: d.taxes.income, taxes: d.pressures.Taxes })`);
			more(before.up.income, before.income, "income quoted for a step up");
			less(before.up.mood, 0, "mood quoted for a step up");
			await game.call(`g.setTax("tax", ${before.up.rate})`);
			const after = await game.g(`({ rate: g.town().tax, income: d.taxes.income, taxes: d.pressures.Taxes })`);
			equal(after.rate, before.up.rate, "the rate after the step");
			close(after.income, before.up.income, 0.01, "income after the step against the quote");
			less(after.taxes, before.taxes, "mood the tax takes");
			// The rate cannot go past its limits.
			await game.call(`g.setTax("tax", 500)`);
			equal(await game.g(`g.town().tax`), 60, "the highest tax");
			await game.call(`g.setTax("tax", -5)`);
			equal(await game.g(`g.town().tax`), 0, "the lowest tax");
			// Changing it again and again is its own trouble.
			more((await game.g(`d.unrest.churn`)) + ((await game.g(`d.unrest.flurry`)) ? 1 : 0), 0, "unrest after a flurry of tax changes");
			// The decks' upkeep is in the same account: a few decks cost nothing, and a lot of them something each shift.
			await game.call(`g.setTax("tax", 20)`);
			const keep = await game.g(`({ upkeep: d.taxes.upkeep, tier: d.tier.upkeep })`);
			equal(keep.upkeep, keep.tier, "the Town Hall's upkeep is the decks'");
			equal(keep.upkeep, 0, "ten cells of deck cost nothing to keep");
			await game.lay(row("floor", 60, 10));
			await game.call(`g.testRun(0.3)`);
			more(await game.g(`d.taxes.upkeep`), keep.upkeep, "seventy cost something to keep");
			equal(await game.call(`typeof g.toggleLaw`), "undefined", "there are no laws to pass");
		},
	},
];
