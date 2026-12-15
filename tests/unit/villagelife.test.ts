import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import { groundOf, planVillagers, reachable } from "@/game/npcs";
import type { ItemId } from "@/game/survive";
import { type Card, createVillageLife, type LifeDeps, type LifeSave, type Person } from "@/game/villagelife";
import { planVillages, type Village } from "@/game/villages";
import type { TessellateScene } from "@/lab/tessellate/scene";

/** The home waters of a small world, and everybody in them. */
const villages = planVillages(42, { reach: 160, count: 9, isLand: () => false, keepClear: [], story: true });
const everyone = planVillagers(villages.map(groundOf), 5);
const village = (kind: string) => villages.find((v) => v.story && v.kind === kind)!;
/** Somebody of a village, by trade, standing at their own door. */
const personOf = (v: Village, trade: string): Person => {
	const who = everyone.find((one) => one.ground.village === v && one.trade === trade)!;
	reachable(who);
	const at = who.ground.places[who.home]!;
	return { id: who.id, name: who.name, trade: who.trade, face: who.face, village: v.id, x: at.x, z: at.z, turn: 0 };
};

/** A game as far as life in the villages needs it: nothing is drawn, and what it is told to do is kept to look at. */
const world = (save?: LifeSave) => {
	const meshes: THREE.Object3D[] = [];
	const scene = {
		shader: () => ({ dispose() {} }) as unknown as THREE.Material,
		adopt: <T extends THREE.Object3D>(mesh: T) => (meshes.push(mesh), mesh),
		drop: (mesh: THREE.Object3D) => void meshes.splice(meshes.indexOf(mesh), 1),
	} as unknown as TessellateScene;
	const bag = new Map<ItemId, number>();
	const state = {
		me: { x: 0, z: 0, afoot: true, wet: false, depth: 0, boat: null as { x: number; z: number; heading: number } | null },
		near: null as Person | null,
		held: null as string | null,
		card: null as Card | null,
		pick: null as ((n: number) => void) | null,
		news: [] as string[],
		renown: 0,
		size: 0,
		now: 1000,
		day: 3,
		home: false,
		ask: false,
		plans: [] as string[],
		settlers: [] as string[],
		steered: null as { label: string; x: number; z: number } | null,
		weather: "Clear" as "Clear" | "Windy" | "Storm",
		light: "day" as "day" | "dusk" | "night",
	};
	const deps: LifeDeps = {
		...(save ? { save } : {}),
		villages: () => villages,
		people: {
			nearest: (x, z, reach) => (state.near && Math.hypot(state.near.x - x, state.near.z - z) <= reach ? state.near : null),
			hold: (id) => void (state.held = id),
			roster: (id) => {
				const here = everyone.filter((one) => one.ground.village.id === id);
				return here.length ? here.map((one) => ({ id: one.id, name: one.name, trade: one.trade, face: one.face, x: 0, z: 0, indoors: false })) : null;
			},
		},
		me: () => state.me,
		home: () => ({ x: 0, z: 0, here: state.home }),
		card: (card, pick) => {
			state.card = card;
			state.pick = pick ?? null;
		},
		news: (text) => void state.news.push(text),
		has: (item) => bag.get(item) ?? 0,
		give: (item, n) => void bag.set(item, (bag.get(item) ?? 0) + n),
		take: (item, n) => void bag.set(item, Math.max(0, (bag.get(item) ?? 0) - n)),
		free: () => false,
		price: () => 10,
		itemName: (item, n) => (n === 1 ? item : `${item}s`),
		built: () => 0,
		size: () => state.size,
		renown: { gain: (amount) => (state.renown += amount), total: () => state.renown },
		plan: (id) => void state.plans.push(id),
		settler: (name, trade) => void state.settlers.push(`${name} (${trade})`),
		light: () => state.light,
		weather: () => state.weather,
		now: () => state.now,
		day: () => state.day,
		floor: () => -9,
		isLand: () => false,
		drift: () => ({ x: 0, z: 0 }),
		busy: () => false,
		settlersAsk: () => state.ask,
		settlerFace: () => ({ id: 8200, name: "Ines Okoro", job: "Cook · Home" }),
	};
	const life = createVillageLife(scene, deps);
	life.steerWith((mark) => void (state.steered = mark));
	/** Stands beside somebody and presses E. */
	const talk = (v: Village, trade: string) => {
		state.near = personOf(v, trade);
		state.me = { ...state.me, x: state.near.x, z: state.near.z, afoot: true, wet: false, boat: null };
		expect(life.use(), `E beside the ${trade}`).toBe(true);
		return state.card!;
	};
	const answer = (n: number) => state.pick?.(n);
	const tick = (seconds = 0.6) => {
		state.now += seconds;
		life.tick(seconds);
	};
	return { life, state, bag, meshes, talk, answer, tick, deps };
};

describe("talking to a villager", () => {
	const v = village("fishing");

	it("puts up their card: their face and name, their trade and village, what they ask, and the answers to it", () => {
		const w = world();
		const who = personOf(v, "Net-mender");
		const card = w.talk(v, "Net-mender");
		expect(card.who).toEqual({ id: who.face, name: who.name, job: `Net-mender · ${v.name}`, mood: "fine" });
		expect(card.says).toMatch(/^A net is holes tied together/);
		expect(card.choices.map((c) => c.label)).toEqual(["I will do it", "Not now"]);
		expect(card.choices[0]!.note).toBe("Twine for the nets · Pays Renown 15 · 4 fishs");
		expect(w.state.held).toBe(who.id);
		expect(w.life.talking()).toBe(true);
		expect(w.life.prompt()).toBeNull();
		// "Not now" leaves it on offer and lets them go.
		w.answer(1);
		expect(w.state.card).toBeNull();
		expect(w.state.held).toBeNull();
		expect(w.life.active()).toEqual([]);
		expect(w.life.prompt()).toEqual({ label: `Talk to ${who.name}` });
	});

	it("gives the mission, waits for it, takes what was asked for and pays, and the chain goes on", () => {
		const w = world();
		w.talk(v, "Net-mender");
		w.answer(0);
		expect(w.life.active().map((one) => one.mission.id)).toEqual(["fish-twine"]);
		expect(w.life.goal()).toMatchObject({ title: "Twine for the nets", objective: "Bring 6 kelp to the net-mender", count: "0 of 6", at: { label: v.name, x: v.x, z: v.z } });
		expect(w.state.news).toContain("Mission: Twine for the nets");
		// Not yet.
		w.bag.set("kelp", 2);
		const waiting = w.talk(v, "Net-mender");
		expect(waiting.says).toMatch(/^Six of kelp/);
		expect(waiting.choices.map((c) => [c.label, c.note])).toEqual([
			["I am on it", "Bring 6 kelp to the net-mender · 2 of 6"],
			["Where is it?", "Steer for it"],
			["I cannot do it", "Give it up"],
		]);
		w.answer(1);
		expect(w.state.steered).toEqual({ label: v.name, x: v.x, z: v.z });
		// Now.
		w.bag.set("kelp", 7);
		const thanks = w.talk(v, "Net-mender");
		expect(thanks.says).toMatch(/^Good and green/);
		expect(thanks.who.mood).toBe("happy");
		expect(thanks.choices).toEqual([{ label: "Good", note: "Done: Twine for the nets · Renown 15 · 4 fishs", dim: false }]);
		expect(w.bag.get("kelp")).toBe(1);
		expect(w.bag.get("fish")).toBe(4);
		expect(w.state.renown).toBe(15);
		w.answer(0);
		expect(w.life.active()).toEqual([]);
		// The skipper has the next; the net-mender has nothing more, and says who has.
		expect(w.talk(v, "Skipper").says).toMatch(/skiff slipped her painter/);
		w.answer(1);
		const idle = w.talk(v, "Net-mender");
		expect(idle.choices.map((c) => c.label)).toContain("Is there work?");
		w.answer(idle.choices.findIndex((c) => c.label === "Is there work?"));
		expect(w.state.card!.says).toMatch(/Ask the (skipper|trap-setter)\./);
	});

	it("can be given up, and is offered again", () => {
		const w = world();
		w.talk(v, "Net-mender");
		w.answer(0);
		w.talk(v, "Net-mender");
		w.answer(1 + 1);
		expect(w.life.active()).toEqual([]);
		expect(w.talk(v, "Net-mender").says).toMatch(/^A net is holes/);
	});

	it("has something to say when there is nothing to ask, different on a first meeting, at night and in a storm", () => {
		const w = world();
		const hello = w.talk(v, "Deckhand").says;
		w.answer(0);
		const again = w.talk(v, "Deckhand").says;
		w.answer(0);
		expect(again).not.toBe(hello);
		w.state.light = "night";
		const late = w.talk(v, "Deckhand").says;
		w.answer(0);
		w.state.weather = "Storm";
		const storm = w.talk(v, "Deckhand");
		expect(new Set([hello, again, late, storm.says]).size).toBe(4);
		expect(storm.who.mood).toBe("sad");
	});

	it("lets go of whoever was talking when the player walks off", () => {
		const w = world();
		w.talk(v, "Net-mender");
		w.state.me = { ...w.state.me, x: w.state.me.x + 3 };
		w.tick();
		expect(w.state.card).toBeNull();
		expect(w.life.talking()).toBe(false);
	});
});

describe("a word carried to another village", () => {
	it("is heard by the one it is for, who answers, and it is paid there and then", () => {
		const w = world();
		for (const id of ["fish-twine", "fish-skiff", "fish-knife"]) {
			expect(w.life.missions.take(id, 0)).toBe(true);
			const m = w.life.active().find((one) => one.mission.id === id)!.mission;
			for (const o of m.objectives) {
				if (o.kind === "deliver") w.bag.set(o.item, o.n);
				if (o.kind === "tow") w.life.missions.note("tow", o.prop);
				if (o.kind === "fetch") w.life.missions.note("fetch", o.prop);
			}
			w.life.missions.handIn(id, { has: (item) => w.bag.get(item) ?? 0, built: () => 0, size: () => 0, now: 0 });
		}
		expect(w.talk(village("fishing"), "Skipper").says).toMatch(/^We sell our smoked fish/);
		w.answer(0);
		expect(w.state.news.some((line) => line === `${village("post").name} is marked on your chart`)).toBe(true);
		expect(w.life.goal()).toMatchObject({ objective: "Take the tally to the trader at the post", at: { label: village("post").name } });
		expect(w.life.marks(new Set()).map((mark) => mark.label)).toContain(`${village("post").name} · Trading post`);
		const scrap = w.bag.get("scrap") ?? 0;
		const reply = w.talk(village("post"), "Trader");
		expect(reply.says).toMatch(/^The fishers' tally/);
		expect(reply.choices[0]!.note).toMatch(/^Done: The tally · Renown 30 · 4 scraps/);
		expect(w.bag.get("scrap")).toBe(scrap + 4);
		w.answer(0);
		// And now the trader has something of his own to ask.
		expect(w.talk(village("post"), "Trader").says).toMatch(/^My scales weigh light/);
	});
});

describe("trading", () => {
	const post = village("post");

	it("trades what the village has, a few at a time, for things it takes; fuel only where there are tanks", () => {
		const w = world();
		w.bag.set("stone", 5);
		// Somebody with nothing to ask: the clerk, or whoever the post has past its first four.
		const clerk = post.roles.find((r) => !["Trader", "Pump-hand", "Postmaster", "Cook"].includes(r.trade))!.trade;
		const card = w.talk(post, clerk);
		expect(card.choices.some((c) => /sell/i.test(c.label))).toBe(false);
		const buy = card.choices.findIndex((c) => c.label === "What will you trade?");
		expect(card.choices[buy]!.note).toBe("Planks · Scrap iron · Provisions · Kelp twine");
		w.answer(buy);
		expect(w.state.card!.says).toBe("What will it be? I take things for things.");
		// The post takes a stone at 12, over the usual 10: as few stones as make up each price.
		expect(w.state.card!.choices.map((c) => [c.label, c.note, c.dim])).toEqual([
			["Planks", "4 woods · for 2 stones", false],
			["Scrap iron", "3 scraps · for 2 stones", false],
			["Provisions", "3 fruits · for 2 stones", false],
			["What else?", "", false],
		]);
		w.answer(0);
		expect([w.bag.get("wood"), w.bag.get("stone")]).toEqual([4, 3]);
		expect(w.state.news).toContain("Traded: Planks for 2 stones");
		w.answer(3);
		expect(w.state.card!.choices.map((c) => c.label)).toEqual(["Kelp twine", "That is all"]);
		w.bag.clear();
		w.answer(0);
		expect(w.bag.get("kelp")).toBeUndefined();
		expect(w.state.news).toContain("Not enough to trade");
		w.answer(1);
		expect(w.state.card).toBeNull();
	});

	/** Opens the clerk's trades at the post and gives the note on its kelp twine (the fourth thing, worth 14). */
	const twine = (w: ReturnType<typeof world>) => {
		const clerk = post.roles.find((r) => !["Trader", "Pump-hand", "Postmaster", "Cook"].includes(r.trade))!.trade;
		const card = w.talk(post, clerk);
		w.answer(card.choices.findIndex((c) => c.label === "What will you trade?"));
		w.answer(3);
		return w.state.card!.choices[0]!;
	};

	it("asks as little over the price as can be, and keeps an aquamarine back while scrap will do", () => {
		const w = world();
		expect(post.sells.find((s) => s.label === "Kelp twine")?.price).toBe(14);
		w.bag.set("gem", 1);
		w.bag.set("scrap", 9);
		w.bag.set("wood", 1);
		// Scrap and wood are worth 9 here: two scrap make up 14, and there is not wood enough.
		expect(twine(w).note).toBe("4 kelps · for 2 scraps");
		w.answer(0);
		expect([w.bag.get("gem"), w.bag.get("scrap")]).toEqual([1, 7]);
	});

	it("gives a pearl or an aquamarine only when nothing commoner makes up the price", () => {
		const w = world();
		w.bag.set("gem", 1);
		w.bag.set("scrap", 1);
		expect(twine(w).note).toBe("4 kelps · for 1 scrap · 1 gem");
		w.answer(0);
		expect([w.bag.get("gem"), w.bag.get("scrap")]).toEqual([0, 0]);
	});

	it("away from home, pays from the bag alone: what is in the store stays at home", () => {
		const w = world();
		const store = new Map<ItemId, number>([["scrap", 9]]);
		w.deps.has = (item) => (w.bag.get(item) ?? 0) + (store.get(item) ?? 0);
		w.deps.carried = (item) => w.bag.get(item) ?? 0;
		w.deps.takeCarried = (item, n) => void w.bag.set(item, Math.max(0, (w.bag.get(item) ?? 0) - n));
		w.bag.set("stone", 1);
		expect(twine(w)).toMatchObject({ note: "4 kelps · you have not enough to trade", dim: true });
		w.bag.set("stone", 2);
		w.life.leave();
		expect(twine(w).note).toBe("4 kelps · for 2 stones");
		w.answer(0);
		expect([w.bag.get("stone"), store.get("scrap")]).toEqual([0, 9]);
		// At home the store is to hand as well.
		w.bag.clear();
		w.state.home = true;
		w.life.leave();
		expect(twine(w).note).toBe("4 kelps · for 2 scraps");
	});
});

describe("the notice board", () => {
	const v = village("fishing");
	const board = v.features.find((f) => f.kind === "board")!;

	it("is read from beside it: three jobs, one taken, done and handed in for goods and Renown", () => {
		const w = world();
		w.state.me = { ...w.state.me, x: board.x + 0.1, z: board.z };
		expect(w.life.prompt()).toEqual({ label: "Read the notice board" });
		expect(w.life.use()).toBe(true);
		const card = w.state.card!;
		expect(card.who.name).toBe("Notice board");
		expect(card.who.job).toBe(v.name);
		expect(card.choices.length).toBe(4);
		expect(card.choices[3]!.label).toBe("Leave it");
		const n = card.choices.findIndex((c) => /^Pays Renown \d+ · \d+ \w+$/.test(c.note));
		w.answer(n);
		expect(w.state.card!.choices.map((c) => c.label)).toEqual(["Put my name to it", "Back"]);
		w.answer(0);
		const job = w.life.active()[0]!;
		expect(job.mission.chain).toBe("board");
		expect(w.state.card!.choices[n]!.note).toMatch(/^In hand/);
		// Whatever it wants, done.
		for (const o of job.mission.objectives) {
			if (o.kind === "deliver") w.bag.set(o.item, o.n);
			if (o.kind === "count") w.life.counted(o.what, o.n);
			if (o.kind === "species") w.life.entered("whale");
		}
		w.answer(3);
		w.tick();
		const renown = w.state.renown;
		if (!job.mission.auto) {
			w.life.use();
			expect(w.state.card!.choices[n]!.note).toBe("Hand it in");
			w.answer(n);
			expect(w.state.card!.who.mood).toBe("happy");
			w.answer(0);
		}
		expect(w.state.renown + (job.mission.auto ? job.mission.reward.renown : 0)).toBeGreaterThan(renown);
		expect(w.life.active()).toEqual([]);
	});

	it("gives way to somebody standing nearer than it is", () => {
		const w = world();
		w.state.me = { ...w.state.me, x: board.x + 0.2, z: board.z };
		w.state.near = { ...personOf(v, "Elder"), x: board.x + 0.25, z: board.z };
		expect(w.life.prompt()?.label).toMatch(/^Talk to /);
		w.state.near = { ...w.state.near, x: board.x + 0.6, z: board.z };
		expect(w.life.prompt()?.label).toBe("Read the notice board");
	});
});

describe("the settlers at home", () => {
	it("come up with something to ask when the player is at home and nothing else is going on, one thing at a time", () => {
		const w = world();
		w.state.home = true;
		w.tick();
		expect(w.state.card).toBeNull();
		w.state.ask = true;
		w.tick(30);
		expect(w.state.card!.who).toEqual({ id: 8200, name: "Ines Okoro", job: "Cook · Home", mood: "fine" });
		expect(w.state.card!.says).toMatch(/^There is smoke over the water/);
		w.answer(0);
		expect(w.life.goal()).toMatchObject({ title: "Smoke to the east", at: { label: village("fishing").name } });
		// Nothing more is asked while that is in hand.
		w.tick(600);
		expect(w.state.card).toBeNull();
		// There: it is paid on the spot, and the next thing is asked when home again.
		const v = village("fishing");
		w.state.home = false;
		w.state.me = { ...w.state.me, x: v.x, z: v.z };
		w.tick();
		expect(w.state.renown).toBe(10);
		expect(w.state.news.some((line) => line.startsWith("Smoke to the east: A village on legs."))).toBe(true);
		w.state.home = true;
		w.state.me = { ...w.state.me, x: 0, z: 0 };
		w.tick(600);
		expect(w.state.card!.says).toMatch(/^We eat what was caught that day/);
	});
});

describe("what a mission puts in the water", () => {
	const v = village("fishing");

	it("sets a skiff adrift off the village, takes it in tow when a boat comes up to it, and has it home at the jetty", () => {
		const w = world();
		w.life.missions.take("fish-twine", 0);
		w.bag.set("kelp", 6);
		w.talk(v, "Net-mender");
		w.answer(0);
		w.talk(v, "Skipper");
		w.answer(0);
		w.tick();
		const prop = w.life.debug().props.find((one) => one.id === "lost-skiff")!;
		expect(prop).toMatchObject({ lies: "afloat", hitched: false, y: 0 });
		const off = Math.hypot(prop.x - v.x, prop.z - v.z);
		expect(off).toBeGreaterThanOrEqual(14);
		expect(off).toBeLessThanOrEqual(22.5);
		expect(w.meshes.some((m) => m.name === "mission:lost-skiff")).toBe(true);
		// On foot nothing happens; in a boat alongside, a line goes on.
		w.state.me = { x: prop.x + 1, z: prop.z, afoot: false, wet: false, depth: 0, boat: { x: prop.x + 1, z: prop.z, heading: 0 } };
		w.tick();
		expect(w.life.debug().props[0]!.hitched).toBe(true);
		expect(w.state.news).toContain("A line is on the skiff adrift");
		// Towed: it follows, never further behind than its line.
		for (let k = 1; k <= 40; k++) {
			const at = { x: prop.x + 1 + ((v.jetty.tie.x - prop.x - 1) * k) / 40, z: prop.z + ((v.jetty.tie.z - prop.z) * k) / 40 };
			w.state.me = { ...w.state.me, ...at, boat: { ...at, heading: 0 } };
			w.tick(0.2);
			const now = w.life.debug().props[0];
			if (now) expect(Math.hypot(now.x - at.x, now.z - at.z)).toBeLessThan(1.5);
		}
		expect(w.life.debug().props).toEqual([]);
		expect(w.meshes.some((m) => m.name === "mission:lost-skiff")).toBe(false);
		expect(w.state.news).toContain("The skiff adrift is home");
		expect(w.life.goal()).toMatchObject({ objective: "Go back to the skipper", ready: true });
	});

	it("leaves a lost thing within a dive of the jetty's end, and it is brought up by swimming down to it", () => {
		const w = world();
		w.life.missions.take("fish-twine", 0);
		w.bag.set("kelp", 6);
		w.life.missions.handIn("fish-twine", { has: () => 6, built: () => 0, size: () => 0, now: 0 });
		w.life.missions.take("fish-skiff", 0);
		w.life.missions.note("tow", "lost-skiff");
		w.life.missions.handIn("fish-skiff", { has: () => 0, built: () => 0, size: () => 0, now: 0 });
		w.life.missions.take("fish-knife", 0);
		w.tick();
		const prop = w.life.debug().props.find((one) => one.id === "smoker-knife")!;
		expect(prop.lies).toBe("bed");
		expect(Math.hypot(prop.x - v.jetty.x, prop.z - v.jetty.z)).toBeLessThan(3.6);
		// The bottom here is nine down: it has caught on something a dive can reach.
		expect(prop.y).toBeGreaterThanOrEqual(-2.4);
		w.state.me = { x: prop.x, z: prop.z, afoot: false, wet: true, depth: 0, boat: null };
		w.tick();
		expect(w.life.debug().props.length).toBe(1);
		w.state.me = { ...w.state.me, depth: -prop.y - 0.2 };
		w.tick();
		w.tick();
		expect(w.life.debug().props).toEqual([]);
		expect(w.state.news).toContain("Brought up: the smoker's knife");
	});
});

describe("what it hears from the game", () => {
	it("counts each thing looked at through the telescope once, and starts again when a mission is taken", () => {
		const w = world();
		for (const id of ["light-burner"]) {
			w.life.missions.take(id, 0);
			w.bag.set("scrap", 6);
			w.bag.set("ore", 4);
			w.life.missions.handIn(id, { has: () => 9, built: () => 0, size: () => 0, now: 0 });
		}
		w.life.missions.take("light-log", 0);
		const done = () => w.life.active()[0]!.objectives[0]!.done;
		w.life.observed("boat", "a");
		w.life.observed("boat", "a");
		w.life.observed("", "nothing");
		w.life.observed("guide:whale", "whale");
		expect(done()).toBe(1);
		w.life.observed("boat", "b");
		w.life.observed("boat", "c");
		expect(done()).toBe(3);
	});

	it("knows a night seen through at a village, and who is away from theirs", () => {
		const w = world();
		w.life.missions.take("home-smoke", 0);
		w.life.missions.note("reach", "village:fishing");
		w.tick();
		w.life.missions.take("home-larder", 0);
		w.life.counted("fish", 6);
		w.tick();
		w.life.missions.take("home-night", 0);
		w.life.dawn();
		expect(w.life.active().map((one) => one.mission.id)).toContain("home-night");
		const v = village("salt");
		w.state.me = { ...w.state.me, x: v.x + 1, z: v.z };
		w.life.dawn();
		w.tick();
		expect(w.life.active().map((one) => one.mission.id)).not.toContain("home-night");
		expect(w.life.away()).toEqual([]);
	});

	it("comes back from a save with what was in hand, who has been met, and what was told of", () => {
		const w = world();
		const v = village("fishing");
		w.talk(v, "Net-mender");
		w.answer(0);
		w.talk(v, "Deckhand");
		w.answer(0);
		const saved = JSON.parse(JSON.stringify(w.life.save())) as LifeSave;
		const again = world(saved);
		expect(again.life.save()).toEqual(saved);
		expect(again.life.active().map((one) => one.mission.id)).toEqual(["fish-twine"]);
		// Met before: no first-meeting line a second time.
		const first = world().talk(v, "Deckhand").says;
		expect(again.talk(v, "Deckhand").says).not.toBe(first);
	});
});
