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
2. **The game** (`game/game.ts` and the modules beside it) is the simulation of the one base in play, and of the
   player, the boats, the villages and the sea round it. It owns no DOM. It draws by handing meshes to the scene.
3. **The scene** (`lab/tessellate/scene.ts`) owns the three.js renderer, the camera, the sea, the sky and the hex
   prisms the last of the old decks are drawn with (on their way out: the base is built with the kit). It was written for something else and adapted: the game uses a handful of additions marked `Game:`.
4. **Saves** (`game/bases.ts`) are the world as JSON in `localStorage`.

## The page

`main.ts` runs once. `start()` imports the scene, creates it on the canvas, creates the things that outlast any one
game (`createScenery`, `createSeabed`, `createCreatures`), builds the start screen's choosers, and registers the
input handlers. The line under the title (`ui/loading.ts`) names each part as it is made. `window.__game` and the
page's other handles are set at its foot.

The screens are held in `body[data-screen]`: `loading`, `menu`, `survey` and `play`. The stylesheet shows and hides
by that attribute, and by others the page sets on `body`: `data-above` and `data-below` (the view), `data-bar` and `data-building` (the bar of parts, a part in hand), `data-picker-open`,
`data-helm-on`, `data-card`, `data-picture`, `data-calm` and a few more.

**Starting.** The start screen asks one thing at a time (`menu[data-step]`: `start`, `look`, `world`). New World →
your look (`[data-looks]`, with the chosen one standing on a quay in front of the camera: `game/stage.ts`) and a name
(`[data-name]`) → the world: the sea (`[data-seas]`: the natural seas of `game/biomes.ts`, the gentlest first) and the
difficulty (`[data-modes]`, with `[data-creative]` beside it) → Start. `play(false)` sets the land for the sea
(`scenery.frame` at the sea's middle on the atlas), surveys six sites (`surveySites`) and shows the survey;
Establish makes a `newWorld` on the chosen site, with the sea's `origin` and the sea as the first found, and calls
`enter(true)`. Lake (`[data-practice]`) is `play(false)` with the sea set to the lake (`biomes.ts` `GYM`): there is no
survey, the world opens on its first site in Creative and is marked `gym`, and nothing of it is saved or clears the
world that is. Continue is `play(true)`: the saved world goes straight to `enter(false)`; one from before there were
seas is first given an `origin` on the atlas where none of its bases would stand on land (`clearOrigin`).

**`enter`** is where a game is made: `createGame({ calm, scene, seabed, scenery, host, place, site, compact, map,
mode, audio, ui, save, creatures, name, skin })`. `host` is the world (`WorldHost`: the `WorldSave`, the surveyed
sites, and a function that says whether a point is land). Going to another base (`app.goTo`) saves and disposes the
game, sets `world.active`, and calls `enter` again: only one base is ever simulated.

**The frame loop** is the lab's `onFrame`. Each frame the page calls `game.tick(now, dt, width, height)`, which
advances the simulation and returns the camera's view and the day's light; the page hands those to `scene.frame(...)`
with the game's own clock. On the start screen and the survey there is no game and the page drives the camera
itself. A game just opened has its shaders made ready (`scene.warm()`) before its picture is first drawn; the game
runs on meanwhile. When frames run long (`SLOW_FRAME`) the scene's pixel ratio is stepped down (`scene.coarsen()`).
A frame that throws is caught; thirty in a row and the game is saved and the player told.

**Input.** The keys are one table (`ui/keys.ts`): what can be done, the place on the keyboard that does it
(`KeyboardEvent.code`, so the walking keys sit together on any layout), and what Controls says of it; any key can be
changed there. Keys held are kept in a set and handed to `game.walk` / `game.swim` each frame; single presses become
`game.act("use" | "fish" | "jump" | "dive" | "telescope" | "make" | …)` or open a list. A game pad (`ui/pad.ts`) and
the phone's two sticks (`ui/touch.ts`) feed the same places. Pointer events on the canvas become
`game.tap(x, y, alt)`, `game.hover(x, y, alt)` and the camera's drags (`game.camera`, a `follow.ts` camera); with the
view through the eyes the mouse can be held by the view instead (pointer lock). The bar of parts (`ui/hotbar.ts`)
calls `game.barChoose`, `barStep` and the rest; a seabed build picked from the picker calls `game.setTool(id)`, and
the next tap on the bottom puts it down.

**`ui/`** is the interface a file to a part. `ui/hud.ts` implements `Ui`. `ui/app.ts` holds what every part shares:
the elements, the game in play (`app.game`), and the preferences. `ui/hotbar.ts` is the bar and the picker of every
part, `ui/panels.ts` the corner's lists (Town, Town Hall, Bases, Bag, Fleet,
Sea), `ui/sheets.ts` the sheets that lie over the scene (the Menu and its settings, Controls), with `ui/chart.ts`
(the map), `ui/tech.ts` (the tech tree) and `ui/journal.ts`; `ui/start.ts` and `ui/lobby.ts` the start screen's parts
and its lists of worlds and players, `ui/racing.ts` the race line, `ui/tour.ts` the first few minutes, `ui/feel.ts`
a phone's buzz and a pad's rumble, `ui/report.ts` the error report Settings can copy. `ui/fake.ts` is the seam
through which the map, the tech tree and the kit are asked of the game, with stand-ins behind `?fake`.

## The `Ui` interface

Declared in `game/game.ts`; the only way the game speaks to the page. Every method is a statement of what is so, not
an instruction about elements:

| Method                                                                        | What it says                                                                                                                                                                                         |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hud(state)`                                                                  | The line of readouts: credits, residents and who waits for a bunk, cells of deck, the day and the weather, mood, power, food, water, the rigs, the larder, drift, bases; the tier, Renown and upkeep |
| `goals(next)`                                                                 | The goal line: the mission being followed, else what the next tier takes, each met or not                                                                                                            |
| `body(state)`                                                                 | The player's own readouts: lives, breath, hunger, the bag, a warning, a hint                                                                                                                         |
| `prompt(actions)`                                                             | What the player can do just now, each with its key                                                                                                                                                   |
| `helm(state)`                                                                 | The boat's instruments while aboard: knots, heading, the engine and what it burns, the tow, the boats to change to                                                                                   |
| `hotbar?(state)`                                                              | The bar of parts: what is in each place, how many can be made, the one in hand                                                                                                                       |
| `incident(card, pick)`                                                        | A card: who speaks, what they say, the choices; `pick(n)` answers it                                                                                                                                 |
| `talk(person)`, `tip(…)`, `say(…)`                                            | Somebody speaks; a label by the pointer; a short word of refusal                                                                                                                                     |
| `news(text, tone)`, `banner(text)`, `float(…)`, `floatFace(…)`, `bump(which)` | Things that pass                                                                                                                                                                                     |
| `tier?(reached)`                                                              | The base has climbed to a tier: its name, and what it opens                                                                                                                                          |
| `telescope?(state)`                                                           | The telescope at the eye: the line naming what is at the middle of its round, its strength, how far the round has closed                                                                             |
| `todo?(list)`, `meters?(list)`, `took?(got)`, `work?(doing)`, `counter?(cue)` | The standing goals; what is running down; what went into the bag; work under the hand; a shark's moment to strike                                                                                    |
| `fade(text)`, `hurt?()`, `feel?(kind)`, `heard?(sound, way?)`                 | The screen goes dark over a line, or clears (a life lost); the view reddens; a knock felt; a sound shown for whoever cannot hear it                                                                  |
| `did(step)`                                                                   | Something the tour was waiting for has happened                                                                                                                                                      |

A second implementation of `Ui` that records what it is told would let `game.ts` be driven without a page.

## The game object

`createGame` is one closure of about twelve thousand lines. Its state is local variables; its public face is the
object it returns (`Game = ReturnType<typeof createGame>`). In the order things happen in it:

- **Set-up.** The raft (`createRaft`: the hex quay, kept as a floor until the starter raft of the kit takes its
  place), the models, boats, outposts (the other bases, drawn from their kit), the
  harvest (`createHarvest`), the lurkers, the bodies, the open water's life (`createPelagic`), the reef, the legends
  (`mythworld.ts`), the villages and their life (`createVillageLife`), the free-building store (`createBlocks`) and the
  builder drones (`createFleet`). A save, if given, is laid out; otherwise the quay and the solar skiff.
- **The base as numbers.** `baseNow()` counts what the kit makes and draws (`kitSupply` over every structure's parts:
  panels, turbines, batteries, desalinators, beds and lines, planters, stalls), the rigs, the kelp and the lanes, and
  `kitFlowOf(base)` in `economy.ts` returns a shift's `KitFlow`. Payday applies one: rent from every resident with a
  bunk, the stalls' trade, the deck's upkeep, the lanes. A shift is `SHIFT` seconds.
- **Tiers and Renown.** `settle()` counts the base (`tierView()`: residents housed, cells of deck built with the kit,
  machines at work, Renown, food, power and water made against what is needed, whether it floats steady and how far
  below the waterline it has a dry room) and asks `tiers.ts` how far it has climbed (`tierAfter`): a tier is earned by
  what the base can do. Each tier reached gives Renown and lives, and is said once across the view with what it opens
  (`ui.tier`). What is open is asked of `opensAt(id)` wherever it matters: the kit's parts, the tree's nodes, the
  builder drones, another base, the lanes. The machines' marks (`machines.ts`: each a better machine in the same
  cell, never a bigger one) are opened the same way; buying them where they stand is still to come. Renown (`createRenown`) is added to by everything that marks progress, each with a reason.
- **People.** Settlers come by asking (from Outpost, or once the first day is out) and live where there is a bunk
  free; one who comes with none waits for one. The base has one mood, which drifts toward what it deserves
  (`pressures`: taxes, hunger, blackouts and the rest).
- **The villages.** `villagelife.ts` is the part between the rules and the game: walking up to a villager and the
  talking card, the notice board, buying and selling, the missions (`missions.ts`) and what they put in the water,
  the chart's marks and the goal line. The villagers themselves (`npcs.ts`) keep their days.
- **The boats.** The boat out is steered with `helm.ts` and burns what `fuel.ts` says it does: the skiff's battery
  charges in the sun, the rest take oil or bio-fuel from the quay's tank, a jerrycan or a village's pump, and the
  quay's still makes bio-fuel from kelp and fish. A boat run dry away from home is towed back for the asking. A
  seaplane flies; a sub dives; a boat turned hard in a big sea capsizes.
- **Building.** The base is built only with the kit, the way ARK places pieces. A deck or a pontoon set down where
  nothing is near begins a structure (`works.ts`) with its own place and turn; every other part snaps to the parts
  already placed and is set in a cell of that structure's grid (`blocks.ts`), on decks, over the water and on the
  land. A structure floats on its pontoons as one body, and the parts it is made of are what the tiers, the favours
  and the flow count.
  Under the water a part is marked as a blueprint with its cost held, and the builder drones (`drones.ts`, drawn by
  `droneView.ts`) fetch it from the quay and assemble it; a squid now and then takes one, which then lies on the
  seabed as salvage.
- **The sea.** Which sea the player is in (`biomes.ts`, blended across borders) and its land, built as it is neared
  (`scenery.ts`, `karst.ts`); weather, the current, drift and anchors, waves, storms, the seabed's builds, the
  animals, the rubbish, and the legends (`myth.ts` says when one is met, `mythworld.ts` puts it in the sea and tells
  the game what it does).
- **Cards.** A fragment found and read (`lore.ts`) and a favour asked (`people.ts`) are cards; `story.ts` remembers
  what was answered. `saga.ts` holds the things to gather, what builds take of them, and the lines said as the light
  goes on the island.
- **The player.** Walking the decks, the stairs and the land, the water (breath, depth, the hull overhead), the land
  (the ground, the light, the Gaunts after dark), the bag and the store, eating, sleeping, the body's lives (the last
  one lost is a rescue and a fine, not an end); the tools (`living.ts`), the telescope (`telescope.ts`: the camera's
  own view narrowed, the page masking it to a round), and the standing goals (`todo.ts`). Sharks and dolphins are
  `creatures.ts`'s, told about the swimmer through `game.swimmer()` and reporting back through `sharkStage`, `bitten`
  and `podStage`.
- **`tick`.** All of the above advanced by `dt`, then the camera.
- **What it returns.** `tick`, `tap`, `hover`, `setTool`, `act`, `walk`, `swim`; the bar and the builder (`bar`,
  `barChoose`, `barStep`, `builderPick`, `builderUndo`, …); the lists the panels and sheets show (`fleet`, `taxes`,
  `bases`, `anchors`, `bag`, `town`, `sea`, `tech`, `chart`, `journal`, `missions`, `kit`, `todo`, `seas`, `tier`);
  what they change (`setTax`, `addAnchor`, `found`, `connect`, `setWeather`, `learn`,
  `chooseBoat`); the labels (`explain`, `describe`); `setAbove`, `setBelow`; `save` and `dispose`; and `debug()` and
  the `test…` handles.

**The pure modules** take numbers and give numbers back: among them `economy.ts`, `areas.ts`, `lanes.ts`, `helm.ts`,
`fuel.ts`, `tiers.ts`, `renown.ts`, `biomes.ts`, `missions.ts`, `blocks.ts`, `drones.ts`, `telescope.ts`, `myth.ts`,
`world.ts` (apart from the light, which reads the lab's sky), `story.ts`, `incidents.ts`, `saga.ts`, `people.ts`,
`lore.ts`, `tech.ts`, `living.ts`, `survive.ts`, `todo.ts`, `bases.ts`. None of them imports three.js, the DOM or
`game.ts` (types aside). They are where the rules live, and they are what `tests/unit/` covers. Some modules are rules
and drawing in one file (`harvest.ts`, `villages.ts`, `villagelife.ts`, `npcs.ts`, `pelagic.ts`, `chests.ts`,
`trash.ts`, `race.ts`); their tests reach the rules without a scene, or hand them a stand-in for one.

**The modules that draw** take the scene and put what they make into it: `raft.ts`, `models.ts`, `structures.ts`,
`seabed.ts`, `reef.ts`, `scenery.ts`, `karst.ts`, `flora.ts`, `creatures.ts`, `pelagic.ts`, `lurkers.ts`,
`mythworld.ts`, `droneView.ts`, `boat.ts`, `outposts.ts`, `survey.ts`, `body.ts`, `weather.ts`, `stage.ts`. What a
game made is taken out again when it is disposed; the scenery, the seabed and the sea's animals are made once by the
page and outlast every game. `shapes.ts`, `props.ts`, `gear.ts`, `rig.ts`, `kit.ts`, `birds.ts`, `species.ts` and
`mythmodels.ts` make geometry and need no scene; `thumbs.ts` draws each part once, small, for the bar and the picker.

Some modules read the page as they are imported, which matters to anything that wants to load them outside a
browser: `bases.ts` (`?slot=`), `raft.ts` (`?fast=`), `game.ts` (`?t`, `?weather`, `?events`, `?boat`, `?settlers`),
`ui/fake.ts` (`?fake`) and the scene (`?probe`, `?ratio`).

## The scene

`createScene(canvas, { compact, lite })` returns the renderer's face to the game:

- `camera`, `frame(clock, dt, view, look, draw?)`, `resize()`, `coarsen()`, `warm()`, `cost()`, `dispose()`.
- `cells`, `plan`, `spare`: the hex pontoons as one instanced mesh. The raft takes instances from it for decks.
- `shader(vertex, fragment)`: a material lit by the scene's sun and sky, with a depth twin so that what wears it
  casts shadows. `extra(geometry, vertex, fragment)`: a mesh with such a material, added to the scene.
- `adopt(object)` and `drop(object)`: anything else of the game's put into, and taken out of, the scene. `bound`
  says what a thing is (`Traits`: under the sea, out of the sun's view), so that what cannot be seen in a frame is
  left out of it.
- `ripple(x, z, strength)`, `wake(n, x, z, heading, speed)`, `seeBelow(alpha)`, `weather(…)`: the water's surface and
  the sky.

The game never touches the renderer or a three.js `Scene` directly: every mesh goes through `extra` or `adopt`, which
is why going to another base can take everything of the last one out again (`dispose` on each module, and
`debug().objects` to check that it did). The renderer itself is exposed only with `?probe` (as `window.__raw`), for
the performance probe: `docs/perf.md` says what it reads.

Lengths in the code are world units. A deck is a hexagon whose neighbours' middles are √3 units apart (`lanes.ts`:
`centreOf`) and a person stands 0.14 units tall, so a unit is about twelve metres: every length said to the player
goes through `shown(units)` in `world.ts` (units × `METRE`, 12), and nothing else decides what a "metre" is. A world's
origin is the middle of the sea it was begun in, at its `origin` on the atlas of seas (`biomes.ts` works in atlas
metres: add the origin to a point of the world before asking about it). A town that has drifted keeps its decks where
they were and slides the world under it instead (`adrift`, and `shift(dx, dz)` on everything that lies in the world).

## Saves

`WorldSave` (in `bases.ts`) is the whole of it:

- `map`, `place`, `mode`, `compact`: the climate the builds and names go by, the sea it was begun in, the difficulty.
- `origin`, `seas`, `hoards`: where the world lies on the atlas, the seas found, what has been taken from far seas'
  stores. `gym` marks the practice lake (never stored).
- `shared`: what every base has in common: credits, day, time of day, the tier, Renown, goods shipped, and what has
  been read and answered. A save from when the game was played two ways says which (`play`, and `rank` in place of
  the tier); it is read once, to carry the world over.
- `bases`: for each, the site it was founded on, its name, its own `Save` (null until played), and a `Summary` of
  what it last made and needed, which is how a base that is not in play still trades down the lanes.
- `active`, `lanes`.
- `body`, `harvest`, `villages`, `quests`, `trash`, `chests`: the player, what has been taken from the world and when
  it comes back, the villages found, the missions, the rubbish cleared and the chests put down. These are the
  world's, not any base's.

`Save` (in `game.ts`) is one base: the structures built with the kit (`kit`: each its frame, a place and a turn, and
its parts, cell by cell), the bar, settlers, the base's mood, the seabed, taxes, drift and anchors, the drones
(`rovs`), the field guide, and where the player was if they were off the decks. A base's `Summary` counts it the same
way, by cells, machines and residents; it is also what another player on the network is told of it (`net.ts`), and
the other bases are drawn from their kit (`outposts.ts`).

`game.save()` writes the base in play into `world.bases[active].save`, refreshes `world.shared` and the summary, and
calls `storeWorld`. It is called when the page is hidden or left, by Quit, by `dispose()`, and by the game itself at
moments of its own.

`loadWorld()` reads save 12, or 11 (the same shape, from before the player had a body), or 10 (one `Save` from
before there were bases, wrapped as a world of one base with `site: -1`). A save that cannot be read is copied aside
(`broken:12`), and the copy made before the last visit's first write (`bak:12`) is offered in its place. A world is
only offered to continue if some base in it has been played and has decks. One tab holds a world at a time
(`claimSave`, a Web Lock); another plays without saving. Small fields added since are optional in the types and
defaulted where they are read. One change has a step of its own: a world saved before the free builder (`v` under
`WORLD_VERSION`, or with no `v`) is carried over by `migrate.ts` as it is read, once: the quay becomes the starter
raft of the kit, kit parts that stood on a deck get a deck and pontoons under them, and the hex decks, their builds,
levels, upper decks, rooms and domes are refunded in credits.

## Tests, and where the seams are

- **Unit tests** import the pure modules directly. `tests/unit/setup.ts` stands in for the two globals a module
  touches as it loads (`location.search`, `localStorage`).
- **The browser suite** treats the game as a player does and reads `debug()`. It needs nothing from the source but
  `window.__game` and the `data-…` attributes the page already uses to find its own elements.
- What is between the two is `game.ts` itself: its rules for mood, paydays, the yard, how a tier is reached and what
  it gives, the body, and the fuel burned are reachable only with a scene and a page. Moving any of them into a module
  of the first kind is what would make them unit-testable.
