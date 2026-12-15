/**
 * The slice's profile: the ground along a line drawn side on, as a chart. The sea over it, the ground coloured by
 * its type in a band at its top, the rules' inputs that change along it (light, shelter, wet, slope) as lines over
 * it, and what the rules laid within a band of the line as stems of its kind's colour, as tall as the thing (and at
 * least a few pixels). Heights are stretched to fill the chart; how much is written in its corner.
 */
import type { Placed, Sample, Terrain } from "@/game/terrain/types";
import { GROUND_RGB } from "./mesh";
import { kindRgb } from "./placing";

/** One unit of the world is twelve metres. */
export const METRES = 12;
const css = (c: readonly [number, number, number], k = 1, a = 1) => `rgba(${Math.round(c[0] * k * 255)},${Math.round(c[1] * k * 255)},${Math.round(c[2] * k * 255)},${a})`;

export interface Line {
	ax: number;
	az: number;
	bx: number;
	bz: number;
}
export interface Lines {
	light: boolean;
	shelter: boolean;
	wet: boolean;
	slope: boolean;
}
const LINE_RGB: Record<keyof Lines, string> = { light: "#ffe14a", shelter: "#5ee0ff", wet: "#7c8cff", slope: "#ff7a5c" };

export const createProfile = (canvas: HTMLCanvasElement) => {
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("terrain lab: no 2D context for the profile");
	const PAD = { l: 66, r: 22, t: 14, b: 22 };
	let samples: Sample[] = [];
	let line: Line = { ax: 0, az: 0, bx: 1, bz: 0 };
	let length = 1;
	let placed: { p: Placed; t: number }[] = [];
	let range = { lo: -10, hi: 2 };
	let hover: number | null = null;

	const size = () => {
		const ratio = Math.min(2, devicePixelRatio || 1);
		const [w, h] = [canvas.clientWidth, canvas.clientHeight];
		if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
			canvas.width = Math.round(w * ratio);
			canvas.height = Math.round(h * ratio);
		}
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
		return [w, h] as const;
	};
	const xOf = (t: number, w: number) => PAD.l + (t / length) * (w - PAD.l - PAD.r);
	const tOf = (x: number, w: number) => ((x - PAD.l) / (w - PAD.l - PAD.r)) * length;
	const yOf = (y: number, h: number) => PAD.t + ((range.hi - y) / (range.hi - range.lo)) * (h - PAD.t - PAD.b);

	const draw = (lines: Lines) => {
		const [w, h] = size();
		ctx.clearRect(0, 0, w, h);
		if (!samples.length || w < 80) return;
		const n = samples.length;
		const sea = yOf(0, h);
		const bottom = h - PAD.b;
		// The sky and the sea.
		ctx.fillStyle = "#c9dfee";
		ctx.fillRect(PAD.l, PAD.t, w - PAD.l - PAD.r, Math.max(0, sea - PAD.t));
		const water = ctx.createLinearGradient(0, sea, 0, bottom);
		water.addColorStop(0, "#3aa6c8");
		water.addColorStop(1, "#06264a");
		ctx.fillStyle = water;
		ctx.fillRect(PAD.l, sea, w - PAD.l - PAD.r, bottom - sea);
		// The ground, a column a sample: its type at the top, solid below.
		const step = (w - PAD.l - PAD.r) / (n - 1);
		for (let i = 0; i < n; i++) {
			const s = samples[i] as Sample;
			const x = PAD.l + i * step - step / 2;
			const y = yOf(s.height, h);
			const c = GROUND_RGB[s.ground];
			ctx.fillStyle = css(c);
			ctx.fillRect(x, y, step + 0.6, 7);
			ctx.fillStyle = s.height < 0 ? css([0.36, 0.33, 0.28]) : css([0.42, 0.36, 0.3]);
			ctx.fillRect(x, y + 7, step + 0.6, Math.max(0, bottom - y - 7));
		}
		// The ground's line.
		ctx.strokeStyle = "rgba(20,20,20,.75)";
		ctx.lineWidth = 1;
		ctx.beginPath();
		samples.forEach((s, i) => (i ? ctx.lineTo(PAD.l + i * step, yOf(s.height, h)) : ctx.moveTo(PAD.l, yOf(s.height, h))));
		ctx.stroke();
		// The waterline, and the axes' grid.
		ctx.font = "10px system-ui, sans-serif";
		ctx.fillStyle = "#cfe3ef";
		ctx.textAlign = "right";
		ctx.textBaseline = "middle";
		const span = range.hi - range.lo;
		const tick = span > 40 ? 10 : span > 16 ? 4 : span > 8 ? 2 : 1;
		for (let y = Math.ceil(range.lo / tick) * tick; y <= range.hi; y += tick) {
			const py = yOf(y, h);
			ctx.strokeStyle = y === 0 ? "rgba(255,255,255,.85)" : "rgba(255,255,255,.16)";
			ctx.beginPath();
			ctx.moveTo(PAD.l, py);
			ctx.lineTo(w - PAD.r, py);
			ctx.stroke();
			ctx.fillText(`${y} (${y * METRES} m)`, PAD.l - 4, py);
		}
		ctx.textAlign = "center";
		ctx.textBaseline = "top";
		const along = length > 300 ? 50 : length > 120 ? 20 : length > 50 ? 10 : 5;
		for (let t = 0; t <= length; t += along) ctx.fillText(`${t}`, xOf(t, w), bottom + 4);
		ctx.textAlign = "right";
		ctx.textBaseline = "bottom";
		ctx.fillText(`units along the slice (1 = ${METRES} m) · heights ${((h - PAD.t - PAD.b) / span / ((w - PAD.l - PAD.r) / length)).toFixed(1)}x`, w - PAD.r - 4, bottom - 3);
		// The rules' inputs along the line, on a scale of 0 to 1 (the right axis).
		const right = w - PAD.r;
		ctx.textAlign = "left";
		ctx.textBaseline = "middle";
		ctx.fillStyle = "#cfe3ef";
		ctx.fillText("1", right + 6, PAD.t + 2);
		ctx.fillText("0", right + 6, bottom - 2);
		for (const key of Object.keys(lines) as (keyof Lines)[]) {
			if (!lines[key]) continue;
			ctx.strokeStyle = LINE_RGB[key];
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			samples.forEach((s, i) => {
				const y = bottom - s[key] * (bottom - PAD.t);
				if (i) ctx.lineTo(PAD.l + i * step, y);
				else ctx.moveTo(PAD.l, y);
			});
			ctx.stroke();
		}
		// What was laid near the line: a stem a thing, as tall as it stands (stretched as the heights are), at least four pixels.
		const perUnit = (h - PAD.t - PAD.b) / span;
		for (const { p, t } of placed) {
			const x = xOf(t, w);
			const y = yOf(p.y, h);
			const tall = Math.max(4, Math.min(60, p.scale * perUnit * (p.kind === "kelp" ? 1 : 1.6)));
			const c = kindRgb(p.kind);
			ctx.strokeStyle = css(c);
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x, y - tall);
			ctx.stroke();
			ctx.fillStyle = css(c);
			ctx.beginPath();
			ctx.arc(x, y - tall, 2, 0, Math.PI * 2);
			ctx.fill();
		}
		// The cursor.
		if (hover !== null) {
			const x = xOf(hover, w);
			ctx.strokeStyle = "rgba(255,255,255,.9)";
			ctx.setLineDash([3, 3]);
			ctx.beginPath();
			ctx.moveTo(x, PAD.t);
			ctx.lineTo(x, bottom);
			ctx.stroke();
			ctx.setLineDash([]);
		}
		// The key to the lines.
		let kx = PAD.l + 6;
		ctx.textBaseline = "top";
		for (const key of Object.keys(lines) as (keyof Lines)[]) {
			if (!lines[key]) continue;
			ctx.fillStyle = LINE_RGB[key];
			ctx.fillText(`— ${key}`, kx, PAD.t + 4);
			kx += ctx.measureText(`— ${key}`).width + 10;
		}
	};

	return {
		/** Samples the ground along a line, `count` points, with what was laid near it. */
		update(terrain: Terrain, next: Line, near: { p: Placed; t: number }[]) {
			line = next;
			length = Math.hypot(line.bx - line.ax, line.bz - line.az) || 1;
			const count = Math.max(64, Math.min(1400, Math.round(canvas.clientWidth)));
			samples = Array.from({ length: count }, (_, i) => {
				const f = i / (count - 1);
				return terrain.sample(line.ax + (line.bx - line.ax) * f, line.az + (line.bz - line.az) * f);
			});
			placed = near;
			const heights = samples.map((s) => s.height);
			range = { lo: Math.floor(Math.min(...heights) - 1), hi: Math.ceil(Math.max(1, ...heights) + 1) };
		},
		draw,
		/** Where along the line a point of the chart is (units), or null off it. */
		at(clientX: number) {
			const box = canvas.getBoundingClientRect();
			const t = tOf(clientX - box.left, box.width);
			return t >= 0 && t <= length ? t : null;
		},
		hover(t: number | null) {
			hover = t;
		},
		/** The point of the line `t` along it. */
		point(t: number) {
			const f = t / length;
			return [line.ax + (line.bx - line.ax) * f, line.az + (line.bz - line.az) * f] as const;
		},
		/** The thing drawn nearest to `t` along the line, within a few pixels' worth. */
		nearest(t: number) {
			const reach = (length / Math.max(1, canvas.clientWidth)) * 5;
			let best: Placed | null = null;
			let d = reach;
			for (const q of placed)
				if (Math.abs(q.t - t) < d) {
					d = Math.abs(q.t - t);
					best = q.p;
				}
			return best;
		},
	};
};
export type Profile = ReturnType<typeof createProfile>;
