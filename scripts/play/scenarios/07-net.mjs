/**
 * Playing with others: what a friend is sent of a build, staying among them with the Menu up, and the ground dug and
 * planted by one seen by the other. All but the first need the relay: run them with `--url` against `npm run lan`.
 */
import { equal, includes, less, truthy } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

const RELAY = `!!document.querySelector('meta[name="free-at-sea-net"]')`;

export default [
	{
		name: "build-key",
		about: "A build's key, as friends are sent it, is made from what is built: the same after a reload, and another for another build even when both have just been opened",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe" });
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
				await game.begin({ mode: "Creative", name, site });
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
	{
		name: "ground",
		about: "Two players on one network and the same seas (run against the relay with --url): a hole Ana dug and a plant she put in before Ben came are in his world when he does, where they lie on the seas; and what she does after, he sees as she does it",
		timeout: 240000,
		async run(ctx) {
			const a = await ctx.open({ slot: "ground-a" });
			if (!(await a.dom(RELAY))) return ctx.note("not served by the relay: run with --url against npm run lan");
			const SEED = "shared-ground-7";
			await a.begin({ mode: "Creative", name: "Ana Reef", map: "Tropics", seed: SEED, site: 0 });
			await a.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			// A hole in the sand off the raft, dug by hand, as in 68-dig.
			const me = await a.g(`d.me`);
			let spot = null;
			for (let r = 3; r < 8 && !spot; r += 0.5)
				for (let k = 0; k < 12 && !spot; k++) {
					const [sx, sz] = [me.x + r * Math.cos(k / 2), me.z + r * Math.sin(k / 2)];
					if ((await a.call(`g.testWork(${sx}, ${sz})`)).rock < 0.3) spot = [sx, sz];
				}
			truthy(spot, "sand near Ana's base");
			const [x, z] = spot;
			const floor = (await a.call(`g.testWork(${x}, ${z})`)).floor;
			await a.call(`[g.testSwimAt(${x}, ${floor + 0.2}, ${z}), g.testRun(0.4), g.pickWork("shovel"), g.testTip(0.4, 1.3), g.testRun(0.4)]`);
			truthy(await a.call(`g.testWorkFor(6)`), "Ana digs");
			const dugA = await a.call(`g.testWork(${x}, ${z})`);
			less(dugA.dug, -0.03, "her ground is lower");
			// Something planted near by, wherever it will take.
			const sowing = await a.call(`(() => {
				const why = {};
				for (let r = 0.5; r < 240; r += r < 8 ? 0.25 : 1) for (let k = 0; k < 24; k++) {
					const [px, pz] = [${me.x + dugA.adrift.x} + Math.cos(k / 24 * Math.PI * 2) * r, ${me.z + dugA.adrift.z} + Math.sin(k / 24 * Math.PI * 2) * r];
					for (const kind of ["seagrass", "grass", "palm"]) {
						const no = g.testSow(kind, px, pz);
						if (no === "") return { planted: { kind, x: px, z: pz }, why };
						why[no] = (why[no] ?? 0) + 1;
					}
				}
				return { planted: null, why };
			})()`);
			const planted = sowing.planted;
			truthy(planted, `Ana plants something (refused: ${JSON.stringify(sowing.why)})`);
			const seasA = await a.dom(`window.__net.debug().seas`);
			truthy(seasA, "Ana's world lies on seas the net knows");
			// Ben comes in on the same seas, at another site.
			const b = await ctx.open({ slot: "ground-b" });
			await b.begin({ mode: "Creative", name: "Ben Shoal", map: "Tropics", seed: SEED, site: 1 });
			const ana = await a.dom(`window.__net.self()`);
			await b.waitDom(`window.__net.peers().some((p) => p.id === ${JSON.stringify(ana)} && p.playing !== false)`, { what: "Ben to see Ana", timeout: 20000 });
			const seasB = await b.dom(`window.__net.debug().seas`);
			equal(seasB?.key, seasA.key, "the same seas");
			const driftB = (await b.call(`g.testWork()`)).adrift;
			// Ana's points of the world, as they lie in Ben's.
			const there = (wx, wz) => [wx + seasA.x - seasB.x, wz + seasA.z - seasB.z];
			const [bx, bz] = there(x + dugA.adrift.x, z + dugA.adrift.z);
			let dugB = null;
			await b.waitDom(`window.__net.debug().applied > 0`, { what: "Ben to be told Ana's ground", timeout: 20000 });
			for (let n = 0; n < 40 && !(dugB && dugB.dug < -0.03); n++) dugB = await b.call(`[g.testRun(0.1), g.testWork(${bx - driftB.x}, ${bz - driftB.z})][1]`);
			ctx.note(`Ana dug ${dugA.dug.toFixed(3)} · Ben sees ${dugB.dug.toFixed(3)} · seas ${seasA.key} at ${seasA.x},${seasA.z} and ${seasB.x},${seasB.z}`);
			truthy(Math.abs(dugB.dug - dugA.dug) < 0.002, "Ana's hole is in Ben's world, as deep, where it lies on the seas");
			const [px, pz] = there(planted.x, planted.z);
			const sownB = () => b.call(`g.testSown().plants.find((p) => p.kind === ${JSON.stringify(planted.kind)} && Math.hypot(p.x - ${px}, p.z - ${pz}) < 0.01) ?? null`);
			const plantB = await sownB();
			truthy(plantB, `Ana's ${planted.kind} is in Ben's world`);
			equal(plantB.stage, 0, "and young");
			// Now, as she does it: her plant grown and taken from grows back from young in Ben's world too; a second hole is dug in it.
			await a.call(`[g.testAgeSown(20), g.testRun(0.2)]`);
			truthy(await a.call(`g.testHarvestSown(${planted.x}, ${planted.z})`), "Ana takes from her grown plant");
			await b.waitDom(`(() => { const p = window.__game()?.testSown().plants.find((p) => p.kind === ${JSON.stringify(planted.kind)} && Math.hypot(p.x - ${px}, p.z - ${pz}) < 0.01); return !!p && p.stage === 1; })()`, {
				what: "Ben's copy to grow back as Ana's does",
				timeout: 15000,
			});
			await a.call(`[g.testSwimAt(${x + 0.6}, ${floor + 0.2}, ${z}), g.testRun(0.3)]`);
			truthy(await a.call(`g.testWorkFor(4)`), "Ana digs again");
			const again = await a.call(`g.testWork(${x + 0.6}, ${z})`);
			await b.waitDom(`window.__game()?.testWork(${bx + 0.6 - driftB.x}, ${bz - driftB.z}).dug < ${again.dug + 0.002}`, { what: "Ben to see the second hole", timeout: 15000 });
			equal(await b.dom(`window.__game()?.testSown().plants.filter((p) => p.kind === ${JSON.stringify(planted.kind)} && Math.hypot(p.x - ${px}, p.z - ${pz}) < 0.01).length`), 1, "the plant is there once, however often it was said");
		},
	},
];
