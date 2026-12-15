/**
 * A base's economy, as plain arithmetic with nothing drawn: what is made, eaten and drunk each shift, and the words
 * that say so when something is hovered. The game hands it the base as numbers and reads back a flow.
 *
 * Everything is made by the parts built with the kit (`kitSupply`), the seabed's kelp and rigs, and the larder.
 * Residents are the settlers the bunks berth: they eat, drink and draw power, and pay nothing. Short of power, food or
 * water, mood falls.
 */
import { NEEDS } from "./blocks";
import { ITEMS } from "./saga";
import { START } from "./size";
import { FED, LOSS, SHARK_IDLE } from "./survive";
import {
	CORAL_MOOD,
	CORAL_MOST,
	BLACKOUT,
	DAWN,
	DAY_SECONDS,
	FOOD_EACH,
	HUNGER,
	KELP_FOOD,
	LARDER,
	type MapSpec,
	type ModeSpec,
	NIGHT,
	RIG_HOLD,
	RIG_PAY,
	RIG_POWER,
	type Site,
	STORM_SUN,
	ANCHOR_HOLDS,
	FOUNDATION_HOLDS,
	shown,
} from "./world";

/**
 * What the parts built with the kit (blocks.ts) give the base each shift: power made, power drawn, food from parts
 * that need no power (mussel and kelp lines, planters), and food from parts that run on it (hydroponic beds), which
 * grows as far as the base's power runs them. Of the power made, `solar` and `wind` are what panels and turbines make
 * on the average day, which the base turns with its weather and the hour; `power` is the rest (wave floats), as
 * steady. `water` is rain caught in tanks and `pumped` what the membranes make at full power. `carry` is the share of
 * the panels' night the battery banks hold.
 */
export interface KitSupply {
	power: number;
	draw: number;
	food: number;
	grown: number;
	solar?: number;
	wind?: number;
	water?: number;
	pumped?: number;
	carry?: number;
}

/**
 * The builder counts by the real day (kWh, kg, m³, from docs/sea-facts.md); the base counts in its own units a shift.
 * They are turned through the one thing they share, a person:
 * - Power. 1 power a shift is what 5 people use in a day, at `NEEDS.power` (3 kWh) each: 15 kWh. A solar panel's
 *   1.8 kWh is 0.12; a wave float's 48 kWh is 3.2.
 * - Food. A resident eats `FOOD_EACH` (0.2) a shift, and a person needs `NEEDS.food` (1.8 kg) a day, so 1 food a shift
 *   is 9 kg a day. A mussel line's 0.25 kg is 0.028.
 * - Water. A resident uses `WATER_EACH` (0.2) a shift, and a person needs `NEEDS.water` (0.1 m³) a day, so 1 water a
 *   shift is 0.5 m³ a day. A reverse-osmosis unit's 1 m³ is 2.
 * So whatever the builder says a part keeps, it keeps as many residents in the base: no more, and no less.
 */
export const KWH_PER_POWER = NEEDS.power * 5;
export const KG_PER_FOOD = NEEDS.food / FOOD_EACH;
/** Water one resident drinks, cooks and washes with each shift, as food is eaten. */
export const WATER_EACH = 0.2;
export const M3_PER_WATER = NEEDS.water / WATER_EACH;
/** Mood every household loses when the base has no water at all; a part-watered base loses a share. */
export const THIRST = 0.3;
/**
 * The sun just now against the day's average, by the point of the day (0 to 1): up at dawn, highest midway, down as
 * night falls, nothing in the dark. Its average over the day is 1, so a panel's day's figure is kept.
 */
export const daylightOf = (cycle: number) => {
	const span = 1 - DAWN + NIGHT;
	const up = ((((cycle - DAWN) % 1) + 1) % 1) / span;
	return up >= 1 ? 0 : Math.sin(Math.PI * up) / ((span * 2) / Math.PI);
};
/**
 * The share of a day's sun that a battery bank must hold for the panels to give their average round the clock: what
 * falls short of the average after dark and at either end of the day. About a third.
 */
export const NIGHT_STORE = Array.from({ length: 1000 }, (_, n) => Math.max(0, 1 - daylightOf((n + 0.5) / 1000))).reduce((a, b) => a + b, 0) / 1000;
/** A day's figures from the builder (blocks.ts `systems`) as the base's, a shift. Every bed's sleeper draws power. */
export const kitSupply = (s: { made: number; used: number; foodFree: number; foodPowered: number; solar?: number; wind?: number; rain?: number; pumped?: number; bank?: number; beds?: number }): KitSupply => {
	const [solar, wind] = [s.solar ?? 0, s.wind ?? 0];
	return {
		power: (s.made - solar - wind) / KWH_PER_POWER,
		draw: (s.used + (s.beds ?? 0) * NEEDS.power) / KWH_PER_POWER,
		food: s.foodFree / KG_PER_FOOD,
		grown: s.foodPowered / KG_PER_FOOD,
		solar: solar / KWH_PER_POWER,
		wind: wind / KWH_PER_POWER,
		water: (s.rain ?? 0) / M3_PER_WATER,
		pumped: (s.pumped ?? 0) / M3_PER_WATER,
		carry: solar > 0 ? Math.min(1, (s.bank ?? 0) / (solar * NIGHT_STORE)) : 0,
	};
};
/** What the panels built with the kit make just now against their day's average: the climate's sun and the storm, and the hour as far as no battery carries it. */
export const kitSunOf = (base: { sun: number; daylight?: number; kit?: KitSupply }) => base.sun * ((base.kit?.carry ?? 0) + (1 - (base.kit?.carry ?? 0)) * (base.daylight ?? 1));

/** A number for a label: whole above ten, one decimal under. */
export const fmt = (v: number) => String(Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
const times = (v: number) => `×${(Math.round(v * 100) / 100).toString()}`;
const mood = (v: number) => `${v > 0 ? "+" : "−"}${fmt(Math.abs(v) * 100)}`;
const lines = (list: (string | false | 0 | null | undefined)[]) => list.filter(Boolean) as string[];

/** What can be built on the seabed, at a spot `fish` and `ore` rich (0 to 1). */
export const seabedLines = (kind: string, fish: number, ore: number, where: string, foul = ""): string[] => seabedBase(kind, fish, ore, where).concat(kind === "kelp" || kind === "habitat" || kind === "coral" ? [foul || "Keep it clear of Oil Rigs (8 m)"] : []);
const seabedBase = (kind: string, fish: number, ore: number, where: string): string[] => {
	if (kind === "kelp") return [`Lands ${fmt(KELP_FOOD * (0.5 + fish))} food / shift ${where}`, "No jobs, no power", "Eases ecosystem strain"];
	if (kind === "habitat") return ["Shelters fish", "Eases ecosystem strain"];
	if (kind === "rig")
		return [
			`Makes ${RIG_POWER} power for your base within ${shown(6)} m`,
			`Oil: ${fmt(RIG_PAY * (0.5 + ore))} barrels / shift ${where}, for the fuel tank`,
			`Oil piles up, to ${RIG_HOLD}: tap the water over it to collect, or a Drone dock does`,
			`Within ${shown(8)} m: reefs and kelp spoiled`,
			"Mood −3 each, to −12 · adds ecosystem strain",
		];
	if (kind === "coral") return ["Shelters fish", `Mood +${fmt(CORAL_MOOD * 100)} each, to +${fmt(CORAL_MOST * 100)}`, "Eases ecosystem strain"];
	if (kind === "foundation") return ["Goes under your base", "What you've built is never lost to a tidal wave", `Holds ${FOUNDATION_HOLDS * 10} cells of what you've built against the current, and cannot be hauled up`];
	if (kind === "anchor") return ["Goes under your base", `Holds ${ANCHOR_HOLDS * 10} cells of what you've built against the current`, "A base with less hold than it needs drags; with none down it drifts", "Sea: haul every anchor up to drift on purpose, drop them to stop"];
	return [];
};

/** A climate's numbers, and what can be built only there (`seabed`: the seabed builds, which this file does not know). */
export const climateLines = (map: MapSpec, seabed: readonly { label: string; only?: string }[] = []): string[] => {
	const only = seabed.filter((b) => b.only === map.id).map((b) => b.label);
	return lines([
		`Fish ${times(map.fish)} · Ore ${times(map.mine)} · Crops ${times(map.crops)}`,
		`Solar ${times(map.light)} · Waves ${times(map.calm)}`,
		lines([map.mood !== 0 && `Mood ${mood(map.mood)}`, `Storms ${Math.round(map.storms * 100)}% of the time`]).join(" · "),
		only.length > 0 && `Only here: ${only.join(", ")}`,
	]);
};

/** A difficulty: lives, how long a meal lasts, when the shark comes, what a lost life costs, and how the base is priced and paid. */
export const modeLines = (mode: ModeSpec): string[] =>
	mode.creative
		? ["Everything is learned and free", "Nothing can kill", "Never hungry", "Nobody leaves"]
		: [
				`${START.life} lives${mode.mends ? " · one back each dawn" : ""}`,
				`A fish lasts ${Math.round(((ITEMS.fish.eat ?? 0) / FED) * (DAY_SECONDS / mode.hunger))} s · Fed lasts ${Math.round(DAY_SECONDS / mode.hunger)} s`,
				`A shark comes after ${Math.round(1 / (SHARK_IDLE * mode.shark))} s in open water · the first only circles`,
				`A lost life takes ${Math.round(LOSS * 100)}% of the bag · the last takes all of it`,
				lines([mode.mood !== 0 && `Mood ${mood(mode.mood)}`, `A sad household leaves after ${mode.patience} s`]).join(" · "),
			];

/** A survey site: how rich its water, ground and soil are in this climate, and how sheltered it is. */
export const siteLines = (site: Site, map: MapSpec): string[] => [
	`Fish ${times(site.fish * map.fish)} · Ore ${times(site.ore * map.mine)} · Soil ${times(site.soil * map.crops)}`,
	`Waves ${times(site.calm * map.calm)}${site.calm < 0.7 ? " · sheltered by land" : ""}`,
];

/** The sun a solar panel gets: the climate's, less in a storm. */
export const sunOf = (map: MapSpec, storm: boolean) => map.light * (storm ? STORM_SUN : 1);

/** The base as the kit-only flow sees it. */
export interface Base {
	/** Residents with a berth. */
	residents: number;
	/** What the sun here is worth against ordinary seas just now (the storm in it), and the wind against a clear day. */
	sun: number;
	wind: number;
	/** The sun just now against the day's average (`daylightOf`); 1 when left out. */
	daylight?: number;
	/** What the parts built with the kit give and take this shift (`kitSupply`). */
	kit?: KitSupply;
	/** Kelp farms and oil rigs on the seabed, each counted by how rich its spot is. */
	kelp: number;
	rigs: number;
	/** Food kept from hand fishing: eaten only when a shift runs short. */
	larder?: number;
	/** Lanes: power and food brought in from other bases this shift, and spare food sent out. */
	powerIn?: number;
	foodIn?: number;
	foodOut?: number;
}

/** One shift of a base, kit only. */
export interface KitFlow {
	powerMade: number;
	powerUsed: number;
	powered: number;
	foodMade: number;
	foodEaten: number;
	fed: number;
	foodSpare: number;
	foodOut: number;
	waterMade: number;
	waterDrunk: number;
	watered: number;
	partsSun: number;
	partsWind: number;
	powerBy: { rigs: number; lanes: number; parts: number };
	/** Where the power goes and where the water comes from: all of it the parts', on a base built with the kit. */
	powerTo: { parts: number };
	waterBy: { parts: number };
	foodBy: { kelp: number; larder: number; lanes: number; parts: number };
	larderUsed: number;
}

/** The share of a tidal wave's losses a beacon leaves. */
export const BEACON_WAVE = 0.5;

/** One shift of a base built with the kit. Nothing is changed. */
export const kitFlowOf = (base: Base): KitFlow => {
	const kit = base.kit ?? { power: 0, draw: 0, food: 0, grown: 0 };
	const [partsSun, partsWind] = [kitSunOf({ sun: base.sun, daylight: base.daylight, kit }), base.wind];
	const parts = kit.power + (kit.solar ?? 0) * partsSun + (kit.wind ?? 0) * partsWind;
	const powerBy = { rigs: base.rigs * RIG_POWER, lanes: base.powerIn ?? 0, parts };
	const powerMade = powerBy.rigs + powerBy.lanes + powerBy.parts;
	const powerUsed = kit.draw;
	const powered = powerUsed ? Math.min(1, powerMade / powerUsed) : 1;
	const foodBy = { kelp: base.kelp * KELP_FOOD, larder: 0, lanes: base.foodIn ?? 0, parts: kit.food + kit.grown * powered };
	const landed = foodBy.kelp + foodBy.lanes + foodBy.parts;
	const foodEaten = base.residents * FOOD_EACH;
	const larderUsed = Math.min(base.larder ?? 0, Math.max(0, foodEaten - landed));
	foodBy.larder = larderUsed;
	const foodMade = landed + larderUsed;
	const waterMade = (kit.water ?? 0) + (kit.pumped ?? 0) * powered;
	const waterDrunk = base.residents * WATER_EACH;
	return {
		powerMade,
		powerUsed,
		powered,
		foodMade,
		foodEaten,
		fed: foodEaten ? Math.min(1, foodMade / foodEaten) : 1,
		foodSpare: Math.max(0, landed - foodEaten - (base.foodOut ?? 0)),
		foodOut: base.foodOut ?? 0,
		waterMade,
		waterDrunk,
		watered: waterDrunk ? Math.min(1, waterMade / waterDrunk) : 1,
		partsSun,
		partsWind,
		powerBy,
		powerTo: { parts: powerUsed },
		waterBy: { parts: waterMade },
		foodBy,
		larderUsed,
	};
};

/** What takes mood off the base when it runs short. */
export const kitShortages = (flow: KitFlow) => ({
	Hungry: -HUNGER * (1 - flow.fed),
	"No power": -BLACKOUT * (1 - flow.powered),
	Thirsty: -THIRST * (1 - flow.watered),
});

/** The readouts, explained, for a base built with the kit. */
export const kitExplain = {
	power: (flow: KitFlow): string[] =>
		lines([
			`Made ${fmt(flow.powerMade)}: ${lines([flow.powerBy.parts > 0 && `parts ${fmt(flow.powerBy.parts)}`, flow.powerBy.rigs > 0 && `rigs ${fmt(flow.powerBy.rigs)}`, flow.powerBy.lanes > 0 && `lanes ${fmt(flow.powerBy.lanes)}`]).join(" · ") || "none"}`,
			`Needed ${fmt(flow.powerUsed)}: the machines, and every sleeper's ${NEEDS.power} kWh a day`,
			flow.powered < 1 ? `Short: what runs on power runs at ${Math.round(flow.powered * 100)}%` : "Enough: nothing is slowed",
			flow.powered < 1 && `Mood −${fmt(BLACKOUT * 100 * (1 - flow.powered))}. Build solar panels, turbines or a wave float`,
			flow.powerBy.parts > 0 && `Now: panels ×${fmt(flow.partsSun)} · turbines ×${fmt(flow.partsWind)} of the average day`,
		]),
	food: (flow: KitFlow, larder = 0): string[] =>
		lines([
			`Made ${fmt(flow.foodMade)}: ${lines([flow.foodBy.parts > 0 && `parts ${fmt(flow.foodBy.parts)}`, flow.foodBy.kelp > 0 && `kelp ${fmt(flow.foodBy.kelp)}`, flow.foodBy.larder > 0 && `larder ${fmt(flow.foodBy.larder)}`, flow.foodBy.lanes > 0 && `lanes ${fmt(flow.foodBy.lanes)}`]).join(" · ") || "none"}`,
			flow.foodOut > 0 && `Sent down the lanes: ${fmt(flow.foodOut)}`,
			`Needed ${fmt(flow.foodEaten)}: each resident eats ${FOOD_EACH} a shift`,
			flow.fed < 1 ? `Short: mood −${fmt(HUNGER * 100 * (1 - flow.fed))}. Fish by hand, or build planters, beds and lines` : `Spare ${fmt(flow.foodSpare)}`,
			`Larder ${fmt(larder)} / ${LARDER}: filled by fishing by hand, eaten only when a shift runs short`,
		]),
	water: (flow: KitFlow): string[] =>
		lines([
			`Made ${fmt(flow.waterMade)}: rain into the tanks and the membranes`,
			`Needed ${fmt(flow.waterDrunk)}: each resident uses ${WATER_EACH} a shift, ${Math.round(NEEDS.water * 1000)} litres a day`,
			flow.watered < 1 ? `Short: mood −${fmt(THIRST * 100 * (1 - flow.watered))}. Build reverse osmosis, or a water tank under roofs` : `Spare ${fmt(flow.waterMade - flow.waterDrunk)}`,
		]),
};
