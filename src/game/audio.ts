/**
 * Everything you hear, synthesised: the sea (the lab's Descent ambience: brown noise breathing on a slow swell),
 * the music (music.ts: a piece for each mood the game is in), the air of the place (ambience.ts) and the game's
 * sound effects. There is not a recording in it.
 *
 * The mix: four buses (`music`, `world`, `ambience`, `ui`), each with a level of its own, into one limiter and
 * the master. The world and the ambience go through the place they are heard in (`setSpace`): a low-pass that
 * shuts as walls or water come between, and a send to one reverb. A sound made somewhere in the world is given
 * that place and heard from where the camera is; the sounds of the interface are not. Speech, thunder, a shark
 * and the plane push the music and the ambience down for a moment (`duck`).
 */
import { createAmbience, STILL, type AmbienceState, type AmbientShot, type GameAmbience } from "./ambience";
import { createMusic, type GameMusic, type Mood } from "./music";

const BPM = 84;
const STEP = 60 / BPM / 4;

/** C major pentatonic across two octaves, as semitones from C5: what a run of harvest chimes climbs. */
const SCALE = [-12, -10, -8, -5, -3, 0, 2, 4, 7, 9, 12, 14] as const;

const hz = (semitones: number, base = 523.25) => base * 2 ** (semitones / 12);
const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, Number.isFinite(v) ? v : low));

export type Bus = "music" | "world" | "ambience" | "ui";
/** The three levels a player sets: the effects are the world's sounds and the interface's together. */
export type Level = "music" | "effects" | "ambience";
export type SpaceKind = "open" | "room" | "dome" | "under";
/** Where the listener is: out in the open, in a steel room under the decks, in a glass dome, or under the water (and how far, in units). */
export interface Space {
	kind: SpaceKind;
	depth?: number;
}
export interface Point {
	x: number;
	y: number;
	z: number;
}
/** What is underfoot: a plank deck, steel (the rooms under the decks, the domes), sand ashore, a deck in the rain. */
export type Surface = "plank" | "steel" | "sand" | "wet";
/** Another boat under way near by: where it is, how hard its motor is working (0 to 1) and what kind it is. */
export interface BoatHeard extends Point {
	id: string;
	level: number;
	kind: "tug" | "skiff" | "sub";
}

/**
 * What each place does to what is heard in it: where the low-pass over the world sits (Hz), how much goes to the
 * reverb, how much of the sea comes through, and what the rain is (a hiss in the open, a drumming overhead).
 */
export const SPACES: Record<SpaceKind, { cutoff: number; send: number; sea: number; hiss: number; drum: number }> = {
	open: { cutoff: 20000, send: 0, sea: 1, hiss: 1, drum: 0 },
	room: { cutoff: 2500, send: 0.22, sea: 0.5, hiss: 0, drum: 1 },
	dome: { cutoff: 3200, send: 0.3, sea: 0.45, hiss: 0, drum: 0.35 },
	under: { cutoff: 500, send: 0.35, sea: 0.6, hiss: 0, drum: 0 },
};
/** The low-pass for a place: under the water it shuts further the deeper one goes. */
export const cutoffFor = (space: Space) => (space.kind === "under" ? Math.max(180, 500 / (1 + 0.22 * Math.max(0, space.depth ?? 0))) : SPACES[space.kind].cutoff);
/** How long each place rings (seconds), and how dull its ring is (the low-pass on the noise it is made of, Hz). */
export const REVERBS: Record<Exclude<SpaceKind, "open">, { seconds: number; tone: number }> = {
	room: { seconds: 0.4, tone: 5200 },
	dome: { seconds: 1.2, tone: 7500 },
	under: { seconds: 2.5, tone: 900 },
};

/** A sound made at a place is at its full level within this far of the ear, and is not played at all beyond the second. */
const REF_DISTANCE = 2;
const MAX_DISTANCE = 40;
/** How many single sounds may be sounding at once. */
export const VOICES = { desktop: 24, phone: 12 } as const;
/** How far a sound's pitch and level are let wander each time it is played, at a spread of 1. */
const DETUNE = 0.03;
const SOFTEN = 0.15;
/** For the other boats' motors: the speed of sound, in units a second. Slow, so that a boat going by is heard to. */
const SOUND_SPEED = 40;

/**
 * Each single sound's place in the mix. `bus`: "ui" for what is said to the player, not made in the world.
 * `priority`: when too much is sounding the lowest goes first (3: a shark, a bite, the last of the breath, the
 * moment to strike). `gap`: the least time, in seconds, between two of the same. `spread`: how much its pitch and
 * level wander (0 for what must be the same every time). `ref`: how far it carries at its full level.
 */
interface Sound {
	bus?: "ui";
	priority?: number;
	gap?: number;
	spread?: number;
	ref?: number;
}
const GAP = 0.025;
const TUNED = 0.12;
export const SOUNDS: Record<string, Sound> = {
	ui: { bus: "ui", priority: 2, gap: 0.06, spread: 0.3 },
	choose: { bus: "ui", priority: 2, spread: TUNED },
	deny: { bus: "ui", priority: 2, gap: 0.15, spread: 0.3 },
	coin: { bus: "ui", priority: 2, spread: TUNED },
	hello: { bus: "ui", spread: TUNED },
	dawn: { bus: "ui", spread: TUNED },
	dusk: { bus: "ui", spread: TUNED },
	hungry: { bus: "ui", priority: 2, spread: TUNED },
	lowFuel: { bus: "ui", priority: 2, gap: 1, spread: TUNED },
	stall: { bus: "ui", priority: 2, gap: 1, spread: 0.3 },
	pour: { bus: "ui", gap: 0.3, spread: 0.5 },
	lose: { bus: "ui", priority: 2, spread: 0 },
	win: { bus: "ui", priority: 2, spread: 0 },
	levelUp: { bus: "ui", priority: 2, spread: 0 },
	ripe: { bus: "ui", priority: 0, spread: TUNED },
	harvest: { bus: "ui", priority: 2, spread: TUNED },
	pickup: { bus: "ui", priority: 2, spread: TUNED },
	babble: { bus: "ui", priority: 2, gap: 0.3, spread: 0.6 },
	eerie: { bus: "ui", spread: TUNED },
	gasp: { bus: "ui", priority: 3, spread: 0.3 },
	cue: { bus: "ui", priority: 3, spread: 0 },
	fin: { priority: 3, spread: 0, ref: 8 },
	bite: { priority: 3, ref: 6 },
	strike: { priority: 2, ref: 5 },
	thunder: { priority: 2, gap: 0.5 },
	engine: { priority: 2, ref: 30, spread: 0.3 },
	horn: { priority: 2, ref: 8, spread: 0.3 },
	conch: { priority: 2, spread: 0.3 },
	whale: { ref: 14, gap: 2, spread: 0.6 },
	dolphin: { ref: 6 },
	splash: { gap: 0.08, ref: 3 },
	plunge: { priority: 2 },
	breath: { priority: 2 },
	seat: { priority: 2, ref: 5 },
	dock: { priority: 2, ref: 4 },
	rise: { ref: 5, spread: TUNED },
	tow: { ref: 4 },
	castOff: { ref: 4 },
	plant: { gap: 0.05, ref: 3, spread: 0.5 },
	work: { gap: 0.05 },
	water: { ref: 3 },
	step: { priority: 0, gap: 0.12, spread: 2 },
	stroke: { priority: 0, gap: 0.25, spread: 1.5 },
	bubbles: { priority: 0, gap: 0.4, spread: 2 },
	rung: { priority: 0, gap: 0.1, spread: 1.5 },
	land: { gap: 0.15 },
	gull: { priority: 0, gap: 2, ref: 6, spread: 2 },
	creak: { priority: 0, gap: 2, ref: 6, spread: 2.5 },
	crackle: { priority: 0, gap: 0.08, spread: 3 },
	// The sea's legends (mythworld.ts): each from where it is, and the large ones heard from far off.
	mythStir: { gap: 0.9, ref: 6, spread: 1.5 },
	mythHeave: { priority: 2, ref: 10, spread: 0.3 },
	mythRear: { priority: 2, gap: 0.5, ref: 8, spread: 0.3 },
	mythSlam: { priority: 2, gap: 0.3, ref: 8 },
	mythGroan: { priority: 2, gap: 2, ref: 14, spread: 0.4 },
	mythCoils: { gap: 3, ref: 16, spread: 0.5 },
	mythBlow: { gap: 2, ref: 12, spread: 0.6 },
	mythShudder: { priority: 2, gap: 2, ref: 12 },
	mythWash: { priority: 2, gap: 2, ref: 14 },
	mythSong: { gap: 4, ref: 9, spread: 0.2 },
	mythBell: { gap: 4, ref: 18, spread: 0.1 },
	mythCreak: { priority: 0, gap: 3, ref: 12, spread: 2 },
	mythCorposant: { priority: 0, gap: 1, ref: 4, spread: 2 },
};

export interface AudioOptions {
	/** Makes the context: a test hands in one that makes no sound. */
	context?: () => AudioContext;
	/** The time, in seconds, that the gaps between repeats of a sound are counted by. */
	clock?: () => number;
	/** A phone: half the voices, and never the costly panning. */
	phone?: boolean;
	/** Head-shaped panning for placed sounds, in place of plain left and right. */
	hrtf?: boolean;
	random?: () => number;
}

const asked = () => (typeof location === "undefined" ? new URLSearchParams() : new URLSearchParams(location.search));

export const createAudio = (options: AudioOptions = {}) => {
	const page = typeof document === "undefined" ? null : document;
	const random = options.random ?? Math.random;
	const clock = options.clock ?? (() => performance.now() / 1000);
	const phone = options.phone ?? (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches);
	let hrtf = !phone && (options.hrtf ?? asked().has("hrtf"));
	const cap = phone ? VOICES.phone : VOICES.desktop;

	let ctx: AudioContext | null = null;
	let master: GainNode | null = null;
	/** The music as the game sets it (quieter at night), before the ducking and the player's own level. */
	let music: GainNode | null = null;
	let echo: GainNode | null = null;
	let sea: GainNode | null = null;
	let seaFilter: BiquadFilterNode | null = null;
	let noise: AudioBuffer | null = null;
	let analyser: AnalyserNode | null = null;
	/** What the world's sounds, the ambience and the interface's are played into. */
	let world: GainNode | null = null;
	let ambienceIn: GainNode | null = null;
	let uiIn: GainNode | null = null;
	/** Each bus's last gain before the limiter: the player's own level for it. */
	let out: Record<Bus, GainNode> | null = null;
	let ducks: { music: GainNode; ambience: GainNode } | null = null;
	let filters: { world: BiquadFilterNode; ambience: BiquadFilterNode } | null = null;
	let reverb: { send: GainNode; room: ConvolverNode; impulses: Record<Exclude<SpaceKind, "open">, AudioBuffer> } | null = null;
	let rain: { hiss: GainNode; drum: GainNode } | null = null;
	let air: GameAmbience | null = null;

	let muted = false;
	let paused = false;
	let combo = 0;
	let lastHarvest = 0;
	let tunes: GameMusic | null = null;
	let hum: { amp: GainNode; tone: BiquadFilterNode; oscs: OscillatorNode[]; kind: "tug" | "skiff" | "sub" | "electric" } | null = null;
	let mood: Mood = "harbour";
	let danger = 0;
	const levels: Record<Level, number> = { music: 1, effects: 1, ambience: 1 };
	let space: Required<Space> = { kind: "open", depth: 0 };
	let cutoff = SPACES.open.cutoff;
	let send = 0;
	/** Which place's ring the reverb holds, and when it is to be changed for the one wanted (the send is shut first). */
	let ringing: SpaceKind = "open";
	let swapAt = Infinity;
	let calm = 0.75;
	let raining = 0;
	let ducked = { amount: 0, until: 0 };
	const ear: Point = { x: 0, y: 0, z: 0 };
	let weather: AmbienceState = STILL;
	let frameAt = 0;

	/** The single sounds now sounding, and those cut short to make room, until they have died away. */
	interface Voice {
		name: string;
		priority: number;
		until: number;
		out: GainNode;
		pan: PannerNode | null;
	}
	let voices: Voice[] = [];
	let dying: Voice[] = [];
	const counts: Record<string, number> = {};
	const lastAt = new Map<string, number>();
	let last = "";
	let dropped = 0;
	/** How this playing of a sound differs from the last: its pitch, as a ratio, and its level. */
	let vary = { rate: 1, level: 1 };
	/** When the sound now being made will have died away. */
	let reach = 0;
	const lasts = (until: number) => {
		reach = Math.max(reach, until);
	};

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
		osc.frequency.setValueAtTime(freq * vary.rate, at);
		if (slide) osc.frequency.exponentialRampToValueAtTime(slide * vary.rate, at + decay);
		amp.gain.setValueAtTime(0, at);
		amp.gain.linearRampToValueAtTime(gain * vary.level, at + attack);
		amp.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
		osc.connect(amp).connect(dest);
		osc.start(at);
		osc.stop(at + attack + decay + 0.05);
		lasts(at + attack + decay + 0.05);
	};

	/** A filtered puff of noise: splashes, shakers, sprinkles. */
	const puff = (dest: AudioNode, at: number, freq: number, { gain = 0.1, decay = 0.15, q = 1, type = "bandpass" as BiquadFilterType } = {}) => {
		if (!ctx || !noise) return;
		const source = ctx.createBufferSource();
		source.buffer = noise;
		const filter = ctx.createBiquadFilter();
		filter.type = type;
		filter.frequency.value = freq * vary.rate;
		filter.Q.value = q;
		const amp = ctx.createGain();
		amp.gain.setValueAtTime(gain * vary.level, at);
		amp.gain.exponentialRampToValueAtTime(0.0001, at + decay);
		source.connect(filter).connect(amp).connect(dest);
		source.start(at, random() * 1.5);
		source.stop(at + decay + 0.05);
		lasts(at + decay + 0.05);
	};

	/** A thumb-piano pluck: a sine with a short bright overtone. */
	const kalimba = (dest: AudioNode, at: number, freq: number, gain = 0.11) => {
		note(dest, at, freq, { gain, decay: 0.9 });
		note(dest, at, freq * 3, { gain: gain * 0.22, decay: 0.12 });
		note(dest, at, freq * 5.4, { gain: gain * 0.08, decay: 0.05 });
	};

	/** A place's ring: noise dulled and left to die away over `seconds`, a little different in each ear. */
	const impulse = (context: AudioContext, seconds: number, tone: number) => {
		const length = Math.max(1, Math.round(context.sampleRate * seconds));
		const buffer = context.createBuffer(2, length, context.sampleRate);
		const keep = 1 - Math.exp((-2 * Math.PI * tone) / context.sampleRate);
		for (let channel = 0; channel < 2; channel++) {
			const data = buffer.getChannelData(channel);
			let value = 0;
			for (let i = 0; i < length; i++) {
				value += keep * (Math.random() * 2 - 1 - value);
				// Down sixty decibels by its end, and nothing in the first instant: what is heard first is the sound itself.
				data[i] = value * Math.exp((-6.9 * i) / length) * Math.min(1, i / (context.sampleRate * 0.004));
			}
		}
		return buffer;
	};

	const applyLevels = () => {
		if (!ctx || !out) return;
		const t = ctx.currentTime;
		// Under the Menu the world stands still and says nothing; the music stays, further off.
		out.music.gain.setTargetAtTime(levels.music * (paused ? 0.45 : 1), t, 0.15);
		out.world.gain.setTargetAtTime(levels.effects * (paused ? 0 : 1), t, 0.08);
		out.ambience.gain.setTargetAtTime(levels.ambience * (paused ? 0 : 1), t, 0.2);
		out.ui.gain.setTargetAtTime(levels.effects, t, 0.05);
	};

	/** The sea and the rain as this place lets them be heard. */
	const applyBeds = (seconds = 0.6) => {
		if (!ctx || !sea || !seaFilter || !rain) return;
		const t = ctx.currentTime;
		const here = SPACES[space.kind];
		sea.gain.setTargetAtTime((0.08 + 0.08 * calm) * here.sea, t, seconds);
		seaFilter.frequency.setTargetAtTime(700 + 900 * calm, t, seconds);
		rain.hiss.gain.setTargetAtTime(0.05 * raining * here.hiss, t, seconds * 2);
		rain.drum.gain.setTargetAtTime(0.09 * raining * here.drum, t, seconds * 2);
	};

	const applySpace = () => {
		if (!ctx || !filters || !reverb) return;
		const t = ctx.currentTime;
		cutoff = cutoffFor(space);
		filters.world.frequency.setTargetAtTime(cutoff, t, 0.12);
		filters.ambience.frequency.setTargetAtTime(cutoff, t, 0.12);
		send = SPACES[space.kind].send;
		if (space.kind !== "open" && ringing !== space.kind) {
			// Another room's ring: the send is shut for a moment while one is changed for the other.
			reverb.send.gain.setTargetAtTime(0, t, 0.03);
			swapAt = t + 0.15;
		} else if (swapAt === Infinity) reverb.send.gain.setTargetAtTime(send, t, 0.15);
	};

	const build = () => {
		const context = options.context ? options.context() : new AudioContext();
		ctx = context;
		master = context.createGain();
		master.gain.value = muted ? 0 : 0.9;
		analyser = context.createAnalyser();
		master.connect(analyser).connect(context.destination);

		// Everything goes through one limiter, so that a storm, a shark and a level gained together do not clip.
		const limiter = context.createDynamicsCompressor();
		limiter.threshold.value = -9;
		limiter.knee.value = 6;
		limiter.ratio.value = 12;
		limiter.attack.value = 0.003;
		limiter.release.value = 0.25;
		limiter.connect(master);

		const level = (value: number) => {
			const g = context.createGain();
			g.gain.value = value;
			g.connect(limiter);
			return g;
		};
		out = { music: level(levels.music), world: level(levels.effects), ambience: level(levels.ambience), ui: level(levels.effects) };
		const pass = () => {
			const f = context.createBiquadFilter();
			f.type = "lowpass";
			f.frequency.value = cutoff;
			f.Q.value = 0.5;
			return f;
		};
		filters = { world: pass(), ambience: pass() };
		ducks = { music: context.createGain(), ambience: context.createGain() };

		music = context.createGain();
		music.gain.value = 0.85;
		music.connect(ducks.music).connect(out.music);
		world = context.createGain();
		world.gain.value = 0.9;
		world.connect(filters.world).connect(out.world);
		ambienceIn = context.createGain();
		ambienceIn.connect(filters.ambience).connect(ducks.ambience).connect(out.ambience);
		uiIn = context.createGain();
		uiIn.gain.value = 0.9;
		uiIn.connect(out.ui);

		// One reverb for whatever place this is: the world's sounds, as the place has dulled them, are sent to it.
		const sendGain = context.createGain();
		sendGain.gain.value = 0;
		const room = context.createConvolver();
		const impulses = { room: impulse(context, REVERBS.room.seconds, REVERBS.room.tone), dome: impulse(context, REVERBS.dome.seconds, REVERBS.dome.tone), under: impulse(context, REVERBS.under.seconds, REVERBS.under.tone) };
		filters.world.connect(sendGain).connect(room).connect(out.world);
		reverb = { send: sendGain, room, impulses };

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
		source.connect(seaFilter).connect(breathe).connect(sea).connect(ambienceIn);
		source.start();
		lfo.start();

		// Rain: in the open a hiss on the water; under a roof the same rain drumming on it.
		const drops = context.createBufferSource();
		drops.buffer = noise;
		drops.loop = true;
		const hiss = context.createBiquadFilter();
		hiss.type = "highpass";
		hiss.frequency.value = 3200;
		const drumming = context.createBiquadFilter();
		drumming.type = "bandpass";
		drumming.frequency.value = 680;
		drumming.Q.value = 1.1;
		rain = { hiss: context.createGain(), drum: context.createGain() };
		rain.hiss.gain.value = 0;
		rain.drum.gain.value = 0;
		drops.connect(hiss).connect(rain.hiss).connect(ambienceIn);
		drops.connect(drumming).connect(rain.drum).connect(ambienceIn);
		drops.start();

		air = createAmbience(context, ambienceIn, { white: noise, brown }, ambient, random);

		// The music: pieces for each mood the game is in (music.ts), in place of the one small tune this file played.
		tunes = createMusic(context, music, echo);
		tunes.setMood(mood);
		tunes.setDanger(danger);
		tunes.start();

		applyBeds(0.05);
		applySpace();
		// A phone call, another tab taking the sound, the system putting the page to sleep: when the context stops
		// without being asked to, the next touch or key starts it again.
		context.onstatechange = () => {
			if (context.state !== "running" && wanted()) arm();
		};
		sync();
	};

	/** Whether sound should be running at all: not when it is off, nor when the page is not being looked at. */
	const wanted = () => !muted && !(page?.hidden ?? false);
	let armed = false;
	const arm = () => {
		if (armed || !page) return;
		armed = true;
		const wake = () => {
			armed = false;
			page.removeEventListener("pointerdown", wake, true);
			page.removeEventListener("keydown", wake, true);
			if (ctx && wanted()) void ctx.resume().catch(() => {});
		};
		page.addEventListener("pointerdown", wake, true);
		page.addEventListener("keydown", wake, true);
	};
	let sleep: ReturnType<typeof setTimeout> | undefined;
	/** Runs the context when sound is wanted and stops it when it is not, so that a muted game costs nothing. */
	const sync = () => {
		if (!ctx) return;
		if (sleep !== undefined) clearTimeout(sleep);
		sleep = undefined;
		const context = ctx;
		// A context that is closing or not yet allowed to start refuses: the next touch tries again.
		if (wanted()) {
			if (context.state !== "running") void context.resume().catch(() => arm());
		} else if (page?.hidden) void context.suspend().catch(() => {});
		// Sound turned off: once it has faded.
		else
			sleep = setTimeout(() => {
				sleep = undefined;
				if (!wanted()) void context.suspend().catch(() => {});
			}, 400);
	};

	const now = () => ctx?.currentTime ?? 0;
	const farFrom = (at: Point) => Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z);

	/** Lets go of the sounds that have died away. */
	const prune = (t: number) => {
		const live = (voice: Voice) => {
			if (voice.until > t) return true;
			voice.out.disconnect();
			voice.pan?.disconnect();
			return false;
		};
		voices = voices.filter(live);
		dying = dying.filter(live);
	};

	/**
	 * Plays a single sound, if it may be: not the same one again too soon, not from too far off, and not when
	 * everything that can sound at once already is and all of it matters more. `at` is where in the world it is made;
	 * without it, it is heard as it is. `make` builds it into `dest`, starting at `t`.
	 */
	const play = (name: string, make: (dest: AudioNode, at: number) => void, at?: Point | null) => {
		const spec = SOUNDS[name] ?? {};
		const wall = clock();
		if (wall - (lastAt.get(name) ?? -Infinity) < (spec.gap ?? GAP)) return false;
		lastAt.set(name, wall);
		counts[name] = (counts[name] ?? 0) + 1;
		last = name;
		if (!ctx || !world || !uiIn || muted) return false;
		const t = ctx.currentTime;
		prune(t);
		const placed = at && spec.bus !== "ui" ? at : null;
		const ref = spec.ref ?? REF_DISTANCE;
		if (placed && farFrom(placed) > (MAX_DISTANCE * ref) / REF_DISTANCE) return false;
		const priority = spec.priority ?? 1;
		if (voices.length >= cap) {
			// The least of what is sounding gives way, the oldest first; a newcomer that is less than all of it is not played.
			let least = voices[0]!;
			for (const voice of voices) if (voice.priority < least.priority) least = voice;
			if (least.priority > priority) {
				dropped++;
				return false;
			}
			least.out.gain.setTargetAtTime(0, t, 0.015);
			least.until = t + 0.12;
			voices = voices.filter((voice) => voice !== least);
			dying.push(least);
			dropped++;
		}
		const dest = ctx.createGain();
		let pan: PannerNode | null = null;
		if (placed) {
			pan = ctx.createPanner();
			pan.panningModel = hrtf ? "HRTF" : "equalpower";
			pan.distanceModel = "inverse";
			pan.refDistance = ref;
			pan.maxDistance = (MAX_DISTANCE * ref) / REF_DISTANCE;
			pan.rolloffFactor = 1;
			pan.positionX.value = placed.x;
			pan.positionY.value = placed.y;
			pan.positionZ.value = placed.z;
			dest.connect(pan).connect(world);
		} else dest.connect(spec.bus === "ui" ? uiIn : world);
		const spread = spec.spread ?? 1;
		vary = { rate: 1 + (random() * 2 - 1) * DETUNE * spread, level: Math.max(0.3, 1 - random() * SOFTEN * spread) };
		reach = t;
		try {
			make(dest, t + 0.005);
		} finally {
			vary = { rate: 1, level: 1 };
		}
		voices.push({ name, priority, until: Math.max(reach, t + 0.05) + 0.1, out: dest, pan });
		return true;
	};

	/** A sound the music played for us is counted as played all the same. */
	const count = (name: string) => {
		counts[name] = (counts[name] ?? 0) + 1;
		last = name;
	};

	/** Pushes the music and the ambience down by `amount` (0 to 1) for `seconds`, so that something can be heard over them. */
	const duck = (amount: number, seconds: number) => {
		if (!ctx || !ducks) return;
		const t = ctx.currentTime;
		const live = t < ducked.until;
		const depth = clamp(live ? Math.max(amount, ducked.amount) : amount, 0, 0.9);
		const until = Math.max(live ? ducked.until : 0, t + seconds);
		ducked = { amount: depth, until };
		for (const [param, share] of [
			[ducks.music.gain, 1],
			[ducks.ambience.gain, 0.7],
		] as const) {
			param.cancelScheduledValues(t);
			param.setTargetAtTime(1 - depth * share, t, 0.06);
			param.setTargetAtTime(1, until, 0.5);
		}
	};

	/** A point `far` from the ear on a compass bearing, `up` above it. */
	const around = (bearing: number, far: number, up = 0): Point => ({ x: ear.x + Math.cos(bearing) * far, y: ear.y + up, z: ear.z + Math.sin(bearing) * far });

	/** The ambience's own single sounds: a gull, the ice, a spit from a fire. */
	function ambient(name: AmbientShot, bearing: number, far: number, level: number) {
		if (name === "gull")
			play(
				name,
				(d, t) => {
					const calls = 2 + Math.floor(random() * 3);
					for (let n = 0; n < calls; n++) {
						const at = t + n * 0.27 + (n ? random() * 0.05 : 0);
						note(d, at, 1380, { gain: 0.03 * level, attack: 0.04, decay: n === 0 ? 0.3 : 0.17, slide: 930 });
						note(d, at, 2070, { gain: 0.006 * level, attack: 0.04, decay: 0.12, slide: 1400 });
					}
				},
				around(bearing, far, 1.5),
			);
		else if (name === "creak")
			play(
				name,
				(d, t) => {
					note(d, t, 58, { type: "sawtooth", gain: 0.05 * level, attack: 0.1, decay: 0.7, slide: 84 });
					puff(d, t + 0.1, 310, { gain: 0.06 * level, decay: 0.5, q: 9 });
					note(d, t + 0.62, 150, { type: "triangle", gain: 0.07 * level, decay: 0.1, slide: 70 });
				},
				around(bearing, far),
			);
		else
			play(
				name,
				(d, t) => {
					puff(d, t, 2300 + random() * 1500, { gain: 0.035 * level, decay: 0.02, type: "highpass" });
					if (random() < 0.35) note(d, t + 0.01, 170, { type: "triangle", gain: 0.035 * level, decay: 0.03 });
				},
				around(bearing, far),
			);
	}

	/** The other boats heard just now, by who they are: each a motor of its own, placed where the boat is. */
	interface Motor {
		amp: GainNode;
		tone: BiquadFilterNode;
		pan: PannerNode;
		oscs: OscillatorNode[];
		far: number;
		goneAt: number;
	}
	const motors = new Map<string, Motor>();
	let motorsAt = 0;
	const BASE = { tug: 46, skiff: 110, sub: 38, electric: 170 } as const;
	/** The plane's engine while it is in the air, so that it can be followed across the sky. */
	let flying: { pan: PannerNode; until: number } | null = null;
	let foot = 0;

	page?.addEventListener("visibilitychange", sync);

	return {
		/** Call from a tap or click: browsers only let sound start there. */
		async start() {
			if (!ctx) build();
			if (wanted()) await ctx?.resume();
		},
		get muted() {
			return muted;
		},
		/** Sound off: it fades, and then the context is stopped so that it costs nothing. */
		setMuted(value: boolean) {
			muted = value;
			if (ctx && master) master.gain.setTargetAtTime(value ? 0 : 0.9, ctx.currentTime, 0.08);
			sync();
		},
		/** Under the Menu: the world and the ambience fall silent and the music draws back; the interface is still heard. */
		setPaused(value: boolean) {
			if (value === paused) return;
			paused = value;
			applyLevels();
		},
		/** A level the player sets, 0 to 1: the music, the effects (the world's sounds and the interface's), or the ambience. A bus can be set on its own too. */
		setLevel(which: Level | Bus, value: number) {
			const key: Level = which === "world" || which === "ui" ? "effects" : which;
			levels[key] = clamp(value);
			applyLevels();
		},
		levels: () => ({ ...levels }),
		duck,
		/**
		 * Where the listener is, said every frame: in the open, in a room under the decks, in a glass dome, or under
		 * the water (and how deep). It shuts the low-pass over the world and the ambience, changes the rain from a hiss
		 * to a drumming overhead (or to nothing, under water), and gives the place its ring.
		 */
		setSpace(next: Space) {
			const depth = next.kind === "under" ? Math.max(0, next.depth ?? 0) : 0;
			const moved = next.kind !== space.kind;
			if (moved || Math.abs(cutoffFor({ kind: next.kind, depth }) - cutoff) > cutoff * 0.02) {
				space = { kind: next.kind, depth };
				applySpace();
				if (moved) applyBeds(0.3);
			}
			if (!ctx || !reverb) return;
			const t = ctx.currentTime;
			if (t >= swapAt) {
				swapAt = Infinity;
				if (space.kind !== "open") {
					reverb.room.buffer = reverb.impulses[space.kind];
					ringing = space.kind;
				}
				reverb.send.gain.setTargetAtTime(send, t, 0.15);
			}
			air?.update(weather, space.kind, clamp(t - frameAt, 0, 0.25));
			frameAt = t;
			prune(t);
		},
		/** Where the ear is and which way it faces (the camera), said every frame: placed sounds are heard from here. */
		setListener(at: Point, forward: Point, up: Point = { x: 0, y: 1, z: 0 }) {
			Object.assign(ear, { x: at.x, y: at.y, z: at.z });
			if (!ctx) return;
			const l = ctx.listener;
			const soon = ctx.currentTime + 0.05;
			if (l.positionX) {
				l.positionX.linearRampToValueAtTime(at.x, soon);
				l.positionY.linearRampToValueAtTime(at.y, soon);
				l.positionZ.linearRampToValueAtTime(at.z, soon);
				l.forwardX.linearRampToValueAtTime(forward.x, soon);
				l.forwardY.linearRampToValueAtTime(forward.y, soon);
				l.forwardZ.linearRampToValueAtTime(forward.z, soon);
				l.upX.linearRampToValueAtTime(up.x, soon);
				l.upY.linearRampToValueAtTime(up.y, soon);
				l.upZ.linearRampToValueAtTime(up.z, soon);
			} else {
				l.setPosition(at.x, at.y, at.z);
				l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
			}
		},
		/** Head-shaped panning for placed sounds: off unless asked for (`?hrtf`), and never on a phone. */
		setHrtf(on: boolean) {
			hrtf = on && !phone;
		},
		/** What the air is like where the player is (ambience.ts), said every frame: the wind, the depth, the night, a fire near by. */
		setAmbience(state: Partial<AmbienceState>) {
			weather = { ...STILL, ...state };
		},
		/** 0 by day, 1 at night: the tune quietens and the sea comes forward. */
		setNight(value: number) {
			if (ctx && music) music.gain.setTargetAtTime(0.85 - 0.25 * value, ctx.currentTime, 1);
		},
		/** What the music plays to: out sailing, in harbour, night, below the water, a storm, a Mayor's town, a celebration. Said every frame; it changes on a bar line. */
		setMood(next: Mood, intensity = 0.5) {
			if (next !== mood) {
				mood = next;
				tunes?.setMood(next);
			}
			tunes?.setIntensity(intensity);
		},
		/** How near a danger is, 0 to 1 (a shark circling, closing; the breath running out): a heartbeat under the music. Said every frame. */
		setDanger(value: number) {
			danger = clamp(value);
			tunes?.setDanger(danger);
		},
		/**
		 * The colonist's own motor while it runs: `level` 0 (off) to 1 (flat out), `kind` the boat. A tug thuds, a skiff
		 * whines, a sub hums low and muffled, an electric outboard sings thin and quiet; the pitch rises with the speed.
		 * Said every frame.
		 */
		motor(level: number, kind: "tug" | "skiff" | "sub" | "electric" | null) {
			if (!ctx || !world) return;
			const t = ctx.currentTime;
			if (!hum && kind && level > 0.01) {
				const amp = ctx.createGain();
				amp.gain.value = 0;
				const tone = ctx.createBiquadFilter();
				tone.type = "lowpass";
				const oscs = [ctx.createOscillator(), ctx.createOscillator()];
				oscs[0]!.type = "sawtooth";
				oscs[1]!.type = "square";
				for (const osc of oscs) {
					osc.connect(tone);
					osc.start();
				}
				tone.connect(amp).connect(world);
				hum = { amp, tone, oscs, kind };
			}
			if (!hum) return;
			const base = BASE[kind ?? hum.kind];
			const on = kind ? Math.min(1, Math.max(0, level)) : 0;
			hum.oscs[0]?.frequency.setTargetAtTime(base * (1 + 0.8 * on), t, 0.2);
			hum.oscs[1]?.frequency.setTargetAtTime(base * 0.5 * (1 + 0.8 * on) * 1.01, t, 0.2);
			hum.tone.frequency.setTargetAtTime(kind === "sub" ? 260 + 260 * on : 420 + 900 * on, t, 0.2);
			hum.amp.gain.setTargetAtTime(muted ? 0 : on * (kind === "electric" ? 0.014 : kind === "skiff" ? 0.035 : 0.05), t, 0.25);
			if (kind) hum.kind = kind;
		},
		/**
		 * The other boats under way near by (the supply tugs, friends' boats), said every frame: the nearest three are
		 * each given a motor where they are. One going past is heard to: its pitch is a little up as it comes and down
		 * as it goes.
		 */
		boats(list: readonly BoatHeard[]) {
			if (!ctx || !world) return;
			const t = ctx.currentTime;
			const dt = t - motorsAt;
			motorsAt = t;
			const near = list
				.filter((boat) => boat.level > 0.02)
				.map((boat) => ({ boat, far: farFrom(boat) }))
				.filter((one) => one.far < 30)
				.sort((a, b) => a.far - b.far)
				.slice(0, 3);
			const heard = new Set<string>();
			for (const { boat, far } of near) {
				heard.add(boat.id);
				let motor = motors.get(boat.id);
				if (!motor) {
					const amp = ctx.createGain();
					amp.gain.value = 0;
					const tone = ctx.createBiquadFilter();
					tone.type = "lowpass";
					const pan = ctx.createPanner();
					pan.panningModel = "equalpower";
					pan.distanceModel = "inverse";
					pan.refDistance = REF_DISTANCE;
					pan.maxDistance = MAX_DISTANCE;
					pan.positionX.value = boat.x;
					pan.positionY.value = boat.y;
					pan.positionZ.value = boat.z;
					const oscs = [ctx.createOscillator(), ctx.createOscillator()];
					oscs[0]!.type = "sawtooth";
					oscs[1]!.type = "square";
					for (const osc of oscs) {
						osc.connect(tone);
						osc.start();
					}
					tone.connect(amp).connect(pan).connect(world);
					motor = { amp, tone, pan, oscs, far, goneAt: Infinity };
					motors.set(boat.id, motor);
				}
				motor.goneAt = Infinity;
				const on = clamp(boat.level);
				const base = BASE[boat.kind];
				motor.pan.positionX.linearRampToValueAtTime(boat.x, t + 0.05);
				motor.pan.positionY.linearRampToValueAtTime(boat.y, t + 0.05);
				motor.pan.positionZ.linearRampToValueAtTime(boat.z, t + 0.05);
				motor.oscs[0]?.frequency.setTargetAtTime(base * (1 + 0.8 * on), t, 0.2);
				motor.oscs[1]?.frequency.setTargetAtTime(base * 0.5 * (1 + 0.8 * on) * 1.01, t, 0.2);
				motor.tone.frequency.setTargetAtTime(boat.kind === "sub" ? 260 + 260 * on : 420 + 900 * on, t, 0.2);
				motor.amp.gain.setTargetAtTime(on * (boat.kind === "skiff" ? 0.035 : 0.045), t, 0.3);
				if (dt > 0.001 && dt < 0.5) {
					// How fast it is closing or drawing off, as a bend in its pitch: never more than a semitone.
					const away = clamp((far - motor.far) / dt, -SOUND_SPEED * 0.5, SOUND_SPEED * 0.5);
					const cents = clamp(1200 * Math.log2(SOUND_SPEED / (SOUND_SPEED + away)), -100, 100);
					for (const osc of motor.oscs) osc.detune.setTargetAtTime(cents, t, 0.25);
				}
				motor.far = far;
			}
			for (const [id, motor] of motors) {
				if (heard.has(id)) continue;
				if (motor.goneAt === Infinity) {
					motor.goneAt = t + 1.5;
					motor.amp.gain.setTargetAtTime(0, t, 0.3);
				} else if (t >= motor.goneAt) {
					for (const osc of motor.oscs) osc.stop();
					motor.pan.disconnect();
					motors.delete(id);
				}
			}
		},
		/** For tests: which piece is playing, and where it is. */
		music: () => tunes?.debug() ?? null,
		/**
		 * For recording (scripts/trailer/audio.mjs): the nodes each stem is taken from, by name, once sound has started.
		 * The music and the effects after their levels (the effects are the world's sounds, with the ring of the place,
		 * and the interface's); the sea and the rain before the place and the ambience's level are put on them.
		 */
		taps: (): Record<"music" | "effects" | "sea" | "rain", AudioNode[]> | null => (out && sea && rain ? { music: [out.music], effects: [out.world, out.ui], sea: [sea], rain: [rain.hiss, rain.drum] } : null),
		/** Rain on the water, 0 to 1. */
		setRain(amount: number) {
			raining = clamp(amount);
			applyBeds();
		},
		/** Louder, brighter water on a rougher map. */
		setSea(value: number) {
			if (value === calm) return;
			calm = value;
			applyBeds();
		},
		/** Loudest sample in the output right now, for checking that sound is running. */
		level() {
			if (!analyser) return 0;
			const data = new Float32Array(analyser.fftSize);
			analyser.getFloatTimeDomainData(data);
			return data.reduce((peak, v) => Math.max(peak, Math.abs(v)), 0);
		},
		/**
		 * For tests, which cannot hear: whether the context runs, what the music is playing to, the place and what it
		 * has done to the low-pass and the reverb send, how loud each bed is asked to be, how far the music is ducked,
		 * how many single sounds are sounding, how many times each has been played, and the last of them.
		 */
		debug() {
			const t = now();
			if (ctx) prune(t);
			const here = SPACES[space.kind];
			const { made, gust, ...layers } = air?.debug() ?? { made: [], gust: 0 };
			return {
				state: (ctx?.state ?? "none") as string,
				muted,
				paused,
				mood,
				danger,
				space: space.kind,
				depth: space.depth,
				cutoff,
				send,
				ring: ringing,
				beds: { sea: (0.08 + 0.08 * calm) * here.sea, hiss: 0.05 * raining * here.hiss, drum: 0.09 * raining * here.drum, ...layers },
				layers: made,
				gust,
				duck: t < ducked.until ? ducked.amount : 0,
				levels: { ...levels },
				voices: voices.length,
				cap,
				dropped,
				motors: motors.size,
				hrtf,
				ear: { ...ear },
				counts: { ...counts },
				last,
			};
		},
		ui: () => play("ui", (d, t) => note(d, t, 880, { gain: 0.05, decay: 0.07 })),
		choose: () =>
			play("choose", (d, t) => {
				kalimba(d, t, hz(0), 0.08);
				kalimba(d, t + 0.07, hz(7), 0.08);
			}),
		/** A pontoon sets off: a plop and a little wash. */
		tow: (at?: Point | null) =>
			play(
				"tow",
				(d, t) => {
					note(d, t, 430, { gain: 0.16, decay: 0.14, slide: 150 });
					puff(d, t, 1400, { gain: 0.1, decay: 0.2 });
					puff(d, t + 0.05, 500, { gain: 0.07, decay: 0.5, type: "lowpass" });
				},
				at,
			),
		/** Hull meets hull. */
		dock: (at?: Point | null) =>
			play(
				"dock",
				(d, t) => {
					note(d, t, 190, { type: "triangle", gain: 0.22, decay: 0.1, slide: 110 });
					puff(d, t, 2600, { gain: 0.08, decay: 0.03, q: 2 });
					kalimba(d, t + 0.06, hz(4), 0.06);
				},
				at,
			),
		/** A building goes up. */
		rise: (at?: Point | null) =>
			play(
				"rise",
				(d, t) => {
					[0, 4, 7, 12].forEach((s, i) => kalimba(d, t + i * 0.085, hz(s), 0.07));
				},
				at,
			),
		/** Something set down: a tap and two notes. It takes three forms in turn, so that a run of them is not one sound over and over. */
		/**
		 * `of` is what a part of the building kit is made of, where it is one: timber knocks, steel rings, stone
		 * thuds, kelp and rope pat, and what is bought in (glass, foam, a machine) clicks home.
		 */
		plant: (at?: Point | null, of?: string) => {
			const [tap, low, high] = ([[900, -5, 0], [1040, -5, 2], [790, -3, 0]] as const)[(counts.plant ?? 0) % 3]!;
			return play(
				"plant",
				(d, t) => {
					puff(d, t, tap, { gain: 0.07, decay: 0.08 });
					kalimba(d, t + 0.02, hz(low), 0.08);
					kalimba(d, t + 0.12, hz(high), 0.08);
					if (of === "wood") note(d, t, 310, { type: "triangle", gain: 0.1, decay: 0.06, slide: 220 });
					if (of === "stone") note(d, t, 120, { type: "triangle", gain: 0.14, decay: 0.1, slide: 70 });
					if (of === "scrap") {
						note(d, t, 190, { type: "triangle", gain: 0.1, decay: 0.07, slide: 140 });
						note(d, t + 0.01, 1480, { gain: 0.03, decay: 0.22 });
					}
					if (of === "kelp") puff(d, t, 420, { gain: 0.08, decay: 0.12 });
					if (of === "bought") note(d, t + 0.03, 1900, { gain: 0.025, decay: 0.05 });
				},
				at,
			);
		},
		water: (at?: Point | null) =>
			play(
				"water",
				(d, t) => {
					for (let i = 0; i < 6; i++) {
						const f = 1300 + random() * 1500;
						note(d, t + i * 0.035 + random() * 0.02, f, { gain: 0.035, decay: 0.07, slide: f * 0.6 });
					}
					puff(d, t, 4200, { gain: 0.03, decay: 0.25, type: "highpass" });
				},
				at,
			),
		ripe: () =>
			play("ripe", (d, t) => {
				note(d, t, hz(16), { gain: 0.04, decay: 0.7 });
				note(d, t, hz(28), { gain: 0.015, decay: 0.4 });
			}),
		/** A pop and two rising notes; quick harvests in a row climb the scale. */
		harvest: () =>
			play("harvest", (d, t) => {
				combo = now() - lastHarvest < 2.5 ? Math.min(combo + 1, 6) : 0;
				lastHarvest = now();
				note(d, t, 320, { gain: 0.14, decay: 0.07, slide: 760 });
				kalimba(d, t + 0.05, hz(SCALE[5 + combo] ?? 0), 0.1);
				kalimba(d, t + 0.13, hz(SCALE[Math.min(7 + combo, SCALE.length - 1)] ?? 4), 0.1);
			}),
		/** Somebody talking: a run of blips, brighter when they're happy, low and slow when they're not. The music stands back for it. */
		babble: (mood: "happy" | "fine" | "sad") => {
			const said = play("babble", (d, t) => {
				const [base, gap, range] = mood === "happy" ? [7, 0.075, 9] : mood === "sad" ? [-9, 0.13, 4] : [0, 0.095, 6];
				let at = t;
				for (let n = 0; n < 9; n++) {
					note(d, at, hz(base + Math.round(random() * range)), { type: "triangle", gain: 0.07, decay: 0.07 });
					at += gap * (n % 3 === 2 ? 1.9 : 1);
				}
			});
			if (said) duck(0.3, mood === "sad" ? 1.6 : 1.2);
		},
		/** The tug's horn. */
		horn: (at?: Point | null) =>
			play(
				"horn",
				(d, t) => {
					note(d, t, 196, { type: "sawtooth", gain: 0.05, attack: 0.04, decay: 0.35 });
					note(d, t, 247, { type: "sawtooth", gain: 0.04, attack: 0.04, decay: 0.35 });
				},
				at,
			),
		lose: () =>
			play("lose", (d, t) => {
				[7, 4, 0, -5, -12].forEach((s2, i) => note(d, t + i * 0.28, hz(s2 - 12), { type: "triangle", gain: 0.11, decay: 0.6 }));
			}),
		/** A whale, far off: a long low note that bends, and comes back fainter off the water. */
		whale: (at?: Point | null) =>
			play(
				"whale",
				(d, t) => {
					if (!ctx) return;
					for (const [when, from, to, level] of [
						[0, 150, 92, 1],
						[0.55, 150, 92, 0.3],
						[1.7, 110, 170, 1],
						[2.25, 110, 170, 0.3],
						[3.2, 160, 80, 1],
						[3.75, 160, 80, 0.3],
					] as const) {
						const osc = ctx.createOscillator();
						const amp = ctx.createGain();
						osc.type = "sine";
						osc.frequency.setValueAtTime(from * vary.rate, t + when);
						osc.frequency.exponentialRampToValueAtTime(to * vary.rate, t + when + 1.5);
						amp.gain.setValueAtTime(0, t + when);
						amp.gain.linearRampToValueAtTime(0.085 * level * vary.level, t + when + 0.5);
						amp.gain.exponentialRampToValueAtTime(0.0001, t + when + 1.7);
						osc.connect(amp).connect(d);
						osc.start(t + when);
						osc.stop(t + when + 1.8);
						lasts(t + when + 1.8);
					}
				},
				at,
			),
		/** Dolphins: quick clicks and a whistle. */
		dolphin: (at?: Point | null) =>
			play(
				"dolphin",
				(d, t) => {
					for (let n = 0; n < 5; n++) note(d, t + n * 0.045, 3200 + random() * 1600, { gain: 0.02, decay: 0.03 });
					note(d, t + 0.3, 2400, { gain: 0.025, attack: 0.03, decay: 0.28, slide: 4200 });
				},
				at,
			),
		/** Something large coming down on the water. */
		splash: (size = 1, at?: Point | null) =>
			play(
				"splash",
				(d, t) => {
					puff(d, t, 900, { gain: 0.1 * size, decay: 0.5, type: "lowpass" });
					puff(d, t + 0.04, 3000, { gain: 0.05 * size, decay: 0.3, type: "highpass" });
				},
				at,
			),
		/** Payday. */
		coin: () =>
			play("coin", (d, t) => {
				note(d, t, hz(19), { gain: 0.035, decay: 0.12 });
				note(d, t + 0.06, hz(24), { gain: 0.035, decay: 0.2 });
			}),
		/** An engine running dry: it coughs, misses, coughs and winds down to nothing. */
		stall: () =>
			play("stall", (d, t) => {
				for (const [n, at] of [0, 0.16, 0.3, 0.52, 0.62].entries()) puff(d, t + at, 240 - n * 22, { gain: 0.11 - n * 0.012, decay: 0.07, type: "lowpass" });
				note(d, t + 0.62, 92, { type: "sawtooth", gain: 0.07, attack: 0.02, decay: 1.1, slide: 34 });
			}),
		/** A tank or a battery low: two plain notes, the second lower, twice. */
		lowFuel: () =>
			play("lowFuel", (d, t) => {
				for (const at of [0, 0.42]) {
					note(d, t + at, hz(21), { gain: 0.05, decay: 0.12 });
					note(d, t + at + 0.14, hz(16), { gain: 0.05, decay: 0.2 });
				}
			}),
		/** Fuel going into a tank: a few glugs down a neck. */
		pour: () =>
			play("pour", (d, t) => {
				for (let n = 0; n < 5; n++) note(d, t + n * 0.13, 170 + (n % 2) * 46 + n * 9, { gain: 0.06, attack: 0.012, decay: 0.09, slide: 120 + n * 9 });
			}),
		/** Not enough credits. */
		deny: () => {
			play("deny", (d, t) => {
				note(d, t, 150, { type: "triangle", gain: 0.13, decay: 0.09 });
				note(d, t + 0.11, 132, { type: "triangle", gain: 0.13, decay: 0.12 });
			});
		},
		hello: () =>
			play("hello", (d, t) => {
				note(d, t, 260, { type: "triangle", gain: 0.1, decay: 0.05 });
				note(d, t + 0.09, 260, { type: "triangle", gain: 0.1, decay: 0.05 });
				kalimba(d, t + 0.2, hz(9), 0.05);
			}),
		/** Dawn, and breakfast went round. */
		dawn: () =>
			play("dawn", (d, t) => {
				[-5, 0, 4, 7].forEach((s, i) => kalimba(d, t + i * 0.16, hz(s), 0.07));
			}),
		hungry: () =>
			play("hungry", (d, t) => {
				[9, 5, 2].forEach((s, i) => note(d, t + i * 0.2, hz(s - 12), { type: "triangle", gain: 0.1, decay: 0.35 }));
			}),
		castOff: (at?: Point | null) =>
			play(
				"castOff",
				(d, t) => {
					note(d, t, 300, { type: "triangle", gain: 0.14, decay: 0.5, slide: 110 });
					puff(d, t + 0.1, 600, { gain: 0.1, decay: 0.7, type: "lowpass" });
				},
				at,
			),
		dusk: () =>
			play("dusk", (d, t) => {
				[12, 7, 4].forEach((s, i) => note(d, t + i * 0.22, hz(s), { gain: 0.035, decay: 0.8 }));
			}),
		/** The end, and it is good: on the music's next beat and in its key when there is music, else as it always was. */
		win: () => {
			if (!muted && tunes?.stinger("win") != null) return count("win");
			play("win", (d, t) => {
				[0, 4, 7, 12, 16, 19, 24].forEach((s, i) => kalimba(d, t + i * 0.11, hz(s), 0.11));
				[0, 7, 16].forEach((s) => note(d, t + 0.8, hz(s - 12), { type: "triangle", gain: 0.06, attack: 0.2, decay: 2.2 }));
			});
		},
		/** A swimmer going in: a slap and the fizz after it. */
		plunge: (size = 1, at?: Point | null) =>
			play(
				"plunge",
				(d, t) => {
					puff(d, t, 700, { gain: 0.14 * size, decay: 0.35, type: "lowpass" });
					puff(d, t + 0.05, 2600, { gain: 0.06 * size, decay: 0.5, type: "highpass" });
				},
				at,
			),
		/** Coming up for air. */
		breath: () =>
			play("breath", (d, t) => {
				puff(d, t, 1800, { gain: 0.07, decay: 0.3, q: 0.7 });
				puff(d, t + 0.34, 900, { gain: 0.05, decay: 0.4, q: 0.7 });
			}),
		/** Breath nearly gone: two low thumps, a heart. */
		gasp: () =>
			play("gasp", (d, t) => {
				note(d, t, 70, { gain: 0.2, decay: 0.16 });
				note(d, t + 0.22, 62, { gain: 0.16, decay: 0.2 });
			}),
		/** Something taken up and put in the bag. A pearl is worth a flourish from the music as well. */
		pickup: (kind = "") => {
			play("pickup", (d, t) => {
				// Each kind has its own two notes; the heavy things a knock under them, the wet ones a slap.
				const at = Math.max(0, ["wood", "scrap", "stone", "shell", "kelp", "ore", "pearl", "fish", "fruit"].indexOf(kind));
				const [low, high] = [[7, 12], [5, 9], [3, 7], [9, 14], [6, 11], [2, 5], [12, 16], [8, 10], [10, 13]][at] ?? [7, 12];
				kalimba(d, t, hz(low ?? 7), 0.06);
				kalimba(d, t + 0.07, hz(high ?? 12), 0.06);
				if (kind === "ore" || kind === "stone" || kind === "scrap") note(d, t, 140, { type: "triangle", gain: 0.12, decay: 0.08, slide: 90 });
				if (kind === "fish" || kind === "kelp") puff(d, t, 1500, { gain: 0.06, decay: 0.12 });
			});
			if (kind === "pearl" && !muted && tunes?.stinger("pearl") != null) count("pearl");
		},
		/** A stroke of work under the hand: a cut, a pry, a wrench. Three of them, taken in turn. */
		work: () => {
			const [rasp, knock] = ([[2100, 240], [1750, 205], [2500, 275]] as const)[(counts.work ?? 0) % 3]!;
			return play("work", (d, t) => {
				puff(d, t, rasp, { gain: 0.05, decay: 0.06, q: 3 });
				note(d, t + 0.02, knock, { type: "triangle", gain: 0.05, decay: 0.05, slide: knock * 0.7 });
			});
		},
		/** A platform seats against its neighbours: a heavy knock, then the couplings going home. */
		seat: (at?: Point | null) =>
			play(
				"seat",
				(d, t) => {
					note(d, t, 120, { type: "triangle", gain: 0.28, decay: 0.22, slide: 70 });
					puff(d, t, 600, { gain: 0.12, decay: 0.25, type: "lowpass" });
					for (let n = 0; n < 3; n++) note(d, t + 0.28 + n * 0.11, 900 - n * 120, { type: "square", gain: 0.035, decay: 0.03 });
				},
				at,
			),
		/** The moment to strike: one bright rising tick. */
		cue: () =>
			play("cue", (d, t) => {
				note(d, t, 660, { gain: 0.11, decay: 0.09, slide: 1320 });
			}),
		/** A blow landed on a shark: a thud and a rush of water; a clean one rings. */
		strike: (clean = false, at?: Point | null) =>
			play(
				"strike",
				(d, t) => {
					note(d, t, 150, { type: "triangle", gain: 0.24, decay: 0.12, slide: 80 });
					puff(d, t, 900, { gain: 0.16, decay: 0.3, type: "lowpass" });
					if (clean) kalimba(d, t + 0.03, hz(14), 0.08);
				},
				at,
			),
		/** A flame catching. */
		flare: () =>
			play("flare", (d, t) => {
				puff(d, t, 500, { gain: 0.1, decay: 0.5, type: "lowpass" });
				puff(d, t + 0.1, 3000, { gain: 0.03, decay: 0.3, type: "highpass" });
			}),
		/** A conch blown. */
		conch: () =>
			play("conch", (d, t) => {
				note(d, t, 233, { type: "triangle", gain: 0.12, attack: 0.15, decay: 1.2, slide: 247 });
				note(d, t, 349, { gain: 0.05, attack: 0.2, decay: 1.1 });
			}),
		/** A shark has noticed: a low string, twice, rising. It comes from where the shark is, and everything else stands back. */
		fin: (close = false, at?: Point | null) => {
			const heard = play(
				"fin",
				(d, t) => {
					for (let n = 0; n < (close ? 4 : 2); n++) {
						note(d, t + n * (close ? 0.2 : 0.42), 82, { type: "sawtooth", gain: 0.06, decay: 0.18 });
						note(d, t + n * (close ? 0.2 : 0.42) + (close ? 0.1 : 0.21), 87, { type: "sawtooth", gain: 0.06, decay: 0.18 });
					}
				},
				at,
			);
			if (heard) duck(close ? 0.5 : 0.35, close ? 1.4 : 1.2);
		},
		/** A bite, or a blow. */
		bite: (at?: Point | null) => {
			const heard = play(
				"bite",
				(d, t) => {
					puff(d, t, 500, { gain: 0.3, decay: 0.2, type: "lowpass" });
					note(d, t, 190, { type: "sawtooth", gain: 0.12, decay: 0.3, slide: 60 });
					puff(d, t + 0.08, 3200, { gain: 0.08, decay: 0.4, type: "highpass" });
				},
				at,
			);
			if (heard) duck(0.6, 1.1);
		},
		/** Eating. */
		munch: () =>
			play("munch", (d, t) => {
				for (let n = 0; n < 3; n++) puff(d, t + n * 0.13, 1300, { gain: 0.07, decay: 0.07, q: 2 });
			}),
		/** Dusk on the shore: something waking in the trees. */
		eerie: () =>
			play("eerie", (d, t) => {
				note(d, t, 196, { gain: 0.05, attack: 0.5, decay: 2.2, slide: 185 });
				note(d, t + 0.3, 277, { gain: 0.035, attack: 0.6, decay: 2.2, slide: 262 });
			}),
		/** A torch guttering: the flame catches at nothing, sputters, and drops. Harder the nearer its end (`gone` 0 to 1). */
		gutter: (gone = 0.5) =>
			play("gutter", (d, t) => {
				for (let n = 0; n < 2 + Math.round(gone * 2); n++) puff(d, t + n * 0.07 + random() * 0.03, 1800 + random() * 1400, { gain: 0.035 + 0.03 * gone, decay: 0.05, q: 1.5 });
				puff(d, t + 0.05, 320, { gain: 0.05 + 0.05 * gone, decay: 0.35, type: "lowpass" });
			}),
		/** A light going out: a last hiss and a low drop. */
		snuff: () =>
			play("snuff", (d, t) => {
				puff(d, t, 4200, { gain: 0.07, decay: 0.5, type: "highpass" });
				note(d, t, 147, { gain: 0.06, attack: 0.02, decay: 0.9, slide: 73 });
			}),
		/**
		 * Thunder: a crack, then the roll after it. `near` 0 far off to 1 overhead; `bearing` the compass way it comes
		 * from (radians), which is heard as left or right of the way one faces. Near thunder silences the rest for a moment.
		 */
		thunder: (near = 0.6, bearing?: number) => {
			const heard = play(
				"thunder",
				(d, t) => {
					const late = 0.15 + (1 - near) * 1.2;
					if (near > 0.5) puff(d, t + late, 2600, { gain: 0.16 * near, decay: 0.12, type: "highpass" });
					puff(d, t + late + 0.03, 240, { gain: 0.3 + 0.25 * near, decay: 1.1, type: "lowpass" });
					for (let n = 0; n < 5; n++) puff(d, t + late + 0.3 + n * 0.42 + random() * 0.15, 150 - n * 14, { gain: (0.22 + 0.12 * near) * (1 - n * 0.16), decay: 0.9, type: "lowpass" });
					note(d, t + late, 52, { gain: 0.1 + 0.08 * near, attack: 0.05, decay: 2.4, slide: 34 });
				},
				// How loud it is is `near`'s to say: it is placed only just off the ear, for its side.
				bearing === undefined ? null : around(bearing, REF_DISTANCE, 1),
			);
			if (heard && near > 0.5) duck(0.45 * near, 1.6);
		},
		/**
		 * A seaplane's engine over `seconds`: it rises as it comes, falls away past, and `level` (0 to 1) is how near
		 * the pass is. Its pitch drops as it goes by. Given a place, it is heard from there, and `planeAt` moves it on.
		 */
		engine: (seconds = 4, level = 1, at?: Point | null) => {
			const heard = play(
				"engine",
				(d, t) => {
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
						osc.frequency.setValueAtTime(freq * 1.06 * vary.rate, t);
						osc.frequency.linearRampToValueAtTime(freq * 1.1 * vary.rate, t + seconds * 0.45);
						osc.frequency.linearRampToValueAtTime(freq * 0.88 * vary.rate, t + seconds * 0.62);
						osc.frequency.linearRampToValueAtTime(freq * 0.84 * vary.rate, t + seconds);
						osc.connect(tone);
						osc.start(t);
						osc.stop(t + seconds + 0.05);
					}
					tone.connect(amp).connect(d);
					lasts(t + seconds + 0.05);
				},
				at,
			);
			if (!heard) return;
			const voice = voices.at(-1);
			flying = voice?.pan ? { pan: voice.pan, until: voice.until } : null;
			duck(0.3 * level, seconds * 0.6);
		},
		/** Where the plane is now, said while it flies: its engine follows it. */
		planeAt(at: Point) {
			if (!ctx || !flying) return;
			if (ctx.currentTime > flying.until) {
				flying = null;
				return;
			}
			const soon = ctx.currentTime + 0.05;
			flying.pan.positionX.linearRampToValueAtTime(at.x, soon);
			flying.pan.positionY.linearRampToValueAtTime(at.y, soon);
			flying.pan.positionZ.linearRampToValueAtTime(at.z, soon);
		},
		/**
		 * A footfall, on the beat of the walk: a knock on planks, a ring on steel, a scuff in sand, a slap on a deck in
		 * the rain. `speed` 0 (a slow walk) to 1 (running) is how hard the foot comes down. Left and right differ a little.
		 */
		step: (surface: Surface = "plank", speed = 0.4) => {
			foot = 1 - foot;
			const push = 0.45 + 0.35 * clamp(speed);
			const side = foot ? 1 : 0.93;
			return play("step", (d, t) => {
				if (surface === "sand") {
					puff(d, t, 1250 * side, { gain: 0.14 * push, decay: 0.11, q: 0.6 });
					puff(d, t + 0.03, 2500, { gain: 0.03 * push, decay: 0.07, type: "highpass" });
					puff(d, t, 250, { gain: 0.09 * push, decay: 0.06, type: "lowpass" });
					return;
				}
				if (surface === "steel") {
					note(d, t, 138 * side, { type: "triangle", gain: 0.07 * push, decay: 0.05, slide: 92 });
					puff(d, t, 1900, { gain: 0.028 * push, decay: 0.035, q: 4 });
					note(d, t, 417 * side, { gain: 0.013 * push, decay: 0.17 });
					note(d, t, 655 * side, { gain: 0.006 * push, decay: 0.11 });
					return;
				}
				note(d, t, 104 * side, { type: "triangle", gain: 0.09 * push, decay: 0.06, slide: 66 });
				puff(d, t, 240, { gain: 0.06 * push, decay: 0.07, type: "lowpass" });
				puff(d, t, 1700, { gain: 0.014 * push, decay: 0.025, q: 2 });
				if (surface === "wet") {
					puff(d, t + 0.01, 2700, { gain: 0.028 * push, decay: 0.09, type: "highpass" });
					puff(d, t + 0.02, 900, { gain: 0.03 * push, decay: 0.12, q: 0.8 });
				}
			});
		},
		/** A swimmer's stroke, on its beat: a swish through the surface, or a dull push under it. */
		stroke: (under = false) =>
			play("stroke", (d, t) => {
				if (under) {
					puff(d, t, 260, { gain: 0.26, decay: 0.4, type: "lowpass" });
					return;
				}
				puff(d, t, 650, { gain: 0.075, decay: 0.3, q: 0.7 });
				puff(d, t + 0.08, 2200, { gain: 0.022, decay: 0.22, type: "highpass" });
				note(d, t + 0.02, 300, { gain: 0.02, decay: 0.1, slide: 180 });
			}),
		/** Air let go under the water: a few bubbles going up. */
		bubbles: (n = 4) =>
			play("bubbles", (d, t) => {
				for (let i = 0; i < n; i++) {
					const f = 280 + random() * 320;
					note(d, t + i * 0.08 + random() * 0.05, f, { gain: 0.04, decay: 0.07, slide: f * 1.5 });
				}
				puff(d, t, 380, { gain: 0.02, decay: 0.3, type: "lowpass" });
			}),
		/** A hand and a foot on a ladder's rung. */
		rung: () =>
			play("rung", (d, t) => {
				note(d, t, 236, { type: "triangle", gain: 0.05, decay: 0.05, slide: 190 });
				puff(d, t, 1500, { gain: 0.025, decay: 0.04, q: 3 });
			}),
		/** Both feet coming down after a vault or a drop; `hard` 0 to 1. */
		land: (hard = 0.5) =>
			play("land", (d, t) => {
				note(d, t, 92, { gain: 0.1 + 0.1 * hard, decay: 0.12, slide: 54 });
				puff(d, t, 300, { gain: 0.06 + 0.05 * hard, decay: 0.1, type: "lowpass" });
				puff(d, t + 0.01, 1500, { gain: 0.012, decay: 0.03, q: 2 });
			}),
		/** A village found: a flourish from the music, on its beat and in its key; a level gained's own notes when there is none. */
		village: () => {
			if (!muted && tunes?.stinger("village") != null) return count("village");
			play("levelUp", (d, t) => {
				[4, 7, 12, 16].forEach((s, i) => kalimba(d, t + i * 0.08, hz(s), 0.07));
			});
		},
		/** A level gained: on the music's next beat and in its key when there is music. */
		levelUp: () => {
			if (!muted && tunes?.stinger("levelUp") != null) return count("levelUp");
			play("levelUp", (d, t) => {
				[4, 7, 12, 16].forEach((s, i) => kalimba(d, t + i * 0.08, hz(s), 0.07));
			});
		},
		/** A shark has turned to come in: one soft, low tick, well before the moment to strike. */
		tell: () => play("tell", (d, t) => note(d, t, 330, { gain: 0.045, decay: 0.07 })),
		/**
		 * The sea's legends, each sound from where it is made: the water boiling over a kraken, its arms heaving out, one
		 * rearing, one coming down, its going; a serpent's coils pouring; the island's breath, its shudder, and the sea
		 * closing over something large; the seal folk singing; the Dutchman's bell and her timbers; the storm's fire.
		 */
		myth(what: "stir" | "heave" | "rear" | "slam" | "groan" | "coils" | "blow" | "shudder" | "wash" | "song" | "bell" | "creak" | "corposant", at?: Point | null) {
			const name = `myth${what.charAt(0).toUpperCase()}${what.slice(1)}`;
			const heard = play(
				name,
				(d, t) => {
					if (what === "stir") {
						// Air coming up from deep: a low roll with bubbles breaking in it.
						puff(d, t, 140, { gain: 0.16, decay: 0.9, type: "lowpass" });
						for (let n = 0; n < 5; n++) note(d, t + 0.1 + random() * 0.6, 240 + random() * 260, { gain: 0.035, decay: 0.07, slide: 520 + random() * 300 });
					} else if (what === "heave") {
						// Something very large lifting out of the water: a swell of noise that opens, and the water running off it.
						puff(d, t, 220, { gain: 0.22, decay: 1.6, type: "lowpass" });
						puff(d, t + 0.5, 1400, { gain: 0.07, decay: 1.4, q: 0.6 });
						note(d, t, 46, { type: "sawtooth", gain: 0.1, attack: 0.5, decay: 1.6, slide: 58 });
					} else if (what === "rear") {
						// The sign: a strained rising creak, as of a great rope taking load.
						note(d, t, 62, { type: "sawtooth", gain: 0.085, attack: 0.25, decay: 1.5, slide: 104 });
						note(d, t + 0.05, 93, { type: "triangle", gain: 0.04, attack: 0.3, decay: 1.4, slide: 158 });
						puff(d, t + 0.2, 2400, { gain: 0.03, decay: 1.1, type: "highpass" });
					} else if (what === "slam") {
						puff(d, t, 180, { gain: 0.34, decay: 0.3, type: "lowpass" });
						note(d, t, 70, { type: "triangle", gain: 0.2, decay: 0.35, slide: 38 });
						puff(d, t + 0.06, 2600, { gain: 0.1, decay: 0.7, type: "highpass" });
					} else if (what === "groan") {
						// Its going, or its passing under: a long low note that sags, felt as much as heard.
						note(d, t, 58, { type: "sawtooth", gain: 0.09, attack: 0.6, decay: 2.6, slide: 36 });
						note(d, t + 0.3, 87, { gain: 0.05, attack: 0.8, decay: 2.2, slide: 52 });
						puff(d, t + 0.4, 160, { gain: 0.1, decay: 2, type: "lowpass" });
					} else if (what === "coils") {
						// Water pouring off a long back, over and over, and a breath like a slow bellows.
						for (let n = 0; n < 4; n++) puff(d, t + n * 0.55, 1100 - n * 120, { gain: 0.06 - n * 0.008, decay: 0.9, q: 0.5 });
						note(d, t + 0.2, 98, { gain: 0.06, attack: 0.7, decay: 2.2, slide: 82 });
					} else if (what === "blow") {
						// A whale's breath, the size of a hill's: out, and the long draw in after it.
						puff(d, t, 900, { gain: 0.16, decay: 1.1, q: 0.4 });
						puff(d, t + 0.05, 260, { gain: 0.14, decay: 1.3, type: "lowpass" });
						puff(d, t + 1.5, 520, { gain: 0.05, decay: 1.6, q: 0.7 });
					} else if (what === "shudder") {
						for (let n = 0; n < 6; n++) puff(d, t + n * 0.22, 90 + random() * 40, { gain: 0.2, decay: 0.3, type: "lowpass" });
						note(d, t, 34, { type: "sawtooth", gain: 0.1, attack: 0.3, decay: 1.6, slide: 42 });
					} else if (what === "wash") {
						// The sea closing over something that was standing in it.
						puff(d, t, 320, { gain: 0.2, decay: 2.4, type: "lowpass" });
						puff(d, t + 0.4, 1800, { gain: 0.08, decay: 2.6, q: 0.5 });
						for (let n = 0; n < 6; n++) note(d, t + 0.8 + random() * 1.6, 200 + random() * 240, { gain: 0.03, decay: 0.08, slide: 480 + random() * 260 });
					} else if (what === "song") {
						// A voice over the water with no words in it: five notes of an old northern mode, each leaned into from below.
						[0, 3, 5, 3, -2].forEach((step, n) => {
							const at0 = t + n * 0.78;
							const f = hz(step - 9);
							note(d, at0, f * 0.97, { gain: 0.05, attack: 0.22, decay: 0.75, slide: f });
							note(d, at0, f * 1.94, { gain: 0.012, attack: 0.25, decay: 0.6, slide: f * 2 });
							note(d, at0 + 0.02, f * 3.01, { gain: 0.005, attack: 0.3, decay: 0.4 });
						});
					} else if (what === "bell") {
						// A ship's bell, struck twice: its partials are a bell's, not a chord's.
						for (const when of [0, 0.62])
							for (const [ratio, level, rings] of [
								[1, 1, 2.4],
								[2.0, 0.5, 1.8],
								[2.76, 0.42, 1.3],
								[5.4, 0.2, 0.7],
								[8.9, 0.1, 0.4],
							] as const)
								note(d, t + when, 392 * ratio, { gain: 0.05 * level, attack: 0.002, decay: rings });
					} else if (what === "creak") {
						for (let n = 0; n < 3; n++) note(d, t + n * 0.5 + random() * 0.2, 150 + random() * 60, { type: "sawtooth", gain: 0.022, attack: 0.08, decay: 0.3, slide: 110 + random() * 50 });
					} else {
						// The corposant: a thin dry hiss with a tick in it, as the real thing has.
						puff(d, t, 6200, { gain: 0.035, decay: 1.5, type: "highpass" });
						for (let n = 0; n < 7; n++) puff(d, t + random() * 1.4, 3800 + random() * 2400, { gain: 0.03, decay: 0.03, q: 3 });
					}
				},
				at,
			);
			if (heard && (what === "rear" || what === "heave")) duck(0.4, 1.4);
			return heard;
		},
		stop() {
			tunes?.dispose();
			tunes = null;
			air?.dispose();
			air = null;
		},
	};
};

export type GameAudio = ReturnType<typeof createAudio>;
