// What every shot starts from: a fresh save, the player on the quay, cards answered, and a little arithmetic.
import { GAME, open, sleep } from "./lib.mjs";

export const lerp = (a, b, t) => a + (b - a) * t;
export const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k], b[k] ?? a[k], t)]));

/** A browser on a fresh save, at the start screen. With a page given (the lab's), that page is used again. */
export const fresh = async (opts, query = "", page = null) => {
	page ??= await open(`${GAME}/?slot=trailer${query}`, opts);
	await page.eval(`window.__vt?.stop()`);
	await page.eval(`localStorage.clear()`);
	if (query && !(await page.eval(`location.search`)).includes(query)) await page.send("Page.navigate", { url: `${GAME}/?slot=trailer${query}` });
	else await page.send("Page.reload");
	await sleep(3500);
	return page;
};
/** Answers whatever card is up (a fragment found, a favour asked, a villager talking), until none is. */
export const clear = async (page) => {
	for (let n = 0; n < 14; n++) {
		const up = await page.g(`[d.story.telling, d.story.asking]`);
		if (!up.some(Boolean)) break;
		await page.g(`g.testAnswer(0)`);
		await page.run(0.5);
	}
};
export const tap = async (page, key) => {
	await page.key(key, true);
	await page.run(0.08);
	await page.key(key, false);
};
/** A new world, the player on the quay on the first morning, any card answered. */
export const player = async (opts, { page = null } = {}) => {
	page = await fresh(opts, "", page);
	await page.begin();
	await page.run(0.3);
	await clear(page);
	return page;
};

/** A cell of the kit across, in metres of the scene (blocks.ts `BLOCK`); a plot is `SIDE` cells square. */
const B = 0.125;
const SIDE = 4;
/** The plots a base grows on, nearest the quay first, in a ring round it: none is laid over the quay's own deck. */
const PLOTS = (() => {
	const out = [];
	const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
	for (let px = -8; px < 8; px++)
		for (let pz = -8; pz < 8; pz++) {
			const [x0, z0] = [px * SIDE, pz * SIDE];
			if (Math.hypot(clamp(0, x0, x0 + SIDE - 1), clamp(0, z0, z0 + SIDE - 1)) < 9) continue;
			out.push({ x0, z0, d: Math.hypot(x0 + SIDE / 2 - 0.5, z0 + SIDE / 2 - 0.5) });
		}
	return out.sort((a, b) => a.d - b.d || Math.atan2(a.z0, a.x0) - Math.atan2(b.z0, b.x0));
})();
/** What a growing base puts on its plots, in order: homes most of all, panels, a garden, a turbine. */
export const PLOT_KINDS = ["house", "solar", "house", "garden", "house", "house", "wind", "house", "solar", "house", "garden", "house"];
/** Wall paints the homes take in turn (blocks.ts `COLOURS`). */
const PAINTS = [0, 4, 6, 2, 4, 1];
/** Every part of one plot, `[x, y, z, id, turn, colour]` in cells off the quay's: pontoons, a deck on them, then what stands on it. */
const plotParts = ({ x0, z0 }, kind, n) => {
	const [deck, under] = [-1, -2];
	const parts = [];
	for (let x = x0; x < x0 + SIDE; x++) for (let z = z0; z < z0 + SIDE; z++) parts.push([x, under, z, "float", 0, 0], [x, deck, z, "floor", 0, 0]);
	if (kind === "house") {
		// Three cells by two at the back of the plot, its door to −z, a window each side, a roof of two slopes, two bunks.
		const paint = PAINTS[n % PAINTS.length];
		const [front, back] = [z0 + 1, z0 + 2];
		for (let x = x0; x < x0 + 3; x++) {
			parts.push([x, deck, front, x === x0 + 1 ? "door" : "wall", 2, paint], [x, deck, back, x === x0 + 1 ? "window" : "wall", 0, paint]);
			parts.push([x, deck + 1, front, "roof", 2, 0], [x, deck + 1, back, "roof", 0, 0]);
		}
		parts.push([x0, deck, front, "wall", 3, paint], [x0, deck, back, "window", 3, paint], [x0 + 2, deck, front, "wall", 1, paint], [x0 + 2, deck, back, "window", 1, paint]);
		parts.push([x0, deck, back, "bunk", 0, 0], [x0 + 2, deck, back, "bunk", 0, 0], [x0 + 3, deck, z0, "lamp", 0, 0], [x0 + 3, deck, z0 + 3, "planter", 0, 0]);
	} else if (kind === "solar") for (let x = x0; x < x0 + SIDE; x++) parts.push([x, deck, z0 + 1, "solar", 0, 0], [x, deck, z0 + 2, "solar", 0, 0]);
	else if (kind === "garden") for (let x = x0; x < x0 + SIDE; x += 1) parts.push([x, deck, z0 + 1 + (x % 2 ? 1 : 0), "planter", 0, 0]);
	else if (kind === "wind") parts.push([x0 + 1, deck, z0 + 1, "wind", 0, 0]);
	if (kind !== "house") parts.push([x0, deck, z0, "lamp", 0, 0]);
	return parts;
};
/**
 * Where a base is to grow: the cell the colonist stands in on the quay (they are stood there for it, so this is done
 * before they go aboard anything) and the middle of that cell in the scene. What `work` keeps its count on.
 */
export const base = async (page) => {
	const [, , blocks] = await page.g(`[g.testStand(0, 0), g.testRun(0.3), g.testBlocks()]`);
	const at = blocks.at;
	const { middle } = await page.g(`g.testCellAt(${JSON.stringify(at)})`);
	return { at, o: middle, plots: 0, queue: [], laid: 0, reach: 1 };
};
/**
 * One turn of the builders: up to `step` more parts of the kit laid, a plot at a time out from the quay (its deck
 * first, then what stands on it), while the base has fewer than `most` plots begun. Keeps count on `state` (from
 * `base`). Returns how many plots are begun.
 */
export const work = async (page, state, most = 40, step = 24) => {
	while (state.queue.length < step && state.plots < Math.min(most, PLOTS.length)) {
		const plot = PLOTS[state.plots];
		state.queue.push(...plotParts(plot, PLOT_KINDS[state.plots % PLOT_KINDS.length], state.plots));
		state.reach = Math.max(state.reach, (plot.d + SIDE * 0.75) * B);
		state.plots++;
	}
	const now = state.queue.splice(0, step);
	if (!now.length) return state.plots;
	const [ax, , az] = state.at;
	state.laid += await page.g(`(() => { let n = 0; for (const [x, y, z, id, turn, colour] of ${JSON.stringify(now)}) if (g.testBlock(${ax} + x, y, ${az} + z, id, turn, colour)) n++; return n; })()`);
	return state.plots;
};
/** The base as the camera frames it: the quay's middle, and how far out what is laid reaches. */
export const town = (state) => ({ x: state.o.x, z: state.o.z, radius: state.reach });
/** Answers a card, or takes in whoever is asking to come aboard. True if something was up. */
export const answer = async (page) => {
	const up = await page.g(`[d.story.telling, d.story.asking]`);
	if (up.some(Boolean)) return page.g(`g.testAnswer(0)`);
	return page.eval(`(() => { const b = document.querySelector('[data-incident]:not([hidden]) button'); if (!b) return false; b.click(); window.__vt.fire(); window.__vt.fire(); return true; })()`);
};
