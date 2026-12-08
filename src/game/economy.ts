/**
 * The town's economy, as plain arithmetic with nothing drawn: what is made, eaten, used and shipped each shift,
 * and the words that say so when something is hovered. The game hands it the town as numbers and reads back a flow.
 *
 * Power: ports, solar decks and oil rigs make it; houses and most workplaces use it. Short of power, fish pens,
 * mines and factories slow down and every household's mood falls.
 * Food: ports land a little, fish pens, farms and kelp make the rest; every resident eats. Short of food, mood
 * falls; what is left over is sold.
 * Water: every house catches the rain off its roofs and deck, ports run a desalination plant, and parts built by hand
 * add to it; every resident drinks and washes. Short of water, mood falls.
 * The chain: mines dig ore into a heap of their own; collected, it goes to the ports' store, where factories turn it
 * into goods and ports ship goods first and then ore, and are paid for each unit. A fish pen's catch and a rig's oil
 * pile up where they are made, and are paid for when collected.
 * Where a deck stands matters (`areas.ts`): its neighbours change what it makes, power reaches only so far, and a
 * harbour with too few berths ships slowly.
 */
import { DOCK_BERTHS, JAM_MOOD, OFF_GRID, PORT_BERTHS, POWER_REACH, TRAFFIC_PER_CARGO, TRAFFIC_PER_RESIDENT } from "./areas";
import { NEEDS, RAIN_ROOF } from "./blocks";
import { ITEMS } from "./saga";
import { START } from "./tiers";
import { FED, LOSS, SHARK_IDLE } from "./survive";
import {
	AQUARIUM_MOOD,
	AQUARIUM_MOST,
	CORAL_MOOD,
	CORAL_MOST,
	LIGHTHOUSE_LIFT,
	LIGHTHOUSE_MOST,
	LIGHTHOUSE_WAVE,
	STATION_SCIENTISTS,
	WIND,
	BLACKOUT,
	BUILDS,
	DAWN,
	type BuildId,
	type BuildSpec,
	CAST_EVERY,
	CAST_FOOD,
	CAST_PAY,
	CAST_REACH,
	DAY_SECONDS,
	DRONE_REACH,
	FISH_HOLD,
	FIXED,
	LARDER,
	MINE_HOLD,
	FOOD_EACH,
	FOOD_PRICE,
	GOODS_FACTORY,
	GOODS_PRICE,
	HABITAT_LIFT,
	HABITAT_MOST,
	HOUSE_HOLDS,
	HUNGER,
	KELP_FOOD,
	LEVEL_WORTH,
	type MapSpec,
	MAX_LEVEL,
	type ModeSpec,
	NIGHT,
	ORE_MINE,
	ORE_PER_GOODS,
	ORE_PRICE,
	type PlatformId,
	PORT_SHIPS,
	PORT_STORE,
	RENT,
	RIG_HOLD,
	RIG_PAY,
	RIG_POWER,
	type Site,
	STORM_SUN,
	STREET_RENT,
	STREET_TRADE,
	ANCHOR_HOLDS,
	FOUNDATION_HOLDS,
	shown,
} from "./world";

/** What a deck is: bare, or something built. */
export type Use = BuildId | "bare";

export interface Deck {
	use: Use;
	level: number;
	/** Residents under its roof, for a house. */
	holds: number;
	/** Whether it fronts a street. */
	street: boolean;
	/** What its neighbours make of its output (1 when left out), and whether a power line reaches it (yes when left out). */
	near?: number;
	grid?: boolean;
	/** For a mine: ore its heap still has room for. */
	room?: number;
}

/** The town as the economy sees it. */
export interface Town {
	decks: Deck[];
	residents: number;
	/** What the water, the ground, the soil and the sun here are worth against ordinary seas, just now. */
	fish: number;
	mine: number;
	crops: number;
	sun: number;
	/** What a wind turbine makes in this weather against a clear day. */
	wind: number;
	/** The sun just now against the day's average (`daylightOf`): what a panel built by hand with no battery makes by the hour. 1 when left out. */
	daylight?: number;
	/** Kelp farms and oil rigs, each counted by how rich its spot is (1 is ordinary). */
	kelp: number;
	rigs: number;
	rigOre: number;
	/** Ore and goods in the ports' store. */
	ore: number;
	goods: number;
	/** Multiplies what ports are paid. */
	exports: number;
	/** How jammed the harbour is: 1 is clear; ports ship that many times slower. */
	jam?: number;
	/** Food kept from hand fishing: eaten only when a shift runs short. */
	larder?: number;
	/** Shipping lanes: power and food brought in from connected bases this shift, and spare food sent out to them. */
	powerIn?: number;
	foodIn?: number;
	foodOut?: number;
	/** What the parts built on the grid give and take this shift, in the town's units: see `kitSupply`. */
	kit?: KitSupply;
}

/**
 * What the parts built on the grid (blocks.ts) give the town each shift: power made, power drawn, food from parts
 * that need no power (mussel and kelp lines, planters), and food from parts that run on it (hydroponic beds), which
 * grows as far as the town's power runs them. Of the power made, `solar` and `wind` are what panels and turbines make
 * on the average day, which the town turns with its weather and the hour; `power` is the rest (wave floats), as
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
 * The builder counts by the real day (kWh, kg, m³, from docs/sea-facts.md); the town counts in its own units a shift.
 * They are turned through the one thing they share, a person:
 * - Power. A level-1 house of `HOUSE_HOLDS[0]` (5) residents draws 1 a shift, and a person out there needs
 *   `NEEDS.power` (3 kWh) a day, so 1 power a shift is what 5 people use in a day: 15 kWh. A solar panel's 1.8 kWh is
 *   0.12; a Solar deck's 10 is 150 kWh, some 83 panels (a deck is about 380 m², room for some 170 of them packed edge
 *   to edge with no way between); a wave float's 48 kWh is 3.2, a fifth of a Tidal Generator.
 * - Food. A resident eats `FOOD_EACH` (0.2) a shift, and a person needs `NEEDS.food` (1.8 kg) a day, so 1 food a shift
 *   is 9 kg a day. A mussel line's 0.25 kg is 0.028; a Fish deck's 6 is 54 kg a day, some 216 lines.
 * - Water. A resident uses `WATER_EACH` (0.2) a shift, and a person needs `NEEDS.water` (0.1 m³) a day, so 1 water a
 *   shift is 0.5 m³ a day. A reverse-osmosis unit's 1 m³ is 2.
 * So whatever the builder says a part keeps, it keeps as many residents in the town: no more, and no less.
 */
export const KWH_PER_POWER = (NEEDS.power * HOUSE_HOLDS[0]) / -(BUILDS.find((b) => b.id === "house")?.power ?? -1);
export const KG_PER_FOOD = NEEDS.food / FOOD_EACH;
/** Water one resident drinks, cooks and washes with each shift, as food is eaten. */
export const WATER_EACH = 0.2;
export const M3_PER_WATER = NEEDS.water / WATER_EACH;
/**
 * Water a house catches a shift: the rain off its roofs and its deck, some 380 m², into a cistern under it, at the
 * rate a roof built by hand catches it (blocks.ts `RAIN_ROOF`: 1,000 mm a year, 0.9 of it run off). Near 0.94 m³ a
 * day: enough for nine people, so a house of the first two levels keeps itself and a bigger one does not.
 */
export const HOUSE_RAIN = (RAIN_ROOF * (380 / 2.25)) / M3_PER_WATER;
/**
 * Water a level-1 port's plant makes a shift: a containerised reverse-osmosis plant at the small end, 20 m³ a day
 * (docs/sea-facts.md: 20 to 240), enough for 200 people. Its power is already taken out of what the port makes.
 */
export const PORT_WATER = 20 / M3_PER_WATER;
/** Mood every household loses when the town has no water at all; a part-watered town loses a share. */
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
/** A day's figures from the builder (blocks.ts `systems`) as the town's, a shift. Every bed's sleeper draws power, as a house's residents do. */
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
/** What the panels built by hand make just now against their day's average: the climate's sun and the storm, and the hour as far as no battery carries it. */
export const kitSunOf = (town: Town) => town.sun * ((town.kit?.carry ?? 0) + (1 - (town.kit?.carry ?? 0)) * (town.daylight ?? 1));

/** One shift's worth of everything. */
export interface Flow {
	jobs: number;
	/** The share of jobs that have someone to do them. */
	staffed: number;
	powerMade: number;
	powerUsed: number;
	/** The share of the power wanted that there is. */
	powered: number;
	foodMade: number;
	foodEaten: number;
	fed: number;
	/** Food nobody eats: it is sold. */
	foodSpare: number;
	waterMade: number;
	waterDrunk: number;
	watered: number;
	/** Where the water comes from: the houses' rain, the ports' plants, the parts built by hand. */
	waterBy: { rain: number; ports: number; parts: number };
	/** What the panels and the turbines built by hand make just now against their day's average. */
	partsSun: number;
	partsWind: number;
	/** What the mines could dig and the factories could make, and what they did. */
	oreCould: number;
	oreMade: number;
	goodsCould: number;
	goodsMade: number;
	oreUsed: number;
	/** Units the ports can ship and store, and what they shipped. */
	ships: number;
	store: number;
	shipGoods: number;
	shipOre: number;
	/** Ore and goods left in store after the shift. */
	ore: number;
	goods: number;
	/** Where the power and the food come from, and where the power goes. */
	powerBy: { ports: number; solar: number; wind: number; rigs: number; lanes: number; parts: number };
	powerTo: { houses: number; works: number; parts: number };
	foodBy: { ports: number; fish: number; farms: number; kelp: number; larder: number; lanes: number; parts: number };
	/** Spare food sent down the lanes: it is not sold here. */
	foodOut: number;
	/** Ore each deck dug into its own heap this shift, in step with the town's decks. */
	dug: number[];
	/** Food taken from the larder to cover the shift, and consumers no power line reaches. */
	larderUsed: number;
	offGrid: number;
}

export const specOf = (use: Use): BuildSpec | undefined => BUILDS.find((b) => b.id === use) ?? FIXED.find((b) => b.id === use);
export const worthOf = (level: number) => LEVEL_WORTH[level - 1] ?? 1;
/** How much a row of seabed habitats lifts the fish pens. */
export const habitatLift = (habitats: number) => 1 + Math.min(HABITAT_MOST, HABITAT_LIFT * habitats);

/** Kinds that slow when power is short, and kinds that only stop without a line. */
const SLOWED: readonly Use[] = ["fish", "mine", "factory"];
const LINED: readonly Use[] = ["aquarium", "station"];
/** How well a deck runs on the power it gets: the town's share if a line reaches it, a hand-cranked quarter if not. */
export const powerOf = (deck: Deck, powered: number) => (SLOWED.includes(deck.use) ? (deck.grid === false ? OFF_GRID : powered) : LINED.includes(deck.use) && deck.grid === false ? OFF_GRID : 1);

/** What one shift makes of a town. Nothing is changed: the game keeps `ore`, `goods` and each mine's heap from the result on payday. */
export const flowOf = (town: Town): Flow => {
	let [jobs, powerMade, powerUsed, ports, offGrid, portFood, houses] = [0, 0, 0, 0, 0, 0, 0];
	const kit = town.kit ?? { power: 0, draw: 0, food: 0, grown: 0 };
	// Panels by the sun and the hour, turbines by the wind, as the decks' own are; a wave float as steady as the swell.
	const [partsSun, partsWind] = [kitSunOf(town), town.wind];
	const partsPower = kit.power + (kit.solar ?? 0) * partsSun + (kit.wind ?? 0) * partsWind;
	const powerBy = { ports: 0, solar: 0, wind: 0, rigs: town.rigs * RIG_POWER, lanes: town.powerIn ?? 0, parts: partsPower };
	const powerTo = { houses: 0, works: 0, parts: kit.draw };
	for (const deck of town.decks) {
		const { use, level } = deck;
		const b = specOf(use);
		if (!b) continue;
		const worth = worthOf(level);
		jobs += b.jobs * level;
		if (b.power > 0) {
			const made = b.power * worth * (use === "solar" ? town.sun : use === "wind" ? town.wind : 1);
			powerMade += made;
			if (use === "solar") powerBy.solar += made;
			else if (use === "wind") powerBy.wind += made;
			else powerBy.ports += made;
		} else if (b.power < 0 && deck.grid === false) {
			// No line reaches it: it draws nothing.
			offGrid++;
		} else {
			powerUsed += -b.power * level;
			if (use === "house") powerTo.houses += -b.power * level;
			else powerTo.works += -b.power * level;
		}
		if (use === "port") ports += worth;
		if (use === "port") portFood += b.food * worth;
		if (use === "house") houses++;
	}
	// Built parts are on the town's grid wherever they stand: they are built by hand, close to it.
	powerMade += town.rigs * RIG_POWER + (town.powerIn ?? 0) + partsPower;
	powerUsed += kit.draw;
	const staffed = jobs ? Math.min(1, town.residents / jobs) : 0;
	const powered = powerUsed ? Math.min(1, powerMade / powerUsed) : 1;

	// Each producer by what its neighbours and its power line make of it.
	let [fishFood, farmFood, factories, oreCould, oreMade] = [0, 0, 0, 0, 0];
	let glassFood = 0;
	const dug = town.decks.map((deck) => {
		const b = specOf(deck.use);
		if (!b) return 0;
		const run = worthOf(deck.level) * (deck.near ?? 1) * powerOf(deck, powered);
		if (deck.use === "fish") fishFood += b.food * run;
		if (deck.use === "farm") farmFood += b.food * run;
		// Under glass the site's soil and the weather count for nothing: what it grows is added after them.
		if (deck.use === "greenhouse") glassFood += b.food * worthOf(deck.level) * powerOf(deck, powered);
		if (deck.use === "factory") factories += run;
		if (deck.use !== "mine") return 0;
		const could = ORE_MINE * run * town.mine * staffed;
		const made = Math.max(0, Math.min(could, deck.room ?? Infinity));
		oreCould += could;
		oreMade += made;
		return made;
	});

	const foodBy = { ports: portFood, fish: fishFood * town.fish * staffed, farms: farmFood * town.crops * staffed + glassFood * staffed, kelp: town.kelp * KELP_FOOD, larder: 0, lanes: town.foodIn ?? 0, parts: kit.food + kit.grown * powered };
	const landed = foodBy.ports + foodBy.fish + foodBy.farms + foodBy.kelp + foodBy.lanes + foodBy.parts;
	const foodEaten = town.residents * FOOD_EACH;
	// What the nets brought in by hand covers a short shift, and no more.
	const larderUsed = Math.min(town.larder ?? 0, Math.max(0, foodEaten - landed));
	foodBy.larder = larderUsed;
	const foodMade = landed + larderUsed;
	const fed = foodEaten ? Math.min(1, foodMade / foodEaten) : 1;
	// The membranes built by hand run as far as the town's power does; rain needs none.
	const waterBy = { rain: houses * HOUSE_RAIN, ports: ports * PORT_WATER, parts: (kit.water ?? 0) + (kit.pumped ?? 0) * powered };
	const waterMade = waterBy.rain + waterBy.ports + waterBy.parts;
	const waterDrunk = town.residents * WATER_EACH;

	const store = PORT_STORE * Math.max(1, ports);
	const ships = (PORT_SHIPS * ports * staffed) / Math.max(1, town.jam ?? 1);
	const goodsCould = GOODS_FACTORY * factories * staffed;
	// Factories work from the ore already in store; then the ports ship, goods first, and ore with the room left.
	const goodsMade = Math.max(0, Math.min(goodsCould, town.ore / ORE_PER_GOODS, store - town.goods));
	const oreUsed = goodsMade * ORE_PER_GOODS;
	const shipGoods = Math.min(town.goods + goodsMade, ships);
	const shipOre = Math.max(0, Math.min(town.ore - oreUsed, ships - shipGoods));
	return {
		jobs,
		staffed,
		powerMade,
		powerUsed,
		powered,
		foodMade,
		foodEaten,
		fed,
		foodSpare: Math.max(0, landed - foodEaten - (town.foodOut ?? 0)),
		waterMade,
		waterDrunk,
		watered: waterDrunk ? Math.min(1, waterMade / waterDrunk) : 1,
		waterBy,
		partsSun,
		partsWind,
		foodOut: town.foodOut ?? 0,
		oreCould,
		oreMade,
		goodsCould,
		goodsMade,
		oreUsed,
		ships,
		store,
		shipGoods,
		shipOre,
		ore: town.ore - oreUsed - shipOre,
		goods: town.goods + goodsMade - shipGoods,
		powerBy,
		powerTo,
		foodBy,
		dug,
		larderUsed,
		offGrid,
	};
};

/** Credits one deck makes in a shift before tax: rent, a catch, harbour dues. Ore, goods and spare food are paid for at the ports instead. */
export const creditsOf = (deck: Deck, town: Town, flow: Flow) => {
	const b = specOf(deck.use);
	if (!b) return 0;
	if (deck.use === "house") return deck.holds * RENT * STREET_RENT ** Number(deck.street);
	const made = b.pay * worthOf(deck.level) * (b.jobs ? flow.staffed : 1) * (deck.use === "fish" ? town.fish * (deck.near ?? 1) : deck.use === "port" ? town.exports : 1) * powerOf(deck, flow.powered);
	return made * STREET_TRADE ** Number(deck.street);
};

/** Credits the ports and the seabed bring in over a shift before tax, by which tax they fall under. */
export const tradeOf = (town: Town, flow: Flow) => ({
	general: flow.shipGoods * GOODS_PRICE * town.exports + flow.foodSpare * FOOD_PRICE,
	fish: town.kelp * KELP_FOOD,
	mine: flow.shipOre * ORE_PRICE * town.exports + town.rigOre * RIG_PAY,
});

/** What takes mood off every household when the town runs short. */
export const shortages = (flow: Flow) => ({
	Hungry: -HUNGER * (1 - flow.fed),
	"No power": -BLACKOUT * (1 - flow.powered),
	Thirsty: -THIRST * (1 - flow.watered),
});

/** A number for a label: whole above ten, one decimal under. */
export const fmt = (v: number) => String(Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
const times = (v: number) => `×${(Math.round(v * 100) / 100).toString()}`;
const mood = (v: number) => `${v > 0 ? "+" : "−"}${fmt(Math.abs(v) * 100)}`;
const lines = (list: (string | false | 0 | null | undefined)[]) => list.filter(Boolean) as string[];

/** What the labels need to know about the town and its books. */
export interface Books {
	town: Town;
	flow: Flow;
	tax: number;
	fishTax: number;
	mineTax: number;
	/** Everything that multiplies income: government, laws, communications, parks, wages. */
	lift: number;
	/** Seconds a crop takes to ripen here, and credits a level-1 harvest brings in at today's tax. */
	ripens: number;
	harvest: number;
}

/**
 * A build's numbers at a level, in today's conditions and at today's tax. With `live`, the deck is standing: its
 * real household, and whether it is running short. `cost` is what the next level costs.
 */
export const statLines = (use: Use, level: number, books: Books, live?: { holds: number; street: boolean; near?: number; grid?: boolean }, cost?: number | null): string[] => {
	const b = specOf(use);
	if (!b) return ["Nothing built: pick a part and lay it"];
	const { town, flow } = books;
	const worth = worthOf(level);
	// A build in the list is quoted fully staffed and powered; one that stands, as it is running.
	const staffed = live && b.jobs ? flow.staffed : 1;
	const powered = live ? powerOf({ use, level, holds: 0, street: false, grid: live.grid }, flow.powered) : 1;
	const near = live?.near ?? 1;
	const street = live?.street ? (use === "house" ? STREET_RENT : STREET_TRADE) : 1;
	const take = (made: number, rate: number) => fmt((made * rate * books.lift) / 100);
	const needs = lines([b.jobs > 0 && `Jobs ${b.jobs * level}`, b.power < 0 && `Uses ${-b.power * level} power`]).join(" · ");
	const out: string[] = [];
	if (use === "house") {
		const room = HOUSE_HOLDS[level - 1] ?? 5;
		const holds = live?.holds ?? room;
		out.push(`Houses ${live ? holds : `${room} or ${room + 1}`} residents`, `Rent ${take(holds * RENT * street, books.tax)} credits / shift at ${books.tax}% tax`, `Eats ${fmt(holds * FOOD_EACH)} food · Uses ${level} power`);
		if (live?.street) out.push("On a street: rent +25%");
	} else if (use === "grass") {
		out.push(`Mood +${10 * level}, shared between all houses`, "Parks that touch: +25% each, to ×3", `Income +${2 * level}%, to +40% in all`);
	} else if (use === "fish") {
		out.push(
			`Lands ${fmt(b.food * worth * town.fish * staffed * powered * near)} food / shift`,
			`Catch ${take(b.pay * worth * town.fish * staffed * powered * near * street, books.fishTax)} credits / shift at ${books.fishTax}% fish tax`,
			`The catch piles up here, to ${fmt(FISH_HOLD * worth)}: tap to collect, or a Drone pad in reach does`,
			`${needs} · Fish here ${times(town.fish)}`,
			...(live ? [] : ["Mining or a Factory beside it cuts the catch; a reef near it adds"]),
		);
	} else if (use === "farm") {
		out.push(
			`Grows ${fmt(b.food * worth * town.crops * staffed * near)} food / shift`,
			`Ripe crop: tap for ${fmt(books.harvest * worth)} credits at ${books.tax}% tax`,
			`Ripens in ${Math.round(books.ripens)} s · tap to water`,
			`${needs} · Soil here ${times(town.crops)}`,
		);
	} else if (use === "mine") {
		const ore = ORE_MINE * worth * town.mine * staffed * powered;
		out.push(
			`Digs ${fmt(ore)} ore / shift into its heap, to ${fmt(MINE_HOLD * worth)}`,
			"Tap to send the heap to the port store, or a Drone pad in reach does",
			`Shipped raw: ${take(ore * ORE_PRICE * town.exports, books.mineTax)} credits / shift at ${books.mineTax}% mining tax`,
			`A Factory makes ${ORE_PER_GOODS} ore into 1 goods, paid ${GOODS_PRICE} not ${ORE_PER_GOODS * ORE_PRICE}`,
			`${needs} · Ore here ${times(town.mine)}`,
			...(live ? [] : ["Beside it: fish pens −25%, farms −20%, houses mood −6"]),
		);
	} else if (use === "factory") {
		const goods = GOODS_FACTORY * worth * staffed * powered * near;
		out.push(
			`Makes ${fmt(goods)} goods / shift from ${fmt(goods * ORE_PER_GOODS)} ore`,
			`Shipped: ${take(goods * GOODS_PRICE * town.exports, books.tax)} credits / shift at ${books.tax}% tax`,
			`Platforms ${10 * level}% cheaper and built faster`,
			needs,
			...(live ? [] : ["A Mine or Port beside it: goods +10% each. Beside it: fish pens −15%, farms −20%, houses mood −5"]),
		);
	} else if (use === "port") {
		out.push(
			`Ships ${fmt((PORT_SHIPS * worth * staffed) / (live ? Math.max(1, town.jam ?? 1) : 1))} ore or goods / shift · stores ${fmt(PORT_STORE * worth)} of each`,
			`Berths for ${fmt(PORT_BERTHS * worth)} ships · makes ${fmt(b.power * worth)} power for decks within ${POWER_REACH} · lands ${fmt(b.food * worth)} food`,
			`Harbour dues ${take(b.pay * worth * staffed * street * town.exports, books.tax)} credits / shift at ${books.tax}% tax`,
			`${needs} · Keeps ${level} tug${level > 1 ? "s" : ""}`,
		);
	} else if (use === "solar") {
		out.push(`Makes ${fmt(b.power * worth * town.sun)} power`, `Reaches decks within ${POWER_REACH}; Streets carry it further at no cost`, `Sun here ${times(town.sun)} · a storm halves it`);
	} else if (use === "wind") {
		out.push(`Makes ${fmt(b.power * worth * town.wind)} power now`, `Clear ${fmt(b.power * worth * WIND.Clear)} · Windy ${fmt(b.power * worth * WIND.Windy)} · Storm ${fmt(b.power * worth * WIND.Storm)}`, `Reaches decks within ${POWER_REACH}; Streets carry it further`, "Needs no sun and no staff");
	} else if (use === "aquarium") {
		out.push(`Tickets ${take(b.pay * worth * staffed * street, books.tax)} credits / shift at ${books.tax}% tax`, `Mood +${fmt(AQUARIUM_MOOD * 100)} per level, to +${fmt(AQUARIUM_MOST * 100)}`, needs);
	} else if (use === "lighthouse") {
		out.push(`Ports paid +${Math.round(LIGHTHOUSE_LIFT * 100)}% per level, to +${Math.round(LIGHTHOUSE_LIFT * LIGHTHOUSE_MOST * 100)}%: dues, ore and goods`, `Tidal waves take ${Math.round((1 - LIGHTHOUSE_WAVE) * 100)}% fewer decks`, needs);
	} else if (use === "station") {
		out.push(`Grant ${take(b.pay * worth * staffed * street, books.tax)} credits / shift at ${books.tax}% tax`, `Counts as ${STATION_SCIENTISTS * level} Scientists when a visitor's choice calls on them`, needs);
	} else if (use === "comms") {
		out.push("All income +25%, then +10% for each level after the first", "Tidal waves take 10% of outer decks, not 28%", "Mood +3 per level, to +8", needs);
	} else if (use === "drones") {
		out.push(`Collects from farms, fish pens and mines within ${shown(DRONE_REACH[level - 1] ?? 5.4)} m, and rigs below`, `One pickup every ${fmt(2 / level)} s`, "Mood +3 per level, to +10", needs);
	} else if (use === "school" || use === "clinic") {
		out.push("Mood +2.5 per level, to +10 with the other services", "From 250 residents: one service level per 125, or mood −15", needs);
	} else if (use === "hall") {
		out.push("From 250 residents: one level per 250, or mood −18", needs);
	} else if (use === "street") {
		out.push("Carries power: decks along it count as next to the source", "Houses beside it: rent +25%", "Workplaces beside it: income +15%", "Mood +8 when every house fronts one");
	} else if (use === "dock") {
		out.push(`Berths for ${DOCK_BERTHS} ships: eases harbour congestion`, "Works only with a side on open water", "Idle tugs tie up here");
	}
	if (use === "house" && !live) out.push("Beside it: Park, School, Clinic mood +3 · Mining −6 · Factory −5");
	if (live && (b.jobs > 0 || b.power < 0)) {
		const slowed = use === "fish" || use === "mine" || use === "factory";
		const short = lines([b.jobs > 0 && flow.staffed < 0.995 && `staff ${Math.round(flow.staffed * 100)}%`, slowed && flow.powered < 0.995 && `power ${Math.round(flow.powered * 100)}%`]);
		if (short.length) out.push(`Short: ${short.join(" · ")}`);
		if (use === "factory" && flow.goodsMade < flow.goodsCould - 0.01) out.push(town.goods >= flow.store - 0.01 ? "Idle: goods store full. Build a Port" : flow.goodsMade < 0.01 ? "Idle: no ore in store. Collect a Mine's heap" : `Short of ore: making ${fmt(flow.goodsMade)} of ${fmt(flow.goodsCould)} in all`);
		if (use === "port" && flow.shipGoods + flow.shipOre >= flow.ships - 0.01 && flow.ore + flow.goods > 0.5) out.push((town.jam ?? 1) > 1.005 ? `Harbour jammed: shipping ÷${fmt(town.jam ?? 1)}. Order Docks` : "Shipping all it can: the store is filling");
	}
	if (level < MAX_LEVEL && use !== "street" && use !== "dock") {
		const next = level + 1;
		const gain = use === "house" ? `houses ${HOUSE_HOLDS[next - 1]} or ${(HOUSE_HOLDS[next - 1] ?? 0) + 1}` : use === "grass" ? `mood +${10 * next}` : b.jobs || b.power > 0 ? `output ×${fmt(worthOf(next) / worth)}${b.jobs ? `, jobs ${b.jobs * next}` : ""}` : "";
		if (gain) out.push(`Level ${next}: ${gain}${cost ? ` · ${cost} credits` : ""}`);
	}
	return out;
};

/** What the yard builds. */
export const platformLines = (kind: PlatformId, seconds: number): string[] =>
	kind === "flotation"
		? ["A full deck: anything can be built on it", `Built in ${fmt(seconds)} s, then towed to the berth by a tug`]
		: kind === "street"
			? ["Carries power: decks along it count as next to the source", "Houses beside it: rent +25%", "Workplaces beside it: income +15%", "Mood +8 when every house fronts one", "Nothing can be built on it"]
			: [`Berths for ${DOCK_BERTHS} ships: eases harbour congestion`, "Only for a berth with a side on open water", "Shut in later, it stops working", "Idle tugs tie up here"];

/** What can be built on the seabed, at a spot `fish` and `ore` rich (0 to 1). */
export const seabedLines = (kind: string, fish: number, ore: number, books: Pick<Books, "fishTax" | "mineTax" | "lift">, where: string, foul = ""): string[] => seabedBase(kind, fish, ore, books, where).concat(kind === "kelp" || kind === "habitat" || kind === "coral" ? [foul || "Keep it clear of Mining (4 m) and Oil Rigs (8 m)"] : []);
const seabedBase = (kind: string, fish: number, ore: number, books: Pick<Books, "fishTax" | "mineTax" | "lift">, where: string): string[] => {
	const take = (made: number, rate: number) => fmt((made * rate * books.lift) / 100);
	if (kind === "kelp") return [`Lands ${fmt(KELP_FOOD * (0.5 + fish))} food / shift ${where}`, `Also pays ${take(KELP_FOOD * (0.5 + fish), books.fishTax)} credits / shift at ${books.fishTax}% fish tax`, "No jobs, no power", "Eases ecosystem strain"];
	if (kind === "habitat") return [`Fish pens +${Math.round(HABITAT_LIFT * 100)}% each, to +${Math.round(HABITAT_MOST * 100)}% in all`, `A pen within ${shown(7)} m: +8% more, to +24%`, "Eases ecosystem strain"];
	if (kind === "rig")
		return [
			`Makes ${RIG_POWER} power for decks within ${shown(6)} m`,
			`Oil: ${take(RIG_PAY * (0.5 + ore), books.mineTax)} credits / shift ${where} at ${books.mineTax}% mining tax`,
			`Oil piles up, to ${RIG_HOLD}: tap the water over it to collect, or a Drone pad does`,
			`Within ${shown(8)} m: fish pens −25%, houses mood −4, reefs and kelp spoiled`,
			"Mood −3 each, to −12 · adds ecosystem strain",
		];
	if (kind === "coral") return [`Fish pens +${Math.round(HABITAT_LIFT * 100)}% each, to +${Math.round(HABITAT_MOST * 100)}% with habitats`, `Mood +${fmt(CORAL_MOOD * 100)} each, to +${fmt(CORAL_MOST * 100)}`, "Eases ecosystem strain"];
	if (kind === "foundation") return ["Goes under a deck", "That deck is never lost to a tidal wave", `Holds ${FOUNDATION_HOLDS} platforms against the current, and cannot be hauled up`];
	if (kind === "anchor") return ["Goes under a deck", `Holds ${ANCHOR_HOLDS} platforms against the current`, "A town with less hold than platforms drags; with none down it drifts", "Sea: haul every anchor up to drift on purpose, drop them to stop"];
	return [];
};

/** The three tax rates. */
export const taxLines = (which: "tax" | "fishTax" | "mineTax"): string[] => [
	which === "tax" ? "The town's share of rent, harbour dues, goods shipped, harvests and spare food" : which === "fishTax" ? "The town's share of fish-pen catches and kelp" : "The town's share of ore shipped and oil",
	"Each point above 10%: mood −1.5",
	"Each point below 10%: mood +1",
	which === "tax" ? "" : "Felt by how much of the town works there",
].filter(Boolean);

/** A climate's numbers, and what can be built only there (`seabed`: the seabed builds, which this file does not know). */
export const climateLines = (map: MapSpec, seabed: readonly { label: string; only?: string }[] = []): string[] => {
	const only = [...BUILDS, ...seabed].filter((b) => b.only === map.id).map((b) => b.label);
	return lines([
		`Fish ${times(map.fish)} · Ore ${times(map.mine)} · Crops ${times(map.crops)}`,
		`Solar ${times(map.light)} · Waves ${times(map.calm)}`,
		lines([map.mood !== 0 && `Mood ${mood(map.mood)}`, `Storms ${Math.round(map.storms * 100)}% of the time`]).join(" · "),
		only.length > 0 && `Only here: ${only.join(", ")}`,
	]);
};

/** A difficulty: lives, how long a meal lasts, when the shark comes, what a lost life costs, and how the town is priced and paid. */
export const modeLines = (mode: ModeSpec): string[] =>
	mode.creative
		? ["Everything is learned and free", "Nothing can kill", "Never hungry", "Nobody leaves"]
		: [
				`${START.life} lives${mode.mends ? " · one back each dawn" : ""}`,
				`A fish lasts ${Math.round(((ITEMS.fish.eat ?? 0) / FED) * (DAY_SECONDS / mode.hunger))} s · Fed lasts ${Math.round(DAY_SECONDS / mode.hunger)} s`,
				`A shark comes after ${Math.round(1 / (SHARK_IDLE * mode.shark))} s in open water · the first only circles`,
				`A lost life takes ${Math.round(LOSS * 100)}% of the bag · the last takes all of it`,
				`Prices ${times(mode.prices)} · Income ${times(mode.wages)}`,
				lines([mode.mood !== 0 && `Mood ${mood(mode.mood)}`, `A sad household leaves after ${mode.patience} s`]).join(" · "),
			];



/** A survey site: what its water, ground and soil make of a level-1 build in this climate. */
export const siteLines = (site: Site, map: MapSpec): string[] => {
	const fish = BUILDS.find((b) => b.id === "fish")?.food ?? 0;
	const farm = BUILDS.find((b) => b.id === "farm")?.food ?? 0;
	return [
		`Fish ${times(site.fish * map.fish)}: a pen lands ${fmt(fish * site.fish * map.fish)} food / shift`,
		`Ore ${times(site.ore * map.mine)}: a mine digs ${fmt(ORE_MINE * site.ore * map.mine)} ore / shift`,
		`Soil ${times(site.soil * map.crops)}: a farm grows ${fmt(farm * site.soil * map.crops)} food / shift`,
		`Waves ${times(site.calm * map.calm)}${site.calm < 0.7 ? " · sheltered by land" : ""}`,
	];
};

/** The sun a solar deck gets: the climate's, less in a storm. */
export const sunOf = (map: MapSpec, storm: boolean) => map.light * (storm ? STORM_SUN : 1);

/** The readouts, explained: where each number comes from this shift. `rate` turns credits made into credits taken. */
export const explain = {
	credits: (books: Books, upkeep: number): string[] => {
		const { town, flow } = books;
		const by = (use: Use) => town.decks.reduce((sum, deck) => sum + (deck.use === use ? creditsOf(deck, town, flow) : 0), 0);
		const take = (made: number, rate: number) => (made * rate * books.lift) / 100;
		const rows: [string, number][] = [
			["Rent", take(by("house"), books.tax)],
			["Fish catch", take(by("fish"), books.fishTax)],
			["Harbour dues", take(by("port"), books.tax)],
			["Aquarium tickets", take(by("aquarium"), books.tax)],
			["Research grants", take(by("station"), books.tax)],
			["Goods shipped", take(flow.shipGoods * GOODS_PRICE * town.exports, books.tax)],
			["Ore shipped", take(flow.shipOre * ORE_PRICE * town.exports, books.mineTax)],
			["Spare food sold", take(flow.foodSpare * FOOD_PRICE, books.tax)],
			["Kelp", take(town.kelp * KELP_FOOD, books.fishTax)],
			["Oil", take(town.rigOre * RIG_PAY, books.mineTax)],
			["Upkeep of the decks", -upkeep],
		];
		const total = rows.reduce((sum, [, v]) => sum + v, 0);
		return [`${total < 0 ? "−" : "+"}${fmt(Math.abs(total))} credits / shift at today's taxes`, ...rows.filter(([, v]) => Math.abs(v) >= 0.05).map(([label, v]) => `${label} ${v < 0 ? "−" : "+"}${fmt(Math.abs(v))}`), "Fish catches and oil are paid when collected; farm harvests when picked"];
	},
	jobs: (flow: Flow, residents: number): string[] => [
		`${flow.jobs} jobs · ${residents} residents`,
		flow.jobs > residents ? `Workplaces run at ${Math.round(flow.staffed * 100)}%: more residents needed` : "Every job is filled",
		residents > flow.jobs ? `${residents - flow.jobs} without work: mood −${fmt(22 * (1 - flow.jobs / Math.max(1, residents)))}` : "Nobody is without work",
	],
	power: (flow: Flow): string[] =>
		lines([
			`Made ${fmt(flow.powerMade)}: ${lines([flow.powerBy.ports > 0 && `ports ${fmt(flow.powerBy.ports)}`, flow.powerBy.solar > 0 && `solar ${fmt(flow.powerBy.solar)}`, flow.powerBy.wind > 0 && `wind ${fmt(flow.powerBy.wind)}`, flow.powerBy.rigs > 0 && `rigs ${fmt(flow.powerBy.rigs)}`, flow.powerBy.lanes > 0 && `lanes ${fmt(flow.powerBy.lanes)}`, flow.powerBy.parts > 0 && `parts ${fmt(flow.powerBy.parts)}`]).join(" · ") || "none"}`,
			`Needed ${fmt(flow.powerUsed)}: houses ${fmt(flow.powerTo.houses)} · workplaces ${fmt(flow.powerTo.works)}${flow.powerTo.parts > 0 ? ` · parts ${fmt(flow.powerTo.parts)}` : ""}`,
			flow.powered < 1 ? `Short: fish pens, mines and factories run at ${Math.round(flow.powered * 100)}%` : "Enough: nothing is slowed",
			flow.powered < 1 && `Mood −${fmt(BLACKOUT * 100 * (1 - flow.powered))}. Build more power`,
			`Reach: ${POWER_REACH} decks from Solar, Wind or a Port, ${shown(6)} m from a rig. Streets carry it at no cost`,
			flow.offGrid > 0 && `${flow.offGrid} off the grid: works run at ${Math.round(OFF_GRID * 100)}%, houses mood −12. Point at a deck to see why`,
			flow.powerBy.parts > 0 && `Parts now: panels ×${fmt(flow.partsSun)} · turbines ×${fmt(flow.partsWind)} of the average day`,
		]),
	food: (flow: Flow, larder = 0): string[] =>
		lines([
			`Made ${fmt(flow.foodMade)}: ${lines([flow.foodBy.ports > 0 && `ports ${fmt(flow.foodBy.ports)}`, flow.foodBy.fish > 0 && `fish ${fmt(flow.foodBy.fish)}`, flow.foodBy.farms > 0 && `farms ${fmt(flow.foodBy.farms)}`, flow.foodBy.kelp > 0 && `kelp ${fmt(flow.foodBy.kelp)}`, flow.foodBy.larder > 0 && `larder ${fmt(flow.foodBy.larder)}`, flow.foodBy.lanes > 0 && `lanes ${fmt(flow.foodBy.lanes)}`, flow.foodBy.parts > 0 && `parts ${fmt(flow.foodBy.parts)}`]).join(" · ") || "none"}`,
			flow.foodOut > 0 && `Sent down the lanes: ${fmt(flow.foodOut)}`,
			`Needed ${fmt(flow.foodEaten)}: each resident eats ${FOOD_EACH} a shift`,
			flow.fed < 1 ? `Short: mood −${fmt(HUNGER * 100 * (1 - flow.fed))}. Fish by hand, build Fish or a Farm` : `Spare ${fmt(flow.foodSpare)}: sold at ${FOOD_PRICE} each before tax`,
			`Larder ${fmt(larder)} / ${LARDER}: filled by fishing by hand, eaten only when a shift runs short`,
			`Fish by hand: tap open water within ${shown(CAST_REACH)} m of a deck, every ${CAST_EVERY} s, for ${CAST_FOOD[0]} to ${CAST_FOOD[1]} food and ${CAST_PAY[0]} to ${CAST_PAY[1]} credits`,
		]),
	water: (flow: Flow): string[] =>
		lines([
			`Made ${fmt(flow.waterMade)}: ${lines([flow.waterBy.rain > 0 && `rain ${fmt(flow.waterBy.rain)}`, flow.waterBy.ports > 0 && `ports ${fmt(flow.waterBy.ports)}`, flow.waterBy.parts > 0 && `parts ${fmt(flow.waterBy.parts)}`]).join(" · ") || "none"}`,
			`Needed ${fmt(flow.waterDrunk)}: each resident uses ${WATER_EACH} a shift, ${Math.round(NEEDS.water * 1000)} litres a day`,
			flow.watered < 1 ? `Short: mood −${fmt(THIRST * 100 * (1 - flow.watered))}. Raise a Port, or build Reverse osmosis or a Water tank under roofs` : `Spare ${fmt(flow.waterMade - flow.waterDrunk)}`,
			`Rain off each house ${fmt(HOUSE_RAIN)} · a level-1 Port ${fmt(PORT_WATER)}`,
		]),
	stock: (town: Town, flow: Flow, heaps = 0): string[] => [
		`Ore ${fmt(town.ore)} · Goods ${fmt(town.goods)} · room for ${fmt(flow.store)} of each`,
		`At the mines: ${fmt(heaps)} ore waiting. Tap a mine, or a Drone pad in reach collects it`,
		`Ore: dug ${fmt(flow.oreMade)} · used ${fmt(flow.oreUsed)} · shipped ${fmt(flow.shipOre)} / shift`,
		`Goods: made ${fmt(flow.goodsMade)} · shipped ${fmt(flow.shipGoods)} / shift`,
		`Ports ship ${fmt(flow.ships)} / shift, goods first: goods ${GOODS_PRICE} each, ore ${ORE_PRICE}`,
	],
	harbour: (harbour: { traffic: number; capacity: number; jam: number }, ports: number, docks: number, shut: number, residents: number, cargo: number): string[] =>
		lines([
			`Traffic ${fmt(harbour.traffic)} ships: residents ${fmt(residents * TRAFFIC_PER_RESIDENT)} · cargo ${fmt(cargo * TRAFFIC_PER_CARGO)}`,
			`Berths ${fmt(harbour.capacity)}: ports ${fmt(PORT_BERTHS * ports)} · docks ${fmt(DOCK_BERTHS * docks)}`,
			shut > 0 && `${shut} dock${shut === 1 ? "" : "s"} shut in on every side: not working`,
			harbour.jam > 1.005 ? `Congested ×${fmt(harbour.jam)}: ports ship that much slower, the yard builds that much slower` : "Clear: nothing is slowed",
			harbour.jam > 1.005 && `Mood −${fmt(JAM_MOOD * 100 * (harbour.jam - 1))}. Order Docks for berths on the town's edge, or raise a Port`,
			`One ship for every ${Math.round(1 / TRAFFIC_PER_RESIDENT)} residents and every ${Math.round(1 / TRAFFIC_PER_CARGO)} ore or goods made a shift`,
		]),
};

// ── The kit-only flow ──────────────────────────────────────────────────────────────────────────────────────────────
// The base after the free-build pivot: nothing stands on hex decks, so everything is made by the parts built with the
// kit (`kitSupply`), the seabed's kelp and rigs, the lanes and the larder. Residents are the settlers the bunks berth:
// each pays rent, and the trade stalls take more the more of them there are.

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
	/** Kelp farms and oil rigs on the seabed, each counted by how rich its spot is; oil a shift. */
	kelp: number;
	rigs: number;
	rigOre: number;
	/** Food kept from hand fishing: eaten only when a shift runs short. */
	larder?: number;
	/** Lanes: power and food brought in from other bases this shift, and spare food sent out. */
	powerIn?: number;
	foodIn?: number;
	foodOut?: number;
	/** Trade stalls standing, and whether a beacon stands high enough to lift their trade. */
	stalls?: number;
	beacon?: boolean;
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

/** Rent each resident with a berth pays a shift, before tax. */
export const RENT_EACH = RENT;
/**
 * A trade stall's take a shift, before tax: a little of its own, and more for every resident buying. One stall serves
 * `STALL_SERVES` residents: past that, another stall takes nothing more. A beacon standing high lifts it `BEACON_TRADE`.
 */
export const STALL = { base: 1.5, each: 0.3, serves: 10 } as const;
export const BEACON_TRADE = 0.1;
/** What a radio mast adds to all income, and the share of a tidal wave's losses a beacon leaves. */
export const MAST_LIFT = 0.15;
export const BEACON_WAVE = 0.5;

/** One shift of a base built with the kit. Nothing is changed. */
export const kitFlowOf = (base: Base): KitFlow => {
	const kit = base.kit ?? { power: 0, draw: 0, food: 0, grown: 0 };
	const town = { sun: base.sun, daylight: base.daylight, kit } as Town;
	const [partsSun, partsWind] = [kitSunOf(town), base.wind];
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

/** What the trade stalls take a shift before tax: those with residents to serve, lifted by a beacon. */
export const stallTrade = (stalls: number, residents: number, beacon = false) => {
	const working = Math.min(stalls, Math.ceil(residents / STALL.serves));
	return working > 0 ? (working * STALL.base + STALL.each * residents) * (beacon ? 1 + BEACON_TRADE : 1) : 0;
};

/** Credits a base brings in over a shift before tax, by which tax they fall under: rent and trade, the kelp, the oil. */
export const kitTradeOf = (base: Base, flow: KitFlow) => ({
	rent: base.residents * RENT_EACH,
	stalls: stallTrade(base.stalls ?? 0, base.residents, base.beacon),
	general: base.residents * RENT_EACH + stallTrade(base.stalls ?? 0, base.residents, base.beacon) + flow.foodSpare * FOOD_PRICE,
	fish: base.kelp * KELP_FOOD,
	mine: base.rigOre * RIG_PAY,
});

/** What takes mood off the base when it runs short. */
export const kitShortages = (flow: KitFlow) => ({
	Hungry: -HUNGER * (1 - flow.fed),
	"No power": -BLACKOUT * (1 - flow.powered),
	Thirsty: -THIRST * (1 - flow.watered),
});

/** The readouts, explained, for a base built with the kit. `lift` turns credits made into credits taken (wages, the mast), as a share. */
export const kitExplain = {
	credits: (base: Base, flow: KitFlow, rates: { tax: number; fishTax: number; mineTax: number }, lift: number, upkeep: number): string[] => {
		const trade = kitTradeOf(base, flow);
		const take = (made: number, rate: number) => (made * rate * lift) / 100;
		const rows: [string, number][] = [
			["Rent", take(trade.rent, rates.tax)],
			["Trade stalls", take(trade.stalls, rates.tax)],
			["Spare food sold", take(flow.foodSpare * FOOD_PRICE, rates.tax)],
			["Kelp", take(trade.fish, rates.fishTax)],
			["Oil", take(trade.mine, rates.mineTax)],
			["Upkeep", -upkeep],
		];
		const total = rows.reduce((sum, [, v]) => sum + v, 0);
		return [`${total < 0 ? "−" : "+"}${fmt(Math.abs(total))} credits / shift at today's taxes`, ...rows.filter(([, v]) => Math.abs(v) >= 0.05).map(([label, v]) => `${label} ${v < 0 ? "−" : "+"}${fmt(Math.abs(v))}`), `Each resident with a bunk pays ${RENT_EACH} a shift before tax`];
	},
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
			flow.fed < 1 ? `Short: mood −${fmt(HUNGER * 100 * (1 - flow.fed))}. Fish by hand, or build planters, beds and lines` : `Spare ${fmt(flow.foodSpare)}: sold at ${FOOD_PRICE} each before tax`,
			`Larder ${fmt(larder)} / ${LARDER}: filled by fishing by hand, eaten only when a shift runs short`,
		]),
	water: (flow: KitFlow): string[] =>
		lines([
			`Made ${fmt(flow.waterMade)}: rain into the tanks and the membranes`,
			`Needed ${fmt(flow.waterDrunk)}: each resident uses ${WATER_EACH} a shift, ${Math.round(NEEDS.water * 1000)} litres a day`,
			flow.watered < 1 ? `Short: mood −${fmt(THIRST * 100 * (1 - flow.watered))}. Build reverse osmosis, or a water tank under roofs` : `Spare ${fmt(flow.waterMade - flow.waterDrunk)}`,
		]),
};
