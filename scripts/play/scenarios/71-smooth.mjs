/**
 * Turns flown smooth: a seaplane and a Be-12 held in a steep banked turn, from the cockpit and from the view above,
 * with the camera and the hull read in every frame drawn. The camera's turn from one frame to the next should change
 * no more than a smooth turn changes it: held against the bank's limit, the stick once let her roll back toward level
 * one frame and past the limit the next, and the cockpit shook with her some 2.5 rad a second either way.
 */
import { equal, less, more } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

/** Records, in every frame drawn, the camera's turn (a quaternion), the hull's bank, and the frame's time. */
const RECORD = `(() => {
	window.__smooth = [];
	window.__smoothOn = true;
	const cam = window.__scene.camera;
	const step = (now) => {
		if (!window.__smoothOn) return;
		window.__smooth.push({ t: now, q: cam.quaternion.toArray(), bank: window.__game().testAir().bank, above: window.__game().above });
		requestAnimationFrame(step);
	};
	requestAnimationFrame(step);
})()`;

/** The camera's angular velocity between two frames (radians a second, as a vector). */
const spin = (a, b, dt) => {
	const [ax, ay, az, aw] = a;
	const [bx, by, bz, bw] = b;
	let [x, y, z, w] = [-bw * ax + bx * aw - by * az + bz * ay, -bw * ay + bx * az + by * aw - bz * ax, -bw * az - bx * ay + by * ax + bz * aw, bw * aw + bx * ax + by * ay + bz * az];
	if (w < 0) [x, y, z, w] = [-x, -y, -z, -w];
	const s = Math.hypot(x, y, z);
	const angle = 2 * Math.atan2(s, w);
	return s > 1e-12 ? [(x / s) * angle, (y / s) * angle, (z / s) * angle].map((c) => c / dt) : [0, 0, 0];
};
/** The share `p` of a list, sorted: a frame held up by the page now and then is not the turn shaking. */
const rank = (list, p) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(p * list.length))] ?? 0;

/** Three seconds of frames: how much the camera's turn changes from each to the next (its jerk), and the hull's bank. */
const measure = async (game) => {
	await sleep(800);
	await game.dom(RECORD);
	await sleep(3000);
	const rows = await game.dom(`(window.__smoothOn = false, window.__smooth)`);
	const turns = [];
	for (let n = 1; n < rows.length; n++) turns.push(spin(rows[n - 1].q, rows[n].q, Math.max(1e-3, (rows[n].t - rows[n - 1].t) / 1000)));
	const jerk = [];
	for (let n = 1; n < turns.length; n++) jerk.push(Math.hypot(...turns[n].map((c, k) => c - turns[n - 1][k])));
	const rocking = [];
	for (let n = 1; n < rows.length; n++) rocking.push(Math.abs(rows[n].bank - rows[n - 1].bank));
	return { frames: rows.length, above: rows.every((row) => row.above), jerk: rank(jerk, 0.9), rocking: rank(rocking, 0.9), bank: rows.at(-1)?.bank ?? 0 };
};

export default ["plane", "be12"].map((vessel) => ({
	name: `${vessel}-turn`,
	about: `The ${vessel === "plane" ? "seaplane" : "Be-12"} held hard over in a banked turn turns smoothly, from the cockpit and from above: no shake from one frame to the next`,
	query: { boat: "" },
	timeout: 180000,
	async run(ctx) {
		const game = await ctx.open();
		await game.begin({ mode: "Medium", name: "Mara Voe" });
		await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testRun(0.2)]`);
		for (let n = 0; n < 4 && (await game.card()); n++) await game.answer(0, { timeout: 2000 });
		await game.call(`[g.testGo("wreck"), g.testVessel("${vessel}"), g.setAbove(true), g.testDrive(0, 1), g.testRun(1, 1 / 60)]`);
		let up = 0;
		for (let n = 0; n < 120 && !up; n++) up = (await game.call(`[g.swim(1), g.testRun(0.1, 1 / 60), g.testAir()][2]`)).alt;
		more(up, 0, "she unsticks");
		await game.call(`[g.swim(1), g.testRun(5, 1 / 60), g.swim(0), g.testRun(2, 1 / 60)]`);
		// At the cruise, not flat out: flat out lifts the view above of itself. The stick held right over, to the bank's limit.
		await game.call(`[g.testDrive(1, 0.7), g.setAbove(false), g.testLook(0)]`);
		const eyes = await measure(game);
		more(eyes.bank, 1, "banked hard over");
		equal(eyes.above, false, "seen from the cockpit");
		less(eyes.rocking, 0.003, "her bank held steady, frame to frame (radians)");
		less(eyes.jerk, 0.3, "the cockpit's turn changes smoothly (radians a second, frame to frame)");
		await game.call(`g.setAbove(true)`);
		const above = await measure(game);
		equal(above.above, true, "seen from above");
		less(above.rocking, 0.003, "her bank held steady from above");
		less(above.jerk, 0.3, "the view above turns smoothly");
		ctx.note(`jerk ${eyes.jerk.toFixed(3)} in the cockpit, ${above.jerk.toFixed(3)} above (rad/s a frame); bank ${eyes.bank.toFixed(3)} rad, rocking ${eyes.rocking.toFixed(4)}; ${eyes.frames} and ${above.frames} frames`);
	},
}));
