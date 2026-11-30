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
	// The height of the land round where they stand, read by standing at every point of a grid for an instant by
	// day, when nothing is out to be disturbed by it. Then dusk again: they come out to the trees once more (not
	// always the same trees), and each is given the height of the grid's point nearest it.
	await page.g(`g.testNight(0.3)`);
	await page.run(1);
	const [x0, x1, z0, z1] = [Math.min(me.x, ...first.map((o) => o.x)) - 3, Math.max(me.x, ...first.map((o) => o.x)) + 3, Math.min(me.z, ...first.map((o) => o.z)) - 3, Math.max(me.z, ...first.map((o) => o.z)) + 3];
	const grid = await page.g(`(() => { const out = []; for (let x = ${x0}; x <= ${x1}; x += 0.08) for (let z = ${z0}; z <= ${z1}; z += 0.08) out.push([+x.toFixed(2), +z.toFixed(2), +(g.testAshore(x, z) || 0).toFixed(3)]); return out; })()`);
	const high = (o) => grid.reduce((best, p) => (Math.hypot(p[0] - o.x, p[1] - o.z) < Math.hypot(best[0] - o.x, best[1] - o.z) ? p : best))[2];
	await page.g(`g.testAshore(${me.x}, ${me.z})`);
	await page.g(`g.testNight(0.655)`);
	await page.run(3.5);
	const out = await page.g(`d.shore.out`);
	if (out.length < 3) throw new Error("the Gaunts did not come out");
	// Where the one nearest a point is standing now (they shift about while they watch), and how high.
	const one = async (near) => {
		const all = await page.g(`d.shore.out`);
		const o = all.reduce((best, l) => (Math.hypot(l.x - near.x, l.z - near.z) < Math.hypot(best.x - near.x, best.z - near.z) ? l : best));
		return { ...o, y: high(o) };
	};
	return { me, one, high, out: out.map((o) => ({ ...o, y: high(o) })) };
};

export const SHOTS = {
	// ------------------------------------------------------------------------------------------ the island
	/** The hook: one of them at the tree line at dusk, looking at you, as the light goes. */
	async eyes(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		const { me, out, one, high } = (this.shore = await duskAshore(page));
		await page.g(`g.testNight(0.7)`);
		await page.run(1.5);
		// The fourth to come out on this beach stands in front of the trees with the sky beside them (the others have
		// a hillside behind them, which is a flat green wall): that one, wherever it stands by now.
		let g = await one(out[3] ?? out[0]);
		const at = (k, up, head) => {
			const u = unit(g, me);
			const c = { x: g.x + u.x * k - u.z * 0.06, z: g.z + u.z * k + u.x * 0.06 };
			// Never under the ground it is over: the land falls away toward the beach, but not evenly.
			return { ...c, y: Math.max(high(c) + 0.04, g.y + up), tx: g.x, ty: g.y + head, tz: g.z, fov: 30 };
		};
		console.log(`  eyes: it stands ${unit(g, me).d.toFixed(1)} from the camera's side, ${g.y.toFixed(2)} up`);
		await page.cam(at(1.05, 0.05, 0.15));
		await page.run(0.5);
		await page.record(dir, 6, async (t) => {
			await page.g(`g.testNight(${lerp(0.7, 0.7195, ease(t / 5))})`);
			const now = await one(g);
			for (const k of ["x", "y", "z"]) g[k] = lerp(g[k], now[k], 0.2);
			await page.cam(mix(at(1.05, 0.05, 0.15), at(0.5, 0.04, 0.15), ease(t / 6.5)));
		});
		return page;
	},
	/** Over the shoulder of one of them: what it is looking at is you, on the sand. */
	async watcher(opts, dir, page) {
		const { me, out, one } = this.shore;
		const g = await one(out[0]);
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
	 * Night on the landing beach, a torch lit, and the Gaunts standing at the edge of its light (0.6 of the world's
	 * units: four of their own lengths). From outside and above: the one warm pool on the sand and the dark round it.
	 */
	async ring(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`(g.setWeather("Clear"), g.testTech("torch"))`);
		await page.g(`g.testAshore()`);
		await page.run(1);
		await clear(page);
		const landed = await page.g(`d.me`);
		// Off the jetty they land on, onto the open sand below it, a few strides from the water (which is toward -x).
		const stand = { x: landed.x - 3.6, z: landed.z + 1.7 };
		if (!(await page.g(`g.testAshore(${stand.x}, ${stand.z})`))) throw new Error("no sand where the torch was to be held");
		await beachcomb(page, stand);
		await page.g(`g.testNight(0.6)`);
		await page.run(3);
		await clear(page);
		await page.g(`g.testNight(0.7)`);
		await page.run(3);
		await clear(page);
		if ((await page.g(`d.shore.out.length`)) < 3) throw new Error("the Gaunts did not come out");
		await page.g(`(g.testNight(0.74), g.holdTool("torch"), g.act("light"))`);
		const state = () => page.g(`[d.shore.out.filter(o => Math.hypot(o.x - d.me.x, o.z - d.me.z) < 0.8).length, d.living.burning?.seconds ?? null, d.me, d.shore.out, d.swimmer.eye]`);
		let [close, left, me, out, eye] = await state();
		// They come down to the edge of the light and stand there. Frame by frame: they back out of a light by the
		// length of the frame, and a long one throws them back to the trees.
		for (let n = 0; n < 22 && close < 3; n++) {
			await page.g(`g.testNight(0.78)`);
			await page.run(1);
			[close, left, me, out, eye] = await state();
		}
		if (left === null) throw new Error("the torch is not lit");
		if (close < 3) throw new Error(`only ${close} of them came to the light`);
		const near = [...out].sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)).slice(0, 3);
		const c = { x: near.reduce((s, o) => s + o.x, 0) / 3, z: near.reduce((s, o) => s + o.z, 0) / 3 };
		const a = Math.atan2(c.z - me.z, c.x - me.x);
		this.torch = { me, eye, a, stand };
		await page.g(`g.setAbove(true)`);
		// From behind and well above the one with the torch, coming down and in.
		const at = (back, up) => ({ x: me.x - Math.cos(a) * back + Math.sin(a) * 0.3, y: eye.y + up, z: me.z - Math.sin(a) * back - Math.cos(a) * 0.3, tx: me.x + Math.cos(a) * 0.15, ty: eye.y - 0.1, tz: me.z + Math.sin(a) * 0.15, fov: 38 });
		const [from, to] = [at(1.9, 1.7), at(1.25, 0.8)];
		await page.cam(from);
		await page.run(0.3);
		await page.record(dir, 4.5, async (t) => {
			await page.g(`g.testNight(0.78)`);
			await page.cam(mix(from, to, ease(t / 5)));
		});
		return page;
	},
	/** The same standing-off from the sand beside it: how small the one with the torch is, and how tall they are. */
	async stand(opts, dir, page) {
		const { me, eye, a } = this.torch;
		const at = (side, along) => ({ x: me.x + Math.sin(a) * side + Math.cos(a) * along, y: eye.y + 0.02, z: me.z - Math.cos(a) * side + Math.sin(a) * along, tx: me.x + Math.cos(a) * 0.3, ty: eye.y - 0.06, tz: me.z + Math.sin(a) * 0.3, fov: 34 });
		const [from, to] = [at(1.7, -0.25), at(1.45, 0.1)];
		await page.cam(from);
		await page.run(0.2);
		await page.record(dir, 3.5, async (t) => {
			await page.g(`g.testNight(0.78)`);
			await page.cam(mix(from, to, ease(t / 4)));
		});
		return page;
	},
	/**
	 * Then through your own eyes, the torch raised: they stand at the edge of it; it gutters through its last twelve
	 * seconds, the light shrinking and catching, and they press in; it goes out, and they are black with white eyes,
	 * an arm's length off; a second and a half, and they come. The run, and the water.
	 */
	async hunt(opts, dir, page) {
		await page.cam(null);
		await page.g(`g.setAbove(false)`);
		// What the eyes do: across the nearest three while the light holds, to the nearest one as it fails.
		const look = (yaw, t, turn) =>
			page
				.eval(
					`(() => { const g = window.__game(); const d = g.debug(); const me = d.me; const o = d.shore.out.slice().sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)); const left = d.living.burning?.seconds ?? null; let yaw = ${yaw};
						if (${turn} && o.length) { const n = o.slice(0, 3); const dying = left === null ? 1 : Math.max(0, Math.min(1, 1 - left / 12.5)); const cx = n.reduce((s, l) => s + l.x, 0) / n.length, cz = n.reduce((s, l) => s + l.z, 0) / n.length; let to = Math.atan2(cz - me.z, cx - me.x) + 0.3 * (1 - dying) * Math.sin(${t} * 0.55); const one = Math.atan2(o[0].z - me.z, o[0].x - me.x); let gap = one - to; while (gap > Math.PI) gap -= 2 * Math.PI; while (gap < -Math.PI) gap += 2 * Math.PI; to += gap * dying * dying; let by = to - yaw; while (by > Math.PI) by -= 2 * Math.PI; while (by < -Math.PI) by += 2 * Math.PI; yaw += by * 0.07; }
						g.camera.face(yaw); g.testNight(0.78);
						return JSON.stringify([yaw, left, d.shore.near, d.swimmer.wet, d.body.fading || d.body.lives < 3]); })()`,
				)
				.then(JSON.parse);
		let [yaw, left] = await look(this.torch.a, 0, false);
		while (left !== null && left > 15.6) {
			await page.run(0.2);
			[yaw, left] = await look(yaw, 0, true);
		}
		if (left === null) throw new Error("the torch burnt out before the take");
		let [gutter, went, ran, wet] = [-1, -1, -1, -1];
		const n = await page.record(dir, 24, async (t) => {
			let far, inWater, caught;
			[yaw, left, far, inWater, caught] = await look(yaw, t, ran < 0);
			if (gutter < 0 && left !== null && left <= 12.5) gutter = t;
			if (went < 0 && left === null) went = t;
			if (caught) throw new Error("they reached the runner: start for the sea sooner");
			// It is out. A second in the dark with them; then round, and down the sand to the sea.
			if (went >= 0 && ran < 0 && t - went >= 1.0) {
				ran = t;
				yaw = Math.PI;
				await page.g(`g.camera.face(${Math.PI})`);
				await page.key("w", true);
				await page.key("Shift", true);
			}
			if (ran >= 0 && wet < 0 && inWater) wet = t;
			if (wet >= 0 && t - wet > 0.5) return false;
		});
		await page.key("w", false);
		await page.key("Shift", false);
		mark(dir, { gutter, out: went, ran, wet, end: n / 30 });
		console.log(`  hunt: guttering from ${gutter.toFixed(2)}, out at ${went.toFixed(2)}, ran at ${ran.toFixed(2)}, wet at ${wet.toFixed(2)}, ${n} frames`);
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
		const at = (k, up) => ({ x: me.x + u.x * k + u.z * 0.2, y: up, z: me.z + u.z * k - u.x * 0.2, tx: aim.x, ty: 0.32, tz: aim.z, fov: 19 });
		// Drawing in on them, slowly.
		const [from, to] = [at(1.5, 0.8), at(0.7, 0.55)];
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
	/** For the site's picture, not the film: the same morning, the survivor at the quay's rail, from over the water. */
	async quay(opts, dir, page) {
		await page.g(`g.testNight(0.03)`);
		await page.key("w", true);
		let rail = null;
		for (let k = 0; k < 60 && !rail; k++) {
			await page.run(0.05);
			rail = await page.g(`d.swimmer.rail`);
		}
		await page.key("w", false);
		if (!rail) throw new Error("no rail to stand at");
		const [me, eye] = await page.g(`[d.me, d.swimmer.eye]`);
		const u = unit(me, rail);
		// Out over the water and round to one side, a little above the rail: the deck and what is on it behind them,
		// and little of the hull's side.
		const at = (t) => ({ x: me.x + u.x * 1.05 - u.z * (0.75 - 0.1 * t), y: eye.y + 0.12, z: me.z + u.z * 1.05 + u.x * (0.75 - 0.1 * t), tx: me.x - u.x * 0.2, ty: eye.y - 0.06, tz: me.z - u.z * 0.2, fov: 36 });
		await page.cam(at(0));
		await page.run(0.5);
		await page.record(dir, 1.5, (t) => page.cam(at(t)));
		return page;
	},
	/** Your own eyes on the first morning: across the quay to the rail, over it, and down. */
	async rail(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`g.testNight(0.03)`);
		await page.run(1.5);
		let [over, wet] = [-1, -1];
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
			if (over >= 0 && wet < 0 && (await page.g(`d.swimmer.wet`))) wet = f;
		});
		await page.key("c", false);
		mark(dir, { over: over / 30, wet: wet / 30 });
		console.log(`  rail: over at ${(over / 30).toFixed(2)}`);
		return page;
	},
	/** The barge on the bottom from a little way off, the diver over it, the buoy's line going up. */
	async wreck(opts, dir) {
		// Off the tug over the wreck, and down its buoy line to the bed.
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`(g.setWeather("Clear"), g.testNight(0.16), g.testLevel(30))`);
		const wreck = (this.wreck = (await page.g(`g.testPlaces()`)).wreck);
		await page.g(`g.testGo("wreck")`);
		await page.run(0.6);
		await page.g(`g.act("jump")`);
		await page.run(1.4);
		await page.key("c", true);
		for (let k = 0; k < 9; k++) {
			await page.g(`(g.testBody({ breath: 20 }), g.camera.face(Math.atan2(${wreck.z} - d.me.z, ${wreck.x} - d.me.x)), g.camera.turnBy(0, 100))`);
			await page.run(1);
		}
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
			// Along under the line, looking up: an arm goes out with each stroke. Then up after it.
			if (f === 36) await page.key("w", true);
			if (f === 150) await page.key(" ", true);
		});
		await page.key(" ", false);
		await page.key("w", false);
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
	/**
	 * The tech tree, for a beat: the game's own sheet and nothing else. A dozen things known; one picked out, so the
	 * way to it shows in gold; then learnt, and its link draws in.
	 */
	async tech(opts, dir) {
		const page = await colonist(opts);
		await page.g(`(g.testNight(0.1), g.testLevel(30), ["shell", "pearl", "kelp", "scrap", "wood", "fish", "ore", "fruit", "stone"].forEach((i) => g.testGive(i, 40, true)))`);
		for (const id of ["knife", "net", "mask", "spear", "torch", "fire", "boots", "smoke", "lamp", "locker", "boatNet", "bunks"]) await page.g(`g.testTech("${id}")`);
		// A Colonist learns at the workbench and nowhere else.
		await page.g(`g.testGo("bench")`);
		await page.run(1);
		await page.hud(false, ["[data-tech]"]);
		await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
		await page.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
		await page.run(1.2);
		if (await page.eval(`document.querySelector('[data-tech]').hidden`)) throw new Error("the tech tree did not open");
		const click = (sel) => page.eval(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.dispatchEvent(new MouseEvent("click", { bubbles: true })); return true; })()`);
		// A thing in the tree is picked by coming to it (the sheet's own focus handler).
		const pick = (id) => page.eval(`document.querySelector('[data-node="${id}"]')?.focus({ preventScroll: true })`);
		await pick("cache");
		await page.run(0.8);
		let learnt = false;
		await page.record(dir, 4.5, async (t, f) => {
			if (f === 18) await pick("fins");
			if (f === 50) learnt = await click(`[data-learn]:not([aria-disabled])`);
			if (f === 96) await pick("horn");
		});
		if (!learnt) console.log("  tech: the fins were not learnt");
		mark(dir, { pick: 18 / 30, learn: 50 / 30 });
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
		// The camera runs ahead of the tug off its bow, over the crests, looking back: the tug large, its line, the deck
		// coming on behind it (a bare deck is a blank white slab: it is kept small, and behind).
		const view = (b) => {
			const [hx, hz] = [Math.cos(b.heading), Math.sin(b.heading)];
			const tow = b.tow ?? { x: b.x - hx * 2, z: b.z - hz * 2 };
			return { x: b.x + hx * 1.55 + hz * 1.0, y: 0.62, z: b.z + hz * 1.55 - hx * 1.0, tx: lerp(b.x, tow.x, 0.3), ty: 0.3, tz: lerp(b.z, tow.z, 0.3), fov: 40 };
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
			await page.cam(mix(still, { ...still, y: still.y + 0.7, tx: target.x, tz: target.z }, ease(k / 110)));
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
				// Nothing more is ordered in the last seconds: what is on its way lands, and no berth is left marked.
				await work(page, state, t < SECONDS - 4 ? 44 : 0, 2);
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
	 * A storm over the same town at night, from just over the crests: rain, the sky shut, and two bolts behind it
	 * (`strike()` on the game's weather, which lib.mjs notes as `window.__weatherFx`), each lighting every roof.
	 */
	async storm(opts, dir, page) {
		const f = this.at;
		const r = f.radius;
		await page.g(`(g.testNight(0.76), g.setWeather("Storm"), g.setWaves(2.4))`);
		const view = (t) => ({ x: f.x + (r + 3.4) * Math.cos(2.2 + t * 0.02), y: 1.95, z: f.z + (r + 3.4) * Math.sin(2.2 + t * 0.02), tx: f.x, ty: 0.9, tz: f.z, fov: 44 });
		await page.cam(view(0));
		// The cloud closes over and the rain comes on, a frame at a time (the weather will not take a long one).
		for (let n = 0; n < 24; n++) {
			await page.g(`g.testNight(0.76)`);
			await page.run(1);
			await clear(page);
		}
		if (!(await page.eval(`!!window.__weatherFx`))) throw new Error("the weather was not caught as it was made (lib.mjs)");
		// A bolt of the storm's own in the second before the take would leave its light in the first frames.
		// Three beats of the tune apart (84 to the minute), so the cut can put both on a beat.
		const strikes = [1.4, 1.4 + (3 * 60) / 84];
		const hit = [];
		await page.record(dir, 6, async (t, n) => {
			await page.g(`g.testNight(0.76)`);
			const v = view(t);
			const k = strikes.findIndex((at) => Math.round(at * 30) === n);
			if (k >= 0) {
				// Beyond the town as the camera sees it, a little to one side and then the other.
				await page.eval(`window.__weatherFx.strike(${Math.atan2(f.z - v.z, f.x - v.x) + (k ? -0.22 : 0.2)})`);
				hit.push(t);
			}
			await page.cam(v);
		});
		mark(dir, { strike1: hit[0], strike2: hit[1] });
		await page.g(`(g.setWeather("Clear"), g.setWaves(1))`);
		return page;
	},

	// ------------------------------------------------------------------------------------------ others come
	/**
	 * A survivor's settlement, built properly: decks towed in by the tugs its own ports keep, homes, and everyone who
	 * asked to come aboard taken in, until it is the thirtieth day and there are sixty of them. First, a night of
	 * storm: their own tug coming home to it, bow lamp lit, and a bolt beyond the town.
	 */
	async squall(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`(g.setWeather("Clear"), g.testNight(0.25), g.testCredits(1e6), g.testTech("locker"), g.testTech("boatLamp"))`);
		// Their own tug lies off out of the way while the town is built.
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
			// (The game's count of days stops at thirty until the ending has come.)
			if (day >= 30 && people >= 60) break;
		}
		for (const o of await page.g(`d.orders`)) await page.g(`g.cancelOrder(${o.i})`);
		console.log(`  settlement: day ${day}, ${people} aboard, ${decks} decks; ${JSON.stringify(await page.g(`[d.residents, d.settlers, d.everyone, d.bases.length]`))}`);
		await clear(page);
		const f = (this.fin = await focus(page));
		const r = f.radius;
		// Night, and the storm comes on (a frame at a time: the weather will not take a long one).
		await page.g(`(g.setAbove(true), g.testNight(0.76), g.setWeather("Storm"), g.setWaves(2.2))`);
		// Aboard their tug again, where it lies.
		await page.g(`g.testGo("wreck")`);
		await page.run(0.5);
		const b0 = await page.g(`d.boat`);
		if (!b0) throw new Error("not aboard the tug");
		// Out beyond the town on the side the tug lies, then home: the town ahead of the bow.
		const out = unit(f, b0);
		const keep = async () => {
			await well(page);
			await page.g(`g.testNight(0.76)`);
			for (let j = 0; j < 3 && (await answer(page)); j++);
		};
		await steerTo(page, f.x + out.x * (r + 11), f.z + out.z * (r + 11), 2, async () => {
			await keep();
			await page.g(`g.testRun(0.2, 0.02)`);
		}, 240);
		for (let n = 0; n < 12; n++) {
			await keep();
			await page.run(1);
		}
		if (!(await page.eval(`!!window.__weatherFx`))) throw new Error("the weather was not caught as it was made (lib.mjs)");
		// Astern and to one side, above the crests: the tug, its lamp on the water ahead, the town's lights beyond.
		const view = (b) => {
			const [hx, hz] = [Math.cos(b.heading), Math.sin(b.heading)];
			return { x: b.x - hx * 1.5 - hz * 0.75, y: 1.05, z: b.z - hz * 1.5 + hx * 0.75, tx: b.x + hx * 2.2, ty: 0.3, tz: b.z + hz * 2.2, fov: 40 };
		};
		let cam = view(await page.g(`d.boat`));
		await page.cam(cam);
		let [n, struck] = [0, -1];
		rmSync(dir, { recursive: true, force: true });
		mkdirSync(dir, { recursive: true });
		await page.eval(`window.__vt.start()`);
		await steerTo(page, f.x, f.z, r + 1.6, async (b) => {
			await keep();
			for (let k = 0; k < 2; k++) {
				if (n === 66) {
					await page.eval(`window.__weatherFx.strike(${b.heading - 0.16})`);
					struck = n / 30;
				}
				cam = mix(cam, view(b), 0.15);
				await page.cam(cam);
				await page.eval(`window.__vt.step(1000 / 60), window.__vt.step(1000 / 60)`);
				await page.shot(join(dir, String(n++).padStart(5, "0") + ".jpg"), "jpeg", 95);
			}
			if (n >= 30 * 6) return false;
		});
		mark(dir, { strike: struck, end: n / 30 });
		console.log(`  squall: ${n} frames, the bolt at ${struck.toFixed(2)} s`);
		// Morning, and the weather gone through; the tug lies off again, clear of the berths and of where the plane comes down.
		await page.g(`(g.testDrive(null), g.setWeather("Clear"), g.setWaves(1), g.testNight(0.3), g.testGo("wreck"))`);
		await page.run(0.3);
		await page.g(`g.testSwim(false)`);
		for (let k = 0; k < 20; k++) {
			await well(page);
			await page.g(`g.testNight(0.3)`);
			await page.run(1);
			for (let j = 0; j < 3 && (await answer(page)); j++);
		}
		return page;
	},
	/**
	 * Then the seaplane. It comes in low over the town (about 3.6 s after it is first seen), banks round, lines up
	 * (14.2 s), touches down (16.4 s) and runs in beside the quay. This is the pass: from the water on the far side
	 * of the town, the plane coming over the roofs at the camera.
	 */
	async pass(opts, dir, page) {
		await clear(page);
		await page.g(`(g.setAbove(true), g.testNight(0.3))`);
		await page.run(1);
		await clear(page);
		const f = this.fin;
		const r = f.radius;
		await page.g(`(g.testLevel(100), g.testEnding())`);
		const plane = () => page.g(`(g.testBody({ hunger: 100, lives: 3, breath: 20 }), d.saga?.finale ? [d.saga.finale.since, ...d.saga.finale.plane] : null)`);
		let p = null;
		for (let n = 0; n < 80 && !p; n++) {
			await page.run(0.05);
			p = await plane();
		}
		if (!p) throw new Error("no seaplane");
		await page.run(0.2);
		const q = await plane();
		// The way it is flying (straight over the middle of the town, coming down to about three of the world's units
		// as it crosses): the camera is out beyond the town on that line and a little off it, up at two units, looking
		// back. The plane comes over the roofs at it and goes by close overhead.
		const way = unit({ x: p[1], z: p[3] }, { x: q[1], z: q[3] });
		// (`focus()` for a Colonist is where they stand, not the town: the town is the decks, wherever they got to.)
		const decks = await page.g(`d.areas.map((a) => [a.x, a.z])`);
		const mid = { x: decks.reduce((s, a) => s + a[0], 0) / decks.length, z: decks.reduce((s, a) => s + a[1], 0) / decks.length };
		const wide = Math.max(...decks.map((a) => Math.hypot(a[0] - mid.x, a[1] - mid.z))) + 0.6;
		const eye = { x: mid.x + way.x * (wide + 1.6) - way.z * 0.8, y: 2.0, z: mid.z + way.z * (wide + 1.6) + way.x * 0.8 };
		let now = q;
		const aim = { x: mid.x, y: 1.6, z: mid.z };
		const look = async (ease_) => {
			now = (await plane()) ?? now;
			// Between the roofs and the plane.
			// On the roofs while it is far off, and more and more on the plane as it comes: by the time it is over the
			// near edge of the town the camera is looking up at it.
			const far = Math.hypot(now[1] - eye.x, now[3] - eye.z);
			const k = 0.35 + 0.6 * ease(1 - (far - 2) / 14);
			aim.x = lerp(aim.x, lerp(mid.x, now[1], k), ease_);
			aim.y = lerp(aim.y, lerp(0.5, now[2], k), ease_);
			aim.z = lerp(aim.z, lerp(mid.z, now[3], k), ease_);
			await page.cam({ ...eye, tx: aim.x, ty: aim.y, tz: aim.z, fov: 52 });
		};
		await look(1);
		while (now[0] < 2.75) await page.run(0.05, () => look(1));
		const begins = now[0] + 1 / 30;
		let low = 99;
		// At half speed: it is over the town and gone in a second.
		await page.record(
			dir,
			5.0,
			async () => {
				await look(0.35);
				low = Math.min(low, now[2]);
			},
			0.5,
		);
		mark(dir, { since: begins, over: (3.6 - begins) * 2 });
		console.log(`  pass: begins ${begins.toFixed(2)} s into the arrival; the town is ${(2 * wide).toFixed(1)} across and the plane came down to ${low.toFixed(2)}`);
		return page;
	},
	/**
	 * The touchdown. Lined up (14.2 s) it is coming straight in at the quay: the camera is on the water beside where
	 * it will touch (16.4 s), a little behind that, low, and turns with it as it runs in to the settlement.
	 */
	async plane(opts, dir, page) {
		const f = this.fin;
		const plane = () => page.g(`(g.testBody({ hunger: 100, lives: 3, breath: 20 }), d.saga?.finale ? [d.saga.finale.since, ...d.saga.finale.plane] : null)`);
		let at = await plane();
		if (!at) throw new Error("no seaplane");
		while (at[0] < 14.25) {
			await page.run(0.05);
			at = (await plane()) ?? at;
		}
		// The camera runs in beside it, a little behind its wing and just over the water: the plane close, and the
		// settlement it is making for ahead of it.
		let was = at;
		let way = null;
		const eye = { x: 0, y: 0.42, z: 0 };
		const aim = { x: at[1], y: at[2], z: at[3] };
		let side = 1;
		const track = async () => {
			at = (await plane()) ?? at;
			if (Math.hypot(at[1] - was[1], at[3] - was[3]) > 0.05) {
				const now = unit({ x: was[1], z: was[3] }, { x: at[1], z: at[3] });
				if (!way) {
					way = now;
					// The side of its track the town's middle is on is the side the camera keeps off.
					side = (f.x - at[1]) * -way.z + (f.z - at[3]) * way.x > 0 ? -1 : 1;
					Object.assign(eye, { x: at[1] - way.x * 1.0 - way.z * 1.25 * side, z: at[3] - way.z * 1.0 + way.x * 1.25 * side });
				}
				way = { x: lerp(way.x, now.x, 0.2), z: lerp(way.z, now.z, 0.2) };
				was = at;
			}
			if (!way) return;
			eye.x = lerp(eye.x, at[1] - way.x * 1.0 - way.z * 1.25 * side, 0.3);
			eye.z = lerp(eye.z, at[3] - way.z * 1.0 + way.x * 1.25 * side, 0.3);
			aim.x = lerp(aim.x, at[1] + way.x * 1.2, 0.3);
			aim.y = lerp(aim.y, at[2] * 0.8 + 0.3, 0.3);
			aim.z = lerp(aim.z, at[3] + way.z * 1.2, 0.3);
			await page.cam({ ...eye, y: Math.max(0.42, at[2] * 0.75 + 0.3), tx: aim.x, ty: aim.y, tz: aim.z, fov: 40 });
		};
		for (let n = 0; n < 4; n++) await page.run(0.05, track);
		const first = at[0] + 1 / 30;
		await page.record(dir, 5.0, track);
		mark(dir, { since: first, down: 16.4 - first });
		console.log(`  plane: begins ${first.toFixed(2)} s into the arrival`);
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
export const SITTINGS = [["eyes"], ["ring", "stand", "hunt", "tide"], ["dawn", "quay"], ["rail"], ["wreck", "lookup"], ["fin"], ["fight"], ["pod"], ["tech"], ["tow"], ["grow", "lights", "header", "night", "storm"], ["squall", "pass", "plane", "closing"], ["title"]];
/** Takes the cut does not use just now: made only when asked for by name (`capture.mjs oyster`). */
export const SPARE = [["oyster"], ["bench"], ["eyes", "watcher"]];
