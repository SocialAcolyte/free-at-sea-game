import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ITEMS } from "@/game/saga";
import { createVillages, planVillages, ROSTER, STORY_NAMES, styleFor, type Village, VILLAGE_KINDS, villageGround, type VillageOptions, villageSolid } from "@/game/villages";
import { FREEBOARD } from "@/lab/tessellate/layout";
import type { TessellateScene } from "@/lab/tessellate/scene";

/** Two islands and the town's own water kept clear. */
const ISLANDS = [
	{ x: 45, z: 5, r: 18 },
	{ x: -35, z: 40, r: 10 },
];
const isLand = (x: number, z: number) => ISLANDS.some((i) => Math.hypot(x - i.x, z - i.z) < i.r);
const CLEAR = [{ x: 0, z: -50, r: 14 }];
const OPTIONS: VillageOptions = { reach: 110, count: 8, isLand, keepClear: CLEAR };
const SEEDS = [1, 7, 42, 1234, 98765];

/** Every point of a village that stands in or over the water. */
const pointsOf = (v: Village) => [
	...v.platforms.flatMap((p) => {
		const far = p.square ? p.r * Math.SQRT2 : p.r;
		return Array.from({ length: 8 }, (_, k) => [p.x + Math.cos((k / 8) * Math.PI * 2) * far, p.z + Math.sin((k / 8) * Math.PI * 2) * far] as const);
	}),
	[v.jetty.x, v.jetty.z] as const,
	[v.jetty.tie.x, v.jetty.tie.z] as const,
	...v.features.map((f) => [f.x, f.z] as const),
];

/** The scene as far as the villages need it: somewhere to put a mesh, and a material to give it. Nothing is drawn. */
const stand = () => {
	const meshes: THREE.Object3D[] = [];
	const scene = {
		shader: () => ({ dispose() {} }) as unknown as THREE.Material,
		adopt: <T extends THREE.Object3D>(mesh: T) => (meshes.push(mesh), mesh),
		drop: (mesh: THREE.Object3D) => void meshes.splice(meshes.indexOf(mesh), 1),
		bound: <T extends THREE.Object3D>(mesh: T) => mesh,
	};
	return { scene: scene as unknown as TessellateScene, meshes };
};

describe("where the villages are", () => {
	it("is the same for a seed every time, and differs between seeds", () => {
		for (const seed of SEEDS) expect(planVillages(seed, OPTIONS)).toEqual(planVillages(seed, OPTIONS));
		expect(planVillages(1, OPTIONS)).not.toEqual(planVillages(2, OPTIONS));
	});

	it("finds as many as asked for when there is room, between 25 units and the reach from the middle, 30 apart", () => {
		for (const seed of SEEDS) {
			const villages = planVillages(seed, OPTIONS);
			expect(villages.length).toBe(OPTIONS.count);
			for (const v of villages) {
				const d = Math.hypot(v.x, v.z);
				expect(d).toBeGreaterThanOrEqual(25);
				expect(d).toBeLessThanOrEqual(OPTIONS.reach);
			}
			for (const [n, a] of villages.entries()) for (const b of villages.slice(n + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(30);
		}
	});

	it("keeps 4 units off any land and out of every kept-clear circle", () => {
		for (const seed of SEEDS) {
			for (const v of planVillages(seed, OPTIONS)) {
				for (const [x, z] of pointsOf(v)) {
					for (const i of ISLANDS) expect(Math.hypot(x - i.x, z - i.z), `${v.name} near the island at ${i.x}, ${i.z}`).toBeGreaterThanOrEqual(i.r + 4);
					for (const c of CLEAR) expect(Math.hypot(x - c.x, z - c.z)).toBeGreaterThanOrEqual(c.r);
				}
			}
		}
	});

	it("gives up rather than crowd, and finds none where the reach is short of 25", () => {
		const crowded = planVillages(3, { ...OPTIONS, reach: 40, count: 50 });
		expect(crowded.length).toBeLessThan(50);
		for (const [n, a] of crowded.entries()) for (const b of crowded.slice(n + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(30);
		expect(planVillages(3, { ...OPTIONS, reach: 20 })).toEqual([]);
		expect(planVillages(3, { ...OPTIONS, isLand: () => true })).toEqual([]);
	});
});

describe("a village", () => {
	const all = SEEDS.flatMap((seed) => planVillages(seed, { ...OPTIONS, reach: 160, count: 12 }));

	it("comes in every kind", () => {
		const kinds = new Set(all.map((v) => v.kind));
		for (const kind of VILLAGE_KINDS) expect(kinds.has(kind), kind).toBe(true);
	});

	it("has 3 to 8 decks standing at about deck height: a common with a hearth and a notice board, a landing, homes, and what its kind is there for", () => {
		const wants: Record<string, string[]> = {
			fishing: ["rack", "nets", "canoe"],
			post: ["pump", "drums", "crates"],
			boatyard: ["frame", "timber"],
			salt: ["pan", "saltheap"],
			pearl: ["shells", "table"],
			light: ["crib", "tower"],
			station: ["mast", "table"],
		};
		const uses: Record<string, string> = { fishing: "smokehouse", post: "store", boatyard: "boathouse", station: "lab", light: "keeper" };
		for (const v of all) {
			expect(v.platforms.length, v.name).toBeGreaterThanOrEqual(3);
			expect(v.platforms.length, v.name).toBeLessThanOrEqual(8);
			for (const p of v.platforms) expect(Math.abs(p.top - FREEBOARD)).toBeLessThanOrEqual(0.03);
			expect(v.platforms.filter((p) => p.role === "common").length, `${v.name} has one common`).toBe(1);
			expect(v.platforms.filter((p) => p.role === "landing").length, `${v.name} has a landing`).toBe(1);
			expect(
				v.platforms.some((p) => p.role === (v.kind === "light" ? "crib" : "work")),
				`${v.name} has somewhere to work`,
			).toBe(true);
			expect(
				v.platforms.some((p) => p.role === "home"),
				`${v.name} has a home deck`,
			).toBe(true);
			expect(v.platforms[v.jetty.from]!.role, `${v.name}'s jetty leaves its landing`).toBe("landing");
			expect(v.huts.length).toBeGreaterThan(0);
			for (const h of v.huts) expect(villageGround([v], h.x, h.z)).not.toBeNull();
			const has = new Set<string>(v.features.map((f) => f.kind));
			for (const kind of ["hearth", "board", "lamp", ...(wants[v.kind] ?? [])]) expect(has.has(kind), `${v.name} (${v.kind}) has a ${kind}`).toBe(true);
			const use = uses[v.kind];
			if (use)
				expect(
					v.huts.some((h) => h.use === use),
					`${v.name} (${v.kind}) has its ${use}`,
				).toBe(true);
			// Somewhere to sleep, and smoke from a chimney or at least from the hearth.
			expect(
				v.huts.some((h) => h.use === "home" || h.use === "keeper"),
				`${v.name} has a home`,
			).toBe(true);
			expect(v.smokes.length).toBeGreaterThan(0);
		}
	});

	it("has its hearth and its board where they can be walked up to, and nothing solid where a walk comes on", () => {
		for (const v of all) {
			for (const f of v.features.filter((one) => one.kind === "hearth" || one.kind === "board")) expect(villageGround([v], f.x, f.z), `${v.name} ${f.kind}`).not.toBeNull();
			for (const w of v.walks) {
				const [a, b] = [v.platforms[w.from]!, v.platforms[w.to]!];
				// The stretch between the two decks, and a step onto each.
				const [far, ra, rb] = [Math.hypot(b.x - a.x, b.z - a.z), a.square ? a.r * Math.SQRT2 : a.r, b.square ? b.r * Math.SQRT2 : b.r];
				for (let d = Math.min(ra, a.r) - 0.06; d <= far - Math.min(rb, b.r) + 0.06; d += 0.04) expect(villageSolid([v], a.x + ((b.x - a.x) * d) / far, a.z + ((b.z - a.z) * d) / far), `${v.name} walk ${w.from}-${w.to} at ${d.toFixed(2)}`).toBe(false);
			}
		}
	});

	it("has four to ten people by trade, the ones its missions ask for first, and something to sell or to buy", () => {
		for (const v of all) {
			expect(v.roles.length, v.name).toBeGreaterThanOrEqual(4);
			expect(v.roles.length, v.name).toBeLessThanOrEqual(10);
			expect(v.roles.map((r) => r.trade)).toEqual(ROSTER[v.kind].roles.slice(0, v.roles.length).map((r) => r.trade));
			expect(new Set(v.roles.map((r) => r.trade)).size).toBe(v.roles.length);
			expect(Object.keys(v.buys).length).toBeGreaterThan(0);
			for (const ware of v.sells) expect(ware.price).toBeGreaterThan(0);
		}
		expect(all.find((v) => v.kind === "post")?.sells.some((ware) => ware.fuel)).toBe(true);
	});

	it("can be walked from the jetty to every platform", () => {
		for (const v of all) {
			const reached = new Set([v.jetty.from]);
			for (let grew = true; grew;) {
				grew = false;
				for (const w of v.walks) {
					if (reached.has(w.from) !== reached.has(w.to)) {
						reached.add(w.from).add(w.to);
						grew = true;
					}
				}
			}
			expect(reached.size, v.name).toBe(v.platforms.length);
		}
	});

	it("stands on its decks and walks and nowhere else", () => {
		for (const v of all) {
			for (const p of v.platforms) expect(villageGround([v], p.x, p.z)).toBe(p.top);
			// Every step along a walk is on something, at a height between the two decks.
			for (const w of v.walks) {
				const [a, b] = [v.platforms[w.from]!, v.platforms[w.to]!];
				for (let t = 0; t <= 1; t += 0.05) {
					const y = villageGround([v], a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
					expect(y, `${v.name}, walk ${w.from}-${w.to} at ${t}`).not.toBeNull();
					expect(y ?? 0).toBeGreaterThanOrEqual(Math.min(a.top, b.top) - 1e-9);
					expect(y ?? 0).toBeLessThanOrEqual(Math.max(a.top, b.top) + 1e-9);
				}
			}
			// The jetty, out to its end, and not past it.
			const from = v.platforms[v.jetty.from]!;
			for (let t = 0; t <= 1; t += 0.1) expect(villageGround([v], from.x + (v.jetty.x - from.x) * t, from.z + (v.jetty.z - from.z) * t)).not.toBeNull();
			const out = Math.hypot(v.jetty.x - from.x, v.jetty.z - from.z);
			// (One village at a time: the seeds' villages lie over each other.)
			expect(villageGround([v], v.jetty.x + ((v.jetty.x - from.x) / out) * 0.2, v.jetty.z + ((v.jetty.z - from.z) / out) * 0.2)).toBeNull();
			// The water: where a boat ties up, what floats or is staked out, and well away.
			expect(villageGround([v], v.jetty.tie.x, v.jetty.tie.z)).toBeNull();
			for (const f of v.features.filter((f) => f.on === null)) expect(villageGround([v], f.x, f.z), `${v.name}: ${f.kind}`).toBeNull();
			expect(villageGround([v], v.x + v.extent + 1, v.z)).toBeNull();
		}
		expect(villageGround([], 0, 0)).toBeNull();
	});

	it("leaves one or two caches on its decks, of a few things each, a pearl only now and then", () => {
		let pearls = 0;
		for (const v of all) {
			expect(v.loot.length).toBeGreaterThanOrEqual(1);
			expect(v.loot.length).toBeLessThanOrEqual(2);
			for (const cache of v.loot) {
				expect(villageGround([v], cache.x, cache.z)).toBe(cache.y);
				expect(cache.items.length).toBeGreaterThan(0);
				for (const [item, n] of cache.items) {
					expect(ITEMS[item]).toBeDefined();
					if (item === "pearl") pearls++;
					else {
						expect(n).toBeGreaterThanOrEqual(2);
						expect(n).toBeLessThanOrEqual(6);
					}
				}
			}
		}
		expect(pearls).toBeLessThan(all.length / 4);
	});

	it("has cache ids unique across the world, and a name of its own in its set", () => {
		const ids = all.flatMap((v) => v.loot.map((c) => c.id));
		for (const seed of SEEDS) {
			const set = planVillages(seed, { ...OPTIONS, reach: 160, count: 12 });
			const names = set.map((v) => v.name);
			expect(new Set(names).size).toBe(names.length);
			const own = set.flatMap((v) => v.loot.map((c) => c.id));
			expect(new Set(own).size).toBe(own.length);
		}
		expect(ids.length).toBeGreaterThan(0);
	});

	it("is written plainly: a few sentences of why it is there, no exclamations", () => {
		for (const v of all) {
			expect(v.lore).toContain(v.name);
			expect(v.lore).not.toMatch(/[!{}]/);
			expect(v.lore.split(/(?<=\.) /).length).toBeLessThanOrEqual(5);
		}
	});
});

describe("the home waters", () => {
	it("have one village of each kind, nearest first in the order the missions run, under the names the missions know", () => {
		for (const seed of SEEDS) {
			const home = planVillages(seed, { ...OPTIONS, reach: 160, count: 9, story: true });
			expect(home.length).toBeGreaterThanOrEqual(7);
			expect(home.slice(0, 7).map((v) => v.kind)).toEqual([...VILLAGE_KINDS]);
			expect(home.slice(0, 7).every((v) => v.story)).toBe(true);
			expect(home.slice(7).some((v) => v.story)).toBe(false);
			for (const v of home.slice(0, 7)) expect(v.name).toBe(STORY_NAMES[v.kind]);
			const far = home.map((v) => Math.hypot(v.x, v.z));
			for (let n = 1; n < far.length; n++) expect(far[n]!).toBeGreaterThanOrEqual(far[n - 1]!);
		}
	});

	it("are built as the water they stand in asks: thatch on a reef, clapboard on a cold coast, cabins and tents on the ice", () => {
		expect(styleFor("lagoon")).toBe("stilt");
		expect(styleFor("high-seas")).toBe("harbour");
		expect(styleFor("north-swell")).toBe("ice");
		expect(styleFor("mangrove")).toBe("boardwalk");
		expect(styleFor("somewhere new")).toBe("stilt");
		const forms = (style: "stilt" | "boardwalk" | "harbour" | "ice") => new Set(SEEDS.flatMap((seed) => planVillages(seed, { ...OPTIONS, style })).flatMap((v) => v.huts.filter((h) => h.use === "home").map((h) => h.form)));
		expect(forms("stilt").has("thatch")).toBe(true);
		expect([...forms("harbour")]).toEqual(["gable"]);
		expect(forms("ice").has("thatch")).toBe(false);
		expect(forms("ice").has("cabin") || forms("ice").has("tent")).toBe(true);
		// A style may be given by where a village stands, for a world of more than one water.
		const mixed = planVillages(42, { ...OPTIONS, style: (x) => (x < 0 ? "ice" : "stilt") });
		for (const v of mixed) expect(v.style).toBe(v.x < 0 ? "ice" : "stilt");
	});
});

describe("drawing villages", () => {
	const villages = planVillages(42, OPTIONS);

	it("adopts a mesh for each village (and what floats by it) and one for each cache, and drops them all on dispose", () => {
		const { scene, meshes } = stand();
		const drawn = createVillages(scene, villages);
		const caches = villages.reduce((n, v) => n + v.loot.length, 0);
		expect(meshes.length).toBeGreaterThanOrEqual(villages.length + caches);
		expect(meshes.length).toBeLessThanOrEqual(2 * villages.length + caches);
		drawn.dispose();
		expect(meshes.length).toBe(0);
	});

	it("puts smoke over the chimneys of the nearest village within sight, none far off, and none in a gale", () => {
		const { scene, meshes } = stand();
		const drawn = createVillages(scene, villages);
		const before = meshes.length;
		const v = villages[0]!;
		expect(drawn.smoke(0, { x: v.x + 500, z: v.z + 500 })).toBe(0);
		const puffs = drawn.smoke(1, { x: v.x, z: v.z });
		expect(puffs).toBe(v.smokes.length * 5);
		// All of them drawn at once.
		expect(meshes.length).toBe(before + 1);
		const smoke = meshes.find((m) => m.name === "village:smoke") as THREE.InstancedMesh;
		expect(smoke.count).toBe(puffs);
		// Each puff stands over a chimney, and rises with time.
		const [at, puff] = [new THREE.Matrix4(), new THREE.Vector3()];
		for (let n = 0; n < puffs; n++) {
			puff.setFromMatrixPosition((smoke.getMatrixAt(n, at), at));
			expect(v.smokes.some((s) => Math.hypot(puff.x - s.x, puff.z - s.z) < 1 && puff.y >= s.y - 1e-9)).toBe(true);
		}
		expect(drawn.smoke(2, { x: v.x, z: v.z }, 1)).toBe(0);
		expect(smoke.visible).toBe(false);
		drawn.dispose();
		expect(meshes.length).toBe(0);
	});

	it("keeps each village under about 12,000 triangles", { timeout: 120000 }, () => {
		for (const seed of SEEDS) {
			const { scene } = stand();
			const drawn = createVillages(scene, planVillages(seed, { ...OPTIONS, reach: 160, count: 12 }));
			for (const v of drawn.debug()) {
				expect(v.triangles, `${v.name} (${v.kind}, ${v.platforms} platforms)`).toBeLessThan(12000);
				expect(v.triangles).toBeGreaterThan(500);
			}
			drawn.dispose();
		}
	});

	it("hides a cache when it is taken, once, and puts caches back as a save says", () => {
		const { scene, meshes } = stand();
		const drawn = createVillages(scene, villages);
		const [first, second] = villages.flatMap((v) => v.loot);
		expect(first && second).toBeTruthy();
		const shown = (id: string) =>
			drawn
				.debug()
				.flatMap((v) => v.caches)
				.find((c) => c.id === id)?.shown;
		expect(shown(first!.id)).toBe(true);
		expect(drawn.take(first!.id)).toBe(true);
		expect(shown(first!.id)).toBe(false);
		expect(drawn.take(first!.id)).toBe(false);
		expect(drawn.take("nowhere:0")).toBe(false);
		expect(meshes.filter((m) => !m.visible).length).toBe(1);
		drawn.setTaken([second!.id]);
		expect(shown(first!.id)).toBe(true);
		expect(shown(second!.id)).toBe(false);
		drawn.dispose();
	});

	it("tells what is near a point: the village and the caches in reach not yet taken", () => {
		const { scene } = stand();
		const drawn = createVillages(scene, villages);
		const v = villages[0]!;
		const cache = v.loot[0]!;
		const here = drawn.near(cache.x, cache.z, 0.5);
		expect(here[0]?.village.id).toBe(v.id);
		expect(here[0]?.loot.map((c) => c.id)).toContain(cache.id);
		drawn.take(cache.id);
		expect(drawn.near(cache.x, cache.z, 0.5)[0]?.loot.map((c) => c.id)).not.toContain(cache.id);
		expect(drawn.near(0, 0, 1)).toEqual([]);
		drawn.dispose();
	});

	it("slides with the world under a drifting town", () => {
		const { scene, meshes } = stand();
		const drawn = createVillages(scene, villages);
		drawn.shift(3, -2);
		const v = villages[0]!;
		expect(meshes.some((m) => Math.abs(m.position.x - (v.x - 3)) < 1e-9 && Math.abs(m.position.z - (v.z + 2)) < 1e-9)).toBe(true);
		const cache = v.loot[0]!;
		expect(meshes.some((m) => Math.abs(m.position.x - (cache.x - 3)) < 1e-9 && Math.abs(m.position.y - cache.y) < 1e-9)).toBe(true);
		drawn.dispose();
	});
});

describe("villages where the seas run big", () => {
	it("are built up as rigs, every deck well clear of the water", async () => {
		const { planVillages } = await import("@/game/villages");
		const low = planVillages(77, { reach: 140, count: 5, isLand: () => false, keepClear: [] });
		const high = planVillages(77, { reach: 140, count: 5, isLand: () => false, keepClear: [], lift: 1.5 });
		expect(high.length).toBe(low.length);
		expect(high.every((v) => v.rig)).toBe(true);
		expect(low.some((v) => v.rig)).toBe(false);
		for (const [n, v] of high.entries()) for (const [k, p] of v.platforms.entries()) expect(p.top).toBeCloseTo((low[n]?.platforms[k]?.top ?? 0) + 1.5, 5);
	});
});
