/**
 * The open water's life (`src/game/pelagic.ts`): each climate's own animals out in the world about the town, living
 * there as the town drifts by; none of it thrown up through the surface by a storm's sea; and close to, seen from
 * under the water, for looking at.
 */
import { atLeast, equal, less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const SHOTS = "test-results/shots";
const CLIMATES = { Tropics: "lagoon", "High Seas": "high-seas", Arctic: "north-swell" };
/** What each climate keeps about the town (see `LIFE` in pelagic.ts). */
const KINDS = {
	lagoon: ["jellies", "ball", "whaleshark", "hammerheads", "barracuda"],
	"high-seas": ["stingers", "jellies", "ball", "hammerheads"],
	"north-swell": ["manes", "ball", "belugas", "narwhals", "seals"],
};

/** A Mayor's new town on open water in a climate, at midday, the first card answered. */
const town = async (ctx, map) => {
	const game = await ctx.open();
	await game.begin({ play: "Mayor", mode: "Creative", map, place: "Open Ocean" });
	await game.answer();
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(1)]`);
	return game;
};

/** Puts the eye under the water `back` off a point of the world, `up` below the surface, looking at it. */
const lookAt = async (game, x, y, z, back = 1.4, from = 0.6) => {
	await game.call(`[g.testEye(${x + Math.cos(from) * back}, ${y + 0.05}, ${z + Math.sin(from) * back}, ${x}, ${y}, ${z}), g.testRun(0.05)]`);
	await sleep(350);
};

const SCENARIOS = [
	{
		name: "climates",
		about:
			"Each climate keeps its own open-water life about the town: jellies, a bait ball and its hunters, a whale shark, hammerheads and barracuda in the tropics; glowing stingers and tuna on the high seas; lion's manes, herring, belugas, narwhals and harp seals in the Arctic",
		timeout: 240000,
		async run(ctx) {
			for (const [map, climate] of Object.entries(CLIMATES)) {
				const game = await town(ctx, map);
				const life = await game.g(`d.life`);
				equal(life.climate, climate, `the life is the ${map}'s`);
				// What a frame of it costs, looked at from under the water by the town, where most of it is drawn.
				const home0 = await game.g(`d.drift`);
				await game.call(`[g.testEye(${home0.x + 4}, -0.6, ${home0.z + 4}, ${home0.x + 12}, -0.8, ${home0.z + 12})]`);
				await sleep(2500);
				const busy = await game.g(`({ cost: d.life.cost, drawn: Object.values(d.life.drawn).reduce((a, b) => a + b, 0) })`);
				ctx.note(`${map}: ${life.groups.length} groups, ${busy.drawn} animals drawn from under the water, ${busy.cost.toFixed(3)} ms a frame`);
				const kinds = new Set(life.groups.map((g) => g.kind));
				for (const kind of KINDS[climate]) truthy(kinds.has(kind), `${map}: a group of ${kind} about the town`);
				const species = new Set(life.groups.flatMap((g) => g.species));
				if (climate === "lagoon") for (const one of ["moonjelly", "sardine", "sailfish", "whaleshark", "hammerhead", "barracuda"]) truthy(species.has(one), `${map}: ${one}`);
				if (climate === "high-seas") for (const one of ["stinger", "sardine", "tuna"]) truthy(species.has(one), `${map}: ${one}`);
				if (climate === "north-swell") {
					for (const one of ["lionsmane", "herring", "beluga", "narwhal", "harpseal"]) truthy(species.has(one), `${map}: ${one}`);
					for (const one of ["sardine", "whaleshark", "moonjelly", "tuna"]) truthy(!species.has(one), `${map}: no ${one} in the cold`);
				}
				// Every group in open water round the town, not on top of it.
				const home = await game.g(`d.drift`);
				for (const g of life.groups) atLeast(Math.hypot(g.x - home.x, g.z - home.z), 2, `${g.kind} clear of the middle of the town`);
				// Seen from under the water, each group's animals are drawn.
				for (const g of life.groups.slice(0, 4)) {
					const one = g.near[0];
					await lookAt(game, one.x, one.y, one.z, 1.2);
					const drawn = await game.g(`d.life.drawn`);
					more(
						g.species.reduce((n, s) => n + (drawn[s] ?? 0), 0),
						0,
						`${map}: the ${g.kind} drawn when looked at from under the water`,
					);
					await game.page.screenshot(`${SHOTS}/life-${climate}-${g.kind}.png`);
				}
				await game.close();
			}
		},
	},
	{
		name: "storm",
		about: "In a storm's sea, swell several metres high, no animal is drawn above the surface over it unless it is breathing or leaping",
		timeout: 180000,
		async run(ctx) {
			// How high the storm's sea builds: six times each climate's ordinary swell (its calm) at the storm's heart.
			for (const [map, ordinary] of [
				["Arctic", 1.55],
				["Tropics", 0.4],
			]) {
				const game = await town(ctx, map);
				await game.call(`[g.testStorm(1), g.testRun(1)]`);
				// The sea builds over a few seconds.
				await game.waitFor(`g.testAir().calm > ${ordinary * 5}`, { timeout: 30000, what: "the storm's sea to build" });
				let worst = -Infinity;
				let seen = 0;
				const groups = await game.g(`d.life.groups`);
				for (let k = 0; k < 24; k++) {
					// Looked at from under the water, group by group, so every animal is drawn.
					const g = groups[k % groups.length];
					const one = g.near[0];
					await lookAt(game, one.x, Math.min(one.y, -0.6), one.z, 2.5, k);
					await game.call(`g.testRun(0.5)`);
					await sleep(120);
					const audit = await game.call(`g.testAudit()`);
					seen += audit.count;
					if (audit.worst[0]) worst = Math.max(worst, audit.worst[0].over);
					if (audit.worst[0]?.over > 0) throw new Error(`${map}: a ${audit.worst[0].kind} drawn ${audit.worst[0].over.toFixed(3)} above the storm's surface (calm ${audit.calm.toFixed(2)})`);
				}
				more(seen, 50, `${map}: animals looked at in the storm`);
				ctx.note(`${map}: ${seen} looked at in a storm (swell ${(await game.call(`g.testAir().calm`)).toFixed(1)} times the lab's), the highest ${worst.toFixed(3)} from the surface`);
				// Looking up at the surface from under it, with life about.
				const near = groups.find((g) => g.near[0].y > -1.5) ?? groups[0];
				await lookAt(game, near.near[0].x, -0.5, near.near[0].z, 2.2, 2);
				await game.page.screenshot(`${SHOTS}/life-storm-${map.toLowerCase()}.png`);
				await game.close();
			}
		},
	},
	{
		name: "approach",
		about: "A group lives at its place in the world: the town drifting does not carry it along, and a colonist swimming toward it closes on it",
		timeout: 120000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
			await game.call(`g.testOpening(true)`);
			await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testSwim(true, 0.6), g.testRun(0.5)]`);
			const me = await game.g(`({ x: g.debug().swimmer.eye.x + d.drift.x, z: g.debug().swimmer.eye.z + d.drift.z })`);
			// A whale shark six units off, out to sea.
			const at = { x: me.x + 6, z: me.z + 1 };
			const n = await game.call(`g.testLife("whaleshark", ${at.x}, ${at.z})`);
			await game.call(`g.testRun(0.2)`);
			const find = async () => (await game.g(`d.life.groups`)).find((g) => g.id === n);
			const first = await find();
			// The town drifts 3 units east: the whale shark stays where it was in the world.
			const drift0 = await game.g(`d.drift`);
			await game.call(`g.testDrift(3, 0)`);
			await game.call(`g.testRun(0.2)`);
			const moved = await find();
			less(Math.hypot(moved.x - first.x, moved.z - first.z), 0.6, "the whale shark kept its place in the world as the town drifted");
			const drift1 = await game.g(`d.drift`);
			close3(drift1.x - drift0.x, 3, "the town drifted");
			// The colonist swims toward it: the gap closes.
			const gap = async () => {
				const s = await game.g(`({ x: d.swimmer.eye.x + d.drift.x, z: d.swimmer.eye.z + d.drift.z, g: d.life.groups.find((g) => g.id === ${n}) })`);
				return Math.hypot(s.g.near[0].x - s.x, s.g.near[0].z - s.z);
			};
			const before = await gap();
			const heading = await game.g(`(() => { const s = d.swimmer.eye; const w = d.life.groups.find((g) => g.id === ${n}).near[0]; return Math.atan2(w.z - (s.z + d.drift.z), w.x - (s.x + d.drift.x)); })()`);
			await game.call(`g.testSwimDir(${heading}, 4)`);
			const after = await gap();
			less(after, before - 0.4, "swimming toward it closes the gap");
			ctx.note(`whale shark ${before.toFixed(2)} off, ${after.toFixed(2)} after swimming at it for 4 s`);
		},
	},
];

function close3(actual, expected, what) {
	if (Math.abs(actual - expected) > 0.05) throw new Error(`${what}: expected ${expected}, got ${actual}`);
}

/** A Creative colonist in the tropics, the opening over, at an hour of the day (0.3 midday, 0.8 night), swimming `out` units off the town in open water. */
const colonist = async (ctx, hour = 0.3, out = 14) => {
	const game = await ctx.open();
	await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
	await game.call(`g.testOpening(true)`);
	await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
	await game.call(`[g.setWeather("Clear"), g.testNight(${hour}), g.testRun(0.5)]`);
	const at = await openWater(game, out);
	await game.call(`[g.testSwimAt(${at.x}, -0.5, ${at.z}), g.testRun(0.3)]`);
	return game;
};
/** A point of the scene `out` units off the colonist's town, in open water clear of land and of the wreck. */
const openWater = async (game, out) => {
	const home = await game.g(`({ x: d.swimmer.eye.x, z: d.swimmer.eye.z, dx: d.drift.x, dz: d.drift.z })`);
	for (let a = 0; a < 6.3; a += 0.5) {
		const [x, z] = [home.x + Math.cos(a) * out, home.z + Math.sin(a) * out];
		const clear = await game.call(`[0, 1, 2, 3, 4, 5].every((k) => g.testGround(${x + home.dx} + Math.cos(k) * 4, ${z + home.dz} + Math.sin(k) * 4) === null)`);
		if (clear) return { x, z, wx: x + home.dx, wz: z + home.dz };
	}
	throw new Error("no open water about the town");
};
/** A group of `kind` brought on `off` units from the colonist, run on `seconds`; its index. */
const bring = async (game, kind, off, seconds, side = 0.4) => {
	const me = await game.g(`({ x: d.swimmer.eye.x + d.drift.x, z: d.swimmer.eye.z + d.drift.z })`);
	const n = await game.call(`g.testLife(${JSON.stringify(kind)}, ${me.x + Math.cos(side) * off}, ${me.z + Math.sin(side) * off})`);
	await game.call(`g.testRun(${seconds})`);
	return n;
};
/** The middle of a group's animals (of one species), in the world. */
const middle = async (game, n, species) => game.g(`(() => { const mids = d.life.groups.find((g) => g.id === ${n}).mids; return mids[${JSON.stringify(species ?? "")}] ?? Object.values(mids)[0]; })()`);
/** One animal of a group, in the world. */
const member = async (game, n, k = 0) => game.g(`d.life.groups.find((g) => g.id === ${n}).near[${k}]`);

const VIEWS = [
	{
		name: "views",
		about:
			"The tropics' open-water life close to, from under the water and from above it, for looking at: a bait ball worked by sailfish, a whale shark feeding, hammerheads, barracuda watching a swimmer, a moon jelly bloom, flying fish off a running boat, squid at the lights by night",
		timeout: 300000,
		async run(ctx) {
			const game = await colonist(ctx);
			// The bait ball and its sailfish, a hunt under way.
			const ball = await bring(game, "ball", 3, 2);
			await game.waitFor(`d.life.groups.find((g) => g.id === ${ball}).stage === "strike"`, { timeout: 90000, what: "the sailfish to go in" });
			for (let k = 0; k < 3; k++) {
				await game.call(`g.testRun(2.5)`);
				const m = await middle(game, ball, "sardine");
				await lookAt(game, m.x, m.y, m.z, 0.75, 2.6 + k);
				await game.page.screenshot(`${SHOTS}/view-baitball-${k}.png`);
			}
			// The whale shark at the surface, from below and to one side, and from above: its fin cutting the water.
			const shark = await bring(game, "whaleshark", 4, 30);
			let m = await member(game, shark);
			const across = (await game.g(`d.life.groups.find((g) => g.id === ${shark}).heading`)) + Math.PI / 2;
			await lookAt(game, m.x, m.y - 0.15, m.z, 1.6, across);
			await game.page.screenshot(`${SHOTS}/view-whaleshark.png`);
			await game.call(`[g.testEye(${m.x + 1}, 0.45, ${m.z + 1.3}, ${m.x}, 0, ${m.z}), g.testRun(0.05)]`);
			await sleep(300);
			await game.page.screenshot(`${SHOTS}/view-whaleshark-above.png`);
			// The hammerheads, deep, from above them.
			const hammer = await bring(game, "hammerheads", 4, 12);
			m = await middle(game, hammer);
			await game.call(`[g.testEye(${m.x + 1.8}, ${m.y + 1}, ${m.z + 1.8}, ${m.x}, ${m.y}, ${m.z}), g.testRun(0.05)]`);
			await sleep(300);
			await game.page.screenshot(`${SHOTS}/view-hammerheads.png`);
			// The moon jellies.
			const bloom = await bring(game, "jellies", 3, 10);
			m = await member(game, bloom);
			await lookAt(game, m.x, m.y, m.z, 0.3, 0.3);
			await game.page.screenshot(`${SHOTS}/view-moonjellies.png`);
			// Barracuda come to the swimmer and hold off them, watching.
			const cuda = await bring(game, "barracuda", 3, 14);
			m = await middle(game, cuda);
			const me = await game.g(`({ x: d.swimmer.eye.x + d.drift.x, y: d.swimmer.eye.y, z: d.swimmer.eye.z + d.drift.z })`);
			const off = Math.hypot(m.x - me.x, m.z - me.z);
			less(off, 2, "the barracuda came to look at the swimmer");
			ctx.note(`barracuda holding ${off.toFixed(2)} off the swimmer`);
			await game.call(`[g.testEye(${me.x + (me.x - m.x) * 0.3}, ${me.y}, ${me.z + (me.z - m.z) * 0.3}, ${m.x}, ${m.y}, ${m.z}), g.testRun(0.05)]`);
			await sleep(300);
			await game.page.screenshot(`${SHOTS}/view-barracuda.png`);
			// Out of the water and into the tug, flat out across open water: flying fish go up from under the bow.
			const sea = await openWater(game, 26);
			await game.call(`[g.testEye(), g.testVessel("tug"), g.testSail(${sea.wx}, ${sea.wz}, ${Math.atan2(sea.z - me.z, sea.x - me.x)}), g.setAbove(true), g.testNight(0.3), g.testDrive(0, 1), g.testRun(3)]`);
			let fish = null;
			for (let k = 0; k < 20 && !fish; k++) {
				await game.call(`[g.testFlush(), g.testRun(0.3)]`);
				fish = (await game.g(`d.life.fliers`)).find((f) => f.act === "glide");
			}
			truthy(fish, "flying fish gliding off the running boat");
			const boat = await game.g(`d.boat`);
			await game.call(`[g.testDrive(null), g.testEye(${fish.x - Math.sin(boat.heading) * 0.35}, 0.1, ${fish.z + Math.cos(boat.heading) * 0.35}, ${fish.x}, 0.05, ${fish.z})]`);
			await sleep(250);
			await game.page.screenshot(`${SHOTS}/view-flyingfish.png`);
			await game.call(`g.testEye()`);
			await game.close();
			// Night: squid up from the deep at the lights.
			const night = await colonist(ctx, 0.8, 6);
			const squid = await bring(night, "squid", 2, 20);
			m = await middle(night, squid);
			more(m.y, -2, "the squid up from the deep at night");
			m = await member(night, squid, 2);
			await lookAt(night, m.x, m.y, m.z, 0.3, 0.9);
			await night.page.screenshot(`${SHOTS}/view-squid-night.png`);
		},
	},
	{
		name: "views-cold",
		about: "The Arctic's open water close to: belugas round a swimmer, narwhals, harp seals, a lion's mane and the herring; and the high seas' glowing stingers by night and tuna on the ball",
		timeout: 300000,
		async run(ctx) {
			const game = await town(ctx, "Arctic");
			const groups = await game.g(`d.life.groups`);
			for (const [kind, back] of [
				["belugas", 1.3],
				["narwhals", 1.3],
				["seals", 0.6],
				["manes", 0.9],
				["ball", 0.6],
			]) {
				const n = groups.find((g) => g.kind === kind)?.id;
				truthy(n !== undefined, `a group of ${kind}`);
				const m = kind === "manes" || kind === "seals" ? await member(game, n) : await middle(game, n);
				await lookAt(game, m.x, kind === "seals" ? m.y : Math.min(m.y, -0.25), m.z, back, 0.5);
				await game.page.screenshot(`${SHOTS}/view-arctic-${kind}.png`);
			}
			await game.close();
			const seas = await town(ctx, "High Seas");
			await seas.call(`[g.testNight(0.8), g.testRun(25)]`);
			const list = await seas.g(`d.life.groups`);
			const stingers = list.find((g) => g.kind === "stingers").id;
			let m = await member(seas, stingers);
			more(m.y, -1.2, "stingers up near the top at night");
			await lookAt(seas, m.x, m.y, m.z, 0.3, 0.5);
			await seas.page.screenshot(`${SHOTS}/view-stingers-night.png`);
			await seas.call(`[g.testNight(0.3), g.testRun(30)]`);
			const ball = (await seas.g(`d.life.groups`)).find((g) => g.kind === "ball").id;
			m = await middle(seas, ball, "sardine");
			await lookAt(seas, m.x, m.y, m.z, 0.8, 1.9);
			await seas.page.screenshot(`${SHOTS}/view-tuna.png`);
		},
	},
];

export default [...SCENARIOS, ...VIEWS];
