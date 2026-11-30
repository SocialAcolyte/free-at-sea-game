// The shots. Each stages a moment of the real game with the handles the game exposes for its own tests, then
// records it. Most hide the interface and look through a free camera or the player's own eyes with the hand in
// frame; the few that keep a piece of the interface (the counter's ring, the tech tree, the map, the closing
// screen) say so. `SITTINGS` at the foot lists which are taken one after another on the same running game.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ease, sleep } from "./lib.mjs";
import { answer, clear, colonist, fresh, lerp, mix, work } from "./stage.mjs";

const unit = (from, to) => {
	const d = Math.hypot(to.x - from.x, to.z - from.z) || 1;
	return { x: (to.x - from.x) / d, z: (to.z - from.z) / d, d };
};
/** When things happened in a take, in seconds of its footage: the cut (edit.mjs) is hung on these, so it holds when a take is made again. */
const mark = (dir, marks) => writeFileSync(join(dir, "marks.json"), JSON.stringify(marks));
const focus = async (page) => JSON.parse(await page.eval(`JSON.stringify(window.__game().focus())`));
/** Keeps a survivor fed, whole and breathing through a long staging. */
const well = (page) => page.g(`g.testBody({ hunger: 100, lives: 3, breath: 20 })`);
/** The player's own tug taken to a point by the wheel: `each(boat, n)` runs every turn of the wheel (and must run the game on). */
const steerTo = async (page, tx, tz, near, each, most = 600) => {
	for (let k = 0; k < most; k++) {
		const b = await page.g(`d.boat`);
		if (!b) break;
		let err = Math.atan2(tz - b.z, tx - b.x) - b.heading;
		while (err > Math.PI) err -= 2 * Math.PI;
		while (err < -Math.PI) err += 2 * Math.PI;
		if (Math.hypot(tx - b.x, tz - b.z) < near) break;
		await page.g(`g.testDrive(${Math.max(-1, Math.min(1, err * 2)).toFixed(2)}, ${Math.abs(err) > 1.2 ? 0.3 : 1})`);
		if ((await each(b, k)) === false) break;
	}
	await page.g(`g.testDrive(0, 0)`);
};

/**
 * The shells along the landing beach are picked up first, by day: left lying, the game hangs its "take this" mark
 * (a turning yellow diamond) over one as the runner goes by it, and in a shot from outside that is a stray marker.
 */
const beachcomb = async (page, back) => {
	await page.g(`(g.testNight(0.3), g.testLevel(30))`);
	let taken = 0;
	for (let n = 0; n < 10; n++) {
		const find = await page.g(`g.testFind("shell", "land")`);
		if (!find || Math.hypot(find.x - back.x, find.z - back.z) > 16) break;
		await page.run(0.2);
		// Looked at, from a step away and a little above, until it is under the hand; then taken (F).
		for (const down of [60, 60, 60, 60]) {
			await page.g(`(g.camera.face(Math.atan2(${find.z} - d.me.z, ${find.x} - d.me.x)), g.camera.turnBy(0, ${down}))`);
			await page.run(0.25);
			if (await page.g(`d.swimmer.reach?.item === "shell"`)) break;
		}
		const before = await page.g(`d.body.bag.shell ?? 0`);
		await page.g(`g.act("fish")`);
		await page.run(0.5);
		if ((await page.g(`d.body.bag.shell ?? 0`)) > before) taken++;
		else break;
	}
	console.log(`  beach: ${taken} shells taken up`);
	await page.g(`g.testAshore(${back.x}, ${back.z})`);
	await page.run(0.5);
};

/** Ashore at dusk with the Gaunts out at the trees: who stands where, and how high the ground is under each. */
const duskAshore = async (page) => {
	await page.g(`g.testAshore()`);
	await page.run(1);
	await clear(page);
	const me = await page.g(`d.me`);
	await page.g(`g.testNight(0.655)`);
	await page.run(3);
	await clear(page);
	const first = await page.g(`d.shore.out`);
	// The height of the land under each, read by standing there for an instant by day, when nothing is out to be
	// disturbed by it. Then dusk again, and they come back to the same trees.
	await page.g(`g.testNight(0.3)`);
	await page.run(1);
	const high = [];
	for (const o of first) high.push((await page.g(`g.testAshore(${o.x}, ${o.z})`)) || 0);
	await page.g(`g.testAshore(${me.x}, ${me.z})`);
	await page.g(`g.testNight(0.655)`);
	await page.run(3.5);
	const out = await page.g(`d.shore.out`);
	if (out.length < 3) throw new Error("the Gaunts did not come out");
	return { me, out: out.map((o, n) => ({ ...o, y: high[n] ?? 0 })) };
};

export const SHOTS = {
	// ------------------------------------------------------------------------------------------ the island
	/** The hook: one of them at the tree line at dusk, looking at you, as the light goes. */
	async eyes(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		const { me, out } = (this.shore = await duskAshore(page));
		const g = out[0];
		const u = unit(g, me);
		const at = (k, up, head) => ({ x: g.x + u.x * k - u.z * 0.12, y: g.y + up, z: g.z + u.z * k + u.x * 0.12, tx: g.x, ty: g.y + head, tz: g.z, fov: 30 });
		const [from, to] = [at(1.25, 0.16, 0.27), at(0.52, 0.22, 0.2)];
		await page.g(`g.testNight(0.7)`);
		await page.cam(from);
		await page.run(1.5);
		await page.record(dir, 6, async (t) => {
			await page.g(`g.testNight(${lerp(0.7, 0.7195, ease(t / 5))})`);
			await page.cam(mix(from, to, ease(t / 6.5)));
		});
		return page;
	},
	/** Over the shoulder of one of them: what it is looking at is you, on the sand. */
	async watcher(opts, dir, page) {
		const { me, out } = this.shore;
		const g = out[0];
		const u = unit(g, me);
		await page.g(`(g.setAbove(true), g.testNight(0.69))`);
		const at = (back, side) => ({ x: g.x - u.x * back - u.z * side, y: g.y + 0.4, z: g.z - u.z * back + u.x * side, tx: g.x + u.x * 5, ty: g.y - 0.55, tz: g.z + u.z * 5, fov: 38 });
		await page.cam(at(0.95, 0.3));
		await page.run(1);
		await page.record(dir, 4.5, async (t) => {
			await page.g(`g.testNight(${lerp(0.69, 0.715, t / 4.5)})`);
			await page.cam(at(lerp(0.95, 0.6, ease(t / 5)), lerp(0.3, 0.16, ease(t / 5))));
		});
		return page;
	},
	/**
	 * Night, through your own eyes: the torch holds them off at three metres (which at this game's scale is a long
	 * way: a figure is a hand high), burns down and goes out; they come; you run for the sea.
	 */
	async hunt(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`g.testTech("torch")`);
		// Ashore, and dusk: they come out to the trees. (No detour by day here to read the ground: they do not come
		// down the beach after one.)
		await page.g(`g.testAshore()`);
		await page.run(1);
		await clear(page);
		const me = await page.g(`d.me`);
		await beachcomb(page, me);
		await page.g(`g.testNight(0.655)`);
		await page.run(3);
		await clear(page);
		const out = await page.g(`d.shore.out`);
		if (out.length < 3) throw new Error("the Gaunts did not come out");
		const near = [...out].sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)).slice(0, 3);
		const c = { x: near.reduce((s, o) => s + o.x, 0) / near.length, z: near.reduce((s, o) => s + o.z, 0) / near.length };
		const u = unit(c, me);
		// Down the beach from them, a few strides from the water.
		const stand = { x: c.x + u.x * 13, z: c.z + u.z * 13 };
		await page.g(`g.testAshore(${stand.x}, ${stand.z})`);
		const facing = () =>
			page
				.eval(
					`(() => { const g = window.__game(); const d = g.debug(); const o = d.shore.out.filter(l => l.state !== "fleeing").sort((a, b) => Math.hypot(a.x - d.me.x, a.z - d.me.z) - Math.hypot(b.x - d.me.x, b.z - d.me.z)); const n = o.slice(0, 1); if (n.length) g.camera.face(Math.atan2(n.reduce((s, l) => s + l.z, 0) / n.length - d.me.z, n.reduce((s, l) => s + l.x, 0) / n.length - d.me.x)); return JSON.stringify([d.shore.near, d.living.burning?.seconds ?? null, d.swimmer.wet, d.body.fading]); })()`,
				)
				.then(JSON.parse);
		await page.g(`(g.testNight(0.735), g.holdTool("torch"), g.act("light"))`);
		// They come down to the edge of the light and stand there while it burns.
		for (let n = 0; n < 60; n++) {
			// Held at the same hour of the night all the while: a night is barely longer than a torch. Run frame by
			// frame, not with `testRun`: the frame after a jump in time is a long one, and they back out of a light
			// by how long the frame was, which throws them back to the trees.
			await page.g(`g.testNight(0.78)`);
			await page.run(1);
			const [far, left] = await facing();
			if (left === null) throw new Error("the torch is not lit");
			if (far !== null && far < 3.4 && left < 5.2) break;
		}
		await page.g(`g.testNight(0.78)`);
		await page.run(1.2, facing);
		let [went, ran, wet] = [-1, -1, -1];
		const n = await page.record(dir, 16, async (t) => {
			await page.g(`g.testNight(0.78)`);
			if (ran < 0) {
				const [far, left] = await facing();
				if (left === null && went < 0) went = t;
				// It is out, and they are coming. At the edge of the light they were twenty body-lengths off: the sea
				// can wait until the nearest is almost on you.
				if (went >= 0 && ((far !== null && far < 1.35) || t - went > 5)) {
					ran = t;
					// Down the beach, and away from whichever of them is nearest.
					const [me2, all] = await page.g(`[d.me, d.shore.out]`);
					const first = all.sort((a, b) => Math.hypot(a.x - me2.x, a.z - me2.z) - Math.hypot(b.x - me2.x, b.z - me2.z))[0];
					const away = first ? unit(first, me2) : u;
					await page.g(`g.camera.face(${Math.atan2(u.z + 0.8 * away.z, u.x + 0.8 * away.x)})`);
					await page.key("w", true);
					await page.key("Shift", true);
				}
			} else if (wet < 0) {
				const [inWater, caught] = await page.g(`[d.swimmer.wet, d.body.fading || d.body.lives < 3]`);
				if (caught) throw new Error("they reached the runner: start for the sea sooner");
				if (inWater) wet = t;
			}
			if (wet >= 0 && t - wet > 1.6) return false;
		});
		await page.key("w", false);
		await page.key("Shift", false);
		mark(dir, { out: went, ran, wet });
		console.log(`  hunt: torch out at ${went.toFixed(2)}, ran at ${ran.toFixed(2)}, wet at ${wet.toFixed(2)}, ${n} frames`);
		this.beach = { c, u, stand };
		return page;
	},
	/**
	 * The same night from outside: the torch is out, they are almost on the runner, and the camera is down the beach
	 * ahead of them as they come for the sea and go in.
	 */
	async flight(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`g.testTech("torch")`);
		await page.g(`g.testAshore()`);
		await page.run(1);
		await clear(page);
		const me = await page.g(`d.me`);
		await beachcomb(page, me);
		await page.g(`g.testNight(0.655)`);
		await page.run(3);
		await clear(page);
		const out = await page.g(`d.shore.out`);
		if (out.length < 3) throw new Error("the Gaunts did not come out");
		const near = [...out].sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)).slice(0, 3);
		const c = { x: near.reduce((s, o) => s + o.x, 0) / near.length, z: near.reduce((s, o) => s + o.z, 0) / near.length };
		const u = unit(c, me);
		await page.g(`g.testAshore(${c.x + u.x * 13}, ${c.z + u.z * 13})`);
		await page.g(`(g.testNight(0.735), g.holdTool("torch"), g.act("light"))`);
		const state = () => page.g(`[d.shore.near, d.living.burning?.seconds ?? null, d.me, d.shore.out, d.swimmer.wet, d.body.fading || d.body.lives < 3, d.swimmer.eye]`);
		// The torch burns out with them standing round it, and they come in: none of this is filmed.
		let [far, left, at, all] = await state();
		for (let n = 0; n < 400 && !(left === null && far !== null && far < 1.45); n++) {
			await page.g(`g.testNight(0.78)`);
			await page.run(0.2);
			[far, left, at, all] = await state();
		}
		if (left !== null) throw new Error("the torch did not burn out");
		const first = all.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0];
		const away = unit(first, at);
		const heading = Math.atan2(u.z + 0.8 * away.z, u.x + 0.8 * away.x);
		const [hx, hz] = [Math.cos(heading), Math.sin(heading)];
		await page.g(`g.camera.face(${heading})`);
		// Ahead of them and a little to one side, low over the wet sand, looking back up the beach.
		const eye = { x: at.x + hx * 2.3 + hz * 0.55, z: at.z + hz * 2.3 - hx * 0.55 };
		const aim = { x: at.x, y: 0.4, z: at.z };
		// Seen from outside, the whole figure is drawn; the legs still go where the eyes were turned.
		await page.g(`g.setAbove(true)`);
		await page.cam({ x: eye.x, y: 0.5, z: eye.z, tx: aim.x, ty: aim.y, tz: aim.z, fov: 32 });
		let wet = -1;
		const n = await page.record(dir, 7, async (t, f) => {
			await page.g(`g.testNight(0.78)`);
			if (f === 12) {
				await page.key("w", true);
				await page.key("Shift", true);
			}
			const [, , , , inWater, caught, where] = await state();
			if (caught) throw new Error("they reached the runner: start for the sea sooner");
			if (wet < 0 && inWater) wet = t;
			// It follows the runner to the water and stays on the sand they left.
			if (wet < 0 || t - wet < 0.25) for (const k of ["x", "y", "z"]) aim[k] = lerp(aim[k], where[k] - (k === "y" ? 0.03 : 0), 0.25);
			await page.cam({ x: eye.x, y: 0.5, z: eye.z, tx: aim.x, ty: aim.y, tz: aim.z, fov: 32 });
			if (wet >= 0 && t - wet > 1.4) return false;
		});
		await page.key("w", false);
		await page.key("Shift", false);
		mark(dir, { run: 12 / 30, wet, end: n / 30 });
		console.log(`  flight: wet at ${wet.toFixed(2)}, ${n} frames`);
		return page;
	},
	/** From the water, looking back: they have come down to the tide line, and stop there. */
	async tide(opts, dir, page) {
		await page.g(`g.testNight(0.76)`);
		// A little further out, and they come along the sand as far as it goes.
		await page.key("w", true);
		await page.run(1.2);
		await page.key("w", false);
		for (let n = 0; n < 14; n++) {
			await well(page);
			await page.g(`g.testNight(0.76)`);
			await page.run(1);
		}
		const [me, out] = await page.g(`[d.me, d.shore.out]`);
		if (!out.length) throw new Error("nobody at the tide line");
		// All of them in the picture: the middle of where they stand.
		const aim = { x: out.reduce((s, o) => s + o.x, 0) / out.length, z: out.reduce((s, o) => s + o.z, 0) / out.length };
		const u = unit(aim, me);
		console.log(`  tide: ${out.length} out, nearest ${u.d.toFixed(1)} m, ${JSON.stringify(out.map((o) => o.state))}`);
		await page.g(`g.setAbove(true)`);
		// From behind the swimmer's head, high enough to see over the lip of the sand, drawing back out to sea.
		const at = (k, up) => ({ x: me.x + u.x * k + u.z * 0.2, y: up, z: me.z + u.z * k - u.x * 0.2, tx: aim.x, ty: 0.3, tz: aim.z, fov: 24 });
		const [from, to] = [at(0.8, 0.5), at(1.6, 0.85)];
		await page.cam(from);
		await page.run(0.8);
		await page.record(dir, 6, async (t) => {
			await well(page);
			await page.g(`g.testNight(0.76)`);
			await page.cam(mix(from, to, ease(t / 6.5)));
		});
		return page;
	},

	// ------------------------------------------------------------------------------------------ alone
	/** The sea at first light, one quay and one pod on it. */
	async dawn(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		const me = await page.g(`d.me`);
		await page.g(`(g.setAbove(true), g.testNight(0.985))`);
		const from = { x: me.x + 15, y: 0.9, z: me.z + 10.5, tx: me.x + 0.5, ty: 1.0, tz: me.z, fov: 32 };
		const to = { x: me.x + 8.2, y: 1.15, z: me.z + 5.4, tx: me.x + 0.5, ty: 0.8, tz: me.z, fov: 32 };
		await page.cam(from);
		await page.run(3);
		await page.record(dir, 6, (t) => page.cam(mix(from, to, ease(t / 7))));
		return page;
	},
	/** Your own eyes on the first morning: across the quay to the rail, over it, and down. */
	async rail(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`g.testNight(0.03)`);
		await page.run(1.5);
		let over = -1;
		await page.record(dir, 7.5, async (t, f) => {
			if (f === 6) await page.key("w", true);
			if (over < 0 && f > 20 && f % 3 === 0 && (await page.g(`!!d.swimmer.rail`))) {
				over = f;
				await page.key("j", true);
			}
			if (over >= 0 && f === over + 3) {
				await page.key("j", false);
				await page.key("w", false);
			}
			if (over >= 0 && f === over + 14) await page.key("c", true);
			if (over >= 0 && f > over + 14) await page.g(`(g.camera.turnBy(0, 2.2), g.testBody({ breath: 20 }))`);
		});
		await page.key("c", false);
		mark(dir, { over: over / 30 });
		console.log(`  rail: over at ${(over / 30).toFixed(2)}`);
		return page;
	},
	/** The same vault from the water, at half speed: over the rail, the splash, and under with them. */
	async vault(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`(g.testNight(0.03), g.setAbove(true))`);
		await page.key("w", true);
		let rail = null;
		for (let k = 0; k < 60 && !rail; k++) {
			await page.run(0.05);
			rail = await page.g(`d.swimmer.rail`);
		}
		await page.key("w", false);
		if (!rail) throw new Error("no rail to vault");
		const me = await page.g(`d.me`);
		const u = unit(me, rail);
		// Out on the water beyond where they will come down (`rail`), low and a little to one side, looking back at
		// them: the camera follows their eyes over the rail and goes under after them.
		const aim = { x: me.x, y: 0.4, z: me.z };
		const at = (y) => ({ x: me.x + u.x * 1.45 - u.z * 0.5, y, z: me.z + u.z * 1.45 + u.x * 0.5, tx: aim.x, ty: aim.y, tz: aim.z, fov: 44 });
		await page.cam(at(0.24));
		await page.run(1);
		let wet = -1;
		await page.record(
			dir,
			5,
			async (t, f) => {
				if (f === 20) await page.key("j", true);
				if (f === 26) await page.key("j", false);
				const [eye, inWater, depth] = await page.g(`(g.testBody({ breath: 20 }), [d.swimmer.eye, d.swimmer.wet, d.swimmer.depth])`);
				if (wet < 0 && f > 26 && inWater) {
					wet = t;
					await page.key("c", true);
				}
				const to = { x: eye.x, y: inWater ? -depth : eye.y - 0.04, z: eye.z };
				for (const k of ["x", "y", "z"]) aim[k] = lerp(aim[k], to[k], 0.3);
				const down = wet < 0 ? 0 : ease((t - wet - 0.1) / 1.1);
				await page.cam(at(lerp(0.24, -0.3, down)));
			},
			0.5,
		);
		await page.key("c", false);
		mark(dir, { jump: 20 / 30, wet });
		console.log(`  vault: wet at ${wet.toFixed(2)} (of footage, at half speed)`);
		return page;
	},
	/** Off the tug over the wreck and down its buoy line, through your own eyes. */
	async descent(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`(g.testNight(0.16), g.testLevel(30))`);
		const wreck = (this.wreck = (await page.g(`g.testPlaces()`)).wreck);
		await page.g(`g.testGo("wreck")`);
		await page.run(0.6);
		await page.g(`g.act("jump")`);
		await page.run(1.4);
		await page.g(`g.camera.face(Math.atan2(${wreck.z} - d.me.z, ${wreck.x} - d.me.x))`);
		await page.run(0.4);
		await page.record(dir, 9, async (t, f) => {
			if (f === 8) await page.key("c", true);
			await page.g(`(g.testBody({ breath: 20 }), g.camera.face(Math.atan2(${wreck.z} - d.me.z, ${wreck.x} - d.me.x)), g.camera.turnBy(0, ${(lerp(30, 120, ease(t / 5)) + 10).toFixed(1)}))`);
		});
		return page;
	},
	/** The barge on the bottom from a little way off, the diver over it, the buoy's line going up. */
	async wreck(opts, dir, page) {
		const wreck = this.wreck;
		await page.g(`g.setAbove(true)`);
		const floor = wreck.floor;
		// The bed rises away from the wreck: the camera keeps a little over whatever is under it.
		let under = floor;
		const at = (a, r, up) => ({ x: wreck.x + r * Math.cos(a), y: Math.max(floor + up, under + 0.9), z: wreck.z + r * Math.sin(a), tx: wreck.x, ty: floor + 1.0, tz: wreck.z, fov: 45 });
		const path = (t) => at(lerp(-0.95, -0.4, t / 6.5), lerp(10, 7.6, ease(t / 7)), lerp(2.8, 1.9, ease(t / 7)));
		for (let k = 0; k < 4; k++) {
			await page.cam(path(0));
			await page.run(0.2);
			under = (await page.g(`d.camera.floor`)) ?? floor;
		}
		await page.record(dir, 6.5, async (t) => {
			under = lerp(under, (await page.g(`(g.testBody({ breath: 20 }), d.camera.floor)`)) ?? floor, 0.2);
			await page.cam(path(t));
		});
		await page.key("c", false);
		return page;
	},
	/** On the bottom, looking up: the line, the hull of the tug, the light. Then up after it. */
	async lookup(opts, dir, page) {
		const wreck = this.wreck;
		await page.cam(null);
		await page.g(`g.setAbove(false)`);
		await page.g(`g.camera.face(Math.atan2(${wreck.z} - d.me.z, ${wreck.x} - d.me.x))`);
		await page.run(0.8);
		await page.record(dir, 9, async (t, f) => {
			await page.g(`(g.testBody({ breath: 20 }), g.camera.turnBy(${t < 3.2 ? 0.5 : 0}, ${t < 3.2 ? -4.2 : 0}))`);
			if (f === 100) await page.key(" ", true);
		});
		await page.key(" ", false);
		return page;
	},
	/** A hand on the seabed, and what it comes away with. */
	async oyster(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`(g.testNight(0.12), g.testLevel(30))`);
		await page.g(`g.testSwim(true, 4)`);
		await page.run(0.5);
		const find = await page.g(`g.testFind("pearl", "bed")`);
		if (!find) throw new Error("no pearl on the bed");
		const me = await page.g(`d.me`);
		await page.g(`g.camera.face(Math.atan2(${find.z - me.z}, ${find.x - me.x}))`);
		await page.g(`g.camera.turnBy(0, 34)`);
		await page.run(1.5);
		await page.record(dir, 5, async (t, f) => {
			await page.g(`(g.camera.turnBy(0.5, 0), g.testBody({ breath: 20 }))`);
			if (f === 40) await page.key("f", true);
			if (f === 43) await page.key("f", false);
		});
		return page;
	},

	// ------------------------------------------------------------------------------------------ the water turns
	/** A fin, circling, seen from the surface. */
	async fin(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`g.testNight(0.02)`);
		await page.g(`g.testSwim(true, 0)`);
		await page.run(0.5);
		await page.g(`g.testShark()`);
		const face = () => page.eval(`(() => { const g = window.__game(); const d = g.debug(); if (d.shark && d.shark.mode !== "none") g.camera.face(Math.atan2(d.shark.z - d.me.z, d.shark.x - d.me.x)); })()`);
		await page.run(1.2, face);
		await page.record(dir, 4.5, face);
		return page;
	},
	/**
	 * Under the surface with a shell knife: it circles, comes in, rolls; the ring closes and the blow lands; it swings
	 * wide, comes again and is turned. All at half speed: the cut runs the circling at double and leaves the blows slow.
	 */
	async fight(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false, ["[data-cue]"]);
		await page.g(`(g.testNight(0.2), g.testTech("knife"), g.holdTool("knife"), g.testLevel(30))`);
		await page.g(`g.testSwim(true, 1.2)`);
		await page.run(0.5);
		await page.g(`g.testShark()`);
		const state = () =>
			page
				.eval(`(() => { const g = window.__game(); const d = g.debug(); const s = d.shark; if (s.mode !== "none" && s.mode !== "away") g.camera.face(Math.atan2(s.z - d.me.z, s.x - d.me.x)); g.testBody({ breath: 20, lives: 3 }); return JSON.stringify([s.mode, s.since, d.fight.cue, d.swimmer.depth]); })()`)
				.then(JSON.parse);
		let down = false;
		const hold = async (depth) => {
			if (depth < 1.0 !== down) await page.key("c", (down = depth < 1.0));
		};
		// It circles, then closes: the take begins a little before it comes in.
		await page.eval(`window.__vt.start()`);
		for (let n = 0; n < 60 * 20; n++) {
			const [mode, since, , depth] = await state();
			await hold(depth);
			if (mode === "warn" && since > 1.9) break;
			await page.eval(`window.__vt.step(1000 / 60)`);
		}
		let [struck, hits] = [-1e9, 0];
		const marks = [];
		const times = {};
		let open = false;
		const n = await page.record(
			dir,
			14,
			async (t, f) => {
				const [mode, , cue, depth] = await state();
				await hold(depth);
				if (cue && !open) {
					marks.push(`ring ${t.toFixed(2)}`);
					times[`ring${hits + 1}`] = t;
				}
				open = !!cue;
				// The blow goes in late in the moment, when the ring has all but closed: a clean one.
				if (cue && f - struck > 40 && cue.closes < 0.45 * (cue.closes - cue.opens)) {
					await page.g(`g.act("counter")`);
					struck = f;
					hits++;
					marks.push(`blow ${t.toFixed(2)}`);
					times[`blow${hits}`] = t;
				}
				if ((hits >= 2 || mode === "none") && f - struck > 75) return false;
			},
			0.5,
		);
		await page.key("c", false);
		mark(dir, { ...times, end: n / 30 });
		console.log(`  fight: ${n} frames at half speed; ${marks.join(", ")} (seconds of footage)`);
		return page;
	},
	/** Dolphins come to the swimmer. */
	async pod(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`(g.setAbove(true), g.testNight(0.04))`);
		await page.g(`g.testSwim(true, 0)`);
		await page.run(0.4);
		await page.g(`g.testPod()`);
		await page.run(2.4);
		const me = await page.g(`d.me`);
		const mates = () => page.eval(`JSON.stringify(window.__creatures.debug().pod?.mates ?? [])`).then(JSON.parse);
		// The camera is out in open water beyond the swimmer, looking back past them at the quay's hulls, and leans
		// toward the first of the pod as it comes round. (Placed by where the pod came from, it could end up behind a fender.)
		const lead = (await mates())[0] ?? { x: me.x - 5, z: me.z - 3 };
		const out = unit((await page.g(`g.testPlaces()`)).bench, me);
		// Under the surface, where they are: from above the sea hides all but their fins.
		const at = { x: me.x + out.x * 2.3 - out.z * 0.6, y: -0.75, z: me.z + out.z * 2.3 + out.x * 0.6 };
		const aim = { x: lead.x, z: lead.z };
		await page.record(dir, 5.5, async () => {
			const first = (await mates())[0];
			if (first) {
				aim.x = lerp(aim.x, first.x, 0.2);
				aim.z = lerp(aim.z, first.z, 0.2);
			}
			await page.cam({ ...at, tx: (aim.x + me.x) / 2, ty: -0.2, tz: (aim.z + me.z) / 2, fov: 50 });
		});
		return page;
	},

	// ------------------------------------------------------------------------------------------ you build
	/** The workbench on the quay: a hand, and things made. */
	async bench(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`(g.testNight(0.1), g.testLevel(30), g.testGive("shell", 6), g.testGive("wood", 6), g.testGive("kelp", 6), g.testGive("scrap", 4), g.testGive("stone", 4))`);
		await page.g(`g.testGo("bench")`);
		await page.run(1.2);
		await page.record(dir, 5, async (t, f) => {
			if (f === 20 || f === 62 || f === 104) await page.g(`g.act("make")`);
			await page.g(`g.camera.turnBy(0.35, 0)`);
		});
		return page;
	},
	/** The tech tree, for a beat: the game's own sheet and nothing else. */
	async tech(opts, dir, page) {
		await page.hud(false, ["[data-tech]"]);
		await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
		await page.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
		await page.run(1);
		if (await page.eval(`document.querySelector('[data-tech]').hidden`)) throw new Error("the tech tree did not open");
		await page.record(dir, 3);
		return page;
	},
	/** A deck brought in on the tug's line and let go at its berth. */
	async tow(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`(g.testNight(0.2), g.testCredits(1e6), g.setAbove(true))`);
		await page.g(`g.testOrder("flotation")`);
		await page.g(`g.testRun(12)`);
		await clear(page);
		await well(page);
		const wreck = (await page.g(`g.testPlaces()`)).wreck;
		await page.g(`g.testGo("wreck")`);
		await page.run(0.5);
		const lying = (await page.g(`d.tows`))[0];
		if (!lying) throw new Error("no platform to tow");
		const quick = async () => void (await page.g(`g.testRun(0.1, 0.02)`));
		await steerTo(page, lying.x, lying.z, 2.2, quick);
		await page.g(`g.testRun(1.5, 0.02)`);
		await page.g(`g.act("hook")`);
		if (!(await page.g(`d.boat?.tow`))) throw new Error("the line was not taken");
		// Out to sea with it first, so there is a way to come home.
		const berth = await page.g(`d.boat.target`);
		const home = await page.g(`d.me`);
		const out = unit(home, wreck);
		await steerTo(page, home.x + out.x * 13, home.z + out.z * 13, 2.5, quick);
		await page.g(`g.testRun(0.5, 0.02)`);
		const b0 = await page.g(`d.boat`);
		// The camera runs along beside, low, behind the deck, looking up the line at the tug and the quay beyond.
		const view = (b) => {
			const [hx, hz] = [Math.cos(b.heading), Math.sin(b.heading)];
			const tow = b.tow ?? { x: b.x - hx * 2, z: b.z - hz * 2 };
			return { x: tow.x - hx * 2.4 + hz * 1.9, y: 0.42, z: tow.z - hz * 2.4 - hx * 1.9, tx: b.x + hx * 1.5, ty: 0.3, tz: b.z + hz * 1.5, fov: 46 };
		};
		let cam = view(b0);
		const smooth = (to) => (cam = mix(cam, to, 0.12));
		await page.cam(cam);
		let [dropped, f] = [-1, 0];
		await page.eval(`window.__vt.start()`);
		rmSync(dir, { recursive: true, force: true });
		mkdirSync(dir, { recursive: true });
		const frame = async () => {
			await page.eval(`window.__vt.step(1000 / 60), window.__vt.step(1000 / 60)`);
			await page.shot(join(dir, String(f++).padStart(5, "0") + ".jpg"), "jpeg", 95);
		};
		const target = berth ?? { x: home.x, z: home.z };
		await steerTo(page, target.x, target.z, 1.7, async (b) => {
			for (let k = 0; k < 3; k++) {
				await page.cam(smooth(view(b)));
				await frame();
			}
			if (f > 30 * 22) return false;
		});
		// Let go: it slides into its berth by itself. The camera stays where it is and lifts a little.
		for (let k = 0; k < 40 && dropped < 0; k++) {
			await page.g(`g.act("hook")`);
			if (!(await page.g(`d.boat?.tow`))) dropped = f;
			await frame();
		}
		const still = { ...cam };
		for (let k = 0; k < 110; k++) {
			await page.cam(mix(still, { ...still, y: still.y + 0.5, tx: target.x, tz: target.z }, ease(k / 110)));
			await frame();
		}
		await page.g(`g.testDrive(null)`);
		mark(dir, { drop: dropped / 30, end: f / 30 });
		console.log(`  tow: ${f} frames, let go at ${(dropped / 30).toFixed(2)} s`);
		return page;
	},
	/**
	 * A Mayor's town from one quay to forty decks, through a day and into the night, at about twenty times life:
	 * the camera pulls back as it grows.
	 */
	async grow(opts, dir) {
		const page = await fresh(opts, "&fast=3");
		await page.begin({ play: "Mayor", picks: { modes: "Creative", weathers: "Clear" } });
		await page.run(0.5);
		await clear(page);
		await page.g(`(g.testCredits(1e6), g.testRank(12), g.testNight(0.2))`);
		await clear(page);
		await page.hud(false);
		const state = (this.town = { built: 0, ordered: 0 });
		const f0 = await focus(page);
		const aim = { x: f0.x, z: f0.z, r: f0.radius };
		const view = (t) => {
			const far = aim.r * 1.55 + 3.2;
			const a = 0.72 + t * 0.022;
			return { x: aim.x + far * Math.cos(a), y: aim.r * 0.95 + 1.6, z: aim.z + far * Math.sin(a), tx: aim.x, ty: 0.2, tz: aim.z, fov: 40 };
		};
		await page.cam(view(0));
		await page.run(1);
		const SECONDS = 14;
		await page.record(dir, SECONDS, async (t, f) => {
			if (f % 2 === 0) {
				await work(page, state, 44);
				await clear(page);
				const now = await focus(page);
				aim.x = lerp(aim.x, now.x, 0.06);
				aim.z = lerp(aim.z, now.z, 0.06);
				aim.r = lerp(aim.r, now.radius, 0.06);
			}
			// The day goes by with it: morning to the middle of the night.
			await page.g(`(g.testRun(0.55, 0.05), g.testNight(${lerp(0.2, 0.775, t / SECONDS).toFixed(4)}))`);
			await page.cam(view(t));
		});
		return page;
	},
	/** The same town, finished: from the water at dusk the camera rises over it as its lights come on. */
	async lights(opts, dir, page) {
		await page.hud(false);
		const state = this.town;
		// The rest of the order book comes in, upper decks go on, and everything is fitted out.
		for (let n = 0; n < 120; n++) {
			const decks = await work(page, state, 46);
			if (n === 20) for (let k = 0; k < 6; k++) await page.g(`g.testUpper()`);
			await page.g(`g.testRun(3)`);
			await clear(page);
			const [bare, waiting] = await page.g(`[d.areas.filter(a => a.use === "bare").length, d.orders.length]`);
			if (n > 24 && decks >= 46 && !bare && !waiting) break;
		}
		// A platform the tugs never got to its berth leaves the berth marked: the order is cancelled, and the mark goes.
		for (const o of await page.g(`d.orders`)) await page.g(`g.cancelOrder(${o.i})`);
		await page.g(`g.testRun(8)`);
		await clear(page);
		const f = (this.at = await focus(page));
		const r = f.radius;
		const cam = (t) => {
			const u = ease(t / 7);
			const a = 2.5 + 0.5 * u;
			const far = lerp(r + 3.2, r * 1.5 + 3, u);
			return { x: f.x + far * Math.cos(a), y: lerp(0.45, r * 0.8 + 1, u), z: f.z + far * Math.sin(a), tx: f.x, ty: lerp(0.8, 0.2, u), tz: f.z, fov: 42 };
		};
		await page.g(`(g.setWeather("Clear"), g.testNight(0.6))`);
		await page.cam(cam(0));
		await page.run(3);
		await clear(page);
		await page.record(dir, 7.5, async (t) => {
			await page.g(`g.testNight(${lerp(0.6, 0.75, ease(t / 6.5)).toFixed(4)})`);
			await page.cam(cam(t));
		});
		return page;
	},
	/**
	 * The site's header: the town from the water in the gold of early dusk, the hour held, the camera drifting a little
	 * way and coming to rest. Played forward and then backward it has no join.
	 */
	async header(opts, dir, page) {
		const f = this.at;
		const r = f.radius;
		const cam = (u) => ({ x: f.x + lerp(r + 3.6, r + 3.1, u) * Math.cos(2.5 + 0.1 * u), y: lerp(0.5, 0.66, u), z: f.z + lerp(r + 3.6, r + 3.1, u) * Math.sin(2.5 + 0.1 * u), tx: f.x, ty: 0.85, tz: f.z, fov: 42 });
		await page.g(`g.testNight(0.628)`);
		await page.cam(cam(0));
		await page.run(3);
		await clear(page);
		await page.record(dir, 3.75, async (t) => {
			await page.g(`g.testNight(0.628)`);
			// Away from rest and back to it: no speed at either end.
			await page.cam(cam((1 - Math.cos((Math.PI * t) / 3.75)) / 2));
		});
		return page;
	},
	/** Night: the camera draws back and up from the lit town until it is one light on a dark sea. */
	async night(opts, dir, page) {
		const f = this.at;
		const r = f.radius;
		await page.g(`g.testNight(0.78)`);
		const cam = (t) => {
			const u = ease(t / 7);
			const far = lerp(r * 1.2 + 2, r * 4.2, u);
			return { x: f.x + far * Math.cos(3.6 + 0.25 * u), y: lerp(r * 0.55, r * 2.6, u), z: f.z + far * Math.sin(3.6 + 0.25 * u), tx: f.x, ty: 0.3, tz: f.z, fov: 38 };
		};
		await page.cam(cam(0));
		await page.run(4);
		await clear(page);
		await page.record(dir, 6.5, async (t) => {
			await page.g(`g.testNight(0.78)`);
			await page.cam(cam(t));
		});
		return page;
	},
	/**
	 * A heavy sea under the same hulls, from just over the crests: not a storm (the game has no rain to show), a swell
	 * with weight.
	 */
	async swell(opts, dir, page) {
		const f = this.at;
		const r = f.radius;
		await page.g(`(g.testNight(0.585), g.setWeather("Storm"), g.setWaves(3))`);
		const cam = async (t) => page.cam({ x: f.x + (r + 3.0) * Math.cos(0.9 + t * 0.03), y: 2.0, z: f.z + (r + 3.0) * Math.sin(0.9 + t * 0.03), tx: f.x, ty: 0.7, tz: f.z, fov: 46 });
		await cam(0);
		await page.run(9);
		await clear(page);
		await page.record(dir, 5, async (t) => {
			await page.g(`g.testNight(0.585)`);
			await cam(t);
		});
		await page.g(`(g.setWeather("Clear"), g.setWaves(1))`);
		return page;
	},
	/** Three more bases founded and lanes opened between them: the game's own map, and nothing else on the screen. */
	async map(opts, dir, page) {
		await page.cam(null);
		await page.g(`g.testNight(0.3)`);
		const sites = JSON.parse(await page.eval(`JSON.stringify(window.__game().bases().sites.filter(s => !s.taken).map(s => s.n))`));
		const made = [];
		for (const n of sites.slice(0, 3)) made.push(await page.g(`g.found(${n}, true)`));
		for (const m of made) if (m > 0) await page.g(`g.connect(0, ${m}, true)`);
		if (made[0] > 0 && made[1] > 0) await page.g(`g.connect(${made[0]}, ${made[1]}, true)`);
		await page.g(`g.testRun(20)`);
		await clear(page);
		await page.hud(false, ["[data-chart]"]);
		await page.key("m", true);
		await page.key("m", false);
		await page.run(1.2);
		if (await page.eval(`document.querySelector('[data-chart]').hidden`)) throw new Error("the map did not open");
		await page.record(dir, 3);
		await page.key("m", true);
		await page.key("m", false);
		await page.run(0.5);
		return page;
	},
	/** Out on a lane: the cargo boats that run between the bases, the town they are making for behind them. */
	async lane(opts, dir, page) {
		await page.hud(false);
		const f = this.at;
		const bases = await page.g(`d.bases.map(b => ({ x: b.x, z: b.z, active: b.active }))`);
		const home = bases.find((b) => b.active);
		const other = bases.find((b) => !b.active);
		if (!home || !other) throw new Error("no second base");
		// The scene is laid out round the town: the other base lies the same way from it as on the chart.
		const u = unit(home, other);
		await page.g(`g.testNight(0.1)`);
		const cam = (t) => ({ x: f.x + u.x * (f.radius + 13 - t * 0.5) + u.z * 1.6, y: 0.5 + t * 0.12, z: f.z + u.z * (f.radius + 13 - t * 0.5) - u.x * 1.6, tx: f.x, ty: 0.6, tz: f.z, fov: 26 });
		await page.cam(cam(0));
		await page.run(2);
		await page.record(dir, 8, (t) => page.cam(cam(t)));
		return page;
	},

	// ------------------------------------------------------------------------------------------ others come
	/**
	 * A survivor's settlement, built properly: decks towed in by the tugs its own ports keep, homes, and everyone who
	 * asked to come aboard taken in, until it is the thirty-first day and there are sixty of them. Then the seaplane.
	 */
	async plane(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`(g.testNight(0.25), g.testCredits(1e6))`);
		// Their own tug lies off out of the way: left at the quay it sits in a berth and nothing can be brought in.
		await page.g(`g.testGo("wreck")`);
		await page.run(0.3);
		await page.g(`g.testSwim(false)`);
		const state = { built: 0, ordered: 0 };
		let [day, people, decks] = [1, 0, 2];
		for (let k = 0; k < 500; k++) {
			decks = await work(page, state, 42);
			await well(page);
			await page.g(`g.testRun(${day >= 30 ? 5 : 20})`);
			for (let j = 0; j < 4 && (await answer(page)); j++);
			[day, people] = await page.g(`[g.testClock().day, d.everyone]`);
			if (day >= 31 && people >= 60) break;
			if (day > 31) throw new Error(`day ${day} and only ${people} aboard`);
		}
		for (const o of await page.g(`d.orders`)) await page.g(`g.cancelOrder(${o.i})`);
		console.log(`  settlement: day ${day}, ${people} aboard, ${decks} decks; ${JSON.stringify(await page.g(`[d.residents, d.settlers, d.everyone, d.bases.length]`))}`);
		await clear(page);
		await page.g(`(g.setAbove(true), g.testNight(0.3))`);
		await page.run(1);
		await clear(page);
		const f = await focus(page);
		const r = f.radius;
		await page.g(`(g.testLevel(100), g.testEnding())`);
		let at = null;
		const aim = { x: f.x, y: 4, z: f.z };
		// From the water beyond where it will come down: the settlement behind it.
		const eye = { x: f.x + (r + 9.5) * Math.cos(0.5), y: 0.55, z: f.z + (r + 9.5) * Math.sin(0.5) };
		const track = async () => {
			const p = (await page.g(`d.saga?.finale?.plane ?? null`)) ?? at;
			if (p) {
				if (!at) Object.assign(aim, { x: p[0], y: p[1], z: p[2] });
				at = p;
				// It leads the plane a little toward the town, so both are in the picture as it lands.
				aim.x = lerp(aim.x, lerp(p[0], f.x, 0.6), 0.2);
				aim.y = lerp(aim.y, p[1] * 0.45 + 0.6, 0.2);
				aim.z = lerp(aim.z, lerp(p[2], f.z, 0.6), 0.2);
			}
			await well(page);
			await page.cam({ ...eye, tx: aim.x, ty: aim.y, tz: aim.z, fov: 36 });
		};
		for (let n = 0; n < 60 && !at; n++) await page.run(0.1, track);
		await page.run(1.6, track);
		await page.record(dir, 9, track);
		return page;
	},
	/** The game's own last screen, with only its day, its count and its closing line showing. */
	async closing(opts, dir, page) {
		await page.cam(null);
		await page.g(`g.setAbove(false)`);
		await page.hud(true);
		await page.css(`[data-closing-lines], [data-closing] .next { visibility: hidden !important; } body > :not(canvas):not(.ground):not([data-fade]):not([data-closing]) { visibility: hidden !important; opacity: 0 !important; }`);
		for (let n = 0; n < 40; n++) {
			if (await page.eval(`!document.querySelector('[data-closing]').hidden`)) break;
			await page.g(`g.testAnswer(0)`);
			await page.run(1.2);
		}
		console.log("  closing: " + (await page.eval(`document.querySelector('[data-closing-day]').textContent`)) + " " + JSON.stringify(await page.g(`[d.residents, d.settlers, d.everyone]`)));
		await page.run(2.5);
		await page.record(dir, 6);
		return page;
	},
	/** The game's own start screen, with only its name on it. */
	async title(opts, dir) {
		const page = await fresh(opts);
		await page.hud(true);
		await page.css(`[data-menu] > :not(h1), body > :not(canvas):not(.ground):not([data-menu]) { visibility: hidden !important; opacity: 0 !important; }`);
		await sleep(300);
		await page.run(2);
		await page.record(dir, 6);
		return page;
	},
};

/** Shots taken in one sitting, on what the one before left. */
export const SITTINGS = [["eyes", "watcher"], ["hunt", "tide"], ["flight"], ["dawn"], ["rail"], ["vault"], ["descent", "wreck", "lookup"], ["fin"], ["fight"], ["pod"], ["bench"], ["tow"], ["grow", "lights", "header", "night", "swell", "map", "lane"], ["plane", "closing"], ["title"]];
/** Takes the cut does not use just now: made only when asked for by name (`capture.mjs oyster`). */
export const SPARE = [["oyster"], ["bench", "tech"]];
