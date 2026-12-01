import { describe, expect, it } from "vitest";
import { chestsFrom, putIn, takeOut } from "@/game/chests";

describe("a chest", () => {
	it("takes everything in the bag", () => {
		const bag = new Map([
			["fish", 3],
			["wood", 2],
		]);
		const chest = new Map([["fish", 1]]);
		expect(putIn(bag, chest)).toBe(5);
		expect(bag.size).toBe(0);
		expect([...chest]).toEqual([
			["fish", 4],
			["wood", 2],
		]);
	});
	it("gives back only what the bag has room for, and keeps the rest", () => {
		const chest = new Map([
			["fish", 4],
			["wood", 6],
		]);
		const bag = new Map<string, number>();
		expect(takeOut(chest, bag, 7)).toBe(7);
		expect([...bag]).toEqual([
			["fish", 4],
			["wood", 3],
		]);
		expect([...chest]).toEqual([["wood", 3]]);
		expect(takeOut(chest, bag, 0)).toBe(0);
	});
	it("is read back from a save, and a broken one is left out", () => {
		const good = [
			{ id: "a", at: { on: "land", x: 1, z: 2 }, yaw: 0, items: [["fish", 1]] },
			{ id: "b", at: { on: "deck", deck: 3, dx: 0.1, dz: -0.2, y: 0, dock: false }, yaw: 1, items: [] },
			{ id: "c", at: { on: "boat", ahead: -0.2, side: 0 }, yaw: 0, items: [] },
		];
		const bad = [null, { id: "d", at: { on: "sky" }, yaw: 0, items: [] }, { id: "e", at: { on: "land", x: "1", z: 2 }, yaw: 0, items: [] }];
		expect(chestsFrom([...good, ...bad]).map((c) => c.id)).toEqual(["a", "b", "c"]);
		expect(chestsFrom("nope")).toEqual([]);
	});
});
