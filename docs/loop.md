# The loop (2026-12-11)

The owner's chosen loop, from [`direction.md`](direction.md) section 5:

> **Gather from the sea → build a home that floats and dives → use it to reach further → find what is out there.**

This page covers what each verb is today, the gates that make up the spine, the first half hour, the reasons to come
back, and what to cut. The town economy (credits, tiers, residents, outposts, lanes) is treated as gone, even where code
still refers to it.

## 1. The loop, concretely

### Gather

The player swims from the raft, looks at a find (a gull over driftwood, a glint on scrap), presses F, and swims back to
stow the bag.

- **Finds** (`harvest.ts`): fixed finds on the bed, afloat, ashore and in shoals. They come back after 240 s and are
  weighted by climate.
- **The body's limits** (`survive.ts`, `size.ts` `START`): 3 lives, 16 carried, 24 s of breath, and hunger.
- **Digging** (`dig.ts`): five tools working through sand, clay (1.8 m down), stone (8 m), ore rock (24 m) and bedrock
  (about 50 m). `spoilOut` turns spoil into shells, pearls, stone, ore, and now and then a gem (an aquamarine, from the ore rock
  over bedrock, one cubic metre in fifty, cave walls included) or a relic.
- **Caves** (`caves.ts`): tunnels cut into faces, and natural caves from the seed.
- **Other sources**: the tug's trawl and crane, the sub's claw, the rig's oil, trash patches.

**Missing.** Gathering has no arc. Everything is within reach on day one:

- A bare swimmer reaches the floor on one breath. The `dive` scenario gets past 24 m in 2.5 s.
- Every dig tool is free in the Tools tab from minute one (`game.ts` `pickWork` has no check against the tree).
- Ore and pearls lie on the open bed beside the raft. Nothing deeper is worth more.

### Build

The player picks a part, aims at a snap and clicks.

- **Parts**: about 60 with real weight and buoyancy (`blocks.ts`), snapping at any angle (`works.ts`).
- **Rooms**: rooms under the water, sealed and pumped dry.
- **Machines**: Mk I to Mk V upgrades (`machines.ts`), and builder drones for building below (`drones.ts`).
- **Plans**: the workbench tree (`tech.ts`, `living.ts`) gates the plans.

**Missing.** Building does not feed reach:

- A dry room is decoration, since a swimmer doesn't need one to go deep.
- `blocks.ts` `COSTS` still prices glass, machines, the lock door and hull walls partly in credits.
- Machine marks open at tiers.

All three break once credits and tiers are gone.

### Reach

The player calls a boat, drives and watches the tank.

- **Boats**: the skiff from the start, the rest learned at the workbench.
- **Fuel** (`fuel.ts`): the still, jerrycans, and a solar panel on the skiff.
- **Ranges at cruise** (`RANGE_M`): skiff 21 km, tug 32 km, sub 19 km, seaplane 91 km.
- **The atlas** (`atlas.ts`): natural seas one cell apart (`SEA_APART`, about 7 km), mythical seas two to four cells out.

**Missing.**

- The tug already can't do a round trip to a myth, but nothing says so.
- By day the skiff's panel keeps up with its motor, so a patient player can go anywhere.
- Depth gates nothing.
- The Ice Field's cold harms the swimmer, never the boat.

### Find

The player looks: through the telescope (400 m), at what swims past (25 m), at the horizon.

- **The field guide** (`fieldguide.ts`): about 70 species.
- **Legends** (`myth.ts`, `mythworld.ts`): six, each with a feat and a relic.
- **Mythical seas**: six, found by night, fog, storm, moon or distance (`biomes.ts` `found`).
- **The rest**: lore (`lore.ts`), far land (`farland.ts`), Renown.

**Missing.** Finding pays nothing back. A relic is a trophy. A gem (the aquamarine) pays only for Mk V marks.

## 2. The progression spine

**Every gate is a thing you build, and every gate says what opens it** where you meet it and on the chart.

Two rules have to change first:

- **Pressure.** Breath drains at (1 + depth / 10 m) times the surface rate. This is Boyle's law, the reason a tank
  lasts half as long at 10 m. A bare swimmer then works the top 10–12 m, and the open floor (38–150 m, `seabed.ts`) is
  out of reach without gear.
- **Range.** The skiff's panel stops covering cruise: it charges when idle and gives the oars a trickle. The tug's tank
  then sets how far out a trip goes.

### Depth bands

| Band                 | What opens it                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------ |
| Shallows, 0–10 m     | Start                                                                                                        |
| Reef shelf, 10–25 m  | Shell-glass mask (shell 3, kelp 1), fins                                                                     |
| Drop-off, 25–50 m    | Air bottle (scrap 4, kelp 2, pearl 1), weight belt                                                           |
| Deep floor, 50–150 m | Mini-sub (scrap 8, ore 3, pearl 1), or a dry room built on the floor                                         |
| Living below         | New Hull plating plan (scrap 4, ore 2) for hull walls and lock doors, then the hand pump, then the sump pump |

A pumped room already counts as air for breath (`game.ts`). That makes a home that dives into a base camp for the
deep.

### Dig layers

| Layer                              | Tool                      | Node                                                                          |
| ---------------------------------- | ------------------------- | ----------------------------------------------------------------------------- |
| Sand and clay (relics), 0–8 m      | Shovel                    | Start: the one free tool                                                      |
| Sand, fast                         | Suction dredge            | Battery bank, then Dredge hose (scrap 4, kelp 2)                              |
| Stone, 8–24 m                      | Pick                      | Pick (wood 2, scrap 2, stone 1), paid in beach stone                          |
| Ore rock and gems, 24 m to bedrock | Rock drill                | Rock drill (scrap 6, ore 3, pearl 1), needs the pick and the battery bank     |
| Caves                              | Drill and a lamp          | Natural caves lie in the stone and ore. Torches drown, so the lamp is needed. |
| Oil                                | Drill on a rig, Ice Field | Rig plan (already gated)                                                      |

### Seas

| Sea                                                                          | Build that opens it                                                                     |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Home sea, Lake                                                               | Start                                                                                   |
| A neighbouring natural sea (Mangrove, Kelp Coast, Coral Isles, Stone Forest) | Tug (scrap 5, wood 4): there and back                                                   |
| Fire Islands                                                                 | Tug; the pick or drill for its ore shelf; the suit against the vents (extend `wetsuit`) |
| Blue Water                                                                   | A base the tug can push, or the still and jerrycans                                     |
| High Seas                                                                    | Speedboat to outrun the storms, or ballast under the base                               |
| Ice Field                                                                    | Wetsuit (exists), and a new **Ice-strengthened hull** tug fitting (scrap 6, ore 4)      |
| Glowing Sea                                                                  | Seaplane, or tug plus still; bow lamp                                                   |
| Ship Graveyard                                                               | Telescope to steer the fog; crane arm for the holds                                     |
| Floating Isles                                                               | Seaplane                                                                                |
| Maelstrom                                                                    | Speedboat through the storm, or the sub under it                                        |
| Drowned City                                                                 | Seaplane there; air bottle or sub for the dive                                          |
| Ice Cathedral                                                                | Ice hull, wetsuit and oil lamp                                                          |

### The old tier growth, as workbench nodes

The tiers took a body from 3 to 6 lives, 16 to 64 carried, 24 to 75 s of breath, and 1.0 to 1.4 pace
(`git show HEAD:src/game/tiers.ts`).

| Stat      | Nodes and costs                                                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Carry +48 | Kelp-rope bag +8 (kelp 4, wood 1) · Net sack +12 (kelp 6, shell 2) · Scrap-frame pack +12 (scrap 4, wood 2, kelp 2) · Diver's basket +16 (scrap 3, ore 2, kelp 3) |
| Breath    | Mask +8 s and Air bottle +25 s (both exist) · Twin bottles +20 s (scrap 6, ore 3, pearl 1) · Diving skill up to +10 s (exists)                                    |
| Lives +3  | Galley +1 (exists: stone 3, scrap 2) · Sick-bay cot +1 (exists: kelp 4, pearl 1) · Medicine chest +1 (fish 4, kelp 4, a relic)                                    |
| Pace      | Fins and sandals (exist) · Long fins +0.15 (scrap 4, ore 1, kelp 2) · Swimming skill up to +30% (exists)                                                          |

Machine marks cost more the deeper their materials come from:

- Mk II: scrap.
- Mk III: ore.
- Mk IV: ore and pearls.
- Mk V: pearls and a gem, the aquamarine out of the ore rock over bedrock (`MARK_PAID`: the part's count of things
  × 8, over 32, of each).

## 3. The first 30 minutes, beat by beat

A Colonist's day is 326 s, so half an hour is about five and a half days.

- **0:00 Start.** The look and the world are chosen, then a site from the survey buoys, which is a real choice. The
  premise line comes up, and the first day is fair.
- **0:30 Look round.** The raft, the skiff, the island, and far land on the horizon: the best hook the game has.
- **1:30 Over the rail.** Three pieces of driftwood lie within 10 m, with gulls over them. F takes them, and "Take 3
  things" pays.
- **3:00 The workbench.** K makes the first thing, usually the knife. "Eat a fish" is next.
- **5:00 The skiff, and the first dusk.** Gaunts at the tree line say why home floats. **Flat:** the tour's last two
  steps still talk about "the next tier" (`src/ui/tour.ts`).
- **7:00 Building.** Decks are cheap. **Flat:** there is no reason to build anything bigger.
- **9:00 Diving.** The floor is reachable on one breath, with pearls and ore lying on it. The first shark bumps and
  goes, and field guide entries come in. **Flat:** everything is found at once, so depth teaches nothing.
- **12:00 Digging.** The shovel reaches stone ("the pick or the drill"), and the pick is in the same tab. **Flat:** the
  whole dig is spent in two minutes.
- **15:00 The second night.** "Sleep afloat." The torch drowns in a swim and the lamp needs fish. This works.
- **18:00 The tug.** Its 5 scrap come from the barge wreck off the quay (`survive.ts` `wreckNear`). This is the first
  real reach.
- **22:00 Ashore.** Fruit and timber, and afloat again by dark. This works.
- **25:00 Where next?** The telescope names another sea's land. **Flat:** nothing says what it holds or needs, the
  tug's range makes it trivial, and there's nothing new to do once there.
- **30:00** With the knife, the mask, the net and the tug in hand, nothing pulls the player out or down.

With the spine in place, the half hour becomes:

1. The shallows.
2. The mask: the shelf.
3. A pick paid in beach stone: stone and ore.
4. The tug: the next sea.
5. The Ice Field on the horizon. The chart says what it needs: a wetsuit and an ice hull.

## 4. The meta loop: why come back tomorrow

- **The deep.** Each session goes a band lower: the shelf, the drop-off, the floor, stone, ore and its gems, caves.
  Natural caves are seeded, so the chart can show a cave mouth that hasn't been reached yet.
- **Far and mythical seas.** They are found by night, fog, storm, a full moon or distance, and those conditions change
  between sessions. Put the moon's phase and a rumour line on the chart.
- **The field guide.** Show it by sea and depth, with blanks. Planted reefs fill in over time (`ecology.ts`).
- **Relics as inputs, not trophies.** The Dutchman's lantern never needs filling (a lamp for the caves). The kraken's
  ring is a Mk V part. The island's moss is soil for a planter.
- **Renown as the record.** One number for firsts, never spent and never a gate.
- **The home following you down.** Its size (`size.ts`) and its depth: a dry room on the floor, then one in a cave
  mouth.

## 5. Cuts and gaps

### Cut or park

- **Cut, as decided:**
  - the town economy (`economy.ts`, `bases.ts`, `incidents.ts`, residents in `game.ts`);
  - the trade stall part;
  - credits in `blocks.ts` `COSTS`;
  - the People branch's town nodes in `tech.ts`: bunks, the radio mast's income, desk, lab bench, a second base,
    lanes. Keep the galley and the cot as life nodes.
- **Park:**
  - Cargo by air (`cargo.ts`): it pays credits.
  - Village missions and trade (`missions.ts`, `villagelife.ts`). Keep villages (`villages.ts`, `npcs.ts`) as places,
    jetties and sources of rumour ("the Graveyard lies in the fog east of Blue Water"). Errands don't serve the loop;
    rumours do.
  - Craft beyond one per role: the dinghy, jet ski, MBR-2, Be-200, Lun, SR.N6 and SSSR-V6.
  - LAN PvP and races (`net.ts`, `match.ts`, `race.ts`).
- **Replace:** "House a second person" in `todo.ts`, and the machine marks' tier gating.
- **Keep:** the Gaunts and the light (a night's reason to be afloat), drones, eggs, and trash (fold it into harvest
  later).

### The 5 smallest changes that make the loop felt soonest

1. **Gate the dig tools at the workbench (S).** The shovel stays free. The pick, rock drill, dredge and hand pump become
   nodes. The Tools tab shows a locked tool with "Workbench" as its price.
   - Files: `src/game/tech.ts`, `src/game/game.ts` (`pickWork` and the `work:` items check `living.has`), unit tests.
   - Why: the layers become a staircase on day one.
2. **Pressure on breath (S).** Under water, breath drains at `1 + depthMetres / 10`.
   - Files: `src/game/game.ts` (the breath rate near line 7307), `src/game/survive.ts` (a `PRESSURE` constant),
     `docs/sea-facts.md`, the `dive` scenario in `scripts/play/scenarios/30-colonist.mjs`.
   - Why: the mask, the bottle, the sub and the dry room become gates with no new content.
3. **Body growth as nodes (S–M).** Add the carry, breath, lives and pace nodes from section 2. `kit()` reads the start
   plus the nodes.
   - Files: `src/game/tech.ts`, `src/game/living.ts` (`carry()` and `lives()` beside `breath()`), `src/game/game.ts`
     (`kit()`), unit tests.
   - Why: without it, the body stays flat for the whole game now that the tiers are gone.
4. **The goal line points at the next gate (S).** Rewrite the first goals in `todo.ts` along the spine: take 3 things,
   make the mask, bring something up from the shelf, make the pick, break stone, learn the tug, reach the next sea.
   Replace the tour's two tier lines.
   - Files: `src/game/todo.ts`, `src/ui/tour.ts`, `scripts/play/scenarios/05-onboard.mjs` (`first-goals`, `premise`).
   - Why: this is the direction doc's "Next 2" test, that a player can say what they're doing and why within 10
     minutes.
5. **Re-price the kit without credits, and add the Hull plating plan (M).**
   - Glass becomes shell and stone.
   - Machines, lock doors and hull walls become ore.
   - The best machines and Mk IV–V marks become pearls and gems.
   - Files: `src/game/blocks.ts` (`COSTS`), `src/game/machines.ts`, `src/game/tech.ts`, the picker's price tags in
     `src/ui/hotbar.ts`, the cost tests.
   - Why: digging then feeds building, which feeds reach, and the loop closes.

**Runner-up: the chart shows each seen sea's gate (M).** For example: "Ice Field: cold; needs the wetsuit and an ice
hull". It comes from a `needs` field on `BiomeSpec`. Files: `src/game/biomes.ts`, `src/ui/chart.ts`.

**In short:** almost everything the loop needs is already built, and what it lacks is order. The game gives away the
whole sea, the whole dig and the whole depth in the first fifteen minutes. Five gates (breath with depth, the dig tools,
dry rooms, range, the cold), placed in front of things that already exist, make it a spine.
