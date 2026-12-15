/**
 * The open ocean's visitors (`src/game/pelagic.ts`): a pod of dolphins riding a running boat's bow, a sperm whale that
 * blows and sounds with its flukes up, and the boobies that plunge on a bait ball being worked.
 */
import { atLeast, less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const SHOTS = "test-results/shots";

/** A Creative player in the tropics at midday, swimming a little off the town in open water. */
const colonist = async (ctx) => {
	const game = await ctx.open();
	await game.begin({ mode: "Creative", name: "Mara Voe" });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.5)]`);
	const home = await game.g(`({ x: d.swimmer.eye.x, z: d.swimmer.eye.z, dx: d.drift.x, dz: d.drift.z })`);
	for (let a = 0; a < 6.3; a += 0.5) {
		const [x, z] = [home.x + Math.cos(a) * 20, home.z + Math.sin(a) * 20];
		const clear = await game.call(`[0, 1, 2, 3, 4, 5].every((k) => g.testGround(${x + home.dx} + Math.cos(k) * 6, ${z + home.dz} + Math.sin(k) * 6) === null)`);
		if (clear) {
			await game.call(`[g.testSwimAt(${x}, -0.5, ${z}), g.testRun(0.3)]`);
			return { game, at: { x, z, wx: x + home.dx, wz: z + home.dz, heading: a } };
		}
	}
	throw new Error("no open water about the town");
};
const group = (game, n) => game.g(`d.life.groups.find((g) => g.id === ${n})`);

export default [
	{
		name: "bowriders",
		about: "A pod brought to a running boat comes in to its bow and rides there at its speed, under the water but for a breath or a leap, and leaves when the boat stops",
		timeout: 240000,
		async run(ctx) {
			const { game, at } = await colonist(ctx);
			await game.call(`[g.testVessel("tug"), g.testSail(${at.wx}, ${at.wz}, ${at.heading}), g.setAbove(true), g.testDrive(0, 1), g.testRun(4)]`);
			const boat = await game.g(`d.boat`);
			const drift = await game.g(`d.drift`);
			const n = await game.call(`g.testLife("bowriders", ${boat.x + drift.x + Math.cos(boat.heading) * 3 - Math.sin(boat.heading) * 8}, ${boat.z + drift.z + Math.sin(boat.heading) * 3 + Math.cos(boat.heading) * 8})`);
			let pod = null;
			for (let k = 0; k < 60 && pod?.stage !== "ride"; k++) {
				await game.call(`[g.testDrive(0, 1), g.testRun(0.5)]`);
				pod = await group(game, n);
			}
			truthy(pod?.stage === "ride", "the pod came to ride the bow");
			let [near, out] = [Infinity, -Infinity];
			for (let k = 0; k < 20; k++) {
				await game.call(`[g.testDrive(0, 1), g.testRun(0.25)]`);
				const [p, b, dr] = [await group(game, n), await game.g(`d.boat`), await game.g(`d.drift`)];
				const [bx, bz] = [b.x + dr.x, b.z + dr.z];
				near = Math.min(near, ...p.near.map((m) => Math.hypot(m.x - bx, m.z - bz)));
				out = Math.max(out, ...p.near.filter((m) => !m.out).map((m) => m.y));
				if (k === 10) {
					const lead = p.near[0];
					await game.call(`[g.testEye(${lead.x - Math.sin(b.heading) * 0.9 - Math.cos(b.heading) * 0.4}, 0.55, ${lead.z + Math.cos(b.heading) * 0.9 - Math.sin(b.heading) * 0.4}, ${lead.x}, ${lead.y}, ${lead.z}), g.testRun(0.02)]`);
					await sleep(300);
					await game.page.screenshot(`${SHOTS}/ocean-bowriders.png`);
					await game.call(`g.testEye()`);
				}
			}
			ctx.note(`nearest dolphin ${near.toFixed(2)} from the boat's middle; highest under the water ${out.toFixed(3)}`);
			less(near, 1.2, "a dolphin riding by the boat");
			less(out, 0, "the riders' middles under the water");
			await game.call(`[g.testDrive(null), g.testRun(14)]`);
			const left = await group(game, n);
			truthy(!left || left.stage === "leave" || left.stage === "gone", "the pod left the stopped boat");
		},
	},
	{
		name: "sperm-whale",
		about: "A sperm whale comes up, lies blowing at the surface, and sounds: its flukes stand clear of the water and then go under",
		timeout: 240000,
		async run(ctx) {
			const { game, at } = await colonist(ctx);
			const n = await game.call(`g.testLife("spermwhale", ${at.wx + Math.cos(at.heading) * 6}, ${at.wz + Math.sin(at.heading) * 6})`);
			let [tail, shot, stages] = [-Infinity, false, new Set()];
			for (let k = 0; k < 400; k++) {
				await game.call(`g.testRun(0.25)`);
				const w = await group(game, n);
				if (!w) break;
				stages.add(w.stage);
				const b = w.near[0];
				if (w.stage === "sound") {
					const t = b.y + Math.sin(-b.pitch) * (15 / 12) * b.size * 0.5;
					tail = Math.max(tail, t);
					if (!shot && b.pitch < -1.1) {
						shot = true;
						const [fx, fz] = [Math.cos(b.heading), Math.sin(b.heading)];
						await game.call(`[g.testEye(${b.x - fx * 4 - fz * 2.5}, 0.7, ${b.z - fz * 4 + fx * 2.5}, ${b.x}, 0.2, ${b.z}), g.testRun(0.01)]`);
						await sleep(300);
						await game.page.screenshot(`${SHOTS}/ocean-spermwhale-flukes.png`);
					}
				}
				if (w.stage === "log" && !stages.has("shot-log") && k % 8 === 0) {
					stages.add("shot-log");
					await game.call(`[g.testEye(${b.x + 3}, 0.6, ${b.z + 3}, ${b.x}, 0, ${b.z}), g.testRun(0.01)]`);
					await sleep(300);
					await game.page.screenshot(`${SHOTS}/ocean-spermwhale-log.png`);
				}
				if (w.stage === "deep" || w.stage === "gone") break;
			}
			ctx.note(`stages ${[...stages].join(", ")}; flukes up to ${tail.toFixed(2)} over the water`);
			truthy(stages.has("log") && stages.has("sound"), "it lay at the surface and sounded");
			more(tail, 0.2, "how far the flukes stood out of the water");
		},
	},
	{
		name: "boobies",
		about: "A bait ball being hunted brings boobies: they wheel over it and plunge in",
		timeout: 240000,
		async run(ctx) {
			const { game, at } = await colonist(ctx);
			const n = await game.call(`g.testLife("ball", ${at.wx + Math.cos(at.heading) * 4}, ${at.wz + Math.sin(at.heading) * 4})`);
			const acts = new Set();
			let [most, shot] = [0, false];
			for (let k = 0; k < 300 && !(acts.has("dive") && acts.has("under") && shot); k++) {
				await game.call(`g.testRun(0.3)`);
				const ball = await group(game, n);
				most = Math.max(most, ball.birds.length);
				for (const b of ball.birds) acts.add(b.act);
				const diving = ball.birds.find((b) => b.act === "dive" && b.y < 0.8);
				if (diving && !shot) {
					shot = true;
					await game.call(`[g.testEye(${diving.x + 1.6}, 0.45, ${diving.z + 1.2}, ${diving.x}, 0.3, ${diving.z}), g.testRun(0.01)]`);
					await sleep(300);
					await game.page.screenshot(`${SHOTS}/ocean-boobies.png`);
					await game.call(`g.testEye()`);
				}
			}
			ctx.note(`up to ${most} birds; seen doing ${[...acts].join(", ")}`);
			atLeast(most, 5, "birds over the ball");
			truthy(acts.has("dive") && acts.has("under"), "a bird plunged in");
		},
	},
];
