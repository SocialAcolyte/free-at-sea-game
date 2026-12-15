# Free at Sea: handover (2026-12-10)

## Where things stand

- **Live:** `main` = `next` = **dd83dfb**, deployed to https://socialacolyte.github.io/free-at-sea/. Deploy and CI passed on it.
- **Working tree:** clean. The only worktree is this checkout, and nothing is unpushed.
- **Last full browser suite on dd83dfb:** 188/188 passed. drones/fleet and telescope/whale each passed on a retry.
- **Unit tests:** 1,070 passing. tsc and prettier are clean, and eslint has 0 errors.

## The town economy cut (2026-12-11, uncommitted on `aircraft-pvp`)

The core loop is gather, build, reach and find. The town economy around it is being cut; see `docs/loop.md`.

- **Done:**
  - Tiers are gone. A base has a size instead: its cells of deck and its machines (`sizeOf`). The first wave comes a
    day after the base first grows past `WAVE_SIZE`.
  - Bases beyond the one, outposts and lanes are gone (`outposts.ts`, `lanes.ts`, `tiers.ts` deleted, with
    `BASE_COST`, `LANE_COST`, `LANE_CARRIES`, `living.opened()` and the chart's lane and site marks).
  - Credits are gone:
    - Every part costs only what is gathered. `blocks.ts` `COSTS` follows `docs/loop.md`: glass of shell and stone;
      machines, lock doors and hull walls of ore; the best machines a pearl.
    - A machine's marks are paid in scrap, then ore, then ore and pearls, then pearls (`machines.ts` `MARK_PAID`; the
      dig has no gem of its own yet).
    - A drone costs 6 scrap and 2 ore.
    - Villages trade things for things (`villagelife.ts`, "What will you trade?"); there is no selling.
    - Missions and favours pay goods and Renown, cargo by air pays Renown, the rig's oil goes to the fuel tank and a
      net's catch to the store.
    - There is no rescue fine, loan or tow fee. Incidents no longer cost or give credits. The DOUBLOONS code, the
      HUD's credits readout and `Shared.credits` are gone; an old save's purse is carried but read by nothing.
  - The tour's last two lines point at building and finding, not the next tier.
  - The residents' money is gone: the three taxes and their mood and unrest, rent, the trade stalls' takings, the
    mast's and the passing incidents' lift on income, the Town Hall panel (`setTax`, `taxes()`), `kitExplain.credits`,
    `ModeSpec.wages`, and the "ease the tax" favour. Residents stay as people: they come, sleep in bunks, eat, drink,
    draw power, have a mood from those and ask favours. A stall is a counter where the bag and the store are to hand.
    An old save's tax rates and unrest are carried but read by nothing (`migrate.ts` `DROPPED`).
  - The People branch's town nodes are cut from `tech.ts`: spare bunks, a second base and lanes; the radio mast no
    longer raises income (it still warns of waves and lets settlers call).
  - Fixes from review:
    - A village trade asks the least over the price it can. It takes one kind of thing with the least to spare, or
      else the commonest things first, and pearls and aquamarines only when nothing else covers the price. Away from
      home it is paid from the bag alone (`LifeDeps.carried` and `takeCarried`).
    - Parts built before the cut were paid partly in credits. They are marked as they are read: a base whose save
      still has its purse, or every base of a world carried over from the decks. The mark is `Placed.before`, the 11th
      field of a saved part, set by `migrate.ts` `markBefore`. Taken down, such a part gives back only what it was paid
      in things then (`paidBefore`), plus any mark raised since at today's price.
    - A pumped room under the water no longer floods again when a sealing fill part in it is taken out. Only a cell
      that was open to the sea comes in full. While a build is too big to look through (the four-million-cell guard),
      its rooms and their sea are left as they were.
    - Stale text and dead code are gone: "Prices ×" in the mode lines, the beacon's trade, the lab bench's research,
      the `sell` act and its touch sign, the credits news sign, and `life.market()`. The trailer and perf scripts no
      longer call `testCredits` or `testTier`.
- **Not done yet:**
  - The workbench nodes and tool gating in `docs/loop.md` wait for the owner's decision.

## What shipped in this run of work

1. **The pivot to a free builder.**
   - ARK-style building: a foundation can go anywhere, and the next parts snap to it.
   - A starter raft, plus 11 new parts.
   - Only machines upgrade, in place, with the K key.
   - Tiers are counted from the base's cells and machines.
   - Old saves migrate on load.
   - Plan: `docs/pivot-plan.md`.
2. **The hex code is deleted** (about −11k lines; the download is 13% smaller).
   - The isometric town builder will start from the git tag **`town-builder-seed`**. The tag is pushed to GitHub.
   - That game must be double-sided, above and below water. See the memory note `two-games-split`.
3. **The lake practice world** teaches building out from the starter raft and has its own kit goals.
4. **The phone UI is drastically simplified.** All of it is gated to touch screens; desktop is unchanged.
   - In-game:
     - icon stats, a view button and a menu button;
     - one move stick, and drag to look;
     - one contextual action button;
     - Place, Remove and Turn, with a "…" tray for the rest;
     - 5 hotbar slots.
   - Screens:
     - title: one Play button;
     - new world fits on one screen;
     - the survey shows one card;
     - the menu is full screen;
     - the tour is a one-line pill;
     - holding the phone upright shows a Rotate screen.
   - Files: `src/ui/input.ts`, `touch.*`, `hud.*`, `phone.ts`, `phone.css`.
   - Tests: `scripts/play/scenarios/46-phone.mjs` and `46-phonescreens.mjs`.
5. **Smaller items:**
   - the Caps Lock slow throttle at the helm;
   - the loading screen;
   - the fuel pacing fix;
   - a fix to the test runner's "passed on retry" label.

## Open items / next candidates

- **Flaky browser tests:** drones/fleet (board count off by one) and telescope/whale fail now and then, and pass on a retry. onboard/premise is worth watching too.
- **On phones:**
  - Renown, the day and the size are not shown during play. Consider adding them to the menu.
  - The Tech sheet's Close button sits beside its title, not top-right.
  - The Lake flow and the loading screen have not been checked visually on a phone.
  - Fishing, the workbench, the helm and swimming by touch are checked only by screenshots, not by scenarios.
- **Dead code left by the pivot:** the reef.ts / seabed gather paths, audio's "dome" space, `testScreen()`, and a few unused exports.
  - Drift hold still counts in platforms internally (`PLATFORM_CELLS = 10`).
- **Performance:** the `town-below` scene's sun triangles are 645k against a budget of 550k. It was already over before the pivot.
- **Dependabot:** PR CI is failing on `dependabot/npm_and_yarn/develop/tooling-…` (e8289c1). It has not been looked at.
- **Design choices made without the owner's explicit sign-off:**
  - settlers start at 0;
  - the first wave needs a mast;
  - there is 1 anchor per 10 cells;
  - K prefers the nearer of the workbench and the fuel tank.

## How to work here

- **Branches and worktrees:**
  - Work on `next`. Push `next:main` only with the owner's OK; that push deploys.
  - Make a worktree with `git worktree add ../free-at-sea-<n> -b <n> next`, then `ln -s /Users/connorhood/free-at-sea-game/node_modules ../free-at-sea-<n>/node_modules`.
  - Never reinstall or delete node_modules: it is shared through that symlink.
  - Never use `git stash`.
- **Commits:** `git -c user.name="Social" -c user.email="SocialAcolyte420@gmail.com" commit`, with the message ending in the Co-Authored-By trailer.
- **Checks:**
  - `npx tsc --noEmit -p .`
  - `npx eslint src scripts`
  - `npx prettier --check src scripts tests`
  - `npx vitest run`
  - The full browser suite, about 25 min: `PLAY_PORT=<port> node scripts/play/run.mjs --build --retries 1`.
- **Preview:** `.claude/launch.json` → "free-at-sea-game" on port 5190. To emulate a touch phone held sideways, use a viewport narrower than 768, e.g. 740×360.
