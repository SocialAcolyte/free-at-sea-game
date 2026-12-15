# Where Free at Sea stands, and where it goes (2026-12-11)

A step back after a month of fast work: 313 commits since 1 November, the game at about 69,000 lines of TypeScript in
94 game modules, 207 browser scenarios and 1,280 unit tests. This page holds four things: the game-dev vocabulary
checked against the game, what works, what does not, and the plan. The cuts are proposals until the owner picks them.

## 1. The vocabulary list, checked against the game

The list is in [`game-dev-vocabulary.md`](game-dev-vocabulary.md). In the table, **Have** means it is in the game,
**Thin** means a start or one place only, **Next** means the ones worth doing soon, and **Not for us** means it
doesn't fit a stylized browser game on WebGL2.

| Section                     | Have                                                                                                                                                          | Thin                                                                                            | Next                                                                                                               | Not for us                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Game feel                   | Coyote time, jump buffering, hitstop, screen shake, step-up, slope handling, easing, rumble, camera damping                                                   | Weight and heft (boats, planes), momentum, squash and stretch                                   | Foot planting (IK), procedural animation for swimmers and crew, readability and telegraphing beyond the shark ring | Adaptive triggers, motion matching, root motion                    |
| Fun and motivation          | Ambient life, day–night, collections (field guide, journal), secrets (codes, eggs), sandbox (Creative), onboarding (Lake, tour), weenies (lighthouses, buoys) | Core loop, meta loop, difficulty curve, golden path, meaningful choice                          | **Core loop and meta loop** (section 4), points-of-interest density, a photo mode                                  | —                                                                  |
| Responsiveness              | Skeleton loading, loading masking, instant feedback                                                                                                           | —                                                                                               | —                                                                                                                  | —                                                                  |
| Interface                   | Progressive disclosure (the icon HUD), contextual prompts, compass, chart, markers, focus states, safe areas                                                  | Accessibility (sounds as words, invert and motion; no colour-blind mode; key remapping partial) | Colour-blind check of the icon HUD, key remapping screen                                                           | Localization (not before the game settles)                         |
| Multiplayer and correctness | Origin rebasing (`adrift`), seeded determinism, regression gates, snapshot pictures                                                                           | Interpolation, LAN relay only, no authority                                                     | A decision: LAN-only or a real server (section 4)                                                                  | Rollback netcode, lag compensation                                 |
| Performance                 | Instancing, frustum culling, dynamic resolution, shader warm-up, GPU timers, time slicing (scatter)                                                           | LOD (scatter only), streaming (scatter only)                                                    | Impostors for far islands, LOD for kit structures, a Worker for meshing, p99 frame times in `npm run perf`         | Async compute, VRS, mesh shaders                                   |
| Light, shadows, materials   | HDR, ACES tone map, sun and sky, emissive, caustics, GTAO, one sun shadow map                                                                                 | Shadows reach about 60 units                                                                    | Cascaded or two-level shadows so far islands shade, soft (PCF) shadow edges, specular on wet things                | Path tracing, ReSTIR, DDGI, photogrammetry, POM, virtual texturing |
| Sky, air, water             | Aerial perspective, height fog, god rays, depth-marched air, rain, foam, shoreline, underwater absorption                                                     | Volumetric clouds (a 2D deck), refraction                                                       | Better clouds, FFT-style detail near the eye                                                                       | Froxel fog (WebGPU)                                                |
| Camera                      | Tone mapping, grade, bloom, flare, MSAA                                                                                                                       | —                                                                                               | Temporal stability check (shimmer on thin rails)                                                                   | Physical camera, DoF, motion blur                                  |
| Geometry and nature         | Wind sway, grass blades, procedural scatter, biome rules, code-sculpted models                                                                                | Terrain blending                                                                                | Leaf litter, objects sunk into the ground                                                                          | Virtual geometry (WebGPU only), hair, cloth                        |
| Audio                       | Spatial panning, reverb by space, ambience beds, adaptive music, voice limiting                                                                               | —                                                                                               | Doppler for planes and speedboats                                                                                  | HRTF                                                               |
| Production                  | Kill switches (`?scatter=0`, `__postOff`), A/B captures, visual checks by screenshot                                                                          | Crash reporting (a report button)                                                               | Playtesting with someone new, blind review of visuals against reference photos                                     | Telemetry (no server)                                              |

The pattern: the list's rendering half is mostly done or not for us. The half that is missing is the **Fun and
motivation** section: the core loop, the meta loop and meaningful choice.

## 2. What works

- **The sea and sky.** The water, the light through the day, the weather and the new depth-marched air. This is
  the game's best asset.
- **Building with the kit.** ARK-style snapping, the tabbed creative picker with search, glass and plants. Rooms
  under the water can now be pumped dry.
- **Flying.** Free flight with loops and rolls, banking the right way, high ceilings, and low passes that throw spray.
- **The living seabed.** Habitats, boids schools, growth over time, spawning things, saved with the world.
- **Phones.** A drastically simple touch UI. The desktop HUD is now icon-only to match.
- **The safety net.** 207 browser scenarios and 1,280 unit tests catch regressions every time.

## 3. What does not

Most of these come straight from the owner's own playtests in the last two days.

1. **The world is not one solid thing.** Land, kit parts, the swimmer, boats and sea life each ask "what is solid
   here?" in their own way. So:
   - a pontoon fell through an island;
   - the swimmer got inside one;
   - fish swam inside the land;
   - boats couldn't beach (fixed today);
   - digging worked under water only.

   This is one bug class, not five bugs.

2. **Broad, not deep.** Fifteen craft, five sea-life systems and a town economy, villages, missions, myths,
   PvP, races, cargo, drones, digging and drilling: each works on its own, but none is the reason to keep playing.
3. **No clear core loop.** There is survival (lives, breath, hunger), Creative building, a town that grows tiers from
   Raft to Nation with residents and credits, missions from villages, and renown. It's unclear which one is the game.
   The town economy is the isometric town builder's fantasy, which the split on 2026-12-08 moved to its own game.
4. **Overlapping systems.**
   - Sea life is spread over `reef`, `ecology`, `creatures`, `pelagic`, `species` and `boids` (7,900 lines).
   - Gathering is `harvest`, `props` pickups, `trash` and now `dig`.
   - Progression is `tech`, `living`, `saga`, `economy`, `tiers`, `renown`, `todo` and `missions`, with credits,
     renown, tiers and tech all as separate currencies.
5. **`game.ts` is 10,761 lines.** Every feature edits it, which slows every change and makes parallel work collide.
6. **The art direction is undecided.** Flat-shaded low-poly models under increasingly realistic light. They can work
   together (Tiny Glade and Sea of Thieves do), but only on purpose: a palette and a reference board, and models that
   get the same care the light does.
7. **Scale.** Aircraft fly at 2–3 times real speed (a seaplane about 780 km/h) in a world where islands sit 2–3 km apart.

## 4. Proposed cuts and realignments

The owner picks. Everything cut stays in git history, and anything worth keeping for the isometric town builder gets a
tag before it goes, as `town-builder-seed` did.

**Cuts: safe, no loss to play**

- Dead code from the pivot, listed in `HANDOFF.md`:
  - the reef/seabed gather paths;
  - audio's "dome" space;
  - `testScreen()`;
  - unused exports;
  - `PLATFORM_CELLS`.
- The old toy seabed props (`tubes`, `fan`, old `kelp`) and reef.ts's `bottomFish`. Neither is drawn any more since
  the ecology took over.

**Cuts: a real choice**

- **The town economy layer.** Residents, credits, tiers from Raft to Nation, settlers, outposts and shipping lanes
  (`economy`, `tiers`, `bases`, `outposts`, `lanes`, about 1,400 lines plus their share of `game.ts`). This is the
  isometric game's fantasy. Tag it for that game, and keep one simple measure here: the size of what you've built.
- **Vehicles.** Keep one per role:
  - skiff to start;
  - tug to work and tow;
  - speedboat for fun;
  - sub for below;
  - one hovercraft;
  - one seaplane;
  - one flying boat (Be-12);
  - one airship.

  Cut or park the dinghy, MBR-2, Be-200, Lun, SR.N6 and SSSR-V6. Fifteen craft is a lot to tune, balance and test,
  and each costs scenarios.

- **Villages, NPCs and missions** (about 5,000 lines) versus **myths and lore** (about 3,500): keep the one that fits
  the core loop below. If the loop is "build and explore", myths and discoveries fit better than errands.
- **LAN PvP and races** (`net`, `match`, `race`): keep only if a real online server is planned. Wi-Fi-only play
  rarely gets played.

**Realignments: worth doing whatever is cut**

1. **One solid world.** One query, "what is solid at (x, y, z) and what is it?", over:
   - land and the dig field;
   - kit parts;
   - the seabed;
   - other boats.

   Swimmers, walkers, boats, dropped parts, scatter, fish and the camera all use it. This fixes the whole bug class
   in item 1 of section 3.

2. **Split `game.ts`** by system: craft and flight, building, the body (walk, swim, dive), digging, the world's
   solidity, and saving. Each gets a small interface, with `game.ts` only wiring them together.
3. **One sea-life system.** Ecology for the bottom, pelagic for open water, creatures for the big animals, all with
   the same spawning and habitat rules. Retire what's left of `reef.ts`.
4. **One progression.** Gathered things, the workbench tree and machine upgrades. One kind of currency, earned by
   doing what the core loop is.

## 5. The core loop to commit to (proposal)

> **Gather from the sea → build a home that floats and dives → use it to reach further → find what is out there.**

- **Gather.** Swim, dive, dig, beachcomb, fish.
- **Build.** The kit, above and below the water, rooms pumped dry, machines that upgrade.
- **Reach.** Each new craft or machine opens a new depth or distance: a sub for the deep, a seaplane for far seas,
  drills for the seabed's ore.
- **Find.** Seeded seas, ruins, legends, rare species, bedrock caves.

The meta loop: a base that visibly grows and spreads, and a field guide and map that fill. Survival stays light:
breath, hunger, weather. Its only job is to give every trip a reason to come home.

## 6. The plan

| When               | What                                                                                                                                                            | Done when                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Now (this session) | Land the in-flight work (deep digging and bedrock, island collisions). Make the safe cuts. Commit after the full suite passes.                                  | Suite green, one commit per piece                                         |
| Next 1             | One solid world (realignment 1), then split `game.ts` along the seams it makes                                                                                  | No falling, swimming or spawning inside land; `game.ts` under 4,000 lines |
| Next 2             | Make the chosen cuts. One progression. Write the core loop into the first hour.                                                                                 | A new player can say what they're doing and why within 10 minutes         |
| Next 3             | Art direction: a reference board, a palette, and a model pass on the 20 most-seen things (raft parts, skiff, tug, trees, rocks, coral), with reference matching | Side-by-side captures against references                                  |
| Next 4             | Depth: caves under the bedrock layer, sunken ruins, rarer finds deeper. This is the "reach" in the core loop.                                                   | A reason to dig and dive deeper each session                              |
| Later              | WebGPU port (about 4–8 weeks), then virtual geometry and froxel fog. Online multiplayer only with a server decided.                                             | —                                                                         |
