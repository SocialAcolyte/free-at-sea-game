/**
 * Machines that upgrade where they stand. A machine built with the kit (a solar panel, a turbine, a desalination
 * unit…) can be raised a mark at a time, Mk I to as far as it goes, in its own cell and slot: an upgrade never changes
 * what it takes up, only what it makes and how it looks. Each mark opens at a tier (tiers.ts `OPENS`: "mk2" to "mk5").
 * Tanks, planters, lamps and the structure do not upgrade.
 *
 * Also here, until the kit has them (blocks.ts `PARTS`): the parts the free-build pivot adds, by id, with what they cost
 * and do, so the rules that name them (tiers, favours, missions) have one list to go by.
 * Rules only: nothing here draws or keeps state.
 */
import type { ItemId } from "./saga";

/** A part's cost as blocks.ts keeps it: the items in the order they are listed, and credits. */
export interface Cost {
	items: [ItemId, number][];
	credits: number;
}

/**
 * One mark of a machine. `worth` multiplies what Mk I makes (power, food, water, catch); where a mark's own figure is
 * not a straight multiple, it is given: `power` kWh a day (made +, used −), `water` m³ a day, `food` kg a day, `bank`
 * kWh held for the night, `drones` carried, `reach` as a multiple of Mk I's. `opens` is its id in tiers.ts `OPENS`,
 * and `look` the word kit.ts draws it by.
 */
export interface MachineTier {
	label: string;
	worth: number;
	power?: number;
	water?: number;
	food?: number;
	bank?: number;
	drones?: number;
	reach?: number;
	opens: string;
	look: string;
}

/** The marks' ids in tiers.ts `OPENS`, by mark (Mk I is open with the machine). */
export const MARKS = ["", "mk2", "mk3", "mk4", "mk5"] as const;
/** The most marks a machine can have. */
export const MOST_MARKS = MARKS.length;
const mark = (n: number) => MARKS[n - 1] ?? "";

const tiers = (looks: readonly string[], each: (n: number) => Omit<MachineTier, "label" | "opens" | "look">): MachineTier[] =>
	looks.map((look, k) => ({ label: `Mk ${["I", "II", "III", "IV", "V"][k]} · ${look}`, opens: mark(k + 1), look, ...each(k + 1) }));
const by = <T>(list: readonly T[]) => (n: number) => list[n - 1] as T;

/** Each machine's marks, from Mk I. Mk I is the part as blocks.ts describes it. */
export const MACHINE_TIERS: Partial<Record<string, readonly MachineTier[]>> = {
	solar: tiers(["Polycrystalline", "Monocrystalline", "Bifacial"], (n) => ({ worth: by([1, 1.3, 1.6])(n), power: 1.8 * by([1, 1.3, 1.6])(n) })),
	wind: tiers(["Two-blade", "Three-blade", "Vertical axis"], (n) => ({ worth: by([1, 1.5, 2.2])(n), power: 2.4 * by([1, 1.5, 2.2])(n) })),
	wave: tiers(["Point float", "Twin float", "Attenuator"], (n) => ({ worth: by([1, 1.4, 2])(n), power: 48 * by([1, 1.4, 2])(n) })),
	battery: tiers(["Lead-acid", "LiFePO4", "LiFePO4 stack"], (n) => ({ worth: by([1, 2, 4])(n), bank: by([20, 40, 80])(n) })),
	// Each mark makes more fresh water, and for less power a cubic metre.
	desal: tiers(["Single membrane", "Energy recovery", "Pressure exchanger"], (n) => ({ worth: by([1, 1.5, 2.5])(n), water: by([1, 1.5, 2.5])(n), power: -by([4.5, 3.5, 3])(n) * by([1, 1.5, 2.5])(n) })),
	// More grown under more light: the pumps and lamps scale with it.
	bed: tiers(["Trough", "Nutrient film", "Vertical tower"], (n) => ({ worth: by([1, 1.6, 2.5])(n), food: 0.2 * by([1, 1.6, 2.5])(n), power: -0.6 * by([1, 1.6, 2.5])(n) })),
	mussel: tiers(["Long line", "Double line", "Raft of lines"], (n) => ({ worth: by([1, 1.5, 2])(n), food: 0.25 * by([1, 1.5, 2])(n) })),
	kelp: tiers(["Long line", "Double line", "Raft of lines"], (n) => ({ worth: by([1, 1.5, 2])(n), food: 0.18 * by([1, 1.5, 2])(n) })),
	pen: tiers(["Net pen", "Double net", "Offshore cage"], (n) => ({ worth: by([1, 1.5, 2])(n), food: 0.5 * by([1, 1.5, 2])(n) })),
	dock: tiers(["Gantry", "Twin gantry", "Hangar"], (n) => ({ worth: by([1, 1.5, 2])(n), drones: by([4, 6, 8])(n), reach: by([1, 1.5, 2])(n) })),
	mast: tiers(["Whip aerial", "Lattice mast", "Dish"], (n) => ({ worth: 1, reach: by([1, 1.5, 2])(n) })),
	beacon: tiers(["Lantern", "Fresnel lens", "Rotating beam"], (n) => ({ worth: 1, reach: by([1, 1.5, 2])(n) })),
};

/** Whether a part upgrades at all. */
export const upgrades = (id: string) => (MACHINE_TIERS[id]?.length ?? 0) > 1;
/** How many marks a part has: 1 for one that does not upgrade. */
export const marksOf = (id: string) => Math.max(1, MACHINE_TIERS[id]?.length ?? 1);
/** The mark a part is kept at: 1 to as many as it has. */
export const markOf = (id: string, tier: number) => Math.max(1, Math.min(marksOf(id), Math.floor(Number.isFinite(tier) ? tier : 1)));
/** A machine at a mark; undefined for a part that has no marks. */
export const machineOf = (id: string, tier: number): MachineTier | undefined => MACHINE_TIERS[id]?.[markOf(id, tier) - 1];

/** What each upgrade costs against the part itself: to Mk II, to Mk III, and on (the old builds' levels' multipliers). */
export const UPGRADE = [1.5, 3, 5, 8] as const;
const times = (cost: Cost, by: number): Cost => ({ items: cost.items.map(([id, n]) => [id, Math.ceil(n * by)] as [ItemId, number]), credits: Math.round(cost.credits * by) });
const add = (a: Cost, b: Cost): Cost => {
	const items = new Map(a.items);
	for (const [id, n] of b.items) items.set(id, (items.get(id) ?? 0) + n);
	return { items: [...items], credits: a.credits + b.credits };
};
/** What raising a machine from mark `from` to the next costs, from what the part itself costs (`base`); null at its last mark or for a part that does not upgrade. */
export const upgradeCost = (id: string, from: number, base: Cost): Cost | null => (markOf(id, from) >= marksOf(id) || !upgrades(id) ? null : times(base, UPGRADE[markOf(id, from) - 1] ?? 8));
/** All a machine at a mark has cost: the part and every upgrade to it. What is given back when it is taken down is blocks.ts `backOf` of this. */
export const spentOn = (id: string, tier: number, base: Cost): Cost => {
	let total: Cost = { items: base.items.map(([item, n]) => [item, n] as [ItemId, number]), credits: base.credits };
	for (let n = 1; n < markOf(id, tier); n++) {
		const step = upgradeCost(id, n, base);
		if (step) total = add(total, step);
	}
	return total;
};

/** The parts the free-build pivot adds, until blocks.ts has them: what each is called, where it goes, what it costs, and does. */
export const KIT_TO_COME = [
	{ id: "pen", label: "Fish pen", slot: "fill", needs: "under", cost: { kelp: 3, wood: 2, scrap: 1 }, does: "0.5 kg of fish a day; the catch piles up to be collected" },
	{ id: "workbench", label: "Workbench", slot: "fill", cost: { wood: 3, scrap: 1 }, does: "Where things are made" },
	{ id: "fueltank", label: "Fuel tank", slot: "fill", cost: { scrap: 4, credits: 20 }, does: "Holds the base's fuel; refuels boats moored within reach" },
	{ id: "cleat", label: "Mooring cleat", slot: "edge", needs: "waterline", cost: { wood: 2, scrap: 1 }, does: "Boats berth here; it counts as a dock" },
	{ id: "stall", label: "Trade stall", slot: "fill", cost: { wood: 3, credits: 10 }, does: "Sell the bag here; trade income each shift, more with more residents" },
	{ id: "mast", label: "Radio mast", slot: "fill", needs: "sky", power: -0.5, cost: { scrap: 3, credits: 35 }, does: "Warns of waves; settlers call; income" },
	{ id: "beacon", label: "Beacon", slot: "fill", needs: "sky", cost: { stone: 3, scrap: 2, credits: 20 }, does: "Two storeys up or more: waves take half as much, trade +10%" },
	{ id: "cot", label: "Sick-bay cot", slot: "fill", sleeps: 1, cost: { wood: 2, kelp: 2, credits: 15 }, does: "A lost life mends at dawn; a service" },
	{ id: "desk", label: "Desk", slot: "fill", cost: { wood: 2 }, does: "A service" },
	{ id: "labbench", label: "Lab bench", slot: "fill", power: -1.5, cost: { scrap: 3, credits: 40 }, does: "Research is faster; counts as 2 Scientists" },
	{ id: "dredge", label: "Dredge", slot: "fill", needs: "under", power: -3, cost: { scrap: 6, credits: 60 }, does: "Ore into a hopper" },
] as const;
export type NewPartId = (typeof KIT_TO_COME)[number]["id"];
/** What a part to come is called; "" for an id that is not one. */
export const labelToCome = (id: string): string => KIT_TO_COME.find((part) => part.id === id)?.label ?? "";
