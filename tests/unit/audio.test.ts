import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ambienceLevels, createAmbience, LAYERS, mayCall, STILL, type AmbientShot } from "@/game/ambience";
import { createAudio, cutoffFor, REVERBS, SOUNDS, SPACES, VOICES, type AudioOptions } from "@/game/audio";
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
		const oscs = ctx.sources.filter((s) => reaches(s, ctx.panners[0]));
		expect(oscs.length).toBe(2);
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
		expect(oscs[0]!.stopAt).toBeDefined();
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
