import { afterEach, describe, expect, it, vi } from "vitest";
import { everyNth, onFrame } from "@/lab/lib/motion";

/** A display: `run(seconds)` hands out its frames, one every 1000 / hz milliseconds, to whatever asked for one. */
const display = (hz: number, { reduce = false } = {}) => {
	let asked: ((ms: number) => void) | null = null;
	let ms = 0;
	const doc = { hidden: false, addEventListener: () => {}, removeEventListener: () => {} };
	vi.stubGlobal("requestAnimationFrame", (fn: (ms: number) => void) => {
		asked = fn;
		return 1;
	});
	vi.stubGlobal("cancelAnimationFrame", () => {
		asked = null;
	});
	vi.stubGlobal("document", doc);
	vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce && query.includes("reduce") }));
	vi.stubGlobal(
		"IntersectionObserver",
		class {
			constructor(private seen: (entries: { isIntersecting: boolean }[]) => void) {}
			observe() {
				this.seen([{ isIntersecting: true }]);
			}
			disconnect() {}
		},
	);
	return {
		doc,
		waiting: () => asked !== null,
		run(seconds: number) {
			const frames = Math.round(seconds * hz);
			for (let n = 0; n < frames; n++) {
				ms += 1000 / hz;
				const fn = asked;
				asked = null;
				fn?.(ms);
			}
		},
	};
};

afterEach(() => vi.unstubAllGlobals());

describe("the frame loop", () => {
	it.each([60, 75, 90, 120, 144, 165, 240])("draws at least 58 frames a second on a %i Hz display, evenly spaced", (hz) => {
		const screen = display(hz);
		const at: number[] = [];
		onFrame({} as Element, (time) => at.push(time));
		// A second for it to learn the display, then a second counted.
		screen.run(1);
		const from = at.length;
		screen.run(1);
		const counted = at.slice(from);
		expect(counted.length).toBeGreaterThanOrEqual(58);
		expect(counted.length).toBeLessThanOrEqual(hz < 120 ? hz + 1 : 91);
		const gaps = counted.slice(1).map((t, n) => t - counted[n]!);
		expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.001);
	});

	it("hands each frame the time since the last one drawn", () => {
		const screen = display(144);
		const steps: number[] = [];
		onFrame({} as Element, (_time, dt) => steps.push(dt));
		screen.run(2);
		expect(steps.at(-1)).toBeCloseTo(2 / 144, 4);
	});

	it("runs on under reduced motion: the clock is not the motion", () => {
		const screen = display(60, { reduce: true });
		let ticks = 0;
		onFrame({} as Element, () => ticks++);
		screen.run(1);
		expect(ticks).toBeGreaterThanOrEqual(58);
		expect(screen.waiting()).toBe(true);
	});

	it("stops asking for frames while the tab is hidden, and starts again on redraw", () => {
		const screen = display(60);
		let ticks = 0;
		const loop = onFrame({} as Element, () => ticks++);
		screen.run(0.5);
		screen.doc.hidden = true;
		screen.run(0.5);
		const hidden = ticks;
		expect(screen.waiting()).toBe(false);
		screen.doc.hidden = false;
		loop.redraw();
		screen.run(0.5);
		expect(ticks).toBeGreaterThan(hidden + 20);
	});

	it("keeps going when a frame throws, and says how many in a row have", () => {
		const screen = display(60);
		let ticks = 0;
		const runs: number[] = [];
		onFrame(
			{} as Element,
			() => {
				ticks++;
				if (ticks > 10 && ticks <= 15) throw new Error("a frame went wrong");
			},
			{ onError: (_error, run) => runs.push(run) },
		);
		screen.run(1);
		expect(runs).toEqual([1, 2, 3, 4, 5]);
		expect(ticks).toBeGreaterThanOrEqual(58);
		expect(screen.waiting()).toBe(true);
	});

	it("stops for good when told to", () => {
		const screen = display(60);
		let ticks = 0;
		const loop = onFrame({} as Element, () => ticks++);
		screen.run(0.2);
		loop.stop();
		const was = ticks;
		screen.run(0.5);
		expect(ticks).toBe(was);
	});
});

describe("which frames are drawn", () => {
	it("takes every frame of a display at or under the rate asked for", () => {
		const due = everyNth(60);
		let drawn = 0;
		for (let n = 1; n <= 300; n++) if (due(n * (1000 / 50))) drawn++;
		expect(drawn).toBe(300);
	});
	it("is not thrown by one long stall", () => {
		const due = everyNth(60);
		let ms = 0;
		for (let n = 0; n < 200; n++) due((ms += 1000 / 144));
		ms += 3000;
		due(ms);
		let drawn = 0;
		for (let n = 0; n < 144; n++) if (due((ms += 1000 / 144))) drawn++;
		expect(drawn).toBeGreaterThanOrEqual(58);
	});
});
