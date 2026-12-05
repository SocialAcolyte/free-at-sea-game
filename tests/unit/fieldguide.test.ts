import { describe, expect, it } from "vitest";
import { GUIDE, grownAt, growthStage } from "@/game/fieldguide";
import { REEF_GUIDE_IDS } from "@/game/reef";

describe("what settles on a module under the water", () => {
	it("comes a stage at a time: film, then shells, then the large growth", () => {
		expect([0, 0.4, 0.5, 1.9, 2, 4.9, 5, 60].map(growthStage)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
	});

	it("enters shells in the guide at the second stage, and coral in warm water or kelp in cold at the third", () => {
		expect(grownAt(1, true)).toEqual([]);
		expect(grownAt(2, true)).toEqual(["barnacle", "mussel"]);
		expect(grownAt(3, true)).toEqual(["barnacle", "mussel", "coral"]);
		expect(grownAt(3, false)).toEqual(["barnacle", "mussel", "kelp"]);
	});

	it("has every entry written up, each with its own id", () => {
		expect(new Set(GUIDE.map((one) => one.id)).size).toBe(GUIDE.length);
		for (const one of GUIDE) expect(one.text.length).toBeGreaterThan(60);
	});

	it("has an entry for every fish and animal of the reef", () => {
		const ids = new Set<string>(GUIDE.map((one) => one.id));
		for (const id of REEF_GUIDE_IDS) expect(ids.has(id), id).toBe(true);
	});
});
