import { describe, expect, it } from "vitest";
import { COLLAPSE, type Effect, odds } from "@/game/incidents";
import type { Beat, Choices } from "@/game/story";

describe("the odds", () => {
	it("start at one in five with nobody of the trade, and rise with each", () => {
		expect(odds(0)).toBeCloseTo(0.2);
		expect(odds(1)).toBeCloseTo(0.38);
		for (let n = 0; n < 4; n++) expect(odds(n + 1)).toBeGreaterThan(odds(n));
	});

	it("are never a certainty, and never below nothing", () => {
		expect(odds(4)).toBeCloseTo(0.92, 9);
		expect(odds(100)).toBe(0.92);
		// A count can be taken under zero: with nobody of the trade the odds still stay above nothing.
		expect(odds(-1)).toBeGreaterThanOrEqual(0);
	});
});

describe("what hangs over a town", () => {
	it("lasts a while, has a name, and multiplies by something above nothing", () => {
		const effect: Effect = COLLAPSE;
		expect(effect.label.length).toBeGreaterThan(0);
		expect(effect.seconds).toBeGreaterThan(0);
		for (const factor of [effect.income, effect.fish, effect.exports]) if (factor !== undefined) expect(factor).toBeGreaterThan(0);
		if (effect.mood !== undefined) expect(Math.abs(effect.mood)).toBeLessThanOrEqual(0.2);
	});

	it("is, for a collapsed sea, a quarter of the fish and a worse mood for two and a half minutes", () => {
		expect(COLLAPSE).toEqual({ label: "Ecosystem collapse", fish: 0.25, mood: -0.03, seconds: 150 });
	});
});

describe("a card", () => {
	it("says its line as it stands, or from what has been answered", () => {
		const who = { id: 1, name: "Ada", job: "Diver" };
		const plain: Beat = { id: "plain", who, mood: "happy", says: "Morning", choices: [{ label: "Morning" }] };
		const told: Beat = { id: "told", who, mood: "happy", says: (choices: Choices) => `You said ${choices.answer ?? "nothing"}`, choices: [{ label: "I did", set: { answer: "yes" } }] };
		const text = (beat: Beat, choices: Choices = {}) => (typeof beat.says === "string" ? beat.says : beat.says(choices));
		expect(text(plain)).toBe("Morning");
		expect(text(told)).toBe("You said nothing");
		expect(text(told, told.choices[0]?.set)).toBe("You said yes");
	});
});
