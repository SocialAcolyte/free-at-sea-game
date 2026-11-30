// The cut: which part of each shot is used, in order, how fast, what words go over it, and what the game's sound
// engine plays under it. Change the film here.
//
//   clip(shot, from, length, { speed, text, fadeIn, fadeOut, crop, gain, cues, music })
//   black(length, { text, gain, cues, music })
//
// `from` is seconds into the shot's footage, `length` seconds of film; `speed: 2` runs the footage at double (the
// vault and the shark fight are recorded at half speed, so 2 is life and 1 is slow motion). A cue's `at` is seconds
// into its own part and `run` a call on the game's audio engine (`a`, src/game/audio.ts). `music: "in"` starts the
// engine's tune on its first downbeat at that part's first frame; `music: "out"` stops it there. `gain` is decibels
// on the sea and the effects for that part: how the quiet parts are kept quiet.
//
// Where a take has something happen in it (the torch going out, a blow landing), the take writes the second it
// happened to marks.json beside its frames, and the cut is hung on that: `m.hunt.out`. So the cut holds when a shot
// is recorded again and the moment falls a few frames differently.
//
// Words: only the game's own. The three lines are from its story cards (src/game/saga.ts): the opening card
// "wreck", the second opening card "afloat", and Wren Salt's card "wren". The closing line and the title are not
// set here at all: they are the game's own closing screen and start screen, filmed.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const RAW = resolve(process.env.TRAILER_RAW ?? "media/raw");
export const FPS = 30;
/** The engine's tune is 84 beats a minute: the third movement is cut on its beats. */
export const BEAT = 60 / 84;
const beats = (n) => n * BEAT;

/** What happened when in each take; the figures here stand in until the take has been made. */
const FALLBACK = { hunt: { out: 3.83, ran: 7.1, wet: 10.3 }, rail: { over: 0.7 }, vault: { jump: 0.67, wet: 1.8 }, fight: { ring1: 3.17, blow1: 3.5, ring2: 7.7, blow2: 8.4, end: 10.9 }, tow: { drop: 9.9, end: 13.6 }, flight: { run: 0.4, wet: 2.3 } };
const m = Object.fromEntries(
	Object.entries(FALLBACK).map(([shot, fallback]) => {
		try {
			return [shot, { ...fallback, ...JSON.parse(readFileSync(join(RAW, shot, "marks.json"), "utf8")) }];
		} catch {
			return [shot, fallback];
		}
	}),
);

const clip = (shot, from, length, more = {}) => ({ shot, from, for: length, speed: 1, ...more });
const black = (length, more = {}) => ({ black: true, for: length, ...more });
const cue = (at, run) => ({ at, run });

// ---------------------------------------------------------------------------------------------------- the trailer
const hook = [
	// Black, and the sea. Then one of them at the tree line, looking at you, as the light goes.
	black(1.0, { gain: -5, cues: [cue(0, "a.setSea(1), a.setNight(0)")] }),
	clip("eyes", 3.2, 2.7, { fadeIn: 0.5, gain: -3, cues: [cue(0.05, "a.eerie()"), cue(1.5, "a.gasp()")] }),
	black(1.7, { text: "You came ashore on a hatch cover.", gain: -8, cues: [cue(0, "a.setSea(0.35)")] }),
];

const alone = [
	// Slow and wide: first light, one quay and one pod; over the rail; down to the barge. Quiet.
	clip("dawn", 1.5, 2.9, { fadeIn: 0.7, gain: -7, cues: [cue(0.5, "a.dawn()")] }),
	clip("rail", 0.1, m.rail.over + 0.5, { gain: -7 }),
	// Over the rail and down the hull's side to the splash; then (past the frames in which the camera is exactly at
	// the surface, which are a flat blue) under with them.
	clip("vault", m.vault.jump + 0.5, m.vault.wet - m.vault.jump + 0.07, { gain: -2, cues: [cue(m.vault.wet - m.vault.jump - 0.5, "a.plunge(1.4), a.setSea(0)")] }),
	clip("vault", m.vault.wet + 1.07, 0.65, { gain: -2 }),
	clip("descent", 1.8, 2.3 - 0.22, { gain: -7 }),
	clip("wreck", 1.6, 2.6, { gain: -4, cues: [cue(0.05, "a.whale()")] }),
	clip("lookup", 0.8, 2.0, { gain: -7 }),
];

const turn = [
	// The water, then the land. The cuts tighten.
	clip("fin", 1.2, 1.3, { cues: [cue(0, "a.setSea(0.7), a.fin(false)")] }),
	clip("fight", m.fight.ring1 - 1.7, 0.7, { speed: 2, cues: [cue(0, "a.setSea(0), a.fin(true)")] }),
	clip("fight", m.fight.ring1 - 0.3, m.fight.blow1 - m.fight.ring1 + 1.0, { cues: [cue(0.3, "a.cue()"), cue(m.fight.blow1 - m.fight.ring1 + 0.3, "a.strike(true)")] }),
	clip("fight", m.fight.ring2 - 0.5, 1.2, { speed: 2, cues: [cue(0.25, "a.cue()"), cue((m.fight.blow2 - m.fight.ring2 + 0.5) / 2, "a.strike(true)")] }),
	// It turns away; and what comes then is not a shark.
	clip("pod", 3.0, 1.2, { cues: [cue(0.05, "a.dolphin()"), cue(0.65, "a.dolphin()")] }),
	clip("watcher", 1.6, 1.3, { gain: -3, cues: [cue(0, "a.setSea(0.5), a.dusk()")] }),
	// The torch burns down and goes out.
	clip("hunt", m.hunt.out - 1.1, 1.5, { crop: [0.1, 0.06, 0.82, 0.82], gain: -3, cues: [cue(0, "a.flare()"), cue(1.1, "a.deny()")] }),
	// They come.
	clip("hunt", m.hunt.ran - 1.2, 1.2, { crop: [0.2, 0, 0.58, 0.58], cues: [cue(0, "a.eerie()"), cue(0.1, "a.gasp()"), cue(0.65, "a.gasp()")] }),
	// The same moment from down the beach: the runner, and what is behind them, and the sea.
	clip("flight", m.flight.run + 0.15, 1.6, { cues: [cue(0.05, "a.gasp()"), cue(0.45, "a.gasp()"), cue(0.9, "a.plunge(1.7)"), cue(1.25, "a.gasp()")] }),
	// And they stop. Near silence.
	clip("tide", 1.0, 3.2, { text: "Not one of them wet a foot.", textAt: 0.6, gain: -9, cues: [cue(0, "a.setSea(0.2)")] }),
];

const build = [
	// The tune comes in on the cut, and every cut from here to the plane is on its beat.
	black(beats(2), { music: "in", text: "I am not sleeping on land again.", gain: -6, cues: [cue(0, "a.setSea(0.6)")] }),
	clip("bench", 0.45, beats(2), { cues: [cue(0.22, "a.plant()"), cue(beats(1), "a.work()")] }),
	clip("tow", 1.5, beats(3), { speed: 2, cues: [cue(0, "a.tow()"), cue(beats(1), "a.horn()")] }),
	clip("tow", m.tow.drop - 1.2, beats(2), { speed: 2, cues: [cue(0.6, "a.seat()")] }),
	clip("grow", 0.7, beats(5), { speed: 2.9, cues: [cue(0, "a.rise()"), cue(beats(1), "a.dock()"), cue(beats(2), "a.rise()"), cue(beats(3), "a.dock()"), cue(beats(4), "a.rise()")] }),
	clip("lights", 0.9, beats(4), { speed: 1.5, cues: [cue(0, "a.dusk()")] }),
	clip("lane", 0.3, beats(2), { cues: [cue(0.1, "a.horn()")] }),
	clip("map", 0.5, beats(1), { crop: [0.05, 0.13, 0.67, 0.67], cues: [cue(0, "a.choose()")] }),
	clip("swell", 2.9, beats(2), { cues: [cue(0, "a.setSea(1), a.splash(2)")] }),
	clip("night", 0.3, beats(3), { speed: 1.7, cues: [cue(0, "a.setSea(0.4)")] }),
];

const ending = [
	// The tune stops. An engine, low, coming round.
	clip("plane", 5.8, 2.9, { music: "out", gain: -8, cues: [cue(0, "a.setSea(0.25)"), cue(1.8, "a.splash(1.6)")] }),
	clip("closing", 1.0, 3.2, { fadeIn: 0.4, gain: -12, cues: [cue(0, "a.setSea(0.1)")] }),
	clip("title", 1.0, 2.7, { fadeIn: 0.3, fadeOut: 0.9, gain: -2, cues: [cue(0.05, "a.setSea(0.5), a.win()")] }),
];

export const TRAILER = [...hook, ...alone, ...turn, ...build, ...ending];

// ---------------------------------------------------------------------------------------------------- fifteen seconds
/** The hook, seven of the strongest pictures, the title. */
export const SHORT = [
	black(0.4, { gain: -5, cues: [cue(0, "a.setSea(1), a.setNight(0)")] }),
	clip("eyes", 3.8, 2.0, { fadeIn: 0.35, gain: -3, cues: [cue(0.05, "a.eerie()"), cue(1.2, "a.gasp()")] }),
	clip("fight", m.fight.ring1 - 0.3, m.fight.blow1 - m.fight.ring1 + 0.9, { cues: [cue(0, "a.setSea(0)"), cue(0.3, "a.cue()"), cue(m.fight.blow1 - m.fight.ring1 + 0.3, "a.strike(true)")] }),
	clip("flight", m.flight.run + 0.35, 1.0, { cues: [cue(0, "a.setSea(0.4), a.gasp()"), cue(0.5, "a.gasp()")] }),
	clip("tide", 2.0, 1.4, { gain: -8, cues: [cue(0, "a.setSea(0.2)")] }),
	clip("tow", 1.5, beats(2), { speed: 2, music: "in", cues: [cue(0, "a.setSea(0.6), a.tow()")] }),
	clip("grow", 0.7, beats(3), { speed: 4.6, cues: [cue(0, "a.rise()"), cue(beats(1), "a.dock()"), cue(beats(2), "a.rise()")] }),
	clip("lights", 0.9, beats(2), { speed: 2.6 }),
	clip("night", 0.3, beats(2), { speed: 2.4 }),
	clip("title", 1.0, 2.5, { music: "out", fadeIn: 0.25, fadeOut: 0.8, gain: -2, cues: [cue(0.05, "a.win()")] }),
];

/** A cut laid out on the clock: every part with the frame it starts on, every cue with its second, and where the tune comes in and goes out. */
export const plan = (parts) => {
	let at = 0;
	const laid = parts.map((part) => {
		const start = Math.round(at * FPS);
		at += part.for;
		return { ...part, start, frames: Math.round(at * FPS) - start };
	});
	const length = laid.reduce((sum, part) => sum + part.frames, 0) / FPS;
	const cues = laid.flatMap((part) => (part.cues ?? []).map((c) => ({ at: part.start / FPS + c.at, run: c.run, shot: part.shot ?? "black" }))).sort((a, b) => a.at - b.at);
	const mark = (which) => laid.find((part) => part.music === which);
	const music = mark("in") ? { in: mark("in").start / FPS, out: (mark("out")?.start ?? length * FPS) / FPS } : null;
	return { parts: laid, length, cues, music };
};

// ---------------------------------------------------------------------------------------------------- the rest
/**
 * The header loop: the `header` take played forward and then backward. The camera's move starts and ends at rest,
 * so the picture turns round without a join.
 */
export const LOOP = { shot: "header", from: 0, for: 3.75 };

/** Stills: a frame of a shot, by the second it is at. The site's pictures are these, by name. */
export const STILLS = [
	["dawn", "dawn", 3.0],
	["quay", "vault", m.vault.jump + 0.55],
	["wreck", "wreck", 4.0],
	["shark", "fight", m.fight.blow1 + 0.75],
	["dolphins", "pod", 3.6],
	["gaunts", "eyes", 5.6],
	["torch", "hunt", Math.max(0, m.hunt.out - 0.6)],
	["tide", "tide", 2.2],
	["chase", "flight", m.flight.run + 1.0],
	["town", "grow", 5.6],
	["dusk", "lights", 2.4],
	["night", "night", 0.6],
	["storm", "swell", 3.4],
	["seaplane", "plane", 8.3],
];
