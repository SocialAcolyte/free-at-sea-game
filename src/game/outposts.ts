/**
 * The other bases, seen from the one being played. Each is drawn from its save as one mesh: the footprint of its
 * decks, and on each deck the mass of what is built there at its real height (a house a house, a crane a crane, a
 * mast a mast), with lit windows and a lamp or two that the scene's own night brings up. Far too coarse to stand
 * on, and meant to be: from sixty-odd units off it reads as a town, and it is one draw call. Nothing here is
 * simulated; a base is drawn again when its record changes, which is when the player leaves it.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FREEBOARD } from "@/lab/tessellate/layout";
import type { TessellateScene } from "@/lab/tessellate/scene";
import type { BaseRecord } from "./bases";
import { deckParts, extentOf, type Side, UPPER_HEIGHT, upperDeck } from "./models";
import { box, cone, DECK_CHOP, DECK_LEAN, FRAGMENT, gable, LAMP, painted, post, type Rgb, riding, vertexRiding, WINDOW } from "./shapes";
import type { BuildId } from "./world";

const SQRT3 = Math.sqrt(3);
const HULL: Rgb = [0.5, 0.53, 0.56];
const DECK: Rgb = [0.78, 0.76, 0.7];
const WALL: Rgb = [0.93, 0.89, 0.8];
const ROOF: Rgb = [0.74, 0.3, 0.2];
const GREEN: Rgb = [0.3, 0.52, 0.24];
const WATER: Rgb = [0.16, 0.42, 0.56];
const DARK: Rgb = [0.14, 0.15, 0.17];
const STEEL: Rgb = [0.42, 0.46, 0.5];
const PANEL: Rgb = [0.1, 0.16, 0.3];
const WOOD: Rgb = [0.6, 0.46, 0.3];
const CRANE: Rgb = [0.86, 0.78, 0.3];
const CARGO: readonly Rgb[] = [[0.2, 0.55, 0.6], [0.75, 0.3, 0.25], [0.85, 0.65, 0.3]];
const p = painted;

/** How tall a build really stands at a level, from its own model: so the town's skyline is the town's. A build the model does not know is a storey. */
const tallOf = (use: string, level: number) => {
	try {
		const tall = extentOf(use as BuildId, level).height;
		return Number.isFinite(tall) && tall > 0.05 ? tall : 0.6;
	} catch {
		return 0.6;
	}
};
/** A lamp on a post: lit by the scene at night. */
const lamp = (x: number, y: number, z: number, size = 0.16) => [p(box(0.04, 0.5, 0.04, x, y + 0.25, z), DARK), p(box(size, size, size, x, y + 0.5 + size / 2, z), LAMP)];

/** What stands on a deck, as its mass: a few blocks to its real height, with its foot at height `y`. `n` varies the lamps so not every deck carries one. */
const block = (use: string, level: number, x: number, y: number, z: number, n: number): THREE.BufferGeometry[] => {
	if (use === "street" || use === "dock" || use === "bare") return n % 3 === 0 && use !== "bare" ? lamp(x + 0.3, y, z - 0.2, 0.12) : [];
	const tall = tallOf(use, level);
	if (use === "house") {
		const wall = tall * 0.66;
		return [
			p(box(1.0, wall, 0.86, x, y + wall / 2, z), WALL),
			p(gable(1.1, tall - wall, 0.96, x, y + wall, z), ROOF),
			// A lit band each side, big enough to carry.
			p(box(0.62, Math.min(0.2, wall * 0.4), 0.9, x, y + wall * 0.55, z), WINDOW),
			...(n % 2 === 0 ? lamp(x + 0.62, y, z + 0.5, 0.12) : []),
		];
	}
	if (use === "grass" || use === "farm" || use === "kelp") return [p(post(0.82, 0.06, x, y + 0.03, z, 6), GREEN), ...(use === "grass" ? [p(cone(0.26, tall * 0.8, x + 0.2, y + tall * 0.5, z - 0.1, 6), GREEN), p(cone(0.2, tall * 0.6, x - 0.3, y + tall * 0.4, z + 0.25, 6), GREEN)] : [p(box(1.0, 0.1, 0.12, x, y + 0.1, z - 0.3), GREEN), p(box(1.0, 0.1, 0.12, x, y + 0.1, z + 0.3), GREEN)])];
	if (use === "fish") return [p(post(0.72, 0.05, x, y + 0.03, z, 6), WATER), p(box(0.3, Math.max(0.2, tall * 0.5), 0.3, x - 0.5, y + Math.max(0.1, tall * 0.25), z), WOOD)];
	if (use === "solar") return [p(box(1.15, 0.06, 0.95, x, y + Math.max(0.2, tall * 0.7), z), PANEL), p(box(0.12, Math.max(0.2, tall * 0.7), 0.12, x, y + Math.max(0.1, tall * 0.35), z), STEEL)];
	if (use === "wind") return [p(post(0.06, tall * 0.8, x, y + tall * 0.4, z, 6), WALL), p(box(0.9, 0.07, 0.07, x, y + tall * 0.8, z), WALL), p(box(0.07, 0.9, 0.07, x, y + tall * 0.8, z), WALL), p(box(0.1, 0.1, 0.1, x, y + tall * 0.8, z + 0.06), LAMP)];
	if (use === "comms" || use === "station") return [p(box(0.5, 0.35, 0.5, x, y + 0.18, z), WALL), p(post(0.05, tall, x, y + tall / 2, z, 5), STEEL), p(box(0.14, 0.14, 0.14, x, y + tall, z), LAMP)];
	if (use === "lighthouse") return [p(post(0.3, tall * 0.85, x, y + tall * 0.425, z, 8), WALL), p(post(0.34, tall * 0.08, x, y + tall * 0.5, z, 8), ROOF), p(box(0.36, tall * 0.12, 0.36, x, y + tall * 0.91, z), LAMP), p(cone(0.3, tall * 0.08, x, y + tall, z, 8), ROOF)];
	if (use === "mine" || use === "rig") return [p(cone(0.6, tall * 0.4, x, y + tall * 0.2, z, 6), DARK), p(box(0.16, tall, 0.16, x + 0.3, y + tall / 2, z), STEEL), p(box(0.7, 0.08, 0.08, x + 0.1, y + tall * 0.9, z), STEEL)];
	if (use === "factory") return [p(box(1.15, tall * 0.5, 0.95, x, y + tall * 0.25, z), STEEL), p(gable(1.2, tall * 0.12, 1.0, x, y + tall * 0.5, z), DARK), p(post(0.1, tall, x + 0.32, y + tall / 2, z + 0.2, 6), DARK), p(box(0.7, 0.12, 0.98, x - 0.1, y + tall * 0.3, z), WINDOW)];
	if (use === "port") {
		const leg = tall * 0.72;
		return [
			...([[-0.3, -0.3], [-0.3, 0.3], [0.35, -0.3], [0.35, 0.3]] as const).map(([lx, lz]) => p(box(0.08, leg, 0.08, x + lx, y + leg / 2, z + lz), CRANE)),
			p(box(1.5, 0.1, 0.14, x + 0.3, y + leg, z), CRANE),
			p(box(0.3, 0.24, 0.3, x - 0.3, y + leg + 0.17, z), WALL),
			p(box(0.07, tall - leg, 0.07, x, y + leg + (tall - leg) / 2, z), CRANE),
			...CARGO.map((tint, k) => p(box(0.42, 0.22, 0.24, x + 0.1 + (k % 2) * 0.1, y + 0.11 + (k === 2 ? 0.22 : 0), z + (k === 1 ? 0.3 : -0.05)), tint)),
			p(box(0.14, 0.14, 0.14, x + 1.0, y + leg + 0.12, z), LAMP),
			...lamp(x - 0.6, y, z + 0.5),
		];
	}
	// Everything else (a hall, a school, a clinic, an aquarium, a drone pad): a body, a flat top, a lit band.
	const wall = Math.max(0.3, tall * 0.85);
	return [p(box(1.0, wall, 0.9, x, y + wall / 2, z), WALL), p(box(1.06, Math.max(0.06, tall - wall), 0.96, x, y + wall + Math.max(0.03, (tall - wall) / 2), z), DARK), p(box(0.7, Math.min(0.22, wall * 0.35), 0.94, x, y + wall * 0.55, z), WINDOW), ...(n % 2 ? lamp(x + 0.6, y, z - 0.5, 0.12) : [])];
};

/** A base's decks and builds as one mesh, laid out round its founding site. */
const silhouette = (record: BaseRecord, whole = false) => {
	const save = record.save;
	const uses = new Map(save?.uses ?? []);
	const levels = new Map(save?.levels ?? []);
	// A base nobody has played yet is its quay and one deck.
	const berths: (readonly [number, number, number, number])[] = save?.berths ?? [
		[-1, 0, 0, 0],
		[-2, 1, 0, 0],
	];
	const parts: THREE.BufferGeometry[] = [];
	// Each deck rides the swell under its own middle, as the town's own decks do: what has been put on since `from` is its.
	const ridesAt = (from: number, x: number, z: number) => {
		for (let k = from; k < parts.length; k++) riding(parts[k] as THREE.BufferGeometry, [x, 0, z]);
	};
	berths.forEach(([i, q, r], n) => {
		const [x, z] = [SQRT3 * (q + r / 2), 1.5 * r];
		const from = parts.length;
		const use = (uses.get(i) as string | undefined) ?? (save ? "bare" : n === 0 ? "port" : "bare");
		if (use === "dock") parts.push(p(box(1.6, 0.08, 0.7, x, 0.1, z), WOOD));
		else parts.push(p(post(use === "street" ? 0.45 : 0.95, FREEBOARD + 0.5, x, (FREEBOARD - 0.5) / 2, z, 6), use === "street" ? DECK : HULL), p(post(use === "street" ? 0.42 : 0.9, 0.03, x, FREEBOARD + 0.015, z, 6), DECK));
		if (!whole) {
			parts.push(...block(use, levels.get(i) ?? 1, x, FREEBOARD, z, n));
			return ridesAt(from, x, z);
		}
		// Drawn whole: the build as it is, and the rails, gates and walks its deck wears for what lies across each edge.
		const sides = EDGES.map(([dq, dr]): Side => {
			const next = berths.find(([, nq, nr]) => nq === q + dq && nr === r + dr);
			const beside = next ? ((uses.get(next[0]) as string | undefined) ?? "bare") : null;
			return beside === null ? "water" : beside === "street" ? "street" : beside === "grass" ? "park" : "deck";
		});
		parts.push(...deckParts(use, levels.get(i) ?? 1, i, sides).map((g) => g.translate(x, FREEBOARD, z)));
		ridesAt(from, x, z);
	});
	for (const [under] of save?.uppers ?? []) {
		const slot = berths.find(([i]) => i === under);
		if (!slot) continue;
		const [x, z] = [SQRT3 * (slot[1] + slot[2] / 2), 1.5 * slot[2]];
		const above = 100000 + under;
		const from = parts.length;
		if (whole) {
			const edge = (save?.uppers ?? []).find(([j]) => j === under)?.[1] ?? 0;
			parts.push(...upperDeck(1).map((g) => g.rotateY((-edge * Math.PI) / 3).translate(x, FREEBOARD, z)));
			parts.push(...deckParts((uses.get(above) as string | undefined) ?? "bare", levels.get(above) ?? 1, above, []).filter(() => uses.has(above)).map((g) => g.translate(x, FREEBOARD + UPPER_HEIGHT, z)));
			ridesAt(from, x, z);
			continue;
		}
		parts.push(p(post(0.92, 0.06, x, FREEBOARD + UPPER_HEIGHT, z, 6), DECK), ...[0, 2, 4].map((n) => p(box(0.07, UPPER_HEIGHT, 0.07, x + 0.85 * Math.cos(n * 1.047 + 0.52), FREEBOARD + UPPER_HEIGHT / 2, z + 0.85 * Math.sin(n * 1.047 + 0.52)), STEEL)));
		parts.push(...block((uses.get(above) as string | undefined) ?? "bare", levels.get(above) ?? 1, x, FREEBOARD + UPPER_HEIGHT + 0.03, z, under));
		ridesAt(from, x, z);
	}
	// A flag at the quay, clear of the tallest roof, so a base reads as one from far off; and a light at its head.
	const mast = Math.max(2.6, ...berths.map(([i], n) => tallOf((uses.get(i) as string | undefined) ?? (save ? "bare" : n === 0 ? "port" : "bare"), levels.get(i) ?? 1) + 0.7));
	const quay = berths[0] ?? [0, 0, 0, 0];
	const from = parts.length;
	if (!whole) parts.push(p(post(0.04, mast, 0.5, FREEBOARD + mast / 2, 0.4, 5), DARK), p(box(0.7, 0.4, 0.04, 0.87, FREEBOARD + mast - 0.25, 0.4), [0.94, 0.72, 0.12]), p(box(0.14, 0.14, 0.14, 0.5, FREEBOARD + mast + 0.07, 0.4), LAMP));
	ridesAt(from, SQRT3 * (quay[1] + quay[2] / 2), 1.5 * quay[2]);
	return mergeGeometries(parts);
};

/** Which berth lies across each of a deck's six edges: edge n faces n × 60° from +x toward +z. */
const EDGES = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const;

/** `whole` draws each town as it really is, build for build and rail for rail: for another player's town, which is come right up to. */
export const createOutposts = (scene: TessellateScene, whole = false) => {
	// As the town's own decks ride: without the chop, leaning a little with the swell.
	const material = scene.shader(vertexRiding(DECK_CHOP, DECK_LEAN), FRAGMENT);
	const marks = new Map<number, { mesh: THREE.Mesh; x: number; z: number }>();
	return {
		/** Draws base `n` at its place in the world. */
		set(n: number, record: BaseRecord) {
			const old = marks.get(n);
			if (old) {
				scene.drop(old.mesh);
				old.mesh.geometry.dispose();
			}
			const mesh = scene.adopt(new THREE.Mesh(silhouette(record, whole), material));
			mesh.name = whole ? "outpost:peer" : "outpost";
			const [dx, dz] = record.save?.drift ?? [0, 0];
			marks.set(n, { mesh, x: record.at.x + dx, z: record.at.z + dz });
		},
		/** Takes base `n` away. */
		clear(n: number) {
			const old = marks.get(n);
			if (!old) return;
			scene.drop(old.mesh);
			old.mesh.geometry.dispose();
			marks.delete(n);
		},
		/** For tests: each base drawn, where it lies in the world, how much there is of it and how tall it stands. */
		debug: () =>
			[...marks].map(([n, mark]) => {
				mark.mesh.geometry.computeBoundingBox();
				const box = mark.mesh.geometry.boundingBox;
				return { n, x: mark.x, z: mark.z, vertices: mark.mesh.geometry.getAttribute("position").count, height: box ? box.max.y : 0, width: box ? Math.max(box.max.x - box.min.x, box.max.z - box.min.z) : 0 };
			}),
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
