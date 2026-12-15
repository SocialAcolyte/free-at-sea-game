import { describe, expect, it } from "vitest";
import { CAVE, CAVE_ODDS, type CaveGround, createCaves, MOUTHS_KEPT, planCaves } from "@/game/caves";
import { caveShade, meshCaveChunk } from "@/game/caveview";
import { freshSpoil, WORK_TOOLS } from "@/game/dig";

/** A flat hill: its top 2 units up everywhere, bedrock 4 under it. */
const flat: CaveGround = { top: () => 2, bedrock: () => 4 };
/** A hillside: flat ground 2 up for x under 0, falling away as a cliff to the sea beyond (top -1 past x 0.2). */
const cliff: CaveGround = { top: (x) => (x < 0 ? 2 : x < 0.2 ? 2 - 15 * x : -1), bare: (x) => (x < 0 ? 2 : x < 0.2 ? 2 - 15 * x : -1), bedrock: () => 4 };

/** Every chunk's mesh, joined by shared positions: how many triangles share each edge, and the triangles' facing. */
const joined = (caves: ReturnType<typeof createCaves>) => {
	const ids = new Map<string, number>();
	const id = (x: number, y: number, z: number) => {
		const k = `${x.toFixed(5)},${y.toFixed(5)},${z.toFixed(5)}`;
		if (!ids.has(k)) ids.set(k, ids.size);
		return ids.get(k)!;
	};
	const edges = new Map<string, number>();
	const tris: [[number, number, number], [number, number, number], [number, number, number]][] = [];
	let chunks = 0;
	for (const [cx, cy, cz] of caves.keys()) {
		const mesh = meshCaveChunk(caves, cx, cy, cz);
		if (!mesh) continue;
		chunks++;
		const { positions: p, index } = mesh.nets;
		for (let t = 0; t < index.length; t += 3) {
			const corner = (c: number): [number, number, number] => [p[index[t + c]! * 3]!, p[index[t + c]! * 3 + 1]!, p[index[t + c]! * 3 + 2]!];
			const corners = [corner(0), corner(1), corner(2)] as const;
			tris.push([...corners]);
			const v = corners.map(([x, y, z]) => id(x, y, z));
			for (let e = 0; e < 3; e++) {
				const [a, b] = [v[e]!, v[(e + 1) % 3]!];
				if (a === b) continue;
				const k = a < b ? `${a}-${b}` : `${b}-${a}`;
				edges.set(k, (edges.get(k) ?? 0) + 1);
			}
		}
	}
	return { edges, tris, chunks };
};

describe("the caves' volume", () => {
	it("is whole rock under the top and open over it until something is carved", () => {
		const caves = createCaves(flat);
		expect(caves.insideRock(0, 1.5, 0)).toBe(true);
		expect(caves.insideRock(0, 2.1, 0)).toBe(false);
		expect(caves.carvedAt(0, 1.5, 0)).toBe(false);
		expect(caves.size).toBe(0);
		expect(caves.densityAt(0, 1.5, 0)).toBeCloseTo(-0.5);
	});

	it("carves a ball out of the rock, and gives what came out through the layers", () => {
		const caves = createCaves(flat);
		const spoil = freshSpoil();
		// A shovel's ball in the sand and clay a hand's breadth or so under the top.
		const got = caves.carve(0, 1.75, 0, 0.12, WORK_TOOLS.shovel, spoil, 0, () => 0.99);
		expect(got.refused).toBeNull();
		expect(got.sand + got.rock).toBeGreaterThan(0);
		// About a sphere's worth of cubic metres, 0.12 units (1.44 m) round: some 12.5 m³.
		const ball = (4 / 3) * Math.PI * (0.12 * 12) ** 3;
		expect(got.sand + got.rock).toBeGreaterThan(ball * 0.6);
		expect(got.sand + got.rock).toBeLessThan(ball * 1.4);
		expect(got.items.shell ?? 0).toBeGreaterThan(0);
		expect(caves.insideRock(0, 1.75, 0)).toBe(false);
		expect(caves.carvedAt(0, 1.75, 0)).toBe(true);
		// The rock round it stands: over it the roof, beside it the wall.
		expect(caves.insideRock(0, 1.75 + 0.12 + 0.05, 0)).toBe(true);
		expect(caves.insideRock(0.2, 1.75, 0)).toBe(true);
		expect(got.remesh.length).toBeGreaterThan(0);
		expect(caves.size).toBeGreaterThan(0);
		// The same ball again takes nothing more.
		const again = caves.carve(0, 1.75, 0, 0.12, WORK_TOOLS.shovel, spoil);
		expect(again.sand + again.rock).toBeCloseTo(0, 6);
		expect(again.refused).toBe("air");
	});

	it("will not let a shovel cut stone, but a pick does, and counts the stone it breaks", () => {
		const caves = createCaves(flat);
		// A metre or so into the stone (0.7 to 2 units under the top).
		expect(caves.carve(0, 0.8, 0, 0.1, WORK_TOOLS.shovel).refused).toBe("hard");
		expect(caves.insideRock(0, 0.8, 0)).toBe(true);
		const spoil = freshSpoil();
		const got = caves.carve(0, 0.8, 0, 0.1, WORK_TOOLS.pick, spoil, 0, () => 0.99);
		expect(got.refused).toBeNull();
		expect(got.layer).toBe("stone");
		expect(got.rock).toBeGreaterThan(got.sand);
		expect(got.items.stone ?? 0).toBeGreaterThan(0);
	});

	it("never cuts bedrock", () => {
		const caves = createCaves(flat);
		// Bedrock 4 under a top of 2: from -2 down.
		const got = caves.carve(0, -2.3, 0, 0.12, WORK_TOOLS.drill, freshSpoil());
		expect(got.refused).toBe("bedrock");
		expect(caves.insideRock(0, -2.3, 0)).toBe(true);
		expect(caves.carvedAt(0, -2.3, 0)).toBe(false);
		// A ball straddling bedrock's top is cut only above it.
		const half = caves.carve(0, -2, 0, 0.12, WORK_TOOLS.drill, freshSpoil());
		expect(half.refused).toBeNull();
		expect(caves.insideRock(0, -1.95, 0)).toBe(false);
		expect(caves.insideRock(0, -2.06, 0)).toBe(true);
	});

	it("lets a tunnel be cut sideways into a cliff, under a roof", () => {
		const caves = createCaves(cliff);
		// From the cliff's face at x 0.1 (top 0.5 there) in toward the hill, at a height of 0.3: an overhang over it.
		for (let x = 0.1; x >= -0.6; x -= 0.05) caves.carve(x, 0.3, 0, 0.13, WORK_TOOLS.drill);
		for (let x = -0.55; x <= 0.05; x += 0.1) {
			expect(caves.insideRock(x, 0.3, 0)).toBe(false);
			// The hill's rock stands over the tunnel, under the top.
			expect(caves.insideRock(x, 0.3 + 0.2, 0)).toBe(x < 0.05);
		}
		// Off to the side, the hill is whole.
		expect(caves.insideRock(-0.3, 0.3, 0.3)).toBe(true);
	});

	it("saves compactly and comes back the same", () => {
		const caves = createCaves(flat);
		caves.carve(0.31, 1.6, -0.27, 0.14, WORK_TOOLS.shovel);
		caves.carve(0.5, 1.6, -0.27, 0.14, WORK_TOOLS.shovel);
		const save = caves.save();
		expect(save.c.length).toBe(caves.size);
		const text = JSON.stringify(save);
		// Run-length coded: far smaller than a number a point.
		expect(text.length).toBeLessThan(caves.size * CAVE.chunk ** 3 * 2);
		const back = createCaves(flat, JSON.parse(text));
		expect(back.size).toBe(caves.size);
		for (let n = 0; n < 200; n++) {
			const [x, y, z] = [0.1 + (n % 10) * 0.06, 1.4 + ((n / 10) % 5) * 0.08, -0.5 + (n % 7) * 0.07];
			expect(back.insideRock(x, y, z)).toBe(caves.insideRock(x, y, z));
			expect(back.densityAt(x, y, z)).toBeCloseTo(caves.densityAt(x, y, z), 6);
		}
		// Rubbish is left out, not thrown on.
		expect(createCaves(flat, { c: [[0, 0, 0, [5, 3]], "x", [1, 2], [0, 0, 0, [127, 4096]]], m: [[1, 2, 3]] }).size).toBe(1);
		// A save from before the mouths were kept: a bare list of chunks.
		expect(createCaves(flat, save.c).size).toBe(caves.size);
	});

	it("meshes only the chunks carved and their neighbours, as one closed surface facing into the tunnel", () => {
		const caves = createCaves(flat);
		// A short tunnel across a chunk's corner, so its faces fall in several chunks.
		const edge = CAVE.cell * CAVE.chunk;
		for (let x = edge - 0.3; x <= edge + 0.3; x += 0.05) caves.carve(x, 1.5, edge, 0.12, WORK_TOOLS.pick);
		const { edges, tris, chunks } = joined(caves);
		expect(chunks).toBeGreaterThan(1);
		expect(tris.length).toBeGreaterThan(100);
		// Closed: every edge is shared by two triangles, so no seam opens between the chunks.
		const open = [...edges.values()].filter((n) => n !== 2);
		expect(open).toEqual([]);
		// Every face looks into the open, out of the rock.
		let out = 0;
		for (const [a, b, c] of tris) {
			const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
			const len = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
			const m = [0, 1, 2].map((k) => (a[k]! + b[k]! + c[k]!) / 3);
			const e = 0.02 / len;
			if (caves.densityAt(m[0]! + n[0]! * e, m[1]! + n[1]! * e, m[2]! + n[2]! * e) > caves.densityAt(m[0]! - n[0]! * e, m[1]! - n[1]! * e, m[2]! - n[2]! * e)) out++;
		}
		expect(out / tris.length).toBeGreaterThan(0.97);
		// A chunk far from it has nothing to draw.
		expect(meshCaveChunk(caves, 20, 0, 20)).toBeNull();
		expect(caves.keys().length).toBeLessThanOrEqual(caves.size * 27);
	});

	it("paints a face for its layer, darker the deeper it lies", () => {
		expect(caveShade(0)).toBe(1);
		expect(caveShade(2)).toBeLessThan(caveShade(0.5));
		expect(caveShade(30)).toBeGreaterThan(0.2);
		const caves = createCaves(flat);
		caves.carve(0, 1.8, 0, 0.12, WORK_TOOLS.shovel);
		caves.carve(0, 0.6, 0, 0.12, WORK_TOOLS.pick);
		const tints = caves.keys().flatMap(([cx, cy, cz]) => {
			const m = meshCaveChunk(caves, cx, cy, cz);
			return m ? [...m.tint] : [];
		});
		expect(tints.length).toBeGreaterThan(0);
		expect(Math.max(...tints)).toBeLessThanOrEqual(1);
	});

	it("seeds a few natural caves, rarely and the same every time, open under the hill", () => {
		const spots = Array.from({ length: 120 }, (_, n) => ({ x: (n % 12) * 3, z: Math.floor(n / 12) * 3, out: [1, 0] as const }));
		const a = planCaves(42, spots, flat);
		const b = planCaves(42, spots, flat);
		expect(a).toEqual(b);
		expect(planCaves(43, spots, flat)).not.toEqual(a);
		const mouths = new Set(a.map((p) => `${p.a[0]},${p.a[2]}`)).size;
		expect(a.length).toBeGreaterThan(0);
		// Rare: about one place in `CAVE_ODDS`.
		const caves = a.filter((p, n) => n === 0 || a[n - 1]!.b[0] !== p.a[0] || a[n - 1]!.b[2] !== p.a[2]).length;
		expect(caves).toBeLessThan((spots.length / CAVE_ODDS) * 2.2);
		expect(mouths).toBeGreaterThan(0);
		// Above bedrock, under the top.
		for (const p of a) {
			expect(p.b[1]).toBeGreaterThan(2 - 4);
			expect(p.b[1]).toBeLessThan(2);
		}
		const volume = createCaves(flat);
		volume.addNatural(a);
		const [x, y, z] = a[0]!.b;
		expect(volume.carvedAt(x, y, z)).toBe(true);
		expect(volume.insideRock(x, y, z)).toBe(false);
		// Not saved: the seed says them again.
		expect(volume.save()).toEqual({ c: [], m: [] });
		// Their mouths are cut all the same.
		expect(volume.mouths().length).toBeGreaterThan(0);
		expect(volume.keys().length).toBeGreaterThan(0);
	});

	it("keeps where a tunnel opens to the day, and saves it", () => {
		const caves = createCaves(cliff);
		// Under the top: no mouth.
		caves.carve(-0.6, 1.2, 0, 0.12, WORK_TOOLS.pick);
		expect(caves.mouths()).toEqual([]);
		// In from the cliff's face: a mouth where it starts.
		for (let x = 0.12; x >= -0.2; x -= 0.03) caves.carve(x, 0.3, 0, 0.13, WORK_TOOLS.drill);
		const mouths = caves.mouths();
		expect(mouths.length).toBeGreaterThan(0);
		expect(mouths.length).toBeLessThan(12);
		expect(Math.max(...mouths.map((m) => m.x))).toBeGreaterThan(0.05);
		const back = createCaves(cliff, JSON.parse(JSON.stringify(caves.save())));
		expect(back.mouths().length).toBe(mouths.length);
		caves.reset();
		expect(caves.mouths()).toEqual([]);
	});

	it("makes no chunk for a stroke that changes nothing", () => {
		const caves = createCaves(flat);
		caves.carve(0, 1.5, 0, 0.12, WORK_TOOLS.pick);
		const size = caves.size;
		const again = caves.carve(0, 1.5, 0, 0.08, WORK_TOOLS.pick);
		expect(again.remesh).toEqual([]);
		expect(caves.size).toBe(size);
		expect(caves.save().c.length).toBe(size);
	});

	it("keeps a tunnel's mouth however many are cut after it, and hands out the same list until one changes", () => {
		const caves = createCaves(flat);
		caves.carve(-5, 1.98, -5, 0.05, WORK_TOOLS.shovel);
		const first = caves.mouths()[0]!;
		expect(first).toBeDefined();
		for (let n = 0; n < MOUTHS_KEPT + 40; n++) caves.carve((n % 40) * 0.09, 1.98, Math.floor(n / 40) * 0.09, 0.05, WORK_TOOLS.shovel);
		const all = caves.mouths();
		expect(all.length).toBeLessThanOrEqual(MOUTHS_KEPT);
		expect(all).toContain(first);
		expect(caves.mouths()).toBe(all);
	});

	it("meshes the walls with what the light needs, and a few stones on a tunnel's floor", () => {
		const caves = createCaves(flat);
		for (let x = -0.6; x <= 0.6; x += 0.03) caves.carve(x, 1.4, 0, 0.14, WORK_TOOLS.drill);
		let [faces, corners] = [0, 0];
		for (const [cx, cy, cz] of caves.keys()) {
			const m = meshCaveChunk(caves, cx, cy, cz);
			if (!m) continue;
			expect(m.cave.length).toBe(m.position.length);
			expect(m.tint.length).toBe(m.position.length);
			faces += m.nets.index.length;
			corners += m.position.length / 3;
		}
		expect(corners).toBeGreaterThan(faces);
	});

	it("gives a walker the floor of a tunnel to stand on, and none where no tunnel is", () => {
		const caves = createCaves(cliff);
		expect(caves.floorIn(-0.3, 0.2, 0)).toBeNull();
		// A tunnel in from the face, its floor a little under the feet of someone at 0.2.
		for (let x = 0.12; x >= -0.6; x -= 0.03) caves.carve(x, 0.32, 0, 0.14, WORK_TOOLS.drill);
		const floor = caves.floorIn(-0.3, 0.2, 0);
		expect(floor).not.toBeNull();
		expect(floor!).toBeGreaterThan(0.12);
		expect(floor!).toBeLessThan(0.26);
		// Rock over it: under the hill's top.
		expect(cliff.top(-0.3, 0)).toBeGreaterThan(floor! + 0.3);
		// Beside the tunnel the hill is whole: no floor in it.
		expect(caves.floorIn(-0.3, 0.2, 0.4)).toBeNull();
		// A body as wide as the tunnel has no floor in it: kept off its walls.
		expect(caves.floorIn(-0.3, 0.2, 0, 0.06, 0.3, 0.14, 0.2)).toBeNull();
	});
});
