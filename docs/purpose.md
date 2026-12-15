# Purpose (2026-12-11)

The owner asked for "a clearer purpose" and a reason to play that is plain, without making the game addictive. This
page is the answer: the premise, the arc in six chapters, the two endings, how each chapter sits on the loop
([`loop.md`](loop.md): gather → build → reach → find), and the rules that keep it from turning into compulsion. The
code is `src/game/purpose.ts` (the rules), `src/ui/purpose.ts` (the goal line's why and the chapter card), and
`scripts/play/scenarios/07-purpose.mjs` with `tests/unit/purpose.test.ts`.

## The premise, and why

You are the last hand off the barge that carried forty decks to the Deepwater survey party. It struck four fathoms
where the chart said forty, on an island that "was not here on Tuesday", and went down; the decks floated, which is
what they were for. The survey party had asked for decks instead of timber because they meant to survey the sea
**from the water**, and they never did: the camp went up to supper with what stands on the beach at night. Port
Laurel thinks the barge was lost with all hands, and the yard still sends people to live ashore. **Your purpose is to
finish the survey from the water and send it home**, so that nobody else is sent to stay on the land. Each chapter is
a page of it: the raft, the shelf, the land by day, the stone under it all, the seas past the horizon, and the
sending. Then you choose: go home with it, or stay. All of this is already in the lore (`lore.ts`: the manifest, the
barge log, the survey notebook, the radio); the arc gives it a direction.

## The arc

Each chapter has one goal, a few steps toward it (met in any order, counted from when the chapter opened), something
it opens, and a close: a card with a short recap, a save, and the words "a good place to stop".

| #   | Chapter             | The one goal                                      | Steps                                                                                            | Opens                                                                   | Closes when                                                                           |
| --- | ------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| I   | **Afloat**          | Get through the first night afloat                | Take 3 things · make the first tool · eat a fish · sleep a night afloat                          | The workbench's tree, and the reef shelf under the raft                 | The first dawn seen afloat with the rest done                                         |
| II  | **The Shelf**       | Bring a pearl up from the reef shelf              | Make the shell-glass mask · dive past 10 m · bring up a pearl                                    | The shelf's life in the Field Guide, pearls for lenses, the land by day | A pearl comes up after the dive; the card waits until the swimmer is out of the water |
| III | **Ashore**          | Make a footing on the land, and be afloat by dark | Go ashore and be afloat again by dark · plant 3 things on the land · make a light                | Building and planting on the land, stone for the pick                   | All three met                                                                         |
| IV  | **Under the Stone** | Bring up an aquamarine from the ore rock          | Dig to the stone (8 m) · cut into the ore rock (24 m) · find a cave · bring up an aquamarine     | Ore and gems for the best machines, and the caves                       | A gem in hand with the rest met                                                       |
| V   | **Beyond**          | Chart three seas past your own                    | Learn the tug · reach a new sea · take to the air · chart three new seas                         | The far seas, their islands and legends                                 | Three new seas known                                                                  |
| VI  | **The Survey**      | Send the survey home to Port Laurel               | Find 6 pages of what happened here · enter 20 creatures in the Field Guide · put up a radio mast | The ending                                                              | All three met: the card asks which ending                                             |

The recap on each card is a few lines read from what the game already counts: the days the chapter took, things
gathered and made, nights afloat, the deepest dive, pearls, Field Guide entries, trips ashore, things planted, how deep
the dig went, gems, seas charted, pages read.

## The endings

The last card does not close until one is chosen. Neither is better; neither is locked.

- **Home.** The survey goes out on the weather band, Port Laurel answers, the yard stops sending people ashore, and a
  boat takes you home with the notebook. The raft is still there to visit.
- **Free at Sea.** The survey goes out, and you tell them not to send a boat. You stay: a home that floats and dives,
  and the whole sea to look at. Nothing out there is waiting on you.

After either, the goal line goes quiet. The world stays, saved, and can be played on as long as wanted, but the game
asks nothing more of the player: the story is over.

## How each chapter sits on the loop, and on what was built today

| Chapter            | Gather                           | Build                             | Reach                      | Find                                   | Today's work it uses                          |
| ------------------ | -------------------------------- | --------------------------------- | -------------------------- | -------------------------------------- | --------------------------------------------- |
| I Afloat           | Driftwood and scrap off the raft | The first tool at the workbench   | The raft's edge            | The night and the Gaunts               | Onboarding, the raft                          |
| II The Shelf       | Pearls and shells off the shelf  | The mask                          | 10 m down                  | The reef's life                        | Reefs, the living seabed, breath              |
| III Ashore         | Timber, stone, fruit, seeds      | Building and planting on the land | The island by day          | The camp, the rule of the tide line    | Land building and planting, generated islands |
| IV Under the Stone | Stone, ore, the aquamarine       | Holes, shafts, tunnels            | Down to 24 m and the caves | Caves, gems, what the island stands on | Digging and gems, caves, bedrock              |
| V Beyond           | Fuel for the run                 | The tug, then a seaplane          | Other seas                 | Far islands, legends                   | Generated islands, aircraft                   |
| VI The Survey      | Pages, Field Guide entries       | The radio mast                    | Port Laurel, by radio      | The whole story                        | Lore, the Field Guide                         |

## What is playable now, and what is defined

- **Playable and tested end to end:** chapters I and II. The browser scenario plays a new game through chapter I with
  real takes, a knife made with K, a fish eaten with R and a night slept to the dawn; checks the line at each step,
  the why, the card, the save and the pause; then plays chapter II through the mask, a dive and a pearl taken.
- **Defined and tracked:** chapters III–VI read real facts from the game (trips ashore, land plantings, the dig depth
  under the colonist, being in a cave, aquamarines held, seas known, being aloft, radio masts standing, pages of lore
  read, Field Guide entries), so they progress and close when played. Their steps need playtesting for pacing.
- **Not yet:** gating (the loop's five gates) is a separate piece of work; the arc only points at the next gate, it
  does not lock anything.

## Where it lives

- `src/game/purpose.ts`: the chapters, the endings and the rules. `update(facts)` latches met steps and closes chapters;
  `line()` is the goal line; `view()` is what the page shows; `read(ending?)` puts a card away. Saved in the body's save
  (`survive.ts` `BodySave.purpose`). A world saved before the arc existed catches up quietly: chapters it has already
  done, counted as totals, close without cards.
- `src/game/game.ts` (lines marked `// purpose`): the facts, read twice a second with the standing goals (`todo.ts`
  counts, `living` for what is learned, the swimmer's depth, the dig field, caves, seas, aircraft, the lore and the
  Field Guide); the goal line; the save; `purpose()`, `purposeRead()` and `testChapter()` on the game.
- `src/ui/purpose.ts`: the goal line taps open the why (the goal, why it matters, its steps, what it opens, the
  survey so far); the chapter card shows when nothing else is being read and the swimmer is out of the water, stops
  the clock, saves, and offers **Keep going** or **Stop here** (which saves and goes to the title).
- `src/ui/hud.ts` and `hud.css`: the line's short form (a flag and "I · 1/4") when the words are off and on a phone,
  where it is a thumb's tap.
- In practice (the Lake) and in Creative the arc is off.

## The rules against compulsion, and how they are kept

| Rule                                                           | How the design keeps it                                                                                                                                          |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A clear purpose                                                | One premise, six chapters, one goal each, two endings. The goal line always says the chapter, its goal and the next step; a tap says why.                        |
| The player can always say what they are working toward and why | The line is never empty while the arc runs; the why is one tap away, in plain words, tied to the story.                                                          |
| No daily rewards, streaks or login bonuses                     | Nothing in `purpose.ts` reads the real clock. The step "sleep a night afloat" is one night, not a run of them.                                                   |
| No FOMO timers, nothing punishes absence                       | No step has a deadline; nothing decays while away. A card unread when the game was closed is simply shown again on return.                                       |
| No loot-box randomness                                         | Every step and every recap line is read from what the player did. Nothing in the arc rolls a die.                                                                |
| No endless number-go-up                                        | Six chapters, each with finite counts; after the ending the line goes quiet and asks for nothing. Renown stays a record, not a goal.                             |
| Natural stopping points                                        | Each chapter closes on a card that recaps, saves, stops the clock and offers "Stop here" beside "Keep going".                                                    |
| Progress from understanding and places reached                 | Each step is a thing learned or a place reached: a tool, a depth, the land, the stone, a new sea, the story read. Each chapter opens something new to see or do. |
