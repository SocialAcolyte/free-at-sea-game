/** The survey before founding: a flagged buoy on each candidate site. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { beam, box, cone, FRAGMENT, LAMP, painted, post, type Rgb, vertex } from "./shapes";
import type { Site } from "./world";

const RED: Rgb = [0.82, 0.2, 0.14];
const WHITE: Rgb = [0.95, 0.95, 0.93];
const YELLOW: Rgb = [0.94, 0.72, 0.12];

const DARK: Rgb = [0.14, 0.15, 0.17];

/** A survey buoy: a banded float, a cage tower with a lamp in it, a topmark, and the site's flag flying. */
const buoy = (flag: Rgb) =>
	mergeGeometries([
		painted(new THREE.CylinderGeometry(1.2, 1.5, 0.9, 10).translate(0, 0.2, 0), RED),
		painted(new THREE.CylinderGeometry(1.52, 1.52, 0.22, 10).translate(0, -0.05, 0), DARK),
		painted(new THREE.CylinderGeometry(1.25, 1.25, 0.25, 10).translate(0, 0.45, 0), WHITE),
		painted(cone(0.9, 1.0, 0, 1.1, 0, 8), RED),
		...[0, 1, 2, 3].map((n) => painted(beam([0.7 * Math.cos(n * 1.571), 0.7, 0.7 * Math.sin(n * 1.571)], [0.22 * Math.cos(n * 1.571), 3.2, 0.22 * Math.sin(n * 1.571)], 0.09), WHITE)),
		painted(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 8).translate(0, 2.2, 0), WHITE),
		painted(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 8).translate(0, 3.2, 0), RED),
		painted(post(0.07, 3.2, 0, 4.8, 0, 6), WHITE),
		painted(box(2.2, 1.3, 0.06, 1.17, 5.6, 0), flag),
		painted(box(0.5, 1.3, 0.07, 0.32, 5.6, 0), RED),
		painted(new THREE.SphereGeometry(0.3, 8, 6).translate(0, 2.6, 0), LAMP),
		painted(cone(0.32, 0.5, 0, 6.65, 0, 6), RED),
	]);

export const createSurvey = (scene: TessellateScene, sites: readonly Site[]) => {
	const material = scene.shader(vertex(1, 1), FRAGMENT);
	const [plain, chosen] = [buoy(WHITE), buoy(YELLOW)];
	const buoys = sites.map((site) => {
		const mesh = scene.adopt(new THREE.Mesh(plain, material));
		mesh.name = "survey";
		mesh.position.set(site.x, 0, site.z);
		return mesh;
	});
	return {
		/** Slides the buoys with the world under a town that has drifted `dx`, `dz`; `shown` says which still stand. */
		shift(dx: number, dz: number, shown?: (n: number) => boolean) {
			buoys.forEach((mesh, k) => {
				const site = sites[k];
				if (site) mesh.position.set(site.x - dx, 0, site.z - dz);
				if (shown) mesh.visible = shown(k);
			});
		},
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
