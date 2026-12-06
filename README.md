# Free at Sea

[![CI](https://github.com/SocialAcolyte/free-at-sea-game/actions/workflows/ci.yml/badge.svg)](https://github.com/SocialAcolyte/free-at-sea-game/actions/workflows/ci.yml)
[![Licence: GPL-3.0](https://img.shields.io/badge/licence-GPL--3.0-blue.svg)](LICENSE)

**[Play it in the browser](https://socialacolyte.github.io/free-at-sea/)** · [The site](https://socialacolyte.github.io/free-at-sea-game/), with the trailer and a download

A seasteading game in the browser. One person on a length of quay off a tropical island gathers what the sea and
the shore give up, builds a floating town deck by deck, and is found. After that, anybody can be a Mayor: found a
town on the water you choose, run its power, food, harbour and taxes, and grow it into a country.

Built with [Vite](https://vite.dev), TypeScript and [three.js](https://threejs.org). No server: saves are in the
browser.

> `src/lab/` holds the sea, the sky, the hex pontoons and their shaders. It began as an inspiration piece and is now
> part of this game.

## Run it

Node 22 or newer.

```sh
npm install
npm run dev        # http://localhost:5190
```

| Command                | What it does                                                                  |
| ---------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`          | The game, with hot reload, on port 5190                                       |
| `npm run build`        | Type check, then a production bundle in `dist/`                               |
| `npm run preview`      | Serves `dist/`                                                                |
| `npm run typecheck`    | `tsc --noEmit`                                                                |
| `npm run lint`         | ESLint (`lint:strict` fails on warnings too)                                  |
| `npm run format:check` | Prettier over the tooling, tests and docs (`format` writes)                   |
| `npm test`             | Unit tests (Vitest): the pure logic, in about three seconds                   |
| `npm run test:play`    | The browser suite: the game played in headless Chrome, in about seven minutes |
| `npm run perf`         | The performance probe; baseline in [`docs/perf.md`](docs/perf.md)             |
| `npm run check`        | All of the above except `perf`, in order                                      |

`gallery.html` (http://localhost:5190/gallery.html) is a viewer for the game's models, for whoever is drawing them.

## Play it

The start screen asks who you are.

- **Colonist.** The story. You begin with three lives, ten credits, a quay, one bare deck and a tug, off an island
  nobody sleeps on. `W A S D` walks and swims, drag looks, `F` fishes or takes what is in reach, `J` vaults the
  rail, `C` dives, `Space` surfaces, `E` uses whatever is nearest (a ladder, the tug), `R` eats, `T` stows the bag,
  `B` opens it. At the helm, stopped, `X` takes the tug's crane: `A D` swing it, `W S` reach, `Space` drops the
  hook on what is under it. A shark is struck with `Space` when the ring at the middle of the view meets its mark.
  The tech tree's Boat branch adds a sailboat, a skiff, a speedboat, a jet ski, a mini-sub and a seaplane; beside
  the quay (anywhere on the surface in Creative) `Y` or a click on a name over the instruments changes boat. The
  sailboat sails on the wind (`A D` the tiller, `S` spills the wind); the sub dives with `C`, comes up with `Space`
  and takes what is in front of its claw with `F`; the seaplane, flat out with `Space` held, takes off, climbs on
  `Space`, dives on `C` and comes down only on water. In the heart of a storm the seas are huge and a fast boat
  flies off their crests; turned hard at speed in a big sea, or landed badly, a boat capsizes, and `E` beside it
  rights it. `Enter` puts down a chest wherever you stand (a deck, land, a village, lashed on a boat) and, beside one,
  fills it from the bag or empties it back. Away from the quay a boat changed for
  another is left lying beside it, so several can be out at once; swim to one and `E` climbs aboard.
  Eyes, Above and Below in the corner pick the view; it lifts above by itself at full speed (Shift) in a boat and
  comes back to your own eyes in the water. In Creative everything is learned and fitted from the start and nothing
  kills you. The sea goes on as far as you sail: its weather is the region's, and villages lie further out.
  The Supplier is paid in what you gather. Be off the island by dark. Level 100 with a large base ends it, and the
  town can be carried on as its Mayor.
- **Mayor.** Pick a place, a climate, a government and a difficulty, then a site on the survey. Open the Supplier,
  pick a platform and tap a berth; pick a build and tap a deck. A build tapped straight onto an open berth orders its
  platform too, and stands on it as it moors. Builds go up to level 5: houses, schools, clinics, halls, masts and
  lighthouses gain a storey a level after the third. Upper decks stack four high, and one can be built out sideways
  from a deck in the air, over open water; decks side by side at one height are walked across. A Lower Deck is a
  room of glass hung under a deck, down in the water: `E` at its hatch goes down, and builds go in it from Below.
- **Building by hand.** A bar of nine parts stands along the foot of the view while you are on foot or in the water,
  each drawn as the part itself: a number key, the wheel or a tap takes one in hand, and it is shown where it will
  go. A click sets it down (on a deck, on another part, over open water, on the seabed, on the land); held, a row.
  The right button takes one away and the middle one copies the part looked at into the bar. `;` is its next style,
  `,` `.` its paint, `/` turns it, `'` makes it walked through; `Backspace` opens the picker, every part there is as
  pictures, to fill the bar from. Outside Creative a part costs what it is made of, and its place in the bar counts
  how many can be made. A space shut off from the sea is dry however deep: swim in by its door. What is built is
  weighed against the sea it pushes aside, and the sum shown in the picker.
- **Rubbish.** Bottles, bags, polystyrene and lost net drift in patches. Sail or swim through them and they are
  out of the sea for good; what has been cleared is counted by weight. Readouts along the top explain themselves when
  pointed at. Town Hall has the taxes and laws, Sea the anchors and weather, Fleet the tugs and the yard's orders,
  Bases the other towns and the lanes between them. Below takes the view under the water.

`?` in the game lists every control. On a phone, held sideways, the left stick walks or steers, the right stick
looks about, and the words over it are what the keys would do.

## Play together

Everybody on the same Wi-Fi can be on the water at once. On one machine:

```sh
npm run lan        # builds, then serves the game and a relay on port 5196
```

It prints the address to open on the other machines (`http://<this machine>:5196`). The start screen lists the
worlds saved in this browser (each its own sea; New world makes another), the characters to play as, and who else is
on the network, with the name they will see over you. Each player starts their own game; the others' boats, swimmers and towns appear where they are, with their names over them. Only where people
are is shared: each world, its bag and its town stay its own. Near another player, `O` (or the words under the news)
challenges them to a race: a course of buoys is laid on open water ahead of you, both count down to one start, and
the first round the buoys and over the finish line wins. `O` says yes to a challenge, `I` no. Served any other way (`npm run dev`, a static host)
the game is single-player and does not try to connect.

## Test it

```sh
npm test                          # unit tests
npm run test:play                 # every browser scenario
npm run test:play -- --list       # their names and what each checks
npm run test:play -- colonist     # those with "colonist" in the name
npm run test:play -- mayor/pay ending
npm run test:play -- --headed swim   # watch one
npm run test:play -- --build      # build first and test that: use this while the source is being edited
```

The browser suite starts its own Vite server on port 5194 (so a dev server on 5190 is left alone, and with hot
reload off, so that saving a file does not reload the page being played), launches Chrome
headless, and plays: it founds towns through the menus, orders platforms, builds, runs shifts, swims, dives, is
bitten, reloads the page and continues. A scenario fails on a failed assertion, on running out of time, or on any
error on the page's console. For each failure a screenshot, the game's `debug()` and the console are written to
`test-results/`. Chrome is looked for in the usual places; set `CHROME_PATH` if yours is elsewhere. Other options
are at the top of `scripts/play/run.mjs`.

[`CONTRIBUTING.md`](CONTRIBUTING.md) says where a new test goes and how to write one.

## Layout

```
index.html, src/main.ts        The page and its wiring: the start screen, the frame loop, keys and pointer
src/style.css                  All of the page's styling
src/ui/                        The interface, a file to a part: readouts and cards (hud), the Supplier's list,
                               the corner's panels, the sheets (menu, map, tech tree, journal), the tour
src/game/game.ts               The simulation: one town in play, everything that happens in it
src/game/                      What game.ts is made of (see below)
src/lab/                       The sea, sky and pontoons: part of this game (see the note above)
gallery.html, src/gallery.ts   A viewer for the models
tests/unit/                    Unit tests, a file to a module
scripts/play/                  The browser suite: lib/ (Chrome, the server, the game driver) and scenarios/
scripts/perf/                  The performance probe
docs/                          architecture.md, perf.md
```

In `src/game/`, the modules that are plain arithmetic and data, and have unit tests:

| Module                             | What it is                                                                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `world.ts`                         | The tables: climates, difficulties, builds and their costs, ranks, governments, laws, every constant; the day's light; survey sites |
| `economy.ts`                       | What one shift makes of a town (`flowOf`): power, food, ore, goods, shipping; what each deck pays; every label's numbers            |
| `areas.ts`                         | What a deck gets from where it stands: neighbours, power reach, fouled water, the harbour's berths                                  |
| `lanes.ts`                         | Routes across the water round the decks, on the hex grid                                                                            |
| `helm.ts`                          | The tug under the player's hand: throttle, rudder, bumps, the tow line                                                              |
| `story.ts`, `incidents.ts`         | The Mayor's story beats and the visitors who want something                                                                         |
| `saga.ts`                          | The Colonist's story: items, what builds cost in them, levels, what a level brings, the cards, the ending                           |
| `people.ts`, `lore.ts`, `faces.ts` | Residents' bios, sayings and favours; things to find and read; faces and names                                                      |
| `tech.ts`, `living.ts`             | What a colonist can learn to make, and what they have learned, hold and wear                                                        |
| `survive.ts`                       | The body's limits, the bag, bills in materials, the legend kept of a finished run                                                   |
| `bases.ts`                         | The saved world: every base, the lanes, loading and migrating saves                                                                 |
| `harvest.ts`                       | Where everything to gather lies (tested through a stand-in scene)                                                                   |

And the ones that draw, which only the browser suite exercises: `raft.ts` (the decks, berths and platforms on the
water), `models.ts` and `shapes.ts` (every build's geometry), `structures.ts`, `props.ts`, `gear.ts`, `rig.ts` and
`body.ts` (things and people), `seabed.ts`, `scenery.ts` and `flora.ts` (the bottom, the land and what grows on
it), `creatures.ts` and `lurkers.ts` (what lives in the sea and on the island), `boat.ts`, `outposts.ts`,
`survey.ts`, `follow.ts` (the camera) and `audio.ts`.

[`docs/architecture.md`](docs/architecture.md) describes how they fit together.

## Address parameters

| Parameter        | What it does                                                                       |
| ---------------- | ---------------------------------------------------------------------------------- |
| `?slot=name`     | A separate save, named. Tests use one each so that they never touch a real game    |
| `?fast=10`       | Tugs move that many times faster, so a platform is moored in seconds               |
| `?events=1`      | Visitors and disasters begin almost at once (6 s and 25 s in, not 90 s and 200 s)  |
| `?survey=1`      | A new world is founded on the old survey: the first six sites that fit             |
| `?t=0.7`         | The time of day a new town opens at, 0 dawn to 1 the next dawn (0.74 is night)     |
| `?weather=storm` | A new town opens in a storm                                                        |
| `?fake`          | Stand-in data for the map, the tech tree and the kit, for working on the interface |

They combine: `http://localhost:5190/?slot=try&fast=10&events=1`.

## Test handles

The running game is `window.__game()` (null on the start screen). From the browser's console:

```js
const g = __game();
g.debug(); // everything, as a plain object
g.testCredits(5000); // and so on
```

`debug()` returns, among other things: `play` ("mayor", "colonist" or "survival"), `credits`, `residents`, `rank`,
`time`; `areas` (every moored deck: its index `i`, `use`, `level`, neighbours, power line, notes); `flow` (the
economy's last shift, as `economy.ts` returns it); `pressures` (what weighs on mood); `taxes`; `orders`, `fleet`,
`tugs`, `berths`; `drift` and `anchoring`; `bases` and `lanes`; `layers` (upper decks); `sunk` and `seabedBuilds`;
`stock`, `oil`, `larder`; `harbour`; `story` (chapter, beats seen, choices, the card that is up); `camera`; and for a
colonist `me`, `swimmer` (in the water or ashore, depth, the way out, what is in reach), `body` (lives, breath,
hunger, bag, store, experience, level, kit, firsts), `harvest`, `shark`, `pod`, `shore` and `saga`.

The handles that jump the game to a state:

| Handle                                                               | What it does                                                                                                        |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `testOrder(kind?)`                                                   | Orders a platform ("flotation", "street", "dock") for the first open berth; returns its index or -1                 |
| `testBuildAt(i, use)`, `testBuild(use)`                              | Fits a moored deck out (or strips it with "bare"); the first bare deck                                              |
| `testUpper(i?)`                                                      | Stands an upper deck over a deck; returns its index or -1 if refused                                                |
| `testShift()`                                                        | Runs a shift (a payday) now                                                                                         |
| `testCollect(i?)`, `testCast()`                                      | Collects a producer's stock (or everything); casts a net off the quay                                               |
| `testCredits(n)`, `testRank(n)`                                      | Adds credits; raises the rank                                                                                       |
| `testBeat(id?)`, `testAnswer(n)`                                     | Brings a story beat on; answers the card that is up                                                                 |
| `testDrift(dx, dz)`, `testSeabed(kind, x, z)`                        | Moves the town over the water; drops a seabed build                                                                 |
| `testScreen(i)`, `testPoint(x, z)`                                   | Where a deck, or a point of the world's water, is on screen                                                         |
| `testExtents()`                                                      | How tall each build stands at each level                                                                            |
| `testSwim(on, depth?)`, `testAshore(x?, z?)`, `testFind(item, lies)` | Into the water, onto the land, or beside the nearest find of a kind                                                 |
| `testShark()`, `testPod()`                                           | The nearest shark comes; the dolphins come                                                                          |
| `testShallows(over?)`                                                | Into the water over the nearest seagrass meadow, `over` units above it; null where the place has none               |
| `testVessel(id)`                                                     | Puts the colonist's boat out as "tug", "dinghy", "skiff" or "sub", wherever the tug lies, aboard it                 |
| `testGive(item, n, stowed?)`, `testBody({ lives, hunger, breath })`  | Things into the bag or the store; the body's numbers set                                                            |
| `testXp(n)`, `testLevel(n)`                                          | Experience added; set to what a level takes                                                                         |
| `testNight(at)`                                                      | The clock put to a point of the day (0.6 dusk, 0.72 night, 0.93 dawn: a colonist's dusk lasts 50 s and night 130 s) |
| `testRun(seconds, step?)`                                            | Runs the game on, in steps no longer than a frame may be (0.1 s)                                                    |
| `testOpening()`, `testEnding()`                                      | The opening cards skipped; the ending brought on whatever the base                                                  |
| `testDrive(ix, iy)`                                                  | Holds the wheel and throttle at a setting; `null` lets go                                                           |
| `hurryCall()`                                                        | Brings a friend's call on now                                                                                       |
| `testSettle(n)`, `testCount(what, by?)`                              | So many people live in a colonist's town (as far as there is room); something counted toward a standing goal        |

Newer handles (`testClock`, `testFire`, `testGo`, `testPlaces`, `testRun`, `testTech`, `testWarmth`) are documented
where they are defined, at the foot of `src/game/game.ts`. `window.__audio`, `__creatures`, `__ui`, `__sheet` and
`__shop` are the page's other parts, for the same purpose.

## Saves

Everything is in the browser's `localStorage`:

| Key                                            | What it holds                                                                                                                                                                                                                    |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `free-at-sea:save:12<slot>`                    | The world: the climate, place and difficulty; what every base shares (credits, day, rank, story, how it is played); every base's own town; the lanes; the colonist's body and bag; what has been gathered and when it comes back |
| `free-at-sea:save:11<slot>`, `…:save:10<slot>` | Older saves. 11 is the same world from before swimming. 10 is one town from before there were bases: it is loaded as a world of one. Read only when there is nothing newer                                                       |
| `free-at-sea:legend:1`                         | A finished Colonist's run (name, days, people, one sentence): every later Mayor's first card is about them                                                                                                                       |
| `free-at-sea:prefs:1`                          | What was last chosen on the start screen, sound, quality, whether the tour has been seen                                                                                                                                         |

The game saves when the page is left (`pagehide`), when Quit is pressed, and when the view goes from one base to
another. Continue on the start screen is offered when a world with at least one played base is found. Starting a
new world, or losing a Colonist's last life, clears the save. `src/game/bases.ts` has the shapes (`WorldSave`,
`Shared`, `BaseRecord`) and the loading; `Save` in `src/game/game.ts` is one base's town.

## Branches and releases

| Branch     | What it is                                                                            |
| ---------- | ------------------------------------------------------------------------------------- |
| `main`     | What is live. Every change to it is built and published to the play link by an Action |
| `develop`  | Work in progress, where pull requests land first                                      |
| `feat/...` | One feature, branched from `develop`                                                  |
| `fix/...`  | One fix, branched from `develop` (or from `main` if it cannot wait)                   |

A release is a pull request from `develop` into `main`, then a tag (`v0.3.0`): the tag builds a zip of the game and
writes the release notes from what was merged.

## The site

`site/` is the landing page. `node site/_tools/build.mjs` builds the game, the download and the media into it (it
needs ffmpeg and Chrome, so it is run by hand, not by an Action); what it makes is then pushed to the `gh-pages`
branch, which GitHub Pages serves.

## Licence

[GPL-3.0](LICENSE). The game uses [three.js](https://threejs.org) (MIT) and the Anton typeface (SIL Open Font
Licence).
