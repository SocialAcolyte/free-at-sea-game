import { describe, expect, it } from "vitest";
import { createRenown } from "../../src/game/renown";

describe("renown", () => {
	it("only goes up, by whole amounts, and says each gain", () => {
		const said: string[] = [];
		const renown = createRenown(10, (label, amount, total) => said.push(`${label} ${amount} ${total}`));
		expect(renown.gain(5.7, "First House")).toBe(15);
		expect(renown.gain(0, "Nothing")).toBe(15);
		expect(renown.gain(-3, "Less")).toBe(15);
		expect(said).toEqual(["First House 5 15"]);
		expect(renown.recent()[0]).toEqual({ label: "First House", amount: 5, total: 15 });
	});

	it("keeps a quiet gain from being said, and counts it all the same", () => {
		const said: string[] = [];
		const renown = createRenown(0, (label) => said.push(label));
		renown.gain(5, "Barracuda", true);
		expect(said).toEqual([]);
		expect(renown.total()).toBe(5);
	});
});
