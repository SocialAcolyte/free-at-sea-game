/**
 * The game's clock: that it runs whatever the system says about motion, that it starts with the game and not with
 * the page, that what it counts down to is kept by a save, and that nothing in the game happens on any other clock.
 */
import { atLeast, close, equal, less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

export default [
	{
		name: "reduced-motion",
		about: "With the system asking for reduced motion the game still runs: its clock goes on, a shift is paid, and the page is marked calm",
		async run(ctx) {
			const game = await ctx.open();
			await game.page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
			await game.reload();
			truthy(await game.dom(`matchMedia("(prefers-reduced-motion: reduce)").matches`), "the page is asked to reduce motion");
			await game.begin({ play: "Mayor", mode: "Medium" });
			truthy(await game.dom(`document.body.hasAttribute("data-calm")`), "the page keeps its own things still");
			const from = await game.g(`d.clock`);
			await game.waitFor(`d.due.paid >= 1`, { timeout: 12000, what: "a shift to be paid" });
			more((await game.g(`d.clock`)) - from, 1, "the clock runs on");
			// And the picture is drawn each frame: the sea's own time moves with it.
			const drawn = await game.dom(`(() => { const u = window.__scene.uniforms?.uTime?.value; return u ?? null; })()`);
			if (drawn !== null) {
				await sleep(400);
				more(await game.dom(`window.__scene.uniforms.uTime.value`), drawn, "the sea is drawn moving");
			}
		},
	},
	{
		name: "menu-wait",
		about: "A world carried on after a wait on the start screen opens with its clock at nought: no shift is paid for the wait, and the next visitor and disaster are as far off as when it was saved",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Mayor", mode: "Creative" });
			await game.call(`g.testRun(30)`);
			const was = await game.g(`d.due`);
			less(was.incident, 65, "half a minute nearer the first visitor");
			await game.call(`g.save()`);
			await game.reload();
			// Longer on the start screen than a shift is.
			await sleep(6500);
			await game.click("[data-continue]");
			await game.waitDom(`document.body.dataset.screen === "play" && !!window.__game?.()`, { timeout: 20000, what: "the game to start" });
			const now = await game.g(`({ clock: d.clock, due: d.due })`);
			less(now.clock, 3, "the clock starts with the game, not with the page");
			equal(now.due.paid, 0, "no shift is paid for the wait");
			close(now.due.incident + now.clock, was.incident, 2, "the visitor is as far off as it was");
			close(now.due.disaster + now.clock, was.disaster, 2, "and the disaster");
			atLeast(now.due.shift + now.clock, 0, "the shift is still to come");
		},
	},
	{
		name: "wave",
		query: { fast: "1" },
		about: "A tidal wave comes on the game's clock: it waits under the Menu, a save made while it is coming keeps it, and it lands when the clock gets there",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Mayor", mode: "Creative" });
			await game.call(`[g.testWave(), g.testRun(4)]`);
			close(await game.g(`d.due.wave`), 12, 0.6, "the wave is twelve seconds off");
			await game.dom(`window.__sheet("pause")`);
			await sleep(300);
			const held = await game.g(`d.due.wave`);
			await sleep(1500);
			equal(await game.g(`d.due.wave`), held, "it does not come nearer under the Menu");
			await game.dom(`window.__sheet(null)`);
			await game.call(`g.save()`);
			await game.reload();
			await game.click("[data-continue]");
			await game.waitDom(`document.body.dataset.screen === "play" && !!window.__game?.()`, { timeout: 20000, what: "the game to start" });
			const kept = await game.g(`d.due.wave`);
			truthy(kept !== null && kept > 6 && kept <= held + 0.2, `the wave is still coming after a reload: ${kept}`);
			await game.call(`g.testRun(${Math.ceil(kept) + 1})`);
			equal(await game.g(`d.due.wave`), null, "and it lands");
		},
	},
];
