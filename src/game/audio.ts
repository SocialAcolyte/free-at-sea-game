/**
 * Everything you hear, synthesised: the sea (the lab's Descent ambience: brown noise breathing on a slow swell),
 * a small looping tune for kalimba, pad and bass, and the game's sound effects.
 */

const BPM = 84;
const STEP = 60 / BPM / 4;
const LOOKAHEAD = 0.35;

/** Semitones from C: one chord a bar. */
const CHORDS = [
	{ root: 0, pad: [4, 7, 14] },
	{ root: -3, pad: [0, 4, 7] },
	{ root: 5, pad: [9, 12, 16] },
	{ root: 7, pad: [11, 14, 16] },
] as const;
/** C major pentatonic across two octaves, as semitones from C5. */
const SCALE = [-12, -10, -8, -5, -3, 0, 2, 4, 7, 9, 12, 14] as const;

const hz = (semitones: number, base = 523.25) => base * 2 ** (semitones / 12);

const mulberry = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** An eight-slot bar of scale steps (null rests) that wanders by step, the way a hummed tune does. */
const phrase = (random: () => number, from: number, rests: number) => {
	let at = from;
	return Array.from({ length: 8 }, (_, slot) => {
		if (slot > 0 && random() < rests) return null;
		at = Math.min(SCALE.length - 2, Math.max(2, at + Math.round((random() - 0.5) * 4)));
		return at;
	});
};

export const createAudio = () => {
	let ctx: AudioContext | null = null;
	let master: GainNode | null = null;
	let music: GainNode | null = null;
	let fx: GainNode | null = null;
	let echo: GainNode | null = null;
	let sea: GainNode | null = null;
	let seaFilter: BiquadFilterNode | null = null;
	let rain: GainNode | null = null;
	let noise: AudioBuffer | null = null;
	let analyser: AnalyserNode | null = null;
	let muted = false;
	let night = 0;
	let step = 0;
	let nextStep = 0;
	let timer = 0;
	let combo = 0;
	let lastHarvest = 0;
	const random = mulberry(8090);
	/** A A′ B A: four bars that come back, so it sounds written. */
	let tune: (number | null)[][] = [];
	const compose = () => {
		const a = phrase(random, 6, 0.4);
		const b = phrase(random, 8, 0.3);
		tune = [a, a.map((n, i) => (i === 6 && n !== null ? Math.min(n + 1, SCALE.length - 1) : n)), b, a];
	};
	compose();

	/** One enveloped oscillator note. */
	const note = (
		dest: AudioNode,
		at: number,
		freq: number,
		{
			type = "sine" as OscillatorType,
			gain = 0.1,
			attack = 0.005,
			decay = 0.4,
			slide = 0,
		} = {},
	) => {
		if (!ctx) return;
		const osc = ctx.createOscillator();
		const amp = ctx.createGain();
		osc.type = type;
		osc.frequency.setValueAtTime(freq, at);
		if (slide) osc.frequency.exponentialRampToValueAtTime(slide, at + decay);
		amp.gain.setValueAtTime(0, at);
		amp.gain.linearRampToValueAtTime(gain, at + attack);
		amp.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
		osc.connect(amp).connect(dest);
		osc.start(at);
		osc.stop(at + attack + decay + 0.05);
	};

	/** A filtered puff of noise: splashes, shakers, sprinkles. */
	const puff = (dest: AudioNode, at: number, freq: number, { gain = 0.1, decay = 0.15, q = 1, type = "bandpass" as BiquadFilterType } = {}) => {
		if (!ctx || !noise) return;
		const source = ctx.createBufferSource();
		source.buffer = noise;
		const filter = ctx.createBiquadFilter();
		filter.type = type;
		filter.frequency.value = freq;
		filter.Q.value = q;
		const amp = ctx.createGain();
		amp.gain.setValueAtTime(gain, at);
		amp.gain.exponentialRampToValueAtTime(0.0001, at + decay);
		source.connect(filter).connect(amp).connect(dest);
		source.start(at, Math.random() * 1.5);
		source.stop(at + decay + 0.05);
	};

	/** A thumb-piano pluck: a sine with a short bright overtone. */
	const kalimba = (dest: AudioNode, at: number, freq: number, gain = 0.11) => {
		note(dest, at, freq, { gain, decay: 0.9 });
		note(dest, at, freq * 3, { gain: gain * 0.22, decay: 0.12 });
		note(dest, at, freq * 5.4, { gain: gain * 0.08, decay: 0.05 });
	};

	const bar = (at: number, index: number) => {
		if (!ctx || !music || !echo) return;
		const chord = CHORDS[index % CHORDS.length] ?? CHORDS[0];
		const length = STEP * 16;
		for (const interval of chord.pad) {
			for (const detune of [-0.06, 0.06]) {
				note(music, at, hz(chord.root + interval + detune, 130.81), {
					type: "triangle",
					gain: 0.022 + 0.008 * night,
					attack: 1.1,
					decay: length * 1.15,
				});
			}
		}
		note(music, at, hz(chord.root, 65.41), { gain: 0.11, attack: 0.02, decay: 1.4 });
		note(music, at + STEP * 10, hz(chord.root, 65.41), { gain: 0.07, attack: 0.02, decay: 0.9 });
	};

	const schedule = () => {
		if (!ctx || !music || !echo) return;
		while (nextStep < ctx.currentTime + LOOKAHEAD) {
			const inBar = step % 16;
			const barIndex = Math.floor(step / 16);
			if (inBar === 0) {
				if (barIndex % 16 === 0 && barIndex > 0) compose();
				bar(nextStep, barIndex);
			}
			if (inBar % 2 === 0) {
				const line = tune[barIndex % 4] ?? [];
				const degree = line[inBar / 2];
				// After dark the tune thins out and drops an octave.
				if (degree !== null && degree !== undefined && Math.random() > night * 0.45) {
					const semis = (SCALE[degree] ?? 0) - 12 * Math.round(night);
					const swing = inBar % 4 === 2 ? STEP * 0.18 : 0;
					kalimba(echo, nextStep + swing, hz(semis), inBar % 8 === 0 ? 0.1 : 0.075);
				}
			}
			if (inBar % 4 === 2 && night < 0.5) puff(music, nextStep, 6500, { gain: 0.012, decay: 0.05, q: 0.8, type: "highpass" });
			nextStep += STEP;
			step++;
		}
	};

	const build = () => {
		const context = new AudioContext();
		ctx = context;
		master = context.createGain();
		master.gain.value = muted ? 0 : 0.9;
		analyser = context.createAnalyser();
		master.connect(analyser).connect(context.destination);

		music = context.createGain();
		music.gain.value = 0.85;
		music.connect(master);
		fx = context.createGain();
		fx.gain.value = 0.9;
		fx.connect(master);

		// A dotted-eighth echo the plucked notes play through.
		echo = context.createGain();
		const delay = context.createDelay(1);
		delay.delayTime.value = STEP * 3;
		const feedback = context.createGain();
		feedback.gain.value = 0.32;
		const wet = context.createGain();
		wet.gain.value = 0.3;
		const soften = context.createBiquadFilter();
		soften.type = "lowpass";
		soften.frequency.value = 2400;
		echo.connect(music);
		echo.connect(delay).connect(soften).connect(feedback).connect(delay);
		soften.connect(wet).connect(music);

		noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
		const white = noise.getChannelData(0);
		for (let i = 0; i < white.length; i++) white[i] = Math.random() * 2 - 1;

		// The lab's ambience: brown noise under a low-pass, breathing on a slow swell.
		const brown = context.createBuffer(2, context.sampleRate * 4, context.sampleRate);
		for (let channel = 0; channel < 2; channel++) {
			const data = brown.getChannelData(channel);
			let value = 0;
			for (let i = 0; i < data.length; i++) {
				value = (value + 0.02 * (Math.random() * 2 - 1)) / 1.02;
				data[i] = value * 3.5;
			}
		}
		const source = context.createBufferSource();
		source.buffer = brown;
		source.loop = true;
		seaFilter = context.createBiquadFilter();
		seaFilter.type = "lowpass";
		seaFilter.frequency.value = 1400;
		seaFilter.Q.value = 0.4;
		const breathe = context.createGain();
		breathe.gain.value = 0.7;
		const lfo = context.createOscillator();
		lfo.frequency.value = 0.11;
		const depth = context.createGain();
		depth.gain.value = 0.3;
		lfo.connect(depth).connect(breathe.gain);
		sea = context.createGain();
		sea.gain.value = 0.14;
		source.connect(seaFilter).connect(breathe).connect(sea).connect(master);
		source.start();
		lfo.start();

		const drops = context.createBufferSource();
		drops.buffer = noise;
		drops.loop = true;
		const hiss = context.createBiquadFilter();
		hiss.type = "highpass";
		hiss.frequency.value = 3200;
		rain = context.createGain();
		rain.gain.value = 0;
		drops.connect(hiss).connect(rain).connect(master);
		drops.start();

		nextStep = context.currentTime + 0.3;
		timer = window.setInterval(schedule, 90);
		schedule();
	};

	const now = () => ctx?.currentTime ?? 0;
	const play = (make: (dest: AudioNode, at: number) => void) => {
		if (ctx && fx && !muted) make(fx, ctx.currentTime + 0.005);
	};

	document.addEventListener("visibilitychange", () => {
		if (!ctx) return;
		// A context that is closing or not yet allowed to start refuses: there is nothing to do about it.
		if (document.hidden) void ctx.suspend().catch(() => {});
		else if (!muted) void ctx.resume().catch(() => {});
	});

	return {
		/** Call from a tap or click: browsers only let sound start there. */
		async start() {
			if (!ctx) build();
			await ctx?.resume();
		},
		get muted() {
			return muted;
		},
		setMuted(value: boolean) {
			muted = value;
			if (ctx && master) master.gain.setTargetAtTime(value ? 0 : 0.9, ctx.currentTime, 0.08);
		},
		/** 0 by day, 1 at night: the tune quietens and the sea comes forward. */
		setNight(value: number) {
			night = value;
			if (ctx && music) music.gain.setTargetAtTime(0.85 - 0.25 * value, ctx.currentTime, 1);
		},
		/** Rain on the water, 0 to 1. */
		setRain(amount: number) {
			if (ctx && rain) rain.gain.setTargetAtTime(0.05 * amount, ctx.currentTime, 1.5);
		},
		/** Louder, brighter water on a rougher map. */
		setSea(calm: number) {
			if (!ctx || !sea || !seaFilter) return;
			sea.gain.setTargetAtTime(0.08 + 0.08 * calm, ctx.currentTime, 0.6);
			seaFilter.frequency.setTargetAtTime(700 + 900 * calm, ctx.currentTime, 0.6);
		},
		/** Loudest sample in the output right now, for checking that sound is running. */
		level() {
			if (!analyser) return 0;
			const data = new Float32Array(analyser.fftSize);
			analyser.getFloatTimeDomainData(data);
			return data.reduce((peak, v) => Math.max(peak, Math.abs(v)), 0);
		},
		ui: () => play((d, t) => note(d, t, 880, { gain: 0.05, decay: 0.07 })),
		choose: () =>
			play((d, t) => {
				kalimba(d, t, hz(0), 0.08);
				kalimba(d, t + 0.07, hz(7), 0.08);
			}),
		/** A pontoon sets off: a plop and a little wash. */
		tow: () =>
			play((d, t) => {
				note(d, t, 430, { gain: 0.16, decay: 0.14, slide: 150 });
				puff(d, t, 1400, { gain: 0.1, decay: 0.2 });
				puff(d, t + 0.05, 500, { gain: 0.07, decay: 0.5, type: "lowpass" });
			}),
		/** Hull meets hull. */
		dock: () =>
			play((d, t) => {
				note(d, t, 190, { type: "triangle", gain: 0.22, decay: 0.1, slide: 110 });
				puff(d, t, 2600, { gain: 0.08, decay: 0.03, q: 2 });
				kalimba(d, t + 0.06, hz(4), 0.06);
			}),
		/** A building goes up. */
		rise: () =>
			play((d, t) => {
				[0, 4, 7, 12].forEach((s, i) => kalimba(d, t + i * 0.085, hz(s), 0.07));
			}),
		plant: () =>
			play((d, t) => {
				puff(d, t, 900, { gain: 0.07, decay: 0.08 });
				kalimba(d, t + 0.02, hz(-5), 0.08);
				kalimba(d, t + 0.12, hz(0), 0.08);
			}),
		water: () =>
			play((d, t) => {
				for (let i = 0; i < 6; i++) {
					const f = 1300 + Math.random() * 1500;
					note(d, t + i * 0.035 + Math.random() * 0.02, f, { gain: 0.035, decay: 0.07, slide: f * 0.6 });
				}
				puff(d, t, 4200, { gain: 0.03, decay: 0.25, type: "highpass" });
			}),
		ripe: () =>
			play((d, t) => {
				note(d, t, hz(16), { gain: 0.04, decay: 0.7 });
				note(d, t, hz(28), { gain: 0.015, decay: 0.4 });
			}),
		/** A pop and two rising notes; quick harvests in a row climb the scale. */
		harvest: () =>
			play((d, t) => {
				combo = now() - lastHarvest < 2.5 ? Math.min(combo + 1, 6) : 0;
				lastHarvest = now();
				note(d, t, 320, { gain: 0.14, decay: 0.07, slide: 760 });
				kalimba(d, t + 0.05, hz(SCALE[5 + combo] ?? 0), 0.1);
				kalimba(d, t + 0.13, hz(SCALE[Math.min(7 + combo, SCALE.length - 1)] ?? 4), 0.1);
			}),
		/** Somebody talking: a run of blips, brighter when they're happy, low and slow when they're not. */
		babble: (mood: "happy" | "fine" | "sad") =>
			play((d, t) => {
				const [base, gap, range] = mood === "happy" ? [7, 0.075, 9] : mood === "sad" ? [-9, 0.13, 4] : [0, 0.095, 6];
				let at = t;
				for (let n = 0; n < 9; n++) {
					note(d, at, hz(base + Math.round(Math.random() * range)), { type: "triangle", gain: 0.07, decay: 0.07 });
					at += gap * (n % 3 === 2 ? 1.9 : 1);
				}
			}),
		/** The tug's horn. */
		horn: () =>
			play((d, t) => {
				note(d, t, 196, { type: "sawtooth", gain: 0.05, attack: 0.04, decay: 0.35 });
				note(d, t, 247, { type: "sawtooth", gain: 0.04, attack: 0.04, decay: 0.35 });
			}),
		lose: () =>
			play((d, t) => {
				[7, 4, 0, -5, -12].forEach((s2, i) => note(d, t + i * 0.28, hz(s2 - 12), { type: "triangle", gain: 0.11, decay: 0.6 }));
			}),
		/** A whale, far off: a long low note that bends. */
		whale: () =>
			play((d, t) => {
				if (!ctx) return;
				for (const [at, from, to] of [
					[0, 150, 92],
					[1.7, 110, 170],
					[3.2, 160, 80],
				] as const) {
					const osc = ctx.createOscillator();
					const amp = ctx.createGain();
					osc.type = "sine";
					osc.frequency.setValueAtTime(from, t + at);
					osc.frequency.exponentialRampToValueAtTime(to, t + at + 1.5);
					amp.gain.setValueAtTime(0, t + at);
					amp.gain.linearRampToValueAtTime(0.07, t + at + 0.5);
					amp.gain.exponentialRampToValueAtTime(0.0001, t + at + 1.7);
					osc.connect(amp).connect(echo ?? d);
					osc.start(t + at);
					osc.stop(t + at + 1.8);
				}
			}),
		/** Dolphins: quick clicks and a whistle. */
		dolphin: () =>
			play((d, t) => {
				for (let n = 0; n < 5; n++) note(d, t + n * 0.045, 3200 + Math.random() * 1600, { gain: 0.02, decay: 0.03 });
				note(d, t + 0.3, 2400, { gain: 0.025, attack: 0.03, decay: 0.28, slide: 4200 });
			}),
		/** Something large coming down on the water. */
		splash: (size = 1) =>
			play((d, t) => {
				puff(d, t, 900, { gain: 0.1 * size, decay: 0.5, type: "lowpass" });
				puff(d, t + 0.04, 3000, { gain: 0.05 * size, decay: 0.3, type: "highpass" });
			}),
		/** Payday. */
		coin: () =>
			play((d, t) => {
				note(d, t, hz(19), { gain: 0.035, decay: 0.12 });
				note(d, t + 0.06, hz(24), { gain: 0.035, decay: 0.2 });
			}),
		/** Not enough credits. */
		deny: () =>
			play((d, t) => {
				note(d, t, 150, { type: "triangle", gain: 0.13, decay: 0.09 });
				note(d, t + 0.11, 132, { type: "triangle", gain: 0.13, decay: 0.12 });
			}),
		hello: () =>
			play((d, t) => {
				note(d, t, 260, { type: "triangle", gain: 0.1, decay: 0.05 });
				note(d, t + 0.09, 260, { type: "triangle", gain: 0.1, decay: 0.05 });
				kalimba(d, t + 0.2, hz(9), 0.05);
			}),
		/** Dawn, and breakfast went round. */
		dawn: () =>
			play((d, t) => {
				[-5, 0, 4, 7].forEach((s, i) => kalimba(d, t + i * 0.16, hz(s), 0.07));
			}),
		hungry: () =>
			play((d, t) => {
				[9, 5, 2].forEach((s, i) => note(d, t + i * 0.2, hz(s - 12), { type: "triangle", gain: 0.1, decay: 0.35 }));
			}),
		castOff: () =>
			play((d, t) => {
				note(d, t, 300, { type: "triangle", gain: 0.14, decay: 0.5, slide: 110 });
				puff(d, t + 0.1, 600, { gain: 0.1, decay: 0.7, type: "lowpass" });
			}),
		dusk: () =>
			play((d, t) => {
				[12, 7, 4].forEach((s, i) => note(d, t + i * 0.22, hz(s), { gain: 0.035, decay: 0.8 }));
			}),
		win: () =>
			play((d, t) => {
				[0, 4, 7, 12, 16, 19, 24].forEach((s, i) => kalimba(d, t + i * 0.11, hz(s), 0.11));
				[0, 7, 16].forEach((s) => note(d, t + 0.8, hz(s - 12), { type: "triangle", gain: 0.06, attack: 0.2, decay: 2.2 }));
			}),
		/** A swimmer going in: a slap and the fizz after it. */
		plunge: (size = 1) =>
			play((d, t) => {
				puff(d, t, 700, { gain: 0.14 * size, decay: 0.35, type: "lowpass" });
				puff(d, t + 0.05, 2600, { gain: 0.06 * size, decay: 0.5, type: "highpass" });
			}),
		/** Coming up for air. */
		breath: () =>
			play((d, t) => {
				puff(d, t, 1800, { gain: 0.07, decay: 0.3, q: 0.7 });
				puff(d, t + 0.34, 900, { gain: 0.05, decay: 0.4, q: 0.7 });
			}),
		/** Breath nearly gone: two low thumps, a heart. */
		gasp: () =>
			play((d, t) => {
				note(d, t, 70, { gain: 0.2, decay: 0.16 });
				note(d, t + 0.22, 62, { gain: 0.16, decay: 0.2 });
			}),
		/** Something taken up and put in the bag. */
		pickup: (kind = "") =>
			play((d, t) => {
				// Each kind has its own two notes; the heavy things a knock under them, the wet ones a slap.
				const at = Math.max(0, ["wood", "scrap", "stone", "shell", "kelp", "ore", "pearl", "fish", "fruit"].indexOf(kind));
				const [low, high] = [[7, 12], [5, 9], [3, 7], [9, 14], [6, 11], [2, 5], [12, 16], [8, 10], [10, 13]][at] ?? [7, 12];
				kalimba(d, t, hz(low ?? 7), 0.06);
				kalimba(d, t + 0.07, hz(high ?? 12), 0.06);
				if (kind === "ore" || kind === "stone" || kind === "scrap") note(d, t, 140, { type: "triangle", gain: 0.12, decay: 0.08, slide: 90 });
				if (kind === "fish" || kind === "kelp") puff(d, t, 1500, { gain: 0.06, decay: 0.12 });
			}),
		/** A stroke of work under the hand: a cut, a pry, a wrench. */
		work: () =>
			play((d, t) => {
				puff(d, t, 2100, { gain: 0.05, decay: 0.06, q: 3 });
				note(d, t + 0.02, 240, { type: "triangle", gain: 0.05, decay: 0.05, slide: 170 });
			}),
		/** A platform seats against its neighbours: a heavy knock, then the couplings going home. */
		seat: () =>
			play((d, t) => {
				note(d, t, 120, { type: "triangle", gain: 0.28, decay: 0.22, slide: 70 });
				puff(d, t, 600, { gain: 0.12, decay: 0.25, type: "lowpass" });
				for (let n = 0; n < 3; n++) note(d, t + 0.28 + n * 0.11, 900 - n * 120, { type: "square", gain: 0.035, decay: 0.03 });
			}),
		/** The moment to strike: one bright rising tick. */
		cue: () =>
			play((d, t) => {
				note(d, t, 660, { gain: 0.11, decay: 0.09, slide: 1320 });
			}),
		/** A blow landed on a shark: a thud and a rush of water; a clean one rings. */
		strike: (clean = false) =>
			play((d, t) => {
				note(d, t, 150, { type: "triangle", gain: 0.24, decay: 0.12, slide: 80 });
				puff(d, t, 900, { gain: 0.16, decay: 0.3, type: "lowpass" });
				if (clean) kalimba(d, t + 0.03, hz(14), 0.08);
			}),
		/** A flame catching. */
		flare: () =>
			play((d, t) => {
				puff(d, t, 500, { gain: 0.1, decay: 0.5, type: "lowpass" });
				puff(d, t + 0.1, 3000, { gain: 0.03, decay: 0.3, type: "highpass" });
			}),
		/** A conch blown. */
		conch: () =>
			play((d, t) => {
				note(d, t, 233, { type: "triangle", gain: 0.12, attack: 0.15, decay: 1.2, slide: 247 });
				note(d, t, 349, { gain: 0.05, attack: 0.2, decay: 1.1 });
			}),
		/** A shark has noticed: a low string, twice, rising. */
		fin: (close = false) =>
			play((d, t) => {
				for (let n = 0; n < (close ? 4 : 2); n++) {
					note(d, t + n * (close ? 0.2 : 0.42), 82, { type: "sawtooth", gain: 0.06, decay: 0.18 });
					note(d, t + n * (close ? 0.2 : 0.42) + (close ? 0.1 : 0.21), 87, { type: "sawtooth", gain: 0.06, decay: 0.18 });
				}
			}),
		/** A bite, or a blow. */
		bite: () =>
			play((d, t) => {
				puff(d, t, 500, { gain: 0.3, decay: 0.2, type: "lowpass" });
				note(d, t, 190, { type: "sawtooth", gain: 0.12, decay: 0.3, slide: 60 });
				puff(d, t + 0.08, 3200, { gain: 0.08, decay: 0.4, type: "highpass" });
			}),
		/** Eating. */
		munch: () =>
			play((d, t) => {
				for (let n = 0; n < 3; n++) puff(d, t + n * 0.13, 1300, { gain: 0.07, decay: 0.07, q: 2 });
			}),
		/** Dusk on the shore: something waking in the trees. */
		eerie: () =>
			play((d, t) => {
				note(d, t, 196, { gain: 0.05, attack: 0.5, decay: 2.2, slide: 185 });
				note(d, t + 0.3, 277, { gain: 0.035, attack: 0.6, decay: 2.2, slide: 262 });
			}),
		/** A torch guttering: the flame catches at nothing, sputters, and drops. Harder the nearer its end (`gone` 0 to 1). */
		gutter: (gone = 0.5) =>
			play((d, t) => {
				for (let n = 0; n < 2 + Math.round(gone * 2); n++) puff(d, t + n * 0.07 + Math.random() * 0.03, 1800 + Math.random() * 1400, { gain: 0.035 + 0.03 * gone, decay: 0.05, q: 1.5 });
				puff(d, t + 0.05, 320, { gain: 0.05 + 0.05 * gone, decay: 0.35, type: "lowpass" });
			}),
		/** A light going out: a last hiss and a low drop. */
		snuff: () =>
			play((d, t) => {
				puff(d, t, 4200, { gain: 0.07, decay: 0.5, type: "highpass" });
				note(d, t, 147, { gain: 0.06, attack: 0.02, decay: 0.9, slide: 73 });
			}),
		/** Thunder: a crack, then the roll after it. `near` 0 far off to 1 overhead. */
		thunder: (near = 0.6) =>
			play((d, t) => {
				const late = 0.15 + (1 - near) * 1.2;
				if (near > 0.5) puff(d, t + late, 2600, { gain: 0.16 * near, decay: 0.12, type: "highpass" });
				puff(d, t + late + 0.03, 240, { gain: 0.3 + 0.25 * near, decay: 1.1, type: "lowpass" });
				for (let n = 0; n < 5; n++) puff(d, t + late + 0.3 + n * 0.42 + Math.random() * 0.15, 150 - n * 14, { gain: (0.22 + 0.12 * near) * (1 - n * 0.16), decay: 0.9, type: "lowpass" });
				note(d, t + late, 52, { gain: 0.1 + 0.08 * near, attack: 0.05, decay: 2.4, slide: 34 });
			}),
		/** A seaplane's engine over `seconds`: it rises as it comes, falls away past, and `level` (0 to 1) is how near the pass is. */
		engine: (seconds = 4, level = 1) =>
			play((d, t) => {
				if (!ctx) return;
				const amp = ctx.createGain();
				const tone = ctx.createBiquadFilter();
				tone.type = "lowpass";
				tone.frequency.setValueAtTime(500, t);
				tone.frequency.linearRampToValueAtTime(1500, t + seconds * 0.5);
				tone.frequency.linearRampToValueAtTime(420, t + seconds);
				amp.gain.setValueAtTime(0.0001, t);
				amp.gain.exponentialRampToValueAtTime(0.085 * level, t + seconds * 0.5);
				amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
				// A radial's beat: two saws a few cycles apart, sliding down as it goes past.
				for (const [freq, type] of [[92, "sawtooth"], [97, "sawtooth"], [184, "square"]] as const) {
					const osc = ctx.createOscillator();
					osc.type = type;
					osc.frequency.setValueAtTime(freq * 1.06, t);
					osc.frequency.linearRampToValueAtTime(freq * 1.1, t + seconds * 0.45);
					osc.frequency.linearRampToValueAtTime(freq * 0.88, t + seconds * 0.62);
					osc.frequency.linearRampToValueAtTime(freq * 0.84, t + seconds);
					osc.connect(tone);
					osc.start(t);
					osc.stop(t + seconds + 0.05);
				}
				tone.connect(amp).connect(d);
			}),
		/** A level gained. */
		levelUp: () =>
			play((d, t) => {
				[4, 7, 12, 16].forEach((s, i) => kalimba(d, t + i * 0.08, hz(s), 0.07));
			}),
		stop() {
			clearInterval(timer);
		},
	};
};

export type GameAudio = ReturnType<typeof createAudio>;
