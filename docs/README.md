# Docs

Every page in `docs/`, with one line on each. The project's own overview is the top-level `README.md`. The current
hand-over notes are in `HANDOFF.md`.

## Direction and plans

- [`direction.md`](direction.md): where the game stands as of 2026-12-11 (what works, what does not), and the plan
  and proposed cuts.
- [`loop.md`](loop.md): the chosen core loop (gather, build, reach, find), the gates on it, the first half hour, and
  what to cut.
- [`purpose.md`](purpose.md): the premise, the six-chapter arc, the two endings, and the rules that keep the game from
  turning compulsive.
- [`pivot-plan.md`](pivot-plan.md): the plan for the free-build pivot, ARK-style placement of kit parts.
- [`split-plan.md`](split-plan.md): the plan for splitting `game.ts` by system, so that it only wires the systems
  together.
- [`sealife-plan.md`](sealife-plan.md): the plan for folding the game's sea life into one system.

## How it is built

- [`architecture.md`](architecture.md): how the page, the game and the scene fit together, written from the code.
- [`solid.md`](solid.md): the one solid-world query (`groundAt`, `solidAt`, `restAt`, `outOf` and the rest), who
  calls it, and the camera's `keepOut`.
- [`caves-and-dig.md`](caves-and-dig.md): digging through the layers to bedrock, what comes up (aquamarines among
  it), tunnels and natural caves, the merged cave mesh, and saves.
- [`landbuild.md`](landbuild.md): building on land (storeys, footings, `buried`, `aStill`, walking ashore) and
  planting, growth and harvest.
- [`farland.md`](farland.md): the far islands out to the horizon, the worker that builds them, and the hand-over from
  near land to the far sheet.
- [`scatter.md`](scatter.md): the InstancedMesh2 ground scatter, its LOD and culling, and the rules in
  `terrain/place.ts`.
- [`terrain.md`](terrain.md): generated terrain by rule (`terrain/field.ts`), an audit of today's land, and the lab.
- [`perf.md`](perf.md): `npm run perf`, the set scenes it measures, and the bundle sizes.

## Look and reference

- [`art-direction.md`](art-direction.md): stylized low-poly under high-end light. The reference board for models,
  palette and paint.
- [`render-physics-research.md`](render-physics-research.md): research on waves, "Nanite"-style detail and fields for
  WebGL2 and three r187.
- [`sea-facts.md`](sea-facts.md): real seasteading figures, with sources, for the game's content.
- [`game-dev-vocabulary.md`](game-dev-vocabulary.md): the owner's game-dev checklist of terms to prompt with.
