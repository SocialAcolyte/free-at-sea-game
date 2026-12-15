/**
 * Digging, draining and drilling (dig.ts): a hole dug in the bottom with a shovel, what came out of it in the bag; a
 * room built under the water full of the sea until it is pumped out, then walked in; a rig's drill string turned and
 * its tank rising.
 */
import { atLeast, close, equal, less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const SHOTS = process.env.DIG_SHOTS ?? "test-results/shots";

export default [
	{
		name: "dig",
		about: "With a shovel picked from the Tools, a swimmer on the bottom digs a hole where they look: the bottom is lower there, its growth is gone, and sand's finds come up into the bag; the dug ground is drawn",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe", map: "Tropics" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			// A few strokes off the raft, on sand, down on the bottom, looking down at it.
			const me = await game.g(`d.me`);
			let spot = null;
			for (let r = 3; r < 8 && !spot; r += 0.5)
				for (let a = 0; a < 12 && !spot; a++) {
					const [sx, sz] = [me.x + r * Math.cos(a / 2), me.z + r * Math.sin(a / 2)];
					if ((await game.call(`g.testWork(${sx}, ${sz})`)).rock < 0.3) spot = [sx, sz];
				}
			truthy(spot, "sand near the base");
			const [x, z] = spot;
			const before = await game.call(`g.testWork(${x}, ${z})`);
			const floor = before.floor;
			await game.call(`[g.testSwimAt(${x}, ${floor + 0.2}, ${z}), g.testRun(0.4), g.pickWork("shovel"), g.testTip(0.4, 1.3), g.testRun(0.4)]`);
			equal((await game.call(`g.testWork()`)).tool, "shovel", "the shovel in hand");
			truthy(await game.dom(`[...document.querySelectorAll("[data-prompt] [data-act]")].some((b) => b.dataset.act === "work")`), "the prompt offers the work");
			const bag = await game.g(`d.body.bag`);
			truthy(await game.call(`g.testWorkFor(8)`), "dug for eight seconds");
			await game.call(`g.testRun(0.5)`);
			const after = await game.call(`g.testWork(${x}, ${z})`);
			ctx.note(`dug ${after.dug.toFixed(3)} units (${(after.dug * 12).toFixed(1)} m) · ${after.chunks} chunks · holes drawn ${after.holes} · rock ${after.rock.toFixed(2)}`);
			less(after.dug, -0.05, "the bottom is lower where they dug");
			more(after.holes, 0, "and the hole is drawn");
			truthy(after.cleared, "what grew there is cleared");
			const got = await game.g(`d.body.bag`);
			const gained = Object.entries(got).reduce((sum, [id, n]) => sum + n - (bag[id] ?? 0), 0);
			ctx.note(`came up: ${JSON.stringify(got)}`);
			more(gained, 0, "something came up into the bag");
			// Looked at from a little way off.
			const drift = after.adrift;
			const f = await game.call(`g.testFloor(${x + drift.x}, ${z + drift.z})`);
			await game.call(`[g.pickWork(null), g.testEye(${x + drift.x - 0.5}, ${f + 0.45}, ${z + drift.z - 0.5}, ${x + drift.x + 0.1}, ${f - 0.05}, ${z + drift.z + 0.2}), g.testRun(0.3)]`);
			await sleep(1200);
			await game.page.screenshot(`${SHOTS}/dig-hole.png`);
		},
	},
	{
		name: "drain",
		about: "A room of hull plate built under the water is full of the sea as it is shut; the hand pump empties it, the top of the sea drawn falling; then the swimmer stands up dry inside; out through a plain door, the sea comes back in behind them",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			const at = (await game.call(`g.testBlocks()`)).at;
			const put = (x, y, z, id, turn = 0) => game.call(`g.testBlock(${at[0] + x}, ${y}, ${at[2] + z}, "${id}", ${turn})`);
			// A box two cells by two, three storeys down: a floor and a roof, hull walls round it, a lock door at one end.
			const [Y, X] = [-3, 22];
			for (let x = 0; x < 2; x++)
				for (let z = 0; z < 2; z++) {
					await put(X + x, Y, z, "floor");
					await put(X + x, Y + 1, z, "floor");
				}
			for (let x = 0; x < 2; x++) {
				await put(X + x, Y, 1, "glass", 0);
				await put(X + x, Y, 0, "hull", 2);
			}
			// A plain door at the far end: shut, it keeps the sea out as a wall does.
			await put(X + 1, Y, 0, "door", 1);
			await put(X + 1, Y, 1, "hull", 1);
			await put(X, Y, 0, "hull", 3);
			const cell = [at[0] + X, Y, at[2]];
			equal((await game.call(`g.testWater(${cell})`)).room, null, "not shut in with a side open");
			await put(X, Y, 1, "lock", 3);
			const shut = await game.call(`g.testWater(${cell})`);
			equal(shut.water, 1, "shut in under the water: full of the sea");
			close(shut.room.held, 4, 1e-6, "four cells' worth of it");
			// The swimmer in the room: still swimming, it is full; its floor and roof hold them in as its walls do.
			const mid = (await game.call(`g.testCellAt([${cell}])`)).middle;
			await game.call(`[g.testSwimAt(${mid.x}, ${-0.39 + 0.12}, ${mid.z}), g.camera.face(0, 0.05, true), g.testRun(0.2)]`);
			const inWet = await game.call(`g.testSwimDir(-1.2, 1.5)`);
			equal(inWet.wet, true, "in the room: swimming, the room is full of the sea");
			truthy((await game.call(`g.testWater(${cell})`)).here, "and still in it after swimming about");
			// The hand pump: the sea goes down.
			await game.call(`g.pickWork("pump")`);
			const pumping = await game.call(`g.testWater(${cell})`);
			truthy(pumping.here, "inside the room");
			await game.call(`g.testWorkFor(10)`);
			const half = await game.call(`g.testWater(${cell})`);
			less(half.room.held, 4, "pumped: less sea in the room");
			more(half.room.held, 0, "not yet all of it");
			await game.call(`g.testRun(0.4)`);
			const view = (await game.call(`g.testWork()`)).view;
			more(view.pools, 0, "the top of the sea is drawn in the room");
			await game.call(`[g.testHead(0, 0), g.testTip(-1.2, 0.4), g.testRun(0.3)]`);
			await sleep(800);
			await game.page.screenshot(`${SHOTS}/drain-half.png`);
			await game.call(`[g.testHead(0, 0), g.testTip(0.4, 0.15), g.testWorkFor(80), g.testRun(0.6)]`);
			const dry = await game.call(`g.testWater(${cell})`);
			equal(dry.water, 0, "pumped dry");
			const stood = await game.call(`g.testBlocks()`);
			equal(stood.wet, false, "standing dry inside");
			less(stood.y, -0.6, "on the room's floor under the sea");
			await game.call(`[g.pickWork(null), g.testTip(-0.8, 0.25), g.testRun(0.4)]`);
			await sleep(800);
			await game.page.screenshot(`${SHOTS}/drain-dry.png`);
			// Out through the plain door into the sea: the sea comes in behind them, and the room is full again.
			await game.call(`[g.testHead(${-Math.PI / 2}, 0.5), g.testRun(0.2)]`);
			const out = await game.call(`g.testHead(0, 2)`);
			equal(out.wet, true, "out by the plain door: in the sea");
			equal((await game.call(`g.testWater(${cell})`)).water, 1, "and the sea came in through it: the room is full again");
			more(await game.call(`g.testDrain(${cell})`), 3.9, "pumped out again");
			equal((await game.call(`g.testWater(${cell})`)).water, 0, "dry again");
		},
	},
	{
		name: "drill",
		about: "A rig set on rich ground is drilled with the rock drill: its string turns with bubbles coming off the bit, the drill is heard, and the rig's tank rises; over a dry hole nothing comes",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const adrift = (await game.call(`g.testWork()`)).adrift;
			// The richest ground within a short swim of the base.
			const me = await game.g(`d.me`);
			let best = null;
			for (let dx = -3; dx <= 3; dx += 0.5)
				for (let dz = -3; dz <= 3; dz += 0.5) {
					if (Math.hypot(dx, dz) < 1.6) continue;
					const w = await game.call(`g.testWork(${me.x + dx}, ${me.z + dz})`);
					if (!best || w.ore > best.ore) best = { x: me.x + dx, z: me.z + dz, ore: w.ore };
				}
			ctx.note(`rig at ${best.x}, ${best.z}: ore ${best.ore.toFixed(2)}`);
			await game.call(`[g.testSeabed("rig", ${best.x + adrift.x}, ${best.z + adrift.z}), g.testRun(0.5)]`);
			const rigs = (await game.call(`g.testWork()`)).rigs;
			truthy(rigs.length > 0, "the rig serves the base");
			const rig = rigs.reduce((a, b) => (Math.hypot(a.x - best.x, a.z - best.z) < Math.hypot(b.x - best.x, b.z - best.z) ? a : b));
			const floor = await game.call(`g.testFloor(${rig.x + adrift.x}, ${rig.z + adrift.z})`);
			await game.call(`[g.testSwimAt(${rig.x + 0.25}, -0.4, ${rig.z + 0.25}), g.pickWork("drill"), g.testRun(0.3)]`);
			const held = rig.held;
			await game.call(`g.testWorkFor(6)`);
			const after = await game.call(`g.testWork()`);
			const now = after.rigs.find((one) => Math.abs(one.x - rig.x) < 1e-6 && Math.abs(one.z - rig.z) < 1e-6);
			ctx.note(`tank ${held.toFixed(1)} → ${now.held.toFixed(1)} · ${JSON.stringify(after.view)}`);
			if (best.ore > 0.13) more(now.held, held, "the rig's tank rose");
			else equal(now.held, held, "a dry hole: nothing");
			truthy(after.view.drilling, "its drill string turns");
			await game.call(`g.testRun(0.4)`);
			more((await game.call(`g.testWork()`)).view.bubbles, 0, "bubbles come up off the bit");
			await game.call(`[g.pickWork(null), g.testEye(${rig.x + adrift.x - 0.8}, ${floor + 1.2}, ${rig.z + adrift.z - 0.8}, ${rig.x + adrift.x}, ${floor + 0.6}, ${rig.z + adrift.z}), g.pickWork("drill"), g.testWorkFor(1), g.testRun(0.2)]`);
			await sleep(900);
			await game.page.screenshot(`${SHOTS}/drill-rig.png`);
		},
	},
	{
		name: "island",
		about:
			"On an island the shovel digs the ground itself: walked into, the pit is as deep as it is drawn, and dug down under the sea's level the sea comes in; a part aimed over the land rests on it, never inside it; a swimmer at the island's flank far under the water is kept out of it",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe", map: "Tropics" });
			await game.call(`[g.setWeather("Clear"), g.setWaves(0), g.testNight(0.3), g.testRun(0.3)]`);
			truthy((await game.call(`g.testAshore()`)) !== false, "ashore on an island");
			await game.call(`g.testRun(0.5)`);
			const me = await game.g(`d.me`);
			const adrift = (await game.call(`g.testWork()`)).adrift;
			// Open ground a few steps off: dry, clear of trunks and boulders, not bare rock.
			let spot = null;
			for (let r = 0.2; r < 3 && !spot; r += 0.1)
				for (let a = 0; a < 16 && !spot; a++) {
					const [x, z] = [me.x + r * Math.cos((a * Math.PI) / 8), me.z + r * Math.sin((a * Math.PI) / 8)];
					const land = await game.call(`g.testLand(${x}, ${z})`);
					if (land.ground !== null && land.ground > 0.12 && land.ground < 0.5 && !land.solid && land.cover !== 4) {
						let clear = true;
						for (let k = 0; k < 8 && clear; k++) clear = !(await game.call(`g.testLand(${x + 0.25 * Math.cos(k)}, ${z + 0.25 * Math.sin(k)})`)).solid;
						if (clear) spot = { x, z, ground: land.ground };
					}
				}
			truthy(spot, "open ground ashore");
			ctx.note(`ground ${spot.ground.toFixed(2)} units (${(spot.ground * 12).toFixed(1)} m) over the sea`);
			const before = async () => {
				await game.call(`[g.testEye(${spot.x + adrift.x - 0.55}, ${spot.ground + 0.45}, ${spot.z + adrift.z - 0.55}, ${spot.x + adrift.x}, ${spot.ground - 0.1}, ${spot.z + adrift.z}), g.testRun(0.3)]`);
				await sleep(1200);
			};
			await before();
			await game.page.screenshot(`${SHOTS}/island-before.png`);
			// Stood beside it, looking down at it: dug with the shovel.
			await game.call(`[g.testEye(), g.testAshore(${spot.x + adrift.x - 0.12}, ${spot.z + adrift.z}), g.testRun(0.3), g.pickWork("shovel"), g.testTip(Math.PI, 1.2), g.testRun(0.5)]`);
			const aimed = async () => {
				// What the shovel bites: the deepest dug within a stride.
				let low = 0;
				for (let dx = -0.3; dx <= 0.3; dx += 0.05) for (let dz = -0.3; dz <= 0.3; dz += 0.05) low = Math.min(low, (await game.call(`g.testLand(${spot.x + dx}, ${spot.z + dz})`)).dug);
				return low;
			};
			truthy(await game.call(`g.testWorkFor(6)`), "dug for six seconds");
			const dug = await aimed();
			ctx.note(`dug ${(dug * 12).toFixed(1)} m into the land · bag ${JSON.stringify(await game.g(`d.body.bag`))}`);
			less(dug, -0.12, "the land is metres lower where it was dug");
			// Dug on with the drill down past the sea's level: the pit fills with the sea.
			await game.call(`[g.pickWork("drill"), g.testWorkFor(30)]`);
			let wet = null;
			for (let dx = -0.3; dx <= 0.3 && !wet; dx += 0.05)
				for (let dz = -0.3; dz <= 0.3 && !wet; dz += 0.05) {
					const land = await game.call(`g.testLand(${spot.x + dx}, ${spot.z + dz})`);
					if (land.ground !== null && land.ground < 0) wet = { x: spot.x + dx, z: spot.z + dz, ground: land.ground };
				}
			truthy(wet, "dug down under the sea's level");
			ctx.note(`the pit's bottom ${(wet.ground * 12).toFixed(1)} m: under the sea`);
			await game.call(`g.pickWork(null)`);
			await before();
			await game.page.screenshot(`${SHOTS}/island-pit.png`);
			// Walked into the pit: they go down into it, and where the sea has come in they are in the water.
			await game.call(`[g.testEye(), g.testAshore(${wet.x + adrift.x}, ${wet.z + adrift.z}), g.testRun(1)]`);
			const inPit = await game.g(`[d.me, d.swimmer.wet]`);
			ctx.note(`in the pit: ${JSON.stringify(inPit)}`);
			truthy(inPit[1], "in the sea in the pit");
			// A part (the bar's eighth) aimed over the land from the view below: it rests on the land, not inside it.
			const shore = [];
			for (let r = 0.3; r < 8 && shore.length < 1; r += 0.2)
				for (let a = 0; a < 24 && shore.length < 1; a++) {
					const [x, z] = [spot.x + r * Math.cos((a * Math.PI) / 12), spot.z + r * Math.sin((a * Math.PI) / 12)];
					const land = await game.call(`g.testLand(${x}, ${z})`);
					if (land.ground === null && land.bottom !== null && land.bottom < -0.6) shore.push({ x, z, bottom: land.bottom, a: (a * Math.PI) / 12 });
				}
			truthy(shore.length, "the island's flank far under the water");
			const flank = shore[0];
			ctx.note(`flank at ${flank.x.toFixed(2)}, ${flank.z.toFixed(2)}: its surface ${(flank.bottom * 12).toFixed(1)} m, the seabed ${((await game.call(`g.testLand(${flank.x}, ${flank.z})`)).floor * 12).toFixed(1)} m`);
			// From the water off the flank, back toward the land, tipped up at the sky over it.
			const [ux, uz] = [Math.cos(flank.a), Math.sin(flank.a)];
			const [ex, ez] = [flank.x + ux * 0.6, flank.z + uz * 0.6];
			// The shore along the way in from the flank: where the land comes up out of the water.
			let edge = null;
			for (let t = 0; t < 12 && !edge; t += 0.05) {
				const [x, z] = [flank.x - ux * t, flank.z - uz * t];
				const land = await game.call(`g.testLand(${x}, ${z})`);
				if (land.ground !== null && land.ground > 0.03) edge = { x, z };
			}
			truthy(edge, "the shore");
			const [sx, sz] = [edge.x + ux * 0.5, edge.z + uz * 0.5];
			await game.call(
				`[g.testSwimAt(${sx}, -0.2, ${sz}), g.testRun(0.3), g.setBelow(true), g.testRun(1), g.pickBlock(7), g.testEye(${sx + adrift.x}, -0.04, ${sz + adrift.z}, ${edge.x - ux * 1.2 + adrift.x}, 0.35, ${edge.z - uz * 1.2 + adrift.z}), g.testRun(0.4)]`,
			);
			const aim = await game.call(`g.testAimNow()`);
			ctx.note(`aimed over the land: ${JSON.stringify(aim)}`);
			truthy(aim, "something to aim at");
			more(aim.ground, 0, "aimed at the land");
			// Set on the land a part may sink into it by a sixth of a storey (scenery's ground is uneven), no more.
			atLeast(aim.foot, aim.ground - 0.25 / 6 - 0.005, "a part aimed at the land stands on it, not inside it");
			// Tipped up at the sky over the land: nothing struck, so it goes a little ahead, and that is over the land.
			await game.call(`[g.testEye(${sx + adrift.x}, -0.04, ${sz + adrift.z}, ${edge.x - ux * 1.2 + adrift.x}, 2.5, ${edge.z - uz * 1.2 + adrift.z}), g.testRun(0.4)]`);
			const sky = await game.call(`g.testAimNow()`);
			ctx.note(`aimed at the sky over the land: ${JSON.stringify(sky)}`);
			truthy(sky, "a part placed in the sky over the land");
			if (sky.ground > 0) atLeast(sky.foot, sky.ground - 0.25 / 6 - 0.005, "set down over the land, it rests on it: not under its ground");
			await game.call(`[g.setBelow(false), g.testEye(), g.testRun(0.3)]`);
			// Swum at the flank deep down: kept out of it.
			const deep = Math.max(flank.bottom - 0.3, (await game.call(`g.testLand(${ex}, ${ez})`)).floor + 0.3);
			await game.call(`[g.testSwimAt(${ex}, ${deep}, ${ez}), g.testRun(0.2)]`);
			const heading = Math.atan2(-uz, -ux);
			for (let n = 0; n < 6; n++) {
				const at = await game.call(`g.testSwimDir(${heading}, 0.5)`);
				const land = await game.call(`g.testLand(${at.x}, ${at.z})`);
				if (land.bottom !== null) atLeast(-at.depth, land.bottom - 0.36, "the swimmer is never inside the island's flank");
			}
			const end = await game.g(`d.me`);
			ctx.note(`swum at the flank from ${ex.toFixed(2)}, ${ez.toFixed(2)} to ${end.x.toFixed(2)}, ${end.z.toFixed(2)}`);
			await game.call(`[g.testEye(${ex + adrift.x + ux * 0.5}, ${deep + 0.25}, ${ez + adrift.z + uz * 0.5}, ${flank.x + adrift.x}, ${deep}, ${flank.z + adrift.z}), g.testRun(0.3)]`);
			await sleep(1200);
			await game.page.screenshot(`${SHOTS}/island-flank.png`);
		},
	},
	{
		name: "shaft",
		about:
			"Down from the bottom with the pick and the rock drill, a shaft is sunk tens of metres through the sand, the clay, the stone and the ore-bearing rock, the swimmer going down it as it deepens and kept inside its sides, the light failing the deeper they are, until the tools ring off bedrock and it goes no deeper",
		timeout: 240000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe", map: "Tropics" });
			await game.call(`[g.setWeather("Clear"), g.setWaves(0), g.testNight(0.3), g.testRun(0.3)]`);
			const me = await game.g(`d.me`);
			let spot = null;
			for (let r = 3; r < 8 && !spot; r += 0.5)
				for (let a = 0; a < 12 && !spot; a++) {
					const [sx, sz] = [me.x + r * Math.cos(a / 2), me.z + r * Math.sin(a / 2)];
					if ((await game.call(`g.testWork(${sx}, ${sz})`)).rock < 0.3) spot = [sx, sz];
				}
			truthy(spot, "the bottom near the base");
			const [x, z] = spot;
			const top = (await game.call(`g.testWork(${x}, ${z})`)).floor;
			const adrift = (await game.call(`g.testWork()`)).adrift;
			// Down on the bottom over it, looking straight down: the shovel through the sand and the clay, then the drill.
			const go = async (tool, seconds) => {
				const land = await game.call(`g.testLand(${x}, ${z})`);
				await game.call(`[g.testSwimAt(${x}, ${land.floor + 0.2}, ${z}), g.testRun(0.2), g.pickWork("${tool}"), g.testTip(0, 1.56), g.testRun(0.2), g.testWorkFor(${seconds})]`);
				return game.call(`g.testLand(${x}, ${z})`);
			};
			const layers = [];
			let land = await go("shovel", 4);
			const say = () => game.dom(`document.querySelector("[data-news]")?.title ?? ""`);
			for (let n = 0; n < 30 && (await say()) !== "Stone: the pick or the drill"; n++) land = await go("shovel", 2);
			ctx.note(`the shovel stopped at ${(land.dug * 12).toFixed(1)} m: "${await say()}"`);
			less(land.dug, -0.6, "the shovel goes down through the sand and the clay");
			more(land.dug, -0.75, "and stops at the stone");
			layers.push(land.dug);
			let bedrock = false;
			let emptied = false;
			for (let n = 0; n < 60 && !bedrock; n++) {
				land = await go("drill", 3);
				bedrock = (await say()) === "Bedrock";
				// Into the ore-bearing rock (some 24 m down) with an empty bag: what comes up there is its own.
				if (land.dug < -2.05 && !emptied) emptied = await game.call(`[g.testEmptyBag(), true][1]`);
			}
			ctx.note(`from the ore-bearing rock: ${JSON.stringify(await game.g(`d.body.bag`))}`);
			more((await game.g(`d.body.bag`)).ore ?? 0, 0, "the deep rock gives ore");
			// And now and then an aquamarine (dig.ts `YIELD.gem`, one m³ in fifty); never a pearl, which is the sand's.
			const deepBag = await game.g(`d.body.bag`);
			ctx.note(`aquamarines out of the deep rock: ${deepBag.gem ?? 0}`);
			equal(
				Object.keys(deepBag).filter((id) => (deepBag[id] ?? 0) > 0 && !["stone", "ore", "gem"].includes(id)),
				[],
				"the deep rock gives stone, ore and aquamarines, nothing else",
			);
			ctx.note(`drilled to ${(land.dug * 12).toFixed(1)} m under the bottom (${((land.floor - top) * 12).toFixed(1)} m), ${(land.floor * 12).toFixed(1)} m under the sea · bag ${JSON.stringify(await game.g(`d.body.bag`))}`);
			truthy(bedrock, "rang off bedrock");
			less(land.dug * 12, -40, "a shaft tens of metres deep");
			// It goes no deeper: the tools ring off it.
			const was = land.dug;
			land = await go("drill", 2);
			close(land.dug, was, 0.002, "bedrock: nothing more comes off it");
			truthy(await game.dom(`document.querySelector("[data-news] svg, [data-news] [data-sign]") !== null`), "the bedrock news has its sign");
			// Down there it is dark: the light is a sliver of what it is at the top.
			await game.call(`[g.testSwimAt(${x}, ${land.floor + 0.25}, ${z}), g.pickWork(null), g.testTip(0, 1.2), g.testRun(2)]`);
			const deep = await game.g(`d.swimmer.gloom`);
			ctx.note(`the light at the foot: ${deep}`);
			less(deep, 0.25, "it is dark at the foot of the shaft");
			await game.page.screenshot(`${SHOTS}/shaft-foot-dark.png`);
			// Swum at the side down there: kept inside it.
			for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
				await game.call(`g.testSwimAt(${x}, ${land.floor + 0.25}, ${z})`);
				const at = await game.call(`g.testSwimDir(${yaw}, 1.5)`);
				less(Math.hypot(at.x - x, at.z - z), 0.2, "the shaft's side keeps the swimmer in");
			}
			// Looked down from over its mouth, and at its foot from a little above it.
			await game.call(`[g.testSwimAt(${x + 0.6}, ${top + 0.3}, ${z + 0.6}), g.testEye(${x + adrift.x + 0.05}, ${top + 0.9}, ${z + adrift.z + 0.02}, ${x + adrift.x}, ${land.floor}, ${z + adrift.z}), g.testRun(1.5)]`);
			await sleep(1200);
			await game.page.screenshot(`${SHOTS}/shaft-down.png`);
			await game.call(`[g.testEye(${x + adrift.x + 0.03}, ${land.floor + 0.6}, ${z + adrift.z + 0.02}, ${x + adrift.x}, ${land.floor}, ${z + adrift.z}), g.testRun(0.3)]`);
			await sleep(1200);
			await game.page.screenshot(`${SHOTS}/shaft-bedrock.png`);
			await game.call(`[g.testEye(${x + adrift.x + 0.02}, ${top - 1.2}, ${z + adrift.z + 0.02}, ${x + adrift.x + 0.3}, ${top - 1.5}, ${z + adrift.z}), g.testRun(0.3)]`);
			await sleep(1200);
			await game.page.screenshot(`${SHOTS}/shaft-side.png`);
			await game.call(`g.testEye()`);
		},
	},
	{
		name: "island-shaft",
		about:
			"On an island a shaft is sunk from the grass down through the soil, the clay, the stone and the ore-bearing rock to bedrock, the sea filling it below its own level: looked down into, its sides are banded by the layers, and the bedrock at its foot is dark",
		timeout: 240000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe", map: "Tropics" });
			await game.call(`[g.setWeather("Clear"), g.setWaves(0), g.testNight(0.3), g.testRun(0.3)]`);
			truthy((await game.call(`g.testAshore()`)) !== false, "ashore on an island");
			await game.call(`g.testRun(0.5)`);
			const me = await game.g(`d.me`);
			const adrift = (await game.call(`g.testWork()`)).adrift;
			let spot = null;
			for (let r = 0.4; r < 3 && !spot; r += 0.1)
				for (let a = 0; a < 16 && !spot; a++) {
					const [x, z] = [me.x + r * Math.cos((a * Math.PI) / 8), me.z + r * Math.sin((a * Math.PI) / 8)];
					const land = await game.call(`g.testLand(${x}, ${z})`);
					if (land.ground !== null && land.ground > 0.12 && !land.solid && land.cover !== 4) {
						let clear = true;
						for (let k = 0; k < 8 && clear; k++) clear = !(await game.call(`g.testLand(${x + 0.3 * Math.cos(k)}, ${z + 0.3 * Math.sin(k)})`)).solid;
						if (clear) spot = { x, z, ground: land.ground };
					}
				}
			truthy(spot, "open ground");
			const { x, z } = spot;
			const say = () => game.dom(`document.querySelector("[data-news]")?.title ?? ""`);
			const go = async (tool, seconds) => {
				const land = await game.call(`g.testLand(${x}, ${z})`);
				// Stood over it while it is above the sea; swimming down it once the sea is in it.
				if (land.ground > 0.02) await game.call(`[g.testAshore(${x + adrift.x}, ${z + adrift.z}), g.testRun(0.2)]`);
				else await game.call(`[g.testSwimAt(${x}, ${land.ground + 0.2}, ${z}), g.testRun(0.2)]`);
				await game.call(`[g.pickWork("${tool}"), g.testTip(0, 1.56), g.testRun(0.2), g.testWorkFor(${seconds})]`);
				return game.call(`g.testLand(${x}, ${z})`);
			};
			let land = await go("shovel", 4);
			for (let n = 0; n < 30 && (await say()) !== "Stone: the pick or the drill"; n++) land = await go("shovel", 2);
			ctx.note(`the shovel stopped at ${(land.dug * 12).toFixed(1)} m: "${await say()}"`);
			let bedrock = false;
			for (let n = 0; n < 60 && !bedrock; n++) {
				land = await go(n % 2 ? "pick" : "drill", 3);
				bedrock = (await say()) === "Bedrock";
			}
			ctx.note(`down ${(land.dug * 12).toFixed(1)} m from ${(spot.ground * 12).toFixed(1)} m over the sea, to ${(land.ground * 12).toFixed(1)} m · bag ${JSON.stringify(await game.g(`d.body.bag`))}`);
			truthy(bedrock, "rang off bedrock");
			less(land.dug * 12, -40, "tens of metres down into the island");
			await game.call(`[g.pickWork(null), g.testAshore(${x + adrift.x + 0.5}, ${z + adrift.z + 0.4}), g.testRun(0.5)]`);
			const [wx, wz] = [x + adrift.x, z + adrift.z];
			await game.call(`[g.testEye(${wx + 0.16}, ${spot.ground + 0.5}, ${wz + 0.1}, ${wx - 0.02}, ${land.ground}, ${wz - 0.01}), g.testRun(0.3)]`);
			await sleep(1400);
			await game.page.screenshot(`${SHOTS}/island-shaft-down.png`);
			await game.call(`[g.testEye(${wx + 0.07}, ${land.ground + 0.3}, ${wz + 0.05}, ${wx - 0.05}, ${land.ground}, ${wz - 0.03}), g.testRun(0.3)]`);
			await sleep(1400);
			await game.page.screenshot(`${SHOTS}/island-shaft-bedrock.png`);
			// Its side above the sea's level, looked at across the shaft: the soil, then the clay.
			await game.call(`[g.testEye(${wx + 0.1}, ${spot.ground - 0.05}, ${wz + 0.06}, ${wx - 0.15}, ${spot.ground - 0.35}, ${wz - 0.1}), g.testRun(0.3)]`);
			await sleep(1400);
			await game.page.screenshot(`${SHOTS}/island-shaft-side.png`);
			await game.call(`g.testEye()`);
		},
	},
];
