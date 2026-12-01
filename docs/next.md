# Next: the work to carry on

The owner is travelling and mostly offline. Work through this alone and make sensible calls, noting them in commit
messages. Commit as each item is done, ending messages with
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, and push to `main` often. Keep this source repo private.

Read `README.md` (controls, test handles, layout) and `CONTRIBUTING.md` first.

- `src/game/game.ts` (about 6,900 lines) is the simulation.
- The colonist's boat runs each frame in the `if (tug) {` branch (search `const vessel = VESSELS[me.vessel]`).
- Wave height is set in `under(look)` (search `stormFury`).
- Test handles are on `window.__game()`; `debug()` gives the game's state.
- Browser scenarios are in `scripts/play/scenarios/*.mjs`. Run them with `npm run test:play -- --build <name filter>`
  (headless Chrome, port 5194).
- Run the unit tests with `npx vitest run`.
- Lint with `npx eslint .`. It already has about 104 warnings; don't add more.

Already done in commit 56a33f7, untested beyond typechecking:

- deck height matching (`raft.deckLift`), which fixes sinking through or floating over platforms
- a lighter render profile for phones
- driving the boat while viewing Below
- storm fury scaling the seas
- boat airtime physics

## The owner's asks, in order

1. **Fix the `airtime` scenario** (in `scripts/play/scenarios/30-colonist.mjs`). The storm's heart gave only about
   1.9× the sea of its edge, where the test expects more than 2.5×. Possible causes:
   - `calm` eases toward its target at only 0.01 a frame.
   - `testRun` may not run `under()`.
   - `testStorm` sets `stormForce`, which skips the `open` factor.

   Then make sure a fast boat, flat out in a storm's heart, gets flights of 0.5 s or more. Tune `AIR_PULL`, the
   boats' power or the storm multiplier (`2 + 4 * fury`) to get there. The airtime state lives on `tug.y`, `vy`,
   `sea` and `air`; the boat is drawn at `sink(depth - flying)`, and the eye follows with
   `Math.max(heightAt, tug.y)`.
2. **Vehicle selector, especially in Creative.** The owner wants these vehicles:
   - the tug, which stays the main one
   - a sailboat (`dinghy`)
   - a speedboat (new; it can be the `skiff` or sit beside it)
   - a jet ski (new)
   - the submarine (`sub`)
   - a seaplane (new): throttle up, lift off above a take-off speed, Space/C to climb and dive, and land on water.
     Keep it arcade-simple.

   Where things live:
   - the list of vessels: `VESSELS` in `src/game/helm.ts`
   - the models: `createBoat` in `src/game/boat.ts`
   - the unlocks: `src/game/tech.ts`
   - the eye position for each vessel: the table in game.ts (search `dinghy: [-0.16, 0.3]`)

   Add a picker you can see; Y already cycles through them (`changeBoat`/`nextVessel`). Creative unlocks every
   vehicle.
3. **Capsize.** A hard turn at speed in a big sea, or a bad landing off a jump, rolls the boat. Make it fun rather
   than punishing:
   - the boat lies hull-up for a moment and the player is in the water
   - a key rights it, or it rights itself after a few seconds
   - no death of any kind in Creative
4. **Chests anywhere.** The player can put down a chest on any surface: a deck, a boat, a building, land or a
   village.
   - It holds items from the bag or store, and E opens it.
   - It is saved in the world save (`src/game/bases.ts` `WorldSave`).
   - A chest on a boat rides with the boat.
5. **Phone.**
   - In `src/ui/touch.ts` and `touch.css`: a Minecraft-style left move stick and right look stick, plus jump, use,
     take and view buttons.
   - A portrait overlay asking to turn the phone sideways. Try `screen.orientation.lock("landscape")` after the
     first tap.
   - Fix the start screen, the lobby, name entry and joining on phones (`src/ui/lobby.ts`, `index.html`,
     `src/style.css`).

   The owner says the phone is "completely broken and laggy". Test at 844×390 and 390×844 with touch emulation, and
   keep the frame time low.
6. **Races with friends.** `src/game/race.ts` and `tests/unit/race.test.ts` were started by a helper that was stopped
   part-way, and that helper also changed `src/game/net.ts` (`post`/`on("message")` over `scripts/net/serve.mjs`).
   Check them and finish them.
   - A player challenges a nearby player.
   - A course of buoys goes down, there is a countdown, and the first one round wins.
   - Wire it into game.ts and add a scenario.
7. **Testing, after each item:**
   - Run the relevant scenarios, then the full suite (`npm run test:play -- --build`) and `npx vitest run`.
   - Fix whatever breaks.
   - Check the visuals with the runner's screenshots in `test-results/`.
8. **Then host it free and email the owner.**
   1. Run `npm run build` and publish `dist/` to a free static host. In order of preference:
      - a Vercel connector, if you have one
      - Netlify or Cloudflare Pages
      - a separate public GitHub repo holding only the built `dist/` (not the source), with GitHub Pages on
   2. Set Vite's `base` to match the host's path.
   3. Email chood@sfrent.net with the Gmail connector, subject "Free at Sea is up". Include:
      - the play link
      - the repo link
      - a plain list of what changed
      - what did not get done or does not pass
      - that LAN multiplayer needs `npm run lan` and won't work on the static host

      If there is no email connector, push the same text as `HANDOFF.md`.

## The owner's design rules

- No stat cards, KPI tiles, boxed card panels, status-dot badges, pill buttons or monospace fonts.
- On-screen copy is labels only: no taglines, no exclamation marks, no emoji.
- No filter effects on art.
