/**
 * What the journal's list says: what has been found, place by place and habitat by habitat, each with its own count,
 * and for what has not been found one plain line of where to look. A thing not yet found is never named.
 *
 * Pure, so the words can be tested (`tests/unit/journal.test.ts`).
 */
import type { Journal } from "./fake";

export interface JournalHead {
	id: string;
	label: string;
	/** "2 of 19". */
	count: string;
	entries: { id: string; title: string; where: string }[];
	/** Where to look for the rest, or "" when all of it is in. */
	more: string;
}

export const journalList = (journal: Journal): JournalHead[] => {
	const groups = journal.groups;
	// A game that does not say where things are found has them in one list, as it always had.
	if (!groups?.length) return [{ id: "found", label: "Found", count: `${journal.found.length} of ${journal.total}`, entries: journal.found, more: journal.found.length ? "" : "Nothing found yet" }];
	const placed = new Set(groups.flatMap((group) => group.found));
	const loose = journal.found.filter((each) => !placed.has(each.id));
	return [
		...groups.map((group) => {
			const entries = journal.found.filter((each) => group.found.includes(each.id));
			const left = group.of - entries.length;
			return { id: group.id, label: group.label, count: `${entries.length} of ${group.of}`, entries, more: left > 0 ? `${left} more · ${group.look}` : "" };
		}),
		...(loose.length ? [{ id: "found", label: "Found", count: String(loose.length), entries: loose, more: "" }] : []),
	];
};
