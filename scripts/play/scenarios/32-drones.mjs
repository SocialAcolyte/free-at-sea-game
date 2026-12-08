/**
 * The builder drones: what is wanted under the water is marked, and small ROVs from the dock under the home quay
 * build it; more of them build faster; now and then a squid wrecks one, and it lies on the seabed as salvage.
 */
import { atLeast, close, equal, falsy, less, matches, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const B = 0.125;
const RISE = 0.25;
const DECK_Y = 0.36;
/** A new Colonist with the opening told, a clear day, stood on the home quay, with the squid kept away unless asked for. */
const start = async (ctx, mode = "Medium", options = {}) => {
	const game = await ctx.open(options);
	await game.begin({ mode, name: "Mara Voe" });
	// The drones are a Hamlet's: outside Creative the base is put there.
	await game.call(`[g.testTier(2), g.testKnown(), g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3), g.testSquidOff()]`);
	for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
	atStart.set(game, (await game.call(`g.testBlocks()`)).count);
	return game;
};
const middle = (game) => game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
const drones = (game) => game.call(`g.testDrones()`);
/** What stands at the start of each game (its starter raft), counted from: what is built here. */
const atStart = new WeakMap();
const count = async (game) => (await game.call(`g.testBlocks()`)).count - (atStart.get(game) ?? 0);
const held = async (game, item) => (await game.g(`d.body.store.${item} ?? 0`)) + (await game.g(`d.body.bag.${item} ?? 0`));
/** Lets the game run, a second or two at a time, until `done` says so: the seconds of the game's clock it took. */
const runUntil = async (game, done, { most = 600, step = 2, what = "the drones" } = {}) => {
	for (let t = 0; t <= most; t += step) {
		if (await done(await drones(game))) return t;
		// (A long wait would starve a Colonist outside Creative: they are kept fed, since it is the drones that are looked at.)
		await game.call(`[g.testBody({ lives: 3, hunger: 100 }), g.testRun(${step})]`);
	}
	throw new Error(`${what} took longer than ${most} s of the game's clock: ${JSON.stringify(await drones(game)).slice(0, 900)}`);
};
/** A view from a point of the town's frame toward another, for a picture. */
const look = async (game, from, to, file) => {
	const drift = await game.g(`({ x: d.drift.x, z: d.drift.z })`);
	await game.call(`[g.testEye(${from[0] + drift.x}, ${from[1]}, ${from[2] + drift.z}, ${to[0] + drift.x}, ${to[1]}, ${to[2] + drift.z}), g.testRun(0.05)]`);
	await sleep(350);
	await game.page.screenshot(`test-results/shots/${file}.png`);
	await game.call(`g.testEye()`);
};
/** A cell `dx`, `dz` cells from the colonist's own, standing on the seabed there. */
const onBed = async (game, at, dx, dz) => [at[0] + dx, await game.call(`g.testBed(${at[0] + dx}, ${at[2] + dz})`), at[2] + dz];
const midOf = (cell) => [(cell[0] + 0.5) * B, DECK_Y + (cell[1] + 0.5) * RISE, (cell[2] + 0.5) * B];

export default [
	{
		name: "seabed",
		about:
			"With a part in hand a cell on the seabed is aimed at from the view below and shown by a plain mark; a click there builds nothing by hand: it marks the part, holds its cost and queues it; Shift-click takes the mark away and gives the cost back; the drone from under the quay builds what is marked, a room of hull plate on the seabed is dry and has a floor to stand on, and a part marked to come away is taken out by a drone",
		timeout: 240000,
		async run(ctx) {
			const game = await start(ctx);
			const box = await middle(game);
			const at = (await game.call(`g.testBlocks()`)).at;
			await game.call(`[g.testGive("wood", 40, true), g.testGive("scrap", 60, true), g.testCredits(300)]`);
			// On the starter raft a deck is still laid by hand, at the level of its deck (a storey under where a quay's was).
			await game.page.press("1");
			await game.call(`g.testTip(0.6, 0.5)`);
			equal((await game.call(`g.testBlocks()`)).aim.put[1], -1, "from the raft, a deck at the level of its deck");
			matches((await game.call(`g.builtSaid()`)).lines.join(" | "), /Drones 1 · 0 working · 0 parts queued/i, "the fleet, said in the builder's figures");
			matches(await game.text("[data-prompt]"), /K \| BUILD A DRONE/i, "and the key for another, stood over the quay's cradle");
			// From below, tipped down: the cell that stands on the seabed, marked plainly.
			await game.click(`[data-view="below"]`);
			await game.call(`g.testRun(1.5)`);
			const cam = await game.g(`d.camera`);
			await game.call(`g.testTip(${cam.yaw}, 0.8)`);
			await sleep(300);
			const aim = (await game.call(`g.testBlocks()`)).aim;
			truthy(aim.put, "a cell to build in, looking down at the seabed");
			// Nothing built there: a deck marked there begins a structure of its own, whose frame its cells are of.
			const on = JSON.stringify(aim.on);
			equal(aim.put[1], await game.call(`g.testBed(${aim.put[0]}, ${aim.put[2]}, ${on})`), "the cell that stands on the seabed");
			const drift = await game.g(`({ x: d.drift.x, z: d.drift.z })`);
			const there = (await game.call(`g.testCellAt([${aim.put}], ${on})`)).middle;
			const floor = await game.call(`g.testFloor(${there.x + drift.x}, ${there.z + drift.z})`);
			const foot = DECK_Y + aim.put[1] * RISE;
			more(foot, floor, "its foot clear of the sand");
			less(foot - floor, 1.2 * RISE + 0.001, "and no more than a storey and a bit over it");
			const ghost = await game.call(`g.testGhost()`);
			equal([ghost.shown, ghost.red], [true, false], "the mark shows, and not in red");
			await game.page.screenshot("test-results/shots/drones-ghost.png");
			// A click marks it: nothing is built, its cost is held, and it is queued.
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.1)`);
			equal(await count(game), 0, "nothing built by hand under the water");
			let fleet = await drones(game);
			equal([fleet.queued, fleet.plans], [1, 1], "one part marked and queued");
			equal(await held(game, "wood"), 37, "its three driftwood held");
			matches(await game.text("[data-news]"), /MARKED: THE DRONES BUILD/i, "said");
			equal((await game.call(`g.testGhost()`)).red, true, "the mark is red there now: the cell is spoken for");
			// Shift-click on the mark takes it away, and the driftwood comes back.
			await game.page.click(box.x, box.y, 8);
			await game.call(`g.testRun(0.1)`);
			fleet = await drones(game);
			equal([fleet.queued, fleet.plans], [0, 0], "the mark taken away");
			equal(await held(game, "wood"), 40, "and its cost given back whole");
			// Under the sand, and beyond the drones' reach, nothing can be marked.
			equal(await game.call(`g.testMark(${aim.put[0]}, ${aim.put[1] - 2}, ${aim.put[2]}, "floor", 0, 0, ${on})`), false, "not under the seabed");
			equal(await game.call(`g.testMark(${aim.put[0] + 400}, -4, ${aim.put[2]}, "floor", 0, 0, ${on})`), false, "not out of reach of any dock");
			// A room of hull plate on the seabed: a floor, four walls and a floor over it.
			const room = await onBed(game, at, 11, -8);
			const scrap = await held(game, "scrap");
			truthy(await game.call(`g.testMark(${room[0]}, ${room[1]}, ${room[2]}, "floor")`), "its floor marked");
			for (const turn of [0, 1, 2, 3]) truthy(await game.call(`g.testMark(${room[0]}, ${room[1]}, ${room[2]}, "hull", ${turn}, 1)`), `a wall marked on side ${turn}`);
			truthy(await game.call(`g.testMark(${room[0]}, ${room[1] + 1}, ${room[2]}, "floor")`), "and the floor over it");
			fleet = await drones(game);
			equal([fleet.queued, fleet.plans, await count(game)], [6, 6, 0], "six parts queued, none built yet");
			equal(await held(game, "scrap"), scrap - 28, "four plain hull walls' scrap held");
			const mid = midOf(room);
			await game.call(`g.pickBlock(0)`);
			await look(game, [mid[0] + 0.3, mid[1] + 0.22, mid[2] + 0.36], mid, "drones-blueprint");
			// The drone leaves its dock, takes the parts on and builds them.
			let seen = new Set();
			const took = await runUntil(game, (d) => (d.drones.forEach((one) => seen.add(one.state)), d.queued === 0), { what: "the room" });
			ctx.note(`one drone built six parts on a seabed ${Math.round(-floor * 12)} m down in ${took} s of the game's clock`);
			for (const state of ["fetch", "carry", "work"]) truthy(seen.has(state), `the drone was seen to ${state}`);
			equal(await count(game), 6, "all six built");
			equal((await drones(game)).plans, 0, "no marks left");
			equal(await game.call(`g.testDry(${room[0]}, ${room[1]}, ${room[2]})`), true, "the room is dry: the sea is shut out of it");
			close(await game.call(`g.testFloorUnder(${room[0]}, ${room[1]}, ${room[2]})`), DECK_Y + room[1] * RISE, 0.03, "and has a floor to stand on");
			equal(await held(game, "scrap"), scrap - 28, "nothing more paid for the building of it");
			await look(game, [mid[0] + 0.3, mid[1] + 0.2, mid[2] + 0.36], mid, "drones-room");
			// A part under the water is not pulled out by hand either: it is marked, and a drone takes it out.
			truthy(await game.call(`g.testDig(${room[0]}, ${room[1] + 1}, ${room[2]}, "f")`), "the roof marked to come away");
			matches(await game.text("[data-news]"), /MARKED TO COME AWAY/i, "said");
			equal(await count(game), 6, "it is still there");
			const wood = await held(game, "wood");
			await runUntil(game, (d) => d.queued === 0, { what: "the roof to be taken away" });
			equal(await count(game), 5, "taken out by a drone");
			more(await held(game, "wood"), wood, "and most of what it was made of given back");
			equal(await game.call(`g.testDry(${room[0]}, ${room[1]}, ${room[2]})`), false, "the room is open to the sea again");
		},
	},
	{
		name: "aim",
		about: "A swimmer with a part in hand looking down in shallow water aims at the cell on the seabed, not a cell half way down; from a deck, what is marked under the water can be looked at through it and its mark taken off",
		timeout: 120000,
		async run(ctx) {
			const game = await start(ctx, "Creative");
			await game.page.press("1");
			// Somewhere the seabed is within sight of a swimmer at the top.
			const spot = await game.call(
				`(() => { const d = g.debug().drift; for (let r = 2; r < 90; r += 1) for (let a = 0; a < 6.3; a += 0.4) { const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]; const f = g.testFloor(x + d.x, z + d.z); if (f < -1.2 && f > -5) return { x, z, f }; } return null; })()`,
			);
			if (!spot) return ctx.note("no shallows near this base: nothing to aim at from the top");
			// It is a long way from the quay: a Drone dock there puts it within the drones' reach.
			equal(await game.call(`g.testMark(${Math.floor(spot.x / B)}, ${await game.call(`g.testBed(${Math.floor(spot.x / B)}, ${Math.floor(spot.z / B)})`)}, ${Math.floor(spot.z / B)}, "floor")`), false, "out of reach of the quay's drones");
			matches(await game.text("[data-news]"), /OUT OF THE DRONES' REACH/i, "said");
			truthy(await game.call(`g.testBlock(${Math.floor(spot.x / B) + 3}, 0, ${Math.floor(spot.z / B)}, "dock")`), "a Drone dock built there");
			equal((await drones(game)).docks.length, 2, "two docks now");
			await game.call(`[g.testSwimAt(${spot.x}, -0.3, ${spot.z}), g.testTip(0, 1.25)]`);
			await sleep(200);
			const aim = (await game.call(`g.testBlocks()`)).aim;
			truthy(aim.put, "a cell, looking down from the top");
			equal(aim.put[1], await game.call(`g.testBed(${aim.put[0]}, ${aim.put[2]}, ${JSON.stringify(aim.on)})`), "the one on the seabed");
			const ghost = await game.call(`g.testGhost()`);
			equal([ghost.shown, ghost.red], [true, false], "and its mark shows");
			await game.page.screenshot("test-results/shots/drones-aim-swim.png");
			await game.call(`g.act("place")`);
			equal([(await drones(game)).queued, await count(game)], [1, 1], "a click marks it for the drones: only the dock is built");
			await game.call(`g.testRun(0.2)`);
			truthy((await game.call(`g.testBlocks()`)).aim.plan, "looked at again, it is the mark that is seen");
			await game.call(`g.act("dig")`);
			equal((await drones(game)).queued, 0, "and Shift-click takes it off");
			// Marked again and left: the quay's drone moves to the dock that reaches it, and builds it.
			await game.call(`g.act("place")`);
			const took = await runUntil(game, (d) => d.queued === 0, { most: 900, step: 3, what: "the drone to move docks and build" });
			equal(await count(game), 2, "built from the new dock");
			equal((await drones(game)).drones[0].dock !== "quay", true, "by the drone that moved there");
			ctx.note(`a drone moved to a dock ${Math.round(Math.hypot(spot.x - (await drones(game)).docks[0].x, spot.z - (await drones(game)).docks[0].z) * 12)} m off and built there in ${took} s`);
		},
	},
	{
		name: "swell-aim",
		about: "From the view below with a swell running, a pontoon near the top rides the swell up and down; looked at where it is drawn, moment by moment for eight seconds, it is the part aimed at every time, and Shift-click marks that one to come away",
		timeout: 180000,
		async run(ctx) {
			const game = await start(ctx, "Creative");
			await game.page.press("1");
			await game.click(`[data-view="below"]`);
			await game.call(`g.testRun(1.5)`);
			await sleep(300);
			const cam = await game.g(`d.camera`);
			equal(cam.below, true, "looking below");
			// A pontoon up near the top, a little way off along the line the view looks: high enough to ride most of the swell.
			const flat = Math.hypot(cam.dir[0], cam.dir[2]) || 1;
			const [hx, hz] = [cam.dir[0] / flat, cam.dir[2] / flat];
			const cell = [Math.floor((cam.x + hx * 1.6) / B), -9, Math.floor((cam.z + hz * 1.6) / B)];
			const mid = midOf(cell);
			more(mid[1], -2, "near enough the top to ride the swell");
			less(mid[1], -1.5, "and well under it: a drone's part");
			less(Math.hypot(mid[0] - cam.x, mid[1] - cam.y, mid[2] - cam.z), 7.8, "within sight of the view below");
			truthy(await game.call(`g.testBlock(${cell.join(", ")}, "float")`), "a pontoon set there");
			// A swell gets up; the view below is turned on the pontoon where it is drawn, again and again for eight seconds.
			await game.call(`[g.setWaves(3), g.testRun(6)]`);
			const [lifts, seen, eyes] = [[], [], []];
			for (let n = 0; n < 32; n++) {
				const [, look] = await game.call(`[g.testRun(0.25), g.testLookAtDrawn(${cell.join(", ")})]`);
				lifts.push(look.lift);
				eyes.push(look.eye[1]);
				seen.push(look.aim?.hit ? `${look.aim.hit.at.join(",")}${look.aim.plan ? " marked" : ""}` : `nothing: ${JSON.stringify(look.aim?.put)}`);
			}
			const range = Math.max(...lifts) - Math.min(...lifts);
			more(range, 0.5, "the swell lifts and drops the pontoon by two storeys and more");
			less(Math.max(...eyes) - Math.min(...eyes), 0.02, "while the view below stays where it is");
			const misses = seen.filter((one) => one !== cell.join(","));
			equal(misses.length, 0, `the pontoon every moment of the swell (${JSON.stringify(misses.slice(0, 3))})`);
			// Shift-click on it, so aimed: under the water it is marked to come away, for a drone to take out.
			await game.call(`[g.testLookAtDrawn(${cell.join(", ")}), g.act("dig")]`);
			const fleet = await drones(game);
			equal([fleet.queued, fleet.jobs[0]?.kind, fleet.jobs[0]?.at.join(",")], [1, "take", cell.join(",")], "Shift-click marks that pontoon to come away, in the swell");
			equal(await count(game), 1, "it is still there until a drone comes for it");
			// The picture: the view tipped up at it.
			const to = [mid[0] - cam.x, mid[1] - cam.y, mid[2] - cam.z];
			await game.call(`g.testTip(${Math.atan2(to[2], to[0])}, ${-Math.asin(to[1] / Math.hypot(...to))})`);
			await sleep(400);
			await game.page.screenshot("test-results/shots/drones-swell-aim.png");
			ctx.note(`a pontoon ${Math.round(-mid[1] * 12)} m down rose and fell ${Math.round(range * 1200) / 100} m in the swell, and was aimed at every moment for eight seconds`);
		},
	},
	{
		name: "fleet",
		about:
			"At a drone dock (the cradle under the middle of the home quay, or a Drone dock built) K builds another drone for scrap and credits, and no other key does; the quay's cradle houses four and a fifth wants a Drone dock; four drones build a floor on the seabed in under half the time one takes",
		timeout: 300000,
		async run(ctx) {
			const game = await start(ctx);
			const at = (await game.call(`g.testBlocks()`)).at;
			await game.call(`[g.testGive("wood", 120, true), g.testGive("scrap", 60, true), g.testCredits(400)]`);
			// Stood over the quay's cradle, with or without a part in hand.
			matches(await game.text("[data-prompt]"), /K \| BUILD A DRONE · 6 SCRAP · 30 CREDITS/i, "what another drone costs, at the quay's cradle");
			await game.page.press("1");
			matches(await game.text("[data-prompt]"), /K \| BUILD A DRONE · 6 SCRAP · 30 CREDITS/i, "and with a part in hand");
			// Away from it, no key builds one.
			await game.call(`[g.testStand(0.6, -0.1), g.testRun(0.2)]`);
			falsy(/BUILD A DRONE/i.test(await game.text("[data-prompt]")), "away from the dock, nothing offers a drone");
			await game.call(`[g.testStand(0, 0), g.testRun(0.2)]`);
			const floorOf = async (dz) => {
				for (let x = 0; x < 6; x++) for (let z = 0; z < 2; z++) truthy(await game.call(`g.testMark(${at[0] + 8 + x}, ${(await onBed(game, at, 8 + x, dz + z))[1]}, ${at[2] + dz + z}, "floor")`), "marked");
			};
			await floorOf(-9);
			const one = await runUntil(game, (d) => d.queued === 0, { what: "one drone's floor" });
			equal(await count(game), 12, "twelve boards laid by one drone");
			// Three more: one bought with K, two given.
			const [scrap, credits] = [await held(game, "scrap"), await game.g(`d.credits`)];
			await game.page.press("k");
			equal([await held(game, "scrap"), await game.g(`d.credits`)], [scrap - 6, credits - 30], "a drone paid for");
			matches(await game.text("[data-news]"), /DRONE 2 LAUNCHED/i, "and launched");
			await game.call(`[g.testDroneAdd(), g.testDroneAdd(), g.testRun(0.2)]`);
			let fleet = await drones(game);
			equal([fleet.drones.length, fleet.berths], [4, 4], "four drones, and the quay's cradle is full");
			matches(fleet.line, /^Drones 4 · 0 working · 0 parts queued$/, "the fleet's line");
			// A fifth has nowhere to live until a Drone dock is built.
			await game.call(`g.act("make")`);
			matches(await game.text("[data-news]"), /NO BERTH FREE: A DRONE DOCK HOUSES 4 MORE/i, "no berth, said");
			equal((await drones(game)).drones.length, 4, "and none bought");
			truthy(await game.call(`g.testBlock(${at[0] + 14}, 0, ${at[2] + 1}, "dock")`), "a Drone dock out at the water's edge");
			await game.call(`[g.act("make"), g.testRun(0.2)]`);
			fleet = await drones(game);
			equal([fleet.drones.length, fleet.berths], [5, 8], "the fifth lives at the new dock");
			equal(fleet.drones.filter((one) => one.dock !== "quay").length, 1, "housed there");
			const dock = [(at[0] + 14.5) * B, DECK_Y, (at[2] + 1.5) * B];
			await game.call(`[g.pickBlock(0), g.testNight(0.3), g.testRun(0.1)]`);
			await look(game, [dock[0] + 0.36, dock[1] + 0.2, dock[2] + 0.42], [dock[0], dock[1] - 0.05, dock[2]], "drone-dock");
			// The same floor again beside the first, with five: far quicker.
			await floorOf(-6);
			const many = await runUntil(game, (d) => d.queued === 0, { what: "five drones' floor" });
			equal(await count(game), 25, "twelve more boards");
			less(many, one * 0.5, `five drones (${many} s) take under half the time one does (${one} s)`);
			ctx.note(`twelve boards on the seabed: one drone ${one} s, five drones ${many} s of the game's clock`);
		},
	},
	{
		name: "squid",
		about:
			"A squid comes for a working drone: the player is told, the drone's work stops as it is taken, and it is wrecked; the wreck sinks to the seabed and lies there as salvage; the drone that is left brings it up for scrap; a second squid is sent off by a swimmer's blow beside it, and lets its drone go",
		timeout: 300000,
		async run(ctx) {
			const game = await start(ctx);
			const at = (await game.call(`g.testBlocks()`)).at;
			await game.call(`[g.testGive("wood", 200, true), g.testDroneAdd(), g.testRun(0.2)]`);
			for (let x = 0; x < 8; x++) for (let z = 0; z < 4; z++) await game.call(`g.testMark(${at[0] + 8 + x}, ${(await onBed(game, at, 8 + x, z - 10))[1]}, ${at[2] + z - 10}, "floor")`);
			await runUntil(game, (d) => d.drones.some((one) => one.state === "work"), { step: 1, what: "a drone to be at work" });
			const before = await drones(game);
			equal(before.drones.length, 2, "two drones");
			// One comes now, from a little way off.
			truthy(await game.call(`g.testSquid(3)`), "a squid");
			await game.call(`g.testRun(0.5)`);
			matches(await game.text("[data-news]"), /A SQUID IS CLOSING ON A DRONE/i, "the player is told it is coming");
			await runUntil(game, (d) => d.squid?.state === "grab", { step: 0.5, most: 60, what: "the squid to take hold" });
			const grab = await drones(game);
			const prey = grab.drones.find((one) => one.state === "held");
			truthy(prey, "it has a drone");
			await game.call(`g.testRun(1.5)`);
			await look(game, [grab.squid.x - 0.16, grab.squid.y + 0.2, grab.squid.z - 0.22], [(grab.squid.x + prey.x) / 2, grab.squid.y, (grab.squid.z + prey.z) / 2], "drones-squid");
			const scrap = await held(game, "scrap");
			await runUntil(game, (d) => d.wrecks.length === 1, { step: 0.5, most: 60, what: "the drone to be wrecked" });
			matches(await game.text("[data-news]"), /A SQUID WRECKED A DRONE: 1 LEFT/i, "what happened, said");
			let fleet = await drones(game);
			equal([fleet.drones.length, fleet.line.startsWith("Drones 1 ·")], [1, true], "one drone left");
			// The wreck goes to the bottom and lies there.
			await runUntil(game, (d) => d.wrecks[0]?.down === true, { step: 1, most: 120, what: "the wreck to reach the seabed" });
			fleet = await drones(game);
			const wreck = fleet.wrecks[0];
			const drift = await game.g(`({ x: d.drift.x, z: d.drift.z })`);
			close(wreck.y, await game.call(`g.testFloor(${wreck.x + drift.x}, ${wreck.z + drift.z})`), 0.08, "on the seabed");
			await look(game, [wreck.x + 0.17, wreck.y + 0.1, wreck.z + 0.14], [wreck.x, wreck.y, wreck.z], "drones-wreck");
			// The drone that is left brings it up, among its other work: its scrap goes to the store.
			await runUntil(game, (d) => d.wrecks.length === 0, { most: 900, step: 3, what: "the wreck to be brought up" });
			equal(await held(game, "scrap"), scrap + 3, "three scrap from the wreck");
			// Another drone, and another squid: this time somebody is there to drive it off.
			await game.call(`[g.testDroneAdd(), g.testRun(0.3)]`);
			for (let x = 0; x < 6; x++) await game.call(`g.testMark(${at[0] + 8 + x}, ${(await onBed(game, at, 8 + x, -5))[1]}, ${at[2] - 5}, "floor")`);
			await runUntil(game, (d) => d.drones.some((one) => one.state === "work"), { step: 1, what: "a drone to be at work again" });
			truthy(await game.call(`g.testSquid(2.5)`), "a second squid");
			await runUntil(game, (d) => d.squid?.state === "grab", { step: 0.5, most: 60, what: "the second squid to take hold" });
			const squid = (await drones(game)).squid;
			await game.call(`[g.testSwimAt(${squid.x + 0.6}, ${squid.y}, ${squid.z}), g.act("counter")]`);
			equal((await drones(game)).squid.state, "flee", "a blow beside it sends it off");
			await game.call(`g.testRun(8)`);
			fleet = await drones(game);
			equal([fleet.squid, fleet.drones.length, fleet.wrecks.length], [null, 2, 0], "gone, and both drones are whole");
			truthy(
				fleet.drones.every((one) => one.state !== "held"),
				"the drone it had is let go",
			);
		},
	},
	{
		name: "reload",
		about: "What is marked, what is held for it, the drones and the part of the queue that is done are all there after a reload in the middle of a build, and the drones finish it",
		timeout: 240000,
		async run(ctx) {
			const game = await start(ctx);
			const at = (await game.call(`g.testBlocks()`)).at;
			await game.call(`[g.testGive("wood", 60, true), g.testDroneAdd(), g.testRun(0.2)]`);
			for (let x = 0; x < 8; x++) truthy(await game.call(`g.testMark(${at[0] + 8 + x}, ${(await onBed(game, at, 8 + x, -8))[1]}, ${at[2] - 8}, "floor")`), "marked");
			equal(await held(game, "wood"), 36, "eight decks' driftwood held");
			await runUntil(game, async () => (await count(game)) >= 3, { step: 1, what: "the first three boards" });
			const [built, was] = [await count(game), await drones(game)];
			more(was.queued, 0, "in the middle of the queue");
			await game.call(`g.save()`);
			await game.reload();
			await game.resume();
			await game.call(`[g.testSquidOff(), g.testRun(0.5)]`);
			const now = await drones(game);
			equal(await count(game), built, "what was built is built");
			equal([now.queued, now.plans, now.drones.length], [8 - built, 8 - built, 2], "what was still marked is still marked, and both drones are there");
			equal(await held(game, "wood"), 36, "what was held for it is still held: nothing paid twice, nothing given back");
			await runUntil(game, (d) => d.queued === 0, { what: "the rest of the queue" });
			equal(await count(game), 8, "and they finish it");
		},
	},
	{
		name: "watch",
		about:
			"Watching them: at home they lie square in the bays of the quay's cradle, which is drawn; from the view below F goes along with a drone; from the deck at night their lamps show as a glow on the water; the drone and the squid are each one mesh however many there are",
		timeout: 300000,
		async run(ctx) {
			const game = await start(ctx, "Creative");
			const at = (await game.call(`g.testBlocks()`)).at;
			await game.call(`[g.testDroneAdd(), g.testDroneAdd(), g.testRun(0.3)]`);
			const first = (await drones(game)).drones[0];
			await look(game, [first.x + 0.14, first.y + 0.03, first.z + 0.12], [first.x, first.y - 0.01, first.z], "drone-docked");
			// The cradle under the quay they live in: drawn, with each of them parked square in a bay of it.
			await game.call(`g.testRun(2)`);
			const home = await drones(game);
			const cradle = { ...home.docks[0], ...home.docks[0].cradle };
			for (const one of home.drones) {
				equal(one.state, "docked", "at home in the cradle");
				close(Math.abs(one.x - cradle.x), 0.06, 0.01, "in a bay of it, across");
				close(Math.abs(one.z - cradle.z), 0.06, 0.01, "and along");
				less(Math.abs(Math.atan2(Math.sin(one.heading), Math.cos(one.heading))), 0.05, "lying square in it");
			}
			const drift = await game.g(`({ x: d.drift.x, z: d.drift.z })`);
			await game.call(`[g.testEye(${cradle.x + drift.x + 0.34}, ${cradle.y + 0.1}, ${cradle.z + drift.z + 0.3}, ${cradle.x + drift.x}, ${cradle.y - 0.05}, ${cradle.z + drift.z}), g.testRun(0.05)]`);
			await sleep(350);
			equal((await drones(game)).drawn.cradles, 1, "the quay's cradle drawn, seen from under the water");
			await game.page.screenshot("test-results/shots/drone-cradle.png");
			await game.call(`g.testEye()`);
			await look(game, [cradle.x - 0.62, cradle.y - 0.06, cradle.z + 0.5], [cradle.x, cradle.y + 0.08, cradle.z], "drone-cradle-far");
			for (let x = 0; x < 6; x++) for (let z = 0; z < 5; z++) truthy(await game.call(`g.testMark(${at[0] + 8 + x}, ${(await onBed(game, at, 8 + x, z - 11))[1]}, ${at[2] + z - 11}, "floor")`), "marked");
			const spot = midOf(await onBed(game, at, 11, -9));
			await runUntil(game, (d) => d.drones.filter((one) => one.state === "work").length >= 2, { step: 0.5, what: "two drones at work together" });
			let fleet = await drones(game);
			const working = fleet.drones.find((one) => one.state === "work");
			// From out beyond them, looking back toward the quay's anchor; then one of them close to.
			const quay = fleet.docks[0];
			const off = Math.hypot(spot[0] - quay.x, spot[2] - quay.z);
			const [ox, oz] = [(spot[0] - quay.x) / off, (spot[2] - quay.z) / off];
			await look(game, [working.x + ox * 0.5 - oz * 0.2, working.y + 0.22, working.z + oz * 0.5 + ox * 0.2], [working.x, working.y, working.z], "drones-working");
			await runUntil(game, (d) => d.drones.some((one) => one.state === "work"), { step: 0.25, what: "a drone at work" });
			const near = (await drones(game)).drones.find((one) => one.state === "work");
			await look(game, [near.x + ox * 0.13 - oz * 0.1, near.y + 0.05, near.z + oz * 0.13 + ox * 0.1], [near.x, near.y - 0.01, near.z], "drone-close");
			// Below, F goes along with one of them.
			await game.click(`[data-view="below"]`);
			await game.call(`g.testRun(1.5)`);
			matches(await game.text("[data-prompt]"), /F \| FOLLOW A DRONE/i, "offered from below");
			matches(await game.text("[data-prompt]"), /DRONES 3 · \d WORKING · \d+ PARTS QUEUED/i, "with the fleet's line");
			await sleep(300);
			fleet = await drones(game);
			equal([fleet.drawn.rovs, fleet.drawn.squids], [3, 0], "three drones drawn, under the water");
			await runUntil(game, (d) => d.drawn.motes > 0, { step: 0.5, most: 120, what: "sparks and bubbles off the work" });
			await game.call(`[g.act("fish"), g.testRun(2.5)]`);
			fleet = await drones(game);
			truthy(fleet.followed !== null, "following one");
			const followed = fleet.drones.find((one) => one.id === fleet.followed);
			const cam = await game.g(`d.camera`);
			less(Math.hypot(cam.x - followed.x, cam.z - followed.z), 1.2, "the view is beside it");
			less(Math.abs(cam.y - followed.y), 0.6, "at its depth");
			await sleep(300);
			await game.page.screenshot("test-results/shots/drones-follow.png");
			// From the deck at night: their lamps on the water.
			await game.click(`[data-view="eyes"]`);
			await game.call(`[g.testNight(0.8), g.testStand(0.25, 0), g.testRun(2)]`);
			await game.call(`g.testTip(0.5, 0.5)`);
			await sleep(300);
			more((await drones(game)).drawn.glows, 0, "a glow on the water over the drones, from above");
			await game.page.screenshot("test-results/shots/drones-from-deck.png");
			await look(game, [spot[0] + ox * 2.2, 1.1, spot[2] + oz * 2.2], [spot[0], 0, spot[2]], "drones-glow-night");
			await game.call(`g.testNight(0.3)`);
		},
	},
	{
		name: "watch-dome",
		about: "From a glass dome under a hex deck the drones are seen at work outside it (the dome hangs under a hex deck: it goes with the hex decks)",
		timeout: 200000,
		async run(ctx) {
			const game = await start(ctx, "Creative");
			await game.call(`[g.testDroneAdd(), g.testDroneAdd(), g.testRun(0.3)]`);
			// From a dome: marks beside it at its own depth, and the drones seen at them through the glass.
			const deck = await game.call(`g.testLower()`);
			const dome = await game.call(`g.testDome(${deck}, undefined, "lounge")`);
			more(dome, -1, "a dome");
			await game.call(`g.testRun(0.2)`);
			const [one] = await game.g(`d.domes`);
			const room = await game.g(`d.sea.find((s) => s.j === ${deck})`);
			const apart = Math.hypot(one.x - room.x, one.z - room.z);
			const [ux, uz] = [(one.x - room.x) / apart, (one.z - room.z) / apart];
			const out = [Math.floor((one.x + ux * 1.15) / B), -5, Math.floor((one.z + uz * 1.15) / B)];
			for (let a = -2; a <= 2; a++) for (let b = 0; b < 3; b++) await game.call(`g.testMark(${out[0] + Math.round(-uz * a + ux * b)}, ${out[1]}, ${out[2] + Math.round(ux * a + uz * b)}, "floor")`);
			equal(await game.call(`g.testInSea(${dome}, 1, ${-ux * 0.2}, ${-uz * 0.2})`), dome, "standing in the dome");
			await game.call(`g.testTip(${Math.atan2(uz, ux)}, 0.05)`);
			await runUntil(game, (d) => d.drones.filter((o) => o.state === "work").length >= 1, { step: 0.5, what: "a drone at work by the dome" });
			await sleep(400);
			await game.page.screenshot("test-results/shots/drones-from-dome.png");
			atLeast((await drones(game)).drawn.rovs, 1, "drawn, seen from in the dome");
		},
	},
];
