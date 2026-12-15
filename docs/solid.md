# The solid world (`solid.ts`)

One query answers "what is solid here, and what is it" for the whole game: the seabed, the islands standing on it,
whatever is dug out of either, the villages' decks, a friend's base, the legends' isle and what is built with the kit.
It is pure: it is handed height functions and reads nothing else. Everything is in the world's frame (game.ts adds
`adrift` before asking).

Line numbers are as of 2026-12-11. `game.ts` is being edited by several hands, so search by name if they have moved.

## How it is built

`createSolid(src)` at `src/game/solid.ts:94` takes `SolidSources` (`solid.ts:51`):

| Source     | What it is                                                                     | Wired in game.ts (`solidFrom`, `game.ts:505`)                 |
| ---------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `seabed`   | The seabed as it lies, nothing dug                                             | `floorAt(x, z) - dug.at(x, z)` (floorAt already has the dig)  |
| `land`     | The land's surface as it was, its flank under the water too; null off the land | `scenery.bottom(x, z, true)`                                  |
| `dug`      | How far below its own height the ground is dug (0 or below)                    | `digField.at` (dig.ts)                                        |
| `bedrock`  | Depth of bedrock under the bare top                                            | default `bedrockAt` (dig.ts)                                  |
| `shore`    | The land as far as it can be stood on or beached, as dug                       | `scenery.ground`                                              |
| `standing` | Decks over the water, asked in order after the land                            | village decks, a friend's base, the myth isle                 |
| `walls`    | A house, trunk, boulder or hut a walker goes round                             | `scenery.solid` or `villageSolid`                             |
| `built`    | What is built with the kit                                                     | set later at `game.ts:3427` (`kitWorks.solidAt`, `underfoot`) |
| `carved`   | Whether a point under the top is inside a tunnel or cave                       | `caves.carvedAt` (caves.ts)                                   |

## The queries

| Function                       | Line           | Answers                                                                                                          |
| ------------------------------ | -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `groundAt(x, z)`               | `solid.ts:97`  | `{ y, bare, surface: "land" or "seabed", layer, dug }`: the top as dug, the top as it was, and the layer showing |
| `heightAt(x, z)`               | `solid.ts:131` | `groundAt(x, z).y`                                                                                               |
| `standAt(x, z)`                | `solid.ts:106` | The ground to stand on (`shore`, then each deck), with its surface; null over open water                         |
| `topAt(x, z)`                  | `solid.ts:134` | `standAt` without the surface (the hot path for walkers)                                                         |
| `walledAt(x, z)`               | `solid.ts:144` | Whether a walker goes round something here                                                                       |
| `solidAt(x, y, z)`             | `solid.ts:116` | What a point is inside: `built`, a deck, or the ground with its layer; null in water, air or a tunnel            |
| `restAt(x, z, from)`           | `solid.ts:150` | Where something let fall from `from` comes to rest: the highest of the ground, a deck, or the kit                |
| `outOf(x, y, z, clear, built)` | `solid.ts:166` | The nearest height at or over `y` that is clear of everything solid, with `clear` to spare                       |

`carved` is read only by `solidAt` and `outOf`. The other queries see the ground's top as it is, with the tunnel under it.

## Who calls it

The game.ts wrappers are all in the town's frame and add `adrift`:

- `ground(x, z)` (`game.ts:490`): `caveFoot` first (a tunnel floor near a walker), then `solid.topAt`. Walkers, boat
  beaching (`BEACHES_AT`, `slideAlong`), the hovercraft's lift, chests ashore, `landLevel` for building, and every
  "is there land here" check go through it.
- `walled(x, z)` (`game.ts:492`): `solid.walledAt`.
- `landBottom(x, z)` (`game.ts:494`) and `solidUnder(x, z)` (`game.ts:521`): `groundAt` and `heightAt`. The swimmer's
  floor, the aim ray (`bedAlong`, `keepOverBed`), parts set down, crates, the wreck and `seabed.landInto` read these.
- `solid.groundAt` directly: the work aim (`workAim`), `sink` (the layer a stroke bites), `plantAt`, `caveSpots`.
- `solid.solidAt` directly: the drones' path check (`clear`, about `game.ts:4314`).
- Left out on purpose: `seabed.floorAt` where only the seabed is meant (the reef, foundations, a rig's drill),
  scatter.ts (it lays on the land's own faces), and boats fending off each other.

## The camera: `keepOut`

`keepOut(at, dt)` at `game.ts:527` runs on the view from above (`game.ts:9007`). It asks
`solid.outOf(x, y, z, CAMERA_CLEAR, at.y >= 0)` with `CAMERA_CLEAR = 0.25` (`game.ts:169`, 3 m). The lift goes up at once
and comes down eased (`lifted`, rate 2.5 a second), so a busy shore does not shake the view. Below the water `built`
is false, so the view up at a hull from beneath is kept.

Under the water the camera uses `follow.dive(on, floor)` (`follow.ts:193`). The floor it is given (`game.ts:10160`) is
`solidUnder` at the point and at eight points 0.18 round it, so it stays out of a narrow hole.

## How to test

- Unit: `npx vitest run tests/unit/solid.test.ts` covers the seabed, land and flank, layers down to bedrock, the dig let
  down, decks, `solidAt` for builds and decks, `restAt`, and `outOf`. `tests/unit/landdig.test.ts` checks that the
  flank far under the water stays solid.
- Browser: `npm run test:play -- solid/`. It runs `solid/flank` (a swimmer at an island's flank, the camera over its
  beach, finds on the bottom), `solid/kit` (the starter raft) and `solid/village` (a village deck).
- Test handles (`game.ts`, dev only): `testSolid(x, y, z, reach)` at `:9991` and `testSolidHere()` at `:9996`. They
  report the camera's and the colonist's position and what each is inside.

## Known gaps

- Neither `groundAt`/`heightAt` nor `restAt` knows about caves. A thing let fall over a tunnel rests on the hill's top,
  and fish and finds see no tunnel. The walker's and the swimmer's tunnel floors are separate hooks in game.ts
  (`caveFoot`, `caveSwimFloor`, `caveFits`), not part of solid.ts.
- `groundAt` ignores decks and the kit. Moving over the kit (doors, rooms, stairs, the hull) stays with works.ts and
  blocks.ts.
- `outOf` gives up after 6 steps and returns where it got to.
- `carved` and `built` are hooked in after `createSolid` runs (`caveRef`, `solidFrom.built`). Anything that asks before
  then sees no caves and no kit.
- `solidFrom.seabed` takes the dig off `floorAt` and solid.ts lays it back on. If either side changes how it applies the
  dig, holes will be doubled or lost.
- `topAt` repeats `standAt`'s logic for speed, so the two must be kept in step.
