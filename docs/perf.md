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

Measured 2026-12-06 on Apple M1 Pro, 16 GB, Chrome/158.0.8127.90, GPU through ANGLE metal, window 1280 × 800, the production bundle, 5 s a scene.

| Scene         | CPU per frame, median |    p95 |  worst | Frames a second | Draw calls: picture + sun's view | Triangles: picture + sun's view | Sent to the GPU a frame | Allocated |  JS heap |
| ------------- | --------------------: | -----: | -----: | --------------: | -------------------------------: | ------------------------------: | ----------------------: | --------: | -------: |
| start         |                0.5 ms | 0.6 ms | 0.8 ms |              60 |                          34 + 15 |               371,740 + 151,952 |                    0 kB |  2.2 MB/s | 163.7 MB |
| survey        |                0.5 ms | 0.9 ms |   1 ms |              60 |                           33 + 8 |                 179,280 + 9,412 |                    0 kB |  2.1 MB/s | 159.3 MB |
| town          |                1.7 ms | 2.1 ms | 2.2 ms |              60 |                        158 + 123 |               562,454 + 287,966 |                  0.5 kB | 11.8 MB/s | 259.8 MB |
| town-below    |                  2 ms | 2.5 ms | 2.9 ms |              60 |                        239 + 135 |               874,959 + 424,144 |                 12.7 kB | 16.2 MB/s | 258.7 MB |
| underwater    |                2.4 ms | 2.9 ms | 3.5 ms |              60 |                        274 + 119 |               814,764 + 281,171 |                 17.9 kB | 17.1 MB/s |   208 MB |
| island-night  |                  2 ms | 2.6 ms | 3.5 ms |            60.2 |                         272 + 94 |               806,172 + 501,850 |                    0 kB | 26.7 MB/s | 203.8 MB |
| colonist-deck |                1.7 ms | 2.2 ms | 3.4 ms |            60.2 |                         188 + 82 |                372,580 + 62,638 |                  0.4 kB | 12.7 MB/s | 204.1 MB |

- **start**: The start screen: the sea, the loose pontoons, the animals.
- **survey**: The survey: six sites over open water.
- **town**: A Mayor's town of 40 platforms with something built on every deck, from above, at midday (40 platforms, 88 residents).
- **town-below**: The same town, looking up from under the water.
- **underwater**: A Colonist three metres under, off the quay, by day.
- **island-night**: A Colonist ashore on the island at night, with the Gaunts out.
- **colonist-deck**: A Colonist standing on the first deck, by day.

| File in the production bundle                     |          Size |      Gzipped |
| ------------------------------------------------- | ------------: | -----------: |
| `assets/index-[hash].js`                          |     1091.9 kB |     420.4 kB |
| `assets/three-[hash].js`                          |      740.3 kB |     189.9 kB |
| `assets/index-[hash].css`                         |       53.6 kB |      11.8 kB |
| `assets/scene-[hash].js`                          |       47.5 kB |      18.4 kB |
| `assets/rig-[hash].js`                            |       31.2 kB |        13 kB |
| `assets/anton-latin-ext-400-normal-[hash].woff2`  |       30.6 kB |      30.6 kB |
| `assets/anton-latin-ext-400-normal-[hash].woff`   |       27.4 kB |      27.4 kB |
| `assets/anton-latin-400-normal-[hash].woff2`      |       18.2 kB |      18.2 kB |
| `index.html`                                      |       16.5 kB |       4.4 kB |
| `assets/anton-latin-400-normal-[hash].woff`       |       15.3 kB |      15.3 kB |
| `assets/weather-[hash].js`                        |       10.4 kB |       4.5 kB |
| `assets/anton-vietnamese-400-normal-[hash].woff2` |        8.5 kB |       8.5 kB |
| `assets/anton-vietnamese-400-normal-[hash].woff`  |        6.7 kB |       6.7 kB |
| `assets/lights-[hash].js`                         |        1.7 kB |       0.9 kB |
| **Total**                                         | **2099.7 kB** | **769.8 kB** |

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
