/** Birds: modelled once and used wherever one is wanted, over a find or round the top of a tower. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { painted, type Rgb } from "./shapes";

const GULL_WHITE: Rgb = [0.95, 0.95, 0.93];
const GULL_GREY: Rgb = [0.6, 0.64, 0.7];
const GULL_DARK: Rgb = [0.14, 0.14, 0.16];
const GULL_BILL: Rgb = [0.95, 0.72, 0.12];
const blob = (rx: number, ry: number, rz: number, x: number, y: number, z: number, tint: Rgb) => painted(new THREE.SphereGeometry(1, 8, 5).scale(rx, ry, rz).translate(x, y, z), tint);
/** A gull, bill along +x, at about two and a half times life so it reads from a hundred metres: gliding with its wings out and a little raised, or sitting with them folded. */
export const gull = (gliding: boolean) => {
	const parts = [blob(0.06, 0.026, 0.028, 0, 0, 0, GULL_WHITE), blob(0.02, 0.019, 0.018, 0.058, 0.016, 0, GULL_WHITE), painted(new THREE.ConeGeometry(0.007, 0.03, 5).rotateZ(-Math.PI / 2).translate(0.088, 0.012, 0), GULL_BILL), blob(0.03, 0.006, 0.016, -0.07, 0.004, 0, GULL_DARK)];
	if (gliding) {
		for (const side of [1, -1]) {
			// The arm of the wing, grey, and the hand, swept back and black at the tip.
			parts.push(painted(new THREE.BoxGeometry(0.05, 0.006, 0.085).translate(0.004, 0, 0.042 * side).rotateX(-0.22 * side).translate(0, 0.012, 0), GULL_GREY));
			parts.push(painted(new THREE.BoxGeometry(0.036, 0.005, 0.08).translate(-0.012, 0, 0.04 * side).rotateY(-0.3 * side).rotateX(-0.05 * side).translate(0, 0.03, 0.083 * side), GULL_DARK));
		}
	} else {
		parts.push(blob(0.05, 0.016, 0.027, -0.012, 0.012, 0, GULL_GREY));
		// Two legs, to stand on what it has found.
		for (const side of [1, -1]) parts.push(painted(new THREE.BoxGeometry(0.004, 0.03, 0.004).translate(0.005, -0.035, 0.01 * side), GULL_BILL));
	}
	return mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));
};
