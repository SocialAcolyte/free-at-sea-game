# Art direction

Stylized low-poly under high-end light. The models are flat-shaded and vertex-painted; the light (ACES, GTAO,
volumetric air) does the realism. The two only work together when the models get the same care as the light: a
clear silhouette, edges that catch the sun, and paint that is never one flat colour. This is the reference board for
that care. See `docs/direction.md` (section 3, item 6, and "Next 3").

## Palette

Paint is linear 0–1 RGB in code (`shapes.ts` `Rgb`); the hex values here are the same colours for picking by eye.
Each material has two or three tones: a face tone, a shade for what is turned from the light or worn dark, and a
highlight for edges and sun-bleached tops. Keep red and blue under 1.2: above that they are a lamp and a window.

| Material                    | Face      | Shade     | Highlight             | Notes                                            |
| --------------------------- | --------- | --------- | --------------------- | ------------------------------------------------ |
| Deck wood (larch)           | `#A87F4F` | `#7A5A38` | `#C49A68`             | Boards vary board to board (`kit.ts` `grain`)    |
| Weathered wood, driftwood   | `#C7BDA8` | `#998C78` | `#E0D8C8`             | Silvered, never orange                           |
| Rope                        | `#D1B885` | `#A68E62` | `#E6D3A6`             |                                                  |
| Hull paint: tug red         | `#B82A1F` | `#8C2018` | `#C9493C`             | Faded paler toward the sheer (`boat.ts` `faded`) |
| Hull paint: skiff blue-grey | `#526B85` | `#3A4B5D` | `#6E86A0`             | Orange stripe `#F28529`                          |
| Boot top and antifouling    | `#1A1C21` | —         | `#EDEDE6` boot stripe |                                                  |
| Canvas                      | `#E8E1CC` | `#B8B09A` | `#F5F0E1`             |                                                  |
| Metal: galvanised           | `#6B7580` | `#4A5159` | `#9AA4AD`             | Brass `#D6A842` for fittings                     |
| Sand                        | `#DBC79A` | `#B8A47A` | `#EEE0BC`             | Wet sand a third darker                          |
| Foliage: palm               | `#3D8033` | `#2C5E25` | `#B5B34C` tips        | Fronds yellow toward the tip                     |
| Foliage: broadleaf          | `#21612A` | `#174A20` | `#4F8F33`             | Tops lighter and yellower, undersides deep       |
| Foliage: shrub              | `#4D8040` | `#2E4F36` | `#A8B56B`             | Flecked leaf by leaf                             |
| Rock (granite, basalt)      | `#807A70` | `#4F4A44` | `#B3ADA3`             | Lichen `#C7CC99` on tops                         |
| Coral                       | `#F2737F` | `#C2525E` | `#FAA352`             | Also violet `#B86BD9`                            |

## Rules

1. **Silhouette first.** Judge a model black against the sky before its paint. A tree is clumps with sky between
   them, not one gem; a hull has a raked stem and a bilge, not vertical sides; a bush has a broken outline.
2. **Bevel what is near.** Anything the colonist stands on or holds (deck boards, rails, posts, pontoons, the hands)
   has its edges taken off (`kit.ts` `chamfered`, `board`). A 1–3 cm chamfer is enough: it is a line of light. Far
   things (islands, far trees) stay hard-edged.
3. **Two or three tones per material.** Faces, a shade, a highlight. Not a gradient over everything, and never one
   flat colour over a whole part. Vary repeats (boards, tiles, leaves) a little, one from the next.
4. **Wear on edges.** Chamfers and corners are painted paler, where hands, feet and weather rub. Undersides,
   overhangs and the insides of things are darker. Water lines and feet are darker still.
5. **Faces look out.** Every face's normal points out of the shape, so the sun lights tops and the ambient lights
   undersides. (The sculpted shrubs and rocks had theirs inward, which is why the shrubs read as wet stone.)
6. **Budget.** Spend triangles on what is near and seen most. A part of the kit stays under about 300, a small boat
   under 3,500, a tree under about 250, a sculpted model's finest level under about 7,000 (`tests/unit/art.test.ts`).

## References

- **Tiny Glade** (Pounce Light): soft, chunky shapes with rounded edges under rich bounce light. Take the
  bevels on everything near, warm wood and stone with tone variation per piece, and foliage as soft clumps.
- **Sea of Thieves** (Rare): stylized boats with exaggerated proportions and painted wear. Take the hull shapes
  (raked stems, a strong sheer, flared topsides), the planks that differ plank to plank, and the pale worn edges.
- **The Legend of Zelda: The Wind Waker** (Nintendo): islands read from far by silhouette alone. Take the clear tree
  shapes (palms with drooping fronds, round clumped crowns) and the limited palette per island.
- **A Short Hike** (adamgryu): a small island of low-poly forms with simple shading. Take the readable rocks
  (big flat faces with a lighter top) and how few triangles a convincing beach needs.
- **Photos of working harbour tugs and Florida skiffs**: take the real proportions (a tug's deep sheer and
  tyre fenders, a skiff's low freeboard and spray rail) and how paint fades and chalks toward the sheer.
