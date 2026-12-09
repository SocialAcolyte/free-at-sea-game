import { describe, expect, it } from "vitest";
import { seaway, type Vec } from "@/game/lanes";

/** How near the stretch from `a` to `b` comes to point `c`. */
const offLine = (a: Vec, b: Vec, c: Vec) => {
	const [dx, dz] = [b.x - a.x, b.z - a.z];
	const along = Math.min(1, Math.max(0, ((c.x - a.x) * dx + (c.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
	return Math.hypot(a.x + dx * along - c.x, a.z + dz * along - c.z);
};

describe("a way over open sea", () => {
	/** An island of radius `r` at a point. */
	const island = (cx: number, cz: number, r: number) => (x: number, z: number) => Math.hypot(x - cx, z - cz) < r;
	const length = (from: Vec, path: Vec[]) => path.reduce((sum, p, n) => sum + Math.hypot(p.x - (path[n - 1] ?? from).x, p.z - (path[n - 1] ?? from).z), 0);
	/** How near a path comes to a point. */
	const nearest = (from: Vec, path: Vec[], c: Vec) => Math.min(...path.map((p, n) => offLine(path[n - 1] ?? from, p, c)));

	it("is the straight line when nothing lies between", () => {
		const [from, to] = [
			{ x: 0, z: 0 },
			{ x: 70, z: 12 },
		];
		expect(seaway(from, to, () => false)).toEqual([to]);
		expect(seaway(from, to, island(30, 40, 10))).toEqual([to]);
	});

	it("goes round an island that lies across it, and ends where it was going", () => {
		const [from, to] = [
			{ x: 0, z: 0 },
			{ x: 70, z: 0 },
		];
		const land = island(35, 2, 12);
		const path = seaway(from, to, land);
		expect(path.at(-1)).toEqual(to);
		expect(path.length).toBeGreaterThan(1);
		expect(nearest(from, path, { x: 35, z: 2 })).toBeGreaterThanOrEqual(12 - 1.6);
		// Round it, not round the world.
		expect(length(from, path)).toBeLessThan(70 * 1.35);
		expect(length(from, path)).toBeGreaterThan(70);
		// No point of the way is on the land.
		let [px, pz] = [from.x, from.z];
		for (const p of path) {
			for (let k = 0; k <= 40; k++) expect(land(px + ((p.x - px) * k) / 40, pz + ((p.z - pz) * k) / 40)).toBe(false);
			[px, pz] = [p.x, p.z];
		}
	});

	it("goes round two things in turn, and between them where there is room", () => {
		const [from, to] = [
			{ x: 0, z: 0 },
			{ x: 90, z: 0 },
		];
		const land = (x: number, z: number) => island(25, -6, 10)(x, z) || island(62, 7, 11)(x, z);
		const path = seaway(from, to, land);
		expect(path.at(-1)).toEqual(to);
		expect(nearest(from, path, { x: 25, z: -6 })).toBeGreaterThanOrEqual(10 - 1.6);
		expect(nearest(from, path, { x: 62, z: 7 })).toBeGreaterThanOrEqual(11 - 1.6);
		expect(length(from, path)).toBeLessThan(90 * 1.3);
	});

	it("leaves from and arrives at a point that is itself hemmed in, and still arrives when there is no way round", () => {
		const [from, to] = [
			{ x: 0, z: 0 },
			{ x: 40, z: 0 },
		];
		// The far end is just inside a town's own keep-off ring.
		expect(seaway(from, to, island(42, 0, 4)).at(-1)).toEqual(to);
		// A wall across the whole sea: the boat comes straight on.
		expect(seaway(from, to, (x) => x > 18 && x < 22)).toEqual([to]);
	});
});
