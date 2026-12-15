import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import { createNet, type Presence, type RaceMessage, readMessage } from "@/game/net";
import {
	BAND,
	bandOf,
	CLEAR_OF_START,
	BEND_LEAST,
	BEND_MOST,
	type Course,
	courseFrom,
	createRace,
	fair,
	GATE,
	gateOf,
	JUMP,
	LAPSE,
	LEAD,
	LEG_LONG,
	LEG_SHORT,
	type Mark,
	NOTE,
	passed,
	progressOf,
	type RaceNet,
	type Racer,
	REACH,
	SHOW,
	START_WAIT,
	WAIT_FINISH,
} from "@/game/race";
import type { TessellateScene } from "@/lab/tessellate/scene";

// A real net is what the game hands a race.
const _real: RaceNet = createNet();

const HEADINGS = [0, 1, -2.5, Math.PI, 4];
const SEEDS = [1, 7, 42, 1234, 98765, 2 ** 31 - 1];
const marksOf = (c: Course) => [...c.buoys, c.finish];
const legOf = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(b.x - a.x, b.z - a.z);
const angle = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.z - a.z, b.x - a.x);
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

describe("a course", () => {
	it("has its buoys and a finish, each 10 to 20 units on from the last, none near the start", () => {
		for (const heading of HEADINGS)
			for (const seed of SEEDS)
				for (const legs of [1, 3, 4, 6]) {
					const start = { x: 12.5, z: -40, heading };
					const course = courseFrom(start, seed, legs);
					expect(course.buoys).toHaveLength(legs);
					let before: { x: number; z: number } = start;
					for (const m of marksOf(course)) {
						expect(legOf(before, m)).toBeGreaterThanOrEqual(LEG_SHORT);
						expect(legOf(before, m)).toBeLessThanOrEqual(LEG_LONG);
						expect(legOf(start, m)).toBeGreaterThanOrEqual(CLEAR_OF_START);
						before = m;
					}
					expect(fair(course)).toBe(true);
				}
	});

	it("starts straight ahead of the challenger and bends gently at each buoy", () => {
		for (const heading of HEADINGS)
			for (const seed of SEEDS) {
				const start = { x: 0, z: 0, heading };
				const marks = marksOf(courseFrom(start, seed));
				expect(Math.abs(turn(heading, angle(start, marks[0]!)))).toBeLessThan(0.001);
				const points = [start, ...marks];
				for (let n = 1; n < points.length - 1; n++) {
					const bend = Math.abs(turn(angle(points[n - 1]!, points[n]!), angle(points[n]!, points[n + 1]!)));
					expect(bend).toBeGreaterThan(BEND_LEAST - 0.001);
					expect(bend).toBeLessThan(BEND_MOST + 0.001);
				}
				// Each buoy's gate lies square across the way the course runs past it.
				for (let n = 1; n < points.length - 1; n++) {
					const m = points[n] as Mark;
					const along = angle(points[n - 1]!, points[n + 1]!);
					expect(Math.abs(turn(m.a, along))).toBeLessThan(0.3);
				}
			}
	});

	it("is the same for a seed every time, to the millimetre, and different for another", () => {
		const start = { x: 3, z: 4, heading: 0.7 };
		expect(courseFrom(start, 99)).toEqual(courseFrom(start, 99));
		expect(courseFrom(start, 99)).not.toEqual(courseFrom(start, 100));
		for (const m of marksOf(courseFrom(start, 99))) for (const v of [m.x, m.z, m.a]) expect(Math.round(v * 1000) / 1000).toBe(v);
	});

	it("from somebody else is refused if its legs are far too long or short", () => {
		const good = courseFrom({ x: 0, z: 0, heading: 0 }, 5);
		expect(fair(good)).toBe(true);
		expect(fair({ ...good, finish: { x: good.finish.x + 200, z: good.finish.z, a: 0 } })).toBe(false);
		expect(fair({ ...good, finish: { ...good.buoys[good.buoys.length - 1]! } })).toBe(false);
	});
});

describe("passing a gate", () => {
	const mark: Mark = { x: 10, z: 5, a: 0 };

	it("is a move across it within half a gate of the buoy, either way", () => {
		expect(gateOf(mark)).toEqual([
			{ x: 10, z: 5 - GATE / 2 },
			{ x: 10, z: 5 + GATE / 2 },
		]);
		expect(passed(mark, { x: 9.5, z: 5 }, { x: 10.5, z: 5 })).toBe(true);
		expect(passed(mark, { x: 9.5, z: 6.4 }, { x: 10.5, z: 6.4 })).toBe(true);
		expect(passed(mark, { x: 10.5, z: 4 }, { x: 9.5, z: 4 })).toBe(true);
		expect(passed(mark, { x: 9.5, z: 6.6 }, { x: 10.5, z: 6.6 })).toBe(false);
		expect(passed(mark, { x: 9.5, z: 3.4 }, { x: 10.5, z: 3.4 })).toBe(false);
	});

	it("counts a fast move that jumps the whole gate in one frame", () => {
		expect(passed(mark, { x: 0, z: 0 }, { x: 20, z: 10 })).toBe(true);
		expect(passed(mark, { x: 5, z: 5.2 }, { x: 15, z: 4.8 })).toBe(true);
		// Diagonally across it from far off, just inside its end.
		expect(passed(mark, { x: 0, z: 6.4 - 10 }, { x: 20, z: 6.4 + 10 })).toBe(true);
	});

	it("does not count a move that stops short, runs along it, or goes past its end", () => {
		expect(passed(mark, { x: 5, z: 5 }, { x: 9.99, z: 5 })).toBe(false);
		expect(passed(mark, { x: 10, z: 0 }, { x: 10, z: 10 })).toBe(false);
		expect(passed(mark, { x: 0, z: 10 }, { x: 20, z: 10 })).toBe(false);
	});

	it("counts a move ending on the gate once, not again for the move that leaves it", () => {
		expect(passed(mark, { x: 9, z: 5 }, { x: 10, z: 5 })).toBe(true);
		expect(passed(mark, { x: 10, z: 5 }, { x: 11, z: 5 })).toBe(false);
	});

	it("turns with the course", () => {
		const turned: Mark = { x: 0, z: 0, a: Math.PI / 2 };
		expect(passed(turned, { x: 0, z: -1 }, { x: 0, z: 1 })).toBe(true);
		expect(passed(turned, { x: -1, z: 0 }, { x: 1, z: 0 })).toBe(false);
	});
});

// ---------------------------------------------------------------------------------------------------------------
// Two (or three) games on a pretend network
// ---------------------------------------------------------------------------------------------------------------

/** The scene as far as a race needs it: somewhere to put a mesh, and a material. Nothing is drawn. */
const stand = () => {
	const meshes: THREE.Object3D[] = [];
	const scene = {
		shader: () => ({ dispose() {} }) as unknown as THREE.Material,
		adopt: <T extends THREE.Object3D>(mesh: T) => (meshes.push(mesh), mesh),
		drop: (mesh: THREE.Object3D) => void meshes.splice(meshes.indexOf(mesh), 1),
	};
	return { scene: scene as unknown as TessellateScene, meshes };
};

/** A relay in a test: what one player posts reaches every other as it would off the wire, read by the net's own reader. */
const network = () => {
	const clock = { t: 1_700_000_000_000 };
	const players = new Map<string, { at: Racer; hear: ((m: RaceMessage) => void)[]; leave: ((p: Presence) => void)[]; sent: Record<string, unknown>[] }>();
	/** `ahead` is how far this player's own clock is ahead of the others', in milliseconds: no two machines agree. */
	const join = (id: string, x = 0, z = 0, ahead = 0) => {
		const player = { at: { id, name: id.toUpperCase(), x, z, heading: 0 } as Racer, hear: [] as ((m: RaceMessage) => void)[], leave: [] as ((p: Presence) => void)[], sent: [] as Record<string, unknown>[] };
		players.set(id, player);
		const net = {
			post(type: string, body: object) {
				const wire = JSON.parse(JSON.stringify({ t: type, from: id, ...body })) as Record<string, unknown>;
				player.sent.push(wire);
				for (const [other, p] of players) {
					if (other === id) continue;
					const m = readMessage(wire);
					if (m) for (const fn of [...p.hear]) fn(m);
				}
				return true;
			},
			on(event: "message" | "leave", fn: (x: never) => void) {
				const list = (event === "message" ? player.hear : player.leave) as unknown[];
				list.push(fn);
				return () => void list.splice(list.indexOf(fn), 1);
			},
			peers: () => [...players.entries()].filter(([other]) => other !== id).map(([, p]) => ({ id: p.at.id!, name: p.at.name, x: p.at.x, z: p.at.z })),
		} as unknown as RaceNet;
		const { scene, meshes } = stand();
		const race = createRace(scene, net, () => player.at, { now: () => clock.t + ahead });
		return { race, meshes, player, net };
	};
	/** Somebody leaves the network: everybody else hears it. */
	const leave = (id: string) => {
		const gone = players.get(id)!;
		players.delete(id);
		for (const p of players.values()) for (const fn of p.leave) fn({ id, name: gone.at.name } as Presence);
	};
	return { clock, join, leave };
};

type Player = ReturnType<ReturnType<typeof network>["join"]>;
const tickAll = (players: Player[], ms: number, clock: { t: number }, step = 100) => {
	for (let gone = 0; gone < ms; gone += step) {
		clock.t += Math.min(step, ms - gone);
		for (const p of players) p.race.tick(clock.t / 1000, step / 1000);
	}
};
/** Sails a player through a mark: from a unit short of it to a unit past it, `ms` apart. */
const through = (p: Player, m: Mark, players: Player[], clock: { t: number }, ms = 2000) => {
	Object.assign(p.player.at, { x: m.x - Math.cos(m.a), z: m.z - Math.sin(m.a) });
	tickAll(players, 100, clock);
	Object.assign(p.player.at, { x: m.x + Math.cos(m.a), z: m.z + Math.sin(m.a) });
	tickAll(players, ms, clock);
};
/** Two players near each other, A having challenged B and B said yes. */
const agreed = () => {
	const net = network();
	const a = net.join("a", 0, 0);
	const b = net.join("b", 3, 2);
	expect(a.race.challenge("b")).toBe(true);
	expect(b.race.answer(true)).toBe(true);
	return { ...net, a, b, both: [a, b] };
};

describe("a race between two players", () => {
	it("runs from the challenge through the count, every buoy and the finish, to both times and a winner", () => {
		const { clock, join } = network();
		const a = join("a", 0, 0);
		const b = join("b", 3, 2);
		const both = [a, b];
		a.player.at.heading = 0.5;
		expect(a.race.state()).toMatchObject({ phase: "idle", other: null, legs: 0 });
		expect(a.race.challenge("b")).toBe(true);
		expect(a.race.state()).toMatchObject({ phase: "challenged", offer: "out", other: { id: "b", name: "B" } });
		expect(b.race.state()).toMatchObject({ phase: "challenged", offer: "in", other: { id: "a", name: "A" }, legs: 4 });
		// The challenge carries the course, laid straight ahead of A, and both games have the same one.
		const course = a.race.debug().course!;
		expect(b.race.debug().course).toEqual(course);
		expect(courseFrom({ x: 0, z: 0, heading: 0.5 }, a.race.debug().seed)).toEqual(course);
		expect(a.meshes).toHaveLength(0);
		expect(b.meshes).toHaveLength(0);

		expect(b.race.answer(true)).toBe(true);
		expect(b.race.state().phase).toBe("countdown");
		expect(a.race.state().phase).toBe("countdown");
		// Both count to the same start: A's clock and the lead.
		expect(a.race.debug().start).toBe(clock.t + LEAD);
		expect(b.race.debug().start).toBe(clock.t + LEAD);
		expect(a.race.state().countdown).toBe(LEAD / 1000);
		tickAll(both, 1000, clock);
		expect(b.race.state().countdown).toBeCloseTo(2, 5);
		// The course is on the water in both games: a buoy each and the finish, the first buoy lit.
		expect(a.meshes).toHaveLength(5);
		expect(b.meshes).toHaveLength(5);
		expect(a.race.debug().marks.map((m) => m.look)).toEqual(["next", "ahead", "ahead", "ahead", "ahead"]);

		// Sailing through the first buoy before the start does not count.
		through(a, course.buoys[0]!, both, clock, 100);
		expect(a.race.state()).toMatchObject({ phase: "countdown", nextBuoy: 0 });
		tickAll(both, 2000, clock);
		expect(a.race.state()).toMatchObject({ phase: "racing", countdown: null, clock: expect.closeTo(0, 0) as unknown });
		// Back to the start by way of somewhere far off: two jumps, neither of which is sailing through anything.
		Object.assign(a.player.at, { x: -60, z: -60 });
		tickAll(both, 100, clock);
		Object.assign(a.player.at, { x: 0, z: 0 });
		Object.assign(b.player.at, { x: 0, z: 0 });
		tickAll(both, 100, clock);

		// A goes round in order and finishes; a buoy out of order is not counted.
		through(a, course.buoys[1]!, both, clock);
		expect(a.race.state().nextBuoy).toBe(0);
		for (const [n, m] of course.buoys.entries()) {
			through(a, m, both, clock);
			expect(a.race.state().nextBuoy).toBe(n + 1);
			expect(b.race.state().theirBuoy).toBe(n + 1);
		}
		expect(a.race.state().colour).toBeNull();
		expect(a.race.debug().marks.map((m) => m.look)).toEqual(["passed", "passed", "passed", "passed", "next"]);
		through(a, course.finish, both, clock);
		const aDone = a.race.state();
		expect(aDone).toMatchObject({ phase: "finished", nextBuoy: 5, winner: null, theirs: null });
		expect(aDone.mine).toBeGreaterThan(10);
		expect(b.race.state()).toMatchObject({ phase: "racing", theirs: aDone.mine, theirBuoy: 5 });

		// B, slower, follows.
		for (const m of marksOf(course)) through(b, m, both, clock);
		const bDone = b.race.state();
		expect(bDone).toMatchObject({ phase: "finished", winner: "them", mine: expect.any(Number) as unknown, theirs: aDone.mine, ended: "finish" });
		expect(bDone.mine!).toBeGreaterThan(aDone.mine!);
		expect(a.race.state()).toMatchObject({ phase: "finished", winner: "me", mine: aDone.mine, theirs: bDone.mine, ended: "finish" });
		expect(a.player.sent.map((m) => m.t)).toEqual(["race:challenge", "race:start", "race:gate", "race:gate", "race:gate", "race:gate", "race:finish"]);
		expect(a.player.sent.every((m) => m.to === "b" && m.from === "a")).toBe(true);

		// The finish stays up a while, then the course goes.
		tickAll(both, SHOW + 200, clock);
		expect(a.race.state()).toMatchObject({ phase: "idle", ended: null, mine: null, legs: 0 });
		expect(b.race.state().phase).toBe("idle");
		expect(a.meshes).toHaveLength(0);
		expect(b.meshes).toHaveLength(0);
	});

	it("passes every buoy a fast move goes through, even several in one frame, but not on a jump", () => {
		const { a, b, both, clock } = agreed();
		const course = a.race.debug().course!;
		tickAll(both, LEAD + 100, clock);
		const [m0, m1] = course.buoys as [Mark, Mark];
		// A jump far across the course (being put back somewhere) passes nothing.
		Object.assign(a.player.at, { x: m0.x - Math.cos(m0.a) * JUMP * 0.6, z: m0.z - Math.sin(m0.a) * JUMP * 0.6 });
		tickAll(both, 100, clock);
		Object.assign(a.player.at, { x: m1.x + Math.cos(m1.a) * 1, z: m1.z + Math.sin(m1.a) * 1 });
		tickAll(both, 100, clock);
		expect(a.race.state().nextBuoy).toBe(0);
		// Two marks close enough together are both taken in one frame, in order.
		const close: Course = {
			buoys: [
				{ x: 5, z: 0, a: 0 },
				{ x: 9, z: 0, a: 0 },
			],
			finish: { x: 30, z: 0, a: 0 },
		};
		const net = network();
		const c = net.join("c");
		const d = net.join("d");
		c.race.challenge("d");
		d.race.answer(true);
		// Swap the course the test is given for a short one, in both: as if it had been laid so.
		Object.assign(c.race.debug().course!, close);
		Object.assign(d.race.debug().course!, close);
		tickAll([c, d], LEAD + 100, net.clock);
		Object.assign(c.player.at, { x: 2, z: 0.5 });
		tickAll([c, d], 100, net.clock);
		Object.assign(c.player.at, { x: 11, z: -0.5 });
		tickAll([c, d], 100, net.clock);
		expect(c.race.state().nextBuoy).toBe(2);
		expect(d.race.state().theirBuoy).toBe(2);
		expect(b.race.state().theirBuoy).toBe(0);
	});

	it("ends at once when the challenge is declined", () => {
		const { clock, join } = network();
		const a = join("a");
		const b = join("b", 1, 1);
		a.race.challenge("b");
		expect(b.race.answer(false)).toBe(true);
		expect(b.race.state()).toMatchObject({ phase: "idle", ended: "declined", by: "me" });
		expect(a.race.state()).toMatchObject({ phase: "idle", ended: "declined", by: "them", other: null });
		// The word stays a few seconds, then goes.
		tickAll([a, b], NOTE + 200, clock);
		expect(a.race.state()).toMatchObject({ ended: null, by: null });
		expect(a.meshes).toHaveLength(0);
	});

	it("lapses in both games when nobody answers in twenty seconds", () => {
		const { clock, join } = network();
		const a = join("a");
		const b = join("b", 1, 1);
		a.race.challenge("b");
		tickAll([a, b], LAPSE - 200, clock);
		expect(a.race.state().phase).toBe("challenged");
		tickAll([a, b], 400, clock);
		expect(a.race.state()).toMatchObject({ phase: "idle", ended: "lapsed", by: "them" });
		expect(b.race.state()).toMatchObject({ phase: "idle", ended: "lapsed", by: "me" });
		expect(b.race.answer(true)).toBe(false);
	});

	it("tells somebody whose yes came too late, so that they do not wait for a start", () => {
		const { clock, join } = network();
		const a = join("a");
		const b = join("b", 1, 1);
		a.race.challenge("b");
		// A's challenge lapses a moment before B's does (B heard it a moment later), and B says yes in that moment.
		tickAll([a], LAPSE + 100, clock);
		expect(a.race.state().phase).toBe("idle");
		b.race.answer(true);
		expect(b.race.state()).toMatchObject({ phase: "idle", ended: "withdrawn", by: "them" });
		// Had that word been lost, B would give up waiting for the start on its own.
		const net = network();
		const c = net.join("c");
		const d = net.join("d", 1, 1);
		c.race.challenge("d");
		c.race.dispose();
		d.race.answer(true);
		expect(d.race.state().phase).toBe("accepted");
		tickAll([d], START_WAIT + 200, net.clock);
		expect(d.race.state()).toMatchObject({ phase: "idle", ended: "lapsed" });
	});

	it("can be called off before it starts by either", () => {
		const { join } = network();
		const a = join("a");
		const b = join("b", 1, 1);
		a.race.challenge("b");
		expect(a.race.quit()).toBe(true);
		expect(a.race.state()).toMatchObject({ phase: "idle", ended: "withdrawn", by: "me" });
		expect(b.race.state()).toMatchObject({ phase: "idle", ended: "withdrawn", by: "them" });
		expect(a.race.quit()).toBe(false);
	});

	it("goes to whoever did not give up", () => {
		const { a, b, both, clock } = agreed();
		tickAll(both, LEAD + 500, clock);
		through(a, a.race.debug().course!.buoys[0]!, both, clock);
		expect(b.race.quit()).toBe(true);
		expect(b.race.state()).toMatchObject({ phase: "finished", winner: "them", ended: "quit", by: "me", mine: null });
		expect(a.race.state()).toMatchObject({ phase: "finished", winner: "me", ended: "quit", by: "them", theirs: null });
		// Quitting a finished race puts it away.
		expect(a.race.quit()).toBe(true);
		expect(a.race.state().phase).toBe("idle");
		expect(a.meshes).toHaveLength(0);
	});

	it("is given up by a racer who leaves the network, during the count or the race", () => {
		const one = agreed();
		tickAll(one.both, 1000, one.clock);
		one.leave("b");
		expect(one.a.race.state()).toMatchObject({ phase: "finished", winner: "me", ended: "left", by: "them" });
		const two = agreed();
		tickAll(two.both, LEAD + 1000, two.clock);
		two.leave("a");
		expect(two.b.race.state()).toMatchObject({ phase: "finished", winner: "me", ended: "left" });
		// And a challenge to somebody who leaves is gone with them.
		const net = network();
		const c = net.join("c");
		net.join("d", 1, 1);
		c.race.challenge("d");
		net.leave("d");
		expect(c.race.state()).toMatchObject({ phase: "idle", ended: "left", by: "them" });
	});

	it("is won by the one who finished when the other never does", () => {
		const { a, both, clock } = agreed();
		tickAll(both, LEAD + 100, clock);
		for (const m of marksOf(a.race.debug().course!)) through(a, m, both, clock);
		expect(a.race.state()).toMatchObject({ phase: "finished", winner: null });
		tickAll([a], WAIT_FINISH + 200, clock);
		expect(a.race.state()).toMatchObject({ phase: "finished", winner: "me", ended: "lapsed", by: "them" });
	});
});

describe("who can be challenged, and when", () => {
	it("only somebody on the network, near enough, and not ourselves, and not while busy", () => {
		const { join } = network();
		const a = join("a");
		join("far", REACH + 1, 0);
		join("b", 1, 1);
		expect(a.race.challenge("nobody")).toBe(false);
		expect(a.race.challenge("far")).toBe(false);
		expect(a.race.challenge("a")).toBe(false);
		expect(a.race.challenge("b")).toBe(true);
		expect(a.race.challenge("b")).toBe(false);
	});

	it("not when this player is off the network", () => {
		const { join } = network();
		const a = join("a");
		join("b", 1, 1);
		a.player.at.id = null;
		expect(a.race.challenge("b")).toBe(false);
	});

	it("turns down a challenge that comes while busy", () => {
		const { a, b, both, clock, join } = agreed();
		const c = join("c", 2, 2);
		tickAll([...both, c], LEAD + 100, clock);
		expect(c.race.challenge("a")).toBe(true);
		expect(c.race.state()).toMatchObject({ phase: "idle", ended: "declined", by: "them" });
		expect(a.race.state()).toMatchObject({ phase: "racing", other: { id: "b" } });
		expect(b.race.state().phase).toBe("racing");
	});

	it("settles two challenges that cross: the one from the id that sorts first stands", () => {
		const { join } = network();
		const a = join("a");
		const b = join("b", 1, 1);
		// B's challenge goes out before A's comes in: as if they crossed on the wire.
		const posted = a.net.post.bind(a.net);
		const held: [string, object][] = [];
		(a.net as { post: unknown }).post = (type: string, body: object) => (held.push([type, body]), true);
		a.race.challenge("b");
		b.race.challenge("a");
		(a.net as { post: unknown }).post = posted;
		for (const [type, body] of held) a.net.post(type as "race:challenge", body as never);
		expect(b.race.state()).toMatchObject({ phase: "challenged", offer: "in", other: { id: "a" } });
		expect(a.race.state()).toMatchObject({ phase: "challenged", offer: "out", other: { id: "b" } });
		expect(b.race.debug().course).toEqual(a.race.debug().course);
	});
});

describe("two machines whose clocks disagree", () => {
	for (const ahead of [5000, -5000, 3_600_000]) {
		it(`count down together and agree on both times with one clock ${ahead / 1000} s ahead of the other`, () => {
			const { clock, join } = network();
			const a = join("a", 0, 0);
			const b = join("b", 3, 2, ahead);
			const both = [a, b];
			expect(a.race.challenge("b")).toBe(true);
			expect(b.race.answer(true)).toBe(true);
			// The same count on both, to the millisecond, whatever each clock says the time is.
			expect(a.race.state()).toMatchObject({ phase: "countdown", countdown: LEAD / 1000 });
			expect(b.race.state()).toMatchObject({ phase: "countdown", countdown: LEAD / 1000 });
			expect(b.race.debug().start! - a.race.debug().start!).toBe(ahead);
			tickAll(both, LEAD - 100, clock);
			expect([a.race.state().phase, b.race.state().phase]).toEqual(["countdown", "countdown"]);
			tickAll(both, 100, clock);
			expect([a.race.state().phase, b.race.state().phase]).toEqual(["racing", "racing"]);

			const course = a.race.debug().course!;
			for (const m of marksOf(course)) through(a, m, both, clock);
			const aTime = a.race.state().mine!;
			expect(aTime).toBeGreaterThan(5);
			// B is told how long A took, not when A finished: the same number in both games.
			expect(b.race.state()).toMatchObject({ theirs: aTime, theirBuoy: 5 });
			for (const m of marksOf(course)) through(b, m, both, clock);
			const bTime = b.race.state().mine!;
			expect(bTime).toBeGreaterThan(aTime);
			expect(a.race.state()).toMatchObject({ winner: "me", mine: aTime, theirs: bTime });
			expect(b.race.state()).toMatchObject({ winner: "them", mine: bTime, theirs: aTime });
			// Nothing that was said is a time of day.
			for (const m of [...a.player.sent, ...b.player.sent]) for (const v of Object.values(m)) if (typeof v === "number") expect(Math.abs(v)).toBeLessThan(1e11);
		});
	}

	it("start at the same moment across a slow network: half of there-and-back is taken off the lead", () => {
		const { clock, join } = network();
		const a = join("a", 0, 0);
		const b = join("b", 3, 2, 5000);
		expect(a.race.challenge("b")).toBe(true);
		// Each word takes 200 ms to cross: it is held, the clocks move on, and then it is delivered.
		const later = (p: Player, ms: number, act: () => void) => {
			const post = p.net.post.bind(p.net);
			const held: [string, object][] = [];
			(p.net as { post: unknown }).post = (type: string, body: object) => (held.push([type, body]), true);
			act();
			(p.net as { post: unknown }).post = post;
			clock.t += ms;
			return () => held.forEach(([type, body]) => p.net.post(type as "race:answer", body as never));
		};
		const answer = later(b, 200, () => b.race.answer(true));
		const start = later(a, 200, answer);
		start();
		// A's start is three seconds from when A heard yes; B's is the same moment, said on B's own clock.
		expect(a.race.debug().start).toBe(clock.t - 200 + LEAD);
		expect(b.race.debug().start! - 5000).toBe(a.race.debug().start);
		expect(b.race.state().countdown).toBeCloseTo(a.race.state().countdown!, 6);
	});

	it("will not have a time that could not be: a finish claimed far quicker or slower than the race has run", () => {
		const { a, b, both, clock } = agreed();
		// Twenty seconds into the race.
		tickAll(both, LEAD + 20_000, clock);
		const course = a.race.debug().course!;
		for (const [n] of course.buoys.entries()) b.net.post("race:gate", { to: "a", n, took: 100 + n });
		expect(a.race.state().theirBuoy).toBe(course.buoys.length);
		b.net.post("race:finish", { to: "a", took: 1 });
		b.net.post("race:finish", { to: "a", took: 3_600_000 });
		expect(a.race.state()).toMatchObject({ theirs: null, winner: null });
		b.net.post("race:finish", { to: "a", took: 19_850 });
		expect(a.race.state().theirs).toBe(19.85);
	});
});

describe("what a race will not take", () => {
	it("anything for somebody else, from somebody it is not racing, or out of turn", () => {
		const { a, b, both, clock, join } = agreed();
		const c = join("c", 2, 2);
		tickAll([...both, c], LEAD + 100, clock);
		const start = a.race.debug().start!;
		// Things C says to B, or to A as though they were B's.
		c.net.post("race:quit", { to: "b" });
		c.net.post("race:quit", { to: "a" });
		c.net.post("race:finish", { to: "a", took: 1000 });
		// Things B says out of turn: a buoy skipped, a finish before the buoys.
		b.net.post("race:gate", { to: "a", n: 2, took: 1000 });
		b.net.post("race:finish", { to: "a", took: 2000 });
		// Things B says to somebody else.
		b.net.post("race:quit", { to: "c" });
		expect(a.race.state()).toMatchObject({ phase: "racing", theirBuoy: 0, theirs: null, winner: null });
		expect(c.race.state().phase).toBe("idle");
	});

	it("a challenge whose course no game would lay", () => {
		const { join } = network();
		const a = join("a");
		const b = join("b", 1, 1);
		b.net.post("race:challenge", { to: "a", seed: 1, course: { buoys: [{ x: 500, z: 0, a: 0 }], finish: { x: 515, z: 0, a: 0 } } });
		b.net.post("race:challenge", { to: "a", seed: 1, course: { buoys: [{ x: 10, z: 0, a: 0 }], finish: { x: 12, z: 0, a: 0 } } });
		expect(a.race.state().phase).toBe("idle");
	});

	it("leaves the net alone once disposed", () => {
		const { join } = network();
		const a = join("a");
		const b = join("b", 1, 1);
		a.race.dispose();
		b.race.challenge("a");
		expect(a.race.state().phase).toBe("idle");
		expect(a.meshes).toHaveLength(0);
	});
});

describe("the course on the water", () => {
	it("is drawn for the race only, and slides with the world", () => {
		const { a, b, both, clock } = agreed();
		const course = b.race.debug().course!;
		expect(b.meshes).toHaveLength(course.buoys.length + 1);
		const first = course.buoys[0]!;
		expect(b.race.debug().marks[0]).toMatchObject({ x: first.x, z: first.z, look: "next" });
		b.race.shift(4, -2);
		expect(b.race.debug().marks[0]).toMatchObject({ x: first.x - 4, z: first.z + 2 });
		expect(b.race.debug().marks[4]).toMatchObject({ x: course.finish.x - 4, z: course.finish.z + 2 });
		// The player's own place is in the world's frame, whatever the drift.
		tickAll(both, LEAD + 100, clock);
		through(b, first, both, clock);
		expect(b.race.state()).toMatchObject({ nextBuoy: 1, colour: [1, 0.8, 0.08] });
		expect(b.race.debug().marks.map((m) => m.look)).toEqual(["passed", "next", "ahead", "ahead", "ahead"]);
		b.race.dispose();
		expect(b.meshes).toHaveLength(0);
		a.race.quit();
		a.race.quit();
		expect(a.meshes).toHaveLength(0);
	});
});

describe("a course on open water", () => {
	it("is turned down where a leg or a gate crosses land, and taken where it does not", async () => {
		const { courseFrom, onWater } = await import("@/game/race");
		const start = { x: 0, z: 0 };
		const ahead = courseFrom({ ...start, heading: 0 }, 42);
		expect(onWater(ahead, start, () => false)).toBe(true);
		// An island across the way ahead.
		const island = (x: number, z: number) => Math.hypot(x - 14, z) < 4;
		expect(onWater(ahead, start, island)).toBe(false);
		// Laid the other way, it is clear of it.
		expect(onWater(courseFrom({ ...start, heading: Math.PI }, 42), start, island)).toBe(true);
	});
});

describe("rubber banding", () => {
	it("measures how far along a course a racer is, in legs", () => {
		const course = courseFrom({ x: 0, z: 0, heading: 0 }, 42);
		const [b0, b1] = course.buoys;
		expect(progressOf(course, 0, b0!)).toBeCloseTo(1);
		expect(progressOf(course, 1, b0!)).toBeCloseTo(1);
		expect(progressOf(course, 1, b1!)).toBeCloseTo(2);
		expect(progressOf(course, 1, { x: (b0!.x + b1!.x) / 2, z: (b0!.z + b1!.z) / 2 })).toBeCloseTo(1.5);
		// Never less than the marks passed, and every leg once over the line.
		expect(progressOf(course, 2, { x: 9999, z: 9999 })).toBe(2);
		expect(progressOf(course, course.buoys.length + 1, { x: 0, z: 0 })).toBe(course.buoys.length + 1);
	});

	it("gives whoever is behind a little more way, the leader a little less, and nothing to two side by side", () => {
		expect(bandOf(2, [2.05])).toBe(1);
		expect(bandOf(2.05, [2])).toBe(1);
		expect(bandOf(1, [1.8])).toBeGreaterThan(1);
		expect(bandOf(1.8, [1])).toBeLessThan(1);
		// More the further behind, up to the most there is.
		expect(bandOf(1, [1.6])).toBeLessThan(bandOf(1, [2]));
		expect(bandOf(0, [5])).toBeCloseTo(1 + BAND.boost);
		expect(bandOf(5, [0])).toBeCloseTo(1 - BAND.drag);
		// Behind the leader of many: the one in between is given way, as the last is.
		expect(bandOf(2, [1, 3.5])).toBeCloseTo(1 + BAND.boost);
		expect(bandOf(1, [])).toBe(1);
	});

	it("is kept to a few percent either way", () => {
		for (let mine = 0; mine <= 6; mine += 0.25)
			for (let theirs = 0; theirs <= 6; theirs += 0.25) {
				const band = bandOf(mine, [theirs]);
				expect(band).toBeLessThanOrEqual(1 + BAND.boost + 1e-9);
				expect(band).toBeGreaterThanOrEqual(1 - BAND.drag - 1e-9);
			}
		expect(BAND.boost).toBeLessThanOrEqual(0.1);
		expect(BAND.drag).toBeLessThanOrEqual(0.05);
	});

	it("works only while the race is run, for the one behind and the one ahead", () => {
		const { clock, a, b, both } = agreed();
		expect(a.race.band()).toBe(1);
		tickAll(both, LEAD + 200, clock);
		expect(a.race.state().phase).toBe("racing");
		const course = a.race.debug().course!;
		// B through the first two buoys; A still at the start.
		for (const mark of course.buoys.slice(0, 2)) through(b, mark, both, clock, 200);
		expect(a.race.state().theirBuoy).toBe(2);
		expect(a.race.band()).toBeGreaterThan(1);
		expect(b.race.band()).toBeLessThan(1);
		b.race.quit();
		tickAll(both, 200, clock);
		expect(a.race.band()).toBe(1);
	});
});
