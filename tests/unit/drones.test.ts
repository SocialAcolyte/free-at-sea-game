import { describe, expect, it } from "vitest";
import { BLOCK, type Cell, DECK_Y, FREE, RISE } from "@/game/blocks";
import { bedStorey, createFleet, type Dock, DRONES, drowned, type Env, HANDLING, type Happened, type Job, KNACKS, middleOf, pickLoad, SQUID, squidRisk } from "@/game/drones";

/** A seabed 4 units down, a cradle under a quay at the origin, full power, broad day, no squid unless asked for. */
const env = (more: Partial<Env> = {}): Env => ({ docks: [{ key: "quay", x: 0, y: -0.8, z: 0 }], supply: { x: 0, y: -0.8, z: 0 }, floor: () => -4, power: 1, night: 0, knacks: {}, rand: () => 0.99, calm: true, ...more });
/** A row of floors on the seabed, starting `off` cells out along x. */
const row = (n: number, off = 16): Cell[] => Array.from({ length: n }, (_, k) => [off + k, bedStorey(-4), 0] as Cell);
const part = { id: "floor", turn: 0, colour: 0, style: 0, pass: false };
/** Steps a fleet until `done` says so or `most` seconds have gone: the seconds it took, and all that happened. */
const run = (fleet: ReturnType<typeof createFleet>, e: Env, done: (all: Happened[]) => boolean, most = 2000) => {
	const all: Happened[] = [];
	let t = 0;
	while (t < most && !done(all)) {
		all.push(...fleet.step(0.1, e));
		t += 0.1;
	}
	return { t, all };
};
const built = (all: Happened[]) => all.filter((h) => h.type === "built").length;

describe("where the drones build", () => {
	it("is every cell wholly under the water, and not the one across the waterline or any above it", () => {
		expect(drowned([0, -3, 0])).toBe(true);
		expect(drowned([0, -2, 0])).toBe(false);
		expect(drowned([0, -1, 0])).toBe(false);
		expect(drowned([0, 0, 0])).toBe(false);
		expect(drowned([0, -40, 0])).toBe(true);
	});
	it("stands the lowest cell clear of the seabed, and within a storey and a bit of it", () => {
		for (const floor of [-0.7, -1.33, -4, -4.01, -4.24, -10.66]) {
			const foot = DECK_Y + bedStorey(floor) * RISE;
			expect(foot - floor, `seabed at ${floor}`).toBeGreaterThanOrEqual(0.2 * RISE - 1e-9);
			expect(foot - floor, `seabed at ${floor}`).toBeLessThan(1.2 * RISE);
		}
	});
	it("gives a cell's middle in the town's frame", () => {
		expect(middleOf([0, 0, 0])).toEqual({ x: BLOCK / 2, y: DECK_Y + RISE / 2, z: BLOCK / 2 });
	});
});

describe("the queue", () => {
	const job = (id: number, x: number, by = -1): Job => ({ id, kind: "put", at: [0, 0, 0], slot: "f", s: 0, part, cost: FREE, x, y: -4, z: 0, by, left: 5 });
	it("takes the nearest first, then whatever is nearest that, as many as are carried", () => {
		const jobs = [job(1, 9), job(2, 2), job(3, 2.5), job(4, 3.5), job(5, 2.2)];
		expect(pickLoad(jobs, { x: 0, y: -4, z: 0 }, 3).map((j) => j.id)).toEqual([2, 5, 3]);
	});
	it("leaves alone what another drone has, and what is far from the first of the trip", () => {
		const jobs = [job(1, 2, 7), job(2, 3), job(3, 3 + DRONES.cluster + 0.5), job(4, 4)];
		expect(pickLoad(jobs, { x: 0, y: -4, z: 0 }, 3).map((j) => j.id)).toEqual([2, 4]);
	});
	it("marks, finds and cancels a job, and gives back what was held for it", () => {
		const fleet = createFleet();
		const cost = { items: [["wood", 3]] as [never, number][] };
		const made = fleet.mark("put", [3, -17, 4], "f", part, cost);
		expect(fleet.jobAt([3, -17, 4], "f")?.id).toBe(made.id);
		expect(fleet.jobAt([3, -17, 4], "c")).toBeNull();
		expect(fleet.counts().queued).toBe(1);
		expect(fleet.cancel(made.id)?.cost).toEqual(cost);
		expect(fleet.counts().queued).toBe(0);
		expect(fleet.cancel(made.id)).toBeNull();
	});
});

describe("a drone at work", () => {
	it("leaves its dock, takes the parts on, builds each in turn and comes home to charge", () => {
		const fleet = createFleet();
		const e = env();
		fleet.step(0.1, e);
		expect(fleet.drones().map((d) => d.state)).toEqual(["docked"]);
		for (const at of row(4)) fleet.mark("put", at, "f", part, FREE);
		const seen = new Set<string>();
		const { all } = run(fleet, e, (so) => {
			for (const d of fleet.drones()) seen.add(d.state);
			return built(so) === 4 && fleet.drones().every((d) => d.state === "docked");
		});
		expect(built(all)).toBe(4);
		expect([...seen].sort()).toEqual(["carry", "docked", "fetch", "home", "load", "work"]);
		expect(fleet.counts()).toMatchObject({ drones: 1, working: 0, queued: 0 });
		// Each part built is the part that was marked, where it was marked.
		expect(
			all
				.filter((h) => h.type === "built")
				.map((h) => (h.type === "built" ? h.job.at[0] : -1))
				.sort((a, b) => a - b),
		).toEqual(row(4).map((at) => at[0]));
	});
	it("never swims through the seabed or out of the water", () => {
		const fleet = createFleet();
		const e = env({ floor: (x) => -4 + 0.5 * Math.sin(x * 3) });
		for (const at of row(6, 30)) fleet.mark("put", at, "f", part, FREE);
		run(fleet, e, (so) => {
			for (const d of fleet.drones()) {
				expect(d.y).toBeLessThanOrEqual(-0.03 + 1e-9);
				expect(d.y).toBeGreaterThanOrEqual(e.floor(d.x, d.z) + 0.05 - 1e-9);
			}
			return built(so) === 6;
		});
	});
	it("hovers where the water is open, and goes over what stands in its way", () => {
		const fleet = createFleet();
		// A block of something a storey and more high on the seabed, right against the work on the side the parts come from.
		const clear = (x: number, y: number, z: number) => !(x > 1 && x < 2 && Math.abs(z) < 1 && y < -3.4);
		const e = env({ clear });
		const job = fleet.mark("put", [16, bedStorey(-4), 0], "f", part, FREE);
		let worked: { x: number; z: number } | null = null;
		const { all } = run(fleet, e, (so) => {
			for (const d of fleet.drones()) {
				if (d.state !== "docked") expect(clear(d.x, d.y, d.z), `at ${d.x}, ${d.y}, ${d.z}`).toBe(true);
				if (d.state === "work") worked = { x: d.x, z: d.z };
			}
			return built(so) === 1;
		});
		expect(built(all)).toBe(1);
		// It worked from one hand of the cell, not from inside the block.
		expect(Math.abs(((worked as { x: number; z: number } | null)?.z ?? 0) - job.z)).toBeGreaterThan(0.1);
	});
	it("goes under a room hung from the top across its way, there and back, never through it", () => {
		const fleet = createFleet();
		// Rooms under a deck, from the top of the sea down to 2.5 units, a wall of them across the way out to the work.
		const clear = (x: number, y: number, z: number) => !(x > 0.5 && x < 1.5 && Math.abs(z) < 3 && y > -2.5);
		const e = env({ clear });
		for (const at of row(3)) fleet.mark("put", at, "f", part, FREE);
		let deepest = 0;
		const { all } = run(fleet, e, (so) => {
			for (const d of fleet.drones()) {
				if (d.state !== "docked") expect(clear(d.x, d.y, d.z), `at ${d.x}, ${d.y}, ${d.z}`).toBe(true);
				if (d.x > 0.5 && d.x < 1.5) deepest = Math.min(deepest, d.y);
			}
			return built(so) === 3 && fleet.drones().every((d) => d.state === "docked");
		});
		expect(built(all)).toBe(3);
		expect(deepest).toBeLessThan(-2.5);
	});
	it("takes a part away when one is marked to come away, with nothing to carry out", () => {
		const fleet = createFleet();
		const e = env();
		fleet.mark("take", [16, bedStorey(-4), 0], "f", part, FREE);
		const states = new Set<string>();
		const { all } = run(fleet, e, (so) => {
			for (const d of fleet.drones()) states.add(d.state);
			return so.some((h) => h.type === "took");
		});
		expect(all.some((h) => h.type === "took")).toBe(true);
		expect(states.has("fetch")).toBe(false);
	});
	it("does not go beyond the reach of its dock, until a dock is built nearer", () => {
		const fleet = createFleet();
		const far: Cell = [Math.round((DRONES.reach + 6) / BLOCK), bedStorey(-4), 0];
		fleet.mark("put", far, "f", part, FREE);
		const near = env();
		expect(fleet.reached(middleOf(far), near.docks)).toBe(false);
		expect(built(run(fleet, near, () => false, 60).all)).toBe(0);
		const dock: Dock = { key: "far", x: middleOf(far).x, y: -0.2, z: 0 };
		const wider = env({ docks: [...near.docks, dock] });
		expect(fleet.reached(middleOf(far), wider.docks)).toBe(true);
		// The one drone lives at the quay: another, housed at the new dock, does it.
		fleet.add();
		fleet.add();
		fleet.add();
		fleet.add();
		expect(built(run(fleet, wider, (so) => built(so) === 1, 600).all)).toBe(1);
	});
	it("houses four to a dock, and lays up what it has no berth for", () => {
		const fleet = createFleet();
		for (let n = 0; n < 5; n++) fleet.add();
		fleet.step(0.1, env());
		expect(fleet.owned).toBe(6);
		expect(fleet.drones().length).toBe(DRONES.berths);
		fleet.step(0.1, env({ docks: [...env().docks, { key: "b", x: 2, y: -0.2, z: 0 }] }));
		expect(fleet.drones().length).toBe(6);
	});
	it("builds faster the more of them there are", () => {
		const time = (drones: number, knacks: Env["knacks"] = {}) => {
			const fleet = createFleet();
			for (let n = 1; n < drones; n++) fleet.add();
			const e = env({ knacks });
			fleet.step(0.1, e);
			for (let z = 0; z < 4; z++) for (const at of row(6)) fleet.mark("put", [at[0], at[1], z], "f", part, FREE);
			return run(fleet, e, (so) => built(so) === 24).t;
		};
		const [one, two, four] = [time(1), time(2), time(4)];
		expect(two).toBeLessThan(one * 0.62);
		expect(four).toBeLessThan(two * 0.65);
		// One drone, a seabed 48 m down: under half a minute a part, all told.
		expect(one / 24).toBeLessThan(30);
		expect(one / 24).toBeGreaterThan(DRONES.work);
		// What is learned tells: a rack and tuned thrusters each save time.
		expect(time(1, { rack: true })).toBeLessThan(one * 0.9);
		expect(time(1, { thrust: true })).toBeLessThan(one * 0.92);
	});
	it("charges slower when the dock is short of power, and limps home flat rather than be lost", () => {
		const fleet = createFleet({ owned: 1, charge: [0.02], jobs: [], wrecks: [], quiet: 0 });
		const e = env({ power: 0 });
		fleet.step(0.1, e);
		fleet.mark("put", [16, bedStorey(-4), 0], "f", part, FREE);
		// Too flat to go out: it waits at the dock, and with no power it is a long wait.
		run(fleet, e, () => false, 20);
		expect(fleet.drones()[0]?.state).toBe("docked");
		expect(fleet.drones()[0]?.charge).toBeLessThan(0.2);
		const { all } = run(fleet, env(), (so) => built(so) === 1, 400);
		expect(built(all)).toBe(1);
	});
});

describe("how a drone flies", () => {
	/**
	 * One drone sent to parts scattered about (so it must turn, climb and dive), watched frame by frame at sixty a
	 * second: the most its way and its turn change in a second, how far it banks, and which way.
	 */
	const fly = (e: Env) => {
		const fleet = createFleet();
		const bed = bedStorey(-4);
		for (const at of [
			[16, bed, 0],
			[17, bed, 2],
			[15, bed, -3],
			[-10, bed, 8],
			[4, bed, -20],
		] as Cell[])
			fleet.mark("put", at, "f", part, FREE);
		const dt = 1 / 60;
		const seen = { accel: 0, turnAccel: 0, turn: 0, bank: 0, intoTurn: 0, against: 0, built: 0 };
		type Frame = { x: number; y: number; z: number; vx: number; vy: number; vz: number; turn: number };
		const last: { was: Frame | null } = { was: null };
		for (let t = 0; t < 400 && seen.built < 5; t += dt) {
			seen.built += built(fleet.step(dt, e));
			const d = fleet.drones()[0];
			if (!d) continue;
			const prev = last.was;
			const [vx, vy, vz]: [number, number, number] = prev ? [(d.x - prev.x) / dt, (d.y - prev.y) / dt, (d.z - prev.z) / dt] : [0, 0, 0];
			if (prev) {
				seen.accel = Math.max(seen.accel, Math.hypot(vx - prev.vx, vy - prev.vy, vz - prev.vz) / dt);
				seen.turnAccel = Math.max(seen.turnAccel, Math.abs(d.turn - prev.turn) / dt);
			}
			seen.turn = Math.max(seen.turn, Math.abs(d.turn));
			seen.bank = Math.max(seen.bank, Math.abs(d.roll));
			// Banked into the turn (the starboard side down turning to starboard), not out of it.
			if (Math.abs(d.turn) > 0.5 && Math.abs(d.roll) > 0.03) seen[Math.sign(d.turn) === Math.sign(d.roll) ? "intoTurn" : "against"]++;
			last.was = { x: d.x, y: d.y, z: d.z, vx, vy, vz, turn: d.turn };
		}
		return seen;
	};
	it("gathers way and eases off, and turns, without a jolt, in open water and round a room in its way", () => {
		const wall = (x: number, y: number, z: number) => !(x > 0.5 && x < 1.5 && Math.abs(z) < 3 && y > -2.5);
		for (const e of [env(), env({ clear: wall })]) {
			const seen = fly(e);
			expect(seen.built).toBe(5);
			// Never more than its thrusters give (a jolt, stopped dead or turned about in a frame, would be tens of units a second, a second).
			expect(seen.accel).toBeLessThan(HANDLING.accel * 1.25);
			expect(seen.turnAccel).toBeLessThanOrEqual(HANDLING.spin + 1e-6);
			expect(seen.turn).toBeLessThanOrEqual(DRONES.turn + 1e-6);
		}
	});
	it("banks into its turns, and no further than it may", () => {
		const seen = fly(env());
		expect(seen.bank).toBeGreaterThan(0.1);
		expect(seen.bank).toBeLessThanOrEqual(HANDLING.bank + 1e-6);
		expect(seen.intoTurn).toBeGreaterThan(30);
		expect(seen.against).toBeLessThan(seen.intoTurn * 0.1);
	});
});

describe("the squid", () => {
	it("is likelier deep, at night and far out; less likely in company and under floodlights", () => {
		const base = { depth: 4, night: 0, far: 2, near: 0, lamps: false };
		const p = squidRisk(base);
		expect(squidRisk({ ...base, depth: 10 })).toBeGreaterThan(p * 1.5);
		expect(squidRisk({ ...base, night: 1 })).toBeCloseTo(p * 2.5, 10);
		expect(squidRisk({ ...base, far: 12 })).toBeGreaterThan(p * 1.5);
		expect(squidRisk({ ...base, near: 2 })).toBeCloseTo(p * 0.36, 10);
		expect(squidRisk({ ...base, lamps: true })).toBeCloseTo(p * KNACKS.lamps, 10);
		// A drone alone on a seabed 48 m down by day, beside the base: one visit in about half an hour of work.
		expect(1 / p / 60).toBeGreaterThan(20);
		expect(1 / p / 60).toBeLessThan(45);
		// The worst there is, a drone alone at night far out and deep: still minutes, not seconds.
		expect(1 / squidRisk({ depth: 12, night: 1, far: 20, near: 0, lamps: false }) / 60).toBeGreaterThan(1.5);
	});
	/** Two drones kept busy on a wide floor, and every roll of the dice a squid's. */
	const busy = (knacks: Env["knacks"] = {}, rolls: () => number = () => 0) => {
		const fleet = createFleet({ owned: 2, charge: [1, 1], jobs: [], wrecks: [], quiet: SQUID.rest });
		const e = env({ calm: false, rand: rolls, knacks });
		for (let z = 0; z < 12; z++) for (const at of row(8)) fleet.mark("put", [at[0], at[1], z], "f", part, FREE);
		return { fleet, e };
	};
	it("comes, inks, takes hold and wrecks a drone; the wreck sinks to the seabed and is brought up as scrap", () => {
		const { fleet, e } = busy();
		const { all } = run(fleet, e, (so) => so.some((h) => h.type === "squid" && h.stage === "wreck"), 400);
		const stages = all.flatMap((h) => (h.type === "squid" ? [h.stage] : []));
		expect(stages).toEqual(["near", "ink", "grab", "wreck"]);
		expect(fleet.owned).toBe(1);
		expect(fleet.wrecks().length).toBe(1);
		// It is told before it happens: the squid is seen a while before it has the drone.
		const at = (stage: string) => all.findIndex((h) => h.type === "squid" && h.stage === stage);
		expect(at("grab")).toBeGreaterThan(at("near"));
		// The last drone is never taken, however the dice fall.
		const after = run(fleet, e, (so) => so.some((h) => h.type === "salvaged"), 900);
		expect(after.all.some((h) => h.type === "squid")).toBe(false);
		expect(after.all.find((h) => h.type === "salvaged")).toMatchObject({ scrap: SQUID.scrap });
		expect(fleet.wrecks().length).toBe(0);
		expect(fleet.owned).toBe(1);
	});
	it("takes no more than one drone at a time, and leaves the sea alone for a while after", () => {
		const fleet = createFleet({ owned: 6, charge: [1, 1, 1, 1, 1, 1], jobs: [], wrecks: [], quiet: SQUID.rest });
		const e = env({ calm: false, rand: () => 0, docks: [...env().docks, { key: "b", x: 1, y: -0.2, z: 0 }] });
		for (let z = 0; z < 30; z++) for (const at of row(10)) fleet.mark("put", [at[0], at[1], z], "f", part, FREE);
		const wrecked: number[] = [];
		let t = 0;
		while (t < 420) {
			for (const h of fleet.step(0.1, e)) if (h.type === "squid" && h.stage === "wreck") wrecked.push(t);
			t += 0.1;
		}
		// Seven minutes of the worst luck there is: two, perhaps three, and never two together.
		expect(wrecked.length).toBeGreaterThanOrEqual(2);
		expect(wrecked.length).toBeLessThanOrEqual(3);
		for (let n = 1; n < wrecked.length; n++) expect((wrecked[n] ?? 0) - (wrecked[n - 1] ?? 0)).toBeGreaterThan(SQUID.rest);
		expect(fleet.owned).toBeGreaterThanOrEqual(3);
	});
	it("is driven off by a blow near it, and lets go of what it has", () => {
		const { fleet, e } = busy();
		run(fleet, e, (so) => so.some((h) => h.type === "squid" && h.stage === "grab"), 400);
		const squid = fleet.squid();
		expect(squid?.state).toBe("grab");
		expect(fleet.scare((squid?.x ?? 0) + 5, squid?.y ?? 0, squid?.z ?? 0)).toBe(false);
		expect(fleet.scare((squid?.x ?? 0) + 0.5, squid?.y ?? 0, squid?.z ?? 0)).toBe(true);
		expect(fleet.squid()?.state).toBe("flee");
		const { all } = run(fleet, e, () => fleet.squid() === null, 60);
		expect(all.some((h) => h.type === "squid" && h.stage === "wreck")).toBe(false);
		expect(fleet.owned).toBe(2);
		expect(fleet.drones().every((d) => d.state !== "held")).toBe(true);
	});
	it("is thrown off by shock plates, as often as they say", () => {
		const { fleet, e } = busy({ shock: true }, () => 0);
		const { all } = run(fleet, e, (so) => so.some((h) => h.type === "squid" && (h.stage === "shock" || h.stage === "wreck")), 400);
		expect(all.some((h) => h.type === "squid" && h.stage === "shock")).toBe(true);
		expect(fleet.owned).toBe(2);
	});
	it("never comes while the fleet is calm, or for a drone at its dock", () => {
		const fleet = createFleet({ owned: 3, charge: [1, 1, 1], jobs: [], wrecks: [], quiet: SQUID.rest });
		expect(run(fleet, env({ calm: false, rand: () => 0 }), () => false, 120).all).toEqual([]);
	});
});

describe("the fleet kept", () => {
	it("saves what is marked, the drones and the wrecks, and takes them up again", () => {
		const fleet = createFleet();
		fleet.add();
		const e = env();
		for (const at of row(5)) fleet.mark("put", at, "f", part, { items: [["wood", 3]] as [never, number][] });
		fleet.mark("take", [40, -17, 2], "e1", { ...part, id: "wall", turn: 1 }, FREE);
		run(fleet, e, (so) => built(so) === 2);
		const saved = JSON.parse(JSON.stringify(fleet.save()));
		expect(saved.owned).toBe(2);
		expect(saved.jobs.length).toBe(4);
		const again = createFleet(saved);
		expect(again.counts().queued).toBe(4);
		expect(again.jobAt([40, -17, 2], "e1", "take")?.part).toMatchObject({ id: "wall", turn: 1 });
		expect(again.jobs().every((job) => job.by < 0)).toBe(true);
		// And it finishes them.
		const { all } = run(again, e, (so) => built(so) === 3 && so.some((h) => h.type === "took"));
		expect(built(all)).toBe(3);
		expect(again.counts().queued).toBe(0);
	});
});
