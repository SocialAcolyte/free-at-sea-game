// node scripts/trailer/capture.mjs [shot ...]     Records the named shots (all of them if none is named)
// as numbered JPEGs under media/raw/<shot>/ (or $TRAILER_RAW). The game must be serving at $GAME_URL
// (http://localhost:5195 by default): see README.md. SMALL=1 records at 960x540, for a quick look.
import { join, resolve } from "node:path";
import { SHOTS, SITTINGS } from "./shots.mjs";

const RAW = resolve(process.env.TRAILER_RAW ?? "media/raw");
const small = !!process.env.SMALL;
const opts = { width: 1280, height: 720, scale: small ? 0.75 : 1.5 };
const asked = process.argv.slice(2);
let port = 9470;
let failed = 0;
for (const sitting of SITTINGS) {
	// A shot that needs the one before it brings that one along.
	if (asked.length && !sitting.some((name) => asked.includes(name))) continue;
	const upTo = asked.length ? Math.max(...sitting.map((name, n) => (asked.includes(name) ? n : -1))) : sitting.length - 1;
	let page = null;
	try {
		for (const name of sitting.slice(0, upTo + 1)) {
			const t0 = Date.now();
			page = await SHOTS[name]({ ...opts, port: port++ }, join(RAW, name), page);
			const bad = page.logs.filter((l) => /EXCEPTION/.test(l));
			console.log(`${name}: ${((Date.now() - t0) / 1000).toFixed(0)} s${bad.length ? "  " + bad[0].slice(0, 200) : ""}`);
		}
	} catch (error) {
		failed++;
		console.log(`${sitting.join("+")}: FAILED ${String(error.message).slice(0, 300)}`);
	}
	await page?.close();
}
process.exit(failed ? 1 : 0);
