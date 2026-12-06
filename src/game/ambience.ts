/**
 * The air of a place, synthesised: beds of filtered noise and small tones that come and go with where the player is
 * and what the day is doing. Wind that gusts with the weather and the boat's own speed, the water's weight when they
 * are under it, crickets ashore at night, the Arctic's whistle and its ice, a town's murmur, a fire, the hull's wash.
 * Each is made the first time it is wanted and then only turned up and down. The odd single sound (a gull, a creak of
 * ice, a spit from the fire) is asked of audio.ts, which places it and keeps count of how much is sounding.
 */

export type Shelter = "open" | "room" | "dome" | "under";

export interface AmbienceState {
	/** How hard it is blowing past the ear, 0 to 1: the weather's wind and the boat's own way. */
	wind: number;
	/** How deep under the water, 0 at the surface to 1 far down. */
	under: number;
	/** 0 by day, 1 at night. */
	night: number;
	/** On the land. */
	ashore: boolean;
	/** The Arctic. */
	cold: boolean;
	/** The Tropics. */
	tropics: boolean;
	storm: boolean;
	/** People living in the town within earshot. */
	residents: number;
	/** How near a lit flame is, 0 (none) to 1 (at hand). */
	fire: number;
	/** The player's own hull going through the water, 0 to 1. */
	wash: number;
}

export const STILL: AmbienceState = { wind: 0, under: 0, night: 0, ashore: false, cold: false, tropics: false, storm: false, residents: 0, fire: 0, wash: 0 };

export type Layer = "wind" | "whistle" | "rumble" | "chirps" | "murmur" | "fire" | "wash";
export const LAYERS: readonly Layer[] = ["wind", "whistle", "rumble", "chirps", "murmur", "fire", "wash"];
export type AmbientShot = "gull" | "creak" | "crackle";

const clamp = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

/** How much of each layer a place calls for, 0 to 1, before the gusts. */
export const ambienceLevels = (s: AmbienceState, space: Shelter): Record<Layer, number> => {
	const open = space === "open" ? 1 : 0;
	const wind = clamp(s.wind);
	return {
		wind: wind * { open: 1, room: 0.22, dome: 0.06, under: 0 }[space],
		// Through the rigging and round the ice: only where it is cold, and it finds its way a little indoors.
		whistle: s.cold ? clamp((wind - 0.15) / 0.6) * { open: 1, room: 0.3, dome: 0, under: 0 }[space] : 0,
		// The weight of the water: all round a diver, and through the walls of a room below the waterline.
		rumble: { open: 0, room: 0.25, dome: 0.5, under: 0.55 + 0.45 * clamp(s.under) }[space],
		chirps: open * (s.ashore && !s.cold && !s.storm ? clamp((s.night - 0.45) / 0.3) : 0),
		murmur: clamp(s.residents / 160) * (1 - 0.75 * clamp(s.night)) * { open: 1, room: 0.3, dome: 0.15, under: 0 }[space],
		fire: space === "under" ? 0 : clamp(s.fire),
		wash: clamp(s.wash) * { open: 1, room: 0.4, dome: 0.3, under: 0.5 }[space],
	};
};

/** Whether a gull may call, or the ice creak, just now. */
export const mayCall = (s: AmbienceState, space: Shelter): Record<"gull" | "creak", boolean> => ({
	gull: s.tropics && space === "open" && s.night < 0.3 && !s.storm,
	creak: s.cold && space !== "dome",
});

/** The loudest each layer gets, as a gain: quiet enough to live with for hours. */
const PEAK: Record<Layer, number> = { wind: 0.06, whistle: 0.014, rumble: 0.15, chirps: 0.006, murmur: 0.05, fire: 0.035, wash: 0.05 };

interface Bed {
	readonly level: GainNode;
	/** A filter the frame may move (the wind's and the wash's rise with them). */
	readonly tone: BiquadFilterNode | null;
	said: number;
}

export const createAmbience = (ctx: AudioContext, out: AudioNode, noise: { white: AudioBuffer; brown: AudioBuffer }, shot: (name: AmbientShot, bearing: number, far: number, level: number) => void, random: () => number = Math.random) => {
	const beds: Partial<Record<Layer, Bed>> = {};
	const levels: Record<Layer, number> = { wind: 0, whistle: 0, rumble: 0, chirps: 0, murmur: 0, fire: 0, wash: 0 };
	const running: AudioScheduledSourceNode[] = [];
	let gust = 0.5;
	let gustTo = 0.5;
	let gustFor = 0;
	let nextGull = 6 + random() * 14;
	let nextCreak = 8 + random() * 20;
	let nextCrackle = 0.5;
	let disposed = false;

	const loop = (buffer: AudioBuffer, from = 0) => {
		const source = ctx.createBufferSource();
		source.buffer = buffer;
		source.loop = true;
		source.start(0, from);
		running.push(source);
		return source;
	};
	const filter = (type: BiquadFilterType, freq: number, q: number) => {
		const f = ctx.createBiquadFilter();
		f.type = type;
		f.frequency.value = freq;
		f.Q.value = q;
		return f;
	};
	const gain = (value: number) => {
		const g = ctx.createGain();
		g.gain.value = value;
		return g;
	};
	const osc = (type: OscillatorType, freq: number) => {
		const o = ctx.createOscillator();
		o.type = type;
		o.frequency.value = freq;
		o.start();
		running.push(o);
		return o;
	};
	/** A slow wobble on a gain: it swings `depth` either side of where the gain is set. */
	const wobble = (param: AudioParam, hz: number, depth: number, type: OscillatorType = "sine") => {
		const by = gain(depth);
		osc(type, hz).connect(by).connect(param);
	};

	const make: Record<Layer, () => Bed> = {
		// Band-passed noise, wide: the filter and the level move with the gusts.
		wind: () => {
			const level = gain(0);
			const tone = filter("bandpass", 420, 0.6);
			loop(noise.white, 0.3).connect(tone).connect(filter("lowpass", 2400, 0.3)).connect(level).connect(out);
			return { level, tone, said: 0 };
		},
		// A narrow band of the same, wandering in pitch: wind across an edge. Kept low and soft so it never pipes.
		whistle: () => {
			const level = gain(0);
			const tone = filter("bandpass", 760, 22);
			wobble(tone.frequency, 0.07, 110);
			wobble(tone.frequency, 0.19, 45);
			const swell = gain(0.6);
			wobble(swell.gain, 0.13, 0.4);
			loop(noise.white, 0.9).connect(tone).connect(swell).connect(level).connect(out);
			return { level, tone, said: 0 };
		},
		// Brown noise with everything above a low hum taken off, heaving slowly.
		rumble: () => {
			const level = gain(0);
			const heave = gain(0.75);
			wobble(heave.gain, 0.08, 0.25);
			loop(noise.brown, 1.1).connect(filter("lowpass", 95, 0.7)).connect(heave).connect(level).connect(out);
			return { level, tone: null, said: 0 };
		},
		// Two crickets: a soft high tone each, pulsed, in phrases that come and go against one another.
		chirps: () => {
			const level = gain(0);
			for (const [freq, pulse, phrase, pan] of [
				[3050, 17, 0.43, -0.5],
				[2620, 13.5, 0.29, 0.45],
			] as const) {
				const pulsed = gain(0.5);
				wobble(pulsed.gain, pulse, 0.5);
				const phrased = gain(0.35);
				wobble(phrased.gain, phrase, 0.65);
				const side = ctx.createStereoPanner();
				side.pan.value = pan;
				osc("sine", freq).connect(pulsed).connect(phrased).connect(side).connect(level);
			}
			level.connect(out);
			return { level, tone: null, said: 0 };
		},
		// A crowd a way off: brown noise through the two bands voices sit in, swelling and falling.
		murmur: () => {
			const level = gain(0);
			const crowd = gain(0.7);
			wobble(crowd.gain, 0.23, 0.2);
			wobble(crowd.gain, 0.61, 0.1);
			const source = loop(noise.brown, 2.2);
			source.connect(filter("bandpass", 380, 0.9)).connect(crowd);
			const upper = gain(0.35);
			source.connect(filter("bandpass", 950, 1.3)).connect(upper).connect(crowd);
			crowd.connect(level).connect(out);
			return { level, tone: null, said: 0 };
		},
		// A fire's low roar; its spits are single sounds.
		fire: () => {
			const level = gain(0);
			const lick = gain(0.7);
			wobble(lick.gain, 0.9, 0.18);
			wobble(lick.gain, 2.3, 0.12);
			loop(noise.brown, 0.4).connect(filter("bandpass", 420, 0.5)).connect(lick).connect(level).connect(out);
			return { level, tone: null, said: 0 };
		},
		// Water down the hull: a broad hiss that brightens with the speed.
		wash: () => {
			const level = gain(0);
			const tone = filter("bandpass", 700, 0.5);
			const lap = gain(0.8);
			wobble(lap.gain, 0.37, 0.2);
			loop(noise.white, 1.4).connect(tone).connect(lap).connect(level).connect(out);
			return { level, tone, said: 0 };
		},
	};

	const say = (layer: Layer, value: number, t: number, seconds: number) => {
		const had = beds[layer];
		if (!had && value < 0.002) return;
		const bed = had ?? (beds[layer] = make[layer]());
		if (Math.abs(bed.said - value) < 0.0015) return;
		bed.said = value;
		bed.level.gain.setTargetAtTime(value, t, seconds);
	};

	return {
		/** Once a frame: where the player is and what it is like there. */
		update(state: AmbienceState, space: Shelter, dt: number) {
			if (disposed) return;
			const t = ctx.currentTime;
			const want = ambienceLevels(state, space);
			// The wind comes in gusts: it drifts between a lull and a blow, and takes a new mind every few seconds.
			gustFor -= dt;
			if (gustFor <= 0) {
				gustFor = 2 + random() * 5;
				gustTo = 0.15 + random() * 0.85;
			}
			gust += (gustTo - gust) * Math.min(1, dt / 1.6);
			for (const layer of LAYERS) levels[layer] = want[layer];
			say("wind", PEAK.wind * want.wind * (0.55 + 0.6 * gust), t, 0.5);
			say("whistle", PEAK.whistle * want.whistle * (0.3 + 0.9 * gust), t, 0.9);
			say("rumble", PEAK.rumble * want.rumble, t, 0.5);
			say("chirps", PEAK.chirps * want.chirps, t, 2);
			say("murmur", PEAK.murmur * want.murmur, t, 1.5);
			say("fire", PEAK.fire * want.fire, t, 0.6);
			say("wash", PEAK.wash * want.wash, t, 0.4);
			beds.wind?.tone?.frequency.setTargetAtTime(300 + 420 * state.wind + 260 * gust, t, 0.8);
			beds.wash?.tone?.frequency.setTargetAtTime(520 + 900 * clamp(state.wash), t, 0.5);

			const may = mayCall(state, space);
			if (may.gull && (nextGull -= dt) <= 0) {
				nextGull = 14 + random() * 30;
				shot("gull", random() * Math.PI * 2, 6 + random() * 16, 0.6 + random() * 0.4);
			}
			if (may.creak && (nextCreak -= dt) <= 0) {
				nextCreak = 16 + random() * 34;
				shot("creak", random() * Math.PI * 2, 4 + random() * 14, 0.6 + random() * 0.4);
			}
			if (want.fire > 0.05 && (nextCrackle -= dt) <= 0) {
				nextCrackle = (0.25 + random() * 0.9) / (0.4 + 0.6 * want.fire);
				shot("crackle", random() * Math.PI * 2, 0.6 + (1 - want.fire) * 2.5, want.fire * (0.4 + random() * 0.6));
			}
		},
		/** For tests: how much of each layer the place calls for, which have been made, and the gust. */
		debug: () => ({ ...levels, made: LAYERS.filter((layer) => beds[layer]), gust }),
		dispose() {
			disposed = true;
			for (const source of running) {
				try {
					source.stop();
				} catch {
					// One that was never started, or has already been let go, cannot be stopped and need not be.
				}
			}
			for (const bed of Object.values(beds)) bed.level.disconnect();
		},
	};
};

export type GameAmbience = ReturnType<typeof createAmbience>;
