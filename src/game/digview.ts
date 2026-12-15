/**
 * What digging, draining and drilling look like (dig.ts has what they do): the tool in the hand, the top of the sea
 * standing in a room as it is pumped out, and a rig's drill string turning with bubbles coming up off its bit.
 * The dug ground itself is the seabed's (seabed.ts `dug`).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import type { WorkId } from "./dig";
import { FRAGMENT, painted, type Rgb, STILL } from "./shapes";

const STEEL: Rgb = [0.55, 0.58, 0.6];
const DARK: Rgb = [0.18, 0.18, 0.2];
const ASH: Rgb = [0.62, 0.46, 0.28];
const YELLOW: Rgb = [0.95, 0.72, 0.12];
const HOSE: Rgb = [0.12, 0.16, 0.14];
const SEA: Rgb = [0.1, 0.36, 0.42];

const rod = (r: number, long: number, paint: Rgb, sides = 6) => painted(new THREE.CylinderGeometry(r, r, long, sides).translate(0, long / 2, 0), paint);
const block = (w: number, h: number, d: number, paint: Rgb, x = 0, y = 0, z = 0) => painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), paint);

/** Each tool as it is held: its grip at the origin, its business end up the y axis, in the hand's units (a hand is some 0.015 across). */
const TOOL_SHAPES: Record<WorkId, () => THREE.BufferGeometry[]> = {
	shovel: () => [rod(0.0028, 0.075, ASH), block(0.016, 0.02, 0.0015, STEEL, 0, 0.083, 0), block(0.012, 0.004, 0.004, DARK, 0, -0.002, 0)],
	pick: () => [rod(0.003, 0.06, ASH), block(0.05, 0.006, 0.006, STEEL, 0, 0.06, 0), painted(new THREE.ConeGeometry(0.003, 0.01, 4).rotateZ(-Math.PI / 2).translate(0.03, 0.06, 0), STEEL)],
	drill: () => [block(0.014, 0.022, 0.012, YELLOW, 0, 0.012, 0), block(0.01, 0.012, 0.01, DARK, 0, -0.004, 0), rod(0.0018, 0.035, STEEL).translate(0, 0.023, 0)],
	dredge: () => [rod(0.004, 0.05, HOSE), block(0.012, 0.01, 0.012, YELLOW, 0, 0.05, 0), painted(new THREE.CylinderGeometry(0.009, 0.005, 0.012, 8).translate(0, 0.061, 0), STEEL)],
	pump: () => [rod(0.005, 0.04, STEEL, 8), rod(0.0015, 0.03, DARK).translate(0, 0.04, 0), block(0.02, 0.003, 0.003, DARK, 0, 0.07, 0), rod(0.003, 0.03, HOSE).rotateZ(1.2).translate(0, 0.004, 0)],
};

export const createWorkView = (scene: TessellateScene) => {
	const solid = scene.shader(STILL, FRAGMENT);
	// The top of the sea in a room: the sea's own colour, thin enough to see the floor under it.
	const water = scene.shader(STILL, FRAGMENT.replace("vWorld)), 1.);", "vWorld)), .55);"));
	delete water.userData.depth;
	Object.assign(water, { transparent: true, depthWrite: false, side: THREE.DoubleSide });

	// ── The tool in the hand ──
	const tools = new Map<WorkId, THREE.Mesh>();
	let holding: WorkId | null = null;
	let swing = 0;
	const toolOf = (id: WorkId) => {
		let mesh = tools.get(id);
		if (!mesh) {
			mesh = new THREE.Mesh(mergeGeometries(TOOL_SHAPES[id]()), solid);
			mesh.name = `work:${id}`;
			mesh.frustumCulled = false;
			mesh.renderOrder = 10;
			mesh.visible = false;
			tools.set(id, mesh);
		}
		return mesh;
	};

	// ── The sea standing in rooms ──
	const pool = scene.adopt(new THREE.Mesh(new THREE.BufferGeometry(), water));
	pool.name = "work:pools";
	pool.renderOrder = 3;
	pool.frustumCulled = false;
	pool.visible = false;

	// ── A rig's drill string, and the bubbles off its bit ──
	const STRING = 0.012;
	const string = scene.adopt(new THREE.Mesh(mergeGeometries([rod(STRING, 1, STEEL, 8), block(STRING * 5, 0.004, STRING * 5, DARK, 0, 0.5, 0), block(STRING * 3, 0.02, 0.004, YELLOW, 0, 0.98, 0)]), solid));
	string.name = "work:drill";
	string.visible = false;
	const BUBBLES = 40;
	const bubble = scene.adopt(new THREE.InstancedMesh(painted(new THREE.IcosahedronGeometry(1, 0), [0.75, 0.88, 0.95]), scene.shader(`
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;
void main() {
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(position, 1.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`, FRAGMENT), BUBBLES));
	bubble.name = "work:bubbles";
	bubble.frustumCulled = false;
	bubble.count = 0;
	const rising: { x: number; y: number; z: number; v: number; s: number; top: number }[] = [];
	const m4 = new THREE.Matrix4();
	const q = new THREE.Quaternion();
	const [p3, s3] = [new THREE.Vector3(), new THREE.Vector3()];
	let drilling: { x: number; z: number; floor: number; top: number } | null = null;
	let spin = 0;
	let puffs = 0;

	return {
		/**
		 * The tool held, or none: drawn in `holder` (the frame the hand hangs in) at `fist`, tilted forward; `working` swings it.
		 */
		hold(id: WorkId | null, holder: THREE.Object3D | null) {
			if (holding && holding !== id) {
				const was = tools.get(holding);
				if (was) {
					was.visible = false;
					was.removeFromParent();
				}
			}
			holding = id;
			if (!id || !holder) return;
			const mesh = toolOf(id);
			if (mesh.parent !== holder) holder.add(mesh);
		},
		/** Where the fist is in the holder's frame, and whether the tool is at work (it is swung or shaken as it is). */
		pose(fist: THREE.Vector3 | null, working: boolean, dt: number, shown: boolean) {
			if (!holding) return;
			const mesh = toolOf(holding);
			mesh.visible = shown;
			if (!shown) return;
			swing = working ? swing + dt : 0;
			const at = fist ?? p3.set(0.035, -0.045, -0.09);
			const powered = holding === "drill" || holding === "dredge";
			const beat = working ? (powered ? 0.003 * Math.sin(swing * 70) : 0.35 * Math.max(0, Math.sin(swing * 7))) : 0;
			mesh.position.set(at.x, at.y + (powered ? beat : 0), at.z);
			// Leaned forward and a little in, so its end is out in front of the eyes; a hand tool dug down with each stroke.
			mesh.rotation.set(-1.05 - (powered ? 0 : beat), 0.25, 0.2);
		},
		/** The sea standing in rooms: each cell's top (corners in the scene's frame) as a level square. */
		pools(cells: readonly { corners: readonly [number, number][]; y: number }[]) {
			pool.geometry.dispose();
			if (!cells.length) {
				pool.geometry = new THREE.BufferGeometry();
				pool.visible = false;
				return;
			}
			const at: number[] = [];
			for (const { corners, y } of cells) {
				const [a, b, c, d] = corners as [[number, number], [number, number], [number, number], [number, number]];
				at.push(a[0], y, a[1], b[0], y, b[1], c[0], y, c[1], a[0], y, a[1], c[0], y, c[1], d[0], y, d[1]);
			}
			const g = new THREE.BufferGeometry();
			g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
			g.setAttribute("normal", new THREE.Float32BufferAttribute(at.map((_, n) => (n % 3 === 1 ? 1 : 0)), 3));
			g.setAttribute("aTint", new THREE.Float32BufferAttribute(at.map((_, n) => SEA[n % 3] as number), 3));
			pool.geometry = g;
			pool.visible = true;
		},
		/** A rig's drill string turning from its head down to the bottom (scene frame), or none. */
		drill(at: { x: number; z: number; floor: number; top: number } | null) {
			drilling = at;
		},
		tick(dt: number) {
			if (drilling) {
				spin += dt * 9;
				const long = Math.max(0.1, drilling.top - drilling.floor);
				string.visible = true;
				string.position.set(drilling.x, drilling.floor - 0.05, drilling.z);
				string.scale.set(1, long + 0.05, 1);
				string.rotation.set(0, spin, 0);
				puffs += dt * 30;
				while (puffs >= 1) {
					puffs--;
					if (rising.length >= BUBBLES) rising.shift();
					const a = Math.random() * 6.283;
					rising.push({ x: drilling.x + 0.03 * Math.cos(a), y: drilling.floor + 0.02, z: drilling.z + 0.03 * Math.sin(a), v: 0.4 + Math.random() * 0.5, s: 0.006 + Math.random() * 0.01, top: -0.05 });
				}
			} else string.visible = false;
			let n = 0;
			for (let k = rising.length - 1; k >= 0; k--) {
				const one = rising[k];
				if (!one) continue;
				one.y += one.v * dt;
				one.x += Math.sin(one.y * 9 + k) * 0.02 * dt;
				if (one.y > one.top) {
					rising.splice(k, 1);
					continue;
				}
			}
			for (const one of rising) {
				m4.compose(p3.set(one.x, one.y, one.z), q, s3.setScalar(one.s * (1 + 0.15 * (one.y - (drilling?.floor ?? one.y)))));
				bubble.setMatrixAt(n++, m4);
			}
			bubble.count = n;
			bubble.instanceMatrix.needsUpdate = n > 0;
			bubble.visible = n > 0;
		},
		/** For tests: what is drawn. */
		debug: () => ({ holding, shown: holding ? (tools.get(holding)?.visible ?? false) : false, pools: pool.visible ? (pool.geometry.getAttribute("position")?.count ?? 0) / 6 : 0, drilling: string.visible, bubbles: bubble.count }),
		dispose() {
			for (const mesh of tools.values()) {
				mesh.removeFromParent();
				mesh.geometry.dispose();
			}
			tools.clear();
			for (const mesh of [pool, string, bubble]) scene.drop(mesh);
			pool.geometry.dispose();
		},
	};
};
