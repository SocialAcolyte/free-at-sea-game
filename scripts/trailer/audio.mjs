// node scripts/trailer/audio.mjs     Records the trailer's sound: media/raw/audio.webm (or $TRAILER_RAW).
//
// Nothing here is a sound file. The game's own audio engine (src/game/audio.ts: its tune, its sea, its
// effects, all synthesised with Web Audio) is started in the page and played live against the cut: each
// cue in edit.mjs calls one of the engine's own methods at the second its picture is on screen. What the
// engine sends to the speakers is also sent to a recorder inside the page.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { cues, LENGTH } from "./edit.mjs";
import { GAME, open, sleep } from "./lib.mjs";

const RAW = resolve(process.env.TRAILER_RAW ?? "media/raw");
mkdirSync(RAW, { recursive: true });

/** Every AudioContext the page makes also feeds a MediaRecorder. */
const TAP = `(() => {
	const Real = window.AudioContext;
	const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, "destination").get;
	window.AudioContext = class extends Real {
		constructor(...args) {
			super(...args);
			const out = this.createGain();
			const stream = this.createMediaStreamDestination();
			out.connect(real.call(this));
			out.connect(stream);
			Object.defineProperty(this, "destination", { get: () => out });
			const rec = new MediaRecorder(stream.stream, { mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 256000 });
			const parts = [];
			rec.ondataavailable = (e) => parts.push(e.data);
			window.__rec = {
				start: () => rec.start(),
				stop: () => new Promise((done) => {
					rec.onstop = async () => {
						const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
						let s = "";
						for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
						done(btoa(s));
					};
					rec.stop();
				}),
			};
		}
	};
})();`;

const page = await open(`${GAME}/?slot=trailer-audio`, { port: 9499, width: 640, height: 360, scale: 1, mute: false, tap: TAP });
try {
	await page.eval(`localStorage.clear()`);
	await page.send("Page.reload");
	await sleep(3500);
	// The engine starts as it does for a player: on the first press of a button.
	await page.eval(`window.__audio.setMuted(false), window.__audio.start()`);
	await sleep(600);
	if (!(await page.eval(`!!window.__rec`))) throw new Error("the game made no AudioContext");
	// The tune is already going when the picture starts.
	await sleep(2500);
	await page.eval(`window.__rec.start()`);
	const t0 = Date.now();
	for (const cue of cues()) {
		const wait = cue.at * 1000 - (Date.now() - t0);
		if (wait > 0) await sleep(wait);
		await page.eval(`(() => { const a = window.__audio; ${cue.run}; })()`);
	}
	await sleep(Math.max(0, (LENGTH + 2.5) * 1000 - (Date.now() - t0)));
	const data = await page.eval(`window.__rec.stop()`);
	const file = join(RAW, "audio.webm");
	writeFileSync(file, Buffer.from(data, "base64"));
	console.log(`audio: ${file}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
} finally {
	await page.close();
}
