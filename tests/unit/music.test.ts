import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { barSeconds, createMusic, FADE, inScale, melodyFor, MOODS, PIECES, shift, STINGERS, stingerGrid } from "@/game/music";
import { FakeContext, type FakeGain, FakeNode } from "./fakeAudio";

const setup = () => {
	const ctx = new FakeContext();
	const out = new FakeNode(ctx);
	const echo = new FakeNode(ctx);
	const music = createMusic(ctx as unknown as AudioContext, out as unknown as AudioNode, echo as unknown as AudioNode);
	/** The clock and the page's timers run on together, `step` seconds at a time, the timers getting `ms` of each. */
	const run = (seconds: number, step = 0.05, ms = step * 1000) => {
		for (let t = 0; t < seconds - 1e-9; t += step) {
			ctx.currentTime += step;
			vi.advanceTimersByTime(ms);
		}
	};
	/** The gains each piece plays through, in the order the pieces came in. */
	const buses = () => ctx.gains.filter((g) => g.outputs.includes(out));
	/** The gains each piece's layers play through. */
	const layersOf = (bus: FakeGain) => {
		const wet = ctx.gains.find((g) => g.outputs.includes(echo) && ctx.gains.indexOf(g) === ctx.gains.indexOf(bus) + 1);
		return ctx.gains.filter((g) => g.outputs.includes(bus) || (wet !== undefined && g.outputs.includes(wet)));
	};
	/** Whether a node's outputs lead, through any chain, to `target`. */
	const reaches = (node: unknown, target: unknown): boolean => node === target || (node instanceof FakeNode && node.outputs.some((next) => reaches(next, target)));
	const piece = () => PIECES.find((p) => p.name === music.debug().piece)!;
	return { ctx, out, echo, music, run, buses, layersOf, reaches, piece };
};

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

describe("the pieces", () => {
	it("give every mood at least one piece, and sailing two", () => {
		for (const mood of MOODS) expect(PIECES.filter((p) => p.mood === mood).length, mood).toBeGreaterThanOrEqual(1);
		expect(PIECES.filter((p) => p.mood === "sailing").length).toBeGreaterThanOrEqual(2);
		expect(PIECES.length).toBeGreaterThanOrEqual(7);
		expect(new Set(PIECES.map((p) => p.name)).size).toBe(PIECES.length);
	});

	it("are each in their own key, tempo and meter", () => {
		const signatures = PIECES.map((p) => `${p.key} ${p.bpm} ${p.meter.join("/")}`);
		expect(new Set(signatures).size).toBe(PIECES.length);
	});

	it("keep every motif note, and every chord tone, in the piece's scale", () => {
		for (const piece of PIECES) {
			for (const motif of piece.motifs) for (const [, pitch] of motif) expect(inScale(piece, pitch), `${piece.name}: ${pitch}`).toBe(true);
			for (const chord of piece.chords) for (const tone of chord.tones) expect(inScale(piece, tone), `${piece.name} chord: ${tone}`).toBe(true);
		}
	});

	it("fit their motifs in a bar, and have a chord for every bar of the form", () => {
		for (const piece of PIECES) {
			expect(piece.chords.length, piece.name).toBe(piece.form.length);
			for (const index of piece.form) expect(index === -1 || piece.motifs[index] !== undefined, piece.name).toBe(true);
			for (const motif of piece.motifs) for (const [at, , length] of motif) expect(at + length, piece.name).toBeLessThanOrEqual(piece.stepsPerBar);
		}
	});

	it("vary the tune on later passes, and stay in the scale doing it", () => {
		for (const piece of PIECES) {
			const bars = piece.form.length;
			let changed = 0;
			for (let bar = 0; bar < bars * 6; bar++) {
				const tune = melodyFor(piece, bar);
				for (const [, pitch] of tune) expect(inScale(piece, pitch), `${piece.name} bar ${bar}`).toBe(true);
				if (bar >= bars && JSON.stringify(tune) !== JSON.stringify(melodyFor(piece, bar % bars))) changed++;
			}
			expect(changed, piece.name).toBeGreaterThan(0);
			// The last bar of the form is the cadence, and is always played as written.
			expect(melodyFor(piece, bars * 5 - 1)).toEqual(melodyFor(piece, bars - 1));
		}
	});

	it("keep the storm's tune for the ends of its phrases", () => {
		const storm = PIECES.find((p) => p.mood === "storm")!;
		const sounding = storm.form.map((_, bar) => melodyFor(storm, bar).length > 0);
		expect(sounding).toEqual([false, false, false, true, false, false, false, true]);
	});

	it("move harmony along the scale", () => {
		const major = PIECES.find((p) => p.key === "D major")!;
		expect(shift(major, 0, -2)).toBe(-3);
		expect(shift(major, 4, 2)).toBe(7);
		expect(shift(major, 11, 1)).toBe(12);
	});
});

describe("the player", () => {
	it("starts on the mood's first piece and plays notes", () => {
		const { ctx, music, run } = setup();
		music.start();
		run(3);
		expect(music.debug().mood).toBe("sailing");
		expect(music.debug().piece).toBe(PIECES.find((p) => p.mood === "sailing")!.name);
		expect(music.debug().bar).toBeGreaterThan(0);
		expect(ctx.sources.filter((s) => s.startAt !== undefined).length).toBeGreaterThan(10);
		music.dispose();
	});

	it("crossfades into the new mood's piece on a bar line", () => {
		const { ctx, music, run, buses, layersOf, reaches, piece } = setup();
		music.start();
		run(5.02);
		const first = piece();
		const asked = ctx.currentTime;
		music.setMood("night");
		const [old, next] = buses();
		expect(old).toBeDefined();
		expect(next).toBeDefined();

		const origin = old!.gain.events.find((e) => e.kind === "set" && e.value === 0)!.time;
		const enter = next!.gain.events.find((e) => e.kind === "set" && e.value === 0)!.time;
		expect(enter).toBeGreaterThan(asked);
		const bars = (enter - origin) / barSeconds(first);
		expect(Math.abs(bars - Math.round(bars))).toBeLessThan(1e-6);
		expect(enter - asked).toBeLessThanOrEqual(barSeconds(first) + 0.11);

		const up = next!.gain.events.find((e) => e.kind === "linear" && e.value === 1)!;
		expect(up.time - enter).toBeCloseTo(FADE, 5);
		const down = old!.gain.events.filter((e) => e.kind === "linear").at(-1)!;
		expect(down.value).toBe(0);
		expect(down.time - enter).toBeCloseTo(FADE, 5);
		// Its fade begins where the old one stood: full, with no step.
		const from = old!.gain.events.find((e) => e.kind === "linear" && e.time === enter)!;
		expect(from.value).toBeCloseTo(1, 5);

		run(enter - ctx.currentTime + 0.5);
		expect(music.debug()).toMatchObject({ mood: "night", piece: PIECES.find((p) => p.mood === "night")!.name, bar: 0 });
		// The old piece plays on under the fade, stops being written once faded, and is let go a little after.
		run(FADE);
		const oldLayers = layersOf(old!);
		const oldNotes = ctx.sources.filter((s) => oldLayers.some((layer) => reaches(s, layer)));
		expect(oldNotes.filter((s) => s.startAt! > enter && s.startAt! < enter + FADE).length).toBeGreaterThan(0);
		expect(oldNotes.filter((s) => s.startAt! >= enter + FADE).length).toBe(0);
		run(4);
		expect(old!.outputs).toEqual([]);
		music.dispose();
	});

	it("ramps a crossfade that is cut short from where it had got to", () => {
		const { music, run, buses } = setup();
		music.start();
		run(3);
		music.setMood("harbour");
		const enter = buses()[1]!.gain.events[0]!.time;
		run(enter - 3 + 2);
		music.setMood("festival");
		const harbour = buses()[1]!;
		const turn = harbour.gain.events.filter((e) => e.kind === "linear").at(-2)!;
		expect(turn.value).toBeGreaterThan(0);
		expect(turn.value).toBeLessThan(1);
		expect(harbour.gain.events.at(-1)!.value).toBe(0);
		music.dispose();
	});

	it("leaves nothing sounding past a tenth of a second after stop, and writes no more", () => {
		const { ctx, music, run } = setup();
		music.setIntensity(1);
		music.start();
		run(4);
		music.setMood("town");
		run(3);
		const now = ctx.currentTime;
		music.stop();
		const started = ctx.sources.filter((s) => s.startAt !== undefined);
		expect(started.length).toBeGreaterThan(20);
		for (const s of started) expect(s.stopAt ?? Infinity).toBeLessThanOrEqual(now + 0.1);
		const count = ctx.sources.length;
		run(3);
		expect(ctx.sources.length).toBe(count);
		music.dispose();
	});

	it("does the same on dispose, and will not start again after it", () => {
		const { ctx, music, run } = setup();
		music.start();
		run(2);
		const now = ctx.currentTime;
		music.dispose();
		for (const s of ctx.sources) expect(s.stopAt ?? Infinity).toBeLessThanOrEqual(now + 0.1);
		const count = ctx.sources.length;
		music.start();
		run(2);
		expect(ctx.sources.length).toBe(count);
	});

	it("picks up after stop where it was", () => {
		const { music, run } = setup();
		music.setMood("below");
		music.start();
		run(2);
		music.stop();
		music.start();
		run(1);
		expect(music.debug()).toMatchObject({ mood: "below", piece: "Kelp Light" });
		music.dispose();
	});

	it("never schedules anything in the past, through slow ticks and a long sleep", () => {
		const { ctx, music, run } = setup();
		music.start();
		for (const [i, mood] of MOODS.entries()) {
			music.setMood(mood);
			music.setIntensity(i / (MOODS.length - 1));
			run(2);
			run(4, 1);
			ctx.currentTime += 7;
			run(1);
		}
		music.stop();
		for (const s of ctx.sources) if (s.startAt !== undefined) expect(s.startAt).toBeGreaterThanOrEqual(s.startAsked);
		for (const p of ctx.params) for (const e of p.events) expect(e.time, e.kind).toBeGreaterThanOrEqual(e.asked - 1e-9);
		music.dispose();
	});

	it("keeps playing through timers throttled to once a second", () => {
		const { ctx, music, run } = setup();
		music.setIntensity(0.6);
		music.start();
		run(1);
		// The first late tick finds the steps since the last one gone by; from then on it looks far enough ahead.
		run(1, 1);
		const from = ctx.currentTime;
		run(12, 1);
		const starts = ctx.sources
			.map((s) => s.startAt)
			.filter((t): t is number => t !== undefined && t > from && t < ctx.currentTime)
			.sort((a, b) => a - b);
		const gaps = starts.slice(1).map((t, i) => t - starts[i]!);
		expect(Math.max(...gaps)).toBeLessThan(0.6);
		music.dispose();
	});

	it("brings layers in and out with intensity", () => {
		const { ctx, music, run, buses, layersOf } = setup();
		music.setMood("town");
		music.setIntensity(0);
		music.start();
		run(1);
		const quiet = music.debug().layers;
		const town = PIECES.find((p) => p.mood === "town")!;
		expect(quiet).toEqual(town.layers.filter((l) => l.from === 0).map((l) => l.name));
		const before = ctx.sources.length;
		run(barSeconds(town) * 4);
		const fewNotes = ctx.sources.length - before;

		music.setIntensity(1);
		const full = music.debug().layers;
		expect(full).toEqual(town.layers.map((l) => l.name));
		const ramps = layersOf(buses()[0]!).filter((g) => g.gain.events.some((e) => e.kind === "linear" && e.value > 0 && e.asked === ctx.currentTime));
		expect(ramps.length).toBe(full.length - quiet.length);
		const after = ctx.sources.length;
		run(barSeconds(town) * 4);
		expect(ctx.sources.length - after).toBeGreaterThan(fewNotes * 1.5);

		music.setIntensity(0.2);
		expect(music.debug().layers).toEqual(quiet);
		music.dispose();
	});

	it("keeps no more than about twelve voices going at once", () => {
		const { ctx, music, run } = setup();
		music.setIntensity(1);
		const most: Record<string, number> = {};
		music.start();
		for (const mood of MOODS) {
			music.setMood(mood);
			run(12);
			const voices = ctx.sources.filter((s) => s.startAt !== undefined);
			let peak = 0;
			for (let t = ctx.currentTime - 6; t < ctx.currentTime; t += 0.01) peak = Math.max(peak, voices.filter((s) => s.startAt! <= t && (s.stopAt ?? Infinity) > t).length);
			most[mood] = peak;
		}
		music.dispose();
		// Some instruments are two oscillators to a note (an overtone, a vibrato), so twelve voices are at most about twenty-four sources.
		for (const [mood, peak] of Object.entries(most)) expect(peak, mood).toBeLessThanOrEqual(24);
	});
});

describe("danger", () => {
	/** The notes of the heartbeat and its drone: whatever plays into the one gain the danger is turned up and down on. */
	const menace = (ctx: FakeContext) => {
		const gain = ctx.gains.find((g) => g.gain.events.some((e) => e.kind === "target"));
		const reaches = (node: unknown, target: unknown): boolean => node === target || (node instanceof FakeNode && node.outputs.some((next) => reaches(next, target)));
		return { gain, notes: () => ctx.sources.filter((s) => gain !== undefined && reaches(s, gain)) };
	};

	it("is silent until asked for, and then beats low on the piece's own beat", () => {
		const { ctx, music, run, piece } = setup();
		music.start();
		run(2);
		const before = ctx.gains.length;
		music.setDanger(0);
		expect(ctx.gains.length).toBe(before);
		expect(menace(ctx).gain).toBeUndefined();
		music.setDanger(0.5);
		expect(music.debug().danger).toBe(0.5);
		expect(menace(ctx).gain!.gain.events.at(-1)).toMatchObject({ kind: "target", value: 0.5 });
		run(4);
		const beat = 60 / piece().bpm;
		const thumps = menace(ctx)
			.notes()
			.filter((s) => s.type === "sine");
		expect(thumps.length).toBeGreaterThanOrEqual(6);
		for (const thump of thumps) expect(thump.frequency.events.at(-1)!.value).toBeLessThan(110);
		// A heartbeat is two thumps, and the first of each falls on a beat of the piece (which began at 0.1).
		const onBeat = thumps.filter((s) => Math.abs(((s.startAt ?? 0) - 0.1) / beat - Math.round(((s.startAt ?? 0) - 0.1) / beat)) < 1e-6);
		expect(onBeat.length).toBe(thumps.length / 2);
		// And a low drone is held under it from the next bar line.
		expect(
			menace(ctx)
				.notes()
				.some((s) => s.type === "triangle"),
		).toBe(true);
	});

	it("goes when the danger does", () => {
		const { ctx, music, run } = setup();
		music.start();
		music.setDanger(1);
		run(2);
		expect(menace(ctx).notes().length).toBeGreaterThan(0);
		music.setDanger(0);
		expect(menace(ctx).gain!.gain.events.at(-1)).toMatchObject({ kind: "target", value: 0 });
		run(0.5);
		const had = menace(ctx).notes().length;
		run(4);
		expect(menace(ctx).notes().length).toBe(had);
	});
});

describe("stingers", () => {
	it("wait for the beat and keep to the playing piece's scale", () => {
		for (const mood of MOODS) {
			const { ctx, music, run, piece } = setup();
			music.setMood(mood);
			music.start();
			run(1.37);
			for (const kind of Object.keys(STINGERS) as (keyof typeof STINGERS)[]) {
				const at = music.stinger(kind);
				expect(at, `${mood} ${kind}`).not.toBeNull();
				const grid = stingerGrid(piece());
				const origin = 0.1;
				expect(at! - ctx.currentTime, `${mood} ${kind}`).toBeGreaterThan(0);
				expect(at! - ctx.currentTime, `${mood} ${kind}`).toBeLessThanOrEqual(grid + 0.031);
				const beats = (at! - origin) / grid;
				expect(Math.abs(beats - Math.round(beats)), `${mood} ${kind} on the beat`).toBeLessThan(1e-6);
				for (const pitch of music.debug().stinger!.pitches) expect(inScale(piece(), pitch), `${mood} ${kind}: ${pitch}`).toBe(true);
			}
			expect(music.debug().stingers).toBe(Object.keys(STINGERS).length);
			music.dispose();
		}
	});

	it("are not played when no music is running", () => {
		const { music } = setup();
		expect(music.stinger("levelUp")).toBeNull();
	});

	it("never wait more than half a second", () => {
		for (const piece of PIECES) expect(stingerGrid(piece), piece.name).toBeLessThanOrEqual(0.5);
	});
});
