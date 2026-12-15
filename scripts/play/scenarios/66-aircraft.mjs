/**
 * The craft that leave the water and the ones that slide over it: a Be-12 flies and comes down; the Lun is held to
 * her cushion over the sea; a blimp goes up and hangs with no way on; the SR.N6 drifts through a turn on her skirt;
 * a load of crates is flown from home to a village and paid for; and a soaking in a game with friends shoves a boat
 * and drowns her engine. Started at the wreck, clear of the raft, on a clear midday sea.
 */
import { mkdirSync } from "node:fs";
import { atLeast, close, equal, less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

/** Where the pictures go: a folder to look through afterwards. */
const SHOTS = process.env.AIR_SHOTS ?? "test-results/shots";
const shot = async (game, name, wait = 350) => {
	mkdirSync(SHOTS, { recursive: true });
	await sleep(wait);
	await game.page.screenshot(`${SHOTS}/${name}.png`);
};

const query = { boat: "" };
const colonist = async (ctx) => {
	const game = await ctx.open();
	await game.begin({ mode: "Medium", name: "Mara Voe" });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.2)]`);
	for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
	return game;
};
const air = (game) => game.call(`g.testAir()`);

export default [
	{
		name: "be12",
		about: "The Be-12 takes a run, unsticks with Space, climbs, holds her height flat out, and with the throttle off comes down onto the water",
		query,
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testGo("wreck"), g.testVessel("be12"), g.setAbove(true), g.testDrive(0, 1), g.testRun(1, 1 / 60)]`);
			equal(await game.g(`d.boat.vessel`), "be12", "at the helm of the Be-12");
			equal((await air(game)).alt, 0, "on the water to begin with");
			let up = 0;
			for (let n = 0; n < 80 && !up; n++) up = (await game.call(`[g.swim(1), g.testRun(0.1, 1 / 60), g.testAir()][2]`)).alt;
			more(up, 0, "she unsticks");
			const climbed = await game.call(`[g.swim(1), g.testRun(6, 1 / 60), g.testAir()][2]`);
			more(climbed.alt, 4, "climbing out");
			await shot(game, "be12-climb");
			await game.call(`[g.setAbove(false), g.testLook(0), g.testRun(0.3, 1 / 60)]`);
			await shot(game, "be12-cockpit");
			await game.call(`g.setAbove(true)`);
			less(climbed.alt, 667.5, "no higher than her ceiling");
			await game.call(`[g.swim(0), g.testDrive(0, 0), g.testRun(150, 1 / 60)]`);
			equal((await air(game)).alt, 0, "down on the water again with the throttle off");
		},
	},
	{
		name: "high",
		about: "The Be-12 climbs hundreds of metres, far above the sea, where her hull no longer rides the swell, and the sky and the haze change with height",
		query,
		timeout: 240000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.setWeather("Windy"), g.testGo("wreck"), g.testVessel("be12"), g.setAbove(true), g.testDrive(0, 1), g.testRun(1, 1 / 60)]`);
			let up = 0;
			for (let n = 0; n < 80 && !up; n++) up = (await game.call(`[g.swim(1), g.testRun(0.1, 1 / 60), g.testAir()][2]`)).alt;
			more(up, 0, "she unsticks");
			for (let n = 0; n < 15; n++) await game.call(`[g.swim(1), g.testRun(2, 1 / 60)]`);
			const high = await game.call(`[g.swim(0), g.testRun(4, 1 / 60), g.testAir()][2]`);
			more(high.alt, 150, "far up: more than 1,800 m");
			less(high.ridden, 0.01, "riding none of the swell up there");
			await shot(game, "high-above");
			await game.call(`[g.setAbove(false), g.testLook(0.5), g.testRun(0.3, 1 / 60)]`);
			await shot(game, "high-cockpit");
			ctx.note(`${Math.round(high.alt * 12)} m up, ${(high.speed * 12 * 3.6).toFixed(0)} km/h`);
		},
	},
	{
		name: "stunts",
		about: "A double tap of Space loops the seaplane right round and a double tap of D rolls her, and she comes out of each flying on",
		query,
		timeout: 240000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testGo("wreck"), g.testVessel("plane"), g.setAbove(true), g.testDrive(0, 1), g.testRun(1, 1 / 60)]`);
			let up = 0;
			for (let n = 0; n < 80 && !up; n++) up = (await game.call(`[g.swim(1), g.testRun(0.1, 1 / 60), g.testAir()][2]`)).alt;
			more(up, 0, "she unsticks");
			await game.call(`[g.swim(1), g.testRun(8, 1 / 60), g.swim(0), g.testRun(3, 1 / 60)]`);
			const before = await air(game);
			more(before.alt, 20, "high enough to loop");
			// Two taps of Space a moment apart.
			const looped = await game.call(`[g.swim(1), g.testRun(0.05, 1 / 60), g.swim(0), g.testRun(0.1, 1 / 60), g.swim(1), g.testRun(0.05, 1 / 60), g.swim(0), g.testAir()][7]`);
			equal(looped.stunt, "loop", "a double tap of Space starts a loop");
			let inverted = false;
			for (let n = 0; n < 40; n++) {
				const a = await game.call(`[g.testRun(0.1, 1 / 60), g.testAir()][1]`);
				if (Math.abs(a.bank) > 2.5) inverted = true;
			}
			truthy(inverted, "over the top she is on her back");
			const out = await air(game);
			more(out.alt, 0, "and comes out of it flying");
			less(Math.abs(out.bank), 0.3, "wings level again");
			await shot(game, "stunt-loop");
			await game.call(`[g.testDrive(1, 1), g.testRun(0.05, 1 / 60), g.testDrive(0, 1), g.testRun(0.1, 1 / 60), g.testDrive(1, 1), g.testRun(0.05, 1 / 60), g.testDrive(0, 1)]`);
			equal((await air(game)).stunt, "roll", "a double tap of D starts a roll");
			await game.call(`g.testRun(3, 1 / 60)`);
			const rolled = await air(game);
			more(rolled.alt, 0, "and comes out of the roll flying");
			less(Math.abs(rolled.bank), 0.3, "wings level");
		},
	},
	{
		name: "lun",
		about: "The Lun flies only in ground effect: Space lifts her onto her cushion, and however long it is held she stays within half a unit of the sea",
		query,
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testGo("wreck"), g.testVessel("lun"), g.setAbove(true), g.testDrive(0, 1), g.testRun(1, 1 / 60)]`);
			let lifted = null;
			for (let n = 0; n < 120 && !lifted; n++) {
				const a = await game.call(`[g.swim(1), g.testRun(0.1, 1 / 60), g.testAir()][2]`);
				if (a.alt > 0) lifted = a;
			}
			truthy(lifted, "she lifts onto the cushion");
			const held = await game.call(`[g.swim(1), g.testRun(8, 1 / 60), g.testAir()][2]`);
			more(held.lift, 0.05, "clear of the water");
			less(held.lift, 0.6, "and held to the cushion, under half a unit up");
			await shot(game, "lun-cushion");
			ctx.note(`on the cushion at ${(held.lift * 12).toFixed(1)} m, ${(held.speed * 12 * 3.6).toFixed(0)} km/h`);
		},
	},
	{
		name: "blimp",
		about: "The blimp ups ship with Space at no speed at all, hangs where she is put, and C brings her down onto the water",
		query,
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testGo("wreck"), g.testVessel("blimp"), g.setAbove(true), g.testDrive(0, 0), g.testRun(0.5, 1 / 60)]`);
			const up = await game.call(`[g.swim(1), g.testRun(4, 1 / 60), g.testAir()][2]`);
			more(up.lift, 2, "up with no way on");
			close(up.speed, 0, 0.3, "still hardly moving");
			await shot(game, "blimp-up");
			const hang = await game.call(`[g.swim(0), g.testRun(3, 1 / 60), g.testAir()][2]`);
			close(hang.lift, up.lift, 0.6, "hanging at her height with nothing held");
			const down = await game.call(`[g.swim(-1), g.testRun(25, 1 / 60), g.testAir()][2]`);
			less(down.lift, 0.15, "settled on the water");
		},
	},
	{
		name: "srn6",
		about: "The SR.N6 rides her skirt: hard over at speed she turns her bow well before her track follows it, where a boat's track goes with her bow",
		query,
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testGo("wreck"), g.testVessel("srn6"), g.setAbove(true), g.testDrive(0, 1), g.testRun(6, 1 / 60)]`);
			more(Math.abs((await air(game)).speed), 4, "under way on the cushion");
			const turning = await game.call(`[g.testDrive(1, 1), g.testRun(0.6, 1 / 60), g.testFreight()][2]`);
			const off = Math.abs(Math.atan2(Math.sin(turning.heading - turning.course), Math.cos(turning.heading - turning.course)));
			more(off, 0.1, "her bow comes round ahead of her track");
			await shot(game, "srn6-turn");
			ctx.note(`bow ${(off * 57.3).toFixed(0)}° off her track in the turn`);
		},
	},
	{
		name: "cargo",
		about: "At home a Be-12 takes on three crates for a village and is told the Renown they bring; flown there and set down, T hands them over for it",
		query,
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testVessel("be12"), g.testGo("home"), g.setAbove(true), g.testDrive(0, 0), g.testRun(0.5, 1 / 60)]`);
			const offered = (await game.call(`g.testFreight()`)).offer;
			truthy(offered, "a load on offer at home");
			equal(offered.crates, 3, "as many crates as she carries");
			await game.call(`[g.act("stow"), g.testRun(0.2, 1 / 60)]`);
			const aboard = (await game.call(`g.testFreight()`)).aboard;
			await shot(game, "cargo-aboard");
			equal(aboard?.to, offered.to, "the crates aboard for that village");
			const before = await game.g(`d.renown.total`);
			// Set down beside the village, and stopped.
			await game.call(`[g.testSail(${aboard.x + 2}, ${aboard.z + 2}), g.testRun(0.5, 1 / 60)]`);
			truthy((await game.call(`g.testFreight()`)).there, "there, and low enough to hand them over");
			await game.call(`[g.act("stow"), g.testRun(0.2, 1 / 60)]`);
			equal((await game.call(`g.testFreight()`)).aboard, null, "the crates handed over");
			const earned = Math.max(1, Math.round(aboard.pay / 10));
			// At least what the load brings: a first landing there may bring Renown of its own.
			atLeast((await game.g(`d.renown.total`)) - before, earned, "and paid for in Renown");
			ctx.note(`${aboard.crates} crates to ${aboard.name} for Renown ${earned}`);
		},
	},
	{
		name: "soaked",
		about: "Soaked by a friend's water cannon a boat is shoved off her line and her engine drowned a moment; a jet ski soaked twice goes over",
		query,
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testGo("wreck"), g.testVessel("tug"), g.setAbove(true), g.testDrive(0, 0), g.testRun(0.5, 1 / 60)]`);
			const from = await game.g(`({ x: d.boat.x, z: d.boat.z })`);
			const hit = await game.call(`[g.soaked("jet", "Ann", { dx: 1.4, dz: 0 }), g.testFreight()][1]`);
			more(hit.stalled, 1, "her engine drowned");
			await game.call(`g.testRun(1.5, 1 / 60)`);
			const to = await game.g(`({ x: d.boat.x, z: d.boat.z })`);
			more(Math.hypot(to.x - from.x, to.z - from.z), 0.5, "shoved off her line");
			await game.call(`[g.testVessel("jetski"), g.testRun(0.5, 1 / 60), g.soaked("jet", "Ann", { dx: 1.4, dz: 0 }), g.soaked("jet", "Ann", { dx: 1.4, dz: 0 })]`);
			truthy((await game.call(`g.testFreight()`)).upset, "the jet ski goes over");
		},
	},
];
