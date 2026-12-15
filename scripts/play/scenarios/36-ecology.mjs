/**
 * The living bottom (ecology.ts, boids.ts): rocks, coral and plants are laid round a swimmer by the water they are in,
 * with the animals that live with each; what a player plants grows and fills with fish, and the schools cost little.
 */
import { equal, more } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

/** Puts the view just over the bottom a few strokes off the raft, looking along it; lets a few frames be drawn. */
const under = async (game, dx = 6, dz = 3) => {
	const drift = await game.call(`g.testAfloat().adrift`);
	const [x, z] = [dx + drift.x, dz + drift.z];
	const floor = await game.call(`g.testFloor(${x}, ${z})`);
	await game.call(`[g.testEye(${x}, ${floor + 0.4}, ${z}, ${x + 1.5}, ${floor + 0.1}, ${z + 0.6}), g.testRun(0.3)]`);
	await sleep(1500);
	return { x, z, floor };
};

export default [
	{
		name: "habitats",
		about: "Warm water has coral with reef fish schooling round it, seagrass with silversides and crabs on the rock; planted coral grows from a sprig and fish come to it",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe", map: "Tropics" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const spot = await under(game);
			const life = await game.call(`g.testEcology()`);
			ctx.note(`plants ${JSON.stringify(life.plants)} · life ${JSON.stringify(life.life)} · cost ${JSON.stringify(life.cost)}`);
			more(life.plants.branch + life.plants.brain + life.plants.table, 10, "coral round the swimmer");
			equal(life.plants.kelp, 0, "no kelp in warm water");
			more(life.drawn.damsel + life.drawn.anthias, 20, "reef fish schooling near");
			more(life.life.crab, 2, "crabs on the bottom");
			// Planted a few strokes off, on bare bottom: a sprig.
			let planted = false;
			for (let n = 0; n < 8 && !planted; n++) {
				await game.call(`[g.testEye(${spot.x + n * 0.5}, ${spot.floor + 0.4}, ${spot.z - n * 0.4}, ${spot.x + n * 0.5 + 1.5}, ${spot.floor + 0.1}, ${spot.z - n * 0.4 + 0.6}), g.testRun(0.1)]`);
				planted = await game.call(`g.testSpawnLife("table")`);
			}
			equal(planted, true, "a table coral planted ahead");
			const sprig = await game.call(`g.testEcoNear("table")`);
			ctx.note(`planted at ${sprig.grown.toFixed(2)} grown`);
			// It grows on the game's own time: thirty seconds of it put on a quarter of its size.
			await game.call(`g.testRun(30)`);
			const half = await game.call(`g.testEcoNear("table")`);
			more(half.grown, sprig.grown + 0.15, "grown on the game's time");
			await game.call(`g.testEcoGrow(240)`);
			await sleep(600);
			const grown = await game.call(`g.testEcoNear("table")`);
			equal(grown.grown, 1, "the coral has grown");
			equal(await game.call(`g.testSpawnLife("crab", 6)`), true, "crabs let go");
			equal(await game.call(`g.testSpawnLife("nothing")`), false, "nothing of an unknown kind");
			// Cleared (dug out): the coral goes, and the ground stays bare.
			const at = await game.call(`g.testEcoNear("table")`);
			more(await game.call(`g.testEcoClear(${at.x}, ${at.z}, 0.3)`), 0, "growth cleared");
			const left = await game.call(`g.testEcoNear("table")`);
			more(left ? Math.hypot(left.x - at.x, left.z - at.z) : 1, 0.29, "no table coral left in the cleared ground");
			const after = await game.call(`g.testEcology()`);
			more(after.cost.boids, -1, "the schools are timed");
			ctx.note(`boids ${after.cost.boids.toFixed(3)} ms for ${after.cost.fish} fish, the rest ${(after.cost.draw + after.cost.model).toFixed(3)} ms`);
			await game.page.screenshot("test-results/shots/ecology-warm.png");
			await game.call(`g.testEye()`);
		},
	},
	{
		name: "kelp",
		about: "Cold water has kelp forests with perch among them and urchins on the rock, and no coral",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", map: "Arctic", place: "Open Ocean" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			await under(game);
			const life = await game.call(`g.testEcology()`);
			ctx.note(`plants ${JSON.stringify(life.plants)} · life ${JSON.stringify(life.life)}`);
			more(life.plants.kelp, 10, "kelp round the swimmer");
			equal(life.plants.branch + life.plants.brain + life.plants.table, 0, "no coral in cold water");
			more(life.life.perch, 4, "perch in the kelp");
			equal(life.life.damsel, 0, "no reef fish");
			await game.call(`g.testEye()`);
		},
	},
];
