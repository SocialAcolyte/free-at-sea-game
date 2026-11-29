/**
 * One play session: the raft and what is built on it, the tug that tows platforms in, the households who live and
 * work there and how they feel about it, the town's taxes and laws, and the weather.
 */
import * as THREE from "three";
import { FREEBOARD, KIND } from "@/lab/tessellate/layout";
import type { Look, TessellateScene } from "@/lab/tessellate/scene";
import type { GameAudio } from "./audio";
import { createBoat } from "./boat";
import type { Mood } from "./faces";
import { createFollow } from "./follow";
import { type Berth, createRaft } from "./raft";
import { createStructures, DECK, FINISH, type Prism } from "./structures";
import {
	BUILDS,
	type BuildId,
	type BuildSpec,
	DAY_SECONDS,
	GOVERNMENTS,
	HARVEST,
	LAWS,
	lookFor,
	type MapSpec,
	type ModeSpec,
	phaseAt,
	SHIFT,
	TAX_MAX,
	TOW,
	type Weather,
} from "./world";

/** `?slot=name` keeps a separate save, for testing beside a real game. */
const QUERY = new URLSearchParams(location.search);
const SAVE_KEY = `free-at-sea:save:3${QUERY.get("slot") ?? ""}`;
/** One splash of water brings a crop this much closer to ripe. */
const WATERING = 0.18;
const WATER_EVERY = 2.5;
/** Seconds a drone pad takes between harvests. */
const DRONE_EVERY = 2;
/** Seconds for a mood to come most of the way to what the town deserves. */
const MOOD_LAG = 12;
const TUG_SPEED = 13;
/** Keys the structures pool files berth markers under. */
const MARKER = -1000;
/** The supplier's face. */
export const SUPPLIER = 9001;

/** What a deck is: bare, or something built. */
type Use = BuildId | "bare";

export interface Save {
	map: string;
	mode: string;
	compact: boolean;
	credits: number;
	day: number;
	cycle: number;
	won: boolean;
	tax: number;
	government: string;
	laws: string[];
	berths: Berth[];
	uses: [number, Use][];
	/** Crop growth per farm, by pontoon instance. */
	crops: [number, number][];
	/** Each household: its house, its mood, how long it has been unhappy. */
	homes: [number, number, number][];
	/** Workplace → the house of the household that runs it. */
	owners: [number, number][];
}

export const loadSave = (): Save | null => {
	try {
		const save = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") as Save | null;
		return save && Array.isArray(save.berths) && save.berths.length > 0 && Array.isArray(save.homes) ? save : null;
	} catch {
		return null;
	}
};

export const clearSave = () => {
	try {
		localStorage.removeItem(SAVE_KEY);
	} catch {}
};

export interface Ui {
	/** The line of readouts. */
	hud(state: {
		credits: number | null;
		residents: number;
		jobs: number;
		goal: number;
		platforms: number;
		day: number;
		phase: string;
		weather: Weather;
		mood: Mood;
		sad: number;
	}): void;
	/** Which builds the credits stretch to. */
	prices(costs: Record<BuildId, number>, credits: number | null): void;
	/** A number that floats up from a point on the canvas and fades. */
	float(text: string, x: number, y: number, tone?: "good" | "bad"): void;
	/** A face that floats up from a point on the canvas and fades. */
	floatFace(id: number, mood: Mood, x: number, y: number): void;
	/** A label by the pointer; null hides it. */
	tip(text: string | null, x?: number, y?: number, dim?: boolean): void;
	/** A big word across the sky for a moment. */
	banner(text: string): void;
	/** Nudges a readout when it changes. */
	bump(which: "credits" | "residents"): void;
	/** Somebody speaks: their face, a scribble, a word for what's on their mind. */
	talk(person: { id: number; mood: Mood; label: string } | null): void;
	/** Something the tour is waiting for has happened. */
	did(step: "hook" | "moor" | "build" | "talk"): void;
	/** Everyone has gone. */
	lost(day: number): void;
}

interface Start {
	scene: TessellateScene;
	compact: boolean;
	map: MapSpec;
	mode: ModeSpec;
	audio: GameAudio;
	ui: Ui;
	save?: Save | null;
}

const hash = (i: number, salt: number) => {
	const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
	return x - Math.floor(x);
};

/** How many a built house holds; its height shows it. */
const houseHolds = (i: number) => 4 + Math.floor(hash(i, 2) * 5);

export const moodOf = (value: number): Mood => (value >= 0.6 ? "happy" : value >= 0.38 ? "fine" : "sad");

const BERTH_PRISM: Prism[] = [[0, 0, 0.84, 0.06, -FREEBOARD + 0.03, FINISH.berth]];

/** The prisms for each build on pontoon `i`. */
const prismsFor = (use: Use, i: number): Prism[] => {
	const [a, b] = [hash(i, 1), hash(i, 2)];
	switch (use) {
		case "house": {
			const [r, h] = [0.5 + 0.14 * a, 0.5 + 0.2 * Math.floor(b * 5)];
			return [
				[0, 0, r, h, 0, FINISH.house],
				[0, 0, r * 0.62, 0.26, h, FINISH.house],
			];
		}
		case "grass":
			return [
				[-0.36, 0.18, 0.2, 0.36 + 0.2 * a, 0, FINISH.foliage],
				[0.3, -0.24, 0.25, 0.48 + 0.2 * b, 0, FINISH.foliage],
				[0.14, 0.42, 0.15, 0.26, 0, FINISH.foliage],
			];
		case "fish":
			return [[0, -0.8, 0.12, 0.16, 0, FINISH.container]];
		case "farm":
			return [[0, -0.82, 0.13, 0.2, 0, FINISH.house]];
		case "mine":
			return [
				[0, 0, 0.42, 0.28, 0, FINISH.steel],
				[0, 0, 0.17, 1.5, 0.28, FINISH.steel],
				[0, 0, 0.07, 0.22, 1.78, FINISH.beacon],
			];
		case "port":
			return [
				[-0.3, 0.12, 0.2, 0.2, 0, FINISH.container],
				[0.08, 0.3, 0.2, 0.2, 0, FINISH.container],
				[-0.1, 0.2, 0.2, 0.2, 0.2, FINISH.container],
				[0.32, -0.26, 0.09, 1.1, 0, FINISH.steel],
				[0.32, -0.26, 0.27, 0.1, 1.1, FINISH.steel],
				[0.32, -0.26, 0.05, 0.16, 1.2, FINISH.beacon],
			];
		case "comms":
			return [
				[0, 0, 0.07, 2.1, 0, FINISH.steel],
				[0, 0, 0.32, 0.07, 1.3, FINISH.steel],
				[0, 0, 0.2, 0.06, 1.72, FINISH.steel],
				[0, 0, 0.05, 0.2, 2.1, FINISH.beacon],
			];
		case "drones":
			return [
				[0, 0, 0.1, 0.05, 0, FINISH.drone],
				[0, 0, 0.1, 0.05, 0, FINISH.drone],
				[0, 0, 0.1, 0.05, 0, FINISH.drone],
			];
		default:
			return [];
	}
};

export const createGame = ({ scene, compact, map, mode, audio, ui, save }: Start) => {
	const grow = scene.cells.getAttribute("aGrow") as THREE.InstancedBufferAttribute;
	const structures = createStructures(scene);
	const uses = new Map<number, Use>();
	/** Farm pontoon → growth (0 seed → 1 ripe) and when it was last watered. */
	const crops = new Map<number, { growth: number; watered: number; rung: boolean }>();
	/** Fractions of a credit each workplace is owed. */
	const owed = new Map<number, number>();
	/** House → its household's mood (0–1), seconds unhappy, and when it last showed it. */
	const homes = new Map<number, { mood: number; sad: number; cried: number }>(
		(save?.homes ?? []).map(([i, mood, sad]) => [i, { mood, sad, cried: 0 }]),
	);
	const owners = new Map<number, number>(save?.owners ?? []);
	const laws = new Set<string>(save?.laws ?? []);

	let credits = save?.credits ?? mode.credits;
	let day = save?.day ?? 1;
	// `?t=0.8` opens at that point in the day, for looking at night.
	let cycle = save?.cycle ?? (Number(QUERY.get("t")) || map.opens);
	let won = save?.won ?? false;
	let lost = false;
	let tax = save?.tax ?? 20;
	let government = save?.government ?? "meeting";
	let residents = 0;
	let jobs = 0;
	let tool: BuildId | "clear" | null = null;
	let time = 0;
	let dirty = true;
	let lastSave = 0;
	let lastRipe = -10;
	let lastShift = 0;
	let lastDrone = 0;
	let size = { width: 1, height: 1 };
	/** The pontoon the tug has a line on, waiting for a berth; and the one it is towing in. */
	let hooked = -1;
	let towing = -1;
	let markers = 0;
	let weather: Weather = QUERY.get("weather") === "storm" ? "Storm" : "Clear";
	let weatherUntil = 50;
	let calm = map.calm;
	const tug = { x: 0, z: 0, placed: false, boat: createBoat(scene, "tug") };
	const boats: { boat: ReturnType<typeof createBoat>; x: number; z: number; ux: number; uz: number; start: number }[] = [];
	// The tow line, from the tug's post to the pontoon on it.
	const line = scene.adopt(
		new THREE.Line(
			new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)),
			new THREE.LineBasicMaterial({ color: 0x1a1c20 }),
		),
	);

	const spec = (id: Use) => BUILDS.find((b) => b.id === id);
	const rule = () => GOVERNMENTS.find((g) => g.id === government) ?? (GOVERNMENTS[0] as (typeof GOVERNMENTS)[number]);
	const passed = () => LAWS.filter((law) => laws.has(law.id));
	const price = (b: BuildSpec) => Math.round(b.cost * mode.prices * rule().prices);
	const count = (id: Use) => [...uses.values()].filter((u) => u === id).length;
	const towCost = () => (mode.creative ? 0 : Math.round(TOW * mode.prices));

	const sow = (i: number, growth: number) => {
		crops.set(i, { growth, watered: -10, rung: growth >= 1 });
		grow.setX(i, growth);
		grow.needsUpdate = true;
	};
	const holds = (i: number) => (raft.hasBuilding(i) ? raft.residents(i) : houseHolds(i));
	const census = () => {
		residents = 0;
		jobs = 0;
		for (const i of raft.list()) {
			if (raft.state(i) !== "moored") continue;
			const use = uses.get(i) ?? "bare";
			if (use === "house") residents += holds(i);
			jobs += spec(use)?.jobs ?? 0;
		}
	};
	const at = (i: number) => raft.screen(i, size.width, size.height);

	/** Fits pontoon `i` out as `use`: its deck, what stands on it, its crop, who lives or works there. */
	const fit = (i: number, use: Use, instant = false, growth = 0) => {
		structures.clear(i);
		crops.delete(i);
		owed.delete(i);
		grow.setX(i, -1);
		grow.needsUpdate = true;
		uses.set(i, use);
		raft.setKind(i, use === "farm" || use === "grass" ? KIND.garden : use === "comms" ? KIND.hatch : KIND.plain);
		structures.deck(
			i,
			use === "fish" ? DECK.pool : use === "mine" ? DECK.ore : use === "port" ? DECK.quay : use === "drones" ? DECK.pad : DECK.lab,
		);
		// A house the lab built came with its pontoon; it only shows while the deck is a house.
		raft.showBuilding(i, use === "house");
		if (!(raft.hasBuilding(i) && use === "house")) structures.raise(i, raft.spot(i), prismsFor(use, i), time, instant);
		if (use === "farm") sow(i, growth);

		if (use === "house") {
			if (!homes.has(i)) homes.set(i, { mood: 0.72, sad: 0, cried: time });
		} else {
			homes.delete(i);
		}
		if (spec(use)?.jobs && !instant) {
			// The household with the fewest businesses takes this one on.
			let best = -1;
			let fewest = Infinity;
			for (const house of homes.keys()) {
				const n = [...owners.values()].filter((h) => h === house).length;
				if (n < fewest) {
					fewest = n;
					best = house;
				}
			}
			if (best >= 0) owners.set(i, best);
		} else if (!spec(use)?.jobs) {
			owners.delete(i);
		}
	};

	/** What a pontoon the lab made arrives as. */
	const found = (i: number): Use => (raft.hasBuilding(i) ? "house" : raft.kind(i) === KIND.garden ? "farm" : "bare");

	const settle = () => {
		if (mode.goal && !won && residents >= mode.goal) {
			won = true;
			audio.win();
			ui.banner("Settled");
		}
	};

	const raft = createRaft(scene, {
		calm: () => calm,
		gardens: map.gardens,
		restore: save?.berths,
		onDock: (i) => {
			audio.dock();
			if (raft.hasBuilding(i)) setTimeout(() => audio.rise(), 380);
		},
		onMoored: (i) => {
			if (towing === i) towing = -1;
			const before = residents;
			fit(i, found(i), false, 0.35);
			census();
			if (residents > before) {
				const p = at(i);
				ui.float(`+${residents - before}`, p.x, p.y - 8, "good");
				ui.bump("residents");
			}
			dirty = true;
			ui.did("moor");
			settle();
		},
	});
	const follow = createFollow(scene.camera, raft.bounds());

	// A new town opens on its home quay, with a house, a farm and a bare deck beside it.
	const OPENING: Use[] = ["port", "house", "farm", "bare"];
	const savedUses = new Map(save?.uses ?? []);
	const savedCrops = new Map(save?.crops ?? []);
	raft.list().forEach((i, n) => fit(i, savedUses.get(i) ?? OPENING[n] ?? found(i), true, savedCrops.get(i) ?? 0.7));
	const quay = raft.list()[0] ?? -1;
	census();
	// Workplaces nobody runs yet go to the first household.
	const firstHome = homes.keys().next().value;
	if (firstHome !== undefined) for (const [i, use] of uses) if (spec(use)?.jobs && !owners.has(i)) owners.set(i, firstHome);

	/** Communications lift what the town takes; so, a little, does each patch of grass. */
	const bonus = () => {
		const comms = count("comms");
		const policy = passed().reduce((m, law) => m * law.income, rule().income);
		return policy * (1 + (comms ? 0.25 + 0.1 * (comms - 1) : 0) + Math.min(0.3, 0.02 * count("grass")));
	};

	const earn = (amount: number, i: number) => {
		if (amount <= 0) return;
		credits += amount;
		const p = at(i);
		ui.float(`+${amount}`, p.x, p.y - 6, "good");
		ui.bump("credits");
	};

	const spend = (cost: number, x: number, y: number) => {
		if (!cost || mode.creative) return true;
		if (credits < cost) {
			audio.deny();
			ui.float(`${cost}`, x, y, "bad");
			ui.bump("credits");
			return false;
		}
		credits -= cost;
		ui.float(`−${cost}`, x, y);
		ui.bump("credits");
		return true;
	};

	const harvest = (i: number, byDrone = false) => {
		const crop = crops.get(i);
		if (!crop) return;
		crop.growth = 0;
		crop.rung = false;
		grow.setX(i, 0);
		grow.needsUpdate = true;
		if (byDrone) audio.ripe();
		else audio.harvest();
		earn(Math.round(((HARVEST * mode.wages * tax) / 100) * bonus()), i);
	};

	const payday = () => {
		if (mode.creative) return;
		const staffed = jobs ? Math.min(1, residents / jobs) : 0;
		const lift = (bonus() * tax) / 100;
		let paid = false;
		for (const [i, use] of uses) {
			const made = (spec(use)?.pay ?? 0) * (use === "fish" ? map.fish : use === "mine" ? map.mine : 1);
			if (!made || raft.state(i) !== "moored") continue;
			const due = (owed.get(i) ?? 0) + made * mode.wages * staffed * lift;
			const whole = Math.floor(due);
			owed.set(i, due - whole);
			if (whole > 0) {
				earn(whole, i);
				paid = true;
			}
		}
		if (paid) audio.coin();
		const upkeep = passed().reduce((sum, law) => sum + law.upkeep, 0);
		if (upkeep) credits = Math.max(0, credits - upkeep);
	};

	/** What weighs on the town, each as how much it takes off (or adds to) a mood. */
	const pressures = () => {
		const houses = Math.max(1, homes.size);
		return {
			Taxes: tax > 10 ? -((tax - 10) / 100) * 1.5 : ((10 - tax) / 100) * 1.0,
			"No work": residents > jobs ? -0.22 * (1 - jobs / Math.max(1, residents)) : 0,
			[map.mood < 0 ? "Cold" : "Climate"]: map.mood,
			Storm: weather === "Storm" ? -0.07 : 0,
			Rules: rule().mood + passed().reduce((sum, law) => sum + law.mood, 0),
			Green: Math.min(0.18, (0.12 * count("grass")) / houses),
			Signal: count("comms") ? 0.04 : 0,
		};
	};
	const deserved = (house: number) => {
		const total = Object.values(pressures()).reduce((sum, v) => sum + v, 0);
		return Math.min(1, Math.max(0, 0.66 + mode.mood + (hash(house, 5) - 0.5) * 0.14 + total));
	};
	/** The one word a household would say is on its mind. */
	const grumble = (mood: Mood) => {
		const [worst, by] = Object.entries(pressures()).sort((a, b) => a[1] - b[1])[0] ?? ["", 0];
		if (mood === "happy" || by > -0.02) return mood === "sad" ? "Unhappy" : "Content";
		return worst;
	};

	/** A household packs its house and its businesses onto a boat and goes. */
	const leave = (house: number) => {
		const from = raft.spot(house);
		const p = at(house);
		ui.float(`−${holds(house)}`, p.x, p.y - 20, "bad");
		ui.floatFace(house, "sad", p.x, p.y - 46);
		for (const [work, owner] of [...owners]) {
			if (owner !== house) continue;
			owners.delete(work);
			if (work !== quay) fit(work, "bare");
		}
		fit(house, "bare");
		const b = raft.bounds();
		const [dx, dz] = [from.x - b.x, from.z - b.z];
		const d = Math.hypot(dx, dz) || 1;
		const start = { x: b.x + (dx / d) * (b.radius + 1.4), z: b.z + (dz / d) * (b.radius + 1.4) };
		const boat = createBoat(scene, "mover");
		boat.moveTo(start.x, start.z);
		boat.face(Math.atan2(-dz, dx));
		boats.push({ boat, ...start, ux: dx / d, uz: dz / d, start: time });
		audio.castOff();
		census();
		ui.bump("residents");
		dirty = true;
		if (homes.size === 0 && !mode.creative) {
			lost = true;
			audio.lose();
			clearSave();
			ui.lost(day);
		}
	};

	const feel = (dt: number) => {
		const ease = 1 - Math.exp(-dt / MOOD_LAG);
		for (const [house, home] of [...homes]) {
			home.mood += (deserved(house) - home.mood) * ease;
			if (moodOf(home.mood) === "sad") {
				home.sad += dt;
				if (time - home.cried > 9) {
					home.cried = time;
					const p = at(house);
					ui.floatFace(house, "sad", p.x, p.y - 30);
				}
				if (home.sad > mode.patience) leave(house);
			} else {
				home.sad = Math.max(0, home.sad - dt * 0.5);
			}
		}
	};

	/** Marks every open berth on the water while the tug has a pontoon on its line. */
	const mark = () => {
		for (let n = 0; n < markers; n++) structures.clear(MARKER - n);
		markers = 0;
		if (hooked < 0) return;
		for (const slot of raft.openBerths()) structures.raise(MARKER - markers++, slot, BERTH_PRISM, time, true);
	};

	const sail = (dt: number) => {
		const b = raft.bounds();
		let goal = { x: b.x + b.radius + 1.6, z: b.z };
		const lead = (i: number, by: number) => {
			const p = raft.afloat(i);
			const [dx, dz] = [b.x - p.x, b.z - p.z];
			const d = Math.hypot(dx, dz) || 1;
			return { x: p.x + (dx / d) * by, z: p.z + (dz / d) * by };
		};
		if (towing >= 0) {
			// Under tow the tug runs ahead of the pontoon along its way round; after letting go it stands off.
			const way = raft.heading(towing);
			const p = raft.afloat(towing);
			goal = way ? { x: p.x + way.x * 1.7, z: p.z + way.z * 1.7 } : lead(towing, -2.2);
		} else if (hooked >= 0) goal = lead(hooked, 1.6);
		// Round the raft, never across it.
		if (tug.placed && !(towing >= 0 && raft.heading(towing))) goal = raft.route(tug, goal)[0] ?? goal;
		raft.makeWay(tug.x, tug.z, 1.7, towing >= 0 ? towing : hooked);
		if (!tug.placed) {
			tug.placed = true;
			tug.x = goal.x;
			tug.z = goal.z;
			tug.boat.moveTo(tug.x, tug.z);
		}
		const [dx, dz] = [goal.x - tug.x, goal.z - tug.z];
		const d = Math.hypot(dx, dz);
		const step = Math.min(d, TUG_SPEED * dt);
		if (d > 1e-3) {
			tug.x += (dx / d) * step;
			tug.z += (dz / d) * step;
		}
		tug.boat.moveTo(tug.x, tug.z, dt);
		// The line shows while a pontoon is hooked or under tow.
		const on = towing >= 0 ? towing : hooked;
		line.visible = on >= 0 && Math.hypot(raft.afloat(on).x - tug.x, raft.afloat(on).z - tug.z) < 3.2;
		if (on >= 0) {
			const p = raft.afloat(on);
			const from = tug.boat.stern();
			const ends = line.geometry.getAttribute("position") as THREE.BufferAttribute;
			ends.setXYZ(0, from.x, from.y, from.z);
			ends.setXYZ(1, p.x, FREEBOARD + 0.05, p.z);
			ends.needsUpdate = true;
		}
		for (const boat of [...boats]) {
			const age = time - boat.start;
			boat.boat.moveTo(boat.x + boat.ux * age * 2.4, boat.z + boat.uz * age * 2.4);
			if (age > 60) {
				boat.boat.remove();
				boats.splice(boats.indexOf(boat), 1);
			}
		}
	};

	const forecast = () => {
		const r = Math.random();
		weather = r < map.storms ? "Storm" : r < map.storms + 0.3 ? "Windy" : "Clear";
		weatherUntil = time + (weather === "Storm" ? 25 + Math.random() * 25 : 40 + Math.random() * 50);
		audio.setRain(weather === "Storm" ? 1 : weather === "Windy" ? 0.12 : 0);
	};
	const under = (look: Look): Look => {
		const [rough, dim] = weather === "Storm" ? [2, 0.55] : weather === "Windy" ? [1.35, 0.9] : [1, 1];
		const shade = (c: readonly [number, number, number], by: number) => [c[0] * by, c[1] * by, c[2] * by] as const;
		calm = map.calm * rough;
		return {
			calm,
			light: {
				...look.light,
				sun: shade(look.light.sun, dim * dim),
				zenith: shade(look.light.zenith, dim),
				horizon: shade(look.light.horizon, dim),
			},
		};
	};

	/** What a tap at this pontoon would do, as the label says it. */
	const offer = (i: number): { label: string; dim?: boolean } | null => {
		const state = raft.state(i);
		if (state === "adrift") return { label: i === hooked ? "On the line" : "Hook up" };
		if (state !== "moored") return null;
		const use = uses.get(i) ?? "bare";
		if (tool === "clear") return use === "bare" || i === quay ? null : { label: `Clear ${spec(use)?.label ?? ""}` };
		if (use === "bare") {
			const b = tool && spec(tool);
			if (!b) return { label: "Bare deck", dim: true };
			return { label: mode.creative ? b.label : `${b.label} · ${price(b)}`, dim: !mode.creative && credits < price(b) };
		}
		if (use === "house") return { label: `House · ${holds(i)}` };
		const crop = crops.get(i);
		if (crop) {
			if (crop.growth >= 1) return { label: "Harvest" };
			return { label: "Water", dim: time - crop.watered < WATER_EVERY };
		}
		const b = spec(use);
		return b ? { label: b.jobs ? `${b.label} · ${b.jobs} jobs` : b.label } : null;
	};

	const persist = () => {
		if (lost) return;
		const moored = (i: number) => raft.state(i) === "moored";
		const data: Save = {
			map: map.id,
			mode: mode.id,
			compact,
			credits,
			day,
			cycle,
			won,
			tax,
			government,
			laws: [...laws],
			berths: raft.berths().filter(([i]) => moored(i)),
			uses: [...uses].filter(([i]) => moored(i)),
			crops: [...crops].map(([i, crop]) => [i, Math.round(crop.growth * 100) / 100]),
			homes: [...homes].map(([i, home]) => [i, Math.round(home.mood * 100) / 100, Math.round(home.sad)]),
			owners: [...owners],
		};
		try {
			localStorage.setItem(SAVE_KEY, JSON.stringify(data));
		} catch {}
	};

	let wasNight = lookFor(map, cycle).light.night > 0.5;
	const costs = () => Object.fromEntries(BUILDS.map((b) => [b.id, price(b)])) as Record<BuildId, number>;

	return {
		/** Advances the game; returns what to hand `scene.frame()`. */
		tick(now: number, dt: number, width: number, height: number) {
			time = now;
			size = { width, height };
			raft.tick(now, 0);
			structures.tick(now);
			sail(dt);

			cycle += dt / DAY_SECONDS;
			if (cycle >= 1) {
				cycle -= 1;
				day++;
				audio.dawn();
				dirty = true;
			}
			if (now > weatherUntil) forecast();
			const look = under(lookFor(map, cycle));
			const night = look.light.night > 0.5;
			if (night && !wasNight) audio.dusk();
			wasNight = night;
			audio.setNight(look.light.night);
			audio.setSea(calm);

			if (!lost) {
				let changed = false;
				const speed = (dt / mode.grow) * map.crops * (weather === "Storm" ? 0.6 : 1);
				for (const [i, crop] of crops) {
					if (crop.growth >= 1) continue;
					crop.growth = Math.min(1, crop.growth + speed);
					grow.setX(i, crop.growth);
					changed = true;
					if (crop.growth >= 1 && !crop.rung) {
						crop.rung = true;
						if (now - lastRipe > 0.6) {
							lastRipe = now;
							audio.ripe();
						}
					}
				}
				if (changed) grow.needsUpdate = true;

				if (now - lastShift >= SHIFT) {
					lastShift = now;
					payday();
					dirty = true;
				}
				// Each drone pad brings in one ripe farm at a time.
				const pads = count("drones");
				if (pads && now - lastDrone >= DRONE_EVERY / pads) {
					lastDrone = now;
					for (const [i, crop] of crops) {
						if (crop.growth >= 1) {
							harvest(i, true);
							break;
						}
					}
				}
				feel(dt);
			}

			const moods = [...homes.values()].map((home) => home.mood);
			ui.hud({
				credits: mode.creative ? null : credits,
				residents,
				jobs,
				goal: mode.goal,
				platforms: raft.moored(),
				day,
				phase: phaseAt(cycle),
				weather,
				mood: moodOf(moods.length ? moods.reduce((sum, m) => sum + m, 0) / moods.length : 0.7),
				sad: moods.filter((m) => moodOf(m) === "sad").length,
			});
			ui.prices(costs(), mode.creative ? null : credits);
			if (dirty && now - lastSave > 3) {
				lastSave = now;
				dirty = false;
				persist();
			}
			return { view: follow.update(raft.bounds(), dt), look };
		},
		/** Picks what the next tap on a bare deck builds; "clear" strips a deck; null puts the tools away. */
		setTool(next: BuildId | "clear" | null) {
			tool = next;
		},
		tap(x: number, y: number) {
			if (lost) return;
			dirty = true;
			// With a pontoon on the line, a tap on an open berth tows it there.
			if (hooked >= 0) {
				const slot = raft.pickBerth(x, y, size.width, size.height);
				if (slot) {
					if (!spend(towCost(), x, y)) return;
					const i = hooked;
					hooked = -1;
					mark();
					if (raft.moorAt(i, slot.q, slot.r)) {
						towing = i;
						audio.tow();
					}
					return;
				}
			}
			const i = raft.pick(x, y, size.width, size.height);
			if (i < 0 || raft.state(i) === "adrift") {
				const next = i >= 0 && i !== hooked && towing < 0 ? i : -1;
				if (next !== hooked) {
					hooked = next;
					mark();
					if (hooked >= 0) {
						audio.horn();
						ui.did("hook");
					}
				}
				return;
			}
			if (raft.state(i) !== "moored") return;
			const use = uses.get(i) ?? "bare";
			if (tool === "clear") {
				if (use === "bare" || i === quay) return audio.deny();
				fit(i, "bare");
				census();
				audio.castOff();
				return;
			}
			if (use === "bare") {
				const b = tool && spec(tool);
				if (!b) return audio.deny();
				if (!spend(price(b), x, y)) return ui.talk({ id: SUPPLIER, mood: "sad", label: "Supplier" });
				fit(i, b.id);
				census();
				audio.plant();
				if (b.id !== "grass" && b.id !== "farm" && b.id !== "fish") setTimeout(() => audio.rise(), 200);
				if (b.id === "house") {
					const p = at(i);
					ui.float(`+${houseHolds(i)}`, p.x, p.y - 30, "good");
					ui.bump("residents");
				}
				ui.talk({ id: SUPPLIER, mood: "happy", label: "Supplier" });
				ui.did("build");
				settle();
				return;
			}
			if (use === "house") {
				const mood = moodOf(homes.get(i)?.mood ?? 0.7);
				audio.babble(mood);
				ui.talk({ id: i, mood, label: grumble(mood) });
				ui.did("talk");
				return;
			}
			const crop = crops.get(i);
			if (crop && crop.growth >= 1) return harvest(i);
			if (crop) {
				if (time - crop.watered < WATER_EVERY) return;
				crop.watered = time;
				crop.growth = Math.min(0.999, crop.growth + WATERING);
				audio.water();
				return;
			}
			// A workplace: whoever runs it has a word.
			const owner = owners.get(i);
			if (owner !== undefined && homes.has(owner)) {
				const mood = moodOf(homes.get(owner)?.mood ?? 0.7);
				audio.babble(mood);
				ui.talk({ id: owner, mood, label: grumble(mood) });
			} else audio.ui();
		},
		hover(x: number, y: number) {
			if (hooked >= 0 && raft.pickBerth(x, y, size.width, size.height)) {
				const cost = towCost();
				ui.tip(cost ? `Tow here · ${cost}` : "Tow here", x, y, !mode.creative && credits < cost);
				return true;
			}
			const i = raft.pick(x, y, size.width, size.height);
			const o = i >= 0 ? offer(i) : null;
			ui.tip(o?.label ?? null, x, y, o?.dim);
			return o !== null;
		},
		/** The town's settings, for the town hall. */
		town: () => ({ tax, government, laws: [...laws] }),
		setTax(value: number) {
			tax = Math.min(TAX_MAX, Math.max(0, value));
			dirty = true;
		},
		setGovernment(id: string) {
			government = id;
			dirty = true;
		},
		toggleLaw(id: string) {
			if (!laws.delete(id)) laws.add(id);
			dirty = true;
		},
		camera: follow,
		save: persist,
	};
};

export type Game = ReturnType<typeof createGame>;
