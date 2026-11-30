import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createBody, type Gait, type GearId } from "@/game/rig";
import { type Look, lookFor, lookOf, LOOKS } from "@/game/skins";

const tints = (look: Look) => [look.skin, look.hairTint, look.jacket, look.trousers];

describe("the looks a player can pick", () => {
	it("has men and women, half and half, each with a plain name and an id of its own", () => {
		expect(LOOKS.length).toBeGreaterThanOrEqual(12);
		const men = LOOKS.filter((look) => look.build === "male").length;
		expect(men).toBe(LOOKS.length - men);
		expect(new Set(LOOKS.map((look) => look.id)).size).toBe(LOOKS.length);
		expect(new Set(LOOKS.map((look) => look.name)).size).toBe(LOOKS.length);
		for (const look of LOOKS) expect(look.name).toMatch(/^[A-Z][a-z]+( [A-Z][a-z]+)*$/);
	});

	it("starts with the colonist as they have always been: the yellow jacket and the cap", () => {
		const first = LOOKS[0] as Look;
		expect(first.jacket).toEqual([0.95, 0.72, 0.1]);
		expect(first.hair).toBe("cap");
	});

	it("paints in colours from 0 to 1, and no two jackets alike", () => {
		for (const look of LOOKS) for (const tint of tints(look)) for (const v of tint) expect(v >= 0 && v <= 1).toBe(true);
		expect(new Set(LOOKS.map((look) => look.jacket.join())).size).toBe(LOOKS.length);
	});

	it("covers a range of skin and every head of hair", () => {
		const light = (look: Look) => look.skin[0] + look.skin[1] + look.skin[2];
		const range = LOOKS.map(light);
		expect(Math.max(...range) - Math.min(...range)).toBeGreaterThan(1.2);
		expect(new Set(LOOKS.map((look) => look.hair))).toEqual(new Set(["short", "crop", "bun", "long", "braid", "curls", "bald", "cap"]));
		expect(LOOKS.some((look) => look.beard && look.build === "male")).toBe(true);
	});

	it("falls back to the colonist for an id it does not know", () => {
		expect(lookOf(undefined)).toBe(LOOKS[0]);
		expect(lookOf(null)).toBe(LOOKS[0]);
		expect(lookOf("pirate-king")).toBe(LOOKS[0]);
		for (const look of LOOKS) expect(lookOf(look.id)).toBe(look);
	});

	it("gives a stranger the same look every time, spread over the looks, never the colonist's", () => {
		for (const seed of [0, 1, 7, 42, 0.5, -3, 123456789, Number.NaN]) expect(lookFor(seed)).toBe(lookFor(seed));
		const picked = Array.from({ length: 400 }, (_, n) => lookFor(n));
		expect(picked).not.toContain(LOOKS[0]);
		expect(new Set(picked).size).toBe(LOOKS.length - 1);
		// No look takes more than twice its share.
		const most = Math.max(...LOOKS.map((look) => picked.filter((one) => one === look).length));
		expect(most).toBeLessThan((2 * picked.length) / (LOOKS.length - 1));
		expect(new Set(Array.from({ length: 40 }, (_, n) => lookFor(n / 40))).size).toBeGreaterThan(6);
	});
});

const isMesh = (node: THREE.Object3D): node is THREE.Mesh => (node as Partial<THREE.Mesh>).isMesh === true;
/** The box round what can be seen of a body, as it stands. */
const seen = (group: THREE.Object3D) => {
	group.updateWorldMatrix(true, true);
	const box = new THREE.Box3();
	const part = new THREE.Box3();
	group.traverse((node) => {
		if (!isMesh(node)) return;
		const mesh = node;
		for (let up: THREE.Object3D | null = mesh; up; up = up.parent) if (!up.visible) return;
		mesh.geometry.computeBoundingBox();
		box.union(part.copy(mesh.geometry.boundingBox as THREE.Box3).applyMatrix4(mesh.matrixWorld));
	});
	return box;
};
/** How wide the body is at the height of its shoulders: arms hanging, from one sleeve to the other. */
const shoulders = (group: THREE.Object3D, height: number) => {
	group.updateWorldMatrix(true, true);
	const at = new THREE.Vector3();
	let [lo, hi] = [Infinity, -Infinity];
	group.traverse((node) => {
		if (!isMesh(node)) return;
		const mesh = node;
		for (let up: THREE.Object3D | null = mesh; up; up = up.parent) if (!up.visible) return;
		const position = mesh.geometry.getAttribute("position");
		for (let i = 0; i < position.count; i++) {
			at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
			if (Math.abs(at.y - height) > 0.004) continue;
			lo = Math.min(lo, at.x);
			hi = Math.max(hi, at.x);
		}
	});
	return hi - lo;
};

describe("a body in a look (drawn with no screen: the geometry is built and measured, not rendered)", () => {
	const GAITS: Gait[] = ["idle", "walk", "run", "swim", "tread", "dive", "vault", "climb", "fall", "sleep", "sit", "hurt"];
	const GEAR: GearId[] = ["mask", "fins", "tank", "wetsuit", "vest", "helmet", "greaves", "boots"];

	it("builds for every look, works every gait, wears every piece of gear and lets go of it all", () => {
		for (const look of LOOKS) {
			const body = createBody(undefined, undefined, look);
			GAITS.forEach((gait, n) => {
				body.pose(n, gait, 0.1);
				body.pose(n + 0.5, gait, 0.1);
			});
			for (const id of GEAR) body.wear(id, true);
			body.hold("torch");
			body.pose(20, "idle", 0);
			for (const id of GEAR) body.wear(id, false);
			const box = seen(body.group);
			expect(box.isEmpty()).toBe(false);
			expect(box.max.y).toBeGreaterThan(0.12);
			expect(box.max.y).toBeLessThan(0.16);
			body.dispose();
		}
	});

	it("still makes the colonist and their neighbours from a colour alone", () => {
		for (const tint of [undefined, [0.2, 0.5, 0.8] as [number, number, number]]) {
			const body = createBody(tint);
			body.pose(0, "idle", 0);
			expect(body.height).toBe(0.141);
			expect(seen(body.group).max.y).toBeGreaterThan(0.13);
			body.dispose();
		}
	});

	it("gives a woman narrower shoulders, wider hips and a little less height than a man", () => {
		const [man, woman] = [LOOKS.find((look) => look.build === "male"), LOOKS.find((look) => look.build === "female")].map((look) => createBody(undefined, undefined, look));
		if (!man || !woman) throw new Error("a man and a woman");
		for (const body of [man, woman]) body.pose(0, "idle", 0);
		// Measured across the sleeves at the shoulder, and across the hips (where the arms hang clear of them, so above the hands).
		expect(shoulders(woman.group, 0.098)).toBeLessThan(shoulders(man.group, 0.102) - 0.004);
		const hips = (body: typeof man) => {
			let width = 0;
			body.group.updateWorldMatrix(true, true);
			body.group.traverse((node) => {
				if (!isMesh(node)) return;
				const mesh = node;
				if (!mesh.visible || mesh.parent?.parent?.parent !== body.group) return;
				mesh.geometry.computeBoundingBox();
				const box = (mesh.geometry.boundingBox as THREE.Box3).clone().applyMatrix4(mesh.matrixWorld);
				width = Math.max(width, box.max.x - box.min.x);
			});
			return width;
		};
		expect(hips(woman)).toBeGreaterThan(hips(man));
		expect(woman.height).toBeLessThan(man.height);
		expect(seen(woman.group).max.y).toBeLessThan(seen(man.group).max.y);
		man.dispose();
		woman.dispose();
	});

	it("hides the hair under a wetsuit's hood, and puts it back when the suit comes off", () => {
		/** How many corners of what can be seen are painted in a colour. */
		const painted = (group: THREE.Object3D, [r, g, b]: readonly [number, number, number]) => {
			let count = 0;
			group.traverse((node) => {
				if (!isMesh(node)) return;
				const mesh = node;
				for (let up: THREE.Object3D | null = mesh; up; up = up.parent) if (!up.visible) return;
				const tint = mesh.geometry.getAttribute("aTint");
				for (let i = 0; i < tint.count; i++) if (Math.abs(tint.getX(i) - r) + Math.abs(tint.getY(i) - g) + Math.abs(tint.getZ(i) - b) < 1e-4) count++;
			});
			return count;
		};
		for (const look of LOOKS.filter((one) => one.hair !== "cap" && one.hair !== "bald" && !one.beard)) {
			const body = createBody(undefined, undefined, look);
			body.pose(0, "idle", 0);
			expect(painted(body.group, look.hairTint)).toBeGreaterThan(50);
			body.wear("wetsuit", true);
			expect(painted(body.group, look.hairTint)).toBe(0);
			body.wear("wetsuit", false);
			body.wear("helmet", true);
			expect(painted(body.group, look.hairTint)).toBe(0);
			body.wear("helmet", false);
			expect(painted(body.group, look.hairTint)).toBeGreaterThan(50);
			body.dispose();
		}
	});
});
