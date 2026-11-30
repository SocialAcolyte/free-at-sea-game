/**
 * Ways across the water. The raft's berths are a hex grid, so the water round and between the decks is one too:
 * a boat or a tow finds its way from free cell to free cell, and never crosses a cell with a deck in it.
 * Plain numbers only, so it can be checked outside a browser.
 */
export interface Vec {
	x: number;
	z: number;
}
export interface Cell {
	q: number;
	r: number;
}

const SQRT3 = Math.sqrt(3);
const SIDES = [
	[1, 0],
	[1, -1],
	[0, -1],
	[-1, 0],
	[-1, 1],
	[0, 1],
] as const;

export const centreOf = (origin: Vec, q: number, r: number): Vec => ({ x: origin.x + SQRT3 * (q + r / 2), z: origin.z + 1.5 * r });

/** The hex cell a point on the water lies in. */
export const cellOf = (origin: Vec, p: Vec): Cell => {
	const fr = (p.z - origin.z) / 1.5;
	const fq = (p.x - origin.x) / SQRT3 - fr / 2;
	const fs = -fq - fr;
	let [q, r] = [Math.round(fq), Math.round(fr)];
	const s = Math.round(fs);
	const [dq, dr, ds] = [Math.abs(q - fq), Math.abs(r - fr), Math.abs(s - fs)];
	if (dq > dr && dq > ds) q = -r - s;
	else if (dr > ds) r = -q - s;
	return { q, r };
};

/** How near the stretch from `a` to `b` comes to point `c`. */
export const offLine = (a: Vec, b: Vec, c: Vec) => {
	const [dx, dz] = [b.x - a.x, b.z - a.z];
	const along = Math.min(1, Math.max(0, ((c.x - a.x) * dx + (c.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
	return Math.hypot(a.x + dx * along - c.x, a.z + dz * along - c.z);
};

const steps = (a: Cell, b: Cell) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;

/**
 * The way from `from` to `to` over free cells: the points to make for in turn, ending at `to` (or at the free cell
 * nearest it, if `to` itself is under a deck). `solid` are the centres of everything in the way and `room` how wide a
 * berth to give them on open stretches; between two decks a cell apart there is only the cell itself. Null if there
 * is no way through.
 */
export const lane = (origin: Vec, blocked: (q: number, r: number) => boolean, from: Vec, to: Vec, solid: readonly Vec[], room: number): Vec[] | null => {
	const clear = (a: Vec, b: Vec) => solid.every((c) => offLine(a, b, c) >= room);
	if (clear(from, to)) return [to];
	const start = cellOf(origin, from);
	let goal = cellOf(origin, to);
	let exact = true;
	if (blocked(goal.q, goal.r)) {
		// Under a deck: make for the free cell nearest the point instead.
		let best: Cell | null = null;
		let bestD = Infinity;
		for (let dq = -3; dq <= 3; dq++) {
			for (let dr = Math.max(-3, -dq - 3); dr <= Math.min(3, -dq + 3); dr++) {
				const [q, r] = [goal.q + dq, goal.r + dr];
				if (blocked(q, r)) continue;
				const c = centreOf(origin, q, r);
				const d = Math.hypot(c.x - to.x, c.z - to.z);
				if (d < bestD) {
					bestD = d;
					best = { q, r };
				}
			}
		}
		if (!best) return null;
		goal = best;
		exact = false;
	}
	if (start.q === goal.q && start.r === goal.r) return [exact ? to : centreOf(origin, goal.q, goal.r)];

	// The search keeps to the water round the raft and the two ends.
	let [q0, q1, r0, r1] = [Math.min(start.q, goal.q), Math.max(start.q, goal.q), Math.min(start.r, goal.r), Math.max(start.r, goal.r)];
	for (const c of solid) {
		const cell = cellOf(origin, c);
		[q0, q1, r0, r1] = [Math.min(q0, cell.q), Math.max(q1, cell.q), Math.min(r0, cell.r), Math.max(r1, cell.r)];
	}
	[q0, q1, r0, r1] = [q0 - 3, q1 + 3, r0 - 3, r1 + 3];
	const width = q1 - q0 + 1;
	const id = (c: Cell) => (c.r - r0) * width + (c.q - q0);
	const size = width * (r1 - r0 + 1);
	const cost = new Float64Array(size).fill(Infinity);
	const came = new Int32Array(size).fill(-1);
	const done = new Uint8Array(size);
	const open: Cell[] = [start];
	cost[id(start)] = 0;
	let found = false;
	while (open.length) {
		let pick = 0;
		let low = Infinity;
		for (let n = 0; n < open.length; n++) {
			const c = open[n] as Cell;
			const f = (cost[id(c)] as number) + steps(c, goal) * SQRT3;
			if (f < low) {
				low = f;
				pick = n;
			}
		}
		const at = open.splice(pick, 1)[0] as Cell;
		if (done[id(at)]) continue;
		done[id(at)] = 1;
		if (at.q === goal.q && at.r === goal.r) {
			found = true;
			break;
		}
		for (const [dq, dr] of SIDES) {
			const next = { q: at.q + dq, r: at.r + dr };
			if (next.q < q0 || next.q > q1 || next.r < r0 || next.r > r1 || blocked(next.q, next.r) || done[id(next)]) continue;
			const last = next.q === goal.q && next.r === goal.r;
			// Water with decks beside it costs more: a boat keeps a cell off the raft where it can.
			const crowd = last ? 0 : SIDES.filter(([aq, ar]) => blocked(next.q + aq, next.r + ar)).length;
			const g = (cost[id(at)] as number) + SQRT3 + 0.8 * crowd;
			if (g >= (cost[id(next)] as number)) continue;
			cost[id(next)] = g;
			came[id(next)] = id(at);
			open.push(next);
		}
	}
	if (!found) return null;
	const cells: Cell[] = [];
	for (let n = id(goal); n >= 0 && n !== id(start); n = came[n] as number) cells.unshift({ q: (n % width) + q0, r: Math.floor(n / width) + r0 });
	const points = [from, ...cells.map((c) => centreOf(origin, c.q, c.r))];
	if (exact) points[points.length - 1] = to;
	// Cut the corners that can be cut without coming too near a deck.
	const path: Vec[] = [];
	for (let i = 0; i < points.length - 1; ) {
		let j = i + 1;
		for (let k = points.length - 1; k > i + 1; k--) {
			if (clear(points[i] as Vec, points[k] as Vec)) {
				j = k;
				break;
			}
		}
		path.push(points[j] as Vec);
		i = j;
	}
	return path;
};
