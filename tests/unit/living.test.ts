import { describe, expect, it } from "vitest";
import { createLiving, type KitSave, migrateKit, rankOf, SKILL } from "@/game/living";
import type { ItemId } from "@/game/saga";
import { ARMOUR, GEAR, LAMP, nodeOf, SMOKED, TORCH, TREE } from "@/game/tech";
import { NATION, tierName } from "@/game/tiers";

/** A colonist with a store of things, and what the game would be told. */
const colonist = (extra: { tier?: number; creative?: boolean; store?: Partial<Record<ItemId, number>>; saved?: KitSave | null; grandfather?: boolean; climate?: string } = {}) => {
	const store = new Map<ItemId, number>(Object.entries(extra.store ?? {}) as [ItemId, number][]);
	const news: string[] = [];
	let touched = 0;
	const living = createLiving({
		creative: extra.creative ?? false,
		climate: extra.climate ?? "lagoon",
		tier: () => extra.tier ?? 0,
		have: (id) => store.get(id) ?? 0,
		draw: (id, n) => {
			const taken = Math.min(n, store.get(id) ?? 0);
			store.set(id, (store.get(id) ?? 0) - taken);
			return taken;
		},
		billText: (bill) => bill.map(([id, n]) => `${n} ${id}`).join(" · "),
		news: (text) => void news.push(text),
		touch: () => void touched++,
		saved: extra.saved,
		grandfather: extra.grandfather,
	});
	return { living, store, news, touched: () => touched };
};
const plenty = Object.fromEntries(["wood", "scrap", "stone", "shell", "kelp", "ore", "pearl", "fish", "fruit"].map((id) => [id, 99])) as Record<ItemId, number>;
const node = (id: string) => {
	const found = nodeOf(id);
	if (!found) throw new Error(`no node ${id}`);
	return found;
};

describe("a skill's rank", () => {
	it("starts at nothing, takes one step more each time, and stops at ten", () => {
		expect(rankOf(0, 10)).toBe(0);
		expect(rankOf(9.9, 10)).toBe(0);
		expect(rankOf(10, 10)).toBe(1);
		expect(rankOf(29.9, 10)).toBe(1);
		expect(rankOf(30, 10)).toBe(2);
		expect(rankOf(60, 10)).toBe(3);
		expect(rankOf(1e9, 10)).toBe(SKILL.most);
		for (let done = 0; done < 3000; done += 7) expect(rankOf(done + 7, SKILL.swim)).toBeGreaterThanOrEqual(rankOf(done, SKILL.swim));
	});
});

describe("learning", () => {
	it("begins with nothing owned, and the first node open", () => {
		const { living } = colonist({ store: plenty });
		expect(living.owned("knife")).toBe(false);
		const knife = living.tech().nodes.find((n) => n.id === "knife");
		expect(knife).toMatchObject({ state: "open", can: true, why: "" });
		expect(living.ready().map((n) => n.id)).toContain("knife");
	});

	it("takes the node's price from what has been gathered, and says so", () => {
		const { living, store, news, touched } = colonist({ store: { shell: 5, wood: 5 } });
		expect(living.learn("knife")).toBe(true);
		for (const [item, n] of node("knife").bill) expect(store.get(item)).toBe(5 - n);
		expect(living.owned("knife")).toBe(true);
		expect(living.held()).toBe("knife");
		expect(news.at(-1)).toMatch(/^Learned: Shell knife/);
		expect(touched()).toBeGreaterThan(0);
	});

	it("refuses what cannot be paid for, and takes nothing", () => {
		const { living, store, news } = colonist({ store: { shell: 1 } });
		expect(living.learn("knife")).toBe(false);
		expect(store.get("shell")).toBe(1);
		expect(news.at(-1)).toMatch(/Short/);
		expect(living.tech().nodes.find((n) => n.id === "knife")).toMatchObject({ state: "open", can: false });
	});

	it("refuses a node before what it needs, and before the base has reached its tier", () => {
		const { living, news } = colonist({ store: plenty, tier: 0 });
		expect(living.learn("mask")).toBe(false);
		expect(news.at(-1)).toMatch(/Needs Shell knife/);
		living.learn("knife");
		expect(living.learn("mask")).toBe(true);
		// The suit needs the mask, and opens at Outpost.
		expect(node("wetsuit").at).toBe(1);
		expect(living.learn("wetsuit")).toBe(false);
		expect(news.at(-1)).toMatch(/At Outpost/);
		expect(living.tech().nodes.find((n) => n.id === "wetsuit")).toMatchObject({ state: "locked", can: false, why: "At Outpost", at: 1 });
	});

	it("opens a node once the base has reached its tier", () => {
		const { living } = colonist({ store: plenty, tier: 1 });
		for (const id of ["knife", "mask"]) living.learn(id);
		expect(living.tech().nodes.find((n) => n.id === "wetsuit")).toMatchObject({ state: "open", can: true, why: "" });
		expect(living.learn("wetsuit")).toBe(true);
	});

	it("says a node's tier after what it needs, and before what it is short of", () => {
		// Nothing gathered, on a raft: a plan that needs nothing waits for its tier, and only then for its price.
		const plan = TREE.find((n) => n.kind === "build" && n.needs.length === 0 && n.at > 0);
		if (!plan) throw new Error("no plan that waits for a tier");
		expect(
			colonist({ tier: 0 })
				.living.tech()
				.nodes.find((n) => n.id === plan.id)?.why,
		).toBe(`At ${tierName(plan.at)}`);
		expect(
			colonist({ tier: plan.at })
				.living.tech()
				.nodes.find((n) => n.id === plan.id)?.why,
		).toMatch(/^Short /);
	});

	it("does not learn the same thing twice, nor something that is not in the tree", () => {
		const { living, store } = colonist({ store: plenty });
		expect(living.learn("knife")).toBe(true);
		const left = store.get("shell");
		expect(living.learn("knife")).toBe(false);
		expect(store.get("shell")).toBe(left);
		expect(living.learn("no such thing")).toBe(false);
	});

	it("can learn the whole tree, in tier order, at Nation with enough gathered", () => {
		const { living } = colonist({ store: Object.fromEntries(Object.keys(plenty).map((id) => [id, 9999])), tier: NATION });
		for (const n of [...living.tree].sort((a, b) => a.tier - b.tier || a.at - b.at)) expect(living.learn(n.id), n.id).toBe(true);
		expect(living.tech().nodes.every((n) => n.state === "owned")).toBe(true);
		expect(living.ready()).toEqual([]);
	});

	it("is free in Creative, whatever the tier", () => {
		const { living, store } = colonist({ creative: true, store: {}, tier: 0 });
		expect(living.learn("knife")).toBe(true);
		expect(store.size).toBe(0);
		expect(living.sells("hall")).toBe(true);
		expect(living.lock("hall")).toBe("");
		// Nothing waits for a tier, only for what it needs.
		for (const n of living.tech().nodes) expect(n.why, n.id).not.toMatch(/^At |^Short /);
		expect(living.tech().nodes.find((n) => n.id === "street")).toMatchObject({ state: "open", can: true, cost: "" });
	});

	it("lists what a tier has just opened, whatever it costs, less what is already owned", () => {
		const { living } = colonist({ store: plenty, tier: 2 });
		expect(living.opened(0, 0)).toEqual([]);
		const outpost = living.opened(0, 1);
		expect(outpost.length).toBeGreaterThan(0);
		expect(outpost.every((n) => n.at === 1)).toBe(true);
		expect(
			living
				.opened(0, 2)
				.map((n) => n.id)
				.sort(),
		).toEqual(
			living.tree
				.filter((n) => n.at === 1 || n.at === 2)
				.map((n) => n.id)
				.sort(),
		);
		expect(living.opened(1, 2).every((n) => n.at === 2)).toBe(true);
		expect(living.learn("street")).toBe(true);
		expect(living.opened(0, 1).map((n) => n.id)).not.toContain("street");
		expect(living.opened(0, 1)).toHaveLength(outpost.length - 1);
	});

	it("leaves out, in each climate, what belongs to another", () => {
		for (const climate of ["lagoon", "high-seas", "north-swell"]) {
			const { living } = colonist({ climate });
			for (const n of living.tree) expect(!n.only || n.only === climate).toBe(true);
		}
		expect(TREE.some((n) => n.only)).toBe(true);
	});
});

describe("what the Supplier sells", () => {
	it("is only what has its plan learned, and anything that has no plan", () => {
		const { living } = colonist({ store: plenty, tier: NATION });
		const plan = TREE.find((n) => n.kind === "build" && n.needs.length === 0) ?? TREE.find((n) => n.kind === "build");
		if (!plan) throw new Error("no plans in the tree");
		expect(living.sells(plan.id)).toBe(false);
		expect(living.lock(plan.id)).toBe("Workbench");
		// Something with no plan in the tree is sold from the start.
		expect(living.sells("no plan for this")).toBe(true);
		expect(living.lock("no plan for this")).toBe("");
		// Once the plan is learned it is sold.
		expect(living.learn(plan.id)).toBe(true);
		expect(living.sells(plan.id)).toBe(true);
		expect(living.lock(plan.id)).toBe("");
	});

	it("says by name the tier a plan waits for, and the workbench once the base is there", () => {
		const late = [...TREE].filter((n) => n.kind === "build").sort((a, b) => b.at - a.at)[0];
		if (!late) throw new Error("no plans in the tree");
		expect(late.at).toBeGreaterThan(0);
		expect(colonist({ tier: 0 }).living.lock(late.id)).toBe(tierName(late.at));
		expect(colonist({ tier: late.at - 1 }).living.lock(late.id)).toBe(tierName(late.at));
		expect(colonist({ tier: late.at }).living.lock(late.id)).toBe("Workbench");
		expect(colonist({ tier: 0 }).living.lock("street")).toBe("Outpost");
	});

	it("is, for a save from before the tree, every plan up to the tier reached", () => {
		const { living } = colonist({ tier: 2, grandfather: true });
		const plans = living.tree.filter((n) => n.kind === "build");
		for (const n of plans) expect(living.sells(n.id), n.id).toBe(n.at <= 2);
		expect(plans.some((n) => n.at <= 2) && plans.some((n) => n.at > 2)).toBe(true);
		expect(living.owned("knife")).toBe(false);
	});

	it("takes nothing as learned for a save that already has a kit", () => {
		const { living } = colonist({ tier: 2, grandfather: true, saved: { tech: [], left: [], worn: [], held: null, skills: [0, 0, 0] } });
		expect(living.sells("street")).toBe(false);
	});
});

describe("gear", () => {
	const kitted = () => {
		const made = colonist({ store: Object.fromEntries(Object.keys(plenty).map((id) => [id, 9999])), tier: NATION });
		for (const n of [...made.living.tree].sort((a, b) => a.tier - b.tier || a.at - b.at)) made.living.learn(n.id);
		return made;
	};

	it("is put on when it is made, one piece to a slot", () => {
		const { living } = kitted();
		const worn = living.state().worn.map((id) => node(id).slot);
		expect(new Set(worn).size).toBe(worn.length);
		expect(living.wearing("mask")).toBe(true);
		living.wearItem("mask", false);
		expect(living.wearing("mask")).toBe(false);
	});

	it("adds what it says: breath for a mask, pace for fins and boots", () => {
		const { living } = kitted();
		const bare = colonist().living;
		expect(bare.breath()).toBe(0);
		expect(bare.swimPace()).toBe(1);
		expect(bare.walkPace()).toBe(1);
		expect(bare.meal()).toBe(1);
		living.wearItem("mask", true);
		expect(living.breath()).toBeGreaterThanOrEqual(GEAR.mask);
		living.wearItem("fins", true);
		expect(living.swimPace()).toBeCloseTo(1 + GEAR.fins);
		expect(living.meal()).toBe(SMOKED);
	});

	it("takes the blows its armour has in it, and no more", () => {
		const { living } = kitted();
		const all = Object.values(ARMOUR).reduce((a, b) => a + b, 0);
		let taken = 0;
		for (let n = 0; n < all + 3; n++) if (living.absorb("shark")) taken++;
		expect(taken).toBe(all);
		expect(living.absorb("lurker")).toBeNull();
		expect(living.has("vest")).toBe(false);
		// Spent armour is made again at its node's price.
		expect(living.tech().nodes.find((n) => n.id === "vest")?.state).not.toBe("owned");
		expect(living.learn("vest")).toBe(true);
		expect(living.has("vest")).toBe(true);
	});
});

describe("a light", () => {
	const lit = (tool: "torch" | "lamp") => {
		const made = colonist({ store: Object.fromEntries(Object.keys(plenty).map((id) => [id, 9999])), tier: NATION });
		for (const n of [...made.living.tree].sort((a, b) => a.tier - b.tier || a.at - b.at)) made.living.learn(n.id);
		made.living.holdTool(tool);
		made.living.light(true);
		return made.living;
	};

	it("keeps the Gaunts off while it burns, and burns out", () => {
		const living = lit("torch");
		expect(living.lit()).toBe(true);
		expect(living.keeps()).toBe(TORCH.keeps);
		expect(living.burning()?.left).toBeCloseTo(1);
		expect(living.burn(TORCH.burns / 2, false)).toBeNull();
		expect(living.burning()?.left).toBeCloseTo(0.5, 1);
		expect(living.burn(TORCH.burns, false)).toBe("torch");
		expect(living.lit()).toBe(false);
		expect(living.keeps()).toBe(0);
	});

	it("holds them less far off as the torch gutters, and no distance once it is out", () => {
		const living = lit("torch");
		living.burn(TORCH.burns * (1 - TORCH.gutter) - 1, false);
		expect(living.keeps(0.4)).toBe(TORCH.keeps);
		living.burn(TORCH.burns * TORCH.gutter * 0.5 + 1, false);
		const half = [0, 0.2, 0.4, 0.6].map((t) => living.keeps(t));
		for (const r of half) {
			expect(r).toBeLessThan(TORCH.keeps);
			expect(r).toBeGreaterThan(TORCH.keeps * TORCH.low * 0.8);
		}
		expect(new Set(half.map((r) => r.toFixed(3))).size).toBeGreaterThan(1);
		living.burn(TORCH.burns * TORCH.gutter * 0.5 - 0.5, false);
		expect(Math.max(...[0, 0.2, 0.4, 0.6].map((t) => living.keeps(t)))).toBeLessThan(Math.max(...half));
		expect(living.burn(1, false)).toBe("torch");
		expect(living.keeps(1)).toBe(0);
	});

	it("is put out by the water, if it is a torch", () => {
		const living = lit("torch");
		expect(living.burn(0.1, true)).toBe("doused");
		expect(living.lit()).toBe(false);
	});

	it("burns longer as a lamp, and is filled again with a fish", () => {
		const living = lit("lamp");
		expect(living.keeps()).toBe(LAMP.keeps);
		living.burn(LAMP.burns * 0.9, false);
		expect(living.burning()?.left).toBeLessThan(0.2);
		living.fill();
		expect(living.burning()?.left).toBeCloseTo(1);
	});
});

describe("practice", () => {
	it("raises a skill's rank, and what the rank is worth", () => {
		const { living, news } = colonist();
		expect(living.skills()).toMatchObject({ swim: 0, dive: 0, forage: 0 });
		living.practise("forage", SKILL.forage);
		expect(living.skills().forage).toBe(1);
		expect(living.work()).toBeCloseTo(0.95);
		expect(news.length).toBe(1);
		living.practise("forage", 1e6);
		expect(living.work()).toBeCloseTo(0.5);
	});
});

describe("the save", () => {
	it("brings back what was learned, worn and held, and how much each has left", () => {
		const first = colonist({ store: plenty, tier: NATION });
		for (const id of ["knife", "mask", "torch"]) expect(first.living.learn(id), id).toBe(true);
		first.living.holdTool("torch");
		first.living.light(true);
		first.living.burn(30, false);
		first.living.practise("swim", 100);
		const saved = JSON.parse(JSON.stringify(first.living.state())) as KitSave;
		const again = colonist({ saved }).living;
		expect(again.state()).toEqual(saved);
		expect(again.owned("mask") && again.wearing("mask")).toBe(true);
		expect(again.held()).toBe("torch");
		// A light is not left burning in a save.
		expect(again.lit()).toBe(false);
		expect(again.skills().swim).toBe(first.living.skills().swim);
	});

	it("opens a save that never had a kit", () => {
		expect(colonist({ saved: null }).living.state()).toEqual({ tech: [], left: [], worn: [], held: null, skills: [0, 0, 0] });
	});

	it("gives a save from before the telescope the telescope for the magnifying glass it had, in the tree and in the hand", () => {
		const old: KitSave = { tech: ["knife", "glass", "mask"], left: [], worn: ["mask"], held: "glass", skills: [3, 2, 1] };
		expect(migrateKit(old)).toEqual({ tech: ["knife", "telescope", "mask"], left: [], worn: ["mask"], held: "telescope", skills: [3, 2, 1] });
		const again = colonist({ saved: JSON.parse(JSON.stringify(old)) as KitSave }).living;
		expect(again.owned("telescope")).toBe(true);
		expect(again.owned("glass")).toBe(false);
		expect(again.held()).toBe("telescope");
		expect(again.kit().tools.map((tool) => tool.id)).toContain("telescope");
		expect(again.state().tech).not.toContain("glass");
		// Owned twice over (a save that had learned both) is owned once.
		expect(migrateKit({ ...old, tech: ["glass", "telescope"] }).tech).toEqual(["telescope"]);
		// Held but not owned is not held; anything else is left as it was.
		expect(colonist({ saved: { ...old, tech: ["knife"], held: "glass" } }).living.held()).toBeNull();
		expect(migrateKit({ ...old, held: "knife" }).held).toBe("knife");
		expect(migrateKit({ ...old, held: null }).held).toBeNull();
	});
});
