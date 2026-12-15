/**
 * Building on the land: a hut of floor, walls, a door and a roof set on an island's slope rests on the ground (its
 * floor on the highest ground under it, posts under the low side), is walked into through its door and stopped by
 * its walls, and is still there after the game is closed and opened again.
 */
import { atLeast, equal, less, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

/** Where the pictures go: test-results/shots/landbuild, unless LANDBUILD_SHOTS says elsewhere. */
const SHOTS = process.env.LANDBUILD_SHOTS ?? "test-results/shots/landbuild";
const [GRID_Y, RISE, B] = [0.36, 0.25, 0.125];
const part = (id, turn = 0) => `{ id: "${id}", style: 0, colour: 0, turn: ${turn}, pass: false }`;

export default [
	{
		name: "hut-on-slope",
		about: "A hut set on an island's slope rests on the ground, not in it nor floating more than a storey over it; it is walked into by its door, its walls stop a walker, and it is saved",
		timeout: 180000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
			truthy(await game.call(`g.testAshore()`), "there is land");
			// The drift between the town's frame and the world's: a point of the world put as a point of the town.
			const first = await game.call(`g.testShoreFeet()`);
			await game.call(`g.testAshore(${first.x}, ${first.z})`);
			const moved = await game.call(`g.testShoreFeet()`);
			const drift = { x: first.x - moved.x, z: first.z - moved.z };
			/*
			 * A slope: a 2 by 2 footprint whose ground rises by a fair part of a storey across it, well up from the water,
			 * with a side whose ground outside comes up to the hut's floor within a step (the storeys are 3 m: elsewhere the
			 * floor stands over the uphill ground and wants a stair). Edges: 0 is +z, 1 +x, 2 -z, 3 -x.
			 */
			const spot = await game.call(`(() => {
				const [B, dx0, dz0] = [${B}, ${drift.x}, ${drift.z}];
				const at = (x, z) => g.testAshore(x, z);
				const doors = { 0: [B * 0.5, B * 2 + 0.05], 1: [B * 2 + 0.05, B * 0.5], 2: [B * 0.5, -0.05], 3: [-0.05, B * 0.5] };
				for (let r = 0; r < 3; r += 0.04) for (let k = 0; k < 24; k++) {
					const a = (k / 24) * Math.PI * 2;
					const [x, z] = [${first.x} + dx0 + Math.cos(a) * r, ${first.z} + dz0 + Math.sin(a) * r];
					const hs = [];
					for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) hs.push(at(x + (i * B) / 2, z + (j * B) / 2));
					if (hs.some((h) => h === null || h < 0.12)) continue;
					const rise = Math.max(...hs) - Math.min(...hs);
					if (rise < 0.04 || rise > 0.2) continue;
					const on = { s: -1, frame: { x: x - dx0, z: z - dz0, yaw: 0 } };
					const level = Math.max(...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => { const c = g.testCellAt([i, 0, j], on); return g.builder.onGround(c.middle.x, c.middle.z, on); }));
					const foot = ${GRID_Y} + level * ${RISE};
					for (const e of [0, 1, 2, 3]) {
						const [ox, oz] = doors[e];
						const y = at(x + ox, z + oz);
						if (y !== null && foot - y < 0.06 && foot - y > -0.02) return { x, z, rise, up: e, level, step: foot - y };
					}
				}
				return null;
			})()`);
			truthy(spot, "a slope on the island to build on, with a way in at the level of its floor");
			ctx.note(`slope rises ${(spot.rise * 12).toFixed(1)} m across the hut; the door's step is ${(spot.step * 12).toFixed(2)} m`);
			await game.call(`g.testAshore(${spot.x}, ${spot.z})`);
			const town = { x: spot.x - drift.x, z: spot.z - drift.z };
			const on = `{ s: -1, frame: { x: ${town.x}, z: ${town.z}, yaw: 0 } }`;
			// Each cell's storey on the ground; the hut's floor at the highest of them.
			const cells = [
				[0, 0],
				[1, 0],
				[0, 1],
				[1, 1],
			];
			const storeys = [];
			for (const [i, j] of cells) {
				const c = await game.call(`g.testCellAt([${i}, 0, ${j}], ${on})`);
				storeys.push(await game.call(`g.builder.onGround(${c.middle.x}, ${c.middle.z}, ${on})`));
			}
			const level = Math.max(...storeys);
			const below = Math.min(...storeys) - 1;
			equal(await game.call(`g.builder.refused([0, ${below}, 0], ${part("floor")}, true, ${on})`), "buried", "a cell below the ground's storey is refused, inside the ground");
			// The floor, the walls round it with a door on the uphill side, and a roof over it.
			for (const [i, j] of cells) equal(await game.call(`g.builder.place([${i}, ${level}, ${j}], ${part("floor")}, true, ${on})`), "", `a floor goes down at [${i}, ${level}, ${j}]`);
			// The door on the side whose ground comes up to the floor.
			const up = spot.up;
			const sides = {
				0: [
					[0, 1],
					[1, 1],
				],
				1: [
					[1, 0],
					[1, 1],
				],
				2: [
					[0, 0],
					[1, 0],
				],
				3: [
					[0, 0],
					[0, 1],
				],
			};
			for (const e of [0, 1, 2, 3])
				for (const [n, [i, j]] of sides[e].entries()) {
					const id = e === up && n === 0 ? "door" : "wall";
					equal(await game.call(`g.builder.place([${i}, ${level}, ${j}], ${part(id, e)}, true, ${on})`), "", `a ${id} on edge ${e} of [${i}, ${j}]`);
				}
			for (const [i, j] of cells) equal(await game.call(`g.builder.place([${i}, ${level + 1}, ${j}], ${part("roof", 0)}, true, ${on})`), "", `a roof over [${i}, ${j}]`);
			await game.call(`g.testRun(0.3)`);
			// On the land it is held still: the swell under the sea does not lift it.
			equal((await game.call(`g.testCellAt([0, ${level}, 0], ${on})`)).lift, 0, "the hut does not ride the swell");
			// Each part rests on or over the ground, none in it, and the floor no more than a storey over its highest ground.
			const built = (await game.call(`g.testStructures()`)).find((st) => Math.abs(st.frame.x - town.x) < 1e-4 && Math.abs(st.frame.z - town.z) < 1e-4);
			truthy(built, "the hut is a structure of its own");
			equal(built.count, 4 + 8 + 4, "all of it is built");
			for (const one of built.parts) {
				const foot = GRID_Y + one.at[1] * RISE;
				let top = -Infinity;
				for (const [dx, dz] of [
					[0.5, 0.5],
					[0, 0],
					[1, 0],
					[0, 1],
					[1, 1],
				]) {
					const y = await game.call(`g.testAshore(${spot.x + (one.at[0] + dx) * B}, ${spot.z + (one.at[2] + dz) * B})`);
					if (y !== null) top = Math.max(top, y);
				}
				atLeast(foot, top - 0.04 * RISE - 1e-6, `${one.id} at [${one.at}] stands on the ground, not in it (foot ${foot.toFixed(3)}, ground ${top.toFixed(3)})`);
				if (one.id === "floor") less(foot - top, RISE + 0.12, `the floor at [${one.at}] rests on its ground, posts under its low side`);
			}
			// Walk in by the door from outside it: the feet come up onto the floor. A heading h walks toward (cos h, sin h).
			const [ax, az] = { 0: [B * 0.5, B * 2 + 0.05], 1: [B * 2 + 0.05, B * 0.5], 2: [B * 0.5, -0.05], 3: [-0.05, B * 0.5] }[up];
			const inward = { 0: -Math.PI / 2, 1: Math.PI, 2: Math.PI / 2, 3: 0 }[up];
			await game.call(`[g.testAshore(${spot.x + ax}, ${spot.z + az}), g.testRun(0.2)]`);
			await game.call(`g.testHead(${inward}, 0.6)`);
			const inside = await game.call(`g.testShoreFeet()`);
			const [lx, lz] = [inside.x - town.x, inside.z - town.z];
			truthy(lx > 0 && lx < 2 * B && lz > 0 && lz < 2 * B, `the colonist walked in by the door (at ${lx.toFixed(3)}, ${lz.toFixed(3)})`);
			equal(inside.on !== null && Math.abs(inside.on - (GRID_Y + level * RISE)) < 0.01, true, "and stands on the hut's floor");
			// On across the room into the far wall: stopped by it, still inside.
			await game.call(`g.testHead(${inward}, 2)`);
			const after = await game.call(`g.testShoreFeet()`);
			const [mx, mz] = [after.x - town.x, after.z - town.z];
			truthy(mx > 0 && mx < 2 * B && mz > 0 && mz < 2 * B, `the far wall stops the walker inside (at ${mx.toFixed(3)}, ${mz.toFixed(3)})`);
			await game.call(`g.testRun(0.3)`);
			await sleep(200);
			await game.page.screenshot(`${SHOTS}/hut-inside.png`);
			// From outside, looking at it.
			await game.call(`[g.testAshore(${spot.x + B - Math.cos(inward) * 0.6}, ${spot.z + B - Math.sin(inward) * 0.6}), g.testTip(${inward}, 0.15), g.testRun(0.4)]`);
			await sleep(200);
			await game.page.screenshot(`${SHOTS}/hut-on-slope.png`);
			// Planting: a palm on the land by the hut, seagrass on the seabed in the light; each refused where it cannot grow.
			const sown = await game.call(`(() => {
				const out = { palm: null, seagrass: null, why: {} };
				for (let r = 0.35; r < 4 && !(out.palm && out.seagrass); r += 0.04) for (let k = 0; k < 24; k++) {
					const a = (k / 24) * Math.PI * 2;
					const [x, z] = [${spot.x} + Math.cos(a) * r, ${spot.z} + Math.sin(a) * r];
					for (const kind of ["palm", "seagrass"]) {
						if (out[kind]) continue;
						const why = g.testSow(kind, x, z);
						if (why === "") out[kind] = { x, z };
						else out.why[why] = (out.why[why] ?? 0) + 1;
					}
				}
				return out;
			})()`);
			truthy(sown.palm, "a palm is planted on the land");
			truthy(sown.seagrass, "seagrass is planted on the seabed");
			ctx.note(`refused on the way: ${JSON.stringify(sown.why)}`);
			equal(await game.call(`g.testSow("seagrass", ${sown.palm.x}, ${sown.palm.z})`), "Seagrass grows on the seabed", "seagrass is refused on the land, in words");
			const wet = await game.call(`g.testSow("palm", ${sown.seagrass.x}, ${sown.seagrass.z})`);
			truthy(["It needs ground, not water", "Too near the water: the salt kills it"].includes(wet), `a palm is refused where the seagrass went: ${wet}`);
			let plants = await game.call(`g.testSown()`);
			equal(
				plants.plants.map((p) => [p.kind, p.stage]),
				[
					["palm", 0],
					["seagrass", 0],
				],
				"both go in young",
			);
			truthy(plants.drawn >= 2, "and are drawn");
			await game.call(`[g.testAgeSown(10), g.testRun(0.3)]`);
			plants = await game.call(`g.testSown()`);
			equal(
				plants.plants.map((p) => [p.kind, p.stage]),
				[
					["palm", 2],
					["seagrass", 2],
				],
				"ten days on, both are grown",
			);
			await game.call(`[g.testAshore(${sown.palm.x + 0.12}, ${sown.palm.z}), g.testTip(Math.PI, 0.2), g.testRun(0.4)]`);
			await sleep(200);
			await game.page.screenshot(`${SHOTS}/palm-grown.png`);
			equal(await game.call(`g.testHarvestSown(${sown.palm.x}, ${sown.palm.z})`), "fruit", "a grown palm is taken from: fruit");
			equal((await game.call(`g.testSown()`)).plants[0].stage, 1, "and grows back from young");
			// Saved, and there after the game is opened again.
			await game.call(`g.save()`);
			await game.reload();
			await game.resume();
			const again = (await game.call(`g.testStructures()`)).find((st) => Math.abs(st.frame.x - town.x) < 1e-3 && Math.abs(st.frame.z - town.z) < 1e-3);
			truthy(again, "the hut is there after a reload");
			equal(again.count, built.count, "all of it");
			equal(
				(await game.call(`g.testSown()`)).plants.map((p) => p.kind),
				["palm", "seagrass"],
				"and what was planted",
			);
			await game.call(`[g.testAshore(${spot.x + B - Math.cos(inward) * 0.6}, ${spot.z + B - Math.sin(inward) * 0.6}), g.testTip(${inward}, 0.15), g.testRun(0.4)]`);
			await sleep(200);
			await game.page.screenshot(`${SHOTS}/hut-after-reload.png`);
		},
	},
	{
		name: "plant-by-hand",
		about:
			"A seed is taken in hand from the picker's Natural tab, drawn there and on the bar as its own sign, and a click on the ground plants it right where the pointer is; too far off, under a build, or where it will not grow, it is refused in words; a grown plant is taken from with the gathering key and gives its seed again",
		timeout: 180000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
			const { spot, drift } = await flatSpot(game);
			truthy(spot, "a flat piece of land well up from the water");
			await game.call(`[g.testAshore(${spot.x}, ${spot.z}), g.testTip(${spot.head}, 0.45), g.testRun(0.3)]`);
			equal((await game.call(`g.testSown()`)).plants.length, 0, "nothing planted yet");
			// Each seed its own sign in the picker.
			await openNatural(game);
			const signs = await game.dom(`["palm", "broadleaf", "grass", "seagrass"].map((k) => document.querySelector('[data-picker] [data-item="seed:' + k + '"] path')?.getAttribute("d") ?? "")`);
			equal(new Set(signs.filter(Boolean)).size, 4, "the four seeds each have a sign of their own in the picker");
			await game.click(`[data-picker] [data-item="seed:palm"]`);
			await game.waitHidden("[data-picker]");
			equal((await game.call(`g.testSown()`)).held, "palm", "a palm nut is in hand");
			truthy(await game.visible("[data-hotbar] [data-bar-tool]"), "and shown on the bar");
			equal(await game.dom(`document.querySelector('[data-hotbar] [data-bar-tool] path')?.getAttribute("d") ?? ""`), signs[0], "as the picker draws it");
			// Where the pointer is: a point low in the view, on the ground within reach; the seed goes in there.
			const [w, h] = await game.dom(`[innerWidth, innerHeight]`);
			const near = await pointAt(game, w * 0.42, h, 0.06, 0.13);
			truthy(near, "a point of the view that falls on the ground within reach");
			await tapAt(game, near.px, near.py);
			await game.call(`g.testRun(0.3)`);
			let sown = await game.call(`g.testSown()`);
			equal(
				sown.plants.map((p) => p.kind),
				["palm"],
				"a click plants the palm",
			);
			const palm = sown.plants[0];
			const off = Math.hypot(palm.x - near.aim.x, palm.z - near.aim.z);
			less(off, 0.004, `where the pointer was on the ground (${(off * 12).toFixed(2)} m off)`);
			truthy(sown.drawn >= 1, "and it is drawn");
			await sleep(200);
			await game.page.screenshot(`${SHOTS}/palm-by-hand.png`);
			// Too far off: a point near the horizon.
			const far = await pointAt(game, w / 2, h * 0.52, 0.45, 99, -1);
			truthy(far, "a point of the view on the ground far off");
			await tapAt(game, far.px, far.py);
			await game.waitText("[data-news]", /too far to reach/i, { timeout: 4000 });
			equal((await game.call(`g.testSown()`)).plants.length, 1, "and nothing goes in far off");
			// Seagrass on the land is refused, in words.
			await openNatural(game);
			await game.click(`[data-picker] [data-item="seed:seagrass"]`);
			await game.waitHidden("[data-picker]");
			await game.call(`[g.testAshore(${spot.x}, ${spot.z}), g.testTip(${spot.head + Math.PI}, 0.45), g.testRun(0.2)]`);
			const back = await pointAt(game, w / 2, h, 0.06, 0.15);
			await tapAt(game, back.px, back.py);
			await game.waitText("[data-news]", /seagrass grows on the seabed/i, { timeout: 4000 });
			equal((await game.call(`g.testSown()`)).plants.length, 1, "and nothing more goes in");
			// Under a build: a floor a storey over the ground, stood under; a palm nut is refused there.
			const under = { x: spot.x + Math.cos(spot.head + Math.PI) * 0.45, z: spot.z + Math.sin(spot.head + Math.PI) * 0.45 };
			const on = `{ s: -1, frame: { x: ${under.x - drift.x - 2.5 * B}, z: ${under.z - drift.z - 2.5 * B}, yaw: 0 } }`;
			const c = await game.call(`g.testCellAt([2, 0, 2], ${on})`);
			const level = (await game.call(`g.builder.onGround(${c.middle.x}, ${c.middle.z}, ${on})`)) + 1;
			let laid = 0;
			for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if ((await game.call(`g.builder.place([${i}, ${level}, ${j}], ${part("floor")}, true, ${on})`)) === "") laid++;
			equal(laid, 25, "a floor laid a storey over the ground");
			await openNatural(game);
			await game.click(`[data-picker] [data-item="seed:palm"]`);
			await game.waitHidden("[data-picker]");
			await game.call(`[g.testAshore(${under.x}, ${under.z}), g.testTip(${spot.head}, 0.45), g.testRun(0.3)]`);
			const shade = (await pointAt(game, w / 2, h, 0.03, 0.2)) ?? (await pointAt(game, w / 2, h, 0.03, 0.2, -1));
			truthy(shade, "a point of the ground under the floor");
			await tapAt(game, shade.px, shade.py);
			await game.waitText("[data-news]", /built over: it needs the open sky/i, { timeout: 4000 });
			equal((await game.call(`g.testSown()`)).plants.length, 1, "nothing is planted under the floor");
			await sleep(200);
			await game.page.screenshot(`${SHOTS}/palm-refused-under-floor.png`);
			// Grown, the palm is the islands' own; taken from with the gathering key (F), stood by it and facing it.
			await game.call(`[g.testAgeSown(10), g.testRun(0.3)]`);
			equal((await game.call(`g.testSown()`)).plants[0].stage, 2, "ten days on the palm is grown");
			await game.call(`[g.testAshore(${palm.x - Math.cos(spot.head) * 0.9}, ${palm.z - Math.sin(spot.head) * 0.9}), g.testTip(${spot.head}, -0.12), g.testRun(0.4)]`);
			await sleep(200);
			await game.page.screenshot(`${SHOTS}/palm-by-hand-grown.png`);
			await game.call(`[g.testAshore(${palm.x - Math.cos(spot.head) * 0.05}, ${palm.z - Math.sin(spot.head) * 0.05}), g.testTip(${spot.head}, 0.3), g.testRun(0.3)]`);
			const nuts = (await game.call(`g.testSown()`)).seeds.palm ?? 0;
			await game.page.press("f");
			await game.call(`g.testRun(0.3)`);
			sown = await game.call(`g.testSown()`);
			equal(sown.plants[0].stage, 1, "F takes from the grown palm, and it grows back from young");
			equal(sown.seeds.palm ?? 0, nuts + 1, "and its fruit gives a palm nut to plant");
		},
	},
	{
		name: "seeds-by-hand",
		about: "Outside Creative a seed is had by gathering: F at the wild grass ashore pulls a tuft now and then; it is planted by a click and spent; with none left it is refused in words",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium", name: "Mara Voe" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
			const { spot } = await flatSpot(game, true);
			truthy(spot, "a flat piece of grassy land well up from the water, nothing lying near");
			await game.call(`[g.testAshore(${spot.x}, ${spot.z}), g.testTip(${spot.head}, 0.45), g.testRun(0.3)]`);
			equal((await game.call(`g.testSown()`)).seeds.grass ?? 0, 0, "no grass tuft to start with");
			let pulls = 0;
			while (pulls < 6 && !((await game.call(`g.testSown()`)).seeds.grass > 0)) {
				await game.page.press("f");
				await game.call(`g.testRun(0.2)`);
				pulls++;
			}
			equal((await game.call(`g.testSown()`)).seeds.grass, 1, `F at the wild grass pulls a tuft (in ${pulls} pulls)`);
			atLeast(pulls, 2, "not every pull");
			await openNatural(game);
			await game.click(`[data-picker] [data-item="seed:grass"]`);
			await game.waitHidden("[data-picker]");
			const [w, h] = await game.dom(`[innerWidth, innerHeight]`);
			const near = await pointAt(game, w / 2, h, 0.06, 0.13);
			truthy(near, "a point of the ground within reach");
			await tapAt(game, near.px, near.py);
			await game.call(`g.testRun(0.3)`);
			const sown = await game.call(`g.testSown()`);
			equal(
				sown.plants.map((p) => p.kind),
				["grass"],
				"the tuft is planted",
			);
			equal(sown.seeds.grass ?? 0, 0, "and spent");
			const next = await pointAt(game, w * 0.4, h, 0.06, 0.13);
			await tapAt(game, next.px, next.py);
			await game.waitText("[data-news]", /no grass tuft to plant/i, { timeout: 4000 });
			equal((await game.call(`g.testSown()`)).plants.length, 1, "with none left, nothing more goes in");
		},
	},
];

/** The drift between the world's frame and the town's, and flat land well up from the water, out from the town's decks (grassy and with nothing lying near, if `wild`), with a heading to face. */
async function flatSpot(game, wild = false) {
	truthy(await game.call(`g.testAshore()`), "there is land");
	const first = await game.call(`g.testShoreFeet()`);
	await game.call(`g.testAshore(${first.x}, ${first.z})`);
	const moved = await game.call(`g.testShoreFeet()`);
	const drift = { x: first.x - moved.x, z: first.z - moved.z };
	const spot = await game.call(`(() => {
		const at = (x, z) => g.testAshore(x, z);
		for (let r = 1; r < 5; r += 0.05) for (let k = 0; k < 24; k++) {
			const a = (k / 24) * Math.PI * 2;
			const [x, z] = [${first.x} + ${drift.x} + Math.cos(a) * r, ${first.z} + ${drift.z} + Math.sin(a) * r];
			const here = at(x, z);
			if (here === null || here < 0.16) continue;
			if (${wild} && (![1, 2, 3].includes(g.testCover(x, z)) || g.testWithin?.())) continue;
			const ring = [];
			for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) ring.push(at(x + i * 0.05, z + j * 0.05));
			if (ring.every((y) => y !== null && y > 0.16 && Math.abs(y - here) < 0.04)) return { x, z, head: a };
		}
		return null;
	})()`);
	return { spot, drift };
}

/** The picker opened at its Natural tab. */
async function openNatural(game) {
	await game.click(`[data-hotbar] [data-picker-open]`);
	await game.waitVisible("[data-picker]");
	await game.click(`[data-picker] [data-tab="natural"]`);
}

/** A point of the view down a column from `x` (down the screen, or up it with `step` -1) whose look meets the ground `lo` to `hi` from the colonist; with where. */
async function pointAt(game, x, h, lo, hi, step = 1) {
	return game.call(`(() => {
		for (let k = 0; k < 60; k++) {
			const py = ${step > 0 ? `${h} * (0.55 + k * 0.0065)` : `${h} * (0.55 - k * 0.0065)`};
			const aim = g.testSowAim(${x}, py);
			if (aim && aim.far >= ${lo} && aim.far <= ${hi}) return { px: ${x}, py, aim };
		}
		return null;
	})()`);
}

/** A click at a point of the view, with the mouse let go first so the click lands where it is, not at the middle of the view. */
async function tapAt(game, x, y) {
	await game.dom(`document.exitPointerLock?.()`);
	await sleep(50);
	await game.tap(x, y);
}
