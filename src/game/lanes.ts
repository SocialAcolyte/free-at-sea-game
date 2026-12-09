/**
 * Ways across the water: a boat's course over open sea round whatever lies in the way. Plain numbers only, so it can
 * be checked outside a browser.
 */
export interface Vec {
	x: number;
	z: number;
}

/**
 * A way over open sea from `from` to `to` that keeps off whatever `blocked` says is in the way (land, another
 * town's decks): the points to make for in turn, ending at `to`. The water is searched on a square grid of `cell`
 * metres laid from `from`; the two ends are taken as free whatever stands there. With no way round within `spread`
 * cells of the straight line, the straight line is what comes back: a boat that cannot get round still arrives.
 */
export const seaway = (from: Vec, to: Vec, blocked: (x: number, z: number) => boolean, cell = 3, spread = 14): Vec[] => {
	const open = (a: Vec, b: Vec) => {
		const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (cell * 0.5)));
		for (let k = 1; k < n; k++) if (blocked(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n)) return false;
		return true;
	};
	if (open(from, to)) return [to];
	const at = (i: number, j: number): Vec => ({ x: from.x + i * cell, z: from.z + j * cell });
	const goal = { i: Math.round((to.x - from.x) / cell), j: Math.round((to.z - from.z) / cell) };
	const [i0, i1, j0, j1] = [Math.min(0, goal.i) - spread, Math.max(0, goal.i) + spread, Math.min(0, goal.j) - spread, Math.max(0, goal.j) + spread];
	const width = i1 - i0 + 1;
	const id = (i: number, j: number) => (j - j0) * width + (i - i0);
	const size = width * (j1 - j0 + 1);
	const cost = new Float64Array(size).fill(Infinity);
	const came = new Int32Array(size).fill(-1);
	const done = new Uint8Array(size);
	const shut = new Int8Array(size).fill(-1);
	const free = (i: number, j: number) => {
		if ((i === 0 && j === 0) || (i === goal.i && j === goal.j)) return true;
		const n = id(i, j);
		if (shut[n] === -1) {
			const p = at(i, j);
			shut[n] = blocked(p.x, p.z) ? 1 : 0;
		}
		return shut[n] === 0;
	};
	const open_: number[] = [id(0, 0)];
	cost[id(0, 0)] = 0;
	let found = false;
	while (open_.length) {
		let pick = 0;
		let low = Infinity;
		for (let n = 0; n < open_.length; n++) {
			const c = open_[n] as number;
			const [ci, cj] = [(c % width) + i0, Math.floor(c / width) + j0];
			const f = (cost[c] as number) + Math.hypot(goal.i - ci, goal.j - cj);
			if (f < low) {
				low = f;
				pick = n;
			}
		}
		const c = open_.splice(pick, 1)[0] as number;
		if (done[c]) continue;
		done[c] = 1;
		const [ci, cj] = [(c % width) + i0, Math.floor(c / width) + j0];
		if (ci === goal.i && cj === goal.j) {
			found = true;
			break;
		}
		for (let di = -1; di <= 1; di++) {
			for (let dj = -1; dj <= 1; dj++) {
				if (!di && !dj) continue;
				const [ni, nj] = [ci + di, cj + dj];
				if (ni < i0 || ni > i1 || nj < j0 || nj > j1 || done[id(ni, nj)] || !free(ni, nj)) continue;
				// No cutting a corner between two blocked cells.
				if (di && dj && (!free(ci + di, cj) || !free(ci, cj + dj))) continue;
				const g = (cost[c] as number) + Math.hypot(di, dj);
				if (g >= (cost[id(ni, nj)] as number)) continue;
				cost[id(ni, nj)] = g;
				came[id(ni, nj)] = c;
				open_.push(id(ni, nj));
			}
		}
	}
	if (!found) return [to];
	const points: Vec[] = [];
	for (let n = id(goal.i, goal.j); n >= 0 && n !== id(0, 0); n = came[n] as number) points.unshift(at((n % width) + i0, Math.floor(n / width) + j0));
	points.unshift(from);
	points[points.length - 1] = to;
	// Cut every corner that can be cut over open water.
	const path: Vec[] = [];
	for (let i = 0; i < points.length - 1; ) {
		let j = i + 1;
		for (let k = points.length - 1; k > i + 1; k--) {
			if (open(points[i] as Vec, points[k] as Vec)) {
				j = k;
				break;
			}
		}
		path.push(points[j] as Vec);
		i = j;
	}
	return path;
};
