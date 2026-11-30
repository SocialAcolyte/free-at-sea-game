/**
 * The end of the Colonist's story: level 100 with a large base, the cards of the ending, the closing line, and the
 * town carried on as its Mayor.
 */
import { atLeast, equal, includes, matches, more, truthy } from "../lib/expect.mjs";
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
