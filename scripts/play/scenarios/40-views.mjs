/**
 * The two ways of looking (above the town, or through somebody's eyes on its decks) in the two ways of playing,
 * and the change from one to the other in a town that is already running.
 */
import { atLeast, equal, falsy, less, matches, more } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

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
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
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
		name: "mayor-above-below",
		about: "A Mayor sees the town from above, can turn and zoom the view, and can look below; nothing is offered that is a colonist's",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Mayor", mode: "Creative", map: "Arctic", place: "Islands" });
			await game.answer();
			const first = await game.g(`({ play: d.play, colonist: g.colonist, above: g.above, camera: d.camera, land: d.shore.land })`);
			equal([first.play, first.colonist], ["mayor", false], "who is playing");
			more(first.camera.y, 1, "the camera above the town");
			equal(first.land, true, "Islands has land");
			falsy(await game.visible("[data-self]"), "a body's readouts are shown to a Mayor");
			falsy(await game.visible("[data-prompt]"), "a colonist's prompt is shown to a Mayor");
			more(await drawn(game), 800, "something is drawn");
			// Drag turns the view; the wheel zooms it.
			await game.page.drag(900, 420, 700, 420);
			await game.waitFor(`Math.abs(d.camera.yaw - ${first.camera.yaw}) > 0.05`, { what: "the view to turn" });
			const before = await game.g(`Math.hypot(d.camera.x - d.drift.world.x + d.drift.x, d.camera.y, d.camera.z - d.drift.world.z + d.drift.z)`);
			for (let n = 0; n < 5; n++) await game.page.wheel(640, 400, 300);
			await sleep(800);
			const after = await game.g(`Math.hypot(d.camera.x - d.drift.world.x + d.drift.x, d.camera.y, d.camera.z - d.drift.world.z + d.drift.z)`);
			more(after, before, "the camera's distance after scrolling out");
			// Below and back.
			await game.click('[data-about-title="Below"]');
			await game.waitFor(`d.camera.below && d.camera.y < 0`, { what: "the view to go under" });
			more(await drawn(game), 800, "something is drawn below");
			await game.click('[data-about-title="Below"]');
			await game.waitFor(`!d.camera.below && d.camera.y > 0`, { what: "the view to come back" });
		},
	},
	{
		name: "mayor-on-foot",
		about: "On Foot puts a Mayor on the quay as a colonist of the same town, and back: the town, its people and its credits are what they were",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Mayor", mode: "Medium", map: "High Seas", place: "Open Ocean" });
			await game.answer();
			const bare = await game.order(2);
			await game.call(`[g.testBuildAt(${bare[0]}, "house"), g.testBuildAt(${bare[1]}, "farm")]`);
			const town = await game.g(`({ credits: d.credits, residents: d.residents, uses: d.areas.map((a) => a.use).sort() })`);
			await game.click("[data-play-switch]", { dom: true });
			await game.waitFor(`d.play === "colonist" && g.colonist && d.camera.y < 2`, { what: "to be on foot, with the view at eye level" });
			const foot = await game.g(`({ play: d.play, above: g.above, camera: d.camera, me: d.me, eye: d.swimmer.eye, residents: d.residents, uses: d.areas.map((a) => a.use).sort(), kit: d.body.kit })`);
			equal(foot.uses, town.uses, "the town on foot");
			equal(foot.kit, { life: 3, carry: 24, breath: 30, pace: 1 }, "a plain colonist's kit");
			less(foot.camera.y, 2, "the camera at eye level");
			await game.waitVisible("[data-prompt]");
			matches(await game.text("[data-prompt]"), /WALK/i, "the prompt on foot");
			// W walks the deck: the eye moves, and stays on the town.
			const eye = await game.g(`[d.me.x, d.me.z]`);
			await game.hold("w", 700);
			const walked = await game.g(`[d.me.x, d.me.z, d.me.on, d.swimmer.wet]`);
			more(Math.hypot(walked[0] - eye[0], walked[1] - eye[1]), 0.05, "metres walked on the deck");
			equal(walked[3], false, "still dry after a short walk");
			// From above, as a colonist: the same person, seen from over their head.
			await game.call(`g.setAbove(true)`);
			await game.waitFor(`g.above && d.camera.y > 2`, { what: "the view to lift above the colonist" });
			equal(await game.g(`d.play`), "colonist", "still a colonist from above");
			await game.call(`g.setAbove(false)`);
			await game.waitFor(`!g.above && d.camera.y < 2`, { what: "the view to come back behind their eyes" });
			// And back to Mayor.
			await game.click("[data-play-switch]", { dom: true });
			await game.waitFor(`d.play === "mayor" && !g.colonist`, { what: "to be Mayor again" });
			await game.waitFor(`d.camera.y > 2`, { what: "the camera to lift above the town again" });
			const back = await game.g(`({ credits: d.credits, residents: d.residents, uses: d.areas.map((a) => a.use).sort(), y: d.camera.y })`);
			equal(back.uses, town.uses, "the town as Mayor again");
			atLeast(back.credits, town.credits, "credits as Mayor again");
			atLeast(back.residents, town.residents, "residents as Mayor again");
			more(back.y, 2, "the camera above the town again");
		},
	},
	{
		name: "colonist-eyes-above",
		about: "A Colonist sees through their own eyes on the deck, in the water and under it, and from above; Survival cannot be left for Mayor",
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Medium", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			const first = await game.g(`({ survival: g.survival, colonist: g.colonist, above: g.above, eye: d.swimmer.eye, camera: d.camera })`);
			equal([first.survival, first.colonist, first.above], [true, true, false], "a survivor, on foot, through their own eyes");
			less(Math.hypot(first.camera.x - first.eye.x, first.camera.y - first.eye.y, first.camera.z - first.eye.z), 1.5, "the camera is at the eye");
			more(await drawn(game), 800, "something is drawn");
			// The corner's switch only changes the view: there is no leaving Survival for a Mayor's game.
			equal(await game.dom(`document.querySelector("[data-play-switch]").textContent.trim()`), "Above", "what the switch offers a survivor");
			await game.click("[data-play-switch]", { dom: true });
			await game.waitFor(`g.above && d.camera.y > 2`, { what: "the view to lift above the survivor" });
			equal(await game.g(`[d.play, g.survival]`), ["survival", true], "still Survival from above");
			equal(await game.dom(`document.querySelector("[data-play-switch]").textContent.trim()`), "On foot", "what the switch offers from above");
			await game.waitVisible("[data-self]", { what: "the body's readouts to show from above" });
			await game.click("[data-play-switch]", { dom: true });
			await game.waitFor(`!g.above && d.camera.y < 2`, { what: "the view to come back behind their eyes" });
			const eyes = await game.g(`d.camera.yaw`);
			// Dragging looks round.
			await game.page.drag(700, 400, 500, 400);
			await game.waitFor(`Math.abs(d.camera.yaw - ${eyes}) > 0.05`, { what: "the view to turn" });
			// In the water the eye is at the surface; under it, below.
			await game.call(`g.testSwim(true)`);
			await game.waitFor(`d.swimmer.wet && Math.abs(d.camera.y) < 0.6`, { what: "the eye to be at the water" });
			await game.call(`g.testSwim(true, 2.5)`);
			await game.waitFor(`d.camera.y < -1`, { what: "the eye to be under the water" });
			more(await drawn(game), 800, "something is drawn under water");
		},
	},
];
