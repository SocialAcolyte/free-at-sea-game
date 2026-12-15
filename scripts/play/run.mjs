#!/usr/bin/env node
/**
 * The browser suite: plays the game in headless Chrome and checks what happens.
 *
 *   npm run test:play                      every scenario
 *   npm run test:play -- villages          every scenario whose name has "villages" in it
 *   npm run test:play -- seas/lake telescope/raise
 *   npm run test:play -- --list            the names, and what each checks
 *
 * Options:
 *   --url <address>   test a server that is already running, instead of starting Vite on port 5194
 *   --build           build the production bundle first and test that: a fixed copy, unmoved by edits made mid-run
 *   --root <dir>      start Vite for another checkout of the game
 *   --headed          show the browser
 *   --gpu <which>     "metal" (the default on a Mac) or "swiftshader" (software; the default elsewhere)
 *   --bail            stop at the first failure
 *   --retries <n>     run a failing scenario again up to n times (default 0)
 *
 * A scenario fails if an assertion in it does, if it runs out of time, or if the page raises an error on its
 * console. On a failure a screenshot, the game's `debug()` and the page's console are written to test-results/.
 * Exit code: 0 if everything passed, 1 otherwise.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launch } from "./lib/chrome.mjs";
import { openGame } from "./lib/game.mjs";
import { REPO, serve } from "./lib/server.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const RESULTS = process.env.PLAY_RESULTS ?? join(REPO, "test-results");

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined);
const VALUED = ["url", "root", "gpu", "retries"];
const wanted = args.filter((arg, n) => !arg.startsWith("--") && !VALUED.includes(args[n - 1]?.slice(2)));

/** Every scenario in scenarios/, in file order: `{ name, about, run, timeout?, query? }`. */
const discover = async () => {
	const all = [];
	for (const file of readdirSync(join(HERE, "scenarios"))
		.filter((name) => name.endsWith(".mjs"))
		.sort()) {
		const module = await import(pathToFileURL(join(HERE, "scenarios", file)).href);
		const group = file.replace(/^\d+-/, "").replace(/\.mjs$/, "");
		for (const scenario of module.default) all.push({ ...scenario, name: `${group}/${scenario.name}` });
	}
	const names = all.map((s) => s.name);
	const twice = names.find((name, n) => names.indexOf(name) !== n);
	if (twice) throw new Error(`Two scenarios are called ${twice}`);
	return all;
};

const withTimeout = (promise, ms, what) => {
	let timer;
	return Promise.race([promise, new Promise((_, reject) => (timer = setTimeout(() => reject(new Error(`${what} took longer than ${ms / 1000} s`)), ms)))]).finally(() => clearTimeout(timer));
};

const runOne = async (scenario, browser, base) => {
	const games = [];
	const notes = [];
	const slug = scenario.name.replace(/[^a-z0-9]+/gi, "-");
	const ctx = {
		/** Opens the game in a page of its own. Everything opened is closed, and checked for console errors, at the end. */
		async open(options = {}) {
			// Tugs at ten times their pace, and the survey the older scenarios were written on: a scenario about the survey asks for the new one.
			// The player is given the tug, with full tanks, as the scenarios written before the solar skiff expect: one about
			// the boat a new game starts in asks for none (`query: { boat: "" }`). A new world keeps the fixed atlas of seas the
			// scenarios were written on, not one laid out from a seed at random: one about seeds asks for `atlas: ""`.
			const game = await openGame(browser, base, { slot: slug, ...options, query: { fast: "10", survey: "1", settlers: "quiet", boat: "tug", atlas: "classic", ...scenario.query, ...options.query } });
			games.push(game);
			await game.load();
			return game;
		},
		/** A line for the report: something measured, or something worth knowing that is not a failure. */
		note: (text) => notes.push(text),
	};
	const started = Date.now();
	let error = null;
	try {
		await withTimeout(scenario.run(ctx), scenario.timeout ?? 90000, scenario.name);
		const problems = games.flatMap((game) => game.problems());
		if (problems.length) throw new Error(`The page raised ${problems.length} error${problems.length === 1 ? "" : "s"}:\n  ${[...new Set(problems)].slice(0, 8).join("\n  ")}`);
	} catch (caught) {
		error = caught instanceof Error ? caught : new Error(String(caught));
		// What it looked like, what the game thought, and what the page said.
		for (const [n, game] of games.entries()) {
			const stem = join(RESULTS, `${slug}${games.length > 1 ? `-${n + 1}` : ""}`);
			await withTimeout(game.page.screenshot(`${stem}.png`), 5000, "screenshot").catch(() => {});
			const debug = await withTimeout(game.page.eval("JSON.stringify(window.__game?.()?.debug() ?? null, null, 1)"), 5000, "debug").catch((e) => `could not read debug(): ${e.message}`);
			writeFileSync(`${stem}.debug.json`, String(debug));
			writeFileSync(`${stem}.console.log`, [`# ${scenario.name}`, `# ${game.url}`, "", ...game.page.logs, "", "# errors", ...game.page.errors].join("\n"));
		}
	}
	for (const game of games) await game.close().catch(() => {});
	return { name: scenario.name, ok: !error, ms: Date.now() - started, error: error?.message ?? null, stack: error?.stack ?? null, notes };
};

const main = async () => {
	const all = await discover();
	if (flag("list")) {
		for (const scenario of all) console.log(`${scenario.name.padEnd(34)} ${scenario.about}`);
		return 0;
	}
	const chosen = wanted.length ? all.filter((s) => wanted.some((want) => s.name.includes(want))) : all;
	if (!chosen.length) {
		console.error(`No scenario matches ${wanted.join(", ")}. Try --list.`);
		return 1;
	}
	rmSync(RESULTS, { recursive: true, force: true });
	mkdirSync(RESULTS, { recursive: true });
	// Scenarios save their pictures under the repo's test-results/shots whatever folder the results go to.
	mkdirSync(join(REPO, "test-results", "shots"), { recursive: true });

	const server = await serve({ url: option("url"), root: option("root"), build: flag("build") });
	const browser = await launch({ headed: flag("headed"), gpu: option("gpu") });
	// Killed from outside (Ctrl-C, a CI timeout): take the server and the browser down too.
	for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
		process.once(signal, () => {
			Promise.allSettled([browser.close(), server.stop()]).finally(() => process.exit(130));
		});
	}
	const retries = Number(option("retries") ?? 0);
	console.log(`${await browser.version()} · ${server.url} · ${chosen.length} scenario${chosen.length === 1 ? "" : "s"}\n`);
	const results = [];
	const began = Date.now();
	try {
		for (const scenario of chosen) {
			let result = await runOne(scenario, browser, server.url);
			for (let again = 0; !result.ok && again < retries; again++) result = { ...(await runOne(scenario, browser, server.url)), retried: again + 1 };
			results.push(result);
			console.log(`${result.ok ? "  ok  " : " FAIL "} ${result.name.padEnd(34)} ${(result.ms / 1000).toFixed(1).padStart(5)} s${result.retried ? (result.ok ? `  (passed on retry ${result.retried})` : `  (failed ${result.retried + 1} times)`) : ""}`);
			for (const note of result.notes) console.log(`         · ${note}`);
			if (!result.ok) console.log(`         ${result.error.split("\n").join("\n         ")}`);
			if (!result.ok && flag("bail")) break;
		}
	} finally {
		await browser.close().catch(() => {});
		await server.stop().catch(() => {});
	}
	const failed = results.filter((r) => !r.ok);
	writeFileSync(join(RESULTS, "summary.json"), JSON.stringify({ url: server.url, seconds: (Date.now() - began) / 1000, passed: results.length - failed.length, failed: failed.length, results }, null, 2));
	console.log(`\n${results.length - failed.length} passed, ${failed.length} failed, in ${((Date.now() - began) / 1000).toFixed(0)} s`);
	if (failed.length) console.log(`Screenshots, debug() and console logs for the failures are in test-results/\nFailed: ${failed.map((r) => r.name).join(", ")}`);
	return failed.length ? 1 : 0;
};

main().then(
	(code) => process.exit(code),
	(error) => {
		console.error(error);
		process.exit(1);
	},
);
