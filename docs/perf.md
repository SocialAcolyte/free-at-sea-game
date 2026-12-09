# Performance

`npm run perf` loads fifteen set scenes in headless Chrome and reports how long a frame takes and how much is drawn
in each, then builds the production bundle and reports its size by chunk. Each scene begins a world through the start
screen as a player does (New World, a look, the world, a site) and stages its moment with the game's test handles:
the start screen and the survey; a base of four hundred cells built with the kit beside the starter raft, from the
raft and from under the water; the player under the water, on the starter raft with the telescope down and at the
eye, ashore at night and on the raft's deck; a tug by the wreck at
night alone and with each of four legends about; and a boat among the Stone Forest's towers.
`npm run perf -- --write` rewrites the baseline below. The script is `scripts/perf/probe.mjs`; what it measured last is
in `test-results/perf.json`, with a screenshot of each scene beside it.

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
  ready, `scene.warm()`, before its picture is first drawn, while the game runs on), and so are frames more than 33
  and 50 ms apart.
- The page is opened with `?probe`, which has the scene hand its renderer over as `window.__raw` (three's own count
  of programs, geometries and textures goes into `test-results/perf.json`); with `?ratio=1`, which holds the pixel
  ratio where it is instead of letting it follow the frame rate; and with `?gpu`, which has the scene time the GPU
  with `EXT_disjoint_timer_query_webgl2` where the browser offers it. `?gpu` on its own, in any browser, also puts a
  line in the corner of the page saying what the drawing costs.
- `--census` says where a scene's draw calls go: for each view (the picture, the sun's, any other target) the calls
  of a frame put down to the line of the game's that made what each one drew, with its name and its triangles, most
  first, and by file. Run it without `--build`, so that the lines are the source's: `npm run perf -- town --census`
  (`--census-rows <n>` for more than thirty lines a view). It also says how many pictures a frame drew: more than one
  is a frame drawn twice over.

## Budgets

What is drawn, sent and linked is the same from run to run and machine to machine, so each scene is held to a
budget for it (`BUDGETS` in the script): triangles and draw calls in each of the two views, kilobytes sent in the
median frame, programs linked. A scene over its budget is named and the run fails. The budgets stand about a quarter
above what the scenes measured when they were set: they are there to catch a mesh that has stopped being culled or a
buffer that has gone back to being sent every frame, not to pin the numbers. `--no-budgets` reports without
failing. The timings and the allocation are the machine's as much as the game's; they have budgets too, loose ones,
held to only with `--strict`. A scene with no line of its own in `BUDGETS` is held only to what every scene is (`any`):
the raft, the legends and the Stone Forest have none yet. The survey's triangle budget was raised to 450,000 when the
survey came to be shown in the first sea, the Coral Isles, with its island in view, instead of over open water.

## Baseline

<!-- baseline:start -->

Measured 2026-12-09 on Apple M1 Pro, 16 GB, Chrome/158.0.8127.90, GPU through ANGLE metal, window 1280 × 800, the production bundle, 5 s a scene.

| Scene          | CPU per frame, median |    p95 |  worst | Frames a second | Draw calls: picture + sun's view | Triangles: picture + sun's view | Sent to the GPU a frame | Allocated |  JS heap |
| -------------- | --------------------: | -----: | -----: | --------------: | -------------------------------: | ------------------------------: | ----------------------: | --------: | -------: |
| start          |                1.1 ms |   3 ms | 4.4 ms |              60 |                          33 + 14 |               341,176 + 121,388 |                    0 kB |  2.2 MB/s | 168.1 MB |
| survey         |                0.4 ms | 0.6 ms | 0.6 ms |              60 |                          38 + 13 |                353,736 + 42,868 |                    0 kB |  2.3 MB/s | 179.2 MB |
| town           |                2.2 ms | 2.6 ms | 2.8 ms |              60 |                         159 + 81 |               679,913 + 204,796 |                 10.1 kB | 26.5 MB/s | 246.7 MB |
| town-below     |                  3 ms | 3.2 ms | 3.5 ms |              60 |                        247 + 119 |             1,270,587 + 645,189 |                 18.1 kB | 44.5 MB/s |   239 MB |
| underwater     |                2.3 ms | 2.6 ms | 3.2 ms |              60 |                        220 + 100 |               801,598 + 277,850 |                 21.9 kB | 26.7 MB/s | 229.3 MB |
| raft           |                1.7 ms |   2 ms |   3 ms |              60 |                         159 + 54 |                460,244 + 97,818 |                  7.3 kB | 22.3 MB/s | 236.9 MB |
| raft-telescope |                1.6 ms | 1.9 ms | 2.1 ms |              60 |                          71 + 54 |                321,036 + 97,818 |                  7.6 kB | 22.2 MB/s | 221.5 MB |
| myth-none      |                1.8 ms | 2.1 ms | 2.4 ms |              60 |                         170 + 59 |                385,121 + 76,255 |                  6.6 kB | 25.7 MB/s | 224.8 MB |
| myth-kraken    |                  2 ms | 2.2 ms |   3 ms |              60 |                         181 + 59 |                433,413 + 76,255 |                  6.6 kB | 29.7 MB/s | 239.3 MB |
| myth-serpent   |                1.9 ms | 2.1 ms | 2.6 ms |              60 |                         180 + 70 |                423,869 + 82,287 |                  6.6 kB | 26.3 MB/s | 231.7 MB |
| myth-island    |                1.6 ms | 1.9 ms |   3 ms |              60 |                         116 + 59 |                437,292 + 76,255 |                    8 kB | 14.1 MB/s | 223.9 MB |
| myth-dutchman  |                1.8 ms |   2 ms | 2.4 ms |            60.2 |                         182 + 58 |                427,895 + 75,715 |                  5.7 kB | 29.2 MB/s | 226.1 MB |
| karst          |                  2 ms | 2.2 ms | 2.4 ms |              60 |                         166 + 78 |               536,544 + 196,204 |                  7.8 kB | 21.3 MB/s |   234 MB |
| island-night   |                1.8 ms | 2.6 ms | 4.8 ms |              60 |                         173 + 72 |               799,966 + 508,526 |                  2.8 kB | 36.6 MB/s |   216 MB |
| deck           |                1.6 ms | 1.8 ms | 2.4 ms |              60 |                         127 + 55 |                469,570 + 98,222 |                  4.2 kB | 19.1 MB/s | 224.9 MB |

- **start**: The start screen: the sea and the animals.
- **survey**: The survey: six sites in the first sea.
- **town**: A base of 400 cells of deck laid with the kit beside the starter raft, a bunk or a machine on most of them, lived in, at midday (420 cells, 174 residents).
- **town-below**: The same town, looking up from under the water.
- **underwater**: The player three metres under, off the starter raft, by day.
- **raft**: The player on the starter raft by day, looking out over the water, the telescope in hand.
- **raft-telescope**: The same, the telescope at the eye at 8×: the eye's own camera narrowed, nothing drawn twice (9.6° through it).
- **myth-none**: The same tug by the wreck at night with none of the legends about: what the four below are measured against.
- **myth-kraken**: A tug at night in a kraken's arms: eight arms up round her and its body under her.
- **myth-serpent**: A sea serpent alongside a tug at dusk: eight lengths of it, its coils out.
- **myth-island**: The island fish asleep a short way off a tug by day, its back out.
- **myth-dutchman**: The Flying Dutchman under sail near a tug in a storm at night, lanterns lit.
- **karst**: A player in a boat among the Stone Forest's towers by day, the giants, the arch and the hong in view (land 188539 triangles in 17 draws, built in 213 ms).
- **island-night**: The player ashore on the island at night, with the Gaunts out.
- **deck**: The player standing on the starter raft's deck, built with the kit, by day.

| File in the production bundle                     |          Size |      Gzipped |
| ------------------------------------------------- | ------------: | -----------: |
| `assets/index-[hash].js`                          |     1218.3 kB |       473 kB |
| `assets/three-[hash].js`                          |      740.3 kB |     189.9 kB |
| `assets/index-[hash].css`                         |         64 kB |      14.3 kB |
| `assets/rig-[hash].js`                            |       35.2 kB |      14.6 kB |
| `assets/scene-[hash].js`                          |       33.1 kB |      13.5 kB |
| `assets/anton-latin-ext-400-normal-[hash].woff2`  |       30.6 kB |      30.6 kB |
| `assets/anton-latin-ext-400-normal-[hash].woff`   |       27.4 kB |      27.4 kB |
| `assets/anton-latin-400-normal-[hash].woff2`      |       18.2 kB |      18.2 kB |
| `index.html`                                      |       15.6 kB |       4.2 kB |
| `assets/anton-latin-400-normal-[hash].woff`       |       15.3 kB |      15.3 kB |
| `assets/weather-[hash].js`                        |       10.4 kB |       4.5 kB |
| `assets/anton-vietnamese-400-normal-[hash].woff2` |        8.5 kB |       8.5 kB |
| `assets/anton-vietnamese-400-normal-[hash].woff`  |        6.7 kB |       6.7 kB |
| `assets/lights-[hash].js`                         |        1.7 kB |       0.9 kB |
| **Total**                                         | **2225.2 kB** | **821.4 kB** |

<!-- baseline:end -->

## Reading the baseline

- The game's own code takes under four milliseconds of a 16.7 ms frame in every scene on this machine: about two in
  most, 2.2 to 3 in the base of four hundred cells, half a millisecond on the start screen and the survey. Whatever
  slows a weaker machine, it is not the simulation: it is what is drawn. (This baseline was taken while other browser
  runs were going on the same machine: the counts hold from run to run, the timings may read a little high.)
- What is drawn is what can be seen. Nothing that lies wholly under an open sea is drawn from above it, nothing out
  of view is drawn in the picture, and nothing outside the sun's view is drawn into the shadow map (`Traits` in
  `src/lab/tessellate/scene.ts`). The player on the starter raft draws about 0.47 million triangles for the picture and
  under 0.1 million for shadows. The telescope at the eye draws less than the eye alone (fewer calls, fewer triangles): the
  view is narrowed, not drawn twice.
- The town and the town from below are within their budgets for draw calls: 159 + 81 and 247 + 119 now that the base
  is built only with the kit (209 + 128 and 299 + 167 with the hex decks, and 480 + 362 and 560 + 400 on the morning
  of 2026-12-08). What the calls were, `--census` says: a person was fourteen
  calls in each view, one for each part of the figure; what floats beside each of forty-one villages (canoes, buoys,
  lines) was drawn whether it could be seen or not, in both views; a chimney's smoke was a call for each puff; and the
  rubbish on the sea a call for each kind of it in each patch. A figure is now one call (`asOne` in `rig.ts`: its parts
  merged, each corner placed by the joint it hangs from), and so is the hand before the eyes; what floats by a village
  is left out where it cannot be seen; the smoke is one call; and the rubbish is one for each kind in each square of
  sea, which costs a few tens of thousands of small triangles more. Every other scene draws fewer calls for it too.
  The town from below is still over its budget for triangles in the sun's view (645,189 against 550,000; it was
  786,411 with the hex decks): that budget is left where it is so that the run says so.
- The town is seen through the player's eyes from the starter raft, as the one game begins, and not from above.
- three.js is in a file of its own, and the scene loads apart from the game's script as `main.ts` asks. The game
  itself is still one script: its modules import three.js directly, so it is fetched with the page either way. That
  script was 1,388 kB (537 kB gzipped) at the last baseline, with the hex decks; without them it is 1,218 kB (473 kB).
