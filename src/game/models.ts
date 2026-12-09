/**
 * Small models of the game's own that are not parts of the kit: a person standing on a deck (the gallery's), and the
 * hook a crane built with the kit lifts by. Made of painted primitives and lit like everything else afloat.
 *
 * Scale: a person is 0.14 tall at the scale `figure` gives them.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { blob, box, DECK_CHOP, DECK_LEAN, FRAGMENT, painted as p, type Rgb, shade, vertex } from "./shapes";

const DARK: Rgb = [0.13, 0.14, 0.16];
const TRUNK: Rgb = [0.36, 0.25, 0.16];
const YELLOW: Rgb = [0.93, 0.7, 0.12];
const RED: Rgb = [0.78, 0.18, 0.14];
const SKIN: Rgb = [0.88, 0.7, 0.55];

type Part = THREE.BufferGeometry;

/** A shipping container, its doors at one end, its middle at `x`, `y`, `z`. */
const crate = (x: number, y: number, z: number, tint: Rgb, w = 0.3): Part[] => [p(box(w, 0.13, 0.14, x, y, z), tint), p(box(w + 0.006, 0.11, 0.1, x, y, z), shade(tint, 0.72))];

/** A crane's hook: the carriage on the jib, the two falls (a unit long, stretched to the drop), and what hangs from them. Each about its own top. */
const HOOK = {
	carriage: (): Part[] => [p(box(0.14, 0.02, 0.1, 0, 0.02, 0), DARK)],
	falls: (): Part[] => [-0.08, 0.08].map((dx) => p(box(0.005, 1, 0.005, dx, -0.5, 0), DARK)),
	load: (): Part[] => [p(box(0.26, 0.014, 0.12, 0, 0, 0), YELLOW), ...crate(0, -0.075, 0, RED, 0.24)],
};

/** A person in a jacket of `jacket`, feet at 0. */
const figureParts = (jacket: Rgb): Part[] => [
	p(box(0.035, 0.1, 0.04, -0.025, 0.05, 0), DARK),
	p(box(0.035, 0.1, 0.04, 0.025, 0.05, 0), DARK),
	p(box(0.04, 0.02, 0.055, -0.025, 0.01, 0.008), TRUNK),
	p(box(0.04, 0.02, 0.055, 0.025, 0.01, 0.008), TRUNK),
	p(box(0.1, 0.12, 0.06, 0, 0.16, 0), jacket),
	p(box(0.025, 0.1, 0.03, -0.065, 0.16, 0), jacket),
	p(box(0.025, 0.1, 0.03, 0.065, 0.16, 0), jacket),
	p(box(0.026, 0.026, 0.03, -0.065, 0.1, 0), SKIN),
	p(box(0.026, 0.026, 0.03, 0.065, 0.1, 0), SKIN),
	p(box(0.102, 0.02, 0.062, 0, 0.108, 0), DARK),
	p(blob(0.045, 0, 0.265, 0, [1, 1, 1], 8, 6), SKIN),
	p(new THREE.CylinderGeometry(0.048, 0.048, 0.025, 8).translate(0, 0.3, 0), jacket),
	p(box(0.05, 0.008, 0.04, 0, 0.292, 0.05), jacket),
];

export const createModels = (scene: TessellateScene) => {
	/** What stands on a deck rides as the decks do. */
	const material = scene.shader(vertex(DECK_CHOP, DECK_LEAN), FRAGMENT);
	const shared = new Map<string, THREE.BufferGeometry>();
	const geometryFor = (key: string, make: () => Part[]) => {
		let made = shared.get(key);
		if (!made) {
			made = mergeGeometries(make());
			shared.set(key, made);
		}
		return made;
	};
	return {
		/** A person to stand on the decks: the colonist in yellow, visitors in other colours. */
		figure(tint: Rgb = [0.95, 0.72, 0.1]) {
			const mesh = scene.adopt(new THREE.Mesh(mergeGeometries(figureParts(tint)), material));
			// Small against what is built: a cabin is about four people high.
			mesh.scale.setScalar(0.42);
			return mesh;
		},
		/** A crane's hook for a part of the kit, `size` of a full-sized one: the carriage that runs along its jib, the falls under it (a unit long, to be stretched) and the crate on them. */
		craneHook(size: number) {
			const make = (kind: keyof typeof HOOK) => {
				const mesh = scene.adopt(new THREE.Mesh(geometryFor(kind, HOOK[kind]), material));
				mesh.scale.setScalar(size);
				return mesh;
			};
			return { carriage: make("carriage"), falls: make("falls"), load: make("load") };
		},
		drop: (mesh: THREE.Mesh) => scene.drop(mesh),
		/** Lets go of what these models share: the view is going to another base. The meshes themselves are dropped by whoever took them. */
		dispose() {
			for (const made of shared.values()) made.dispose();
			shared.clear();
			material.dispose();
		},
	};
};
