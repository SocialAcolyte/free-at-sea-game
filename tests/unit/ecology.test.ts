import { describe, expect, it } from "vitest";
import { carrying, EcologyModel, groundOf, LIFE_KINDS, PATCH } from "../../src/game/ecology";

const warm = () => 1;
const cold = () => 0;

describe("ecology", () => {
	it("lays the same wild patch from the same seed, and another from another", () => {
		const a = new EcologyModel({ seed: 4, warmAt: warm }).wild(3, -2);
		const b = new EcologyModel({ seed: 4, warmAt: warm }).wild(3, -2);
		expect(b).toEqual(a);
		const kinds = new Set<string>();
		for (let seed = 1; seed < 30; seed++) kinds.add(groundOf(3, -2, seed, 1));
		expect(kinds.size).toBeGreaterThan(2);
	});

	it("grows coral in warm water and kelp in cold", () => {
		const count = (warmAt: () => number) => {
			const m = new EcologyModel({ seed: 7, warmAt });
			m.around(0, 0, 10, 13);
			return m.counts().plants;
		};
		const hot = count(warm);
		const chill = count(cold);
		expect(hot.branch + hot.brain + hot.table).toBeGreaterThan(20);
		expect(hot.kelp).toBe(0);
		expect(chill.kelp).toBeGreaterThan(20);
		expect(chill.branch + chill.brain + chill.table).toBe(0);
	});

	it("lets animals live with their homes: reef fish with coral, silverside with seagrass, crabs on rock", () => {
		const m = new EcologyModel({ seed: 2, warmAt: warm });
		const patch = { plants: [{ kind: "branch" as const, x: 0, z: 0, size: 0.2, grown: 1, turn: 0, tone: 0 }] };
		expect(carrying(patch, "damsel")).toBeGreaterThan(3);
		expect(carrying(patch, "silverside")).toBe(0);
		expect(carrying({ plants: [{ kind: "seagrass", x: 0, z: 0, size: 1, grown: 1, turn: 0, tone: 0 }] }, "silverside")).toBeGreaterThan(2);
		expect(carrying({ plants: [{ kind: "rock", x: 0, z: 0, size: 0.2, grown: 1, turn: 0, tone: 0 }] }, "crab")).toBeGreaterThan(1);
		void m;
	});

	it("grows a planted sprig and fills its patch with the fish it carries, toward what it can hold", () => {
		const m = new EcologyModel({ seed: 3, warmAt: warm });
		// Far off any wild patch's growth: a bare patch, emptied.
		const patch = m.patchAt(100 * PATCH + 0.75, 100 * PATCH + 0.75);
		patch.plants.length = 0;
		for (const kind of LIFE_KINDS) patch.pop[kind] = 0;
		const coral = m.plant("branch", 100 * PATCH + 0.75, 100 * PATCH + 0.75);
		expect(coral).not.toBeNull();
		expect(coral!.grown).toBeLessThan(0.1);
		const seen: number[] = [];
		for (let t = 0; t < 240; t++) {
			m.tick(1);
			if (t % 30 === 29) seen.push(patch.pop.damsel);
		}
		expect(coral!.grown).toBe(1);
		// The fish came, and kept coming, and level off at what the grown coral carries.
		expect(seen[0]).toBeGreaterThan(0);
		for (let n = 1; n < seen.length; n++) expect(seen[n]!).toBeGreaterThanOrEqual(seen[n - 1]! - 1e-6);
		expect(patch.pop.damsel).toBeLessThanOrEqual(carrying(patch, "damsel") + 1e-6);
		expect(patch.pop.damsel).toBeGreaterThan(carrying(patch, "damsel") * 0.5);
	});

	it("spreads a grown plant onto free bottom near it, and no further than the patch can hold", () => {
		const m = new EcologyModel({ seed: 5, warmAt: warm });
		const [x, z] = [200 * PATCH + 0.75, 200 * PATCH + 0.75];
		m.around(x, z, 3, 5);
		const patch = m.patchAt(x, z);
		patch.plants.length = 0;
		m.plant("seagrass", x, z, 1);
		for (let t = 0; t < 600; t++) m.tick(1);
		expect(patch.plants.filter((p) => p.kind === "seagrass").length).toBeGreaterThan(2);
		for (const p of m.patches.values()) expect(p.plants.length).toBeLessThanOrEqual(24);
	});

	it("does not plant on top of something, and keeps what a player touched when the eye goes far", () => {
		const m = new EcologyModel({ seed: 6, warmAt: warm });
		const [x, z] = [50 * PATCH + 0.7, 50 * PATCH + 0.7];
		m.patchAt(x, z).plants.length = 0;
		expect(m.plant("brain", x, z)).not.toBeNull();
		expect(m.plant("brain", x + 0.01, z)).toBeNull();
		m.release("crab", x, z, 5);
		m.around(-500, -500, 3, 5);
		expect(m.patchAt(x, z).plants.length).toBe(1);
		expect(m.patchAt(x, z).pop.crab).toBeGreaterThanOrEqual(5);
	});

	it("thins out what a patch cannot carry", () => {
		const m = new EcologyModel({ seed: 8, warmAt: warm });
		const [x, z] = [70 * PATCH + 0.7, 70 * PATCH + 0.7];
		const patch = m.patchAt(x, z);
		patch.plants.length = 0;
		m.release("perch", x, z, 10);
		for (let t = 0; t < 300; t++) m.tick(1);
		expect(patch.pop.perch).toBeLessThan(1);
	});

	it("is the same from the same seed, tick for tick", () => {
		const run = () => {
			const m = new EcologyModel({ seed: 9, warmAt: warm });
			m.around(0, 0, 6, 8);
			for (let t = 0; t < 120; t++) m.tick(0.5);
			return m.counts();
		};
		expect(run()).toEqual(run());
	});

	it("keeps what a player planted and let go through a save, and nothing wild", () => {
		const m = new EcologyModel({ seed: 12, warmAt: warm });
		m.around(0, 0, 6, 8);
		const [x, z] = [90 * PATCH + 0.7, 90 * PATCH + 0.7];
		m.patchAt(x, z).plants.length = 0;
		m.plant("branch", x, z);
		m.release("anthias", x + 0.3, z, 7);
		for (let t = 0; t < 30; t++) m.tick(1);
		const saved = JSON.parse(JSON.stringify(m.save())) as ReturnType<EcologyModel["save"]>;
		expect(saved.patches.length).toBe(1);
		const back = new EcologyModel({ seed: 12, warmAt: warm });
		back.restore(saved);
		const was = m.patchAt(x, z);
		const now = back.patchAt(x, z);
		expect(now.plants.map((p) => p.kind)).toEqual(was.plants.map((p) => p.kind));
		expect(now.plants[0]!.grown).toBeCloseTo(was.plants[0]!.grown, 2);
		expect(now.pop.anthias).toBeCloseTo(was.pop.anthias, 2);
		expect(now.touched && now.owned).toBe(true);
		// A save that has been tampered with loses only what cannot be read.
		back.restore([[1, 2, [[99, 0, 0, 1, 1, 0, 0]], [], 0]]);
		expect(back.patchAt(1 * PATCH + 0.1, 2 * PATCH + 0.1).plants.length).toBe(0);
	});

	it("tells when life first moves into something a player planted, once", () => {
		const m = new EcologyModel({ seed: 13, warmAt: warm });
		const [x, z] = [110 * PATCH + 0.7, 110 * PATCH + 0.7];
		const patch = m.patchAt(x, z);
		patch.plants.length = 0;
		for (const kind of LIFE_KINDS) patch.pop[kind] = 0;
		m.plant("branch", x, z);
		const told: string[] = [];
		for (let t = 0; t < 200; t++) {
			m.tick(1);
			told.push(...m.arrivals().map((a) => a.life));
		}
		expect(told).toContain("damsel");
		expect(told.filter((k) => k === "damsel").length).toBe(1);
	});

	it("clears a circle of the bottom: its growth taken, its animals frightened off, kept so through a save, and nothing spreads back", () => {
		const m = new EcologyModel({ seed: 14, warmAt: cold });
		const [x, z] = [130 * PATCH + 0.75, 130 * PATCH + 0.75];
		m.around(x, z, 4, 6);
		const patch = m.patchAt(x, z);
		patch.plants.length = 0;
		m.plant("seagrass", x, z, 1);
		m.plant("rock", x + 0.3, z);
		m.plant("kelp", x - 0.5, z, 1);
		m.release("crab", x, z, 6);
		const crabs = patch.pop.crab;
		expect(m.clear(x, z, 0.4)).toBe(2);
		expect(patch.plants.map((p) => p.kind)).toEqual(["kelp"]);
		expect(patch.pop.crab).toBeLessThan(crabs);
		expect(m.isCleared(x + 0.1, z)).toBe(true);
		expect(m.isCleared(x + 1, z)).toBe(false);
		for (let t = 0; t < 600; t++) m.tick(1);
		expect(patch.plants.every((p) => Math.hypot(p.x - x, p.z - z) > 0.4)).toBe(true);
		const back = new EcologyModel({ seed: 14, warmAt: cold });
		back.restore(JSON.parse(JSON.stringify(m.save())));
		expect(back.isCleared(x, z)).toBe(true);
		expect(back.patchAt(x, z).plants.every((p) => Math.hypot(p.x - x, p.z - z) > 0.4)).toBe(true);
	});
});
