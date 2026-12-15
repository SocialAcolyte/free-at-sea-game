import { describe, expect, it } from "vitest";
import { meteorGlow, meteorPath, nextMeteor, starlight } from "@/game/nightsky";
import { bowStrength, drops, LINGER } from "@/game/rainbow";

/** A random stream that is the same every run. */
const seeded = (seed: number) => () => {
	seed = (seed * 16807) % 2147483647;
	return seed / 2147483647;
};
const evening = { elevation: 12, night: 0.05, overcast: 0.4, rain: 0, under: false };

describe("the night sky", () => {
	it("shows on a clear night, and not by day, under a storm's cloud, or from under the water", () => {
		expect(starlight(1, 0, false)).toBe(1);
		expect(starlight(0, 0, false)).toBe(0);
		expect(starlight(1, 1, false)).toBe(0);
		expect(starlight(1, 0, true)).toBe(0);
		expect(starlight(0.7, 0.3, false)).toBeGreaterThan(0);
		expect(starlight(0.7, 0.3, false)).toBeLessThan(1);
	});

	it("sends a shooting star every ten to thirty seconds on a clear night, and none while the stars are hidden", () => {
		const random = seeded(7);
		for (let n = 0; n < 50; n++) {
			const wait = nextMeteor(1, random);
			expect(wait).toBeGreaterThanOrEqual(10);
			expect(wait).toBeLessThanOrEqual(30);
		}
		expect(nextMeteor(0.1, random)).toBe(Infinity);
	});

	it("draws a shooting star from high up, down across ten to twenty-five degrees, in about a second", () => {
		const random = seeded(3);
		for (let n = 0; n < 50; n++) {
			const path = meteorPath(random);
			expect(path.from.y).toBeGreaterThan(Math.sin(0.44));
			expect(path.to.y).toBeLessThan(path.from.y);
			const degrees = (path.from.angleTo(path.to) * 180) / Math.PI;
			expect(degrees).toBeGreaterThan(6);
			expect(degrees).toBeLessThan(26);
			expect(path.seconds).toBeLessThanOrEqual(1);
		}
	});

	it("flares and goes out: dark at either end of its fall, bright through the middle", () => {
		expect(meteorGlow(0)).toBe(0);
		expect(meteorGlow(1)).toBe(0);
		expect(meteorGlow(0.5)).toBe(1);
	});
});

describe("the rainbow", () => {
	it("shows opposite a low sun with drops in the air, and not without them", () => {
		expect(bowStrength(evening, 1)).toBeGreaterThan(0.8);
		expect(bowStrength(evening, 0)).toBe(0);
	});

	it("is not seen with the sun high, set, or behind a storm's lid, nor from under the water", () => {
		expect(bowStrength({ ...evening, elevation: 44 }, 1)).toBe(0);
		expect(bowStrength({ ...evening, elevation: -4, night: 0.8 }, 1)).toBe(0);
		expect(bowStrength({ ...evening, overcast: 1 }, 1)).toBe(0);
		expect(bowStrength({ ...evening, under: true }, 1)).toBe(0);
	});

	it("lingers for a minute or two after the rain has passed, and then is gone", () => {
		let inAir = drops(0, 0.3, 1 / 60);
		expect(inAir).toBeCloseTo(0.3);
		for (let t = 0; t < 30; t += 1 / 60) inAir = drops(inAir, 0, 1 / 60);
		expect(bowStrength(evening, inAir)).toBeGreaterThan(0.5);
		for (let t = 0; t < LINGER * 4; t += 1 / 60) inAir = drops(inAir, 0, 1 / 60);
		expect(bowStrength(evening, inAir)).toBe(0);
	});
});
