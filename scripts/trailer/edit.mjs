// The cut: which part of each shot is used, in order, and what the game's sound engine plays under it.
// `from` and `for` are seconds; a cue's `at` is seconds into its own shot, and `run` is a call on the
// game's audio engine (`a`, src/game/audio.ts). There are no titles: the only words on screen are the
// game's own (its interface, its story cards, its closing line and its start screen).
export const CUT = [
	{ shot: "dawn", from: 0.4, for: 3.8, cues: [{ at: 0, run: "a.setSea(0.5), a.setNight(0)" }, { at: 0.9, run: "a.dawn()" }] },
	{ shot: "quay", from: 0.8, for: 2.0 },
	{ shot: "card", from: 0.6, for: 2.6, cues: [{ at: 0.15, run: 'a.babble("sad")' }] },
	{ shot: "vault", from: 0.2, for: 4.2, cues: [{ at: 0.95, run: "a.plunge(1.2)" }, { at: 2.75, run: "a.plunge(0.7)" }] },
	{ shot: "pearl", from: 0.9, for: 2.0, cues: [{ at: 0.85, run: "a.pickup()" }] },
	{ shot: "shark", from: 0.2, for: 2.6, cues: [{ at: 0.1, run: "a.fin(false)" }, { at: 1.5, run: "a.fin(true)" }] },
	{ shot: "pod", from: 2.3, for: 2.8, cues: [{ at: 0.15, run: "a.dolphin()" }, { at: 1.5, run: "a.dolphin()" }] },
	{ shot: "dusk", from: 1.8, for: 3.8, cues: [{ at: 0, run: "a.setNight(0.7), a.dusk()" }, { at: 1.7, run: "a.eerie()" }] },
	{ shot: "grow", from: 0.6, for: 5.2, cues: [{ at: 0, run: "a.setNight(0), a.tow()" }, { at: 1.1, run: "a.dock(), a.rise()" }, { at: 2.2, run: "a.tow()" }, { at: 3.1, run: "a.dock(), a.rise()" }, { at: 4.0, run: "a.horn()" }, { at: 4.2, run: "a.setRain(1)" }] },
	{ shot: "storm", from: 1.2, for: 2.4, cues: [{ at: 0.3, run: "a.splash(2)" }, { at: 1.6, run: "a.setRain(0), a.setNight(1)" }] },
	{ shot: "night", from: 0.8, for: 3.6, cues: [{ at: 0.6, run: "a.whale()" }] },
	{ shot: "plane", from: 2.6, for: 3.8, cues: [{ at: 0, run: "a.setNight(0)" }, { at: 1.5, run: "a.splash(2)" }] },
	{ shot: "closing", from: 0.4, for: 3.2, cues: [{ at: 0.1, run: "a.win()" }] },
	{ shot: "title", from: 0.6, for: 2.9, cues: [{ at: 0.4, run: "a.choose()" }] },
];
export const LENGTH = Math.round(CUT.reduce((sum, part) => sum + part.for, 0) * 30) / 30;

/** Every cue with its second in the trailer, in order. */
export const cues = () => {
	const list = [];
	let start = 0;
	for (const part of CUT) {
		for (const cue of part.cues ?? []) list.push({ at: start + cue.at, run: cue.run });
		start += part.for;
	}
	return list.sort((a, b) => a.at - b.at);
};

/** The header loop: this much of the `loop` shot, its end dissolved into its start. */
export const LOOP = { shot: "loop", from: 1, for: 7.5, blend: 1 };

/** Stills: a frame of a shot, by the second it is at. The first is the poster's twin. */
export const STILLS = [
	["dawn", "dawn", 3.0],
	["quay", "quay", 1.6],
	["shark", "shark", 0.9],
	["dolphins", "pod", 3.6],
	["gaunts", "dusk", 4.6],
	["town", "grow", 5.4],
	["storm", "storm", 2.4],
	["night", "night", 2.6],
	["seaplane", "plane", 4.3],
	["pearl", "pearl", 1.3],
];
