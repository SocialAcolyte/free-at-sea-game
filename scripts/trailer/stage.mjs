// What every shot starts from: a fresh save, a colonist on the quay, story cards answered, and a little arithmetic.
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
/** Answers whatever story card is up, until none is. */
export const clear = async (page) => {
	for (let n = 0; n < 14; n++) {
		const up = await page.g(`[d.saga?.telling, d.story.telling, d.story.asking]`);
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
/** A colonist on the quay on the first morning, the opening told. */
export const colonist = async (opts, { told = true, page = null } = {}) => {
	page = await fresh(opts, "", page);
	await page.begin({ play: "Colonist" });
	await page.run(0.3);
	if (told) {
		await clear(page);
		await page.g(`g.testOpening(true)`);
		await clear(page);
	}
	return page;
};

/** What a growing town is fitted out with, in order: a port early and again later (each keeps a tug), homes most of all. */
export const USES = ["port", "house", "house", "farm", "house", "solar", "house", "fish", "port", "house", "house", "wind", "house", "grass", "house", "port", "farm", "house", "clinic", "house", "house", "school", "house", "solar", "port", "house", "hall", "house", "house", "lighthouse", "house", "fish", "house", "aquarium", "house", "comms", "house", "factory", "house", "station", "house", "house"];
const KINDS = ["flotation", "flotation", "street", "flotation", "dock"];
/**
 * One turn of the yard and the builders: every bare deck is fitted out, and another platform is ordered while there
 * are tugs to bring it and the town is under `most`. Keeps count on `state` ({ built, ordered }). `atOnce` is how many
 * may be on their way together: each has its berth marked in yellow until it lands, which the time-lapse wants little of.
 */
export const work = async (page, state, most = 40, atOnce = Infinity) => {
	const [bare, waiting, decks, tugs] = await page.g(`[d.areas.filter(a => a.use === "bare").map(a => a.i), d.orders.length, d.areas.length, d.tugs.length]`);
	for (const i of bare) if (await page.g(`g.testBuildAt(${i}, "${USES[state.built % USES.length]}")`)) state.built++;
	if (waiting < Math.min(atOnce, Math.max(2, tugs)) && decks + waiting < most) await page.g(`g.testOrder("${KINDS[state.ordered++ % KINDS.length]}")`);
	return decks;
};
/** Answers a story card, or takes in whoever is asking to come aboard. True if something was up. */
export const answer = async (page) => {
	const up = await page.g(`[d.saga?.telling, d.story.telling, d.story.asking]`);
	if (up.some(Boolean)) return page.g(`g.testAnswer(0)`);
	return page.eval(`(() => { const b = document.querySelector('[data-incident]:not([hidden]) button'); if (!b) return false; b.click(); window.__vt.fire(); window.__vt.fire(); return true; })()`);
};
