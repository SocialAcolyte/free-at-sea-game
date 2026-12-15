# Digging and caves (`dig.ts`, `caves.ts`, `caveview.ts`)

There are two ways to take ground away:

- The **dig field** (`dig.ts`) lowers the ground's top. It makes pits and shafts in the seabed and the land, and it
  can never make an overhang.
- The **cave volume** (`caves.ts`) takes space out of the rock under the top. It makes tunnels cut sideways into a
  hill or an underwater cliff, with the roof left standing. Natural caves come from the world's seed.

Both count down through the same layers to bedrock, which nothing cuts. Both are read through the one solid world
(`docs/solid.md`). Lengths are game units: one unit is 12 m.

Line numbers are as of 2026-12-11. If they have moved in `game.ts`, search by name.

## Layers and bedrock (`dig.ts`)

- `DIG = { cell: 0.05, chunk: 16, most: 5 }` (`dig.ts:20`): a lattice point every 0.6 m, 16 a chunk side, and 60 m as
  deep as the field holds.
- `LAYERS` (`dig.ts:38`) lists the layers, each starting at a depth under the ground's own height:

  | Layer   | Starts at    | Hard | Shovel | Notes                                                      |
  | ------- | ------------ | ---- | ------ | ---------------------------------------------------------- |
  | sand    | 0            | 0    | yes    | soil ashore                                                |
  | clay    | 0.15 (1.8 m) | 0.35 | yes    | now and then a relic (given as `scrap`)                    |
  | stone   | 0.7 (8.4 m)  | 0.75 | no     | pick or drill only                                         |
  | ore     | 2 (24 m)     | 1    | no     | richer in ore, and the only layer that gives an aquamarine |
  | bedrock | `bedrockAt`  | ∞    | no     | never cut                                                  |

- `bedrockAt(x, z)` (`dig.ts:49`) is about 4.1 units (some 50 m) and varies a few metres from place to place. It is
  capped just above `most`.
- `layerAt(depth, bed)` (`dig.ts:51`) gives the layer at a depth. `layerTint` (`dig.ts:62`) paints a hole's side by
  layer, with beds, seams and dark bedrock.
- `sliceFace` (`dig.ts:140`) cuts a steep face into level bands `BAND` (0.36 m) high, so each band can take its layer's
  paint. Nearby faces get the same cuts, so no gap opens between them.

## The dig field

`createDigField(saved)` (`dig.ts:187`) keeps a 2D field of offsets (zero or below), chunked:

- `at(x, z)`: the offset at a point, interpolated between lattice points.
- `deepest(box)`: the deepest offset in a box. Coarse seabed meshes are kept under it.
- `lower(x, z, r, depth, hard, deepest, shaft)` (`dig.ts:253`) digs a bowl (`falloff`), or a flat-bottomed shaft with
  steep sides (`shaftWall`, `dig.ts:132`) when `shaft` is true. It returns the m³ of sand and of rock taken, and the
  chunks it touched.
- `save()` (`dig.ts:289`): see Saves below.

The tools are in `WORK_TOOLS` (`dig.ts:109`): shovel, suction dredge, pick, rock drill and hand pump. `rateOf`
(`dig.ts:124`) gives how fast each tool cuts sand and rock.

In game.ts:

- `stroke(spec, gap)` (`game.ts:3101`) runs one stroke. It drains the battery, then pumps a room, drills a rig
  (`drillOil`, `dig.ts:357`), or tries `caveStroke` first. Failing those, it digs the land or the seabed.
- `sink(...)` (`game.ts:3176`) checks the layer at the top as dug, refuses bedrock, and refuses stone or ore to a
  `dig` tool. Otherwise it lowers a shaft at least `SHAFT_WIDE = 0.14` wide (`game.ts:3175`) and hands what came up to
  `spoilOut`.
- Ashore: `scenery.dug(box)` redraws the land, and a pit dug under the sea's level floods ("The sea comes in").
- On the seabed: the growth there is cleared first (it comes up as kelp), then `seabed.dug(chunks)`.

Drawing:

- The seabed's dug mesh: `seabed.ts` `dug()` (`seabed.ts:1342`), with the banded faces built at about `seabed.ts:1217`.
- The land dug: `scenery.ts` `dugFace` (about `scenery.ts:3111`), `digInto` (`scenery.ts:3640`) and `dug`.
- The tool in hand, the sea in a room going down, and a rig's turning string: `digview.ts` (`createWorkView`,
  `digview.ts:31`).

## What comes up: stone, ore, gems

`spoilOut(spoil, sand, rock, rich, roll, layer)` (`dig.ts:315`) carries part-made amounts from one stroke to the next.
Amounts are per `YIELD` (`dig.ts:303`):

- Rock gives one stone per 0.5 m³. Part of the rock becomes ore: more where `rich` (the ground's ore) is high, plus
  0.35 in the ore layer and 0.08 in stone. It gives one ore per 0.9 m³.
- Sand gives one shell per 1.2 m³. Each shell also rolls for a pearl (1 in 100) or scrap (4 in 100).
- **Aquamarine** (item `gem`): only from rock broken in the `ore` layer, with chance `rock × 0.02` per stroke. That is
  about one per 50 m³. Clay gives a relic (`scrap`) the same way. Its name and value are in `saga.ts:62`. The goal
  "Bring up an aquamarine" is in `purpose.ts:124`, and `tests/unit/landdig.test.ts` checks the rate.

## Caves (`caves.ts`)

`createCaves(ground, saved)` (`caves.ts:125`) works from `ground.top` (as dug, `solid.heightAt`) and `ground.bare` (as
it was, for counting layers). The volume is a lattice the same size as the dig field's (`CAVE`, `caves.ts:24`), in
16³ chunks. Each point keeps a signed distance to carved space as an Int8, clamped to ±4 cells, which is 4 KB a chunk.
A chunk exists only where something was carved.

- `carve(x, y, z, r, tool, spoil, rich)` (`caves.ts:242`) cuts a ball. It skips bedrock, and it skips stone and ore for
  `dig` tools. What came out goes through `spoilOut`. It returns `refused` ("bedrock", "hard", "air") and `remesh`
  chunks.
- `carvedAt`, `insideRock`, `densityAt` and `carvedDist` are the queries. solid.ts reads `carvedAt` as `carved`.
- `floorIn(x, y, z, up, down, room, wide)` (`caves.ts:331`) gives the floor of a tunnel for a walker or swimmer, with
  head room. Callers: `caveFoot` (`game.ts:481`), `caveSwimFloor` and `caveFits` (`game.ts:3262`).
- `caveStroke` (`game.ts:3212`) decides tunnel or pit. A stroke goes to the cave volume when the look is more across
  than down, the eye is already in a tunnel, or the face is steep or overhung. A gentle slope's top goes to the dig
  field.

**Mouths.** When a carve reaches the ground's top, a ball is recorded (`addMouth`). A ball well inside a wider one
already kept is not added. Past `MOUTHS_KEPT = 1024` (`caves.ts:80`), the mouth that stands closest to another is
dropped, and of the two the smaller goes. The oldest is never dropped just for its age. `mouths()` caches the list of
hand-cut and natural mouths together. `caveview.ts` `cutCaveMouths` (`caveview.ts:40`) is applied to the land's material (`scenery.ts:3166`) and the seabed's
(`seabed.ts:717`), and to their shadow twins. Every fragment inside one of the `MOUTH_SLOTS = 24` mouths nearest the
eye is discarded (`aimMouths`, `caveview.ts:57`), which is how the tunnel can be seen into.

**Natural caves.** `planCaves(seed, spots, ground)` (`caves.ts:409`) puts a cave at about one spot in `CAVE_ODDS = 6`.
Each is a winding passage of 4 to 7 rod legs running in and down, ending in a chamber, and never deeper than two
thirds of the way to bedrock. The spots come from `caveSpots` (`game.ts:3003`): the steepest land flank in each
144 m square within 96 units of home. Natural caves are added once at load with seed `villageSeed ^ 0x5ca7e`
(`game.ts:3022`). They are read as if carved, and never stored.

## The cave mesh (`caveview.ts`)

- `meshCaveChunk` (`caveview.ts:85`) runs surface nets (`nets.ts` `surfaceNetsOwned`) over one chunk. It keeps only
  faces between rock and carved space, so the ground's own top stays the land's to draw. Faces are flat, painted by
  `layerTint`, and darkened with depth (`caveShade`).
- `createCaveView` (`caveview.ts:146`) keeps each chunk's arrays apart but draws them all as **one merged mesh, one
  draw** (`merge`). Drawing one mesh per chunk came to over a hundred draws near land.
  - `update(remesh)`: redraws the chunks a stroke touched.
  - `rebuild()`: on load, chunks carved by hand are meshed at once. Chunks only the natural caves pass through are
    meshed lazily in `tick()`, within `LAZY_REACH = 14` units, for at most 3 ms a frame.
  - `shift(dx, dz)`: follows the town's drift.

## Saves

- `dig` (`game.ts:2164`): `DigSave` = `[cx, cz, offsets in thousandths of a unit][]`. It holds only chunks with
  something dug in them. On load each value is clamped to `[-most, 0]` and bad rows are skipped. One field holds both
  the seabed and the land.
- `caves` (`game.ts:2165`): `CaveSave = { c: [cx, cy, cz, run-length runs][], m: [x, y, z, r][] }`. An older save
  that is a bare list of chunks still loads, without mouths. Natural caves are not saved: they come again from the
  seed.
- Shared play (being added on 2026-12-11): `net.ts` `shareWorld` sends each dig (`worldNet.dug`, as lattice points
  that are only ever lowered) and each cut (`worldNet.carved`, as balls) to friends on the same seas. When a page joins,
  the whole state is sent. Edits are idempotent, so hearing one twice or out of order is harmless.

## How to test

- Unit: `npx vitest run tests/unit/dig.test.ts tests/unit/landdig.test.ts tests/unit/caves.test.ts`. These cover
  layers, shafts, bands, yields, save round trips, carving, bedrock, sideways tunnels, meshing, natural caves, mouths
  and `floorIn`.
- Browser: `npm run test:play -- dig/ caves/`.
  - `dig/dig`, `dig/drain`, `dig/drill`, `dig/island`, `dig/shaft`, `dig/island-shaft`
  - `caves/tunnel`, `caves/walk`, `caves/natural`, `caves/lite` (the phone build: the mouth shader compiles)
  - Screenshots go to `DIG_SHOTS` or `CAVES_SHOTS`, by default `test-results/shots`.
- Handles: `testWork` (`game.ts:9959`), `testCaves` (`game.ts:9958`), `testLand` (`game.ts:10004`).

## Known gaps

- Caves are invisible to `groundAt`/`heightAt`/`restAt`, so things dropped, fish and finds ignore tunnels (see
  `docs/solid.md`).
- Natural caves are planned once, round home at load. Travelling elsewhere adds none. Spots only count land between
  -1.5 and 1.5 units high.
- Changing `caveSpots`, `planCaves` or the seed moves every player's natural caves. Old saves' hand-cut tunnels stay
  where they were.
- Only the 24 mouths nearest the eye cut the land's faces in any frame. Where more than 24 are close together, some
  are drawn closed. Pruning past 1024 compares every pair of mouths (O(n²)), but it only runs when a mouth is added
  past the limit.
- `spoilOut` gives at most one aquamarine or relic a stroke, however large the stroke.
- The dig field is a height offset. A pit can never undercut, and a tunnel can only come from the cave volume.
