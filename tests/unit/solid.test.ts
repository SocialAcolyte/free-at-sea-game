import { describe, expect, it } from "vitest";
import { createDigField, WORK_TOOLS } from "@/game/dig";
import { createSolid } from "@/game/solid";

/** A seabed 3 down, and an island over x 0 to 4 standing half a unit out of the sea, its flank sloping to the seabed. */
const island = (x: number) => (x < 0 || x > 6 ? null : x <= 4 ? 0.5 : 0.5 - (x - 4) * 2);
const world = (field = createDigField()) => ({ field, solid: createSolid({ seabed: () => -3, land: (x) => island(x), dug: (x, z) => field.at(x, z), bedrock: () => 4 }) });

describe("the solid ground", () => {
	it("is the seabed off the land, the land on it, and the land's flank under the water down to the seabed", () => {
		const { solid } = world();
		expect(solid.groundAt(-1, 0)).toMatchObject({ y: -3, surface: "seabed", layer: "sand", dug: 0 });
		expect(solid.groundAt(2, 0)).toMatchObject({ y: 0.5, surface: "land" });
		// Far under the water the flank is still the island's: a swimmer or a fish there is against land.
		expect(solid.groundAt(5, 0)).toMatchObject({ y: -1.5, surface: "land" });
		// Where the flank has gone under the seabed, the seabed is the ground.
		expect(solid.groundAt(5.9, 0)).toMatchObject({ y: -3, surface: "seabed" });
	});

	it("knows what is inside it: nothing above its top, the layers under it down to bedrock", () => {
		const { solid } = world();
		expect(solid.solidAt(2, 0.6, 0)).toBeNull();
		expect(solid.solidAt(2, 0.4, 0)).toEqual({ surface: "land", layer: "sand" });
		expect(solid.solidAt(2, 0.5 - 1, 0)?.layer).toBe("stone");
		expect(solid.solidAt(2, 0.5 - 3, 0)?.layer).toBe("ore");
		expect(solid.solidAt(2, 0.5 - 4, 0)?.layer).toBe("bedrock");
		// A pontoon held over the island comes to rest on it, not under it.
		expect(solid.solidAt(2, -0.2, 0)).not.toBeNull();
		expect(solid.heightAt(2, 0)).toBe(0.5);
	});

	it("is let down where it is dug, on the land as on the seabed, and shows the layer the hole is down to", () => {
		const { field, solid } = world();
		for (let n = 0; n < 40; n++) field.lower(2, 0, WORK_TOOLS.drill.radius, 0.07, () => 1, 4, true);
		const g = solid.groundAt(2, 0);
		expect(g.surface).toBe("land");
		expect(g.bare).toBe(0.5);
		expect(g.dug).toBeGreaterThan(2);
		expect(g.y).toBeCloseTo(0.5 - g.dug, 9);
		expect(g.layer).toBe("ore");
		// In the shaft there is open water down to its foot: the swimmer goes down it.
		expect(solid.solidAt(2, -1, 0)).toBeNull();
		for (let n = 0; n < 40; n++) field.lower(2, 0, WORK_TOOLS.drill.radius, 0.07, () => 1, 4, true);
		expect(solid.groundAt(2, 0).layer).toBe("bedrock");
		expect(solid.groundAt(2, 0).y).toBeCloseTo(0.5 - 4, 4);
	});
});

/**
 * The same island, with a village's deck standing over the water at x -4 to -2 (its top 0.45, its planks 0.1 thick),
 * the island's shore stood on only where it is out of the water or just under it, and a block built with the kit
 * at x 10 to 11, from the water down a storey (its top 0.1).
 */
const busy = () =>
	createSolid({
		seabed: () => -3,
		land: (x) => island(x),
		shore: (x) => {
			const y = island(x);
			return y !== null && y > -0.6 ? y : null;
		},
		dug: () => 0,
		bedrock: () => 4,
		standing: [{ surface: "village", top: (x) => (x >= -4 && x <= -2 ? 0.45 : null), thick: 0.1 }],
		walls: (x) => x > 1 && x < 1.5,
		built: { solid: (x, y) => x >= 10 && x <= 11 && y <= 0.1 && y >= -0.9, top: (x, _z, under) => (x >= 10 && x <= 11 && under >= 0.1 ? 0.1 : null) },
	});

describe("everything that is solid, in one place", () => {
	it("stands one on the land near the water, then on a deck, and on nothing over open water", () => {
		const solid = busy();
		expect(solid.standAt(2, 0)).toEqual({ y: 0.5, surface: "land" });
		// Down the flank, as far as it can be beached on, it is still land underfoot.
		expect(solid.standAt(4.4, 0)).toMatchObject({ surface: "land" });
		// Far under the water it is no ground to stand on, though it is a wall to a swimmer.
		expect(solid.standAt(4.9, 0)).toBeNull();
		expect(solid.groundAt(4.9, 0).surface).toBe("land");
		expect(solid.standAt(-3, 0)).toEqual({ y: 0.45, surface: "village" });
		expect(solid.topAt(-3, 0)).toBe(0.45);
		expect(solid.topAt(-6, 0)).toBeNull();
		expect(solid.walledAt(1.2, 0)).toBe(true);
		expect(solid.walledAt(2, 0)).toBe(false);
	});

	it("says what a point is inside: a build, a deck's planks, the land or the seabed, and open water under a deck", () => {
		const solid = busy();
		expect(solid.solidAt(10.5, 0, 0)).toEqual({ surface: "built", layer: null });
		expect(solid.solidAt(10.5, 0.3, 0)).toBeNull();
		expect(solid.solidAt(-3, 0.4, 0)).toEqual({ surface: "village", layer: null });
		// Under the deck the sea runs on between its stilts: a fish or a swimmer is in the open there.
		expect(solid.solidAt(-3, -1, 0)).toBeNull();
		expect(solid.solidAt(-3, -3.2, 0)?.surface).toBe("seabed");
		expect(solid.solidAt(5, -2, 0)?.surface).toBe("land");
	});

	it("lets a thing fall onto the highest of what is under it", () => {
		const solid = busy();
		expect(solid.restAt(-3, 0, 2)).toEqual({ y: 0.45, surface: "village" });
		// Let go under the deck, it goes on down to the seabed.
		expect(solid.restAt(-3, 0, -0.5)).toEqual({ y: -3, surface: "seabed" });
		expect(solid.restAt(10.5, 0, 2)).toEqual({ y: 0.1, surface: "built" });
		expect(solid.restAt(5, 0, 2)).toEqual({ y: -1.5, surface: "land" });
		expect(solid.restAt(20, 0)).toEqual({ y: -3, surface: "seabed" });
	});

	it("puts whatever is found inside something on top of it, with room to spare", () => {
		const solid = busy();
		// A camera in the hill comes out over it; one in the open stays where it is.
		expect(solid.outOf(2, 0.2, 0, 0.25)).toBeCloseTo(0.75, 9);
		expect(solid.outOf(2, 2, 0, 0.25)).toBe(2);
		expect(solid.outOf(10.5, -0.5, 0, 0.2)).toBeGreaterThan(0.3);
		// Left out, what is built does not lift a view under it; the ground still does.
		expect(solid.outOf(10.5, -0.5, 0, 0.2, false)).toBe(-0.5);
		expect(solid.outOf(10.5, -3.1, 0, 0.2, false)).toBeCloseTo(-2.8, 9);
		expect(solid.outOf(-3, 0.4, 0, 0.1)).toBeGreaterThan(0.55);
		const found: [number, number][] = [
			[2, 0.2],
			[10.5, -0.5],
			[-3, 0.4],
			[5, -2],
		];
		for (const [x, y] of found) expect(solid.solidAt(x, solid.outOf(x, y, 0, 0.1) - 0.099, 0)).toBeNull();
	});
});
