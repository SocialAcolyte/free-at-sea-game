import { equal, falsy, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const clearCards = async (game) => {
	for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 }).catch(() => {});
};
/** The tiles that show, in the order they are drawn (a search puts the best first). */
const SHOWN = `[...document.querySelectorAll("[data-picker] .groups [data-item]")].filter((b) => !b.hidden && b.offsetParent !== null).sort((a, b) => Number(a.style.order || 0) - Number(b.style.order || 0)).map((b) => b.dataset.item)`;
const TAB_OUT = `document.querySelector('[data-picker] [data-tab][aria-selected="true"]')?.dataset.tab ?? null`;

export default [
	{
		name: "creative-picker",
		about:
			"In Creative the picker is five tabs drawn as signs (construction, electrical, natural, tools, vehicles) with nothing written on them: Q and E and Tab go between them, a letter or / opens a search across every tab, and Enter takes the best of what is found in hand; a glass pane found so is set down on the raft and is drawn as glass, a tool taken from its tab goes into the hand, and on a phone a tap on a tab and a tap on a plant takes the plant",
		timeout: 180000,
		async run(ctx) {
			for (const phone of [false, true]) {
				const game = await ctx.open();
				if (phone) {
					await game.page.phone(844, 390);
					await game.reload();
				}
				await game.begin({ mode: "Creative", name: "Mara Voe" });
				await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
				await clearCards(game);
				if (phone) {
					await game.click(`[data-hotbar] [data-slot="0"]`);
					await game.click(`[data-hotbar] [data-picker-open]`);
				} else {
					await game.page.press("1");
					await game.page.press("Backspace");
				}
				await game.waitVisible("[data-picker]");
				const tabs = await game.dom(
					`(() => { const t = [...document.querySelectorAll("[data-picker] [data-tab]")].filter((b) => !b.hidden); return { ids: t.map((b) => b.dataset.tab), named: t.every((b) => b.getAttribute("aria-label") && b.title), signs: t.every((b) => b.querySelector("svg")), written: document.querySelector("[data-picker] .head").innerText.trim() + document.querySelector("[data-picker] .groups").innerText.trim(), tiles: [...document.querySelectorAll("[data-picker] [data-item]")].every((b) => b.getAttribute("aria-label")) }; })()`,
				);
				equal(tabs.ids, ["construction", "electrical", "natural", "tool", "vehicle"], "five tabs, in order");
				truthy(tabs.named && tabs.signs && tabs.tiles, "each tab a sign with its name for a screen reader, and every picture named");
				equal(tabs.written, "", "nothing written on the tabs or the pictures");
				equal(await game.dom(TAB_OUT), "construction", "the deck in hand: its tab is out");
				if (!phone) {
					// Q and E, and Tab, go between the tabs.
					await game.page.press("e");
					equal(await game.dom(TAB_OUT), "electrical", "E: the next tab");
					truthy((await game.dom(SHOWN)).includes("part:solar"), "the solar panel under Electrical");
					await game.page.press("Tab");
					equal(await game.dom(TAB_OUT), "natural", "Tab: the next again");
					const plants = await game.dom(SHOWN);
					truthy(
						["part:palm", "part:flowers", "part:herbs", "part:vines"].every((id) => plants.includes(id)),
						"the plants under Natural",
					);
					await game.page.press("q");
					await game.page.press("q");
					equal(await game.dom(TAB_OUT), "construction", "Q twice: back to the first");
					// The tools: one taken goes into the hand, and the picker is put away.
					await game.click(`[data-picker] [data-tab="tool"]`);
					truthy((await game.dom(SHOWN)).includes("tool:telescope"), "the telescope among the tools in Creative");
					await game.click(`[data-picker] [data-tool="spear"]`);
					await game.waitHidden("[data-picker]");
					equal(await game.g(`d.living.kit.tools.find((t) => t.held)?.id ?? null`), "spear", "the spear in hand, had at once in Creative");
					await game.page.press("1");
					await game.page.press("Backspace");
					await game.waitVisible("[data-picker]");
					// A letter starts a search, across every tab.
					for (const key of "glass") await game.page.press(key);
					await sleep(100);
					const found = await game.dom(SHOWN);
					equal(await game.dom(`document.querySelector("[data-picker] [data-find-text]").value`), "glass", "what was typed is in the search");
					truthy(
						["part:pane", "part:glassblock", "part:glassfloor", "part:glass", "part:window"].every((id) => found.includes(id)),
						`the glass parts found: ${found.join(", ")}`,
					);
					equal(await game.dom(TAB_OUT), null, "no one tab is out while searching");
					await sleep(400);
					await game.page.screenshot("test-results/shots/picker-search.png");
					for (const key of " pane") await game.page.press(key);
					equal((await game.dom(SHOWN))[0], "part:pane", "the glass pane first for 'glass pane'");
					await game.page.press("Enter");
					await game.waitHidden("[data-picker]");
					equal((await game.call(`g.testBlocks()`)).building, "pane", "Enter: the glass pane in hand, the picker put away");
					// Set down on the raft, it is a glass pane where the look comes down.
					const was = (await game.g(`d.kit.counts`)).pane ?? 0;
					await game.call(`[g.testTip(0.7, 0.05), g.testRun(0.2)]`);
					const aim = await game.call(`(() => { const aim = g.builder.aim(); g.act("place"); return aim; })()`);
					truthy(aim.put, "the look comes down on a cell");
					await game.call(`g.testRun(0.2)`);
					equal((await game.g(`d.kit.counts`)).pane ?? 0, was + 1, "a glass pane is built");
					await game.page.press("0");
					await sleep(300);
					await game.page.screenshot("test-results/shots/picker-pane.png");
					// Escape lets a search go first, then puts the picker away.
					await game.page.press("1");
					await game.page.press("Backspace");
					await game.waitVisible("[data-picker]");
					await game.page.press("/");
					await game.page.press("k");
					more((await game.dom(SHOWN)).length, 0, "something found by k");
					await game.page.press("Escape");
					equal([await game.visible("[data-picker]"), await game.dom(TAB_OUT)], [true, "construction"], "Escape: the search let go, the tab out again");
					await game.page.press("Escape");
					await game.waitHidden("[data-picker]");
				} else {
					await game.click(`[data-picker] [data-tab="natural"]`);
					equal(await game.dom(TAB_OUT), "natural", "a tap on the leaf: Natural");
					const off = await game.dom(
						`[...document.querySelectorAll("[data-picker] [data-tab], [data-picker] [data-find]")].filter((b) => !b.hidden).filter((b) => { const r = b.getBoundingClientRect(); return r.width < 40 || r.height < 40 || r.left < 0 || r.right > innerWidth; }).length`,
					);
					equal(off, 0, "the tabs big enough for a finger and on the screen");
					await sleep(300);
					await game.page.screenshot("test-results/shots/picker-phone.png");
					await game.click(`[data-picker] [data-part="palm"]`);
					equal((await game.call(`g.testBlocks()`)).building, "palm", "a tap on the palm takes it in hand");
					await game.click(`[data-picker] [data-find]`);
					falsy(await game.dom(`document.querySelector("[data-picker] .find").hasAttribute("data-open") === false`), "the magnifier opens the search");
					await game.click("[data-picker-close]");
					await game.waitHidden("[data-picker]");
				}
				await game.close();
			}
		},
	},
];
