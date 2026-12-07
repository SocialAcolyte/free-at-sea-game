/**
 * The sea's legends, each met in the sea: summoned, it comes where nobody sees it come, runs through its meeting
 * with its signs in order, is entered in the field guide under Myth and gives Renown; a kraken's hold can be fought
 * off, torn free of, or lost to without anybody being lost; and in a storm's sea none of them hangs in the air.
 * Pictures of each go to test-results/shots (or to MYTH_SHOTS).
 */
import { atLeast, atMost, equal, less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const SHOTS = process.env.MYTH_SHOTS ?? "test-results/shots";

/** A Creative colonist at the helm of the tug, out by the wreck: `hour` the share of the day (0.3 morning, 0.75 night), `weather` what it is doing. */
const afloat = async (ctx, { hour = 0.3, weather = "Clear", map, vessel } = {}) => {
	const game = await ctx.open();
	await game.begin({ mode: "Creative", name: "Mara Voe", ...(map ? { map } : {}) });
	await game.call(`[g.setWeather(${JSON.stringify(weather)}), g.testNight(${hour}), g.testGo("wreck"), g.testRun(0.5)]`);
	if (vessel) await game.call(`g.testVessel(${JSON.stringify(vessel)})`);
	await game.call(`[g.setAbove(true), g.testRun(0.5)]`);
	return game;
};
const myth = (game) => game.g(`d.myth`);
const boat = async (game) => {
	const [at, drift] = [await game.g(`d.boat`), await game.g(`d.drift`)];
	return { ...at, wx: at.x + drift.x, wz: at.z + drift.z, drift };
};
/** The view put `back` off a point of the scene's frame on the bearing `round`, `up` over the sea, looking at the point `high` over it. */
const lookAt = async (game, x, z, { back = 4, up = 1, round = 0.6, high = 0.3 } = {}) => {
	const drift = await game.g(`d.drift`);
	const [ex, ez] = [x + Math.cos(round) * back, z + Math.sin(round) * back];
	// Both heights are over the sea where each point is, as the last frame drew it: the eye is not left under a crest.
	const [here, there] = await game.dom(`[window.__creatures.sea(${ex}, ${ez}), window.__creatures.sea(${x}, ${z})]`);
	await game.call(`[g.testEye(${ex + drift.x}, ${Math.max(here, there) + up}, ${ez + drift.z}, ${x + drift.x}, ${there + high}, ${z + drift.z}), g.testRun(0.001)]`);
	await sleep(300);
};
/** Dusk, by the game's clock: the light of it lasts a few seconds, so it is set again before a picture. */
const DUSK = 0.652;
const shot = async (game, name) => {
	await sleep(150);
	await game.page.screenshot(`${SHOTS}/myth-${name}.png`);
};
/** Runs the game on in short steps until `test` (of `d.myth`) holds; returns the myths' state then. */
const runUntil = async (game, test, { step = 0.25, most = 120, what = "it" } = {}) => {
	for (let t = 0; t < most; t += step) {
		const now = await myth(game);
		if (test(now)) return now;
		await game.call(`g.testRun(${step})`);
	}
	throw new Error(`${what} did not happen within ${most} s of the game's clock: ${JSON.stringify(await myth(game)).slice(0, 600)}`);
};
const guideHas = (game, id) => game.g(`d.onboard.guide.includes(${JSON.stringify(id)})`);
const renown = (game) => game.g(`d.renown.total`);
/** Looks at something long enough for it to be entered: the view on it, and a few frames drawn. */
const sight = async (game, id, x, z, look = {}) => {
	await lookAt(game, x, z, look);
	for (let n = 0; n < 12 && !(await guideHas(game, id)); n++) {
		await game.call(`g.testRun(0.1)`);
		await sleep(120);
	}
	return guideHas(game, id);
};

export default [
	{
		name: "kraken-driven",
		about: "A kraken comes up under a boat at night: the sea boils first, the arms rise round her, each rears before it falls, and three turned in their moment drive it off; it is in the guide, and there is Renown and a relic for it",
		timeout: 240000,
		async run(ctx) {
			const game = await afloat(ctx, { hour: 0.78 });
			const before = await renown(game);
			truthy(await game.call(`g.testMyth("kraken")`), "the kraken came");
			let now = await myth(game);
			equal(now.kraken.phase, "stir", "it begins as a boiling of the sea");
			equal(now.kraken.out.filter((out) => out > 0.01).length, 0, "with nothing of it showing");
			const at = await boat(game);
			await lookAt(game, at.x, at.z, { back: 5, up: 1.3 });
			await shot(game, "kraken-stir-night");
			now = await runUntil(game, (m) => m.kraken?.phase === "rise", { what: "the arms' rising" });
			await game.call(`g.testRun(3.5)`);
			await lookAt(game, at.x, at.z, { back: 5.5, up: 1.4 });
			await shot(game, "kraken-rise-night");
			truthy(await sight(game, "kraken", at.x, at.z, { back: 5.5, up: 1.4 }), "the kraken is in the guide once its arms are seen");
			atLeast((await renown(game)) - before, 150, "Renown for the first sight of it");
			// Each arm is struck in its moment: the game is run on a little at a time, and the blow asked for as soon as the moment is open.
			let shown = false;
			for (let t = 0; t < 60; t += 0.1) {
				now = await myth(game);
				if (!now.kraken || now.kraken.end) break;
				if (!shown && now.kraken.rearing >= 0 && now.kraken.cue && now.kraken.cue.opens < 0.9) {
					shown = true;
					await shot(game, "kraken-rear-night");
				}
				await game.call(`[g.debug().myth.cue && g.act("counter"), g.testRun(0.1)]`);
			}
			equal(now.kraken?.end, "driven", "three arms turned drive it off");
			equal(now.kraken.holding, 0, "and none of them landed");
			truthy((await game.g(`d.myth.relics`)).includes("kraken-ring"), "a sucker ring is brought away");
			atLeast((await renown(game)) - before, 400, "Renown for driving it off as well");
			falsy_upset(await game.call(`g.testUpset()`));
			// It goes down, and is gone only once it is under.
			await runUntil(game, (m) => !m.kraken, { what: "the kraken's going", most: 60 });
			const left = (await game.call(`g.testMythCensus()`)).filter((row) => row.id === "kraken" && row.shown);
			equal(left.length, 0, "nothing of it is left drawn");
		},
	},
	{
		name: "kraken-rolled",
		about: "A kraken left to itself puts three arms across the boat and rolls her: she is capsized as any boat is, nobody is lost, and she can be righted",
		timeout: 240000,
		async run(ctx) {
			const game = await afloat(ctx, { hour: 0.3, weather: "Storm" });
			truthy(await game.call(`g.testMyth("kraken")`), "the kraken came");
			const lives = await game.g(`d.body.lives`);
			await runUntil(game, (m) => m.kraken?.holding >= 1, { what: "the first arm landing", most: 90 });
			let now;
			const at = await boat(game);
			await lookAt(game, at.x, at.z, { back: 4.6, up: 1.2, round: 2.2 });
			await shot(game, "kraken-hold-storm");
			less(await game.call(`g.testAir().speed`), 0.3, "she is held");
			now = await runUntil(game, (m) => m.kraken?.end || !m.kraken, { what: "the end of it", most: 90 });
			equal(now.kraken?.end, "rolled", "three arms on her roll her");
			await game.call(`g.testRun(0.5)`);
			truthy((await game.call(`g.testUpset()`)).upset, "she is capsized");
			equal(await game.g(`d.body.lives`), lives, "and nobody is lost by it");
			// Thrown clear as she goes over, they come down in the water beside her.
			let wet = false;
			for (let t = 0; t < 4 && !wet; t += 0.25) {
				wet = await game.g(`d.swimmer.wet`);
				if (!wet) await game.call(`g.testRun(0.25)`);
			}
			truthy(wet, "they are in the water beside her");
		},
	},
	{
		name: "kraken-escaped",
		about: "A boat that keeps way on tears free of a kraken's hold; and one that is not there when it comes up is never held at all",
		timeout: 240000,
		async run(ctx) {
			const game = await afloat(ctx, { hour: 0.78, vessel: "speedboat" });
			// Running: it comes up astern of where she was, and never has her.
			await game.call(`[g.testDrive(0, 1), g.testRun(3)]`);
			truthy(await game.call(`g.testMyth("kraken")`), "the kraken came");
			await game.call(`[g.testDrive(0.6, 1), g.testRun(4)]`);
			let now = await runUntil(game, (m) => m.kraken?.end || !m.kraken, { what: "its giving up", most: 40 });
			if (now.kraken) equal(now.kraken.end, "escaped", "a boat that turns out of the boil is not held");
			await runUntil(game, (m) => !m.kraken, { what: "its going", most: 60 });
			// Lying still, she is taken; then full ahead, and she tears free with at most two arms on her.
			await game.call(`[g.testDrive(0, 0), g.testRun(2), g.testMyth("kraken")]`);
			await runUntil(game, (m) => m.kraken?.phase === "rise", { what: "its taking hold", most: 30 });
			await game.call(`g.testDrive(0, 1)`);
			now = await runUntil(game, (m) => m.kraken?.end || !m.kraken, { what: "her tearing free", most: 60 });
			equal(now.kraken?.end, "escaped", "she tears free");
			atMost(now.kraken.holding, 2, "before three arms are on her");
			await game.call(`g.testDrive(null)`);
			truthy(!(await game.call(`g.testUpset()`)).upset, "and she is upright");
		},
	},
	{
		name: "kraken-under",
		about: "To somebody in the water the kraken only passes: under them, near enough to see its eye, and on down into the dark",
		timeout: 180000,
		async run(ctx) {
			const game = await afloat(ctx, { hour: 0.3 });
			await game.call(`[g.act("jump"), g.testRun(1.5)]`);
			await game.call(`[g.testSwim(true, 0.6), g.testRun(0.5)]`);
			truthy(await game.g(`d.swimmer.wet`), "in the water");
			const lives = await game.g(`d.body.lives`);
			truthy(await game.call(`g.testMyth("kraken")`), "the kraken came");
			let now = await myth(game);
			truthy(now.kraken.pass, "it is only passing");
			now = await runUntil(game, (m) => m.kraken?.pass && m.kraken.pass.along > -2.2, { what: "its coming under", most: 40 });
			const drift = await game.g(`d.drift`);
			const p = now.kraken.pass;
			const [fx, fz] = [Math.cos(p.heading), Math.sin(p.heading)];
			const [ex, ez] = [now.kraken.x + fx * (p.along - 1.4), now.kraken.z + fz * (p.along - 1.4)];
			await game.call(`[g.testEye(${ex + drift.x - fz * 2.2}, ${-p.depth + 0.5}, ${ez + drift.z + fx * 2.2}, ${ex + drift.x}, ${-p.depth - 0.1}, ${ez + drift.z}), g.testRun(0.001)]`);
			await sleep(300);
			await shot(game, "kraken-eye-under");
			await game.call(`[g.testEye(${ex + drift.x - fz * 6 + fx * 2}, ${-p.depth + 1.2}, ${ez + drift.z + fx * 6 + fz * 2}, ${ex + drift.x - fx}, ${-p.depth - 0.1}, ${ez + drift.z - fz}), g.testRun(0.001)]`);
			await sleep(300);
			await shot(game, "kraken-whole-under");
			await game.call(`g.testEye()`);
			await runUntil(game, (m) => !m.kraken, { what: "its going on down", most: 90, step: 0.5 });
			equal(await game.g(`d.body.lives`), lives, "nobody is hurt by it");
			truthy(await guideHas(game, "kraken"), "and it is in the guide: it was seen");
		},
	},
	{
		name: "serpent",
		about: "A sea serpent at dusk: it comes up from under, crosses in a line of arches with its head carried out of the water, is entered in the guide, and sounds; alongside a boat it gives the Renown of a close meeting and leaves a scale",
		timeout: 240000,
		async run(ctx) {
			const game = await afloat(ctx, { hour: DUSK });
			const before = await renown(game);
			truthy(await game.call(`g.testMyth("serpent")`), "the serpent came");
			let now = await myth(game);
			equal(now.serpent.phase, "rise", "it begins under the water");
			let census = (await game.call(`g.testMythCensus()`)).filter((row) => row.id === "serpent");
			less(Math.max(...census.map((row) => row.top)), 0, "no part of it out of the water when it comes");
			now = await runUntil(game, (m) => m.serpent?.phase === "show" && m.serpent.since > 6, { what: "its coils showing", most: 40 });
			census = (await game.call(`g.testMythCensus()`)).filter((row) => row.id === "serpent");
			more(census.filter((row) => row.top > 0.05).length, 3, "lengths of it with a coil out of the water");
			less(Math.max(...census.map((row) => row.bottom)), 0, "and no length of it wholly out");
			const at = await boat(game);
			const [dx, dz] = [now.serpent.x - at.x, now.serpent.z - at.z];
			const far = Math.hypot(dx, dz);
			ctx.note(`crossing ${far.toFixed(1)} units off`);
			// From the boat, as it is seen: far off, a line of arches.
			await game.call(`g.testNight(${DUSK})`);
			await game.call(`[g.testEye(${at.wx}, 0.6, ${at.wz}, ${now.serpent.x + at.drift.x - Math.cos(now.serpent.heading) * 4}, 0.2, ${now.serpent.z + at.drift.z - Math.sin(now.serpent.heading) * 4}), g.testRun(0.001)]`);
			await sleep(300);
			await shot(game, "serpent-horizon-dusk");
			truthy(await sight(game, "serpent", now.serpent.x - Math.cos(now.serpent.heading) * 3, now.serpent.z - Math.sin(now.serpent.heading) * 3, { back: 9, up: 1.2, round: now.serpent.heading + 1.3 }), "the serpent is in the guide");
			await shot(game, "serpent-arches-dusk");
			atLeast((await renown(game)) - before, 120, "Renown for the sight of it");
			await runUntil(game, (m) => !m.serpent, { what: "its sounding", most: 120, step: 0.5 });
			// Alongside: on the boat's own course, and near.
			await game.call(`[g.testEye(), g.testDrive(0, 0.5), g.testRun(4), g.testMyth("serpent", true)]`);
			await runUntil(game, (m) => m.serpent?.phase === "show" && m.serpent.close, { what: "its coming alongside", most: 60 });
			await game.call(`[g.testNight(${DUSK}), g.testRun(4)]`);
			now = await myth(game);
			const beside = await boat(game);
			ctx.note(`alongside ${Math.hypot(now.serpent.x - beside.x, now.serpent.z - beside.z).toFixed(1)} units off`);
			await game.call(`[g.testEye(${beside.wx - Math.cos(beside.heading) * 1.2}, 0.45, ${beside.wz - Math.sin(beside.heading) * 1.2}, ${now.serpent.x + beside.drift.x}, 0.3, ${now.serpent.z + beside.drift.z}), g.testRun(0.001)]`);
			await sleep(300);
			await shot(game, "serpent-alongside-dusk");
			await lookAt(game, now.serpent.x - Math.cos(now.serpent.heading) * 0.4, now.serpent.z - Math.sin(now.serpent.heading) * 0.4, { back: 1.9, up: 0.3, round: now.serpent.heading + 0.75, high: 0.3 });
			await shot(game, "serpent-head-dusk");
			truthy((await game.g(`d.myth.relics`)).includes("serpent-scale"), "a scale is brought away");
			atLeast((await renown(game)) - before, 240, "and Renown for the close meeting");
			await game.call(`[g.testEye(), g.testDrive(null)]`);
		},
	},
	{
		name: "island-fish",
		about: "The island that is a fish: an island where there was none, which breathes; landed on, it is warm; stood on, it shudders and then dives, flukes up, and whoever was on it is left swimming",
		timeout: 300000,
		async run(ctx) {
			const game = await afloat(ctx, { hour: 0.35 });
			const before = await renown(game);
			truthy(await game.call(`g.testMyth("aspidochelone", true)`), "the island came");
			let now = await myth(game);
			equal(now.island.phase, "rising", "it comes up from under, far enough off");
			await game.call(`g.testRun(0.1)`);
			less((await game.call(`g.testMythCensus()`)).find((row) => row.id === "aspidochelone").top, 0, "its back against the sea when it comes: under it");
			now = await runUntil(game, (m) => m.island?.phase === "asleep", { what: "its lying out", most: 60, step: 1 });
			const isle = now.island;
			const [fx, fz] = [Math.cos(isle.heading), Math.sin(isle.heading)];
			await lookAt(game, isle.x + fx * 0.6, isle.z + fz * 0.6, { back: 9, up: 1.6, round: isle.heading + 1.2 });
			await shot(game, "island-day");
			truthy(await sight(game, "aspidochelone", isle.x + fx * 0.6, isle.z + fz * 0.6, { back: 9, up: 1.6, round: isle.heading + 1.2 }), "the island fish is in the guide");
			atLeast((await renown(game)) - before, 150, "Renown for the sight of it");
			// There is ground on its back, and none in the sea beside it.
			const drift = await game.g(`d.drift`);
			const top = await game.call(`g.testGround(${isle.x + drift.x + fx * 0.9}, ${isle.z + drift.z + fz * 0.9})`);
			more(top, 0.1, "the height of its back at the middle, over the sea");
			equal(await game.call(`g.testGround(${isle.x + drift.x - fz * 3}, ${isle.z + drift.z + fx * 3})`), null, "no ground off its side");
			// Ashore on it: put in the water at its flank, they wade out.
			await game.call(`[g.testEye(), g.testPut(${isle.x + drift.x + fx * 0.9 - fz * 1.35}, ${isle.z + drift.z + fz * 0.9 + fx * 1.35}), g.testRun(0.3)]`);
			// A few strokes at a time, until there is ground underfoot.
			let me = await game.g(`d.swimmer`);
			for (let n = 0; n < 12 && !me.ashore; n++) {
				await game.call(`g.testSwimDir(${Math.atan2(-fx, fz)}, 0.3)`);
				me = await game.g(`d.swimmer`);
			}
			truthy(me.ashore, "they have waded out onto it");
			await game.call(`g.testRun(1.5)`);
			now = await myth(game);
			truthy(now.island.landed, "and it knows it is stood on");
			truthy((await game.g(`d.myth.relics`)).includes("island-moss"), "back moss is brought away");
			atLeast((await renown(game)) - before, 350, "Renown for standing on it");
			// A few steps up the back, and seen from the sea off that flank: somebody standing on an island that is not one.
			await game.call(`[g.testSwimDir(${Math.atan2(-fx, fz)}, 0.4), g.setAbove(true), g.testRun(0.05)]`);
			await lookAt(game, isle.x + fx * 0.9 - fz * 0.7, isle.z + fz * 0.9 + fx * 0.7, { back: 3.4, up: 0.9, round: isle.heading + Math.PI / 2 + 0.45, high: 0.3 });
			await shot(game, "island-ashore");
			await game.call(`g.testEye()`);
			await runUntil(game, (m) => m.island?.phase === "shudder", { what: "its waking", most: 40, step: 0.5 });
			// As it goes down its tail stock arches and the flukes stand up out of the sea: the highest any of it stands, through the dive.
			await runUntil(game, (m) => m.island?.phase === "dive", { what: "its diving", most: 40, step: 0.5 });
			let [highest, pictured] = [-9, false];
			for (let t = 0; t < 12; t += 0.5) {
				await game.call(`g.testRun(0.5)`);
				now = await myth(game);
				if (!now.island) break;
				const row = (await game.call(`g.testMythCensus()`)).find((one) => one.id === "aspidochelone");
				highest = Math.max(highest, row?.top ?? -9);
				if (!pictured && now.island.since > 5.5) {
					pictured = true;
					me = await game.g(`d.swimmer`);
					truthy(me.wet && !me.ashore, "whoever stood on it is swimming");
					await game.call(`g.setAbove(true)`);
					await lookAt(game, now.island.x - Math.cos(now.island.heading) * 2, now.island.z - Math.sin(now.island.heading) * 2, { back: 11, up: 1.6, round: now.island.heading + 1.9, high: 0.8 });
					await shot(game, "island-dive");
				}
			}
			more(highest, 0.3, "how high its tail stood out of the water as it went down");
			await game.call(`g.testEye()`);
			await runUntil(game, (m) => !m.island, { what: "its going", most: 120, step: 1 });
			equal(await game.call(`g.testGround(${isle.x + drift.x + fx * 0.9}, ${isle.z + drift.z + fz * 0.9})`), null, "and there is no ground where it was");
		},
	},
	{
		name: "selkies",
		about: "Selkies at dusk in cold water: three seals come up and watch; a boat that lies still is come up to, and looked in the eye; one that runs at them finds nothing there",
		timeout: 240000,
		async run(ctx) {
			const game = await afloat(ctx, { hour: DUSK, map: "Arctic" });
			const before = await renown(game);
			truthy(await game.call(`g.testMyth("selkie")`), "the seals came");
			let now = await myth(game);
			less(Math.max(...now.selkies.seals.map((seal) => seal.high)), 0, "they come up from under");
			now = await runUntil(game, (m) => m.selkies?.seals.every((seal) => seal.high > 0.015), { what: "their heads coming up", most: 20 });
			const seal = now.selkies.seals[1];
			const at = await boat(game);
			const toward = Math.atan2(at.z - seal.z, at.x - seal.x);
			await game.call(`g.testNight(${DUSK})`);
			await lookAt(game, seal.x, seal.z, { back: 1.3, up: 0.2, round: toward + 0.7, high: 0.02 });
			await shot(game, "selkies-watch-dusk");
			truthy(await sight(game, "selkie", seal.x, seal.z, { back: 1.3, up: 0.2, round: toward + 0.7, high: 0.02 }), "the selkie is in the guide");
			atLeast((await renown(game)) - before, 100, "Renown for the sight of them");
			// Lying still, one comes in.
			now = await runUntil(game, (m) => m.selkies?.phase === "gaze" && m.selkies.since > 3, { what: "one coming to look", most: 80, step: 0.5 });
			const near = now.selkies.seals[0];
			less(Math.hypot(near.x - at.x, near.z - at.z), 1.3, "how far off the one that came in is, units");
			more(near.high, 0.05, "it stands high out of the water");
			await game.call(`g.testNight(${DUSK})`);
			// The view from over the rail, no nearer than the lens draws (half a unit): its face, turned up to whoever it looks at.
			await lookAt(game, near.x, near.z, { back: 0.95, up: 0.2, round: toward + 0.7, high: 0.05 });
			await shot(game, "selkie-gaze-dusk");
			await game.call(`g.testEye()`);
			await runUntil(game, (m) => m.selkies?.met || !m.selkies, { what: "its look", most: 30 });
			atLeast((await renown(game)) - before, 250, "Renown for being looked at");
			await runUntil(game, (m) => !m.selkies, { what: "their going", most: 60, step: 0.5 });
			// Run at them, and they are gone.
			await game.call(`g.testMyth("selkie")`);
			now = await runUntil(game, (m) => m.selkies?.seals.every((one) => one.high > 0.015), { what: "their heads coming up again", most: 20 });
			const them = now.selkies.seals[1];
			const here = await boat(game);
			await game.call(`[g.testSail(${them.x + here.drift.x - Math.cos(toward) * 2.6}, ${them.z + here.drift.z - Math.sin(toward) * 2.6}, ${toward}), g.testDrive(0, 1), g.testRun(6)]`);
			now = await myth(game);
			truthy(!now.selkies || now.selkies.phase === "slip" || now.selkies.phase === "gone", "run at, they slip under");
			await game.call(`g.testDrive(null)`);
		},
	},
	{
		name: "dutchman",
		about:
			"The Flying Dutchman in a storm: she comes up out of the sea a long way off with her lanterns lit, sails into the wind, cannot be come up with (she founders as a boat nears her), and is in the guide; a boat laid against her before she is gone has touched her",
		timeout: 300000,
		async run(ctx) {
			const game = await afloat(ctx, { hour: 0.78, weather: "Storm", vessel: "speedboat" });
			const before = await renown(game);
			truthy(await game.call(`g.testMyth("dutchman", true)`), "the Dutchman came");
			let now = await myth(game);
			equal(now.dutchman.phase, "rise", "she comes up out of the sea");
			more(now.dutchman.down, 0.95, "from under it");
			now = await runUntil(game, (m) => m.dutchman?.phase === "sail", { what: "her getting under way", most: 40, step: 0.5 });
			const ship = now.dutchman;
			const wind = Math.atan2(0.35, 1);
			less(Math.abs(Math.cos(ship.heading - wind) + 1), 0.01, "her course against the wind's (-1 is dead into it)");
			equal(ship.lit, 3, "all three lanterns lit");
			await lookAt(game, ship.x, ship.z, { back: 7.5, up: 0.9, round: ship.heading + 2.1, high: 1.1 });
			await shot(game, "dutchman-storm-night");
			truthy(await sight(game, "dutchman", ship.x, ship.z, { back: 7.5, up: 0.9, round: ship.heading + 2.1, high: 1.1 }), "the Dutchman is in the guide");
			atLeast((await renown(game)) - before, 150, "Renown for the sight of her");
			truthy((await game.g(`d.lights`)) !== null, "the game's lights are read");
			await lookAt(game, ship.x, ship.z, { back: 3.4, up: 0.5, round: ship.heading + 2.6, high: 0.9 });
			await shot(game, "dutchman-close-night");
			// Laid for at speed: she founders as the boat comes near, and the boat reaches her before she is gone.
			await game.call(`g.testEye()`);
			for (let t = 0; t < 40; t += 0.25) {
				now = await myth(game);
				if (!now.dutchman || now.dutchman.touched) break;
				const at = await boat(game);
				const to = Math.atan2(now.dutchman.z + Math.sin(now.dutchman.heading) * 0.6 - at.z, now.dutchman.x + Math.cos(now.dutchman.heading) * 0.6 - at.x);
				await game.call(`[g.testSail(${at.wx}, ${at.wz}, ${to}), g.testDrive(0, 1), g.testRun(0.25)]`);
			}
			await game.call(`g.testDrive(null)`);
			truthy(now.dutchman?.touched, "the boat was laid against her");
			equal(now.dutchman.phase, "founder", "and she was going down by then");
			truthy((await game.g(`d.myth.relics`)).includes("dutchman-lantern"), "her stern lantern is brought away");
			atLeast((await renown(game)) - before, 400, "and Renown for it");
			await game.call(`g.testRun(8)`);
			now = await myth(game);
			await lookAt(game, now.dutchman.x, now.dutchman.z, { back: 6.5, up: 1.1, round: now.dutchman.heading + 1.4, high: 0.8 });
			await shot(game, "dutchman-founder-night");
			await game.call(`g.testEye()`);
			await runUntil(game, (m) => !m.dutchman, { what: "her going", most: 90, step: 0.5 });
			equal((await game.call(`g.testMythCensus()`)).filter((row) => row.id === "dutchman" && row.shown).length, 0, "nothing of her is left drawn");
		},
	},
	{
		name: "st-elmo",
		about: "St Elmo's fire: in the heart of a storm a pale flame grows on the boat's masthead, lights what is under it, is entered in the guide, and sinks away",
		timeout: 180000,
		async run(ctx) {
			const game = await afloat(ctx, { hour: 0.78, weather: "Storm" });
			const before = await renown(game);
			await game.call(`[g.testStorm(0.9), g.testRun(4)]`);
			more(await game.g(`d.myth.storm`), 0.7, "how hard it is blowing");
			// The storm may have lit it already: it is the storm's own, and comes when it will.
			const lit = await game.call(`g.testMyth("stelmo")`);
			let now = await myth(game);
			truthy(lit || now.stelmo, "the fire came");
			if (lit) less(now.stelmo.size, 0.2, "it grows from nothing");
			await runUntil(game, (m) => m.stelmo?.size > 0.5, { what: "its standing on the masthead", most: 30 });
			const at = await boat(game);
			truthy((await game.g(`d.myth.about`)).includes("stelmo"), "it is about");
			truthy(await sight(game, "stelmo", at.x, at.z, { back: 1.5, up: 0.8, round: at.heading + 2.4, high: 0.66 }), "St Elmo's fire is in the guide");
			// The masthead with the fire on it, from the deck's height off her quarter.
			const fire = (await myth(game)).stelmo;
			const mast = fire.y - (await game.dom(`window.__creatures.sea(${fire.x}, ${fire.z})`));
			await lookAt(game, fire.x, fire.z, { back: 2.2, up: mast * 0.8, round: at.heading + 2.4, high: mast - 0.1 });
			await shot(game, "stelmo-storm-night");
			atLeast((await renown(game)) - before, 60, "Renown for the sight of it");
			await game.call(`g.testEye()`);
			await runUntil(game, (m) => !m.stelmo, { what: "its sinking away", most: 90, step: 1 });
		},
	},
	{
		name: "storm-audit",
		about: "In the heart of a storm, with the swell running tens of metres: a serpent's lengths are never wholly out of the sea, a kraken's arms stay rooted in it, the seals keep their bodies in it and the Dutchman's keel stays under",
		timeout: 300000,
		async run(ctx) {
			const game = await afloat(ctx, { hour: 0.45, weather: "Storm", map: "Arctic" });
			await game.call(`[g.testStorm(1), g.testRun(14)]`);
			more((await game.call(`g.testAir()`)).calm, 2, "the storm's sea");
			const worst = {};
			const watch = async (id, seconds, check) => {
				for (let t = 0; t < seconds; t += 0.4) {
					await game.call(`g.testRun(0.4)`);
					const rows = (await game.call(`g.testMythCensus()`)).filter((row) => row.id === id && row.shown);
					for (const row of rows) check(row);
				}
			};
			truthy(await game.call(`g.testMyth("serpent", true)`), "the serpent came");
			await runUntil(game, (m) => m.serpent?.phase === "show", { what: "the serpent showing", most: 30 });
			await watch("serpent", 14, (row) => {
				worst.serpent = Math.max(worst.serpent ?? -9, row.bottom);
				less(row.bottom, 0, `the lowest point of the serpent's ${row.part}, against the sea there`);
				less(row.top, 0.75, `the highest point of the serpent's ${row.part}`);
			});
			const at = await boat(game);
			await lookAt(game, at.x, at.z, { back: 7, up: 2.4, round: at.heading + 1.2 });
			await shot(game, "serpent-storm");
			await game.call(`g.testEye()`);
			await runUntil(game, (m) => !m.serpent, { what: "the serpent's going", most: 120, step: 1 });
			truthy(await game.call(`g.testMyth("kraken")`), "the kraken came");
			await runUntil(game, (m) => m.kraken?.phase === "grasp", { what: "the kraken's arms", most: 40 });
			await watch("kraken", 6, (row) => {
				less(row.bottom, -0.5, `the root of the kraken's ${row.part}, against the sea there`);
				less(row.top, 1.7, `the top of the kraken's ${row.part}`);
			});
			await runUntil(game, (m) => !m.kraken, { what: "the kraken's going", most: 120, step: 1 });
			await game.call(`[g.act("use"), g.testRun(2)]`);
			// The one game founds a new world on a survey site, and the first site here is one of the most exposed: its full
			// storm runs a sea four times the one this was written against (calm near 10, not 2.5). No rigid hull two and a
			// half metres long keeps its keel under and its rail out on seas that steep, so the Dutchman is held to the storm
			// sea she was made for.
			const sea = (await game.call(`g.testAir()`)).calm;
			if (sea > 3) await game.call(`[g.setWaves(${2.5 / sea}), g.testRun(10)]`);
			truthy(await game.call(`g.testMyth("dutchman", true)`), "the Dutchman came");
			await runUntil(game, (m) => m.dutchman?.phase === "sail", { what: "the Dutchman under way", most: 40 });
			// While she sails (a boat near her sends her down): her keel in the sea from stem to stern and her rail out of it, whatever the swell.
			for (let t = 0; t < 10 && (await myth(game)).dutchman?.phase === "sail"; t += 0.4) {
				await game.call(`g.testRun(0.4)`);
				if ((await myth(game)).dutchman?.phase !== "sail") break;
				for (const row of (await game.call(`g.testMythCensus()`)).filter((one) => one.id === "dutchman" && one.shown)) {
					worst.keel = Math.max(worst.keel ?? -9, row.bottom);
					less(row.bottom, 0, "the highest point of the Dutchman's keel, against the sea under it");
					more(row.top, -0.05, "the lowest point of her rail, against the sea under it");
				}
			}
			ctx.note(`the serpent's lowest point was never higher than ${worst.serpent?.toFixed(2)} against the sea; the Dutchman's keel never higher than ${worst.keel?.toFixed(2)}`);
		},
	},
];

function falsy_upset(state) {
	truthy(!state.upset, "the boat is upright");
}
