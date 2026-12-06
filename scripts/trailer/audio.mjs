// node scripts/trailer/audio.mjs [music] [trailer] [short]     Records the sound as stems, into media/raw/audio/
// (or $TRAILER_RAW): music.wav, and for each cut fx-<cut>.wav and sea-<cut>.wav. With no names, all three.
//
// Nothing here is a sound file. The game's own audio engine (src/game/audio.ts: its tune, its sea, its
// effects, all synthesised with Web Audio) is started in a page and played live. Three performances:
//   music    the engine's tune by itself, from its first downbeat (the tune is seeded: it is the same every time)
//   fx, sea  the tune's scheduler stopped (the engine's own `stop()`), then each cue in edit.mjs calls one of the
//            engine's methods at the second its picture is on screen
// The stems are taken from inside the engine's own graph (the nodes its `taps()` names: music, effects, sea, rain) by an AudioWorklet
// that stamps every block with the context's frame count, so a stem's sample 0 is an exact moment of the
// context's clock and a cue lands within a few milliseconds of where the cut asks for it. cut.mjs mixes them.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { plan, SHORT, TRAILER } from "./edit.mjs";
import { GAME, open, sleep } from "./lib.mjs";

const RAW = resolve(process.env.TRAILER_RAW ?? "media/raw", "audio");
mkdirSync(RAW, { recursive: true });
const RATE = 48000;

/**
 * Before the page's scripts: the engine's `new AudioContext()` is handed a context made here, with the tap's
 * worklet already loaded. What is listened to is what the engine itself names (`taps()` in audio.ts): its music,
 * its effects, its sea and its rain.
 */
const TAP = `(() => {
	const Real = window.AudioContext;
	const ctx = new Real({ sampleRate: ${RATE} });
	ctx.suspend();
	const gain = ctx.createGain.bind(ctx);
	const code = 'class Tap extends AudioWorkletProcessor { process(inputs) { const i = inputs[0]; if (i && i.length) this.port.postMessage({ frame: currentFrame, data: i.map((c) => c.slice()) }); return true; } } registerProcessor("tap", Tap);';
	const ready = ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: "application/javascript" })));
	const tap = (window.__tap = { ctx, ready, built: -1, blocks: [], t0: 0, late: [] });
	window.AudioContext = function () { tap.built = ctx.currentTime; return ctx; };
	/** Listens to these of the engine's stems, one channel each ("seaL" and "seaR" are the two sides of the sea). Says which it could not find. */
	tap.listen = (which) => {
		const taps = window.__audio.taps() ?? {};
		const missing = which.filter((name) => !taps[name.replace(/[LR]$/, "")]?.length);
		if (missing.length) return missing;
		const merger = ctx.createChannelMerger(which.length);
		which.forEach((name, k) => {
			for (const g of taps[name.replace(/[LR]$/, "")]) {
				if (/[LR]$/.test(name)) { const split = ctx.createChannelSplitter(2); g.connect(split); split.connect(merger, name.endsWith("L") ? 0 : 1, k); }
				else g.connect(merger, 0, k);
			}
		});
		const node = new AudioWorkletNode(ctx, "tap", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: which.length, channelCountMode: "explicit", channelInterpretation: "discrete" });
		node.port.onmessage = (e) => tap.blocks.push(e.data);
		const mute = gain();
		mute.gain.value = 0;
		merger.connect(node).connect(mute).connect(ctx.destination);
		tap.channels = which.length;
		return [];
	};
	/** Plays the cues against the context's own clock, from \`lead\` seconds from now. */
	tap.play = (cues, lead) => {
		tap.t0 = ctx.currentTime + lead;
		let i = 0;
		const a = window.__audio;
		const id = setInterval(() => {
			const now = ctx.currentTime - tap.t0;
			// The engine plays 5 ms after it is asked: asked 8 ms early, a cue lands within a few ms either side.
			while (i < cues.length && cues[i].at - 0.008 <= now) {
				tap.late.push(now - cues[i].at);
				try { new Function("a", cues[i].run)(a); } catch (e) { console.warn("cue", cues[i].run, e); }
				i++;
			}
			if (i >= cues.length) clearInterval(id);
		}, 2);
	};
	/** One channel of what was heard, from context time \`from\` for \`seconds\`, as 16-bit samples in base64. */
	tap.take = (channel, from, seconds) => {
		const first = Math.round(from * ${RATE});
		const out = new Int16Array(Math.round(seconds * ${RATE}));
		for (const block of tap.blocks) {
			const data = block.data[channel];
			if (!data) continue;
			for (let n = 0; n < data.length; n++) {
				const at = block.frame + n - first;
				if (at >= 0 && at < out.length) out[at] = Math.max(-32768, Math.min(32767, Math.round(data[n] * 32767)));
			}
		}
		const bytes = new Uint8Array(out.buffer);
		let s = "";
		for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
		return btoa(s);
	};
})();`;

const wav = (file, channels) => {
	const n = channels[0].length / 2;
	const data = Buffer.alloc(n * 2 * channels.length);
	for (let i = 0; i < n; i++) for (let c = 0; c < channels.length; c++) data.writeInt16LE(channels[c].readInt16LE(i * 2), (i * channels.length + c) * 2);
	const head = Buffer.alloc(44);
	head.write("RIFF", 0);
	head.writeUInt32LE(36 + data.length, 4);
	head.write("WAVEfmt ", 8);
	head.writeUInt32LE(16, 16);
	head.writeUInt16LE(1, 20);
	head.writeUInt16LE(channels.length, 22);
	head.writeUInt32LE(RATE, 24);
	head.writeUInt32LE(RATE * 2 * channels.length, 28);
	head.writeUInt16LE(2 * channels.length, 32);
	head.writeUInt16LE(16, 34);
	head.write("data", 36);
	head.writeUInt32LE(data.length, 40);
	writeFileSync(file, Buffer.concat([head, data]));
};

/** A page with the engine started as it is for a player, and the tap listening to `which` of its stems. */
const engine = async (port, which) => {
	const page = await open(`${GAME}/?slot=trailer-audio-${port}`, { port, width: 640, height: 360, scale: 1, mute: true, tap: TAP });
	try {
		await page.eval(`localStorage.clear()`);
		await page.send("Page.reload");
		await sleep(3500);
		await page.eval(`window.__tap.ready`);
		const missing = await page.eval(`(async () => { const a = window.__audio; a.setMuted(false); for (const level of ["music", "effects", "ambience"]) a.setLevel(level, 1); await a.start(); return JSON.stringify(window.__tap.listen(${JSON.stringify(which)})); })()`);
		// The stems are the engine's own to name: if it stops naming one, this says so.
		if (missing !== "[]") throw new Error(`the audio engine has no such stems: ${missing}`);
	} catch (error) {
		await page.close();
		throw error;
	}
	return page;
};
/**
 * Holds the page's own game still (lib.mjs's clock: no more animation frames). Behind the start screen the game is
 * running a sea with whales in it, and when one surfaces the game calls the engine's whale song: unasked for, in the
 * middle of the film. The engine's scheduler and the cue player were started before this, on real timers, and go on.
 */
const still = (page) => page.eval(`window.__vt.start()`);
const take = async (page, channel, from, seconds) => Buffer.from(await page.eval(`window.__tap.take(${channel}, ${from}, ${seconds})`), "base64");

/** The tune from its first downbeat: bar 0 begins at sample 0. */
const music = async (seconds) => {
	const page = await engine(9770, ["music"]);
	try {
		await still(page);
		const first = (await page.eval(`window.__tap.built`)) + 0.3;
		await sleep((seconds + 1.5) * 1000);
		if ((await page.eval(`window.__tap.blocks.length`)) < 100) throw new Error("music: nothing was heard: the audio context's clock did not run");
		wav(join(RAW, "music.wav"), [await take(page, 0, first, seconds)]);
		console.log(`audio: music.wav, ${seconds} s from the first downbeat`);
	} finally {
		await page.close();
	}
};
/** The effects and the sea for one cut, played against its cues. */
const performance = async (name, parts, port) => {
	const { cues, length } = plan(parts);
	// Effects; the music's bus (with the tune stopped, only a flourish for something won goes through it); the sea, left and right; the rain.
	const page = await engine(port, ["effects", "music", "seaL", "seaR", "rain"]);
	try {
		await page.eval(`window.__audio.stop()`);
		// Seven seconds on: what the scheduler had already laid down (a bar of pad and bass) dies away first.
		await page.eval(`window.__tap.play(${JSON.stringify(cues)}, 7)`);
		await still(page);
		const seconds = length + 3;
		await sleep((seconds + 8) * 1000);
		const t0 = await page.eval(`window.__tap.t0`);
		const [fx, song, left, right, rain] = [await take(page, 0, t0, seconds), await take(page, 1, t0, seconds), await take(page, 2, t0, seconds), await take(page, 3, t0, seconds), await take(page, 4, t0, seconds)];
		const sum = (a, b) => {
			const out = Buffer.alloc(a.length);
			for (let i = 0; i < a.length; i += 2) out.writeInt16LE(Math.max(-32768, Math.min(32767, a.readInt16LE(i) + b.readInt16LE(i))), i);
			return out;
		};
		wav(join(RAW, `fx-${name}.wav`), [sum(fx, song)]);
		wav(join(RAW, `sea-${name}.wav`), [sum(left, rain), sum(right, rain)]);
		const late = JSON.parse(await page.eval(`JSON.stringify(window.__tap.late)`));
		// A context whose clock is not running plays nothing and says nothing: this says it.
		if (late.length !== cues.length) throw new Error(`${name}: ${late.length} of ${cues.length} cues were played: the audio context's clock did not run`);
		console.log(`audio: fx-${name}.wav and sea-${name}.wav, ${seconds.toFixed(1)} s, ${cues.length} cues asked for within ${(Math.max(...late.map(Math.abs)) * 1000).toFixed(0)} ms of their times`);
	} finally {
		await page.close();
	}
};

const asked = process.argv.slice(2);
const want = (name) => !asked.length || asked.includes(name);
await Promise.all([want("music") && music(80), want("trailer") && performance("trailer", TRAILER, 9771), want("short") && performance("short", SHORT, 9772)].filter(Boolean));
