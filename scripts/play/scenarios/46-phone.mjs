/**
 * Playing on a phone held sideways: the first view, how little is on the screen and that none of it is over anything
 * else, that every button is big enough for a thumb, and that a finger builds: a tap on the scene or on Place sets a
 * part down, the tray undoes it, Turn turns it, a drag looks and two fingers never zoom the page.
 */
import { atLeast, atMost, close, equal, less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

/** The three phones held sideways that the screen is laid out for: small, middling and large. */
const PHONES = [
	[740, 360],
	[844, 390],
	[932, 430],
];
/** A thumb's least: Apple's and Google's guides both ask for a press at least this many px across. */
const THUMB = 44;

/**
 * What is on the screen round the scene, as a finger sees it: each thing that can be seen, its box and its group, the
 * buttons' sizes, and the words written (those set at no size, a screen reader's only, are not), leaving out the middle
 * (the tour's line and the news, which come and go).
 */
const SCREEN = `(() => {
	const seen = (el) => {
		const b = el.getBoundingClientRect();
		if (b.width < 2 || b.height < 2 || b.right <= 0 || b.bottom <= 0 || b.left >= innerWidth || b.top >= innerHeight) return false;
		for (let at = el; at && at !== document.documentElement; at = at.parentElement) {
			const s = getComputedStyle(at);
			if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) < 0.05) return false;
		}
		return true;
	};
	const GROUPS = {
		status: ".vitals > span",
		corner: "[data-corner] button",
		stick: ".touch-pad .touch-ring",
		thumb: ".touch-act, .touch-hold, [data-hotbar] .hints > button, [data-hotbar] .tray[data-open]",
		bar: "[data-hotbar] [data-slot], [data-hotbar] [data-picker-open]",
		helm: "[data-helm]",
		tour: "[data-tour]",
	};
	const things = [];
	for (const [group, selector] of Object.entries(GROUPS))
		for (const el of document.querySelectorAll(selector)) {
			if (!seen(el)) continue;
			const b = el.getBoundingClientRect();
			things.push({ group, what: el.dataset.do ?? el.dataset.act ?? el.dataset.slot ?? el.dataset.view ?? el.className ?? el.tagName, x: b.x, y: b.y, w: b.width, h: b.height });
		}
	const over = [];
	for (let i = 0; i < things.length; i++)
		for (let j = i + 1; j < things.length; j++) {
			const [a, b] = [things[i], things[j]];
			if (a.group === "thumb" && b.group === "thumb" && (a.what === "tray" || b.what === "tray")) continue;
			const across = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
			const down = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
			if (across > 1 && down > 1) over.push(a.group + ":" + a.what + " / " + b.group + ":" + b.what);
		}
	const off = things.filter((t) => t.x < -1 || t.y < -1 || t.x + t.w > innerWidth + 1 || t.y + t.h > innerHeight + 1).map((t) => t.group + ":" + t.what);
	const presses = [...document.querySelectorAll("[data-corner] button, .touch-act, .touch-hold, [data-hotbar] [data-slot], [data-hotbar] [data-picker-open], [data-hotbar] .hints > button, [data-hotbar] .tray button, .vitals > span:has([data-self-bag])")].filter(seen);
	const small = presses.map((el) => { const b = el.getBoundingClientRect(); return { what: el.dataset.do ?? el.dataset.act ?? el.dataset.slot ?? el.getAttribute("aria-label") ?? el.className, w: Math.round(b.width), h: Math.round(b.height) }; }).filter((p) => p.w < ${THUMB} - 0.5 || p.h < ${THUMB} - 0.5);
	const words = [];
	const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	for (let node = walk.nextNode(); node; node = walk.nextNode()) {
		const text = node.textContent.trim();
		const el = node.parentElement;
		// The bar's name for a part just chosen is up for a moment only, as the middle's lines are.
		if (!text || !el || el.closest("script, style, .middle, .turn, .named, [hidden]") || parseFloat(getComputedStyle(el).fontSize) < 2 || !seen(el)) continue;
		words.push(...text.split(/\\s+/).filter((word) => /[\\p{L}\\p{N}]/u.test(word)));
	}
	const buttons = [...document.querySelectorAll("button, [role=button]")].filter((el) => !el.closest(".middle") && seen(el)).length;
	const keys = [...document.querySelectorAll("kbd, [data-prompt] > *")].filter(seen).length;
	return { things: things.length, over, off, small, words, buttons, keys };
})()`;

/** A finger: put down and lifted where it was, or dragged, as the phone's own screen would send it. */
const finger = (game) => {
	const touch = (type, points) => game.page.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
	const centre = (selector) => game.dom(`(() => { const b = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()`);
	return {
		centre,
		async tap(x, y) {
			await touch("touchStart", [[x, y]]);
			await sleep(60);
			await touch("touchEnd", []);
			await sleep(250);
		},
		async press(selector) {
			const [x, y] = await centre(selector);
			await this.tap(x, y);
		},
		async drag(x, y, dx, steps = 8) {
			await touch("touchStart", [[x, y]]);
			for (let n = 1; n <= steps; n++) {
				await touch("touchMove", [[x + (dx * n) / steps, y]]);
				await sleep(16);
			}
			await touch("touchEnd", []);
			await sleep(200);
		},
		async pinch(x, y, spread, steps = 6) {
			await touch("touchStart", [
				[x - 50, y],
				[x + 50, y],
			]);
			for (let n = 1; n <= steps; n++) {
				await touch("touchMove", [
					[x - 50 - (spread * n) / steps, y],
					[x + 50 + (spread * n) / steps, y],
				]);
				await sleep(16);
			}
			await touch("touchEnd", []);
			await sleep(200);
		},
	};
};

/** A game on a phone held sideways, begun and on the starter raft on a clear day. */
const phone = async (ctx, { mode = "Medium", size = [844, 390] } = {}) => {
	const game = await ctx.open();
	await game.page.phone(...size);
	await game.reload();
	await game.begin({ mode, name: "Mara Voe" });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3)]`);
	await game.waitDom(`getComputedStyle(document.querySelector("[data-corner]")).opacity === "1"`, { what: "the words round the scene to come up" });
	await game.waitVisible(".touch-pad");
	return game;
};

export default [
	{
		name: "phone-first-view",
		about: "The colonist comes aboard looking out over the starter raft's open side, level, at the skiff and the water, and not into the bunk a step behind: on a phone and on a desk alike",
		async run(ctx) {
			for (const small of [true, false]) {
				const game = small ? await phone(ctx) : await ctx.open();
				if (!small) {
					await game.begin({ mode: "Medium", name: "Mara Voe" });
					await game.call(`[g.setWeather("Clear"), g.testNight(0.3)]`);
				}
				await sleep(600);
				const look = await game.g(`({ dir: d.camera.dir, above: g.above })`);
				const where = small ? "phone" : "desk";
				ctx.note(`${where}: the first look ${look.dir.map((n) => n.toFixed(2)).join(", ")}`);
				equal(look.above, false, `${where}: through the colonist's own eyes`);
				less(look.dir[2], -0.9, `${where}: out over the open side (towards -z), where the bunk and the back row are behind`);
				close(look.dir[1], 0, 0.2, `${where}: level, at the horizon`);
				await game.page.screenshot(`test-results/shots/phone-first-view-${where}.png`);
				await game.close();
			}
		},
	},
	{
		name: "phone-screen",
		about:
			"On each phone held sideways the screen is the scene and very few words and buttons: nothing over anything else, nothing off the screen, every button at least a thumb across and no key written; the same with a part in hand and its tray open, in the water and at the skiff's helm",
		timeout: 150000,
		async run(ctx) {
			const game = await phone(ctx, { size: PHONES[0] });
			const look = async (name) => {
				await sleep(450);
				const seen = await game.dom(SCREEN);
				ctx.note(`${name}: ${seen.things} things, ${seen.buttons} buttons, ${seen.words.length} words (${seen.words.join(" ")})`);
				await game.page.screenshot(`test-results/shots/phone-${name}.png`);
				equal(seen.over, [], `${name}: things over one another`);
				equal(seen.off, [], `${name}: things off the screen`);
				equal(seen.small, [], `${name}: buttons smaller than ${THUMB} px`);
				equal(seen.keys, 0, `${name}: keys written for a finger`);
				return seen;
			};
			for (const [w, h] of PHONES) {
				await game.page.phone(w, h);
				// Let the news of coming aboard go, as it does in a few seconds.
				await game.waitDom(`!document.querySelector("[data-news]").textContent.trim() || getComputedStyle(document.querySelector("[data-news]")).opacity < 0.05`, { what: "the news to go", timeout: 15000 }).catch(() => {});
				const idle = await look(`${w}x${h}-idle`);
				atMost(idle.words.length, 8, `${w}x${h}: words on the screen with nothing in hand`);
				atMost(idle.buttons, 12, `${w}x${h}: buttons on the screen with nothing in hand`);
				// The bar is five places on a phone, the picker after them.
				equal(await game.dom(`[...document.querySelectorAll("[data-hotbar] [data-slot]")].filter((el) => el.offsetWidth > 0).length`), 5, `${w}x${h}: places in the bar`);
				// One main button by the thumb, with at most one other thing to do and Jump.
				atMost(await game.dom(`document.querySelectorAll(".touch-act").length`), 3, `${w}x${h}: buttons for what can be done`);
				equal(await game.dom(`document.querySelectorAll('.touch-act[data-at="main"]').length`), 1, `${w}x${h}: the one main button`);
				await game.call(`[g.pickBlock(1), g.testRun(0.2)]`);
				const hand = await look(`${w}x${h}-hand`);
				atMost(hand.words.length, 10, `${w}x${h}: words on the screen with a part in hand`);
				equal(await game.dom(`[...document.querySelectorAll("[data-hotbar] .hints > button")].filter((el) => el.offsetWidth > 0).map((el) => el.dataset.do ?? "more")`), ["place", "dig", "turn", "more"], `${w}x${h}: the hand's buttons by the thumb`);
				await finger(game).press("[data-hotbar] [data-tray]");
				await look(`${w}x${h}-tray`);
				await finger(game).press("[data-hotbar] [data-tray]");
				await game.call(`[g.pickBlock(99), g.testRun(0.2)]`);
			}
			await game.page.phone(...PHONES[0]);
			// Aboard the boat moored at the open side, at the helm: the speed and the tank at the top, the stick for the wheel.
			const board = await game.dom(`[...document.querySelectorAll(".touch-act")].find((el) => /^board/i.test(el.getAttribute("aria-label")))?.dataset.act ?? null`);
			truthy(board, "the boat moored at the open side is offered from where the colonist comes aboard");
			await game.call(`g.act(${JSON.stringify(board)})`);
			await game.waitDom(`document.body.hasAttribute("data-helm-on")`, { what: "the helm", timeout: 8000 });
			await look("helm");
			await game.call(`g.act("use")`);
			await game.waitDom(`!document.body.hasAttribute("data-helm-on")`, { what: "the colonist to step off", timeout: 8000 });
			// Over the side and in the water: Surface and Dive come, and keep clear of the rest.
			await game.call(`g.act("jump")`);
			await game.waitDom(`document.querySelectorAll(".touch-hold:not([hidden])").length === 2`, { what: "Surface and Dive to come", timeout: 8000 });
			await look("water");
		},
	},
	{
		name: "phone-build",
		about:
			"A finger builds on a phone: a tap on Place sets the part in hand down, Undo in the tray takes it back, a tap on the scene sets it down as a click does, Turn turns it, the taps on buttons do not turn the view, a drag on the scene looks without building, two fingers never zoom or scroll the page, and the picker opens from after the bar's last place",
		async run(ctx) {
			const game = await phone(ctx, { mode: "Creative" });
			const hand = finger(game);
			const count = async () => (await game.call(`g.testBlocks()`)).count;
			const yaw = () => game.g(`d.camera.yaw`);
			// Out over the starter raft's open side, where there is room for a deck past its edge.
			await game.call(`[g.testStand(0.125, -0.17), g.camera.face(-Math.PI / 2, 0.6, true), g.testRun(0.3), g.pickBlock(1), g.testRun(0.2)]`);
			const first = await count();
			const turned = await yaw();
			await hand.press('[data-hotbar] .hints > [data-do="place"]');
			equal(await count(), first + 1, "a tap on Place sets the part down");
			close(await yaw(), turned, 1e-6, "the tap on Place turns nothing");
			await hand.press("[data-hotbar] [data-tray]");
			truthy(await game.dom(`document.querySelector("[data-hotbar] .tray").hasAttribute("data-open")`), "the dots open the tray");
			await hand.press('[data-hotbar] .tray [data-do="undo"]');
			equal(await count(), first, "Undo in the tray takes it back");
			await hand.press("[data-hotbar] [data-tray]");
			const [w, h] = await game.dom(`[innerWidth, innerHeight]`);
			await hand.tap(w / 2, h / 2);
			equal(await count(), first + 1, "a tap on the scene sets it down, as a click does");
			const aim = (await game.call(`g.testBlocks()`)).aim;
			await hand.press('[data-hotbar] .hints > [data-do="turn"]');
			const after = (await game.call(`g.testBlocks()`)).aim;
			truthy(aim && after && after.turn !== aim.turn, `Turn turns the part (${aim?.turn} to ${after?.turn})`);
			const before = await yaw();
			const laid = await count();
			await hand.drag(w * 0.6, h * 0.45, 80);
			more(Math.abs((await yaw()) - before), 0.1, "a drag on the scene looks about");
			equal(await count(), laid, "and builds nothing");
			await hand.pinch(w / 2, h * 0.45, 60);
			equal(await game.dom(`[visualViewport.scale, scrollX, scrollY]`), [1, 0, 0], "two fingers neither zoom nor scroll the page");
			// The picker, from after the bar's last place: inside the screen, and the hand's buttons wait under it.
			const opener = await game.dom(
				`(() => { const slots = [...document.querySelectorAll("[data-hotbar] [data-slot]")].filter((el) => el.offsetWidth > 0); const last = slots.at(-1).getBoundingClientRect(); const open = document.querySelector("[data-hotbar] [data-picker-open]").getBoundingClientRect(); return { last: last.right, open: open.left }; })()`,
			);
			atLeast(opener.open, opener.last - 1, "the picker's button is after the last place");
			await hand.press("[data-hotbar] [data-picker-open]");
			await game.waitVisible("[data-picker]");
			await sleep(300);
			await game.page.screenshot("test-results/shots/phone-picker.png");
			const sheet = await game.dom(
				`(() => { const seen = (el) => el.offsetWidth > 0 && getComputedStyle(el).display !== "none"; const parts = [...document.querySelectorAll("[data-picker] [data-part]")].filter(seen).map((el) => el.getBoundingClientRect()); return { parts: parts.length, off: parts.filter((b) => b.left < 0 || b.right > innerWidth || b.top < 0).length, small: parts.filter((b) => b.width < 40 || b.height < 40).length, hand: [...document.querySelectorAll("[data-hotbar] .hints > button")].filter(seen).length }; })()`,
			);
			more(sheet.parts, 20, "the picker's parts");
			equal([sheet.off, sheet.small, sheet.hand], [0, 0, 0], "parts off the screen, parts too small for a finger, and the hand's buttons over the picker");
			await hand.press('[data-picker] [data-part="wall"]');
			equal((await game.call(`g.testBlocks()`)).building, "wall", "a tap on a part in the picker takes it in hand");
			await hand.press("[data-picker-close]");
			await game.waitDom(`document.querySelector("[data-picker]").hidden`, { what: "the picker to shut" });
		},
	},
];
