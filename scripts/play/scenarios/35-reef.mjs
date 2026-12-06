/**
 * Life on the bottom and round what is built under the water (reef.ts): the reef of warm water and the kelp and
 * boulders of cold water teem with fish and animals near a swimmer, and are entered in the field guide when swum
 * close to; a glass dome and the rooms beside it draw fish, grow over with time, and are looked out of.
 */
import { equal, includes, more } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

const total = (counts) => Object.values(counts).reduce((sum, n) => sum + n, 0);

/** Puts the colonist down near the bottom at the richest spot of a few round the town, looking along it; the counts there. */
const toTheBottom = async (game) => {
	let best = null;
	for (const [dx, dz] of [
		[6, 0],
		[0, 7],
		[-7, 0],
		[0, -6],
		[9, 9],
		[-9, -9],
		[10, -8],
		[-8, 10],
	]) {
		await game.call(`g.testSwimAt(${dx}, -30, ${dz})`);
		await game.call(`g.testRun(0.4)`);
		await sleep(250);
		const counts = await game.call(`g.testReef()`);
		const score = total(counts.fish) + 4 * total(counts.critters);
		if (!best || score > best.score) best = { dx, dz, score, counts };
	}
	await game.call(`g.testSwimAt(${best.dx}, -30, ${best.dz})`);
	await game.call(`[g.testRun(0.5), g.testTip(0.6, 0.22)]`);
	await sleep(600);
	return best.counts;
};

/** Puts the view (not anybody's eyes) just over the bottom at the richest of a few spots round the town, looking along it. */
const lookAlongTheBottom = async (game) => {
	const drift = await game.call(`g.testAfloat().adrift`);
	let best = null;
	for (const [dx, dz] of [
		[6, 0],
		[0, 7],
		[-7, 0],
		[0, -6],
		[9, 9],
		[-9, -9],
		[10, -8],
		[-8, 10],
	]) {
		const [x, z] = [dx + drift.x, dz + drift.z];
		const floor = await game.call(`g.testFloor(${x}, ${z})`);
		await game.call(`[g.testEye(${x}, ${floor + 0.32}, ${z}, ${x + 1.5}, ${floor + 0.1}, ${z + 0.6}), g.testRun(0.3)]`);
		await sleep(250);
		const counts = await game.call(`g.testReef()`);
		const score = total(counts.fish) + 4 * total(counts.critters);
		if (!best || score > best.score) best = { x, z, floor, score, counts };
	}
	await game.call(`[g.testEye(${best.x}, ${best.floor + 0.32}, ${best.z}, ${best.x + 1.5}, ${best.floor + 0.1}, ${best.z + 0.6}), g.testRun(0.5)]`);
	await sleep(600);
	return best.counts;
};

export default [
	{
		name: "warm",
		about: "In the tropics the bottom near a swimmer has coral reef fish swimming round the coral and animals on the sand and rock; swum among, they go into the field guide",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.choose("maps", "Tropics");
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`[g.testOpening(true), g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const counts = await toTheBottom(game);
			more(counts.fish.chromis + counts.fish.tang + counts.fish.wrasse + counts.fish.sergeant, 20, "reef fish round the coral");
			more(total(counts.critters), 2, "animals on the bottom");
			await game.page.screenshot("test-results/shots/reef-warm.png");
			ctx.note(`fish ${total(counts.fish)}, animals ${total(counts.critters)}`);
			// One animal is entered a look, a second apart, and only what the eye is on: looked about for a while, with frames drawn between.
			for (let n = 0; n < 8; n++) {
				await game.call(`g.testTip(${(n * Math.PI) / 4}, ${n % 2 ? 0.5 : 0.15})`);
				await game.call(`g.testRun(1)`);
				await sleep(150);
			}
			const entered = (await game.call(`g.testGuide()`)).entered;
			ctx.note(`entered ${entered.join(", ")}`);
			more(entered.filter((id) => ["tang", "parrotfish", "wrasse", "chromis", "sergeant", "clownfish", "butterflyfish", "snapper", "grouper"].includes(id)).length, 0, "a reef fish entered in the guide");
		},
	},
	{
		name: "cold",
		about: "In the Arctic (a Mayor's view, put down near the bottom) there are kelp and boulders with saithe, cod and wrasse among them, crabs and other animals on the bottom, and no coral fish",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Mayor", mode: "Creative", map: "Arctic" });
			await game.answer().catch(() => null);
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const counts = await lookAlongTheBottom(game);
			more(counts.fish.pollock + counts.fish.cod + counts.fish.cuckoo + counts.fish.ballan + counts.fish.lump, 8, "cold-water fish");
			equal(counts.fish.tang + counts.fish.chromis, 0, "no coral fish in cold water");
			more(total(counts.critters), 0, "animals on the bottom");
			await game.page.screenshot("test-results/shots/reef-cold.png");
			ctx.note(`fish ${total(counts.fish)}, animals ${total(counts.critters)}`);
			await game.call(`g.testEye()`);
		},
	},
	{
		name: "dome",
		about: "Fish gather round a glass dome and the rooms beside it and graze its frames; with the days it grows over (shells, then coral in warm water) on its steel and not its glass, and they are seen from inside",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.choose("maps", "Tropics");
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`[g.testOpening(true), g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const deck = await game.call(`g.testLower()`);
			more(deck, -1, "rooms under a deck");
			const dome = await game.call(`g.testDome(${deck}, undefined, "garden")`);
			more(dome, -1, "a dome beside them");
			await game.call(`g.testInSea(${dome}, 1, -0.3, 0.1)`);
			const fresh = await until(
				async () => {
					const counts = await game.call(`g.testReef()`);
					return counts.built.snapper + counts.built.chromis > 0 ? counts : null;
				},
				{ timeout: 10000, what: "fish to gather round the dome" },
			);
			more(fresh.built.snapper + fresh.built.chromis, 10, "fish round the dome the day it is built");
			await game.call(`g.testAge(6)`);
			// The seabed fills the water again on its next drawn frame.
			const after = await until(
				async () => {
					const counts = await game.call(`g.testReef()`);
					return counts.growth.barnacles + counts.growth.mussels > 0 ? counts : null;
				},
				{ timeout: 10000, what: "what grows on the dome to show" },
			);
			more(after.growth.barnacles + after.growth.mussels, 20, "shells on the steel");
			more(after.growth.coral + after.growth.anemone, 5, "coral and anemones in warm water");
			more(after.built.tang + after.built.parrot + after.built.sergeant, 0, "grazers at the frames");
			includes((await game.call(`g.testGuide()`)).entered, "coral", "the coral entered in the guide");
			ctx.note(`growth ${JSON.stringify(after.growth)}`);
			// From inside, looking out through the glass.
			const [one] = await game.g(`d.domes`);
			const room = await game.g(`d.sea[0]`);
			await game.call(`g.testTip(${Math.atan2(room.z - one.z, room.x - one.x) + Math.PI * 0.75}, -0.1)`);
			await sleep(500);
			await game.page.screenshot("test-results/shots/reef-dome-inside.png");
			// And from outside in the water.
			const drift = await game.call(`g.testAfloat().adrift`);
			await game.call(`[g.testEye(${one.x + drift.x + 1.5}, -0.75, ${one.z + drift.z + 1.1}, ${one.x + drift.x}, -0.6, ${one.z + drift.z}), g.testRun(0.2)]`);
			await sleep(500);
			await game.page.screenshot("test-results/shots/reef-dome-outside.png");
			await game.call(`g.testEye()`);
		},
	},
];
