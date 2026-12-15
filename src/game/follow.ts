/**
 * The player's camera: it orbits the raft, starting on the lab's opening heading, and backs away as the raft grows.
 * Drag turns and tilts it, a second button or finger slides it over the water, the wheel or a pinch zooms.
 */
import * as THREE from "three";
import { clamp, damp } from "@/lab/lib/motion";

interface Bounds {
	x: number;
	z: number;
	radius: number;
}

/** Raft reach framed at the starting distance; past it the camera backs off in proportion, and short of it comes in, as far as a small raft (a starter raft some 1.5 units across) is still seen whole with the water round it. */
const FRAMED = 3.6;
const MIN_SCALE = 0.15;
const MAX_SCALE = 60;
const SETTLE = 1.6;
/** Starting distance from the raft, and tilt down onto it (radians). */
const DISTANCE = 13;
const PITCH = 0.36;
/** The least tilt the orbit has above the water, and how far past level it can be tipped under it. */
const LEVEL = 0.07;
const DOWN = -0.75;
/** How far the view may slide from the raft's middle, in raft reaches. */
const ROAM = 14;
/** Riding a boat the view keeps up with it at this rate, and looks this far ahead of it: half a second of its way, three units at most. */
const CHASE = 7;
const LEAD = { seconds: 0.5, most: 3 };
/** At speed the lens opens: this many degrees at `WIDE_AT` units a second and beyond. */
const WIDEN = 10;
const WIDE_AT = 6.4;
/** Seconds the view takes to go between someone's eyes and the view above them. */
const BLEND = 0.4;
/** Behind someone's eyes: the lens, and how near and how far it draws. */
const EYES = { fov: 68, near: 0.025, far: 1500 };
/** A knock to the view: how fast it dies away (a second), and the most it turns, tips and rolls the eye (radians). */
const SHAKE = { decay: 1.5, yaw: 0.03, pitch: 0.025, roll: 0.04 };

/** A boat ridden: the way its bow points (radians, +x toward +z) and its way through the water, astern below 0; how fast it is turning (radians a second), and whether it is in the air. */
export interface Ride {
	heading: number;
	speed: number;
	turn?: number;
	flying?: boolean;
}
/**
 * The chase: the faster a craft goes, the further the view drops back from it (`PULL`, a share of the distance, at
 * `PULL_AT` units a second: a seaplane's top speed), and in a turn at speed the picture leans into it, as a camera
 * aircraft's does flying alongside (`BANK` radians at the most, twice that for whatever is in the air).
 */
const PULL = 0.45;
const PULL_AT = 18;
const BANK = 0.06;
/** How much further back the view sits for a craft going at `speed`. */
export const pullOf = (speed: number) => 1 + PULL * clamp(Math.abs(speed) / PULL_AT);
/** How far the picture leans (radians, positive rolling to starboard) for a craft turning at `turn` with `speed` on. */
export const bankOf = (turn: number, speed: number, flying = false) => -BANK * (flying ? 2 : 1) * clamp(turn / 1.2, -1, 1) * clamp(Math.abs(speed) / WIDE_AT);

/**
 * Fast, the lens opens on past `widenOf`'s ten degrees: `RUSH` more by `RUSH_AT` units a second, from `RUSH_FROM`
 * (faster than any boat): a seaplane's run and anything in the air, so the sea is seen to rush by.
 */
const RUSH = 9;
const RUSH_FROM = 12;
const RUSH_AT = 40;
/** Degrees the lens opens by past `widenOf` at a speed. */
export const rushOf = (speed: number) => RUSH * clamp((Math.abs(speed) - RUSH_FROM) / (RUSH_AT - RUSH_FROM));
/**
 * Under way the view above is not on rails: it drifts as if held by hand from another boat, a slow wander of a few
 * hundredths of a radian, more the faster it goes and in the air. Turn and tip (radians) at a moment.
 */
export const driftOf = (t: number, speed: number, flying = false) => {
	const k = (0.35 + 0.65 * clamp(Math.abs(speed) / 12)) * (flying ? 1.6 : 1) * 0.006;
	return {
		yaw: k * (Math.sin(t * 0.37) * 0.6 + Math.sin(t * 0.91 + 1.3) * 0.4),
		pitch: k * (Math.sin(t * 0.53 + 2.1) * 0.6 + Math.sin(t * 1.17 + 0.4) * 0.4),
		roll: k * 0.8 * Math.sin(t * 0.29 + 0.7),
	};
};

/** How far ahead of a boat the view above it looks, along its heading: behind it when it goes astern. */
export const leadOf = (speed: number) => Math.sign(speed) * Math.min(LEAD.most, LEAD.seconds * Math.abs(speed));
/** Degrees the lens opens by at a speed. */
export const widenOf = (speed: number) => WIDEN * clamp(Math.abs(speed) / WIDE_AT);
/** What is left of a knock after `dt` seconds. */
export const traumaAfter = (trauma: number, dt: number) => Math.max(0, trauma - SHAKE.decay * dt);
/** The turn, tip and roll a knock gives the eye at a moment: its square, so a light one barely shows and a heavy one does. */
export const shakeOf = (trauma: number, t: number) => {
	if (!(trauma > 0)) return { yaw: 0, pitch: 0, roll: 0 };
	const s = trauma * trauma;
	const wave = (k: number) => 0.6 * Math.sin(t * 31 + k * 1.7) + 0.4 * Math.sin(t * 53.3 + k * 4.1);
	return { yaw: s * SHAKE.yaw * wave(0), pitch: s * SHAKE.pitch * wave(1), roll: s * SHAKE.roll * wave(2) };
};

/** Call after one `scene.frame()`, while the camera is still on the lab's opening shot of `start`. */
export const createFollow = (camera: THREE.PerspectiveCamera, start: Bounds, still: () => boolean = () => false) => {
	const centre = new THREE.Vector3(start.x, 0, start.z);
	const slide = new THREE.Vector3();
	const target = new THREE.Vector3();
	const goal = { yaw: Math.atan2(camera.position.z - start.z, camera.position.x - start.x), pitch: PITCH, zoom: 1 };
	const now = { ...goal };
	/** How far back the view stands for the base's size; 0 until it is first framed. */
	let scale = 0;
	let reach = start.radius;
	let eyes = false;
	/** The lens the orbit view uses, as the lab's scene makes it (a camera handed on from a game that ended behind someone's eyes still has theirs). */
	const lens = { fov: 40, near: 0.5, far: 4000 };
	const ahead = new THREE.Vector3();
	/** A knock taken, 0 to 1, and what it does to the eye this frame. */
	let trauma = 0;
	let shakeT = 0;
	let shake = { yaw: 0, pitch: 0, roll: 0 };
	/** Degrees the lens is open by for speed. */
	let widen = 0;
	/** How far the view has dropped back for the speed, and how far it leans into a turn (see `pullOf`, `bankOf`). */
	let pulled = 1;
	let leaned = 0;
	/** Degrees the lens is open by past `widen` for the rush of a fast craft (`rushOf`), and how much the view drifts. */
	let rushed = 0;
	let held = 0;
	/** How many times larger the view is through a telescope at the eye: a drag turns it that many times less, so what is looked at can be held. */
	let steady = 1;
	/** Going between the eyes and the view above: where the camera last was, where it was when the view changed, and how far through the change it is. */
	const last = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: camera.fov, drawn: false };
	const from = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: camera.fov };
	const to = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
	let mix = 1;
	const cut = () => {
		if (!last.drawn || still()) return;
		from.position.copy(last.position);
		from.quaternion.copy(last.quaternion);
		from.fov = last.fov;
		mix = 0;
	};
	/** The camera has been put where this view has it: on the way from the other view it is brought only part of the way, and the lens with it. */
	const settle = (cam: THREE.PerspectiveCamera, fov: number, near: number, far: number) => {
		if (mix < 1) {
			const k = mix * mix * (3 - 2 * mix);
			to.position.copy(cam.position);
			to.quaternion.copy(cam.quaternion);
			cam.position.lerpVectors(from.position, to.position, k);
			cam.quaternion.slerpQuaternions(from.quaternion, to.quaternion, k);
			fov = from.fov + (fov - from.fov) * k;
			near = Math.min(near, EYES.near);
		}
		if (cam.fov !== fov || cam.near !== near || cam.far !== far) {
			cam.fov = fov;
			cam.near = near;
			cam.far = far;
			cam.updateProjectionMatrix();
		}
		last.position.copy(cam.position);
		last.quaternion.copy(cam.quaternion);
		last.fov = fov;
		last.drawn = true;
	};
	const knocked = (dt: number) => {
		trauma = traumaAfter(trauma, dt);
		shakeT += dt;
		shake = shakeOf(still() ? 0 : trauma, shakeT);
		if (mix < 1) mix = Math.min(1, mix + dt / BLEND);
	};
	/** Looking below: the view is the one above, mirrored in the sea's surface. `sunk` eases from 0 above to 1 below. */
	let diving = false;
	let sunk = 0;
	let floor: ((x: number, z: number) => number) | null = null;
	/** Through someone's eyes, how far under the surface they are looking from. */
	let plunge = 2.4;

	return {
		/** The heading the camera looks along, as an angle on the water. */
		yaw: () => now.yaw,
		/** How far the view is tipped: above 0 looks down. */
		pitch: () => now.pitch,
		/** Wheel or pinch: `factor` above 1 backs away; a diver goes deeper. */
		zoomBy(factor: number) {
			if (eyes && diving) plunge = clamp(plunge * factor, 0.9, 14);
			else goal.zoom = clamp(goal.zoom * factor, 0.3, 4);
		},
		/** The distance the view is easing to, against its own: 1 is the framing it starts from. */
		zoom: () => goal.zoom,
		/** Sets that distance outright; `now` puts the view there without easing. */
		zoomTo(zoom: number, at = false) {
			goal.zoom = clamp(zoom, 0.3, 4);
			if (at) now.zoom = goal.zoom;
		},
		/**
		 * Takes the view under the water or brings it back. Below, the camera is where it would be above, mirrored in the
		 * surface: the same heading and the same angle to it, from underneath. `ground` gives the seabed's height at a
		 * point, which the camera stays above.
		 */
		dive(on: boolean, ground?: (x: number, z: number) => number) {
			if (ground) floor = ground;
			if (on === diving) return;
			diving = on;
			// Someone looking a little down at the deck looks as far up at its underside.
			if (eyes) goal.pitch = -goal.pitch;
			else if (!on) goal.pitch = Math.max(goal.pitch, LEVEL);
		},
		diving: () => diving,
		/** 0 above the water, 1 below, and between while the view goes through the surface. */
		sunk: () => sunk,
		/** Metres under the surface a diver's eyes are. */
		plunge: () => plunge,
		/** For tests: the tilt the view eases to, set outright. */
		tipTo(pitch: number) {
			goal.pitch = pitch;
		},
		/**
		 * A drag of `dx`, `dy` pixels turns and tilts the view. It eases there, as a key held or a stick does; `direct`,
		 * behind someone's eyes, it is there at once: a mouse or a finger is followed, not chased. Through a telescope it
		 * turns as many times less as the view is larger; `own` is a turn the game gives the view itself (a stair's
		 * landing, a shark to face), which is not.
		 */
		turnBy(dx: number, dy: number, direct = false, own = false) {
			if (!own) [dx, dy] = [dx / steady, dy / steady];
			const tipped = goal.pitch;
			goal.yaw += dx * 0.006;
			// Through someone's eyes the view can tip up at the sky as well as down.
			// Under the water the orbit can also be tipped past level, to look down at the seabed.
			goal.pitch = clamp(goal.pitch + dy * 0.005, eyes ? -0.9 : diving ? DOWN : LEVEL, eyes ? 1.2 : 1.5);
			if (direct && eyes) {
				now.yaw += dx * 0.006;
				now.pitch = clamp(now.pitch + goal.pitch - tipped, -0.9, 1.2);
			}
		},
		/** How many times larger the view is now, through a telescope (1 with none): a drag is scaled down by it. */
		steadied(times: number) {
			steady = Math.max(1, times);
		},
		/** A knock to the view, 0 to 1: a blow landed, a bite, a hull's bump. It dies away in under a second; with motion reduced there is none. */
		kick(amount: number) {
			if (!still()) trauma = clamp(trauma + amount);
		},
		/** How far the view has come from the other one (behind the eyes, or above): 0 as it sets off, 1 once it is there. */
		blend: () => mix,
		/** What is left of the knocks taken, 0 to 1. */
		trauma: () => trauma,
		/** For tests: what the knock does to the eye this frame, how far the lens is open for speed, and how far the view is between the eyes and above. */
		feel: () => ({ shake: { ...shake }, widen, mix, far: eyes ? EYES.far : lens.far, centre: { x: centre.x, z: centre.z } }),
		/** Slides the view over the water by screen pixels: right and down are positive. */
		slideBy(dx: number, dy: number) {
			const metres = (DISTANCE * scale * now.zoom) / 600;
			const [sin, cos] = [Math.sin(now.yaw), Math.cos(now.yaw)];
			// Like dragging the water itself: it follows the pointer.
			slide.x += (-sin * dx - cos * dy) * metres;
			slide.z += (cos * dx - sin * dy) * metres;
			slide.clampLength(0, ROAM * Math.max(reach, FRAMED));
		},
		/** Turns the view by an angle at once, with whatever it is riding on: a boat answering its wheel. */
		swing(angle: number) {
			goal.yaw += angle;
			now.yaw += angle;
		},
		/** Turns the view to look along a heading on the water, the short way round, tipped down by `pitch` (radians); `at` once, with no turn to watch. */
		face(heading: number, pitch = 0.05, at = false) {
			const turn = heading + Math.PI - goal.yaw;
			goal.yaw += Math.atan2(Math.sin(turn), Math.cos(turn));
			goal.pitch = pitch;
			if (at) [now.yaw, now.pitch] = [goal.yaw, goal.pitch];
		},
		/** Back to the raft, at the starting tilt and distance. */
		home() {
			slide.set(0, 0, 0);
			goal.pitch = PITCH;
			goal.zoom = 1;
		},
		/** Eases toward the raft's `bounds` over `dt` seconds; pass the result to `scene.frame()` as its view. */
		update(bounds: Bounds, dt: number, eye?: { x: number; y: number; z: number }, ride?: Ride) {
			knocked(dt);
			if (eye) {
				// First person: the camera is where the eyes are, looking where the drag has turned it.
				if (!eyes) {
					eyes = true;
					goal.pitch = 0.05;
					cut();
				}
				now.yaw = damp(now.yaw, goal.yaw, 18, dt);
				now.pitch = damp(now.pitch, goal.pitch, 18, dt);
				sunk = damp(sunk, diving ? 1 : 0, 5, dt);
				widen = 0;
				return (cam: THREE.PerspectiveCamera) => {
					cam.position.set(eye.x, eye.y, eye.z);
					cam.up.set(0, 1, 0);
					// A knock turns the picture, never the heading: what is aimed at stays aimed at.
					const [yaw, pitch] = [now.yaw + shake.yaw, now.pitch + shake.pitch];
					ahead.set(-Math.cos(pitch) * Math.cos(yaw), -Math.sin(pitch), -Math.cos(pitch) * Math.sin(yaw));
					cam.lookAt(ahead.add(cam.position));
					if (shake.roll) cam.rotateZ(shake.roll);
					settle(cam, EYES.fov, EYES.near, EYES.far);
				};
			}
			if (eyes) {
				// Back above the town: the starting tilt and distance, on the heading the eyes had.
				eyes = false;
				now.pitch = Math.abs(now.pitch);
				goal.pitch = PITCH;
				goal.zoom = 1;
				slide.set(0, 0, 0);
				centre.set(bounds.x, 0, bounds.z);
				scale = 0;
				cut();
			}
			reach = bounds.radius;
			// Framed to the base at once when the view comes above, then easing as the base grows.
			const framing = clamp(bounds.radius / FRAMED, MIN_SCALE, MAX_SCALE);
			scale = scale > 0 ? damp(scale, framing, SETTLE, dt) : framing;
			// Over a boat under way the view keeps up with it and looks ahead of it, where it is going; over a town it settles.
			const lead = ride ? leadOf(ride.speed) : 0;
			const rate = ride ? CHASE : SETTLE;
			centre.x = damp(centre.x, bounds.x + (ride ? Math.cos(ride.heading) * lead : 0), rate, dt);
			centre.z = damp(centre.z, bounds.z + (ride ? Math.sin(ride.heading) * lead : 0), rate, dt);
			const open = ride && !still() ? widenOf(ride.speed) : 0;
			pulled = damp(pulled, ride && !still() ? pullOf(ride.speed) : 1, 1.5, dt);
			leaned = damp(leaned, ride && !still() ? bankOf(ride.turn ?? 0, ride.speed, ride.flying) : 0, 2.5, dt);
			rushed = damp(rushed, ride && !still() ? rushOf(ride.speed) : 0, 2, dt);
			if (rushed < 0.01) rushed = 0;
			held = damp(held, ride && !still() ? 1 : 0, 1, dt);
			if (held < 0.001) held = 0;
			widen = Math.abs(open - widen) < 0.01 ? open : damp(widen, open, 3, dt);
			now.yaw = damp(now.yaw, goal.yaw, 12, dt);
			now.pitch = damp(now.pitch, goal.pitch, 12, dt);
			now.zoom = damp(now.zoom, goal.zoom, 8, dt);
			sunk = damp(sunk, diving ? 1 : 0, 3.2, dt);
			if (Math.abs(sunk - (diving ? 1 : 0)) < 0.002) sunk = diving ? 1 : 0;
			return (cam: THREE.PerspectiveCamera) => {
				const distance = DISTANCE * scale * now.zoom * pulled;
				target.copy(centre).add(slide);
				// Mirrored in the surface: what was this high above the water is as far below it.
				const side = 1 - 2 * sunk * sunk * (3 - 2 * sunk);
				// Tipped past level, the camera stays just under the surface and looks down instead: at the seabed under the town.
				const pitch = Math.max(now.pitch, LEVEL);
				// What it looks at stands over the water in proportion, so a small raft framed close is in the middle of the view.
				const over = 0.6 * Math.min(1, scale);
				target.y = over * side - distance * Math.cos(pitch) * Math.tan(pitch - now.pitch);
				cam.position.set(
					target.x + distance * Math.cos(pitch) * Math.cos(now.yaw),
					(over + distance * Math.sin(pitch)) * side,
					target.z + distance * Math.cos(pitch) * Math.sin(now.yaw),
				);
				// The seabed is a floor: the camera rides over it, never through.
				if (floor && cam.position.y < 0) cam.position.y = Math.min(-0.25, Math.max(cam.position.y, floor(cam.position.x, cam.position.z) + 0.8));
				cam.up.set(0, 1, 0);
				cam.lookAt(target);
				if (leaned) cam.rotateZ(leaned);
				// Held by hand under way, and knocked by what hits the craft (`kick`) as the eyes are.
				const hand = held ? driftOf(shakeT, ride?.speed ?? 0, ride?.flying) : null;
				const turn = shake.yaw + (hand ? hand.yaw * held : 0);
				const tip = shake.pitch + (hand ? hand.pitch * held : 0);
				const roll = shake.roll + (hand ? hand.roll * held : 0);
				if (turn) cam.rotateY(turn);
				if (tip) cam.rotateX(tip);
				if (roll) cam.rotateZ(roll);
				settle(cam, lens.fov + widen + rushed, lens.near, lens.far);
			};
		},
	};
};
