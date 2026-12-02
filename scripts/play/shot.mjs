#!/usr/bin/env node
/**
 * A picture of any page of the dev server, for looking at models: `node scripts/play/shot.mjs <path and query> <file.png>`.
 * Starts Vite on port 5194 as the browser suite does (or uses `--url`), waits for the canvas to draw, and saves the page.
 */
import { launch } from "./lib/chrome.mjs";
import { serve } from "./lib/server.mjs";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const url = process.argv.includes("--url") ? process.argv[process.argv.indexOf("--url") + 1] : undefined;
const pairs = [];
for (let n = 0; n + 1 < args.length; n += 2) pairs.push([args[n], args[n + 1]]);
const server = await serve({ url });
const browser = await launch({});
try {
	for (const [path, file] of pairs) {
		const page = await browser.newPage();
		await page.goto(`${server.url.replace(/\/$/, "")}/${path.replace(/^\//, "")}`);
		await new Promise((done) => setTimeout(done, 2500));
		await page.screenshot(file);
		console.log(file);
	}
} finally {
	await browser.close();
	await server.stop?.();
}
