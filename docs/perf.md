# Performance

`npm run perf` loads six set scenes in headless Chrome and reports how long a frame takes and how much is drawn in
each, then builds the production bundle and reports its size by chunk. `npm run perf -- --write` rewrites the
baseline below. The script is `scripts/perf/probe.mjs`; what it measured last is in `test-results/perf.json`, with a
screenshot of each scene beside it.

## What the numbers are

- **CPU per frame** is the time the game's own `requestAnimationFrame` callbacks ran: the simulation and the calls
  that tell the GPU what to draw. It does not include the GPU's own time. At 60 frames a second a frame has 16.7 ms;
  this is the share of it the game's code uses on this machine.
- **Frames a second** is how often the game redrew. Chrome presents at the display's rate at most, so this cannot
  show headroom; a number under the display's rate means frames were missed (or, on the start screen, that the game
  chose not to redraw).
- **Draw calls** and **triangles** are counted per frame by wrapping the WebGL2 draw functions before the game
  loads. Instanced draws count as one call and as triangles × instances.
- **JS heap** is `performance.memory.usedJSHeapSize` when the scene had settled.

Compare a run with the baseline on the same machine. The numbers are for the GPU through ANGLE in headless Chrome,
at 1280 × 800 and a device pixel ratio of 1: a player's laptop at a higher pixel ratio will differ.

## What cannot be measured yet

The game keeps its three.js renderer to itself, so `renderer.info` (geometries and textures alive, shader programs
compiled) is out of reach, and GPU time is not measured at all. Two small additions to `src/` would make both
available to the probe, with no cost when it is not running:

1. `scene.renderer` (or `scene.info()` returning `renderer.info.render` and `renderer.info.memory`) on the object
   `createTessellate` returns in `src/lab/tessellate/scene.ts`, and `renderer: scene.renderer.info` added to the
   game's `debug()`. That gives leaks a number: geometries and textures should be the same after going to another
   base and back (the browser suite checks the scene's object count for this today, which is coarser).
2. A `?gpu` switch that wraps each frame in an `EXT_disjoint_timer_query_webgl2` query and adds the result to
   `debug()`, for the GPU's side of a frame.

## Baseline

<!-- baseline:start -->

Measured 2026-11-30 on Apple M1 Pro, 16 GB, Chrome/158.0.8127.90, GPU through ANGLE metal, window 1280 × 800, the production bundle, 5 s a scene.

| Scene        | CPU per frame, median |    p95 |  worst | Frames a second | Draw calls | Triangles | JS heap |
| ------------ | --------------------: | -----: | -----: | --------------: | ---------: | --------: | ------: |
| start        |                0.7 ms | 1.4 ms | 1.8 ms |            60.2 |        109 | 1,913,501 |   76 MB |
| survey       |                0.4 ms | 0.5 ms | 0.6 ms |              60 |        109 | 1,669,237 |   68 MB |
| town         |                1.7 ms | 2.2 ms | 2.6 ms |              60 |        311 | 2,813,354 | 85.6 MB |
| town-below   |                1.2 ms | 1.4 ms | 1.8 ms |            60.2 |        302 | 2,960,740 | 86.4 MB |
| underwater   |                1.4 ms | 1.6 ms | 1.8 ms |              60 |        227 | 2,418,547 | 71.1 MB |
| island-night |                1.1 ms | 1.5 ms | 1.7 ms |              60 |        282 | 2,433,373 | 83.2 MB |

- **start**: The start screen: the sea, the loose pontoons, the animals.
- **survey**: The survey: six sites over open water.
- **town**: A Mayor's town of 40 platforms with something built on every deck, from above, at midday (40 platforms, 88 residents).
- **town-below**: The same town, looking up from under the water.
- **underwater**: A Colonist three metres under, off the quay, by day.
- **island-night**: A Colonist ashore on the island at night, with the Gaunts out.

| File in the production bundle                     |          Size |      Gzipped |
| ------------------------------------------------- | ------------: | -----------: |
| `assets/index-[hash].js`                          |     1199.3 kB |     386.5 kB |
| `assets/index-[hash].css`                         |       37.9 kB |       8.7 kB |
| `assets/anton-latin-ext-400-normal-[hash].woff2`  |       30.6 kB |      30.6 kB |
| `assets/anton-latin-ext-400-normal-[hash].woff`   |       27.4 kB |      27.4 kB |
| `assets/rig-[hash].js`                            |       25.1 kB |      10.4 kB |
| `assets/anton-latin-400-normal-[hash].woff2`      |       18.2 kB |      18.2 kB |
| `assets/anton-latin-400-normal-[hash].woff`       |       15.3 kB |      15.3 kB |
| `index.html`                                      |       15.2 kB |       4.1 kB |
| `assets/anton-vietnamese-400-normal-[hash].woff2` |        8.5 kB |       8.5 kB |
| `assets/anton-vietnamese-400-normal-[hash].woff`  |        6.7 kB |       6.7 kB |
| **Total**                                         | **1384.2 kB** | **516.4 kB** |

<!-- baseline:end -->

## Reading the baseline

- The game's own code takes one to two milliseconds of a 16.7 ms frame in every scene on this machine. Whatever
  slows a weaker one, it is not the simulation: it is what is drawn.
- Two to three million triangles go to the GPU every frame, 1.9 million of them on the start screen with no town
  at all. That is the sea, the pontoons and the land, drawn once for the picture and again for shadows. A
  40-platform town adds about 0.9 million triangles and 200 draw calls to it.
- The whole game is one script of 1.2 MB (387 kB gzipped). `main.ts` imports the scene with `await import(...)`
  so that it could load apart, but `game/world.ts` imports the same module statically, so Vite keeps it in the main
  chunk and says so when it builds; `game/gear.ts` is in the same position with `game/body.ts`. three.js is not
  split out either.
