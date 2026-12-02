import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { Body } from "@/game/body";
import { pointOfSail } from "@/game/helm";
import { alongLine, boatAt, boundFor, createNpcs, deckRoute, groundOf, LINES, MOST_BOATS, MOST_PEOPLE, openWater, placesOf, planBoats, planVillagers, reachable, sailSet, standing, tripOf, villagerAt, type Waters, WIND_FROM } from "@/game/npcs";
import { planVillages, type Village, villageGround } from "@/game/villages";
import type { TessellateScene } from "@/lab/tessellate/scene";

/**
 * A village made by hand: two round decks joined by a walk, a hut on the first with its door toward the second, a
 * fish rack in the middle of the second (right on the line from the walk to the jetty), and a jetty out from the
 * second with its tie to one side.
 */
const handMade = (id: string, x: number, z: number, kind: Village["kind"] = "fishers"): Village => ({
	id,
	name: `Test ${id}`,
	kind,
	x,
	z,
	extent: 3.6,
	platforms: [
		{ x: x - 1, z, r: 0.6, top: 0.36, square: false, turn: 0 },
		{ x: x + 1, z, r: 0.5, top: 0.36, square: false, turn: 0 },
	],
	walks: [{ from: 0, to: 1 }],
	jetty: { from: 1, x: x + 2.3, z, tie: { x: x + 2.15, z: z + 0.34 } },
	huts: [{ x: x - 1.3, z, turn: Math.PI / 2, w: 0.3, d: 0.3, roof: [0.5, 0.3, 0.2], wall: [0.7, 0.6, 0.4], style: "thatch", on: 0 }],
	features: [{ kind: "rack", x: x + 1, z, turn: 0, on: 1 }],
	loot: [],
	resident: null,
	lore: "",
});

/** Two islands, as in the villages' own tests. */
const ISLANDS = [
	{ x: 45, z: 5, r: 18 },
	{ x: -35, z: 40, r: 10 },
];
const isLand = (x: number, z: number) => ISLANDS.some((i) => Math.hypot(x - i.x, z - i.z) < i.r);
const SEEDS = [1, 7, 42, 1234];
const worldOf = (seed: number) => planVillages(seed, { reach: 110, count: 8, isLand, keepClear: [{ x: 0, z: 0, r: 14 }] });
const watersOf = (villages: readonly Village[]): Waters => ({ villages, isLand, keepClear: [{ x: 0, z: 0, r: 18 }] });

/** Every point a route passes over, a centimetre apart. */
const sampled = (pts: readonly { x: number; z: number }[]) => {
	const out: { x: number; z: number }[] = [];
	for (let k = 1; k < pts.length; k++) {
		const [a, b] = [pts[k - 1]!, pts[k]!];
		const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.01));
		for (let n = 0; n <= steps; n++) out.push({ x: a.x + ((b.x - a.x) * n) / steps, z: a.z + ((b.z - a.z) * n) / steps });
	}
	return out;
};
const inHut = (v: Village, x: number, z: number) =>
	v.huts.some((h) => {
		const [fx, fz] = [Math.sin(h.turn), Math.cos(h.turn)];
		const [dx, dz] = [x - h.x, z - h.z];
		return Math.abs(dx * fx + dz * fz) < h.d / 2 && Math.abs(dx * fz - dz * fx) < h.w / 2;
	});

describe("where villagers go on a village", () => {
	const v = handMade("a", 50, -40);

	it("finds the hut's door, spots on the decks and seats on the jetty, all of them somewhere to stand", () => {
		const places = placesOf(v);
		const door = places.find((p) => p.kind === "door");
		expect(door).toBeDefined();
		// In front of the hut, toward the other deck, facing out of the door.
		expect(door!.x).toBeGreaterThan(v.huts[0]!.x + 0.15);
		expect(door!.look).toBeCloseTo(Math.PI / 2);
		expect(places.filter((p) => p.kind === "deck").length).toBeGreaterThan(0);
		const seats = places.filter((p) => p.kind === "seat");
		expect(seats.length).toBeGreaterThanOrEqual(2);
		for (const s of seats) expect(s.jetty).toBe(true);
		for (const p of places) expect(standing(v, p.x, p.z), `${p.kind} at ${p.x}, ${p.z}`).toBe(true);
	});

	it("walks from the door to the jetty's end along the decks, round the rack in the way", () => {
		const places = placesOf(v);
		const door = places.find((p) => p.kind === "door")!;
		const seat = places.find((p) => p.kind === "seat")!;
		const route = deckRoute(v, door, seat)!;
		expect(route).not.toBeNull();
		expect(route[0]).toEqual({ x: door.x, z: door.z });
		expect(route[route.length - 1]).toEqual({ x: seat.x, z: seat.z });
		for (const p of sampled(route)) {
			expect(villageGround([v], p.x, p.z), `off the boards at ${p.x}, ${p.z}`).not.toBeNull();
			expect(Math.hypot(p.x - 51, p.z + 40), "through the rack").toBeGreaterThan(0.13);
			expect(inHut(v, p.x, p.z)).toBe(false);
		}
	});

	it("keeps to the decks between any two places of generated villages, clear of huts", () => {
		let [found, none] = [0, 0];
		for (const seed of SEEDS) {
			for (const village of worldOf(seed)) {
				const places = placesOf(village);
				expect(places.length).toBeGreaterThan(2);
				for (const [n, from] of places.entries()) {
					for (const to of [places[(n + 3) % places.length]!, places[places.length - 1]!]) {
						const route = deckRoute(village, from, to);
						if (route) found++;
						else none++;
						for (const p of sampled(route ?? [])) {
							expect(villageGround([village], p.x, p.z), `${village.name}: off the boards at ${p.x}, ${p.z}`).not.toBeNull();
							expect(inHut(village, p.x, p.z), `${village.name}: through a hut at ${p.x}, ${p.z}`).toBe(false);
						}
					}
				}
			}
		}
		// Now and then huts leave no way at all to a spot behind them; nobody goes there.
		expect(none).toBeLessThan(found * 0.1);
	}, 30000);
});

describe("who lives there", () => {
	const villages = SEEDS.flatMap(worldOf);
	const people = planVillagers(villages.map(groundOf), 5);

	it("is one to three on every village, two or three on a fishers' village, with whoever stayed among them", () => {
		for (const v of villages) {
			const here = people.filter((p) => p.ground.village === v);
			expect(here.length).toBeGreaterThanOrEqual(v.kind === "fishers" ? 2 : 1);
			expect(here.length).toBeLessThanOrEqual(3);
			expect(new Set(here.map((p) => p.name)).size).toBe(here.length);
			if (v.resident) expect(here[0]!.name).toBe(v.resident.name);
		}
	});

	it("each has two or three plain lines to say: no exclamations, nothing but words", () => {
		for (const p of people) {
			expect(p.says.length).toBeGreaterThanOrEqual(2);
			expect(p.says.length).toBeLessThanOrEqual(3);
			expect(new Set(p.says).size).toBe(p.says.length);
		}
		for (const line of Object.values(LINES).flat()) {
			expect(line).not.toContain("!");
			expect(/\p{Extended_Pictographic}/u.test(line)).toBe(false);
		}
	});

	it("is the same for a seed every time", () => {
		const again = planVillagers(villages.map(groundOf), 5);
		expect(again.map((p) => [p.id, p.name, p.says, p.home])).toEqual(people.map((p) => [p.id, p.name, p.says, p.home]));
		const at = (list: typeof people) => list.slice(0, 6).map((p) => villagerAt(p, 12345.5));
		expect(at(again)).toEqual(at(people));
	});

	it("walks at a stroll, never jumps, stays on the boards, and sits only on a seat", () => {
		for (const who of people.slice(0, 24)) {
			const v = who.ground.village;
			let was = villagerAt(who, 0);
			let walked = 0;
			for (let t = 0.25; t < 400; t += 0.25) {
				const now = villagerAt(who, t);
				const moved = Math.hypot(now.x - was.x, now.z - was.z);
				expect(moved, `${who.name} at ${t}`).toBeLessThanOrEqual(Math.max(was.speed, now.speed) * 0.25 + 1e-6);
				expect(villageGround([v], now.x, now.z), `${who.name} off the boards at ${t}`).not.toBeNull();
				if (now.gait === "sit") expect(who.ground.places.some((p) => p.kind === "seat" && Math.hypot(p.x - now.x, p.z - now.z) < 1e-6)).toBe(true);
				if (now.gait === "walk") {
					walked++;
					expect(now.speed).toBeLessThan(0.6);
				}
				was = now;
			}
			expect(walked, `${who.name} goes somewhere in 400 s`).toBeGreaterThan(0);
		}
	});

	it("goes only where they can walk to from home, and mostly somewhere other than where they are", () => {
		for (const who of people) {
			let stays = 0;
			for (let k = 0; k < 60; k++) {
				expect(reachable(who)).toContain(boundFor(who, k));
				if (boundFor(who, k) === boundFor(who, k - 1)) stays++;
			}
			expect(stays, who.name).toBeLessThan(20);
		}
	});
});

describe("the boats", () => {
	const worlds = SEEDS.map((seed) => {
		const villages = worldOf(seed);
		const waters = watersOf(villages);
		return { villages, waters, boats: planBoats(waters, seed) };
	});

	it("are a few to each world, at least one at each fishers' village with clear water off its jetty, the same for a seed every time", () => {
		for (const { villages, waters, boats } of worlds) {
			expect(boats.length).toBeGreaterThan(0);
			expect(planBoats(waters, 99)).toEqual(planBoats(waters, 99));
			for (const b of boats) expect(villages[b.village]).toBeDefined();
			for (const b of boats) expect(["dinghy", "skiff"]).toContain(b.kind);
		}
		const fishers = worlds.flatMap(({ villages, boats }) => villages.flatMap((v, n) => (v.kind === "fishers" ? [boats.filter((b) => b.village === n).length] : [])));
		expect(fishers.filter((n) => n > 0).length).toBeGreaterThan(fishers.length * 0.8);
	});

	it("never cross land or come near a village's piles, out of their own berth", () => {
		for (const { villages, waters, boats } of worlds) {
			for (const b of boats) {
				for (let k = 0; k < 25; k++) {
					const trip = tripOf(waters, b, k);
					if (!trip) continue;
					for (const line of [trip.out, trip.back]) {
						for (let s = 0; s <= line.length; s += 0.1) {
							const p = alongLine(line, s);
							if (isLand(p.x, p.z)) expect.fail(`${b.id} trip ${k} aground at ${p.x}, ${p.z}`);
							if (Math.hypot(p.x - b.berth.x, p.z - b.berth.z) < 1.9) continue;
							for (const v of villages) {
								if (Math.hypot(p.x - v.x, p.z - v.z) > v.extent + 1) continue;
								for (const pl of v.platforms) expect(Math.hypot(p.x - pl.x, p.z - pl.z), `${b.id} trip ${k} in ${v.name}`).toBeGreaterThan((pl.square ? pl.r * Math.SQRT2 : pl.r) + 0.2);
							}
						}
					}
				}
			}
		}
	});

	it("go out, stay a while, and come back, moving smoothly with no jumps, and lie bow out at the jetty", () => {
		for (const { waters, boats } of worlds) {
			for (const b of boats.slice(0, 4)) {
				const seen = new Set<string>();
				let was = boatAt(waters, b, 0);
				for (let t = 0.5; t < b.period * 3; t += 0.5) {
					const now = boatAt(waters, b, t);
					seen.add(now.doing);
					expect(Math.hypot(now.x - was.x, now.z - was.z), `${b.id} at ${t}`).toBeLessThanOrEqual(b.speed * 0.5 + 0.02);
					if (now.doing === "moored") {
						expect(now.x).toBe(b.berth.x);
						expect(now.heading).toBe(b.out);
					}
					was = now;
				}
				expect(seen.has("moored")).toBe(true);
			}
		}
		const all = new Set(worlds.flatMap(({ waters, boats }) => boats.flatMap((b) => Array.from({ length: 400 }, (_, n) => boatAt(waters, b, n * 7.3).doing))));
		for (const doing of ["moored", "out", "fishing", "back", "turning", "in"]) expect(all.has(doing as never), doing).toBe(true);
	});

	it("sail a dinghy only where the wind lets it go and come back, its sail set as the helm sets it", () => {
		for (const { waters, boats } of worlds)
			for (const b of boats.filter((b) => b.kind === "dinghy"))
				for (let k = 0; k < 20; k++) {
					const trip = tripOf(waters, b, k);
					if (!trip) continue;
					const [a, z] = [trip.out.pts[1]!, trip.out.pts[trip.out.pts.length - 1]!];
					const off = Math.abs(Math.atan2(Math.sin(Math.atan2(z.z - a.z, z.x - a.x) - WIND_FROM), Math.cos(Math.atan2(z.z - a.z, z.x - a.x) - WIND_FROM)));
					expect(off, `${b.id} trip ${k}`).toBeGreaterThan(0.5);
					expect(off, `${b.id} trip ${k}`).toBeLessThan(Math.PI - 0.5);
				}
		for (const h of [0, 1, 2, 3, 4, 5]) {
			expect(sailSet(h, 1).boom).toBeCloseTo(pointOfSail(h, WIND_FROM).boom);
			expect(sailSet(h, 0).heel).toBe(0);
		}
	});

	it("keep out of the water kept clear and off the land", () => {
		const waters = watersOf(worldOf(7));
		expect(openWater(waters.villages, isLand, waters.keepClear, 0, 0)).toBe(false);
		expect(openWater(waters.villages, isLand, waters.keepClear, 45, 5)).toBe(false);
		expect(openWater(waters.villages, isLand, waters.keepClear, 45, 5 + 18.5)).toBe(false);
	});
});

/** The scene as far as the people and boats need it: somewhere to put a mesh, a material, and a mesh of the game's own. Nothing is drawn. */
const stand = () => {
	const meshes: THREE.Object3D[] = [];
	const scene = {
		shader: () => ({ dispose() {} }) as unknown as THREE.Material,
		adopt: <T extends THREE.Object3D>(mesh: T) => (meshes.push(mesh), mesh),
		extra: (geometry: THREE.BufferGeometry) => {
			const mesh = new THREE.Mesh(geometry);
			meshes.push(mesh);
			return mesh;
		},
		drop: (mesh: THREE.Object3D) => {
			const at = meshes.indexOf(mesh);
			if (at >= 0) meshes.splice(at, 1);
		},
	};
	/** What is in the scene itself: a dinghy's sail is in it by way of its hull. */
	const top = () => meshes.filter((m) => !m.parent);
	return { scene: scene as unknown as TessellateScene, meshes, top };
};
/** A figure as plain as can be: a group in the scene that counts its poses. */
const figures = (scene: TessellateScene) => {
	const made: Body[] = [];
	const poses: string[] = [];
	const person = (seed: number): Body => {
		const group = scene.adopt(new THREE.Group());
		group.name = `person ${seed}`;
		const body: Body = { group, height: 0.14, pose: (_t, gait) => void poses.push(gait), wear() {}, hold() {} };
		made.push(body);
		return body;
	};
	return { person, made, poses };
};

describe("drawing them near the player", () => {
	// A crowd of fishers' villages close together: more people and boats than may be drawn at once.
	const crowd = Array.from({ length: 12 }, (_, n) => handMade(`c${n}`, 60 + (n % 4) * 6, -60 + Math.floor(n / 4) * 6));
	const far = { x: 600, z: 600 };

	it("draws only what is within reach of the player, up to 12 figures and 6 boats, and drops them when the player goes", () => {
		const { scene, top } = stand();
		const { person } = figures(scene);
		const npcs = createNpcs(scene, { villages: crowd, isLand: () => false, person, seed: 3, keepClear: [] });
		expect(npcs.debug().villagers).toBeGreaterThan(MOST_PEOPLE);
		expect(npcs.debug().boats).toBeGreaterThan(MOST_BOATS);
		npcs.tick(100, 0.016, far);
		expect(top().length).toBe(0);
		// A villager's ways are found one a frame as they come near, so give it frames enough for the crowd.
		for (let t = 100; t < 130; t += 0.5) npcs.tick(t, 0.5, { x: 69, z: -54 });
		const d = npcs.debug();
		expect(d.people.length + d.afloat.filter((b) => b.crew).length).toBe(MOST_PEOPLE);
		expect(d.afloat.length).toBe(MOST_BOATS);
		expect(top().length).toBe(MOST_PEOPLE + MOST_BOATS);
		for (const p of d.people) expect(Math.hypot(p.x - 69, p.z + 54)).toBeLessThan(45);
		npcs.tick(111, 0.016, far);
		expect(npcs.debug().people.length).toBe(0);
		expect(npcs.debug().afloat.length).toBe(0);
		expect(top().length).toBe(0);
	});

	it("keeps those it has drawn until they are 45 away, and shows none past 40", () => {
		const { scene } = stand();
		const { person } = figures(scene);
		const lone = [handMade("lone", 200, 0)];
		const npcs = createNpcs(scene, { villages: lone, isLand: () => false, person, seed: 3, keepClear: [] });
		npcs.tick(5, 0.1, { x: 200 - 42, z: 0 });
		expect(npcs.debug().people.length).toBe(0);
		npcs.tick(5.1, 0.1, { x: 200 - 30, z: 0 });
		const drawn = npcs.debug().people.length;
		expect(drawn).toBeGreaterThan(0);
		npcs.tick(5.2, 0.1, { x: 200 - 42, z: 0 });
		expect(npcs.debug().people.length).toBe(drawn);
		npcs.tick(5.3, 0.1, { x: 200 - 48, z: 0 });
		expect(npcs.debug().people.length).toBe(0);
	});

	it("poses each figure with a gait, sets them on the decks, and slides them with the town's drift", () => {
		const { scene } = stand();
		const { person, made, poses } = figures(scene);
		const lone = [handMade("lone", 200, 0)];
		const npcs = createNpcs(scene, { villages: lone, isLand: () => false, person, seed: 3, keepClear: [] });
		npcs.tick(5, 0.1, { x: 200, z: 0 });
		expect(made.length).toBeGreaterThan(0);
		expect(poses.length).toBeGreaterThan(0);
		for (const g of poses) expect(["idle", "walk", "sit", "run"]).toContain(g);
		// Villagers stand on the boards; a skipper sits low in a boat.
		const shown = npcs.debug().people;
		for (const p of shown) expect(villageGround(lone, p.x, p.z)).not.toBeNull();
		expect(made.some((b) => Math.abs(b.group.position.y - 0.36) < 0.01)).toBe(true);
		const before = made.map((b) => b.group.position.clone());
		npcs.shift(3, -2);
		made.forEach((b, n) => {
			expect(b.group.position.x).toBeCloseTo(before[n]!.x - 3);
			expect(b.group.position.z).toBeCloseTo(before[n]!.z + 2);
		});
	});

	it("finds somebody to talk to within reach, with one of their lines, and nobody far off", () => {
		const { scene } = stand();
		const { person } = figures(scene);
		const lone = [handMade("lone", 200, 0)];
		const npcs = createNpcs(scene, { villages: lone, isLand: () => false, person, seed: 3, keepClear: [] });
		npcs.tick(5, 0.1, { x: 200, z: 0 });
		const who = npcs.nearest(200, 0, 4);
		expect(who).not.toBeNull();
		expect(Math.hypot(who!.x - 200, who!.z)).toBeLessThanOrEqual(4);
		const planned = planVillagers([groundOf(lone[0]!, 0)], 3).find((p) => p.id === who!.id)!;
		expect(planned.says).toContain(who!.says);
		expect(npcs.nearest(200, 30, 4)).toBeNull();
	});

	it("clears every figure and boat away when disposed, and does nothing after", () => {
		const { scene, top } = stand();
		const { person } = figures(scene);
		const npcs = createNpcs(scene, { villages: crowd, isLand: () => false, person, seed: 3, keepClear: [] });
		for (let t = 0; t < 600; t += 20) npcs.tick(t, 0.5, { x: 69, z: -54 });
		expect(top().length).toBeGreaterThan(0);
		npcs.dispose();
		expect(top().length).toBe(0);
		npcs.tick(700, 0.1, { x: 69, z: -54 });
		expect(top().length).toBe(0);
	});

	it("uses the drop it is given for figures", () => {
		const { scene } = stand();
		const { person } = figures(scene);
		const dropped: Body[] = [];
		const npcs = createNpcs(scene, { villages: [handMade("lone", 200, 0)], isLand: () => false, person, seed: 3, keepClear: [], drop: (b) => void dropped.push(b) });
		npcs.tick(5, 0.1, { x: 200, z: 0 });
		const drawn = npcs.debug().people.length + npcs.debug().afloat.filter((b) => b.crew).length;
		expect(drawn).toBeGreaterThan(0);
		npcs.tick(6, 0.1, far);
		expect(dropped.length).toBe(drawn);
	});
});
