/**
 * Sea life: whales that surface and blow far off, dolphins (orcas in the cold) that come by in a pod and leap,
 * sharks that circle under the town, turtles and rays in warm water. They come and go; what they do at the
 * surface marks the water with rings and spray.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { box, cone, FRAGMENT, painted, type Rgb, STILL } from "./shapes";

type Part = THREE.BufferGeometry;
const p = painted;

/** A rounded body: a sphere stretched to a length, depth and width, centred on a point. */
const body = (length: number, depth: number, width: number, x = 0, y = 0, z = 0) =>
	new THREE.SphereGeometry(0.5, 12, 8).scale(length, depth, width).translate(x, y, z);
/** A flat fin or fluke lying in the water plane, pointing along x. */
const fluke = (length: number, width: number, x: number, y: number, z: number, sweep: number) =>
	new THREE.ConeGeometry(width / 2, length, 4).scale(1, 1, 0.14).rotateZ(-Math.PI / 2).rotateY(sweep).translate(x, y, z);
/** An upright fin: a thin triangle standing on the back. */
const fin = (height: number, base: number, x: number, y: number, lean = 0.35) =>
	new THREE.ConeGeometry(base / 2, height, 4).scale(1, 1, 0.16).rotateZ(lean).translate(x, y + height / 2, 0);

/** Each animal faces +x, with its middle at the origin. */
const whale = (): Part[] => {
	const [BACK, BELLY]: [Rgb, Rgb] = [
		[0.2, 0.26, 0.34],
		[0.72, 0.76, 0.78],
	];
	return [
		p(body(7, 1.5, 1.6), BACK),
		p(body(5.4, 1.1, 1.45, 0.5, -0.3), BELLY),
		p(body(2.6, 0.7, 0.75, -3.6, 0.05), BACK),
		p(fluke(1.5, 1.3, -5.1, 0.05, 0.7, 2.5), BACK),
		p(fluke(1.5, 1.3, -5.1, 0.05, -0.7, -2.5), BACK),
		p(fluke(1.6, 0.6, 1.1, -0.5, 1.1, 2.1), BACK),
		p(fluke(1.6, 0.6, 1.1, -0.5, -1.1, -2.1), BACK),
		p(fin(0.35, 0.7, -1.6, 0.7), BACK),
		p(body(0.12, 0.12, 0.05, 2.5, 0.05, 0.74), [0.05, 0.05, 0.06]),
		p(body(0.12, 0.12, 0.05, 2.5, 0.05, -0.74), [0.05, 0.05, 0.06]),
	];
};

const dolphin = (back: Rgb, belly: Rgb, patch?: Rgb): Part[] => [
	p(body(1.25, 0.34, 0.32), back),
	p(body(1, 0.24, 0.28, 0.06, -0.07), belly),
	p(cone(0.07, 0.3, 0, 0, 0, 6).rotateZ(-Math.PI / 2).translate(0.72, -0.02, 0), back),
	p(body(0.5, 0.16, 0.16, -0.72, 0.01), back),
	p(fin(0.26, 0.26, -0.05, 0.13), back),
	p(fluke(0.3, 0.3, -1.02, 0.01, 0.14, 2.6), back),
	p(fluke(0.3, 0.3, -1.02, 0.01, -0.14, -2.6), back),
	p(fluke(0.3, 0.14, 0.2, -0.12, 0.2, 2.1), back),
	p(fluke(0.3, 0.14, 0.2, -0.12, -0.2, -2.1), back),
	...(patch ? [p(body(0.22, 0.1, 0.34, 0.36, 0.06), patch)] : []),
];

const shark = (): Part[] => {
	const [BACK, BELLY]: [Rgb, Rgb] = [
		[0.36, 0.42, 0.48],
		[0.82, 0.84, 0.84],
	];
	return [
		p(body(2, 0.46, 0.44), BACK),
		p(body(1.6, 0.3, 0.4, 0.1, -0.11), BELLY),
		p(cone(0.16, 0.5, 0, 0, 0, 6).rotateZ(-Math.PI / 2).translate(1.1, -0.02, 0), BACK),
		p(body(0.8, 0.2, 0.18, -1.1, 0.02), BACK),
		p(fin(0.5, 0.42, 0.05, 0.18, 0.45), BACK),
		p(fin(0.18, 0.2, -0.85, 0.08, 0.45), BACK),
		// The tail stands upright, the top lobe the longer.
		p(fin(0.62, 0.3, -1.5, -0.02, 0.6), BACK),
		p(new THREE.ConeGeometry(0.12, 0.34, 4).scale(1, 1, 0.16).rotateZ(Math.PI - 0.6).translate(-1.5, -0.2, 0), BACK),
		p(fluke(0.55, 0.26, 0.3, -0.16, 0.34, 2), BACK),
		p(fluke(0.55, 0.26, 0.3, -0.16, -0.34, -2), BACK),
	];
};

const turtle = (): Part[] => {
	const [SHELL, SKIN]: [Rgb, Rgb] = [
		[0.3, 0.4, 0.2],
		[0.5, 0.58, 0.36],
	];
	return [
		p(body(0.8, 0.3, 0.64), SHELL),
		p(body(0.7, 0.14, 0.56, 0, -0.08), [0.78, 0.74, 0.5]),
		p(body(0.24, 0.16, 0.18, 0.5, 0), SKIN),
		p(fluke(0.5, 0.2, 0.2, -0.03, 0.42, 1.3), SKIN),
		p(fluke(0.5, 0.2, 0.2, -0.03, -0.42, -1.3), SKIN),
		p(fluke(0.26, 0.16, -0.36, -0.03, 0.26, 2.3), SKIN),
		p(fluke(0.26, 0.16, -0.36, -0.03, -0.26, -2.3), SKIN),
	];
};

const ray = (): Part[] => {
	const [BACK, BELLY]: [Rgb, Rgb] = [
		[0.14, 0.17, 0.22],
		[0.85, 0.86, 0.86],
	];
	return [
		p(body(1.1, 0.16, 0.9), BACK),
		p(body(0.9, 0.08, 0.8, 0, -0.05), BELLY),
		p(fluke(1.1, 0.9, 0.05, 0, 0.75, 1.57), BACK),
		p(fluke(1.1, 0.9, 0.05, 0, -0.75, -1.57), BACK),
		p(box(1.3, 0.02, 0.03, -1.15, 0, 0), BACK),
		p(fluke(0.3, 0.1, 0.6, 0, 0.16, 0.2), BACK),
		p(fluke(0.3, 0.1, 0.6, 0, -0.16, -0.2), BACK),
	];
};

interface Focus {
	x: number;
	z: number;
	/** How far the town reaches from that point. */
	radius: number;
}

interface Hooks {
	/** The climate now: "lagoon", "high-seas" or "north-swell". */
	climate: () => string;
	whale?: () => void;
	dolphin?: () => void;
	splash?: (size: number) => void;
}

const SPRAY = 70;
const GRAVITY = 9;

export const createCreatures = (scene: TessellateScene, hooks: Hooks) => {
	const material = scene.shader(STILL, FRAGMENT);
	const make = (parts: Part[], scale = 1) => {
		const mesh = scene.adopt(new THREE.Mesh(mergeGeometries(parts), material));
		mesh.scale.setScalar(scale);
		mesh.visible = false;
		mesh.rotation.order = "YZX";
		return mesh;
	};
	/** Points an animal along a direction over the water, nose up or down by `pitch`, rolled by `roll`. */
	const pose = (mesh: THREE.Mesh, x: number, y: number, z: number, heading: number, pitch = 0, roll = 0) => {
		mesh.position.set(x, y, z);
		mesh.rotation.set(roll, -heading, pitch);
	};

	// Spray: white drops thrown up by a blow, a leap or a breach.
	const drop = new THREE.SphereGeometry(0.07, 5, 4);
	const dropTint = new Float32Array(drop.getAttribute("position").count * 3).fill(0.95);
	drop.setAttribute("aTint", new THREE.BufferAttribute(dropTint, 3));
	drop.deleteAttribute("uv");
	const spray = Array.from({ length: SPRAY }, () => {
		const mesh = scene.adopt(new THREE.Mesh(drop, material));
		mesh.visible = false;
		return { mesh, vx: 0, vy: 0, vz: 0 };
	});
	let nextDrop = 0;
	const throwUp = (x: number, y: number, z: number, count: number, up: number, out: number, size = 1) => {
		for (let n = 0; n < count; n++) {
			const d = spray[nextDrop++ % SPRAY];
			if (!d) continue;
			const a = Math.random() * Math.PI * 2;
			const r = Math.random() * out;
			d.mesh.position.set(x, y, z);
			d.mesh.scale.setScalar(size * (0.6 + Math.random() * 0.9));
			d.mesh.visible = true;
			Object.assign(d, { vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: up * (0.6 + Math.random() * 0.6) });
		}
	};

	const orcaLook = [
		[0.06, 0.07, 0.09],
		[0.92, 0.93, 0.93],
		[0.92, 0.93, 0.93],
	] as const;
	const big = make(whale());
	const pod = Array.from({ length: 5 }, () => make(dolphin([0.4, 0.47, 0.56], [0.82, 0.85, 0.87])));
	const orcas = Array.from({ length: 3 }, () => make(dolphin(...orcaLook), 2.3));
	const sharks = Array.from({ length: 3 }, () => make(shark()));
	const turtles = Array.from({ length: 2 }, () => make(turtle()));
	const rays = Array.from({ length: 2 }, () => make(ray()));

	let time = 0;
	// A whale's visit: where it is, where it is heading, when it began and whether it will breach.
	let whaleVisit: { x: number; z: number; heading: number; start: number; breach: boolean; blown: number; landed: boolean } | null = null;
	let nextWhale = 14 + Math.random() * 20;
	// A pod's pass: the line it swims and when it began.
	let podVisit: { x: number; z: number; heading: number; start: number; mates: THREE.Mesh[]; fast: number; air: boolean[] } | null = null;
	let nextPod = 6 + Math.random() * 10;

	return {
		/** Moves everything on. `focus` is what the animals keep company with: the town, or the colonist. */
		tick(dt: number, focus: Focus) {
			time += dt;
			const cold = hooks.climate() === "north-swell";
			const warm = hooks.climate() === "lagoon";

			// Sharks circle under the town, deeper and wider the bigger it is.
			sharks.forEach((mesh, n) => {
				mesh.visible = n < (warm ? 3 : 2);
				const r = focus.radius * 0.55 + 1.6 + n * 1.3;
				const a = (time * (0.5 + 0.1 * n)) / Math.max(r, 2) + n * 2.2;
				const turn = n % 2 ? -1 : 1;
				pose(mesh, focus.x + r * Math.cos(a * turn), -1.9 - n * 0.7 + 0.2 * Math.sin(time * 0.4 + n), focus.z + r * Math.sin(a * turn), a * turn + (turn * Math.PI) / 2, 0, 0.08 * Math.sin(time * 2.2 + n));
			});
			// Turtles and rays wander the warmer water, well down.
			[...turtles, ...rays].forEach((mesh, n) => {
				mesh.visible = !cold;
				const [rx, rz, w] = [focus.radius + 6 + n * 3, focus.radius + 4 + n * 2, 0.05 + n * 0.012];
				const a = time * w + n * 1.7;
				const [x, z] = [focus.x + rx * Math.cos(a), focus.z + rz * Math.sin(a * 1.3)];
				const [dx, dz] = [-rx * Math.sin(a), rz * 1.3 * Math.cos(a * 1.3)];
				pose(mesh, x, -3.2 - n * 0.6 + 0.4 * Math.sin(time * 0.3 + n), z, Math.atan2(dz, dx), 0.1 * Math.sin(time * 0.5 + n), n >= turtles.length ? 0.25 * Math.sin(time * 1.4 + n) : 0);
			});

			// A whale, far off: it rolls its back out of the water a few times, blows, and now and then breaches.
			if (!whaleVisit && time > nextWhale) {
				const a = Math.random() * Math.PI * 2;
				const d = focus.radius + 26 + Math.random() * 30;
				whaleVisit = { x: focus.x + d * Math.cos(a), z: focus.z + d * Math.sin(a), heading: a + Math.PI / 2 + (Math.random() - 0.5), start: time, breach: Math.random() < 0.4, blown: -1, landed: false };
				hooks.whale?.();
			}
			if (whaleVisit) {
				const v = whaleVisit;
				const t = time - v.start;
				const rolls = 3;
				const each = 6;
				const roll = Math.floor(t / each);
				const u = (t % each) / each;
				const [fx, fz] = [Math.cos(v.heading), Math.sin(v.heading)];
				const [x, z] = [v.x + fx * t * 1.1, v.z + fz * t * 1.1];
				const last = roll === rolls - 1 && v.breach;
				if (roll >= rolls) {
					big.visible = false;
					whaleVisit = null;
					nextWhale = time + (cold ? 30 : 55) + Math.random() * 45;
				} else {
					big.visible = true;
					// A roll shows the back; a breach throws most of it clear and falls back on its side.
					const arc = Math.sin(Math.PI * Math.min(u / 0.55, 1));
					const y = last ? -2 + 4.2 * arc : -1.25 + 1.35 * arc;
					const pitch = last ? 0.9 * Math.cos(Math.PI * Math.min(u / 0.55, 1)) : 0.28 * Math.cos(Math.PI * Math.min(u / 0.55, 1));
					pose(big, x, y, z, v.heading, pitch, last ? 0.9 * Math.min(u / 0.55, 1) : 0);
					if (!last && v.blown < roll && u > 0.2) {
						v.blown = roll;
						throwUp(x + fx * 2.2, 0.3, z + fz * 2.2, 14, 4.6, 0.5, 1.3);
						scene.ripple(x + fx * 2, z + fz * 2, 0.7);
					}
					if (last && !v.landed && u > 0.5) {
						v.landed = true;
						throwUp(x, 0.2, z, 40, 5.5, 3.2, 1.8);
						scene.ripple(x, z, 2.2);
						scene.ripple(x + fx * 2.5, z + fz * 2.5, 1.5);
						hooks.splash?.(1.4);
					}
				}
			}

			// A pod comes by close: dolphins leaping in turn, or orcas rolling their fins through the surface.
			if (!podVisit && time > nextPod) {
				const a = Math.random() * Math.PI * 2;
				const d = focus.radius + 2.5 + Math.random() * 3;
				const heading = a + Math.PI / 2;
				const mates = cold ? orcas : pod.slice(0, 3 + Math.floor(Math.random() * 3));
				// It starts astern of where it will pass, and swims the tangent.
				podVisit = { x: focus.x + d * Math.cos(a) - Math.cos(heading) * 16, z: focus.z + d * Math.sin(a) - Math.sin(heading) * 16, heading, start: time, mates, fast: cold ? 2 : 2.9, air: mates.map(() => false) };
				hooks.dolphin?.();
			}
			if (podVisit) {
				const v = podVisit;
				const t = time - v.start;
				const [fx, fz] = [Math.cos(v.heading), Math.sin(v.heading)];
				if (t > 32 / v.fast + 2) {
					for (const mesh of v.mates) mesh.visible = false;
					podVisit = null;
					nextPod = time + (warm ? 22 : 38) + Math.random() * 35;
				} else {
					v.mates.forEach((mesh, n) => {
						mesh.visible = true;
						const along = t * v.fast - n * 1.1;
						const side = (n % 2 ? 1 : -1) * (0.5 + 0.45 * n);
						const [x, z] = [v.x + fx * along - fz * side, v.z + fz * along + fx * side];
						// Each leaps on its own beat: up and over in an arc, then under for a while.
						const beat = cold ? 4.2 : 2.6;
						const u = ((t + n * 0.7) % beat) / beat;
						const up = cold ? 0.45 : 0.42;
						const inAir = u < up;
						const arc = inAir ? Math.sin((Math.PI * u) / up) : 0;
						const y = cold ? -0.75 + 0.75 * arc : -0.5 + 1.25 * arc;
						const pitch = inAir ? (cold ? 0.3 : 0.95) * Math.cos((Math.PI * u) / up) : 0;
						pose(mesh, x, y, z, v.heading, pitch, 0);
						if (inAir !== v.air[n]) {
							v.air[n] = inAir;
							scene.ripple(x, z, cold ? 0.9 : 0.6);
							if (!cold) throwUp(x, 0.05, z, 5, 1.8, 0.7, 0.8);
							if (!inAir && n === 0) hooks.splash?.(0.35);
						}
					});
				}
			}

			for (const d of spray) {
				if (!d.mesh.visible) continue;
				d.vy -= GRAVITY * dt;
				d.mesh.position.x += d.vx * dt;
				d.mesh.position.y += d.vy * dt;
				d.mesh.position.z += d.vz * dt;
				if (d.mesh.position.y < -0.05) d.mesh.visible = false;
			}
		},
		/** For tests: bring a whale and a pod on now, and say what is about. */
		hurry() {
			nextWhale = 0;
			nextPod = 0;
		},
		debug: () => ({ whale: whaleVisit && { x: whaleVisit.x, z: whaleVisit.z }, pod: podVisit && { x: podVisit.x, z: podVisit.z, n: podVisit.mates.length }, sharks: sharks.filter((m) => m.visible).length }),
	};
};
