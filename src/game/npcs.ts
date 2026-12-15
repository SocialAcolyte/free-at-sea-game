/**
 * The people of the villages and their boats. Everybody in a village has a name, a face, a trade and a day: by day
 * they are at their work (the net-mender by the nets, the trader at the store's door, the keeper at the tower) or on
 * an errand about the decks; at dusk they come to the hearth on the common; at night, and when it storms, they go
 * home and indoors. Somebody standing turns to look at whoever comes near. A village's dinghies and skiffs lie at its
 * jetty, go out to a spot and lie there as if fishing, or cross to another village and lie off its jetty, and come
 * back and back in alongside.
 *
 * Where a boat is at a moment follows from the world's seed and the clock alone (`boatAt`), and so does where a
 * villager is once it is said what part of the day each turn of theirs fell in (`villagerAt`, `boundIn`), so nothing
 * is saved. The planning is plain arithmetic and is exported for the tests: `placesOf` (the doors, work spots, hearth
 * spots, deck spots and jetty seats a village has), `deckRoute` (the way on foot between two of them),
 * `planVillagers`, `planBoats` and `tripOf`. `createNpcs` draws only what is near the player: a figure for each
 * villager out of doors and each boat's skipper, and the boat.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";
import type { Body, Gait } from "./body";
import { createBoat } from "./boat";
import { pointOfSail } from "./helm";
import { FEATURE_ROOM, type FeatureKind, type Hut, type Platform, type Village, villageGround, WORKED } from "./villages";

// ---------------------------------------------------------------------------------------------------------------
// Chance, kept to a seed
// ---------------------------------------------------------------------------------------------------------------

type Rand = () => number;
const randOf = (seed: number): Rand => {
	let a = (Math.floor(seed) ^ 0x2545f491) >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};
const hashOf = (text: string) => {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	return h >>> 0;
};
const pick = <T>(r: Rand, list: readonly T[]): T => list[Math.floor(r() * list.length)] as T;
const between = (r: Rand, lo: number, hi: number) => lo + (hi - lo) * r();

// ---------------------------------------------------------------------------------------------------------------
// The water and the decks
// ---------------------------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
export interface Pt {
	x: number;
	z: number;
}
/** The wind the village boats sail by, as `pointOfSail` takes it: the heading it blows from. About the game's own on an ordinary day. */
export const WIND_FROM = 0.8;
/** Figures and boats are drawn within this of the player, and kept until they are this far. */
const SHOW = 40;
const HIDE = 45;
/** How near somebody on foot must come for a villager standing about to turn and look at them. */
const LOOKS = 0.9;
/** At most this many figures (villagers and skippers together) and boats drawn at once. */
export const MOST_PEOPLE = 12;
export const MOST_BOATS = 6;
/** How far a person keeps from a wall or a rack, and from the edge of the boards; and how close they will squeeze past where there is no other way. */
const ROOM = 0.035;
const SQUEEZE = 0.012;
const EDGE = 0.025;
/** Half a jetty's width as far as walking goes (as `villages.ts` has it). */
const JETTY_HALF = 0.08;
/** A boat's middle keeps this far off piles, walks and things moored, and this far off land. */
const PILES = 0.45;
const SHORE = 1.4;

const reachOf = (p: Platform) => (p.square ? p.r * Math.SQRT2 : p.r);
/** How far from a platform's middle its edge is, going out at angle `a` (0 is +x, a quarter turn is +z). */
const edgeOf = (p: Platform, a: number) => {
	if (!p.square) return p.r;
	const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
	const [ux, uz] = [Math.cos(a), Math.sin(a)];
	return p.r / Math.max(Math.abs(ux * c - uz * s), Math.abs(ux * s + uz * c), 1e-6);
};
const toSegment = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => {
	const [vx, vz] = [bx - ax, bz - az];
	const long = vx * vx + vz * vz;
	const t = long > 0 ? Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / long)) : 0;
	return Math.hypot(x - ax - vx * t, z - az - vz * t);
};
/** The way from angle `a` round to `b`, the short way. */
const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const far = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.z - a.z);

/** Room taken on a deck by what stands on it, as a circle; buildings are walked round by their walls. */
const BULK = FEATURE_ROOM;
/** Room taken on the water by what is moored there. */
const MOORED: Partial<Record<FeatureKind, number>> = { trap: 0.75, canoe: 0.3, buoy: 0.2, longline: 0.6 };

const inHut = (h: Hut, x: number, z: number, margin: number) => {
	const [fx, fz] = [Math.sin(h.turn), Math.cos(h.turn)];
	const [dx, dz] = [x - h.x, z - h.z];
	return Math.abs(dx * fx + dz * fz) <= h.d / 2 + margin && Math.abs(dx * fz - dz * fx) <= h.w / 2 + margin;
};

/** Whether a person can stand at a point of a village: on its boards, a little in from their edge, clear of every hut, rack and crate. */
export const standing = (v: Village, x: number, z: number, room = ROOM) => {
	const only = [v];
	if (villageGround(only, x, z) === null) return false;
	for (const [ox, oz] of [
		[EDGE, 0],
		[-EDGE, 0],
		[0, EDGE],
		[0, -EDGE],
	] as const)
		if (villageGround(only, x + ox, z + oz) === null) return false;
	for (const h of v.huts) if (inHut(h, x, z, room)) return false;
	for (const f of v.features) {
		const bulk = f.on === null ? undefined : BULK[f.kind];
		if (bulk && Math.hypot(x - f.x, z - f.z) < bulk + room) return false;
	}
	for (const c of v.loot) if (Math.hypot(x - c.x, z - c.z) < 0.06 + room) return false;
	return true;
};
const walkable = (v: Village, a: Pt, b: Pt, room = ROOM) => {
	const steps = Math.ceil(far(a, b) / 0.02);
	for (let k = 1; k < steps; k++) if (!standing(v, a.x + ((b.x - a.x) * k) / steps, a.z + ((b.z - a.z) * k) / steps, room)) return false;
	return true;
};

/** Whether a boat's middle can be at a point: off the land by `SHORE`, off every village's piles and moorings by `PILES`, and out of the water kept clear. */
export const openWater = (villages: readonly Village[], isLand: (x: number, z: number) => boolean, keepClear: readonly (Pt & { r: number })[], x: number, z: number) => {
	if (isLand(x, z)) return false;
	for (let k = 0; k < 6; k++) if (isLand(x + Math.cos((k * TAU) / 6) * SHORE, z + Math.sin((k * TAU) / 6) * SHORE)) return false;
	for (const c of keepClear) if (Math.hypot(x - c.x, z - c.z) < c.r) return false;
	for (const v of villages) {
		if (Math.hypot(x - v.x, z - v.z) > v.extent + PILES + 0.8) continue;
		for (const p of v.platforms) if (Math.hypot(x - p.x, z - p.z) < reachOf(p) + PILES) return false;
		for (const w of v.walks) {
			const [a, b] = [v.platforms[w.from], v.platforms[w.to]];
			if (a && b && toSegment(x, z, a.x, a.z, b.x, b.z) < 0.06 + PILES) return false;
		}
		const from = v.platforms[v.jetty.from];
		if (from && toSegment(x, z, from.x, from.z, v.jetty.x, v.jetty.z) < JETTY_HALF + PILES) return false;
		for (const f of v.features) {
			const moored = f.on === null ? MOORED[f.kind] : undefined;
			if (moored && Math.hypot(x - f.x, z - f.z) < moored + PILES) return false;
		}
	}
	return true;
};

// ---------------------------------------------------------------------------------------------------------------
// Lines to follow
// ---------------------------------------------------------------------------------------------------------------

/** A way to go, as points, with how far along each one is. */
export interface Line {
	pts: Pt[];
	at: number[];
	length: number;
}
export const lineOf = (pts: readonly Pt[]): Line => {
	const kept: Pt[] = [];
	for (const p of pts) if (!kept.length || far(kept[kept.length - 1]!, p) > 1e-6) kept.push({ x: p.x, z: p.z });
	const at = [0];
	for (let k = 1; k < kept.length; k++) at.push(at[k - 1]! + far(kept[k - 1]!, kept[k]!));
	return { pts: kept, at, length: at[at.length - 1] ?? 0 };
};
/** The point `s` along a line and the way it is going there. */
export const alongLine = (line: Line, s: number) => {
	const { pts, at } = line;
	if (pts.length < 2) return { x: pts[0]?.x ?? 0, z: pts[0]?.z ?? 0, dx: 0, dz: 0 };
	const d = Math.min(Math.max(0, s), line.length);
	let k = 1;
	while (k < pts.length - 1 && at[k]! < d) k++;
	const [a, b] = [pts[k - 1]!, pts[k]!];
	const span = at[k]! - at[k - 1]!;
	const t = span > 0 ? (d - at[k - 1]!) / span : 1;
	return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / (span || 1), dz: (b.z - a.z) / (span || 1) };
};
/** The same way with its corners rounded off, up to `radius` either side of each, so a boat swings through them instead of pivoting. */
export const rounded = (pts: readonly Pt[], radius: number): Pt[] => {
	if (pts.length < 3) return [...pts];
	const out: Pt[] = [pts[0]!];
	for (let k = 1; k < pts.length - 1; k++) {
		const [a, b, c] = [pts[k - 1]!, pts[k]!, pts[k + 1]!];
		const [lin, lout] = [far(a, b), far(b, c)];
		const r = Math.min(radius, lin * 0.45, lout * 0.45);
		if (r < 1e-3) {
			out.push(b);
			continue;
		}
		const p0 = { x: b.x - ((b.x - a.x) / lin) * r, z: b.z - ((b.z - a.z) / lin) * r };
		const p2 = { x: b.x + ((c.x - b.x) / lout) * r, z: b.z + ((c.z - b.z) / lout) * r };
		for (let n = 0; n <= 8; n++) {
			const t = n / 8;
			out.push({ x: (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * b.x + t * t * p2.x, z: (1 - t) * (1 - t) * p0.z + 2 * (1 - t) * t * b.z + t * t * p2.z });
		}
	}
	out.push(pts[pts.length - 1]!);
	return out;
};
/** Going `length` from a standstill to a standstill: speeding up at `rate` to `top`, holding it, slowing at the end. How long that takes, and how far along it is at a moment. */
export const glide = (length: number, top: number, rate: number) => {
	const ramp = top / rate;
	const peak = length < top * ramp ? Math.sqrt(length * rate) : top;
	const up = peak / rate;
	const cruise = Math.max(0, (length - peak * up) / peak);
	const seconds = 2 * up + cruise;
	return {
		seconds,
		at(t: number) {
			if (t <= 0) return { s: 0, speed: 0 };
			if (t >= seconds) return { s: length, speed: 0 };
			if (t < up) return { s: 0.5 * rate * t * t, speed: rate * t };
			if (t < up + cruise) return { s: 0.5 * peak * up + peak * (t - up), speed: peak };
			const left = seconds - t;
			return { s: length - 0.5 * rate * left * left, speed: rate * left };
		},
	};
};

// ---------------------------------------------------------------------------------------------------------------
// Where people go on a village
// ---------------------------------------------------------------------------------------------------------------

export type PlaceKind = "door" | "deck" | "seat" | "work" | "hearth";
/** Somewhere a villager goes and stays a while: in front of a building's door, beside something worked at, by the hearth, a spot on a deck looking out, or sat on the jetty. */
export interface Place {
	kind: PlaceKind;
	x: number;
	z: number;
	/** The platform it is on; for a seat, the one the jetty leaves from. */
	on: number;
	/** Out on the jetty, past its foot. */
	jetty: boolean;
	/** Which way a person there faces, as a figure is turned: `atan2` of the way, x over z. */
	look: number;
	/** For a door, which hut's. */
	hut?: number;
	/** What is there: for a door `hut:<use>`, for a work spot the kind of thing worked at. */
	what?: string;
}

/** The jetty's foot (on its platform, just in from the edge) and the way out along it. */
const jettyOf = (v: Village) => {
	const p = v.platforms[v.jetty.from]!;
	const a = Math.atan2(v.jetty.z - p.z, v.jetty.x - p.x);
	const [ux, uz] = [Math.cos(a), Math.sin(a)];
	const foot = edgeOf(p, a) - 0.05;
	return { a, ux, uz, foot: { x: p.x + ux * foot, z: p.z + uz * foot }, long: Math.hypot(v.jetty.x - p.x, v.jetty.z - p.z) - edgeOf(p, a) };
};

/** Every place on a village a person can go: each hut's door, a few spots on each deck looking out to sea, and seats at the jetty's end and along its sides. */
export const placesOf = (v: Village): Place[] => {
	const out: Place[] = [];
	v.huts.forEach((h, n) => {
		const [fx, fz] = [Math.sin(h.turn), Math.cos(h.turn)];
		const [x, z] = [h.x + fx * (h.d / 2 + 0.07), h.z + fz * (h.d / 2 + 0.07)];
		if (standing(v, x, z)) out.push({ kind: "door", x, z, on: h.on, jetty: false, look: h.turn, hut: n, what: `hut:${h.use}` });
	});
	// Beside each thing that is worked at, on the side toward the middle of its deck, facing it; and round the hearth, facing the fire.
	for (const f of v.features) {
		const p = f.on === null ? undefined : v.platforms[f.on];
		if (!p || f.on === null) continue;
		if (f.kind === "hearth") {
			for (let k = 0; k < 10; k++) {
				const a = (k * TAU) / 10 + 0.3;
				const [x, z] = [f.x + Math.cos(a) * 0.34, f.z + Math.sin(a) * 0.34];
				if (standing(v, x, z) && !out.some((q) => Math.hypot(q.x - x, q.z - z) < 0.09)) out.push({ kind: "hearth", x, z, on: f.on, jetty: false, look: Math.atan2(-Math.cos(a), -Math.sin(a)), what: "hearth" });
			}
			continue;
		}
		if (!WORKED.has(f.kind)) continue;
		const room = (BULK[f.kind] ?? 0.05) + ROOM + 0.03;
		const inward = Math.atan2(p.z - f.z, p.x - f.x);
		for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) {
			const [x, z] = [f.x + Math.cos(inward + off) * room, f.z + Math.sin(inward + off) * room];
			if (!standing(v, x, z) || out.some((q) => Math.hypot(q.x - x, q.z - z) < 0.08)) continue;
			out.push({ kind: "work", x, z, on: f.on, jetty: false, look: Math.atan2(f.x - x, f.z - z), what: f.kind });
			break;
		}
	}
	v.platforms.forEach((p, n) => {
		let spots = 0;
		for (let k = 0; k < 9 && spots < 2; k++) {
			const a = n * 1.7 + (k * TAU) / 9;
			for (const share of [0.62, 0.4]) {
				const d = edgeOf(p, a) * share;
				const [x, z] = [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d];
				if (!standing(v, x, z) || out.some((q) => Math.hypot(q.x - x, q.z - z) < 0.16)) continue;
				out.push({ kind: "deck", x, z, on: n, jetty: false, look: Math.atan2(Math.cos(a), Math.sin(a)) });
				spots++;
				break;
			}
		}
	});
	// Seats: one at the end looking out, and up to two along the sides looking across.
	const { ux, uz, long } = jettyOf(v);
	const [nx, nz] = [-uz, ux];
	const seat = (back: number, side: number, lx: number, lz: number) => {
		if (back > long - 0.08) return false;
		const [x, z] = [v.jetty.x - ux * back + nx * side, v.jetty.z - uz * back + nz * side];
		if (!standing(v, x, z) || out.some((q) => q.kind === "seat" && Math.hypot(q.x - x, q.z - z) < 0.1)) return false;
		out.push({ kind: "seat", x, z, on: v.jetty.from, jetty: true, look: Math.atan2(lx, lz) });
		return true;
	};
	for (const side of [0, -0.03, 0.03]) if (seat(0.05, side, ux, uz)) break;
	let sides = 0;
	for (const back of [0.2, 0.32, 0.44, 0.56])
		for (const s of [1, -1]) if (sides < 2 && seat(back, s * 0.045, nx * s, nz * s)) sides++;
	return out;
};

/** Spacing of the squares a platform is cut into when a way has to be found round what stands on it, and which of each platform's can be stood on, once worked out. */
const CELL = 0.035;
const squares = new WeakMap<Village, Map<string, Uint8Array>>();
/** From `a` to `b` across platform `n`: straight if nothing is in the way, else round it with room to spare, else squeezing past. Null if there is no way at all. */
const across = (v: Village, n: number, a: Pt, b: Pt): Pt[] | null => {
	let known = crossings.get(v);
	if (!known) crossings.set(v, (known = new Map<string, Pt[] | null>()));
	const key = `${n}:${a.x.toFixed(4)},${a.z.toFixed(4)}>${b.x.toFixed(4)},${b.z.toFixed(4)}`;
	if (!known.has(key)) known.set(key, walkable(v, a, b) ? [] : (around(v, n, a, b, ROOM) ?? around(v, n, a, b, SQUEEZE)));
	return known.get(key) ?? null;
};
/** Each way across a platform once worked out: routes from one door to every place share most of them. */
const crossings = new WeakMap<Village, Map<string, Pt[] | null>>();
/** Round what is in the way on platform `n`, keeping `room` from it: by the squares of the boards that can be stood on, pulled tight. */
const around = (v: Village, n: number, a: Pt, b: Pt, room: number): Pt[] | null => {
	const p = v.platforms[n]!;
	const half = reachOf(p) + 0.1;
	const side = Math.ceil((2 * half) / CELL) + 1;
	const cellAt = (i: number, j: number) => ({ x: p.x - half + i * CELL, z: p.z - half + j * CELL });
	let known = squares.get(v);
	if (!known) squares.set(v, (known = new Map<string, Uint8Array>()));
	let open = known.get(`${n}:${room}`);
	if (!open) {
		open = new Uint8Array(side * side);
		for (let c = 0; c < open.length; c++) {
			const at = cellAt(c % side, Math.floor(c / side));
			open[c] = standing(v, at.x, at.z, room) ? 1 : 0;
		}
		known.set(`${n}:${room}`, open);
	}
	/** The open square nearest a point that can be walked to straight from it. */
	const entry = (q: Pt) => {
		const near: [number, number][] = [];
		for (let c = 0; c < open.length; c++) {
			if (!open[c]) continue;
			const d = far(q, cellAt(c % side, Math.floor(c / side)));
			if (d < 0.25) near.push([c, d]);
		}
		near.sort((x, y) => x[1] - y[1]);
		return near.find(([c]) => walkable(v, q, cellAt(c % side, Math.floor(c / side)), room))?.[0] ?? -1;
	};
	const [first, last] = [entry(a), entry(b)];
	if (first < 0 || last < 0) return null;
	// The shortest way over the open squares, eight ways from each, nearest first off a heap.
	const cost = new Float64Array(open.length).fill(Infinity);
	const before = new Int32Array(open.length).fill(-1);
	// Each entry is a square and its cost when it went on; one gone on again cheaper leaves its old entry to be passed over.
	const heap: [number, number][] = [[0, first]];
	const pop = () => {
		const top = heap[0]!;
		const end = heap.pop()!;
		if (heap.length) {
			heap[0] = end;
			for (let n = 0; ; ) {
				const [l, r] = [n * 2 + 1, n * 2 + 2];
				let m = n;
				if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l;
				if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r;
				if (m === n) break;
				[heap[m], heap[n]] = [heap[n]!, heap[m]!];
				n = m;
			}
		}
		return top[1];
	};
	const push = (c: number) => {
		heap.push([cost[c]!, c]);
		for (let n = heap.length - 1; n > 0; ) {
			const m = (n - 1) >> 1;
			if (heap[m]![0] <= heap[n]![0]) break;
			[heap[m], heap[n]] = [heap[n]!, heap[m]!];
			n = m;
		}
	};
	cost[first] = 0;
	const done = new Uint8Array(open.length);
	while (heap.length) {
		const c = pop();
		if (done[c]) continue;
		done[c] = 1;
		if (c === last) break;
		const [i, j] = [c % side, Math.floor(c / side)];
		for (let di = -1; di <= 1; di++)
			for (let dj = -1; dj <= 1; dj++) {
				const [ni, nj] = [i + di, j + dj];
				if ((!di && !dj) || ni < 0 || nj < 0 || ni >= side || nj >= side) continue;
				const m = nj * side + ni;
				const step = cost[c]! + (di && dj ? Math.SQRT2 : 1);
				// Not across the corner of a wall: a diagonal step wants both squares beside it open too.
				if (!open[m] || done[m] || step >= cost[m]! || (di && dj && !(open[j * side + ni] && open[nj * side + i]))) continue;
				[cost[m], before[m]] = [step, c];
				push(m);
			}
	}
	if (cost[last] === Infinity) return null;
	const cells: Pt[] = [];
	for (let c = last; c >= 0; c = before[c]!) cells.unshift(cellAt(c % side, Math.floor(c / side)));
	// Pulled tight: from each point, straight to the farthest one further on that can be walked to.
	const way: Pt[] = [];
	const all = [...cells, b];
	let [from, k] = [a, -1];
	for (;;) {
		let next = all.length - 1;
		while (next > k + 1 && !walkable(v, from, all[next]!, room)) next--;
		if (next === all.length - 1) break;
		[from, k] = [all[next]!, next];
		way.push(from);
	}
	return way;
};

/** The way on foot between two places of a village: across each platform clear of what stands on it, along the walks between, and out or in along the jetty. Null where a hut or a rack leaves no way past. */
export const deckRoute = (v: Village, from: Place, to: Place): Pt[] | null => {
	// Which platforms, by the walks: the fewest crossings.
	const before = new Map<number, number>([[from.on, -1]]);
	const queue = [from.on];
	while (queue.length && !before.has(to.on)) {
		const n = queue.shift()!;
		for (const w of v.walks) {
			const m = w.from === n ? w.to : w.to === n ? w.from : -1;
			if (m < 0 || before.has(m)) continue;
			before.set(m, n);
			queue.push(m);
		}
	}
	if (!before.has(to.on)) return null;
	const chain = [to.on];
	while (before.get(chain[0]!)! >= 0) chain.unshift(before.get(chain[0]!)!);
	const mouth = (n: number, toward: Pt) => {
		const p = v.platforms[n]!;
		const a = Math.atan2(toward.z - p.z, toward.x - p.x);
		const d = edgeOf(p, a) - 0.05;
		return { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d };
	};
	// The fixed points: the start, the jetty's foot, the mouths of each walk, and the end. Each pair on one platform is crossed with care.
	const legs: { at: Pt; on: number }[] = [{ at: from, on: from.jetty ? -1 : from.on }];
	if (from.jetty) legs.push({ at: jettyOf(v).foot, on: from.on });
	for (let k = 0; k < chain.length - 1; k++) {
		const [a, b] = [v.platforms[chain[k]!]!, v.platforms[chain[k + 1]!]!];
		legs.push({ at: mouth(chain[k]!, b), on: chain[k]! }, { at: mouth(chain[k + 1]!, a), on: chain[k + 1]! });
	}
	if (to.jetty) legs.push({ at: jettyOf(v).foot, on: to.on });
	legs.push({ at: to, on: to.jetty ? -1 : to.on });
	const out: Pt[] = [{ x: from.x, z: from.z }];
	for (let k = 1; k < legs.length; k++) {
		const [a, b] = [legs[k - 1]!, legs[k]!];
		if (a.on === b.on && a.on >= 0) {
			const round = across(v, a.on, a.at, b.at);
			if (!round) return null;
			out.push(...round);
		}
		out.push({ x: b.at.x, z: b.at.z });
	}
	return lineOf(out).pts;
};

// ---------------------------------------------------------------------------------------------------------------
// Who lives there
// ---------------------------------------------------------------------------------------------------------------

const GIVEN = ["Hale", "Odile", "Rafe", "Tilda", "Wim", "Esme", "Cato", "Lina", "Moss", "Petra", "Abel", "Fen", "Ines", "Roo", "Sander", "Vida", "Corin", "Mab", "Ama", "Ruel", "Dessa", "Pim", "Ottie", "Sabe", "Juno", "Teo", "Mirren", "Lalo", "Ysa", "Bram", "Noor", "Edda", "Kit", "Solly"];
const FAMILIES = ["Kerrow", "Tamsel", "Orrin", "Vellan", "Pellow", "Brinnet", "Merrin", "Haskel", "Ostry", "Callo", "Dresset", "Wenning"];

/** A village as the people on it need it: its places, and the ways between them once worked out. */
export interface Ground {
	village: Village;
	index: number;
	places: Place[];
	routes: Map<string, Line | null>;
}
export const groundOf = (village: Village, index: number): Ground => ({ village, index, places: placesOf(village), routes: new Map() });

/** The part of the day a villager's turn falls in: at their work, gathered at the hearth, or at home and indoors (the night, and a storm). */
export type Routine = "work" | "gather" | "home";
export interface Villager {
	id: string;
	name: string;
	/** What they do here, as the village's roster has it, and a number their face is drawn from (faces.ts). */
	trade: string;
	face: number;
	ground: Ground;
	/** Their own door (or, with no door to stand at, a spot on a deck), the jetty seat they take (-1 for none), where their work is and where they stand at the hearth: places by index. */
	home: number;
	seat: number;
	work: number[];
	hearth: number;
	/** Every place they can walk to from home, by index: worked out the first time it is wanted (see `reachable`). */
	reach: number[] | null;
	/** Units a second at a stroll. */
	speed: number;
	/** Seconds in one turn of going somewhere and staying there, and how far into it they were at the clock's 0. */
	turn: number;
	phase: number;
	seed: number;
}

/** Who lives on each village: everybody its roster names, each with a home door, and two or three families between them. */
export const planVillagers = (grounds: readonly Ground[], seed: number): Villager[] => {
	const out: Villager[] = [];
	for (const g of grounds) {
		const v = g.village;
		const r = randOf(hashOf(`${seed}:people:${v.id}`));
		// Homes first: nobody lives in the smokehouse while there is a house.
		const doors = g.places.flatMap((p, n) => (p.kind === "door" ? [n] : []));
		const homes = doors.filter((n) => ["hut:home", "hut:keeper", "hut:loft", "hut:lab", "hut:store"].includes(g.places[n]!.what ?? ""));
		const lived = homes.filter((n) => g.places[n]!.what === "hut:home" || g.places[n]!.what === "hut:keeper");
		const beds = lived.length ? lived : homes.length ? homes : doors;
		const decks = g.places.flatMap((p, n) => (p.kind === "deck" ? [n] : []));
		const hearths = g.places.flatMap((p, n) => (p.kind === "hearth" ? [n] : []));
		if (!beds.length && !decks.length) continue;
		const families = [pick(r, FAMILIES), pick(r, FAMILIES), pick(r, FAMILIES)];
		const named = new Set<string>();
		v.roles.forEach((role, n) => {
			let name = `${pick(r, GIVEN)} ${families[n % 3 === 2 ? 2 : n % 2]!}`;
			for (let k = 0; named.has(name) && k < 30; k++) name = `${pick(r, GIVEN)} ${pick(r, families)}`;
			named.add(name);
			const home = beds.length ? beds[n % beds.length]! : decks[n % decks.length]!;
			// Their work, nearest the top of their list first: a door of the right building, a spot by the right thing, the jetty's seats, the hearth.
			const work: number[] = [];
			for (const at of role.at) {
				g.places.forEach((p, k) => {
					if (work.includes(k)) return;
					if (p.what === at || (at === "jetty" && p.kind === "seat") || (at === "hearth" && p.kind === "hearth")) work.push(k);
				});
			}
			const turn = between(r, 40, 70);
			out.push({ id: `${v.id}:${n}`, name, trade: role.trade, face: 20000 + (hashOf(`${v.id}:${n}:${name}`) % 60000), ground: g, home, seat: -1, work, hearth: hearths.length ? hearths[n % hearths.length]! : -1, reach: null, speed: between(r, 0.08, 0.12), turn, phase: r() * turn * 50, seed: hashOf(`${seed}:${v.id}:${n}`) });
		});
	}
	return out;
};

/** The places a villager can walk to from home, and the jetty seat they take among them (theirs by their place in the household). Worked out once, when first wanted, since a village's ways take some milliseconds to find. */
export const reachable = (who: Villager) => {
	if (!who.reach) {
		const g = who.ground;
		who.reach = g.places.flatMap((_, k) => (routeOf(g, who.home, k) ? [k] : []));
		const seats = who.reach.filter((k) => g.places[k]!.kind === "seat");
		const n = Number(who.id.split(":").pop()) || 0;
		who.seat = seats.length ? seats[n % seats.length]! : -1;
		// Work and the hearth are only where they can be walked to.
		who.work = who.work.filter((k) => who.reach!.includes(k));
		if (who.hearth >= 0 && !who.reach.includes(who.hearth)) who.hearth = who.reach.find((k) => g.places[k]!.kind === "hearth") ?? -1;
	}
	return who.reach;
};
/** Where a villager is bound in their `k`th turn when left to wander, by place index. */
const boundRaw = (who: Villager, k: number) => {
	const r = randOf(hashOf(`${who.seed}:${k}`));
	const { places } = who.ground;
	const reach = reachable(who);
	const roll = r();
	if (roll < 0.3) return who.home;
	if (roll < 0.5 && who.seat >= 0) return who.seat;
	const doors = reach.filter((n) => places[n]!.kind === "door" && n !== who.home);
	if (roll < 0.65 && doors.length) return pick(r, doors);
	const decks = reach.filter((n) => places[n]!.kind === "deck" || places[n]!.kind === "work");
	return decks.length ? pick(r, decks) : who.home;
};
export const boundFor = (who: Villager, k: number) => {
	const here = boundRaw(who, k);
	if (here !== boundRaw(who, k - 1)) return here;
	return here === who.home ? (who.seat >= 0 ? who.seat : here) : who.home;
};
/**
 * A working day's round, turn by turn, which each villager goes through from a point of their own so that the decks
 * are never all at one thing: mostly at their own work, and between whiles down to the water (a line out for supper, or
 * a sit at the jetty's end), over to the fire (to feed it, to cook), and on some errand about the decks.
 */
const ROUND = ["work", "work", "shore", "work", "fire", "work", "errand"] as const;
/**
 * Where a villager is bound in their `k`th turn, given the part of the day it falls in: at work they go through their
 * day's round (`ROUND`), at their own work in turn between its spots more than half the time; gathered, they are at
 * their place by the hearth; at home, at their own door (and, once there, indoors).
 */
export const boundIn = (who: Villager, k: number, routine: Routine) => {
	const reach = reachable(who);
	if (routine === "home") return who.home;
	if (routine === "gather") return who.hearth >= 0 ? who.hearth : who.home;
	const n = Number(who.id.split(":").pop()) || 0;
	const step = (((k + n * 3 + (who.seed % ROUND.length)) % ROUND.length) + ROUND.length) % ROUND.length;
	const day = Math.floor((k + n * 3 + (who.seed % ROUND.length)) / ROUND.length);
	const doing = ROUND[step]!;
	const working = () => (who.work.length ? who.work[(((k + day) % who.work.length) + who.work.length) % who.work.length]! : boundFor(who, k));
	if (doing === "work") return working();
	if (doing === "fire") return who.hearth >= 0 ? who.hearth : working();
	if (doing === "shore") {
		const { places } = who.ground;
		const lines = reach.filter((m) => places[m]!.kind === "work" && places[m]!.what === "rod");
		// A line out one day, a sit at the jetty's end the next; whichever there is, if not both.
		if (lines.length && ((day + n) % 2 === 0 || who.seat < 0)) return lines[(day + n) % lines.length]!;
		if (who.seat >= 0) return who.seat;
		const out = reach.filter((m) => places[m]!.kind === "deck");
		return out.length ? out[(day + n) % out.length]! : working();
	}
	return boundFor(who, k);
};
/** The way between two places by index, worked out once; null if there is none. */
const routeOf = (g: Ground, a: number, b: number) => {
	const key = `${a}>${b}`;
	if (!g.routes.has(key)) {
		const way = a === b ? [g.places[a]!] : deckRoute(g.village, g.places[a]!, g.places[b]!);
		g.routes.set(key, way && lineOf(way));
	}
	return g.routes.get(key) ?? null;
};

export interface Pose {
	x: number;
	z: number;
	/** Which way the figure faces: `group.rotation.y`. */
	yaw: number;
	gait: Gait;
	speed: number;
	/** Which turn of going and staying this is, counting from the clock's 0. */
	k: number;
	/** The place they are standing at, by index; left out while they are on their way. */
	at?: number;
}
const gaitFor = (speed: number): Gait => (speed > 0.95 ? "run" : speed > 0.02 ? "walk" : "idle");

/** Where a villager is at time `t` and what they are doing: on their way along the decks, or standing (sitting, at a seat) where they went. */
export const villagerAt = (who: Villager, t: number, bound: (k: number) => number = (k) => boundFor(who, k)): Pose => {
	const T = t + who.phase;
	const k = Math.floor(T / who.turn);
	const u = T - k * who.turn;
	const [a, b] = [bound(k - 1), bound(k)];
	const stay = (n: number): Pose => {
		const p = who.ground.places[n]!;
		return { x: p.x, z: p.z, yaw: p.look, gait: p.kind === "seat" ? "sit" : "idle", speed: 0, k, at: n };
	};
	const line = routeOf(who.ground, a, b);
	const leave = who.turn * (0.05 + 0.3 * randOf(hashOf(`${who.seed}:leave:${k}`))());
	if (!line || line.length < 1e-3 || u < leave) return stay(a);
	const speed = Math.max(who.speed, line.length / Math.max(1, who.turn - leave - 3));
	const s = (u - leave) * speed;
	if (s >= line.length) return stay(b);
	const at = alongLine(line, s);
	return { x: at.x, z: at.z, yaw: Math.atan2(at.dx, at.dz), gait: gaitFor(speed), speed, k };
};

// ---------------------------------------------------------------------------------------------------------------
// The boats
// ---------------------------------------------------------------------------------------------------------------

export type BoatKind = "dinghy" | "skiff";
/** A village boat: where it lies at the jetty, bow out, and the clear water off it where it turns to back in. */
export interface NpcBoat {
	id: string;
	kind: BoatKind;
	village: number;
	berth: Pt;
	/** The heading it lies at, bow out (radians, +x toward +z, as `helm.ts` has it). */
	out: number;
	/** Out from the berth along `out`: where it is clear of the village, and where it stops and turns before backing in. */
	offing: Pt;
	inner: Pt;
	/** Units a second at its best, and seconds from one trip's start to the next. */
	speed: number;
	period: number;
	phase: number;
	seed: number;
}
export interface Waters {
	villages: readonly Village[];
	isLand: (x: number, z: number) => boolean;
	keepClear: readonly (Pt & { r: number })[];
}
const OFFING = 1.8;
const INNER = 1.3;
const ASTERN = { top: 0.3, rate: 0.25 };
const RATE = 0.5;
/** Farthest a boat goes to fish from its offing, and to visit another village. */
const FISHING = { near: 5, far: 16 } as const;
const VISIT = 70;

/** Whether a boat can go straight from `a` to `b`, looked at every half unit. */
const clearRun = (w: Waters, a: Pt, b: Pt) => {
	const steps = Math.max(1, Math.ceil(far(a, b) / 0.5));
	for (let k = 0; k <= steps; k++) if (!openWater(w.villages, w.isLand, w.keepClear, a.x + ((b.x - a.x) * k) / steps, a.z + ((b.z - a.z) * k) / steps)) return false;
	return true;
};
/** The way across open water from `a` to `b`: straight, or out round one turning point to the side. Null if neither is clear. */
export const seaRoute = (w: Waters, a: Pt, b: Pt): Pt[] | null => {
	if (clearRun(w, a, b)) return [a, b];
	const long = far(a, b);
	if (long < 1e-6) return [a, b];
	const [mx, mz, nx, nz] = [(a.x + b.x) / 2, (a.z + b.z) / 2, -(b.z - a.z) / long, (b.x - a.x) / long];
	for (const off of [4, -4, 8, -8, 14, -14, 22, -22, 32, -32]) {
		const turn = { x: mx + nx * off, z: mz + nz * off };
		if (clearRun(w, a, turn) && clearRun(w, turn, b)) return [a, turn, b];
	}
	return null;
};

/** The boats of each village: one or two at a fishing village, one at a trading post, now and then one elsewhere. Each lies at the jetty's tie, a second off the jetty's end. */
export const planBoats = (w: Waters, seed: number): NpcBoat[] => {
	const out: NpcBoat[] = [];
	w.villages.forEach((v, index) => {
		const r = randOf(hashOf(`${seed}:boats:${v.id}`));
		const count = v.kind === "fishing" ? (r() < 0.5 ? 2 : 1) : v.kind === "post" ? 1 : r() < (v.kind === "light" || v.kind === "station" ? 0.25 : 0.45) ? 1 : 0;
		const { a, ux, uz } = jettyOf(v);
		const berths = [v.jetty.tie, { x: v.jetty.x + ux * 0.85, z: v.jetty.z + uz * 0.85 }];
		for (let n = 0; n < count; n++) {
			const berth = berths[n]!;
			if (n > 0 && !openWater(w.villages, w.isLand, w.keepClear, berth.x + ux * 0.35, berth.z + uz * 0.35)) continue;
			// Bow out along the jetty, or as near that as leaves clear water ahead.
			let heading: number | null = null;
			for (const off of [0, 0.3, -0.3, 0.6, -0.6]) {
				const h = a + off;
				const [hx, hz] = [Math.cos(h), Math.sin(h)];
				let clear = true;
				for (let s = 0.7; clear && s <= OFFING + 0.6; s += 0.25) clear = openWater(w.villages, w.isLand, w.keepClear, berth.x + hx * s, berth.z + hz * s);
				if (clear) {
					heading = h;
					break;
				}
			}
			if (heading === null) continue;
			const [hx, hz] = [Math.cos(heading), Math.sin(heading)];
			const kind: BoatKind = v.kind === "fishing" ? (n === 0 && r() < 0.6 ? "dinghy" : r() < 0.5 ? "dinghy" : "skiff") : v.kind === "pearl" && r() < 0.5 ? "dinghy" : "skiff";
			const period = between(r, 300, 480);
			out.push({
				id: `${v.id}:boat${n}`,
				kind,
				village: index,
				berth: { x: berth.x, z: berth.z },
				out: heading,
				offing: { x: berth.x + hx * OFFING, z: berth.z + hz * OFFING },
				inner: { x: berth.x + hx * INNER, z: berth.z + hz * INNER },
				speed: kind === "dinghy" ? between(r, 0.95, 1.15) : between(r, 1.4, 1.75),
				period,
				phase: r() * period * 40,
				seed: hashOf(`${seed}:${v.id}:boat${n}`),
			});
		}
	});
	return out;
};

/** One trip: when it leaves the berth, the way out, how long it lies there, the way back to its inner turning point, and why it went. */
export interface Trip {
	leave: number;
	out: Line;
	stay: number;
	back: Line;
	/** Fishing at a spot, or lying off another village's jetty (by index). */
	to: number | "fish";
	seconds: { out: number; back: number; astern: number };
}
const PAUSE = 3;
const tripCache = new WeakMap<NpcBoat, Map<number, Trip | null>>();
/** Where a dinghy's sail will take it: not within about fifty degrees of the wind, either way, since it comes back the other way. */
const sailable = (from: Pt, to: Pt) => {
	const off = Math.abs(turnTo(Math.atan2(to.z - from.z, to.x - from.x), WIND_FROM));
	return off > 0.9 && off < Math.PI - 0.9;
};

/** The `k`th trip a boat makes, counting from the clock's 0, or null when it stays in. The same for the same boat and `k` every time. */
export const tripOf = (w: Waters, boat: NpcBoat, k: number): Trip | null => {
	let known = tripCache.get(boat);
	if (!known) tripCache.set(boat, (known = new Map<number, Trip | null>()));
	if (known.has(k)) return known.get(k)!;
	for (const old of known.keys()) if (Math.abs(old - k) > 3) known.delete(old);
	const trip = planTrip(w, boat, k);
	known.set(k, trip);
	return trip;
};
const planTrip = (w: Waters, boat: NpcBoat, k: number): Trip | null => {
	const r = randOf(hashOf(`${boat.seed}:trip:${k}`));
	const roll = r();
	if (roll < 0.15) return null;
	const most = (boat.period - 90) / 2;
	let way: Pt[] | null = null;
	let to: number | "fish" = "fish";
	if (roll < 0.4) {
		const home = w.villages[boat.village]!;
		const others = w.villages.flatMap((v, n) => (n !== boat.village && Math.hypot(v.x - home.x, v.z - home.z) < VISIT ? [n] : []));
		if (others.length) {
			const n = pick(r, others);
			const v = w.villages[n]!;
			// It lies off the jetty's end on the side away from the tie, clear of that village's own boats going out.
			const { ux, uz } = jettyOf(v);
			const side = Math.sign((v.jetty.tie.x - v.jetty.x) * -uz + (v.jetty.tie.z - v.jetty.z) * ux) || 1;
			const lie = { x: v.jetty.x + ux * 3 + uz * side * 1.2, z: v.jetty.z + uz * 3 - ux * side * 1.2 };
			if (openWater(w.villages, w.isLand, w.keepClear, lie.x, lie.z) && (boat.kind === "skiff" || sailable(boat.offing, lie))) {
				way = seaRoute(w, boat.offing, lie);
				if (way && lineOf(way).length / boat.speed > most) way = null;
				if (way) to = n;
			}
		}
	}
	for (let tries = 0; !way && tries < 12; tries++) {
		// A dinghy fishes across the wind, so it can reach out and reach back; a skiff goes where it likes, out from the jetty.
		const a = boat.kind === "dinghy" ? WIND_FROM + (Math.abs(turnTo(boat.out, WIND_FROM + Math.PI / 2)) < Math.PI / 2 ? 1 : -1) * (Math.PI / 2) + between(r, -0.5, 0.5) : boat.out + between(r, -1.3, 1.3);
		const d = between(r, FISHING.near, FISHING.far);
		const spot = { x: boat.offing.x + Math.cos(a) * d, z: boat.offing.z + Math.sin(a) * d };
		if (w.villages.some((v) => Math.hypot(v.x - spot.x, v.z - spot.z) < v.extent + 2)) continue;
		let clear = openWater(w.villages, w.isLand, w.keepClear, spot.x, spot.z);
		for (let n = 0; clear && n < 8; n++) clear = !w.isLand(spot.x + Math.cos((n * TAU) / 8) * 2.5, spot.z + Math.sin((n * TAU) / 8) * 2.5);
		if (!clear) continue;
		way = seaRoute(w, boat.offing, spot);
	}
	if (!way) return null;
	// Corners rounded as much as the water allows: a rounded corner cuts inside the way that was found clear.
	const smooth = (pts: Pt[]) => {
		for (const radius of [1.6, 0.8, 0.3]) {
			const line = lineOf(rounded(pts, radius));
			let clear = true;
			for (let s = 0; clear && s <= line.length; s += 0.4) {
				const at = alongLine(line, s);
				clear = far(at, boat.berth) < INNER - 0.1 || openWater(w.villages, w.isLand, w.keepClear, at.x, at.z);
			}
			if (clear) return line;
		}
		return lineOf(pts);
	};
	const out = smooth([boat.berth, ...way]);
	// Back by the same water to the offing, then in along the line it went out by to where it turns.
	const back = smooth([...way].reverse().concat(boat.inner));
	const seconds = { out: glide(out.length, boat.speed, RATE).seconds, back: glide(back.length, boat.speed, RATE).seconds, astern: glide(far(boat.inner, boat.berth), ASTERN.top, ASTERN.rate).seconds };
	const leave = between(r, 8, 50);
	const travel = seconds.out + seconds.back + PAUSE + seconds.astern;
	const stay = Math.min(to === "fish" ? between(r, 40, 120) : between(r, 30, 70), boat.period - 8 - leave - travel);
	if (stay < 10) return null;
	return { leave, out, stay, back, to, seconds };
};

export type BoatDoing = "moored" | "out" | "fishing" | "visiting" | "back" | "turning" | "in";
export interface BoatPose {
	x: number;
	z: number;
	/** Which way the bow points (radians, +x toward +z): `boat.face` takes minus this. */
	heading: number;
	speed: number;
	doing: BoatDoing;
	k: number;
}
/** Where a boat is at time `t` and what it is about. */
export const boatAt = (w: Waters, boat: NpcBoat, t: number): BoatPose => {
	const T = t + boat.phase;
	const k = Math.floor(T / boat.period);
	let u = T - k * boat.period;
	const moored: BoatPose = { x: boat.berth.x, z: boat.berth.z, heading: boat.out, speed: 0, doing: "moored", k };
	const trip = tripOf(w, boat, k);
	if (!trip || u < trip.leave) return moored;
	u -= trip.leave;
	const run = (line: Line, seconds: number, doing: BoatDoing): BoatPose => {
		const { s, speed } = glide(line.length, boat.speed, RATE).at(Math.min(u, seconds));
		const at = alongLine(line, s);
		return { x: at.x, z: at.z, heading: Math.atan2(at.dz, at.dx), speed, doing, k };
	};
	if (u < trip.seconds.out) return run(trip.out, trip.seconds.out, "out");
	u -= trip.seconds.out;
	if (u < trip.stay) return { ...alongEnd(trip.out), speed: 0, doing: trip.to === "fish" ? "fishing" : "visiting", k };
	u -= trip.stay;
	if (u < trip.seconds.back) return run(trip.back, trip.seconds.back, "back");
	u -= trip.seconds.back;
	if (u < PAUSE) {
		// Stopped off the jetty, swinging round to lie bow out before backing in.
		const came = alongEnd(trip.back).heading;
		const f = u / PAUSE;
		return { x: boat.inner.x, z: boat.inner.z, heading: came + turnTo(came, boat.out) * f * f * (3 - 2 * f), speed: 0, doing: "turning", k };
	}
	u -= PAUSE;
	if (u < trip.seconds.astern) {
		const long = far(boat.inner, boat.berth);
		const { s, speed } = glide(long, ASTERN.top, ASTERN.rate).at(u);
		const f = long > 0 ? s / long : 1;
		return { x: boat.inner.x + (boat.berth.x - boat.inner.x) * f, z: boat.inner.z + (boat.berth.z - boat.inner.z) * f, heading: boat.out, speed: -speed, doing: "in", k };
	}
	return moored;
};
const alongEnd = (line: Line) => {
	const at = alongLine(line, line.length);
	return { x: at.x, z: at.z, heading: Math.atan2(at.dz, at.dx) };
};

/** How a dinghy's sail is set at a heading for the village wind: the boom, and the heel, more as she goes faster. Lying still, the sail is let fly and she sits upright. */
export const sailSet = (heading: number, speed: number) => {
	const sail = pointOfSail(heading, WIND_FROM);
	if (Math.abs(speed) < 0.05) return { boom: sail.boom * 1.4, heel: 0 };
	return { boom: sail.boom, heel: Math.sign(sail.boom) * Math.min(0.22, 0.22 * sail.share * Math.min(1, Math.abs(speed) / 1.1)) };
};

// ---------------------------------------------------------------------------------------------------------------
// Drawing what is near
// ---------------------------------------------------------------------------------------------------------------

export interface NpcOptions {
	villages: readonly Village[];
	isLand: (x: number, z: number) => boolean;
	/** A new figure in the scene, its look chosen by `seed` (`bodies.body(...)`). */
	person: (seed: number) => Body;
	seed: number;
	/** Takes a figure out of the scene: `bodies.drop`. Without it the figure's group is dropped from the scene. */
	drop?: (body: Body) => void;
	/** Who is not at home, as `kind:trade` of the villages the missions run through: moved away, or aboard somebody's boat. */
	away?: () => readonly string[];
	/** Water the boats keep out of, in the world's frame: the town, the other bases. The world's middle if not given. */
	keepClear?: readonly (Pt & { r: number })[];
}
type Drawn = ReturnType<typeof createBoat>;
/** A figure faces +z; a boat's bow is +x of its own frame. */
const QUARTER = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
/** A skipper at the helm, as the boat has it: on the dinghy's side deck away from the sail with a hand on the tiller's
 * extension, or standing at the skiff's console with both on the wheel. Whether they sit. */
const atHelm = (crew: Body, boat: Drawn, boom: number) => {
	const at = boat.helm(boom > 0 ? -1 : 1);
	if (!at?.body) return false;
	crew.group.position.copy(at.body.at);
	crew.group.quaternion.copy(boat.attitude(crew.group.quaternion)).multiply(QUARTER);
	crew.group.updateMatrixWorld(true);
	const local = (grip: { at: THREE.Vector3 } | null) => (grip ? crew.group.worldToLocal(grip.at.clone()) : null);
	crew.steer?.({ seated: at.body.seated, feet: at.body.feet, left: local(at.left), right: local(at.right) });
	return at.body.seated;
};

/** The villagers and their boats, drawn round the player. Every point it is told or tells is in the world's own frame, before drift. */
export const createNpcs = (scene: TessellateScene, options: NpcOptions) => {
	const grounds = options.villages.map((v, n) => groundOf(v, n));
	const villagers = planVillagers(grounds, options.seed);
	const waters: Waters = { villages: options.villages, isLand: options.isLand, keepClear: options.keepClear ?? [{ x: 0, z: 0, r: 18 }] };
	const boats = planBoats(waters, options.seed);
	const drop = options.drop ?? ((body: Body) => scene.drop(body.group));
	const people = new Map<string, { body: Body; x: number; y: number; z: number; yaw: number; gait: Gait }>();
	const afloat = new Map<string, { boat: Drawn; kind: BoatKind; x: number; z: number; heading: number; boom: number; doing: BoatDoing; crew: Body | null; seated: boolean }>();
	let [dx, dz] = [0, 0];
	let clock = 0;
	let gone = false;
	let routine: Routine = "work";
	let eye: Pt | null = null;
	let held: string | null = null;
	// What each villager has made up their mind to: where each turn of theirs is bound (decided as the turn comes, by
	// the part of the day it came in), and how long they have been kept talking, which their own clock runs behind by.
	const minds = new Map<string, { bounds: Map<number, number>; lag: number }>();
	const mindOf = (who: Villager) => {
		let mind = minds.get(who.id);
		if (!mind) minds.set(who.id, (mind = { bounds: new Map(), lag: 0 }));
		return mind;
	};
	const poseOf = (who: Villager) => {
		const mind = mindOf(who);
		return villagerAt(who, clock - mind.lag, (k) => {
			let to = mind.bounds.get(k);
			if (to === undefined) {
				to = boundIn(who, k, routine);
				mind.bounds.set(k, to);
				for (const old of mind.bounds.keys()) if (old < k - 2) mind.bounds.delete(old);
			}
			return to;
		});
	};
	const awayNow = () => new Set(options.away?.() ?? []);
	const isAway = (who: Villager, away: ReadonlySet<string>) => who.ground.village.story && away.has(`${who.ground.village.kind}:${who.trade}`);
	/** At home with the door shut: at their own door, in a turn that sent them home. */
	const indoors = (who: Villager, pose: Pose) => pose.at === who.home && mindOf(who).bounds.get(pose.k) === who.home && routine === "home" && who.ground.places[who.home]!.kind === "door";

	const place = () => {
		for (const p of people.values()) p.body.group.position.set(p.x - dx, p.y, p.z - dz);
		for (const b of afloat.values()) {
			b.boat.moveTo(b.x - dx, b.z - dz);
			if (b.crew) b.seated = atHelm(b.crew, b.boat, b.boom);
		}
	};
	const ease = (dt: number, rate: number) => 1 - Math.exp(-rate * dt);

	return {
		/** Moves everyone on to time `time` (the clock that decides where they are), and draws those within about 40 units of `near`. */
		tick(time: number, dt: number, near: Pt, day: { routine?: Routine; eye?: Pt | null } = {}) {
			if (gone) return;
			clock = time;
			routine = day.routine ?? routine;
			eye = day.eye ?? null;
			// Somebody being talked to stays where they are: their own clock stops while the rest of the village's runs on.
			const kept = held ? villagers.find((who) => who.id === held) : undefined;
			if (kept) mindOf(kept).lag += dt;
			const keep = (d: number, drawn: boolean) => d < SHOW || (drawn && d < HIDE);

			// Boats first: each one under way has its skipper, who counts among the figures.
			const wantBoats = boats
				.map((b) => ({ b, home: options.villages[b.village]! }))
				.filter(({ home }) => Math.hypot(home.x - near.x, home.z - near.z) < HIDE + VISIT + 40)
				.map(({ b }) => ({ b, at: boatAt(waters, b, time) }))
				.map((o) => ({ ...o, d: Math.hypot(o.at.x - near.x, o.at.z - near.z) }))
				.filter((o) => keep(o.d, afloat.has(o.b.id)))
				.sort((a, b) => a.d - b.d)
				.slice(0, MOST_BOATS);
			const boatIds = new Set(wantBoats.map((o) => o.b.id));
			for (const [id, b] of afloat) {
				if (boatIds.has(id)) continue;
				b.boat.remove();
				if (b.crew) drop(b.crew);
				afloat.delete(id);
			}
			for (const { b, at } of wantBoats) {
				let drawn = afloat.get(b.id);
				if (!drawn) {
					drawn = { boat: createBoat(scene, b.kind), kind: b.kind, x: at.x, z: at.z, heading: at.heading, boom: sailSet(at.heading, 0).boom, doing: at.doing, crew: null, seated: true };
					afloat.set(b.id, drawn);
				}
				drawn.heading += turnTo(drawn.heading, at.heading) * ease(dt, 3);
				[drawn.x, drawn.z, drawn.doing] = [at.x, at.z, at.doing];
				drawn.boat.face(-drawn.heading);
				if (b.kind === "dinghy") {
					const set = sailSet(drawn.heading, at.speed);
					drawn.boom += (set.boom - drawn.boom) * ease(dt, 2.5);
					drawn.boat.trim(drawn.boom, set.heel);
				}
				const aboard = at.doing !== "moored";
				if (aboard && !drawn.crew) drawn.crew = options.person(hashOf(`${b.id}:skipper`));
				if (!aboard && drawn.crew) {
					drop(drawn.crew);
					drawn.crew = null;
				}
				if (drawn.crew) drawn.crew.pose(time, drawn.seated ? "sit" : "idle", 0);
			}
			const crews = [...afloat.values()].filter((b) => b.crew).length;

			// A villager's ways about the decks are found the first time they come near, one villager a frame.
			let finding = 1;
			const away = awayNow();
			const wantPeople = villagers
				.filter((who) => !isAway(who, away))
				.filter((who) => Math.hypot(who.ground.village.x - near.x, who.ground.village.z - near.z) < HIDE + who.ground.village.extent)
				.filter((who) => {
					if (who.reach) return true;
					if (finding <= 0) return false;
					finding--;
					reachable(who);
					return true;
				})
				.map((who) => ({ who, at: poseOf(who) }))
				.filter((o) => !indoors(o.who, o.at))
				.map((o) => ({ ...o, d: Math.hypot(o.at.x - near.x, o.at.z - near.z) }))
				.filter((o) => keep(o.d, people.has(o.who.id)))
				.sort((a, b) => a.d - b.d)
				.slice(0, Math.max(0, MOST_PEOPLE - crews));
			const peopleIds = new Set(wantPeople.map((o) => o.who.id));
			for (const [id, p] of people) {
				if (peopleIds.has(id)) continue;
				drop(p.body);
				people.delete(id);
			}
			for (const { who, at } of wantPeople) {
				let drawn = people.get(who.id);
				const y = villageGround([who.ground.village], at.x, at.z) ?? who.ground.village.platforms[0]!.top;
				if (!drawn) {
					drawn = { body: options.person(hashOf(who.id)), x: at.x, y, z: at.z, yaw: at.yaw, gait: at.gait };
					people.set(who.id, drawn);
				}
				// Standing, they turn to look at whoever comes near; the one being talked to faces who is talking.
				// Stopped on their way to be talked to, they stand, and turn round to whoever stopped them.
				const stopped = who.id === held && at.gait !== "sit";
				const gait = stopped ? "idle" : at.gait;
				const seen = eye && gait === "idle" && Math.hypot(eye.x - at.x, eye.z - at.z) < (stopped ? 2 : LOOKS) ? Math.atan2(eye.x - at.x, eye.z - at.z) : null;
				drawn.yaw += turnTo(drawn.yaw, seen ?? at.yaw) * ease(dt, gait === "walk" || gait === "run" ? 7 : seen === null ? 3 : stopped ? 9 : 5);
				[drawn.x, drawn.y, drawn.z, drawn.gait] = [at.x, y, at.z, gait];
				drawn.body.group.rotation.y = drawn.yaw;
				drawn.body.pose(time, gait, stopped ? 0 : at.speed);
			}
			place();
		},
		/** Slides everyone with the world under a town that has drifted `dx`, `dz`. */
		shift(x: number, z: number) {
			[dx, dz] = [x, z];
			place();
		},
		/** The villager nearest a point within `reach` who is out of doors, to talk to. Null if nobody is. */
		nearest(x: number, z: number, reach: number) {
			let best: { id: string; name: string; trade: string; face: number; village: string; x: number; z: number; turn: number } | null = null;
			let nearest = reach;
			const away = awayNow();
			for (const who of villagers) {
				const v = who.ground.village;
				if (Math.hypot(v.x - x, v.z - z) > reach + v.extent + 0.5) continue;
				if (!who.reach || isAway(who, away)) continue;
				const at = poseOf(who);
				if (indoors(who, at)) continue;
				const d = Math.hypot(at.x - x, at.z - z);
				if (d > nearest) continue;
				nearest = d;
				best = { id: who.id, name: who.name, trade: who.trade, face: who.face, village: v.id, x: at.x, z: at.z, turn: at.k };
			}
			return best;
		},
		/** Keeps a villager where they are, facing whoever is near, while they are talked to; null lets them go on. */
		hold(id: string | null) {
			held = id;
		},
		/** Who lives on a village, by trade: their name and face, where they are now and whether they are indoors. Null if it is not one of these villages. */
		roster(villageId: string) {
			const here = villagers.filter((who) => who.ground.village.id === villageId);
			if (!here.length) return null;
			return here.map((who) => {
				if (!who.reach) reachable(who);
				const at = poseOf(who);
				return { id: who.id, name: who.name, trade: who.trade, face: who.face, x: at.x, z: at.z, indoors: indoors(who, at), away: isAway(who, awayNow()), doing: at.at === undefined ? "walking" : who.ground.places[at.at]!.kind };
			});
		},
		/** The villages' boats that are drawn now, each where it is on the world's water. */
		boats: () => [...afloat].map(([id, b]) => ({ id, kind: b.kind, x: b.x, z: b.z })),
		/** For tests: who and what there is, and what is drawn. */
		debug() {
			return {
				villagers: villagers.length,
				boats: boats.length,
				routine,
				people: [...people].map(([id, p]) => ({ id, x: p.x, z: p.z, yaw: p.yaw, gait: p.gait, name: villagers.find((who) => who.id === id)?.name ?? "" })),
				afloat: [...afloat].map(([id, b]) => ({ id, kind: b.kind, x: b.x, z: b.z, doing: b.doing, crew: b.crew !== null })),
				planned: {
					villagers: villagers.map((who) => ({ id: who.id, name: who.name, trade: who.trade, village: who.ground.village.id })),
					boats: boats.map((b) => ({ id: b.id, kind: b.kind, village: options.villages[b.village]!.id })),
				},
			};
		},
		dispose() {
			for (const p of people.values()) drop(p.body);
			for (const b of afloat.values()) {
				b.boat.remove();
				if (b.crew) drop(b.crew);
			}
			people.clear();
			afloat.clear();
			gone = true;
		},
	};
};
export type Npcs = ReturnType<typeof createNpcs>;
