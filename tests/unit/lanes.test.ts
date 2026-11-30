import { describe, expect, it } from "vitest";
import { cellOf, centreOf, lane, offLine, type Vec } from "@/game/lanes";

const ORIGIN = { x: 0, z: 0 };
const key = (q: number, r: number) => `${q},${r}`;
/** A raft of decks at the given cells: what the search is told is in the way, and where their middles are. */
const raft = (cells: [number, number][], origin: Vec = ORIGIN) => {
	const set = new Set(cells.map(([q, r]) => key(q, r)));
	return { blocked: (q: number, r: number) => set.has(key(q, r)), solid: cells.map(([q, r]) => centreOf(origin, q, r)) };
};
/** The cells within `n` steps of the middle. */
const disc = (n: number): [number, number][] => {
	const out: [number, number][] = [];
	for (let q = -n; q <= n; q++) for (let r = Math.max(-n, -q - n); r <= Math.min(n, -q + n); r++) out.push([q, r]);
	return out;
};
const ring = (n: number) => disc(n).filter(([q, r]) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2 === n);
/** How near a whole path comes to any deck's middle. */
const nearest = (from: Vec, path: Vec[], solid: readonly Vec[]) => {
	let least = Infinity;
	let at = from;
	for (const next of path) {
		for (const c of solid) least = Math.min(least, offLine(at, next, c));
		at = next;
	}
	return least;
};

describe("the hex grid", () => {
	it("puts each cell's middle back in that cell", () => {
		for (const origin of [ORIGIN, { x: 13.7, z: -4.2 }]) {
			for (const [q, r] of disc(6)) {
				const cell = cellOf(origin, centreOf(origin, q, r));
				// `+ 0` so that a −0 from the rounding reads as the 0 it is.
				expect({ q: cell.q + 0, r: cell.r + 0 }).toEqual({ q, r });
			}
		}
	});

	it("gives every point to the cell whose middle is nearest", () => {
		const cells = disc(5);
		for (let x = -4; x <= 4; x += 0.37) {
			for (let z = -4; z <= 4; z += 0.41) {
				const got = cellOf(ORIGIN, { x, z });
				const mine = centreOf(ORIGIN, got.q, got.r);
				const d = Math.hypot(mine.x - x, mine.z - z);
				for (const [q, r] of cells) {
					const c = centreOf(ORIGIN, q, r);
					expect(d).toBeLessThanOrEqual(Math.hypot(c.x - x, c.z - z) + 1e-9);
				}
			}
		}
	});

	it("sets neighbouring middles a deck's width apart", () => {
		const a = centreOf(ORIGIN, 0, 0);
		for (const [q, r] of ring(1)) {
			const b = centreOf(ORIGIN, q, r);
			expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(Math.sqrt(3));
		}
	});
});

describe("distance from a stretch of water", () => {
	it("is measured to the stretch, not to the line through it", () => {
		const [a, b] = [
			{ x: 0, z: 0 },
			{ x: 10, z: 0 },
		];
		expect(offLine(a, b, { x: 5, z: 3 })).toBeCloseTo(3);
		expect(offLine(a, b, { x: -4, z: 3 })).toBeCloseTo(5);
		expect(offLine(a, b, { x: 13, z: -4 })).toBeCloseTo(5);
		expect(offLine(a, b, { x: 7, z: 0 })).toBe(0);
	});

	it("is the plain distance when the stretch has no length", () => {
		expect(offLine({ x: 1, z: 1 }, { x: 1, z: 1 }, { x: 4, z: 5 })).toBeCloseTo(5);
	});
});

describe("a way across the water", () => {
	const room = 1.45;

	it("goes straight there over open water", () => {
		const to = { x: 20, z: 5 };
		expect(lane(ORIGIN, () => false, { x: -20, z: 0 }, to, [], room)).toEqual([to]);
		const { blocked, solid } = raft(disc(1));
		expect(lane(ORIGIN, blocked, { x: -20, z: 12 }, { x: 20, z: 12 }, solid, room)).toEqual([{ x: 20, z: 12 }]);
	});

	it("goes round a raft that is in the way, and ends where it was asked to", () => {
		for (const size of [0, 1, 2, 3]) {
			const { blocked, solid } = raft(disc(size));
			const [from, to] = [
				{ x: -14, z: 0.3 },
				{ x: 14, z: -0.2 },
			];
			const path = lane(ORIGIN, blocked, from, to, solid, room);
			expect(path, `raft of ${size}`).not.toBeNull();
			if (!path) continue;
			expect(path.at(-1)).toEqual(to);
			expect(path.length).toBeGreaterThan(1);
			for (const p of path) {
				const cell = cellOf(ORIGIN, p);
				expect(blocked(cell.q, cell.r)).toBe(false);
			}
			// A boat a cell off the raft is 1.5 from the nearest deck's middle; nothing may come nearer than that.
			expect(nearest(from, path, solid)).toBeGreaterThanOrEqual(room);
		}
	});

	it("takes about the shortest way round", () => {
		const { blocked, solid } = raft(disc(2));
		const [from, to] = [
			{ x: -12, z: 0 },
			{ x: 12, z: 0 },
		];
		const path = lane(ORIGIN, blocked, from, to, solid, room) ?? [];
		let length = 0;
		let at = from;
		for (const p of path) {
			length += Math.hypot(p.x - at.x, p.z - at.z);
			at = p;
		}
		expect(length).toBeGreaterThan(24);
		expect(length).toBeLessThan(24 * 1.35);
	});

	it("threads a channel one cell wide", () => {
		// Two slabs with a single free row (r = 0) between them.
		const cells: [number, number][] = [];
		for (let q = -4; q <= 4; q++) for (const r of [-2, -1, 1, 2]) cells.push([q - Math.round(r / 2), r]);
		const { blocked, solid } = raft(cells);
		const [from, to] = [centreOf(ORIGIN, -8, 0), centreOf(ORIGIN, 8, 0)];
		const path = lane(ORIGIN, blocked, from, to, solid, room);
		expect(path).not.toBeNull();
		expect(path?.at(-1)).toEqual(to);
	});

	it("makes for the nearest free water when asked for a point under a deck", () => {
		const { blocked, solid } = raft(disc(1));
		const to = centreOf(ORIGIN, 0, 0);
		const path = lane(ORIGIN, blocked, { x: -15, z: 0 }, to, solid, room);
		expect(path).not.toBeNull();
		const end = path?.at(-1) as Vec;
		const cell = cellOf(ORIGIN, end);
		expect(blocked(cell.q, cell.r)).toBe(false);
		// Two steps out from the middle of a seven-deck raft, the nearest free cell's middle is 3 away.
		expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeCloseTo(3, 5);
	});

	it("finds no way to water that is walled in", () => {
		// A ring of decks two cells out, with free water inside it.
		const { blocked, solid } = raft(ring(2));
		expect(lane(ORIGIN, blocked, { x: -15, z: 0 }, centreOf(ORIGIN, 0, 0), solid, room)).toBeNull();
		expect(lane(ORIGIN, blocked, centreOf(ORIGIN, 0, 0), { x: 15, z: 0 }, solid, room)).toBeNull();
	});

	it("finds no way to a point with no free water anywhere near it", () => {
		const { blocked, solid } = raft(disc(5));
		expect(lane(ORIGIN, blocked, { x: -25, z: 0 }, centreOf(ORIGIN, 0, 0), solid, room)).toBeNull();
	});

	it("stays put when it is already in the cell it was asked for", () => {
		const { blocked, solid } = raft([[1, 0]]);
		const to = { x: 0.2, z: 0.1 };
		expect(lane(ORIGIN, blocked, { x: -0.2, z: -0.1 }, to, solid, 5)).toEqual([to]);
	});

	it("works the same wherever the raft's origin is", () => {
		const origin = { x: 37.5, z: -12.25 };
		const here = raft(disc(2), origin);
		const there = raft(disc(2));
		const shift = (p: Vec) => ({ x: p.x + origin.x, z: p.z + origin.z });
		const a = lane(origin, here.blocked, shift({ x: -12, z: 0.3 }), shift({ x: 12, z: 0.1 }), here.solid, room);
		const b = lane(ORIGIN, there.blocked, { x: -12, z: 0.3 }, { x: 12, z: 0.1 }, there.solid, room);
		expect(a?.length).toBe(b?.length);
		a?.forEach((p, n) => {
			expect(p.x).toBeCloseTo((b?.[n]?.x ?? NaN) + origin.x, 6);
			expect(p.z).toBeCloseTo((b?.[n]?.z ?? NaN) + origin.z, 6);
		});
	});
});
