/**
 * Surface nets over a sampled grid, for meshes made a block at a time that must meet their neighbours without a seam.
 *
 * sculpt.ts `surfaceNets` meshes one closed model in one box, so it can drop the edges at the box's rim. A field cut
 * into chunks (caves.ts) cannot: each chunk must own exactly the grid edges whose first point lies in it, and still
 * see the cells one beyond its own on every side to place the vertices of those edges' quads. Here the grid is
 * sampled one point past the chunk on the low side and two past it on the high side, and only the owned edges make
 * quads, so two chunks side by side put the same vertex in a shared cell and neither draws the other's faces.
 *
 * Pure: no three.js. The field is below 0 inside (rock), above 0 outside; each quad faces out of the inside.
 */

/**
 * Meshes a grid of `side`³ samples (x fastest, then y, then z), its point (0, 0, 0) at `origin`, `step` apart. Only
 * grid edges whose first point has every index in `[lo, hi)` make quads, and only those `keep` lets through (handed
 * the indices of the edge's inside and outside points). Positions are in the field's frame; the index lists triangles.
 */
export const surfaceNetsOwned = (
	field: Float32Array,
	side: number,
	origin: readonly [number, number, number],
	step: number,
	lo: number,
	hi: number,
	keep: (inside: number, outside: number) => boolean = () => true,
) => {
	const n = side - 1;
	const at = (i: number, j: number, k: number) => field[i + side * (j + side * k)] ?? 1;
	const cellOf = new Int32Array(n * n * n).fill(-1);
	const positions: number[] = [];
	const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1] as const);
	const edges = [
		[0, 1],
		[2, 3],
		[4, 5],
		[6, 7],
		[0, 2],
		[1, 3],
		[4, 6],
		[5, 7],
		[0, 4],
		[1, 5],
		[2, 6],
		[3, 7],
	] as const;
	// A vertex is wanted only in cells next to an owned edge: those from lo - 1 to hi - 1 on each side.
	const [c0, c1] = [Math.max(0, lo - 1), Math.min(n - 1, hi - 1)];
	const v = new Float64Array(8);
	for (let k = c0; k <= c1; k++)
		for (let j = c0; j <= c1; j++)
			for (let i = c0; i <= c1; i++) {
				let inside = 0;
				for (let c = 0; c < 8; c++) {
					const [a, b, d] = corners[c]!;
					v[c] = at(i + a, j + b, k + d);
					if (v[c]! < 0) inside++;
				}
				if (inside === 0 || inside === 8) continue;
				let [sx, sy, sz, count] = [0, 0, 0, 0];
				for (const [e0, e1] of edges) {
					const [d0, d1] = [v[e0]!, v[e1]!];
					if (d0 < 0 === d1 < 0) continue;
					const t = d0 / (d0 - d1);
					const [p, q] = [corners[e0]!, corners[e1]!];
					sx += p[0] + (q[0] - p[0]) * t;
					sy += p[1] + (q[1] - p[1]) * t;
					sz += p[2] + (q[2] - p[2]) * t;
					count++;
				}
				cellOf[i + n * (j + n * k)] = positions.length / 3;
				positions.push(origin[0] + (i + sx / count) * step, origin[1] + (j + sy / count) * step, origin[2] + (k + sz / count) * step);
			}
	const index: number[] = [];
	const cell = (i: number, j: number, k: number) => (i < 0 || j < 0 || k < 0 || i >= n || j >= n || k >= n ? -1 : (cellOf[i + n * (j + n * k)] ?? -1));
	const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
		if (a < 0 || b < 0 || c < 0 || d < 0) return;
		// Wound so the face looks out of the inside (the other way from sculpt.ts's, which three draws from either side).
		if (flip) index.push(a, b, c, a, c, d);
		else index.push(a, c, b, a, d, c);
	};
	const id = (i: number, j: number, k: number) => i + side * (j + side * k);
	for (let k = lo; k < hi; k++)
		for (let j = lo; j < hi; j++)
			for (let i = lo; i < hi; i++) {
				const here = at(i, j, k) < 0;
				const me = id(i, j, k);
				const cross = (other: number) => here !== (field[other] ?? 1) < 0 && (here ? keep(me, other) : keep(other, me));
				if (cross(id(i + 1, j, k))) quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), here);
				if (cross(id(i, j + 1, k))) quad(cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1), here);
				if (cross(id(i, j, k + 1))) quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), here);
			}
	return { positions: new Float32Array(positions), index: new Uint32Array(index) };
};
