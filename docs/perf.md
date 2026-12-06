# Performance

`npm run perf` loads seven set scenes in headless Chrome and reports how long a frame takes and how much is drawn in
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

## What else the probe sees

- **Draw calls** and **triangles** are given twice: for the picture, and for the sun's view (the shadow map), which
  is drawn into a framebuffer of its own before it.
- **Sent to the GPU a frame** is the vertex data handed to `bufferData` and `bufferSubData` in the median frame: a
  scene that is standing still should send next to nothing.
- **Allocated** is how fast the JS heap grows between collections, in megabytes a second.
- Programs linked while a scene was being measured are counted (there should be none: a game's shaders are made
  ready before its first frame, `scene.warm()`), and so are frames more than 33 and 50 ms apart.
- The page is opened with `?probe`, which has the scene hand its renderer over as `window.__raw` (three's own count
  of programs, geometries and textures goes into `test-results/perf.json`); with `?ratio=1`, which holds the pixel
  ratio where it is instead of letting it follow the frame rate; and with `?gpu`, which has the scene time the GPU
  with `EXT_disjoint_timer_query_webgl2` where the browser offers it. `?gpu` on its own, in any browser, also puts a
  line in the corner of the page saying what the drawing costs.

## Budgets

What is drawn, sent and linked is the same from run to run and machine to machine, so each scene is held to a
budget for it (`BUDGETS` in the script): triangles and draw calls in each of the two views, kilobytes sent in the
median frame, programs linked. A scene over its budget is named and the run fails. The budgets stand about a quarter
above what the scenes measured when they were set: they are there to catch a mesh that has stopped being culled or a
buffer that has gone back to being sent every frame, not to pin the numbers. `--no-budgets` reports without
failing. The timings and the allocation are the machine's as much as the game's; they have budgets too, loose ones,
held to only with `--strict`.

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
- What is drawn is what can be seen. Nothing that lies wholly under an open sea is drawn from above it, nothing out
  of view is drawn in the picture, and nothing outside the sun's view is drawn into the shadow map (`Traits` in
  `src/lab/tessellate/scene.ts`). A Colonist on a deck draws under 0.4 million triangles for the picture and under
  0.1 million for shadows, where it was 1.6 and 1.1 million; the start screen a third of what it did.
- three.js is in a file of its own, and the scene loads apart from the game's script as `main.ts` asks. The game
  itself is still one script: its modules import three.js directly, so it is fetched with the page either way.
