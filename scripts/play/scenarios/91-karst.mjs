/**
 * The Stone Forest's karst: a boat steered through the arch and in by the low cave to the hong's lagoon, and one laid
 * in under a tower's overhang, where the notch is cut in at the tide line. `pictures` saves the views of it to
 * test-results/shots/karst-*.png.
 */
import { mkdirSync } from "node:fs";
import { less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const SHOTS = "test-results/shots";

/**
 * A player in Creative in the Stone Forest by day, with its land built; `launch` puts them out in the tug at a point,
 * heading a way (in one call, before the land so far from the town could be let go).
 */
const afloat = async (ctx) => {
	const game = await ctx.open();
	await game.begin({ mode: "Creative", name: "Mara Voe" });
	await game.call(`[g.testNight(0.3), g.setWeather("Clear"), g.testRun(1)]`);
	await game.call(`[g.testBiome("karst", 0, 0), g.testRun(1.2)]`);
	const ways = await game.call(`g.testWays()`);
	truthy(ways.length >= 3, "the Stone Forest has its ways through");
	const launch = (x, z, heading) => game.call(`[g.testVessel("tug"), g.testSail(${x}, ${z}, ${heading}), g.setAbove(false), g.testDrive(0, 0), g.testRun(0.6)]`);
	return { game, launch, way: (name) => ways.find((w) => w.name === name) };
};
/** Where the boat is and which way it heads, in the world. */
const boat = async (game) => game.g(`({ x: d.boat.x + g.drift().x, z: d.boat.z + g.drift().z, heading: d.boat.heading, speed: d.boat.speed })`);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/**
 * Steers the boat at half throttle to each point in turn, a fifth of a second at a time; returns the most it was ever
 * slowed by the land (how many steps it made no way), and whether rock stood over it on the way.
 */
const steer = async (game, points, { seconds = 60, near = 2, sign = 1 } = {}) => {
	let [stuck, roofed] = [0, false];
	let last = await boat(game);
	for (const [tx, tz] of points) {
		for (let t = 0; t < seconds; t += 0.2) {
			const at = await boat(game);
			if (Math.hypot(tx - at.x, tz - at.z) < near) break;
			const off = wrap(Math.atan2(tz - at.z, tx - at.x) - at.heading);
			await game.call(`[g.testDrive(${Math.max(-1, Math.min(1, sign * off * 2.5))}, ${Math.abs(off) > 1.2 ? 0.15 : 0.6}), g.testRun(0.2)]`);
			const now = await boat(game);
			if (Math.hypot(now.x - last.x, now.z - last.z) < 0.01 && Math.abs(off) < 0.6) stuck++;
			if ((await game.call(`g.testRoof(${now.x}, ${now.z})`)) !== null) roofed = true;
			last = now;
		}
	}
	await game.call(`g.testDrive(0, 0)`);
	return { stuck, roofed, at: await boat(game) };
};
/** Which way the wheel turns the boat: put hard over for a moment, the heading's change. */
const helmSign = async (game) => {
	const before = (await boat(game)).heading;
	await game.call(`[g.testDrive(1, 0.5), g.testRun(0.8), g.testDrive(0, 0), g.testRun(0.4)]`);
	return Math.sign(wrap((await boat(game)).heading - before)) || 1;
};
/** Points every `step` along a line from `a` to `b`. */
const along = (a, b, step = 0.3) => {
	const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
	return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
};

export default [
	{
		name: "arch",
		about: "The arch is open water under rock: a tug steered at it from the open sea goes through under the soffit and out the far side without the land stopping it",
		timeout: 150000,
		async run(ctx) {
			const { game, launch, way } = await afloat(ctx);
			const arch = way("arch");
			for (const [x, z] of along(arch.from, arch.to)) less((await game.call(`g.testGround(${x}, ${z})`)) ?? -9, -0.3, `water a boat can float on through the arch at ${x.toFixed(1)}, ${z.toFixed(1)}`);
			const over = await game.call(`g.testRoof(${arch.through[0]}, ${arch.through[1]})`);
			truthy(over !== null, "rock stands over the middle of the arch");
			more(over, 3, "the arch is high enough for the tug's wheelhouse and mast");
			await launch(arch.from[0], arch.from[1], Math.atan2(arch.through[1] - arch.from[1], arch.through[0] - arch.from[0]));
			const sign = await helmSign(game);
			const run = await steer(game, [arch.through, arch.to], { sign });
			ctx.note(`through the arch: ${run.stuck} steps held up, ended ${Math.hypot(run.at.x - arch.to[0], run.at.z - arch.to[1]).toFixed(1)} from the far side`);
			truthy(run.roofed, "the tug passed under the arch's rock");
			less(Math.hypot(run.at.x - arch.to[0], run.at.z - arch.to[1]), arch.room, "the tug came out on the far side");
			less(run.stuck, 3, "the land never stopped the tug in the arch");
		},
	},
	{
		name: "hong",
		about: "The hong is reached by its low cave: a tug steered in from the open sea passes under the cave's roof into the lagoon shut in by cliff, where a beach lies",
		timeout: 150000,
		async run(ctx) {
			const { game, launch, way } = await afloat(ctx);
			const hong = way("hong");
			for (const [x, z] of along(hong.from, hong.to)) less((await game.call(`g.testGround(${x}, ${z})`)) ?? -9, -0.3, `water through the cave and across the lagoon at ${x.toFixed(1)}, ${z.toFixed(1)}`);
			const cave = await game.call(`g.testRoof(${hong.through[0]}, ${hong.through[1]})`);
			truthy(cave !== null && cave > 1.6 && cave < 3.2, `a low cave's roof over the way in (${cave})`);
			// Shut in: every other way out of the lagoon is cliff.
			for (let k = 1; k < 12; k++) {
				const a = Math.atan2(hong.through[1] - hong.to[1], hong.through[0] - hong.to[0]) + (k / 12) * Math.PI * 2;
				let hit = false;
				for (const [x, z] of along(hong.to, [hong.to[0] + 30 * Math.cos(a), hong.to[1] + 30 * Math.sin(a)], 0.5)) if (((await game.call(`g.testGround(${x}, ${z})`)) ?? -9) > 2) hit = true;
				truthy(hit, `cliff shuts in the lagoon on the bearing ${((a * 180) / Math.PI).toFixed(0)}°`);
			}
			await launch(hong.from[0], hong.from[1], Math.atan2(hong.through[1] - hong.from[1], hong.through[0] - hong.from[0]));
			const sign = await helmSign(game);
			const run = await steer(game, [hong.through, hong.to], { sign });
			ctx.note(`into the hong: ${run.stuck} steps held up, ended ${Math.hypot(run.at.x - hong.to[0], run.at.z - hong.to[1]).toFixed(1)} from the lagoon's middle (room ${hong.room.toFixed(1)})`);
			truthy(run.roofed, "the tug passed under the cave's roof");
			less(Math.hypot(run.at.x - hong.to[0], run.at.z - hong.to[1]), hong.room, "the tug is in the lagoon");
			less(run.stuck, 3, "the land never stopped the tug in the cave");
		},
	},
	{
		name: "overhang",
		about: "The notch cuts in under a tower at the tide line: the water runs in under its roof, a tug can lie there with rock over it, and is stopped only at the back of the notch",
		timeout: 120000,
		async run(ctx) {
			const { game, launch, way } = await afloat(ctx);
			const notch = way("overhang");
			const out = Math.atan2(notch.through[1] - notch.from[1], notch.through[0] - notch.from[0]);
			const at = (d) => [notch.from[0] + d * Math.cos(out), notch.from[1] + d * Math.sin(out)];
			// Out from the tower's axis: rock to stand on to the back of the notch, then water with rock over it, then open sky.
			let [foot, lip] = [null, null];
			for (let d = 0; d < 30; d += 0.1) {
				const [x, z] = at(d);
				const ground = await game.call(`g.testGround(${x}, ${z})`);
				const roof = await game.call(`g.testRoof(${x}, ${z})`);
				if (foot === null && (ground ?? -9) < -0.3) foot = d;
				if (foot !== null && lip === null && roof === null) lip = d;
				if (lip !== null) break;
			}
			truthy(foot !== null && lip !== null, "the tower stands out of water that runs in under it");
			more(lip - foot, 0.6, "the overhang reaches out over the water");
			const [ux, uz] = at((foot + lip) / 2);
			const roof = await game.call(`g.testRoof(${ux}, ${uz})`);
			more(roof, 1.1, "room under the overhang for the tug's wheelhouse");
			ctx.note(`the notch runs in ${(lip - foot).toFixed(1)} under a roof ${roof.toFixed(2)} over the water`);
			// Steered straight in from open water, the tug goes in under the roof and is stopped at the back of the notch.
			const [sx, sz] = at(lip + 5);
			await launch(sx, sz, out + Math.PI);
			await game.call(`[g.testDrive(0, 0.35), g.testRun(10), g.testDrive(0, 0), g.testRun(1)]`);
			const end = await boat(game);
			const reached = Math.hypot(end.x - notch.from[0], end.z - notch.from[1]);
			ctx.note(`the tug came to rest ${reached.toFixed(2)} from the tower's axis (the notch's back at ${foot.toFixed(2)}, its lip at ${lip.toFixed(2)})`);
			less(reached, lip + 0.4, "the tug went in under the overhang");
			more(reached, foot - 0.2, "and stopped at the back of the notch");
			truthy((await game.call(`g.testRoof(${end.x}, ${end.z})`)) !== null, "rock over the tug where it lies");
		},
	},
	{
		name: "pictures",
		about: "The Stone Forest drawn from a boat in the channels, close under a wall, under an overhang, through the arch, inside the hong, from the air, at dawn and dusk, and at a tower's foot under the water",
		timeout: 300000,
		async run(ctx) {
			mkdirSync(SHOTS, { recursive: true });
			const { game, launch, way } = await afloat(ctx);
			const [arch, hong, notch] = [way("arch"), way("hong"), way("overhang")];
			const middle = await game.call(`g.testBiome("karst", 0, 0)`);
			const sea = (x, z) => [middle.x + x, middle.z + z];
			const toward = (a, b, d) => {
				const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
				return [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l];
			};
			const out = Math.atan2(notch.through[1] - notch.from[1], notch.through[0] - notch.from[0]);
			const views = [
				["channel", [...sea(-18, -16), 1.2], [...sea(-64, -70), 10], 0.3],
				// Close under the Sentinel's wall, where its grain has to stand up to being looked at.
				["cliff", [...sea(-54, -62), 2.2], [...sea(-66, -72), 6], 0.3],
				["air", [...sea(-10, 60), 60], [...sea(-70, -60), 0], 0.3],
				["arch", [...toward(arch.through, arch.from, 16), 1.2], [...arch.through, 2.4], 0.3],
				["arch-through", [...toward(arch.through, arch.from, 3), 0.8], [...arch.to, 2], 0.3],
				["hong-cave", [...toward(hong.through, hong.from, 12), 1.1], [...hong.through, 1.6], 0.3],
				["hong", [...toward(hong.to, hong.through, 6), 0.9], [hong.to[0] * 2 - hong.through[0], hong.to[1] * 2 - hong.through[1], 3], 0.3],
				["overhang", [notch.from[0] + 14 * Math.cos(out - 0.25), notch.from[1] + 14 * Math.sin(out - 0.25), 0.6], [notch.from[0] + 9 * Math.cos(out + 0.5), notch.from[1] + 9 * Math.sin(out + 0.5), 1.2], 0.3],
				["dawn", [...sea(-18, -16), 1.4], [...sea(-64, -70), 9], 0.97],
				["dusk", [...sea(30, -40), 1.2], [...sea(-64, -70), 9], 0.655],
				["under", [...sea(-50, -58), -2.6], [...sea(-64, -70), -4], 0.3],
			];
			// The tug lies off the arch, out of the views.
			await launch(arch.to[0] + 30, arch.to[1] + 30, 0);
			await game.dom(`(document.body.setAttribute("data-picture", ""), true)`);
			for (const [name, [ex, ez, ey], [tx, tz, ty], night] of views) {
				await game.call(`[g.testNight(${night}), g.testRun(1.2), g.testEye(${ex}, ${ey}, ${ez}, ${tx}, ${ty}, ${tz}), g.testRun(0.3)]`);
				await sleep(700);
				await game.page.screenshot(`${SHOTS}/karst-${name}.png`);
			}
			const land = await game.g(`d.biome.land.find((r) => r.id === "karst")`);
			ctx.note(`the Stone Forest's land: ${land.triangles} triangles in ${land.calls} draws, built in ${land.ms} ms`);
			less(land.triangles, 200000, "the Stone Forest's land is drawn in under two hundred thousand triangles");
			less(land.calls, 24, "and in a modest number of draws");
		},
	},
];
