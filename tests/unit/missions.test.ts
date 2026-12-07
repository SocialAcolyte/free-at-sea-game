import { describe, expect, it } from "vitest";
import { HABITATS } from "@/game/fieldguide";
import { BOARD_JOBS, BOARD_SHOWS, boardFor, CHAIN_LABEL, CHAIN_ORDER, createMissions, type Mission, type MissionHost, MISSIONS, missionOf, type MissionView, PROPS, rewardText, smallTalk, type TalkView } from "@/game/missions";
import { ITEM_IDS, type ItemId } from "@/game/survive";
import { ROSTER, VILLAGE_KINDS } from "@/game/villages";

/** A game as far as missions need it: a bag, a base, a purse, and a list of what it was told to do. */
const world = () => {
	const bag = new Map<ItemId, number>();
	const built = new Map<string, number>();
	const state = { tier: 1, now: 0, renown: 0, credits: 0, plans: [] as string[], settlers: [] as string[], told: [] as string[], said: [] as string[] };
	const view: MissionView = {
		has: (item) => bag.get(item) ?? 0,
		built: (what) => built.get(what) ?? 0,
		tier: () => state.tier,
		get now() {
			return state.now;
		},
	};
	const host: MissionHost = {
		renown: (amount, label) => {
			state.renown += amount;
			state.said.push(label);
		},
		give: (item, n) => void bag.set(item, (bag.get(item) ?? 0) + n),
		take: (item, n) => void bag.set(item, Math.max(0, (bag.get(item) ?? 0) - n)),
		credits: (amount) => void (state.credits += amount),
		plan: (id) => void state.plans.push(id),
		settler: (from, trade) => void state.settlers.push(`${from}:${trade}`),
		told: (place) => void state.told.push(place),
	};
	return { bag, built, state, view, host };
};
/** Takes a mission and everything before it in its chain as done, by doing them the short way. */
const reach = (missions: ReturnType<typeof createMissions>, w: ReturnType<typeof world>, id: string) => {
	const m = missionOf(id)!;
	if (m.after && missions.status(m.after) !== "done") {
		reach(missions, w, m.after);
		finish(missions, w, m.after);
	}
	expect(missions.take(id, w.state.now), `take ${id}`).toBe(true);
};
/** Does everything a mission in hand asks, and hands it in. */
const finish = (missions: ReturnType<typeof createMissions>, w: ReturnType<typeof world>, id: string) => {
	const m = missionOf(id)!;
	for (const o of m.objectives) {
		if (o.kind === "deliver") w.bag.set(o.item, (w.bag.get(o.item) ?? 0) + o.n);
		else if (o.kind === "build") w.built.set(o.what, o.n ?? 1);
		else if (o.kind === "tier") w.state.tier = Math.max(w.state.tier, o.n);
		else if (o.kind === "reach") missions.note("reach", o.place);
		else if (o.kind === "ferry") missions.note("reach", o.to);
		else if (o.kind === "night") missions.note("night", o.place === "village:any" ? "village:salt" : o.place);
		else if (o.kind === "species") missions.note("species", o.habitats?.[0] ?? "open", o.n);
		else if (o.kind === "observe") missions.note("observe", o.target, o.n ?? 1);
		else if (o.kind === "count") missions.note("count", o.what, o.n);
		else if (o.kind === "fetch") missions.note("fetch", o.prop);
		else if (o.kind === "tow") missions.note("tow", o.prop);
		else missions.note("speak", `${o.at}:${o.trade}`);
	}
	expect(missions.ready(id, w.view), `${id} ready`).toBe(true);
	if (m.auto) expect(missions.settle(w.view).paid.map((one) => one.id)).toContain(id);
	else expect(missions.handIn(id, w.view)).toBe(true);
	expect(missions.status(id)).toBe(m.repeat ? "open" : "done");
};

describe("the missions as written", () => {
	const chains = MISSIONS.filter((m) => m.chain !== "board" && m.chain !== "home");

	it("are at least thirty, with a chain of five for every kind of village, a few from the settlers at home, and jobs for the board", () => {
		expect(MISSIONS.filter((m) => !m.repeat).length).toBeGreaterThanOrEqual(30);
		for (const kind of VILLAGE_KINDS) expect(MISSIONS.filter((m) => m.chain === kind).length, kind).toBe(5);
		expect(MISSIONS.filter((m) => m.chain === "home").length).toBeGreaterThanOrEqual(5);
		expect(BOARD_JOBS.length).toBeGreaterThanOrEqual(8);
		expect(BOARD_JOBS.every((m) => m.repeat)).toBe(true);
		expect([...CHAIN_ORDER]).toEqual([...VILLAGE_KINDS]);
		expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
		for (const m of MISSIONS) expect(CHAIN_LABEL[m.chain], m.chain).toBeDefined();
	});

	it("are each given by somebody the village has, and ask a word only of somebody a village has", () => {
		for (const m of chains) {
			expect("trade" in m.giver, m.id).toBe(true);
			if (!("trade" in m.giver)) continue;
			expect(m.giver.at).toBe(m.chain);
			// Among the first four of the roster: the smallest village still has them.
			const first = ROSTER[m.giver.at as keyof typeof ROSTER].roles.slice(0, ROSTER[m.giver.at as keyof typeof ROSTER].people[0]).map((r) => r.trade);
			expect(first, `${m.id}: ${m.giver.trade}`).toContain(m.giver.trade);
		}
		for (const m of MISSIONS) {
			for (const o of m.objectives) {
				if (o.kind !== "speak") continue;
				const roster = ROSTER[o.at as keyof typeof ROSTER];
				expect(roster.roles.slice(0, roster.people[0]).map((r) => r.trade)).toContain(o.trade);
				expect(m.reply, `${m.id} has what they say to it`).toBeTruthy();
			}
			if (m.reward.settler) expect(ROSTER[m.chain as keyof typeof ROSTER].roles.map((r) => r.trade)).toContain(m.reward.settler);
		}
	});

	it("ask only for things the game has: items, props, habitats, and places that are a village, home or a biome", () => {
		const place = (key: string) => key === "home" || key === "village:any" || key.startsWith("biome:") || (key.startsWith("village:") && (VILLAGE_KINDS as readonly string[]).includes(key.slice(8)));
		for (const m of MISSIONS) {
			expect(m.objectives.length, m.id).toBeGreaterThan(0);
			for (const o of m.objectives) {
				if (o.kind === "deliver") expect(ITEM_IDS).toContain(o.item);
				if (o.kind === "fetch" || o.kind === "tow") expect(PROPS[o.prop], o.prop).toBeDefined();
				if (o.kind === "species") for (const h of o.habitats ?? []) expect(HABITATS.map((one) => one.id)).toContain(h);
				if (o.kind === "reach" || o.kind === "night") expect(place(o.place), o.place).toBe(true);
				if (o.kind === "tow" || o.kind === "ferry") expect(place(o.to), o.to).toBe(true);
			}
			for (const key of m.tells ?? []) expect(place(key)).toBe(true);
			for (const [item] of m.reward.items ?? []) expect(ITEM_IDS).toContain(item);
			expect(m.reward.renown).toBeGreaterThan(0);
			if (m.after) expect(missionOf(m.after)?.chain, `${m.id} follows one of its own chain`).toBe(m.chain);
		}
		for (const prop of Object.values(PROPS)) expect(place(prop.near)).toBe(true);
	});

	it("send you on: each village's chain ends by telling of the next village, and the first is told of at home", () => {
		expect(missionOf("home-smoke")?.tells).toEqual(["village:fishing"]);
		CHAIN_ORDER.slice(0, -1).forEach((kind, n) => {
			const told = MISSIONS.filter((m) => m.chain === kind).flatMap((m) => m.tells ?? []);
			expect(told, `${kind} tells of ${CHAIN_ORDER[n + 1]}`).toContain(`village:${CHAIN_ORDER[n + 1]}`);
		});
	});

	it("are in the game's voice: plain speech, no exclamation marks, no emoji, a title that is a label", () => {
		for (const m of MISSIONS) {
			for (const text of [m.title, m.ask, m.waiting, m.thanks, m.reply ?? "", ...m.objectives.map((o) => o.label)]) {
				expect(text, m.id).not.toContain("!");
				expect(/\p{Extended_Pictographic}/u.test(text), m.id).toBe(false);
			}
			expect(m.title.length).toBeLessThanOrEqual(32);
			expect(m.title).not.toMatch(/[.:]$/);
			expect(m.ask.length).toBeGreaterThan(m.chain === "board" ? 20 : 40);
			expect(m.ask.length).toBeLessThan(420);
			if (m.chain !== "board") expect(m.waiting.length).toBeGreaterThan(10);
		}
	});
});

describe("a mission in hand", () => {
	it("is offered by its giver once what comes before it is done, taken once, and tracked", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		expect(missions.offerFrom("fishing", "Net-mender")?.id).toBe("fish-twine");
		expect(missions.offerFrom("fishing", "Skipper")).toBeNull();
		expect(missions.offerFrom("fishing", "Nobody")).toBeNull();
		expect(missions.take("fish-skiff", 0)).toBe(false);
		expect(missions.take("fish-twine", 0)).toBe(true);
		expect(missions.take("fish-twine", 0)).toBe(false);
		expect(missions.status("fish-twine")).toBe("active");
		expect(missions.tracked()).toBe("fish-twine");
		expect(missions.heldFrom("fishing", "Net-mender")?.id).toBe("fish-twine");
		expect(missions.offerFrom("fishing", "Net-mender")).toBeNull();
	});

	it("counts what is carried, is ready when it is all there, and takes it and pays when handed in", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		missions.take("fish-twine", 0);
		expect(missions.next(w.view)).toMatchObject({ id: "fish-twine", objective: "Bring 6 kelp to the net-mender", count: "0 of 6", place: "village:fishing", ready: false });
		w.bag.set("kelp", 4);
		expect(missions.active(w.view)[0]!.objectives[0]).toMatchObject({ done: 4, of: 6, met: false });
		expect(missions.handIn("fish-twine", w.view)).toBe(false);
		w.bag.set("kelp", 9);
		expect(missions.ready("fish-twine", w.view)).toBe(true);
		expect(missions.next(w.view)).toMatchObject({ objective: "Go back to the net-mender", place: "village:fishing", ready: true });
		expect(missions.handIn("fish-twine", w.view)).toBe(true);
		expect(w.bag.get("kelp")).toBe(3);
		expect(w.bag.get("fish")).toBe(4);
		expect(w.state.renown).toBe(15);
		expect(w.state.said).toEqual(["Mission done: Twine for the nets"]);
		expect(missions.status("fish-twine")).toBe("done");
		expect(missions.handIn("fish-twine", w.view)).toBe(false);
		// The chain goes on: the skipper and the trap-setter both have something now.
		expect(missions.offerFrom("fishing", "Skipper")?.id).toBe("fish-skiff");
		expect(missions.offerFrom("fishing", "Trap-setter")?.id).toBe("fish-shoal");
		expect(missions.chain("fishing")).toEqual({ done: 1, of: 5 });
	});

	it("hears what happens: a prop towed in, a thing looked at, things counted from when it was taken, a night seen through", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		reach(missions, w, "fish-skiff");
		expect(missions.props().map((one) => one.id)).toEqual(["lost-skiff"]);
		expect(missions.note("tow", "bell-buoy")).toBe(false);
		expect(missions.note("tow", "lost-skiff")).toBe(true);
		expect(missions.props()).toEqual([]);
		expect(missions.ready("fish-skiff", w.view)).toBe(true);
		missions.handIn("fish-skiff", w.view);

		// What was counted before a mission was taken does not count toward it.
		missions.note("count", "trash", 20);
		reach(missions, w, "salt-intake");
		missions.note("count", "trash", 4);
		missions.note("count", "fish", 50);
		expect(missions.active(w.view).find((one) => one.mission.id === "salt-intake")!.objectives[0]).toMatchObject({ done: 4, of: 10 });
		missions.note("count", "trash", 99);
		expect(missions.ready("salt-intake", w.view)).toBe(true);

		reach(missions, w, "light-log");
		missions.note("observe", "guide:whale");
		missions.note("observe", "boat");
		missions.note("observe", "boat");
		expect(missions.ready("light-log", w.view)).toBe(false);
		missions.note("observe", "boat");
		expect(missions.ready("light-log", w.view)).toBe(true);

		reach(missions, w, "home-night");
		expect(missions.note("night", "home")).toBe(false);
		expect(missions.note("night", "village:pearl")).toBe(true);
	});

	it("counts new Field Guide entries from where it asks for them", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		reach(missions, w, "pearl-bed");
		missions.note("species", "open");
		missions.note("species", "cold");
		expect(missions.active(w.view).find((one) => one.mission.id === "pearl-bed")!.objectives[0]!.done).toBe(0);
		for (const habitat of ["reef", "coldreef", "reef", "reef"]) missions.note("species", habitat);
		expect(missions.ready("pearl-bed", w.view)).toBe(true);
	});

	it("does its steps in order when it says so: coming back does not count until you have been", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		reach(missions, w, "yard-trial");
		expect(w.state.told).toContain("village:salt");
		expect(missions.note("reach", "village:boatyard")).toBe(false);
		expect(missions.next(w.view)?.objective).toBe("Run out to the salt works");
		expect(missions.note("reach", "village:salt")).toBe(true);
		expect(missions.next(w.view)).toMatchObject({ objective: "Come back to the boatyard", place: "village:boatyard" });
		expect(missions.note("reach", "village:boatyard")).toBe(true);
		expect(missions.handIn("yard-trial", w.view)).toBe(true);
		expect(w.state.plans).toEqual(["boatLamp"]);
	});

	it("is paid wherever you are when it says so, and is lost when its clock runs out", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		reach(missions, w, "post-mail");
		expect(w.state.told).toContain("village:boatyard");
		w.state.now = 100;
		expect(missions.next(w.view)?.objective).toBe("Reach the boatyard with the mail inside 4 minutes · 2:20");
		expect(missions.settle(w.view)).toEqual({ paid: [], lost: [] });
		w.state.now = 241;
		expect(missions.settle(w.view).lost.map((m) => m.id)).toEqual(["post-mail"]);
		expect(missions.status("post-mail")).toBe("open");
		// Taken again and run in time.
		expect(missions.take("post-mail", 300)).toBe(true);
		w.state.now = 420;
		missions.note("reach", "village:boatyard");
		const credits = w.state.credits;
		expect(missions.settle(w.view).paid.map((m) => m.id)).toEqual(["post-mail"]);
		expect(w.state.credits).toBe(credits + 50);
		// Reached in time, it is not lost for the clock running on before it is looked at.
		expect(missions.status("post-mail")).toBe("done");
	});

	it("pays in every kind: Renown, materials, credits, a plan, a settler, a place on the chart", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		reach(missions, w, "post-berth");
		finish(missions, w, "post-berth");
		expect(w.state.settlers).toEqual(["post:Porter"]);
		expect(missions.moved()).toEqual(["post:Porter"]);
		reach(missions, w, "light-bell");
		finish(missions, w, "light-bell");
		expect(w.state.plans).toContain("locker");
		expect(w.state.renown).toBeGreaterThan(100);
		expect(w.state.credits).toBeGreaterThan(100);
		expect(rewardText({ renown: 20, items: [["fish", 4]], credits: 30, plan: "locker", settler: "Porter" })).toBe("Renown 20 · 4 fish · 30 credits · a plan · a settler");
	});

	it("lends what it needs when it is taken, and can be given up and taken again", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		reach(missions, w, "fish-shoal");
		expect(w.state.plans).toEqual(["telescope"]);
		expect(missions.drop("fish-shoal")).toBe(true);
		expect(missions.drop("fish-shoal")).toBe(false);
		expect(missions.status("fish-shoal")).toBe("open");
		expect(missions.take("fish-shoal", 5)).toBe(true);
	});

	it("carries somebody: aboard from when it is taken until the place is reached", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		reach(missions, w, "post-passage");
		expect(missions.passengers().map((one) => [one.mission.id, one.to])).toEqual([["post-passage", "village:fishing"]]);
		missions.note("reach", "village:fishing");
		expect(missions.passengers()).toEqual([]);
		expect(missions.settle(w.view).paid.map((m) => m.id)).toEqual(["post-passage"]);
	});
});

describe("every mission", () => {
	it("can be taken in its turn, done, and paid, to the end of every chain", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		for (const m of MISSIONS.filter((one) => !one.repeat)) {
			if (missions.status(m.id) === "done") continue;
			reach(missions, w, m.id);
			finish(missions, w, m.id);
		}
		for (const kind of [...VILLAGE_KINDS, "home"]) expect(missions.chainDone(kind), kind).toBe(true);
		const log = missions.log(w.view);
		expect(log.done).toBe(log.of);
		expect(missions.active(w.view)).toEqual([]);
		expect(missions.next(w.view)).toBeNull();
		expect(missions.told().sort()).toEqual(VILLAGE_KINDS.map((kind) => `village:${kind}`).sort());
		expect(w.state.settlers.sort()).toEqual(["boatyard:Apprentice", "post:Porter", "station:Biologist"]);
	});
});

describe("the notice board", () => {
	it("shows three jobs, the same for a village all day and different another day or at another village", () => {
		const names = (kind: string, day: number) => boardFor(kind, day).map((m) => m.id);
		for (const kind of VILLAGE_KINDS) {
			for (let day = 0; day < 30; day++) {
				const jobs = names(kind, day);
				expect(jobs.length).toBe(BOARD_SHOWS);
				expect(new Set(jobs).size).toBe(BOARD_SHOWS);
				expect(names(kind, day + 0.7)).toEqual(jobs);
			}
		}
		const days = new Set(Array.from({ length: 20 }, (_, day) => names("fishing", day).join()));
		expect(days.size).toBeGreaterThan(5);
		expect(names("fishing", 3)).not.toEqual(names("salt", 3));
		const seen = new Set(Array.from({ length: 60 }, (_, day) => names("post", day)).flat());
		expect(seen.size).toBe(BOARD_JOBS.length);
	});

	it("has jobs that can be done again and again, each time paid", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		for (let n = 1; n <= 3; n++) {
			expect(missions.take("board-fish", n)).toBe(true);
			expect(missions.board("fishing", 0).every((one) => one.status === "open" || one.mission.id === "board-fish")).toBe(true);
			w.bag.set("fish", 5);
			expect(missions.handIn("board-fish", w.view)).toBe(true);
			expect(missions.times("board-fish")).toBe(n);
			expect(missions.status("board-fish")).toBe("open");
		}
		expect(w.state.credits).toBe(90);
		expect(w.state.said).toEqual(["A job done", "A job done", "A job done"]);
		// A job that is done wherever you are needs no going back.
		missions.take("board-channel", 9);
		missions.note("count", "trash", 5);
		expect(missions.settle(w.view).paid.map((m) => m.id)).toEqual(["board-channel"]);
	});
});

describe("the log, the goal line and the save", () => {
	it("lists what is in hand with each step and how far along, then what is done", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		reach(missions, w, "fish-skiff");
		w.bag.set("kelp", 2);
		missions.take("board-kelp", 0);
		const log = missions.log(w.view, (item, n) => `${item}${n === 1 ? "" : "s"}`);
		expect(log.entries.map((e) => [e.id, e.state])).toEqual([
			["mission:fish-skiff", "active"],
			["mission:board-kelp", "active"],
			["mission:fish-twine", "done"],
		]);
		expect(log.entries[0]!.where).toBe("The skipper · The fishing village · In hand");
		expect(log.entries[0]!.text).toContain("To do: Tow the drifting skiff back to the jetty");
		expect(log.entries[0]!.text).toContain("Pays: Renown 25 · 6 woods");
		expect(log.entries[1]!.text).toContain("To do: Bring 5 kelp (2 of 5)");
		expect(log.entries[2]!.where).toBe("The net-mender · The fishing village · Done");
		expect(log.entries[2]!.text).toContain("Good and green");
		expect(log.done).toBe(1);
		expect(log.of).toBe(MISSIONS.filter((m) => !m.repeat).length);
	});

	it("follows the tracked mission on the goal line, and another when that one is done or dropped", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		missions.take("home-smoke", 0);
		missions.take("board-fish", 0);
		expect(missions.next(w.view)?.id).toBe("home-smoke");
		expect(missions.track("board-fish")).toBe(true);
		expect(missions.next(w.view)).toMatchObject({ id: "board-fish", objective: "Bring 5 fish", count: "0 of 5", place: null });
		expect(missions.track("nothing")).toBe(false);
		w.bag.set("fish", 5);
		expect(missions.next(w.view)).toMatchObject({ objective: "Hand it in at a notice board", ready: true });
		missions.handIn("board-fish", w.view);
		expect(missions.next(w.view)?.id).toBe("home-smoke");
		expect(missions.next(w.view)?.place).toBe("village:fishing");
		missions.drop("home-smoke");
		expect(missions.next(w.view)).toBeNull();
	});

	it("comes back from a save as it was: what is in hand and how far along, what is done, what is tracked, what has been told of", () => {
		const w = world();
		const missions = createMissions(undefined, w.host);
		reach(missions, w, "light-log");
		missions.note("observe", "boat", 2);
		missions.take("board-fish", 7);
		missions.track("light-log");
		const saved = JSON.parse(JSON.stringify(missions.save())) as ReturnType<typeof missions.save>;
		const again = createMissions(saved, world().host);
		expect(again.save()).toEqual(saved);
		expect(again.active(w.view).map((one) => [one.mission.id, one.tracked, one.objectives.map((o) => o.done)])).toEqual(missions.active(w.view).map((one) => [one.mission.id, one.tracked, one.objectives.map((o) => o.done)]));
		expect(again.status("light-burner")).toBe("done");
		expect(again.told()).toEqual(missions.told());
		// A save that names a mission this game does not have is read without it.
		const odd = createMissions({ ...saved, active: [...saved.active, ["gone", { p: [0], at: 0 }]], done: [...saved.done, ["gone-too", 1]], tracked: "gone" }, world().host);
		expect(odd.active(w.view).map((one) => one.mission.id)).not.toContain("gone");
		expect(odd.tracked()).toBeNull();
	});
});

describe("what villagers say", () => {
	const view: TalkView = { light: "day", weather: "Clear", tier: 1, renown: 0, done: 0, of: 5, met: true, turn: 0 };
	const all = (v: Partial<TalkView>, kind = "fishing") => new Set(Array.from({ length: 24 }, (_, turn) => smallTalk(kind, { ...view, ...v, turn })));

	it("changes with who you are to them, the hour, the weather, what you have done and how far your base has come", () => {
		const hello = all({ met: false });
		const day = all({});
		expect([...hello].some((line) => day.has(line))).toBe(false);
		expect(day.size).toBeGreaterThan(2);
		const dusk = all({ light: "dusk" });
		const night = all({ light: "night" });
		const storm = all({ weather: "Storm" });
		for (const [a, b] of [
			[day, dusk],
			[day, night],
			[dusk, night],
			[day, storm],
		] as const)
			expect([...a].some((line) => b.has(line))).toBe(false);
		// A storm is all anybody talks of, even on a first meeting.
		expect(all({ weather: "Storm", met: false })).toEqual(storm);
		const wind = all({ weather: "Windy" });
		expect([...wind].some((line) => !day.has(line))).toBe(true);
		const grown = all({ tier: 2 });
		expect([...grown].some((line) => /tier|lamps/.test(line))).toBe(true);
		expect([...day].some((line) => /tier|lamps show/.test(line))).toBe(false);
		const known = all({ renown: 200 });
		expect([...known].some((line) => !day.has(line))).toBe(true);
		const settled = all({ done: 5 });
		expect([...settled].some((line) => /cannot think of a thing to ask/.test(line))).toBe(true);
	});

	it("is different in each kind of village, and plainly said everywhere", () => {
		const lines = new Map(VILLAGE_KINDS.map((kind) => [kind, all({}, kind)]));
		for (const [kind, said] of lines)
			for (const [other, theirs] of lines)
				if (kind !== other)
					expect(
						[...said].some((line) => theirs.has(line)),
						`${kind} and ${other}`,
					).toBe(false);
		for (const kind of VILLAGE_KINDS) {
			for (const v of [{}, { met: false }, { light: "dusk" as const }, { light: "night" as const }, { weather: "Storm" as const }, { weather: "Windy" as const }, { tier: 3, renown: 500, done: 5 }]) {
				for (const line of all(v, kind)) {
					expect(line).not.toContain("!");
					expect(line.length).toBeGreaterThan(15);
				}
			}
		}
		// A kind of village nobody has written for yet still has something to say.
		expect(smallTalk("somewhere new", view).length).toBeGreaterThan(15);
	});
});

/** Kept so that a mission added without thought for its place in a chain is caught: every chain is one line, or a line that forks and joins. */
describe("the chains", () => {
	it("each begin with one mission that needs nothing first", () => {
		for (const kind of [...VILLAGE_KINDS, "home"]) {
			const firsts = MISSIONS.filter((m: Mission) => m.chain === kind && !m.after);
			expect(firsts.length, kind).toBe(1);
		}
	});
});
