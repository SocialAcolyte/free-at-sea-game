# Ground scatter (`scatter.ts`, `terrain/place.ts`)

`scatter.ts` draws what grows thick on the land round the eye: grass, ferns, pebbles, shrubs, boulders and
driftwood. Thousands of copies are drawn as a dozen or so `InstancedMesh2` meshes. It is purely visual: none of it is
solid, and none of it can be taken. Trees you walk round and plants you gather are still the land's own (`flora.ts`,
`scenery.ts`).

`terrain/place.ts` holds the ecological rules for what grows where on **generated** land. They are pure, with no
three.js.

Line numbers are as of 2026-12-11.

## What is placed where

Each sea's land is a `ScatterSource` (`scatter.ts:318`), built in `scenery.ts` `scattered(region)` (about `:3296`). It
has the ground's `height`, `cover` and `blocked`, a palette, a seed, and, under `?terrain=gen`, the sea's generated
`terrain`. Only one sea is shown at a time: `scatter.show(source)`.

Placement works in square chunks of `CHUNK = 4` (`scatter.ts:86`). A placed copy is a `Float32Array` of
`STRIDE = 10` numbers: x, y, z, turn, width, height, r, g, b, and the point at which it thins out. There are two paths:

- **Bespoke land** uses `placeKind` (`scatter.ts:173`), one call per row of `KINDS` (`scatter.ts:76`). Points come from
  blue noise at the kind's `spacing` (`blueNoise`, `scatter.ts:133`). A point is kept when:
  - it is on cover the kind grows on (`on[cover]`, from the land's paint);
  - it is inside a noise clump mask (`clump`, `share`);
  - it is within the kind's height band (`high`);
  - the slope there is no steeper than `slope`;
  - nothing solid is within `room` of it (`ground.blocked`).
- **Generated land** uses `placeKindByRule` (`scatter.ts:337`). It takes the rule kinds that draw with this model
  (`scatterKinds`) and lays them with `placeIn`. It keeps only the copies clear of `blocked`, and adds this kind's
  height, colour and sink.

`barren` and `barrenTerrain` (`scatter.ts:203`, `:209`) skip open-sea chunks after looking at 25 points.

## Drawing: InstancedMesh2, LOD and culling

`createScatter(scene, lite)` (`scatter.ts:360`):

- `build()` (`:374`) waits for the mesh simplifier (`sculptReady`), sculpts the boulder, shrub and driftwood models
  (`sculpt.ts` `sculptIsland`, at 100 %, 25 % and 6 % of the triangles), and makes one `InstancedMesh2`
  (`@three.ez/instanced-mesh` 0.3.16) per kind and per level. Each uses the wind-bending shader `BENDING`. Only the
  nearest level of tall kinds casts a shadow. `?scatter=0` skips the whole thing, for comparing (`:409`).
- **Culling:** InstancedMesh2 culls each copy against the view, and against the sun's view for shadows, every frame.
  The copies' colours come from the mesh's `colorsTexture`, which the shadow twin shares.
- **LOD:** this is chosen per copy by distance, using separate meshes, not the library's own LOD API.
  - `levelAt(kind, d)` (`:217`) uses the kind's `lods`. For grass these are [5.5, 99], for shrubs and driftwood
    [6, 14], for boulders [7, 16].
  - Far grass is `grassClump(6, 2)`, about a fifth of the triangles of near grass.
- **Distance thinning:** `kept(kind, d, reach)` (`:215`) keeps everything out to 62 % of `far`, then thins to nothing
  at `far`. Each copy's thin-out number decides when it goes, and it shrinks as it goes (`grown`), so nothing pops.
- `lay(ex, ez)` (`:435`) runs when the eye has moved more than 1.2. It clears every mesh and adds the copies of the
  chunks in reach, nearest first. Placing new chunks is limited to 5 ms a frame (3 ms on a phone, `:463`), and the
  rest waits for the next frame. Chunks well out of reach are dropped from the cache.
- The scatter is hidden under water, and when the eye is more than `24 × reach` over the ground (`:524`).
- A phone (`lite`) gets `reach 0.55`, `thin 1.4` and capacities × 0.45.

## The rules (`terrain/place.ts`)

- `RULES` (`place.ts:68`): one row per kind, biggest first. There are trees, rocks, scrub and the strand's succession
  inland, then the seabed's kelp, corals, sponge, seagrass and rubble. Each row gives:
  - `ground` types;
  - bands for `height`, `slope`, `wet`, `light`, `warmth`, `shelter` and `shore` (the distance inland);
  - `edge`, the softness at each end of a band;
  - `spacing`, `room` and `density`;
  - `clump` (seed points fixed to the world);
  - `size`, `skew` and `budget` (the most per square unit);
  - `draws`, the models the game already has for it.
- `GAPS` (`place.ts:103`) lists the kinds with no model of their own yet, and what stands in for each.
- `fit(rule, sample)` (`place.ts:193`) is the smallest of `within(value, band, edge)` (`:177`) across the bands: 0
  outside the niche, 1 in its heart. Measures that run 0 to 1 have open ends (`unit`).
- `placeIn(terrain, x0, z0, size, kinds?)` (`place.ts:248`) works through the rules in order. For each rule it:
  1. skips the rule if its ground and heights are nowhere in the chunk (`near`);
  2. lays `poisson` points (`:141`) seeded by the terrain, the rule and the chunk;
  3. thins them by the clumps (`clumped`, `:222`);
  4. thins them again by fit (`density × thick × √fit`);
  5. checks `foot` (`rise`, `:212`) and crowding (`room`);
  6. scales each by fit and clump, and stops at the rule's `budget`.

  The same terrain and chunk always give the same result.

- Who calls it:
  - `scatter.ts` `placeKindByRule`, for the small kinds.
  - `scenery.ts` `generated()` (`GEN_FLORA`/`GEN_KINDS`, about `:2707`, `placeIn` at about `:2789`), for trees,
    outcrops, mangroves, reeds and wrack, built into the land and added to `SOLID`.
  - `gallery.ts:522`, which shows what each rule draws.

## How to test

- Unit:
  - `npx vitest run tests/unit/scatter.test.ts` covers blue noise, determinism, cover and heights, room and cliffs,
    the phone, chunk bounds, distance thinning and LOD, and sculpted levels.
  - `npx vitest run tests/unit/place.test.ts` covers the rules table, soft edges, determinism, niches, spacing,
    cliffs and dark water, budgets, the strand succession, warmth, lee seagrass, rubble at drops, and feeding the
    scatter.
  - `tests/unit/terrain.test.ts` covers the field the rules read.
- Browser: no play scenario covers the scatter yet. By hand:
  - In the console, `__scatter()` reports chunks, copies, triangles, ms to lay, ms to sculpt, per-kind counts, what
    was drawn after culling, `ruled`, and the source.
  - Add `?terrain=gen` to the address to see the rules on generated seas, and `?scatter=0` to compare without the
    scatter.
  - `terrain.html` is the terrain lab. `gallery.html` shows the rule kinds.
  - `docs/terrain.md` covers the generator itself.

## Known gaps

- The rules only run under `?terrain=gen`, and only for `GENERATED_SEAS` (`terrain/sea.ts`). Bespoke seas use `KINDS`
  and cover.
- Nothing in the game lays the seabed rows of `RULES` (kelp, corals, sponge, seagrass, rubble). Only the gallery
  draws them. The seabed and the reef still use their own placement.
- `placeIn` keeps `room` only between things laid in the same call. So:
  - things on either side of a chunk border can crowd each other;
  - the scatter's small kinds (one call per model) do not keep room from the big flora laid by scenery.ts, apart from
    the `blocked` check.
- `lay` rebuilds every instance after each 1.2 of movement. There is no update of only what changed.
- A mesh at `capacity` silently drops its extra copies.
- Only the focused sea's land is scattered. A neighbouring sea's shore in view has no scatter.
- The scatter is not solid and cannot be harvested. Planted plants (`docs/landbuild.md`) are drawn separately.
