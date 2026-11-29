/** One play session: the raft, what is built on it, the residents who work there and the credits they earn. */
import type * as THREE from "three";
import { KIND } from "@/lab/tessellate/layout";
import type { TessellateScene } from "@/lab/tessellate/scene";
import type { GameAudio } from "./audio";
import { createFollow } from "./follow";
import { type Berth, createRaft } from "./raft";
import { createStructures, DECK, FINISH, type Prism } from "./structures";
import {
	BUILDS,
	type BuildId,
	type BuildSpec,
	DAY_SECONDS,
	HARVEST,
	lookFor,
	type MapSpec,
	type ModeSpec,
	phaseAt,
	SHIFT,
	TOW,
} from "./world";

/** `?slot=name` keeps a separate save, for testing beside a real game. */
const SAVE_KEY = `free-at-sea:save:2${new URLSearchParams(location.search).get("slot") ?? ""}`;
/** One splash of water brings a crop this much closer to ripe. */
const WATERING = 0.18;
const WATER_EVERY = 2.5;
/** Seconds a drone pad takes between harvests. */
const DRONE_EVERY = 2;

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
	berths: Berth[];
	uses: [number, Use][];
	/** Crop growth per farm, by pontoon instance. */
	crops: [number, number][];
}

export const loadSave = (): Save | null => {
	try {
		const save = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") as Save | null;
		return save && Array.isArray(save.berths) && save.berths.length > 0 && Array.isArray(save.uses) ? save : null;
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
	}): void;
	/** Which builds the credits stretch to. */
	prices(costs: Record<BuildId, number>, credits: number | null): void;
	/** A number that floats up from a point on the canvas and fades. */
	float(text: string, x: number, y: number, tone?: "good" | "bad"): void;
	/** A label by the pointer; null hides it. */
	tip(text: string | null, x?: number, y?: number, dim?: boolean): void;
	/** A big word across the sky for a moment. */
	banner(text: string): void;
	/** Nudges a readout when it changes. */
	bump(which: "credits" | "residents"): void;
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

	let credits = save?.credits ?? mode.credits;
	let day = save?.day ?? 1;
	// `?t=0.8` opens at that point in the day, for looking at night.
	let cycle = save?.cycle ?? (Number(new URLSearchParams(location.search).get("t")) || map.opens);
	let won = save?.won ?? false;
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

	const spec = (id: Use) => BUILDS.find((b) => b.id === id);
	const price = (b: BuildSpec) => Math.round(b.cost * mode.prices);
	const count = (id: Use) => [...uses.values()].filter((u) => u === id).length;
	const towCost = () => (mode.creative || count("port") > 0 ? 0 : Math.round(TOW * mode.prices));

	const sow = (i: number, growth: number) => {
		crops.set(i, { growth, watered: -10, rung: growth >= 1 });
		grow.setX(i, growth);
		grow.needsUpdate = true;
	};
	const census = () => {
		residents = 0;
		jobs = 0;
		for (const i of raft.list()) {
			if (raft.state(i) !== "moored") continue;
			const use = uses.get(i) ?? "bare";
			if (use === "house") residents += raft.hasBuilding(i) ? raft.residents(i) : houseHolds(i);
			jobs += spec(use)?.jobs ?? 0;
		}
	};
	const at = (i: number) => raft.screen(i, size.width, size.height);

	/** Fits pontoon `i` out as `use`: its deck, what stands on it, its crop. */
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
		// A house the lab built came with its pontoon.
		if (!(raft.hasBuilding(i) && use === "house")) structures.raise(i, raft.spot(i), prismsFor(use, i), time, instant);
		if (use === "farm") sow(i, growth);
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
		calm: () => map.calm,
		gardens: map.gardens,
		restore: save?.berths,
		onDock: (i) => {
			audio.dock();
			if (raft.hasBuilding(i)) setTimeout(() => audio.rise(), 380);
		},
		onMoored: (i) => {
			const before = residents;
			fit(i, found(i), false, 0.35);
			census();
			if (residents > before) {
				const p = at(i);
				ui.float(`+${residents - before}`, p.x, p.y - 8, "good");
				ui.bump("residents");
			}
			dirty = true;
			settle();
		},
	});
	const follow = createFollow(scene.camera, raft.bounds());

	const savedUses = new Map(save?.uses ?? []);
	const savedCrops = new Map(save?.crops ?? []);
	// A new raft always opens with a home on its first platform, whether or not the lab gave it one.
	raft.list().forEach((i, n) => fit(i, savedUses.get(i) ?? (n === 0 ? "house" : found(i)), true, savedCrops.get(i) ?? 0.7));
	census();

	/** Communications lift every wage; so, a little, does each patch of grass. */
	const bonus = () => {
		const comms = count("comms");
		return 1 + (comms ? 0.25 + 0.1 * (comms - 1) : 0) + Math.min(0.3, 0.02 * count("grass"));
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
		earn(Math.round(HARVEST * mode.wages * bonus()), i);
	};

	const payday = () => {
		if (mode.creative) return;
		const staffed = jobs ? Math.min(1, residents / jobs) : 0;
		const lift = bonus();
		let paid = false;
		for (const [i, use] of uses) {
			const pay = spec(use)?.pay ?? 0;
			if (!pay || raft.state(i) !== "moored") continue;
			const due = (owed.get(i) ?? 0) + pay * mode.wages * staffed * lift;
			const whole = Math.floor(due);
			owed.set(i, due - whole);
			if (whole > 0) {
				earn(whole, i);
				paid = true;
			}
		}
		if (paid) audio.coin();
	};

	/** What a tap at this pontoon would do, as the label says it. */
	const offer = (i: number): { label: string; dim?: boolean } | null => {
		const state = raft.state(i);
		if (state === "adrift") {
			const cost = towCost();
			return { label: cost ? `Moor · ${cost}` : "Moor", dim: !mode.creative && credits < cost };
		}
		if (state !== "moored") return null;
		const use = uses.get(i) ?? "bare";
		if (tool === "clear") return use === "bare" ? null : { label: `Clear ${spec(use)?.label ?? ""}` };
		if (use === "bare") {
			const b = tool && spec(tool);
			if (!b) return { label: "Bare deck", dim: true };
			return { label: mode.creative ? b.label : `${b.label} · ${price(b)}`, dim: !mode.creative && credits < price(b) };
		}
		if (use === "house") return { label: `House · ${raft.hasBuilding(i) ? raft.residents(i) : houseHolds(i)}` };
		const crop = crops.get(i);
		if (crop) {
			if (crop.growth >= 1) return { label: "Harvest" };
			return { label: "Water", dim: time - crop.watered < WATER_EVERY };
		}
		const b = spec(use);
		return b ? { label: b.jobs ? `${b.label} · ${b.jobs} jobs` : b.label } : null;
	};

	const persist = () => {
		const moored = (i: number) => raft.state(i) === "moored";
		const data: Save = {
			map: map.id,
			mode: mode.id,
			compact,
			credits,
			day,
			cycle,
			won,
			berths: raft.berths().filter(([i]) => moored(i)),
			uses: [...uses].filter(([i]) => moored(i)),
			crops: [...crops].map(([i, crop]) => [i, Math.round(crop.growth * 100) / 100]),
		};
		try {
			localStorage.setItem(SAVE_KEY, JSON.stringify(data));
		} catch {}
	};

	let wasNight = lookFor(map, cycle).light.night > 0.5;
	const costs = Object.fromEntries(BUILDS.map((b) => [b.id, price(b)])) as Record<BuildId, number>;

	return {
		/** Advances the game; returns what to hand `scene.frame()`. */
		tick(now: number, dt: number, width: number, height: number) {
			time = now;
			size = { width, height };
			raft.tick(now, 0);
			structures.tick(now);

			cycle += dt / DAY_SECONDS;
			if (cycle >= 1) {
				cycle -= 1;
				day++;
				audio.dawn();
				dirty = true;
			}
			const look = lookFor(map, cycle);
			const night = look.light.night > 0.5;
			if (night && !wasNight) audio.dusk();
			wasNight = night;
			audio.setNight(look.light.night);

			let changed = false;
			for (const [i, crop] of crops) {
				if (crop.growth >= 1) continue;
				crop.growth = Math.min(1, crop.growth + dt / mode.grow);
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

			ui.hud({
				credits: mode.creative ? null : credits,
				residents,
				jobs,
				goal: mode.goal,
				platforms: raft.moored(),
				day,
				phase: phaseAt(cycle),
			});
			ui.prices(costs, mode.creative ? null : credits);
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
			const i = raft.pick(x, y, size.width, size.height);
			if (i < 0) return;
			const state = raft.state(i);
			dirty = true;
			if (state === "adrift") {
				if (spend(towCost(), x, y) && raft.moor(i)) audio.tow();
				return;
			}
			if (state !== "moored") return;
			const use = uses.get(i) ?? "bare";
			if (tool === "clear") {
				// A house the lab built comes with its pontoon and stays.
				if (use === "bare" || (use === "house" && raft.hasBuilding(i))) return audio.deny();
				fit(i, "bare");
				census();
				audio.castOff();
				return;
			}
			if (use === "bare") {
				const b = tool && spec(tool);
				if (!b) return audio.deny();
				if (!spend(price(b), x, y)) return;
				fit(i, b.id);
				census();
				audio.plant();
				if (b.id !== "grass" && b.id !== "farm" && b.id !== "fish") setTimeout(() => audio.rise(), 200);
				if (b.id === "house") {
					const p = at(i);
					ui.float(`+${houseHolds(i)}`, p.x, p.y - 30, "good");
					ui.bump("residents");
				}
				settle();
				return;
			}
			if (use === "house") return audio.hello();
			const crop = crops.get(i);
			if (crop && crop.growth >= 1) return harvest(i);
			if (crop) {
				if (time - crop.watered < WATER_EVERY) return;
				crop.watered = time;
				crop.growth = Math.min(0.999, crop.growth + WATERING);
				audio.water();
				return;
			}
			audio.ui();
		},
		hover(x: number, y: number) {
			const i = raft.pick(x, y, size.width, size.height);
			const o = i >= 0 ? offer(i) : null;
			ui.tip(o?.label ?? null, x, y, o?.dim);
			return o !== null;
		},
		camera: follow,
		save: persist,
	};
};

export type Game = ReturnType<typeof createGame>;
