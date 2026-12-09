import { describe, expect, it } from "vitest";
import { createBlocks, NEEDS, PARTS } from "@/game/blocks";
import {
	type Base,
	BEACON_TRADE,
	climateLines,
	daylightOf,
	fmt,
	KG_PER_FOOD,
	kitExplain,
	kitFlowOf,
	kitShortages,
	kitSunOf,
	kitSupply,
	kitTradeOf,
	KWH_PER_POWER,
	M3_PER_WATER,
	modeLines,
	NIGHT_STORE,
	RENT_EACH,
	seabedLines,
	siteLines,
	STALL,
	stallTrade,
	taxLines,
	THIRST,
	WATER_EACH,
} from "@/game/economy";
import { SEABED } from "@/game/seabed";
import { START, type TierView, tierGoals } from "@/game/tiers";
import { BLACKOUT, FOOD_EACH, MAPS, MODES, siteAt, STORM_SUN, WIND } from "@/game/world";

const books = { fishTax: 10, mineTax: 10, lift: 1 };
const base = (over: Partial<Base> = {}): Base => ({ residents: 0, sun: 1, wind: 1, kelp: 0, rigs: 0, rigOre: 0, ...over });
/** The power the parts built with the kit make, as a base's flow counts it. */
const partsPower = (over: Partial<Base>) => kitFlowOf(base(over)).powerBy.parts;

describe("the labels", () => {
	const clean = (lines: string[]) => {
		for (const line of lines) {
			expect(line).not.toMatch(/NaN|undefined|Infinity|null|\[object/);
			expect(line.length).toBeGreaterThan(0);
		}
	};

	it("put each tax into words", () => {
		for (const which of ["tax", "fishTax", "mineTax"] as const) {
			clean(taxLines(which));
			expect(taxLines(which).join(), which).not.toMatch(/pen|mine|port|harbour|deck/i);
			// What a point of tax costs in mood is the same for every town: nobody governs it otherwise.
			expect(taxLines(which)[1]).toBe("Each point above 10%: mood −1.5");
			expect(taxLines(which)[2]).toBe("Each point below 10%: mood +1");
			expect(taxLines(which)).toHaveLength(3);
		}
		expect(taxLines("fishTax")[0]).not.toBe(taxLines("mineTax")[0]);
	});

	it("put each climate, mode, seabed build and site into words", () => {
		for (const map of MAPS) {
			clean(climateLines(map, SEABED));
			clean(
				siteLines(
					siteAt(20, 30, () => false),
					map,
				),
			);
			const only = SEABED.filter((b) => b.only === map.id).map((b) => b.label);
			if (only.length) expect(climateLines(map, SEABED).at(-1)).toBe(`Only here: ${only.join(", ")}`);
		}
		// A difficulty is told as the one game meets it: lives, how long a meal lasts, when the shark comes, what a lost life costs, then how the town is priced, paid and kept.
		for (const mode of MODES) clean(modeLines(mode));
		const told = (id: string) => modeLines(MODES.find((mode) => mode.id === id) as (typeof MODES)[number]);
		expect(told("easy")).toEqual([
			"3 lives · one back each dawn",
			"A fish lasts 88 s · Fed lasts 350 s",
			"A shark comes after 139 s in open water · the first only circles",
			"A lost life takes 50% of the bag · the last takes all of it",
			"Prices ×0.8 · Income ×1.2",
			"Mood +10 · A sad household leaves after 120 s",
		]);
		expect(told("medium")).toEqual([
			"3 lives",
			"A fish lasts 53 s · Fed lasts 210 s",
			"A shark comes after 83 s in open water · the first only circles",
			"A lost life takes 50% of the bag · the last takes all of it",
			"Prices ×1 · Income ×1",
			"A sad household leaves after 80 s",
		]);
		expect(told("hard")[1]).toBe("A fish lasts 40 s · Fed lasts 162 s");
		expect(told("hard").slice(4)).toEqual(["Prices ×1.25 · Income ×0.9", "Mood −5 · A sad household leaves after 55 s"]);
		expect(told("creative")).toEqual(["Everything is learned and free", "Nothing can kill", "Never hungry", "Nobody leaves"]);
		for (const mode of MODES.filter((m) => !m.creative)) {
			expect(modeLines(mode)).toHaveLength(6);
			expect(modeLines(mode)[0]?.startsWith(`${START.life} lives`), mode.id).toBe(true);
			expect(modeLines(mode).join()).not.toMatch(/Start with|Crops/);
		}
		expect(MODES.map((mode) => [mode.hunger, mode.shark])).toEqual([
			[0.6, 0.6],
			[1, 1],
			[1.3, 1.3],
			[1, 1],
		]);
		for (const s of SEABED) {
			const lines = seabedLines(s.id, 0.5, 0.5, books, "here");
			expect(lines.length, s.id).toBeGreaterThan(0);
			clean(lines);
			// Nothing the seabed says is about the hex decks there used to be.
			expect(lines.join(), s.id).not.toMatch(/deck|pen|Mining/);
		}
		const site = siteAt(20, 30, () => false);
		expect(siteLines(site, MAPS[0]!)).toHaveLength(2);
	});

	it("round for a label: whole above ten, one decimal under", () => {
		expect([fmt(12.4), fmt(9.96), fmt(3.14), fmt(0), fmt(-12.6), fmt(-0.26)]).toEqual(["12", "10", "3.1", "0", "-13", "-0.3"]);
	});
});
describe("parts built by hand", () => {
	const part = (id: string) => PARTS.find((p) => p.id === id) as { power?: number; food?: number };
	it("are turned from a day's kWh and kg into the base's units a shift through what one person needs", () => {
		// 1 power a shift is what five people use in a day, and a person needs 3 kWh a day: 15 kWh.
		expect(KWH_PER_POWER).toBeCloseTo(NEEDS.power * 5, 9);
		expect(KWH_PER_POWER).toBeCloseTo(15, 9);
		// A resident eats 0.2 a shift, and a person 1.8 kg a day: 1 a shift is 9 kg a day.
		expect(KG_PER_FOOD).toBeCloseTo(NEEDS.food / FOOD_EACH, 9);
		expect(KG_PER_FOOD).toBeCloseTo(9, 9);
		expect(kitSupply({ made: 15, used: 4.5, foodFree: 1.8, foodPowered: 0.9 })).toMatchObject({ power: 1, draw: 0.3, food: 0.2, grown: 0.1, solar: 0, wind: 0, water: 0, pumped: 0 });
		// A person needs 0.1 m³ a day and a resident uses 0.2 a shift: 1 water a shift is 0.5 m³ a day.
		expect(M3_PER_WATER).toBeCloseTo(NEEDS.water / WATER_EACH, 9);
		expect(M3_PER_WATER).toBeCloseTo(0.5, 9);
		expect(kitSupply({ made: 0, used: 0, foodFree: 0, foodPowered: 0, rain: 0.5, pumped: 1 })).toMatchObject({ water: 1, pumped: 2 });
		// What keeps one person in the builder keeps one resident in the base.
		const one = kitSupply({ made: NEEDS.power, used: 0, foodFree: NEEDS.food, foodPowered: 0, rain: NEEDS.water });
		expect(one.food).toBeCloseTo(FOOD_EACH, 9);
		expect(one.water).toBeCloseTo(WATER_EACH, 9);
		expect(one.power).toBeCloseTo(1 / 5, 9);
	});

	it("add their power and food to the base's, draw power, and grow on the base's power", () => {
		const blocks = createBlocks();
		for (let n = 0; n < 4; n++) blocks.put(n, 0, 0, "solar");
		for (let n = 0; n < 8; n++) blocks.put(n, -3, 2, "mussel");
		blocks.put(9, 0, 0, "bed");
		const s = blocks.systems();
		expect(s.foodFree).toBeCloseTo(8 * 0.25, 6);
		expect(s.foodPowered).toBeCloseTo(0.2, 6);
		const kit = kitSupply(s);
		const flow = kitFlowOf(base({ residents: 5, kit }));
		expect(flow.powerBy.parts).toBeCloseTo((4 * 1.8) / 15, 9);
		expect(flow.powerTo.parts).toBeCloseTo(0.6 / 15, 9);
		expect(Object.values(flow.powerBy).reduce((a, b) => a + b, 0)).toBeCloseTo(flow.powerMade);
		// Short of power, the bed grows the share there is; the mussels need none.
		const dark = kitFlowOf(base({ residents: 5, kit: { ...kit, power: 0, solar: 0 } }));
		expect(dark.powered).toBe(0);
		expect(dark.foodBy.parts).toBeCloseTo(2 / 9, 9);
		expect(flow.powered).toBe(1);
		expect(flow.foodBy.parts).toBeCloseTo(2.2 / 9, 9);
	});
});

describe("panels and turbines built by hand", () => {
	it("follow the sun through the day, which averages out to their day's figure", () => {
		const day = Array.from({ length: 2000 }, (_, n) => daylightOf((n + 0.5) / 2000));
		expect(day.reduce((a, b) => a + b, 0) / day.length).toBeCloseTo(1, 3);
		// Nothing in the dark, most around midday, and a little at either end of the day.
		expect(daylightOf(0.8)).toBe(0);
		expect(daylightOf(0.3)).toBeGreaterThan(1.9);
		expect(daylightOf(0.95)).toBeGreaterThan(0);
		expect(daylightOf(0.95)).toBeLessThan(0.5);
		// About a third of a day's sun has to be stored to give the average round the clock.
		expect(NIGHT_STORE).toBeGreaterThan(0.3);
		expect(NIGHT_STORE).toBeLessThan(0.37);
	});

	it("make power by the climate's sun, the storm and the hour; turbines by the wind; a wave float steadily", () => {
		const blocks = createBlocks();
		for (let n = 0; n < 4; n++) blocks.put(n, 0, 0, "solar");
		blocks.put(5, 0, 0, "wind");
		blocks.put(6, -2, 0, "wave");
		const s = blocks.systems();
		expect(s).toMatchObject({ solar: 4 * 1.8, wind: 2.4 });
		expect(s.made).toBeCloseTo(4 * 1.8 + 2.4 + 48, 9);
		const kit = kitSupply(s);
		expect(kit.carry).toBe(0);
		const at = (extra: Partial<Base>) => partsPower({ kit, ...extra });
		// On an ordinary day at its average hour, what the builder says.
		expect(at({})).toBeCloseTo(s.made / KWH_PER_POWER, 9);
		const [sun, wind, wave] = [(4 * 1.8) / KWH_PER_POWER, 2.4 / KWH_PER_POWER, 48 / KWH_PER_POWER];
		// At night the panels make nothing; at midday twice their average and more.
		expect(at({ daylight: 0 })).toBeCloseTo(wind + wave, 9);
		expect(at({ daylight: daylightOf(0.3) })).toBeCloseTo(sun * daylightOf(0.3) + wind + wave, 9);
		// In a storm half the sun and twice the wind, as the sun and the wind are; a sunnier climate more.
		const storm = kitFlowOf(base({ kit, sun: STORM_SUN, wind: WIND.Storm }));
		expect(storm.powerBy.parts).toBeCloseTo(sun * STORM_SUN + wind * WIND.Storm + wave, 9);
		expect(storm.partsSun).toBeCloseTo(STORM_SUN, 9);
		expect(storm.partsWind).toBe(WIND.Storm);
		expect(at({ sun: 1.2 })).toBeCloseTo(sun * 1.2 + wind + wave, 9);
		// The base's power counts them as they are now.
		const night = kitFlowOf(base({ kit, daylight: 0 }));
		expect(night.powerMade).toBeCloseTo(night.powerBy.parts, 9);
	});

	it("are carried through the night by battery banks, as far as the banks hold", () => {
		const blocks = createBlocks();
		for (let n = 0; n < 20; n++) blocks.put(n, 0, 0, "solar");
		blocks.put(0, 0, 2, "battery");
		const s = blocks.systems();
		expect(s.bank).toBe(20);
		// 36 kWh of sun a day wants some 12 kWh held over: one bank of 20 carries it all.
		const kit = kitSupply(s);
		expect(kit.carry).toBe(1);
		expect(partsPower({ kit, daylight: 0 })).toBeCloseTo((20 * 1.8) / KWH_PER_POWER, 9);
		// Still by the storm: a battery stores the sun there is, it makes none.
		expect(kitSunOf({ kit, daylight: 0, sun: STORM_SUN })).toBeCloseTo(STORM_SUN, 9);
		// Twice the panels on the same bank: about half of their night is carried.
		for (let n = 0; n < 20; n++) blocks.put(n, 0, 4, "solar");
		const half = kitSupply(blocks.systems());
		expect(half.carry).toBeCloseTo(20 / (72 * NIGHT_STORE), 9);
		expect(kitSunOf({ sun: 1, kit: half, daylight: 0 })).toBeCloseTo(half.carry ?? 0, 9);
	});
});

/** A base as the tiers count it, with what it makes and uses of each supply. */
const tierView = (flow: ReturnType<typeof kitFlowOf>): TierView => ({
	residents: 0,
	cells: 0,
	machines: 0,
	renown: 0,
	food: { made: flow.foodMade, needed: flow.foodEaten },
	power: { made: flow.powerMade, needed: flow.powerUsed },
	water: { made: flow.waterMade, needed: flow.waterDrunk },
	afloat: true,
	below: 0,
});
const supplyGoal = (flow: ReturnType<typeof kitFlowOf>, supply: "Food" | "Power" | "Water") => tierGoals(3, tierView(flow)).items.find((item) => item.label.startsWith(supply));

describe("water", () => {
	it("short, every household's mood falls, and a tier's goal says so", () => {
		const dry = kitFlowOf(base({ residents: 10 }));
		expect(dry.waterMade).toBe(0);
		expect(kitShortages(dry).Thirsty).toBeCloseTo(-THIRST);
		const half = kitFlowOf(base({ residents: 10, kit: { power: 0, draw: 0, food: 0, grown: 0, water: 1 } }));
		expect(half.watered).toBeCloseTo(0.5, 9);
		expect(kitShortages(half).Thirsty).toBeCloseTo(-THIRST / 2);
		expect(supplyGoal(half, "Water")).toEqual({ label: `Water ${fmt(half.waterMade)} / ${fmt(half.waterDrunk)}`, done: false });
		expect(supplyGoal(kitFlowOf(base({ residents: 5, kit: { power: 0, draw: 0, food: 0, grown: 0, water: 1 } })), "Water")?.done).toBe(true);
		expect(kitExplain.water(half).some((line) => line.startsWith("Short: mood −15"))).toBe(true);
	});

	it("parts add to it: rain off roofs into a tank, and a membrane as far as the base's power runs it", () => {
		const blocks = createBlocks();
		for (let n = 0; n < 19; n++) blocks.put(n, 1, 0, "roof");
		// No tank, no rain caught.
		expect(blocks.systems().rain).toBe(0);
		blocks.put(0, 0, 2, "tank");
		const caught = blocks.systems();
		expect(caught.rain).toBeCloseTo(19 * ((2.25 * 0.9) / 365), 9);
		expect(caught.water).toBeCloseTo(caught.rain, 9);
		expect(caught.rain).toBeGreaterThan(NEEDS.water);
		blocks.put(2, 0, 2, "desal");
		const s = blocks.systems();
		expect(s.pumped).toBe(1);
		const kit = kitSupply(s);
		expect(kit.water).toBeCloseTo(caught.rain / M3_PER_WATER, 9);
		expect(kit.pumped).toBeCloseTo(2, 9);
		const lit = kitFlowOf(base({ kit, powerIn: 10 }));
		expect(lit.powered).toBe(1);
		expect(lit.waterBy.parts).toBeCloseTo((kit.water ?? 0) + 2, 9);
		// With no power for it, the membrane stops and the rain still runs.
		const dark = kitFlowOf(base({ residents: 5, kit: { ...kit, power: 0 } }));
		expect(dark.powered).toBeLessThan(1);
		expect(dark.waterBy.parts).toBeCloseTo((kit.water ?? 0) + 2 * dark.powered, 9);
	});
});

describe("bunks built by hand", () => {
	it("draw power for whoever sleeps in them", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "bunk");
		blocks.put(1, 0, 0, "bunk");
		const s = blocks.systems();
		expect(kitSupply({ ...s, beds: s.beds }).draw).toBeCloseTo((4 * NEEDS.power) / KWH_PER_POWER, 9);
		// Five sleepers draw 1 a shift: a day's power for five people.
		expect(kitSupply({ made: 0, used: 0, foodFree: 0, foodPowered: 0, beds: 5 }).draw).toBeCloseTo(1, 9);
	});
});

describe("the kit-only flow", () => {
	// Ten panels, two hydroponic beds and four mussel lines, and the bunks for four.
	const kit = kitSupply({ made: 18, used: 1.2, foodFree: 1, foodPowered: 0.4, solar: 18, bank: 20, rain: 0.2, pumped: 0, beds: 4 });

	it("makes nothing and needs nothing with nothing built and nobody aboard", () => {
		const flow = kitFlowOf(base());
		expect(flow).toMatchObject({ powerMade: 0, powerUsed: 0, powered: 1, foodMade: 0, foodEaten: 0, fed: 1, waterMade: 0, watered: 1, foodSpare: 0 });
	});

	it("counts only what the kit, the seabed, the lanes and the larder make", () => {
		const flow = kitFlowOf(base({ residents: 4, kit, kelp: 1, rigs: 1, powerIn: 2, foodIn: 1 }));
		expect(flow.powerBy.parts).toBeCloseTo(kit.power + (kit.solar ?? 0) * kitSunOf({ sun: 1, kit } as never), 9);
		expect(flow.powerBy.rigs).toBeGreaterThan(0);
		expect(flow.powerMade).toBeCloseTo(flow.powerBy.parts + flow.powerBy.rigs + 2, 9);
		expect(flow.foodBy.kelp).toBeGreaterThan(0);
		expect(flow.foodBy.lanes).toBe(1);
		expect(flow.foodEaten).toBeCloseTo(4 * FOOD_EACH, 9);
		expect(flow.waterDrunk).toBeCloseTo(4 * WATER_EACH, 9);
		expect(flow.powerUsed).toBeCloseTo(kit.draw, 9);
	});

	it("eats from the larder only when a shift runs short", () => {
		const short = kitFlowOf(base({ residents: 10, larder: 30 }));
		expect(kitExplain.food(short, 30).join()).toMatch(/larder/);
		expect(short.larderUsed).toBeCloseTo(10 * FOOD_EACH, 9);
		expect(short.fed).toBe(1);
		const fed = kitFlowOf(base({ residents: 1, kelp: 1, larder: 30 }));
		expect(fed.larderUsed).toBe(0);
	});

	it("runs the powered beds and membranes as far as the power goes", () => {
		const dark = kitSupply({ made: 0, used: 6, foodFree: 0, foodPowered: 0.9, pumped: 1 });
		const flow = kitFlowOf(base({ residents: 1, kit: dark }));
		expect(flow.powered).toBe(0);
		expect(flow.foodBy.parts).toBe(0);
		expect(flow.waterMade).toBe(0);
		expect(kitShortages(flow)["No power"]).toBeCloseTo(-BLACKOUT, 9);
		expect(kitShortages(kitFlowOf(base())).Hungry).toBeCloseTo(0);
	});

	it("pays rent for every resident with a berth", () => {
		const flow = kitFlowOf(base({ residents: 6 }));
		expect(kitTradeOf(base({ residents: 6 }), flow).rent).toBe(6 * RENT_EACH);
	});

	it("pays the trade stalls more for more residents, and nothing for a stall with nobody to serve", () => {
		expect(stallTrade(1, 0)).toBe(0);
		expect(stallTrade(0, 30)).toBe(0);
		expect(stallTrade(1, 5)).toBeCloseTo(STALL.base + STALL.each * 5, 9);
		expect(stallTrade(1, 20)).toBeGreaterThan(stallTrade(1, 5));
		// One stall serves ten: a second with only ten to serve takes nothing more.
		expect(stallTrade(2, 10)).toBe(stallTrade(1, 10));
		expect(stallTrade(2, 11)).toBeGreaterThan(stallTrade(1, 11));
		expect(stallTrade(1, 10, true)).toBeCloseTo(stallTrade(1, 10) * (1 + BEACON_TRADE), 9);
	});

	it("explains every readout in lines", () => {
		const b = base({ residents: 4, kit, stalls: 1 });
		const flow = kitFlowOf(b);
		const credits = kitExplain.credits(b, flow, { tax: 10, fishTax: 10, mineTax: 10 }, 1, 2);
		expect(credits[0]).toMatch(/credits \/ shift/);
		expect(credits.some((line) => line.startsWith("Rent"))).toBe(true);
		expect(credits.some((line) => line.startsWith("Trade stalls"))).toBe(true);
		expect(credits.some((line) => line.startsWith("Upkeep −2"))).toBe(true);
		expect(kitExplain.power(flow)[0]).toMatch(/^Made /);
		expect(kitExplain.food(flow, 3).some((line) => line.startsWith("Larder 3"))).toBe(true);
		expect(kitExplain.water(flow)[0]).toMatch(/^Made /);
		for (const lines of [credits, kitExplain.power(flow), kitExplain.food(flow), kitExplain.water(flow)]) for (const line of lines) expect(line).not.toMatch(/house|deck|port|street/i);
	});
});
