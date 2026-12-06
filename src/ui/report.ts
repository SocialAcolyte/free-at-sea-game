/**
 * What went wrong, kept for a report: which build this is, the last few errors the page raised (with when, what and
 * where), and a report a player can copy and send: the build, the browser, how the game is being played, those
 * errors and a short form of the game's own account of itself.
 */

declare const __BUILD__: string | undefined;
/** This build: its version, the commit it was made from and the day it was made. */
export const BUILD = typeof __BUILD__ === "string" ? __BUILD__ : "dev";

const ERRORS_KEY = "free-at-sea:errors:1";
/** How many errors are kept: the newest. */
export const ERRORS_KEPT = 20;

export interface Fault {
	/** When, as the clock on the wall has it (ISO). */
	time: string;
	message: string;
	stack: string;
	build: string;
}

type Store = Pick<Storage, "getItem" | "setItem">;

/** Whatever it is, as words: a thing that is not words or a number is given as JSON. */
const text = (value: unknown, most: number) => {
	if (value === undefined || value === null) return "";
	if (typeof value === "string") return value.slice(0, most);
	if (value instanceof Error) return `${value.name}: ${value.message}`.slice(0, most);
	try {
		return JSON.stringify(value).slice(0, most);
	} catch {
		return "something that cannot be written down";
	}
};
/** An error, or whatever was thrown or rejected with, as a line and where it came from. */
export const faultOf = (thrown: unknown, build: string, now: () => Date = () => new Date()): Fault => {
	const error = thrown as { message?: unknown; stack?: unknown } | null;
	const message = error && typeof error === "object" && "message" in error ? text(error.message, 500) : text(thrown, 500);
	const stack = error && typeof error === "object" && typeof error.stack === "string" ? text(error.stack, 2000) : "";
	return { time: now().toISOString(), message, stack, build };
};

/** The errors of this visit, the newest last, kept through a reload of the tab. A store that cannot be read or written is done without. */
export const createErrorLog = (store: Store | null, build = BUILD, now: () => Date = () => new Date()) => {
	const read = (): Fault[] => {
		try {
			const kept = JSON.parse(store?.getItem(ERRORS_KEY) ?? "[]") as unknown;
			const fault = (f: unknown): f is Fault => !!f && typeof f === "object" && typeof (f as Fault).message === "string";
			return Array.isArray(kept) ? (kept as unknown[]).filter(fault).slice(-ERRORS_KEPT) : [];
		} catch {
			return [];
		}
	};
	let faults = read();
	return {
		add(thrown: unknown) {
			faults = [...faults, faultOf(thrown, build, now)].slice(-ERRORS_KEPT);
			try {
				store?.setItem(ERRORS_KEY, JSON.stringify(faults));
			} catch {}
		},
		list: () => [...faults],
	};
};

/**
 * A value cut down to what a report needs: lists to their first few, long words shortened, and nothing deeper than
 * a few levels. What is cut says so.
 */
export const trimmed = (value: unknown, depth = 4, most = 12): unknown => {
	if (value === null || typeof value === "boolean") return value;
	if (typeof value === "number") return Number.isFinite(value) ? Math.round(value * 1000) / 1000 : String(value);
	if (typeof value === "string") return value.length > 160 ? `${value.slice(0, 160)}…` : value;
	if (typeof value !== "object") return undefined;
	if (Array.isArray(value)) {
		if (depth <= 0) return `[${value.length}]`;
		const first = value.slice(0, most).map((v) => trimmed(v, depth - 1, most));
		return value.length > most ? [...first, `… ${value.length - most} more`] : first;
	}
	const entries = Object.entries(value);
	if (depth <= 0) return `{${entries.length}}`;
	return Object.fromEntries(entries.slice(0, 200).map(([key, v]) => [key, trimmed(v, depth - 1, most)]));
};

/** The report, as text to copy: JSON, a line a field. */
export const reportOf = ({ build = BUILD, userAgent, mode, errors, game }: { build?: string; userAgent: string; mode: string; errors: Fault[]; game: unknown }) => {
	let about: unknown;
	try {
		about = trimmed(game);
	} catch (error) {
		about = `debug() failed: ${text(error, 200)}`;
	}
	return JSON.stringify({ build, userAgent, mode, errors, game: about }, null, 1);
};

/** The page's own errors and rejected promises go in the log from here on. Returns the log. */
export const watchErrors = () => {
	let store: Storage | null = null;
	try {
		store = sessionStorage;
	} catch {}
	const log = createErrorLog(store);
	addEventListener("error", (event) => log.add(event.error ?? event.message));
	addEventListener("unhandledrejection", (event) => log.add(event.reason));
	return log;
};
