// node scripts/trailer/cut.mjs     Cuts the recorded shots (media/raw, or $TRAILER_RAW) into media/ (or $TRAILER_OUT):
//   trailer.mp4 / .webm       the trailer (H.264 + AAC, VP9 + Opus)
//   trailer-15.mp4 / .webm    the fifteen-second cut
//   loop.mp4 / .webm          the silent header loop, and poster.jpg, its first frame
//   stills/                   the pictures the site uses
// and into media/raw/check/ what the sound was checked by: a waveform and a spectrogram of each mix with the cuts
// and the cues ruled on them, and a table of loudness and of how far each cue landed from its frame (check.txt).
// PREVIEW=1 makes only small, quick trailers, for looking at a cut.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { FPS, LOOP, plan, SHORT, STILLS, TRAILER } from "./edit.mjs";

const FFMPEG = process.env.FFMPEG ?? "/opt/homebrew/bin/ffmpeg";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RAW = resolve(process.env.TRAILER_RAW ?? "media/raw");
const OUT = resolve(process.env.TRAILER_OUT ?? "media");
const WORK = join(RAW, "cut");
const CHECK = join(RAW, "check");
const preview = !!process.env.PREVIEW;
const [W, H] = preview ? [960, 540] : [1920, 1080];
for (const dir of [OUT, join(OUT, "stills"), WORK, CHECK]) mkdirSync(dir, { recursive: true });
const ffmpeg = (...args) => execFileSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "inherit", "inherit"] });
/** What ffmpeg says on its error stream: where its measurements come out. */
const measure = (...args) => spawnSync(FFMPEG, ["-hide_banner", "-nostats", ...args, "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 28 }).stderr;
/** Written under another name and moved into place, so a half-written file is never there to be served. */
const place = (file, make) => {
	const tmp = join(OUT, `.tmp-${process.pid}-${file.replace(/\//g, "-")}`);
	make(tmp);
	renameSync(tmp, join(OUT, file));
};
const link = (from, to) => {
	try {
		linkSync(from, to);
	} catch {
		copyFileSync(from, to);
	}
};
const count = new Map();
const frames = (shot) => {
	if (!count.has(shot)) count.set(shot, existsSync(join(RAW, shot)) ? readdirSync(join(RAW, shot)).filter((f) => f.endsWith(".jpg")).length : 0);
	return count.get(shot);
};
const frame = (shot, n) => join(RAW, shot, String(n).padStart(5, "0") + ".jpg");

// ---------------------------------------------------------------------------------------------- words
/** A line of the game's own words in its display face, white, as a picture with nothing behind it. */
const words = (text, low) => {
	const file = join(WORK, `text-${createHash("sha1").update(`${text}|${low}|${W}`).digest("hex").slice(0, 10)}.png`);
	if (existsSync(file)) return file;
	const font = pathToFileURL(resolve("node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2")).href;
	const dir = mkdtempSync(join(tmpdir(), "fas-words-"));
	const page = join(dir, "page.html");
	writeFileSync(
		page,
		`<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Anton;src:url("${font}")}html,body{margin:0;background:transparent}body{width:${W}px;height:${H}px;display:grid;place-items:${low ? "end" : "center"} center}p{margin:0 0 ${low ? H * 0.12 : 0}px;max-width:${W * 0.9}px;text-wrap:balance;font:400 ${H * (low ? 0.088 : 0.094)}px/1.12 Anton,sans-serif;letter-spacing:.025em;text-transform:uppercase;text-align:center;color:#fff;text-shadow:0 ${H * 0.003}px ${H * 0.03}px rgba(6,14,24,.6)}</style><p>${text}</p>`,
	);
	execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${join(dir, "profile")}`, `--window-size=${W},${H}`, "--force-device-scale-factor=1", "--default-background-color=00000000", "--virtual-time-budget=4000", `--screenshot=${file}`, pathToFileURL(page).href], { stdio: "ignore" });
	rmSync(dir, { recursive: true, force: true });
	return file;
};

// ---------------------------------------------------------------------------------------------- picture
const BLACK = join(WORK, "black.jpg");
if (!existsSync(BLACK)) ffmpeg("-f", "lavfi", "-i", "color=black:s=1920x1080", "-frames:v", "1", "-q:v", "2", BLACK);

/** One part of a cut as a clip of its own: its frames at its speed, cropped, faded, with its words over it. */
const part = (name, p, n) => {
	const dir = join(WORK, name, `part-${String(n).padStart(2, "0")}`);
	rmSync(dir, { recursive: true, force: true });
	mkdirSync(dir, { recursive: true });
	for (let k = 0; k < p.frames; k++) {
		let from = BLACK;
		if (!p.black) {
			const at = Math.round(p.from * FPS + k * p.speed);
			if (at >= frames(p.shot)) throw new Error(`${name}: part ${n} wants frame ${at} of "${p.shot}", and ${frames(p.shot)} were recorded`);
			from = frame(p.shot, at);
		}
		link(from, join(dir, String(k).padStart(5, "0") + ".jpg"));
	}
	const length = p.frames / FPS;
	const look = [];
	if (p.crop) look.push(`crop=iw*${p.crop[2]}:ih*${p.crop[3]}:iw*${p.crop[0]}:ih*${p.crop[1]}`);
	look.push(`scale=${W}:${H}:flags=lanczos`, "setsar=1");
	if (p.fadeIn) look.push(`fade=t=in:st=0:d=${p.fadeIn}`);
	if (p.fadeOut) look.push(`fade=t=out:st=${(length - p.fadeOut).toFixed(3)}:d=${p.fadeOut}`);
	const inputs = ["-framerate", String(FPS), "-i", join(dir, "%05d.jpg")];
	let graph = `[0:v]${look.join(",")}[base]`;
	if (p.text) {
		// Up over a third of a second, held, and down again before the cut.
		const [on, off] = [p.textAt ?? 0.12, length - 0.3];
		inputs.push("-loop", "1", "-framerate", String(FPS), "-t", String(length), "-i", words(p.text, !p.black));
		graph += `;[1:v]format=rgba,fade=t=in:st=${on}:d=0.3:alpha=1,fade=t=out:st=${off.toFixed(3)}:d=0.22:alpha=1[words];[base][words]overlay=0:0:format=auto,format=yuv420p[v]`;
	} else graph += ";[base]format=yuv420p[v]";
	const file = join(WORK, name, `part-${String(n).padStart(2, "0")}.mp4`);
	ffmpeg(...inputs, "-filter_complex", graph, "-map", "[v]", "-frames:v", String(p.frames), "-r", String(FPS), "-c:v", "libx264", "-preset", "veryfast", "-crf", preview ? "20" : "12", "-pix_fmt", "yuv420p", file);
	rmSync(dir, { recursive: true, force: true });
	return file;
};

// ---------------------------------------------------------------------------------------------- sound
/** How loud each stem sits in the mix. The engine's own balance, with its sea brought up: alone, the sea is the film's opening. */
const LEVEL = { music: 1.7, fx: 1.3, sea: 2.0 };
const loudness = (file) => {
	const said = measure("-i", file, "-af", "ebur128=peak=true");
	const tail = said.slice(said.lastIndexOf("Summary:"));
	const num = (re) => Number(tail.match(re)?.[1] ?? NaN);
	const series = [...said.matchAll(/t:\s*([\d.]+)\s+TARGET:.*?M:\s*(-?[\d.]+|-inf)\s+S:/g)].map((hit) => [Number(hit[1]), hit[2] === "-inf" ? -120 : Number(hit[2])]);
	return { I: num(/I:\s+(-?[\d.]+) LUFS/), LRA: num(/LRA:\s+(-?[\d.]+) LU/), peak: num(/Peak:\s+(-?[\d.]+) dBFS/), series };
};
/** The three stems mixed for a cut: the tune brought in on its mark and taken out on the other, the whole levelled to -16 LUFS without touching its dynamics. */
const mix = (name, laid) => {
	const stems = join(RAW, "audio");
	const [music, fx, sea] = [join(stems, "music.wav"), join(stems, `fx-${name}.wav`), join(stems, `sea-${name}.wav`)];
	if (![fx, sea, music].every(existsSync)) return null;
	const length = laid.length;
	const inputs = ["-i", fx, "-i", sea];
	// A part may also ask for the sea alone (and the rain, which is in its stem) to sit lower (`sea`, in dB): under the torch's sputter.
	const tides = laid.parts.filter((p) => p.sea).map((p) => `volume=enable='between(t,${(p.start / FPS).toFixed(4)},${((p.start + p.frames) / FPS - 0.0001).toFixed(4)})':volume=${p.sea}dB`);
	const graph = [`[0:a]volume=${LEVEL.fx},pan=stereo|c0=c0|c1=c0[fx]`, `[1:a]volume=${LEVEL.sea}${tides.length ? "," + tides.join(",") : ""}[sea]`];
	// A part may ask for its effects and sea to sit lower or higher (`gain`, in dB): the change falls on its cuts.
	const rides = laid.parts.filter((p) => p.gain).map((p) => `volume=enable='between(t,${(p.start / FPS).toFixed(4)},${((p.start + p.frames) / FPS - 0.0001).toFixed(4)})':volume=${p.gain}dB`);
	graph.push(`[fx][sea]amix=inputs=2:normalize=0${rides.length ? "," + rides.join(",") : ""}[world]`);
	let sum = "[world]anull";
	if (laid.music) {
		const { in: on, out: off } = laid.music;
		inputs.push("-i", music);
		// It stops on the cut: a tenth of a second down, no more, so the cut after it is into quiet.
		graph.push(`[2:a]atrim=0:${(off - on).toFixed(4)},afade=t=out:st=${(off - on - 0.12).toFixed(4)}:d=0.12,volume=${LEVEL.music},adelay=${Math.round(on * 1000)}:all=1,pan=stereo|c0=c0|c1=c0[music]`);
		sum = "[world][music]amix=inputs=2:normalize=0";
	}
	graph.push(`${sum},highpass=f=28,atrim=0:${length.toFixed(4)},afade=t=in:st=0:d=0.5,afade=t=out:st=${(length - 1.3).toFixed(3)}:d=1.3[a]`);
	const rough = join(WORK, `mix-${name}-rough.wav`);
	ffmpeg(...inputs, "-filter_complex", graph.join(";"), "-map", "[a]", "-ar", "48000", "-c:a", "pcm_f32le", rough);
	// One gain for the whole film, so the quiet opening stays quiet and the middle loud; a limiter only catches a peak that the gain would put over -2.8 dB (the thunder's crack: coded as AAC it comes back a decibel higher).
	const before = loudness(rough);
	const gain = -16 - before.I;
	const file = join(WORK, `mix-${name}.wav`);
	ffmpeg("-i", rough, "-af", `volume=${gain.toFixed(2)}dB,alimiter=limit=${10 ** (-2.8 / 20)}:level=false:attack=2:release=60`, "-ar", "48000", "-c:a", "pcm_s24le", file);
	return { file, gain };
};

// ---------------------------------------------------------------------------------------------- the check
const wavOf = (file) => {
	const b = readFileSync(file);
	const at = b.indexOf("data") + 8;
	const [channels, rate, bits] = [b.readUInt16LE(22), b.readUInt32LE(24), b.readUInt16LE(34)];
	const n = Math.floor((b.length - at) / (channels * (bits / 8)));
	const mono = new Float32Array(n);
	for (let i = 0; i < n; i++) mono[i] = b.readInt16LE(at + i * channels * 2) / 32768;
	return { rate, mono };
};
/** The effects that begin with a knock: where one starts in the stem can be found to the millisecond. */
const SHARP = /a\.(plunge|strike|cue|seat|dock|plant|work|tow|splash|gasp|deny|fin|rise|choose|dawn|win|horn|dusk|flare|snuff|thunder)\(/;
/** Thunder is heard a while after it is asked for, by how far off it is (`thunder(near)` in audio.ts): the crack is looked for there. */
const lagOf = (run) => {
	const hit = run.match(/a\.thunder\(([\d.]*)\)/);
	return hit ? 0.15 + (1 - Number(hit[1] || 0.6)) * 1.2 : 0;
};
/** How far from its cue each sharp effect begins, in milliseconds, read from the effects stem itself. */
const onsets = (name, laid) => {
	const { rate, mono } = wavOf(join(RAW, "audio", `fx-${name}.wav`));
	const rms = (from, to) => {
		let sum = 0;
		for (let i = Math.max(0, Math.round(from * rate)); i < Math.min(mono.length, Math.round(to * rate)); i++) sum += mono[i] * mono[i];
		return Math.sqrt(sum / Math.max(1, Math.round((to - from) * rate)));
	};
	return laid.cues
		.filter((c) => SHARP.test(c.run))
		.map((c) => {
			// What was already sounding just before, and the first millisecond that stands clear of it.
			const due = c.at + lagOf(c.run);
			const floor = rms(due - 0.05, due - 0.012);
			let found = null;
			for (let t = due - 0.012; t < due + 0.12 && found === null; t += 0.0005) if (rms(t, t + 0.002) > floor * 2.5 + 0.0015) found = t;
			return { ...c, due, off: found === null ? null : (found - due) * 1000, masked: floor > 0.02 };
		});
};
const check = (name, laid, sound, final) => {
	const { length } = laid;
	const x = (t) => Math.round((t / length) * 1919);
	// Red: every cut. Yellow: where the tune comes in and goes out. Green ticks along the foot: every cue. White ticks along the head: every second, long ones every five.
	const rules = [
		...laid.parts.slice(1).map((p) => `drawbox=x=${x(p.start / FPS)}:y=0:w=1:h=ih:color=red@0.75:t=fill`),
		...(laid.music ? [laid.music.in, laid.music.out].map((t) => `drawbox=x=${x(t)}:y=0:w=3:h=ih:color=yellow@0.9:t=fill`) : []),
		...laid.cues.map((c) => `drawbox=x=${x(c.at)}:y=ih-26:w=2:h=26:color=lime@0.95:t=fill`),
		...Array.from({ length: Math.floor(length) + 1 }, (_, s) => `drawbox=x=${x(s)}:y=0:w=1:h=${s % 5 ? 8 : 20}:color=white@0.9:t=fill`),
	].join(",");
	ffmpeg("-i", sound, "-filter_complex", `[0:a]aformat=channel_layouts=mono,showwavespic=s=1920x420:colors=0x9fd3e6:scale=sqrt,format=rgb24,${rules}[v]`, "-map", "[v]", "-frames:v", "1", "-update", "1", join(CHECK, `${name}-waveform.png`));
	ffmpeg("-i", sound, "-filter_complex", `[0:a]aformat=channel_layouts=mono,showspectrumpic=s=1920x540:legend=0:scale=log:fscale=log:color=magma,format=rgb24,${rules}[v]`, "-map", "[v]", "-frames:v", "1", "-update", "1", join(CHECK, `${name}-spectrogram.png`));
	const loud = loudness(final);
	const at = (from, to) => {
		const some = loud.series.filter(([t, m]) => t > from + 0.2 && t <= to && m > -100).map(([, m]) => m);
		return some.length ? some.reduce((s, v) => s + v, 0) / some.length : NaN;
	};
	const lines = [`${name}: ${length.toFixed(2)} s, ${laid.parts.length} parts`, `integrated ${loud.I} LUFS, loudness range ${loud.LRA} LU, true peak ${loud.peak} dBFS${loud.peak > -1 ? "  OVER" : ""}`, ""];
	lines.push("part  start   len  shot       mean momentary loudness (LUFS)");
	laid.parts.forEach((p, n) => {
		const [from, to] = [p.start / FPS, (p.start + p.frames) / FPS];
		lines.push(`${String(n).padStart(4)} ${from.toFixed(2).padStart(6)} ${(to - from).toFixed(2).padStart(5)}  ${(p.shot ?? "black").padEnd(10)} ${at(from, to).toFixed(1).padStart(6)}  ${"#".repeat(Math.max(0, Math.round((at(from, to) + 60) / 2)))}${p.music ? `   tune ${p.music}` : ""}${p.text ? `   "${p.text}"` : ""}`);
	});
	const marks = onsets(name, laid);
	const clear = marks.filter((c) => c.off !== null && !c.masked);
	lines.push("", "cue    at (s)  frame  begins (ms from its cue; thunder, from when its crack is due)");
	for (const c of marks) lines.push(`${c.at.toFixed(3).padStart(8)}  ${String(Math.round(c.at * FPS)).padStart(5)}  ${c.off === null ? "  not found" : c.off.toFixed(1).padStart(7)}${c.masked ? " (under another sound)" : ""}   ${c.run}`);
	const worst = Math.max(0, ...clear.map((c) => Math.abs(c.off)));
	lines.push("", `${clear.length} of ${marks.length} sharp cues found clear of other sound; the furthest from its cue is ${worst.toFixed(1)} ms (a frame is ${(1000 / FPS).toFixed(1)} ms)`);
	// Nothing should sound that was not asked for: the page behind the engine is a running game, with whales in it.
	{
		const { rate, mono } = wavOf(join(RAW, "audio", `fx-${name}.wav`));
		const stray = [];
		for (let t = 0; t + 0.25 <= length; t += 0.25) {
			const last = Math.max(-100, ...laid.cues.filter((c) => c.at <= t + 0.25 && !/^a\.set[A-Z]\w+\([^)]*\)$/.test(c.run.trim())).map((c) => c.at));
			let sum = 0;
			for (let i = Math.round(t * rate); i < Math.round((t + 0.25) * rate); i++) sum += mono[i] * mono[i];
			const level = 10 * Math.log10(sum / (0.25 * rate) + 1e-12);
			// The longest effect (the whale) is over within six seconds of its cue.
			if (level > -55 && t - last > 6) stray.push(`${t.toFixed(2)} s (${level.toFixed(0)} dBFS)`);
		}
		lines.push(stray.length ? `SOUND NOBODY ASKED FOR in the effects stem at ${stray.slice(0, 8).join(", ")}` : "no sound in the effects stem that a cue did not ask for");
	}
	if (laid.music) lines.push(`the tune's first downbeat is laid at ${laid.music.in.toFixed(4)} s: frame ${(laid.music.in * FPS).toFixed(2)}; it stops at ${laid.music.out.toFixed(4)} s`);
	const quiet = Math.min(...loud.series.filter(([t]) => t > 0.5 && t < length - 1.5).map(([, m]) => m));
	const peakM = Math.max(...loud.series.map(([, m]) => m));
	lines.push(`quietest moment ${quiet.toFixed(1)} LUFS, loudest ${peakM.toFixed(1)} LUFS (momentary)`);
	writeFileSync(join(CHECK, `${name}-check.txt`), lines.join("\n") + "\n");
	console.log(lines.slice(0, 2).join("\n  ") + `\n  cues: furthest ${worst.toFixed(1)} ms; quietest ${quiet.toFixed(1)}, loudest ${peakM.toFixed(1)} LUFS momentary  (media/raw/check/${name}-check.txt)`);
};

// ---------------------------------------------------------------------------------------------- the contact sheet
/**
 * The film at two frames a second, every frame under its part's number, shot and length: what a cut is judged by.
 * A red rule down the left of a frame is a cut that fell since the frame before.
 */
const sheet = (name, laid, film) => {
	const dir = join(WORK, `sheet-${name}`);
	rmSync(dir, { recursive: true, force: true });
	mkdirSync(dir, { recursive: true });
	ffmpeg("-i", film, "-vf", `select='not(mod(n\\,${FPS / 2}))',scale=384:216`, "-fps_mode", "passthrough", "-q:v", "4", join(dir, "%04d.jpg"));
	const shots = readdirSync(dir).filter((f) => f.endsWith(".jpg")).sort();
	const cols = 8;
	let last = -1;
	const cells = shots.map((f, k) => {
		const t = k / 2;
		const n = laid.parts.findIndex((p) => t * FPS >= p.start && t * FPS < p.start + p.frames);
		const p = laid.parts[Math.max(0, n)];
		const fresh = n !== last;
		last = n;
		return `<figure class="${fresh ? "cut" : ""}"><img src="${pathToFileURL(join(dir, f)).href}"><figcaption>${t.toFixed(1)} s${fresh ? ` · <b>${n} ${p.shot ?? "black"}</b> ${(p.frames / FPS).toFixed(2)} s${p.speed && p.speed !== 1 ? ` ×${p.speed}` : ""}` : ""}</figcaption></figure>`;
	});
	const rows = Math.ceil(shots.length / cols);
	const [w, h] = [cols * 388 + 4, rows * 244 + 4];
	const page = join(dir, "sheet.html");
	writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#111}body{width:${w}px;display:grid;grid-template-columns:repeat(${cols},384px);gap:4px;padding:2px;font:12px/1.2 Helvetica,Arial,sans-serif;color:#ddd}figure{margin:0;height:240px;border-left:0 solid #e33;box-sizing:border-box}figure.cut{box-shadow:-3px 0 0 #e33}img{display:block;width:384px;height:216px}figcaption{padding:3px 4px;white-space:nowrap;overflow:hidden}b{color:#fff}</style>${cells.join("")}`);
	const out = join(CHECK, `${name}-sheet.png`);
	execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${join(dir, "profile")}`, `--window-size=${w},${h}`, "--force-device-scale-factor=1", "--allow-file-access-from-files", "--virtual-time-budget=6000", `--screenshot=${out}`, pathToFileURL(page).href], { stdio: "ignore" });
	rmSync(dir, { recursive: true, force: true });
	return out;
};

// ---------------------------------------------------------------------------------------------- the films
const film = (name, parts, file) => {
	const laid = plan(parts);
	mkdirSync(join(WORK, name), { recursive: true });
	const list = join(WORK, name, "parts.txt");
	writeFileSync(list, laid.parts.map((p, n) => `file '${part(name, p, n)}'`).join("\n") + "\n");
	const sound = mix(name, laid);
	if (!sound) console.log(`no stems for "${name}" in ${join(RAW, "audio")}: it will be silent (run audio.mjs first)`);
	const from = ["-f", "concat", "-safe", "0", "-i", list, ...(sound ? ["-i", sound.file] : [])];
	const maps = ["-map", "0:v", ...(sound ? ["-map", "1:a"] : [])];
	const t = ["-t", laid.length.toFixed(4)];
	if (preview) place(`${file}.mp4`, (to) => ffmpeg(...from, ...maps, "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p", ...(sound ? ["-c:a", "aac", "-b:a", "160k"] : []), ...t, "-f", "mp4", to));
	else {
		place(`${file}.mp4`, (to) => ffmpeg(...from, ...maps, "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-maxrate", "7M", "-bufsize", "14M", "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart", ...(sound ? ["-c:a", "aac", "-b:a", "192k"] : []), ...t, "-f", "mp4", to));
		place(`${file}.webm`, (to) => ffmpeg(...from, ...maps, "-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-row-mt", "1", "-cpu-used", "2", "-pix_fmt", "yuv420p", ...(sound ? ["-c:a", "libopus", "-b:a", "160k"] : []), ...t, "-f", "webm", to));
	}
	console.log(`cut: ${file}, ${laid.length.toFixed(2)} s${sound ? `, levelled by ${sound.gain.toFixed(1)} dB` : ", silent"}`);
	if (sound) check(name, laid, sound.file, join(OUT, `${file}.mp4`));
	sheet(name, laid, join(OUT, `${file}.mp4`));
	return laid;
};

film("trailer", TRAILER, "trailer");
film("short", SHORT, "trailer-15");

if (!preview) {
	// The header loop: the take forward, then backward. The move starts and ends at rest, so there is no join to see.
	{
		const dir = join(WORK, "loop");
		rmSync(dir, { recursive: true, force: true });
		mkdirSync(dir, { recursive: true });
		const [first, n] = [Math.round(LOOP.from * FPS), Math.round(LOOP.for * FPS)];
		if (first + n > frames(LOOP.shot)) throw new Error(`the loop wants ${first + n} frames of "${LOOP.shot}", and ${frames(LOOP.shot)} were recorded`);
		const order = [...Array.from({ length: n }, (_, k) => k), ...Array.from({ length: n - 2 }, (_, k) => n - 2 - k)];
		order.forEach((k, at) => link(frame(LOOP.shot, first + k), join(dir, String(at).padStart(5, "0") + ".jpg")));
		const from = ["-framerate", String(FPS), "-i", join(dir, "%05d.jpg"), "-vf", "scale=1600:900:flags=lanczos,format=yuv420p", "-an"];
		place("loop.mp4", (to) => ffmpeg(...from, "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-profile:v", "high", "-movflags", "+faststart", "-f", "mp4", to));
		place("loop.webm", (to) => ffmpeg(...from, "-c:v", "libvpx-vp9", "-crf", "35", "-b:v", "0", "-row-mt", "1", "-cpu-used", "2", "-f", "webm", to));
		// The poster is the loop's own first frame: a visitor who asked for less motion sees the same picture, still.
		place("poster.jpg", (to) => ffmpeg("-i", frame(LOOP.shot, first), "-vf", "scale=1920:1080:flags=lanczos", "-q:v", "2", "-update", "1", "-f", "image2", to));
		rmSync(dir, { recursive: true, force: true });
		console.log(`cut: loop, ${(order.length / FPS).toFixed(2)} s`);
	}
	// The stills: the old set goes, so a picture that is no longer made is not left behind for the site to pick up.
	for (const f of readdirSync(join(OUT, "stills"))) if (f.endsWith(".jpg") && !f.startsWith(".tmp")) rmSync(join(OUT, "stills", f));
	STILLS.forEach(([name, shot, at], n) => {
		const from = frame(shot, Math.max(0, Math.min(frames(shot) - 1, Math.round(at * FPS))));
		place(`stills/${String(n + 1).padStart(2, "0")}-${name}.jpg`, (to) => ffmpeg("-i", from, "-vf", "scale=1920:1080:flags=lanczos", "-q:v", "2", "-update", "1", "-f", "image2", to));
	});
	console.log(`cut: ${STILLS.length} stills`);
}
