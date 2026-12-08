/**
 * What is built of the kit stands in structures of its own, each with a frame: where it was begun and how it was
 * turned. A deck set down on nothing begins one, turned the way the builder looks (and a fine turn more); the rest is
 * snapped to what it is set against, in that structure's grid; a wall with nothing to stand on is refused.
 */
import { close, equal, less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const B = 0.125;
const FREEBOARD = 0.36;
/** The bar's places (its number keys), as a new colonist has them. */
const BAR = { floor: 1, wall: 2, window: 3, door: 4, roof: 6 };
/** A point of a structure's own (in cells across it), in the town's frame. */
const toWorld = (f, x, z) => ({ x: f.x + (x * Math.cos(f.yaw) + z * Math.sin(f.yaw)) * B, z: f.z + (-x * Math.sin(f.yaw) + z * Math.cos(f.yaw)) * B });
/** A point of the town's frame in a structure's own terms, in cells across it. */
const toLocal = (f, x, z) => {
	const [dx, dz, c, s] = [x - f.x, z - f.z, Math.cos(f.yaw), Math.sin(f.yaw)];
	return { x: (dx * c - dz * s) / B, z: (dx * s + dz * c) / B };
};
const turned = (yaw) => Math.atan2(Math.sin(yaw), Math.cos(yaw));

/**
 * A new Creative colonist on a still sea, stood at the end of a gangway of decks laid out from the quay in the base's
 * grid, over open water: `ahead` is a point on the water a little out from the gangway's side, clear of everything.
 */
const outOnTheWater = async (ctx) => {
	const game = await ctx.open();
	await game.begin({ mode: "Creative", name: "Mara Voe" });
	await game.call(`[g.setWeather("Clear"), g.setWaves(0), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
	for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
	// Where testStand counts from (the starter raft's middle), read before anything can move the colonist off it.
	const quay = await game.call(`(g.testStand(0, 0), { x: g.debug().me.x, z: g.debug().me.z })`);
	const home = (await game.call(`g.testBlocks()`)).home;
	const at = [home[0], 0, home[1]];
	const laid = [];
	for (let n = 1; n <= 30; n++) for (const dz of [-1, 0, 1]) laid.push(`g.testBlock(${at[0] + n}, 0, ${at[2] + dz}, "floor")`);
	await game.call(`[${laid.join(", ")}]`);
	const end = (await game.call(`g.testCellAt([${at[0] + 29}, 0, ${at[2]}])`)).middle;
	await game.call(`[g.testStand(${end.x - quay.x}, ${end.z - quay.z}), g.testRun(0.3)]`);
	const stood = await game.call(`g.testHead(0, 0)`);
	equal([stood.wet, stood.y], [false, 0], "stood at the end of the gangway, on the base's decks");
	// Straight out along the base's +z from where the colonist stands (the long gangway trims the raft a little, and they with it).
	const me = await game.g(`({ x: d.me.x, z: d.me.z })`);
	const ahead = { x: me.x, y: FREEBOARD, z: end.z + 1.5 * B + 0.45 };
	const decks = (await game.call(`g.testAfloat()`)).decks;
	const nearest = Math.min(...decks.map((d) => Math.hypot(d.x - ahead.x, d.z - ahead.z)));
	more(nearest, 1.2, "the water off the gangway's side is clear of the town's decks");
	return { game, quay, at, end, ahead };
};
/** The structures with anything in them. */
const structures = async (game) => (await game.call(`g.testStructures()`)).filter((st) => st.count + st.plans > 0);
/** Where the hand points with a part of the bar in hand, the view turned on a point of the town's frame. */
const lookAt = async (game, place, point) => {
	await game.call(`[g.pickBlock(${place}), g.testRun(0.05)]`);
	const held = (await game.call(`g.testBlocks()`)).building;
	if (!held) await game.call(`[g.pickBlock(${place}), g.testRun(0.05)]`);
	return game.call(`g.testLookAt(${point.x}, ${point.y}, ${point.z})`);
};
/** Begins a structure: a deck in hand, a fine turn of `fine` steps, set down on the water at `point`. */
const begin = async (game, point, fine) => {
	await game.call(`g.testFine(${fine})`);
	const aim = await lookAt(game, BAR.floor, point);
	const before = (await structures(game)).length;
	await game.call(`[g.act("place"), g.testRun(0.1)]`);
	const all = await structures(game);
	equal(all.length, before + 1, "a structure of its own is begun");
	const made = all.find((st) => Math.abs(st.frame.x - aim.on.frame.x) < 1e-3 && Math.abs(st.frame.z - aim.on.frame.z) < 1e-3);
	truthy(made, "where the aim began it");
	return { aim, st: made };
};

export default [
	{
		name: "angled",
		about:
			"A deck set down on open water with nothing near begins a structure of its own, turned the way the builder looks and 30° more for two fine turns; decks, walls, a window, a door and a roof go on it by the aim alone, each snapped square to it and not to the base's grid; the colonist walks in through its door, is inside a dry room, and is stopped by its far wall",
		timeout: 180000,
		async run(ctx) {
			const { game, quay, ahead } = await outOnTheWater(ctx);
			// Two fine turns (Shift with the Turn key) on a deck looked at along the base's +z: a structure at 30°.
			const { aim, st } = await begin(game, ahead, 2);
			equal([aim.on.s, aim.put, aim.why ?? ""], [-1, [0, 0, 0], ""], "nothing to fix to: a deck begins a structure there");
			ctx.note(`begun at ${((st.frame.yaw * 180) / Math.PI).toFixed(1)}° to the base's grid`);
			close(turned(st.frame.yaw), Math.PI / 6, 0.03, "turned 30° from the base's grid");
			const s = st.id;
			const f = st.frame;
			// The rest by the aim: each place the aim comes to, snapped to what is there, in this structure's cells.
			const set = async (id, cell, slot, local) => {
				const w = toWorld(f, local[0], local[1]);
				// Just over a deck's boards there (a ray along the deck that low meets them where it is aimed, not short of it).
				const aimed = await lookAt(game, BAR[id], { x: w.x, y: FREEBOARD + 0.008, z: w.z });
				const came = aimed.p ? toLocal(f, aimed.p.x, aimed.p.z) : null;
				equal([aimed.on?.s, aimed.put, aimed.why ?? ""], [s, cell, ""], `a ${id} looked at, snapped into the structure at ${cell} (the aim came to ${came && [came.x.toFixed(2), came.z.toFixed(2)]})`);
				await game.call(`[g.act("place"), g.testRun(0.05)]`);
				const now = (await game.call(`g.testStructures()`)).find((one) => one.id === s);
				truthy(
					now.parts.some((p) => p.id === id && p.slot === slot && p.at.join() === cell.join()),
					`the ${id} is built at ${cell}, ${slot} (turned ${aimed.turn})`,
				);
			};
			for (const [cell, local] of [
				[
					[0, 0, 1],
					[0.5, 1.4],
				],
				[
					[-1, 0, 1],
					[-0.6, 1.5],
				],
				[
					[0, 0, 2],
					[0.5, 2.4],
				],
				[
					[-1, 0, 2],
					[-0.6, 2.5],
				],
			])
				await set("floor", cell, "f", local);
			// The walls from in the middle of the new floor, looking down at each edge (from the gangway a look along the
			// deck that low comes down on its boards well short of where it is aimed).
			const middle = toWorld(f, 0, 2);
			await game.call(`[g.testStand(${middle.x - quay.x}, ${middle.z - quay.z}), g.testRun(0.3)]`);
			equal((await game.call(`g.testHead(0, 0)`)).y, 0, "stood on the new floor");
			await set("wall", [0, 0, 2], "e0", [0.5, 2.93]);
			await set("wall", [-1, 0, 2], "e0", [-0.5, 2.93]);
			await set("wall", [0, 0, 2], "e1", [0.93, 2.5]);
			await set("wall", [0, 0, 1], "e1", [0.93, 1.5]);
			await set("window", [-1, 0, 2], "e3", [-0.93, 2.5]);
			await set("wall", [-1, 0, 1], "e3", [-0.93, 1.5]);
			await set("wall", [-1, 0, 1], "e2", [-0.5, 1.07]);
			await set("door", [0, 0, 1], "e2", [0.5, 1.07]);
			// The roof, two slopes over the walls, in the structure's own cells.
			for (const [x, z, turn] of [
				[0, 1, 2],
				[-1, 1, 2],
				[0, 2, 0],
				[-1, 2, 0],
			])
				truthy(await game.call(`g.testMark(${x}, 1, ${z}, "roof", ${turn}, 0, ${s})`), `a roof over ${x}, ${z}`);
			const built = (await game.call(`g.testStructures()`)).find((one) => one.id === s);
			equal(built.count, 17, "seventeen parts: five decks, six walls, a window, a door, four slopes of roof");
			equal(built.frame, f, "and the structure has not moved or turned for them");
			equal(await game.call(`g.testDry(0, 0, 1, ${s})`), true, "a room: shut in by its walls, its door and its roof");
			// Pictures: the room standing at 30° by the base's square gangway.
			const drift = await game.g(`d.drift`);
			const mid = toWorld(f, 0, 2);
			for (const [file, from, to] of [
				["structures-angled", [mid.x + 0.55, 0.95, mid.z - 0.95], [mid.x, 0.45, mid.z]],
				["structures-angled-above", [mid.x + 0.05, 2.1, mid.z - 0.75], [mid.x, 0.36, mid.z - 0.2]],
				["structures-angled-door", [toWorld(f, 0.5, -1.8).x, 0.62, toWorld(f, 0.5, -1.8).z], [toWorld(f, 0.5, 1).x, 0.48, toWorld(f, 0.5, 1).z]],
			]) {
				await game.call(`[g.testEye(${from[0] + drift.x}, ${from[1]}, ${from[2] + drift.z}, ${to[0] + drift.x}, ${to[1]}, ${to[2] + drift.z}), g.testRun(0.05)]`);
				await sleep(400);
				await game.page.screenshot(`test-results/shots/${file}.png`);
			}
			await game.call(`g.testEye()`);
			// On the deck in front of the door, and in through it.
			const porch = (await game.call(`g.testCellAt([0, 0, 0], ${s})`)).middle;
			await game.call(`[g.testStand(${porch.x - quay.x}, ${porch.z - quay.z}), g.testRun(0.3)]`);
			const inward = Math.atan2(Math.cos(f.yaw), Math.sin(f.yaw));
			// Turned to face the door, and given a moment for the view to come round before a step is taken.
			await game.call(`[g.testTip(${inward}, 0.1), g.testRun(0.8)]`);
			const stood = await game.call(`g.testHead(${inward}, 0)`);
			equal([stood.wet, stood.y], [false, 0], "stood on the structure's own deck, in front of its door");
			// A short step at a time, until through the door (or long past when it should have been).
			let inside = stood;
			for (let n = 0; n < 10 && toLocal(f, inside.x, inside.z).z < 1.4; n++) inside = await game.call(`g.testHead(${inward}, 0.15)`);
			const there = toLocal(f, inside.x, inside.z);
			equal([inside.wet, inside.y], [false, 0], "dry, on the room's floor");
			more(there.z, 1.05, "through the door");
			const room = (await game.call(`g.testWorksAt(${inside.x}, ${FREEBOARD + 0.1}, ${inside.z})`)).room;
			equal(room?.s, s, "inside the structure's room");
			// On into the far wall: stopped by it, inside still.
			const stopped = await game.call(`g.testHead(${inward}, 2.5)`);
			const far = toLocal(f, stopped.x, stopped.z);
			less(far.z, 3, "stopped by the far wall");
			more(far.z, 2.3, "having walked right across the room");
			equal(stopped.wet, false, "and still dry");
		},
	},
	{
		name: "edge-to-edge",
		about: "A second deck looked at beside the first is snapped edge to edge with it, in its structure and square to it; one looked at well away begins a structure of its own; a structure begun so that it would lie inside another's deck is refused",
		timeout: 120000,
		async run(ctx) {
			const { game, ahead } = await outOnTheWater(ctx);
			const { st } = await begin(game, ahead, 2);
			const f = st.frame;
			// Beside it, a little past its +x edge: the next deck out along it.
			const side = toWorld(f, 1.35, 0.5);
			const next = await lookAt(game, BAR.floor, { x: side.x, y: FREEBOARD, z: side.z });
			equal([next.on?.s, next.put], [st.id, [1, 0, 0]], "a deck by its edge snaps to it, in its own cells");
			await game.call(`[g.act("place"), g.testRun(0.05)]`);
			let all = await structures(game);
			equal(all.find((one) => one.id === st.id).count, 2, "two decks in the one structure");
			equal(all.find((one) => one.id === st.id).frame, f, "which has not moved");
			// Well out beyond it, nothing near: a structure of its own.
			const far = { x: ahead.x - 0.4, y: FREEBOARD, z: ahead.z + 0.7 };
			const away = await lookAt(game, BAR.floor, far);
			equal([away.on?.s, away.put], [-1, [0, 0, 0]], "a deck well away begins another");
			await game.call(`[g.act("place"), g.testRun(0.05)]`);
			all = await structures(game);
			equal(all.length, 3, "the base's, and two more");
			const other = all.find((one) => one.id !== 0 && one.id !== st.id);
			more(Math.hypot(other.frame.x - f.x, other.frame.z - f.z), 0.3, "a long way off the first");
			// A structure that would be begun half inside the first one's deck: refused, whatever way it is turned.
			const inside = toWorld(f, 0.8, 0.5);
			const clash = { s: -1, frame: { x: inside.x, z: inside.z, yaw: f.yaw + 0.4 } };
			equal(await game.call(`g.builder.refused([0, 0, 0], { id: "floor", style: 0, turn: 0 }, false, ${JSON.stringify(clash)})`), "overlap", "no deck inside another structure's");
			equal(await game.call(`g.builder.why("overlap")`), "Another build is in the way", "and it says why");
		},
	},
	{
		name: "loose",
		about: "A wall (or a roof) looked at on empty water, with nothing to stand on, is shown red and refused, and says why; the same wall looked at by the gangway's edge stands on it",
		timeout: 120000,
		async run(ctx) {
			const { game, ahead, end } = await outOnTheWater(ctx);
			const atStart = (await game.call(`g.testBlocks()`)).count;
			const count = async () => (await game.call(`g.testBlocks()`)).count - atStart;
			const before = await count();
			for (const [id, place] of [
				["wall", BAR.wall],
				["roof", BAR.roof],
			]) {
				const aim = await lookAt(game, place, ahead);
				equal([aim.on?.s, aim.why], [-1, "loose"], `a ${id} on the empty water: nothing to fix it to`);
				await game.call(`g.testRun(0.2)`);
				const ghost = await game.call(`g.testGhost()`);
				equal([ghost.shown, ghost.red, ghost.why], [true, true, "loose"], `the ${id}'s mark is red`);
				await game.call(`[g.act("place"), g.testRun(0.1)]`);
				equal(await count(), before, `and no ${id} is built`);
			}
			await game.waitDom(`document.querySelector(".why .sr")?.textContent?.length > 0`, { what: "the reason said" });
			equal(await game.words(".why .sr"), "Nothing to fix it to: start on a deck or a pontoon", "in words, for a screen reader");
			// By the gangway's own edge a wall has a deck to stand on.
			const edge = { x: end.x, y: FREEBOARD, z: end.z + 1.5 * B - 0.01 };
			const aim = await lookAt(game, BAR.wall, edge);
			equal([aim.on?.s, aim.why ?? ""], [0, ""], "a wall by the gangway's edge goes on the base's decks");
			await game.call(`[g.act("place"), g.testRun(0.1)]`);
			equal(await count(), before + 1, "and is built");
		},
	},
	{
		name: "old-save",
		about: "A save from before there were structures (the kit as one list of parts) loads unchanged: one structure, the base's, unturned at its origin, every part where it was; and is saved again in the new shape with the same parts",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
			for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
			const at = (await game.call(`g.testBlocks()`)).at;
			// The starter raft's parts are in the base's grid already: counted from them.
			const atStart = (await game.call(`g.testBlocks()`)).count;
			const parts = [
				[1, 0, 0, "floor", 0],
				[2, 0, 0, "floor", 0],
				[1, 0, 0, "wall", 0],
				[2, 0, 0, "door", 0],
				[1, 1, 0, "roof", 2],
				[5, -3, 4, "float", 0],
			];
			await game.call(`[${parts.map(([x, y, z, id, turn]) => `g.testBlock(${at[0] + x}, ${y}, ${at[2] + z}, "${id}", ${turn})`).join(", ")}]`);
			const before = await game.call(`g.testStructures()`);
			equal(before[0].count - atStart, parts.length, "built in the base's grid, beside the starter raft");
			await game.reload();
			// With no game running, the save is put back as it was written before there were structures.
			const key = await game.dom(`Object.keys(localStorage).find((k) => k.startsWith("free-at-sea:save:12"))`);
			const shape = await game.dom(`(() => {
				const world = JSON.parse(localStorage.getItem(${JSON.stringify(key)}));
				const save = world.bases[world.active ?? 0].save;
				const was = save.kit;
				save.kit = was.s.find((row) => row[0] === 0)[4];
				localStorage.setItem(${JSON.stringify(key)}, JSON.stringify(world));
				return { was: was.v, rows: was.s.length, now: Array.isArray(save.kit), parts: save.kit.length };
			})()`);
			equal(shape, { was: 2, rows: 1, now: true, parts: atStart + parts.length }, "the save made old: the kit one plain list");
			await game.reload();
			await game.resume();
			const after = await game.call(`g.testStructures()`);
			equal(
				after.map((st) => [st.id, st.frame]),
				[[0, { x: 0, z: 0, yaw: 0 }]],
				"one structure: the base's, at its origin, unturned",
			);
			equal(after[0].parts, before[0].parts, "every part where it was, turned as it was");
			// Saved again, in the new shape, the same parts.
			await game.reload();
			const again = await game.dom(`(() => { const world = JSON.parse(localStorage.getItem(${JSON.stringify(key)})); return world.bases[world.active ?? 0].save.kit; })()`);
			equal([again.v, again.s.length, again.s[0].slice(0, 4), again.s[0][4].length], [2, 1, [0, 0, 0, 0], atStart + parts.length], "written back as structures, the base's alone");
		},
	},
];
