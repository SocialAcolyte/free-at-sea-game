/**
 * The Menu's code line (game/cheats.ts): a code typed and Enter does it at once. The line under it says what it did,
 * and, once any has been, that codes have been used in this world. `~` at play opens the Menu with the line ready.
 */
import { $, app } from "./app";
import { sheet, sheetOpen } from "./sheets";

const field = $<HTMLInputElement>("[data-code]");
const said = $("[data-code-said]");

/** What the line under the field says when nothing has just been typed. */
const resting = () => (app.game?.cheated() ? "Codes have been used in this world" : "");

// The field has the keys while it has the keyboard: none of them walks, builds or shuts the Menu, but Escape.
for (const kind of ["keydown", "keyup"] as const)
	field.addEventListener(kind, (event) => {
		if (event.key !== "Escape") event.stopPropagation();
		if (kind !== "keydown" || event.key !== "Enter") return;
		event.preventDefault();
		const typed = field.value.trim();
		if (!typed || !app.game) return;
		const done = app.game.cheat(typed);
		said.textContent = done ? `${done} · this world is marked as one codes were used in` : "No such code";
		said.toggleAttribute("data-bad", !done);
		field.value = "";
	});
field.addEventListener("focus", () => {
	if (!said.textContent) said.textContent = resting();
});
field.addEventListener("blur", () => {
	said.textContent = resting();
	said.removeAttribute("data-bad");
});

/** `~` at play: the Menu, with the code line taking the keys. */
export const openCodes = () => {
	if (sheetOpen() !== "pause") sheet("pause");
	said.textContent = resting();
	field.focus({ preventScroll: true });
};
