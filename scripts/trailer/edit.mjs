// The cut: which part of each shot is used, in order, how fast, what words go over it, and what the game's sound
// engine plays under it. Change the film here.
//
//   clip(shot, from, length, { speed, text, fadeIn, fadeOut, crop, gain, sea, cues, music })
//   black(length, { text, gain, cues, music })
//
// `from` is seconds into the shot's footage, `length` seconds of film; `speed: 2` runs the footage at double (the
// vault and the shark fight are recorded at half speed, so 2 is life and 1 is slow motion). A cue's `at` is seconds
// into its own part and `run` a call on the game's audio engine (`a`, src/game/audio.ts). `music: "in"` starts the
// engine's tune on its first downbeat at that part's first frame; `music: "out"` stops it there. `gain` is decibels
// on the sea and the effects for that part: how the quiet parts are kept quiet. `sea` is decibels on the sea alone.
//
// Where a take has something happen in it (the torch going out, a blow landing), the take writes the second it
// happened to marks.json beside its frames, and the cut is hung on that: `m.hunt.out`. So the cut holds when a shot
// is recorded again and the moment falls a few frames differently.
//
// The sound of a moment is the engine's own for it: `gutter` and `snuff` for the torch, `thunder` and `setRain` for
// the storm, `engine` for the seaplane. Thunder is heard a moment after it is asked for (0.15 s and more, by how
// far off it is): asked for on the frame the bolt shows, it follows its light as it should.
//
// Words: only the game's own. The three lines are from the story cards the game had before tiers (the scripted
// story's opening card "wreck", its second opening card "afloat", and Wren Salt's card "wren"); the game no longer
// shows them. The closing line and the title are not set here at all: they are the game's own closing screen (from
// the takes already made: the game no longer has an ending to film) and start screen, filmed.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const RAW = resolve(process.env.TRAILER_RAW ?? "media/raw");
export const FPS = 30;
/** The engine's tune is 84 beats a minute: the third movement is cut on its beats. */
export const BEAT = 60 / 84;
const beats = (n) => n * BEAT;

/** What happened when in each take; the figures here stand in until the take has been made. */
const FALLBACK = {
	hunt: { gutter: 3.03, out: 15.53, ran: 16.53, wet: 18.93, end: 19.4 },
	rail: { over: 0.7, wet: 1.6 },
	fight: { ring1: 3.17, blow1: 3.5, ring2: 7.7, blow2: 8.4, end: 10.9 },
	tech: { pick: 0.6, learn: 1.67 },
	home: { alongside: 9.9, end: 13.6 },
	storm: { strike1: 1.4, strike2: 3.53 },
	squall: { strike: 2.2, end: 6 },
	pass: { since: 0.3, over: 3.3 },
	plane: { since: 13.6, down: 2.8 },
};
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
/** The torch's sputter, three of the engine's at once: one alone is under the sea. */
const sputter = (gone) => `a.gutter(${gone}), a.gutter(${gone}), a.gutter(${gone})`;

// ---------------------------------------------------------------------------------------------------- the trailer
const hook = [
	// Black, and the sea. Then one of them at the tree line, looking at you, as the light goes.
	black(0.8, { gain: -5, cues: [cue(0, "a.setSea(1), a.setNight(0), a.setRain(0)")] }),
	clip("eyes", 3.2, 2.7, { fadeIn: 0.5, gain: -3, cues: [cue(0.05, "a.eerie()"), cue(1.5, "a.gasp()")] }),
	black(1.6, { text: "You came ashore on a hatch cover.", gain: -8, cues: [cue(0, "a.setSea(0.35)")] }),
];

const alone = [
	// Slow and wide: first light, one quay and one pod; over the rail and under; the barge on the bottom; the way up.
	clip("dawn", 1.6, 2.7, { fadeIn: 0.7, gain: -7, cues: [cue(0.5, "a.dawn()")] }),
	// Through their own eyes: the rail, over it, and the water closing over.
	clip("rail", Math.max(0, m.rail.over - 0.75), 1.15, { gain: -3 }),
	// (Between the leap and the water there is only the hull's dark side going by: the cut goes from one to the other.)
	clip("rail", m.rail.wet + 0.5, 0.9, { gain: -3, cues: [cue(0, "a.plunge(1.4), a.setSea(0)")] }),
	clip("wreck", 1.6, 2.5, { gain: -4, cues: [cue(0.05, "a.whale()")] }),
	clip("lookup", 2.3, 2.0, { gain: -7 }),
];

const turn = [
	// The water, then the land. The cuts tighten.
	clip("fin", 1.2, 1.3, { cues: [cue(0, "a.setSea(0.7), a.fin(false)")] }),
	clip("fight", m.fight.ring1 - 1.7, 0.7, { speed: 2, cues: [cue(0, "a.setSea(0), a.fin(true)")] }),
	clip("fight", m.fight.ring1 - 0.3, m.fight.blow1 - m.fight.ring1 + 1.0, { cues: [cue(0.3, "a.cue()"), cue(m.fight.blow1 - m.fight.ring1 + 0.3, "a.strike(true)")] }),
	clip("fight", m.fight.ring2 - 0.5, 1.2, { speed: 2, cues: [cue(0.25, "a.cue()"), cue((m.fight.blow2 - m.fight.ring2 + 0.5) / 2, "a.strike(true)")] }),
	// It turns away; and what comes then is not a shark.
	clip("pod", 3.0, 1.3, { cues: [cue(0.05, "a.dolphin()"), cue(0.65, "a.dolphin()")] }),
	// Night on the beach. One torch, and what stands at the edge of it.
	clip("stand", 0.5, 1.9, { gain: -3, cues: [cue(0, "a.setSea(0.25), a.flare()"), cue(0.9, "a.eerie()")] }),
	// Through their own eyes: the light holds them four lengths off.
	clip("hunt", m.hunt.gutter - 2.2, 1.7, { gain: 4, sea: -14, cues: [cue(0, "a.setSea(0)"), cue(1.0, sputter(0.2))] }),
	// It gutters, and they press in; it is out: the sputter, and the snuff.
	clip("hunt", m.hunt.out - 2.7, 2.7 + 0.4, {
		gain: 7,
		sea: -18,
		cues: [cue(0.15, sputter(0.75)), cue(0.75, sputter(0.85)), cue(1.3, sputter(0.9)), cue(1.75, sputter(0.95)), cue(2.1, sputter(1)), cue(2.4, sputter(1)), cue(2.7, "a.snuff()")],
	}),
	// And then them in the dark, at arm's length, and almost no sound at all.
	clip("hunt", m.hunt.out + 0.4, m.hunt.ran - m.hunt.out - 0.4, { gain: -22 }),
	// The run.
	clip("hunt", m.hunt.ran, 0.85, { cues: [cue(0, "a.setSea(0.5), a.gasp()"), cue(0.1, "a.eerie()"), cue(0.45, "a.gasp()")] }),
	// The water; and they stop at it.
	clip("tide", 2.8, 3.0, { text: "Not one of them wet a foot.", textAt: 0.7, gain: -9, cues: [cue(0, "a.plunge(1.7), a.setSea(0.2)")] }),
];

const build = [
	// The tune comes in on the cut, and every cut from here to the plane is on its beat.
	black(beats(2), { music: "in", text: "I am not sleeping on land again.", gain: -6, cues: [cue(0, "a.setSea(0.6)")] }),
	// What there is to learn: one thing picked out, and learnt.
	clip("tech", m.tech.pick - 0.3, beats(2), { cues: [cue(0.3, "a.choose()"), cue(m.tech.learn - m.tech.pick + 0.3, "a.levelUp()")] }),
	clip("home", 0.3, beats(2), { speed: 2, cues: [cue(0, "a.horn()"), cue(beats(1), "a.dock()")] }),
	clip("grow", 13.9 - beats(4) * 3.4, beats(4), { speed: 3.4, cues: [cue(0, "a.rise()"), cue(beats(1), "a.dock()"), cue(beats(2), "a.rise()"), cue(beats(3), "a.dock()")] }),
	clip("lights", 0.9, beats(3), { speed: 1.9, cues: [cue(0, "a.dusk()"), cue(beats(2), "a.setRain(1), a.setSea(1.1)")] }),
	// The weather. A bolt on the second beat and another on the fifth.
	clip("storm", m.storm.strike1 - beats(1), beats(5), { gain: -2, cues: [cue(0, "a.splash(2)"), cue(beats(1), "a.thunder(0.95)"), cue(m.storm.strike2 - m.storm.strike1 + beats(1), "a.thunder(0.8)")] }),
	// And somebody is still out in it, coming home.
	clip("squall", m.squall.strike - beats(1), beats(3), { gain: -2, cues: [cue(0, "a.horn()"), cue(beats(1), "a.thunder(1)"), cue(beats(2), "a.setRain(0), a.setSea(0.4)")] }),
	// Under the tune's last beat an engine is already coming: it is loudest as the plane goes over the camera, 1.8 s into the next shot.
	clip("night", 0.3, beats(2), { speed: 2.4, gain: -3, cues: [cue(beats(1), `a.engine(${(2 * (beats(1) + 1.8)).toFixed(2)}, 1)`)] }),
];

const ending = [
	// The tune stops. An engine, low over the roofs.
	clip("pass", m.pass.over - 0.5, 2.2, { music: "out", gain: -3, // (the take is at half speed)
		 cues: [cue(0, "a.setSea(0.25)")] }),
	// Round, down, and in beside the quay.
	clip("plane", m.plane.down - 1.2, 2.8, { gain: -5, cues: [cue(0, "a.engine(2.4, 0.6)"), cue(1.2, "a.splash(1.6)")] }),
	clip("closing", 1.0, 3.1, { fadeIn: 0.4, gain: -12, cues: [cue(0, "a.setSea(0.1)")] }),
	clip("title", 1.0, 2.7, { fadeIn: 0.3, fadeOut: 0.9, gain: -2, cues: [cue(0.05, "a.setSea(0.5), a.win()")] }),
];

export const TRAILER = [...hook, ...alone, ...turn, ...build, ...ending];

// ---------------------------------------------------------------------------------------------------- fifteen seconds
/** The hook, the strongest pictures, the title. */
export const SHORT = [
	black(0.4, { gain: -5, cues: [cue(0, "a.setSea(1), a.setNight(0), a.setRain(0)")] }),
	clip("eyes", 4.0, 1.7, { fadeIn: 0.35, gain: -3, cues: [cue(0.05, "a.eerie()"), cue(1.1, "a.gasp()")] }),
	clip("fight", m.fight.ring1 - 0.3, m.fight.blow1 - m.fight.ring1 + 0.85, { cues: [cue(0, "a.setSea(0)"), cue(0.3, "a.cue()"), cue(m.fight.blow1 - m.fight.ring1 + 0.3, "a.strike(true)")] }),
	clip("hunt", m.hunt.out - 1.3, 1.3 + 0.4, { gain: 7, sea: -18, cues: [cue(0, `a.setSea(0), ${sputter(0.9)}`), cue(0.45, sputter(0.95)), cue(0.9, sputter(1)), cue(1.3, "a.snuff()")] }),
	clip("hunt", m.hunt.out + 0.4, 0.3, { gain: -22 }),
	clip("tide", 4.4, 1.1, { gain: -8, cues: [cue(0, "a.plunge(1.5), a.setSea(0.2)")] }),
	clip("home", 0.3, beats(2), { speed: 2, music: "in", cues: [cue(0, "a.setSea(0.6), a.horn()")] }),
	clip("grow", 13.9 - beats(3) * 4.4, beats(3), { speed: 4.4, cues: [cue(0, "a.rise()"), cue(beats(1), "a.dock()"), cue(beats(2), "a.rise(), a.setRain(1), a.setSea(1.1)")] }),
	clip("storm", m.storm.strike1 - beats(1), beats(2), { gain: -2, cues: [cue(beats(1), "a.thunder(1)"), cue(beats(1) + 0.5, "a.setRain(0), a.setSea(0.4)")] }),
	clip("night", 0.3, beats(2), { speed: 2.4, gain: -3 }),
	clip("title", 1.0, 2.2, { music: "out", fadeIn: 0.25, fadeOut: 0.8, gain: -2, cues: [cue(0.05, "a.win()")] }),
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
	["quay", "quay", 1.0],
	["tug", "home", 0.9],
	["wreck", "wreck", 4.0],
	["shark", "fight", m.fight.blow1 + 0.75],
	["dolphins", "pod", 3.6],
	["gaunts", "eyes", 5.6],
	["torch", "hunt", Math.max(0, m.hunt.gutter - 1.2)],
	["standoff", "stand", 1.6],
	["dark", "hunt", m.hunt.out + 0.6],
	["tide", "tide", 4.6],
	["town", "grow", 11.2],
	["dusk", "lights", 2.4],
	["night", "night", 0.6],
	["storm", "storm", m.storm.strike2 + 2 / 30],
	["squall", "squall", m.squall.strike + 2 / 30],
	["seaplane", "plane", m.plane.down + 0.4],
];
