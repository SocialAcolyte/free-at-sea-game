import { describe, expect, it } from "vitest";
import { createClock, createTimers, dueFrom } from "@/game/timers";

describe("the game's clock", () => {
	it("starts at nought on its first frame, however long the page has been open", () => {
		const clock = createClock();
		// Ten minutes on the start screen.
		expect(clock.at(600, 1 / 60)).toBe(0);
		expect(clock.at(600 + 1 / 60, 1 / 60)).toBeCloseTo(1 / 60, 6);
	});
	it("can open at a time of its own choosing, the same for every game", () => {
		expect(createClock(10).at(600, 1 / 60)).toBe(10);
		expect(createClock(10).at(3, 1 / 60)).toBe(10);
		const run = createClock(10);
		expect(run.at(run.skip(2), 2)).toBe(12);
	});
	it("leaves out a stall, and a tab that was away", () => {
		const clock = createClock();
		clock.at(5, 0.016);
		clock.at(5.016, 0.016);
		// A minute in the background: the frame after it is one step on.
		expect(clock.at(65.016, 0.05)).toBeCloseTo(0.066, 3);
	});
	it("is run on by hand for a test", () => {
		const clock = createClock();
		expect(clock.at(clock.skip(2), 2)).toBe(2);
		expect(clock.at(clock.skip(0.5), 0.5)).toBeCloseTo(2.5, 6);
	});
	it("pays a shift every five seconds whatever the frame rate, when each is counted from when it was due", () => {
		const SHIFT = 5;
		for (const fps of [24, 37.5, 48, 60, 144]) {
			const clock = createClock();
			let last = 0;
			let paid = 0;
			for (let n = 0; n <= Math.round(600 * fps); n++) {
				const now = clock.at(900 + n / fps, 1 / fps);
				if (now - last >= SHIFT) {
					last += SHIFT;
					paid++;
				}
			}
			expect(paid).toBe(120);
		}
	});
});

describe("what is done later", () => {
	it("is done when the game's clock gets there, soonest first, and once", () => {
		const timers = createTimers();
		const done: string[] = [];
		timers.after(0, 16, () => done.push("wave"), "wave");
		timers.after(0, 5, () => done.push("visitor"));
		timers.drain(4.9);
		expect(done).toEqual([]);
		expect(timers.left("wave", 4.9)).toBeCloseTo(11.1, 6);
		timers.drain(20);
		expect(done).toEqual(["visitor", "wave"]);
		timers.drain(40);
		expect(done).toEqual(["visitor", "wave"]);
		expect(timers.left("wave", 40)).toBeNull();
	});
	it("waits while the clock stands still: nothing lands under the Menu", () => {
		const timers = createTimers();
		let landed = false;
		timers.after(10, 16, () => (landed = true));
		// A minute of frames with the game's clock held.
		for (let n = 0; n < 3600; n++) timers.drain(10);
		expect(landed).toBe(false);
		timers.drain(26);
		expect(landed).toBe(true);
	});
	it("lets what is done set something else going, for the next frame", () => {
		const timers = createTimers();
		const done: string[] = [];
		timers.after(0, 1, () => {
			done.push("came");
			timers.after(1, 0, () => done.push("stayed"));
		});
		timers.drain(1);
		expect(done).toEqual(["came"]);
		timers.drain(1);
		expect(done).toEqual(["came", "stayed"]);
	});
	it("forgets everything when the base is put away", () => {
		const timers = createTimers();
		let done = false;
		timers.after(0, 1, () => (done = true));
		timers.clear();
		timers.drain(10);
		expect(done).toBe(false);
		expect(timers.size()).toBe(0);
	});
});

describe("a save's countdowns", () => {
	const fresh = { shift: 5, incident: 90, disaster: 200 };
	it("are taken up where they were left", () => {
		expect(dueFrom({ shift: 1.5, incident: 12, disaster: 77, wave: 9 }, fresh)).toEqual({ shift: 1.5, incident: 12, disaster: 77, wave: 9 });
	});
	it("start fresh for a save without them, or with nonsense in them", () => {
		expect(dueFrom(undefined, fresh)).toEqual(fresh);
		expect(dueFrom({ shift: Number.NaN, incident: -4, disaster: 1e9, wave: 500 } as never, fresh)).toEqual(fresh);
		expect(dueFrom({ shift: 60 }, fresh).shift).toBe(5);
	});
});
