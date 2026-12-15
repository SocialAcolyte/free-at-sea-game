/**
 * The sky over the open water: a rainbow opposite a low evening sun after a shower, and on a clear night the band of
 * the Milky Way with a shooting star across it. Looked at from the helm, astern of the sun for the bow.
 */
import { mkdirSync } from "node:fs";
import { more, truthy } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

const SHOTS = process.env.AIR_SHOTS ?? "test-results/shots";
const shot = async (game, name, wait = 350) => {
	mkdirSync(SHOTS, { recursive: true });
	await sleep(wait);
	await game.page.screenshot(`${SHOTS}/${name}.png`);
};
const open = async (ctx, at) => {
	const game = await ctx.open();
	await game.begin({ mode: "Medium", name: "Mara Voe" });
	await game.call(`[g.setWeather("Clear"), g.testNight(${at}), g.testRun(0.2)]`);
	for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
	await game.call(`[g.testGo("wreck"), g.testRun(0.5, 1 / 60)]`);
	return game;
};

export default [
	{
		name: "rainbow",
		about: "With the sun low in the evening a rainbow stands opposite it",
		query: { boat: "" },
		timeout: 120000,
		async run(ctx) {
			const game = await open(ctx, 0.57);
			// The sun's azimuth is fixed: the bow lies the other way, so the view is turned to it.
			await game.call(`[g.testVista("rainbow"), g.testRun(8, 1 / 30)]`);
			for (const turn of [0, 1.57, 3.14, 4.71]) {
				await game.call(`[g.testLook(${turn}), g.testRun(0.3, 1 / 30)]`);
				await shot(game, `sky-rainbow-${Math.round(turn * 100)}`);
			}
			more((await game.call(`g.testVista()`)).bow, 0.5, "the bow is up");
		},
	},
	{
		name: "night",
		about: "On a clear night the Milky Way's band shows, and a shooting star crosses it",
		query: { boat: "" },
		timeout: 120000,
		async run(ctx) {
			const game = await open(ctx, 0.8);
			// The sky's light eases from the day it was put to, and the band comes out only once the sky has gone dark.
			await game.call(`[g.testRun(10, 1 / 30)]`);
			// The picture's light eases toward the hour by the page's own frames (main.ts mixLook), not the game's clock:
			// waited for in real time, as many frames as the page draws.
			const band = await until(
				async () => {
					const b = (await game.call(`g.testVista()`)).band;
					return b > 0.5 ? b : 0;
				},
				{ timeout: 20000, what: "the band to come out" },
			).catch(() => 0);
			more(band, 0.5, "the band shows");
			for (const turn of [0, 1.57, 3.14, 4.71]) {
				await game.call(`[g.testLook(${turn}), g.testVista("meteor"), g.testRun(0.25, 1 / 60)]`);
				truthy((await game.call(`g.testVista()`)).meteor, "a shooting star is falling");
				await shot(game, `sky-night-${Math.round(turn * 100)}`, 0);
			}
		},
	},
];
