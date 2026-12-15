import { describe, expect, it } from "vitest";
import { daylightOf } from "@/game/economy";
import { BARREL, CAN, cruiseOf, drawOf, emptyTank, ENERGY, fill, FUELS, fullTank, keptTank, levelOf, limpOf, litresIn, LOW, oilWorth, RANGE_M, rangeOf, rangeText, run, RUN_HOUR, SHORE, solarOf, STILL, SUN_PEAK, towFee } from "@/game/fuel";
import { CRUISE, FLIGHT, FULL, LADEN, type VesselId, VESSELS } from "@/game/helm";
import { dayAfter, DAWN, METRE, NIGHT } from "@/game/world";

const IDS = Object.keys(VESSELS) as VesselId[];
const DT = 1 / 60;
/** Runs a boat at a throttle for some seconds; returns what the last frame said. */
const drive = (id: VesselId, tank: ReturnType<typeof fullTank>, throttle: number, seconds: number, more: Parameters<typeof run>[4] = {}) => {
	let last = run(id, tank, throttle, 0, more);
	for (let t = 0; t < seconds; t += DT) last = run(id, tank, throttle, DT, more);
	return last;
};
/** Seconds a full boat runs at a throttle before her motor dies. */
const lasts = (id: VesselId, throttle: number, more: Parameters<typeof run>[4] = {}) => {
	const tank = fullTank(id);
	let t = 0;
	while (!run(id, tank, throttle, DT, more).dead && t < 5000) t += DT;
	return t;
};

describe("what each boat runs on", () => {
	it("has an entry for every boat: the skiff and the sub electric, the sailboat the wind, the rest a tank", () => {
		expect(Object.keys(ENERGY).sort()).toEqual([...IDS].sort());
		expect(IDS.filter((id) => ENERGY[id].drive === "electric").sort()).toEqual(["skiff", "sub"]);
		expect(IDS.filter((id) => ENERGY[id].drive === "wind")).toEqual(["dinghy"]);
		expect(IDS.filter((id) => ENERGY[id].drive === "liquid").sort()).toEqual(["be12", "be200", "blimp", "hover", "jetski", "lun", "mbr2", "plane", "speedboat", "srn6", "tug", "v6"]);
		for (const id of IDS) expect(ENERGY[id].about.length, id).toBeGreaterThan(0);
	});

	it("gives the skiff a 10 kWh battery, a 3 kW motor and a panel, and only her", () => {
		expect(ENERGY.skiff).toMatchObject({ holds: 10, full: 3, unit: "kWh" });
		expect(ENERGY.skiff.solar).toBeGreaterThan(0.3);
		expect(IDS.filter((id) => ENERGY[id].solar > 0)).toEqual(["skiff"]);
	});

	it("hands a boat over full, and reads how full she is", () => {
		expect(fullTank("skiff")).toEqual({ bio: 0, oil: 0, kwh: 10 });
		expect(fullTank("tug")).toEqual({ bio: 0, oil: ENERGY.tug.holds, kwh: 0 });
		expect(fullTank("jetski", "bio")).toEqual({ bio: 60, oil: 0, kwh: 0 });
		for (const id of IDS) expect(levelOf(id, fullTank(id)), id).toBe(1);
		expect(levelOf("tug", { bio: ENERGY.tug.holds * 0.2, oil: ENERGY.tug.holds * 0.3, kwh: 0 })).toBeCloseTo(0.5, 6);
		expect(levelOf("tug", emptyTank())).toBe(0);
		expect(levelOf("dinghy", emptyTank())).toBe(1);
	});
});

describe("burning it", () => {
	it("draws by the cube of the throttle: W alone takes about a third of what Shift does", () => {
		for (const id of ["skiff", "sub"] as const) expect(drawOf(id, CRUISE) / drawOf(id, 1), id).toBeCloseTo(CRUISE ** 3, 6);
		for (const id of ["tug", "speedboat", "jetski", "plane", "mbr2", "be12", "be200", "lun", "blimp", "v6", "hover", "srn6"] as const) {
			expect(drawOf(id, 1), id).toBeCloseTo(ENERGY[id].full, 6);
			expect(drawOf(id, CRUISE) / drawOf(id, 1), id).toBeGreaterThan(0.34);
			expect(drawOf(id, CRUISE) / drawOf(id, 1), id).toBeLessThan(0.4);
		}
		// Astern costs what ahead does; stopped, nothing.
		expect(drawOf("tug", -0.5)).toBe(drawOf("tug", 0.5));
		expect(drawOf("tug", 0)).toBe(0);
		expect(drawOf("dinghy", 1)).toBe(0);
	});

	it("takes an hour's fuel in RUN_HOUR seconds", () => {
		const tug = fullTank("tug");
		drive("tug", tug, 1, RUN_HOUR);
		expect(ENERGY.tug.holds - tug.oil).toBeCloseTo(ENERGY.tug.full, 0);
		const skiff = fullTank("skiff");
		drive("skiff", skiff, 1, RUN_HOUR);
		expect(10 - skiff.kwh).toBeCloseTo(3, 1);
	});

	it("burns a tug's tuned engine a fifth harder, and a sub's hotel load only under the water", () => {
		expect(drawOf("tug", 1, { tuned: true })).toBeCloseTo(48, 6);
		expect(drawOf("sub", 0)).toBe(0);
		expect(drawOf("sub", 0, { under: true })).toBe(ENERGY.sub.hotel);
		expect(drawOf("sub", 1, { under: true })).toBeCloseTo(ENERGY.sub.full + ENERGY.sub.hotel, 6);
	});

	it("runs each boat dry in the time her tank and her burn say, and no sooner", () => {
		for (const id of ["tug", "speedboat", "jetski", "plane", "mbr2", "be12", "be200", "lun", "blimp", "v6", "hover", "srn6"] as const) {
			const hours = ENERGY[id].holds / ENERGY[id].full;
			expect(lasts(id, 1), id).toBeGreaterThan(hours * RUN_HOUR - 0.5);
			expect(lasts(id, 1), id).toBeLessThan(hours * RUN_HOUR + 0.5);
		}
		// The Lun, on eight turbofans, is the thirstiest of them by the hour; of the boats, the seaplane.
		expect(Math.max(...IDS.map((id) => (ENERGY[id].drive === "liquid" ? ENERGY[id].full : 0)))).toBe(ENERGY.lun.full);
		expect(Math.max(...(["tug", "speedboat", "jetski", "plane", "hover"] as const).map((id) => ENERGY[id].full))).toBe(ENERGY.plane.full);
	});

	it("stops a dry engine dead, and leaves it dead", () => {
		const tank = { bio: 0, oil: 0.01, kwh: 0 };
		const first = drive("tug", tank, 1, 2);
		expect(first).toMatchObject({ dead: true, throttle: 0 });
		expect(litresIn(tank)).toBe(0);
		expect(run("tug", tank, 0.7, DT)).toMatchObject({ dead: true, throttle: 0, draw: 0 });
		// Nothing asked of it, an empty tank is still an empty tank.
		expect(run("tug", tank, 0, DT).dead).toBe(true);
	});

	it("burns nothing lying stopped", () => {
		const tank = fullTank("speedboat");
		drive("speedboat", tank, 0, 600);
		expect(tank.oil).toBe(100);
	});
});

describe("how long a tank lasts, as the player feels it", () => {
	/** Real minutes a full boat runs at a throttle. */
	const minutes = (id: VesselId, throttle: number, more: Parameters<typeof run>[4] = {}) => lasts(id, throttle, more) / 60;
	it("makes a tank of an early boat an outing: six to ten minutes at the cruise, the tug's day tank longer", () => {
		for (const id of ["jetski", "speedboat"] as const) {
			expect(minutes(id, CRUISE), id).toBeGreaterThan(6);
			expect(minutes(id, CRUISE), id).toBeLessThan(10.5);
		}
		expect(minutes("tug", CRUISE)).toBeGreaterThan(15);
		expect(minutes("tug", CRUISE)).toBeLessThan(25);
		// Flat out a tank goes in a few minutes: under three for the jet ski.
		expect(minutes("jetski", 1)).toBeLessThan(3);
		expect(minutes("jetski", 1)).toBeGreaterThan(2);
	});

	it("is the tank over the burn, in RUN_HOUR seconds an hour", () => {
		for (const id of ["tug", "speedboat", "jetski", "plane", "mbr2", "be12", "be200", "lun", "blimp", "v6", "hover", "srn6"] as const) expect(lasts(id, CRUISE), id).toBeCloseTo((ENERGY[id].holds / drawOf(id, CRUISE)) * RUN_HOUR, 0);
		expect(lasts("skiff", CRUISE)).toBeCloseTo((ENERGY.skiff.holds / drawOf("skiff", CRUISE)) * RUN_HOUR, 0);
	});

	it("takes the skiff a quarter of an hour on a charge in the dark, longer in the sun, and not long flat out", () => {
		expect(minutes("skiff", CRUISE)).toBeGreaterThan(12);
		expect(minutes("skiff", CRUISE)).toBeLessThan(18);
		expect(minutes("skiff", CRUISE, { sun: SUN_PEAK })).toBeGreaterThan(1.5 * minutes("skiff", CRUISE));
		// Shift held: even under the high sun she is flat in minutes, and then she limps on the panel.
		expect(minutes("skiff", 1, { sun: SUN_PEAK })).toBeLessThan(7);
		expect(minutes("skiff", 1)).toBeLessThan(6);
	});

	it("lets the skiff potter on a gentle throttle from dawn to dusk with her panel keeping up", () => {
		const POTTER = 0.4;
		// Under the panel's average over the daylight hours: it is two over pi of its noon.
		expect(drawOf("skiff", POTTER)).toBeLessThan(((ENERGY.skiff.solar * 2) / Math.PI) * 0.9);
		const tank = { bio: 0, oil: 0, kwh: ENERGY.skiff.holds / 2 };
		let [cycle, low, t] = [DAWN, tank.kwh, 0];
		for (; t < 5000; t += DT) {
			const ran = run("skiff", tank, POTTER, DT, { sun: daylightOf(cycle) });
			expect(ran.throttle).toBe(POTTER);
			low = Math.min(low, tank.kwh);
			const next = dayAfter(cycle, DT) % 1;
			if (cycle < NIGHT && next >= NIGHT) break;
			cycle = next;
		}
		expect(t / 60).toBeGreaterThan(3);
		expect(tank.kwh).toBeGreaterThan(ENERGY.skiff.holds / 2);
		expect(low).toBeGreaterThan(ENERGY.skiff.holds / 2 - 0.5);
		// Flat by day she is never stranded: the panel alone turns the motor.
		expect(limpOf("skiff", SUN_PEAK)).toBeGreaterThan(POTTER);
	});
});

describe("a tank as it was saved", () => {
	it("is kept as it was, or cut to the brim of a tank that holds less now, its fuels in proportion", () => {
		expect(keptTank("tug", [10, 30, 0])).toEqual({ bio: 10, oil: 30, kwh: 0 });
		const cut = keptTank("tug", [ENERGY.tug.holds, ENERGY.tug.holds * 3, 0]);
		expect(litresIn(cut)).toBeCloseTo(ENERGY.tug.holds, 6);
		expect(cut.oil / cut.bio).toBeCloseTo(3, 6);
		expect(keptTank("skiff", [0, 0, 99]).kwh).toBe(ENERGY.skiff.holds);
		expect(keptTank("jetski", [Number.NaN, -4, 0])).toEqual({ bio: 0, oil: 0, kwh: 0 });
	});
});

describe("the two fuels", () => {
	it("makes bio-fuel worth seven tenths of oil, litre for litre", () => {
		expect(FUELS.oil.energy).toBe(1);
		expect(FUELS.bio.energy).toBeGreaterThan(0.6);
		expect(FUELS.bio.energy).toBeLessThan(0.8);
		expect(oilWorth({ bio: 100, oil: 0, kwh: 0 })).toBeCloseTo(100 * FUELS.bio.energy, 6);
		expect(rangeOf("tug", fullTank("tug", "bio")) / rangeOf("tug", fullTank("tug"))).toBeCloseTo(FUELS.bio.energy, 6);
		expect(lasts("jetski", 1) * FUELS.bio.energy).toBeCloseTo(
			(() => {
				const tank = fullTank("jetski", "bio");
				let t = 0;
				while (!run("jetski", tank, 1, DT).dead) t += DT;
				return t;
			})(),
			0,
		);
	});

	it("burns a mixed tank in the proportion it is mixed in", () => {
		const tank = { bio: 100, oil: 300, kwh: 0 };
		drive("tug", tank, 1, 60);
		expect(tank.bio / tank.oil).toBeCloseTo(1 / 3, 6);
		expect(litresIn(tank)).toBeLessThan(400);
	});

	it("fills a tank as far as there is room, and never a battery", () => {
		const tank = { bio: 0, oil: 50, kwh: 0 };
		expect(fill("jetski", tank, "bio", CAN)).toBe(10);
		expect(tank).toEqual({ bio: 10, oil: 50, kwh: 0 });
		expect(fill("jetski", tank, "oil", CAN)).toBe(0);
		expect(fill("skiff", fullTank("skiff"), "oil", CAN)).toBe(0);
		expect(fill("dinghy", emptyTank(), "oil", CAN)).toBe(0);
	});

	it("makes a jerrycan's worth a batch, and a tankful from a barrel", () => {
		expect(STILL.litres).toBe(CAN);
		expect(STILL.kelp).toBeGreaterThan(0);
		expect(STILL.fish).toBeGreaterThan(0);
		expect(BARREL).toBeGreaterThan(100);
		expect(BARREL).toBeLessThan(159);
	});
});

describe("the skiff's sun", () => {
	const noon = SUN_PEAK;
	it("reads the day as the base's panels do: all of the panel at noon, none at night", () => {
		expect(Math.max(...Array.from({ length: 1000 }, (_, n) => daylightOf(n / 1000)))).toBeCloseTo(SUN_PEAK, 2);
		expect(solarOf("skiff", noon)).toBeCloseTo(ENERGY.skiff.solar, 6);
		expect(solarOf("skiff", noon / 2)).toBeCloseTo(ENERGY.skiff.solar / 2, 6);
		expect(solarOf("skiff", 0)).toBe(0);
		expect(solarOf("skiff", 99)).toBe(ENERGY.skiff.solar);
		expect(solarOf("tug", noon)).toBe(0);
	});

	it("charges her lying in the sun, and not at night", () => {
		const [day, night] = [
			{ bio: 0, oil: 0, kwh: 5 },
			{ bio: 0, oil: 0, kwh: 5 },
		];
		drive("skiff", day, 0, RUN_HOUR, { sun: noon });
		drive("skiff", night, 0, RUN_HOUR, { sun: 0 });
		expect(day.kwh - 5).toBeCloseTo(ENERGY.skiff.solar, 2);
		expect(night.kwh).toBe(5);
	});

	it("drains her under way, slower in the sun", () => {
		const [day, night] = [fullTank("skiff"), fullTank("skiff")];
		drive("skiff", day, CRUISE, 60, { sun: noon });
		drive("skiff", night, CRUISE, 60, { sun: 0 });
		expect(night.kwh).toBeLessThan(10);
		expect(day.kwh).toBeGreaterThan(night.kwh);
		expect(day.kwh).toBeLessThan(10);
		expect(10 - night.kwh).toBeCloseTo((drawOf("skiff", CRUISE) * 60) / RUN_HOUR, 1);
	});

	it("never overfills, and charges fast on the quay's lead: flat to full in under a minute", () => {
		const tank = { bio: 0, oil: 0, kwh: 9.99 };
		drive("skiff", tank, 0, 600, { sun: noon, shore: SHORE });
		expect(tank.kwh).toBe(10);
		const flat = emptyTank();
		drive("skiff", flat, 0, RUN_HOUR / 4, { shore: SHORE });
		expect(flat.kwh).toBeCloseTo(SHORE / 4, 1);
		expect((ENERGY.skiff.holds / SHORE) * RUN_HOUR).toBeLessThan(60);
		expect((ENERGY.sub.holds / SHORE) * RUN_HOUR).toBeLessThan(120);
	});

	it("limps on the panel alone with the battery flat by day: about half speed, and nothing at night", () => {
		expect(limpOf("skiff", noon)).toBeCloseTo(Math.cbrt(ENERGY.skiff.solar / ENERGY.skiff.full), 6);
		expect(limpOf("skiff", noon)).toBeGreaterThan(0.45);
		expect(limpOf("skiff", noon)).toBeLessThan(CRUISE);
		expect(limpOf("skiff", 0)).toBe(0);
		expect(limpOf("sub", noon)).toBe(0);
		const tank = emptyTank();
		const day = drive("skiff", tank, 1, 5, { sun: noon });
		expect(day.dead).toBe(true);
		expect(day.throttle).toBeCloseTo(limpOf("skiff", noon), 6);
		expect(tank.kwh).toBe(0);
		// Astern on the panel is astern.
		expect(run("skiff", tank, -1, DT, { sun: noon }).throttle).toBeCloseTo(-limpOf("skiff", noon), 6);
		// Less asked than the panel gives: she gets what she asked.
		expect(run("skiff", emptyTank(), 0.2, DT, { sun: noon })).toMatchObject({ dead: false, throttle: 0.2 });
		expect(drive("skiff", emptyTank(), 1, 5, { sun: 0 })).toMatchObject({ dead: true, throttle: 0 });
	});

	it("has oars for the night, and so do the light boats a paddle; a tug and a sub have neither", () => {
		expect(ENERGY.skiff.oars).toBeGreaterThan(0);
		expect(ENERGY.skiff.oars).toBeLessThan(cruiseOf("skiff") / 2);
		for (const id of ["speedboat", "jetski", "plane"] as const) expect(ENERGY[id].oars, id).toBeGreaterThan(0);
		expect([ENERGY.tug.oars, ENERGY.sub.oars]).toEqual([0, 0]);
	});
});

describe("how far it goes", () => {
	it("is the tank over the cruise's burn, at the cruise's speed", () => {
		expect(cruiseOf("tug")).toBeCloseTo(FULL * CRUISE, 6);
		expect(cruiseOf("tug", true)).toBeCloseTo(FULL * CRUISE * LADEN, 6);
		const hours = ENERGY.tug.holds / drawOf("tug", CRUISE);
		expect(rangeOf("tug", fullTank("tug"))).toBeCloseTo(hours * RUN_HOUR * cruiseOf("tug"), 6);
		// Half a tank, half as far; a tow takes its share off.
		expect(rangeOf("tug", { bio: 0, oil: ENERGY.tug.holds / 2, kwh: 0 })).toBeCloseTo(rangeOf("tug", fullTank("tug")) / 2, 6);
		expect(rangeOf("tug", fullTank("tug"), { laden: true })).toBeCloseTo(rangeOf("tug", fullTank("tug")) * LADEN, 6);
		expect(rangeOf("tug", emptyTank())).toBe(0);
	});

	it("agrees with a boat run until she stops", () => {
		for (const id of ["tug", "jetski", "skiff", "plane"] as const) {
			const sailed = lasts(id, CRUISE) * cruiseOf(id);
			expect(sailed / rangeOf(id, fullTank(id)), id).toBeGreaterThan(0.99);
			expect(sailed / rangeOf(id, fullTank(id)), id).toBeLessThan(1.01);
		}
	});

	it("has no end under sail, and is longer for the skiff in the sun", () => {
		expect(rangeOf("dinghy", emptyTank())).toBe(Infinity);
		expect(rangeOf("skiff", fullTank("skiff"), { sun: SUN_PEAK })).toBeGreaterThan(1.5 * rangeOf("skiff", fullTank("skiff")));
	});

	it("is given for the chart in metres: kilometres for the small boats, the plane's the longest of the boats and the Be-12's of all", () => {
		expect(RANGE_M.dinghy).toBe(Infinity);
		for (const id of IDS.filter((one) => one !== "dinghy")) {
			expect(RANGE_M[id], id).toBeCloseTo(rangeOf(id, fullTank(id)) * METRE, 6);
			expect(RANGE_M[id], id).toBeGreaterThan(3000);
			expect(RANGE_M[id], id).toBeLessThan(400000);
		}
		expect(RANGE_M.plane).toBe(Math.max(...(["skiff", "tug", "speedboat", "jetski", "sub", "plane", "hover", "srn6"] as const).map((id) => RANGE_M[id])));
		// The real Be-12 set 42 records for amphibians; she goes the furthest on a tank.
		expect(RANGE_M.be12).toBe(Math.max(...IDS.filter((id) => id !== "dinghy").map((id) => RANGE_M[id])));
		// The starter crosses the old chart (3.4 km) and comes back on a charge, in the dark.
		expect(RANGE_M.skiff).toBeGreaterThan(2 * 3400);
	});

	it("is said as the helm says it", () => {
		expect(rangeText(200)).toBe("2.4 km");
		expect(rangeText(50)).toBe("600 m");
		expect(rangeText(1000)).toBe("12 km");
		expect(rangeText(Infinity)).toBe("");
		expect(rangeText(0)).toBe("0 m");
	});

	it("warns with a sixth of a tank left", () => {
		expect(LOW).toBeGreaterThan(0.1);
		expect(LOW).toBeLessThan(0.25);
	});

	it("charges a tow by how far it is", () => {
		expect(towFee(0)).toBe(5);
		expect(towFee(100)).toBe(5 + 12);
		expect(towFee(200)).toBeGreaterThan(towFee(100));
	});
});

describe("the seaplane", () => {
	it("is far the fastest thing there is: two and a half times the speedboat", () => {
		const top = (id: VesselId) => FULL * VESSELS[id].power;
		expect(top("plane")).toBeCloseTo(18, 6);
		expect(top("plane") / top("speedboat")).toBeGreaterThan(2.4);
		expect(top("plane") * CRUISE).toBeGreaterThan(12);
	});

	it("lifts off at four tenths of her speed, after a run, and answers differently in the air", () => {
		expect(FLIGHT.lift).toBe(0.4);
		expect(VESSELS.plane.answers.gather).toBeGreaterThan(3);
		expect(FLIGHT.air.coast).toBeGreaterThan(VESSELS.plane.answers.coast);
		expect(FLIGHT.turn).toBeLessThan(1);
		expect(FLIGHT.climb).toBeGreaterThan(1.1);
	});

	it("burns to match: flat out she is dry in a few minutes, and goes furthest of all at the cruise", () => {
		expect(lasts("plane", 1) / 60).toBeGreaterThan(2.5);
		expect(lasts("plane", 1) / 60).toBeLessThan(5);
		expect(lasts("plane", CRUISE) * cruiseOf("plane") * METRE).toBeGreaterThan(25000);
	});
});
