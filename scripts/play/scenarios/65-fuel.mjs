/**
 * What the boats run on: a new colonist's solar skiff, her battery under way, in the sun and in the dark; a tug run
 * dry, a jerrycan and a tow home; the quay's fuel point and its still; the seaplane's speed and her thirst.
 * These start as a new game does, in the skiff (`boat: ""`), not in the tug the older scenarios are given.
 */
import { mkdirSync } from "node:fs";
import { close, equal, falsy, less, matches, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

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
	await game.begin({ play: "Colonist", mode, name: "Mara Voe" });
	await game.call(`g.testOpening(true)`);
	await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.2)]`);
	for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
	return game;
};
const NOON = 0.3;
const NIGHT = 0.82;
const FUEL = `d.boat.fuel`;
const helm = (game) => game.dom(`document.querySelector("[data-helm]")?.innerText ?? ""`);
const prompt = (game) => game.dom(`document.querySelector("[data-prompt]")?.innerText ?? document.querySelector(".prompt")?.innerText ?? ""`);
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
			// Lying stopped: she charges in the sun, and not at night.
			await game.call(`[g.testDrive(0, 0), g.testFuel({ level: 0.5 }), g.testRun(30)]`);
			equal(Math.round((await game.g(`${FUEL}.kwh`)) * 1000), 5000, "no charge in the dark");
			await game.call(`[g.testNight(${NOON}), g.testRun(30)]`);
			const charged = await game.g(`${FUEL}.kwh`);
			more(charged, 5.3, "charging in the sun");
			less(charged, 5.6, "at the panel's own 0.45 kW");
			// Left lying with nobody aboard, she charges all the same.
			await game.call(`[g.act("jump"), g.testRun(20)]`);
			more(await game.call(`g.testFuel().kwh`), charged + 0.2, "charging with nobody aboard");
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
			await game.call(`[g.testDrive(0, 0), g.testGo("quay"), g.testFuel({ level: 0.2 }), g.testRun(1)]`);
			const lead = await game.g(`${FUEL}.shore`);
			if (lead > 0) {
				await game.call(`g.testRun(10)`);
				more(await game.g(`${FUEL}.kwh`), 3.5, "the shore lead's 6 kW");
				matches(await helm(game), /CHARGING AT THE QUAY/i, "the helm says she is on the lead");
			} else ctx.note("the base makes no power to spare: no shore lead to test");
			await game.call(`g.testDrive(null)`);
		},
	},
	{
		name: "dry",
		about: "A tug runs dry: the engine dies with a sound and words, she loses her way and drifts; a jerrycan poured in starts her; dry again, a whistle has the Supplier's tug bring her home for a fee",
		query,
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			equal(await game.call(`[g.testGo("wreck"), g.testVessel("tug")][1]`), "tug", "given the tug");
			equal(await game.g(`${FUEL}.oil`), 500, "with her tank full");
			matches(await helm(game), /FUEL/i, "the helm reads fuel, not battery");
			// A minute at the cruise burns what the cube law says: 15 L/h, half an hour.
			await game.call(`[g.setAbove(false), g.testLook(0), g.testDrive(0, 0.7), g.testRun(30)]`);
			const burned = 500 - (await game.g(`${FUEL}.oil`));
			more(burned, 12, "an hour's steaming at the cruise");
			less(burned, 17, "burns about 15 L");
			// Low: a warning.
			await game.call(`[g.testFuel({ level: 0.155 }), g.testRun(6)]`);
			less(await game.g(`${FUEL}.level`), 0.15, "below the mark");
			equal(await game.dom(`document.querySelector("[data-helm-fuel]").dataset.tone`), "warn", "the readout goes amber");
			// Nearly dry, flat out: the engine dies.
			await game.call(`[g.testFuel({ level: 0.0004 }), g.testDrive(0, 1), g.testRun(3)]`);
			const dead = await game.g(`({ fuel: ${FUEL}, speed: d.boat.speed })`);
			truthy(dead.fuel.dead, "the engine has stopped");
			equal(dead.fuel.oil + dead.fuel.bio, 0, "nothing in the tank");
			await game.call(`g.testRun(8)`);
			const drift = await game.g(`d.boat.speed`);
			less(Math.abs(drift), 0.12, "she has lost her way: a tug has no oars");
			matches(await helm(game), /OUT OF FUEL/i, "the helm says so");
			matches(await helm(game), /EMPTY/i, "and the readout says empty");
			equal(await game.dom(`document.querySelector("[data-helm-fuel]").dataset.tone`), "bad", "in red");
			matches(await prompt(game), /WHISTLE FOR A TOW HOME/i, "a tow home is offered");
			await game.call(`[g.setAbove(true), g.testRun(0.5)]`);
			await alongside(game, 2.4, 0.8);
			await shot(game, "tug-dry", 60);
			await game.call(`[g.testEye(), g.setAbove(false), g.testLook(0), g.testRun(0.3)]`);
			await shot(game, "tug-dry-helm");
			// A can of bio-fuel poured in: 20 L, and she goes.
			await game.call(`[g.testFuel({ cans: { bio: 1 } }), g.testRun(0.3)]`);
			matches(await prompt(game), /POUR IN A CAN OF BIO-FUEL/i, "the can is offered");
			await game.call(`[g.act("feed"), g.testRun(4)]`);
			const again = await game.g(`({ fuel: ${FUEL}, speed: d.boat.speed })`);
			falsy(again.fuel.dead, "the engine runs again");
			more(again.fuel.bio, 10, "on what the can held");
			less(again.fuel.bio, 20, "less what four seconds flat out took");
			equal(again.fuel.cans.bio, 0, "the can is used");
			more(again.speed, 2, "and she has way on");
			// Bio-fuel goes seven tenths as far as oil would.
			const bio = await game.call(`g.testFuel({ level: 0.5, kind: "bio" }).range`);
			const oil = await game.call(`g.testFuel({ level: 0.5, kind: "oil" }).range`);
			close(bio / oil, 0.72, 0.01, "bio-fuel's range against oil's");
			// Dry again, and no can: H whistles for the Supplier's tug.
			await game.call(`[g.testFuel({ level: 0 }), g.testDrive(0, 0), g.testRun(6)]`);
			const before = await game.g(`({ credits: d.credits, x: d.boat.x, z: d.boat.z, home: g.testPlaces().bench })`);
			const far = Math.hypot(before.x - before.home.x, before.z - before.home.z);
			more(far, 5, "well away from home");
			await game.call(`[g.act("hold"), g.testRun(1.5)]`);
			const towed = await game.g(`({ credits: d.credits, x: d.boat.x, z: d.boat.z, aboard: d.me.aboard })`);
			less(Math.hypot(towed.x - before.home.x, towed.z - before.home.z), 4.2, "brought in to the quay");
			equal(towed.aboard, 0, "still aboard her");
			less(towed.credits, before.credits + 0.001, "for a fee, or all there was");
			truthy(before.credits === 0 || towed.credits < before.credits, "something was paid");
			await game.call(`g.testDrive(null)`);
		},
	},
	{
		name: "quay",
		about: "Beside the home quay G runs its pump into the tank, oil before bio-fuel, until she is full or the quay is dry; on the quay G fills a jerrycan at the fuel point and K runs a batch through the still",
		query,
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testGo("wreck"), g.testVessel("tug"), g.testGo("quay"), g.testFuel({ level: 0.2, store: { oil: 300, bio: 60 } }), g.setAbove(false), g.testLook(0), g.testDrive(0, 0), g.testRun(0.5)]`);
			matches(await prompt(game), /FILL UP: THE QUAY HAS 300 L OF OIL, 60 L OF BIO-FUEL/i, "the pump is offered, and what the quay has");
			await game.call(`[g.act("feed"), g.testRun(1)]`);
			truthy(await game.g(`${FUEL}.pumping`), "the pump running");
			matches(await helm(game), /FUELLING/i, "the helm says so");
			await game.call(`[g.setAbove(true), g.testRun(0.3)]`);
			const [boat, drift, places] = [await game.g(`d.boat`), await game.g(`d.drift`), await game.call(`g.testPlaces()`)];
			// From seaward of her, looking in over her at the fuel point on the quay.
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
			equal(Math.round(filled.oil), 400, "all the quay's oil went in, on top of her 100 L");
			equal(Math.round(filled.bio), 60, "and then its bio-fuel");
			equal([Math.round(filled.store.oil), Math.round(filled.store.bio)], [0, 0], "the quay's tank is dry");
			less(filled.level, 1, "and she is not full");
			matches(await prompt(game), /THE QUAY'S TANK IS DRY/i, "the helm's line says the quay is dry");
			// With plenty in the quay, she is filled to the brim and no further.
			await game.call(`[g.testFuel({ store: { oil: 900 } }), g.act("feed"), g.testRun(6)]`);
			const full = await game.g(`${FUEL}`);
			close(full.level, 1, 0.001, "full");
			equal(Math.round(full.store.oil), 860, "the quay is down by what she took");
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
			equal(after.fuel.store.bio, 60, "20 L of bio-fuel into the quay's tank");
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
			truthy(await game.call(`g.villageFuel(20)`), "the tug takes it");
			const half = await game.call(`g.testFuel()`);
			equal(Math.round(half.oil), 270, "20 L on top of her 250");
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
		about: "The seaplane takes a run to unstick, flies at 18 units a second flat out and 12.6 at the cruise (it was 7.7), burns 95 L an hour doing it, and with the tank dry glides down onto the water where a paddle moves her",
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
			await game.call(`[g.swim(0), g.testFuel({ level: 1 }), g.testRun(12, 1 / 60)]`);
			const top = await game.g(`({ speed: d.boat.speed, fuel: ${FUEL}, alt: g.testAir().alt })`);
			close(top.speed, 18, 0.4, "her top speed");
			more(top.alt, 3, "holding her height with the throttle open");
			// Twelve seconds flat out is 0.4 of an hour: 38 L.
			close(240 - top.fuel.oil, (95 * 12) / 30, 3, "the burn to match: 95 L an hour");
			await shot(game, "plane-speed");
			await game.call(`[g.setAbove(false), g.testLook(0), g.testRun(0.3, 1 / 60)]`);
			await shot(game, "plane-cockpit");
			await game.call(`g.setAbove(true)`);
			// At the cruise: 12.6, and a third of the burn.
			await game.call(`[g.testDrive(0, 0.7), g.testRun(16, 1 / 60)]`);
			const before = await game.g(`${FUEL}.oil`);
			await game.call(`g.testRun(6, 1 / 60)`);
			const cruise = await game.g(`({ speed: d.boat.speed, oil: ${FUEL}.oil, alt: g.testAir().alt })`);
			close(cruise.speed, 12.6, 0.4, "her cruise");
			more(cruise.alt, 1, "still flying at the cruise");
			close(before - cruise.oil, (95 * (0.05 + 0.95 * 0.343) * 6) / 30, 1, "the cruise's burn");
			matches(await helm(game), /RANGE \d+ KM/i, "tens of kilometres of range on the readout");
			// A banked turn at speed stays a turn: she comes round without falling out of the sky.
			await game.call(`[g.testDrive(1, 1), g.testRun(4, 1 / 60)]`);
			more(await game.call(`g.testAir().alt`), 1, "aloft through a hard turn");
			more(await game.g(`d.boat.speed`), 10, "with her speed kept");
			// Dry in the air: the engine stops, she glides, and comes down on the water.
			await game.call(`[g.testDrive(0, 1), g.testFuel({ level: 0.0005 }), g.testRun(2, 1 / 60)]`);
			truthy(await game.g(`${FUEL}.dead`), "dry in the air");
			matches(await helm(game), /OUT OF FUEL/i, "the helm says so");
			await game.call(`g.testRun(40, 1 / 60)`);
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
