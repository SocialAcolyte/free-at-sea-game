/**
 * What the boats run on: a new colonist's solar skiff, her battery under way, in the sun and in the dark; a tug run
 * dry, a jerrycan and a tow home; the quay's fuel point and its still; the seaplane's speed and her thirst.
 * These start as a new game does, in the skiff (`boat: ""`), not in the tug the older scenarios are given.
 */
import { mkdirSync } from "node:fs";
import { atMost, close, equal, falsy, less, matches, more, truthy } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

/** Where the pictures go: a folder to look through afterwards, if one is asked for. */
const SHOTS = process.env.FUEL_SHOTS ?? "test-results/shots";
const shot = async (game, name, wait = 350) => {
	mkdirSync(SHOTS, { recursive: true });
	await sleep(wait);
	await game.page.screenshot(`${SHOTS}/${name}.png`);
};
const query = { boat: "" };
/** A new Colonist, the opening told, on a clear midday sea. */
const colonist = async (ctx, mode = "Medium") => {
	const game = await ctx.open();
	await game.begin({ mode, name: "Mara Voe" });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.2)]`);
	for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
	return game;
};
const NOON = 0.3;
const NIGHT = 0.82;
const FUEL = `d.boat.fuel`;
const helm = (game) => game.dom(`document.querySelector("[data-helm]")?.innerText ?? ""`);
const prompt = (game) => game.dom(`document.querySelector("[data-prompt]")?.innerText ?? document.querySelector(".prompt")?.innerText ?? ""`);
/**
 * Waits for the helm's readout, or the line of keys, to say something. Both are redrawn as the game runs, and the game
 * runs on between one question put to it and the next: by the wall's clock, which a busy machine slows.
 */
const helmSays = (game, pattern, what) => until(async () => pattern.test(await helm(game)), { timeout: 15000, what: `the helm to read ${pattern}: ${what}` });
const promptSays = (game, pattern, what) => until(async () => pattern.test(await prompt(game)), { timeout: 15000, what: `the keys to offer ${pattern}: ${what}` });
/** What is in the boat out and the game's clock, read in the same moment: a burn is reckoned over the game's seconds, not the wall's. */
const tankNow = (game) => game.call(`(() => { const d = g.debug(); return { ...d.boat.fuel, at: d.time, speed: d.boat.speed }; })()`);
/** Steps the game's clock a second at a time until `test` holds of the tank, for up to `most` seconds of it; the seconds it took. */
const runUntil = async (game, test, most, what) => {
	for (let t = 0; t <= most; t++) {
		if (test(await tankNow(game))) return t;
		await game.call(`g.testRun(1)`);
	}
	throw new Error(`${what}: not within ${most} s of the game's clock (${JSON.stringify(await tankNow(game))})`);
};
/** The cube law's share of full power at the cruise, for an engine that ticks over at a twentieth (fuel.ts). */
const CRUISE_BURN = 0.05 + 0.95 * 0.7 ** 3;
/** Puts the view off the boat's beam (`side` units out, `up` units up, `ahead` along her), looking at her middle. */
const alongside = async (game, side, up, ahead = 0, lookUp = 0.3) => {
	// The eye is set in the world and the boat lies in the town's frame, which drifts (fast, in a hurried test): the
	// eye is told to go with her.
	const set = `(() => { const b = g.debug().boat, a = g.debug().drift; const [fx, fz] = [Math.cos(b.heading), Math.sin(b.heading)]; const [x, z] = [b.x + a.x, b.z + a.z]; g.testEye(x - fz * ${side} + fx * ${ahead}, ${up}, z + fx * ${side} + fz * ${ahead}, x, ${up * lookUp}, z, true); })()`;
	await game.call(`[${set}, g.testRun(0.05)]`);
	await sleep(300);
	await game.call(set);
};

export default [
	{
		name: "start",
		about: "A new game starts in the solar skiff, not the tug: the skiff is the only boat there is, the tug is in the tree to be learned, and her helm reads the battery as a bar and a range",
		query,
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			const fuel = await game.call(`g.fuel()`);
			equal(fuel.vessel, "skiff", "the boat a new colonist has");
			equal(Object.keys(fuel.ranges), ["skiff"], "the only boat they have");
			equal(fuel.level, 1, "her battery full");
			more(fuel.full.skiff, 6000, "the skiff's range on a charge, for the chart, in metres");
			equal(fuel.full.dinghy, null, "the sailboat's range has no end (JSON has no Infinity)");
			const tree = await game.call(`g.tech().nodes.filter((n) => ["tug", "skiff", "still", "boatNet"].includes(n.id)).map((n) => ({ id: n.id, needs: n.needs, owned: n.owned ?? n.state }))`);
			truthy(
				tree.some((n) => n.id === "tug"),
				"the tug is in the tree, to be learned",
			);
			falsy(
				tree.some((n) => n.id === "skiff"),
				"the skiff is not: she is theirs already",
			);
			equal(tree.find((n) => n.id === "boatNet")?.needs, ["tug"], "the trawl wants the tug");
			// Out in her: the boat out is drawn as a skiff, and the helm's line has the battery on it.
			await game.call(`[g.testGo("wreck"), g.setAbove(false), g.testLook(0), g.testDrive(0, 0), g.testRun(0.5)]`);
			equal(await game.g(`d.boat.vessel`), "skiff", "at the helm of the skiff");
			equal(await game.g(`${FUEL}.drive`), "electric", "she is electric");
			truthy(await game.visible("[data-helm-fuel]"), "the helm's fuel readout");
			matches(await helm(game), /BATTERY/i, "it says what it is");
			matches(await helm(game), /RANGE \d+(\.\d)? KM/i, "and how far it goes");
			const bar = await game.dom(
				`(() => { const bar = document.querySelector("[data-helm-fuel] .bar"); const fill = bar.querySelector("i"); return { all: bar.getBoundingClientRect().width, full: fill.getBoundingClientRect().width, high: bar.getBoundingClientRect().height, radius: getComputedStyle(bar).borderRadius, family: getComputedStyle(document.querySelector("[data-helm-range]")).fontFamily }; })()`,
			);
			close(bar.full, bar.all, 1, "a full bar for a full battery");
			less(bar.high, 4, "a plain thin bar, not a box");
			falsy(/mono/i.test(bar.family), "the range is in the page's own face, not a monospace one");
			await shot(game, "skiff-helm");
			// Y offers nothing: there is no other boat to change to.
			falsy(/CHANGE TO/i.test(await prompt(game)), "no other boat to change to");
			// The pictures: alongside, and from above.
			await game.call(`[g.setAbove(true), g.testRun(0.6)]`);
			await alongside(game, 0.95, 0.28, 0, 0.45);
			await shot(game, "skiff-alongside", 60);
			await alongside(game, -0.62, 0.4, -0.62, 0.3);
			await shot(game, "skiff-quarter", 60);
			await alongside(game, 0.25, 1.15, -0.05, 0);
			await shot(game, "skiff-above", 60);
			await game.call(`[g.testEye(), g.testDrive(null)]`);
			// Closed and come back to: still the skiff, with what was in her battery.
			await game.call(`[g.testGo("wreck"), g.testFuel({ level: 0.5 }), g.testRun(0.2)]`);
			await game.reload();
			await game.resume();
			await game.call(`g.testRun(0.2)`);
			const kept = await game.call(`g.fuel()`);
			equal(kept.vessel, "skiff", "the skiff still, after a reload");
			close(kept.level, 0.5, 0.05, "with what was in her");
		},
	},
	{
		name: "solar",
		about: "The skiff's battery drains under way, slower in the sun; lying in the sun she charges and at night she does not; flat by day she limps on her panel, flat at night there are the oars; beside the quay she charges fast",
		query,
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testNight(${NOON}), g.testGo("wreck"), g.setAbove(false), g.testLook(0), g.testRun(0.3)]`);
			// Under way at the cruise by day.
			await game.call(`[g.testDrive(0, 0.7), g.testRun(20)]`);
			const day = await game.g(`({ kwh: ${FUEL}.kwh, solar: ${FUEL}.solar, speed: d.boat.speed })`);
			less(day.kwh, 10, "the battery drains under way");
			more(day.kwh, 9, "but only as a kilowatt would drain it");
			more(day.solar, 0.3, "the panel making power at noon");
			close(day.speed, 3.2 * 0.9 * 0.7, 0.15, "the skiff's cruise: a little under the tug's");
			matches(await helm(game), /SOLAR 0\.\d\d KW/i, "the helm says the sun is going in");
			await shot(game, "skiff-solar");
			// At night, the same run takes more.
			await game.call(`[g.testFuel({ level: 1 }), g.testNight(${NIGHT}), g.testRun(20)]`);
			const night = await game.g(`({ kwh: ${FUEL}.kwh, solar: ${FUEL}.solar })`);
			equal(night.solar, 0, "nothing from the panel at night");
			less(night.kwh, day.kwh, "and the battery drains faster for it");
			falsy(/SOLAR/i.test(await helm(game)), "the helm says nothing of the sun in the dark");
			// Lying stopped: she charges in the sun, and not at night; at the panel's own 0.45 kW, reckoned over the game's clock.
			const { hour } = await game.call(`g.fuel()`);
			await game.call(`[g.testDrive(0, 0), g.testFuel({ level: 0.5 }), g.testRun(30)]`);
			equal(Math.round((await game.g(`${FUEL}.kwh`)) * 1000), 5000, "no charge in the dark");
			await game.call(`[g.testNight(${NOON}), g.testRun(0.5)]`);
			const lying = await tankNow(game);
			await game.call(`g.testRun(30)`);
			const charged = await tankNow(game);
			more(charged.kwh, lying.kwh, "charging in the sun");
			close((charged.kwh - lying.kwh) / ((charged.at - lying.at) / hour), 0.45, 0.06, "at the panel's own 0.45 kW");
			// Left lying with nobody aboard, she charges all the same.
			await game.call(`[g.act("jump"), g.testRun(20)]`);
			more(await game.call(`g.testFuel().kwh`), charged.kwh + (0.3 * 20) / hour, "charging with nobody aboard");
			await game.call(`[g.testGo("wreck"), g.testRun(0.3)]`);
			// Flat by day: the panel alone turns the motor, at about half her speed.
			await game.call(`[g.testFuel({ level: 0 }), g.testDrive(0, 1), g.testRun(10)]`);
			const limp = await game.g(`({ speed: d.boat.speed, fuel: ${FUEL} })`);
			truthy(limp.fuel.dead && limp.fuel.limp, "the battery flat, the panel driving her");
			more(limp.speed, 1.2, "she limps on the sun alone");
			less(limp.speed, 3.2 * 0.9 * 0.7, "slower than her cruise");
			matches(await helm(game), /ON THE PANEL ALONE/i, "the helm says so");
			matches(await helm(game), /EMPTY/i, "and that the battery is empty");
			// Flat at night: oars. Slow, but she goes.
			await game.call(`[g.testNight(${NIGHT}), g.testRun(10)]`);
			const rowed = await game.g(`({ speed: d.boat.speed, fuel: ${FUEL} })`);
			truthy(rowed.fuel.rowing, "under oars");
			more(rowed.speed, 0.3, "never stranded: she rows");
			less(rowed.speed, 0.7, "slowly");
			matches(await helm(game), /ROWING/i, "the helm says she is rowed");
			matches(await prompt(game), /OARS/i, "W and S are the oars now");
			// Beside the quay, with the base making power to spare, she charges fast.
			await game.call(`[g.testDrive(0, 0), g.testGo("home"), g.testFuel({ level: 0.2 }), g.testRun(1)]`);
			const lead = await game.g(`${FUEL}.shore`);
			if (lead > 0) {
				await game.call(`g.testRun(10)`);
				more(await game.g(`${FUEL}.kwh`), 3.5, "the shore lead's 18 kW");
				matches(await helm(game), /CHARGING AT THE QUAY/i, "the helm says she is on the lead");
			} else ctx.note("the base makes no power to spare: no shore lead to test");
			await game.call(`g.testDrive(null)`);
		},
	},
	{
		name: "slow",
		about: "With Caps Lock on, W at the helm is slow ahead: the pace the skiff's panel keeps up with, slower than W's cruise",
		query,
		timeout: 90000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testNight(${NOON}), g.testGo("wreck"), g.setAbove(false), g.testLook(0), g.testRun(0.3)]`);
			const { SLOW, CRUISE } = { SLOW: 0.4, CRUISE: 0.7 };
			// The lock is a state the keys carry, not a key held: each key event says whether it is on.
			const send = (type, caps) => game.dom(`window.dispatchEvent(new KeyboardEvent("${type}", { key: "w", code: "KeyW", modifierCapsLock: ${caps} }))`);
			const ahead = async (caps) => {
				await game.call(`[g.testFuel({ level: 1 }), g.testRun(0.1)]`);
				await send("keydown", caps);
				await sleep(250);
				await game.call(`g.testRun(15)`);
				const speed = await game.g(`d.boat.speed`);
				await send("keyup", caps);
				await game.call(`g.testRun(15)`);
				return speed;
			};
			const slow = await ahead(true);
			const cruise = await ahead(false);
			ctx.note(`slow ahead ${slow.toFixed(2)}, cruise ${cruise.toFixed(2)}`);
			more(slow, 0.5, "slow ahead makes way");
			close(slow / cruise, SLOW / CRUISE, 0.08, "at the slow throttle's share of the cruise");
		},
	},
	{
		name: "dry",
		about:
			"A tug runs dry: the engine dies with a sound and words, she loses her way and drifts; a jerrycan poured in starts her; dry again, a whistle has a salvage tug bring her home for a fee. Every burn is reckoned over the game's clock, and every readout waited for, so that a busy machine does not fail it",
		query,
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			equal(await game.call(`[g.testGo("wreck"), g.testVessel("tug"), g.testRun(0.2)][1]`), "tug", "given the tug");
			equal(await game.g(`${FUEL}.level`), 1, "with her tank full");
			await helmSays(game, /FUEL/i, "the helm reads fuel, not battery");
			const { hour } = await game.call(`g.fuel()`);
			// At the cruise she burns what the cube law says: 40 L/h flat out, 15 at the cruise.
			await game.call(`[g.setAbove(false), g.testLook(0), g.testDrive(0, 0.7), g.testRun(0.5)]`);
			const from = await tankNow(game);
			await game.call(`g.testRun(30)`);
			const to = await tankNow(game);
			close((from.oil - to.oil) / ((to.at - from.at) / hour), 40 * CRUISE_BURN, 0.5, "litres an hour at the cruise");
			// Low: a warning, once she is under the mark.
			await game.call(`[g.testFuel({ level: 0.152 }), g.testRun(0.1)]`);
			await runUntil(game, (tank) => tank.level < 0.15, 30, "below the mark");
			equal(await game.dom(`document.querySelector("[data-helm-fuel]").dataset.tone`), "warn", "the readout goes amber");
			// Nearly dry, flat out: the engine dies.
			await game.call(`[g.testFuel({ level: 0.0004 }), g.testDrive(0, 1), g.testRun(3)]`);
			const dead = await tankNow(game);
			truthy(dead.dead, "the engine has stopped");
			equal(dead.oil + dead.bio, 0, "nothing in the tank");
			// A tug has no oars: she loses her way, as fast as the game's clock lets her.
			const lost = await runUntil(game, (tank) => Math.abs(tank.speed) < 0.12, 20, "she loses her way");
			ctx.note(`dry, she lost her way in ${lost + 3} s of the game's clock`);
			truthy((await tankNow(game)).dead, "and the engine is still dead");
			await helmSays(game, /OUT OF FUEL/i, "the helm says so");
			await helmSays(game, /EMPTY/i, "and the readout says empty");
			equal(await game.dom(`document.querySelector("[data-helm-fuel]").dataset.tone`), "bad", "in red");
			await promptSays(game, /WHISTLE FOR A TOW HOME/i, "a tow home is offered");
			await game.call(`[g.setAbove(true), g.testRun(0.5)]`);
			await alongside(game, 2.4, 0.8);
			await shot(game, "tug-dry", 60);
			await game.call(`[g.testEye(), g.setAbove(false), g.testLook(0), g.testRun(0.3)]`);
			await shot(game, "tug-dry-helm");
			// A can of bio-fuel poured in: 20 L, and she goes, burning it as bio-fuel burns, faster than oil by its energy.
			await game.call(`[g.testFuel({ cans: { bio: 1 } }), g.testRun(0.3)]`);
			await promptSays(game, /POUR IN A CAN OF BIO-FUEL/i, "the can is offered");
			const poured = await game.call(`[g.act("feed"), g.testRun(0.2), g.testFuel()][2]`);
			equal(poured.cans.bio, 0, "the can is used");
			falsy(poured.dead, "the engine runs again");
			more(poured.bio, 18, "on what the can held");
			atMost(poured.bio, 20, "20 L");
			const going = await tankNow(game);
			await game.call(`g.testRun(4)`);
			const again = await tankNow(game);
			falsy(again.dead, "still running");
			close((going.bio - again.bio) / ((again.at - going.at) / hour), 40 / 0.72, 2, "bio-fuel by the hour, flat out");
			more(again.speed, 2, "and she has way on");
			// Bio-fuel goes seven tenths as far as oil would.
			const bio = await game.call(`g.testFuel({ level: 0.5, kind: "bio" }).range`);
			const oil = await game.call(`g.testFuel({ level: 0.5, kind: "oil" }).range`);
			close(bio / oil, 0.72, 0.01, "bio-fuel's range against oil's");
			// Dry again, and no can: H whistles for a salvage tug.
			await game.call(`[g.testFuel({ level: 0 }), g.testDrive(0, 0), g.testRun(6)]`);
			await promptSays(game, /WHISTLE FOR A TOW HOME/i, "the tow offered again");
			const before = await game.g(`({ x: d.boat.x, z: d.boat.z, home: g.testPlaces().bench })`);
			const far = Math.hypot(before.x - before.home.x, before.z - before.home.z);
			more(far, 5, "well away from home");
			await game.call(`[g.act("hold"), g.testRun(1.5)]`);
			const towed = await game.g(`({ x: d.boat.x, z: d.boat.z, aboard: d.me.aboard })`);
			less(Math.hypot(towed.x - before.home.x, towed.z - before.home.z), 4.2, "brought in to the raft");
			equal(towed.aboard, 0, "still aboard her");
			await game.call(`g.testDrive(null)`);
		},
	},
	{
		name: "quay",
		about: "Beside the starter raft G runs its pump into the tank, oil before bio-fuel, until she is full or the quay is dry; on the raft G fills a jerrycan at the fuel point and K runs a batch through the still",
		query,
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			// What the tug holds is read off her: a fifth of it in her, half of it in oil at the raft and a sixth in bio-fuel.
			await game.call(`[g.testGo("wreck"), g.testVessel("tug"), g.testGo("home")]`);
			const holds = Math.round((await game.call(`g.testFuel({ level: 0.2 })`)).oil / 0.2);
			const [inHer, quayOil, quayBio] = [holds * 0.2, Math.round(holds * 0.5), Math.round(holds / 6)];
			await game.call(`[g.testFuel({ store: { oil: ${quayOil}, bio: ${quayBio} } }), g.setAbove(false), g.testLook(0), g.testDrive(0, 0), g.testRun(0.5)]`);
			matches(await prompt(game), new RegExp(`FILL UP: THE FUEL TANK HAS ${quayOil} L OF OIL, ${quayBio} L OF BIO-FUEL`, "i"), "the pump is offered, and what the raft's fuel tank has");
			await game.call(`[g.act("feed"), g.testRun(1)]`);
			truthy(await game.g(`${FUEL}.pumping`), "the pump running");
			matches(await helm(game), /FUELLING/i, "the helm says so");
			await game.call(`[g.setAbove(true), g.testRun(0.3)]`);
			const [boat, drift, places] = [await game.g(`d.boat`), await game.g(`d.drift`), await game.call(`g.testPlaces()`)];
			// From seaward of her, looking in over her at the fuel point on the raft.
			const [qx, qz] = [places.fuel.x + drift.x, places.fuel.z + drift.z];
			const [bx, bz] = [boat.x + drift.x, boat.z + drift.z];
			const away = Math.hypot(bx - qx, bz - qz) || 1;
			await game.call(`[g.testEye(${bx + ((bx - qx) / away) * 1.5 + ((bz - qz) / away) * 0.7}, 0.8, ${bz + ((bz - qz) / away) * 1.5 - ((bx - qx) / away) * 0.7}, ${bx * 0.35 + qx * 0.65}, 0.3, ${bz * 0.35 + qz * 0.65}, true), g.testRun(0.05)]`);
			await shot(game, "refuel-quay");
			await game.call(`[g.testEye(), g.setAbove(false), g.testLook(0), g.testRun(0.2)]`);
			await shot(game, "refuel-helm");
			await game.call(`g.testRun(8)`);
			const filled = await game.g(`${FUEL}`);
			falsy(filled.pumping, "the pump stops of itself");
			equal(Math.round(filled.oil), Math.round(inHer + quayOil), `all the quay's oil went in, on top of her ${inHer} L`);
			equal(Math.round(filled.bio), quayBio, "and then its bio-fuel");
			equal([Math.round(filled.store.oil), Math.round(filled.store.bio)], [0, 0], "the quay's tank is dry");
			less(filled.level, 1, "and she is not full");
			matches(await prompt(game), /THE FUEL TANK IS DRY/i, "the helm's line says the fuel tank is dry");
			// With plenty in the quay, she is filled to the brim and no further.
			await game.call(`[g.testFuel({ store: { oil: 900 } }), g.act("feed"), g.testRun(6)]`);
			const full = await game.g(`${FUEL}`);
			close(full.level, 1, 0.001, "full");
			equal(Math.round(full.store.oil), Math.round(900 - (holds - inHer - quayOil - quayBio)), "the quay is down by what she took");
			// The skiff takes nothing from the pump: she is electric.
			// On the quay, on foot: a can at the fuel point.
			await game.call(`[g.testFuel({ store: { oil: 30, bio: 60 } }), g.testGo("fuel"), g.testRun(0.5)]`);
			matches(await prompt(game), /FILL A JERRYCAN WITH OIL/i, "the fuel point offers a can of oil first");
			await shot(game, "fuel-point");
			await game.call(`[g.act("feed"), g.testRun(0.2)]`);
			await game.call(`[g.act("feed"), g.testRun(0.2)]`);
			const carried = await game.call(`g.testFuel()`);
			equal(carried.cans, { bio: 1, oil: 1 }, "a can of oil, then one of bio-fuel when the oil is under a can's worth");
			equal([carried.store.oil, carried.store.bio], [10, 40], "20 L each out of the quay's tank");
			await game.call(`[g.act("feed"), g.testRun(0.2)]`);
			equal((await game.call(`g.testFuel()`)).cans, { bio: 1, oil: 1 }, "two cans is all that is carried");
			equal(await game.call(`g.bag().cans.map((can) => can.n)`), [1, 1], "the cans are in the bag's list");
			// The still: not there until it is learned; then 3 kelp and a fish make 20 L.
			await game.call(`[g.testGo("still"), g.testRun(0.3)]`);
			falsy(/STILL/i.test(await prompt(game)), "no still before it is learned");
			await game.call(`[g.testTech("still"), g.testGive("kelp", 3, true), g.testGive("fish", 1, true), g.testRun(0.3)]`);
			matches(await prompt(game), /RUN THE STILL/i, "the still is offered");
			await shot(game, "fuel-still");
			await game.call(`[g.act("make"), g.testRun(0.3)]`);
			const after = await game.g(`({ fuel: g.testFuel(), kelp: d.body.store.kelp ?? 0, fish: d.body.store.fish ?? 0 })`);
			equal(after.fuel.store.bio, 60, "20 L of bio-fuel into the raft's tank");
			equal([after.kelp, after.fish], [0, 0], "for three kelp and a fish");
			matches(await prompt(game), /FUEL STILL: WANTS 3/i, "and it wants as much again");
		},
	},
	{
		name: "village-pump",
		about: "A village's pump (the trading post's 20 L of fuel): oil into the boat out when she has room for it, else a jerrycan, else what room she has; nothing for an electric boat with two cans carried, and then the post charges nothing",
		query,
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			// The skiff burns nothing: the pump fills a can for the bag instead.
			await game.call(`[g.testGo("wreck"), g.testRun(0.2)]`);
			truthy(await game.call(`g.villageFuel(20)`), "the skiff's colonist takes a can");
			equal((await game.call(`g.testFuel()`)).cans, { bio: 0, oil: 1 }, "a can of oil in the bag");
			// A tug with room: into her tank.
			await game.call(`[g.testVessel("tug"), g.testFuel({ level: 0.5, cans: { oil: 0 } }), g.testRun(0.2)]`);
			const was = (await game.call(`g.testFuel()`)).oil;
			truthy(await game.call(`g.villageFuel(20)`), "the tug takes it");
			const half = await game.call(`g.testFuel()`);
			equal(Math.round(half.oil), Math.round(was + 20), "20 L on top of her half tank");
			equal(half.cans.oil, 0, "and no can");
			// Nearly full: a can instead, and then, two cans carried, the last few litres of room.
			await game.call(`g.testFuel({ level: 0.99 })`);
			truthy(await game.call(`g.villageFuel(20)`), "a can when the tank has no room for it all");
			equal((await game.call(`g.testFuel()`)).cans.oil, 1, "the can");
			await game.call(`g.testFuel({ cans: { oil: 2 } })`);
			truthy(await game.call(`g.villageFuel(20)`), "two cans carried: what room she has");
			close((await game.call(`g.testFuel()`)).level, 1, 0.001, "topped up");
			falsy(await game.call(`g.villageFuel(20)`), "full, and two cans: nothing to sell");
		},
	},
	{
		name: "plane",
		about: "The seaplane takes a run to unstick, flies at 18 units a second flat out and 12.6 at the cruise (it was 7.7), burns 95 L an hour doing it (reckoned over the game's clock), and with the tank dry glides down onto the water where a paddle moves her",
		query,
		timeout: 240000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testGo("wreck"), g.testVessel("plane"), g.setAbove(true), g.testDrive(0, 0), g.testRun(0.5)]`);
			equal(await game.g(`${FUEL}.oil`), 240, "her wings full");
			// The take-off run: flat out from rest, she is not at her lifting speed for a couple of seconds, and 100 m and more go by.
			const from = await game.g(`({ x: d.boat.x, z: d.boat.z })`);
			await game.call(`[g.testDrive(0, 1), g.swim(1), g.testRun(1.2, 1 / 60)]`);
			equal(await game.call(`g.testAir().alt`), 0, "still on her floats after a second");
			let off = null;
			for (let n = 0; n < 60 && !off; n++) {
				// Space is held by the page from frame to frame: here it is held again for each step.
				const air = await game.call(`[g.swim(1), g.testRun(0.1, 1 / 60), g.testAir()][2]`);
				if (air.alt > 0) off = { ...air, at: await game.g(`({ x: d.boat.x, z: d.boat.z })`), after: 1.2 + (n + 1) * 0.1 };
			}
			truthy(off, "she unsticks");
			const ran = Math.hypot(off.at.x - from.x, off.at.z - from.z) * 12;
			ctx.note(`take-off run ${Math.round(ran)} m in ${off.after.toFixed(1)} s, unstuck at ${off.speed.toFixed(1)} units a second`);
			more(off.after, 2, "a proper run before she lifts");
			more(ran, 100, "a hundred metres of water and more");
			more(off.speed, 0.4 * 18 - 0.3, "at four tenths of her speed");
			// Climbing out, then level and flat out: 18 units a second.
			more(await game.call(`[g.swim(1), g.testRun(5, 1 / 60), g.testAir().alt][2]`), 3, "climbing");
			const { hour } = await game.call(`g.fuel()`);
			await game.call(`[g.swim(0), g.testFuel({ level: 1 })]`);
			const full = await tankNow(game);
			await game.call(`g.testRun(12, 1 / 60)`);
			const top = await game.g(`({ speed: d.boat.speed, fuel: ${FUEL}, alt: g.testAir().alt, at: d.time })`);
			close(top.speed, 18, 0.4, "her top speed");
			more(top.alt, 3, "holding her height with the throttle open");
			// Reckoned over the game's clock: 95 L an hour flat out.
			close((full.oil - top.fuel.oil) / ((top.at - full.at) / hour), 95, 3, "the burn to match: 95 L an hour");
			await shot(game, "plane-speed");
			await game.call(`[g.setAbove(false), g.testLook(0), g.testRun(0.3, 1 / 60)]`);
			await shot(game, "plane-cockpit");
			await game.call(`g.setAbove(true)`);
			// At the cruise: 12.6, and a third of the burn.
			await game.call(`[g.testDrive(0, 0.7), g.testRun(16, 1 / 60)]`);
			const before = await tankNow(game);
			await game.call(`g.testRun(6, 1 / 60)`);
			const cruise = await game.g(`({ speed: d.boat.speed, oil: ${FUEL}.oil, alt: g.testAir().alt, at: d.time })`);
			close(cruise.speed, 12.6, 0.4, "her cruise");
			more(cruise.alt, 1, "still flying at the cruise");
			close((before.oil - cruise.oil) / ((cruise.at - before.at) / hour), 95 * CRUISE_BURN, 1.5, "the cruise's burn: a third of flat out's");
			matches(await helm(game), /RANGE \d+ KM/i, "tens of kilometres of range on the readout");
			// A banked turn at speed stays a turn: she comes round without falling out of the sky.
			await game.call(`[g.testDrive(1, 1), g.testRun(4, 1 / 60)]`);
			more(await game.call(`g.testAir().alt`), 1, "aloft through a hard turn");
			more(await game.g(`d.boat.speed`), 10, "with her speed kept");
			// Dry in the air: the engine stops, she glides, and comes down on the water.
			await game.call(`[g.testDrive(0, 1), g.testFuel({ level: 0.0005 }), g.testRun(2, 1 / 60)]`);
			truthy(await game.g(`${FUEL}.dead`), "dry in the air");
			matches(await helm(game), /OUT OF FUEL/i, "the helm says so");
			// She glides now (aero.ts GLIDE), sinking about a unit a second from wherever she was: from the cruise's height that is most of a minute.
			const high = await game.call(`g.testAir().alt`);
			let down = 0;
			for (; down < 90 && (await game.call(`[g.testRun(2, 1 / 60), g.testAir().alt][1]`)) > 0; down += 2);
			ctx.note(`glided down from ${high.toFixed(1)} in ${down + 2} s`);
			equal(await game.call(`g.testAir().alt`), 0, "down on the water");
			// A paddle moves her; a can starts her.
			await game.call(`g.testRun(6, 1 / 60)`);
			const paddled = await game.g(`({ speed: d.boat.speed, rowing: ${FUEL}.rowing })`);
			truthy(paddled.rowing, "under her paddle");
			more(paddled.speed, 0.15, "and moving");
			await game.call(`[g.testFuel({ cans: { oil: 1 } }), g.act("feed"), g.testRun(6, 1 / 60)]`);
			more(await game.g(`d.boat.speed`), 5, "a can of oil and she is away again");
			await game.call(`[g.testDrive(null), g.swim(0)]`);
		},
	},
];
