import { describe, expect, it } from "vitest";
import { callingOf, face, type Mood, nameOf, scribble, TRADES } from "@/game/faces";
import { PARTS } from "@/game/blocks";
import { KIT_TO_COME } from "@/game/machines";
import { isMachine } from "@/game/tiers";

const MOODS: Mood[] = ["happy", "fine", "sad"];

describe("a face", () => {
	it("is the same person every time, and shows the mood asked for", () => {
		for (const id of [1, 7001, 9001, 123456]) {
			const drawn = MOODS.map((mood) => face(id, mood));
			expect(new Set(drawn).size).toBe(3);
			for (const mood of MOODS) expect(face(id, mood)).toBe(drawn[MOODS.indexOf(mood)]);
		}
	});

	it("is one whole drawing with nothing missing from it", () => {
		for (let id = 0; id < 300; id++) {
			for (const mood of MOODS) {
				const svg = face(id, mood);
				expect(svg.startsWith("<svg")).toBe(true);
				expect(svg.endsWith("</svg>")).toBe(true);
				expect(svg).not.toMatch(/undefined|NaN/);
			}
		}
	});

	it("cries only when sad", () => {
		expect(face(5, "sad")).toContain("#8fd3ff");
		expect(face(5, "happy")).not.toContain("#8fd3ff");
	});
});

describe("a name and a calling", () => {
	it("are the same for the same person every time", () => {
		for (let id = 0; id < 500; id++) {
			expect(nameOf(id)).toBe(nameOf(id));
			expect(nameOf(id)).toMatch(/^\S+ \S+$/);
			expect(callingOf(id)).toBe(callingOf(id));
			expect(callingOf(id).length).toBeGreaterThan(0);
		}
	});

	it("vary from one household to the next", () => {
		const names = new Set(Array.from({ length: 400 }, (_, id) => nameOf(id)));
		expect(names.size).toBeGreaterThan(100);
		const callings = new Set(Array.from({ length: 400 }, (_, id) => callingOf(id)));
		expect(callings.size).toBeGreaterThanOrEqual(8);
	});

	it("name trades only for machines the kit has or will have", () => {
		const ids = new Set<string>([...PARTS.map((p) => p.id), ...KIT_TO_COME.map((p) => p.id)]);
		for (const id of Object.keys(TRADES)) {
			expect(ids.has(id), id).toBe(true);
			expect(isMachine(id) || id === "cleat", id).toBe(true);
		}
	});
});

describe("a scribble", () => {
	it("is a drawing of about as many words as asked for", () => {
		const svg = scribble(5);
		expect(svg.startsWith("<svg")).toBe(true);
		expect((svg.match(/M/g) ?? []).length).toBe(5);
		expect(scribble(0)).toContain('d=""');
		expect(scribble(40)).not.toMatch(/NaN|undefined/);
	});
});
