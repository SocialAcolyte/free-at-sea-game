# The trailer

Everything in `media/` is made by these scripts from the game itself: nothing is mocked up, no footage is
edited by hand, and there is no sound file anywhere.

```
sh scripts/trailer/make.sh            # everything: about fifteen minutes
sh scripts/trailer/make.sh dusk pod   # only those shots again, then the sound and the cut
node scripts/trailer/cut.mjs          # only the cut again, after changing edit.mjs
node site/_tools/build.mjs --no-game  # then put the new film and stills into the site
```

Until `package.json` has a script for it, that is the command. Needs Google Chrome and ffmpeg
(`CHROME=` and `FFMPEG=` say where, if they are not in the usual places on a Mac).

## What it does

1. **Builds a copy of the game** into `media/raw/game` and serves it on port 5195 (`vite build`, `vite preview`).
   A built copy, because the dev server reloads the page whenever a source file is saved.
2. **`capture.mjs`** opens it in headless Chrome and, for each shot in `shots.mjs`, starts a real game through the
   real menus, stages the moment with the handles the game exposes for its own tests (`window.__game()`:
   `testSwim`, `testShark`, `testPod`, `testAshore`, `testNight`, `testOrder`, `testBuildAt`, `setWeather`,
   `testEnding` and so on), and records it.
   - **Time is stepped, not watched.** Before the game loads, `lib.mjs` replaces `requestAnimationFrame`,
     `performance.now`, `Date.now` and the timers with a clock it holds. Each recorded frame advances the game by
     exactly 1/30 s (two steps of 1/60 s) and is then screenshotted, so the footage is smooth however slowly the
     machine draws it. CSS animations are stepped the same way. The `grow` shot runs eight game-frames to each
     kept frame: a time-lapse.
   - **Two kinds of shot.** `card`, `vault`, `pearl`, `shark`, `grow`, `closing` and `title` are the player's own
     view with the interface up, driven by the keys a player presses. The others hide the interface with a style
     sheet and look at the same running game through a free camera: `page.cam()` wraps the game's own camera
     (`game.camera.update`) and moves the three.js camera after it. Nothing else about the game is changed.
   - The picture is 1280 x 720 CSS pixels at 1.5 device pixels each: a 1920 x 1080 frame with the interface large
     enough to read. Frames go to `media/raw/<shot>/00000.jpg` (git-ignored, about 600 MB; delete it when done).
3. **`audio.mjs`** records the sound. The game's audio engine (`src/game/audio.ts`, `window.__audio`) is started
   in a page and played live against the cut: its tune and sea run for the length of the trailer, and each cue
   in `edit.mjs` calls one of the engine's own methods (`plunge`, `fin`, `dolphin`, `eerie`, `tow`, `setRain`,
   `setNight`, `win` ...) at the second its picture is on screen. The page's `AudioContext` is wrapped so that
   whatever reaches the speakers also reaches a `MediaRecorder`. The tune is composed at random by the engine,
   so every recording is a different performance.
4. **`cut.mjs`** cuts `edit.mjs` with ffmpeg: straight cuts, a fade up at the head and down at the tail, the sound
   levelled to -16 LUFS. No titles are added: every word on screen is the game's own.

## Files

| | |
|-|-|
| `edit.mjs` | The cut: which seconds of which shot, in order; the sound cues; the loop; which frames are the stills. Change the film here. |
| `shots.mjs` | How each shot is staged and where the camera goes. |
| `lib.mjs` | Chrome over the DevTools protocol, the stepped clock, the free camera, `record()`. |
| `capture.mjs`, `audio.mjs`, `cut.mjs`, `make.sh` | The steps, and the one command. |

`SMALL=1 node scripts/trailer/capture.mjs dusk` records at 960 x 540 for a quick look (serve the game on 5195 first).

## When the game changes

A shot that cannot be staged fails by name and the rest carry on; `cut.mjs` then stops, saying which shot is
short. The usual causes: the start flow changed (`begin()` in `lib.mjs`), a test handle was renamed
(`shots.mjs`), or a story card is in the way (`clear()` answers whatever is up).
