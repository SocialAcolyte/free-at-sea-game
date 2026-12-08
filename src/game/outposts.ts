/**
 * The other bases, seen from the one being played. Each is drawn from its save's kit (works.ts): every structure
 * where its frame puts it, every part in its cell, as one mesh. Seen from away a part is its mass, painted as it is
 * painted: a floor a floor, a wall a wall a storey high, a panel a panel, a lamp lit by the scene's own night. Far too
 * coarse to stand on, and meant to be: from sixty-odd units off it reads as a base, and it is one draw call. Drawn
 * `whole`, each part is the kit's own model instead (kit.ts), for a base that is come right up to. A flag over the
 * middle says from far off that somebody lives there. Nothing here is simulated; a base is drawn again when its
 * record changes, which is when the player leaves it.
 *
 * A base that has never been played is the starter raft (migrate.ts `STARTER_RAFT`), laid where it was founded.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import type { BaseRecord } from "./bases";
import { BLOCK, type BlockSave, COLOURS, DECK_Y, type PartId, partOf, RISE } from "./blocks";
import { KIT, kitBaked } from "./kit";
import { STARTER_RAFT } from "./migrate";
import { box, DECK_CHOP, DECK_LEAN, FRAGMENT, LAMP, painted, post, type Rgb, riding, vertexRiding, WINDOW } from "./shapes";
import { type Frame, migrateWorks, toWorld, type WorksSave } from "./works";

const DARK: Rgb = [0.14, 0.15, 0.17];
const STEEL: Rgb = [0.42, 0.46, 0.5];
const PANEL: Rgb = [0.1, 0.16, 0.3];
const LEAF: Rgb = [0.3, 0.52, 0.24];
const FLAG: Rgb = [0.94, 0.72, 0.12];
/** What a part is painted when its own colours are not to be had (a part this game does not know yet). */
const PLAIN: Rgb = [0.86, 0.84, 0.78];
const p = painted;
const B = BLOCK;
const T = 0.016;

type Model = (style?: number) => { paint: THREE.BufferGeometry[]; fixed: THREE.BufferGeometry[]; glass?: THREE.BufferGeometry[]; own: Rgb };
/** The kit's model of a part, if this game has one for it. */
const kitFor = (id: string): Model | undefined => (partOf(id) ? (KIT as Partial<Record<string, Model>>)[id] : undefined);

/** A part's own paint, from the kit's model of it (made once a kind and style, and let go). */
const owns = new Map<string, Rgb>();
const ownOf = (id: string, style: number): Rgb => {
	const key = `${id}:${style}`;
	let own = owns.get(key);
	if (!own) {
		const make = kitFor(id);
		if (!make) own = PLAIN;
		else {
			const made = make(style);
			own = made.own;
			for (const g of [...made.paint, ...made.fixed, ...(made.glass ?? [])]) g.dispose();
		}
		owns.set(key, own);
	}
	return own;
};
/** What a part is painted: the builder's paint, or its own. */
const paintOf = (id: string, colour: number, style: number): Rgb => (COLOURS[colour]?.tint as Rgb | null | undefined) ?? ownOf(id, style);

/** A lamp's head: lit by the scene at night. */
const lit = (x: number, y: number, z: number, size = 0.03) => p(box(size, size, size, x, y + size / 2, z), LAMP);
/**
 * A part as its mass, about the middle of its cell's foot, facing +z (an edge part stands along the +z edge), as
 * kit.ts draws them. What it is decides its shape; the paint is what it is painted.
 */
const massOf = (id: string, tint: Rgb, style: number): THREE.BufferGeometry[] => {
	const edge = B / 2 - T / 2;
	switch (id) {
		case "floor":
			return [p(box(B, 0.02, B, 0, 0.01, 0), tint)];
		case "wall":
		case "hull":
		case "lock":
			return [p(box(B, RISE, T, 0, RISE / 2, edge), tint)];
		case "window":
			// A lit pane in the wall: the scene brings it up after dark.
			return [p(box(B, RISE, T, 0, RISE / 2, edge), tint), p(box(B * 0.5, RISE * 0.3, T * 1.4, 0, RISE * 0.55, edge), WINDOW)];
		case "door":
			return [p(box(B, RISE, T, 0, RISE / 2, edge), tint), p(box(B * 0.4, RISE * 0.7, T * 1.4, 0, RISE * 0.35, edge), DARK)];
		case "glass":
			return [p(box(B, RISE, T, 0, RISE / 2, edge), [0.62, 0.9, 0.95])];
		case "rail":
			return [p(box(B, RISE * 0.36, T * 0.6, 0, RISE * 0.18, edge), tint)];
		case "roof":
			// Solar tiles are a panel; any other roof its tiles, a slope's height under its ridge.
			return [p(box(B, RISE * 0.5, B, 0, RISE * 0.25, 0), style === 4 ? PANEL : tint)];
		case "stair":
			return [p(box(B * 0.7, RISE * 0.5, B, 0, RISE * 0.25, 0), tint)];
		case "float":
		case "ballast":
			return [p(box(B, RISE, B, 0, RISE / 2, 0), tint)];
		case "leg":
		case "post":
			return [p(post(0.012, RISE, 0, RISE / 2, 0, 5), tint)];
		case "lamp":
			return [p(post(0.006, RISE * 0.8, 0, RISE * 0.4, 0, 4), DARK), lit(0, RISE * 0.8, 0)];
		case "solar":
			return [p(box(0.008, RISE * 0.4, 0.008, 0, RISE * 0.2, 0), STEEL), p(box(B * 0.9, 0.008, B * 0.8, 0, RISE * 0.42, 0), PANEL)];
		case "wind":
			return [p(post(0.008, RISE * 2, 0, RISE, 0, 5), PLAIN), p(box(B * 0.9, 0.012, 0.012, 0, RISE * 2, 0.01), PLAIN), p(box(0.012, B * 0.9, 0.012, 0, RISE * 2, 0.01), PLAIN)];
		case "planter":
			return [p(box(B * 0.9, RISE * 0.2, B * 0.9, 0, RISE * 0.1, 0), tint), p(box(B * 0.8, RISE * 0.16, B * 0.8, 0, RISE * 0.28, 0), LEAF)];
		case "mussel":
		case "kelp":
			// Lines under the water: nothing shows from away.
			return [];
		case "awning":
			return [p(box(B, 0.01, B * 0.8, 0, RISE * 0.85, 0), tint)];
		case "bunk":
		case "table":
		case "bed":
			return [p(box(B * 0.85, RISE * 0.4, B * 0.85, 0, RISE * 0.2, 0), tint)];
		default: {
			// A machine, a tank, a dock, or a part this game does not know yet: a body to the height it stands, a lit lamp on the tall ones.
			const tall = id === "dock" ? RISE * 1.4 : id === "tank" || id === "battery" || id === "desal" ? RISE * 0.7 : RISE * 0.6;
			return [p(box(B * 0.85, tall, B * 0.85, 0, tall / 2, 0), tint), ...(tall > RISE ? [lit(0, tall, 0)] : [])];
		}
	}
};

/** The kit's own model of a part, painted, as one geometry: made once a kind, style and paint, and copied after. */
const models = new Map<string, THREE.BufferGeometry | null>();
const modelOf = (id: string, tint: Rgb, style: number): THREE.BufferGeometry | null => {
	const key = `${id}:${style}:${tint.join(",")}`;
	if (!models.has(key)) {
		const pieces = kitFor(id) ? kitBaked(id as PartId, tint, style) : [];
		const one = pieces.length ? mergeGeometries(pieces.map((g) => (g.index ? g.toNonIndexed() : g))) : null;
		for (const g of pieces) g.dispose();
		models.set(key, one);
	}
	return models.get(key)?.clone() ?? null;
};

/** A base's build: its structures, each with its frame and its parts. One never played is the starter raft where it was founded. */
const buildOf = (record: BaseRecord): WorksSave["s"] => {
	if (record.save) return migrateWorks(record.save.kit).s;
	const [x0, z0] = [Math.floor(record.at.x / B), Math.floor(record.at.z / B)];
	return [[0, 0, 0, 0, STARTER_RAFT.map<BlockSave[number]>(([x, y, z, ...rest]) => [x + x0, y, z + z0, ...rest])]];
};

/**
 * A base's kit as one mesh, about its founding site: the kit's cells are in the town's own frame, whose origin is
 * not the site, so everything is moved by the site to be drawn from there. All of it rides the swell at its middle,
 * as the grid rides as one piece in the base itself.
 */
const silhouette = (record: BaseRecord, whole = false) => {
	const parts: THREE.BufferGeometry[] = [];
	const [sx, sz] = [record.at.x, record.at.z];
	const turn = new THREE.Matrix4();
	const move = new THREE.Matrix4();
	let [minX, maxX, minZ, maxZ, top] = [Infinity, -Infinity, Infinity, -Infinity, DECK_Y];
	for (const [, fx, fz, yaw, rows] of buildOf(record)) {
		const frame: Frame = { x: fx, z: fz, yaw };
		for (const row of rows) {
			const [cx, cy, cz, id] = row;
			const [quarter, colour, style] = [Number(row[4] ?? 0), Number(row[5] ?? 0), Number(row[7] ?? 0)];
			const tint = paintOf(id, colour, style);
			const shapes = whole ? [modelOf(id, tint, style)].filter((g): g is THREE.BufferGeometry => g !== null) : massOf(id, tint, style);
			if (!shapes.length) continue;
			const at = toWorld(frame, (cx + 0.5) * B, (cz + 0.5) * B);
			const foot = DECK_Y + cy * RISE;
			turn.makeRotationY(yaw + (quarter * Math.PI) / 2);
			move.makeTranslation(at.x - sx, foot, at.z - sz).multiply(turn);
			for (const g of shapes) parts.push(g.applyMatrix4(move));
			[minX, maxX, minZ, maxZ] = [Math.min(minX, at.x - sx), Math.max(maxX, at.x - sx), Math.min(minZ, at.z - sz), Math.max(maxZ, at.z - sz)];
			top = Math.max(top, foot + RISE);
		}
	}
	// A flag over the middle, clear of the highest storey, so a base reads as one from far off; and a light at its head.
	const [mx, mz] = Number.isFinite(minX) ? [(minX + maxX) / 2, (minZ + maxZ) / 2] : [0, 0];
	const mast = Math.max(1.4, top + 0.6);
	parts.push(p(post(0.02, mast, mx, mast / 2, mz, 5), DARK), p(box(0.36, 0.2, 0.02, mx + 0.19, mast - 0.13, mz), FLAG), lit(mx, mast, mz, 0.07));
	for (const g of parts) riding(g, [mx, 0, mz]);
	const merged = mergeGeometries(parts);
	for (const g of parts) g.dispose();
	return merged;
};

/** `whole` draws each base with the kit's own models, part for part: for one that is come right up to. */
export const createOutposts = (scene: TessellateScene, whole = false) => {
	// As the base's own build rides: without the chop, leaning a little with the swell.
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
