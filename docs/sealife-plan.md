# Sea life: one system

A plan to fold the game's sea life into one system. It only plans: no code has changed. It was read off the tree on
2026-12-11, while `ecology.ts`, `boids.ts` and `seabed.ts` were being edited by others; check the line numbers
again before starting.

`docs/direction.md` counts sea life as about 7,900 lines over `reef`, `ecology`, `creatures`, `pelagic`, `species`
and `boids`. Those six files are 7,811 lines today. The fish in `seabed.ts` (about 170 lines) and the field guide
(`fieldguide.ts`, 106 lines) bring it to about 8,100.

## 0. What the code says that the brief did not

Two findings change the plan, so they come first.

1. **The old reef fish are drawn nowhere.** `seabed.ts` calls `reef.wildFish(false)` at line 874. After that,
   `reef.ts`'s `add()` drops every fish meant for `bottomFish`, and that includes the shoals `lay()` puts round a
   seabed build (`h.kind === "build"`). The fish that gathered round domes, sea rooms and hulls (`reef.gather`,
   `builtFish`, `GROWTH`) have had no caller since commit `20cb9f4` removed the hex decks: `seabed.gather()` is never
   called. So "fish gathering round your builds" is not live through `reef.ts`. What still runs is:
   - `reef.ts`'s **bottom animals**: crabs, lobsters, octopus, rays, morays and wolffish in their dens (a moray or a
     wolffish at each Fish Habitat), garden eels, seahorses and sea cucumbers;
   - the sightings of those animals and of anemone, plumose and clam;
   - the few **static fish merged into the seabed builds' own geometry** in `seabed.ts` (the habitat at line 277, the
     anchor's marker at line 370). These do not swim.
2. **Twelve field-guide entries can't be found in play.** These are tang, parrotfish, wrasse, sergeant, clownfish,
   butterflyfish, grouper, snapper, cod, cuckoo, ballan and lumpsucker. Only `reef.ts` ever drew them, and its fish
   are off. The journal still counts them: "Reef N of 22" and "Cold reef N of 14". `iface/journal` only gets them by
   injecting `g.testSee(["tang", "sergeant", ...])`. The merge brings them back, so it is a fix as well as a
   cleanup.

## 1. Inventory

### 1.1 Size and shape

| File | Lines | Of which | What it is |
| --- | ---: | --- | --- |
| `reef.ts` | 1,560 | ~870 models and shaders; `createReef` ~630, of it ~165 `gather` (dead) and ~140 fish laying (off) | Reef fish (14 kinds), bottom animals (14 kinds), growth on built things (7 kinds) |
| `ecology.ts` | 1,388 | ~480 `EcologyModel` (plain arithmetic); ~465 geometry and shaders; ~420 `createEcology` | Plants (7 kinds), 4 schooled fish, 3 bottom animals, in 1.5-unit patches |
| `creatures.ts` | 2,011 | ~250 shape helpers; ~950 six designs; ~780 runtime (whale, pod, sharks, turtles, rays, spray) | The big animals and the shark/pod gameplay |
| `pelagic.ts` | 1,237 | ~330 `createHerd` and `stock` (the instanced renderer); ~880 group behaviours | Open-water groups: jellies, bait ball, whale shark, hammerheads, barracuda, squid, belugas, narwhals, seals, flying fish |
| `species.ts` | 1,287 | ~180 helpers and types; ~940 fifteen models; ~165 `SWIMMING` vertex shader and `SKINS` | Open-water models and the rig shader |
| `boids.ts` | 328 | all simulation | Reynolds schooling over flat arrays, hashed grid, looks ahead at the floor |
| `seabed.ts` (fish only) | ~170 of 1,446 | `fishParts`, its own `SCHOOLING`, 34 shoals, `thin`, `shoals` | Deep fishing shoals and static fish on builds; also creates `reef` and `ecology` |
| `fieldguide.ts` | 106 | data | `GUIDE` entries, `HABITATS`, growth stages |

### 1.2 What each spawns and draws, and how

| File | Spawns | Drawn with | Instances (room) | Shadows |
| --- | --- | --- | --- | --- |
| `reef.ts` | Fish round homes from `lay(homes)`: cruisers on clock-driven ellipses, peckers nosed at a surface, shoals. Animals from home kind and warm/cold. Growth on structures | Fish: its own `SWIM` shader; each fish's path is worked out on the GPU from the clock (`iHome`, `iPath`, `iForm`, `iPeck`, `iMid`), so they cost no CPU. Animals: `CRAWL` (with `DEN_X`/`DEN_Y` variants), 10 rig kinds (leg, arm, eel, wing, flutter, stalk, jaw, feeler, claw). Growth: `GROW` | Bottom fish 1,162 over 14 meshes; built fish 1,028 over 13; animals 198 over 14 plus a den mesh; growth 7 × 1,400. Almost all are allocated and never filled | Off (depth material deleted) |
| `ecology.ts` | Wild patches from seed and warmth; animals up to each patch's carrying capacity; fish placed in boids slots near their homes (`settle`) | Plants and animals: `GROWING` (sway). Fish: its own `SCHOOLING` with a tail-beat attribute, matrices written each frame from boids | Plants 3,800 slots over 7 meshes; animals 3 × 160; fish 260 + 200 + 260 + 120 = 840 | Not removed, and `frustumCulled = false`, so they may be drawn into the sun's view too. Check with `npm run perf -- underwater --census` |
| `creatures.ts` | 1 whale, 5 dolphins, 3 orcas, 3 sharks, 2 turtles, 2 rays; visits come and go | One `THREE.Group` per animal, a `Mesh` per part (body and limbs), one shared `SWIM` + `MARKED` material with its uniforms swapped in `onBeforeRender` for every part. Spray is 120 separate meshes | 16 animals, a draw call per part | Not removed |
| `pelagic.ts` | Groups kept about the focus per climate (`LIFE`, `MEMBERS`), brought on and taken off out of sight; flying fish put up by boats | `createHerd`: one `InstancedMesh` per species, species.ts `SWIMMING`/`SWIMMING_FRAGMENT`, rigs in the vertex shader. Spray is one instanced mesh of 90 | 15 species, 1,415 slots | Off |
| `species.ts` | Nothing: models (`build()` packs parts with `aRig`) | The shader the herds use | | |
| `boids.ts` | Nothing: steering arrays | | Ecology's 4 schools | |
| `seabed.ts` fish | 34 shoals at `fishAt > 0.55`, 2.2–5.7 units deep | Each shoal is one `Mesh` of 60 fish merged, its own `SCHOOLING` with `uSpin`, spun as a whole | 34 draw calls when not hidden from above | |

Note also that `droneView.ts` uses `createHerd` and `species.ts`'s `build` for ROVs and the Humboldt squid, so both
must survive. `mythmodels.ts` imports `flat` and `orb` from `creatures.ts`. `stage.ts` and `mythworld.ts` import
`seaSwell` from it.

### 1.3 What each saves

| Data | Where | Shape |
| --- | --- | --- |
| Touched patches and cleared ground | `save.life`, from `ecology.save()` | `SavedLife = { patches: SavedPatch[], cleared: [x, z, r][] }`. Older saves hold a bare `SavedPatch[]`, which `restore` still accepts. `SavedPatch = [ix, iz, plants[[kindIndex, x, z, size, grown, turn, tone]], pop[], owned]`. **Plant kinds and the `pop` array are positional**: `PLANT_KINDS` order, and `LIFE_KINDS` order (damsel, anthias, silverside, perch, crab, starfish, urchin) |
| Field guide | `save.guide` | `string[]` of guide ids |
| Fish fed to the pod | `body.friends` | number |
| Fishing shoals taken | `world.harvest`, through `harvest.ts` | find ids at `seabed.shoals()` positions |
| Spawn items in the hotbar | the hotbar save | `life:<ref>` ids, where `<ref>` is an ecology kind (`life:damsel` and so on) |
| `reef.ts`, `pelagic.ts`, `creatures.ts`, `species.ts`, `boids.ts` | nothing | All rebuilt from seed and clock |

### 1.4 How each talks to the rest of the game

| File | Field guide | Player | Building | Digging and clearing | Solid world |
| --- | --- | --- | --- | --- | --- |
| `reef.ts` | Keeps a `sights` list in two frames ("world" and "town"); `sighted` and `seen` take a point in each and `slid`. Exports `REEF_GUIDE_IDS` for `fieldguide.test.ts` | Garden eels sink as the eye comes near; nothing else | `kind: "build"` homes from seabed builds (fish off, dens on); `gather(structures)` is dead | None directly: cleared ground drops out of the homes on the next relay | `floorAt` is the seabed floor plus `liftAt`. It ignores `landInto`, so an animal can be laid inside an island's flank |
| `ecology.ts` | `seen(x, y, z, reach)` in the world frame over boids positions and crawlers, using `LIFE[kind].guide`. Note that damsel's guide id is `chromis` and perch's is `pollock` | `plant` and `release` from the Creative picker (`life:*` items); `arrivals()` gives the news "X moved in"; `age(dt)` with game time; `grow(s)` for sleep and tests | None | `clear(x, z, r)` from digging (`game.ts` around line 3203): takes growth, halves animals, frightens the schools (a boids threat for 3 s), calls `onClear` so seabed decor goes too. `isCleared` is read by the seabed | `floor` is `lifeFloor`, so it respects `landInto`. Boids look ahead and refuse to move into rising ground |
| `creatures.ts` | `seen` and `sighted` by animal kind; kind = guide id (whale, dolphin, orca, shark, turtle, ray) | The shark hunt (`hunt`, `parry`, `bite`, `calm`), the pod (`pod`, `feed`, `summon`, fin tow), the whale visit. All gameplay, with hooks into `game.ts` | None | None | No floor or land query: the big animals keep to their "haunt" water, and the shark gives up over the shallows (`swimmer.shallow`) |
| `pelagic.ts` | `seen` and `sighted` with `drift`; species id = guide id | Flying fish put up by running boats; barracuda watch a swimmer; groups can be swum up to | Kept off the town's decks | None | `ctx.land(x, z)` (a boolean from `game.ts` `lifeAround`) when spawning and moving groups |
| `species.ts` | Ids = guide ids (`pelagic.test.ts` checks this) | | | | |
| `boids.ts` | `far[]` marks fish not sighted | Threats (the eye; a clearing's scare) | | | Looks ahead with `waters.floor` |
| `seabed.ts` fish | Shoals are never sighted. `seabed.seen` merges reef and ecology and converts their frames | `shoals()` gives `harvest.ts` its fish finds (net and spear); `thin(fishLeft())` hides shoals as fishing fails | Static fish baked into the habitat and the marker | Builds the reef's `homes` (cleared ground left out) | Sets `landInto` (`game.ts` line 3074) |
| `fieldguide.ts` | `GUIDE`, `HABITATS` (the journal's counts), `guideGroups`, `grownAt` for growth on the kit | The mission "Enter 4 seabed animals" counts `reef` and `coldreef`; the telescope and village life read `HABITATS` | | | |

`game.ts` reads all of this in two places:
- `spotAnimals` (around line 3673) concatenates `creatures.seen`, `pelagic.seen`, `seabed.seen` and `myth.seen`, each
  with its own frame and reach (`GUIDE_REACH` 25 m, `REEF_REACH` 1.4);
- the telescope (around line 3787) does the same again.

The `reef` array in `game.ts` (line 3774) is not `reef.ts`. It counts kit parts by growth stage for the builder's
"Grown over" line, and it stays as it is.

### 1.5 Per-frame cost, as the code shows it

| File | Every frame | Less often |
| --- | --- | --- |
| `reef.ts` | `tick`: every laid animal walked on the CPU, each with one or two `floorAt` calls (noise) and a matrix. Tens of animals, at most 198. Fish cost nothing on the CPU | `lay()` when the seabed relays round the eye; `gather()` never |
| `ecology.ts` | `boids.step` for 4 schools (≤ 840, a quarter steered each frame, far fish seldom); matrices for every fish in sight; every crawler (≤ 480) re-placed, each with a `lifeFloor` call (noise plus the solid world's height) | `around()` and `layGrowth` 4 times a second over every plant laid; `layCritters` and `settle` once a second or on change; `model.tick` 4 times a game second. It measures itself: `report().cost` |
| `creatures.ts` | 16 poses and the hunt and pod logic; one draw call per part with a uniform upload | `heights()` (vertex sampling) only when an animal's visibility flips |
| `pelagic.ts` | Groups in sight lived every frame, unseen ones at 5 Hz; every body put into its herd (≤ 1,415); spray | `keep()` once a second. It measures itself: `debug().cost` |
| `seabed.ts` fish | 34 rotations (trivial) | |

The perf baseline (`docs/perf.md`, 2026-12-09) has `underwater` at 220 + 100 draw calls and 2.3 ms CPU on an M1 Pro.
No scene isolates sea life, so step 0 below adds one.

## 2. Overlaps and conflicts

| # | Where | What overlaps | Effect today |
| --- | --- | --- | --- |
| 1 | `reef.ts` `lay()` and `ecology.ts` `settle()` | Both lay fish round the same bottom: reef from `homes` (which already include `ecology.homes()`), ecology from patches | Resolved by switching reef off (`wild = false`). The `wild` flag also filters reef's sightings (`seen` drops fish ids), so the two sit in one function |
| 2 | Same species twice | Blue chromis: reef `FISH.chromis` and ecology `damsel` (guide `chromis`). Saithe: reef `pollock` and ecology `perch` (guide `pollock`). Kelp, coral, plumose and anemone: seabed decor, ecology plants, reef `GROWTH`, and `game.ts`'s own `GROWTHS` on the kit | Two models and two motions for one guide entry; a merge has to choose one |
| 3 | Bottom animals twice | reef's 14 (crabs, lobsters…) from seabed homes, walked by its own `wander`; ecology's 3 (rock crab, sea star, urchin) from patch populations, with their own crab walk | Two crab walks and two spawn rules. Reef's are laid with no land check (see 7) |
| 4 | Homes twice | `seabed.ts` makes `Home[]` from its own decor and builds, then adds `ecology.homes()`, which maps plants to reef home kinds (`HOME_OF`). Ecology also keeps its own homes (plants) for its own animals | Where life can live is decided in two places, by two vocabularies (`Ground` and `Home["kind"]`) |
| 5 | Open water twice | `creatures.ts` (whale, dolphins, orcas, sharks, turtles, mantas) and `pelagic.ts` (jellies, ball, whale shark, hammerheads…). Both decide what lives in a climate, keep animals about the focus, hide them where nobody sees, keep them under the swell, and throw spray | Two climate inputs (`game.waters()` and `seaNow.first.life ?? climate.id`), two "can it be seen" rules (`MURK` 70 and `SEEN` 70), two spray systems (120 meshes and 90 instances), two sea-height functions (`seaSwell` and `seaHeight`, the same three trains) |
| 6 | Five swim shaders | reef `SWIM`, ecology `SCHOOLING`, seabed `SCHOOLING`, creatures `SWIM` + `MARKED`, species `SWIMMING` + `SKINS` | Five ways to beat a tail; any change to the light or the swell has to land in five places |
| 7 | Solid world asked four ways | ecology `lifeFloor` (respects `landInto`), reef `floorAt` (doesn't), pelagic `ctx.land` (boolean), creatures (none) | The "fish swam inside the land" class from `direction.md`. Reef animals and the big animals can still be put inside an island's flank |
| 8 | Three coordinate frames | creatures in the scene (town) frame; pelagic in the world frame with `drift` subtracted when drawing and sighting; reef and ecology in the world frame, slid by `shift()`, and reef also in the "town" frame for built fish | `seabed.seen`, `spotAnimals` and the telescope each convert again; a likely source of misplaced sightings |
| 9 | Four sightings functions | `creatures.seen`, `pelagic.seen(…, drift)`, `seabed.seen` (`reef.seen` with two frames and `slid`, plus `ecology.seen`), `myth.seen` | Each has its own reach and visibility rule |
| 10 | Shape helpers four times | `turned`, `tinted`/`paintOn`, `fin`/`blade`/`flat`, `orb`/`lump`, `tube`, `mix`, `smooth` in `reef.ts`, `creatures.ts`, `species.ts`, `shapes.ts`; `flat` and `orb` are exported from both `creatures.ts` and `species.ts` | `mythmodels.ts` reaches into `creatures.ts` for them |
| 11 | Fishing apart from the fish | `seabed.ts`'s 34 shoals are the fish you catch (`harvest.ts`); none of them is in the guide or the ecology, and `thin()` hides whole shoals | What you catch is not what you see swimming |
| 12 | Scale | Reef fish are drawn about three times life (`FISH` comment); ecology fish are near that (chromis 0.032 ≈ 0.38 m); pelagic and creatures are at life size | One renderer needs a per-species draw scale |
| 13 | Ownership | `creatures` is made in `main.ts` (it swims behind the start screen); `pelagic` in `game.ts` per game; `reef` and `ecology` inside `seabed` | Three lifecycles to tick, reseed and switch off |

## 3. The target design

One module directory, `src/game/sealife/`, behind one facade that `main.ts` creates once and `game.ts` uses.

| Part | What it is | Built from |
| --- | --- | --- |
| `registry.ts` | One table keyed by **guide id**. For each species: label, role, climate (warm, cold, any; which seas), depth band (bottom, reef top, midwater, surface), habitat (reef, meadow, kelp, rock, sand, build, open), draw scale, `room` (desk and phone), its model factory, and for patch life `homes`, `arrive` and `breed`. Old ids such as `damsel`, `perch`, `crab` and `starfish` stay as `aliases`, so hotbar `life:*` refs keep working | `species.ts` `SPECIES`, reef `FISH` and `CRITTERS`, ecology `LIFE` and `PLANTS`, creatures `DESIGNS`, pelagic `ROOM` and `MEMBERS` |
| `models/` | The models, as now, all through one `build()` (species.ts) so every swimmer has an `aRig` | `species.ts` models; reef `fishGeometry` and the 14 forms; creatures' six designs; ecology's plant shapes; reef's critter shapes |
| `population.ts` | `EcologyModel`, unchanged in its arithmetic (patches, carrying capacity, growth, spreading, `clear`, arrivals), counting species by registry id | `ecology.ts` lines 1–480 |
| `spawner.ts` | One function from (biome, depth, habitat, patch population) to what is laid near the eye. Bottom rules: reef's `lay()` decisions become table rows ("stag coral, warm: chromis cloud 4–10"; "rock, cold: wolffish den 14%"). Open-water rules: pelagic `LIFE` and `MEMBERS` plus the creatures' visits. Fishing grounds: the 34 shoal spots, same hash, as schools | reef `lay`, ecology `settle`/`layCritters`, pelagic `keep`/`make`, creatures' visit timers, seabed shoals |
| `movement.ts` | `Boids` with a role per slot. **school** (as now); **cruiser** (strong home pull, no neighbour search, stop-and-go, reef's `jerk`); **pecker** (holds to a surface point and normal, backs off and edges along); **bottom critter** (on the floor: reef's `wander` and den poses); **big pelagic** (steered toward targets set by a director, kept under the swell unless breathing or leaping). Jellies fit as a cruiser with no swim, or as a sixth role, "drifter", if that reads better. Every role asks the floor through one `floor(x, z)` that respects `landInto`, and looks ahead as boids do now | `boids.ts`; reef `cruiser`/`pecker`/`wander`; pelagic's per-body moves |
| `directors/` | The scripted, gameplay-bearing behaviours, setting targets for big-pelagic slots: shark hunt, pod, whale visit, turtle and manta breathing loops, bait ball, whale shark, hammerheads, barracuda, squid, the Arctic whales, seals, flying fish | `creatures.ts` runtime (~550 lines after dedup) and pelagic `LIVES` (~650) |
| `render.ts` | Three materials only. **Swimmers**: `createHerd` (one instanced mesh per species in sight; the `SWIMMING` shader gains a `Flap` move and the `MARKED` skins move into `SKINS`). **Critters**: reef's `CRAWL` with its den variants. **Plants**: ecology's `GROWING`. One spray (pelagic's instanced). Nothing in the sun's view unless a species asks | `pelagic.ts` `createHerd`/`stock`, `species.ts` shaders, reef `CRAWL`, ecology `GROWING` |
| `sightings.ts` | `seen(worldPoint, reach, { under })`, returning `{ id, x, y, z, d }` in the world frame, nearest of each id. `spotAnimals` and the telescope convert once (subtract `adrift`). The myths stay a separate source added beside it | the four `seen` functions |
| `save.ts` | One shape (below) and the readers for the old ones | `ecology.save`/`restore` |

The sea height becomes one function, `seaSurface(x, z, time, calm)`, in `swell.ts` or `shapes.ts`; `stage.ts` and
`mythworld.ts` import it from there. The shape helpers live once, in `shapes.ts`.

**One save shape**, still under the key `life` so `migrate.ts` handles it in place:

```
life: {
  v: 2,
  plants: string[],          // the kinds the patches below index into, by name
  kinds: string[],           // the species the pop arrays index into, by guide id
  patches: [ix, iz, plants[[kind, x, z, size, grown, turn, tone]], pop[], owned][],
  cleared: [x, z, r][]
}
```

Naming the kinds in the save makes it independent of table order, so a species can be added without another
migration.

### What survives and what goes

| File | Survives | Deleted |
| --- | --- | --- |
| `reef.ts` | The 14 fish forms and `fishGeometry` (into `models/`, through `build()`), the 14 critter shapes and `CRAWL` (critters), the `lay()` decisions (as spawner rows), `wander` and the den poses (the critter role), garden eels hiding | `SWIM` and the clock-path fish, `bottomFish` and `builtFish` with their buffers, `gather` and `Structure`, `GROWTH` and `GROW`, the `wild` flag, the two-frame `sights`, `REEF_GUIDE_IDS` (replaced by the registry), its private helpers |
| `ecology.ts` | `EcologyModel` whole (`population.ts`), the plant shapes and `GROWING`, `ECO_ITEMS` (from the registry), `ECO_NEAR`/`ECO_FAR` | Its fish shapes and `SCHOOLING`, `drawFish`, its own crab/star/urchin walk (critter role), `HOME_OF` and `homes()` (the spawner reads patches directly) |
| `creatures.ts` | The six designs (ported to `build()` parts), the hunt, the pod, the whale visit and the wanderers as directors, `SHARK` and `POD`, the `Swimmer` type | Per-animal groups and the `onBeforeRender` uniform swap, the `SWIM`/`MARKED` pair (merged into `SWIMMING`/`SKINS`), its 120-mesh spray, `seaSwell`, its helper copies, `stock` |
| `pelagic.ts` | `createHerd` (the renderer), `LIFE`/`MEMBERS` (into the registry and spawner), the group behaviours (directors), spray, `audit` | `stock`'s second climate logic, `seaHeight`, its own visibility and frame handling |
| `species.ts` | Everything: models, `build`, `Move`, `SWIMMING`, `SKINS` (it becomes `models/open.ts` plus the shader file) | Its `flat`/`orb` duplicates if they differ from `shapes.ts` |
| `boids.ts` | Everything, as the core of `movement.ts` | Nothing |
| `seabed.ts` fish | The shoal spots (from the spawner) | `fishParts`, its `SCHOOLING`, the 34 spun meshes, the static fish baked into builds (live fish come from the spawner's "build" habitat instead) |
| `fieldguide.ts` | Everything, ids frozen | Nothing |

### Lines after

| Part | Estimate |
| --- | ---: |
| Models (open water ~940, reef fish and critters ~700, big animals ~850, plants ~350, less shared helpers) | ~2,700 |
| Shared shape helpers (in `shapes.ts`) | ~150 |
| Shaders (swimmers with skins, critters, plants) | ~330 |
| Registry | ~250 |
| Population model | ~480 |
| Spawner | ~350 |
| Movement (boids plus roles) | ~550 |
| Directors | ~1,000 |
| Renderer, sightings, save, facade | ~500 |
| Field guide (unchanged) | 106 |
| **Total** | **~6,400** |

That is about 1,700 lines (a fifth) fewer than the ~8,100 there are now. The models are about 40% of what remains
and are data. The real gain is one of each pipeline, not the line count: one shader per kind of thing, one floor,
one frame, one sightings path and one save.

## 4. The migration in steps

Each step leaves the game working, is its own commit, and runs its listed checks plus `npm run typecheck`,
`npm test` and `npm run lint`. Scenario names are as `node scripts/play/run.mjs --list` prints them. "Sea-life set"
below means `reef/warm`, `reef/cold`, `ecology/habitats`, `ecology/kelp`, `life/climates`, `life/storm`,
`life/approach`, `life/views`, `life/views-cold`, `wildlife/sharks-stay`, `wildlife/whale-dive`,
`wildlife/storm-arctic`, `wildlife/storm-pod`, `onboard/field-guide`, `iface/journal`. Wait until the current edits to
`ecology.ts`, `boids.ts` and `seabed.ts` have landed before step 1.

| # | Step | Leaves the game | Checks beyond the sea-life set |
| --- | --- | --- | --- |
| 0 | **Guard rails.** Add `g.testSeaLife()` returning drawn counts keyed by guide id and the merged sightings near the eye; existing `testReef`/`testEcology` call through to it. Add a perf scene `reef-warm` and `reef-cold` (three metres over a reef, by day) with budgets from a fresh run. Save gallery shots of `?zoo`, `?school`, `?life`, `?reef&parade` for before-and-after diffs | Unchanged | `npm run perf -- underwater reef-warm reef-cold --census` (record the baseline) |
| 1 | **Delete what is dead.** `reef.gather`, `builtFish`, `GROWTH`/`GROW`, `Structure`, the dome/room/hull constants, `seabed.gather` and its key; reef's `SWIM` path, `bottomFish`, `flush`, the fish branches of `lay()` and `wildFish`. Keep `FISH` and `fishGeometry` as data for step 6 | Same picture; fewer allocated buffers | `colonist/living`, `base/seabed-picker`, `world/below`, `dig/dig`, unit `fieldguide.test.ts` (still reads `REEF_GUIDE_IDS`), perf `town-below` and `underwater` (calls equal or fewer) |
| 2 | **One sea height and one set of helpers.** `seaSurface` in one place; `stage.ts`, `mythworld.ts`, `mythmodels.ts` imported from there; the shape helpers merged into `shapes.ts` | Pixel-identical | Gallery diffs from step 0, `myth/*` (74-myth), unit `pelagic.test.ts` (the swell test), `wildlife/storm-*` |
| 3 | **Registry.** `sealife/registry.ts` with every species, role, habitat, climate, depth, scale, room and aliases. Read by nothing yet but a new `registry.test.ts`: every id is a `GUIDE` id; every animal in `HABITATS` `open`/`cold`/`reef`/`coldreef` has a row and at least one spawn rule for some climate (this test **fails for the twelve today**, so mark it `todo` for them until step 6); aliases resolve | Unchanged | Unit `registry.test.ts`, `fieldguide.test.ts` moved off `REEF_GUIDE_IDS`, `pelagic.test.ts` |
| 4 | **One sightings path.** `sightings.ts` with adapters over the four sources in the world frame; `spotAnimals` and the telescope call it once. Nothing it finds changes | Same entries, same moments | `telescope/whale`, `telescope/raise`, `telescope/water`, unit `telescope.test.ts`, `missions.test.ts`, `villagelife.test.ts`, `journal.test.ts` |
| 5 | **Save v2.** `life` written as v2 (named kinds). `migrate.ts` reads v0 (`SavedPatch[]`) and v1 (`{patches, cleared}`, positional `LIFE_KINDS` and `PLANT_KINDS`) into v2. Hotbar `life:damsel` and the rest go through registry aliases. Guide ids unchanged | Same world after reload | New fixtures for v0, v1 and v2 in `migrate.test.ts`; `world/save`, `safety/save-file`, `safety/save-broken`, `core/old-saves`, `colonist/hotbar` |
| 6 | **One renderer for swimmers, and the reef fish back.** Ecology's four fish move to `createHerd` (models through `build()`), fed from boids. Then the 14 reef fish, through `build()`, laid by the spawner from patches and seabed builds as **cruiser** and **pecker** roles (added to `boids.ts`, no neighbour search). Chromis and saithe each keep one model (pick in review against the shots; reef's are more detailed). `testEcology().drawn` keys become guide ids, with the old keys kept as aliases for one release. The twelve unreachable entries become reachable; flip the `todo`s in `registry.test.ts`. Fish round seabed builds now really gather | More reef fish, as the reef was meant to look | `reef/warm` (now also requires a tang or a sergeant entered), `reef/cold` (cod or cuckoo), `ecology/*`, unit `boids.test.ts` (add: 600 cruisers well under a millisecond), perf `reef-*` against budgets, `reef/warm` run with the phone profile, `phone/phone-first-view` |
| 7 | **One critter layer.** Reef's 14 and ecology's 3 animals spawned from patches (and seabed builds' dens) by the spawner, walked by the critter role on the `landInto`-aware floor, drawn with `CRAWL`. Ecology's crab, star and urchin shapes are ported to `CRAWL` rigs. `reef.lay()` and seabed's `homes` for life are deleted (seabed keeps its decor) | Same animals; none inside island flanks | `solid/flank` (add: no critter inside the land), `dig/dig` and `ecology/habitats` (a cleared circle loses its animals), `dig/island` |
| 8 | **Open water as directors.** The six creatures designs go to `createHerd` instances (the `MARKED` skins become `SKINS`; add a `Flap` move for manta wings and turtle flippers). The hunt, pod, whale visit, wanderers and pelagic `LIVES` become directors over big-pelagic slots. One climate input, one visibility rule, one spray, one frame. The facade is made in `main.ts` (it swims behind the start screen) and `game.ts` binds its hooks. Do it one species at a time behind `?oldlife` so each can be compared | Same behaviour, fewer draw calls (16 animals' parts to at most six herds) | `onboard/first-shark`, `colonist/shark`, `colonist/shark-counter`, `colonist/dolphins`, `feel/shark`, `telescope/whale`, `life/*`, `wildlife/*`, `myth/*` (myths sit beside), perf `start`, `raft`, `underwater` |
| 9 | **Fishing grounds from the spawner.** The 34 shoal spots, same hash and `fishAt` threshold so `world.harvest` ids still match, become schools of registry fish (snapper or jack in warm water, herring in cold); `thin(left)` lowers their counts instead of hiding meshes; `harvest.ts` reads `sealife.grounds()` | Catchable fish that swim | `colonist/harvest`, `colonist/fish-eat`, unit `harvest.test.ts`, `world/save` (taken shoals stay taken) |
| 10 | **Delete the shells and write it up.** Remove `reef.ts`, `ecology.ts`, `creatures.ts`, `pelagic.ts` (and `species.ts`, now `models/` plus shaders), and the old `testReef`/`testEcology` aliases; update `docs/architecture.md`, `docs/direction.md` and the gallery query names | | Full `npm run check` (every scenario), perf baseline rewritten |

Steps 3 to 5 can run in parallel with each other. Step 6 depends on 3. Steps 7 and 8 depend on 6's renderer and
roles. Step 9 depends on 6.

## 5. Risks

| Risk | Where | Mitigation |
| --- | --- | --- |
| **Reef fish look different** | The clock-path fish moved by stopping and starting, circled their homes and pecked at surfaces; boids fish turn smoothly | Cruiser and pecker roles copy the path's parameters (`rate`, `rise`, `jerk`, `squash`, `wobble`) as targets; compare with gallery shots, and `?reef&parade` for the models |
| **Big animals lose their skins or limbs** | `MARKED` skins and per-limb rigs in `creatures.ts`; `species.ts` allows seven moving parts and has no flap | Add `Flap` to `Move`; port one design at a time behind `?oldlife`; `?zoo` shots before and after; `wildlife/whale-dive` and `storm-pod` check poses against the swell |
| **Shadows change** | Ecology's meshes may cast shadows now (depth material kept, not frustum-culled); herds don't | Confirm with `--census` in step 0; decide per species in the registry (plants yes, small fish no) |
| **Scale mismatch** | Reef fish drawn at about 3× life, pelagic at 1× | A `scale` column in the registry; the guide text is unaffected |
| **Phones: CPU** | The reef's 1,162 fish were free on the CPU. As boids slots they are not, and pelagic already moves up to 1,415 bodies on the CPU | Cruisers and peckers skip the neighbour search (O(n)); phone `room` per species in the registry (about half); far slots steered seldom as now; a boids test for 600 cruisers; perf `reef-*` on the phone profile |
| **Phones: draw calls** | One herd per species in sight; a warm reef might show 20 or more species | Only species with instances in sight are drawn (`count = 0` meshes hidden); fewer calls than today's creatures parts and the 34 shoals; budgets in step 0 |
| **Field-guide counts** | `HABITATS` gives the journal's totals: Open water 15, Cold water 6, Reef 22, Cold reef 14. `iface/journal` asserts "Open water N of 15", the "N more · On the seabed in warm water, swum close to" line, and at least 50 entries; the mission "Enter 4 seabed animals" counts `reef` and `coldreef` | Guide ids and `HABITATS` are frozen; the registry test pins every entry to a species and a spawn rule; journal totals don't move. Step 6 makes twelve entries reachable for the first time, so a player's counts can go up, never down |
| **Old saves** | Positional `pop` and plant indices in v0 and v1; hotbar `life:<ecology kind>` ids; taken shoal ids in `world.harvest` | v2 names its kinds; registry aliases for the old refs; shoal spots keep the same hash; unit fixtures for each version |
| **Determinism** | Wild patches and touched patches must line up after a reload | `EcologyModel`'s hash streams and patch size are not touched |
| **Frames** | Three frames today; the town drifts (`adrift`) | Everything in the world frame; one `shift` on the facade; sightings convert once |
| **Concurrent work** | Others are editing `ecology.ts`, `boids.ts` and `seabed.ts` now | Start after their branches land; step 1 is small and touches only `reef.ts` and `seabed.ts` |
| **Solid world** | The big animals have no land query; reef critters ignore `landInto` | Every role uses one `floor` that respects `landInto`; directors check the same `land`; `solid/flank` gains a sea-life check |
| **Behaviour in gameplay** | The shark and the pod are game rules (lives, the bag, renown) | Directors keep their logic and constants (`SHARK`, `POD`) untouched; only how they are drawn and moved changes; `onboard/first-shark`, `colonist/shark-counter` and `colonist/dolphins` guard it |
