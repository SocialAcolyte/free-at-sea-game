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

Not yet measured: run `npm run perf -- --write`.

<!-- baseline:end -->
