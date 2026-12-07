/**
 * The models of the sea's legends (myth.ts says what each is and where it is met; mythworld.ts puts them in the sea).
 *
 * Most of them are long: a serpent's coils, a kraken's arms, a seal standing in the water. Each such body is a skin
 * drawn about a spine. The skin is modelled once, straight, with its paint, fins and eyes on it; the spine is a line
 * of points in the sea that the animal's life moves each frame, and the shader strings the skin along it and sets
 * every point of it on the swell where it is, as the other animals are.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { flat, orb } from "./creatures";
import { type FloraId, flora } from "./flora";
import { beam, FRAGMENT, mix, type Rgb, smooth, tube } from "./shapes";

type Geo = THREE.BufferGeometry;
type Paint = Rgb | ((x: number, y: number, z: number, facing: THREE.Vector3) => Rgb);

/** How many points a spine has: the ends are one beyond the body each way, so that bodies strung end to end join smoothly. */
export const SPINE = 26;

/**
 * Strings a skin along its spine. A point of the skin is (how far along the body from tail 0 to head 1, how far up
 * from the spine, how far to the side); `uSide` is the way the body's side faces, which the spine's curve does not
 * leave by much. `uBody` is how much it rides the swell, and how bright what glows on it is.
 */
const STRUNG = `
attribute vec3 aTint;
attribute vec3 aGlow;
uniform vec3 uSpine[${SPINE}];
uniform vec3 uSide;
uniform vec4 uBody;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;
varying vec3 vGlow;

vec3 spineAt(float f) {
	float g = clamp(f, 0., ${SPINE - 1}. - .001);
	int i = int(floor(g));
	float t = g - float(i);
	vec3 p0 = uSpine[i > 0 ? i - 1 : 0];
	vec3 p1 = uSpine[i];
	vec3 p2 = uSpine[i + 1];
	vec3 p3 = uSpine[i < ${SPINE - 2} ? i + 2 : ${SPINE - 1}];
	return .5 * (2. * p1 + (p2 - p0) * t + (2. * p0 - 5. * p1 + 4. * p2 - p3) * t * t + (3. * p1 - p0 - 3. * p2 + p3) * t * t * t);
}

void main() {
	float f = 1. + position.x * ${SPINE - 3}.;
	vec3 c = spineAt(f);
	vec3 T = normalize(spineAt(f + .3) - spineAt(f - .3));
	vec3 B = normalize(uSide - T * dot(uSide, T));
	vec3 U = cross(B, T);
	vec3 w = c + (U * position.y + B * position.z) * uBody.z;
	w.y += uBody.x * swell(w.xz, 1.).x;
	vWorld = w;
	vNormal = normalize(T * normal.x + U * normal.y + B * normal.z);
	vTint = aTint;
	vGlow = aGlow * uBody.y;
	gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;

/** What is built stiff (a ship, an island's trees are on its skin, not here): set by its own frame, and lifted by the swell under its middle. */
const STIFF = `
attribute vec3 aTint;
attribute vec3 aGlow;
uniform vec4 uBody;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;
varying vec3 vGlow;

void main() {
	vec4 w = modelMatrix * vec4(position, 1.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(modelMatrix) * normal);
	vTint = aTint;
	vGlow = aGlow * uBody.y;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/**
 * The shared fragment shader with living light added: what a skin gives off of its own (`aGlow`: a photophore, a
 * lantern's pane) is added to what the sun and the sky put on it, and is dimmed by the water it is seen through as
 * everything else is.
 */
const GLOWING = (() => {
	const head = "varying vec3 vTint;";
	const lit = "col += lamplit(paint, vWorld, N);";
	if (!FRAGMENT.includes(head) || !FRAGMENT.includes(lit)) throw new Error("mythmodels: the shared fragment shader has changed shape");
	return FRAGMENT.replace(head, `${head}\nvarying vec3 vGlow;`).replace(lit, `${lit}\n\tcol += vGlow;`);
})();

/** A body in the scene: its mesh, and the spine, side and settings it is drawn with. */
export interface Strung {
	mesh: THREE.Mesh;
	spine: THREE.Vector3[];
	side: THREE.Vector3;
	/** How much it rides the swell (1 in the sea, 0 held still), how bright its own light is, and its girth against what it was modelled at. */
	body: THREE.Vector4;
}
export interface Stiff {
	group: THREE.Group;
	body: THREE.Vector4;
}

/** The materials every legend is drawn with, and bodies made to be drawn with them: hidden until they are wanted. */
export const mythStock = (scene: TessellateScene) => {
	const own = { uSpine: { value: Array.from({ length: SPINE }, () => new THREE.Vector3()) }, uSide: { value: new THREE.Vector3(0, 0, 1) }, uBody: { value: new THREE.Vector4(1, 1, 1, 0) } };
	const strungPaint = scene.shader(STRUNG, GLOWING, own);
	const ownStiff = { uBody: { value: new THREE.Vector4(0, 1, 1, 0) } };
	const stiffPaint = scene.shader(STIFF, GLOWING, ownStiff);
	// They cast no shadow: the shadow pass is spared drawing them.
	delete strungPaint.userData.depth;
	delete stiffPaint.userData.depth;
	const made: THREE.Object3D[] = [];
	return {
		uniforms: strungPaint.uniforms as Record<string, { value: number } | undefined>,
		strung(geometry: Geo): Strung {
			const mesh = new THREE.Mesh(geometry, strungPaint);
			const one: Strung = { mesh, spine: Array.from({ length: SPINE }, () => new THREE.Vector3()), side: new THREE.Vector3(0, 0, 1), body: new THREE.Vector4(1, 1, 1, 0) };
			mesh.onBeforeRender = () => {
				own.uSpine.value = one.spine;
				own.uSide.value = one.side;
				own.uBody.value = one.body;
				strungPaint.uniformsNeedUpdate = true;
			};
			mesh.visible = false;
			scene.adopt(mesh);
			made.push(mesh);
			return one;
		},
		stiff(geometry: Geo): Stiff {
			const group = new THREE.Group();
			const mesh = new THREE.Mesh(geometry, stiffPaint);
			mesh.frustumCulled = false;
			const one: Stiff = { group, body: new THREE.Vector4(0, 1, 1, 0) };
			mesh.onBeforeRender = () => {
				ownStiff.uBody.value = one.body;
				stiffPaint.uniformsNeedUpdate = true;
			};
			group.add(mesh);
			group.visible = false;
			scene.adopt(group);
			made.push(group);
			return one;
		},
		dispose() {
			for (const one of made) scene.drop(one);
			strungPaint.dispose();
			stiffPaint.dispose();
		},
	};
};
export type MythStock = ReturnType<typeof mythStock>;

// ── The tools ──────────────────────────────────────────────────────────────────────────────────────────────────

const TAU = Math.PI * 2;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const hash = (n: number) => {
	const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return v - Math.floor(v);
};
/** A soft mottle: a value from 0 to 1 that changes smoothly from place to place, about once a unit. */
const noise = (x: number, y: number, z: number) => {
	const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
	const ease = (t: number) => t * t * (3 - 2 * t);
	const [fx, fy, fz] = [ease(x - ix), ease(y - iy), ease(z - iz)];
	const corner = (dx: number, dy: number, dz: number) => hash((ix + dx) * 7.31 + (iy + dy) * 3.17 + (iz + dz) * 5.93);
	const along = (dy: number, dz: number) => corner(0, dy, dz) + (corner(1, dy, dz) - corner(0, dy, dz)) * fx;
	const [low, high] = [along(0, 0) + (along(1, 0) - along(0, 0)) * fy, along(0, 1) + (along(1, 1) - along(0, 1)) * fy];
	return low + (high - low) * fz;
};
/** A smooth curve through `[x, value]` keys, held level beyond its ends. */
const curve = (keys: readonly (readonly [number, number])[]) => (x: number) => {
	const at = (k: number) => keys[Math.min(keys.length - 1, Math.max(0, k))] ?? [0, 0];
	let k = 1;
	while (k < keys.length - 1 && x > at(k)[0]) k++;
	const [a, b, c, d] = [at(k - 2), at(k - 1), at(k), at(k + 1)];
	const f = clamp((x - b[0]) / Math.max(c[0] - b[0], 1e-6));
	// Catmull–Rom, its slopes held in so that it does not overshoot a key.
	const m1 = k - 2 < 0 ? c[1] - b[1] : ((c[1] - a[1]) / Math.max(c[0] - a[0], 1e-6)) * (c[0] - b[0]);
	const m2 = k + 1 > keys.length - 1 ? c[1] - b[1] : ((d[1] - b[1]) / Math.max(d[0] - b[0], 1e-6)) * (c[0] - b[0]);
	const [f2, f3] = [f * f, f * f * f];
	return (2 * f3 - 3 * f2 + 1) * b[1] + (f3 - 2 * f2 + f) * m1 + (-2 * f3 + 3 * f2) * c[1] + (f3 - f2) * m2;
};

/** One section of a body: how far its back stands over the spine, how far its belly hangs under, half its width, and how far the whole is carried up. */
type Section = readonly [top: number, bottom: number, width: number, lift?: number];
/**
 * A skin drawn over rings along x, from `from` to `to`: each ring is the section `form` gives there, fuller above or
 * below as it says. `crowd` says where along it the rings go (0 to 1 in, 0 to 1 out), to put more of them where the
 * shape turns; `square` makes its sections squarer than an ellipse, and `rough` lifts each point of it by a little. Its normals are smooth round and along. `at` finds the skin: `round` radians round from the side (π/2
 * the top of the back, -π/2 the belly), on the left or the right.
 */
const hose = (from: number, to: number, rings: number, around: number, form: (x: number) => Section, crowd: (u: number) => number = (u) => u, square = 0, rough?: (x: number, y: number, z: number) => number) => {
	const position: number[] = [];
	const index: number[] = [];
	// A squarer section than an ellipse where it is asked for: a hull, a flat belly.
	const lobe = (v: number) => Math.sign(v) * Math.abs(v) ** (1 - square);
	const ring = (x: number, a: number): [number, number, number] => {
		const [top, bottom, width, lift = 0] = form(x);
		const [s, c] = [lobe(Math.sin(a)), lobe(Math.cos(a))];
		const [y, z] = [lift + s * (s > 0 ? top : bottom), c * width];
		// A skin that is not smooth: each point is lifted by what `rough` says of it.
		return [x, y + (rough?.(x, y, z) ?? 0), z];
	};
	for (let i = 0; i <= rings; i++) {
		const x = from + (to - from) * crowd(i / rings);
		for (let j = 0; j < around; j++) position.push(...ring(x, (j / around) * TAU));
	}
	for (let i = 0; i < rings; i++)
		for (let j = 0; j < around; j++) {
			const [a, b] = [i * around + j, i * around + ((j + 1) % around)];
			index.push(a, a + around, b, b, a + around, b + around);
		}
	const tube = new THREE.BufferGeometry();
	tube.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	tube.setIndex(index);
	tube.computeVertexNormals();
	// Each end is shut with a face of its own, so that nothing is seen into; the skin's own shading is left as it was.
	const ends: number[] = [];
	const facing: number[] = [];
	for (const [i, way] of [
		[0, -1],
		[rings, 1],
	] as const) {
		const x = from + (to - from) * crowd(i / rings);
		const [, , , lift = 0] = form(x);
		for (let j = 0; j < around; j++) {
			const [a, b] = [ring(x, (j / around) * TAU), ring(x, (((j + 1) % around) / around) * TAU)];
			ends.push(x, lift, 0, ...(way > 0 ? [...a, ...b] : [...b, ...a]));
			facing.push(way, 0, 0, way, 0, 0, way, 0, 0);
		}
	}
	const open = tube.toNonIndexed();
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.Float32BufferAttribute([...(open.getAttribute("position").array as Float32Array), ...ends], 3));
	geometry.setAttribute("normal", new THREE.Float32BufferAttribute([...(open.getAttribute("normal").array as Float32Array), ...facing], 3));
	const at = (x: number, round: number, side: 1 | -1 = 1) => {
		const a = side > 0 ? round : Math.PI - round;
		const p = new THREE.Vector3(...ring(x, a));
		const along = new THREE.Vector3(...ring(x + 1e-3, a)).sub(new THREE.Vector3(...ring(x - 1e-3, a)));
		const about = new THREE.Vector3(...ring(x, a + 1e-3)).sub(new THREE.Vector3(...ring(x, a - 1e-3)));
		const normal = along.cross(about).normalize();
		// Out of the body: away from its middle.
		const [, , , lift = 0] = form(x);
		if (normal.y * (p.y - lift) + normal.z * p.z < 0) normal.negate();
		return { point: p, normal };
	};
	return { geometry, at, form };
};
type Hose = ReturnType<typeof hose>;
type Spot = ReturnType<Hose["at"]>;

/** Gives a part its paint and its own light, point by point, and readies it to be merged with the rest. */
const skin = (geometry: Geo, paint: Paint, glow?: Paint): Geo => {
	const part = geometry.index ? geometry.toNonIndexed() : geometry;
	if (!part.hasAttribute("normal")) part.computeVertexNormals();
	const at = part.getAttribute("position");
	const normal = part.getAttribute("normal");
	const facing = new THREE.Vector3();
	const tint = new Float32Array(at.count * 3);
	const light = new Float32Array(at.count * 3);
	for (let i = 0; i < at.count; i++) {
		facing.fromBufferAttribute(normal, i);
		tint.set(typeof paint === "function" ? paint(at.getX(i), at.getY(i), at.getZ(i), facing) : paint, i * 3);
		if (glow) light.set(typeof glow === "function" ? glow(at.getX(i), at.getY(i), at.getZ(i), facing) : glow, i * 3);
	}
	part.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	part.setAttribute("aGlow", new THREE.BufferAttribute(light, 3));
	part.deleteAttribute("uv");
	return part;
};
/** Sets a part on a skin: drawn about its own middle with its +y facing out, it is turned to the skin's facing there and sunk `sink` into it. */
const onSkin = (part: Geo, at: Spot, sink = 0): Geo => {
	part.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), at.normal));
	return part.translate(at.point.x - at.normal.x * sink, at.point.y - at.normal.y * sink, at.point.z - at.normal.z * sink);
};
/** A line drawn on a skin (a mouth, a gill, a seam): a narrow ribbon laid through `[x, round]` points, standing just proud and narrowing at its ends. */
const seam = (body: Hose, path: readonly (readonly [number, number])[], width: number, side: 1 | -1 = 1, steps = 16, proud = 0.0008): Geo => {
	const line = new THREE.CatmullRomCurve3(path.map(([x, round]) => new THREE.Vector3(x, round, 0)));
	const spots = Array.from({ length: steps + 1 }, (_, n) => {
		const p = line.getPoint(n / steps);
		return body.at(p.x, p.y, side);
	});
	const position: number[] = [];
	const normal: number[] = [];
	const edges = spots.map((spot, n) => {
		const ahead = (spots[Math.min(n + 1, steps)] ?? spot).point;
		const behind = (spots[Math.max(n - 1, 0)] ?? spot).point;
		const across = ahead.clone().sub(behind).cross(spot.normal).normalize();
		const w = (width / 2) * Math.sin(Math.PI * (0.08 + (0.84 * n) / steps)) ** 0.5;
		const lifted = spot.point.clone().addScaledVector(spot.normal, proud);
		return [lifted.clone().addScaledVector(across, w), lifted.clone().addScaledVector(across, -w), spot.normal] as const;
	});
	for (let n = 0; n < steps; n++) {
		const [a, b, na] = edges[n] as (typeof edges)[number];
		const [c, d, nc] = edges[n + 1] as (typeof edges)[number];
		const out = b.clone().sub(a).cross(c.clone().sub(a)).dot(na) > 0;
		const tris = out ? [a, b, c, c, b, d] : [a, c, b, c, d, b];
		const ns = out ? [na, na, nc, nc, na, nc] : [na, nc, na, nc, nc, na];
		tris.forEach((v, k) => {
			position.push(v.x, v.y, v.z);
			const m = ns[k] ?? na;
			normal.push(m.x, m.y, m.z);
		});
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
	return g;
};
/**
 * A fin that runs along a back (or a belly, `down`): a thin sheet standing on `base(x)`, `tall(x)` high, held up by
 * rays `ray` apart, the skin between them dipping from one ray's tip to the next. Painted by how far up it a point is
 * (0 at the root, 1 at the edge) and how near a ray (1 on it, 0 midway between two).
 */
const crest = (from: number, to: number, base: (x: number) => number, tall: (x: number) => number, ray: number, thick: number, paint: (up: number, onRay: number, x: number) => Rgb, down = false, rake = 0.5): Geo => {
	const per = 4;
	const count = Math.max(1, Math.round((to - from) / ray)) * per;
	const rows = 3;
	const position: number[] = [];
	const tint: number[] = [];
	const index: number[] = [];
	const way = down ? -1 : 1;
	for (const face of [1, -1]) {
		const start = position.length / 3;
		for (let i = 0; i <= count; i++) {
			const x = from + ((to - from) * i) / count;
			const onRay = Math.abs(Math.cos((Math.PI * i) / per)) ** 3;
			const height = tall(x) * (0.72 + 0.28 * onRay);
			for (let r = 0; r <= rows; r++) {
				const up = r / rows;
				// The rays rake back: the edge trails the root.
				position.push(x - rake * height * up * up, base(x) + way * (height * up - thick), face * 0.5 * thick * (1 - up) * (0.5 + 0.5 * onRay));
				tint.push(...paint(up, onRay, x));
			}
		}
		for (let i = 0; i < count; i++)
			for (let r = 0; r < rows; r++) {
				const a = start + i * (rows + 1) + r;
				const quad = [a, a + rows + 1, a + 1, a + 1, a + rows + 1, a + rows + 2];
				index.push(...(face * way > 0 ? quad : quad.reverse()));
			}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
	g.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
	g.setIndex(index);
	g.computeVertexNormals();
	const flatG = g.toNonIndexed();
	flatG.setAttribute("aGlow", new THREE.BufferAttribute(new Float32Array(flatG.getAttribute("position").count * 3), 3));
	return flatG;
};
/** Readies parts modelled along x, from `from` to `to`, to be strung on a spine: x becomes how far along the body a point is. */
const string = (parts: Geo[], from: number, to: number): Geo => {
	const whole = mergeGeometries(parts.map((part) => (part.hasAttribute("aTint") ? part : skin(part, [1, 0, 1]))));
	const at = whole.getAttribute("position");
	for (let i = 0; i < at.count; i++) at.setX(i, clamp((at.getX(i) - from) / (to - from)));
	return whole;
};
/** A palette: colours by name. */
const hues = <T extends Record<string, Rgb>>(named: T) => named;
/** Both sides: a part and its mirror across the animal's middle. */
const both = (make: (side: 1 | -1) => Geo): Geo[] => [make(1), make(-1)];

// ── The sea serpent ────────────────────────────────────────────────────────────────────────────────────────────

/** A length of serpent, world units (some 22 m): the head's, each length of body behind it, and the tail's. */
export const SERPENT = { length: 1.8, lengths: 8, high: 0.078, wide: 0.064 } as const;

/**
 * The great sea-worm of the northern sagas, drawn from the animal the sightings were most likely of: the oarfish, a
 * ribbon of silver many metres long with a crimson fin the whole length of its back that stands up into a crown on
 * its head. This one is the legend's size and the legend's colour (the dark green-black of deep water, pale beneath)
 * with a long jawed head; the crimson crest that stands up into a crown on its head is the oarfish's.
 */
export const serpentParts = (): { head: Geo; body: Geo; tail: Geo } => {
	const { BACK, FLANK, BELLY, BAR, CREST, RAY, TOOTH, GUM } = hues({
		BACK: [0.03, 0.062, 0.066],
		FLANK: [0.1, 0.2, 0.19],
		BELLY: [0.66, 0.7, 0.6],
		BAR: [0.018, 0.036, 0.04],
		CREST: [0.5, 0.06, 0.05],
		RAY: [0.74, 0.2, 0.12],
		TOOTH: [0.86, 0.84, 0.74],
		GUM: [0.2, 0.05, 0.06],
	});
	const L = SERPENT.length;
	const [RY, RZ] = [SERPENT.high, SERPENT.wide];
	const BARS = L / 6;
	/** The hide at a point of a section `girth` times the body's own: dark along the back, green down the flank in broken bars, and pale plates under. */
	const hide =
		(girth: (x: number) => number, lift: (x: number) => number = () => 0) =>
		(x: number, y: number, z: number): Rgb => {
			const g = Math.max(girth(x), 1e-3);
			const v = (y - lift(x)) / (RY * g);
			const round = Math.atan2(y - lift(x), Math.abs(z));
			// The bars: dark saddles over the back that break up down the flank, no two quite alike.
			const n = Math.floor(x / BARS + 0.5);
			const bar = smooth(0.34 + 0.1 * hash(n), 0.12, Math.abs(x / BARS - n + 0.12 * Math.sin(v * 3 + n))) * smooth(-0.5, 0.1, v + 0.25 * hash(n + 7));
			let c = mix(FLANK, BACK, smooth(0.05, 0.75, v));
			c = mix(c, BAR, 0.8 * bar);
			// The belly: pale plates, each a little darker where it laps the next.
			const plate = (x / (L / 48)) % 1;
			const under = mix(BELLY, mix(BELLY, FLANK, 0.45), smooth(0.7, 1, (plate + 1) % 1));
			return mix(under, c, smooth(-0.62, -0.3, Math.sin(round)));
		};
	const fin = (up: number, onRay: number): Rgb => mix(mix(CREST, BAR, 0.35 * (1 - up)), RAY, 0.75 * onRay * (0.4 + 0.6 * up));

	// A length of body: the same all along, so that one joins the next without a mark.
	const trunk = hose(0, L, 46, 20, () => [RY, RY * 0.92, RZ]);
	const body = string([skin(trunk.geometry, hide(() => 1)), crest(0, L, () => RY, () => 0.05, L / 30, 0.008, fin)], 0, L);

	// The tail: drawn out to nothing, the crest carried round its end as an eel's is.
	const taper = curve([
		[0, 0.02],
		[0.12, 0.2],
		[0.5, 0.46],
		[1.0, 0.72],
		[1.5, 0.92],
		[L, 1],
	]);
	const stern = hose(0.001, L, 46, 20, (x) => [RY * taper(x), RY * 0.92 * taper(x), RZ * taper(x)]);
	const tailTall = curve([
		[0, 0.012],
		[0.1, 0.07],
		[0.4, 0.062],
		[0.9, 0.05],
		[L, 0.05],
	]);
	const tail = string(
		[
			skin(stern.geometry, hide(taper)),
			crest(0.0, L, (x) => RY * taper(x), tailTall, L / 30, 0.008, fin),
			crest(0.0, 0.7, (x) => -RY * 0.92 * taper(x), (x) => 0.05 * smooth(0.7, 0.3, x) * smooth(-0.02, 0.1, x), L / 30, 0.007, fin, true),
		],
		0,
		L,
	);

	// The head: a long wedge of a skull on the end of the neck, deep at the hinge of the jaw and drawn out to a blunt
	// snout, with a ridge over each eye. `h` is how far forward of the back of the skull a point is.
	const SKULL = 0.3;
	const back = L - SKULL;
	const top = curve([
		[-0.5, 1],
		[-0.16, 0.96],
		[-0.04, 0.98],
		[0.05, 1.16],
		[0.1, 1.2],
		[0.16, 1.04],
		[0.22, 0.8],
		[0.27, 0.62],
		[0.292, 0.4],
		[0.3, 0.02],
	]);
	const bottom = curve([
		[-0.5, 0.92],
		[-0.14, 0.86],
		[-0.03, 0.96],
		[0.05, 1.12],
		[0.1, 1.0],
		[0.18, 0.74],
		[0.25, 0.56],
		[0.288, 0.36],
		[0.3, 0.02],
	]);
	const wide = curve([
		[-0.5, 1],
		[-0.15, 0.9],
		[-0.03, 1.02],
		[0.04, 1.34],
		[0.09, 1.3],
		[0.16, 1.0],
		[0.23, 0.78],
		[0.28, 0.62],
		[0.295, 0.4],
		[0.3, 0.03],
	]);
	// The snout is carried a little low, the line of the jaw running straight.
	const carry = (x: number) => -0.012 * smooth(0.06, 0.3, x - back);
	const neck = hose(0, L - 0.0005, 78, 22, (x) => [RY * top(x - back), RY * bottom(x - back), RZ * wide(x - back), carry(x)], (u) => (u < 0.55 ? (u / 0.55) * 0.74 : 0.74 + ((u - 0.55) / 0.45) * 0.26));
	const girth = (x: number) => (top(x - back) + bottom(x - back) / 0.92) / 2;
	const headHide = hide(girth, carry);
	const face = (x: number, y: number, z: number): Rgb => {
		const base = headHide(x, y, z);
		const h = x - back;
		// The lower jaw is pale up to the line of the mouth.
		const v = (y - carry(x)) / RY;
		return mix(base, mix(BELLY, FLANK, 0.25), 0.8 * smooth(0.0, 0.08, h) * smooth(-0.12, -0.34, v));
	};
	const mouth = (h: number) => -0.34 + 0.2 * smooth(0.2, 0.3, h) - 0.3 * smooth(0.07, 0.02, h);
	const eyeAt = (s: 1 | -1) => neck.at(back + 0.115, 0.5, s);
	const crown = curve([
		[0, 0.05],
		[back - 0.5, 0.05],
		[back - 0.2, 0.075],
		[back - 0.02, 0.14],
		[back + 0.06, 0.17],
		[back + 0.11, 0.1],
		[back + 0.15, 0.0],
	]);
	const head = string(
		[
			skin(neck.geometry, face),
			crest(0, back + 0.15, (x) => RY * top(x - back) + carry(x), crown, L / 30, 0.009, fin, false, 0.8),
			// The eye: a pale gold disc with a black pupil, under a ridge of the brow.
			...both((s) => skin(onSkin(orb(0.0145, 0, 0, 0, 1, 0.42, 1, 1.4), eyeAt(s), 0.002), [0.6, 0.47, 0.15])),
			...both((s) => skin(onSkin(orb(0.0105, 0, 0.0036, 0, 0.42, 0.5, 1.1, 1.2), eyeAt(s), 0.002), [0.01, 0.012, 0.014])),
			...both((s) => skin(onSkin(orb(0.02, 0, 0, 0, 2.3, 0.5, 0.7, 1.2), neck.at(back + 0.118, 0.86, s), 0.004), BACK)),
			// The nostrils, and the line of the mouth: back from the snout under the eye, and down at its corner.
			...both((s) => skin(onSkin(orb(0.0045, 0, 0, 0, 1.6, 0.5, 1), neck.at(back + 0.278, 0.75, s), 0.001), [0.01, 0.014, 0.016])),
			...both((s) => skin(seam(neck, [0.297, 0.27, 0.22, 0.16, 0.1, 0.05, 0.022].map((h) => [back + h, mouth(h)] as const), 0.009, s, 22), GUM)),
			// Teeth, shut over the lower lip: longest at the front of the jaw.
			...both((s) =>
				mergeGeometries(
					[0.286, 0.268, 0.248, 0.226, 0.203, 0.18, 0.157, 0.135, 0.114, 0.094].map((h, n) => {
						const at = neck.at(back + h, mouth(h) - 0.02, s);
						const long = 0.022 - 0.0011 * n;
						const tooth = new THREE.ConeGeometry(0.0042, long, 5).rotateX(Math.PI).translate(0, -long * 0.42, 0);
						return skin(tooth.rotateX(-0.35 * s).translate(at.point.x, at.point.y, at.point.z + 0.0015 * s), TOOTH);
					}),
				),
			),
		],
		0,
		L,
	);
	return { head, body, tail };
};

/** How a serpent lies in the sea: where its head is, the way it goes, how far it has come, and how high it carries its head. */
export interface SerpentLie {
	x: number;
	z: number;
	heading: number;
	/** How far the head has come along its track, world units: the body follows the head through the same water. */
	come: number;
	time: number;
	/** How far out of the water the coils stand, 0 (all under) to 1. */
	out: number;
	/** How high the head is held over the sea, world units. */
	head: number;
}
/** The coils: how high they stand over the spine's mean, how long each is, how far under the sea the mean lies, and how fast they run forward against the body's own going (0 stand still in the water, 1 go with it). */
export const COILS = { high: 0.27, long: 1.45, under: 0.13, run: 0.35, sway: 0.16, swayLong: 5.3 } as const;

/**
 * Where a serpent's spine runs: `at(arc)` is the point `arc` back along the body from its nose. The body goes through
 * the water as a train goes over hills: every part of it follows the head through coils that themselves move on only
 * slowly, so its skin is seen to pour over each arch and down again. Heights are against the sea's surface.
 */
export const serpentSpine = (lie: SerpentLie) => {
	const [fx, fz] = [Math.cos(lie.heading), Math.sin(lie.heading)];
	const k = TAU / COILS.long;
	const under = COILS.under + (1 - lie.out) * (COILS.high + SERPENT.high + 0.12);
	/** The height and the sideways sway at `u` along the track, for a point `arc` back from the nose. */
	const lieAt = (u: number, arc: number): [number, number] => {
		const wave = COILS.high * Math.sin(k * (u - COILS.run * lie.come) + 0.6) - under;
		// The neck comes up out of the first coil, and the head is held level over the water, nodding a little.
		const held = lie.head + 0.012 * Math.sin(lie.time * 0.9);
		const w = smooth(1.5, 0.2, arc);
		return [wave + (held - wave) * w, COILS.sway * Math.sin((TAU / COILS.swayLong) * u + 1.3)];
	};
	const STEP = 0.02;
	const points: { arc: number; u: number; y: number; side: number }[] = [];
	let [u, arc] = [lie.come, 0];
	let [y, side] = lieAt(u, 0);
	points.push({ arc, u, y, side });
	const total = SERPENT.length * SERPENT.lengths + 0.2;
	while (arc < total) {
		const [ny, nside] = lieAt(u - STEP, arc);
		arc += Math.hypot(STEP, ny - y, nside - side);
		u -= STEP;
		[y, side] = [ny, nside];
		points.push({ arc, u, y, side });
	}
	let n = 0;
	const out = new THREE.Vector3();
	return {
		/** Asked from the nose back: each call's `arc` no less than the last's (or it starts again from the nose). */
		at(want: number) {
			if ((points[n]?.arc ?? 0) > want) n = 0;
			while (n < points.length - 2 && (points[n + 1]?.arc ?? Infinity) < want) n++;
			const [a, b] = [points[n] ?? { arc: 0, u: 0, y: 0, side: 0 }, points[n + 1] ?? points[n] ?? { arc: 0, u: 0, y: 0, side: 0 }];
			const f = b.arc > a.arc ? (want - a.arc) / (b.arc - a.arc) : 0;
			const along = a.u + (b.u - a.u) * f - lie.come;
			const aside = a.side + (b.side - a.side) * f - (points[0]?.side ?? 0);
			return out.set(lie.x + fx * along - fz * aside, a.y + (b.y - a.y) * f, lie.z + fz * along + fx * aside);
		},
	};
};
/** Sets a serpent's lengths along its spine: the first is its head, the last its tail. */
export const layserpent = (lengths: readonly Strung[], lie: SerpentLie) => {
	const spine = serpentSpine(lie);
	const each = SERPENT.length / (SPINE - 3);
	lengths.forEach((one, k) => {
		// Tail end first: point 1 is this length's tail end, the last but one its head end.
		for (let i = SPINE - 1; i >= 0; i--) one.spine[i]?.copy(spine.at(Math.max(0, (k + 1) * SERPENT.length - (i - 1) * each)));
		one.side.set(-Math.sin(lie.heading), 0, Math.cos(lie.heading));
	});
};

/** Fills a spine from a line: `at(arc)` is the point `arc` along the body from its tail end (0) to its head end (`length`), and a little beyond each. */
const lay = (one: Strung, length: number, at: (arc: number, out: THREE.Vector3) => void) => {
	for (let i = 0; i < SPINE; i++) at(((i - 1) / (SPINE - 3)) * length, one.spine[i] as THREE.Vector3);
};

// ── The kraken ─────────────────────────────────────────────────────────────────────────────────────────────────

/** The kraken, world units: an arm's length (some 29 m), the body's from the tip of the mantle to the crown the arms grow from, and how far out from a boat's middle the arms come up. */
export const KRAKEN_SIZE = { arm: 2.4, body: 1.75, ring: 0.82, eye: 0.085 } as const;

/**
 * The kraken as the colossal squid it grew from, at the legend's size: wine-red and mottled above, pale on the
 * under faces, each arm with two rows of toothed sucker rings down its inner face; a long mantle with a pair of
 * broad fins at its tip; and an eye the height of a man, with the row of light organs under it that the real
 * animal has (they are the only light on it).
 */
export const krakenParts = (): { arm: Geo; body: Geo } => {
	const { WINE, DARK, PALE, RING, PIT, IRIS, PUPIL } = hues({
		WINE: [0.27, 0.032, 0.036],
		DARK: [0.075, 0.01, 0.02],
		PALE: [0.6, 0.4, 0.36],
		RING: [0.7, 0.6, 0.5],
		PIT: [0.2, 0.06, 0.07],
		IRIS: [0.5, 0.42, 0.22],
		PUPIL: [0.008, 0.008, 0.012],
	});
	/** The mottle of the hide: blotches of darker red, large and small, as the colour cells of a squid's skin gather. */
	const mottle = (x: number, y: number, z: number, scale: number) => smooth(0.42, 0.7, noise(x * scale, y * scale + 31, z * scale + 67)) * 0.65 + smooth(0.5, 0.75, noise(x * scale * 3.1 + 9, y * scale * 3.1, z * scale * 3.1)) * 0.35;
	const L = KRAKEN_SIZE.arm;
	const thick = curve([
		[0, 0.046],
		[0.5, 0.064],
		[1.2, 0.058],
		[1.7, 0.048],
		[2.0, 0.036],
		[2.22, 0.02],
		[2.35, 0.009],
		[L, 0.003],
	]);
	const limb = hose(0, L, 64, 14, (x) => [thick(x), thick(x) * 0.82, thick(x) * 1.06]);
	const armHide = (x: number, y: number, z: number): Rgb => {
		const r = thick(x);
		const v = y / r;
		const top = mix(WINE, DARK, 0.75 * mottle(x, y, z, 26));
		return mix(mix(PALE, WINE, 0.12), top, smooth(-0.55, 0.05, v));
	};
	// The suckers: two rows down the inner face, each a pale toothed ring round a dark pit, smaller toward the tip.
	const suckers: Geo[] = [];
	for (let x = 0.3, n = 0; x < L - 0.06; n++) {
		const r = thick(x);
		for (const s of [1, -1] as const) {
			const at = limb.at(x + (s > 0 ? 0 : r * 0.55), -Math.PI / 2 + 0.5, s);
			const size = r * 0.27;
			suckers.push(skin(onSkin(new THREE.CylinderGeometry(size * 0.8, size, size * 0.5, 8, 1, true).translate(0, size * 0.12, 0), at), RING));
			suckers.push(skin(onSkin(new THREE.CircleGeometry(size * 0.8, 8).rotateX(-Math.PI / 2).translate(0, size * 0.16, 0), at), PIT));
		}
		x += r * 0.95 + 0.004;
	}
	const arm = string([skin(limb.geometry, armHide), ...suckers], 0, L);

	// The body: the mantle, a long cone with its widest part two thirds of the way forward and an edge where the head
	// comes out of it; the head, swelling round the eyes; and the crown the arms grow from.
	const B = KRAKEN_SIZE.body;
	const round = curve([
		[0, 0.004],
		[0.08, 0.05],
		[0.3, 0.115],
		[0.65, 0.152],
		[0.98, 0.156],
		[1.17, 0.14],
		[1.215, 0.128],
		[1.235, 0.098],
		[1.3, 0.1],
		[1.42, 0.128],
		[1.54, 0.118],
		[1.66, 0.1],
		[B, 0.088],
	]);
	const trunk = hose(0.0005, B, 70, 24, (x) => [round(x), round(x) * 0.94, round(x) * (x > 1.24 ? 1.06 : 1)], (u) => (u < 0.5 ? u * 1.3 : 0.65 + (u - 0.5) * 0.7));
	const bodyHide = (x: number, y: number, z: number): Rgb => {
		const v = y / Math.max(round(x), 1e-3);
		const top = mix(WINE, DARK, 0.8 * mottle(x, y, z, 14));
		// The edge of the mantle is a paler lip.
		const lip = smooth(1.17, 1.215, x) * smooth(1.24, 1.225, x);
		return mix(mix(mix(PALE, WINE, 0.2), top, smooth(-0.75, -0.1, v)), mix(PALE, WINE, 0.45), 0.5 * lip);
	};
	// The fins: a broad rounded lobe each side of the mantle's tip, together wider than the mantle is.
	const FIN = [
		[0.52, 0],
		[0.5, 0.06],
		[0.42, 0.16],
		[0.3, 0.235],
		[0.17, 0.25],
		[0.07, 0.2],
		[0.015, 0.11],
		[-0.01, 0.04],
		[0.0, 0],
	] as const;
	const eyeAt = (s: 1 | -1) => trunk.at(1.42, 0.08, s);
	const E = KRAKEN_SIZE.eye;
	const body = string(
		[
			skin(trunk.geometry, bodyHide),
			...both((s) =>
				skin(flat(FIN.map(([x, z]) => [x, z * s] as const), 0.03, { rows: 14, cols: 10, taper: 0.5, sink: 0.05 }).translate(0, 0.012, 0.07 * s), (x, y, z) => mix(WINE, DARK, 0.5 * mottle(x, y, z, 12) + 0.3 * smooth(0.2, 0.31, Math.abs(z)))),
			),
			// The eye: a pale disc as tall as a man, the pupil most of it.
			...both((s) => {
				const at = eyeAt(s);
				// The iris darkens to its rim; the paint is put on before the eye is set in the head.
				return onSkin(skin(orb(E, 0, 0, 0, 1, 0.34, 1, 2), (x, _y, z) => mix(IRIS, mix(WINE, DARK, 0.6), smooth(0.55, 1, Math.hypot(x, z) / E))), at, 0.012);
			}),
			...both((s) => skin(onSkin(orb(E * 0.74, 0, E * 0.16, 0, 1, 0.3, 1, 1.6), eyeAt(s), 0.012), PUPIL)),
			// The lid: a fold of the hide round the eye.
			...both((s) => skin(onSkin(new THREE.TorusGeometry(E * 1.0, E * 0.09, 6, 28).rotateX(Math.PI / 2), eyeAt(s), 0.008), mix(WINE, DARK, 0.5))),
			// The light organs: a row under the eye, as the colossal squid carries.
			...both((s) =>
				mergeGeometries(
					[-2, -1, 0, 1, 2].map((n) => {
						const a = -Math.PI / 2 + n * 0.3;
						return skin(onSkin(orb(0.0075, Math.cos(a) * E * 1.3, 0.002, -Math.sin(a) * E * 1.3 * s, 1, 0.5, 1), eyeAt(s), 0.004), [0.5, 0.75, 0.85], [0.1, 0.42, 0.6]);
					}),
				),
			),
			// The funnel it drives itself with, under the head.
			skin(new THREE.CylinderGeometry(0.026, 0.045, 0.2, 10, 1, true).rotateZ(-Math.PI / 2 + 0.18).translate(1.31, -0.105, 0), mix(PALE, WINE, 0.35)),
		],
		0,
		B,
	);
	return { arm, body };
};

/** How an arm stands out of the sea: how much of it is out (world units), how it leans at the water (radians, toward the boat above 0) and how far it curls over toward its tip. */
export interface ArmLie {
	out: number;
	lean: number;
	curl: number;
	/** How far it leans along the ring, to one side or the other: radians. */
	swing?: number;
	/** How far its middle is bowed back from the line of its lean: radians. An arm drawn back to strike stands in an S. */
	bow?: number;
}
const bez = (a: number, b: number, c: number, t: number) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
/**
 * Lays an arm that comes up out of the sea: from its root (under the boat, `deep` down) out and up through the
 * surface at `ring` from the boat's middle, on the bearing `round`, and on above it as `lie` says. Heights are
 * against the sea's surface, which the shader puts under every point.
 */
export const layArm = (one: Strung, cx: number, cz: number, round: number, ring: number, deep: number, lie: ArmLie) => {
	const L = KRAKEN_SIZE.arm;
	const [ox, oz] = [Math.cos(round), Math.sin(round)];
	const out = Math.min(L - 0.4, Math.max(0, lie.out));
	const wet = L - out;
	// Above the water: the points from the surface up, each a short step on from the last as the arm leans and curls.
	const STEPS = 30;
	const above: [number, number][] = [[ring, 0]];
	let [r, y] = [ring, 0];
	for (let n = 1; n <= STEPS; n++) {
		const u = n / STEPS;
		const lean = lie.lean + lie.curl * u ** 2.4 - (lie.bow ?? 0) * Math.sin(Math.PI * u) * (1 - u);
		r -= (out / STEPS) * Math.sin(lean);
		y += (out / STEPS) * Math.cos(lean);
		above.push([r, y]);
	}
	// Under it: a bow from the root out and up to the surface, coming up through it as the arm leans there.
	const [lx, ly] = [-Math.sin(lie.lean), Math.cos(lie.lean)];
	const reach = Math.hypot(ring, deep) * 0.55;
	const [bx, by] = [ring - lx * reach, -ly * reach];
	lay(one, L, (arc, p) => {
		let pr: number;
		let py: number;
		if (arc <= wet) {
			const t = Math.max(-0.05, arc / wet);
			[pr, py] = [bez(0.04, bx, ring, t), bez(-deep, by, 0, t)];
		} else {
			const f = Math.min(STEPS, ((arc - wet) / Math.max(out, 1e-4)) * STEPS);
			const a: [number, number] = above[Math.floor(f)] ?? [ring, 0];
			const b: [number, number] = above[Math.min(STEPS, Math.floor(f) + 1)] ?? [ring, 0];
			[pr, py] = [a[0] + (b[0] - a[0]) * (f - Math.floor(f)), a[1] + (b[1] - a[1]) * (f - Math.floor(f))];
		}
		const aside = Math.max(0, py) * Math.tan(lie.swing ?? 0);
		p.set(cx + ox * pr - oz * aside, py, cz + oz * pr + ox * aside);
	});
	// Its back faces out from the boat and its suckers in.
	one.side.set(Math.sin(round), 0, -Math.cos(round));
};
/**
 * Lays the kraken swimming, as a squid does, tail first with its arms trailing: `x`, `y`, `z` is the tip of its
 * mantle and `heading` the way it goes; the arms stream behind the head, each with a slow wave down it.
 */
export const layKraken = (body: Strung, arms: readonly Strung[], x: number, y: number, z: number, heading: number, time: number, pitch = 0) => {
	const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
	// The body lies back from the tip of the mantle: `back` is the way from the tip toward the head.
	const back = new THREE.Vector3(-Math.cos(heading) * cp, -sp, -Math.sin(heading) * cp);
	const side = new THREE.Vector3(Math.sin(heading), 0, -Math.cos(heading));
	const up = new THREE.Vector3().crossVectors(side, back);
	const B = KRAKEN_SIZE.body;
	lay(body, B, (arc, p) => p.set(x, y, z).addScaledVector(back, arc).addScaledVector(up, 0.012 * Math.sin(time * 0.5 + arc * 2)));
	body.side.copy(side);
	// The mantle fills and empties as it drives itself.
	body.body.z = 1 + 0.02 * Math.sin(time * 1.3);
	const L = KRAKEN_SIZE.arm;
	arms.forEach((arm, n) => {
		const a = (n / arms.length) * TAU + 0.39;
		const [ca, sa] = [Math.cos(a), Math.sin(a)];
		lay(arm, L, (arc, p) => {
			const spread = 0.055 + 0.11 * Math.sin(Math.min(1, Math.max(0, arc) / L) * Math.PI * 0.6) + 0.05 * (arc / L);
			const wave = 0.05 * (arc / L) * Math.sin(arc * 2.6 - time * 1.1 + n * 1.9);
			p.set(x, y, z)
				.addScaledVector(back, B - 0.03 + arc * 0.985)
				.addScaledVector(side, ca * (spread + wave))
				.addScaledVector(up, sa * (spread + wave));
		});
		// Suckers to the middle of the bunch: each arm's back faces out.
		arm.side.copy(side).multiplyScalar(sa).addScaledVector(up, -ca);
	});
};

// ── The island fish ────────────────────────────────────────────────────────────────────────────────────────────

/** The island fish, world units: its length (some 100 m), how far under the sea its spine lies while it sleeps, and how square its back is. */
export const ISLE = { length: 8.4, deep: 0.36, square: 0.25 } as const;
const isleTop = curve([
	[0, 0.02],
	[0.3, 0.1],
	[1.2, 0.16],
	[2.2, 0.3],
	[3.2, 0.52],
	[4.2, 0.64],
	[5.2, 0.665],
	[6.2, 0.6],
	[7.0, 0.48],
	[7.7, 0.34],
	[8.2, 0.2],
	[8.4, 0.02],
]);
const isleBottom = curve([
	[0, 0.02],
	[0.3, 0.1],
	[1.2, 0.2],
	[2.2, 0.42],
	[3.4, 0.7],
	[4.6, 0.85],
	[5.8, 0.86],
	[6.8, 0.78],
	[7.6, 0.62],
	[8.2, 0.36],
	[8.4, 0.02],
]);
const isleWide = curve([
	[0, 0.02],
	[0.3, 0.05],
	[1.2, 0.14],
	[2.2, 0.42],
	[3.2, 0.82],
	[4.2, 1.08],
	[5.2, 1.14],
	[6.2, 1.06],
	[7.0, 0.92],
	[7.7, 0.74],
	[8.2, 0.46],
	[8.4, 0.03],
]);
/** The hummocks of its back: the skin is not smooth where it has lain out in the weather. */
const isleRough = (x: number, z: number) => 0.022 * Math.sin(x * 3.1 + 1.2 * Math.sin(z * 2.3)) * Math.cos(z * 3.7 + 0.6) + 0.012 * Math.sin(x * 7.3 + z * 5.1);
/**
 * How high its back stands over the sea while it sleeps, at a point of its own frame: `along` from its middle toward
 * its head, `aside` to its left. Null off the back. The model's skin and the ground a foot finds are both this.
 */
export const isleBack = (along: number, aside: number): number | null => {
	const x = along + ISLE.length / 2;
	if (x < 0.5 || x > ISLE.length - 0.05) return null;
	const [top, wide] = [isleTop(x), isleWide(x)];
	const out = Math.abs(aside) / wide;
	if (out >= 1) return null;
	const n = 2 / (1 - ISLE.square);
	const dry = top * (1 - out ** n) ** (1 / n) - ISLE.deep;
	return dry + (dry > -0.1 ? isleRough(x, aside) * smooth(-0.1, 0.1, dry) : 0);
};

/**
 * The aspidochelone: a whale so old and so long asleep at the surface that its back has become an island, with sand
 * in its hollows, turf, scrub and palms, and the black stones of a fire somebody once lit there. Under the water it
 * is a whale still: slate above and pale under, barnacled, with an eye as big as a boat.
 */
export const isleParts = (): Geo => {
	const { ROCK, ROCK2, WEED, TURF, TURF2, SAND, HIDE, BELLY, BARNACLE, SEAM } = hues({
		ROCK: [0.33, 0.31, 0.28],
		ROCK2: [0.2, 0.2, 0.2],
		WEED: [0.07, 0.11, 0.06],
		TURF: [0.2, 0.3, 0.12],
		TURF2: [0.32, 0.36, 0.16],
		SAND: [0.7, 0.64, 0.48],
		HIDE: [0.1, 0.12, 0.14],
		BELLY: [0.56, 0.58, 0.56],
		BARNACLE: [0.7, 0.68, 0.6],
		SEAM: [0.03, 0.035, 0.045],
	});
	const L = ISLE.length;
	// The hummocks are in the skin itself where it is out of the water.
	const trunk = hose(0.0005, L - 0.0005, 96, 44, (x) => [isleTop(x), isleBottom(x), isleWide(x)], undefined, ISLE.square, (x, y, z) => (y - ISLE.deep > -0.1 ? isleRough(x, z) * smooth(-0.1, 0.1, y - ISLE.deep) : 0));
	const cell = (x: number, z: number, scale: number, seed: number) => hash(Math.floor(x * scale) * 7.31 + Math.floor(z * scale) * 3.17 + seed);
	const hide = (x: number, y: number, z: number, n: THREE.Vector3): Rgb => {
		const dry = y - ISLE.deep;
		// Under the water: a whale's hide, dark above and pale under, with the long pleats of the throat and barnacles in drifts.
		const e = y / Math.max(y > 0 ? isleTop(x) : isleBottom(x), 1e-3);
		let under = mix(BELLY, HIDE, smooth(-0.75, -0.3, e));
		const around = Math.atan2(z, -y);
		if (e < -0.35 && x > 4.4) under = mix(under, mix(HIDE, BELLY, 0.35), 0.7 * smooth(0.5, 0.85, Math.cos(around * 26)) * smooth(4.4, 5, x) * smooth(-0.35, -0.55, e));
		under = mix(under, BARNACLE, 0.55 * smooth(0.82, 0.95, cell(x, z + y, 9, 3)) * smooth(-0.9, -0.2, dry));
		// The tide's band: weed and barnacle where the sea washes it.
		const band = mix(WEED, BARNACLE, 0.6 * smooth(0.6, 0.9, cell(x, z, 16, 5)));
		// Out of it: weathered rock on the flanks; turf where the back is flat enough to hold soil, and sand in the hollows.
		const rock = mix(ROCK, ROCK2, 0.6 * cell(x, z, 5, 1) * (0.5 + 0.5 * cell(x, z, 13, 2)));
		const turf = mix(TURF, TURF2, cell(x, z, 7, 8));
		const soil = smooth(0.82, 0.95, n.y) * smooth(0.06, 0.16, dry) * smooth(0.25, 0.5, cell(x, z, 2.6, 11) + 0.35 * smooth(0.12, 0.28, dry));
		const sandy = smooth(0.8, 0.95, n.y) * smooth(0.015, 0.05, dry) * smooth(0.17, 0.1, dry + 0.05 * cell(x, z, 1.9, 21));
		const out = mix(mix(rock, turf, soil), SAND, sandy);
		return mix(mix(under, band, smooth(-0.14, -0.03, dry)), out, smooth(0.0, 0.07, dry));
	};
	/** Stands one of the land's own models (flora.ts) on the back: at `x` along and `z` aside, turned, sized, and tinted. */
	const stand = (id: FloraId, pick: number, x: number, z: number, turn = 0, size = 1, tint: Rgb = [1, 1, 1], sink = 0.01): Geo => {
		const model = flora(id, pick);
		const y = (isleBack(x - L / 2, z) ?? 0) + ISLE.deep - sink;
		const [c, sn] = [Math.cos(turn), Math.sin(turn)];
		const count = model.position.length / 3;
		const [position, normal, paint] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3)];
		for (let i = 0; i < count; i++) {
			const [px, py, pz] = [model.position[i * 3] ?? 0, model.position[i * 3 + 1] ?? 0, model.position[i * 3 + 2] ?? 0];
			const [nx, ny, nz] = [model.normal[i * 3] ?? 0, model.normal[i * 3 + 1] ?? 0, model.normal[i * 3 + 2] ?? 0];
			position.set([x + (px * c + pz * sn) * size, y + py * size, z + (-px * sn + pz * c) * size], i * 3);
			normal.set([nx * c + nz * sn, ny, -nx * sn + nz * c], i * 3);
			paint.set([(model.tint[i * 3] ?? 0) * tint[0], (model.tint[i * 3 + 1] ?? 0) * tint[1], (model.tint[i * 3 + 2] ?? 0) * tint[2]], i * 3);
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.BufferAttribute(position, 3));
		g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
		g.setAttribute("aTint", new THREE.BufferAttribute(paint, 3));
		g.setAttribute("aGlow", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
		return g;
	};
	// What grows and lies on it, where the back is high and level: only where there is back to stand on.
	const grown: Geo[] = [];
	const on = (x: number, z: number, least = 0.1) => (isleBack(x - L / 2, z) ?? -1) > least;
	const PALMS = [
		[5.15, 0.22, 0.4, 1.0],
		[5.5, -0.3, 2.6, 0.86],
		[4.5, 0.36, 4.0, 0.92],
		[4.2, -0.2, 1.4, 0.74],
		[6.15, 0.12, 5.2, 0.8],
	] as const;
	PALMS.forEach(([x, z, turn, size], n) => grown.push(stand("palm", n, x, z, turn, size)));
	for (let n = 0; n < 26; n++) {
		const [x, z] = [3.3 + 3.7 * hash(n * 3.1), (hash(n * 5.7) - 0.5) * 1.5];
		if (on(x, z, 0.12)) grown.push(stand("bush", n, x, z, hash(n) * TAU, 0.8 + 0.7 * hash(n + 40), [0.17, 0.3 + 0.08 * hash(n + 2), 0.13]));
	}
	for (let n = 0; n < 16; n++) {
		const [x, z] = [2.9 + 4.5 * hash(n * 2.3 + 50), (hash(n * 4.1 + 50) - 0.5) * 2.0];
		if (on(x, z, 0.0)) grown.push(stand("boulder", n, x, z, hash(n + 3) * TAU, 0.22 + 0.55 * hash(n + 70) ** 2, mix(ROCK, ROCK2, hash(n + 5)), 0.05));
	}
	grown.push(stand("fireRing", 0, 5.32, -0.02, 0.4, 1.3), stand("driftwood", 1, 5.6, 0.2, 1.1, 1), stand("driftwood", 0, 4.7, -0.5, 2.5, 0.9), stand("cairn", 0, 4.92, 0.05, 0, 1.2), stand("upturned", 0, 6.0, -0.42, 0.7, 0.55));

	// The whale under it. The flukes: broad, notched, a quarter of its length across.
	const FLUKE = [
		[0.3, 0],
		[0.1, 0.5],
		[-0.3, 1.1],
		[-0.75, 1.55],
		[-1.05, 1.72],
		[-1.02, 1.5],
		[-0.9, 1.25],
		[-0.9, 1.0],
		[-0.76, 0.82],
		[-0.74, 0.58],
		[-0.62, 0.38],
		[-0.58, 0.16],
		[-0.62, 0],
	] as const;
	const FLIPPER = [
		[0.3, 0],
		[0.34, 0.3],
		[0.22, 0.7],
		[0.0, 1.05],
		[-0.28, 1.3],
		[-0.46, 1.34],
		[-0.5, 1.1],
		[-0.42, 0.7],
		[-0.36, 0.3],
		[-0.32, 0],
	] as const;
	const finHide = (_x: number, _y: number, _z: number, n: THREE.Vector3): Rgb => mix(BELLY, HIDE, smooth(-0.3, 0.3, n.y));
	const eye = (s: 1 | -1) => trunk.at(7.3, -0.42, s);
	return string(
		[
			skin(trunk.geometry, hide),
			...grown,
			...both((s) => skin(flat(FLUKE.map(([x, z]) => [x, z * s] as const), 0.16, { rows: 14, cols: 10, crest: 0.25, sink: 0.1 }).translate(0.66, 0, 0), finHide)),
			...both((s) => {
				const at = trunk.at(6.2, -0.75, s);
				return skin(
					flat(FLIPPER.map(([x, z]) => [x, z * s] as const), 0.12, { rows: 14, taper: 0.6, cup: -0.03, sink: 0.2 })
						.rotateX(0.5 * s)
						.rotateY(-0.35 * s)
						.translate(at.point.x, at.point.y + 0.03, at.point.z - 0.06 * s),
					finHide,
				);
			}),
			// The eye, low on the side of the head and well under the water; and the line of the mouth below it.
			...both((s) => skin(onSkin(orb(0.085, 0, 0, 0, 1.2, 0.4, 1, 1.6), eye(s), 0.02), [0.02, 0.022, 0.03])),
			...both((s) => skin(onSkin(new THREE.TorusGeometry(0.1, 0.022, 6, 20).rotateX(Math.PI / 2).scale(1.2, 1, 1), eye(s), 0.012), mix(HIDE, BELLY, 0.2))),
			...both((s) => skin(seam(trunk, [[8.38, -0.2], [8.0, -0.5], [7.5, -0.72], [7.0, -0.82], [6.7, -0.7]], 0.05, s, 24, 0.004), SEAM)),
			// The blowholes: two slits on the crown of the head, out among the rocks.
			...both((s) => skin(seam(trunk, [[7.42, Math.PI / 2 - 0.05 * s], [7.3, Math.PI / 2 - 0.09 * s]], 0.03, 1, 6, 0.004), SEAM)),
		],
		0,
		L,
	);
};
/** Where its blowholes are, along from its middle. */
export const ISLE_BLOW = 7.36 - ISLE.length / 2;

/**
 * Lays the island fish: its middle at `x`, `z`, heading `heading`; `sink` how far under its sleeping height it has
 * gone, `pitch` how far its head is down (radians), and `shake` how hard its back shudders, 0 to 1.
 */
export const layIsle = (one: Strung, x: number, z: number, heading: number, sink: number, pitch: number, time: number, shake = 0, arch = 0) => {
	const [fx, fz] = [Math.cos(heading), Math.sin(heading)];
	const L = ISLE.length;
	const TAIL = 2.8;
	// The tail stock, from where it leaves the body back to the flukes: as it sleeps it rides up and down a little; as it
	// dives it arches, so that the flukes come up out of the sea on edge and go down after it. Built a step at a time
	// from the body back, each step turned a little more than the last.
	const STEPS = 16;
	const stock: [number, number][] = [];
	{
		let [along, y] = [(TAIL - L / 2) * Math.cos(pitch), -(TAIL - L / 2) * Math.sin(pitch)];
		stock.push([along, y]);
		for (let n = 1; n <= STEPS + 2; n++) {
			const u = n / STEPS;
			const turn = pitch + arch * u * u + 0.05 * Math.sin(time * 0.35) * u;
			along -= (TAIL / STEPS) * Math.cos(turn);
			y += (TAIL / STEPS) * Math.sin(turn);
			stock.push([along, y]);
		}
	}
	lay(one, L, (arc, p) => {
		let [along, y] = [(arc - L / 2) * Math.cos(pitch), -(arc - L / 2) * Math.sin(pitch)];
		if (arc < TAIL) {
			const f = Math.min(STEPS + 2, ((TAIL - arc) / TAIL) * STEPS);
			const a: [number, number] = stock[Math.floor(f)] ?? [along, y];
			const b: [number, number] = stock[Math.min(STEPS + 2, Math.floor(f) + 1)] ?? a;
			[along, y] = [a[0] + (b[0] - a[0]) * (f - Math.floor(f)), a[1] + (b[1] - a[1]) * (f - Math.floor(f))];
		}
		p.set(x + fx * along, -ISLE.deep - sink + y + shake * 0.012 * Math.sin(time * 27 + arc * 2.3), z + fz * along);
	});
	one.side.set(-fz, 0, fx);
};

// ── The seal folk ──────────────────────────────────────────────────────────────────────────────────────────────

/** A selkie's length, world units (a grey seal's 2.3 m). */
export const SEAL = 0.19;

/**
 * A selkie in its skin: a grey seal, as the stories say, and drawn as one (the long sloping head, the dappled coat,
 * the pale throat), with only this much wrong with it: the eyes are set a little forward, and are a little too
 * large, and look back.
 */
export const selkieParts = (): Geo => {
	const { COAT, DARK, THROAT, NOSE, EYE, PAD } = hues({
		COAT: [0.24, 0.26, 0.28],
		DARK: [0.06, 0.07, 0.08],
		THROAT: [0.56, 0.55, 0.5],
		NOSE: [0.025, 0.025, 0.03],
		EYE: [0.01, 0.01, 0.014],
		PAD: [0.4, 0.4, 0.38],
	});
	const L = SEAL;
	// From the hind flippers to the nose: a thick neck with no shoulder to it, and a grey seal's long head, its brow
	// and nose in one sloping line, the muzzle broad and deep.
	const round = curve([
		[0, 0.004],
		[0.012, 0.011],
		[0.04, 0.021],
		[0.075, 0.031],
		[0.1, 0.0345],
		[0.122, 0.033],
		[0.14, 0.0285],
		[0.152, 0.0255],
		[0.162, 0.0245],
		[0.171, 0.022],
		[0.179, 0.0175],
		[0.185, 0.0135],
		[0.1885, 0.008],
		[L, 0.0012],
	]);
	const crown = (x: number) => 1 - 0.1 * smooth(0.158, 0.186, x);
	const jaw = (x: number) => 1 - 0.16 * smooth(0.16, 0.185, x);
	const cheek = (x: number) => 1 + 0.07 * smooth(0.02, 0.1, x) * smooth(0.14, 0.1, x) + 0.12 * smooth(0.166, 0.18, x) * smooth(0.19, 0.184, x);
	const trunk = hose(0.0003, L - 0.0001, 72, 36, (x) => [round(x) * crown(x), round(x) * jaw(x), round(x) * cheek(x)], (u) => (u < 0.5 ? u * 1.2 : 0.6 + (u - 0.5) * 0.8));
	const coat = (x: number, y: number, z: number): Rgb => {
		const v = y / Math.max(round(x), 1e-4);
		let c = mix(THROAT, COAT, smooth(-0.75, -0.15, v));
		// Dark blotches over the back and flanks, running together along the spine and thinning out toward the belly.
		const girth = Math.atan2(y, z) * 0.03;
		const blotch = smooth(0.5, 0.68, noise(x * 85, girth * 85 + 9, 2)) * 0.8 + smooth(0.56, 0.72, noise(x * 210 + 5, girth * 210, 7)) * 0.4;
		c = mix(c, DARK, Math.min(0.85, blotch) * smooth(-0.85, 0.3, v));
		c = mix(c, mix(COAT, DARK, 0.5), 0.5 * smooth(0.5, 1, v));
		// The muzzle: paler pads where the whiskers grow, dark to the nose above them.
		c = mix(c, PAD, 0.7 * smooth(0.172, 0.181, x) * smooth(0.5, 0.0, Math.abs(v + 0.15)));
		return mix(c, NOSE, Math.max(smooth(0.1855, 0.1885, x) * smooth(-0.2, 0.3, v), smooth(0.1878, 0.1892, x)));
	};
	const FORE = [
		[0.01, 0],
		[0.011, 0.01],
		[0.004, 0.024],
		[-0.008, 0.031],
		[-0.017, 0.03],
		[-0.02, 0.018],
		[-0.017, 0.007],
		[-0.012, 0],
	] as const;
	const HIND = [
		[0.008, 0],
		[0.004, 0.012],
		[-0.014, 0.024],
		[-0.034, 0.028],
		[-0.042, 0.016],
		[-0.036, 0.004],
		[-0.02, 0],
	] as const;
	const eye = (s: 1 | -1) => trunk.at(0.1692, 0.8, s);
	return string(
		[
			skin(trunk.geometry, coat),
			// The fore flippers, held in against the chest as a seal holds them standing in the water.
			...both((s) => {
				const at = trunk.at(0.12, -0.95, s);
				return skin(
					flat(FORE.map(([x, z]) => [x, z * s] as const), 0.005, { taper: 0.6, cup: -0.04 })
						.rotateY(0.95 * s)
						.rotateX(1.25 * s)
						.translate(at.point.x, at.point.y + 0.004, at.point.z - 0.005 * s),
					mix(COAT, DARK, 0.45),
				);
			}),
			...both((s) => skin(flat(HIND.map(([x, z]) => [x, z * s] as const), 0.005, { taper: 0.6 }).rotateX(0.25 * s).translate(0.012, 0, 0.003 * s), mix(COAT, DARK, 0.55))),
			// The eyes: large, dark and wet, set a little further forward than a seal's are.
			...both((s) => skin(onSkin(orb(0.0066, 0, 0, 0, 1.08, 0.55, 1, 1.5), eye(s), 0.0024), EYE)),
			// The lids: a soft fold over each, which gives it the look it has.
			...both((s) => skin(seam(trunk, [[0.1632, 0.86], [0.1692, 1.1], [0.1752, 0.9]], 0.003, s, 10, 0.0006), mix(COAT, DARK, 0.45))),
			// The nose: two slits that close under water; and the line of the mouth, short, under the pads.
			...both((s) => skin(seam(trunk, [[0.1888, 0.55], [0.1868, 0.2]], 0.0016, s, 5, 0.0003), NOSE)),
			...both((s) => skin(seam(trunk, [[0.1892, -0.45], [0.185, -0.62], [0.1795, -0.66]], 0.0012, s, 8, 0.0003), mix(NOSE, COAT, 0.3))),
		],
		0,
		L,
	);
};
/**
 * Lays a selkie. `stand` is how upright it is in the water, 0 swimming along the top to 1 standing in it as a seal
 * does to look about; `high` how far its nose is out of the water; `face` the way it looks, and `nod` how far its
 * head is bent down from the line of its body to look level at whoever it watches.
 */
export const layseal = (one: Strung, x: number, z: number, face: number, stand: number, high: number, time: number, seed = 0) => {
	const [fx, fz] = [Math.cos(face), Math.sin(face)];
	const L = SEAL;
	// The body's lean from the level: upright it hangs a little forward of plumb, and its neck bends to bring the face level.
	const lean = stand * 1.25;
	const bob = 0.004 * Math.sin(time * 1.1 + seed);
	// Built from the nose back, by the angle of each part: the head level, the neck bending into the body's lean.
	const STEPS = 24;
	const pts: [number, number][] = [];
	let [r, y] = [0, high + bob];
	pts.push([r, y]);
	for (let n = 1; n <= STEPS + 2; n++) {
		const arc = (n / STEPS) * L;
		const pitch = lean * smooth(0.012, 0.075, arc) + 0.12 * (1 - stand) * Math.sin(time * 2.2 + seed + arc * 30) * smooth(0.05, 0.19, arc);
		r -= (L / STEPS) * Math.cos(pitch);
		y -= (L / STEPS) * Math.sin(pitch);
		pts.push([r, y]);
	}
	lay(one, L, (arc, p) => {
		const f = Math.min(STEPS + 2, Math.max(0, ((L - arc) / L) * STEPS));
		const a: [number, number] = pts[Math.floor(f)] ?? [0, 0];
		const b: [number, number] = pts[Math.min(STEPS + 2, Math.floor(f) + 1)] ?? a;
		const [pr, py] = [a[0] + (b[0] - a[0]) * (f - Math.floor(f)), a[1] + (b[1] - a[1]) * (f - Math.floor(f))];
		p.set(x + fx * pr, py, z + fz * pr);
	});
	one.side.set(-fz, 0, fx);
};

// ── The Flying Dutchman ────────────────────────────────────────────────────────────────────────────────────────

/** The Dutchman, world units: her length on deck (some 36 m), her beam, and where her three lanterns hang (in her own frame: x forward, y up from the waterline). */
export const SHIP = {
	length: 3.0,
	beam: 0.74,
	lanterns: [
		[-1.62, 0.78, 0],
		[-0.05, 1.62, 0],
		[0.82, 1.38, 0],
	],
	/** Her mastheads: where the storm's fire stands. */
	trucks: [
		[0.82, 2.22, 0],
		[-0.05, 2.62, 0],
		[-0.98, 1.86, 0],
	],
} as const;

/**
 * A fluyt of the Dutch East India run, about 1640: pear-shaped, round-sterned, narrow in the deck, three masts, the
 * fore and main square-rigged and the mizzen with a lateen. She is as the sea has left her: tarred planking gone
 * grey, weed at the waterline, her canvas thin and torn at the foot; and every sail drawing, though the wind is on
 * her bow. Her lanterns are lit, and they are the wrong colour.
 */
export const dutchmanParts = (): Geo => {
	const { TAR, GREY, WALE, WEED, DECK, SPAR, SAIL, STAIN, ROPE, HORN, PANE } = hues({
		TAR: [0.07, 0.06, 0.055],
		GREY: [0.26, 0.25, 0.23],
		WALE: [0.035, 0.03, 0.03],
		WEED: [0.08, 0.13, 0.07],
		DECK: [0.3, 0.27, 0.22],
		SPAR: [0.16, 0.13, 0.1],
		SAIL: [0.56, 0.57, 0.5],
		STAIN: [0.3, 0.32, 0.27],
		ROPE: [0.1, 0.09, 0.075],
		HORN: [0.5, 0.62, 0.42],
		PANE: [0.2, 0.3, 0.2],
	});
	const GLOW: Rgb = [0.5, 0.95, 0.62];
	const parts: Geo[] = [];
	// The hull. Her sheer rises a little to the bow and steeply to the stern; she is fullest forward of the middle and
	// tumbles home above the water so that her deck is narrow.
	const sheer = curve([
		[-1.5, 0.62],
		[-1.1, 0.5],
		[-0.6, 0.33],
		[0, 0.27],
		[0.7, 0.3],
		[1.2, 0.38],
		[1.5, 0.46],
	]);
	const keel = curve([
		[-1.5, 0.05],
		[-1.3, 0.22],
		[-0.8, 0.27],
		[0.6, 0.27],
		[1.2, 0.22],
		[1.42, 0.08],
		[1.5, 0.0],
	]);
	const beamAt = curve([
		[-1.5, 0.16],
		[-1.3, 0.27],
		[-0.8, 0.345],
		[0.2, 0.37],
		[0.9, 0.34],
		[1.25, 0.24],
		[1.42, 0.1],
		[1.5, 0.012],
	]);
	// Each section: widest at the water, drawn in to the deck (the tumblehome) and round under it.
	const section = (x: number, a: number): [number, number] => {
		const [s, c] = [Math.sin(a), Math.cos(a)];
		if (s >= 0) return [sheer(x) * s ** 0.8, beamAt(x) * Math.sign(c) * Math.abs(c) ** 0.55 * (1 - 0.3 * s * s)];
		return [-keel(x) * Math.abs(s) ** 0.8, beamAt(x) * Math.sign(c) * Math.abs(c) ** 0.7];
	};
	{
		const [rings, around] = [56, 28];
		const position: number[] = [];
		const index: number[] = [];
		for (let i = 0; i <= rings; i++) {
			const x = -1.5 + (3 * i) / rings;
			for (let j = 0; j < around; j++) {
				const [y, z] = section(x, (j / around) * TAU);
				position.push(x, y, z);
			}
		}
		for (let i = 0; i < rings; i++)
			for (let j = 0; j < around; j++) {
				const [a, b] = [i * around + j, i * around + ((j + 1) % around)];
				index.push(a, a + around, b, b, a + around, b + around);
			}
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
		g.setIndex(index);
		g.computeVertexNormals();
		parts.push(
			skin(g, (x, y, z, n) => {
				if (n.y > 0.8 && y > 0.2) return mix(DECK, GREY, 0.4 * noise(x * 14, 0, z * 9));
				// Tarred below and bleached above, no two strakes quite alike; weed where the sea reaches.
				const strake = noise(x * 1.6, y * 34, 3);
				const c = mix(TAR, GREY, smooth(0.0, 0.34, y) * (0.5 + 0.45 * strake));
				return mix(c, WEED, smooth(0.05, -0.02, y) * (0.45 + 0.55 * noise(x * 9, y * 12, 7)));
			}),
		);
	}
	// Two wales along each side, standing proud of the planking, and the ports of her upper tier, shut.
	for (const s of [1, -1]) {
		for (const [share, thick] of [
			[0.36, 0.018],
			[0.68, 0.016],
		] as const) {
			const at = (x: number): [number, number, number] => {
				const y = sheer(x) * share;
				const a = Math.asin(Math.min(1, (y / sheer(x)) ** (1 / 0.8)));
				return [x, y, s * (section(x, a)[1] + 0.004)];
			};
			for (let n = 0; n < 22; n++) parts.push(skin(beam(at(-1.44 + n * 0.13), at(-1.44 + (n + 1) * 0.13), thick, 0.012), WALE));
		}
		for (let n = 0; n < 7; n++) {
			const x = -0.95 + n * 0.3;
			const y = sheer(x) * 0.52;
			const a = Math.asin(Math.min(1, (y / sheer(x)) ** (1 / 0.8)));
			parts.push(skin(new THREE.BoxGeometry(0.05, 0.042, 0.012).translate(x, y, s * (section(x, a)[1] + 0.003)), WALE));
		}
	}
	// The stern: a flat tafferel above the round tuck, with a row of lit panes; the rudder under it.
	{
		const tafferel = new THREE.Shape([new THREE.Vector2(-0.15, 0.34), new THREE.Vector2(0.15, 0.34), new THREE.Vector2(0.125, 0.6), new THREE.Vector2(0.06, 0.7), new THREE.Vector2(-0.06, 0.7), new THREE.Vector2(-0.125, 0.6)]);
		parts.push(skin(new THREE.ExtrudeGeometry(tafferel, { depth: 0.04, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(-1.47, 0, 0), mix(GREY, TAR, 0.35)));
		for (const z of [-0.075, 0, 0.075]) parts.push(skin(new THREE.BoxGeometry(0.012, 0.075, 0.05).translate(-1.515, 0.5, z), PANE, [0.14, 0.3, 0.18]));
		parts.push(skin(new THREE.BoxGeometry(0.012, 0.014, 0.25).translate(-1.515, 0.44, 0), WALE), skin(new THREE.BoxGeometry(0.012, 0.014, 0.25).translate(-1.515, 0.56, 0), WALE));
		// The rudder, hung on the sternpost, most of it under the water.
		parts.push(skin(new THREE.BoxGeometry(0.13, 0.62, 0.022).translate(-1.54, -0.02, 0), TAR));
	}
	// The beakhead and the bowsprit, steeved up.
	parts.push(skin(tube([1.42, 0.4, 0], [2.3, 0.86, 0], 0.03, 0.018, 8), SPAR));
	parts.push(skin(beam([1.4, 0.34, 0], [1.78, 0.42, 0], 0.03, 0.05), TAR));
	// Rails along the waist, and the break of the poop.
	for (const s of [1, -1]) {
		for (let n = 0; n < 12; n++) {
			const [x0, x1] = [-1.45 + n * 0.24, -1.45 + (n + 1) * 0.24];
			const rail = (x: number): [number, number, number] => [x, sheer(x) * 0.985 + 0.055, s * beamAt(x) * 0.7 * 0.985];
			parts.push(skin(beam(rail(x0), rail(x1), 0.014, 0.014), WALE));
			parts.push(skin(beam([x0, sheer(x0) * 0.95, s * beamAt(x0) * 0.7], rail(x0), 0.01, 0.01), GREY));
		}
	}
	parts.push(skin(new THREE.BoxGeometry(0.03, 0.14, 0.42).translate(-0.72, 0.42, 0), GREY));
	// The masts, each with its top and the yards crossed on it; and the sails, every one set and drawing aft to forward.
	const cloth = (wide: number, wideFoot: number, tall: number, belly: number, seed: number): Geo => {
		const [cols, rows] = [8, 7];
		const position: number[] = [];
		const index: number[] = [];
		const tint: number[] = [];
		// Each side of it its own face, so that the lee side is in the sail's own shade.
		for (const face of [1, -1]) {
			const start = position.length / 3;
			for (let r = 0; r <= rows; r++) {
				const v = r / rows;
				for (let c = 0; c <= cols; c++) {
					const u = c / cols;
					const half = (wide + (wideFoot - wide) * v) / 2;
					// The foot is torn: it hangs in points, deepest where a cloth has gone.
					const torn = r === rows ? 0.16 * tall * hash(seed * 7 + c * 3.3) ** 2 + (hash(seed + c) > 0.78 ? 0.22 * tall : 0) : 0;
					const bag = belly * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.08)) ** 0.7;
					position.push(bag + face * 0.002, -tall * v + torn, (u - 0.5) * 2 * half);
					const cl = mix(SAIL, STAIN, 0.75 * smooth(0.55, 1, v) * (0.5 + 0.5 * hash(seed + c * 5)) + 0.25 * hash(seed * 3 + c + r * 9) + (c % 2 ? 0.07 : 0));
					tint.push(...cl);
				}
			}
			for (let r = 0; r < rows; r++)
				for (let c = 0; c < cols; c++) {
					// A cloth blown out of it here and there.
					if (r >= rows - 2 && hash(seed * 13 + c * 5 + r) > 0.86) continue;
					const a = start + r * (cols + 1) + c;
					const quad = [a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2];
					index.push(...(face > 0 ? quad : quad.reverse()));
				}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
		g.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
		g.setIndex(index);
		g.computeVertexNormals();
		const out = g.toNonIndexed();
		out.setAttribute("aGlow", new THREE.BufferAttribute(new Float32Array(out.getAttribute("position").count * 3), 3));
		return out;
	};
	const mast = (x: number, foot: number, tall: number, yards: readonly (readonly [number, number, number, number])[], seed: number) => {
		parts.push(skin(tube([x, foot, 0], [x - 0.04, tall * 0.62, 0], 0.036, 0.026, 8), SPAR));
		parts.push(skin(tube([x - 0.04, tall * 0.58, 0], [x - 0.06, tall, 0], 0.022, 0.01, 6), SPAR));
		// The top: a round platform where the topmast is stepped.
		parts.push(skin(new THREE.CylinderGeometry(0.085, 0.07, 0.02, 10).translate(x - 0.04, tall * 0.6, 0), SPAR));
		yards.forEach(([high, wide, drop, wideFoot], n) => {
			const at = x - 0.04 - 0.02 * (high / tall) + 0.035;
			parts.push(skin(tube([at, high, -wide / 2 - 0.04], [at, high, wide / 2 + 0.04], 0.015, 0.015, 6), SPAR));
			if (drop > 0) parts.push(cloth(wide, wideFoot, drop, 0.14 + 0.05 * hash(seed + n), seed * 10 + n).translate(at + 0.012, high - 0.012, 0));
		});
		// Shrouds to the sides, and a stay forward.
		for (const s of [1, -1]) for (const dx of [-0.16, -0.08, 0, 0.08]) parts.push(skin(beam([x - 0.04, tall * 0.6, s * 0.05], [x + dx - 0.05, sheer(x + dx) * 0.98, s * beamAt(x + dx) * 0.69], 0.006, 0.006), ROPE));
	};
	mast(0.82, 0.3, 2.2, [[1.0, 0.9, 0.62, 0.96], [1.62, 0.66, 0.5, 0.86], [2.0, 0.4, 0.3, 0.6]], 1);
	mast(-0.05, 0.27, 2.6, [[1.08, 1.04, 0.7, 1.1], [1.8, 0.76, 0.6, 0.98], [2.3, 0.46, 0.38, 0.7]], 2);
	mast(-0.98, 0.42, 1.85, [[1.5, 0.5, 0.3, 0.62]], 3);
	// The lateen on the mizzen: a long yard slung fore and aft, its sail a triangle.
	parts.push(skin(tube([-1.52, 1.34, 0.02], [-0.5, 0.62, 0.02], 0.014, 0.011, 6), SPAR));
	{
		const a: [number, number, number] = [-1.5, 1.32, 0.03];
		const b: [number, number, number] = [-0.52, 0.64, 0.03];
		const c: [number, number, number] = [-1.46, 0.72, 0.03];
		const g = new THREE.BufferGeometry();
		const m: [number, number, number] = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, 0.1];
		g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...m, ...b, ...c, ...m, ...c, ...a, ...m, ...b, ...a, ...m, ...c, ...b, ...m, ...a, ...c, ...m], 3));
		g.computeVertexNormals();
		parts.push(skin(g, (x) => mix(SAIL, STAIN, 0.3 + 0.4 * hash(Math.floor(x * 12)))));
	}
	// Stays from mast to mast and down to the bowsprit.
	for (const [from, to] of [
		[[0.76, 2.2, 0], [2.28, 0.85, 0]],
		[[0.78, 1.32, 0], [1.9, 0.64, 0]],
		[[-0.11, 2.6, 0], [0.78, 1.32, 0]],
		[[-0.09, 1.56, 0], [0.8, 0.5, 0]],
		[[-1.04, 1.85, 0], [-0.09, 1.56, 0]],
	] as const)
		parts.push(skin(beam(from, to, 0.006, 0.006), ROPE));
	// The lanterns: one great one on the stern, one in each of the two tops. Horn panes in a frame, and lit.
	SHIP.lanterns.forEach(([x, y, z], n) => {
		const size = n === 0 ? 1.5 : 1;
		parts.push(skin(new THREE.CylinderGeometry(0.03 * size, 0.024 * size, 0.07 * size, 6).translate(x, y, z), HORN, GLOW));
		parts.push(skin(new THREE.ConeGeometry(0.036 * size, 0.03 * size, 6).translate(x, y + 0.05 * size, z), WALE));
		parts.push(skin(new THREE.CylinderGeometry(0.03 * size, 0.03 * size, 0.008, 6).translate(x, y - 0.038 * size, z), WALE));
		if (n === 0) parts.push(skin(beam([x, y - 0.05, z], [-1.5, 0.64, 0], 0.012, 0.012), WALE));
		else parts.push(skin(beam([x, y + 0.06, z], [x + 0.03, y + 0.12, z], 0.006, 0.006), ROPE));
	});
	// A long pennant from the main truck, streaming forward.
	{
		const g = new THREE.BufferGeometry();
		const pts: number[] = [];
		for (let n = 0; n < 8; n++) {
			const [x0, x1] = [-0.1 + n * 0.09, -0.1 + (n + 1) * 0.09];
			const y = (x: number) => 2.56 + 0.03 * Math.sin(x * 14) - 0.04 * (x + 0.1);
			const w = (x: number) => 0.035 * (1 - (x + 0.1) / 0.75);
			pts.push(x0, y(x0) + w(x0), 0, x1, y(x1) + w(x1), 0.01, x0, y(x0) - w(x0), 0, x0, y(x0) - w(x0), 0, x1, y(x1) + w(x1), 0.01, x1, y(x1) - w(x1), 0.01);
		}
		g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
		g.computeVertexNormals();
		parts.push(skin(g, [0.36, 0.1, 0.08]));
	}
	return mergeGeometries(parts);
};

// ── St Elmo's fire ─────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The corposant: a brush of thin pale flames standing off the point of a mast, each a narrow tongue, the longest in
 * the middle. It gives its own light and takes none.
 */
export const fireParts = (): Geo => {
	const parts: Geo[] = [];
	const tongue = (lean: number, round: number, long: number, wide: number) => {
		const g = new THREE.ConeGeometry(wide, long, 5, 3).translate(0, long / 2, 0);
		// Drawn in at the foot as well as the tip: a tongue, not a spike.
		const at = g.getAttribute("position");
		for (let i = 0; i < at.count; i++) {
			const u = at.getY(i) / long;
			const fat = Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15)) ** 0.6 / Math.max(1 - u, 0.05);
			at.setX(i, at.getX(i) * Math.min(fat, 3));
			at.setZ(i, at.getZ(i) * Math.min(fat, 3));
		}
		g.rotateZ(lean).rotateY(round);
		return skin(g, [0.02, 0.03, 0.06], (_x, y) => mix([0.5, 0.62, 1.25], [0.2, 0.22, 0.7], smooth(0, long, y)));
	};
	parts.push(tongue(0, 0, 0.12, 0.007));
	for (let n = 0; n < 4; n++) parts.push(tongue(0.28 + 0.16 * hash(n), (n / 4) * TAU, 0.07 + 0.03 * hash(n + 9), 0.005));
	for (let n = 0; n < 3; n++) parts.push(tongue(0.7 + 0.2 * hash(n + 20), (n / 3) * TAU + 0.6, 0.035, 0.004));
	return mergeGeometries(parts);
};
