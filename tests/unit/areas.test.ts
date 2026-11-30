import { describe, expect, it } from "vitest";
import {
	areasOf,
	DARK_HOUSE,
	DOCK_BERTHS,
	FACTORY_BY_LINK,
	FARM_BY_PEN,
	FARM_BY_WORKS,
	FARM_LEAST,
	foulAt,
	harbourOf,
	HOUSE_BEST,
	HOUSE_BY,
	HOUSE_BY_BUSY_PORT,
	HOUSE_BY_RIG,
	HOUSE_WORST,
	JAM_MOST,
	MINE_FOUL,
	NEEDS_POWER,
	type Node,
	PEN_BY_FACTORY,
	PEN_BY_MINE,
	PEN_BY_RIG,
	PEN_LEAST,
	PORT_BERTHS,
	POWER_REACH,
	previewOf,
	REEF_NEAR,
	REEF_NEAR_MOST,
	RIG_FOUL,
	RIG_REACH,
	spoiled,
	TRAFFIC_PER_CARGO,
	TRAFFIC_PER_RESIDENT,
} from "@/game/areas";
import type { Use } from "@/game/economy";
import { BUILDS, shown } from "@/game/world";
import { ringed, row } from "./helpers";

const area = (nodes: Node[], i: number, sunk: { kind: string; x: number; z: number }[] = []) => {
	const found = areasOf(nodes, sunk).get(i);
	if (!found) throw new Error(`no deck ${i}`);
	return found;
};
const texts = (nodes: Node[], i: number, sunk: { kind: string; x: number; z: number }[] = []) => area(nodes, i, sunk).notes.map((note) => note.text);

describe("power lines", () => {
	it("reach three decks from where power is made, and no further", () => {
		const nodes = row("solar", "bare", "bare", "house", "house");
		expect(area(nodes, 3)).toMatchObject({ grid: true, hops: POWER_REACH, source: "Solar" });
		expect(area(nodes, 4)).toMatchObject({ grid: false, hops: POWER_REACH + 1 });
		expect(texts(nodes, 4)[0]).toContain(`Mood −${Math.round(-DARK_HOUSE * 100)}`);
	});

	it("run along a street for nothing", () => {
		const nodes = row("solar", "street", "street", "street", "street", "street", "bare", "bare", "house", "house");
		expect(area(nodes, 8)).toMatchObject({ grid: true, hops: 3 });
		expect(area(nodes, 9).grid).toBe(false);
		expect(area(row("wind", "street", "house"), 2).hops).toBe(1);
	});

	it("start at solar, wind and ports, and at nothing else", () => {
		for (const use of ["solar", "wind", "port"] as const) expect(area(row(use, "house"), 1).grid).toBe(true);
		for (const b of BUILDS) if (b.power <= 0) expect(area(row(b.id, "house"), 1).grid, b.id).toBe(false);
		expect(texts(row("farm", "house"), 1)[0]).toContain("nothing makes power");
	});

	it("agree with the economy about which builds make power", () => {
		// `areas.ts` keeps its own list of sources; a new generator added to BUILDS must be added there too.
		for (const b of BUILDS) expect(area(row(b.id, "house"), 1).grid, `${b.id} makes ${b.power}`).toBe(b.power > 0);
	});

	it("list as needing a line exactly the builds that draw power", () => {
		expect([...NEEDS_POWER].sort()).toEqual(
			BUILDS.filter((b) => b.power < 0)
				.map((b) => b.id)
				.sort(),
		);
	});

	it("take the nearest source", () => {
		const nodes = row("solar", "bare", "bare", "house", "port");
		expect(area(nodes, 3)).toMatchObject({ hops: 1, source: "Port" });
	});

	it("come ashore from a rig at every deck near it", () => {
		const nodes = row("house", "bare", "bare", "bare", "house", "house");
		const rig = [{ kind: "rig", x: 0, z: RIG_REACH - 0.1 }];
		expect(area(nodes, 0, rig)).toMatchObject({ grid: true, hops: 1, source: "Oil Rig" });
		// Only the first deck is within the cable's reach: the line runs on from it like any other.
		expect(area(nodes, 2, rig)).toMatchObject({ grid: true, hops: 3 });
		expect(area(nodes, 4, rig).grid).toBe(false);
		expect(area(nodes, 0, [{ kind: "rig", x: 0, z: RIG_REACH + 0.1 }]).grid).toBe(false);
		expect(area(nodes, 0, [{ kind: "kelp", x: 0, z: 0 }]).grid).toBe(false);
	});

	it("say nothing of power on a deck that needs none", () => {
		expect(texts(row("farm", "grass", "street"), 0)).toEqual([]);
		expect(texts(row("farm", "grass", "street"), 1)).toEqual([]);
	});
});

describe("a fish pen", () => {
	it("loses a quarter beside a mine and less beside a factory", () => {
		expect(area(ringed("fish", "mine"), 0).near).toBeCloseTo(1 - PEN_BY_MINE);
		expect(area(ringed("fish", "factory"), 0).near).toBeCloseTo(1 - PEN_BY_FACTORY);
		expect(area(ringed("fish", "mine", "factory"), 0).near).toBeCloseTo(1 - PEN_BY_MINE - PEN_BY_FACTORY);
		expect(area(ringed("fish", "house", "farm", "port"), 0).near).toBe(1);
	});

	it("keeps a quarter however foul the water", () => {
		expect(area(ringed("fish", "mine", "mine", "mine", "mine", "mine", "mine"), 0).near).toBe(PEN_LEAST);
		const rigs = [0, 1, 2, 3, 4].map((k) => ({ kind: "rig", x: k * 0.1, z: 1 }));
		expect(area(ringed("fish"), 0, rigs).near).toBe(PEN_LEAST);
	});

	it("loses a quarter for each rig within reach of its spill", () => {
		expect(area(ringed("fish"), 0, [{ kind: "rig", x: RIG_FOUL - 0.1, z: 0 }]).near).toBeCloseTo(1 - PEN_BY_RIG);
		expect(area(ringed("fish"), 0, [{ kind: "rig", x: RIG_FOUL + 0.1, z: 0 }]).near).toBe(1);
	});

	it("gains from each clean reef near it, up to three", () => {
		const reefs = (n: number) => Array.from({ length: n }, (_, k) => ({ kind: k % 2 ? "coral" : "habitat", x: 1 + k * 0.1, z: 0 }));
		expect(area(ringed("fish"), 0, reefs(1)).near).toBeCloseTo(1 + REEF_NEAR);
		expect(area(ringed("fish"), 0, reefs(2)).near).toBeCloseTo(1 + 2 * REEF_NEAR);
		expect(area(ringed("fish"), 0, reefs(9)).near).toBeCloseTo(1 + REEF_NEAR_MOST);
		expect(area(ringed("fish"), 0, [{ kind: "habitat", x: 30, z: 0 }]).near).toBe(1);
		expect(area(ringed("fish"), 0, [{ kind: "kelp", x: 1, z: 0 }]).near).toBe(1);
	});

	it("gains nothing from a reef a mine or a rig has spoiled", () => {
		const reef = { kind: "coral", x: 1.8, z: 0 };
		expect(area(ringed("fish", "mine"), 0, [reef]).near).toBeCloseTo(1 - PEN_BY_MINE);
		expect(spoiled(reef, ringed("fish", "mine"), [reef])).toBe(true);
	});
});

describe("a farm", () => {
	it("loses a fifth beside each mine or factory, and keeps two fifths at worst", () => {
		expect(area(ringed("farm", "mine"), 0).near).toBeCloseTo(1 - FARM_BY_WORKS);
		expect(area(ringed("farm", "mine", "factory"), 0).near).toBeCloseTo(1 - 2 * FARM_BY_WORKS);
		expect(area(ringed("farm", "mine", "mine", "mine", "mine", "mine"), 0).near).toBe(FARM_LEAST);
	});

	it("gains from fish meal once, however many pens", () => {
		expect(area(ringed("farm", "fish"), 0).near).toBeCloseTo(1 + FARM_BY_PEN);
		expect(area(ringed("farm", "fish", "fish", "fish"), 0).near).toBeCloseTo(1 + FARM_BY_PEN);
	});
});

describe("a factory", () => {
	it("gains a tenth beside a mine and a tenth beside a port, once each", () => {
		expect(area(ringed("factory", "mine"), 0).near).toBeCloseTo(1 + FACTORY_BY_LINK);
		expect(area(ringed("factory", "mine", "mine"), 0).near).toBeCloseTo(1 + FACTORY_BY_LINK);
		expect(area(ringed("factory", "mine", "port"), 0).near).toBeCloseTo(1 + 2 * FACTORY_BY_LINK);
		expect(area(ringed("factory", "house"), 0).near).toBe(1);
	});
});

describe("a house", () => {
	it.each(Object.entries(HOUSE_BY) as [Use, number][])("feels a %s beside it (%f)", (use, felt) => {
		expect(area(ringed("house", use), 0).mood).toBeCloseTo(felt);
	});

	it("feels a park by its level, and a port only once it is busy", () => {
		const park = ringed("house", "grass");
		(park[1] as Node).level = 3;
		expect(area(park, 0).mood).toBeCloseTo(3 * (HOUSE_BY.grass ?? 0));
		const port = ringed("house", "port");
		expect(area(port, 0).mood).toBe(0);
		(port[1] as Node).level = 2;
		expect(area(port, 0).mood).toBeCloseTo(HOUSE_BY_BUSY_PORT);
	});

	it("feels each rig near it", () => {
		expect(area(ringed("house"), 0, [{ kind: "rig", x: 1, z: 1 }]).mood).toBeCloseTo(HOUSE_BY_RIG);
	});

	it("is never moved by its neighbours beyond the worst and the best", () => {
		expect(area(ringed("house", "mine", "mine", "mine", "factory", "factory", "factory"), 0).mood).toBe(HOUSE_WORST);
		const parks = ringed("house", "grass", "grass", "grass", "school", "clinic", "aquarium");
		for (const n of parks) n.level = 3;
		expect(area(parks, 0).mood).toBe(HOUSE_BEST);
	});

	it("gives a note for each thing felt, naming the deck it comes from", () => {
		const notes = area(ringed("house", "mine", "grass"), 0).notes.filter((n) => n.from >= 0);
		expect(notes.map((n) => [n.from, n.good])).toEqual([
			[1, false],
			[2, true],
		]);
	});
});

describe("a dock", () => {
	it("works while a side is on open water", () => {
		expect(area(ringed("dock", "bare", "bare", "bare", "bare", "bare"), 0).open).toBe(true);
		const shut = area(ringed("dock", "bare", "bare", "bare", "bare", "bare", "bare"), 0);
		expect(shut.open).toBe(false);
		expect(shut.notes.at(-1)).toMatchObject({ good: false });
	});
});

describe("the harbour", () => {
	it("counts berths from ports and docks, and traffic from residents and cargo", () => {
		const harbour = harbourOf(2, 3, 100, 20);
		expect(harbour.capacity).toBe(2 * PORT_BERTHS + 3 * DOCK_BERTHS);
		expect(harbour.traffic).toBeCloseTo(100 * TRAFFIC_PER_RESIDENT + 20 * TRAFFIC_PER_CARGO);
		expect(harbour.jam).toBe(1);
	});

	it("jams by how far traffic is over the berths, to three times and no worse", () => {
		expect(harbourOf(1, 0, 150, 0).jam).toBeCloseTo(1.5);
		expect(harbourOf(1, 0, 100000, 0).jam).toBe(JAM_MOST);
	});

	it("is clear with nobody to carry, and jammed solid with traffic and no berth", () => {
		expect(harbourOf(0, 0, 0, 0).jam).toBe(1);
		expect(harbourOf(0, 0, 25, 0).jam).toBe(JAM_MOST);
	});
});

describe("fouling", () => {
	const mine = row("mine");

	it("spoils reefs and kelp near a mining deck or a rig, and nothing else", () => {
		for (const kind of ["habitat", "coral", "kelp"]) {
			expect(spoiled({ kind, x: MINE_FOUL - 0.1, z: 0 }, mine, [])).toBe(true);
			expect(spoiled({ kind, x: MINE_FOUL + 0.1, z: 0 }, mine, [])).toBe(false);
			expect(spoiled({ kind, x: 50, z: 0 }, mine, [{ kind: "rig", x: 50 + RIG_FOUL - 0.1, z: 0 }])).toBe(true);
		}
		for (const kind of ["rig", "anchor", "foundation"]) expect(spoiled({ kind, x: 0, z: 0 }, mine, [{ kind: "rig", x: 0, z: 0 }])).toBe(false);
	});

	it("says why a spot would be spoiled, in the words `spoiled` goes by", () => {
		expect(foulAt(1, 0, mine, [])).toBe(`Within ${shown(MINE_FOUL)} m of Mining: spoiled`);
		expect(foulAt(40, 0, mine, [{ kind: "rig", x: 42, z: 0 }])).toBe(`Within ${shown(RIG_FOUL)} m of an Oil Rig: spoiled`);
		expect(foulAt(40, 0, mine, [])).toBe("");
		for (let x = 0; x < 12; x += 0.37) expect(foulAt(x, 0, mine, []) !== "").toBe(spoiled({ kind: "kelp", x, z: 0 }, mine, []));
	});
});

describe("a preview", () => {
	it("says what a mine would do to the pen beside it, and scores it down", () => {
		const nodes = row("solar", "fish", "bare");
		const preview = previewOf("mine", 2, nodes, [], areasOf(nodes, []));
		expect(preview.others).toEqual([{ i: 1, good: false, text: "Fish beside it: its output −25%" }]);
		expect(preview.offGrid).toBe(false);
		expect(preview.score).toBeLessThan(0);
	});

	it("says a generator would bring power to what is dark, and scores it up", () => {
		const nodes = row("house", "bare");
		const preview = previewOf("solar", 1, nodes, [], areasOf(nodes, []));
		expect(preview.others).toEqual([{ i: 0, good: true, text: "Brings power to a House" }]);
		expect(preview.score).toBeGreaterThan(0);
	});

	it("warns that a build would be off the grid there", () => {
		const nodes = row("farm", "bare");
		const preview = previewOf("house", 1, nodes, [], areasOf(nodes, []));
		expect(preview.offGrid).toBe(true);
		expect(preview.score).toBeLessThanOrEqual(-50);
		expect(previewOf("farm", 1, nodes, [], areasOf(nodes, [])).offGrid).toBe(false);
	});

	it("changes nothing in the town it is asked about", () => {
		const nodes = row("solar", "fish", "bare");
		const before = JSON.stringify(nodes);
		previewOf("mine", 2, nodes, [], areasOf(nodes, []));
		expect(JSON.stringify(nodes)).toBe(before);
	});
});
