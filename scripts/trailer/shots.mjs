// The shots, in the order they are cut. Each stages a moment of the real game with the handles the game
// exposes for its own tests, then records it. A shot that says `hud: true` is the player's own view with
// the interface up; the others are the same game looked at through a free camera with the interface hidden.
import { ease, GAME, open, sleep } from "./lib.mjs";

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k], b[k] ?? a[k], t)]));

/** A browser on a fresh save, at the start screen. */
const fresh = async (opts, query = "") => {
	const page = await open(`${GAME}/?slot=trailer${query}`, opts);
	await page.eval(`localStorage.clear()`);
	await page.send("Page.reload");
	await sleep(3500);
	return page;
};
/** Answers whatever story card is up, until none is. */
const clear = async (page) => {
	for (let n = 0; n < 14; n++) {
		const up = await page.g(`[d.saga?.telling, d.story.telling, d.story.asking]`);
		if (!up.some(Boolean)) break;
		await page.g(`g.testAnswer(0)`);
		await page.run(0.5);
	}
};
const tap = async (page, key) => {
	await page.key(key, true);
	await page.run(0.08);
	await page.key(key, false);
};
/** A colonist on the quay on the first morning, the opening told. */
const colonist = async (opts, { told = true } = {}) => {
	const page = await fresh(opts);
	await page.begin({ play: "Colonist" });
	await page.run(0.3);
	if (told) {
		await clear(page);
		await page.g(`g.testOpening(true)`);
		await clear(page);
	}
	return page;
};

export const SHOTS = {
	/** The sea at first light, one quay and one pod on it. */
	async dawn(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		const me = await page.g(`d.me`);
		await page.g(`(g.setAbove(true), g.testNight(0.985))`);
		const from = { x: me.x + 15, y: 0.9, z: me.z + 10.5, tx: me.x + 0.5, ty: 1.0, tz: me.z, fov: 32 };
		const to = { x: me.x + 8.2, y: 1.15, z: me.z + 5.4, tx: me.x + 0.5, ty: 0.8, tz: me.z, fov: 32 };
		await page.cam(from);
		await page.run(3);
		await page.record(dir, 6, (t) => page.cam(mix(from, to, ease(t / 7))));
		return page;
	},
	/** The same water with the camera held still: the header loop is cut from this. */
	async loop(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		const me = await page.g(`d.me`);
		await page.g(`(g.setAbove(true), g.testNight(0.985))`);
		await page.cam({ x: me.x + 9.5, y: 1.05, z: me.z + 6.3, tx: me.x + 2.2, ty: 1.15, tz: me.z, fov: 34 });
		await page.run(3);
		await page.record(dir, 9.5);
		return page;
	},
	/** A figure on the quay. */
	async quay(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		const me = await page.g(`d.me`);
		await page.g(`(g.setAbove(true), g.testNight(0.99))`);
		const cam = (t) => ({ x: me.x + 1.25 * Math.cos(0.72 + t * 0.045), y: 0.62 - t * 0.02, z: me.z + 1.25 * Math.sin(0.72 + t * 0.045), tx: me.x, ty: 0.27, tz: me.z, fov: 30 });
		await page.cam(cam(0));
		await page.run(2);
		await page.record(dir, 4, (t) => page.cam(cam(t)));
		return page;
	},
	/** The player's own first sight of the game: the quay, and the survivor's account of the wreck. */
	async card(opts, dir) {
		const page = await colonist(opts, { told: false });
		await page.hud(true);
		await page.g(`g.testNight(0.99)`);
		await page.run(1.5);
		await page.record(dir, 4.5);
		return page;
	},
	/** Over the rail, into the sea and down. */
	async vault(opts, dir) {
		const page = await colonist(opts);
		await page.hud(true);
		await page.g(`g.testNight(0.02)`);
		await page.run(1.5);
		await page.record(dir, 6.5, async (t, f) => {
			if (f === 18) await page.key("j", true);
			if (f === 21) await page.key("j", false);
			if (f === 84) await page.key("c", true);
			if (f === 180) await page.key("c", false);
		});
		return page;
	},
	/** A pearl on the seabed, taken. */
	async pearl(opts, dir) {
		const page = await colonist(opts);
		await page.hud(true);
		await page.g(`g.testNight(0.1)`);
		await page.g(`g.testSwim(true, 4)`);
		await page.run(0.5);
		const find = await page.g(`g.testFind("pearl", "bed")`);
		// A stroke back from it, looking at it.
		const me = await page.g(`d.me`);
		await page.g(`g.camera.face(Math.atan2(${find.z - me.z}, ${find.x - me.x}))`);
		await page.g(`g.camera.turnBy(0, 34)`);
		await page.run(1.5);
		await page.record(dir, 4.5, async (t, f) => {
			await page.g(`g.camera.turnBy(0.5, 0)`);
			if (f === 50) await page.key("f", true);
			if (f === 53) await page.key("f", false);
		});
		return page;
	},
	/** A fin, circling. */
	async shark(opts, dir) {
		const page = await colonist(opts);
		await page.hud(true);
		await page.g(`g.testNight(0.02)`);
		// The first pod of the morning would see the shark off: let it pass.
		await page.g(`g.testSwim(true, 0)`);
		await page.run(0.5);
		await page.g(`g.testShark()`);
		const face = () => page.eval(`(() => { const g = window.__game(); const d = g.debug(); if (d.shark && d.shark.mode !== "none") g.camera.face(Math.atan2(d.shark.z - d.me.z, d.shark.x - d.me.x)); })()`);
		await page.run(1.6, face);
		await page.record(dir, 5, face);
		return page;
	},
	/** Dolphins come to the swimmer. */
	async pod(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`(g.setAbove(true), g.testNight(0.04))`);
		await page.g(`g.testSwim(true, 0)`);
		await page.run(0.4);
		await page.g(`g.testPod()`);
		await page.run(2.4);
		const me = await page.g(`d.me`);
		const mates = () => page.eval(`JSON.stringify(window.__creatures.debug().pod?.mates ?? [])`).then(JSON.parse);
		// The camera sits just behind the swimmer, on the far side from where they come in, and follows the first of them.
		const lead = (await mates())[0] ?? { x: me.x - 5, z: me.z - 3 };
		const far = Math.hypot(me.x - lead.x, me.z - lead.z) || 1;
		// Under the surface, where they are: from above the sea hides all but their fins.
		const at = { x: me.x + ((me.x - lead.x) / far) * 2.0, y: -0.75, z: me.z + ((me.z - lead.z) / far) * 2.0 };
		const aim = { x: lead.x, z: lead.z };
		await page.record(dir, 5.5, async () => {
			const first = (await mates())[0];
			if (first) {
				aim.x = lerp(aim.x, first.x, 0.2);
				aim.z = lerp(aim.z, first.z, 0.2);
			}
			await page.cam({ ...at, tx: (aim.x + me.x) / 2, ty: -0.2, tz: (aim.z + me.z) / 2, fov: 50 });
		});
		return page;
	},
	/** The island at dusk, and what stands at the tree line. */
	async dusk(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`g.testAshore()`);
		await page.g(`g.testNight(0.655)`);
		await page.run(3);
		await clear(page);
		const [me, first] = await page.g(`[d.me, d.shore]`);
		// The height of the land at a point, read by standing there for an instant: by day, when nothing is out to be
		// disturbed by it. Then dusk again, and they come back to the same trees.
		await page.g(`g.testNight(0.3)`);
		await page.run(1);
		const heights = new Map();
		const ground = async (x, z) => {
			const key = `${x.toFixed(2)},${z.toFixed(2)}`;
			if (!heights.has(key)) heights.set(key, (await page.g(`g.testAshore(${x}, ${z})`)) || 0);
			return heights.get(key);
		};
		{
			const o = first.out;
			const [cx, cz] = [((o[0]?.x ?? 0) + (o[2]?.x ?? o[0]?.x ?? 0)) / 2, ((o[0]?.z ?? 0) + (o[2]?.z ?? o[0]?.z ?? 0)) / 2];
			const far = Math.hypot(me.x - cx, me.z - cz);
			for (const k of [0, 2.1, 3.3]) await ground(cx + ((me.x - cx) / far) * k, cz + ((me.z - cz) / far) * k);
		}
		await page.g(`g.testAshore(${me.x}, ${me.z})`);
		await page.g(`g.testNight(0.655)`);
		await page.run(3);
		const out = (await page.g(`d.shore.out`)).length ? await page.g(`d.shore.out`) : first.out;
		const same = first.out;
		// The two that stand nearest each other, nearest the water.
		const [cx, cz] = [((same[0]?.x ?? 0) + (same[2]?.x ?? same[0]?.x ?? 0)) / 2, ((same[0]?.z ?? 0) + (same[2]?.z ?? same[0]?.z ?? 0)) / 2];
		const far = Math.hypot(me.x - cx, me.z - cz);
		const [ux, uz] = [(me.x - cx) / far, (me.z - cz) / far];
		// From down the beach the crest hides them: the camera stands level with where they stand.
		const top = await ground(cx, cz);
		const spot = async (k, up, fov) => {
			const [x, z] = [cx + ux * k, cz + uz * k];
			return { x, y: Math.max((await ground(x, z)) + 0.2, top + up), z, tx: cx, ty: top + 0.14, tz: cz, fov };
		};
		const from = await spot(3.3, 0.42, 28);
		const to = await spot(2.1, 0.24, 28);
		console.log("  gaunts", JSON.stringify(out.map((l) => [l.x.toFixed(1), l.z.toFixed(1), l.state])), "was", JSON.stringify(same.map((l) => [l.x.toFixed(1), l.z.toFixed(1)])), "far", far.toFixed(1), JSON.stringify(from));
		await page.g(`g.testNight(0.69)`);
		await page.cam(from);
		await page.run(2);
		await page.record(dir, 6, async (t) => {
			// Dusk goes to dark while the shot holds; they stay where they stand.
			await page.g(`g.testNight(${lerp(0.69, 0.7195, ease(t / 5.5))})`);
			await page.cam(mix(from, to, ease(t / 6)));
		});
		return page;
	},
	/** A Mayor's town from nothing: platforms towed in and fitted out, at eight times life. */
	async grow(opts, dir) {
		const page = await fresh(opts, "&fast=3");
		await page.begin({ play: "Mayor", picks: { modes: "Creative", weathers: "Clear" } });
		await page.run(0.5);
		await clear(page);
		await page.g(`(g.testCredits(1e6), g.testRank(12), g.testNight(0.3))`);
		await clear(page);
		await page.hud(true);
		await page.g(`g.camera.turnBy(-60, 40)`);
		await page.run(1);
		const USES = ["house", "house", "farm", "solar", "house", "fish", "grass", "house", "wind", "school", "house", "factory", "clinic", "house", "hall", "lighthouse", "aquarium", "house", "comms", "house", "station", "house", "farm", "solar", "house", "grass", "house"];
		const KINDS = ["flotation", "flotation", "street", "flotation", "dock"];
		let [built, ordered] = [0, 0];
		const work = async () => {
			const [bare, waiting] = await page.g(`[d.areas.filter(a => a.use === "bare").map(a => a.i), d.orders.length]`);
			for (const i of bare) if (await page.g(`g.testBuildAt(${i}, "${USES[built % USES.length]}")`)) built++;
			if (waiting < 3) await page.g(`g.testOrder("${KINDS[ordered++ % KINDS.length]}")`);
			await clear(page);
		};
		await page.record(dir, 9, async (t, f) => {
			if (f % 4 === 0) await work();
			await page.g(`g.camera.turnBy(0.9, 0)`);
		}, 8);
		this.town = { built, ordered };
		return page;
	},
	/** The same town in a storm, then at night from above. Both are taken in one sitting, on the town `grow` left. */
	async storm(opts, dir, page) {
		await page.hud(false);
		await clear(page);
		// The rest of the order book comes in before the weather does.
		for (let n = 0; n < 40; n++) {
			await page.run(3);
			const [bare, waiting] = await page.g(`[d.areas.filter(a => a.use === "bare").map(a => a.i), d.orders.length]`);
			for (const i of bare) await page.g(`g.testBuildAt(${i}, "house")`);
			await clear(page);
			if (!waiting) break;
		}
		for (let n = 0; n < 3; n++) await page.g(`g.testUpper()`);
		const f = JSON.parse(await page.eval(`JSON.stringify(window.__game().focus())`));
		const r = f.radius;
		// The Sea panel's own wave-height setting, at its top, under the storm.
		await page.g(`(g.testNight(0.58), g.setWeather("Storm"), g.setWaves(3))`);
		const cam = (t) => ({ x: f.x + (r + 4.2) * Math.cos(0.75 + t * 0.03), y: 1.5, z: f.z + (r + 4.2) * Math.sin(0.75 + t * 0.03), tx: f.x, ty: 0.7, tz: f.z, fov: 40 });
		await page.cam(cam(0));
		await page.run(9);
		await clear(page);
		await page.record(dir, 4.5, (t) => page.cam(cam(t)));
		return page;
	},
	async night(opts, dir, page) {
		await page.hud(false);
		const f = JSON.parse(await page.eval(`JSON.stringify(window.__game().focus())`));
		const r = f.radius;
		await page.g(`(g.setWeather("Clear"), g.setWaves(1), g.testNight(0.76))`);
		const cam = (t) => ({ x: f.x + (r + 4.5) * Math.cos(2.2 + t * 0.05), y: r * 0.75 + 1.6 - t * 0.1, z: f.z + (r + 4.5) * Math.sin(2.2 + t * 0.05), tx: f.x, ty: 0.3, tz: f.z, fov: 36 });
		await page.cam(cam(0));
		await page.run(8);
		await clear(page);
		await page.record(dir, 6, (t) => page.cam(cam(t)));
		return page;
	},
	/** Level 100: a seaplane comes down beside the quay. Then the game's own last screen. */
	async plane(opts, dir) {
		const page = await colonist(opts);
		await page.hud(false);
		await page.g(`(g.setAbove(true), g.testNight(0.3))`);
		await page.run(1);
		await clear(page);
		const me = await page.g(`d.me`);
		await page.g(`(g.testLevel(100), g.testEnding())`);
		let at = null;
		const aim = { x: me.x + 20, y: 5, z: me.z };
		const track = async () => {
			const p = (await page.g(`d.saga?.finale?.plane ?? null`)) ?? at;
			if (p) {
				if (!at) Object.assign(aim, { x: p[0], y: p[1], z: p[2] });
				at = p;
				aim.x = lerp(aim.x, p[0], 0.25);
				aim.y = lerp(aim.y, p[1] + 0.25, 0.25);
				aim.z = lerp(aim.z, p[2], 0.25);
			}
			await page.cam({ x: me.x + 8.5, y: 0.55, z: me.z + 6.5, tx: aim.x, ty: aim.y, tz: aim.z, fov: 34 });
		};
		// The plane is on its way in for nine seconds: the take is the last six and the water settling.
		for (let n = 0; n < 60 && !at; n++) await page.run(0.1, track);
		await page.run(2.6, track);
		await page.record(dir, 7.5, track);
		this.ending = page;
		return page;
	},
	async closing(opts, dir, page) {
		await page.cam(null);
		await page.g(`g.setAbove(false)`);
		await page.hud(true);
		for (let n = 0; n < 40; n++) {
			if (await page.eval(`!document.querySelector('[data-closing]').hidden`)) break;
			await page.g(`g.testAnswer(0)`);
			await page.run(1.2);
		}
		await page.run(2.5);
		await page.record(dir, 5);
		return page;
	},
	/** The game's own start screen is the title card. */
	async title(opts, dir) {
		const page = await fresh(opts);
		await page.hud(true);
		await page.run(2);
		await page.record(dir, 5);
		return page;
	},
};

/** Shots taken in one sitting, on what the one before left: the town is built once, the ending played once. */
export const SITTINGS = [["dawn"], ["loop"], ["quay"], ["card"], ["vault"], ["pearl"], ["shark"], ["pod"], ["dusk"], ["grow", "storm", "night"], ["plane", "closing"], ["title"]];
