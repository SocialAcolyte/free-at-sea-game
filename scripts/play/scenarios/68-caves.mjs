/**
 * Tunnels (caves.ts): a swimmer at an island's steep flank under the water drills sideways into it, under the rock
 * over them; the tunnel is drawn (caveview.ts), its mouth cut out of the land, and they swim into it, the hill's rock
 * still over their head. Ashore, a walker cuts into a dry hillside with a pick and walks in. And a few natural caves
 * are there to be found, their mouths open.
 */
import { equal, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const SHOTS = process.env.CAVES_SHOTS ?? process.env.DIG_SHOTS ?? "test-results/shots";

/**
 * A steep stretch of the land near the colonist with its top between `lo` and `hi`: land at A, a good way lower a
 * quarter unit out from it (`u`, the way out of the hill), higher behind it. In the town's frame.
 */
const flank = (game, lo, hi, drop, outLo) =>
	game.call(`(() => {
		const me = g.debug().me;
		const at = (x, z) => g.testLand(x, z).solidGround;
		for (let r = 4; r < 90; r += 0.5)
			for (let a = 0; a < 96; a++) {
				const [x, z] = [me.x + r * Math.cos((a / 96) * Math.PI * 2), me.z + r * Math.sin((a / 96) * Math.PI * 2)];
				const A = at(x, z);
				if (A.surface !== "land" || A.y > ${hi} || A.y < ${lo}) continue;
				for (let k = 0; k < 8; k++) {
					const [ux, uz] = [Math.cos((k / 8) * Math.PI * 2), Math.sin((k / 8) * Math.PI * 2)];
					const B = at(x + ux * 0.25, z + uz * 0.25);
					const back = at(x - ux * 0.3, z - uz * 0.3);
					if (B.y < A.y - ${drop} && B.y > ${outLo} && back.y > A.y + 0.25 && back.surface === "land") return { x, z, ux, uz, top: A.y, out: B.y };
				}
			}
		return null;
	})()`);

/** How far in from `spot`, along the way into the hill, the first rock is at height `y` (town frame). */
const faceAt = (game, spot, y) => game.call(`(() => { for (let t = -0.25; t <= 0.6; t += 0.01) if (g.testCaves(${spot.x} - ${spot.ux} * t, ${y}, ${spot.z} - ${spot.uz} * t).rock) return t; return null; })()`);

export default [
	{
		name: "tunnel",
		about:
			"At an island's steep flank under the water, a drill aimed level cuts a tunnel into the hill under an overhang: what came out is in the bag, the tunnel is drawn and its mouth cut out of the land, and the swimmer swims into it with rock over their head",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe", map: "Tropics" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const spot = await flank(game, -1.6, -0.45, 0.5, -9);
			truthy(spot, "a steep flank of an island under the water");
			const y = spot.top - 0.2;
			ctx.note(`flank at ${spot.x.toFixed(2)}, ${spot.z.toFixed(2)}: its top ${spot.top.toFixed(2)}, the tunnel at ${y.toFixed(2)}`);
			// In the water just off the flank, level with where the tunnel goes, facing into the hill.
			const heading = Math.atan2(-spot.uz, -spot.ux);
			const [sx, sz] = [spot.x + spot.ux * 0.2, spot.z + spot.uz * 0.2];
			await game.call(`[g.testSwimAt(${sx}, ${y}, ${sz}), g.testRun(0.3), g.pickWork("drill"), g.testTip(${heading}, 0), g.testSwimAt(${sx}, ${y}, ${sz}), g.testRun(0.2)]`);
			const face = await faceAt(game, spot, y + 0.03);
			truthy(face !== null, "the face in front of them");
			const before = await game.call(`g.testCaves()`);
			const mouthsBefore = before.view?.mouths ?? 0;
			const bag = await game.g(`d.body.bag`);
			truthy(await game.call(`g.testWorkFor(6)`), "drilled for six seconds");
			await game.call(`g.testRun(0.3)`);
			const after = await game.call(`g.testCaves()`);
			ctx.note(`carved ${after.chunks} chunks; drawn ${after.view?.chunks} chunks, ${after.view?.triangles} triangles; ${after.view?.mouths} mouths cut`);
			more(after.chunks, before.chunks, "the rock is carved");
			more(after.view?.triangles ?? 0, 50, "and the tunnel is drawn");
			more(after.view?.mouths ?? 0, mouthsBefore, "its mouth is cut out of the land");
			const got = await game.g(`d.body.bag`);
			const gained = Object.entries(got).reduce((sum, [id, n]) => sum + n - (bag[id] ?? 0), 0);
			more(gained, 0, "what came out is in the bag");
			// Inside the hill, a little way in from the face: open, with the ground's top over it.
			const inside = await game.call(`g.testCaves(${spot.x - spot.ux * (face + 0.08)}, ${y + 0.03}, ${spot.z - spot.uz * (face + 0.08)})`);
			truthy(inside.carved && !inside.rock, "the tunnel is open inside the hill");
			more(inside.top, y + 0.1, "under rock: the hill's top is over it");
			// Looked at from the water outside, toward its mouth.
			const drift = (await game.call(`g.testWork()`)).adrift;
			await game.call(`[g.pickWork(null), g.testEye(${sx + spot.ux * 0.6 + drift.x}, ${y + 0.12}, ${sz + spot.uz * 0.6 + drift.z}, ${spot.x - spot.ux * 0.2 + drift.x}, ${y}, ${spot.z - spot.uz * 0.2 + drift.z}), g.testRun(0.3)]`);
			await sleep(1200);
			await game.page.screenshot(`${SHOTS}/caves-mouth.png`);
			// They swim in.
			await game.call(`[g.testEye(), g.testSwimAt(${sx}, ${y}, ${sz}), g.testRun(0.2)]`);
			const swam = await game.call(`g.testSwimDir(${heading}, 1.6)`);
			const there = await game.call(`g.testCaves()`);
			const into = (swam.x - spot.x) * -spot.ux + (swam.z - spot.z) * -spot.uz;
			ctx.note(`the face ${face.toFixed(2)} in; swum ${into.toFixed(2)} in, the top over them ${there.top.toFixed(2)} at ${(-swam.depth).toFixed(2)}`);
			more(into, face + 0.02, "past the face into the hill");
			truthy(swam.wet, "still swimming");
			truthy(there.carved && !there.rock, "in the tunnel, not in the rock");
			more(there.top, -swam.depth + 0.05, "with the hill over their head");
			await sleep(800);
			await game.page.screenshot(`${SHOTS}/caves-inside.png`);
			// On in, deeper under the hill: drilled on and swum to its end, looking in, then back out toward the day.
			await game.call(`[g.pickWork("drill"), g.testTip(${heading}, 0), g.testRun(0.2)]`);
			await game.call(`g.testWorkFor(6)`);
			await game.call(`[g.pickWork(null), g.testRun(0.2)]`);
			await game.call(`g.testSwimDir(${heading}, 1.6)`);
			await game.call(`[g.testTip(${heading}, 0), g.testRun(0.3)]`);
			await sleep(800);
			await game.page.screenshot(`${SHOTS}/caves-wet-deep.png`);
			await game.call(`[g.testTip(${heading + Math.PI}, 0.02), g.testRun(0.3)]`);
			await sleep(800);
			await game.page.screenshot(`${SHOTS}/caves-wet-out.png`);
		},
	},
	{
		name: "walk",
		about: "Ashore at a dry, steep hillside, a pick swung level cuts a tunnel into it; the walker walks in on its floor, the hill over their head, and back out onto the land",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Creative", name: "Mara Voe", map: "Tropics" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const spot = await flank(game, 0.35, 1.4, 0.2, 0.12);
			truthy(spot, "a dry, steep hillside");
			const drift = (await game.call(`g.testWork()`)).adrift;
			// Standing on the land just out from the face, looking level into the hill.
			const heading = Math.atan2(-spot.uz, -spot.ux);
			const [sx, sz] = [spot.x + spot.ux * 0.2, spot.z + spot.uz * 0.2];
			const foot = await game.call(`g.testAshore(${sx + drift.x}, ${sz + drift.z})`);
			truthy(typeof foot === "number", "ashore by the hillside");
			ctx.note(`hillside at ${spot.x.toFixed(2)}, ${spot.z.toFixed(2)}: its top ${spot.top.toFixed(2)}, the land out from it ${spot.out.toFixed(2)}; feet at ${foot.toFixed(2)}`);
			await game.call(`[g.pickWork("pick"), g.testTip(${heading}, 0), g.testAshore(${sx + drift.x}, ${sz + drift.z}), g.testRun(0.2)]`);
			const face = await faceAt(game, spot, foot + 0.06);
			truthy(face !== null, "the hill in front of them");
			// Cut, step in, cut again: as far as a pick reaches, then on.
			for (let n = 0; n < 3; n++) {
				truthy(await game.call(`g.testWorkFor(6)`), "swung the pick");
				await game.call(`g.testHead(${heading}, 0.8)`);
			}
			const me = (await game.call(`g.testCaves()`)).me;
			const into = (me.x - spot.x) * -spot.ux + (me.z - spot.z) * -spot.uz;
			const stand = await game.call(`g.testLand(${me.x}, ${me.z})`);
			const here = await game.call(`g.testCaves(${me.x}, ${stand.ground + 0.08}, ${me.z})`);
			ctx.note(`the face ${face.toFixed(2)} in; walked ${into.toFixed(2)} in, standing at ${stand.ground?.toFixed(2)} with the hill's top at ${here.top.toFixed(2)}; dry ${!me.wet}`);
			truthy(!me.wet, "still on foot");
			more(into, face + 0.05, "walked into the hill");
			truthy(here.carved && !here.rock, "in the tunnel");
			more(here.top, stand.ground + 0.2, "with the hill over their head");
			await sleep(800);
			await game.page.screenshot(`${SHOTS}/caves-walked.png`);
			// And looking back out of it toward the day.
			await game.call(`[g.testTip(${heading + Math.PI}, 0.05), g.testRun(0.3)]`);
			await sleep(600);
			await game.page.screenshot(`${SHOTS}/caves-walked-back.png`);
			// Back out the way they came, onto the land.
			await game.call(`g.testHead(${heading + Math.PI}, 3)`);
			const out = await game.call(`g.testCaves()`);
			ctx.note(`back out at ${((out.me.x - spot.x) * -spot.ux + (out.me.z - spot.z) * -spot.uz).toFixed(2)} in, ${out.me.wet ? "in the sea" : "on foot"}`);
			more((spot.x - out.me.x) * -spot.ux + (spot.z - out.me.z) * -spot.uz, -face, "out of the tunnel");
			truthy(!out.carved, "under the open sky");
			// From the mouth, looking in.
			await game.call(`[g.testEye(${spot.x + spot.ux * 0.12 + drift.x}, ${foot + 0.1}, ${spot.z + spot.uz * 0.12 + drift.z}, ${spot.x - spot.ux * 0.8 + drift.x}, ${foot + 0.06}, ${spot.z - spot.uz * 0.8 + drift.z}), g.testRun(0.3)]`);
			await sleep(1000);
			await game.page.screenshot(`${SHOTS}/caves-dry-mouth.png`);
			await game.call(`g.testEye()`);
		},
	},
	{
		name: "natural",
		about: "A few natural caves are seeded from the world's seed on the steep flanks of the land near home: rare, the same every time, open at their mouths",
		timeout: 120000,
		async run(ctx) {
			const read = async () => {
				const game = await ctx.open();
				await game.begin({ mode: "Creative", name: "Mara Voe", map: "Tropics" });
				await game.call(`g.testRun(0.3)`);
				return { game, ...(await game.call(`g.testNatural()`)) };
			};
			const a = await read();
			// Meshed as the eye nears them, a few a frame, not all on loading.
			const before = (await a.game.call(`g.testCaves()`)).view;
			const [fx, fy, fz] = a.first;
			await a.game.call(`[g.testEye(${fx + 1.2}, ${fy + 0.8}, ${fz + 1.2}, ${fx}, ${fy}, ${fz}), g.testRun(0.5)]`);
			await sleep(1500);
			const after = (await a.game.call(`g.testCaves()`)).view;
			ctx.note(`drawn on loading ${before.chunks} chunks, ${before.pending} waiting; by the first cave ${after.chunks} drawn, ${after.pending} waiting`);
			truthy(before.pending > 0 || before.chunks > 0, "the caves are to be drawn");
			truthy(before.pending === 0 || after.chunks > before.chunks, "and are drawn as the eye nears them");
			await a.game.call(`g.testEye()`);
			ctx.note(`${a.caves} natural caves, ${a.passages} passages, ${a.mouths} mouths; ${a.spots} places they might be`);
			more(a.caves, 0, "some caves");
			truthy(a.caves <= Math.max(2, a.spots / 2), "but rare");
			more(a.mouths, 0, "open at their mouths");
			const b = await read();
			equal(b.first, a.first, "the same caves every time");
		},
	},
	{
		name: "lite",
		about: "On a phone (the lite build: a touch screen, small), a drilled tunnel's mouth is cut out of the land as on a desk, and every shader made for it compiles with no error",
		timeout: 150000,
		async run(ctx) {
			const game = await ctx.open();
			await game.page.phone(844, 390);
			await game.reload();
			await game.begin({ mode: "Creative", name: "Mara Voe", map: "Tropics" });
			truthy(await game.call(`matchMedia("(any-pointer: coarse)").matches && Math.min(innerWidth, innerHeight) < 600`), "a phone: the lite build");
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.3)]`);
			const spot = await flank(game, -1.6, -0.45, 0.5, -9);
			truthy(spot, "a steep flank of an island under the water");
			const y = spot.top - 0.2;
			const heading = Math.atan2(-spot.uz, -spot.ux);
			const [sx, sz] = [spot.x + spot.ux * 0.2, spot.z + spot.uz * 0.2];
			await game.call(`[g.testSwimAt(${sx}, ${y}, ${sz}), g.testRun(0.3), g.pickWork("drill"), g.testTip(${heading}, 0), g.testSwimAt(${sx}, ${y}, ${sz}), g.testRun(0.2)]`);
			truthy(await game.call(`g.testWorkFor(6)`), "drilled for six seconds");
			await game.call(`g.testRun(0.3)`);
			const after = await game.call(`g.testCaves()`);
			ctx.note(`on a phone: drawn ${after.view?.chunks} chunks, ${after.view?.triangles} triangles; ${after.view?.mouths} mouths cut`);
			more(after.view?.mouths ?? 0, 0, "its mouth is cut out of the land");
			const drift = (await game.call(`g.testWork()`)).adrift;
			await game.call(`[g.pickWork(null), g.testEye(${sx + spot.ux * 0.6 + drift.x}, ${y + 0.12}, ${sz + spot.uz * 0.6 + drift.z}, ${spot.x - spot.ux * 0.2 + drift.x}, ${y}, ${spot.z - spot.uz * 0.2 + drift.z}), g.testRun(0.3)]`);
			await sleep(1500);
			await game.page.screenshot(`${SHOTS}/caves-lite.png`);
			equal(
				game.problems().filter((line) => /shader|program|glsl|webgl/i.test(line)),
				[],
				"no shader errors",
			);
		},
	},
];
