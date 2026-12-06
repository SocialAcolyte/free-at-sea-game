/**
 * Playing with others: what a friend is sent of a build, and staying among them with the Menu up. The second needs
 * the relay: run it with `--url` against `npm run lan`.
 */
import { equal, includes, truthy } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

const RELAY = `!!document.querySelector('meta[name="free-at-sea-net"]')`;

export default [
	{
		name: "build-key",
		about: "A build's key, as friends are sent it, is made from what is built: the same after a reload, and another for another build even when both have just been opened",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			const at = (await game.call(`g.testBlocks()`)).at;
			const key = async () => {
				let base = null;
				await until(async () => (base = (await game.call(`[g.testRun(1.2), g.presence()][1]`)).base).mk !== undefined, { what: "the build's key to be said" });
				return base.mk;
			};
			const again = async () => {
				await game.call(`g.save()`);
				await game.reload();
				await game.resume();
			};
			truthy(await game.call(`g.testBlock(${at[0] + 12}, 0, ${at[2]}, "floor")`), "a floor is put down");
			const one = await key();
			await again();
			equal(await key(), one, "the same build has the same key after a reload");
			truthy(await game.call(`g.testBlock(${at[0] + 13}, 0, ${at[2]}, "floor")`), "another floor");
			const two = await key();
			truthy(two !== one, "another build has another key");
			await again();
			const opened = await key();
			equal(opened, two, "and keeps it when it is opened afresh");
			truthy(opened !== one, "so a build just opened is not taken for the one a friend already has");
		},
	},
	{
		name: "pause",
		about: "Two players on one network (run against the relay with --url): one opens the Menu for longer than a silence is allowed, and is still there for the other, marked away; and is back when the Menu is put away",
		timeout: 120000,
		async run(ctx) {
			const a = await ctx.open({ slot: "pause-a" });
			if (!(await a.dom(RELAY))) return ctx.note("not served by the relay: run with --url against npm run lan");
			const b = await ctx.open({ slot: "pause-b" });
			for (const [game, name, site] of [
				[a, "Ana Reef", 0],
				[b, "Ben Shoal", 1],
			]) {
				await game.begin({ play: "Colonist", mode: "Creative", name, site });
				await game.call(`g.testOpening(true)`);
			}
			const ana = await a.dom(`window.__net.self()`);
			await b.waitDom(`window.__net.peers().some((p) => p.id === ${JSON.stringify(ana)} && p.playing !== false)`, { what: "Ben to see Ana", timeout: 15000 });
			equal(await a.dom(`JSON.parse(sessionStorage.getItem("free-at-sea:net:id")).id`), ana, "the tab keeps the id it was given, to ask for again");
			await a.dom(`window.__sheet("pause")`);
			// Longer than anybody is kept without a word.
			await sleep(7000);
			const seen = await b.dom(`window.__net.peers().find((p) => p.id === ${JSON.stringify(ana)}) ?? null`);
			truthy(seen, "Ana is still there for Ben with her Menu up");
			equal(seen.away, true, "and marked away");
			includes(await b.dom(`[...document.querySelectorAll("[data-peers] span")].map((s) => s.textContent).join("|")`), "away", "her name says so");
			await a.dom(`window.__sheet(null)`);
			await b.waitDom(`window.__net.peers().some((p) => p.id === ${JSON.stringify(ana)} && !p.away)`, { what: "Ana to be back" });
			// Ten a second, not twenty.
			const sent = await a.dom(`window.__net.debug().sent`);
			await sleep(2000);
			const rate = ((await a.dom(`window.__net.debug().sent`)) - sent) / 2;
			truthy(rate > 7 && rate <= 10.5, `about ten updates a second: ${rate}`);
		},
	},
];
