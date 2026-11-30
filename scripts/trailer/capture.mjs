// node scripts/trailer/capture.mjs [shot ...]     Records the named shots (all of them if none is named)
// as numbered JPEGs under media/raw/<shot>/ (or $TRAILER_RAW). The game must be serving at $GAME_URL
// (http://localhost:5195 by default): see README.md. SMALL=1 records at 960x540, for a quick look.
// Sittings are taken three at a time (POOL=n), each in its own Chrome.
import { join, resolve } from "node:path";
import { running } from "./lib.mjs";
import { SHOTS, SITTINGS, SPARE } from "./shots.mjs";

const RAW = resolve(process.env.TRAILER_RAW ?? "media/raw");
const small = !!process.env.SMALL;
const opts = { width: 1280, height: 720, scale: small ? 0.75 : 1.5 };
const asked = process.argv.slice(2);
const unknown = asked.filter((name) => !SHOTS[name]);
if (unknown.length) {
	console.log(`no such shot: ${unknown.join(", ")} (there are ${Object.keys(SHOTS).join(", ")})`);
	process.exit(1);
}
let port = 9700;
let failed = 0;
const sit = async (sitting) => {
	// A shot that needs the one before it brings that one along.
	const upTo = asked.length ? Math.max(...sitting.map((name, n) => (asked.includes(name) ? n : -1))) : sitting.length - 1;
	let page = null;
	// What one shot leaves for the next in its sitting (`this.town`, `this.shore`) is the sitting's own.
	const shared = Object.create(SHOTS);
	try {
		for (const name of sitting.slice(0, upTo + 1)) {
			const t0 = Date.now();
			page = await SHOTS[name].call(shared, { ...opts, port: port++ }, join(RAW, name), page);
			const bad = page.logs.filter((l) => /EXCEPTION/.test(l));
			console.log(`${name}: ${((Date.now() - t0) / 1000).toFixed(0)} s${bad.length ? "  " + bad[0].slice(0, 200) : ""}`);
		}
	} catch (error) {
		failed++;
		console.log(`${sitting.join("+")}: FAILED ${String(error.message).slice(0, 300)}`);
	}
	await page?.close();
};
// Everything the cut uses; or what was named, the spare takes among it.
const used = new Set(SITTINGS.flat());
const queue = asked.length ? [...SITTINGS.filter((sitting) => sitting.some((name) => asked.includes(name))), ...SPARE.filter((sitting) => sitting.some((name) => asked.includes(name) && !used.has(name)))] : [...SITTINGS];
await Promise.all(Array.from({ length: Math.max(1, Number(process.env.POOL ?? 3)) }, async () => {
	while (queue.length) await sit(queue.shift());
}));
// A shot that failed while staging never handed its page back: its Chrome is closed here.
for (const page of [...running]) await page.close();
process.exit(failed ? 1 : 0);
