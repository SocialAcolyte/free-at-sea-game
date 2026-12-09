import { describe, expect, it } from "vitest";
import { SUB_TOP, subRide } from "@/game/boat";
import { deckLeanOf, roughOf } from "@/game/swell";

/** The most the sea stands over or under its still level for a swell as rough as `calm` (the three trains together). */
const most = (calm: number) => 0.805 * calm;

describe("riding a storm's sea", () => {
	it("a sub on the surface rides all of the swell, and under it never so little that a trough could leave its dome in the air", () => {
		for (const calm of [0.4, 1, 1.55, 2.4, 4, 7.5, 9.7, 13]) {
			expect(subRide(0, calm)).toBe(1);
			for (let depth = SUB_TOP; depth <= 8; depth += 0.05) {
				const share = subRide(depth, calm);
				expect(share).toBeGreaterThanOrEqual(0);
				expect(share).toBeLessThanOrEqual(1);
				// Its dome, in the deepest trough: the sea is `most` down, the sub takes `share` of that.
				const dome = -depth + SUB_TOP - share * most(calm);
				expect(dome).toBeLessThanOrEqual(-most(calm) + 1e-9);
			}
		}
	});
	it("awash it rides all of the swell; deep enough, none of an ordinary one", () => {
		expect(subRide(0.2, 1)).toBe(1);
		expect(subRide(2, 1)).toBe(0);
	});
	it("moored decks lie steady on an ordinary sea and go with a storm's", () => {
		for (const calm of [0, 0.4, 1]) {
			expect(roughOf(calm)).toBe(0);
			expect(deckLeanOf(calm)).toBeCloseTo(0.15, 6);
		}
		expect(roughOf(4)).toBe(1);
		expect(deckLeanOf(9.7)).toBe(1);
		let last = 0;
		for (let calm = 0; calm <= 6; calm += 0.25) {
			expect(roughOf(calm)).toBeGreaterThanOrEqual(last);
			last = roughOf(calm);
		}
	});
});
