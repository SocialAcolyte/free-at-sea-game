/**
 * A gallery of every model, for looking at them outside the game: each build at its three levels on a deck of its own.
 * Query: `b` builds (comma list), `az` `el` `d` camera, `p` time of day (0 to 1), `boats`, `links`, `sea` (seabed builds), `survey` (buoys), `place` (a place's land).
 */
import * as THREE from "three";
import { FREEBOARD } from "@/lab/tessellate/layout";
import { createScene, lightAt } from "@/lab/tessellate/scene";
import { createBoat } from "./game/boat";
import { createZoo } from "./game/creatures";
import { createModels, type LinkKind } from "./game/models";
import { createScenery } from "./game/scenery";
import { createSeabed, SEABED } from "./game/seabed";
import { FRAGMENT, painted, vertex } from "./game/shapes";
import { createSurvey } from "./game/survey";
import type { BuildId } from "./game/world";

const ALL: BuildId[] = ["house", "grass", "fish", "farm", "mine", "port", "comms", "drones", "hall", "school", "clinic", "solar", "factory", "street", "dock", "aquarium", "wind", "lighthouse", "station"] as BuildId[];
/** What the deck shader paints under some builds, stood in for here by a flat disc. */
const MIDDLE: Partial<Record<BuildId, readonly [number, number, number]>> = {
	fish: [0.05, 0.3, 0.42],
	farm: [0.24, 0.17, 0.1],
	mine: [0.26, 0.24, 0.22],
	drones: [0.2, 0.22, 0.25],
	grass: [0.27, 0.38, 0.17],
	solar: [0.1, 0.14, 0.26],
};

const query = new URLSearchParams(location.search);
const num = (key: string, or: number) => Number(query.get(key) ?? or);
const canvas = document.querySelector<HTMLCanvasElement>("[data-gallery]");
if (!canvas) throw new Error("No canvas");

const scene = createScene(canvas, { compact: false });
// Every mesh the models stand is counted, so the heaviest build shows.
const counts: number[] = [];
const adopt = scene.adopt.bind(scene);
scene.adopt = ((object: THREE.Object3D) => {
	const geometry = (object as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
	if (geometry?.getAttribute("position")) counts.push(geometry.getAttribute("position").count / 3);
	return adopt(object);
}) as typeof scene.adopt;
// Only the gallery's own decks: the lab's cells are put away.
scene.cells.instanceCount = 0;
const models = createModels(scene);
// Lit and floated the way the models are, so they sit on these decks as they do on the game's.
const still = scene.shader(vertex(0, 0.15), FRAGMENT);
// `zoo` shows the sea animals instead: one of each, swimming on the spot above the water. `turn` faces them another way.
const zoo = query.has("zoo") ? createZoo(scene) : null;
Object.assign(window, { __zoo: zoo });
const builds = zoo ? [] : ((query.get("b")?.split(",") as BuildId[] | undefined) ?? ALL);
const GAP = 2.5;
const deck = painted(new THREE.CylinderGeometry(0.955, 0.955, FREEBOARD + 0.5, 6).translate(0, (FREEBOARD - 0.5) / 2, 0), [0.74, 0.75, 0.74]);
const float = painted(new THREE.CylinderGeometry(0.42, 0.42, FREEBOARD + 0.5, 6).translate(0, (FREEBOARD - 0.5) / 2, 0), [0.74, 0.75, 0.74]);
const spots: { x: number; z: number }[] = [];
const tally: string[] = [];
builds.forEach((build, column) => {
	for (const level of [1, 2, 3]) {
		// One build alone is laid out side by side, so its three levels can be looked at closely.
		const at = builds.length === 1 ? { x: (level - 2) * 2.1, z: 0 } : { x: (column - (builds.length - 1) / 2) * GAP, z: (level - 2) * GAP };
		spots.push(at);
		if (build !== "dock") {
			const under = scene.adopt(new THREE.Mesh(build === "street" ? float : deck, still));
			under.position.set(at.x, 0, at.z);
			const paint = MIDDLE[build];
			if (paint) {
				const disc = scene.adopt(new THREE.Mesh(painted(new THREE.CylinderGeometry(0.67, 0.67, 0.004, 6), paint), still));
				disc.position.set(at.x, FREEBOARD + 0.002, at.z);
			}
		}
		counts.length = 0;
		// Houses are turned by their owner's number: pick one that leaves the door facing +z.
		let owner = (column * 3 + level) * 40;
		while (Math.floor(Math.abs(Math.sin(owner * 91.7)) * 6) !== num("turn", 0)) owner++;
		models.put(owner, at, build, level, 0, true);
		tally.push(`${build}${level}: ${counts.reduce((a, b) => a + b, 0)}`);
	}
});
if (query.has("links")) {
	(["lawn", "road", "path"] as LinkKind[]).forEach((kind, n) => {
		const x = (n - 1) * GAP * 1.2;
		models.link(kind, kind, { x: x - 0.9, z: 2 * GAP }, { x: x + 0.9, z: 2 * GAP });
	});
}
if (query.has("boats")) {
	createBoat(scene, "tug").moveTo(-1.6, 2 * GAP + (query.has("links") ? 2 : 0));
	createBoat(scene, "mover").moveTo(1.6, 2 * GAP + (query.has("links") ? 2 : 0));
}
if (query.has("sea")) {
	const seabed = createSeabed(scene);
	SEABED.forEach((kind, n) => seabed.place(kind.id, (n - 2) * 8, 6));
	scene.seeBelow(0.22);
}
if (query.has("place")) createScenery(scene).show(query.get("place") ?? "islands");
if (query.has("survey")) createSurvey(scene, [{ x: 0, z: 0 } as never, { x: 8, z: 0 } as never]).select(1);

const [az, el, distance, cx, cz, cy] = [num("az", 1.1), num("el", 0.62), num("d", builds.length * 2.6 + 6), num("cx", 0), num("cz", 0), num("cy", 0.5)];
const light = lightAt(num("p", 0.3));
const draw = (time: number) => {
	scene.resize();
	models.tick(time);
	zoo?.tick(time, num("turn", 0));
	scene.frame(time, 0, (camera) => {
		camera.position.set(cx + Math.cos(el) * Math.cos(az) * distance, cy + Math.sin(el) * distance, cz + Math.cos(el) * Math.sin(az) * distance);
		camera.up.set(0, 1, 0);
		camera.fov = num("fov", 22);
		camera.updateProjectionMatrix();
		camera.lookAt(cx, cy, cz);
	}, { light, calm: 0.3 });
};
let frames = 0;
const loop = (ms: number) => {
	draw(ms / 1000);
	if (++frames < 600) requestAnimationFrame(loop);
};
requestAnimationFrame(loop);

const note = document.createElement("pre");
note.textContent = tally.join("  ");
note.style.cssText = "position:fixed;left:8px;top:4px;margin:0;font:11px monospace;color:#fff;white-space:pre-wrap;max-width:98vw";
if (!query.has("quiet")) document.body.append(note);
