# Splitting `game.ts`

A plan for realignment 2 in `docs/direction.md` (section 4): split `src/game/game.ts` by system so that each change
touches one small file, and `game.ts` only wires the systems together. Section 6 of that document sets the target:
`game.ts` under 4,000 lines. This plan lands it at about 450.

Nothing here has been done yet. It is a plan, written from the code.

**The snapshot.** All line numbers below come from a copy of `game.ts` taken on 2026-12-11 while seven agents were
editing it. That copy was 10,439 lines, with about 1,400 lines added and 700 removed since `HEAD`. The numbers will
drift within hours, so every region is also named by the functions at its edges. Search for those names, not the
numbers. The counts come from a script that matches names. Short names such as `at`, `size` and `put` are also used as
locals, so they inflate the cross-reference counts slightly. Treat the counts as a map, not a proof.

## 1. What is in `game.ts` now

The file has four parts:

- **Lines 1–426:** about 75 imports, about 20 module-level constants, and the types the rest of the app imports
  (`Save`, `FuelView`, `Act`, `Ui`, `Feel`, `Start`, `PeerSeen`). One of those constants, `QUERY`, reads
  `location.search` as the module loads.
- **Lines 427–8542:** the body of `createGame`. It holds 866 declarations at the closure's top level: 178 `let`s and 676
  `const`s. There are no `function` statements; every helper is an arrow function.
- **Lines 8543–10437:** the returned object, with 230 members:
  - `tick` (301 lines);
  - `debug()` (81 lines);
  - 129 `test…` hooks (628 lines in all);
  - about 100 public methods for the page (about 640 lines). The largest are `showPeers`, `dispose`, `hover`,
    `presence`, `cheat`, `explain` and `chart`.
- **Line 10439:** `export type Game = ReturnType<typeof createGame>`.

Only 18 sections have a `// ──` divider, so the regions below were drawn from what the declarations do.

### 1.1 The regions

"Reads" lists the regions whose names a region uses. "Called by" counts how many other regions use its names. A
region with few callers is a leaf, and leaves are cheap to move.

| #   | Lines (snapshot) | Count | Edges (search for)         | What it does                                                                                                                              | State it owns                                                                                                                                                             | Reads                                   | Called by                            |
| --- | ---------------- | ----: | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------------------------------------ |
| A   | 428–479          |    52 | `world` … `hand`           | Opening: `knock`/`audio`, `adrift`, `spawnLife`, `here`/`map`, origin and seas, models, bodies, the hand                                  | `gone`, `here`, `seaNow`, `ambient`, `adrift` (a mutable const)                                                                                                           | –                                       | all 40 regions                       |
| B   | 480–534          |    55 | `workTool` … `wreckAt`     | The solid world: `solidFrom`, `solid`, `ground`, `walled`, `landBottom`, `solidUnder`, `keepOut`                                          | `buildTopAt`, `mythGround`, `dugRef`, `caveRef` (late-bound links)                                                                                                        | A, C, H                                 | 25 regions                           |
| C   | 535–672          |   138 | `villageLift` … `villages` | Village squares: making, placing and roaming them, `allVillages`, `villageViews`                                                          | `villageSkew`, `roamedAt`, `villageLog`                                                                                                                                   | A, E, F, H, O, T                        | 9                                    |
| D   | 673–722          |    50 | `finds` … `townMood`       | Sea life and legends: harvest, lurkers, pelagic, myth, vista, `lifeAround`, `mythAround`                                                  | `mythSaid`, `stormNow`                                                                                                                                                    | A, B, E, F, H                           | 21                                   |
| E   | 723–870          |   148 | `credits` … `startVessel`  | **The shared state.** The purse, day, taxes, the seabed's builds, the story, timers, weather, the boats                                   | 37 `let`s (`credits`, `day`, `cycle`, `time`, `dirty`, `weather`, `calm`, `below`, `above`, …) and `sunk`, `boats`, `tugs`, `renown`, `timers`, `story`, `bed`, `hoppers` | A, F, H                                 | 38 (H 25, I 30, AN 33, AO 25, AP 43) |
| F   | 871–1028         |   158 | `me` … `capsize`           | **The player, `me`** (48 fields), settlers, fires, the chart seen, the shark fight's numbers, hitstop                                     | `me`, `settlers`, `lent`, `warmth`, `hitstop`, `tipping`, `racePace`, `fight`, `fires`, `seen`                                                                            | A, E, H, P, AB                          | 37                                   |
| G   | 1029–1150        |   122 | `chestShape` … `chestAct`  | Chests put down anywhere                                                                                                                  | `chests` (array)                                                                                                                                                          | A, B, E, F, H, O, R, S, N               | **4** (N, AH, AL, AP)                |
| H   | 1151–1281        |   131 | `rightBoat` … `homeSpot`   | The base as numbers: crew, guests, `rateBed`, `census`, `baseNow`, size and `settle`, `raft`, `follow`                                    | `flow`, `grownBy`, `small`, `kitBox`, `homeSpot`, `guests`                                                                                                                | A, E, F                                 | 37                                   |
| I1  | 1282–1420        |  ~140 | `smooth` … `drive`         | **Drift**: the current, anchors, the land in the way, `slide` (rebasing) and `rate`                                                       | `way`, `push`                                                                                                                                                             | A, B, E, F, H, …                        | many                                 |
| I2  | 1420–1677        |  ~255 | `driftNow` … `feel`        | Anchors, tying up, fishing (`cast`, `netOut`), pumps, payday, rates, mood (`pressures`, `deserved`), `leave`                              | –                                                                                                                                                                         | 16 regions                              | many                                 |
| J   | 1678–1765        |    88 | `sail` … `happy`           | The player's own boat lying off, whistled for (`sail`, `hang`)                                                                            | `tellingItems`                                                                                                                                                            | B, D, E, F, H, I, Z                     | 6                                    |
| K   | 1766–1921        |   156 | `answerBeat` … `waveLands` | Cards (`answerBeat`, `showBeat`, `tell`), disasters, the omen and the tidal wave                                                          | `pendingLore`, `omen`                                                                                                                                                     | A, E, F, H, J, O, Z, AM                 | 7                                    |
| L   | 1922–2145        |   224 | `seaChecked` … `under`     | The seas (`seaTick`, `seaMap`, `seasCharted`), forecast, storm, lights (`shine`), gloom                                                   | `seaChecked`, `glassNow`, `weatherFx`, `nextThunder`, `litNow`, `gloom`                                                                                                   | 17 regions                              | 6                                    |
| M   | 2146–2200        |    55 | `person` … `books`         | Residents' cards and favours                                                                                                              | –                                                                                                                                                                         | 10 regions                              | **2**                                |
| N   | 2201–2292        |    92 | `persist`                  | **The save writer**: builds `Save` and `world.body` and the rest, then `storeWorld`                                                       | `unsaved`                                                                                                                                                                 | 13 regions (about 60 fields)            | 7                                    |
| O   | 2293–2525        |   233 | `kept` … `eat`             | **The body**: `body`, `kit`, bag and store (`have`, `draw`, `put`), `living`, `todo`, errands, first hour, practice goals, pay, sell, eat | `todoAt`, `gymFrom`, `gymAt`, `gymBuilt`                                                                                                                                  | A, E, F, R, S, T, Z, AA                 | 34                                   |
| P   | 2526–2940        |   415 | `eyeAt` … `hold`           | Into the water and out: ledges, vaults, `jump`, `climbOut`, `shoreSpot`, `gather`, `labour`, `loseLife`, `wake`                           | `eyeLift`, `strewn`, `fade`                                                                                                                                               | 12 regions                              | 20                                   |
| Q   | 2941–3049        |   109 | `tanks` … `VIEW_HALF`      | Fuel tanks and cans, `embark`, `walk`/`swim` input, `slideAlong`, the craft's constants                                                   | `ownKind`                                                                                                                                                                 | B, E, F, H, I, O, P, S                  | 12                                   |
| R   | 3050–3445        |   396 | `kitWorks` … `built`       | Works and the dig field, caves, the work tool (`stroke`, `sink`, `workTick`), pumps and pools, home and the kit box                       | `workCharge`, `pumpsAt`, `poolsAt`, `kitBoxAt`, `homeAt`, `builtAt`, `built`                                                                                              | 11 regions                              | 25                                   |
| S   | 3446–3539        |    94 | `GRID` … `lookedAt`        | Block geometry and shaders, `pieces`, `belowSlide`                                                                                        | `blocksDrawn`, `freeBuild`, `lookedAt`                                                                                                                                    | A, B, E, F, H, L, R, AB                 | 18                                   |
| T   | 3540–3679        |   140 | `guide` … `spotAnimals`    | The field guide; `createVillageLife` wiring; relics and feats                                                                             | `toldAt`                                                                                                                                                                  | 10 regions                              | 14                                   |
| U   | 3680–3834        |   155 | `scope` … `scopeTell`      | **The telescope**                                                                                                                         | `peerNames`, `scope`                                                                                                                                                      | 14 regions, read-only                   | **5** (AH, AL, AN, AO, AP)           |
| V   | 3835–4257        |   423 | `WARM` … `freeYaw`         | Reef growths, `kitOf`, friends' builds, `drawBlocks`, the bar, the ghost and the preview, facing                                          | `building`, `fineTurn`, `barAt`, `lastPut`, `partBuiltAt`                                                                                                                 | 12 regions                              | 13                                   |
| W   | 4258–4482        |   225 | `plans` … `bedAlong`       | **Builder drones** (wiring for `drones.ts`)                                                                                               | `docksAt`, `poweredAt`, `nightShare`, `noSquid`, `markSaid`, `followed`, `droneBuilt`                                                                                     | 12 regions (Y's pay functions included) | 9                                    |
| X   | 4483–4655        |   173 | `BASE_SITE` … `occupied`   | Aiming a part: `spotFor`, `terrainAt`, `aimBlock`                                                                                         | `aimedAt`, `aimedSite`, `aimedHit`                                                                                                                                        | 10 regions                              | 4                                    |
| Y   | 4656–5015        |   360 | `partPrice` … `standAt`    | Costs, machine marks, `putPart`, `placeBlock`, `digBlock`, `fillBlock`, `undoBlock`, `copyBlock`, settling                                | `laying`                                                                                                                                                                  | 13 regions                              | 5                                    |
| Z   | 5016–5239        |   224 | `tallyAt` … `partHere`     | `kitTally`, part spots, washing, hoppers, cleats                                                                                          | `tally`, `spotsAt`                                                                                                                                                        | 10 regions                              | 12                                   |
| AA  | 5240–5427        |   188 | `trash` … `layFire`        | Rubbish and clearing it, the cranes on builds, crates, the bench and the bunk, fires and lights                                           | `craneUntil`, `passing`                                                                                                                                                   | 15 regions                              | 13                                   |
| AB  | 5428–5638        |   211 | `BEDTIME` … `make`         | Sleep, lending, the shark fight (`strike`, `armCue`, `fendArm`), `make` at the bench                                                      | `sleptIn`                                                                                                                                                                 | 13 regions                              | 13                                   |
| AC  | 5639–6004        |   366 | `CRANE` … `helmWord`       | The tug's crane, its fittings, `helmState`, eye tilt, `fitOut`, `tend` (the per-frame upkeep), the wind                                   | `trawled`, `gripsSeen`, `crane`, `hookRing`, `fogAt`, `coldSaid`, `gutterSaid`, `subSaid`, `subPitch`                                                                     | 16 regions                              | 10                                   |
| AD  | 6005–6303        |   299 | `spray` … `canChange`      | Spray, the arena and flares (soaking games), freight and cargo, bubbles                                                                   | `scooped`, `arena`, `shotAt`, `stalled`, `freight`, `bubbleDue`, `shove`, `flares`, `bubbles`                                                                             | 11 regions                              | 8                                    |
| AE  | 6304–6596        |   293 | `sunNow` … `fuelDebug`     | **Fuel at the helm and at the base**: burning, warning, filling up, cans, the village pump, a tow home                                    | `motorNow`, `pumping`, `warned`                                                                                                                                           | 13 regions                              | 7                                    |
| AF  | 6597–6665        |    69 | `spares` … `changeBoat`    | Boats left lying on the water; changing boat                                                                                              | `spares`                                                                                                                                                                  | 9 regions                               | 6                                    |
| AG  | 6666–6841        |   176 | `left0` … `planted`        | The goal line, hoards, finding villages, caches, other players (`peers`, `spy`, beacons)                                                  | `spy`, `townSaid`, `modsSaid`, `peers`                                                                                                                                    | 16 regions                              | 9                                    |
| AH  | 6842–7077        |   236 | `act`                      | **The key dispatcher**: about 60 `if (what === …)` in a strict order of precedence                                                        | –                                                                                                                                                                         | 22 regions                              | many                                 |
| AI  | 7078–7152        |    75 | `ring` … `letGo`           | A friend rings; `moveEye`; letting go of a fin                                                                                            | `puffs`                                                                                                                                                                   | 7 regions                               | 6                                    |
| AJ  | 7153–7391        |   239 | `swimStep`, `landStep`     | One frame in the water; one frame on land                                                                                                 | –                                                                                                                                                                         | 15 regions                              | **1** (AL)                           |
| AK  | 7392–7531        |   140 | `tripped` … `footWas`      | Steering to a mark, the pointer, `holdHelm`, `showBody`, `keepCreative`, the eye's lag                                                    | `steered`, `liftedForSpeed`, `wasWet`, `footEye`, `eyeLag`                                                                                                                | 15 regions                              | 10                                   |
| AL  | 7532–8268        |   737 | `live`                     | **The player's frame**: drawing builds, drones, work, villages, then ~440 lines of helm physics (`if (tug)`), then the prompts            | –                                                                                                                                                                         | 25 regions                              | 1 (`tick`)                           |
| AM  | 8269–8542        |   274 | `fleet` … `pictureAt`      | Fleet and taxes lists, `shore` (the land by day and night), `bodily`, `dawn`, `warning`, `soundscape`                                     | `lit`, `shoreNear`, `slept`, `hungry`, `hunted`, `wasNight`, `nightWas`, `pictureAt`                                                                                      | 18 regions                              | 19                                   |
| AN  | 8545–8883        |   341 | `tick`, `setTool`, `tap`   | **The frame**, in the order given in section 4.2                                                                                          | –                                                                                                                                                                         | 22 regions                              | the page                             |
| AO  | 8884–8964        |    81 | `debug`                    | What the browser suite reads: 50 keys, reaching into almost every region                                                                  | –                                                                                                                                                                         | 24 regions                              | the suite                            |
| AP  | 8965–10437       | 1,473 | `testShift` … `dispose`    | 129 test hooks and about 100 page methods                                                                                                 | –                                                                                                                                                                         | every region                            | the page and the suite               |

### 1.2 What the map says

- **Three regions are hubs.** Every other region reads A (`adrift`, `audio`, `world`, `map`), E (the 37 shared `let`s,
  `tugs`, `sunk`) and F (`me`). The most-used names in the file are:
  - `me`: 1,368 uses;
  - `adrift`: 417;
  - `audio`: 259;
  - `time`: 252;
  - `body`: 182;
  - `kitWorks`: 146;
  - `tugs`: 145;
  - `map`: 132;
  - `living`: 132.

  These are what the context object in section 2 has to carry.

- **`dirty = true` is written 79 times** from all over the file. It is how a system says "save me soon". It becomes
  `sim.touch()`.
- **Leaves.** These regions have few callers and move cheaply:
  - chests (G);
  - the telescope (U);
  - favours (M);
  - the swim and land steps (AJ, called only from `live`);
  - drones (W), apart from their use of Y's pay functions.
- **The two big functions are where the systems cross.** `live` (737 lines) and `tick` (301 lines) between them
  call almost every system once a frame. `act` (236 lines) and `debug` (81 lines) do the same for keys and for the
  suite.
- **Some state is already linked late.** `buildTopAt`, `mythGround`, `dugRef`, `caveRef`, `arena` and `spy` are
  `let`s that are filled in after the thing that reads them was made. The extracted modules will need the same thing,
  done on purpose.

## 2. The modules

### 2.1 The pattern for shared state

The game already has a pattern. Use it everywhere: **a factory takes a context and returns an object.**

- `createLiving(ctx)` in `living.ts`.
- `createVillageLife(scene, deps)` in `villagelife.ts`.
- `createSolid(src)` in `solid.ts`.
- `createMissions(saved, host)` in `missions.ts`.

Each of these takes a typed object of functions and a saved slice. `game.ts` already builds such objects, for
example the 25-field `createVillageLife` deps at `const life`, and `solidFrom`.

Every extracted module is `createX(sim, deps)`, with two arguments:

1. **`sim: Sim`**, one object made first in `createGame` and shared by every module. It holds:
   - what never changes: `scene`, `ui`, `audio`, `world`, `mode`, `climate`, `compact`, `query`;
   - the mutable shared state, as fields of objects that are never replaced:
     - `sim.state`: what is now `time`, `day`, `cycle`, `credits`, `weather`, `calm`, `below`, `above`, `size`;
     - `sim.me`: the player;
     - `sim.tugs`;
     - `sim.adrift`;
     - `sim.map`;
   - the shared services: `touch()` (was `dirty = true`), `gone()`, `timers`, `follow`, `raft`, `hand`, `bodies`,
     `models`, and the frame conversions `toWorld(x, z)` and `toTown(x, z)`.
2. **`deps`**, a narrow, typed object of the functions this module calls on other modules, for example
   `{ have, draw, put }` from the body. It is written out at the call site in `createGame`, so the graph between
   systems can be read in one place. Back-edges are thunks (`() => motion.letGo()`) and are resolved when they are
   called, not when the module is made.

Each module returns the same five things:

| Field                 | What it is                                                   |
| --------------------- | ------------------------------------------------------------ |
| its functions         | What other modules and `tick` call                           |
| `api`                 | Its members of the `Game` object, with their names unchanged |
| `hooks`               | Its `test…` members, with their names unchanged              |
| `debug()`             | Its keys of `debug()`                                        |
| `save()`, `dispose()` | Its slice of the save, and what it takes out of the scene    |

Why this shape:

- **Shared state lives in objects, never in exported `let`s.** A `let` that is exported or destructured is copied
  once and goes stale. `me`, `adrift`, `map` and `tugs` already work by reference for this reason. The 178 closure
  `let`s are either private to one module, which is most of them, or become fields of `sim.state`.
- **No module imports another wiring module.** Modules reach each other only through `deps`. This keeps the order in
  which they are made the only place cycles can happen, and `createGame` controls that order.
- **The pure modules stay pure.** `helm.ts`, `fuel.ts`, `dig.ts`, `drones.ts`, `blocks.ts` and `works.ts` keep the
  rules. The new files are wiring, and live in `src/game/sim/` so their names cannot clash with the pure modules
  (`sim/refuel.ts` beside `fuel.ts`, `sim/digging.ts` beside `dig.ts`).

**A bridge while `game.ts` still holds most of the code.** At first, `sim.state` is an object of getters and setters
over the closure's own `let`s, for example `get time() { return time }`. Nothing in `game.ts` has to be renamed for the
first extraction. Each step then moves the storage of whatever its module owns. Once `game.ts` no longer reads a field
directly, the getter becomes a plain field.

### 2.2 The modules

The line counts are estimates from the snapshot (±20%). Each count includes the module's share of the page methods,
the `test…` hooks and `debug()`.

| Module              | Takes                                                                                                                                                                                 | ~Lines | Interface (what it returns)                                                                                                                                                                     | State that moves with it                                                                                                                                                                                                         | Calls that stay across modules                                                                                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -----: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `game/types.ts`     | 202–426: `Save`, `FuelView`, `Act`, `Ui`, `Feel`, `Start`, `PeerSeen`                                                                                                                 |    225 | Types only. `game.ts` re-exports them, so `main.ts`, `ui/*`, `bases.ts`, `migrate.ts` and `tests/unit/bases.test.ts` need no change                                                             | –                                                                                                                                                                                                                                | –                                                                                                                                                                                                           |
| `sim/sim.ts`        | A; the `let`s and arrays of E and F; `knock`; timers; clock (`ticking`); `QUERY`                                                                                                      |    350 | `createSim(start): Sim`                                                                                                                                                                         | `time`, `day`, `cycle`, `credits`, `weather`, `calm`, `below`, `above`, `size`, `dirty`, `gone`; `me`, `tugs`, `boats`, `adrift`, `map`, `here`                                                                                  | None: everything reads it                                                                                                                                                                                   |
| `sim/world.ts`      | B; I1 (drift); L (seas, forecast, storm, lights, gloom); `soundscape`                                                                                                                 |    480 | `ground`, `walled`, `solidUnder`, `landBottom`, `keepOut`, `solid`; `drive(dt)`, `onShift(fn)`, `driftNow`, `holding`, `anchors`; `seaTick`, `forecast`, `storm`, `shine`, `under`; `look(dt)`  | `solidFrom`, `way`, `push`, `anchorsUp`, `seaChecked`, `glassNow`, `weatherFx`, `nextThunder`, `litNow`, `gloom`, `seasKnown`, `seaNow`; the late links `dugRef`, `caveRef`, `buildTopAt`, `mythGround` become `link…()` setters | Digging, structures, peers and sealife register their solids. Vessels, motion and drones call `ground` and `solidUnder`. Every system with world-placed meshes registers `onShift`                          |
| `sim/body.ts`       | O; sleep, `wakeUp`, `lend`, `eat` and `make` from AB; `bodily`, `dawn`, `warning` from AM; `tend`; the `meters` block of `tick`                                                       |    560 | `body`, `kit`, `have`, `draw`, `put`, `carried`, `stow`, `sell`, `pay`, `afford`; `sleep`, `eat`, `make`; `tick(dt)`; `living`, `todo`                                                          | `kept`, `body`, `living`, `todo`, `todoAt`, the practice goals, `sleptIn`, `slept`, `hungry`, `warmth`, `frozen`                                                                                                                 | Nearly every module calls the bag (`have`, `draw`, `put`). The body calls `world.under`, and `motion.loseLife` as a thunk                                                                                   |
| `sim/motion.ts`     | P, AJ, AI (`moveEye`, `letGo`), `walk`/`swim`/`slideAlong` from Q; `showBody`, `keepCreative` and the eye's lag from AK; the eye and camera block of `tick`                           |    880 | `swimStep`, `landStep`, `jump`, `climbOut`, `gather`, `loseLife`, `wake`; `eye(dt, look)`, which returns `{ view, look }`; `swimmer()`                                                          | `eyeAt`, `eyeLift`, `strewn`, `fade`, `footEye`, `eyeLag`, `footWas`, `wasWet`, `puffs`, `tripped`, `edgeSeen`, `jumpAsked`, `exhale`, `podAir`, `vaulted`                                                                       | Reads world, body, digging (`stroke`, `sink`, `caveSwim`) and structures (`inPeerRoom`, `facing`). Vessels call `embark`/`letGo`; sealife calls `loseLife`                                                  |
| `sim/vessels.ts`    | J; `embark` and the craft constants from Q; capsize from F; the crane, `helmState` and `fitOut` from AC; AD; AF; steering and `holdHelm` from AK; the `if (tug)` helm block of `live` |  1,350 | `helmStep(dt, ix, iy)`, `sail(dt)`, `embark`, `changeBoat`, `chooseBoat`, `takeVessel`, `craneTarget`, `helmNow`; `atHelm`, `aboard`                                                            | `tipping`, `landedBadly`, `longestAir`, `stormForce`, `racePace`, `trawled`, `crane`, `hookRing`, `gripsSeen`, `lefty`, `subSaid`, `subPitch`, `spares`, `flares`, `bubbles`, `freight`, `shove`, `stalled`                      | Calls refuel (`runMotor` via `tankOf`), world (`ground`, the sea's height) and motion (`letGo` when going over the side). Can be cut in two later: helm physics, and boat-work (crane, trawl, cargo, spray) |
| `sim/refuel.ts`     | `tanks`, `tankOf`, `fuelStore`, `cans`, `hasBoat`, `fitOwn`, `fuelState` from Q; AE                                                                                                   |    360 | `tankOf`, `fuelTick(dt)`, `fuelWarn`, `fuelKeys()`, `fillUp`, `fillCan`, `pressFuel`, `takeFuel`, `villageFuel`, `towHome`; `api.fuel`; `save()` (the `fuel` slice of `world.body`)             | `motorNow`, `pumping`, `warned`, `fuelKept`, `givenBoats`, `ownKind`                                                                                                                                                             | Reads `me`, `tugs`, `homeSpot`, the bag (`have`, `draw`) and `spares` from vessels. `act` calls four of its functions                                                                                       |
| `sim/build.ts`      | X; Y; the bar, the ghost and the preview from V; `kitWorks`, home and the kit box from R; the builder methods                                                                         |    950 | `aimBlock`, `placeBlock`, `digBlock`, `fillBlock`, `undoBlock`, `copyBlock`, `putPart`, `payPart`, `refundPart`, `partPrice`; `bar*`, `builder*`, `pickBlock`; `tick(dt)` (`settleStep`, `lay`) | `building`, `making`, `fineTurn`, `bar`, `barAt`, `lastPut`, `partBuiltAt`, `undone`, `laying`, `aimedAt`, `aimedSite`, `aimedHit`, `marks`                                                                                      | Drones call the pay functions. Structures draw. Motion reads `facing`. `act` calls place, dig and upgrade                                                                                                   |
| `sim/structures.ts` | S; `kitOf`, friends' builds and `drawBlocks` from V; Z; the cranes on builds from AA                                                                                                  |    540 | `drawBlocks()`, `placeBuilds()`, `pieces`, `blockLift`, `footLift`, `kitTally()`, `partHere`, `cleatBerth`, `hopperHere`, `haulHopper`, `workCranes(dt)`                                        | `pieces`, `planPieces`, `blocksDrawn`, `freeBuild`, `peerBuilds`, `tally`, `spotsAt`, `hoppers`, `craneHooks`, `craneUntil`                                                                                                      | Registers the "base" standing with world. Town reads `kitTally`. Vessels read `cleatBerth`                                                                                                                  |
| `sim/digging.ts`    | The dig field, caves, the work tool, pumps and pools from R                                                                                                                           |    380 | `digField`, `workTick(dt)`, `stroke`, `sink`, `caveSwim`, `pickWork`, `workKeys`, `openDoor`; `api.workHold`, `holdTool`; `save()` (`dig`, `caves`, `flooded`, `charge`)                        | `workTool`, `workCharge`, `working`, `pumpsAt`, `pumpParts`, `poolsAt`, `poolsKey`, `caveRef`                                                                                                                                    | Registers `dug` and `carved` with world. Motion calls `stroke`, `sink` and `caveSwim`                                                                                                                       |
| `sim/drones.ts`     | W                                                                                                                                                                                     |    260 | `runDrones(dt)`, `markPart`, `buyDrone`, `dockHere`, `markKeys`, `followNext`; `save()` (`rovs`)                                                                                                | `rovFleet`, `droneView`, `docksAt`, `poweredAt`, `nightShare`, `noSquid`, `markSaid`, `followed`, `droneBuilt`                                                                                                                   | Reads build's pay functions and aim helpers (`siteOf`, `begin`, `BASE_SITE`)                                                                                                                                |
| `sim/sealife.ts`    | D; the field guide and `spotAnimals` from T; `spawnLife`; the shark fight (`strike`, `armCue`, `fendArm`, `fight`) from AB and F; `sharkStage`, `bitten`, `podStage`                  |    480 | `tick(dt, night)`, `guide`, `enter`, `strike`, `fendArm`, `fightCue`; the creature hooks the page passes to `createCreatures`                                                                   | `finds`, `lurkers`, `pelagic`, `myth`, `vista`, `mythSaid`, `stormNow`, `guide`, `toTell`, `toldAt`, `relics`, `feats`, `fight`, `hitstop` (or put it in sim)                                                                    | Calls motion's `loseLife` and the body. Registers the isle with world, and `onShift` for `finds` and `lurkers`                                                                                              |
| `sim/telescope.ts`  | U; `scopeTick`, `scopeTell` and the narrowed view from the end of `tick`                                                                                                              |    200 | `tick(dt): lifting`, `tell()`, `view(cam)`, `can()`; `api.telescope*`; `hooks.testTelescope`; `debug().telescope`                                                                               | `scope`, `peerNames`                                                                                                                                                                                                             | Read-only: it reads sealife, villages, `spares` and the hand                                                                                                                                                |
| `sim/villages.ts`   | C; the `createVillageLife` wiring from T; M; G (chests); hoards, caches and `visitVillages` from AG; `missions`, `journal`, `testVillager…`                                           |    680 | `villages`, `life`, `allVillages`, `roam()`, `tick(dt)`, `villageHere`, `takeCache`, `takeHoard`, `chestAct`, `placeChests`; `save()` (`villages`, `quests`, `chests`)                          | `villageLog`, `villageSkew`, `roamedAt`, `villageViews`, `chests`, `hoardsTaken`                                                                                                                                                 | Registers the village solids with world. Refuel calls the village pump. `act` calls cache, hoard and chest                                                                                                  |
| `sim/town.ts`       | H; I2 (fishing, payday, mood); K; trash, crates, the bench and bunk, and fires from AA; `fleet` and `taxes` from AM; `setTax`                                                         |    820 | `payday`, `tick(dt)` (flurry, `hanging`, guests), `tell`, `disaster`, `runOmen`, `baseNow`, `flow`, `cast`, `cleanUp`, `layFire`; `save()`                                                      | `credits`†, `tax`, `fishTax`, `mineTax`, `churn`, `rested`, `flurry`, `residents`, `settlers`, `townMood`, `larder`, `story`, `telling`, `omen`, `fires`, `guests`, `hanging`, `lent`                                            | Direction section 4 proposes cutting the town economy. **Decide that first.** If it is cut, delete this region instead of moving it                                                                         |
| `sim/peers.ts`      | `crewPeer`, `peers`, `spy` and beacons from AG; the arena and soaking from AD; `presence`, `showPeers`                                                                                |    330 | `presence(...)`, `showPeers(...)`, `arena`, `soaked`; `dispose()`                                                                                                                               | `peers`, `spy`, `arena`, `shotAt`, `townSaid`, `modsSaid`, `beaconLit`                                                                                                                                                           | Registers the "base" standing (friends' builds) with world. Vessels read `shove`                                                                                                                            |
| `sim/save.ts`       | N                                                                                                                                                                                     |    150 | `persist()`, which builds `Save` and the world fields from each module's `save()`; `unsaved`                                                                                                    | `unsaved`, `lastSave`                                                                                                                                                                                                            | Calls every module's `save()`                                                                                                                                                                               |
| `sim/input.ts`      | AH (`act`); `tap`; `hover`, `explain`, `describe`, `chart`, `journal`, `tech`, `learn`; the prompt block at the end of `live`                                                         |    900 | `act(what)`, `tap`, `hover`, `prompts()`; the page's list methods                                                                                                                               | None of its own                                                                                                                                                                                                                  | Calls everything. That is its job                                                                                                                                                                           |
| `game.ts`           | `createGame`, `tick`, `testRun`, the `debug()` composer, `dispose`                                                                                                                    |   ~450 | `Game`, unchanged                                                                                                                                                                               | `hitstop`, `traumaWas`                                                                                                                                                                                                           | –                                                                                                                                                                                                           |

† `credits` is paid in and out by many systems: village trade, refuel, the bench, drones. It belongs on `sim.state`
whoever owns payday.

That is 15 system modules plus four files of plumbing (`types`, `sim`, `save`, `input`). Three merges would bring
it to 12, if fewer files are wanted:

- telescope into sealife;
- refuel into vessels;
- peers into vessels.

They are listed apart here because each is a safe, separate step.

### 2.3 The slimmed `createGame`

```ts
// prettier-ignore
export const createGame = (start: Start) => {
  const sim = createSim(start); // shared state, frame, clock, touch(), the ui/audio wrappers
  const world = createWorld(sim); // solid, ground, drift and its rebasing, seas, weather, light
  const body = createBody(sim, { under: world.under });
  const structures = createStructures(sim, { world, body });
  const build = createBuild(sim, { world, body, structures });
  const digging = createDigging(sim, { world, body, build });
  const drones = createDrones(sim, { world, body, build });
  const refuel = createRefuel(sim, { body, spares: () => vessels.spares });
  const vessels = createVessels(sim, { world, body, refuel, structures, letGo: () => motion.letGo() });
  const motion = createMotion(sim, { world, body, vessels, digging, structures });
  const life = createSeaLife(sim, { world, body, loseLife: motion.loseLife });
  const villages = createVillages(sim, { world, body, vessels });
  const town = createTown(sim, { world, body, structures, villages });
  const scope = createTelescope(sim, { life, villages, vessels });
  const peers = createPeers(sim, { world, structures, vessels });
  const all = { world, body, structures, build, digging, drones, refuel, vessels, motion, life, villages, town, scope, peers };
  const save = createSave(sim, all);
  const input = createInput(sim, all);
  const tick = createTick(sim, all, input, save); // the fixed order of section 4.2, written out
  return { tick, ...input.api, ...save.api, ...apis(all), ...hooks(all, tick), debug: () => debugOf(sim, all), dispose: () => disposeAll(sim, all, save) };
};
```

`apis(all)`, `hooks(all)` and `debugOf` spread each module's members into the one object. In development they throw on
a name given twice. `Game` stays `ReturnType<typeof createGame>`, so every caller in `src/ui` and `main.ts` keeps type
checking against it.

## 3. Order, tests and the hooks

### 3.1 Before any extraction: freeze the surface (step 0, about half a day)

1. **Move the types** (202–426) to `game/types.ts` and re-export them from `game.ts`. Nothing outside changes.
2. **Write the surface down.** Commit two lists, for example in `scripts/play/lib/surface.json`:
   - every key of `window.__game()`;
   - the key tree of `debug()` to two levels (`swimmer.wet`, `boat.fuel`, …).

   Add one scenario, `safety/surface`, that fails on any difference. The browser suite uses 129 `test…` hooks. Four of
   them are used very heavily:
   - `testRun`: 704 uses;
   - `testDrive`: 129 uses;
   - `testNight`: 115 uses;
   - `testBlocks`: 115 uses.

   The `.mjs` scenarios are not type checked, so a renamed hook would only show up as a failing scenario somewhere
   else. With the list, a change to the surface is a reviewed edit of one file. A search by name finds 14 members that
   no scenario, no file in `src/ui` and not `main.ts` uses. They are candidates to drop with the safe cuts:

   | Unused members                                                                                                               |
   | ---------------------------------------------------------------------------------------------------------------------------- |
   | `describe`, `hurryCall`, `takeFuel`, `telescopeUp`, `workTool`                                                               |
   | `testCast`, `testCollect`, `testFace`, `testFire`, `testFreeBuild`, `testLifeAt`, `testScreen`, `testShallows`, `testWarmth` |

   `testScreen` is already on direction section 4's list.

3. **Remove `this.`** from the returned object. There are 10 uses: `this.testRun`, `this.tick`, `this.focus`,
   `this.builderPick` and `this.barStep`. Call them directly instead. A member spread in from a module, or taken off
   the object, has no `this`.
4. **Make the `sim` bridge.** Build the object of section 2.1 inside `createGame`, with getters over the existing
   `let`s. Change no behaviour.
5. **Add `debug().objects` to a scenario.** It counts the scene's children, and nothing checks it today. Quit, Continue,
   then compare the count with the one before. This catches a `dispose` that a move forgot.
6. **Take a baseline.** Run `npm run check`, which runs typecheck, lint, format, unit tests, build and the suite on the
   built bundle. Record the scenarios that already fail, so later steps are judged against them.

### 3.2 The extractions

Each step does the following:

- moves code verbatim (move, don't improve), with the module's page methods, `test…` hooks and `debug()` keys;
- runs `npm run typecheck && npm run lint && npm test`;
- runs the groups listed for the step with `npm run test:play -- <groups>`;
- runs the full `npm run test:play -- --build` before its commit. `--build` tests a fixed bundle that other agents'
  saves cannot change mid-run.

Review a step with `git diff --color-moved=zebra`: a clean move shows almost no plain added lines.

| Step | Module                                        | Why this place                                                                                                                                                                      | Browser groups to run (`npm run test:play -- …`)                                                                                                                                                         | Unit tests                                                                                                                  | Time               |
| ---: | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------ |
|    1 | **telescope**                                 | A leaf: 5 callers, and it only reads the world. It proves the `sim` bridge, the `api`/`hooks`/`debug` spreading, and a module stepped from the camera block of `tick`               | `telescope/ picker/ feel/`                                                                                                                                                                               | `telescope.test.ts`                                                                                                         | 2 h                |
|    2 | **chests**, as the start of `sim/villages.ts` | A leaf with 4 callers. It proves the save slice (`world.chests`), `dispose` (`chests.length = 0` and the meshes), and a handler in `act`                                            | `colonist/chests reef/ dig/ world/save safety/save-file`                                                                                                                                                 | `chests.test.ts`, `bases.test.ts`                                                                                           | 2 h                |
|    3 | **refuel**                                    | A clear seam: the pure `fuel.ts` is beside it, the save slice is `world.body.fuel`, and seven scenarios already cover it. It proves `deps` with a back-edge (`spares`)              | `fuel/ colonist/fleet colonist/vehicles base/ iface/`                                                                                                                                                    | `fuel.test.ts`                                                                                                              | 3–4 h              |
|    4 | drones                                        | A self-contained wiring of `drones.ts`. It needs build's pay functions as `deps`                                                                                                    | `drones/ structures/ colonist/below-build`                                                                                                                                                               | `drones.test.ts`                                                                                                            | 3 h                |
|    5 | digging                                       | It owns its save slice and registers `dug` and `carved` with the solid world, which is a rehearsal for step 7                                                                       | `dig/ caves/ solid/ karst/ beach/`                                                                                                                                                                       | `dig.test.ts`, `caves.test.ts`, `landdig.test.ts`                                                                           | 4 h                |
|    6 | save                                          | `persist` becomes an assembler of the modules' `save()` slices. After this step the shape of a save is unit-testable: give it stand-in slices and compare the result with a fixture | `safety/ world/save world/quit core/old-saves structures/old-save drones/reload clock/`                                                                                                                  | `bases.test.ts`, `migrate.test.ts`, and a new round-trip test                                                               | 3 h                |
|    7 | **world**: solid, drift, seas, weather, light | **The highest value.** Realignment 1 ("one solid world") is built on this module, and drift rebasing gets one owner and an `onShift` registry. Medium risk: 25 regions call it      | `world/ solid/ seas/ storm/ sky/ karst/ beach/ feet/ life/ views/`                                                                                                                                       | `solid.test.ts`, `biomes.test.ts`, `world.test.ts`, `atlas.test.ts`, `storm.test.ts`                                        | 1 day              |
|    8 | sealife                                       | Wiring and the field guide. The shark fight needs care around `hitstop`                                                                                                             | `wildlife/ life/ ecology/ reef/ myth/ colonist/shark colonist/shark-counter colonist/dolphins telescope/whale`                                                                                           | `fieldguide.test.ts`, `pelagic.test.ts`, `ecology.test.ts`, `myth.test.ts`                                                  | 4 h                |
|    9 | villages (and favours)                        | Already half-split through `createVillageLife`                                                                                                                                      | `villages/ colonist/villages colonist/villagers onboard/`                                                                                                                                                | `villagelife.test.ts`, `missions.test.ts`, `villages.test.ts`, `npcs.test.ts`                                               | 1 day              |
|   10 | town, or delete it                            | Decide the cut in direction section 4 first. A cut makes this step a deletion                                                                                                       | `base/ core/ onboard/ clock/ colonist/cleanup`                                                                                                                                                           | `economy.test.ts`, `trash.test.ts`, `story.test.ts`                                                                         | 1 day (2 h if cut) |
|   11 | build, then structures                        | Large and busy: V and Y have 18 and 13 callers. Do it as two commits                                                                                                                | `structures/ colonist/builder colonist/hotbar colonist/hotbar-house colonist/pieces colonist/walkway colonist/below-build colonist/build-on-ground picker/ phone/ base/ solid/kit net/`                  | `blocks.test.ts`, `works.test.ts`, `machines.test.ts`                                                                       | 2 days             |
|   12 | body                                          | Many callers, but they use few functions: the bag, `kit` and `living`                                                                                                               | `colonist/ core/last-life onboard/ feel/ audio/`                                                                                                                                                         | `living.test.ts`, `survive.test.ts`, `todo.test.ts`                                                                         | 1 day              |
|   13 | vessels, then peers                           | The ~440-line helm block inside `live` moves whole into `helmStep`                                                                                                                  | `vessels/ aircraft/ fuel/ storm/ net/ colonist/helm colonist/boats colonist/capsize colonist/take-off colonist/airtime colonist/shove colonist/race colonist/together colonist/games colonist/auto-view` | `helm.test.ts`, `aero.test.ts`, `hovercraft.test.ts`, `beriev.test.ts`, `airships.test.ts`, `race.test.ts`, `match.test.ts` | 2 days             |
|   14 | motion                                        | The swim and land steps, and the eye and camera block. It touches what every scenario does, so run the full suite twice                                                             | everything                                                                                                                                                                                               | `motion.test.ts`, `follow.test.ts`                                                                                          | 1.5 days           |
|   15 | input, `tick` and the end of `game.ts`        | `act`, `tap`, `hover`, the prompts and `debug()`. What is left is the wiring                                                                                                        | everything, with `phone/` and `phonescreens/`                                                                                                                                                            | `keys.test.ts`, `touch.test.ts`                                                                                             | 1 day              |

**In total**, about 12–14 working days, done one step at a time. Each step edits `game.ts`, so two steps run side by
side will conflict. With other agents still working in the file, each step should do the following:

1. announce a short freeze of `game.ts`;
2. rebase onto the latest work;
3. move the code;
4. run the step's groups;
5. commit;
6. lift the freeze.

That makes each step a window of a few hours. When none is open, other work goes on as now.

### 3.3 Keeping the `test…` hooks and `debug()` stable

- **The names never change during the split.** Each module returns `hooks: { testTelescope, … }` and `createGame`
  spreads them. The surface list (step 0) fails the suite if one goes missing or gains a twin.
- **A hook moves with the state it touches.** For example:
  - `testDrift` writes `adrift`, so it moves to `world`;
  - `testCredits` writes `credits`, so it stays with `sim`;
  - `testFuel` moves to `refuel`.

  A hook that reaches into two modules stays in `game.ts` and calls both through their interfaces.

- **`testRun` stays in `game.ts`.** It drives `tick` and `creatures.tick` together, and the suite uses it 704 times.
- **`debug()` keeps its keys.** Each module provides its own key, so `telescope: scope.debug()`. Some keys mix systems:
  - `swimmer` reads world's `gloom` and motion's `eyeAt`;
  - `boat` reads vessels and refuel;
  - `drift` reads world and town.

  These are built in `debugOf` from the modules' getters, in the same shape.

- **The page's members are checked by TypeScript.** `Game` is inferred, so a member that `main.ts` or `src/ui/*.ts`
  uses (about 80 of them) and that goes missing stops `npm run typecheck`.

## 4. Hazards

### 4.1 Closure captures

- **A `let` exported is a copy.** Today every function sees the current `time`, `credits`, `weather` and `below`,
  because it closes over the variable. A module given `time` as a value, or one that writes
  `const { time } = sim.state`, sees the value it was given forever.
  - Shared values live on `sim.state` and are always read as `sim.state.time`.
  - Add a lint rule, or a review rule, against destructuring `sim.state`.
- **Functions handed out when a module is made.** Several modules are given callbacks while they are being made:
  - `createHarvest` gets `wreck: wreckAt`;
  - `createVillageLife` gets 25 lambdas;
  - `createRenown` gets a callback that calls `ui`;
  - `solidFrom` holds lambdas over `dugRef`, `caveRef`, `peerGround` and `mythGround`;
  - the page gives the creatures hooks through `game.swimmer()`, `sharkStage`, `bitten` and `podStage`.

  Each of these must still point at the live object once the code has moved. A thunk that refers to a module made
  later is fine, as long as it is not called before that module exists. If it is called while modules are still being
  made, it throws a `ReferenceError` (the temporal dead zone). The order of section 2.3 avoids this. Every back-edge is
  written as `() => later.fn()`, never `later.fn`.

- **Late links are `let`s today.** `buildTopAt`, `mythGround`, `dugRef`, `caveRef`, `arena` and `spy` are filled in
  further down the closure. Give them explicit setters on the owner, such as `world.linkDug(field)`, so the link is
  visible and typed, not a `let` set from afar.
- **`gone`.** After `dispose`, nothing may touch the game. `persist` checks `gone`, and `timers.clear()` drops what was
  waiting. Every module that keeps a timer or an asynchronous load (the models, the hand) must check `sim.gone()`.

### 4.2 The order of the frame

`tick` does these things in this order (snapshot lines 8545–8846). Several later steps read what earlier steps have
just changed. The new `createTick` must call the same things in the same order. Write the list out in it as a comment
block, and do not reorder it in the same commit as a move.

1. **Clamp and hold.** `dt` is clamped to `MAX_STEP`. The hitstop is worked out from `follow.trauma()`, and the clock
   skips what the hold takes.
2. **The clock.** `time = ticking.at(now, dt)`, then `timers.drain(now)`.
3. **The bottom.** `seabed.ecology.age(dt)`, and the first arrival is said.
4. **The base and the drift.** `raft.tick(now)`, `workCranes(dt)`, `drive(dt)`, `sail(dt)`. `drive` moves `adrift`
   and the player in the water, then calls `slide()`.
5. **The day.** `cycle` moves on. At dawn: `day++`, `dawn()`, `lend()`.
6. **Weather and finds.** `forecast()` when it is due, `finds.tick`, `strewFirst`, `finds.attend`. `finds.attend`
   uses the camera's position from the last frame.
7. **The land and the body.** `shore(dt)`, `bodily(dt)`.
8. **The town.** Guests pace, the tax flurry and churn move on, `hanging` effects expire, and the splice runs while
   iterating backwards.
9. **Cards.** `tell()` only when nobody is busy. `disaster()` at `WAVE_SIZE`, then `runOmen()`.
10. **The light.** `look = under(lookFor(seaMap(…)))`, then:
    - `seaTick`;
    - `scenery.below`;
    - `pelagic.tick`;
    - `myth.tick`;
    - the dusk sound;
    - the audio's night, mood and sea;
    - `soundscape`;
    - `storm`;
    - `vista.tick`;
    - the moon whale.
11. **Payday.** `payday()` at each `SHIFT`, timed from when it was due. Then `feel(dt)`.
12. **The readouts.** `flow = kitFlowOf(baseNow())`, then `ui.goals`, `ui.body`, `ui.hud`. These read the `flow` of
    this frame.
13. **The save.** `persist()` runs if `dirty` and 3 s have passed. It runs before the player's own step, so a save
    holds the frame before it.
14. **The player.** `tend(dt)`, then `live(dt)`, then `errands()`, `showBody()`, `lay()`, `fitOut()`. Inside `live`:
    - drawing, drones and work come first;
    - then villages, then fuel;
    - then `return ui.prompt(null)` if the screen is faded or the player is asleep. This skips the helm and swim steps
      entirely;
    - then the helm step or the swim or land step;
    - then the prompts.
15. **Meters.** `ui.meters`.
16. **The eye and the camera.** The foot eye, the swim eye, the head bob, the dive, the view from above, the hand,
    `scopeTick` and `scopeTell`, `bodies.tick`, `shine`, the telescope's narrowed view. Then
    `return { view, look }`.

Three rules come out of this order:

- **`drive` runs before `live`.** A swimmer's position is corrected for the drift before their stroke is applied.
- **`live` can return early.** The early return in step 14 is behaviour: it pauses the helm while the screen is
  faded. Whatever `createTick` calls must keep it, for example as `if (!motion.canAct()) return`.
- **`act` is ordered too.** It is a chain of about 60 tests where the first match wins. For example, `fish` is tried
  as a strike, then a village cache, then a hoard, then a hopper, then a scoop from the boat, and so on. Move it as an
  ordered array of `(what) => boolean` handlers, one entry per line in today's order, not as a map from key to
  handler.

### 4.3 The drift and the town's own frame

Everything in `game.ts` is in the **town's frame**: where the raft was founded. `adrift` (a mutable `{ x, z }`) is how
far the world has slid under it.

- **What a drift step does.** When `drive` moves `adrift`, it does four things:
  1. It moves `me.x` and `me.z` back by the same amount if the player is in the water or ashore and not aboard.
  2. It rewrites every `sunk` build: one tied to a deck has its world position moved, and an untied one has its town
     position moved.
  3. It calls `slide()`, which calls `shift(adrift.x, adrift.z)` on seabed, scenery, finds, lurkers, villages, trash
     and the cave view. Villages also shift their own views and people on `roam()`.
  4. It calls `rate()`, which replaces `here` and changes `map` in place with `Object.assign`.

  `testDrift` changes `adrift` directly.

- **Rules for the split:**
  - `adrift` and `map` are passed by reference and never spread or copied into a module (`{ ...map }` freezes it).
  - The world module owns `adrift`, and only `drive` and `testDrift` write it.
  - `slide()` becomes `onShift(fn)`. A module with meshes placed in the world registers a listener, and nobody edits
    a list in another file.
  - Names say which frame: `wx`/`wz` for the world, `x`/`z` for the town, as `sunk` already does. Use
    `sim.toWorld(x, z)` instead of writing `x + adrift.x` by hand, which appears more than 400 times.
  - The players' boats in `tugs` are in the town's frame and are not moved by the drift. Only `me` is. Keep that
    exactly.

### 4.4 Arrays shared and changed in place

These arrays are changed with `push`, `splice` or `shift`, or emptied with `length = 0`. Each must have one owner.
Others get a `ReadonlyArray` view, so TypeScript stops a write from elsewhere.

| Array                                                                                               | Changed by                                            | Watch for                                                                                                                      |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `tugs`                                                                                              | Pushed when a boat is made                            | `me.aboard` is an index into it, and `tugs[0]` is the player's own boat. It is never spliced. Keep it so, or the indices break |
| `boats`                                                                                             | `push`, `splice`                                      | –                                                                                                                              |
| `spares`                                                                                            | `push`, `splice`, `shift`, and `boat.remove()` past 8 | Refuel and the telescope read it, and vessels own it                                                                           |
| `sunk`                                                                                              | `push`; drift rewrites entries in place               | The save, drones and the anchors read it                                                                                       |
| `guests`, `hanging`                                                                                 | Spliced inside `tick`                                 | `guests` is iterated over a copy (`[...guests]`); `hanging` backwards. Keep both                                               |
| `chests`                                                                                            | `push`; `dispose` empties it                          | –                                                                                                                              |
| `fires`                                                                                             | `push`, `shift` past the limit                        | –                                                                                                                              |
| `flares`, `bubbles`                                                                                 | `push` up to a pool of 8 and 48, then reused          | `dispose` drops the bubbles' meshes                                                                                            |
| `undone`                                                                                            | `push`, `shift` past 200                              | –                                                                                                                              |
| `toTell`                                                                                            | `push`, `shift`                                       | –                                                                                                                              |
| `world.flotsam`                                                                                     | `push`                                                | This is world state, saved. Only one module may write it                                                                       |
| `marks` (a Set), `builtOnce`, `seen`, `peers`, `pieces`, `planPieces`, `craneHooks` (Maps and Sets) | Changed from several places                           | `dispose` clears them by hand                                                                                                  |

**`dispose` is a hand-kept list of about 70 lines.** Each module takes over its part of it. The check that the
scene is left clean (`debug().objects`, from step 0) shows when a part was forgotten.

### 4.5 The save

- **`persist` reads about 60 fields from 13 regions.** A save is also _read_ in pieces while modules are made: `save?.drift`, `save?.kit`,
  `save?.rovs`, `save?.dig`, `save?.caves`, `world.body?.fuel`, `world.quests` and the rest.
- **The shape is a contract.** Old saves are migrated by `migrate.ts`, and `loadWorld` accepts versions 10–12, so the
  shape of `Save` and `WorldSave` must not change during the split.
- **Each module returns its slice with the same keys.** `save.ts` puts them back together.
- **Test it both ways.** Step 6's round-trip test (save, read back, compare `debug()`) and the scenarios
  `safety/save-file`, `core/old-saves` and `structures/old-save` check it.

### 4.6 HMR and loading on import

- **Nothing in `src` accepts hot updates.** There is no `import.meta.hot`. A saved change to any module under `game.ts`
  climbs to `main.ts` and reloads the page, and that stays true after the split. The browser suite turns HMR off
  (`PLAY_NO_HMR`), so a file saved by another agent mid-run does not reload the page under test. With several agents
  saving, run the suite with `--build` so it tests a fixed bundle.
- **Don't add state at module level.** A game is made by `enter()` and disposed by Quit or `goTo`, and the page can
  make another in the same tab. Anything placed at the top level of a new module outlives `dispose` and leaks into the
  next game, which is what `debug().objects` would catch. This includes:
  - shaders (`scene.shader(...)`);
  - meshes;
  - geometry;
  - caches keyed by position;
  - a `let` with a timestamp in it.

  Keep everything that touches `scene` inside the factory. Pure constants (`WAVE_SIZE`, `BOARD_REACH`) may move to
  module level.

- **Code that runs on import.**
  - `game.ts` reads `location.search` as it loads (`QUERY`: `?t`, `?weather`, `?events`, `?boat`, `?settlers`), and
    `createGame` calls `registerItem` for the sea's life each time a game is made.
  - Read `QUERY` once in `createSim` from `start`, or from one `query.ts`, and pass it in. New modules then never touch
    `location`, and stay importable from `tests/unit` (whose `setup.ts` stands in only for `location.search` and
    `localStorage`).
  - Check that `registerItem` is idempotent before moving it out of `createGame`.

### 4.7 Working beside seven agents

The file is being edited as this is written: 1,400 lines added since `HEAD`. A move and an edit to the same lines
conflict badly, because git sees a deletion here and a new file there.

- Do each step in the short freeze of section 3.2.
- Move whole functions, verbatim, in one commit.
- Rebase other work onto it at once. Git follows moved text poorly across files, so an agent whose change lands
  after a move must re-apply it in the new file by hand. The function names in the region table say where it went.
