import { describe, expect, it } from "vitest";
import { CELL_M3, createBlocks } from "@/game/blocks";
import { BAND, bedrockAt, createDigField, DIG, drillOil, DRILL_SHIFT, DRY_HOLE, falloff, freshSpoil, LAYERS, layerAt, layerTint, rateOf, shaftWall, sliceFace, spoilOut, WORK_TOOLS, YIELD } from "@/game/dig";
import { RIG_PAY } from "@/game/world";

describe("the dug ground", () => {
	it("is lowered round where it is dug, most at the middle and not at all past the rim", () => {
		const field = createDigField();
		expect(field.at(1, 1)).toBe(0);
		const got = field.lower(1, 1, 0.2, 0.1);
		expect(field.at(1, 1)).toBeCloseTo(-0.1, 6);
		expect(field.at(1.1, 1)).toBeLessThan(0);
		expect(field.at(1.1, 1)).toBeGreaterThan(-0.1);
		expect(field.at(1.3, 1)).toBe(0);
		expect(got.sand).toBeGreaterThan(0);
		expect(got.rock).toBe(0);
		expect(got.touched.size).toBeGreaterThan(0);
		expect(falloff(0, 1)).toBe(1);
		expect(falloff(1, 1)).toBe(0);
	});

	it("is never dug deeper than its limit, and says nothing more came out once there", () => {
		const field = createDigField();
		for (let n = 0; n < 80; n++) field.lower(0, 0, 0.15, 0.1);
		expect(field.at(0, 0)).toBeCloseTo(-DIG.most, 4);
		const after = field.lower(0, 0, 0.01, 0.1);
		expect(after.sand + after.rock).toBe(0);
		expect(after.touched.size).toBe(0);
		// A tool can be held to less than that: a shallow trench.
		const shallow = createDigField();
		shallow.lower(5, 5, 0.1, 1, () => 0, 0.2);
		expect(shallow.at(5, 5)).toBeCloseTo(-0.2, 6);
	});

	it("goes metres down under a tool held to it: a real hole in sand and in soft rock, down to bedrock", () => {
		const stroke = 0.45;
		for (const [rock, strokes] of [
			[0, 8],
			[1, 25],
		] as const) {
			const field = createDigField();
			for (let n = 0; n < strokes; n++) field.lower(0, 0, WORK_TOOLS.shovel.radius, rateOf(WORK_TOOLS.shovel, rock) * stroke, () => rock);
			// Three metres and more (a unit is 12 m) in a few seconds' digging.
			expect(field.at(0, 0)).toBeLessThan(-3 / 12);
		}
		// Bedrock: tens of metres down, everywhere, and no further.
		expect(DIG.most * 12).toBeGreaterThanOrEqual(50);
		for (let x = -40; x <= 40; x += 3.7)
			for (let z = -40; z <= 40; z += 4.1) {
				expect(bedrockAt(x, z) * 12).toBeGreaterThan(40);
				expect(bedrockAt(x, z)).toBeLessThan(DIG.most);
			}
		const field = createDigField();
		const bed = bedrockAt(0, 0);
		for (let n = 0; n < 400; n++) field.lower(0, 0, WORK_TOOLS.drill.radius, rateOf(WORK_TOOLS.drill, 1) * 0.2, () => 1, bed, true);
		expect(field.at(0, 0)).toBeCloseTo(-bed, 4);
		expect(layerAt(-field.at(0, 0), bed).id).toBe("bedrock");
	});

	it("sinks a shaft as wide as the tool, flat at the foot and steep at the sides, not a bowl narrowing to a point", () => {
		const field = createDigField();
		const r = WORK_TOOLS.pick.radius;
		for (let n = 0; n < 60; n++) field.lower(0, 0, r, 0.05, () => 1, bedrockAt(0, 0), true);
		const foot = field.at(0, 0);
		expect(foot).toBeLessThan(-2.5);
		// Across most of its width it is as deep as at the middle.
		for (const [x, z] of [
			[DIG.cell, 0],
			[0, -DIG.cell],
			[-DIG.cell, 0],
		] as const)
			expect(field.at(x, z)).toBeCloseTo(foot, 6);
		// Past the tool's reach it is not dug at all: the side goes straight down.
		expect(field.at(r + DIG.cell, 0)).toBe(0);
		expect(shaftWall(0, r)).toBe(1);
		expect(shaftWall(r, r)).toBe(0);
	});

	it("goes down through sand, clay, stone and the ore-bearing rock to bedrock, each harder than the last", () => {
		const bed = bedrockAt(3, 7);
		expect(LAYERS.map((l) => l.id)).toEqual(["sand", "clay", "stone", "ore", "bedrock"]);
		const seen = [0.05, 0.3, 1, 3, bed].map((d) => layerAt(d, bed));
		expect(seen.map((l) => l.id)).toEqual(["sand", "clay", "stone", "ore", "bedrock"]);
		for (let n = 1; n < seen.length; n++) expect(seen[n]!.hard).toBeGreaterThan(seen[n - 1]!.hard);
		// A shovel bites the sand and the clay, not the stone under them.
		expect(seen.map((l) => l.shovel)).toEqual([true, true, false, false, false]);
		// The pick goes through the stone slower than the shovel through sand; the drill faster than the pick.
		expect(rateOf(WORK_TOOLS.pick, seen[2]!.hard)).toBeLessThan(rateOf(WORK_TOOLS.shovel, 0));
		expect(rateOf(WORK_TOOLS.drill, 1)).toBeGreaterThan(rateOf(WORK_TOOLS.pick, 1));
		// Painted in the side of a hole: the ground's own at the lip, each layer below, and bedrock all but black.
		const grass = [0.3, 0.6, 0.2] as const;
		expect(layerTint(0, bed, grass)).toEqual([0.3, 0.6, 0.2]);
		layerTint(1, bed, grass).forEach((v, k) => expect(v).toBeCloseTo(LAYERS[2]!.paint[k]!, 1));
		const black = layerTint(bed, bed, grass);
		expect(Math.max(...black)).toBeLessThan(0.15);
	});

	it("brings up more ore the deeper the rock it is dug from, and now and then a gem from the deepest", () => {
		const ore = (layer: "stone" | "ore") => {
			const spoil = freshSpoil();
			let n = 0;
			for (let k = 0; k < 200; k++) n += spoilOut(spoil, 0, 1, 0.3, () => 0.5, layer).ore ?? 0;
			return n;
		};
		expect(ore("ore")).toBeGreaterThan(ore("stone") * 2);
		const lucky = spoilOut(freshSpoil(), 0, 1, 0.3, () => 0, "ore");
		expect(lucky.gem).toBe(1);
		expect(lucky.pearl).toBeUndefined();
		expect(spoilOut(freshSpoil(), 0, 1, 0.3, () => 0, "stone").gem).toBeUndefined();
	});

	it("cuts a hole's steep side into level bands, whole and with no gap, and leaves a gentle face as it was", () => {
		const pieces: number[][][] = [];
		const a = [0, 0, 0] as const;
		const b = [0.05, -1, 0] as const;
		const c = [0, -0.4, 0.05] as const;
		sliceFace(a, b, c, BAND, (p, q, r) => pieces.push([p, q, r]));
		expect(pieces.length).toBeGreaterThan(30);
		const area = (t: readonly (readonly number[])[]) => {
			const [p, q, r] = t as [number[], number[], number[]];
			const [ux, uy, uz, vx, vy, vz] = [q[0]! - p[0]!, q[1]! - p[1]!, q[2]! - p[2]!, r[0]! - p[0]!, r[1]! - p[1]!, r[2]! - p[2]!];
			return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
		};
		expect(pieces.reduce((sum, t) => sum + area(t), 0)).toBeCloseTo(area([a, b, c] as unknown as number[][]), 9);
		// Every piece lies in one band.
		for (const t of pieces) {
			const ys = t.map((p) => p[1]!);
			expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(BAND + 1e-9);
		}
		const flat: number[][][] = [];
		sliceFace([0, 0.01, 0], [1, 0.012, 0], [0, 0.011, 1], BAND, (p, q, r) => flat.push([p, q, r]));
		expect(flat).toHaveLength(1);
	});

	it("tells rock from sand by what the ground is, in cubic metres", () => {
		const field = createDigField();
		const got = field.lower(2, 2, 0.1, 0.05, () => 1);
		expect(got.sand).toBe(0);
		expect(got.rock).toBeGreaterThan(0);
		// A bowl 1.2 m round and 0.6 m deep at its middle: about a cubic metre.
		expect(got.rock).toBeGreaterThan(0.5);
		expect(got.rock).toBeLessThan(1.5);
	});

	it("is kept and put back from its save, across chunks and with negative places", () => {
		const field = createDigField();
		field.lower(-0.4, 0.79, 0.3, 0.2);
		field.lower(3, -2, 0.1, 0.05);
		const saved = JSON.parse(JSON.stringify(field.save()));
		expect(saved.length).toBe(field.size);
		const back = createDigField(saved);
		for (const [x, z] of [
			[-0.4, 0.79],
			[-0.3, 0.8],
			[3, -2],
			[0, 0],
		] as const)
			expect(back.at(x, z)).toBeCloseTo(field.at(x, z), 3);
		expect(back.deepest(-1, 0, 0, 1.5)).toBeCloseTo(field.deepest(-1, 0, 0, 1.5), 3);
		// A broken save is let go by.
		expect(createDigField([[0, 0, [1, 2]], "x", null]).size).toBe(0);
	});

	it("finds the deepest point in a box", () => {
		const field = createDigField();
		field.lower(1, 1, 0.1, 0.3);
		expect(field.deepest(0.5, 0.5, 1.5, 1.5)).toBeCloseTo(-0.3, 6);
		expect(field.deepest(3, 3, 4, 4)).toBe(0);
	});
});

describe("what comes up", () => {
	it("breaks rock into stone, and rich rock gives ore with it; sand gives what was in it", () => {
		const spoil = freshSpoil();
		expect(spoilOut(spoil, 0, YIELD.stone * 3.5, 0)).toEqual({ stone: 3 });
		expect(spoil.rock).toBeCloseTo(YIELD.stone * 0.5, 6);
		const rich = spoilOut(freshSpoil(), 0, 10, 1);
		expect(rich.ore).toBeGreaterThan(0);
		expect(rich.stone).toBeGreaterThan(0);
		expect(spoilOut(freshSpoil(), YIELD.shell * 2, 0, 0, () => 0.5)).toEqual({ shell: 2 });
		expect(spoilOut(freshSpoil(), YIELD.shell, 0, 0, () => 0)).toEqual({ shell: 1, pearl: 1 });
		expect(spoilOut(freshSpoil(), YIELD.shell, 0, 0, () => YIELD.pearl + 0.001)).toEqual({ shell: 1, scrap: 1 });
		// A little at a time comes to the same.
		const slow = freshSpoil();
		let stones = 0;
		for (let n = 0; n < 100; n++) stones += spoilOut(slow, 0, YIELD.stone / 10, 0).stone ?? 0;
		expect(stones).toBe(10 - (slow.rock > YIELD.stone * 0.5 ? 1 : 0));
	});

	it("a shovel is quick in sand and slow on rock; a pick and a drill the other way about", () => {
		expect(rateOf(WORK_TOOLS.shovel, 0)).toBeGreaterThan(rateOf(WORK_TOOLS.shovel, 1) * 3);
		expect(rateOf(WORK_TOOLS.pick, 1)).toBeGreaterThan(rateOf(WORK_TOOLS.shovel, 1) * 3);
		expect(rateOf(WORK_TOOLS.drill, 1)).toBeGreaterThan(rateOf(WORK_TOOLS.pick, 1) * 3);
		expect(rateOf(WORK_TOOLS.dredge, 0)).toBeGreaterThan(rateOf(WORK_TOOLS.shovel, 0) * 3);
		for (const tool of Object.values(WORK_TOOLS)) expect(tool.powered).toBe(tool.drain > 0);
	});
});

describe("drilling for oil", () => {
	it("brings up nothing over a dry hole, and a shift's pumping in a few seconds over the richest ground", () => {
		expect(drillOil(DRY_HOLE - 0.01, 60, RIG_PAY)).toBe(0);
		expect(drillOil(1, DRILL_SHIFT, RIG_PAY)).toBeCloseTo(RIG_PAY, 6);
		expect(drillOil(0.5, 10, RIG_PAY)).toBeGreaterThan(0);
		expect(drillOil(0.5, 10, RIG_PAY)).toBeLessThan(drillOil(0.9, 10, RIG_PAY));
		expect(drillOil(0.8, 0, RIG_PAY)).toBe(0);
	});
});

/** A room one cell across under the water: a floor, a ceiling, three hull walls and a door (`front`). */
const room = (y: number, front = "lock") => {
	const blocks = createBlocks();
	blocks.put(0, y, 0, "floor");
	blocks.put(0, y + 1, 0, "floor");
	blocks.put(0, y, 0, front, 0);
	for (const turn of [1, 2, 3]) blocks.put(0, y, 0, "hull", turn);
	return blocks;
};

describe("draining a room", () => {
	it("a room shut in under the water is full of the sea until it is pumped out, and lifts only as it empties", () => {
		const shut = room(-4);
		expect(shut.dry(0, -4, 0)).toBe(true);
		expect(shut.water(0, -4, 0)).toBe(1);
		const full = shut.buoyancy().lift;
		expect(shut.pump(0, -4, 0, 0.25)).toBeCloseTo(0.25, 6);
		expect(shut.water(0, -4, 0)).toBeCloseTo(0.75, 6);
		expect(shut.buoyancy().lift - full).toBeCloseTo((1025 * CELL_M3 * 0.25) / 1000, 6);
		// Pumped till it is dry, and no more.
		expect(shut.pump(0, -4, 0, 5)).toBeCloseTo(0.75, 6);
		expect(shut.water(0, -4, 0)).toBe(0);
		expect(shut.pump(0, -4, 0, 1)).toBe(0);
		expect(shut.pools()).toEqual([]);
	});

	it("is not a room, nor pumped, with a side left open; and floods again when a wall comes away", () => {
		const open = room(-4, "rail");
		expect(open.dry(0, -4, 0)).toBe(false);
		expect(open.pump(0, -4, 0, 1)).toBe(0);
		const shut = room(-4);
		shut.pump(0, -4, 0, 1);
		expect(shut.water(0, -4, 0)).toBe(0);
		shut.take(0, -4, 0, "e1");
		expect(shut.dry(0, -4, 0)).toBe(false);
		shut.put(0, -4, 0, "hull", 1);
		expect(shut.water(0, -4, 0)).toBe(1);
		// A door opened: the sea comes back in as far as it stands outside.
		shut.pump(0, -4, 0, 1);
		expect(shut.flood(0, -4, 0)).toBe(true);
		expect(shut.water(0, -4, 0)).toBe(1);
		expect(shut.flood(0, -4, 0)).toBe(false);
	});

	it("fills from the bottom: a room two storeys high empties from the top down", () => {
		const blocks = createBlocks();
		blocks.put(0, -6, 0, "floor");
		blocks.put(0, -4, 0, "floor");
		for (const y of [-6, -5]) for (const turn of [0, 1, 2, 3]) blocks.put(0, y, 0, "hull", turn);
		expect(blocks.room(0, -6, 0)?.cells.length).toBe(2);
		expect(blocks.room(0, -6, 0)?.held).toBeCloseTo(2, 6);
		blocks.pump(0, -5, 0, 0.5);
		expect(blocks.water(0, -6, 0)).toBe(1);
		expect(blocks.water(0, -5, 0)).toBeCloseTo(0.5, 6);
		blocks.pump(0, -6, 0, 1);
		expect(blocks.water(0, -6, 0)).toBeCloseTo(0.5, 6);
		expect(blocks.water(0, -5, 0)).toBe(0);
	});

	it("a room built above the water has no sea in it; one lying across the waterline only as deep as the sea outside", () => {
		expect(room(0).water(0, 0, 0)).toBe(0);
		const across = room(-2);
		expect(across.water(0, -2, 0)).toBeCloseTo(0.14 / 0.25, 6);
	});

	it("rooms built before the game began are dry, and the sea in them is kept with the save", () => {
		const built = room(-4);
		built.pump(0, -4, 0, 0.4);
		const parts = built.save();
		const sea = JSON.parse(JSON.stringify(built.saveSea()));
		const dryAgain = createBlocks(parts);
		expect(dryAgain.water(0, -4, 0)).toBe(0);
		const back = createBlocks(parts);
		back.loadSea(sea);
		expect(back.water(0, -4, 0)).toBeCloseTo(0.6, 2);
	});
});
