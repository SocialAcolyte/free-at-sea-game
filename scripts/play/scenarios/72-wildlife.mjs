/**
 * The sea's animals as things in the world: sharks that keep to their own water while a swimmer swims away from them,
 * a whale that dives out of sight before it is gone, and nothing lifted out of the sea when a storm's swell runs high.
 * Heights are measured against the sea's surface where each point of an animal is, as the frame draws it.
 */
import { atMost, less, more, truthy } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

/** Every animal as drawn: `{ kind, shown, x, y, z, pitch, top, bottom, sea }`, top and bottom against the local surface. */
const census = (game) => game.dom(`window.__creatures.census()`);
const shown = async (game, kind) => (await census(game)).filter((a) => a.shown && (!kind || a.kind === kind));

/** The player in the water off the raft, on a clear day. */
const swimmer = async (ctx) => {
	const game = await ctx.open();
	await game.begin({ mode: "Creative", name: "Mara Voe" });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testSwim(true), g.testRun(1)]`);
	await game.waitFor(`d.swimmer.wet`);
	return game;
};

const nearest = (animals, x, z) => Math.min(...animals.map((a) => Math.hypot(a.x - x, a.z - z)));

/** The view put a little way off a point of the town's frame (`y` against the sea there), looking at it: `up` over the water, or under it if it is less than 0. */
const lookAt = async (game, x, y, z, back = 2.2, up = 0.7) => {
	const drift = await game.g(`d.drift`);
	const [ex, ez] = [x + back, z + back * 0.6];
	const [here, there] = await game.dom(`[window.__creatures.sea(${ex}, ${ez}), window.__creatures.sea(${x}, ${z})]`);
	await game.call(`[g.testEye(${ex + drift.x}, ${(up < 0 ? Math.min(here, there) : Math.max(here, there)) + up}, ${ez + drift.z}, ${x + drift.x}, ${there + y}, ${z + drift.z}), g.testRun(0.001)]`);
	await sleep(250);
};

/** A town on open water in a climate, any card that is up put away. */
const town = async (ctx, map) => {
	const game = await ctx.open();
	await game.begin({ mode: "Creative", map, place: "Open Ocean" });
	for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 3000 }).catch(() => {});
	return game;
};

export default [
	{
		name: "sharks-stay",
		about: "Sharks keep to their own water: swum away from they fall behind, swum toward they come nearer, and none of them moves faster than a shark can",
		timeout: 150000,
		async run(ctx) {
			const game = await swimmer(ctx);
			const sharks = await shown(game, "shark");
			truthy(sharks.length > 0, "sharks about");
			const me = await game.g(`d.me`);
			const [cx, cz] = [sharks.reduce((s, a) => s + a.x, 0) / sharks.length, sharks.reduce((s, a) => s + a.z, 0) / sharks.length];
			const start = nearest(sharks, me.x, me.z);
			// Away from where they are, for forty seconds. Their water follows at a shark's cruise once it is left six units
			// behind and the outermost of three circles more than five out, so a shorter swim leaves that one about as near.
			const away = Math.atan2(me.z - cz, me.x - cx);
			let [was, fastest, at] = [sharks, 0, me];
			const trail = [start];
			for (let n = 0; n < 20; n++) {
				at = await game.call(`g.testSwimDir(${away}, 2)`);
				const now = await shown(game, "shark");
				for (const [k, a] of now.entries()) {
					const b = was[k];
					if (b) fastest = Math.max(fastest, Math.hypot(a.x - b.x, a.z - b.z) / 2);
				}
				was = now;
				trail.push(nearest(now, at.x, at.z));
			}
			const swum = Math.hypot(at.x - me.x, at.z - me.z);
			ctx.note(`swum ${swum.toFixed(1)} units away; nearest shark ${trail.map((d) => d.toFixed(1)).join(" → ")}; fastest shark ${fastest.toFixed(2)} units/s`);
			more(swum, 8, "units swum away");
			const end = trail[trail.length - 1];
			more(end, start + 5, "the nearest shark's distance after swimming away from them");
			atMost(fastest, 1.2, "the fastest a shark moved while nobody was hunted, units a second");
			// And back toward them: they come nearer.
			const back = await shown(game, "shark");
			const near = back.reduce((p, q) => (Math.hypot(p.x - at.x, p.z - at.z) < Math.hypot(q.x - at.x, q.z - at.z) ? p : q));
			const before = Math.hypot(near.x - at.x, near.z - at.z);
			const after = await game.call(`g.testSwimDir(${Math.atan2(near.z - at.z, near.x - at.x)}, 6)`);
			const closer = nearest(await shown(game, "shark"), after.x, after.z);
			ctx.note(`swimming back toward them: ${before.toFixed(1)} → ${closer.toFixed(1)}`);
			less(closer, before - 2, "the nearest shark's distance after swimming toward them");
			const seen = (await shown(game, "shark")).reduce((p, q) => (Math.hypot(p.x - after.x, p.z - after.z) < Math.hypot(q.x - after.x, q.z - after.z) ? p : q));
			await lookAt(game, seen.x, seen.y, seen.z, 1.4, -0.5);
			await game.page.screenshot("test-results/shots/wildlife-sharks.png");
		},
	},
	{
		name: "whale-dive",
		about: "A whale's visit, rolls and breach alike: its flukes go up and then under, and it is only gone once it is out of sight below the surface; nothing jumps while it shows",
		timeout: 240000,
		async run(ctx) {
			const game = await town(ctx, "High Seas");
			await game.call(`[g.setWeather("Clear"), g.testRun(0.5)]`);
			for (const breach of [false, true]) {
				await game.dom(`(window.__creatures.hurry(${breach}), true)`);
				await game.call(`g.testRun(0.1)`);
				const samples = [];
				let shotTaken = false;
				for (let n = 0; n < 400; n++) {
					await game.call(`g.testRun(0.12)`);
					await sleep(20);
					const [whale] = (await census(game)).filter((a) => a.kind === "whale");
					// When it was seen, by the game's own clock: a busy machine lets more of it go by between two looks.
					samples.push({ ...whale, at: await game.call(`g.debug().time`) });
					if (!shotTaken && whale.shown && whale.top > 0.2 && whale.pitch < -0.4) {
						shotTaken = true;
						await lookAt(game, whale.x, 0, whale.z, 2.4, 0.5);
						await game.page.screenshot(`test-results/shots/wildlife-whale-${breach ? "breach" : "roll"}.png`);
					}
					if (samples.some((s) => s.shown) && !whale.shown) break;
				}
				const visit = samples.slice(samples.findIndex((s) => s.shown));
				const end = visit.findIndex((s) => !s.shown);
				truthy(end > 0, "the whale's visit came to an end");
				const last = visit[end - 1];
				const highest = Math.max(...visit.slice(0, end).map((s) => s.top));
				let jump = 0;
				let flukesUp = false;
				let underAfterFlukes = false;
				for (let k = 1; k < end; k++) {
					const [a, b] = [visit[k - 1], visit[k]];
					// What it moved in a look of the usual length (0.15 s), however long this one took.
					const looks = Math.max(1, (b.at - a.at) / 0.15);
					if (a.top > 0 || b.top > 0) jump = Math.max(jump, Math.abs(b.pitch - a.pitch) / looks, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / looks);
					if (b.pitch < -0.4 && b.top > 0.1) flukesUp = true;
					if (flukesUp && b.top < -0.05) underAfterFlukes = true;
				}
				ctx.note(`${breach ? "breach" : "rolls"}: highest ${highest.toFixed(2)}, last seen with its top ${last.top.toFixed(2)} against the surface, the most it jumped in a step while showing ${jump.toFixed(2)}`);
				more(highest, 0.05, "how far the whale came out of the water");
				truthy(flukesUp, "the flukes came up as it dived");
				truthy(underAfterFlukes, "after the flukes it went under");
				less(last.top, -0.05, "the whale's highest point when it was last drawn, against the surface (under it, out of sight)");
				less(jump, 0.45, "the most the whale turned or moved in a step while any of it showed");
			}
		},
	},
	{
		name: "storm-arctic",
		about: "In the heart of an Arctic storm the swell runs tens of metres, and the sharks, orcas and whale stay in it: none is ever lifted clear of the water, and the sharks stay under",
		timeout: 240000,
		async run(ctx) {
			const game = await town(ctx, "Arctic");
			await game.call(`[g.testStorm(1), g.testRun(14)]`);
			await sleep(300);
			const calm = (await game.call(`g.testAir()`)).calm;
			ctx.note(`the sea's calm factor: ${calm.toFixed(2)}`);
			more(calm, 4, "the storm's sea");
			await game.dom(`(window.__creatures.hurry(false), true)`);
			const worst = {};
			let shot = false;
			for (let n = 0; n < 160; n++) {
				await game.call(`g.testRun(0.2)`);
				await sleep(30);
				for (const a of await shown(game)) {
					const w = (worst[a.kind] ??= { bottom: -Infinity, top: -Infinity });
					w.bottom = Math.max(w.bottom, a.bottom);
					w.top = Math.max(w.top, a.top);
					if (!shot && a.kind === "orca" && a.top > 0.05) {
						shot = true;
						await lookAt(game, a.x, 0, a.z, 2, 0.6);
						await game.page.screenshot("test-results/shots/wildlife-storm-orca.png");
					}
				}
			}
			ctx.note(
				Object.entries(worst)
					.map(([kind, w]) => `${kind}: lowest point at most ${w.bottom.toFixed(2)}, highest ${w.top.toFixed(2)}`)
					.join("; "),
			);
			for (const [kind, w] of Object.entries(worst)) less(w.bottom, 0.05, `the most a ${kind}'s lowest point stood above the sea`);
			less(worst.shark?.top ?? -1, 0, "the most a circling shark's highest point stood above the sea");
			truthy(worst.orca, "the orcas came by");
		},
	},
	{
		name: "storm-pod",
		about: "A swimmer in a storm with the pod about them and a fin held: the dolphins ride the same swell they do, in the water beside them, not over or under it, and the swimmer's eye stays at the water's face, not up in the air over a trough",
		timeout: 180000,
		async run(ctx) {
			const game = await swimmer(ctx);
			await game.call(`[g.testGive("fish", 3), g.testStorm(1), g.testRun(10)]`);
			await game.call(`g.testPod()`);
			await game.waitFor(`d.pod.with && d.pod.far < 1.5`, { timeout: 40000, what: "the pod to come alongside" });
			await game.call(`g.act("hold")`);
			await until(() => game.g(`d.swimmer.towed`), { timeout: 4000, what: "to be towed" });
			let [high, low, apart, eyeOff] = [-Infinity, Infinity, 0, 0];
			for (let n = 0; n < 40; n++) {
				await game.call(`[g.testDrive(null), g.testRun(0.2)]`);
				await sleep(60);
				const me = await game.g(`d.me`);
				const { depth, eye } = await game.g(`d.swimmer`);
				const water = await game.dom(`window.__creatures.sea(${eye.x}, ${eye.z})`);
				if (depth === 0) eyeOff = Math.max(eyeOff, Math.abs(eye.y - water));
				for (const a of await shown(game, "dolphin")) {
					high = Math.max(high, a.bottom);
					low = Math.min(low, a.top);
					if (Math.hypot(a.x - me.x, a.z - me.z) < 0.6) apart = Math.max(apart, Math.abs((a.top + a.bottom) / 2 + depth));
				}
			}
			ctx.note(
				`calm ${(await game.call(`g.testAir()`)).calm.toFixed(2)}; dolphins' lowest points at most ${high.toFixed(2)} above the sea, their highest at least ${low.toFixed(2)}; the one beside the swimmer at most ${apart.toFixed(2)} from their depth; the eye at most ${eyeOff.toFixed(2)} off the water`,
			);
			less(high, 0.05, "the most a dolphin's lowest point stood above the sea");
			more(low, -1.2, "the deepest a dolphin's highest point went with the swimmer at the surface");
			less(apart, 0.4, "how far the dolphin towing them was from the swimmer's depth");
			less(eyeOff, 0.25, "the most the swimmer's eye was off the face of the water");
			await game.page.screenshot("test-results/shots/wildlife-storm-pod-eye.png");
			const me = await game.g(`d.me`);
			await lookAt(game, me.x, 0, me.z, 1.2, -0.3);
			await game.page.screenshot("test-results/shots/wildlife-storm-pod.png");
		},
	},
];
