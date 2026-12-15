/**
 * Beaching: a small boat put at a gently shelving beach runs in until her bow is on the sand, near enough to wade
 * ashore from, and backs off it again astern; she is not stopped out in water deeper than a man.
 */
import { less, more, truthy } from "../lib/expect.mjs";

export default [
	{
		name: "skiff",
		about: "A skiff driven at a sandy beach grinds to a stop with her bow at the waterline and her middle in wading water, and comes off it astern",
		timeout: 120000,
		query: { boat: "skiff" },
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium", name: "Mara Voe" });
			for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 }).catch(() => {});
			await game.call(`[g.setWeather("Clear"), g.setWaves(0), g.testNight(0.3), g.testRun(1)]`);
			await game.page.press("e");
			await game.waitFor(`g.atHelm()`, { what: "the colonist at the skiff's wheel" });
			// The nearest beach that shelves gently: from deep water to the waterline over more than a boat's length.
			const spot = await game.call(
				`(() => { const b = g.debug().boat; const G = (x, z) => g.testGround(x, z) ?? -9; let best = null; for (let k = 0; k < 96; k++) { const a = (k / 96) * Math.PI * 2; const [c, s] = [Math.cos(a), Math.sin(a)]; let r = 2; while (r < 160 && G(b.x + c * r, b.z + s * r) < -0.5) r += 0.25; if (r >= 160) continue; let t = r; while (t < r + 6 && G(b.x + c * t, b.z + s * t) < 0.02) t += 0.05; if (t - r > 0.9 && (!best || r < best.r)) best = { a, r, x: b.x + c * (r - 1), z: b.z + s * (r - 1) }; } return best; })()`,
			);
			truthy(spot, "a gently shelving beach in reach");
			await game.call(`[g.testSail(${spot.x}, ${spot.z}, ${spot.a}), g.testDrive(0, 1), g.testRun(6)]`);
			const run = await game.call(`(() => { const b = g.debug().boat; const [c, s] = [Math.cos(b.heading), Math.sin(b.heading)]; return { bow: g.testGround(b.x + c * 0.2, b.z + s * 0.2), under: g.testGround(b.x, b.z), x: b.x, z: b.z }; })()`);
			ctx.note(`bow over ${(run.bow * 12).toFixed(2)} m, middle over ${(run.under * 12).toFixed(2)} m`);
			more(run.bow, -0.06, "her bow is up on the shelving sand");
			more(run.under, -0.12, "her middle lies in water shallow enough to wade");
			less(run.under, 0.02, "and she is not run up onto dry land");
			await game.call(`[g.testDrive(0, -1), g.testRun(4), g.testDrive(0, 0)]`);
			const off = await game.call(`(() => { const b = g.debug().boat; return { under: g.testGround(b.x, b.z) ?? -9, moved: Math.hypot(b.x - ${run.x}, b.z - ${run.z}) }; })()`);
			more(off.moved, 1, "she comes off the beach astern");
			less(off.under, run.under, "into deeper water");
		},
	},
];
