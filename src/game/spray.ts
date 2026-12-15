/**
 * Spray: white water thrown up by what goes fast over the sea. A flying boat's take-off and landing throw a plume from
 * the step; a hovercraft's skirt throws a ring of it as it goes; an aircraft low over the water flattens a circle of
 * it with its wash; a Be-200 skimming to scoop leaves a rooster tail, and the water it lets go falls as a curtain.
 *
 * Every drop is one copy of a small faceted ball in a single instanced mesh, so a thousand cost one draw. `step` is
 * plain arithmetic on the drops (checked in tests/unit/spray.test.ts); `createSpray` draws them.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { FRAGMENT, painted, STILL_MANY } from "./shapes";

/** One drop: where it is, how it is going, when it was thrown, how long it lasts, and how big it grows. */
export interface Drop {
	x: number;
	y: number;
	z: number;
	vx: number;
	vy: number;
	vz: number;
	age: number;
	life: number;
	size: number;
	/** Gone once it has come back down to the water, rather than lasting its life out: thrown water, not mist. */
	falls: boolean;
}

/** The most drops in the air at once. */
export const MOST = 900;
/** What pulls a drop down, world units a second a second: a unit is 12 m, so this is g. */
export const GRAVITY = 9.81 / 12;
/** How quickly the air takes a drop's way off: a share a second. */
const DRAG = 1.4;

/**
 * Moves every drop on by `dt`, and takes out those that have lasted their life or fallen back into the sea (`surface`
 * gives the sea's height at a point). Returns how many are left; the living are kept at the front of `drops`.
 */
export const step = (drops: Drop[], dt: number, surface: (x: number, z: number) => number) => {
	let kept = 0;
	const slow = Math.exp(-DRAG * dt);
	for (const d of drops) {
		d.age += dt;
		d.vy -= GRAVITY * dt;
		d.vx *= slow;
		d.vz *= slow;
		d.x += d.vx * dt;
		d.y += d.vy * dt;
		d.z += d.vz * dt;
		if (d.age >= d.life || (d.falls && d.vy < 0 && d.y < surface(d.x, d.z))) continue;
		drops[kept++] = d;
	}
	drops.length = kept;
	return kept;
};

/** How big a drop is drawn as it lives: swelling quickly as it bursts out, then thinning to nothing. */
export const sizeAt = (d: Drop) => {
	const t = d.age / d.life;
	return d.size * Math.min(1, t * 6) * (1 - t * t);
};

/** A small random number about nothing: ± `k`. */
const jitter = (k: number) => (Math.random() - 0.5) * 2 * k;

export const createSpray = (scene: TessellateScene) => {
	const drops: Drop[] = [];
	const mesh = scene.adopt(new THREE.InstancedMesh(painted(new THREE.IcosahedronGeometry(1, 0), [0.93, 0.96, 1]), scene.shader(STILL_MANY, FRAGMENT), MOST));
	mesh.name = "spray";
	// White water throws no shadow: it is too thin, and there is a great deal of it.
	delete (mesh.material as THREE.Material).userData.depth;
	mesh.count = 0;
	const placing = new THREE.Matrix4();
	const [at, size] = [new THREE.Vector3(), new THREE.Vector3()];
	const still = new THREE.Quaternion();
	const throwOne = (d: Omit<Drop, "age">) => {
		if (drops.length >= MOST) return;
		drops.push({ ...d, age: 0 });
	};
	return {
		/**
		 * A water cannon's jet: a stream thrown ahead along `heading`, arched as a fire monitor's is at about 45°, to
		 * come down near `reach` units off. A boat's monitor throws some 40 to 60 m: three to five units.
		 */
		jet(x: number, y: number, z: number, heading: number, reach: number, count = 80) {
			const [c, s] = [Math.cos(heading), Math.sin(heading)];
			const v = Math.sqrt(Math.max(0.1, reach) * GRAVITY);
			for (let k = 0; k < count; k++) {
				const f = 0.55 + Math.random() * 0.5;
				throwOne({ x, y, z, vx: c * v * 0.71 * f + jitter(0.08), vy: v * 0.71 * f + jitter(0.1), vz: s * v * 0.71 * f + jitter(0.08), life: 2.4, size: 0.025 + Math.random() * 0.03, falls: true });
			}
		},
		/**
		 * A plume, as a hull leaves the water or comes down on it: thrown up and out to both sides of the step, and
		 * back along the way she is going. `size` is 0 to 1: a skiff's slap to a flying boat's landing.
		 */
		burst(x: number, y: number, z: number, heading: number, speed: number, size: number) {
			const [c, s] = [Math.cos(heading), Math.sin(heading)];
			const n = Math.round(30 + 90 * size);
			for (let k = 0; k < n; k++) {
				const side = k % 2 ? 1 : -1;
				const out = 0.6 + Math.random() * 1.6 * size;
				const back = -Math.random() * 0.5 * speed;
				throwOne({ x: x + jitter(0.15), y, z: z + jitter(0.15), vx: c * back - s * side * out + jitter(0.3), vy: 0.8 + Math.random() * 2.2 * size, vz: s * back + c * side * out + jitter(0.3), life: 1.2 + Math.random() * 1.2, size: 0.03 + Math.random() * 0.06 * (0.5 + size), falls: true });
			}
		},
		/**
		 * A ring of spray round a hovercraft's skirt, or the flattened circle under an aircraft's wash: `rate` drops a
		 * second, from round an ellipse `half` long and `beam` across, thrown outward.
		 */
		ring(x: number, y: number, z: number, heading: number, half: number, beam: number, rate: number, dt: number, lift = 0.7) {
			const [c, s] = [Math.cos(heading), Math.sin(heading)];
			const n = Math.floor(rate * dt + Math.random());
			for (let k = 0; k < n; k++) {
				const a = Math.random() * Math.PI * 2;
				const [lx, lz] = [Math.cos(a) * half, Math.sin(a) * beam];
				const [ox, oz] = [c * lx - s * lz, s * lx + c * lz];
				const away = 0.9 + Math.random() * 0.8;
				const d = Math.hypot(ox, oz) || 1;
				throwOne({ x: x + ox, y, z: z + oz, vx: (ox / d) * away, vy: lift * (0.4 + Math.random()), vz: (oz / d) * away, life: 0.8 + Math.random() * 0.8, size: 0.025 + Math.random() * 0.04, falls: true });
			}
		},
		/**
		 * A flying boat's run over the water, at `ratio` of the speed she flies at, her hull `half` long. Slow, her bow
		 * pushes a wave that climbs her forefoot and is thrown out either side in sheets, heaviest at the hump, about
		 * half her flying speed, where she is hardest pressed; as she comes up onto her step the sheets move aft with
		 * the water's grip on her and flatten, and a rooster tail is torn off the step behind; near flying speed she
		 * runs on a few square metres of hull and throws less and less, until she is off it. Slowing after a landing
		 * she goes back through it all the other way.
		 */
		run(x: number, y: number, z: number, heading: number, speed: number, ratio: number, half: number, dt: number) {
			const [c, s] = [Math.cos(heading), Math.sin(heading)];
			const ease = (a: number, b: number, t: number) => {
				const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
				return k * k * (3 - 2 * k);
			};
			const hump = ease(0.1, 0.45, ratio) * (1 - ease(0.55, 0.95, ratio));
			const stepped = ease(0.4, 0.8, ratio) * (1 - 0.65 * ease(0.92, 1.1, ratio));
			// The bow's sheets: from forward of midships slow, to the step as she rises; thrown out and up, and on a way with her.
			const from = half * (0.55 - 0.75 * ease(0.25, 0.9, ratio));
			const sheets = Math.floor((30 + 260 * half) * hump * dt + Math.random());
			for (let k = 0; k < sheets; k++) {
				const side = k % 2 ? 1 : -1;
				const [ax, az] = [x + c * from - s * side * half * 0.3, z + s * from + c * side * half * 0.3];
				const out = (0.7 + Math.random() * 1.3) * (0.5 + hump) * Math.min(1.6, 0.6 + half);
				const along = speed * (0.25 + Math.random() * 0.3);
				throwOne({ x: ax, y, z: az, vx: c * along - s * side * out + jitter(0.15), vy: (0.8 + Math.random() * 1.5) * (0.4 + hump), vz: s * along + c * side * out + jitter(0.15), life: 1 + Math.random() * 0.8, size: (0.03 + Math.random() * 0.05) * (0.7 + half * 0.4), falls: true });
			}
			// The step's rooster tail, astern, and the wake's white either side of it.
			const tear = Math.floor((20 + 150 * half) * stepped * dt + Math.random());
			for (let k = 0; k < tear; k++) {
				const fan = jitter(0.3 + 0.3 * ratio);
				const [ax, az] = [x - c * half * 0.25, z - s * half * 0.25];
				throwOne({ x: ax, y, z: az, vx: c * speed * (0.2 + Math.random() * 0.25) - s * fan, vy: 1 + Math.random() * 1.6 * (0.5 + stepped), vz: s * speed * (0.2 + Math.random() * 0.25) + c * fan, life: 1.1 + Math.random() * 0.7, size: 0.035 + Math.random() * 0.05, falls: true });
			}
			// Slow, there is only her wake: a little white astern.
			if (ratio > 0.05 && ratio < 0.35) this.tail(x - c * half * 0.9, y, z - s * half * 0.9, heading, speed, 40 * ratio, dt);
		},
		/** A rooster tail: a fan of water thrown up astern of a point skimming fast, as a scoop or a race boat's jet throws it. */
		tail(x: number, y: number, z: number, heading: number, speed: number, rate: number, dt: number) {
			const [c, s] = [Math.cos(heading), Math.sin(heading)];
			const n = Math.floor(rate * dt + Math.random());
			for (let k = 0; k < n; k++) {
				const fan = jitter(0.35);
				throwOne({ x, y, z, vx: -c * speed * 0.35 - s * fan + c * speed * 0.6, vy: 1.6 + Math.random() * 1.4, vz: -s * speed * 0.35 + c * fan + s * speed * 0.6, life: 1.4 + Math.random() * 0.6, size: 0.04 + Math.random() * 0.05, falls: true });
			}
		},
		/** Water let go from a belly: a curtain falling from `y`, carried on with the way the aircraft had. */
		curtain(x: number, y: number, z: number, heading: number, speed: number, half: number, count: number) {
			const [c, s] = [Math.cos(heading), Math.sin(heading)];
			for (let k = 0; k < count; k++) {
				const along = jitter(half);
				throwOne({ x: x + c * along + jitter(0.1), y: y - Math.random() * 0.15, z: z + s * along + jitter(0.1), vx: c * speed * 0.7 + jitter(0.25), vy: -0.3 - Math.random() * 0.4, vz: s * speed * 0.7 + jitter(0.25), life: 4, size: 0.05 + Math.random() * 0.07, falls: true });
			}
		},
		/** Moves the spray on and draws it. */
		update(dt: number, surface: (x: number, z: number) => number) {
			step(drops, dt, surface);
			drops.forEach((d, n) => {
				const r = sizeAt(d);
				placing.compose(at.set(d.x, d.y, d.z), still, size.set(r, r, r));
				mesh.setMatrixAt(n, placing);
			});
			mesh.count = drops.length;
			mesh.instanceMatrix.needsUpdate = true;
		},
		/** How many drops are in the air. */
		count: () => drops.length,
	};
};
export type Spray = ReturnType<typeof createSpray>;
