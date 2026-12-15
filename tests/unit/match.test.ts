import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { AIR, ARENA, airCourseFrom, boardFor, type Contestant, createMatch, HIT_EVERY, LEAD, LENGTHS, LOOSE, type Match, type MatchNet, passedAir, play, scoreText, standings, struck, TAG_BACK, TAG_REACH } from "@/game/match";
import { type MatchMessage, readMatch } from "@/game/net";
import { courseFrom } from "@/game/race";
import { stamp } from "../../scripts/net/policy.mjs";
import type { TessellateScene } from "@/lab/tessellate/scene";

const at = { x: 0, z: 0, heading: 0 };
const p = (id: string, x: number, z: number, y = 0) => ({ id, x, y, z });

describe("the games friends play", () => {
	it("lays an air race's course longer than the sea's, every gate up in the sky, the same for a seed", () => {
		const sea = courseFrom(at, 7, 5);
		const air = airCourseFrom(at, 7, 5);
		expect(air).toEqual(airCourseFrom(at, 7, 5));
		expect(air.buoys).toHaveLength(5);
		for (const mark of [...air.buoys, air.finish]) {
			expect(mark.y).toBeGreaterThanOrEqual(AIR.low);
			expect(mark.y).toBeLessThanOrEqual(AIR.high);
		}
		const far = (c: typeof sea) => Math.hypot(c.finish.x, c.finish.z);
		expect(far(air)).toBeCloseTo(far(sea) * AIR.stretch, 1);
	});

	it("counts a gate in the sky only when flown through at its height", () => {
		const mark = { x: 10, z: 0, a: 0, y: 6 };
		expect(passedAir(mark, p("a", 9, 0, 6), p("a", 11, 0, 6))).toBe(true);
		expect(passedAir(mark, p("a", 9, 2, 7), p("a", 11, 2, 7.5))).toBe(true);
		expect(passedAir(mark, p("a", 9, 0, 0), p("a", 11, 0, 0))).toBe(false);
		expect(passedAir(mark, p("a", 9, AIR.width, 6), p("a", 11, AIR.width, 6))).toBe(false);
	});

	it("makes whoever touches it in tag it, with no tagging straight back, and times it", () => {
		const board = boardFor("tag", ["a", "b"], at, 1);
		board.it = "a";
		play(board, [p("a", 0, 0), p("b", 5, 0)], 1, 0);
		expect(board.it).toBe("a");
		expect(board.scores.a).toBeCloseTo(1);
		play(board, [p("a", 0, 0), p("b", TAG_REACH * 0.8, 0)], 0.1, 1000);
		expect(board.it).toBe("b");
		play(board, [p("a", 0, 0), p("b", 0.2, 0)], 0.1, 1000 + TAG_BACK / 2);
		expect(board.it).toBe("b");
		play(board, [p("a", 0, 0), p("b", 0.2, 0)], 0.1, 1000 + TAG_BACK + 1);
		expect(board.it).toBe("a");
	});

	it("does not let a flyer tag, or be tagged, from up in the air", () => {
		const board = boardFor("tag", ["a", "b"], at, 1);
		board.it = "a";
		play(board, [p("a", 0, 0, 5), p("b", 0.3, 0)], 0.1, 0);
		expect(board.it).toBe("a");
	});

	it("scores the ring only to whoever holds it alone", () => {
		const board = boardFor("hill", ["a", "b"], at, 1);
		play(board, [p("a", 0, 0), p("b", ARENA, 0)], 2, 0);
		expect(board.scores).toEqual({ a: 2, b: 0 });
		play(board, [p("a", 0, 0), p("b", 0.5, 0)], 2, 0);
		expect(board.scores).toEqual({ a: 2, b: 0 });
	});

	it("lets the buoy be taken, kept, stolen at close quarters and knocked loose by a soaking", () => {
		const board = boardFor("buoy", ["a", "b"], { x: 0, z: 0 }, 1);
		play(board, [p("a", 0.2, 0), p("b", 8, 0)], 0.1, 0);
		expect(board.holder).toBe("a");
		play(board, [p("a", 3, 0), p("b", 8, 0)], 1, 500);
		expect(board.buoy).toEqual({ x: 3, z: 0 });
		play(board, [p("a", 3, 0), p("b", 3.5, 0)], 0.1, 5000);
		expect(board.holder).toBe("b");
		// The one who lost it cannot snatch it straight back.
		play(board, [p("a", 3.5, 0), p("b", 3.5, 0)], 0.1, 5000 + LOOSE - 300);
		expect(board.holder).toBe("b");
		expect(struck(board, "a", "b", { dx: 1, dz: 0 }, 9000)).toBe(true);
		expect(board.holder).toBe(null);
		expect(board.buoy.x).toBeGreaterThan(3.5);
	});

	it("counts hits in a sea fight no oftener than a hose can, and never one's own", () => {
		const board = boardFor("fight", ["a", "b"], at, 1);
		expect(struck(board, "a", "b", { dx: 0, dz: 1 }, 0)).toBe(true);
		expect(struck(board, "a", "b", { dx: 0, dz: 1 }, HIT_EVERY / 2)).toBe(false);
		expect(struck(board, "a", "b", { dx: 0, dz: 1 }, HIT_EVERY + 1)).toBe(true);
		expect(struck(board, "a", "a", { dx: 0, dz: 1 }, 5000)).toBe(false);
		expect(struck(board, "a", "stranger", { dx: 0, dz: 1 }, 5000)).toBe(false);
		expect(board.scores).toEqual({ a: 2, b: 0 });
	});

	it("puts the best first, by the game's own measure, ties sharing a place", () => {
		expect(
			standings("race", [
				["a", 40],
				["b", 31],
				["c", 999_999],
			]).map((r) => r.id),
		).toEqual(["b", "a", "c"]);
		expect(
			standings("fight", [
				["a", 3],
				["b", 5],
				["c", 3],
			]).map((r) => [r.id, r.place]),
		).toEqual([
			["b", 1],
			["a", 2],
			["c", 2],
		]);
		expect(
			standings("tag", [
				["a", 50],
				["b", 20],
			])[0]!.id,
		).toBe("b");
		expect(scoreText("fight", 1)).toBe("1 hit");
		expect(scoreText("hill", 75)).toBe("1:15");
		expect(scoreText("air", 41.26)).toBe("41.3 s");
	});
});

describe("the games' messages off the wire", () => {
	const base = { from: "aaaa1111", game: "aaaa1111-x1" };
	it("takes a well-formed opening, start, score and soaking", () => {
		expect(readMatch({ ...base, t: "match:open", to: "all", mode: "air", length: 2, seed: 99, at: { x: 1, z: 2, heading: 0.5 }, name: "Ann" })).toMatchObject({ mode: "air", length: 2 });
		expect(readMatch({ ...base, t: "match:start", to: "all", in: 3000, players: [{ id: "aaaa1111", name: "Ann" }] })).toMatchObject({ in: 3000 });
		expect(readMatch({ ...base, t: "match:state", to: "all", left: 1000, scores: [["aaaa1111", 3]], buoy: { x: 1, z: 1 } })).toMatchObject({ buoy: { x: 1, z: 1 } });
		expect(readMatch({ ...base, t: "match:hit", to: "bbbb2222", kind: "jet", dx: 0.5, dz: -0.2 })).toMatchObject({ kind: "jet" });
	});
	it("refuses what is not one of the games, too many players, a wild shove or a broken score", () => {
		expect(readMatch({ ...base, t: "match:open", to: "all", mode: "joust", length: 1, seed: 1, at: { x: 0, z: 0, heading: 0 } })).toBe(null);
		expect(readMatch({ ...base, t: "match:start", to: "all", in: 3000, players: Array.from({ length: 9 }, (_, n) => ({ id: `p${n}xxxxx`, name: "x" })) })).toBe(null);
		expect(readMatch({ ...base, t: "match:hit", to: "bbbb2222", kind: "jet", dx: 500, dz: 0 })).toBe(null);
		expect(readMatch({ ...base, t: "match:hit", to: "bbbb2222", kind: "torpedo", dx: 0, dz: 0 })).toBe(null);
		expect(readMatch({ ...base, t: "match:state", to: "all", left: 10, scores: [["aaaa1111", "lots"]] })).toBe(null);
		expect(readMatch({ ...base, t: "match:end", to: "bbbb2222", scores: [] })).toBe(null);
	});
});

/** Three players on a relay in a test: what one posts reaches the others as it would off the wire. */
const lan = () => {
	const clock = { t: 1_700_000_000_000 };
	const players = new Map<string, { at: Contestant; hear: ((m: MatchMessage) => void)[]; hits: string[] }>();
	const meshes: THREE.Object3D[] = [];
	const scene = {
		shader: () => ({ dispose() {} }) as unknown as THREE.Material,
		adopt: <T extends THREE.Object3D>(mesh: T) => (meshes.push(mesh), mesh),
		drop: (mesh: THREE.Object3D) => void meshes.splice(meshes.indexOf(mesh), 1),
	} as unknown as TessellateScene;
	const join = (id: string, x = 0, z = 0) => {
		const player = { at: { id, name: id.toUpperCase(), x, y: 0, z, heading: 0 } as Contestant, hear: [] as ((m: MatchMessage) => void)[], hits: [] as string[] };
		players.set(id, player);
		const net = {
			post(type: string, body: object) {
				// As the relay passes it on (scripts/net/policy.mjs): marked as from the page that sent it.
				const stamped = stamp(id, JSON.stringify({ ...body, t: type, from: id }));
				if (!stamped) return false;
				const wire = JSON.parse(stamped) as Record<string, unknown>;
				for (const [other, p] of players) {
					if (other === id) continue;
					const m = readMatch(wire);
					if (m) for (const fn of [...p.hear]) fn(m);
				}
				return true;
			},
			on(event: string, fn: (m: MatchMessage) => void) {
				if (event === "match") player.hear.push(fn);
				return () => {};
			},
			peers: () => [...players.entries()].filter(([other]) => other !== id).map(([, p]) => ({ id: p.at.id!, name: p.at.name, x: p.at.x, y: p.at.y, z: p.at.z, playing: true })),
		} as unknown as MatchNet;
		const match = createMatch(scene, net, () => player.at, { now: () => clock.t, hit: (kind, from) => void player.hits.push(`${kind}:${from}`) });
		return { match, player };
	};
	const run = (all: { match: Match }[], seconds: number, step = 0.05) => {
		for (let k = 0; k < seconds / step; k++) {
			clock.t += step * 1000;
			for (const one of all) one.match.tick(clock.t / 1000, step);
		}
	};
	return { join, run, meshes };
};

describe("a game between three", () => {
	it("is opened, joined by two, started, and fought out to the end with the host keeping the score", () => {
		const net = lan();
		const [ann, bob, cat] = [net.join("annaaaa1"), net.join("bobbbbb2", 2, 0), net.join("catcccc3", -2, 1)];
		ann.match.open("fight", 0);
		expect(bob.match.state().invites[0]?.mode).toBe("fight");
		bob.match.join(bob.match.state().invites[0]!.id);
		cat.match.join(cat.match.state().invites[0]!.id);
		expect(ann.match.state().players.map((p) => p.id)).toEqual(["annaaaa1", "bobbbbb2", "catcccc3"]);
		ann.match.start();
		net.run([ann, bob, cat], 0.5);
		expect(bob.match.state().phase).toBe("countdown");
		net.run([ann, bob, cat], 3);
		expect(cat.match.state().phase).toBe("playing");
		expect(bob.match.targets()).toEqual(["annaaaa1", "catcccc3"]);
		// Bob soaks Cat twice, a hose's breath apart; Cat feels it, and the host counts it.
		bob.match.soaked("catcccc3", "jet", { dx: 1, dz: 0 });
		net.run([ann, bob, cat], 1);
		bob.match.soaked("catcccc3", "jet", { dx: 1, dz: 0 });
		net.run([ann, bob, cat], 1);
		expect(ann.match.state().table[0]).toMatchObject({ id: "bobbbbb2", value: 2 });
		expect(cat.match.state().table[0]?.id).toBe("bobbbbb2");
		expect(cat.player.hits).toEqual(["jet:BOBBBBB2", "jet:BOBBBBB2"]);
		expect(ann.player.hits).toEqual([]);
		net.run([ann, bob, cat], LENGTHS[0].seconds);
		for (const one of [ann, bob, cat]) expect(one.match.state()).toMatchObject({ phase: "over", ended: "done" });
		expect(bob.match.state().table[0]).toMatchObject({ id: "bobbbbb2", place: 1 });
	});

	it("races an air course: each is timed home, and the last in ends it", () => {
		const net = lan();
		const [ann, bob] = [net.join("annaaaa1"), net.join("bobbbbb2", 1, 0)];
		ann.match.open("air", 0);
		bob.match.join(bob.match.state().invites[0]!.id);
		ann.match.start();
		net.run([ann, bob], LEAD / 1000 + 0.2);
		const course = ann.match.debug().course!;
		expect(bob.match.debug().course).toEqual(course);
		// Each flies the gates in turn, at each gate's height, straight through it.
		const fly = (who: typeof ann, gap: number) => {
			for (const mark of [...course.buoys, course.finish]) {
				const [c, s] = [Math.cos(mark.a), Math.sin(mark.a)];
				Object.assign(who.player.at, { x: mark.x - c, z: mark.z - s, y: mark.y });
				net.run([ann, bob], gap);
				Object.assign(who.player.at, { x: mark.x + c, z: mark.z + s, y: mark.y });
				net.run([ann, bob], 0.1);
			}
		};
		fly(bob, 0.3);
		expect(bob.match.state().next).toBe(course.buoys.length + 1);
		expect(ann.match.state().phase).toBe("playing");
		fly(ann, 0.5);
		net.run([ann, bob], 0.5);
		for (const one of [ann, bob]) expect(one.match.state().phase).toBe("over");
		expect(ann.match.state().table.map((r) => r.id)).toEqual(["bobbbbb2", "annaaaa1"]);
	});

	it("rubber-bands an air race: whoever trails is given a little more way, the leader a little less, and a timed game none", () => {
		const net = lan();
		const [ann, bob] = [net.join("annaaaa1"), net.join("bobbbbb2", 1, 0)];
		ann.match.open("air", 0);
		bob.match.join(bob.match.state().invites[0]!.id);
		expect(ann.match.band()).toBe(1);
		ann.match.start();
		net.run([ann, bob], LEAD / 1000 + 0.2);
		const course = ann.match.debug().course!;
		// Bob flies the first two gates; Ann waits at the start.
		for (const mark of course.buoys.slice(0, 2)) {
			const [c, s] = [Math.cos(mark.a), Math.sin(mark.a)];
			Object.assign(bob.player.at, { x: mark.x - c, z: mark.z - s, y: mark.y });
			net.run([ann, bob], 0.2);
			Object.assign(bob.player.at, { x: mark.x + c, z: mark.z + s, y: mark.y });
			net.run([ann, bob], 0.1);
		}
		expect(bob.match.state().next).toBe(2);
		expect(ann.match.band()).toBeGreaterThan(1);
		expect(ann.match.band()).toBeLessThanOrEqual(1.08 + 1e-9);
		expect(bob.match.band()).toBeLessThan(1);
		expect(bob.match.band()).toBeGreaterThanOrEqual(0.97 - 1e-9);

		const fight = lan();
		const [cat, dan] = [fight.join("catcccc3"), fight.join("danddd44", 1, 0)];
		cat.match.open("fight", 0);
		dan.match.join(dan.match.state().invites[0]!.id);
		cat.match.start();
		fight.run([cat, dan], LEAD / 1000 + 0.2);
		Object.assign(dan.player.at, { x: 50, z: 50 });
		expect(cat.match.band()).toBe(1);
	});

	it("ends for everyone when the host calls it off, and is not joined from out of reach", () => {
		const net = lan();
		const [ann, bob, far] = [net.join("annaaaa1"), net.join("bobbbbb2", 1, 0), net.join("farffff9", 500, 0)];
		ann.match.open("tag");
		expect(far.match.state().invites).toEqual([]);
		bob.match.join(bob.match.state().invites[0]!.id);
		ann.match.leave();
		expect(bob.match.state()).toMatchObject({ phase: "idle", ended: "host" });
		expect(net.meshes.length).toBe(0);
	});
});
