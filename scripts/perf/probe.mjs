#!/usr/bin/env node
/**
 * The performance probe: loads set scenes in headless Chrome and reports, for each, how long a frame takes and how
 * much is drawn; then builds the production bundle and reports its size by chunk.
 *
 *   npm run perf                 measure, print, and write test-results/perf.json
 *   npm run perf -- --write      also rewrite the baseline tables in docs/perf.md
 *   npm run perf -- --no-bundle  scenes only
 *   npm run perf -- start town   only the scenes whose names match
 *
 * Options: --url, --root, --gpu, --headed and --build as for the browser suite (--build measures the minified
 * production bundle, which is what the baseline in docs/perf.md is taken from); --seconds <n> to measure each scene for
 * longer than the default 5; --no-budgets to report without failing; --strict to hold the timings to budgets too;
 * --census to print, for each scene, what its draw calls are and which line of the game's made each thing drawn
 * (--census-rows <n> for more than 30 lines a view; best without --build, where the lines are the source's).
 *
 * How it measures. A script is put into the page before the game loads which wraps the WebGL2 calls and
 * `requestAnimationFrame`: every frame it notes how long the game's own callbacks ran (the CPU cost of a frame), how
 * long it was since the last frame, how many draw calls were issued and how many triangles they carried (apart for
 * the sun's view, which is drawn into a framebuffer, and for the picture), how many bytes of vertex data were sent
 * to the GPU, how many programs were linked, and how much the JS heap grew. Chrome presents at the display's rate at
 * most, so frames per second cannot show headroom; the CPU milliseconds can. The page is opened with `?probe`, which
 * has the scene hand over its renderer (for three's own count of programs, geometries and textures), `?ratio=1`, which
 * holds the pixel ratio still, and `?gpu`, which has the scene time the GPU where the browser allows it. The timings
 * are for this machine's GPU through headless Chrome: compare them with each other, run to run, not with a player's
 * laptop.
 *
 * Budgets. What is drawn, sent and linked does not vary from run to run or machine to machine, so it is held to a
 * budget (`BUDGETS`): a scene over its budget fails the run. They are set a quarter or so above what the scenes
 * measured when they were set, to catch a mesh that has stopped being culled or a buffer that is sent every frame
 * again, not to pin the numbers. Timings and allocation vary with the machine and what else it is doing: they are
 * reported, and held to their (loose) budgets only with --strict.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { launch } from "../play/lib/chrome.mjs";
import { openGame, sleep } from "../play/lib/game.mjs";
import { REPO, serve } from "../play/lib/server.mjs";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined);
const wanted = args.filter((arg, n) => !arg.startsWith("--") && !["url", "root", "gpu", "seconds", "census-rows"].includes(args[n - 1]?.slice(2)));
const SECONDS = Number(option("seconds") ?? 5);
const RESULTS = join(REPO, "test-results");

/** Runs in the page before anything of the game's: counts what each frame draws, sends and links, and how long it takes. */
const COUNTERS = `(() => {
	const probe = (window.__probe = { on: false, frames: [], draws: 0, triangles: 0, sunDraws: 0, sunTriangles: 0, sent: 0, links: 0, contexts: 0, last: 0 });
	// The sun's view is drawn into a framebuffer of its own; the picture into the canvas.
	let sun = false;
	const trianglesIn = (gl, mode, count) => (mode === gl.TRIANGLES ? count / 3 : mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN ? Math.max(0, count - 2) : 0);
	const note = (triangles) => { if (sun) { probe.sunDraws++; probe.sunTriangles += triangles; } else { probe.draws++; probe.triangles += triangles; } };
	const wrap = (proto) => {
		if (!proto) return;
		const { drawElements, drawArrays, drawElementsInstanced, drawArraysInstanced, bindFramebuffer, bufferData, bufferSubData, linkProgram } = proto;
		proto.drawElements = function (mode, count, ...rest) { note(trianglesIn(this, mode, count)); return drawElements.call(this, mode, count, ...rest); };
		proto.drawArrays = function (mode, first, count) { note(trianglesIn(this, mode, count)); return drawArrays.call(this, mode, first, count); };
		if (drawElementsInstanced) proto.drawElementsInstanced = function (mode, count, type, offset, instances) { note(trianglesIn(this, mode, count) * instances); return drawElementsInstanced.call(this, mode, count, type, offset, instances); };
		if (drawArraysInstanced) proto.drawArraysInstanced = function (mode, first, count, instances) { note(trianglesIn(this, mode, count) * instances); return drawArraysInstanced.call(this, mode, first, count, instances); };
		proto.bindFramebuffer = function (target, framebuffer) { sun = !!framebuffer; return bindFramebuffer.call(this, target, framebuffer); };
		proto.bufferData = function (target, data, ...rest) { probe.sent += data?.byteLength ?? (typeof data === "number" ? data : 0); return bufferData.call(this, target, data, ...rest); };
		// With a length given, only that many elements of the array are sent.
		proto.bufferSubData = function (target, offset, data, from, length) { probe.sent += length ? length * (data?.BYTES_PER_ELEMENT ?? 1) : (data?.byteLength ?? 0); return from === undefined ? bufferSubData.call(this, target, offset, data) : bufferSubData.call(this, target, offset, data, from, length); };
		proto.linkProgram = function (program) { probe.links++; return linkProgram.call(this, program); };
	};
	wrap(window.WebGL2RenderingContext?.prototype);
	wrap(window.WebGLRenderingContext?.prototype);
	const getContext = HTMLCanvasElement.prototype.getContext;
	HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { const made = getContext.call(this, kind, ...rest); if (made && /webgl/.test(kind)) probe.contexts++; return made; };
	const [raf, caf] = [window.requestAnimationFrame.bind(window), window.cancelAnimationFrame.bind(window)];
	// Every callback asked for in one frame is run inside one timed stretch. Each is given an id of its own, never 0: a
	// loop that takes 0 for "none asked for" (motion.ts's onFrame) would otherwise ask again, and draw twice in a frame.
	let [queued, batch, ids] = [[], 0, 0];
	window.cancelAnimationFrame = (id) => {
		queued = queued.filter((one) => one[0] !== id);
		if (queued.length || !batch) return;
		caf(batch);
		batch = 0;
	};
	window.requestAnimationFrame = (callback) => {
		queued.push([++ids, callback]);
		if (queued.length === 1) batch = raf((now) => {
			const run = queued;
			[queued, batch] = [[], 0];
			const before = [probe.draws, probe.triangles, probe.sunDraws, probe.sunTriangles, probe.sent, probe.links];
			const began = performance.now();
			for (const [, each] of run) each(now);
			if (probe.on) probe.frames.push({ cpu: performance.now() - began, gap: probe.last ? now - probe.last : 0, draws: probe.draws - before[0], triangles: probe.triangles - before[1], sunDraws: probe.sunDraws - before[2], sunTriangles: probe.sunTriangles - before[3], sent: probe.sent - before[4], links: probe.links - before[5], heap: performance.memory ? performance.memory.usedJSHeapSize : 0 });
			probe.last = now;
		});
		return ids;
	};
})();`;

/**
 * With --census: has the scene note where each of its things was made (`tagged` in `scene.ts`), so that a draw call can
 * be put down to the line that made what it drew. Best read from the dev server, where the lines are the source's.
 */
const TAGGING = `window.__tag = true;`;

/**
 * Runs in the page for --census: what `frames` frames draw, a draw call at a time, put down to the view it is drawn
 * for (the picture, the sun's, or another target) and the line of the game's that made it, with its name and how many
 * of its calls draw the same geometry. Counts are a frame's.
 */
const CENSUS = (frames) => `(async () => {
	const { renderer, shadowTarget } = window.__raw;
	const rows = new Map();
	const where = (stack) => {
		for (const line of String(stack).split("\\n").slice(1)) {
			if (/tessellate\\/scene|node_modules|three/.test(line)) continue;
			const at = /(?:at (\\S+) \\()?[^(]*?\\/(src\\/[^?:]+)[^:]*:(\\d+)/.exec(line);
			if (at) return at[2] + ":" + at[3] + (at[1] ? " " + at[1] : "");
		}
		return "?";
	};
	const named = (object) => { const names = []; for (let o = object; o && names.length < 3; o = o.parent) if (o.name) names.push(o.name); return names.join("<"); };
	const made = (object) => { for (let o = object; o; o = o.parent) if (o.userData?.made) return where(o.userData.made); return "(the lab's own)"; };
	const direct = renderer.renderBufferDirect;
	renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
		const target = renderer.getRenderTarget();
		const pass = !target ? "picture" : target === shadowTarget ? "sun" : "target " + target.width + "x" + target.height;
		const key = pass + "\\t" + made(object) + "\\t" + (named(object) || object.type);
		const row = rows.get(key) ?? { calls: 0, triangles: 0, geometries: new Set(), materials: new Set(), instanced: 0 };
		row.calls++;
		const drawn = Math.min(geometry.drawRange.count, geometry.index ? geometry.index.count : geometry.attributes.position?.count ?? 0);
		row.triangles += (drawn / 3) * (object.isInstancedMesh ? object.count : Number.isFinite(geometry.instanceCount) ? geometry.instanceCount : 1);
		row.geometries.add(geometry.uuid);
		row.materials.add(material.uuid);
		if (object.isInstancedMesh || geometry.isInstancedBufferGeometry) row.instanced++;
		rows.set(key, row);
		return direct.apply(this, arguments);
	};
	// How many pictures a frame draws (more than one would be a frame drawn twice over).
	const render = renderer.render;
	let pictures = 0;
	renderer.render = function (scene, camera) { if (!renderer.getRenderTarget()) pictures++; return render.apply(this, arguments); };
	const before = [window.__probe.draws, window.__probe.sunDraws];
	await new Promise((done) => { let n = 0; const tick = () => (++n >= ${frames} ? done() : requestAnimationFrame(tick)); requestAnimationFrame(tick); });
	renderer.renderBufferDirect = direct;
	renderer.render = render;
	const counted = [(window.__probe.draws - before[0]) / ${frames}, (window.__probe.sunDraws - before[1]) / ${frames}];
	return JSON.stringify({ counted, pictures: pictures / ${frames}, rows: [...rows].map(([key, row]) => { const [pass, from, name] = key.split("\\t"); return { pass, from, name, calls: row.calls / ${frames}, triangles: row.triangles / ${frames}, geometries: row.geometries.size, materials: row.materials.size, instanced: row.instanced / ${frames} }; }) });
})()`;

/** Prints a census (see `CENSUS`): for each view, what its calls are, most first. */
const printCensus = (taken) => {
	const { counted, pictures, rows } = JSON.parse(taken);
	const passes = [...new Set(rows.map((row) => row.pass))];
	console.log(`${"".padEnd(14)} census: the probe counted ${round(counted[0])} + ${round(counted[1])} calls a frame, in ${round(pictures)} pictures a frame`);
	for (const pass of passes) {
		const mine = rows.filter((row) => row.pass === pass).sort((a, b) => b.calls - a.calls);
		const total = mine.reduce((sum, row) => sum + row.calls, 0);
		console.log(`${"".padEnd(14)} ${pass}: ${round(total)} calls`);
		const byFile = new Map();
		for (const row of mine) byFile.set(row.from.split(":")[0], (byFile.get(row.from.split(":")[0]) ?? 0) + row.calls);
		console.log(
			`${"".padEnd(16)}by file: ${[...byFile]
				.sort((a, b) => b[1] - a[1])
				.map(([file, calls]) => `${file.replace("src/", "")} ${round(calls)}`)
				.join(", ")}`,
		);
		for (const row of mine.slice(0, Number(option("census-rows") ?? 30)))
			console.log(
				`${"".padEnd(16)}${String(round(row.calls)).padStart(6)}  ${row.from}  ${row.name}  (${Math.round(row.triangles).toLocaleString("en")} triangles, ${row.geometries} geometries, ${row.materials} materials${row.instanced ? `, ${round(row.instanced)} instanced` : ""})`,
			);
	}
};

/**
 * What each scene may cost. Counts are held to always: triangles and draw calls in the picture and in the sun's view
 * (the median frame), kilobytes of vertex data sent in the median frame, programs linked while it was measured.
 * `any` is for every scene; a scene's own line overrides it.
 */
const BUDGETS = {
	any: { sentKB: 100, links: 2, cpuP95: 12, allocMB: 30, over50: 3 },
	start: { triangles: 500000, sunTriangles: 250000, draws: 80, sunDraws: 60 },
	// The survey is in the first sea, the Coral Isles, with its island in view: no longer over open water.
	survey: { triangles: 450000, sunTriangles: 100000, draws: 80, sunDraws: 60 },
	town: { triangles: 750000, sunTriangles: 400000, draws: 250, sunDraws: 200 },
	"town-below": { triangles: 1300000, sunTriangles: 550000, draws: 350, sunDraws: 200 },
	underwater: { triangles: 1300000, sunTriangles: 400000, draws: 350, sunDraws: 200 },
	"island-night": { triangles: 1050000, sunTriangles: 650000, draws: 350, sunDraws: 150 },
	deck: { triangles: 600000, sunTriangles: 150000, draws: 250, sunDraws: 130 },
};
/** The budgets that are only held to with --strict: they are the machine's as much as the game's. */
const TIMED = ["cpuP95", "allocMB", "over50"];
/** What a scene's measurements break of its budget: a line for each. */
const broken = (result) => {
	const budget = { ...BUDGETS.any, ...BUDGETS[result.name] };
	return Object.entries(budget)
		.filter(([key, most]) => (flag("strict") || !TIMED.includes(key)) && result[key] > most)
		.map(([key, most]) => `${key} ${result[key].toLocaleString("en")} is over its budget of ${most.toLocaleString("en")}`);
};

const quantile = (list, q) => {
	const sorted = [...list].sort((a, b) => a - b);
	return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
};
const round = (value, places = 1) => Math.round(value * 10 ** places) / 10 ** places;

/** Measures whatever is on the page for `SECONDS`. */
const measure = async (game) => {
	await game.page.eval(`(window.gc?.(), window.__probe.frames = [], window.__probe.on = true)`);
	await sleep(SECONDS * 1000);
	const frames = JSON.parse(await game.page.eval(`(window.__probe.on = false, JSON.stringify(window.__probe.frames))`));
	// A frame that drew nothing was a frame the game chose not to redraw.
	const drew = frames.filter((frame) => frame.draws + frame.sunDraws > 0);
	const gaps = drew.map((frame) => frame.gap).filter((gap) => gap > 0);
	const of = (key, q, places = 0) =>
		round(
			quantile(
				drew.map((frame) => frame[key]),
				q,
			),
			places,
		);
	// What was allocated: every rise of the heap from one frame to the next, added up; a fall is a collection.
	let [grown, collections] = [0, 0];
	for (let n = 1; n < frames.length; n++) {
		const rise = frames[n].heap - frames[n - 1].heap;
		if (rise > 0) grown += rise;
		else if (rise < -200000) collections++;
	}
	// three's own count of what is held, and the scene's of the GPU's time, where the page gives them.
	const held = JSON.parse(
		await game.page.eval(
			`JSON.stringify(window.__raw ? { programs: window.__raw.renderer.info.programs.length, geometries: window.__raw.renderer.info.memory.geometries, textures: window.__raw.renderer.info.memory.textures, cost: window.__scene?.cost?.() ?? null } : null)`,
		),
	);
	return {
		frames: frames.length,
		drawn: drew.length,
		fps: round(frames.length / SECONDS),
		cpuMedian: of("cpu", 0.5, 2),
		cpuP95: of("cpu", 0.95, 2),
		cpuP99: of("cpu", 0.99, 2),
		cpuMax: round(Math.max(0, ...drew.map((f) => f.cpu)), 2),
		gapMedian: round(quantile(gaps, 0.5), 1),
		gapP95: round(quantile(gaps, 0.95), 1),
		gapP99: round(quantile(gaps, 0.99), 1),
		gapMax: round(Math.max(0, ...gaps), 1),
		over33: gaps.filter((gap) => gap > 33.4).length,
		over50: gaps.filter((gap) => gap > 50).length,
		draws: of("draws", 0.5),
		triangles: of("triangles", 0.5),
		sunDraws: of("sunDraws", 0.5),
		sunTriangles: of("sunTriangles", 0.5),
		sentKB: round(of("sent", 0.5) / 1024),
		sentKBMax: round(Math.max(0, ...drew.map((f) => f.sent)) / 1024),
		links: frames.reduce((sum, frame) => sum + frame.links, 0),
		allocMB: round(grown / SECONDS / 2 ** 20),
		collections,
		heapMB: round((frames.at(-1)?.heap ?? 0) / 2 ** 20),
		programs: held?.programs ?? null,
		geometries: held?.geometries ?? null,
		textures: held?.textures ?? null,
		gpuMedian: held?.cost?.gpu ? round(held.cost.gpu, 2) : null,
		gpuP90: held?.cost?.gpu90 ? round(held.cost.gpu90, 2) : null,
	};
};

/** The scenes: each takes a page on the start screen and leaves it showing what is to be measured. */
const SCENES = [
	{ name: "start", about: "The start screen: the sea, the loose pontoons, the animals", async set() {} },
	{
		name: "survey",
		about: "The survey: six sites in the first sea",
		async set(game) {
			// New World, a look, the world: Start is on the last step.
			await game.click("[data-new]");
			await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "look"`);
			await game.click("[data-next]");
			await game.waitDom(`document.querySelector("[data-menu]").dataset.step === "world"`);
			await game.click("[data-start]");
			await game.waitDom(`document.body.dataset.screen === "survey"`);
		},
	},
	{
		name: "town",
		about: "A base of 40 platforms with something built on every deck, from above, at midday",
		async set(game) {
			// The Kelp Coast, whose climate sells wind and lighthouses; a Nation, so that every build is open; a yard tug of
			// its own, so that what is ordered is towed in without the player.
			await game.begin({ mode: "Creative", sea: "Kelp Coast" });
			await game.call(`[g.testTier(5), g.testYardTug()]`);
			const mix = ["house", "house", "house", "solar", "farm", "fish", "house", "grass", "mine", "factory", "house", "school", "clinic", "comms", "drones", "wind", "house", "port", "hall", "lighthouse"];
			const bare = await game.order(38, "flotation", { timeout: 120000 });
			await game.call(`(${JSON.stringify(bare)}).forEach((i, n) => g.testBuildAt(i, ${JSON.stringify(mix)}[n % ${mix.length}]))`);
			await game.call(`(d => d.areas.slice(0, 12).forEach((a) => { g.setTool("upgrade"); const at = g.testScreen(a.i); g.tap(at.x, at.y); }))(g.debug())`);
			// Lived in: settlers have come to every house there is room in (they come by asking, not by the build).
			await game.call(`[g.setTool(null), g.testSettle(200), g.testNight(0.3), g.camera.home?.()]`);
			await game.shifts(3);
			const made = await game.g(`({ platforms: d.anchoring.need, residents: d.residents })`);
			if (made.platforms < 40) throw new Error(`The town has ${made.platforms} platforms, not 40`);
			return `${made.platforms} platforms, ${made.residents} residents`;
		},
	},
	{
		name: "town-below",
		about: "The same town, looking up from under the water",
		async set(game) {
			await SCENES.find((scene) => scene.name === "town").set(game);
			await game.click('[data-about-title="Below"]');
			await game.waitFor(`d.camera.below && d.camera.plunge > 0.99`);
		},
	},
	{
		name: "underwater",
		about: "The player three metres under, off the quay, by day",
		async set(game) {
			await game.begin({ mode: "Medium", name: "Probe" });
			await game.call(`[g.testNight(0.3), g.testSwim(true, 3)]`);
			await game.waitFor(`d.camera.y < -1`);
		},
	},
	{
		name: "quay",
		about: "The player on the quay by day, looking out over the base, the telescope in hand",
		async set(game) {
			await game.begin({ mode: "Creative", name: "Probe" });
			await game.call(`[g.testNight(0.3), g.testStand(0.5, -0.5), g.testHold("telescope"), g.testRun(0.5), g.testTip(2.6, 0.1)]`);
			await game.waitFor(`d.telescope.held && d.telescope.up === 0`);
		},
	},
	{
		name: "quay-telescope",
		about: "The same, the telescope at the eye at 8×: the eye's own camera narrowed, nothing drawn twice",
		async set(game) {
			await SCENES.find((scene) => scene.name === "quay").set(game);
			await game.call(`g.testTelescope(true)`);
			await game.waitFor(`d.telescope.closed >= 1 && d.telescope.times > 7.9`);
			return `${(await game.g(`d.telescope.fov`)).toFixed(1)}° through it`;
		},
	},
	// The sea's legends (mythworld.ts), each at the heaviest moment of its meeting: what a frame costs with one about.
	...[
		["myth-none", "The same tug by the wreck at night with none of the legends about: what the four below are measured against", null, "true", false],
		["myth-kraken", "A tug at night in a kraken's arms: eight arms up round her and its body under her", "kraken", `d.myth.kraken?.phase === "grasp"`, false],
		["myth-serpent", "A sea serpent alongside a tug at dusk: eight lengths of it, its coils out", "serpent", `d.myth.serpent?.phase === "show"`, true],
		["myth-island", "The island fish asleep a short way off a tug by day, its back out", "aspidochelone", `d.myth.island?.phase === "asleep"`, true],
		["myth-dutchman", "The Flying Dutchman under sail near a tug in a storm at night, lanterns lit", "dutchman", `d.myth.dutchman?.phase === "sail"`, true],
	].map(([name, about, id, ready, near]) => ({
		name,
		about,
		async set(game) {
			await game.begin({ mode: "Creative", name: "Probe" });
			await game.call(`[g.setWeather(${id === "dutchman" ? '"Storm"' : '"Clear"'}), g.testNight(${id === "aspidochelone" ? 0.3 : id === "serpent" ? 0.652 : 0.78}), g.testGo("wreck"), g.setAbove(true), g.testRun(0.5)]`);
			if (!id) return;
			if (!(await game.call(`g.testMyth(${JSON.stringify(id)}, ${near})`))) throw new Error(`The ${id} did not come`);
			for (let t = 0; t < 60 && !(await game.g(ready)); t++) await game.call(`g.testRun(1)`);
			if (!(await game.g(ready))) throw new Error(`The ${id} never got to ${ready}`);
		},
	})),
	{
		name: "karst",
		about: "A player in a boat among the Stone Forest's towers by day, the giants, the arch and the hong in view",
		async set(game) {
			await game.begin({ mode: "Creative", name: "Probe", sea: "Stone Forest" });
			await game.call(`[g.testNight(0.3), g.testBiome("karst", -18, -16), g.testRun(1.5)]`);
			const at = await game.call(`g.testBiome("karst", -18, -16)`);
			const middle = await game.call(`g.testBiome("karst", 0, 0)`);
			await game.call(`[g.testBiome("karst", -18, -16), g.testEye(${at.x}, 1.4, ${at.z}, ${middle.x - 64}, 8, ${middle.z - 70}), g.testRun(1)]`);
			const land = await game.g(`d.biome.land.find((r) => r.id === "karst")`);
			return `land ${land.triangles} triangles in ${land.calls} draws, built in ${land.ms} ms`;
		},
	},
	{
		name: "island-night",
		about: "The player ashore on the island at night, with the Gaunts out",
		async set(game) {
			await game.begin({ mode: "Medium", name: "Probe" });
			await game.call(`[g.testBody({ lives: 99 }), g.testAshore(), g.testNight(0.78)]`);
			await game.waitFor(`d.shore.light === "night" && d.swimmer.ashore`, { timeout: 20000 });
		},
	},
	{
		name: "deck",
		about: "The player standing on the first deck, by day",
		async set(game) {
			await game.begin({ mode: "Medium", name: "Probe" });
			await game.call(`[g.testNight(0.3)]`);
		},
	},
];

const scenes = async (base, gpu) => {
	const browser = await launch({ headed: flag("headed"), gpu, extra: ["--enable-precise-memory-info", "--js-flags=--expose-gc"] });
	const version = await browser.version();
	const out = [];
	try {
		for (const scene of wanted.length ? SCENES.filter((s) => wanted.some((want) => s.name.includes(want))) : SCENES) {
			const game = await openGame(browser, base, { slot: `perf-${scene.name}`, query: { fast: "10", probe: "1", ratio: "1", gpu: "1" } });
			try {
				await game.page.preload(COUNTERS);
				if (flag("census")) await game.page.preload(TAGGING);
				await game.load();
				const note = (await scene.set(game)) ?? "";
				// Let the scene settle: shaders compile and tugs come home in the first couple of seconds.
				await sleep(2500);
				const result = { name: scene.name, about: scene.about, note, ...(await measure(game)) };
				result.over = flag("no-budgets") ? [] : broken(result);
				out.push(result);
				console.log(
					`${scene.name.padEnd(14)} ${String(result.cpuMedian).padStart(6)} ms cpu (p95 ${String(result.cpuP95).padStart(6)}, worst ${String(result.cpuMax).padStart(6)})  ${String(result.fps).padStart(5)} fps  ${String(result.draws).padStart(4)}+${String(result.sunDraws).padEnd(4)} draws  ${String(result.triangles).padStart(8)}+${String(result.sunTriangles).padEnd(8)} triangles  ${String(result.sentKB).padStart(6)} kB sent  ${String(result.allocMB).padStart(5)} MB/s  ${result.gpuMedian === null ? "" : `GPU ${result.gpuMedian} ms  `}${note}`,
				);
				for (const line of result.over) console.log(`${"".padEnd(14)} OVER BUDGET: ${line}`);
				if (flag("census")) printCensus(await game.page.eval(CENSUS(10)));
				mkdirSync(RESULTS, { recursive: true });
				await game.page.screenshot(join(RESULTS, `perf-${scene.name}.png`));
			} catch (error) {
				out.push({ name: scene.name, about: scene.about, error: error.message });
				console.log(`${scene.name.padEnd(14)} FAILED: ${error.message.split("\n")[0]}`);
			} finally {
				await game.close();
			}
		}
	} finally {
		await browser.close();
	}
	return { version, scenes: out };
};

/** Builds the production bundle into a folder of its own and lists what is in it. */
const bundle = (root) => {
	const outDir = join(RESULTS, "perf-dist");
	rmSync(outDir, { recursive: true, force: true });
	execFileSync(process.execPath, [join(REPO, "node_modules/vite/bin/vite.js"), "build", "--outDir", outDir, "--logLevel", "warn"], { cwd: root, stdio: ["ignore", "ignore", "inherit"] });
	const files = [];
	const walk = (dir) => {
		for (const name of readdirSync(dir)) {
			const path = join(dir, name);
			if (statSync(path).isDirectory()) walk(path);
			else files.push({ file: path.slice(outDir.length + 1).replace(/-[A-Za-z0-9_-]{8}(\.\w+)$/, "-[hash]$1"), bytes: statSync(path).size, gzip: gzipSync(readFileSync(path)).length });
		}
	};
	walk(outDir);
	rmSync(outDir, { recursive: true, force: true });
	return files.sort((a, b) => b.bytes - a.bytes);
};

const kb = (bytes) => `${round(bytes / 1024)} kB`;
const tables = (run) => {
	const lines = [
		`Measured ${run.when} on ${run.machine}, ${run.browser}, GPU through ANGLE ${run.gpu}, window 1280 × 800, ${run.server}, ${SECONDS} s a scene.`,
		"",
		"| Scene | CPU per frame, median | p95 | worst | Frames a second | Draw calls: picture + sun's view | Triangles: picture + sun's view | Sent to the GPU a frame | Allocated | JS heap |",
		"| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
		...run.scenes.map((s) =>
			s.error
				? `| ${s.name} | failed: ${s.error.split("\n")[0]} | | | | | | | | |`
				: `| ${s.name} | ${s.cpuMedian} ms | ${s.cpuP95} ms | ${s.cpuMax} ms | ${s.fps} | ${s.draws} + ${s.sunDraws} | ${s.triangles.toLocaleString("en")} + ${s.sunTriangles.toLocaleString("en")} | ${s.sentKB} kB | ${s.allocMB} MB/s | ${s.heapMB} MB |`,
		),
		"",
		...run.scenes.map((s) => `- **${s.name}**: ${s.about}${s.note ? ` (${s.note})` : ""}.`),
	];
	if (run.bundle) {
		const total = run.bundle.reduce((sum, f) => sum + f.bytes, 0);
		const gz = run.bundle.reduce((sum, f) => sum + f.gzip, 0);
		lines.push("", "| File in the production bundle | Size | Gzipped |", "| --- | ---: | ---: |", ...run.bundle.map((f) => `| \`${f.file}\` | ${kb(f.bytes)} | ${kb(f.gzip)} |`), `| **Total** | **${kb(total)}** | **${kb(gz)}** |`);
	}
	return lines.join("\n");
};

const main = async () => {
	const gpu = option("gpu") ?? process.env.PLAY_GPU ?? (process.platform === "darwin" ? "metal" : "swiftshader");
	const server = await serve({ url: option("url"), root: option("root"), build: flag("build") });
	let run;
	try {
		const measured = await scenes(server.url, gpu);
		run = {
			when: new Date().toISOString().slice(0, 10),
			machine: `${cpus()[0]?.model ?? "unknown CPU"}, ${Math.round(totalmem() / 2 ** 30)} GB`,
			browser: measured.version,
			gpu,
			server: option("url") ? `served from ${option("url")}` : flag("build") ? "the production bundle" : "Vite dev server (unminified modules)",
			scenes: measured.scenes,
		};
	} finally {
		await server.stop();
	}
	if (!flag("no-bundle") && !wanted.length) {
		try {
			run.bundle = bundle(option("root") ?? REPO);
			console.log(`\nbundle: ${run.bundle.map((f) => `${f.file} ${kb(f.bytes)} (${kb(f.gzip)} gz)`).join(" · ")}`);
		} catch (error) {
			run.bundleError = String(error.message).split("\n")[0];
			console.log(`\nbundle: could not be built (${run.bundleError})`);
		}
	}
	mkdirSync(RESULTS, { recursive: true });
	writeFileSync(join(RESULTS, "perf.json"), JSON.stringify(run, null, 2));
	if (flag("write")) {
		const file = join(REPO, "docs/perf.md");
		const doc = readFileSync(file, "utf8");
		const [open, close] = ["<!-- baseline:start -->", "<!-- baseline:end -->"];
		if (!doc.includes(open) || !doc.includes(close)) throw new Error(`docs/perf.md has no ${open} … ${close} markers to write between`);
		writeFileSync(file, `${doc.slice(0, doc.indexOf(open) + open.length)}\n\n${tables(run)}\n\n${doc.slice(doc.indexOf(close))}`);
		// Laid out as the formatter would, so that `npm run format:check` has nothing to say about it.
		execFileSync(process.execPath, [join(REPO, "node_modules/prettier/bin/prettier.cjs"), "--write", "--log-level", "warn", file], { cwd: REPO, stdio: "inherit" });
		console.log("\nWrote the baseline into docs/perf.md");
	}
	const over = run.scenes.filter((s) => s.over?.length);
	if (over.length) console.log(`\nOver budget: ${over.map((s) => s.name).join(", ")}`);
	return run.scenes.some((s) => s.error) || over.length ? 1 : 0;
};

main().then(
	(code) => process.exit(code),
	(error) => {
		console.error(error);
		process.exit(1);
	},
);
