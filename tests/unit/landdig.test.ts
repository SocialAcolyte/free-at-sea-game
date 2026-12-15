import { describe, expect, it } from "vitest";
import { createDigField, freshSpoil, type LayerId, rateOf, spoilOut, WORK_TOOLS, YIELD } from "@/game/dig";
import { dugFace, Faces } from "@/game/scenery";

/** A flat face of land half a unit over the sea: three corners and their paint. */
const FLAT = [0, 0.5, 0, 1, 0.5, 0, 0, 0.5, 1];
const GRASS = [0.3, 0.6, 0.2, 0.3, 0.6, 0.2, 0.3, 0.6, 0.2];

describe("the land dug", () => {
	it("is drawn as many small faces, let down where it is dug and meeting the land round it where it is not", () => {
		const field = createDigField();
		for (let n = 0; n < 12; n++) field.lower(0.3, 0.3, WORK_TOOLS.shovel.radius, rateOf(WORK_TOOLS.shovel, 0) * 0.45);
		const out = { position: [] as number[], normal: [] as number[], tint: [] as number[] };
		dugFace(FLAT, GRASS, (x, z) => field.at(x, z), out);
		expect(out.position.length / 9).toBeGreaterThan(100);
		let [low, onEdge] = [Infinity, 0];
		for (let i = 0; i < out.position.length; i += 3) {
			const [x, y, z] = [out.position[i]!, out.position[i + 1]!, out.position[i + 2]!];
			low = Math.min(low, y);
			// On the face's own edges nothing is dug: they lie where they were, and meet the faces next to them.
			if (Math.abs(x) < 1e-9 || Math.abs(z) < 1e-9 || Math.abs(x + z - 1) < 1e-9) {
				expect(y).toBeCloseTo(0.5, 6);
				onEdge++;
			}
		}
		expect(onEdge).toBeGreaterThan(0);
		// A pit metres deep, under the sea's level: the sea comes into it.
		expect(low).toBeLessThan(0);
		expect(low).toBeGreaterThanOrEqual(0.5 + field.at(0.3, 0.3) - 1e-6);
		// Every face is wound to the sky, and the pit is fresh earth, not grass.
		for (let i = 1; i < out.normal.length; i += 3) expect(out.normal[i]).toBeGreaterThan(0);
		const deepest = out.position.findIndex((v, i) => i % 3 === 1 && v === low);
		expect(out.tint[deepest - 1 + 1]!).toBeLessThan(0.6);
	});

	it("is not dug at all where nothing is: the face comes back as it was", () => {
		const out = { position: [] as number[], normal: [] as number[], tint: [] as number[] };
		dugFace(FLAT, GRASS, () => 0, out);
		for (let i = 1; i < out.position.length; i += 3) expect(out.position[i]).toBeCloseTo(0.5, 9);
		for (let i = 0; i < out.tint.length; i += 3) expect(out.tint.slice(i, i + 3)).toEqual([0.3, 0.6, 0.2].map((v) => expect.closeTo(v, 9)));
	});

	it("keeps its flank far under the water as somewhere nothing passes into, though it is not ground to stand on", () => {
		const land = new Faces();
		land.deep = new Faces(-Infinity);
		// A beach above the water, and the flank going down from it toward the seabed.
		land.add([0, 0.2, 0], [4, 0.2, 0], [0, 0.2, 4]);
		land.add([10, -3, 0], [14, -6, 0], [10, -3, 4]);
		expect(land.at(1, 1)).toBeCloseTo(0.2, 6);
		expect(land.at(11, 1)).toBeNull();
		expect(land.deep.at(11, 1)).toBeLessThan(-3);
		expect(land.deep.at(11, 1)).toBeGreaterThan(-6);
		expect(land.deep.at(1, 1)).toBeNull();
	});

	it("turns up an aquamarine about once in fifty cubic metres of the ore rock over bedrock, and never from shallower ground", () => {
		// A fair roll that is the same every run.
		let seed = 7;
		const roll = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
		/** Drills a shaft's worth of strokes into one layer: the gems found and the rock broken, m³. */
		const drill = (layer: LayerId) => {
			const [field, spoil] = [createDigField(), freshSpoil()];
			let [gems, rock] = [0, 0];
			for (let n = 0; n < 4000; n++) {
				const x = (n % 40) * 0.5;
				const got = field.lower(x, 0, WORK_TOOLS.drill.radius, rateOf(WORK_TOOLS.drill, 1) / 30, () => 1, 5, true);
				rock += got.rock;
				gems += spoilOut(spoil, got.sand, got.rock, 0.3, roll, layer).gem ?? 0;
			}
			return { gems, rock };
		};
		const deep = drill("ore");
		expect(deep.rock).toBeGreaterThan(1000);
		const expected = deep.rock * YIELD.gem;
		expect(deep.gems).toBeGreaterThan(expected * 0.6);
		expect(deep.gems).toBeLessThan(expected * 1.4);
		// Rare: far fewer than the ore that comes up with them.
		expect(YIELD.gem).toBeLessThanOrEqual(0.02);
		for (const layer of ["sand", "clay", "stone"] as const) expect(drill(layer).gems).toBe(0);
	});
});
