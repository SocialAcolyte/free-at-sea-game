/**
 * The arc (docs/purpose.md): a new game opens on chapter I, its goal on the goal line with the next step under it;
 * the line taps open to say why; each step done moves the line on; the first night seen through afloat closes the
 * chapter with a recap card, saved, that says it is a good place to stop; and chapter II opens and can be played.
 * The same on a phone held on its side. Pictures go to $PURPOSE_SHOTS (test-results/shots/purpose by default).
 */
import { join } from "node:path";
import { atLeast, equal, falsy, includes, matches, truthy } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

const SHOTS = process.env.PURPOSE_SHOTS ?? "test-results/shots/purpose";
const shot = (game, name) => game.page.screenshot(join(SHOTS, `${name}.png`));
/** The goal line's words, whether or not the hints show them. */
const LINE = `[...document.querySelector("[data-goals]").children].map((el) => el.textContent.trim()).join(" | ")`;
const line = (game) => game.dom(LINE);
const lineIs = (game, pattern, what) =>
	until(async () => pattern.test(await line(game)), { timeout: 10000, what }).catch(async (error) => {
		throw new Error(`${error.message}; the line reads "${await line(game)}"`);
	});
/** The arc as the game has it. */
const arc = (game) => game.call(`g.purpose()`);
/** The save as it is in the browser: the arc's part of it. */
const saved = (game) =>
	game.dom(
		`(() => { const text = localStorage.getItem("free-at-sea:save:12" + (new URLSearchParams(location.search).get("slot") ?? "")); const find = (o) => { if (!o || typeof o !== "object") return null; if (o.purpose) return o.purpose; for (const v of Object.values(o)) { const r = find(v); if (r) return r; } return null; }; return text ? find(JSON.parse(text)) : null; })()`,
	);

/** Takes `n` things from the water as a player does: over the side, a piece found, looked at, F. */
const takeThings = async (game, n) => {
	const bag = () => game.g(`d.body.harvested`);
	const from = await bag();
	await game.call(`g.testSwim(true)`);
	await until(
		async () => {
			if ((await bag()) >= from + n) return true;
			await game.call(`[g.testFind("wood", "float"), g.camera.face(Math.PI, 0.05, true), g.testRun(0.1)]`);
			if (/TAKE/i.test(await game.text("[data-prompt]"))) await game.page.press("f");
			await sleep(250);
			return false;
		},
		{ timeout: 30000, what: `${n} things taken from the water` },
	);
	await game.call(`g.testSwim(false)`);
};

/** The first tool made at the workbench: the shell knife, with K. */
const makeKnife = async (game) => {
	await game.call(`[g.testGive("shell", 2), g.testGive("wood", 1), g.testGo("bench")]`);
	await until(async () => /MAKE/i.test(await game.text("[data-prompt]")), { what: "Make to be offered at the workbench" });
	await game.page.press("k");
	await game.waitFor(`d.living.owned.includes("knife")`, { what: "the knife to be made" });
};

/** A fish eaten from the bag with R, hungry enough to want it. */
const eatFish = async (game) => {
	await game.call(`[g.testBody({ hunger: 55 }), g.testGive("fish", 1), g.testRun(0.2)]`);
	await until(async () => /EAT/i.test(await game.text("[data-prompt]")), { what: "Eat to be offered" });
	await game.page.press("r");
	await until(async () => (await game.call(`g.todo()`)) && (await arc(game)).steps.find((step) => step.id === "eat")?.met, { what: "the fish eaten" });
};

/** The night seen through on the raft, to the dawn. */
const sleepAfloat = async (game) => {
	const nights = await game.g(`d.body.nights`);
	await game.call(`[g.testBody({ hunger: 100 }), g.testNight(0.985)]`);
	await until(
		async () => {
			await game.call(`g.testRun(1, 0.1)`);
			return (await game.g(`d.body.nights`)) > nights;
		},
		{ timeout: 30000, what: "the dawn, afloat" },
	);
};

/**
 * Waits for the chapter's card. A page found at the dawn (lore.ts) is a card of its own and is read first, as a
 * player would: the chapter's card waits for it.
 */
const chapterCard = (game, what) =>
	until(
		async () => {
			if (await game.visible("[data-chapter-card]")) return true;
			if (await game.card()) await game.answer(0, { click: true });
			return false;
		},
		{ timeout: 20000, what },
	);

/** Everything of chapter I, done as a player does it, for a scenario that is about what comes after. */
const chapterOne = async (game) => {
	await takeThings(game, 3);
	await makeKnife(game);
	await eatFish(game);
	await sleepAfloat(game);
};

export default [
	{
		name: "chapter-one",
		about:
			"A new game opens on chapter I: its goal and its first step on the goal line, tapped for why; each step done moves it on; the first night afloat closes it with a recap card, saved, that says it is a good place to stop, with the game still under it; Keep going opens chapter II",
		timeout: 240000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium", name: "Mara Voe", site: 0 });
			// The line: the chapter, its one goal, and the next step with how far along.
			await lineIs(game, /^I · Afloat \| Get through the first night afloat \| Take 3 things · 0 \/ 3$/, "chapter I on the goal line");
			matches(await game.text("[data-goals]"), /^I · AFLOAT \| GET THROUGH THE FIRST NIGHT AFLOAT \| TAKE 3 THINGS · 0 \/ 3$/, "as it reads on the screen");
			equal(await game.dom(`document.querySelector("[data-goals]").dataset.brief`), "I · Afloat · 0/4", "its short form: the chapter, its name and its steps met");
			const start = await arc(game);
			equal([start.chapter?.id, start.chapter?.index, start.chapter?.of], ["afloat", 0, 6], "the first of six chapters");
			equal(start.card, null, "no card at the start");
			await shot(game, "desktop-01-line");

			// Tapped, it says why: the goal, the reason, the steps and what it opens.
			await game.click("[data-goals]");
			await game.waitVisible("[data-purpose-why]", { what: "the why" });
			const why = await game.text("[data-purpose-why]");
			matches(why, /AFLOAT/, "the chapter's name");
			matches(why, /raft is the one place they do not come/i, "why it matters");
			matches(why, /Take 3 things[\s\S]*Make the first tool[\s\S]*Eat a fish[\s\S]*Sleep a night afloat/i, "its steps in order");
			matches(why, /OPENS[\s|]*The workbench's tree/i, "and what it opens");
			await shot(game, "desktop-02-why");
			await game.click("[data-purpose-close]");
			await game.waitHidden("[data-purpose-why]", { what: "the why put away" });

			// Each step done moves the line on to the next.
			await takeThings(game, 3);
			await lineIs(game, /\| Make the first tool$/, "the tool next, with three taken");
			await makeKnife(game);
			await lineIs(game, /\| Eat a fish$/, "a meal next, with the knife made");
			await eatFish(game);
			await lineIs(game, /\| Sleep a night afloat$/, "the night next");
			equal(await game.dom(`document.querySelector("[data-goals]").dataset.brief`), "I · Afloat · 3/4", "three of the four met");
			truthy(await game.visible("[data-goals]"), "the line still up");
			falsy(await game.visible("[data-chapter-card]"), "and no card before the night");

			// The night afloat: the chapter closes.
			await sleepAfloat(game);
			await chapterCard(game, "the chapter's card");
			const card = await game.text("[data-chapter-card]");
			matches(card, /CHAPTER I CLOSED/i, "the card names the chapter closed");
			matches(card, /AFLOAT/, "by its title");
			matches(card, /✓ Get through the first night afloat/i, "its goal met");
			matches(card, /\d+ things gathered/i, "a recap of what was done");
			matches(card, /1 thing made/i, "the tool");
			matches(card, /1 night afloat/i, "the night");
			matches(card, /NEXT[\s|]*II · The Shelf: Bring a pearl up from the reef shelf/i, "what comes next");
			matches(card, /Saved\. A good place to stop/i, "said as a place to stop");
			includes(card, "KEEP GOING", "Keep going");
			includes(card, "STOP HERE", "and Stop here");
			const shut = await arc(game);
			equal(shut.card?.id, "afloat", "the card is the first chapter's");
			equal(shut.chapter?.id, "shelf", "and the second is open under it");
			equal(
				shut.closed.map((one) => one.id),
				["afloat"],
				"the first is on the record",
			);
			// It is saved with the card still to read: coming back to it, it would be read again.
			const kept = await until(
				async () => {
					const save = await saved(game);
					return save && typeof save === "object" && save.closed?.length ? save : false;
				},
				{ what: "the save to hold the closed chapter" },
			);
			equal([kept.card, kept.closed[0].id], ["afloat", "afloat"], "the save has the chapter closed and its card");
			// The game stands still under it.
			const t0 = await game.call(`g.debug().time`);
			await sleep(800);
			equal(await game.call(`g.debug().time`), t0, "the clock stands still under the card");
			truthy(await game.dom(`document.body.hasAttribute("data-chapter-card")`), "the page knows a card is up");
			await shot(game, "desktop-03-card");

			// Keep going: the card goes, the clock runs, and the line is chapter II's.
			await game.click("[data-chapter-on]");
			await game.waitHidden("[data-chapter-card]", { what: "the card put away" });
			equal((await arc(game)).card, null, "the card read");
			await lineIs(game, /^II · The Shelf \| Bring a pearl up from the reef shelf \| Make the shell-glass mask$/, "chapter II on the line");
			const t1 = await game.call(`g.debug().time`);
			await until(async () => (await game.call(`g.debug().time`)) > t1, { what: "the clock to run again" });
			await shot(game, "desktop-04-chapter-two");
			equal(await game.problems(), [], "no errors on the page");
		},
	},
	{
		name: "chapter-two",
		about: "Chapter II is played through: the mask learned at the workbench, a dive past 10 m remembered after coming up, a pearl counted; the card waits until the swimmer is out of the water, and chapter III opens defined and counted",
		timeout: 240000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium", name: "Mara Voe", site: 0 });
			await chapterOne(game);
			await chapterCard(game, "chapter I's card");
			await game.click("[data-chapter-on]");
			await game.waitHidden("[data-chapter-card]", { what: "chapter I's card put away" });
			await lineIs(game, /\| Make the shell-glass mask$/, "the mask first");
			// The mask, made at the workbench as a player would.
			await game.call(`[g.testGive("shell", 3), g.testGive("kelp", 1), g.testGo("bench")]`);
			equal(await game.call(`g.learn("mask")`), true, "the mask learned at the workbench");
			await lineIs(game, /\| Dive past 10 m · 0 \/ 10 m$/, "then the dive, counted in metres");
			// Down past 10 m (a unit is 12 m), and back up: the depth reached stays reached.
			await game.call(`[g.testSwim(true, 0.5), g.testRun(0.6, 0.1)]`);
			await lineIs(game, /\| Dive past 10 m · [4-7] \/ 10 m$/, "about six metres down");
			await game.call(`[g.testSwim(true, 0.95), g.testRun(0.6, 0.1)]`);
			await lineIs(game, /\| Bring up a pearl$/, "past ten, the pearl is next");
			// A pearl brought up, counted as the game counts one taken (taking it off the bottom is the harvest scenarios'
			// business); the card waits while the swimmer is under.
			await game.call(`[g.testCount("pearls", 1), g.testRun(0.6, 0.1)]`);
			equal((await arc(game)).card?.id, "shelf", "the pearl counted, and chapter II closed with its card waiting");
			const under = await game.g(`d.swimmer.wet && d.swimmer.depth > 0.05`);
			if (under) {
				await sleep(900);
				falsy(await game.visible("[data-chapter-card]"), "no card while under the water");
			}
			await game.call(`g.testSwim(false)`);
			await chapterCard(game, "chapter II's card, back aboard");
			const card = await game.text("[data-chapter-card]");
			matches(card, /CHAPTER II CLOSED/i, "chapter II closed");
			matches(card, /Down to \d+ m/i, "how deep");
			matches(card, /1 pearl brought up/i, "the pearl");
			matches(card, /NEXT[\s|]*III · Ashore/i, "and the land next");
			await game.click("[data-chapter-on]");
			await lineIs(game, /^III · Ashore \| Make a footing on the land, and be afloat by dark \| Go ashore and be afloat again by dark$/, "chapter III, defined and on the line");
			const three = await arc(game);
			equal(
				three.steps.map((step) => step.id),
				["trip", "plant", "light"],
				"its steps",
			);
			equal(
				three.closed.map((one) => one.id),
				["afloat", "shelf"],
				"two chapters on the record",
			);
			equal(await game.problems(), [], "no errors on the page");
		},
	},
	{
		name: "phone",
		about: "On a phone held on its side the goal line is the flag and the chapter's count, a thumb's tap that opens the why on the screen and puts it away again; the chapter's card fits the screen, its buttons a thumb's size and wholly on it",
		timeout: 240000,
		async run(ctx) {
			const game = await ctx.open();
			await game.page.phone(844, 390);
			await sleep(450);
			await game.begin({ mode: "Medium", name: "Mara Voe", site: 0 });
			await sleep(600);
			const box = (selector) =>
				game.dom(
					`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; const b = el.getBoundingClientRect(); const s = getComputedStyle(el); const top = document.elementFromPoint(Math.min(innerWidth - 1, b.x + b.width / 2), Math.min(innerHeight - 1, b.y + b.height / 2)); return { w: Math.round(b.width), h: Math.round(b.height), shown: b.width > 0 && s.display !== "none" && s.visibility !== "hidden", whole: b.left >= -0.5 && b.top >= -0.5 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5, top: !!top && (top === el || el.contains(top)) }; })()`,
				);
			const goals = await box("[data-goals]");
			truthy(goals?.shown && goals.whole && goals.top, `the goal line on the phone's screen and on top: ${JSON.stringify(goals)}`);
			atLeast(goals.h, 44, "a thumb's height");
			equal(await game.dom(`getComputedStyle(document.querySelector("[data-goals]"), "::after").content`), '"I · Afloat · 0/4"', "the chapter, its name and its count");
			await shot(game, "phone-01-line");
			await game.click("[data-goals]");
			await game.waitVisible("[data-purpose-why]", { what: "the why on the phone" });
			const why = await box("[data-purpose-why]");
			truthy(why.whole, `the why wholly on the screen: ${JSON.stringify(why)}`);
			const close = await box("[data-purpose-close]");
			truthy(close.shown && close.whole && close.top, `its Close in reach: ${JSON.stringify(close)}`);
			await shot(game, "phone-02-why");
			await game.click("[data-purpose-close]");
			await game.waitHidden("[data-purpose-why]", { what: "the why put away" });

			// The chapter closed on the phone: the card fits, and its two buttons are a thumb's size.
			await chapterOne(game);
			await chapterCard(game, "the card on the phone");
			await sleep(400);
			const card = await box("[data-chapter-card]");
			truthy(card.whole, `the card wholly on the screen: ${JSON.stringify(card)}`);
			for (const button of ["[data-chapter-on]", "[data-chapter-stop]"]) {
				const b = await box(button);
				truthy(b.shown && b.whole && b.top, `${button} in reach: ${JSON.stringify(b)}`);
				atLeast(Math.min(b.w, b.h), 44, `${button} a thumb's size`);
			}
			await shot(game, "phone-03-card");
			await game.click("[data-chapter-on]");
			await game.waitHidden("[data-chapter-card]", { what: "the card put away on the phone" });
			await until(async () => (await game.dom(`document.querySelector("[data-goals]").dataset.brief`)) === "II · The Shelf · 0/3", { what: "chapter II's count on the phone" });
			await shot(game, "phone-04-chapter-two");
			equal(await game.problems(), [], "no errors on the page");
		},
	},
];
