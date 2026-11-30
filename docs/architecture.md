# Architecture

How the game is put together, written from the code. File names are under `src/`.

## The four parts

```
          page                                  game                               scene
  index.html, style.css               game/game.ts (createGame)          lab/tessellate/scene.ts (createScene)
  main.ts, ui/*.ts                     + game/*.ts                         three.js renderer, sea, sky, pontoons
        │                                    │                                       ▲
        │  createGame({ ui, scene, … })      │   scene.shader / extra / adopt / drop │
        ├───────────────────────────────────►│──────────────────────────────────────►│
        │  game.tick(now, dt, w, h)          │   returns { view, look } for          │
        │  game.tap / hover / act / walk …   │   scene.frame(clock, dt, view, look)  │
        │◄───────────────────────────────────┤                                       │
        │  ui.hud(…), ui.incident(…), …      │
        │                                    ▼
        │                            game/bases.ts  ◄──►  localStorage
        └──────────── loadWorld / storeWorld / clearWorld
```

1. **The page** (`index.html`, `style.css`, `main.ts`, `ui/`) owns every DOM element, the start screen, the frame
   loop and the input. It never reaches into the simulation's state: it calls methods on the game object and is
   called back through the `Ui` interface.
2. **The game** (`game/game.ts` and the modules beside it) is the simulation of the one base in play. It owns no
   DOM. It draws by handing meshes to the scene.
3. **The scene** (`lab/tessellate/scene.ts`) owns the three.js renderer, the camera, the sea, the sky and the hex
   pontoons. It was written for something else and adapted: the game uses a handful of additions marked `Game:`.
4. **Saves** (`game/bases.ts`) are the world as JSON in `localStorage`.

## The page

`main.ts` runs once. `start()` imports the scene, creates it on the canvas, creates the things that outlast any one
game (`createScenery`, `createSeabed`, `createCreatures`), builds the start screen's choosers, and registers the
input handlers. `window.__game` is set at its foot.

There are three screens, held in `body[data-screen]`: `menu`, `survey` and `play` (and `loading` before the first).
The stylesheet shows and hides by that attribute, and by a few others the page sets on `body`: `data-play`
(`mayor` or `colonist`), `data-survival`, `data-above`, `data-below`, `data-shop`.

**Starting.** New → who you are (`[data-plays]`: Colonist, which inside the game is `"survival"`, or Mayor) → for a
Mayor the world (`[data-places]`, `[data-maps]`, `[data-weathers]`) and the government (`[data-rules]`) → difficulty
(`[data-modes]`) → Start. `play(false)` then dresses the land for the place, surveys six sites (`surveySites`),
and shows the survey; Establish makes a `newWorld` on the chosen site and calls `enter(true)`. Continue is
`play(true)`: the saved world goes straight to `enter(false)`. A Colonist's story is always the Tropics and the
islands, whatever was last chosen for a Mayor.

**`enter`** is where a game is made: `createGame({ scene, seabed, scenery, creatures, host, place, site,
government, play, compact, map, mode, audio, ui, save, name })`. `host` is the world (`WorldHost`: the `WorldSave`,
the surveyed sites, and a function that says whether a point is land). Going to another base (`goTo`) disposes the
game, sets `world.active`, and calls `enter` again: only one base is ever simulated.

**The frame loop** is the lab's `onFrame`. Each frame the page calls `game.tick(now, dt, width, height)`, which
advances the simulation and returns the camera's view and the day's light; the page hands those to
`scene.frame(...)`. On the start screen and the survey there is no game and the page drives the camera itself.
When frames run long (`SLOW_FRAME`) the scene's pixel ratio is stepped down (`scene.coarsen()`).

**Input.** Pointer events on the canvas become `game.tap(x, y, under)`, `game.hover(x, y, under)` and camera drags
(`game.camera`, a `follow.ts` camera). Keys held are kept in a set and handed to `game.walk` / `game.swim` each
frame for a colonist; single presses become `game.act("use" | "fish" | "jump" | "dive" | …)`. The Supplier's list
calls `game.setTool(id)`, and the next tap on a deck or a berth builds.

**`ui/`** is the interface a file to a part. `ui/hud.ts` implements `Ui`. `ui/app.ts` holds what every part shares:
the elements, the game in play (`app.game`), and the preferences. `ui/supplier.ts` is the Supplier's list,
`ui/panels.ts` the corner's lists (Town Hall, Sea, Fleet, Bases, Bag), `ui/sheets.ts` the sheets that lie over the
scene (menu, controls, map, tech tree, journal), `ui/start.ts` the start screen's parts, `ui/tour.ts` the first few
minutes. `ui/fake.ts` is the seam through which the map, the tech tree and the kit are asked of the game, with
stand-ins behind `?fake`.

## The `Ui` interface

Declared in `game/game.ts`; the only way the game speaks to the page. Every method is a statement of what is so,
not an instruction about elements:

| Method                                                                        | What it says                                                                                          |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `hud(state)`                                                                  | The line of readouts: credits, residents, jobs, mood, power, food, stock, harbour, drift, bases, rank |
| `goals(next)`                                                                 | What the next rank takes, each met or not                                                             |
| `prices(costs, credits, bills)`                                               | What everything in the Supplier's list costs now, and which can be paid for                           |
| `body(state)`                                                                 | A colonist's own readouts: lives, breath, hunger, bag, level, a warning, a hint                       |
| `prompt(actions)`                                                             | What a colonist can do just now, each with its key                                                    |
| `helm(state)`                                                                 | The tug's instruments while the colonist is aboard                                                    |
| `incident(card, pick)`                                                        | A card: who speaks, what they say, the choices; `pick(n)` answers it                                  |
| `talk(person)`, `tip(…)`, `say(…)`                                            | Somebody speaks; a label by the pointer; a short word of refusal                                      |
| `news(text, tone)`, `banner(text)`, `float(…)`, `floatFace(…)`, `bump(which)` | Things that pass                                                                                      |
| `fade(text)`                                                                  | The screen goes dark over a line, or clears: a life lost                                              |
| `did(step)`                                                                   | Something the tour was waiting for has happened                                                       |
| `todo?(list)`                                                                 | A colonist's standing goals, up to three: label, how far along, what it pays. Said when it changes    |
| `lost(day, ending)`, `won(day, ending)`, `closing(ending)`                    | How it ended                                                                                          |

A second implementation of `Ui` that records what it is told would let `game.ts` be driven without a page.

## The game object

`createGame` is one closure of about six thousand lines. Its state is local variables; its public face is the
object it returns (`Game = ReturnType<typeof createGame>`). In the order things happen in it:

- **Set-up.** The raft (`createRaft`: decks, berths, platforms afloat), the models, structures, boats, outposts,
  the harvest (`createHarvest`), the lurkers, the bodies. A save, if given, is laid out; otherwise a quay, one bare
  deck and a tug.
- **The town as numbers.** `townNow()` turns the decks into the `Town` that `economy.ts` understands (each deck's
  use, level, household, what `areas.ts` says its neighbours and its power line make of it), and `flowOf(town)`
  returns a shift's `Flow`. `payday()` applies one: it keeps the store's ore and goods, piles stock at pens, mines
  and rigs, pays what is due in whole credits (carrying fractions), charges laws, and ships the lanes. A shift is
  `SHIFT` seconds.
- **People.** Each house is a household with a mood that drifts toward what the town deserves (`pressures`: taxes,
  hunger, blackouts, neighbours, congestion, and the rest). An unhappy household leaves after the difficulty's
  patience. Residents fill jobs; trades and callings (`faces.ts`) decide how visitors' choices go (`incidents.ts`,
  `odds`).
- **The yard and the tugs.** An order is built for `BUILD_TIME` seconds, then towed to its berth by a tug that
  finds its way with `lanes.ts`. A colonist's own tug is steered with `helm.ts`.
- **The sea.** Weather, the current, drift and anchors, tidal waves, the seabed's builds, the ecosystem.
- **The story.** `story.ts` beats come due by the town's state (`StoryView`); the game shows one as a card and
  applies what the answer says (`set`, an `Effect`, credits). For a Colonist, `saga.ts` does the same by level,
  nights, firsts and choices, with an opening and an ending of its own.
- **The colonist.** Walking the decks and the stairs, the water (breath, depth, the hull overhead), the land (the
  ground, the light, the Gaunts after dark), the bag and the store, eating, the body's lives; sharks and dolphins
  are `creatures.ts`'s, told about the swimmer through `game.swimmer()` and reporting back through
  `sharkStage`, `bitten` and `podStage`.
- **`tick`.** All of the above advanced by `dt`, then the camera.
- **What it returns.** `tick`, `tap`, `hover`, `setTool`, `act`, `walk`, `swim`; the lists the panels show
  (`fleet`, `taxes`, `bases`, `anchors`, `bag`, `town`, `sea`); what they change (`setTax`, `toggleLaw`,
  `setAnchors`, `addAnchor`, `found`, `connect`, `cancelOrder`, `sendTug`, `setWeather`); the labels (`explain`,
  `describe`); `setPlay`, `setAbove`, `setBelow`; `save` and `dispose`; and `debug()` and the `test…` handles.

**The pure modules** take numbers and give numbers back: `economy.ts`, `areas.ts`, `lanes.ts`, `helm.ts`,
`world.ts` (apart from the light, which reads the lab's sky), `story.ts`, `incidents.ts`, `saga.ts`, `people.ts`,
`lore.ts`, `tech.ts`, `living.ts`, `survive.ts`. None of them imports three.js, the DOM or `game.ts` (types
aside). They are where the rules live, and they are what `tests/unit/` covers. `harvest.ts` is rules and drawing
in one file; its test hands it a stand-in for the scene.

**The modules that draw** each take the scene and return an object with `dispose()`: `raft.ts`, `models.ts`,
`structures.ts`, `seabed.ts`, `scenery.ts`, `flora.ts`, `creatures.ts`, `lurkers.ts`, `boat.ts`, `outposts.ts`,
`survey.ts`, `body.ts`. `shapes.ts`, `props.ts`, `gear.ts` and `rig.ts` make geometry and need no scene.

Two modules read the page as they are imported, which matters to anything that wants to load them outside a
browser: `bases.ts` (`?slot=`) and `raft.ts` (`?fast=`). `game.ts` reads `?t`, `?weather` and `?events`.

## The scene

`createScene(canvas, { compact })` returns the renderer's face to the game:

- `camera`, `frame(clock, dt, view, look)`, `resize()`, `coarsen()`, `dispose()`.
- `cells`, `plan`, `spare`: the hex pontoons as one instanced mesh. The raft takes instances from it for decks.
- `shader(vertex, fragment)`: a material lit by the scene's sun and sky, with a depth twin so that what wears it
  casts shadows. `extra(geometry, vertex, fragment)`: a mesh with such a material, added to the scene.
- `adopt(object)` and `drop(object)`: anything else of the game's put into, and taken out of, the scene.
- `ripple(x, z, strength)`, `wake(n, x, z, heading, speed)`, `seeBelow(alpha)`: the water's surface.

The game never touches the renderer or a three.js `Scene` directly: every mesh goes through `extra` or `adopt`,
which is why going to another base can take everything of the last one out again (`dispose` on each module, and
`debug().objects` to check that it did). The renderer itself is not exposed, so nothing outside can read
`renderer.info`; `docs/perf.md` says what that costs the performance probe.

Lengths in the code are world units. A deck is a hexagon whose neighbours' middles are √3 units apart (`lanes.ts`:
`centreOf`) and a person stands 0.14 units tall, so a unit is about twelve metres: every length said to the player
goes through `shown(units)` in `world.ts` (units × `METRE`, 12), and nothing else decides what a "metre" is. The
world's origin is the middle of the map; a town that has drifted keeps its decks where they were and slides the
world under it instead (`adrift`, and `shift(dx, dz)` on everything that lies in the world).

## Saves

`WorldSave` (in `bases.ts`) is the whole of it:

- `map`, `place`, `mode`, `compact`: what was chosen.
- `shared`: what every base has in common: credits, day, time of day, rank, goods shipped, the story (beats seen
  and choices), how it is played, the government, and for a carried-on Colonist's town its founder.
- `bases`: for each, the site it was founded on, its name, its own `Save` (null until played), and a `Summary` of
  what it last made and needed, which is how a base that is not in play still trades down the lanes.
- `active`, `lanes`.
- `body` and `harvest`: the colonist, and what has been taken from the world and when it comes back. These are
  the world's, not any base's.

`Save` (in `game.ts`) is one town: berths, what is on each deck and at what level, crops, households and their
moods, owners, tugs, the seabed, taxes and laws, stock waiting, orders in the yard, drift, anchors, upper decks,
and where the colonist was if they were off the decks.

`game.save()` writes the base in play into `world.bases[active].save`, refreshes `world.shared` and the summary,
and calls `storeWorld`. It is called on `pagehide`, by Quit, and by `dispose()`.

`loadWorld()` reads save 12, or 11 (the same shape, from before the colonist had a body), or 10 (one `Save` from
before there were bases, wrapped as a world of one base with `site: -1`). A world is only offered to continue if
some base in it has been played and has decks. Fields added since are optional in the types and defaulted where
they are read, which is the whole of the migration: there is no version-by-version upgrade step.

## Tests, and where the seams are

- **Unit tests** import the pure modules directly. `tests/unit/setup.ts` stands in for the two globals a module
  touches as it loads (`location.search`, `localStorage`).
- **The browser suite** treats the game as a player does and reads `debug()`. It needs nothing from the source but
  `window.__game` and the `data-…` attributes the page already uses to find its own elements.
- What is between the two is `game.ts` itself: its rules for mood, tax unrest, paydays, the yard, the story's
  application and the colonist's body are reachable only with a scene and a page. Moving any of them into a
  module of the first kind is what would make them unit-testable; the report that came with the test suite lists
  the candidates.
