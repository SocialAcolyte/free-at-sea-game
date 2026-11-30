// node scripts/trailer/cut.mjs     Cuts the recorded shots (media/raw, or $TRAILER_RAW) into media/:
// trailer.mp4 (H.264 + AAC), trailer.webm (VP9 + Opus), loop.mp4 / loop.webm (silent), poster.jpg, stills/.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { CUT, LENGTH, LOOP, STILLS } from "./edit.mjs";

const FFMPEG = process.env.FFMPEG ?? "/opt/homebrew/bin/ffmpeg";
const RAW = resolve(process.env.TRAILER_RAW ?? "media/raw");
const OUT = resolve("media");
const FPS = 30;
mkdirSync(join(OUT, "stills"), { recursive: true });
const ffmpeg = (...args) => execFileSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
const frames = (shot) => readdirSync(join(RAW, shot)).filter((f) => f.endsWith(".jpg")).length;
const part = (shot, from, length) => {
	const have = frames(shot);
	const [start, count] = [Math.round(from * FPS), Math.round(length * FPS)];
	if (start + count > have) throw new Error(`${shot}: the cut wants frames ${start}-${start + count}, ${have} were recorded`);
	return ["-framerate", String(FPS), "-start_number", String(start), "-t", String(count / FPS), "-i", join(RAW, shot, "%05d.jpg")];
};

// The trailer: straight cuts, up from black at the head and down to it at the tail.
const inputs = CUT.flatMap((p) => part(p.shot, p.from, p.for));
const sound = join(RAW, "audio.webm");
const silent = !existsSync(sound);
if (silent) console.log("no media/raw/audio.webm: the trailer will be silent (run audio.mjs first)");
const video = `${CUT.map((_, n) => `[${n}:v]`).join("")}concat=n=${CUT.length}:v=1:a=0,scale=1920:1080:flags=lanczos,fade=t=in:st=0:d=0.7,fade=t=out:st=${(LENGTH - 0.9).toFixed(3)}:d=0.9,format=yuv420p[v]`;
// The engine's own output, levelled, eased in and out with the picture.
const audio = `[${CUT.length}:a]atrim=0:${LENGTH},asetpts=PTS-STARTPTS,highpass=f=30,loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:st=0:d=0.4,afade=t=out:st=${(LENGTH - 1.6).toFixed(3)}:d=1.6,aresample=48000[a]`;
const graph = silent ? video : `${video};${audio}`;
const maps = silent ? ["-map", "[v]"] : ["-map", "[v]", "-map", "[a]"];
const from = silent ? inputs : [...inputs, "-i", sound];
ffmpeg(...from, "-filter_complex", graph, ...maps, "-r", String(FPS), "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-maxrate", "4M", "-bufsize", "8M", "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart", ...(silent ? [] : ["-c:a", "aac", "-b:a", "160k"]), "-t", String(LENGTH), join(OUT, "trailer.mp4"));
ffmpeg(...from, "-filter_complex", graph, ...maps, "-r", String(FPS), "-c:v", "libvpx-vp9", "-crf", "38", "-b:v", "0", "-row-mt", "1", "-cpu-used", "2", "-pix_fmt", "yuv420p", ...(silent ? [] : ["-c:a", "libopus", "-b:a", "128k"]), "-t", String(LENGTH), join(OUT, "trailer.webm"));

// The header loop: the last second of the take dissolves into the first, so the end meets the start.
{
	const { shot, from: at, for: length, blend } = LOOP;
	const body = part(shot, at, length);
	const tail = part(shot, at + length, blend);
	const loop = `[1:v][0:v]xfade=transition=fade:duration=${blend}:offset=0,scale=1600:900:flags=lanczos,format=yuv420p[v]`;
	ffmpeg(...body, ...tail, "-filter_complex", loop, "-map", "[v]", "-r", String(FPS), "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-t", String(length), join(OUT, "loop.mp4"));
	ffmpeg(...body, ...tail, "-filter_complex", loop, "-map", "[v]", "-r", String(FPS), "-an", "-c:v", "libvpx-vp9", "-crf", "36", "-b:v", "0", "-row-mt", "1", "-cpu-used", "2", "-pix_fmt", "yuv420p", "-t", String(length), join(OUT, "loop.webm"));
	// The poster is the loop's own first frame: a visitor who asked for less motion sees the same picture, still.
	ffmpeg("-i", join(OUT, "loop.mp4"), "-frames:v", "1", "-vf", "scale=1920:1080:flags=lanczos", "-q:v", "3", "-update", "1", join(OUT, "poster.jpg"));
}

STILLS.forEach(([name, shot, at], n) => {
	const frame = join(RAW, shot, String(Math.min(frames(shot) - 1, Math.round(at * FPS))).padStart(5, "0") + ".jpg");
	ffmpeg("-i", frame, "-q:v", "2", "-update", "1", join(OUT, "stills", `${String(n + 1).padStart(2, "0")}-${name}.jpg`));
});
console.log(`cut: ${LENGTH.toFixed(2)} s${silent ? ", silent" : ""}`);
