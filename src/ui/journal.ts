/**
 * The journal: what has been found and read, to read again, listed by where it was found with a count for each
 * place and a line of where to look for the rest; and what the run is remembered for. The titles down one side, the
 * one picked written out beside them.
 */
import { $, app, audio, esc } from "./app";
import { journalOf } from "./fake";
import { journalList } from "./journalList";
import { onSheet, toggleSheet } from "./sheets";

const list = $("[data-journal-list]");
const page = $("[data-journal-page]");
let chosen = "";

const paint = () => {
	const journal = journalOf(app.game);
	if (!journal) return;
	if (!journal.found.some((each) => each.id === chosen)) chosen = journal.found[journal.found.length - 1]?.id ?? "";
	$("[data-journal-count]").textContent = `${journal.found.length} of ${journal.total} found`;
	const kept = document.activeElement instanceof HTMLElement && list.contains(document.activeElement) ? document.activeElement.dataset.entry : null;
	// Place by place and habitat by habitat: its count, what is in from it, and one line of where to look for the rest.
	list.innerHTML = `${journalList(journal)
		.map(
			(head) =>
				`<h3 data-journal-group="${esc(head.id)}">${esc(head.label)} <i>${esc(head.count)}</i></h3>${head.entries.map((each) => `<button type="button" data-entry="${esc(each.id)}" aria-pressed="${each.id === chosen}"><b>${esc(each.title)}</b><small>${esc(each.where)}</small></button>`).join("")}${head.more ? `<small data-journal-more>${esc(head.more)}</small>` : ""}`,
		)
		.join("")}${journal.ending?.length ? `<h3>To be found</h3>${journal.ending.map((line) => `<small>${esc(line)}</small>`).join("")}` : ""}${journal.remembered.length ? `<h3>Remembered</h3>${journal.remembered.map((line) => `<small>${esc(line)}</small>`).join("")}` : ""}`;
	if (kept) list.querySelector<HTMLElement>(`[data-entry="${CSS.escape(kept)}"]`)?.focus();
	const entry = journal.found.find((each) => each.id === chosen);
	// A mission's entry is several paragraphs: what was asked, each step and how far along it is, what it pays. One in hand can be tracked from here.
	const mission = entry?.id.startsWith("mission:") ? entry.id.slice(8) : null;
	const inHand = mission !== null && (journal.missions?.active.includes(mission) ?? false);
	const tracked = inHand && journal.missions?.tracked === mission;
	page.innerHTML = entry
		? `<h3>${esc(entry.title)}</h3><small>${esc(entry.where)}</small>${entry.text
				.split("\n\n")
				.map((part) => `<p>${esc(part).replace(/\n/g, "<br>")}</p>`)
				.join("")}${inHand ? `<button type="button" data-track="${esc(mission)}" aria-pressed="${tracked}">${tracked ? "Tracked · Steer for it" : "Track and steer for it"}</button>` : ""}`
		: "";
};
page.addEventListener("click", (event) => {
	const button = (event.target as Element).closest<HTMLButtonElement>("[data-track]");
	if (!button) return;
	app.game?.missions.track(button.dataset.track ?? null, true);
	audio.ui();
	paint();
});

list.addEventListener("click", (event) => {
	const button = (event.target as Element).closest<HTMLButtonElement>("[data-entry]");
	if (!button) return;
	chosen = button.dataset.entry ?? "";
	audio.ui();
	paint();
});
// Up and down walk the titles.
list.addEventListener("keydown", (event) => {
	const rows = [...list.querySelectorAll<HTMLButtonElement>("[data-entry]")];
	const to = rows[rows.indexOf(document.activeElement as HTMLButtonElement) + (event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : NaN)];
	if (!to) return;
	event.preventDefault();
	event.stopPropagation();
	to.focus();
	to.click();
});

onSheet("journal", (open) => {
	if (open) paint();
});

export const toggleJournal = () => {
	if (!journalOf(app.game)) return;
	toggleSheet("journal");
	audio.ui();
};
$("[data-journal-open]").addEventListener("click", toggleJournal);
