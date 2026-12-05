import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import { createLurkers, lightOf, LURKERS } from "@/game/lurkers";
import { TORCH, torchReach } from "@/game/tech";
import { DAWN, DUSK, NIGHT } from "@/game/world";
import type { TessellateScene } from "@/lab/tessellate/scene";

/** The scene as far as the Gaunts need it: somewhere to put a figure, and a material to give it. Nothing is drawn. */
const scene = () => ({ shader: () => ({}) as THREE.Material, adopt: <T extends THREE.Object3D>(mesh: T) => mesh, drop: () => {} }) as unknown as TessellateScene;
/** A flat beach with a line of trees along its far side: dry everywhere. */
const beach = () => createLurkers(scene(), { ground: () => 0.5, solid: () => false, treeLine: (x, z) => [-2, -1, 0, 1, 2].map((n) => ({ x: x + n * 0.9, z: z + 4, d: 4 })) });
const nearest = (out: { x: number; z: number }[], who: { x: number; z: number }) => Math.min(...out.map((one) => Math.hypot(one.x - who.x, one.z - who.z)));
/** Runs the night on for `seconds` in frames of `dt`, with a light of radius `r(t)` in the player's hand. Returns whether they were hit. */
const run = (lurkers: ReturnType<typeof beach>, who: { x: number; z: number }, seconds: number, dt: number, r: (t: number) => number, from = 0) => {
	let hit = false;
	for (let t = 0; t < seconds; t += dt) {
		const reach = r(from + t);
		hit = lurkers.tick(dt, "night", { ...who, ashore: true, lights: reach > 0 ? [{ ...who, r: reach }] : [] }).hit || hit;
	}
	return hit;
};

describe("the parts of the day the Gaunts keep", () => {
	it("is day until dusk, dusk until night, night until dawn", () => {
		expect([lightOf(0.1), lightOf(DUSK - 0.01), lightOf(DUSK), lightOf(NIGHT - 0.01), lightOf(NIGHT), lightOf(DAWN - 0.01), lightOf(DAWN)]).toEqual(["day", "day", "dusk", "dusk", "night", "night", "day"]);
		expect(lightOf(1 + NIGHT)).toBe("night");
	});
});

describe("the Gaunts and a light", () => {
	it("come to the edge of a torch's light and no nearer, close enough to be seen", () => {
		const lurkers = beach();
		const who = { x: 0, z: 0 };
		expect(run(lurkers, who, 20, 1 / 60, () => TORCH.keeps)).toBe(false);
		const near = nearest(lurkers.debug(), who);
		expect(near).toBeGreaterThanOrEqual(TORCH.keeps - 0.01);
		expect(near).toBeLessThan(TORCH.keeps + 0.08);
		// A few body-lengths (a person is 0.14 tall), not a field away.
		expect(near / 0.14).toBeLessThan(6);
	});

	it("press in as the torch gutters, and are never thrown back by it", () => {
		const lurkers = beach();
		const who = { x: 0, z: 0 };
		run(lurkers, who, 20, 1 / 60, () => TORCH.keeps);
		const gutter = TORCH.burns * TORCH.gutter;
		const seen: number[] = [];
		for (let left = gutter; left > 0.5; left -= 1) {
			expect(run(lurkers, who, 1, 1 / 60, (t) => torchReach(left - t, t))).toBe(false);
			seen.push(nearest(lurkers.debug(), who));
		}
		expect(seen.at(-1) as number).toBeLessThan((seen[0] as number) - 0.15);
		expect(seen.at(-1) as number).toBeGreaterThan(LURKERS.hit);
		// A flicker pushes them back a hand's width at most.
		for (let n = 1; n < seen.length; n++) expect((seen[n] as number) - (seen[n - 1] as number)).toBeLessThan(0.12);
	});

	it("are not thrown back to the trees by one long frame", () => {
		for (const dt of [1 / 60, 0.5, 5]) {
			const lurkers = beach();
			const who = { x: 0, z: 0 };
			run(lurkers, who, 20, 1 / 60, () => TORCH.keeps);
			// A light twice as wide comes on over them, and the frame is `dt` long.
			lurkers.tick(dt, "night", { ...who, ashore: true, lights: [{ ...who, r: TORCH.keeps * 2 }] });
			run(lurkers, who, 2, 1 / 60, () => TORCH.keeps * 2);
			const near = nearest(lurkers.debug(), who);
			expect(near, `after a frame of ${dt} s`).toBeGreaterThanOrEqual(TORCH.keeps * 2 - 0.01);
			expect(near, `after a frame of ${dt} s`).toBeLessThan(TORCH.keeps * 2 + 0.1);
		}
	});

	it("hang back a moment when the light goes out, then come", () => {
		const lurkers = beach();
		const who = { x: 0, z: 0 };
		run(lurkers, who, 20, 1 / 60, () => TORCH.keeps * TORCH.low);
		// Dark: nothing for most of the daze, then the blow.
		expect(run(lurkers, who, LURKERS.daze * 0.8, 1 / 60, () => 0)).toBe(false);
		expect(run(lurkers, who, 2, 1 / 60, () => 0)).toBe(true);
	});

	it("are outrun, and catch anyone who only walks", () => {
		// From the edge of a dead torch's light, with the daze they are given: a run gets clear, and their pace is more than a walk.
		const [walk, sprint] = [1.25 * 0.7 ** 1.8, 1.25];
		expect(LURKERS.pace).toBeGreaterThan(walk);
		expect(LURKERS.pace * 1.15).toBeLessThan(sprint * 0.75);
		const lurkers = beach();
		const who = { x: 0, z: 0 };
		run(lurkers, who, 20, 1 / 60, () => TORCH.keeps * TORCH.low);
		let hit = false;
		for (let t = 0; t < 8; t += 1 / 60) {
			who.z -= sprint * (1 / 60);
			hit = lurkers.tick(1 / 60, "night", { ...who, ashore: true, lights: [] }).hit || hit;
		}
		expect(hit).toBe(false);
		expect(nearest(lurkers.debug(), who)).toBeGreaterThan(2);
	});
});

describe("the Gaunts sent back", () => {
	/** The same beach, with an eye stood where the player is, so they can be seen go. */
	const watched = (eye: { x: number; z: number }) =>
		createLurkers({ ...scene(), camera: { position: { x: eye.x, y: 0.2, z: eye.z } } } as unknown as TessellateScene, { ground: () => 0.5, solid: () => false, treeLine: (x, z) => [-2, -1, 0, 1, 2].map((n) => ({ x: x + n * 0.9, z: z + 4, d: 4 })) });

	it("run off after a blow, and are not gone while they are still near the eye", () => {
		const who = { x: 0, z: 0 };
		const lurkers = watched(who);
		run(lurkers, who, 20, 1 / 60, () => TORCH.keeps * TORCH.low);
		expect(run(lurkers, who, LURKERS.daze + 2, 1 / 60, () => 0)).toBe(true);
		const struck = nearest(lurkers.debug(), who);
		// They run: a moment later they are further off, and still there to be seen going.
		run(lurkers, who, LURKERS.off + 0.5, 1 / 60, () => 0);
		const out = lurkers.debug();
		expect(out.length).toBeGreaterThan(0);
		expect(out.every((one) => one.state === "fleeing")).toBe(true);
		expect(nearest(out, who)).toBeGreaterThan(struck + LURKERS.pace * LURKERS.flee * LURKERS.off * 0.8);
		// And gone in the end, however near the eye.
		run(lurkers, who, LURKERS.away, 1 / 60, () => 0);
		expect(lurkers.debug().filter((one) => one.state === "fleeing")).toEqual([]);
	});

	it("go back to the trees at daybreak, running, not standing where they were", () => {
		const who = { x: 0, z: 0 };
		const lurkers = watched(who);
		run(lurkers, who, 20, 1 / 60, () => TORCH.keeps);
		const before = lurkers.debug().map((one) => ({ ...one }));
		for (let t = 0; t < 1.5; t += 1 / 60) lurkers.tick(1 / 60, "day", { ...who, ashore: true });
		const after = lurkers.debug();
		expect(after.length).toBe(before.length);
		for (const [n, one] of after.entries()) expect(Math.hypot(one.x - who.x, one.z - who.z)).toBeGreaterThan(Math.hypot((before[n]?.x ?? 0) - who.x, (before[n]?.z ?? 0) - who.z) + 1);
	});
});
