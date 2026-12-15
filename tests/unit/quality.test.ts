import { describe, expect, it } from "vitest";
import { createGovernor, heft, ladder, type Rung } from "@/lab/tessellate/scene";

const FINEST = { ao: 2, air: 12, shadow: 2048, every: 1 };
const PHONE = { ao: 0, air: 0, shadow: 1024, every: 3 };

type Governor = ReturnType<typeof createGovernor>;
type By = number | ((governor: Governor) => number);
/**
 * Frames `gap` milliseconds apart for `seconds`, the GPU taking `gpu` of each (0: the browser does not say), the main
 * thread `cpu`; each may follow where the governor has the drawing. Returns the rungs it moved to.
 */
const run = (governor: Governor, clock: { now: number }, seconds: number, { gap = 1000 / 60, gpu = 0, cpu = 2 }: { gap?: By; gpu?: By; cpu?: number } = {}) => {
	const moves: number[] = [];
	const of = (by: By) => (typeof by === "number" ? by : by(governor));
	for (let t = 0; t < seconds * 1000;) {
		const between = of(gap);
		t += between;
		clock.now += between;
		const took = of(gpu);
		if (took) governor.gpu(took);
		const next = governor.tick(clock.now, cpu);
		if (next >= 0) moves.push(next);
	}
	return moves;
};
/** A GPU that takes `ms` over the finest rung, and less in proportion as less is drawn. */
const scaled = (ms: number) => (governor: Governor) => (ms * heft(governor.rung)) / heft(governor.ladder[0] as Rung);

describe("the drawing's ladder of quality", () => {
	it("goes down from the finest a step at a time, each rung cheaper than the one above and none finer", () => {
		const rungs = ladder(1.75, FINEST);
		expect(rungs[0]).toEqual({ ratio: 1.75, ...FINEST });
		for (let n = 1; n < rungs.length; n++) {
			const [above, here] = [rungs[n - 1] as Rung, rungs[n] as Rung];
			expect(heft(here)).toBeLessThan(heft(above));
			expect(here.ratio).toBeLessThanOrEqual(above.ratio);
			expect(here.air).toBeLessThanOrEqual(above.air);
			expect(here.shadow).toBeLessThanOrEqual(above.shadow);
			expect(here.ao).toBeLessThanOrEqual(above.ao);
			expect(here.every).toBeGreaterThanOrEqual(above.every);
		}
		// It ends as coarse as the old governor went, the shading off and the air thin but still there (no haze snapped off).
		expect(rungs.at(-1)).toEqual({ ratio: 0.6, ao: 0, air: 4, shadow: 1024, every: 2 });
	});

	it("spends detail before pixels at one to the point, and pixels before detail on a dense screen", () => {
		const one = ladder(1, FINEST);
		expect(one.slice(0, 4).every((rung) => rung.ratio === 1)).toBe(true);
		const dense = ladder(2, FINEST);
		expect(dense.slice(0, 3).map((rung) => rung.ratio)).toEqual([2, 1.75, 1.5]);
		expect(dense.slice(0, 3).every((rung) => rung.ao === 2 && rung.air === 12)).toBe(true);
	});

	it("has no shading or air on a phone, only pixels and the sun's map", () => {
		const rungs = ladder(2, PHONE);
		expect(rungs.every((rung) => rung.ao === 0 && rung.air === 0 && rung.every === 3)).toBe(true);
		expect(rungs.map((rung) => rung.ratio)).toEqual([2, 1.75, 1.5, 1.25, 1.25, 1, 0.85, 0.7, 0.6]);
		expect(rungs.at(-1)?.shadow).toBe(512);
	});
});

describe("the governor", () => {
	it("steps down when the GPU stays over the frame's time, and not for a moment's spike", () => {
		const clock = { now: 0 };
		const governor = createGovernor(ladder(1.75, FINEST), 0);
		// Comfortably inside a 60 Hz frame: nothing moves.
		expect(run(governor, clock, 10, { gpu: 9 })).toEqual([]);
		// Half a second over: still nothing.
		expect(run(governor, clock, 0.5, { gpu: 22 })).toEqual([]);
		expect(run(governor, clock, 3, { gpu: 9 })).toEqual([]);
		// Held over: down, a rung at a time, never faster than the rings of readings are refilled.
		const moves = run(governor, clock, 4, { gpu: 18 });
		expect(moves[0]).toBe(1);
		expect(moves.length).toBeLessThanOrEqual(2);
	});

	it("jumps a few rungs at once when far behind, and never off the bottom", () => {
		const clock = { now: 0 };
		const rungs = ladder(1.75, FINEST);
		const governor = createGovernor(rungs, 0);
		const moves = run(governor, clock, 4, { gpu: scaled(40), gap: 40 });
		expect(moves[0]).toBeGreaterThan(1);
		expect(moves[0]).toBeLessThanOrEqual(3);
		const crawl = scaled(400);
		run(governor, clock, 120, { gpu: crawl, gap: (governor) => Math.min(200, crawl(governor)) });
		expect(governor.at).toBe(rungs.length - 1);
	});

	it("steps back up once there has been room for a while, and only to a rung that would still fit", () => {
		const clock = { now: 0 };
		const rungs = ladder(1.75, FINEST);
		const governor = createGovernor(rungs, 6);
		expect(run(governor, clock, 3, { gpu: 4 })).toEqual([]);
		expect(run(governor, clock, 4, { gpu: 4 })).toEqual([5]);
		// With the GPU at 11.5 ms, the rung above (the air twice as fine) would come to more than seven tenths of the frame: it stays.
		const tight = createGovernor(rungs, 2);
		expect(run(tight, { now: 0 }, 30, { gpu: 11.5 })).toEqual([]);
	});

	it("does not go straight back to a rung it has just had to leave (hysteresis), and waits longer each time", () => {
		const clock = { now: 0 };
		const governor = createGovernor(ladder(1.75, FINEST), 3);
		// Rung 2 turns out to be too much (the estimate of it was wrong): 17 ms there, 4 below it.
		const gpu = (governor: Governor) => (governor.at <= 2 ? 17 : 4);
		expect(run(governor, clock, 7, { gpu })).toEqual([2]);
		// Down again within moments of the raise; rung 2 is then left alone for minutes, however much room there is below it.
		expect(run(governor, clock, 3, { gpu })).toEqual([3]);
		expect(run(governor, clock, 120, { gpu })).toEqual([]);
		expect(run(governor, clock, 200, { gpu })[0]).toBe(2);
	});

	it("leaves the pixels alone when the frames are held up by the main thread, not the GPU", () => {
		const governor = createGovernor(ladder(1.75, FINEST), 0);
		expect(run(governor, { now: 0 }, 20, { gap: 40, cpu: 30 })).toEqual([]);
	});

	it("holds a 60 Hz frame as its budget on a faster screen: 80 frames a second is not lag", () => {
		const governor = createGovernor(ladder(1.75, FINEST), 0);
		expect(run(governor, { now: 0 }, 20, { gap: 12.5, gpu: 11 })).toEqual([]);
	});

	it("without the GPU's own time, goes by how late the frames are", () => {
		const governor = createGovernor(ladder(1.75, FINEST), 0);
		expect(run(governor, { now: 0 }, 4, { gap: 33 })[0]).toBe(1);
	});

	it("gives the detail back if fewer pixels bring the frames no sooner (a browser holding to thirty a second)", () => {
		const clock = { now: 0 };
		const governor = createGovernor(ladder(1.75, FINEST), 0);
		const moves = run(governor, clock, 20, { gap: 33.4 });
		expect(moves.slice(0, 2)).toEqual([1, 2]);
		expect(moves.at(-1)).toBe(0);
		// And it is left there, unbothered, for minutes.
		expect(run(governor, clock, 60, { gap: 33.4 })).toEqual([]);
	});
});
