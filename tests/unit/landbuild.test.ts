import { describe, expect, it } from "vitest";
import { DECK_Y, RISE } from "@/game/blocks";
import { grownShare, landStorey, plantingRestore, plantingSave, plantRefused, seedFrom, sizeOf, stageOf, type Planting, type Spot } from "@/game/landbuild";

const LAND: Spot = { land: 0.5, bed: -0.5, slope: 0.2, rock: false, warm: 0.9 };
const BED: Spot = { land: null, bed: -0.4, slope: 0.1, rock: false, warm: 0.9 };

describe("landStorey", () => {
	it("puts a part's foot on or just over the ground, never more than a hair into it", () => {
		for (const top of [0.36, 0.5, 0.61, 0.85, 1.3, 2.07]) {
			const foot = DECK_Y + landStorey(top) * RISE;
			expect(foot).toBeGreaterThanOrEqual(top - 0.04 * RISE - 1e-9);
			expect(foot - top).toBeLessThan(RISE);
		}
	});
	it("is storey 0 for ground at the level of the decks", () => expect(landStorey(DECK_Y)).toBe(0));
});

describe("plantRefused", () => {
	it("grows a palm on warm soil above the shore", () => expect(plantRefused("palm", LAND)).toBe(""));
	it("refuses land plants in the sea, on rock, too steep, at the wash and in the cold", () => {
		expect(plantRefused("palm", BED)).toBe("sea");
		expect(plantRefused("palm", { ...LAND, rock: true })).toBe("rock");
		expect(plantRefused("broadleaf", { ...LAND, slope: 1.2 })).toBe("steep");
		expect(plantRefused("palm", { ...LAND, land: 0.03 })).toBe("shore");
		expect(plantRefused("palm", { ...LAND, warm: 0.2 })).toBe("cold");
		expect(plantRefused("broadleaf", { ...LAND, warm: 0.2 })).toBe("");
	});
	it("lets grass go down to the sand by the water", () => expect(plantRefused("grass", { ...LAND, land: 0.05 })).toBe(""));
	it("grows seagrass on the seabed in light, not deep or ashore", () => {
		expect(plantRefused("seagrass", BED)).toBe("");
		expect(plantRefused("seagrass", { ...BED, bed: -2 })).toBe("deep");
		expect(plantRefused("seagrass", LAND)).toBe("land");
		expect(plantRefused("seagrass", { ...BED, warm: 0.05 })).toBe("cold");
	});
});

describe("growth", () => {
	const palm: Planting = { kind: "palm", x: 1, z: 2, day: 10 };
	it("grows over its days and stops when grown", () => {
		expect(grownShare(palm, 10)).toBe(0);
		expect(stageOf(palm, 10)).toBe(0);
		expect(stageOf(palm, 13)).toBe(1);
		expect(stageOf(palm, 16)).toBe(2);
		expect(grownShare(palm, 40)).toBe(1);
		expect(sizeOf(palm, 10)).toBeGreaterThan(0);
		expect(sizeOf(palm, 16)).toBeCloseTo(1);
	});
});

describe("seeds and saves", () => {
	it("gives a seed for what is gathered from plants", () => {
		expect(seedFrom("fruit")).toBe("palm");
		expect(seedFrom("kelp")).toBe("seagrass");
		expect(seedFrom("stone")).toBeNull();
	});
	it("saves and restores what is planted and carried, dropping what it cannot read", () => {
		const plants: Planting[] = [
			{ kind: "palm", x: 1.23456, z: -2, day: 3.5 },
			{ kind: "seagrass", x: 0, z: 0, day: 1 },
		];
		const saved = JSON.parse(
			JSON.stringify(
				plantingSave(
					plants,
					new Map([
						["palm", 2],
						["grass", 0],
					]),
				),
			),
		);
		saved.plants.push(["oak", 0, 0, 0], ["palm", null, 0, 0]);
		const back = plantingRestore(saved);
		expect(back.plants.map((p) => p.kind)).toEqual(["palm", "seagrass"]);
		expect(back.plants[0]?.x).toBeCloseTo(1.2346, 4);
		expect([...back.seeds]).toEqual([["palm", 2]]);
		expect(plantingRestore(undefined).plants).toEqual([]);
	});
});
