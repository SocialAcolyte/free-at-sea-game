import { describe, expect, it } from "vitest";
import { createField } from "../../src/game/terrain/field";
import type { TerrainSpec } from "../../src/game/terrain/types";
import { fastest } from "./timing";

const ATOLL: TerrainSpec = { seed: 7, warmth: 0.9, land: 0.35, rugged: 0.1, depth: 14, reef: 0.9 };
const KARST: TerrainSpec = { seed: 11, warmth: 0.75, land: 0.6, rugged: 0.9, depth: 10, reef: 0.4 };
const COLD: TerrainSpec = { seed: 3, warmth: 0.1, land: 0.5, rugged: 0.6, depth: 16, reef: 0 };
const OPEN: TerrainSpec = { seed: 5, warmth: 0.5, land: 0, rugged: 0.3, depth: 12, reef: 0.5 };
const SPECS = [ATOLL, KARST, COLD, OPEN];

const grid = (step: number, reach = 260) => {
	const out: [number, number][] = [];
	for (let z = -reach; z <= reach; z += step) for (let x = -reach; x <= reach; x += step) out.push([x, z]);
	return out;
};

describe("terrain field", () => {
	it("is deterministic from the seed and differs between seeds", () => {
		const a = createField(KARST);
		const b = createField(KARST);
		const c = createField({ ...KARST, seed: 12 });
		let diff = 0;
		for (const [x, z] of grid(23)) {
			expect(a.sample(x, z)).toEqual(b.sample(x, z));
			diff += Math.abs(a.height(x, z) - c.height(x, z));
		}
		expect(diff).toBeGreaterThan(10);
	});

	it("makes islands when there is land, and none when there is not", () => {
		for (const spec of [ATOLL, KARST, COLD]) {
			const t = createField(spec);
			expect(t.islands.length).toBeGreaterThan(0);
			for (const isle of t.islands) {
				const s = t.sample(isle.x, isle.z);
				expect(s.height).toBeGreaterThan(0);
				expect(s.shore).toBeGreaterThan(0);
			}
		}
		expect(createField(OPEN).islands.length).toBe(0);
		expect(createField({ ...KARST, land: 1 }).islands.length).toBeGreaterThan(createField({ ...KARST, land: 0.2 }).islands.length);
	});

	it("never gives NaN, and keeps every field in range", () => {
		for (const spec of SPECS) {
			const t = createField(spec);
			const bad: string[] = [];
			for (const [x, z] of grid(9.7, 600)) {
				const s = t.sample(x, z);
				const fields = [s.height, s.slope, s.wet, s.light, s.warmth, s.shelter, s.shore, s.grain];
				if (!fields.every(Number.isFinite)) bad.push(`NaN at ${x},${z}`);
				if (s.slope < 0 || s.slope > 1) bad.push(`slope ${s.slope}`);
				if (s.light <= 0 || s.light > 1) bad.push(`light ${s.light}`);
				if (s.shelter < 0 || s.shelter > 1) bad.push(`shelter ${s.shelter}`);
				if (s.grain < 0 || s.grain >= 1) bad.push(`grain ${s.grain}`);
				if (s.height < -0.05 && s.wet !== 1) bad.push(`dry seabed at ${x},${z}`);
			}
			expect(bad.slice(0, 5)).toEqual([]);
		}
	});

	it("lays the open seabed at the spec's depth", () => {
		for (const spec of SPECS) {
			const t = createField(spec);
			const far = grid(37, 500).filter(([x, z]) => Math.hypot(x, z) > 420);
			const mean = far.reduce((sum, [x, z]) => sum + t.height(x, z), 0) / far.length;
			expect(mean).toBeLessThan(-spec.depth * 0.8);
			expect(mean).toBeGreaterThan(-spec.depth * 1.3);
		}
	});

	it("slopes shores down from land to the deep, and puts light where it is shallow", () => {
		const t = createField(COLD);
		const isle = t.islands[0]!;
		// Walk out from the middle: the land falls to the coast and on down to the open floor.
		let wentUnder = false;
		const heights: number[] = [];
		for (let d = 0; d < 260; d += 2) heights.push(t.height(isle.x + d, isle.z));
		expect(heights[0]!).toBeGreaterThan(0);
		expect(heights.at(-1)!).toBeLessThan(-COLD.depth * 0.6);
		for (const h of heights) if (h < 0) wentUnder = true;
		expect(wentUnder).toBe(true);
		// By distance from the coast: the beach face is shallow, the shelf deeper, the open sea deepest.
		const band = (lo: number, hi: number) => {
			const hs = grid(3)
				.map(([x, z]) => t.sample(x, z))
				.filter((s) => s.shore >= lo && s.shore < hi)
				.map((s) => s.height);
			return hs.reduce((a, b) => a + b, 0) / hs.length;
		};
		const face = band(-3, -0.5);
		const shelf = band(-25, -10);
		const open = band(-1000, -80);
		expect(face).toBeGreaterThan(-2);
		expect(face).toBeLessThan(0);
		expect(shelf).toBeLessThan(face);
		expect(open).toBeLessThan(shelf);
		const shallow = t.sample(isle.x, isle.z);
		const deep = t.sample(480, 480);
		expect(shallow.light).toBe(1);
		expect(deep.light).toBeLessThan(0.2);
	});

	it("puts reef only in warm water, and lagoons behind it", () => {
		const count = (spec: TerrainSpec) => {
			const t = createField(spec);
			let reef = 0;
			let lagoon = 0;
			for (const [x, z] of grid(3)) {
				const s = t.sample(x, z);
				if (s.ground === "reef") reef++;
				if (s.height < -0.5 && s.shelter > 0.85) lagoon++;
			}
			return { reef, lagoon };
		};
		const warm = count(ATOLL);
		expect(warm.reef).toBeGreaterThan(100);
		expect(warm.lagoon).toBeGreaterThan(20);
		expect(count({ ...ATOLL, warmth: 0.15 }).reef).toBe(0);
		expect(count({ ...ATOLL, reef: 0 }).reef).toBe(0);
	});

	it("makes cliffs only where the sea is rugged", () => {
		const cliffs = (spec: TerrainSpec) => {
			const t = createField(spec);
			let n = 0;
			for (const [x, z] of grid(2)) if (t.sample(x, z).ground === "cliff") n++;
			return n;
		};
		expect(cliffs({ ...KARST, rugged: 0.05 })).toBe(0);
		expect(cliffs(KARST)).toBeGreaterThan(50);
	});

	it("samples in about a microsecond", () => {
		const t = createField(KARST);
		let sink = 0;
		for (let i = 0; i < 20000; i++) sink += t.sample((i % 200) * 1.3 - 130, Math.floor(i / 200) * 1.3 - 65).height;
		// The same 200,000 points as ever, two thousand at a time (a few ms), and the fastest batch kept: load on the
		// machine slows some batches, never all of them, while a slower sample slows every one.
		const [batch, budget] = [2000, 4];
		let i = 0;
		const sampleBatch = () => {
			for (const end = i + batch; i < end; i++) sink += t.sample(((i * 7.31) % 520) - 260, ((i * 3.17) % 520) - 260).height;
			if (i >= 200000) i = 0;
		};
		const per = (fastest(sampleBatch, { budget: (budget * batch) / 1000, rounds: 100 }) * 1000) / batch;
		console.log(`terrain sample: ${per.toFixed(3)} µs`);
		expect(Number.isFinite(sink)).toBe(true);
		// The budget is about 1 µs; leave room for a slower machine.
		expect(per).toBeLessThan(budget);
	});
});
