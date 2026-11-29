/**
 * Keeps the raft in the lab's opening shot as it grows: same heading, the camera's offset from the raft scaled up
 * with the raft so it pulls back and rises, and the view tipping down onto the raft as it does.
 */
import * as THREE from "three";
import { damp, smoothstep } from "@/lab/lib/motion";

interface Bounds {
	x: number;
	z: number;
	radius: number;
}

/** Raft reach the opening shot frames as it is; past it the camera backs off in proportion. */
const FRAMED = 2.6;
/** How far the view tips from the lab's heading toward the raft once it has grown: keeps its near edge in frame. */
const TIP = 0.6;
const MAX_SCALE = 7;
const SETTLE = 1.6;

/** Call after one `scene.frame()`, while the camera is still on the lab's opening shot of `start`. */
export const createFollow = (camera: THREE.PerspectiveCamera, start: Bounds) => {
	const offset = camera.position.clone().sub(new THREE.Vector3(start.x, 0, start.z));
	const forward = camera.getWorldDirection(new THREE.Vector3());
	const centre = new THREE.Vector3(start.x, 0, start.z);
	const look = new THREE.Vector3();
	let scale = 1;

	return {
		/** Eases toward the raft's `bounds` over `dt` seconds; pass the result to `scene.frame()` as its view. */
		update(bounds: Bounds, dt: number) {
			const goal = Math.min(Math.max(1, bounds.radius / FRAMED), MAX_SCALE);
			scale = damp(scale, goal, SETTLE, dt);
			centre.x = damp(centre.x, bounds.x, SETTLE, dt);
			centre.z = damp(centre.z, bounds.z, SETTLE, dt);
			return (cam: THREE.PerspectiveCamera) => {
				cam.position.copy(offset).multiplyScalar(scale).add(centre);
				cam.up.set(0, 1, 0);
				const toRaft = look.copy(centre).sub(cam.position).normalize();
				toRaft.lerp(forward, 1 - TIP * smoothstep(1, 2, scale)).normalize();
				cam.lookAt(toRaft.add(cam.position));
			};
		},
	};
};
