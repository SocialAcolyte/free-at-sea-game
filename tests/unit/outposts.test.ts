import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { BaseRecord } from "@/game/bases";
import { BLOCK } from "@/game/blocks";
import type { Save } from "@/game/game";
import { STARTER_RAFT } from "@/game/migrate";
import { createOutposts } from "@/game/outposts";
import type { TessellateScene } from "@/lab/tessellate/scene";
import type { Site } from "@/game/world";

const SITE: Site = { x: 40, z: -24, fish: 1, ore: 1, soil: 1, calm: 1 };
/** The scene, as far as the outposts use it: a material for them, and the meshes put in and taken out. */
const fakeScene = () => {
	const meshes: THREE.Object3D[] = [];
	const scene = {
		shader: () => ({ dispose() {} }) as unknown as THREE.Material,
		adopt: <T extends THREE.Object3D>(mesh: T) => (meshes.push(mesh), mesh),
		drop: (mesh: THREE.Object3D) => void meshes.splice(meshes.indexOf(mesh), 1),
	} as unknown as TessellateScene;
	return { scene, meshes };
};
type Row = [number, number, number, string, number, number, number, number, number];
/** A row of `n` floors along +x from the cell over the site, with what is given standing on them. */
const [X0, Z0] = [Math.floor(SITE.x / BLOCK), Math.floor(SITE.z / BLOCK)];
const deck = (n: number, on: string[] = []): Row[] => [...Array.from({ length: n }, (_, k): Row => [X0 + k, 0, Z0, "floor", 0, 0, 0, 0, 0]), ...on.map((id, k): Row => [X0 + k, 0, Z0, id, 0, 0, 0, 0, 0])];
const record = (kit: Save["kit"] | null, drift: [number, number] = [0, 0]): BaseRecord => ({ site: 1, name: "Base 2", at: SITE, save: kit === null ? null : ({ kit, drift } as unknown as Save), summary: null });

describe("another base, seen from away", () => {
	it("is its kit about its site, one mesh: as wide as what is built, with a flag over it", () => {
		const { scene, meshes } = fakeScene();
		const outposts = createOutposts(scene);
		outposts.set(1, record(deck(24, ["wall", "solar", "lamp", "bunk"])));
		expect(meshes).toHaveLength(1);
		const [seen] = outposts.debug();
		expect(seen).toMatchObject({ n: 1, x: SITE.x, z: SITE.z });
		// Twenty-four cells of deck in a row are three units long; the flag stands over them.
		expect(seen?.width).toBeGreaterThan(23 * BLOCK);
		expect(seen?.width).toBeLessThan(26 * BLOCK);
		expect(seen?.height).toBeGreaterThan(1.2);
		// Every part is there: more of it for more parts.
		const bigger = createOutposts(fakeScene().scene);
		bigger.set(1, record(deck(48, ["wall", "solar", "lamp", "bunk"])));
		expect(bigger.debug()[0]?.vertices).toBeGreaterThan(seen?.vertices ?? 0);
		// The mesh is drawn about the site: the kit's cells near the site are near its middle, not sixty units off.
		const box = new THREE.Box3().setFromBufferAttribute((meshes[0] as THREE.Mesh).geometry.getAttribute("position") as THREE.BufferAttribute);
		expect(box.min.x).toBeGreaterThan(-0.5);
		expect(box.max.x).toBeLessThan(4);
		expect(Math.abs(box.min.z)).toBeLessThan(0.5);
	});

	it("puts each structure where its frame does, turned as it is", () => {
		const { scene } = fakeScene();
		const outposts = createOutposts(scene);
		// A second structure, ten units off along +z and turned a quarter: its row of deck runs back along −z from there, and the base stretches that far.
		const far: Row[] = Array.from({ length: 8 }, (_, k): Row => [k, 0, 0, "floor", 0, 0, 0, 0, 0]);
		outposts.set(
			1,
			record({
				v: 2,
				s: [
					[0, 0, 0, 0, deck(4)],
					[3, SITE.x, SITE.z + 10, Math.PI / 2, far],
				],
			}),
		);
		const [seen] = outposts.debug();
		expect(seen?.width).toBeGreaterThan(9.5);
		expect(seen?.width).toBeLessThan(11);
	});

	it("takes the paint a part was given, and draws a part it does not know as a plain body", () => {
		const { scene, meshes } = fakeScene();
		const outposts = createOutposts(scene);
		const tints = (id: string, colour: number) => {
			outposts.set(1, record([[X0, 0, Z0, id, 0, colour, 0, 0, 0]]));
			const tint = ((meshes[0] as THREE.Mesh).geometry.getAttribute("aTint") as THREE.BufferAttribute).array;
			return new Set(Array.from({ length: tint.length / 3 }, (_, n) => [tint[n * 3], tint[n * 3 + 1], tint[n * 3 + 2]].map((v) => (v ?? 0).toFixed(2)).join(",")));
		};
		// Navy, as blocks.ts `COLOURS` has it.
		expect(tints("floor", 6).has("0.22,0.32,0.50")).toBe(true);
		expect(tints("floor", 0).has("0.22,0.32,0.50")).toBe(false);
		expect(() => tints("stall", 0)).not.toThrow();
		expect(outposts.debug()[0]?.vertices).toBeGreaterThan(0);
	});

	it("is the starter raft where it was founded when it has never been played", () => {
		const { scene } = fakeScene();
		const outposts = createOutposts(scene);
		outposts.set(2, record(null));
		const [seen] = outposts.debug();
		// Five cells by four, about the site.
		expect(seen?.width).toBeGreaterThan(4 * BLOCK);
		expect(seen?.width).toBeLessThan(6 * BLOCK);
		expect(STARTER_RAFT.length).toBeGreaterThan(40);
	});

	it("lies where the base has drifted to, and slides as this one drifts", () => {
		const { scene, meshes } = fakeScene();
		const outposts = createOutposts(scene);
		outposts.set(1, record(deck(4), [5, -3]));
		expect(outposts.debug()[0]).toMatchObject({ x: SITE.x + 5, z: SITE.z - 3 });
		outposts.shift(2, 1);
		expect(meshes[0]?.position.toArray()).toEqual([SITE.x + 3, 0, SITE.z - 4]);
	});

	it("is drawn whole with the kit's own models, more of it than its mass", () => {
		const coarse = createOutposts(fakeScene().scene);
		const whole = createOutposts(fakeScene().scene, true);
		const base = record(deck(6, ["wall", "window", "solar", "lamp", "bunk"]));
		coarse.set(1, base);
		whole.set(1, base);
		expect(whole.debug()[0]?.vertices).toBeGreaterThan((coarse.debug()[0]?.vertices ?? 0) * 2);
	});

	it("takes each base away, and all of them when it is done with", () => {
		const { scene, meshes } = fakeScene();
		const outposts = createOutposts(scene);
		outposts.set(1, record(deck(3)));
		outposts.set(2, record(null));
		outposts.set(1, record(deck(5)));
		expect(meshes).toHaveLength(2);
		outposts.clear(2);
		expect(outposts.debug().map((o) => o.n)).toEqual([1]);
		outposts.dispose();
		expect(meshes).toHaveLength(0);
	});
});
