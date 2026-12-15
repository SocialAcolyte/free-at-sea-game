/**
 * What the placement rules (`src/game/terrain/place.ts`) lay round a point, shown in the lab: as cones, one a thing
 * in its kind's colour and as big as it was laid (a floor under the size, so a shell can be found), or as the game's
 * own models (`flora.ts`) where it has one, a stand-in where it has not. The rules are run in the game's own chunks
 * and groups (scenery's trees and outcrops in tiles of 32, the scatter's by model in squares of 4), so what is shown
 * is what the game lays; the rules the game does not lay yet are run together in squares of 8.
 *
 * Laying is spread over frames (`step`), nearest chunks first, and kept: moving back over ground already laid costs nothing.
 */
import * as THREE from "three";
import { Batch, flora, type FloraId } from "@/game/flora";
import { FRAGMENT, STILL, STILL_MANY } from "@/game/shapes";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { GAPS, placeIn, RULES, scatterKinds } from "@/game/terrain/place";
import type { Placed, Terrain } from "@/game/terrain/types";
import { clarified, labUniforms, MARKER_FRAGMENT } from "./look";

type Rgb = readonly [number, number, number];

/** How a kind is shown: cones or the game's models. */
export type Show = "off" | "cones" | "models";

/** A colour a kind, by family: trees green, stone grey, the strand sandy, grasses yellow-green, the reef warm, the deep cool. */
export const KIND_RGB: Readonly<Record<string, Rgb>> = {
	palm: [0.2, 0.85, 0.35],
	jungle: [0.05, 0.55, 0.2],
	broadleaf: [0.45, 0.75, 0.15],
	conifer: [0.1, 0.42, 0.32],
	outcrop: [0.42, 0.42, 0.5],
	boulder: [0.7, 0.7, 0.75],
	shrub: [0.6, 0.85, 0.3],
	mangrove: [0.25, 0.6, 0.5],
	driftwood: [0.62, 0.42, 0.24],
	wrack: [0.45, 0.35, 0.12],
	shells: [1, 0.95, 0.85],
	beachGrass: [0.9, 0.85, 0.35],
	duneGrass: [0.95, 0.7, 0.25],
	reeds: [0.6, 0.6, 0.2],
	fern: [0.2, 0.95, 0.6],
	meadow: [0.75, 0.95, 0.35],
	tundra: [0.75, 0.55, 0.7],
	cliffTuft: [0.95, 0.5, 0.75],
	stones: [0.55, 0.5, 0.45],
	kelp: [0.55, 0.45, 0.05],
	tableCoral: [1, 0.55, 0.2],
	branchCoral: [1, 0.3, 0.3],
	brainCoral: [0.95, 0.75, 0.45],
	seaFan: [0.75, 0.3, 0.95],
	sponge: [1, 0.95, 0.2],
	seagrass: [0.15, 0.85, 0.75],
	rubble: [0.9, 0.9, 0.95],
};
export const kindRgb = (kind: string): Rgb => KIND_RGB[kind] ?? [1, 0, 1];

/** The game's model a kind is shown with, and how it is sized from what the rule laid: `w` the width the rule's size is (else `k` times the model as made), `tall` its height for its width. */
interface Look {
	id: FloraId;
	k?: number;
	w?: number;
	tall?: number;
	pick?: number;
	tone?: Rgb | number;
	/** Not the game's model for this kind (the game has none, or lays it with a model of the scatter's own). */
	stand?: boolean;
}
/** The models, kind by kind: scenery's own choices for its kinds (`GEN_FLORA`), the nearest model the land has for the rest. */
export const LOOKS: Readonly<Record<string, Look>> = {
	palm: { id: "palm", k: 1.8 },
	jungle: { id: "jungle", k: 1.6 },
	broadleaf: { id: "oak", k: 1.6 },
	conifer: { id: "pine", k: 1.7 },
	mangrove: { id: "mangrove", k: 1.4 },
	outcrop: { id: "boulder", k: 1.6, tone: [0.5, 0.45, 0.4] },
	reeds: { id: "reeds", k: 1 },
	wrack: { id: "wrack", k: 1 },
	boulder: { id: "boulder", w: 0.51, tone: [0.5, 0.45, 0.4], stand: true },
	shrub: { id: "bush", w: 0.3, tone: [0.3, 0.5, 0.25], stand: true },
	driftwood: { id: "driftwood", w: 0.62, stand: true },
	shells: { id: "shells", w: 0.18, stand: true },
	beachGrass: { id: "tuft", w: 0.096, tall: 0.35, stand: true },
	duneGrass: { id: "marram", w: 0.366, stand: true },
	meadow: { id: "tuft", w: 0.096, tall: 0.35, stand: true },
	cliffTuft: { id: "thrift", w: 0.2, stand: true },
	fern: { id: "fern", k: 1, stand: true },
	tundra: { id: "tundra", w: 0.42, stand: true },
	stones: { id: "pebbles", k: 1, stand: true },
	kelp: { id: "giantKelp", w: 1, stand: true },
	tableCoral: { id: "tableCoral", w: 1.07, stand: true },
	branchCoral: { id: "coral", w: 0.41, pick: 1, stand: true },
	brainCoral: { id: "coral", w: 0.41, pick: 0, tone: [0.95, 0.85, 0.6], stand: true },
	seaFan: { id: "coral", w: 0.41, pick: 2, tall: 2.2, stand: true },
	sponge: { id: "sponge", w: 0.81, stand: true },
	seagrass: { id: "kelp", w: 1.2, tall: 1.4, tone: [0.7, 1.1, 0.8], stand: true },
	rubble: { id: "rubble", w: 0.91, stand: true },
};

/** A group of kinds laid together in one call, as the game lays them, in chunks of `chunk` units. */
export interface Group {
	kinds: readonly string[];
	chunk: number;
	/** Who lays it in the game. */
	by: string;
}
/** Scenery's own kinds under `?terrain=gen` (its `GEN_FLORA`): built into the land in tiles of 32. */
const SCENERY_KINDS = ["palm", "jungle", "broadleaf", "conifer", "mangrove", "outcrop", "reeds", "wrack"];
/** The scatter's models (scatter.ts `Model`), each laid by its own rule kinds in squares of 4. */
const SCATTER_MODELS = ["grass", "fern", "pebbles", "shrub", "boulder", "driftwood"] as const;
export const GROUPS: readonly Group[] = (() => {
	const groups: Group[] = [{ kinds: SCENERY_KINDS, chunk: 32, by: "scenery" }];
	for (const model of SCATTER_MODELS) groups.push({ kinds: scatterKinds(model), chunk: 4, by: `scatter (${model})` });
	const laid = new Set(groups.flatMap((g) => g.kinds));
	groups.push({ kinds: RULES.map((r) => r.kind).filter((k) => !laid.has(k)), chunk: 8, by: "not laid in the game yet" });
	return groups;
})();
/** Who lays each kind in the game, and what stands in for a missing model (`GAPS`). */
export const KIND_INFO: Readonly<Record<string, { by: string; gap?: string; seabed: boolean }>> = Object.fromEntries(
	RULES.map((rule) => [rule.kind, { by: GROUPS.find((g) => g.kinds.includes(rule.kind))?.by ?? "", gap: GAPS[rule.kind], seabed: rule.height[1] <= 0 }]),
);

export interface Filter {
	show: Show;
	land: boolean;
	seabed: boolean;
	/** The kinds shown (all, if null). */
	kinds: ReadonlySet<string> | null;
	/** Cones are at least this big, and this many times as big as what they stand for. */
	least: number;
	size: number;
	/** Heights drawn this many times as high (as the ground is). */
	lift: number;
	/** Only what lies where this says (the slice's far side), if given. */
	keep?: (x: number, z: number) => boolean;
}

/** The chunks a group needs over a square round a point, nearest first. */
const chunksOver = (chunk: number, x0: number, z0: number, x1: number, z1: number, cx: number, cz: number) => {
	const out: [number, number, number][] = [];
	for (let j = Math.floor(z0 / chunk); j <= Math.floor(z1 / chunk); j++)
		for (let i = Math.floor(x0 / chunk); i <= Math.floor(x1 / chunk); i++) out.push([i * chunk, j * chunk, Math.hypot((i + 0.5) * chunk - cx, (j + 0.5) * chunk - cz)]);
	return out.sort((a, b) => a[2] - b[2]);
};

export const createPlacing = (scene: TessellateScene) => {
	let terrain: Terrain | null = null;
	/** What each chunk of each group laid: by `group:x:z`. */
	const laid = new Map<string, Placed[]>();
	/** The chunks wanted now, in order; and how many of them are done. */
	let wanted: { key: string; group: Group; x: number; z: number }[] = [];
	let next = 0;
	let dirty = false;
	let shownAt = 0;
	let filter: Filter = { show: "cones", land: true, seabed: true, kinds: null, least: 0.08, size: 1, lift: 1 };
	/** Counts of what is shown, kind by kind. */
	let counts: Record<string, number> = {};
	let shownTotal = 0;

	const own = { uTrue: labUniforms.uTrue, uClear: labUniforms.uClear, uContour: labUniforms.uContour, uPop: labUniforms.uPop };
	const coneMaterial = scene.shader(STILL_MANY, MARKER_FRAGMENT, own);
	const modelMaterial = scene.shader(STILL, clarified(FRAGMENT), own);
	const cone = new THREE.ConeGeometry(0.3, 1, 7, 1).translate(0, 0.5, 0);
	let cones: THREE.InstancedMesh | null = null;
	let models: THREE.Mesh | null = null;

	const drop = () => {
		for (const mesh of [cones, models]) {
			if (!mesh) continue;
			scene.drop(mesh);
			mesh.geometry.dispose();
			if (mesh === cones) (mesh as THREE.InstancedMesh).dispose();
		}
		cones = models = null;
	};

	/** Everything laid in the wanted chunks so far that the filter lets through. */
	const passing = () => {
		const out: Placed[] = [];
		for (let n = 0; n < next && n < wanted.length; n++) {
			const list = laid.get((wanted[n] as { key: string }).key);
			if (!list) continue;
			for (const p of list) {
				if (filter.kinds && !filter.kinds.has(p.kind)) continue;
				if (p.y >= 0 ? !filter.land : !filter.seabed) continue;
				if (filter.keep && !filter.keep(p.x, p.z)) continue;
				out.push(p);
			}
		}
		return out;
	};

	const rebuild = () => {
		dirty = false;
		shownAt = performance.now();
		drop();
		counts = {};
		const all = filter.show === "off" ? [] : passing();
		shownTotal = all.length;
		for (const p of all) counts[p.kind] = (counts[p.kind] ?? 0) + 1;
		if (!all.length) return;
		if (filter.show === "cones") {
			const geometry = cone.clone();
			const tint = new Float32Array(all.length * 3);
			geometry.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
			const mesh = new THREE.InstancedMesh(geometry, coneMaterial, all.length);
			const m = new THREE.Matrix4();
			const [at, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
			all.forEach((p, n) => {
				const s = Math.max(p.scale, filter.least) * filter.size;
				// A tree's cone is as tall as the tree; a low thing's is at least as tall as it is wide, so it shows.
				mesh.setMatrixAt(n, m.compose(at.set(p.x, p.y * filter.lift, p.z), turn, size.set(s, s * 1.6, s)));
				const c = kindRgb(p.kind);
				tint.set(c, n * 3);
			});
			mesh.instanceMatrix.needsUpdate = true;
			cones = scene.adopt(mesh);
			return;
		}
		const batch = new Batch();
		for (const p of all) {
			const look = LOOKS[p.kind];
			if (!look) continue;
			const model = flora(look.id, look.pick ?? p.seed);
			let s = look.w ? p.scale / look.w : p.scale * (look.k ?? 1);
			let tall = s * (look.tall ?? 1) * (0.9 + (0.2 * ((p.seed >>> 3) % 100)) / 100);
			// Kelp is as tall as the water lets it be, up to the size the rule gave it.
			if (p.kind === "kelp") {
				tall = Math.min(p.scale, Math.max(0.3, -p.y - 0.15));
				s = tall * 0.6;
			}
			const tone = look.tone ?? 1;
			const vary = 0.88 + 0.24 * ((p.seed % 97) / 97);
			batch.put(model, p.x, p.y * filter.lift - 0.02 * s, p.z, p.turn, s, tall, typeof tone === "number" ? tone * vary : [tone[0] * vary, tone[1] * vary, tone[2] * vary]);
		}
		models = scene.adopt(new THREE.Mesh(batch.geometry(), modelMaterial));
	};

	return {
		/** A new sea: everything laid is forgotten. */
		reset(next_: Terrain) {
			terrain = next_;
			laid.clear();
			wanted = [];
			next = 0;
			dirty = true;
		},
		/**
		 * The ground wanted laid: a square `reach` each way round (`cx`, `cz`), and a strip `band` wide along a line from
		 * `a` to `b` (the slice), if given.
		 */
		want(cx: number, cz: number, reach: number, line?: { ax: number; az: number; bx: number; bz: number; band: number }) {
			const out: typeof wanted = [];
			const seen = new Set<string>();
			const add = (x0: number, z0: number, x1: number, z1: number) => {
				for (const group of GROUPS)
					for (const [x, z] of chunksOver(group.chunk, x0, z0, x1, z1, cx, cz)) {
						const key = `${GROUPS.indexOf(group)}:${x}:${z}`;
						if (seen.has(key)) continue;
						seen.add(key);
						out.push({ key, group, x, z });
					}
			};
			add(cx - reach, cz - reach, cx + reach, cz + reach);
			if (line) {
				// The strip in squares along the line.
				const length = Math.hypot(line.bx - line.ax, line.bz - line.az);
				const steps = Math.max(1, Math.ceil(length / 8));
				for (let n = 0; n <= steps; n++) {
					const [x, z] = [line.ax + ((line.bx - line.ax) * n) / steps, line.az + ((line.bz - line.az) * n) / steps];
					add(x - line.band, z - line.band, x + line.band, z + line.band);
				}
			}
			// The laid first, so what is there already shows at once; then the rest, nearest first.
			out.sort((a, b) => Number(laid.has(b.key)) - Number(laid.has(a.key)));
			wanted = out;
			next = 0;
			dirty = true;
		},
		filter(next_: Partial<Filter>) {
			filter = { ...filter, ...next_ };
			dirty = true;
		},
		get settings(): Readonly<Filter> {
			return filter;
		},
		/** Lays for up to `budget` milliseconds; shows what is laid when done, and now and then while laying. Returns whether all is laid. */
		step(budget: number) {
			const start = performance.now();
			while (next < wanted.length && performance.now() - start < budget) {
				const job = wanted[next] as (typeof wanted)[number];
				if (!laid.has(job.key) && terrain) laid.set(job.key, placeIn(terrain, job.x, job.z, job.group.chunk, job.group.kinds));
				next++;
				dirty = true;
			}
			const done = next >= wanted.length;
			if (dirty && (done || performance.now() - shownAt > 400)) rebuild();
			return done && !dirty;
		},
		/** What is laid, and passes the filter, within `band` of the line from `a` to `b`: for the slice's profile. */
		along(ax: number, az: number, bx: number, bz: number, band: number) {
			const [dx, dz] = [bx - ax, bz - az];
			const length = Math.hypot(dx, dz) || 1;
			const [ux, uz] = [dx / length, dz / length];
			const out: { p: Placed; t: number; off: number }[] = [];
			for (const p of passing()) {
				const t = (p.x - ax) * ux + (p.z - az) * uz;
				const off = -(p.x - ax) * uz + (p.z - az) * ux;
				if (t >= 0 && t <= length && Math.abs(off) <= band) out.push({ p, t, off });
			}
			return out;
		},
		/** What is shown: kind by kind, and in all; and how far the laying has got. */
		stats: () => ({ counts, total: shownTotal, done: next, of: wanted.length }),
		/** The thing shown nearest a point, within `reach`. */
		nearest(x: number, z: number, reach: number) {
			let [best, bestD] = [null as Placed | null, reach];
			for (const p of passing()) {
				const d = Math.hypot(p.x - x, p.z - z);
				if (d < bestD) [best, bestD] = [p, d];
			}
			return best;
		},
	};
};
export type Placing = ReturnType<typeof createPlacing>;
