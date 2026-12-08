/**
 * Storms: everything on and under the sea drawn against the sea itself, as the GPU draws both, over several seconds
 * of a storm's sea in a warm climate and an Arctic one. What floats stays on the water (some of it in, some of it
 * out); what is under stays under the deepest trough; a boat lying still and a swimmer ride the waves.
 */
import { writeFileSync } from "node:fs";
import { atMost, less, more, truthy } from "../lib/expect.mjs";
import { row, sleep } from "../lib/game.mjs";
import { probe } from "../lib/waterline.mjs";

/** What floats: some of it in the water and some out, at every moment. Matched against each mesh's name. */
const FLOATS = [/^trash:/, /^harvest:.*:float$/, /^village:afloat$/, /^survey$/, /^outpost/, /^boat:(tug|dinghy|skiff|speedboat|jetski)$/, /^floe$/];
/** What is under the water: all of it under the surface, however deep the trough over it. */
const UNDER = [/^room:glass$/, /^dome:(glass|in|out)$/, /^seabed:mote$/, /^bubble$/, /^block:(mussel|kelp):/];
/** The hulls under the decks: never lifted clear of the water. */
const HULLS = [/^dress:under$/];
/** A float's top may lie this far under the surface, or its bottom this far over it: what the eye cannot tell from on it. */
const SLACK = 0.03;

/** The sea and what is near it, `samples` times, `between` seconds of the game's clock apart. */
const gather = async (game, label, samples = 12, between = 0.45) => {
	const seen = [];
	let calm = 0;
	for (let k = 0; k < samples; k++) {
		await game.call(`g.testRun(${between})`);
		// A frame drawn, so the matrices and the sea's clock are this step's.
		await sleep(90);
		const got = await probe(game);
		calm = Math.max(calm, got.calm);
		seen.push(...got.rows.map((row) => ({ ...row, k })));
	}
	writeFileSync(`test-results/waterline-${label}.json`, JSON.stringify({ calm, rows: seen }));
	return { calm, rows: seen };
};

/** Each kind's worst moments: how far its top went under and its bottom came out, and its highest top and lowest bottom. */
const worst = (rows, kinds) => {
	const by = new Map();
	for (const row of rows) {
		if (!kinds.some((re) => re.test(row.name))) continue;
		const w = by.get(row.name) ?? { name: row.name, n: 0, top: Infinity, out: -Infinity, over: -Infinity, under: Infinity };
		w.n++;
		w.top = Math.min(w.top, row.top);
		w.out = Math.max(w.out, row.bottom);
		w.over = Math.max(w.over, row.top);
		w.under = Math.min(w.under, row.bottom);
		by.set(row.name, w);
	}
	return [...by.values()];
};

/** Checks the floats, the things under and the hulls in what was gathered, and says the worst of each. */
const judge = (ctx, label, { calm, rows }) => {
	ctx.note(`${label}: swell ×${calm.toFixed(2)}, ${rows.length} looks`);
	const floats = worst(rows, FLOATS);
	truthy(floats.length > 2, `${label}: floating things seen (${floats.map((w) => w.name)})`);
	for (const w of floats) {
		ctx.note(`  ${w.name.padEnd(22)} afloat ×${w.n}: top at least ${w.top.toFixed(2)}, bottom at most ${w.out.toFixed(2)} from the sea`);
		more(w.top, -SLACK, `${label}: ${w.name} never sunk under the surface`);
		less(w.out, SLACK, `${label}: ${w.name} never lifted out of the water`);
	}
	for (const w of worst(rows, UNDER)) {
		ctx.note(`  ${w.name.padEnd(22)} under ×${w.n}: top at most ${w.over.toFixed(2)} from the sea`);
		less(w.over, SLACK, `${label}: ${w.name} stays under the surface`);
	}
	for (const w of worst(rows, HULLS)) {
		ctx.note(`  ${w.name.padEnd(22)} hull ×${w.n}: bottom at most ${w.out.toFixed(2)} from the sea`);
		less(w.out, SLACK, `${label}: ${w.name} never lifted clear of the water`);
	}
	// The kit at the waterline, for the record: built rigid on its grid, it goes with the swell but not every ripple of it.
	for (const w of worst(rows, [/^block:(float|wave):.*:paint$/])) ctx.note(`  ${w.name.padEnd(22)} kit ×${w.n}: top ${w.top.toFixed(2)} to ${w.over.toFixed(2)}, bottom ${w.under.toFixed(2)} to ${w.out.toFixed(2)} from the sea`);
};

/** A view from `from` (in the town's frame, its height over the still sea) toward `to`, a picture, and the view given back. */
const shot = async (game, file, from, to) => {
	const a = await game.call(`g.testAfloat().adrift`);
	await game.call(`[g.testEye(${from.x + a.x}, ${from.y}, ${from.z + a.z}, ${to.x + a.x}, ${to.y}, ${to.z + a.z}), g.testRun(0.05)]`);
	await sleep(350);
	await game.page.screenshot(`test-results/shots/${file}.png`);
	await game.call(`g.testEye()`);
};

/** Puts away any card that is up. */
const clearCards = async (game) => {
	for (let n = 0; n < 6 && (await game.card()); n++) await game.answer().catch(() => {});
};

/** The most a boat lying still is lifted off the water over a few seconds. */
const restingLift = async (game) => {
	let lift = 0;
	for (let k = 0; k < 40; k++) lift = Math.max(lift, (await game.call(`[g.testRun(0.15), g.testAir().lift][1]`)) ?? 0);
	return lift;
};

export default [
	{
		name: "waterline-tropics",
		about:
			"A colonist out in the heart of a Tropics storm, and again with the waves three times as big: rubbish, driftwood, the villages' canoes and buoys, the survey buoys and the boat lying still all stay on the water; a swimmer's eye stays just over it; a sub under stays under every trough, and its bubbles burst at the surface",
		timeout: 240000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe" });
			// Kit off the quay: a deck on pontoons, a wave float at the waterline beside it, mussel and kelp lines under the water.
			await game.call(`[g.setWeather("Clear"), g.testStand(0, 0), g.testRun(0.3)]`);
			const at = (await game.call(`g.testBlocks()`)).at;
			const put = (x, y, z, id) => game.call(`g.testBlock(${at[0] + x}, ${y}, ${at[2] + z}, "${id}")`);
			for (let n = 0; n < 4; n++)
				for (const [y, id] of [
					[-2, "float"],
					[-1, "float"],
					[0, "floor"],
				])
					await put(14 + n, y, 0, id);
			await put(13, -2, 0, "wave");
			for (let n = 0; n < 4; n++) {
				await put(14 + n, -3, 2, "mussel");
				await put(14 + n, -3, 4, "kelp");
			}
			await game.call(`[g.testNight(0.3), g.testGo("wreck"), g.testStorm(1), g.testRun(10)]`);
			await clearCards(game);
			judge(ctx, "Tropics storm", await gather(game, "tropics"));
			// A boat lying still on it is never thrown off a crest.
			const lift = await restingLift(game);
			ctx.note(`the tug lying still: lifted off the water at most ${lift.toFixed(3)}`);
			atMost(lift, 0.05, "the tug lying still in a storm stays on the water");
			const boat = await game.g(`d.boat`);
			await shot(game, "storm-tropics-boat", { x: boat.x + 3.2, y: 1.4, z: boat.z + 2.2 }, { x: boat.x, y: 0, z: boat.z });
			await shot(game, "storm-tropics-under", { x: boat.x + 2.6, y: -2.6, z: boat.z + 1.6 }, { x: boat.x, y: -0.4, z: boat.z });

			// Three times the waves: the roughest sea a storm in the Tropics can be given.
			await game.call(`[g.setWaves(3), g.testRun(8)]`);
			judge(ctx, "Tropics storm, waves ×3", await gather(game, "tropics-big"));
			const big = await restingLift(game);
			ctx.note(`the tug lying still in the biggest sea: lifted off the water at most ${big.toFixed(3)}`);
			atMost(big, 0.05, "the tug lying still in the biggest sea stays on the water");
			await shot(game, "storm-tropics-big", { x: boat.x + 4.5, y: 3, z: boat.z + 3 }, { x: boat.x, y: 0, z: boat.z });

			// In the water: where the eye is against the surface. Said, not checked: the eye in a storm's trough is put right
			// on its own branch (bugs), and is checked there.
			await game.call(`[g.testSwim(true), g.testRun(1)]`);
			const eyes = [];
			for (let k = 0; k < 30; k++) {
				const at = await game.call(`[g.testRun(0.12), g.debug().swimmer.eye][1]`);
				eyes.push(at.y - (await game.call(`g.testSea(${at.x}, ${at.z})`)));
			}
			ctx.note(`a swimmer's eye over the sea: ${Math.min(...eyes).toFixed(3)} to ${Math.max(...eyes).toFixed(3)}`);
			await game.page.screenshot("test-results/shots/storm-tropics-swimming.png");

			// A sub a metre down: under every trough, and its bubbles burst at the surface.
			await game.call(`[g.testSwim(false), g.testRun(0.5), g.testTech("sub")]`);
			truthy((await game.call(`g.testVessel("sub")`)) === "sub", "out in the sub");
			await game.call(`[g.testDrive(0, 0.5), g.swim(-1), g.testRun(1.2), g.swim(0)]`);
			const depth = await game.g(`d.boat.depth`);
			more(depth, 0.5, "the sub under");
			const { rows } = await gather(game, "tropics-sub", 10, 0.3);
			const [hull] = worst(rows, [/^boat:sub$/]);
			const [bubbles] = worst(rows, [/^bubble$/]);
			ctx.note(`the sub ${depth.toFixed(2)} down: its top at most ${hull?.over.toFixed(2)} from the sea; its bubbles at most ${bubbles?.over.toFixed(2) ?? "(none seen)"}`);
			truthy(hull, "the sub drawn");
			less(hull.over, 0, "the sub under stays under every trough");
			if (bubbles) less(bubbles.over, SLACK, "its bubbles burst at the surface");
			const sub = await game.g(`d.boat`);
			await shot(game, "storm-tropics-sub", { x: sub.x + 2, y: -3.2, z: sub.z + 1.2 }, { x: sub.x, y: -1, z: sub.z });
			await game.call(`[g.testDrive(null), g.testStorm(null)]`);
		},
	},
	{
		name: "waterline-arctic",
		about: "An Arctic town in a storm, at the town and at the storm's heart: the decks and what is on them ride the sea, their hulls stay in it, the rooms' windows and a glass dome stay under it, and the villages' canoes and the survey buoys float",
		timeout: 240000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", map: "Arctic", place: "Open Ocean" });
			// The hex floor's bare deck dressed as a house with rooms hung under it and a dome beside, and decks on pontoons laid with the kit.
			const bare = await game.g(`d.areas.find((a) => a.use === "bare").i`);
			await game.call(`g.testBuildAt(${bare}, "house")`);
			more(await game.call(`g.testLower(${bare}, "lounge")`), -1, "rooms hung under a deck");
			more(await game.call(`g.testDome(${bare})`), -1, "a glass dome beside the base");
			const deckRow = row("floor", 6);
			await game.lay([...deckRow, ...deckRow.map(([x, , z]) => [x, -1, z, "float"]), ...deckRow.map(([x, , z]) => [x, -2, z, "float"])]);
			await clearCards(game);
			// A storm at the town, which is only ever its edge; and the storm's heart.
			await game.call(`[g.testNight(0.3), g.setWeather("Storm"), g.testRun(10)]`);
			judge(ctx, "Arctic storm", await gather(game, "arctic"));
			const deck = (await game.call(`g.testAfloat()`)).decks[0];
			await shot(game, "storm-arctic-town", { x: deck.x + 7, y: 5, z: deck.z + 5 }, { x: deck.x, y: 0, z: deck.z });
			await shot(game, "storm-arctic-under", { x: deck.x + 3, y: -3.5, z: deck.z + 2 }, { x: deck.x, y: -1, z: deck.z });
			await game.call(`[g.testStorm(1), g.testRun(10)]`);
			judge(ctx, "Arctic storm's heart", await gather(game, "arctic-heart"));
			await shot(game, "storm-arctic-heart", { x: deck.x + 8, y: 7, z: deck.z + 6 }, { x: deck.x, y: 0, z: deck.z });
			await shot(game, "storm-arctic-heart-under", { x: deck.x + 3, y: -7, z: deck.z + 2 }, { x: deck.x, y: -2, z: deck.z });
			await game.call(`g.testStorm(null)`);
		},
	},
];
