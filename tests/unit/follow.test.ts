import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { bankOf, createFollow, leadOf, pullOf, shakeOf, traumaAfter, widenOf } from "@/game/follow";

describe("a knock to the view", () => {
	it("dies away at 1.5 a second: the hardest is gone in two thirds of one", () => {
		expect(traumaAfter(1, 0.5)).toBeCloseTo(0.25);
		expect(traumaAfter(1, 2 / 3)).toBeCloseTo(0);
		expect(traumaAfter(0.3, 1)).toBe(0);
	});

	it("moves the eye by its square: half a knock is a quarter of the shake", () => {
		const most = (trauma: number) => Math.max(...Array.from({ length: 400 }, (_, n) => Math.abs(shakeOf(trauma, n / 120).yaw)));
		expect(most(0.5) / most(1)).toBeCloseTo(0.25);
		expect(shakeOf(0, 1.3)).toEqual({ yaw: 0, pitch: 0, roll: 0 });
	});

	it("turns, tips and rolls it by no more than a couple of degrees", () => {
		for (let n = 0; n < 400; n++) {
			const s = shakeOf(1, n / 120);
			expect(Math.abs(s.yaw)).toBeLessThanOrEqual(0.03 + 1e-9);
			expect(Math.abs(s.pitch)).toBeLessThanOrEqual(0.025 + 1e-9);
			expect(Math.abs(s.roll)).toBeLessThanOrEqual(0.04 + 1e-9);
		}
	});

	it("goes both ways, and not all three together", () => {
		const rows = Array.from({ length: 240 }, (_, n) => shakeOf(1, n / 60));
		expect(Math.min(...rows.map((r) => r.yaw))).toBeLessThan(-0.01);
		expect(Math.max(...rows.map((r) => r.yaw))).toBeGreaterThan(0.01);
		expect(rows.some((r) => Math.sign(r.yaw) !== Math.sign(r.roll))).toBe(true);
	});
});

describe("the view over a boat", () => {
	it("looks half a second of her way ahead of her, three units at most", () => {
		expect(leadOf(0)).toBe(0);
		expect(leadOf(3.8)).toBeCloseTo(1.9);
		expect(leadOf(7)).toBe(3);
		expect(leadOf(12)).toBe(3);
	});

	it("looks astern of her when she goes astern", () => {
		expect(leadOf(-1.2)).toBeCloseTo(-0.6);
	});

	it("opens the lens with speed: six degrees for a tug flat out, ten for a speedboat", () => {
		expect(widenOf(0)).toBe(0);
		expect(widenOf(3.8)).toBeGreaterThanOrEqual(5.9);
		expect(widenOf(3.8)).toBeLessThan(6.5);
		expect(widenOf(7)).toBe(10);
		expect(widenOf(-7)).toBe(10);
	});
});

const DT = 1 / 60;
const rig = (still = false) => {
	const camera = new THREE.PerspectiveCamera(40, 1.6, 0.5, 4000);
	camera.position.set(10, 5, 0);
	const follow = createFollow(camera, { x: 0, z: 0, radius: 3 }, () => still);
	const eye = { x: 0, y: 0.5, z: 0 };
	/** One frame behind the eyes, drawn. */
	const look = () => follow.update({ x: 0, z: 0, radius: 3 }, DT, eye)(camera);
	// A few seconds behind the eyes, so the view has come level and to rest.
	for (let n = 0; n < 240; n++) look();
	return { camera, follow, eye, look };
};

describe("the view behind the eyes", () => {
	it("is where a mouse has turned it in the same frame, and eases to where a key has", () => {
		const { follow, look } = rig();
		look();
		const from = follow.yaw();
		follow.turnBy(300, 0, true);
		expect(follow.yaw() - from).toBeCloseTo(1.8);
		follow.turnBy(300, 0);
		look();
		// One frame at 18 a second: a quarter of the key's turn, and all of the mouse's.
		expect(follow.yaw() - from).toBeGreaterThan(1.8 + 0.3);
		expect(follow.yaw() - from).toBeLessThan(1.8 + 0.6);
		let frames = 1;
		while (follow.yaw() - from < 1.8 + 0.9 * 1.8 && frames < 100) {
			look();
			frames++;
		}
		expect(frames).toBe(8);
	});

	it("tips no further up or down for a mouse than for anything else", () => {
		const { follow, look } = rig();
		look();
		follow.turnBy(0, 100000, true);
		expect(follow.pitch()).toBeCloseTo(1.2);
		follow.turnBy(0, -100000, true);
		expect(follow.pitch()).toBeCloseTo(-0.9);
	});

	it("follows a drag from above with its ease, as it did", () => {
		const camera = new THREE.PerspectiveCamera(40, 1.6, 0.5, 4000);
		const follow = createFollow(camera, { x: 0, z: 0, radius: 3 });
		follow.update({ x: 0, z: 0, radius: 3 }, DT)(camera);
		const from = follow.yaw();
		follow.turnBy(300, 0, true);
		expect(follow.yaw()).toBe(from);
	});

	it("draws from a hand's breadth out to 1500, through a wide lens; above, as the lab's scene does", () => {
		const { camera, follow, look } = rig();
		look();
		expect([camera.fov, camera.near, camera.far]).toEqual([68, 0.025, 1500]);
		for (let n = 0; n < 60; n++) follow.update({ x: 0, z: 0, radius: 3 }, DT)(camera);
		expect([camera.fov, camera.near, camera.far]).toEqual([40, 0.5, 4000]);
	});

	it("takes a knock in the picture and not in the heading", () => {
		const { camera, follow, look } = rig();
		look();
		const [yaw, level] = [follow.yaw(), camera.quaternion.clone()];
		follow.kick(1);
		look();
		expect(follow.yaw()).toBe(yaw);
		expect(camera.quaternion.angleTo(level)).toBeGreaterThan(0.002);
		expect(camera.quaternion.angleTo(level)).toBeLessThan(0.08);
		for (let n = 0; n < 45; n++) look();
		expect(follow.trauma()).toBe(0);
		expect(camera.quaternion.angleTo(level)).toBeCloseTo(0, 6);
	});

	it("takes no knock with motion reduced", () => {
		const { camera, follow, look } = rig(true);
		look();
		const level = camera.quaternion.clone();
		follow.kick(1);
		look();
		expect(follow.trauma()).toBe(0);
		expect(camera.quaternion.angleTo(level)).toBeCloseTo(0, 9);
	});
});

describe("going between the eyes and above", () => {
	it("is a move of 0.4 s: no frame takes the camera a fifth of the way", () => {
		const { camera, follow, look } = rig();
		for (let n = 0; n < 30; n++) look();
		const from = camera.position.clone();
		const jumps: number[] = [];
		let last = from.clone();
		for (let n = 0; n < 40; n++) {
			follow.update({ x: 0, z: 0, radius: 2.6 }, DT)(camera);
			jumps.push(camera.position.distanceTo(last));
			last = camera.position.clone();
		}
		const whole = camera.position.distanceTo(from);
		expect(whole).toBeGreaterThan(5);
		expect(Math.max(...jumps) / whole).toBeLessThan(0.2);
		// By 0.4 s it is all but there; at 0.2 s it is about half way.
		expect(jumps.slice(0, 24).reduce((a, b) => a + b, 0) / whole).toBeGreaterThan(0.9);
		expect(follow.feel().mix).toBe(1);
	});

	it("is a cut with motion reduced: less moving, not more", () => {
		const { camera, follow, look } = rig(true);
		for (let n = 0; n < 30; n++) look();
		const from = camera.position.clone();
		follow.update({ x: 0, z: 0, radius: 2.6 }, DT)(camera);
		const first = camera.position.distanceTo(from);
		for (let n = 0; n < 40; n++) follow.update({ x: 0, z: 0, radius: 2.6 }, DT)(camera);
		expect(first / camera.position.distanceTo(from)).toBeGreaterThan(0.7);
	});
});

describe("the view over a boat under way", () => {
	/** A boat run along +x at a speed for some seconds, the view above it: how far ahead of her the view's middle is at the end. */
	const chase = (speed: number, ride: boolean, seconds = 8) => {
		const camera = new THREE.PerspectiveCamera(40, 1.6, 0.5, 4000);
		const follow = createFollow(camera, { x: 0, z: 0, radius: 2.6 });
		let x = 0;
		for (let t = 0; t < seconds; t += DT) {
			x += speed * DT;
			follow.update({ x, z: 0, radius: 2.6 }, DT, undefined, ride ? { heading: 0, speed } : undefined)(camera);
		}
		return { ahead: follow.feel().centre.x - x, widen: follow.feel().widen, fov: camera.fov };
	};

	it("trailed 2.3 units behind a tug and 4 behind a speedboat, settling as it does over a town", () => {
		expect(chase(3.8, false).ahead).toBeCloseTo(-2.3, 0);
		expect(chase(7, false).ahead).toBeLessThan(-4);
	});

	it("keeps up and looks ahead of her when she is ridden", () => {
		expect(chase(3.8, true).ahead).toBeGreaterThan(1.2);
		expect(chase(7, true).ahead).toBeGreaterThan(1.9);
		expect(chase(7, true).ahead).toBeLessThan(3);
	});

	it("opens the lens for her speed, and closes it as she stops", () => {
		expect(chase(7, true).fov).toBeCloseTo(50, 1);
		expect(chase(3.8, true).widen).toBeCloseTo(5.94, 1);
		expect(chase(0, true).fov).toBe(40);
	});
});

describe("the chase", () => {
	it("drops back as a craft goes faster, and no further than a seaplane flat out takes it", () => {
		expect(pullOf(0)).toBe(1);
		expect(pullOf(6)).toBeGreaterThan(1);
		expect(pullOf(18)).toBeGreaterThan(pullOf(6));
		expect(pullOf(40)).toBe(pullOf(18));
		expect(pullOf(-6)).toBe(pullOf(6));
	});

	it("leans into a turn at speed, more in the air, and not at all standing still or going straight", () => {
		expect(bankOf(1, 0)).toBeCloseTo(0);
		expect(bankOf(0, 10)).toBeCloseTo(0);
		expect(bankOf(1, 10)).toBeLessThan(0);
		expect(bankOf(-1, 10)).toBeGreaterThan(0);
		expect(Math.abs(bankOf(1, 10, true))).toBeCloseTo(2 * Math.abs(bankOf(1, 10)));
		expect(Math.abs(bankOf(5, 10, true))).toBeLessThan(0.2);
	});
});
