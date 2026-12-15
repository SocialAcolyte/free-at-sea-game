import { describe, expect, it } from "vitest";
import {
	backOf,
	BAR_SLOTS,
	BAR_START,
	barFind,
	barFrom,
	barPlaceFor,
	barSave,
	barStep,
	BLOCK,
	CELL_M3,
	cellAt,
	cornerOf,
	COSTS,
	createBlocks,
	DECK_Y,
	FREE,
	GIVES_BACK,
	howMany,
	isFree,
	madeOf,
	NEEDS,
	packPart,
	partCost,
	partOf,
	PARTS,
	REFUSALS,
	RISE,
	SEA_DENSITY,
	shortOf,
	stylesOf,
	sumCosts,
	unpackPart,
} from "@/game/blocks";
import { KIT, kitMarked } from "@/game/kit";

const origin = { x: 0, z: 0 };
const mid = BLOCK / 2;
/** A room one cell big at storey `y`: a floor, a ceiling, three walls of `wall` and `front` on its +z side. */
const room = (y: number, front: string, wall = "hull") => {
	const blocks = createBlocks();
	blocks.put(0, y, 0, "floor");
	blocks.put(0, y + 1, 0, "floor");
	blocks.put(0, y, 0, front, 0);
	for (const turn of [1, 2, 3]) blocks.put(0, y, 0, wall, turn);
	return blocks;
};

describe("parts on the grid", () => {
	it("share a cell, each in its own place: a floor, a wall on each edge, one thing filling it", () => {
		const blocks = createBlocks();
		expect(blocks.put(0, 0, 0, "floor")).toBe(true);
		expect(blocks.put(0, 0, 0, "floor")).toBe(false);
		for (const turn of [0, 1, 2, 3]) expect(blocks.put(0, 0, 0, turn % 2 ? "window" : "wall", turn)).toBe(true);
		expect(blocks.put(0, 0, 0, "door", 0)).toBe(false);
		expect(blocks.put(0, 0, 0, "tank")).toBe(true);
		expect(blocks.put(0, 0, 0, "bed")).toBe(false);
		expect(blocks.put(1, 0, 0, "nothing")).toBe(false);
		expect(blocks.put(0.5, 0, 0, "floor")).toBe(false);
		expect(blocks.size).toBe(6);
		expect(blocks.at(0, 0, 0, "e1")?.id).toBe("window");
		const again = createBlocks(blocks.save());
		expect(again.size).toBe(6);
		expect(again.at(0, 0, 0, "e3")).toMatchObject({ id: "window", turn: 3 });
		expect(blocks.take(0, 0, 0, "c")).toBe("tank");
		expect(blocks.take(0, 0, 0, "c")).toBe(null);
		expect(blocks.size).toBe(5);
		expect(blocks.stack(0, 0)).toEqual([0]);
		for (const slot of ["f", "e0", "e1", "e2", "e3"] as const) blocks.take(0, 0, 0, slot);
		expect(blocks.stack(0, 0)).toEqual([]);
	});

	it("are found from a point and placed from a cell: a cell is 1.5 m across and a storey high", () => {
		const cell = cellAt(BLOCK * 1.2, DECK_Y + RISE * 1.04, -BLOCK * 0.4, origin);
		expect(cell).toEqual([1, 1, -1]);
		expect(cornerOf(cell, origin)).toEqual({ x: BLOCK, y: DECK_Y + RISE, z: -BLOCK });
	});

	it("each has a model, and a number that says what it is, how it is turned and painted", () => {
		for (const part of PARTS) {
			const made = KIT[part.id]();
			expect(made.paint.length + made.fixed.length).toBeGreaterThan(0);
			stylesOf(part.id).forEach((_, style) => {
				expect(KIT[part.id](style).paint.length + KIT[part.id](style).fixed.length).toBeGreaterThan(0);
				for (const turn of [0, 3]) for (const colour of [0, 7]) for (const pass of [false, true]) expect(unpackPart(packPart({ id: part.id, turn, colour, style, pass }))).toEqual({ id: part.id, turn, colour, style, pass, tier: 1 });
			});
		}
	});

	it("keeps a machine's mark in its number, and reads a number from before marks as Mk I", () => {
		const solar = { id: "solar", turn: 2, colour: 5, style: 0, pass: false };
		for (const tier of [1, 2, 3]) expect(unpackPart(packPart({ ...solar, tier }))).toEqual({ ...solar, tier });
		// Past its last mark it is kept at its last, and a part with no marks is always Mk I.
		expect(unpackPart(packPart({ ...solar, tier: 9 })).tier).toBe(3);
		expect(unpackPart(packPart({ id: "tank", turn: 0, colour: 0, tier: 3 })).tier).toBe(1);
		const old = ((PARTS.findIndex((p) => p.id === "solar") * 8 * 4 + 2) * 16 + 5) * 2;
		expect(unpackPart(old)).toEqual({ ...solar, tier: 1 });
	});

	it("raises a machine where it stands, makes more for it, and saves and loads its mark", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "floor");
		blocks.put(0, 0, 0, "solar");
		const made = blocks.systems().made;
		expect(blocks.mark(0, 0, 0, "c", 3)).toBe(true);
		expect(blocks.at(0, 0, 0, "c")?.tier).toBe(3);
		expect(blocks.systems().made).toBeCloseTo(made * 1.6);
		// Same cell, same slot: nothing else changes.
		expect(blocks.size).toBe(2);
		expect(blocks.mark(0, 0, 0, "c", 3)).toBe(false);
		expect(blocks.mark(0, 0, 0, "f", 2)).toBe(false);
		const again = createBlocks(blocks.save());
		expect(again.at(0, 0, 0, "c")?.tier).toBe(3);
		expect(again.at(0, 0, 0, "f")?.tier).toBe(1);
		// A row from a save before marks loads at Mk I.
		expect(createBlocks([[0, 0, 0, "solar", 0, 0, 0, 0, 0]]).at(0, 0, 0, "c")?.tier).toBe(1);
	});

	it("draws a machine differently at each mark", () => {
		for (const id of ["solar", "wind", "wave", "battery", "desal", "bed", "mussel", "kelp", "pen", "dock", "mast", "beacon"] as const) {
			const count = (mark: number) => {
				const made = kitMarked(id, 0, 0, true, mark);
				return made.paint.length + made.fixed.length + (made.glass?.length ?? 0);
			};
			expect(count(2), id).not.toBe(count(1));
			expect(count(3), id).not.toBe(count(2));
		}
	});
});

describe("a ray of sight", () => {
	it("finds the wall it meets, and the cell it was in before it struck", () => {
		const blocks = createBlocks();
		// A wall on the far (+x) edge of cell 3, and another further on.
		blocks.put(3, 0, 0, "wall", 1);
		blocks.put(6, 0, 0, "wall", 1);
		const eye = { x: mid, y: DECK_Y + 0.13, z: mid };
		const seen = blocks.cast(eye, { x: 1, y: 0, z: 0 }, 3, origin);
		expect(seen?.hit).toMatchObject({ at: [3, 0, 0], slot: "e1" });
		expect(seen?.before).toEqual([3, 0, 0]);
		expect(seen?.far).toBeCloseTo(BLOCK * 3.5 - 0.026, 1);
		expect(blocks.cast(eye, { x: 1, y: 0, z: 0 }, BLOCK * 2, origin)).toBe(null);
		expect(blocks.cast(eye, { x: -1, y: 0, z: 0 }, 3, origin)).toBe(null);
	});

	it("through a swell, strikes what is drawn under it: each point of the ray brought down by the lift there, not by the lift at the eye", () => {
		const blocks = createBlocks();
		// A pontoon five cells off, level with the eye's own cell row; the ray is level, a hair over its top.
		blocks.put(5, 0, 0, "float");
		// A wave that is nothing at the eye and lifts the water (and the pontoon drawn on it) a third of a storey out where the pontoon is.
		const far = 5.5 * BLOCK;
		const lift = (x: number) => (RISE / 3) * Math.max(0, Math.min(1, (x - mid) / (far - mid)));
		// In still water a level ray just over the pontoon's top misses it.
		const over = { x: mid, y: DECK_Y + RISE + 0.02, z: mid };
		expect(blocks.cast(over, { x: 1, y: 0, z: 0 }, 2, origin)).toBe(null);
		// With the pontoon lifted into the ray by the wave, it is struck; and by the lift at the eye alone (none) it would not be.
		const seen = blocks.cast(over, { x: 1, y: 0, z: 0 }, 2, origin, lift);
		expect(seen?.hit).toMatchObject({ at: [5, 0, 0] });
		expect(blocks.cast(over, { x: 1, y: 0, z: 0 }, 2, origin, () => lift(mid))).toBe(null);
		// The other way about: a ray through the pontoon's still place passes under it when the wave has lifted it clear.
		const under = { x: mid, y: DECK_Y + 0.03, z: mid };
		expect(blocks.cast(under, { x: 1, y: 0, z: 0 }, 2, origin)?.hit).toMatchObject({ at: [5, 0, 0] });
		expect(blocks.cast(under, { x: 1, y: 0, z: 0 }, 2, origin, (x) => 2 * RISE * Math.max(0, Math.min(1, (x - mid) / (far - mid))))).toBe(null);
		// A flat sea is the still frame.
		expect(blocks.cast(under, { x: 1, y: 0, z: 0 }, 2, origin, () => 0)).toEqual(blocks.cast(under, { x: 1, y: 0, z: 0 }, 2, origin));
	});

	it("deep down, what rides less of the swell is struck where it is drawn: the lift is asked at the ray's own height", () => {
		const blocks = createBlocks();
		// A pontoon twelve storeys down, straight ahead of a level ray.
		blocks.put(5, -12, 0, "float");
		const y = DECK_Y - 11.5 * RISE;
		const eye = { x: mid, y, z: mid };
		// A swell that lifts the top of the sea a storey and a half, and none of it from three storeys under the top down.
		const lift = (_x: number, _z: number, at: number) => 1.5 * RISE * Math.max(0, Math.min(1, 1 + at / (3 * RISE)));
		expect(blocks.cast(eye, { x: 1, y: 0, z: 0 }, 2, origin, lift)?.hit).toMatchObject({ at: [5, -12, 0] });
		// Brought down by the swell at the top instead, the ray would pass under it.
		expect(blocks.cast(eye, { x: 1, y: 0, z: 0 }, 2, origin, () => 1.5 * RISE)).toBe(null);
	});

	it("looking down at a floor, it is the cell over the boards another part goes in", () => {
		const blocks = createBlocks();
		blocks.put(4, 0, 0, "floor");
		const down = blocks.cast({ x: BLOCK * 4.4, y: DECK_Y + 0.2, z: mid }, { x: 0, y: -1, z: 0 }, 1, origin);
		expect(down?.hit).toMatchObject({ at: [4, 0, 0], slot: "f" });
		expect(down?.before).toEqual([4, 0, 0]);
		// And a rail is only a metre high: looked over, not struck.
		blocks.put(4, 0, 0, "rail", 1);
		expect(blocks.cast({ x: BLOCK * 4.4, y: DECK_Y + 0.13, z: mid }, { x: 1, y: 0, z: 0 }, 1, origin)).toBe(null);
		expect(blocks.cast({ x: BLOCK * 4.4, y: DECK_Y + 0.04, z: mid }, { x: 1, y: 0, z: 0 }, 1, origin)?.hit.id).toBe("rail");
	});
});

describe("walking on them", () => {
	it("stands on a floor and on a pontoon's top, and not on what is a storey over their head", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "floor");
		blocks.put(0, 1, 0, "floor");
		blocks.put(1, -1, 0, "float");
		expect(blocks.underfoot(mid, mid, DECK_Y, origin)).toEqual({ top: DECK_Y, blocked: false });
		expect(blocks.underfoot(mid, mid, DECK_Y + RISE, origin).top).toBe(DECK_Y + RISE);
		expect(blocks.underfoot(BLOCK + mid, mid, DECK_Y, origin).top).toBe(DECK_Y);
		expect(blocks.underfoot(-mid, mid, DECK_Y, origin).top).toBe(null);
	});

	it("is stopped at a wall's line from either side, goes through a door in its middle, and round a machine", () => {
		const blocks = createBlocks();
		for (const x of [0, 1]) blocks.put(x, 0, 0, "floor");
		blocks.put(0, 0, 0, "wall", 1);
		expect(blocks.underfoot(mid, mid, DECK_Y, origin).blocked).toBe(false);
		expect(blocks.underfoot(BLOCK - 0.01, mid, DECK_Y, origin).blocked).toBe(true);
		expect(blocks.underfoot(BLOCK + 0.01, mid, DECK_Y, origin).blocked).toBe(true);
		blocks.take(0, 0, 0, "e1");
		blocks.put(0, 0, 0, "door", 1);
		expect(blocks.underfoot(BLOCK - 0.01, mid, DECK_Y, origin).blocked).toBe(false);
		expect(blocks.underfoot(BLOCK - 0.01, 0.02, DECK_Y, origin).blocked).toBe(true);
		blocks.put(1, 0, 0, "tank");
		expect(blocks.underfoot(BLOCK + mid, mid, DECK_Y, origin).blocked).toBe(true);
	});

	it("climbs a stair the way it faces, a storey in a cell's length", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "floor");
		blocks.put(1, 0, 0, "stair", 1);
		blocks.put(2, 1, 0, "floor");
		let feet = DECK_Y;
		for (let x = mid; x < BLOCK * 2.5; x += 0.01) {
			const under = blocks.underfoot(x, mid, feet, origin);
			expect(under.blocked).toBe(false);
			expect(under.top).not.toBe(null);
			feet = under.top ?? feet;
		}
		expect(feet).toBeCloseTo(DECK_Y + RISE, 6);
	});
});

describe("what floats", () => {
	it("weighs every part, and lifts by the sea each one under the water pushes aside", () => {
		const blocks = createBlocks();
		// Storey −2 lies across the waterline (0.14 of its 0.25 under it); storey −3 is wholly under.
		blocks.put(0, -3, 0, "float");
		blocks.put(0, -2, 0, "float");
		blocks.put(0, 0, 0, "floor");
		const b = blocks.buoyancy();
		expect(b.mass).toBeCloseTo((380 + 380 + 190) / 1000, 6);
		expect(b.lift).toBeCloseTo((SEA_DENSITY * 6.2 * (1 + 0.14 / 0.25)) / 1000, 6);
		expect(b.spare).toBeCloseTo(b.lift - b.mass, 6);
		expect(b.spare).toBeGreaterThan(0);
	});

	it("is sunk by ballast with nothing to carry it, and steadied by it low down", () => {
		const blocks = createBlocks();
		blocks.put(0, -4, 0, "ballast");
		expect(blocks.buoyancy().spare).toBeLessThan(0);
		for (let y = -3; y <= -2; y++) for (const x of [0, 1, 2]) blocks.put(x, y, 0, "float");
		expect(blocks.buoyancy()).toMatchObject({ steady: true });
		const high = createBlocks();
		high.put(0, -2, 0, "float");
		for (let y = 0; y <= 6; y++) high.put(0, y, 0, "tank");
		expect(high.buoyancy().steady).toBe(false);
	});

	it("a room shut off from the sea is dry and its air is lifted by the sea; one with a side left off is not", () => {
		const shut = room(-4, "lock");
		expect(shut.dry(0, -4, 0)).toBe(true);
		expect(shut.dry(3, -4, 0)).toBe(false);
		expect(shut.buoyancy().rooms).toBe(1);
		// Shut in under the water it is full of the sea, and lifts nothing until it is pumped out (dig.test.ts).
		shut.pump(0, -4, 0, 1);
		const open = room(-4, "rail");
		expect(open.dry(0, -4, 0)).toBe(false);
		expect(shut.buoyancy().lift - open.buoyancy().lift).toBeCloseTo((SEA_DENSITY * CELL_M3) / 1000 + (SEA_DENSITY * (0.4 - 0.02)) / 1000, 6);
		// A swimmer is stopped by its walls and its floor, and goes in by the middle of its lock door.
		const y = DECK_Y - 4 * RISE + 0.1;
		expect(shut.solidAt(BLOCK - 0.01, y, mid, origin)).toBe(true);
		expect(shut.solidAt(mid, y, BLOCK - 0.01, origin)).toBe(false);
		expect(shut.solidAt(0.02, y, BLOCK - 0.01, origin)).toBe(true);
		expect(shut.solidAt(mid, DECK_Y - 4 * RISE + 0.005, mid, origin)).toBe(true);
		expect(shut.solidAt(mid, y, mid, origin)).toBe(false);
	});

	it("a pumped room stays dry when a pontoon in it is taken out, and fills when it is opened to the sea and shut again", () => {
		// Two cells deep under the water, walled round, the second taken up by a pontoon.
		const blocks = createBlocks();
		for (const x of [0, 1]) {
			blocks.put(x, -4, 0, "floor");
			blocks.put(x, -3, 0, "floor");
			blocks.put(x, -4, 0, "hull", 0);
			blocks.put(x, -4, 0, "hull", 2);
		}
		blocks.put(0, -4, 0, "hull", 3);
		blocks.put(1, -4, 0, "hull", 1);
		blocks.put(1, -4, 0, "float");
		expect(blocks.dry(0, -4, 0)).toBe(true);
		blocks.pump(0, -4, 0, 9);
		expect(blocks.water(0, -4, 0)).toBe(0);
		// The pontoon held no sea: the room is as dry with it gone.
		blocks.take(1, -4, 0, "c");
		expect(blocks.dry(1, -4, 0)).toBe(true);
		expect([blocks.water(0, -4, 0), blocks.water(1, -4, 0)]).toEqual([0, 0]);
		// A wall taken off lets the sea in; put back, the room is shut in full of it.
		blocks.take(1, -4, 0, "e1");
		expect(blocks.dry(1, -4, 0)).toBe(false);
		blocks.put(1, -4, 0, "hull", 1);
		expect(blocks.water(1, -4, 0)).toBeGreaterThan(0.9);
	});

	it("leaves the rooms and the sea in them as they were while the build is too big to look through", () => {
		const blocks = room(-4, "lock");
		blocks.pump(0, -4, 0, 9);
		expect(blocks.water(0, -4, 0)).toBe(0);
		// A post far off makes the box round the build more than four million cells.
		blocks.put(2000, 0, 2000, "floor");
		expect(blocks.dry(0, -4, 0)).toBe(true);
		expect(blocks.water(0, -4, 0)).toBe(0);
		blocks.take(2000, 0, 2000, "f");
		expect(blocks.dry(0, -4, 0)).toBe(true);
		expect(blocks.water(0, -4, 0)).toBe(0);
	});
});

describe("keeping people alive", () => {
	it("a panel makes power under open sky and none under a floor; a mussel line grows only under the water", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "solar");
		expect(blocks.systems().made).toBeCloseTo(1.8, 6);
		blocks.put(0, 0, 0, "rail", 0);
		expect(blocks.systems().made).toBeCloseTo(1.8, 6);
		blocks.put(0, 2, 0, "floor");
		expect(blocks.systems().made).toBe(0);
		expect(blocks.systems().idle).toContain("Solar panel");
		blocks.put(4, 0, 0, "mussel");
		expect(blocks.systems().food).toBe(0);
		blocks.put(4, -3, 0, "mussel");
		expect(blocks.systems().food).toBeCloseTo(0.25, 6);
	});

	it("keeps as many people as the shortest of power, water and food allows", () => {
		const blocks = createBlocks();
		// One wave float at the waterline, a membrane, and mussel lines enough for two people.
		blocks.put(0, -2, 0, "wave");
		blocks.put(1, 0, 0, "desal");
		for (let n = 0; n < Math.ceil((NEEDS.food * 2) / 0.25); n++) blocks.put(10 + n, -3, 0, "mussel");
		const s = blocks.systems();
		expect(s.made).toBe(48);
		expect(s.used).toBeCloseTo(4.5, 6);
		expect(s.water).toBeCloseTo(1, 6);
		expect(s.keeps).toBe(2);
		expect(s.short).toBe("food");
		const dark = createBlocks();
		dark.put(1, 0, 0, "desal");
		expect(dark.systems()).toMatchObject({ water: 0, keeps: 0 });
	});

	it("tells the sun's power and the wind's from the rest, and catches rain only off open roofs into a tank", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "solar");
		blocks.put(1, 0, 0, "roof", 0, 0, 0, 4);
		blocks.put(2, 0, 0, "wind");
		blocks.put(3, -2, 0, "wave");
		blocks.put(4, 0, 0, "battery");
		expect(blocks.systems()).toMatchObject({ solar: 3.3, wind: 2.4, bank: 20, rain: 0 });
		blocks.put(5, 0, 0, "roof");
		blocks.put(6, 0, 0, "roof");
		blocks.put(6, 2, 0, "floor");
		blocks.put(7, 0, 0, "tank");
		// Two roofs under the sky, the solar tiles among them; the one under a floor catches nothing.
		expect(blocks.systems().rain).toBeCloseTo((2 * 2.25 * 0.9) / 365, 9);
		expect(blocks.systems().water).toBeCloseTo(blocks.systems().rain, 9);
	});

	it("short of power, only what runs on it makes less: a hydroponic bed slows, a mussel line does not", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "bed");
		blocks.put(1, -3, 0, "mussel");
		expect(blocks.systems()).toMatchObject({ foodFree: 0.25, foodPowered: 0.2 });
		expect(blocks.systems().food).toBeCloseTo(0.25, 6);
		blocks.put(2, 0, 0, "solar");
		expect(blocks.systems().food).toBeCloseTo(0.45, 6);
	});
});

describe("what grows", () => {
	it("settles on floors and pontoons under the water with open sea over them, older ones longer; not inside a dry room", () => {
		const blocks = createBlocks();
		blocks.put(0, -4, 0, "float", 0, 0, 100);
		blocks.put(0, -3, 0, "float", 0, 0, 100);
		blocks.put(3, -3, 0, "floor", 0, 0, 250);
		blocks.put(6, 0, 0, "floor", 0, 0, 100);
		const grown = blocks.settled(400);
		expect(grown.map((g) => [g.at, g.top, g.age])).toEqual([
			[[0, -3, 0], RISE, 300],
			[[3, -3, 0], 0, 150],
		]);
		expect(
			room(-4, "lock")
				.settled(400)
				.map((g) => g.at),
		).toEqual([[0, -3, 0]]);
	});
});

describe("styles and walking through", () => {
	it("keeps each part's style and whether it is walked through, through a save", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "wall", 1, 2, 0, 3, true);
		blocks.put(0, 0, 0, "roof", 0, 0, 0, 9);
		const again = createBlocks(blocks.save());
		expect(again.at(0, 0, 0, "e1")).toMatchObject({ id: "wall", style: 3, pass: true, colour: 2 });
		// A style a part does not come in is its first.
		expect(again.at(0, 0, 0, "c")).toMatchObject({ id: "roof", style: 0 });
	});

	it("a walk-through wall stops nobody and lets the sea into the room it closes", () => {
		const shut = room(-4, "hull");
		expect(shut.dry(0, -4, 0)).toBe(true);
		const open = createBlocks();
		open.put(0, -4, 0, "floor");
		open.put(0, -3, 0, "floor");
		for (const turn of [0, 1, 2, 3]) open.put(0, -4, 0, "hull", turn, 0, 0, 0, turn === 0);
		expect(open.dry(0, -4, 0)).toBe(false);
		const y = DECK_Y - 4 * RISE + 0.1;
		expect(open.solidAt(mid, y, BLOCK - 0.01, origin)).toBe(false);
		expect(open.solidAt(BLOCK - 0.01, y, mid, origin)).toBe(true);
		// Afoot: through a walk-through wall, and through a walk-through floor, which is not stood on.
		const deck = createBlocks();
		for (const x of [0, 1]) deck.put(x, 0, 0, "floor", 0, 0, 0, 0, x === 1);
		deck.put(0, 0, 0, "wall", 1, 0, 0, 0, true);
		expect(deck.underfoot(BLOCK - 0.01, mid, DECK_Y, origin).blocked).toBe(false);
		expect(deck.underfoot(BLOCK + mid, mid, DECK_Y, origin).top).toBe(null);
	});

	it("a post stops only where it stands; a bunk sleeps two; solar tiles make power", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "floor");
		blocks.put(0, 0, 0, "post");
		expect(blocks.underfoot(mid, mid, DECK_Y, origin).blocked).toBe(true);
		expect(blocks.underfoot(0.02, 0.02, DECK_Y, origin).blocked).toBe(false);
		blocks.put(2, 0, 0, "bunk");
		blocks.put(3, 0, 0, "bunk");
		expect(blocks.systems().beds).toBe(4);
		blocks.put(5, 0, 0, "roof", 0, 0, 0, 4);
		expect(blocks.systems().made).toBeCloseTo(1.5, 6);
		blocks.put(5, 2, 0, "floor");
		expect(blocks.systems().made).toBe(0);
	});
});

describe("what parts cost", () => {
	const shelf = (stock: Partial<Record<string, number>>) => (id: string) => stock[id] ?? 0;
	it("has a cost for every part, and one for each style where a part's are listed by style", () => {
		for (const part of PARTS) {
			const price = COSTS[part.id];
			expect(price, part.id).toBeDefined();
			expect([1, stylesOf(part.id).length], part.id).toContain(price.length);
			for (let style = 0; style < stylesOf(part.id).length; style++) {
				const cost = partCost(part.id, style);
				expect(isFree(cost), `${part.id} ${style}`).toBe(false);
				for (const [, n] of cost.items) expect(Number.isInteger(n) && n > 0).toBe(true);
			}
		}
	});
	it("charges what a part is made of, all of it gathered: timber in wood, steel in scrap, glass in shell and stone, machines in ore", () => {
		expect(partCost("floor", 0)).toEqual({ items: [["wood", 3]] });
		expect(partCost("hull", 1)).toEqual({
			items: [
				["scrap", 5],
				["ore", 2],
			],
		});
		expect(partCost("float", 0)).toEqual({
			items: [
				["kelp", 4],
				["wood", 1],
			],
		});
		expect(partCost("float", 1)).toEqual({ items: [["scrap", 4]] });
		expect(partCost("pane", 1)).toEqual({
			items: [
				["shell", 2],
				["stone", 1],
			],
		});
		for (const metal of ["hull", "lock"])
			expect(
				partCost(metal).items.some(([id]) => id === "ore"),
				metal,
			).toBe(true);
		for (const machine of ["solar", "wind", "wave", "battery", "desal"])
			expect(
				partCost(machine).items.some(([id]) => id === "ore"),
				machine,
			).toBe(true);
		expect(partCost("nothing")).toEqual(FREE);
		// A style a part does not come in is priced as its first.
		expect(partCost("floor", 9)).toEqual(partCost("floor", 0));
	});
	it("adds costs together and gives most of one back", () => {
		expect(sumCosts([partCost("floor"), partCost("door")], 2)).toEqual({
			items: [
				["wood", 12],
				["scrap", 2],
			],
		});
		expect(GIVES_BACK).toBeGreaterThan(0.5);
		expect(GIVES_BACK).toBeLessThan(1);
		expect(backOf(partCost("floor"))).toEqual({ items: [["wood", 2]] });
		expect(backOf(partCost("hull", 0))).toEqual({
			items: [
				["scrap", 3],
				["ore", 2],
			],
		});
		for (const part of PARTS) {
			const [cost, back] = [partCost(part.id), backOf(partCost(part.id))];
			for (const [id, n] of cost.items) expect(back.items.find(([one]) => one === id)?.[1] ?? 0, part.id).toBeLessThanOrEqual(n);
		}
	});
	it("says what is short of a cost, and how many times over it can be paid", () => {
		const deck = partCost("floor");
		expect(shortOf(deck, shelf({ wood: 5 }))).toEqual({ items: [] });
		expect(shortOf(deck, shelf({ wood: 1 }))).toEqual({ items: [["wood", 2]] });
		expect(shortOf(partCost("solar"), shelf({ shell: 1, stone: 1 }))).toEqual({
			items: [
				["scrap", 2],
				["ore", 1],
				["shell", 1],
			],
		});
		expect(howMany(deck, shelf({ wood: 10 }))).toBe(3);
		expect(howMany(partCost("hull", 0), shelf({ scrap: 30, ore: 4 }))).toBe(2);
		expect(howMany(FREE, shelf({}))).toBe(Infinity);
	});
});

describe("the bar of parts", () => {
	it("starts with nine parts to build a house on the water with, each one that is made", () => {
		const bar = barFrom();
		expect(bar).toHaveLength(BAR_SLOTS);
		expect(bar.map((slot) => slot?.id)).toEqual([...BAR_START]);
		for (const slot of bar) expect(partOf(slot?.id ?? "")).toBeDefined();
		expect(new Set(BAR_START).size).toBe(BAR_START.length);
	});

	it("comes back from a save as it was, without what is no longer made or was never a style", () => {
		const bar = barFrom();
		bar[2] = null;
		bar[4] = { id: "roof", style: 3, colour: 5 };
		expect(barFrom(barSave(bar))).toEqual(bar);
		expect(barFrom(JSON.parse(JSON.stringify(barSave(bar))))).toEqual(bar);
		const odd = barFrom([["wall", 99, 99], ["no-such-part", 0, 0], null, "floor", ["glass", 1]]);
		expect(odd.slice(0, 5)).toEqual([{ id: "wall", style: 0, colour: 0 }, null, null, null, { id: "glass", style: 1, colour: 0 }]);
		expect(odd).toHaveLength(BAR_SLOTS);
	});

	it("is gone along by the wheel, with the empty hand between the last place and the first", () => {
		expect(barStep(-1, 1)).toBe(0);
		expect(barStep(0, 1)).toBe(1);
		expect(barStep(8, 1)).toBe(-1);
		expect(barStep(-1, -1)).toBe(8);
		expect(barStep(0, -1)).toBe(-1);
		let at = 3;
		for (let n = 0; n < BAR_SLOTS + 1; n++) at = barStep(at, 1);
		expect(at).toBe(3);
	});

	it("puts a copied part where exactly that part is, else in the place chosen, else in the first empty one", () => {
		const bar = barFrom();
		const render = { id: "wall" as const, style: 2, colour: 1 };
		expect(barFind(bar, { id: "wall", style: 0, colour: 0 })).toBe(1);
		expect(barFind(bar, render)).toBe(-1);
		expect(barPlaceFor(bar, 5, { id: "wall", style: 0, colour: 0 })).toBe(1);
		expect(barPlaceFor(bar, 5, render)).toBe(5);
		expect(barPlaceFor(bar, -1, render)).toBe(0);
		bar[6] = null;
		expect(barPlaceFor(bar, -1, render)).toBe(6);
	});

	it("knows what each part is mostly made of, and has words for every reason a cell is refused", () => {
		expect(madeOf("floor")).toBe("wood");
		expect(madeOf("floor", 1)).toBe("scrap");
		expect(madeOf("ballast")).toBe("stone");
		expect(madeOf("float")).toBe("kelp");
		expect(madeOf("pane", 1)).toBe("shell");
		expect(madeOf("nothing")).toBe("bought");
		expect(madeOf("mussel")).toBe("kelp");
		for (const part of PARTS) expect(["wood", "scrap", "stone", "kelp", "shell", "bought"], part.id).toContain(madeOf(part.id));
		for (const words of Object.values(REFUSALS)) expect(words).toMatch(/^[A-Z].*[a-z]$/);
	});
});
