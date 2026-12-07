/**
 * The Colonist's game (inside the game it is called Survival): one person on a length of quay off a tropical
 * island. The opening, the body's limits, the water and what lives in it, the land and what comes out on it after
 * dark, gathering, levels, and what the Supplier takes in place of credits.
 */
import { atLeast, atMost, close, equal, falsy, includes, less, matches, more, truthy } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

/** A new Colonist, with the opening cards already told unless `opening` is asked for. */
const colonist = async (ctx, { opening = false, ...options } = {}) => {
	const game = await ctx.open(options);
	await game.begin({ play: "Colonist", mode: "Medium", name: "Mara Voe" });
	if (!opening) {
		await game.call(`g.testOpening(true)`);
		await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
	}
	return game;
};
/** Answers any card that has come up, so that it does not sit over the next thing. */
const clearCards = async (game) => {
	for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
};
const BODY = `({ lives: d.body.lives, breath: d.body.breath, hunger: d.body.hunger, bag: d.body.bag, store: d.body.store, carried: d.body.carried, xp: d.body.xp, level: d.body.level, kit: d.body.kit, firsts: d.body.firsts, harvested: d.body.harvested, escaped: d.body.escaped, nights: d.body.nights, friends: d.body.friends })`;
const WHERE = `({ wet: d.swimmer.wet, depth: d.swimmer.depth, ashore: d.swimmer.ashore, aboard: d.me.aboard, x: d.me.x, z: d.me.z, exit: d.swimmer.exit, floor: d.swimmer.floor, ground: d.swimmer.ground })`;

export default [
	{
		name: "opening",
		about: "New → Colonist → difficulty → survey → Establish: the Tropics, three lives, ten credits, a name, and four opening cards in order, which give no experience",
		async run(ctx) {
			const game = await colonist(ctx, { opening: true });
			const start = await game.g(`({ play: d.play, credits: d.credits, climate: g.town().climate, uses: d.areas.map((a) => a.use).sort(), name: d.body.name, land: d.shore.land, body: ${BODY} })`);
			equal(start.play, "survival", "how the game is played");
			equal(start.climate, "lagoon", "a colonist's story is always in the Tropics");
			equal(start.land, true, "there is an island");
			equal(start.credits, 10, "credits a colonist begins with");
			equal(start.name, "Mara Voe", "the name given on the start screen");
			equal([start.body.lives, start.body.kit], [3, { life: 3, carry: 12, breath: 20, pace: 1 }], "lives and kit at level 1");
			equal([start.body.level, start.body.xp, start.body.hunger], [1, 0, 100], "level, experience and hunger at the start");
			equal(start.uses, ["bare", "port"], "the quay and one deck");
			// Four cards, each answered on the card itself. They are told, not earned: none is worth experience.
			const told = [];
			for (let n = 0; n < 4; n++) {
				await game.waitFor(`d.saga.telling && d.saga.kind === "opening"`, { timeout: 20000, what: `opening card ${n + 1}` });
				await game.waitVisible("[data-incident]");
				const card = await game.text("[data-incident]");
				if (n === 0) includes(card, "Mara Voe", "the first card is in the survivor's own name");
				told.push(await game.answer(0, { click: true }));
			}
			equal(new Set(told).size, 4, `four different cards (${told})`);
			await game.waitFor(`d.body.opened === 4`, { what: "the opening to be counted as told" });
			const after = await game.g(`({ xp: d.body.xp, choices: d.story.choices, seen: d.story.seen })`);
			equal(after.xp, 0, "experience for the opening's four cards");
			atLeast(Object.keys(after.choices).length, 1, "the opening's last card asks something that is remembered");
			// The readouts are a colonist's.
			await game.waitText("[data-hud]", /COLONIST · MARA VOE/i);
			// The first level is still to be earned.
			matches(await game.waitText("[data-self]", /LEVEL \| 1/i), /LIVES \| 3 .*BAG \| 0 \/ 12/i, "the body's readouts");
			matches(await game.text("[data-prompt]"), /FISH/i, "what can be done on the quay");
		},
	},
	{
		name: "fish-eat",
		about: "F casts the net off the quay for a fish, and not again until it is back in; hunger falls with time; R eats a fish and it feeds",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.page.press("f");
			await game.waitFor(`(d.body.bag.fish ?? 0) >= 1`, { what: "a fish in the bag" });
			const first = await game.g(`({ fish: d.body.bag.fish, out: d.netOut, xp: d.body.xp, harvested: d.body.harvested })`);
			more(first.out, 0, "seconds until the net is back in");
			more(first.xp, 0, "experience for a fish landed");
			matches(await game.text("[data-prompt]"), /NET IS OUT/i, "the prompt while the net is out");
			await game.page.press("f");
			await sleep(300);
			equal(await game.g(`d.body.bag.fish`), first.fish, "fish after casting again too soon");
			await game.waitFor(`d.netOut <= 0`, { timeout: 10000, what: "the net to come back in" });
			await game.page.press("f");
			await game.waitFor(`d.body.bag.fish > ${first.fish}`, { what: "a second cast to land" });
			// Hunger runs down with the day.
			const h0 = await game.g(`d.body.hunger`);
			await sleep(1200);
			less(await game.g(`d.body.hunger`), h0, "hunger a second on");
			// Fed, there is nothing to eat for; hungry, R eats one fish.
			falsy(/\bEAT\b/i.test(await game.text("[data-prompt]")), "Eat is offered to someone who is full");
			await game.call(`g.testBody({ hunger: 30 })`);
			await until(async () => /EAT/i.test(await game.text("[data-prompt]")), { what: "Eat to be offered when hungry" });
			const before = await game.g(BODY);
			await game.page.press("r");
			await game.waitFor(`d.body.bag.fish === ${before.bag.fish - 1}`, { what: "a fish to be eaten" });
			const after = await game.g(BODY);
			close(after.hunger - before.hunger, 25, 0.5, "what a fish feeds");
			// One for the meal; and six more if the first hour's "Eat a fish" was paid in the same moment.
			truthy([1, 7].includes(after.xp - before.xp), `experience for a meal (${after.xp - before.xp})`);
			// Hungry is slower, and it shows.
			await game.call(`g.testBody({ hunger: 4 })`);
			await game.waitText("[data-self]", /HUNGRY|STARV/i);
		},
	},
	{
		name: "swim",
		about: "J vaults the rail into the water; W swims; E calls the tug and climbs aboard; the ladder's foot takes a swimmer back up",
		async run(ctx) {
			const game = await colonist(ctx);
			const dry = await game.g(WHERE);
			equal([dry.wet, dry.ashore], [false, false], "on the quay at the start");
			await game.page.press("j");
			// The plunge takes them under for a moment; they come up by themselves.
			await game.waitFor(`d.swimmer.wet && !d.swimmer.moving && d.swimmer.depth === 0`, { what: "to be in the water, at the surface" });
			const wet = await game.g(WHERE);
			truthy((await game.g(`d.body.firsts`)).includes("dive"), "going in is the first dive");
			equal(wet.exit.kind, "ladder", "the nearest way out");
			const afloat = await game.text("[data-prompt]");
			truthy(/SWIM/i.test(afloat) && /DIVE/i.test(afloat), `what can be done in the water (${afloat})`);
			// Swimming moves, at a swimmer's pace.
			await game.hold("w", 1500);
			const swum = await game.g(WHERE);
			const went = Math.hypot(swum.x - wet.x, swum.z - wet.z);
			more(went, 0.3, "metres swum in a second and a half");
			less(went, 3, "metres swum in a second and a half");
			// To the foot of the ladder, which hangs on the far side of the quay: under the hull, then up. Face it and
			// swim until it is overhead, surface, and close the last of the distance on top.
			await game.hold("c", 700);
			await game.waitFor(`d.swimmer.depth > 0.5`, { what: "to be deep enough to pass under the hull" });
			const toLadder = async (within) => {
				for (let n = 0; n < 40; n++) {
					const at = await game.g(`({ x: d.me.x, z: d.me.z, exit: d.swimmer.exit })`);
					if (at.exit?.kind === "ladder" && at.exit.d < within) return;
					await game.call(`g.camera.face(${Math.atan2(at.exit.z - at.z, at.exit.x - at.x)})`);
					await game.hold("w", 200);
				}
			};
			await toLadder(0.35);
			await game.page.keyDown(" ");
			await game.waitFor(`d.swimmer.depth === 0`, { timeout: 15000, what: "to surface by the ladder" });
			await game.page.keyUp(" ");
			await toLadder(0.4);
			const foot = await game.g(`d.swimmer.exit`);
			less(foot.d, 0.6, "distance to the ladder's foot");
			await until(async () => /CLIMB/i.test(await game.text("[data-prompt]")), { timeout: 5000, what: `Climb to be offered at the foot of the ladder (${JSON.stringify(foot)}; the prompt reads "${await game.text("[data-prompt]")}")` });
			await game.page.press("e");
			await game.waitFor(`!d.swimmer.wet && !d.swimmer.moving`, { what: "to be back on the deck" });
			more((await game.g(`d.swimmer.eye`)).y, 0, "eye level on the deck");
			// Back in, and out by the tug: E calls it, E again climbs aboard.
			await game.page.press("j");
			await game.waitFor(`d.swimmer.wet && !d.swimmer.moving && d.swimmer.depth === 0`, { what: "to be in the water again" });
			// Clear of any ladder first: within reach of one, E climbs it.
			for (let n = 0; n < 20; n++) {
				const at = await game.g(`({ x: d.me.x, z: d.me.z, exit: d.swimmer.exit })`);
				if (at.exit.d > 0.8) break;
				await game.call(`g.camera.face(${Math.atan2(at.z - at.exit.to.z, at.x - at.exit.to.x)})`);
				await game.hold("w", 400);
			}
			await until(async () => /CALL THE TUG/i.test(await game.text("[data-prompt]")), { what: "Call the tug to be offered" });
			await game.page.press("e");
			await until(async () => /CLIMB ABOARD THE TUG/i.test(await game.text("[data-prompt]")), { timeout: 40000, what: `the tug to come alongside and Climb aboard to be offered (the prompt reads "${await game.text("[data-prompt]")}")` });
			await game.page.press("e");
			await game.waitFor(`!d.swimmer.wet && d.me.aboard >= 0`, { what: "to be aboard the tug" });
			truthy(await game.exists("[data-helm]"), "the helm's instruments are on the page");
		},
	},
	{
		name: "dive",
		about: "C dives: breath runs down under water and the readout shows it; the seabed stops the dive; Space surfaces and breath comes back",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`g.testSwim(true)`);
			await game.waitFor(`d.swimmer.wet`);
			await game.page.press("c");
			await game.waitFor(`d.swimmer.depth > 0.3`, { what: "to be under the water" });
			matches(await game.waitText("[data-self]", /BREATH/i), /BREATH \| \d+ S/i, "the breath readout");
			const b0 = await game.g(`d.body.breath`);
			less(b0, 20, "breath once under");
			// Down as far as it goes: never through the bottom.
			await game.hold("c", 2500);
			const deep = await game.g(WHERE);
			more(deep.depth, 2, "depth after holding C");
			less(deep.depth, -deep.floor + 0.01, "depth against the seabed");
			less(await game.g(`d.body.breath`), b0, "breath deeper down");
			less((await game.g(`d.camera`)).y, 0, "the eye is under the surface");
			// Up: breath comes back at the surface, to all of it.
			await clearCards(game);
			await game.page.keyDown(" ");
			await game.waitFor(`d.swimmer.depth === 0`, { timeout: 20000, what: "to surface" });
			await game.page.keyUp(" ");
			await game.waitFor(`d.body.breath >= d.body.kit.breath - 0.01`, { timeout: 15000, what: "breath to come back" });
			// Out of breath under water costs a life, and puts the swimmer back on the quay.
			await game.call(`[g.testSwim(true, 3), g.testBody({ breath: 0.4 })]`);
			await game.waitFor(`d.body.lives === 2`, { timeout: 15000, what: "a life to be lost to drowning" });
			await game.waitFor(`!d.swimmer.wet && !d.body.fading`, { timeout: 20000, what: "to be brought back to the quay" });
			truthy((await game.g(`d.body.firsts`)).includes("hurt"), "being hurt is a first");
		},
	},
	{
		name: "harvest",
		about: "Everything that can be gathered, wherever it lies: F takes it into the bag, it is gone from the world (a shoal after five throws), and the bag is stowed at the quay",
		timeout: 150000,
		async run(ctx) {
			const game = await colonist(ctx);
			const kinds = await game.g(`d.harvest.kinds`);
			// What the island's water holds: every item there is, and each of the four places things lie.
			const items = new Set(Object.keys(kinds).map((key) => key.split(":")[0]));
			for (const item of ["wood", "scrap", "stone", "shell", "kelp", "ore", "pearl", "fish", "fruit"]) truthy(items.has(item), `${item} can be found (${[...items]})`);
			let taken = 0;
			for (const key of Object.keys(kinds).sort()) {
				const [item, lies] = key.split(":");
				await clearCards(game);
				// Room in the bag: back to the quay to stow it.
				if ((await game.g(`d.body.kit.carry - d.body.carried`)) < 3) {
					await game.call(`g.testSwim(false)`);
					await game.waitFor(`!d.swimmer.wet && !d.swimmer.ashore`, { what: "to be on the quay" });
					const carried = await game.g(`d.body.carried`);
					await game.call(`g.act("stow")`);
					await game.waitFor(`d.body.carried === 0`, { what: "the bag to be stowed" });
					atLeast(
						Object.values(await game.g(`d.body.store`)).reduce((a, b) => a + b, 0),
						carried,
						"what is in the store",
					);
				}
				const find = await game.call(`g.testFind(${JSON.stringify(item)}, ${JSON.stringify(lies)})`);
				truthy(find, `a ${item} lying ${lies}`);
				// The handle sets them down a step to the east of it: turn to face it, as the hand takes what is looked at.
				await game.call(`g.camera.face(Math.PI)`);
				await game.waitFor(`d.swimmer.reach && d.swimmer.reach.id === ${find.id}`, { what: `the ${item} (${lies}) to be within reach` });
				const where = await game.g(WHERE);
				equal([where.wet, where.ashore], [lies !== "land", lies === "land"], `where the swimmer is for a ${item} lying ${lies}`);
				const before = await game.g(BODY);
				await game.page.press("f");
				// A shoal that is bunched as the net goes out gives one more: which it is turns on the moment of the throw.
				const bonus = lies === "shoal" ? 1 : 0;
				await game.waitFor(`(d.body.bag[${JSON.stringify(item)}] ?? 0) >= ${(before.bag[item] ?? 0) + find.gives} && (d.body.bag[${JSON.stringify(item)}] ?? 0) <= ${(before.bag[item] ?? 0) + find.gives + bonus}`, {
					what: `${find.gives} ${item} (${lies}) in the bag`,
				});
				taken++;
				const after = await game.g(BODY);
				atLeast(after.harvested - before.harvested, find.gives, `gathered count for ${item} (${lies})`);
				atLeast(find.gives + bonus, after.harvested - before.harvested, `and no more than that for ${item} (${lies})`);
				// At least: a shark that came by and went away while this was going on is worth experience too.
				atLeast(after.xp - before.xp, 2 * find.gives, `experience for ${item} (${lies})`);
				if (lies === "shoal") {
					// A shoal gives five throws of the net, one every couple of seconds, and then scatters.
					truthy((await game.g(`d.swimmer.reach?.id ?? null`)) === find.id, "the shoal is still there after one throw");
					let throws = 1;
					for (; throws < 8 && (await game.g(`d.swimmer.reach?.id ?? null`)) === find.id; throws++) {
						await until(async () => !/NET IS OUT/i.test(await game.text("[data-prompt]")), { timeout: 8000, what: "the net to come back in" });
						const fish = await game.g(`d.body.bag.fish ?? 0`);
						await game.page.press("f");
						await game.waitFor(`(d.body.bag.fish ?? 0) > ${fish}`, { what: `throw ${throws + 1} to land` });
					}
					equal(throws, 5, "throws of the net before the shoal scatters");
					continue;
				}
				// It is gone from the world: the nearest of its kind is now another.
				const next = await game.g(`d.swimmer.reach?.id ?? null`);
				truthy(next !== find.id, `the ${item} (${lies}) just taken is still there`);
			}
			equal(await game.g(`d.harvest.taken`), taken, "things gone from the world");
			ctx.note(`${taken} kinds gathered: ${Object.keys(kinds).sort().join(", ")}`);
			// A full bag takes no more.
			await game.call(`g.testGive("stone", 40)`);
			const full = await game.g(`[d.body.carried, d.body.kit.carry]`);
			equal(full[0], full[1], "a bag filled past its limit holds its limit");
		},
	},
	{
		name: "shark",
		about: "A shark circles, then closes, with a warning each time; out of the water in time it is escaped, and too late it costs a life and half the bag",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testGive("wood", 6), g.testSwim(true)]`);
			await game.waitFor(`d.swimmer.wet`);
			await game.call(`g.testShark()`);
			await game.waitFor(`d.shark.mode === "circle"`, { what: "the shark to circle" });
			await game.waitText("[data-self-warn]", /SHARK CIRCLING/i);
			await game.waitFor(`d.shark.mode === "warn"`, { timeout: 20000, what: "the shark to close" });
			await game.waitText("[data-self-warn]", /SHARK CLOSING/i);
			// Out in time.
			await game.call(`g.testSwim(false)`);
			await game.waitFor(`d.shark.mode === "none" && d.body.escaped === 1`, { timeout: 15000, what: "the shark to give up" });
			const safe = await game.g(BODY);
			equal(safe.lives, 3, "lives after getting out in time");
			equal(safe.bag.wood, 6, "the bag after getting out in time");
			truthy(safe.firsts.includes("shark"), "meeting a shark is a first");
			more(safe.xp, 0, "experience for a shark got away from");
			await game.waitText("[data-self-warn]", /^$/);
			// Too late.
			await clearCards(game);
			await game.call(`g.testSwim(true)`);
			await game.waitFor(`d.swimmer.wet`);
			await game.call(`g.testShark()`);
			await game.waitFor(`d.body.lives === 2`, { timeout: 40000, what: "the shark to bite" });
			await game.waitText("[data-fade]", /A SHARK TOOK YOU · 2 LIVES LEFT/i);
			await game.waitFor(`!d.swimmer.wet && !d.body.fading`, { timeout: 20000, what: "to come to on the quay" });
			const bitten = await game.g(BODY);
			equal(bitten.bag.wood, 3, "half of each stack in the bag is lost with a life");
			truthy(bitten.firsts.includes("hurt"), "being hurt is a first");
			equal(await game.g(`d.body.escaped`), 1, "sharks got away from");
		},
	},
	{
		name: "shark-counter",
		about: "The ring comes up as a shark closes, well before the moment; struck each time in the moment, it is driven off with no life lost",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`g.testSwim(true)`);
			await game.waitFor(`d.swimmer.wet`);
			await game.call(`g.testShark()`);
			await game.waitFor(`d.shark.mode === "warn"`, { timeout: 20000, what: "the shark to close" });
			await game.waitFor(`d.fight.cue !== null`, { what: "the ring" });
			more(await game.g(`d.fight.cue.opens`), 0.4, "seconds of warning before the moment opens");
			// A hand in the page strikes as soon as the moment is open, each time it comes round.
			await game.call(`(window.__striker = setInterval(() => { const g = window.__game(); const d = g?.debug(); if (d && d.fight.cue && d.fight.cue.opens <= 0 && d.shark.mode === "charge") g.act("counter"); }, 20), true)`);
			await game.waitFor(`d.body.escaped >= 1`, { timeout: 40000, what: "the shark to be driven off" });
			await game.call(`(clearInterval(window.__striker), true)`);
			equal(await game.g(`d.body.lives`), 3, "lives after driving a shark off");
		},
	},
	{
		name: "crane",
		about: "At the wreck, X takes the tug's crane in hand; swung and reached out over a crate with the wheel and throttle, Space hooks it, and it comes up into the locker",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.setWeather("Clear"), g.testNight(0.2), g.testTech("boatArm"), g.testGo("wreck")]`);
			await game.call(`g.act("arm")`);
			truthy(await game.g(`d.motion.crane !== null`), "the crane is in hand");
			// Swing it round until the hook is over a crate, reaching out as it goes.
			let near = Infinity;
			for (let n = 0; n < 160 && near > 0.45; n++) {
				await game.call(`[g.testDrive(1, ${n % 40 < 20 ? 0.4 : -0.4}), g.testRun(0.1)]`);
				near = await game.g(`Math.min(...g.testPlaces().crates.filter((c) => !c.up).map((c) => Math.hypot(c.x - d.motion.hook[0], c.z - d.motion.hook[2])))`);
			}
			await game.call(`g.testDrive(0, 0)`);
			less(near, 0.55, "the hook brought over a crate");
			await game.call(`g.act("hook")`);
			truthy(await game.g(`d.motion.lift !== null && d.motion.lift.crate >= 0`), "the hook goes down to the crate");
			await game.call(`g.testRun(3)`);
			const after = await game.g(`({ lift: d.motion.lift, scrap: d.body.store.scrap ?? 0, up: g.testPlaces().crates.filter((c) => c.up).length })`);
			equal(after.lift, null, "the lift is over");
			equal(after.up, 1, "one crate up");
			more(after.scrap, 0, "scrap from the crate in the locker");
			await game.call(`g.act("arm")`);
			equal(await game.g(`d.motion.crane`), null, "the crane stowed");
		},
	},
	{
		name: "boats",
		about: "The dinghy sails on the wind and says its point of sail; the electric skiff is a little slower than the tug and the speedboat outruns both; the sub dives on its battery, says its depth, and is charged at the quay and nowhere else",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.setWeather("Windy"), g.testNight(0.2), g.testTech("dinghy"), g.testTech("speedboat"), g.testTech("sub"), g.testGo("wreck")]`);
			equal(await game.call(`g.testVessel("dinghy")`), "dinghy", "out in the dinghy");
			await game.call(`[g.testDrive(0, 1), g.testRun(5)]`);
			const sailing = await game.g(`({ speed: d.boat.speed, boom: d.boat.boom, helm: document.querySelector("[data-helm]")?.innerText ?? "" })`);
			more(sailing.speed, 0.3, "the dinghy under sail");
			matches(sailing.helm, /IN IRONS|CLOSE-HAULED|BEAM REACH|BROAD REACH|RUNNING/i, "the point of sail at the helm");
			falsy(/FUEL|BATTERY/i.test(sailing.helm), "no fuel readout under sail");
			truthy(Math.abs(sailing.boom) > 0.1, "the boom swung out");
			equal(await game.call(`g.testVessel("skiff")`), "skiff", "out in the skiff");
			await game.call(`[g.testDrive(0, 1), g.testRun(4)]`);
			const skiff = await game.g(`d.boat.speed`);
			await game.call(`g.testVessel("tug")`);
			await game.call(`[g.testDrive(0, 1), g.testRun(6)]`);
			const tug = await game.g(`d.boat.speed`);
			less(skiff, tug, "the electric skiff is slower than the tug");
			more(skiff, 0.7 * tug, "but not by much");
			// Back off the wreck first: the three of them run a long way between them, and there is land that way.
			await game.call(`[g.testDrive(0, 0), g.testGo("wreck"), g.testVessel("speedboat")]`);
			await game.call(`[g.testDrive(0, 1), g.testRun(4)]`);
			more(await game.g(`d.boat.speed`), 1.6 * tug, "the speedboat outruns them both");
			equal(await game.call(`[g.testDrive(0, 0), g.testGo("wreck"), g.testVessel("sub")][2]`), "sub", "out in the sub");
			await game.call(`[g.testDrive(0, 0), g.swim(-1), g.testRun(4), g.swim(0)]`);
			const under = await game.g(`({ depth: d.boat.depth, battery: d.boat.battery, helm: document.querySelector("[data-helm]")?.innerText ?? "" })`);
			more(under.depth, 1, "the sub under");
			less(under.battery, 20, "its 20 kWh battery running down");
			await game.waitText("[data-helm]", /M DOWN/i);
			await game.waitText("[data-helm]", /BATTERY/i);
			await game.call(`[g.swim(1), g.testRun(8), g.swim(0), g.testRun(6)]`);
			const up = await game.g(`({ depth: d.boat.depth, battery: d.boat.battery })`);
			less(up.depth, 0.05, "back on the surface");
			atMost(up.battery, under.battery, "and not charging there: a sub is charged at the quay");
			// Flat under the water, she drops her weight and comes up of herself.
			await game.call(`[g.swim(-1), g.testRun(4), g.swim(0), g.testFuel({ level: 0 }), g.testRun(1)]`);
			await game.call(`g.testRun(8)`);
			less(await game.g(`d.boat.depth`), 0.05, "flat, she comes up with no power");
			// Beside the quay the shore lead charges her.
			await game.call(`[g.testGo("quay"), g.testRun(6)]`);
			if ((await game.g(`d.boat.fuel.shore`)) > 0) more(await game.g(`d.boat.battery`), 0.5, "charging at the quay");
			await game.call(`g.testDrive(null)`);
		},
	},
	{
		name: "airtime",
		about: "In the heart of a storm the seas are gigantic, and a fast boat taken flat out over them leaves the water and lands again",
		async run(ctx) {
			const game = await colonist(ctx);
			// A fast boat: the jet ski (the skiff is electric now, and makes a hull's own five knots: she stays on the water).
			await game.call(`[g.testNight(0.3), g.testTech("jetski"), g.testGo("wreck"), g.testStorm(1)]`);
			equal(await game.call(`g.testVessel("jetski")`), "jetski", "out on the jet ski");
			// On an everyday sea she stays on the water, flat out or not.
			await game.call(`[g.testStorm(null), g.setWeather("Clear"), g.testRun(6), g.testDrive(0.15, 1), g.testRun(15), g.testDrive(0, 0), g.testRun(3)]`);
			less(await game.call(`g.testAir().longest`), 0.3, "no flights on a clear day");
			await game.call(`[g.testStorm(1), g.testRun(6)]`);
			const calm = await game.call(`g.testAir().calm`);
			await game.call(`[g.testStorm(0), g.testRun(6)]`);
			more(calm, (await game.call(`g.testAir().calm`)) * 2.5, "the heart of a storm runs far bigger seas than its edge");
			await game.call(`[g.testStorm(1), g.testRun(6), g.testDrive(0.15, 1), g.testRun(40)]`);
			const air = await game.call(`g.testAir()`);
			console.log("airtime", JSON.stringify(air));
			more(air.longest, 0.5, "a flight off a wave");
			less(air.longest, 4, "a flight, not a float");
			// A picture of one, for looking at.
			for (let n = 0; n < 200 && (await game.call(`g.testAir().lift`)) < 0.25; n++) await game.call(`g.testRun(0.05)`);
			await sleep(60);
			await game.page.screenshot("test-results/shots/airtime.png");
			// And from the helm, just under flat out, where the view stays behind their eyes.
			await game.call(`g.testDrive(0.1, 0.74)`);
			for (let n = 0; n < 300 && (await game.call(`g.testAir().lift`)) < 0.15; n++) await game.call(`g.testRun(0.05)`);
			await sleep(60);
			await game.page.screenshot("test-results/shots/airtime-helm.png");
			await game.call(`[g.testDrive(0, 0.2), g.testRun(1.5)]`);
			await sleep(60);
			await game.page.screenshot("test-results/shots/storm-helm.png");
			await game.call(`[g.testDrive(null), g.testStorm(null)]`);
		},
	},
	{
		name: "villages",
		about: "Villages lie out on the water: one can be walked on from its jetty, is found with a card, and has caches put by whose things go into the bag; taken stays taken after a reload",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.setWeather("Clear"), g.testNight(0.25)]`);
			atLeast(await game.g(`d.villages.count`), 5, "villages on the sea");
			const on = await game.call(`g.testVillage(0)`);
			truthy(on && on.ground !== null, "the jetty is something to stand on");
			await game.call(`g.testRun(0.5)`);
			const found = await game.g(`({ seen: d.villages.seen, here: d.villages.here, wet: d.swimmer.wet })`);
			equal(found.wet, false, "standing, not swimming");
			includes(found.seen, "village-0", "the village is found");
			await game.waitText("[data-card], [data-incident]", new RegExp(found.here, "i"));
			await clearCards(game);
			await game.call(`[g.testVillage(0, 0), g.testRun(0.3)]`);
			equal(await game.g(`d.villages.cache`), "village-0:0", "the first cache in reach");
			const before = await game.g(`d.body.carried`);
			await game.call(`[g.act("fish"), g.testRun(0.3)]`);
			const after = await game.g(`({ carried: d.body.carried, taken: d.villages.taken })`);
			more(after.carried, before, "the cache's things in the bag");
			includes(after.taken, "village-0:0", "the cache taken");
			await game.reload();
			await game.resume();
			await game.call(`g.testRun(0.5)`);
			includes(await game.g(`d.villages.taken`), "village-0:0", "still taken after a reload");
			includes(await game.g(`d.villages.seen`), "village-0", "still found after a reload");
		},
	},
	{
		name: "creative",
		about: "A Creative colonist has every tool, piece of gear, fitting and boat from the start, and nothing kills them: a shark's bite and an empty breath cost no life",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`g.testRun(0.5)`);
			const kit = await game.g(`({ owned: d.living.owned, lives: d.body.lives })`);
			for (const id of ["knife", "spear", "torch", "lamp", "boatArm", "boatNet", "dinghy", "tug", "still", "sub", "fins", "mask"]) includes(kit.owned, id, `${id} from the start`);
			await game.call(`[g.testSwim(true, 1), g.testBody({ breath: 0 }), g.testRun(3)]`);
			equal(await game.g(`d.body.lives`), kit.lives, "no life lost to an empty breath");
			await game.call(`g.testShark()`);
			await game.call(`g.testRun(30)`);
			equal(await game.g(`d.body.lives`), kit.lives, "no life lost to a shark");
			equal(await game.g(`d.body.fading ?? false`), false, "not fading out");
		},
	},
	{
		name: "vehicles",
		about:
			"In Creative every boat is to hand anywhere on the water, picked by name over the instruments: tug, sailboat, skiff, speedboat, jet ski, mini-sub and seaplane; the speedboat is the fastest on the water; the seaplane lifts off at speed, climbs, and comes back down on the water",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testGo("wreck"), g.testRun(0.5)]`);
			const names = await game.dom(`[...document.querySelectorAll("[data-boats] [data-boat]")].map((b) => b.textContent)`);
			equal(names, ["Skiff", "Tug", "Sailboat", "Speedboat", "Jet ski", "Mini-sub", "Seaplane"], "every boat named over the instruments, the one they began with first");
			falsy(await game.visible("[data-helm-fuel]"), "no fuel to mind in Creative: no readout");
			const speeds = {};
			for (const id of ["skiff", "speedboat", "jetski"]) {
				await game.click(`[data-boat="${id}"]`);
				await game.waitFor(`d.boat?.vessel === "${id}"`, { what: `out in the ${id}` });
				await game.call(`[g.testDrive(0, 0.74), g.testRun(6)]`);
				speeds[id] = await game.call(`g.testAir().speed`);
				await game.call(`[g.testDrive(0, 0), g.testRun(0.3)]`);
				await sleep(60);
				await game.page.screenshot(`test-results/shots/vessel-${id}.png`);
				await game.call(`[g.testDrive(0, -1), g.testRun(5), g.testDrive(null)]`);
			}
			more(speeds.speedboat, speeds.skiff, "the speedboat outruns the skiff");
			equal(await game.dom(`document.querySelector('[data-boat="jetski"]').getAttribute("aria-pressed")`), "true", "the boat in use marked");
			await game.click(`[data-boat="plane"]`);
			await game.waitFor(`d.boat?.vessel === "plane"`, { what: "out in the seaplane" });
			await game.call(`[g.testDrive(0, 1), g.testRun(6), g.swim(1), g.testRun(3)]`);
			const up = await game.call(`g.testAir()`);
			more(up.alt, 1, "the seaplane in the air");
			await game.call(`[g.swim(0), g.testDrive(0.3, 1), g.testRun(1)]`);
			await sleep(60);
			await game.page.screenshot("test-results/shots/vessel-plane-flying.png");
			await game.call(`[g.testDrive(0, 0.2), g.testRun(25)]`);
			equal(await game.call(`g.testAir().alt`), 0, "let slow, she comes down on the water");
			await game.call(`g.testDrive(null)`);
		},
	},
	{
		name: "take-off",
		about: "With the real keys: W and Shift gather speed in the seaplane, Space lifts her off and climbs, C brings her down again",
		async run(ctx) {
			const game = await ctx.open({ query: { fast: "1" } });
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testGo("wreck"), g.testVessel("plane"), g.testRun(0.5)]`);
			await clearCards(game);
			await game.page.keyDown("w");
			await game.page.keyDown("Shift");
			await sleep(4000);
			const run = await game.call(`g.testAir()`);
			await game.page.keyDown(" ");
			await sleep(3000);
			const up = await game.call(`g.testAir()`);
			console.log("takeoff", JSON.stringify({ run, up }));
			more(run.speed, 3, "way on with W and Shift");
			more(up.alt, 0.5, "off the water with Space");
			await game.page.keyUp(" ");
			await game.page.keyDown("c");
			await sleep(4000);
			equal(await game.call(`g.testAir().alt`), 0, "down again with C");
			for (const key of ["c", "w", "Shift"]) await game.page.keyUp(key);
		},
	},
	{
		name: "helm",
		about:
			"Every boat is steered by a control a hand holds, the tug's wheel on its flying bridge, the sailboat's tiller, the skiff's, the speedboat's and the jet ski's wheel and bars, the sub's stick and the seaplane's yoke: through their eyes the fists close on it and stay on it as it is put hard over either way, and from above the colonist stands or sits at it",
		timeout: 180000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testGo("wreck"), g.testRun(0.5)]`);
			await clearCards(game);
			// One hand on the tiller's extension (the inboard one, whichever side the helm sits) and on the stick; both on the
			// wheels, the bars and the yoke.
			const BOTH = { tug: true, dinghy: false, skiff: true, speedboat: true, jetski: true, sub: false, plane: true };
			for (const [id, both] of Object.entries(BOTH)) {
				equal(await game.call(`g.testVessel("${id}")`), id, `out in the ${id}`);
				await game.call(`[g.setAbove(false), g.testLook(0), g.testDrive(0, 0), g.testRun(0.5)]`);
				const on = both ? `d.helm.right !== null && d.helm.right < 0.0015 && d.helm.left !== null && d.helm.left < 0.0015` : `(d.helm.right ?? d.helm.left ?? 1) < 0.0015`;
				await game.waitFor(on, { what: `the ${id}'s helm in hand` });
				const rest = await game.g(`d.helm`);
				for (const [way, ix] of [
					["starboard", 1],
					["port", -1],
				]) {
					await game.call(`[g.testDrive(${ix}, 0.3), g.testRun(1)]`);
					await game.waitFor(`Math.abs(d.helm.turn - ${ix}) < 0.05 && ${on}`, { what: `the ${id}'s helm hard over to ${way}, in hand` });
					const over = await game.g(`d.helm`);
					more(Math.hypot(...over.at.map((v, n) => v - rest.at[n])), 0.004, `the ${id}'s control turned to ${way} under the hand`);
					await sleep(60);
					await game.page.screenshot(`test-results/shots/helm-${id}-${way}.png`);
				}
				if (id === "plane") {
					// The yoke comes back under the hands as she is put to climb.
					await game.call(`[g.testDrive(0, 0.2), g.testRun(1)]`);
					await game.waitFor(`Math.abs(d.helm.turn) < 0.05 && ${on}`, { what: "the yoke level, in hand" });
					const level = await game.g(`d.helm`);
					// Space is let go of by the page's own keys on the next frame: the yoke is read while it is held.
					const back = await game.call(`(g.swim(1), g.testRun(1), g.debug().helm)`);
					more(back.pull, 0.9, "the yoke pulled right back");
					less(Math.max(back.right, back.left), 0.0015, "both hands still on the yoke");
					more(Math.hypot(...back.at.map((v, n) => v - level.at[n])), 0.004, "the yoke pulled back under the hands");
					await sleep(60);
					await game.page.screenshot("test-results/shots/helm-plane-pull.png");
					await game.call(`[g.swim(0), g.testRun(0.5)]`);
				}
				await game.call(`[g.testDrive(0, 0), g.setAbove(true), g.testRun(0.5)]`);
				equal(await game.g(`d.helm.figure`), true, `someone at the ${id}'s helm, seen from above`);
				await game.call(`[g.testDrive(null), g.setAbove(false)]`);
			}
		},
	},
	{
		name: "shove",
		about: "A boat stops only where its hull touches a deck; a platform lying loose is pushed along by a boat that runs into it; and one on the tow line cannot be dragged through a deck",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testGo("wreck"), g.testRun(0.3)]`);
			// Straight at a deck from open water: stopped with the bow against it, not a boat's length off.
			const start = await game.call(`g.testAfloat()`);
			const deck = start.decks[0];
			const from = [1, 0, -1, 0].map((_, k) => ({ x: deck.x + 4 * Math.cos(k * 1.57 + 0.5), z: deck.z + 4 * Math.sin(k * 1.57 + 0.5) })).find((p) => start.decks.every((d) => Math.hypot(d.x - p.x, d.z - p.z) > 2.5));
			truthy(from, "open water beside the town");
			await game.call(`[g.testSail(${from.x + start.adrift.x}, ${from.z + start.adrift.z}, ${Math.atan2(deck.z - from.z, deck.x - from.x)}), g.testDrive(0, 0.5), g.testRun(6), g.testDrive(null)]`);
			const boat = await game.g(`d.boat`);
			const gap = Math.min(...start.decks.map((d) => Math.hypot(d.x - boat.x, d.z - boat.z)));
			less(gap, 1.75, "the tug's middle within a hull's half-length and a deck's breadth of the deck");
			more(gap, 1.0, "and not inside it");
			// A platform ordered, lying by the quay: run into, it moves.
			await game.call(`g.setTool("flotation")`);
			// Wherever the tug has come to rest against the deck, the view from her wheel is turned to the berth before it is tapped.
			await game.g(`[g.camera.face(Math.atan2(d.berths[0].z - d.boat.z, d.berths[0].x - d.boat.x), 0.3), g.testRun(0.5)]`);
			await sleep(300);
			const berth = await game.g(`g.testPoint(d.berths[0].x + d.drift.x, d.berths[0].z + d.drift.z)`);
			await game.call(`g.tap(${berth.x}, ${berth.y})`);
			await game.call(`g.setTool(null)`);
			await game.waitFor(`g.testAfloat().tows.some((t) => t.held)`, { what: "a platform lying on the water" });
			const lying = (await game.call(`g.testAfloat()`)).tows.find((t) => t.held);
			const a = Math.atan2(lying.z - boat.z, lying.x - boat.x);
			await game.call(`[g.testSail(${lying.x - 2.6 * Math.cos(a) + start.adrift.x}, ${lying.z - 2.6 * Math.sin(a) + start.adrift.z}, ${a}), g.testDrive(0, 0.6), g.testRun(6), g.testDrive(null)]`);
			const after = (await game.call(`g.testAfloat()`)).tows.find((t) => t.i === lying.i);
			if (after) more(Math.hypot(after.x - lying.x, after.z - lying.z), 0.3, "the platform pushed along");
			// On the line and hauled straight across the town: it never comes nearer a deck than its own breadth.
			if (after) {
				await game.call(`[g.testSail(${after.x + 2 + start.adrift.x}, ${after.z + start.adrift.z}, 0), g.testRun(0.2), g.act("hook"), g.testRun(0.3)]`);
				if ((await game.call(`g.testAfloat().towing`)) >= 0) {
					const far = { x: deck.x * 2 - after.x, z: deck.z * 2 - after.z };
					let least = 99;
					for (let n = 1; n <= 30; n++) {
						await game.call(`[g.testSail(${after.x + 2 + ((far.x - after.x) * n) / 30 + start.adrift.x}, ${after.z + ((far.z - after.z) * n) / 30 + start.adrift.z}), g.testRun(0.25)]`);
						const now = await game.call(`g.testAfloat()`);
						if (now.towing < 0) break;
						least = Math.min(least, ...now.decks.map((d) => Math.hypot(d.x - now.tow.x, d.z - now.tow.z)));
					}
					more(least, 1.6, "the platform on the line kept off the decks");
					ctx.note(`towed platform's nearest to a deck: ${least.toFixed(2)}`);
				} else ctx.note("could not take the platform in tow");
			}
		},
	},
	{
		name: "stack",
		about: "Upper decks stack: four over a deck and no more; a house goes on each; the colonist walks up the stairs from the water deck to the top, storey by storey, and back down; taking the top one off leaves the rest; all of it is there after a reload",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const first = await game.call(`g.testUpper()`);
			more(first, 0, "an upper deck over the bare deck");
			const j = first % 100000;
			let top = first;
			for (let n = 2; n <= 4; n++) {
				equal(await game.call(`g.testBuildAt(${top}, "house")`), true, `a house on deck ${n - 1} of the stack`);
				top = await game.call(`g.testUpper(${top})`);
				equal(Math.floor(top / 100000), n, `deck ${n} of the stack`);
			}
			equal(await game.call(`g.testUpper(${top})`), -1, "a fifth is refused");
			equal(await game.g(`d.layers[0].storeys`), 4, "four decks over the one on the water");
			await game.call(`g.testRun(1.5)`);
			// Up: onto the foot of each stair in turn.
			for (let n = 0; n < 4; n++) {
				const at = await game.call(`g.testStair(${j}, ${n}, 0.735, 0.4, 9)`);
				equal([at.level, at.stair], [n + 1, false], `up the stair from deck ${n} to deck ${n + 1}`);
				close(at.y, n + 1, 0.01, "its height");
			}
			await game.call(`g.testEye(${(await game.call(`g.presence()`)).x + 5}, 3.2, ${(await game.call(`g.presence()`)).z + 4}, ${(await game.call(`g.presence()`)).x}, 2.2, ${(await game.call(`g.presence()`)).z})`);
			await game.call(`g.testRun(0.1)`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/stack.png");
			await game.call(`g.testEye()`);
			// Down again: onto the head of each stair.
			for (let n = 4; n > 0; n--) {
				const at = await game.call(`g.testStair(${j}, ${n}, 0.625, 0.43, 9)`);
				equal([at.level, at.stair], [n - 1, false], `down the stair from deck ${n} to deck ${n - 1}`);
			}
			await game.call(`g.save()`);
			await game.reload();
			await game.resume();
			await game.call(`g.testRun(0.5)`);
			equal(await game.g(`d.layers[0].storeys`), 4, "four decks still, after a reload");
			equal((await game.g(`d.areas.filter((a) => a.use === "house").length`)) >= 3, true, "and the houses on them");
		},
	},
	{
		name: "sideways",
		about: "A deck is built out sideways from an upper deck, over open water, with nothing under it; it is walked onto straight from the deck beside it, built on, and built up from; it is all there after a reload",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const first = await game.call(`g.testUpper()`);
			more(first, 0, "an upper deck over the bare deck");
			let out = -1;
			for (let edge = 0; edge < 6 && out < 0; edge++) out = await game.call(`g.testBuildOut(${first}, ${edge})`);
			more(out, 0, "a deck built out over open water");
			equal(Math.floor(out / 100000), 1, "at the height of the deck it was built out from");
			await game.call(`g.testRun(1.2)`);
			// Walked onto from the deck beside it: no rail between them, and floor all the way.
			const over = await game.call(`g.testCross(${first}, ${out}, 5)`);
			equal([over.on, over.level, over.wet], [out % 100000, 1, false], "across onto the deck in the air");
			less(over.far, 0.9, "and on it, inside its rail");
			more(over.fromA, 1.2, "well clear of the deck they set out from");
			// Built on, and built up from, and out again from up there.
			equal(await game.call(`g.testBuildAt(${out}, "solar")`), true, "a build on the deck in the air");
			const upper = await game.call(`g.testUpper(${out})`);
			equal(Math.floor(upper / 100000), 2, "a deck over the deck in the air");
			let further = -1;
			for (let edge = 0; edge < 6 && further < 0; edge++) further = await game.call(`g.testBuildOut(${upper}, ${edge})`);
			more(further, 0, "and out sideways again from up there");
			await game.call(`g.testRun(1.2)`);
			const at = await game.call(`g.presence()`);
			await game.call(`[g.testEye(${at.x + 5}, 2.6, ${at.z + 4.5}, ${at.x}, 1.4, ${at.z}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/sideways.png");
			await game.call(`g.testEye()`);
			const before = await game.g(`d.areas.length`);
			await game.call(`g.save()`);
			await game.reload();
			await game.resume();
			await game.call(`g.testRun(0.5)`);
			equal(await game.g(`d.areas.length`), before, "every deck still there after a reload");
			equal(await game.g(`d.areas.some((a) => a.i === ${out} && a.use === "solar")`), true, "and what was built on the deck in the air");
		},
	},
	{
		name: "lower-deck",
		about:
			"Rooms hang under a deck, a level at a time, down to four; E at the deck's hatch goes down and E comes back up, C goes down the ladder a level; the room is walked about in and not out into the sea; K fits it out; a room under the deck beside joins it at the same level through a tunnel; the hull has nothing hanging through them; they are there after a reload",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const deck = await game.call(`g.testLower()`);
			more(deck, -1, "a room under a deck");
			equal(await game.call(`g.testLower(${deck})`), deck, "and a second level under it");
			const levels = await game.g(`d.sea.find((s) => s.j === ${deck}).fits.length`);
			equal(levels, 2, "two levels");
			more(await game.call(`g.testHatch(${deck})`), -1, "standing by the hatch");
			await game.call(`[g.act("use"), g.testRun(0.3)]`);
			await sleep(300);
			const down = await game.g(`({ y: d.me.y, deep: d.me.deep, cellar: d.me.cellar, eye: d.camera.y })`);
			equal(down.cellar, true, "down the hatch");
			equal(down.deep, 1, "into the top level");
			less(down.y, -1, "under the hull");
			less(down.eye, -0.5, "the eye under the sea");
			await game.call(`[g.act("dive"), g.testRun(0.3)]`);
			const deeper = await game.g(`({ y: d.me.y, deep: d.me.deep })`);
			equal(deeper.deep, 2, "C at the ladder: down a level");
			less(deeper.y, down.y - 0.2, "a storey further down");
			await game.call(`[g.testDrive(0, 0.6), g.testRun(4), g.testDrive(null)]`);
			equal(await game.g(`d.swimmer.wet`), false, "walked to its wall and not out into the water");
			const fit = await game.g(`d.sea.find((s) => s.j === ${deck}).fits[1]`);
			await game.call(`[g.act("make"), g.testRun(0.2)]`);
			const refit = await game.g(`d.sea.find((s) => s.j === ${deck}).fits[1]`);
			equal(refit !== fit, true, `K fits it out as something else: ${fit} to ${refit}`);
			// A room under the deck beside, at the top level: the two join.
			// The quay stands on a pile, and a pile and rooms cannot share a deck: refused until it is taken up.
			const quay = await game.g(`d.areas.find((a) => a.use === "port").i`);
			equal(await game.call(`g.testLower(${quay})`), -1, "no rooms under a deck held by a pile");
			await game.call(`g.testUnpile(${quay})`);
			const beside = await game.call(`g.testLower()`);
			more(beside, -1, "a room under another deck");
			await game.call(`g.testRun(0.1)`);
			const rooms = await game.g(`d.sea`);
			const [a, b] = [rooms.find((s) => s.j === deck), rooms.find((s) => s.j === beside)];
			const apart = Math.hypot(b.x - a.x, b.z - a.z);
			less(apart, 1.8, "under the deck beside");
			{
				more(a.joins[0], 0, "the top level joins the room beside");
				const [ux, uz] = [(b.x - a.x) / apart, (b.z - a.z) / apart];
				equal(await game.call(`g.testInSea(${deck}, 1, ${ux * 0.8}, ${uz * 0.8})`), deck, "the tunnel is floor");
				equal(await game.call(`g.testInSea(${deck}, 1, ${ux * 1.0}, ${uz * 1.0})`), beside, "and goes on under the deck beside");
				equal(await game.call(`g.testInSea(${deck}, 1, ${-uz * 0.8}, ${ux * 0.8})`), -1, "no way out through a wall with nothing beside it");
				// Walked along it, under the deck beside.
				await game.call(`g.testInSea(${deck}, 1, ${ux * 0.6}, ${uz * 0.6})`);
				await game.call(`g.testTip(${Math.atan2(uz, ux)}, 0.05)`);
				await sleep(300);
				await game.page.screenshot("test-results/shots/lower-tunnel.png");
			}
			await game.call(`g.testInSea(${deck}, 1, 0.3, 0)`);
			await game.call(`g.testTip(${Math.PI}, 0.05)`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/lower-inside.png");
			await game.call(`g.testInSea(${deck}, 1)`);
			await game.call(`[g.act("use"), g.testRun(0.3)]`);
			close(await game.g(`d.me.y`), 0, 0.01, "back up on the deck");
			equal(await game.g(`d.me.cellar`), false, "out of the hatch");
			const at = await game.call(`g.presence()`);
			await game.call(`[g.testEye(${at.x + 3}, -1.3, ${at.z + 2.4}, ${at.x}, -1.3, ${at.z}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/lower-outside.png");
			await game.call(`g.testEye()`);
			equal(await game.call(`g.testRaiseLower(${deck})`), 1, "the bottom level taken away");
			await game.call(`g.save()`);
			await game.reload();
			await game.resume();
			await game.call(`g.testRun(0.5)`);
			equal(await game.g(`d.sea.find((s) => s.j === ${deck})?.fits.length`), 1, "the rooms, after a reload");
		},
	},
	{
		name: "glass-dome",
		about:
			"A glass dome stands under open water beside a deck with rooms under it and joins them through a tunnel; it is walked into from the rooms and fitted out; C at its moon pool goes out into the sea and E under it comes back up into it; the sea round it is solid to a swimmer; tapped again it goes a level deeper; it is there after a reload and can be taken away",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const deck = await game.call(`g.testLower()`);
			more(deck, -1, "a room under a deck");
			const dome = await game.call(`g.testDome(${deck}, undefined, "garden")`);
			more(dome, -1, "a dome beside it");
			await game.call(`g.testRun(0.1)`);
			const [one] = await game.g(`d.domes`);
			equal(one.level, 1, "at the first level");
			more(one.joins, 0, "joined to the room beside it");
			more(await game.g(`d.sea.find((s) => s.j === ${deck}).joins[0]`), 0, "and the room to it");
			const room = await game.g(`d.sea.find((s) => s.j === ${deck})`);
			const apart = Math.hypot(one.x - room.x, one.z - room.z);
			const [ux, uz] = [(one.x - room.x) / apart, (one.z - room.z) / apart];
			equal(await game.call(`g.testInSea(${deck}, 1, ${ux * 0.8}, ${uz * 0.8})`), deck, "the tunnel from the room");
			equal(await game.call(`g.testInSea(${deck}, 1, ${ux * 1.0}, ${uz * 1.0})`), dome, "goes on into the dome");
			// Inside, looking about.
			equal(await game.call(`g.testInSea(${dome}, 1, ${-ux * 0.3}, ${-uz * 0.3})`), dome, "standing in the dome");
			await game.call(`g.testTip(${Math.atan2(uz, ux)}, -0.25)`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/dome-inside.png");
			const fit = await game.g(`d.domes[0].fit`);
			await game.call(`[g.act("make"), g.testRun(0.2)]`);
			equal((await game.g(`d.domes[0].fit`)) !== fit, true, "K fits it out as something else");
			// Out through the moon pool, and back up into it.
			await game.call(`g.testInSea(${dome}, 1)`);
			await game.call(`[g.act("dive"), g.testRun(0.2)]`);
			const out = await game.g(`({ wet: d.swimmer.wet, depth: d.swimmer.depth, cellar: d.me.cellar })`);
			equal(out.wet, true, "C at the moon pool: into the sea");
			equal(out.cellar, false, "out of the dome");
			more(out.depth, 1, "under it");
			equal(await game.call(`g.testUnderPool(${dome})`), true, "under the moon pool");
			await game.call(`[g.act("use"), g.testRun(0.2)]`);
			const back = await game.g(`({ cellar: d.me.cellar, on: d.me.on, wet: d.swimmer.wet })`);
			equal([back.cellar, back.on, back.wet], [true, dome, false], "E: up into the dome");
			// From outside, in the water.
			await game.call(`[g.testEye(${one.x + ux * 1.8 + uz * 1.2}, -1.0, ${one.z + uz * 1.8 - ux * 1.2}, ${(one.x + room.x) / 2}, -1.0, ${(one.z + room.z) / 2}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/dome-outside.png");
			await game.call(`g.testEye()`);
			equal(await game.call(`g.testSinkDome(${dome})`), "Not with you in it", "not sunk with the colonist in it");
			await game.call(`g.testUnderPool(${dome})`);
			equal(await game.call(`g.testSinkDome(${dome})`), "", "tapped again: a level deeper");
			await game.call(`g.testRun(0.1)`);
			equal(await game.g(`[d.domes[0].level, d.domes[0].joins]`), [2, 0], "level 2, where nothing beside it is");
			await game.call(`g.save()`);
			await game.reload();
			await game.resume();
			await game.call(`g.testRun(0.5)`);
			equal(await game.g(`d.domes.map((d) => d.level)`), [2], "the dome, after a reload");
			equal(await game.call(`g.testRemoveDome(${dome})`), 0, "taken away");
		},
	},
	{
		name: "builder",
		about:
			"In Creative a number key takes a part of the building kit in hand: a click lays a deck where the hand points, another part goes in the same cell (a wall on its far edge), and Shift-click takes one away; a stair is climbed to the storey above and a wall there stops a walker; what is built is weighed against the sea; it is all there after a reload",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			await clearCards(game);
			const at = (await game.call(`g.testBlocks()`)).at;
			const box = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			const put = (x, y, z, id, turn = 0, colour = 0) => game.call(`g.testBlock(${at[0] + x}, ${y}, ${at[2] + z}, "${id}", ${turn}, ${colour})`);
			const count = async () => (await game.call(`g.testBlocks()`)).count;
			void [box, put, count];
			// A deck in hand with the 1 key; looking down at the planks ahead, a click lays one there.
			await game.page.press("1");
			equal(await game.call(`g.building()`), true, "a part in hand");
			await game.call(`g.testTip(0.6, 0.5)`);
			await sleep(200);
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.2)`);
			equal(await count(), 1, "a deck laid with a click");
			// The 2 key is a wall: it goes in the cell over the boards looked at, on its far edge.
			await game.page.press("2");
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.2)`);
			equal(await count(), 2, "a wall stood on it");
			await sleep(200);
			await game.page.screenshot("test-results/shots/builder-first.png");
			await game.page.click(box.x, box.y, 8);
			await game.call(`g.testRun(0.2)`);
			equal(await count(), 1, "Shift-click takes one away");
			// Out along +x: two decks, a stair up, a landing a storey over, and a wall across the end of it.
			for (const x of [4, 5]) await put(x, 0, 0, "floor");
			await put(6, 0, 0, "stair", 1);
			for (const x of [7, 8]) await put(x, 1, 0, "floor");
			await put(8, 1, 0, "wall", 1);
			const up = await game.call(`g.testHead(0, 6)`);
			close(up.y, 0.25, 0.01, "up the stair, a storey");
			equal(up.wet, false, "and stopped by the wall, on the landing");
			const cell = (await game.call(`g.testBlocks()`)).at;
			equal(cell[0] - at[0], 8, "at the wall across the landing");
			const drift = await game.g(`d.drift`);
			await game.call(`[g.testEye(${up.x + drift.x - 0.5}, 1.0, ${up.z + drift.z + 1.3}, ${up.x + drift.x - 0.3}, 0.5, ${up.z + drift.z}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/builder-steps.png");
			await game.call(`g.testEye()`);
			// Pontoons under the water carry what is built over it.
			const dry = await game.call(`g.testBlocks()`);
			less(dry.spare, 0, "all of it above the water, it has nothing to float on");
			for (let n = 0; n < 4; n++) await put(20 + n, -3, 0, "float");
			more((await game.call(`g.testBlocks()`)).spare, dry.spare + 20, "four pontoons under the water lift it");
			const all = await count();
			await game.call(`g.save()`);
			await game.reload();
			await game.resume();
			await game.call(`g.testRun(0.5)`);
			equal((await game.call(`g.testBlocks()`)).count, all, "every part still there after a reload");
		},
	},
	{
		name: "hotbar",
		about:
			"The bar of parts is out whenever a colonist is on foot: nine places, a few parts in them from the start; the wheel and the keys either side go along it with the empty hand between the last place and the first, a number takes a place in hand and the same again or Escape empties the hand; a click sets the part down and the right button takes it away; the middle button copies the part looked at into the bar; each picture is drawn once; the bar is kept in the save",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			await clearCards(game);
			const box = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			const bar = () => game.call(`g.bar()`);
			const count = async () => (await game.call(`g.testBlocks()`)).count;
			const pressed = () => game.dom(`[...document.querySelectorAll("[data-hotbar] [data-slot]")].findIndex((b) => b.getAttribute("aria-pressed") === "true")`);
			await game.waitVisible("[data-hotbar] [data-slot]");
			const first = await bar();
			equal([first.shown, first.at, first.slots.map((slot) => slot?.id)], [true, -1, ["floor", "wall", "window", "door", "rail", "roof", "stair", "float", "lamp"]], "the bar is out with an empty hand, and parts enough for a house in it");
			await game.waitDom(`[...document.querySelectorAll("[data-hotbar] [data-slot] img")].every((img) => img.complete && img.naturalWidth > 100)`, { what: "the nine pictures to be drawn" });
			const drawn = await game.call(`g.testThumbs()`);
			equal(drawn, 9, "one picture drawn for each place");
			falsy(/pick a part|1-9/i.test(await game.text("[data-prompt]")), "the prompts do not list the builder's keys");
			// The wheel goes along the bar; back past the first place is the empty hand, and back again the last place.
			await game.page.wheel(box.x, box.y, 100);
			await game.page.wheel(box.x, box.y, 100);
			equal([(await bar()).at, await game.call(`g.testBlocks().building`)], [1, "wall"], "two notches of the wheel: the second place, a wall in hand");
			await game.waitDom(`document.querySelector('[data-hotbar] [data-slot="1"]').getAttribute("aria-pressed") === "true"`, { what: "the wall's place to be marked" });
			for (let n = 0; n < 2; n++) await game.page.wheel(box.x, box.y, -100);
			equal([(await bar()).at, await game.call(`g.building()`)], [-1, false], "two notches back: the empty hand");
			await game.page.wheel(box.x, box.y, -100);
			equal((await bar()).at, 8, "and one more: the last place");
			// The keys either side of the bar's own do the same.
			await game.page.press("]");
			await game.page.press("]");
			equal((await bar()).at, 0, "the key for the part after, twice: through the empty hand to the first place");
			await game.page.press("[");
			equal((await bar()).at, -1, "the key for the part before: the empty hand");
			// A number takes a place in hand; the same again empties the hand, and so does Escape.
			await game.page.press("3");
			equal([(await bar()).at, await game.call(`g.testBlocks().building`)], [2, "window"], "3 is the window");
			await game.page.press("3");
			equal(await game.call(`g.building()`), false, "3 again puts it away");
			await game.page.press("6");
			await game.page.press("Escape");
			equal([(await bar()).at, await game.call(`g.building()`)], [-1, false], "Escape empties the hand");
			await game.waitDom(`document.querySelector("[data-hotbar] .hints").hidden`, { what: "the signs to go with the part" });
			equal(await pressed(), -1, "and no place of the bar is marked");
			// A click sets the deck down; the right button takes it away.
			await game.page.press("1");
			await game.call(`g.testTip(0.6, 0.5)`);
			await sleep(200);
			const mark = await game.call(`g.testGhost()`);
			equal([mark.shown, mark.red], [true, false], "the mark shows where the deck will go as soon as it is in hand");
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.3)`);
			equal(await count(), 1, "a click sets it down");
			const right = (type) => game.page.send("Input.dispatchMouseEvent", { type, x: box.x, y: box.y, button: "right", buttons: type === "mousePressed" ? 2 : 0, clickCount: 1, pointerType: "mouse" });
			await right("mousePressed");
			await right("mouseReleased");
			await game.call(`g.testRun(0.2)`);
			equal(await count(), 0, "the right button takes it away");
			// The middle button copies the part looked at into the bar: with an empty hand, into the first empty place.
			await game.page.click(box.x, box.y);
			await game.call(`[g.testRun(0.2), g.barSet(0, null), g.barSet(4, null), g.pickBlock(0), g.testRun(0.1)]`);
			equal([(await bar()).slots[0], (await bar()).at], [null, -1], "the deck's place emptied, the hand empty");
			const middle = (type) => game.page.send("Input.dispatchMouseEvent", { type, x: box.x, y: box.y, button: "middle", buttons: type === "mousePressed" ? 4 : 0, clickCount: 1, pointerType: "mouse" });
			await middle("mousePressed");
			await middle("mouseReleased");
			const copied = await bar();
			equal([copied.slots[0], copied.at, copied.slots[4]], [{ id: "floor", style: 0, colour: 0 }, 0, null], "the middle button puts the deck looked at in the first empty place, in hand");
			// Pictures are drawn once: all this choosing and copying has drawn no more than the nine.
			equal(await game.call(`g.testThumbs()`), drawn, "no picture drawn twice");
			// The bar is the save's: a bunk put in its fifth place is there after a reload.
			await game.call(`[g.barSet(4, { id: "bunk" }), g.barSet(1, { id: "wall", style: 2, colour: 3 }), g.save()]`);
			await game.reload();
			await game.resume();
			await game.call(`g.testRun(0.5)`);
			const kept = await bar();
			equal([kept.slots[4], kept.slots[1], kept.at], [{ id: "bunk", style: 0, colour: 0 }, { id: "wall", style: 2, colour: 3 }, -1], "the bar as it was left, with an empty hand");
		},
	},
	{
		name: "build-on-ground",
		about:
			"A part can be set down on the ground: a swimmer looking at the seabed is shown the cell that stands on it and a click marks it there for the drones, who build it; ashore the same on the land; a cell inside the ground is refused, and says why in a word and in words; and any cell there is can be asked about and built in by whoever else sets parts down (a builder drone), without a hand pointing at it",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			await clearCards(game);
			const box = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			const count = async () => (await game.call(`g.testBlocks()`)).count;
			const PONTOON = `{ id: "float", style: 0, colour: 0, turn: 0, pass: false }`;
			// In the water a little off the quay, just over the seabed, looking down at it with a pontoon in hand.
			const off = await game.g(`({ x: d.me.x + 6, z: d.me.z + 6 })`);
			await game.call(`[g.testSwimAt(${off.x}, -0.2, ${off.z}), g.testRun(0.2)]`);
			const floor = await game.g(`d.swimmer.floor`);
			less(floor, -0.5, "there is water to dive in");
			await game.call(`[g.testSwimAt(${off.x}, ${floor + 0.7}, ${off.z}), g.pickBlock(8), g.testTip(0.6, 1.0), g.testRun(0.1)]`);
			truthy(await game.visible("[data-hotbar] [data-slot]"), "the bar is out under the water");
			const mark = await game.call(`g.testGhost()`);
			equal([mark.shown, mark.red, mark.why, mark.part], [true, false, "", "float:0:0"], "the pontoon is drawn on the seabed where it will go, and not red");
			// The cell the look comes down on, and a press of the button the same moment (a swimmer bobs: a moment later it may be the next cell).
			const aim = await game.call(`(() => { const aim = g.builder.aim(); g.act("place"); return aim; })()`);
			truthy(aim.put, "the look comes down on a cell");
			const bed = await game.call(`g.testCellAt([${aim.put}])`);
			const under = await game.call(`g.builder.onGround(${bed.x + 0.06}, ${bed.z + 0.06})`);
			close(aim.put[1], under, 1, `the cell is the one standing on the seabed there (${aim.put} against storey ${under})`);
			await game.call(`g.testRun(0.3)`);
			// Under the water the click marks it, and a drone from under the quay builds it.
			equal([await count(), (await game.call(`g.testDrones()`)).queued], [0, 1], "a pontoon is marked on the seabed for the drones");
			equal(await game.call(`g.builder.refused([${aim.put}], ${PONTOON})`), "taken", "its cell is taken by the mark");
			await until(async () => (await game.call(`[g.testRun(2), g.testBlocks().count]`))[1] === 1, { timeout: 60000, what: "a drone to build the pontoon" });
			equal(await count(), 1, "and a drone sets it down on the seabed");
			// The same cell is taken; the cell three under it is in the ground: each says why.
			equal(await game.call(`g.builder.refused([${aim.put}], ${PONTOON})`), "taken", "the same cell again is refused: taken");
			const deep = [aim.put[0], aim.put[1] - 3, aim.put[2]];
			equal(await game.call(`[g.builder.refused([${deep}], ${PONTOON}), g.builder.why("buried")]`), ["buried", "That is inside the ground"], "a cell in the seabed is refused, in a word and in words");
			equal(await game.call(`g.builder.place([${deep}], ${PONTOON})`), "buried", "and nothing is built there");
			// The hand made to point into the ground: the mark is red, and the sign by the middle of the view says so.
			await game.call(`[g.testAimAt(${deep}), g.testRun(0.2)]`);
			const red = await game.call(`g.testGhost()`);
			equal([red.red, red.why], [true, "buried"], "the mark is red in the ground");
			await game.waitDom(`document.querySelector(".why svg")?.dataset.sign === "buried"`, { what: "the sign for in the ground" });
			equal(await game.words(".why .sr"), "That is inside the ground", "and the words for a screen reader");
			await game.call(`[g.testAimAt(null), g.testRun(0.1)]`);
			// Whoever else builds (a drone): any cell on the seabed, far from any hand, asked about and built in.
			const far = await game.call(`g.testCellAt([${aim.put[0] + 30}, 0, ${aim.put[2] + 30}])`);
			const storey = await game.call(`g.builder.onGround(${far.x + 0.06}, ${far.z + 0.06})`);
			const cell = [aim.put[0] + 30, storey, aim.put[2] + 30];
			less(storey, -2, "the seabed there is storeys under the water");
			equal(await game.call(`g.builder.refused([${cell}], ${PONTOON})`), "", "a cell standing on the seabed far off can be built in");
			equal(await game.call(`g.builder.place([${cell}], ${PONTOON})`), "", "and a part is set down there with no hand pointing at it");
			equal(await count(), 2, "it is built");
			equal(await game.call(`g.builderUndo()`), true, "and can be undone like any other");
			equal(await count(), 1, "it is gone again");
			await sleep(200);
			await game.page.screenshot("test-results/shots/build-seabed.png");
			// Ashore: looking down at the land ahead, the cell is the one standing on the land, well over the level of the decks.
			const land = await game.call(`g.testAshore()`);
			truthy(land !== false && land !== null, "there is land to stand on");
			await game.call(`[g.testRun(0.3), g.pickBlock(0), g.pickBlock(1), g.testTip(0.6, 0.6), g.testRun(0.2)]`);
			const ashore = (await game.call(`g.testBlocks()`)).aim;
			truthy(ashore.put, "the look comes down on a cell ashore");
			const there = await game.call(`g.testCellAt([${ashore.put}])`);
			const high = await game.call(`g.builder.onGround(${there.x + 0.06}, ${there.z + 0.06})`);
			close(ashore.put[1], high, 1, `the cell stands on the land (${ashore.put} against storey ${high})`);
			equal((await game.call(`g.testGhost()`)).red, false, "the mark is not red on the land");
			const before = await count();
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.3)`);
			equal(await count(), before + 1, "a click sets a deck down on the land");
			await sleep(200);
			await game.page.screenshot("test-results/shots/build-ashore.png");
		},
	},
	{
		name: "hotbar-house",
		about:
			"A small house is built with the bar alone, on a desk with the keys and on a phone held sideways with a finger: with nothing gathered every place of the bar is pale and draws what it lacks; with driftwood, stone and scrap in the store each place counts how many can be made, and the counts go down as decks, walls, windows, a door, a roof and a lamp are set down; the house is weighed in the picker, in signs and figures. Pictures of each step are saved (HOTBAR_SHOTS, a folder)",
		timeout: 240000,
		async run(ctx) {
			const SHOTS = process.env.HOTBAR_SHOTS ?? "test-results/shots/hotbar";
			for (const phone of [false, true]) {
				const size = phone ? "phone" : "desk";
				const game = await ctx.open();
				if (phone) {
					await game.page.phone(844, 390);
					await game.reload();
				}
				await game.begin({ play: "Colonist", mode: "Medium", name: "Mara Voe" });
				await game.call(`g.testOpening(true)`);
				await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
				await game.call(`[g.testKnown(), g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testTip(0, 0.42), g.testRun(0.3)]`);
				await clearCards(game);
				const shot = (name) => game.page.screenshot(`${SHOTS}/${name}-${size}.png`);
				const at = (await game.call(`g.testBlocks()`)).at;
				const mid = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height * 0.42 }; })()`);
				const slots = () => game.dom(`[...document.querySelectorAll("[data-hotbar] [data-slot]")].map((b) => ({ n: b.querySelector("b").textContent, short: b.hasAttribute("data-short"), lack: [...b.querySelectorAll("i svg")].map((s) => s.dataset.sign) }))`);
				const count = async () => (await game.call(`g.testBlocks()`)).count;
				/** Takes place `n` of the bar in hand: its number on a desk, a tap on it on a phone. */
				const take = async (n) => {
					if ((await game.call(`g.bar().at`)) === n - 1) return;
					if (phone) await game.click(`[data-hotbar] [data-slot="${n - 1}"]`);
					else await game.page.press(String(n));
					await game.waitDom(`document.querySelector('[data-hotbar] [data-slot="${n - 1}"]').getAttribute("aria-pressed") === "true"`, { what: `place ${n} of the bar to be in hand` });
				};
				/** Turns the part in hand until it faces `want`: the turn key on a desk, the sign over the bar on a phone. */
				const turnTo = async (want) => {
					for (let n = 0; n < 4 && (await game.call(`g.builder.inHand().turn`)) !== want; n++) {
						if (phone) await game.click(`[data-hotbar] [data-do="turn"]`);
						else await game.page.press("/");
					}
					equal(await game.call(`g.builder.inHand().turn`), want, "the part turned to face the way it is wanted");
				};
				/** Sets the part in hand down in a cell: the hand pointed there, and a click (a tap) on the scene. */
				const set = async (x, y, z) => {
					const had = await count();
					await game.call(`[g.testAimAt(${at[0] + x}, ${y}, ${at[2] + z}), g.testRun(0.12)]`);
					// A click on the scene; on a phone the right half of it is the looking stick, so the sign over the bar sets the part down.
					if (phone) await game.click(`[data-hotbar] [data-do="place"]`);
					else await game.page.click(mid.x, mid.y);
					await game.call(`g.testRun(0.25)`);
					equal(await count(), had + 1, `a part set down at ${x}, ${y}, ${z}`);
				};
				// Nothing gathered: every place that costs anything is pale, and draws what it lacks.
				await game.waitVisible("[data-hotbar] [data-slot]");
				await game.waitDom(`[...document.querySelectorAll("[data-hotbar] [data-slot] img")].every((img) => img.complete && img.naturalWidth > 0)`, { what: "the bar's pictures to be drawn" });
				await sleep(400);
				await shot("1-idle-short");
				const poor = await slots();
				equal(
					poor.map((slot) => slot.short),
					Array(9).fill(true),
					"with nothing gathered, no part of the bar can be made",
				);
				equal([poor[0].lack, poor[3].lack, poor[5].lack, poor[7].lack], [["wood"], ["wood", "scrap"], ["wood", "stone"], ["credits"]], "a deck lacks driftwood, a door driftwood and scrap, a roof driftwood and stone, a foam pontoon credits");
				await take(1);
				await game.call(`[g.testAimAt(${at[0] + 3}, 0, ${at[2]}), g.testRun(0.4)]`);
				equal((await game.call(`g.testGhost()`)).why, "short", "the mark is red: not the stuff for a deck");
				await sleep(200);
				await shot("2-in-hand-short");
				// Gathered: each place counts how many of its part can be made.
				await game.call(`[g.testGive("wood", 60, true), g.testGive("stone", 12, true), g.testGive("scrap", 6, true), g.testCredits(40), g.testRun(0.2)]`);
				await game.waitDom(`document.querySelector('[data-hotbar] [data-slot="0"] b').textContent === "20"`, { what: "the deck's place to count twenty" });
				const rich = await slots();
				equal(
					[rich[0].n, rich[1].n, rich[2].n, rich[3].n, rich[5].n, rich[7].n],
					["20", "20", "8", "6", "6", "2"],
					"sixty driftwood is twenty decks or walls; fifty credits eight windows; six scrap six doors; twelve stone six roofs; fifty credits two foam pontoons",
				);
				const marked = await game.call(`g.testGhost()`);
				equal([marked.red, marked.part], [false, "floor:0:0"], "and the mark is no longer red: the deck itself is drawn where it will go, seen through");
				// The same with the hand left to point where the eyes do, a little down at the planks ahead: the deck itself is drawn there, seen through.
				await game.call(`[g.testAimAt(null), g.testTip(0.6, 0.5), g.testRun(0.3)]`);
				equal((await game.call(`g.testGhost()`)).part, "floor:0:0", "the deck drawn where the eyes point");
				await sleep(200);
				await shot("3-in-hand-ghost");
				await game.call(`[g.testTip(0, 0.42), g.testRun(0.2)]`);
				// The house, with the bar alone: four decks, walls round them with two windows and a door, a roof of two slopes, a lamp by the door.
				for (const [x, z] of [
					[5, 0],
					[6, 0],
					[5, 1],
					[6, 1],
					[4, 2],
				])
					await set(x, 0, z);
				equal((await slots())[0].n, "15", "five decks down: the count has come down by five");
				await take(2);
				await turnTo(3);
				for (const z of [0, 1]) await set(5, 0, z);
				await turnTo(2);
				for (const x of [5, 6]) await set(x, 0, 0);
				await turnTo(0);
				await set(6, 0, 1);
				await shot("4-walls");
				await take(3);
				await turnTo(1);
				for (const z of [0, 1]) await set(6, 0, z);
				await take(4);
				await turnTo(0);
				await set(5, 0, 1);
				await take(6);
				await turnTo(2);
				for (const x of [5, 6]) await set(x, 1, 0);
				await turnTo(0);
				for (const x of [5, 6]) await set(x, 1, 1);
				await take(9);
				await set(4, 0, 2);
				await game.call(`[g.testAimAt(null), g.testRun(0.2)]`);
				const built = await game.call(`g.testBlocks()`);
				equal(built.count, 18, "eighteen parts: five decks, five walls, two windows, a door, four slopes of roof, a lamp");
				const store = await game.g(`({ wood: d.body.store.wood ?? 0, stone: d.body.store.stone ?? 0, scrap: d.body.store.scrap ?? 0 })`);
				equal(store, { wood: 60 - 15 - 15 - 4 - 3 - 8, stone: 12 - 8, scrap: 6 - 1 - 1 }, "paid for out of the store, part by part");
				// Sixteen credits went on the windows' glazing and the lamp; a credit or two may have come in meanwhile.
				const credits = await game.g(`d.credits`);
				truthy(credits >= 50 - 12 - 4 && credits <= 50 - 12 - 4 + 3, `and in credits (${credits} left of 50)`);
				await sleep(300);
				await shot("5-house-from-the-deck");
				const drift = await game.g(`d.drift`);
				const house = await game.call(`g.testCellAt([${at[0] + 5}, 0, ${at[2] + 1}])`);
				await game.call(`[g.testEye(${house.x + drift.x - 0.42}, 0.9, ${house.z + drift.z + 0.72}, ${house.x + drift.x + 0.12}, 0.5, ${house.z + drift.z - 0.05}), g.testRun(0.1)]`);
				await sleep(300);
				await shot("6-house");
				await game.call(`[g.testEye(), g.testRun(0.1)]`);
				// The picker: the house weighed and counted in signs and figures, the sentence of it there for whoever asks.
				if (phone) await game.click(`[data-hotbar] [data-picker-open]`);
				else await game.page.press("Backspace");
				await game.waitVisible("[data-picker]");
				await game.waitDom(`[...document.querySelectorAll('[data-picker] [data-part] img')].every((img) => img.complete && img.naturalWidth > 0)`, { what: "every part's picture to be drawn" });
				await game.waitDom(`!!document.querySelector('[data-picker] .figures [data-figure="afloat"]')`, { what: "the house to be weighed" });
				const weighed = await game.dom(
					`(() => { const f = document.querySelector("[data-picker] .figures"); return { said: f.getAttribute("aria-label"), signs: [...f.querySelectorAll("[data-figure]")].map((s) => s.dataset.figure), tone: f.querySelector('[data-figure="afloat"]').dataset.tone, text: f.innerText.trim() }; })()`,
				);
				matches(weighed.said, /^18 parts · .*weigh \d+ t · sea lifts 0 t · sinks, short \d+ t/, "what is built, in words for whoever asks");
				equal([weighed.signs, weighed.tone], [["afloat"], "bad"], "and as a sign: it has nothing to float on");
				matches(weighed.text, /^−\d+ t$/, "with the figure alone written beside it");
				await sleep(300);
				await shot("7-picker");
				await game.close();
			}
		},
	},
	{
		name: "pieces",
		about:
			"The kit is picked from the builder's rows: parts to build with, parts that keep people alive, and paints; a room of steel and glass under the water is dry: swum into by its lock door, walked about in, and left by the door into the sea again; the room's air is counted in what the sea lifts",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			await clearCards(game);
			const at = (await game.call(`g.testBlocks()`)).at;
			const box = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			const put = (x, y, z, id, turn = 0, colour = 0) => game.call(`g.testBlock(${at[0] + x}, ${y}, ${at[2] + z}, "${id}", ${turn}, ${colour})`);
			const count = async () => (await game.call(`g.testBlocks()`)).count;
			void [box, put, count];
			// The wall in hand from the bar; the picker has every part as a picture, in its groups, with the wall's claddings and the paints.
			await game.page.press("2");
			await game.waitVisible("[data-hotbar]");
			await game.page.press("Backspace");
			await game.waitVisible("[data-picker]");
			await game.waitDom(`document.querySelectorAll("[data-picker] .variants [data-style]").length === 4`, { what: "the wall's styles to be out" });
			const rows = await game.dom(
				`[...["build", "fit", "live"].map((group) => document.querySelectorAll('[data-picker] [data-group="' + group + '"] [data-part]').length), document.querySelectorAll("[data-picker] .variants [data-style]").length, document.querySelectorAll("[data-picker] [data-paint]").length]`,
			);
			equal(rows, [13, 6, 10, 4, 8], "parts to build with, fittings, parts to live by, the wall's four claddings, and paints");
			await game.waitDom(`[...document.querySelectorAll('[data-picker] [data-part] img')].every((img) => img.complete && img.naturalWidth > 0)`, { what: "every part's picture to be drawn" });
			equal(await game.dom(`[...document.querySelectorAll('[data-picker] [data-part]')].filter((b) => !b.getAttribute("aria-label")).length`), 0, "every picture has its name for a screen reader");
			equal(await game.dom(`[...document.querySelectorAll("[data-picker] .group")].map((g) => g.innerText.trim()).join("")`), "", "and none of them is written out");
			// A solar panel picked into the place of the bar that is chosen, painted sky, and turned by its key.
			await game.click(`[data-picker] [data-part="solar"]`);
			await game.click(`[data-picker] [data-paint="4"]`);
			await game.page.press("Backspace");
			await game.waitHidden("[data-picker]");
			await game.page.press("/");
			const made = await game.call(`g.testBlocks()`);
			equal([made.building, made.making, made.bar[1]], ["solar", { turn: 1, colour: 4, style: 0, pass: false }, "solar"], "what was picked is in hand, in the bar's second place");
			// A room three cells by two, four storeys down: decks under and over, hull and glass round it, a lock door at one end.
			const [Y, X] = [-4, 26];
			for (let x = 0; x < 3; x++)
				for (let z = 0; z < 2; z++) {
					await put(X + x, Y, z, "floor");
					await put(X + x, Y + 1, z, "floor");
				}
			for (let x = 0; x < 3; x++) {
				await put(X + x, Y, 1, "glass", 0);
				await put(X + x, Y, 0, "hull", 2);
			}
			for (const z of [0, 1]) await put(X + 2, Y, z, "hull", 1);
			await put(X, Y, 0, "hull", 3);
			await put(X, Y, 1, "lock", 3);
			equal(await game.call(`g.testDry(${at[0] + X + 1}, ${Y}, ${at[2]})`), true, "the room is dry");
			const b = await game.call(`g.testBlocks()`);
			equal(b.rooms, 6, "the air in it, in cells");
			more(b.spare, 0, "and that air carries the whole of it");
			// Swum in through the lock door: dry, standing on the floor. Walked back out through it: in the sea again.
			const door = await game.call(`g.testCellAt([${at[0] + X - 1}, ${Y}, ${at[2] + 1}])`);
			await game.call(`[g.testSwimAt(${door.x + 0.07}, ${door.y + 0.1}, ${door.z + 0.0625}), g.testHead(0, 0.1)]`);
			equal((await game.call(`g.testBlocks()`)).wet, true, "outside the door, in the sea");
			await game.call(`g.testSwimDir(0, 3)`);
			const inside = await game.call(`g.testBlocks()`);
			equal(inside.wet, false, "through the door: dry");
			less(inside.y, -0.9, "on the floor of the room, down under the sea");
			await clearCards(game);
			await game.page.press("0");
			await game.call(`[g.testHead(0, 0.25), g.testTip(${Math.PI / 2 + 0.5}, 0.02)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/dry-room.png");
			await game.call(`g.testTip(${Math.PI}, 0.05)`);
			const out = await game.call(`g.testHead(${Math.PI}, 4)`);
			equal(out.wet, true, "back out through the door, into the sea");
			const drift = await game.g(`d.drift`);
			await game.call(`[g.testEye(${door.x + drift.x - 0.25}, ${door.y + 0.22}, ${door.z + drift.z + 0.95}, ${door.x + drift.x + 0.3}, ${door.y + 0.1}, ${door.z + drift.z}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/sea-room.png");
		},
	},
	{
		name: "living",
		about:
			"Parts that keep people alive are counted by the day: panels and a wave float make power, a membrane makes fresh water from it, mussel lines grow food under the water, and the builder says how many people that keeps and what runs short; what has been under the water for days is grown over, and what grows is entered in the journal's field guide and still there after a reload",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			await clearCards(game);
			const at = (await game.call(`g.testBlocks()`)).at;
			const box = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			const put = (x, y, z, id, turn = 0, colour = 0) => game.call(`g.testBlock(${at[0] + x}, ${y}, ${at[2] + z}, "${id}", ${turn}, ${colour})`);
			const count = async () => (await game.call(`g.testBlocks()`)).count;
			void [box, put, count];
			await game.page.press("2");
			// Four panels and a membrane on a deck on pontoons, a wave float at the waterline, mussel lines hung below.
			for (let n = 0; n < 5; n++) {
				await put(14 + n, -2, 0, "float");
				await put(14 + n, -1, 0, "float");
				await put(14 + n, 0, 0, "floor");
				await put(14 + n, 0, 0, n < 4 ? "solar" : "desal");
			}
			await put(13, -2, 0, "wave");
			const born = (x, z, id, days) => game.call(`g.testBorn(${at[0] + x}, -3, ${at[2] + z}, "${id}", ${days})`);
			for (let n = 0; n < 8; n++) {
				await put(14 + n, -3, 2, "mussel");
				await born(14 + n, 4, "float", 6);
			}
			for (let n = 0; n < 3; n++) await born(14 + n, 6, "float", 3);
			await born(18, 6, "float", 1);
			await born(20, 6, "float", 0);
			await game.call(`g.testRun(0.3)`);
			const { systems, reef, entered } = await game.call(`g.testGuide()`);
			close(systems.made, 4 * 1.8 + 48, 0.01, "power made in a day");
			close(systems.used, 4.5, 0.01, "power the membrane uses");
			close(systems.food, 2, 0.01, "mussels grown in a day");
			equal([systems.keeps, systems.short], [1, "food"], "one person kept, and food is what runs short");
			equal(reef, [1, 1, 3, 8], "bare, filmed, shelled and fully grown pontoons");
			for (const id of ["barnacle", "mussel"]) includes(entered, id, "entered in the guide as it grew");
			truthy(entered.includes("kelp") || entered.includes("coral"), "and the large growth of this water");
			const prompt = (await game.call(`g.builtSaid()`)).lines.join(" | ");
			matches(prompt, /KEEPS 1 PERSON, SHORT OF FOOD/i, "what it keeps, in the builder");
			matches(prompt, /GROWN OVER: 12/i, "and what has grown");
			const journal = await game.call(`g.journal()`);
			truthy(
				journal.found.some((each) => each.id === "guide:mussel" && /Field guide/.test(each.where)),
				"the mussel written up in the journal",
			);
			const drift = await game.g(`d.drift`);
			const spot = await game.call(`g.testCellAt([${at[0] + 17}, -2, ${at[2] + 4}])`);
			await game.call(`[g.testEye(${spot.x + drift.x - 0.5}, ${spot.y + 0.3}, ${spot.z + drift.z + 0.85}, ${spot.x + drift.x + 0.1}, ${spot.y - 0.02}, ${spot.z + drift.z - 0.1}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/reef-growth.png");
			const panel = await game.call(`g.testCellAt([${at[0] + 16}, 0, ${at[2]}])`);
			await game.call(`[g.testEye(${panel.x + drift.x + 0.45}, 0.75, ${panel.z + drift.z + 0.85}, ${panel.x + drift.x + 0.05}, 0.35, ${panel.z + drift.z}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/life-support.png");
			await game.call(`g.testEye()`);
			await game.call(`g.save()`);
			await game.reload();
			await game.resume();
			await game.call(`g.testRun(0.5)`);
			includes((await game.call(`g.testGuide()`)).entered, "mussel", "still in the guide after a reload");
		},
	},
	{
		name: "supply",
		about:
			"What parts built by hand make goes to the town: solar panels add to its power by the sun and the hour, mussel lines to its food, a membrane and rain off roofs into a tank to its water, in the town's units a shift (a person's day in the builder is a resident's shift in the town); a hydroponic bed draws power from it; bunks are room for settlers and draw power for them; the builder and the town's power, food and water readouts say so",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			await clearCards(game);
			const at = (await game.call(`g.testBlocks()`)).at;
			const put = (x, y, z, id) => game.call(`g.testBlock(${at[0] + x}, ${y}, ${at[2] + z}, "${id}", 0, 0)`);
			const deckAt = async (x) => {
				await put(x, -2, 0, "float");
				await put(x, -1, 0, "float");
				await put(x, 0, 0, "floor");
			};
			// What the town lands, leaving out the larder, which is only eaten when a shift runs short; and what the panels make now against their day's average.
			const FLOW = `({ made: d.flow.powerMade, used: d.flow.powerUsed, landed: d.flow.foodMade - d.flow.foodBy.larder, parts: d.flow.powerBy.parts, draws: d.flow.powerTo.parts, food: d.flow.foodBy.parts, powered: d.flow.powered, sun: d.flow.partsSun, water: d.flow.waterBy.parts, waterMade: d.flow.waterMade, waterDrunk: d.flow.waterDrunk })`;
			const before = await game.g(FLOW);
			equal([before.parts, before.draws, before.food, before.water], [0, 0, 0, 0], "nothing from parts before any is built");
			await game.page.press("2");
			// Eight panels on a deck on pontoons, and sixteen mussel lines hung under the water.
			for (let n = 0; n < 8; n++) {
				await deckAt(14 + n);
				await put(14 + n, 0, 0, "solar");
			}
			for (let n = 0; n < 16; n++) await put(14 + n, -3, 2, "mussel");
			await game.call(`g.testRun(0.3)`);
			const built = await game.g(FLOW);
			// 15 kWh a day is 1 power a shift (five people's houses); 9 kg a day is 1 food a shift (one resident's). Near midday the sun is at twice its day's average and more.
			more(built.sun, 1.5, "the panels near midday, against their day's average");
			close(built.parts, ((8 * 1.8) / 15) * built.sun, 1e-6, "the panels' power in the town's units, by the sun now");
			close(built.made - before.made, built.parts, 1e-6, "the town's power made rises by as much");
			close(built.food, (16 * 0.25) / 9, 1e-6, "the mussels' food in the town's units");
			close(built.landed - before.landed, (16 * 0.25) / 9, 1e-6, "the town's food rises by as much");
			// A hydroponic bed draws on the town's power, and grows as far as the town's power runs it.
			await deckAt(23);
			await put(23, 0, 0, "bed");
			await game.call(`g.testRun(0.3)`);
			const bed = await game.g(FLOW);
			close(bed.draws, 0.6 / 15, 1e-6, "power the bed draws");
			close(bed.used - built.used, 0.6 / 15, 1e-6, "the town's power used rises by as much");
			close(bed.food - built.food, (0.2 / 9) * bed.powered, 1e-6, "the bed's lettuce, as far as the town's power runs it");
			// Bunks are room for a colonist's settlers, beside the houses, and each sleeper draws a person's 3 kWh a day.
			const room = await game.call(`g.testSettle(40)`);
			await deckAt(24);
			await deckAt(25);
			await put(24, 0, 0, "bunk");
			await put(25, 0, 0, "bunk");
			await game.call(`g.testRun(0.3)`);
			equal(await game.call(`g.testSettle(40)`), room + 4, "two bunks sleep four more");
			const bunks = await game.g(FLOW);
			close(bunks.draws, (0.6 + 4 * 3) / 15, 1e-6, "power the bed and the four sleepers draw");
			const prompt = (await game.call(`g.builtSaid()`)).lines.join(" | ");
			matches(prompt, /TO THE TOWN A SHIFT: POWER \+\d\.\d+, USES 0\.84 · FOOD \+0\.4\d · BEDS 4/i, "what goes to the town, in the builder");
			const power = await game.call(`g.explain("power")`);
			truthy(power.lines.some((line) => /Made .*parts \d/.test(line)) && power.lines.some((line) => /Needed .*parts 0\.8/.test(line)), `the town's power readout counts the parts (${power.lines.join(" | ")})`);
			truthy(
				power.lines.some((line) => /Parts now: panels ×\d/.test(line)),
				`and says what the sun makes of them now (${power.lines.join(" | ")})`,
			);
			const food = await game.call(`g.explain("food")`);
			truthy(
				food.lines.some((line) => /parts 0\.5/.test(line)),
				`the town's food readout counts the parts (${food.lines.join(" | ")})`,
			);
			// At night the panels make nothing; a battery bank carries them through it at their day's average; a storm halves the sun it stores.
			await game.call(`[g.testNight(0.8), g.testRun(0.3)]`);
			const night = await game.g(FLOW);
			equal(night.sun, 0, "the panels after dark, with no battery");
			close(night.parts, 0, 1e-9, "no power from them after dark");
			await deckAt(26);
			await put(26, 0, 0, "battery");
			await game.call(`g.testRun(0.3)`);
			const banked = await game.g(FLOW);
			more(banked.sun, 0.5, "the panels after dark, carried by a battery bank");
			close(banked.parts, ((8 * 1.8) / 15) * banked.sun, 1e-6, "their day's average, carried");
			await game.call(`[g.setWeather("Storm"), g.testRun(0.3)]`);
			const storm = await game.g(FLOW);
			close(storm.sun, banked.sun / 2, 1e-6, "a storm halves the sun");
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			// Water: a membrane on the town's power, and four roofs draining to a tank.
			const dry = await game.g(FLOW);
			await deckAt(27);
			await put(27, 0, 0, "desal");
			await game.call(`g.testRun(0.3)`);
			const pumped = await game.g(FLOW);
			close(pumped.water - dry.water, 2 * pumped.powered, 1e-6, "a membrane's 1 m³ a day is 2 water a shift, as far as the town's power runs it");
			close(pumped.waterMade - dry.waterMade, pumped.water - dry.water, 1e-6, "the town's water rises by as much");
			for (let n = 0; n < 4; n++) {
				await deckAt(28 + n);
				await put(28 + n, 0, 0, "roof");
			}
			await game.call(`g.testRun(0.3)`);
			equal((await game.g(FLOW)).water, pumped.water, "roofs catch nothing without a tank to run it into");
			await deckAt(32);
			await put(32, 0, 0, "tank");
			await game.call(`g.testRun(0.3)`);
			const rain = await game.g(FLOW);
			close(rain.water - pumped.water, (4 * ((2.25 * 0.9) / 365)) / 0.5, 1e-6, "the rain off four roofs");
			const fmt = (v) => String(Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
			equal(await game.text("[data-water]"), `${fmt(rain.waterMade)} / ${fmt(rain.waterDrunk)}`, "the town's water readout");
			const water = await game.call(`g.explain("water")`);
			truthy(water.lines.some((line) => /Made .*parts \d/.test(line)) && water.lines.some((line) => /Needed .*100 litres a day/.test(line)), `the town's water readout counts the parts (${water.lines.join(" | ")})`);
			matches((await game.call(`g.builtSaid()`)).lines.join(" | "), / · WATER \+\d/i, "what goes to the town's water, in the builder");
			const drift = await game.g(`d.drift`);
			const panel = await game.call(`g.testCellAt([${at[0] + 17}, 0, ${at[2]}])`);
			await game.call(`[g.testEye(${panel.x + drift.x + 0.45}, 0.75, ${panel.z + drift.z + 0.85}, ${panel.x + drift.x + 0.05}, 0.35, ${panel.z + drift.z}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/supply.png");
			await game.call(`g.testEye()`);
		},
	},
	{
		name: "kit",
		about:
			"The builder's own tools: a part's style and paint picked by key, a wall made walk-through is walked through and lets the sea into a room, a row of wall filled from the last one with a click, a part's look copied from one already built, the last steps undone, and slopes laid the same way climbing into one roof with a single ridge",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			await clearCards(game);
			const at = (await game.call(`g.testBlocks()`)).at;
			const box = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			const put = (x, y, z, id, turn = 0, colour = 0, style = 0, pass = false) => game.call(`g.testBlock(${at[0] + x}, ${y}, ${at[2] + z}, "${id}", ${turn}, ${colour}, ${style}, ${pass})`);
			const count = async () => (await game.call(`g.testBlocks()`)).count;
			// A wall in hand, its style and paint picked by key, made walk-through.
			await game.page.press("2");
			await game.page.press(";");
			await game.page.press(";");
			await game.page.press(".");
			await game.page.press("'");
			equal((await game.call(`g.testBlocks()`)).making, { turn: 0, colour: 1, style: 2, pass: true }, "render, painted white, walk-through");
			await game.waitDom(`/Render/.test(document.querySelector('[data-hotbar] [data-slot="1"]').getAttribute("aria-label"))`, { what: "the wall's place in the bar to be the render one" });
			equal(await game.dom(`document.querySelector('[data-hotbar] [data-slot="1"]').getAttribute("aria-label")`), "2: Wall · Render, White", "the bar's second place is named as what it now holds");
			equal(await game.dom(`[document.querySelector('[data-hotbar] [data-do="pass"]').getAttribute("aria-pressed"), document.querySelector('[data-hotbar] [data-do="pass"] svg').dataset.sign]`), ["true", "pass"], "and the sign for walked-through is on");
			falsy(/style|paint|walk-through|undo|fill from/i.test(await game.text("[data-prompt]")), "none of it written in the prompts");
			// Laid out by hand: a deck, and walls a cell off along the way; then filled along the row.
			await game.call(`g.testTip(0.6, 0.5)`);
			await sleep(200);
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.2)`);
			const first = await count();
			equal(first, 1, "a wall set down");
			// Copy its look back after picking another part, then undo it.
			await game.page.press("1");
			await game.call(`g.testTip(0.6, 0.12)`);
			await sleep(100);
			await game.page.click(box.x, box.y, 1);
			await game.call(`g.testRun(0.2)`);
			const copied = await game.call(`g.testBlocks()`);
			equal([copied.building, copied.making.style, copied.making.pass], ["wall", 2, true], "Alt-click takes the look of the wall looked at");
			await game.dom(`dispatchEvent(new KeyboardEvent("keydown", { key: "z", metaKey: true }))`);
			await game.call(`g.testRun(0.2)`);
			equal(await count(), 0, "Cmd-Z undoes the wall");
			// A floor of four by three and a run of wall, filled from the last with a click.
			await game.call(`g.testBlock(${at[0] + 4}, 0, ${at[2]}, "floor")`);
			await game.call(`g.testLastPut(${at[0] + 4}, 0, ${at[2]}, "f")`);
			await game.page.press("1");
			await game.call(`g.testAimAt(${at[0] + 7}, 0, ${at[2] + 2})`);
			await game.call(`g.testFill()`);
			equal(await count(), 12, "a floor four by three, filled from the first deck");
			await game.dom(`dispatchEvent(new KeyboardEvent("keydown", { key: "z", metaKey: true }))`);
			equal(await count(), 1, "and undone in one step");
			// Walk-through: a room of render walls, one of them walk-through, is walked into through it and is not dry.
			const room = (x0, pass) =>
				Promise.all([...[0, 1].flatMap((dx) => [0, 1].map((dz) => put(x0 + dx, 0, 8 + dz, "floor")))]).then(async () => {
					for (const dx of [0, 1]) {
						await put(x0 + dx, 0, 9, "wall", 0, 0, 2);
						await put(x0 + dx, 0, 8, "wall", 2, 0, 2, dx === 0 && pass);
					}
					for (const dz of [0, 1]) {
						await put(x0 + 1, 0, 8 + dz, "wall", 1, 0, 2);
						await put(x0, 0, 8 + dz, "wall", 3, 0, 2);
					}
				});
			await room(14, true);
			const wallAt = await game.call(`g.testCellAt([${at[0] + 14}, 0, ${at[2] + 8}])`);
			await game.call(`g.testStand(0, 0)`);
			const c = await game.g(`d.me`);
			await game.call(`[g.testStand(${wallAt.x + 0.06} - ${c.x}, ${wallAt.z - 0.08} - ${c.z}), g.testRun(0.2)]`);
			const through = await game.call(`g.testHead(${Math.PI / 2}, 1)`);
			more(through.z, wallAt.z + 0.03, "walked through the walk-through wall into the room");
			// A roof of four slopes each side over a house four cells deep: one long slope each side, one ridge.
			for (let x = 0; x < 2; x++)
				for (let z = 0; z < 4; z++) {
					await put(24 + x, 0, z, "floor", 0, 0, 3);
					await put(24 + x, 1, z, "roof", z < 2 ? 2 : 0, 0, 0);
				}
			for (let z = 0; z < 4; z++) {
				await put(24, 0, z, "wall", 3, 0, 1);
				await put(25, 0, z, z === 1 ? "window" : "wall", 1, 0, 1);
			}
			await put(24, 0, 3, "door", 0, 0, 1);
			await put(25, 0, 3, "window", 0, 0, 1);
			await put(24, 0, 0, "window", 2, 0, 1);
			await put(25, 0, 0, "wall", 2, 0, 1);
			await put(23, 0, 3, "awning", 0, 0, 0);
			await put(23, 0, 2, "lamp", 0, 0, 0);
			await put(25, 0, 2, "bunk", 1);
			await put(24, 0, 1, "table");
			const house = await game.call(`g.testCellAt([${at[0] + 24}, 0, ${at[2] + 3}])`);
			const drift = await game.g(`d.drift`);
			await game.call(`[g.testEye(${house.x + drift.x - 0.38}, 0.86, ${house.z + drift.z + 0.62}, ${house.x + drift.x + 0.12}, 0.48, ${house.z + drift.z - 0.2}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/kit-house.png");
			// The room with the walk-through wall, while building: the wall a ghost.
			await game.page.press("2");
			await game.call(`[g.testEye(${wallAt.x + drift.x + 0.12}, 0.72, ${wallAt.z + drift.z - 0.55}, ${wallAt.x + drift.x + 0.12}, 0.4, ${wallAt.z + drift.z + 0.12}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/kit-ghost.png");
			await game.call(`g.testEye()`);
		},
	},
	{
		name: "walkway",
		about:
			"Decking laid from the middle of a deck out across its rim and on over open water is a gangway: it is walked from end to end, through the rail it crosses; out on it feet ride the swell with what was built, not with the deck left behind; at its far end J jumps into the sea beyond it",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Storm"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			await clearCards(game);
			const at = (await game.call(`g.testBlocks()`)).at;
			const box = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			const put = (x, y, z, id, turn = 0, colour = 0) => game.call(`g.testBlock(${at[0] + x}, ${y}, ${at[2] + z}, "${id}", ${turn}, ${colour})`);
			const count = async () => (await game.call(`g.testBlocks()`)).count;
			void [box, put, count];
			for (let n = 1; n < 34; n++) for (const dz of [-1, 0, 1]) await put(n, 0, dz, "floor");
			// The rail of the last deck it crosses opens for it, from the deck's rim to either side of the gangway.
			const drift = await game.g(`d.drift`);
			const home = (await game.call(`g.testCellAt([${at[0]}, 0, ${at[2]}])`)).z;
			const rim = (await game.call(`g.testAfloat()`)).decks.filter((d) => Math.abs(d.z - home) < 0.3).sort((p, q) => q.x - p.x)[0];
			await game.call(`[g.testEye(${rim.x + drift.x + 0.45}, 0.95, ${rim.z + drift.z + 0.85}, ${rim.x + drift.x + 0.8}, 0.36, ${rim.z + drift.z}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/walkway-rail.png");
			await game.call(`g.testEye()`);
			const opened = (await game.call(`g.testRails()`)).flatMap((one) => one.edges.flat());
			equal(opened.length, 1, "one rail opened, where the gangway leaves the town");
			close(opened[0][1] - opened[0][0], 3 * 0.125 + 0.024, 0.025, "as wide as the gangway, and a post either side");
			const from = await game.call(`g.testHead(0, 0.2)`);
			let [end, apart] = [from, 0];
			for (let n = 0; n < 8; n++) {
				end = await game.call(`g.testHead(0, 1)`);
				const b = await game.call(`g.testBlocks()`);
				if (b.at[0] - at[0] > 20) {
					close(b.lifts.foot, b.lifts.grid, 1e-6, "feet ride with what is built under them");
					apart = Math.max(apart, Math.abs(b.lifts.deck - b.lifts.grid));
				}
			}
			more(end.x - from.x, 3.6, "walked out through the rail to the far end");
			equal([end.wet, end.y], [false, 0], "dry, at the end of it");
			more(apart, 0.02, "where the deck left behind stands at another height in the swell");
			matches(await game.text("[data-prompt]"), /JUMP IN/i, "the way off it");
			await game.page.press("j");
			await game.call(`g.testRun(1.5)`);
			const sea = await game.call(`g.testHead(0, 0.1)`);
			equal(sea.wet, true, "in the sea");
			more(sea.x, end.x + 0.1, "beyond the end of the gangway, not back at the deck");
		},
	},
	{
		name: "below-build",
		about:
			"Looking below, the view itself marks what the drones are to build: with a part in hand a click marks one in open water ahead of the view and the next in the same cell, Shift-click takes a mark away, the keys swim the view along, tipped down a click marks a cell on the seabed, and the drone from under the quay builds what is marked",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			// On a still sea. The view below does not ride the swell and what is built does, so in a sea a part set down
			// under the middle of the view is carried up and down past it (more than its own height): three clicks at one
			// spot of the screen are then at the mercy of the wave. That the aim strikes whatever is drawn under it in a
			// swell is below-aim-swell's to show.
			await game.call(`[g.setWeather("Clear"), g.setWaves(0), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			await clearCards(game);
			const at = (await game.call(`g.testBlocks()`)).at;
			const box = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			const put = (x, y, z, id, turn = 0, colour = 0) => game.call(`g.testBlock(${at[0] + x}, ${y}, ${at[2] + z}, "${id}", ${turn}, ${colour})`);
			const count = async () => (await game.call(`g.testBlocks()`)).count;
			void [box, put, count];
			await game.click(`[data-view="below"]`);
			await game.call(`g.testRun(1.5)`);
			truthy(await game.visible("[data-hotbar] [data-slot]"), "the bar of parts is out, looking below");
			// The view takes a moment to come to rest under the surface: what its middle points at is not built on until it has.
			let last = null;
			await until(
				async () => {
					const now = await game.g(`[d.camera.x, d.camera.y, d.camera.z, d.camera.sunk]`);
					const still = last !== null && now[3] > 0.99 && now.every((v, n) => Math.abs(v - last[n]) < 0.002);
					last = now;
					return still;
				},
				{ every: 250, timeout: 15000, what: "the view below to come to rest" },
			);
			// A deck in open water ahead of the view, then a pontoon in the same cell, hung under the next deck up.
			await game.page.press("1");
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.3)`);
			const queued = async () => (await game.call(`g.testDrones()`)).queued;
			// (Marked and built are counted together from here on: the drone may have got to the first by the time it is asked.)
			equal([await count(), await queued()], [0, 1], "a deck marked from the view: under the water nothing is built by hand");
			await game.page.press("8");
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.3)`);
			const built = await game.call(`g.testBlocks()`);
			equal(built.count + (await queued()), 2, "and a pontoon marked by it");
			less(built.aim.hit.at[1], -3, "down under the water");
			equal(built.aim.plan, true, "what is looked at is a mark");
			await sleep(300);
			await game.page.screenshot("test-results/shots/below-build.png");
			// What is built rides the swell and the view does not (ten times as fast here as in play), so the middle of the
			// view comes onto a part and off it again: the click is made while it is on one.
			await until(
				async () => {
					if (!(await game.call(`!!g.testBlocks().aim.hit`))) return false;
					await game.page.click(box.x, box.y, 8);
					await game.call(`g.testRun(0.3)`);
					return (await queued()) + (await count()) === 1;
				},
				{ every: 60, timeout: 20000, what: "Shift-click to take a mark away" },
			);
			equal((await queued()) + (await count()), 1, "Shift-click takes a mark away");
			const before = await game.g(`d.camera`);
			await game.hold("d", 700);
			await game.call(`g.testRun(0.5)`);
			const after = await game.g(`d.camera`);
			more(Math.hypot(after.x - before.x, after.z - before.z), 0.3, "the view swum along");
			// Tipped down at the seabed: built on it.
			await game.call(`g.testTip(${after.yaw + Math.PI}, 1.1)`);
			await sleep(300);
			const aim = (await game.call(`g.testBlocks()`)).aim;
			truthy(aim.put, "somewhere to build, looking down");
			const bed = (await game.g(`d.camera`)).floor;
			close(0.36 + aim.put[1] * 0.25, bed, 0.45, "on the seabed, not up in the water or down in the sand");
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.3)`);
			equal((await queued()) + (await count()), 2, "a pontoon marked on the seabed (the first mark may be built by now)");
			await sleep(300);
			await game.page.screenshot("test-results/shots/below-seabed.png");
			// The drone under the quay builds both.
			await until(async () => ((await game.call(`[g.testRun(2), g.testDrones().queued]`))[1] === 0 ? true : false), { timeout: 60000, what: "the drone to build what is marked" });
			equal(await count(), 2, "both built by the drone");
		},
	},
	{
		name: "below-aim-swell",
		about:
			"Looking below in a big swell, the view's aim strikes the part that is drawn under its middle: what is built rides the wave over it, the ray is brought down by the wave at each point along it, and over six seconds of sea every hit is on the cell the middle of the view is in",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			await clearCards(game);
			await game.click(`[data-view="below"]`);
			await game.call(`g.testRun(1.5)`);
			await game.page.press("1");
			await sleep(300);
			// A block of pontoons four units out along the middle of the view: big enough that the swell cannot carry it out from under the aim.
			const [BLOCK, RISE, DECK_Y] = [0.125, 0.25, 0.36];
			const view = `(() => { const cam = window.__scene.camera; const d = new cam.position.constructor(); cam.getWorldDirection(d); return { x: cam.position.x, y: cam.position.y, z: cam.position.z, dx: d.x, dy: d.y, dz: d.z }; })()`;
			const eye = await game.dom(view);
			const mid = [Math.floor((eye.x + eye.dx * 4) / BLOCK), Math.floor((eye.y + eye.dy * 4 - DECK_Y) / RISE), Math.floor((eye.z + eye.dz * 4) / BLOCK)];
			await game.call(`(() => { for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) g.testBlock(${mid[0]} + x, ${mid[1]} + y, ${mid[2]} + z, "float"); })()`);
			await game.call(`[g.setWaves(2.5), g.testRun(2)]`);
			// How much of the swell a part drawn at a height rides: all of it near the top, less deeper, none from four units down (shapes.ts `drapedShare`).
			const share = `((y) => { const t = Math.min(1, Math.max(0, (y + 4) / 3)); return t * t * (3 - 2 * t); })`;
			const samples = [];
			for (let n = 0; n < 30; n++) {
				await game.call(`g.testRun(0.2)`);
				await sleep(40);
				// The view, its aim and the lift of the water over the cell struck, all at the one moment.
				samples.push(
					await game.page
						.eval(
							`JSON.stringify((() => { const g = window.__game(); const share = ${share}; const eye = ${view}; const aim = g.testBlocks().aim; const at = aim?.hit?.at ?? null; return { eye, at, lift: at ? g.testSea((at[0] + 0.5) * ${BLOCK}, (at[2] + 0.5) * ${BLOCK}, true) * share(${DECK_Y} + (at[1] + 0.5) * ${RISE}) : 0, under: g.testSea(eye.x, eye.z, true) }; })())`,
						)
						.then(JSON.parse),
				);
			}
			// How far the view's middle ray passes from the cell struck, as that cell is drawn (lifted by the water over it, as much as its depth lets it): 0 if it goes through it.
			const miss = ({ eye, at, lift }) => {
				const lo = [at[0] * BLOCK, DECK_Y + at[1] * RISE + lift, at[2] * BLOCK];
				const hi = [lo[0] + BLOCK, lo[1] + RISE, lo[2] + BLOCK];
				let best = Infinity;
				for (let t = 0; t <= 6; t += 0.004) {
					const p = [eye.x + eye.dx * t, eye.y + eye.dy * t, eye.z + eye.dz * t];
					best = Math.min(best, Math.hypot(...p.map((v, k) => Math.max(lo[k] - v, 0, v - hi[k]))));
				}
				return best;
			};
			equal(samples.filter((s) => !s.at).length, 0, "the aim struck a part at every moment");
			const worst = Math.max(...samples.map(miss));
			const lifts = samples.map((s) => s.lift - s.under);
			ctx.note(`the water over the part against the water over the view: ${Math.min(...lifts).toFixed(2)} to ${Math.max(...lifts).toFixed(2)}; the ray passed within ${worst.toFixed(3)} of the cell struck at worst`);
			more(Math.max(...lifts.map(Math.abs)), 0.1, "there was a swell between the view and the part: more than a third of a cell's height");
			less(worst, 0.03, "every hit was on the cell drawn under the middle of the view");
			// And taking one away takes that one: Shift-click, and the cell struck is gone.
			const before = samples.at(-1).at;
			const box = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			const count = async () => (await game.call(`g.testBlocks()`)).count;
			const had = await count();
			await game.page.click(box.x, box.y, 8);
			await game.call(`g.testRun(0.1)`);
			// Under the water it is a drone that takes a part out: the click marks it to come away, and the drone does.
			equal((await game.call(`g.testDrones()`)).jobs.filter((job) => job.kind === "take").length, 1, "Shift-click marked a part to come away in the swell");
			await until(async () => (await game.call(`[g.testRun(2), g.testBlocks().count]`))[1] === had - 1, { timeout: 60000, what: "a drone to take it out" });
			equal(await count(), had - 1, "and a drone took it away");
			void before;
		},
	},
	{
		name: "friend-build",
		about:
			"What is built of the kit goes to friends with the town: which build it is every time, the parts themselves packed four numbers each; a friend's build as heard is drawn beside their town, part for part, its decks are stood on, its walls stop a walker and a swimmer while its door lets them through, its room under the water is dry inside, and it goes when they do",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			await clearCards(game);
			const at = (await game.call(`g.testBlocks()`)).at;
			const box = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			const put = (x, y, z, id, turn = 0, colour = 0) => game.call(`g.testBlock(${at[0] + x}, ${y}, ${at[2] + z}, "${id}", ${turn}, ${colour})`);
			const count = async () => (await game.call(`g.testBlocks()`)).count;
			void [box, put, count];
			// A cabin out from the quay: three cells by two on pontoons, walls with a door and windows, a roof, in two paints.
			let n = 0;
			const add = async (...args) => {
				await put(...args);
				n++;
			};
			for (let x = 0; x < 3; x++)
				for (let z = 0; z < 2; z++) {
					await add(12 + x, -2, z, "float");
					await add(12 + x, -1, z, "float");
					await add(12 + x, 0, z, "floor");
					await add(12 + x, 1, z, "roof", z ? 0 : 2, 3);
				}
			for (let x = 0; x < 3; x++) {
				await add(12 + x, 0, 1, x === 1 ? "door" : "window", 0, 4);
				await add(12 + x, 0, 0, x === 1 ? "window" : "wall", 2, 4);
			}
			for (const z of [0, 1]) {
				await add(14, 0, z, z ? "window" : "wall", 1, 4);
				await add(12, 0, z, z ? "window" : "wall", 3, 4);
			}
			// A gangway out from the door, and off in open water a room under it, its way in a lock door on the +z side.
			for (let z = 2; z < 6; z++) await add(13, 0, z, "floor");
			await add(16, -3, 9, "floor");
			await add(16, -2, 9, "floor");
			for (const turn of [1, 2, 3]) await add(16, -3, 9, "hull", turn);
			await add(16, -3, 9, "lock", 0);
			await game.call(`g.testRun(0.2)`);
			// The parts go when the build is another one and every few seconds; between times only which build it is.
			let base = null;
			// The town is looked at once a second: the one said just now may be from before the last parts went on.
			await until(async () => (base = (await game.call(`[g.testRun(0.5), g.presence()][1]`)).base).mods?.d.length === n * 4, { what: "the whole build to be sent" });
			equal([base.mk, base.mods.k, base.mods.d.length], [base.mk, base.mk, n * 4], "the build goes with the town, four numbers a part");
			// The same town, heard from a friend 14 off to one side.
			const moved = { ...base, x: base.x + 14, decks: base.decks.map(([x, z]) => [x + 14, z]) };
			await game.call(`[g.testPlant([{ id: "friend", name: "Ben Shoal", x: ${moved.x}, y: 0.4, z: ${moved.z}, heading: 0, vessel: null, tint: [0.2, 0.6, 0.9], base: ${JSON.stringify(moved)} }]), g.testRun(0.3)]`);
			await sleep(300);
			const seen = await game.call(`g.testPeers()`);
			equal(
				seen.builds.map((b) => b.count),
				[n],
				"every part of the friend's build drawn",
			);
			const mine = await game.call(`g.testCellAt([${at[0] + 13}, 0, ${at[2]}])`);
			const drift = await game.g(`d.drift`);
			// Their decks and what they built ride the swell as ours do, each where it is: over the sea there, the cabin's
			// floor is at the level of their decks.
			const over = async (x, z) => (await game.call(`g.testGround(${x}, ${z})`)) - (await game.call(`g.testSea(${x - drift.x}, ${z - drift.z}, true)`));
			const top = await over(mine.x + drift.x + 14 + 0.06, mine.z + drift.z + 0.06);
			const deck = await over(moved.decks[0][0], moved.decks[0][1]);
			close(top - deck, -0.03, 0.02, "the floor of the friend's cabin is stood on, level with their decks");
			await game.call(`[g.testEye(${mine.x + drift.x + 14 - 0.5}, 0.75, ${mine.z + drift.z + 1.2}, ${mine.x + drift.x + 14 + 0.06}, 0.45, ${mine.z + drift.z + 0.1}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/friend-build.png");
			await game.call(`g.testEye()`);
			// The middle of a cell of the friend's build, `dx` and `dz` cells from the cabin's middle on the -z side, in the town's frame.
			const now = await game.g(`d.drift`);
			const B = 0.125;
			const [x0, z0] = [mine.x + drift.x + 14 - now.x, mine.z + drift.z - now.z];
			const cell = (dx, dz) => ({ x: x0 + (dx + 0.5) * B, z: z0 + (dz + 0.5) * B });
			// Set down there looking the way they are to go: the view is let turn first, and they are put back.
			const ashore = (spot, heading) => game.call(`[g.testHead(${heading}, 0), g.testRun(1), g.testAshore(${spot.x + now.x}, ${spot.z + now.z}), g.testRun(0.1)]`);
			const swim = (spot, heading) => game.call(`[g.testSwimDir(${heading}, 0), g.testRun(1), g.testSwimAt(${spot.x}, -0.2, ${spot.z}), g.testRun(0.1)]`);
			// Walked into: a window in their wall stops a walker as one in one's own does.
			await ashore(cell(0, 0), -Math.PI / 2);
			const walled = await game.call(`g.testHead(${-Math.PI / 2}, 1.5)`);
			equal(walled.wet, false, "still on their floor, not in the sea");
			more(walled.z, z0 + 0.01, "a friend's wall stops a walker");
			// Their door is walked through, out onto the gangway beyond it.
			await ashore(cell(0, 1), Math.PI / 2);
			const out = await game.call(`g.testHead(${Math.PI / 2}, 0.45)`);
			equal(out.wet, false, "on their gangway");
			more(out.z, z0 + 2 * B + 0.02, "through a friend's door");
			// Swum into: their hull wall stops a swimmer.
			const lock = cell(3, 9);
			await swim({ x: lock.x - B, z: lock.z }, 0);
			const hulled = await game.call(`g.testSwimDir(0, 1)`);
			equal(hulled.wet, true, "swimming");
			less(hulled.x, x0 + 3 * B, "a friend's hull wall stops a swimmer at its line");
			// In by their lock door, the room behind it is dry: they stand up on its floor; out by it again, they are in the sea.
			await swim({ x: lock.x, z: lock.z + 0.15 }, -Math.PI / 2);
			// The news line holds one thing at a time, and a fish swimming by may be the next: everything said is kept, to look through.
			await game.dom(`(() => { const ui = window.__ui; const news = ui.news; window.__said = []; ui.news = function (text, tone) { window.__said.push(text); return news.call(this, text, tone); }; })()`);
			const dry = await game.call(`g.testSwimDir(${-Math.PI / 2}, 1)`);
			equal(dry.wet, false, "dry inside a friend's room under the water");
			await game.waitDom(`window.__said.some((text) => /dry inside/i.test(text))`, { what: "the news to say it is dry inside" });
			const wetAgain = await game.call(`[g.testHead(${Math.PI / 2}, 0), g.testRun(1), g.testHead(${Math.PI / 2}, 0.8)][2]`);
			equal(wetAgain.wet, true, "out of their lock door into the sea");
			await game.call(`[g.testPlant([]), g.testRun(0.2)]`);
			await sleep(200);
			equal((await game.call(`g.testPeers()`)).builds.length, 0, "gone when they are");
		},
	},
	{
		name: "cleanup",
		about: "Rubbish drifts in patches on the sea: bottles, bags, polystyrene and lost net. A boat sailed through it takes it out for good, what was cleared is counted by weight, a ghost net is worth scrap, and after a reload it has not come back",
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testGo("wreck"), g.testKnown(), g.testRun(0.3)]`);
			const before = await game.call(`g.testTrash()`);
			more(before.left, 20, "rubbish adrift round about");
			truthy(before.near, "a piece to go to");
			const drift = await game.g(`d.drift`);
			await game.call(`[g.testSail(${before.near.x - 1.2}, ${before.near.z}, 0), g.testRun(0.2)]`);
			await game.call(`[g.testEye(${before.near.x - 2.2}, 1.3, ${before.near.z + 1.6}, ${before.near.x + 0.6}, 0, ${before.near.z}), g.testRun(0.1)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/trash.png");
			await game.call(`g.testEye()`);
			await game.call(`[g.testDrive(0, 0.5), g.testRun(4), g.testDrive(null)]`);
			const after = await game.call(`g.testTrash()`);
			more(after.pieces, 0, "pieces taken out of the sea");
			more(after.kg, 0, "and weighed");
			less(after.left, before.left, "fewer left adrift");
			await game.waitText("[data-news]", /out of the sea/i);
			await game.call(`g.save()`);
			await game.reload();
			await game.resume();
			await game.call(`g.testRun(0.5)`);
			const back = await game.call(`g.testTrash()`);
			equal([back.pieces, back.left], [after.pieces, after.left], "what was cleared stays cleared");
			void drift;
		},
	},
	{
		name: "fleet",
		about: "Away from the quay a boat changed for another is left lying beside it, so a tug, a sub and a seaplane can all be out at once; asking for one that is lying takes it where it lies; a boat lying near a swimmer is climbed into with E",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testGo("wreck"), g.testRun(0.5)]`);
			await game.call(`[g.chooseBoat("sub"), g.testRun(0.3)]`);
			equal(
				(await game.call(`g.testFleet()`)).map((b) => b.kind),
				["tug"],
				"the tug left lying",
			);
			await game.call(`[g.chooseBoat("plane"), g.testRun(0.3)]`);
			equal(
				(await game.call(`g.testFleet()`)).map((b) => b.kind),
				["tug", "sub"],
				"and the sub",
			);
			equal(await game.g(`d.boat.vessel`), "plane", "out in the seaplane");
			await game.click(`[data-view="above"]`);
			await sleep(600);
			await game.page.screenshot("test-results/shots/fleet.png");
			await game.click(`[data-view="eyes"]`);
			const tugAt = (await game.call(`g.testFleet()`))[0];
			await game.call(`[g.chooseBoat("tug"), g.testRun(0.3)]`);
			equal((await game.call(`g.testFleet()`)).map((b) => b.kind).sort(), ["plane", "sub"], "the tug taken where it lay, the seaplane left");
			const now = await game.call(`g.presence()`);
			close(now.x, tugAt.x, 0.2, "aboard the tug where it was lying");
		},
	},
	{
		name: "capsize",
		about: "Thrown hard over at full speed on an everyday sea a jet ski stays up; in the heart of a storm she goes over, hull up, with the colonist in the water beside her, and E there rights her",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testGo("wreck"), g.testVessel("jetski"), g.testRun(1)]`);
			await game.call(`[g.testDrive(1, 1), g.testRun(10)]`);
			equal(await game.call(`g.testUpset().upset`), false, "upright on a clear day");
			await game.call(`[g.testDrive(0, 0), g.testRun(3), g.testStorm(1), g.testRun(8), g.testDrive(1, 1)]`);
			for (let n = 0; n < 60 && !(await game.call(`g.testUpset().upset`)); n++) await game.call(`g.testRun(0.25)`);
			equal(await game.call(`g.testUpset().upset`), true, "over in a storm");
			await game.call(`[g.testDrive(null), g.testRun(2)]`);
			const after = await game.g(`({ wet: d.swimmer.wet, aboard: d.me.aboard, roll: g.testUpset().roll })`);
			equal([after.wet, after.aboard], [true, -1], "in the water beside her");
			more(after.roll, 2.5, "hull up");
			equal(await game.dom(`document.querySelector("[data-helm]").hidden`), true, "no instruments in the water");
			await game.call(`[g.testStorm(null), g.setWeather("Clear")]`);
			await game.click(`[data-view="above"]`);
			await sleep(400);
			await game.page.screenshot("test-results/shots/capsized.png");
			await game.click(`[data-view="eyes"]`);
			await game.call(`g.act("use")`);
			equal(await game.call(`g.testUpset().upset`), false, "righted with E");
			await game.call(`g.testRun(2)`);
			less(Math.abs(await game.call(`g.testUpset().roll`)), 0.2, "back on her bottom");
		},
	},
	{
		name: "solid",
		about: "What stands on a deck is solid: walked straight at, the crane's legs, the cargo and the rail stop the colonist, who goes round and never through, and never off the deck's edge",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const cells = await game.call(`g.testSolids()`);
			const solid = cells.filter((c) => c.solid);
			const clear = cells.filter((c) => !c.solid);
			more(solid.length, 30, "solid things on the quay");
			more(clear.length, solid.length, "and more room to walk than not");
			// From clear spots all over the deck, walked straight at solid ones: never ending up inside one.
			let stopped = 0;
			for (let n = 0; n < 12; n++) {
				const from = clear[Math.floor((n * 37.7) % clear.length)];
				const to = solid[Math.floor((n * 53.3) % solid.length)];
				await game.call(`g.testStand(${from.x}, ${from.z})`);
				const end = await game.call(`g.testWalk(${to.x}, ${to.z}, 3)`);
				equal(end.wet, false, "still on the deck");
				equal(end.inside, false, `walked from ${from.x.toFixed(2)}, ${from.z.toFixed(2)} at ${to.x.toFixed(2)}, ${to.z.toFixed(2)}: not inside anything`);
				if (Math.hypot(end.x - to.x, end.z - to.z) > 0.03) stopped++;
			}
			more(stopped, 9, "stopped short of what they walked at");
			// Straight at the rail from the middle of the open deck: stopped by it, on the deck.
			const far = clear.reduce((best, c) => (Math.hypot(c.x, c.z) > Math.hypot(best.x, best.z) ? c : best));
			await game.call(`g.testStand(${far.x * 0.5}, ${far.z * 0.5})`);
			const edge = await game.call(`g.testWalk(${far.x * 3}, ${far.z * 3}, 4)`);
			less(Math.hypot(edge.x, edge.z), 0.9, "held by the rail, not walked off the edge");
		},
	},
	{
		name: "chests",
		about:
			"P puts a chest down wherever the colonist stands: on a deck, on the land, in a village and lashed on a boat, where it sails with the boat; P beside it fills it from the bag or empties it back; they are all still there after a reload, with what was put in them",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testGive("wood", 9), g.testGive("fish", 3), g.testRun(0.3)]`);
			// On the deck where they start.
			await game.call(`[g.act("chest"), g.testRun(0.2)]`);
			let list = await game.call(`g.testChests()`);
			equal(
				list.map((c) => c.on),
				["deck"],
				"a chest on the deck",
			);
			// Turned to it, P fills it from the bag.
			await game.call(`g.testRun(0.2)`);
			const before = await game.g(`d.body.carried`);
			await game.call(`[g.act("chest"), g.testRun(0.2)]`);
			less(await game.g(`d.body.carried`), before, "the bag emptied into it");
			list = await game.call(`g.testChests()`);
			more(list[0].items.length, 0, "the chest holds them");
			await sleep(60);
			await game.page.screenshot("test-results/shots/chest-deck.png");
			// On land.
			truthy((await game.call(`g.testAshore()`)) !== false, "ashore");
			await game.call(`[g.testGive("wood", 4), g.testRun(0.2), g.act("chest"), g.testRun(0.2)]`);
			// In a village.
			await game.call(`[g.testVillage(0), g.testGive("wood", 4), g.testRun(0.3), g.act("chest"), g.testRun(0.2)]`);
			// On a boat: it sails with it.
			await game.call(`[g.testGo("wreck"), g.testGive("wood", 4), g.testRun(0.3), g.act("chest"), g.testRun(0.2)]`);
			list = await game.call(`g.testChests()`);
			equal(
				list.map((c) => c.on),
				["deck", "land", "land", "boat"],
				"a chest on the deck, the land, a village and the boat",
			);
			const was = list[3].at;
			await game.call(`[g.testDrive(0, 0.6), g.testRun(4), g.testDrive(0, 0), g.testRun(0.5)]`);
			const now = (await game.call(`g.testChests()`))[3].at;
			more(Math.hypot(now.x - was.x, now.z - was.z), 1, "the boat's chest sails with it");
			// A look back from the wheelhouse at the afterdeck.
			await game.call(`[g.testDrive(0, 0), g.testRun(1), g.testLook(Math.PI)]`);
			await sleep(300);
			await game.page.screenshot("test-results/shots/chest-boat.png");
			await game.call(`g.testLook(0)`);
			await game.click(`[data-view="above"]`);
			await sleep(500);
			await game.page.screenshot("test-results/shots/chest-boat-above.png");
			await game.click(`[data-view="eyes"]`);
			await game.call(`g.testLook(0)`);
			await game.call(`g.testDrive(null)`);
			await game.call(`g.save()`);
			await game.reload();
			await game.resume();
			await game.call(`g.testRun(0.5)`);
			list = await game.call(`g.testChests()`);
			equal(
				list.map((c) => c.on),
				["deck", "land", "land", "boat"],
				"all still there after a reload",
			);
			more(list[0].items.length, 0, "with what was put in");
		},
	},
	...[0, 1].map((site) => ({
		name: site ? "together" : "together-same-site",
		about: `Two players on one network (run against the relay with --url), each with a town of their own founded on ${site ? "different sites" : "the same site"}: each sees the other's town beside their own, whole, and the other standing on its decks`,
		timeout: 120000,
		async run(ctx) {
			const a = await ctx.open({ slot: `tog-a${site}` });
			if (!(await a.dom(`!!document.querySelector('meta[name="free-at-sea-net"]')`))) return ctx.note("not served by the relay: run with --url against npm run lan");
			await a.begin({ play: "Colonist", mode: "Creative", name: "Ana Reef", site: 0 });
			await a.call(`g.testOpening(true)`);
			const b = await ctx.open({ slot: `tog-b${site}` });
			await b.begin({ play: "Colonist", mode: "Creative", name: "Ben Shoal", site });
			await b.call(`g.testOpening(true)`);
			for (const game of [a, b]) await game.call(`[g.setWeather("Windy"), g.testNight(0.3), g.testRun(0.3)]`);
			await sleep(3500);
			for (const [me, them, who] of [
				[a, b, "Ana"],
				[b, a, "Ben"],
			]) {
				const mine = await me.call(`g.presence().base`);
				const seen = await me.call(`g.testPeers()`);
				equal(seen.towns.length, 1, `${who} sees the other's town`);
				const far = Math.hypot(seen.towns[0].x - mine.x, seen.towns[0].z - mine.z);
				more(far, 11, `${who}: the towns do not stand through each other`);
				less(far, 31, `${who}: the other town is near enough to see`);
				more(seen.towns[0].vertices, 3000, `${who}: the town drawn whole, not as blocks`);
				const peer = seen.peers[0];
				less(Math.hypot(peer.x - seen.towns[0].x, peer.z - seen.towns[0].z), 3, `${who}: the other player on their own town`);
				truthy(await me.call(`g.blocked(${seen.towns[0].x}, ${seen.towns[0].z})`), `${who}: the other's deck is solid to a boat`);
				more(peer.y, -0.1, `${who}: the other player up on the deck, riding the swell with it`);
				less(peer.y, 0.9, `${who}: and not over it`);
				void them;
			}
			// Ana walks to the rail nearest Ben's town and looks across.
			await a.click(`[data-view="above"]`);
			await sleep(600);
			await a.page.screenshot(`test-results/shots/together-${site}.png`);
		},
	})),
	{
		name: "race",
		query: {},
		about:
			"Two players on one network (run against the relay with --url): one challenges the other, the other says yes, both count down to the same start, a course of buoys is laid, the challenger rounds every buoy and the finish line, and when the other gives up the challenger has won",
		timeout: 120000,
		async run(ctx) {
			const a = await ctx.open({ slot: "race-a" });
			const b = await ctx.open({ slot: "race-b" });
			if (!(await a.dom(`!!document.querySelector('meta[name="free-at-sea-net"]')`))) return ctx.note("not served by the relay: run with --url against npm run lan");
			// Each on a site of their own: a site another player has settled is not offered.
			for (const [game, name, site] of [
				[a, "Ana Reef", 0],
				[b, "Ben Shoal", 1],
			]) {
				await game.begin({ play: "Colonist", mode: "Creative", name, site });
				await game.call(`g.testOpening(true)`);
				await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
				await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testGo("wreck"), g.testVessel("speedboat"), g.testRun(0.3)]`);
			}
			// Their towns are put side by side on meeting, so each is already near the other.
			await a.waitDom(`window.__racing.near().length > 0`, { what: "Ben near enough to race", timeout: 15000 });
			await a.page.screenshot("test-results/shots/race-offer.png");
			await a.page.press("o");
			await b.waitDom(`window.__racing.race.state().phase === "challenged"`, { what: "Ben challenged" });
			await b.waitText("[data-race]", /challenges you to a race/i);
			await b.page.screenshot("test-results/shots/race-challenged.png");
			await b.page.press("o");
			await a.waitDom(`window.__racing.race.state().phase === "countdown"`, { what: "Ana counting down" });
			await b.waitDom(`window.__racing.race.state().phase === "countdown"`, { what: "Ben counting down" });
			await a.page.screenshot("test-results/shots/race-count.png");
			await a.waitDom(`window.__racing.race.state().phase === "racing"`, { what: "the start", timeout: 8000 });
			const course = await a.dom(`window.__racing.race.debug().course`);
			more(course.buoys.length, 1, "a course of buoys");
			// Ana rounds them all: just short of each gate, then just past it, along the way the course runs there.
			for (const mark of [...course.buoys, course.finish]) {
				const [c, s] = [Math.cos(mark.a), Math.sin(mark.a)];
				// The course is in the frame everybody shares; Ana's own game may be set aside from it.
				const off = await a.dom(`window.__racing.aside`);
				await a.call(`g.testSail(${mark.x - c * 2 - off.x}, ${mark.z - s * 2 - off.z}, ${mark.a})`);
				await sleep(120);
				await a.call(`g.testSail(${mark.x + c * 2 - off.x}, ${mark.z + s * 2 - off.z}, ${mark.a})`);
				await sleep(120);
				if (mark === course.buoys[0]) await a.page.screenshot("test-results/shots/race-buoy.png");
			}
			const done = await a.dom(`window.__racing.race.state()`);
			equal(done.phase, "finished", "over the line");
			more(done.mine, 0, "a time for Ana");
			await b.waitDom(`window.__racing.race.state().theirBuoy === ${course.buoys.length + 1}`, { what: "Ben to hear Ana finish" });
			await b.page.press("o");
			await b.click(`[data-race-act="quit"]`);
			await a.waitDom(`window.__racing.race.state().winner === "me"`, { what: "Ana to win" });
			await a.waitText("[data-race]", /gave up/i);
			await a.page.screenshot("test-results/shots/race-won.png");
		},
	},
	{
		name: "auto-view",
		about: "Flat out in a boat the view lifts above, and comes down to the helm as the throttle eases; into the water it is back behind their own eyes, whatever it was; the corner marks the view in use",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.setWeather("Clear"), g.testGo("wreck")]`);
			await game.call(`[g.testDrive(0, 1), g.testRun(1)]`);
			equal(await game.g(`d.camera.above`), true, "above at full speed");
			await game.waitFor(`document.querySelector('[data-view="above"]').getAttribute("aria-pressed") === "true"`, { what: "the corner to mark Above" });
			await game.call(`[g.testDrive(0, 0.5), g.testRun(1)]`);
			equal(await game.g(`d.camera.above`), false, "back at the helm at cruising speed");
			await game.call(`[g.testDrive(0, 0), g.testRun(2), g.setAbove(true), g.testSwim(true), g.testRun(0.5)]`);
			equal(await game.g(`d.camera.above`), false, "behind their own eyes in the water");
			await game.call(`g.testDrive(null)`);
		},
	},
	{
		name: "villagers",
		about: "A village has people about its decks and boats at its jetty; one can be talked to with E, and answers on the talking card",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.setWeather("Clear"), g.testNight(0.25)]`);
			// The first home village somebody lives in.
			const lived = await game.call(`(() => { for (let k = 0; k < 9; k++) { const r = g.testVillage(k); if (r) { for (let i = 0; i < 20; i++) g.testRun(0.1); const p = g.debug().npcs[0]; if (p && p.people && p.people.length) return k; } } return -1; })()`);
			atLeast(lived, 0, "a village with people in it");
			// Whoever met them on the jetty has said their piece.
			await clearCards(game);
			const { people, planned } = await game.g(`d.npcs[0]`);
			more(people.length, 0, "people drawn about the village");
			// Stand beside the first villager drawn and talk.
			const drawn = people.find((p) => planned.villagers.some((v) => v.id === p.id));
			truthy(drawn, "a villager among those drawn");
			const who = { ...drawn, name: planned.villagers.find((v) => v.id === drawn.id).name };
			await game.call(`[g.testAshore(${who.x}, ${who.z}), g.testRun(0.2)]`);
			await game.call(`g.act("use")`);
			// Whoever is nearest answers, on the talking card: where two stand together it may be the other one.
			await game.waitText("[data-incident]", new RegExp(`(${planned.villagers.map((one) => one.name).join("|")})`, "i"), { timeout: 4000 });
			await clearCards(game);
		},
	},
	{
		name: "dolphins",
		about: "The pod comes to a swimmer; G feeds one a fish and they stay longer; with the pod there a shark does not get its bite; H takes a fin",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testGive("fish", 3), g.testSwim(true)]`);
			await game.waitFor(`d.swimmer.wet`);
			await game.call(`g.testPod()`);
			await game.waitFor(`d.pod.with && d.pod.far < 2.5`, { timeout: 30000, what: "the pod to come alongside" });
			await until(async () => /FEED IT A FISH/i.test(await game.text("[data-prompt]")), { what: "Feed to be offered" });
			const before = await game.g(`({ left: d.pod.left, friends: d.body.friends, fish: d.body.bag.fish, xp: d.body.xp })`);
			await game.page.press("g");
			await game.waitFor(`d.body.friends === ${before.friends + 1}`, { what: "a dolphin to be fed" });
			const fed = await game.g(`({ left: d.pod.left, fish: d.body.bag.fish, firsts: d.body.firsts })`);
			equal(fed.fish, before.fish - 1, "fish after feeding one");
			more(fed.left, before.left, "how long the pod stays, once fed");
			truthy(fed.firsts.includes("dolphin"), "a dolphin's help is a first");
			// With the pod guarding, a shark that comes is seen off.
			equal(await game.g(`d.pod.guards`), true, "the pod guards a swimmer");
			await clearCards(game);
			await game.call(`g.testShark()`);
			await sleep(9000);
			equal(await game.g(`d.body.lives`), 3, "lives after a shark came while the pod was there");
			// A fin to hold: the swimmer is towed.
			await clearCards(game);
			if (await game.g(`d.pod.with`)) {
				const at = await game.g(`[d.me.x, d.me.z]`);
				await game.page.press("h");
				const towed = await until(() => game.g(`d.swimmer.towed`), { timeout: 4000, what: "to be towed" }).catch(() => false);
				if (towed) {
					await game.hold("w", 1500);
					more(Math.hypot(...(await game.g(`[d.me.x - ${at[0]}, d.me.z - ${at[1]}]`))), 1, "metres towed in a second and a half");
				} else ctx.note("the pod was too far off to take a fin; towing was not checked");
			}
		},
	},
	{
		name: "ashore-night",
		about: "The island by day is safe; after dark the Gaunts come out, warn, chase, and take a life from anyone still on the sand; a night afloat is counted",
		async run(ctx) {
			const game = await colonist(ctx);
			equal(await game.call(`g.testAshore() !== false`), true, "there is land to stand on");
			await game.waitFor(`d.swimmer.ashore`);
			const day = await game.g(`({ where: ${WHERE}, shore: d.shore })`);
			equal([day.where.wet, day.where.ashore], [false, true], "ashore");
			more(day.where.ground, -0.08, "the ground underfoot");
			equal([day.shore.light, day.shore.out.length], ["day", 0], "the island by day");
			matches(await game.text("[data-prompt]"), /WALK/i, "what can be done ashore");
			// Walking moves, on the ground.
			await clearCards(game);
			const from = await game.g(`[d.me.x, d.me.z]`);
			await game.hold("w", 800);
			more(Math.hypot(...(await game.g(`[d.me.x - ${from[0]}, d.me.z - ${from[1]}]`))), 0.1, "metres walked");
			// Back to the tide line, wherever that walk went.
			await game.call(`g.testAshore()`);
			await game.waitFor(`d.swimmer.ashore && !d.swimmer.wet`);
			// Night falls with the survivor on the sand.
			await game.call(`g.testNight(0.74)`);
			await game.waitFor(`d.shore.light === "night" && d.shore.out.length > 0`, { timeout: 15000, what: "the Gaunts to come out" });
			await game.waitText("[data-self-warn]", /GAUNTS \d+ M: GET TO THE WATER/i);
			const far = await game.waitFor(`d.shore.near`, { what: "a Gaunt in sight" });
			await game.waitFor(`d.shore.near !== null && d.shore.near < ${far} - 1`, { timeout: 20000, what: "the Gaunts to come nearer" });
			await game.waitFor(`d.body.lives === 2`, { timeout: 40000, what: "the Gaunts to reach the survivor" });
			await game.waitFor(`!d.swimmer.ashore && !d.body.fading`, { timeout: 20000, what: "to come to on the quay" });
			truthy((await game.g(`d.body.firsts`)).includes("hurt"), "being hurt is a first");
			// A night seen out afloat is counted, and is worth experience.
			await clearCards(game);
			const before = await game.g(`({ nights: d.body.nights, xp: d.body.xp })`);
			await game.call(`g.testNight(0.97)`);
			await game.waitFor(`d.body.nights === ${before.nights + 1}`, { timeout: 30000, what: "the night to end" });
			atLeast((await game.g(`d.body.xp`)) - before.xp, 60, "experience for a night afloat");
			equal(await game.g(`d.shore.light`), "day", "the light after dawn");
		},
	},
	{
		name: "level",
		about: "Experience raises the level; a level brings what it says (carry at 5, breath at 10, a life at 20) and opens plans at the workbench, which the Supplier then builds from",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.click("[data-supplier]");
			// At level 1 a solar deck is not for sale, however much is in the store.
			await game.call(`["scrap", "shell", "wood", "kelp", "stone", "ore", "fruit"].forEach((item) => g.testGive(item, 90, true)), g.testGive("pearl", 20, true)`);
			const bare = await game.g(`d.areas.find((a) => a.use === "bare").i`);
			includes(await game.words('[data-build] [data-id="solar"]'), "Level 5", "the Supplier's list says when Solar's plan can be learned");
			await game.click('[data-build] [data-id="solar"]', { dom: true });
			await game.tapDeck(bare);
			await sleep(400);
			equal(await game.g(`d.areas.find((a) => a.i === ${bare}).use`), "bare", "the deck after trying to build what is not yet sold");
			// One point short of level 2, then over.
			await game.call(`g.testXp(10)`);
			equal(await game.g(`[d.body.level, d.body.xp]`), [1, 10], "level at 10 experience");
			await game.call(`g.testXp(1)`);
			equal(await game.g(`d.body.level`), 2, "level at 11 experience");
			await game.waitText("[data-news]", /LEVEL 2/i);
			await game.waitText("[data-self]", /LEVEL \| 2/i);
			// Level 5: four more to carry, and more to learn at the workbench.
			await game.call(`g.testXp(84 - 11)`);
			const five = await game.g(`({ level: d.body.level, kit: d.body.kit })`);
			equal([five.level, five.kit.carry], [5, 16], "level and carry at 84 experience");
			await game.waitText("[data-news]", /LEVEL 5 .*CARRY 4 MORE .*NOW AT THE WORKBENCH/i);
			await game.waitText("[data-self]", /BAG \| 0 \/ 16/i);
			// The level alone does not sell it: the plan has to be learned, and only at the bench on the home quay.
			includes(await game.words('[data-build] [data-id="solar"]'), "Workbench", "the Supplier's list once the level is reached");
			await game.tapDeck(bare);
			await sleep(400);
			equal(await game.g(`d.areas.find((a) => a.i === ${bare}).use`), "bare", "the deck before the plan is learned");
			// Everything Solar's plan needs, in order, then the plan: each is paid for from the store.
			const tree = (await game.call(`g.tech()`)).nodes;
			const chain = [];
			const need = (id) => {
				const node = tree.find((n) => n.id === id);
				truthy(node, `${id} is in the tree`);
				for (const before of node.needs) need(before);
				if (!chain.includes(id)) chain.push(id);
			};
			need("solar");
			await game.call(`g.testAshore()`);
			equal(await game.call(`g.learn("${chain[0]}")`), false, "learning away from the workbench");
			await game.call(`g.testGo("bench")`);
			const stored = async () => Object.values(await game.g(`d.body.store`)).reduce((a, b) => a + b, 0);
			for (const id of chain) {
				const before = await stored();
				equal(await game.call(`g.learn("${id}")`), true, `${id} is learned at the bench`);
				less(await stored(), before, `the store after paying for ${id}`);
			}
			equal((await game.call(`g.tech()`)).nodes.find((n) => n.id === "solar").state, "owned", "Solar's plan in the tree");
			ctx.note(`learned for Solar: ${chain.join(" → ")}`);
			await until(async () => !/Workbench|Level/i.test(await game.words('[data-build] [data-id="solar"]')), { what: `the Supplier's list to price Solar (it reads "${await game.words('[data-build] [data-id="solar"]')}")` });
			// From the bench the bare deck may be behind them: lift the view above, where every deck can be tapped.
			await game.click("[data-play-switch]", { dom: true });
			await game.waitFor(`g.above && d.camera.y > 2`, { what: "the view to lift above" });
			// The tool may have been put away on the walk to the bench: take it up again if so.
			if ((await game.dom(`document.querySelector('[data-build] [data-id="solar"]').getAttribute("aria-pressed")`)) !== "true") await game.click('[data-build] [data-id="solar"]', { dom: true });
			await game.tapDeck(bare);
			await game.waitFor(`d.areas.find((a) => a.i === ${bare}).use === "solar"`, { timeout: 6000, what: "Solar to be built once its plan is learned" }).catch(async (error) => {
				throw new Error(`${error.message}; the news reads "${await game.text("[data-news]")}", the store holds ${JSON.stringify(await game.g(`d.body.store`))}`);
			});
			// Level 10: breath. Level 20: a life, added to those left.
			await game.call(`g.testXp(285 - 84)`);
			atLeast((await game.g(`d.body.kit`)).breath, 25, "breath at level 10");
			await game.call(`g.testBody({ lives: 2 })`);
			await game.call(`g.testXp(874 - 285)`);
			const twenty = await game.g(`({ level: d.body.level, kit: d.body.kit, lives: d.body.lives })`);
			atLeast(twenty.level, 20, "level at 874 experience and what building earned");
			equal([twenty.kit.life, twenty.lives], [4, 3], "most lives, and lives left, at level 20");
			// It is all saved: the level, the kit, what was learned, and what was built.
			await game.reload();
			await game.resume();
			const back = await game.g(`({ level: d.body.level, kit: d.body.kit, lives: d.body.lives, uses: d.areas.map((a) => a.use).sort() })`);
			equal([back.level, back.kit, back.lives], [twenty.level, twenty.kit, twenty.lives], "level, kit and lives after Continue");
			equal(back.uses, ["port", "solar"], "decks after Continue");
			equal(
				(await game.call(`g.tech()`)).nodes.filter((n) => chain.includes(n.id) && n.state !== "owned").map((n) => n.id),
				[],
				"what was learned, after Continue",
			);
		},
	},
	{
		name: "materials",
		about: "The Supplier is paid in what has been gathered: the list shows the bill, the store pays it, and short of materials nothing is built",
		async run(ctx) {
			const game = await colonist(ctx);
			const bare = await game.g(`d.areas.find((a) => a.use === "bare").i`);
			await game.click("[data-supplier]");
			// The bill, in the Tropics' own words.
			includes(await game.words('[data-build] [data-id="house"]'), "Driftwood", "the House's bill in the list");
			await game.click('[data-build] [data-id="house"]', { dom: true });
			// With nothing gathered, nothing is built.
			await game.tapDeck(bare);
			await sleep(400);
			equal(await game.g(`d.areas.find((a) => a.i === ${bare}).use`), "bare", "the deck with nothing to pay with");
			// With wood but no scrap, still nothing; with both, a house, and the store pays 3 driftwood and 2 scrap.
			await game.call(`g.testGive("wood", 10, true)`);
			await game.tapDeck(bare);
			await sleep(400);
			equal(await game.g(`[d.areas.find((a) => a.i === ${bare}).use, d.body.store]`), ["bare", { wood: 10 }], "the deck and the store with only wood");
			await game.call(`g.testGive("scrap", 1, true)`);
			await game.call(`g.testGive("scrap", 1)`);
			const before = await game.g(BODY);
			const at = await game.deckAt(bare);
			await game.page.move(at.x, at.y);
			await game.waitText("[data-tip]", /HOUSE · 3 DRIFTWOOD · 2 SCRAP/i);
			await game.tapDeck(bare);
			await game.waitFor(`d.areas.find((a) => a.i === ${bare}).use === "house"`, { what: "a house paid for in materials" });
			const after = await game.g(BODY);
			equal([after.store.wood ?? 0, (after.store.scrap ?? 0) + (after.bag.scrap ?? 0)], [7, 0], "what is left: the bag and the store both pay");
			equal(after.xp - before.xp, 25, "experience for a build");
			equal(await game.g(`d.credits`), 10, "credits are not touched");
			// A platform is ordered the same way.
			await game.call(`[g.testGive("scrap", 4, true), g.testGive("kelp", 2, true)]`);
			await game.click('[data-build] [data-id="flotation"]', { dom: true });
			const berth = await game.g(`g.testPoint(d.berths[0].x + d.drift.x, d.berths[0].z + d.drift.z)`);
			await game.tap(berth.x, berth.y);
			await game.waitFor(`d.orders.length === 1`, { what: "a Flotation ordered for materials" });
			const paid = await game.g(`d.body.store`);
			equal([paid.scrap ?? 0, paid.wood ?? 0, paid.kelp ?? 0], [0, 5, 0], "the store after a Flotation's 4 scrap, 2 driftwood and 2 seagrass");
		},
	},
	{
		name: "builder-costs",
		about:
			"Outside Creative the builder's parts cost what they are made of: the bar shows how many of each part can be made and draws what a part is short of, the picker draws a deck's three driftwood, a click pays for it out of the store, Shift-click gives most of it back, undo gives back exactly, a fill is refused with how many could be paid for, and a foam pontoon wants credits",
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			// The field guide is filled in beforehand, so that what is short is not talked over.
			await game.call(`[g.testKnown(), g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			await clearCards(game);
			const at = (await game.call(`g.testBlocks()`)).at;
			const box = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			const count = async () => (await game.call(`g.testBlocks()`)).count;
			const wood = async () => (await game.g(`d.body.store.wood ?? 0`)) + (await game.g(`d.body.bag.wood ?? 0`));
			const undo = () => game.dom(`dispatchEvent(new KeyboardEvent("keydown", { key: "z", metaKey: true }))`);
			// A deck in hand: its place in the bar is pale, with driftwood drawn on it for what it lacks; the picker draws its bill.
			const slot = (n) =>
				game.dom(
					`(() => { const b = document.querySelector('[data-hotbar] [data-slot="${n}"]'); return { short: b.hasAttribute("data-short"), n: b.querySelector("b").textContent, lack: [...b.querySelectorAll("i svg")].map((s) => s.dataset.sign), said: b.getAttribute("aria-label") }; })()`,
				);
			await game.waitVisible("[data-hotbar]");
			await game.page.press("1");
			equal(await game.call(`g.building()`), true, "a part in hand outside Creative");
			await game.waitDom(`document.querySelector('[data-hotbar] [data-slot="0"]').hasAttribute("data-short")`, { what: "the deck's place to show it cannot be made" });
			equal([(await slot(0)).short, (await slot(0)).lack, (await slot(0)).n], [true, ["wood"], ""], "the deck's place: none can be made, and driftwood is what it lacks");
			matches((await slot(0)).said, /1: Deck · Boards, enough for 0/, "and it says so to a screen reader");
			falsy(/place deck|pick a part|shift click/i.test(await game.text("[data-prompt]")), "no list of the builder's keys in the prompts");
			await game.page.press("Backspace");
			await game.waitVisible("[data-picker]");
			await game.page.move(...(await game.centre(`[data-picker] [data-part="floor"]`)));
			await game.waitDom(`/Deck/.test(document.querySelector("[data-picker] .told b")?.textContent ?? "")`, { what: "the deck to be named under the pointer" });
			equal(
				await game.dom(
					`(() => { const bill = document.querySelector("[data-picker] .told .bill"); return [bill.getAttribute("aria-label"), [...bill.querySelectorAll("span")].map((s) => [s.querySelector("svg").dataset.sign, s.textContent, s.hasAttribute("data-short")])]; })()`,
				),
				["Takes 3 Driftwood", [["wood", "3", true]]],
				"a deck's bill in the picker: three driftwood, drawn, and short",
			);
			await game.page.screenshot("test-results/shots/builder-cost-picker.png");
			await game.page.press("Backspace");
			await game.waitHidden("[data-picker]");
			// With nothing gathered a click lays nothing, and says why.
			await game.call(`g.testTip(0.6, 0.5)`);
			await sleep(200);
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.2)`);
			equal(await count(), 0, "no deck with nothing to pay with");
			matches(await game.text("[data-news]"), /DECK: SHORT 3 DRIFTWOOD/i, "short, said");
			// Five driftwood in the store: a deck takes three of them.
			await game.call(`g.testGive("wood", 5, true)`);
			await game.waitDom(`document.querySelector('[data-hotbar] [data-slot="0"] b').textContent === "1"`, { what: "the deck's place to count one" });
			equal([(await slot(0)).short, (await slot(0)).lack], [false, []], "enough held for one: nothing short");
			// A wall is three driftwood too, a door three and a scrap: its place still wants the scrap.
			equal([(await slot(1)).n, (await slot(3)).lack], ["1", ["scrap"]], "a wall can be made once; a door lacks its scrap");
			await sleep(200);
			await game.page.screenshot("test-results/shots/builder-cost.png");
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.2)`);
			equal([await count(), await wood()], [1, 2], "a deck laid, paid for with three driftwood");
			// Taken away, most of it comes back; undone, it is paid for again at what came back.
			await game.page.click(box.x, box.y, 8);
			await game.call(`g.testRun(0.2)`);
			equal([await count(), await wood()], [0, 4], "Shift-click takes it away and gives two of three back");
			await undo();
			await game.call(`g.testRun(0.2)`);
			equal([await count(), await wood()], [1, 2], "undoing the removal puts it back for the two it gave");
			await undo();
			await game.call(`g.testRun(0.2)`);
			equal([await count(), await wood()], [0, 5], "undoing the deck gives back all three");
			// A fill of three more decks wants nine: with two, none is laid, and it says none could be.
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.2)`);
			equal([await count(), await wood()], [1, 2], "a deck laid again");
			await game.call(`g.testAimAt(${at[0] + 9}, 0, ${at[2] + 9})`);
			await game.call(`g.testBlock(${at[0] + 6}, 0, ${at[2] + 9}, "floor")`);
			await game.call(`g.testLastPut(${at[0] + 6}, 0, ${at[2] + 9}, "f")`);
			const before = await count();
			await game.call(`g.testFill()`);
			equal([await count(), await wood()], [before, 2], "a fill short of driftwood lays nothing and takes nothing");
			matches(await game.text("[data-news]"), /FILL OF 3: SHORT 7 DRIFTWOOD · ENOUGH FOR 0/i, "and says how many it could pay for");
			await game.call(`g.testGive("wood", 7, true)`);
			await game.call(`g.testAimAt(${at[0] + 9}, 0, ${at[2] + 9})`);
			await game.call(`g.testFill()`);
			equal([await count(), await wood()], [before + 3, 0], "with enough, the fill is laid and paid for");
			// A foam pontoon is bought: ten credits are not enough; steel drums are welded from scrap instead.
			await game.page.press("8");
			equal((await game.call(`g.testBlocks()`)).building, "float", "the eighth place of the bar is a pontoon");
			equal(await game.g(`d.credits`), 10, "ten credits to start");
			equal((await slot(7)).lack, ["credits"], "its place draws a coin: credits are what it lacks");
			await game.call(`g.testAimAt(${at[0] + 3}, -2, ${at[2] - 6})`);
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.2)`);
			matches(await game.text("[data-news]"), /PONTOON: SHORT 14 CREDITS/i, "short of credits, said");
			equal(
				[(await game.call(`g.testGhost()`)).why, await game.dom(`[...document.querySelectorAll(".why svg")].map((s) => s.dataset.sign)`), await game.words(".why .sr")],
				["short", ["credits"], "Not enough to make it"],
				"the mark is red for want of credits: a coin by the middle of the view, and the words for a screen reader",
			);
			await game.page.screenshot("test-results/shots/builder-cost-short.png");
			await game.call(`[g.builderPick("styles", 1), g.testGive("scrap", 4, true)]`);
			const n = await count();
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.2)`);
			equal([await count(), await game.g(`d.body.store.scrap ?? 0`), await game.g(`d.credits`)], [n + 1, 0, 10], "steel drums paid in scrap, credits untouched");
		},
	},
	{
		name: "lost",
		about: "From the second day starving costs a life and leaves the survivor half fed; the last life lost ends the run, and there is nothing to continue",
		async run(ctx) {
			const game = await colonist(ctx);
			// Nobody starves on their first day: on to the second morning.
			await game.call(`[g.testNight(0.995), g.testRun(4)]`);
			equal((await game.call(`g.testClock()`)).day, 2, "the day, after dawn");
			await game.call(`g.testBody({ hunger: 0.3 })`);
			await game.waitFor(`d.body.lives === 2`, { timeout: 20000, what: "starving to cost a life" });
			await game.waitFor(`!d.body.fading`, { timeout: 20000, what: "to come round" });
			close(await game.g(`d.body.hunger`), 50, 3, "hunger after starving");
			equal(await game.g(`d.body.lost`), false, "the run goes on with two lives");
			await game.waitText("[data-self]", /LIVES \| 2/i);
			// The last one.
			await game.call(`g.testBody({ hunger: 0.3, lives: 1 })`);
			await game.waitFor(`d.body.lost`, { timeout: 30000, what: "the run to be lost" });
			await game.waitVisible("[data-over]", { timeout: 20000 });
			matches(await game.text("[data-over]"), /MARA VOE|DAY \d+/i, "how it ended");
			truthy(await game.visible("[data-over-again]"), "a way to begin again is offered");
			// The save is gone: a lost run cannot be continued.
			await game.reload();
			equal(await game.visible("[data-continue]"), false, "Continue is offered after a lost run");
		},
	},
	{
		name: "torch-night",
		about: "A night ashore with a torch, from dusk to burn-out: the Gaunts come to the edge of its light, a few body-lengths off; press in as it gutters; hang back a moment when it dies; then come",
		timeout: 150000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.setWeather("Clear"), g.testTech("torch"), g.testAshore()]`);
			await game.waitFor(`d.swimmer.ashore`);
			await clearCards(game);
			// Dusk: 50 seconds of it for a colonist, and nothing hunts yet.
			await game.call(`g.testNight(0.61)`);
			const dusk = await game.call(`g.testClock()`);
			await game.call(`g.testRun(20)`);
			const later = await game.call(`g.testClock()`);
			close((later.cycle - dusk.cycle) / (later.clock - dusk.clock), 0.12 / 50, 0.0003, "the pace of the day through a colonist's dusk");
			equal(await game.g(`d.shore.light`), "dusk", "still dusk twenty seconds on");
			// Lit just before dark.
			await game.call(`g.testNight(0.715)`);
			await game.call(`g.act("light")`);
			const lit = await game.g(`({ lit: d.living.lit, burning: d.living.burning, lights: d.shore.lights })`);
			equal(lit.lit, true, "the torch is lit");
			close(lit.burning.seconds, 50, 1, "seconds a torch burns");
			close(lit.lights[0].r, 0.6, 0.001, "how far its light keeps them, in world units");
			await game.waitText("[data-self-warn]", /TORCH|GAUNTS|DUSK/i);
			// The night, sampled once a second until the light is gone.
			const seen = [];
			for (let t = 0; t < 70; t++) {
				await game.call(`g.testRun(1)`);
				const now = await game.g(`({ near: d.shore.near, r: d.shore.lights[0]?.r ?? 0, left: d.living.burning?.seconds ?? 0, lives: d.body.lives, light: d.shore.light, out: d.shore.out.length, ashore: d.swimmer.ashore })`);
				seen.push({ t, ...now });
				if (now.left <= 0 && (now.lives < 3 || !now.ashore)) break;
			}
			const held = seen.filter((s) => s.left > 14 && s.near !== null && s.near < 0.75);
			atLeast(held.length, 8, `seconds the Gaunts stood at the edge of the steady light (${seen.map((s) => (s.near === null ? "-" : s.near.toFixed(2))).join(" ")})`);
			for (const s of held) atLeast(s.near, 0.59, `nearest Gaunt against a steady torch at ${s.t} s`);
			less(Math.max(...held.map((s) => s.near)) / 0.14, 5.5, "body-lengths off at the edge of the light");
			// Guttering: the light sinks and they come in with it, never touching while it burns.
			const dying = seen.filter((s) => s.left > 0 && s.left < 12);
			atLeast(dying.length, 8, "seconds of guttering seen");
			less(Math.min(...dying.map((s) => s.r)), 0.42, "how small the light gets");
			less(Math.min(...dying.map((s) => s.near ?? 9)), 0.45, "how near they press");
			equal(
				dying.every((s) => s.lives === 3),
				true,
				"no blow lands while the torch burns",
			);
			truthy(
				seen.some((s) => s.left > 0 && s.left < 12.5),
				"the guttering was seen",
			);
			// Burnt out: they come.
			await game.waitFor(`d.body.lives === 2`, { timeout: 20000, what: "the Gaunts to reach them once the light is out" });
			const out = seen.find((s) => s.left <= 0);
			truthy(out, "the torch burnt out within the night");
			equal(out.light, "night", "it is still night when the torch dies: one torch is not a whole night");
		},
	},
	{
		name: "reload-aboard",
		about: "Leave the page at the tug's wheel, off the town: Continue puts them back aboard where the tug lay",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`g.testGo("wreck")`);
			await game.waitFor(`d.me.aboard === 0`, { what: "to be aboard the tug" });
			await game.call(`g.testRun(1)`);
			const before = await game.g(`({ aboard: d.me.aboard, tug: d.tugs[0], offDeck: d.tugs[0].offDeck })`);
			more(before.offDeck, 4, "the tug lies well off the town");
			await game.reload();
			await game.resume();
			await game.call(`g.testRun(1)`);
			const after = await game.g(`({ aboard: d.me.aboard, tug: d.tugs[0], where: ${WHERE} })`);
			equal(after.aboard, 0, "aboard after Continue");
			equal([after.where.wet, after.where.ashore], [false, false], "not in the water or on the land");
			close(after.tug.x, before.tug.x, 0.1, "the tug's east after Continue");
			close(after.tug.z, before.tug.z, 0.1, "the tug's south after Continue");
			close(Math.cos(after.tug.heading - before.tug.heading), 1, 0.01, "the tug's heading after Continue");
			await game.waitText("[data-prompt]", /./);
		},
	},
	{
		name: "quay-delivery",
		about: "The colonist's own tug left lying at the quay is not in the way: a fleet tug brings the platform in round it; and with no fleet tug an unclaimed platform is taken back, its mark cleared, and said",
		timeout: 240000,
		query: { fast: "10" },
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testCredits(100000), g.setWeather("Clear"), g.testNight(0.2)]`);
			// With only their own tug: nobody will tow it for them. It is said, then taken back, and nothing stays marked.
			const first = await game.call(`g.testOrder("flotation")`);
			atLeast(first, 0, "a platform ordered");
			equal(await game.g(`d.orders[0].paid ?? 0`), 0, "a test order records nothing paid, since nothing is charged");
			await game.call(`[g.testRun(95), g.testNight(0.2)]`);
			equal(await game.g(`d.orders.length`), 1, "still waiting at ninety-five seconds");
			await game.call(`[g.testRun(95), g.testNight(0.2)]`);
			equal(await game.g(`[d.orders.length, d.tows.length]`), [0, 0], "taken back after three minutes: no order, nothing on the water");
			equal(await game.g(`d.areas.length`), 2, "the town's decks, unchanged");
			// A second port keeps a fleet tug. The colonist's own lies where it was left, by the quay, right where platforms take shape.
			const bare = await game.g(`d.areas.find((a) => a.use === "bare").i`);
			equal(await game.call(`g.testBuildAt(${bare}, "port")`), true, "a second port");
			await game.waitFor(`d.tugs.length === 2`, { what: "the port's tug" });
			const parked = await game.g(`d.tugs[0]`);
			const second = await game.call(`g.testOrder("flotation")`);
			const lying = await game.g(`d.tows[0]`);
			less(Math.hypot(lying.x - parked.x, lying.z - parked.z), 2.6, "the platform takes shape beside the colonist's tug");
			for (let n = 0; n < 12 && (await game.g(`d.areas.length`)) < 3; n++) await game.call(`[g.testRun(5), g.testNight(0.2)]`);
			equal(await game.g(`[d.areas.length, d.orders.length]`), [3, 0], "the platform is moored and the order closed");
			truthy((await game.g(`d.areas.map((a) => a.i)`)).includes(second), "it is the platform that was ordered");
			const moved = await game.g(`d.tugs[0]`);
			equal(moved.job, -1, "the colonist's tug was given no job");
			more(Math.hypot(moved.x - lying.x, moved.z - lying.z), 1.5, "the colonist's tug was eased clear of where the platform lay");
		},
	},
	{
		name: "reload-water",
		about: "Leave the page while under water with things in the bag: Continue puts the swimmer back where they were, with what they had",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testGive("shell", 3), g.testGive("wood", 2, true)]`);
			const find = await game.call(`g.testFind("shell", "bed")`);
			truthy(find, "a shell on the seabed");
			await game.call(`g.camera.face(Math.PI)`);
			await game.waitFor(`d.swimmer.reach && d.swimmer.reach.id === ${find.id}`);
			await game.page.press("f");
			await game.waitFor(`d.body.bag.shell === ${3 + find.gives}`, { what: "the shell to be taken" });
			await clearCards(game);
			const before = await game.g(`({ where: ${WHERE}, body: ${BODY}, taken: d.harvest.taken, play: d.play, name: d.body.name })`);
			more(before.where.depth, 0.5, "depth on the seabed");
			await game.reload();
			await game.resume();
			const after = await game.g(`({ where: ${WHERE}, body: ${BODY}, taken: d.harvest.taken, play: d.play, name: d.body.name })`);
			equal([after.play, after.name], [before.play, before.name], "the game and the name after Continue");
			equal([after.where.wet, after.where.ashore], [true, false], "in the water after Continue");
			close(after.where.x, before.where.x, 0.05, "east after Continue");
			close(after.where.z, before.where.z, 0.05, "south after Continue");
			close(after.where.depth, before.where.depth, 0.6, "depth after Continue");
			equal([after.body.bag, after.body.store, after.body.lives, after.body.xp, after.body.firsts], [before.body.bag, before.body.store, before.body.lives, before.body.xp, before.body.firsts], "bag, store, lives, experience and firsts after Continue");
			equal(after.taken, before.taken, "what is gone from the world after Continue");
			// The shell that was taken is still gone.
			const again = await game.call(`g.testFind("shell", "bed")`);
			truthy(again && again.id !== find.id, "the nearest shell is another one");
		},
	},
];
