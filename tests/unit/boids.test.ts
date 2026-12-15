import { describe, expect, it } from "vitest";
import { Boids, HIDE, PECK, type Waters } from "../../src/game/boids";
import { stream } from "../../src/game/ecology";
import { fastest } from "./timing";

const flat = (floor = -5, ceiling = -0.3): Waters => ({ floor: () => floor, ceiling, threats: new Float32Array(16), threatCount: 0 });
const school = (n: number, seed = 1, room = n) => {
	const b = new Boids({ room });
	const r = stream(seed);
	for (let i = 0; i < n; i++) b.add((r() - 0.5) * 0.4, -4 + r() * 0.2, (r() - 0.5) * 0.4, 0, -3.8, 0, 0.5, r);
	return b;
};
const spread = (b: Boids) => {
	let [mx, mz] = [0, 0];
	for (let i = 0; i < b.count; i++) {
		mx += b.pos[i * 3]!;
		mz += b.pos[i * 3 + 2]!;
	}
	[mx, mz] = [mx / b.count, mz / b.count];
	let far = 0;
	for (let i = 0; i < b.count; i++) far = Math.max(far, Math.hypot(b.pos[i * 3]! - mx, b.pos[i * 3 + 2]! - mz));
	return { mx, mz, far };
};

describe("boids", () => {
	it("keeps a school near its home, over the bottom and under the surface", () => {
		const b = school(200);
		const w = flat();
		for (let n = 0; n < 600; n++) b.step(1 / 30, w);
		const { mx, mz } = spread(b);
		expect(Math.hypot(mx, mz)).toBeLessThan(0.6);
		for (let i = 0; i < b.count; i++) {
			expect(b.pos[i * 3 + 1]).toBeGreaterThan(-5);
			expect(b.pos[i * 3 + 1]).toBeLessThanOrEqual(-0.3);
			expect(Number.isFinite(b.pos[i * 3]!)).toBe(true);
		}
	});

	it("never swims into land: an island's flank rising out of the sea turns the school back, its home or not", () => {
		const b = new Boids({ room: 120 });
		const r = stream(5);
		// Fish all on the open side, their home right at the island's edge (x 0.05), so they press on it.
		for (let i = 0; i < 120; i++) b.add(-0.05 - r() * 0.3, -4 + r() * 0.2, (r() - 0.5) * 0.4, 0, -3.8, 0, 0.5, r);
		const w: Waters = { floor: (x) => (x > 0.05 ? 0.5 : -5), ceiling: -0.3, threats: new Float32Array(16), threatCount: 0 };
		let pressed = -Infinity;
		for (let n = 0; n < 900; n++) {
			b.step(1 / 30, w);
			for (let i = 0; i < b.count; i++) pressed = Math.max(pressed, b.pos[i * 3]!);
		}
		expect(pressed).toBeLessThanOrEqual(0.05);
		expect(pressed).toBeGreaterThan(-0.05);
		for (let i = 0; i < b.count; i++) expect(b.pos[i * 3 + 1]).toBeLessThanOrEqual(-0.3);
	});

	it("keeps fish apart: none sit on top of one another", () => {
		const b = school(120, 3);
		const w = flat();
		for (let n = 0; n < 400; n++) b.step(1 / 30, w);
		let close = 0;
		for (let i = 0; i < b.count; i++) for (let j = i + 1; j < b.count; j++) if (Math.hypot(b.pos[i * 3]! - b.pos[j * 3]!, b.pos[i * 3 + 1]! - b.pos[j * 3 + 1]!, b.pos[i * 3 + 2]! - b.pos[j * 3 + 2]!) < 0.005) close++;
		expect(close).toBeLessThan(b.count * 0.05);
	});

	it("swims together: neighbours head much the same way", () => {
		const b = school(150, 5);
		const w = flat();
		for (let n = 0; n < 500; n++) b.step(1 / 30, w);
		// The mean of each fish's agreement with its nearest neighbour's heading.
		let agree = 0;
		for (let i = 0; i < b.count; i++) {
			let best = -1;
			let bd = Infinity;
			for (let j = 0; j < b.count; j++) {
				if (j === i) continue;
				const d = Math.hypot(b.pos[i * 3]! - b.pos[j * 3]!, b.pos[i * 3 + 2]! - b.pos[j * 3 + 2]!);
				if (d < bd) [bd, best] = [d, j];
			}
			const [a, c] = [b.vel.subarray(i * 3, i * 3 + 3), b.vel.subarray(best * 3, best * 3 + 3)];
			agree += (a[0]! * c[0]! + a[1]! * c[1]! + a[2]! * c[2]!) / (Math.hypot(...a) * Math.hypot(...c));
		}
		expect(agree / b.count).toBeGreaterThan(0.3);
	});

	it("scatters from a threat in its midst", () => {
		const b = school(100, 7);
		const w = flat();
		for (let n = 0; n < 200; n++) b.step(1 / 30, w);
		const { mx, mz } = spread(b);
		w.threats.set([mx, -3.9, mz, 0.4]);
		w.threatCount = 1;
		const near = () => {
			let n = 0;
			for (let i = 0; i < b.count; i++) if (Math.hypot(b.pos[i * 3]! - mx, b.pos[i * 3 + 2]! - mz) < 0.15) n++;
			return n;
		};
		for (let n = 0; n < 90; n++) b.step(1 / 30, w);
		expect(near()).toBeLessThan(b.count * 0.1);
	});

	it("feeds at what it keeps to: now and then a fish leaves the school, noses in to pick at it, and goes back up", () => {
		const b = new Boids({ room: 60, peck: 0.15 });
		const r = stream(13);
		// A coral head at the middle, its top at -4.6, 0.1 across and 0.3 tall; the school hovering just over it.
		for (let i = 0; i < 60; i++) {
			b.add((r() - 0.5) * 0.3, -4.5 + r() * 0.1, (r() - 0.5) * 0.3, 0, -4.45, 0, 0.3, r);
			b.keepTo(i, 0, -4.6, 0, 0.1, 0.3);
		}
		const w = flat();
		let most = 0;
		let close = 0;
		for (let n = 0; n < 600; n++) {
			b.step(1 / 30, w, { x: 0, y: 0, z: 0, near: 5 });
			let feeding = 0;
			for (let i = 0; i < b.count; i++) {
				if (b.mode[i] !== PECK) continue;
				feeding++;
				if (Math.hypot(b.pos[i * 3]!, b.pos[i * 3 + 1]! + 4.6, b.pos[i * 3 + 2]!) < 0.16) close++;
			}
			most = Math.max(most, feeding);
		}
		expect(most).toBeGreaterThan(2);
		// Some fish got right down to it, more than once.
		expect(close).toBeGreaterThan(50);
		// And not the whole school at once: most stay up in the cloud.
		expect(most).toBeLessThan(b.count * 0.6);
	});

	it("hides in its cover when frightened, and comes out again once the fright has passed", () => {
		const b = new Boids({ room: 80, hides: true });
		const r = stream(17);
		for (let i = 0; i < 80; i++) {
			b.add((r() - 0.5) * 0.3, -4.4 + r() * 0.1, (r() - 0.5) * 0.3, 0, -4.4, 0, 0.25, r);
			b.keepTo(i, 0, -4.6, 0, 0.12, 0.35);
		}
		const w = flat();
		for (let n = 0; n < 150; n++) b.step(1 / 30, w);
		// A swimmer comes down over the head.
		w.threats.set([0.25, -4.3, 0, 0.45]);
		w.threatCount = 1;
		for (let n = 0; n < 60; n++) b.step(1 / 30, w);
		let hidden = 0;
		let inside = 0;
		for (let i = 0; i < b.count; i++) {
			if (b.mode[i] === HIDE) hidden++;
			if (Math.hypot(b.pos[i * 3]!, b.pos[i * 3 + 2]!) < 0.15 && b.pos[i * 3 + 1]! < -4.55) inside++;
		}
		expect(hidden).toBeGreaterThan(b.count * 0.6);
		expect(inside).toBeGreaterThan(b.count * 0.5);
		// Gone: a few seconds on they are out over the head again.
		w.threatCount = 0;
		for (let n = 0; n < 240; n++) b.step(1 / 30, w);
		let out = 0;
		for (let i = 0; i < b.count; i++) if (b.mode[i] !== HIDE && b.pos[i * 3 + 1]! > -4.55) out++;
		expect(out).toBeGreaterThan(b.count * 0.8);
	});

	it("a school with no cover darts off from a fright together, and draws back home after", () => {
		const b = school(120, 19);
		const w = flat();
		for (let n = 0; n < 200; n++) b.step(1 / 30, w);
		const before = spread(b);
		w.threats.set([before.mx + 0.05, -3.85, before.mz, 0.5]);
		w.threatCount = 1;
		for (let n = 0; n < 30; n++) b.step(1 / 30, w);
		// Off it, fast.
		let quick = 0;
		for (let i = 0; i < b.count; i++) quick += b.speed(i);
		expect(quick / b.count).toBeGreaterThan(b.o.slow * 3);
		w.threatCount = 0;
		for (let n = 0; n < 600; n++) b.step(1 / 30, w);
		const after = spread(b);
		expect(Math.hypot(after.mx, after.mz)).toBeLessThan(0.6);
		for (let i = 0; i < b.count; i++) expect(b.fear[i]).toBeLessThanOrEqual(0);
	});

	it("takes fish out and adds them without losing track", () => {
		const b = school(10, 2, 12);
		expect(b.add(0, -4, 0, 0, -4, 0, 0.5)).toBe(10);
		expect(b.add(0, -4, 0, 0, -4, 0, 0.5)).toBe(11);
		expect(b.add(0, -4, 0, 0, -4, 0, 0.5)).toBe(-1);
		const last = [...b.pos.subarray(11 * 3, 12 * 3)];
		expect(b.remove(3)).toBe(11);
		expect([...b.pos.subarray(3 * 3, 4 * 3)]).toEqual(last);
		expect(b.count).toBe(11);
	});

	it("works out the way of only a share each frame, and far fish seldom", () => {
		const b = school(400, 9);
		const w = flat();
		b.step(1 / 30, w);
		expect(b.steered).toBe(100);
		b.step(1 / 30, w, { x: 100, y: 0, z: 100, near: 5, seldom: 8 });
		expect(b.steered).toBeLessThan(30);
	});

	it("costs well under a millisecond a frame for 600 fish", () => {
		const b = school(600, 11);
		const w = { ...flat(), floor: (x: number, z: number) => -5 + 0.3 * Math.sin(x) * Math.cos(z) };
		for (let n = 0; n < 60; n++) b.step(1 / 60, w);
		// Ten frames at a time, the fastest ten kept: a busy machine slows some batches, never all of them.
		const frames = 10;
		const steps = () => {
			for (let n = 0; n < frames; n++) b.step(1 / 60, w);
		};
		const each = fastest(steps, { budget: frames }) / frames;
		expect(each).toBeLessThan(1);
	});
});
