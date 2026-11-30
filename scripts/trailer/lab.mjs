// node scripts/trailer/lab.mjs start            A headless Chrome on the game (port 9440) that stays up.
// node scripts/trailer/lab.mjs run file.mjs     Runs `export default async (page, h) => …` against it; h has the shot helpers.
// node scripts/trailer/lab.mjs stop
// For trying a staging by hand before it becomes a shot: look at what `page.shot()` saves.
import { execSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { GAME, open } from "./lib.mjs";
import * as helpers from "./stage.mjs";

const [cmd, file, ...rest] = process.argv.slice(2);
const PORT = 9440;
if (cmd === "start") {
	const page = await open(`${GAME}/?slot=trailer-lab${file ?? ""}`, { port: PORT, keep: true, scale: 0.75 });
	await page.eval(`localStorage.clear()`);
	await page.send("Page.reload");
	console.log("lab up");
	process.exit(0);
} else if (cmd === "stop") {
	try { execSync(`pkill -f "remote-debugging-port=${PORT}"`); } catch {}
} else if (cmd === "run") {
	const page = await open("", { port: PORT, attach: true, scale: 0.75 });
	try {
		const out = await (await import(pathToFileURL(resolve(file)).href)).default(page, helpers, rest);
		if (out !== undefined) console.log(typeof out === "string" ? out : JSON.stringify(out, null, 1));
	} finally {
		const bad = page.logs.filter((l) => /EXCEPTION/.test(l));
		if (bad.length) console.log(bad.slice(0, 3).join("\n"));
	}
	process.exit(0);
}
