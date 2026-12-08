# The free-build pivot: plan

Free at Sea is becoming an open-ended free builder. You build the base piece by piece from the finished kit parts in
`src/game/blocks.ts`. Placement works like ARK's:

- A foundation or pontoon can be placed anywhere and starts a structure with its own position and rotation.
- Every other piece snaps to the snap points of pieces already placed.

The 22 hex-deck builds, the hex platforms, their upgrade levels and the Supplier leave this game. They go to a separate
isometric town builder, seeded from the git tag `town-builder-seed`. Only machines upgrade, in place, and an upgrade
never changes a machine's footprint.

Line numbers below are from `next` before the pivot started. They drift as work lands, so find code by name.

## The base today and what replaces it

**The hex platform is the base.** The player floats on it and walks across it.

- `raft.ts` moors hex cells taken from the lab scene's instanced prisms (`lab/tessellate/scene.ts`).
- `game.ts` builds the raft and uses it for walking (`onDeck`, `inHex`, `upperFloor`).
- The free-build grid is pinned to the quay (`gridAt = raft.spot(quay)`).
- The home quay (`raft.list()[0]`) carries a lot:
  - respawn
  - where the net is cast
  - the fuel tank and fuel point
  - the drone cradle
  - the crane, bunk, workbench and chest
  - where visitors and settlers land
  - where driftwood spawns
  - the night light

**A new game today** (`OPENING = ["port","bare"]`) starts with:

- a hex quay (a level-1 Port) and one bare deck
- one anchor
- the solar skiff
- three driftwood
- `settlers = 1`
- `BAR_START`

**Afterwards a new game starts with a starter raft made of kit parts**, laid as one structure:

- 5×4 pontoons with Deck floors on top. The pontoon storey must straddle the waterline (`DECK_Y = 0.36`, `RISE = 0.25`).
- Rails on 3 sides; the 4th is the ladder side.
- 1 Solar panel, 1 Water tank, 1 Bunk (sleeps 2), 1 Lamp.
- The new Workbench, Fuel tank and Mooring cleat.
- Keep the anchor (tied to the structure), the skiff, and the driftwood off the open edge.

The quay's jobs move to parts:

- Respawn: the bunk, or the raft's ladder side.
- Fuel: the fuel tank.
- The drone cradle: the drone dock part.
- The workbench: its own part.
- Chest and crane: parts, or anywhere on the structure.

## The 22 builds and what does each job afterwards

| Build          | Function today                              | Afterwards                                                                           |
| -------------- | ------------------------------------------- | ------------------------------------------------------------------------------------ |
| house          | homes, rent, rain                           | Bunk (+ walls, roof, tank); rent per housed resident                                 |
| grass          | mood, income                                | Planters under sky count as "Green"                                                  |
| fish           | food, catch, jobs                           | Mussel/Kelp line + NEW Fish pen                                                      |
| farm           | food, harvest                               | Planter, Hydroponic bed (a tap harvests a planter)                                   |
| greenhouse     | weatherproof food                           | Hydroponic bed                                                                       |
| solar          | power                                       | Solar panel, Solar-tile roof                                                         |
| wind           | power                                       | Marine turbine                                                                       |
| tidal          | steady power                                | Wave float                                                                           |
| port           | quay, power, desal, shipping, tugs, selling | Desal + Wave + NEW Fuel tank, Mooring cleat, Trade stall; ore/goods shipping dropped |
| dock           | pier, berths, selling, missions             | NEW Mooring cleat                                                                    |
| market         | trade income                                | NEW Trade stall                                                                      |
| comms          | income, wave warning, mood                  | NEW Radio mast                                                                       |
| lighthouse     | port pay, smaller wave losses               | NEW Beacon (a lighthouse is a tower you build with a beacon on top)                  |
| drones         | collects from producers                     | Drone dock; at tier ≥2 it also collects pens and planters                            |
| school, clinic | services, a bed for you                     | NEW Desk, NEW Sick-bay cot                                                           |
| hall           | governs residents                           | Drop the requirement; taxes stay as a panel                                          |
| station        | grant, Scientists                           | NEW Lab bench                                                                        |
| aquarium       | tickets, mood                               | A "view room": a dry room below the waterline with ≥4 Glass walls                    |
| mine, factory  | ore → goods → ships                         | Drop; optional NEW Dredge                                                            |
| street         | trade bonus, carries power                  | Drop                                                                                 |

## New parts

Each needs a row in `blocks.ts` `PARTS` and `COSTS` and a model in `kit.ts`.

| Part                  | Slot                          | Does                                                           | Cost                         |
| --------------------- | ----------------------------- | -------------------------------------------------------------- | ---------------------------- |
| `pen` Fish pen        | fill, under water             | 0.5 kg fish a day; the catch piles up to be collected          | kelp 3, wood 2, scrap 1      |
| `workbench`           | fill                          | where "make" works                                             | wood 3, scrap 1              |
| `fueltank`            | fill                          | holds `STORE_MOST`; refuels boats moored within reach          | scrap 4, credits 20          |
| `cleat` Mooring cleat | edge, waterline               | boats berth here; counts as "dock" for missions                | wood 2, scrap 1              |
| `stall` Trade stall   | fill                          | sell the bag here; trade income per shift grows with residents | wood 3, credits 10           |
| `mast` Radio mast     | fill, open sky, −0.5 kWh      | warns of waves; settlers call; income                          | scrap 3, credits 35          |
| `beacon`              | fill, open sky, ≥2 storeys up | wave losses ×0.5; trade +10%                                   | stone 3, scrap 2, credits 20 |
| `cot` Sick-bay cot    | fill, sleeps 1                | a lost life mends at dawn; counts as a service                 | wood 2, kelp 2, credits 15   |
| `desk`                | fill                          | counts as a service                                            | wood 2                       |
| `labbench`            | fill, −1.5 kWh                | town research is faster; counts as 2 Scientists                | scrap 3, credits 40          |
| `dredge` (optional)   | fill, under water, −3 kWh     | ore into a hopper                                              | scrap 6, credits 60          |

## Tiers

**Today:** a tier needs residents, platforms, builds, renown and supplies.

- Outpost: 0 / 3 / 4 / 20 / –
- Hamlet: 5 / 6 / 5 / 80 / food
- Town: 15 / 12 / 10 / 220 / all
- City: 40 / 24 / 20 / 520 / all
- Nation: 100 / 40 / 34 / 1100 / all
- Past Nation, each tier takes ×1.5.

**Afterwards** `TierView` is:

```
{ residents (housed = min(settlers, sleeps)), cells, machines, renown, food/power/water, afloat, below }
```

- `cells`: walkable floor and pontoon-top cells at or above the waterline. `PLATFORM_CELLS = 10`.
- `machines`: working parts in the `live` group, plus planters and the new machines. Seabed builds still count.

| Tier    | Residents | Cells | Machines | Renown | Supplies | Extra                          |
| ------- | --------- | ----- | -------- | ------ | -------- | ------------------------------ |
| Outpost | 0         | 30    | 4        | 20     | –        | floats steady                  |
| Hamlet  | 5         | 60    | 5        | 80     | food     | –                              |
| Town    | 15        | 120   | 10       | 220    | all      | a dry room below the waterline |
| City    | 40        | 240   | 20       | 520    | all      | a room 2 storeys down          |
| Nation  | 100       | 400   | 34       | 1100   | all      | –                              |

- Marks: `platforms` becomes `cells`, at `[50, 100, 200, 400]`.
- Upkeep: `upkeepOf(cells / PLATFORM_CELLS, tier)`.

What each tier opens, keyed by part id:

- **Raft:** basic structure, bunk, planter, solar, tank, lines, workbench, cleat, fueltank, stall.
- **Outpost:** wind, bed, desal, battery, mast, machine Mk II.
- **Hamlet:** drone dock, hull, lock, glass, ballast, leg, wave, pen, Mk III.
- **Town:** beacon, cot, desk, labbench, foundation, Mk IV.
- **City:** base, lane, rig, Mk V.

## Missions and favours

**Missions**

- `post-berth` becomes `{ kind: "build", what: "cleat" }`.
- `tier` objectives are unchanged.
- Settler rewards need a free bunk. Extra settlers wait for a bed instead of being dropped.

**Favours** (`people.ts`): `build` becomes a part id.

| Was        | Becomes                                |
| ---------- | -------------------------------------- |
| solar      | `solar` ×3                             |
| grass      | `planter` ×2                           |
| school     | `desk` ×2                              |
| clinic     | `cot`                                  |
| fish ×2    | `pen` ×2                               |
| comms      | `mast`                                 |
| lighthouse | `beacon`                               |
| hall       | `table` ×3 in a dry room               |
| aquarium   | `glass` ×4                             |
| wind       | `wind` ×2                              |
| `parkNear` | a planter within 3 cells of their bunk |

- `FavourView.builds` counts kit parts by id.
- Households: one per cluster of bunks, or a single town mood.

## Machine tiers (in place, same slot)

A new `src/game/machines.ts`:

- `MACHINE_TIERS: Partial<Record<PartId, MachineTier[]>>`, where `MachineTier` is `{ label, worth, power?, water?, food?, bank?, drones?, cost, opens, look }`.
- `machineOf(id, tier)`.
- `upgradeCost` uses the old multipliers `[1.5, 3, 5, 8]`.
- `Placed` gains `tier` (1–5), saved in the row and in `packPart`.
- `systems()` reads `machineOf`.
- Removing a part refunds `backOf(base + upgrades)`.

| Machine           | Tier output                | Upgrades                    |
| ----------------- | -------------------------- | --------------------------- |
| solar             | 1 / 1.3 / 1.6              | poly → mono → bifacial      |
| wind              | 1 / 1.5 / 2.2              |                             |
| wave              | 1 / 1.4 / 2                |                             |
| battery           | 20 / 40 / 80 kWh           | lead-acid → LiFePO4         |
| desal             | 1 / 1.5 / 2.5 m³           | at 4.5 / 3.5 / 3 kWh per m³ |
| hydroponic bed    | 1 / 1.6 / 2.5              | power scales too            |
| mussel, kelp, pen | 1 / 1.5 / 2                |                             |
| drone dock        | 4 / 6 / 8 drones and reach |                             |
| mast, beacon      | reach                      |                             |

Tank, planter, lamp and structure have no tiers.

## Save migration

A pure `src/game/migrate.ts`, run from `bases.ts` `loadWorld` on every base, in this order:

1. Keep `kit` and `bar`.
2. The quay becomes the starter raft.
3. Decks with kit parts standing on them get floors and pontoons under those parts. Everything else is refunded.
4. Refund = (platform + build + upgrade multipliers + storeys + lowers + domes) × `GIVES_BACK` × `prices`, in credits. Unfilled orders refund what was paid.
5. Bunk materials for ⌈residents ÷ 2⌉ go to the store. `settlers` is kept.
6. Ore goes to the store as items; goods and pen stock are paid out.
7. Seabed anchors and foundations re-tie to the structure. Rigs, kelp, habitats and coral stay.
8. Drop crops, homes, owners and extra tugs. Recount the marks.
9. Recompute other bases' summaries.

## What to remove

**Data and rules**

- `world.ts`: `BUILDS`, `PLATFORMS`, `LEVEL_*`, `UPPER_*`, `LOWER_*`, and the port, ore and goods constants.
- `economy.ts`: the deck parts of `flowOf`. It becomes a kit-only flow: `kitSupply`, rigs, kelp, lanes, larder, rent per resident, stall trade.
- `areas.ts`: delete, keeping only the reef "foul" logic, which moves to `seabed.ts`.

**Drawing**

- `structures.ts`: delete.
- `models.ts`: delete the hex half.
- `raft.ts`: delete.
- `outposts.ts`: draw other bases from their kit saves.
- `net.ts`: send kit rows, not berths, uses and levels.
- `gallery.ts`: drop the build sheet.
- `scene.ts`: the hex prisms become optional and are off in the game.

**UI**

- `supplier.ts`: delete.
- Elsewhere: the hotbar's TOWN group, the shop in `main.ts`, the platforms readout in `hud.ts`, `panels.ts` orders, `tour.ts` steps, and the supplier styles in `style.css`.

**Tests**

- Unit tests: rewrite tiers, economy, people, faces, saga, tech, world and harvest. Delete areas, searoom and solids. Add machines and migrate.
- Play scenarios to rewrite: 15-town (as "base"), 10-core (tier scenarios, old-saves), 20-world, 30-colonist, 40-views, 45-iface, 70-storm, 05-onboard, 65-fuel (quay), 32-drones (cradle), and the `order`/`tapDeck` helpers in `lib/game.mjs`.

## Order of work

1. **Chunk 1: rules and data.**
   - Pure modules and unit tests: `tiers.ts`, kit-only economy, `machines.ts`, `migrate.ts`, `people.ts`, `missions.ts`, `saga.ts`, `tech.ts`, `faces.ts`.
   - Old exports stay, so it still compiles.
2. **Chunk 2: town removal in `game.ts`, outside the placement, walking and aiming code, plus the UI.**
   - Remove the tools, Supplier, upgrade, uses, levels, homes, orders, harbour, streets and pressures.
   - Wire in the new tier view, favour view and flow.
   - Freeze the raft as a temporary floor.
3. **Chunk 3: after ARK-style placement merges.**
   - The new parts and machine tiers in `blocks.ts` and `kit.ts`.
   - The starter raft replaces the hex raft, and the quay's jobs move to parts.
   - Delete `raft.ts`, `structures.ts`, `areas.ts`, the hex half of `models.ts` and the hex prisms.
   - Outposts and net send and draw kit; the migration is wired in.
   - Rewrite the remaining scenarios and docs.
