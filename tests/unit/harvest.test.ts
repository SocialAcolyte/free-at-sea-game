import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import { BACK, createHarvest, SHOAL_BACK } from "@/game/harvest";
import { ITEMS, type ItemId, materialsFor } from "@/game/saga";
import { SEABED } from "@/game/seabed";
import { REACH, SHOAL_REACH } from "@/game/survive";
import { MAPS } from "@/game/world";
import { COSTS } from "@/game/blocks";
import type { TessellateScene } from "@/lab/tessellate/scene";

/** The scene as far as the harvest needs it: somewhere to put a mesh, and a material to give it. Nothing is drawn. */
const scene = () => {
	const meshes: THREE.Object3D[] = [];
	const stand = {
		shader: () => ({}) as THREE.Material,
		adopt: <T extends THREE.Object3D>(mesh: T) => (meshes.push(mesh), mesh),
		bound: <T extends THREE.Object3D>(mesh: T) => mesh,
		drop: (mesh: THREE.Object3D) => void meshes.splice(meshes.indexOf(mesh), 1),
	};
	return { scene: stand as unknown as TessellateScene, meshes };
};
const SHOALS = [
	{ x: 6, y: -1.2, z: 4 },
	{ x: -30, y: -2, z: 12 },
];
/** Open ocean; or an island of sand 20 m across at the middle, rising to a hill. */
const ocean = () => null;
const island = (x: number, z: number) => (Math.hypot(x - 60, z) < 20 ? Math.max(0.1, 2 - Math.hypot(x - 60, z) / 10) : null);
const make = (climate: string, ground: (x: number, z: number) => number | null = ocean, taken?: [number, number][]) => createHarvest(scene().scene, { climate, ground, solid: () => false, shoals: SHOALS, taken });
const SOLD = SEABED.map((b) => b.id as string).concat("base", "lane");

describe("what lies about", () => {
	it("is the same every time the world is made", () => {
		for (const map of MAPS) expect(make(map.id, island).debug()).toEqual(make(map.id, island).debug());
	});

	it("differs by climate", () => {
		const [tropics, arctic] = [make("lagoon").debug().kinds, make("north-swell").debug().kinds];
		expect(arctic["ore:bed"] ?? 0).toBeGreaterThan(tropics["ore:bed"] ?? 0);
		expect(arctic["kelp:bed"] ?? 0).toBeGreaterThan(tropics["kelp:bed"] ?? 0);
		expect(tropics["pearl:bed"] ?? 0).toBeGreaterThan(arctic["pearl:bed"] ?? 0);
	});

	it("grows a lagoon's seagrass in its meadows, not on the deep floor, as many as there would have been", () => {
		const meadows = [
			{ x: 40, y: -0.4, z: 10 },
			{ x: 44, y: -0.7, z: -6 },
		];
		const on = createHarvest(scene().scene, { climate: "lagoon", ground: ocean, solid: () => false, shoals: SHOALS, meadows });
		const off = make("lagoon");
		expect(on.debug().kinds["kelp:bed"]).toBe(off.debug().kinds["kelp:bed"]);
		const cut = on.find("kelp", "bed", 0, 0);
		expect(cut).not.toBeNull();
		expect(meadows.some((m) => Math.hypot((cut?.x ?? 0) - m.x, (cut?.z ?? 0) - m.z) < 0.5 && cut?.y === m.y)).toBe(true);
		// Kelp beds elsewhere stay on the bottom.
		const cold = createHarvest(scene().scene, { climate: "north-swell", ground: ocean, solid: () => false, shoals: SHOALS, meadows });
		expect((cold.find("kelp", "bed", 0, 0)?.y ?? 0) < -3).toBe(true);
	});

	it("takes an unknown climate as the high seas", () => {
		expect(make("nowhere").debug()).toEqual(make("high-seas").debug());
	});

	it("puts a shoal of fish wherever the sea has one", () => {
		expect(make("lagoon").debug().kinds["fish:shoal"]).toBe(SHOALS.length);
	});

	it("puts nothing on the seabed or afloat where there is land, and nothing ashore where there is none", () => {
		const open = make("lagoon").debug().kinds;
		expect(Object.keys(open).filter((key) => key.endsWith(":land"))).toEqual([]);
		const harvest = make("lagoon", island);
		for (const lies of ["bed", "float"] as const) {
			for (const item of Object.keys(ITEMS) as ItemId[]) {
				const find = harvest.find(item, lies, 60, 0);
				if (find) expect(island(find.x, find.z), `${item} ${lies} at ${find.x}, ${find.z}`).toBeNull();
			}
		}
		for (const item of Object.keys(ITEMS) as ItemId[]) {
			const find = harvest.find(item, "land", 60, 0);
			if (find) expect(island(find.x, find.z)).not.toBeNull();
		}
		expect(Object.keys(harvest.debug().kinds).some((key) => key.endsWith(":land"))).toBe(true);
	});

	it.each(MAPS.map((m) => m.id))("holds, on open ocean in the %s, every item any bill can ask for", (climate) => {
		// A survivor's bills are paid in items: one that cannot be found anywhere on a map could never be paid.
		const here = new Set(Object.keys(make(climate).debug().kinds).map((key) => key.split(":")[0]));
		const asked = new Set([...SOLD.flatMap((id) => Object.keys(materialsFor(id, 4000))), ...Object.values(COSTS).flatMap((styles) => styles.flatMap((price) => Object.keys(price).filter((key) => key !== "credits")))]);
		expect([...asked].filter((item) => !here.has(item))).toEqual([]);
	});

	it("holds something to eat on every map", () => {
		for (const map of MAPS) {
			const here = Object.keys(make(map.id).debug().kinds).map((key) => key.split(":")[0] as ItemId);
			expect(here.some((item) => ITEMS[item].eat)).toBe(true);
		}
	});

	it("keeps each kind plentiful enough to build with", () => {
		for (const map of MAPS) {
			const kinds = make(map.id, island).debug().kinds;
			const count = (item: string) => Object.entries(kinds).reduce((sum, [key, n]) => sum + (key.startsWith(`${item}:`) ? n : 0), 0);
			for (const item of ["wood", "scrap", "stone", "shell", "kelp", "ore"]) expect(count(item), `${item} in ${map.id}`).toBeGreaterThan(10);
			expect(count("pearl"), `pearls in ${map.id}`).toBeGreaterThan(0);
		}
	});
});

describe("taking things", () => {
	it("finds the nearest thing within reach, and nothing beyond it", () => {
		const harvest = make("high-seas");
		const shell = harvest.find("shell", "bed", 0, 0);
		if (!shell) throw new Error("no shell");
		expect(harvest.near(shell.x, shell.y, shell.z, REACH, SHOAL_REACH)?.id).toBe(shell.id);
		expect(harvest.near(shell.x, shell.y + REACH * 1.01 + 50, shell.z, REACH, SHOAL_REACH)).toBeNull();
	});

	it("reaches further for a shoal than for a thing", () => {
		const harvest = make("high-seas");
		const [shoal] = SHOALS;
		if (!shoal) throw new Error("no shoal");
		const off = SHOAL_REACH - 0.2;
		expect(off).toBeGreaterThan(REACH);
		const got = harvest.near(shoal.x + off, shoal.y, shoal.z, 0.01, SHOAL_REACH);
		expect(got).toMatchObject({ item: "fish", lies: "shoal" });
	});

	it("takes a thing once, until it is back", () => {
		const harvest = make("high-seas");
		const scrap = harvest.find("scrap", "bed", 0, 0);
		if (!scrap) throw new Error("no scrap");
		expect(harvest.take(scrap.id, 100)).toBe(true);
		expect(harvest.take(scrap.id, 101)).toBe(false);
		expect(harvest.debug().taken).toBe(1);
		expect(harvest.near(scrap.x, scrap.y, scrap.z, 0.05, 0.05)).toBeNull();
		expect(harvest.state()).toEqual([[scrap.id, 100 + scrap.back]]);
		harvest.tick(100 + scrap.back - 1);
		expect(harvest.debug().taken).toBe(1);
		harvest.tick(100 + scrap.back);
		expect(harvest.debug().taken).toBe(0);
		expect(harvest.take(scrap.id, 500)).toBe(true);
	});

	it("refuses a find that does not exist", () => {
		const harvest = make("high-seas");
		expect(harvest.take(-1, 0)).toBe(false);
		expect(harvest.take(harvest.debug().total, 0)).toBe(false);
		expect(harvest.debug().taken).toBe(0);
	});

	it("brings a shoal back much sooner than a thing", () => {
		expect(SHOAL_BACK).toBeLessThan(BACK);
		const harvest = make("high-seas");
		const shoal = harvest.find("fish", "shoal", 6, 4);
		expect(shoal?.back).toBe(SHOAL_BACK);
	});

	it("opens a saved world with what was taken still gone, and brings it back on time", () => {
		const first = make("lagoon", island);
		const wood = first.find("wood", "land", 60, 0);
		if (!wood) throw new Error("no wood ashore");
		first.take(wood.id, 40);
		const again = make("lagoon", island, first.state());
		expect(again.debug().taken).toBe(1);
		expect(again.find("wood", "land", wood.x, wood.z)?.id).not.toBe(wood.id);
		again.tick(40 + wood.back);
		expect(again.find("wood", "land", wood.x, wood.z)?.id).toBe(wood.id);
	});

	it("points the way to the nearest thing of the kinds asked for", () => {
		const harvest = make("high-seas");
		const afloat = harvest.nearest(0, 0, 0, 200, ["float"]);
		expect(afloat?.lies).toBe("float");
		expect(afloat?.d).toBeGreaterThan(0);
		expect(harvest.nearest(0, 0, 0, 200, ["land"])).toBeNull();
		expect(harvest.nearest(0, 0, 0, 0.0001, ["bed", "float", "shoal"])).toBeNull();
	});

	it("moves its meshes with the world under a town that drifts, and takes them out of the scene when done", () => {
		const { scene: stand, meshes } = scene();
		const harvest = createHarvest(stand, { climate: "lagoon", ground: ocean, solid: () => false, shoals: SHOALS });
		expect(meshes.length).toBeGreaterThan(0);
		harvest.shift(3, -4);
		for (const mesh of meshes) expect([mesh.position.x, mesh.position.z]).toEqual([-3, 4]);
		harvest.dispose();
		expect(meshes).toHaveLength(0);
	});
});
