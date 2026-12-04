import { describe, expect, it } from "vitest";
import { GUIDE } from "@/game/fieldguide";
import { FLIERS, LIFE, MEMBERS, seaHeight } from "@/game/pelagic";
import { SPECIES } from "@/game/species";
import { MAPS } from "@/game/world";

describe("the open water's life", () => {
	it("has every species written up in the field guide, under the same id", () => {
		const ids = new Set(GUIDE.map((one) => one.id as string));
		for (const id of Object.keys(SPECIES)) expect(ids.has(id), id).toBe(true);
	});

	it("keeps life about the town in every climate, and only species there are models for", () => {
		for (const map of MAPS) {
			const life = LIFE[map.id];
			expect(life?.length, map.id).toBeGreaterThan(3);
			for (const { kind } of life ?? []) for (const one of MEMBERS(kind, map.id)) expect(one in SPECIES, `${map.id}: ${one}`).toBe(true);
		}
	});

	it("keeps warm-water animals out of the cold, and the cold's out of the warm", () => {
		const of = (climate: string) => new Set((LIFE[climate] ?? []).flatMap(({ kind }) => MEMBERS(kind, climate)));
		const cold = of("north-swell");
		for (const warm of ["sardine", "whaleshark", "moonjelly", "tuna", "sailfish", "hammerhead", "barracuda", "squid", "stinger"]) expect(cold.has(warm as never), warm).toBe(false);
		for (const climate of ["lagoon", "high-seas"]) for (const one of ["beluga", "narwhal", "harpseal", "lionsmane", "herring"]) expect(of(climate).has(one as never), `${climate}: ${one}`).toBe(false);
		expect(FLIERS).not.toContain("north-swell");
	});

	it("reads the sea's height as the shaders' swell does: still at no calm, and growing with it", () => {
		expect(Math.abs(seaHeight(3.1, -7.4, 12, 0))).toBe(0);
		expect(seaHeight(3.1, -7.4, 12, 6)).toBeCloseTo(6 * seaHeight(3.1, -7.4, 12, 1), 10);
		// All three trains at their crests together reach 0.805 for each unit of calm.
		let most = 0;
		for (let x = -60; x < 60; x += 0.7) for (let z = -60; z < 60; z += 0.7) most = Math.max(most, seaHeight(x, z, 0, 1));
		expect(most).toBeLessThanOrEqual(0.805);
		expect(most).toBeGreaterThan(0.6);
	});
});
