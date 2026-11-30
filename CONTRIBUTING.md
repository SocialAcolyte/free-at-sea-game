# Working on Free at Sea

## Before you hand anything in

```sh
npm run check
```

That is the type check, the linter, the format check, the unit tests, a production build and the browser suite, in
that order, stopping at the first that fails. The parts run on their own too:

| Command                     | What it does                                              | Takes         |
| --------------------------- | --------------------------------------------------------- | ------------- |
| `npm run typecheck`         | `tsc --noEmit` over `src/`, `tests/` and `vite.config.ts` | a few seconds |
| `npm run lint`              | ESLint with type information                              | ~10 s         |
| `npm run format:check`      | Prettier over the tooling, tests and docs (not `src/`)    | a second      |
| `npm test`                  | The unit tests (Vitest)                                   | ~3 s          |
| `npm run test:play`         | The browser suite: the game played in headless Chrome     | ~6 min        |
| `npm run test:play -- dive` | Only the scenarios with "dive" in their name              | seconds       |
| `npm run perf`              | The performance probe                                     | ~3 min        |

## Where a test goes

- **Arithmetic and data** (the economy, effect areas, routing, the helm, the story's tables, save migration): a unit
  test in `tests/unit/`, beside the others for that module. These modules draw nothing and keep no time, so a test
  hands them numbers and reads numbers back. `tests/unit/helpers.ts` has builders for a town and a row of decks.
- **Anything that needs the running game** (the menus, the tugs, swimming, a save and a reload): a scenario in
  `scripts/play/scenarios/`. A scenario is `{ name, about, run(ctx) }`; `ctx.open()` gives a page on the start
  screen, `game.begin({ play: "Mayor" })` founds a town through the menus, `game.g("d.credits")` asks the running
  game a question (`g` is the game, `d` its `debug()`), and `game.waitFor("d.orders.length === 0")` waits for
  something to be true. Wait for conditions, never for a number of seconds.

A test that shows a real bug in code you do not own is still worth writing: mark it `it.fails(...)` with a comment
that says what is wrong and where, and tell the owner. Remove the mark when it is fixed (Vitest fails an `it.fails`
that starts passing, so it cannot be forgotten).

## Test handles

The running game is `window.__game()`. Its `debug()` returns a plain object describing everything (see the README
for the fields), and its `test…` methods jump the game to a state that would take minutes to play to: `testOrder`,
`testBuildAt`, `testShift`, `testCredits`, `testRank`, `testSwim`, `testFind`, `testShark`, `testNight`, `testLevel`,
`testEnding` and the rest. They are part of the game's source on purpose. When you add a mechanic, add to `debug()`
what a test would need to see of it, and a `test…` handle if reaching it takes long.

## Style

Tabs, double quotes, semicolons, long lines (the Prettier settings are in `.prettierrc.json`: tabs, 260 columns).
`src/` is close to that style but is not machine-formatted, and is listed in `.prettierignore` so that
`npm run format` cannot reflow a file somebody else is in the middle of. `npm run format:check:src` shows how far
it has drifted. Comments say what a thing is for in the game's own terms; they do not narrate the code.

The linter reports likely mistakes in `src/` as warnings, so that a half-finished change does not stop
`npm run check`. `npm run lint:strict` fails on them; aim to leave it no worse than you found it.

## The lab

`src/lab/` is adapted from a friend's private project. Change it as little as possible, and do not publish it (or a
build that contains it) without their say-so.
