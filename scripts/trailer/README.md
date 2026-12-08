# The trailer

Everything in `media/` is made by these scripts from the game itself: nothing is mocked up, no footage is
edited by hand, and there is no sound file anywhere.

```
sh scripts/trailer/make.sh              # everything: about twenty-five minutes
sh scripts/trailer/make.sh hunt fight   # only those shots again (with what comes before them in their sitting), then the sound and the cut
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

1. **The hook.** Black and the sea; one of the Gaunts in front of the trees at dusk, looking at the camera as the
   light goes. Then the first of the game's own lines.
2. **Alone**: slow and wide. First light, one quay and one pod; through their own eyes to the rail and over it, and
   the water closing over; the barge on the bottom with its buoy line; looking up the line at the hull and the sun.
3. **The water and the land turn on you**: the cuts tighten. A fin; the shark comes in, rolls, the ring closes and
   the knife lands (slow motion); the dolphins. Then night on the beach, which is the middle of the film: one torch
   and what stands at the edge of its light, from the sand beside it; through their own eyes with the torch raised,
   the Gaunts four lengths off; it gutters, the light shrinks and they press in; it goes out, and they are black with
   white eyes at arm's length (a second of that, with almost no sound); the run; they stop at the tide line.
4. **You build and others come**: the engine's tune enters on the cut and every cut after it is on its beat (84 to
   the minute). The tech tree with one thing picked out and learnt, a deck towed in, a town growing through a day
   into the night, its lights at dusk, then the weather: a storm over the town at night with a bolt on the second
   beat and another on the fifth, and the tug coming home through it under a third; the town from far off at night.
5. **The ending.** The tune stops on the cut. The seaplane low over the roofs (half speed); it touches down and runs
   in to the settlement; the game's own closing screen; the game's own start screen, with only its name on it.

   The game no longer has this ending: the seaplane's arrival and the closing screen went with the scripted story
   when the game became one game of tiers and Renown. Their shots (`pass`, `plane`, `closing`) are gone from
   `shots.mjs`; `edit.mjs` still cuts them, from whatever takes of them are already in `media/raw`, until the ending
   is cut anew.

Words: only the game's. Three lines from the story cards the game had before tiers, set in its display face, plus
its own closing screen and title, filmed. No taglines. (The game no longer shows those cards.)

Sound: only the game's engine. The torch's `gutter` and `snuff`, `thunder` and `setRain` for the storm, `engine`
for the seaplane, each on the frame its picture is on.

Not in the film, and why: the vault seen from outside (the figure against a blank hull), the descent (empty water),
the workbench (clutter), the chart (abstract), the flat midday town, and the chase seen from down the beach (the
runner is tiny, and the first-person take says it better).

## How it is made

1. **A copy of the game** is built into `media/raw/game` and served on port 5195 (`vite build`, `vite preview`).
   A built copy, because the dev server reloads the page whenever a source file is saved.
2. **`capture.mjs`** opens it in headless Chrome and, for each shot in `shots.mjs`, starts a real game through the
   real menus, stages the moment with the handles the game exposes for its own tests (`window.__game()`:
   `testSwim`, `testShark`, `testAshore`, `testNight`, `testOrder`, `testBuildAt`, `testTech`, `testGo`, `setWeather`,
   `testTier` and so on), and records it. Sittings (shots that share a running game) are taken three at
   a time, each in its own Chrome (`POOL=n`).
   - **Time is stepped, not watched.** Before the game loads, `lib.mjs` replaces `requestAnimationFrame`,
     `performance.now`, `Date.now` and the timers with a clock it holds. Each recorded frame advances the game by
     exactly 1/30 s (two steps of 1/60 s) and is then screenshotted, so the footage is smooth however slowly the
     machine draws it. `record(dir, seconds, each, 0.5)` takes one step to a frame: slow motion (the shark fight and
     the seaplane's pass are shot that way, and the cut runs the fight at double where it wants life speed). The `grow` shot runs
     the game on with `testRun` between frames: a time-lapse.
   - **Two kinds of shot.** Through the player's own eyes with the hand in frame and the interface hidden (`rail`,
     `lookup`, `fin`, `fight`, `hunt`); and the same running game looked at through a free camera:
     `page.cam()` wraps the game's own camera (`game.camera.update`) and moves the three.js camera after it. Nothing
     else about the game is changed. `page.hud(false, ["[data-cue]"])` hides the interface but for what is named: the
     counter's ring in the fight, the tech tree, the closing screen.
   - **Lightning on cue.** The game keeps its weather (`src/game/weather.ts`) to itself, and that is what has
     `strike(bearing)`. `lib.mjs` notes the weather as the game makes it (`window.__weatherFx`, by wrapping the
     dynamic import that brings it in), so `storm` and `squall` can put a bolt behind the town on a given frame.
   - **Marks.** A take in which something happens (the torch going out, a blow landing, the splash) writes the
     second it happened to `marks.json` beside its frames, and `edit.mjs` hangs the cut on those, so the cut holds
     when a shot is made again.
   - The picture is 1280 x 720 CSS pixels at 1.5 device pixels each: a 1920 x 1080 frame. Frames go to
     `media/raw/<shot>/00000.jpg` (git-ignored, about 1 GB; delete it when done).
3. **`audio.mjs`** records the sound as stems, from inside the game's own audio engine (`src/game/audio.ts`,
   `window.__audio`). The engine's `new AudioContext()` is handed a context that already has a tap in it: an
   AudioWorklet listening to the engine's own music, effects and sea gains, stamping every block with the context's
   frame count. Three performances: the tune by itself from its first downbeat (it is seeded, so it is the same
   every time); and, for each cut, the effects, the sea and the rain with the tune's scheduler stopped (the engine's
   own `stop()`), each cue in `edit.mjs` calling one of the engine's methods (`plunge`, `fin`, `cue`, `strike`,
   `gutter`, `snuff`, `thunder`, `engine`, `setSea`, `setRain` ...) against the context's clock. A cue lands within a few milliseconds of the
   frame it is written for. That Chrome is given a null audio output (`--disable-audio-output`): with the machine's
   own, an output that is busy or asleep stops the context's clock, and the stems come out silent (`audio.mjs` now
   stops and says so if a cue was not played).
4. **`cut.mjs`** cuts `edit.mjs` with ffmpeg: each part of the cut as its own clip (speed, crop, fades, words),
   joined; the three stems mixed (the tune laid in on its mark and stopped on the other, parts of the sea and effects
   ridden down where the film is quiet), one gain to -16 LUFS for the whole film so the quiet stays quiet, and a
   limiter at -2.8 dB that only catches a peak (the thunder's crack).
   It then **checks the sound it cannot hear**, into `media/raw/check/`: `trailer-waveform.png` and
   `trailer-spectrogram.png` with every cut ruled in red, the tune's entry and exit in yellow and every cue as a green
   tick; and `trailer-check.txt`: integrated loudness, range and true peak, the mean loudness of every part, and for
   every sharp cue how many milliseconds from its frame the sound actually begins in the effects stem (thunder is
   measured from when its crack is due, which is a known while after it is asked for).
   And it makes **the contact sheet** a cut is judged by: `trailer-sheet.png` and `short-sheet.png`, the film at two
   frames a second, each cut marked with its part's number, shot, length and speed.

## Files

| | |
|-|-|
| `edit.mjs` | The cut: which seconds of which shot, in order, at what speed; the words; the sound cues; the fifteen-second cut; the loop; which frames are the stills. Change the film here. |
| `shots.mjs` | How each shot is staged and where the camera goes. `SITTINGS` at its foot says which share a game; `SPARE` are takes the cut does not use just now (an oyster pried open, the workbench, the Gaunt seen over its shoulder), made only when named. `ring` (the torch from above) is taken because `stand`, `hunt` and `tide` follow from its staging; the cut does not use it. |
| `stage.mjs` | What shots start from: a fresh save, the player on the quay, cards answered, a town's yard and builders. |
| `lib.mjs` | Chrome over the DevTools protocol, the stepped clock, the free camera, `record()`. |
| `capture.mjs`, `audio.mjs`, `cut.mjs`, `make.sh` | The steps, and the one command. |
| `lab.mjs` | A Chrome that stays up, for trying a staging by hand: `node scripts/trailer/lab.mjs start`, then `run file.mjs`, then `stop`. |

`SMALL=1 TRAILER_RAW=/tmp/small node scripts/trailer/capture.mjs hunt` records at 960 x 540 for a quick look, and
`PREVIEW=1 TRAILER_RAW=/tmp/small TRAILER_OUT=/tmp/prev node scripts/trailer/cut.mjs` cuts small quick trailers from
that (serve the game on 5195 first).

## When the game changes

A shot that cannot be staged fails by name and the rest carry on; `cut.mjs` then stops, saying which shot is
short. The usual causes: the start flow changed (`begin()` in `lib.mjs`), a test handle was renamed (`shots.mjs`),
a story card is in the way (`clear()` answers whatever is up), or the audio engine's graph changed (`audio.mjs`
knows its gains by the order they are made in, and says so if that order is not what it expects).

Things about the game the shots have to work round, which would be worth knowing if they change:

- A figure is about 0.14 high and a Gaunt about 0.2 (it was 0.33), so a camera works at arm's length. The torch
  holds them 0.6 off: four of their lengths.
- After `testRun` the next drawn frame is a long one. The Gaunts back out of a light by the length of the frame,
  which throws them back to the trees, and the weather will not take a long frame at all: the night shots and the
  storms run frame by frame (`page.run`).
- A torch burns 50 s and a night is 130 s, but the hour is still pinned with `testNight` every frame so the light
  does not change under a take.
- The Gaunts shift about while they watch, and stand on steep ground: `duskAshore` reads the land's height on a
  grid by day and gives each the height where it stands at the moment of the take. Only one of the five on the
  landing beach has trees and sky behind it instead of a hillside: `eyes` asks for the fourth by number.
- The landing is on a jetty; the torch is held on the open sand beside it (`ring`), where there is room for them to
  stand round and the sea is a few strides off (toward -x). Both are this world's first site: another site, another beach.
- `focus()` is where the player stands, with a radius of 2.5, not the town: a shot that wants the town measures it
  from its decks (`d.areas`).
- A berth is marked yellow from the moment its platform is ordered until it lands. The time-lapse (`grow`) keeps two
  on their way at a time and orders nothing in its last four seconds, so every order lands and none is left marked.
- A visitor makes up their mind on a `setTimeout`: `answer()` in `stage.mjs` fires it at once (`__vt.fire()`).
- The game hangs a yellow diamond over whatever the hand would take; the night shots pick the beach's shells up first.
- The hand before the eyes has a swimmer's stroke (`stroke` in `rig.ts`) but the game never plays it: under water
  the hand is the same open one as on the quay, whatever the swimmer does.
- A bare deck under tow is a blank white slab: `tow` keeps the tug in front of it.
- Debug ports: Chrome is driven on 9700 and up (shots), 9770 to 9772 (sound) and 9790 (the lab).
