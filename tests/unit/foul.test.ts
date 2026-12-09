import { describe, expect, it } from "vitest";
import { FOULED_MOOD, FOULED_MOST, foulAt, RIG_FOUL, spoiled, type Sunk } from "@/game/seabed";
import { shown } from "@/game/world";

const rig: Sunk = { kind: "rig", x: 0, z: 0 };

describe("a rig's spill", () => {
	it("spoils the reefs and kelp within its reach, and nothing further", () => {
		for (const kind of ["habitat", "coral", "kelp"]) {
			expect(spoiled({ kind, x: RIG_FOUL - 0.01, z: 0 }, [rig]), kind).toBe(true);
			expect(spoiled({ kind, x: 3, z: 4 }, [rig]), kind).toBe(true);
			expect(spoiled({ kind, x: RIG_FOUL + 0.01, z: 0 }, [rig]), kind).toBe(false);
		}
	});

	it("reaches as far as the rig's own edge of it, and the nearest rig counts", () => {
		expect(spoiled({ kind: "kelp", x: RIG_FOUL, z: 0 }, [rig])).toBe(true);
		const far: Sunk = { kind: "rig", x: 40, z: 0 };
		expect(spoiled({ kind: "kelp", x: 35, z: 0 }, [rig, far])).toBe(true);
		expect(spoiled({ kind: "kelp", x: 20, z: 0 }, [rig, far])).toBe(false);
	});

	it("spoils nothing without a rig, and never what is not a reef or kelp", () => {
		expect(spoiled({ kind: "kelp", x: 0, z: 0 }, [])).toBe(false);
		expect(spoiled({ kind: "kelp", x: 0, z: 0 }, [{ kind: "anchor", x: 0, z: 0 }])).toBe(false);
		for (const kind of ["rig", "anchor", "foundation"]) expect(spoiled({ kind, x: 1, z: 0 }, [rig]), kind).toBe(false);
	});

	it("is told as where it reaches, in metres, for a spot within it, and not otherwise", () => {
		expect(foulAt(2, 2, [rig])).toBe(`Within ${shown(RIG_FOUL)} m of an Oil Rig: spoiled`);
		expect(foulAt(RIG_FOUL + 1, 0, [rig])).toBe("");
		expect(foulAt(0, 0, [])).toBe("");
	});

	it("takes a little mood for each bed it spoils, and no more than the most", () => {
		expect(FOULED_MOOD).toBeGreaterThan(0);
		expect(FOULED_MOST).toBeGreaterThanOrEqual(FOULED_MOOD);
		expect(Math.min(FOULED_MOST, FOULED_MOOD * 100)).toBe(FOULED_MOST);
	});
});
