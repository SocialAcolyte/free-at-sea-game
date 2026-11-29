/** The survey before founding: a flagged buoy on each candidate site. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { box, cone, FRAGMENT, LAMP, painted, post, type Rgb, vertex } from "./shapes";
import type { Site } from "./world";

const RED: Rgb = [0.82, 0.2, 0.14];
const WHITE: Rgb = [0.95, 0.95, 0.93];
const YELLOW: Rgb = [0.94, 0.72, 0.12];

const buoy = (flag: Rgb) =>
	mergeGeometries([
		painted(new THREE.CylinderGeometry(1.2, 1.5, 0.9, 10).translate(0, 0.2, 0), RED),
		painted(new THREE.CylinderGeometry(1.25, 1.25, 0.25, 10).translate(0, 0.45, 0), WHITE),
		painted(cone(0.9, 1.6, 0, 1.4, 0, 8), RED),
		painted(post(0.08, 5, 0, 3.6, 0, 6), WHITE),
		painted(box(2.2, 1.3, 0.06, 1.15, 5.4, 0), flag),
		painted(new THREE.SphereGeometry(0.3, 8, 6).translate(0, 6.3, 0), LAMP),
	]);

export const createSurvey = (scene: TessellateScene, sites: readonly Site[]) => {
	const material = scene.shader(vertex(1, 1), FRAGMENT);
	const [plain, chosen] = [buoy(WHITE), buoy(YELLOW)];
	const buoys = sites.map((site) => {
		const mesh = scene.adopt(new THREE.Mesh(plain, material));
		mesh.position.set(site.x, 0, site.z);
		return mesh;
	});
	return {
		/** Flies the chosen site's flag in yellow. */
		select(n: number) {
			buoys.forEach((mesh, k) => {
				mesh.geometry = k === n ? chosen : plain;
				mesh.scale.setScalar(k === n ? 1.5 : 1);
			});
		},
		remove() {
			for (const mesh of buoys) scene.drop(mesh);
			plain.dispose();
			chosen.dispose();
		},
	};
};
