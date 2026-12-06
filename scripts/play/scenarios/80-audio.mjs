/**
 * What is heard. Chrome plays the suite with its sound off, and a test could not listen if it were on: these ask the
 * audio what it is doing (`window.__audio.debug()`): what the music is playing to, the place the ear is in and what
 * that has done to the low-pass and the reverb, how loud each bed is asked to be, and how many times each sound has
 * been played.
 */
import { atLeast, equal, less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

/** A Colonist in Creative, the opening told, on a clear morning, with the sound running. */
const colonist = async (ctx) => {
	const game = await ctx.open();
	await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
	await game.call(`g.testOpening(true)`);
	await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testStand(0, 0), g.testRun(0.3)]`);
	for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
	await game.waitDom(`window.__audio.debug().state === "running"`, { what: "the sound to be running" });
	return game;
};
const heard = (game) => game.dom(`window.__audio.debug()`);
const count = async (game, name) => (await heard(game)).counts[name] ?? 0;
/** Waits for the audio to say something of itself. */
const hears = (game, expr, what) => game.waitDom(`(() => { const a = window.__audio.debug(); return (${expr}); })()`, { what, timeout: 12000 });

export default [
	{
		name: "moods",
		about: "The music follows the game: the harbour by day, a storm (with rain and wind in the air), under the water even in a storm once well down, the night, and out sailing (with the hull's wash)",
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			await hears(game, `a.mood === "harbour"`, "the harbour's music by day");
			const calm = await heard(game);
			equal([calm.space, calm.beds.hiss, calm.danger], ["open", 0, 0], "a clear day on the quay: the open air, no rain, no danger");
			less(calm.beds.wind, 0.3, "hardly any wind");
			more(calm.beds.sea, 0, "the sea is always there");
			truthy(calm.voices <= calm.cap, "no more sounding than may");

			// A storm.
			await game.call(`[g.setWeather("Storm"), g.testRun(5)]`);
			await hears(game, `a.mood === "storm" && a.beds.hiss > 0.04 && a.beds.wind > 0.6`, "the storm's music, its rain and its wind");
			equal((await game.dom(`window.__audio.music()`)).mood, "storm", "the music has gone to the storm's piece");

			// Under it: just below the surface it is still the storm's; well down, the water's own.
			await game.call(`[g.testSwim(true, 0.5), g.testRun(0.2)]`);
			await hears(game, `a.space === "under"`, "to be heard from under the water");
			equal((await heard(game)).mood, "storm", "half a unit down the storm is still overhead");
			await game.call(`[g.testSwim(true, 2.5), g.testRun(0.2)]`);
			await hears(game, `a.mood === "below" && a.beds.hiss === 0 && a.beds.rumble > 0.5 && a.beds.wind === 0`, "well down: the water's music, no rain, no wind, the weight of the sea");

			// The night, back on the quay.
			await game.call(`[g.setWeather("Clear"), g.testSwim(false), g.testNight(0.78), g.testRun(5)]`);
			await hears(game, `a.mood === "night" && a.space === "open"`, "the night's music");

			// Out in the tug by day.
			await game.call(`[g.testNight(0.3), g.testGo("wreck"), g.testRun(0.3), g.testDrive(0, 1), g.testRun(4)]`);
			await hears(game, `a.mood === "sailing" && a.beds.wash > 0.2`, "the sailing music, and water down the hull");
			more((await heard(game)).beds.wind, calm.beds.wind, "the boat's own way is a wind past the ear");
			await game.call(`g.testDrive(null)`);
		},
	},
	{
		name: "cues",
		about: "What is done is heard: a part set down plays `plant`, something refused plays `deny` (once, however fast it is asked), a thing picked up plays `pickup`",
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			const box = await game.dom(`(() => { const b = document.querySelector("canvas[data-tessellate]").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
			// A part in hand, looked down at the deck ahead, and a click.
			const [plants, blocks] = [await count(game, "plant"), (await game.call(`g.testBlocks()`)).count];
			await game.page.press("2");
			await game.call(`g.testTip(0.6, 0.5)`);
			await sleep(200);
			await game.page.click(box.x, box.y);
			await game.call(`g.testRun(0.2)`);
			equal((await game.call(`g.testBlocks()`)).count, blocks + 1, "a part set down");
			equal(await count(game, "plant"), plants + 1, "and heard");
			equal((await heard(game)).last, "plant", "it is the last thing played");

			// Nothing in the bag to stow: refused, and said once though it is asked three times at once.
			const denies = await count(game, "deny");
			await game.call(`[g.act("stow"), g.act("stow"), g.act("stow")]`);
			equal(await count(game, "deny"), denies + 1, "a refusal is heard, and not three times over");
			await sleep(250);
			await game.call(`g.act("stow")`);
			equal(await count(game, "deny"), denies + 2, "and again a moment later");

			// Something on the seabed, taken.
			await game.page.press("Escape");
			const picks = await count(game, "pickup");
			const find = await game.call(`g.testFind("shell", "bed")`);
			truthy(find, "a shell on the seabed");
			await game.call(`g.camera.face(Math.PI)`);
			await game.waitFor(`d.swimmer.reach && d.swimmer.reach.id === ${find.id}`, { what: "the shell to be within reach" });
			await game.page.press("f");
			await game.waitFor(`(d.body.bag.shell ?? 0) >= 1`, { what: "a shell in the bag" });
			equal(await count(game, "pickup"), picks + 1, "the pickup is heard");
			const after = await heard(game);
			truthy(after.voices <= after.cap, "no more sounding than may");
			equal(after.space, "under", "and it was taken under the water");
		},
	},
	{
		name: "space",
		about: "The place is heard: the open deck (nothing in the way, no reverb), a steel room under it (duller, a short ring), a glass dome (a longer one), and under the water (dull, and duller the deeper)",
		timeout: 150000,
		async run(ctx) {
			const game = await colonist(ctx);
			const open = await heard(game);
			equal([open.space, open.cutoff, open.send], ["open", 20000, 0], "the open deck");

			// Down the hatch into the room under a deck.
			const deck = await game.call(`g.testLower()`);
			more(deck, -1, "a room under a deck");
			more(await game.call(`g.testHatch(${deck})`), -1, "standing by the hatch");
			await game.call(`[g.act("use"), g.testRun(0.3)]`);
			await game.waitFor(`d.me.cellar`, { what: "to be down the hatch" });
			await hears(game, `a.space === "room" && a.ring === "room"`, "the room to be heard, with its own ring");
			const room = await heard(game);
			less(room.cutoff, 3000, "walls in the way");
			more(room.cutoff, 2000, "but only walls");
			more(room.send, 0, "and it rings");
			less(room.beds.sea, open.beds.sea, "the sea is further off down here");
			more(room.beds.rumble, 0, "and its weight is on the walls");

			// Through the tunnel into a glass dome.
			const dome = await game.call(`g.testDome(${deck}, undefined, "garden")`);
			more(dome, -1, "a dome beside it");
			await game.call(`g.testRun(0.1)`);
			const [one] = await game.g(`d.domes`);
			const below = await game.g(`d.sea.find((s) => s.j === ${deck})`);
			const apart = Math.hypot(one.x - below.x, one.z - below.z);
			equal(await game.call(`g.testInSea(${dome}, 1, ${(-(one.x - below.x) / apart) * 0.3}, ${(-(one.z - below.z) / apart) * 0.3})`), dome, "standing in the dome");
			await game.call(`g.testRun(0.2)`);
			await hears(game, `a.space === "dome" && a.ring === "dome"`, "the dome to be heard, with its own ring");
			const glass = await heard(game);
			more(glass.send, room.send, "a bigger, harder room rings more");
			less(glass.cutoff, 5000, "glass in the way");

			// And out into the water.
			await game.call(`[g.testSwim(true, 0.6), g.testRun(0.2)]`);
			await hears(game, `a.space === "under" && a.ring === "under"`, "the water to be heard, with its own ring");
			const shallow = await heard(game);
			less(shallow.cutoff, 500, "under the water it is dull");
			more(shallow.send, 0, "and it rings a long way");
			await game.call(`[g.testSwim(true, 3), g.testRun(0.2)]`);
			await hears(game, `a.depth > 2`, "to be deep");
			less((await heard(game)).cutoff, shallow.cutoff * 0.8, "duller the deeper");

			// Back on the deck everything opens again.
			await game.call(`[g.testSwim(false), g.testRun(0.3)]`);
			await hears(game, `a.space === "open"`, "the open air again");
			const back = await heard(game);
			equal([back.cutoff, back.send], [20000, 0], "nothing in the way, and no ring");
		},
	},
	{
		name: "danger",
		about: "A shark is in the music: its fin is heard from where it is as it circles and again as it closes, the music stands back for it, a heartbeat comes in under the piece and quickens, and all of it goes when the swimmer is out",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Medium", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.waitDom(`window.__audio.debug().state === "running"`, { what: "the sound to be running" });
			equal((await heard(game)).danger, 0, "nothing after anybody on the quay");
			const fins = await count(game, "fin");
			await game.call(`g.testSwim(true)`);
			await game.waitFor(`d.swimmer.wet`);
			await game.call(`g.testShark()`);
			await game.waitFor(`d.shark.mode === "circle"`, { what: "the shark to circle" });
			await hears(game, `a.danger > 0.4 && (a.counts.fin ?? 0) === ${fins + 1}`, "the fin, and the danger in the music");
			const circling = await heard(game);
			more(circling.duck, 0.3, "everything else stands back for the fin");
			more((await game.dom(`window.__audio.music()`)).danger, 0.4, "the music has the danger");
			await game.waitFor(`d.shark.mode === "warn"`, { timeout: 20000, what: "the shark to close" });
			await hears(game, `a.danger > 0.7 && (a.counts.fin ?? 0) === ${fins + 2}`, "the fin again as it closes, and more danger");
			await game.call(`g.testSwim(false)`);
			await hears(game, `a.danger === 0`, "the danger to go with the swimmer out of the water");
			equal((await game.dom(`window.__audio.music()`)).danger, 0, "and the music lets go of it");
		},
	},
	{
		name: "steps",
		about: "Walking is heard, a footfall to a step and not a drum roll: three seconds across the deck is between six and thirty of them, and standing still is none",
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			await sleep(600);
			const still = await count(game, "step");
			await sleep(1000);
			equal(await count(game, "step"), still, "nobody walking, nothing heard");
			// Up and down the quay for three seconds, turning before the rail.
			await game.call(`[g.testStand(-0.5, 0), g.camera.face(0), g.testRun(0.1)]`);
			const from = await game.g(`({ strode: d.motion.strode })`);
			await game.page.keyDown("w");
			for (let n = 0; n < 3; n++) {
				await game.call(`g.camera.face(${n % 2 ? Math.PI : 0})`);
				await sleep(1000);
			}
			await game.page.keyUp("w");
			const steps = (await count(game, "step")) - still;
			const went = (await game.g(`d.motion.strode`)) - from.strode;
			ctx.note(`${steps} footfalls in 3 s over ${went.toFixed(2)} units`);
			atLeast(steps, 6, "footfalls in three seconds' walking");
			less(steps, 31, "and no more than a person's feet could make");
			const after = await heard(game);
			truthy(after.voices <= after.cap, "no more sounding than may");
			// In the water it is strokes instead.
			const strokes = await count(game, "stroke");
			await game.call(`g.testSwim(true)`);
			await game.waitFor(`d.swimmer.wet`);
			await game.hold("w", 2500);
			more(await count(game, "stroke"), strokes, "a swimmer's strokes are heard");
			equal(await count(game, "step"), steps + still, "and no feet in the water");
		},
	},
];
