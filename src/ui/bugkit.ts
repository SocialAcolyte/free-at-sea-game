/**
 * What a bug report is, without the page (bugs.ts draws and stores them): the kinds a bug is sorted into, how bad it
 * is, the frame times that say a hitch, and the `.bug` file a hunt is exported as and read back from.
 */

/** The kinds of bug, each with the number key that picks it in the form and what belongs in it. */
export const CATEGORIES = [
	{ id: "visual", label: "Visual", hint: "Drawn wrong: holes, flicker, popping, seams, wrong colours or light" },
	{ id: "physics", label: "Physics", hint: "Collisions, falling through, stuck, launched, floating, sinking" },
	{ id: "character", label: "Character", hint: "The colonist, hands, body, faces, people and animals: how they look and move" },
	{ id: "controls", label: "Controls & camera", hint: "Keys, touch, the view clipping or swinging" },
	{ id: "ui", label: "UI & text", hint: "HUD, menus, cards, prompts: overlapping, cut off, wrong words" },
	{ id: "perf", label: "Performance", hint: "Lag, stutter, hitches, a low frame rate" },
	{ id: "audio", label: "Audio", hint: "Missing, stuck, too loud, wrong sound" },
	{ id: "gameplay", label: "Gameplay", hint: "Rules, progress, balance, something that should happen and does not" },
	{ id: "save", label: "Save & co-op", hint: "Saving, loading, old saves, playing together" },
	{ id: "error", label: "Error", hint: "Errors, crashes, freezes" },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]["id"] | "unsorted";

/** What the form asks under each kind ticked: the questions that make a bug of that kind fixable. */
export const PROMPTS: Record<CategoryId, readonly string[]> = {
	visual: ["What looks wrong?", "Which thing, and where on the screen?", "Does it change as the view moves, or with the hour or the weather?"],
	physics: ["What did you hit, stand on or go through?", "What happened instead of what you expected?", "How do you make it happen again?"],
	character: ["Who or what: the colonist, their hands, a villager, an animal?", "What is wrong: the look, a pose, how it moves, where it is?"],
	controls: ["Which keys, buttons or touches?", "What did the view or the colonist do?", "What should it have done?"],
	ui: ["Which panel, card, prompt or readout?", "What is wrong with it: cut off, overlapping, wrong words, stuck?"],
	perf: ["Is it a steady low frame rate, hitches, or jitter (things shaking from frame to frame)?", "Where and when: near land, in a boat, low over the water, at night?"],
	audio: ["Which sound?", "Missing, stuck, too loud, or the wrong one?"],
	gameplay: ["What did you expect to happen?", "What happened?", "The steps that lead to it"],
	save: ["Saving, loading, an old save, or playing together?", "What was lost or wrong afterwards?"],
	error: ["What were you doing when it came up?", "Did the game go on, freeze, or stop?"],
	unsorted: ["What did you see?", "What should it have been?"],
};
export const categoryOf = (id: string) => CATEGORIES.find((one) => one.id === id) ?? { id: "unsorted" as const, label: "Other", hint: "Anything else the player sees that is wrong, or caught in a hurry to sort later" };

/** How bad, worst first. */
export const SEVERITIES = [
	{ id: "blocker", label: "Blocker", hint: "Stops play or loses progress" },
	{ id: "major", label: "Major", hint: "Plainly broken, play goes on" },
	{ id: "minor", label: "Minor", hint: "Wrong, but easy to live with" },
	{ id: "polish", label: "Polish", hint: "Rough edge" },
] as const;
export type SeverityId = (typeof SEVERITIES)[number]["id"];

/** What was going on when a bug was caught: gathered by the page, kept with the report. */
export interface BugContext {
	build: string;
	url: string;
	userAgent: string;
	viewport: { width: number; height: number; ratio: number };
	input: string;
	screen: string;
	/** Seconds into the game, and a line on where and how: the sea, the craft, the hour, the weather. */
	clock: number | null;
	where: string;
	frames: FrameStats;
	/** The console's last errors and warnings, oldest first. */
	console: string[];
	/** The game's own report (ui/report.ts): build, errors and its whole account of itself, as JSON text. */
	report: string;
	/** What was on the page over the view: its words and where, and what looked wrong with them. */
	ui?: UiDigest;
	/** How the picture was taken: the tab itself, the 3D view with the page drawn over it, or the view alone. */
	capture?: "screen" | "page" | "view";
}

/** One thing of the page's own over the view: a readout, a button, a card, a prompt. */
export interface UiItem {
	/** Its tag and the names it goes by (classes, data attributes), its words, and where it is in CSS pixels. */
	what: string;
	text: string;
	x: number;
	y: number;
	w: number;
	h: number;
}
export interface UiDigest {
	items: UiItem[];
	/** What the pointer was over, and what had the keyboard. */
	pointer: string;
	focus: string;
	/** What looked wrong, found by looking: words cut off, words over words, things off the screen. */
	issues: string[];
}

/** The share of the smaller of two boxes that the two have in common. */
export const overlapOf = (a: Pick<UiItem, "x" | "y" | "w" | "h">, b: Pick<UiItem, "x" | "y" | "w" | "h">) => {
	const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
	const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
	if (w <= 0 || h <= 0) return 0;
	return (w * h) / Math.max(1, Math.min(a.w * a.h, b.w * b.h));
};
/** Words over words: each pair of items with text, neither inside the other, that share more than `most` of the smaller. */
export const overlapping = (items: readonly UiItem[], most = 0.3) => {
	const found: [UiItem, UiItem][] = [];
	const inside = (a: UiItem, b: UiItem) => a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.w <= b.x + b.w + 1 && a.y + a.h <= b.y + b.h + 1;
	for (let i = 0; i < items.length; i++)
		for (let j = i + 1; j < items.length; j++) {
			const [a, b] = [items[i]!, items[j]!];
			if (!a.text || !b.text || inside(a, b) || inside(b, a)) continue;
			if (overlapOf(a, b) > most) found.push([a, b]);
		}
	return found;
};

/** One frame of the trace kept for every report: what the frames and the view did, and what was held, just before. */
export interface Sample {
	/** ms since the page opened, and since the frame before. */
	t: number;
	dt: number;
	/** The eye: where, and which way (yaw and pitch, radians). */
	x: number;
	y: number;
	z: number;
	yaw: number;
	pitch: number;
	/** Keys held, and how far the pointer moved since the frame before. */
	keys: string;
	mx: number;
	my: number;
}

/** A picture besides the main one: a frame of the burst, or the scene from another view. */
export interface ExtraShot {
	label: string;
	kind: "burst" | "view";
}

export interface Bug {
	id: string;
	/** When it was caught (ms since 1970), and last changed. */
	at: number;
	changed: number;
	title: string;
	/** The kind it is filed under, and every kind ticked (the first is `category`), with the answers to their prompts. */
	category: CategoryId;
	categories: CategoryId[];
	answers: Record<string, string>;
	severity: SeverityId;
	notes: string;
	/** The other pictures, in order, kept beside the main one; and the frames before it was caught. */
	extras: ExtraShot[];
	trace: Sample[];
	/** Caught by the player, or by the watch (an error, a hitch, a broken view); and how many times the watch saw it. */
	source: "player" | "auto";
	count: number;
	/** Looked at in the list since it was caught. */
	seen: boolean;
	context: BugContext;
}

/** A report with its pictures, as kept in the browser. */
export type Kept = Bug & { shot: Blob | null; shots: (Blob | null)[] };

/**
 * How much the eye shook over a trace: the frame-to-frame change in its velocity, units a second each second, as
 * the median and the worst. A smooth glide has little; jitter has a lot even when the frame rate is fine.
 */
export const shake = (trace: readonly Pick<Sample, "dt" | "x" | "y" | "z">[]) => {
	const speeds: { vx: number; vy: number; vz: number; dt: number }[] = [];
	for (let n = 1; n < trace.length; n++) {
		const [a, b] = [trace[n - 1]!, trace[n]!];
		const dt = b.dt / 1000;
		if (dt > 0 && dt < 0.5) speeds.push({ vx: (b.x - a.x) / dt, vy: (b.y - a.y) / dt, vz: (b.z - a.z) / dt, dt });
	}
	const jolts: number[] = [];
	for (let n = 1; n < speeds.length; n++) {
		const [a, b] = [speeds[n - 1]!, speeds[n]!];
		jolts.push(Math.hypot(b.vx - a.vx, b.vy - a.vy, b.vz - a.vz) / b.dt);
	}
	if (!jolts.length) return { median: 0, worst: 0 };
	const sorted = [...jolts].sort((a, b) => a - b);
	const round = (v: number) => Math.round(v * 10) / 10;
	return { median: round(sorted[Math.floor(sorted.length / 2)]!), worst: round(sorted.at(-1)!) };
};

/** How the last few seconds of frames went, in ms. */
export interface FrameStats {
	fps: number;
	mean: number;
	p95: number;
	worst: number;
	hitches: number;
}

/** A frame this long, ms, is a hitch: it is felt as a stop, not a slow frame. */
export const HITCH_MS = 250;

/** The stats of frame times `dts` (ms). */
export const frameStats = (dts: readonly number[]): FrameStats => {
	if (!dts.length) return { fps: 0, mean: 0, p95: 0, worst: 0, hitches: 0 };
	const sorted = [...dts].sort((a, b) => a - b);
	const mean = dts.reduce((sum, dt) => sum + dt, 0) / dts.length;
	const round = (v: number) => Math.round(v * 10) / 10;
	return {
		fps: Math.round(1000 / mean),
		mean: round(mean),
		p95: round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0),
		worst: round(sorted.at(-1) ?? 0),
		hitches: dts.filter((dt) => dt >= HITCH_MS).length,
	};
};

/** A short title from an error's text: its first line, without the stack, cut to fit a card. */
export const titleOf = (text: string, most = 90) => {
	const line = (text.split("\n")[0] ?? "").replace(/\s+/g, " ").trim() || "Unknown error";
	return line.length > most ? `${line.slice(0, most - 1)}…` : line;
};

/** A new report's id: when, and a little chance, so two caught in the same ms differ. */
export const bugId = (at = Date.now(), random = Math.random) => `${new Date(at).toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15)}-${Math.floor(random() * 0xffff).toString(16).padStart(4, "0")}`;

/** How many there are of each kind and how bad, for the list's filters and the summary. */
export const tally = (bugs: readonly Pick<Bug, "category" | "severity" | "source">[]) => {
	const by: Record<string, number> = {};
	for (const bug of bugs) {
		by[bug.category] = (by[bug.category] ?? 0) + 1;
		by[`severity:${bug.severity}`] = (by[`severity:${bug.severity}`] ?? 0) + 1;
		if (bug.source === "auto") by.auto = (by.auto ?? 0) + 1;
	}
	return by;
};

/** Worst first, then the newest. */
export const ordered = <T extends Pick<Bug, "severity" | "at">>(bugs: readonly T[]) => {
	const rank = (id: string) => SEVERITIES.findIndex((one) => one.id === id);
	return [...bugs].sort((a, b) => rank(a.severity) - rank(b.severity) || b.at - a.at);
};

/** The `.bug` file: every report, its picture as a data URL. */
export const BUG_FORMAT = "free-at-sea/bug";
export interface BugFile {
	format: typeof BUG_FORMAT;
	version: 1;
	build: string;
	exported: string;
	bugs: Filed[];
}
/** A report as filed: its pictures as data URLs. */
export type Filed = Bug & { shot: string | null; shots: (string | null)[] };
export const bugFile = (bugs: readonly Filed[], build: string, now = new Date()): BugFile => ({ format: BUG_FORMAT, version: 1, build, exported: now.toISOString(), bugs: ordered(bugs) });

/** Reads a `.bug` file's text; throws, saying why, if it is not one. */
export const readBugFile = (text: string): BugFile => {
	const data = JSON.parse(text) as Partial<BugFile>;
	if (data.format !== BUG_FORMAT || !Array.isArray(data.bugs)) throw new Error("Not a .bug file");
	const kinds = new Set<string>([...CATEGORIES.map((one) => one.id), "unsorted"]);
	const bad = new Set<string>(SEVERITIES.map((one) => one.id));
	const bugs = data.bugs
		.filter((bug) => typeof bug?.id === "string" && typeof bug.title === "string")
		.map((bug) => {
			const category = kinds.has(bug.category) ? bug.category : "unsorted";
			const categories = (Array.isArray(bug.categories) ? bug.categories : [category]).filter((one) => kinds.has(one));
			const shots = Array.isArray(bug.shots) ? bug.shots : [];
			const extras = Array.isArray(bug.extras) ? bug.extras.slice(0, shots.length) : [];
			return { ...bug, category, categories: categories.length ? categories : [category], answers: bug.answers && typeof bug.answers === "object" ? bug.answers : {}, severity: bad.has(bug.severity) ? bug.severity : "minor", extras, shots: shots.slice(0, extras.length), trace: Array.isArray(bug.trace) ? bug.trace : [] };
		});
	return { format: BUG_FORMAT, version: 1, build: String(data.build ?? ""), exported: String(data.exported ?? ""), bugs };
};

/** A report as plain text, to paste into a message or an issue. */
export const bugText = (bug: Bug) =>
	[
		`[${categoryOf(bug.category).label} · ${SEVERITIES.find((one) => one.id === bug.severity)?.label ?? bug.severity}] ${bug.title}${bug.count > 1 ? ` (×${bug.count})` : ""}`,
		bug.categories.length > 1 ? `Also: ${bug.categories.slice(1).map((one) => categoryOf(one).label).join(", ")}` : "",
		bug.notes,
		...bug.categories.flatMap((kind) => (PROMPTS[kind] ?? []).map((ask, n) => [ask, bug.answers[`${kind}:${n}`]?.trim()] as const).filter(([, said]) => said).map(([ask, said]) => `${ask} ${said}`)),
		`Where: ${bug.context.where}`,
		`Frames: ${bug.context.frames.fps} fps, p95 ${bug.context.frames.p95} ms, worst ${bug.context.frames.worst} ms; the eye's shake ${shake(bug.trace).median} median, ${shake(bug.trace).worst} worst`,
		bug.extras.length ? `Pictures: the screen, ${bug.extras.map((one) => one.label).join(", ")}` : "",
		`Build ${bug.context.build} · ${bug.context.viewport.width}×${bug.context.viewport.height} · ${bug.context.input} · ${new Date(bug.at).toISOString()}`,
		...(bug.context.ui?.issues.length ? ["On the screen:", ...bug.context.ui.issues.slice(0, 8)] : []),
		...(bug.context.console.length ? ["Console:", ...bug.context.console.slice(-8)] : []),
	]
		.filter(Boolean)
		.join("\n");
