/**
 * A flight from end to end in a Be-12: the run over the water, her hull nose up over the hump and down onto her step;
 * unstuck and climbing; held round in a banked circle, smoothly, from the cockpit; then throttled back and let alone,
 * a glide down near her flying speed, a flare and a landing she stays upright through, the water taking her way off.
 * Frames of the run, the circle and the landing are kept for looking at (FLIGHT_SHOTS, or test-results/flight).
 */
import { mkdirSync } from "node:fs";
import { equal, less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const SHOTS = process.env.FLIGHT_SHOTS ?? "test-results/flight";
const shot = async (game, name) => {
	mkdirSync(SHOTS, { recursive: true });
	await sleep(250);
	await game.page.screenshot(`${SHOTS}/${name}.png`);
};

/** Runs the game on by `seconds` in frames of a sixtieth, with `setup` said first, and reads her in every one. */
const fly = (game, seconds, setup = "") =>
	game.call(
		`(() => { ${setup}; const out = []; for (let k = 0; k < ${Math.round(seconds * 60)}; k++) { g.testRun(1 / 60, 1 / 60); const a = g.testAir(); out.push({ alt: a.alt, speed: a.speed, climb: a.climb, bank: a.bank, trim: a.trim, landed: a.landed && a.landed.kind }); } return out; })()`,
	);

/** Records, in every frame drawn, the camera's turn and the hull's bank (as 71-smooth does). */
const RECORD = `(() => {
	window.__flight = [];
	window.__flightOn = true;
	const cam = window.__scene.camera;
	const step = (now) => {
		if (!window.__flightOn) return;
		window.__flight.push({ t: now, q: cam.quaternion.toArray(), bank: window.__game().testAir().bank });
		requestAnimationFrame(step);
	};
	requestAnimationFrame(step);
})()`;
const spin = (a, b, dt) => {
	const [ax, ay, az, aw] = a;
	const [bx, by, bz, bw] = b;
	let [x, y, z, w] = [-bw * ax + bx * aw - by * az + bz * ay, -bw * ay + bx * az + by * aw - bz * ax, -bw * az - bx * ay + by * ax + bz * aw, bw * aw + bx * ax + by * ay + bz * az];
	if (w < 0) [x, y, z, w] = [-x, -y, -z, -w];
	const s = Math.hypot(x, y, z);
	const angle = 2 * Math.atan2(s, w);
	return s > 1e-12 ? [(x / s) * angle, (y / s) * angle, (z / s) * angle].map((c) => c / dt) : [0, 0, 0];
};
const rank = (list, p) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(p * list.length))] ?? 0;

export default [
	{
		name: "be12",
		about: "A Be-12 runs up onto her step nose up and down again, unsticks, climbs, circles smoothly, and throttled back glides down and lands upright, the water taking her way off",
		query: { boat: "" },
		timeout: 300000,
		async run(ctx) {
			const game = await ctx.open();
			await game.begin({ mode: "Medium", name: "Mara Voe" });
			await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.2)]`);
			for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
			await game.call(`[g.testGo("wreck"), g.testVessel("be12"), g.setAbove(true), g.testDrive(0, 0), g.testRun(1, 1 / 60)]`);
			// The run: flat out, Space held, until she unsticks.
			const run = [];
			for (let n = 0; n < 6 && !run.some((p) => p.alt > 0); n++) {
				// Each second's frames marked with their batch: between batches the page draws frames of its own (and a picture is taken).
				run.push(...(await fly(game, 1, `g.swim(1); g.testDrive(0, 1)`)).map((p) => ({ ...p, batch: n })));
				await shot(game, `run-${n}`);
			}
			const water = run.slice(
				0,
				Math.max(
					1,
					run.findIndex((p) => p.alt > 0),
				),
			);
			truthy(
				run.some((p) => p.alt > 0),
				"she unsticks",
			);
			const peak = Math.max(...water.map((p) => p.trim));
			more(peak, 0.09, "nose up over the hump (radians)");
			let shake = 0;
			for (let n = 1; n < water.length; n++) if (water[n].batch === water[n - 1].batch) shake = Math.max(shake, Math.abs(water[n].trim - water[n - 1].trim));
			less(shake, 0.01, "her trim eased from frame to frame on the run, not snapped");
			const unstuck = run.find((p) => p.alt > 0);
			more(unstuck.climb, 0.03, "she leaves the water nose up, as her hull ran");
			// Climbing out: never steeper than her speed holds.
			const climb = await fly(game, 6, `g.swim(1)`);
			more(climb.at(-1).alt, 6, "climbing out");
			less(Math.max(...climb.map((p) => p.climb)), Math.PI / 4 + 0.01, "no steeper than 45°");
			await shot(game, "climb");
			// Round in a circle, from the cockpit, at a cruise.
			await game.call(`[g.swim(0), g.testDrive(0.8, 0.7), g.setAbove(false), g.testLook(0)]`);
			await sleep(800);
			await game.dom(RECORD);
			await sleep(3000);
			const rows = await game.dom(`(window.__flightOn = false, window.__flight)`);
			const turns = [];
			for (let n = 1; n < rows.length; n++) turns.push(spin(rows[n - 1].q, rows[n].q, Math.max(1e-3, (rows[n].t - rows[n - 1].t) / 1000)));
			const jerk = [];
			for (let n = 1; n < turns.length; n++) jerk.push(Math.hypot(...turns[n].map((c, k) => c - turns[n - 1][k])));
			const rocking = [];
			for (let n = 1; n < rows.length; n++) rocking.push(Math.abs(rows[n].bank - rows[n - 1].bank));
			more(Math.abs(rows.at(-1).bank), 0.5, "banked round in the circle");
			less(rank(jerk, 0.9), 0.3, "the cockpit turns smoothly in the circle (rad/s, frame to frame)");
			less(rank(rocking, 0.9), 0.003, "her bank held steady in the circle");
			await shot(game, "circle");
			// Throttled back and let alone: wings rolled level, a glide, a flare and a landing.
			await game.call(`[g.setAbove(true), g.testDrive(0, 0.25), g.swim(0)]`);
			const down = [];
			for (let n = 0; n < 60 && !down.some((p) => p.alt === 0); n++) down.push(...(await fly(game, 2)));
			const at = down.findIndex((p) => p.alt === 0);
			truthy(at > 0, "down on the water");
			await shot(game, "landing");
			const kind = (await game.call(`g.testAir()`)).landed?.kind;
			truthy(kind === "kiss" || kind === "firm", `a safe landing (${kind})`);
			const glide = down.filter((p) => p.alt > 3 && p.climb < -0.05);
			if (glide.length) more(Math.min(...glide.map((p) => p.speed)), 0.7 * 8.6, "gliding near her flying speed, not dropping like a stone");
			const after = await fly(game, 3, `g.testDrive(0, 0)`);
			await shot(game, "after");
			less(after.at(-1).speed, down[at].speed * 0.7, "the water takes her way off");
			equal((await game.call(`g.testFreight()`)).upset ?? false, false, "upright");
			equal(await game.g(`d.boat.vessel`), "be12", "still at her helm");
			ctx.note(`trim peak ${peak.toFixed(3)} rad, unstuck at ${(water.length / 60).toFixed(1)} s nose ${unstuck.climb.toFixed(3)}; circle jerk ${rank(jerk, 0.9).toFixed(3)}; landed ${kind} at ${down[at - 1]?.speed.toFixed(1)} u/s`);
		},
	},
];
