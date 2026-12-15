import { describe, expect, it } from "vitest";
import { airborne, ASTERN, bearing, CRUISE, fend, FLIGHT, flightOf, FULL, type Hull, LADEN, pointOfSail, RESPONSE, steer, TUG_ROOM, type VesselId, VESSELS } from "@/game/helm";

const hull = (extra: Partial<Hull> = {}): Hull => ({ x: 0, z: 0, heading: 0, speed: 0, turn: 0, kx: 0, kz: 0, ...extra });
const DT = 1 / 60;
const run = (h: Hull, throttle: number, rudder: number, seconds: number, laden = false, dt = DT) => {
	for (let t = 0; t < seconds; t += dt) steer(h, throttle, rudder, laden, dt);
	return h;
};

describe("the throttle", () => {
	it("gathers way to full ahead, and no more", () => {
		const h = run(hull(), 1, 0, 12);
		expect(h.speed).toBeCloseTo(FULL, 2);
		expect(h.x).toBeGreaterThan(20);
		expect(h.z).toBeCloseTo(0);
		expect(run(hull(), 5, 0, 12).speed).toBeCloseTo(FULL, 2);
	});

	it("goes astern slower than ahead, and backwards", () => {
		const h = run(hull(), -1, 0, 12);
		expect(h.speed).toBeCloseTo(-ASTERN, 2);
		expect(h.x).toBeLessThan(0);
	});

	it("gives a share of the speed for a share of the throttle", () => {
		expect(run(hull(), CRUISE, 0, 12).speed).toBeCloseTo(FULL * CRUISE, 2);
	});

	it("is slower with a platform on the line, and slower to get going", () => {
		expect(run(hull(), 1, 0, 20, true).speed).toBeCloseTo(FULL * LADEN, 2);
		expect(run(hull(), 1, 0, 1, true).speed).toBeLessThan(run(hull(), 1, 0, 1).speed * LADEN);
	});

	it("coasts to a dead stop with the engine stopped", () => {
		const h = run(hull({ speed: FULL }), 0, 0, 1);
		expect(h.speed).toBeGreaterThan(0);
		expect(h.speed).toBeLessThan(FULL);
		expect(run(h, 0, 0, 20).speed).toBe(0);
	});

	it("stops sooner with the engine against it than coasting", () => {
		const coast = run(hull({ speed: FULL }), 0, 0, 1).speed;
		const brake = run(hull({ speed: FULL }), -1, 0, 1).speed;
		expect(brake).toBeLessThan(coast);
	});

	it("goes the way the bow points", () => {
		const h = run(hull({ heading: Math.PI / 2 }), 1, 0, 5);
		expect(h.x).toBeCloseTo(0);
		expect(h.z).toBeGreaterThan(5);
	});

	it("comes out much the same at any frame rate", () => {
		const [fine, coarse] = [run(hull(), 1, 0.5, 4, false, 1 / 120), run(hull(), 1, 0.5, 4, false, 1 / 30)];
		expect(coarse.x).toBeCloseTo(fine.x, 0);
		expect(coarse.z).toBeCloseTo(fine.z, 0);
		expect(coarse.heading).toBeCloseTo(fine.heading, 1);
	});
});

describe("the rudder", () => {
	it("turns to starboard for a positive rudder, toward +z", () => {
		const h = run(hull(), 1, 1, 2);
		expect(h.heading).toBeGreaterThan(0);
		expect(h.z).toBeGreaterThan(0);
		expect(run(hull(), 1, -1, 2).heading).toBeCloseTo(-h.heading);
	});

	it("bites harder the faster the hull is going", () => {
		const slow = run(hull(), 0, 1, 1).heading;
		const fast = run(hull({ speed: FULL }), 1, 1, 1).heading;
		expect(slow).toBeGreaterThan(0);
		expect(fast).toBeGreaterThan(slow * 2);
	});

	it("works the other way going astern", () => {
		expect(run(hull({ speed: -ASTERN }), -1, 1, 1.5).heading).toBeLessThan(0);
	});

	it("turns a laden tug more slowly", () => {
		expect(run(hull({ speed: 1.5 }), 0.6, 1, 1, true).heading).toBeLessThan(run(hull({ speed: 1.5 }), 0.6, 1, 1).heading);
	});

	it("scrubs way off in a hard turn", () => {
		expect(run(hull(), 1, 1, 12).speed).toBeLessThan(run(hull(), 1, 0, 12).speed);
	});

	it("is not pushed past hard over", () => {
		expect(run(hull(), 1, 40, 3).heading).toBeCloseTo(run(hull(), 1, 1, 3).heading);
	});
});

describe("a bump", () => {
	it("sets the hull back to arm's length from a deck, takes its way off and shoves it away", () => {
		const h = hull({ x: -1, speed: 2 });
		const hit = fend(h, [{ x: 0, z: 0 }], TUG_ROOM);
		expect(hit).toBeCloseTo(2);
		expect(Math.hypot(h.x, h.z)).toBeCloseTo(TUG_ROOM);
		expect(h.speed).toBeLessThan(0.5);
		expect(h.kx).toBeLessThan(0);
	});

	it("slides along on a glancing blow, keeping most of its way", () => {
		const h = hull({ x: 0, z: -1.4, speed: 2 });
		fend(h, [{ x: 0, z: 0 }], TUG_ROOM);
		expect(h.speed).toBeCloseTo(2);
		expect(h.z).toBeCloseTo(-TUG_ROOM);
	});

	it("is no bump at all for a hull that is clear, or going away", () => {
		const clear = hull({ x: -3, speed: 2 });
		expect(fend(clear, [{ x: 0, z: 0 }], TUG_ROOM)).toBe(0);
		expect(clear).toEqual(hull({ x: -3, speed: 2 }));
		const leaving = hull({ x: -1, speed: -2 });
		expect(fend(leaving, [{ x: 0, z: 0 }], TUG_ROOM)).toBe(0);
		expect(leaving.speed).toBe(-2);
		expect(leaving.x).toBeCloseTo(-TUG_ROOM);
	});

	it("leaves a hull clear of everything, between two decks as well", () => {
		const solid = [
			{ x: 0, z: 0 },
			{ x: 3.2, z: 0 },
		];
		const h = hull({ x: 1.3, z: 0.2, speed: 1 });
		fend(h, solid, TUG_ROOM);
		expect(Math.hypot(h.x - 0, h.z)).toBeGreaterThanOrEqual(TUG_ROOM - 1e-6);
		for (const v of Object.values(h)) expect(Number.isFinite(v)).toBe(true);
	});

	it("copes with a hull dead on a deck's middle", () => {
		const h = hull({ speed: 1 });
		fend(h, [{ x: 0, z: 0 }], TUG_ROOM);
		for (const v of Object.values(h)) expect(Number.isFinite(v)).toBe(true);
		expect(Math.hypot(h.x, h.z)).toBeCloseTo(TUG_ROOM);
	});

	it("fades: the shove is gone in a couple of seconds", () => {
		const h = hull({ kx: 1, kz: -1 });
		run(h, 0, 0, 3);
		expect(Math.hypot(h.kx, h.kz)).toBeLessThan(0.01);
	});

	it("never lets a tug driven at a raft get inside it", () => {
		const solid = [0, 1, 2, 3].flatMap((q) => [0, 1, 2].map((r) => ({ x: 6 + Math.sqrt(3) * (q + r / 2), z: 1.5 * r - 1.5 })));
		const h = hull({ x: 0, z: 0.4 });
		for (let t = 0; t < 20; t += DT) {
			steer(h, 1, Math.sin(t) * 0.3, false, DT);
			fend(h, solid, TUG_ROOM);
			for (const c of solid) expect(Math.hypot(h.x - c.x, h.z - c.z)).toBeGreaterThanOrEqual(TUG_ROOM - 0.05);
		}
	});
});

describe("a bearing", () => {
	it("reads north for −z and clockwise from there", () => {
		expect(bearing(0, -1)).toEqual({ degrees: 0, point: "N" });
		expect(bearing(1, 0)).toEqual({ degrees: 90, point: "E" });
		expect(bearing(0, 1)).toEqual({ degrees: 180, point: "S" });
		expect(bearing(-1, 0)).toEqual({ degrees: 270, point: "W" });
		expect(bearing(1, -1)).toEqual({ degrees: 45, point: "NE" });
		expect(bearing(-1, 1)).toEqual({ degrees: 225, point: "SW" });
	});

	it("is always a point of the compass and under 360", () => {
		for (let a = 0; a < 7; a += 0.01) {
			const b = bearing(Math.sin(a), -Math.cos(a));
			expect(b.degrees).toBeGreaterThanOrEqual(0);
			expect(b.degrees).toBeLessThan(360);
			expect(["N", "NE", "E", "SE", "S", "SW", "W", "NW"]).toContain(b.point);
		}
		expect(bearing(-0.001, -1).point).toBe("N");
	});
});

describe("sailing", () => {
	const WIND = Math.PI / 2; // from +z
	it("stops head to wind and goes fastest on a reach", () => {
		const head = pointOfSail(WIND, WIND);
		const beam = pointOfSail(0, WIND);
		const broad = pointOfSail(-Math.PI / 4, WIND);
		const run = pointOfSail(-Math.PI / 2, WIND);
		expect(head.name).toBe("In irons");
		expect(head.share).toBeLessThan(0.1);
		expect(beam.name).toBe("Beam reach");
		expect(broad.name).toBe("Broad reach");
		expect(run.name).toBe("Running");
		expect(broad.share).toBeGreaterThan(run.share);
		expect(beam.share).toBeGreaterThan(pointOfSail(WIND - 0.9, WIND).share);
	});
	it("is the same either side of the wind, the boom out on the side away from it", () => {
		const port = pointOfSail(WIND + 1.6, WIND);
		const starboard = pointOfSail(WIND - 1.6, WIND);
		expect(port.share).toBeCloseTo(starboard.share, 6);
		expect(Math.sign(port.boom)).toBe(-Math.sign(starboard.boom));
		// Wind from starboard (+z when the bow points along +x): the boom goes out to port, -z.
		expect(pointOfSail(0, WIND).boom).toBeLessThan(0);
	});
	it("lets the boom further out as the wind comes aft", () => {
		expect(Math.abs(pointOfSail(-Math.PI / 2, WIND).boom)).toBeGreaterThan(Math.abs(pointOfSail(0, WIND).boom));
	});
	it("gives each boat its handling", () => {
		// The skiff is the starter, on an electric outboard: a little under the tug's pace. The petrol boats outrun both.
		expect(VESSELS.skiff.power).toBeLessThan(VESSELS.tug.power);
		expect(VESSELS.skiff.power).toBeGreaterThan(0.8 * VESSELS.tug.power);
		expect(VESSELS.speedboat.power).toBeGreaterThan(VESSELS.tug.power);
		expect(VESSELS.sub.dives).toBe(true);
		const quick = steer;
		const [a, b] = [
			{ x: 0, z: 0, heading: 0, speed: 2, turn: 0, kx: 0, kz: 0 },
			{ x: 0, z: 0, heading: 0, speed: 2, turn: 0, kx: 0, kz: 0 },
		];
		for (let t = 0; t < 1; t += DT) {
			quick(a, 1, 1, false, DT, 1, 1);
			quick(b, 1, 1, false, DT, 1, VESSELS.skiff.turn);
		}
		expect(b.heading).toBeGreaterThan(a.heading);
	});
});

describe("each boat's own answer", () => {
	/** A boat run from rest at full ahead, then let coast, then put astern: when it has nine tenths of its speed, when it has lost nine tenths coasting, and when it stops against the engine. */
	const answer = (id: VesselId) => {
		const v = VESSELS[id];
		const top = FULL * v.power;
		const until = (h: Hull, throttle: number, rudder: number, done: (h: Hull) => boolean) => {
			let t = 0;
			while (!done(h) && t < 60) {
				steer(h, throttle, rudder, false, DT, v.power, v.turn, v.answers);
				t += DT;
			}
			return t;
		};
		const gather = until(hull(), 1, 0, (h) => h.speed >= 0.9 * top);
		const coast = until(hull({ speed: top }), 0, 0, (h) => h.speed <= 0.1 * top);
		const brake = until(hull({ speed: top }), -1, 0, (h) => h.speed <= 0);
		// The rudder put hard over at speed: when the turn is nine tenths of what it settles at.
		const settled = run2(hull({ speed: top }), id, 1, 1, 6).turn;
		const helm = until(hull({ speed: top }), 1, 1, (h) => h.turn >= 0.9 * settled);
		return { gather, coast, brake, helm };
	};
	const run2 = (h: Hull, id: VesselId, throttle: number, rudder: number, seconds: number) => {
		const v = VESSELS[id];
		for (let t = 0; t < seconds; t += DT) steer(h, throttle, rudder, false, DT, v.power, v.turn, v.answers);
		return h;
	};
	const IDS = Object.keys(VESSELS) as VesselId[];

	it("has its own for every boat, and no two the same", () => {
		const seen = new Set(IDS.map((id) => JSON.stringify(VESSELS[id].answers)));
		expect(seen.size).toBe(IDS.length);
		for (const id of IDS) for (const seconds of Object.values(VESSELS[id].answers)) expect(seconds).toBeGreaterThan(0);
	});

	it("is what the jet ski and the tug were given", () => {
		expect(VESSELS.jetski.answers).toEqual({ gather: 0.5, coast: 1, brake: 0.4, helm: 0.12 });
		expect(VESSELS.tug.answers).toEqual({ gather: 1.8, coast: 3.5, brake: 1.2, helm: 0.45 });
	});

	it("gets a jet ski to speed in about a second and a tug in about four: they were both two and a half", () => {
		const [ski, tug] = [answer("jetski"), answer("tug")];
		expect(ski.gather).toBeGreaterThan(0.9);
		expect(ski.gather).toBeLessThan(1.4);
		expect(tug.gather).toBeGreaterThan(3.6);
		expect(tug.gather).toBeLessThan(4.6);
	});

	it("lets a tug carry her way three times as long as a jet ski", () => {
		const [ski, tug] = [answer("jetski"), answer("tug")];
		expect(tug.coast / ski.coast).toBeGreaterThan(3);
		expect(tug.brake).toBeGreaterThan(2 * ski.brake);
	});

	it("puts a jet ski's turn on in a quarter of the time a tug's takes", () => {
		const [ski, tug] = [answer("jetski"), answer("tug")];
		expect(ski.helm).toBeLessThan(0.45);
		expect(tug.helm).toBeGreaterThan(0.8);
		expect(tug.helm / ski.helm).toBeGreaterThan(2.5);
	});

	it("orders them as boats are: the heavier, the slower to answer", () => {
		const gather = (id: VesselId) => answer(id).gather;
		expect(gather("jetski")).toBeLessThan(gather("skiff"));
		expect(gather("skiff")).toBeLessThan(gather("speedboat"));
		expect(gather("speedboat")).toBeLessThan(gather("sub"));
		expect(gather("sub")).toBeLessThan(gather("tug"));
	});

	it("leaves every boat its top speed and its rate of turn", () => {
		for (const id of IDS) {
			// A minute: the seaplane on her floats is long gathering way.
			const h = run2(hull(), id, 1, 0, 60);
			expect(h.speed).toBeCloseTo(FULL * VESSELS[id].power, 1);
		}
	});

	it("answers as it always did for a hull of no particular kind", () => {
		const [plain, named] = [hull(), hull()];
		for (let t = 0; t < 3; t += DT) {
			steer(plain, 1, 0.5, false, DT);
			steer(named, 1, 0.5, false, DT, 1, 1, RESPONSE);
		}
		expect(named).toEqual(plain);
		expect(RESPONSE).toEqual({ gather: 1.1, coast: 2, brake: 0.7, helm: 0.28 });
	});
});

describe("the craft that leave the water, and the ones that slide", () => {
	it("knows which fly, which float in the air and which hover", () => {
		const of = (test: (id: VesselId) => boolean) => (Object.keys(VESSELS) as VesselId[]).filter(test).sort();
		expect(of((id) => VESSELS[id].flies)).toEqual(["be12", "be200", "lun", "mbr2", "plane"]);
		expect(of((id) => VESSELS[id].floats)).toEqual(["blimp", "v6"]);
		expect(of((id) => VESSELS[id].hovers)).toEqual(["hover", "srn6"]);
		expect(of(airborne)).toEqual(["be12", "be200", "blimp", "lun", "mbr2", "plane", "v6"]);
		for (const id of Object.keys(VESSELS) as VesselId[]) expect([VESSELS[id].flies, VESSELS[id].floats, VESSELS[id].hovers, VESSELS[id].dives, VESSELS[id].sails].filter(Boolean).length, id).toBeLessThanOrEqual(1);
	});

	it("gives the seaplane the flight she always had, and the others their own", () => {
		expect(flightOf("plane")).toBe(FLIGHT);
		expect(flightOf("be200").climb).toBeGreaterThan(flightOf("mbr2").climb);
		// An airship lifts at any speed, and the Lun never leaves its cushion.
		expect(flightOf("blimp").lift).toBe(0);
		expect(flightOf("v6").lift).toBe(0);
		expect(flightOf("lun").ground).toBe(true);
		expect(flightOf("lun").ceiling).toBeLessThan(1);
	});

	it("orders the Berievs by speed as the real ones went, the MBR-2 slowest and the Be-200 fastest", () => {
		expect(VESSELS.mbr2.power).toBeLessThan(VESSELS.plane.power);
		expect(VESSELS.be12.power).toBeGreaterThan(VESSELS.plane.power);
		expect(VESSELS.be200.power).toBeGreaterThan(VESSELS.be12.power);
		expect(VESSELS.be200.power).toBeLessThan(1.5 * VESSELS.plane.power);
	});

	it("lets a hovercraft slide on through a turn, where a boat goes the way her bow points", () => {
		const [boat, hover] = [hull({ speed: 6 }), hull({ speed: 6 })];
		for (let t = 0; t < 0.6; t += DT) {
			steer(boat, 1, 1, false, DT, 2, 1.7, VESSELS.hover.answers);
			steer(hover, 1, 1, false, DT, 2, 1.7, VESSELS.hover.answers, VESSELS.hover.slip);
		}
		// Both bows have come round; the hovercraft has kept going along its old line, out wide.
		expect(hover.heading).toBeGreaterThan(0.3);
		expect(hover.course ?? 0).toBeLessThan(hover.heading);
		expect(hover.x).toBeGreaterThan(boat.x);
		expect(hover.z).toBeLessThan(boat.z);
		// Straightened up, its way comes round to its bow.
		for (let t = 0; t < 6; t += DT) steer(hover, 1, 0, false, DT, 2, 1.7, VESSELS.hover.answers, VESSELS.hover.slip);
		expect(hover.course ?? 0).toBeCloseTo(hover.heading, 2);
	});

	it("turns a hovercraft standing still, its vanes in the fan's own wash", () => {
		const [boat, hover] = [hull(), hull()];
		for (let t = 0; t < 1; t += DT) {
			steer(boat, 0, 1, false, DT, 1, 1);
			steer(hover, 0, 1, false, DT, 1, 1, RESPONSE, 0.85);
		}
		expect(hover.heading).toBeGreaterThan(3 * boat.heading);
	});
});
