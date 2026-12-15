/**
 * The map: a sea chart drawn from the world itself. The land and the seabed are sampled once into a picture (depth in
 * bands, a coastline, the land's relief by hue), what has not been seen lies under fog, and over it go the town, the
 * base, the marks and the player. It pans, zooms, and says what a tapped mark is and how far. A
 * Colonist can steer for the mark tapped: the game keeps it when the chart is shut, the hint line under the readouts
 * then says its name, how far and which way, and the helm gains the bearing. One mark at a time, let go on arrival.
 */
import { atlasInUse } from "../game/biomes";
import { shown as metresOf } from "../game/world";
import { EDGE_LINE, EDGE_PRESSES } from "../game/eggs";
import { $, app, audio } from "./app";
import { type Chart, chartOf } from "./fake";
import { onSheet, sheetOpen, toggleSheet } from "./sheets";

const el = $("[data-chart]");
const cv = $<HTMLCanvasElement>("[data-chart-canvas]");
const note = $("[data-chart-note]");
/** How many times running Further has been pressed with the chart already out as far as it goes. */
let pastEdge = 0;
const steer = $<HTMLButtonElement>("[data-chart-steer]");
const ctx = cv.getContext("2d");

const N = 576;
const F = 160;
/** The picture reaches this much further than the world's own square, so that it can thin out clear of everything in it. */
const REACH = 1.6;
const PAPER = "#f4efe3";
const INK = "rgba(18, 30, 52, 0.9)";
const POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const KIND: Record<string, string> = { sea: "Sea", wreck: "Wreck", camp: "Camp", find: "Find", shoal: "Shoal", pod: "Pod", shark: "Shark", fire: "Fire", tug: "Tug", note: "Note", base: "Base", me: "You" };
const WHERE: Record<string, string> = { deck: "On deck", water: "In the water", under: "Under water", land: "Ashore", boat: "Aboard your boat" };

let base: HTMLCanvasElement | null = null;
let baseHalf = 0;
const fog = document.createElement("canvas");
fog.width = fog.height = F;
let fogged = 0;
const view = { x: 0, z: 0, scale: 1, fit: 1 };
let picked: { kind: string; label: string; x: number; z: number } | null = null;
/** How far a sea is drawn out from its middle on the atlas, and each found sea's land as a small picture of its own. */
const SEA_REACH = 330;
const LAND_CELLS = 96;
const lands = new Map<string, HTMLCanvasElement>();
/** How far the atlas reaches from the world's middle: every sea, and room round the furthest. */
const atlasHalf = (chart: Chart) => (chart.seas?.length ? Math.max(chart.half, ...chart.seas.map((sea) => Math.max(Math.abs(sea.x), Math.abs(sea.z)) + SEA_REACH)) : chart.half);
/**
 * The seas found, as the chart shows them. A sea that lies in several places (a world of one sea) is shown where it
 * was first found, and anywhere else only once that water has been seen or while it is the sea here.
 */
const foundSeas = (chart: Chart) => {
	const had = new Set<string>();
	return (chart.seas ?? []).filter((sea) => {
		if (!sea.known) return false;
		const first = !had.has(sea.id);
		had.add(sea.id);
		return first || sea.here || chart.seen(sea.x, sea.z);
	});
};
/** A found sea's land, as the atlas prints it: its coast in the chart's ink, the land inside it in its green. */
const landOf = (chart: Chart, sea: NonNullable<Chart["seas"]>[number]) => {
	const had = lands.get(sea.id);
	if (had) return had;
	const picture = document.createElement("canvas");
	picture.width = picture.height = LAND_CELLS;
	const pen = picture.getContext("2d");
	if (pen && chart.land) {
		const image = pen.createImageData(LAND_CELLS, LAND_CELLS);
		const at = (i: number) => (((i + 0.5) / LAND_CELLS) * 2 - 1) * SEA_REACH;
		const on = new Uint8Array(LAND_CELLS * LAND_CELLS);
		for (let j = 0; j < LAND_CELLS; j++) for (let i = 0; i < LAND_CELLS; i++) on[j * LAND_CELLS + i] = chart.land(sea.x + at(i), sea.z + at(j)) ? 1 : 0;
		for (let j = 0; j < LAND_CELLS; j++)
			for (let i = 0; i < LAND_CELLS; i++) {
				const k = j * LAND_CELLS + i;
				if (!on[k]) continue;
				const edge = !on[k - 1] || !on[k + 1] || !on[k - LAND_CELLS] || !on[k + LAND_CELLS];
				const c = edge ? [34, 46, 66] : [150, 176, 110];
				image.data.set([c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, 255], k * 4);
			}
		pen.putImageData(image, 0, 0);
	}
	lands.set(sea.id, picture);
	return picture;
};
let frame = 0;

const mix = (a: number[], b: number[], t: number) => [0, 1, 2].map((i) => (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * t);
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/**
 * How much of the chart there is at a point of its picture (each way −1 to 1), 0 to 1. It has no edge: it thins out
 * into the scene along a rough, rounded line, as a wash of colour does, so that even a world seen whole does not show
 * as a square.
 */
const wash = (u: number, v: number) => {
	const d = (Math.abs(u) ** 3 + Math.abs(v) ** 3) ** (1 / 3);
	const a = Math.atan2(v, u);
	const rough = 0.05 * Math.sin(a * 3 + 0.7) + 0.035 * Math.sin(a * 7 - 1.3) + 0.022 * Math.sin(a * 13 + 2.1) + 0.02 * Math.sin(u * 9 + v * 6);
	return clamp((0.93 - d - rough) / 0.17) ** 1.4;
};

/** The picture under everything: sampled once for a world. */
const survey = (chart: Chart) => {
	const picture = document.createElement("canvas");
	picture.width = picture.height = N;
	const pen = picture.getContext("2d");
	if (!pen) return picture;
	const image = pen.createImageData(N, N);
	const high = new Float32Array(N * N);
	const at = (i: number) => (((i + 0.5) / N) * 2 - 1) * chart.half * REACH;
	for (let j = 0; j < N; j++)
		for (let i = 0; i < N; i++) {
			const h = chart.height(at(i), at(j));
			high[j * N + i] = h === null ? -Math.max(0.01, chart.depth(at(i), at(j))) : Math.max(0.01, h);
		}
	const SHOAL = [126, 196, 192];
	const MID = [58, 128, 158];
	const DEEP = [24, 56, 92];
	const SAND = [228, 208, 156];
	const GREEN = [150, 176, 110];
	const WOOD = [104, 138, 92];
	const ROCK = [156, 148, 134];
	const COAST = [34, 46, 66];
	for (let j = 0; j < N; j++)
		for (let i = 0; i < N; i++) {
			const k = j * N + i;
			const h = high[k] ?? 0;
			const near = [high[k - 1], high[k + 1], high[k - N], high[k + N]].map((v) => v ?? h);
			let c: number[];
			if (h < 0) {
				// Depth in bands, as a chart prints it, with a paler line where one band meets the next.
				const band = (d: number) => Math.min(5, Math.floor(Math.sqrt(clamp(d / 46)) * 6));
				const b = band(-h);
				const t = b / 5;
				c = t < 0.5 ? mix(SHOAL, MID, t * 2) : mix(MID, DEEP, t * 2 - 1);
				if (near.some((v) => v < 0 && band(-v) < b)) c = mix(c, [214, 232, 226], 0.28);
				if (near.some((v) => v > 0)) c = mix(c, [236, 244, 232], 0.55);
			} else {
				const t = clamp(h / 12);
				c = t < 0.12 ? mix(SAND, GREEN, t / 0.12) : t < 0.6 ? mix(GREEN, WOOD, (t - 0.12) / 0.48) : mix(WOOD, ROCK, (t - 0.6) / 0.4);
				// Light from the north-west: slopes that face it are paler.
				const slope = clamp(((high[k + N + 1] ?? h) - (high[k - N - 1] ?? h)) * 0.16, -0.3, 0.3);
				c = mix(c, slope > 0 ? [248, 240, 214] : [52, 66, 60], Math.abs(slope));
				if (near.some((v) => v < 0)) c = COAST;
			}
			// A little grain, as paper has.
			const grain = ((Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1) * 7;
			image.data[k * 4] = clamp((c[0] ?? 0) + grain, 0, 255);
			image.data[k * 4 + 1] = clamp((c[1] ?? 0) + grain, 0, 255);
			image.data[k * 4 + 2] = clamp((c[2] ?? 0) + grain, 0, 255);
			image.data[k * 4 + 3] = 255 * wash(((i + 0.5) / N) * 2 - 1, ((j + 0.5) / N) * 2 - 1);
		}
	pen.putImageData(image, 0, 0);
	return picture;
};

const mist = (chart: Chart) => {
	const pen = fog.getContext("2d");
	if (!pen) return;
	const image = pen.createImageData(F, F);
	for (let j = 0; j < F; j++)
		for (let i = 0; i < F; i++) {
			const [u, v] = [((i + 0.5) / F) * 2 - 1, ((j + 0.5) / F) * 2 - 1];
			const [x, z] = [u * chart.half * REACH, v * chart.half * REACH];
			const k = (j * F + i) * 4;
			image.data[k] = 20;
			image.data[k + 1] = 34;
			image.data[k + 2] = 56;
			image.data[k + 3] = chart.seen(x, z) ? 0 : 214 * wash(u, v);
		}
	pen.putImageData(image, 0, 0);
};

const size = () => {
	const ratio = Math.min(2, devicePixelRatio || 1);
	const [w, h] = [cv.clientWidth, cv.clientHeight];
	if (cv.width !== Math.round(w * ratio) || cv.height !== Math.round(h * ratio)) {
		cv.width = Math.round(w * ratio);
		cv.height = Math.round(h * ratio);
	}
	return { w, h, ratio };
};

/** `wide` is how far the atlas of seas reaches: the chart can be drawn back until all of it is in view. */
const hold = (half: number, wide = half) => {
	view.scale = clamp(view.scale, view.fit * 0.9 * (half / wide), view.fit * 14);
	view.x = clamp(view.x, -wide, wide);
	view.z = clamp(view.z, -wide, wide);
};

/** Small drawn signs, each a few strokes about its point. */
const glyph = (pen: CanvasRenderingContext2D, kind: string, x: number, y: number) => {
	const s = 6;
	pen.beginPath();
	switch (kind) {
		case "wreck":
			pen.moveTo(x - s, y + 2);
			pen.quadraticCurveTo(x, y + s, x + s, y + 2);
			pen.moveTo(x - 1, y + 3);
			pen.lineTo(x + 2, y - s);
			pen.moveTo(x - 2, y - 3);
			pen.lineTo(x + 5, y - 2);
			break;
		case "camp":
			pen.moveTo(x - s, y + 4);
			pen.lineTo(x, y - s);
			pen.lineTo(x + s, y + 4);
			pen.moveTo(x, y - s);
			pen.lineTo(x, y + 4);
			break;
		case "find":
			pen.moveTo(x - 4, y - 4);
			pen.lineTo(x + 4, y + 4);
			pen.moveTo(x + 4, y - 4);
			pen.lineTo(x - 4, y + 4);
			break;
		case "shoal":
			for (const [dx, dy] of [
				[-4, -2],
				[3, 3],
			] as const) {
				pen.moveTo(x + dx - 4, y + dy);
				pen.quadraticCurveTo(x + dx, y + dy - 4, x + dx + 4, y + dy);
				pen.quadraticCurveTo(x + dx, y + dy + 4, x + dx - 4, y + dy);
			}
			break;
		case "pod":
			pen.moveTo(x - s, y + 3);
			pen.quadraticCurveTo(x - 2, y - s - 2, x + 3, y - 1);
			pen.moveTo(x - s - 1, y + 4);
			pen.lineTo(x + s + 1, y + 4);
			break;
		case "shark":
			pen.moveTo(x - 5, y + 4);
			pen.lineTo(x + 1, y - s - 1);
			pen.lineTo(x + 5, y + 4);
			pen.moveTo(x - s - 2, y + 4);
			pen.lineTo(x + s + 2, y + 4);
			break;
		case "fire":
			pen.moveTo(x, y - s - 1);
			pen.quadraticCurveTo(x + 6, y, x, y + 4);
			pen.quadraticCurveTo(x - 6, y, x, y - s - 1);
			pen.moveTo(x, y + 4);
			pen.lineTo(x, y + s + 2);
			break;
		case "tug":
			pen.moveTo(x - s, y);
			pen.lineTo(x - 4, y + 4);
			pen.lineTo(x + 4, y + 4);
			pen.lineTo(x + s, y);
			pen.closePath();
			pen.moveTo(x - 1, y);
			pen.lineTo(x - 1, y - 5);
			pen.lineTo(x + 3, y - 5);
			break;
		case "base":
			for (let n = 0; n <= 6; n++) pen[n ? "lineTo" : "moveTo"](x + Math.cos((n * Math.PI) / 3) * (s + 1), y + Math.sin((n * Math.PI) / 3) * (s + 1));
			break;
		case "village":
			// A house on piles.
			pen.moveTo(x - s, y);
			pen.lineTo(x, y - s);
			pen.lineTo(x + s, y);
			pen.moveTo(x - 4, y);
			pen.lineTo(x - 4, y + 3);
			pen.lineTo(x + 4, y + 3);
			pen.lineTo(x + 4, y);
			pen.moveTo(x - 3, y + 3);
			pen.lineTo(x - 3, y + s + 1);
			pen.moveTo(x + 3, y + 3);
			pen.lineTo(x + 3, y + s + 1);
			break;
		case "mission":
			// A ring with a point in it: where the mission in hand sends you.
			pen.arc(x, y, s, 0, Math.PI * 2);
			pen.moveTo(x + 1.5, y);
			pen.arc(x, y, 1.5, 0, Math.PI * 2);
			break;
		default:
			pen.moveTo(x, y + s);
			pen.lineTo(x, y - s);
			pen.lineTo(x + s, y - 3);
			pen.lineTo(x, y);
	}
	pen.lineJoin = pen.lineCap = "round";
	pen.strokeStyle = INK;
	pen.lineWidth = 4;
	pen.stroke();
	pen.strokeStyle = PAPER;
	pen.lineWidth = 1.5;
	pen.stroke();
};

const letter = (pen: CanvasRenderingContext2D, big: boolean) => {
	pen.font = big ? `400 15px Anton, Impact, sans-serif` : `600 10px "Proxima Nova", system-ui, sans-serif`;
	(pen as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = big ? "0.5px" : "1.4px";
};
/** How wide a name is written, with room for its outline. */
const wordsWide = (pen: CanvasRenderingContext2D, text: string, big = false) => {
	letter(pen, big);
	return pen.measureText(text.toUpperCase()).width + 8;
};
const words = (pen: CanvasRenderingContext2D, text: string, x: number, y: number, align: CanvasTextAlign = "left", big = false) => {
	letter(pen, big);
	pen.textAlign = align;
	pen.textBaseline = "middle";
	pen.lineJoin = "round";
	pen.strokeStyle = INK;
	pen.lineWidth = 3.5;
	pen.strokeText(text.toUpperCase(), x, y);
	pen.fillStyle = PAPER;
	pen.fillText(text.toUpperCase(), x, y);
};

/** Everything that can be tapped, with where it is on the chart. */
const things = (chart: Chart) => [
	...foundSeas(chart).map((sea) => ({ kind: "sea", label: sea.label, x: sea.x, z: sea.z, show: true })),
	...chart.bases.map((b) => ({ kind: "base", label: b.name, x: b.x, z: b.z, show: true })),
	...chart.marks.map((m) => ({ kind: m.kind, label: m.label, x: m.x, z: m.z, show: !!m.told || chart.seen(m.x, m.z) })),
];

const far = (chart: Chart, x: number, z: number) => {
	const [dx, dz] = [x - chart.me.x, z - chart.me.z];
	const point = POINTS[Math.round(((Math.atan2(dx, -dz) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8] ?? "";
	// The world's lengths are said in the game's own metres: a person 1.7 m tall, a deck 21 m across.
	const metres = metresOf(Math.hypot(dx, dz));
	return metres < 3 ? "Here" : `${metres} m ${point}`;
};

const draw = () => {
	const chart = chartOf(app.game);
	if (!ctx || !chart || el.hidden) return;
	if (!base || baseHalf !== chart.half) {
		base = survey(chart);
		baseHalf = chart.half;
		fogged = 0;
	}
	const now = performance.now();
	if (now - fogged > 1500) {
		mist(chart);
		fogged = now;
	}
	const { w, h, ratio } = size();
	const fit = (Math.min(w, h) * 0.96) / (chart.half * 2);
	if (view.fit !== fit) {
		view.scale = view.fit === 1 ? Math.max(fit * 1.5, Math.min(w, h) / 190) : (view.scale / view.fit) * fit;
		view.fit = fit;
	}
	const wide = atlasHalf(chart);
	hold(chart.half, wide);
	const sx = (x: number) => w / 2 + (x - view.x) * view.scale;
	const sy = (z: number) => h / 2 + (z - view.z) * view.scale;
	ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
	ctx.clearRect(0, 0, w, h);
	// The atlas: beyond the home waters' own picture the world lies under fog, and each sea that has been found shows
	// through it as far as it was seen, with its land.
	const known = foundSeas(chart);
	if (chart.seas?.length && view.scale < view.fit * 3) {
		const veil = clamp((view.fit * 3 - view.scale) / (view.fit * 1.6));
		ctx.globalAlpha = veil;
		ctx.fillStyle = "rgba(20, 34, 56, 0.84)";
		ctx.fillRect(sx(-wide * 1.2), sy(-wide * 1.2), wide * 2.4 * view.scale, wide * 2.4 * view.scale);
		for (const sea of known) {
			const [x, y, r] = [sx(sea.x), sy(sea.z), SEA_REACH * view.scale];
			const water = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
			water.addColorStop(0, "rgba(58, 128, 158, 0.96)");
			water.addColorStop(0.7, "rgba(48, 104, 138, 0.9)");
			water.addColorStop(1, "rgba(24, 56, 92, 0)");
			ctx.fillStyle = water;
			ctx.beginPath();
			ctx.arc(x, y, r, 0, Math.PI * 2);
			ctx.fill();
		}
		// Every sea's water first, then every sea's land: one sea's water is not laid over its neighbour's shore.
		ctx.imageSmoothingEnabled = true;
		for (const sea of known) ctx.drawImage(landOf(chart, sea), sx(sea.x - SEA_REACH), sy(sea.z - SEA_REACH), SEA_REACH * 2 * view.scale, SEA_REACH * 2 * view.scale);
		ctx.globalAlpha = 1;
	}
	const [left, top, side] = [sx(-chart.half * REACH), sy(-chart.half * REACH), chart.half * REACH * 2 * view.scale];
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(base, left, top, side, side);
	// What has not been seen lies under a soft dark: its edge is blurred, so the fog has no steps in it.
	ctx.filter = `blur(${Math.max(2, Math.round((side / F) * 1.6))}px)`;
	ctx.drawImage(fog, left, top, side, side);
	ctx.filter = "none";

	// The town's own reach.
	ctx.beginPath();
	ctx.arc(sx(chart.town.x), sy(chart.town.z), Math.max(6, chart.town.radius * view.scale), 0, Math.PI * 2);
	ctx.strokeStyle = "rgba(244, 239, 227, 0.75)";
	ctx.lineWidth = 1;
	ctx.stroke();

	// Signs first, then names: a name is left out where it would lie over one already written. Bases come first, then what is nearest the player.
	const shown = things(chart)
		.filter((thing) => thing.show)
		.map((thing) => ({ thing, x: sx(thing.x), y: sy(thing.z), rank: thing.kind === "sea" ? -3 : thing.kind === "base" ? -2 : thing === picked || (picked && thing.x === picked.x && thing.z === picked.z) ? -1 : Math.hypot(thing.x - chart.me.x, thing.z - chart.me.z) }))
		.filter((each) => each.x > -40 && each.y > -40 && each.x < w + 40 && each.y < h + 40)
		.sort((a, b) => a.rank - b.rank);
	for (const each of shown) if (each.thing.kind !== "sea") glyph(ctx, each.thing.kind, each.x, each.y);
	const written: { x: number; y: number; w: number }[] = [];
	for (const each of shown) {
		const wide = each.thing.kind === "sea" ? wordsWide(ctx, each.thing.label, true) : each.thing.label.length * 8.6 + 16;
		// A sea's name is centred on its point; the rest are written from theirs.
		const from = each.thing.kind === "sea" ? each.x - wide / 2 : each.x;
		if (written.some((other) => Math.abs(other.y - each.y) < 13 && from < other.x + other.w && other.x < from + wide)) continue;
		written.push({ x: from, y: each.y, w: wide });
		// A sea's name is written over its middle; everything else beside its sign.
		if (each.thing.kind === "sea") words(ctx, each.thing.label, each.x, each.y, "center", true);
		else words(ctx, each.thing.label, each.x + 12, each.y, "left", each.thing.kind === "base");
	}
	if (picked) {
		ctx.beginPath();
		ctx.arc(sx(picked.x), sy(picked.z), 14, 0, Math.PI * 2);
		ctx.strokeStyle = PAPER;
		ctx.lineWidth = 1;
		ctx.stroke();
	}

	// The player: an arrow along their heading.
	const [mx, my] = [sx(chart.me.x), sy(chart.me.z)];
	ctx.save();
	ctx.translate(mx, my);
	// The heading is measured from east, turning toward south; the arrow is drawn pointing north.
	ctx.rotate(chart.me.heading + Math.PI / 2);
	ctx.beginPath();
	ctx.moveTo(0, -11);
	ctx.lineTo(7, 8);
	ctx.lineTo(0, 4);
	ctx.lineTo(-7, 8);
	ctx.closePath();
	ctx.fillStyle = PAPER;
	ctx.strokeStyle = INK;
	ctx.lineWidth = 2.5;
	ctx.lineJoin = "round";
	ctx.stroke();
	ctx.fill();
	ctx.restore();

	// A scale bar of a round length, and north.
	const unit = metresOf(1000) / 1000;
	const metres = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((m) => (m / unit) * view.scale >= 64) ?? 5000;
	const [bx, by, bw] = [20, w < 520 ? h - 72 : h - 30, (metres / unit) * view.scale];
	ctx.beginPath();
	ctx.moveTo(bx, by - 5);
	ctx.lineTo(bx, by);
	ctx.lineTo(bx + bw, by);
	ctx.lineTo(bx + bw, by - 5);
	ctx.strokeStyle = INK;
	ctx.lineWidth = 3.5;
	ctx.stroke();
	ctx.strokeStyle = PAPER;
	ctx.lineWidth = 1.2;
	ctx.stroke();
	words(ctx, `${metres} m`, bx + bw + 10, by - 2);
	const [nx, ny] = [w - 32, 86];
	ctx.beginPath();
	ctx.moveTo(nx, ny + 16);
	ctx.lineTo(nx, ny - 14);
	ctx.moveTo(nx - 5, ny - 6);
	ctx.lineTo(nx, ny - 14);
	ctx.lineTo(nx + 5, ny - 6);
	ctx.strokeStyle = INK;
	ctx.lineWidth = 3.5;
	ctx.stroke();
	ctx.strokeStyle = PAPER;
	ctx.lineWidth = 1.2;
	ctx.stroke();
	words(ctx, "N", nx, ny - 24, "center", true);

	// The mark tapped can be steered for; the one that is says so, and the same word lets it go.
	const to = app.game?.steeredFor() ?? null;
	const steering = picked !== null && to !== null && same(to, picked);
	const sea = chart.seas?.find((one) => one.here);
	// Counted by sea, not by place: a world of one sea has found all of it.
	const seas = chart.seas?.length ? `Seas found ${new Set(known.map((one) => one.id)).size} of ${new Set(chart.seas.map((one) => one.id)).size}` : "";
	// The seed the world's seas were laid out on, to make the same world again or to sail it with someone else.
	const seed = atlasInUse().seed;
	const about = picked?.kind === "sea" ? (chart.seas?.find((one) => one.label === picked?.label)?.landmark ?? "") : "";
	const line = picked ? [`${steering ? "Steered for · " : ""}${KIND[picked.kind] ?? ""}`, picked.label, far(chart, picked.x, picked.z), about && about !== "None" ? `Steer by: ${about}` : ""].filter(Boolean).join(" · ") : [WHERE[chart.me.where] ?? "", sea?.label ?? "", seas, seed ? `Seed ${seed}` : ""].filter(Boolean).join(" · ");
	// A hidden thing (game/eggs.ts): Further pressed again and again at the widest, the chart says what is past its edge.
	const said = pastEdge >= EDGE_PRESSES ? EDGE_LINE : line;
	if (note.textContent !== said) note.textContent = said;
	steer.hidden = picked === null;
	if (steer.getAttribute("aria-pressed") !== String(steering)) {
		steer.setAttribute("aria-pressed", String(steering));
		steer.textContent = steering ? "Steered for" : "Steer for";
	}
};

const same = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) < 0.01;
/** A mark's name as the hint line and the helm say it: "Site 5", not all the chart says of it. */
const short = (label: string) => label.split(" · ")[0]?.split(":")[0] ?? label;
steer.addEventListener("click", () => {
	const game = app.game;
	if (!picked || !game) return;
	const to = game.steeredFor();
	game.steerFor(to && same(to, picked) ? null : { label: short(picked.label), x: picked.x, z: picked.z });
	audio.choose();
});

/** Where a point of the world is on the page while the chart is up: for a test to tap a mark. */
export const chartPoint = (x: number, z: number) => {
	const box = cv.getBoundingClientRect();
	return { x: box.left + box.width / 2 + (x - view.x) * view.scale, y: box.top + box.height / 2 + (z - view.z) * view.scale };
};

const loop = () => {
	if (sheetOpen() !== "chart") return;
	draw();
	frame = requestAnimationFrame(loop);
};

onSheet("chart", (open) => {
	cancelAnimationFrame(frame);
	picked = null;
	if (!open) return;
	const chart = chartOf(app.game);
	if (chart) {
		view.x = chart.me.x;
		view.z = chart.me.z;
		// The mark steered for is the one picked when the chart comes up: there to be read, and to be let go.
		const to = app.game?.steeredFor() ?? null;
		if (to) picked = things(chart).find((thing) => same(thing, to)) ?? { kind: "note", label: to.label, x: to.x, z: to.z };
	}
	loop();
});

const zoom = (factor: number, px?: number, py?: number) => {
	const chart = chartOf(app.game);
	if (!chart) return;
	const [w, h] = [cv.clientWidth, cv.clientHeight];
	const [ox, oy] = [(px ?? w / 2) - w / 2, (py ?? h / 2) - h / 2];
	const [wx, wz] = [view.x + ox / view.scale, view.z + oy / view.scale];
	const wide = atlasHalf(chart);
	view.scale = clamp(view.scale * factor, view.fit * 0.9 * (chart.half / wide), view.fit * 14);
	view.x = wx - ox / view.scale;
	view.z = wz - oy / view.scale;
	hold(chart.half, wide);
};

/** A press that travels drags the chart; one that does not asks what is under it. */
const fingers = new Map<number, { x: number; y: number }>();
let travelled = 0;
let spread = 0;
const gap = () => {
	const [a, b] = [...fingers.values()];
	return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
};
cv.addEventListener("pointerdown", (event) => {
	if (fingers.size === 0) travelled = 0;
	fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
	spread = gap();
	try {
		cv.setPointerCapture(event.pointerId);
	} catch {}
});
cv.addEventListener("pointermove", (event) => {
	const last = fingers.get(event.pointerId);
	if (!last) return;
	const [dx, dy] = [event.clientX - last.x, event.clientY - last.y];
	fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
	travelled += Math.hypot(dx, dy);
	if (fingers.size >= 2) {
		const now = gap();
		if (spread && now) zoom(now / spread);
		spread = now;
	}
	view.x -= dx / view.scale / Math.max(1, fingers.size);
	view.z -= dy / view.scale / Math.max(1, fingers.size);
});
for (const end of ["pointerup", "pointercancel"] as const)
	cv.addEventListener(end, (event) => {
		fingers.delete(event.pointerId);
		spread = 0;
		if (end !== "pointerup" || travelled >= 6) return;
		const chart = chartOf(app.game);
		if (!chart) return;
		const box = cv.getBoundingClientRect();
		const [px, py] = [event.clientX - box.left, event.clientY - box.top];
		const [wx, wz] = [view.x + (px - box.width / 2) / view.scale, view.z + (py - box.height / 2) / view.scale];
		const reach = 26 / view.scale;
		const near = things(chart)
			.filter((thing) => thing.show)
			.map((thing) => ({ thing, d: Math.hypot(thing.x - wx, thing.z - wz) }))
			.filter((each) => each.d < reach)
			.sort((a, b) => a.d - b.d)[0];
		picked = near ? near.thing : null;
		if (near) audio.ui();
	});
cv.addEventListener(
	"wheel",
	(event) => {
		event.preventDefault();
		const box = cv.getBoundingClientRect();
		zoom(Math.exp(-event.deltaY * 0.0015), event.clientX - box.left, event.clientY - box.top);
	},
	{ passive: false },
);

const find = () => {
	const chart = chartOf(app.game);
	if (!chart) return;
	view.x = chart.me.x;
	view.z = chart.me.z;
	picked = null;
};
$("[data-chart-in]").addEventListener("click", () => {
	pastEdge = 0;
	zoom(1.5);
});
$("[data-chart-out]").addEventListener("click", () => {
	const was = view.scale;
	zoom(1 / 1.5);
	pastEdge = view.scale === was ? pastEdge + 1 : 0;
});
$("[data-chart-me]").addEventListener("click", find);

/** The chart's own keys, while it is up: the arrows slide it, + and − zoom, 0 finds the player. Says whether it took the key. */
export const chartKey = (key: string) => {
	if (sheetOpen() !== "chart") return false;
	const step = 60 / view.scale;
	if (key === "ArrowLeft" || key === "a") view.x -= step;
	else if (key === "ArrowRight" || key === "d") view.x += step;
	else if (key === "ArrowUp" || key === "w") view.z -= step;
	else if (key === "ArrowDown" || key === "s") view.z += step;
	else if (key === "+" || key === "=") zoom(1.5);
	else if (key === "-" || key === "_") zoom(1 / 1.5);
	else if (key === "0" || key === "Home") find();
	else return false;
	return true;
};

export const toggleChart = () => {
	if (!chartOf(app.game)) return;
	toggleSheet("chart");
	audio.ui();
};
$("[data-chart-open]").addEventListener("click", toggleChart);
