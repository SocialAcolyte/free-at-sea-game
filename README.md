# Free at Sea

[![CI](https://github.com/SocialAcolyte/free-at-sea-game/actions/workflows/ci.yml/badge.svg)](https://github.com/SocialAcolyte/free-at-sea-game/actions/workflows/ci.yml)
[![Licence: GPL-3.0](https://img.shields.io/badge/licence-GPL--3.0-blue.svg)](LICENSE)

**[Play it in the browser](https://socialacolyte.github.io/free-at-sea/)** · [The site](https://socialacolyte.github.io/free-at-sea-game/), with the trailer and a download

A seasteading game in the browser. One person on a small raft gathers what the sea and the shore give up, builds
a floating base part by part from a kit of pontoons, decks, walls, roofs and machines, and uses it to reach further
and find what is out there. Out on the water are villages with things to be done, fifteen seas to find, and the sea's old legends.

Built with [Vite](https://vite.dev), TypeScript and [three.js](https://threejs.org). No server: saves are in the
browser.

> `src/lab/` holds the sea, the sky and their shaders. It began as an inspiration piece and is now part of this game.

> **The free builder.** The base is built only with the kit (`src/game/blocks.ts`, `kit.ts`). The hex decks, their 22
> builds and upgrade levels and the Supplier have left this game for a separate isometric town builder, kept at the git
> tag `town-builder-seed`, and their code is gone from here. What is still to come (the new parts, machine marks to
> buy) is in [`docs/pivot-plan.md`](docs/pivot-plan.md).

## Run it

Node 22 or newer.

```sh
npm install
npm run dev        # http://localhost:5190
```

| Command                | What it does                                                      |
| ---------------------- | ----------------------------------------------------------------- |
| `npm run dev`          | The game, with hot reload, on port 5190                           |
| `npm run build`        | Type check, then a production bundle in `dist/`                   |
| `npm run preview`      | Serves `dist/`                                                    |
| `npm run lan`          | Builds, then serves the game and a relay for play over Wi-Fi      |
| `npm run typecheck`    | `tsc --noEmit`                                                    |
| `npm run lint`         | ESLint (`lint:strict` fails on warnings too)                      |
| `npm run format:check` | Prettier over the tooling, tests and docs (`format` writes)       |
| `npm test`             | Unit tests (Vitest): the pure logic, in about five seconds        |
| `npm run test:play`    | The browser suite: the game played in headless Chrome             |
| `npm run perf`         | The performance probe; baseline in [`docs/perf.md`](docs/perf.md) |
| `npm run check`        | All of the above but `lan` and `perf`, in order                   |

`gallery.html` (http://localhost:5190/gallery.html) is a viewer for the game's models, for whoever is drawing them.

## Play it

The start screen offers **Lake**, **New World**, and **Continue** once a world is saved.

- **Lake** is practice: calm fresh water with no sea animals in it, everything free and nothing that can kill, prompts
  of its own (laying a deck out over the starter raft's open side among them), goals for the kit (decks out from the
  raft, a room walled and decked over, a machine, the buoys), and nothing saved. A new player is offered it first.
- **New World** asks for your look and a name, then the world: the sea to begin in (one of the eight natural seas;
  the six mythical ones are found, not chosen) and how hard, Easy, Medium or Hard, with Creative as a switch beside
  them (everything free, everything learned, nothing kills). Start shows a survey of six sites; Establish founds the
  first base on the one picked. Under them is the **Seed** (on a phone, behind the `⋯` card): the seas are laid out
  across the world from it, the same seed the same world every time, and left empty a seed is made at random (the map
  shows it). **One sea** makes the whole world the sea chosen, again and again. A world saved before there were seeds
  keeps the fixed layout it was made on.

There is one game. You begin on a starter raft built of the kit (5×4 pontoons decked over, railed on three sides, with
a bunk, a panel, a tank, a lamp, the workbench, a fuel tank, a cleat and a crane on it), with a solar-electric skiff
and three lives. There is no money: every part is made of what is gathered (driftwood, scrap, stone, kelp, shells,
ore and pearls), and a village trades its wares for things.

**On foot and in the water.** `W A S D` walk and swim, a drag (or the mouse, once the view holds it) looks, `Shift`
runs. `Space` goes up and `C` dives. `E` uses what is nearest (board, climb, call your boat), `F` takes or works what
the hand is on, or fishes, `J` jumps and vaults the rail, `Q` changes the tool in hand, `R` eats, `T` stows the bag at
the harbour. `L` lights the torch, `V` lays or feeds a fire ashore, `Z` sleeps at the bunk from late afternoon. `K`
makes things: at the workbench what has been learned, at the fuel still a batch of bio-fuel, at a drone dock a drone.
`Enter` puts down a chest where you stand, and beside one fills it from the bag or empties it back. A shark is struck
with `Space` (or a click) when the ring at the middle of the view meets its mark. `H` holds a dolphin, `G` feeds one.

**At the helm.** `W S` ahead and astern, `A D` the rudder, `Shift` full ahead. Boats burn what they run on: the skiff
its battery, which the sun charges; the others a tank of oil or bio-fuel. `G` fills the tank at the raft's fuel tank or from a
jerrycan (on foot at the raft's fuel tank, `G` fills a can; a village's pump trades oil for things), and `H`, low on fuel and
away from home, whistles for a tow. Beside the raft (anywhere in Creative) `Y`, or a click on a name over the
instruments, changes boat: the tug (it pushes the base when nothing holds it; stopped, `X` takes its crane and
`Space` drops its hook), a sailboat, a speedboat, a
jet ski, a mini-sub (`C` down, `Space` up, `F` the claw), two hovercraft (a sporty one and the SR.N6 ferry) that
slide through their turns on the skirt and run up a beach, and the aircraft of the tech tree's Air branch: a
seaplane and four Berievs (the MBR-2 flying boat, the Be-12 Chayka amphibian, the Be-200 water bomber, which skims to
fill her tanks and lets the water go with `F`, and the Lun ekranoplan, held to her cushion of air a few metres over
the sea) that lift off at speed and climb and dive on `Space` and `C`; and two airships (a modern blimp and the Soviet
SSSR-V6) that rise and sink on `Space` and `C` at any speed, and drift with the wind. In the air the aeroplanes fly
free: `Space` and `C` pitch them, `A` and `D` bank them, let go they ease back to level, and a quick double tap loops
(with some 100 m below) or rolls them right round. Each goes up to her real ceiling (the Be-12 and Be-200 to 8,000 m)
and the haze thins and the sky darkens on the way; aloft no hull rides the swell, and flown low and fast they still
furrow the sea and tear spray off it. Hovercraft run up beaches and over low land, and a hull put at a shore glances
along it. The view pulls back with speed and banks into a turn, and the hulls throw spray. The skiff is yours from the start; the others are learned. Turned
hard at speed in a big sea, or landed badly, a boat capsizes, and `E` beside it rights it.

**Cargo by air.** At the raft, at the helm of anything with a hold (the Berievs, the airships, the SR.N6), `T` takes on
crates for a village the base has word of (another each day), paid for the distance; flown there and set down low
beside it, `T` hands them over.

**The telescope.** Learned at the workbench. Held to the eye with `` ` `` (or the right mouse button), it narrows the
view 4× to 16× (8× to start; `=` and `-`, or the wheel); the line under it names what is at the middle of the round
and how far off it is: boats, villages, bases, the land, the legends, and animals, which it enters in the field guide.

**Building.** Everything the base is, is built with the kit, the way ARK places pieces: a deck or a pontoon set down
where nothing is near begins a structure of its own, where it is and turned the way you look; every other part snaps
to the parts already placed, square to their structure. A bar of nine parts stands along the foot of the view, each
drawn as the part itself: `1` to `9`, the wheel, `[` `]` or a tap takes one in hand, and it is shown where it will go.
A click sets it down (on a deck, on another part, over open water, on the land); held, a row. The right button (or `Shift` click) takes one away and the
middle button (or `Alt` click) copies the part looked at into the bar. `;` is its next style, `,` `.` its paint, `/`
turns it, `'` makes it walked through, `0` empties the hand, `Cmd Z` undoes. `Backspace` opens the picker: every part
as pictures, and the seabed builds, to fill the bar from. Outside Creative a part costs what it is made of, and taken
down gives most of it back. Under the water a click marks the part instead, and the builder drones build it: from Hamlet on (from
the start in Creative) drones are made with `K` at the cradle on the starter raft or beside a Drone dock,
and now and then a squid wrecks one, which can be brought up as scrap. From Above a tap builds what is in hand. The
machines (panels, turbines, batteries, desalinators, beds, lines, drone docks) will be upgraded where they stand, in
marks that never change what they take up: the rules are in `machines.ts`, the upgrading is coming.

**Getting on.** The base's one measure is its size: cells of deck built with the kit and machines at work, as one
number beside a sign at the top of the view. It only measures: nothing waits for it. Renown is the one number that only goes up: a mission done, a first build, a mark of size passed,
a sea or a village found, a legend sighted, a page read, a field guide entry, a night lived through. The villages out
on the water (a fishing village, a trading post, a boatyard, a salt works, pearl divers, a lighthouse, a research
station) are lived in: their people have names, faces and trades, and talk to whoever comes up to them. Each village
has a chain of missions that ends by sending you on to the next, and a notice board of small jobs; castaways ask to
come aboard while a bunk is free, and once the base is an Outpost or the first day is out those living on it have
missions of their own.

**The seas.** The world is one atlas of seas, each with its own land, light, weather and life, blended across their
borders: the Coral Isles, Blue Water, the Fire Islands, the Mangrove Coast, the Kelp Coast, the High Seas, the Stone
Forest (limestone towers as in Ha Long Bay, with an arch to steer through and a lagoon inside a ring of cliff) and the
Ice Field; the Lake; and six mythical seas to find: the Glowing Sea, the Floating Isles, the Ship Graveyard, the
Maelstrom, the Drowned City and the Ice Cathedral. At sea there are legends to meet: a kraken, a sea serpent, the
island fish, selkies, the Flying Dutchman and St Elmo's fire. Rubbish drifts in patches; sail or swim through it and
it is out of the sea for good.

**Lists and views.** `B` the bag, `M` the map, `Tab` the tech tree, `U` the journal, `P` the menu, `\` a picture of
the scene alone; `1 2 3` answer a card, `Escape` closes. The corner's words open the Town's readouts,
Bases, the Bag, Fleet and Sea. Eyes, Above and Below pick the view; it lifts above by itself at full speed in a boat.
On a phone, held sideways, the left stick walks or steers, the right stick looks about, and the words over it are what
the keys would do; at an aircraft's helm the stick pushed right over is full ahead, and Up held lifts her off. Added
to the home screen (on an iPhone: Share, then Add to Home Screen) the game opens as an app with the whole screen. A game pad works too. `?` in the game lists every control, and any key can be changed there.

## Play together

Everybody on the same Wi-Fi can be on the water at once. On one machine:

```sh
npm run lan        # builds, then serves the game and a relay on port 5196
```

It prints the address to open on the other machines (`http://<this machine>:5196`). The start screen lists the
worlds saved in this browser (each its own sea; another can be named and made), and who else is on the network, with
the name they will see over you. Each player starts their own game; the others' boats, swimmers and bases appear where
they are, with their names over them, each base drawn from what was built of the kit and named by its cells, machines
and residents. Only that is shared: each world, its bag and its base stay its own. Players whose worlds were made on the
same seed are put together by their seas: each is where they are in the seas the others see, however far apart their
towns (only towns that would stand on each other are moved apart). Otherwise, and for worlds from before seeds, the
others' towns are put beside the first player's.
Near another player, `O` (or the words under the news) challenges them to a race: a course of buoys is laid on open
water ahead of you, both count down to one start, and the first round the buoys and over the finish line wins. `O`
says yes to a challenge, `I` no. For more than two, **Host a game** on the line under the race line opens one of six
for everyone near (up to eight): a race round the buoys, an air race through hoops in the sky, tag, king of the hill,
capture the buoy, or a sea fight, short, medium or long. `O` joins one, and the host starts it. In tag, king of the
hill, capture the buoy and the sea fight, `F` at the helm soaks: a boat's water cannon, an aircraft's flare (it
dazzles), a Be-200's load. Nobody is hurt: a soaking shoves a boat off her line and drowns her engine a moment, and a
small boat soaked twice goes over. Served any other way (`npm run dev`, a static host) the game is single-player and
does not try to connect.

## Test it

```sh
npm test                                   # unit tests
npm run test:play                          # every browser scenario
npm run test:play -- --list                # their names and what each checks
npm run test:play -- villages              # those with "villages" in the name
npm run test:play -- seas/lake telescope/raise
npm run test:play -- --headed seas/lake    # watch one
npm run test:play -- --build               # build first and test that: use this while the source is being edited
```

The browser suite starts its own Vite server on port 5194 (`PLAY_PORT` picks another, so that two checkouts can run
at once; a dev server on 5190 is left alone), with hot reload off so that saving a file does not reload the page
being played, launches Chrome headless, and plays: it begins worlds through the menus, builds, swims, dives, sails,
is bitten, talks to villagers, reloads the page and continues. A scenario fails on a failed assertion, on running out
of time, or on any error on the page's console. For each failure a screenshot, the game's `debug()` and the console
are written to `test-results/`. Chrome is looked for in the usual places; set `CHROME_PATH` if yours is elsewhere.
Other options are at the top of `scripts/play/run.mjs`.

[`CONTRIBUTING.md`](CONTRIBUTING.md) says where a new test goes and how to write one.

## Layout

```
index.html, src/main.ts        The page and its wiring: the start screen, the frame loop, keys, pointer and pad
src/style.css                  The page's styling (src/ui/feel.css and touch.css beside the parts they style)
src/ui/                        The interface, a file to a part: readouts and cards (hud), the bar and the picker
                               (hotbar), the corner's lists, the sheets (menu, controls, map, tech
                               tree, journal), the key table (keys), touch and the game pad, the tour
src/game/game.ts               The simulation: one base in play, everything that happens in it
src/game/                      What game.ts is made of (see below)
src/lab/                       The sea, sky and pontoons: part of this game (see the note above)
gallery.html, src/gallery.ts   A viewer for the models
tests/unit/                    Unit tests, a file to a module
scripts/play/                  The browser suite: lib/ (Chrome, the server, the game driver) and scenarios/
scripts/perf/                  The performance probe
scripts/net/                   The relay for play over Wi-Fi (npm run lan)
scripts/trailer/               The trailer, filmed from the game itself
docs/                          architecture.md, perf.md, sea-facts.md (the real figures the game uses)
```

In `src/game/`, the modules whose rules have unit tests (a few of them draw as well):

| Module                                                  | What it is                                                                                                                        |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `world.ts`                                              | The tables: climates, difficulties, builds and their costs, every constant; the day's light; the survey's sites                   |
| `renown.ts`                                             | Renown, the number every kind of progress adds to                                                                                 |
| `biomes.ts`                                             | The seas: each one's land, light, water, weather and life, where it lies on the atlas, and the blend across a border              |
| `atlas.ts`                                              | Where the seas lie on a world's seed: at random, the same for the same seed, neighbours that make sense; a world of one sea       |
| `missions.ts`, `villagelife.ts`                         | The missions villagers and settlers give and the goods they pay; the talking card, the notice board, trading things for things    |
| `economy.ts`                                            | What one shift makes of a base (`kitFlowOf`): power, food, water from what is built; every label's numbers                        |
| `helm.ts`, `fuel.ts`                                    | The boats under the player's hand: throttle, rudder, bumps, the seaplane's flight; what each runs on and how far                  |
| `blocks.ts`, `chests.ts`                                | Free building: parts on a grid, on decks, over and under the water; sea chests                                                    |
| `drones.ts`                                             | The builder drones: what is marked, fetched and assembled under the water, the docks, the squid                                   |
| `telescope.ts`                                          | The telescope's strength, the narrowed view, its drift, and the line that names what is at the middle of it                       |
| `myth.ts`                                               | The sea's legends: where and when each is met, and how a meeting runs                                                             |
| `tech.ts`, `living.ts`, `todo.ts`                       | What can be learned at the workbench; what is learned, held and worn; the standing goals                                          |
| `saga.ts`, `survive.ts`                                 | The things to gather and what builds take of them; the body's limits, the bag and the store                                       |
| `story.ts`, `incidents.ts`, `people.ts`, `lore.ts`      | Cards and what was answered; what hangs over a town; residents' bios and favours; things to find and read                         |
| `bases.ts`, `migrate.ts`                                | The saved world: the base, loading, backing up; a world from before the free builder carried over to the kit                      |
| `fieldguide.ts`, `trash.ts`, `race.ts`, `net.ts`        | The field guide; rubbish adrift; races between friends; other players on the network                                              |
| `match.ts`, `cargo.ts`, `spray.ts`                      | Games for many (air races, tag, king of the hill, capture the buoy, sea fights); crates flown to villages; spray off the hulls    |
| `beriev.ts`, `airships.ts`, `hovercraft.ts`, `craft.ts` | The Berievs, the airships and the hovercraft, each drawn to `craft.ts`'s contract                                                 |
| `harvest.ts`, `npcs.ts`, `villages.ts`, `pelagic.ts`    | Where everything to gather lies; the villagers' days; the villages' plans; the open water's life (each tested apart from drawing) |

And the ones that draw: `swell.ts` (the sea a base rides: its heave and lean, and where the base is), `models.ts` (a
person, a crane's hook), `shapes.ts` and `kit.ts` (every part's geometry), `thumbs.ts` (the parts' pictures), `props.ts`,
`gear.ts`, `rig.ts`, `body.ts` and `skins.ts` (things and people), `seabed.ts`, `reef.ts`, `scenery.ts`, `karst.ts`
and `flora.ts` (the bottom, the land and what grows on it), `creatures.ts`, `species.ts`, `birds.ts` and `lurkers.ts`
(what lives in the sea and on the land), `mythmodels.ts` and `mythworld.ts` (the legends), `droneView.ts`, `boat.ts`,
`survey.ts`, `stage.ts` (you, on the start screen), `weather.ts`, `follow.ts` and `eyes.ts` (the
camera), and `audio.ts`, `music.ts` and `ambience.ts` (the sound). Most are exercised only by the browser suite; the
arithmetic in a few of them (`lurkers.ts`, `skins.ts`, `follow.ts`, `eyes.ts`, `audio.ts`, `music.ts`) has unit tests
too.

[`docs/architecture.md`](docs/architecture.md) describes how they fit together.

## Address parameters

| Parameter         | What it does                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| `?slot=name`      | A separate save, named. Tests use one each so that they never touch a real game                                   |
| `?fast=10`        | Boats and the sea's warnings go that many times faster                                                            |
| `?events=1`       | The sea's first disaster is due 25 s in                                                                           |
| `?survey=1`       | A new world is founded on the survey as it was before sites were chosen to differ                                 |
| `?t=0.3`          | The time of day a new world opens at, as a share of the day's turn (0.6 dusk, 0.72 night, 0.93 dawn)              |
| `?weather=storm`  | A new world opens in a storm                                                                                      |
| `?boat=tug`       | Starts with that boat, tanks full: `tug`, `dinghy` (the sailboat), `skiff`, `speedboat`, `jetski`, `sub`, `plane` |
| `?settlers=quiet` | Nobody asks to come aboard                                                                                        |
| `?atlas=classic`  | A new world with no seed typed keeps the fixed layout of seas, as before seeds (the browser suite's default)      |
| `?mouse=drag`     | The view never holds the mouse: it is turned by dragging                                                          |
| `?touch`          | The phone's sticks and words, on any screen                                                                       |
| `?gpu`            | A line in the corner saying what the drawing costs                                                                |
| `?fake`           | Stand-in data for the map, the tech tree and the kit, for working on the interface                                |

They combine: `http://localhost:5190/?slot=try&fast=10&events=1`. The performance probe also uses `?probe` and
`?ratio=1` ([`docs/perf.md`](docs/perf.md)).

## Test handles

The running game is `window.__game()` (null on the start screen). From the browser's console:

```js
const g = __game();
g.debug(); // everything, as a plain object
g.testRenown(30); // and so on
```

`debug()` returns, among other things: `residents`, `settlers`, `time`, `clock`; `size` (cells and machines, and what
is counted for it) and `renown`; `biome` (the sea the player is in, and the next);
`me`, `swimmer` (in the water or ashore, depth, what is in reach), `body` (lives, breath, hunger, bag, store, kit),
`living`, `motion` and `boat` (the boat out: speed, heading, battery and fuel); `missions`, `villages` and `npcs`;
`myth`, `shark`, `pod`, `life` and `shore`; `telescope`; `kit` (what is built with the kit: cells, counts, dry rooms);
`fleet`, `tugs`; `drift` and `anchoring`; `seabedBuilds`, `oil`, `larder`; `story`
(what has been read and answered, the card that is up, and whether a villager is talking); `weather`; and `camera`.

The handles that jump the game to a state (each is described where it is defined, in the object `createGame` returns
in `src/game/game.ts`):

| Handle                                                                           | What it does                                                                                                 |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `testSize(n)`, `testRenown(n)`                                                   | Grows the base to at least that size; adds Renown                                                            |
| `testGive(id, n, store?)`, `testSettle(n)`                                       | Puts things in the bag (or the store); so many settlers come, as far as the houses have room                 |
| `testBlock(x, y, z, id, …)`, `testBlocks()`, `testCellAt(cell)`                  | A part put straight into a cell of the base's grid; what is built and the cell you stand in; where a cell is |
| `testShift()`, `testCollect(i?)`, `testCast()`                                   | Runs a shift now; collects a producer's stock (or everything); casts a net off the raft                      |
| `testBeat(id?)`, `testAnswer(n)`                                                 | Brings a fragment of lore on as its card; answers the card that is up                                        |
| `testSwim(on, depth?)`, `testAshore(x?, z?)`, `testFind(item, lies)`             | Into the water off the raft, onto the land, or beside the nearest find of a kind                             |
| `testGo(where)`, `testPlaces()`, `testStand(x, z)`                               | Puts the player by the bench, bunk, wreck, home, fuel tank or still; where those are; stands them at a point |
| `testVessel(id)`, `testFuel({ level, kind, store, cans })`, `testDrive(ix, iy)`  | Puts a boat out, aboard it, tanks full; sets what is in the tanks; holds the wheel and throttle              |
| `testBiome(id, dx?, dz?)`, `testVillage(n?)`, `testVillager(village, trade)`     | Into the water of a sea; ashore on a village's jetty; beside a villager by trade                             |
| `testMission(id, what, …)`                                                       | Something done toward a mission                                                                              |
| `testMyth(id, near?)`, `testShark()`, `testPod()`, `testWhale(breach?)`          | A legend now, whatever the hour; the nearest shark comes; the dolphins come; a whale                         |
| `testHold(id)`, `testTelescope(up, power?)`, `testTech(id)`                      | A tool in the hand; the telescope up or down, at a strength; a node of the tree owned                        |
| `testMark(x, y, z, id)`, `testDrones()`, `testDroneAdd(free?)`, `testSquidOff()` | A part set as a click would set it (marked for the drones under water); the drones; another drone; no squid  |
| `testGive(item, n, stowed?)`, `testBody({ lives, hunger, breath })`              | Things into the bag or the store; the body's numbers set                                                     |
| `testNight(at)`, `testStorm(fury)`, `setWeather(kind)`                           | The clock put to a point of the day (0.6 dusk, 0.72 night, 0.93 dawn); the heart of a storm; the weather     |
| `testRun(seconds, step?)`                                                        | Runs the game on, in steps no longer than a frame may be                                                     |
| `testDrift(dx, dz)`, `testSeabed(kind, x, z)`                                    | Moves the base over the water; drops a seabed build                                                          |
| `testScreen()`, `testPoint(x, z)`, `testEye(…)`                                  | Where the base, or a point of the world's water, is on screen; the view put at a point                       |

There are more (the building, the dry rooms, the reef, the villagers, the clocks), each with a line saying what
it is for. `window.__audio`, `__creatures`, `__ui`, `__sheet`, `__shop`, `__scene`, `__net` and `__saves` are the
page's other parts, for the same purpose.

## Saves

Everything is in the browser's `localStorage`:

| Key                                            | What it holds                                                                                                                                                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `free-at-sea:save:12<slot>`                    | The world: the sea it was begun in and the difficulty; what the world shares (day, Renown, what was read and answered); the base's own town; the body and bag; the missions; the seas found; what has been gathered |
| `free-at-sea:bak:12<slot>`                     | The save as it stood before this visit's first write: offered in its place if the save cannot be read                                                                                                               |
| `free-at-sea:broken:12<slot>`                  | A save that could not be read, put by as it was found                                                                                                                                                               |
| `free-at-sea:save:11<slot>`, `…:save:10<slot>` | Older saves, read only when there is nothing newer. 11 is the same world from before swimming. 10 is one town from before there were bases: it is loaded as a world of one                                          |
| `free-at-sea:prefs:1`                          | What was last chosen on the start screen, sound, quality, whether the tour has been seen                                                                                                                            |
| `free-at-sea:keys:1`                           | Keys that have been changed in Controls                                                                                                                                                                             |

The game saves when the page is hidden or left, when Quit is pressed, when the view goes from one base to another,
and at moments of its own. One tab holds a world: a second plays on without saving, and says so. A world saved when
the game was played two ways (Mayor or Colonist) is carried over into the one game. The Lake is never saved, and
starting a new world clears the save. Losing the last life ends nothing: the tug fishes you out, the bag is lost and
the base pays a fine. Settings can export the save as a file and import one. `src/game/bases.ts` has the shapes
(`WorldSave`, `Shared`, `BaseRecord`) and the loading; `Save` in `src/game/game.ts` is one base's town.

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
branch, which GitHub Pages serves. The trailer in it is made by [`scripts/trailer/`](scripts/trailer/README.md).

## Licence

[GPL-3.0](LICENSE). The game uses [three.js](https://threejs.org) (MIT) and the Anton typeface (SIL Open Font
Licence).
