import { describe, expect, it } from "vitest";
import { BIOMES, biomeAt, biomeForSave, biomeLines, biomeOf, BORDER, climateAt, entered, eyeCalm, fullMoon, GYM, heldWeather, HOME, MOON_EVERY, seaDistance, seasAt, seasFrom } from "@/game/biomes";
import { MAPS } from "@/game/world";

describe("the seas", () => {
	it("each has its own name, a middle, a climate the rest of the game knows, and words for the start screen", () => {
		expect(new Set(BIOMES.map((biome) => biome.id)).size).toBe(BIOMES.length);
		expect(new Set(BIOMES.map((biome) => biome.label)).size).toBe(BIOMES.length);
		for (const biome of BIOMES) {
			expect(
				MAPS.some((map) => map.id === biome.family),
				biome.id,
			).toBe(true);
			expect(biome.map.id, biome.id).toBe(biome.family);
			expect(biome.map.label, biome.id).toBe(biome.label);
			expect(
				biomeLines(biome).every((line) => line.length > 8 && !/[!]/.test(line)),
				biome.id,
			).toBe(true);
			expect(biome.renown, biome.id).toBeGreaterThan(0);
		}
	});
	it("are natural seas to begin in, a lake to practise on, and mythical ones that are found and never chosen", () => {
		const of = (kind: string) => BIOMES.filter((biome) => biome.kind === kind);
		expect(of("natural").length).toBeGreaterThanOrEqual(7);
		expect(of("mythical").length).toBeGreaterThanOrEqual(5);
		expect(of("gym").map((biome) => biome.id)).toEqual([GYM]);
		for (const biome of of("mythical")) {
			expect(biome.start, biome.id).toBe(false);
			expect(biome.found?.line.length ?? 0, biome.id).toBeGreaterThan(10);
			// Worth the trip: found only far from where a world begins.
			expect(seaDistance(biome, biomeOf(HOME)), biome.id).toBeGreaterThan(900);
		}
		for (const biome of of("natural")) expect(biome.start, biome.id).toBe(true);
	});
	it("stand far enough apart that no two seas' land can meet", () => {
		for (const a of BIOMES) for (const b of BIOMES) if (a !== b) expect(seaDistance(a, b), `${a.id} and ${b.id}`).toBeGreaterThan(500);
	});
	it("begin in a gentle one: the home sea is calm, seldom stormy, and has land", () => {
		const home = biomeOf(HOME);
		expect(home.map.calm).toBeLessThan(0.6);
		expect(home.map.storms).toBeLessThan(0.2);
		expect(home.start).toBe(true);
		expect(biomeOf("nowhere")).toBe(home);
	});
	it("the lake is safe water: flat, never stormy, no current, no sharks, no life from the open sea", () => {
		const lake = biomeOf(GYM);
		expect(lake.safe).toBe(true);
		expect(lake.map.calm).toBeLessThan(0.1);
		expect(lake.map.storms).toBe(0);
		expect(lake.life).toBeNull();
		expect(heldWeather(lake.x + 40, lake.z - 30)).toBe("Clear");
		for (const biome of BIOMES) if (biome.id !== GYM) expect(biome.safe, biome.id).toBe(false);
	});
});

describe("where one sea becomes another", () => {
	const [home, east] = [biomeOf(HOME), biomeOf("blue")];
	it("a point belongs to the sea whose middle is nearest", () => {
		expect(biomeAt(home.x + 10, home.z - 20)).toBe(home);
		expect(biomeAt(east.x - 100, east.z)).toBe(east);
		for (const biome of BIOMES) expect(biomeAt(biome.x, biome.z)).toBe(biome);
	});
	it("its climate is its own well inside, and half each on the border", () => {
		const inside = climateAt(home.x + 40, home.z + 40);
		expect(inside.calm).toBeCloseTo(home.map.calm, 6);
		expect(inside.deep).toEqual(home.map.deep);
		const [mx, mz] = [(home.x + east.x) / 2, (home.z + east.z) / 2];
		expect(seasAt(mx, mz).share).toBeCloseTo(0.5, 6);
		const border = climateAt(mx, mz);
		expect(border.deep[2]).toBeCloseTo((home.map.deep[2] + east.map.deep[2]) / 2, 6);
	});
	it("changes over a stretch of water, never at a line", () => {
		let last = climateAt(home.x, home.z).deep[2];
		for (let t = 0; t <= 1; t += 0.01) {
			const now = climateAt(home.x + (east.x - home.x) * t, home.z + (east.z - home.z) * t).deep[2];
			expect(Math.abs(now - last)).toBeLessThan(0.03);
			last = now;
		}
		expect(BORDER).toBeGreaterThan(100);
	});
	it("says how far every sea is, nearest first", () => {
		const from = seasFrom(home.x, home.z);
		expect(from[0]?.biome).toBe(home);
		expect(from[0]?.far).toBe(0);
		for (let n = 1; n < from.length; n++) expect(from[n]?.far ?? 0).toBeGreaterThanOrEqual(from[n - 1]?.far ?? 0);
	});
});

describe("finding a sea", () => {
	const day = { night: 0, day: 1 };
	it("a natural sea is entered once across its border, and only once", () => {
		const kelp = biomeOf("kelp");
		const known = new Set([HOME]);
		expect(entered(biomeOf(HOME).x + 20, biomeOf(HOME).z, known, day)).toBeNull();
		expect(entered(kelp.x * 0.5, kelp.z * 0.5, known, day)).toBeNull();
		expect(entered(kelp.x * 0.9, kelp.z * 0.9, known, day)).toBe(kelp);
		known.add(kelp.id);
		expect(entered(kelp.x, kelp.z, known, day)).toBeNull();
	});
	it("the glowing sea is found by night", () => {
		const glow = biomeOf("glow");
		expect(entered(glow.x + 30, glow.z, new Set(), day)).toBeNull();
		expect(entered(glow.x + 30, glow.z, new Set(), { night: 1, day: 1 })).toBe(glow);
		expect(climateAt(glow.x, glow.z, 1).deep[1]).toBeGreaterThan(climateAt(glow.x, glow.z, 0).deep[1] * 3);
	});
	it("the maelstrom is found in its eye: a storm stands all round it, and the eye is calm", () => {
		const whirl = biomeOf("maelstrom");
		expect(heldWeather(whirl.x + 150, whirl.z)).toBe("Storm");
		expect(heldWeather(whirl.x + 10, whirl.z)).toBe("Clear");
		expect(eyeCalm(whirl.x, whirl.z)).toBeLessThan(0.2);
		expect(eyeCalm(whirl.x + 150, whirl.z)).toBe(1);
		expect(entered(whirl.x + 150, whirl.z, new Set(), day)).toBeNull();
		expect(entered(whirl.x + 20, whirl.z, new Set(), day)).toBe(whirl);
	});
	it("the ship graveyard lies becalmed in a fog that does not lift", () => {
		const yard = biomeOf("graveyard");
		expect(yard.mist).toBeGreaterThan(0.5);
		expect(yard.map.calm).toBeLessThan(0.1);
		expect(heldWeather(yard.x - 100, yard.z + 50)).toBe("Clear");
	});
	it("the moon is full one night in every few", () => {
		const nights = Array.from({ length: MOON_EVERY * 3 }, (_, n) => fullMoon(n + 1));
		expect(nights.filter(Boolean).length).toBe(3);
	});
});

describe("a world saved before there were seas", () => {
	it("is in the sea nearest what it was: its climate kept, its place become a sea", () => {
		expect(biomeForSave("ocean", "lagoon").id).toBe("blue");
		expect(biomeForSave("ocean", "high-seas").id).toBe("seas");
		expect(biomeForSave("ocean", "north-swell").id).toBe("ice");
		expect(biomeForSave("islands", "lagoon").id).toBe("isles");
		expect(biomeForSave("islands", "high-seas").id).toBe("kelp");
		expect(biomeForSave("islands", "north-swell").id).toBe("ice");
		expect(biomeForSave("canal", "lagoon").id).toBe("mangrove");
		expect(biomeForSave("coast", "lagoon").id).toBe("mangrove");
		expect(biomeForSave("lake", "lagoon").id).toBe("lake");
		for (const place of ["ocean", "islands", "canal", "coast"]) for (const map of MAPS) expect(biomeForSave(place, map.id).family, `${place} ${map.id}`).toBe(map.id);
	});
	it("a world saved since names its sea", () => {
		for (const biome of BIOMES) expect(biomeForSave(biome.id, biome.family)).toBe(biome);
		expect(biomeForSave(undefined, undefined).id).toBe("blue");
	});
});
