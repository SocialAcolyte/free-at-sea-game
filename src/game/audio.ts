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
import { createAmbience, STILL, type AmbienceState, type AmbientShot, type GameAmbience, type Shelter } from "./ambience";
import type { LayerId, WorkId } from "./dig";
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
export type SpaceKind = "open" | "room" | "dome" | "under" | "cave";
/**
 * Where the listener is: out in the open, in a steel room under the decks, in a glass dome, under the water (and how
 * far, in units), or down a shaft or a tunnel under the dug ground (`cave`: `depth` how far below the ground's own top,
 * and `wet` where the sea fills it).
 */
export interface Space {
	kind: SpaceKind;
	depth?: number;
	wet?: boolean;
}
export interface Point {
	x: number;
	y: number;
	z: number;
}
/** What is underfoot: a plank deck, steel (the rooms under the decks, the domes), sand ashore, a deck in the rain. */
export type Surface = "plank" | "steel" | "sand" | "wet";
/**
 * The sound a motor makes (see `motorMix`): a tug's diesel, an outboard, a sub's thrusters, an electric outboard; a
 * piston aero engine (`prop`), a turboprop (`turbo`), a pair of jets (`jet`) and the Lun's eight (`jets`); a small
 * hovercraft's engine and fan (`fan`) and a big one's gas turbine (`cushion`); an airship's soft engines (`airship`).
 */
export type MotorKind = "tug" | "skiff" | "sub" | "electric" | "prop" | "turbo" | "jet" | "jets" | "fan" | "cushion" | "airship";
/** Another boat under way near by: where it is, how hard its motor is working (0 to 1) and what kind it is. */
export interface BoatHeard extends Point {
	id: string;
	level: number;
	kind: MotorKind;
}

/**
 * How a motor sounds at `on` (0 off to 1 flat out). Two oscillators (`waves`, at `pitch` and `under` Hz) under a
 * low-pass at `cutoff`, `body` loud; a roar of noise band-passed at `roarHz`, and a hiss high-passed at `hissHz` (a
 * jet's exhaust, a hovercraft's skirt); a thin `whine` at `whineHz` (a turbine, a fan); and a throb that beats the
 * whole `beat` times a second, `depth` deep (a radial's exhausts, a fan's blades, two propellers out of step).
 * Everything rises in pitch as it works harder, and is silent at 0.
 */
export interface MotorMix {
	waves: readonly [OscillatorType, OscillatorType];
	pitch: number;
	under: number;
	cutoff: number;
	body: number;
	roar: number;
	roarHz: number;
	roarQ: number;
	hiss: number;
	hissHz: number;
	whine: number;
	whineHz: number;
	beat: number;
	depth: number;
}
const QUIET = { roar: 0, roarHz: 400, roarQ: 0.7, hiss: 0, hissHz: 3200, whine: 0, whineHz: 1000, beat: 0, depth: 0 } as const;
export const motorMix = (kind: MotorKind, level: number): MotorMix => {
	const on = clamp(level);
	// The note climbs by four fifths of itself from idle to flat out.
	const up = 1 + 0.8 * on;
	const old = (base: number, cutoff: number, body: number): MotorMix => ({ ...QUIET, waves: ["sawtooth", "square"], pitch: base * up, under: base * 0.5 * up * 1.01, cutoff, body: body * on });
	switch (kind) {
		case "tug":
			return old(46, 420 + 900 * on, 0.05);
		case "skiff":
			return old(110, 420 + 900 * on, 0.035);
		case "sub":
			return old(38, 260 + 260 * on, 0.05);
		case "electric":
			return { ...old(170, 420 + 900 * on, 0.014), whine: 0.004 * on, whineHz: 680 * up };
		case "prop":
			// Two saws a few cycles apart, beating, and the exhausts' throb quickening as it opens up; the propeller's wash under it.
			return { ...QUIET, waves: ["sawtooth", "sawtooth"], pitch: 58 * up, under: 58 * 1.05 * up, cutoff: 380 + 900 * on, body: 0.045 * on, roar: 0.012 * on, roarHz: 300 + 300 * on, roarQ: 0.8, beat: 7 + 9 * on, depth: 0.3 };
		case "turbo":
			// The blades' buzz (an AI-20's four turn some seventy times a second), the turbine singing over it, and the two props slowly out of step.
			return { ...QUIET, waves: ["sawtooth", "square"], pitch: 70 * up, under: 70 * 2.01 * up, cutoff: 700 + 1400 * on, body: 0.035 * on, roar: 0.02 * on, roarHz: 900 + 700 * on, roarQ: 0.6, whine: 0.009 * on, whineHz: 1500 + 900 * on, beat: 3.2, depth: 0.12 };
		case "jet":
			// Mostly roar: the exhaust's noise, a hiss on top, the fan's whine, and a little rumble under it.
			return { ...QUIET, waves: ["sawtooth", "triangle"], pitch: 55 * up, under: 110 * up, cutoff: 300 + 500 * on, body: 0.012 * on, roar: 0.05 * on, roarHz: 700 + 1100 * on, roarQ: 0.5, hiss: 0.012 * on, hissHz: 4500, whine: 0.007 * on, whineHz: 2400 + 1600 * on };
		case "jets":
			// Eight of them: wider and lower, much louder, and slowly beating against one another.
			return { ...QUIET, waves: ["sawtooth", "sawtooth"], pitch: 45 * up, under: 45 * 1.5 * up, cutoff: 260 + 400 * on, body: 0.02 * on, roar: 0.075 * on, roarHz: 450 + 800 * on, roarQ: 0.35, hiss: 0.016 * on, hissHz: 3800, whine: 0.006 * on, whineHz: 2100 + 1300 * on, beat: 0.6, depth: 0.08 };
		case "fan":
			// A small engine, the fan's roar chopped by its blades, and the air hissing out under the skirt.
			return { ...QUIET, waves: ["sawtooth", "square"], pitch: 92 * up, under: 46 * up * 1.01, cutoff: 500 + 900 * on, body: 0.03 * on, roar: 0.03 * on, roarHz: 380 + 500 * on, roarQ: 0.7, hiss: 0.022 * on, hissHz: 3200, beat: 14 + 16 * on, depth: 0.22 };
		case "cushion":
			// A gas turbine's whine over a big propeller's beat and the lift fan, and the skirt's hiss.
			return { ...QUIET, waves: ["sawtooth", "square"], pitch: 64 * up, under: 128 * up, cutoff: 600 + 1000 * on, body: 0.03 * on, roar: 0.04 * on, roarHz: 420 + 500 * on, roarQ: 0.6, hiss: 0.026 * on, hissHz: 3000, whine: 0.009 * on, whineHz: 1700 + 900 * on, beat: 9 + 6 * on, depth: 0.2 };
		case "airship":
			// Small engines a long way out on the gondola: low, soft and slow, felt more than heard.
			return { ...QUIET, waves: ["triangle", "sawtooth"], pitch: 40 * up, under: 40 * 1.5 * up * 1.004, cutoff: 200 + 260 * on, body: 0.03 * on, roar: 0.008 * on, roarHz: 220, roarQ: 0.7, beat: 1.1 + 1.8 * on, depth: 0.3 };
	}
};
/** How much further than a boat's motor each loud one carries. */
const CARRIES: Partial<Record<MotorKind, number>> = { turbo: 1.2, jet: 1.3, jets: 1.5, cushion: 1.2 };

/** Where a game is (a race, or a game with friends): the seconds to the off while counting, whether it is under way, the marks passed, and how it came out for the player. */
export interface ContestMoment {
	count: number | null;
	running: boolean;
	marks: number;
	result: "win" | "lose" | null;
}
export type ContestCue = "tick" | "go" | "mark" | "win" | "lose";
/** The last five seconds of a count are each beeped. */
const COUNTED = 5;
/**
 * What is to be heard as a game goes from `was` to `now`: a beep for each of the last seconds of the count, the horn
 * at the off, a chime for each mark passed, and a sting at the end, won or lost. Nothing for one joined already under way.
 */
export const contestCue = (was: ContestMoment | null, now: ContestMoment): ContestCue | null => {
	if (now.result && now.result !== (was?.result ?? null)) return now.result;
	if (now.running && was && !was.running && was.count !== null) return "go";
	if (now.count !== null) {
		const second = Math.ceil(now.count);
		const before = was?.count != null ? Math.ceil(was.count) : Infinity;
		return second < before && second >= 1 && second <= COUNTED ? "tick" : null;
	}
	if (now.running && was?.running && now.marks > was.marks) return "mark";
	return null;
};

/**
 * What each place does to what is heard in it: where the low-pass over the world sits (Hz), how much goes to the
 * reverb, how much of the sea comes through, and what the rain is (a hiss in the open, a drumming overhead).
 */
export const SPACES: Record<SpaceKind, { cutoff: number; send: number; sea: number; hiss: number; drum: number }> = {
	open: { cutoff: 20000, send: 0, sea: 1, hiss: 1, drum: 0 },
	room: { cutoff: 2500, send: 0.22, sea: 0.5, hiss: 0, drum: 1 },
	dome: { cutoff: 3200, send: 0.3, sea: 0.45, hiss: 0, drum: 0.35 },
	under: { cutoff: 500, send: 0.35, sea: 0.6, hiss: 0, drum: 0 },
	// Down a shaft or along a tunnel: close and dark, a long low ring, the sea far off overhead and no rain at all.
	cave: { cutoff: 1800, send: 0.45, sea: 0.35, hiss: 0, drum: 0 },
};
/**
 * How much of the world above (the sea, the wind, the town) still comes down to someone `depth` units under the
 * ground's own top: half of it a quarter of a unit (3 m) down, a fifth of it a unit down.
 */
export const buried = (depth: number) => 1 / (1 + 4 * Math.max(0, Number.isFinite(depth) ? depth : 0));
/**
 * The low-pass for a place: under the water it shuts further the deeper one goes; down a shaft or a tunnel it shuts
 * the further under the ground, and further still where the sea fills it.
 */
export const cutoffFor = (space: Space) => {
	const deep = Math.max(0, space.depth ?? 0);
	if (space.kind === "under") return Math.max(180, 500 / (1 + 0.22 * deep));
	if (space.kind === "cave") return space.wet ? Math.max(160, 420 / (1 + 0.15 * deep)) : Math.max(700, SPACES.cave.cutoff / (1 + 0.4 * deep));
	return SPACES[space.kind].cutoff;
};
/** How long each place rings (seconds), and how dull its ring is (the low-pass on the noise it is made of, Hz). */
export const REVERBS: Record<Exclude<SpaceKind, "open">, { seconds: number; tone: number }> = {
	room: { seconds: 0.4, tone: 5200 },
	dome: { seconds: 1.2, tone: 7500 },
	under: { seconds: 2.5, tone: 900 },
	cave: { seconds: 3.4, tone: 520 },
};
/** What the air of a place is to the ambience (ambience.ts): a dry shaft is as a room, a flooded one as the water. */
const shelterOf = (space: Space): Shelter => (space.kind === "cave" ? (space.wet ? "under" : "room") : space.kind);

/** A sound made at a place is at its full level within this far of the ear, and is not played at all beyond the second. */
const REF_DISTANCE = 2;
const MAX_DISTANCE = 40;
/** How many single sounds may be sounding at once. */
export const VOICES = { desktop: 24, phone: 12 } as const;
/** How far a sound's pitch and level are let wander each time it is played, at a spread of 1. */
const DETUNE = 0.03;
const SOFTEN = 0.15;
/** How long a running sound (a pump, a rig's drill) keeps going after it was last said, seconds: the strokes that keep it up come every fifth of a second. */
export const HOLD = 0.6;
/** How hard each layer a tool cuts is, as dig.ts has it (`LAYERS`), for a stroke not told otherwise. */
const BITE: Record<Exclude<LayerId, "bedrock">, number> = { sand: 0, clay: 0.35, stone: 0.75, ore: 1 };
/** The rock drill's whine, Hz: high and singing through sand, dropping as what it bites gets harder. */
export const drillPitch = (hard: number) => 1500 - 800 * clamp(hard);
/** Which sound a stroke of `tool` into `layer` is: the drill's bit in anything, else the layer's own, and bedrock's ring off any tool. */
export const strokeSound = (layer: LayerId, tool: WorkId) => (layer === "bedrock" ? "bedrock" : tool === "drill" ? "drillBit" : `dig${layer[0]!.toUpperCase()}${layer.slice(1)}`);
/** For the other boats' motors: the speed of sound, in units a second. Slow, so that a boat going by is heard to. */
const SOUND_SPEED = 40;

/** What the ground about is, as the land paints it (scatter.ts `Cover`: 1 sand, 2 open grass, 3 wood, 4 rock; 0 is no land). */
export type GroundKind = "sand" | "grass" | "wood" | "rock";
export const GROUND_KINDS: readonly GroundKind[] = ["sand", "grass", "wood", "rock"];
const COVERED: readonly (GroundKind | null)[] = [null, "sand", "grass", "wood", "rock"];
/**
 * What the game says of the land, the caves and the reef about the ear, once a frame (`ambience`). `shore`, while
 * the colonist is ashore: where the feet are (the ear's frame), the land's height at a point of that frame (null over
 * the water) to feel round for the sea with, and what the ground is at a point (`Cover`). `reef`, under the water:
 * how far off the nearest reef life is (units), or a way to ask, which is asked a few times a second.
 */
export interface Around {
	shore?: { x: number; z: number; land: (x: number, z: number) => number | null; cover: (x: number, z: number) => number } | null;
	reef?: number | (() => number) | null;
}
/** Where the sea is from the feet: how far (units; Infinity when none is felt within `SHORE_FELT`), and its compass bearing. */
export interface ShoreFelt {
	far: number;
	bearing: number;
}
/** The rings the land is felt round on for the sea (units out from the feet), and how many ways round each. */
const SHORE_RINGS = [0.35, 0.7, 1.2, 1.9, 2.8, 4, 5.6, 7.8, 10.5, 14] as const;
const SHORE_WAYS = 12;
export const SHORE_FELT = SHORE_RINGS[SHORE_RINGS.length - 1]!;
/**
 * Feels round a point for the sea: ring by ring outward, the first that has water on it (no land, or land under the
 * sea's surface) says how far it is, nearer the more of that ring is water, and which way it lies.
 */
export const shoreAround = (land: (x: number, z: number) => number | null, x: number, z: number): ShoreFelt => {
	const wet = (px: number, pz: number) => {
		const top = land(px, pz);
		return top === null || !Number.isFinite(top) || top < 0;
	};
	if (wet(x, z)) return { far: 0, bearing: 0 };
	let inner = 0;
	for (const r of SHORE_RINGS) {
		let [wx, wz, n] = [0, 0, 0];
		for (let i = 0; i < SHORE_WAYS; i++) {
			const a = (i / SHORE_WAYS) * Math.PI * 2;
			if (!wet(x + Math.cos(a) * r, z + Math.sin(a) * r)) continue;
			n++;
			wx += Math.cos(a);
			wz += Math.sin(a);
		}
		if (n) return { far: r - (r - inner) * (n / SHORE_WAYS), bearing: Math.atan2(wz, wx) };
		inner = r;
	}
	return { far: Infinity, bearing: 0 };
};
/**
 * What the ground about a point is, as shares of one: what is underfoot counts most, what is a stride or two off less,
 * what is a stone's throw off least. Water counts for nothing; all water is no share of anything.
 */
export const groundAround = (cover: (x: number, z: number) => number, x: number, z: number): Record<GroundKind, number> => {
	const share: Record<GroundKind, number> = { sand: 0, grass: 0, wood: 0, rock: 0 };
	let total = 0;
	const add = (px: number, pz: number, weight: number) => {
		const kind = COVERED[cover(px, pz)] ?? null;
		if (!kind) return;
		share[kind] += weight;
		total += weight;
	};
	add(x, z, 3);
	for (const [r, weight] of [
		[0.8, 1],
		[2.2, 0.5],
	] as const)
		for (let i = 0; i < 8; i++) add(x + Math.cos((i * Math.PI) / 4) * r, z + Math.sin((i * Math.PI) / 4) * r, weight);
	if (total > 0) for (const kind of GROUND_KINDS) share[kind] /= total;
	return share;
};

/** The land's, the caves' and the reef's own air: beds that come and go with where the ear is (`surroundLevels`). */
export type Surround = "surf" | "leaves" | "grass" | "insects" | "cave" | "reef";
export const SURROUNDS: readonly Surround[] = ["surf", "leaves", "grass", "insects", "cave", "reef"];
/** What the beds of the land, the caves and the reef are worked out from. */
export interface SurroundState {
	ashore: boolean;
	/** How far in from the sea, units (Infinity: further than it is felt for). */
	inland: number;
	/** The ground about, as shares of one (`groundAround`). */
	ground: Record<GroundKind, number>;
	/** How far off the nearest reef life is under the water, units (Infinity: none). */
	reef: number;
	wind: number;
	night: number;
	tropics: boolean;
	cold: boolean;
	storm: boolean;
}
/** How far in from the sea the surf is still heard (units: 168 m), and how far from the reef its crackle is (48 m). */
export const SURF_HEARD = 14;
export const REEF_HEARD = 4;
/** How far in from the sea the land's own life has come to its full (units): the birds and the insects keep back from the surf. */
const INLAND = 4;
/** How far a distance is towards `of`, 0 to 1: further than it (or not known, or not there at all) is all the way. */
const outOf = (far: number, of: number) => (Number.isNaN(far) || far >= of ? 1 : clamp(far / of));
/**
 * How much of each bed a place calls for, 0 to 1, and how often its single sounds come (a second): birds by day
 * ashore, drips down a dry shaft, fish grunting on the reef. Ashore the surf falls away as one walks in from it
 * while the trees' rustle, the birds and the night's insects come up with the ground about (wood most, then grass,
 * then the open sand, the bare rock least); a roof or the ground overhead keeps most of it out. Down a shaft or a
 * tunnel the low room tone of the place and its drips; under the water near the reef the snapping shrimps'
 * crackle, falling away with the distance from it.
 */
export const surroundLevels = (s: SurroundState, space: Required<Space>): Record<Surround, number> & { birds: number; drips: number; grunts: number } => {
	const shut = space.kind === "cave" ? (space.wet ? 0 : 0.6 * buried(space.depth)) : { open: 1, room: 0.3, dome: 0.2, under: 0 }[space.kind];
	const on = s.ashore ? shut : 0;
	const g = s.ground;
	const wind = clamp(s.wind);
	const inland = outOf(s.inland, INLAND);
	const life = g.wood + 0.45 * g.grass + 0.12 * g.sand + 0.04 * g.rock;
	const night = clamp(s.night);
	const cave = space.kind === "cave";
	const near = space.kind === "under" ? (1 - outOf(s.reef, REEF_HEARD)) ** 2 : 0;
	return {
		surf: on * clamp((1 - outOf(s.inland, SURF_HEARD)) ** 2 * (s.storm ? 1.25 : 1)),
		leaves: on * g.wood * (0.3 + 0.7 * wind) * (s.cold ? 0.4 : 1),
		grass: on * (g.grass + 0.3 * g.sand) * (0.2 + 0.8 * wind),
		insects: s.cold || s.storm ? 0 : on * clamp((night - 0.45) / 0.3) * (s.tropics ? 1 : 0.45) * (0.2 + 0.8 * clamp(g.wood + 0.7 * g.grass + 0.15 * g.sand)) * (0.45 + 0.55 * inland),
		cave: cave ? 0.5 + 0.5 * clamp(space.depth / 0.5) : 0,
		reef: near * (s.tropics ? 1 : s.cold ? 0.25 : 0.55),
		birds: s.storm || shut < 0.25 ? 0 : on * clamp((0.35 - night) / 0.15) * (s.cold ? 0.15 : 1) * (0.06 + 0.3 * life) * (0.4 + 0.6 * inland),
		drips: cave ? (space.wet ? 0.12 : 0.4 + 0.3 * clamp(space.depth)) : 0,
		grunts: near * 0.2,
	};
};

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
	// Digging, drilling and pumping (dig.ts): a spade bitten into sand or rock, a hammer drill's grind, a bilge pump's stroke.
	dig: { gap: 0.18, ref: 4, spread: 1 },
	bedrock: { gap: 0.35, ref: 4, spread: 1 },
	drill: { gap: 0.16, ref: 8, spread: 0.6 },
	pump: { gap: 0.35, ref: 4, spread: 0.5 },
	// One stroke of a tool by the layer it bites (`workStroke`): sand, clay, stone, the deep ore rock, and the rock
	// drill's bit in any of them. Wide in their wander, so that a run of strokes is never one sound over and over.
	digSand: { gap: 0.12, ref: 4, spread: 1.3 },
	digClay: { gap: 0.12, ref: 4, spread: 1.3 },
	digStone: { gap: 0.12, ref: 5, spread: 1.1 },
	digOre: { gap: 0.12, ref: 5, spread: 0.8 },
	drillBit: { gap: 0.12, ref: 6, spread: 0.6 },
	// Oil coming up a rig's drill string.
	glug: { gap: 0.8, ref: 6, spread: 0.6 },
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
	// Craft that fly: a hull leaving the water and coming down on it; the Be-200 scooping and letting her water go.
	unstick: { priority: 2, gap: 0.4, ref: 6 },
	touchdown: { priority: 2, gap: 0.4, ref: 6 },
	scoop: { gap: 0.6, ref: 6, spread: 0.5 },
	release: { priority: 2, gap: 1, ref: 10 },
	// Sea fights: a water cannon, a flare, and what it is like to be on the end of either; a boat going over.
	cannon: { priority: 2, gap: 0.3, ref: 6 },
	flareShot: { priority: 2, gap: 0.5, ref: 6 },
	soaked: { priority: 3, gap: 0.3 },
	capsize: { priority: 3, gap: 1 },
	// Games: the count, the off, a mark passed, and the end.
	tick: { bus: "ui", priority: 3, spread: 0 },
	go: { bus: "ui", priority: 3, spread: 0 },
	mark: { bus: "ui", priority: 2, spread: 0 },
	podium: { bus: "ui", priority: 3, spread: 0 },
	beaten: { bus: "ui", priority: 3, spread: 0 },
	// Cargo: crates coming aboard or going off, and the pay for them.
	crates: { priority: 2, gap: 0.3, ref: 4, spread: 0.5 },
	paid: { bus: "ui", priority: 2, spread: 0 },
	// Planting (landbuild.ts): a seed pressed into the soil or a sprig into the seabed, a plant come on a stage, a grown one picked.
	sow: { gap: 0.1, ref: 3, spread: 0.8 },
	sprout: { priority: 0, gap: 0.2, ref: 3, spread: 0.6 },
	reap: { gap: 0.12, ref: 3, spread: 0.8 },
	// The land's, the caves' and the reef's single sounds (`ambience`): a bird in the trees, a drip down a shaft, a fish on the reef.
	bird: { priority: 0, gap: 0.6, ref: 6, spread: 0.4 },
	drip: { priority: 0, gap: 0.12, ref: 4, spread: 0.5 },
	grunt: { priority: 0, gap: 1, ref: 4, spread: 0.5 },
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
	/** The sea's brown noise, kept for the surf and the room tone of a cave. */
	let murk: AudioBuffer | null = null;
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
	let hum: Engine | null = null;
	let mood: Mood = "harbour";
	let danger = 0;
	const levels: Record<Level, number> = { music: 1, effects: 1, ambience: 1 };
	let space: Required<Space> = { kind: "open", depth: 0, wet: false };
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

	/** Noise that swells in over `attack`, holds, and dies over `release`: water poured, a jet of it, a roar. */
	const wash = (dest: AudioNode, at: number, freq: number, { gain = 0.1, attack = 0.05, hold = 0.2, release = 0.3, q = 0.7, type = "bandpass" }: { gain?: number; attack?: number; hold?: number; release?: number; q?: number; type?: BiquadFilterType } = {}) => {
		if (!ctx || !noise) return;
		const source = ctx.createBufferSource();
		source.buffer = noise;
		const filter = ctx.createBiquadFilter();
		filter.type = type;
		filter.frequency.value = freq * vary.rate;
		filter.Q.value = q;
		const amp = ctx.createGain();
		amp.gain.setValueAtTime(0.0001, at);
		amp.gain.linearRampToValueAtTime(gain * vary.level, at + attack);
		amp.gain.setValueAtTime(gain * vary.level, at + attack + hold);
		amp.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
		source.connect(filter).connect(amp).connect(dest);
		const end = at + attack + hold + release + 0.05;
		source.start(at, random() * 1.5);
		source.stop(end);
		lasts(end);
	};

	/** A held note through a low-pass: a horn, a brass sting. It may bend to `slide` over its length. */
	const held = (dest: AudioNode, at: number, freq: number, { type = "sawtooth", gain = 0.05, attack = 0.03, hold = 0.3, release = 0.2, slide = 0, cutoff = 1600 }: { type?: OscillatorType; gain?: number; attack?: number; hold?: number; release?: number; slide?: number; cutoff?: number } = {}) => {
		if (!ctx) return;
		const osc = ctx.createOscillator();
		osc.type = type;
		osc.frequency.setValueAtTime(freq * vary.rate, at);
		if (slide) osc.frequency.exponentialRampToValueAtTime(slide * vary.rate, at + attack + hold + release);
		const filter = ctx.createBiquadFilter();
		filter.type = "lowpass";
		filter.frequency.value = cutoff;
		const amp = ctx.createGain();
		amp.gain.setValueAtTime(0, at);
		amp.gain.linearRampToValueAtTime(gain * vary.level, at + attack);
		amp.gain.setValueAtTime(gain * vary.level, at + attack + hold);
		amp.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
		osc.connect(filter).connect(amp).connect(dest);
		const end = at + attack + hold + release + 0.05;
		osc.start(at);
		osc.stop(end);
		lasts(end);
	};

	/** Drops off something wet: a few small notes falling away, spread over `over` seconds from `at`. */
	const drips = (dest: AudioNode, at: number, n: number, over: number, gain = 0.018) => {
		for (let i = 0; i < n; i++) {
			const f = 1100 + random() * 1600;
			note(dest, at + random() * over, f, { gain, decay: 0.06, slide: f * 0.6 });
		}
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
		sea.gain.setTargetAtTime((0.08 + 0.08 * calm) * here.sea * overhead(), t, seconds);
		seaFilter.frequency.setTargetAtTime(700 + 900 * calm, t, seconds);
		rain.hiss.gain.setTargetAtTime(0.05 * raining * here.hiss, t, seconds * 2);
		rain.drum.gain.setTargetAtTime(0.09 * raining * here.drum, t, seconds * 2);
	};

	/** How much of the sea and the air above comes down to the listener: all of it, but under the ground. */
	const overhead = () => (space.kind === "cave" ? buried(space.depth) : 1);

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
		const impulses = {
			room: impulse(context, REVERBS.room.seconds, REVERBS.room.tone),
			dome: impulse(context, REVERBS.dome.seconds, REVERBS.dome.tone),
			under: impulse(context, REVERBS.under.seconds, REVERBS.under.tone),
			cave: impulse(context, REVERBS.cave.seconds, REVERBS.cave.tone),
		};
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
		murk = brown;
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

	/** A running motor: the nodes `motorMix` sets, all into `amp`. */
	interface Engine {
		oscs: [OscillatorNode, OscillatorNode];
		tone: BiquadFilterNode;
		body: GainNode;
		noise: AudioBufferSourceNode;
		roarBand: BiquadFilterNode;
		roar: GainNode;
		hissBand: BiquadFilterNode;
		hiss: GainNode;
		whine: OscillatorNode;
		whineAmp: GainNode;
		lfo: OscillatorNode;
		swing: GainNode;
		throb: GainNode;
		amp: GainNode;
		kind: MotorKind;
	}
	const engine = (context: AudioContext, dest: AudioNode, kind: MotorKind): Engine => {
		const gain = (value = 0) => {
			const g = context.createGain();
			g.gain.value = value;
			return g;
		};
		const band = (type: BiquadFilterType) => {
			const f = context.createBiquadFilter();
			f.type = type;
			return f;
		};
		const oscs: [OscillatorNode, OscillatorNode] = [context.createOscillator(), context.createOscillator()];
		const [tone, roarBand, hissBand] = [band("lowpass"), band("bandpass"), band("highpass")];
		const [body, roar, hiss, whineAmp, swing, throb, amp] = [gain(), gain(), gain(), gain(), gain(), gain(1), gain()];
		const source = context.createBufferSource();
		source.buffer = noise;
		source.loop = true;
		const whine = context.createOscillator();
		const lfo = context.createOscillator();
		for (const osc of oscs) osc.connect(tone);
		tone.connect(body).connect(throb);
		source.connect(roarBand).connect(roar).connect(throb);
		source.connect(hissBand).connect(hiss).connect(throb);
		whine.connect(whineAmp).connect(throb);
		lfo.connect(swing).connect(throb.gain);
		throb.connect(amp).connect(dest);
		for (const one of [...oscs, whine, lfo]) one.start();
		source.start(0, random() * 1.5);
		return { oscs, tone, body, noise: source, roarBand, roar, hissBand, hiss, whine, whineAmp, lfo, swing, throb, amp, kind };
	};
	/** Sets a motor to sound as `kind` does at `level`, its layers `share` as loud. */
	const drive = (e: Engine, kind: MotorKind, level: number, t: number, share = 1) => {
		const m = motorMix(kind, level);
		e.oscs[0].type = m.waves[0];
		e.oscs[1].type = m.waves[1];
		e.kind = kind;
		e.oscs[0].frequency.setTargetAtTime(m.pitch, t, 0.2);
		e.oscs[1].frequency.setTargetAtTime(m.under, t, 0.2);
		e.tone.frequency.setTargetAtTime(m.cutoff, t, 0.2);
		e.body.gain.setTargetAtTime(m.body * share, t, 0.25);
		e.roarBand.frequency.setTargetAtTime(m.roarHz, t, 0.25);
		e.roarBand.Q.setTargetAtTime(m.roarQ, t, 0.25);
		e.roar.gain.setTargetAtTime(m.roar * share, t, 0.25);
		e.hissBand.frequency.setTargetAtTime(m.hissHz, t, 0.25);
		e.hiss.gain.setTargetAtTime(m.hiss * share, t, 0.25);
		e.whine.frequency.setTargetAtTime(m.whineHz, t, 0.3);
		e.whineAmp.gain.setTargetAtTime(m.whine * share, t, 0.3);
		// The throb swings the whole between full and `depth` down.
		e.lfo.frequency.setTargetAtTime(Math.max(0.1, m.beat), t, 0.3);
		e.swing.gain.setTargetAtTime(m.beat ? m.depth / 2 : 0, t, 0.3);
		e.throb.gain.setTargetAtTime(m.beat ? 1 - m.depth / 2 : 1, t, 0.3);
	};
	/** What a passing motor's pitch is bent on: its notes and its roar. */
	const pitched = (e: Engine) => [...e.oscs, e.whine, e.noise];

	/**
	 * A sound that runs for as long as the work does: a pump draining a room, a rig's drill string turning. It is kept
	 * going by being said again (every stroke of the work says it) and fades of itself `HOLD` seconds after the last
	 * time, or at once when it is told to stop. It is not one of the single sounds, so it takes no voice from them.
	 */
	interface Loop {
		name: string;
		amp: GainNode;
		runs: AudioScheduledSourceNode[];
		pan: PannerNode | null;
		until: number;
		/** Sets what changes as the work goes on (how full the room still is), from `t`. */
		set: (level: number, t: number) => void;
		level: number;
	}
	const loops = new Map<string, Loop>();
	/** Loops faded out, kept until their last sound has died away. */
	let ending: { loop: Loop; at: number }[] = [];
	/** Starts the loop `name` (or keeps it going), at `level`, from where it is made. */
	/** When each loop was last said, by the clock: before sound has started it is counted as it would have been heard. */
	const saidAt = new Map<string, number>();
	const keep = (name: string, level: number, at: Point | null | undefined, make: (context: AudioContext, amp: GainNode) => Pick<Loop, "runs" | "set">) => {
		const wall = clock();
		const fresh = wall - (saidAt.get(name) ?? -Infinity) > HOLD;
		saidAt.set(name, wall);
		if (!ctx || !world || !noise) {
			if (fresh) count(name);
			return;
		}
		const t = ctx.currentTime;
		let loop = loops.get(name);
		if (!loop) {
			count(name);
			const amp = ctx.createGain();
			amp.gain.value = 0;
			let pan: PannerNode | null = null;
			if (at) {
				pan = ctx.createPanner();
				pan.panningModel = hrtf ? "HRTF" : "equalpower";
				pan.distanceModel = "inverse";
				pan.refDistance = REF_DISTANCE * 2;
				pan.maxDistance = MAX_DISTANCE;
				pan.positionX.value = at.x;
				pan.positionY.value = at.y;
				pan.positionZ.value = at.z;
				amp.connect(pan).connect(world);
			} else amp.connect(world);
			loop = { name, amp, pan, until: t, level, ...make(ctx, amp) };
			loops.set(name, loop);
			amp.gain.setTargetAtTime(1, t, 0.12);
		} else if (at && loop.pan) {
			loop.pan.positionX.linearRampToValueAtTime(at.x, t + 0.05);
			loop.pan.positionY.linearRampToValueAtTime(at.y, t + 0.05);
			loop.pan.positionZ.linearRampToValueAtTime(at.z, t + 0.05);
		}
		loop.until = t + HOLD;
		loop.level = level;
		loop.set(level, t);
	};
	/** Fades a loop out and lets its sounds stop once it is silent. */
	const end = (name: string) => {
		saidAt.delete(name);
		const loop = loops.get(name);
		if (!loop) return;
		loops.delete(name);
		const t = ctx?.currentTime ?? 0;
		loop.amp.gain.cancelScheduledValues(t);
		loop.amp.gain.setTargetAtTime(0, t, 0.1);
		for (const run of loop.runs) run.stop(t + 0.6);
		ending.push({ loop, at: t + 0.7 });
	};
	/** Each frame: the loops no longer said to are let fade, and those faded are let go. */
	const tend = (t: number) => {
		for (const [name, loop] of loops) if (t >= loop.until) end(name);
		ending = ending.filter(({ loop, at }) => {
			if (at > t) return true;
			loop.amp.disconnect();
			loop.pan?.disconnect();
			return false;
		});
	};
	/** A gain node at `value`. */
	const gainOf = (context: AudioContext, value = 0) => {
		const g = context.createGain();
		g.gain.value = value;
		return g;
	};
	/** A filter of `type` at `freq` Hz. */
	const filterOf = (context: AudioContext, type: BiquadFilterType, freq: number, q = 0.7) => {
		const f = context.createBiquadFilter();
		f.type = type;
		f.frequency.value = freq;
		f.Q.value = q;
		return f;
	};
	/** A running oscillator of `type` at `freq` Hz. */
	const oscOf = (context: AudioContext, type: OscillatorType, freq: number) => {
		const o = context.createOscillator();
		o.type = type;
		o.frequency.value = freq;
		return o;
	};
	/** A loop of the noise, started somewhere in it. */
	const noiseOf = (context: AudioContext) => {
		const source = context.createBufferSource();
		source.buffer = noise;
		source.loop = true;
		return source;
	};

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

	/** Grit thrown off a stroke: `n` small clicks of noise about `freq` Hz, scattered over `over` seconds and falling away. */
	const grit = (dest: AudioNode, at: number, freq: number, n: number, over: number, gain: number) => {
		for (let i = 0; i < n; i++) puff(dest, at + random() * over, freq * (0.75 + random() * 0.5), { gain: gain * (1 - (0.5 * i) / n), decay: 0.015 + random() * 0.02, q: 1.6 });
	};
	/** A tool struck on bedrock and thrown back: a hard ring and a jar, no bite. */
	const thrownBack = (d: AudioNode, t: number) => {
		note(d, t, 2650, { type: "triangle", gain: 0.07, decay: 0.32 });
		note(d, t, 3710, { type: "sine", gain: 0.035, decay: 0.22 });
		puff(d, t, 3200, { gain: 0.06, decay: 0.05, q: 2 });
		note(d, t + 0.01, 70, { type: "sine", gain: 0.09, decay: 0.12, slide: 50 });
	};
	/** Whether the listener is in the water, where a stroke's thin top end does not carry and it is felt as a thud. */
	const inWater = () => space.kind === "under" || (space.kind === "cave" && space.wet);

	/**
	 * One stroke of a digging or mining tool into `layer`, `hard` as rock (0 sand to 1 the hardest a tool cuts). A
	 * shovel's spade into sand is a soft hiss and a thump; into clay wetter and duller, a squelch and a low thud. A pick on
	 * stone is a clink with grit thrown off it; on the deep ore rock brighter, with a metallic ring left after it. The
	 * dredge's hose sucks at whatever it takes. Each is a little different every time: its parts come a moment early or
	 * late, the grit is more or less, the pitch and the level wander (`SOUNDS`).
	 */
	const bite = (d: AudioNode, t: number, layer: Exclude<LayerId, "bedrock">, tool: WorkId, hard: number) => {
		const wet = inWater();
		const late = () => random() * 0.012;
		if (layer === "sand") {
			// The spade's blade sliding in, the sand's hiss off it, and the thump of the load lifted.
			wash(d, t + late(), wet ? 1300 : 2600, { gain: wet ? 0.03 : 0.045, attack: 0.012, hold: 0.03 + random() * 0.03, release: 0.12, q: 0.6 });
			note(d, t + 0.02 + late(), 92 + 20 * hard, { type: "sine", gain: 0.15, decay: 0.09, slide: 52 });
			puff(d, t + 0.02, 320, { gain: 0.06, decay: 0.12, type: "lowpass" });
			if (!wet) grit(d, t + 0.03, 3800, 2 + Math.floor(random() * 3), 0.12, 0.01);
		} else if (layer === "clay") {
			// Packed and wet: a dull, low thud, the blade sucked at as it comes out, and a little water after it.
			note(d, t + late(), 68 + 16 * hard, { type: "triangle", gain: 0.16, decay: 0.12, slide: 44 });
			puff(d, t, 480 + random() * 120, { gain: 0.08, decay: 0.16, q: 4 });
			note(d, t + 0.06 + late(), 330, { type: "sine", gain: 0.03, attack: 0.02, decay: 0.1, slide: 190 });
			if (!wet) drips(d, t + 0.1, 1 + Math.floor(random() * 2), 0.18, 0.008);
		} else {
			// Rock: the point's clink, struck high and inharmonic, a knock under it and chips thrown off. The ore rock rings on.
			const ore = layer === "ore";
			const clink = (ore ? 2350 : 1750) * (1 + 0.06 * (random() - 0.5));
			note(d, t, clink, { type: "triangle", gain: wet ? 0.025 : 0.06, decay: ore ? 0.14 : 0.08 });
			note(d, t, clink * 1.59, { type: "sine", gain: wet ? 0.01 : 0.025, decay: 0.06 });
			if (ore) {
				// The metal in it left ringing: two partials a long way out of tune with each other, dying slowly.
				note(d, t + 0.004, clink * 2.71, { type: "sine", gain: wet ? 0.008 : 0.03, decay: 0.45 + random() * 0.15 });
				note(d, t + 0.004, clink * 3.93, { type: "sine", gain: wet ? 0.004 : 0.014, decay: 0.3 });
			}
			puff(d, t, 2100 + 800 * hard, { gain: 0.07, decay: 0.04, q: 1.2 });
			note(d, t + 0.003, 150 + 40 * hard, { type: "triangle", gain: 0.08, decay: 0.06, slide: 85 });
			if (!wet) grit(d, t + 0.02, ore ? 5200 : 4000, 4 + Math.floor(random() * 4), 0.22, 0.016);
			else note(d, t + 0.02, 95, { type: "sine", gain: 0.06, decay: 0.12, slide: 60 });
		}
		if (tool === "pick" && (layer === "sand" || layer === "clay")) note(d, t, 240 + 60 * hard, { type: "triangle", gain: 0.06, decay: 0.04 });
		if (tool === "dredge") {
			// The hose's suck: a low roar swelling in over the stroke and a gulp as the load goes up it.
			wash(d, t, layer === "clay" ? 420 : 650, { gain: 0.06, attack: 0.05, hold: 0.08, release: 0.15, q: 0.9, type: "lowpass" });
			note(d, t + 0.08 + late(), 130, { type: "sine", gain: 0.07, attack: 0.02, decay: 0.12, slide: 72 });
		}
	};
	/**
	 * The rock drill's bit: a whine that drops in pitch the harder what it bites (a high sing through sand, a labouring
	 * moan in the ore rock), the hammer's quick knocks under it, and grit by the layer.
	 */
	const bore = (d: AudioNode, t: number, layer: Exclude<LayerId, "bedrock">, hard: number) => {
		const wet = inWater();
		const pitch = drillPitch(hard);
		held(d, t, pitch, { type: "sawtooth", gain: wet ? 0.018 : 0.03, attack: 0.012, hold: 0.12, release: 0.06, slide: pitch * (0.9 - 0.05 * hard), cutoff: wet ? 900 : 3200 });
		held(d, t, pitch / 2, { type: "square", gain: 0.012, attack: 0.012, hold: 0.12, release: 0.05, cutoff: 1200 });
		for (let n = 0; n < 4; n++) puff(d, t + n * 0.045 + random() * 0.006, 380 + 260 * hard, { gain: 0.06, decay: 0.03, q: 1.4 });
		if (!wet && layer !== "sand" && layer !== "clay") grit(d, t + 0.02, layer === "ore" ? 5000 : 3800, 3 + Math.floor(random() * 3), 0.16, 0.012);
		else if (!wet) wash(d, t, 2400, { gain: 0.02, attack: 0.01, hold: 0.08, release: 0.08 });
	};

	// ── The land's, the caves' and the reef's own air (`ambience`, `surroundLevels`) ─────────────────────────────
	/** What the game last said of the land and the reef about the ear. */
	let about: Around = {};
	/** The ground about and how far in from the sea, as last felt for (`shoreAround`, `groundAround`), and as it is let drift there. */
	const felt = { at: -Infinity, far: Infinity, bearing: 0, ground: { sand: 0, grass: 0, wood: 0, rock: 0 } as Record<GroundKind, number>, reefAt: -Infinity, reef: Infinity };
	const ground: Record<GroundKind, number> = { sand: 0, grass: 0, wood: 0, rock: 0 };
	let surrounding: ReturnType<typeof surroundLevels> = { surf: 0, leaves: 0, grass: 0, insects: 0, cave: 0, reef: 0, birds: 0, drips: 0, grunts: 0 };
	/** The loudest each bed gets, as a gain on what it is made of. */
	const SURROUND_PEAK: Record<Surround, number> = { surf: 0.16, leaves: 0.05, grass: 0.045, insects: 0.05, cave: 0.11, reef: 0.26 };
	/** How slowly each bed comes and goes (seconds): the walk inland is a long cross-fade, the reef's a swim's. */
	const SURROUND_EASE: Record<Surround, number> = { surf: 1.6, leaves: 1.4, grass: 1.4, insects: 2.5, cave: 0.8, reef: 1 };
	interface AirBed {
		level: GainNode;
		runs: AudioScheduledSourceNode[];
		said: number;
		/** A filter the frame moves (the surf's, duller the further in; the reef's, duller the further off). */
		tone?: BiquadFilterNode;
		/** The surf's: where it is heard from, and what its breakers are played into. */
		pan?: PannerNode;
		input?: AudioNode;
	}
	const airBeds: Partial<Record<Surround, AirBed>> = {};
	const timers = { breaker: 2, bird: 3, drip: 0.6, grunt: 2, gust: 0, gustTo: 0.5, gustNow: 0.5 };
	/** A spot in the roof that keeps dripping, steadily, for a while: most of a cave's drips come from it. */
	let leak = { bearing: 0, far: 1, up: 0.3, every: 1.7, until: -Infinity };
	/** A slow wobble on a param: it swings `depth` either side of where the param is set. */
	const wobbleOf = (c: AudioContext, param: AudioParam, hz: number, depth: number, runs: AudioScheduledSourceNode[], type: OscillatorType = "sine") => {
		const o = oscOf(c, type, hz);
		o.connect(gainOf(c, depth)).connect(param);
		o.start();
		runs.push(o);
	};
	/** A loop of a buffer started somewhere in it. */
	const loopOf = (c: AudioContext, buffer: AudioBuffer | null, runs: AudioScheduledSourceNode[]) => {
		const source = c.createBufferSource();
		source.buffer = buffer;
		source.loop = true;
		source.start(0, random() * 1.5);
		runs.push(source);
		return source;
	};
	/**
	 * Snapping shrimps, thousands of them: a crackle of single clicks, each a fifth of a millisecond, most faint and a
	 * few loud, scattered at random some five hundred a second and different in each ear. Made once, when first heard.
	 */
	const clicks = (c: AudioContext) => {
		const buffer = c.createBuffer(2, Math.round(c.sampleRate * 3), c.sampleRate);
		const ring = Math.max(1, c.sampleRate * 0.0002);
		for (let channel = 0; channel < 2; channel++) {
			const data = buffer.getChannelData(channel);
			const n = Math.round(data.length * (500 / c.sampleRate));
			for (let k = 0; k < n; k++) {
				const at = Math.floor(Math.random() * data.length);
				const loud = (Math.random() * 2 - 1) * 0.08 * Math.min(12, 1 / (0.04 + Math.random()));
				for (let i = 0; i < ring * 6 && at + i < data.length; i++) data[at + i]! += loud * Math.exp(-i / ring) * (i % 2 ? -1 : 1);
			}
		}
		return buffer;
	};
	const makeBed: Record<Surround, (c: AudioContext, out: AudioNode) => AirBed> = {
		// The sea breaking on the shore: a low wash that heaves, and breakers on it now and then (`surround`), heard from
		// the way the sea is and duller the further in from it.
		surf: (c, out) => {
			const runs: AudioScheduledSourceNode[] = [];
			const level = gainOf(c, 0);
			const tone = filterOf(c, "lowpass", 1800, 0.5);
			const pan = c.createPanner();
			pan.panningModel = "equalpower";
			pan.distanceModel = "linear";
			pan.rolloffFactor = 0;
			const input = gainOf(c, 1);
			input.connect(tone).connect(level).connect(pan).connect(out);
			const heave = gainOf(c, 0.55);
			wobbleOf(c, heave.gain, 0.07, 0.2, runs);
			wobbleOf(c, heave.gain, 0.17, 0.08, runs);
			loopOf(c, murk, runs).connect(filterOf(c, "lowpass", 520, 0.5)).connect(heave).connect(input);
			return { level, runs, said: 0, tone, pan, input };
		},
		// Wind in the trees: a dry clatter of palm fronds in the warm, a leafy hush elsewhere, fluttering as the leaves do.
		leaves: (c, out) => {
			const runs: AudioScheduledSourceNode[] = [];
			const level = gainOf(c, 0);
			const tone = filterOf(c, "bandpass", 2400, 0.7);
			const flutter = gainOf(c, 0.7);
			wobbleOf(c, flutter.gain, 9.5, 0.18, runs, "triangle");
			wobbleOf(c, flutter.gain, 0.31, 0.12, runs);
			loopOf(c, noise, runs).connect(tone).connect(filterOf(c, "highpass", 900, 0.5)).connect(flutter).connect(level).connect(out);
			return { level, runs, said: 0, tone };
		},
		// Wind through grass: softer and lower, and smooth.
		grass: (c, out) => {
			const runs: AudioScheduledSourceNode[] = [];
			const level = gainOf(c, 0);
			const tone = filterOf(c, "bandpass", 1500, 0.6);
			const sway = gainOf(c, 0.75);
			wobbleOf(c, sway.gain, 0.23, 0.22, runs);
			loopOf(c, noise, runs).connect(tone).connect(sway).connect(level).connect(out);
			return { level, runs, said: 0, tone };
		},
		// Insects in the trees at night: two shrill bands of buzzing, each pulsed fast and in phrases, out of step.
		insects: (c, out) => {
			const runs: AudioScheduledSourceNode[] = [];
			const level = gainOf(c, 0);
			const source = loopOf(c, noise, runs);
			for (const [freq, pulse, phrase, side] of [
				[5200, 44, 0.53, -0.55],
				[4150, 29, 0.37, 0.5],
				[6100, 61, 0.21, 0.1],
			] as const) {
				const pulsed = gainOf(c, 0.5);
				wobbleOf(c, pulsed.gain, pulse, 0.5, runs, "square");
				const phrased = gainOf(c, 0.4);
				wobbleOf(c, phrased.gain, phrase, 0.6, runs);
				const pan = c.createStereoPanner();
				pan.pan.value = side;
				source.connect(filterOf(c, "bandpass", freq, 7)).connect(pulsed).connect(phrased).connect(pan).connect(level);
			}
			level.connect(out);
			return { level, runs, said: 0 };
		},
		// The room tone of a hole in the ground: a low rumble, and a faint hollow note where the air in it rings, breathing.
		cave: (c, out) => {
			const runs: AudioScheduledSourceNode[] = [];
			const level = gainOf(c, 0);
			const source = loopOf(c, murk, runs);
			const breathe = gainOf(c, 0.8);
			wobbleOf(c, breathe.gain, 0.05, 0.15, runs);
			source.connect(filterOf(c, "lowpass", 140, 0.7)).connect(breathe);
			const tone = filterOf(c, "bandpass", 210, 7);
			const hollow = gainOf(c, 2.2);
			wobbleOf(c, hollow.gain, 0.09, 0.8, runs);
			source.connect(tone).connect(hollow).connect(breathe);
			breathe.connect(level).connect(out);
			return { level, runs, said: 0, tone };
		},
		// The reef's crackle, heard in the water and so not through the place's dulling of what is above it.
		reef: (c, out) => {
			const runs: AudioScheduledSourceNode[] = [];
			const level = gainOf(c, 0);
			const tone = filterOf(c, "lowpass", 7000, 0.5);
			loopOf(c, clicks(c), runs).connect(filterOf(c, "highpass", 1500, 0.6)).connect(tone).connect(level).connect(out);
			return { level, runs, said: 0, tone };
		},
	};
	const sayBed = (name: Surround, value: number, t: number) => {
		if (!ctx || !ambienceIn || !ducks) return;
		const had = airBeds[name];
		if (!had && value < 0.002) return;
		const bed = had ?? (airBeds[name] = makeBed[name](ctx, name === "reef" ? ducks.ambience : ambienceIn));
		if (Math.abs(bed.said - value) < 0.0015) return;
		bed.said = value;
		bed.level.gain.setTargetAtTime(value, t, SURROUND_EASE[name]);
	};

	/** A bird in the trees, by what is about: a trill, a warble, a dove's coo in the warm, a two-note whistle, a few chips. */
	const birdSong = (d: AudioNode, t: number) => {
		const g = ground;
		const tropics = weather.tropics;
		const kinds = [
			["trill", 0.35 * g.wood + 0.2 * g.grass],
			["warble", 0.3 * g.wood + 0.15 * g.grass],
			["coo", (tropics ? 0.25 : 0.08) * g.wood + 0.05 * g.grass],
			["whistle", 0.15 * g.wood + 0.3 * g.grass + 0.3 * g.sand],
			["chip", 0.3 * g.grass + 0.6 * g.sand + 0.5 * g.rock],
		] as const;
		let pick = random() * kinds.reduce((sum, [, w]) => sum + w, 0);
		const kind = kinds.find(([, w]) => (pick -= w) <= 0)?.[0] ?? "chip";
		if (kind === "trill") {
			const base = 3500 + random() * 900;
			const n = 8 + Math.floor(random() * 8);
			for (let i = 0; i < n; i++) note(d, t + i * 0.034, base * (1 + 0.03 * Math.sin(i * 1.7)), { gain: 0.016 * (1 - (0.4 * i) / n), attack: 0.003, decay: 0.028, slide: base * 1.12 });
		} else if (kind === "warble") {
			let at = t;
			for (let i = 0, n = 5 + Math.floor(random() * 4); i < n; i++) {
				const f = 2100 + random() * 1800;
				const long = 0.05 + random() * 0.06;
				note(d, at, f, { gain: 0.018, attack: 0.008, decay: long, slide: f * (0.85 + random() * 0.35) });
				at += long + 0.03 + random() * 0.05;
			}
		} else if (kind === "coo") {
			// Hoo, HOO-oo, hoo: soft and low, each note leaning down at its end.
			[
				[0, 520, 0.12],
				[0.42, 580, 0.22],
				[0.95, 500, 0.14],
			].forEach(([at, f, hold]) => held(d, t + at!, f!, { type: "sine", gain: 0.028, attack: 0.06, hold: hold!, release: 0.12, slide: f! * 0.93, cutoff: 1400 }));
		} else if (kind === "whistle") {
			const f = 2500 + random() * 700;
			for (const rep of random() < 0.4 ? [0, 0.7] : [0]) {
				note(d, t + rep, f, { gain: 0.02, attack: 0.02, decay: 0.16, slide: f * 1.08 });
				note(d, t + rep + 0.2, f * 0.78, { gain: 0.018, attack: 0.02, decay: 0.2, slide: f * 0.7 });
			}
		} else {
			const f = 4600 + random() * 1300;
			for (let i = 0, n = 2 + Math.floor(random() * 3); i < n; i++) note(d, t + i * (0.11 + random() * 0.05), f, { gain: 0.014, attack: 0.002, decay: 0.022, slide: f * 0.72 });
		}
	};
	/** A drop off a cave's roof: a plink rising as the bubble it makes rings, a tick, and now and then a second off the splash. In a flooded one, a dull plunk overhead. */
	const dripNote = (d: AudioNode, t: number, wet: boolean) => {
		if (wet) {
			const f = 260 + random() * 200;
			note(d, t, f, { gain: 0.04, attack: 0.002, decay: 0.09, slide: f * 1.5 });
			return;
		}
		const f = 650 + random() * 750;
		note(d, t, f, { gain: 0.045, attack: 0.001, decay: 0.07, slide: f * (1.7 + random() * 0.5) });
		puff(d, t, 2600, { gain: 0.012, decay: 0.01, q: 2 });
		if (random() < 0.35) {
			const g = f * (1.1 + random() * 0.3);
			note(d, t + 0.06 + random() * 0.06, g, { gain: 0.018, attack: 0.001, decay: 0.05, slide: g * 1.6 });
		}
	};
	/** A fish on the reef: a grunt (a quick train of knocks), a boom from something big, or a damselfish's pops. */
	const gruntNote = (d: AudioNode, t: number) => {
		const which = random();
		if (which < 0.5) {
			const f = 140 + random() * 90;
			for (let i = 0, n = 5 + Math.floor(random() * 6); i < n; i++) note(d, t + i * (0.014 + random() * 0.004), f, { type: "triangle", gain: 0.05, attack: 0.003, decay: 0.022 });
		} else if (which < 0.75) {
			note(d, t, 78 + random() * 20, { gain: 0.07, attack: 0.02, decay: 0.35, slide: 60 });
			puff(d, t, 160, { gain: 0.03, decay: 0.25, type: "lowpass" });
		} else for (let i = 0, n = 2 + Math.floor(random() * 3); i < n; i++) note(d, t + i * 0.09, 380 + random() * 120, { type: "triangle", gain: 0.035, attack: 0.002, decay: 0.03, slide: 300 });
	};
	/** The wind's mind in the trees: it drifts between a lull and a blow, as the ambience's own does. */
	const gusting = (dt: number) => {
		if ((timers.gust -= dt) <= 0) {
			timers.gust = 1.5 + random() * 4;
			timers.gustTo = 0.2 + random() * 0.8;
		}
		timers.gustNow += (timers.gustTo - timers.gustNow) * Math.min(1, dt / 1.2);
		return timers.gustNow;
	};
	/** Once a frame (from `setSpace`): what is about the ear is felt for, the beds turned up and down, and the single sounds let come. */
	const surround = (t: number, dt: number) => {
		const shore = about.shore ?? null;
		if (shore && t >= felt.at) {
			felt.at = t + 0.35;
			Object.assign(felt, shoreAround(shore.land, shore.x, shore.z));
			felt.ground = groundAround(shore.cover, shore.x, shore.z);
		}
		if (!shore) felt.at = -Infinity;
		const reef = about.reef;
		if (typeof reef === "function" && t >= felt.reefAt) {
			felt.reefAt = t + 0.25;
			felt.reef = reef();
		} else if (typeof reef !== "function") {
			felt.reefAt = -Infinity;
			felt.reef = reef ?? Infinity;
		}
		// The ground about is let drift to what it is now, so that walking from the beach into the trees is a slow cross-fade.
		const ease = Math.min(1, dt / 2.5);
		for (const kind of GROUND_KINDS) ground[kind] += ((shore ? felt.ground[kind] : 0) - ground[kind]) * ease;
		const far = overhead();
		surrounding = surroundLevels({ ashore: !!shore, inland: felt.far, ground, reef: felt.reef, wind: weather.wind * far, night: weather.night, tropics: weather.tropics, cold: weather.cold, storm: weather.storm }, space);
		const gust = gusting(dt);
		for (const name of SURROUNDS) sayBed(name, SURROUND_PEAK[name] * surrounding[name] * (name === "leaves" || name === "grass" ? 0.6 + 0.6 * gust : 1), t);
		const { surf, leaves, grass: blades, cave, reef: crackle } = airBeds;
		if (surf?.tone && surf.pan && shore) {
			surf.tone.frequency.setTargetAtTime(2200 - 1700 * outOf(felt.far, 10), t, 0.8);
			const off = Math.max(1, Number.isFinite(felt.far) ? felt.far : SHORE_FELT);
			surf.pan.positionX.setTargetAtTime(shore.x + Math.cos(felt.bearing) * off, t, 0.5);
			surf.pan.positionY.setTargetAtTime(0, t, 0.5);
			surf.pan.positionZ.setTargetAtTime(shore.z + Math.sin(felt.bearing) * off, t, 0.5);
		}
		leaves?.tone?.frequency.setTargetAtTime((weather.tropics ? 3300 : 2300) + 700 * gust, t, 0.6);
		blades?.tone?.frequency.setTargetAtTime(1300 + 500 * gust, t, 0.8);
		cave?.tone?.frequency.setTargetAtTime((space.wet ? 150 : 210) / (1 + 0.25 * space.depth), t, 1);
		crackle?.tone?.frequency.setTargetAtTime(3200 + 4300 * (1 - outOf(felt.reef, REEF_HEARD)), t, 0.6);
		// The breakers: one every six to twelve seconds, rolling in, crashing, and the foam drawing back.
		if (surf?.input && surrounding.surf > 0.01 && (timers.breaker -= dt) <= 0) {
			timers.breaker = 6 + random() * 6;
			const big = 0.7 + random() * 0.6;
			wash(surf.input, t, 700, { gain: 0.5 * big, attack: 0.9, hold: 0.25, release: 2.6, q: 0.5, type: "lowpass" });
			wash(surf.input, t + 0.8, 2600, { gain: 0.1 * big, attack: 0.12, hold: 0.3, release: 2.4, type: "highpass" });
			note(surf.input, t + 0.85, 58, { gain: 0.1 * big, attack: 0.02, decay: 0.5, slide: 40 });
		}
		// The birds, by day ashore, in the trees about.
		if (surrounding.birds > 0.004 && (timers.bird -= dt) <= 0) {
			timers.bird = (0.4 + random() * 1.2) / surrounding.birds;
			play("bird", birdSong, around(random() * Math.PI * 2, 1.5 + random() * 5, 0.4 + random() * 0.6));
		}
		// Drips down a shaft: most from one leak in the roof, steadily for a while, the rest from anywhere about.
		if (surrounding.drips > 0 && (timers.drip -= dt) <= 0) {
			if (t > leak.until) leak = { bearing: random() * Math.PI * 2, far: 0.4 + random() * 1.4, up: 0.15 + random() * 0.4, every: 1.2 + random() * 1.4, until: t + 15 + random() * 25 };
			const steady = !space.wet && random() < 0.6;
			timers.drip = steady ? leak.every * (0.95 + random() * 0.1) : (0.5 + random() * 1.5) / surrounding.drips;
			const wet = space.wet;
			play("drip", (d, at) => dripNote(d, at, wet), steady ? around(leak.bearing, leak.far, leak.up) : around(random() * Math.PI * 2, 0.4 + random() * 1.8, 0.1 + random() * 0.5));
		}
		// A fish now and then on the reef.
		if (surrounding.grunts > 0.01 && (timers.grunt -= dt) <= 0) {
			timers.grunt = (1 + random() * 3) / surrounding.grunts;
			play("grunt", gruntNote, around(random() * Math.PI * 2, 0.5 + random() * 2.5, -0.3 + random() * 0.3));
		}
	};
	/** Each plant's last stage heard (`grown`), by which it is. */
	const stages = new Map<string, number>();

	/** The other boats heard just now, by who they are: each a motor of its own, placed where the boat is. */
	interface Motor {
		engine: Engine;
		pan: PannerNode;
		far: number;
		goneAt: number;
	}
	const motors = new Map<string, Motor>();
	let motorsAt = 0;
	/** The plane's engine while it is in the air, so that it can be followed across the sky. */
	let flying: { pan: PannerNode; until: number } | null = null;
	let foot = 0;

	page?.addEventListener("visibilitychange", sync);
	/** Each game's last moment heard (`contest`), by which game it is. */
	const contests = new Map<string, ContestMoment>();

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
			const depth = next.kind === "under" || next.kind === "cave" ? Math.max(0, Number.isFinite(next.depth) ? (next.depth ?? 0) : 0) : 0;
			const wet = next.kind === "cave" && !!next.wet;
			const moved = next.kind !== space.kind || wet !== space.wet;
			// Down a shaft the sea and the wind above fade as it goes deeper, so the depth itself is heard there.
			const sunk = next.kind === "cave" && Math.abs(depth - space.depth) > 0.02;
			if (moved || sunk || Math.abs(cutoffFor({ kind: next.kind, depth, wet }) - cutoff) > cutoff * 0.02) {
				space = { kind: next.kind, depth, wet };
				applySpace();
				if (moved || sunk) applyBeds(0.3);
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
			// Under the ground the wind, the town and the wash come down the shaft as faintly as the sea does.
			const far = overhead();
			const dt = clamp(t - frameAt, 0, 0.25);
			air?.update(far < 1 ? { ...weather, wind: weather.wind * far, residents: weather.residents * far, wash: weather.wash * far } : weather, shelterOf(space), dt);
			frameAt = t;
			surround(t, dt);
			prune(t);
			tend(t);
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
		/**
		 * The land, the caves and the reef about the ear, said every frame with `setAmbience` (`Around`): ashore, the
		 * surf from the way the sea is, falling away as one walks inland; the wind in the palms and the grass by the
		 * ground about; birds by day and insects on a warm night, coming up away from the surf. Under the water near the
		 * reef, the snapping shrimps' crackle and a fish grunting now and then, fading with the distance from it. Down a
		 * shaft or along a tunnel (`setSpace`'s cave), its room tone and drips, whatever is said here. Left unsaid, it is
		 * none of them.
		 */
		ambience(next: Around) {
			about = next;
		},
		/** 0 by day, 1 at night: the tune quietens and the sea comes forward. */
		setNight(value: number) {
			if (ctx && music) music.gain.setTargetAtTime(0.85 - 0.25 * value, ctx.currentTime, 1);
		},
		/** What the music plays to: out sailing, in harbour, night, below the water, a storm, the town, a celebration. Said every frame; it changes on a bar line. */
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
		motor(level: number, kind: MotorKind | null) {
			if (!ctx || !world) return;
			const t = ctx.currentTime;
			if (!hum && kind && level > 0.01) hum = engine(ctx, world, kind);
			if (!hum) return;
			drive(hum, kind ?? hum.kind, kind ? level : 0, t);
			hum.amp.gain.setTargetAtTime(muted ? 0 : 1, t, 0.25);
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
				.filter((one) => one.far < 30 * (CARRIES[one.boat.kind] ?? 1))
				.sort((a, b) => a.far - b.far)
				.slice(0, 3);
			const heard = new Set<string>();
			for (const { boat, far } of near) {
				heard.add(boat.id);
				let motor = motors.get(boat.id);
				if (!motor) {
					const pan = ctx.createPanner();
					pan.panningModel = "equalpower";
					pan.distanceModel = "inverse";
					pan.refDistance = REF_DISTANCE;
					pan.maxDistance = MAX_DISTANCE;
					pan.positionX.value = boat.x;
					pan.positionY.value = boat.y;
					pan.positionZ.value = boat.z;
					pan.connect(world);
					motor = { engine: engine(ctx, pan, boat.kind), pan, far, goneAt: Infinity };
					motor.engine.amp.gain.value = 1;
					motors.set(boat.id, motor);
				}
				motor.goneAt = Infinity;
				// The loud ones carry further: the jets are heard well before they are near.
				const carry = CARRIES[boat.kind] ?? 1;
				motor.pan.refDistance = REF_DISTANCE * carry;
				motor.pan.maxDistance = MAX_DISTANCE * carry;
				motor.pan.positionX.linearRampToValueAtTime(boat.x, t + 0.05);
				motor.pan.positionY.linearRampToValueAtTime(boat.y, t + 0.05);
				motor.pan.positionZ.linearRampToValueAtTime(boat.z, t + 0.05);
				drive(motor.engine, boat.kind, boat.level, t, 0.9);
				if (dt > 0.001 && dt < 0.5) {
					// How fast it is closing or drawing off, as a bend in its pitch: never more than a semitone.
					const away = clamp((far - motor.far) / dt, -SOUND_SPEED * 0.5, SOUND_SPEED * 0.5);
					const cents = clamp(1200 * Math.log2(SOUND_SPEED / (SOUND_SPEED + away)), -100, 100);
					for (const source of pitched(motor.engine)) source.detune.setTargetAtTime(cents, t, 0.25);
				}
				motor.far = far;
			}
			for (const [id, motor] of motors) {
				if (heard.has(id)) continue;
				if (motor.goneAt === Infinity) {
					motor.goneAt = t + 1.5;
					motor.engine.amp.gain.setTargetAtTime(0, t, 0.3);
				} else if (t >= motor.goneAt) {
					for (const source of [...pitched(motor.engine), motor.engine.lfo]) source.stop();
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
			if (ctx) {
				prune(t);
				tend(t);
			}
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
				beds: { sea: (0.08 + 0.08 * calm) * here.sea * overhead(), hiss: 0.05 * raining * here.hiss, drum: 0.09 * raining * here.drum, ...layers },
				layers: made,
				gust,
				duck: t < ducked.until ? ducked.amount : 0,
				levels: { ...levels },
				voices: voices.length,
				cap,
				dropped,
				motors: motors.size,
				/** The running sounds (the pump, the rig's drill), each with its level: how full the room still is. */
				loops: Object.fromEntries([...loops].map(([name, loop]) => [name, loop.level])) as Record<string, number>,
				/** The land's, the caves' and the reef's beds as the place calls for them (0 to 1) and how often their single sounds come; which are made; how far in from the sea and which way it is; the ground about. */
				around: { ...surrounding, inland: felt.far, sea: felt.bearing, reefFar: felt.reef, ground: { ...ground }, made: SURROUNDS.filter((name) => airBeds[name]) },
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
		/**
		 * A seed put in the ground (landbuild.ts): soil crumbling through the fingers, a soft press and a pat to firm it.
		 * `under`, a sprig of seagrass pushed into the seabed: a muffled push, the silt puffing up, a bubble or two.
		 */
		sow: (under = false, at?: Point | null) =>
			play(
				"sow",
				(d, t) => {
					if (under) {
						note(d, t, 88, { gain: 0.11, decay: 0.12, slide: 55 });
						puff(d, t + 0.02, 380, { gain: 0.07, decay: 0.32, type: "lowpass" });
						for (let n = 0; n < 2; n++) {
							const f = 300 + random() * 220;
							note(d, t + 0.1 + n * 0.09 + random() * 0.04, f, { gain: 0.025, decay: 0.06, slide: f * 1.5 });
						}
						return;
					}
					grit(d, t, 1500, 4 + Math.floor(random() * 3), 0.12, 0.03);
					note(d, t + 0.12, 96, { gain: 0.14, decay: 0.1, slide: 60 });
					puff(d, t + 0.12, 420, { gain: 0.08, decay: 0.14, type: "lowpass" });
					note(d, t + 0.3, 122, { gain: 0.06, decay: 0.05, slide: 82 });
					puff(d, t + 0.3, 650, { gain: 0.045, decay: 0.07, q: 0.8 });
					kalimba(d, t + 0.36, hz(4), 0.035);
				},
				at,
			),
		/**
		 * A grown plant picked (landbuild.ts): its leaves rustled as the hand goes in, and the pick: a stem snapping and a
		 * fruit's thunk into the hand (`what` "fruit"), a twig's crack ("wood"), or the blades' tear. `under`: seagrass,
		 * muffled, with the water's swirl and a bubble.
		 */
		reap: (under = false, what = "", at?: Point | null) =>
			play(
				"reap",
				(d, t) => {
					if (under) {
						puff(d, t, 900, { gain: 0.07, decay: 0.25, type: "lowpass" });
						note(d, t + 0.12, 150, { gain: 0.07, decay: 0.08, slide: 95 });
						const f = 320 + random() * 200;
						note(d, t + 0.2, f, { gain: 0.025, decay: 0.07, slide: f * 1.5 });
						kalimba(d, t + 0.24, hz(9), 0.035);
						return;
					}
					for (let n = 0; n < 4; n++) puff(d, t + n * 0.045 + random() * 0.02, 2600 + random() * 1400, { gain: 0.045, decay: 0.06, q: 1.2 });
					wash(d, t, 3200, { gain: 0.02, attack: 0.02, hold: 0.1, release: 0.15, q: 0.6 });
					const snap = t + 0.2;
					if (what === "fruit") {
						puff(d, snap, 3400, { gain: 0.04, decay: 0.015, q: 3 });
						note(d, snap + 0.02, 150, { type: "triangle", gain: 0.12, decay: 0.09, slide: 92 });
					} else if (what === "wood") {
						note(d, snap, 1250, { type: "triangle", gain: 0.06, decay: 0.03 });
						puff(d, snap, 3800, { gain: 0.06, decay: 0.02, q: 2.5 });
						note(d, snap + 0.004, 230, { type: "triangle", gain: 0.05, decay: 0.05, slide: 150 });
					} else wash(d, snap, 2200, { gain: 0.035, attack: 0.01, hold: 0.04, release: 0.08, q: 1.5 });
					kalimba(d, t + 0.3, hz(12), 0.04);
				},
				at,
			),
		/**
		 * What is planted and how far grown, said whenever any of it changes (landbuild.ts): one that has come on a stage
		 * is heard where it is, softly: a leaf's swish unfolding and a faint glint, brighter when it is grown and ready to
		 * pick. One put in, taken from, or first heard is not; the nearest two at most at once.
		 */
		grown(list: readonly { id: string; stage: number; x: number; z: number; y?: number }[]) {
			const up: { at: Point; ready: boolean; far: number }[] = [];
			const seen = new Set<string>();
			for (const one of list) {
				seen.add(one.id);
				const was = stages.get(one.id);
				stages.set(one.id, one.stage);
				if (was !== undefined && one.stage > was) {
					const at = { x: one.x, y: one.y ?? ear.y, z: one.z };
					up.push({ at, ready: one.stage >= 2, far: farFrom(at) });
				}
			}
			for (const id of [...stages.keys()]) if (!seen.has(id)) stages.delete(id);
			let heard = 0;
			for (const { at, ready } of up.sort((a, b) => a.far - b.far).slice(0, 2))
				if (
					play(
						"sprout",
						(d, t) => {
							wash(d, t, 3800, { gain: 0.018, attack: 0.12, hold: 0.05, release: 0.25, type: "highpass" });
							note(d, t + 0.05, 2400, { gain: 0.008, attack: 0.08, decay: 0.3, slide: 2900 });
							if (ready) kalimba(d, t + 0.18, hz(19), 0.025);
						},
						at,
					)
				)
					heard++;
			return heard;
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
		/** Not enough of what it takes. */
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
		/** A spade bitten in: a crunch through grit, deeper and harder where it is rock. */
		dig: (rock = 0, at?: Point | null) =>
			play(
				"dig",
				(d, t) => {
					puff(d, t, 900 + 1400 * rock, { gain: 0.12, decay: 0.12 + 0.1 * (1 - rock), q: 1.5 });
					puff(d, t + 0.03, 260, { gain: 0.08, decay: 0.25, type: "lowpass" });
					if (rock > 0.4) note(d, t, 1900 + 300 * rock, { type: "triangle", gain: 0.05, decay: 0.06 });
				},
				at,
			),
		/** A tool struck on bedrock and thrown back: a hard ring and a jar, no bite. */
		bedrock: (at?: Point | null) => play("bedrock", thrownBack, at),
		/** A drill at work: a rough grinding buzz, on stone or down a drill string. */
		drill: (at?: Point | null) =>
			play(
				"drill",
				(d, t) => {
					note(d, t, 92, { type: "sawtooth", gain: 0.07, attack: 0.01, decay: 0.2 });
					note(d, t, 184, { type: "square", gain: 0.03, attack: 0.01, decay: 0.18 });
					puff(d, t, 2400, { gain: 0.05, decay: 0.18, q: 0.8 });
				},
				at,
			),
		/** A bilge pump's stroke: a suck and a gush out of its hose. */
		pump: (at?: Point | null) =>
			play(
				"pump",
				(d, t) => {
					note(d, t, 140, { type: "triangle", gain: 0.08, decay: 0.2, slide: 90 });
					puff(d, t + 0.12, 700, { gain: 0.09, decay: 0.35, type: "lowpass" });
				},
				at,
			),
		/**
		 * One stroke of a digging or mining tool, by the layer it bites and the tool in hand (`bite`, `bore`): the game's
		 * stroke (game.ts `sink`, `caveStroke`) says it once. `hard` is how much of it is rock, where that differs from
		 * the layer's own (sand over bare rock ashore). Bedrock throws any tool back with its ring. Under the water it is
		 * heard through the water's low-pass, as everything made in the world is there, and without its thin top end.
		 */
		workStroke: (layer: LayerId, tool: WorkId, hard?: number, at?: Point | null) => {
			if (layer === "bedrock") return play("bedrock", thrownBack, at);
			const rock = clamp(hard ?? BITE[layer]);
			return play(strokeSound(layer, tool), (d, t) => (tool === "drill" ? bore(d, t, layer, rock) : bite(d, t, layer, tool, rock)), at);
		},
		/**
		 * A pump draining a flooded room, said with each stroke of it: `full` is how much of the room is still sea (0 to
		 * 1, or the room itself as blocks.ts tells it, the sea it `held` of the `most` it can), or null to stop it. A motor's hum with a shake in it, and the water falling away out of the hose in a
		 * gurgle (noise through a band thrown about by two wobbles out of step) that thins, quietens and rises as the room
		 * empties. It fades of itself a moment (`HOLD`) after it is last said.
		 */
		pumping: (full: number | { held: number; most: number } | null, at?: Point | null) => {
			if (full === null) return end("pumping");
			keep("pumping", typeof full === "number" ? clamp(full) : full.most > 0 ? clamp(full.held / full.most) : 0, at, (c, amp) => {
				const hum = [oscOf(c, "sawtooth", 50), oscOf(c, "square", 100.7)];
				const tone = filterOf(c, "lowpass", 380);
				const body = gainOf(c, 0.03);
				const shake = oscOf(c, "sine", 7.5);
				for (const o of hum) o.connect(tone);
				tone.connect(body).connect(amp);
				shake.connect(gainOf(c, 0.008)).connect(body.gain);
				const water = noiseOf(c);
				const band = filterOf(c, "bandpass", 320, 3);
				const pour = gainOf(c, 0);
				water.connect(band).connect(pour).connect(amp);
				const [quick, slow] = [oscOf(c, "triangle", 5.3), oscOf(c, "sine", 0.9)];
				const quickBy = gainOf(c, 120);
				quick.connect(quickBy).connect(band.frequency);
				slow.connect(gainOf(c, 70)).connect(band.frequency);
				for (const o of [...hum, shake, quick, slow]) o.start();
				water.start(0, random() * 1.5);
				return {
					runs: [...hum, shake, water, quick, slow],
					set: (level, t) => {
						band.frequency.setTargetAtTime(260 + 520 * (1 - level), t, 0.4);
						band.Q.setTargetAtTime(2.5 + 6 * (1 - level), t, 0.4);
						pour.gain.setTargetAtTime(0.012 + 0.07 * level, t, 0.3);
						quickBy.gain.setTargetAtTime(60 + 120 * level, t, 0.4);
					},
				};
			});
		},
		/**
		 * A rig's drill string turning, said with each stroke of the drill on it (`on`), or stopped (false): a deep drone
		 * of two saws a fifth apart and a little out of tune, the rumble of the string in the hole, and its joints
		 * knocking once a turn. It fades of itself a moment (`HOLD`) after it is last said.
		 */
		rigDrill: (on: boolean, at?: Point | null) => {
			if (!on) return end("rigDrill");
			keep("rigDrill", 1, at, (c, amp) => {
				const drone = [oscOf(c, "sawtooth", 36), oscOf(c, "sawtooth", 54.4)];
				const tone = filterOf(c, "lowpass", 240);
				for (const o of drone) o.connect(tone);
				tone.connect(gainOf(c, 0.05)).connect(amp);
				const rumble = noiseOf(c);
				const [deep, joint] = [filterOf(c, "lowpass", 150), filterOf(c, "bandpass", 720, 3)];
				rumble.connect(deep).connect(gainOf(c, 0.07)).connect(amp);
				const knock = gainOf(c, 0.018);
				const turn = oscOf(c, "square", 1.6);
				rumble.connect(joint).connect(knock).connect(amp);
				turn.connect(gainOf(c, 0.018)).connect(knock.gain);
				for (const o of [...drone, turn]) o.start();
				rumble.start(0, random() * 1.5);
				return { runs: [...drone, rumble, turn], set: () => {} };
			});
		},
		/** Oil come up the drill string: two or three thick glugs falling in pitch, and the slop of it. */
		glug: (at?: Point | null) =>
			play(
				"glug",
				(d, t) => {
					const n = 2 + Math.floor(random() * 2);
					for (let i = 0; i < n; i++) {
						const f = (170 - i * 28) * (0.9 + random() * 0.2);
						note(d, t + i * 0.12 + random() * 0.02, f, { type: "sine", gain: 0.12, attack: 0.01, decay: 0.13, slide: f * 0.55 });
					}
					puff(d, t, 360, { gain: 0.05, decay: 0.2, q: 5 });
				},
				at,
			),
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
		/** Something taken up and put in the bag. A pearl is worth a flourish from the music as well; a gem clinks and rings, as cut crystal does. */
		pickup: (kind = "") => {
			play("pickup", (d, t) => {
				// Each kind has its own two notes; the heavy things a knock under them, the wet ones a slap.
				const at = Math.max(0, ["wood", "scrap", "stone", "shell", "kelp", "ore", "pearl", "fish", "fruit", "gem"].indexOf(kind));
				const [low, high] = [[7, 12], [5, 9], [3, 7], [9, 14], [6, 11], [2, 5], [12, 16], [8, 10], [10, 13], [16, 23]][at] ?? [7, 12];
				kalimba(d, t, hz(low ?? 7), 0.06);
				kalimba(d, t + 0.07, hz(high ?? 12), 0.06);
				if (kind === "ore" || kind === "stone" || kind === "scrap") note(d, t, 140, { type: "triangle", gain: 0.12, decay: 0.08, slide: 90 });
				if (kind === "fish" || kind === "kelp") puff(d, t, 1500, { gain: 0.06, decay: 0.12 });
				if (kind === "gem") {
					// A cut crystal: a small hard clink, and its partials ringing on high and out of tune with each other, as glass does.
					note(d, t, 3520, { type: "triangle", gain: 0.03, decay: 0.05 });
					for (const [ratio, gain, rings] of [
						[1, 0.022, 0.6],
						[2.32, 0.014, 0.45],
						[3.87, 0.008, 0.3],
					] as const)
						note(d, t + 0.005, 2637 * ratio, { gain, decay: rings });
					note(d, t + 0.16, hz(28), { gain: 0.016, decay: 0.5 });
				}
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
		/** A flying boat unsticks: the water lets go of her hull with a suck, and the spray falls away behind. `size` 0 to 1. */
		unstick: (size = 0.8, at?: Point | null) => {
			const s = clamp(size, 0.15, 1.2);
			return play(
				"unstick",
				(d, t) => {
					note(d, t, 260, { gain: 0.06 * s, attack: 0.02, decay: 0.25, slide: 90 });
					puff(d, t, 600, { gain: 0.1 * s, decay: 0.35, type: "lowpass" });
					puff(d, t + 0.03, 3500, { gain: 0.05 * s, decay: 0.6, type: "highpass" });
					drips(d, t + 0.2, 4, 0.5, 0.015 * s);
				},
				at,
			);
		},
		/** A hull coming down on the water: a skid on the tops of the waves, the slap, and the wash running on. `size` 0 to 1. */
		touchdown: (size = 0.6, at?: Point | null) => {
			const s = clamp(size, 0.15, 1.2);
			return play(
				"touchdown",
				(d, t) => {
					puff(d, t, 1800, { gain: 0.05 * s, decay: 0.5, q: 0.5 });
					puff(d, t + 0.06, 500, { gain: 0.16 * s, decay: 0.3, type: "lowpass" });
					note(d, t + 0.06, 120, { type: "triangle", gain: 0.08 * s, decay: 0.18, slide: 60 });
					puff(d, t + 0.1, 3000, { gain: 0.06 * s, decay: 0.8, type: "highpass" });
					wash(d, t + 0.2, 900, { gain: 0.05 * s, attack: 0.1, hold: 0.3, release: 1, type: "lowpass" });
				},
				at,
			);
		},
		/** The Be-200's scoops down, skimming: a rush of water into her tanks. Said every frame while she fills; it runs on as one. */
		scoop: (at?: Point | null) =>
			play(
				"scoop",
				(d, t) => {
					wash(d, t, 600, { gain: 0.08, attack: 0.2, hold: 0.45, release: 0.3, q: 0.5 });
					wash(d, t, 2800, { gain: 0.03, attack: 0.2, hold: 0.45, release: 0.3, type: "highpass" });
					for (let n = 0; n < 3; n++) note(d, t + random() * 0.7, 180 + random() * 140, { gain: 0.02, decay: 0.08, slide: 380 });
				},
				at,
			),
		/** Her water let go: a gush out of the belly, and `fall` seconds on, the crash of it on the sea. `load` 0 to 1. */
		release: (load = 1, at?: Point | null, fall = 1) => {
			const l = clamp(load, 0.1, 1);
			const late = clamp(fall, 0.3, 2);
			const heard = play(
				"release",
				(d, t) => {
					wash(d, t, 500, { gain: 0.14 * l, attack: 0.05, hold: 0.5, release: 0.9, q: 0.4 });
					wash(d, t, 2200, { gain: 0.05 * l, attack: 0.05, hold: 0.4, release: 0.8, type: "highpass" });
					puff(d, t + late, 350, { gain: 0.22 * l, decay: 1.6, type: "lowpass" });
					puff(d, t + late + 0.03, 2600, { gain: 0.1 * l, decay: 1.2, type: "highpass" });
					note(d, t + late, 70, { type: "triangle", gain: 0.08 * l, decay: 0.5, slide: 40 });
					drips(d, t + late + 0.2, 8, 1, 0.012);
				},
				at,
			);
			if (heard) duck(0.25 * l, late + 1.2);
			return heard;
		},
		/** A water cannon: the pump's knock, the jet's hard hiss and gush, and it coming down ahead. */
		cannon: (at?: Point | null) =>
			play(
				"cannon",
				(d, t) => {
					note(d, t, 95, { type: "triangle", gain: 0.1, decay: 0.12, slide: 60 });
					wash(d, t, 1400, { gain: 0.07, attack: 0.02, hold: 0.35, release: 0.3 });
					wash(d, t, 4200, { gain: 0.03, attack: 0.02, hold: 0.35, release: 0.3, type: "highpass" });
					wash(d, t + 0.01, 420, { gain: 0.06, attack: 0.03, hold: 0.3, release: 0.35, type: "lowpass" });
					puff(d, t + 0.35, 2500, { gain: 0.04, decay: 0.5, type: "highpass" });
				},
				at,
			),
		/** A flare fired: a pop, its rush away, and the fizz and crackle of it burning. */
		flareShot: (at?: Point | null) =>
			play(
				"flareShot",
				(d, t) => {
					note(d, t, 180, { gain: 0.12, decay: 0.08, slide: 70 });
					puff(d, t, 1800, { gain: 0.12, decay: 0.05, type: "highpass" });
					wash(d, t + 0.02, 2400, { gain: 0.04, attack: 0.05, hold: 0.4, release: 0.8, q: 1 });
					puff(d, t + 0.08, 5200, { gain: 0.05, decay: 1.8, type: "highpass" });
					for (let n = 0; n < 10; n++) puff(d, t + 0.1 + random() * 1.5, 3500 + random() * 2500, { gain: 0.02, decay: 0.02, q: 3 });
				},
				at,
			),
		/** Soaked in a game: a slap of water over the boat and the drips after it; a dropped load is a deluge; a flare going by close is a fizz and the ears ringing. */
		soaked: (kind: "jet" | "bomb" | "flare") => {
			const heard = play("soaked", (d, t) => {
				if (kind === "flare") {
					puff(d, t, 5000, { gain: 0.06, decay: 0.6, type: "highpass" });
					note(d, t, 3100, { gain: 0.02, attack: 0.05, decay: 1.4 });
					return;
				}
				if (kind === "bomb") {
					puff(d, t, 300, { gain: 0.26, decay: 1.2, type: "lowpass" });
					wash(d, t, 900, { gain: 0.12, attack: 0.02, hold: 0.6, release: 1, q: 0.4 });
					note(d, t, 60, { gain: 0.1, decay: 0.5, slide: 36 });
					drips(d, t + 0.8, 10, 1.6);
					return;
				}
				puff(d, t, 700, { gain: 0.16, decay: 0.25, type: "lowpass" });
				puff(d, t, 1500, { gain: 0.08, decay: 0.3 });
				puff(d, t + 0.03, 4000, { gain: 0.04, decay: 0.5, type: "highpass" });
				drips(d, t + 0.2, 6, 0.8);
			});
			if (heard) duck(kind === "bomb" ? 0.45 : 0.3, kind === "bomb" ? 1.4 : 1);
			return heard;
		},
		/** Over she goes: the hull groans as she rolls, comes down on the water with a slam, and gurgles as she settles keel up. */
		capsize: (at?: Point | null) => {
			const heard = play(
				"capsize",
				(d, t) => {
					note(d, t, 70, { type: "triangle", gain: 0.1, attack: 0.15, decay: 0.7, slide: 48 });
					puff(d, t + 0.05, 300, { gain: 0.05, decay: 0.5, q: 8 });
					puff(d, t + 0.35, 450, { gain: 0.22, decay: 0.6, type: "lowpass" });
					puff(d, t + 0.38, 2600, { gain: 0.08, decay: 0.8, type: "highpass" });
					for (let n = 0; n < 8; n++) {
						const f = 220 + random() * 300;
						note(d, t + 0.6 + random() * 1, f, { gain: 0.03, decay: 0.07, slide: f * 1.6 });
					}
				},
				at,
			);
			if (heard) duck(0.4, 1.5);
			return heard;
		},
		/**
		 * Where a game is, said every frame for each that is running (`key`: "race", "match"): the last seconds of its
		 * count are beeped, the off is a horn, each mark passed chimes, and the end is a short sting, won or lost.
		 */
		contest(key: string, moment: ContestMoment) {
			const cue = contestCue(contests.get(key) ?? null, moment);
			contests.set(key, { ...moment });
			if (cue === "tick")
				play("tick", (d, t) => {
					note(d, t, 880, { gain: 0.07, decay: 0.12 });
					note(d, t, 1760, { gain: 0.012, decay: 0.06 });
				});
			else if (cue === "go")
				// An air horn: a third, a fifth under it, held.
				play("go", (d, t) => {
					for (const [f, g] of [
						[233, 0.045],
						[294, 0.035],
						[117, 0.03],
					] as const)
						held(d, t, f, { gain: g, attack: 0.03, hold: 0.7, release: 0.25, cutoff: 1400 });
				});
			else if (cue === "mark")
				play("mark", (d, t) => {
					kalimba(d, t, hz(12), 0.07);
					kalimba(d, t + 0.07, hz(19), 0.06);
				});
			else if (cue === "win")
				play("podium", (d, t) => {
					[-5, 0, 4].forEach((s, i) => held(d, t + i * 0.11, hz(s), { gain: 0.035, attack: 0.01, hold: 0.06, release: 0.05, cutoff: 2200 }));
					held(d, t + 0.33, hz(7), { gain: 0.04, attack: 0.02, hold: 0.45, release: 0.4, cutoff: 2200 });
					held(d, t + 0.33, hz(-5), { gain: 0.025, attack: 0.02, hold: 0.45, release: 0.4, cutoff: 1200 });
					kalimba(d, t + 0.33, hz(19), 0.05);
				});
			else if (cue === "lose")
				// Two falling notes, the second sagging: not cruel, but not a win.
				play("beaten", (d, t) => {
					held(d, t, hz(-8), { type: "triangle", gain: 0.07, attack: 0.02, hold: 0.2, release: 0.15, slide: hz(-9), cutoff: 1200 });
					held(d, t + 0.4, hz(-13), { type: "triangle", gain: 0.07, attack: 0.02, hold: 0.5, release: 0.4, slide: hz(-15), cutoff: 1000 });
				});
			return cue;
		},
		/** Crates coming aboard or going off (`load`, `unload`), a wooden knock each; handed over (`paid`), a knock and the till. */
		cargo: (what: "load" | "unload" | "paid", crates = 1, at?: Point | null) => {
			const n = Math.max(1, Math.min(4, Math.round(crates)));
			const low = what === "unload" ? 0.85 : 1;
			play(
				"crates",
				(d, t) => {
					for (let i = 0; i < n; i++) {
						const when = t + i * 0.22;
						note(d, when, 150 * low, { type: "triangle", gain: 0.13, decay: 0.1, slide: 85 * low });
						puff(d, when, 380, { gain: 0.1, decay: 0.12, type: "lowpass" });
						puff(d, when, 1300, { gain: 0.03, decay: 0.03, q: 2 });
					}
				},
				at,
			);
			if (what !== "paid") return;
			play("paid", (d, t) => {
				const at0 = t + 0.1 + n * 0.22;
				[12, 16, 19].forEach((s, i) => kalimba(d, at0 + i * 0.07, hz(s), 0.06));
				note(d, at0 + 0.24, 2600, { gain: 0.03, decay: 0.4 });
				note(d, at0 + 0.24, 3900, { gain: 0.015, decay: 0.3 });
			});
		},
		stop() {
			tunes?.dispose();
			tunes = null;
			air?.dispose();
			air = null;
			for (const name of SURROUNDS) {
				const bed = airBeds[name];
				if (!bed) continue;
				for (const run of bed.runs) run.stop();
				bed.level.disconnect();
				bed.pan?.disconnect();
				delete airBeds[name];
			}
		},
	};
};

export type GameAudio = ReturnType<typeof createAudio>;
