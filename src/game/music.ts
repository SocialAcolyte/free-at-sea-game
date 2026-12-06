/**
 * The game's music: a written piece for each mood of play (out sailing, in the harbour, at night, below the water,
 * in a storm, in a Mayor's town, at a festival), played by small synthesised instruments into audio.ts's music bus
 * and echo. A change of mood crossfades on a bar line; intensity brings the arrangement's layers in and out.
 */

export type Mood = "sailing" | "harbour" | "night" | "below" | "storm" | "town" | "festival";
export const MOODS: readonly Mood[] = ["sailing", "harbour", "night", "below", "storm", "town", "festival"];

export type Instrument = "ukulele" | "whistle" | "steel" | "marimba" | "kalimba" | "musicbox" | "glass" | "pad" | "bass" | "shaker" | "clap" | "tom" | "drip";

/** A note of a tune: where in the bar it falls (in steps), its pitch (semitones from the key's tonic) and how long it lasts (in steps). */
export type Note = readonly [at: number, pitch: number, length: number];
/** A struck beat: where in the bar (in steps) and how hard, 0 to 1. */
export type Hit = readonly [at: number, level: number];
/** One bar's chord: its root and the tones voiced over it, in semitones from the tonic. */
export interface Chord {
	readonly root: number;
	readonly tones: readonly number[];
}

/**
 * What a layer plays: the tune; the tune shadowed some scale steps away; the chord struck together on its hits
 * or broken across them; the chord held for the bar; a bass line under each chord; or a beat.
 */
export type Part = "melody" | "harmony" | "comp" | "arp" | "pad" | "bass" | "beat";

export interface Layer {
	readonly name: string;
	readonly part: Part;
	readonly instrument: Instrument;
	/** The intensity, 0 to 1, at which it comes in. */
	readonly from: number;
	readonly gain: number;
	/** Octaves above the key's tonic. */
	readonly octave?: number;
	/** For harmony: scale steps from the tune (-2 a third under it). */
	readonly steps?: number;
	/** For comp, arp and beat. */
	readonly hits?: readonly Hit[];
	/** For bass: its notes, pitched in semitones above each bar's chord root. */
	readonly line?: readonly Note[];
	/** Played through the echo. */
	readonly echo?: boolean;
}

export interface Piece {
	readonly name: string;
	readonly mood: Mood;
	readonly key: string;
	/** The tonic's frequency, Hz. */
	readonly tonic: number;
	/** The scale, as semitones above the tonic within an octave. */
	readonly scale: readonly number[];
	readonly meter: readonly [beats: number, unit: number];
	/** Beats a minute, counting the meter's beat (a dotted quarter in 6/8, a half in 2/2). */
	readonly bpm: number;
	readonly stepsPerBeat: number;
	readonly stepsPerBar: number;
	/** How late the off steps fall, as a share of a step. */
	readonly swing: number;
	/** A low-pass over the whole piece, Hz. */
	readonly tone?: number;
	readonly motifs: readonly (readonly Note[])[];
	/** Which motif each bar of a pass plays; -1 is a bar without the tune. */
	readonly form: readonly number[];
	/** One chord a bar, as long as the form. */
	readonly chords: readonly Chord[];
	readonly layers: readonly Layer[];
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11] as const;
const LYDIAN = [0, 2, 4, 6, 7, 9, 11] as const;
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11] as const;

/** Chords by Roman numeral (1 to 7) on a scale: thirds stacked `size` deep. */
const progression = (scale: readonly number[], numerals: readonly number[], size = 3): Chord[] =>
	numerals.map((numeral) => {
		const tones = Array.from({ length: size }, (_, i) => {
			const degree = numeral - 1 + i * 2;
			return Math.floor(degree / scale.length) * 12 + scale[degree % scale.length]!;
		});
		return { root: tones[0]!, tones };
	});

const EIGHTHS_68: readonly Hit[] = [
	[0, 0.6],
	[2, 0.35],
	[4, 0.35],
	[6, 0.6],
	[8, 0.35],
	[10, 0.35],
];
const EIGHTHS_44: readonly Hit[] = [
	[0, 0.3],
	[2, 0.55],
	[4, 0.3],
	[6, 0.55],
	[8, 0.3],
	[10, 0.55],
	[12, 0.3],
	[14, 0.55],
];

export const PIECES: readonly Piece[] = [
	{
		name: "Shanty for a Small Tug",
		mood: "sailing",
		key: "D major",
		tonic: 293.66,
		scale: MAJOR,
		meter: [6, 8],
		bpm: 104,
		stepsPerBeat: 6,
		stepsPerBar: 12,
		swing: 0,
		motifs: [
			[[0, 7, 4], [4, 4, 2], [6, 0, 4], [10, 4, 2]],
			[[0, 7, 2], [2, 9, 2], [4, 11, 2], [6, 12, 6]],
			[[0, 9, 4], [4, 7, 2], [6, 4, 4], [10, 2, 2]],
			[[0, 2, 2], [2, 4, 2], [4, 2, 2], [6, 0, 6]],
		],
		form: [0, 1, 0, 2, 0, 1, 2, 3],
		chords: progression(MAJOR, [1, 5, 1, 4, 1, 5, 2, 1]),
		layers: [
			{ name: "whistle", part: "melody", instrument: "whistle", from: 0, gain: 1, octave: 1 },
			{ name: "ukulele", part: "comp", instrument: "ukulele", from: 0, gain: 1, hits: [[0, 1], [4, 0.55], [6, 0.8], [10, 0.55]] },
			{ name: "bass", part: "bass", instrument: "bass", from: 0.3, gain: 1, octave: -2, line: [[0, 0, 4], [6, 7, 4]] },
			{ name: "shaker", part: "beat", instrument: "shaker", from: 0.5, gain: 1, hits: EIGHTHS_68 },
			{ name: "kalimba thirds", part: "harmony", instrument: "kalimba", from: 0.75, gain: 0.7, octave: 1, steps: -2, echo: true },
		],
	},
	{
		name: "Bowline Jig",
		mood: "sailing",
		key: "G major",
		tonic: 392.0,
		scale: MAJOR,
		meter: [6, 8],
		bpm: 96,
		stepsPerBeat: 6,
		stepsPerBar: 12,
		swing: 0,
		motifs: [
			[[0, 0, 2], [2, 2, 2], [4, 4, 2], [6, 7, 4], [10, 4, 2]],
			[[0, 5, 2], [2, 4, 2], [4, 2, 2], [6, 4, 6]],
			[[0, 9, 4], [4, 7, 2], [6, 4, 2], [8, 7, 2], [10, 9, 2]],
			[[0, 7, 2], [2, 4, 2], [4, 2, 2], [6, 0, 6]],
		],
		form: [0, 1, 0, 3, 2, 1, 2, 3],
		chords: progression(MAJOR, [1, 4, 1, 5, 6, 4, 5, 1]),
		layers: [
			{ name: "ukulele tune", part: "melody", instrument: "ukulele", from: 0, gain: 1.3 },
			{ name: "ukulele strum", part: "comp", instrument: "ukulele", from: 0, gain: 0.75, octave: -1, hits: [[0, 1], [2, 0.45], [6, 0.8], [8, 0.45]] },
			{ name: "bass", part: "bass", instrument: "bass", from: 0.25, gain: 1, octave: -2, line: [[0, 0, 5], [6, -5, 5]] },
			{ name: "shaker", part: "beat", instrument: "shaker", from: 0.45, gain: 1, hits: EIGHTHS_68 },
			{ name: "whistle sixths", part: "harmony", instrument: "whistle", from: 0.6, gain: 0.7, octave: -1, steps: 2 },
		],
	},
	{
		name: "Lazy Mooring",
		mood: "harbour",
		key: "F major",
		tonic: 349.23,
		scale: MAJOR,
		meter: [4, 4],
		bpm: 92,
		stepsPerBeat: 4,
		stepsPerBar: 16,
		swing: 0.15,
		motifs: [
			[[0, 7, 3], [3, 9, 3], [6, 7, 4], [10, 4, 6]],
			[[0, 5, 2], [2, 4, 2], [4, 2, 4], [8, 0, 3], [11, 2, 5]],
			[[0, 12, 3], [3, 9, 3], [6, 7, 2], [8, 9, 6], [14, 7, 2]],
			[[0, 4, 3], [3, 2, 3], [6, 0, 10]],
		],
		form: [0, 1, 0, 3, 2, 1, 2, 3],
		chords: progression(MAJOR, [1, 5, 1, 1, 4, 5, 2, 1]),
		layers: [
			{ name: "steel drum", part: "melody", instrument: "steel", from: 0, gain: 1, echo: true },
			{ name: "bass", part: "bass", instrument: "bass", from: 0, gain: 1, octave: -2, line: [[0, 0, 5], [6, 7, 2], [8, 0, 4], [12, 7, 2], [14, 12, 2]] },
			{ name: "ukulele", part: "comp", instrument: "ukulele", from: 0.3, gain: 0.65, hits: [[2, 0.5], [6, 0.65], [10, 0.5], [14, 0.65]] },
			{ name: "shaker", part: "beat", instrument: "shaker", from: 0.45, gain: 1, hits: EIGHTHS_44 },
			{ name: "steel thirds", part: "harmony", instrument: "steel", from: 0.7, gain: 0.55, steps: -2, echo: true },
			{ name: "hand drum", part: "beat", instrument: "tom", from: 0.85, gain: 0.5, octave: 1, hits: [[6, 0.5], [14, 0.6]] },
		],
	},
	{
		name: "Lantern Lullaby",
		mood: "night",
		key: "E flat major",
		tonic: 311.13,
		scale: MAJOR,
		meter: [3, 4],
		bpm: 72,
		stepsPerBeat: 4,
		stepsPerBar: 12,
		swing: 0,
		motifs: [
			[[0, 7, 4], [4, 4, 4], [8, 0, 4]],
			[[0, 2, 4], [4, 4, 2], [6, 5, 2], [8, 4, 4]],
			[[0, 9, 8], [8, 7, 4]],
			[[0, 4, 4], [4, 2, 4], [8, 0, 4]],
			[[0, 0, 12]],
		],
		form: [0, 1, 0, 2, 0, 1, 3, 4],
		chords: progression(MAJOR, [1, 2, 1, 4, 1, 2, 5, 1]),
		layers: [
			{ name: "pad", part: "pad", instrument: "pad", from: 0, gain: 1, octave: -1 },
			{ name: "music box", part: "melody", instrument: "musicbox", from: 0, gain: 1, octave: 1, echo: true },
			{ name: "kalimba rocking", part: "arp", instrument: "kalimba", from: 0.3, gain: 0.6, hits: [[0, 0.7], [4, 0.45], [8, 0.45]] },
			{ name: "bass", part: "bass", instrument: "bass", from: 0.45, gain: 0.6, octave: -2, line: [[0, 0, 12]] },
			{ name: "kalimba thirds", part: "harmony", instrument: "kalimba", from: 0.7, gain: 0.5, octave: 1, steps: -2, echo: true },
		],
	},
	{
		name: "Kelp Light",
		mood: "below",
		key: "D lydian",
		tonic: 293.66,
		scale: LYDIAN,
		meter: [4, 4],
		bpm: 54,
		stepsPerBeat: 2,
		stepsPerBar: 8,
		swing: 0,
		tone: 1300,
		motifs: [
			[[0, 9, 4], [4, 6, 2], [6, 7, 2]],
			[[0, 4, 6]],
			[[2, 11, 2], [4, 9, 4]],
			[[0, 7, 8]],
		],
		form: [0, 1, -1, 2, 0, 3, -1, -1],
		chords: progression(LYDIAN, [1, 2, 1, 2, 6, 1, 2, 1], 4),
		layers: [
			{ name: "pad", part: "pad", instrument: "pad", from: 0, gain: 1.1, octave: -1 },
			{ name: "glass", part: "melody", instrument: "glass", from: 0, gain: 1, octave: 1, echo: true },
			{ name: "drips", part: "beat", instrument: "drip", from: 0.2, gain: 1, octave: 1, hits: [[3, 0.6], [6, 0.35]], echo: true },
			{ name: "bass", part: "bass", instrument: "bass", from: 0.45, gain: 0.6, octave: -2, line: [[0, 0, 8]] },
			{ name: "kalimba", part: "arp", instrument: "kalimba", from: 0.7, gain: 0.45, hits: [[1, 0.45], [3, 0.3], [5, 0.4], [7, 0.3]], echo: true },
		],
	},
	{
		name: "Squall",
		mood: "storm",
		key: "C minor",
		tonic: 261.63,
		scale: HARMONIC_MINOR,
		meter: [4, 4],
		bpm: 88,
		stepsPerBeat: 4,
		stepsPerBar: 16,
		swing: 0,
		tone: 2000,
		motifs: [
			[[0, 7, 4], [4, 8, 4], [8, 7, 4], [12, 3, 4]],
			[[0, 7, 4], [4, 8, 2], [6, 11, 2], [8, 12, 8]],
		],
		form: [-1, -1, -1, 0, -1, -1, -1, 1],
		chords: progression(HARMONIC_MINOR, [1, 6, 4, 5, 1, 6, 4, 5]),
		layers: [
			{ name: "pulse", part: "bass", instrument: "bass", from: 0, gain: 0.9, octave: -2, line: [[0, 0, 2], [2, 0, 2], [4, 0, 2], [6, 0, 2], [8, 0, 2], [10, 0, 2], [12, 0, 2], [14, 0, 2]] },
			{ name: "low tom", part: "beat", instrument: "tom", from: 0, gain: 1, hits: [[0, 1], [11, 0.5]] },
			{ name: "marimba", part: "melody", instrument: "marimba", from: 0, gain: 1.1, echo: true },
			{ name: "pad", part: "pad", instrument: "pad", from: 0.3, gain: 0.8, octave: -1 },
			{ name: "toms", part: "beat", instrument: "tom", from: 0.55, gain: 0.8, octave: 0.5, hits: [[6, 0.5], [12, 0.65], [14, 0.8]] },
			{ name: "shaker", part: "beat", instrument: "shaker", from: 0.7, gain: 0.7, hits: EIGHTHS_44 },
		],
	},
	{
		name: "Mayor's Walk",
		mood: "town",
		key: "B flat major",
		tonic: 233.08,
		scale: MAJOR,
		meter: [4, 4],
		bpm: 100,
		stepsPerBeat: 4,
		stepsPerBar: 16,
		swing: 0.08,
		motifs: [
			[[0, 0, 2], [2, 2, 2], [4, 4, 4], [10, 7, 2], [12, 4, 4]],
			[[0, 5, 2], [2, 4, 2], [4, 2, 2], [6, 0, 4], [12, 2, 4]],
			[[0, 7, 3], [3, 9, 3], [6, 7, 2], [8, 5, 4], [12, 4, 4]],
			[[0, 2, 4], [4, -1, 4], [8, 0, 8]],
		],
		form: [0, 1, 0, 2, 0, 1, 2, 3],
		chords: progression(MAJOR, [1, 4, 6, 5, 1, 4, 2, 1]),
		layers: [
			{ name: "marimba groove", part: "arp", instrument: "marimba", from: 0, gain: 0.8, hits: [[0, 0.8], [3, 0.5], [6, 0.6], [10, 0.5], [12, 0.6]] },
			{ name: "bass", part: "bass", instrument: "bass", from: 0, gain: 1, octave: -1, line: [[0, 0, 4], [6, 7, 2], [8, 12, 3], [12, 7, 4]] },
			{ name: "marimba tune", part: "melody", instrument: "marimba", from: 0.3, gain: 1.1, octave: 1 },
			{ name: "shaker", part: "beat", instrument: "shaker", from: 0.45, gain: 0.9, hits: EIGHTHS_44 },
			{ name: "kalimba thirds", part: "harmony", instrument: "kalimba", from: 0.65, gain: 0.55, octave: 1, steps: -2, echo: true },
			{ name: "claps", part: "beat", instrument: "clap", from: 0.8, gain: 0.7, hits: [[4, 0.6], [12, 0.6]] },
			{ name: "pad", part: "pad", instrument: "pad", from: 0.9, gain: 0.6 },
		],
	},
	{
		name: "Lantern Reel",
		mood: "festival",
		key: "A major",
		tonic: 440,
		scale: MAJOR,
		meter: [2, 2],
		bpm: 100,
		stepsPerBeat: 8,
		stepsPerBar: 16,
		swing: 0,
		motifs: [
			[[0, 0, 2], [2, 4, 2], [4, 7, 2], [6, 4, 2], [8, 0, 2], [10, 4, 2], [12, 7, 2], [14, 9, 2]],
			[[0, 7, 2], [2, 9, 2], [4, 7, 2], [6, 4, 2], [8, 2, 2], [10, 4, 2], [12, 2, 2], [14, -1, 2]],
			[[0, 12, 2], [2, 11, 2], [4, 9, 2], [6, 7, 2], [8, 9, 2], [10, 7, 2], [12, 4, 2], [14, 2, 2]],
			[[0, 4, 2], [2, 2, 2], [4, 0, 2], [6, -1, 2], [8, 0, 8]],
		],
		form: [0, 1, 0, 3, 2, 1, 2, 3],
		chords: progression(MAJOR, [1, 5, 1, 1, 4, 5, 2, 1]),
		layers: [
			{ name: "whistle", part: "melody", instrument: "whistle", from: 0, gain: 1 },
			{ name: "ukulele", part: "comp", instrument: "ukulele", from: 0, gain: 0.9, hits: [[0, 0.9], [4, 0.6], [8, 0.8], [12, 0.6]] },
			{ name: "bass", part: "bass", instrument: "bass", from: 0.2, gain: 1, octave: -2, line: [[0, 0, 4], [8, 7, 4]] },
			{ name: "shaker", part: "beat", instrument: "shaker", from: 0.2, gain: 0.9, hits: EIGHTHS_44 },
			{ name: "claps", part: "beat", instrument: "clap", from: 0.35, gain: 0.8, hits: [[4, 0.8], [12, 0.8]] },
			{ name: "marimba thirds", part: "harmony", instrument: "marimba", from: 0.6, gain: 0.6, steps: -2 },
			{ name: "tom", part: "beat", instrument: "tom", from: 0.8, gain: 0.6, hits: [[0, 0.7], [8, 0.5]] },
		],
	},
];

const mod = (n: number, m: number) => ((n % m) + m) % m;

export const stepSeconds = (piece: Piece) => 60 / piece.bpm / piece.stepsPerBeat;
export const barSeconds = (piece: Piece) => stepSeconds(piece) * piece.stepsPerBar;
export const inScale = (piece: Piece, pitch: number) => piece.scale.includes(mod(pitch, 12));

/** A pitch's place on the piece's scale, counting up from the tonic (an out-of-scale pitch takes the step under it). */
export const degreeOf = (piece: Piece, pitch: number) => {
	const pc = mod(pitch, 12);
	let index = 0;
	piece.scale.forEach((tone, i) => {
		if (tone <= pc) index = i;
	});
	return Math.floor(pitch / 12) * piece.scale.length + index;
};
export const pitchOf = (piece: Piece, degree: number) => Math.floor(degree / piece.scale.length) * 12 + piece.scale[mod(degree, piece.scale.length)]!;
/** A pitch moved along the scale. */
export const shift = (piece: Piece, pitch: number, steps: number) => pitchOf(piece, degreeOf(piece, pitch) + steps);

/** A repeatable number in [0, 1) for a piece, a pass and a bar. */
const chance = (...ns: number[]) => {
	let h = 2166136261;
	for (const n of ns) {
		h = Math.imul(h ^ (n | 0), 16777619);
		h ^= h >>> 13;
	}
	h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const seedOf = (piece: Piece) => [...piece.name].reduce((sum, c, i) => sum + c.charCodeAt(0) * (i + 1), 0);

/** How a bar's motif is varied on a later pass: turned upside down, ended on another note, or with a note left out. The closing bar of the form is always as written. */
export type Variation = "plain" | "invert" | "end" | "rest";
export const variationOf = (piece: Piece, pass: number, index: number): Variation => {
	if (pass === 0 || index === piece.form.length - 1) return "plain";
	const r = chance(seedOf(piece), pass, index);
	return r < 0.2 ? "invert" : r < 0.45 ? "end" : r < 0.65 ? "rest" : "plain";
};

/** The tune for a bar of a piece, counting bars from its start. */
export const melodyFor = (piece: Piece, bar: number): readonly Note[] => {
	const index = bar % piece.form.length;
	const pass = Math.floor(bar / piece.form.length);
	const motif = piece.motifs[piece.form[index] ?? -1];
	if (!motif || motif.length === 0) return [];
	const how = variationOf(piece, pass, index);
	if (how === "invert") {
		const axis = degreeOf(piece, motif[0]![1]);
		return motif.map(([at, pitch, length]) => [at, pitchOf(piece, 2 * axis - degreeOf(piece, pitch)), length] as const);
	}
	if (how === "end") {
		const last = motif.length - 1;
		const by = chance(seedOf(piece), pass, index, 1) < 0.5 ? -1 : 1;
		return motif.map((note, i) => (i === last ? ([note[0], shift(piece, note[1], by), note[2]] as const) : note));
	}
	if (how === "rest" && motif.length >= 3) {
		const gone = 1 + Math.floor(chance(seedOf(piece), pass, index, 2) * (motif.length - 2));
		return motif.filter((_, i) => i !== gone);
	}
	return motif;
};

/** A short flourish over the music for something won: it waits for the beat and is played on the playing piece's own scale. */
export type Stinger = "levelUp" | "village" | "pearl" | "win";
interface Flourish {
	/** Its notes, as steps of the scale up from the tonic. */
	readonly degrees: readonly number[];
	readonly instrument: Instrument;
	readonly level: number;
	/** Seconds between its notes, about: they are fitted evenly into the beat. */
	readonly gap: number;
	/** Scale steps held under it as it ends. */
	readonly under?: readonly number[];
}
export const STINGERS: Record<Stinger, Flourish> = {
	levelUp: { degrees: [2, 4, 7, 9], instrument: "kalimba", level: 1, gap: 0.085 },
	village: { degrees: [0, 4, 2, 7], instrument: "steel", level: 0.9, gap: 0.17 },
	pearl: { degrees: [7, 9, 11, 14], instrument: "musicbox", level: 1, gap: 0.11 },
	win: { degrees: [0, 2, 4, 7, 9, 11, 14], instrument: "kalimba", level: 1.4, gap: 0.11, under: [0, 4, 9] },
};
/** The beat a flourish waits for: the piece's own, halved until it is no more than half a second off. */
export const stingerGrid = (piece: Piece) => {
	let grid = stepSeconds(piece) * piece.stepsPerBeat;
	while (grid > 0.5) grid /= 2;
	return grid;
};

/** Seconds a crossfade from one piece to the next takes. */
export const FADE = 4;
const FADE_IN = 1.5;
const TICK_MS = 50;
const LOOKAHEAD = 0.3;
const MAX_LOOKAHEAD = 1.5;
/** The soonest after now that anything is set to sound. */
const LEAD = 0.03;
/** How long an outgoing piece's last notes are left to ring before it is let go. */
const TAIL = 2.5;
/** Passes of a piece before a mood with more than one piece moves to the next. */
const PASSES = 3;
const TOM_HZ = 88;
const MAX_VOICES = 12;
/** How many voices may already be sounding for a part's note to still be played: the tune and the bass go first. */
const ROOM: Record<Part, number> = { melody: MAX_VOICES, bass: MAX_VOICES, pad: MAX_VOICES - 1, comp: MAX_VOICES - 2, arp: MAX_VOICES - 2, harmony: MAX_VOICES - 3, beat: MAX_VOICES - 3 };

interface Fade {
	t0: number;
	v0: number;
	t1: number;
	v1: number;
}
interface Track {
	readonly layer: Layer;
	readonly gain: GainNode;
	readonly fade: Fade;
	on: boolean;
}
interface Player {
	readonly piece: Piece;
	readonly origin: number;
	readonly bus: GainNode;
	readonly wet: GainNode | null;
	readonly filter: BiquadFilterNode | null;
	readonly fade: Fade;
	readonly tracks: Track[];
	step: number;
	until: number;
	tuneBar: number;
	tune: readonly Note[];
}
interface Sounding {
	readonly source: AudioScheduledSourceNode;
	readonly start: number;
	readonly end: number;
	readonly voice: boolean;
}
type Sound = (dest: AudioNode, at: number, freq: number, level: number, length: number, index: number) => void;

const levelAt = (f: Fade, t: number) => (t <= f.t0 ? f.v0 : t >= f.t1 ? f.v1 : f.v0 + ((f.v1 - f.v0) * (t - f.t0)) / (f.t1 - f.t0));

/** Glides params from wherever they are at `at` to `to`, keeping any ramp already under way unbroken up to `at`. */
const rampTo = (f: Fade, params: AudioParam[], at: number, to: number, seconds: number) => {
	const from = levelAt(f, at);
	for (const param of params) {
		param.cancelScheduledValues(at);
		param.linearRampToValueAtTime(from, at);
		param.linearRampToValueAtTime(to, at + seconds);
	}
	Object.assign(f, { t0: at, v0: from, t1: at + seconds, v1: to });
};

const pluck = (param: AudioParam, at: number, peak: number, attack: number, decay: number) => {
	param.setValueAtTime(0, at);
	param.linearRampToValueAtTime(peak, at + attack);
	param.exponentialRampToValueAtTime(0.0001, at + attack + decay);
};

const swell = (param: AudioParam, at: number, peak: number, attack: number, hold: number, release: number) => {
	const until = at + Math.max(attack, hold);
	param.setValueAtTime(0, at);
	param.linearRampToValueAtTime(peak, at + attack);
	param.setValueAtTime(peak, until);
	param.linearRampToValueAtTime(0, until + release);
};

export const createMusic = (ctx: AudioContext, out: AudioNode, echo?: AudioNode) => {
	const turns: Partial<Record<Mood, number>> = {};
	/** The next piece for a mood, taking its pieces in turn. */
	const pick = (m: Mood) => {
		const list = PIECES.filter((p) => p.mood === m);
		const turn = turns[m] ?? 0;
		turns[m] = turn + 1;
		return list[turn % list.length] ?? PIECES[0]!;
	};

	let mood: Mood = "sailing";
	let queued: Piece | null = pick(mood);
	let intensity = 0.5;
	let running = false;
	let disposed = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let lastNow = 0;
	let players: Player[] = [];
	let live: Sounding[] = [];
	let noise: AudioBuffer | null = null;
	let grain = 0;
	/** Something is after the player, 0 to 1: a heartbeat and a low drone come in under whatever is playing. */
	let danger = 0;
	let menace: GainNode | null = null;
	let flourishes: GainNode | null = null;
	let stung: { kind: Stinger; at: number; pitches: number[] } | null = null;
	let stings = 0;

	/** What the heartbeat and the flourishes play into: one gain of their own on the way out, made when first needed. */
	let aside: GainNode | null = null;
	const piecesOut = () => {
		if (!aside) {
			aside = ctx.createGain();
			aside.gain.value = 1;
			aside.connect(out);
		}
		return aside;
	};

	const busy = (at: number) => {
		let n = 0;
		for (const s of live) if (s.voice && s.start <= at && s.end > at) n++;
		return n;
	};
	const hold = (source: AudioScheduledSourceNode, at: number, end: number, voice: boolean) => {
		source.stop(end);
		live.push({ source, start: at, end, voice });
	};

	const noiseBuffer = () => {
		if (noise) return noise;
		noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
		const data = noise.getChannelData(0);
		let seed = 90210;
		for (let i = 0; i < data.length; i++) {
			seed = (seed * 1664525 + 1013904223) >>> 0;
			data[i] = (seed / 2 ** 32) * 2 - 1;
		}
		return noise;
	};

	const oscillator = (type: OscillatorType, freq: number, at: number) => {
		const o = ctx.createOscillator();
		o.type = type;
		o.frequency.setValueAtTime(freq, at);
		return o;
	};
	const filter = (type: BiquadFilterType, freq: number, q: number) => {
		const f = ctx.createBiquadFilter();
		f.type = type;
		f.frequency.value = freq;
		f.Q.value = q;
		return f;
	};
	const amp = () => {
		const g = ctx.createGain();
		g.gain.value = 0;
		return g;
	};

	/** One enveloped sine (or other wave), optionally sliding in from another pitch. */
	const ping = (dest: AudioNode, at: number, freq: number, peak: number, decay: number, voice: boolean, { attack = 0.004, from = freq, glide = 0.03, type = "sine" }: { attack?: number; from?: number; glide?: number; type?: OscillatorType } = {}) => {
		const o = oscillator(type, from, at);
		if (from !== freq) o.frequency.exponentialRampToValueAtTime(freq, at + glide);
		const a = amp();
		pluck(a.gain, at, peak, attack, decay);
		o.connect(a).connect(dest);
		o.start(at);
		hold(o, at, at + attack + decay + 0.03, voice);
	};

	/** A burst of filtered noise; its envelope is the caller's. */
	const burst = (dest: AudioNode, at: number, end: number, type: BiquadFilterType, freq: number, q: number) => {
		const source = ctx.createBufferSource();
		source.buffer = noiseBuffer();
		const a = amp();
		source.connect(filter(type, freq, q)).connect(a).connect(dest);
		grain = (grain + 0.37) % 0.8;
		source.start(at, grain);
		hold(source, at, end, true);
		return a.gain;
	};

	const sounds: Record<Instrument, Sound> = {
		/** A short filtered saw with a quick pitch blip as the string is plucked. */
		ukulele: (dest, at, f, level, length) => {
			const decay = Math.min(0.45, 0.15 + length);
			const o = oscillator("sawtooth", f * 1.025, at);
			o.frequency.exponentialRampToValueAtTime(f, at + 0.025);
			const bright = Math.min(f * 6, 5000);
			const tone = filter("lowpass", bright, 0.7);
			tone.frequency.setValueAtTime(bright, at);
			tone.frequency.exponentialRampToValueAtTime(Math.max(f * 1.5, 300), at + decay);
			const a = amp();
			pluck(a.gain, at, 0.045 * level, 0.004, decay);
			o.connect(tone).connect(a).connect(dest);
			o.start(at);
			hold(o, at, at + decay + 0.04, true);
		},
		/** A sine that scoops up to pitch and gathers a gentle vibrato as it is held. */
		whistle: (dest, at, f, level, length) => {
			const held = Math.max(0.07, length * 0.85);
			const o = oscillator("sine", f * 0.985, at);
			o.frequency.linearRampToValueAtTime(f, at + 0.04);
			const vibrato = oscillator("sine", 5.2, at);
			const depth = amp();
			depth.gain.setValueAtTime(0, at);
			depth.gain.linearRampToValueAtTime(f * 0.007, at + Math.min(0.3, held));
			vibrato.connect(depth).connect(o.frequency);
			const a = amp();
			swell(a.gain, at, 0.06 * level, 0.03, held, 0.08);
			o.connect(a).connect(dest);
			const end = at + Math.max(0.03, held) + 0.12;
			o.start(at);
			vibrato.start(at);
			hold(o, at, end, true);
			hold(vibrato, at, end, false);
		},
		/** Two inharmonic sines, the upper one quick to fade. */
		steel: (dest, at, f, level, length) => {
			ping(dest, at, f, 0.06 * level, 0.5 + Math.min(length, 0.4), true, { from: f * 1.01, glide: 0.02 });
			ping(dest, at, f * 2.04, 0.02 * level, 0.2, false);
		},
		marimba: (dest, at, f, level, length) => {
			ping(dest, at, f, 0.08 * level, 0.3 + Math.min(length, 0.25), true, { attack: 0.003 });
			ping(dest, at, f * 3.93, 0.014 * level, 0.04, false, { attack: 0.002 });
		},
		kalimba: (dest, at, f, level) => {
			ping(dest, at, f, 0.07 * level, 0.9, true);
			ping(dest, at, f * 5.4, 0.01 * level, 0.05, false);
		},
		musicbox: (dest, at, f, level) => {
			ping(dest, at, f, 0.05 * level, 1.3, true, { attack: 0.002 });
			ping(dest, at, f * 3, 0.01 * level, 0.18, false, { attack: 0.002 });
		},
		/** A slow-struck sine with a faint high partial, for the water's glassy tune. */
		glass: (dest, at, f, level) => {
			ping(dest, at, f, 0.045 * level, 1.8, true, { attack: 0.03 });
			ping(dest, at, f * 3.01, 0.007 * level, 0.6, false, { attack: 0.03 });
		},
		/** A soft triangle held through the bar, panned to one side or the other by its place in the chord. */
		pad: (dest, at, f, level, length, index) => {
			const o = oscillator("triangle", f, at);
			o.detune.value = index % 2 === 0 ? -6 : 6;
			const a = amp();
			swell(a.gain, at, 0.024 * level, 0.9, length, 1);
			const pan = ctx.createStereoPanner();
			pan.pan.value = [-0.55, 0.55, -0.2, 0.2][index % 4] ?? 0;
			o.connect(filter("lowpass", Math.min(1100, f * 3), 0.3)).connect(a).connect(pan).connect(dest);
			o.start(at);
			hold(o, at, at + Math.max(0.9, length) + 1.05, true);
		},
		/** An upright bass: a round triangle under a low-pass, the string's thump bending into pitch. */
		bass: (dest, at, f, level, length) => {
			const decay = Math.min(1.2, Math.max(0.18, length * 0.9));
			const o = oscillator("triangle", f * 1.02, at);
			o.frequency.exponentialRampToValueAtTime(f, at + 0.04);
			const a = amp();
			pluck(a.gain, at, 0.12 * level, 0.008, decay);
			o.connect(filter("lowpass", 420, 0.8)).connect(a).connect(dest);
			o.start(at);
			hold(o, at, at + decay + 0.04, true);
		},
		shaker: (dest, at, _f, level) => {
			pluck(burst(dest, at, at + 0.08, "highpass", 6500, 0.7), at, 0.018 * level, 0.003, 0.05);
		},
		/** Hands together: three quick flams of band-passed noise and a short tail. */
		clap: (dest, at, _f, level) => {
			const peak = 0.045 * level;
			const g = burst(dest, at, at + 0.19, "bandpass", 1250, 1.1);
			g.setValueAtTime(0, at);
			g.linearRampToValueAtTime(peak, at + 0.002);
			g.exponentialRampToValueAtTime(peak * 0.15, at + 0.011);
			g.linearRampToValueAtTime(peak * 0.8, at + 0.014);
			g.exponentialRampToValueAtTime(peak * 0.15, at + 0.024);
			g.linearRampToValueAtTime(peak * 0.6, at + 0.027);
			g.exponentialRampToValueAtTime(0.0001, at + 0.16);
		},
		tom: (dest, at, f, level) => ping(dest, at, f, 0.13 * level, 0.42, true, { from: f * 1.6, glide: 0.08 }),
		/** A drop into still water: a high sine that jumps up as it fades. */
		drip: (dest, at, f, level) => ping(dest, at, f * 1.7, 0.028 * level, 0.1, true, { from: f, glide: 0.06, attack: 0.002 }),
	};

	const play = (track: Track, at: number, freq: number, level: number, length: number, index = 0) => {
		if (busy(at) >= ROOM[track.layer.part]) return;
		sounds[track.layer.instrument](track.gain, at, freq, level, length, index);
	};

	const nextBarLine = (p: Player, after: number) => p.origin + Math.max(0, Math.ceil((after - p.origin) / barSeconds(p.piece) - 1e-9)) * barSeconds(p.piece);

	const createPlayer = (piece: Piece, origin: number, fadeIn: number): Player => {
		const now = ctx.currentTime;
		const bus = ctx.createGain();
		const tone = piece.tone ? filter("lowpass", piece.tone, 0.5) : null;
		if (tone) bus.connect(tone).connect(out);
		else bus.connect(out);
		const wet = echo ? ctx.createGain() : null;
		if (wet && echo) wet.connect(echo);
		for (const param of [bus.gain, wet?.gain]) {
			if (!param) continue;
			param.value = 0;
			param.setValueAtTime(0, origin);
			param.linearRampToValueAtTime(1, origin + fadeIn);
		}
		const tracks = piece.layers.map((layer): Track => {
			const gain = ctx.createGain();
			const on = intensity >= layer.from;
			const level = on ? layer.gain : 0;
			gain.gain.value = level;
			gain.gain.setValueAtTime(level, now);
			gain.connect(layer.echo && wet ? wet : bus);
			return { layer, gain, on, fade: { t0: now, v0: level, t1: now, v1: level } };
		});
		return { piece, origin, bus, wet, filter: tone, fade: { t0: origin, v0: 0, t1: origin + fadeIn, v1: 1 }, tracks, step: 0, until: Infinity, tuneBar: -1, tune: [] };
	};

	const release = (p: Player) => {
		for (const node of [p.bus, p.wet, p.filter, ...p.tracks.map((t) => t.gain)]) node?.disconnect();
	};

	/** Into a piece: on the playing piece's next bar line (or at `at`), the old fading out as the new fades in. */
	const cross = (piece: Piece, at?: number) => {
		const current = players.at(-1);
		const entry = at ?? (current ? nextBarLine(current, ctx.currentTime + 0.1) : ctx.currentTime + 0.1);
		for (const p of players) {
			if (p.until <= entry) continue;
			rampTo(p.fade, [p.bus.gain, ...(p.wet ? [p.wet.gain] : [])], entry, 0, FADE);
			p.until = entry + FADE;
		}
		players.push(createPlayer(piece, entry, current ? FADE : FADE_IN));
	};

	/**
	 * The danger under the music, in its key and on its beat: a heart on every beat (twice as fast once it is close),
	 * and a low fifth held through the bar. How loud is the `menace` gain's to say.
	 */
	const menaceAt = (piece: Piece, s: number, at: number, chord: Chord) => {
		if (!menace) return;
		const sec = stepSeconds(piece);
		let low = piece.tonic;
		while (low >= 110) low /= 2;
		const every = danger > 0.6 && piece.stepsPerBeat % 2 === 0 ? piece.stepsPerBeat / 2 : piece.stepsPerBeat;
		if (s % every === 0) {
			const strong = s % piece.stepsPerBeat === 0;
			ping(menace, at, low, strong ? 0.2 : 0.12, 0.16, false, { from: low * 1.5, glide: 0.05 });
			ping(menace, at + Math.min(0.2, sec * every * 0.3), low * 0.94, strong ? 0.13 : 0.08, 0.2, false, { from: low * 1.35, glide: 0.05 });
		}
		if (s === 0 && danger > 0.3) {
			const root = low * 2 ** ((chord.root % 12) / 12);
			sounds.pad(menace, at, root, 1.6, barSeconds(piece), 0);
			sounds.pad(menace, at, root * 1.5, 1, barSeconds(piece), 1);
		}
	};

	const stepAt = (p: Player, step: number, time: number) => {
		const { piece } = p;
		const sec = stepSeconds(piece);
		const s = step % piece.stepsPerBar;
		const bar = Math.floor(step / piece.stepsPerBar);
		const chord = piece.chords[bar % piece.chords.length]!;
		const at = time + (s % 2 === 1 ? piece.swing * sec : 0);
		if (p.tuneBar !== bar) {
			p.tune = melodyFor(piece, bar);
			p.tuneBar = bar;
		}
		// A mood with more than one piece moves on to the next after a few passes, so that it never wears thin.
		if (s === 0 && bar > 0 && p.until === Infinity && piece.mood === mood && bar % (piece.form.length * PASSES) === 0 && PIECES.filter((x) => x.mood === mood).length > 1) cross(pick(mood), time);
		if (danger > 0.02 && menace && p === players.at(-1)) menaceAt(piece, s, time, chord);
		for (const track of p.tracks) {
			if (!track.on) continue;
			const { layer } = track;
			const hz = (pitch: number) => piece.tonic * 2 ** (pitch / 12 + (layer.octave ?? 0));
			switch (layer.part) {
				case "melody":
				case "harmony":
					for (const [n, pitch, length] of p.tune) if (n === s) play(track, at, hz(layer.part === "harmony" ? shift(piece, pitch, layer.steps ?? -2) : pitch), 1, length * sec);
					break;
				case "pad":
					if (s === 0) chord.tones.forEach((tone, i) => play(track, at, hz(tone), 1, barSeconds(piece), i));
					break;
				case "comp":
					for (const [n, level] of layer.hits ?? []) if (n === s) chord.tones.slice(0, 3).forEach((tone, i) => play(track, at + i * 0.014, hz(tone), level, sec * 2, i));
					break;
				case "arp":
					(layer.hits ?? []).forEach(([n, level], i) => {
						if (n === s) play(track, at, hz(chord.tones[i % chord.tones.length]!), level, sec * 2, i);
					});
					break;
				case "bass":
					for (const [n, interval, length] of layer.line ?? []) if (n === s) play(track, at, hz((chord.root % 12) + interval), 1, length * sec);
					break;
				case "beat":
					(layer.hits ?? []).forEach(([n, level], i) => {
						if (n !== s) return;
						const freq = layer.instrument === "drip" ? hz(chord.tones[(bar + i) % chord.tones.length]! + 24) : TOM_HZ * 2 ** (layer.octave ?? 0);
						play(track, at, freq, level, sec, i);
					});
					break;
			}
		}
	};

	const tick = () => {
		timer = undefined;
		if (!running) return;
		const now = ctx.currentTime;
		// Throttled timers come late: look further ahead the longer the last wait was.
		const gap = Math.max(0, now - lastNow);
		lastNow = now;
		const horizon = now + Math.min(MAX_LOOKAHEAD, Math.max(LOOKAHEAD, gap * 1.5 + 0.1));
		live = live.filter((s) => s.end > now);
		for (let i = 0; i < players.length; i++) {
			const p = players[i]!;
			const sec = stepSeconds(p.piece);
			// Steps already gone by (the page was asleep) are skipped, never played late.
			if (p.origin + p.step * sec < now + LEAD) p.step = Math.max(p.step, Math.ceil((now + LEAD - p.origin) / sec));
			for (let t = p.origin + p.step * sec; t < horizon && t < p.until; t = p.origin + p.step * sec) {
				stepAt(p, p.step, t);
				p.step++;
			}
		}
		players = players.filter((p) => {
			if (now < p.until + TAIL) return true;
			release(p);
			return false;
		});
		timer = setTimeout(tick, TICK_MS);
	};

	const stop = () => {
		running = false;
		if (timer !== undefined) clearTimeout(timer);
		timer = undefined;
		const now = ctx.currentTime;
		const cut = now + 0.08;
		for (const p of players) rampTo(p.fade, [p.bus.gain, ...(p.wet ? [p.wet.gain] : [])], now, 0, 0.06);
		for (const s of live) {
			if (s.end <= cut) continue;
			try {
				s.source.stop(cut);
			} catch {
				// A source the browser has already let go of cannot be stopped again, and need not be.
			}
		}
		live = [];
		const gone = players;
		players = [];
		queued = gone.at(-1)?.piece ?? queued;
		if (gone.length) setTimeout(() => gone.forEach(release), 250);
	};

	return {
		/** Crossfades over about four seconds into a piece for the mood, entering on a bar line. */
		setMood(next: Mood) {
			if (disposed || next === mood) return;
			mood = next;
			const piece = pick(next);
			if (running) cross(piece);
			else queued = piece;
		},
		/** 0 to 1: how full the arrangement is. */
		setIntensity(value: number) {
			intensity = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
			const now = ctx.currentTime;
			for (const p of players) {
				for (const track of p.tracks) {
					const on = intensity >= track.layer.from;
					if (on === track.on) continue;
					track.on = on;
					rampTo(track.fade, [track.gain.gain], now, on ? track.layer.gain : 0, on ? 1.5 : 1.2);
				}
			}
		},
		/** 0 to 1: how near a danger is. Its heartbeat keeps the playing piece's time. */
		setDanger(value: number) {
			const next = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
			if (disposed || Math.abs(next - danger) < 0.005) return;
			danger = next;
			if (!menace) {
				if (danger === 0) return;
				menace = ctx.createGain();
				menace.gain.value = 0;
				menace.connect(piecesOut());
			}
			menace.gain.setTargetAtTime(danger, ctx.currentTime, danger > 0 ? 0.35 : 0.8);
		},
		/**
		 * Plays a flourish on the playing piece's next beat, in its scale. Says when it will start, or null when no
		 * music is playing to keep time with (the caller plays its own).
		 */
		stinger(kind: Stinger): number | null {
			const p = players.at(-1);
			if (disposed || !running || !p) return null;
			const { piece } = p;
			const grid = stingerGrid(piece);
			const soonest = ctx.currentTime + LEAD;
			const at = p.origin + Math.max(0, Math.ceil((soonest - p.origin) / grid - 1e-9)) * grid;
			const made = STINGERS[kind];
			const gap = grid / Math.max(1, Math.round(grid / made.gap));
			if (!flourishes) {
				flourishes = ctx.createGain();
				flourishes.gain.value = 1;
				flourishes.connect(piecesOut());
			}
			const base = piece.tonic * (piece.tonic < 392 ? 2 : 1);
			const pitches = made.degrees.map((degree) => pitchOf(piece, degree));
			pitches.forEach((pitch, n) => sounds[made.instrument](flourishes!, at + n * gap, base * 2 ** (pitch / 12), made.level, gap * 2, n));
			(made.under ?? []).forEach((degree, n) => sounds.pad(flourishes!, at + pitches.length * gap * 0.6, (base / 2) * 2 ** (pitchOf(piece, degree) / 12), 2.2, 2.2, n));
			stung = { kind, at, pitches };
			stings++;
			return at;
		},
		start() {
			if (disposed || running) return;
			running = true;
			lastNow = ctx.currentTime;
			if (players.length === 0) {
				players.push(createPlayer(queued ?? pick(mood), ctx.currentTime + 0.1, FADE_IN));
				queued = null;
			}
			tick();
		},
		stop,
		dispose() {
			stop();
			disposed = true;
			noise = null;
		},
		debug() {
			const p = players.at(-1);
			const piece = p?.piece ?? queued;
			return {
				mood,
				piece: piece?.name ?? "",
				bar: p ? Math.max(0, Math.floor((ctx.currentTime - p.origin) / barSeconds(p.piece))) : 0,
				layers: p ? p.tracks.filter((t) => t.on).map((t) => t.layer.name) : (piece?.layers.filter((l) => intensity >= l.from).map((l) => l.name) ?? []),
				danger,
				stingers: stings,
				stinger: stung,
			};
		},
	};
};

export type GameMusic = ReturnType<typeof createMusic>;
