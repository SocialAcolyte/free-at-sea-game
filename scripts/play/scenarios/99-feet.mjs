import { close } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

export default [
	{
		name: "feet",
		about: "The sea and the decks are drawn by the game's own clock, so whoever stands on a deck stays on its planks as the swell passes, however far the game's clock has fallen behind the frames' (a stall, a tab left and come back to)",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Storm"), g.testNight(0.3), g.testStand(0.5, 0.35), g.testRun(0.3)]`);
			await game.click(`[data-view="above"]`);
			// The game's clock is run on by seconds the frames never saw, as a stall leaves it.
			await game.call(`g.testRun(7.7)`);
			await sleep(300);
			const clocks = await game.call(`g.testClocks()`);
			close(clocks.drawn, clocks.game, 0.2, "the sea is drawn by the game's clock");
			const [me, drift] = [await game.g(`d.me`), await game.g(`d.drift`)];
			await game.call(`[g.testEye(${me.x + drift.x + 0.5}, 0.9, ${me.z + drift.z + 0.3}, ${me.x + drift.x}, 0.3, ${me.z + drift.z}), g.testRun(0.02)]`);
			await sleep(250);
			await game.page.screenshot("test-results/shots/feet.png");
		},
	},
];
