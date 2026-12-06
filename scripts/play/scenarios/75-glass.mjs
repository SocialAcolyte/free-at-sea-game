/**
 * The magnifying glass (glass.ts): in the hand it is raised to the eye by a held key, the mouse's right button or a
 * tapped word; there the scene is drawn a second time through its lens, narrower by its strength, and what is under
 * the middle of the lens is named beside it. An animal looked at through it goes into the field guide from much
 * further off than the bare eye enters one; its key can be changed like any other; and the others see it held.
 */
import { atLeast, atMost, close, equal, falsy, includes, less, matches, more, truthy } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

const SHOTS = "test-results/shots";

/** A Creative Colonist on the quay at midday in clear weather, the opening put away. */
const colonist = async (ctx, map) => {
	const game = await ctx.open();
	// A Colonist's world is always the Coral Isles: the tropics.
	void map;
	await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
	await game.call(`g.testOpening(true)`);
	await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(1)]`);
	await sleep(400);
	return game;
};
const glass = (game) => game.g(`d.glass`);
const atEye = (game) => game.waitFor(`d.glass.atEye > 0.99 && d.glass.drawing && d.glass.fov > 0`, { what: "the glass to be at the eye" });
const down = (game) => game.waitFor(`d.glass.up === 0 && !d.glass.drawing`, { what: "the glass to be down" });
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
/** How far apart two grids of colours are: the mean difference of a channel, 0 to 255. */
const apart = (a, b) => a.reduce((sum, cell, n) => sum + cell.reduce((s, v, c) => s + Math.abs(v - b[n][c]), 0) / 3, 0) / a.length;
/** The same for the one cell of the grid that differs most. */
const mostApart = (a, b) => Math.max(...a.map((cell, n) => cell.reduce((s, v, c) => s + Math.abs(v - b[n][c]), 0) / 3));
/** How much a grid of colours varies: the spread of its brightness. */
const spread = (grid) => {
	const light = grid.map(([r, g, b]) => (r + g + b) / 3);
	return Math.max(...light) - Math.min(...light);
};

export default [
	{
		name: "raise",
		about:
			"With the glass in hand a held key raises it to the eye: the scene is drawn again through the lens, narrower by the glass's strength, into a target that exists only while it is up; what the lens shows is not what is round it; the wheel and a key pair change the strength between 2 and 6; the right button and a tapped word raise it too",
		timeout: 150000,
		async run(ctx) {
			const game = await colonist(ctx);
			includes((await game.g(`d.living.owned`)).join(" "), "glass", "a Creative colonist's kit, from the start");
			await game.call(`[g.testStand(0.5, -0.5), g.testRun(0.3)]`);
			equal(await game.call(`g.testHold("glass")`), "glass", "what is in the hand");
			// A sailing boat a hundred metres off the quay, for something to look at.
			const [me, drift] = [await game.g(`d.me`), await game.g(`d.drift`)];
			const boat = { x: me.x + Math.cos(-0.6) * 9, z: me.z + Math.sin(-0.6) * 9 };
			await game.call(`g.testPlant([{ id: "p1", name: "Ana Ruiz", x: ${boat.x + drift.x}, y: 0, z: ${boat.z + drift.z}, heading: 0.9, vessel: "dinghy", tint: [0.2, 0.5, 0.8], play: "survival" }])`);
			await game.call(`g.testRun(0.2)`);
			await face(game, boat.x, 0.25, boat.z);
			await sleep(500);
			const lowered = await glass(game);
			equal([lowered.held, lowered.up, lowered.drawing, lowered.side], [true, 0, false, 0], "carried: in the hand, down, nothing drawn through it and no target made");
			await game.waitDom(`!!document.querySelector('[data-prompt] [data-act="glass"]')`, { what: "the glass among the prompts" });
			matches(await game.dom(`document.querySelector('[data-prompt] [data-act="glass"]').textContent`), /Raise the glass/i, "its prompt");
			falsy(await game.visible("[data-glass]"), "the lens's line, with the glass down");
			await game.page.screenshot(`${SHOTS}/glass-lowered.png`);

			// The key held: up in a third of a second, eased.
			const lens = { x: 640, y: 400 };
			const rects = (at, r) => [
				[at.x - r * 0.45, at.y - r * 0.45, r * 0.9, r * 0.9],
				[60, 200, 160, 100],
			];
			await game.page.keyDown("`");
			await atEye(game);
			await sleep(300);
			const up = await glass(game);
			atLeast(up.side, 192, "the lens's target, pixels a side");
			atMost(up.side, 640, "the lens's target, pixels a side");
			equal(up.power, 3, "the strength it starts at");
			// The lens takes up `span` of the view (as a tangent); the look through it is `power` times narrower than that.
			close(Math.tan((up.fov * Math.PI) / 360), up.span / up.power, 1e-6, "the tangent of half the lens's look");
			less(up.fov, up.eyeFov / 5, "the lens's look, against the eye's 68 degrees");
			close(up.lens.x, 640, 30, "the lens's middle across the view");
			close(up.lens.y, 400, 30, "the lens's middle down the view");
			more(up.lens.r, 120, "the lens's radius on the screen, pixels");
			matches(up.line, /^Ana Ruiz · \d+ m$/, "the line beside the lens");
			truthy(await game.visible("[data-glass]"), "the lens's line shown");
			equal(await game.dom(`[...document.querySelector("[data-glass]").children].map((one) => one.textContent)`), [up.line, "3×"], "what it says");
			const view = await game.call(`g.testLens(8)`);
			equal(view.length, 64, "samples of the lens's picture");
			more(spread(view), 12, "how much the lens's picture varies: it is a picture, not a blank");
			await game.page.screenshot(`${SHOTS}/glass-raised-deck.png`);

			// What the lens shows is not what is round it: put down, the same patch of the view is something else; a patch off to one side is as it was.
			const raised = await patches(game, rects(up.lens, up.lens.r));
			await game.page.keyUp("`");
			await down(game);
			await sleep(200);
			const plain = await patches(game, rects(up.lens, up.lens.r));
			const [inLens, beside] = [apart(raised[0], plain[0]), apart(raised[1], plain[1])];
			ctx.note(`the middle of the lens against the same patch with the glass down: ${inLens.toFixed(1)} of 255 apart; a patch of sea beside it: ${beside.toFixed(1)}`);
			more(inLens, 4, "how far the magnified middle is from the unmagnified");
			more(mostApart(raised[0], plain[0]), 25, "the part of it that differs most: the boat, three times the size");
			less(beside, inLens / 2, "how far a patch outside the lens moved meanwhile");
			falsy(await game.visible("[data-glass]"), "the lens's line, down again");

			// Stronger and weaker: the wheel, then the keys; never past 2 or 6.
			await game.page.keyDown("`");
			await atEye(game);
			const weak = await game.call(`g.testLens(8)`);
			await game.page.wheel(lens.x, lens.y, -900);
			await sleep(300);
			const strong = await glass(game);
			equal(strong.power, 6, "the wheel rolled away: its most");
			close(Math.tan((strong.fov * Math.PI) / 360), strong.span / 6, 1e-6, "the lens's look at 6");
			more(apart(weak, await game.call(`g.testLens(8)`)), 3, "the lens's picture at 6 against the one at 3");
			await game.page.screenshot(`${SHOTS}/glass-raised-deck-6.png`);
			await game.page.wheel(lens.x, lens.y, 3000);
			await sleep(200);
			equal((await glass(game)).power, 2, "the wheel rolled back: its least");
			await game.page.press("=");
			await game.page.press("=");
			await sleep(100);
			equal((await glass(game)).power, 4, "= twice");
			await game.page.press("-");
			await sleep(100);
			equal((await glass(game)).power, 3, "- once");
			await game.page.keyUp("`");
			await down(game);
			// With the glass down the wheel is the view's again.
			await game.page.wheel(lens.x, lens.y, -600);
			equal((await glass(game)).power, 3, "the wheel with the glass down");

			// The mouse's right button, held.
			const mouse = (type, more = {}) => game.page.send("Input.dispatchMouseEvent", { type, x: lens.x, y: lens.y, pointerType: "mouse", ...more });
			await mouse("mouseMoved");
			await mouse("mousePressed", { button: "right", buttons: 2, clickCount: 1 });
			await atEye(game);
			await mouse("mouseReleased", { button: "right", clickCount: 1 });
			await down(game);
			// The prompt's word, tapped: up, and it stays up; tapped again, down.
			await game.dom(`document.querySelector('[data-prompt] [data-act="glass"]').click()`);
			await atEye(game);
			await sleep(400);
			more((await glass(game)).up, 0.99, "still up, with nothing held");
			matches(await game.dom(`document.querySelector('[data-prompt] [data-act="glass"]').textContent`), /Lower the glass/i, "its prompt, up");
			await game.dom(`document.querySelector('[data-prompt] [data-act="glass"]').click()`);
			await down(game);
			// Another tool in the hand: nothing to raise.
			await game.call(`g.testHold("knife")`);
			await game.page.keyDown("`");
			await sleep(500);
			equal((await glass(game)).up, 0, "the key with a knife in the hand");
			await game.page.keyUp("`");
		},
	},
	{
		name: "guide",
		about:
			"A whale shark eighty metres off under the water is not entered in the field guide by the bare eye however long it is looked at; through the glass it is, and the line beside the lens gives its name, its length and how far off it is; in the tropics a reef animal is named through it from further than it can be swum to",
		timeout: 180000,
		async run(ctx) {
			const game = await colonist(ctx);
			const drift = await game.g(`d.drift`);
			await game.call(`[g.testSwimAt(8, -0.9, 0), g.testRun(0.5)]`);
			await game.call(`g.testHold("glass")`);
			const me = await game.g(`d.me`);
			// The animal, brought on 80 m ahead: three times as far as the bare eye enters one.
			const far = 80 / 12;
			const group = await game.call(`g.testLife("whaleshark", ${me.x + drift.x + far}, ${me.z + drift.z})`);
			const shark = async () => {
				const life = await game.call(`g.testLifeAt("whaleshark", ${group})`);
				truthy(life, "the whale shark, where it is");
				return life;
			};
			let at = await shark();
			await face(game, at.x, at.y, at.z);
			await game.call(`g.testRun(3)`);
			await sleep(500);
			at = await shark();
			const eye = await game.g(`d.camera`);
			const off = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z);
			more(off, 40 / 12, "how far off it still is, world units (25 m is 2.1)");
			falsy((await game.call(`g.testGuide()`)).entered.includes("whaleshark"), "entered by the bare eye from there");
			// Through the glass.
			await face(game, at.x, at.y, at.z);
			await game.page.keyDown("`");
			await atEye(game);
			await until(
				async () => {
					const now = await shark();
					await face(game, now.x, now.y, now.z);
					return (await game.call(`g.testGuide()`)).entered.includes("whaleshark");
				},
				{ timeout: 8000, every: 150, what: "the whale shark to be entered through the glass" },
			);
			const seen = await glass(game);
			matches(seen.line, /^Whale shark · Commonly 10 m · \d+ m$/, "the line beside the lens");
			equal(seen.seen.guide, "whaleshark", "what is under the lens");
			more(seen.seen.far, 25 / 12, "how far off it was entered from, world units");
			await game.page.screenshot(`${SHOTS}/glass-whaleshark.png`);
			await game.page.keyUp("`");
			await down(game);
			await game.close();

			// The reef of warm water: its animals are entered by the bare eye from a few strokes off, and named through the glass from further.
			const reef = await colonist(ctx, "Tropics");
			let best = null;
			for (const [dx, dz] of [
				[6, 0],
				[0, 7],
				[-7, 0],
				[0, -6],
				[9, 9],
				[-9, -9],
			]) {
				await reef.call(`[g.testSwimAt(${dx}, -30, ${dz}), g.testRun(0.4)]`);
				await sleep(200);
				const counts = await reef.call(`g.testReef()`);
				const score = Object.values(counts.fish).reduce((sum, n) => sum + n, 0) + 4 * Object.values(counts.critters).reduce((sum, n) => sum + n, 0);
				if (!best || score > best.score) best = { dx, dz, score };
			}
			await reef.call(`[g.testSwimAt(${best.dx}, -30, ${best.dz}), g.testRun(0.5), g.testHold("glass")]`);
			// Round once with the bare eye, then round again with the glass up.
			const sweep = async (each) => {
				for (let n = 0; n < 20; n++) {
					await reef.call(`g.testTip(${n * 0.314}, ${0.16 + 0.1 * (n % 3)})`);
					await sleep(180);
					if (await each()) return true;
				}
				return false;
			};
			await sweep(async () => false);
			const bare = (await reef.call(`g.testGuide()`)).entered;
			await reef.page.keyDown("`");
			await atEye(reef);
			await reef.page.wheel(640, 400, -350);
			let named = null;
			await sweep(async () => {
				const now = (await glass(reef)).seen;
				if (now?.guide && !bare.includes(now.guide) && now.far > 1.4) named = now;
				return named !== null;
			});
			truthy(named, "an animal the bare eye's round did not enter, under the lens");
			await sleep(400);
			includes((await reef.call(`g.testGuide()`)).entered.join(" "), named.guide, "entered through the glass");
			matches((await glass(reef)).line, / · \d+ m$/, "the line beside the lens");
			ctx.note(`through the glass on the reef: ${named.name} at ${Math.round(named.far * 12)} m; the bare eye's round had entered ${bare.length}`);
			await reef.page.screenshot(`${SHOTS}/glass-raised-reef.png`);
			await reef.page.keyUp("`");
		},
	},
	{
		name: "rebind",
		about: "The glass's key is in Controls and can be changed: moved to X, X raises it, the prompt names X, and the key it had does not",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`g.testHold("glass")`);
			await game.click("[data-menu-open]");
			await game.click("[data-help-open]");
			await game.waitVisible("[data-help]");
			equal(await game.text(`[data-rebind="glass"]`), "`", "the glass's key, as the table has it");
			includes(await game.dom(`document.querySelector('[data-rebind="glass"]').closest("div").textContent`), "magnifying glass", "what Controls says the key does");
			await game.click(`[data-rebind="glass"]`);
			await game.page.press("x");
			await sleep(200);
			equal(await game.text(`[data-rebind="glass"]`), "X", "the glass's key, changed");
			equal(JSON.parse((await game.dom(`localStorage.getItem("free-at-sea:keys:1")`)) ?? "{}"), { glass: "KeyX", arm: "Backquote" }, "what is saved: the crane's key has changed places with it");
			await game.page.press("Escape");
			await game.waitHidden("[data-help]");
			if (await game.visible("[data-pause]")) await game.page.press("Escape");
			await game.waitDom(`!!document.querySelector('[data-prompt] [data-act="glass"]')`, { what: "the glass among the prompts" });
			equal(await game.dom(`document.querySelector('[data-prompt] [data-act="glass"] i').textContent`), "X", "the key beside Raise the glass");
			await game.page.keyDown("x");
			await atEye(game);
			await game.page.keyUp("x");
			await down(game);
			await game.page.keyDown("`");
			await sleep(500);
			equal((await glass(game)).up, 0, "the key it had");
			await game.page.keyUp("`");
			await game.dom(`localStorage.removeItem("free-at-sea:keys:1")`);
		},
	},
	{
		name: "friend",
		about: "Another player with the glass in hand is drawn holding it, and with it raised to the eye when theirs is; what this player holds is said to the others, and a glass at the eye with it",
		async run(ctx) {
			const game = await colonist(ctx);
			await game.call(`[g.testStand(0.5, -0.5), g.testRun(0.3)]`);
			const [me, drift, mine] = [await game.g(`d.me`), await game.g(`d.drift`), await game.call(`g.presence()`)];
			falsy("tool" in mine, "said of an empty hand");
			const at = { x: me.x + Math.cos(-0.6) * 0.32, z: me.z + Math.sin(-0.6) * 0.32 };
			const friend = (up) =>
				game.call(`g.testPlant([{ id: "p1", name: "Ana Ruiz", x: ${at.x + drift.x}, y: ${mine.y}, z: ${at.z + drift.z}, heading: ${-0.6 + Math.PI + 0.7}, vessel: null, on: "deck", tint: [0.2, 0.5, 0.8], play: "survival", tool: "glass", up: ${up} }])`);
			await friend(false);
			await game.call(`g.testRun(0.2)`);
			await sleep(300);
			const drawn = (await game.call(`g.testPeers()`)).peers[0];
			equal(drawn.tool, "glass", "what the friend is drawn holding");
			await face(game, at.x, drawn.y + 0.1, at.z);
			await sleep(500);
			await game.page.screenshot(`${SHOTS}/glass-friend-carried.png`);
			await friend(true);
			await sleep(900);
			await game.page.screenshot(`${SHOTS}/glass-friend-raised.png`);
			// And what is said of this player.
			await game.call(`g.testHold("glass")`);
			equal((await game.call(`g.presence()`)).tool, "glass", "said with the glass in hand");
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
