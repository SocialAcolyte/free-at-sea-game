import { describe, expect, it } from "vitest";
import { CHUNK, Cover, KINDS, type Palette, placeKindByRule, STRIDE } from "@/game/scatter";
import { fit, GAPS, placeIn, ruleOf, RULES, scatterKinds, within } from "@/game/terrain/place";
import type { Ground, Placed, Sample, Terrain } from "@/game/terrain/types";

/**
 * A stub terrain until the generator's lands: one round island 30 units across the middle, rising to 3 at its
 * heart, a sheer cliff on its east (x > 18), a sandy shore, and a seabed falling to 8 deep by 50 out, reef on the
 * warm shallows and sand beyond. The lee (z > 0) is sheltered.
 */
const stub = (warmth: number, seed = 7): Terrain => {
	const sample = (x: number, z: number): Sample => {
		const r = Math.hypot(x, z);
		const shore = 30 - r;
		const cliff = x > 18 && shore > 0 && shore < 4;
		const height = shore > 0 ? (cliff ? Math.min(3, shore * 1.5) : Math.min(3, shore * 0.12)) : Math.max(-8, shore * 0.35);
		const slope = cliff ? 0.85 : shore > 0 ? 0.12 : r < 36 ? 0.25 : 0.1;
		const grain = (Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
		let ground: Ground;
		if (shore > 0) ground = cliff ? "cliff" : shore < 1.5 ? "sand" : Math.abs(grain) > 0.9 ? "rock" : "grass";
		else ground = r < 36 && warmth > 0.5 ? "reef" : Math.abs(grain) > 0.7 ? "rock" : "sand";
		return { height, slope, ground, wet: shore > 0 ? 0.5 : 1, light: height >= 0 ? 1 : Math.exp(height * 0.55), warmth, shelter: z > 0 ? 0.8 : 0.2, shore, island: shore > -20 ? 0 : -1, grain: Math.abs(grain) };
	};
	return { spec: { seed, warmth, land: 0.5, rugged: 0.5, depth: 8, reef: 0.5 }, sample, islands: [{ x: 0, z: 0, radius: 30, peak: 3 }] };
};

const lay = (terrain: Terrain, x0: number, z0: number, x1: number, z1: number, size = 8) => {
	const all: Placed[] = [];
	for (let z = z0; z < z1; z += size) for (let x = x0; x < x1; x += size) all.push(...placeIn(terrain, x, z, size));
	return all;
};
const warm = stub(0.85);
const cold = stub(0.15);
const warmAll = lay(warm, -48, -48, 48, 48);
const coldAll = lay(cold, -48, -48, 48, 48);
const of = (list: Placed[], kind: string) => list.filter((p) => p.kind === kind);

describe("rules", () => {
	it("are one row a kind, each with a model the game draws or a gap named", () => {
		expect(new Set(RULES.map((r) => r.kind)).size).toBe(RULES.length);
		for (const r of RULES) expect(Object.keys(r.draws).length).toBeGreaterThan(0);
		for (const kind of Object.keys(GAPS)) expect(ruleOf(kind)).toBeDefined();
	});
	it("fall off softly at a band's ends and are nothing outside it", () => {
		expect(within(0.5, [0, 1], 0.25)).toBe(1);
		expect(within(0.05, [0, 1], 0.25)).toBeCloseTo(0.2);
		expect(within(-0.1, [0, 1], 0.25)).toBe(0);
		expect(within(5, [3, Infinity], 0.3)).toBe(1);
	});
});

describe("placing a chunk", { timeout: 120000 }, () => {
	it("is the same every time, and differs between chunks and seeds", () => {
		expect(placeIn(warm, 8, 8, 8)).toEqual(placeIn(warm, 8, 8, 8));
		expect(placeIn(warm, 16, 8, 8)).not.toEqual(placeIn(warm, 8, 8, 8));
		expect(placeIn(stub(0.85, 8), 8, 8, 8)).not.toEqual(placeIn(warm, 8, 8, 8));
	});
	it("puts nothing outside its niche, nor outside its chunk", () => {
		for (const [terrain, list] of [
			[warm, warmAll],
			[cold, coldAll],
		] as const) {
			expect(list.length).toBeGreaterThan(500);
			for (const p of list) {
				const rule = ruleOf(p.kind);
				expect(rule).toBeDefined();
				expect(fit(rule!, terrain.sample(p.x, p.z))).toBeGreaterThan(0);
				expect(p.scale).toBeGreaterThan(0);
			}
		}
		for (const p of placeIn(warm, 0, 0, 8)) {
			expect(p.x).toBeGreaterThanOrEqual(0);
			expect(p.x).toBeLessThanOrEqual(8);
		}
	});
	it("keeps each kind at its spacing, and big things clear of one another", () => {
		const one = placeIn(warm, 8, 16, 8);
		for (const rule of RULES) {
			const list = of(one, rule.kind);
			for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) expect(Math.hypot(list[a]!.x - list[b]!.x, list[a]!.z - list[b]!.z)).toBeGreaterThanOrEqual(rule.spacing);
		}
	});
	it("grows no tree or plant on a cliff, and nothing green in deep, dark water", () => {
		for (const [terrain, list] of [
			[warm, warmAll],
			[cold, coldAll],
		] as const) {
			for (const p of list) {
				const s = terrain.sample(p.x, p.z);
				const form = ruleOf(p.kind)!.form;
				if (form === "tree" || form === "plant") expect(s.slope).toBeLessThan(0.6);
				if (s.ground === "cliff") expect(["cliffTuft", "outcrop"]).toContain(p.kind);
				if (form === "plant" || form === "coral" || form === "low") if (s.height < 0) expect(s.light).toBeGreaterThan(0.15);
			}
		}
		expect(of(warmAll, "cliffTuft").length).toBeGreaterThan(0);
	});
	it("keeps each kind within its budget in every chunk", () => {
		for (let z = -48; z < 48; z += 8) {
			for (let x = -48; x < 48; x += 8) {
				const one = placeIn(warm, x, z, 8);
				for (const rule of RULES) expect(of(one, rule.kind).length).toBeLessThanOrEqual(Math.max(1, Math.floor(rule.budget * 64)));
			}
		}
	});
});

describe("ecology", { timeout: 120000 }, () => {
	const meanShore = (terrain: Terrain, list: Placed[]) => list.reduce((sum, p) => sum + terrain.sample(p.x, p.z).shore, 0) / Math.max(1, list.length);
	it("follows the strand, the dune and the scrub inland", () => {
		const strand = meanShore(warm, of(warmAll, "driftwood"));
		const beach = meanShore(warm, of(warmAll, "beachGrass"));
		const shrub = meanShore(warm, of(warmAll, "shrub"));
		expect(of(warmAll, "driftwood").length).toBeGreaterThan(0);
		expect(strand).toBeLessThan(beach);
		expect(beach).toBeLessThan(shrub);
	});
	it("grows palms and coral where it is warm, conifers, tundra and kelp where it is cold", () => {
		expect(of(warmAll, "palm").length).toBeGreaterThan(0);
		expect(of(warmAll, "conifer").length).toBe(0);
		expect(of(coldAll, "palm").length).toBe(0);
		expect(of(coldAll, "conifer").length).toBeGreaterThan(0);
		expect(of(coldAll, "tundra").length).toBeGreaterThan(0);
		expect(of(warmAll, "branchCoral").length + of(warmAll, "brainCoral").length).toBeGreaterThan(0);
		expect(of(coldAll, "branchCoral").length).toBe(0);
		expect(of(coldAll, "kelp").length).toBeGreaterThan(0);
	});
	it("lays seagrass only in the lee, and rubble only at the foot of a drop", () => {
		const grass = of(coldAll, "seagrass");
		expect(grass.length).toBeGreaterThan(0);
		for (const p of grass) expect(p.z).toBeGreaterThan(0);
		for (const p of of(warmAll, "rubble")) {
			const h = warm.sample(p.x, p.z).height;
			let most = 0;
			for (let k = 0; k < 8; k++) most = Math.max(most, warm.sample(p.x + Math.cos((k / 8) * Math.PI * 2) * 0.6, p.z + Math.sin((k / 8) * Math.PI * 2) * 0.6).height - h);
			expect(most).toBeGreaterThanOrEqual(0.3);
		}
	});
	it("grows smaller toward the edges of a niche", () => {
		const shrubs = of(warmAll, "shrub").map((p) => [fit(ruleOf("shrub")!, warm.sample(p.x, p.z)), p.scale] as const);
		const edge = shrubs.filter(([f]) => f < 0.6);
		const heart = shrubs.filter(([f]) => f >= 1);
		const mean = (list: (readonly [number, number])[]) => list.reduce((s, [, v]) => s + v, 0) / Math.max(1, list.length);
		expect(edge.length).toBeGreaterThan(0);
		expect(mean(edge)).toBeLessThan(mean(heart));
	});
});

describe("feeding the land scatter", { timeout: 120000 }, () => {
	const palette: Palette = { grass: [0.4, 0.6, 0.3], fern: [0.3, 0.5, 0.2], pebbles: [0.6, 0.6, 0.6], shrub: [0.3, 0.5, 0.25], boulder: [0.55, 0.55, 0.52], driftwood: [1, 1, 1] };
	const ground = { height: () => 0, cover: () => Cover.open, blocked: () => false };
	it("lays each model only where one of its rule kinds may stand, the same every time", () => {
		const grass = KINDS.find((k) => k.model === "grass")!;
		expect(scatterKinds("grass")).toEqual(expect.arrayContaining(["meadow", "beachGrass", "duneGrass"]));
		let laid = 0;
		for (let cz = -8; cz < 8; cz++) {
			for (let cx = -8; cx < 8; cx++) {
				const list = placeKindByRule(warm, ground, cx, cz, palette, grass);
				const ruled = placeIn(warm, cx * CHUNK, cz * CHUNK, CHUNK, scatterKinds("grass"));
				expect(list).toEqual(placeKindByRule(warm, ground, cx, cz, palette, grass));
				for (let p = 0; p < list.length; p += STRIDE) {
					const [x, z] = [list[p] ?? 0, list[p + 2] ?? 0];
					expect(x).toBeGreaterThanOrEqual(cx * CHUNK);
					// Each copy is one the rules laid for one of the grass's kinds (the copies are kept in single floats).
					expect(ruled.some((q) => Math.abs(q.x - x) < 1e-3 && Math.abs(q.z - z) < 1e-3)).toBe(true);
					laid++;
				}
			}
		}
		expect(laid).toBeGreaterThan(100);
		// Phones lay fewer of the same.
		expect(placeKindByRule(warm, ground, 3, 3, palette, grass, 1.4).length).toBeLessThan(placeKindByRule(warm, ground, 3, 3, palette, grass).length);
	});
});
