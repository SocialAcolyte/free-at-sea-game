/**
 * How the game feels in the hand, measured: how soon the view answers a mouse, what a blow does to it, how evenly a
 * thumb's push walks, what a game pad's sticks and buttons do. Each says the number it found.
 */
import { atLeast, atMost, close, equal, falsy, less, more, truthy } from "../lib/expect.mjs";
import { sleep, walkway } from "../lib/game.mjs";

/** The player on the starter raft in Creative, in clear weather by day. */
const colonist = async (ctx, mode = "Creative") => {
	const game = await ctx.open();
	await game.begin({ mode, name: "Mara Voe" });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testGo("bench"), g.testStand(0, 0), g.testRun(0.3)]`);
	return game;
};
const middle = (game) => game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
/** Runs the game on frame by frame inside the page, in one go, reading `read` after each: the page's own frames do not come between. */
const frames = (game, setup, count, read) => game.call(`(() => { ${setup}; const rows = []; for (let k = 0; k < ${count}; k++) { g.testRun(1 / 60, 1 / 60); rows.push(${read}); } return rows; })()`);
const say = (ctx, what, numbers) => ctx.note(`${what}: ${JSON.stringify(numbers)}`);

export default [
	{
		name: "look",
		about: "Behind the eyes a click gives the view the mouse and its travel turns the head at once (a 300 px turn all there in one frame, where it took eight); keys and sticks still ease; a sheet gives the mouse back; a click under it still builds",
		query: { mouse: "held" },
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			// A turn of 300 px: how many frames until nine tenths of it is on the screen.
			const to90 = (rows) => rows.findIndex((v) => v >= 0.9 * rows.at(-1)) + 1;
			const eased = await frames(game, `g.testRun(0.5); const y0 = g.debug().camera.yaw; g.camera.turnBy(300, 0)`, 40, `g.debug().camera.yaw - y0`);
			const direct = await frames(game, `g.testRun(0.5); const y1 = g.debug().camera.yaw; g.camera.turnBy(300, 0, true)`, 40, `g.debug().camera.yaw - y1`);
			say(ctx, "frames to 90% of a 300 px turn", { keysAndSticks: to90(eased), mouse: to90(direct), was: 8 });
			equal(to90(direct), 1, "a mouse's turn is all there in the first frame");
			equal(to90(eased), 8, "a key's or a stick's turn still eases in");
			close(direct.at(-1), 1.8, 0.01, "and it is the same turn");

			const at = await middle(game);
			falsy(await game.dom(`document.pointerLockElement`), "the mouse is free to begin with");
			await game.page.click(at.x, at.y);
			await game.waitDom(`document.pointerLockElement === document.querySelector("canvas[data-tessellate]")`, { what: "the view to take the mouse on a click" });
			const yaw = await game.g(`d.camera.yaw`);
			await game.page.move(at.x + 100, at.y);
			await sleep(120);
			const turned = (await game.g(`d.camera.yaw`)) - yaw;
			say(ctx, "radians turned by 100 px of a held mouse, no button down", +turned.toFixed(3));
			close(turned, 100 * 0.45 * 0.006, 0.02, "the mouse's travel turns the head with no button held");

			// A click under it builds where the middle of the view points, as it always has: a deck, looked at out over the
			// starter raft's open side (its own deck is all taken).
			await game.call(`[g.testStand(0.125, -0.17), g.camera.face(-Math.PI / 2, 0.6), g.testRun(0.3), g.pickBlock(1)]`);
			const before = (await game.call(`g.testBlocks()`)).count;
			await game.page.click(at.x, at.y);
			await sleep(150);
			equal((await game.call(`g.testBlocks()`)).count, before + 1, "a click with the mouse held sets a part down");
			truthy(await game.dom(`document.pointerLockElement`), "and the view keeps the mouse");
			await game.call(`g.pickBlock(99)`);

			// Anything over the scene has the mouse back; so does the view from above.
			await game.page.press("p");
			await game.waitDom(`!document.pointerLockElement`, { what: "the Menu to give the mouse back" });
			await game.page.press("p");
			await game.waitDom(`!document.body.dataset.sheet`, { what: "the Menu to shut" });
			await game.page.click(at.x, at.y);
			await game.waitDom(`!!document.pointerLockElement`, { what: "the view to take the mouse again" });
			await game.call(`g.setAbove(true)`);
			await game.waitDom(`!document.pointerLockElement`, { what: "the view above to give the mouse back" });
			await game.call(`g.setAbove(false)`);

			// The setting: Drag leaves the mouse where it is.
			await game.page.press("p");
			await game.click(`[data-set="capture"]`);
			await game.waitText(`[data-set="capture"]`, /Drag/i);
			await game.page.press("p");
			await game.waitDom(`!document.body.dataset.sheet`, { what: "the Menu to shut" });
			await game.page.click(at.x, at.y);
			await sleep(250);
			falsy(await game.dom(`document.pointerLockElement`), "set to Drag, a click leaves the mouse free");
			const dragged = await game.g(`d.camera.yaw`);
			await game.page.drag(at.x, at.y, at.x + 100, at.y);
			await sleep(60);
			close((await game.g(`d.camera.yaw`)) - dragged, 100 * 0.006, 0.08, "and a drag turns the view, at once");
		},
	},
	{
		name: "knock",
		about: "One layer for what hits: a knock to the view that is gone in under a second and never moves the aim, a clean blow's hold of the clock, the red edge on a bite; none of the shake with motion reduced",
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			// The view given time to come round to the workbench it was turned to, and rest there: what moves it after is the knock.
			await game.call(`g.testRun(2)`);
			const rows = await frames(game, `g.camera.kick(0.9)`, 60, `(() => { const f = g.debug().feel; return [f.trauma, Math.hypot(f.shake.yaw, f.shake.pitch, f.shake.roll), g.debug().camera.yaw]; })()`);
			const gone = rows.findIndex((r) => r[0] === 0) / 60;
			const most = Math.max(...rows.map((r) => r[1]));
			say(ctx, "a knock of 0.9", { secondsUntilGone: +gone.toFixed(2), mostRadians: +most.toFixed(4), degrees: +((most * 180) / Math.PI).toFixed(2) });
			// A knock this heavy first holds the world for most of 80 ms (game/feel.ts `hitstop`), and the knock with it.
			close(gone, 0.6 + 0.076, 0.05, "it dies away at 1.5 a second, after the hold a heavy knock gives");
			more(most, 0.008, "it shows");
			less(most, 0.06, "and is no more than a few degrees");
			equal(new Set(rows.map((r) => r[2])).size, 1, "the heading aimed along is not moved by it");
			// A light knock is far less than its share: the square of it.
			const light = await frames(game, `g.camera.kick(0.3)`, 8, `(() => { const f = g.debug().feel; return Math.hypot(f.shake.yaw, f.shake.pitch, f.shake.roll); })()`);
			less(Math.max(...light), most / 4, "a light knock barely shows");
			await game.call(`g.testRun(1)`);

			// A hull's bump, a hard landing and a capsize each give one.
			await game.call(`[g.testGo("wreck"), g.testVessel("speedboat"), g.testRun(0.5)]`);
			await game.call(`g.testCapsize()`);
			more(await game.g(`d.feel.trauma`), 0.5, "going over is a hard knock");
			await game.call(`g.testRun(1.2)`);

			// With motion reduced the view takes no knock at all.
			await game.page.press("p");
			for (let n = 0; n < 3 && !/Reduced/i.test(await game.text(`[data-set="motion"]`)); n++) await game.click(`[data-set="motion"]`);
			await game.waitText(`[data-set="motion"]`, /Reduced/i);
			await game.page.press("p");
			await game.call(`[g.testRun(1), g.camera.kick(0.9)]`);
			equal(await game.g(`d.feel.trauma`), 0, "no knock with motion reduced");
		},
	},
	{
		name: "thumb",
		about: "The left stick on a phone walks as far as it is leaned: a half push holds one steady speed (it swung between 0.19 and 0.89 a second as pulsed keys), in the very direction pushed, and the outer fifth of the stick runs",
		query: { touch: "1" },
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			// A run is further in a second than the starter raft is wide: the thumb walks a walk laid with the kit, along it.
			const walk = await walkway(game);
			const pad = await game.dom(`(() => { const el = document.querySelector(".touch-pad .touch-ring"); const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 }; })()`);
			/** A thumb held at a share of the ring's radius for forty-six of the page's own frames: the speed over the later ones. */
			const push = async (fx, fy) => {
				await game.call(`[g.testStand(${walk.x} + 0.1, ${walk.z}), g.camera.face(0), g.testRun(0.3)]`);
				const rows = JSON.parse(
					await game.page.eval(
						`new Promise((done) => { const g = window.__game(); const rows = []; let n = 0; const t0 = performance.now(); const el = document.querySelector(".touch-pad"); const ev = (type, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, clientX: x, clientY: y, bubbles: true, pointerType: "touch", isPrimary: true })); ev("pointerdown", ${pad.x}, ${pad.y}); ev("pointermove", ${pad.x + pad.r * fx}, ${pad.y - pad.r * fy}); const tick = () => { const m = g.debug().me; rows.push([performance.now() - t0, m.x, m.z]); if (++n < 46) requestAnimationFrame(tick); else { ev("pointerup", ${pad.x}, ${pad.y}); done(JSON.stringify(rows)); } }; requestAnimationFrame(tick); })`,
					),
				);
				// Speeds over three frames at a time: one frame's length is not steady enough to measure a speed by.
				const speeds = [];
				for (let n = 22; n < 44; n += 3) speeds.push((Math.hypot(rows[n][1] - rows[n - 3][1], rows[n][2] - rows[n - 3][2]) / (rows[n][0] - rows[n - 3][0])) * 1000);
				const mean = speeds.reduce((a, b) => a + b, 0) / speeds.length;
				return {
					mean: +mean.toFixed(3),
					min: +Math.min(...speeds).toFixed(3),
					max: +Math.max(...speeds).toFixed(3),
					ripplePct: Math.round(((Math.max(...speeds) - Math.min(...speeds)) / mean) * 100),
					heading: +((Math.atan2(rows[43][2] - rows[19][2], rows[43][1] - rows[19][1]) * 180) / Math.PI).toFixed(1),
				};
			};
			const half = await push(0, 0.55);
			const most = await push(0, 0.75);
			const rim = await push(0, 0.9);
			const aside = await push(0.14, 0.72);
			say(ctx, "half push", { ...half, was: { min: 0.189, max: 0.889, ripplePct: 204 } });
			say(ctx, "three quarters", most);
			say(ctx, "at the rim", rim);
			say(ctx, "ten degrees off ahead", { ...aside, was: { heading: 0 } });
			// (Measured over the page's own frames, whose lengths are not even: a few tens of a percent is the measuring.)
			less(half.ripplePct, 45, "a half push holds one speed");
			more(half.mean, 0.15, "and it is a walk");
			less(half.mean, most.mean, "further out is faster");
			more(rim.mean, 1.2, "the outer band is a run");
			close(aside.heading, (Math.atan2(0.14, 0.72) * 180) / Math.PI, 2.5, "a thumb ten degrees off ahead walks ten degrees off ahead");
			await sleep(200);
			await game.call(`g.testRun(0.3)`);
			const still = await game.g(`[d.me.x, d.me.z]`);
			await sleep(200);
			const after = await game.g(`[d.me.x, d.me.z]`);
			less(Math.hypot(after[0] - still[0], after[1] - still[1]), 0.02, "let go, they stop");

			// What is heard as a knock is felt in the hand: a phone's buzz, each kind its own, and none with it turned off.
			await game.dom(`(() => { window.__buzz = []; navigator.vibrate = (pattern) => { window.__buzz.push(pattern); return true; }; })()`);
			await game.call(`[g.act("trawl"), g.testRun(0.1)]`);
			equal(await game.dom(`window.__buzz`), [[8, 50, 8]], "a refusal is two short ticks");
			await game.dom(`window.__ui.feel("bite")`);
			equal((await game.dom(`window.__buzz`)).at(-1), [70, 40, 110], "a bite is the heaviest");
			await game.dom(`(() => { window.__buzz.length = 0; document.querySelector("[data-menu-open]").click(); })()`);
			await game.click(`[data-set="haptics"]`);
			await game.waitText(`[data-set="haptics"]`, /Off/i);
			await game.dom(`document.querySelector("[data-pause] [data-sheet-close]").click()`);
			await game.call(`[g.act("trawl"), g.testRun(0.1)]`);
			equal(await game.dom(`window.__buzz`), [], "nothing is buzzed with it off");
		},
	},
	{
		name: "pad",
		about:
			"A game pad plays the game: the left stick walks by how far it is leaned, the right turns the view, the bumpers are Space and C, the face buttons do the first things the prompt line offers, the triggers are the throttle at a helm, Start is the Menu, and what is felt is rumbled",
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			// A pad the page can read: the standard one, its sticks and buttons set from here.
			await game.dom(
				`(() => { const pad = { connected: true, mapping: "standard", id: "Test pad", index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), rumbles: [], vibrationActuator: { playEffect: (type, params) => { pad.rumbles.push([type, params.duration, params.strongMagnitude]); return Promise.resolve("complete"); } } }; window.__pad = pad; navigator.getGamepads = () => [pad]; window.__press = (n, v = 1) => { pad.buttons[n] = { pressed: v > 0.5, value: v }; }; })()`,
			);
			const frame = () => sleep(80);
			// The left stick, half over: a steady walk, ahead, across the starter raft from its west rail.
			await game.call(`[g.testStand(-0.25, -0.06), g.camera.face(0), g.testRun(0.3)]`);
			const from = await game.g(`[d.me.x, d.me.z]`);
			await game.dom(`void (window.__pad.axes = [0, -0.5, 0, 0])`);
			await sleep(500);
			const to = await game.g(`[d.me.x, d.me.z]`);
			await game.dom(`void (window.__pad.axes = [0, 0, 0, 0])`);
			more(to[0] - from[0], 0.03, "the left stick walks them ahead");
			less(Math.abs(to[1] - from[1]), 0.02, "straight");
			// The right stick turns the view.
			const yaw = await game.g(`d.camera.yaw`);
			await game.dom(`void (window.__pad.axes = [0, 0, 0.9, 0])`);
			await sleep(400);
			await game.dom(`void (window.__pad.axes = [0, 0, 0, 0])`);
			await sleep(150);
			const turned = (await game.g(`d.camera.yaw`)) - yaw;
			say(ctx, "radians turned by the right stick in 0.4 s", +turned.toFixed(2));
			more(turned, 0.5, "the right stick turns the view");
			// Inside the stick's slack nothing moves.
			const rest = await game.g(`[d.me.x, d.me.z, d.camera.yaw]`);
			await game.dom(`void (window.__pad.axes = [0.1, -0.1, 0.1, 0.05])`);
			await sleep(250);
			await game.dom(`void (window.__pad.axes = [0, 0, 0, 0])`);
			const rested = await game.g(`[d.me.x, d.me.z, d.camera.yaw]`);
			less(Math.hypot(rested[0] - rest[0], rested[1] - rest[1]) + Math.abs(rested[2] - rest[2]), 0.01, "a stick at rest in its slack does nothing");

			// The face buttons are the prompts, in the order they are said.
			const acts = await game.dom(`window.__ui && [...document.querySelectorAll("[data-prompt] [data-act]")].map((b) => b.dataset.act)`);
			truthy(acts.length > 0, "there are prompts to press");
			// Start is the Menu.
			await game.dom(`window.__press(9)`);
			await game.waitDom(`document.body.dataset.sheet === "pause"`, { what: "Start to open the Menu" });
			await game.dom(`window.__press(9, 0)`);
			await frame();
			await game.dom(`window.__press(9)`);
			await game.waitDom(`!document.body.dataset.sheet`, { what: "Start to shut it" });
			await game.dom(`window.__press(9, 0)`);

			// At the tug: A boards (the first thing offered), the right trigger is ahead, the left astern.
			await game.call(`[g.testGo("wreck"), g.testRun(0.2)]`);
			await game.dom(`window.__press(7, 1)`);
			await sleep(900);
			const ahead = await game.g(`d.boat.speed`);
			await game.dom(`[window.__press(7, 0), window.__press(6, 1)]`);
			await sleep(1500);
			const astern = await game.g(`d.boat.speed`);
			await game.dom(`window.__press(6, 0)`);
			say(ctx, "the tug's way", { rightTrigger: +ahead.toFixed(2), thenLeftTrigger: +astern.toFixed(2) });
			more(ahead, 0.8, "the right trigger is ahead");
			less(astern, 0, "the left is astern");
			// The face buttons are the things the prompt line offers, in the order a phone shows them as words: here one of them is going over the side.
			await game.call(`g.testRun(2)`);
			const offered = await game.dom(`[...document.querySelectorAll("[data-prompt] [data-act]")].map((b) => b.dataset.act)`);
			truthy(offered.includes("jump"), `going over the side is offered at the helm (${offered})`);
			let went = false;
			for (const button of [0, 2, 1, 3]) {
				if (went) break;
				await game.dom(`window.__press(${button})`);
				await sleep(120);
				await game.dom(`window.__press(${button}, 0)`);
				await sleep(120);
				went = await game.g(`d.me.aboard < 0 || d.swimmer.moving`);
			}
			truthy(went, "a face button takes them over the side");
			await game.call(`g.testRun(1.5)`);

			// In the water the right bumper is Space (up) and the left C (down).
			const far = await game.g(`({ x: d.me.x + 6, z: d.me.z + 6 })`);
			await game.call(`[g.testSwimAt(${far.x}, 0, ${far.z}), g.testRun(0.5)]`);
			await game.dom(`window.__press(4)`);
			await sleep(900);
			const down = await game.g(`d.swimmer.depth`);
			await game.dom(`[window.__press(4, 0), window.__press(5)]`);
			await sleep(1600);
			const up = await game.g(`d.swimmer.depth`);
			await game.dom(`window.__press(5, 0)`);
			say(ctx, "depth", { afterLeftBumper: +down.toFixed(2), afterRightBumper: +up.toFixed(2) });
			more(down, 0.15, "the left bumper dives");
			less(up, down, "the right bumper comes up");

			// What is felt is rumbled: a plunge was, going in.
			const rumbles = await game.dom(`window.__pad.rumbles`);
			say(ctx, "rumbles", rumbles.length);
			truthy(rumbles.length > 0 && rumbles.every((r) => r[0] === "dual-rumble"), "the pad rumbled for what was felt");
			// And not with it turned off.
			await game.dom(`(() => { window.__pad.rumbles.length = 0; })()`);
			await game.page.press("p");
			await game.click(`[data-set="haptics"]`);
			await game.waitText(`[data-set="haptics"]`, /Off/i);
			await game.page.press("p");
			await game.call(`[g.act("jump"), g.testRun(0.2)]`);
			await game.dom(`window.__ui.feel("dock")`);
			equal((await game.dom(`window.__pad.rumbles`)).length, 0, "nothing is rumbled with it off");
		},
	},
	{
		name: "shark",
		about:
			"The counter is fair to the hand: a soft tick as the ring comes up and the bright one as the moment opens (it rang 3.5 s early); a press up to 0.2 s early is struck as it opens (it was a miss); a wasted blow costs 0.35 s, less than the moment (it cost 0.7); a clean blow holds the clock 60 to 90 ms; a bite reddens the edge",
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx, "Medium");
			// The first shark of a save only bumps: this is about the ones after it.
			await game.call(`g.testTaught()`);
			// With nothing in the bag a part cannot be paid for: the mark says so in red before any click does.
			const cell = (await game.call(`g.testBlocks()`)).at;
			if (await game.call(`g.pickBlock(1)`)) {
				await game.call(`[g.testAimAt(${cell[0] + 2}, 0, ${cell[2]}), g.testRun(0.2)]`);
				const mark = await game.call(`g.testGhost()`);
				say(ctx, "the mark for a part there is not the stuff for", mark);
				truthy(mark.red, "red where the part cannot be paid for");
				equal(mark.why, "short", "and it knows why");
				await game.call(`[g.testAimAt(null), g.pickBlock(99), g.testRun(0.1)]`);
			}
			const far = await game.g(`({ x: d.me.x + 8, z: d.me.z + 8 })`);
			await game.call(`[g.testSwimAt(${far.x}, 0, ${far.z}), g.swim(1), g.testRun(1.5), g.swim(0)]`);
			const out = await game.call(`(() => {
				g.testShark();
				const out = {};
				const step = () => { g.testRun(1 / 60, 1 / 60); return g.debug(); };
				const until = (ok, most = 60 * 60) => { let d = g.debug(); for (let k = 0; k < most && !ok(d); k++) d = step(); return d; };
				// The ring comes up: the soft tick, and not the bright one.
				let d = until((d) => d.fight.cue);
				out.ringUp = { tells: d.fight.tells, rings: d.fight.rings, opensIn: d.fight.cue && d.fight.cue.opens };
				// A blow far too soon: the arm is out of place, for less than the moment lasts.
				g.act("counter");
				out.missLock = g.debug().fight.locked;
				// 0.15 s before the moment (and before the grace it always had): kept, and struck as it opens.
				d = until((d) => d.fight.cue && d.fight.cue.opens <= 0.08 + 0.15);
				out.pressedEarlyBy = d.fight.cue && d.fight.cue.opens;
				g.act("counter");
				d = g.debug();
				out.early = { kept: d.fight.early, locked: d.fight.locked, hits: d.fight.hits, mode: d.shark.mode };
				d = until((d) => d.fight.hits > 0 || !d.fight.cue || d.body.fading, 120);
				out.afterEarly = { hits: d.fight.hits, rings: d.fight.rings, rangLate: d.fight.rangLate, fading: d.body.fading };
				// It comes again: this time the blow is put well into the moment, a clean one.
				d = until((d) => d.fight.cue && d.shark.mode === "charge" && d.fight.cue.opens < 0 && -d.fight.cue.opens > 0.5 * (d.fight.cue.closes - d.fight.cue.opens), 60 * 30);
				out.second = { tells: d.fight.tells, rings: d.fight.rings, rangLate: d.fight.rangLate, cue: d.fight.cue };
				const hits = d.fight.hits;
				const t0 = g.testClock().time;
				g.act("counter");
				d = g.debug();
				out.clean = { hits: d.fight.hits - hits, trauma: d.feel.trauma, hitstop: d.feel.hitstop, pace: g.pace() };
				let held = 0;
				while (g.debug().feel.hitstop > 0 && held < 1) { g.testRun(1 / 60, 1 / 60); held += 1 / 60; }
				out.clean.held = held;
				out.clean.ran = g.testClock().time - t0;
				g.testRun(0.1, 1 / 60);
				out.clean.after = g.testClock().time - t0 - out.clean.ran;
				return out;
			})()`);
			say(ctx, "the ring comes up", out.ringUp);
			say(ctx, "a blow far too soon locks the arm for", { seconds: +out.missLock.toFixed(2), was: 0.7, theMomentIs: 0.65 });
			say(ctx, "a blow 0.15 s early", { ...out.early, then: out.afterEarly, was: "Too soon, and the arm locked through the moment" });
			say(ctx, "a clean blow", out.clean);
			equal(out.ringUp.tells, 1, "a soft tick as the ring comes up");
			equal(out.ringUp.rings, 0, "and the bright one is kept back");
			more(out.ringUp.opensIn, 1, "the moment is still seconds off");
			close(out.missLock, 0.35, 0.02, "a wasted blow costs 0.35 s");
			truthy(out.early.kept, "a press a moment early is kept");
			equal(out.early.locked, 0, "and does not lock the arm");
			more(out.afterEarly.hits, 0, "it is struck as the moment opens");
			falsy(out.afterEarly.fading, "and they are not bitten for it");
			atLeast(out.second.rings, 1, "the bright tick comes");
			less(out.second.rangLate, 0.05, "as the moment opens, to the frame");
			equal(out.second.tells, 2, "after the soft one for the ring, each time it comes");
			equal(out.clean.hits, 1, "a blow well into the moment is a clean one");
			more(out.clean.trauma, 0.4, "it knocks the view");
			close(out.clean.pace, 0.05, 0.001, "the sea's animals are held with the clock");
			atLeast(out.clean.held, 0.06, "the clock is held at least 60 ms");
			atMost(out.clean.held, 0.095, "and no more than 90");
			less(out.clean.ran, 0.012, "through it the game all but stands");
			close(out.clean.after, 0.1, 0.02, "and then runs on as it did");

			// The third time it is let come: the bite reddens the edge of the view, once, before the dark.
			await game.call(`(() => { for (let k = 0; k < 60 * 40 && !g.debug().body.fading; k++) g.testRun(1 / 60, 1 / 60); })()`);
			truthy(await game.g(`d.body.fading`), "let come, it bites");
			await game.waitDom(`document.querySelector(".hurt")?.dataset.count === "1"`, { what: "the red edge on a bite" });
			await game.page.screenshot("test-results/shots/feel-bite.png");
		},
	},
	{
		name: "moves",
		about:
			"The body keeps what it had: a drop of a storey is a short fall with a give at the knees (it was one frame); a vault begins with a crouch and carries seven tenths of the run into the water (it left at 0.5 whatever the run); a boat jumped from carries her way on (she stopped dead); a key pressed in the last quarter second of a vault is done on landing (it was dropped)",
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			// Clear of the starter raft, to its west (the vault below goes over its east rail): a stair up to a landing a storey over the deck, and off its end onto floor a storey down.
			const at = (await game.call(`g.testBlocks()`)).at;
			const O = -24;
			const put = (x, y, z, id, turn = 0) => game.call(`g.testBlock(${at[0] + O + x}, ${y}, ${at[2] + z}, "${id}", ${turn}, 0)`);
			for (const x of [0, 1, 2]) await put(x, 0, 0, "floor");
			await put(3, 0, 0, "stair", 1);
			for (const x of [4, 5]) await put(x, 1, 0, "floor");
			for (const x of [6, 7, 8]) await put(x, 0, 0, "floor");
			const home = await game.call(`(g.testStand(0, 0), { x: g.debug().me.x, z: g.debug().me.z })`);
			const start = (await game.call(`g.testCellAt([${at[0] + O}, 0, ${at[2]}])`)).middle;
			await game.call(`[g.testStand(${start.x - home.x}, ${start.z - home.z}), g.testRun(0.2)]`);
			// Each frame: the feet's height, how far the eye is from where the feet have it, and whether they are in the water.
			const walk = await game.call(
				`(() => { g.camera.face(0); g.testRun(0.2); const rows = []; g.testDrive(0, 0.7); for (let k = 0; k < 170; k++) { g.testRun(1 / 60, 1 / 60); const d = g.debug(); rows.push([d.me.y, d.feel.eyeLag, d.swimmer.wet ? 1 : 0]); } g.testDrive(null); return rows; })()`,
			);
			const eye = walk.map((r) => r[0] + r[1]);
			const moved = eye.map((y, n) => (n ? y - eye[n - 1] : 0));
			const feet = walk.map((r, n) => (n ? r[0] - walk[n - 1][0] : 0));
			const fell = feet.indexOf(Math.min(...feet));
			const after = walk.slice(fell, fell + 60).map((r) => r[1]);
			const lowest = after.indexOf(Math.min(...after));
			const settled = after.findIndex((lag, n) => n > lowest && lag > -0.002);
			const drop = {
				feetDropInOneFrame: +Math.min(...feet).toFixed(3),
				eyeDropInOneFrame: +Math.min(...moved).toFixed(3),
				eyeRiseInOneFrame: +Math.max(...moved).toFixed(3),
				dipBelowStanding: +Math.min(...after).toFixed(3),
				secondsToFall: +(after.findIndex((lag) => lag <= 0) / 60).toFixed(2),
				secondsToSettle: +(settled / 60).toFixed(2),
				was: { eyeDropInOneFrame: -0.252 },
			};
			say(ctx, "off a landing a storey up", drop);
			equal(Math.max(...walk.map((r) => r[2])), 0, "they stayed on the build");
			less(drop.feetDropInOneFrame, -0.2, "the feet are down a storey at once");
			more(drop.eyeDropInOneFrame, -0.06, "the eye falls there over several frames");
			less(drop.eyeRiseInOneFrame, 0.05, "and climbs without a jolt");
			atLeast(drop.secondsToFall, 0.15, "the fall takes a moment");
			atMost(drop.secondsToFall, 0.26, "a short one");
			less(drop.dipBelowStanding, -0.004, "it gives at the knees on landing");
			more(drop.dipBelowStanding, -0.03, "a little");
			less(drop.secondsToSettle, 0.65, "and is standing again soon after");

			// A vault at a run: the crouch, and the run carried into the water.
			const vault = (press) =>
				game.call(
					`(() => { g.testGo("bench"); g.testStand(0, 0); g.camera.face(0); g.testRun(0.3); g.testDrive(0, 1); const rows = []; let t = 0, started = -1, ended = -1, pressed = null; const tool = g.debug().feel.tool; for (let k = 0; k < 360; k++) { g.testRun(1 / 60, 1 / 60); t += 1 / 60; const d = g.debug(); if (started < 0 && d.swimmer.moving) started = t; if (started >= 0 && ended < 0 && !d.swimmer.moving) ended = t; if (started >= 0 && pressed === null && ended < 0 && t - started >= ${press ?? 99}) { g.act("tool"); pressed = t - started; } rows.push([t, d.me.x, d.me.z, d.swimmer.eye.x, d.swimmer.eye.y, d.swimmer.eye.z]); if (ended > 0 && t > ended + 0.6) break; } g.testDrive(null); return { started, ended, rows, pressed, tool, toolAfter: g.debug().feel.tool }; })()`,
				);
			const first = await vault(null);
			more(first.started, 0, "they went over the rail at a run");
			const r = first.rows;
			const [i0, i1] = [r.findIndex((x) => x[0] >= first.started), r.findIndex((x) => x[0] >= first.ended)];
			const eyeSpeed = (n) => Math.hypot(r[n][3] - r[n - 1][3], r[n][5] - r[n - 1][5]) * 60;
			const bodySpeed = (n) => Math.hypot(r[n][1] - r[n - 1][1], r[n][2] - r[n - 1][2]) * 60;
			const crouch = Math.min(...r.slice(i0, i0 + 8).map((x) => x[4])) - r[i0 - 1][4];
			const speeds = { before: +bodySpeed(i0 - 2).toFixed(2), inTheArc: +eyeSpeed(Math.round((i0 + i1) / 2) + 2).toFixed(2), justAfter: +bodySpeed(i1 + 3).toFixed(2), was: { before: 1.5, during: 0.98, justAfter: 0.78 } };
			say(ctx, "a vault at a run", { ...speeds, crouchDip: +crouch.toFixed(3), seconds: +(first.ended - first.started).toFixed(2) });
			less(crouch, -0.015, "it begins with a crouch");
			more(speeds.justAfter, 0.9, "most of the run goes into the water with them");
			less(speeds.justAfter, speeds.before, "and not more than they had");
			equal(first.toolAfter, first.tool, "nothing pressed, nothing done");
			// A key in the last quarter second is done on landing; one before that is let go.
			const late = await vault(0.4);
			const early = await vault(0.15);
			say(ctx, "Q pressed during the vault", { lastQuarterSecond: `${late.tool} to ${late.toolAfter}`, earlier: `${early.tool} to ${early.toolAfter}`, was: "dropped both times" });
			truthy(late.toolAfter !== late.tool, "pressed 0.15 s before landing, it is done on landing");
			equal(early.toolAfter, early.tool, "pressed 0.4 s before, it is not");

			// Off a boat at speed: she carries on, and so do they.
			// The skiff flat out: electric now, she makes 2.9 units a second at her best (it was a petrol skiff's 3.6 at the cruise).
			await game.call(`[g.testGo("wreck"), g.testVessel("skiff"), g.setAbove(false), g.testDrive(0, 1), g.testRun(4, 1 / 60)]`);
			const boat = await game.call(
				`(() => { const b0 = g.debug().boat; g.testDrive(null); g.act("jump"); const rows = []; let landed = -1; for (let k = 0; k < 240; k++) { g.testRun(1 / 60, 1 / 60); const d = g.debug(); const t = d.tugs[0]; if (landed < 0 && !d.swimmer.moving) landed = k; rows.push([t.x, t.z, t.speed, d.me.x, d.me.z]); } return { speed: b0.speed, landed, rows }; })()`,
			);
			const b = boat.rows;
			const ran = Math.hypot(b.at(-1)[0] - b[0][0], b.at(-1)[1] - b[0][1]);
			const swum = Math.hypot(b[boat.landed + 3][3] - b[boat.landed + 2][3], b[boat.landed + 3][4] - b[boat.landed + 2][4]) * 60;
			say(ctx, "jumped from a skiff", {
				boatSpeed: +boat.speed.toFixed(2),
				boatSpeedHalfSecondOn: +b[30][2].toFixed(2),
				boatRanOn: +ran.toFixed(2),
				swimmerSpeedOnLanding: +swum.toFixed(2),
				was: { boatSpeedAfter: 0, boatRanOn: 0, swimmerSpeedOnLanding: 0.5 },
			});
			more(boat.speed, 2.6, "the skiff was under way");
			more(b[30][2], 0.5 * boat.speed, "half a second on she still has most of her way");
			more(ran, 3, "she runs on");
			less(Math.abs(b.at(-1)[2]), 0.6, "and loses it, as a boat does with the engine stopped");
			more(swum, 1.2, "they go in with her way on them");
			atMost(swum, 2.6, "though not all of it");
		},
	},
	{
		name: "chase",
		about:
			"Over a boat the view keeps up and looks ahead of her (it trailed 2.3 units behind the tug and 4 behind the speedboat), the lens opens 6 to 10 degrees with speed, the change between the eyes and above is a move of 0.4 s and not a cut, the eyes draw no further than 1500; and each boat answers as itself (all took 2.5 s to gather way)",
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			const ride = async (id) => {
				equal(await game.call(`[g.testGo("wreck"), g.testVessel("${id}"), g.setAbove(true), g.testDrive(0, 0), g.testRun(1)][1]`), id, `the ${id} is theirs`);
				const rows = await frames(game, `g.testDrive(0, 1)`, 60 * 9, `(() => { const d = g.debug(); const b = d.boat; const c = d.feel.centre; return [b.speed, (c.x - b.x) * Math.cos(b.heading) + (c.z - b.z) * Math.sin(b.heading), d.feel.widen]; })()`);
				await game.call(`g.testDrive(null)`);
				const top = Math.max(...rows.map((r) => r[0]));
				return {
					top: +top.toFixed(2),
					secondsTo90: +((rows.findIndex((r) => r[0] >= 0.9 * top) + 1) / 60).toFixed(2),
					viewAheadOfHer: +rows.at(-1)[1].toFixed(2),
					leastAhead: +Math.min(...rows.map((r) => r[1])).toFixed(2),
					lensOpenBy: +rows.at(-1)[2].toFixed(1),
				};
			};
			const tug = await ride("tug");
			const fast = await ride("speedboat");
			const ski = await ride("jetski");
			// The seaplane, gathering way on her floats: five times the tug's pace by the end of it, and the view still with her.
			const plane = await ride("plane");
			say(ctx, "seaplane flat out, on the water", plane);
			say(ctx, "tug flat out", { ...tug, was: { viewAheadOfHer: -2.3, secondsTo90: 2.5, lensOpenBy: 0 } });
			say(ctx, "speedboat flat out", { ...fast, was: { viewAheadOfHer: -4, secondsTo90: 2.5, lensOpenBy: 0 } });
			say(ctx, "jet ski flat out", { ...ski, was: { secondsTo90: 2.5 } });
			more(tug.viewAheadOfHer, 0.8, "the view is ahead of the tug, where she is going");
			more(fast.viewAheadOfHer, 1.2, "and of the speedboat");
			more(tug.leastAhead, -0.6, "and at no time trails far behind");
			more(fast.leastAhead, -0.6, "either of them");
			atLeast(tug.lensOpenBy, 5.5, "the lens opens about six degrees for the tug");
			atMost(tug.lensOpenBy, 7.5, "and no more");
			atLeast(fast.lensOpenBy, 9, "and ten for the speedboat");
			atMost(fast.lensOpenBy, 10.01, "at most");
			more(plane.top, 12, "the seaplane is far the fastest");
			more(plane.viewAheadOfHer, 0.8, "the view is ahead of the seaplane too");
			more(plane.leastAhead, -0.6, "and never trails her");
			atMost(plane.lensOpenBy, 10.01, "with the lens as wide as it goes, and no wider");
			atLeast(plane.lensOpenBy, 9, "wide open");
			less(ski.secondsTo90, 1.6, "a jet ski is at speed in a second or so");
			more(tug.secondsTo90, 3.4, "a tug takes her time");

			// Between the eyes and above: a move, not a cut. The camera itself, over the page's own frames.
			await game.call(`[g.testDrive(null), g.testGo("bench"), g.testStand(0, 0), g.setAbove(false), g.testRun(0.5)]`);
			await sleep(700);
			const cut = (on) =>
				game.page
					.eval(
						`new Promise((done) => { const g = window.__game(); const cam = window.__scene.camera; const rows = []; let n = 0; const t0 = performance.now(); const tick = () => { rows.push([performance.now() - t0, cam.position.x, cam.position.y, cam.position.z, cam.fov, cam.near, cam.far]); if (n === 2) g.setAbove(${on}); if (++n < 60) requestAnimationFrame(tick); else done(JSON.stringify(rows)); }; requestAnimationFrame(tick); })`,
					)
					.then(JSON.parse);
			const measure = (rows) => {
				const jumps = rows.map((r, n) => (n ? Math.hypot(r[1] - rows[n - 1][1], r[2] - rows[n - 1][2], r[3] - rows[n - 1][3]) : 0));
				const whole = Math.hypot(rows.at(-1)[1] - rows[0][1], rows.at(-1)[2] - rows[0][2], rows.at(-1)[3] - rows[0][3]);
				const begun = jumps.findIndex((j) => j > 0.002 * whole);
				const done = rows.findIndex((r, n) => n > begun && Math.hypot(r[1] - rows.at(-1)[1], r[2] - rows.at(-1)[2], r[3] - rows.at(-1)[3]) < 0.03 * whole);
				return { whole: +whole.toFixed(2), mostInOneFrameShare: +(Math.max(...jumps) / whole).toFixed(3), seconds: +((rows[done][0] - rows[begun - 1][0]) / 1000).toFixed(2) };
			};
			const up = await cut(true);
			const lifted = measure(up);
			await sleep(1500);
			const lens = await game.dom(`({ fov: window.__scene.camera.fov, near: window.__scene.camera.near, far: window.__scene.camera.far })`);
			const down = await cut(false);
			const lowered = measure(down);
			await sleep(600);
			const eyes = await game.dom(`({ fov: window.__scene.camera.fov, near: window.__scene.camera.near, far: window.__scene.camera.far })`);
			say(ctx, "eyes to above", { ...lifted, was: { mostInOneFrameShare: 1 } });
			say(ctx, "above to eyes", lowered);
			say(ctx, "the lens", { above: lens, eyes, was: { eyesFar: 4000 } });
			less(lifted.mostInOneFrameShare, 0.2, "no frame takes the view a fifth of the way up");
			less(lowered.mostInOneFrameShare, 0.2, "nor of the way back");
			for (const [name, got] of [
				["up", lifted],
				["down", lowered],
			]) {
				atLeast(got.seconds, 0.25, `the move ${name} takes a moment`);
				atMost(got.seconds, 0.6, `and is over in about 0.4 s`);
			}
			equal(eyes, { fov: 68, near: 0.025, far: 1500 }, "behind the eyes the view draws to 1500 and no further");
			equal(lens, { fov: 40, near: 0.5, far: 4000 }, "above it is the lens it always was");
		},
	},
	{
		name: "build",
		about: "The mark that shows where a part would go says so before any click: red where the place is taken or they stand in it or there is not the stuff, sliding from cell to cell (it jumped); and the button held lays a row as the view is swept",
		query: { mouse: "held" },
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			const at = (await game.call(`g.testBlocks()`)).at;
			await game.call(`[g.pickBlock(1), g.testAimAt(${at[0] + 2}, 0, ${at[2]}), g.testRun(0.3)]`);
			const free = await game.call(`g.testGhost()`);
			truthy(free.shown, "the mark is up");
			falsy(free.red, `it is not red where the part can go (${free.why})`);
			// The place taken: red, before a click.
			await game.call(`[g.act("place"), g.testRun(0.2)]`);
			const count = (await game.call(`g.testBlocks()`)).count;
			const taken = await game.call(`g.testGhost()`);
			say(ctx, "the mark over a place that is taken", taken);
			truthy(taken.red, "red where the place is taken");
			equal(taken.why, "taken", "and it knows why");
			await game.call(`[g.act("place"), g.testRun(0.1)]`);
			equal((await game.call(`g.testBlocks()`)).count, count, "a click there builds nothing, as before");
			// Where they stand: red.
			await game.call(`[g.pickBlock(2), g.testRun(0.05)]`);
			const kind = (await game.call(`g.testBlocks()`)).building;
			await game.call(`[g.testAimAt(${at[0]}, ${at[1]}, ${at[2]}), g.testRun(0.2)]`);
			const own = await game.call(`g.testGhost()`);
			say(ctx, `the mark for a ${kind} in the cell they stand in`, own);
			// It slides from cell to cell.
			await game.call(`[g.pickBlock(1), g.testAimAt(${at[0] + 2}, 0, ${at[2] + 2}), g.testRun(0.4)]`);
			const from = await game.call(`g.testGhost()`);
			const slide = await frames(game, `g.testAimAt(${at[0] + 3}, 0, ${at[2] + 2})`, 20, `g.testGhost().x`);
			const whole = slide.at(-1) - from.x;
			const firstFrame = (slide[0] - from.x) / whole;
			const there = (slide.findIndex((x) => Math.abs(x - slide.at(-1)) < 0.03 * Math.abs(whole)) + 1) / 60;
			say(ctx, "the mark going to the next cell", { cell: +whole.toFixed(3), shareInFirstFrame: +firstFrame.toFixed(2), secondsToArrive: +there.toFixed(2), was: { shareInFirstFrame: 1 } });
			more(Math.abs(whole), 0.1, "it went to the next cell");
			less(firstFrame, 0.5, "not all in one frame");
			more(firstFrame, 0.2, "but quickly");
			less(there, 0.2, "and is there in under a fifth of a second");
			await game.call(`g.testAimAt(null)`);

			// The button held and the view swept: a row, laid out along the starter raft's open side from a step in from it,
			// looking out over it. With the mouse held by the view, as it is played.
			await game.call(`[g.pickBlock(99), g.testStand(0.125, -0.0625), g.camera.face(-Math.PI / 2 - 0.35, 0.5), g.testRun(0.6)]`);
			const mid = await middle(game);
			await game.page.click(mid.x, mid.y);
			await game.waitDom(`!!document.pointerLockElement`, { what: "the view to take the mouse" });
			await game.call(`[g.pickBlock(1), g.testRun(0.2)]`);
			await sleep(200);
			const before = (await game.call(`g.testBlocks()`)).count;
			const mouse = (type, x, extra = {}) => game.page.send("Input.dispatchMouseEvent", { type, x, y: mid.y, ...extra });
			await mouse("mousePressed", mid.x, { button: "left", buttons: 1, clickCount: 1 });
			await sleep(400);
			const one = (await game.call(`g.testBlocks()`)).count;
			for (let n = 1; n <= 12; n++) {
				await mouse("mouseMoved", mid.x + n * 22, { button: "left", buttons: 1 });
				await sleep(140);
			}
			await mouse("mouseReleased", mid.x + 12 * 22, { button: "left", clickCount: 1 });
			await sleep(200);
			const after = (await game.call(`g.testBlocks()`)).count;
			say(ctx, "parts laid in one press", { held: one - before, thenSwept: after - before, was: "one a click" });
			atLeast(one - before, 1, "held a moment, a part goes down");
			atLeast(after - before, 3, "swept, a row of them");
			await sleep(300);
			equal((await game.call(`g.testBlocks()`)).count, after, "and letting go builds no more");
			// Held still, it lays one and no more.
			const freeSpot = async () => {
				// At the open side, looking out over it: at the water past the edge, or past the row just laid.
				for (const [x, pitch] of [
					[-0.125, 0.75],
					[0.125, 0.75],
					[-0.125, 0.5],
					[0.125, 0.5],
					[0, 0.5],
				]) {
					// The view is given the time to come round and rest there: the cell the hand is on is the one it ends on.
					await game.call(`[g.testStand(${x}, -0.17), g.camera.face(-Math.PI / 2, ${pitch}), g.testRun(0.6)]`);
					await sleep(250);
					const mark = await game.call(`g.testGhost()`);
					if (mark.shown && !mark.red) return;
				}
				throw new Error("nowhere free to build in reach");
			};
			await freeSpot();
			const still = (await game.call(`g.testBlocks()`)).count;
			await mouse("mousePressed", mid.x, { button: "left", buttons: 1, clickCount: 1 });
			await sleep(900);
			await mouse("mouseReleased", mid.x, { button: "left", clickCount: 1 });
			await sleep(150);
			equal((await game.call(`g.testBlocks()`)).count, still + 1, "held still, one part and no more");
			// A quick click is still one part.
			await freeSpot();
			const quick = (await game.call(`g.testBlocks()`)).count;
			await game.page.click(mid.x, mid.y);
			await game.waitFor(`g.testBlocks().count === ${quick + 1}`, { timeout: 4000, what: "a click to set one part down, as before" });
			await sleep(300);
			equal((await game.call(`g.testBlocks()`)).count, quick + 1, "one part, and no more");
		},
	},
	{
		name: "grace",
		about:
			"Forgiving where it should be (game/feel.ts): Jump pressed a moment before the edge is reached is done when it is, and a moment after stepping back from it still goes over (both were refused); a heavy knock holds the world as a clean blow does; a code typed at the Menu is done and marks the world; the pilot's sequence brings a word from the sea; nobody is rubber-banded outside a race",
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			// A deck wide enough that its middle is out of a vault's reach of any edge (the starter raft is all within it), clear of the raft to its west.
			const at = (await game.call(`g.testBlocks()`)).at;
			const O = -26;
			await game.call(`(() => { for (let x = 0; x < 12; x++) for (let z = -6; z <= 6; z++) g.testBlock(${at[0] + O} + x, 0, ${at[2]} + z, "floor", 0, 0); })()`);
			const home = await game.call(`(g.testStand(0, 0), { x: g.debug().me.x, z: g.debug().me.z })`);
			const middle = (await game.call(`g.testCellAt([${at[0] + O + 6}, 0, ${at[2]}])`)).middle;
			const stand = `g.testStand(${middle.x - home.x}, ${middle.z - home.z}); g.camera.face(0);`;
			equal(await game.call(`(() => { ${stand} g.testRun(0.3); return g.testEdge().edge; })()`), null, "the deck's middle is no edge");
			// Walking (not running) from the middle of the deck to its edge, Jump pressed at frame `press` (-1: never).
			const walk = (press) =>
				game.call(
					`(() => { ${stand} g.testRun(0.4); g.testDrive(0, 0.5); let first = -1, went = -1; for (let k = 0; k < 600; k++) { if (k === ${press}) g.act("jump"); g.testRun(1 / 60, 1 / 60); const d = g.debug(); if (first < 0 && g.testEdge().edge) first = k; if (went < 0 && d.swimmer.moving) went = k; if (went >= 0 || (first >= 0 && k > first + 40)) break; } g.testDrive(null); g.testRun(1.2); return { first, went }; })()`,
				);
			const plain = await walk(-1);
			more(plain.first, 10, "the edge is a walk away from the middle");
			equal(plain.went, -1, "walking up to the edge does not go over it");
			const early = await walk(plain.first - 6);
			const tooEarly = await walk(Math.max(0, plain.first - 40));
			say(ctx, "Jump pressed before the edge", { edgeAtFrame: plain.first, pressed6FramesEarlyWentAt: early.went, pressed40FramesEarlyWentAt: tooEarly.went, was: "refused both times" });
			truthy(early.went >= plain.first - 6 && early.went <= plain.first + 2, "pressed a tenth of a second early, it is done as the edge is reached");
			equal(tooEarly.went, -1, "pressed two thirds of a second early, it is refused");

			// At the rail, then stepping back from it: Jump pressed `after` frames after the edge has gone from in front of them.
			const back = (after) =>
				game.call(
					`(() => { ${stand} g.testRun(0.4); g.testDrive(0, 0.5); for (let k = 0; k < 600 && !g.testEdge().edge; k++) g.testRun(1 / 60, 1 / 60); g.testRun(0.2); g.testDrive(0, -0.5); let gone = -1, went = -1; for (let k = 0; k < 120; k++) { g.testRun(1 / 60, 1 / 60); if (gone < 0 && !g.testEdge().edge) gone = k; if (gone >= 0 && k === gone + ${after}) g.act("jump"); if (went < 0 && g.debug().swimmer.moving) went = k; if (went >= 0) break; } g.testDrive(null); g.testRun(1.2); return { gone, went }; })()`,
				);
			const soon = await back(4);
			const late = await back(30);
			say(ctx, "Jump pressed after stepping back", { fourFramesAfter: soon, thirtyFramesAfter: late, was: "refused both times" });
			truthy(soon.gone >= 0 && soon.went >= 0, "a fifteenth of a second after stepping back, it still goes over");
			equal(late.went, -1, "half a second after, it does not");

			// A heavy knock holds the world for a moment; a light one does not.
			// Read in the same call: the page's own frames would use the hold up before a second call.
			const heavy = await game.call(`(() => { g.testRun(1); g.camera.kick(0.9); g.testRun(1 / 60, 1 / 60); return g.debug().feel.hitstop; })()`);
			const light = await game.call(`(() => { g.testRun(1.5); g.camera.kick(0.2); g.testRun(1 / 60, 1 / 60); return g.debug().feel.hitstop; })()`);
			say(ctx, "the hold after a knock", { heavy: +heavy.toFixed(3), light });
			more(heavy, 0.03, "a heavy knock holds the world");
			equal(light, 0, "a light one does not");

			// No race: nobody is given more or less way.
			equal(await game.call(`g.banded()`), 1, "outside a race the craft is given its own way");

			// A code typed at the Menu, after ~.
			await game.call(`g.testBody({ lives: 1 })`);
			await game.page.press("~");
			await game.waitDom(`document.activeElement === document.querySelector("[data-code]")`, { what: "the code line to take the keys" });
			await game.dom(`(() => { const f = document.querySelector("[data-code]"); f.value = "mended"; f.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); })()`);
			more(await game.g(`d.body.lives`), 1, "MENDED gives the lives back");
			truthy(await game.call(`g.cheated()`), "and marks the world as one a code was used in");
			truthy(/marked/i.test(await game.text("[data-code-said]")), "the Menu says so");
			await game.dom(`(() => { const f = document.querySelector("[data-code]"); f.value = "no such thing"; f.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); })()`);
			truthy(/no such code/i.test(await game.text("[data-code-said]")), "anything else is no code");
			await game.dom(`(() => { const f = document.querySelector("[data-code]"); f.value = "midnight"; f.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); })()`);
			more(await game.call(`g.testClock().cycle`), 0.72, "MIDNIGHT puts the hour in the night");
			await game.dom(`document.querySelector("[data-code]").blur()`);
			await game.page.press("Escape");

			// The pilot's sequence, typed at play.
			for (const key of ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"]) await game.page.press(key, 20);
			await game.waitText("[data-news]", /fair winds/i);
			truthy(true, "the pilot's sequence brings a word from the sea");
		},
	},
];
