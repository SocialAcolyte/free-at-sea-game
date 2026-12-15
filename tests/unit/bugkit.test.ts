import { describe, expect, it } from "vitest";
import { type Bug, BUG_FORMAT, overlapping, bugFile, bugId, bugText, CATEGORIES, frameStats, ordered, PROMPTS, readBugFile, shake, tally, titleOf } from "@/ui/bugkit";

const bug = (over: Partial<Bug> = {}): Bug => ({
	id: "20261211-120000-0001",
	at: 1,
	changed: 1,
	title: "Sea seams at the horizon",
	category: "visual",
	categories: ["visual", "perf"],
	answers: { "visual:0": "A bright line", "perf:0": "jitter" },
	severity: "minor",
	notes: "",
	extras: [{ label: "Frame 1 of 8", kind: "burst" }],
	trace: [],
	source: "player",
	count: 1,
	seen: false,
	context: { build: "dev", url: "", userAgent: "", viewport: { width: 1, height: 1, ratio: 1 }, input: "keys", screen: "play", clock: 3, where: "Blue Water", frames: frameStats([16, 17]), console: [], report: "" },
	...over,
});

describe("a bug report", () => {
	it("has prompts for every kind", () => {
		for (const kind of CATEGORIES) expect(PROMPTS[kind.id].length, kind.id).toBeGreaterThan(0);
	});

	it("tells a hitch from the frames' times", () => {
		const stats = frameStats([16, 16, 17, 400, 16]);
		expect(stats.hitches).toBe(1);
		expect(stats.worst).toBe(400);
		expect(frameStats([]).fps).toBe(0);
	});

	it("measures the eye's shake: none on a smooth glide, plenty when it jitters", () => {
		const glide = Array.from({ length: 30 }, (_, n) => ({ dt: 16, x: n * 0.1, y: 1, z: 0 }));
		const jitter = Array.from({ length: 30 }, (_, n) => ({ dt: 16, x: n * 0.1 + (n % 2) * 0.05, y: 1, z: 0 }));
		expect(shake(glide).worst).toBeLessThan(0.01);
		expect(shake(jitter).median).toBeGreaterThan(100);
	});

	it("files the worst first, counts by kind, and says itself as text with its answers", () => {
		const list = ordered([bug({ id: "a", severity: "polish", at: 3 }), bug({ id: "b", severity: "blocker", at: 1 }), bug({ id: "c", severity: "blocker", at: 2 })]);
		expect(list.map((one) => one.id)).toEqual(["c", "b", "a"]);
		expect(tally([bug(), bug({ source: "auto", severity: "major" })])).toMatchObject({ visual: 2, auto: 1, "severity:minor": 1, "severity:major": 1 });
		const text = bugText(bug());
		expect(text).toContain("[Visual · Minor] Sea seams at the horizon");
		expect(text).toContain("Also: Performance");
		expect(text).toContain("What looks wrong? A bright line");
	});

	it("round-trips through a .bug file, and refuses what is not one", () => {
		const file = bugFile([{ ...bug(), shot: "data:image/png;base64,AA==", shots: ["data:image/jpeg;base64,AA=="] }], "dev", new Date(0));
		const back = readBugFile(JSON.stringify(file));
		expect(back.format).toBe(BUG_FORMAT);
		expect(back.bugs[0]).toMatchObject({ title: "Sea seams at the horizon", categories: ["visual", "perf"], shots: ["data:image/jpeg;base64,AA=="] });
		// A kind it does not know is filed as unsorted.
		expect(readBugFile(JSON.stringify({ ...file, bugs: [{ ...file.bugs[0], category: "nonsense", categories: undefined }] })).bugs[0]?.category).toBe("unsorted");
		expect(() => readBugFile("{}")).toThrow(/Not a .bug file/);
	});

	it("names itself and an error briefly", () => {
		expect(bugId(Date.UTC(2026, 11, 11, 5, 6, 7), () => 0.5)).toBe("20261211-050607-7fff");
		expect(titleOf("TypeError: x is undefined\n    at foo (a.ts:1)")).toBe("TypeError: x is undefined");
		expect(titleOf("x".repeat(200)).length).toBe(90);
	});

	it("finds words over words on the screen, but not a word inside its own button", () => {
		const item = (text: string, x: number, y: number, w = 100, h = 20) => ({ what: text, text, x, y, w, h });
		const pairs = overlapping([item("Bag", 0, 0), item("Store", 40, 5), item("Close", 300, 0), item("Close", 300, 0, 120, 30), item("", 0, 0, 500, 500)]);
		expect(pairs.map(([a, b]) => `${a.text}/${b.text}`)).toEqual(["Bag/Store"]);
	});
});
