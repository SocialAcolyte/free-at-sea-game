/**
 * One solid world (solid.ts): the camera, a swimmer and what lies on the bottom are never found inside anything solid,
 * at an island's flank under the water, at the starter raft's build and at a village's deck.
 */
import { equal, falsy, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

/** The nearest island's flank from where the colonist is: a point where the land is between 0.6 and 2.5 under the water, and the heading on to its shore. */
const FLANK = `(() => { const o = g.testSolidHere().colonist; let best = null; for (let k = 0; k < 72; k++) { const a = (k / 72) * Math.PI * 2; const [c, s] = [Math.cos(a), Math.sin(a)]; for (let r = 2; r < 220; r += 0.5) { const t = g.testSolid(o.x + c * r, 0, o.z + s * r); if (t.ground.surface === "land" && t.ground.y < -0.6 && t.ground.y > -2.5) { if (!best || r < best.r) best = { a, r, x: o.x + c * r, z: o.z + s * r, y: t.ground.y }; break; } } } return best; })()`;

/** Every quarter of a second for `seconds`, the colonist and (`camera`) the camera checked for being inside anything. */
const watch = async (game, step, seconds, camera = false) => {
	const caught = [];
	for (let t = 0; t < seconds; t += 0.25) {
		await game.call(step);
		if (camera) await sleep(60);
		const here = await game.call(`g.testSolidHere()`);
		if (here.colonist.inside) caught.push({ who: "colonist", at: t, ...here.colonist });
		if (camera && here.camera.inside) caught.push({ who: "camera", at: t, ...here.camera });
	}
	return caught;
};

/** The view from above, turned all the way round where the colonist is: never inside what is solid. */
const roundAbout = async (game) => {
	const caught = [];
	await game.call(`[g.setAbove(true), g.testRun(0.3)]`);
	for (let k = 0; k < 8; k++) {
		// Turned to face each way in turn, the view swings round behind.
		await game.call(`g.testSwimDir(${(k / 8) * Math.PI * 2}, 0)`);
		caught.push(...(await watch(game, `g.testRun(0.25)`, 0.75, true)).filter((c) => c.who === "camera"));
	}
	await game.call(`g.setAbove(false)`);
	return caught;
};

export default [
	{
		name: "flank",
		about: "At an island's flank under the water a swimmer driven at it is stopped against it, never in it; the view from above over its beach keeps over the land; and nothing on the bottom round it lies inside the land",
		timeout: 180000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe" });
			await game.call(`[g.setWeather("Clear"), g.setWaves(0), g.testNight(0.3), g.testRun(0.5)]`);
			const flank = await game.call(FLANK);
			truthy(flank, "an island's flank under the water within reach");
			ctx.note(`flank ${(flank.r * 12).toFixed(0)} m off, ${(flank.y * 12).toFixed(1)} m down`);
			// A swimmer a little over the flank, driven on at the island and down into it.
			await game.call(`[g.testPut(${flank.x}, ${flank.z}, ${Math.max(0.2, -flank.y - 0.4)}), g.testRun(0.1)]`);
			const swam = await watch(game, `g.testSwimDir(${flank.a}, 0.25)`, 4);
			equal(swam, [], "the swimmer is never inside the island");
			const after = await game.call(`g.testSolidHere().colonist`);
			ctx.note(`swimmer ended ${after.wet ? "in the water" : after.ashore ? "ashore" : "aboard"}`);
			// What lies on the bottom round the flank lies on it, not inside it.
			const bottom = await game.call(`g.testSolid(${flank.x}, 0, ${flank.z}, 30)`);
			ctx.note(`${bottom.finds} finds on the bottom within 360 m`);
			equal(bottom.buried, 0, "no find on the bottom lies inside the land");
			// A thing let fall over the flank comes to rest on it, as the land's.
			equal(bottom.rest.surface, "land", "a thing let fall over the flank rests on the land");
			// Up on the beach, the view from above turned all the way round keeps out of the land.
			const shore = await game.call(
				`(() => { const [c, s] = [Math.cos(${flank.a}), Math.sin(${flank.a})]; for (let r = 0; r < 60; r += 0.25) { const [x, z] = [${flank.x} + c * r, ${flank.z} + s * r]; const t = g.testSolid(x, 0, z); if (t.stand && t.stand.y > 0.15) return { x, z, y: t.stand.y }; } return null; })()`,
			);
			truthy(shore, "dry land on from the flank");
			await game.call(`[g.testAshore(${shore.x}, ${shore.z}), g.testRun(0.3)]`);
			const seen = await roundAbout(game);
			equal(seen, [], "the view from above is never inside the island");
			await game.page.screenshot("test-results/shots/solid-flank.png");
		},
	},
	{
		name: "kit",
		about: "A swimmer driven at the starter raft and under it is never inside what is built, and the view from above over the raft keeps out of it; a thing let fall over the raft rests on its deck",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe" });
			await game.call(`[g.setWeather("Clear"), g.setWaves(0), g.testNight(0.3), g.testRun(0.5)]`);
			await game.call(`[g.testSwim(true, 0.3), g.testRun(0.2)]`);
			const start = await game.call(`g.testSolidHere().colonist`);
			truthy(start.wet, "the colonist in the water beside the raft");
			// At the raft: from its side, on toward its middle (west), at the surface and then under.
			const swam = await watch(game, `g.testSwimDir(Math.PI, 0.25)`, 3);
			equal(swam, [], "the swimmer is never inside the raft's build");
			const raft = await game.call(`(() => { const h = g.testSolidHere().colonist; return g.testSolid(h.x - 1.6, 3, h.z); })()`);
			ctx.note(`a thing let fall over the raft rests on ${raft.rest.surface} at ${raft.rest.y.toFixed(2)}`);
			await game.call(`[g.testStand(0, 0), g.testRun(0.3)]`);
			const deck = await game.call(`(() => { const h = g.testSolidHere().colonist; return g.testSolid(h.x, 3, h.z); })()`);
			equal(deck.rest.surface, "built", "a thing let fall over the raft rests on what is built");
			more(deck.rest.y, 0, "on its deck, over the water");
			const seen = await roundAbout(game);
			equal(seen, [], "the view from above is never inside the raft");
			await game.page.screenshot("test-results/shots/solid-kit.png");
		},
	},
	{
		name: "village",
		about: "At a village's deck the view from above keeps out of the planks, a swimmer driven at it from the water is never inside it, and a thing let fall on it rests on the deck, but under it goes on to the seabed",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe" });
			await game.call(`[g.setWeather("Clear"), g.setWaves(0), g.testNight(0.3), g.testRun(0.5)]`);
			const village = await game.call(`g.testVillage(0)`);
			truthy(village, "a village to go to");
			await game.call(`g.testRun(0.3)`);
			const on = await game.call(`g.testSolidHere().colonist`);
			const deck = await game.call(`g.testSolid(${on.x}, 3, ${on.z})`);
			equal(deck.stand?.surface, "village", "the colonist stands on the village's deck");
			equal(deck.rest.surface, "village", "a thing let fall on the deck rests on it");
			const under = await game.call(`g.testSolid(${on.x}, ${deck.stand.y - 0.5}, ${on.z})`);
			falsy(under.inside, "under the deck is open water");
			truthy(under.rest.y < deck.stand.y - 0.5, "and a thing let fall there goes on down");
			const seen = await roundAbout(game);
			equal(seen, [], "the view from above is never inside the deck");
			// Off the deck into open water, then back at it.
			const water = await game.call(
				`(() => { for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; for (let r = 0.2; r < 8; r += 0.1) { const [x, z] = [${on.x} + Math.cos(a) * r, ${on.z} + Math.sin(a) * r]; const t = g.testSolid(x, 0, z); if (!t.stand && t.ground.y < -0.6) return { x: x + Math.cos(a) * 0.4, z: z + Math.sin(a) * 0.4, back: a + Math.PI }; } } return null; })()`,
			);
			truthy(water, "open water beside the deck");
			await game.call(`[g.testPut(${water.x}, ${water.z}, 0.25), g.testRun(0.1)]`);
			const swam = await watch(game, `g.testSwimDir(${water.back}, 0.25)`, 3);
			equal(swam, [], "the swimmer is never inside the deck");
			const end = await game.call(`g.testSolidHere().colonist`);
			ctx.note(`the swimmer ended ${end.wet ? "in the water" : end.ashore ? "up on the deck" : "aboard"}`);
			await game.page.screenshot("test-results/shots/solid-village.png");
		},
	},
];
