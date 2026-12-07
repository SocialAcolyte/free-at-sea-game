/**
 * The telescope (telescope.ts): in the hand it is raised to the eye by a held key, the mouse's right button or a
 * tapped word, drawn out on the way; there the eye's own view is narrowed by its strength and masked to the
 * eyepiece's round, the rest of the page put by, and what is at the middle of the round is named under it. An animal
 * at the surface looked at through it goes into the field guide from far further off than the bare eye enters one;
 * under the water it comes down; its key can be changed like any other; and the others see it held and raised.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { close, equal, falsy, includes, less, matches, more, truthy } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

const SHOTS = "test-results/shots";
/** A picture of the page; copied as well to `TELESCOPE_SHOTS`, when a run is asked to put them somewhere. */
const shot = async (game, name) => {
	const file = `${SHOTS}/${name}.png`;
	await game.page.screenshot(file);
	if (process.env.TELESCOPE_SHOTS) {
		mkdirSync(process.env.TELESCOPE_SHOTS, { recursive: true });
		copyFileSync(file, join(process.env.TELESCOPE_SHOTS, `${name}.png`));
	}
};
/** The eye's own field of view, degrees, and through the telescope at `power` times. */
const EYE = 68;
const through = (power) => (2 * Math.atan(Math.tan((EYE * Math.PI) / 360) / power) * 180) / Math.PI;

/** A Creative Colonist on the quay at midday in clear weather, the opening put away. */
const colonist = async (ctx, map) => {
	const game = await ctx.open();
	if (map) await game.choose("maps", map);
	await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
	await game.call(`g.testOpening(true)`);
	await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(1)]`);
	await sleep(400);
	return game;
};
const scope = (game) => game.g(`d.telescope`);
const atEye = (game) => game.waitFor(`d.telescope.closed >= 1 && d.telescope.times > 3.9 && !d.telescope.handShown`, { what: "the telescope to be at the eye" });
const down = (game) => game.waitFor(`d.telescope.up === 0 && d.telescope.times === 1 && d.telescope.closed === 0`, { what: "the telescope to be down" });
/** Turns the eyes onto a point of the scene. */
const face = async (game, x, y, z) => {
	const eye = await game.g(`d.camera`);
	const [dx, dy, dz] = [x - eye.x, y - eye.y, z - eye.z];
	await game.call(`g.testTip(${Math.atan2(dz, dx)}, ${Math.atan2(-dy, Math.hypot(dx, dz))})`);
	await sleep(250);
};
/**
 * The page as it is drawn now, read back: for each `[x, y, w, h]` in CSS pixels, an 8 by 8 grid of its mean colours.
 * The picture is taken by the browser and decoded in the page.
 */
const patches = async (game, rects) => {
	const { data } = await game.page.send("Page.captureScreenshot", { format: "png" });
	return JSON.parse(
		await game.page.eval(`new Promise((done) => {
			const image = new Image();
			image.onload = () => {
				const canvas = document.createElement("canvas");
				[canvas.width, canvas.height] = [image.width, image.height];
				const pen = canvas.getContext("2d", { willReadFrequently: true });
				pen.drawImage(image, 0, 0);
				const k = image.width / innerWidth;
				done(JSON.stringify(${JSON.stringify(rects)}.map(([x, y, w, h]) => Array.from({ length: 64 }, (_, n) => {
					const cell = pen.getImageData(Math.round((x + ((n % 8) * w) / 8) * k), Math.round((y + (Math.floor(n / 8) * h) / 8) * k), Math.max(1, Math.round((w / 8) * k)), Math.max(1, Math.round((h / 8) * k))).data;
					const sum = [0, 0, 0];
					for (let i = 0; i < cell.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += cell[i + c];
					return sum.map((v) => v / (cell.length / 4));
				}))));
			};
			image.src = "data:image/png;base64,${data}";
		})`),
	);
};
const light = (grid) => grid.map(([r, g, b]) => (r + g + b) / 3);
const mean = (grid) => light(grid).reduce((sum, v) => sum + v, 0) / grid.length;
const brightest = (grid) => Math.max(...light(grid));
/** A friend in a dinghy `far` units off the quay on a bearing, for something to look at; where she is in the scene. */
const sailor = async (game, far, bearing = -0.6) => {
	const [me, drift] = [await game.g(`d.me`), await game.g(`d.drift`)];
	const at = { x: me.x + Math.cos(bearing) * far, z: me.z + Math.sin(bearing) * far };
	await game.call(`g.testPlant([{ id: "p1", name: "Ana Ruiz", x: ${at.x + drift.x}, y: 0, z: ${at.z + drift.z}, heading: 0.9, vessel: "dinghy", tint: [0.2, 0.5, 0.8], play: "survival" }])`);
	await game.call(`g.testRun(0.3)`);
	return at;
};
/** The eyes put on the friend's boat where it is drawn now, a little over the water. */
const onSailor = async (game) => {
	const [peer, drift] = [(await game.call(`g.testPeers()`)).peers[0], await game.g(`d.drift`)];
	await face(game, peer.x - drift.x, 0.06, peer.z - drift.z);
};

export default [
	{
		name: "raise",
		about:
			"With the telescope in hand a held key raises it: drawn out, the hand brings it to the eye, the eye's own view narrows to the telescope's strength (8× to start) and the page masks it to a black-edged round, everything else on the page put by but the line under it; a boat 300 m off is named; the wheel and a key pair change the strength between 4 and 16; a drag turns the view as many times less; the right button and a tapped word raise it too; another tool does not",
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			includes((await game.g(`d.living.owned`)).join(" "), "telescope", "a Creative colonist's kit, from the start");
			falsy((await game.g(`d.living.owned`)).includes("glass"), "no magnifying glass beside it");
			await game.call(`[g.testStand(0.5, -0.5), g.testRun(0.3)]`);
			equal(await game.call(`g.testHold("telescope")`), "telescope", "what is in the hand");
			// A sailing boat three hundred metres off the quay.
			const boat = await sailor(game, 300 / 12);
			await face(game, boat.x, 0.2, boat.z);
			await sleep(500);
			const lowered = await scope(game);
			equal([lowered.held, lowered.up, lowered.times, lowered.closed], [true, 0, 1, 0], "carried: in the hand, down, the view the bare eye's");
			close(lowered.fov, EYE, 0.01, "the eye's field of view, carried");
			truthy(lowered.handShown, "the hand, carrying it");
			await game.waitDom(`!!document.querySelector('[data-prompt] [data-act="telescope"]')`, { what: "the telescope among the prompts" });
			matches(await game.dom(`document.querySelector('[data-prompt] [data-act="telescope"]').textContent`), /Raise the telescope/i, "its prompt");
			falsy(await game.visible("[data-scope]"), "the eyepiece's round, with it down");
			falsy(await game.visible("[data-scope-line]"), "the line, with it down");
			await shot(game, "telescope-lowered");

			// The key held: at the eye in a little over a third of a second, and the view narrowed eight times.
			const box = await game.dom(`[innerWidth, innerHeight]`);
			const [cx, cy] = [box[0] / 2, box[1] / 2];
			const r = (0.9 * Math.min(...box)) / 2;
			await game.page.keyDown("`");
			await atEye(game);
			await onSailor(game);
			await sleep(500);
			const up = await scope(game);
			equal(up.power, 8, "the strength it starts at");
			close(up.times, 8, 1e-6, "how many times larger the view is");
			close(up.fov, through(8), 0.01, "the eye's field of view through it, degrees");
			less(up.fov, EYE / 7, "narrowed");
			falsy(up.handShown, "the hand: the eye is at the eyepiece");
			matches(up.line, /^Ana Ruiz · \d+ m$/, "the line under it, for the boat");
			close(Number(/(\d+) m$/.exec(up.line)?.[1]), 300, 15, "how far off it says she is, metres");
			truthy(await game.visible("[data-scope]"), "the eyepiece's round");
			equal(await game.dom(`document.body.dataset.scoped`), "at", "the page, told");
			close(parseFloat(await game.dom(`getComputedStyle(document.querySelector("[data-scope]")).getPropertyValue("--r")`)), r, 2, "the round's radius, pixels");
			truthy(await game.visible("[data-scope-line]"), "the line");
			equal(await game.dom(`[...document.querySelector("[data-scope-line]").children].map((one) => one.textContent)`), [up.line, "8×"], "what it says");
			// Everything else is put by.
			for (const what of [".status", ".corner", ".prompt", "[data-peers]"]) equal(await game.dom(`getComputedStyle(document.querySelector(${JSON.stringify(what)})).visibility`), "hidden", `${what}, with it up`);
			// Black outside the round; a picture in it; darker just inside its edge than at its middle.
			const [corner, middle, rim] = await patches(game, [
				[4, 4, 60, 60],
				[cx - r * 0.3, cy - r * 0.3, r * 0.6, r * 0.6],
				[cx + r * 0.9, cy - 8, r * 0.06, 16],
			]);
			less(brightest(corner), 3, "a corner of the page, outside the round");
			more(mean(middle), 40, "the middle of the round: what is looked at");
			less(mean(rim), mean(middle) * 0.85, "just inside the edge, against the middle");
			await shot(game, "telescope-raised-boat-8x");

			// Stronger and weaker: the wheel, then the keys; never past 4 or 16.
			await game.page.wheel(cx, cy, -1600);
			await sleep(300);
			const strong = await scope(game);
			equal(strong.power, 16, "the wheel rolled away: its most");
			close(strong.fov, through(16), 0.01, "the field of view at 16×");
			await game.page.wheel(cx, cy, 3000);
			await sleep(200);
			equal((await scope(game)).power, 4, "the wheel rolled back: its least");
			await game.page.press("=");
			await game.page.press("=");
			await sleep(100);
			equal((await scope(game)).power, 8, "= twice");
			await game.page.press("-");
			await sleep(100);
			equal((await scope(game)).power, 6, "- once");
			await game.page.press("=");
			await sleep(100);

			// A drag turns the view eight times less through it.
			const turned = async () => {
				const before = (await game.g(`d.camera`)).yaw;
				await game.call(`g.camera.turnBy(100, 0, true)`);
				const after = (await game.g(`d.camera`)).yaw;
				await game.call(`g.camera.turnBy(-100, 0, true)`);
				return after - before;
			};
			const steady = await turned();
			await game.page.keyUp("`");
			await down(game);
			await sleep(200);
			const bare = await turned();
			close(steady * 8, bare, 0.002, "a drag's turn at 8× against the bare eye's");
			truthy((await scope(game)).handShown, "the hand again, with it down");
			falsy(await game.visible("[data-scope]"), "the round, down again");
			falsy(await game.dom(`document.body.hasAttribute("data-scoped")`), "the page, told it is down");
			close((await scope(game)).fov, EYE, 0.01, "the eye's field of view, down again");
			// With it down the wheel is the view's again (here, the bar of parts': one is taken in hand, and put back).
			await game.page.wheel(cx, cy, -600);
			await sleep(200);
			equal((await scope(game)).power, 8, "the wheel with it down");
			await game.page.press("0");
			await game.call(`[g.testHold("telescope"), g.testRun(0.2)]`);

			// The mouse's right button, held.
			const mouse = (type, extra = {}) => game.page.send("Input.dispatchMouseEvent", { type, x: cx, y: cy, pointerType: "mouse", ...extra });
			await mouse("mouseMoved");
			await mouse("mousePressed", { button: "right", buttons: 2, clickCount: 1 });
			await atEye(game);
			await mouse("mouseReleased", { button: "right", clickCount: 1 });
			await down(game);
			// The prompt's word, tapped: up, and it stays up; tapped again, down.
			await game.dom(`document.querySelector('[data-prompt] [data-act="telescope"]').click()`);
			await atEye(game);
			await sleep(400);
			more((await scope(game)).up, 0.99, "still up, with nothing held");
			// The prompt is put by with the rest of the page while it is up (on a phone it stays: it is how it is lowered).
			matches(await game.dom(`document.querySelector('[data-prompt] [data-act="telescope"]').textContent`), /Lower the telescope/i, "its prompt, up");
			await game.dom(`document.querySelector('[data-prompt] [data-act="telescope"]').click()`);
			await down(game);
			// Another tool in the hand: nothing to raise.
			await game.call(`g.testHold("knife")`);
			await game.page.keyDown("`");
			await sleep(500);
			equal((await scope(game)).up, 0, "the key with a knife in the hand");
			await game.page.keyUp("`");
		},
	},
	{
		name: "whale",
		about:
			"At the helm of a sailing dinghy off the quay, a humpback rolling at the surface a few hundred metres off is not entered in the field guide by the bare eye however long it is looked at; through the telescope (one hand off the tiller) it is, and the line under the round gives its name, its length and how far off it is",
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testHold("telescope"), g.testGo("quay"), g.testVessel("dinghy"), g.testRun(1)]`);
			truthy((await game.g(`d.me`)).aboard >= 0, "aboard");
			await game.call(`g.testWhale(false)`);
			// The whale comes up a long way off: waited for until its back is out of the water.
			let whale = null;
			await until(
				async () => {
					await game.call(`g.testRun(0.5)`);
					whale = (await game.call(`g.testSeen("whale", 60)`))[0] ?? null;
					return whale !== null && whale.y > -0.15;
				},
				{ timeout: 60000, every: 100, what: "a whale at the surface" },
			);
			const eye = await game.g(`d.camera`);
			const off = Math.hypot(whale.x - eye.x, whale.z - eye.z);
			more(off, 100 / 12, "how far off it is, world units (25 m is 2.1)");
			ctx.note(`a whale at the surface ${Math.round(off * 12)} m off`);
			// Looked at with the bare eye while it rolls: nothing.
			await face(game, whale.x, Math.max(whale.y, 0), whale.z);
			await game.call(`g.testRun(0.5)`);
			falsy((await game.call(`g.testGuide()`)).entered.includes("whale"), "entered by the bare eye from there");
			await game.page.keyDown("`");
			await atEye(game);
			// What the telescope said of it while it was at the middle of the round, the last time it was.
			let seen = null;
			await until(
				async () => {
					const now = (await game.call(`g.testSeen("whale", 60)`))[0];
					if (now) await face(game, now.x, Math.max(now.y, 0), now.z);
					else await game.call(`[g.testWhale(false), g.testRun(0.5)]`);
					const looked = await scope(game);
					if (looked.seen?.guide === "whale") seen = looked;
					return seen !== null && (await game.call(`g.testGuide()`)).entered.includes("whale");
				},
				{ timeout: 40000, every: 200, what: "the whale to be entered through the telescope" },
			);
			truthy((await scope(game)).can, "at the helm");
			matches(seen.line, /^Humpback whale · 12 to 16 m · \d+ m$/, "the line under the round");
			more(seen.seen.far, 100 / 12, "how far off it was entered from, world units");
			// For the picture: the eyes kept on it while it is up.
			const last = (await game.call(`g.testSeen("whale", 60)`))[0];
			if (last && last.y > -0.3) await face(game, last.x, Math.max(last.y, 0) + 0.04, last.z);
			await shot(game, "telescope-whale");
			await game.page.keyUp("`");
			await down(game);
		},
	},
	{
		name: "island",
		about: "At 16× the land a long way off is named for what it is, with how high it rises and how far off it is",
		timeout: 150000,
		async run(ctx) {
			const game = await colonist(ctx);
			// Somewhere ashore with things to pick up, for where the land is; then back on the quay to look at it.
			const ashore = await game.call(`g.testAshore()`);
			truthy(ashore !== false, "land in the place a Colonist starts in");
			const me = await game.g(`d.me`);
			const land = { x: me.x, z: me.z };
			await game.call(`[g.testStand(0.5, -0.5), g.testRun(0.5), g.testHold("telescope")]`);
			const eye = await game.g(`d.camera`);
			ctx.note(`land ${Math.round(Math.hypot(land.x - eye.x, land.z - eye.z) * 12)} m off`);
			await face(game, land.x, 0.15, land.z);
			await game.call(`g.testTelescope(true, 16)`);
			await atEye(game);
			await sleep(600);
			const now = await scope(game);
			close(now.fov, through(16), 0.01, "the field of view at 16×");
			matches(now.line, / · \d+ m$/, "the line under the round");
			ctx.note(`at 16× on the land: ${now.line}`);
			await shot(game, "telescope-island-16x");
			await game.call(`g.testTelescope(false)`);
			await down(game);
		},
	},
	{
		name: "water",
		about: "Swimming at the surface it is raised; swum under, it comes down by itself and cannot be raised; up again, it can",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testHold("telescope"), g.testSwim(true, 0), g.testRun(0.6)]`);
			truthy((await scope(game)).can, "at the surface");
			await game.page.keyDown("`");
			await atEye(game);
			// Under it goes.
			await game.call(`[g.testSwim(true, 0.8), g.testRun(0.5)]`);
			await down(game);
			falsy((await scope(game)).can, "under the water");
			falsy(await game.visible("[data-scope]"), "the round, under the water");
			await game.page.keyUp("`");
			await game.call(`g.testTelescope(true)`);
			await game.call(`g.testRun(0.6)`);
			equal((await scope(game)).up, 0, "asked for under the water");
			await game.call(`[g.testSwim(true, 0), g.testRun(0.6)]`);
			truthy((await scope(game)).can, "back at the surface");
		},
	},
	{
		name: "rebind",
		about: "The telescope's key is in Controls and can be changed: moved to X, X raises it, the prompt names X, and the key it had does not",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`g.testHold("telescope")`);
			await game.click("[data-menu-open]");
			await game.click("[data-help-open]");
			await game.waitVisible("[data-help]");
			equal(await game.text(`[data-rebind="telescope"]`), "`", "the telescope's key, as the table has it");
			includes(await game.dom(`document.querySelector('[data-rebind="telescope"]').closest("div").textContent`), "telescope to the eye", "what Controls says the key does");
			await game.click(`[data-rebind="telescope"]`);
			await game.page.press("x");
			await sleep(200);
			equal(await game.text(`[data-rebind="telescope"]`), "X", "the telescope's key, changed");
			equal(JSON.parse((await game.dom(`localStorage.getItem("free-at-sea:keys:1")`)) ?? "{}"), { telescope: "KeyX", arm: "Backquote" }, "what is saved: the crane's key has changed places with it");
			await game.page.press("Escape");
			await game.waitHidden("[data-help]");
			if (await game.visible("[data-pause]")) await game.page.press("Escape");
			await game.waitDom(`!!document.querySelector('[data-prompt] [data-act="telescope"]')`, { what: "the telescope among the prompts" });
			equal(await game.dom(`document.querySelector('[data-prompt] [data-act="telescope"] i').textContent`), "X", "the key beside Raise the telescope");
			await game.page.keyDown("x");
			await atEye(game);
			await game.page.keyUp("x");
			await down(game);
			await game.page.keyDown("`");
			await sleep(500);
			equal((await scope(game)).up, 0, "the key it had");
			await game.page.keyUp("`");
			await game.dom(`localStorage.removeItem("free-at-sea:keys:1")`);
		},
	},
	{
		name: "friend",
		about: "Another player with the telescope in hand is drawn holding it shut, and drawn out at the eye when theirs is up; what this player holds is said to the others, and a telescope at the eye with it",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testStand(0.5, -0.5), g.testRun(0.3)]`);
			const [me, drift, mine] = [await game.g(`d.me`), await game.g(`d.drift`), await game.call(`g.presence()`)];
			falsy("tool" in mine, "said of an empty hand");
			const at = { x: me.x + Math.cos(-0.6) * 0.32, z: me.z + Math.sin(-0.6) * 0.32 };
			const friend = (up, tool = "telescope") =>
				game.call(`g.testPlant([{ id: "p1", name: "Ana Ruiz", x: ${at.x + drift.x}, y: ${mine.y}, z: ${at.z + drift.z}, heading: ${-0.6 + Math.PI + 0.9}, vessel: null, on: "deck", tint: [0.2, 0.5, 0.8], play: "survival", tool: "${tool}", up: ${up} }])`);
			await friend(false);
			await game.call(`g.testRun(0.2)`);
			await sleep(300);
			const drawn = (await game.call(`g.testPeers()`)).peers[0];
			equal(drawn.tool, "telescope", "what the friend is drawn holding");
			await face(game, at.x, drawn.y + 0.1, at.z);
			await sleep(500);
			await shot(game, "telescope-friend-carried");
			await friend(true);
			await sleep(900);
			await shot(game, "telescope-friend-raised");
			// And what is said of this player.
			await game.call(`g.testHold("telescope")`);
			equal((await game.call(`g.presence()`)).tool, "telescope", "said with the telescope in hand");
			falsy((await game.call(`g.presence()`)).up, "said with it down");
			await game.page.keyDown("`");
			await atEye(game);
			equal((await game.call(`g.presence()`)).up, true, "said with it at the eye");
			await game.page.keyUp("`");
			await down(game);
			// An unlit torch is not said: the others would draw it burning.
			await game.call(`g.testHold("torch")`);
			falsy("tool" in (await game.call(`g.presence()`)), "said of an unlit torch");
		},
	},
];
