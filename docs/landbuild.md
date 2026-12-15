# Building and planting on land (`landbuild.ts`)

The kit can be built on an island as well as over the water, and the colonist can plant seeds ashore and on the
seabed. `src/game/landbuild.ts` is pure: it holds the storey rule, the planting table, growth and the save format. The
wiring is in `game.ts` (search for `landbuild`). Ground heights come from the one solid world (`docs/solid.md`).

`game.ts` and `landbuild.ts` were both being edited while this was written (2026-12-11). Line numbers are
approximate, so search by name.

## Storeys and footings

- `landStorey(top)` (`landbuild.ts:12`) gives the storey whose foot rests on ground `top` high. The foot may sit no
  more than `SINK = 0.04` of a storey into the ground. Ground at `DECK_Y` is storey 0.
- `landLevel(x, z, frame)` (`game.ts` about `:4336`) samples the ground under a cell's middle and its four corners
  (`BED_AT`), takes the highest, and applies `landStorey`. On a slope no corner of the cell is in the hill. It is null
  where none of the cell is over land.
- `onGround` (about `:4542`) is where a new piece goes: `landLevel` on land, otherwise `bedLevel` on the seabed.
- `buried(cell, frame)` (about `:4550`) is true when the cell's middle is under the terrain, or the cell is below the
  storey that rests on the land. Placing a buried cell is refused as `"buried"` ("That is inside the ground",
  `blocks.ts:319`).
- `footings(all, frame, add)` (about `:4078`) puts piles under the lowest course on land, down to the ground under its
  low side, the same way piles go under the lowest course on the seabed.

## Held still: `aStill`

Pieces over the water ride the swell. Pieces over land must not.

- `blockShader` (about `game.ts:3450`) adds an instanced `aStill` attribute and scales the swell by `1 - aStill`.
- In `piecesOf` (the `landbuild: a piece over the land is held still` line) each piece row gets
  `still = ground(x, z) !== null`, decided at that piece's own point. `layPieces` writes the value into `aStill`.
- `blockLift` (about `:3436`) returns 0 over land, so what stands there is not lifted by the water.

## Walking ashore on what is built

- `landStep(dt, ix, iy)` walks the colonist on land. A kit wall stops them at knee height (feet + 0.06) and at head
  height (feet + 0.15), using `barred`. `kitWorks.underfoot` gives the floors and stairs to stand on.
- `shoreOn` and `shoreFeet()` give the height of the feet when standing on a built floor over land. The colonist stays
  on the floor while the next top is within 0.22 and above the bare ground. `shoreFeet` is used for the figure, the
  eye and `testSolidHere`.

## Planting

- `PLANTINGS` (`landbuild.ts:21`) lists what can be planted. Each entry also has the seed's picker icon:

  | Kind      | Seed           | Where      | Days to grow |
  | --------- | -------------- | ---------- | ------------ |
  | palm      | Palm nut       | land       | 6            |
  | broadleaf | Sapling        | land       | 8            |
  | grass     | Grass tuft     | land       | 2            |
  | seagrass  | Seagrass sprig | the seabed | 3            |

- `plantRefused(kind, spot)` (`landbuild.ts:88`) says why a kind will not grow at a spot. The reasons and their texts
  are in `PLANT_WHY`. In order:
  1. `covered`: something is built over the spot.
  2. `taken`: something already stands there.
  3. Land plants: they need land, and land higher than the wash (`SHORE = 0.08`). Grass may go down to 0.02. They need
     no bare rock and no slope steeper than `STEEP = 0.85`. A palm needs `warm >= 0.45`.
  4. Seagrass: it needs the seabed no deeper than `LIGHT_DEPTH = -1` (about 12 m), and `warm >= 0.15`.
- Seeds come from the picker's Natural tab: items `seed:<kind>` call `pickSeed`.
- A click at a point on the screen, or the work key (which uses the middle of the view), calls `sowHeld(px, py)`.
  - `sowAim` casts a ray through that point onto the ground (`solid.groundAt`).
  - Points further than `SOW_REACH = 0.32` (about 4 m) are refused with "Too far to reach".
- `plantAt(kind, x, z)` builds the `Spot` from `solid.groundAt`, `ground`, `walled`, `builtOver` (the kit over the
  point) and `scenery.solid`. It costs a seed outside Creative, and holds at most 400 plants.

## Seeds, growth and harvest

- Seeds: `seedFrom(item)` (`landbuild.ts:109`) turns gathered `fruit` into a palm nut, `wood` into a sapling, and `kelp`
  into a seagrass sprig. This is applied on gathering. Grass tufts come only from grown grass, or freely in Creative.
- Growth is counted in game days: `grownShare`, `stageOf` (0 seedling, 1 young from 40 %, 2 grown) and `sizeOf`
  (`landbuild.ts:40-47`). `tendPlantings` redraws all plants as instanced pieces when any one changes stage. Grown
  plants use the scenery's own palm, jungle or oak (`flora.ts`) and the scatter's grass clump.
- Harvest: the gather key tries `reapSown` first. That calls `harvestPlantAt`, which gives fruit, wood or kelp, or a
  tuft back for grass, and sets the plant back to 40 % grown.
- Save: `plantings: plantingSave(...)` and `plantingRestore(save?.plantings)` (`landbuild.ts:116`, `:120`). The format
  is `{ plants: [kind, x, z, day][], seeds }`. Rows it cannot read are dropped.
- Shared play: a plant put in or taken from is sent to friends on the same seas (`worldNet.planted`, `worldNet.reaped`;
  `net.ts` `shareWorld`, being added on 2026-12-11).

## How to test

- Unit: `npx vitest run tests/unit/landbuild.test.ts` covers `landStorey`, `plantRefused`, growth, `seedFrom` and the
  save round trip.
- Browser: `npm run test:play -- landbuild/`. It runs two scenarios:
  - `landbuild/hut-on-slope`: a hut on a slope rests on the ground. It is entered by its door, its walls stop a
    walker, and it survives a reload.
  - `landbuild/plant-by-hand`: pick a seed, click to plant it, see a refusal in words, harvest when grown.
- Handles: `testSow`, `testSowAim`, `testHarvestSown`, `testSown`, `testAgeSown(days)`, `testShoreFeet`, `testAshore`
  and `testCellAt`.

## Known gaps

- `scripts/play/scenarios/72-landbuild.mjs:9` writes screenshots to a fixed path in one machine's scratchpad
  (`/private/tmp/claude-501/...`). It should use `test-results/shots` like the other scenarios.
- Warmth for planting is coarse: 1 in warm climates, 0.1 polar, 0.5 otherwise. It is not the sea's own warmth.
- Planted plants are not solid. They are not in `walls` or `solid.ts`, and the scatter and flora know nothing of them.
- `aStill` is decided piece by piece. A build that straddles the shoreline mixes still pieces and swaying ones.
- `landLevel` reads `ground()`, and `ground()` returns a tunnel floor (`caveFoot`) when the walker is in a tunnel near
  that point. Building from inside a tunnel can therefore measure the tunnel floor instead of the hill's top.
- `footings` stands a pile only under a course whose storey equals `landLevel` now. Digging under a finished hut
  changes `landLevel`, so its piles may go. This has not been tested.
