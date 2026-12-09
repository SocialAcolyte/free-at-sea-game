/**
 * The ways of looking: through the player's own eyes on the decks and in the water, from above them, and below the
 * water; and a phone's two sticks.
 */
import { atLeast, equal, falsy, less, matches, more, truthy } from "../lib/expect.mjs";
import { row, sleep } from "../lib/game.mjs";

/** Whether the canvas is drawing something: a WebGL frame with more than one colour in it. */
const drawn = async (game) => {
	const file = await game.page.send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: 1280, height: 800, scale: 0.05 } });
	return file.data.length;
};

export default [
	{
		name: "phone",
		about: "On a phone held sideways the start screen keeps clear of the title and fits; in play there are two sticks, one to walk and one to look, and the prompts' words sit over the right one; held upright, it asks to be turned sideways",
		async run(ctx) {
			const game = await ctx.open();
			await game.page.phone(844, 390);
			await game.reload();
			await sleep(800);
			await game.page.screenshot("test-results/shots/phone-start.png");
			const start = await game.dom(
				`(() => { const t = document.querySelector(".title").getBoundingClientRect(); const c = document.querySelector(".choices").getBoundingClientRect(); return { titleBottom: t.bottom, choicesTop: c.top, choicesBottom: c.bottom, height: innerHeight, coarse: matchMedia("(any-pointer: coarse)").matches }; })()`,
			);
			equal(start.coarse, true, "a touch screen");
			atLeast(start.choicesTop, start.titleBottom - 2, "the choices below the title, not over it");
			atLeast(start.height + 1, start.choicesBottom, "the choices on the screen");
			await game.begin({ mode: "Creative", name: "Mara Voe" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.5)]`);
			await sleep(300);
			const sticks = await game.dom(`[...document.querySelectorAll(".touch-pad")].map((el) => { const b = el.getBoundingClientRect(); return { x: Math.round(b.x), w: Math.round(b.width), shown: getComputedStyle(el).display !== "none" }; })`);
			equal(sticks.length, 2, "two sticks");
			equal(
				sticks.map((one) => one.shown),
				[true, true],
				"both shown",
			);
			less(sticks[0].x, 422, "one on the left");
			more(sticks[1].x, 422, "one on the right");
			const yaw = await game.g(`d.camera.yaw`);
			// The right stick held over to the right turns the view.
			const box = await game.dom(`(() => { const b = document.querySelector(".touch-turn .touch-ring").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 }; })()`);
			await game.page.move(box.x, box.y);
			await game.page.drag(box.x, box.y, box.x + box.r, box.y, 4);
			await sleep(50);
			await game.page.screenshot("test-results/shots/phone-play.png");
			await game.page.phone(390, 844);
			await sleep(400);
			equal(await game.dom(`getComputedStyle(document.querySelector(".turn")).display`), "grid", "upright, it asks to be turned");
			await game.page.screenshot("test-results/shots/phone-upright.png");
			await game.page.phone(844, 390);
			await sleep(200);
			equal(await game.dom(`getComputedStyle(document.querySelector(".turn")).display`), "none", "sideways again, the game");
			ctx.note(`view turned ${(await game.g(`d.camera.yaw`)) - yaw} by the drag on the stick`);
		},
	},
	{
		name: "eyes-above-below",
		about: "The player sees through their own eyes on the deck, from above with the body still walking and its readouts shown, below the water and back, and in the water and under it; the corner's three words say which view is in use",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium", name: "Mara Voe" });
			const pressed = () => game.dom(`document.querySelector('[data-view][aria-pressed="true"]')?.dataset.view ?? null`);
			const first = await game.g(`({ above: g.above, eye: d.swimmer.eye, camera: d.camera, land: d.shore.land })`);
			equal([first.above, first.camera.below], [false, false], "through their own eyes to begin with");
			equal(first.land, true, "the Islands have land");
			less(Math.hypot(first.camera.x - first.eye.x, first.camera.y - first.eye.y, first.camera.z - first.eye.z), 1.5, "the camera is at the eye");
			equal(await pressed(), "eyes", "the view the corner marks");
			more(await drawn(game), 800, "something is drawn");
			truthy(await game.visible("[data-self]"), "the body's readouts are shown");
			// There is no other way of playing to change to, and no button of the corner's own for below.
			falsy(await game.exists("[data-play-switch]"), "a switch to another way of playing");
			falsy(await game.exists("[data-corner] > [data-below]"), "the corner's own Below button");
			await game.waitVisible("[data-prompt]");
			matches(await game.text("[data-prompt]"), /WALK/i, "the prompt on foot");
			// Dragging looks round.
			await game.page.drag(700, 400, 500, 400);
			await game.waitFor(`Math.abs(d.camera.yaw - ${first.camera.yaw}) > 0.05`, { what: "the view to turn" });
			// Above: the view lifts off the body, which is still the player and still walks. Over the starter raft it stands
			// close, framed to the raft (some 12 m up), not as far off as over a grown base.
			await game.click(`[data-view="above"]`);
			await game.waitFor(`g.above && d.camera.y > d.swimmer.eye.y + 0.5`, { what: "the view to lift above the player" });
			const lifted = await game.g(`({ up: d.camera.y - d.swimmer.eye.y, off: Math.hypot(d.camera.x - d.swimmer.eye.x, d.camera.z - d.swimmer.eye.z) })`);
			less(lifted.up + lifted.off, 4, "framed close over the starter raft");
			equal(await pressed(), "above", "the view the corner marks from above");
			truthy(await game.dom(`document.body.hasAttribute("data-above")`), "the page is marked for the view from above");
			await game.waitVisible("[data-self]", { what: "the body's readouts to show from above" });
			more(await drawn(game), 800, "something is drawn from above");
			const stood = await game.g(`[d.me.x, d.me.z]`);
			await game.hold("w", 700);
			const walked = await game.g(`[d.me.x, d.me.z, d.swimmer.wet]`);
			more(Math.hypot(walked[0] - stood[0], walked[1] - stood[1]), 0.05, "metres walked on the deck, seen from above");
			equal(walked[2], false, "still dry after a short walk");
			// The wheel zooms the view from above.
			const far = () => game.g(`Math.hypot(d.camera.x - d.swimmer.eye.x, d.camera.y - d.swimmer.eye.y, d.camera.z - d.swimmer.eye.z)`);
			const before = await far();
			for (let n = 0; n < 5; n++) await game.page.wheel(640, 400, 300);
			await sleep(800);
			more(await far(), before, "the camera's distance from the player after scrolling out");
			// Below and back.
			await game.click(`[data-view="below"]`);
			await game.waitFor(`d.camera.below && d.camera.y < 0`, { what: "the view to go under" });
			equal(await pressed(), "below", "the view the corner marks below");
			more(await drawn(game), 800, "something is drawn below");
			await game.click(`[data-view="eyes"]`);
			await game.waitFor(`!d.camera.below && !g.above && d.camera.y > 0 && d.camera.y < 2`, { what: "the view to come back behind their eyes" });
			equal(await pressed(), "eyes", "the view the corner marks again");
			// In the water the eye is at the surface; under it, below.
			await game.call(`g.testSwim(true)`);
			await game.waitFor(`d.swimmer.wet && Math.abs(d.camera.y) < 0.6`, { what: "the eye to be at the water" });
			await game.call(`g.testSwim(true, 2.5)`);
			await game.waitFor(`d.camera.y < -1`, { what: "the eye to be under the water" });
			more(await drawn(game), 800, "something is drawn under water");
		},
	},
	{
		name: "above-keeps-town",
		about: "Lifting the view above and putting it back changes nothing of the base or the body: the decks, what is laid with the kit, the people, the credits and the body's kit are what they were",
		query: { fast: 10 },
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium", map: "High Seas", place: "Open Ocean" });
			await game.call(`g.testCredits(2000)`);
			const raft = await game.g(`d.kit.cells`);
			await game.lay([...row("floor", 6), ...row("bunk", 2), ...row("solar", 2, 2), ...row("bed", 1, 4)]);
			await game.call(`g.testSettle(4)`);
			const town = await game.g(`({ credits: d.credits, residents: d.residents, cells: d.kit.cells, kit: d.body.kit, tier: d.tier.n })`);
			equal(town.cells, raft + 6, "six decks laid with the kit beside the starter raft");
			equal(town.kit, { life: 3, carry: 16, breath: 24, pace: 1 }, "the body's kit at Raft");
			await game.call(`g.setAbove(true)`);
			await game.waitFor(`g.above && d.camera.y > 2`, { what: "the view to lift above the player" });
			const up = await game.g(`({ cells: d.kit.cells, kit: d.body.kit, tier: d.tier.n })`);
			equal([up.cells, up.kit, up.tier], [town.cells, town.kit, town.tier], "the base and the body from above");
			await game.call(`g.setAbove(false)`);
			await game.waitFor(`!g.above && d.camera.y < 2`, { what: "the view to come back behind their eyes" });
			const back = await game.g(`({ credits: d.credits, residents: d.residents, cells: d.kit.cells, y: d.camera.y })`);
			equal(back.cells, town.cells, "the base through their eyes again");
			atLeast(back.credits, town.credits, "credits afterwards");
			atLeast(back.residents, town.residents, "residents afterwards");
		},
	},
];
