/**
 * The game, served for a test run. By default this starts Vite's dev server for the repository on a spare port,
 * with hot reload off so that a file saved mid-run does not reload the page being played, and stops it afterwards.
 * `url` (or PLAY_URL) points the run at a server that is already up instead. `build` builds the production bundle
 * into a folder of its own first and serves that: a fixed copy of the game as it was when the run began, which is
 * what to use while other people are editing the source.
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sleep, until } from "./chrome.mjs";

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
export const PORT = Number(process.env.PLAY_PORT) || 5194;

const answers = async (url) => {
	try {
		return (await fetch(url, { signal: AbortSignal.timeout(2000) })).ok;
	} catch {
		return false;
	}
};

export const serve = async ({ url = process.env.PLAY_URL, root = process.env.PLAY_ROOT ?? REPO, port = PORT, build = false } = {}) => {
	if (url) {
		if (!(await answers(url))) throw new Error(`Nothing answers at ${url}`);
		return { url: url.replace(/\/$/, ""), stop: async () => {} };
	}
	const base = `http://127.0.0.1:${port}`;
	if (await answers(base)) throw new Error(`Port ${port} is already in use. Stop what is on it, or set PLAY_PORT, or pass --url ${base} to test against it.`);
	const vite = join(REPO, "node_modules/vite/bin/vite.js");
	if (!existsSync(vite)) throw new Error("Vite is not installed: run `npm install` first.");
	// One bundle per port: checkouts that share node_modules (worktrees) and test at once, each on a PLAY_PORT of its
	// own, do not build over each other's.
	const outDir = join(REPO, `node_modules/.cache/free-at-sea-play-${port}`);
	if (build) {
		try {
			execFileSync(process.execPath, [vite, "build", "--outDir", outDir, "--emptyOutDir", "--logLevel", "error"], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
		} catch (error) {
			throw new Error(`The production build failed, so there is nothing to test:\n${error.stderr ?? error.message}`, { cause: error });
		}
	}
	const args = build ? [vite, "preview", "--outDir", outDir, "--port", String(port), "--strictPort", "--host", "127.0.0.1"] : [vite, "--port", String(port), "--strictPort", "--host", "127.0.0.1"];
	const proc = spawn(process.execPath, args, { cwd: root, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, FORCE_COLOR: "0", PLAY_NO_HMR: "1" } });
	let output = "";
	let exited = null;
	proc.stdout.on("data", (chunk) => (output += chunk));
	proc.stderr.on("data", (chunk) => (output += chunk));
	proc.on("exit", (code) => (exited = code ?? 1));
	try {
		await until(
			async () => {
				if (exited !== null) throw new Error(`Vite stopped (exit ${exited}):\n${output}`);
				return answers(base);
			},
			{ timeout: 30000, every: 150, what: `Vite on port ${port}` },
		);
	} catch (error) {
		proc.kill();
		throw error;
	}
	return {
		url: base,
		output: () => output,
		async stop() {
			if (exited !== null) return;
			proc.kill();
			await until(() => exited !== null, { timeout: 5000, what: "Vite to stop" }).catch(() => proc.kill("SIGKILL"));
			await sleep(50);
		},
	};
};
