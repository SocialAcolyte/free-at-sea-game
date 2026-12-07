/**
 * What a colonist has learned, holds and wears: the tree's nodes they own, the tool in the hand, the gear on the body,
 * what each has left in it (a torch's burn, a lamp's oil, a vest's plates), and the skills that grow with use.
 * Plain state and rules: nothing here draws, and the game says when time passes.
 */
import { ARMOUR, BRANCHES, FITTING_IDS, GEAR, GEAR_IDS, type HeldId, LAMP, lampReach, nodeOf, planned, SMOKED, SPENDS, type TechNode, TOOL_IDS, TORCH, torchReach, treeFor } from "./tech";
import type { Bill, ItemId } from "./survive";
import { tierName } from "./tiers";

/** The living state as saved, with the body. */
export interface KitSave {
	tech: string[];
	/** What is left in each thing that runs down: seconds of burn, or blows it will still take. */
	left: [string, number][];
	worn: string[];
	held: string | null;
	/** Metres swum, seconds under water, things gathered. */
	skills: [number, number, number];
}

/** A skill's rank from what has been done: each rank takes one step more than the last, up to ten. */
export const SKILL = { swim: 40, dive: 20, forage: 8, most: 10 } as const;
export const rankOf = (done: number, per: number) => Math.min(SKILL.most, Math.floor((Math.sqrt(1 + (8 * done) / per) - 1) / 2));

interface Ctx {
	creative: boolean;
	climate: string;
	/** The tier the base has reached (tiers.ts). */
	tier(): number;
	have(id: ItemId): number;
	draw(id: ItemId, n: number): number;
	billText(bill: Bill): string;
	news(text: string, tone?: "good" | "bad"): void;
	/** Something has changed that the save should keep. */
	touch(): void;
	saved?: KitSave | null;
	/** A save from before the tree: every build its tier has opened is taken as learned. */
	grandfather?: boolean;
}

/** Tools that have been replaced by another, and what a save that had them has now: the magnifying glass became the telescope. */
const RENAMED: Record<string, string> = { glass: "telescope" };
/** A save from before a tool was replaced: whatever it owned or held of the old one, it owns or holds of the new. Anything a save left out is empty. */
export const migrateKit = (saved: Partial<KitSave>): KitSave => {
	const to = (id: string) => RENAMED[id] ?? id;
	return {
		tech: [...new Set((saved.tech ?? []).map(to))],
		left: (saved.left ?? []).map(([id, n]) => [to(id), n] as [string, number]),
		worn: (saved.worn ?? []).map(to),
		held: typeof saved.held === "string" ? to(saved.held) : null,
		skills: saved.skills ?? [0, 0, 0],
	};
};

const SLOT_NAMES: Record<string, string> = { face: "Face", feet: "Feet", back: "Back", body: "Body", chest: "Chest", head: "Head", legs: "Legs" };

export const createLiving = (ctx: Ctx) => {
	const tree = treeFor(ctx.climate);
	const saved = ctx.saved ? migrateKit(ctx.saved) : null;
	const owned = new Set<string>(saved?.tech ?? []);
	const left = new Map<string, number>(saved?.left ?? []);
	const worn = new Set<string>(saved?.worn ?? []);
	let held: HeldId | null = (TOOL_IDS as readonly string[]).includes(saved?.held ?? "") ? (saved?.held as HeldId) : null;
	const skills = { swim: saved?.skills[0] ?? 0, dive: saved?.skills[1] ?? 0, forage: saved?.skills[2] ?? 0 };
	let lit = false;
	if (ctx.grandfather && !ctx.saved) for (const n of tree) if (n.kind === "build" && n.at <= ctx.tier()) owned.add(n.id);

	/** Whether a thing is owned and still good: a spent torch or a broken vest is not. */
	const has = (id: string) => owned.has(id) && (!SPENDS.has(id) || (left.get(id) ?? 0) > 0);
	const fresh = (id: string) => (id === "torch" ? TORCH.burns : id === "lamp" ? LAMP.burns : (ARMOUR[id] ?? 1));
	const fullOf = fresh;
	const why = (n: TechNode): string => {
		if (owned.has(n.id) && !SPENDS.has(n.id)) return "";
		if (owned.has(n.id) && has(n.id)) return "";
		const lacks = n.needs.filter((id) => !owned.has(id)).map((id) => nodeOf(id)?.name ?? id);
		if (lacks.length) return `Needs ${lacks.join(", ")}`;
		if (!ctx.creative && ctx.tier() < n.at) return `At ${tierName(n.at)}`;
		if (ctx.creative) return "";
		const short: Bill = n.bill.filter(([id, count]) => ctx.have(id) < count).map(([id, count]) => [id, count - ctx.have(id)]);
		return short.length ? `Short ${ctx.billText(short)}` : "";
	};
	const stateOf = (n: TechNode): "locked" | "open" | "owned" => {
		if (owned.has(n.id) && (!SPENDS.has(n.id) || has(n.id))) return "owned";
		if (n.needs.some((id) => !owned.has(id))) return "locked";
		if (!ctx.creative && ctx.tier() < n.at) return "locked";
		return "open";
	};
	const put = (id: string, on: boolean) => {
		const n = nodeOf(id);
		if (!n || n.kind !== "gear" || !has(id)) return;
		if (on) {
			// One thing to a slot: fins come off for sandals.
			for (const other of [...worn]) if (nodeOf(other)?.slot === n.slot) worn.delete(other);
			worn.add(id);
		} else worn.delete(id);
		ctx.touch();
	};
	const wearing = (id: string) => worn.has(id) && has(id);

	return {
		tree,
		owned: (id: string) => owned.has(id),
		has,
		wearing,
		/** Whether the Supplier sells a build: anything with a plan in the tree needs the plan. */
		sells: (id: string) => ctx.creative || !planned(id) || owned.has(id),
		/** What stands between the player and a build, as a short word for its price tag: the tier it opens at, or "Workbench" for a plan not yet learned; "" when it is sold. */
		lock(id: string) {
			if (ctx.creative || !planned(id) || owned.has(id)) return "";
			const n = nodeOf(id);
			return n && ctx.tier() < n.at ? tierName(n.at) : "Workbench";
		},
		/** The tree, for its screen. */
		tech: () => ({
			branches: [...BRANCHES] as string[],
			nodes: tree.map((n) => {
				const state = stateOf(n);
				const reason = why(n);
				return {
					id: n.id,
					name: n.name,
					branch: n.branch as string,
					tier: n.tier,
					needs: [...n.needs],
					at: n.at,
					cost: ctx.creative ? "" : ctx.billText(n.bill),
					can: state === "open" && reason === "",
					why: state === "owned" ? "" : owned.has(n.id) && SPENDS.has(n.id) && !reason ? "Spent: make another" : reason,
					state,
					gives: [...n.gives],
				};
			}),
		}),
		/** Learns a node, or makes a spent thing again: paid in materials. False, with the reason said, if it cannot be. */
		learn(id: string) {
			const n = tree.find((node) => node.id === id);
			if (!n) return false;
			if (stateOf(n) === "owned") return false;
			const reason = why(n);
			if (reason) {
				ctx.news(`${n.name}: ${reason}`, "bad");
				return false;
			}
			if (!ctx.creative) for (const [item, count] of n.bill) ctx.draw(item, count);
			const again = owned.has(n.id);
			owned.add(n.id);
			if (SPENDS.has(n.id) || n.id === "lamp") left.set(n.id, fresh(n.id));
			if (n.kind === "gear") put(n.id, true);
			if (n.kind === "tool" && (!held || n.id === "torch")) held = n.id as HeldId;
			ctx.touch();
			ctx.news(again ? `Made: ${n.name}` : `Learned: ${n.name} · ${n.gives[0] ?? ""}`, "good");
			return true;
		},
		/** For tests: a node owned outright. */
		grant(id: string) {
			const n = nodeOf(id);
			if (!n) return;
			for (const need of n.needs) if (!owned.has(need)) this.grant(need);
			owned.add(id);
			if (SPENDS.has(id) || id === "lamp") left.set(id, fresh(id));
			if (n.kind === "gear") put(id, true);
			ctx.touch();
		},
		/** What is worn, held and fitted, for its screen. */
		kit: () => ({
			worn: Object.keys(SLOT_NAMES).map((slot) => {
				const id = [...worn].find((w) => nodeOf(w)?.slot === slot && has(w)) ?? null;
				const n = id ? nodeOf(id) : undefined;
				return { slot: SLOT_NAMES[slot] ?? slot, id, name: n?.name ?? "", does: n?.gives[0] ?? "" };
			}),
			/** Gear owned and good but not on: so it can be put on. */
			spare: GEAR_IDS.filter((id) => has(id) && !worn.has(id)).map((id) => ({ id: id as string, name: nodeOf(id)?.name ?? id, slot: SLOT_NAMES[nodeOf(id)?.slot ?? ""] ?? "", does: nodeOf(id)?.gives[0] ?? "" })),
			tools: TOOL_IDS.filter((id) => has(id)).map((id) => ({ id: id as string, name: nodeOf(id)?.name ?? id, held: held === id, left: id === "torch" || id === "lamp" ? Math.max(0, Math.min(1, (left.get(id) ?? 0) / fullOf(id))) : 1, does: nodeOf(id)?.gives[0] ?? "" })),
			fittings: FITTING_IDS.filter((id) => tree.some((n) => n.id === id)).map((id) => ({ id: id as string, name: nodeOf(id)?.name ?? id, fitted: owned.has(id), does: nodeOf(id)?.gives[0] ?? "" })),
		}),
		wearItem: put,
		holdTool(id: string | null) {
			held = id !== null && (TOOL_IDS as readonly string[]).includes(id) && has(id) ? (id as HeldId) : null;
			if (held !== "torch" && held !== "lamp") lit = false;
			ctx.touch();
		},
		/** The next tool into the hand, then the bare hand, then round again. */
		cycle() {
			const mine = TOOL_IDS.filter((id) => has(id));
			const at = held ? mine.indexOf(held) : -1;
			held = mine[at + 1] ?? null;
			if (held !== "torch" && held !== "lamp") lit = false;
			ctx.touch();
			return held;
		},
		held: () => (held && has(held) ? held : null),
		/** Lights the torch or the lamp, or puts it out. It takes the light into the hand. Returns whether it is lit. */
		light(on?: boolean) {
			const want = on ?? !lit;
			if (!want) return (lit = false);
			const source = held === "lamp" || held === "torch" ? held : has("lamp") && (left.get("lamp") ?? 0) > 0 ? "lamp" : has("torch") ? "torch" : null;
			if (!source || (left.get(source) ?? 0) <= 0) {
				ctx.news(owned.has("lamp") && (left.get("lamp") ?? 0) <= 0 && !has("torch") ? "The lamp is dry: fill it with a fish" : "Nothing to light: make a torch at the workbench", "bad");
				return (lit = false);
			}
			held = source;
			return (lit = true);
		},
		/** A fish into the lamp: a full burn again. */
		fill() {
			if (!owned.has("lamp") || (left.get("lamp") ?? 0) > LAMP.burns - 5 || ctx.have("fish") < 1) return false;
			ctx.draw("fish", 1);
			left.set("lamp", LAMP.burns);
			ctx.touch();
			return true;
		},
		lit: () => lit && (held === "torch" || held === "lamp") && (left.get(held) ?? 0) > 0,
		/** How far the Gaunts keep from the light in the hand at moment `t`: 0 with none. A torch's shrinks and flickers as it gutters. */
		keeps(t = 0) {
			if (!lit || (held !== "torch" && held !== "lamp")) return 0;
			return held === "torch" ? torchReach(left.get("torch") ?? 0, t) : lampReach(left.get("lamp") ?? 0);
		},
		/** The light in the hand, as a share of its burn left; null when nothing is lit. */
		burning() {
			if (!lit || (held !== "torch" && held !== "lamp")) return null;
			return { id: held, left: Math.max(0, (left.get(held) ?? 0) / fullOf(held)), seconds: left.get(held) ?? 0 };
		},
		/** Time passes for whatever burns. Returns what went out, if anything did. */
		burn(dt: number, wet: boolean): "torch" | "lamp" | "doused" | null {
			if (!lit || (held !== "torch" && held !== "lamp")) return null;
			// A torch does not live through a swim; a lamp is shut and kept.
			if (wet) {
				lit = false;
				if (held === "torch") {
					left.set("torch", 0);
					held = null;
					ctx.touch();
				}
				return "doused";
			}
			const now = Math.max(0, (left.get(held) ?? 0) - dt);
			left.set(held, now);
			if (now > 0) return null;
			const out = held;
			lit = false;
			if (out === "torch") held = null;
			ctx.touch();
			return out;
		},
		/** Armour: blows it will still take in all, and of how many. */
		armour() {
			const pieces = Object.keys(ARMOUR).filter((id) => worn.has(id) && owned.has(id));
			return { have: pieces.reduce((sum, id) => sum + (left.get(id) ?? 0), 0), most: pieces.reduce((sum, id) => sum + (ARMOUR[id] ?? 0), 0) };
		},
		/** A blow lands: the armour takes it if any is left. Returns the piece that took it, or null. */
		absorb(from: "shark" | "lurker") {
			const order = from === "shark" ? ["vest", "greaves", "helmet"] : ["helmet", "greaves", "vest"];
			for (const id of order) {
				if (!worn.has(id) || (left.get(id) ?? 0) <= 0) continue;
				left.set(id, (left.get(id) ?? 0) - 1);
				if ((left.get(id) ?? 0) <= 0) worn.delete(id);
				ctx.touch();
				return { id, name: nodeOf(id)?.name ?? id, spent: (left.get(id) ?? 0) <= 0 };
			}
			return null;
		},
		/** What the gear and the skills add. */
		breath: () => (wearing("mask") ? GEAR.mask : 0) + (wearing("tank") ? GEAR.tank : 0) + rankOf(skills.dive, SKILL.dive),
		swimPace: () => (1 + (wearing("fins") ? GEAR.fins : 0)) * (1 + 0.03 * rankOf(skills.swim, SKILL.swim)),
		walkPace: () => 1 + (wearing("boots") ? GEAR.boots : 0),
		breathRate: () => (wearing("wetsuit") ? 0.9 : 1),
		chill: () => (wearing("wetsuit") ? 1 / GEAR.suit : 1),
		sink: () => (owned.has("belt") ? 1 + GEAR.belt : 1),
		floats: () => !owned.has("belt"),
		meal: () => (owned.has("smoke") ? SMOKED : 1),
		hunger: () => (owned.has("galley") ? 0.75 : 1),
		/** How much faster work goes with practice: 1 at first, down to 0.5. */
		work: () => 1 - 0.05 * rankOf(skills.forage, SKILL.forage),
		/** Practice: metres swum, seconds under, things gathered. A new rank is said. */
		practise(what: "swim" | "dive" | "forage", by: number) {
			const per = SKILL[what];
			const before = rankOf(skills[what], per);
			skills[what] += by;
			const now = rankOf(skills[what], per);
			if (now > before) {
				ctx.news({ swim: `Swimming ${now}: 3% faster in the water`, dive: `Diving ${now}: a second more breath`, forage: `Foraging ${now}: quicker hands` }[what], "good");
				ctx.touch();
			}
		},
		skills: () => ({ swim: rankOf(skills.swim, SKILL.swim), dive: rankOf(skills.dive, SKILL.dive), forage: rankOf(skills.forage, SKILL.forage), done: { ...skills } }),
		/** Nodes that could be learned this moment: for a nudge at the workbench. */
		ready: () => tree.filter((n) => stateOf(n) === "open" && why(n) === ""),
		/** Nodes a tier has just opened, whatever they cost. */
		opened: (from: number, to: number) => tree.filter((n) => n.at > from && n.at <= to && !owned.has(n.id)),
		state: (): KitSave => ({ tech: [...owned], left: [...left].map(([id, n]) => [id, Math.round(n * 10) / 10]), worn: [...worn], held, skills: [Math.round(skills.swim), Math.round(skills.dive), Math.round(skills.forage)] }),
	};
};
export type Living = ReturnType<typeof createLiving>;
