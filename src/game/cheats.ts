/**
 * Codes, typed into the Menu's code line: every plan learned, a seaplane to fly anywhere in, the hour and the
 * weather set by hand, the body made whole. A world a code has been used in is marked so in its save, for good, as
 * games do, and says so on the start screen and in the Menu.
 *
 * `cheatOf` reads what was typed; game.ts `cheat` does it. Plain arithmetic, tested in tests/unit/cheats.test.ts.
 */
import { DAWN, DUSK, NIGHT } from "./world";

export type CheatId = "tech" | "fly" | "time" | "weather" | "mend" | "list";
export type Cheat = { id: CheatId; code: string; arg?: number | string };

/** The hours a code can put the day at, as a share of the day (world.ts: dusk at 0.6, night at 0.72, dawn at 0.93). */
export const HOURS = { DAWN: DAWN + 0.02, NOON: 0.3, DUSK: DUSK + 0.02, MIDNIGHT: (NIGHT + DAWN) / 2 } as const;
/** The weathers a code can hold, and the code that lets the weather go its own way again. */
export const SKIES = { FAIRWEATHER: "Clear", BREEZE: "Windy", GALE: "Storm", LETITBLOW: null } as const;

/** Every code, with what it does: for the Menu's list (the code `CODES` shows them). */
export const CHEATS: readonly { code: string; id: CheatId; says: string; arg?: number | string | null }[] = [
	{ code: "LEARNED", id: "tech", says: "Every plan learned and every piece of research done" },
	{ code: "ALBATROSS", id: "fly", says: "A seaplane, fuelled, with you at the controls: fly anywhere" },
	...Object.entries(HOURS).map(([code, at]) => ({ code, id: "time" as const, arg: at, says: `The hour put at ${code.toLowerCase()}` })),
	...Object.entries(SKIES).map(([code, sky]) => ({ code, id: "weather" as const, arg: sky, says: sky ? `${sky} weather held` : "The weather let go its own way" })),
	{ code: "MENDED", id: "mend", says: "Lives, breath and hunger made whole" },
	{ code: "CODES", id: "list", says: "This list" },
];

/** What was typed, as a code: case, spaces and punctuation do not matter. Null for anything that is not one. */
export const cheatOf = (typed: string): Cheat | null => {
	const code = typed.toUpperCase().replace(/[^A-Z]/g, "");
	const found = CHEATS.find((one) => one.code === code);
	if (!found) return null;
	return found.arg === undefined ? { id: found.id, code } : { id: found.id, code, arg: found.arg ?? "" };
};
/** Whether using a code marks the world as one cheated in: anything but the list of them. */
export const marks = (cheat: Cheat) => cheat.id !== "list";
