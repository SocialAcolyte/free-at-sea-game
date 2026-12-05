import { describe, expect, it } from "vitest";
import { createErrorLog, ERRORS_KEPT, faultOf, reportOf, trimmed } from "@/ui/report";
import { memoryStorage } from "./helpers";

const at = () => new Date("2026-12-05T10:00:00Z");

describe("the errors kept for a report", () => {
	it("keeps when, what, where and which build", () => {
		const log = createErrorLog(memoryStorage(), "1.0.0 abc1234 2026-12-05", at);
		log.add(new TypeError("cannot read deck"));
		const [fault] = log.list();
		expect(fault).toMatchObject({ time: "2026-12-05T10:00:00.000Z", message: "cannot read deck", build: "1.0.0 abc1234 2026-12-05" });
		expect(fault?.stack).toContain("TypeError");
	});
	it("keeps the newest twenty", () => {
		const log = createErrorLog(memoryStorage(), "b", at);
		for (let n = 0; n < 50; n++) log.add(new Error(`error ${n}`));
		expect(log.list()).toHaveLength(ERRORS_KEPT);
		expect(log.list()[0]?.message).toBe("error 30");
		expect(log.list().at(-1)?.message).toBe("error 49");
	});
	it("is still there after the tab reloads", () => {
		const store = memoryStorage();
		createErrorLog(store, "b", at).add(new Error("before the reload"));
		expect(
			createErrorLog(store, "b", at)
				.list()
				.map((f) => f.message),
		).toEqual(["before the reload"]);
	});
	it("takes whatever was thrown: a string, nothing, a rejection with no stack", () => {
		expect(faultOf("plain words", "b", at)).toMatchObject({ message: "plain words", stack: "" });
		expect(faultOf(undefined, "b", at).message).toBe("");
		expect(faultOf({ message: "x".repeat(900) }, "b", at).message).toHaveLength(500);
	});
	it("does without a store that is shut or holds nonsense", () => {
		const shut = {
			getItem: () => "{not json",
			setItem: () =>
				void (() => {
					throw new Error("shut");
				})(),
		};
		const log = createErrorLog(shut, "b", at);
		log.add(new Error("kept in memory"));
		expect(log.list()).toHaveLength(1);
		expect(createErrorLog(null, "b", at).list()).toEqual([]);
	});
});

describe("the report", () => {
	it("is JSON with the build, the browser, the mode, the errors and the game", () => {
		const log = createErrorLog(memoryStorage(), "1.0.0 abc1234 2026-12-05", at);
		log.add(new Error("a frame failed"));
		const report = JSON.parse(reportOf({ build: "1.0.0 abc1234 2026-12-05", userAgent: "Test/1", mode: "mayor medium", errors: log.list(), game: { day: 3, areas: Array.from({ length: 200 }, (_, i) => ({ i })) } })) as Record<string, unknown>;
		expect(report).toMatchObject({ build: "1.0.0 abc1234 2026-12-05", userAgent: "Test/1", mode: "mayor medium" });
		expect((report.errors as unknown[]).length).toBe(1);
		expect((report.game as { day: number }).day).toBe(3);
	});
	it("cuts the game's account down: long lists, long words, deep things", () => {
		const big = { list: Array.from({ length: 500 }, (_, n) => n), text: "y".repeat(1000), deep: { a: { b: { c: { d: { e: 1 } } } } }, n: 1.23456789, bad: Number.NaN };
		const cut = trimmed(big) as { list: unknown[]; text: string; deep: unknown; n: number; bad: string };
		expect(cut.list).toHaveLength(13);
		expect(cut.list.at(-1)).toBe("… 488 more");
		expect(cut.text.length).toBeLessThan(170);
		expect(JSON.stringify(cut.deep)).toBe('{"a":{"b":{"c":"{1}"}}}');
		expect(cut.n).toBe(1.235);
		expect(cut.bad).toBe("NaN");
		expect(JSON.stringify(trimmed({ areas: Array.from({ length: 5000 }, (_, i) => ({ i, around: [1, 2, 3], use: "house" })) })).length).toBeLessThan(2000);
	});
	it("says so when the game cannot give an account of itself", () => {
		const hostile = Object.defineProperty({}, "boom", {
			enumerable: true,
			get: () => {
				throw new Error("no");
			},
		});
		const report = JSON.parse(reportOf({ build: "b", userAgent: "u", mode: "m", errors: [], game: hostile })) as { game: string };
		expect(report.game).toContain("debug() failed");
	});
});
