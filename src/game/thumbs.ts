/**
 * Pictures of parts: each model drawn once, small, from a little above and to one side, in a steady daylight of its
 * own (so a part looks the same at midnight as at noon), and kept as an image the page can show as often as it likes.
 * The bar along the bottom of the view and the picker of every part are made of these.
 *
 * They are drawn with the game's own renderer into a small target and read back: no second canvas, no second context.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { COLOURS, type PartId } from "./blocks";
import { KIT } from "./kit";
import type { Rgb } from "./shapes";

const VERTEX = `
attribute vec3 aTint;
varying vec3 vTint;
varying vec3 vView;
void main() {
	vTint = aTint;
	vec4 v = modelViewMatrix * vec4(position, 1.);
	vView = v.xyz;
	gl_Position = projectionMatrix * v;
}`;
// Lit from over the left shoulder: tops brightest, the face turned to the eye next, the side away darkest. A tint
// over 1.2 in red is a lamp's glow and over 1.2 in blue a window's pane, as in the game's own shader (shapes.ts).
const FRAGMENT = `
uniform float uAlpha;
varying vec3 vTint;
varying vec3 vView;
void main() {
	vec3 N = normalize(cross(dFdx(vView), dFdy(vView)));
	float sun = max(dot(N, normalize(vec3(-.42, .78, .46))), 0.);
	float lamp = step(1.2, vTint.r);
	float pane = step(1.2, vTint.b) * (1. - lamp);
	vec3 paint = mix(min(vTint, 1.), vec3(.17, .29, .4), pane);
	vec3 c = paint * (.5 + .66 * sun) + pane * .3 * pow(sun, 3.);
	gl_FragColor = vec4(mix(c, vec3(1., .86, .52), lamp), uAlpha);
}`;

/** How big a picture is drawn, in pixels: shown at a third of that or less, so it is sharp on any screen. */
export const THUMB_PX = 168;

export interface ThumbModel {
	solid: THREE.BufferGeometry[];
	glass?: THREE.BufferGeometry[];
}
/** From where a model is looked at: round from its front (radians, toward +x) and up from level. */
export interface ThumbView {
	round: number;
	up: number;
}
const PART_VIEW: ThumbView = { round: 0.62, up: 0.5 };

export const createThumbs = (scene: TessellateScene) => {
	const made = new Map<string, string>();
	let target: THREE.WebGLRenderTarget | null = null;
	const stage = new THREE.Scene();
	const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
	const material = (alpha: number) =>
		new THREE.ShaderMaterial({
			vertexShader: VERTEX,
			fragmentShader: FRAGMENT,
			uniforms: { uAlpha: { value: alpha } },
			side: THREE.DoubleSide,
			transparent: alpha < 1,
			depthWrite: alpha >= 1,
			// What is behind the glass keeps its own cover: the picture's edge stays clean when it is laid on the page.
			...(alpha < 1 ? { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } : {}),
		});
	const [opaque, clear] = [material(1), material(0.4)];
	const paper = typeof document === "undefined" ? null : document.createElement("canvas");
	const pen = paper?.getContext("2d") ?? null;
	if (paper) paper.width = paper.height = THUMB_PX;

	const draw = (model: ThumbModel, view: ThumbView) => {
		if (!pen || !paper) return "";
		target ??= new THREE.WebGLRenderTarget(THUMB_PX, THUMB_PX, { samples: 4, depthBuffer: true });
		const meshes = [...model.solid.map((g) => new THREE.Mesh(g, opaque)), ...(model.glass ?? []).map((g) => new THREE.Mesh(g, clear))];
		meshes.forEach((mesh, n) => {
			mesh.frustumCulled = false;
			mesh.renderOrder = n < model.solid.length ? 0 : 1;
			stage.add(mesh);
		});
		// The eye stands off along its line of sight, and the frame is drawn tight round what it sees.
		const box = new THREE.Box3();
		for (const mesh of meshes) {
			mesh.geometry.computeBoundingBox();
			if (mesh.geometry.boundingBox) box.union(mesh.geometry.boundingBox);
		}
		const middle = box.getCenter(new THREE.Vector3());
		const from = new THREE.Vector3(Math.sin(view.round) * Math.cos(view.up), Math.sin(view.up), Math.cos(view.round) * Math.cos(view.up));
		eye.position.copy(middle).addScaledVector(from, 20);
		eye.up.set(0, 1, 0);
		eye.lookAt(middle);
		eye.updateMatrixWorld();
		let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
		for (let n = 0; n < 8; n++) {
			const seen = new THREE.Vector3(n & 1 ? box.max.x : box.min.x, n & 2 ? box.max.y : box.min.y, n & 4 ? box.max.z : box.min.z).applyMatrix4(eye.matrixWorldInverse);
			[x0, x1, y0, y1] = [Math.min(x0, seen.x), Math.max(x1, seen.x), Math.min(y0, seen.y), Math.max(y1, seen.y)];
		}
		const half = (Math.max(x1 - x0, y1 - y0) / 2) * 1.06 || 1;
		const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
		Object.assign(eye, { left: cx - half, right: cx + half, top: cy + half, bottom: cy - half, near: 0.01, far: 60 });
		eye.updateProjectionMatrix();
		scene.drawTo(target, stage, eye);
		const drawn = scene.pixels(target);
		for (const mesh of meshes) {
			stage.remove(mesh);
			mesh.geometry.dispose();
		}
		// Read back bottom row first, and with its colour already thinned by its cover at the edges: the page wants neither.
		const image = pen.createImageData(THUMB_PX, THUMB_PX);
		for (let y = 0; y < THUMB_PX; y++) {
			for (let x = 0; x < THUMB_PX; x++) {
				const [i, o] = [((THUMB_PX - 1 - y) * THUMB_PX + x) * 4, (y * THUMB_PX + x) * 4];
				const cover = drawn[i + 3] ?? 0;
				const k = cover > 0 ? 255 / cover : 0;
				image.data[o] = Math.min(255, (drawn[i] ?? 0) * k);
				image.data[o + 1] = Math.min(255, (drawn[i + 1] ?? 0) * k);
				image.data[o + 2] = Math.min(255, (drawn[i + 2] ?? 0) * k);
				image.data[o + 3] = cover;
			}
		}
		pen.putImageData(image, 0, 0);
		return paper.toDataURL("image/png");
	};
	const of = (key: string, model: () => ThumbModel | null, view: ThumbView = PART_VIEW) => {
		const had = made.get(key);
		if (had !== undefined) return had;
		// A model that cannot be drawn has no picture, and is not tried again.
		const url = (() => {
			try {
				const what = model();
				return what ? draw(what, view) : "";
			} catch {
				return "";
			}
		})();
		made.set(key, url);
		return url;
	};
	return {
		/** A picture by a name of the caller's choosing, drawn the first time it is asked for: "" where there is nothing to draw it on. */
		of,
		/** A part of the kit in a style and a paint (an index into `COLOURS`; 0 is the part's own). */
		part(id: PartId, style = 0, colour = 0) {
			return of(`part:${id}:${style}:${colour}`, () => {
				const kit = KIT[id](style);
				const tint: Rgb = (COLOURS[colour]?.tint as Rgb | null | undefined) ?? kit.own;
				for (const g of kit.paint) {
					const at = g.getAttribute("aTint");
					for (let i = 0; i < at.count; i++) at.setXYZ(i, at.getX(i) * tint[0], at.getY(i) * tint[1], at.getZ(i) * tint[2]);
				}
				return { solid: [...kit.paint, ...kit.fixed], ...(kit.glass ? { glass: kit.glass } : {}) };
			});
		},
		/** How many have been drawn: for a test that they are drawn once. */
		count: () => made.size,
		dispose() {
			target?.dispose();
			opaque.dispose();
			clear.dispose();
			made.clear();
		},
	};
};
export type Thumbs = ReturnType<typeof createThumbs>;
