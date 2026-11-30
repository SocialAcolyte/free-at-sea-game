# The trailer

Everything in `media/` is made by these scripts from the game itself: nothing is mocked up, no footage is
edited by hand, and there is no sound file anywhere.

```
sh scripts/trailer/make.sh              # everything: about twenty minutes
sh scripts/trailer/make.sh hunt fight   # only those shots again, then the sound and the cut
node scripts/trailer/audio.mjs          # only the sound again, after changing cues in edit.mjs (serve the game on 5195 first)
node scripts/trailer/cut.mjs            # only the cut again, after changing edit.mjs
node site/_tools/build.mjs --no-game    # then put the new films and stills into the site
```

Needs Google Chrome and ffmpeg (`CHROME=` and `FFMPEG=` say where, if they are not in the usual places on a Mac).

What comes out, in `media/`: `trailer.mp4` / `.webm` (a minute), `trailer-15.mp4` / `.webm` (fifteen seconds),
`loop.mp4` / `.webm` (the site's silent header, seven and a half seconds), `poster.jpg` (the loop's first frame) and
`stills/`. Every file is written under another name and moved into place, so the site's server never hands out half
of one.

## The film

Three movements and an ending, each at its own pace (`edit.mjs`):

1. **The hook.** Black and the sea; one of the Gaunts at the tree line at dusk, looking at the camera as the light
   goes. Then the first of the game's own lines.
2. **Alone**: slow and wide. First light, one quay and one pod; over the rail; down the buoy's line to the barge.
3. **The water and the land turn on you**: the cuts tighten. A fin; the shark comes in, rolls, the ring closes and
   the knife lands (slow motion); dusk; the torch burns out; they come; the run for the sea; they stop at the tide line.
4. **You build and others come**: the engine's tune enters on the cut and every cut after it is on its beat (84 to
   the minute). The workbench, a deck towed in, a town growing through a day and a night, its lights, the lanes, the map,
   a heavy sea, the town from far off at night.
5. **The ending.** The tune stops on the cut. The seaplane comes down beside a settlement of sixty; the game's own
   closing screen; the game's own start screen, with only its name on it.

Words: only the game's. Three lines from its story cards (`src/game/saga.ts`) set in its display face, plus its own
closing screen and title, filmed. No taglines.

## How it is made

1. **A copy of the game** is built into `media/raw/game` and served on port 5195 (`vite build`, `vite preview`).
   A built copy, because the dev server reloads the page whenever a source file is saved.
2. **`capture.mjs`** opens it in headless Chrome and, for each shot in `shots.mjs`, starts a real game through the
   real menus, stages the moment with the handles the game exposes for its own tests (`window.__game()`:
   `testSwim`, `testShark`, `testAshore`, `testNight`, `testOrder`, `testBuildAt`, `testTech`, `testGo`, `found`,
   `connect`, `testEnding` and so on), and records it. Sittings (shots that share a running game) are taken three at
   a time, each in its own Chrome (`POOL=n`).
   - **Time is stepped, not watched.** Before the game loads, `lib.mjs` replaces `requestAnimationFrame`,
     `performance.now`, `Date.now` and the timers with a clock it holds. Each recorded frame advances the game by
     exactly 1/30 s (two steps of 1/60 s) and is then screenshotted, so the footage is smooth however slowly the
     machine draws it. `record(dir, seconds, each, 0.5)` takes one step to a frame: slow motion (the vault and the
     shark fight are shot that way, and the cut runs them at double where it wants life speed). The `grow` shot runs
     the game on with `testRun` between frames: a time-lapse.
   - **Two kinds of shot.** Through the player's own eyes with the hand in frame and the interface hidden (`rail`,
     `descent`, `lookup`, `fin`, `fight`, `hunt`, `bench`); and the same running game looked at through a free camera:
     `page.cam()` wraps the game's own camera (`game.camera.update`) and moves the three.js camera after it. Nothing
     else about the game is changed. `page.hud(false, ["[data-cue]"])` hides the interface but for what is named: the
     counter's ring in the fight, the map, the closing screen.
   - **Marks.** A take in which something happens (the torch going out, a blow landing, the splash) writes the
     second it happened to `marks.json` beside its frames, and `edit.mjs` hangs the cut on those, so the cut holds
     when a shot is made again.
   - The picture is 1280 x 720 CSS pixels at 1.5 device pixels each: a 1920 x 1080 frame. Frames go to
     `media/raw/<shot>/00000.jpg` (git-ignored, about 1 GB; delete it when done).
3. **`audio.mjs`** records the sound as stems, from inside the game's own audio engine (`src/game/audio.ts`,
   `window.__audio`). The engine's `new AudioContext()` is handed a context that already has a tap in it: an
   AudioWorklet listening to the engine's own music, effects and sea gains, stamping every block with the context's
   frame count. Three performances: the tune by itself from its first downbeat (it is seeded, so it is the same
   every time); and, for each cut, the effects and the sea with the tune's scheduler stopped (the engine's own
   `stop()`), each cue in `edit.mjs` calling one of the engine's methods (`plunge`, `fin`, `cue`, `strike`, `eerie`,
   `gasp`, `tow`, `seat`, `setSea` ...) against the context's clock. A cue lands within a few milliseconds of the
   frame it is written for.
4. **`cut.mjs`** cuts `edit.mjs` with ffmpeg: each part of the cut as its own clip (speed, crop, fades, words),
   joined; the three stems mixed (the tune laid in on its mark and stopped on the other, parts of the sea and effects
   ridden down where the film is quiet), one gain to -16 LUFS for the whole film so the quiet stays quiet, and a
   limiter at -1.5 dB that only catches a peak.
   It then **checks the sound it cannot hear**, into `media/raw/check/`: `trailer-waveform.png` and
   `trailer-spectrogram.png` with every cut ruled in red, the tune's entry and exit in yellow and every cue as a green
   tick; and `trailer-check.txt`: integrated loudness, range and true peak, the mean loudness of every part, and for
   every sharp cue how many milliseconds from its frame the sound actually begins in the effects stem.

## Files

| | |
|-|-|
| `edit.mjs` | The cut: which seconds of which shot, in order, at what speed; the words; the sound cues; the fifteen-second cut; the loop; which frames are the stills. Change the film here. |
| `shots.mjs` | How each shot is staged and where the camera goes. `SITTINGS` at its foot says which share a game; `SPARE` are takes the cut does not use just now (an oyster pried open, the tech tree), made only when named. |
| `stage.mjs` | What shots start from: a fresh save, a colonist on the quay, story cards answered, a town's yard and builders. |
| `lib.mjs` | Chrome over the DevTools protocol, the stepped clock, the free camera, `record()`. |
| `capture.mjs`, `audio.mjs`, `cut.mjs`, `make.sh` | The steps, and the one command. |
| `lab.mjs` | A Chrome that stays up, for trying a staging by hand: `node scripts/trailer/lab.mjs start`, then `run file.mjs`. |

`SMALL=1 TRAILER_RAW=/tmp/small node scripts/trailer/capture.mjs hunt` records at 960 x 540 for a quick look, and
`PREVIEW=1 TRAILER_RAW=/tmp/small TRAILER_OUT=/tmp/prev node scripts/trailer/cut.mjs` cuts small quick trailers from
that (serve the game on 5195 first).

## When the game changes

A shot that cannot be staged fails by name and the rest carry on; `cut.mjs` then stops, saying which shot is
short. The usual causes: the start flow changed (`begin()` in `lib.mjs`), a test handle was renamed (`shots.mjs`),
a story card is in the way (`clear()` answers whatever is up), or the audio engine's graph changed (`audio.mjs`
knows its gains by the order they are made in, and says so if that order is not what it expects).

Things about the game the shots have to work round, which would be worth knowing if they change:

- A figure is about 0.14 m high and a Gaunt 0.33 m, so a camera works at arm's length: "three metres off the torch"
  is twenty body-lengths, and looks it.
- After `testRun` the next drawn frame is a long one. The Gaunts back out of a light by the length of the frame,
  which throws them back to the trees: the `hunt` and `flight` shots run frame by frame instead.
- A night (44 s) is barely longer than a torch (40 s): the night shots pin the hour with `testNight` every frame.
- The player's own tug left at the quay sits in a berth and blocks deliveries; a platform the tugs never bring in
  leaves its berth marked yellow (`plane` moves the tug, `lights` cancels stuck orders).
- A visitor makes up their mind on a `setTimeout`: `answer()` in `stage.mjs` fires it at once (`__vt.fire()`).
- The game hangs a yellow diamond over whatever the hand would take; the night shots pick the beach's shells up first.
- There is no rain or lightning to show, so there is no storm in the film: `swell` is a heavy sea, called that.
