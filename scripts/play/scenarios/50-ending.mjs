/**
 * The end of the Colonist's story: level 100 with a large base, the cards of the ending, the closing line, and the
 * town carried on as its Mayor.
 */
import { atLeast, equal, includes, less, matches, more, truthy } from "../lib/expect.mjs";
import { until } from "../lib/game.mjs";

const CLOSING = "Rumours spread around the world, and people began building floating communities of their own.";

export default [
	{
		name: "level-100",
		about: "Level 100 alone does not end it: the readout says what the ending still waits for (people, platforms, a second base, nights)",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Medium", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			equal(await game.call(`g.testLevel(100)`), 100, "the level set");
			const top = await game.g(`({ level: d.body.level, kit: d.body.kit, view: d.saga.view, finale: d.saga.finale })`);
			equal(top.kit, { life: 7, carry: 48, breath: 60, pace: 1.4 }, "the kit at level 100");
			equal(top.finale, null, "the ending has not begun");
			await game.waitText("[data-hud]", /LEVEL 100 \/ 100/i);
			matches(await game.text("[data-hud]"), /PEOPLE 0 \/ 60.*PLATFORMS 2 \/ 40.*BASES 1 \/ 2.*NIGHTS 0 \/ 30/i, "what the ending waits for");
			await game.waitText("[data-self]", /LEVEL \| 100/i);
		},
	},
	{
		name: "ending-count",
		about: "The seaplane makes a low pass over the town, turns, and lands beside the quay before a word is said; and everyone aboard when it comes is on the closing screen: nobody packs and no wave strikes while the ending is told",
		timeout: 300000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Hard", name: "Mara Voe" });
			await game.call(`[g.testOpening(true), g.setWeather("Clear"), g.testNight(0.2)]`);
			// A port for a tug of the fleet's, then homes with nothing to eat and no power: people who would pack.
			const first = await game.g(`d.areas.find((a) => a.use === "bare").i`);
			equal(await game.call(`g.testBuildAt(${first}, "port")`), true, "a second port");
			for (let n = 0; n < 6; n++) {
				await game.call(`g.testOrder("flotation")`);
				for (let k = 0; k < 12 && (await game.g(`d.orders.length`)) > 0; k++) await game.call(`[g.testRun(4), g.testNight(0.2)]`);
			}
			const bare = await game.g(`d.areas.filter((a) => a.use === "bare").map((a) => a.i)`);
			atLeast(bare.length, 6, "decks brought in to build on");
			for (const i of bare) await game.call(`g.testBuildAt(${i}, "house")`);
			const aboard = await game.call(`g.testSettle(999)`);
			atLeast(aboard, 12, "people aboard");
			await game.call(`[g.testRun(30), g.testNight(0.2)]`);
			for (let n = 0; n < 3 && (await game.card()); n++) await game.call(`g.testAnswer(0)`);
			const before = await game.g(`({ everyone: d.everyone, residents: d.residents, homes: d.homes, quay: d.areas[0], focus: g.focus() })`);
			equal(before.everyone, aboard, "nobody has left yet");
			truthy(
				before.homes.some((home) => home.mood === "sad" && home.sad > 5),
				`some households are unhappy enough to leave in time (${JSON.stringify(before.homes)})`,
			);
			// The ending. The plane is watched all the way down.
			await game.call(`[g.testLevel(100), g.testEnding()]`);
			for (let n = 0; n < 40 && !(await game.g(`d.saga.finale !== null`)); n++) await game.call(`[g.testRun(1), g.testNight(0.2)]`);
			truthy(await game.g(`d.saga.finale !== null`), "the ending has begun");
			const town = await game.g(`({ x: d.me.x, z: d.me.z, decks: d.areas.map((a) => [a.x, a.z]) })`);
			const middle = { x: town.decks.reduce((sum, d) => sum + d[0], 0) / town.decks.length, z: town.decks.reduce((sum, d) => sum + d[1], 0) / town.decks.length };
			const track = [];
			for (let n = 0; n < 90; n++) {
				const f = await game.g(`({ ...d.saga.finale, card: d.saga.telling })`);
				track.push({ t: f.since, x: f.plane[0], y: f.plane[1], z: f.plane[2], card: f.card });
				if (f.since > 30) break;
				await game.call(`g.testRun(0.4)`);
			}
			const flying = track.filter((p) => p.t < 28);
			equal(
				flying.every((p) => p.card === null),
				true,
				"no card comes up while the plane is still on its way in",
			);
			const over = flying.filter((p) => Math.hypot(p.x - middle.x, p.z - middle.z) < 2.5);
			atLeast(over.length, 1, `a moment right over the town (${flying.map((p) => Math.hypot(p.x - middle.x, p.z - middle.z).toFixed(0)).join(" ")})`);
			for (const p of over) {
				more(p.y, 1.5, "its height over the roofs on the pass");
				less(p.y, 8, "a low pass");
				less(p.t, 8, "the pass comes first");
			}
			more(Math.max(...flying.filter((p) => p.t > 8 && p.t < 19).map((p) => Math.hypot(p.x - middle.x, p.z - middle.z))), 15, "how far out it goes on its turn");
			const down = track.at(-1);
			equal(down.y, 0, "on the water at the end");
			const quay = town.decks[0];
			less(Math.hypot(down.x - quay[0], down.z - quay[1]), 5, "beside the quay at the end");
			const touch = track.find((p) => p.y <= 0.001);
			more(Math.hypot(touch.x - down.x, touch.z - down.z), 5, "the length of its run on the water");
			// The cards, with the town left to run a good while between each: longer in all than anybody's patience.
			const counts = [];
			for (let n = 0; n < 40 && !(await game.visible("[data-closing]")); n++) {
				await game.call(`g.testRun(20)`);
				await game.call(`g.testAnswer(0)`);
				counts.push(await game.g(`d.everyone`));
			}
			await game.waitVisible("[data-closing]", { timeout: 60000 });
			atLeast(counts.length, 4, "cards answered");
			equal(
				counts.every((n) => n === before.everyone),
				true,
				`everyone stays through the ending (${counts})`,
			);
			matches(await game.text("[data-closing-day]"), new RegExp(`\\b${before.everyone} ABOARD`, "i"), "the closing screen's count is the count before the ending");
		},
	},
	{
		name: "closing",
		about: "The ending, card by card, to the closing line; then Carry on as Mayor: the same town, a Mayor's, with the survivor remembered",
		timeout: 180000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Medium", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.call(`[g.testGive("wood", 9, true), g.testLevel(100), g.testEnding()]`);
			// The mail plane comes in; the cards follow, each answered on the card.
			await game.waitFor(`d.saga.finale !== null`, { timeout: 30000, what: "the ending to begin" });
			const told = [];
			for (let n = 0; n < 12; n++) {
				const up = await until(async () => (await game.visible("[data-closing]")) || ((await game.g(`d.saga.telling && d.saga.kind === "ending"`)) ? "card" : false), { timeout: 60000, what: `ending card ${n + 1} or the closing` });
				if (up !== "card") break;
				told.push(await game.answer(0, { click: true }));
			}
			atLeast(told.length, 4, `cards in the ending (${told})`);
			equal(new Set(told).size, told.length, "each ending card comes once");
			await game.waitVisible("[data-closing]", { timeout: 60000 });
			// The closing line, word for word, and how the run went.
			await game.waitText("[data-closing-line]", /Rumours/i, { timeout: 30000 });
			equal(await game.dom(`document.querySelector("[data-closing-line]").textContent.trim()`), CLOSING, "the closing line");
			matches(await game.text("[data-closing-day]"), /DAY \d+/i, "the day it ended");
			truthy((await game.text("[data-closing-lines]")).length > 20, "what was chosen is told");
			const done = await game.g(`({ done: d.body.done, choices: d.story.choices, play: d.play })`);
			equal(done.done, true, "the run is marked finished");
			truthy(done.choices.told && done.choices.said, `what was told and said is remembered (${JSON.stringify(done.choices)})`);
			// The survivor is kept apart from the save, for every later town.
			const legend = await game.dom(`JSON.parse(localStorage.getItem("free-at-sea:legend:1"))`);
			equal(legend.name, "Mara Voe", "the legend's name");
			truthy(legend.detail.length > 10, "a sentence about the survivor");
			// Carry on as Mayor.
			truthy(await game.visible("[data-closing-new]"), "a new community is offered");
			await game.click("[data-closing-mayor]");
			await game.waitFor(`d.play === "mayor"`, { timeout: 30000, what: "the town to open as a Mayor's" });
			const mayor = await game.g(`({ credits: d.credits, uses: d.areas.map((a) => a.use).sort(), colonist: g.colonist, store: d.body.store })`);
			equal(mayor.colonist, false, "nobody is on foot");
			more(mayor.credits, 10, "the news crew's fee is in the purse");
			equal(mayor.uses, ["bare", "port"], "the same decks");
			// Otto's first card to a Mayor names them.
			await game.waitFor(`d.story.telling`, { timeout: 30000, what: "the Mayor's first card" });
			includes(await game.text("[data-incident]"), "Mara Voe", "the Mayor's first card");
			await game.answer(0, { click: true });
			// And the save is a Mayor's from here.
			await game.reload();
			await game.resume();
			equal(await game.g(`d.play`), "mayor", "the game after Continue");
		},
	},
];
