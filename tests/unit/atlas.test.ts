import { afterEach, describe, expect, it } from "vitest";
import { ANCHOR, CELL, layAtlas, neighbours, ONE_RINGS, randomSeed, seedNumber, warmth } from "@/game/atlas";
import { atlasAside } from "@/game/net";
import { atlasInUse, atlasKey, BIOMES, biomeAt, biomeForSave, biomeOf, CLASSIC, climateAt, HOME, seasAt, seasFor, useAtlas } from "@/game/biomes";

const kindOf = (id: string) => CLASSIC.find((biome) => biome.id === id)!;
const SEEDS = Array.from({ length: 240 }, (_, n) => (n % 3 === 0 ? String(n * 7919) : n % 3 === 1 ? `sea ${n}` : `${n}-Ünïcode-${n * 31}`));
/**
 * Each seed's seas, laid once and shared by the checks that only look at them: laying out 240 seeds over and over was
 * most of what these checks cost. That a seed is laid out the same every time is checked on its own, below.
 */
const laid = new Map<string, ReturnType<typeof layAtlas>>();
const seasOf = (seed: string) => {
	if (!laid.has(seed)) laid.set(seed, layAtlas(seed, CLASSIC));
	return laid.get(seed)!;
};

afterEach(() => useAtlas({}));

describe("a seed", () => {
	it("is a number made from what was typed: the same text the same number, round it nothing", () => {
		expect(seedNumber("12345")).toBe(seedNumber("12345"));
		expect(seedNumber("  12345 ")).toBe(seedNumber("12345"));
		expect(seedNumber("12345")).not.toBe(seedNumber("12346"));
		expect(seedNumber("Kelp")).not.toBe(seedNumber("kelp"));
		for (const seed of SEEDS) expect(Number.isInteger(seedNumber(seed)) && seedNumber(seed) >= 0 && seedNumber(seed) < 2 ** 32).toBe(true);
	});
	it("left empty is one at random, a number a player could type back", () => {
		expect(randomSeed(() => 0)).toBe("1");
		expect(randomSeed(() => 0.5)).toMatch(/^\d{1,9}$/);
		expect(randomSeed(() => 0.999999999)).toMatch(/^\d{9}$/);
	});
});

// Hundreds of seeds laid out and checked: seconds alone, and many times that on a machine busy with other work.
describe("the seas laid out on a seed", { timeout: 120000 }, () => {
	it("are the same every time for the same seed, and differ from seed to seed", () => {
		for (const seed of SEEDS.slice(0, 40)) expect(layAtlas(seed, CLASSIC)).toEqual(layAtlas(seed, CLASSIC));
		const shapes = new Set(SEEDS.slice(0, 40).map((seed) => JSON.stringify(layAtlas(seed, CLASSIC))));
		expect(shapes.size).toBe(40);
	});
	it("stay where a saved world's seed put them: the layout is not changed under worlds already made", () => {
		// Pinned: a change here moves the seas of every world made on a seed. Whole metres, no sines, the same in every browser.
		expect(layAtlas("harbour", CLASSIC).map((sea) => [sea.id, sea.x, sea.z])).toEqual([
			["lake", 0, 0],
			["mangrove", 299, 488],
			["seas", 602, 40],
			["kelp", -312, -528],
			["ice", -620, -13],
			["volcano", 12, 1001],
			["blue", 20, -1030],
			["karst", 916, -491],
			["isles", 1196, 20],
			["maelstrom", -1527, 540],
			["cathedral", -1774, 27],
			["glow", 1758, 1038],
			["graveyard", 6, -2055],
			["drowned", 625, 2096],
			["drift", -1209, 2072],
		]);
		expect(layAtlas("harbour", CLASSIC, "kelp").slice(0, 4)).toEqual([
			{ id: "kelp", x: 0, z: 0 },
			{ id: "kelp", x: -608, z: 0 },
			{ id: "kelp", x: -319, z: 535 },
			{ id: "kelp", x: -304, z: -489 },
		]);
	});
	it("hold every sea once, the natural ones round the middle, the middle itself one of them", () => {
		for (const seed of SEEDS) {
			const seas = seasOf(seed);
			expect(seas.map((sea) => sea.id).sort(), seed).toEqual(CLASSIC.map((biome) => biome.id).sort());
			expect(seas[0], seed).toMatchObject({ x: 0, z: 0 });
			expect(kindOf(seas[0]!.id).kind, seed).not.toBe("mythical");
			for (const sea of seas) if (kindOf(sea.id).kind !== "mythical") expect(Math.hypot(sea.x, sea.z), `${seed}: ${sea.id}`).toBeLessThan(2 * CELL + 60);
		}
	});
	it("stand far enough apart that no two seas' land can meet", () => {
		for (const seed of SEEDS) {
			const seas = seasOf(seed);
			for (const a of seas) for (const b of seas) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z), `${seed}: ${a.id} and ${b.id}`).toBeGreaterThan(500);
		}
	});
	it("put the mythical seas far out: none within 900 m of any sea a world can be begun in", () => {
		for (const seed of SEEDS) {
			const seas = seasOf(seed);
			const [far, near] = [seas.filter((sea) => kindOf(sea.id).kind === "mythical"), seas.filter((sea) => kindOf(sea.id).start)];
			expect(far.length).toBe(6);
			for (const a of far) for (const b of near) expect(Math.hypot(a.x - b.x, a.z - b.z), `${seed}: ${a.id} from ${b.id}`).toBeGreaterThan(900);
		}
	});
	it("have sensible neighbours: seas whose waters meet are a step apart in warmth at most, so the ice never meets the tropics", () => {
		for (const seed of SEEDS) {
			const seas = seasOf(seed);
			const touching = neighbours(seas);
			seas.forEach((a, i) => {
				for (const j of touching[i]!) expect(Math.abs(warmth(kindOf(a.id)) - warmth(kindOf(seas[j]!.id))), `${seed}: ${a.id} beside ${seas[j]!.id}`).toBeLessThanOrEqual(1);
			});
			const ice = seas.findIndex((sea) => sea.id === "ice");
			for (const j of touching[ice]!) expect(["volcano", "isles", "blue", "mangrove", "karst"], seed).not.toContain(seas[j]!.id);
		}
	});
	it("lay each mythical sea against the one its finding is told by", () => {
		for (const seed of SEEDS) {
			const seas = seasOf(seed);
			const touching = neighbours(seas);
			for (const [far, by] of Object.entries(ANCHOR)) {
				const [i, j] = [seas.findIndex((sea) => sea.id === far), seas.findIndex((sea) => sea.id === by)];
				expect(touching[i]!.has(j), `${seed}: ${far} against ${by}`).toBe(true);
			}
		}
	});
	it("go by the same rule as the fixed atlas, which keeps it too", () => {
		const touching = neighbours(CLASSIC);
		CLASSIC.forEach((a, i) => {
			for (const j of touching[i]!) expect(Math.abs(warmth(a) - warmth(CLASSIC[j]!)), `${a.id} beside ${CLASSIC[j]!.id}`).toBeLessThanOrEqual(1);
		});
	});
});

describe("a world of one sea", () => {
	it("is that sea in every cell: the same seed the same places, its middle at the middle", () => {
		const seas = layAtlas("7", CLASSIC, "kelp");
		expect(seas.length).toBe(1 + 3 * ONE_RINGS * (ONE_RINGS + 1));
		expect(new Set(seas.map((sea) => sea.id))).toEqual(new Set(["kelp"]));
		expect(seas[0]).toEqual({ id: "kelp", x: 0, z: 0 });
		expect(layAtlas("7", CLASSIC, "kelp")).toEqual(seas);
		expect(layAtlas("8", CLASSIC, "kelp")).not.toEqual(seas);
		for (const a of seas) for (const b of seas) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(500);
	});
	it("is that sea wherever one goes, climate and all, and nothing else is found there", () => {
		useAtlas({ seed: "7", one: "volcano" });
		const volcano = kindOf("volcano");
		for (let k = 0; k < 60; k++) {
			const [x, z] = [Math.cos(k * 2.4) * k * 70, Math.sin(k * 2.4) * k * 70];
			expect(biomeAt(x, z).id).toBe("volcano");
			expect(climateAt(x, z).calm).toBeCloseTo(volcano.map.calm, 6);
		}
		expect(atlasInUse()).toEqual({ seed: "7", one: "volcano" });
	});
	it("can only be a natural sea: a mythical one or the lake is not a world of its own", () => {
		expect(atlasKey({ seed: "1", one: "glow" })).toBe("1");
		expect(atlasKey({ seed: "1", one: "lake" })).toBe("1");
		expect(atlasKey({ seed: "1", one: "ice" })).toBe("1/ice");
	});
});

describe("the atlas in use", () => {
	it("is the fixed one until a world with a seed is opened", () => {
		expect(BIOMES).toBe(CLASSIC);
		expect(atlasKey({})).toBe("");
		expect(seasFor({})).toBe(CLASSIC);
		expect(atlasInUse()).toEqual({});
	});
	it("is laid out once for a seed, the same seas each time it is asked for", () => {
		expect(seasFor({ seed: "abc" })).toBe(seasFor({ seed: "abc" }));
		expect(seasFor({ seed: "abc" })).not.toBe(seasFor({ seed: "abd" }));
		expect(seasFor({ seed: "abc", one: "isles" })).not.toBe(seasFor({ seed: "abc" }));
	});
	it("is what every question about the seas is asked of once it is used, and the fixed atlas again after", () => {
		useAtlas({ seed: "42" });
		const placed = layAtlas("42", CLASSIC);
		expect(BIOMES.map((sea) => [sea.id, sea.x, sea.z])).toEqual(placed.map((sea) => [sea.id, sea.x, sea.z]));
		for (const sea of placed) {
			expect(biomeOf(sea.id)).toMatchObject({ x: sea.x, z: sea.z, label: kindOf(sea.id).label, map: kindOf(sea.id).map });
			expect(seasAt(sea.x + 20, sea.z - 30).first.id).toBe(sea.id);
		}
		useAtlas({});
		expect(BIOMES).toBe(CLASSIC);
		expect(biomeOf(HOME)).toBe(CLASSIC[0]);
	});
	it("tells a far sea's finding without a compass point the seed may have turned", () => {
		useAtlas({ seed: "42" });
		for (const sea of BIOMES) if (sea.found) expect(sea.found.line, sea.id).not.toMatch(/\b(east|west|north|south)/i);
	});
});

describe("a world from before there were seeds", () => {
	it("keeps the fixed atlas, each sea where it always was", () => {
		const at = Object.fromEntries(CLASSIC.map((biome) => [biome.id, [biome.x, biome.z]]));
		expect(at).toEqual({
			isles: [0, 0],
			blue: [600, 0],
			volcano: [300, 520],
			mangrove: [-300, 520],
			lake: [-600, 0],
			kelp: [-300, -520],
			seas: [300, -520],
			karst: [-900, 520],
			ice: [0, -1040],
			glow: [900, 520],
			drift: [0, 1040],
			graveyard: [1200, 0],
			maelstrom: [900, -520],
			drowned: [1560, 760],
			cathedral: [-260, -1640],
		});
	});
	it("opens on it: a save with no seed is laid out as the fixed atlas, its sea found by its place as before", () => {
		useAtlas({ seed: "9" });
		// As main.ts opens a saved world: its seed and its one sea, neither of which an old save has.
		const old: { place: string; map: string; seed?: string; one?: string } = { place: "islands", map: "high-seas" };
		useAtlas({ seed: old.seed, one: old.one });
		expect(BIOMES).toBe(CLASSIC);
		expect(biomeForSave(old.place, old.map)).toBe(biomeOf("kelp"));
		expect(biomeForSave("volcano", "lagoon")).toMatchObject({ x: 300, z: 520 });
	});
	it("and a world with a seed opens on its own seas again", () => {
		const saved = { place: "kelp", seed: "1234" };
		useAtlas({ seed: saved.seed });
		const kelp = layAtlas("1234", CLASSIC).find((sea) => sea.id === "kelp")!;
		expect(biomeForSave(saved.place, "high-seas")).toMatchObject({ x: kelp.x, z: kelp.z });
	});
});

describe("two players on one seed", () => {
	it("are set aside so that each is where they are in the seas the other sees, wherever each world was begun", () => {
		useAtlas({ seed: "harbour" });
		const key = atlasKey({ seed: "harbour" });
		// One begun in the Kelp Coast, the other (the first, whose frame is shared) in the Fire Islands.
		const [kelp, fire] = [biomeOf("kelp"), biomeOf("volcano")];
		const aside = atlasAside({ key, x: kelp.x, z: kelp.z }, { key, x: fire.x, z: fire.z })!;
		for (const [x, z] of [
			[0, 0],
			[140, -60],
			[-700, 900],
		] as const) {
			// A point of the second's world, as the first is told of it and sees it on their own atlas.
			const [sx, sz] = [x + aside.x, z + aside.z];
			expect(seasAt(fire.x + sx, fire.z + sz).first).toBe(seasAt(kelp.x + x, kelp.z + z).first);
		}
	});
	it("are not lined up by their seas on different seeds, or when either world is from before there were seeds", () => {
		expect(atlasAside({ key: "1", x: 0, z: 0 }, { key: "2", x: 600, z: 0 })).toBeNull();
		expect(atlasAside(undefined, { key: "2", x: 600, z: 0 })).toBeNull();
		expect(atlasAside({ key: "2", x: 600, z: 0 }, undefined)).toBeNull();
		expect(atlasAside({ key: "2", x: 600.4, z: -1040 }, { key: "2", x: 0, z: 0 })).toEqual({ x: 600, z: -1040 });
	});
});
