/**
 * The screens round the game on a phone, held on its side at three sizes and upright: few words, few buttons, the
 * one that matters most in reach and a thumb's size, nothing over anything else, and every list and sheet of the
 * Menu opened and shut with a tap.
 *
 * Each check is made at each size on the same screen, the phone turned between them; the pictures are saved to
 * test-results/shots/phone (one a screen and size).
 */
import { join } from "node:path";
import { atLeast, atMost, equal, falsy, truthy } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

const SIDEWAYS = [
	[740, 360],
	[844, 390],
	[932, 430],
];
const UPRIGHT = [390, 844];
const ALL = [...SIDEWAYS, UPRIGHT];
const SHOTS = "test-results/shots/phone";

/**
 * What a player sees: the words written where they show (not hidden, not off the screen, not under something
 * else), and each button or box to type in, with its place and whether it is wholly on the screen and on top.
 */
const SEEN = `(() => {
	const shown = (el) => { for (let up = el; up; up = up.parentElement) { const s = getComputedStyle(up); if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) < 0.05) return false; } return true; };
	const onTop = (el, x, y) => { const top = document.elementFromPoint(x, y); return !!top && (top === el || el.contains(top) || top.contains(el)); };
	const inView = (b) => b.width > 0 && b.height > 0 && b.bottom > 1 && b.right > 1 && b.top < innerHeight - 1 && b.left < innerWidth - 1;
	let words = 0;
	const said = [];
	const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	for (let node; (node = walk.nextNode()); ) {
		const text = node.textContent.trim();
		const el = node.parentElement;
		if (!text || !el || el.closest("script, style, svg") || !shown(el)) continue;
		const range = document.createRange();
		range.selectNodeContents(node);
		const b = range.getBoundingClientRect();
		if (!inView(b) || !onTop(el, Math.min(innerWidth - 1, Math.max(0, b.x + b.width / 2)), Math.min(innerHeight - 1, Math.max(0, b.y + b.height / 2)))) continue;
		words += text.split(/\\s+/).length;
		said.push(text);
	}
	const buttons = [...document.querySelectorAll("button, input")]
		.filter((el) => shown(el) && inView(el.getBoundingClientRect()))
		.map((el) => {
			const b = el.getBoundingClientRect();
			const x = Math.min(innerWidth - 1, b.x + b.width / 2), y = Math.min(innerHeight - 1, b.y + b.height / 2);
			return { label: (el.getAttribute("aria-label") || el.textContent.trim() || el.placeholder || el.tagName).slice(0, 24), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), whole: b.left >= -0.5 && b.top >= -0.5 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5, top: onTop(el, x, y) };
		})
		.filter((one) => one.top);
	return { words, said: said.join(" | ").slice(0, 400), buttons };
})()`;

/** Two boxes that share more than a pixel. */
const over = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1;

/** A selector's box and whether it is wholly on the screen and on top at its middle. */
const reach = (selector) =>
	`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; const b = el.getBoundingClientRect(); const s = getComputedStyle(el); const x = Math.min(innerWidth - 1, b.x + b.width / 2), y = Math.min(innerHeight - 1, b.y + b.height / 2); const top = document.elementFromPoint(x, y); return { w: Math.round(b.width), h: Math.round(b.height), shown: b.width > 0 && s.display !== "none" && s.visibility !== "hidden", whole: b.left >= -0.5 && b.top >= -0.5 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5, top: !!top && (top === el || el.contains(top)) }; })()`;

/** Turns the phone to a size, and lets the page lay itself out again. */
const turn = async (game, [w, h]) => {
	await game.page.phone(w, h);
	await sleep(450);
};

/**
 * The checks of one screen at one size: at most so many words and buttons, the main ones on the screen, on top
 * and a thumb's size, and no two buttons over each other.
 */
const screen = async (ctx, game, name, size, { words, buttons, main = [] }) => {
	await game.page.screenshot(join(SHOTS, `${name}-${size.join("x")}.png`));
	const seen = await game.dom(SEEN);
	const at = `${name} at ${size.join("×")}`;
	ctx.note(`${at}: ${seen.words} words, ${seen.buttons.length} buttons`);
	atMost(seen.words, words, `words on ${at} (${seen.said})`);
	atMost(seen.buttons.length, buttons, `buttons on ${at} (${seen.buttons.map((b) => b.label).join(", ")})`);
	for (const selector of main) {
		const box = await game.dom(reach(selector));
		truthy(box?.shown, `${selector} shown on ${at}`);
		truthy(box.whole, `${selector} wholly on the screen on ${at}, without scrolling: ${JSON.stringify(box)}`);
		truthy(box.top, `${selector} on top, not under anything, on ${at}`);
		atLeast(Math.min(box.w, box.h), 44, `${selector}'s size on ${at}`);
	}
	const lying = [];
	for (const [n, a] of seen.buttons.entries()) for (const b of seen.buttons.slice(n + 1)) if (over(a, b)) lying.push(`${a.label} / ${b.label}`);
	equal(lying, [], `buttons over one another on ${at}`);
};

const PHONE = "matchMedia('(any-pointer: coarse) and (max-height: 30rem), (any-pointer: coarse) and (max-width: 47.99rem)').matches";

export default [
	{
		name: "start",
		about: "The title is the name and Play over a row of small words; a new world is one screen, Start at its foot; the survey is a site at a time and Establish; each at every size, held either way",
		timeout: 240000,
		async run(ctx) {
			const game = await ctx.open();
			for (const size of ALL) {
				await turn(game, size);
				equal(await game.dom(PHONE), true, `the phone's layout at ${size.join("×")}`);
				await screen(ctx, game, "title", size, { words: 9, buttons: 4, main: ["[data-play]"] });
				falsy(await game.visible("[data-continue]"), "Continue left to Play");
			}
			// Play with no saved world begins a new one.
			await game.click("[data-play]");
			await until(() => game.dom(`document.querySelector("[data-menu]").dataset.step !== "start"`), { what: "the new world's screen" });
			for (const size of ALL) {
				await turn(game, size);
				// The looks are a row of numbered cards that slides: a wider screen shows more of them.
				await screen(ctx, game, "new world", size, { words: 36, buttons: 30, main: ["[data-start]", "[data-back]", "[data-name]"] });
				falsy(await game.visible("[data-next]"), "no Next: it is one screen");
				truthy(await game.visible("[data-seas]"), "the seas on the same screen as the name");
				falsy(await game.visible(".title"), "the name of the game out of the way");
			}
			// The seed and One sea are behind More: a sign, not a word. Opened, they take a row of their own, in reach.
			await game.click("[data-world-more]");
			for (const size of ALL) {
				await turn(game, size);
				await screen(ctx, game, "new world more", size, { words: 40, buttons: 32, main: ["[data-start]", "[data-seed]", "[data-one]"] });
			}
			await game.click("[data-world-more]");
			falsy(await game.visible("[data-seed]"), "the seed put away again");
			await game.choose("seas", "Coral Isles");
			await game.click("[data-start]");
			await game.waitDom(`document.body.dataset.screen === "survey"`, { timeout: 60000, what: "the survey" });
			await sleep(800);
			for (const size of ALL) {
				await turn(game, size);
				await screen(ctx, game, "survey", size, { words: 14, buttons: 4, main: ["[data-establish]", "[data-site-prev]", "[data-site-next]"] });
			}
			// The arrows step through the sites, one shown at a time.
			const chosen = () => game.dom(`document.querySelector("[data-sites] [aria-pressed=true]")?.dataset.site`);
			const first = await chosen();
			await game.click("[data-site-next]");
			const second = await chosen();
			truthy(second !== first, `the next site chosen (${first} then ${second})`);
			equal(await game.dom(`[...document.querySelectorAll("[data-sites] [data-site]")].filter((el) => getComputedStyle(el).display !== "none").length`), 1, "one site shown");
			await game.click("[data-site-prev]");
			equal(await chosen(), first, "back to the first");
			await game.click("[data-establish]");
			await game.started();
		},
	},
	{
		name: "play",
		about: "In play the tour is one short line clear of the thumb's buttons; the Menu takes the screen and every list and sheet in it opens and shuts with a tap; held upright, one word asks for the phone to be turned; leaving, Play goes on with the world",
		timeout: 300000,
		async run(ctx) {
			const game = await ctx.open();
			await turn(game, SIDEWAYS[1]);
			await game.begin({ mode: "Easy", sea: "Coral Isles", site: 1 });
			await sleep(600);
			// The tour, put away as the game began, asked for again.
			await game.dom(`document.querySelector("[data-tour-open]").click()`);
			await game.waitVisible("[data-tour]", { what: "the tour's line" });
			for (const size of SIDEWAYS) {
				await turn(game, size);
				await game.page.screenshot(join(SHOTS, `tour-${size.join("x")}.png`));
				const line = await game.dom(
					`(() => { const t = document.querySelector("[data-tour]").getBoundingClientRect(); const text = document.querySelector("[data-tour-text]").textContent.trim(); const lines = Math.round(document.querySelector("[data-tour-text]").getBoundingClientRect().height / parseFloat(getComputedStyle(document.querySelector("[data-tour-text]")).lineHeight)); const under = [...document.querySelectorAll(".touch button, .touch-pad, .touch-act, .hotbar button, [data-corner] button, [data-prompt] > *")].filter((el) => { const s = getComputedStyle(el); const b = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && b.width > 0 && Math.min(t.right, b.right) - Math.max(t.left, b.left) > 1 && Math.min(t.bottom, b.bottom) - Math.max(t.top, b.top) > 1; }).map((el) => el.textContent.trim().slice(0, 20) || el.className); return { text, lines, under }; })()`,
				);
				ctx.note(`tour at ${size.join("×")}: "${line.text}"`);
				atMost(line.text.split(/\s+/).length, 8, `the tour's words at ${size.join("×")}`);
				equal(line.lines, 1, `the tour on one line at ${size.join("×")}`);
				equal(line.under, [], `the tour clear of the thumb's buttons at ${size.join("×")}`);
			}
			await game.dom(`document.querySelector("[data-tour-skip]")?.click()`);

			// The Menu: the whole screen, its rows a thumb's size; each list and sheet in it opens and shuts by a tap.
			const LISTS = { "[data-list=town]": "town", "[data-list=bag]": "bag", "[data-list=tech]": "tech", "[data-list=chart]": "chart", "[data-list=journal]": "journal", "[data-help-open]": "help" };
			// Upright the game asks to be turned, over the corner: the Menu is opened from it as if it had been.
			const openMenu = async () => {
				await game.click("[data-menu-open]", { dom: (await game.dom("innerHeight > innerWidth")) === true });
				await game.waitDom(`document.body.dataset.sheet === "pause"`, { what: "the Menu" });
				await sleep(250);
			};
			await openMenu();
			for (const size of ALL) {
				await turn(game, size);
				await screen(ctx, game, "menu", size, { words: 12, buttons: 10, main: ["[data-pause] [data-sheet-close]", "[data-list=town]", "[data-list=bag]", "[data-help-open]", "[data-menu-settings]", "[data-quit]"] });
			}
			for (const size of [SIDEWAYS[0], UPRIGHT]) {
				await turn(game, size);
				if (!(await game.visible("[data-pause]"))) await openMenu();
				for (const [opener, name] of Object.entries(LISTS)) {
					await game.click(opener);
					await game.waitDom(`(document.body.dataset.panel || document.body.dataset.sheet) === ${JSON.stringify(name)}`, { what: `${name} open` });
					await sleep(250);
					await game.page.screenshot(join(SHOTS, `${name}-${size.join("x")}.png`));
					const close = `:is(.panel[data-${name}], .sheet.${name}) > header :is([data-panel-close], [data-sheet-close])`;
					const box = await game.dom(reach(close));
					truthy(box?.shown && box.whole && box.top, `${name}'s Close at hand at ${size.join("×")}: ${JSON.stringify(box)}`);
					atLeast(Math.min(box.w, box.h), 44, `${name}'s Close a thumb's size`);
					const lying = await game.dom(
						`(() => { const c = document.querySelector(${JSON.stringify(close)}).getBoundingClientRect(); return [...document.querySelectorAll(".touch > *, .hotbar, .stick, .prompt")].filter((el) => { const s = getComputedStyle(el); const b = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && b.width > 0 && b.height > 0; }).map((el) => el.className); })()`,
					);
					equal(lying, [], `nothing of the scene's controls over ${name} at ${size.join("×")}`);
					await game.click(close);
					await game.waitDom(`!document.body.dataset.panel && !document.body.dataset.sheet`, { what: `${name} shut` });
					await openMenu();
				}
				// The town's own lists are reached from Town.
				await game.click("[data-list=town]");
				await game.waitDom(`document.body.dataset.panel === "town"`, { what: "Town" });
				for (const name of ["fleet", "sea"]) {
					const link = `.panel[data-town] [data-list="${name}"]`;
					if (!(await game.visible(link))) {
						ctx.note(`Town has no word for ${name} here`);
						continue;
					}
					await game.click(link);
					await game.waitDom(`document.body.dataset.panel === ${JSON.stringify(name)}`, { what: `${name} from Town` });
					await game.click(`.panel[data-${name}] [data-panel-close]`);
					await game.waitDom(`!document.body.dataset.panel`, { what: `${name} shut` });
					await openMenu();
					await game.click("[data-list=town]");
					await game.waitDom(`document.body.dataset.panel === "town"`, { what: "Town" });
				}
				await game.click(`.panel[data-town] [data-panel-close]`);
				await game.waitDom(`!document.body.dataset.panel`, { what: "Town shut" });
				await openMenu();
				// The settings, behind their word, and back.
				await game.click("[data-menu-settings]");
				await sleep(250);
				truthy(await game.visible("[data-settings]"), `the settings shown at ${size.join("×")}`);
				falsy(await game.visible("[data-quit]"), "the Menu's own rows put away under them");
				await game.page.screenshot(join(SHOTS, `settings-${size.join("x")}.png`));
				await game.click("[data-menu-back]");
				await sleep(250);
				truthy(await game.visible("[data-quit]"), "Back gives the Menu again");
				falsy(await game.visible("[data-settings]"), "and puts the settings away");
			}
			await game.click("[data-pause] [data-sheet-close]");
			await game.waitDom(`!document.body.dataset.sheet`, { what: "the Menu shut" });

			// Upright in play: one word, over everything.
			await turn(game, UPRIGHT);
			equal(await game.dom(`getComputedStyle(document.querySelector(".turn")).display`), "grid", "upright, it asks to be turned");
			await screen(ctx, game, "upright", UPRIGHT, { words: 1, buttons: 0 });
			await turn(game, SIDEWAYS[1]);
			equal(await game.dom(`getComputedStyle(document.querySelector(".turn")).display`), "none", "sideways again, the game");

			// Leave, and Play goes on with the same world.
			await openMenu();
			await game.click("[data-quit]");
			await game.waitDom(`document.body.dataset.screen === "menu"`, { timeout: 30000, what: "the title" });
			await game.waitVisible("[data-play]", { what: "Play" });
			await sleep(400);
			await screen(ctx, game, "title saved", SIDEWAYS[1], { words: 10, buttons: 5, main: ["[data-play]"] });
			await game.click("[data-play]");
			await game.started();
			equal(await game.dom(`document.body.dataset.screen`), "play", "Play went on with the world");
		},
	},
];
