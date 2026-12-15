import { describe, expect, it } from "vitest";
import { cellFor, dropOf, halfFor, nextFar, PLANET, rasterize, ringOf, SHIP_SEEN, SHIP_TILE, SKIRT, sheetOf, shipAt, shipShown } from "@/game/farland";

/** Two faces making a level square `size` across at height `y`, centred on (x, z), all in one paint. */
const square = (x: number, z: number, size: number, y: number, paint: [number, number, number]) => {
	const h = size / 2;
	const corners = [
		[x - h, y, z - h],
		[x + h, y, z - h],
		[x + h, y, z + h],
		[x - h, y, z - h],
		[x + h, y, z + h],
		[x - h, y, z + h],
	];
	return { position: corners.flat(), tint: corners.flatMap(() => paint) };
};

describe("far land: laid flat", () => {
	it("keeps the top of what covers a square, and its paint", () => {
		const raster = rasterize([square(0, 0, 20, 1, [0.8, 0.7, 0.5]), square(0, 0, 6, 4, [0.2, 0.4, 0.1])], 15, 3);
		expect(raster.n).toBe(10);
		const mid = 5 * raster.n + 5;
		expect(raster.top[mid]).toBeCloseTo(4);
		expect([...raster.tint.slice(mid * 3, mid * 3 + 3)].map((v) => Math.round(v * 10) / 10)).toEqual([0.2, 0.4, 0.1]);
		// Off the small square, the big one's top and paint.
		const edge = 5 * raster.n + 2;
		expect(raster.top[edge]).toBeCloseTo(1);
		expect(raster.tint[edge * 3]).toBeCloseTo(0.8);
		// Past the land, nothing.
		expect(raster.top[0]).toBe(-Infinity);
	});
	it("counts a face too small for any square's middle at its top, in the square it is in", () => {
		// A leaf a few hands across, standing up: no square's middle is under it.
		const leaf = { position: [0.2, 6, 0.2, 0.4, 7, 0.2, 0.3, 6.5, 0.25], tint: [0.1, 0.5, 0.1, 0.1, 0.5, 0.1, 0.1, 0.5, 0.1] };
		const raster = rasterize([leaf], 6, 3);
		const k = raster.top.findIndex((y) => y > -Infinity);
		expect(raster.top[k]).toBeCloseTo(7);
	});
	it("leaves out what lies under the water", () => {
		const raster = rasterize([square(0, 0, 12, -3, [0.3, 0.3, 0.3])], 9, 3);
		expect([...raster.top].every((y) => y === -Infinity)).toBe(true);
	});
});

describe("far land: the sheet", () => {
	it("makes faces only round dry land, wound to the sky, the shore taken down under the sea", () => {
		const sheet = sheetOf(rasterize([square(0, 0, 9, 2, [0.5, 0.5, 0.2])], 15, 3));
		expect(sheet.index.length).toBeGreaterThan(0);
		// A 4 by 4 block of dry squares (the square's edges fall on their middles), and the ring round it: 6 by 6 corners, 5 by 5 quads.
		expect(sheet.index.length / 6).toBe(25);
		const heights = new Set<number>();
		for (let k = 0; k < sheet.position.length / 3; k++) heights.add(Math.round((sheet.position[k * 3 + 1] as number) * 10) / 10);
		expect([...heights].sort()).toEqual([SKIRT, 2].sort());
		// Every face's normal (from its winding) points up.
		for (let f = 0; f < sheet.index.length; f += 3) {
			const [a, b, c] = [0, 1, 2].map((n) => sheet.index[f + n] as number) as [number, number, number];
			const p = (k: number, i: number) => sheet.position[k * 3 + i] as number;
			const ny = (p(b, 2) - p(a, 2)) * (p(c, 0) - p(a, 0)) - (p(b, 0) - p(a, 0)) * (p(c, 2) - p(a, 2));
			expect(ny).toBeGreaterThan(0);
		}
		// The shore's corners in the water wear the land's paint, not the black of nothing.
		for (let k = 0; k < sheet.tint.length; k++) expect(sheet.tint[k]).toBeGreaterThan(0.1);
	});
	it("makes nothing of open water", () => {
		expect(sheetOf(rasterize([], 30, 3)).index.length).toBe(0);
	});
	it("is coarser on a phone, and laid out past the land's reach", () => {
		expect(cellFor(true)).toBeGreaterThan(cellFor(false));
		expect(halfFor(190)).toBeGreaterThan(190);
	});
});

describe("far land: the round of the world", () => {
	it("hides nothing short of the horizon, and more and more past it", () => {
		const horizon = Math.sqrt(2 * PLANET * 0.2);
		expect(dropOf(horizon * 0.9, 0.2, PLANET)).toBe(0);
		expect(dropOf(600, 0.2, PLANET)).toBeGreaterThan(0.2);
		expect(dropOf(1200, 0.2, PLANET)).toBeGreaterThan(dropOf(600, 0.2, PLANET) * 3);
	});
	it("hides far less from high up", () => {
		expect(dropOf(1200, 50, PLANET)).toBeLessThan(dropOf(1200, 0.2, PLANET) / 4);
		expect(dropOf(1500, 500, PLANET)).toBe(0);
	});
});

describe("far land: what is built next", () => {
	const seas = [
		{ id: "a", x: 600, z: 0, reach: 100 },
		{ id: "b", x: 0, z: 700, reach: 300 },
		{ id: "c", x: -2000, z: 0, reach: 100 },
	];
	it("is the sea whose land comes nearest", () => {
		expect(nextFar(seas, 0, 0, () => true)?.id).toBe("b");
		expect(nextFar(seas, 0, 0, (sea) => sea.id !== "b")?.id).toBe("a");
	});
	it("is none past the range, or when all are made", () => {
		expect(nextFar(seas, 0, 0, (sea) => sea.id === "c", 1500)).toBeNull();
		expect(nextFar(seas, 0, 0, () => false)).toBeNull();
	});
});

describe("far land: sails", () => {
	it("each square has one or none, the same every time, and it keeps to its square", () => {
		let some = 0;
		for (let tx = -4; tx <= 4; tx++) {
			for (let tz = -4; tz <= 4; tz++) {
				const ship = shipAt(tx, tz, 1234);
				expect(shipAt(tx, tz, 1234)).toEqual(ship);
				if (!ship) continue;
				some++;
				expect(ship.x).toBeGreaterThan((tx - 0.3) * SHIP_TILE);
				expect(ship.x).toBeLessThan((tx + 1.3) * SHIP_TILE);
				expect(ship.shown).toBeGreaterThanOrEqual(0);
				expect(ship.shown).toBeLessThanOrEqual(1);
			}
		}
		expect(some).toBeGreaterThan(20);
		expect(some).toBeLessThan(81);
	});
	it("moves slowly, without jumps", () => {
		for (let t = 0; t < 4000; t += 7) {
			const [a, b] = [shipAt(1, 2, t), shipAt(1, 2, t + 1)];
			if (!a || !b) continue;
			// A jump back to the start of its run is only ever made unseen.
			if (Math.hypot(a.x - b.x, a.z - b.z) > 2) expect(Math.min(a.shown, b.shown)).toBeLessThan(0.05);
		}
	});
	it("is seen only in the distance", () => {
		expect(shipShown(50)).toBe(0);
		expect(shipShown((SHIP_SEEN[0] + SHIP_SEEN[1]) / 2)).toBe(1);
		expect(shipShown(SHIP_SEEN[1] + 10)).toBe(0);
	});
});

describe("far land: the sea out to the horizon", () => {
	it("starts at the disc's rim and runs past any far plane", () => {
		const ring = ringOf(1532);
		const at = ring.getAttribute("position");
		let [least, most] = [Infinity, 0];
		for (let k = 0; k < at.count; k++) {
			const r = Math.hypot(at.getX(k), at.getZ(k));
			[least, most] = [Math.min(least, r), Math.max(most, r)];
			expect(at.getY(k)).toBe(0);
		}
		expect(least).toBeCloseTo(1532, 0);
		expect(most).toBeGreaterThan(4000);
	});
});
