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
	let eyes = false;
	/** The lens the orbit view uses, kept while the camera is behind someone's eyes. */
	let lens: { fov: number; near: number } | null = null;
	const ahead = new THREE.Vector3();

	return {
		/** The heading the camera looks along, as an angle on the water. */
		yaw: () => now.yaw,
		/** Wheel or pinch: `factor` above 1 backs away. */
		zoomBy(factor: number) {
			goal.zoom = clamp(goal.zoom * factor, 0.3, 4);
		},
		/** A drag of `dx`, `dy` pixels turns and tilts the view. */
		turnBy(dx: number, dy: number) {
			goal.yaw += dx * 0.006;
			// Through someone's eyes the view can tip up at the sky as well as down.
			goal.pitch = clamp(goal.pitch + dy * 0.005, eyes ? -0.9 : 0.07, eyes ? 1.2 : 1.5);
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
		/** Turns the view to look along a heading on the water, the short way round. */
		face(heading: number) {
			const turn = heading + Math.PI - goal.yaw;
			goal.yaw += Math.atan2(Math.sin(turn), Math.cos(turn));
			goal.pitch = 0.05;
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
			return (cam: THREE.PerspectiveCamera) => {
				if (lens) {
					cam.fov = lens.fov;
					cam.near = lens.near;
					cam.updateProjectionMatrix();
					lens = null;
				}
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
