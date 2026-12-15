/**
 * The rule-based terrain of a generated sea: one height field for land and seabed alike, made from a `TerrainSpec`
 * and nothing hand-placed. No three.js here: `createField(spec).sample(x, z)` is plain arithmetic, deterministic
 * from the seed, and cheap enough to call for every vertex of a sea and every rule of `place.ts`.
 *
 * The rules (docs/terrain.md has the why, taken from the bespoke land in scenery.ts and karst.ts):
 * - Islands: a few per sea from `land`, each a stretched, turned, domain-warped disc whose coast wanders by fbm.
 *   `e` is how far inland a point is (units); everything is a profile of `e` plus noise.
 * - Land: a beach berm, then a dome with a ridged spine, eroded bumps (fbm damped where it is already steep),
 *   terraces on high ground and cliffs where `rugged` is high and the coast noise says so.
 * - Karst: towers by rule on a jittered grid when `rugged` is high: superellipse caps, sheer walls, ledges.
 * - Shore and seabed: a beach face, a reef flat and crest with passes in warm water, a lagoon behind a barrier reef,
 *   a shelf, a drop-off to the open seabed at `spec.depth`, with channels, ripples and the odd trench.
 */
import type { Ground, Sample, Terrain, TerrainSpec } from "./types";

// ---------------------------------------------------------------------------------------------------------------
// Noise: integer-hashed value noise, with derivatives for the eroded fbm. No allocation per call.

const hashInt = (ix: number, iz: number, seed: number) => {
	let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1440662683);
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return h ^ (h >>> 16);
};
/** A hash of a lattice point in -1..1. */
const lattice = (ix: number, iz: number, seed: number) => (hashInt(ix, iz, seed) & 0xffff) / 32767.5 - 1;
/** A hash of a lattice point in 0..1. */
const unit = (ix: number, iz: number, seed: number) => (hashInt(ix, iz, seed) & 0xffffff) / 16777216;

/** Value noise in -1..1. */
const noise = (x: number, z: number, seed: number) => {
	const ix = Math.floor(x);
	const iz = Math.floor(z);
	const fx = x - ix;
	const fz = z - iz;
	const u = fx * fx * (3 - 2 * fx);
	const w = fz * fz * (3 - 2 * fz);
	const a = lattice(ix, iz, seed);
	const b = lattice(ix + 1, iz, seed);
	const c = lattice(ix, iz + 1, seed);
	const d = lattice(ix + 1, iz + 1, seed);
	return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
};

let DX = 0;
let DZ = 0;
/** Value noise in -1..1 that leaves its gradient in DX, DZ. */
const noised = (x: number, z: number, seed: number) => {
	const ix = Math.floor(x);
	const iz = Math.floor(z);
	const fx = x - ix;
	const fz = z - iz;
	const u = fx * fx * (3 - 2 * fx);
	const w = fz * fz * (3 - 2 * fz);
	const du = 6 * fx * (1 - fx);
	const dw = 6 * fz * (1 - fz);
	const a = lattice(ix, iz, seed);
	const b = lattice(ix + 1, iz, seed);
	const c = lattice(ix, iz + 1, seed);
	const d = lattice(ix + 1, iz + 1, seed);
	const k = a - b - c + d;
	DX = du * (b - a + k * w);
	DZ = dw * (c - a + k * u);
	return a + (b - a) * u + (c - a) * w + k * u * w;
};

/** Plain fbm, about -1..1. */
const fbm = (x: number, z: number, seed: number, octaves: number) => {
	let sum = 0;
	let amp = 0.5;
	let norm = 0;
	for (let i = 0; i < octaves; i++) {
		sum += amp * noise(x, z, seed + i * 7919);
		norm += amp;
		amp *= 0.5;
		// Turn each octave a little so the lattice never lines up.
		const nx = x * 1.6 - z * 1.2;
		z = x * 1.2 + z * 1.6;
		x = nx;
	}
	return sum / norm;
};

/** Eroded fbm (after Quilez): each octave is damped by the slope the earlier ones made, so steep flanks stay smooth
 * and the detail gathers on the flats and in the gullies, as water and weather leave it. About -1..1. */
const eroded = (x: number, z: number, seed: number, octaves: number) => {
	let sum = 0;
	let amp = 0.5;
	let norm = 0;
	let gx = 0;
	let gz = 0;
	let scale = 1;
	for (let i = 0; i < octaves; i++) {
		const n = noised(x, z, seed + i * 7919);
		gx += DX * amp * scale;
		gz += DZ * amp * scale;
		sum += (amp * n) / (1 + gx * gx + gz * gz);
		norm += amp;
		amp *= 0.5;
		scale *= 2;
		const nx = x * 1.6 - z * 1.2;
		z = x * 1.2 + z * 1.6;
		x = nx;
	}
	return sum / norm;
};

/** Ridged noise, 0 in the valleys to 1 on the crests. */
const ridged = (x: number, z: number, seed: number) => {
	const n = 1 - Math.abs(noise(x, z, seed));
	const m = 1 - Math.abs(noise(x * 2.1 + 3.7, z * 2.1 - 1.3, seed + 31));
	return (n * n * 0.7 + m * m * 0.3) * 1.0;
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
	const t = clamp01((v - a) / (b - a));
	return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Terraces: snap a height to steps of `step`, with soft risers. */
const terrace = (h: number, step: number, sharp: number) => {
	const k = Math.floor(h / step);
	const f = h / step - k;
	const g = smooth(0.5 - sharp * 0.5, 0.5 + sharp * 0.5, f);
	return (k + g) * step;
};

// ---------------------------------------------------------------------------------------------------------------
// The islands a spec makes.

interface Isle {
	x: number;
	z: number;
	/** Mean reach of the coast from the middle (units). */
	radius: number;
	peak: number;
	/** Turn and stretch of the plan. */
	cos: number;
	sin: number;
	stretch: number;
	seed: number;
	/** Its own share of the sea's ruggedness (cays are gentle, a high island rugged). */
	rugged: number;
}

/** Islands stay within this reach of the sea's middle; the middle itself is kept clear for arriving boats. */
export const FIELD_REACH = 230;
const CLEAR = 26;
const CELL = 64;
const GRID = 16; // cells per side, so the grid covers -512..512
const HALF = (GRID * CELL) / 2;

const makeIsles = (spec: TerrainSpec): Isle[] => {
	const isles: Isle[] = [];
	if (spec.land <= 0) return isles;
	const seed = spec.seed | 0;
	const count = 1 + Math.floor(spec.land * 9);
	let tries = 0;
	let n = 0;
	while (isles.length < count && tries < 400) {
		tries++;
		n++;
		const r0 = unit(n, 1, seed);
		const r1 = unit(n, 2, seed);
		const r2 = unit(n, 3, seed);
		const r3 = unit(n, 4, seed);
		// The first island is the sea's big one; the rest are smaller, and smaller still where the sea is gentle.
		const big = isles.length === 0;
		const radius = big ? 13 + 24 * spec.land * (0.6 + 0.4 * r0) : 5 + (7 + 15 * spec.land) * r0 * r0;
		const a = r1 * Math.PI * 2;
		const d = big ? 40 + 90 * r2 : 30 + (FIELD_REACH - 30 - radius) * Math.sqrt(r2);
		const x = Math.cos(a) * d;
		const z = Math.sin(a) * d;
		if (Math.hypot(x, z) - radius * 1.25 < CLEAR) continue;
		if (Math.hypot(x, z) + radius > FIELD_REACH + 20) continue;
		if (isles.some((o) => Math.hypot(o.x - x, o.z - z) < (o.radius + radius) * 1.15 + 6)) continue;
		const rugged = clamp01(spec.rugged * (0.55 + 0.45 * Math.min(1, radius / 30)) + (r3 - 0.5) * 0.2);
		// Height grows with size and ruggedness: low sandy cays to high volcanic or limestone islands.
		const peak = (0.9 + rugged * (4 + radius * 0.38)) * (0.75 + 0.5 * unit(n, 5, seed));
		const turn = unit(n, 6, seed) * Math.PI;
		isles.push({
			x,
			z,
			radius,
			peak,
			cos: Math.cos(turn),
			sin: Math.sin(turn),
			stretch: 1 + unit(n, 7, seed) * 0.8,
			seed: hashInt(n, 8, seed) & 0xfffff,
			rugged,
		});
	}
	return isles;
};

// ---------------------------------------------------------------------------------------------------------------
// The field.

/** What one height evaluation found out, kept for the sample so it is not worked out twice. */
interface Probe {
	h: number;
	/** Inland distance to the nearest coast (units; negative out to sea). */
	e: number;
	isle: number;
	/** 0 sandy to 1 cliffed coast here. */
	cliff: number;
	/** 0..1 how much this point is reef (flat, crest or bommie). */
	reef: number;
	/** Inside a barrier reef's lagoon. */
	lagoon: number;
	/** Width of the beach band here (units). */
	beach: number;
	/** 0..1 how much a karst tower makes this point. */
	tower: number;
}

export interface FieldTerrain extends Terrain {
	/** The height alone: the cheap call for meshes and solid ground. */
	height(x: number, z: number): number;
}

export const createField = (spec: TerrainSpec): FieldTerrain => {
	const seed = (spec.seed | 0) & 0xfffff;
	const isles = makeIsles(spec);
	const depth = Math.max(2, spec.depth);
	const warm = clamp01(spec.warmth);
	const rugged = clamp01(spec.rugged);
	// Reef grows only in warm water, and more where the spec asks.
	const reefy = clamp01(spec.reef) * smooth(0.42, 0.72, warm);
	// The shelf: shallower and wider where the land is low and the sea warm, as around atolls and cays.
	const shelf = Math.min(depth * 0.6, 2.6 + rugged * 4 + (1 - warm) * 2);
	const shelfOut = 14 + 26 * (1 - rugged) + 12 * reefy;
	const dropSlope = 0.5 + rugged * 1.4 + reefy * 0.8;
	// Towers stand where the sea is rugged and warm-ish limestone: karst as a rule, not a stamp.
	const towery = smooth(0.55, 0.95, rugged);
	const TOWER_CELL = 26;
	// Light falls off faster in cold green water than in clear tropical water.
	const clarity = 3 + 7 * warm;
	// Swell comes from one way per sea; the lee is downwind of each island.
	const windA = unit(1, 99, seed) * Math.PI * 2;
	const windX = Math.cos(windA);
	const windZ = Math.sin(windA);
	// How far out an island still shapes the seabed.
	const reachOut = shelfOut + (depth - shelf) / dropSlope + 30;

	// Which islands can touch each grid cell.
	const cells: number[][] = Array.from({ length: GRID * GRID }, () => []);
	isles.forEach((isle, i) => {
		const reach = isle.radius * isle.stretch * 1.45 + reachOut;
		const x0 = Math.max(0, Math.floor((isle.x - reach + HALF) / CELL));
		const x1 = Math.min(GRID - 1, Math.floor((isle.x + reach + HALF) / CELL));
		const z0 = Math.max(0, Math.floor((isle.z - reach + HALF) / CELL));
		const z1 = Math.min(GRID - 1, Math.floor((isle.z + reach + HALF) / CELL));
		for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) cells[cz * GRID + cx]!.push(i);
	});
	const EMPTY: number[] = [];
	const near = (x: number, z: number) => {
		const cx = Math.floor((x + HALF) / CELL);
		const cz = Math.floor((z + HALF) / CELL);
		if (cx < 0 || cz < 0 || cx >= GRID || cz >= GRID) return EMPTY;
		return cells[cz * GRID + cx]!;
	};

	const probe: Probe = { h: 0, e: -1e9, isle: -1, cliff: 0, reef: 0, lagoon: 0, beach: 0, tower: 0 };

	/** The open seabed: `-depth`, rolled by broad swells, cut by channels and the odd trench, rippled where sandy. */
	const floor = (x: number, z: number, offshore: number) => {
		let h = -depth + fbm(x / 90, z / 90, seed + 11, 3) * depth * 0.18;
		// Channels: the valleys of a ridged field, as currents scour between banks.
		const ch = 1 - Math.abs(noise(x / 70 + 13.1, z / 70 - 7.7, seed + 13));
		h -= smooth(0.86, 0.99, ch) * depth * 0.14;
		// Trenches: rare, long and deep, only well away from the land.
		if (offshore > 40) {
			const t = Math.abs(noise(x / 260 + noise(z / 120, x / 120, seed + 17) * 0.35, z / 260, seed + 19));
			h -= (1 - smooth(0.0, 0.05, t)) * depth * 0.9 * smooth(40, 90, offshore);
		}
		// Sand ripples, crests across the current.
		h += Math.sin((x * 0.8 + z * 0.6) * 2.2 + noise(x / 9, z / 9, seed + 23) * 3) * 0.05;
		return h;
	};

	/** The heights a coast falls through out to sea, `o` units out from the waterline. */
	const seaward = (o: number, x: number, z: number, cliff: number) => {
		// Beach face: shelves gently (0.5 down over 3.5 units out), then steepens; a cliffed coast plunges.
		const gentle = -o * lerp(0.14, 1.1, cliff);
		const steep = -0.5 - (o - 3.5) * lerp(0.55, 1.4, cliff);
		let h = Math.min(gentle, steep);
		// The shelf holds it up, then breaks at its edge to the open floor.
		const edge = shelfOut * (0.8 + 0.45 * noise(x / 55, z / 55, seed + 29));
		const shelfH = -shelf + noise(x / 18, z / 18, seed + 31) * 0.6 - o * 0.04 - Math.max(0, o - edge) * dropSlope;
		if (shelfH > h) h = shelfH;
		const f = floor(x, z, o);
		return h > f ? h : f;
	};

	/** The reef: a lagoon behind a barrier with a flat and a crest, passes where channels run, and a drop-off. */
	const reefed = (o: number, x: number, z: number, base: number) => {
		probe.reef = 0;
		probe.lagoon = 0;
		if (reefy <= 0.01) return base;
		// Width of the lagoon, wider round low islands.
		const lagoonW = reefy * (3 + 16 * (1 - rugged)) * (0.75 + 0.5 * (noise(x / 60, z / 60, seed + 37) * 0.5 + 0.5));
		const crestAt = 4 + lagoonW + 3;
		const flatW = 2.5 + 3 * reefy;
		// Passes: where a channel crosses the reef, the crest is broken.
		const pass = smooth(0.8, 0.95, 1 - Math.abs(noise(x / 40 + 5.3, z / 40 + 2.1, seed + 41)));
		const crestH = -0.22 - pass * 2.2 + noise(x / 3, z / 3, seed + 43) * 0.12;
		// The reef body: a flat that rises seaward to the crest, then the fore-reef drop-off.
		const d = o - crestAt;
		let reef: number;
		if (d < -flatW) reef = crestH - 0.55 - (-flatW - d) * 0.9;
		else if (d < 0) reef = crestH - 0.55 * (-d / flatW);
		else reef = crestH - d * (1.4 + rugged);
		// Spur and groove on the fore reef.
		if (d > 0) reef -= Math.max(0, noise(x / 2.2, z / 2.2, seed + 47)) * Math.min(1, d / 3) * 0.8;
		let h = base;
		// The lagoon floor: sand at a few units down, with bommies standing up off it.
		if (o < crestAt - flatW) {
			const lagoonFloor = -1.2 - 2.6 * reefy + noise(x / 7, z / 7, seed + 53) * 0.35;
			const bommie = smooth(0.62, 0.86, ridged(x / 6, z / 6, seed + 59));
			const lf = lerp(lagoonFloor, -0.55, bommie * reefy);
			h = Math.max(h, lf);
			const inside = smooth(crestAt - flatW, crestAt - flatW - 3, o) * smooth(2, 5, o);
			probe.lagoon = inside * reefy;
			probe.reef = Math.max(probe.reef, bommie * inside);
		}
		if (reef > h) {
			h = reef;
			probe.reef = smooth(-4, -0.8, reef) * (1 - pass * 0.7);
		}
		return h;
	};

	/** The land of one island, `e` units in from its coast. */
	const landward = (e: number, lx: number, lz: number, isle: Isle, cliff: number, beachW: number, x: number, z: number) => {
		const r = isle.radius;
		// The berm: sand rising to a little above the wash across the beach.
		const t0 = Math.min(1, e / Math.max(0.5, beachW));
		const berm = 0.5 * (1 - Math.pow(1 - t0, 1.7));
		// The body: rising to a summit or along a ridge (a rugged island peaks, a gentle one rounds over), a ridged spine
		// along the island's long way, eroded bumps.
		const t = clamp01(e / (r * 0.9));
		const dome = lerp(1 - (1 - t) * (1 - t), Math.pow(t, 1.35), isle.rugged);
		const spine = ridged(lx / (r * 0.55), lz / (r * 1.1), isle.seed + 3);
		const bumps = eroded(x / 14, z / 14, isle.seed + 5, 4);
		let body = isle.peak * dome * (0.45 + 0.55 * spine) * (0.85 + 0.35 * bumps);
		// Ravines down the flanks: the valleys of a ridged field, cut deeper the higher the land.
		const gully = smooth(0.82, 0.97, 1 - Math.abs(noise(x / 11 + 3.1, z / 11 - 1.7, isle.seed + 9)));
		body -= gully * isle.rugged * Math.min(body * 0.45, 2.2) * smooth(1, 5, e);
		// Terraces on high ground, the more the more rugged: bedding left by the sea's old levels.
		const step = 1.1 + isle.rugged * 1.6;
		const tw = isle.rugged * smooth(1.5, 4, body);
		if (tw > 0) body = lerp(body, terrace(body, step, 0.35), tw);
		// Where the coast is cliffed, the body rises at once; else it climbs from behind the beach.
		const ramp = lerp(smooth(beachW * 0.4, beachW + 2 + r * 0.25, e), smooth(0, 1.4, e), cliff);
		// A cliff lifts the land behind it, less and less inland, so the land still climbs to its summit: a headland,
		// not a table. Its height wanders along the coast, and its face is broken into buttresses.
		const cliffH = Math.min(isle.peak * 0.7, 1.2 + isle.rugged * 4) * (0.6 + 0.5 * (noise(x / 9, z / 9, isle.seed + 11) * 0.5 + 0.5));
		const buttress = 1 - 0.35 * smooth(0.55, 0.9, Math.abs(noise(x / 2.6, z / 2.6, isle.seed + 13)));
		const lift = cliff * cliffH * smooth(0, 1.4 * buttress, e) * (1 - smooth(2, r * 0.7, e) * 0.75);
		// Dunes and swales on a gentle island's back-beach: low ridges across the wind, the hollows between them damp.
		const dunes = (1 - isle.rugged) * (1 - cliff) * smooth(beachW * 0.6, beachW + 1, e) * (1 - smooth(beachW + 4, beachW + 10, e)) * (ridged(x / 3.2, z / 5.5, isle.seed + 17) * 0.45 - 0.12);
		// Small relief everywhere, so the ground close to is never one flat facet.
		const detail = noise(x / 2.3, z / 2.3, isle.seed + 19) * 0.07 + noise(x / 0.9, z / 0.9, isle.seed + 23) * 0.025;
		return Math.max(berm * (1 - cliff * 0.6), body * ramp + lift) + dunes + detail * smooth(0, 1.5, e) + 0.02;
	};

	/** A karst tower, if one stands over this point: superellipse cap, sheer wall, ledges, a rubble skirt. */
	const towerAt = (x: number, z: number, near: number) => {
		if (towery <= 0) return -1e9;
		const cx = Math.floor(x / TOWER_CELL);
		const cz = Math.floor(z / TOWER_CELL);
		const chance = unit(cx, cz, seed + 61);
		// More towers in the shallows and on the coast near islands, few far out.
		const want = towery * (0.04 + 0.7 * smooth(-reachOut * 0.6, -4, near));
		if (chance > want) return -1e9;
		const kind = unit(cx, cz, seed + 67);
		const r = 2 + 5 * kind * unit(cx, cz, seed + 71);
		const room = r + 4;
		const px = (cx + 0.5) * TOWER_CELL + (unit(cx, cz, seed + 73) - 0.5) * (TOWER_CELL - room * 2);
		const pz = (cz + 0.5) * TOWER_CELL + (unit(cx, cz, seed + 79) - 0.5) * (TOWER_CELL - room * 2);
		const stretch = 1 + unit(cx, cz, seed + 83) * 0.9;
		const ta = unit(cx, cz, seed + 89) * Math.PI;
		const ca = Math.cos(ta);
		const sa = Math.sin(ta);
		const dx = x - px;
		const dz = z - pz;
		const ax = (dx * ca + dz * sa) / stretch;
		const az = -dx * sa + dz * ca;
		// A lobed plan: the wall wanders by noise, not a circle.
		const d = Math.hypot(ax, az) * (1 + noise(x / 2.5, z / 2.5, seed + 97) * 0.12);
		if (d > room) return -1e9;
		const height = (3 + 16 * rugged) * (0.4 + 0.6 * unit(cx, cz, seed + 101)) * (0.6 + r / 8);
		// A stack is stood in tiers, each narrower than the one under it and set a little off it, the way the sea and the
		// rain take a tower down joint by joint: tapering, leaning, never a cylinder.
		const tiers = 2 + Math.floor(unit(cx, cz, seed + 109) * 3);
		const leanA = unit(cx, cz, seed + 113) * Math.PI * 2;
		const lean = r * 0.18 * unit(cx, cz, seed + 127);
		const p = 2.2 + kind * 2.4;
		let h = -1e9;
		let edge = 1;
		for (let k = 0; k < tiers; k++) {
			const f = k / tiers;
			const rk = r * (1 - 0.55 * f) * (1 + noise(x / 1.9 + k * 5.3, z / 1.9, seed + 131 + k) * 0.18);
			const ox = ax - Math.cos(leanA) * lean * k;
			const oz = az - Math.sin(leanA) * lean * k;
			const qk = (Math.hypot(ox, oz) * (1 + noise(x / 2.5, z / 2.5, seed + 97) * 0.12)) / rk;
			if (qk >= 1) continue;
			edge = Math.min(edge, qk);
			const top = height * ((k + 1) / tiers) * (0.82 + 0.3 * unit(cx + k, cz, seed + 137));
			// Each tier's shoulder is rounded, the more so near the crown.
			const hk = top - height * 0.22 * Math.pow(qk, p) * (0.6 + 0.4 * f);
			if (hk > h) h = hk;
		}
		if (h < -1e8) {
			// The skirt of fallen blocks round its foot.
			return d < room ? 0.4 - Math.max(0, d - r) * 1.6 + noise(x / 1.3, z / 1.3, seed + 103) * 0.3 : -1e9;
		}
		// Joints: narrow clefts down the walls, and a crown broken into knobs.
		const joint = smooth(0.9, 0.99, 1 - Math.abs(noise(ax / 1.5, az / 1.5, seed + 139)));
		h -= joint * height * 0.3 * smooth(0.35, 0.8, edge);
		h += noise(x / 1.1, z / 1.1, seed + 107) * 0.45 * (1 - edge) + noise(x / 0.6, z / 0.6, seed + 149) * 0.15;
		// Ledges up the wall: the bedding planes.
		return lerp(h, terrace(h, 1.4 + kind * 1.2, 0.3), 0.45);
	};

	/** The height at a point, leaving what it learnt in `probe`. */
	const heightAt = (x: number, z: number): number => {
		const list = near(x, z);
		// A little warp so coasts and contours never run true.
		const wx = x + noise(x / 37, z / 37, seed + 1) * 6;
		const wz = z + noise(x / 37 + 9.2, z / 37 - 4.4, seed + 2) * 6;
		let best = -1e9;
		let bi = -1;
		let blx = 0;
		let blz = 0;
		let bulge = 0;
		for (let k = 0; k < list.length; k++) {
			const isle = isles[list[k]!]!;
			const dx = wx - isle.x;
			const dz = wz - isle.z;
			const lx = (dx * isle.cos + dz * isle.sin) / isle.stretch;
			const lz = -dx * isle.sin + dz * isle.cos;
			const dist = Math.sqrt(lx * lx + lz * lz);
			if (dist - isle.radius * 1.4 > -best && best > -1e8) continue;
			// The coast wanders: bays and points from fbm at the island's own scale.
			const cf = fbm(wx / (isle.radius * 0.6), wz / (isle.radius * 0.6), isle.seed, 3);
			const coast = isle.radius * (1 + 0.32 * cf);
			const e = coast - dist;
			if (e > best) {
				best = e;
				bi = list[k]!;
				blx = lx;
				blz = lz;
				bulge = cf;
			}
		}
		const e = best;
		probe.e = e;
		probe.isle = bi;
		probe.tower = 0;
		// Cliffs come on the exposed headlands of a rugged island: where the coast bulges out and faces the swell. The
		// coves between them keep their beaches; a gentle island has none at all.
		const cn = noise(x / 45, z / 45, seed + 3);
		const isle = bi >= 0 ? isles[bi]! : null;
		const isleRug = isle ? isle.rugged : rugged;
		const headland = smooth(-0.02, 0.3, bulge);
		const cove = smooth(0.02, -0.3, bulge);
		let expose = 0;
		if (isle) {
			const dx = x - isle.x;
			const dz = z - isle.z;
			expose = smooth(0, 0.7, -(dx * windX + dz * windZ) / (Math.hypot(dx, dz) || 1));
		}
		const cliff = clamp01((smooth(0.3, 0.7, isleRug) * (0.3 + 0.9 * headland + 0.35 * expose + 0.5 * cn) - 0.8 * cove) * 2.2 - 0.3);
		probe.cliff = cliff;
		const beachW = (1.6 + 2.4 * (1 - isleRug) + 1.6 * cove + noise(x / 20, z / 20, seed + 5) * 0.8) * (1 - cliff);
		probe.beach = beachW;
		let h: number;
		if (e > 0) {
			h = landward(e, blx, blz, isles[bi]!, cliff, beachW, x, z);
			probe.reef = 0;
			probe.lagoon = 0;
		} else {
			const o = -e;
			h = seaward(o, x, z, cliff);
			if (o < reachOut) h = reefed(o, x, z, h);
			else {
				probe.reef = 0;
				probe.lagoon = 0;
			}
		}
		const t = towerAt(x, z, e);
		if (t > h) {
			probe.tower = smooth(h, h + 0.5, t);
			h = t;
			probe.reef = 0;
		}
		probe.h = h;
		return h;
	};

	const height = (x: number, z: number) => heightAt(x, z);

	const sample = (x: number, z: number): Sample => {
		// Slope from forward differences, then the centre last so `probe` describes the point itself.
		const step = 0.5;
		const hx = heightAt(x + step, z);
		const hz = heightAt(x, z + step);
		const h = heightAt(x, z);
		const gx = (hx - h) / step;
		const gz = (hz - h) / step;
		const g2 = gx * gx + gz * gz;
		const slope = Math.sqrt(g2 / (1 + g2));
		const e = probe.e;
		const bi = probe.isle;
		const grain = unit(Math.floor(x * 4), Math.floor(z * 4), seed + 211);
		// Shelter: the lee of islands from the swell, lagoons inside their reef, the inland of an island.
		let lee = 0;
		const list = near(x, z);
		for (let k = 0; k < list.length; k++) {
			const isle = isles[list[k]!]!;
			const dx = x - isle.x;
			const dz = z - isle.z;
			const along = dx * windX + dz * windZ;
			const across = Math.abs(-dx * windZ + dz * windX);
			const r = isle.radius * isle.stretch;
			const l = smooth(r * 0.3, r * 1.1, along) * (1 - smooth(r * 0.7, r * 1.5, across)) * (1 - smooth(r * 3, r * 7, along));
			if (l > lee) lee = l;
		}
		let shelter = Math.max(lee * 0.8, probe.lagoon * 0.95);
		if (e > 0) shelter = Math.max(shelter, smooth(0, (bi >= 0 ? isles[bi]!.radius : 20) * 0.6, e) * 0.8);
		shelter = clamp01(shelter);
		let wet: number;
		let light: number;
		let ground: Ground;
		const under = h < -0.05;
		if (under) {
			wet = 1;
			light = Math.exp(h / clarity);
			const d = -h;
			if (probe.tower > 0.5 || slope > 0.6) ground = "rock";
			else if (probe.reef > 0.45 && d < 4.5) ground = "reef";
			else if (warm < 0.3 && (slope > 0.25 || probe.cliff > 0.5) && d < shelf + 1) ground = "gravel";
			else if (shelter > 0.6 && d > 1 && grain < 0.75) ground = "mud";
			else if (d > depth * 0.8 && grain < 0.5 + 0.3 * (1 - warm)) ground = "mud";
			else if (probe.cliff > 0.6 && d < 2.5) ground = "rock";
			else ground = "sand";
		} else {
			light = 1;
			// Wet: damp low flats in the island's lee, dry on ridges and in the trade-wind sun.
			const damp = noise(x / 25, z / 25, seed + 223) * 0.35;
			wet = clamp01(0.45 + damp - h * 0.06 - slope * 0.5 + shelter * 0.25 - warm * 0.1 + (e > 0 && e < 2 ? 0.25 : 0));
			const snowLine = 3 + warm * 30;
			if (warm < 0.12 && h < 0.6 && e < 3) ground = "ice";
			else if (h > snowLine + noise(x / 8, z / 8, seed + 227) * 1.2 && slope < 0.8) ground = "snow";
			else if (slope > 0.78 || (probe.tower > 0.5 && slope > 0.55)) ground = "cliff";
			else if (slope > 0.55 || (h > 1 && probe.cliff > 0.7 && e < 3)) ground = "rock";
			else if (e < probe.beach + 0.3 + grain * 0.6 || h < 0.18) ground = warm < 0.35 ? "gravel" : "sand";
			else if (wet > 0.78 && slope < 0.15) ground = "mud";
			else if (h > snowLine * 0.7 && grain < 0.5 + rugged * 0.3) ground = "rock";
			else if (wet > 0.32 || (warm > 0.5 && grain > 0.4)) ground = "grass";
			else ground = "soil";
		}
		return {
			height: h,
			slope,
			ground,
			wet,
			light,
			warmth: warm,
			shelter,
			shore: e < -1e8 ? -1e3 : Math.max(-1e3, e),
			island: e > -40 ? bi : -1,
			grain,
		};
	};

	return {
		spec,
		sample,
		height,
		islands: isles.map((isle) => ({ x: isle.x, z: isle.z, radius: isle.radius * isle.stretch, peak: isle.peak })),
	};
};
