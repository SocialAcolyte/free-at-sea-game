/**
 * The villages and their missions (villages.ts, npcs.ts, missions.ts, villagelife.ts): a village is come to and
 * somebody meets you; its people can be walked up to and talked with on the talking card; one of them gives a
 * mission, which is done and handed in for Renown and opens the next of that village's chain; the notice board has
 * small jobs; the journal keeps the log; the chart shows what has been told of; a mission half done is still half
 * done after a reload; and the villagers work by day, gather at dusk and are indoors at night and in a storm.
 */
import { atLeast, equal, includes, matches, more, truthy } from "../lib/expect.mjs";
import { sleep, until } from "../lib/game.mjs";

const SHOTS = process.env.VILLAGE_SHOTS ?? "test-results/shots";

/** A Creative Colonist at midday in clear weather, the opening put away. */
const colonist = async (ctx, map, mode = "Creative", slot) => {
	const game = await ctx.open(slot ? { slot } : {});
	await game.begin({ mode, name: "Mara Voe", map });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(1)]`);
	await sleep(300);
	return game;
};
const card = (game) => game.text("[data-incident]");
const cardUp = (game, pattern) => game.waitText("[data-incident]", pattern, { timeout: 6000 });
/** Answers the village card that is up with its `n`th choice. */
const answer = async (game, n = 0) => {
	await game.call(`g.testAnswer(${n})`);
	await sleep(120);
};
const clear = async (game) => {
	for (let n = 0; n < 5 && (await game.g(`d.story.asking ?? d.story.telling`)); n++) await answer(game, 0);
};
/** The home waters' village of a kind. */
const story = (game, kind) => game.g(`d.missions.stories.find((v) => v.kind === ${JSON.stringify(kind)})`);
/** Lets the villagers of a village be found and drawn: their ways are worked out one a frame. */
const settle = async (game, id) => {
	await game.call(`(() => { for (let i = 0; i < 40; i++) g.testRun(0.05); })()`);
	await game.waitFor(`d.npcs.some((n) => n.planned.villagers.some((v) => v.village === ${JSON.stringify(id)}))`, { what: "the village's people" });
};
/** Stands the colonist on a village's jetty, puts the arrival card away, and waits for its people. */
const arrive = async (game, kind) => {
	const v = await story(game, kind);
	truthy(v, `a ${kind} village in the home waters`);
	const n = Number(v.id.split("-")[1]);
	await game.call(`[g.testVillage(${n}), g.testRun(0.6)]`);
	await clear(game);
	await settle(game, v.id);
	return { ...v, n };
};
/** Walks up to somebody by trade (waiting for them to be out of doors) and presses E. */
const talkTo = async (game, village, trade) => {
	// Whoever is nearest answers: where two stand together it may be the other one, and then it is tried again when they have moved on.
	return until(
		async () => {
			const who = await game.call(`g.testVillager(${JSON.stringify(village)}, ${JSON.stringify(trade)})`);
			if (!who) return false;
			await game.call(`[g.testRun(0.2), g.act("use")]`);
			await sleep(150);
			if (new RegExp(who.name, "i").test(await card(game))) return who;
			await game.call(`[g.testLeave(), g.testVillagers(20), g.testRun(0.3)]`);
			return false;
		},
		{ timeout: 20000, what: `a word with the ${trade}` },
	);
};
/** A picture from a point looking at another, in the world's frame. */
const shot = async (game, name, from, at) => {
	await game.call(`g.testEye(${from.x}, ${from.y}, ${from.z}, ${at.x}, ${at.y ?? 0.3}, ${at.z})`);
	await game.call(`g.testRun(0.3)`);
	await sleep(700);
	await game.page.screenshot(`${SHOTS}/${name}.png`);
	await game.call(`g.testEye()`);
};

/** Pictures of a village from the water and from over it, for a look at how it is built. */
const portraits = async (game, kind, tag, hours) => {
	const v = await story(game, kind);
	const n = Number(v.id.split("-")[1]);
	await game.call(`[g.testVillage(${n}), g.testRun(0.6)]`);
	await clear(game);
	await settle(game, v.id);
	const at = await game.g(`d.villages.list.find((x) => x.id === ${JSON.stringify(v.id)})`);
	for (const [name, cycle] of hours) {
		await game.call(`[g.testNight(${cycle}), g.testRun(0.4), g.testVillagers(150), g.testRun(0.4)]`);
		const far = at.extent * 0.9 + 1.6;
		await shot(game, `${tag}-${name}`, { x: at.x + far * 0.8, y: 1.5, z: at.z + far * 0.75 }, { x: at.x, y: 0.35, z: at.z });
		await shot(game, `${tag}-${name}-near`, { x: at.jetty.x + 0.9, y: 0.75, z: at.jetty.z + 0.9 }, { x: at.x, y: 0.45, z: at.z });
		await shot(game, `${tag}-${name}-over`, { x: at.x + 0.6, y: at.extent * 1.5 + 1.5, z: at.z + 1.2 }, { x: at.x, y: 0.3, z: at.z });
	}
};

export default [
	{
		name: "pictures",
		about: "Pictures of the villages by day and by night, in each water's own way of building: for looking at, nothing is checked but that they are there",
		timeout: 400000,
		async run(ctx) {
			const want = (process.env.VILLAGE_PICTURES ?? "fishing,post,salt,light,harbour,ice").split(",");
			const kinds = ["fishing", "post", "boatyard", "salt", "pearl", "light", "station"].filter((kind) => want.includes(kind));
			const game = await colonist(ctx);
			const dusk = await game.call(`g.testDusk()`);
			for (const kind of kinds)
				await portraits(
					game,
					kind,
					kind,
					kind === "fishing"
						? [
								["day", 0.3],
								["dusk", dusk],
								["night", 0.85],
							]
						: [
								["day", 0.3],
								["night", 0.85],
							],
				);
			// The other waters build their own way: a cold coast's harbour, an ice camp. (A Mayor's world, since a Colonist's is the Tropics.)
			for (const [map, tag] of [
				["High Seas", "harbour"],
				["Arctic", "ice"],
			]) {
				if (process.env.VILLAGE_PICTURES && !want.includes(tag)) continue;
				const other = await ctx.open({ slot: `villages-${tag}` });
				await other.begin({ mode: "Creative", map });
				await other.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(1)]`);
				await clear(other);
				for (const kind of ["fishing", "post"]) {
					const at = (await other.g(`d.villages.list`)).find((v) => v.story && v.kind === kind);
					equal(at.style, tag, `a ${kind} village built as the ${map} builds`);
					const far = at.extent * 0.9 + 1.6;
					await shot(other, `${tag}-${kind}-day`, { x: at.x + far * 0.8, y: 1.5 + at.jetty.y, z: at.z + far * 0.75 }, { x: at.x, y: 0.35 + at.jetty.y, z: at.z });
					await shot(other, `${tag}-${kind}-day-near`, { x: at.x + far * 0.45, y: 0.8 + at.jetty.y, z: at.z + far * 0.4 }, { x: at.x, y: 0.4 + at.jetty.y, z: at.z });
					await other.call(`[g.testNight(0.85), g.testRun(0.4)]`);
					await shot(other, `${tag}-${kind}-night`, { x: at.x + far * 0.8, y: 1.5 + at.jetty.y, z: at.z + far * 0.75 }, { x: at.x, y: 0.35 + at.jetty.y, z: at.z });
					await other.call(`[g.testNight(0.3), g.testRun(0.4)]`);
				}
			}
			atLeast((await game.g(`d.villages.list`)).length, 7, "villages on the water");
		},
	},
	{
		name: "arrive",
		about: "The home waters have one village of each kind, nearest first in the order the missions run; coming to one, somebody meets you with what the place is, and it goes on the chart",
		async run(ctx) {
			const game = await colonist(ctx);
			const stories = await game.g(`d.missions.stories`);
			equal(stories.map((v) => v.kind).join(" "), "fishing post boatyard salt pearl light station", "one of each kind, in the missions' order");
			const far = stories.map((v) => Math.hypot(v.x, v.z));
			truthy(
				far.every((d, n) => n === 0 || d >= far[n - 1]),
				"nearest first",
			);
			const list = await game.g(`d.villages.list`);
			truthy(
				list.filter((v) => v.story).every((v) => v.people >= 4 && v.people <= 10),
				"four to ten people in each",
			);
			const before = await game.g(`d.renown.total`);
			const v = await story(game, "fishing");
			await game.call(`[g.testVillage(0), g.testRun(0.6)]`);
			await cardUp(game, /Tamsel Row/i);
			matches(await card(game), /Skipper/i, "the skipper meets you");
			more(await game.g(`d.renown.total`), before, "Renown for finding it");
			await clear(game);
			const marks = await game.call(`g.chart().marks.filter((m) => m.kind === "village").map((m) => m.label)`);
			truthy(
				marks.some((label) => /Tamsel Row/.test(label)),
				"the village is on the chart",
			);
			includes(await game.g(`d.villages.seen`), v.id, "found");
		},
	},
	{
		name: "mission",
		about: "A villager is walked up to and talked with; they give a mission; it is done and handed in, Renown rises, the next of the chain opens, the log shows it, and one half done is still half done after a reload",
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx, null, "Easy");
			const v = await arrive(game, "fishing");
			// The net-mender wants kelp.
			const who = await talkTo(game, v.id, "Net-mender");
			matches(await card(game), new RegExp(who.name, "i"), "the card is theirs");
			matches(await card(game), /Net-mender · Tamsel Row/i, "their trade and their village");
			matches(await card(game), /Six lengths/i, "what they ask, in their own words");
			await game.page.screenshot(`${SHOTS}/talk-ask.png`);
			await answer(game, 0);
			const active = await game.g(`d.missions.active`);
			equal(active.map((m) => m.id).join(), "fish-twine", "the mission is taken");
			equal(active[0].tracked, true, "and tracked");
			matches(await game.text("[data-goals]"), /kelp/i, "the goal line shows its next step");
			equal((await game.call(`g.missions.next()`)).objective, "Bring 6 kelp to the net-mender", "the goal line's own words, for whoever draws it");
			// Not yet: they say so.
			await talkTo(game, v.id, "Net-mender");
			matches(await card(game), /Six of kelp/i, "still waiting");
			await answer(game, 0);
			// Half of it, a reload, and it is still half done.
			await game.call(`g.testGive("kelp", 3)`);
			equal((await game.g(`d.missions.active`))[0].objectives[0].done, 3, "three of six");
			await game.reload();
			await game.resume();
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.5)]`);
			const kept = await game.g(`d.missions.active`);
			equal(kept.map((m) => m.id).join(), "fish-twine", "still in hand after a reload");
			equal(kept[0].objectives[0].done, 3, "and still three of six");
			// The rest, and it is handed in.
			await game.call(`[g.testVillage(${v.n}), g.testRun(0.4)]`);
			await clear(game);
			await settle(game, v.id);
			await game.call(`g.testGive("kelp", 3)`);
			const renown = await game.g(`d.renown.total`);
			const fish = await game.g(`(d.body.bag.fish ?? 0) + (d.body.store.fish ?? 0)`);
			await talkTo(game, v.id, "Net-mender");
			matches(await card(game), /Good and green/i, "thanks");
			matches(await card(game), /Done: Twine for the nets · Renown 15/i, "what it paid");
			await game.page.screenshot(`${SHOTS}/mission-done.png`);
			await answer(game, 0);
			equal(await game.g(`d.renown.total`), renown + 15, "Renown rises");
			equal(await game.g(`(d.body.bag.fish ?? 0) + (d.body.store.fish ?? 0)`), fish + 4, "and the fish it pays");
			equal(await game.g(`(d.body.bag.kelp ?? 0) + (d.body.store.kelp ?? 0)`), 0, "the kelp is handed over");
			includes(
				(await game.g(`d.missions.done`)).map(([id]) => id),
				"fish-twine",
				"done",
			);
			// The chain goes on: the skipper has the next.
			await talkTo(game, v.id, "Skipper");
			matches(await card(game), /skiff slipped/i, "the next of the chain is offered");
			await answer(game, 0);
			includes(
				(await game.g(`d.missions.active`)).map((m) => m.id),
				"fish-skiff",
				"taken",
			);
			await game.call(`g.testRun(1)`);
			await game.waitFor(`d.missions.props.some((p) => p.id === "lost-skiff")`, { what: "the skiff to be adrift somewhere" });
			// The log.
			const journal = await game.call(`g.journal()`);
			truthy(
				journal.found.some((e) => e.id === "mission:fish-twine" && /Done/.test(e.where)),
				"the log has what is done",
			);
			truthy(
				journal.found.some((e) => e.id === "mission:fish-skiff" && /In hand/.test(e.where)),
				"and what is in hand",
			);
			await game.click("[data-journal-open]", { dom: true });
			await game.waitDom(`!document.querySelector("[data-journal]").hidden`);
			await game.dom(`document.querySelector('[data-entry="mission:fish-skiff"]').click()`);
			matches(await game.text("[data-journal-page]"), /Tow the drifting skiff/i, "the mission's step on its page");
			await sleep(300);
			await game.page.screenshot(`${SHOTS}/mission-log.png`);
		},
	},
	{
		name: "home",
		about: "A settler at home asks for something; taking it marks the place it speaks of on the chart, the tracked mission can be steered for, and reaching the place pays it wherever you are",
		query: { settlers: "ask" },
		timeout: 90000,
		async run(ctx) {
			const game = await colonist(ctx);
			// Settlers ask only those who live on the base: a new base is the castaway alone. Two have come, so the starter
			// raft's bunk is full and nobody else asks for room.
			await game.call(`g.testSettle(2)`);
			// A little way into a sitting, standing at home with nothing going on, somebody comes up with something to ask.
			// (Whatever the story of the wreck still has to say is heard out first.)
			await until(
				async () => {
					await game.call(`(() => { for (let i = 0; i < 20; i++) g.testRun(0.5); })()`);
					if (/smoke over the water/i.test(await card(game))) return true;
					if (await game.g(`d.story.asking ?? d.story.telling ?? d.saga?.telling`)) await game.call(`g.testAnswer(0)`);
					return false;
				},
				{ timeout: 40000, what: "a settler to come up with something to ask" },
			);
			matches(await card(game), /Smoke to the east · Pays Renown 10/i, "what it is called and what it pays");
			await game.page.screenshot(`${SHOTS}/home-ask.png`);
			await answer(game, 0);
			const next = await game.call(`g.missions.next()`);
			equal(next.title, "Smoke to the east", "the goal line follows it");
			equal(next.at.label, "Tamsel Row", "and knows where it sends you");
			const v = await story(game, "fishing");
			const marks = await game.call(`g.chart().marks.filter((m) => m.kind === "village")`);
			truthy(
				marks.some((m) => /Tamsel Row/.test(m.label) && m.told && Math.hypot(m.x - v.x, m.z - v.z) < 1e-6),
				"the village told of is on the chart before it has been seen",
			);
			// Steered for from the journal's page.
			truthy(await game.call(`g.missions.track("home-smoke", true)`), "tracked, and steered for");
			equal((await game.call(`g.steeredFor()`)).label, "Tamsel Row", "the chart's Steer for is set to it");
			const renown = await game.g(`d.renown.total`);
			// There: it is done without going back.
			await game.call(`[g.testVillage(0), g.testRun(1.2)]`);
			await clear(game);
			await game.waitFor(`d.missions.done.some(([id]) => id === "home-smoke")`, { what: "the mission to be paid on arriving" });
			atLeast(await game.g(`d.renown.total`), renown + 10, "Renown for it");
			// And the next thing the settlers want comes up when home again.
			equal((await game.g(`d.missions.active`)).length, 0, "nothing in hand");
		},
	},
	{
		name: "tow",
		about: "A skiff adrift is taken in tow by coming up to it in a boat and brought home to the jetty; the mission is then ready to hand in",
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			const v = await arrive(game, "fishing");
			await game.call(`[g.testMission("fish-twine", "take"), g.testGive("kelp", 6)]`);
			await talkTo(game, v.id, "Net-mender");
			await answer(game, 0);
			await talkTo(game, v.id, "Skipper");
			await answer(game, 0);
			const prop = await game.waitFor(`d.missions.props.find((p) => p.id === "lost-skiff")`, { what: "the skiff adrift" });
			more(Math.hypot(prop.x - v.x, prop.z - v.z), 10, "well off the village");
			// Out to it in the boat.
			await game.call(`[g.testVessel("skiff"), g.testSail(${prop.x + 1}, ${prop.z}), g.testRun(0.6)]`);
			await game.waitFor(`d.missions.props.find((p) => p.id === "lost-skiff")?.hitched`, { what: "a line on the skiff" });
			await shot(game, "tow", { x: prop.x + 2.2, y: 0.9, z: prop.z + 1.6 }, { x: prop.x + 0.4, z: prop.z });
			// And home with it.
			await game.call(`[g.testSail(${v.x + 2.5}, ${v.z + 2.5}), g.testRun(1.2)]`);
			await game.waitFor(`!d.missions.props.some((p) => p.id === "lost-skiff")`, { what: "the skiff to be home" });
			equal((await game.g(`d.missions.active`)).find((m) => m.id === "fish-skiff").ready, true, "ready to hand in");
			equal((await game.call(`g.missions.next()`)).objective, "Go back to the skipper", "the goal line sends you back");
		},
	},
	{
		name: "board",
		about: "A village's notice board has three small jobs; one is taken, done and handed in at the board for a few goods and a little Renown, and can be taken again another day",
		async run(ctx) {
			const game = await colonist(ctx, null, "Easy");
			const v = await arrive(game, "fishing");
			truthy(await game.call(`g.testVillager(${JSON.stringify(v.id)}, "board")`), "a notice board to walk up to");
			// (If somebody happens to be standing nearer than the board is, E is theirs: wait for them to move on.)
			await until(
				async () => {
					await game.call(`[g.testVillager(${JSON.stringify(v.id)}, "board"), g.testRun(0.2)]`);
					if (/Read the notice board/i.test(await game.text("[data-prompt]"))) return true;
					await game.call(`[g.testVillagers(25), g.testRun(0.3)]`);
					return false;
				},
				{ timeout: 20000, what: "the board's prompt" },
			);
			await game.call(`g.act("use")`);
			await cardUp(game, /notices are pinned up/i);
			await sleep(200);
			await game.page.screenshot(`${SHOTS}/notice-board.png`);
			const jobs = await game.dom(`[...document.querySelectorAll("[data-incident] [data-answer]")].map((b) => b.innerText.replace(/\\s+/gi, " "))`);
			equal(jobs.length, 4, "three jobs and a way to leave");
			// The first job that wants something carried.
			const pick = jobs.findIndex((text) => /Fish|Planking|Kelp|Iron|Shell|Ballast|pearl/i.test(text));
			atLeast(pick, 0, "a job that wants something brought");
			await answer(game, pick);
			await answer(game, 0);
			const job = (await game.g(`d.missions.active`))[0];
			truthy(job && job.id.startsWith("board-"), "a board job in hand");
			const want = /Bring (\d+) (\w+)/.exec(job.objectives[0].label);
			const item = { fish: "fish", wood: "wood", kelp: "kelp", scrap: "scrap", shell: "shell", stone: "stone", pearl: "pearl", pearls: "pearl" }[want[2]];
			await game.call(`g.testGive(${JSON.stringify(item)}, ${Number(want[1])})`);
			const goods = `Object.values(d.body.store).reduce((a, b) => a + b, 0) + Object.values(d.body.bag).reduce((a, b) => a + b, 0)`;
			const [had, renown] = [await game.g(goods), await game.g(`d.renown.total`)];
			// Back at the board: it says to hand it in.
			await answer(game, 3);
			await game.call(`g.act("use")`);
			await cardUp(game, /Hand it in/i);
			await answer(game, pick);
			more(await game.g(goods), had - Number(want[1]), "paid in goods");
			more(await game.g(`d.renown.total`), renown, "and a little Renown");
			equal((await game.g(`d.missions.active`)).length, 0, "the job is done");
		},
	},
	{
		name: "day",
		about: "Villagers are at their work by day, come to the hearth at dusk, are indoors at night and in a storm, and turn to look at whoever walks up",
		timeout: 120000,
		async run(ctx) {
			const game = await colonist(ctx);
			const v = await arrive(game, "fishing");
			const roster = () => game.call(`g.debug().npcs.flatMap((n) => n.planned.villagers).filter((p) => p.village === ${JSON.stringify(v.id)}).length`);
			atLeast(await roster(), 6, "a fishing village has six to eight people");
			const doing = async () => (await game.call(`g.testRoster(${JSON.stringify(v.id)})`)) ?? [];
			// By day: out of doors, some of them at their work.
			await game.call(`[g.testNight(0.3), g.testVillagers(200), g.testRun(0.5)]`);
			const day = await doing();
			atLeast(day.filter((p) => !p.indoors).length, 4, "most are out of doors by day");
			// Dusk: three turns on, they are at the hearth.
			const dusk = await game.call(`g.testDusk()`);
			await game.call(`[g.testNight(${dusk}), g.testRun(0.3), g.testVillagers(220), g.testRun(0.5)]`);
			const evening = await doing();
			atLeast(evening.filter((p) => p.doing === "hearth").length, 3, "they gather at the hearth at dusk");
			const hearth = await game.g(`d.villages.list.find((x) => x.id === ${JSON.stringify(v.id)})`);
			await shot(game, "village-dusk", { x: hearth.x + 2.4, y: 1.3, z: hearth.z + 2.0 }, { x: hearth.x, z: hearth.z });
			// Night: indoors.
			await game.call(`[g.testNight(0.8), g.testRun(0.3), g.testVillagers(220), g.testRun(0.5)]`);
			const night = await doing();
			atLeast(night.filter((p) => p.indoors).length, night.length - 1, "indoors at night");
			// Morning again, then a storm: indoors.
			await game.call(`[g.testNight(0.3), g.testRun(0.3), g.testVillagers(220), g.testRun(0.5)]`);
			atLeast((await doing()).filter((p) => !p.indoors).length, 4, "out again by day");
			await game.call(`[g.setWeather("Storm"), g.testRun(0.3), g.testVillagers(220), g.testRun(0.5)]`);
			const storm = await doing();
			atLeast(storm.filter((p) => p.indoors).length, storm.length - 1, "indoors in a storm");
			// Fair again: one who is standing turns to look at whoever walks up.
			await game.call(`[g.setWeather("Clear"), g.testRun(0.3), g.testVillagers(220), g.testRun(0.5)]`);
			const who = await game.waitFor(`g.testRoster(${JSON.stringify(v.id)}).find((p) => !p.indoors && p.doing !== "walking" && p.doing !== "seat")`, { what: "somebody standing" });
			await game.call(`[g.testVillager(${JSON.stringify(v.id)}, ${JSON.stringify(who.trade)}), g.testRun(0.2)]`);
			const me = await game.g(`({ x: d.me.x + d.drift.x, z: d.me.z + d.drift.z })`);
			const want = Math.atan2(me.x - who.x, me.z - who.z);
			await game.waitFor(`(() => { const p = d.npcs.flatMap((n) => n.people).find((p) => p.id === ${JSON.stringify(who.id)}); return p && Math.abs(Math.atan2(Math.sin(p.yaw - ${want}), Math.cos(p.yaw - ${want}))) < 0.5; })()`, {
				timeout: 6000,
				what: "them to turn and look",
			});
		},
	},
];
