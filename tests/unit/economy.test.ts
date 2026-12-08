import { describe, expect, it } from "vitest";
import { OFF_GRID } from "@/game/areas";
import { createBlocks, NEEDS, PARTS } from "@/game/blocks";
import {
	type Books,
	type Flow,
	climateLines,
	daylightOf,
	HOUSE_RAIN,
	kitSunOf,
	type Base,
	BEACON_TRADE,
	kitExplain,
	kitFlowOf,
	kitShortages,
	kitTradeOf,
	RENT_EACH,
	STALL,
	stallTrade,
	NIGHT_STORE,
	PORT_WATER,
	THIRST,
	creditsOf,
	type Deck,
	explain,
	flowOf,
	fmt,
	habitatLift,
	KG_PER_FOOD,
	kitSupply,
	KWH_PER_POWER,
	M3_PER_WATER,
	modeLines,
	platformLines,
	powerOf,
	seabedLines,
	shortages,
	siteLines,
	specOf,
	statLines,
	sunOf,
	taxLines,
	tradeOf,
	type Use,
	WATER_EACH,
	worthOf,
} from "@/game/economy";
import { SEABED } from "@/game/seabed";
import { START, type TierView, tierGoals } from "@/game/tiers";
import {
	BLACKOUT,
	BUILDS,
	FIXED,
	FOOD_EACH,
	FOOD_PRICE,
	GOODS_FACTORY,
	GOODS_PRICE,
	HABITAT_MOST,
	HOUSE_HOLDS,
	HUNGER,
	KELP_FOOD,
	LEVEL_WORTH,
	MAPS,
	MODES,
	ORE_MINE,
	ORE_PER_GOODS,
	ORE_PRICE,
	PLATFORMS,
	PORT_SHIPS,
	PORT_STORE,
	RENT,
	RIG_PAY,
	RIG_POWER,
	siteAt,
	STORM_SUN,
	STREET_RENT,
	STREET_TRADE,
	WIND,
} from "@/game/world";
import { deck, seeded, town } from "./helpers";

const spec = (id: Use) => {
	const b = specOf(id);
	if (!b) throw new Error(`no build ${id}`);
	return b;
};
const books = (t = town([]), extra: Partial<Books> = {}): Books => ({ town: t, flow: flowOf(t), tax: 10, fishTax: 10, mineTax: 10, lift: 1, ripens: 28, harvest: 3, ...extra });

describe("an empty town", () => {
	it("makes and needs nothing, and is short of nothing", () => {
		const flow = flowOf(town([]));
		expect(flow).toMatchObject({ jobs: 0, staffed: 0, powerMade: 0, powerUsed: 0, powered: 1, foodMade: 0, foodEaten: 0, fed: 1, foodSpare: 0, oreMade: 0, goodsMade: 0, shipGoods: 0, shipOre: 0, ore: 0, goods: 0, offGrid: 0 });
		expect(flow.store).toBe(PORT_STORE);
		expect(shortages(flow).Hungry).toBeCloseTo(0);
		expect(shortages(flow)["No power"]).toBeCloseTo(0);
	});

	it("ignores a bare deck", () => {
		expect(flowOf(town([deck("bare"), deck("bare")]))).toEqual({ ...flowOf(town([])), dug: [0, 0] });
	});
});

describe("power", () => {
	it("is made by solar in proportion to the sun and the level", () => {
		const solar = spec("solar").power;
		expect(flowOf(town([deck("solar")])).powerMade).toBe(solar);
		expect(flowOf(town([deck("solar")], { sun: 0.5 })).powerMade).toBe(solar * 0.5);
		expect(flowOf(town([deck("solar", { level: 3 })])).powerMade).toBeCloseTo(solar * (LEVEL_WORTH[2] as number));
	});

	it("is made by wind in proportion to the weather, and by ports whatever the weather", () => {
		const flow = flowOf(town([deck("wind"), deck("port")], { wind: 2, sun: 0 }));
		expect(flow.powerBy).toMatchObject({ wind: spec("wind").power * 2, ports: spec("port").power, solar: 0 });
		expect(flow.powerMade).toBe(spec("wind").power * 2 + spec("port").power);
	});

	it("comes from rigs and lanes too, and the parts add up to the whole", () => {
		const flow = flowOf(town([deck("solar"), deck("wind"), deck("port")], { rigs: 2, powerIn: 7 }));
		expect(flow.powerBy.rigs).toBe(2 * RIG_POWER);
		expect(flow.powerBy.lanes).toBe(7);
		expect(Object.values(flow.powerBy).reduce((a, b) => a + b, 0)).toBeCloseTo(flow.powerMade);
	});

	it("is used by level, not by worth, and is split between houses and works", () => {
		const flow = flowOf(town([deck("house", { level: 3 }), deck("mine", { level: 2 })]));
		expect(flow.powerTo).toEqual({ houses: 3, works: 8, parts: 0 });
		expect(flow.powerUsed).toBe(11);
		expect(flow.powered).toBe(0);
	});

	it("is shared out as a share when short, and never counted above all of it", () => {
		const short = flowOf(town([deck("solar"), deck("mine"), deck("mine"), deck("mine"), deck("mine"), deck("mine")]));
		expect(short.powered).toBeCloseTo(10 / 20);
		expect(flowOf(town([deck("solar"), deck("house")])).powered).toBe(1);
	});

	it("is not drawn by a consumer no line reaches, which is counted off the grid", () => {
		const flow = flowOf(town([deck("solar"), deck("house", { grid: false }), deck("mine", { grid: false }), deck("house")]));
		expect(flow.offGrid).toBe(2);
		expect(flow.powerUsed).toBe(1);
	});

	it("slows pens, mines and factories when short; stops nothing else", () => {
		for (const use of ["fish", "mine", "factory"] as const) {
			expect(powerOf(deck(use), 0.4)).toBe(0.4);
			expect(powerOf(deck(use, { grid: false }), 1)).toBe(OFF_GRID);
		}
		for (const use of ["aquarium", "station"] as const) {
			expect(powerOf(deck(use), 0.4)).toBe(1);
			expect(powerOf(deck(use, { grid: false }), 1)).toBe(OFF_GRID);
		}
		for (const use of ["house", "farm", "port", "school", "bare"] as const) expect(powerOf(deck(use, { grid: false }), 0)).toBe(1);
	});

	it("halves the sun in a storm", () => {
		for (const map of MAPS) {
			expect(sunOf(map, false)).toBe(map.light);
			expect(sunOf(map, true)).toBe(map.light * STORM_SUN);
		}
	});
});

describe("jobs", () => {
	it("are counted by level, and staffed by whoever lives there", () => {
		const decks = [deck("fish"), deck("mine", { level: 2 })];
		expect(flowOf(town(decks)).jobs).toBe(2 + 8);
		expect(flowOf(town(decks, { residents: 5 })).staffed).toBe(0.5);
		expect(flowOf(town(decks, { residents: 500 })).staffed).toBe(1);
		expect(flowOf(town(decks)).staffed).toBe(0);
	});
});

describe("food", () => {
	it("is landed by pens by the water, the staff, the neighbours and the power", () => {
		const fish = spec("fish").food;
		const full = flowOf(town([deck("solar"), deck("fish")], { residents: 2, fish: 1.5 }));
		expect(full.foodBy.fish).toBeCloseTo(fish * 1.5);
		expect(flowOf(town([deck("solar"), deck("fish", { near: 0.5 })], { residents: 2 })).foodBy.fish).toBeCloseTo(fish * 0.5);
		expect(flowOf(town([deck("solar"), deck("fish")], { residents: 1 })).foodBy.fish).toBeCloseTo(fish * 0.5);
		expect(flowOf(town([deck("fish")], { residents: 2 })).foodBy.fish).toBe(0);
		expect(flowOf(town([deck("fish", { grid: false })], { residents: 2 })).foodBy.fish).toBeCloseTo(fish * OFF_GRID);
	});

	it("is grown by farms by the soil, whatever the power", () => {
		const farm = spec("farm").food;
		expect(flowOf(town([deck("farm")], { residents: 1, crops: 1.4 })).foodBy.farms).toBeCloseTo(farm * 1.4);
		expect(flowOf(town([deck("farm", { level: 2 })], { residents: 2 })).foodBy.farms).toBeCloseTo(farm * (LEVEL_WORTH[1] as number));
	});

	it("is landed by ports and kelp whoever works there", () => {
		const flow = flowOf(town([deck("port")], { kelp: 2 }));
		expect(flow.foodBy.ports).toBe(spec("port").food);
		expect(flow.foodBy.kelp).toBe(2 * KELP_FOOD);
	});

	it("is eaten by every resident, and what is left is spare", () => {
		const flow = flowOf(town([deck("farm")], { residents: 10 }));
		expect(flow.foodEaten).toBeCloseTo(10 * FOOD_EACH);
		expect(flow.fed).toBe(1);
		expect(flow.foodSpare).toBeCloseTo(flow.foodMade - flow.foodEaten);
	});

	it("falls short as a share, and hunger takes mood by how short", () => {
		const flow = flowOf(town([deck("farm")], { residents: 100 }));
		expect(flow.fed).toBeCloseTo(spec("farm").food / (100 * FOOD_EACH));
		expect(flow.foodSpare).toBe(0);
		expect(shortages(flow).Hungry).toBeCloseTo(-HUNGER * (1 - flow.fed));
		expect(shortages(flowOf(town([], { residents: 10 }))).Hungry).toBeCloseTo(-HUNGER);
	});

	it("takes from the larder only what a short shift needs, and no more than is there", () => {
		const hungry = town([], { residents: 10 });
		expect(flowOf({ ...hungry, larder: 30 })).toMatchObject({ larderUsed: 2, fed: 1, foodSpare: 0 });
		expect(flowOf({ ...hungry, larder: 0.5 })).toMatchObject({ larderUsed: 0.5, fed: 0.25 });
		expect(flowOf(town([deck("farm")], { residents: 1, larder: 30 })).larderUsed).toBe(0);
	});

	it("does not sell what goes down the lanes or comes from the larder", () => {
		const base = town([deck("farm")], { residents: 5 });
		const kept = flowOf(base).foodSpare;
		expect(flowOf({ ...base, foodOut: 1 }).foodSpare).toBeCloseTo(kept - 1);
		expect(flowOf({ ...base, foodOut: 100 }).foodSpare).toBe(0);
		expect(flowOf({ ...base, foodIn: 4 }).foodSpare).toBeCloseTo(kept + 4);
		expect(flowOf({ ...base, larder: 30 }).foodSpare).toBeCloseTo(kept);
	});

	it("lifts pens for each habitat, up to the most", () => {
		expect(habitatLift(0)).toBe(1);
		expect(habitatLift(2)).toBeGreaterThan(habitatLift(1));
		expect(habitatLift(1000)).toBeCloseTo(1 + HABITAT_MOST);
	});
});

describe("the ore chain", () => {
	const works = (extra = {}) => town([deck("solar", { level: 3 }), deck("solar", { level: 3 }), deck("mine"), deck("factory"), deck("port")], { residents: 100, ...extra });

	it("digs by the ground, the staff and the power, into the mine's own heap", () => {
		const flow = flowOf(works({ mine: 1.7 }));
		expect(flow.oreMade).toBeCloseTo(ORE_MINE * 1.7);
		expect(flow.dug).toEqual([0, 0, flow.oreMade, 0, 0]);
		// What is dug stays at the mine until it is collected: the store does not grow.
		expect(flow.ore).toBe(0);
	});

	it("stops digging when the heap is full", () => {
		const full = town([deck("solar"), deck("mine", { room: 2 })], { residents: 4 });
		expect(flowOf(full)).toMatchObject({ oreCould: ORE_MINE, oreMade: 2 });
		expect(flowOf(town([deck("solar"), deck("mine", { room: 0 })], { residents: 4 })).oreMade).toBe(0);
		expect(flowOf(town([deck("solar"), deck("mine", { room: -3 })], { residents: 4 })).oreMade).toBe(0);
	});

	it("turns two ore from the store into one goods, as far as the ore goes", () => {
		expect(flowOf(works({ ore: 100 }))).toMatchObject({ goodsCould: GOODS_FACTORY, goodsMade: GOODS_FACTORY, oreUsed: GOODS_FACTORY * ORE_PER_GOODS });
		expect(flowOf(works({ ore: 1 }))).toMatchObject({ goodsMade: 0.5, oreUsed: 1 });
		expect(flowOf(works({ ore: 0 })).goodsMade).toBe(0);
	});

	it("makes no goods there is no room to store", () => {
		const flow = flowOf(works({ ore: 100, goods: PORT_STORE }));
		expect(flow.goodsMade).toBe(0);
		expect(flowOf(works({ ore: 100, goods: PORT_STORE + 50 })).goodsMade).toBe(0);
	});

	it("ships goods first, then ore with what is left", () => {
		const flow = flowOf(works({ ore: 100, goods: 5 }));
		expect(flow.ships).toBe(PORT_SHIPS);
		expect(flow.shipGoods).toBe(5 + GOODS_FACTORY);
		expect(flow.shipOre).toBe(PORT_SHIPS - 5 - GOODS_FACTORY);
		const glut = flowOf(works({ ore: 100, goods: 30 }));
		expect(glut).toMatchObject({ shipGoods: PORT_SHIPS, shipOre: 0 });
	});

	it("ships slower through a jammed harbour, and not at all without a port or anyone to work it", () => {
		expect(flowOf(works({ ore: 100, jam: 2 })).ships).toBe(PORT_SHIPS / 2);
		expect(flowOf(works({ ore: 100, jam: 0.2 })).ships).toBe(PORT_SHIPS);
		expect(flowOf(town([deck("mine")], { residents: 10, ore: 50 })).ships).toBe(0);
		expect(flowOf(works({ ore: 100, residents: 0 })).ships).toBe(0);
	});

	it("stores more with every port level", () => {
		expect(flowOf(town([deck("port", { level: 2 }), deck("port")])).store).toBeCloseTo(PORT_STORE * ((LEVEL_WORTH[1] as number) + 1));
	});

	it("never loses or invents ore or goods, whatever the town", () => {
		const next = seeded(7);
		const uses: Use[] = ["bare", "house", "fish", "farm", "mine", "port", "solar", "factory", "wind", "street", "dock", "aquarium", "station"];
		for (let run = 0; run < 400; run++) {
			const decks = Array.from({ length: Math.floor(next() * 14) }, () => deck(uses[Math.floor(next() * uses.length)] as Use, { level: 1 + Math.floor(next() * 3), near: 0.25 + next() * 1.2, grid: next() > 0.2, room: next() > 0.5 ? next() * 30 : undefined }));
			const t = town(decks, {
				residents: Math.floor(next() * 80),
				fish: 0.5 + next(),
				mine: 0.5 + next(),
				crops: 0.5 + next(),
				sun: next(),
				wind: 1 + next(),
				kelp: Math.floor(next() * 3),
				rigs: Math.floor(next() * 2),
				ore: next() * 90,
				goods: next() * 90,
				jam: 1 + next() * 2,
				larder: next() * 30,
				foodOut: next() * 3,
			});
			const flow = flowOf(t);
			expect(flow.ore).toBeCloseTo(t.ore - flow.oreUsed - flow.shipOre, 9);
			expect(flow.goods).toBeCloseTo(t.goods + flow.goodsMade - flow.shipGoods, 9);
			expect(flow.oreUsed).toBeCloseTo(flow.goodsMade * ORE_PER_GOODS, 9);
			expect(flow.shipGoods + flow.shipOre).toBeLessThanOrEqual(flow.ships + 1e-9);
			expect(flow.goodsMade).toBeLessThanOrEqual(flow.goodsCould + 1e-9);
			expect(flow.oreMade).toBeLessThanOrEqual(flow.oreCould + 1e-9);
			expect(flow.dug).toHaveLength(decks.length);
			for (const v of [flow.ore, flow.goods, flow.oreMade, flow.goodsMade, flow.shipGoods, flow.shipOre, flow.foodSpare, flow.larderUsed, flow.powerMade, flow.powerUsed]) expect(v).toBeGreaterThanOrEqual(-1e-9);
			for (const share of [flow.staffed, flow.powered, flow.fed]) {
				expect(share).toBeGreaterThanOrEqual(0);
				expect(share).toBeLessThanOrEqual(1);
			}
			for (const v of Object.values(flow).flatMap((x: number | number[] | Record<string, number>): number[] => (typeof x === "number" ? [x] : Array.isArray(x) ? x : Object.values(x)))) expect(Number.isFinite(v)).toBe(true);
		}
	});
});

describe("credits", () => {
	it("pay rent by the household, a quarter more on a street", () => {
		const t = town([]);
		const flow = flowOf(t);
		expect(creditsOf(deck("house", { holds: 5 }), t, flow)).toBe(5 * RENT);
		expect(creditsOf(deck("house", { holds: 5, street: true }), t, flow)).toBeCloseTo(5 * RENT * STREET_RENT);
		expect(creditsOf(deck("house", { holds: 0 }), t, flow)).toBe(0);
	});

	it("pay harbour dues by the staff, the level, the export price and the street", () => {
		const t = town([deck("port", { level: 2 })], { residents: 3, exports: 1.3 });
		const flow = flowOf(t);
		expect(flow.staffed).toBe(0.5);
		const dues = spec("port").pay * (LEVEL_WORTH[1] as number) * 0.5 * 1.3;
		expect(creditsOf(t.decks[0] as Deck, t, flow)).toBeCloseTo(dues);
		expect(creditsOf({ ...(t.decks[0] as Deck), street: true }, t, flow)).toBeCloseTo(dues * STREET_TRADE);
	});

	it("pay a pen's catch by the water, its neighbours and its power", () => {
		const t = town([deck("solar"), deck("fish", { near: 0.75 })], { residents: 2, fish: 1.6 });
		expect(creditsOf(t.decks[1] as Deck, t, flowOf(t))).toBeCloseTo(spec("fish").pay * 1.6 * 0.75);
		const dark = town([deck("fish")], { residents: 2 });
		expect(creditsOf(dark.decks[0] as Deck, dark, flowOf(dark))).toBe(0);
	});

	it("pay nothing for a workplace nobody works at, or for what is paid at the ports instead", () => {
		const t = town([deck("solar"), deck("aquarium"), deck("mine"), deck("factory"), deck("farm"), deck("bare"), deck("street")]);
		const flow = flowOf(t);
		for (const d of t.decks) expect(creditsOf(d, t, flow)).toBe(0);
	});

	it("pay the ports for goods, ore and spare food, each under its own tax", () => {
		const t = town([deck("solar", { level: 3 }), deck("port"), deck("farm")], { residents: 4, ore: 3, goods: 2, exports: 1.5, kelp: 2, rigOre: 1.2 });
		const flow = flowOf(t);
		const trade = tradeOf(t, flow);
		expect(flow).toMatchObject({ shipGoods: 2, shipOre: 3 });
		expect(trade.general).toBeCloseTo(2 * GOODS_PRICE * 1.5 + flow.foodSpare * FOOD_PRICE);
		expect(trade.fish).toBeCloseTo(2 * KELP_FOOD);
		expect(trade.mine).toBeCloseTo(3 * ORE_PRICE * 1.5 + 1.2 * RIG_PAY);
	});

	it("are worth twice as much shipped as goods as the ore that went into them", () => {
		expect(GOODS_PRICE).toBeGreaterThan(ORE_PER_GOODS * ORE_PRICE);
	});
});

describe("levels", () => {
	it("are worth what the table says, and 1 off the table", () => {
		expect([1, 2, 3, 4, 5].map(worthOf)).toEqual([...LEVEL_WORTH]);
		expect(worthOf(0)).toBe(1);
		expect(worthOf(9)).toBe(1);
	});
});

describe("the labels", () => {
	const uses: Use[] = [...BUILDS.map((b) => b.id), ...FIXED.map((b) => b.id)];
	const busy = town([deck("solar"), deck("house", { holds: 5 }), deck("fish"), deck("mine"), deck("factory"), deck("port")], { residents: 5, ore: 10, goods: 39.99, jam: 2, kelp: 1, rigOre: 1 });
	const clean = (lines: string[]) => {
		for (const line of lines) {
			expect(line).not.toMatch(/NaN|undefined|Infinity|null|\[object/);
			expect(line.length).toBeGreaterThan(0);
		}
	};

	it.each(uses)("describe %s at every level, in the list and standing", (use) => {
		for (let level = 1; level <= 3; level++) {
			const listed = statLines(use, level, books(busy), undefined, 99);
			expect(listed.length).toBeGreaterThan(0);
			clean(listed);
			clean(statLines(use, level, books(busy), { holds: 5, street: true, near: 0.75, grid: true }));
			clean(statLines(use, level, books(busy), { holds: 5, street: false, near: 1.1, grid: false }));
		}
	});

	it("quote the next level and its price until the last", () => {
		expect(statLines("house", 1, books(), undefined, 40).at(-1)).toBe(`Level 2: houses ${HOUSE_HOLDS[1]} or ${HOUSE_HOLDS[1] + 1} · 40 credits`);
		expect(statLines("mine", 5, books()).some((line) => line.startsWith("Level"))).toBe(false);
		expect(statLines("street", 1, books()).some((line) => line.startsWith("Level"))).toBe(false);
	});

	it("say what to do with a bare deck", () => {
		expect(statLines("bare", 1, books())).toHaveLength(1);
	});

	it("quote rent at today's tax and everything that lifts income", () => {
		const rent = (tax: number, lift: number) => statLines("house", 1, books(town([]), { tax, lift }), { holds: 10, street: false })[1];
		expect(rent(10, 1)).toBe("Rent 1 credits / shift at 10% tax");
		expect(rent(30, 1)).toBe("Rent 3 credits / shift at 30% tax");
		expect(rent(30, 1.5)).toBe("Rent 4.5 credits / shift at 30% tax");
		expect(rent(0, 2)).toBe("Rent 0 credits / shift at 0% tax");
	});

	it("say why a standing factory or port is idle", () => {
		const noOre = town([deck("solar"), deck("factory")], { residents: 4 });
		expect(statLines("factory", 1, books(noOre), { holds: 0, street: false })).toContain("Idle: no ore in store. Collect a Mine's heap");
		const full = town([deck("solar"), deck("factory")], { residents: 4, ore: 10, goods: PORT_STORE });
		expect(statLines("factory", 1, books(full), { holds: 0, street: false })).toContain("Idle: goods store full. Build a Port");
		const jammed = town([deck("port")], { residents: 3, ore: 40, jam: 2 });
		expect(statLines("port", 1, books(jammed), { holds: 0, street: false }).at(-2)).toMatch(/^Harbour jammed/);
		const short = town([deck("mine")], { residents: 1 });
		expect(statLines("mine", 1, books(short), { holds: 0, street: false })).toContain("Short: staff 25% · power 0%");
	});

	it("explain every readout without a hole in it", () => {
		const b = books(busy, { tax: 20, fishTax: 15, mineTax: 5, lift: 1.2 });
		clean(explain.credits(b, 5));
		clean(explain.jobs(b.flow, busy.residents));
		clean(explain.power(b.flow));
		clean(explain.food(b.flow, 12));
		clean(explain.stock(busy, b.flow, 7));
		clean(explain.harbour({ traffic: 9, capacity: 4, jam: 2.25 }, 1, 0, 1, 5, 10));
		clean(explain.harbour({ traffic: 0, capacity: 4, jam: 1 }, 1, 0, 0, 0, 0));
		clean(explain.power(flowOf(town([]))));
		clean(explain.food(flowOf(town([]))));
	});

	it("add the rows of the credits readout up to its total, less the upkeep of the decks", () => {
		const t = town([deck("house", { holds: 20 }), deck("port")], { residents: 20, goods: 4 });
		const lines = explain.credits(books(t, { tax: 50 }), 2);
		const rows = lines.slice(1, -1).map((line) => Number(line.replace("−", "-").replace("+", "").split(" ").at(-1)));
		const total = Number((lines[0] as string).split(" ")[0]?.replace("−", "-").replace("+", ""));
		expect(rows.reduce((a, b) => a + b, 0)).toBeCloseTo(total, 0);
		expect(lines).toContain("Upkeep of the decks −2");
		expect(lines.join()).not.toMatch(/Laws/);
		// Decks that cost nothing to keep have no row.
		expect(explain.credits(books(t, { tax: 50 }), 0).join()).not.toMatch(/Upkeep/);
	});

	it("put each tax into words", () => {
		for (const which of ["tax", "fishTax", "mineTax"] as const) {
			clean(taxLines(which));
			// What a point of tax costs in mood is the same for every town: nobody governs it otherwise.
			expect(taxLines(which)[1]).toBe("Each point above 10%: mood −1.5");
			expect(taxLines(which)[2]).toBe("Each point below 10%: mood +1");
		}
		expect(taxLines("tax")).toHaveLength(3);
		expect(taxLines("fishTax").at(-1)).toBe("Felt by how much of the town works there");
		expect(taxLines("mineTax").at(-1)).toBe("Felt by how much of the town works there");
		expect(taxLines("fishTax")[0]).not.toBe(taxLines("mineTax")[0]);
	});

	it("put each climate, mode, platform, seabed build and site into words", () => {
		for (const map of MAPS) {
			clean(climateLines(map, SEABED));
			clean(
				siteLines(
					siteAt(20, 30, () => false),
					map,
				),
			);
			const only = [...BUILDS, ...SEABED].filter((b) => b.only === map.id).map((b) => b.label);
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
		for (const p of PLATFORMS) clean(platformLines(p.id, 7));
		for (const s of SEABED) {
			const lines = seabedLines(s.id, 0.5, 0.5, books(), "here");
			expect(lines.length, s.id).toBeGreaterThan(0);
			clean(lines);
		}
	});

	it("round for a label: whole above ten, one decimal under", () => {
		expect([fmt(12.4), fmt(9.96), fmt(3.14), fmt(0), fmt(-12.6), fmt(-0.26)]).toEqual(["12", "10", "3.1", "0", "-13", "-0.3"]);
	});
});

/** A base as the tiers count it, with what this town makes and uses of each supply. */
const tierView = (flow: Flow): TierView => ({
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
const supplyGoal = (flow: Flow, supply: "Food" | "Power" | "Water") => tierGoals(3, tierView(flow)).items.find((item) => item.label.startsWith(supply));

describe("what a town is short of", () => {
	const flow = flowOf(town([deck("solar"), deck("house"), deck("farm")], { residents: 5 }));

	it("meets a tier's goals for food and power when it makes enough of each", () => {
		expect(supplyGoal(flow, "Food")?.done).toBe(true);
		expect(supplyGoal(flow, "Power")?.done).toBe(true);
		const starving = flowOf(town([deck("house")], { residents: 50 }));
		expect(supplyGoal(starving, "Food")?.done).toBe(false);
		expect(supplyGoal(starving, "Power")?.done).toBe(false);
	});

	it("counts the decks off the grid", () => {
		expect(flow.offGrid).toBe(0);
		expect(flowOf(town([deck("house", { grid: false })])).offGrid).toBe(1);
	});

	it("takes mood for a blackout by how short the power is", () => {
		const dark = flowOf(town([deck("house")]));
		expect(shortages(dark)["No power"]).toBeCloseTo(-BLACKOUT);
	});
});

describe("parts built by hand", () => {
	const part = (id: string) => PARTS.find((p) => p.id === id) as { power?: number; food?: number };
	it("are turned from a day's kWh and kg into the town's units a shift through what one person needs", () => {
		// A level-1 house of five draws 1 a shift, and a person needs 3 kWh a day: 1 a shift is 15 kWh a day.
		expect(KWH_PER_POWER).toBeCloseTo((NEEDS.power * (HOUSE_HOLDS[0] as number)) / -spec("house").power, 9);
		expect(KWH_PER_POWER).toBeCloseTo(15, 9);
		// A resident eats 0.2 a shift, and a person 1.8 kg a day: 1 a shift is 9 kg a day.
		expect(KG_PER_FOOD).toBeCloseTo(NEEDS.food / FOOD_EACH, 9);
		expect(KG_PER_FOOD).toBeCloseTo(9, 9);
		expect(kitSupply({ made: 15, used: 4.5, foodFree: 1.8, foodPowered: 0.9 })).toMatchObject({ power: 1, draw: 0.3, food: 0.2, grown: 0.1, solar: 0, wind: 0, water: 0, pumped: 0 });
		// A person needs 0.1 m³ a day and a resident uses 0.2 a shift: 1 water a shift is 0.5 m³ a day.
		expect(M3_PER_WATER).toBeCloseTo(NEEDS.water / WATER_EACH, 9);
		expect(M3_PER_WATER).toBeCloseTo(0.5, 9);
		expect(kitSupply({ made: 0, used: 0, foodFree: 0, foodPowered: 0, rain: 0.5, pumped: 1 })).toMatchObject({ water: 1, pumped: 2 });
		// What keeps one person in the builder keeps one resident in the town.
		const one = kitSupply({ made: NEEDS.power, used: 0, foodFree: NEEDS.food, foodPowered: 0, rain: NEEDS.water });
		expect(one.food).toBeCloseTo(FOOD_EACH, 9);
		expect(one.water).toBeCloseTo(WATER_EACH, 9);
		expect(one.power).toBeCloseTo(-spec("house").power / (HOUSE_HOLDS[0] as number), 9);
	});

	it("are modest beside the decks: a Solar deck is some 83 panels, a Fish deck some 216 mussel lines", () => {
		const panel = kitSupply({ made: part("solar").power ?? 0, used: 0, foodFree: 0, foodPowered: 0 }).power;
		const line = kitSupply({ made: 0, used: 0, foodFree: part("mussel").food ?? 0, foodPowered: 0 }).food;
		expect(spec("solar").power / panel).toBeCloseTo(83.3, 1);
		expect(spec("fish").food / line).toBeCloseTo(216, 6);
		expect(kitSupply({ made: part("wave").power ?? 0, used: 0, foodFree: 0, foodPowered: 0 }).power).toBeLessThan(spec("tidal").power);
	});

	it("add their power and food to the town's, draw power, and grow on the town's power", () => {
		const blocks = createBlocks();
		for (let n = 0; n < 4; n++) blocks.put(n, 0, 0, "solar");
		for (let n = 0; n < 8; n++) blocks.put(n, -3, 2, "mussel");
		blocks.put(9, 0, 0, "bed");
		const s = blocks.systems();
		expect(s.foodFree).toBeCloseTo(8 * 0.25, 6);
		expect(s.foodPowered).toBeCloseTo(0.2, 6);
		const kit = kitSupply(s);
		const bare = flowOf(town([deck("house")], { residents: 5 }));
		const flow = flowOf(town([deck("house")], { residents: 5, kit }));
		expect(flow.powerBy.parts).toBeCloseTo((4 * 1.8) / 15, 9);
		expect(flow.powerMade - bare.powerMade).toBeCloseTo((4 * 1.8) / 15, 9);
		expect(flow.powerTo.parts).toBeCloseTo(0.6 / 15, 9);
		expect(flow.powerUsed - bare.powerUsed).toBeCloseTo(0.6 / 15, 9);
		expect(Object.values(flow.powerBy).reduce((a, b) => a + b, 0)).toBeCloseTo(flow.powerMade);
		// Short of power, the house and the bed share what there is: the bed grows that share; the mussels need none.
		expect(flow.powered).toBeLessThan(1);
		expect(flow.foodBy.parts).toBeCloseTo((2 + 0.2 * flow.powered) / 9, 9);
		expect(flow.foodMade - bare.foodMade).toBeCloseTo(flow.foodBy.parts, 9);
		const lit = flowOf(town([deck("house"), deck("solar")], { residents: 5, kit }));
		expect(lit.powered).toBe(1);
		expect(lit.foodBy.parts).toBeCloseTo(2.2 / 9, 9);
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
		const at = (extra: Parameters<typeof town>[1]) => flowOf(town([], { kit, ...extra })).powerBy.parts;
		// On an ordinary day at its average hour, what the builder says.
		expect(at({})).toBeCloseTo(s.made / KWH_PER_POWER, 9);
		const [sun, wind, wave] = [(4 * 1.8) / KWH_PER_POWER, 2.4 / KWH_PER_POWER, 48 / KWH_PER_POWER];
		// At night the panels make nothing; at midday twice their average and more.
		expect(at({ daylight: 0 })).toBeCloseTo(wind + wave, 9);
		expect(at({ daylight: daylightOf(0.3) })).toBeCloseTo(sun * daylightOf(0.3) + wind + wave, 9);
		// In a storm half the sun and twice the wind, as the Solar and Wind decks; a sunnier climate more.
		const storm = flowOf(town([], { kit, sun: STORM_SUN, wind: WIND.Storm }));
		expect(storm.powerBy.parts).toBeCloseTo(sun * STORM_SUN + wind * WIND.Storm + wave, 9);
		expect(storm.partsSun).toBeCloseTo(STORM_SUN, 9);
		expect(storm.partsWind).toBe(WIND.Storm);
		expect(at({ sun: 1.2 })).toBeCloseTo(sun * 1.2 + wind + wave, 9);
		// The town's power counts them as they are now.
		const night = flowOf(town([], { kit, daylight: 0 }));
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
		expect(flowOf(town([], { kit, daylight: 0 })).powerBy.parts).toBeCloseTo((20 * 1.8) / KWH_PER_POWER, 9);
		// Still by the storm: a battery stores the sun there is, it makes none.
		expect(kitSunOf(town([], { kit, daylight: 0, sun: STORM_SUN }))).toBeCloseTo(STORM_SUN, 9);
		// Twice the panels on the same bank: about half of their night is carried.
		for (let n = 0; n < 20; n++) blocks.put(n, 0, 4, "solar");
		const half = kitSupply(blocks.systems());
		expect(half.carry).toBeCloseTo(20 / (72 * NIGHT_STORE), 9);
		expect(kitSunOf(town([], { kit: half, daylight: 0 }))).toBeCloseTo(half.carry ?? 0, 9);
	});
});

describe("water", () => {
	it("every resident uses some; houses catch rain, ports make it, and a house of the first two levels keeps itself", () => {
		// Rain off a deck's 380 m² at 1,000 mm a year and 0.9 run off is about 0.94 m³ a day: nine people's 100 litres.
		expect(HOUSE_RAIN * M3_PER_WATER).toBeCloseTo((380 * 0.9) / 365, 9);
		expect(HOUSE_RAIN / WATER_EACH).toBeGreaterThan(HOUSE_HOLDS[1] as number);
		expect(HOUSE_RAIN / WATER_EACH).toBeLessThan(HOUSE_HOLDS[2] as number);
		// A port's plant is 20 m³ a day, 200 people's.
		expect(PORT_WATER / WATER_EACH).toBeCloseTo(200, 9);
		const one = flowOf(town([deck("house", { holds: 5 })], { residents: 5 }));
		expect(one).toMatchObject({ waterDrunk: 5 * WATER_EACH, watered: 1 });
		expect(one.waterBy).toEqual({ rain: HOUSE_RAIN, ports: 0, parts: 0 });
		const dense = flowOf(town([deck("house", { level: 3, holds: 16 })], { residents: 16 }));
		expect(dense.watered).toBeCloseTo(HOUSE_RAIN / (16 * WATER_EACH), 9);
		expect(dense.watered).toBeLessThan(1);
		const port = flowOf(town([deck("house", { level: 3, holds: 16 }), deck("port", { level: 2 })], { residents: 16 }));
		expect(port.waterBy.ports).toBeCloseTo(PORT_WATER * worthOf(2), 9);
		expect(port.watered).toBe(1);
		expect(flowOf(town([])).watered).toBe(1);
	});

	it("short, every household's mood falls, and a tier's goal says so", () => {
		const dry = flowOf(town([], { residents: 10 }));
		expect(dry.waterMade).toBe(0);
		expect(shortages(dry).Thirsty).toBeCloseTo(-THIRST);
		const half = flowOf(town([deck("house")], { residents: (2 * HOUSE_RAIN) / WATER_EACH }));
		expect(half.watered).toBeCloseTo(0.5, 9);
		expect(shortages(half).Thirsty).toBeCloseTo(-THIRST / 2);
		expect(shortages(flowOf(town([deck("house")], { residents: 5 }))).Thirsty).toBeCloseTo(0);
		expect(supplyGoal(half, "Water")).toEqual({ label: `Water ${fmt(half.waterMade)} / ${fmt(half.waterDrunk)}`, done: false });
		expect(supplyGoal(flowOf(town([deck("house")], { residents: 5 })), "Water")?.done).toBe(true);
		const lines = explain.water(half);
		expect(lines[0]).toMatch(/^Made 1\.9: rain 1\.9$/);
		expect(lines.some((line) => line.startsWith("Short: mood −15"))).toBe(true);
	});

	it("parts add to it: rain off roofs into a tank, and a membrane as far as the town's power runs it", () => {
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
		const lit = flowOf(town([deck("solar")], { kit }));
		expect(lit.powered).toBe(1);
		expect(lit.waterBy.parts).toBeCloseTo((kit.water ?? 0) + 2, 9);
		// With no power for it, the membrane stops and the rain still runs.
		const dark = flowOf(town([deck("house")], { residents: 5, kit: { ...kit, power: 0 } }));
		expect(dark.powered).toBeLessThan(1);
		expect(dark.waterBy.parts).toBeCloseTo((kit.water ?? 0) + 2 * dark.powered, 9);
	});
});

describe("bunks built by hand", () => {
	it("draw power for whoever sleeps in them, as a house's residents do", () => {
		const blocks = createBlocks();
		blocks.put(0, 0, 0, "bunk");
		blocks.put(1, 0, 0, "bunk");
		const s = blocks.systems();
		expect(kitSupply({ ...s, beds: s.beds }).draw).toBeCloseTo((4 * NEEDS.power) / KWH_PER_POWER, 9);
		// Four sleepers draw four fifths of what a level-1 house of five does.
		expect(kitSupply({ ...s, beds: 4 }).draw).toBeCloseTo((-spec("house").power * 4) / (HOUSE_HOLDS[0] as number), 9);
	});
});

describe("the kit-only flow", () => {
	const base = (over: Partial<Base> = {}): Base => ({ residents: 0, sun: 1, wind: 1, kelp: 0, rigs: 0, rigOre: 0, ...over });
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
