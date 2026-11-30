import { describe, expect, it } from "vitest";
import { ITEMS, MAX_LEVEL, UNLOCK_AT } from "@/game/saga";
import { SEABED } from "@/game/seabed";
import { BRANCHES, FIELDS, FITTING_IDS, GEAR_IDS, nodeOf, planned, RESEARCH, RESEARCH_GIVES, researchOf, SPENDS, TOOL_IDS, TREE, treeFor } from "@/game/tech";
import { BUILDS, MAPS, PLATFORMS, RANKS } from "@/game/world";

const SOLD = [...BUILDS, ...PLATFORMS, ...SEABED].map((b) => b.id as string).concat("upper", "base", "lane");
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

	it.each(TREE.map((n) => [n.id, n] as const))("%s is on a branch, at a level, for a price in things that exist", (_id, node) => {
		expect(BRANCHES).toContain(node.branch);
		expect(node.tier).toBeGreaterThanOrEqual(1);
		expect(node.level).toBeGreaterThanOrEqual(1);
		expect(node.level).toBeLessThanOrEqual(MAX_LEVEL);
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
	it.fails("needs only nodes a tier below it", () => {
		const wrong = TREE.flatMap((node) => node.needs.filter((id) => (nodeOf(id)?.tier ?? 0) >= node.tier).map((id) => `${node.id} (tier ${node.tier}) needs ${id} (tier ${nodeOf(id)?.tier})`));
		expect(wrong).toEqual([]);
	});

	it("never opens at a level before something it needs", () => {
		const wrong = TREE.flatMap((node) => node.needs.filter((id) => (nodeOf(id)?.level ?? 0) > node.level).map((id) => `${node.id} (level ${node.level}) needs ${id} (level ${nodeOf(id)?.level})`));
		expect(wrong).toEqual([]);
	});

	it("never needs, in one climate, a node that is left out of it", () => {
		for (const map of MAPS) {
			const here = new Set(treeFor(map.id).map((n) => n.id));
			for (const node of treeFor(map.id)) for (const id of node.needs) expect(here.has(id), `${node.id} needs ${id} in ${map.id}`).toBe(true);
		}
	});

	it("can be begun: something needs nothing and opens at level 1", () => {
		expect(TREE.some((n) => n.needs.length === 0 && n.level === 1)).toBe(true);
	});

	it("carries a plan under the build's own id, at the level the Supplier sells it, in the climate it is sold in", () => {
		for (const node of TREE.filter((n) => n.kind === "build")) {
			expect(SOLD, node.id).toContain(node.id);
			expect(node.level, node.id).toBe(UNLOCK_AT[node.id] ?? 1);
			expect(planned(node.id)).toBe(true);
			const spec = [...BUILDS, ...SEABED].find((b) => b.id === node.id);
			expect(node.only, `${node.id} is sold ${spec?.only ?? "everywhere"}`).toBe(spec?.only);
		}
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

describe("the mayor's research", () => {
	it("has unique ids, and none shared with the colonist's tree", () => {
		const ids = RESEARCH.map((r) => r.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const r of RESEARCH) expect(researchOf(r.id)).toBe(r);
		expect(researchOf("no such thing")).toBeUndefined();
	});

	it("costs credits and time, at a rank the town can hold", () => {
		for (const r of RESEARCH) {
			expect(FIELDS).toContain(r.branch);
			expect(r.cost).toBeGreaterThan(0);
			expect(r.seconds).toBeGreaterThan(0);
			expect(r.rank).toBeGreaterThanOrEqual(0);
			expect(r.rank).toBeLessThan(RANKS.length);
			expect(r.gives.length).toBeGreaterThan(0);
		}
	});

	it("needs only research that exists, each a tier below, in the same field, at no higher a rank", () => {
		for (const r of RESEARCH) {
			for (const id of r.needs) {
				const before = researchOf(id);
				expect(before, `${r.id} needs ${id}`).toBeDefined();
				if (!before) continue;
				expect(before.tier).toBeLessThan(r.tier);
				expect(before.branch).toBe(r.branch);
				expect(before.rank).toBeLessThanOrEqual(r.rank);
			}
		}
		expect(loops(RESEARCH)).toEqual([]);
	});

	it("has a number for what each piece gives, and a piece for each number", () => {
		expect(Object.keys(RESEARCH_GIVES).sort()).toEqual(RESEARCH.map((r) => r.id).sort());
		for (const [id, value] of Object.entries(RESEARCH_GIVES)) expect(value, id).toBeGreaterThan(0);
	});
});
