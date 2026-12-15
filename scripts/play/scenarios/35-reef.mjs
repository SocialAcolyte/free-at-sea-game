/**
 * Life on the bottom and round what is built under the water (reef.ts, and the living bottom's schools, ecology.ts):
 * the reef of warm water and the kelp and boulders of cold water teem with fish and animals near a swimmer, and are
 * entered in the field guide when swum close to. The open bottom's fish are the living bottom's schools.
 */
import { equal, more } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const total = (counts) => Object.values(counts).reduce((sum, n) => sum + n, 0);
/** The reef's counts round the eye, with the living bottom's fish drawn there as its fish. */
const countsHere = async (game) => ({ ...(await game.call(`g.testReef()`)), fish: (await game.call(`g.testEcology()`)).drawn });

/** Puts the player down near the bottom at the richest spot of a few round the town, looking along it; the counts there. */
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
		const counts = await countsHere(game);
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
		const counts = await countsHere(game);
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
			await game.begin({ mode: "Creative", name: "Mara Voe", map: "Tropics" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const counts = await toTheBottom(game);
			more(counts.fish.damsel + counts.fish.anthias, 20, "reef fish round the coral");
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
			more(entered.filter((id) => ["tang", "parrotfish", "wrasse", "chromis", "anthias", "silverside", "sergeant", "clownfish", "butterflyfish", "snapper", "grouper"].includes(id)).length, 0, "a reef fish entered in the guide");
		},
	},
	{
		name: "cold",
		about: "In the Arctic (the view, put down near the bottom) there are kelp and boulders with saithe and silversides among them, crabs and other animals on the bottom, and no coral fish",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", map: "Arctic", place: "Open Ocean" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const counts = await lookAlongTheBottom(game);
			more(counts.fish.perch + counts.fish.silverside, 8, "cold-water fish");
			equal(counts.fish.damsel + counts.fish.anthias, 0, "no coral fish in cold water");
			more(total(counts.critters), 0, "animals on the bottom");
			await game.page.screenshot("test-results/shots/reef-cold.png");
			ctx.note(`fish ${total(counts.fish)}, animals ${total(counts.critters)}`);
			await game.call(`g.testEye()`);
		},
	},
];
