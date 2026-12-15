/**
 * Life in the villages, as the player meets it: walking up to somebody and talking, the notice board, buying and
 * selling, and the missions these give (missions.ts). This is the part between the rules and the game: it puts up
 * the talking card with a villager's face and line and the answers to it, pays and takes through the game's own bag
 * and purse, puts in the water what a mission needs there (a skiff adrift to be towed home, a knife on the bottom
 * under a jetty), tells the chart of places heard of, and says what the HUD's goal line should read.
 *
 * Everything it needs of the game is handed to it (`LifeDeps`), and every point it is told or tells is in the world's
 * own frame, before drift. It keeps no clock of its own: the game calls `tick`.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import type { Mood } from "./faces";
import { HABITATS } from "./fieldguide";
import { createMissions, type GoalLine, type Mission, type MissionSave, type MissionView, type Prop, rewardText, smallTalk } from "./missions";
import { blob, box, cone, FRAGMENT, LAMP, painted, post, type Rgb, riding, shade, STILL, taper, turned, vertexRiding } from "./shapes";
import type { ItemId } from "./survive";
import { KIND_LABEL, type Village, type Ware } from "./villages";
import { ITEMS } from "./saga";

/** Somebody near enough to talk to, as `npcs.ts` says who they are. */
export interface Person {
	id: string;
	name: string;
	trade: string;
	face: number;
	village: string;
	x: number;
	z: number;
	turn: number;
}
export interface Card {
	who: { id: number; name: string; job: string; mood: Mood };
	says: string;
	choices: { label: string; note: string; dim: boolean }[];
}
export interface LifeSave {
	missions: MissionSave;
	/** Villagers spoken to, by id. */
	met: string[];
}
export interface LifeDeps {
	save?: LifeSave;
	/** Every village there is just now, and the people of them. */
	villages(): Village[];
	people: {
		nearest(x: number, z: number, reach: number): Person | null;
		hold(id: string | null): void;
		roster(village: string): { id: string; name: string; trade: string; face: number; x: number; z: number; indoors: boolean }[] | null;
	};
	/** Where the player is: on foot on something dry, in the water (and how deep), or aboard a boat on the surface. */
	me(): { x: number; z: number; afoot: boolean; wet: boolean; depth: number; boat: { x: number; z: number; heading: number } | null };
	/** Where the base is, and whether the player is standing on it. */
	home(): { x: number; z: number; here: boolean };
	card(card: Card | null, pick?: (n: number) => void): void;
	news(text: string, tone?: "good" | "bad"): void;
	sound?(what: "talk" | "take" | "done" | "coin" | "deny"): void;
	has(item: ItemId): number;
	give(item: ItemId, n: number): void;
	take(item: ItemId, n: number): void;
	/** What is in the bag alone, and taking from it: away from home a trade is paid from what is carried, not the store. */
	carried?(item: ItemId): number;
	takeCarried?(item: ItemId, n: number): void;
	/** Whether things are had for nothing (Creative): no trade is asked for them. */
	free(): boolean;
	/** What one of something is worth in the ordinary way, for a trade. */
	price(item: ItemId): number;
	itemName(item: ItemId, n: number): string;
	built(what: string): number;
	/** The size of what is built (size.ts). */
	size(): number;
	renown: { gain(amount: number, label: string): number; total(): number };
	plan(id: string): void;
	settler(name: string, trade: string): void;
	light(): "day" | "dusk" | "night";
	weather(): "Clear" | "Windy" | "Storm";
	/** The game's clock in seconds, and the day it is. */
	now(): number;
	day(): number;
	/** How high the seabed is at a point (below zero), and whether a point is land. */
	floor(x: number, z: number): number;
	isLand(x: number, z: number): boolean;
	/** How far the world has slid under the base. */
	drift(): { x: number; z: number };
	/** A place the game knows that this file does not: `biome:<id>` and the like. Null if it knows none. */
	place?(key: string): { label: string; x: number; z: number } | null;
	/** Fuel into the tanks, for whoever fits tanks: false if none could be taken. Left out, no village sells fuel. */
	refuel?: ((litres: number) => boolean) | null;
	/** Turns the player's eyes to a point: whoever they have begun to talk to. */
	lookAt?(x: number, z: number): void;
	/** Something of this file's that is saved has changed. */
	touch?(): void;
	/** Something else has the screen: a card of the game's own, a fade. */
	busy(): boolean;
	/** Whether the settlers at home may come up with something to ask just now. */
	settlersAsk(): boolean;
	/** Somebody at the base to put a settler's mission in the mouth of. */
	settlerFace(): { id: number; name: string; job: string };
}

/** How near somebody must be to be talked to, a board to be read, a village to count as reached, a prop to be hitched and to be brought up. */
export const TALK_REACH = 0.45;
const BOARD_REACH = 0.34;
const VILLAGE_REACH = 2.5;
const HITCH = 1.7;
const TOW_LINE = 1.35;
const FETCH = 0.9;
const DEEPEST = 2.4;

const hashOf = (text: string) => {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	return h >>> 0;
};
const p = painted;
const WOOD: Rgb = [0.6, 0.48, 0.34];
const DARK: Rgb = [0.16, 0.13, 0.11];
const ROPE: Rgb = [0.72, 0.64, 0.46];

/** What a mission's prop looks like: a skiff, a string of drums, a bare hull lying low, a bell buoy, or something small on the bottom with a float on a line over it. */
const propShape = (shape: Prop["shape"]): THREE.BufferGeometry => {
	const parts: THREE.BufferGeometry[] = [];
	if (shape === "skiff") {
		parts.push(p(turned([[-0.3, 0.001], [-0.25, 0.05], [-0.1, 0.07], [0.12, 0.07], [0.26, 0.04], [0.33, 0.001]], 0.8, 1, 7).translate(0, 0.01, 0), [0.86, 0.84, 0.78]), p(box(0.5, 0.012, 0.13, 0, 0.03, 0), [0.2, 0.46, 0.6]));
		parts.push(p(box(0.02, 0.01, 0.13, 0.08, 0.06, 0), WOOD), p(box(0.02, 0.01, 0.12, -0.12, 0.06, 0), WOOD), p(box(0.3, 0.008, 0.014, 0, 0.066, 0.03).rotateY(0.2), WOOD), p(box(0.14, 0.004, 0.004, 0.36, 0.05, 0), ROPE));
	} else if (shape === "drums") {
		const tints: Rgb[] = [[0.2, 0.36, 0.56], [0.74, 0.2, 0.16], [0.2, 0.36, 0.56], [0.52, 0.28, 0.17]];
		tints.forEach((tint, n) => {
			const x = -0.27 + n * 0.18;
			parts.push(p(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 9).rotateX(Math.PI / 2).translate(x, 0.02, 0), tint), p(new THREE.CylinderGeometry(0.058, 0.058, 0.012, 9, 1, true).rotateX(Math.PI / 2).translate(x, 0.02, 0.04), shade(tint, 0.7)), p(new THREE.CylinderGeometry(0.058, 0.058, 0.012, 9, 1, true).rotateX(Math.PI / 2).translate(x, 0.02, -0.04), shade(tint, 0.7)));
		});
		parts.push(p(box(0.62, 0.008, 0.008, 0, 0.078, 0.03), ROPE), p(box(0.62, 0.008, 0.008, 0, 0.078, -0.03), ROPE));
	} else if (shape === "hull") {
		// A bare hull lying low in the water: no deck, her ribs showing, weed along the waterline.
		parts.push(p(turned([[-0.5, 0.001], [-0.42, 0.07], [-0.2, 0.11], [0.2, 0.11], [0.42, 0.06], [0.54, 0.001]], 0.9, 1, 7).translate(0, -0.03, 0), [0.4, 0.34, 0.28]), p(box(0.86, 0.01, 0.2, 0, -0.005, 0), [0.24, 0.3, 0.24]));
		for (let n = 0; n < 7; n++) parts.push(p(box(0.014, 0.05, 0.19 - Math.abs(n - 3) * 0.02, -0.36 + n * 0.12, 0.03, 0), shade(WOOD, 0.8)));
		parts.push(p(box(0.03, 0.14, 0.03, 0.5, 0.06, 0), shade(WOOD, 0.7)));
	} else if (shape === "buoy") {
		// A bell buoy: a red float, a cage of four legs, the bell hung in it and a lamp on top.
		parts.push(p(taper(0.13, 0.17, 0.12, 0, 0.02, 0, 9), [0.74, 0.2, 0.16]), p(post(0.175, 0.016, 0, 0.08, 0, 9), DARK));
		for (let n = 0; n < 4; n++) {
			const [x, z] = [Math.cos((n / 4) * Math.PI * 2) * 0.1, Math.sin((n / 4) * Math.PI * 2) * 0.1];
			parts.push(p(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4).translate(x * 0.6, 0.23, z * 0.6), [0.74, 0.2, 0.16]));
		}
		parts.push(p(taper(0.02, 0.05, 0.07, 0, 0.2, 0, 8), [0.72, 0.56, 0.24]), p(post(0.07, 0.012, 0, 0.385, 0, 8), DARK), p(box(0.03, 0.04, 0.03, 0, 0.41, 0), LAMP));
	} else {
		// On the bottom: a small bundle, with a thin line up to a float so it can be found from above.
		parts.push(p(box(0.09, 0.03, 0.05, 0, 0.015, 0), [0.92, 0.74, 0.16]), p(box(0.05, 0.012, 0.012, 0.02, 0.036, 0), LAMP), p(blob(0.02, -0.05, 0.012, 0.02), [0.5, 0.5, 0.48]));
		parts.push(p(box(0.004, 0.5, 0.004, 0, 0.28, 0), ROPE), p(cone(0.016, 0.03, 0, 0.545, 0, 6), [0.9, 0.36, 0.14]));
	}
	return mergeGeometries(parts);
};

export const createVillageLife = (scene: TessellateScene, deps: LifeDeps) => {
	const met = new Set(deps.save?.met ?? []);
	/** What has been looked at through the telescope since a mission was last taken: each thing counts once. */
	const sighted = new Set<string>();
	const stories = () => deps.villages().filter((v) => v.story);
	const villageOf = (id: string) => deps.villages().find((v) => v.id === id) ?? null;
	/** The village the missions mean by a kind: the home waters' own. */
	const storyOf = (kind: string) => stories().find((v) => v.kind === kind) ?? null;
	/** Where a place key is, and what it is called. Null if it is nowhere this world knows. */
	const where = (key: string): { label: string; x: number; z: number } | null => {
		if (key === "home") return { label: "Home", ...deps.home() };
		if (key.startsWith("village:")) {
			const v = storyOf(key.slice(8));
			return v && { label: v.name, x: v.x, z: v.z };
		}
		return deps.place?.(key) ?? null;
	};
	const view = (): MissionView => ({ has: (item) => deps.has(item), built: (what) => deps.built(what), size: () => deps.size(), now: deps.now() });
	const nameOf = (item: ItemId, n: number) => deps.itemName(item, n).toLowerCase();

	const missions = createMissions(deps.save?.missions, {
		renown: (amount, label) => void deps.renown.gain(amount, label),
		give: (item, n) => deps.give(item, n),
		take: (item, n) => deps.take(item, n),
		plan: (id) => deps.plan(id),
		settler(from, trade) {
			const who = deps.people.roster(storyOf(from)?.id ?? "")?.find((one) => one.trade === trade);
			deps.settler(who?.name ?? `The ${trade.toLowerCase()}`, trade);
		},
		told(place) {
			const at = where(place);
			if (at) deps.news(`${at.label} is marked on your chart`, "good");
		},
	});

	// ---- Cards ------------------------------------------------------------------------------------------------

	let open = false;
	let openAt = { x: 0, z: 0 };
	let answer: ((n: number) => void) | null = null;
	const close = () => {
		open = false;
		answer = null;
		deps.people.hold(null);
		deps.card(null);
	};
	const show = (card: Card, pick: (n: number) => void) => {
		if (!open) openAt = { x: deps.me().x, z: deps.me().z };
		open = true;
		answer = (n) => {
			if (n >= 0 && n < card.choices.length) pick(n);
		};
		deps.card(card, answer);
	};
	const choice = (label: string, note = "", dim = false) => ({ label, note, dim });
	/** Where a mission sends you first, to say on the card: "Tamsel Row is marked on your chart". */
	const progressNote = (m: Mission) => {
		const one = missions.active(view()).find((each) => each.mission.id === m.id);
		const at = one?.objectives.find((o) => !o.met);
		return at ? `${at.label}${at.of > 1 ? ` · ${at.done} of ${at.of}` : ""}` : "";
	};
	const take = (m: Mission, from?: string) => {
		if (!missions.take(m.id, deps.now(), from)) return false;
		sighted.clear();
		deps.sound?.("take");
		return true;
	};
	/** Anything that is done wherever you are is paid, and anything that ran out of time is lost: said on the news line. */
	const settle = () => {
		const { paid, lost } = missions.settle(view());
		for (const m of lost) deps.news(`${m.title}: too late. It can be taken again`, "bad");
		if (paid.length) deps.sound?.("done");
		return paid;
	};

	/** The talking card for a villager: what they have to ask, to be given or to say, and the answers to it. */
	const talk = (person: Person) => {
		const v = villageOf(person.village);
		if (!v) return false;
		deps.people.hold(person.id);
		deps.lookAt?.(person.x, person.z);
		deps.sound?.("talk");
		const first = !met.has(person.id);
		met.add(person.id);
		const who = (mood: Mood = "fine") => ({ id: person.face, name: person.name, job: `${person.trade} · ${v.name}`, mood });
		const done = (says: string, note: string, mood: Mood = "happy") => show({ who: who(mood), says, choices: [choice("Good", note)] }, close);

		// A word that somebody else's mission was waiting on.
		if (v.story) {
			const waiting = missions.active(view()).filter(({ mission, objectives }) => mission.objectives.some((o, i) => o.kind === "speak" && o.at === v.kind && o.trade === person.trade && !objectives[i]!.met));
			if (waiting.length && missions.note("speak", `${v.kind}:${person.trade}`)) {
				const m = waiting[0]!.mission;
				const paid = settle();
				return done(m.reply ?? "I had word you were coming.", paid.includes(m) ? `Done: ${m.title} · ${rewardText(m.reward, nameOf)}` : m.title);
			}
			const held = missions.heldFrom(v.kind, person.trade);
			if (held) {
				if (missions.ready(held.id, view())) {
					missions.handIn(held.id, view());
					deps.sound?.("done");
					return done(held.thanks, `Done: ${held.title} · ${rewardText(held.reward, nameOf)}`);
				}
				const target = missions.active(view()).find((one) => one.mission.id === held.id)?.objectives.find((o) => !o.met)?.place;
				return show({ who: who(), says: held.waiting, choices: [choice("I am on it", progressNote(held)), ...(target && where(target) ? [choice("Where is it?", "Steer for it")] : []), choice("I cannot do it", "Give it up")] }, (n) => {
					const picked = n === 0 ? "on" : n === 1 && target && where(target) ? "steer" : "drop";
					if (picked === "steer") steerTo(target!);
					if (picked === "drop") {
						missions.drop(held.id);
						deps.news(`Given up: ${held.title}`);
					}
					close();
				});
			}
			const offer = missions.offerFrom(v.kind, person.trade);
			if (offer) {
				return show({ who: who(), says: offer.ask, choices: [choice("I will do it", `${offer.title} · Pays ${rewardText(offer.reward, nameOf)}`), choice("Not now")] }, (n) => {
					if (n === 0 && take(offer, v.id)) {
						missions.track(offer.id);
						deps.news(`Mission: ${offer.title}`, "good");
					}
					close();
				});
			}
		}
		// Nothing to ask: what they have to say just now, and what there is to trade for, or to hear of.
		const chain = v.story ? missions.chain(v.kind) : { done: 0, of: 0 };
		const says = smallTalk(v.kind, { light: deps.light(), weather: deps.weather(), size: deps.size(), renown: deps.renown.total(), done: chain.done, of: chain.of, met: !first, turn: person.turn + hashOf(person.id) });
		const sells = wares(v);
		const lead = v.story ? leadIn(v, person.trade) : null;
		const choices = [choice("Good day"), ...(sells.length ? [choice("What will you trade?", sells.map((w) => w.label).join(" · "))] : []), ...(lead ? [choice("Is there work?")] : [])];
		const acts = ["bye", ...(sells.length ? ["buy"] : []), ...(lead ? ["work"] : [])];
		return show({ who: who(deps.weather() === "Storm" ? "sad" : "fine"), says, choices }, (n) => {
			const act = acts[n];
			if (act === "buy") return shop(v, who(), 0);
			if (act === "work" && lead) return show({ who: who(), says: lead, choices: [choice("I will ask")] }, close);
			close();
		});
	};
	/** Who in the village has something to ask, as another villager would put it. */
	const leadIn = (v: Village, but: string) => {
		for (const role of v.roles) {
			if (role.trade === but) continue;
			if (missions.heldFrom(v.kind, role.trade) || missions.offerFrom(v.kind, role.trade)) return `Ask the ${role.trade.toLowerCase()}. There is something on their mind, and it is not mine to tell.`;
		}
		return missions.chainDone(v.kind) ? null : "Not from me. Look at the board.";
	};

	// ---- Trading -----------------------------------------------------------------------------------------------

	/** What a village has to trade just now: fuel only where there are tanks to put it in. */
	const wares = (v: Village): Ware[] => v.sells.filter((w) => w.fuel === undefined || !!deps.refuel);
	/** What one of something is worth to a village: over the odds for what it is short of. */
	const worthTo = (v: Village, item: ItemId) => Math.max(1, Math.round(deps.price(item) * (v.buys[item] ?? 0.9)));
	/** What can be paid with: at home the store as well, away from it only what is carried. */
	const away = () => !deps.home().here && deps.carried !== undefined;
	const holds = (item: ItemId) => (away() ? (deps.carried?.(item) ?? 0) : deps.has(item));
	const payOut = (item: ItemId, n: number) => (away() && deps.takeCarried ? deps.takeCarried(item, n) : deps.take(item, n));
	/** Pearls and aquamarines are kept back: they are given only when nothing commoner makes up a price. */
	const PRECIOUS: ReadonlySet<ItemId> = new Set<ItemId>(["pearl", "gem"]);
	/**
	 * What the player would give for something worth `worth`, as little over it as can be: one kind of thing that makes
	 * it up alone with the least to spare, or else the commonest things first. Pearls and aquamarines go only when the
	 * rest is not enough. Null when all that can be paid with is not enough.
	 */
	const tradeFor = (v: Village, worth: number): [ItemId, number][] | null => {
		const held = (Object.keys(ITEMS) as ItemId[]).filter((item) => holds(item) > 0);
		const byWorth = (list: ItemId[]) => list.sort((a, b) => worthTo(v, a) - worthTo(v, b) || (v.buys[b] ?? 0) - (v.buys[a] ?? 0));
		const common = byWorth(held.filter((item) => !PRECIOUS.has(item)));
		// One kind alone, with the least to spare.
		let best: { item: ItemId; n: number; over: number } | null = null;
		for (const item of common) {
			const each = worthTo(v, item);
			const n = Math.ceil(worth / each);
			if (n > holds(item)) continue;
			const over = n * each - worth;
			if (!best || over < best.over) best = { item, n, over };
		}
		if (best) return [[best.item, best.n]];
		// Else the commonest first, and what is precious last.
		const give: [ItemId, number][] = [];
		let left = worth;
		for (const item of [...common, ...byWorth(held.filter((item) => PRECIOUS.has(item)))]) {
			if (left <= 0) break;
			const each = worthTo(v, item);
			const n = Math.min(holds(item), Math.ceil(left / each));
			give.push([item, n]);
			left -= n * each;
		}
		return left > 0 ? null : give;
	};
	const tradeText = (give: [ItemId, number][]) => give.map(([item, n]) => `${n} ${nameOf(item, n)}`).join(" · ");
	const shop = (v: Village, who: Card["who"], from: number) => {
		const all = wares(v);
		const page = all.slice(from, from + 3);
		const free = deps.free();
		const more = all.length > from + 3;
		const asks = page.map((w) => (free ? [] : tradeFor(v, w.price)));
		show(
			{
				who,
				says: free ? "Take what you need." : "What will it be? I take things for things.",
				choices: [...page.map((w, i) => choice(w.label, `${w.item ? `${w.n ?? 1} ${nameOf(w.item, w.n ?? 1)}` : `${w.fuel ?? 0} litres`}${asks[i]?.length ? ` · for ${tradeText(asks[i] ?? [])}` : asks[i] ? "" : " · you have not enough to trade"}`, !asks[i])), choice(more ? "What else?" : "That is all")],
			},
			(n) => {
				const ware = page[n];
				if (!ware) return more ? shop(v, who, from + 3) : close();
				// What is asked is checked before anything goes into a tank: what is poured cannot be taken back.
				const give = free ? [] : tradeFor(v, ware.price);
				if (!give) {
					deps.sound?.("deny");
					deps.news("Not enough to trade", "bad");
				} else if (ware.fuel !== undefined && !deps.refuel?.(ware.fuel)) {
					deps.sound?.("deny");
					deps.news("The tanks are full");
				} else {
					for (const [item, count] of give) payOut(item, count);
					if (ware.item) deps.give(ware.item, ware.n ?? 1);
					deps.sound?.("coin");
					deps.news(`Traded: ${ware.label}${give.length ? ` for ${tradeText(give)}` : ""}`, "good");
				}
				shop(v, who, from);
			},
		);
	};

	// ---- The notice board -------------------------------------------------------------------------------------

	const boardOf = (v: Village) => v.features.find((f) => f.kind === "board") ?? null;
	const boardNear = (x: number, z: number) => {
		for (const v of deps.villages()) {
			if (Math.hypot(v.x - x, v.z - z) > v.extent + 1) continue;
			const board = boardOf(v);
			if (board && Math.hypot(board.x - x, board.z - z) < BOARD_REACH) return v;
		}
		return null;
	};
	const readBoard = (v: Village) => {
		deps.sound?.("talk");
		const who = { id: 30000 + (hashOf(v.id) % 30000), name: "Notice board", job: v.name, mood: "fine" as Mood };
		const jobs = missions.board(v.kind, deps.day());
		const lineOf = (m: Mission, status: string) => (status === "active" ? (missions.ready(m.id, view()) ? "Hand it in" : `In hand · ${progressNote(m)}`) : `Pays ${rewardText(m.reward, nameOf)}`);
		show({ who, says: `${jobs.length} notices are pinned up. New ones go up each morning.`, choices: [...jobs.map(({ mission, status }) => choice(mission.title, lineOf(mission, status))), choice("Leave it")] }, (n) => {
			const job = jobs[n];
			if (!job) return close();
			const m = job.mission;
			if (missions.status(m.id) === "active") {
				if (missions.ready(m.id, view())) {
					missions.handIn(m.id, view());
					deps.sound?.("done");
					return show({ who: { ...who, mood: "happy" }, says: m.thanks, choices: [choice("Good", `Done: ${m.title} · ${rewardText(m.reward, nameOf)}`)] }, () => readBoard(v));
				}
				return show({ who, says: m.ask, choices: [choice("Back", `In hand · ${progressNote(m)}`), choice("Take my name off it", "Give it up")] }, (k) => {
					if (k === 1) missions.drop(m.id);
					readBoard(v);
				});
			}
			show({ who, says: m.ask, choices: [choice("Put my name to it", `Pays ${rewardText(m.reward, nameOf)}`), choice("Back")] }, (k) => {
				if (k === 0 && take(m, v.id)) deps.news(`Job taken: ${m.title}`, "good");
				readBoard(v);
			});
		});
	};

	// ---- The settlers at home ---------------------------------------------------------------------------------

	let askAt = 8;
	const askAtHome = () => {
		const offer = missions.offerAtBase();
		// One of theirs at a time; the rubbish can always be asked for again, but not while there is anything better to ask.
		if (!offer || missions.active(view()).some((one) => one.mission.chain === "home")) return false;
		const who = { ...deps.settlerFace(), mood: "fine" as Mood };
		deps.sound?.("talk");
		show({ who, says: offer.ask, choices: [choice("I will do it", `${offer.title} · Pays ${rewardText(offer.reward, nameOf)}`), choice("Not now")] }, (n) => {
			if (n === 0 && take(offer)) {
				missions.track(offer.id);
				deps.news(`Mission: ${offer.title}`, "good");
			}
			askAt = deps.now() + (n === 0 ? 30 : 150);
			close();
		});
		return true;
	};

	// ---- What missions put in the water -----------------------------------------------------------------------

	const stillPaint = scene.shader(STILL, FRAGMENT);
	const ridingPaint = scene.shader(vertexRiding(1, 1), FRAGMENT);
	const props = new Map<string, { prop: Prop; mesh: THREE.Mesh; line: THREE.Mesh | null; x: number; z: number; y: number; heading: number; hitched: boolean; to: string | null }>();
	/** The tow line: a length of rope a unit long, stretched and turned between the boat and what it has in tow. */
	const lineShape = p(box(1, 0.008, 0.008, 0, 0, 0), ROPE);
	/** Where a prop lies: out from its place on a bearing of its own, the first of a few that is clear water. */
	const propAt = (id: string, prop: Prop) => {
		const near = where(prop.near);
		if (!near) return null;
		const v = storyOf(prop.near.slice(8));
		const h = hashOf(id);
		// Something lost off a jetty lies out past the jetty's end; something adrift, anywhere round.
		const base = prop.lies === "bed" && v ? { x: v.jetty.x, z: v.jetty.z, a: Math.atan2(v.jetty.z - v.z, v.jetty.x - v.x) } : { x: near.x, z: near.z, a: (h % 628) / 100 };
		for (let k = 0; k < 16; k++) {
			const a = base.a + (prop.lies === "bed" ? ((k % 5) - 2) * 0.35 : k * 0.39);
			const d = prop.far[0] + (((h >>> 8) % 100) / 100) * (prop.far[1] - prop.far[0]) + (prop.lies === "bed" ? 0 : Math.floor(k / 16) * 2);
			const [x, z] = [base.x + Math.cos(a) * d, base.z + Math.sin(a) * d];
			if (deps.isLand(x, z) || deps.villages().some((o) => Math.hypot(o.x - x, o.z - z) < o.extent + (prop.lies === "bed" ? -99 : 3))) continue;
			return { x, z };
		}
		return { x: base.x + Math.cos(base.a) * prop.far[0], z: base.z + Math.sin(base.a) * prop.far[0] };
	};
	const syncProps = () => {
		const want = missions.props();
		for (const [id, drawn] of props) {
			if (want.some((one) => one.id === id)) continue;
			scene.drop(drawn.mesh);
			if (drawn.line) scene.drop(drawn.line);
			drawn.mesh.geometry.dispose();
			props.delete(id);
		}
		for (const { id, prop, to } of want) {
			if (props.has(id)) continue;
			const at = propAt(id, prop);
			if (!at) continue;
			const afloat = prop.lies === "afloat";
			const shape = propShape(prop.shape);
			const mesh = scene.adopt(new THREE.Mesh(afloat ? riding(shape, [0, 0, 0]) : shape, afloat ? ridingPaint : stillPaint));
			mesh.name = `mission:${id}`;
			// What went over the side of a jetty in deep water has caught on a brace of its piles: nothing lies deeper than a dive can reach.
			props.set(id, { prop, mesh, line: null, ...at, y: afloat ? 0 : Math.max(deps.floor(at.x, at.z), -DEEPEST), heading: (hashOf(id) % 628) / 100, hitched: false, to });
		}
	};
	const moveProps = (dt: number) => {
		const me = deps.me();
		const drift = deps.drift();
		for (const [id, one] of props) {
			if (one.prop.lies === "afloat") {
				const boat = me.boat;
				if (boat && !one.hitched && Math.hypot(boat.x - one.x, boat.z - one.z) < HITCH) {
					one.hitched = true;
					deps.sound?.("take");
					deps.news(`A line is on ${one.prop.label.toLowerCase()}`, "good");
				}
				if (one.hitched && boat) {
					// It follows on its line: drawn in whenever the line comes taut, and turned to lie along it.
					const [dx, dz] = [boat.x - one.x, boat.z - one.z];
					const far = Math.hypot(dx, dz);
					if (far > TOW_LINE) {
						one.x += (dx / far) * (far - TOW_LINE);
						one.z += (dz / far) * (far - TOW_LINE);
						const want = Math.atan2(dz, dx);
						one.heading += Math.atan2(Math.sin(want - one.heading), Math.cos(want - one.heading)) * Math.min(1, dt * 3);
					}
					const to = one.to ? where(one.to) : null;
					const village = one.to?.startsWith("village:") ? storyOf(one.to.slice(8)) : null;
					if (to && Math.hypot(to.x - one.x, to.z - one.z) < (village?.extent ?? 2) + VILLAGE_REACH + 1) {
						missions.note("tow", id);
						deps.sound?.("done");
						deps.news(`${one.prop.label} is home`, "good");
					}
				} else if (one.hitched && !boat) one.hitched = false;
			} else if (me.wet && !me.boat && Math.hypot(me.x - one.x, me.z - one.z) < FETCH && Math.abs(-me.depth - one.y) < FETCH + 0.3) {
				missions.note("fetch", id);
				deps.sound?.("take");
				deps.news(`Brought up: ${one.prop.label.toLowerCase()}`, "good");
			}
			one.mesh.position.set(one.x - drift.x, one.y, one.z - drift.z);
			one.mesh.rotation.y = -one.heading;
			// The line shows while there is a boat on the end of it.
			const towing = one.hitched && me.boat;
			if (towing && !one.line) one.line = scene.adopt(new THREE.Mesh(lineShape, stillPaint));
			if (one.line) one.line.visible = !!towing;
			if (towing && one.line) {
				const [dx, dz] = [towing.x - one.x, towing.z - one.z];
				one.line.position.set((towing.x + one.x) / 2 - drift.x, 0.07, (towing.z + one.z) / 2 - drift.z);
				one.line.rotation.y = -Math.atan2(dz, dx);
				one.line.scale.set(Math.max(0.01, Math.hypot(dx, dz) - 0.5), 1, 1);
			}
		}
	};

	// ---- Wayfinding -------------------------------------------------------------------------------------------

	let steer: ((mark: { label: string; x: number; z: number } | null) => void) | null = null;
	const steerTo = (place: string) => {
		const at = where(place);
		if (at) steer?.(at);
		return !!at;
	};
	const goal = (): (GoalLine & { at: { label: string; x: number; z: number } | null }) | null => {
		const next = missions.next(view());
		return next && { ...next, at: next.place ? where(next.place) : null };
	};

	/** What E is for at a point: whoever is in reach to talk to, or the notice board if that is nearer. */
	const nearest = (x: number, z: number): { person: Person | null; board: Village | null } | null => {
		const person = deps.people.nearest(x, z, TALK_REACH);
		const board = boardNear(x, z);
		const at = board && boardOf(board);
		if (person && at && Math.hypot(at.x - x, at.z - z) < Math.hypot(person.x - x, person.z - z)) return { person: null, board };
		return person ? { person, board: null } : board ? { person: null, board } : null;
	};
	let lookedAt = 0;
	let saved = "";
	const api = {
		missions,
		/** Whether one of this file's cards is up. */
		talking: () => open,
		/** What E would do here, for the prompt: talk to somebody, read the board. Null for neither. */
		prompt(): { label: string } | null {
			const me = deps.me();
			if (!me.afoot || open) return null;
			const near = nearest(me.x, me.z);
			return near && { label: near.person ? `Talk to ${near.person.name}` : "Read the notice board" };
		},
		/** E: has a word with whoever is nearest, or reads the board. False if there is neither in reach. */
		use() {
			const me = deps.me();
			if (!me.afoot || open || deps.busy()) return false;
			const near = nearest(me.x, me.z);
			if (near?.person) return talk(near.person) !== false;
			if (!near?.board) return false;
			readBoard(near.board);
			return true;
		},
		/** Answers the card that is up with its `n`th choice, as a tap on it would. */
		answer(n: number) {
			answer?.(n);
		},
		/** Puts a card away without answering it: Escape, or walking off. */
		leave() {
			if (open) close();
		},
		/** Called every frame. */
		tick(dt: number) {
			const now = deps.now();
			const me = deps.me();
			if (now - lookedAt >= 0.5 || now < lookedAt) {
				lookedAt = now;
				// A village come within reach of is reached, for whatever was waiting on that.
				for (const v of deps.villages()) if (Math.hypot(v.x - me.x, v.z - me.z) < v.extent + VILLAGE_REACH) missions.note("reach", `village:${v.kind}`);
				const home = deps.home();
				if (home.here) missions.note("reach", "home");
				for (const m of settle()) deps.news(`${m.title}: ${m.thanks}`, "good");
				syncProps();
				// Anything that has changed is to be saved.
				const state = JSON.stringify(api.save());
				if (state !== saved) {
					if (saved) deps.touch?.();
					saved = state;
				}
				// A settler with something to ask comes up when the player is at home with nothing else going on.
				if (home.here && me.afoot && !open && !deps.busy() && deps.settlersAsk() && now > askAt) {
					askAt = now + 20;
					askAtHome();
				}
				// Walked away from whoever was talking: the card goes.
				if (open && (!me.afoot || Math.hypot(me.x - openAt.x, me.z - openAt.z) > 1.2)) close();
			}
			moveProps(dt);
		},
		/** The first sight of a village: who meets you on the jetty, and what the place is. */
		arrive(v: Village) {
			if (open || deps.busy()) return false;
			const host = deps.people.roster(v.id)?.[0];
			missions.note("reach", `village:${v.kind}`);
			show({ who: { id: host?.face ?? 30000 + (hashOf(v.id) % 30000), name: host?.name ?? v.name, job: host ? `${host.trade} · ${v.name}` : KIND_LABEL[v.kind], mood: "happy" }, says: v.lore, choices: [choice("Look round", `${v.name} · ${KIND_LABEL[v.kind]}`)] }, close);
			return true;
		},
		/** Something has been entered in the Field Guide. */
		entered(id: string) {
			const habitat = HABITATS.find((one) => (one.ids as readonly string[]).includes(id))?.id ?? "";
			missions.note("species", habitat);
		},
		/** Something is at the middle of the telescope's round: `tag` says what kind of thing, `key` which one. Each thing counts once. */
		observed(tag: string, key: string) {
			if (!tag || sighted.has(`${tag}|${key}`)) return;
			if (missions.note("observe", tag)) sighted.add(`${tag}|${key}`);
		},
		/** The game has counted something: fish landed, rubbish cleared. */
		counted(what: string, n = 1) {
			missions.note("count", what, n);
		},
		/** A night has ended: seen through wherever the player is. */
		dawn() {
			const me = deps.me();
			for (const v of deps.villages()) if (Math.hypot(v.x - me.x, v.z - me.z) < v.extent + VILLAGE_REACH) missions.note("night", `village:${v.kind}`);
			if (deps.home().here) missions.note("night", "home");
		},
		/** Who is away from their village: moved to the base, or aboard the player's boat. As `kind:trade`, for the home waters' villages. */
		away(): string[] {
			return [...missions.moved(), ...missions.passengers().flatMap(({ mission }) => ("trade" in mission.giver ? [`${mission.giver.at}:${mission.giver.trade}`] : []))];
		},
		/** For the chart: every village heard of, and where the tracked mission sends you. */
		marks(seen: ReadonlySet<string>) {
			const out: { kind: "village" | "mission"; label: string; x: number; z: number; told: boolean }[] = [];
			const told = new Set(
				missions
					.told()
					.map((key) => (key.startsWith("village:") ? storyOf(key.slice(8))?.id : undefined))
					.filter((id): id is string => !!id),
			);
			for (const v of deps.villages()) if (seen.has(v.id) || told.has(v.id)) out.push({ kind: "village", label: `${v.name} · ${KIND_LABEL[v.kind]}`, x: v.x, z: v.z, told: true });
			const to = goal();
			if (to?.at && !out.some((mark) => Math.hypot(mark.x - to.at!.x, mark.z - to.at!.z) < 1)) out.push({ kind: "mission", label: `${to.title}: ${to.at.label}`, x: to.at.x, z: to.at.z, told: true });
			for (const [, one] of props) if (one.prop.lies === "afloat" && one.hitched) out.push({ kind: "mission", label: one.prop.label, x: one.x, z: one.z, told: true });
			return out;
		},
		/** What the telescope can be put on that is this file's: a mission's prop adrift. */
		sights() {
			return [...props.values()].filter((one) => one.prop.lies === "afloat").map((one) => ({ x: one.x, y: 0.1, z: one.z, size: 0.4, name: one.prop.label }));
		},
		/** The HUD's goal line: the tracked mission and its next step, with where that is. Null with nothing in hand. */
		goal,
		/** Every mission in hand, the tracked one first. */
		active: () => missions.active(view()),
		/** Tracks a mission (null for none) and steers for where its next step is, if it is anywhere. */
		track(id: string | null, andSteer = false) {
			if (!missions.track(id)) return false;
			const to = goal();
			if (andSteer && to?.place) steerTo(to.place);
			return true;
		},
		/** The game's own "Steer for", given once it exists. */
		steerWith(fn: (mark: { label: string; x: number; z: number } | null) => void) {
			steer = fn;
		},
		/** The mission log for the journal. */
		log: () => missions.log(view(), nameOf),
		save: (): LifeSave => ({ missions: missions.save(), met: [...met] }),
		/** For tests. */
		debug: () => ({
			open,
			active: missions.active(view()).map((one) => ({ id: one.mission.id, title: one.mission.title, ready: one.ready, tracked: one.tracked, objectives: one.objectives })),
			done: missions.save().done,
			goal: goal(),
			told: missions.told(),
			props: [...props].map(([id, one]) => ({ id, x: one.x, y: one.y, z: one.z, hitched: one.hitched, lies: one.prop.lies })),
			away: api.away(),
			stories: stories().map((v) => ({ id: v.id, kind: v.kind, name: v.name, x: v.x, z: v.z, board: boardOf(v) && { x: boardOf(v)!.x, z: boardOf(v)!.z } })),
		}),
		dispose() {
			for (const one of props.values()) {
				scene.drop(one.mesh);
				if (one.line) scene.drop(one.line);
				one.mesh.geometry.dispose();
			}
			props.clear();
			lineShape.dispose();
			stillPaint.dispose();
			ridingPaint.dispose();
		},
	};
	return api;
};
export type VillageLife = ReturnType<typeof createVillageLife>;
