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

	return {
		/** Wheel or pinch: `factor` above 1 backs away. */
		zoomBy(factor: number) {
			goal.zoom = clamp(goal.zoom * factor, 0.3, 4);
		},
		/** A drag of `dx`, `dy` pixels turns and tilts the view. */
		turnBy(dx: number, dy: number) {
			goal.yaw += dx * 0.006;
			goal.pitch = clamp(goal.pitch + dy * 0.005, 0.07, 1.5);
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
		/** Back to the raft, at the starting tilt and distance. */
		home() {
			slide.set(0, 0, 0);
			goal.pitch = PITCH;
			goal.zoom = 1;
		},
		/** Eases toward the raft's `bounds` over `dt` seconds; pass the result to `scene.frame()` as its view. */
		update(bounds: Bounds, dt: number) {
			reach = bounds.radius;
			scale = damp(scale, clamp(bounds.radius / FRAMED, 1, MAX_SCALE), SETTLE, dt);
			centre.x = damp(centre.x, bounds.x, SETTLE, dt);
			centre.z = damp(centre.z, bounds.z, SETTLE, dt);
			now.yaw = damp(now.yaw, goal.yaw, 12, dt);
			now.pitch = damp(now.pitch, goal.pitch, 12, dt);
			now.zoom = damp(now.zoom, goal.zoom, 8, dt);
			return (cam: THREE.PerspectiveCamera) => {
				const distance = DISTANCE * scale * now.zoom;
				target.copy(centre).add(slide);
				target.y = 0.6;
				cam.position.set(
					target.x + distance * Math.cos(now.pitch) * Math.cos(now.yaw),
					target.y + distance * Math.sin(now.pitch),
					target.z + distance * Math.cos(now.pitch) * Math.sin(now.yaw),
				);
				cam.up.set(0, 1, 0);
				cam.lookAt(target);
			};
		},
	};
};
