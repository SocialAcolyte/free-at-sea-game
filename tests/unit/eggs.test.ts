import { describe, expect, it } from "vitest";
import { BOTTLE_DAY, bottleLine, listenFor, MOON_WHALE, moonWhaleNow, SEQUENCE } from "@/game/eggs";
import { cheatOf, CHEATS, HOURS, marks } from "@/game/cheats";

describe("the pilot's sequence", () => {
	it("is heard only whole and in order", () => {
		const hear = listenFor();
		const said = SEQUENCE.map((key) => hear(key));
		expect(said.slice(0, -1).every((one) => !one)).toBe(true);
		expect(said.at(-1)).toBe(true);
	});

	it("starts again after a wrong key, and is not spoilt by a stray key before it", () => {
		const hear = listenFor(["a", "b", "c"]);
		for (const key of ["a", "b", "x", "a", "b"]) expect(hear(key)).toBe(false);
		expect(hear("c")).toBe(true);
		for (const key of ["a", "a", "b"]) expect(hear(key)).toBe(false);
		expect(hear("c")).toBe(true);
		const pilot = listenFor();
		for (const key of ["ArrowUp", ...SEQUENCE.slice(0, -1)]) expect(pilot(key)).toBe(false);
		expect(pilot("KeyA")).toBe(true);
	});
});

describe("the moon whale", () => {
	it("comes only out on the water on a full-moon night, and only once", () => {
		const low = MOON_WHALE.chance / 2;
		expect(moonWhaleNow(true, true, true, false, low)).toBe(true);
		expect(moonWhaleNow(false, true, true, false, low)).toBe(false);
		expect(moonWhaleNow(true, false, true, false, low)).toBe(false);
		expect(moonWhaleNow(true, true, false, false, low)).toBe(false);
		expect(moonWhaleNow(true, true, true, true, low)).toBe(false);
		expect(moonWhaleNow(true, true, true, false, MOON_WHALE.chance)).toBe(false);
	});
});

describe("the bottle from yourself", () => {
	it("comes well into a world, and names whoever wrote it", () => {
		expect(BOTTLE_DAY).toBeGreaterThan(20);
		expect(bottleLine("Ada")).toContain("Ada");
		expect(bottleLine("")).not.toContain(", well done");
	});
});

describe("the codes", () => {
	it("are read whatever the case and the spacing", () => {
		expect(cheatOf("albatross")).toEqual({ id: "fly", code: "ALBATROSS" });
		expect(cheatOf("doubloons")).toBeNull();
		expect(cheatOf("  Fair Weather ")).toEqual({ id: "weather", code: "FAIRWEATHER", arg: "Clear" });
		expect(cheatOf("let it blow")).toEqual({ id: "weather", code: "LETITBLOW", arg: "" });
		expect(cheatOf("midnight")).toEqual({ id: "time", code: "MIDNIGHT", arg: HOURS.MIDNIGHT });
		expect(cheatOf("nothing at all")).toBeNull();
		expect(cheatOf("")).toBeNull();
	});

	it("cover tech, flight, the hour and the weather, each code once", () => {
		const ids = new Set(CHEATS.map((one) => one.id));
		for (const id of ["tech", "fly", "time", "weather"] as const) expect(ids.has(id)).toBe(true);
		expect(new Set(CHEATS.map((one) => one.code)).size).toBe(CHEATS.length);
	});

	it("put the hour in the part of the day each names", () => {
		// world.ts: dusk from 0.6, night from 0.72, dawn from 0.93.
		expect(HOURS.DUSK).toBeGreaterThanOrEqual(0.6);
		expect(HOURS.DUSK).toBeLessThan(0.72);
		expect(HOURS.MIDNIGHT).toBeGreaterThanOrEqual(0.72);
		expect(HOURS.MIDNIGHT).toBeLessThan(0.93);
		expect(HOURS.NOON).toBeLessThan(0.6);
	});

	it("mark the world, all but the list of them", () => {
		expect(marks({ id: "fly", code: "ALBATROSS" })).toBe(true);
		expect(marks({ id: "list", code: "CODES" })).toBe(false);
	});
});
