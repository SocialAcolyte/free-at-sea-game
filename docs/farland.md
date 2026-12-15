# Far land (`farland.ts`, `farland.worker.ts`)

What is seen of the world far off: every sea's land out to the horizon, past where scenery.ts has built that sea's
own land, with a few far sails and bird flocks to show the distance. Each sea's land is built once, flattened into a
coarse height map seen from above, and turned into a sheet. All sheets are drawn in **one draw**.

`farland.ts` was being edited while this page was written (the hand-over below landed on 2026-12-11), so its line
numbers move. Search by name.

## The pieces

- `rasterize(parts, half, cell)` lays a sea's faces flat into a square of heights `cell` across. Each square keeps the
  highest face's top and that face's paint. A face too small to cover any square's middle counts in the square it is
  in. Faces under `WET = -0.4` are dropped.
- `sheetOf(raster)` turns the height map into a mesh. It makes faces only round dry land, and takes the edge down to
  `SKIRT = -2.5` so the shore meets the sea without a gap.
- `cellFor(lite)` gives the square size: 3 units, or 5 on a phone. `halfFor(reach)` gives how far round a sea's middle
  its sheet is laid: its reach plus 30.
- `dropOf(d, high, planet)` with `PLANET = 130_000` sinks things past the horizon as a round world would. Hulls go
  first, then beaches. The vertex shader applies it.
- `nextFar(seas, x, z, wanted, range)` picks the sea whose land comes nearest. Only the main-thread fallback uses it.
- Sails: `shipAt(tx, tz, time)`, `shipShown(d)` and `SHIP_TILE = 900` give at most one ship a tile. It is seen only
  between 380 and 2300 units, and fades at the ends of its run. Birds are a few flocks, 70 to 420 units out.
- `ringOf` carries the sea's own disc out past the far plane. The veil ring blends it into the sky's horizon colour.
- `createFarLand(scene, options)` puts it together. Its `tick` runs every frame through `scene.watch`. `info()`,
  `hide()` and `holdHand()` are there for probing by hand. No script in `scripts/` calls them yet.

## The worker

- `workerOf()` starts `new Worker(new URL("./farland.worker.ts", import.meta.url), { type: "module" })` once.
  `made` (built sheets) and `asked` are module-level, so they stay for the rest of the page's life, across games.
- `tick` sends every sea to the worker on the first frame it can. The message is a `FarAsk`:
  `{ id, cell, half, gen: terrainGen }`. `gen` is there because the worker's own `location` is not the page's, so it
  cannot see `?terrain=gen` for itself.
- `farland.worker.ts` runs `sheetOf(rasterize(farFaces(id), half, cell))` and posts the buffers back as transferables
  (a `FarAnswer`).
  - If its own `terrainGen` differs from `gen`, it answers `astray`. The page then retires the worker (`retire`).
  - On an error it answers `sheet: null`, and the sea goes into `failed`.
- Seas are built on the main thread when there is no worker (it could not start, raised an `error`, or was retired)
  and for any sea in `failed`. They are built one at a time: nearest first (`nextFar`), at most one every 1.5 s,
  after frame 30, within 3000 units.
- `farFaces(id)` (`scenery.ts:3044`) builds a sea's land exactly as `raiseRegion` would, on a level seabed, with
  `FAR_BUILD` set. That flag drops tall props and the walls, and coarsens generated land. It draws nothing, and it
  restores the module's face buffers afterwards.

## Wiring (`scenery.ts` about `:3601`)

`createFarLand` is given these options:

- `seas`: every biome with a plan.
- `standing(key)`: whether that sea's region has meshes built.
- `atlas`: `origin + slid`.
- `faces: farFaces`.
- `open(x, z)`: no sail on any sea's land.
- `near`: the land's materials, `[material, rockLook]`.

In dev the far land is on `globalThis.__farland`.

## The hand-over (near land to far sheet)

Where a sea's own land is standing, the two are swapped pixel by pixel by distance from the eye. Inside
`HAND = [140, 205]` units from the eye the built land is drawn. Past it the sheet is drawn. Across the band, a pixel
goes to one or the other by comparing interleaved gradient noise (fixed to the screen) with
`smoothstep(HAND[0], HAND[1], distance)`.

- `fadeNear(material)` adds this discard to each `near` material. The sheet's `LAND_FRAGMENT` takes exactly the pixels
  the land leaves, so no pixel is drawn twice and none is missed.
- The hand-over starts only once every standing sea has its sheet in the draw (`ready`). The band then sweeps in from
  `HAND_SWEEP = [2400, 2.5]`, 2400 units over 2.5 s. Until then the band is parked at `HAND_OFF = 1e5`: the built
  land is drawn to the horizon, and the sheets of standing seas are hidden (`shown = 0`).
- A sea first seen, and not standing, rises out of the water over 150 frames.

## How to test

- Unit: `npx vitest run tests/unit/farland.test.ts` covers `rasterize`, `sheetOf` (dry land only, phone grain),
  `dropOf`, `nextFar`, sails, and `ringOf`.
- Browser: no play scenario covers far land yet. To look by hand, run `npm run dev`, open a sea, and in the console
  call `__farland.info()`. It reports seas made and waiting, slots with `shown` and `handed`, the band, triangles,
  ships, birds, whether the worker is running, and `cell`. `__farland.holdHand([0, 1])` shows only sheets.
  `__farland.hide(true)` turns the whole far view off, to measure its cost.

## Known gaps

- **Under `?terrain=gen` all far land is built on the main thread.** The worker never sees the flag, so it answers
  `astray` and is retired. Every sea's sheet is then built on the main thread, one every 1.5 s. Giving the worker the
  flag in its URL would keep that work off the main thread.
- At most `SLOTS = 32` seas fit in the one draw. Extra seas are silently left out.
- `made` is never invalidated. A change to a sea's plan within one page's life is not seen far off.
- The far sheet ignores what is dug. That only matters if a dug sea is seen from beyond `HAND`.
- There is no browser scenario for the far view or the hand-over. Seams across the band have only been checked by eye
  and with the probe.
