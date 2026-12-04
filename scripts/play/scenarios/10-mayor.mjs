/**
 * A Mayor's town, from the start screen: founding it, the yard and the tugs, every kind of build, what a shift
 * makes of it, levels, taxes and laws.
 */
import { atLeast, close, equal, falsy, includes, less, matches, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

/** A Creative world: everything is free and nobody leaves, so a scenario can lay out exactly the town it wants. */
const creative = async (ctx, world = {}) => {
	const game = await ctx.open();
	await game.begin({ play: "Mayor", mode: "Creative", ...world });
	return game;
};

/** The builds every climate sells, and the ones each sells alone. */
const EVERYWHERE = ["grass", "house", "fish", "farm", "mine", "solar", "factory", "port", "comms", "drones", "school", "clinic", "hall", "market", "greenhouse", "tidal"];
const ONLY = { Tropics: ["aquarium"], "High Seas": ["wind", "lighthouse"], Arctic: ["station"] };

export default [
	{
		name: "moving-parts",
		about: "The port's crane stands still with nothing to lift; given a load its hook runs out along the boom over the water and back, lowering the load at each end",
		async run(ctx) {
			const game = await creative(ctx);
			const at = async () => game.g(`Object.fromEntries(d.movers.filter((m) => m.build === "port").map((m) => [m.kind, m]))`);
			const start = await at();
			truthy(start.carriage?.shown && start.load?.shown, "the hook and its load are out once the port has risen");
			// With nothing to lift it stands still.
			const idle = [];
			for (let n = 0; n < 6; n++) {
				await game.call(`g.testRun(1)`);
				idle.push(await at());
			}
			less(Math.max(...idle.map((m) => m.carriage.x)) - Math.min(...idle.map((m) => m.carriage.x)), 0.01, "the hook stays where it is with nothing to lift");
			// Given a load, it runs its round.
			await game.call(`g.testCrane(40)`);
			const seen = [];
			for (let n = 0; n < 16; n++) {
				await game.call(`g.testRun(1)`);
				seen.push(await at());
			}
			more(Math.max(...seen.map((m) => m.carriage.x)) - Math.min(...seen.map((m) => m.carriage.x)), 0.8, "how far the hook runs along the boom");
			more(Math.max(...seen.map((m) => m.load.y)) - Math.min(...seen.map((m) => m.load.y)), 0.15, "how far the load is lowered");
		},
	},
	{
		name: "one-tap",
		about: "A build picked and tapped onto an open berth orders its platform too: the yard builds it, a tug brings it, and the build stands on it as it moors",
		async run(ctx) {
			const game = await creative(ctx);
			const before = await game.g(`d.areas.length`);
			await game.call(`g.setTool("house")`);
			const at = await game.g(`g.testPoint(d.berths[0].x + d.drift.x, d.berths[0].z + d.drift.z)`);
			await game.page.click(at.x, at.y);
			await game.waitFor(`d.areas.length === ${before + 1} && d.areas.some((a) => a.use === "house")`, { timeout: 60000, what: "the house standing on its new platform" });
		},
	},
	{
		name: "found",
		about: "New → Mayor → world, government, difficulty → survey → Establish: a quay, a bare deck, a tug, credits, the first card",
		async run(ctx) {
			const game = await ctx.open();
			equal(await game.visible("[data-continue]"), false, "Continue is offered with nothing saved");
			await game.begin({ play: "Mayor", mode: "Medium", map: "High Seas", place: "Open Ocean", government: "Libertarian" });
			const start = await game.g(`({ play: d.play, credits: d.credits, residents: d.residents, uses: d.areas.map((a) => a.use), tugs: d.tugs.length, rank: d.rank, town: g.town(), drift: d.drift.state, berths: d.berths.length, bases: d.bases.length })`);
			equal(start.play, "mayor", "how the game is played");
			equal(start.credits, 320, "credits a Medium town begins with");
			equal(start.residents, 0, "residents at the founding");
			equal(start.uses.sort(), ["bare", "port"], "what the first two decks are");
			equal(start.tugs, 1, "tugs at the founding");
			equal(start.rank, "Base", "rank at the founding");
			equal(start.town.climate, "high-seas", "the climate chosen");
			equal(start.town.government, "libertarian", "the government chosen");
			equal(start.drift, "Anchored", "a new town is anchored");
			atLeast(start.berths, 1, "open berths round a new town");
			equal(start.bases, 1, "bases");
			// The first card is Otto's, about why there are suddenly floating towns; the founding card follows it.
			await game.waitFor(`d.story.telling === "inspired"`, { what: "the opening card" });
			await game.waitVisible("[data-incident]");
			includes(await game.text("[data-incident]"), "Otto Quay", "who speaks first");
			await game.click("[data-incident] button");
			await game.waitFor(`d.story.seen.includes("inspired") && !d.story.telling`, { what: "the card to be put away" });
			// The readouts say what the game says.
			const hud = await game.waitText("[data-hud]", /CREDITS \| 320/i);
			matches(hud, /PLATFORMS \| 2/i, "the platforms readout");
			matches(hud, /ANCHORED/i, "the drift readout");
			matches(hud, /TO COLONY/i, "the goal line");
		},
	},
	{
		name: "order",
		about: "Supplier → Flotation → tap a berth: credits are taken, the yard builds it, a tug tows it in, and it moors bare",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Mayor", mode: "Medium" });
			await game.answer();
			const before = await game.g(`({ credits: d.credits, decks: d.areas.length, berths: d.berths.length })`);
			await game.click("[data-supplier]");
			await game.click('[data-build] [data-id="flotation"]');
			const berth = await game.g(`g.testPoint(d.berths[0].x + d.drift.x, d.berths[0].z + d.drift.z)`);
			await game.page.click(berth.x, berth.y);
			await game.waitFor(`d.orders.length === 1`, { what: "the order to be taken" });
			const ordered = await game.g(`({ credits: d.credits, fleet: d.fleet })`);
			equal(before.credits - ordered.credits, 30, "what a Flotation costs at Medium");
			equal(ordered.fleet.orders[0].kind, "Flotation", "what the yard is building");
			equal(ordered.fleet.orders[0].phase, "building", "the order's first phase");
			// It can be seen in the Fleet list.
			await game.click("[data-fleet-open]");
			await game.waitVisible("[data-fleet]");
			includes(await game.text("[data-fleet]"), "Flotation", "the Fleet list");
			await game.click("[data-fleet-open]");
			await game.waitFor(`d.orders.length === 0 && d.areas.length === ${before.decks + 1}`, { timeout: 60000, what: "the platform to be towed in and moored" });
			const after = await game.g(`({ uses: d.areas.map((a) => a.use), tugs: d.tugs.map((t) => t.job), platforms: d.anchoring.need })`);
			equal(after.uses.filter((use) => use === "bare").length, 2, "bare decks once it is moored");
			equal(after.platforms, 3, "platforms the anchors must hold");
			// A street and a dock are built by the same yard, and are what they are when they arrive.
			const taken = await game.call(`[g.testOrder("street"), g.testOrder("dock")]`);
			truthy(
				taken.every((i) => i >= 0),
				`a street and a dock are taken (${taken})`,
			);
			await game.waitFor(`d.orders.length === 0`, { timeout: 60000, what: "the street and the dock to be moored" });
			const uses = await game.g(`d.areas.map((a) => a.use)`);
			truthy(uses.includes("street") && uses.includes("dock"), `a street and a dock among ${uses}`);
			// An order can be cancelled for all of its money back while the yard is still building.
			const purse = await game.g(`d.credits`);
			// The Flotation tool is still in hand.
			const next = await game.g(`g.testPoint(d.berths[0].x + d.drift.x, d.berths[0].z + d.drift.z)`);
			await game.page.click(next.x, next.y);
			await game.waitFor(`d.orders.length === 1`, { what: "a second order to be taken" });
			const open = await game.g(`d.fleet.orders[0]`);
			equal(open.refund, purse - (await game.g(`d.credits`)), "the refund quoted against what was paid");
			equal(await game.call(`g.cancelOrder(${open.i})`), open.refund, "the refund for an order cancelled in the yard");
			equal(await game.g(`[d.credits, d.orders.length]`), [purse, 0], "credits and orders after cancelling");
		},
	},
	...Object.entries(ONLY).map(([map, only]) => ({
		name: `build-${map.toLowerCase().replace(" ", "-")}`,
		about: `Every build the ${map} sells goes up on a deck through the Supplier's list, at all three levels, and none of another climate's is offered`,
		timeout: 150000,
		async run(ctx) {
			const game = await creative(ctx, { map });
			await game.answer();
			const sold = [...EVERYWHERE, ...only];
			const bare = await game.order(sold.length - 1, "flotation", { timeout: 120000 });
			equal(bare.length, sold.length, "bare decks to build on");
			await game.click("[data-supplier]");
			// What the list offers here: its own builds, and nobody else's.
			const listed = await game.dom(`[...document.querySelectorAll("[data-build] button")].filter((b) => !b.hidden && getComputedStyle(b).display !== "none").map((b) => b.dataset.id)`);
			for (const id of sold) truthy(listed.includes(id), `${id} is in the ${map} Supplier's list (${listed})`);
			for (const other of Object.values(ONLY)
				.flat()
				.filter((id) => !only.includes(id)))
				falsy(listed.includes(other), `${other} is offered in the ${map}`);
			for (const [n, id] of sold.entries()) {
				await game.click(`[data-build] [data-id="${id}"]`, { dom: true });
				await game.tapDeck(bare[n]);
				await game.waitFor(`d.areas.find((a) => a.i === ${bare[n]}).use === "${id}"`, { what: `${id} to stand on deck ${bare[n]}` });
			}
			// Each stands, has a line to say for itself, and can be raised twice.
			await game.click('[data-build] [data-id="upgrade"]', { dom: true });
			for (const [n, id] of sold.entries()) {
				for (const level of [2, 3]) {
					await game.tapDeck(bare[n]);
					await game.waitFor(`d.areas.find((a) => a.i === ${bare[n]}).level === ${level}`, { what: `${id} to reach level ${level}` });
				}
				const told = await game.call(`g.describe("${id}")`);
				truthy(told.title && told.lines.length > 0, `${id} describes itself`);
			}
			// Two more taps take it to five, and a tap after that does nothing: five is the top.
			for (const level of [4, 5]) {
				await game.tapDeck(bare[0]);
				await game.waitFor(`d.areas.find((a) => a.i === ${bare[0]}).level === ${level}`, { what: `level ${level}` });
			}
			await game.tapDeck(bare[0]);
			await sleep(200);
			equal(await game.g(`d.areas.find((a) => a.i === ${bare[0]}).level`), 5, "the most a build can be raised to");
			// Clearing a deck leaves it bare.
			await game.click('[data-build] [data-id="clear"]', { dom: true });
			await game.tapDeck(bare[0]);
			await game.waitFor(`d.areas.find((a) => a.i === ${bare[0]}).use === "bare"`, { what: "a cleared deck to be bare" });
			// The town still runs a shift with everything on it.
			await game.shifts(2);
			const flow = await game.g(`d.flow`);
			more(flow.powerMade, 0, "power made by a town with every build");
			more(flow.jobs, 20, "jobs in a town with every build");
		},
	})),
	{
		name: "flows",
		about: "Power and food: what solar, a port, a farm and a pen make, what houses use and eat, shortages, and a shift's pay",
		async run(ctx) {
			const game = await creative(ctx, { map: "High Seas" });
			await game.answer();
			const bare = await game.order(5);
			const [port, first] = [await game.g(`d.areas.find((a) => a.use === "port").i`), bare[0]];
			// One house on the quay's own power: the port makes 6, the house uses 1.
			await game.call(`g.testBuildAt(${first}, "house")`);
			let flow = await game.g(`d.flow`);
			equal([flow.powerMade, flow.powerUsed, flow.powered], [6, 1, 1], "power with a port and a house");
			equal(flow.foodBy.ports, 2, "food a port lands");
			const residents = await game.g(`d.residents`);
			atLeast(residents, 5, "who moves into a house");
			close(flow.foodEaten, residents * 0.2, 1e-6, "what they eat");
			// More houses than the port can power: power is short, and it shows.
			for (const i of bare.slice(1, 4)) await game.call(`g.testBuildAt(${i}, "house")`);
			await game.call(`g.testBuildAt(${bare[4]}, "mine")`);
			flow = await game.g(`d.flow`);
			equal(flow.powerUsed, 8, "power four houses and a mine want");
			close(flow.powered, 6 / 8, 1e-6, "the share of it there is");
			await game.waitText("[data-hud]", /POWER \| 6 \/ 8/i);
			less((await game.g(`d.pressures`))["No power"], 0, "mood lost to the shortage");
			// Solar fixes it; food is short until there is a farm.
			await game.call(`g.testBuildAt(${bare[4]}, "solar")`);
			flow = await game.g(`d.flow`);
			equal([flow.powered, flow.powerBy.solar > 0], [1, true], "power once there is solar");
			const hungry = await game.g(`({ made: d.flow.foodMade, eaten: d.flow.foodEaten, fed: d.flow.fed })`);
			less(hungry.fed, 1, "a town of four houses on a port's 2 food is short");
			const more1 = await game.order(2);
			await game.call(`[g.testBuildAt(${more1[0]}, "farm"), g.testBuildAt(${more1[1]}, "fish")]`);
			flow = await game.g(`d.flow`);
			more(flow.foodBy.farms, 0, "food from the farm");
			more(flow.foodBy.fish, 0, "food from the pen");
			equal(flow.fed, 1, "fed once there is a farm and a pen");
			equal(Math.abs((await game.g(`d.pressures`)).Hungry), 0, "no mood lost to hunger");
			// The explanations add up to what the readouts show.
			const told = await game.call(`g.explain("power")`);
			includes(told.lines.join(" "), "solar", "where the power comes from");
			truthy(
				(await game.call(`g.explain("food")`)).lines.some((line) => /farms/.test(line)),
				"where the food comes from",
			);
			truthy(port !== first, "the quay is not the bare deck");
		},
	},
	{
		name: "water",
		about:
			"Water: the port's plant and the houses' rain against what residents use; bunks built by hand house residents in a Mayor's town too and draw power for them; past what there is, water runs short, mood falls and the rank's need says so; the readouts show it",
		async run(ctx) {
			const game = await creative(ctx, { map: "High Seas" });
			await game.answer();
			await game.call(`[g.setWeather("Clear"), g.testRun(0.3)]`);
			const bare = await game.order(2);
			const WATER = `({ made: d.flow.waterMade, drunk: d.flow.waterDrunk, watered: d.flow.watered, by: d.flow.waterBy, residents: d.residents, draws: d.flow.powerTo.parts })`;
			// The quay's port makes 20 m³ a day, 40 a shift: two hundred people's 100 litres.
			const start = await game.g(WATER);
			close(start.by.ports, 40, 1e-6, "water from the port's plant");
			await game.call(`[g.testBuildAt(${bare[0]}, "house"), g.testBuildAt(${bare[1]}, "house")]`);
			const homes = await game.g(WATER);
			close(homes.by.rain, (2 * (380 * 0.9)) / 365 / 0.5, 1e-6, "rain off two houses");
			close(homes.drunk, homes.residents * 0.2, 1e-6, "what the residents use");
			equal(homes.watered, 1, "enough water for two houses");
			// Bunks built by hand: each sleeps two, as residents, and each sleeper draws a person's 3 kWh a day.
			const at = (await game.call(`g.testBlocks()`)).at;
			const bunks = (from, n) => game.call(`(() => { for (let k = ${from}; k < ${from + n}; k++) g.testBlock(${at[0]} + 14 + (k % 20), Math.floor(k / 400), ${at[2]} + Math.floor(k / 20) % 20, "bunk"); return g.testBlocks().count; })()`);
			await bunks(0, 10);
			await game.call(`g.testRun(0.3)`);
			const slept = await game.g(WATER);
			equal(slept.residents, homes.residents + 20, "ten bunks house twenty more residents");
			close(slept.draws, (20 * 3) / 15, 1e-6, "and draw power for them");
			equal((await game.call(`g.explain("residents")`)).lines[0], `${slept.residents} in 2 houses and 20 bunk beds`, "the residents readout counts the bunks");
			// A bunk room under a deck sleeps four, as residents too.
			more(await game.call(`g.testLower(undefined, "bunks")`), -1, "a bunk room hung under a deck");
			await game.call(`g.testRun(0.3)`);
			const room = await game.g(WATER);
			equal(room.residents, slept.residents + 4, "a bunk room houses four more");
			close(room.draws - slept.draws, (4 * 3) / 15, 1e-6, "and draws power for them");
			// Past what the port and the rain give, water runs short: mood falls, and the next rank's need says so.
			await bunks(10, 100);
			await game.call(`g.testRun(0.3)`);
			const dry = await game.g(WATER);
			equal(dry.residents, homes.residents + 224, "a hundred and ten bunks and the bunk room");
			less(dry.watered, 1, "short of water");
			close(dry.watered, dry.made / dry.drunk, 1e-6, "the share of it there is");
			less((await game.g(`d.pressures`)).Thirsty, 0, "mood lost to the shortage");
			const fmt = (v) => String(Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
			await game.waitText("[data-hud]", new RegExp(`WATER \\| ${fmt(dry.made)} / ${fmt(dry.drunk)}`, "i"));
			truthy(await game.dom(`document.querySelector("[data-water]").parentElement.hasAttribute("data-short")`), "the water readout marked short");
			const told = await game.call(`g.explain("water")`);
			truthy(told.lines.some((line) => /^Short: mood −/.test(line)) && told.lines.some((line) => /rain .*ports 40/.test(line)), `the water readout says why (${told.lines.join(" | ")})`);
			const rank = await game.call(`g.explain("rank")`);
			truthy(
				rank.lines.some((line) => /Water \d+ \/ \d+/.test(line)),
				`the next rank asks for water (${rank.lines.join(" | ")})`,
			);
			const box = await game.dom(`(() => { const b = document.querySelector("[data-water]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			await game.page.move(box.x, box.y);
			await sleep(400);
			await game.page.screenshot("test-results/shots/water-readouts.png");
		},
	},
	{
		name: "pay",
		about: "A shift pays the town its tax on rent and dues; a higher tax pays more and costs mood; laws cost upkeep",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Mayor", mode: "Easy", map: "High Seas", government: "Representative Democracy" });
			await game.answer();
			await game.call(`g.testCredits(2000)`);
			const bare = await game.order(3);
			await game.call(`[g.testBuildAt(${bare[0]}, "house"), g.testBuildAt(${bare[1]}, "house"), g.testBuildAt(${bare[2]}, "farm")]`);
			// What a shift is said to bring in is what it brings in.
			const said = await game.g(`d.taxes.income - d.taxes.upkeep`);
			more(said, 0, "income a shift at the opening tax");
			// Each payer is paid in whole credits and carries its fraction over, so ten shifts are within a credit a payer of ten quotes.
			const purse = await game.g(`d.credits`);
			await game.shifts(10);
			close((await game.g(`d.credits`)) - purse, said * 10, 4, "what ten shifts paid against ten times the quote");
			// The Town Hall shows the three rates; raising the general one quotes more income and less mood.
			await game.click("[data-hall-open]");
			await game.waitVisible("[data-hall]");
			const hall = await game.text("[data-hall]");
			for (const word of ["Representative Democracy", "Fish tax", "Mining tax", "Day of Rest"]) includes(hall, word, "the Town Hall panel");
			const before = await game.g(`({ rate: d.taxes.rows[0].rate, up: d.taxes.rows[0].up, income: d.taxes.income, taxes: d.pressures.Taxes })`);
			more(before.up.income, before.income, "income quoted for a step up");
			less(before.up.mood, 0, "mood quoted for a step up");
			await game.call(`g.setTax("tax", ${before.up.rate})`);
			const after = await game.g(`({ rate: g.town().tax, income: d.taxes.income, taxes: d.pressures.Taxes })`);
			equal(after.rate, before.up.rate, "the rate after the step");
			close(after.income, before.up.income, 0.01, "income after the step against the quote");
			less(after.taxes, before.taxes, "mood the tax takes");
			// A pen's catch is not paid by the shift: it piles up at the pen, and is paid when it is collected.
			const [pen] = await game.order(1);
			await game.call(`[g.testBuildAt(${pen}, "fish"), g.setTax("tax", 20)]`);
			await game.shifts(4);
			const catchOf = await game.g(`d.stock.find((s) => s.use === "fish")`);
			more(catchOf.have, 0, "a pen's catch after four shifts");
			more(catchOf.pay, 0, "what collecting it would pay");
			const held = await game.g(`d.credits`);
			equal(await game.call(`g.testCollect(${catchOf.i})`), [catchOf.i], "what was collected");
			close((await game.g(`d.credits`)) - held, catchOf.pay, 1.01, "what collecting the catch paid");
			equal((await game.g(`d.stock.find((s) => s.use === "fish")`)).have, 0, "the catch once collected");
			// The rate cannot go past its limits.
			await game.call(`g.setTax("tax", 500)`);
			equal(await game.g(`g.town().tax`), 60, "the highest tax");
			await game.call(`g.setTax("tax", -5)`);
			equal(await game.g(`g.town().tax`), 0, "the lowest tax");
			// Changing it again and again is its own trouble.
			more((await game.g(`d.unrest.churn`)) + ((await game.g(`d.unrest.flurry`)) ? 1 : 0), 0, "unrest after a flurry of tax changes");
			// A law costs its upkeep each shift, and can be repealed.
			await game.call(`g.setTax("tax", 20)`);
			const calm = await game.g(`d.taxes.upkeep`);
			await game.call(`g.toggleLaw("school")`);
			equal(await game.g(`[g.town().laws, d.taxes.upkeep - ${calm}]`), [["school"], 3], "Free School and its upkeep");
			await game.call(`g.toggleLaw("school")`);
			equal(await game.g(`g.town().laws`), [], "laws after repeal");
		},
	},
];
