import { describe, expect, it } from "vitest";
import { blueNoise, CHUNK, Cover, type CoverId, type Ground, KINDS, kept, levelAt, type Palette, placeChunk, STRIDE } from "@/game/scatter";
import { boulderSdf, sculpt, sculptReady, sphere, surfaceNets, paintRock } from "@/game/sculpt";

const palette: Palette = { grass: [0.4, 0.6, 0.3], fern: [0.3, 0.5, 0.2], pebbles: [0.6, 0.6, 0.6], shrub: [0.3, 0.5, 0.25], boulder: [0.55, 0.55, 0.52], driftwood: [1, 1, 1] };
/** A test land: open grass on a gentle rise for x > 0, sand by the water, rock beyond x = 8, nothing for x < 0. */
const ground = (over: Partial<Ground> = {}): Ground => ({
	height: (x) => (x < 0 ? null : 0.1 + x * 0.05),
	cover: (x): CoverId => (x < 0 ? Cover.none : x < 2 ? Cover.sand : x < 8 ? Cover.open : Cover.rock),
	blocked: () => false,
	...over,
});
const each = (placed: Float32Array, visit: (x: number, y: number, z: number, s: number, h: number) => void) => {
	for (let p = 0; p < placed.length; p += STRIDE) visit(placed[p] ?? 0, placed[p + 1] ?? 0, placed[p + 2] ?? 0, placed[p + 4] ?? 0, placed[p + 5] ?? 0);
};

describe("blue noise", () => {
	it("keeps every point at least the spacing from every other, inside its square", () => {
		const points = blueNoise(7, 8, -4, 4, 0.3);
		expect(points.length / 2).toBeGreaterThan(60);
		for (let a = 0; a < points.length; a += 2) {
			expect(points[a]).toBeGreaterThanOrEqual(8);
			expect(points[a]).toBeLessThanOrEqual(12);
			for (let b = a + 2; b < points.length; b += 2) expect(Math.hypot((points[a] ?? 0) - (points[b] ?? 0), (points[a + 1] ?? 0) - (points[b + 1] ?? 0))).toBeGreaterThanOrEqual(0.3);
		}
	});
	it("is the same for the same seed, and not for another", () => {
		expect(blueNoise(3, 0, 0, 4, 0.4)).toEqual(blueNoise(3, 0, 0, 4, 0.4));
		expect(blueNoise(4, 0, 0, 4, 0.4)).not.toEqual(blueNoise(3, 0, 0, 4, 0.4));
	});
});

describe("placing a chunk", () => {
	it("is the same every time a chunk is laid", () => {
		expect(placeChunk(ground(), 11, 1, 0, palette)).toEqual(placeChunk(ground(), 11, 1, 0, palette));
		expect(placeChunk(ground(), 12, 1, 0, palette)).not.toEqual(placeChunk(ground(), 11, 1, 0, palette));
	});
	it("puts nothing off the land or on ground that grows nothing", () => {
		const off = placeChunk(ground(), 5, -1, 0, palette);
		for (const list of off) expect(list.length).toBe(0);
	});
	it("grows each kind only on its own ground, within its heights, and stands its foot on the ground", () => {
		const land = ground();
		for (let cx = 0; cx < 4; cx++) {
			placeChunk(land, 5, cx, 0, palette).forEach((list, n) => {
				const kind = KINDS[n];
				if (!kind) return;
				each(list, (x, y, z, s, h) => {
					expect(kind.on[land.cover(x, z)] ?? 0).toBeGreaterThan(0);
					const top = land.height(x, z) ?? -1;
					expect(top).toBeGreaterThanOrEqual(kind.high[0]);
					expect(top).toBeLessThanOrEqual(kind.high[1]);
					expect(y).toBeCloseTo(top - kind.sink * h, 4);
					expect(s).toBeGreaterThan(0);
				});
			});
		}
		// Driftwood only on the sand, grass all over the open ground.
		const sand = placeChunk(land, 5, 0, 0, palette)[KINDS.findIndex((k) => k.model === "driftwood")] ?? new Float32Array();
		each(sand, (x) => expect(x).toBeLessThan(2));
		const grass = placeChunk(land, 5, 1, 0, palette)[KINDS.findIndex((k) => k.model === "grass")] ?? new Float32Array();
		expect(grass.length / STRIDE).toBeGreaterThan(40);
	});
	it("stands nothing that needs room against what is solid, and nothing on a cliff", () => {
		const walled = ground({ blocked: () => true });
		placeChunk(walled, 5, 1, 0, palette).forEach((list, n) => {
			if ((KINDS[n]?.room ?? 0) > 0.03) expect(list.length).toBe(0);
		});
		const cliff = ground({ height: (x) => (x < 0 ? null : x * 4) });
		for (const list of placeChunk(cliff, 5, 1, 0, palette)) expect(list.length).toBe(0);
	});
	it("lays thinner on a phone", () => {
		const count = (thin: number) => placeChunk(ground(), 5, 1, 0, palette, KINDS, thin).reduce((sum, list) => sum + list.length, 0);
		expect(count(1.3)).toBeLessThan(count(1) * 0.8);
	});
	it("covers a chunk's own square only", () => {
		for (const list of placeChunk(ground(), 9, 2, 3, palette)) each(list, (x, _y, z) => expect([x >= 2 * CHUNK && x <= 3 * CHUNK, z >= 3 * CHUNK && z <= 4 * CHUNK]).toEqual([true, true]));
	});
});

describe("distance", () => {
	it("thins each kind out toward its reach and draws the sculpted ones coarser further off", () => {
		for (const kind of KINDS) {
			expect(kept(kind, 0)).toBe(1);
			expect(kept(kind, kind.far)).toBe(0);
			expect(kept(kind, kind.far * 0.8)).toBeLessThan(kept(kind, kind.far * 0.5));
		}
		const boulder = KINDS.find((k) => k.model === "boulder");
		expect(boulder && [levelAt(boulder, 1), levelAt(boulder, 10), levelAt(boulder, 25)]).toEqual([0, 1, 2]);
	});
});

describe("sculpting", () => {
	it("meshes a ball into a closed surface on its skin", () => {
		const { positions, index } = surfaceNets((x, y, z) => sphere(x, y, z, 0.8), [-1, -1, -1], [1, 1, 1], 16);
		expect(index.length % 3).toBe(0);
		for (let i = 0; i < positions.length; i += 3) expect(Math.hypot(positions[i] ?? 0, positions[i + 1] ?? 0, positions[i + 2] ?? 0)).toBeCloseTo(0.8, 1);
		// Closed: every edge is shared by exactly two triangles.
		const edges = new Map<string, number>();
		for (let t = 0; t < index.length; t += 3) {
			for (let k = 0; k < 3; k++) {
				const [a, b] = [index[t + k] ?? 0, index[t + ((k + 1) % 3)] ?? 0];
				const key = a < b ? `${a},${b}` : `${b},${a}`;
				edges.set(key, (edges.get(key) ?? 0) + 1);
			}
		}
		for (const n of edges.values()) expect(n).toBe(2);
	});
	it("brings a boulder down to coarser levels, each far fewer triangles than the last", async () => {
		await sculptReady();
		const rock = sculpt(
			boulderSdf(0),
			[
				[-0.75, -0.06, -0.7],
				[0.6, 0.8, 0.7],
			],
			24,
			paintRock,
		);
		expect(rock.levels.length).toBe(3);
		expect(rock.triangles[0]).toBeGreaterThan(1000);
		expect(rock.triangles[1] ?? 0).toBeLessThan((rock.triangles[0] ?? 0) * 0.4);
		expect(rock.triangles[2] ?? 0).toBeLessThan((rock.triangles[1] ?? 0) * 0.5);
		// Sat on the ground: nothing of it below its foot.
		const at = rock.levels[0]?.getAttribute("position");
		for (let i = 0; i < (at?.count ?? 0); i++) expect(at?.getY(i) ?? 0).toBeGreaterThan(-0.08);
	});
});
