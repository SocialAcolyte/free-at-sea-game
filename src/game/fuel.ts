/**
 * What each boat runs on, and how far it gets her: a battery and a solar panel, a tank of fuel, or the wind. Plain
 * numbers only (the game keeps the tanks and reads these tables), so it can be checked outside a browser.
 *
 * The figures are real ones, each with where it is from (and listed together in docs/sea-facts.md, "Boats and
 * fuel"). Two things are the game's own and are said here once:
 *
 *  - `RUN_HOUR`. The sky turns an hour in 13.6 s (a Colonist's day is 326 s) and a boat covers an hour of her shown
 *    speed in 300 s (a unit is 12 m, and she is said to make 1.94 kn for each unit a second). Fuel is burned between
 *    the two: a minute and a half under way is an hour's running. So a tank of the early boats is an outing: the jet
 *    ski goes seven minutes at the cruise and the speedboat ten, the tug's day tank twenty; flat out, a jet ski's lasts
 *    under three. The solar skiff goes a quarter of an hour on a charge in the dark, longer in the sun, and on a
 *    gentle throttle by day her panel keeps up with her motor.
 *  - Throttle. The game's hulls make speed in step with the throttle, and a propeller's power goes as the cube of the
 *    speed it drives a hull at (the propeller law: P ∝ n³), so W alone (0.7 of the throttle) draws a third of what
 *    Shift does and goes twice as far on a tank.
 */
import { CRUISE, FULL, LADEN, type VesselId, VESSELS } from "./helm";
import { DAWN, METRE, NIGHT } from "./world";

/** Real seconds under way that burn an hour's fuel or charge. */
export const RUN_HOUR = 90;

/**
 * The two fuels, by the energy in a litre against refined oil's.
 *
 *  - Oil: crude from the seabed rig, refined to diesel: 35.9 MJ/L (US DOE Alternative Fuels Data Center, lower
 *    heating value 128,488 Btu/gal).
 *  - Bio-fuel: what the still makes, kelp spirit cut with fish-oil ester, three parts to two. Ethanol is 21.1 MJ/L
 *    and biodiesel (B100) 33.3 MJ/L (the same tables: 76,330 and 119,550 Btu/gal), so the blend is 26 MJ/L: 0.72 of
 *    oil's. A tank of it goes about seven tenths as far.
 */
export type FuelKind = "bio" | "oil";
export const FUELS: Record<FuelKind, { name: string; energy: number }> = {
	bio: { name: "bio-fuel", energy: 0.72 },
	oil: { name: "oil", energy: 1 },
};
export const FUEL_KINDS: readonly FuelKind[] = ["oil", "bio"];

/**
 * The fuel still on the raft: one batch, by hand. An item stands for some 80 kg of what it is (blocks.ts: 60 to 100).
 * Eighty kilos of wet kelp is about 12 kg dry, and engineered fermentation gets 0.28 kg of ethanol from a kilo of dry
 * kelp (Wargacki et al., Science 335, 2012): 4.3 L a bundle, 13 L from three. Oily fish render about a tenth of their
 * weight as oil, and oil makes its own volume of ester: 9 L from one catch. Together a jerrycan's worth.
 */
export const STILL = { kelp: 3, fish: 1, litres: 20 } as const;
/** A jerrycan: 20 L, the NATO can. Carried full; no more than this many at once (17 kg each). */
export const CAN = 20;
export const CANS_MOST = 2;
/**
 * A unit of oil off the rig is a barrel of crude, 159 L, and a refinery turns about three quarters of a barrel into
 * petrol, diesel and jet fuel (US EIA: 19 to 20 gallons of petrol and 11 to 13 of distillate from a 42-gallon barrel).
 */
export const BARREL = 120;
/** What the raft's fuel tank holds of each: six drums' worth. And what the yard leaves in it for a new raft. */
export const STORE_MOST = 1200;
export const STORE_START: Record<FuelKind, number> = { oil: 0, bio: 60 };
/** Litres a second the raft's pump delivers, as the game counts seconds: a hand-cranked drum pump's 30 L a minute would take all day. */
export const PUMP = 60;
/** Below this share of a tank or a battery the helm warns. */
export const LOW = 0.15;

export type Drive = "electric" | "liquid" | "wind";
export interface Energy {
	drive: Drive;
	/** A battery's kWh, or a tank's litres. Nothing, under sail. */
	holds: number;
	/** What the motor draws flat out: kW from a battery, litres an hour from a tank. */
	full: number;
	/** A liquid engine ticking over, as a share of flat out. */
	idle: number;
	/** kW a solar panel aboard makes under the high sun, clear. */
	solar: number;
	/** kW the hull draws under the water whatever the throttle: a sub's life support, lamps and pumps. */
	hotel: number;
	/** What she makes with the engine dead and oars or a paddle out, world units a second: 0 for a hull too heavy to row, or shut. */
	oars: number;
	unit: "kWh" | "L";
	/** The line on her card: where the figures are from. */
	about: string;
}

/**
 * Each boat's energy.
 *
 *  - Skiff: a 5 m open boat with a 3 kW electric outboard (a Torqeedo Cruise 3.0 or an ePropulsion Navy 3.0: 3 kW in,
 *    about a 6 hp petrol motor's push) on 10 kWh of lithium (two Torqeedo Power 48-5000s at 5 kWh each), under a
 *    hardtop of 2 m² of panel at the game's own 220 W/m² (blocks.ts): 0.45 kW. Oars in the rowlocks.
 *  - Tug: a Damen Stan Tug 1606 makes 11 kn free running on 900 kW; by the cube law the game's 6.2 kn takes 160 kW,
 *    and a marine diesel burns 0.25 L for a kWh (210 g/kWh at 0.84 kg/L): 40 L/h. She is fuelled for harbour work a
 *    day at a time from a drum: a 200 L day tank, not the real boat's 12.7 m³ of bunkers.
 *  - Speedboat: a 5.5 m runabout with a 115 hp four-stroke outboard, 39 L/h wide open (Mercury's own figures for the
 *    115 FourStroke), a 100 L tank under the sole. A paddle under the gunwale.
 *  - Jet ski: a three-seat runabout (a Sea-Doo GTI 130 or a Yamaha VX): a 60 L tank and 34 L/h wide open. A paddle.
 *  - Mini-sub: a two-seat U-Boat Worx or Triton carries about 20 kWh of lithium for four 1.5 kW thrusters and 1 kW of
 *    life support, lamps and pumps while she is under. No panel and no oars: she is charged at the raft.
 *  - Seaplane: a Cessna 185 Skywagon on floats: a 300 hp IO-520 burning 95 L/h at full power (26 US gal/h, full
 *    rich) and 55 at the cruise, with 240 L in the wings. A paddle, as every floatplane carries.
 *  - Sailboat: the wind.
 *
 * The craft after her are big, and their real tanks would not go in the raft's store (1,200 L), so the biggest are
 * given a tenth of their fuel and burn a tenth: a tank goes as far as it really does, and the store can fill it.
 *
 *  - MBR-2: an M-17 (a licence-built BMW VI) of 680 hp at about 190 L/h flat out, and some 560 L aboard: 650 km at
 *    the cruise. A paddle.
 *  - Be-12: two AI-20D turboprops at about 1,500 L/h together flat out, 11,000 L in the wings: given a tenth.
 *  - Be-200: two D-436TP jets at about 5,000 L/h flat out on the climb, 15,300 L (12,260 kg) aboard: given a tenth.
 *  - Lun: eight NK-87 turbofans; her fuel was never published. Given a tenth of what would take her the 2,000 km she
 *    was built to cross, at a burn to match: a long tank, and a thirsty one.
 *  - Blimp: two 80 hp Limbach L2000s at about 25 L/h each, 300 L aboard.
 *  - SSSR-V6: three 265 hp Maybach engines at about 75 L/h each; she flew 130 h on hers. Given a tenth.
 *  - Hovercraft: one 100 hp engine for lift and thrust at about 26 L/h, a 45 L tank. A paddle.
 *  - SR.N6: a 1,050 shp Rolls-Royce Gnome gas turbine at about 330 L/h, 1,000 L aboard.
 */
export const ENERGY: Record<VesselId, Energy> = {
	skiff: { drive: "electric", holds: 10, full: 3, idle: 0, solar: 0.45, hotel: 0, oars: 0.5, unit: "kWh", about: "3 kW electric outboard, 10 kWh, 0.45 kW of panel" },
	tug: { drive: "liquid", holds: 200, full: 40, idle: 0.05, solar: 0, hotel: 0, oars: 0, unit: "L", about: "160 kW diesel, 40 L/h flat out, 200 L day tank" },
	dinghy: { drive: "wind", holds: 0, full: 0, idle: 0, solar: 0, hotel: 0, oars: 0, unit: "L", about: "The wind" },
	speedboat: { drive: "liquid", holds: 100, full: 39, idle: 0.05, solar: 0, hotel: 0, oars: 0.35, unit: "L", about: "115 hp outboard, 39 L/h flat out, 100 L tank" },
	jetski: { drive: "liquid", holds: 60, full: 34, idle: 0.05, solar: 0, hotel: 0, oars: 0.35, unit: "L", about: "130 hp jet, 34 L/h flat out, 60 L tank" },
	sub: { drive: "electric", holds: 20, full: 6, idle: 0, solar: 0, hotel: 1, oars: 0, unit: "kWh", about: "Four 1.5 kW thrusters, 1 kW of life support under, 20 kWh" },
	plane: { drive: "liquid", holds: 240, full: 95, idle: 0.05, solar: 0, hotel: 0, oars: 0.3, unit: "L", about: "300 hp, 95 L/h at full power, 240 L in the wings" },
	mbr2: { drive: "liquid", holds: 560, full: 190, idle: 0.05, solar: 0, hotel: 0, oars: 0.25, unit: "L", about: "680 hp M-17 pusher, 190 L/h flat out, 560 L aboard" },
	be12: { drive: "liquid", holds: 1100, full: 150, idle: 0.06, solar: 0, hotel: 0, oars: 0, unit: "L", about: "Two AI-20D turboprops, 5,180 shp each" },
	be200: { drive: "liquid", holds: 1200, full: 500, idle: 0.06, solar: 0, hotel: 0, oars: 0, unit: "L", about: "Two D-436TP jets; scoops 12 t of water in 14 s" },
	lun: { drive: "liquid", holds: 1200, full: 700, idle: 0.06, solar: 0, hotel: 0, oars: 0, unit: "L", about: "Eight NK-87 turbofans, 297 kn in ground effect" },
	blimp: { drive: "liquid", holds: 300, full: 50, idle: 0.05, solar: 0, hotel: 0, oars: 0, unit: "L", about: "Two 80 hp engines, 50 L/h flat out, 300 L aboard" },
	v6: { drive: "liquid", holds: 1200, full: 225, idle: 0.05, solar: 0, hotel: 0, oars: 0, unit: "L", about: "Three 265 hp Maybachs; 130 h aloft in 1937" },
	hover: { drive: "liquid", holds: 45, full: 26, idle: 0.05, solar: 0, hotel: 0, oars: 0.2, unit: "L", about: "100 hp for lift and thrust, 26 L/h flat out, 45 L tank" },
	srn6: { drive: "liquid", holds: 1000, full: 330, idle: 0.05, solar: 0, hotel: 0, oars: 0, unit: "L", about: "1,050 shp Gnome gas turbine, 330 L/h flat out" },
};
/**
 * kW the raft's shore lead gives a battery lying beside it, while the base has power to spare: a 32 A three-phase charge
 * point is 22 kW, and the boat's charger takes 18. A flat skiff is full again in under a minute.
 */
export const SHORE = 18;

/** What is in a boat: litres of each fuel in a tank, or kWh in a battery. */
export interface Tank {
	bio: number;
	oil: number;
	kwh: number;
}
export const emptyTank = (): Tank => ({ bio: 0, oil: 0, kwh: 0 });
/** A boat as she is handed over: the battery charged, the tank full of oil (or of `kind`). */
export const fullTank = (id: VesselId, kind: FuelKind = "oil"): Tank => {
	const e = ENERGY[id];
	return { ...emptyTank(), ...(e.drive === "electric" ? { kwh: e.holds } : e.drive === "liquid" ? { [kind]: e.holds } : {}) };
};
/**
 * A tank as it was saved, fitted to what the boat holds now: a tank kept from when she held more is cut down to the
 * brim, its fuels in the proportion they were in.
 */
export const keptTank = (id: VesselId, [bio, oil, kwh]: readonly [number, number, number]): Tank => {
	const e = ENERGY[id];
	const [b, o, k] = [bio, oil, kwh].map((n) => (Number.isFinite(n) ? Math.max(0, n) : 0)) as [number, number, number];
	const over = e.drive === "liquid" && b + o > e.holds ? e.holds / (b + o) : 1;
	return { bio: b * over, oil: o * over, kwh: e.drive === "electric" ? Math.min(e.holds, k) : k };
};
/** Litres in a tank, of both fuels. */
export const litresIn = (tank: Tank) => tank.bio + tank.oil;
/** What a tank's fuel is worth in litres of oil. */
export const oilWorth = (tank: Tank) => tank.oil * FUELS.oil.energy + tank.bio * FUELS.bio.energy;
/** How full: 0 to 1. A sail is always 1. */
export const levelOf = (id: VesselId, tank: Tank) => {
	const e = ENERGY[id];
	return e.drive === "wind" ? 1 : Math.max(0, Math.min(1, (e.drive === "electric" ? tank.kwh : litresIn(tank)) / e.holds));
};

/** The sun at its height, in `daylightOf`'s measure (whose average over the day is 1). */
export const SUN_PEAK = Math.PI / (2 * (1 - DAWN + NIGHT));
/** kW a boat's panel makes: `sun` is `daylightOf(cycle) × sunOf(climate, storm)`, as the base's own panels are counted. */
export const solarOf = (id: VesselId, sun: number) => ENERGY[id].solar * Math.max(0, Math.min(1, sun / SUN_PEAK));

/**
 * What the motor draws at a throttle (−1 to 1): kW, or litres of oil an hour (bio-fuel goes faster by its energy).
 * `under` adds a sub's hotel load; `tuned` is the tug's tuned engine, a fifth more of everything.
 */
export const drawOf = (id: VesselId, throttle: number, more: { under?: boolean; tuned?: boolean } = {}) => {
	const e = ENERGY[id];
	if (e.drive === "wind") return 0;
	const t = Math.min(1, Math.abs(throttle));
	const hotel = more.under ? e.hotel : 0;
	if (t < 0.02) return hotel;
	return e.full * (more.tuned ? 1.2 : 1) * (e.idle + (1 - e.idle) * t ** 3) + hotel;
};
/** The most throttle a flat battery's panel alone will turn the motor at: the cube root of its share of full power. */
export const limpOf = (id: VesselId, sun: number) => {
	const e = ENERGY[id];
	return e.drive === "electric" && e.full > 0 ? Math.min(1, Math.cbrt(solarOf(id, sun) / e.full)) : 0;
};

export interface Ran {
	/** The throttle the motor could answer with, of what was asked: all of it, a panel's worth, or none. */
	throttle: number;
	/** Run dry, or flat, this frame or before it. */
	dead: boolean;
	/** kW the panel is putting in, and kW or L/h the motor is taking out. */
	solar: number;
	draw: number;
}
/**
 * One frame's running: takes what the throttle draws out of the tank, and puts in what the panel (and, lying beside a
 * raft with power, the shore lead: `shore` kW) makes. A liquid tank burns both its fuels in the proportion they are
 * mixed in. Says what throttle the motor could give.
 */
export const run = (id: VesselId, tank: Tank, throttle: number, dt: number, more: { sun?: number; under?: boolean; tuned?: boolean; shore?: number } = {}): Ran => {
	const e = ENERGY[id];
	const hours = Math.max(0, dt) / RUN_HOUR;
	if (e.drive === "wind") return { throttle, dead: false, solar: 0, draw: 0 };
	const draw = drawOf(id, throttle, more);
	if (e.drive === "liquid") {
		const worth = oilWorth(tank);
		const need = draw * hours;
		if (worth <= 1e-6 || need >= worth) {
			const dead = draw > 0 || worth <= 1e-6;
			if (dead) tank.bio = tank.oil = 0;
			return { throttle: dead ? 0 : throttle, dead, solar: 0, draw: dead ? 0 : draw };
		}
		const left = 1 - need / worth;
		tank.bio *= left;
		tank.oil *= left;
		return { throttle, dead: false, solar: 0, draw };
	}
	const solar = solarOf(id, more.sun ?? 0);
	const into = solar + (more.shore ?? 0);
	const flat = tank.kwh <= 1e-6;
	if (flat && draw > into) {
		// Flat: the panel turns the motor as far as it can, and nothing goes into the battery.
		const limp = limpOf(id, more.sun ?? 0);
		tank.kwh = 0;
		const asked = Math.abs(throttle);
		return { throttle: Math.sign(throttle) * Math.min(asked, limp), dead: true, solar, draw: Math.min(draw, solar) };
	}
	tank.kwh = Math.max(0, Math.min(e.holds, tank.kwh + (into - draw) * hours));
	return { throttle, dead: false, solar, draw };
};

/** Puts up to `litres` of a fuel in a tank; returns what went in. */
export const fill = (id: VesselId, tank: Tank, kind: FuelKind, litres: number) => {
	const e = ENERGY[id];
	if (e.drive !== "liquid") return 0;
	const took = Math.max(0, Math.min(litres, e.holds - litresIn(tank)));
	tank[kind] += took;
	return took;
};

/** A boat's speed with W alone held, world units a second. */
export const cruiseOf = (id: VesselId, laden = false) => FULL * VESSELS[id].power * CRUISE * (laden ? LADEN : 1);
/**
 * How far what is in a tank takes her at the cruise, in world units: `Infinity` under sail, or while her panel makes
 * more than the motor takes. A sub's is on the surface.
 */
export const rangeOf = (id: VesselId, tank: Tank, more: { sun?: number; laden?: boolean; tuned?: boolean } = {}) => {
	const e = ENERGY[id];
	if (e.drive === "wind") return Infinity;
	const draw = drawOf(id, CRUISE, more);
	const net = e.drive === "electric" ? draw - solarOf(id, more.sun ?? 0) : draw;
	if (net <= 0) return Infinity;
	const hours = (e.drive === "electric" ? tank.kwh : oilWorth(tank)) / net;
	return hours * RUN_HOUR * cruiseOf(id, more.laden) * (more.tuned ? 1.2 : 1);
};
/** Each boat's range on a full tank of oil (or a full battery in the dark) at the cruise, in metres as the chart counts them. */
export const RANGE_M = Object.fromEntries((Object.keys(ENERGY) as VesselId[]).map((id) => [id, rangeOf(id, fullTank(id)) * METRE])) as Record<VesselId, number>;
/** A range as the helm says it: "2.4 km", "850 m", or nothing to say for one without end. */
export const rangeText = (units: number) => {
	if (!Number.isFinite(units)) return "";
	const m = units * METRE;
	return m >= 10000 ? `${Math.round(m / 1000)} km` : m >= 1000 ? `${(Math.round(m / 100) / 10).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`;
};

/**
 * A tow home from a salvage tug: a callout, and so much for each hundred metres she has to bring the boat. A
 * colonist who cannot pay is brought in all the same and pays what they have.
 */
export const TOW_FEE = { callout: 5, per100m: 1 } as const;
export const towFee = (units: number) => TOW_FEE.callout + Math.round((units * METRE) / 100) * TOW_FEE.per100m;

/** The tanks as saved: each boat's, the raft's store, the cans carried, and which boats were given without being learned. */
export interface FuelSave {
	vessel: VesselId;
	tanks: Partial<Record<VesselId, [bio: number, oil: number, kwh: number]>>;
	store: [bio: number, oil: number];
	cans: [bio: number, oil: number];
	given?: VesselId[];
}
