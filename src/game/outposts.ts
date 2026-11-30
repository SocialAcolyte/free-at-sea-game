/**
 * The other bases, seen from the one being played: each a low silhouette of its decks and what stands on them, where
 * it lies on the world's water. Nothing here is simulated: a base is drawn from its save.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FREEBOARD } from "@/lab/tessellate/layout";
import type { TessellateScene } from "@/lab/tessellate/scene";
import type { BaseRecord } from "./bases";
import { box, cone, FRAGMENT, gable, LAMP, painted, post, type Rgb, vertex, WINDOW } from "./shapes";

const SQRT3 = Math.sqrt(3);
const HULL: Rgb = [0.5, 0.53, 0.56];
const DECK: Rgb = [0.78, 0.76, 0.7];
const WALL: Rgb = [0.9, 0.86, 0.78];
const ROOF: Rgb = [0.7, 0.3, 0.2];
const GREEN: Rgb = [0.3, 0.52, 0.24];
const WATER: Rgb = [0.16, 0.42, 0.56];
const DARK: Rgb = [0.14, 0.15, 0.17];
const STEEL: Rgb = [0.42, 0.46, 0.5];
const PANEL: Rgb = [0.1, 0.16, 0.3];
const WOOD: Rgb = [0.6, 0.46, 0.3];
const p = painted;

/** What stands on a deck, in a few blocks, with its foot at height `y`. */
const block = (use: string, level: number, x: number, y: number, z: number): THREE.BufferGeometry[] => {
	const tall = 0.75 + 0.3 * level;
	if (use === "house") return [p(box(0.9, tall * 0.6, 0.8, x, y + tall * 0.3, z), WALL), p(gable(1.0, 0.35, 0.9, x, y + tall * 0.6, z), ROOF), p(box(0.5, 0.14, 0.82, x, y + tall * 0.35, z), WINDOW)];
	if (use === "grass" || use === "farm") return [p(post(0.8, 0.06, x, y + 0.03, z, 6), GREEN), ...(use === "grass" ? [p(cone(0.22, 0.5, x + 0.2, y + 0.3, z - 0.1, 6), GREEN)] : [])];
	if (use === "fish") return [p(post(0.7, 0.05, x, y + 0.03, z, 6), WATER)];
	if (use === "solar") return [p(box(1.1, 0.06, 0.9, x, y + 0.2, z), PANEL), p(box(0.1, 0.2, 0.1, x, y + 0.1, z), STEEL)];
	if (use === "wind" || use === "comms" || use === "lighthouse") return [p(post(0.07, 1.6 + 0.3 * level, x, y + 0.8 + 0.15 * level, z, 6), use === "lighthouse" ? WALL : STEEL), p(box(0.3, 0.2, 0.3, x, y + 1.7 + 0.3 * level, z), use === "lighthouse" ? LAMP : DARK)];
	if (use === "mine") return [p(cone(0.6, 0.6, x, y + 0.3, z, 6), DARK), p(box(0.16, 1.0, 0.16, x + 0.3, y + 0.5, z), STEEL)];
	if (use === "factory") return [p(box(1.1, 0.6, 0.9, x, y + 0.3, z), STEEL), p(post(0.1, 1.2, x + 0.3, y + 0.8, z + 0.2, 6), DARK)];
	if (use === "port") return [p(box(0.6, 0.4, 0.5, x - 0.2, y + 0.2, z), WALL), p(box(0.1, 1.2, 0.1, x + 0.35, y + 0.6, z), ROOF), p(box(0.9, 0.08, 0.08, x + 0.1, y + 1.2, z), ROOF)];
	if (use === "street" || use === "dock" || use === "bare") return [];
	return [p(box(0.9, 0.5 + 0.15 * level, 0.8, x, y + 0.25 + 0.075 * level, z), WALL), p(box(0.95, 0.06, 0.85, x, y + 0.53 + 0.15 * level, z), DARK)];
};

/** A base's decks and builds as one mesh, laid out round its founding site. */
const silhouette = (record: BaseRecord) => {
	const save = record.save;
	const uses = new Map(save?.uses ?? []);
	const levels = new Map(save?.levels ?? []);
	// A base nobody has played yet is its quay and one deck.
	const berths: (readonly [number, number, number, number])[] = save?.berths ?? [
		[-1, 0, 0, 0],
		[-2, 1, 0, 0],
	];
	const parts: THREE.BufferGeometry[] = [];
	berths.forEach(([i, q, r], n) => {
		const [x, z] = [SQRT3 * (q + r / 2), 1.5 * r];
		const use = (uses.get(i) as string | undefined) ?? (save ? "bare" : n === 0 ? "port" : "bare");
		if (use === "dock") parts.push(p(box(1.6, 0.08, 0.7, x, 0.1, z), WOOD));
		else parts.push(p(post(use === "street" ? 0.45 : 0.95, FREEBOARD + 0.5, x, (FREEBOARD - 0.5) / 2, z, 6), use === "street" ? DECK : HULL), p(post(use === "street" ? 0.42 : 0.9, 0.03, x, FREEBOARD + 0.015, z, 6), DECK));
		parts.push(...block(use, levels.get(i) ?? 1, x, FREEBOARD, z));
	});
	for (const [under] of save?.uppers ?? []) {
		const slot = berths.find(([i]) => i === under);
		if (!slot) continue;
		const [x, z] = [SQRT3 * (slot[1] + slot[2] / 2), 1.5 * slot[2]];
		parts.push(p(post(0.92, 0.06, x, FREEBOARD + 1, z, 6), DECK), ...[0, 1, 2, 3, 4, 5].map((n) => p(box(0.06, 1, 0.06, x + 0.85 * Math.cos(n * 1.047 + 0.52), FREEBOARD + 0.5, z + 0.85 * Math.sin(n * 1.047 + 0.52)), STEEL)));
		const above = 100000 + under;
		parts.push(...block((uses.get(above) as string | undefined) ?? "bare", levels.get(above) ?? 1, x, FREEBOARD + 1.05, z));
	}
	// A flag at the quay, so a base reads as one from far off.
	parts.push(p(post(0.04, 2.6, 0.5, FREEBOARD + 1.3, 0.4, 5), DARK), p(box(0.7, 0.4, 0.04, 0.87, FREEBOARD + 2.35, 0.4), [0.94, 0.72, 0.12]));
	return mergeGeometries(parts);
};

export const createOutposts = (scene: TessellateScene) => {
	const material = scene.shader(vertex(0, 0), FRAGMENT);
	const marks = new Map<number, { mesh: THREE.Mesh; x: number; z: number }>();
	return {
		/** Draws base `n` at its place in the world. */
		set(n: number, record: BaseRecord) {
			const old = marks.get(n);
			if (old) {
				scene.drop(old.mesh);
				old.mesh.geometry.dispose();
			}
			const mesh = scene.adopt(new THREE.Mesh(silhouette(record), material));
			const [dx, dz] = record.save?.drift ?? [0, 0];
			marks.set(n, { mesh, x: record.at.x + dx, z: record.at.z + dz });
		},
		/** Slides them with the world under a town that has drifted `dx`, `dz`. */
		shift(dx: number, dz: number) {
			for (const mark of marks.values()) mark.mesh.position.set(mark.x - dx, 0, mark.z - dz);
		},
		dispose() {
			for (const mark of marks.values()) {
				scene.drop(mark.mesh);
				mark.mesh.geometry.dispose();
			}
			marks.clear();
			material.dispose();
		},
	};
};
