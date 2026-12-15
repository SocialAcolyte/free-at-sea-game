# Render and physics research: waves, "Nanite", fields

Researched 2026-12-10 against three r187 as installed here. Read-only: nothing in the game was changed for this.
Links are at the end, grouped by area. Where a project is a research demo, it says so.

## The short answer

1. **Stay on WebGL2 for the next phase.** Almost everything that would make the sea and the craft feel better can
   be done on the current renderer, with no headers, no WASM threads and no shader port.
2. **Waves:** replace the three hand-tuned sines with one wave table, drawn from a JONSWAP spectrum at game scale,
   that both the GLSL and the TypeScript read. That gives about 8 to 16 Gerstner trains for the shape and the
   physics, plus a GPU-only detail layer for small waves that no hull can feel. Boats then match the drawn sea
   exactly, by construction, with no readback. A worker-side FFT is the step after that, if the analytic sea ever
   looks too regular.
3. **"Nanite":** the game does not have a triangle problem. The worst measured scene draws 1.3M triangles in 247
   calls at 3 ms CPU on an M1 Pro. The real wins are LODs made with meshoptimizer in a Worker, shadow LODs, and
   moving the land builds off the main thread (the Stone Forest takes 213 ms to build). Real cluster LOD
   (`MeshletDrawingPipeline`) now ships inside three r187, but only for WebGPU and node materials. Keep it for later.
4. **Fields:** write a small `fields.ts` of pure functions (wind, cushion, downwash, wake, vortex, drag zones) with
   Blender-style falloffs and half-life springs. Each field both pushes bodies on the CPU and feeds the shader's
   existing wake and ripple uniforms, so what you see and what you feel come from one source. This is the cheapest
   and most fun item on the list.
5. **WebGPU later, and only behind a WebGL2 fallback.** Support is about 88% of users today. Firefox still has it
   off by default on Linux and Android, and Chrome on Android needs Android 12 with a Qualcomm or ARM GPU. Moving
   this codebase means porting 82 `scene.shader` materials (about 36 GLSL vertex shaders, plus the shared chunks,
   the water, the sky and the custom sun-shadow pass) to TSL. It also means rewriting the perf probe, which wraps
   WebGL2 draw calls. That is weeks of work, not days. Three r187 has a bridge, `WebGLNodesHandler`, that lets TSL
   materials run in `WebGLRenderer`, so the port can be done one material at a time before the switch.
6. **Skip for now:** Nanite proper (Scthe's demo), raymarched SDF far fields, wave particles, SharedArrayBuffer or
   WASM threads on GitHub Pages, a rigid-body engine for boats, and GPU readback as the main source for buoyancy.

## What the game is today (facts this rests on)

- `three` 0.187.0, `THREE.WebGLRenderer` (WebGL2) created in `src/lab/tessellate/scene.ts:152`. The game has no
  postprocessing composer. The `three/webgpu` and `three/tsl` builds are in `node_modules`, as are
  `examples/jsm/postprocessing/*` (the WebGL passes) and `examples/jsm/tsl/display/*` (the WebGPU node passes,
  e.g. TRAA, GTAO, SSR, bloom).
- `meshoptimizer` 1.1.1 is in `node_modules` only as a dependency of `@types/three`, which is a dev dependency. It
  is not a runtime dependency of the game. Three also bundles its own `examples/jsm/libs/meshopt_simplifier.module.js`,
  `meshopt_clusterizer.module.js` and `meshopt_decoder.module.js`, so the simplifier can be used without adding a
  package.
- Three r187 also ships `examples/jsm/pipelines/MeshletDrawingPipeline.js`, `VisibilityBufferDrawingPipeline.js`
  and `utils/MeshletGeometryUtils.js`. These are GPU-driven cluster LOD and culling for `WebGPURenderer`, set
  through the experimental `renderer.drawingPipeline`.
- **The sea** is three sine trains (46, 24 and 13 units long) written twice: in `swell()` in
  `src/lab/tessellate/shaders/common.glsl` and in `swell()` in `src/game/swell.ts`. The CPU and GPU already agree
  because both evaluate the same closed form at the same `uTime`. That is the right architecture to keep. The disc
  follows the eye and fades the swell out by 900 units. Wakes (8) and ripples (12) are shader uniforms only, and
  nothing physical feels them.
- **Scale:** 1 unit is about 12 m (`docs/architecture.md`), so g = 9.81 / 12 ≈ 0.82 units/s². At that g, real
  deep-water dispersion (ω = √(gk)) gives 0.33, 0.46 and 0.63 rad/s for the three trains. The code uses 0.52, 0.78
  and 1.1, so today's sea runs about 1.6 to 1.75 times faster than physical. Any spectrum-based sea needs a
  deliberate time-scale knob, or it will feel slower.
- **The physics** is arcade and plain-number. `helm.ts` steers a `Hull` with ease curves. Decks ride `deckLiftAt`
  (the swell plus a tilt from the slope), and things afloat use `heightAt`, `slopeAt` and `lurchAt`. There are no
  Workers anywhere in `src`.
- **Perf** (`docs/perf.md`, M1 Pro, Chrome 158): CPU 0.4 to 3 ms a frame, at most 1.27M triangles in the picture
  and 645k in the sun's view, at most 247 + 119 draw calls. The build bundle is 821 kB gzipped. Phones are where
  the budget is tight: the scene already drops the pixel ratio and antialiasing there.
- **Hosting** is GitHub Pages, which cannot set COOP/COEP headers. So `SharedArrayBuffer` and WASM threads are
  unavailable without a service-worker hack. The LAN server (`scripts/net/serve.mjs`) could set them, but players
  on the public site would not get them.

## 1. Wave solvers

### The principle that decides most of this

A hull only feels waves longer than about half its own length. Anything shorter averages out under it. So split
the sea into two bands:

- **Physics band:** long waves (swell and wind-sea peaks), evaluated identically on the CPU and the GPU. With a
  shared closed form or a shared small grid, "boats read the same height the GPU draws" is true by construction,
  with no readback and no latency.
- **Look band:** everything short (chop, capillaries, foam, glitter). It is GPU-only: normal maps or FFT detail that
  never moves geometry enough to matter to a hull.

This is how production oceans handle it. Crest, for example, offers asynchronous GPU queries, which take a couple
of frames, plus a CPU fallback. It says outright that buoyancy is not its focus.

### Candidates

|                 | A. Spectrum-sampled Gerstner, shared table                                                                                                                                                                                                                                   | B. Small FFT in a Worker, uploaded as a texture                                                                                                                                                                                                    | C. GPU FFT cascades in WebGPU compute                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What            | 8 to 16 Gerstner or sine trains whose lengths, amplitudes and directions are sampled once from JONSWAP plus directional spreading, at game scale. One TS table generates the GLSL constants (or a uniform array) and the CPU function.                                       | A 64² or 128² Tessendorf FFT of the physics band, run in a Worker. The main thread uploads it as a `DataTexture`, and both the vertex shader and `heightAt` sample the same array. GPU-only detail on top.                                         | Several 256² cascades (as in noniv/web-ocean), GPU compute per frame. Boats either read back asynchronously or run their buoyancy on the GPU.                                                                                                                                                                                                                                                                                                                 |
| Renderer        | WebGL2 now                                                                                                                                                                                                                                                                   | WebGL2 now                                                                                                                                                                                                                                         | WebGPU only                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Reference code  | GPU Gems ch. 1 (Finch); WaterThreeJS on gitee (Gerstner plus a CPU float function, licence not checked); the game's own `swell()` pair                                                                                                                                       | jbouny/fft-ocean (MIT, WebGL1-era three, shader FFT, old); BarthPaleologue/WebTide (MIT, Babylon + WebGPU, Phillips and JONSWAP); Tessendorf's notes for the maths                                                                                 | noniv/web-ocean (MIT, raw WebGPU, 6 cascades × 256², JONSWAP + Donelan-Banner, no engine, Chrome-tested, no objects in the water); luma.gl `SpectralOceanSimulation` (MIT, WebGPU only, one Phillips patch per instance, its API moved between docs versions); PhilCrowther/Aviation Ocean module (three r180, WebGL2 and WebGPU versions; licence not stated in the thread, so check the repo; the author says his WebGL2 build failed on iPhone under r184) |
| Match for boats | Exact                                                                                                                                                                                                                                                                        | Exact if the CPU samples the same array (bilinear, same texel centres)                                                                                                                                                                             | Async readback (`renderer.getArrayBufferAsync`, 1 to 3 frames late), or move float physics onto the GPU as three's `webgpu_compute_water` does with its ducks                                                                                                                                                                                                                                                                                                 |
| CPU cost        | 16 trains × 4 to 8 probes × dozens of floaters is well under 0.1 ms                                                                                                                                                                                                          | Worker: about 1 to 2 ms per update for 3 fields at 128²; main thread: upload only                                                                                                                                                                  | Small on the CPU. GPU cost is real on phones.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Effort          | 3 to 5 days, including the GLSL/TS generator, tests that compare both, and the time-scale knob                                                                                                                                                                               | 6 to 10 days, on top of A's table                                                                                                                                                                                                                  | 10 to 20 days, after the WebGPU switch                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Risk            | Low. Too few trains look periodic; fix with the detail band and a slow phase drift. Gerstner moves points sideways, so `heightAt(x,z)` needs 2 or 3 fixed-point iterations to find the right sample, or use plain sines for height and fake the choppiness in the look band. | Medium. A 128² RGBA16F texture is 128 kB a frame, against today's 7 to 22 kB "sent to the GPU" budget, so use 64² or update at 30 Hz and blend. The tiles repeat, so rotate and scale cascades. Exact float agreement needs care with half floats. | High. Phones, Safari's early WebGPU bugs, no WebGL2 fallback in luma.gl, readback latency, and the whole shader port first.                                                                                                                                                                                                                                                                                                                                   |

Note that three's own `webgpu_ocean` and `webgl_shaders_ocean` examples are the scrolling-normal-map `WaterMesh` and
`Water`, not FFT oceans. They are no use as a wave solver.

### Local interaction: height-field (shallow-water-style) sims

For wakes, splashes, a drone's downwash rings and a hull pushing water aside, a small simulated height field beats
more uniforms:

- **three `webgl_gpgpu_water`** (MIT, WebGL2, `GPUComputationRenderer`, 128² ping-pong). It floats its ducks with a
  synchronous `readRenderTargetPixels` per duck. That stalls the GPU pipeline, so don't copy that part.
- **three `webgpu_compute_water`** (MIT, TSL compute). Same simulation, with the duck physics run on the GPU, so
  there is no readback at all.
- **Evan Wallace's WebGL Water** (the classic float-texture height-field pool). It is the best short read on the
  technique. The licence on the original repo was not confirmed. The WebGPU port by Will Eastcott says MIT for its
  own code.

How it would plug in here: a 128² field covering about 40 units around the player's craft (it moves with the
craft, like the sea disc follows the eye), added to the analytic sea in `water.vert` and to the normals in
`water.frag`. It replaces `uWakes` and `uRipples` as the splat source. Keep it cosmetic at first, so hulls do not
need to read it. If a few probes ever need it, WebGLRenderer r187 has `readRenderTargetPixelsAsync` (PBO plus fence,
no stall). That works for 1 to 4 pixels a frame, a frame or two late. **4 to 7 days. Medium risk** on phones
(float render targets need `EXT_color_buffer_float`; fall back to half float or turn it off on `lite`).

**Wave particles** (Yuksel et al., 2007) are lovely, but I found no maintained web implementation, only papers and
a 2015 student thesis. Research only. Skip them: the height field above gives the same "boats make waves" feel.

### Threads, WASM and engines

- **Plain Workers with transferable `ArrayBuffer`s need no special headers.** They work on GitHub Pages today, and
  they are enough for an FFT (option B), land building and LOD simplification.
- **`SharedArrayBuffer` and WASM threads** need cross-origin isolation (COOP + COEP). GitHub Pages cannot send those
  headers, and GitHub has had an open request for that since 2022. The workaround is `coi-serviceworker` (MIT) or
  its smaller fork `mini-coi`. Both reload the page on the first visit and block any cross-origin resource that
  lacks CORP headers. Service workers also behave differently in iOS in-app web views. Only adopt this if something
  truly needs shared memory. Nothing on this list does.
- **JoltPhysics.js** (MIT, npm `jolt-physics`) has `wasm-compat-multithread` builds, which need isolation as above.
  Its C++ core has a buoyancy-impulse helper, but I did not confirm that the JS bindings expose it. It is a fine
  engine, but adopting one would replace the arcade `helm.ts` model that the game is tuned around. Not
  recommended. A 4 to 8 probe spring-damper on the shared sea (see section 3) gives heave, pitch and roll for a
  fraction of the cost and complexity.

## 2. "Nanite in the browser": cluster LOD, impostors, streaming, SDFs

### Honest framing

Nanite exists to draw film-quality, authored meshes with billions of triangles. This game builds its geometry in
code and draws at most about 1.3M triangles. On desktop it is neither geometry- nor CPU-bound. Where it hurts:

- the **sun's shadow view** (up to 645k triangles in `town-below`),
- **draw calls in towns** (247 + 119),
- **phones** (fill rate, not triangles),
- **build hitches**: the karst land is built in 213 ms on the main thread.

So the useful part of "Nanite" here is cheap LODs, shadow LODs and building geometry off the main thread, not
virtual geometry.

### Candidates

|          | A. three r187's `MeshletDrawingPipeline`                                                                                                                                                                                                                           | B. three-virtual-geometry                                                                                                                                      | C. Scthe/nanite-webgpu                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| What     | Built-in GPU-driven cluster LOD (64-triangle meshlets, 6 simplified levels made with meshoptimizer), frustum and occlusion culling, plus a visibility-buffer variant with a software rasteriser. Examples: `webgpu_meshlets`, `_city`, `_instanced`, `_materials`. | A library for three's `WebGPURenderer`: cluster DAG, compute culling, one draw per mesh, `vg-bake` tool. Claims 5.7B triangles at 160 to 230 fps on an M4 Pro. | The well-known WebGPU Nanite demo: meshlet DAG, software raster, impostors.                               |
| Licence  | MIT (in three)                                                                                                                                                                                                                                                     | MIT, © 2026                                                                                                                                                    | MIT                                                                                                       |
| Maturity | In three's tree, but `drawingPipeline` is marked experimental. Materials must be opaque or alpha-tested node materials. Vertex-deforming `positionNode`s are accepted, with culling bounds estimated.                                                              | v0.1. Static meshes only, one UV set, no streaming.                                                                                                            | Research demo. The author has moved on. Chrome only, 16-bit depth (z-fighting), no streaming, no shadows. |
| Renderer | WebGPU (node materials)                                                                                                                                                                                                                                            | WebGPU, r180+                                                                                                                                                  | WebGPU                                                                                                    |
| Fit here | Good later for the karst towers and big towns, once materials are TSL                                                                                                                                                                                              | Possible, but A is in-tree and will be maintained with three                                                                                                   | Read it to learn. Don't ship it.                                                                          |
| Effort   | 3 to 5 days after the WebGPU switch                                                                                                                                                                                                                                | similar                                                                                                                                                        | n/a                                                                                                       |
| Risk     | Medium (experimental API)                                                                                                                                                                                                                                          | Medium-high (young, single author)                                                                                                                             | High                                                                                                      |

### What to do on WebGL2 instead (works today)

- **LODs made in a Worker with meshoptimizer's simplifier.** The procedural builders already produce
  `BufferGeometry`. Post the arrays to a Worker, run `meshopt_simplify` (with `Prune` and `Permissive`, as three's
  `MeshletGeometryUtils` does) for 2 or 3 levels, and hand back transferable buffers. Use `THREE.LOD` for single
  big pieces such as karst towers and islands. **3 to 5 days. Low risk.**
- **Instanced and batched LOD with shadow LODs:**
  - `@three.ez/instanced-mesh` (`InstancedMesh2`, MIT, about 490 stars, docs and tests) adds per-instance LOD,
    `addShadowLOD`, BVH frustum culling and dynamic capacity. That fits the game's many `InstancedMesh`es (reef,
    seabed, flora, villages).
  - `@three.ez/batched-mesh-extensions` (MIT) adds LOD and a BVH to `BatchedMesh`. Three's own
    `webgl_batch_lod_bvh` example uses it.
  - Shadow LODs go straight at the biggest triangle count in the probe.
  - **3 to 6 days. Low-medium risk.** Check it with `npm run perf -- --census`.
- **Build land off the main thread.** Move the pure geometry functions (`karst.ts`, `scenery.ts`, `reef.ts`
  builders) into a Worker and keep `scene.adopt` on the main thread. This removes the 213 ms hitch and is the real
  "streaming" for a game with procedural geometry: build near content first, far content later and coarser. (Gzip
  and `EXT_meshopt_compression` only matter for shipped glTF, which this game has none of.) **4 to 8 days,**
  depending on how much a builder touches the DOM or shared state. **Medium risk.**
- **Impostors for far islands:**
  - Three's dev branch (after r187, so expect r188 or later) adds `objects/Impostor.js` and `utils/ImpostorAtlas.js`
    (example `webgpu_impostors`). They import `three/webgpu`, so they are WebGPU or node materials only.
  - agargaro/octahedral-impostor (MIT) is described by its author as work in progress.
  - For WebGL2 today, the cheapest route is a "skyline ring": every few seconds, render the islands beyond about
    300 units into a horizon cylinder texture, and draw them as one band under the fog. **3 to 5 days. Medium
    risk** (parallax as the player moves; refresh it on distance travelled).

### SDF approaches

- **Raymarched SDF islands or far field:** skip. It costs per pixel (bad on phones). It also has to agree with raster
  depth, the custom sun shadow map, fog and the water's reflection, and I found no maintained reference that does
  that hybrid well.
- **SDFs as data:** yes. Bake a coarse distance-to-shore texture per sea (or per island). Use it for shoreline foam
  and shoaling (waves slow and steepen in the shallows), shallow-water colour, damping the sea near beaches (which
  also stops hulls bobbing through sand), boat grounding, and AI path costs. It is cheap, works on WebGL2, and the
  CPU and GPU read the same texture. **3 to 4 days. Low risk.**

## 3. Fields and weights: cheap, coherent physics

No library is needed. Like `helm.ts`, this should be plain numbers in a pure module, tested with vitest. The
designs to borrow from:

- **Blender force fields:** shape (point, plane, tube, cone), falloff power 1/rⁿ, min distance (full strength
  inside) and max distance (none outside), plus noise amount and seed.
- **Unreal Chaos physics fields:** uniform vector, radial vector, radial falloff (linear, inverse, squared,
  logarithmic), noise, and operator fields that add or multiply other fields.
- **Daniel Holden's "Spring-It-On":** exact, frame-rate-independent dampers and critically damped springs set by a
  half-life. This is the right primitive for every "ease toward the target" in the craft code. It replaces the ad
  hoc `ease(dt, seconds)` calls with something that composes.

### Proposed shape

`src/game/fields.ts` would hold the following.

- **A field:** `sample(p, t) → { force: vec3, lift?: number }` with a falloff `weight(p)`. The falloff has a shape
  (sphere, tube, cone, plane, box), a min and max distance, and a power.
- **Fields compose by adding** (wind + gust noise + a harbour's calm zone with a weight below 1).
- **Every field can also emit its GPU face:** a ripple or wake entry for the existing `uRipples` and `uWakes`, or
  later a splat into the height field from section 1. What the player sees and what the hull feels then come from
  the same numbers.

### The fields that earn their place

| Field                     | Model                                                                                                                                                                                                       | Used by                                                         | Also drives                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **Wind**                  | Uniform vector from `weather.ts`'s `WIND` and `wind`, times low-frequency value noise for gusts (a few seconds per gust)                                                                                    | Sails, airships, drones, spray, flags, birds                    | The sea's white horses and spray (already in `weather.ts`)                      |
| **Ground-effect cushion** | Lift multiplier that grows as height over the sea h drops below the wing's span b, e.g. 1 + k(1 − h/b)² for h < b. Height is measured to `swell.heightAt` under each wingtip, so the craft rides the swell. | The Be-200 and the Spasatel wing-in-ground craft in `beriev.ts` | Spray sheet, rings under the wing                                               |
| **Hovercraft cushion**    | Spring-damper (half-life form) on the skirt gap at the 4 corners of the `SKIRTS` footprint, each sampled over the shared sea or the beach                                                                   | `hovercraft.ts`                                                 | Spray ring (`spray.ts`), flattened water under the skirt                        |
| **Rotor or fan downwash** | A cone field pointing down. Where it meets the water, it turns into a radial outflow whose strength falls with height.                                                                                      | Drones, airships near the water                                 | Ripple rings and spray: a drone hovering low visibly flattens and rings the sea |
| **Wake**                  | A Kelvin wedge (half-angle about 19.5°) behind each hull, plus a mild push outward and a suction along the stern quarter for small craft and swimmers                                                       | Boats near boats, flotsam, swimmers                             | The existing `uWakes`                                                           |
| **Vortex**                | Tangential force falling off with radius, with a sink toward the centre                                                                                                                                     | Whirlpools, the kraken                                          | A spiral on the sea                                                             |
| **Drag and calm zones**   | A box or sphere with a weight below 1 that scales wind and swell                                                                                                                                            | Kelp, harbours, lee of islands                                  | Sea damping in the shader, and the same SDF as section 2                        |

Hulls get a **multi-probe float**: 4 to 8 points per hull. Each probe gets a spring-damper toward the shared sea
height (heave), and the differences between probes give pitch and roll. That lets a laden tug wallow and a light
hovercraft skip, from the same few lines.

**Effort:** 3 to 5 days for the module, its tests and the wake/ripple bridge, then 1 to 2 days per craft. **Low
risk:** it is additive, and each craft can opt in.

## 4. What a WebGPU switch costs here

### Support today (per caniuse and web.dev)

| Browser                  | WebGPU                                                                                                    |
| ------------------------ | --------------------------------------------------------------------------------------------------------- |
| Chrome and Edge, desktop | Since 113                                                                                                 |
| Chrome on Android        | Since 121, but only on Android 12 and later with Qualcomm or ARM GPUs                                     |
| Safari on iOS and iPadOS | On by default since 26. iOS 26.0 had bugs bad enough that one developer turned WebGPU off; fixed in 26.4. |
| Safari on macOS          | Shipped in 26, but caniuse still marks it as partial                                                      |
| Firefox                  | Windows since 141, macOS ARM since 145. Linux and Android are still off by default.                       |

About 88% of global usage has it, so **a WebGL2 path must remain.**

### What `WebGPURenderer` gives as a fallback

It falls back to a WebGL2 backend automatically (or with `forceWebGL`). On that backend, compute runs through
transform feedback, with a single count and no storage textures. In practice, the GPU-FFT and meshlet features need
their own WebGL2 fallback (the analytic sea, and plain LODs).

### The port

- **Shaders:** 82 `scene.shader(...)` call sites, 5 `scene.plain`, 6 `scene.extra`, about 36 GLSL vertex shaders,
  the shared chunks (`common.glsl`, `water.*`, `sky.*`, `shadow.glsl`, `lab/lib/glsl/noise.glsl`), and a few
  `ShaderMaterial` and `onBeforeCompile` uses in `props`, `thumbs`, `scenery`, `weather`, `rig`, `body` and `reef`.
  All of these must become TSL node materials.
- **Shadows:** the custom sun depth pass (a `WebGLRenderTarget` with a `DepthTexture`) needs redoing.
- **Probes and tests:**
  - The perf probe counts draw calls by wrapping WebGL2 functions, and `?gpu` uses
    `EXT_disjoint_timer_query_webgl2`. Both need WebGPU equivalents (`timestamp-query`).
  - The GPU sniffing via `WEBGL_debug_renderer_info` in `createScene` changes.
  - Headless Chrome in the play tests needs WebGPU flags or a software adapter, which is a CI risk.
- **Bundle:** the WebGPU renderer half of three is about twice the WebGL one in source (1.35 MB against 0.66 MB
  unminified, both on top of the same 1.47 MB core). Measure the gzipped chunk after tree-shaking before deciding.
- **The bridge:** r187's `examples/jsm/tsl/WebGLNodesHandler.js` (`renderer.setNodesHandler(...)`) lets
  `WebGLRenderer` render TSL node materials. Its stated limits: no VSM shadows, no MRT, no transmission, no
  storage textures, and no WebGPU postprocessing. That allows porting material by material on the current
  renderer, with the play tests green at each step, and then flipping the renderer. Treat it as experimental and
  try it on one material first.
- **Estimate:** 4 to 8 weeks for parity, plus a round of phone testing. The win is compute: GPU FFT, GPU-side
  floats, meshlets and node postprocessing such as TRAA and GTAO. None of that is needed for the gameplay gains
  above.

## 5. Recommended phased plan

### Phase 0: measure (1 day)

Run `npm run perf` and `?gpu` on a mid-range Android phone and an iPhone. Find out whether phones are bound by fill,
the shadow pass or the CPU. That decides the order of Phase 1's rendering items.

### Phase 1: WebGL2, no switch (about 3 to 5 weeks in total, each item shippable alone)

1. **One wave table** (3 to 5 days). Sample JONSWAP at game scale, add a time-scale knob, and generate both
   `swell()` functions from it, with a unit test that the GLSL constants and the TS agree. Keep `calm` and `rough()`
   as the controls the game already has. Add a GPU-only detail normal layer.
2. **`fields.ts`, the multi-probe float and half-life springs** (3 to 5 days, then 1 to 2 days per craft). Do the
   hovercraft and the Be-200 cushion first, then downwash and wakes.
3. **Workers for land builds, plus meshopt LODs and shadow LODs** (7 to 14 days). Use `InstancedMesh2` or
   `BatchedMesh` LOD where the census shows the cost.
4. **Coast SDF texture** (3 to 4 days). Use it for shoaling, foam, damping and grounding.
5. _Optional:_ **craft-following height field** for wakes and splashes (4 to 7 days). Keep it cosmetic.
6. _Optional:_ **worker FFT for the physics band** (6 to 10 days), only if item 1 still looks too regular.

### Phase 2: prepare (optional, 2 to 4 weeks)

Port materials to TSL behind `WebGLNodesHandler`, one module at a time, still on WebGL2. Stop here if Phase 1 met
the goals.

### Phase 3: WebGPU with a WebGL2 fallback

Switch to `WebGPURenderer` and keep the WebGL2 backend for the rest. Then add:

- GPU FFT cascades for the **look band** only. noniv/web-ocean and WebTide are the references to port to TSL.
- Physics stays on the shared analytic or worker band, with async readback only for cosmetic extras.
- `MeshletDrawingPipeline` for the karst and big towns, if triangles become the limit.
- Node postprocessing.

### Skip (and why)

- **Scthe/nanite-webgpu:** a research demo that its author has left, Chrome only.
- **Raymarched SDF far fields:** cost per pixel on phones, and they fight shadows and fog.
- **Wave particles:** no maintained web code, and the height field covers it.
- **SharedArrayBuffer or WASM threads on GitHub Pages:** need a service-worker hack, and nothing here needs shared
  memory.
- **A full rigid-body engine for boats:** it would replace a tuned arcade model, for little gain.
- **Synchronous `readRenderTargetPixels` buoyancy** (as in three's WebGL water example): it stalls the GPU.
- **Three's `webgpu_ocean` example as a solver:** it is a normal map, not a simulation.

## Sources

Waves

- noniv/web-ocean (MIT): https://github.com/Noniv/web-ocean
- Paleologue, "Ocean Simulation with FFT and WebGPU": https://barthpaleologue.github.io/Blog/posts/ocean-simulation-webgpu
- BarthPaleologue/WebTide (MIT): https://github.com/BarthPaleologue/WebTide
- luma.gl SpectralOceanSimulation: https://luma.gl/docs/api-reference/experimental/spectral-ocean-simulation
- luma.gl Tempest Ocean: https://luma.gl/examples/showcase/tempest-ocean
- Phil Crowther's iFFT ocean module (three.js forum): https://discourse.threejs.org/t/ifft-ocean-wave-generator-module/51800
- Phil Crowther's repo: https://github.com/PhilCrowther/Aviation
- "R184 and i-Phone" (three.js forum): https://discourse.threejs.org/t/r184-and-i-phone/91051
- jbouny/fft-ocean (MIT): https://github.com/jbouny/fft-ocean
- Popov72/OceanDemo (Babylon WebGPU port of gasgiant's FFT ocean): https://github.com/Popov72/OceanDemo
- three.js examples, source at the r187 tag: `webgl_gpgpu_water.html`, `webgpu_compute_water.html`, `webgpu_ocean.html` at https://github.com/mrdoob/three.js/tree/r187/examples
- Evan Wallace, WebGL Water: https://madebyevan.com/webgl-water/
- Evan Wallace, source: https://github.com/evanw/webgl-water
- Yuksel et al., Wave Particles: https://cemyuksel.com/research/waveparticles/
- Crest, collision and buoyancy docs: https://crest.readthedocs.io/en/4.23.0/user/collision-shape-and-buoyancy-physics.html
- WaterThreeJS (Gerstner plus a CPU float function): https://gitee.com/theyn/WaterThreeJS
- JoltPhysics.js (MIT): https://github.com/jrouwe/JoltPhysics.js
- coi-serviceworker (MIT): https://github.com/gzuidhof/coi-serviceworker
- mini-coi: https://github.com/WebReflection/mini-coi
- GitHub Pages COOP/COEP request: https://github.com/orgs/community/discussions/13309

Nanite, LOD, impostors

- Scthe/nanite-webgpu (MIT): https://github.com/Scthe/nanite-webgpu
- Scthe's write-up: https://scthe-github-io.vercel.app/blog/nanite-report
- three-virtual-geometry: https://cdn.jsdelivr.net/npm/three-virtual-geometry@0.1.3/README.md
- three r187 `examples/jsm/pipelines/MeshletDrawingPipeline.js` and `utils/MeshletGeometryUtils.js`, in `node_modules/three`
- Examples: `webgpu_meshlets*` at https://github.com/mrdoob/three.js/tree/r187/examples
- @three.ez/instanced-mesh (MIT): https://github.com/agargaro/instanced-mesh
- @three.ez/batched-mesh-extensions (MIT): https://github.com/agargaro/batched-mesh-extensions
- agargaro/octahedral-impostor (MIT, work in progress): https://github.com/agargaro/octahedral-impostor
- "A forest of octahedral impostors" (three.js forum): https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735
- three dev `webgpu_impostors.html` (after r187): https://github.com/mrdoob/three.js/blob/dev/examples/webgpu_impostors.html

Fields

- Blender force fields: https://docs.blender.org/manual/en/latest/physics/forces/force_fields/introduction.html
- Unreal physics fields reference: https://dev.epicgames.com/documentation/unreal-engine/reference-guide-for-physics-field-in-unreal-engine
- Daniel Holden, "Spring-It-On": https://theorangeduck.com/page/spring-roll-call

Platform

- WebGPU on caniuse: https://caniuse.com/webgpu
- web.dev, "WebGPU is now supported in major browsers": https://web.dev/blog/webgpu-supported-major-browsers
- WebKit bug on iOS 26.0 WebGPU, fixed in 26.4: https://bugs.webkit.org/show_bug.cgi?id=301627
- web.dev, cross-origin isolation guide: https://web.dev/articles/cross-origin-isolation-guide

## 6. Addendum, 2026-12-11: scatter, instancing and the "Nanite" projects the owner named

Asked for: a good scatter library, instancing, "virtual mesh tech for WebGPU" (a "nanite forest", "three virtual
geometry by Elad", libraries "from Eric"), and sculpted high-fidelity models. About ten minutes of searching; what
could not be confirmed is said so.

### The named projects

| Project                                                                                                                                                                                                                                                                                                                                                                                        | Link                                                                                                                                                                                                                                                                                  | Licence                                                                                                      | State                                                                                                                                                                                                                        | Renderer                                                                                                                   | Runs in this game's `WebGLRenderer`?                                                                                                                                       | Cost to adopt                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **three-virtual-geometry**, by Elad Ben-Haim (the "Elad" named)                                                                                                                                                                                                                                                                                                                                | https://github.com/elad12390/three-virtual-geometry (npm `three-virtual-geometry`, 0.1.3)                                                                                                                                                                                             | MIT, © 2026                                                                                                  | v0.1, one author. Cluster DAG built from Scthe's MIT nanite-webgpu, GPU culling, `vg-bake` to `.vgeo` files. Static meshes only, one UV set, hardware raster only, occlusion culling only with a standard perspective depth. | `WebGPURenderer` from `three/webgpu`, r180+, node materials                                                                | **No.** It needs `WebGPURenderer` and node materials. Nothing in it targets WebGL2.                                                                                        | The WebGPU port of the whole game first (4 to 8 weeks, section 4), then a few days.                                                                 |
| **The "nanite forest"**                                                                                                                                                                                                                                                                                                                                                                        | Closest matches: three-virtual-geometry's own forest demo (`?scene=forest`, `npm run demo:forest`, a jungle with Poly Haven models), and Muhammad Bilal's "Forest Environment Built with Three.js and WebGPU" (three.js forum, Oct 2026; demo at grassworks.techredux.co/forest-demo) | Demo: MIT (part of three-virtual-geometry). Forum forest: not stated; its grass ("Grassworks") is commercial | Demos                                                                                                                                                                                                                        | WebGPU (both; the forum forest uses three r187's meshlet pipeline for everything but grass and leaves, and EZ-Tree models) | **No**                                                                                                                                                                     | It is a showcase, not a library. The useful lesson is the split: meshlets for big static rock and trunks, ordinary instancing for grass and leaves. |
| **Scthe/nanite-webgpu**                                                                                                                                                                                                                                                                                                                                                                        | https://github.com/Scthe/nanite-webgpu                                                                                                                                                                                                                                                | MIT                                                                                                          | Research demo, author moved on                                                                                                                                                                                               | Raw WebGPU, not three                                                                                                      | No                                                                                                                                                                         | Read it; don't ship it (section 2).                                                                                                                 |
| **three r187 `MeshletDrawingPipeline`**                                                                                                                                                                                                                                                                                                                                                        | in `node_modules/three/examples/jsm/pipelines/`                                                                                                                                                                                                                                       | MIT                                                                                                          | In tree, marked experimental                                                                                                                                                                                                 | WebGPU, node materials                                                                                                     | No                                                                                                                                                                         | The in-tree route once the game is on WebGPU (section 2).                                                                                           |
| **"Eric"**: not found. No three.js scatter, instancing or virtual-geometry library by an Eric or Erik turned up. The likeliest reading is the **three.ez** family (said aloud, "three-E-Z"), by Andrea Gargaro: `@three.ez/instanced-mesh` (InstancedMesh2), `@three.ez/batched-mesh-extensions` and `octahedral-impostor`; or Daniel Greenheck's **EZ-Tree** procedural trees. Ask the owner. | https://github.com/agargaro/instanced-mesh, https://github.com/agargaro/batched-mesh-extensions, https://github.com/agargaro/octahedral-impostor, https://github.com/dgreenheck/ez-tree                                                                                               | all MIT                                                                                                      | InstancedMesh2: maintained, docs and tests. Impostors: work in progress, WebGPU leaning. EZ-Tree: maintained.                                                                                                                | InstancedMesh2 and the batched extensions: **WebGL2 and WebGPU**.                                                          | **Yes** for InstancedMesh2 and batched-mesh-extensions (they wrap three's own `InstancedMesh` and `BatchedMesh`, and take any material, so `scene.shader` materials work). | npm install; a day to move `scatter.ts` onto it (see below).                                                                                        |
| **@interverse/three-scatter**                                                                                                                                                                                                                                                                                                                                                                  | npm only; no repo or author named in its README                                                                                                                                                                                                                                       | MIT                                                                                                          | Young                                                                                                                                                                                                                        | Not stated                                                                                                                 | Unknown                                                                                                                                                                    | Not worth it: it would replace rules this game needs to own (what the ground is, what is solid).                                                    |
| Other WebGPU virtual-geometry experiments: AIFanatic's three-nanite, Spiri0/rhodium.js                                                                                                                                                                                                                                                                                                         | forum threads                                                                                                                                                                                                                                                                         | varied                                                                                                       | experiments                                                                                                                                                                                                                  | WebGPU                                                                                                                     | No                                                                                                                                                                         | Skip.                                                                                                                                               |

**Verdict.** Everything "Nanite" the owner named needs the WebGPU renderer. This game is WebGL2 with 82 GLSL
`scene.shader` materials, and the port is estimated at 4 to 8 weeks, so none of it can be used now. Nor does the
game need it yet: islands are made of procedural low-poly faces, and the dense part of a "beautiful island" is
thousands of small things on the ground, which is an instancing and LOD problem that WebGL2 handles well. When the
game does move to WebGPU, prefer three's in-tree `MeshletDrawingPipeline` for the karst and big rock, with
three-virtual-geometry as the alternative; keep grass and leaves on instancing either way.

### What was built instead (WebGL2, now)

- `src/game/scatter.ts`: rule-based scatter round the eye. Ground cover is noted on every land face as it is painted
  (`coverOf` in `scenery.ts`: none, sand, open, wood, rock, from the same shore, wood, path and lava rules that paint
  and plant it). Kinds (grass, fern, pebbles, shrub, boulder, driftwood) each give the ground they grow on, how
  thick, blue-noise spacing (Bridson-style dart throwing), a clumping noise mask, height and slope limits, room
  from anything solid, reach, and LOD distances. Placement is per 4 m chunk, seeded from the sea and the chunk, and
  cached; chunks are placed nearest first within a few milliseconds a frame. One `InstancedMesh` per kind and
  level, per-instance colour, wind bending in the vertex shader (`uWind`, gusts across the land), no shadows
  except from the nearest tall things, density thinned with distance, hidden from high in the air or under water.
  `?scatter=0` turns it off to compare. Phones (`lite`) get 60% of the reach and fewer, sparser copies.
- `src/game/sculpt.ts`: signed-distance sculpting in code (smooth unions, fbm weathering, bedding planes, grain),
  meshed with surface nets, then reduced to three levels with three's bundled meshoptimizer simplifier, flat-shaded
  and painted a face at a time to match the game's look: a boulder, a driftwood log and a shrub, three of each.
  About 0.6 s to sculpt on an M-series laptop at load, on the main thread (see "next" below).

### Next, if wanted

1. **Install `@three.ez/instanced-mesh`** (MIT; check its bundle size before installing, not measured here) and move
   `scatter.ts`'s meshes onto `InstancedMesh2`: per-instance BVH frustum culling (the scatter today draws copies
   behind the eye), `addLOD`/`addShadowLOD` instead of one mesh per level, and per-instance visibility without
   rewriting matrices. About a day.
2. **Sculpt in a Worker** (the 0.6 s at load), transferring the arrays back. Half a day.
3. **Use the cover and the sculpted rocks for the far islands** too: replace the baked `boulder` model in
   `flora.ts` with the sculpted LOD2, which is about as cheap and far better shaped.
4. **Impostors** for the farthest trees only after a WebGPU switch (three's `Impostor.js`, octahedral-impostor);
   on WebGL2 the skyline ring in section 2 is the cheaper route.

Sources for this section: three-virtual-geometry README https://unpkg.com/three-virtual-geometry@0.1.3/README.md;
forum forest https://discourse.threejs.org/t/forest-environment-built-with-three-js-and-webgpu/96126;
@interverse/three-scatter README https://cdn.jsdelivr.net/npm/@interverse/three-scatter@1.2.8/README.md;
Spiri0/rhodium.js https://discourse.threejs.org/t/three-js-webgpu-virtual-geometry-system/89924;
procedural instanced forest (WebGL, MIT) https://discourse.threejs.org/t/procedural-instanced-forest-high-performance-real-trees/88610;
octahedral impostors forest https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735.

## 7. Addendum, 2026-12-11 (second pass): who "Eric" is, virtual geometry today, the WebGPU path, and one library to approve

About 35 minutes of searching GitHub, npm, the three.js forum and caniuse, and reading the packages' own code. Nothing
was installed and no game code changed. Where something is an estimate or could not be checked, it says so.

### Two corrections to section 6

- **The "nanite forest" is Victor Zakharov's "Nanite Forest"** (`VictorZakharov/threejs-nanites`), which section 6
  missed. Its README is titled "Nanite Forest". It is MIT, has 178 stars, and was last pushed on 2026-12-04. It draws
  1M ez-tree trees and 1.5M bushes with GPU cluster LOD in three's `WebGPURenderer`. Unlike Elad's library, **it has a
  WebGL2 fallback**: a reduced mode that draws the forest as instanced meshes at fixed DAG cuts, plus the same
  impostors, with no occlusion culling or software rasteriser.
- **`@three.ez/instanced-mesh` 0.3.x does not work with WebGPU.** Section 6 said it ran on both renderers. The
  stable 0.3.16 build reads the raw GL context, uses `GLBufferAttribute` and patches GLSL chunks, so it is
  `WebGLRenderer` only. (That is fine for this game today.) WebGPU support exists only in `1.0.0-beta.1`
  (2026-11-04), and its peer range is `three >=0.186.0 <0.187.0`, so that beta does not accept this game's r187.

### 7.1 Who "Eric" is

| #   | Candidate                                                                                                 | What they have                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Fit with the owner's words                                                                                                                                                                                                                             | Confidence                                                                                           |
| --- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| 1   | **Eric Eisaman** (GitHub `EricEisaman`, display name SirFizX, "STEM Teacher and Maker", 365 public repos) | A fork of the Nanite Forest (`EricEisaman/threejs-nanites`, forked on 2026-11-01, with only a GitHub Pages workflow and a link change added; live at ericeisaman.github.io/threejs-nanites). He also keeps a large, current set of forks of three.js and WebGPU world demos: oceans (`Ultra-Water`, `open-water`, `abyssal-ocean`, `clearwater`, `ocean-elements`, `web-ocean`), terrain (`ProceduralTerrains`), vegetation HLOD (`BakedVoxelLighting`), `sky-islands` and `cyber-web-city`. His own (non-fork) repos are `patina`, a Rust/WebGPU core, and `babylon-game-starter`. | Strong. "Libraries from Eric" and "nanite forest" in one breath matches someone who saw these demos through his GitHub. **He is a curator, not the author:** each fork's code belongs to its upstream author, and the licence has to be checked there. | Medium-high that this is the person meant. Not confirmed with the owner; X/Twitter was not searched. |
| 2   | **Erik Sombroek** (`ErikSom`, indie game developer, Poki)                                                 | `threejs-octree` (MIT, npm 0.0.3, last pushed 2023-07): an octree for three.js, adapted from Babylon's, for culling and collision queries. Also `gamestats`, a performance overlay.                                                                                                                                                                                                                                                                                                                                                                                                 | Weak. It is a "library from Erik" for three.js, but it is small, stale, and has nothing to do with Nanite or scatter.                                                                                                                                  | Low                                                                                                  |
| 3   | **Erich Loftis** (`erichlof`)                                                                             | `THREE.js-PathTracing-Renderer` (2.3k stars, WebGL path tracing).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Weak. Well known in the three.js community, but it is rendering, not geometry.                                                                                                                                                                         | Low                                                                                                  |

Ruled out: three.ez is Andrea Gargaro (agargaro). three-mesh-bvh is Garrett Johnson. Eric Arnebäck (`Erkaman`, who
wrote `gl-rock`, procedural rocks) works in stack.gl/regl, not three. "Usnul", who built WebGL virtual geometry
("Micron") in 2021, sold it and never released it. **Ask the owner for the link they saw.** If it was
ericeisaman.github.io, the useful code is Victor Zakharov's, and the ocean forks are worth a separate look against
the wave plan in section 1.

### 7.2 Virtual geometry and meshlets in three.js, December 2026

| Project                                                                                                          | Licence                                                              | Maturity                                                                                                                                                     | Renderer                           | Runs on WebGL2?                                          |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- | -------------------------------------------------------- |
| three r187 `MeshletDrawingPipeline` and `VisibilityBufferDrawingPipeline` (`examples/jsm/pipelines/`)            | MIT                                                                  | In tree, experimental. Compute culling plus an HZB, node materials only.                                                                                     | WebGPU                             | No: it is built on compute nodes.                        |
| Victor Zakharov, Nanite Forest (`src/nanite-lib/`)                                                               | MIT (the Lucy scan is Stanford non-commercial)                       | An active demo whose renderer is kept as a separate library folder. Not on npm. Built on three ^0.186.1 and meshoptimizer. Has a headless benchmark harness. | WebGPU, plus a reduced WebGL2 mode | **Partly**: fixed DAG cuts as instancing, plus impostors |
| Elad Ben-Haim, `three-virtual-geometry` 0.1.3                                                                    | MIT (the LICENSE file says MIT; GitHub's detector shows NOASSERTION) | v0.1, 5 stars, no commits since 2026-10-10. Static meshes only.                                                                                              | WebGPU, r180+                      | No                                                       |
| Scthe, `nanite-webgpu`                                                                                           | MIT                                                                  | Research demo (1.1k stars)                                                                                                                                   | Raw WebGPU, not three              | No                                                       |
| AIFanatic, `three-nanite`                                                                                        | MIT                                                                  | "The code is a mess" (its README), last pushed 2024-09. Builds the DAG on the CPU with METIS and meshoptimizer.                                              | three (CPU-side LOD)               | In principle, but it is stale                            |
| `seanhlewis/three-meshlet`, `davidlandreman/webnite`                                                             | **No licence**: they cannot be used                                  | Days or weeks old                                                                                                                                            | WebGPU                             | No                                                       |
| meshoptimizer 1.3.0, `MeshoptClusterizer` (`buildMeshlets`, `buildMeshletsFlex`, `buildMeshletsSpatial`, bounds) | MIT                                                                  | Mature. It is the clusterizer that everything above uses.                                                                                                    | None: CPU WASM, works in a Worker  | Yes, as a build-time tool                                |

**Verdict.** Every real cluster-LOD renderer for three needs compute shaders, which means WebGPU. On WebGL2 the best
anyone ships is what the Nanite Forest falls back to: clusters simplified offline, drawn at a few fixed cuts as
ordinary instancing, with impostors far off. That is the plan already in sections 2 and 6 (meshoptimizer LODs,
instanced LOD, a skyline or impostors). Nothing here changes it.

### 7.3 A WebGPU migration path for this game

**What breaks under `WebGPURenderer`.** It only renders node (TSL) materials. `ShaderMaterial`, `RawShaderMaterial`
and `onBeforeCompile` are not supported, even on its WebGL2 fallback backend. Counted today:

- **Materials:** 87 `scene.shader(...)` call sites, plus direct `ShaderMaterial` or `onBeforeCompile` uses in
  `scene.ts`, `post.ts`, `props.ts`, `weather.ts`, `thumbs.ts` and `rig.ts`.
- **Shared GLSL:** `common.glsl`, `water.*`, `sky.*` and `shadow.glsl` become TSL `Fn`s. `glslFn` only works on the
  WebGL backend; native WebGPU needs TSL or `wgslFn`.
- **The sun's shadow:** it renders each mesh in a "depth twin" `ShaderMaterial` into a `WebGLRenderTarget` with a
  `DepthTexture`. The twins must become node materials, or the game moves to three's node shadows.
- **`post.ts`:** it imports `GTAOPass` and `FullScreenQuad` from `examples/jsm/postprocessing`, which is WebGL only,
  and runs its own `ShaderMaterial` passes. That becomes the node post stack (`pass()`, `GTAONode`, and
  `TRAANode`/`BloomNode` if wanted). This is a rewrite, not a port.
- **Probes and tests:**
  - The perf probe wraps WebGL2 calls.
  - It uses `EXT_disjoint_timer_query_webgl2` and `WEBGL_debug_renderer_info`.
  - Headless Chrome in the play tests needs WebGPU.
- **InstancedMesh2:** if adopted, it would need its 1.x line.

**Effort:** as section 4 says, 4 to 8 weeks for parity plus a round of phone testing. The new count of call sites
(87, up from 82) does not change that.

**Is there a halfway step?** Yes, in two stages, and the second is the real "WebGPU with a WebGL2 fallback":

1. **Port the materials to TSL while still on `WebGLRenderer`.**
   - r187's `examples/jsm/tsl/WebGLNodesHandler.js` lets `WebGLRenderer` draw TSL materials. One material at a time,
     with the play tests green at each step.
   - Its own listed limits: no VSM shadows, no MRT, no transmission, no storage textures, no WebGPU post stack, and
     instanced geometry cannot be shared.
   - Try it on one material first; it is marked experimental.
2. **Switch to `WebGPURenderer`.** It falls back to its own WebGL2 backend automatically (or with `forceWebGL`), using
   the same TSL materials. Anything compute-based (meshlets, GPU FFT) still needs a separate path for that backend.

There is no shortcut that keeps the GLSL: the fallback backend also takes node materials only.

**Phones, December 2026 (caniuse, read today).** 88.46% of global usage has WebGPU (86.74% full, 1.72% partial):

| Browser             | WebGPU                                                                         |
| ------------------- | ------------------------------------------------------------------------------ |
| Safari on iOS       | 26.0 to 27.2: yes                                                              |
| Chrome for Android  | 158: yes. Chrome's own docs limit it to Android 12+ with Qualcomm or ARM GPUs. |
| Samsung Internet    | 24+: yes                                                                       |
| Opera Mobile        | 80: yes                                                                        |
| Firefox for Android | 161: still disabled by default                                                 |
| UC Browser          | No                                                                             |

About one player in nine still needs the WebGL2 path.

### 7.4 Near-term wins on WebGL2, and the one to approve

What the code does now:

- **`scatter.ts`:** one plain `InstancedMesh` per kind and level (6 kinds, up to 3 levels). Matrices and colours
  are rewritten in `lay()` only when the eye moves.
- **Drawn in all directions:** `scene.adopt` sets `frustumCulled = false`, so the whole disc round the eye is drawn
  in every direction, out to 32 m, behind the camera included.
- **`seabed.ts`:** 24 decor `InstancedMesh`es (about 4,500 copies of room), also `frustumCulled = false`.
- **Shaders:** all of them are raw `scene.shader` GLSL that reads `instanceMatrix` and `instanceColor` directly.
- **Far land:** `farland.ts` already acts as an HLOD: every sea's far land is drawn as one height sheet, in one draw.

| Option                                                   | What it would replace                                                                                      | Expected gain                                                                                                                                                                                                                                                                                                                                                                                                                       | Cost and risk                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`InstancedMesh2`** (`@three.ez/instanced-mesh` 0.3.16) | The scatter's `InstancedMesh`es first; then seabed decor, reef growth and the meadow grass in `scenery.ts` | Per-instance frustum culling every frame, with a BVH. On foot, the scatter disc is mostly outside the view, so expect roughly half to two-thirds fewer scatter copies and vertices drawn. This is an estimate; measure it with `npm run perf -- --census`. Level switching also runs every frame instead of only on `lay()`, and chunks can be added and removed instead of all matrices being rewritten. Draw calls stay the same. | **About 1 day for the scatter.** The shaders need about 10 lines: `#include <batching_pars_vertex>` above `main` and `#include <batching_vertex>` at its top, which declares a local `instanceMatrix` from its texture, and `getColorTexture().rgb` instead of `instanceColor`. The depth twin reuses the same vertex text, so it follows. Its `addShadowLOD` hooks three's `shadowMap`, which the game's own sun pass does not use: keep the scatter's rule that only level 0 casts. **Risks:** 0.3.16 (July 2026) predates r187. Its peer range admits r187 and the chunks it patches still exist in r187, but it has not been run here. It patches `ShaderChunk` globally on import. It is WebGL only, which is fine until a WebGPU switch, when it moves to 1.x. |
| **`BatchedMesh`** (built into three, no dependency)      | Village and prop meshes that share one material but differ in geometry                                     | Draw calls in towns (247 + 119 in the probe). Per-object frustum culling and sorting are built in. With `WEBGL_multi_draw`, many geometries go in one draw; without it, three loops one draw per instance.                                                                                                                                                                                                                          | 3 to 5 days: the shaders need `getBatchingMatrix`, and colour comes per instance. `@three.ez/batched-mesh-extensions` 0.0.12 (MIT) adds a BVH and LOD. Better as a second step, after the scatter.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Impostors / octahedral impostors**                     | Far trees and props on islands that are near but not close                                                 | Fewer far triangles                                                                                                                                                                                                                                                                                                                                                                                                                 | No maintained library works on WebGL2: `agargaro/octahedral-impostor` is "wip" (last pushed 2025-11), and three's `Impostor` is WebGPU only. Hand-roll the "skyline ring" from section 2 if far islands need it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **HLOD**                                                 | Far land                                                                                                   | Already there: `farland.ts`. Next would be merged, simplified meshes per island chunk, made with the bundled meshoptimizer simplifier.                                                                                                                                                                                                                                                                                              | No library to adopt.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

**Recommendation for the owner to approve:** `@three.ez/instanced-mesh` at exactly **`0.3.16`**
(`npm install --save-exact @three.ez/instanced-mesh@0.3.16`).

- **Package:** MIT. Its one dependency is `bvh.js` ^0.0.13 (MIT). The ESM builds are about 19 KB gzipped plus about
  6 KB for `bvh.js`, before tree-shaking.
- **Repository:** 489 stars, pushed 2026-12-10, with real WebGL browser tests added in 2026-10.
- **Do not take `1.0.0-beta.1`:** its peer range excludes three r187.
- **Before rolling it wider:** move only the scatter first. Compare `?scatter=0`, the current scatter and the
  InstancedMesh2 scatter in the perf census, and on a phone.
- **On a WebGPU switch:** revisit and move to the 1.x line once it accepts the three version in use.

Sources for this section:

- Nanite Forest: https://github.com/VictorZakharov/threejs-nanites (live: https://victorzakharov.github.io/threejs-nanites/)
- Eric Eisaman's fork: https://github.com/EricEisaman/threejs-nanites, and his repos: https://github.com/EricEisaman?tab=repositories
- Erik Sombroek's octree: https://github.com/ErikSom/threejs-octree
- Erich Loftis's path tracer: https://github.com/erichlof/THREE.js-PathTracing-Renderer
- Usnul's "Virtually Geometric" thread: https://discourse.threejs.org/t/virtually-geometric/28420
- three-virtual-geometry: https://github.com/elad12390/three-virtual-geometry
- AIFanatic's three-nanite: https://github.com/AIFanatic/three-nanite
- Scthe's nanite-webgpu: https://github.com/Scthe/nanite-webgpu
- meshoptimizer clusterizer typings: https://unpkg.com/meshoptimizer@1.3.0/meshopt_clusterizer.d.ts
- InstancedMesh2:
  - source: https://github.com/agargaro/instanced-mesh
  - 0.3.16 build: https://unpkg.com/@three.ez/instanced-mesh@0.3.16/build/index.js
  - 1.0.0-beta.1 README: https://unpkg.com/@three.ez/instanced-mesh@1.0.0-beta.1/README.md
  - WebGPU issue: https://github.com/agargaro/instanced-mesh/issues/40
- batched-mesh-extensions: https://github.com/agargaro/batched-mesh-extensions
- octahedral-impostor: https://github.com/agargaro/octahedral-impostor
- WebGPU support: https://caniuse.com/webgpu and https://web.dev/blog/webgpu-supported-major-browsers
- three r187 sources read in `node_modules/three`:
  - `examples/jsm/tsl/WebGLNodesHandler.js`
  - `examples/jsm/pipelines/`
  - `src/objects/BatchedMesh.js`
  - `src/renderers/WebGLRenderer.js` (its `BatchedMesh` draw without `WEBGL_multi_draw`)
