/**
 * The Stone Forest: tower karst as it stands out of the sea in Ha Long Bay, Phang Nga, El Nido and the Rock Islands of
 * Palau. Limestone towers in clusters with narrow channels between them (sheer pillars, broad massifs, twin peaks,
 * leaning fins, low domes and small stacks) and a few giants to steer by. Each is cut in at the tide line by a deep
 * notch, so that it overhangs the sea and a boat can lie under it; its faces are fluted by the rain and streaked grey,
 * black, rust and cream; jungle holds on its top and its ledges and hangs down over the edges in drapes; under the
 * water it goes on down as a skirt of rubble and fallen blocks, crusted with oysters and coral near the surface. An
 * arch can be steered through, and a hong (a lagoon shut in by a ring of cliff, entered by a low cave) hides a beach.
 *
 * Everything is a sweep: stations along a line, each with a cross-section made from the same levels (the rubble, the
 * bench, the notch, the walls and ledges, the rounded top). A tower is a closed sweep round its own axis with one side;
 * a ridge (the arch's fin, the hong's ring) has two sides and a crest, and where it is pierced the section's foot is
 * lifted to the arch's soffit. Towers are modelled once for each kind and variant and stamped, turned and scaled, into
 * a few chunks by the way they lie; the landmarks are made once each.
 *
 * In the sea's own metres (a unit is 12 m). What can be walked on and keeps a boat off goes to `walk`; the undersides of
 * rock standing over open water (a notch's roof, an arch's soffit) to `roof`.
 */
import * as THREE from "three";
import { gull } from "./birds";
import { Batch, flora, type Proto } from "./flora";
import { FRAGMENT, type Rgb, STILL, type Xyz } from "./shapes";

const TAU = Math.PI * 2;
const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (a: number, b: number, x: number) => {
	const t = clamp((x - a) / (b - a));
	return t * t * (3 - 2 * t);
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const shade = ([r, g, b]: Rgb, k: number): Rgb => [r * k, g * k, b * k];
const hash = (a: number, b = 0, c = 0) => {
	const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
	return v - Math.floor(v);
};
/** Smooth noise, 0 to 1, a unit across. */
const noise = (x: number, z: number, seed = 0) => {
	const [ix, iz] = [Math.floor(x), Math.floor(z)];
	const [fx, fz] = [x - ix, z - iz];
	const [ux, uz] = [fx * fx * (3 - 2 * fx), fz * fz * (3 - 2 * fz)];
	const at = (dx: number, dz: number) => hash(ix + dx + seed * 17.3, iz + dz - seed * 9.1);
	return lerp(lerp(at(0, 0), at(1, 0), ux), lerp(at(0, 1), at(1, 1), ux), uz);
};
const mulberry = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ── Paint ────────────────────────────────────────────────────────────────────────────────────
/** Weathered limestone: pale grey going to blue-grey, cream where a slab has lately come away. */
const LIME: Rgb = [0.58, 0.58, 0.55];
const LIME2: Rgb = [0.43, 0.45, 0.44];
const CREAM: Rgb = [0.86, 0.79, 0.64];
/** The streaks the rain draws down a face: black from the algae that live in the runnels, grey, rust from iron, cream. */
const STREAKS: readonly (readonly [Rgb, number])[] = [
	[[0.13, 0.14, 0.13], 0.9],
	[[0.36, 0.38, 0.37], 0.7],
	[[0.66, 0.44, 0.27], 0.65],
	[[0.88, 0.8, 0.62], 0.55],
];
/** Wet rock in the notch, and the stain below a dripping lip. */
const WET: Rgb = [0.2, 0.22, 0.21];
const NOTCH: Rgb = [0.34, 0.36, 0.34];
/** The tide band: oysters and barnacles, and green weed at the very foot. */
const OYSTER: Rgb = [0.6, 0.58, 0.52];
const OYSTER2: Rgb = [0.4, 0.4, 0.36];
const SLIME: Rgb = [0.26, 0.4, 0.2];
/** Under the water: dark rock with weed on it, and coral, orange, pink, purple and yellow, thickest near the light. */
const DEEP_ROCK: Rgb = [0.36, 0.42, 0.38];
const DEEP_WEED: Rgb = [0.28, 0.4, 0.24];
const CORALS: readonly Rgb[] = [
	[0.95, 0.55, 0.32],
	[0.9, 0.48, 0.6],
	[0.62, 0.44, 0.78],
	[0.78, 0.8, 0.34],
	[0.96, 0.78, 0.4],
];
/** Moss on what is nearly level, and the jungle's floor on what is level enough to hold soil. */
const MOSS: Rgb = [0.42, 0.5, 0.3];
const SOIL: Rgb = [0.16, 0.36, 0.13];
/** Drapes of creeper hanging from a lip: dark where they hang from, lighter at their ends. */
const DRAPE: Rgb = [0.13, 0.3, 0.11];
const DRAPE_TIP: Rgb = [0.38, 0.52, 0.2];
/** The canopy's crowns: dark and light greens, one a little yellow. */
const CANOPY: readonly Rgb[] = [
	[0.16, 0.36, 0.13],
	[0.2, 0.42, 0.15],
	[0.13, 0.3, 0.12],
	[0.28, 0.46, 0.16],
	[0.36, 0.5, 0.2],
];
/** Fallen blocks. */
const BLOCK: Rgb = [0.66, 0.65, 0.6];
/** What is added to the green of a face of rock, to mark it as rock for `KARST_FRAGMENT`: no paint is ever that green. */
const ROCK = 4;

/**
 * A face's paint from how high it is, which way it faces, how far down a flute it lies, and the streak (if any) that
 * runs down its column. `f` and `g` are the face's own two dice.
 */
const rockPaint = (y: number, ny: number, groove: number, streak: Streak | null, form: Form, f: number, g: number): Rgb => {
	if (y < -0.5) {
		// Under the water: coral crusts the rock in the first few metres, weed and bare rock below.
		if (f < 0.4 * smoothstep(-6, -0.8, y)) return mix(DEEP_ROCK, CORALS[Math.floor(g * CORALS.length)] as Rgb, 0.65);
		return mix(DEEP_ROCK, DEEP_WEED, g * smoothstep(-8, -1, y));
	}
	// The tide band: oysters and barnacles, the green weed of the foot, and the wet rock between.
	if (y < 0.14) return f < 0.3 ? mix(OYSTER, OYSTER2, 0.3 + 0.7 * g) : f < 0.55 ? mix(SLIME, WET, 0.3 + g * 0.5) : mix(WET, OYSTER2, g * 0.4);
	if (y < form.notchTop + 0.12) {
		// The notch: wet and dark, and darker in its roof, where no sun comes.
		const base = mix(WET, NOTCH, smoothstep(0.1, form.notchTop + 0.2, y) * (0.4 + 0.35 * g));
		return shade(base, ny < -0.3 ? 0.62 : 0.85);
	}
	// Level enough to hold soil: the jungle's floor. Nothing steeper is ever green.
	if (ny > form.soil) return mix(CANOPY[Math.floor(f * CANOPY.length)] as Rgb, SOIL, 0.25 * g);
	// Under the canopy on a shoulder, the rock is dark with leaf litter and moss.
	if (ny > 0.26 && y > form.notchTop + 2) return mix(mix(LIME2, SOIL, 0.55), MOSS, f * 0.5);
	let c = mix(LIME, LIME2, 0.25 + 0.5 * f);
	// Just over the notch, where the spray reaches and the lip drips, the rock is stained dark.
	c = mix(c, WET, 0.55 * (1 - smoothstep(form.notchTop + 0.3, form.notchTop + 1.8, y)));
	if (streak && y < streak.from) c = mix(c, streak.col, streak.k * clamp(1 - (streak.from - y) / streak.len) ** 0.7);
	c = shade(c, 1 - 0.22 * groove);
	// Under a bulge the rock is fresher, and in its own shadow.
	if (ny < -0.2) c = shade(mix(c, CREAM, 0.4), 0.72);
	if (ny > form.soil - 0.22) c = mix(c, MOSS, smoothstep(form.soil - 0.22, form.soil, ny) * 0.75);
	return c;
};

interface Streak {
	col: Rgb;
	from: number;
	len: number;
	k: number;
}

// ── Form ─────────────────────────────────────────────────────────────────────────────────────
/** How a piece of karst stands from the floor up: what every station of its sweep shares. */
interface Form {
	seed: number;
	/** The notch: how deep it is cut in (units), and the height of its roof. */
	notch: number;
	notchTop: number;
	/** How the walls narrow (share of the width at the top) and swell in the middle. */
	taper: number;
	bulge: number;
	/** The rounded top: how far down from the crest it starts, and how square its shoulders are (2 round, 4 a table, 1.4 a peak). */
	cap: number;
	capPow: number;
	/** How broken the top is, as a share of the cap. */
	jag: number;
	/** Ledges: where each lies, as a share of the wall between the notch and the cap, and how far the wall steps back above it (less than 0 a bulge that overhangs). They come and go round the rock, and tilt by up to `tilt` units with the bedding. */
	ledges: readonly (readonly [number, number])[];
	tilt: number;
	/** The flutes' depth; the spurs' and the knobs' shares of the width; how far out the rubble runs at the floor. */
	flute: number;
	spur: number;
	knobs: number;
	skirt: number;
	/** How much the plan changes going up (a tower's section at its top is not its section at the water), and how steeply its beds dip (rise over run). */
	morph: number;
	dip: number;
	/** How level a face must be (its normal's rise) to hold soil, how much jungle grows on what does, and how many drapes hang over the edges. */
	soil: number;
	green: number;
	drapes: number;
	/** The top leans this far over (x, z) by the crest, from upright at the notch. */
	lean?: readonly [number, number];
}
/** One station of a sweep: where its line is, which way is out, its half-widths (inner, outer: inner 0 for a tower), its crest and the crest's offset, and a soffit if it is pierced. */
interface Station {
	x: number;
	z: number;
	nx: number;
	nz: number;
	w: readonly [number, number];
	crest: number;
	c: number;
	gate: number | null;
	/** Where the spurs fall along it, in radians of their own wave; and how far along it is, in units, for its flutes. */
	rib: number;
	u: number;
	/** Beside an opening: no rubble, so that the jamb is the wall carried down. */
	plain?: boolean;
}
const FLOOR = -13;
/** The levels below the walls: rubble down to the floor, the bench, and the notch from its floor to its roof and lip. */
const lowLevels = (form: Form) => [FLOOR, -6.2, -3.6, -1.7, -0.58, -0.3, 0.12, 0.52, form.notchTop - 0.2, form.notchTop, form.notchTop + 0.32];
/** How far each of those levels is cut in by the notch, as a share of its depth. */
const INDENT = [0, 0, 0, 0, -0.1, 0.55, 1, 0.96, 0.88, 0.18, -0.06];
/** How far the rubble stands out at a height under the water, in units. */
const skirtAt = (form: Form, y: number) => form.skirt * smoothstep(-0.6, -5.5, y) ** 0.8;
const CAP_QS = [0.84, 0.58, 0.3];

interface Made {
	above: Batch;
	under: Batch;
	walk: number[];
	roof: number[];
	/** Ground for plants: [x, y, z, nx, ny, nz, area] for each face level enough to hold soil or for the canopy to spill over. */
	spots: number[];
}

/**
 * A face, wound to face away from `ref`, painted, and noted as roof or soil as it is. Rock (not a drape) is marked as
 * such in its paint (see `ROCK`), for its normals to be smoothed and the rock's own grain drawn on it.
 */
const face = (made: Made, a: Xyz, b: Xyz, c: Xyz, ref: Xyz, paint: (y: number, ny: number) => Rgb, soil = 2, rock = true) => {
	const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
	let [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
	const area = Math.hypot(nx, ny, nz);
	if (area < 1e-6) return;
	[nx, ny, nz] = [nx / area, ny / area, nz / area];
	const [cx, cy, cz] = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
	if (nx * (cx - ref[0]) + ny * (cy - ref[1]) + nz * (cz - ref[2]) < 0) {
		[b, c] = [c, b];
		[nx, ny, nz] = [-nx, -ny, -nz];
	}
	const [r, g, bl] = paint(cy, ny);
	(Math.max(a[1], b[1], c[1]) < -0.62 ? made.under : made.above).tri(a, b, c, [r, g + (rock ? ROCK : 0), bl]);
	if (ny < -0.3 && cy > 0.2 && cy < 9) made.roof.push(...a, ...b, ...c);
	// Ground for plants: what can hold soil, and the shoulders the canopy spills over.
	if (ny > Math.min(soil, 0.26) && cy > 1.6) made.spots.push(cx, cy, cz, nx, ny, nz, area / 2);
};
const walkTri = (made: Made, a: Xyz, b: Xyz, c: Xyz) => {
	if (Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) > 1e-5) made.walk.push(...a, ...b, ...c);
};

/**
 * Sweeps a form along its stations: the rock, the ground it gives to walk on, the drapes over its edges. `closed` joins
 * the last station to the first; `sides` is 1 for a tower (the crest is its axis) and 2 for a ridge.
 */
const sweep = (form: Form, stations: readonly Station[], closed: boolean, sides: 1 | 2, made: Made, period = 1.7) => {
	const random = mulberry(form.seed);
	const low = lowLevels(form);
	const count = stations.length;
	const crestMean = stations.reduce((sum, s) => sum + s.crest, 0) / count;
	const lip = form.notchTop + 0.32;
	const capOf = (st: Station) => Math.min(form.cap, (st.crest - lip) * 0.6);
	// The walls, as shares of the span from the lip to the top of the wall; each ledge is two levels close together.
	const span = Math.max(1, crestMean - form.cap - lip);
	const walls = Math.max(1, Math.round(span / clamp(span / 5, 1.8, 3.5)));
	const shares: { f: number; ledge: number; after: boolean }[] = [];
	for (let n = 1; n <= walls; n++) shares.push({ f: n / walls, ledge: -1, after: false });
	form.ledges.forEach(([f], n) => {
		for (let k = shares.length - 1; k >= 0; k--) {
			const share = shares[k] as { f: number; ledge: number };
			if (share.ledge === -1 && share.f < 1 && Math.abs(share.f - f) * span < 0.6 + form.tilt) shares.splice(k, 1);
		}
		shares.push({ f, ledge: n, after: false }, { f, ledge: n, after: true });
	});
	shares.sort((p, q) => p.f - q.f || Number(p.after) - Number(q.after));
	const middle = [stations.reduce((sum, st) => sum + st.x, 0) / count, stations.reduce((sum, st) => sum + st.z, 0) / count] as const;
	// Where on the rock a station's wall is: the seamless place its bumps and knobs are read from.
	const spot = (st: Station, sigma: number) => [st.x + st.nx * sigma * st.w[sigma < 0 ? 0 : 1], st.z + st.nz * sigma * st.w[sigma < 0 ? 0 : 1]] as const;
	const ledgeY = (st: Station, l: number) => {
		const top = st.crest - capOf(st);
		const [px, pz] = spot(st, 1);
		return lip + (form.ledges[l] as readonly [number, number])[0] * (top - lip) + form.tilt * (noise(px / 11, pz / 11 + l * 3.1, form.seed) - 0.5) * 2;
	};
	const ledgeBack = (st: Station, sigma: number, l: number) => {
		const [px, pz] = spot(st, sigma);
		return (form.ledges[l] as readonly [number, number])[1] * (0.1 + 0.9 * smoothstep(0.34, 0.6, noise(px / 6, pz / 6 + l * 5.3, form.seed + 1)));
	};
	// The flutes, `period` apart along the rock (a tower has two stations to a flute, its rib and its groove), a few cut deep as cracks.
	const flute = (n: number) => (0.55 + 0.9 * hash(n, form.seed)) * (hash(n, form.seed, 3) > 0.92 ? 2.4 : 1);
	const groove = (m: number) => {
		const u = (stations[m] as Station).u / period;
		return (0.5 - 0.5 * Math.cos(TAU * u)) * flute(Math.floor(u + 0.5));
	};
	// What runs down each column: a streak from the top of the wall or from a ledge.
	const streaks: (Streak | null)[] = [];
	for (let m = 0; m < count; ) {
		const run = 1 + Math.floor(random() * 3);
		const pick = random();
		const kind = pick < 0.46 ? 0 : pick < 0.64 ? 1 : pick < 0.76 ? 2 : pick < 0.82 ? 3 : -1;
		const st = stations[m] as Station;
		const top = st.crest - capOf(st);
		const from = form.ledges.length && random() < 0.4 ? ledgeY(st, Math.floor(random() * form.ledges.length)) : top;
		const [col, k] = kind < 0 ? [LIME, 0] : (STREAKS[kind] as readonly [Rgb, number]);
		const streak = kind < 0 ? null : { col, k: k * (0.6 + 0.4 * random()), from: from + 0.2, len: 3 + random() * 0.9 * (top - lip) };
		for (let n = 0; n < run && m < count; n++, m++) streaks.push(streak);
	}
	/** A station's section, inner side up, crest, outer side down: points as [s, y] across its line, and whether it was lifted to a soffit. */
	const sections = stations.map((st, m) => {
		const top = st.crest - capOf(st);
		const capH = st.crest - top;
		const cc = sides === 2 ? st.c : 0;
		const side = (sigma: number) => {
			const w0 = st.w[sigma < 0 ? 0 : 1];
			const [px, pz] = spot(st, sigma);
			const deep = 0.75 + 0.5 * noise(px / 4, pz / 4, form.seed + 3);
			const at = (y: number, k: number, indent: number) => {
				const u = clamp(y / Math.max(st.crest, 1));
				let w = w0 * (1 + form.bulge * Math.sin(Math.PI * u) - form.taper * u);
				// The plan turns and changes as it goes up, and one side bellies out over the water.
				const th = Math.atan2(st.nz * sigma, st.nx * sigma);
				w *= 1 + form.morph * (0.6 * Math.cos(2 * th + u * 2.6 + form.seed) + 0.4 * Math.cos(3 * th - u * 3.4 + form.seed * 2) + 0.8 * Math.cos(th - form.seed * 3) * Math.sin(Math.PI * clamp(u * 1.3)));
				w *= 1 + form.spur * Math.cos(st.rib + 1.4 * noise(y * 0.13, sigma * 3, form.seed)) * (0.4 + 0.6 * noise(y * 0.09 + px * 0.05, pz * 0.05, form.seed + 5));
				// Knobs and hollows, a few metres across, that make no two towers' sides alike.
				w *= 1 + form.knobs * ((noise(px / 5 + y * 0.07, pz / 5 - y * 0.17, form.seed + 11) - 0.5) * 2 + (noise(px / 2.2 - y * 0.2, pz / 2.2 + y * 0.31, form.seed + 12) - 0.5) * 0.8);
				// Each ledge below steps the wall back (or out, under a bulge).
				for (let l = 0; l < form.ledges.length; l++) if (y > ledgeY(st, l) + 0.03) w -= ledgeBack(st, sigma, l);
				w -= indent * form.notch * deep;
				// The rubble: heaped unevenly, blocks standing out of it.
				if (y < -0.6 && !st.plain) w += skirtAt(form, y) * (0.3 + 1.4 * hash(m, k, form.seed + sigma)) + 0.6 * form.skirt * (noise(px / 2.2, pz / 2.2 + k, form.seed + 13) - 0.5) * smoothstep(-0.6, -2, y);
				if (y > form.notchTop - 0.25 && y < top - 0.3) w -= form.flute * groove(m) * (y < lip + 0.5 ? 0.35 : 1);
				return Math.max(0.05, w);
			};
			const points: [number, number][] = low.map((y, k) => {
				const yy = k > 0 && k < 4 ? y + (hash(m, k, form.seed + 17) - 0.5) * 1.1 : y;
				return [at(yy, k, INDENT[k] ?? 0), yy];
			});
			// The beds dip, so that the walls' levels lie aslant rather than in rings; they come level at the notch and the top.
			const dip = form.dip * ((px - middle[0]) * Math.cos(form.seed) + (pz - middle[1]) * Math.sin(form.seed));
			for (const { f, ledge, after } of shares) {
				const lean = f < 1 ? dip * Math.sin(Math.PI * f) : 0;
				const y = ledge >= 0 ? ledgeY(st, ledge) + (after ? 0.06 : 0) : lip + f * (top - lip) + lean + (f < 1 ? (hash(m, f * 97, form.seed) - 0.5) * 0.5 * (span / walls) : 0);
				points.push([at(y, 99, 0), y]);
			}
			const wTop = (points[points.length - 1] as [number, number])[0];
			for (const q of CAP_QS) {
				const y = top + capH * (1 - q ** form.capPow) ** (1 / form.capPow) + form.jag * capH * ((noise(px / 4.5, pz / 4.5 + q * 2, form.seed) - 0.5) * 2.2 + (noise(px / 1.8, pz / 1.8, form.seed + 1) - 0.5) * 0.6) * (1 - q * q);
				// The canopy over it: crowns heaped a unit or so high, so that a green top is lumpy, not smooth.
				const crowns = (noise(px / 1.7 + q * 2.3, pz / 1.7 - q * 1.9, form.seed + 21) - 0.35) * 0.9 * form.green * smoothstep(0.95, 0.6, q);
				// Unsigned across its own side, so that the crest's offset is reached at the top.
				points.push([q * wTop + (1 - q) * sigma * cc + crowns * 0.6, y + crowns]);
			}
			return points.map(([w, y]) => [sigma * w, y] as [number, number]);
		};
		// A tower's crest is its axis, one point for every station; a ridge's rises and falls along it.
		const [px, pz] = spot(st, 1);
		const crestY = sides === 2 ? st.crest + form.jag * capH * (noise(px / 2.6, pz / 2.6, form.seed) - 0.5) : st.crest;
		const outer = side(1);
		const inner = sides === 2 ? side(-1) : [];
		let points: [number, number][] = [...inner, [cc, crestY], ...[...outer].reverse()];
		if (st.gate === null) return { points, lifted: false };
		// Pierced: whatever is below the soffit is brought up to it, at the wall on its own side. The soffit itself, and
		// the jambs either side, are made below from where these points were.
		const g = st.gate;
		const wallAt = (pts: [number, number][]) => {
			for (let k = 0; k + 1 < pts.length; k++) {
				const [[s0, y0], [s1, y1]] = [pts[k] as [number, number], pts[k + 1] as [number, number]];
				if (y0 <= g && y1 >= g) return lerp(s0, s1, (g - y0) / Math.max(1e-6, y1 - y0));
			}
			return 0;
		};
		const [sIn, sOut] = [sides === 2 ? wallAt(inner) : 0, wallAt(outer)];
		const sunk = points.map(([, y]) => y < g);
		points = points.map(([s, y]) => (y < g ? [s < cc ? sIn : sOut, g] : [s, y]));
		return { points, lifted: true, sunk, soffit: [sIn, sOut] as const };
	});
	type Section = { points: [number, number][]; lifted: boolean; sunk?: boolean[]; soffit?: readonly [number, number] };
	/** A point across a station's line, `s` out and `y` up, leaning with the tower. */
	const place = (m: number, s: number, y: number): Xyz => {
		const st = stations[m] as Station;
		const lift = form.lean ? smoothstep(lip, crestMean, y) ** 1.3 : 0;
		return [st.x + st.nx * s + (form.lean?.[0] ?? 0) * lift, y, st.z + st.nz * s + (form.lean?.[1] ?? 0) * lift];
	};
	const P = (m: number, k: number): Xyz => {
		const [s, y] = (sections[m] as Section).points[k] as [number, number];
		return place(m, s, y);
	};
	const K = (sections[0] as Section).points.length;
	const ends = closed ? count : count - 1;
	for (let m = 0; m < ends; m++) {
		const n = (m + 1) % count;
		const [st, next] = [stations[m] as Station, stations[n] as Station];
		const [secM, secN] = [sections[m] as Section, sections[n] as Section];
		const grooveHere = (groove(m) + groove(n)) / 2;
		const streak = streaks[m] ?? null;
		const top = st.crest - capOf(st);
		const mid = (y: number): Xyz => [(st.x + next.x) / 2 + (sides === 2 ? ((st.nx + next.nx) / 2) * st.c : 0), Math.min(y, top - form.cap * 0.6), (st.z + next.z) / 2 + (sides === 2 ? ((st.nz + next.nz) / 2) * st.c : 0)];
		const paintFor = (k: number) => {
			const [f, g] = [hash(m, k, form.seed + 1), hash(k, m, form.seed + 2)];
			return (y: number, ny: number) => rockPaint(y, ny, y > lip ? grooveHere : 0, streak, form, f, g);
		};
		if (secM.lifted !== secN.lifted) {
			// The edge of an opening: the rock either side of it is carried down to the water as a jamb, its section closed across.
			const [G, S] = secM.lifted ? [m, n] : [n, m];
			const [secG, secS] = [sections[G] as Section, sections[S] as Section];
			const sunk = secG.sunk ?? [];
			const gate = (stations[G] as Station).gate ?? 0;
			const cut = (k: number): Xyz => {
				const [[s0, y0], [s1, y1]] = [secS.points[k] as [number, number], secS.points[k + 1] as [number, number]];
				return place(S, lerp(s0, s1, clamp((gate - y0) / (y1 - y0 || 1e-6))), gate);
			};
			let [lastIn, firstOut] = [-1, K];
			for (let k = 0; k < K && sunk[k]; k++) lastIn = k;
			for (let k = K - 1; k >= 0 && sunk[k]; k--) firstOut = k;
			const [solidSt, openSt] = [stations[S] as Station, stations[G] as Station];
			const behind = (y: number): Xyz => [solidSt.x + (solidSt.x - openSt.x) * 8, y, solidSt.z + (solidSt.z - openSt.z) * 8];
			for (let k = 0; k + 1 < K; k++) {
				if (sunk[k] && sunk[k + 1]) continue;
				const sa = sunk[k] ? cut(k) : P(S, k);
				const sb = sunk[k + 1] ? cut(k) : P(S, k + 1);
				const [ga, gb] = [P(G, k), P(G, k + 1)];
				const [a, b, c, d] = S === m ? [sa, ga, gb, sb] : [ga, sa, sb, gb];
				const ym = (a[1] + c[1]) / 2;
				face(made, a, b, c, mid(ym), paintFor(k), form.soil);
				face(made, a, c, d, mid(ym), paintFor(k), form.soil);
			}
			const jamb = [cut(lastIn), ...Array.from({ length: lastIn + 1 }, (_, k) => P(S, lastIn - k)), ...Array.from({ length: K - firstOut }, (_, k) => P(S, K - 1 - k)), cut(firstOut - 1)];
			// The jamb bellies a little into the opening, so that it is rock and not a cut face.
			const centre: Xyz = [jamb.reduce((sum, q) => sum + q[0], 0) / jamb.length + (openSt.x - solidSt.x) * 2, (gate + FLOOR) / 2, jamb.reduce((sum, q) => sum + q[2], 0) / jamb.length + (openSt.z - solidSt.z) * 2];
			for (let k = 0; k < jamb.length; k++) {
				const [p0, p1] = [jamb[k] as Xyz, jamb[(k + 1) % jamb.length] as Xyz];
				// Painted by its outer edge, not by the middle it fans from: wet and dark above the water, the rubble's below.
				const colour = rockPaint(Math.max(p0[1], p1[1]) - 0.05, 0, 0, null, form, hash(k, m, 3), hash(m, k, 4));
				face(made, centre, p0, p1, behind(centre[1]), () => colour, form.soil);
			}
			continue;
		}
		if (secM.lifted && secN.lifted) {
			// The soffit: across from wall to wall, vaulted a little.
			const [[im, om], [in_, on]] = [secM.soffit ?? [0, 0], secN.soffit ?? [0, 0]];
			const [gm, gn] = [st.gate ?? 0, next.gate ?? 0];
			const [vm, vn] = [place(m, (im + om) / 2, gm + 0.04 * (om - im)), place(n, (in_ + on) / 2, gn + 0.04 * (on - in_))];
			const [pim, pom, pin, pon] = [place(m, im, gm), place(m, om, gm), place(n, in_, gn), place(n, on, gn)];
			const over = (y: number): Xyz => [(st.x + next.x) / 2, y + 6, (st.z + next.z) / 2];
			const dark = (y: number, ny: number) => rockPaint(y, ny, 0, null, form, hash(m, 1), hash(1, m));
			for (const [a, b, c, d] of [
				[pim, pin, vn, vm],
				[vm, vn, pon, pom],
			] as const) {
				face(made, a, b, c, over(gm), dark, 2);
				face(made, a, c, d, over(gm), dark, 2);
			}
		}
		for (let k = 0; k + 1 < K; k++) {
			const [a, b, c, d] = [P(m, k), P(n, k), P(n, k + 1), P(m, k + 1)];
			const ym = (a[1] + c[1]) / 2;
			face(made, a, b, c, mid(ym), paintFor(k), form.soil);
			face(made, a, c, d, mid(ym), paintFor(k), form.soil);
		}
	}
	// The ends of an open ridge are closed by a fan from the middle of their section.
	if (!closed) {
		for (const m of [0, count - 1]) {
			const st = stations[m] as Station;
			const pts = Array.from({ length: K }, (_, k) => P(m, k));
			const mid: Xyz = [st.x + st.nx * st.c, (st.crest + FLOOR) / 2, st.z + st.nz * st.c];
			const other = stations[m === 0 ? 1 : count - 2] as Station;
			const ref: Xyz = [other.x, mid[1], other.z];
			for (let k = 0; k < K; k++) face(made, mid, pts[k] as Xyz, pts[(k + 1) % K] as Xyz, ref, (y, ny) => rockPaint(y, ny, 0, null, form, hash(m, k), hash(k, m)), form.soil);
		}
	}
	// What can be walked on: the top, out to where the notch cuts in; and round it the bench under the water.
	const foot = (m: number, sigma: number) => {
		const pts = (sections[m] as { points: [number, number][] }).points;
		const c = sides === 2 ? (stations[m] as Station).c : 0;
		let most = Infinity;
		for (const [s, y] of pts) if (y > -0.4 && y <= form.notchTop + 0.05 && Math.sign(s - c) === sigma) most = Math.min(most, Math.abs(s));
		return most === Infinity ? 0.2 : most;
	};
	/** The top's height at `s` across a station's line, from its section: the highest level that reaches that far out. */
	const topAt = (m: number, s: number) => {
		const pts = (sections[m] as { points: [number, number][] }).points;
		const crestK = sides === 2 ? (K - 1) / 2 : 0;
		const c = sides === 2 ? (stations[m] as Station).c : 0;
		const sigma = s >= c ? 1 : -1;
		let [ps, py] = [c, (pts[crestK] as [number, number])[1]];
		for (let k = crestK + sigma; k >= 0 && k < K; k += sigma) {
			const [qs, qy] = pts[k] as [number, number];
			if (sigma * (qs - s) >= 0) return lerp(py, qy, clamp((s - ps) / (qs - ps || 1e-6)));
			[ps, py] = [qs, qy];
		}
		return py;
	};
	const across = (m: number) => {
		const c = sides === 2 ? (stations[m] as Station).c : 0;
		const [fi, fo] = [sides === 2 ? -foot(m, -1) : c, foot(m, 1)];
		const qs = sides === 2 ? [fi, lerp(fi, c, 0.5), c, lerp(c, fo, 0.5), fo] : [0, fo * 0.3, fo * 0.6, fo * 0.85, fo];
		return qs.map((s) => [s, topAt(m, s)] as const);
	};
	const at = (m: number, s: number, y: number): Xyz => {
		const st = stations[m] as Station;
		return [st.x + st.nx * s, y, st.z + st.nz * s];
	};
	for (let m = 0; m < ends; m++) {
		const n = (m + 1) % count;
		if ((sections[m] as { lifted: boolean }).lifted || (sections[n] as { lifted: boolean }).lifted) continue;
		const [am, an] = [across(m), across(n)];
		for (let k = 0; k + 1 < am.length; k++) {
			const [p0, p1, q0, q1] = [am[k]!, am[k + 1]!, an[k]!, an[k + 1]!];
			walkTri(made, at(m, p0[0], p0[1]), at(n, q0[0], q0[1]), at(n, q1[0], q1[1]));
			walkTri(made, at(m, p0[0], p0[1]), at(n, q1[0], q1[1]), at(m, p1[0], p1[1]));
		}
		// The bench round the foot: just under the water out to past the lip, then down the rubble.
		for (const sigma of sides === 2 ? [-1, 1] : [1]) {
			const ring = (j: number) => {
				const f = foot(j, sigma);
				// Deep enough under the notch that the water there is the sea's own green, not a shallow's.
				return [at(j, sigma * f, -1.15), at(j, sigma * (f + form.notch + 0.4), -1.25), at(j, sigma * (f + form.notch + 0.6 + skirtAt(form, -1.8)), -1.75)] as const;
			};
			const [rm, rn] = [ring(m), ring(n)];
			for (let k = 0; k < 2; k++) {
				walkTri(made, rm[k]!, rn[k]!, rn[k + 1]!);
				walkTri(made, rm[k]!, rn[k + 1]!, rm[k + 1]!);
			}
		}
	}
	/** How far out a station's wall stands at a height on one side: the widest place its section crosses that height. */
	const widthAt = (m: number, sigma: number, y: number) => {
		const pts = (sections[m] as { points: [number, number][] }).points;
		const c = sides === 2 ? (stations[m] as Station).c : 0;
		let best = 0;
		for (let k = 0; k + 1 < K; k++) {
			const [[s0, y0], [s1, y1]] = [pts[k] as [number, number], pts[k + 1] as [number, number]];
			if (sigma * (s0 - c) < 0 || sigma * (s1 - c) < 0 || (y0 - y) * (y1 - y) > 0) continue;
			best = Math.max(best, sigma * lerp(s0, s1, (y - y0) / (y1 - y0 || 1e-6)));
		}
		return best;
	};
	// Creepers over the top of the wall and the ledges: bunches of strands hanging close down the face, ragged at their ends.
	if (form.drapes <= 0) return;
	for (const sigma of sides === 2 ? [-1, 1] : [1]) {
		for (let m = 0; m + 2 < count; m++) {
			const st = stations[m] as Station;
			if (st.gate !== null || hash(m, sigma, form.seed + 9) > form.drapes) continue;
			const l = Math.floor(hash(m, 3, form.seed) * (form.ledges.length + 1)) - 1;
			const y0 = (l < 0 ? st.crest - capOf(st) + 0.3 : ledgeY(st, l)) - 0.05;
			const most = Math.min(y0 - lip - 0.7, (1.5 + 5 * hash(m, 7, form.seed) ** 1.4) * clamp(st.crest / 9, 0.4, 1.3));
			if (most < 0.6) continue;
			const strands = 3 + Math.floor(hash(m, 8, form.seed) * 5);
			for (let j = 0; j < strands; j++) {
				const t = (j + 0.5) / strands;
				const [m0, m1] = [m + Math.floor(t * 2), Math.min(count - 1, m + Math.floor(t * 2) + 1)];
				const frac = (t * 2) % 1;
				const long = most * (0.35 + 0.65 * hash(m, j, form.seed + 4));
				const thick = 0.12 + 0.12 * hash(j, m, form.seed + 6);
				const at = (y: number, out: number, side: number): Xyz => {
					const [a0, a1] = [stations[m0] as Station, stations[m1] as Station];
					const w = Math.max(widthAt(m0, sigma, y), widthAt(m1, sigma, y)) + out;
					const [x, z, nx, nz] = [lerp(a0.x, a1.x, frac), lerp(a0.z, a1.z, frac), lerp(a0.nx, a1.nx, frac), lerp(a0.nz, a1.nz, frac)];
					return [x + nx * sigma * w - nz * side * thick, y, z + nz * sigma * w + nx * side * thick];
				};
				const ref: Xyz = [lerp(st.x, (stations[m1] as Station).x, frac), y0 - long / 2, lerp(st.z, (stations[m1] as Station).z, frac)];
				for (let r = 0; r < 3; r++) {
					const [ya, yb] = [y0 - (long * r) / 3, y0 - (long * (r + 1)) / 3];
					const [oa, ob] = [0.08 + 0.05 * r, 0.08 + 0.05 * (r + 1)];
					const paint = mix(DRAPE, DRAPE_TIP, (r + 0.5) / 3 * (0.6 + 0.5 * hash(m, j, r)));
					// Narrower toward its end, which comes to a point.
					const [wa, wb] = [1 - r / 3, r === 2 ? 0.05 : 1 - (r + 1) / 3];
					face(made, at(ya, oa, -wa), at(ya, oa, wa), at(yb, ob, wb), ref, () => paint, 2, false);
					face(made, at(ya, oa, -wa), at(yb, ob, wb), at(yb, ob, -wb), ref, () => paint, 2, false);
				}
			}
			m += 2;
		}
	}
};

// ── Towers ───────────────────────────────────────────────────────────────────────────────────
type Kind = "giant" | "pillar" | "massif" | "fin" | "dome" | "stack";
/** A tower's own shape round its axis: its width at the waterline, how long it is for its width, its height, how its plan is lobed, and its form. */
interface Shape {
	r: number;
	stretch: number;
	h: number;
	lobes: readonly (readonly [number, number, number])[];
	form: Form;
}
const shapeOf = (kind: Kind, seed: number): Shape => {
	const random = mulberry(seed * 7 + 3);
	const rr = (lo: number, hi: number) => lo + (hi - lo) * random();
	const lobes = [2, 3, 4, 5].map((k) => [k, rr(0, k < 4 ? 0.13 : 0.06), rr(0, TAU)] as const);
	const ledges = (n: number, back: number) => Array.from({ length: n }, (_, i) => [((i + 0.5 + rr(-0.3, 0.3)) / n) * 0.9, random() < 0.2 ? -back * 0.6 : back * rr(0.5, 1)] as const).sort((a, b) => a[0] - b[0]);
	// Most lean a little, so that one side is sheerer than the other.
	const leaning = (most: number) => {
		const [a, d] = [rr(0, TAU), rr(0, most)];
		return [d * Math.cos(a), d * Math.sin(a)] as const;
	};
	const base = { seed, taper: rr(0.04, 0.2), bulge: rr(-0.04, 0.1), jag: rr(0.3, 0.5), spur: rr(0.08, 0.16), knobs: rr(0.1, 0.16), morph: rr(0.05, 0.11), dip: rr(0.08, 0.2), tilt: rr(0.4, 1), flute: 0.16, soil: 0.5, green: 1, drapes: 0.24 };
	if (kind === "giant") {
		const r = rr(6.5, 7.5);
		const h = rr(20, 25);
		return { r, stretch: rr(1.1, 1.3), h, lobes, form: { ...base, notch: 1.25, notchTop: 1.45, cap: h * rr(0.3, 0.36), capPow: rr(2, 2.4), jag: rr(0.45, 0.6), ledges: ledges(4, 0.75), flute: 0.24, skirt: 3, drapes: 0.3, lean: leaning(h * 0.08) } };
	}
	if (kind === "massif") {
		const r = rr(5.5, 8);
		const h = rr(7.5, 12);
		return { r, stretch: rr(1.4, 1.9), h, lobes, form: { ...base, notch: rr(1, 1.3), notchTop: rr(1.25, 1.45), cap: h * rr(0.35, 0.45), capPow: rr(2.4, 3.2), jag: rr(0.25, 0.4), ledges: ledges(1, 0.45), flute: 0.2, skirt: 2.4, drapes: 0.3 } };
	}
	if (kind === "fin") {
		const r = rr(1.5, 2.4);
		const h = rr(6, 11);
		return { r, stretch: rr(2.2, 3), h, lobes, form: { ...base, taper: rr(0.15, 0.3), notch: rr(0.45, 0.7), notchTop: rr(1, 1.2), cap: h * rr(0.28, 0.4), capPow: rr(1.4, 1.8), jag: rr(0.35, 0.55), ledges: ledges(1, 0.2), flute: 0.1, skirt: 1.2, drapes: 0.12, lean: leaning(h * 0.22) } };
	}
	if (kind === "dome") {
		// A dome, or a haystack: jungle nearly down to the notch, soil holding on anything short of steep.
		const r = rr(2.4, 5.2);
		const h = r * rr(1, 1.9);
		return { r, stretch: rr(1, 1.4), h, lobes, form: { ...base, notch: Math.min(0.8, r * 0.22), notchTop: rr(0.95, 1.2), cap: Math.max(0.6, h - 1.9), capPow: rr(1.8, 2.4), jag: rr(0.2, 0.35), ledges: [], flute: 0.08, skirt: 1.2, soil: 0.36, green: 1.6, drapes: 0.3 } };
	}
	if (kind === "stack") {
		const r = rr(0.6, 1.5);
		const h = rr(1.4, 4.8);
		return { r, stretch: rr(1, 1.5), h, lobes, form: { ...base, notch: r * rr(0.22, 0.32), notchTop: rr(0.55, 0.85), cap: h * rr(0.3, 0.5), capPow: rr(1.4, 1.9), jag: rr(0.3, 0.5), ledges: [], tilt: 0, flute: 0.05, skirt: 0.7, green: h > 2.5 ? 0.6 : 0.2, drapes: h > 3 ? 0.1 : 0, lean: leaning(h * 0.15) } };
	}
	const r = rr(2.6, 5);
	const h = r * rr(2.2, 3.4);
	return { r, stretch: rr(1, 1.35), h, lobes, form: { ...base, notch: Math.min(1, 0.25 * r), notchTop: rr(1.1, 1.35), cap: h * rr(0.3, 0.45), capPow: rr(2, 2.6), ledges: ledges(Math.round(rr(1, 2)), 0.35), flute: 0.16, skirt: 1.8, lean: leaning(h * 0.1) } };
};
/** A tower's stations round its axis: as many as its flutes need, two to a flute. */
const towerStations = (shape: Shape): Station[] => {
	const circ = (TAU * shape.r * (1 + shape.stretch)) / 2;
	const count = 2 * Math.round(clamp(circ / 2.4, 6, 32));
	const ribs = Math.max(3, Math.round(circ / 9));
	return Array.from({ length: count }, (_, j) => {
		const th = (j / count) * TAU;
		const e = 1 / Math.sqrt((Math.cos(th) / shape.stretch) ** 2 + Math.sin(th) ** 2);
		let f = 1;
		for (const [k, a, ph] of shape.lobes) f += a * Math.cos(k * th + ph);
		return { x: 0, z: 0, nx: Math.cos(th), nz: Math.sin(th), w: [0, shape.r * e * f] as const, crest: shape.h, c: 0, gate: null, rib: ribs * th, u: j * 0.5 };
	});
};
const blank = (): Made => ({ above: new Batch(), under: new Batch(), walk: [], roof: [], spots: [] });
/** A tower modelled once, at its own origin, to be stamped wherever one of its kind stands. */
interface Model {
	above: Proto;
	under: Proto;
	walk: Float32Array;
	roof: Float32Array;
	spots: Float32Array;
	shape: Shape;
}
const protoOf = (batch: Batch): Proto => {
	const g = batch.geometry();
	return { position: g.getAttribute("position").array as Float32Array, normal: g.getAttribute("normal").array as Float32Array, tint: g.getAttribute("aTint").array as Float32Array };
};
/** How sharp an edge between two faces of rock must be (the cosine of the angle their normals make) to be kept: a ledge's step, the notch's roof and lip. */
const CREASE = Math.cos((50 * Math.PI) / 180);
/** How much of a face's own paint gives way to that of the faces round each of its corners. */
const BLEND = 1;
/**
 * The rock of a sweep, above and under the water, made smooth: every corner of rock given the normal and the paint of
 * the faces that meet there (weighted by their size), except across an edge sharper than `CREASE`, so that the walls
 * are lit as curved stone and not as facets, and the paint runs on from face to face. Drapes are left as they are.
 */
const smoothRock = (made: Made): { above: Proto; under: Proto } => {
	const parts = [protoOf(made.above), protoOf(made.under)];
	const total = parts.reduce((n, part) => n + part.position.length / 3, 0);
	// Every corner, of both parts in turn: its face's normal, size and paint.
	const [pos, fn, tint, area] = [new Float32Array(total * 3), new Float32Array(total * 3), new Float32Array(total * 3), new Float32Array(total)];
	let o = 0;
	for (const part of parts) {
		pos.set(part.position, o * 3);
		fn.set(part.normal, o * 3);
		tint.set(part.tint, o * 3);
		const q = part.position;
		for (let i = 0; i < q.length; i += 9) {
			const [ux, uy, uz, vx, vy, vz] = [q[i + 3]! - q[i]!, q[i + 4]! - q[i + 1]!, q[i + 5]! - q[i + 2]!, q[i + 6]! - q[i]!, q[i + 7]! - q[i + 1]!, q[i + 8]! - q[i + 2]!];
			area.fill(Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), o + i / 3, o + i / 3 + 3);
		}
		o += q.length / 3;
	}
	// The corners that share a place (rounded to a 256th of a unit), each place's corners listed one after another.
	const group = new Map<number, number>();
	const of = new Int32Array(total).fill(-1);
	const q = (v: number) => Math.min(131071, Math.max(0, Math.round(v * 256) + 65536));
	for (let c = 0; c < total; c++) {
		if (tint[c * 3 + 1]! < ROCK / 2) continue;
		const k = (q(pos[c * 3]!) * 131072 + q(pos[c * 3 + 1]!)) * 131072 + q(pos[c * 3 + 2]!);
		let n = group.get(k);
		if (n === undefined) group.set(k, (n = group.size));
		of[c] = n;
	}
	const starts = new Int32Array(group.size + 1);
	for (let c = 0; c < total; c++) if (of[c]! >= 0) starts[of[c]! + 1]!++;
	for (let n = 0; n < group.size; n++) starts[n + 1]! += starts[n]!;
	const filled = starts.slice(0, group.size);
	const corners = new Int32Array(starts[group.size]!);
	for (let c = 0; c < total; c++) if (of[c]! >= 0) corners[filled[of[c]!]!++] = c;
	const [normal, paint] = [fn.slice(), tint.slice()];
	for (let n = 0; n < group.size; n++) {
		const [first, end] = [starts[n]!, starts[n + 1]!];
		if (end - first < 2) continue;
		for (let i = first; i < end; i++) {
			const c = corners[i]! * 3;
			let [nx, ny, nz, r, g, b, w] = [0, 0, 0, 0, 0, 0, 0];
			for (let j = first; j < end; j++) {
				const d = corners[j]! * 3;
				if (fn[c]! * fn[d]! + fn[c + 1]! * fn[d + 1]! + fn[c + 2]! * fn[d + 2]! < CREASE) continue;
				const a = area[d / 3]!;
				nx += fn[d]! * a;
				ny += fn[d + 1]! * a;
				nz += fn[d + 2]! * a;
				r += tint[d]! * a;
				g += tint[d + 1]! * a;
				b += tint[d + 2]! * a;
				w += a;
			}
			const length = Math.hypot(nx, ny, nz);
			if (length < 1e-9 || w < 1e-12) continue;
			normal[c] = nx / length;
			normal[c + 1] = ny / length;
			normal[c + 2] = nz / length;
			paint[c] = lerp(tint[c]!, r / w, BLEND);
			paint[c + 1] = lerp(tint[c + 1]!, g / w, BLEND);
			paint[c + 2] = lerp(tint[c + 2]!, b / w, BLEND);
		}
	}
	let from = 0;
	const [above, under] = parts.map((part) => {
		const [start, end] = [from * 3, (from += part.position.length / 3) * 3];
		return { position: part.position, normal: normal.slice(start, end), tint: paint.slice(start, end) };
	}) as [Proto, Proto];
	return { above, under };
};
const model = (shape: Shape): Model => {
	const made = blank();
	sweep(shape.form, towerStations(shape), true, 1, made, 1);
	return { ...smoothRock(made), walk: new Float32Array(made.walk), roof: new Float32Array(made.roof), spots: new Float32Array(made.spots), shape };
};

// ── The sea's layout ─────────────────────────────────────────────────────────────────────────
/** A tower where it stands: which model, turned and scaled, and how far out it reaches (for keeping pontoons off). */
interface Placed {
	x: number;
	z: number;
	shape: Shape;
	turn: number;
	s: number;
	sy: number;
	reach: number;
}
/** A ridge: its stations, whether it closes on itself, its form, and the discs that keep pontoons off it. */
interface Ridge {
	stations: Station[];
	closed: boolean;
	form: Form;
	discs: [number, number, number][];
}
export interface KarstMark {
	kind: "landmark" | "village";
	label: string;
	x: number;
	z: number;
	r: number;
}

/** The arch: a fin of rock across the way from the middle of the sea to the east, pierced at its middle. */
const ARCH = { x: 70, z: -26, long: 32, wide: 5, crest: 16, spring: 0.8, top: 5.6, half: 3.2 };
/** The hong: a ring of cliff round a lagoon, its low cave facing the middle of the sea, a beach inside on the far side. */
const HONG = { x: -46, z: 108, r: 16.5, wIn: 4.8, wOut: 5.6, spring: 1.25, top: 2.55, half: 2.4 };
/** The bay the floating village would be moored in, shut in by towers on most sides. */
const BAY = { x: 136, z: 82 };

/** The ways in and out the arch and the hong's cave are, for whatever needs to steer through them: each a point outside, the opening, and a point beyond. */
const archAxis = () => {
	const toward = Math.atan2(-ARCH.z, -ARCH.x);
	return { ux: Math.cos(toward), uz: Math.sin(toward), fx: -Math.sin(toward), fz: Math.cos(toward) };
};
const hongGate = Math.atan2(-HONG.z, -HONG.x);
/** The hong's ring's middle line, a little out of round. */
const hongR = (a: number) => HONG.r * (1 + 0.07 * Math.cos(2 * a + 1.1) + 0.05 * Math.cos(3 * a + 2.3));
/** Sand to land on, for scenery.ts to raise as beaches: two coves among the towers, and the beach inside the hong on the side away from its cave. */
export const KARST_SANDS: readonly { x: number; z: number; r: number }[] = [
	{ x: 30, z: 62, r: 9 },
	{ x: -86, z: 16, r: 6 },
	{ x: HONG.x + (hongR(hongGate + Math.PI) - HONG.wIn - 1.3) * Math.cos(hongGate + Math.PI), z: HONG.z + (hongR(hongGate + Math.PI) - HONG.wIn - 1.3) * Math.sin(hongGate + Math.PI), r: 4.2 },
];

const ridges = (): Ridge[] => {
	// The arch's fin: rounded at its ends, lower over the arch, the arch at its middle.
	const { ux, uz, fx, fz } = archAxis();
	const fin: Station[] = [];
	const n = Math.round(ARCH.long / 0.75);
	const along: number[] = [];
	for (let i = 0; i <= n; i++) along.push((i / n - 0.5) * ARCH.long);
	for (const edge of [-ARCH.half, ARCH.half]) along.push(edge - 0.04, edge + 0.04);
	along.sort((a, b) => a - b);
	for (const t of along) {
		const e = Math.abs((2 * t) / ARCH.long);
		const w = ARCH.wide * Math.sqrt(Math.max(0, 1 - e ** 5)) + 0.12;
		const bend = 1.6 * Math.sin((t / ARCH.long) * Math.PI);
		// Two summits either side of the arch, and the lintel between them lower.
		const crest = lerp(ARCH.crest * (0.6 + 0.4 * (1 - e ** 2.5)) + 3 * noise(t * 0.22, 1, 3) + 2.5 * Math.exp(-(((Math.abs(t) - 9) / 4) ** 2)), ARCH.top + 4, Math.exp(-((t / 5) ** 2)));
		const u = t / ARCH.half;
		const gate = Math.abs(u) < 1 ? ARCH.spring + (ARCH.top - ARCH.spring) * Math.sqrt(1 - u * u) : null;
		const plain = gate === null && Math.abs(Math.abs(t) - ARCH.half) < 0.1;
		fin.push({ plain, x: ARCH.x + fx * t + ux * bend, z: ARCH.z + fz * t + uz * bend, nx: ux, nz: uz, w: [w * 0.95, w * 1.05], crest, c: 0.3 * w * Math.sin(t * 0.21), gate, rib: t * 0.7, u: t });
	}
	const archForm: Form = { seed: 811, notch: 1.05, notchTop: 1.35, taper: 0.12, bulge: 0.05, cap: 4.5, capPow: 2.4, jag: 0.4, ledges: [[0.45, 0.4]], tilt: 0.9, flute: 0.2, spur: 0.08, knobs: 0.12, morph: 0, dip: 0.08, skirt: 2.2, soil: 0.5, green: 1, drapes: 0.3 };
	// The hong's ring: thicker on the side to the open sea, its crest rising to two summits, the cave through it.
	const ring: Station[] = [];
	const around = Math.round((TAU * HONG.r) / 0.95);
	const angles: number[] = [];
	for (let i = 0; i < around; i++) angles.push((i / around) * TAU);
	const halfA = HONG.half / HONG.r;
	for (const edge of [-halfA, halfA]) angles.push(hongGate + edge - 0.006, hongGate + edge + 0.006);
	const turned = angles.map((a) => ((a % TAU) + TAU) % TAU).sort((a, b) => a - b);
	for (const a of turned) {
		const rr = hongR(a);
		const crest = 9.5 + 5 * noise(a * 1.6, 2, 7) + 4 * Math.exp(-((((a - 1.2 + TAU) % TAU) - Math.PI) ** 2) / 0.4);
		let d = a - hongGate;
		d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
		const u = d / halfA;
		const gate = Math.abs(u) < 1 ? HONG.spring + (HONG.top - HONG.spring) * Math.sqrt(1 - u * u) : null;
		const plain = gate === null && Math.abs(Math.abs(d) - halfA) < 0.01;
		ring.push({ plain, x: HONG.x + rr * Math.cos(a), z: HONG.z + rr * Math.sin(a), nx: Math.cos(a), nz: Math.sin(a), w: [HONG.wIn * (0.9 + 0.2 * noise(a * 2, 5, 1)), HONG.wOut * (0.85 + 0.3 * noise(a * 2, 9, 1))], crest, c: 0.4 * Math.sin(a * 3), gate, rib: a * 12, u: a * HONG.r });
	}
	const hongForm: Form = { seed: 823, notch: 1.1, notchTop: 1.4, taper: 0.1, bulge: 0.04, cap: 4.5, capPow: 2.4, jag: 0.35, ledges: [[0.5, 0.4]], tilt: 1.2, flute: 0.2, spur: 0.08, knobs: 0.12, morph: 0, dip: 0.05, skirt: 2.4, soil: 0.5, green: 1, drapes: 0.4 };
	const discs = (stations: readonly Station[]) => stations.filter((_, i) => i % 2 === 0).map((st) => [st.x + st.nx * st.c, st.z + st.nz * st.c, Math.max(...st.w) + 0.5] as [number, number, number]);
	return [
		{ stations: fin, closed: false, form: archForm, discs: discs(fin).filter(([x, z]) => Math.abs((x - ARCH.x) * fx + (z - ARCH.z) * fz) > ARCH.half + 1) },
		{ stations: ring, closed: true, form: hongForm, discs: [...discs(ring), [HONG.x, HONG.z, HONG.r - HONG.wIn + 0.5]] },
	];
};

/** Every tower of the sea, where it stands: the landmarks placed by hand, then clusters filled in, then stacks among them. */
const layout = (): Placed[] => {
	const placed: Placed[] = [];
	const unique = (kind: Kind, seed: number, x: number, z: number, turn: number, over: Partial<Shape> = {}, form: Partial<Form> = {}) => {
		const base = shapeOf(kind, seed);
		const shape = { ...base, ...over, form: { ...base.form, ...form } };
		placed.push({ x, z, shape, turn, s: 1, sy: 1, reach: shape.r * shape.stretch + shape.form.skirt * 0.3 });
	};
	// The Sentinel: the tallest, a giant with a lower twin shouldered against it.
	unique("giant", 601, -66, -72, 0.5, { h: 25, r: 7.2 });
	unique("pillar", 602, -57.5, -79.5, 1.9, { h: 15.5, r: 5.2, stretch: 1.25 });
	// The Anvil: a broad massif with room on top for a wood, and the bay the village would lie in behind it.
	unique("massif", 603, 98, 40, 0.35, { r: 9, stretch: 1.75, h: 11.5 });
	unique("massif", 604, 150, 58, 2.1, { r: 6.5, stretch: 1.5, h: 9 });
	unique("pillar", 605, 146, 104, 0.6, { r: 4.6, h: 13 });
	unique("massif", 606, 112, 108, 1.2, { r: 6, stretch: 1.6, h: 8.5 });
	// The fighting cocks: two leaning fins face to face across a narrow gut.
	unique("fin", 607, 28, -112, 0.25, { r: 2.1, stretch: 2.6, h: 10.5 }, { lean: [1.6, 0.4] });
	unique("fin", 608, 36.5, -109, 0.05, { r: 1.9, stretch: 2.5, h: 9.5 }, { lean: [-1.5, -0.2] });
	// Two more giants to steer by, far apart.
	unique("giant", 609, 150, -64, 2.4, { h: 19.5, r: 6.4 });
	unique("giant", 610, -148, 66, 1.1, { h: 18, r: 6 });
	// The rest in clusters: kinds modelled a few times each and stamped, turned and scaled.
	const variants: Record<Kind, Shape[]> = { giant: [], pillar: [], massif: [], fin: [], dome: [], stack: [] };
	const counts: Record<Kind, number> = { giant: 0, pillar: 6, massif: 3, fin: 4, dome: 5, stack: 6 };
	for (const kind of Object.keys(counts) as Kind[]) for (let v = 0; v < counts[kind]; v++) variants[kind].push(shapeOf(kind, 700 + v * 13 + kind.length * 101));
	const random = mulberry(613);
	const fits = (x: number, z: number, reach: number, gap: number) =>
		Math.hypot(x, z) > 42 + reach &&
		Math.hypot(x, z) < 186 - reach &&
		// A gap below 0 shoulders one tower into another, as twin peaks and massifs of several summits are.
		placed.every((other) => Math.hypot(x - other.x, z - other.z) > (gap < 0 ? Math.max(reach, other.reach) * 0.75 : reach + other.reach + gap)) &&
		(gap >= 0 || placed.some((other) => Math.hypot(x - other.x, z - other.z) < reach + other.reach - 1)) &&
		Math.hypot(x - HONG.x, z - HONG.z) > HONG.r + HONG.wOut + reach + gap + 2 &&
		Math.hypot(x - ARCH.x, z - ARCH.z) > ARCH.long / 2 + reach + gap &&
		Math.hypot(x - BAY.x, z - BAY.z) > 13 + reach &&
		KARST_SANDS.every((sand) => Math.hypot(x - sand.x, z - sand.z) > sand.r * 1.2 + reach + gap);
	const stamp = (kind: Kind, x: number, z: number, gap: number) => {
		const shape = variants[kind][Math.floor(random() * variants[kind].length)] as Shape;
		const s = 0.8 + 0.45 * random();
		const reach = shape.r * shape.stretch * s + shape.form.skirt * 0.3;
		if (!fits(x, z, reach, gap)) return false;
		placed.push({ x, z, shape, turn: random() * TAU, s, sy: 0.88 + 0.3 * random(), reach });
		return true;
	};
	const CLUSTERS: readonly (readonly [number, number, number, number])[] = [
		[-112, -20, 30, 11],
		[-22, -146, 26, 9],
		[150, -58, 30, 10],
		[-142, 74, 28, 9],
		[42, 146, 26, 8],
		[-104, -122, 24, 8],
		[96, -128, 24, 7],
		[66, 80, 18, 6],
		[-70, 40, 16, 5],
		[-166, -60, 18, 5],
		[160, 20, 16, 5],
		[-92, -56, 14, 5],
		[-26, -98, 12, 4],
	];
	const kinds: readonly (readonly [Kind, number])[] = [
		["pillar", 0.26],
		["dome", 0.3],
		["massif", 0.16],
		["fin", 0.1],
		["stack", 0.18],
	];
	const pick = () => {
		let p = random();
		for (const [kind, w] of kinds) if ((p -= w) < 0) return kind;
		return "pillar";
	};
	for (const [cx, cz, cr, want] of CLUSTERS) {
		let got = 0;
		for (let n = 0; n < 400 && got < want; n++) {
			const [a, d] = [random() * TAU, Math.sqrt(random()) * cr];
			// Channels between them a boat's width or two across; now and then one shouldered into the next.
			if (stamp(pick(), cx + d * Math.cos(a), cz + d * Math.sin(a), random() < 0.22 ? -1 : 1.6 + 3 * random())) got++;
		}
	}
	// Far out, towers standing one behind another into the haze: the sea's edge is a wall of them.
	for (let n = 0, got = 0; n < 1400 && got < 16; n++) {
		const [a, d] = [random() * TAU, 150 + random() * 34];
		if (stamp(random() < 0.6 ? "pillar" : random() < 0.5 ? "dome" : "massif", d * Math.cos(a), d * Math.sin(a), random() < 0.3 ? -1 : 1 + 2.5 * random())) got++;
	}
	// Small stacks: at the edges of the clusters, and a few alone in open water.
	for (let n = 0, got = 0; n < 900 && got < 22; n++) {
		const [a, d] = [random() * TAU, 46 + random() * 138];
		const [x, z] = [d * Math.cos(a), d * Math.sin(a)];
		const near = placed.some((other) => Math.hypot(x - other.x, z - other.z) < other.reach + 9);
		if ((near || random() < 0.25) && stamp("stack", x, z, 1.6)) got++;
	}
	return placed;
};

const PLACED = layout();
const RIDGES = ridges();
/** What keeps pontoons off, by cells of the sea: discs [x, z, r]. */
const DISCS: [number, number, number][] = [...PLACED.map((t) => [t.x, t.z, t.reach + 0.6] as [number, number, number]), ...RIDGES.flatMap((ridge) => ridge.discs)];
const CELL = 10;
const FILED = new Map<number, [number, number, number][]>();
for (const disc of DISCS) {
	for (let x = Math.floor((disc[0] - disc[2] - 4) / CELL); x <= Math.floor((disc[0] + disc[2] + 4) / CELL); x++) {
		for (let z = Math.floor((disc[1] - disc[2] - 4) / CELL); z <= Math.floor((disc[1] + disc[2] + 4) / CELL); z++) {
			const key = (x + 512) * 1024 + z + 512;
			const list = FILED.get(key);
			if (list) list.push(disc);
			else FILED.set(key, [disc]);
		}
	}
}
const discsAt = (x: number, z: number) => FILED.get((Math.floor(x / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512) ?? [];
/** Whether a point of the sea (its own metres) is too near a tower or a ridge for a pontoon, `room` to spare. */
export const karstBlocked = (x: number, z: number, room = 1.5) => discsAt(x, z).some(([dx, dz, r]) => Math.hypot(x - dx, z - dz) < r + room);
/** How much of the floor at a point is rock fallen from the towers: 1 at a foot, going to 0 a few metres out. */
export const karstFooting = (x: number, z: number) => discsAt(x, z).reduce((most, [dx, dz, r]) => Math.max(most, 1 - smoothstep(r - 0.5, r + 3.5, Math.hypot(x - dx, z - dz))), 0);
/** A way to steer: from a point well outside, through an opening, to a point beyond it, in the sea's own metres; `room` is how far round `to` counts as arrived. */
export interface Way {
	name: string;
	from: readonly [number, number];
	through: readonly [number, number];
	to: readonly [number, number];
	room: number;
}
/** The ways through the arch and into the hong, and the way in under the Anvil's overhang (from the tower's axis outward), for tests and for anything that steers. */
export const karstWays = (): Way[] => {
	const { ux, uz } = archAxis();
	const out = HONG.r + HONG.wOut + 8;
	const anvil = PLACED.find((t) => t.x === 98 && t.z === 40) as Placed;
	const a = Math.atan2(-anvil.z, -anvil.x);
	return [
		{ name: "arch", from: [ARCH.x + ux * 14, ARCH.z + uz * 14], through: [ARCH.x, ARCH.z], to: [ARCH.x - ux * 14, ARCH.z - uz * 14], room: 4 },
		{ name: "hong", from: [HONG.x + out * Math.cos(hongGate), HONG.z + out * Math.sin(hongGate)], through: [HONG.x + hongR(hongGate) * Math.cos(hongGate), HONG.z + hongR(hongGate) * Math.sin(hongGate)], to: [HONG.x, HONG.z], room: hongR(hongGate) - HONG.wIn - 1.5 },
		{ name: "overhang", from: [anvil.x, anvil.z], through: [anvil.x + 30 * Math.cos(a), anvil.z + 30 * Math.sin(a)], to: [anvil.x + 30 * Math.cos(a), anvil.z + 30 * Math.sin(a)], room: 0 },
	];
};
export const KARST_MARKS: readonly KarstMark[] = [
	{ kind: "landmark", label: "The Sentinel", x: -66, z: -72, r: 10 },
	{ kind: "landmark", label: "The arch", x: ARCH.x, z: ARCH.z, r: 6 },
	{ kind: "landmark", label: "The hidden lagoon", x: HONG.x, z: HONG.z, r: HONG.r },
	{ kind: "landmark", label: "The fighting cocks", x: 32, z: -110, r: 6 },
	{ kind: "village", label: "Sheltered bay", x: BAY.x, z: BAY.z, r: 9 },
];

// ── The look of the rock ─────────────────────────────────────────────────────────────────────
/** The rock's own place in the sea (its land's frame, not the world's), for its grain to be read from: it does not swim as the world drifts. */
export const KARST_VERTEX = STILL.replace("varying vec3 vTint;", "varying vec3 vTint;\nvarying vec3 vLocal;").replace("vTint = aTint;", "vTint = aTint;\n\tvLocal = position;");
/**
 * The land's fragment shader with the limestone's own grain drawn into whatever is marked as rock (`ROCK`): rounded
 * lumps with sharp creases between the crags, the flutes the rain has cut down its faces, a step at some of the beds it
 * was laid down in (lying a little aslant), and a fine grit close to. All of them bend the light (the normal is bent by
 * how fast the relief changes across the screen), and the hollows are darker. Over that, the stains: the beds a shade
 * apart, long black and rust streaks down from the tops, the rock dark and wet at the water, and moss wherever the
 * relief turns up level enough. The grain goes as the rock is seen further off, where it would only shimmer, and the
 * stains further off still; soil (anything green) takes the lumps and nothing else.
 */
export const KARST_FRAGMENT = FRAGMENT.replace(/vTint/g, "tint")
	.replace("varying vec3 tint;", "varying vec3 vTint;\nvarying vec3 vLocal;")
	// The shadow is looked up off the face as it is built, not as it is lit: a smoothed or bent normal would have the
	// face shadow itself in bands.
	.replace("float lit = sunlit(vWorld, N);", "vec3 built = normalize(cross(dFdx(vWorld), dFdy(vWorld)));\n\tfloat lit = sunlit(vWorld, dot(built, vNormal) < 0. ? -built : built);")
	.replace(
		"void main() {\n\tvec3 N = normalize(vNormal);",
		`float hash31(vec3 p) {
	p = fract(p * .1031);
	p += dot(p, p.zyx + 31.32);
	return fract((p.x + p.y) * p.z);
}
float vnoise3(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	vec3 u = f * f * (3. - 2. * f);
	vec2 e = vec2(1., 0.);
	return mix(
		mix(mix(hash31(i), hash31(i + e.xyy), u.x), mix(hash31(i + e.yxy), hash31(i + e.xxy), u.x), u.y),
		mix(mix(hash31(i + e.yyx), hash31(i + e.xyx), u.x), mix(hash31(i + e.yxx), hash31(i + e.xxx), u.x), u.y),
		u.z);
}

void main() {
	vec3 N = normalize(vNormal);
	vec3 tint = vTint;
	float rock = step(${(ROCK / 2).toFixed(1)}, tint.g);
	tint.g -= ${ROCK.toFixed(1)} * rock;
	vec3 p = vLocal;
	float far = length(cameraPosition - vWorld);
	// Bare rock, not soil or leaves: the green the paint has over its red and blue.
	float bare = rock * (1. - smoothstep(.05, .14, tint.g - .5 * (tint.r + tint.b)));
	float near = rock * (1. - smoothstep(30., 110., far));
	float fine = 1. - smoothstep(6., 26., far);
	// The relief, 0 to about 1: rounded lumps, sharp creases between crags, the flutes the rain cuts down the faces, a
	// step at some of the beds, the grit.
	float bed = p.y * .8 + 1.8 * vnoise3(p * vec3(.06, .02, .06)) + .5 * vnoise3(p * .35 + 4.);
	float parting = 1. - step(.6, hash31(vec3(floor(bed), 3., 7.))) * smoothstep(.7, .9, fract(bed)) * smoothstep(1., .94, fract(bed)) * fine;
	float flute = .65 * (1. - abs(2. * vnoise3(vec3(p.x * 1.7, p.y * .16, p.z * 1.7)) - 1.)) + .35 * (1. - abs(2. * vnoise3(vec3(p.x * 3.9, p.y * .3, p.z * 3.9) + 5.) - 1.));
	float lump = vnoise3(p * .7 + 7.);
	float crag = abs(2. * vnoise3(vec3(p.x * 1.1, p.y * .45, p.z * 1.1) - 3.) - 1.);
	float grit = vnoise3(p * 6.) * fine;
	float h = mix(.5, .32 * lump + .26 * crag + .3 * flute + .07 * parting + .08 * grit, bare) + .4 * (1. - bare) * lump;
	vec3 dpx = dFdx(p);
	vec3 dpy = dFdy(p);
	vec3 r1 = cross(dpy, N);
	vec3 r2 = cross(N, dpx);
	float det = dot(dpx, r1);
	vec3 slope = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
	// Held to a tilt the eye can take: a face seen edge on (where the screen's steps are long) is left nearly as it is.
	vec3 tilt = -.4 * slope / max(abs(det), 1e-12);
	tilt *= min(1., .8 / max(length(tilt), 1e-6));
	N = normalize(N + tilt * near * smoothstep(.06, .3, abs(dot(N, normalize(cameraPosition - vWorld)))));
	// The stains: the beds a shade apart, black streaks down from the tops broken into runnels, rust, the creases darker.
	float stains = rock * (1. - smoothstep(120., 260., far)) * step(-.55, p.y);
	tint *= mix(1., .92 + .14 * hash31(vec3(floor(bed), 5., 1.)), bare);
	float black = smoothstep(.5, .7, vnoise3(vec3(p.x * 1.1, p.y * .05, p.z * 1.1) + 11.)) * (.45 + .55 * smoothstep(.3, .7, vnoise3(vec3(p.x * 2.6, p.y * .12, p.z * 2.6)))) * smoothstep(.6, 3., p.y);
	tint = mix(tint, tint * vec3(.36, .39, .38), .8 * black * bare * stains);
	float rust = smoothstep(.6, .84, vnoise3(vec3(p.x * .55, p.y * .03, p.z * .55) - 5.)) * smoothstep(1.5, 4., p.y);
	tint = mix(tint, tint * vec3(1.18, .9, .64), .65 * rust * bare * stains * (1. - black));
	tint *= 1. - near * bare * (.22 * (1. - smoothstep(0., .22, crag)) * smoothstep(.35, .65, lump) * (1. - smoothstep(15., 45., far)) + .4 * (1. - smoothstep(.3, .62, h)));
	// Wet at the water, the spray's reach ragged; and moss where the relief turns up to the sky.
	float wet = (1. - smoothstep(-.3, .4 + .9 * lump, p.y)) * stains;
	tint = mix(tint, tint * vec3(.5, .56, .5), wet * bare);
	float moss = smoothstep(.55, .8, N.y) * smoothstep(.38, .62, vnoise3(p * 1.6 + 3.)) * smoothstep(.8, 1.6, p.y) * bare * stains;
	tint = mix(tint, vec3(.25, .37, .15) * (.75 + .5 * grit), .85 * moss);`,
	);

// ── Building it ──────────────────────────────────────────────────────────────────────────────
/** A rough block of fallen rock, a unit across, its foot at 0. */
const blockModel = (seed: number): Proto => {
	const g = new THREE.BoxGeometry(1, 0.8, 0.9).toNonIndexed();
	const at = g.getAttribute("position");
	for (let i = 0; i < at.count; i++) {
		const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
		const k = 1 + 0.5 * (hash(Math.round(x * 9), Math.round(y * 9) + seed, Math.round(z * 9)) - 0.5);
		at.setXYZ(i, x * k, (y + 0.4) * k, z * k);
	}
	const b = new Batch();
	for (let i = 0; i < at.count; i += 3) {
		const p = (n: number): Xyz => [at.getX(n), at.getY(n), at.getZ(n)];
		const [a, c, d] = [p(i), p(i + 1), p(i + 2)];
		const top = (a[1] + c[1] + d[1]) / 3 > 0.6;
		b.tri(a, c, d, top ? mix(BLOCK, MOSS, 0.3) : shade(BLOCK, 0.85 + 0.25 * hash(i, seed)));
	}
	return protoOf(b);
};

/** A mist bank: soft flattened lumps lying along a channel. Density in the tint's red. */
const mistBank = (out: { position: number[]; normal: number[]; tint: number[] }, x: number, z: number, long: number, wide: number, tall: number, turn: number, seed: number) => {
	const lumps = Math.round(long / 4) + 2;
	for (let n = 0; n < lumps; n++) {
		const t = (n / (lumps - 1) - 0.5) * long;
		const g = new THREE.IcosahedronGeometry(1, 1);
		const [sx, sy, sz] = [long / lumps * (1.4 + 0.6 * hash(n, seed)), tall * (0.6 + 0.6 * hash(seed, n)), wide * (0.6 + 0.5 * hash(n, seed, 2))];
		g.scale(sx, sy, sz).rotateY(turn).translate(x + t * Math.cos(turn) + (hash(n, 3, seed) - 0.5) * wide * 0.5, 0.25 + sy * 0.35, z - t * Math.sin(turn));
		const pos = g.getAttribute("position");
		const nor = g.getAttribute("normal");
		const dense = 0.6 + 0.4 * Math.sin(Math.PI * (n + 0.5) / lumps);
		for (let i = 0; i < pos.count; i++) {
			out.position.push(pos.getX(i), pos.getY(i), pos.getZ(i));
			out.normal.push(nor.getX(i), nor.getY(i), nor.getZ(i));
			out.tint.push(dense, 0, 0);
		}
	}
};

/** A swiftlet, nose along +x, about five times life so a flock reads as specks over a top: a dark crescent. Wings marked for flapping. */
const swiftlet = (): { position: number[]; wing: number[]; tint: number[] } => {
	const [position, wing, tint] = [[] as number[], [] as number[], [] as number[]];
	const DARK: Rgb = [0.12, 0.12, 0.14];
	const PALE: Rgb = [0.42, 0.4, 0.38];
	const tri = (a: Xyz, b: Xyz, c: Xyz, wa: number, wb: number, wc: number, col: Rgb) => {
		position.push(...a, ...b, ...c);
		wing.push(wa, wb, wc);
		tint.push(...col, ...col, ...col);
	};
	tri([0.05, 0, 0], [-0.03, 0.008, 0.012], [-0.03, 0.008, -0.012], 0, 0, 0, DARK);
	tri([0.05, 0, 0], [-0.03, -0.006, -0.012], [-0.03, -0.006, 0.012], 0, 0, 0, PALE);
	tri([-0.03, 0.008, 0], [-0.06, 0, 0.015], [-0.06, 0, -0.015], 0, 0, 0, DARK);
	for (const side of [1, -1]) {
		tri([0.02, 0.004, 0.01 * side], [-0.01, 0.004, 0.012 * side], [-0.035, 0.01, 0.075 * side], 0, 0, 1, DARK);
		tri([0.02, 0.004, 0.01 * side], [-0.035, 0.01, 0.075 * side], [-0.07, 0.012, 0.13 * side], 0, 1, 1, DARK);
	}
	return { position, wing, tint };
};

/**
 * Birds round the tops: each bird's corners go round a ring's middle with the clock (see scenery.ts's flock shader):
 * `aRing` is the middle (x, z), the turn in radians a second (its sign the way round), and a phase.
 */
const flocks = (rings: readonly (readonly [number, number, number, number, number, number])[]) => {
	const [position, normal, tint, ringAt, wingAt] = [[] as number[], [] as number[], [] as number[], [] as number[], [] as number[]];
	const swift = swiftlet();
	const made = gull(true);
	const seagull = made.index ? made.toNonIndexed() : made;
	const gp = seagull.getAttribute("position");
	const gt = seagull.getAttribute("aTint");
	rings.forEach(([cx, cy, cz, r, birds, kind], n) => {
		const speed = (kind ? 0.22 : 0.55 + 0.25 * hash(n, 1)) * (n % 2 ? 1 : -1);
		for (let b = 0; b < birds; b++) {
			const a = (b / birds) * TAU + hash(n, b) * 0.8;
			const rad = r * (0.7 + 0.5 * hash(b, n));
			const y = cy + (hash(n, b, 3) - 0.5) * (kind ? 1 : 2.5);
			const m = new THREE.Matrix4().compose(new THREE.Vector3(cx + rad * Math.cos(a), y, cz + rad * Math.sin(a)), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sign(speed) * (kind ? 0.35 : 0.5), -(a + Math.sign(speed) * (Math.PI / 2)), 0, "YXZ")), new THREE.Vector3(1, 1, 1).multiplyScalar(kind ? 1.6 : 1));
			const src = kind ? { position: Array.from(gp.array as Float32Array), wing: Array.from({ length: gp.count }, (_, i) => clamp(Math.abs(gp.getZ(i)) / 0.16)), tint: Array.from(gt.array as Float32Array) } : swift;
			const v = new THREE.Vector3();
			const tris = src.position.length / 9;
			for (let t = 0; t < tris; t++) {
				const corners = [0, 1, 2].map((k) => v.set(src.position[t * 9 + k * 3]!, src.position[t * 9 + k * 3 + 1]!, src.position[t * 9 + k * 3 + 2]!).applyMatrix4(m).toArray());
				const [p0, p1, p2] = corners as unknown as [Xyz, Xyz, Xyz];
				const nrm = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).cross(new THREE.Vector3(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2])).normalize();
				for (let k = 0; k < 3; k++) {
					position.push(...(corners[k] as Xyz));
					normal.push(nrm.x, nrm.y, nrm.z);
					tint.push(src.tint[t * 9 + k * 3]!, src.tint[t * 9 + k * 3 + 1]!, src.tint[t * 9 + k * 3 + 2]!);
					ringAt.push(cx, cz, speed, a + b);
					wingAt.push(src.wing[t * 3 + k]!);
				}
			}
		}
	});
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
	g.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
	g.setAttribute("aRing", new THREE.Float32BufferAttribute(ringAt, 4));
	g.setAttribute("aWing", new THREE.Float32BufferAttribute(wingAt, 1));
	return g;
};

export interface Karst {
	chunks: Batch[];
	under: Batch[];
	marks: readonly KarstMark[];
	mist: THREE.BufferGeometry;
	flock: THREE.BufferGeometry;
	/** What the triangles went on: rock above and under the water, plants, fallen blocks; and how many towers and models. */
	tally: Record<string, number>;
}

/** Builds the Stone Forest. `walk` and `roof` take faces in the sea's own metres; `floor` is the seabed's depth at a point. */
export const buildKarst = (walk: (a: Xyz, b: Xyz, c: Xyz) => void, roof: (a: Xyz, b: Xyz, c: Xyz) => void, floor: (x: number, z: number) => number): Karst => {
	const SECTORS = 8;
	const chunks = Array.from({ length: SECTORS }, () => new Batch());
	const unders = Array.from({ length: 4 }, () => new Batch());
	const sectorOf = (x: number, z: number) => Math.floor(((Math.atan2(z, x) + Math.PI) / TAU) * SECTORS) % SECTORS;
	const models = new Map<Shape, Model>();
	const blocks = [0, 1, 2].map(blockModel);
	const [matrix, turnTo, scaleTo, moveTo, UP] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
	const v = new THREE.Vector3();
	const faces = (flat: ArrayLike<number>, m: THREE.Matrix4, to: (a: Xyz, b: Xyz, c: Xyz) => void) => {
		for (let i = 0; i + 8 < flat.length; i += 9) {
			const p = (o: number): Xyz => v.set(flat[i + o]!, flat[i + o + 1]!, flat[i + o + 2]!).applyMatrix4(m).toArray();
			to(p(0), p(3), p(6));
		}
	};
	/**
	 * Jungle on the ground a piece of karst gives it: a canopy of crowns packed close over its top and spilling over the
	 * shoulders, a tall tree standing out of it here and there, and thicket and fern along the ledges.
	 */
	const plant = (batch: Batch, spots: ArrayLike<number>, m: THREE.Matrix4, form: Form, seed: number) => {
		const turn = new THREE.Matrix3().setFromMatrix4(m);
		const out = new THREE.Vector3();
		for (let i = 0; i + 6 < spots.length; i += 7) {
			const [ny, area] = [spots[i + 4]!, spots[i + 6]!];
			const [k, roll] = [hash(i, seed), hash(seed, i)];
			const level = ny > form.soil;
			const ledge = area < 0.35;
			// The canopy's own crowns are the top's lumps: these stand out of it here and there, spill over the shoulders, and hold on the ledges.
			if (roll > Math.min(1, area * (level ? 0.14 : 0.12)) * form.green || (ledge && ny < 0.7 && k > 0.4) || (!level && !ledge && ny < 0.4)) continue;
			v.set(spots[i]!, spots[i + 1]!, spots[i + 2]!).applyMatrix4(m);
			out.set(spots[i + 3]!, 0, spots[i + 5]!).applyMatrix3(turn);
			const tone = mix(CANOPY[Math.floor(k * CANOPY.length)] as Rgb, [0.3, 0.5, 0.2], 0.3 * hash(k, i));
			if (level && !ledge && k > 0.93) batch.put(flora("jungleCrown", i), v.x, v.y - 0.1, v.z, k * 40, 1.4 + 1 * hash(k, i), undefined, 0.75 + 0.3 * hash(i, k));
			else {
				// A crown: a lump of leaves pressed into the slope it grows on, small on a ledge, two units across on a top.
				const s = ledge ? 1.2 + 1.2 * hash(k, i) : 3.4 + 2.6 * hash(k, i);
				const r = 0.18 * s;
				const into = r * (ledge ? 0.9 : level ? 0.45 : 0.75);
				// On a top they stand up out of it, so that its skyline is the canopy's.
				batch.put(flora(ledge && k > 0.6 ? "fern" : "thicket", i), v.x - out.x * into, v.y - r * (level ? 0.15 : 0.5 + 0.4 * (1 - ny)), v.z - out.z * into, k * 40, s, s * (0.75 + 0.4 * hash(i, 3)), tone);
			}
		}
	};
	/** Fallen blocks round a foot: lying on the rubble under the water, and a few breaking the surface. */
	const rubble = (above: Batch, under: Batch, x: number, z: number, foot: number, size: number, seed: number, stretch = 1, turn = 0) => {
		const count = Math.round(3 + foot * 1.1);
		for (let n = 0; n < count; n++) {
			const a = hash(n, seed) * TAU;
			// A long tower's foot is further out along its length: three's turn about the upright takes +x to -turn.
			const e = 1 / Math.sqrt((Math.cos(a + turn) / stretch) ** 2 + Math.sin(a + turn) ** 2);
			// Half lie against the foot, fallen where they came down; the rest further out on the rubble.
			const out = foot * e + (n % 2 ? 0.2 + 0.8 * hash(seed, n) : 0.8 + hash(seed, n) * (1.6 + foot * 0.3));
			const [bx, bz] = [x + out * Math.cos(a), z + out * Math.sin(a)];
			const s = size * (0.35 + 0.9 * hash(n, seed, 4) ** 2);
			const dry = n % 5 === 0 && out < foot + 1.6;
			const y = dry ? -0.35 : Math.max(floor(bx, bz), -2 - 2.5 * hash(n, 6, seed)) - 0.2;
			(dry ? above : under).put(blocks[n % 3] as Proto, bx, y, bz, a * 3, s, s * (dry ? 0.9 : 0.7), dry ? 1 : [0.7, 0.85, 0.78]);
			if (dry) {
				const top = y + s * 0.72;
				for (let k = 0; k < 6; k++) {
					const [a0, a1] = [(k / 6) * TAU, ((k + 1) / 6) * TAU];
					walk([bx, top, bz], [bx + 0.4 * s * Math.cos(a0), top, bz + 0.4 * s * Math.sin(a0)], [bx + 0.4 * s * Math.cos(a1), top, bz + 0.4 * s * Math.sin(a1)]);
				}
			}
		}
	};
	const tops: [number, number, number, number][] = [];
	const tally: Record<string, number> = { towers: PLACED.length, models: 0, rock: 0, under: 0, plants: 0, blocks: 0, ridges: 0 };
	const sum = (list: readonly Batch[]) => list.reduce((n, b) => n + b.triangles, 0);
	for (const [n, t] of PLACED.entries()) {
		let made = models.get(t.shape);
		if (!made) models.set(t.shape, (made = model(t.shape)));
		const sector = sectorOf(t.x, t.z);
		const [above, under] = [chunks[sector] as Batch, unders[sector >> 1] as Batch];
		matrix.compose(moveTo.set(t.x, 0, t.z), turnTo.setFromAxisAngle(UP, t.turn), scaleTo.set(t.s, t.sy, t.s));
		above.add(made.above, matrix);
		under.add(made.under, matrix);
		tally.rock! += made.above.position.length / 9;
		tally.under! += made.under.position.length / 9;
		faces(made.walk, matrix, walk);
		faces(made.roof, matrix, roof);
		let before = sum([above]);
		plant(above, made.spots, matrix, t.shape.form, n * 31 + 7);
		tally.plants! += sum([above]) - before;
		before = sum([above, under]);
		rubble(above, under, t.x, t.z, t.shape.r * t.s * 0.95, clamp(t.shape.r * t.s * 0.32, 0.4, 2), n * 17 + 3, t.shape.stretch, t.turn);
		tally.blocks! += sum([above, under]) - before;
		if (t.shape.h * t.sy > 9) tops.push([t.x, t.shape.h * t.sy, t.z, t.shape.r * t.s]);
	}
	for (const [n, ridge] of RIDGES.entries()) {
		const made = blank();
		sweep(ridge.form, ridge.stations, ridge.closed, 2, made);
		const mid = ridge.stations[Math.floor(ridge.stations.length / 2)] as Station;
		const sector = sectorOf(ridge.closed ? HONG.x : mid.x, ridge.closed ? HONG.z : mid.z);
		const id = new THREE.Matrix4();
		const rock = smoothRock(made);
		(chunks[sector] as Batch).add(rock.above, id);
		(unders[sector >> 1] as Batch).add(rock.under, id);
		faces(made.walk, id, walk);
		faces(made.roof, id, roof);
		plant(chunks[sector] as Batch, made.spots, id, ridge.form, 900 + n);
		for (const [i, st] of ridge.stations.entries()) if (i % 9 === 0 && st.gate === null) rubble(chunks[sector] as Batch, unders[sector >> 1] as Batch, st.x + st.nx * (st.w[1] - 0.5), st.z + st.nz * (st.w[1] - 0.5), 0.6, 1, n * 97 + i);
		tops.push([mid.x, mid.crest, mid.z, 4]);
	}
	// The hong's lagoon: a shallow floor of pale mud and sand, still water over it.
	const bowl = chunks[sectorOf(HONG.x, HONG.z)] as Batch;
	const inner = HONG.r - HONG.wIn + 0.5;
	const lagoonAt = (d: number, a: number): Xyz => [HONG.x + d * inner * Math.cos(a), -2.4 + 1.3 * d ** 2 + 0.2 * noise(a * 3, d * 4, 5), HONG.z + d * inner * Math.sin(a)];
	for (let i = 0; i < 4; i++) {
		for (let j = 0; j < 28; j++) {
			const [a0, a1, d0, d1] = [(j / 28) * TAU, ((j + 1) / 28) * TAU, i / 4, (i + 1) / 4];
			const paint = mix([0.62, 0.66, 0.5], [0.42, 0.5, 0.36], hash(i, j));
			const [p, q, r, s] = [lagoonAt(d0, a0), lagoonAt(d1, a0), lagoonAt(d1, a1), lagoonAt(d0, a1)];
			bowl.tri(p, q, r, paint, true);
			bowl.tri(p, r, s, paint, true);
			walk(p, q, r);
			walk(p, r, s);
		}
	}
	// Mist lying in the channels: between near neighbours, along the gap.
	const mist = { position: [] as number[], normal: [] as number[], tint: [] as number[] };
	const pairs: [number, Placed, Placed][] = [];
	for (const [i, a] of PLACED.entries()) {
		for (const b of PLACED.slice(i + 1)) {
			const gap = Math.hypot(a.x - b.x, a.z - b.z) - a.reach - b.reach;
			// Those nearest the middle of the sea first, where they are seen.
			if (gap > 1.5 && gap < 9 && a.shape.h > 5 && b.shape.h > 5) pairs.push([Math.hypot(a.x + b.x, a.z + b.z) / 2 + 60 * hash(a.x, b.z), a, b]);
		}
	}
	pairs.sort((p, q) => p[0] - q[0]);
	for (const [n, [, a, b]] of pairs.slice(0, 10).entries()) {
		const turn = Math.atan2(b.x - a.x, b.z - a.z);
		const t = a.reach / (a.reach + b.reach);
		mistBank(mist, lerp(a.x, b.x, t), lerp(a.z, b.z, t), 16 + 14 * hash(n, 4), 5 + 3 * hash(n, 5), 1.6 + 1.4 * hash(n, 6), turn, n);
	}
	mistBank(mist, HONG.x, HONG.z, 18, 9, 1.4, 0.7, 41);
	const mistGeometry = new THREE.BufferGeometry();
	mistGeometry.setAttribute("position", new THREE.Float32BufferAttribute(mist.position, 3));
	mistGeometry.setAttribute("normal", new THREE.Float32BufferAttribute(mist.normal, 3));
	mistGeometry.setAttribute("aTint", new THREE.Float32BufferAttribute(mist.tint, 3));
	mistGeometry.computeBoundingSphere();
	// Swiftlets round the tallest tops; a few gulls wheeling wider over the bay and the lagoon.
	const rings = tops
		.sort((p, q) => q[1] - p[1])
		.slice(0, 9)
		.map(([x, y, z, r], n) => [x, y + 1.5 + 2 * hash(n, 2), z, Math.max(2.5, r * 0.8), 6 + Math.round(4 * hash(n, 3)), 0] as const);
	const flock = flocks([...rings, [BAY.x, 7, BAY.z, 9, 3, 1], [HONG.x, 9, HONG.z, 7, 3, 1], [ARCH.x, 11, ARCH.z, 8, 2, 1]]);
	tally.models = models.size;
	tally.ridges = sum([...chunks, ...unders]) - tally.rock! - tally.under! - tally.plants! - tally.blocks!;
	tally.mist = mistGeometry.getAttribute("position").count / 3;
	tally.flock = flock.getAttribute("position").count / 3;
	return { chunks, under: unders, marks: KARST_MARKS, mist: mistGeometry, flock, tally };
};
