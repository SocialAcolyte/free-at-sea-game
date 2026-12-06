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

/** Raft reach framed at the starting distance; past it the camera backs off in proportion. */
const FRAMED = 3.6;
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

/** Call after one `scene.frame()`, while the camera is still on the lab's opening shot of `start`. */
export const createFollow = (camera: THREE.PerspectiveCamera, start: Bounds) => {
	const centre = new THREE.Vector3(start.x, 0, start.z);
	const slide = new THREE.Vector3();
	const target = new THREE.Vector3();
	const goal = { yaw: Math.atan2(camera.position.z - start.z, camera.position.x - start.x), pitch: PITCH, zoom: 1 };
	const now = { ...goal };
	let scale = 1;
	let reach = start.radius;
	let eyes = false;
	/** The lens the orbit view uses, kept while the camera is behind someone's eyes. */
	let lens: { fov: number; near: number } | null = null;
	const ahead = new THREE.Vector3();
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
		/** A drag of `dx`, `dy` pixels turns and tilts the view. */
		turnBy(dx: number, dy: number) {
			goal.yaw += dx * 0.006;
			// Through someone's eyes the view can tip up at the sky as well as down.
			// Under the water the orbit can also be tipped past level, to look down at the seabed.
			goal.pitch = clamp(goal.pitch + dy * 0.005, eyes ? -0.9 : diving ? DOWN : LEVEL, eyes ? 1.2 : 1.5);
		},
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
		/** Turns the view to look along a heading on the water, the short way round, tipped down by `pitch` (radians). */
		face(heading: number, pitch = 0.05) {
			const turn = heading + Math.PI - goal.yaw;
			goal.yaw += Math.atan2(Math.sin(turn), Math.cos(turn));
			goal.pitch = pitch;
		},
		/** Back to the raft, at the starting tilt and distance. */
		home() {
			slide.set(0, 0, 0);
			goal.pitch = PITCH;
			goal.zoom = 1;
		},
		/** Eases toward the raft's `bounds` over `dt` seconds; pass the result to `scene.frame()` as its view. */
		update(bounds: Bounds, dt: number, eye?: { x: number; y: number; z: number }) {
			if (eye) {
				// First person: the camera is where the eyes are, looking where the drag has turned it.
				if (!eyes) {
					eyes = true;
					goal.pitch = 0.05;
				}
				now.yaw = damp(now.yaw, goal.yaw, 18, dt);
				now.pitch = damp(now.pitch, goal.pitch, 18, dt);
				sunk = damp(sunk, diving ? 1 : 0, 5, dt);
				return (cam: THREE.PerspectiveCamera) => {
					if (cam.fov !== 68) {
						lens ??= { fov: cam.fov, near: cam.near };
						cam.fov = 68;
						cam.near = 0.025;
						cam.updateProjectionMatrix();
					}
					cam.position.set(eye.x, eye.y, eye.z);
					cam.up.set(0, 1, 0);
					ahead.set(-Math.cos(now.pitch) * Math.cos(now.yaw), -Math.sin(now.pitch), -Math.cos(now.pitch) * Math.sin(now.yaw));
					cam.lookAt(ahead.add(cam.position));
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
			}
			reach = bounds.radius;
			scale = damp(scale, clamp(bounds.radius / FRAMED, 1, MAX_SCALE), SETTLE, dt);
			centre.x = damp(centre.x, bounds.x, SETTLE, dt);
			centre.z = damp(centre.z, bounds.z, SETTLE, dt);
			now.yaw = damp(now.yaw, goal.yaw, 12, dt);
			now.pitch = damp(now.pitch, goal.pitch, 12, dt);
			now.zoom = damp(now.zoom, goal.zoom, 8, dt);
			sunk = damp(sunk, diving ? 1 : 0, 3.2, dt);
			if (Math.abs(sunk - (diving ? 1 : 0)) < 0.002) sunk = diving ? 1 : 0;
			return (cam: THREE.PerspectiveCamera) => {
				if (lens) {
					cam.fov = lens.fov;
					cam.near = lens.near;
					cam.updateProjectionMatrix();
					lens = null;
				}
				const distance = DISTANCE * scale * now.zoom;
				target.copy(centre).add(slide);
				// Mirrored in the surface: what was this high above the water is as far below it.
				const side = 1 - 2 * sunk * sunk * (3 - 2 * sunk);
				// Tipped past level, the camera stays just under the surface and looks down instead: at the seabed under the town.
				const pitch = Math.max(now.pitch, LEVEL);
				target.y = 0.6 * side - distance * Math.cos(pitch) * Math.tan(pitch - now.pitch);
				cam.position.set(
					target.x + distance * Math.cos(pitch) * Math.cos(now.yaw),
					(0.6 + distance * Math.sin(pitch)) * side,
					target.z + distance * Math.cos(pitch) * Math.sin(now.yaw),
				);
				// The seabed is a floor: the camera rides over it, never through.
				if (floor && cam.position.y < 0) cam.position.y = Math.min(-0.25, Math.max(cam.position.y, floor(cam.position.x, cam.position.z) + 0.8));
				cam.up.set(0, 1, 0);
				cam.lookAt(target);
			};
		},
	};
};
