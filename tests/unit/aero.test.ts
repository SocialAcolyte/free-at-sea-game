import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { bankOf, climbLimit, createRun, fly, GLIDE, landing, levelAt, LIMITS, mush, pointing, STALL, TOUCH, TRIM, trimFor } from "@/game/aero";

const run = (att: THREE.Quaternion, seconds: number, pitch: number, roll: number, share = 1.5, free = true) => {
	let last = { heading: 0, climb: 0, bank: 0, gained: 0 };
	for (let t = 0; t < seconds; t += 1 / 60) last = fly(att, pitch, roll, share, 1 / 60, undefined, free);
	return last;
};

describe("flying for fun", () => {
	it("flies level along her heading when left alone", () => {
		const att = levelAt(0.7);
		const after = run(att, 3, 0, 0);
		expect(after.heading).toBeCloseTo(0.7, 3);
		expect(after.climb).toBeCloseTo(0, 3);
		expect(after.bank).toBeCloseTo(0, 3);
	});

	it("loops right round with the stick held back, and comes out the way she went in", () => {
		const att = levelAt(0);
		let topped = false;
		for (let t = 0; t < (2 * Math.PI) / 1.5; t += 1 / 60) {
			fly(att, 1, 0, 1.5, 1 / 60, undefined, true);
			// Over the top she is on her back, flying the other way.
			if (Math.abs(bankOf(att)) > 2.5 && Math.abs(Math.abs(pointing(att).heading) - Math.PI) < 0.3) topped = true;
		}
		expect(topped).toBe(true);
		const out = pointing(att);
		expect(Math.cos(out.heading)).toBeGreaterThan(0.95);
		expect(Math.abs(out.climb)).toBeLessThan(0.15);
	});

	it("rolls right over with the stick held to the side", () => {
		const att = levelAt(0);
		run(att, Math.PI / 2.8, 0, 1);
		expect(Math.abs(bankOf(att))).toBeGreaterThan(2.8);
		run(att, Math.PI / 2.8, 0, 1);
		expect(Math.abs(bankOf(att))).toBeLessThan(0.3);
	});

	it("turns the way she is banked, and rolls herself level when let go near it", () => {
		const att = levelAt(0);
		run(att, 0.25, 0, 1);
		const banked = bankOf(att);
		expect(banked).toBeGreaterThan(0.4);
		const turned = run(att, 1, 0, 0);
		expect(Math.abs(turned.heading)).toBeGreaterThan(0.05);
		run(att, 3, 0, 0);
		expect(Math.abs(bankOf(att))).toBeLessThan(0.05);
	});

	it("held without a stunt, climbs as steeply as her speed lets her and banks steeply, and holds there", () => {
		const att = levelAt(0);
		run(att, 4, 1, 0, 1.5, false);
		expect(pointing(att).climb).toBeGreaterThan(climbLimit(1.5) - 0.02);
		expect(pointing(att).climb).toBeLessThan(climbLimit(1.5) + 0.02);
		const fast = levelAt(0);
		run(fast, 4, 1, 0, 2.5, false);
		expect(pointing(fast).climb).toBeGreaterThan(LIMITS.climb - 0.1);
		expect(pointing(fast).climb).toBeLessThan(LIMITS.climb + 0.1);
		const side = levelAt(0);
		run(side, 4, 0, 1, 1.5, false);
		expect(bankOf(side)).toBeGreaterThan(LIMITS.bank - 0.1);
		expect(bankOf(side)).toBeLessThan(LIMITS.bank + 0.1);
	});

	it("let go in a climb, eases her nose back to level", () => {
		const att = levelAt(0);
		run(att, 0.5, 1, 0);
		expect(pointing(att).climb).toBeGreaterThan(0.5);
		run(att, 3, 0, 0, 1.5, false);
		expect(Math.abs(pointing(att).climb)).toBeLessThan(0.02);
	});

	it("rolled right (D), drops her right wing and turns right, as a boat heels into a turn", () => {
		const att = levelAt(0);
		run(att, 0.3, 0, 1);
		// Her right wing is her +z side: rolled right it goes down.
		const wing = new THREE.Vector3(0, 0, 1).applyQuaternion(att);
		expect(wing.y).toBeLessThan(-0.2);
		expect(bankOf(att)).toBeGreaterThan(0.2);
		const after = run(att, 1, 0, 0);
		// A rising heading is a turn to the right, toward +z.
		expect(after.heading).toBeGreaterThan(0.02);
	});

	it("held over to her steepest bank and let go, rolls herself level again", () => {
		const att = levelAt(0);
		run(att, 3, 0, 1, 1.5, false);
		expect(bankOf(att)).toBeGreaterThan(LIMITS.bank - 0.1);
		run(att, 4, 0, 0, 1.5, false);
		expect(Math.abs(bankOf(att))).toBeLessThan(0.05);
	});

	it("loses speed climbing and gains it diving", () => {
		const up = levelAt(0);
		run(up, 0.5, 1, 0);
		expect(fly(up, 0, 0, 1.5, 0.1, undefined, true).gained).toBeLessThan(0);
		const down = levelAt(0);
		run(down, 0.5, -1, 0);
		expect(fly(down, 0, 0, 1.5, 0.1, undefined, true).gained).toBeGreaterThan(0);
	});

	it("holds a bank and a climb steady at the limit while the stick is held, not shaking about it frame to frame", () => {
		// The stick held against the limit used to let her roll back toward level one frame and past the limit the
		// next: a shudder of some 0.04 rad at thirty a second, seen most from the cockpit.
		for (const [pitch, roll, read, limit] of [
			[0, 1, (q: THREE.Quaternion) => bankOf(q), LIMITS.bank],
			[0, 0.3, (q: THREE.Quaternion) => bankOf(q), LIMITS.bank],
			[0, -1, (q: THREE.Quaternion) => -bankOf(q), LIMITS.bank],
			[1, 0, (q: THREE.Quaternion) => pointing(q).climb, climbLimit(1.5)],
		] as const) {
			const att = levelAt(0.4);
			run(att, 4, pitch, roll, 1.5, false);
			const seen: number[] = [];
			for (let n = 0; n < 60; n++) {
				fly(att, pitch, roll, 1.5, 1 / 60, undefined, false);
				seen.push(read(att));
			}
			expect(Math.min(...seen)).toBeGreaterThan(limit - 0.01);
			expect(Math.max(...seen)).toBeLessThan(limit + 0.01);
			for (let n = 1; n < seen.length; n++) expect(Math.abs((seen[n] as number) - (seen[n - 1] as number))).toBeLessThan(1e-3);
		}
	});

	it("drops her nose to a glide when too slow to fly, and no further unless pushed", () => {
		const att = levelAt(0);
		run(att, 4, 0, 0, 0.3, false);
		expect(pointing(att).climb).toBeLessThan(GLIDE + 0.05);
		expect(pointing(att).climb).toBeGreaterThan(GLIDE - 0.1);
	});

	it("left on her back by a stunt, the stick still flies her: pushed she comes up out of a dive, and climbing too steep her nose goes down, not over the top", () => {
		/** On her back, her bow at `climb`. */
		const inverted = (climb: number) => levelAt(0, undefined, climb).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI));
		const diving = inverted(-0.7);
		expect(Math.abs(bankOf(diving))).toBeGreaterThan(3);
		// Pushed (nose toward her belly, which is the sky), she comes up out of the dive.
		for (let n = 0; n < 60; n++) fly(diving, -1, 0, 1.5, 1 / 60, undefined, false);
		expect(pointing(diving).climb).toBeGreaterThan(-0.3);
		// Climbing steeper than her speed holds, she is let down toward level: never pushed on up and over the top.
		const steep = inverted(0.6);
		const seen: number[] = [];
		for (let n = 0; n < 60; n++) seen.push(fly(steep, 0, 0, 1.1, 1 / 60, undefined, false).climb);
		expect(Math.max(...seen)).toBeLessThan(0.6 + 1e-6);
		expect(seen.at(-1) as number).toBeLessThan(0.6 - 0.1);
		// And she may be rolled out either way.
		for (const roll of [1, -1]) expect(Math.abs(fly(inverted(0), 0, roll, 1.5, 1 / 60, undefined, false).wing)).toBeGreaterThan(0.02);
	});

	it("comes right round in a loop flown out to a whole turn of the stick, however much her speed falls off in it", () => {
		const att = levelAt(0);
		let [turned, share, steps] = [0, 1.6, 0];
		while (turned < 2 * Math.PI && steps++ < 6000) {
			const way = fly(att, 1, 0, share, 1 / 60, undefined, true);
			turned += Math.abs(way.nose);
			// Her speed bleeds away far faster than a loop flown on a clock allows for.
			share = Math.max(0.4, share - 0.6 / 60);
		}
		expect(turned).toBeGreaterThanOrEqual(2 * Math.PI);
		const out = pointing(att);
		expect(Math.cos(out.heading)).toBeGreaterThan(0.95);
		expect(Math.abs(out.climb)).toBeLessThan(0.1);
		expect(Math.abs(bankOf(att))).toBeLessThan(0.1);
	});

	it("may climb more steeply the faster she goes, and with the speed bled off is let down to what it holds, gently", () => {
		expect(climbLimit(0.9)).toBe(0);
		expect(climbLimit(1)).toBeGreaterThan(0.1);
		expect(climbLimit(1)).toBeLessThan(0.25);
		expect(climbLimit(1.4)).toBeGreaterThan(climbLimit(1.1));
		expect(climbLimit(3)).toBe(LIMITS.climb);
		const att = levelAt(0);
		run(att, 3, 1, 0, 2.5, false);
		const seen: number[] = [];
		for (let n = 0; n < 120; n++) seen.push(fly(att, 1, 0, 1.2, 1 / 60, undefined, false).climb);
		expect(seen.at(-1) as number).toBeLessThan(LIMITS.climb - 0.4);
		for (let n = 1; n < seen.length; n++) expect(Math.abs((seen[n] as number) - (seen[n - 1] as number))).toBeLessThan(0.35 / 60 + 1e-6);
	});
});

/** The game's own sums for a Be-12 in the air (game.ts and helm.ts `steer`): her way eased toward the throttle's, what gravity and a glide do to it, and her height from her bow's slope and the mush of too little speed. */
const flight = (o: { height: number; share: number; throttle: number; stick: (t: number, height: number, climb: number) => number; seconds: number; flare?: boolean }) => {
	const [lift, top, gather, coast, brake, sink] = [8.6, 22.7, 2.8, 7, 2.6, 0.7];
	const att = levelAt(0);
	let [speed, height, t, low] = [o.share * lift, o.height, 0, 99];
	const dt = 1 / 60;
	const trail: { t: number; height: number; speed: number; climb: number; stall: number }[] = [];
	for (; t < o.seconds; t += dt) {
		const want = o.throttle * top;
		const seconds = o.throttle === 0 ? coast : want < speed ? brake : gather;
		speed += (want - speed) * (1 - Math.exp(-dt / seconds));
		const pitch = o.stick(t, height, pointing(att).climb);
		const way = fly(att, pitch, 0, speed / lift, dt, undefined, false, speed);
		speed += way.gained;
		height += speed * Math.sin(way.climb) * dt - mush(speed / lift, sink) * dt;
		// Let down near the water with the stick let go, she flares (game.ts).
		if (o.flare !== false && !pitch && height < 1 && way.climb < -0.08) att.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.min(-way.climb - 0.05, dt * 0.8)));
		low = Math.min(low, speed / lift);
		trail.push({ t, height, speed, climb: pointing(att).climb, stall: way.stall });
		if (height < 0.03) return { touched: landing(pointing(att).climb, bankOf(att), speed, speed / lift, sink), trail, low };
	}
	return { touched: null, trail, low };
};

describe("too slow, and coming down", () => {
	it("throttled back and let alone, glides down near her flying speed and lands gently", () => {
		const { touched, trail, low } = flight({ height: 12, share: 1.6, throttle: 0, stick: () => 0, seconds: 120 });
		expect(touched).not.toBeNull();
		expect(["kiss", "firm"]).toContain(touched?.kind);
		// Not dropped like a stone at a walking pace: she keeps most of her flying speed in the glide.
		expect(low).toBeGreaterThan(0.75);
		const glide = trail.filter((p) => p.height > 2 && p.climb < -0.05);
		expect(glide.length).toBeGreaterThan(60);
		for (const p of glide) expect(p.speed / 8.6).toBeGreaterThan(0.75);
	});

	it("held nose up with the throttle off, stalls: her nose drops whatever the stick says, and she flies again once she has her speed", () => {
		const { trail } = flight({ height: 60, share: 1.3, throttle: 0, stick: () => 1, seconds: 30 });
		const stalled = trail.findIndex((p) => p.stall > 0);
		expect(stalled).toBeGreaterThan(0);
		// The stick still held back, her nose comes down below level within a second or so of the stall.
		const dropped = trail.slice(stalled, stalled + 90).some((p) => p.climb < 0);
		expect(dropped).toBe(true);
		// And she never climbs away slow: no more than her speed holds once she has stalled.
		for (const p of trail.slice(stalled)) expect(p.climb).toBeLessThan(0.05);
		// Gliding, she has her speed back and is out of the stall again, now and then.
		expect(trail.slice(stalled + 120).some((p) => p.stall === 0)).toBe(true);
	});

	it("held nose up and stalled, drops a wing; let go, she rolls level again", () => {
		const att = levelAt(0);
		for (let n = 0; n < 120; n++) fly(att, 1, 0, 0.4, 1 / 60, undefined, false, 3.4);
		expect(Math.abs(bankOf(att))).toBeGreaterThan(0.05);
		for (let n = 0; n < 240; n++) fly(att, 0, 0, 0.9, 1 / 60, undefined, false, 7.7);
		expect(Math.abs(bankOf(att))).toBeLessThan(0.02);
	});

	it("sinks for want of speed smoothly: nothing at flying speed, her own rate at the stall, more below", () => {
		expect(mush(1, 0.7)).toBe(0);
		expect(mush(1.4, 0.7)).toBe(0);
		expect(mush(0.99, 0.7)).toBeLessThan(0.01);
		expect(mush(STALL, 0.7)).toBeCloseTo(0.7, 5);
		expect(mush(0.4, 0.7)).toBeGreaterThan(1.2);
		for (let s = 0.2; s < 1; s += 0.01) expect(mush(s, 0.7)).toBeGreaterThanOrEqual(mush(s + 0.01, 0.7));
	});

	it("dived at the water, flies into it hard; flown on with the stick let go, flares and lands", () => {
		const steep = flight({ height: 10, share: 1.3, throttle: 0.5, stick: (_, __, climb) => (climb > -0.35 ? -1 : 0), seconds: 30, flare: false });
		expect(steep.touched?.kind).toBe("over");
		const flown = flight({ height: 3, share: 1.2, throttle: 0.3, stick: (t) => (t < 0.2 ? -1 : 0), seconds: 60 });
		expect(["kiss", "firm"]).toContain(flown.touched?.kind);
	});
});

describe("meeting the water", () => {
	it("is kissed on gently, put down firmly, skipped off too fast or too hard, and nosed in far too fast or too steep", () => {
		expect(landing(-0.04, 0, 9, 1.05, 0.7).kind).toBe("kiss");
		expect(landing(-0.13, 0, 9, 1.05, 0.7).kind).toBe("firm");
		expect(landing(-0.2, 0, 9, 1.05, 0.7).kind).toBe("bounce");
		expect(landing(0, 0, 14, TOUCH.fast + 0.1, 0.7).kind).toBe("bounce");
		expect(landing(-0.05, 0, 20, TOUCH.wayFast + 0.2, 0.7).kind).toBe("over");
		expect(landing(-0.35, 0, 11, 1.3, 0.7).kind).toBe("over");
		expect(landing(-0.04, 0.9, 9, 1.05, 0.7).kind).toBe("over");
		expect(landing(-0.04, 0.4, 9, 1.05, 0.7).kind).toBe("firm");
		// Skimmed at full speed with no way down, she skips rather than goes over.
		expect(landing(0, 0, 20, 2.4, 0.7).kind).toBe("bounce");
	});

	it("takes more of her way off and throws more water the harder she meets it", () => {
		const [kiss, firm, bounce, over] = [landing(-0.04, 0, 9, 1.05, 0.7), landing(-0.13, 0, 9, 1.05, 0.7), landing(-0.2, 0, 9, 1.05, 0.7), landing(-0.35, 0, 11, 1.3, 0.7)];
		expect(kiss.keep).toBeGreaterThan(firm.keep);
		expect(firm.keep).toBeGreaterThan(bounce.keep);
		expect(bounce.keep).toBeGreaterThan(over.keep);
		expect(kiss.size).toBeLessThan(firm.size);
		expect(firm.size).toBeLessThan(bounce.size);
		expect(kiss.kick).toBeLessThan(bounce.kick);
	});

	it("skipped off the water, has her nose put up into the air again; and skips twice at the most", () => {
		const hull = createRun();
		const att = levelAt(0.3, undefined, -0.02);
		const first = hull.land(att, 15, 1.75, 0.7);
		expect(first.kind).toBe("bounce");
		expect(pointing(att).climb).toBeGreaterThan(0.08);
		expect(pointing(att).heading).toBeCloseTo(0.3, 5);
		expect(hull.land(levelAt(0.3, undefined, -0.02), 12, 1.6, 0.7).kind).toBe("bounce");
		expect(hull.land(levelAt(0.3, undefined, -0.02), 10, 1.5, 0.7).kind).toBe("firm");
		// Held to a cushion, a craft only settles.
		expect(createRun().land(undefined, 20, 2, 0.5).kind).not.toBe("bounce");
	});
});

describe("the run over the water", () => {
	/** Runs her hull from `from` to `to` of her flying speed over `seconds`, the stick at `stick`: every frame's trim. */
	const runUp = (hull: ReturnType<typeof createRun>, from: number, to: number, seconds: number, stick: number) => {
		const seen: number[] = [];
		for (let t = 0; t < seconds; t += 1 / 60) seen.push(hull.step(from + ((to - from) * t) / seconds, stick, 1 / 60));
		return seen;
	};

	it("lifts her nose up the hump and lets it down onto her step, smoothly", () => {
		expect(trimFor(0, 0)).toBeCloseTo(0, 3);
		expect(trimFor(0.5, 0)).toBeCloseTo(TRIM.hump, 2);
		expect(trimFor(0.95, 0)).toBeCloseTo(TRIM.step, 2);
		// The stick does nothing at rest, and puts her nose up on the step.
		expect(trimFor(0.05, 1)).toBeCloseTo(trimFor(0.05, 0), 3);
		expect(trimFor(0.98, 1)).toBeGreaterThan(trimFor(0.98, 0) + 0.06);
		const hull = createRun();
		const seen = runUp(hull, 0, 0.98, 5, 0);
		const peak = seen.indexOf(Math.max(...seen));
		expect(Math.max(...seen)).toBeGreaterThan(TRIM.hump - 0.03);
		// The hump comes about half way to flying speed, and she is down on her step by the end.
		expect(peak / seen.length).toBeGreaterThan(0.3);
		expect(peak / seen.length).toBeLessThan(0.75);
		expect(seen.at(-1) as number).toBeLessThan(TRIM.step + 0.03);
		for (let n = 1; n < seen.length; n++) expect(Math.abs((seen[n] as number) - (seen[n - 1] as number))).toBeLessThan(0.006);
	});

	it("porpoises held too nose high on the step, and runs steady left alone there", () => {
		const range = (list: number[]) => Math.max(...list) - Math.min(...list);
		const hauled = createRun();
		runUp(hauled, 0.9, 0.9, 2, 0);
		const pumping = runUp(hauled, 0.9, 0.9, 4, 1).slice(120);
		expect(range(pumping)).toBeGreaterThan(0.03);
		const steady = createRun();
		const level = runUp(steady, 0.9, 0.9, 6, 0).slice(180);
		expect(range(level)).toBeLessThan(0.02);
		// Smooth all the same: a rise and fall, not a shake.
		for (let n = 1; n < pumping.length; n++) expect(Math.abs((pumping[n] as number) - (pumping[n - 1] as number))).toBeLessThan(0.006);
	});

	it("put down hard, has her nose slapped down and coming back up to her trim", () => {
		const hull = createRun();
		hull.land(levelAt(0, undefined, -0.12), 9, 1.05, 0.7);
		const seen = runUp(hull, 1, 0.9, 1.5, 0);
		expect(Math.min(...seen)).toBeLessThan(-0.12);
		expect(seen.at(-1) as number).toBeGreaterThan(0.02);
	});
});
