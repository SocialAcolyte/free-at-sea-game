import { describe, expect, it } from "vitest";
import { ITEMS } from "@/game/saga";
import { SEABED } from "@/game/seabed";
import { BOW_LAMP, BRANCHES, FIELDS, FIRE, fireReach, FITTING_IDS, GEAR_IDS, guttering, LAMP, lampReach, nodeOf, planned, RESEARCH, RESEARCH_GIVES, researchOf, SPENDS, TOOL_IDS, TORCH, torchReach, TREE, treeFor } from "@/game/tech";
import { LURKERS } from "@/game/lurkers";
import { NATION, OPENS, opensAt } from "@/game/tiers";
import { DAWN, DUSK, MAPS, NIGHT, secondsBetween, shown } from "@/game/world";
import { PARTS } from "@/game/blocks";
import { KIT_TO_COME } from "@/game/machines";

/** What a plan can be for: the kit's parts, those to come, the seabed builds, a second base and a lane. */
const SOLD = [...PARTS, ...KIT_TO_COME, ...SEABED].map((b) => b.id as string).concat("base", "lane");
/** Whether following `needs` from each node ever comes back to it. */
const loops = (nodes: readonly { id: string; needs: readonly string[] }[]) => {
	const by = new Map(nodes.map((n) => [n.id, n]));
	const state = new Map<string, number>();
	const visit = (id: string): boolean => {
		if (state.get(id) === 2) return false;
		if (state.get(id) === 1) return true;
		state.set(id, 1);
		const found = (by.get(id)?.needs ?? []).some(visit);
		state.set(id, 2);
		return found;
	};
	return nodes.filter((n) => visit(n.id)).map((n) => n.id);
};

describe("the colonist's tree", () => {
	it("has unique ids", () => {
		const ids = TREE.map((n) => n.id);
		expect(ids.filter((id, n) => ids.indexOf(id) !== n)).toEqual([]);
	});

	it.each(TREE.map((n) => [n.id, n] as const))("%s is on a branch, at a tier of the base, for a price in things that exist", (_id, node) => {
		expect(BRANCHES).toContain(node.branch);
		expect(node.tier).toBeGreaterThanOrEqual(1);
		expect(Number.isInteger(node.at)).toBe(true);
		expect(node.at).toBeGreaterThanOrEqual(0);
		expect(node.at).toBeLessThanOrEqual(NATION);
		expect(node.name.length).toBeGreaterThan(0);
		expect(node.gives.length).toBeGreaterThan(0);
		expect(node.bill.length).toBeGreaterThan(0);
		for (const [item, n] of node.bill) {
			expect(Object.keys(ITEMS), item).toContain(item);
			expect(Number.isInteger(n) && n > 0).toBe(true);
		}
		if (node.only) expect(MAPS.map((m) => m.id)).toContain(node.only);
	});

	it("needs only nodes that exist, and never itself by any road", () => {
		for (const node of TREE) for (const id of node.needs) expect(nodeOf(id), `${node.id} needs ${id}`).toBeDefined();
		expect(loops(TREE)).toEqual([]);
	});

	// KNOWN FAILURE (src/game/tech.ts, the "smoke" node): Smoking rack is tier 2 and needs Fire ring, also tier 2. Every
	// other node that needs Fire ring (cache, helmet, lamp) is tier 3. Drawn as columns by tier, the rack sits beside
	// what it depends on. Reported to the owner of tech.ts; remove `.fails` when the tier is corrected.
	it("needs only nodes a tier below it", () => {
		const wrong = TREE.flatMap((node) => node.needs.filter((id) => (nodeOf(id)?.tier ?? 0) >= node.tier).map((id) => `${node.id} (tier ${node.tier}) needs ${id} (tier ${nodeOf(id)?.tier})`));
		expect(wrong).toEqual([]);
	});

	it("never opens at a tier of the base before something it needs", () => {
		const wrong = TREE.flatMap((node) => node.needs.filter((id) => (nodeOf(id)?.at ?? 0) > node.at).map((id) => `${node.id} (at ${node.at}) needs ${id} (at ${nodeOf(id)?.at})`));
		expect(wrong).toEqual([]);
	});

	it("never needs, in one climate, a node that is left out of it", () => {
		for (const map of MAPS) {
			const here = new Set(treeFor(map.id).map((n) => n.id));
			for (const node of treeFor(map.id)) for (const id of node.needs) expect(here.has(id), `${node.id} needs ${id} in ${map.id}`).toBe(true);
		}
	});

	it("can be begun: something on every branch but the building needs nothing and is open on a raft", () => {
		expect(TREE.some((n) => n.needs.length === 0 && n.at === 0)).toBe(true);
		for (const id of ["knife", "torch", "locker", "bunks"]) expect(nodeOf(id), id).toMatchObject({ needs: [], at: 0 });
	});

	it("opens what is not a plan on a raft, at Outpost or at Hamlet", () => {
		for (const node of TREE.filter((n) => n.kind !== "build" && !(n.id in OPENS))) expect([0, 1, 2], node.id).toContain(node.at);
	});

	it("carries a plan under the id of what it builds, at the tier that opens it, in the climate it is built in", () => {
		for (const node of TREE.filter((n) => n.kind === "build")) {
			expect(SOLD, node.id).toContain(node.id);
			expect(node.at, node.id).toBe(opensAt(node.id));
			expect(planned(node.id)).toBe(true);
			const spec = SEABED.find((b) => b.id === node.id) as { only?: string } | undefined;
			expect(node.only, `${node.id} is built ${spec?.only ?? "everywhere"}`).toBe(spec?.only);
		}
		// The raft's own parts need no plan: they are laid from the start.
		for (const id of ["floor", "wall", "float", "bunk", "planter", "solar", "tank", "mussel", "kelp", "workbench", "cleat", "fueltank", "stall"]) expect(planned(id), id).toBe(false);
		// Nothing of the hex town is planned any more.
		for (const id of ["house", "port", "street", "school", "clinic", "hall", "upper", "lower", "dome"]) expect(nodeOf(id), id).toBeUndefined();
		expect(planned("knife")).toBe(false);
		expect(planned("no such thing")).toBe(false);
	});

	it("has a node for every tool, piece of gear and fitting the game knows, of the right kind", () => {
		for (const id of TOOL_IDS) expect(nodeOf(id)?.kind, id).toBe("tool");
		for (const id of GEAR_IDS) {
			expect(nodeOf(id)?.kind, id).toBe("gear");
			expect(nodeOf(id)?.slot, `${id} is worn nowhere`).toBeDefined();
		}
		for (const id of FITTING_IDS) expect(nodeOf(id)?.kind, id).toBe("fitting");
		for (const id of SPENDS) expect(nodeOf(id), id).toBeDefined();
	});

	it("wears each slot's gear one piece at a time: no slot is asked for by a tool or a plan", () => {
		for (const node of TREE) if (node.slot) expect(node.kind, node.id).toBe("gear");
	});
});

describe("the town's research", () => {
	it("has unique ids, and none shared with the colonist's tree", () => {
		const ids = RESEARCH.map((r) => r.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const r of RESEARCH) expect(researchOf(r.id)).toBe(r);
		expect(researchOf("no such thing")).toBeUndefined();
	});

	it("costs credits and time, at a tier from Outpost to Town", () => {
		for (const r of RESEARCH) {
			expect(FIELDS).toContain(r.branch);
			expect(r.cost).toBeGreaterThan(0);
			expect(r.seconds).toBeGreaterThan(0);
			expect([1, 2, 3], r.id).toContain(r.at);
			expect(r.gives.length).toBeGreaterThan(0);
		}
	});

	it("needs only research that exists, each a tier below, in the same field, at no higher a tier of the base", () => {
		for (const r of RESEARCH) {
			for (const id of r.needs) {
				const before = researchOf(id);
				expect(before, `${r.id} needs ${id}`).toBeDefined();
				if (!before) continue;
				expect(before.tier).toBeLessThan(r.tier);
				expect(before.branch).toBe(r.branch);
				expect(before.at).toBeLessThanOrEqual(r.at);
			}
		}
		expect(loops(RESEARCH)).toEqual([]);
	});

	it("has a number for what each piece gives, and a piece for each number", () => {
		expect(Object.keys(RESEARCH_GIVES).sort()).toEqual(RESEARCH.map((r) => r.id).sort());
		for (const [id, value] of Object.entries(RESEARCH_GIVES)) expect(value, id).toBeGreaterThan(0);
	});
});

describe("lights against the night", () => {
	const night = secondsBetween(NIGHT, DAWN);
	const dusk = secondsBetween(DUSK, NIGHT);

	it("makes a torch a good part of a night and never all of it; a fire something to feed; a lamp the whole night", () => {
		expect(TORCH.burns / night).toBeGreaterThan(0.3);
		expect(TORCH.burns / night).toBeLessThan(0.5);
		expect(FIRE.burns).toBeLessThan(night * 0.6);
		expect(FIRE.burns + 2 * FIRE.log).toBeLessThan(night);
		expect(FIRE.most).toBeGreaterThan(night);
		expect(LAMP.burns).toBeGreaterThan(night);
		expect(LAMP.burns).toBeLessThan(night + dusk);
	});

	it("holds the Gaunts a few body-lengths off, each light farther than the last, and never within their reach", () => {
		const body = 0.14;
		expect(TORCH.keeps / body).toBeGreaterThan(3);
		expect(TORCH.keeps / body).toBeLessThan(6);
		expect([TORCH.keeps, LAMP.keeps, FIRE.keeps, BOW_LAMP.keeps]).toEqual([TORCH.keeps, LAMP.keeps, FIRE.keeps, BOW_LAMP.keeps].slice().sort((a, b) => a - b));
		expect(BOW_LAMP.keeps / body).toBeLessThan(13);
		// Even at its last, and in a storm's rain, a flame is wider than an arm is long.
		for (let left = 0.05; left < TORCH.burns; left += 0.05) for (const t of [0, 0.3, 1.1, 2.7]) expect(torchReach(left, t) * 0.75).toBeGreaterThan(LURKERS.hit * 0.9);
	});

	it("says its distances in the game's metres", () => {
		const lines = (id: string) => (nodeOf(id)?.gives ?? []).join(" | ");
		expect(lines("torch")).toContain(`keep ${shown(TORCH.keeps)} m off`);
		expect(lines("torch")).toContain(`${TORCH.burns} seconds`);
		expect(lines("fire")).toContain(`keep ${shown(FIRE.keeps)} m off`);
		expect(lines("lamp")).toContain(`keep ${shown(LAMP.keeps)} m off`);
		expect(lines("boatLamp")).toContain(`keep ${shown(BOW_LAMP.keeps)} m off`);
	});

	it("gutters a torch through its last quarter: steady, then sinking and flickering, then out", () => {
		const from = TORCH.burns * TORCH.gutter;
		expect(guttering(TORCH.burns)).toBe(0);
		expect(guttering(from + 0.01)).toBe(0);
		expect(guttering(from / 2)).toBeCloseTo(0.5);
		expect(guttering(0)).toBe(1);
		for (const t of [0, 1, 2.5]) expect(torchReach(from + 1, t)).toBe(TORCH.keeps);
		expect(torchReach(0, 3)).toBe(0);
		// It sinks: the mean over a second falls all the way down, to about half.
		const mean = (left: number) => Array.from({ length: 60 }, (_, n) => torchReach(left, n / 60)).reduce((sum, r) => sum + r, 0) / 60;
		let last: number = TORCH.keeps;
		for (let left = from - 1; left > 0.5; left -= 1) {
			expect(mean(left)).toBeLessThan(last + 1e-9);
			last = mean(left);
		}
		expect(last / TORCH.keeps).toBeLessThan(0.62);
		expect(last / TORCH.keeps).toBeGreaterThan(0.4);
		// It flickers: at one moment and the next it is not the same, more so the nearer the end.
		const swing = (left: number) => Math.max(...[0, 0.1, 0.2, 0.3, 0.4, 0.5].map((t) => torchReach(left, t))) - Math.min(...[0, 0.1, 0.2, 0.3, 0.4, 0.5].map((t) => torchReach(left, t)));
		expect(swing(from * 0.2)).toBeGreaterThan(swing(from * 0.8));
		expect(swing(from * 0.2)).toBeGreaterThan(0.03);
	});

	it("dims a lamp and sinks a fire only at the last, without the flicker", () => {
		expect(lampReach(LAMP.burns)).toBe(LAMP.keeps);
		expect(lampReach(LAMP.fades)).toBe(LAMP.keeps);
		expect(lampReach(LAMP.fades / 2)).toBeCloseTo(LAMP.keeps * (LAMP.low + (1 - LAMP.low) / 2));
		expect(lampReach(0)).toBe(0);
		expect(fireReach(FIRE.burns)).toBe(FIRE.keeps);
		expect(fireReach(FIRE.fades / 2)).toBeCloseTo(FIRE.keeps * (FIRE.low + (1 - FIRE.low) / 2));
		expect(fireReach(-3)).toBe(0);
	});
});
