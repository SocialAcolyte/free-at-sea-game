import { describe, expect, it } from "vitest";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { box, painted } from "@/game/shapes";
import { solidAt, solidOf } from "@/game/models";

describe("what is solid on a deck", () => {
	it("a wall stops a walker, the floor beside it does not, and a house's inside is solid too", () => {
		// Four walls of a room, with nothing drawn inside it.
		const room = mergeGeometries([
			painted(box(0.4, 0.3, 0.02, 0, 0.15, -0.2), [1, 1, 1]),
			painted(box(0.4, 0.3, 0.02, 0, 0.15, 0.2), [1, 1, 1]),
			painted(box(0.02, 0.3, 0.4, -0.2, 0.15, 0), [1, 1, 1]),
			painted(box(0.02, 0.3, 0.4, 0.2, 0.15, 0), [1, 1, 1]),
		]);
		const mask = solidOf(room);
		expect(solidAt(mask, 0.2, 0)).toBe(true);
		expect(solidAt(mask, 0, 0)).toBe(true);
		expect(solidAt(mask, 0.5, 0)).toBe(false);
		expect(solidAt(solidOf(room, 0, false), 0, 0)).toBe(false);
	});
	it("what is underfoot or overhead is walked over or under", () => {
		const mask = solidOf(mergeGeometries([painted(box(1, 0.02, 1, 0, 0.01, 0), [1, 1, 1]), painted(box(1, 0.05, 1, 0, 0.5, 0), [1, 1, 1])]));
		expect(solidAt(mask, 0, 0)).toBe(false);
	});
});
