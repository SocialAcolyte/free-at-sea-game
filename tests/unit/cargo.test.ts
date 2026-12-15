import { describe, expect, it } from "vitest";
import { contractFor, CRATE_BASE, CRATE_PER_UNIT, NEAREST, payFor, pickVillage } from "@/game/cargo";
import { type Drop, GRAVITY, sizeAt, step } from "@/game/spray";

const villages = [
	{ id: "a", name: "Near Cove", x: 5, z: 0 },
	{ id: "b", name: "Ebb Post", x: 60, z: 0 },
	{ id: "c", name: "Salt Row", x: 0, z: -120 },
];

describe("cargo by air", () => {
	it("pays for the load and the distance, an airship's trip a fifth more", () => {
		expect(payFor(1, 0)).toBe(CRATE_BASE);
		expect(payFor(3, 100)).toBe(Math.round(3 * (CRATE_BASE + CRATE_PER_UNIT * 100)));
		expect(payFor(3, 100)).toBeGreaterThan(payFor(3, 50));
		expect(payFor(3, 100)).toBeGreaterThan(payFor(2, 100));
		expect(payFor(2, 80, true)).toBe(Math.round(payFor(2, 80) * 1.2));
		expect(payFor(0, 80)).toBe(0);
	});

	it("sends a load to a village worth flying to, another each day and the same all day", () => {
		const from = { x: 0, z: 0 };
		const picked = [0, 1, 2, 3].map((day) => pickVillage(villages, from, day)?.id);
		expect(picked).not.toContain("a");
		expect(new Set(picked)).toEqual(new Set(["b", "c"]));
		expect(pickVillage(villages, from, 7.2)?.id).toBe(pickVillage(villages, from, 7.9)?.id);
		expect(pickVillage(villages.slice(0, 1), from, 1)).toBe(null);
		expect(Math.hypot(villages[0]!.x, villages[0]!.z)).toBeLessThan(NEAREST);
	});

	it("writes a load up: where it goes, how many crates, what it pays", () => {
		const load = contractFor(villages[1]!, { x: 0, z: 0 }, 3);
		expect(load).toEqual({ to: "b", name: "Ebb Post", x: 60, z: 0, crates: 3, pay: payFor(3, 60) });
	});
});

describe("spray", () => {
	const drop = (over: Partial<Drop> = {}): Drop => ({ x: 0, y: 0.1, z: 0, vx: 1, vy: 2, vz: 0, age: 0, life: 3, size: 0.05, falls: true, ...over });
	it("throws a drop up and lets it fall back into the sea, where it is gone", () => {
		const drops = [drop()];
		step(drops, 0.1, () => 0);
		expect(drops[0]!.vy).toBeCloseTo(2 - GRAVITY * 0.1);
		expect(drops[0]!.y).toBeGreaterThan(0.1);
		for (let k = 0; k < 60 && drops.length; k++) step(drops, 0.1, () => 0);
		expect(drops).toHaveLength(0);
	});
	it("keeps mist that does not fall for its life, and no longer", () => {
		const drops = [drop({ falls: false, vy: -1, life: 0.5 })];
		step(drops, 0.2, () => 10);
		expect(drops).toHaveLength(1);
		step(drops, 0.4, () => 10);
		expect(drops).toHaveLength(0);
	});
	it("draws a drop swelling as it bursts and thinning to nothing", () => {
		expect(sizeAt(drop({ age: 0 }))).toBe(0);
		expect(sizeAt(drop({ age: 0.5 }))).toBeGreaterThan(0.04);
		expect(sizeAt(drop({ age: 3 }))).toBeCloseTo(0);
	});
});
