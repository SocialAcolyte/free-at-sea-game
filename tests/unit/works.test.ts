import { describe, expect, it } from "vitest";
import { BLOCK, type Cell, DECK_Y, RISE, type Slot } from "@/game/blocks";
import { BASE_FRAME, cellIn, createWorks, fixedTo, type Frame, frameAt, isFoundation, middleIn, migrateWorks, partsOfSave, type Query, quarterIn, snapIn, toLocal, toWorld, wayIn, yawAlong } from "@/game/works";

/** A structure's parts as a query, from a list of [x, y, z, slot, id]. */
const grid = (parts: [number, number, number, Slot, string][]): Query => {
	const at = new Map(parts.map(([x, y, z, slot, id]) => [`${x},${y},${z},${slot}`, id]));
	return (x, y, z, slot) => at.get(`${x},${y},${z},${slot}`) ?? null;
};
const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** A point at a cell's foot, `ax`, `az` of the way across it (0.5 the middle). */
const footAt = (x: number, y: number, z: number, ax = 0.5, az = 0.5) => ({ x: (x + ax) * BLOCK, y: DECK_Y + y * RISE + 0.001, z: (z + az) * BLOCK });

describe("a structure's frame", () => {
	const frames: Frame[] = [BASE_FRAME, { x: 3.2, z: -1.7, yaw: Math.PI / 6 }, { x: -40, z: 12.5, yaw: -2.4 }, { x: 0.3, z: 0.1, yaw: Math.PI }];
	it("takes a point to its own terms and back", () => {
		for (const f of frames)
			for (const [x, z] of [
				[0, 0],
				[1.3, -0.4],
				[-7, 22],
			] as const) {
				const l = toLocal(f, x, z);
				const w = toWorld(f, l.x, l.z);
				expect(w.x).toBeCloseTo(x, 9);
				expect(w.z).toBeCloseTo(z, 9);
			}
	});
	it("turns as three.js turns a thing about the upright: its +z faces the way its yaw says", () => {
		for (const f of frames) {
			const ahead = toWorld(f, 0, 1);
			const [dx, dz] = [ahead.x - f.x, ahead.z - f.z];
			// three.js: rotation.y = yaw takes (0, 0, 1) to (sin yaw, 0, cos yaw).
			expect(dx).toBeCloseTo(Math.sin(f.yaw), 9);
			expect(dz).toBeCloseTo(Math.cos(f.yaw), 9);
			expect(yawAlong(dx, dz)).toBeCloseTo(Math.atan2(Math.sin(f.yaw), Math.cos(f.yaw)), 9);
		}
	});
	it("turns a way across the water without moving it", () => {
		const f = frames[1] as Frame;
		const w = wayIn(f, 0.6, -0.8);
		expect(Math.hypot(w.x, w.z)).toBeCloseTo(1, 9);
		const a = toLocal(f, 1, 1);
		const b = toLocal(f, 1.6, 0.2);
		expect(b.x - a.x).toBeCloseTo(w.x, 9);
		expect(b.z - a.z).toBeCloseTo(w.z, 9);
	});
	it("begins a structure with its first cell's middle where it is put", () => {
		for (const yaw of [0, 0.3, Math.PI / 6, -1.9]) {
			const f = frameAt(5.5, -2.25, yaw);
			expect(f.yaw).toBe(yaw);
			expect(near(middleIn(f, [0, 0, 0]), { x: 5.5, z: -2.25 })).toBeLessThan(1e-9);
			expect(cellIn(f, 5.5, DECK_Y + 0.01, -2.25)).toEqual([0, 0, 0]);
			// The next cell along its own +x is a cell's width off, wherever it is turned.
			expect(near(middleIn(f, [1, 0, 0]), { x: 5.5, z: -2.25 })).toBeCloseTo(BLOCK, 9);
		}
	});
	it("says which of its quarters a way across the water is nearest", () => {
		const f: Frame = { x: 0, z: 0, yaw: Math.PI / 6 };
		const way = (lx: number, lz: number) => {
			const w = toWorld(f, lx, lz);
			return quarterIn(f, w.x, w.z);
		};
		expect([way(0, 1), way(1, 0), way(0, -1), way(-1, 0)]).toEqual([0, 1, 2, 3]);
		expect(way(0.3, 1)).toBe(0);
	});
});

describe("what a part fixes to", () => {
	it("begins a structure only with a foundation", () => {
		expect(["floor", "float", "ballast"].every(isFoundation)).toBe(true);
		expect(["wall", "door", "roof", "solar"].some(isFoundation)).toBe(false);
	});
	const deck = grid([[0, 0, 0, "f", "floor"]]);
	it("snaps a deck edge to edge, out from the side of a deck the aim is toward", () => {
		expect(snapIn("floor", deck, footAt(0, 0, 0, 0.95, 0.5), { turn: 0 })?.at).toEqual([1, 0, 0]);
		expect(snapIn("floor", deck, footAt(0, 0, 0, 0.5, 0.05), { turn: 0 })?.at).toEqual([0, 0, -1]);
		// Out over the water by most of a cell, it still finds the deck's edge.
		expect(snapIn("floor", deck, footAt(1, 0, 0, 0.9, 0.5), { turn: 0 })?.at).toEqual([1, 0, 0]);
	});
	it("shows the deck's own place, taken, when the aim is in the middle of it", () => {
		const snap = snapIn("floor", deck, footAt(0, 0, 0, 0.55, 0.45), { turn: 0 });
		expect([snap?.at, snap?.slot]).toEqual([[0, 0, 0], "f"]);
	});
	it("stands a wall along the edge of a deck the aim is nearest, and on a wall's head", () => {
		const wall = snapIn("wall", deck, footAt(0, 0, 0, 0.5, 0.95), { turn: 0 });
		expect([wall?.at, wall?.slot, wall?.turn]).toEqual([[0, 0, 0], "e0", 0]);
		// Faced the other way, it is the same line from the cell beyond (a wall's two sides are one edge).
		const back = snapIn("wall", deck, footAt(0, 0, 0, 0.5, 0.95), { turn: 2 });
		expect([back?.at, back?.slot]).toEqual([[0, 0, 1], "e2"]);
		const side = snapIn("wall", deck, footAt(0, 0, 0, 0.05, 0.5), { turn: 0 });
		expect([side?.at, side?.slot]).toEqual([[0, 0, 0], "e3"]);
		// In the middle of the deck, the edge the builder faces.
		expect(snapIn("door", deck, footAt(0, 0, 0), { turn: 1 })?.slot).toBe("e1");
		const walled = grid([
			[0, 0, 0, "f", "floor"],
			[0, 0, 0, "e0", "wall"],
		]);
		const head = snapIn("wall", walled, { x: 0.5 * BLOCK, y: DECK_Y + RISE + 0.01, z: 0.97 * BLOCK }, { turn: 0 });
		expect([head?.at, head?.slot]).toEqual([[0, 1, 0], "e0"]);
	});
	it("does not stand a wall against a wall from the other side of its line", () => {
		const walled = grid([
			[0, 0, 0, "f", "floor"],
			[0, 0, 1, "f", "floor"],
			[0, 0, 0, "e0", "wall"],
		]);
		const snap = snapIn("wall", walled, footAt(0, 0, 1, 0.5, 0.03), { turn: 2 });
		expect(snap?.slot === "e2" && snap.at[2] === 1).toBe(false);
	});
	it("lays a ceiling on walls, and a roof or a stair into a cell with a deck in it", () => {
		const room = grid([
			[0, 0, 0, "f", "floor"],
			[0, 0, 0, "e0", "wall"],
			[0, 0, 0, "e1", "wall"],
			[0, 0, 0, "e2", "wall"],
			[0, 0, 0, "e3", "wall"],
		]);
		expect(snapIn("floor", room, footAt(0, 1, 0), { turn: 0 })?.at).toEqual([0, 1, 0]);
		const roof = snapIn("roof", deck, { x: 0.5 * BLOCK, y: DECK_Y + RISE * 0.5, z: 0.5 * BLOCK }, { turn: 3 });
		expect([roof?.at, roof?.slot, roof?.turn]).toEqual([[0, 0, 0], "c", 3]);
		expect(fixedTo("stair", [0, 0, 0], "c", deck)).toBe(true);
	});
	it("finds nothing for a wall, a roof or a machine with nothing to fix to", () => {
		const empty = grid([]);
		for (const id of ["wall", "door", "roof", "solar"]) expect(snapIn(id, empty, footAt(0, 0, 0), { turn: 0 })).toBeNull();
		// Nor further off than it reaches.
		expect(snapIn("wall", deck, footAt(4, 0, 0), { turn: 0 })).toBeNull();
	});
	it("prefers the cell the aim came from", () => {
		const two = grid([
			[0, 0, 0, "f", "floor"],
			[1, 0, 0, "f", "floor"],
		]);
		// On the line between the two decks, a wall goes on the side the aim came from.
		const p = footAt(0, 0, 0, 0.98, 0.5);
		expect(snapIn("wall", two, p, { turn: 0, before: [1, 0, 0] })?.at).toEqual([1, 0, 0]);
		expect(snapIn("wall", two, p, { turn: 0, before: [0, 0, 0] })?.at).toEqual([0, 0, 0]);
	});
});

describe("the structures", () => {
	it("loads a save from before there were structures as the base's one, unmoved", () => {
		const old = [
			[0, 0, 0, "floor"],
			[0, 0, 0, "wall", 1],
		];
		expect(migrateWorks(old)).toEqual({ v: 2, s: [[0, 0, 0, 0, old]] });
		const works = createWorks(old);
		expect(works.list().map((st) => [st.id, st.frame])).toEqual([[0, { x: 0, z: 0, yaw: 0 }]]);
		expect(works.size()).toBe(2);
		expect(works.at(0, 0, 0, 0, "e1")?.id).toBe("wall");
		expect(partsOfSave(old)).toHaveLength(2);
	});
	it("keeps each structure's frame through a save, and leaves out empty ones", () => {
		const works = createWorks();
		const a = works.add({ x: 4, z: 2, yaw: Math.PI / 6 });
		works.add({ x: 9, z: 9, yaw: 1 });
		works.put(a.id, 0, 0, 0, "floor");
		works.put(0, 2, 0, 2, "float");
		const saved = JSON.parse(JSON.stringify(works.save())) as unknown;
		const again = createWorks(saved);
		expect(again.list().map((st) => st.id)).toEqual([0, a.id]);
		expect(again.get(a.id)?.frame.yaw).toBeCloseTo(Math.PI / 6, 5);
		expect(again.at(a.id, 0, 0, 0, "f")?.id).toBe("floor");
		expect(again.at(0, 2, 0, 2, "c")?.id).toBe("float");
		// A new structure after a reload has an id of its own.
		expect(again.add({ x: 0, z: 0, yaw: 0 }).id).toBeGreaterThan(a.id);
		expect(partsOfSave(saved)).toHaveLength(2);
	});
	it("refuses a save it cannot read, row by row", () => {
		expect(migrateWorks(null).s).toEqual([]);
		expect(
			migrateWorks({
				v: 2,
				s: [
					[1, 0, 0, 0, []],
					["x", 0, 0, 0, []],
					[2, Number.NaN, 0, 0, []],
					[1, 5, 5, 0, []],
				],
			}).s,
		).toEqual([[1, 0, 0, 0, []]]);
	});
	it("snaps to the structure nearest the aim, preferring the one struck, in that structure's own cells", () => {
		const works = createWorks();
		const f = frameAt(10, 10, 0.5);
		const s = works.add(f).id;
		works.put(s, 0, 0, 0, "floor");
		// A point just past the turned deck's local +x edge: the next deck out along it, in the turned structure.
		const out = toWorld(f, 1.4 * BLOCK, 0.5 * BLOCK);
		const snap = works.snap("floor", { x: out.x, y: DECK_Y + 0.001, z: out.z }, { turn: () => 0 });
		expect([snap?.s, snap?.at]).toEqual([s, [1, 0, 0]]);
		// Far from either, nothing.
		expect(works.snap("floor", { x: -30, y: DECK_Y, z: 4 }, { turn: () => 0 })).toBeNull();
		// Two structures side by side: the one the aim struck wins a near thing.
		const g = frameAt(10 + 2 * BLOCK * Math.cos(0.5), 10 - 2 * BLOCK * Math.sin(0.5), 0.5);
		const t = works.add(g).id;
		works.put(t, 0, 0, 0, "floor");
		const between = toWorld(f, 1.5 * BLOCK, 0.5 * BLOCK);
		expect(works.snap("floor", { x: between.x, y: DECK_Y + 0.001, z: between.z }, { turn: () => 0, hit: t })?.s).toBe(t);
		expect(works.snap("floor", { x: between.x, y: DECK_Y + 0.001, z: between.z }, { turn: () => 0, hit: s })?.s).toBe(s);
	});
	it("says when a part would go inside another structure's, and not when it is clear of it", () => {
		const works = createWorks();
		works.put(0, 0, 0, 0, "floor");
		const over = frameAt(0.5 * BLOCK + 0.02, 0.5 * BLOCK, 0.4);
		expect(works.clash(-1, over, [0, 0, 0], "f")).toBe(true);
		const clear = frameAt(5, 5, 0.4);
		expect(works.clash(-1, clear, [0, 0, 0], "f")).toBe(false);
		// A deck a storey up, over the base's: clear of it.
		expect(works.clash(-1, over, [0, 1, 0], "f")).toBe(false);
		// The structure's own parts are not in its way.
		expect(works.clash(0, BASE_FRAME, [0, 0, 0], "f")).toBe(false);
	});
	it("casts, stands and walls a walker in a turned structure where it is drawn", () => {
		const works = createWorks();
		const f = frameAt(20, -6, Math.PI / 6);
		const s = works.add(f).id;
		works.put(s, 0, 0, 0, "floor");
		works.put(s, 0, 0, 0, "wall", 0);
		const m = middleIn(f, [0, 0, 0]);
		const hit = works.cast({ x: m.x, y: DECK_Y + 0.5, z: m.z }, { x: 0, y: -1, z: 0 }, 2);
		expect([hit?.s, hit?.hit.id, hit?.hit.at]).toEqual([s, "floor", [0, 0, 0] as Cell]);
		expect(works.underfoot(m.x, m.z, DECK_Y + 0.02).top).toBeCloseTo(DECK_Y, 2);
		// Off the deck's corner as it is turned (but inside the square it would be unturned), nothing underfoot.
		const off = toWorld(f, -0.3 * BLOCK, 0.5 * BLOCK);
		expect(works.underfoot(off.x, off.z, DECK_Y + 0.02).top).toBeNull();
		// The wall stands along the turned cell's +z edge.
		const wall = toWorld(f, 0.5 * BLOCK, BLOCK);
		expect(works.hitAt(wall.x, DECK_Y + RISE / 2, wall.z)?.id).toBe("wall");
	});
});
