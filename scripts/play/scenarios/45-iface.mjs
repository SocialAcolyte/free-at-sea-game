/**
 * The words around the scene: that no line is written over another, that the readouts keep their places, that a
 * finger and a keyboard can reach them, and that what they offer does what it says.
 *
 * Each scenario also saves pictures of what it checked (IFACE_SHOTS, a folder; IFACE_TAG, "after" unless set). With
 * IFACE_TAG=before the checks are noted and not failed, so the same run against an older build gives the pictures to
 * compare with.
 */
import { join } from "node:path";
import { atLeast, equal, falsy, includes, matches, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const SHOTS = process.env.IFACE_SHOTS ?? "test-results/shots/iface";
const TAG = process.env.IFACE_TAG ?? "after";
const BEFORE = TAG === "before";

const shot = (game, name) => game.page.screenshot(join(SHOTS, `${name}-${TAG}.png`));
/** Runs a check; against an older build it is written down instead of failing the run. */
const check = async (ctx, what, test) => {
	try {
		await test();
	} catch (error) {
		if (!BEFORE) throw error;
		ctx.note(`before: ${what}: ${String(error.message).split("\n")[0].slice(0, 160)}`);
	}
};
/** The whole of a scenario, which an older build may not be able to finish. */
const lenient = (run) => async (ctx) => {
	try {
		await run(ctx);
	} catch (error) {
		if (!BEFORE) throw error;
		ctx.note(`before: stopped: ${String(error.message).split("\n")[0].slice(0, 160)}`);
	}
};

const box = (selector) =>
	`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), shown: b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none" }; })()`;
const apart = (a, b) => !a || !b || !a.shown || !b.shown || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
/** The box of an element's words, not of the element: a line of text as wide as it is written. */
const inked = (selector) =>
	`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el || !el.textContent.trim()) return null; const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); const s = getComputedStyle(el); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), shown: b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none" }; })()`;

/** Every piece of text on the page that can be seen and is set smaller than 12 px: its words and its size. */
const SMALL = `(() => { const out = []; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let node = walk.nextNode(); node; node = walk.nextNode()) { const text = node.textContent.trim(); const el = node.parentElement; if (!text || !el || el.closest("script, style, svg")) continue; const r = document.createRange(); r.selectNodeContents(node); const b = r.getBoundingClientRect(); if (b.width < 1 || b.height < 1 || b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth) continue; let seen = true; for (let up = el; up; up = up.parentElement) { const s = getComputedStyle(up); if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) < 0.05) { seen = false; break; } } if (!seen) continue; const px = parseFloat(getComputedStyle(el).fontSize); if (px < 11.99) out.push(text.slice(0, 24) + " " + px); } return [...new Set(out)]; })()`;

/** How tall the part of each word is that a press lands on, for the words matching the selectors: those under `least` px. */
const LOW_HITS = (selectors, least = 35) =>
	`(() => { const out = []; for (const el of document.querySelectorAll(${JSON.stringify(selectors)})) { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); if (b.width < 1 || b.height < 1 || s.visibility === "hidden" || s.pointerEvents === "none" || b.top < 0 || b.bottom > innerHeight) continue; const x = b.left + b.width / 2; const mid = b.top + b.height / 2; const mine = (y) => { const top = document.elementFromPoint(x, y); return !!top && (top === el || el.contains(top)); }; if (!mine(mid)) continue; let [up, down] = [0, 0]; while (up < 40 && mine(mid - up - 1)) up++; while (down < 40 && mine(mid + down + 1)) down++; if (up + down + 1 < ${least}) out.push((el.textContent.trim().slice(0, 18) || el.tagName) + " " + (up + down + 1)); } return out; })()`;

/** The player on the home quay on a clear day, the words round the scene up. */
const player = async (ctx, { phone = false, mode = "Creative" } = {}) => {
	const game = await ctx.open();
	if (phone) {
		await game.page.phone(844, 390);
		await game.reload();
	}
	await game.begin({ mode, name: "Mara Voe" });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3)]`);
	await game.waitDom(`getComputedStyle(document.querySelector("[data-corner]")).opacity === "1"`, { what: "the words round the scene to come up" });
	return game;
};

/** A town on open water with nothing of the land about it, the town's own tug kept to tow orders in. */
const town = async (ctx, { phone = false } = {}) => {
	const game = await ctx.open();
	if (phone) {
		await game.page.phone(844, 390);
		await game.reload();
	}
	await game.begin({ mode: "Creative", place: "Open Ocean" });
	await game.call(`g.testYardTug()`);
	await game.waitDom(`getComputedStyle(document.querySelector("[data-corner]")).opacity === "1"`, { what: "the words round the scene to come up" });
	return game;
};

export default [
	{
		name: "middle",
		about: "The news line, the tour's line and the race are one column: on a phone held sideways and on a desk, with the news two lines long, neither is written over the other",
		run: lenient(async (ctx) => {
			for (const phone of [true, false]) {
				try {
					const game = await player(ctx, { phone });
					const size = phone ? "phone" : "desk";
					// The tour again, from the Menu, and a long piece of news while its line is up.
					await game.dom(`document.querySelector("[data-tour-open]").click()`);
					await game.waitVisible("[data-tour]");
					for (const said of ["Field guide: sergeant major", "Field guide: sergeant major, seen off the quay in the morning with the tide coming in over the reef and the gulls working"]) {
						await game.dom(`window.__ui.news(${JSON.stringify(said)}, "good")`);
						await sleep(700);
						const [news, tour] = [await game.dom(inked("[data-news]")), await game.dom(box("[data-tour]"))];
						await shot(game, `01-middle-${size}-${said.length > 40 ? "long" : "short"}`);
						await check(ctx, `news clear of the tour (${size})`, () => truthy(apart(news, tour), `the news ${JSON.stringify(news)} and the tour ${JSON.stringify(tour)} apart`));
						await check(ctx, `news under the readouts (${size})`, async () => atLeast(news.y, (await game.dom(box("[data-status]"))).h, "the news below the readouts"));
					}
					// With the news gone the tour's line is where it was with one line of news over it.
					await game.dom(`window.__ui.news("Short", "good")`);
					await sleep(400);
					const during = await game.dom(box("[data-tour]"));
					await game.dom(`document.querySelector("[data-news]").removeAttribute("data-on")`);
					await sleep(100);
					await check(ctx, `the tour stays put (${size})`, async () => equal((await game.dom(box("[data-tour]"))).y, during.y, "the tour's line where it was"));
					await game.close();
				} catch (error) {
					// Against an older build one size stopping short does not stop the other being pictured.
					if (!BEFORE) throw error;
					ctx.note(`before: stopped (${phone ? "phone" : "desk"}): ${String(error.message).split("\n")[0].slice(0, 160)}`);
				}
			}
		}),
	},
	{
		name: "tips",
		about:
			"A corner word reached by keyboard writes its lines under the corner, clear of the readouts; with a build in hand the pointer says only what that deck does to it, beside the deck, and nothing the Supplier has already written out; with a kit part in hand a deck says nothing",
		run: lenient(async (ctx) => {
			const game = await town(ctx);
			await game.order(1);
			// Tab walks the corner's words from the first.
			await game.dom(`document.querySelector("[data-town-open]").focus()`);
			for (let n = 0; n < 4; n++) {
				await game.page.press("Tab");
				await sleep(150);
				const at = await game.dom(`document.activeElement?.closest("[data-corner]") ? document.activeElement.textContent : ""`);
				if (!at) break;
				const told = await game.dom(
					`(() => { const tip = document.querySelector("[data-tip]"); const t = tip.getBoundingClientRect(); const parts = [...document.querySelectorAll("[data-status] p > *")].map((el) => el.getBoundingClientRect()).filter((b) => b.width > 0); const corner = document.querySelector("[data-corner]").getBoundingClientRect(); return { on: tip.hasAttribute("data-on"), words: tip.innerText, top: t.top, right: t.right, cornerEnd: corner.bottom, over: parts.filter((b) => b.right > t.left && b.left < t.right && b.bottom > t.top && b.top < t.bottom).length, wide: innerWidth }; })()`,
				);
				if (n === 3) await shot(game, "01-corner-tip-desk");
				await check(ctx, `the tip of ${at}`, () => {
					truthy(told.on, `${at} says what it is`);
					equal(told.over, 0, `${at}: readouts under its tip`);
					atLeast(told.top, told.cornerEnd, `${at}: its tip under the corner`);
					atLeast(told.wide, told.right, `${at}: its tip on the page`);
				});
			}
			await game.dom(`document.activeElement.blur()`);
			// A House in hand, over the bare deck, in the view the base is planned from.
			await game.click(`[data-view="above"]`);
			await game.waitFor(`g.above && d.camera.y > 2`, { what: "the view to lift above the player" });
			await game.click("[data-supplier]");
			await game.click(`[data-tab="homes"]`);
			await game.click(`[data-build] button[data-id="house"]`);
			const bare = await game.g(`d.areas.filter((a) => a.use === "bare").map((a) => a.i)[0]`);
			const at = await game.deckAt(bare);
			await game.page.move(at.x + 4, at.y + 2);
			await game.page.move(at.x, at.y);
			await sleep(300);
			await shot(game, "02-aim-desk");
			const aim = await game.dom(
				`(() => { const tip = document.querySelector("[data-tip]"); const lines = (sel) => [...document.querySelectorAll(sel)].map((el) => el.textContent.trim().toLowerCase()).filter(Boolean); const t = tip.getBoundingClientRect(); const h = document.querySelector("[data-hand]").getBoundingClientRect(); return { on: tip.hasAttribute("data-on"), title: tip.querySelector("b")?.textContent ?? "", tip: lines("[data-tip] span"), hand: lines("[data-hand] span"), box: { l: t.left, t: t.top, r: t.right, b: t.bottom }, hand_: { l: h.left, t: h.top, r: h.right, b: h.bottom } }; })()`,
			);
			await check(ctx, "the pointer's lines with a House in hand", () => {
				truthy(aim.on, "the pointer says something of the deck");
				matches(aim.title, /house/i, "it names what is in hand");
				more(aim.hand.length, 2, "the Supplier has it written out");
				equal(
					aim.tip.filter((line) => aim.hand.includes(line)),
					[],
					"lines said twice",
				);
				falsy(
					aim.tip.some((line) => /in general|on this deck/.test(line)),
					"headings over the two lots of lines",
				);
				truthy(aim.box.l > at.x + 20 || aim.box.r < at.x - 20 || aim.box.b < at.y - 10 || aim.box.t > at.y + 10, `the tip ${JSON.stringify(aim.box)} off the deck at ${JSON.stringify(at)}`);
				truthy(aim.box.l >= aim.hand_.r || aim.box.b <= aim.hand_.t || aim.box.r <= aim.hand_.l || aim.box.t >= aim.hand_.b, "the tip off the Supplier's lines");
			});
			await game.close();

			// With a part of the kit in hand the deck under the pointer keeps quiet.
			const afoot = await player(ctx);
			await afoot.page.move(700, 520);
			await afoot.page.move(720, 500);
			await sleep(300);
			const plain = await afoot.dom(`document.querySelector("[data-tip]").hasAttribute("data-on") ? document.querySelector("[data-tip]").innerText : ""`);
			ctx.note(`a deck, empty-handed: ${JSON.stringify(plain.replace(/\n/g, " | "))}`);
			await afoot.page.press("1");
			await afoot.waitFor(`g.building()`, { what: "a part in hand" });
			await afoot.page.move(700, 520);
			await afoot.page.move(720, 500);
			await sleep(300);
			await shot(afoot, "01-kit-tip-desk");
			await check(ctx, "no deck tip while building", async () => falsy(await afoot.dom(`document.querySelector("[data-tip]").hasAttribute("data-on")`), "a tip over the deck with a part in hand"));
		}),
	},
	{
		name: "readouts",
		about: "Breath has a place kept for it, so the tier and the day are where they were above and under water; nothing written is under 12 px; a readout that is short says so in a word as well as in red",
		run: lenient(async (ctx) => {
			for (const phone of [false, true]) {
				try {
					const size = phone ? "phone" : "desk";
					const game = await player(ctx, { phone, mode: "Medium" });
					await sleep(400);
					const dry = { tier: await game.dom(box("[data-self] .tier")), end: await game.dom(box("[data-status]")), breath: await game.visible("[data-self-breath]") };
					await shot(game, `03-readouts-${size}-dry`);
					await check(ctx, `small text on foot (${size})`, async () => equal(await game.dom(SMALL), [], "text under 12 px"));
					await game.call(`g.testSwim(true)`);
					await game.waitFor(`d.swimmer.wet`);
					await game.page.press("c");
					await game.call(`g.swim(-1)`);
					await game.waitFor(`d.swimmer.depth > 0.3`, { what: "to be under the water" });
					await game.waitVisible("[data-self-breath]");
					await sleep(300);
					const wet = { tier: await game.dom(box("[data-self] .tier")), end: await game.dom(box("[data-status]")) };
					await shot(game, `03-readouts-${size}-under`);
					await check(ctx, `the tier keeps its place (${size})`, () => {
						falsy(dry.breath, "Breath shown on a dry deck");
						truthy(dry.tier?.shown, "the tier shown");
						equal(wet.tier, dry.tier, "the box of the tier, under water against above it");
					});
					// Other lines come and go in the water (what is near, the air meter that Breath stands in for): Breath itself moves nothing.
					await check(ctx, `Breath moves nothing (${size})`, async () => {
						const tall = await game.dom(
							`(() => { const air = document.querySelector("[data-self-breath]"); const status = document.querySelector(".vitals"); const was = air.hidden; air.hidden = true; const without = status.getBoundingClientRect().height; air.hidden = false; const withIt = status.getBoundingClientRect().height; air.hidden = was; return [without, withIt]; })()`,
						);
						equal(tall[0], tall[1], "the height of the line Breath is on, without it and with it");
					});
					await check(ctx, `small text in the water (${size})`, async () => equal(await game.dom(SMALL), [], "text under 12 px"));
					// The sheets and the lists are held to the same.
					for (const open of ["[data-menu-open]", "[data-help-open]"]) {
						await game.click(open, { dom: true });
						await sleep(300);
						await check(ctx, `small text behind ${open} (${size})`, async () => equal(await game.dom(SMALL), [], "text under 12 px"));
					}
					await game.close();
				} catch (error) {
					// Against an older build one size stopping short does not stop the other being pictured.
					if (!BEFORE) throw error;
					ctx.note(`before: stopped (${phone ? "phone" : "desk"}): ${String(error.message).split("\n")[0].slice(0, 160)}`);
				}
			}
			const game = await town(ctx);
			await game.waitDom(`!!document.querySelector('[data-explain="jobs"][data-short]')`, { what: "more jobs than residents" }).catch(() => {});
			// The town's readouts are behind the corner's word; the Supplier's list and the Town Hall are out with them.
			await game.click("[data-supplier]");
			await game.click(`[data-build] button[data-id]:not([hidden])`);
			await game.click("[data-town-open]");
			await game.waitVisible("[data-hud] .town", { what: "the town's readouts" });
			await sleep(400);
			await shot(game, "03-readouts-town-desk");
			await check(ctx, "small text with the town's readouts out", async () => equal(await game.dom(SMALL), [], "text under 12 px"));
			await game.click(`[data-town] [data-list="hall"]`);
			await game.waitVisible("[data-hall]");
			await sleep(400);
			await shot(game, "03-readouts-hall-desk");
			await check(ctx, "small text with the Town Hall out", async () => equal(await game.dom(SMALL), [], "text under 12 px"));
			await check(ctx, "short, in a word", async () => {
				const said = await game.dom(`(() => { const el = document.querySelector('[data-explain="jobs"][data-short]'); return el ? getComputedStyle(el, "::after").content : null; })()`);
				matches(String(said), /Unfilled|Short/, "what a short readout says beside its red");
			});
		}),
	},
	{
		name: "safe-area",
		about: "On a phone with a notch and a home bar the readouts, the corner, the Supplier and his list, a list, the prompts and the sticks all keep inside the safe area",
		run: lenient(async (ctx) => {
			const inset = { top: 0, left: 47, right: 47, bottom: 21 };
			const game = await ctx.open();
			await game.page.phone(844, 390);
			await game.page.send("Emulation.setSafeAreaInsetsOverride", { insets: inset });
			await game.reload();
			await game.begin({ mode: "Creative", name: "Mara Voe" });
			await sleep(500);
			await check(ctx, "the notch", async () =>
				equal(
					await game.dom(
						`getComputedStyle(document.documentElement).getPropertyValue("--safe-b") && (() => { const probe = document.createElement("div"); probe.style.cssText = "position:fixed;left:env(safe-area-inset-left,0px);top:0;width:1px;height:1px"; document.body.append(probe); const x = probe.getBoundingClientRect().left; probe.remove(); return x; })()`,
					),
					inset.left,
					"the notch the page is told of",
				),
			);
			/** How far each thing's words reach outside the safe area, if they do. */
			const outside = (selectors, scrolls = false) =>
				game.dom(
					`(() => { const out = {}; for (const sel of ${JSON.stringify(selectors)}) { for (const el of document.querySelectorAll(sel)) { const s = getComputedStyle(el); if (s.display === "none" || s.visibility === "hidden") continue; const r = document.createRange(); r.selectNodeContents(el); const b = el.children.length || el.textContent.trim() ? r.getBoundingClientRect() : el.getBoundingClientRect(); if (b.width < 1 || b.height < 1) continue; if (b.left < ${inset.left} - 0.5 || b.right > innerWidth - ${inset.right} + 0.5 || (!${scrolls} && b.bottom > innerHeight - ${inset.bottom} + 0.5)) out[sel] = [Math.round(b.left), Math.round(innerWidth - b.right), Math.round(innerHeight - b.bottom)]; } } return out; })()`,
				);
			await shot(game, "04-safe-area-phone-play");
			await check(ctx, "in play", async () =>
				equal(await outside(["[data-status] p > span", "[data-corner] button", "[data-supplier]", "[data-prompt] > *", ".touch-ring", ".touch-act", "[data-news]", "[data-tour]"]), {}, "words outside the safe area [left, right, bottom]"),
			);
			await game.click("[data-supplier]");
			await sleep(400);
			await shot(game, "04-safe-area-phone-supplier");
			await check(ctx, "the Supplier's list", async () => equal(await outside(["[data-supplier]", "[data-build] button", "[data-hand] > *"]), {}, "words outside the safe area [left, right, bottom]"));
			await game.click("[data-supplier]");
			await game.click("[data-menu-open]");
			await game.click(`[data-pause] [data-list="bag"]`);
			await game.waitVisible("[data-bag]");
			await sleep(400);
			await shot(game, "04-safe-area-phone-list");
			await check(ctx, "a list", async () => equal(await outside(["[data-bag] h2", "[data-bag] [data-panel-close]", "[data-bag] .body > *"], true), {}, "words outside the safe area [left, right]: the list scrolls"));
		}),
	},
	{
		name: "focus",
		about:
			"A word reached by keyboard wears a heavy underline that nothing else on the page wears, and what is chosen is marked by a chevron and its colour; on a desk the corner's words, the body's readouts and the start screen's words take a press 36 px tall, and the town's readouts a row each",
		run: lenient(async (ctx) => {
			const game = await ctx.open();
			await shot(game, "05-start-desk");
			ctx.note(`start screen, low: ${JSON.stringify(await game.dom(LOW_HITS("[data-menu] button")))}`);
			await check(ctx, "the start screen's words", async () => equal(await game.dom(LOW_HITS("[data-menu] button:not(.lobby button)")), [], "words with less than 36 px to press"));
			// The worlds and the characters stand in rows one under another: each has its own row's height to itself.
			await check(ctx, "the start screen's lists", async () => equal(await game.dom(LOW_HITS(".lobby button", 29)), [], "words with less than a row to press"));
			await game.click("[data-new]");
			await sleep(300);
			await check(ctx, "the start screen's choices", async () => equal(await game.dom(LOW_HITS("[data-menu] button:not(.lobby button)")), [], "words with less than 36 px to press"));
			// The characters stand here now, in rows one under another, like the worlds.
			await check(ctx, "the characters", async () => equal(await game.dom(LOW_HITS(".lobby button", 29)), [], "words with less than a row to press"));
			await game.reload();
			await game.begin({ mode: "Creative", name: "Mara Voe" });
			await game.waitDom(`getComputedStyle(document.querySelector("[data-corner]")).opacity === "1"`, { what: "the words round the scene to come up" });
			await check(ctx, "the corner's words", async () => equal(await game.dom(LOW_HITS("[data-corner] button")), [], "words with less than 36 px to press"));
			// The view in use is marked by its chevron and its colour, and is not underlined; the word the keyboard is on is.
			await game.dom(`document.querySelector("[data-town-open]").focus()`);
			await game.page.press("Tab");
			await game.page.press("Tab");
			await sleep(200);
			await shot(game, "05-focus-desk");
			const marks = await game.dom(
				`(() => { const line = (el) => { const s = getComputedStyle(el); return { line: s.textDecorationLine, thick: parseFloat(s.textDecorationThickness) || 0, mark: getComputedStyle(el, "::before").content, colour: s.color }; }; const on = document.activeElement; const chosen = document.querySelector('[data-view][aria-pressed="true"]'); const others = [...document.querySelectorAll("button")].filter((b) => b !== on && b.getBoundingClientRect().width > 0).map(line); return { focus: line(on), focused: on.textContent, chosen: line(chosen), plain: line(document.querySelector('[data-view][aria-pressed="false"]')), heaviest: Math.max(0, ...others.filter((o) => o.line.includes("underline")).map((o) => o.thick)) }; })()`,
			);
			await check(ctx, "focus against selection", () => {
				includes(marks.focus.line, "underline", `${marks.focused}, which has the keyboard, is underlined`);
				more(marks.focus.thick, marks.heaviest + 0.9, "its underline heavier than any other on the page");
				falsy(marks.chosen.line.includes("underline"), "the view in use underlined");
				includes(marks.chosen.mark, "›", "the view in use has its chevron");
				truthy(marks.chosen.colour !== marks.plain.colour, "the view in use has its colour");
			});
			await game.dom(`document.activeElement.blur()`);
			await game.close();
			const base = await town(ctx);
			await base.click("[data-supplier]");
			await base.click("[data-town-open]");
			await base.waitVisible("[data-hud] .town", { what: "the town's readouts" });
			await sleep(300);
			await shot(base, "05-focus-town-desk");
			await check(ctx, "the corner's words and the body's readouts", async () => equal(await base.dom(LOW_HITS("[data-corner] button, [data-self] [data-explain]")), [], "words with less than 36 px to press"));
			const tab = await base.dom(
				`(() => { const s = getComputedStyle(document.querySelector('[data-tab][aria-selected="true"]')); return { line: s.textDecorationLine, mark: getComputedStyle(document.querySelector('[data-tab][aria-selected="true"]'), "::before").content }; })()`,
			);
			await check(ctx, "the open tab", () => {
				falsy(tab.line.includes("underline"), "the open tab underlined");
				includes(tab.mark, "›", "the open tab has its chevron");
			});
			// The town's readouts stand in rows one under another, behind the corner's word: each has its own row's height to itself.
			await check(ctx, "the town's readouts", async () => equal(await base.dom(LOW_HITS("[data-hud] .town [data-explain]", 25)), [], "readouts with less than a row to press"));
		}),
	},
	{
		name: "keys",
		about:
			"Controls lists the keys for where the player is, a group at a time; a key is a word that can be pressed and typed again: Fish moved to another key changes the prompt and what the key does, is remembered, and Reset puts it back; walking goes by where a key is, not what is printed on it",
		run: lenient(async (ctx) => {
			for (const phone of [false, true]) {
				try {
					const game = await player(ctx, { phone });
					const size = phone ? "phone" : "desk";
					await game.click("[data-menu-open]");
					await game.click("[data-help-open]");
					await game.waitVisible("[data-help]");
					await sleep(300);
					await shot(game, `06-controls-${size}`);
					if (phone) {
						await check(ctx, "a finger's controls", async () => falsy(await game.exists("[data-rebind]"), "keys to change, on a phone"));
						await game.close();
						continue;
					}
					const rows = () =>
						game.dom(
							`({ group: document.querySelector('[data-help-group][aria-selected="true"]')?.textContent ?? "", groups: [...document.querySelectorAll("[data-help-group]")].map((b) => b.textContent), rows: document.querySelectorAll("[data-help-keys] > div").length, fish: document.querySelector('[data-rebind="fish"]')?.textContent ?? "", feed: document.querySelector('[data-rebind="feed"]')?.textContent ?? "" })`,
						);
					const first = await rows();
					await check(ctx, "the keys for on foot", () => {
						equal(first.group, "On foot", "the group that is out, on the quay");
						equal(first.groups, ["On foot", "In the water", "At the helm", "Building", "From above", "Lists"], "the groups");
						truthy(first.rows > 8 && first.rows < 30, `a group's lines, not the whole list (${first.rows})`);
						equal(first.fish, "F", "Fish, as the table has it");
					});
					// Fish goes to G: the word is pressed, then the key.
					await game.click(`[data-rebind="fish"]`);
					await check(ctx, "waiting for a key", async () => matches(await game.text(`[data-rebind="fish"]`), /PRESS A KEY/i, "the key says it is waiting"));
					await shot(game, "06-controls-waiting-desk");
					await game.page.press("g");
					await sleep(200);
					const moved = await rows();
					await check(ctx, "Fish on G", () => {
						equal(moved.fish, "G", "Fish");
						equal(moved.feed, "F", "Feed, which had G, has F");
					});
					await check(ctx, "remembered", async () => equal(JSON.parse((await game.dom(`localStorage.getItem("free-at-sea:keys:1")`)) ?? "{}"), { fish: "KeyG", feed: "KeyF" }, "what is saved"));
					await game.page.press("Escape");
					await game.waitHidden("[data-help]");
					// The prompt names the new key, and the new key fishes.
					await game.waitDom(`!!document.querySelector('[data-prompt] [data-act="fish"]')`, { what: "Fish among the prompts" });
					await shot(game, "06-prompt-rebound-desk");
					await check(ctx, "the prompt", async () => equal(await game.dom(`document.querySelector('[data-prompt] [data-act="fish"] i').textContent`), "G", "the key beside Fish"));
					await game.dom(`(() => { const g = window.__game(); window.__asked = []; const act = g.act; g.act = (what) => { window.__asked.push(what); return act(what); }; })()`);
					await game.page.press("g");
					await game.page.press("f");
					await sleep(100);
					await check(ctx, "the act", async () => equal(await game.dom(`window.__asked`), ["fish", "feed"], "what G and then F asked of the game"));
					// Walking goes by the key's place: on an AZERTY board the key where W is prints Z, and the one that prints W is elsewhere.
					const spot = () => game.g(`({ x: d.me.x, z: d.me.z })`);
					const key = (type, name, code) => game.page.send("Input.dispatchKeyEvent", { type, key: name, code, text: type === "keyDown" ? name : undefined, windowsVirtualKeyCode: name.toUpperCase().charCodeAt(0) });
					const walk = async (name, code) => {
						// Standing still first: a walker takes a moment to stop.
						await sleep(600);
						const from = await spot();
						await key("keyDown", name, code);
						await sleep(500);
						await key("keyUp", name, code);
						const to = await spot();
						return Math.hypot(to.x - from.x, to.z - from.z);
					};
					const byPlace = await walk("z", "KeyW");
					const byLetter = await walk("w", "KeyZ");
					await check(ctx, "walking by place", () => {
						more(byPlace, 0.05, "metres walked on the key where W is, printed Z");
						equal(Math.round(byLetter * 100), 0, "metres walked on a key printed W that is somewhere else");
					});
					await check(ctx, "the walking keys named", async () => matches(await game.text("[data-prompt]"), /Z A S D/, "the prompt, once the key has been pressed"));
					// In the water Controls opens on the water's keys; Reset puts Fish back.
					await game.call(`g.testSwim(true)`);
					await game.waitFor(`d.swimmer.wet`);
					await game.page.press("?");
					await game.waitVisible("[data-help]");
					await sleep(200);
					await shot(game, "06-controls-water-desk");
					await check(ctx, "the keys for the water", async () => equal((await rows()).group, "In the water", "the group that is out, swimming"));
					await game.click(`[data-help-group="foot"]`);
					await game.click("[data-keys-reset]");
					await check(ctx, "Reset", async () => {
						equal((await rows()).fish, "F", "Fish, after Reset");
						equal(await game.dom(`localStorage.getItem("free-at-sea:keys:1")`), null, "what is saved");
					});
					await game.close();
				} catch (error) {
					// Against an older build one size stopping short does not stop the other being pictured.
					if (!BEFORE) throw error;
					ctx.note(`before: stopped (${phone ? "phone" : "desk"}): ${String(error.message).split("\n")[0].slice(0, 160)}`);
				}
			}
		}),
	},
	{
		name: "journal",
		about:
			"The journal lists what has been found by place and by habitat, each with its own count, and says of the rest only where to look, never its name; the tree has one word for itself, on the corner, in what the word says of itself, over the sheet and in the Menu",
		run: lenient(async (ctx) => {
			for (const phone of [false, true]) {
				try {
					const size = phone ? "phone" : "desk";
					const game = await player(ctx, { phone });
					// Two of the reef and one of the open water are seen; the rest are not.
					await game.call(`g.testSee?.(["tang", "sergeant", "dolphin"])`).catch(() => {});
					await game.click("[data-menu-open]");
					await game.click(`[data-pause] [data-list="journal"]`, { dom: true });
					await game.waitVisible("[data-journal]");
					await sleep(300);
					await shot(game, `07-journal-${size}`);
					const page = await game.dom(
						`({ count: document.querySelector("[data-journal-count]").textContent, heads: [...document.querySelectorAll("[data-journal-list] h3")].map((h) => h.textContent.trim().replace(/\\s+/g, " ")), more: [...document.querySelectorAll("[data-journal-more]")].map((m) => m.textContent), text: document.querySelector("[data-journal-list]").textContent, found: [...document.querySelectorAll("[data-journal-list] [data-entry] b")].map((b) => b.textContent) })`,
					);
					await check(ctx, `the journal's heads (${size})`, () => {
						matches(page.count, /^\d+ of \d+ found$/, "the count of everything");
						const reef = Number(/^Reef (\d+) of 19$/.exec(page.heads.find((head) => head.startsWith("Reef")) ?? "")?.[1] ?? NaN);
						atLeast(reef, 2, `the reef's own count, among ${JSON.stringify(page.heads)}`);
						truthy(
							page.heads.some((head) => /^Open water \d+ of 15$/.test(head)),
							"the open water's own count",
						);
						truthy(page.heads.includes("The wreck 0 of 7"), "a place's own count");
						truthy(page.more.includes(`${19 - reef} more · On the seabed in warm water, swum close to`), `where to look for the rest of the reef, among ${JSON.stringify(page.more)}`);
					});
					// Everything there is to find, by name: none of what is still out there is named in the list as it stood.
					await game.call(`g.testKnown()`);
					const all = await game.g(`g.journal().found.map((each) => each.title)`);
					await check(ctx, `nothing unfound is named (${size})`, () => {
						more(all.length, 50, "entries there are");
						equal(
							all.filter((title) => !page.found.includes(title) && page.text.includes(title)),
							[],
							"names of things not yet found, in the list",
						);
					});
					await game.close();
				} catch (error) {
					// Against an older build one size stopping short does not stop the other being pictured.
					if (!BEFORE) throw error;
					ctx.note(`before: stopped (${phone ? "phone" : "desk"}): ${String(error.message).split("\n")[0].slice(0, 160)}`);
				}
			}
			const base = await town(ctx);
			await sleep(200);
			await shot(base, "07-tree-desk");
			const word = await base.dom(
				`({ word: document.querySelector("[data-tech-open]").textContent, title: document.querySelector("[data-tech-open]").dataset.aboutTitle, sheet: document.querySelector("[data-tech] h2").textContent, menu: document.querySelector('[data-list="tech"]').textContent })`,
			);
			await check(ctx, "one word for the tree", () => equal([word.title, word.sheet, word.menu], [word.word, word.word, word.word], "the tip's title, the sheet's and the Menu's, against the corner's word"));
		}),
	},
	{
		name: "kit-groups",
		about:
			"The bar of parts is nine pictures along the foot of the view with nothing written on it, clear of the prompts and the sticks on a desk and on a phone held sideways; a part in hand is marked and brings out drawn signs for what the hand can do; the picker shows every part as a picture in its groups (Build, Fit, Live) with nothing written but the name of the one pointed at, and a part picked or dragged from it goes into the bar",
		run: lenient(async (ctx) => {
			for (const phone of [false, true]) {
				try {
					const size = phone ? "phone" : "desk";
					const game = await player(ctx, { phone });
					await game.waitVisible("[data-hotbar] [data-slot]");
					await game.waitDom(`[...document.querySelectorAll("[data-hotbar] [data-slot] img")].every((img) => img.complete && img.naturalWidth > 0)`, { what: "the bar's nine pictures to be drawn" });
					await sleep(300);
					await shot(game, `08-bar-idle-${size}`);
					const bar = () =>
						game.dom(
							`(() => { const seen = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight; }; const nav = document.querySelector("[data-hotbar]"); const slots = [...nav.querySelectorAll("[data-slot]")]; return { slots: slots.length, onPage: slots.filter(seen).length, written: nav.querySelector(".slots").innerText.trim(), named: slots.filter((b) => b.getAttribute("aria-label")).length, pressed: slots.findIndex((b) => b.getAttribute("aria-pressed") === "true"), signs: [...nav.querySelectorAll(".hints button")].filter(seen).map((b) => b.dataset.do), boxed: slots.filter((b) => { const s = getComputedStyle(b); return s.borderTopWidth !== "0px" || (s.backgroundColor !== "rgba(0, 0, 0, 0)" && s.backgroundColor !== "transparent"); }).length, more: seen(nav.querySelector("[data-picker-open]")) }; })()`,
						);
					const idle = await bar();
					await check(ctx, `the bar with an empty hand (${size})`, async () => {
						equal([idle.slots, idle.onPage, idle.named], [9, 9, 9], "nine places, all on the page, each named for a screen reader");
						equal([idle.written, idle.pressed, idle.signs, idle.boxed], ["", -1, [], 0], "nothing written on it, none in hand, no signs yet, and no box round any place");
						truthy(idle.more, "the way into the picker is on the page");
						for (const other of ["[data-prompt]", ".touch-pad", ".touch-right", "[data-supplier]", "[data-news]"]) truthy(apart(await game.dom(box("[data-hotbar] .slots")), await game.dom(box(other))), `the bar is clear of ${other}`);
					});
					if (phone) await check(ctx, "a finger can press each place (phone)", async () => equal(await game.dom(LOW_HITS("[data-hotbar] [data-slot], [data-hotbar] [data-picker-open]")), [], "places too low to press"));
					// A wall in hand: its place marked, the signs for what the hand can do above the bar.
					await game.click(`[data-hotbar] [data-slot="1"]`);
					await game.waitDom(`document.querySelector('[data-hotbar] [data-slot="1"]').getAttribute("aria-pressed") === "true"`, { what: "the wall's place to be marked" });
					await sleep(300);
					await shot(game, `08-bar-hand-${size}`);
					const hand = await bar();
					await check(ctx, `a part in hand (${size})`, async () => {
						equal(await game.call(`g.testBlocks().building`), "wall", "a tap on the bar's second place takes the wall in hand");
						equal(hand.signs, phone ? ["place", "dig", "turn", "style", "paint", "pass", "undo"] : ["turn", "style", "paint", "pass"], "the signs: turn, style, paint, solid; and for a finger, set down, take away and undo");
						equal(hand.written, "", "still nothing written on the bar");
						truthy(apart(await game.dom(box("nav[data-hotbar]")), await game.dom(box("[data-prompt]"))), "the bar and its signs clear of the prompts");
					});
					// The picker: every part a picture, in its groups, nothing written but the name of the one pointed at.
					await game.click(`[data-hotbar] [data-picker-open]`);
					await game.waitVisible("[data-picker]");
					await game.waitDom(`[...document.querySelectorAll('[data-picker] [data-part] img')].every((img) => img.complete && img.naturalWidth > 0)`, { what: "every part's picture to be drawn" });
					await sleep(300);
					await shot(game, `08-picker-${size}`);
					const picker = await game.dom(
						`(() => { const sheet = document.querySelector("[data-picker]"); const tiles = [...sheet.querySelectorAll("[data-part]")]; return { groups: [...sheet.querySelectorAll(".group")].filter((g) => !g.hidden).map((g) => g.getAttribute("aria-label")), parts: sheet.querySelectorAll(".groups [data-part]").length, wide: tiles.every((t) => { const b = t.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }), reach: sheet.scrollHeight <= sheet.clientHeight + 1 || getComputedStyle(sheet).overflowY === "auto", written: [...sheet.querySelectorAll(".groups, .variants, .paints")].map((el) => el.innerText.trim()).join(""), barUp: (() => { const b = document.querySelector("[data-hotbar] .slots").getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!top?.closest("[data-hotbar]"); })() }; })()`,
					);
					await check(ctx, `the picker (${size})`, () => {
						equal(picker.groups.slice(0, 3), ["Build", "Fit", "Live"], "the groups, in order, named for a screen reader");
						equal([picker.parts, picker.written], [29, ""], "every part there is (the Drone dock among them), and none of it written out");
						truthy(picker.wide && picker.reach, "every picture within the page, or a scroll away");
						truthy(picker.barUp, "the bar still on top, to be filled");
					});
					// A part of Live picked: it goes into the place of the bar that is chosen, and is in hand.
					await game.click(`[data-picker] [data-part="tank"]`);
					await check(ctx, `a part picked (${size})`, async () => {
						const now = await game.call(`g.testBlocks()`);
						equal([now.bar[1], now.building], ["tank", "tank"], "the water tank is in the bar's second place, in hand");
						matches(await game.dom(`document.querySelector("[data-picker] .told b").textContent`), /Water tank/, "and it is named");
					});
					if (!phone) {
						// Dragged from the picker onto the last place of the bar.
						const [from, to] = [await game.centre(`[data-picker] [data-part="bunk"]`), await game.centre(`[data-hotbar] [data-slot="8"]`)];
						await game.page.drag(from[0], from[1], to[0], to[1], 10);
						await check(ctx, "a part dragged onto the bar (desk)", async () => equal((await game.call(`g.testBlocks()`)).bar[8], "bunk", "the bunk is in the last place"));
					}
					await sleep(200);
					await shot(game, `08-picker-picked-${size}`);
					await game.click(`[data-picker] [data-picker-close]`);
					await game.waitHidden("[data-picker]");
					await game.close();
				} catch (error) {
					// Against an older build one size stopping short does not stop the other being pictured.
					if (!BEFORE) throw error;
					ctx.note(`before: stopped (${phone ? "phone" : "desk"}): ${String(error.message).split("\n")[0].slice(0, 160)}`);
				}
			}
		}),
	},
	{
		name: "sounds",
		about: "Sounds as words, in Settings: with it on, thunder is said on the news line with the way it came from, and the dusk cue is said; with it off, neither",
		timeout: 120000,
		run: lenient(async (ctx) => {
			for (const phone of [false, true]) {
				try {
					const size = phone ? "phone" : "desk";
					const game = await player(ctx, { phone });
					// Off, as it is until asked for: a sound says nothing.
					await game.dom(`window.__ui.news("")`);
					await game.dom(`window.__ui.heard?.("thunder", "left")`);
					await check(ctx, `off (${size})`, async () => equal(await game.words("[data-news]"), "", "the news line after thunder, with the setting off"));
					await game.click("[data-menu-open]");
					await game.waitVisible("[data-pause]");
					await check(ctx, `the setting (${size})`, async () => {
						matches(await game.text(`[data-set="captions"]`), /^OFF$/i, "Sounds as words, to begin with");
						await game.click(`[data-set="captions"]`, { dom: true });
						matches(await game.text(`[data-set="captions"]`), /^ON$/i, "Sounds as words, pressed");
					});
					await sleep(200);
					await shot(game, `09-setting-${size}`);
					await game.page.press("Escape");
					await game.waitHidden("[data-pause]");
					// A storm: the thunder is said, with the way it came from.
					await game.call(`g.setWeather("Storm")`);
					await check(ctx, `thunder (${size})`, async () => {
						const said = await game.waitText("[data-news]", /^THUNDER · (AHEAD|BEHIND|LEFT|RIGHT)$/i, { timeout: 60000 });
						await shot(game, `09-thunder-${size}`);
						ctx.note(`${size}: ${said}`);
						equal(await game.dom(`document.querySelector("[data-news]").dataset.sound`), "thunder", "the line is marked as a sound");
					});
					// Night falling.
					await game.call(`[g.setWeather("Clear"), g.testNight(0.3)]`);
					await sleep(7000);
					await game.call(`g.testNight(0.74)`);
					await check(ctx, `dusk (${size})`, async () => matches(await game.waitText("[data-news]", /DUSK/i, { timeout: 20000 }), /^DUSK$/i, "the dusk cue, said"));
					await game.close();
				} catch (error) {
					// Against an older build one size stopping short does not stop the other being pictured.
					if (!BEFORE) throw error;
					ctx.note(`before: stopped (${phone ? "phone" : "desk"}): ${String(error.message).split("\n")[0].slice(0, 160)}`);
				}
			}
		}),
	},
	{
		name: "picture",
		about:
			"Picture, by its key or from the Menu: nothing but the scene has a box on the page, the view lifts off the body, the hour it is lit for steps round the clock while the day stays where it was, the key again makes a PNG, and Escape puts everything back",
		run: lenient(async (ctx) => {
			/** Everything on the page that takes up room and can be seen, but the scene itself. */
			const BOXES = `[...document.body.querySelectorAll("*")].filter((el) => { if (el.matches("canvas[data-tessellate], script, style")) return false; const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.display !== "none" && s.visibility !== "hidden"; }).map((el) => el.tagName + "." + el.className).slice(0, 12)`;
			for (const phone of [false, true]) {
				try {
					const size = phone ? "phone" : "desk";
					const game = await player(ctx, { phone });
					// A picture is not let out of the browser's own folder by a test.
					await game.page.send("Page.setDownloadBehavior", { behavior: "deny" }).catch(() => {});
					const key = (code, name) => game.page.send("Input.dispatchKeyEvent", { type: "keyDown", key: name, code }).then(() => game.page.send("Input.dispatchKeyEvent", { type: "keyUp", key: name, code }));
					const before = await game.g(`({ above: g.above, cycle: d.cycle ?? null })`);
					await shot(game, `10-before-picture-${size}`);
					if (phone) {
						await game.click("[data-menu-open]");
						await game.click("[data-picture-open]");
					} else await key("Backslash", "\\");
					await game.waitDom(`document.body.hasAttribute("data-picture")`, { what: "Picture" });
					await sleep(600);
					await shot(game, `10-picture-${size}`);
					await check(ctx, `nothing but the scene (${size})`, async () => equal(await game.dom(BOXES), [], "what else has a box on the page"));
					await check(ctx, `the view off the body (${size})`, async () => equal(await game.g(`g.above`), true, "the view, lifted"));
					// The hour steps; the day does not.
					const hour = await game.call(`g.pictureHour(0)`);
					if (!phone) for (let n = 0; n < 7; n++) await key("BracketRight", "]");
					else await game.call(`g.pictureHour(7)`);
					await sleep(600);
					await shot(game, `10-picture-later-${size}`);
					await check(ctx, `the hour (${size})`, async () => {
						equal(await game.call(`g.pictureHour(0)`), (hour + 7) % 24, "the hour the scene is lit for, seven on");
						if (before.cycle !== null) truthy(Math.abs((await game.g(`d.cycle`)) - before.cycle) < 0.05, "the day itself, where it was");
					});
					// The key again: a PNG of what is drawn. (A finger taps the scene, which saves it and leaves.)
					if (phone) await game.dom(`window.__pictureSnap?.()`);
					else await key("Backslash", "\\");
					await check(ctx, `a PNG (${size})`, async () => {
						const made = await game.waitDom(`window.__picture ?? null`, { what: "a picture to be made" });
						equal(made.type, "image/png", "its type");
						equal(made.head, [137, 80, 78, 71, 13, 10, 26, 10], "its first bytes: a PNG's");
						more(made.size, 20000, "its size, in bytes: a drawn scene, not a blank one");
						matches(made.name, /^free-at-sea-[\d-]+\.png$/, "its name");
						ctx.note(`${size}: ${made.name}, ${Math.round(made.size / 1024)} kB`);
					});
					await game.page.press("Escape");
					await game.waitDom(`!document.body.hasAttribute("data-picture")`, { what: "Picture to be left" });
					await check(ctx, `put back (${size})`, async () => {
						equal(await game.g(`g.above`), before.above, "the view, as it was");
						truthy(await game.visible("[data-status]"), "the readouts back");
					});
					await game.close();
				} catch (error) {
					// Against an older build one size stopping short does not stop the other being pictured.
					if (!BEFORE) throw error;
					ctx.note(`before: stopped (${phone ? "phone" : "desk"}): ${String(error.message).split("\n")[0].slice(0, 160)}`);
				}
			}
		}),
	},
	{
		name: "steer",
		about: "A mark tapped on the chart can be steered for: it is kept when the chart is shut, the hint line says its name, how far and which way, the helm gains the bearing, the word again lets it go, and arriving lets it go",
		run: lenient(async (ctx) => {
			for (const phone of [false, true]) {
				try {
					const size = phone ? "phone" : "desk";
					const game = await player(ctx, { phone });
					const openChart = async () => {
						await game.click("[data-menu-open]");
						await game.click(`[data-pause] [data-list="chart"]`, { dom: true });
						await game.waitVisible("[data-chart]");
						await sleep(500);
					};
					await openChart();
					// The nearest survey site that is on the chart as it opens.
					const site = await game.dom(
						`(() => { const chart = window.__game().chart(); const box = document.querySelector("[data-chart-canvas]").getBoundingClientRect(); return chart.sites.filter((s) => !s.taken).map((s) => ({ ...s, at: window.__chartPoint(s.x, s.z), far: Math.hypot(s.x - chart.me.x, s.z - chart.me.z) })).filter((s) => s.at.x > box.left + 60 && s.at.x < box.right - 60 && s.at.y > box.top + 90 && s.at.y < box.bottom - 90).sort((a, b) => a.far - b.far)[0] ?? null; })()`,
					);
					truthy(site, "a survey site on the chart");
					await game.page.click(site.at.x, site.at.y);
					await sleep(200);
					await check(ctx, `a mark tapped (${size})`, async () => {
						matches(await game.text("[data-chart-note]"), new RegExp(`^SITE · SITE ${site.n + 1} `, "i"), "what the chart says of it");
						matches(await game.text("[data-chart-steer]"), /^STEER FOR$/i, "the word that steers for it");
					});
					await shot(game, `11-chart-picked-${size}`);
					await game.click("[data-chart-steer]");
					await sleep(200);
					await shot(game, `11-chart-steered-${size}`);
					await check(ctx, `steered for (${size})`, async () => {
						matches(await game.text("[data-chart-steer]"), /STEERED FOR$/i, "the word, once it is");
						matches(await game.text("[data-chart-note]"), /^STEERED FOR · SITE · SITE/i, "the chart's line");
						equal((await game.call(`g.steeredFor()`)).label, `Site ${site.n + 1}`, "what the game is steering for");
					});
					await game.page.press("Escape");
					await game.waitHidden("[data-chart]");
					// Shut, it is kept: the hint line under the readouts says it.
					await check(ctx, `the hint line (${size})`, async () => {
						const line = await game.waitText("[data-self-hint]", /SITE/i);
						matches(line, new RegExp(`^SITE ${site.n + 1} · \\d+ M · (AHEAD|BEHIND|LEFT|RIGHT)$`, "i"), "the hint line");
						ctx.note(`${size}: ${line}`);
					});
					await sleep(700);
					await shot(game, `11-hint-${size}`);
					// At the helm the instruments gain the bearing to it.
					await game.call(`[g.testVessel("tug"), g.setAbove(false), g.testRun(0.5)]`);
					await game.waitVisible("[data-helm]");
					// (On a small window the instruments are up under the news with no room to spare: there the hint line alone says it.)
					if (!phone) await check(ctx, `the helm (${size})`, async () => matches(await game.waitText("[data-helm-steer]", /SITE/i), new RegExp(`^SITE ${site.n + 1} \\|? ?\\d{3}° ?\\|? ?(N|NE|E|SE|S|SW|W|NW)$`, "i"), "the helm's line for the mark"));
					await sleep(300);
					await shot(game, `11-helm-${size}`);
					// The chart again: the mark is still the one picked, and the same word lets it go; picked again, it is steered for again.
					await openChart();
					await check(ctx, `kept (${size})`, async () => matches(await game.text("[data-chart-note]"), /^STEERED FOR · SITE · SITE/i, "the chart's line on opening again"));
					await game.click("[data-chart-steer]");
					await check(ctx, `let go (${size})`, async () => equal(await game.call(`g.steeredFor()`), null, "what the game is steering for, after the word again"));
					await game.click("[data-chart-steer]");
					await game.page.press("Escape");
					await game.waitHidden("[data-chart]");
					// Arriving lets it go.
					await game.call(`g.testSail(${site.x} + 0.6, ${site.z})`);
					await check(ctx, `arrival (${size})`, async () => {
						await game.waitFor(`g.steeredFor() === null`, { what: "the mark to be let go on arrival" });
						falsy(await game.visible("[data-helm-steer]"), "the bearing still at the helm");
						matches(await game.text("[data-self-hint]"), /^(?!SITE)/i, "the hint line, after");
					});
					await game.close();
				} catch (error) {
					// Against an older build one size stopping short does not stop the other being pictured.
					if (!BEFORE) throw error;
					ctx.note(`before: stopped (${phone ? "phone" : "desk"}): ${String(error.message).split("\n")[0].slice(0, 160)}`);
				}
			}
		}),
	},
];
