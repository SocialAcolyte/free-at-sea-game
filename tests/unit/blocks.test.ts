import { describe, expect, it } from "vitest";
import { BLOCK, BLOCK_M3, cellAt, cornerOf, createBlocks, DECK_Y, MODULES, NEEDS, SEA_DENSITY } from "@/game/blocks";

const origin = { x: 0, z: 0 };

describe("modules on the grid", () => {
	it("go into empty cells only, come out again, and are saved and read back", () => {
		const blocks = createBlocks();
		expect(blocks.put(0, 0, 0, "deck")).toBe(true);
		expect(blocks.put(0, 0, 0, "wall")).toBe(false);
		expect(blocks.put(1, 0, 0, "nothing")).toBe(false);
		expect(blocks.put(0.5, 0, 0, "deck")).toBe(false);
		expect(blocks.get(0, 0, 0)).toBe("deck");
		expect(blocks.put(0, 1, 0, "glass")).toBe(true);
		const again = createBlocks(blocks.save());
		expect(again.size).toBe(2);
		expect(again.get(0, 1, 0)).toBe("glass");
		expect(blocks.take(0, 0, 0)).toBe("deck");
		expect(blocks.take(0, 0, 0)).toBe(null);
		expect(blocks.size).toBe(1);
	});

	it("are found from a point and placed from a cell, one to one", () => {
		const cell = cellAt(BLOCK * 1.2, DECK_Y + BLOCK * 1.04, -BLOCK * 0.4, origin);
		expect(cell).toEqual([1, 1, -1]);
		expect(cornerOf(cell, origin)).toEqual({ x: BLOCK, y: DECK_Y + BLOCK, z: -BLOCK });
	});
});

describe("a ray of sight", () => {
	it("finds the first module it meets, and the empty cell before the face it struck", () => {
		const blocks = createBlocks();
		blocks.put(4, 0, 0, "wall");
		blocks.put(6, 0, 0, "wall");
		const eye = { x: BLOCK * 0.4, y: DECK_Y + BLOCK * 0.4, z: BLOCK * 0.4 };
		const seen = blocks.cast(eye, { x: 1, y: 0, z: 0 }, 3, origin);
		expect(seen?.hit).toEqual([4, 0, 0]);
		expect(seen?.before).toEqual([3, 0, 0]);
		expect(seen?.far).toBeCloseTo(BLOCK * 3.6, 5);
		// Out of reach, or looking the other way: nothing.
		expect(blocks.cast(eye, { x: 1, y: 0, z: 0 }, BLOCK * 2, origin)).toBe(null);
		expect(blocks.cast(eye, { x: -1, y: 0, z: 0 }, 3, origin)).toBe(null);
		// From over it, looking down: the cell on top of it.
		const down = blocks.cast({ x: BLOCK * 4.4, y: DECK_Y + BLOCK * 3.6, z: BLOCK * 0.4 }, { x: 0, y: -1, z: 0 }, 3, origin);
		expect(down?.hit).toEqual([4, 0, 0]);
		expect(down?.before).toEqual([4, 1, 0]);
	});
});

describe("walking on them", () => {
	it("stands on a module, steps up one, and is stopped by two", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "deck");
		blocks.put(1, 0, 0, "deck");
		blocks.put(1, 1, 0, "deck");
		blocks.put(2, 0, 0, "deck");
		blocks.put(2, 1, 0, "deck");
		blocks.put(2, 2, 0, "deck");
		const on = DECK_Y + BLOCK;
		// On the first: its top underfoot, nothing in the way.
		const mid = BLOCK * 0.4;
		expect(blocks.underfoot(mid, mid, on, origin)).toEqual({ top: on, blocked: false });
		// The next is one higher: stepped up onto.
		expect(blocks.underfoot(BLOCK + mid, mid, on, origin)).toEqual({ top: on + BLOCK, blocked: false });
		// The one after is two higher than where they stand: a wall.
		expect(blocks.underfoot(BLOCK * 2 + mid, mid, on, origin).blocked).toBe(true);
		// Off the end there is nothing under them.
		expect(blocks.underfoot(-mid, mid, on, origin).top).toBe(null);
	});

	it("passes under a module overhead", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "deck");
		blocks.put(0, 3, 0, "deck");
		expect(blocks.underfoot(BLOCK * 0.4, BLOCK * 0.4, DECK_Y + BLOCK, origin)).toEqual({ top: DECK_Y + BLOCK, blocked: false });
	});
});

describe("what floats", () => {
	const tonnes = (id: string) => ((MODULES.find((m) => m.id === id)?.density ?? 0) * BLOCK_M3) / 1000;
	const displaced = (SEA_DENSITY * BLOCK_M3) / 1000;

	it("weighs every module, and lifts by the sea each closed one under the water pushes aside", () => {
		const blocks = createBlocks();
		// The deck's level is 0.36 over the water and a module 0.125 high: cell -4 is wholly under, -3 lies across the
		// waterline with 0.015 of its 0.125 under, and 0 is dry.
		blocks.put(0, -4, 0, "float");
		blocks.put(0, -3, 0, "caisson");
		blocks.put(0, 0, 0, "deck");
		const b = blocks.buoyancy();
		expect(b.mass).toBeCloseTo(tonnes("float") + tonnes("caisson") + tonnes("deck"), 6);
		expect(b.lift).toBeCloseTo(displaced * (1 + 0.015 / 0.125), 6);
		expect(b.spare).toBeCloseTo(b.lift - b.mass, 6);
		expect(b.spare).toBeGreaterThan(0);
	});

	it("is sunk by ballast with nothing to carry it, and is not lifted by a frame the sea runs through", () => {
		const blocks = createBlocks();
		blocks.put(0, -5, 0, "ballast");
		expect(blocks.buoyancy().spare).toBeLessThan(0);
		const open = createBlocks();
		open.put(0, -6, 0, "frame");
		expect(open.buoyancy().lift).toBe(0);
	});
});

describe("pieces", () => {
	it("a floor is stood on at the foot of its cell; a doorway and an arch are walked through", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "deck", "floor");
		expect(blocks.underfoot(BLOCK * 0.4, BLOCK * 0.4, DECK_Y, origin).top).toBeCloseTo(DECK_Y + 0.02, 6);
		blocks.put(1, 0, 0, "wall", "door");
		blocks.put(1, 1, 0, "wall", "arch");
		expect(blocks.underfoot(BLOCK * 1.4, BLOCK * 0.4, DECK_Y, origin)).toEqual({ top: null, blocked: false });
		expect(blocks.solid(1, 0, 0)).toBe(false);
		blocks.put(2, 0, 0, "wall", "wall");
		expect(blocks.solid(2, 0, 0)).toBe(true);
	});

	it("a space shut off from the sea is dry, its air is lifted by the sea, and an arch lets the sea in", () => {
		const shell = (gap: string) => {
			const blocks = createBlocks();
			for (let x = 0; x < 3; x++) for (let y = -8; y < -5; y++) for (let z = 0; z < 3; z++) if (!(x === 1 && y === -7 && z === 1)) blocks.put(x, y, z, "caisson", x === 0 && y === -7 && z === 1 ? gap : "block");
			return blocks;
		};
		const shut = shell("door");
		expect(shut.dry(1, -7, 1)).toBe(true);
		expect(shut.dry(5, -7, 1)).toBe(false);
		expect(shut.buoyancy().rooms).toBe(1);
		const open = shell("arch");
		expect(open.dry(1, -7, 1)).toBe(false);
		expect(shut.buoyancy().lift).toBeGreaterThan(open.buoyancy().lift);
	});
});

describe("keeping people alive", () => {
	it("a panel makes power under open sky and none under a roof; a mussel line grows only under the water", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "solar", "floor");
		expect(blocks.systems().made).toBeCloseTo(1.8, 6);
		blocks.put(0, 3, 0, "deck");
		expect(blocks.systems().made).toBe(0);
		expect(blocks.systems().idle).toContain("Solar panel");
		blocks.put(4, 0, 0, "mussel");
		expect(blocks.systems().food).toBe(0);
		blocks.put(4, -6, 0, "mussel");
		expect(blocks.systems().food).toBeCloseTo(0.25, 6);
	});

	it("keeps as many people as the shortest of power, water and food allows", () => {
		const blocks = createBlocks();
		// One wave float at the waterline, two membranes, and mussel lines enough for two people.
		blocks.put(0, -3, 0, "wave");
		blocks.put(1, 0, 0, "desal");
		for (let n = 0; n < Math.ceil((NEEDS.food * 2) / 0.25); n++) blocks.put(10 + n, -6, 0, "mussel");
		const s = blocks.systems();
		expect(s.made).toBe(48);
		expect(s.used).toBeCloseTo(4.5, 6);
		expect(s.water).toBeCloseTo(1, 6);
		expect(s.keeps).toBe(2);
		expect(s.short).toBe("food");
		// With no power the membrane makes nothing, and nobody is kept.
		const dark = createBlocks();
		dark.put(1, 0, 0, "desal");
		expect(dark.systems()).toMatchObject({ water: 0, keeps: 0 });
	});
});

describe("what grows", () => {
	it("settles on modules under the water with open sea over them, older ones longer", () => {
		const blocks = createBlocks();
		blocks.put(0, -6, 0, "caisson", "block", 0, 0, 100);
		blocks.put(0, -5, 0, "caisson", "block", 0, 0, 100);
		blocks.put(3, 0, 0, "deck", "block", 0, 0, 100);
		const grown = blocks.settled(400);
		expect(grown.map((g) => g.at)).toEqual([[0, -5, 0]]);
		expect(grown[0]?.age).toBe(300);
	});

	it("steadies with its weight low, and is top-heavy with it high", () => {
		const low = createBlocks();
		low.put(0, -8, 0, "ballast");
		for (let y = -7; y <= -5; y++) low.put(0, y, 0, "float");
		expect(low.buoyancy().steady).toBe(true);
		const high = createBlocks();
		high.put(0, -5, 0, "float");
		for (let y = -4; y <= 12; y++) high.put(0, y, 0, "ballast");
		expect(high.buoyancy().steady).toBe(false);
	});
});

describe("sent to a friend", () => {
	it("packs what a module is into one number, and reads it back the same", async () => {
		const { packModule, unpackModule, SHAPES } = await import("@/game/blocks");
		for (const m of MODULES) for (const sh of SHAPES) for (const turn of [0, 3]) for (const colour of [0, 7]) expect(unpackModule(packModule({ id: m.id, shape: sh.id, turn, colour }))).toEqual({ id: m.id, shape: sh.id, turn, colour });
	});
});
