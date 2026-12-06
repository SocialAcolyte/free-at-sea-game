import { describe, expect, it } from "vitest";
import { type FeelKind, HAPTICS, hapticFor } from "@/ui/haptics";

const KINDS: FeelKind[] = ["strike", "bite", "dock", "plunge", "plant", "deny"];
const buzzed = (kind: FeelKind) => HAPTICS[kind].buzz.filter((_, n) => n % 2 === 0).reduce((a, b) => a + b, 0);

describe("what is felt in the hand", () => {
	it("has a buzz and a rumble for every knock that is heard", () => {
		for (const kind of KINDS) {
			expect(HAPTICS[kind].buzz.length).toBeGreaterThan(0);
			expect(HAPTICS[kind].rumble.ms).toBeGreaterThan(0);
		}
	});

	it("is nothing at all with it turned off", () => {
		for (const kind of KINDS) expect(hapticFor(kind, false)).toBeNull();
		expect(hapticFor("bite", true)).toBe(HAPTICS.bite);
	});

	it("is short: nothing buzzes a quarter of a second, nothing rumbles a third", () => {
		for (const kind of KINDS) {
			expect(HAPTICS[kind].buzz.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(250);
			expect(HAPTICS[kind].rumble.ms).toBeLessThanOrEqual(330);
			for (const v of [HAPTICS[kind].rumble.weak, HAPTICS[kind].rumble.strong]) {
				expect(v).toBeGreaterThanOrEqual(0);
				expect(v).toBeLessThanOrEqual(1);
			}
		}
	});

	it("makes a bite the heaviest, and a part set down or a refusal a tick", () => {
		for (const kind of KINDS) if (kind !== "bite") expect(buzzed("bite")).toBeGreaterThan(buzzed(kind));
		expect(HAPTICS.bite.rumble.strong).toBe(1);
		expect(buzzed("plant")).toBeLessThan(20);
		expect(buzzed("deny")).toBeLessThan(20);
		expect(HAPTICS.deny.rumble.strong).toBe(0);
	});
});
