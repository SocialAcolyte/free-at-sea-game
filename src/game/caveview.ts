/**
 * What tunnels and caves look like: the faces of the rock round carved space (caves.ts), meshed by surface nets a
 * chunk at a time (nets.ts) and only in the chunks a stroke touched, flat-shaded and painted a face at a time like the
 * game's other models: each face the colour of the layer it is cut through (dig.ts `layerTint`), darker the deeper
 * it lies under the ground's top, where less of the day reaches.
 *
 * Only the faces between rock and carved space are drawn: the ground's own top stays the land's and the seabed's to
 * draw, so nothing is drawn twice where a tunnel opens to the day.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";
import type { Caves, Mouth } from "./caves";
import { CAVE } from "./caves";
import { LAYERS, layerTint } from "./dig";
import { surfaceNetsOwned } from "./nets";
import { STILL } from "./shapes";

// ── Mouths: the ground's own faces cut away where a tunnel opens ─────────────────────────────────────────────────────

/** How many mouths, nearest the eye first, cut the ground's faces at once. */
export const MOUTH_SLOTS = 24;
/** The mouths in the view's frame (xyz) and their reach (w, 0 for none): one array every cut material shares. */
const mouthUniform: THREE.IUniform<THREE.Vector4[]> = { value: Array.from({ length: MOUTH_SLOTS }, () => new THREE.Vector4()) };
/** Throws away a fragment inside any mouth. Names kept clear of the scene's and shapes.ts's. */
const MOUTH_CUT = `
uniform vec4 uCaveMouth[${MOUTH_SLOTS}];
void caveMouthCut(vec3 caveP) {
	for (int caveI = 0; caveI < ${MOUTH_SLOTS}; caveI++) {
		vec4 caveM = uCaveMouth[caveI];
		if (caveM.w > 0. && distance(caveP, caveM.xyz) < caveM.w) discard;
	}
}
`;
const MAIN = /void\s+main\s*\(\s*\)\s*\{/;
/**
 * Cuts the ground's own faces away inside the caves' mouths, so a tunnel can be seen into: for the land's and the
 * seabed's materials (scene.ts `shader`, whose fragment has `vWorld`), and the same in their twin for the sun's view,
 * so the shadow has the same hole. Call once on each, as it is made.
 */
export const cutCaveMouths = (material: THREE.ShaderMaterial) => {
	material.uniforms = { ...material.uniforms, uCaveMouth: mouthUniform };
	if (!MAIN.test(material.fragmentShader)) throw new Error("caveview.ts: no main() to cut the mouths in");
	material.fragmentShader = material.fragmentShader.replace(MAIN, `${MOUTH_CUT}\nvoid main() {\n\tcaveMouthCut(vWorld);`);
	material.needsUpdate = true;
	const twin = material.userData.depth as THREE.ShaderMaterial | undefined;
	if (twin && MAIN.test(twin.fragmentShader)) {
		twin.uniforms = material.uniforms;
		twin.fragmentShader = `${/varying\s+vec3\s+vWorld\s*;/.test(twin.fragmentShader) ? "" : "varying vec3 vWorld;\n"}${twin.fragmentShader.replace(MAIN, `${MOUTH_CUT}\nvoid main() {\n\tcaveMouthCut(vWorld);`)}`;
		twin.needsUpdate = true;
	}
	return material;
};
/**
 * Puts the mouths nearest a point of the world (the eye's) in the shared uniform, in the view's frame (the world
 * slid back by `dx`, `dz`).
 */
export const aimMouths = (mouths: readonly Mouth[], x: number, z: number, dx: number, dz: number) => {
	const near = mouths.length <= MOUTH_SLOTS ? mouths : [...mouths].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, MOUTH_SLOTS);
	mouthUniform.value.forEach((v, n) => {
		const m = near[n];
		if (m) v.set(m.x - dx, m.y, m.z - dz, m.r);
		else v.set(0, 0, 0, 0);
	});
	return near.length;
};
/** For tests: the mouths in the uniform now (those with a reach). */
export const mouthsAimed = () => mouthUniform.value.filter((v) => v.w > 0).length;

/** A chunk's faces: flat triangles (position, normal, paint and `cave` per corner), and the triangles before flattening. */
export interface CaveMesh {
	position: Float32Array;
	normal: Float32Array;
	/** The layer's own colour, unlit: the light is the shader's (`CAVE_FRAGMENT`). */
	tint: Float32Array;
	/** For the shader: how deep under the land's own height (units), how much ore is in the rock (0 to 1), and whether it is the ore-bearing rock (for the glints). */
	cave: Float32Array;
	/** The shared vertices and triangles the net made, for checks (closed, facing out of the rock). */
	nets: { positions: Float32Array; index: Uint32Array };
}

/** How dark a face `depth` units under the ground's top is: the day fades into a tunnel, but a lamp's worth stays. */
export const caveShade = (depth: number) => Math.max(0.28, 1 - 0.17 * Math.max(0, depth));

/** A number from 0 to 1 for a point, the same every time: where the rubble lies. */
const hash3 = (x: number, y: number, z: number, n: number) => {
	const v = Math.sin(x * 127.1 + y * 74.7 + z * 311.7 + n * 19.19) * 43758.5453;
	return v - Math.floor(v);
};
/** How much ore shows in the rock at `depth` (units under the land's own height): streaks in the stone, more in the ore-bearing rock. */
const oreIn = (depth: number, bed: number) => {
	const ore = (LAYERS[3] as (typeof LAYERS)[number]).top;
	const stone = (LAYERS[2] as (typeof LAYERS)[number]).top;
	if (depth < stone || depth >= bed - 0.01) return 0;
	return depth >= ore ? 1 : 0.35 * Math.min(1, (depth - stone) / 0.3);
};

/**
 * Meshes one chunk of the volume (`cx`, `cy`, `cz` in chunks), in the world's frame; null where no carved face lies.
 * The grid is sampled one point under the chunk and two over it so its faces meet its neighbours' exactly. A few
 * stones lie on the floor, broken off the roof.
 */
export const meshCaveChunk = (caves: Caves, cx: number, cy: number, cz: number): CaveMesh | null => {
	const { cell, chunk } = CAVE;
	const side = chunk + 3;
	const [i0, j0, k0] = [cx * chunk - 1, cy * chunk - 1, cz * chunk - 1];
	const field = new Float32Array(side * side * side);
	const under = new Uint8Array(side * side * side);
	const { top, bare, bedrock } = caves.ground;
	let carved = false;
	for (let k = 0; k < side; k++)
		for (let i = 0; i < side; i++) {
			const [x, z] = [(i0 + i) * cell, (k0 + k) * cell];
			const [t, floor] = [top(x, z), bare(x, z) - bedrock(x, z) + 0.004];
			for (let j = 0; j < side; j++) {
				const y = (j0 + j) * cell;
				const n = i + side * (j + side * k);
				const s = y - t;
				if (s >= 0 || y <= floor) {
					field[n] = s >= 0 ? s : Math.min(s, -1e-4);
					continue;
				}
				under[n] = 1;
				const d = caves.pointCarved(i0 + i, j0 + j, k0 + k);
				if (d < 0) carved = true;
				// Never exactly 0: a point on the surface is outside, as nets.ts reads it.
				const v = Math.max(s, -d);
				field[n] = v === 0 ? 1e-4 : v;
			}
		}
	if (!carved) return null;
	// Only a face between rock and carved space: its open side is under the ground's top.
	const nets = surfaceNetsOwned(field, side, [i0 * cell, j0 * cell, k0 * cell], cell, 1, chunk + 1, (_inside, outside) => under[outside] === 1);
	if (!nets.index.length) return null;
	const count = nets.index.length;
	const p = nets.positions;
	const sand = (LAYERS[0] as (typeof LAYERS)[number]).paint;
	// The rubble's corners, made as the floor's faces are gone through: nine numbers to a triangle, as the faces'.
	const stones: number[] = [];
	const stoneTris = (tri: readonly number[], r: number, g: number, b: number, depth: number, ore: number, deep: number) => {
		for (const [a, bb, c] of [
			[0, 1, 3],
			[1, 2, 3],
			[2, 0, 3],
		] as const) {
			const [ax, ay, az, bx, by, bz, qx, qy, qz] = [tri[a * 3]!, tri[a * 3 + 1]!, tri[a * 3 + 2]!, tri[bb * 3]!, tri[bb * 3 + 1]!, tri[bb * 3 + 2]!, tri[c * 3]!, tri[c * 3 + 1]!, tri[c * 3 + 2]!];
			let [nx, ny, nz] = [(by - ay) * (qz - az) - (bz - az) * (qy - ay), (bz - az) * (qx - ax) - (bx - ax) * (qz - az), (bx - ax) * (qy - ay) - (by - ay) * (qx - ax)];
			const len = Math.hypot(nx, ny, nz) || 1;
			[nx, ny, nz] = [nx / len, ny / len, nz / len];
			stones.push(ax, ay, az, bx, by, bz, qx, qy, qz, nx, ny, nz, r, g, b, depth, ore, deep);
		}
	};
	const [position, normal, tint, cave] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3)];
	for (let t = 0; t < count; t += 3) {
		const [a, b, c] = [nets.index[t]! * 3, nets.index[t + 1]! * 3, nets.index[t + 2]! * 3];
		const [ax, ay, az, bx, by, bz, qx, qy, qz] = [p[a]!, p[a + 1]!, p[a + 2]!, p[b]!, p[b + 1]!, p[b + 2]!, p[c]!, p[c + 1]!, p[c + 2]!];
		let [nx, ny, nz] = [(by - ay) * (qz - az) - (bz - az) * (qy - ay), (bz - az) * (qx - ax) - (bx - ax) * (qz - az), (bx - ax) * (qy - ay) - (by - ay) * (qx - ax)];
		const len = Math.hypot(nx, ny, nz) || 1;
		[nx, ny, nz] = [nx / len, ny / len, nz / len];
		const [mx, my, mz] = [(ax + bx + qx) / 3, (ay + by + qy) / 3, (az + bz + qz) / 3];
		const depth = Math.max(0, bare(mx, mz) - my);
		const bed = bedrock(mx, mz);
		const [r, g, bl] = layerTint(depth, bed, sand);
		const ore = oreIn(depth, bed);
		const deep = depth >= (LAYERS[3] as (typeof LAYERS)[number]).top && depth < bed - 0.01 ? 1 : 0;
		const o = t * 3;
		position.set([ax, ay, az, bx, by, bz, qx, qy, qz], o);
		for (let v = 0; v < 9; v += 3) {
			normal.set([nx, ny, nz], o + v);
			tint.set([r, g, bl], o + v);
			cave.set([depth, ore, deep], o + v);
		}
		// The floor (a face looking up into the open): here and there a stone fallen from the roof.
		if (ny > 0.75 && hash3(mx, my, mz, 1) < 0.05) {
			const s = 0.008 + 0.014 * hash3(mx, my, mz, 2);
			const turn = hash3(mx, my, mz, 3) * Math.PI * 2;
			const corner = (k: number) => [mx + Math.cos(turn + (k * Math.PI * 2) / 3) * s, my - s * 0.2, mz + Math.sin(turn + (k * Math.PI * 2) / 3) * s];
			const dark = 0.72 + 0.2 * hash3(mx, my, mz, 4);
			stoneTris([...corner(0), ...corner(1), ...corner(2), mx + s * 0.2, my + s * (0.7 + 0.5 * hash3(mx, my, mz, 5)), mz - s * 0.15], r * dark, g * dark, bl * dark, depth, ore, deep);
		}
	}
	if (!stones.length) return { position, normal, tint, cave, nets };
	// Faces and stones together, the stones' corners after the faces'.
	const more = stones.length / 18;
	const grow = (from: Float32Array) => {
		const to = new Float32Array(from.length + more * 9);
		to.set(from);
		return to;
	};
	const [P, Nn, T, C] = [grow(position), grow(normal), grow(tint), grow(cave)];
	for (let s = 0; s < more; s++) {
		const o = count * 3 + s * 9;
		const at = s * 18;
		P.set(stones.slice(at, at + 9), o);
		for (let v = 0; v < 9; v += 3) {
			Nn.set(stones.slice(at + 9, at + 12), o + v);
			T.set(stones.slice(at + 12, at + 15), o + v);
			C.set(stones.slice(at + 15, at + 18), o + v);
		}
	}
	return { position: P, normal: Nn, tint: T, cave: C, nets };
};

/** The tunnels' vertex shader: `STILL`'s, with what the rock is passed on for the light (`CaveMesh.cave`). */
const CAVE_VERTEX = STILL.replace("attribute vec3 aTint;", "attribute vec3 aTint;\nattribute vec3 aCave;\nvarying vec3 vCave;").replace("vTint = aTint;", "vTint = aTint;\n\tvCave = aCave;");
/**
 * The tunnels' light. Not the open sky's: the land's shader lights a face by the blue of the sky all round it, which
 * on a tunnel's walls, out of the sun, left nothing but that blue whatever the rock (clay, stone and ore alike came out
 * blue-grey). Here the day comes in at the mouths and fades within a few metres of them, greyed by the rock it comes
 * off on the way; beyond, it is dark but for a lamp carried at the eye, warm, and what flames are near. The rock shows
 * its layers; ore streaks it and, deep down, glints aquamarine; the walls are damp and shine where the lamp catches
 * them, and drops hang from the roof. Under the water it is the sea's blue-green, going dark into the hill.
 */
const CAVE_FRAGMENT = `
#define NIGHT_DARK .62
uniform vec4 uCaveMouth[${MOUTH_SLOTS}];
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;
varying vec3 vCave;

/* How much of the day reaches a point: near a mouth, all; a few metres in from it, little. */
float caveDay(vec3 p) {
	float open = 0.;
	for (int caveI = 0; caveI < ${MOUTH_SLOTS}; caveI++) {
		vec4 caveM = uCaveMouth[caveI];
		if (caveM.w > 0.) open = max(open, exp(-max(0., distance(p, caveM.xyz) - caveM.w) * 3.2));
	}
	return open;
}

void main() {
	vec3 V = normalize(cameraPosition - vWorld);
	vec3 N = normalize(vNormal);
	if (dot(N, V) < 0.) N = -N;
	float day = caveDay(vWorld);
	float lit = sunlit(vWorld, N);
	float sun = max(dot(N, uSunDir), 0.) * lit * day;
	// The day that comes in is the sky's, but greyed by the rock it has come off: not the open sky's blue all round.
	vec3 sky = mix(uHorizon, uZenith, .55) * (1. - .35 * uOvercast);
	vec3 bounce = mix(vec3(dot(sky, vec3(.3, .5, .2))), sky, .3) * (.6 + .4 * max(N.y, 0.)) * day;
	vec3 paint = min(vTint, 1.);
	// Ore in the rock: rusty streaks along its beds, more of them deep.
	float streak = smoothstep(.5, .95, sin(vCave.x * 61. + sin(vWorld.x * 9. + vWorld.z * 7.) * 1.6 + vWorld.y * 3.));
	paint = mix(paint, vec3(.5, .22, .12), streak * vCave.y * .75);
	vec3 col = paint * (uSunCol * sun * .66 + bounce * .75);
	col *= 1. - NIGHT_DARK * uNight;
	// Never quite black: the eye gets used to the dark.
	col += paint * .018;
	// The lamp carried at the eye: warm, and only where the day does not reach.
	vec3 toLamp = cameraPosition - vWorld;
	float far = length(toLamp);
	float dark = 1. - day * (1. - .85 * uNight);
	float lamp = dark * .5 / (1. + far * far * 9.) * smoothstep(2.2, .3, far);
	vec3 warm = vec3(1., .72, .44) * 1.3;
	col += paint * warm * lamp * (.3 + .7 * max(dot(N, toLamp / max(far, 1e-4)), 0.));
	// Damp: wet streaks down the walls that shine where the lamp or the day catches them.
	float damp = smoothstep(.2, .9, sin(vWorld.x * 31. + vWorld.z * 27. + sin(vWorld.y * 47.) * 2.));
	col += (warm * lamp + sky * day * .3) * pow(max(dot(N, V), 0.), 18.) * (.12 + .3 * damp) * (1. - .5 * step(.5, N.y));
	// Drops hanging from the roof.
	if (N.y < -.4) {
		vec2 cell = vWorld.xz * 150.;
		float h = hash21(floor(cell));
		float drop = step(.988, h) * smoothstep(.3, .1, length(fract(cell) - .5));
		col += vec3(.85, .9, 1.) * drop * (lamp * 1.6 + day * .25) * (.7 + .3 * sin(uTime * 2. + h * 50.));
	}
	// Aquamarine in the deep rock, glinting as the lamp moves over it.
	float gem = hash21(floor(vWorld.xz * 80. + vWorld.y * 33.));
	col += vec3(.3, .95, .82) * step(.993, gem) * vCave.z * (lamp * 3. + day * .5) * (.55 + .45 * sin(uTime * 3. + gem * 60. + far * 40.));
	// A flame or a lamp set down near by lights it.
	col += lamplit(paint, vWorld, N);
	// Under the water: blue-green, dimmer the deeper, and lost in the dark further into the hill.
	float sunk = (vWorld.y < uCalm * .82 ? swell(vWorld.xz, 1.).x : -1e3) - vWorld.y;
	if (sunk > 0.) {
		float deep = sunk * mix(.42, 1., uUnder);
		col *= mix(vec3(1.), vec3(.4, .8, .96), 1. - exp(-deep * .22)) * exp(-deep * .035);
		if (uUnder > .5) col = mix(murk() * (.55 + .45 * exp(vWorld.y * .12)) * (.08 + .92 * day), col, exp(-far * (.028 + (1. - day) * .9)));
	}
	gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1.);
}`;

/** How near the eye (units, 170 m) a natural cave's chunk is meshed, and the time a frame given to it (ms). */
export const LAZY_REACH = 14;
const LAZY_MS = 3;

/** The caves drawn: one mesh for them all, its chunks made again only where a stroke touched. */
export const createCaveView = (scene: TessellateScene, caves: Caves) => {
	const material = scene.shader(CAVE_VERTEX, CAVE_FRAGMENT, { uCaveMouth: mouthUniform });
	/** Each chunk's faces, kept apart so a stroke makes only its own chunks again; all drawn together as one mesh. */
	const parts = new Map<string, { position: Float32Array; normal: Float32Array; tint: Float32Array; cave: Float32Array }>();
	let mesh: THREE.Mesh | null = null;
	const slid = { x: 0, z: 0 };
	/** Where the mouths were last aimed from, and how many there were. */
	const aimed = { x: Infinity, z: Infinity, count: -1 };
	const aim = (force = false) => {
		const at = scene.camera.position;
		const [x, z] = [at.x + slid.x, at.z + slid.z];
		const all = caves.mouths();
		if (!force && all.length === aimed.count && Math.hypot(x - aimed.x, z - aimed.z) < 1) return;
		[aimed.x, aimed.z, aimed.count] = [x, z, all.length];
		aimMouths(all, x, z, slid.x, slid.z);
	};
	/**
	 * Chunks of the natural caves not yet meshed: made a few a frame as the eye nears them (`LAZY_REACH`), never at
	 * once on loading, where they came to a hundred and more chunks at a go.
	 */
	const pending = new Map<string, readonly [number, number, number]>();
	/** Where the eye was when no chunk waiting was near it: looked through again only once it has gone on a way. */
	const idle = { x: Infinity, y: Infinity, z: Infinity };
	const draw = (cx: number, cy: number, cz: number) => {
		const k = `${cx},${cy},${cz}`;
		pending.delete(k);
		const made = meshCaveChunk(caves, cx, cy, cz);
		if (made) parts.set(k, { position: made.position, normal: made.normal, tint: made.tint, cave: made.cave });
		else parts.delete(k);
	};
	/**
	 * Every chunk's faces in one geometry and one draw: drawn a chunk to a mesh, a few natural caves came to over a
	 * hundred draws a view, twice over with the sun's, and the frames near land slowed and stuttered with them.
	 */
	const merge = () => {
		let size = 0;
		for (const part of parts.values()) size += part.position.length;
		if (mesh) {
			mesh.geometry.dispose();
			if (!size) {
				mesh.removeFromParent();
				mesh = null;
				return;
			}
		}
		if (!size) return;
		const [position, normal, tint, cave] = [new Float32Array(size), new Float32Array(size), new Float32Array(size), new Float32Array(size)];
		let at = 0;
		for (const part of parts.values()) {
			position.set(part.position, at);
			normal.set(part.normal, at);
			tint.set(part.tint, at);
			cave.set(part.cave, at);
			at += part.position.length;
		}
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
		geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
		geometry.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
		geometry.setAttribute("aCave", new THREE.BufferAttribute(cave, 3));
		geometry.computeBoundingSphere();
		if (mesh) mesh.geometry = geometry;
		else {
			mesh = scene.adopt(new THREE.Mesh(geometry, material));
			mesh.position.set(-slid.x, 0, -slid.z);
		}
	};
	const side = CAVE.cell * CAVE.chunk;
	return {
		/** Draws again the chunks a stroke touched (caves.ts `carve`'s `remesh`). */
		update(chunks: readonly (readonly [number, number, number])[]) {
			for (const [cx, cy, cz] of chunks) draw(cx, cy, cz);
			merge();
			aim(true);
		},
		/** Each frame: the mouths nearest the eye cut the ground's faces, and the natural caves near it are meshed, a few at a time (nearest first, nothing made anew each frame). */
		tick() {
			aim();
			if (!pending.size) return;
			const at = scene.camera.position;
			const [x, y, z] = [at.x + slid.x, at.y, at.z + slid.z];
			if (Math.hypot(x - idle.x, y - idle.y, z - idle.z) < 0.5) return;
			const start = performance.now();
			let drawn = false;
			for (;;) {
				let [best, near]: [readonly [number, number, number] | null, number] = [null, LAZY_REACH];
				for (const c of pending.values()) {
					const d = Math.hypot((c[0] + 0.5) * side - x, (c[1] + 0.5) * side - y, (c[2] + 0.5) * side - z);
					if (d < near) [best, near] = [c, d];
				}
				if (!best) {
					[idle.x, idle.y, idle.z] = [x, y, z];
					break;
				}
				draw(best[0], best[1], best[2]);
				drawn = true;
				if (performance.now() - start > LAZY_MS) break;
			}
			if (drawn) merge();
		},
		/**
		 * Draws every chunk with a carved face (after a load, or natural caves added): those carved by hand at once, those
		 * only the natural caves pass through as the eye nears them (`tick`).
		 */
		rebuild() {
			for (const c of caves.keys()) {
				const [cx, cy, cz] = c;
				let carved = false;
				for (let a = -1; a <= 1 && !carved; a++) for (let b = -1; b <= 1 && !carved; b++) for (let d = -1; d <= 1 && !carved; d++) carved = caves.has(cx + a, cy + b, cz + d);
				if (carved) draw(cx, cy, cz);
				else pending.set(`${cx},${cy},${cz}`, c);
			}
			idle.x = Infinity;
			merge();
			aim(true);
		},
		/** Slides the caves under the view with the land: the town has drifted `dx`, `dz`. */
		shift(dx: number, dz: number) {
			[slid.x, slid.z] = [dx, dz];
			mesh?.position.set(-dx, 0, -dz);
			aim(true);
		},
		/** Gone with the game: the mesh, its geometry and material, and the mouths cut in the ground's faces. */
		dispose() {
			if (mesh) {
				mesh.removeFromParent();
				mesh.geometry.dispose();
				mesh = null;
			}
			material.dispose();
			(material.userData.depth as THREE.Material | undefined)?.dispose();
			parts.clear();
			pending.clear();
			for (const v of mouthUniform.value) v.set(0, 0, 0, 0);
		},
		/** For tests: the chunks drawn, and their triangles. */
		debug: () => ({ mouths: mouthsAimed(), pending: pending.size, chunks: parts.size, triangles: [...parts.values()].reduce((n, p) => n + p.position.length / 9, 0) }),
	};
};
export type CaveView = ReturnType<typeof createCaveView>;
