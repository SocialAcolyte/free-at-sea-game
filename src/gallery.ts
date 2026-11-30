/**
 * A gallery of every model, for looking at them outside the game: each build at its three levels on a deck of its own.
 * Query: `b` builds (comma list), `az` `el` `d` `cx` `cy` `cz` `fov` camera, `p` time of day (0 to 1), `calm` how rough the sea is,
 * `boats`, `links`, `sea` (seabed builds), `survey` (buoys), `place` (a place's land).
 * `dress` lays out a small town with every deck dressed for walking (`plain` leaves the dressing off); `upper` shows the
 * upper decks; `water` sets boats under way and splashes going (`follow` keeps the first boat in view); `life` brings sea animals by.
 * `props` lays out everything in `props.ts`: the things to pick up in a row on a beach with a settler beside them, both ladders
 * hung where they belong, the ending's vessels on the water, and the island creature in each of its states (`lurk` names one
 * state for all of them, `own` gives it its own material, `t` holds the clock still).
 */
import * as THREE from "three";
import { FREEBOARD } from "@/lab/tessellate/layout";
import { createScene, lightAt } from "@/lab/tessellate/scene";
import { createBoat } from "./game/boat";
import { createCreatures, createZoo } from "./game/creatures";
import { createLurker, type LurkerState, type PropId, prop, STERN_LADDER_AT } from "./game/props";
import { createModels, type LinkKind, type Side, UPPER_HEIGHT, upperDeck } from "./game/models";
import { createScenery } from "./game/scenery";
import { createSeabed, SEABED } from "./game/seabed";
import { FRAGMENT, painted, STILL, vertex } from "./game/shapes";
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
// `dress` lays out a small town to walk through, `upper` shows the upper decks, `water` puts boats and splashes on open sea.
const special = zoo || ["dress", "upper", "water", "life", "props"].some((key) => query.has(key));
const builds = special ? [] : ((query.get("b")?.split(",") as BuildId[] | undefined) ?? ALL);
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
if (query.has("dress")) {
	// A town on the game's own grid: a run of streets with a branch, houses and works along it, two parks, a dock at the end.
	const town: Record<string, readonly [string, number]> = {
		"-2,0": ["street", 1], "-1,0": ["street", 1], "0,0": ["street", 1], "1,0": ["street", 1], "2,0": ["street", 1], "3,0": ["dock", 1],
		"-2,-1": ["house", 1], "-1,-1": ["hall", 2], "0,-1": ["house", 2], "1,-1": ["clinic", 1], "2,-1": ["fish", 1], "3,-1": ["port", 1],
		"-4,1": ["grass", 2], "-3,1": ["grass", 1], "-2,1": ["house", 3], "-1,1": ["street", 1], "0,1": ["school", 1], "1,1": ["farm", 1], "2,1": ["bare", 1],
		"-2,2": ["factory", 1], "-1,2": ["house", 1],
	};
	const AROUND = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const;
	const spot = (q: number, r: number) => ({ x: Math.sqrt(3) * (q + r / 2), z: 1.5 * r });
	Object.entries(town).forEach(([key, [use, level]], owner) => {
		const [q, r] = key.split(",").map(Number) as [number, number];
		const at = spot(q, r);
		if (use !== "dock") {
			const under = scene.adopt(new THREE.Mesh(use === "street" ? float : deck, still));
			under.position.set(at.x, 0, at.z);
			const paint = MIDDLE[use as BuildId];
			if (paint) scene.adopt(new THREE.Mesh(painted(new THREE.CylinderGeometry(0.67, 0.67, 0.004, 6), paint), still)).position.set(at.x, FREEBOARD + 0.002, at.z);
		}
		if (use !== "bare") models.put(owner, at, use as BuildId, level, 0, true);
		const sides = AROUND.map(([dq, dr]): Side => {
			const there = town[`${q + dq},${r + dr}`]?.[0];
			return !there ? "water" : there === "street" ? "street" : there === "grass" ? "park" : "deck";
		});
		if (!query.has("plain")) models.dress(owner, at, use, sides);
	});
	// Links once everything stands: a path finds the street it leaves from.
	Object.entries(town).forEach(([key, [use]]) => {
		const [q, r] = key.split(",").map(Number) as [number, number];
		const at = spot(q, r);
		AROUND.slice(0, 3).forEach(([dq, dr]) => {
			const there = town[`${q + dq},${r + dr}`]?.[0];
			if (!there) return;
			const kind: LinkKind | null = use === "grass" && there === "grass" ? "lawn" : use === "street" && there === "street" ? "road" : use === "street" || there === "street" ? "path" : null;
			models.link(`${key}>${dq},${dr}`, kind, at, spot(q + dq, r + dr));
		});
	});
	// People, for scale.
	[[0.2, 0.1, 0.4], [-1.9, -0.12, 2], [1.75, 0.2, -1], [5.1, 0.1, 1.2], [-1.5, 1.6, 0.3]].forEach(([x, z, turn], n) => {
		const who = models.figure(n ? [0.2 + 0.2 * n, 0.5, 0.75 - 0.15 * n] : undefined);
		who.position.set(x as number, FREEBOARD + (n === 3 ? -0.28 : 0.03), z as number);
		who.rotation.y = turn as number;
	});
	if (query.has("boats")) {
		const tug = createBoat(scene, "tug");
		tug.moveTo(spot(3, 0).x + 1.7, 0);
		tug.face(Math.PI / 2);
	}
}
if (query.has("upper")) {
	// Each level of upper deck over a deck with a house on it, and someone at the foot of the stair.
	const material = scene.shader(vertex(0, 0.15), FRAGMENT);
	[1, 2, 3].forEach((level) => {
		const at = { x: (level - 2) * 2.3, z: 0 };
		scene.adopt(new THREE.Mesh(deck, still)).position.set(at.x, 0, at.z);
		counts.length = 0;
		const made = upperDeck(level).map((g) => (g.index ? g.toNonIndexed() : g));
		const merged = new THREE.BufferGeometry();
		const total = made.reduce((sum, g) => sum + g.getAttribute("position").count, 0);
		for (const name of ["position", "normal", "aTint"]) {
			const all = new Float32Array(total * 3);
			let offset = 0;
			for (const g of made) {
				all.set(g.getAttribute(name).array, offset);
				offset += g.getAttribute(name).count * 3;
			}
			merged.setAttribute(name, new THREE.BufferAttribute(all, 3));
		}
		scene.adopt(new THREE.Mesh(merged, material)).position.set(at.x, FREEBOARD, at.z);
		tally.push(`upper${level}: ${total / 3}`);
		models.put(900 + level, at, "house", 1, 0, true);
		models.dress(900 + level, at, "house", ["water", "water", "water", "water", "water", "water"]);
		const who = models.figure();
		who.position.set(at.x + 0.735, FREEBOARD, at.z + 0.36);
		const up = models.figure([0.3, 0.5, 0.8]);
		up.position.set(at.x - 0.1, FREEBOARD + UPPER_HEIGHT, at.z + 0.45);
	});
}
const boats: { x: number; z: number; heading: number; speed: number; move: (x: number, z: number) => void }[] = [];
if (query.has("water")) {
	// Boats under way at different speeds, each laying its wake, and splashes going off between them.
	[[-3, -2.5, 0.25, 2.6], [1, 2.5, 2.9, 1.2], [-1, 0.5, -1.2, 0.5]].forEach(([x, z, heading, speed], n) => {
		const boat = createBoat(scene, n === 1 ? "mover" : "tug");
		boat.face(-(heading as number));
		boats.push({ x: x as number, z: z as number, heading: heading as number, speed: speed as number, move: (bx, bz) => boat.moveTo(bx, bz) });
	});
}
// `life` brings a whale and a pod by at once, for their splashes and spray.
const life = query.has("life") ? createCreatures(scene, { climate: () => "lagoon" } as Parameters<typeof createCreatures>[1]) : null;
life?.hurry();
let before = 0;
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
const lurkers: { made: ReturnType<typeof createLurker>; state: LurkerState | null }[] = [];
if (query.has("props")) {
	const land = scene.shader(STILL, FRAGMENT);
	const afloat = scene.shader(vertex(0, 0.15), FRAGMENT);
	const BEACH = 0.3;
	// A beach to lay things on: a slab of sand standing out of the water.
	scene.adopt(new THREE.Mesh(painted(new THREE.BoxGeometry(5.4, 1, 1.6).translate(0, BEACH - 0.5, 0), [0.8, 0.71, 0.55]), land));
	const items: PropId[] = ["shell", "pearl", "kelp", "scrap", "wood", "fish", "ore", "fruit", "stone"];
	items.forEach((id, n) => {
		const x = (n - (items.length - 1) / 2) * 0.3;
		scene.adopt(new THREE.Mesh(prop(id), land)).position.set(x, BEACH + (id === "scrap" || id === "wood" ? 0.004 : 0), 0.3);
	});
	// Settlers for scale, stood on the sand rather than riding the swell as the decks' own do.
	const stand = (x: number, z: number, tint?: [number, number, number]) => {
		const who = models.figure(tint);
		who.material = land;
		who.position.set(x, BEACH, z);
		return who;
	};
	stand(-1.5, 0.3);
	stand(0.15, 0.42, [0.8, 0.3, 0.3]).rotation.y = 0.5;
	// The creature in each state, and one more going through them all in turn.
	const STATES: LurkerState[] = ["watching", "stalking", "chasing", "fleeing"];
	const only = query.get("lurk") as LurkerState | null;
	[...STATES, null].forEach((state, n) => {
		const made = createLurker(query.has("own") ? undefined : land);
		made.light(num("p", 0.3) > 0.5 ? 1 : 0);
		made.group.position.set((n - 2) * 0.34, BEACH, -0.35);
		made.group.rotation.y = num("face", 0);
		scene.adopt(made.group);
		lurkers.push({ made, state: only ?? state });
	});
	stand(-2 * 0.34 - 0.17, -0.35, [0.3, 0.5, 0.8]);
	// A deck with its railing, the ladder hung on its edge 0, and someone at the top of it.
	const home = { x: -1.2, z: 2.6 };
	scene.adopt(new THREE.Mesh(deck, still)).position.set(home.x, 0, home.z);
	models.dress(990, home, "bare", ["water", "water", "water", "water", "water", "water"]);
	scene.adopt(new THREE.Mesh(prop("ladder"), afloat)).position.set(home.x + 0.827, FREEBOARD, home.z);
	models.figure().position.set(home.x + 0.62, FREEBOARD, home.z + 0.12);
	// The tug, with the short ladder over its stern.
	const tug = createBoat(scene, "tug");
	tug.moveTo(1.4, 2.6);
	const short = scene.adopt(new THREE.Mesh(prop("sternLadder"), scene.shader(vertex(1, 1), FRAGMENT)));
	short.position.set(1.4 + STERN_LADDER_AT.x, STERN_LADDER_AT.y, 2.6);
	short.rotation.y = Math.PI;
	// The ending's vessels, on the water.
	(["ship", "seaplane", "newsBoat"] as PropId[]).forEach((id, n) => {
		const mesh = scene.adopt(new THREE.Mesh(prop(id), scene.shader(vertex(1, id === "ship" ? 0.4 : 1), FRAGMENT)));
		mesh.position.set([0, -3.6, 3.4][n] as number, 0, [6, 3.4, 4][n] as number);
		tally.push(`${id}: ${prop(id).getAttribute("position").count / 3}`);
	});
	for (const id of [...items, "ladder", "sternLadder"] as PropId[]) tally.push(`${id}: ${prop(id).getAttribute("position").count / 3}`);
}
if (query.has("place")) createScenery(scene).show(query.get("place") ?? "islands");
if (query.has("survey")) createSurvey(scene, [{ x: 0, z: 0 } as never, { x: 8, z: 0 } as never]).select(1);

const [az, el, distance, lookX, lookZ, cy] = [num("az", 1.1), num("el", 0.62), num("d", builds.length * 2.6 + 6), num("cx", 0), num("cz", 0), num("cy", 0.5)];
const light = lightAt(num("p", 0.3));
let splashed = 0;
let held = false;
const draw = (time: number) => {
	scene.resize();
	models.tick(time);
	life?.tick(Math.min(time - before, 0.1), { x: 0, z: 0, radius: 2 } as Parameters<NonNullable<typeof life>["tick"]>[1]);
	before = time;
	boats.forEach((boat, n) => {
		const [x, z] = [boat.x + Math.cos(boat.heading) * boat.speed * time, boat.z + Math.sin(boat.heading) * boat.speed * time];
		boat.move(x, z);
		scene.wake(n, x, z, boat.heading, boat.speed);
	});
	if (query.has("water") && time > splashed) {
		// A splash every so often, of different sizes, so rings of every age are on the water at once.
		const n = Math.round(splashed / 0.9);
		scene.ripple(4 + 2.2 * Math.cos(n * 2.4), 1.5 * Math.sin(n * 1.7) - 1, 0.5 + (n % 3) * 0.7);
		splashed += 0.9;
	}
	zoo?.tick(time, num("turn", 0));
	// Each creature holds its state; the last goes through all of them, a few seconds each.
	const lurk = (clock: number) =>
		lurkers.forEach(({ made, state }) => {
			const cycle = (["watching", "stalking", "chasing", "fleeing", "hidden"] as const)[Math.floor(clock / 3) % 5] as LurkerState;
			made.pose(clock, state ?? cycle, (state ?? cycle) === "stalking" ? 0.1 : 0.5);
		});
	// A held clock is walked up to, so a stride is caught where it would be at that moment.
	if (query.has("t") && !held) for (let at = 0; at < num("t", 0); at += 0.02) lurk(at);
	held = true;
	lurk(query.has("t") ? num("t", 0) : time);
	// `follow` keeps the first boat in the middle of the picture.
	const [cx, cz] = query.has("follow") && boats[0] ? [boats[0].x + Math.cos(boats[0].heading) * boats[0].speed * time + lookX, boats[0].z + Math.sin(boats[0].heading) * boats[0].speed * time + lookZ] : [lookX, lookZ];
	scene.frame(time, 0, (camera) => {
		camera.position.set(cx + Math.cos(el) * Math.cos(az) * distance, cy + Math.sin(el) * distance, cz + Math.cos(el) * Math.sin(az) * distance);
		camera.up.set(0, 1, 0);
		camera.fov = num("fov", 22);
		camera.updateProjectionMatrix();
		camera.lookAt(cx, cy, cz);
	}, { light, calm: num("calm", 0.3) });
};
let frames = 0;
const loop = (ms: number) => {
	draw(ms / 1000);
	if (++frames < 600) requestAnimationFrame(loop);
};
requestAnimationFrame(loop);

const note = document.createElement("pre");
note.textContent = tally.join("  ");
note.style.cssText = "position:fixed;left:8px;top:4px;margin:0;font:11px system-ui, sans-serif;color:#fff;white-space:pre-wrap;max-width:98vw";
if (!query.has("quiet")) document.body.append(note);
