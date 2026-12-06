/**
 * Things the game will do later, counted on its own clock: the clock that stands still under the Menu and in a
 * hidden tab, and that a test can run on by hand. Nothing here knows the time of day: `after` is told what the clock
 * reads now, and `drain` is called with it once a frame.
 */
export interface Timers {
	/** Does `fn` once the clock has gone on by `seconds`. A `tag` lets it be asked after, and kept in a save. */
	after(now: number, seconds: number, fn: () => void, tag?: string): void;
	/** Runs everything that has come due, soonest first. What one of them sets going waits for the next call. */
	drain(now: number): void;
	/** Seconds until the soonest thing with this tag; null if there is none. */
	left(tag: string, now: number): number | null;
	/** Forgets everything waiting. */
	clear(): void;
	size(): number;
}

export const createTimers = (): Timers => {
	let waiting: { at: number; fn: () => void; tag?: string }[] = [];
	return {
		after(now, seconds, fn, tag) {
			waiting.push({ at: now + Math.max(0, seconds), fn, tag });
		},
		drain(now) {
			if (!waiting.some((one) => one.at <= now)) return;
			const due = waiting.filter((one) => one.at <= now).sort((a, b) => a.at - b.at);
			waiting = waiting.filter((one) => one.at > now);
			for (const one of due) one.fn();
		},
		left(tag, now) {
			const at = waiting.filter((one) => one.tag === tag).map((one) => one.at);
			return at.length ? Math.max(0, Math.min(...at) - now) : null;
		},
		clear() {
			waiting = [];
		},
		size: () => waiting.length,
	};
};

/**
 * The game's clock, from what the page's frames say the time is. It starts at `origin` on the game's first frame,
 * however long the page has been open; it moves only by the step each frame is given, so a stall or a tab back from
 * the background is left out; and `skip` runs it on by hand.
 */
export const createClock = (origin = 0) => {
	let skew = origin;
	let raw = 0;
	let last = -Infinity;
	return {
		/** The game's time for a frame the page calls `now`, moved on by `dt`. */
		at(now: number, dt: number) {
			if (last === -Infinity) skew -= now;
			else if (now - last > dt + 0.25) skew -= now - last - dt;
			last = now;
			raw = now;
			return now + skew;
		},
		/** Runs the clock on without a frame; returns the page's time to hand `at` next. */
		skip(seconds: number) {
			skew += seconds;
			return raw;
		},
	};
};

/** What is counted down between one visit and the next, as a save keeps it: seconds until each. */
export interface Due {
	shift: number;
	incident: number;
	disaster: number;
	/** A tidal wave on its way: seconds until it reaches the decks. */
	wave?: number;
}

/** A save's countdowns, made safe: a number that is missing, not a number or out of range takes its fresh value. */
export const dueFrom = (kept: Partial<Due> | undefined, fresh: Due, most = 3600): Due => {
	const ok = (v: unknown, otherwise: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= most ? v : otherwise);
	const wave = kept?.wave;
	return {
		shift: Math.min(ok(kept?.shift, fresh.shift), fresh.shift),
		incident: ok(kept?.incident, fresh.incident),
		disaster: ok(kept?.disaster, fresh.disaster),
		...(typeof wave === "number" && Number.isFinite(wave) && wave >= 0 && wave <= 60 ? { wave } : {}),
	};
};
