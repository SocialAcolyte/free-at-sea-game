import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ambienceLevels, createAmbience, LAYERS, mayCall, STILL, type AmbientShot } from "@/game/ambience";
import {
	buried,
	contestCue,
	createAudio,
	cutoffFor,
	drillPitch,
	groundAround,
	HOLD,
	motorMix,
	REEF_HEARD,
	REVERBS,
	SHORE_FELT,
	shoreAround,
	SOUNDS,
	SPACES,
	strokeSound,
	SURF_HEARD,
	surroundLevels,
	VOICES,
	type AudioOptions,
	type ContestMoment,
	type MotorKind,
	type SurroundState,
} from "@/game/audio";
import { FakeContext, type FakeGain, FakeNode, type FakeParam, type FakeSource } from "./fakeAudio";

/** The page, as far as the audio asks anything of it: whether it is hidden, and who is listening for a touch or a key. */
const fakePage = () => {
	const heard = new Map<string, Set<() => void>>();
	return {
		hidden: false,
		addEventListener: (name: string, fn: () => void) => void (heard.get(name) ?? heard.set(name, new Set()).get(name)!).add(fn),
		removeEventListener: (name: string, fn: () => void) => void heard.get(name)?.delete(fn),
		listening: (name: string) => heard.get(name)?.size ?? 0,
		fire: (name: string) => [...(heard.get(name) ?? [])].forEach((fn) => fn()),
	};
};

const reaches = (node: unknown, target: unknown, seen = new Set<unknown>()): boolean => {
	if (node === target) return true;
	if (!(node instanceof FakeNode) || seen.has(node)) return false;
	seen.add(node);
	return node.outputs.some((next) => reaches(next, target, seen));
};
const last = (param: FakeParam) => param.events.at(-1)?.value ?? param.value;

const setup = async (options: AudioOptions = {}) => {
	const ctx = new FakeContext();
	let wall = 0;
	const audio = createAudio({ context: () => ctx as unknown as AudioContext, clock: () => wall, phone: false, ...options });
	await audio.start();
	/** The clock, the context's time and the page's timers run on together. */
	const run = (seconds: number) => {
		wall += seconds;
		ctx.currentTime += seconds;
		vi.advanceTimersByTime(seconds * 1000);
	};
	const master = ctx.gains.find((g) => g.outputs.some((next) => reaches(next, ctx.destination)) && !g.outputs.includes(ctx.limiter))!;
	/** The four buses' last gains, in the order they are made: music, world, ambience, interface. */
	const [music, world, ambience, ui] = ctx.gains.filter((g) => g.outputs.includes(ctx.limiter)) as [FakeGain, FakeGain, FakeGain, FakeGain];
	/** The low-passes over the world and the ambience: the two that lead straight to their buses' levels. */
	const pass = { world: ctx.filters.find((f) => f.outputs.includes(world))!, ambience: ctx.filters.find((f) => f.outputs.some((next) => next instanceof FakeNode && next.outputs.includes(ambience)))! };
	const send = ctx.gains.find((g) => g.outputs.includes(ctx.convolver))!;
	/** The sources made since `mark`, and the gains they play through. */
	const since = (mark: number) => ctx.sources.slice(mark);
	return { ctx, audio, run, master, buses: { music, world, ambience, ui }, pass, send, since };
};

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe("the mix", () => {
	it("is four buses into one limiter, and the limiter into the master", async () => {
		const { ctx, master, buses } = await setup();
		expect(Object.values(buses).every(Boolean)).toBe(true);
		expect(ctx.limiter.outputs).toEqual([master]);
		expect(reaches(master, ctx.destination)).toBe(true);
		// Nothing but the limiter plays into the master: the sea and the rain go by way of the ambience.
		expect(ctx.gains.filter((g) => g.outputs.includes(master))).toEqual([]);
		const loops = ctx.sources.filter((s) => (s as FakeSource & { loop?: boolean }).loop);
		expect(loops.length).toBeGreaterThanOrEqual(2);
		for (const loop of loops) {
			expect(reaches(loop, buses.ambience)).toBe(true);
			expect(reaches(loop, buses.world)).toBe(false);
		}
	});

	it("has a level for the music, the effects and the ambience", async () => {
		const { audio, buses } = await setup();
		audio.setLevel("music", 0.3);
		audio.setLevel("effects", 0.6);
		audio.setLevel("ambience", 0);
		expect(audio.levels()).toEqual({ music: 0.3, effects: 0.6, ambience: 0 });
		expect([last(buses.music.gain), last(buses.world.gain), last(buses.ui.gain), last(buses.ambience.gain)]).toEqual([0.3, 0.6, 0.6, 0]);
		audio.setLevel("music", 7);
		expect(audio.levels().music).toBe(1);
	});

	it("plays the interface's sounds past the place's low-pass, and the world's through it", async () => {
		const { ctx, audio, buses, pass, since } = await setup();
		let mark = ctx.sources.length;
		audio.ui();
		for (const source of since(mark)) {
			expect(reaches(source, buses.ui)).toBe(true);
			expect(reaches(source, pass.world)).toBe(false);
		}
		mark = ctx.sources.length;
		audio.dock();
		expect(since(mark).length).toBeGreaterThan(0);
		for (const source of since(mark)) expect(reaches(source, pass.world)).toBe(true);
	});

	it("ducks the music and the ambience for a moment, and lets them back", async () => {
		const { ctx, audio, run } = await setup();
		const ducks = ctx.gains.filter((g) => g.gain.events.length === 0 && g.outputs.length === 1);
		audio.duck(0.5, 1);
		expect(audio.debug().duck).toBe(0.5);
		const moved = ctx.gains.filter((g) => ducks.includes(g) && g.gain.events.length === 2);
		expect(moved.length).toBe(2);
		expect(moved.map((g) => g.gain.events[0]!.value).sort()).toEqual([0.5, 0.65]);
		for (const g of moved) expect(g.gain.events[1]).toMatchObject({ kind: "target", value: 1, time: 1 });
		// A lesser one while it lasts does not let the music back up.
		audio.duck(0.2, 2);
		expect(audio.debug().duck).toBe(0.5);
		run(2.1);
		expect(audio.debug().duck).toBe(0);
	});

	it("ducks for a shark, a bite, speech, near thunder and the plane", async () => {
		for (const [what, sound] of [
			["fin", (a: Awaited<ReturnType<typeof setup>>["audio"]) => a.fin()],
			["bite", (a) => a.bite()],
			["babble", (a) => a.babble("fine")],
			["thunder", (a) => a.thunder(0.9)],
			["engine", (a) => a.engine(4, 1)],
		] as [string, (a: Awaited<ReturnType<typeof setup>>["audio"]) => void][]) {
			const { audio } = await setup();
			sound(audio);
			expect(audio.debug().duck, what).toBeGreaterThan(0.2);
		}
		const { audio } = await setup();
		audio.thunder(0.3);
		audio.dock();
		expect(audio.debug().duck).toBe(0);
	});
});

describe("the place", () => {
	it("shuts the low-pass and opens the reverb as walls and water come between", async () => {
		const { audio, run, pass, send, ctx } = await setup();
		const seen: Record<string, { cutoff: number; send: number }> = {};
		for (const kind of ["open", "room", "dome", "under"] as const) {
			audio.setSpace({ kind, depth: 0 });
			run(0.3);
			audio.setSpace({ kind, depth: 0 });
			const d = audio.debug();
			seen[kind] = { cutoff: d.cutoff, send: d.send };
			expect(d.space).toBe(kind);
			expect(last(pass.world.frequency)).toBe(d.cutoff);
			expect(last(pass.ambience.frequency)).toBe(d.cutoff);
			expect(last(send.gain)).toBe(d.send);
			if (kind !== "open") expect(d.ring).toBe(kind);
		}
		expect(seen.open).toEqual({ cutoff: 20000, send: 0 });
		expect(seen.room!.cutoff).toBeGreaterThan(2000);
		expect(seen.room!.cutoff).toBeLessThan(3000);
		expect(seen.under!.cutoff).toBe(500);
		expect(seen.room!.send).toBeGreaterThan(0);
		expect(seen.dome!.send).toBeGreaterThan(seen.room!.send);
		expect(ctx.convolver.buffer).not.toBeNull();
	});

	it("is duller the deeper under the water", async () => {
		const { audio } = await setup();
		audio.setSpace({ kind: "under", depth: 0.2 });
		const shallow = audio.debug().cutoff;
		audio.setSpace({ kind: "under", depth: 4 });
		const deep = audio.debug().cutoff;
		expect(shallow).toBeLessThan(500);
		expect(deep).toBeLessThan(shallow * 0.7);
		expect(cutoffFor({ kind: "under", depth: 100 })).toBe(180);
	});

	it("rings for as long as the place is big: a steel room, a glass dome, the dark water", async () => {
		const { audio, run, ctx } = await setup();
		for (const kind of ["room", "dome", "under"] as const) {
			audio.setSpace({ kind });
			// The send is shut while one ring is changed for another.
			expect(last(ctx.gains.find((g) => g.outputs.includes(ctx.convolver))!.gain)).toBe(0);
			run(0.2);
			audio.setSpace({ kind });
			expect((ctx.convolver.buffer as { duration: number }).duration).toBeCloseTo(REVERBS[kind].seconds, 2);
		}
		expect([REVERBS.room.seconds, REVERBS.dome.seconds, REVERBS.under.seconds]).toEqual([0.4, 1.2, 2.5]);
		expect(SPACES.open.send).toBe(0);
	});

	it("hears the rain as a hiss in the open, a drumming under a roof, and not at all under water", async () => {
		const { audio } = await setup();
		audio.setRain(1);
		expect(audio.debug().beds).toMatchObject({ hiss: 0.05, drum: 0 });
		audio.setSpace({ kind: "room" });
		expect(audio.debug().beds.hiss).toBe(0);
		expect(audio.debug().beds.drum).toBeGreaterThan(0.05);
		audio.setSpace({ kind: "under", depth: 1 });
		expect(audio.debug().beds).toMatchObject({ hiss: 0, drum: 0 });
		// And the sea itself is further off indoors.
		const under = audio.debug().beds.sea;
		audio.setSpace({ kind: "open" });
		expect(audio.debug().beds.sea).toBeGreaterThan(under);
	});
});

describe("a sound made somewhere", () => {
	it("is given a place: plain left and right, falling off from two units to forty", async () => {
		const { ctx, audio, buses, since } = await setup();
		audio.setListener({ x: 1, y: 2, z: 3 }, { x: 0, y: 0, z: -1 });
		expect(["positionX", "positionY", "positionZ", "forwardZ", "upY"].map((name) => last(ctx.listener[name]!))).toEqual([1, 2, 3, -1, 1]);
		const mark = ctx.sources.length;
		audio.work();
		expect(ctx.panners.length).toBe(0);
		audio.castOff({ x: 4, y: 2, z: 3 });
		expect(ctx.panners.length).toBe(1);
		const pan = ctx.panners[0]!;
		expect(pan).toMatchObject({ panningModel: "equalpower", distanceModel: "inverse", refDistance: 4, rolloffFactor: 1 });
		expect([pan.positionX.value, pan.positionY.value, pan.positionZ.value]).toEqual([4, 2, 3]);
		expect(reaches(pan, buses.world)).toBe(true);
		expect(since(mark).some((s) => reaches(s, pan))).toBe(true);
		audio.plunge(1, { x: 1, y: 2, z: 9 });
		expect(ctx.panners[1]).toMatchObject({ refDistance: 2, maxDistance: 40 });
	});

	it("is not played from further off than it carries, and the interface's are never placed", async () => {
		const { ctx, audio, run } = await setup();
		audio.setListener({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
		const mark = ctx.sources.length;
		audio.plunge(1, { x: 41, y: 0, z: 0 });
		expect(ctx.sources.length).toBe(mark);
		run(0.1);
		audio.plunge(1, { x: 39, y: 0, z: 0 });
		expect(ctx.sources.length).toBeGreaterThan(mark);
		// A whale carries much further than a splash.
		audio.whale({ x: 150, y: 0, z: 0 });
		expect(ctx.panners.length).toBe(2);
		expect(Object.entries(SOUNDS).filter(([, sound]) => sound.bus === "ui" && sound.ref !== undefined)).toEqual([]);
	});

	it("is head-shaped only when asked for, and never on a phone", async () => {
		const desk = await setup({ hrtf: true });
		desk.audio.dock({ x: 1, y: 0, z: 0 });
		expect(desk.ctx.panners[0]!.panningModel).toBe("HRTF");
		const phone = await setup({ hrtf: true, phone: true });
		phone.audio.dock({ x: 1, y: 0, z: 0 });
		expect(phone.ctx.panners[0]!.panningModel).toBe("equalpower");
		phone.audio.setHrtf(true);
		expect(phone.audio.debug().hrtf).toBe(false);
	});

	it("comes from a compass bearing for thunder, and follows the plane", async () => {
		const { ctx, audio, run } = await setup();
		audio.setListener({ x: 10, y: 1, z: 10 }, { x: 0, y: 0, z: -1 });
		audio.thunder(0.8, 0);
		expect(ctx.panners[0]!.positionX.value).toBe(12);
		expect(ctx.panners[0]!.positionZ.value).toBe(10);
		run(1);
		audio.engine(4, 1, { x: 0, y: 5, z: 0 });
		audio.planeAt({ x: 7, y: 5, z: 1 });
		expect(last(ctx.panners[1]!.positionX)).toBe(7);
	});

	it("gives each other boat near by a motor of its own, bent in pitch as it comes and goes", async () => {
		const { ctx, audio, run } = await setup();
		audio.setListener({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
		const far = (x: number) => [{ id: "a", x, y: 0, z: 0, level: 0.8, kind: "tug" as const }];
		audio.boats([...far(20), { id: "b", x: 100, y: 0, z: 0, level: 1, kind: "tug" as const }, { id: "c", x: 3, y: 0, z: 0, level: 0, kind: "skiff" as const }]);
		expect(audio.debug().motors).toBe(1);
		// Its two notes, its whine and its noise: the throb's wobble drives a gain, not the sound.
		const oscs = ctx.sources.filter((s) => reaches(s, ctx.panners[0]));
		expect(oscs.length).toBe(4);
		run(0.1);
		audio.boats(far(19.6));
		const coming = last(oscs[0]!.detune);
		expect(coming).toBeGreaterThan(0);
		expect(coming).toBeLessThanOrEqual(100);
		run(0.1);
		audio.boats(far(20));
		expect(last(oscs[0]!.detune)).toBeLessThan(0);
		// Gone: it fades, and is let go.
		run(0.1);
		audio.boats([]);
		run(2);
		audio.boats([]);
		expect(audio.debug().motors).toBe(0);
		for (const osc of oscs) expect(osc.stopAt).toBeDefined();
	});
});

describe("motors", () => {
	const KINDS: MotorKind[] = ["tug", "skiff", "sub", "electric", "prop", "turbo", "jet", "jets", "fan", "cushion", "airship"];
	const loudness = (kind: MotorKind, level = 1) => {
		const m = motorMix(kind, level);
		return m.body + m.roar + m.hiss + m.whine;
	};

	it("are silent when off, climb in pitch as they work, and are never loud", () => {
		for (const kind of KINDS) {
			expect(loudness(kind, 0)).toBe(0);
			expect(motorMix(kind, 1).pitch).toBeGreaterThan(motorMix(kind, 0.2).pitch);
			expect(loudness(kind, 1)).toBeGreaterThan(0.01);
			expect(loudness(kind, 1)).toBeLessThan(0.13);
		}
		expect(motorMix("tug", 2)).toEqual(motorMix("tug", 1));
	});

	it("roar for jets, the Lun's eight loudest; hiss under a hovercraft's skirt; whine in a turbine; throb in a radial; the airship soft", () => {
		expect(motorMix("jet", 1).roar).toBeGreaterThan(motorMix("jet", 1).body);
		expect(loudness("jets")).toBeGreaterThan(loudness("jet"));
		expect(loudness("jets")).toBe(Math.max(...KINDS.map((kind) => loudness(kind))));
		for (const kind of ["fan", "cushion"] as const) expect(motorMix(kind, 0.5).hiss).toBeGreaterThan(0);
		for (const kind of ["tug", "prop", "airship"] as const) expect(motorMix(kind, 1).hiss).toBe(0);
		expect(motorMix("turbo", 1).whineHz).toBeGreaterThan(1000);
		expect(motorMix("cushion", 1).whine).toBeGreaterThan(0);
		expect(motorMix("prop", 0.5).depth).toBeGreaterThan(0.2);
		expect(motorMix("prop", 1).beat).toBeGreaterThan(motorMix("prop", 0).beat);
		expect(loudness("airship")).toBeLessThan(loudness("prop"));
		expect(motorMix("airship", 1).cutoff).toBeLessThan(500);
	});

	it("are made once and set as the colonist changes craft", async () => {
		const { ctx, audio, run } = await setup();
		const made = ctx.sources.length;
		audio.motor(0.5, "turbo");
		const mine = ctx.sources.slice(made);
		expect(mine.length).toBe(5);
		run(0.1);
		audio.motor(0.8, "jets");
		audio.motor(0, null);
		expect(ctx.sources.length).toBe(made + 5);
		expect(mine[0]!.type).toBe("sawtooth");
	});
});

describe("games", () => {
	const at = (over: Partial<ContestMoment> = {}): ContestMoment => ({ count: null, running: false, marks: 0, result: null, ...over });

	it("beeps each of the last seconds of the count, sounds the horn at the off, and chimes each mark", () => {
		const heard: (string | null)[] = [];
		let was: ContestMoment | null = null;
		for (const now of [at({ count: 3 }), at({ count: 2.6 }), at({ count: 1.99 }), at({ count: 0.5 }), at({ running: true }), at({ running: true }), at({ running: true, marks: 1 })]) {
			heard.push(contestCue(was, now));
			was = now;
		}
		expect(heard).toEqual(["tick", null, "tick", "tick", "go", null, "mark"]);
		// A long count is beeped only near its end.
		expect(contestCue(null, at({ count: 9 }))).toBeNull();
	});

	it("stings once at the end, won or lost, and says nothing for a game joined under way", () => {
		expect(contestCue(at({ running: true }), at({ result: "win" }))).toBe("win");
		expect(contestCue(at({ result: "win" }), at({ result: "win" }))).toBeNull();
		expect(contestCue(at({ running: true }), at({ result: "lose" }))).toBe("lose");
		expect(contestCue(null, at({ running: true }))).toBeNull();
		expect(contestCue(at(), at({ running: true }))).toBeNull();
	});

	it("are heard through the interface, once per change", async () => {
		const { audio, run } = await setup();
		expect(audio.contest("match", at({ count: 3 }))).toBe("tick");
		run(0.5);
		expect(audio.contest("match", at({ count: 2.5 }))).toBeNull();
		run(2.5);
		expect(audio.contest("match", at({ running: true }))).toBe("go");
		expect(audio.contest("race", at({ count: 1 }))).toBe("tick");
		run(1);
		audio.contest("match", at({ result: "lose" }));
		const counts = audio.debug().counts;
		expect([counts.tick, counts.go, counts.beaten]).toEqual([2, 1, 1]);
	});
});

describe("flying, fighting and freight", () => {
	it("has a sound for each, placed where it is made, and a cargo paid for is a knock and the till", async () => {
		const { ctx, audio, run } = await setup();
		const here = { x: 1, y: 0, z: 1 };
		const panners = ctx.panners.length;
		for (const play of [() => audio.unstick(0.8, here), () => audio.touchdown(1, here), () => audio.scoop(here), () => audio.release(1, here, 1.2), () => audio.cannon(here), () => audio.flareShot(here), () => audio.capsize(here)]) {
			expect(play()).toBe(true);
			run(0.05);
		}
		expect(ctx.panners.length).toBe(panners + 7);
		for (const kind of ["jet", "bomb", "flare"] as const) {
			expect(audio.soaked(kind)).toBe(true);
			run(0.5);
		}
		audio.cargo("paid", 3, here);
		const counts = audio.debug().counts;
		expect([counts.crates, counts.paid, counts.soaked]).toEqual([1, 1, 3]);
		for (const name of ["unstick", "touchdown", "scoop", "release", "cannon", "flareShot", "soaked", "capsize", "crates"]) expect(SOUNDS[name]).toBeDefined();
	});

	it("keeps to a phone's voices when a fight is loud", async () => {
		const { audio, run } = await setup({ phone: true });
		for (let n = 0; n < 40; n++) {
			audio.cannon({ x: 0, y: 0, z: 1 });
			audio.flareShot({ x: 0, y: 0, z: 1 });
			audio.scoop({ x: 0, y: 0, z: 1 });
			run(0.6);
			expect(audio.debug().voices).toBeLessThanOrEqual(VOICES.phone);
		}
	});
});

describe("variation", () => {
	it("lets a sound's pitch wander three percent and its level fall fifteen, and no more", async () => {
		const { ctx, audio, run } = await setup();
		const pitches = new Set<number>();
		const peaks = new Set<number>();
		for (let n = 0; n < 60; n++) {
			const mark = ctx.sources.length;
			const gains = ctx.gains.length;
			audio.castOff();
			pitches.add(ctx.sources[mark]!.frequency.events[0]!.value / 300);
			peaks.add(ctx.gains[gains + 1]!.gain.events[1]!.value / 0.14);
			run(1);
		}
		expect(pitches.size).toBeGreaterThan(30);
		expect(Math.min(...pitches)).toBeGreaterThanOrEqual(0.97);
		expect(Math.max(...pitches)).toBeLessThanOrEqual(1.03);
		expect(Math.max(...pitches) - Math.min(...pitches)).toBeGreaterThan(0.03);
		expect(Math.min(...peaks)).toBeGreaterThanOrEqual(0.85 - 1e-9);
		expect(Math.max(...peaks)).toBeLessThanOrEqual(1);
	});

	it("plays the shark's cue and its fin the same every time", async () => {
		const { ctx, audio, run } = await setup();
		for (const sound of ["cue", "fin"] as const) {
			const heard = new Set<string>();
			for (let n = 0; n < 12; n++) {
				const mark = ctx.sources.length;
				audio[sound]();
				heard.add(JSON.stringify(ctx.sources.slice(mark).map((s) => s.frequency.events.map((e) => e.value))));
				run(3);
			}
			expect(heard.size, sound).toBe(1);
		}
		expect([SOUNDS.cue!.spread, SOUNDS.fin!.spread]).toEqual([0, 0]);
	});

	it("takes three forms of a part put down, and of a stroke of work, in turn", async () => {
		const { ctx, audio, run } = await setup({ random: () => 0.5 });
		for (const sound of ["plant", "work"] as const) {
			const forms: string[] = [];
			for (let n = 0; n < 6; n++) {
				const mark = ctx.sources.length;
				audio[sound]();
				forms.push(JSON.stringify(ctx.sources.slice(mark).map((s) => s.frequency.events[0]?.value)));
				run(1);
			}
			expect(new Set(forms).size, sound).toBe(3);
			expect(forms.slice(3), sound).toEqual(forms.slice(0, 3));
		}
	});
});

describe("how much sounds at once", () => {
	it("will not play the same sound again too soon", async () => {
		const { audio, run } = await setup();
		for (const [name, gap] of [
			["deny", 0.15],
			["ui", 0.06],
			["plant", 0.05],
			["splash", 0.08],
		] as const) {
			expect(SOUNDS[name]!.gap).toBe(gap);
			run(1);
			audio[name]();
			run(gap - 0.01);
			audio[name]();
			expect(audio.debug().counts[name], name).toBe(1);
			run(0.02);
			audio[name]();
			expect(audio.debug().counts[name], name).toBe(2);
		}
		expect(audio.debug().last).toBe("splash");
	});

	it("keeps to twenty-four voices, and twelve on a phone", async () => {
		for (const [phone, cap] of [
			[false, VOICES.desktop],
			[true, VOICES.phone],
		] as const) {
			const { audio, run } = await setup({ phone });
			expect(audio.debug().cap).toBe(cap);
			for (let n = 0; n < cap + 9; n++) {
				audio.engine(30, 0.2);
				run(0.03);
			}
			expect(audio.debug().voices).toBe(cap);
			expect(audio.debug().dropped).toBe(9);
			// When they have died away they are let go.
			run(31);
			expect(audio.debug().voices).toBe(0);
		}
		expect([VOICES.desktop, VOICES.phone]).toEqual([24, 12]);
	});

	it("drops the least of what is sounding first, and never a shark, a bite, a gasp or the cue", async () => {
		const { ctx, audio, run } = await setup({ phone: true });
		for (const name of ["fin", "bite", "gasp", "cue"]) expect(SOUNDS[name]!.priority, name).toBe(3);
		expect(Math.max(...Object.values(SOUNDS).map((sound) => sound.priority ?? 1))).toBe(3);
		// Full of the plane's engine (which matters): a footstep is not played, and takes nothing's place.
		for (let n = 0; n < VOICES.phone; n++) {
			audio.engine(30, 0.2);
			run(0.03);
		}
		expect(audio.debug().voices).toBe(VOICES.phone);
		let mark = ctx.sources.length;
		audio.step("plank", 0.5);
		expect(ctx.sources.length).toBe(mark);
		expect(audio.debug().voices).toBe(VOICES.phone);
		// The cue is, and the oldest engine is cut short for it.
		mark = ctx.sources.length;
		const outs = ctx.gains.length;
		audio.cue();
		expect(ctx.sources.length).toBeGreaterThan(mark);
		expect(audio.debug().voices).toBe(VOICES.phone);
		expect(ctx.gains.slice(0, outs).filter((g) => g.gain.events.some((e) => e.kind === "target" && e.value === 0 && e.asked === ctx.currentTime)).length).toBe(1);
	});

	it("counts what is played whether or not it can be heard", () => {
		const audio = createAudio({ clock: () => 0, context: () => new FakeContext() as unknown as AudioContext });
		audio.deny();
		expect(audio.debug()).toMatchObject({ state: "none", counts: { deny: 1 }, last: "deny", voices: 0 });
	});
});

describe("the body", () => {
	it("has a footfall for each surface, each its own", async () => {
		const { ctx, audio, run } = await setup({ random: () => 0.5 });
		const made: Record<string, string> = {};
		for (const surface of ["plank", "steel", "sand", "wet"] as const) {
			const mark = ctx.sources.length;
			audio.step(surface, 0.5);
			made[surface] = JSON.stringify(ctx.sources.slice(mark).map((s) => [s.type, Math.round(s.frequency.events[0]?.value ?? 0)]));
			expect(ctx.sources.length, surface).toBeGreaterThan(mark);
			run(0.4);
			// Left and right feet land a little differently; two more make it the same foot again.
			audio.step(surface, 0.5);
			run(0.4);
		}
		expect(new Set(Object.values(made)).size).toBe(4);
		expect(audio.debug().counts.step).toBe(8);
		// Not a drum roll: a second footfall inside an eighth of a second is not played.
		audio.step("plank");
		audio.step("plank");
		expect(audio.debug().counts.step).toBe(9);
	});

	it("has a stroke, bubbles, a rung and a landing", async () => {
		const { ctx, audio, run } = await setup();
		for (const sound of [() => audio.stroke(false), () => audio.stroke(true), () => audio.bubbles(4), () => audio.rung(), () => audio.land(0.5)]) {
			const mark = ctx.sources.length;
			run(1);
			sound();
			expect(ctx.sources.length).toBeGreaterThan(mark);
		}
		expect(audio.debug().counts).toMatchObject({ stroke: 2, bubbles: 1, rung: 1, land: 1 });
	});
});

describe("staying alive", () => {
	it("stops the context when the sound is turned off, and starts it again", async () => {
		const { ctx, audio, run, master } = await setup();
		audio.setMuted(true);
		expect(last(master.gain)).toBe(0);
		// Not until it has faded.
		expect(ctx.state).toBe("running");
		run(0.5);
		expect(ctx.state).toBe("suspended");
		const mark = ctx.sources.length;
		audio.dock();
		expect(ctx.sources.length).toBe(mark);
		audio.setMuted(false);
		expect(ctx.state).toBe("running");
		expect(last(master.gain)).toBe(0.9);
	});

	it("waits for the next touch or key when the browser stops it unasked", async () => {
		const page = fakePage();
		vi.stubGlobal("document", page);
		const { ctx } = await setup();
		expect(page.listening("pointerdown")).toBe(0);
		ctx.interrupt("interrupted");
		expect([page.listening("pointerdown"), page.listening("keydown")]).toEqual([1, 1]);
		// Told twice, it still listens once.
		ctx.onstatechange?.();
		expect(page.listening("pointerdown")).toBe(1);
		page.fire("keydown");
		expect(ctx.state).toBe("running");
		expect([page.listening("pointerdown"), page.listening("keydown")]).toEqual([0, 0]);
	});

	it("does not wake a context the player has turned off, or a page that is hidden", async () => {
		const page = fakePage();
		vi.stubGlobal("document", page);
		const { ctx, audio, run } = await setup();
		audio.setMuted(true);
		run(0.5);
		expect(page.listening("pointerdown")).toBe(0);
		audio.setMuted(false);
		page.hidden = true;
		page.fire("visibilitychange");
		expect(ctx.state).toBe("suspended");
		expect(page.listening("pointerdown")).toBe(0);
		page.hidden = false;
		page.fire("visibilitychange");
		expect(ctx.state).toBe("running");
	});

	it("hushes the world under the Menu, keeps the music further off, and still clicks", async () => {
		const { ctx, audio, buses } = await setup();
		audio.setLevel("music", 0.8);
		audio.setPaused(true);
		expect(audio.debug().paused).toBe(true);
		expect([last(buses.world.gain), last(buses.ambience.gain), last(buses.ui.gain)]).toEqual([0, 0, 1]);
		expect(last(buses.music.gain)).toBeCloseTo(0.36);
		const mark = ctx.sources.length;
		audio.ui();
		expect(ctx.sources.length).toBeGreaterThan(mark);
		const events = buses.world.gain.events.length;
		audio.setPaused(true);
		expect(buses.world.gain.events.length).toBe(events);
		audio.setPaused(false);
		expect([last(buses.world.gain), last(buses.ambience.gain), last(buses.music.gain)]).toEqual([1, 1, 0.8]);
	});
});

describe("what a test can ask", () => {
	it("says the state, the mood, the place, the beds, the ducking, the voices and the counts", async () => {
		const { audio } = await setup();
		audio.setMood("storm", 0.7);
		audio.setDanger(0.6);
		audio.setSpace({ kind: "dome" });
		audio.plant();
		const d = audio.debug();
		expect(d).toMatchObject({ state: "running", mood: "storm", space: "dome", danger: 0.6, duck: 0, voices: 1, last: "plant", counts: { plant: 1 } });
		for (const key of ["state", "mood", "space", "cutoff", "send", "beds", "duck", "voices", "counts", "last"]) expect(d, key).toHaveProperty(key);
		expect(Object.keys(d.beds)).toEqual(expect.arrayContaining(["sea", "hiss", "drum", ...LAYERS]));
		expect(audio.music()).toMatchObject({ mood: "storm", danger: 0.6 });
	});

	it("names the nodes a recording is taken from, once it has started", async () => {
		expect(createAudio({ context: () => new FakeContext() as unknown as AudioContext }).taps()).toBeNull();
		const { audio, buses, ctx } = await setup();
		const taps = audio.taps()!;
		expect(taps.music).toEqual([buses.music]);
		expect(taps.effects).toEqual([buses.world, buses.ui]);
		expect(taps.sea.length).toBe(1);
		expect(taps.rain.length).toBe(2);
		for (const node of [...taps.sea, ...taps.rain]) expect(reaches(node, buses.ambience)).toBe(true);
		expect(reaches(taps.sea[0], ctx.destination)).toBe(true);
	});

	it("plays a level gained, a village, a pearl and the win on the music's beat", async () => {
		const { ctx, audio, run } = await setup();
		run(1);
		audio.levelUp();
		audio.village();
		audio.pickup("pearl");
		audio.win();
		expect(audio.music()).toMatchObject({ stingers: 4, stinger: { kind: "win" } });
		expect(audio.debug().counts).toMatchObject({ levelUp: 1, village: 1, pearl: 1, pickup: 1, win: 1 });
		expect(audio.music()!.stinger!.at).toBeGreaterThan(ctx.currentTime);
	});
});

describe("the air of a place", () => {
	const day = { ...STILL, tropics: true };

	it("is still on a calm day in the open, and has the weight of the water under it", () => {
		expect(ambienceLevels(STILL, "open")).toEqual({ wind: 0, whistle: 0, rumble: 0, chirps: 0, murmur: 0, fire: 0, wash: 0 });
		expect(ambienceLevels({ ...STILL, under: 0 }, "under").rumble).toBeGreaterThan(0.5);
		expect(ambienceLevels({ ...STILL, under: 1 }, "under").rumble).toBe(1);
		expect(ambienceLevels(STILL, "dome").rumble).toBeGreaterThan(ambienceLevels(STILL, "room").rumble);
	});

	it("blows in the open, less indoors, and not at all under water; whistles only in the cold", () => {
		const windy = { ...STILL, wind: 0.8 };
		expect(ambienceLevels(windy, "open").wind).toBe(0.8);
		expect(ambienceLevels(windy, "room").wind).toBeLessThan(0.25);
		expect(ambienceLevels(windy, "under").wind).toBe(0);
		expect(ambienceLevels(windy, "open").whistle).toBe(0);
		expect(ambienceLevels({ ...windy, cold: true }, "open").whistle).toBeGreaterThan(0.5);
	});

	it("chirps ashore at night in the warm, murmurs with the town by day, and burns near a flame", () => {
		const shore = { ...day, ashore: true, night: 1 };
		expect(ambienceLevels(shore, "open").chirps).toBe(1);
		expect(ambienceLevels({ ...shore, night: 0.2 }, "open").chirps).toBe(0);
		expect(ambienceLevels({ ...shore, cold: true }, "open").chirps).toBe(0);
		expect(ambienceLevels({ ...shore, ashore: false }, "open").chirps).toBe(0);
		expect(ambienceLevels({ ...STILL, residents: 80 }, "open").murmur).toBe(0.5);
		expect(ambienceLevels({ ...STILL, residents: 80, night: 1 }, "open").murmur).toBeLessThan(0.2);
		expect(ambienceLevels({ ...STILL, residents: 4000 }, "open").murmur).toBe(1);
		expect(ambienceLevels({ ...STILL, fire: 0.7 }, "open").fire).toBe(0.7);
		expect(ambienceLevels({ ...STILL, fire: 0.7 }, "under").fire).toBe(0);
		expect(mayCall(day, "open")).toEqual({ gull: true, creak: false });
		expect(mayCall({ ...day, night: 0.8 }, "open").gull).toBe(false);
		expect(mayCall({ ...day, storm: true }, "open").gull).toBe(false);
		expect(mayCall(day, "room").gull).toBe(false);
		expect(mayCall({ ...STILL, cold: true }, "under").creak).toBe(true);
	});

	it("makes each layer only when it is first wanted, and turns it down again", () => {
		const ctx = new FakeContext();
		const out = new FakeNode(ctx);
		const buffer = ctx.createBuffer(1, 8) as unknown as AudioBuffer;
		const air = createAmbience(ctx as unknown as AudioContext, out as unknown as AudioNode, { white: buffer, brown: buffer }, () => {});
		air.update(STILL, "open", 0.016);
		expect(air.debug().made).toEqual([]);
		expect(ctx.sources.length).toBe(0);
		air.update({ ...STILL, wind: 0.9, wash: 0.5 }, "open", 0.016);
		expect(air.debug().made).toEqual(["wind", "wash"]);
		const levels = ctx.gains.filter((g) => g.outputs.includes(out));
		expect(levels.length).toBe(2);
		for (const level of levels) {
			expect(last(level.gain)).toBeGreaterThan(0);
			// Quiet enough to live with.
			expect(last(level.gain)).toBeLessThan(0.12);
		}
		air.update(STILL, "open", 0.016);
		for (const level of levels) expect(last(level.gain)).toBe(0);
		expect(air.debug().made).toEqual(["wind", "wash"]);
		air.dispose();
		for (const source of ctx.sources) expect(source.stopAt).toBeDefined();
	});

	it("has gulls by day in the tropics, ice in the cold and a fire that spits, none of them often", () => {
		const ctx = new FakeContext();
		const buffer = ctx.createBuffer(1, 8) as unknown as AudioBuffer;
		const run = (state: typeof STILL, seconds: number) => {
			const heard: Record<AmbientShot, number> = { gull: 0, creak: 0, crackle: 0 };
			const air = createAmbience(ctx as unknown as AudioContext, new FakeNode(ctx) as unknown as AudioNode, { white: buffer, brown: buffer }, (name, bearing, far, level) => {
				heard[name]++;
				expect(bearing).toBeGreaterThanOrEqual(0);
				expect(far).toBeGreaterThan(0);
				expect(level).toBeGreaterThan(0);
				expect(level).toBeLessThanOrEqual(1);
			});
			for (let t = 0; t < seconds; t += 0.05) air.update(state, "open", 0.05);
			return heard;
		};
		const tropics = run(day, 600);
		expect(tropics.gull).toBeGreaterThanOrEqual(10);
		expect(tropics.gull).toBeLessThanOrEqual(45);
		expect([tropics.creak, tropics.crackle]).toEqual([0, 0]);
		const arctic = run({ ...STILL, cold: true }, 600);
		expect(arctic.gull).toBe(0);
		expect(arctic.creak).toBeGreaterThanOrEqual(8);
		expect(arctic.creak).toBeLessThanOrEqual(40);
		const fire = run({ ...STILL, fire: 1 }, 60);
		expect(fire.crackle).toBeGreaterThan(40);
		expect(fire.crackle).toBeLessThan(260);
	});

	it("is asked for by the game through the audio, and its single sounds are placed about the ear", async () => {
		const { ctx, audio, run } = await setup({ random: () => 0.01 });
		audio.setListener({ x: 5, y: 1, z: 5 }, { x: 0, y: 0, z: -1 });
		audio.setAmbience({ tropics: true, wind: 0.5, fire: 1 });
		for (let n = 0; n < 200; n++) {
			run(0.05);
			audio.setSpace({ kind: "open" });
		}
		const d = audio.debug();
		expect(d.beds).toMatchObject({ wind: 0.5, fire: 1, rumble: 0 });
		expect(d.layers).toEqual(expect.arrayContaining(["wind", "fire"]));
		expect(d.counts.gull).toBeGreaterThanOrEqual(1);
		expect(d.counts.crackle).toBeGreaterThan(3);
		expect(ctx.panners.length).toBeGreaterThanOrEqual(d.counts.gull! + d.counts.crackle!);
		expect(ctx.panners.every((pan) => Math.hypot(pan.positionX.value - 5, pan.positionZ.value - 5) < 30)).toBe(true);
	});
});

describe("digging, draining and drilling", () => {
	const LAYERS_DUG = ["sand", "clay", "stone", "ore"] as const;
	const TOOLS = ["shovel", "pick", "drill", "dredge"] as const;
	/** The highest band any noise made since `mark` is put through: where a stroke's grit and hiss sit. */
	const brightest = (ctx: FakeContext, mark: number) => Math.max(0, ...ctx.filters.slice(mark).map((f) => f.frequency.value));

	it("has a stroke for each layer and each tool, counted and named, and bedrock's ring off any of them", async () => {
		const { audio, run } = await setup();
		for (const layer of LAYERS_DUG)
			for (const tool of TOOLS) {
				expect(audio.workStroke(layer, tool), `${layer} ${tool}`).toBe(true);
				expect(audio.debug().last).toBe(strokeSound(layer, tool));
				run(0.2);
			}
		const counts = audio.debug().counts;
		// The drill's bit in every layer; each of the other three tools in each layer under the layer's own name.
		expect([counts.digSand, counts.digClay, counts.digStone, counts.digOre, counts.drillBit]).toEqual([3, 3, 3, 3, 4]);
		for (const tool of TOOLS) {
			audio.workStroke("bedrock", tool);
			run(0.4);
		}
		expect(audio.debug().counts.bedrock).toBe(4);
		expect(audio.debug().last).toBe("bedrock");
		for (const name of ["digSand", "digClay", "digStone", "digOre", "drillBit", "glug"]) expect(SOUNDS[name], name).toBeDefined();
	});

	it("will not stroke the same layer again too soon, and every stroke is played in the world, through the place", async () => {
		const { ctx, audio, run, pass, buses } = await setup();
		audio.workStroke("sand", "shovel");
		run(0.05);
		expect(audio.workStroke("sand", "shovel")).toBe(false);
		run(0.1);
		expect(audio.workStroke("sand", "shovel")).toBe(true);
		const mark = ctx.sources.length;
		audio.workStroke("ore", "pick", undefined, { x: 1, y: 0, z: 0 });
		expect(ctx.sources.length).toBeGreaterThan(mark);
		for (const source of ctx.sources.slice(mark)) {
			expect(reaches(source, pass.world)).toBe(true);
			expect(reaches(source, buses.ui)).toBe(false);
		}
	});

	it("is a soft hiss and thump in sand, duller in clay, a clink in stone and a ring in the ore rock", async () => {
		const { ctx, audio, run } = await setup({ random: () => 0.5 });
		const made: Record<string, { sources: FakeSource[]; bright: number }> = {};
		for (const layer of LAYERS_DUG) {
			const mark = ctx.sources.length;
			const filters = ctx.filters.length;
			audio.workStroke(layer, layer === "sand" || layer === "clay" ? "shovel" : "pick");
			made[layer] = { sources: ctx.sources.slice(mark), bright: brightest(ctx, filters) };
			run(1);
		}
		const pitches = (layer: string) => made[layer]!.sources.map((s) => s.frequency.events[0]?.value ?? 0).filter((f) => f > 0);
		const tail = (layer: string) => Math.max(...made[layer]!.sources.map((s) => s.stopAt! - s.startAt!));
		// The sand's thump is low and its hiss high; the clay's thud lower still and nothing so bright about it.
		expect(Math.min(...pitches("sand"))).toBeLessThan(120);
		expect(Math.min(...pitches("clay"))).toBeLessThan(Math.min(...pitches("sand")));
		expect(made.clay!.bright).toBeLessThan(made.sand!.bright);
		// The pick's clink, higher on the ore, and the ore's ring left sounding after the stone's has gone.
		expect(Math.max(...pitches("stone"))).toBeGreaterThan(1500);
		expect(Math.max(...pitches("ore"))).toBeGreaterThan(Math.max(...pitches("stone")));
		expect(tail("ore")).toBeGreaterThan(tail("stone") + 0.2);
	});

	it("drills with a whine that drops in pitch the harder the ground", async () => {
		expect(drillPitch(0)).toBeGreaterThan(drillPitch(0.35));
		expect(drillPitch(0.35)).toBeGreaterThan(drillPitch(1));
		expect(drillPitch(7)).toBe(drillPitch(1));
		const { ctx, audio, run } = await setup({ random: () => 0.5 });
		const whines: number[] = [];
		for (const layer of LAYERS_DUG) {
			const mark = ctx.sources.length;
			audio.workStroke(layer, "drill");
			whines.push(ctx.sources[mark]!.frequency.events[0]!.value);
			run(0.5);
		}
		expect(whines).toEqual([drillPitch(0), drillPitch(0.35), drillPitch(0.75), drillPitch(1)]);
		// And a stroke told how hard its ground is goes by that, not by the layer's own.
		const mark = ctx.sources.length;
		audio.workStroke("sand", "drill", 1);
		expect(ctx.sources[mark]!.frequency.events[0]!.value).toBe(drillPitch(1));
	});

	it("is muffled under the water: the place's low-pass, and no thin grit or hiss on top", async () => {
		const { ctx, audio, run } = await setup({ random: () => 0.9 });
		let mark = ctx.filters.length;
		audio.workStroke("stone", "pick");
		const dry = brightest(ctx, mark);
		run(1);
		audio.setSpace({ kind: "under", depth: 1 });
		expect(audio.debug().cutoff).toBeLessThan(500);
		mark = ctx.filters.length;
		audio.workStroke("stone", "pick");
		const wet = brightest(ctx, mark);
		expect(dry).toBeGreaterThan(4000);
		expect(wet).toBeLessThan(3000);
		// The same down a flooded shaft.
		run(1);
		audio.setSpace({ kind: "cave", depth: 1, wet: true });
		mark = ctx.filters.length;
		audio.workStroke("sand", "shovel");
		expect(brightest(ctx, mark)).toBeLessThan(2000);
	});

	it("is a little different every stroke, so that a run of them is never one sound", async () => {
		const { ctx, audio, run } = await setup();
		for (const layer of LAYERS_DUG) {
			const heard = new Set<string>();
			for (let n = 0; n < 10; n++) {
				const mark = ctx.sources.length;
				audio.workStroke(layer, "shovel");
				heard.add(JSON.stringify(ctx.sources.slice(mark).map((s) => [s.startAt, s.frequency.events[0]?.value])));
				run(0.5);
			}
			expect(heard.size, layer).toBe(10);
		}
	});

	it("keeps to the voices when strokes come thick and fast", async () => {
		for (const [phone, cap] of [
			[false, VOICES.desktop],
			[true, VOICES.phone],
		] as const) {
			const { audio, run } = await setup({ phone });
			for (let n = 0; n < 30; n++) {
				for (const layer of LAYERS_DUG) audio.workStroke(layer, "pick");
				audio.workStroke("ore", "drill");
				audio.bedrock();
				run(0.13);
				expect(audio.debug().voices).toBeLessThanOrEqual(cap);
			}
			// A phone's dozen is soon full, and the least of what is sounding gives way.
			if (phone) expect(audio.debug().dropped).toBeGreaterThan(0);
			run(3);
			expect(audio.debug().voices).toBe(0);
		}
	});

	it("hums and gurgles while a room is pumped, thinner as it empties, and stops when told or no longer said", async () => {
		const { ctx, audio, run, pass } = await setup();
		const mark = ctx.sources.length;
		const gains = ctx.gains.length;
		audio.pumping(1);
		const d = audio.debug();
		expect(d.loops).toEqual({ pumping: 1 });
		expect(d.counts.pumping).toBe(1);
		expect(d.last).toBe("pumping");
		// A running sound takes none of the single sounds' voices.
		expect(d.voices).toBe(0);
		const made = ctx.sources.slice(mark);
		expect(made.length).toBeGreaterThan(3);
		for (const source of made) expect(source.startAt).toBeDefined();
		expect(made.some((s) => reaches(s, pass.world))).toBe(true);
		// The gurgle: loud while the room is full, a thin trickle as it is emptied.
		const pour = () => ctx.gains.slice(gains).map((g) => last(g.gain));
		expect(pour()).toContainEqual(expect.closeTo(0.082, 5));
		run(0.2);
		audio.pumping(0.1);
		expect(pour()).toContainEqual(expect.closeTo(0.019, 5));
		expect(audio.debug().loops.pumping).toBeCloseTo(0.1);
		// Said again it is the same sound kept going, not another.
		expect(audio.debug().counts.pumping).toBe(1);
		for (const source of made) expect(source.stopAt).toBeUndefined();
		// Stopped when told: it fades, and its sounds are stopped once it has.
		audio.pumping(null);
		expect(audio.debug().loops).toEqual({});
		for (const source of made) expect(source.stopAt).toBeGreaterThan(ctx.currentTime);
		// It is told the room as blocks.ts has it, too: the sea held of the most it can hold.
		audio.pumping({ held: 3, most: 12 });
		expect(audio.debug().loops.pumping).toBe(0.25);
		audio.pumping(null);
		// And it starts again, a new one.
		run(1);
		const again = ctx.sources.length;
		audio.pumping(0.5);
		expect(audio.debug().counts.pumping).toBe(3);
		expect(ctx.sources.length).toBeGreaterThan(again);
	});

	it("lets the pump and the rig's drill fade of themselves when the work stops", async () => {
		const { ctx, audio, run } = await setup();
		const mark = ctx.sources.length;
		audio.pumping(0.8);
		audio.rigDrill(true);
		const made = ctx.sources.slice(mark);
		expect(Object.keys(audio.debug().loops).sort()).toEqual(["pumping", "rigDrill"]);
		// Kept up by the strokes, every fifth of a second.
		for (let n = 0; n < 10; n++) {
			run(0.2);
			audio.pumping(0.8 - n * 0.05);
			audio.rigDrill(true);
			audio.setSpace({ kind: "open" });
		}
		expect(Object.keys(audio.debug().loops).sort()).toEqual(["pumping", "rigDrill"]);
		expect(made.every((s) => s.stopAt === undefined)).toBe(true);
		// The strokes stop: a moment later so do they.
		run(HOLD + 0.05);
		audio.setSpace({ kind: "open" });
		expect(audio.debug().loops).toEqual({});
		expect(made.every((s) => s.stopAt !== undefined)).toBe(true);
		audio.rigDrill(true);
		audio.rigDrill(false);
		expect(audio.debug().loops).toEqual({});
		expect(audio.debug().counts.rigDrill).toBe(2);
	});

	it("drones deep while a rig drills, and glugs when the oil comes up, not too often", async () => {
		const { ctx, audio, run, buses } = await setup({ random: () => 0.5 });
		const mark = ctx.sources.length;
		audio.rigDrill(true, { x: 0, y: 0, z: 2 });
		const drone = ctx.sources.slice(mark).filter((s) => s.type === "sawtooth");
		expect(drone.length).toBe(2);
		for (const osc of drone) expect(osc.frequency.value).toBeLessThan(60);
		expect(ctx.panners.length).toBeGreaterThan(0);
		expect(audio.debug().last).toBe("rigDrill");
		const glugs = ctx.sources.length;
		expect(audio.glug()).toBe(true);
		const notes = ctx.sources.slice(glugs).filter((s) => s.frequency.events.length > 1);
		expect(notes.length).toBeGreaterThanOrEqual(2);
		for (const note of notes) {
			expect(note.frequency.events[0]!.value).toBeLessThan(200);
			// Each falls.
			expect(note.frequency.events[1]!.value).toBeLessThan(note.frequency.events[0]!.value);
			expect(reaches(note, buses.world)).toBe(true);
		}
		run(0.4);
		expect(audio.glug()).toBe(false);
		run(0.5);
		expect(audio.glug()).toBe(true);
		expect(audio.debug()).toMatchObject({ counts: { glug: 2, rigDrill: 1 }, last: "glug" });
	});

	it("counts the work's sounds even before sound has started", () => {
		const audio = createAudio({ clock: () => 0, context: () => new FakeContext() as unknown as AudioContext });
		audio.workStroke("clay", "shovel");
		audio.pumping(1);
		audio.pumping(0.5);
		audio.rigDrill(true);
		expect(audio.debug()).toMatchObject({ counts: { digClay: 1, pumping: 1, rigDrill: 1 }, last: "rigDrill", voices: 0 });
	});
});

describe("down a shaft or a tunnel", () => {
	it("is close and dark, with a long low ring", async () => {
		const { ctx, audio, run, pass, send } = await setup();
		audio.setSpace({ kind: "cave", depth: 0.5 });
		run(0.2);
		audio.setSpace({ kind: "cave", depth: 0.5 });
		const d = audio.debug();
		expect(d).toMatchObject({ space: "cave", depth: 0.5, ring: "cave" });
		expect(d.cutoff).toBe(cutoffFor({ kind: "cave", depth: 0.5 }));
		expect(d.cutoff).toBeLessThan(SPACES.room.cutoff);
		expect(d.cutoff).toBeGreaterThan(SPACES.under.cutoff);
		expect(last(pass.world.frequency)).toBe(d.cutoff);
		expect(last(send.gain)).toBe(SPACES.cave.send);
		expect(SPACES.cave.send).toBeGreaterThan(SPACES.dome.send);
		// It rings longer than anywhere else, and duller.
		expect((ctx.convolver.buffer as { duration: number }).duration).toBeCloseTo(REVERBS.cave.seconds, 2);
		for (const kind of ["room", "dome", "under"] as const) {
			expect(REVERBS.cave.seconds).toBeGreaterThan(REVERBS[kind].seconds);
			expect(REVERBS.cave.tone).toBeLessThan(REVERBS[kind].tone);
		}
	});

	it("is duller the deeper under the ground, and duller still where the sea fills it", () => {
		expect(cutoffFor({ kind: "cave", depth: 2 })).toBeLessThan(cutoffFor({ kind: "cave", depth: 0.2 }));
		expect(cutoffFor({ kind: "cave", depth: 100 })).toBe(700);
		expect(cutoffFor({ kind: "cave", depth: 0.5, wet: true })).toBeLessThan(cutoffFor({ kind: "under", depth: 0 }));
		expect(cutoffFor({ kind: "cave", depth: 100, wet: true })).toBe(160);
	});

	it("hears the sea and the wind above fade as it goes down, and no rain", async () => {
		const { audio } = await setup();
		audio.setRain(1);
		audio.setAmbience({ wind: 1, residents: 160 });
		audio.setSpace({ kind: "open" });
		const open = audio.debug().beds;
		const heard: (typeof open)[] = [];
		for (const depth of [0.1, 0.5, 2]) {
			audio.setSpace({ kind: "cave", depth });
			heard.push(audio.debug().beds);
		}
		expect(heard[0]!.sea).toBeLessThan(open.sea);
		expect(heard[1]!.sea).toBeLessThan(heard[0]!.sea);
		expect(heard[2]!.sea).toBeLessThan(heard[1]!.sea);
		expect(heard[1]!.sea).toBeCloseTo(open.sea * (SPACES.cave.sea / SPACES.open.sea) * buried(0.5));
		expect(heard[1]!.wind!).toBeLessThan(heard[0]!.wind!);
		expect(heard[2]!.wind!).toBeLessThan(heard[1]!.wind!);
		expect(heard[2]!.murmur!).toBeLessThan(open.murmur! * 0.2);
		for (const beds of heard) expect([beds.hiss, beds.drum]).toEqual([0, 0]);
		// A flooded shaft is as the water to the air of it: no wind at all, the weight of the water about.
		audio.setSpace({ kind: "cave", depth: 0.5, wet: true });
		expect(audio.debug().beds.wind).toBe(0);
		expect(audio.debug().beds.rumble).toBeGreaterThan(0.5);
		expect(buried(0)).toBe(1);
		expect(buried(0.25)).toBeCloseTo(0.5);
		expect(buried(Number.NaN)).toBe(1);
	});

	it("comes back out into the open", async () => {
		const { audio, run } = await setup();
		audio.setSpace({ kind: "cave", depth: 1 });
		run(0.2);
		audio.setSpace({ kind: "open" });
		expect(audio.debug()).toMatchObject({ space: "open", depth: 0, cutoff: 20000, send: 0 });
	});
});

describe("the land, the caves and the reef", () => {
	const shore: SurroundState = { ashore: true, inland: 0.5, ground: { sand: 1, grass: 0, wood: 0, rock: 0 }, reef: Infinity, wind: 0.3, night: 0, tropics: true, cold: false, storm: false };
	const open = { kind: "open", depth: 0, wet: false } as const;
	const wood = { sand: 0, grass: 0, wood: 1, rock: 0 };
	const grass = { sand: 0, grass: 1, wood: 0, rock: 0 };

	it("hears the surf by the shore, fading as one walks inland, and none of the land's air at sea or under a roof", () => {
		const by = (inland: number) => surroundLevels({ ...shore, inland }, open).surf;
		expect(by(0)).toBe(1);
		expect(by(2)).toBeLessThan(by(0.5));
		expect(by(6)).toBeLessThan(by(2));
		expect(by(SURF_HEARD)).toBe(0);
		expect(by(Infinity)).toBe(0);
		expect(by(Number.NaN)).toBe(0);
		expect(surroundLevels({ ...shore, storm: true }, open).surf).toBeGreaterThan(by(0.5));
		const atSea = surroundLevels({ ...shore, ashore: false, ground: wood, night: 1 }, open);
		expect([atSea.surf, atSea.leaves, atSea.grass, atSea.insects, atSea.birds]).toEqual([0, 0, 0, 0, 0]);
		expect(surroundLevels(shore, { kind: "room", depth: 0, wet: false }).surf).toBeLessThan(by(0.5) * 0.5);
		expect(surroundLevels(shore, { kind: "under", depth: 1, wet: false }).surf).toBe(0);
	});

	it("rustles the trees and the grass with the wind, by what the ground about is", () => {
		const trees = surroundLevels({ ...shore, ground: wood }, open);
		const field = surroundLevels({ ...shore, ground: grass }, open);
		const beach = surroundLevels(shore, open);
		expect(trees.leaves).toBeGreaterThan(0);
		expect(trees.grass).toBe(0);
		expect(field.grass).toBeGreaterThan(beach.grass);
		expect(field.leaves).toBe(0);
		expect(surroundLevels({ ...shore, ground: wood, wind: 1 }, open).leaves).toBeGreaterThan(trees.leaves);
		// Still air is not silent among trees.
		expect(surroundLevels({ ...shore, ground: wood, wind: 0 }, open).leaves).toBeGreaterThan(0.2);
	});

	it("has birds by day and insects on warm nights, more of both in the trees and away from the surf", () => {
		const day = surroundLevels({ ...shore, ground: wood, inland: 6 }, open);
		const night = surroundLevels({ ...shore, ground: wood, inland: 6, night: 1 }, open);
		expect(day.birds).toBeGreaterThan(0.1);
		expect(day.insects).toBe(0);
		expect(night.birds).toBe(0);
		expect(night.insects).toBeGreaterThan(0.8);
		expect(surroundLevels({ ...shore, ground: wood, inland: 0.2 }, open).birds).toBeLessThan(day.birds);
		expect(surroundLevels({ ...shore, ground: wood, inland: 0.2, night: 1 }, open).insects).toBeLessThan(night.insects);
		expect(surroundLevels({ ...shore, inland: 6 }, open).birds).toBeLessThan(day.birds);
		expect(surroundLevels({ ...shore, ground: wood, inland: 6, night: 1, tropics: false }, open).insects).toBeLessThan(night.insects);
		expect(surroundLevels({ ...shore, ground: wood, night: 1, cold: true }, open).insects).toBe(0);
		expect(surroundLevels({ ...shore, ground: wood, storm: true }, open).birds).toBe(0);
	});

	it("has a room tone and drips down a shaft, fewer where it is flooded, and none of either outside it", () => {
		const dry = surroundLevels({ ...shore, ashore: false }, { kind: "cave", depth: 0.5, wet: false });
		const wet = surroundLevels({ ...shore, ashore: false }, { kind: "cave", depth: 0.5, wet: true });
		expect(dry.cave).toBe(1);
		expect(surroundLevels(shore, { kind: "cave", depth: 0, wet: false }).cave).toBe(0.5);
		expect(dry.drips).toBeGreaterThan(wet.drips);
		expect(wet.drips).toBeGreaterThan(0);
		expect([surroundLevels(shore, open).cave, surroundLevels(shore, open).drips]).toEqual([0, 0]);
		// Down a shaft the land's air above is near gone, and in a flooded one quite gone.
		expect(surroundLevels({ ...shore, inland: 0 }, { kind: "cave", depth: 1, wet: false }).surf).toBeLessThan(0.15);
		expect(surroundLevels({ ...shore, inland: 0 }, { kind: "cave", depth: 1, wet: true }).surf).toBe(0);
	});

	it("crackles near the reef under the water, fading with the distance from it, loudest in the warm", () => {
		const under = { kind: "under", depth: 1, wet: false } as const;
		const at = (reef: number, more: Partial<SurroundState> = {}) => surroundLevels({ ...shore, ashore: false, reef, ...more }, under);
		expect(at(0).reef).toBe(1);
		expect(at(1).reef).toBeLessThan(at(0).reef);
		expect(at(3).reef).toBeLessThan(at(1).reef);
		expect(at(REEF_HEARD).reef).toBe(0);
		expect(at(Infinity).grunts).toBe(0);
		expect(at(0.5).grunts).toBeGreaterThan(0);
		expect(at(0.5, { tropics: false, cold: true }).reef).toBeLessThan(at(0.5, { tropics: false }).reef);
		expect(at(0.5, { tropics: false }).reef).toBeLessThan(at(0.5).reef);
		expect(surroundLevels({ ...shore, reef: 0 }, open).reef).toBe(0);
	});

	it("feels for the sea round the feet: how far and which way", () => {
		// Land west of x = 5, sea east of it.
		const coast = (x: number) => (x < 5 ? 0.5 : null);
		const mid = shoreAround(coast, 0, 0);
		expect(mid.far).toBeGreaterThan(2.8);
		expect(mid.far).toBeLessThan(5.6);
		expect(Math.abs(mid.bearing)).toBeLessThan(0.2);
		expect(shoreAround(coast, 4.8, 0).far).toBeLessThan(0.4);
		expect(shoreAround(coast, 6, 0)).toEqual({ far: 0, bearing: 0 });
		// Land under the sea's surface is the sea; the sea to the north is that way.
		const north = shoreAround((_x, z) => (z > -2 ? 0.3 : -0.2), 0, 0);
		expect(north.bearing).toBeCloseTo(-Math.PI / 2, 1);
		expect(shoreAround(() => 1, 0, 0).far).toBe(Infinity);
		expect(SHORE_FELT).toBeGreaterThanOrEqual(SURF_HEARD);
	});

	it("reads the ground about as shares, underfoot most", () => {
		const feet = groundAround((x, z) => (Math.hypot(x, z) < 0.1 ? 3 : 1), 0, 0);
		// The feet count for three of fifteen: as much as three of the points a stride off.
		expect(feet.wood).toBeCloseTo(3 / 15);
		expect(feet.wood + feet.sand).toBeCloseTo(1);
		expect(groundAround(() => 2, 0, 0)).toEqual({ sand: 0, grass: 1, wood: 0, rock: 0 });
		expect(groundAround(() => 0, 0, 0)).toEqual({ sand: 0, grass: 0, wood: 0, rock: 0 });
	});

	/** A beach running north and south at x = `edge`, the sea to the east: what the game says each frame ashore. */
	const beach = (x: number, edge: number, cover = 3) => ({ shore: { x, z: 0, land: (px: number) => (px < edge ? 0.4 : null), cover: () => cover } });
	const frames = (audio: Awaited<ReturnType<typeof setup>>["audio"], run: (s: number) => void, seconds: number, space: Parameters<typeof audio.setSpace>[0] = { kind: "open" }) => {
		for (let t = 0; t < seconds; t += 0.05) {
			run(0.05);
			audio.setSpace(space);
		}
	};

	it("brings in the surf from the way the sea is, and lets it go as one walks inland into the trees", async () => {
		const { ctx, audio, run, buses, pass } = await setup();
		audio.setAmbience({ tropics: true, wind: 0.4, ashore: true });
		audio.ambience(beach(0, 1));
		frames(audio, run, 3);
		const near = audio.debug().around;
		expect(near.made).toEqual(expect.arrayContaining(["surf", "leaves"]));
		expect(near.inland).toBeLessThan(1.3);
		expect(near.surf).toBeGreaterThan(0.8);
		// Heard from the east, where the sea is.
		const pan = ctx.panners.find((p) => p.distanceModel === "linear")!;
		expect(last(pan.positionX)).toBeGreaterThan(0.5);
		expect(Math.abs(last(pan.positionZ))).toBeLessThan(0.3);
		// On the ambience's bus, through the place.
		const beds = ctx.sources.filter((s) => (s as FakeSource & { loop?: boolean }).loop && reaches(s, pan));
		expect(beds.length).toBeGreaterThan(0);
		for (const s of beds) {
			expect(reaches(s, pass.ambience)).toBe(true);
			expect(reaches(s, buses.world)).toBe(false);
		}
		// Breakers come on it now and then.
		const before = ctx.sources.length;
		frames(audio, run, 13);
		expect(ctx.sources.slice(before).some((s) => reaches(s, pan))).toBe(true);
		// Inland, among the trees: the surf far off and duller, the ground about drifted to the wood.
		audio.ambience(beach(-9, 1));
		frames(audio, run, 0.5);
		const halfway = audio.debug().around;
		frames(audio, run, 10);
		const inland = audio.debug().around;
		expect(inland.inland).toBeGreaterThan(8);
		expect(inland.surf).toBeLessThan(0.15);
		expect(inland.ground.wood).toBeCloseTo(1, 2);
		expect(inland.birds).toBeGreaterThan(near.birds);
		// The cross-fade is gentle: the level asked of the surf eases over seconds, not at once.
		const surfLevel = ctx.gains.find((g) => g.outputs.includes(pan))!;
		expect(surfLevel.gain.events.at(-1)).toMatchObject({ kind: "target" });
		expect(halfway.surf).toBeLessThan(near.surf);
		// Off the land: none of it.
		audio.ambience({});
		frames(audio, run, 1);
		expect(audio.debug().around).toMatchObject({ surf: 0, leaves: 0, grass: 0, birds: 0 });
	});

	it("has birds sing in the trees by day, placed about the ear, and insects come up at a warm night", async () => {
		const { ctx, audio, run } = await setup();
		audio.setListener({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 });
		audio.setAmbience({ tropics: true, ashore: true });
		audio.ambience(beach(-9, 1));
		const panners = ctx.panners.length;
		frames(audio, run, 60);
		const sang = audio.debug().counts.bird ?? 0;
		expect(sang).toBeGreaterThanOrEqual(5);
		expect(sang).toBeLessThanOrEqual(60);
		const placed = ctx.panners.slice(panners).filter((p) => p.distanceModel !== "linear");
		expect(placed.length).toBeGreaterThanOrEqual(sang);
		for (const p of placed) expect(p.positionY.value).toBeGreaterThan(1.3);
		expect(audio.debug().around.made).not.toContain("insects");
		audio.setAmbience({ tropics: true, ashore: true, night: 1 });
		frames(audio, run, 30);
		expect(audio.debug().counts.bird).toBe(sang);
		expect(audio.debug().around.made).toContain("insects");
		expect(audio.debug().around.insects).toBeGreaterThan(0.8);
	});

	it("drips down a dry shaft, steadily from one leak and now and then from elsewhere, ringing in the cave, over its room tone", async () => {
		const { ctx, audio, run, pass, send, buses } = await setup();
		const cave = { kind: "cave", depth: 0.6 } as const;
		frames(audio, run, 30, cave);
		const d = audio.debug();
		expect(d.around.made).toEqual(["cave"]);
		expect(d.around.cave).toBe(1);
		const drips = d.counts.drip ?? 0;
		expect(drips).toBeGreaterThanOrEqual(10);
		expect(drips).toBeLessThanOrEqual(45);
		// Drips are the world's sounds, so the cave's low-pass and its long ring are on them.
		let made: FakeSource[] = [];
		for (let n = 0; n < 200 && !made.length; n++) {
			const [mark, had] = [ctx.sources.length, audio.debug().counts.drip];
			frames(audio, run, 0.05, cave);
			// The music's own notes come in the same frame: the drip's are those played into the world.
			if (audio.debug().counts.drip !== had) made = ctx.sources.slice(mark).filter((s) => !reaches(s, buses.music));
		}
		expect(made.length).toBeGreaterThan(0);
		for (const s of made) expect(reaches(s, pass.world) && reaches(s, send)).toBe(true);
		// Each plink rises, as a drop's bubble does.
		const plinks = made.filter((s) => s.frequency.events.length > 1);
		for (const s of plinks) expect(s.frequency.events[1]!.value).toBeGreaterThan(s.frequency.events[0]!.value);
		// Out in the open again: the room tone is let go to nothing, and no more drips.
		const tone = audio.debug().counts.drip;
		frames(audio, run, 10);
		expect(audio.debug().around.cave).toBe(0);
		expect(audio.debug().counts.drip).toBe(tone);
	});

	it("crackles and grunts on the reef in the water, not through the water's dulling, and fades swimming off", async () => {
		const { ctx, audio, run, pass, buses } = await setup();
		audio.setAmbience({ tropics: true, under: 0.3 });
		let asked = 0;
		let far = 0.5;
		audio.ambience({
			reef: () => {
				asked++;
				return far;
			},
		});
		const under = { kind: "under", depth: 1 } as const;
		frames(audio, run, 30, under);
		const d = audio.debug().around;
		expect(d.made).toEqual(["reef"]);
		expect(d.reef).toBeGreaterThan(0.6);
		// Asked a few times a second, not every frame.
		expect(asked).toBeGreaterThan(60);
		expect(asked).toBeLessThan(200);
		const crackle = ctx.sources.find((s) => (s as FakeSource & { loop?: boolean }).loop && reaches(s, buses.ambience) && !reaches(s, pass.ambience));
		expect(crackle).toBeDefined();
		expect(audio.debug().counts.grunt ?? 0).toBeGreaterThanOrEqual(2);
		far = 3.5;
		frames(audio, run, 1, under);
		expect(audio.debug().around.reef).toBeLessThan(0.02);
		far = Infinity;
		frames(audio, run, 1, under);
		expect(audio.debug().around.reef).toBe(0);
		// Up at the surface it is not heard at all, however near.
		audio.ambience({ reef: 0 });
		frames(audio, run, 1);
		expect(audio.debug().around.reef).toBe(0);
	});

	it("presses a seed into the soil, pushes a sprig into the seabed, and picks a grown plant with a rustle and a snap", async () => {
		const { ctx, audio, run, pass } = await setup({ random: () => 0.5 });
		let mark = ctx.sources.length;
		expect(audio.sow()).toBe(true);
		const soil = ctx.sources.slice(mark);
		expect(Math.min(...soil.map((s) => s.frequency.events[0]?.value ?? Infinity))).toBeLessThan(110);
		for (const s of soil) expect(reaches(s, pass.world)).toBe(true);
		run(0.2);
		mark = ctx.sources.length;
		audio.sow(true);
		const sprig = ctx.sources.slice(mark).length;
		expect(sprig).toBeGreaterThan(0);
		expect(sprig).not.toBe(soil.length);
		run(0.2);
		const reaped: number[] = [];
		for (const what of ["fruit", "wood", "grass"]) {
			mark = ctx.sources.length;
			expect(audio.reap(false, what)).toBe(true);
			reaped.push(ctx.sources.length - mark);
			run(0.2);
		}
		expect(new Set(reaped).size).toBeGreaterThan(1);
		audio.reap(true);
		expect(audio.debug().counts).toMatchObject({ sow: 2, reap: 4 });
		expect(audio.debug().last).toBe("reap");
		for (const name of ["sow", "reap", "sprout", "bird", "drip", "grunt"]) expect(SOUNDS[name], name).toBeDefined();
	});

	it("hears a plant come on a stage where it is, softly, but not one put in, taken from or first heard", async () => {
		const { ctx, audio, run } = await setup();
		audio.setListener({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 });
		const plants = (a: number, b: number) => [
			{ id: "a", stage: a, x: 1, z: 0 },
			{ id: "b", stage: b, x: 80, z: 0 },
		];
		expect(audio.grown(plants(1, 1))).toBe(0);
		run(1);
		const panners = ctx.panners.length;
		expect(audio.grown(plants(2, 1))).toBe(1);
		expect(ctx.panners[panners]!.positionX.value).toBe(1);
		run(1);
		// Picked, so back to young: nothing. A new one: nothing.
		expect(audio.grown([...plants(0, 1), { id: "c", stage: 0, x: 0, z: 1 }])).toBe(0);
		run(1);
		// Far ones beyond its carry are not heard; many at once, the nearest two.
		expect(audio.grown(plants(0, 2))).toBe(0);
		run(1);
		const many = Array.from({ length: 6 }, (_, n) => ({ id: `m${n}`, stage: 0, x: n * 0.1, z: 0 }));
		audio.grown(many);
		run(1);
		expect(audio.grown(many.map((one) => ({ ...one, stage: 1 })))).toBeLessThanOrEqual(2);
		expect(audio.debug().counts.sprout).toBeGreaterThanOrEqual(2);
	});

	it("lets the beds go when the sound is stopped", async () => {
		const { ctx, audio, run } = await setup();
		const mark = ctx.sources.length;
		audio.setAmbience({ tropics: true, ashore: true, night: 1 });
		audio.ambience(beach(-3, 1));
		frames(audio, run, 2);
		frames(audio, run, 2, { kind: "cave", depth: 1 });
		const loops = ctx.sources.slice(mark).filter((s) => (s as FakeSource & { loop?: boolean }).loop);
		expect(loops.length).toBeGreaterThan(3);
		audio.stop();
		expect(audio.debug().around.made).toEqual([]);
		for (const s of loops) expect(s.stopAt).toBeDefined();
	});
});

describe("picking up", () => {
	it("chimes a gem high and ringing, as cut crystal does, unlike anything else taken up", async () => {
		const { ctx, audio, run } = await setup({ random: () => 0.5 });
		const heard = (kind: string) => {
			const mark = ctx.sources.length;
			audio.pickup(kind);
			run(0.5);
			return ctx.sources.slice(mark);
		};
		const gem = heard("gem");
		const wood = heard("wood");
		const top = (sources: FakeSource[]) => Math.max(...sources.map((s) => s.frequency.events[0]?.value ?? 0));
		const high = (sources: FakeSource[]) => sources.filter((s) => (s.frequency.events[0]?.value ?? 0) > 2500).length;
		expect(top(gem)).toBeGreaterThan(8000);
		expect(high(gem)).toBeGreaterThan(high(wood) + 3);
		expect(gem.length).toBeGreaterThan(wood.length);
		const tail = (sources: FakeSource[]) => Math.max(...sources.map((s) => s.stopAt! - s.startAt!));
		expect(tail(gem)).toBeGreaterThanOrEqual(0.6);
		expect(audio.debug().counts.pickup).toBe(2);
	});
});
