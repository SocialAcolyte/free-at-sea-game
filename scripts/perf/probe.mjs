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
 * longer than the default 5.
 *
 * How it measures. The game exposes no handle on its renderer, so nothing is read from three's `renderer.info`.
 * Instead a script is put into the page before the game loads which wraps the WebGL2 draw calls and
 * `requestAnimationFrame`: every frame it notes how long the game's own callbacks ran (the CPU cost of a frame),
 * how long it was since the last frame, how many draw calls were issued and how many triangles they carried.
 * Chrome presents at the display's rate at most, so frames per second cannot show headroom; the CPU milliseconds
 * can. The numbers are for this machine's GPU through headless Chrome: compare them with each other, run to run,
 * not with a player's laptop.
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
const wanted = args.filter((arg, n) => !arg.startsWith("--") && !["url", "root", "gpu", "seconds"].includes(args[n - 1]?.slice(2)));
const SECONDS = Number(option("seconds") ?? 5);
const RESULTS = join(REPO, "test-results");

/** Runs in the page before anything of the game's: counts what each frame draws and how long it takes. */
const COUNTERS = `(() => {
	const probe = (window.__probe = { on: false, frames: [], draws: 0, triangles: 0, contexts: 0, last: 0 });
	const trianglesIn = (gl, mode, count) => (mode === gl.TRIANGLES ? count / 3 : mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN ? Math.max(0, count - 2) : 0);
	const wrap = (proto) => {
		if (!proto) return;
		const { drawElements, drawArrays, drawElementsInstanced, drawArraysInstanced } = proto;
		proto.drawElements = function (mode, count, ...rest) { probe.draws++; probe.triangles += trianglesIn(this, mode, count); return drawElements.call(this, mode, count, ...rest); };
		proto.drawArrays = function (mode, first, count) { probe.draws++; probe.triangles += trianglesIn(this, mode, count); return drawArrays.call(this, mode, first, count); };
		if (drawElementsInstanced) proto.drawElementsInstanced = function (mode, count, type, offset, instances) { probe.draws++; probe.triangles += trianglesIn(this, mode, count) * instances; return drawElementsInstanced.call(this, mode, count, type, offset, instances); };
		if (drawArraysInstanced) proto.drawArraysInstanced = function (mode, first, count, instances) { probe.draws++; probe.triangles += trianglesIn(this, mode, count) * instances; return drawArraysInstanced.call(this, mode, first, count, instances); };
	};
	wrap(window.WebGL2RenderingContext?.prototype);
	wrap(window.WebGLRenderingContext?.prototype);
	const getContext = HTMLCanvasElement.prototype.getContext;
	HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { const made = getContext.call(this, kind, ...rest); if (made && /webgl/.test(kind)) probe.contexts++; return made; };
	const raf = window.requestAnimationFrame.bind(window);
	// Every callback asked for in one frame is run inside one timed stretch.
	let queued = [];
	window.requestAnimationFrame = (callback) => {
		queued.push(callback);
		if (queued.length > 1) return 0;
		return raf((now) => {
			const run = queued;
			queued = [];
			const [draws, triangles, began] = [probe.draws, probe.triangles, performance.now()];
			for (const each of run) each(now);
			if (probe.on) probe.frames.push({ cpu: performance.now() - began, gap: probe.last ? now - probe.last : 0, draws: probe.draws - draws, triangles: probe.triangles - triangles });
			probe.last = now;
		});
	};
})();`;

const quantile = (list, q) => {
	const sorted = [...list].sort((a, b) => a - b);
	return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
};
const round = (value, places = 1) => Math.round(value * 10 ** places) / 10 ** places;

/** Measures whatever is on the page for `SECONDS`. */
const measure = async (game) => {
	await game.page.eval(`(window.__probe.frames = [], window.__probe.on = true)`);
	await sleep(SECONDS * 1000);
	const frames = JSON.parse(await game.page.eval(`(window.__probe.on = false, JSON.stringify(window.__probe.frames))`));
	// A frame that drew nothing was a frame the game chose not to redraw.
	const drew = frames.filter((frame) => frame.draws > 0);
	const gaps = drew.map((frame) => frame.gap).filter((gap) => gap > 0);
	const heap = await game.page.eval(`performance.memory ? performance.memory.usedJSHeapSize : 0`);
	return {
		frames: frames.length,
		drawn: drew.length,
		fps: round(frames.length / SECONDS),
		cpuMedian: round(
			quantile(
				drew.map((f) => f.cpu),
				0.5,
			),
			2,
		),
		cpuP95: round(
			quantile(
				drew.map((f) => f.cpu),
				0.95,
			),
			2,
		),
		cpuMax: round(Math.max(0, ...drew.map((f) => f.cpu)), 2),
		gapMedian: round(quantile(gaps, 0.5), 1),
		gapP95: round(quantile(gaps, 0.95), 1),
		draws: Math.round(
			quantile(
				drew.map((f) => f.draws),
				0.5,
			),
		),
		triangles: Math.round(
			quantile(
				drew.map((f) => f.triangles),
				0.5,
			),
		),
		heapMB: round(heap / 2 ** 20),
	};
};

/** The scenes: each takes a page on the start screen and leaves it showing what is to be measured. */
const SCENES = [
	{ name: "start", about: "The start screen: the sea, the loose pontoons, the animals", async set() {} },
	{
		name: "survey",
		about: "The survey: six sites over open water",
		async set(game) {
			await game.click("[data-new]");
			await game.choose("plays", "Mayor");
			for (let n = 0; n < 3; n++) await game.click("[data-next]");
			await game.click("[data-start]");
			await game.waitDom(`document.body.dataset.screen === "survey"`);
		},
	},
	{
		name: "town",
		about: "A Mayor's town of 40 platforms with something built on every deck, from above, at midday",
		async set(game) {
			await game.begin({ play: "Mayor", mode: "Creative", map: "High Seas", place: "Islands" });
			await game.answer();
			const mix = ["house", "house", "house", "solar", "farm", "fish", "house", "grass", "mine", "factory", "house", "school", "clinic", "comms", "drones", "wind", "house", "port", "hall", "lighthouse"];
			const bare = await game.order(38, "flotation", { timeout: 120000 });
			await game.call(`(${JSON.stringify(bare)}).forEach((i, n) => g.testBuildAt(i, ${JSON.stringify(mix)}[n % ${mix.length}]))`);
			await game.call(`(d => d.areas.slice(0, 12).forEach((a) => { g.setTool("upgrade"); const at = g.testScreen(a.i); g.tap(at.x, at.y); }))(g.debug())`);
			await game.call(`[g.setTool(null), g.testNight(0.3), g.camera.home?.()]`);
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
		about: "A Colonist three metres under, off the quay, by day",
		async set(game) {
			await game.begin({ play: "Colonist", mode: "Medium", name: "Probe" });
			await game.call(`[g.testOpening(true), g.testNight(0.3), g.testSwim(true, 3)]`);
			await game.waitFor(`d.camera.y < -1`);
		},
	},
	{
		name: "quay",
		about: "A Colonist on the quay by day, looking out over the town, the magnifying glass in hand",
		async set(game) {
			await game.begin({ play: "Colonist", mode: "Creative", name: "Probe" });
			await game.call(`[g.testOpening(true), g.testNight(0.3), g.testStand(0.5, -0.5), g.testHold("glass"), g.testRun(0.5), g.testTip(2.6, 0.1)]`);
			await game.waitFor(`d.glass.held && d.glass.up === 0`);
		},
	},
	{
		name: "quay-glass",
		about: "The same, the glass at the eye: the scene is drawn a second time through its lens",
		async set(game) {
			await SCENES.find((scene) => scene.name === "quay").set(game);
			await game.call(`g.testGlass(true)`);
			await game.waitFor(`d.glass.atEye > 0.99 && d.glass.drawing`);
			return `lens ${await game.g(`d.glass.side`)} px a side`;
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
			await game.begin({ play: "Colonist", mode: "Creative", name: "Probe" });
			await game.call(`[g.testOpening(true), g.setWeather(${id === "dutchman" ? '"Storm"' : '"Clear"'}), g.testNight(${id === "aspidochelone" ? 0.3 : id === "serpent" ? 0.652 : 0.78}), g.testGo("wreck"), g.setAbove(true), g.testRun(0.5)]`);
			if (!id) return;
			if (!(await game.call(`g.testMyth(${JSON.stringify(id)}, ${near})`))) throw new Error(`The ${id} did not come`);
			for (let t = 0; t < 60 && !(await game.g(ready)); t++) await game.call(`g.testRun(1)`);
			if (!(await game.g(ready))) throw new Error(`The ${id} never got to ${ready}`);
		},
	})),
	{
		name: "island-night",
		about: "A Colonist ashore on the island at night, with the Gaunts out",
		async set(game) {
			await game.begin({ play: "Colonist", mode: "Medium", name: "Probe" });
			await game.call(`[g.testOpening(true), g.testBody({ lives: 99 }), g.testAshore(), g.testNight(0.78)]`);
			await game.waitFor(`d.shore.light === "night" && d.swimmer.ashore`, { timeout: 20000 });
		},
	},
];

const scenes = async (base, gpu) => {
	const browser = await launch({ headed: flag("headed"), gpu });
	const version = await browser.version();
	const out = [];
	try {
		for (const scene of wanted.length ? SCENES.filter((s) => wanted.some((want) => s.name.includes(want))) : SCENES) {
			const game = await openGame(browser, base, { slot: `perf-${scene.name}`, query: { fast: "10" } });
			try {
				await game.page.preload(COUNTERS);
				await game.load();
				const note = (await scene.set(game)) ?? "";
				// Let the scene settle: shaders compile and tugs come home in the first couple of seconds.
				await sleep(2500);
				const result = { name: scene.name, about: scene.about, note, ...(await measure(game)) };
				out.push(result);
				console.log(
					`${scene.name.padEnd(14)} ${String(result.cpuMedian).padStart(6)} ms cpu (p95 ${String(result.cpuP95).padStart(6)})  ${String(result.fps).padStart(5)} fps  ${String(result.draws).padStart(5)} draws  ${String(result.triangles).padStart(9)} triangles  ${String(result.heapMB).padStart(6)} MB heap  ${note}`,
				);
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
		"| Scene | CPU per frame, median | p95 | worst | Frames a second | Draw calls | Triangles | JS heap |",
		"| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
		...run.scenes.map((s) => (s.error ? `| ${s.name} | failed: ${s.error.split("\n")[0]} | | | | | | |` : `| ${s.name} | ${s.cpuMedian} ms | ${s.cpuP95} ms | ${s.cpuMax} ms | ${s.fps} | ${s.draws} | ${s.triangles.toLocaleString("en")} | ${s.heapMB} MB |`)),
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
	return run.scenes.some((s) => s.error) ? 1 : 0;
};

main().then(
	(code) => process.exit(code),
	(error) => {
		console.error(error);
		process.exit(1);
	},
);
