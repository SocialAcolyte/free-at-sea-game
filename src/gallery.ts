/**
 * A gallery of every model, for looking at them outside the game: by default the building kit (kit.ts), put together
 * as a cabin on pontoons. Query: `kit` with `row` (every part of a group `g` in each of its styles) or `roofs` (every
 * roof covering); `wall` paints the cabin's walls. `az` `el` `d` `cx` `cy` `cz` `fov` camera, `p` time of day (0 to 1),
 * `calm` how rough the sea is, `boats`, `sea` (seabed builds), `survey` (buoys), `place` (a place's land).
 * `water` sets boats under way and splashes going (`follow` keeps the first boat in view); `life` brings sea animals by.
 * `props` lays out everything in `props.ts`: the things to pick up in a row on a beach with a settler beside them, both ladders
 * hung where they belong, the ending's vessels on the water, and the island creature in each of its states (`lurk` names one
 * state for all of them, `own` gives it its own material, `t` holds the clock still).
 * `lights` stands flames about: `x,y,z,r,g,b,reach` for each, with `;` between (colour and reach may be left off: a torch's).
 * `weather` is `storm` or `windy`, from the first frame (`strike=2` holds a lightning flash from that second on, `under` in
 * metres puts the eye below the surface). With `p` for the hour: `p=1` is night.
 * `myth` shows one of the sea's legends as it is met (`kraken`, `krakenbody`, `serpent`, `aspidochelone`, `selkie`, `dutchman`,
 * `stelmo`): `lift` holds it over the water, `out`, `head`, `rear`, `hold`, `sink`, `pitch`, `stand`, `high`, `fire` pose it.
 * `reef=warm` (or `cold`, or `mixed`) swims the eye over the bottom at `ex`, `ez`, `up` over it, looking `yaw` and `pitch`.
 * The hex decks' builds, their levels, upper decks, sea rooms and domes have gone to the town builder
 * (the `town-builder-seed` tag), and with them their sheet here.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FREEBOARD } from "@/lab/tessellate/layout";
import { createScene, lightAt } from "@/lab/tessellate/scene";
import { createBoat } from "./game/boat";
import { createCreatures, createZoo } from "./game/creatures";
import { createMythZoo } from "./game/mythworld";
import { createPelagic, createPelagicZoo, type Kind as LifeKind } from "./game/pelagic";
import { SPECIES } from "./game/species";
import { kitBaked, kitPost, STOREY, U } from "./game/kit";
import { COLOURS, type PartId, PARTS, stylesOf } from "./game/blocks";
import { BOAT_ARM_AT, BOAT_LAMP_AT, BOAT_NET_AT, BUNK_SLEEP, createBoatArm, type FitId, FLAME_AT, gear } from "./game/gear";
import { createLurker, type LurkerState, type PropId, prop, STERN_LADDER_AT } from "./game/props";
import { RUBBISH, rubbishShape } from "./game/trash";
import { createModels } from "./game/models";
import { createBody, createHand, type Gait, type GearId, type HandAction, type ToolId } from "./game/rig";
import { biomeOf, climateAt } from "./game/biomes";
import { createScenery } from "./game/scenery";
import { createSeabed, fishParts, floorAt, SEABED } from "./game/seabed";
import { FRAGMENT, painted, type Rgb, shade, STILL, vertex } from "./game/shapes";
import { createSurvey } from "./game/survey";
import { Batch, flora, type FloraId } from "./game/flora";
import { sculptIsland, sculptReady } from "./game/sculpt";
import { createWeather, type WeatherKind } from "./game/weather";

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
const models = createModels(scene);
// Lit and floated the way the models are, so they sit on these decks as they do on the game's.
const still = scene.shader(vertex(0, 0.15), FRAGMENT);
// `zoo` shows the sea animals instead: one of each, swimming on the spot above the water. `turn` faces them another way.
// `zoo=shark` (a comma list) shows only those, the first in the middle; `man` stands a swimmer's height beside them for scale;
// `zy` lifts them higher (to look up at their bellies), `roll` lays them over and `t` holds the clock.
const zoo = query.has("zoo") ? createZoo(scene, query.get("zoo")?.split(",").filter(Boolean)) : null;
Object.assign(window, { __zoo: zoo });
// `zoo=fish` shows a shoal's three kinds of fish side by side, each half a unit long, the second in the middle.
if (query.get("zoo")?.split(",").includes("fish")) [0, 1, 2].forEach((kind) => scene.adopt(new THREE.Mesh(mergeGeometries(fishParts(kind)), still)).position.set((kind - 1) * 0.6, 1.2 + num("zy", 0), 0));
// The open water's species (`pelagic.ts`) in the zoo too: a row of their own behind the others, or alone when only they are named.
// `pose` sets how far each has its sail up, its wings spread or its mouth open (1 by default); `zy` how high they are held
// (below 0 is under the water: put the eye there with `under`), `glow` how bright what glows is.
const zooNames = query.get("zoo")?.split(",").filter(Boolean) ?? [];
const openWater = zooNames.filter((name) => name in SPECIES);
const pelagicZoo = query.has("zoo") && (!zooNames.length || openWater.length) ? createPelagicZoo(scene, openWater, zooNames.length ? 0 : 2.4) : null;
// `school` brings one group of the open water's life (a kind in `pelagic.ts`'s LIFE, as `ball`) at `sx`,`sz`, living as it does in
// the game, in `climate`'s sea; `t` runs it on that far and holds it there. Seen best from under the water (`under`).
const school = query.has("school") ? createPelagic(scene, { climate: query.get("climate") ?? "lagoon", keep: false }) : null;
Object.assign(window, { __school: school });
// `myth` shows one of the sea's legends (`mythworld.ts`) as it is met, in the water: `lift` holds it that far over the sea,
// `out` is how far its coils or arms stand out of it, `head` how high a serpent's head is held, `turn` the way it faces.
const mythZoo = query.has("myth") ? createMythZoo(scene, query.get("myth") ?? "") : null;
// `water` puts boats and splashes on open sea. With nothing else asked for, the kit is shown.
const special = zoo || school || mythZoo || ["water", "life", "props", "place", "rig", "hand", "gear", "sheet", "reef", "craft", "flora"].some((key) => query.has(key));
const kitShown = query.has("kit") || !special;
const GAP = 2.5;
const tally: string[] = [];
const DECK = FREEBOARD;
/** Kit parts as one mesh: each made, turned a quarter `turn` times, and stood at cell `cx`, `cz` (in cells) at height `y`. */
const kitMesh = () => {
	const parts: THREE.BufferGeometry[] = [];
	const put = (made: THREE.BufferGeometry[], cx: number, cz: number, turn = 0, y = 0) => parts.push(...made.map((g) => g.rotateY((turn * Math.PI) / 2).translate(cx * U, y, cz * U)));
	const done = (material: THREE.Material = scene.shader(vertex(0, 0.15), FRAGMENT)) => scene.adopt(new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), material));
	return { put, done };
};
/** A raft of the kit, `w` cells by `d` about a point: pontoons, a deck on them, and a rail round all but its −z side. */
const kitRaft = (x: number, z: number, w: number, d: number) => {
	const raft = kitMesh();
	const [x0, z0] = [x / U - w / 2, z / U - d / 2];
	for (let i = 0; i < w; i++)
		for (let k = 0; k < d; k++) {
			raft.put(kitBaked("float"), x0 + i + 0.5, z0 + k + 0.5, 0, DECK - STOREY * 2);
			raft.put(kitBaked("floor"), x0 + i + 0.5, z0 + k + 0.5, 0, DECK - STOREY);
			raft.put(kitBaked("floor"), x0 + i + 0.5, z0 + k + 0.5, 0, DECK);
			if (k === d - 1) raft.put(kitBaked("rail"), x0 + i + 0.5, z0 + k + 0.5, 0, DECK);
			if (i === w - 1) raft.put(kitBaked("rail"), x0 + i + 0.5, z0 + k + 0.5, 1, DECK);
			if (i === 0) raft.put(kitBaked("rail"), x0 + i + 0.5, z0 + k + 0.5, 3, DECK);
		}
	return raft.done();
};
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
if (query.has("boats")) {
	createBoat(scene, "tug").moveTo(-1.6, 2 * GAP);
	createBoat(scene, "mover").moveTo(1.6, 2 * GAP);
	createBoat(scene, "skiff").moveTo(0, 2 * GAP + 1.4);
}
// `craft` lines up the seaplanes, the airships and the hovercraft (or those named: `craft=be12,lun`), side by side on the water, bows to +x.
if (query.has("craft")) {
	const ALL = ["hover", "srn6", "mbr2", "be12", "be200", "lun", "blimp", "v6"] as const;
	const named = query.get("craft")?.split(",").filter((one): one is (typeof ALL)[number] => (ALL as readonly string[]).includes(one)) ?? [];
	let z = 0;
	for (const kind of named.length ? named : ALL) {
		const boat = createBoat(scene, kind);
		boat.moveTo(0, z);
		boat.face(0);
		z += kind === "lun" || kind === "v6" ? 2.6 : kind === "hover" ? 0.6 : 1.8;
	}
}
/** `reef` puts the eye down among the life of the bottom. */
let reefBed: ReturnType<typeof createSeabed> | null = null;
let reefEye: { x: number; y: number; z: number } | null = null;
if (query.has("reef")) {
	const kind = query.get("reef");
	reefBed = createSeabed(scene);
	reefBed.waters(kind === "warm" ? "warm" : kind === "cold" ? "cold" : null);
	const [ex, ez] = [num("ex", 0), num("ez", 0)];
	reefEye = { x: ex, y: floorAt(ex, ez) + num("up", 0.35), z: ez };
	// `parade` lines up one of every reef animal in front of the eye, to look at.
	if (query.has("parade")) reefBed.parade(num("px", ex - 1.2), num("pz", ez + 0.6));
	scene.seeBelow(1);
	Object.assign(window, { __reef: reefBed });
}
if (query.has("sea")) {
	const seabed = createSeabed(scene);
	SEABED.forEach((kind, n) => seabed.place(kind.id, (n - 2) * 8, 6));
	scene.seeBelow(0.22);
}
const lurkers: { made: ReturnType<typeof createLurker>; state: LurkerState | null }[] = [];
if (kitShown) {
	// The building kit: every part in a row, or put together as a cabin on pontoons.
	const { put, done } = kitMesh();
	const wall = COLOURS[num("wall", 4)]?.tint as Rgb | undefined;
	if (query.has("row")) {
		// Every part (`g` picks a group: build, fit or live) along x, each of its styles along z.
		const group = query.get("g") ?? "build";
		PARTS.filter((part) => part.group === group).forEach((part, n) => {
			stylesOf(part.id).forEach((_, style) => {
				put(kitBaked("floor"), n * 2, style * 2.4, 0, DECK);
				put(kitBaked(part.id, undefined, style), n * 2, style * 2.4, 0, DECK);
			});
		});
	} else if (query.has("roofs")) {
		// Houses of every roof covering, each three cells deep and two wide: one long slope each side.
		for (let r = 0; r < 5; r++) {
			const ox = r * 3.2 - 6;
			for (let x = 0; x < 2; x++)
				for (let z = 0; z < 4; z++) {
					put(kitBaked("floor"), ox + x, z, 0, DECK);
					for (const [e, ok] of [[0, z === 3], [2, z === 0], [1, x === 1], [3, x === 0]] as const) if (ok) put(kitBaked(z === 3 && x === 0 && e === 0 ? "door" : "wall", undefined, r % 4), ox + x, z, e, DECK);
					put(kitBaked("roof", undefined, r, z < 2 ? z : 3 - z, z === 1 || z === 2), ox + x, z, z < 2 ? 2 : 0, DECK + STOREY);
				}
		}
	} else {
		for (let x = -3; x < 3; x++) for (let z = -2; z < 2; z++) {
			put(kitBaked("float"), x + 0.5, z + 0.5, 0, DECK - STOREY);
			put(kitBaked("float"), x + 0.5, z + 0.5, 0, DECK - STOREY * 2);
			put(kitBaked("floor"), x + 0.5, z + 0.5, 0, DECK);
		}
		const front = ["window", "door", "window"] as const;
		for (let n = 0; n < 3; n++) {
			put(kitBaked(front[n] ?? "wall", wall), n - 1, -0.5, 0, DECK);
			put(kitBaked(n === 1 ? "window" : "wall", wall), n - 1, -1.5, 2, DECK);
			put(kitBaked("roof"), n - 1, -0.5, 0, DECK + STOREY);
			put(kitBaked("roof"), n - 1, -1.5, 2, DECK + STOREY);
		}
		for (const [x, turn] of [[-1, 3], [1, 1]] as const) for (const z of [-1.5, -0.5]) put(kitBaked(z === -0.5 ? "window" : "wall", wall), x, z, turn, DECK);
		for (const [x, z, turn] of [[1, -0.5, 0], [-1, -0.5, 3], [-1, -1.5, 2], [1, -1.5, 1]] as const) put(kitPost(), x, z, turn, DECK);
		for (let x = -3; x < 3; x++) if (x !== 0) put(kitBaked("rail"), x + 0.5, 1.5, 0, DECK);
		for (const z of [0.5, 1.5]) for (const [x, turn] of [[-2.5, 3], [2.5, 1]] as const) put(kitBaked("rail"), x, z, turn, DECK);
		put(kitBaked("solar"), 2.5, -1.5, 0, DECK);
		put(kitBaked("tank"), -2.5, -1.5, 0, DECK);
		put(kitBaked("wind"), 2.5, -0.5, 0, DECK);
	}
	done();
	const who = models.figure([0.8, 0.3, 0.3]);
	who.position.set(0.02, DECK, 0.12);
	who.rotation.y = 0.4;
}
if (query.has("props")) {
	const land = scene.shader(STILL, FRAGMENT);
	const afloat = scene.shader(vertex(0, 0.15), FRAGMENT);
	const BEACH = 0.3;
	// A beach to lay things on: a slab of sand standing out of the water.
	scene.adopt(new THREE.Mesh(painted(new THREE.BoxGeometry(5.4, 1, 1.6).translate(0, BEACH - 0.5, 0), [0.8, 0.71, 0.55]), land));
	const items: PropId[] = ["shell", "pearl", "kelp", "scrap", "wood", "fish", "ore", "fruit", "stone", "gem"];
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
	// A raft of the kit with its rail, the ladder hung on its open side, and someone at the top of it.
	const home = { x: -1.2, z: 2.6 };
	kitRaft(home.x, home.z, 6, 4);
	const ladder = scene.adopt(new THREE.Mesh(prop("ladder"), afloat));
	ladder.position.set(home.x, FREEBOARD, home.z - 2 * U);
	ladder.rotation.y = Math.PI / 2;
	models.figure().position.set(home.x, FREEBOARD, home.z - 1.5 * U);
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
	// The rubbish adrift, off the beach, as the game draws it.
	RUBBISH.forEach(({ id }, n) => scene.adopt(new THREE.Mesh(rubbishShape(id), afloat)).position.set((n - 1.5) * 0.5, 0, 1.15));
	for (const id of [...items, "ladder", "sternLadder"] as PropId[]) tally.push(`${id}: ${prop(id).getAttribute("position").count / 3}`);
}
// `rig` stands the jointed body up in its gaits: `rig=all` one of each in a row, or `rig=walk` (a comma list) with
// `strip=8&dt=0.06` laying one gait out at eight moments `dt` apart, so a whole stride shows at once. `t` holds the
// clock (each body is walked up to its moment from rest), `speed` and `pitch` are passed to `pose`, `wear` and `hold`
// dress it, `face` turns it, `old` stands the old stiff figure beside it.
const GAITS: Gait[] = ["idle", "walk", "run", "swim", "tread", "dive", "vault", "climb", "fall", "sleep", "sit", "hurt"];
const SPEEDS: Partial<Record<Gait, number>> = { walk: 0.56, run: 0.8, swim: 0.4, dive: 0.4, climb: 0.12 };
const GROUND = 0.3;
const bodies: { body: ReturnType<typeof createBody>; gait: Gait; at: number; done: boolean }[] = [];
const sunOf = (p: number) => {
	const el = (lightAt(p).elevation * Math.PI) / 180;
	return new THREE.Vector3(Math.cos(el) * Math.cos(3.55), Math.sin(el), Math.cos(el) * Math.sin(3.55));
};
const stage = (w: number, d: number, tint: [number, number, number] = [0.74, 0.75, 0.74], x = 0, z = 0) => scene.adopt(new THREE.Mesh(painted(new THREE.BoxGeometry(w, 1, d).translate(x, GROUND - 0.5, z), tint), scene.shader(STILL, FRAGMENT)));
const standBody = (x: number, z: number, gait: Gait, at = 1, tint?: [number, number, number], y = GROUND) => {
	// `mat` dresses the bodies in the scene's own material instead of theirs.
	const body = createBody(tint, query.has("mat") ? scene.shader(STILL, FRAGMENT) : query.has("own") ? undefined : (vertex, fragment, own) => scene.shader(vertex, fragment, own));
	body.group.userData.casts = true;
	body.group.position.set(x, y, z);
	body.light(lightAt(num("p", 0.3)).night, sunOf(num("p", 0.3)), lightAt(num("p", 0.3)));
	scene.adopt(body.group);
	bodies.push({ body, gait, at, done: false });
	return body;
};
if (query.has("rig")) {
	stage(8, 2.4);
	const list = (query.get("rig") || "all") === "all" ? GAITS : (query.get("rig") as string).split(",") as Gait[];
	const strip = num("strip", 1);
	list.forEach((gait, row) => {
		for (let k = 0; k < strip; k++) {
			const x = strip > 1 ? (k - (strip - 1) / 2) * num("gap", 0.19) : (row - (list.length - 1) / 2) * num("gap", 0.22);
			const z = strip > 1 ? (row - (list.length - 1) / 2) * 0.3 : 0;
			// Water gaits are held up where they can be seen, as if the stage's top were the surface.
			const lift = gait === "swim" || gait === "tread" ? 0.07 : gait === "dive" ? 0.06 : gait === "sleep" ? 0 : 0;
			const body = standBody(x, z, gait, num("t", 0) + k * num("dt", 0.08), ([undefined, [0.3, 0.5, 0.8], [0.8, 0.3, 0.3], [0.3, 0.6, 0.4], [0.6, 0.4, 0.7], [0.9, 0.5, 0.2]] as const)[query.has("folk") ? row % 6 : row % 2] as [number, number, number] | undefined, GROUND + lift);
			body.group.rotation.y = num("face", 0);
			for (const id of query.get("wear")?.split(",") ?? []) body.wear(id as GearId, true);
			if (query.get("hold")) body.hold(query.get("hold") as ToolId);
			if (query.has("raise")) body.raise(num("raise", 1), true);
			if (gait === "vault") scene.adopt(new THREE.Mesh(painted(new THREE.BoxGeometry(0.16, 0.075, 0.008).translate(-0.02, 0.0375, 0), [0.95, 0.95, 0.93]), scene.shader(STILL, FRAGMENT))).position.set(x, GROUND, z + 0.05 - 0.1 * Math.min(1, (num("t", 0) + k * num("dt", 0.08)) / 0.75));
			if (gait === "climb") scene.adopt(new THREE.Mesh(prop("ladder"), scene.shader(STILL, FRAGMENT))).position.set(x, GROUND + 0.3, z + 0.02 + 0.024);
		}
	});
	const triangles = (root: THREE.Object3D, seen: boolean) => {
		let sum = 0;
		root.traverse((node) => {
			const mesh = node as THREE.Mesh;
			if (mesh.isMesh && (mesh.visible || !seen)) sum += mesh.geometry.getAttribute("position").count / 3;
		});
		return sum;
	};
	if (bodies[0]) tally.push(`body: ${triangles(bodies[0].body.group, true)} shown, ${triangles(bodies[0].body.group, false)} with all its gear`);
	const spare = createHand();
	tally.push(`hand: ${triangles(spare.group, true)} shown`);
	if (query.has("old")) {
		const who = models.figure();
		who.material = scene.shader(STILL, FRAGMENT);
		who.position.set(-((strip > 1 ? strip : list.length) / 2) * 0.22 - 0.12, GROUND, 0);
	}
}
// A swimmer beside the zoo's animals, for their size: `man=x` puts them along the row.
if (zoo && query.has("man")) standBody(num("man", 0), 0.25, "swim", 1, undefined, 1.2);
// `hand` looks through the colonist's eyes on a deck, with the right hand in view: `hand=swing&t=0.2` holds an action
// `t` seconds in (`hand=idle` just rests), `hold` puts a tool in it, `moving`, `turning`, `under` and `wet` are its sway.
const hand = query.has("hand") ? createHand(undefined, (vertex, fragment, own) => scene.shader(vertex, fragment, own)) : null;
if (hand) {
	scene.adopt(hand.group);
	hand.light(lightAt(num("p", 0.3)).night, sunOf(num("p", 0.3)), lightAt(num("p", 0.3)));
	if (query.get("hold")) hand.hold(query.get("hold") as ToolId);
	if (query.has("suit")) hand.wear("wetsuit", true);
	// A raft of the kit to stand on, and a cabin's wall and a planter ahead.
	kitRaft(0.4, 0.2, 14, 10);
	const ahead = kitMesh();
	for (let n = 0; n < 4; n++) ahead.put(kitBaked(n === 1 ? "window" : n === 2 ? "door" : "wall"), 9 + 0.5, -2 + n + 0.5, 3, DECK);
	ahead.put(kitBaked("planter"), 6.5, 3.5, 0, DECK);
	ahead.done();
	const play = query.get("hand") || "idle";
	const sway = { moving: num("moving", 0), wet: query.has("wet"), under: query.has("under"), turn: num("turning", 0), telescope: num("telescope", 0) };
	if (query.has("t")) {
		// Walked up to the moment: half a second of rest, then the action, a sixtieth at a time.
		for (let at = 0; at <= 0.5 + num("t", 0) + 1e-6; at += 1 / 60) {
			if (play !== "idle" && Math.abs(at - 0.5) < 1 / 120) hand.play(play as HandAction, query.has("for") ? num("for", 1) : undefined);
			hand.update(at, 1 / 60, sway);
		}
	}
}
// `gear` lays out what `gear.ts` makes: `gear=all` the tools, the worn gear and the home pod's fittings on a stage with
// people among them; `gear=boat` the tug with its crane, net and lamp (`net=out` shoots the net; `slew`, `lift`,
// `knuckle`, `drop` pose the crane); `gear=wreck`.
let craneArm: ReturnType<typeof createBoatArm> | undefined;
if (query.has("gear")) {
	const what = query.get("gear") || "all";
	const land = scene.shader(STILL, FRAGMENT);
	const lay = (id: ToolId | GearId | FitId, x: number, z: number, turn = 0, y = GROUND) => {
		const mesh = scene.adopt(new THREE.Mesh(gear(id), land));
		mesh.position.set(x, y, z);
		mesh.rotation.y = turn;
		tally.push(`${id}: ${gear(id).getAttribute("position").count / 3}`);
		return mesh;
	};
	if (what === "sizes") {
		// Every piece measured, to check `GEAR_SIZE` against: reach across the ground from the origin, top and bottom.
		for (const id of ["knife", "spear", "torch", "net", "lamp", "hammer", "mask", "fins", "tank", "wetsuit", "vest", "helmet", "greaves", "boots", "bunk", "workbench", "campfire", "torchPost", "boatArm", "boatNet", "boatNetOut", "boatLamp", "wreck", "crate"] as (ToolId | GearId | FitId)[]) {
			const at = gear(id).getAttribute("position");
			let [reach, top, bottom] = [0, -9, 9];
			for (let i = 0; i < at.count; i++) {
				reach = Math.max(reach, Math.hypot(at.getX(i), at.getZ(i)));
				top = Math.max(top, at.getY(i));
				bottom = Math.min(bottom, at.getY(i));
			}
			tally.push(`${id}: r ${reach.toFixed(3)} top ${top.toFixed(3)} bottom ${bottom.toFixed(3)} tris ${at.count / 3}\n`);
		}
	} else if (what === "all") {
		stage(3, 1.6, [0.74, 0.75, 0.74]);
		(["knife", "spear", "torch", "net", "lamp", "hammer", "telescope"] as ToolId[]).forEach((id, n) => lay(id, (n - 3) * 0.13, 0.42));
		(["mask", "fins", "tank", "wetsuit", "vest", "helmet", "greaves", "boots"] as GearId[]).forEach((id, n) => lay(id, (n - 3.5) * 0.13, 0.24));
		standBody(-0.56, 0.3, "idle");
		lay("bunk", -0.55, -0.15);
		const sleeper = standBody(-0.55 + BUNK_SLEEP.x, -0.15 + BUNK_SLEEP.z, "sleep", 1, [0.3, 0.5, 0.8], GROUND + BUNK_SLEEP.y);
		sleeper.group.rotation.y = BUNK_SLEEP.turn;
		lay("workbench", -0.1, -0.2);
		standBody(-0.1, -0.1, "idle", 1, [0.8, 0.3, 0.3]).group.rotation.y = Math.PI;
		lay("campfire", 0.3, -0.1);
		const sitter = standBody(0.39, -0.1, "sit", 1, [0.3, 0.6, 0.4]);
		sitter.group.rotation.y = -Math.PI / 2;
		void FLAME_AT;
		lay("torchPost", 0.5, -0.2);
		standBody(0.56, -0.12, "idle", 1, [0.6, 0.4, 0.7]).hold("torch");
		lay("crate", 0.72, -0.15, 0.3);
		lay("crate", 0.81, -0.13, -0.2);
		lay("crate", 0.76, -0.14, 0.9, GROUND + 0.07);
	} else if (what === "boat") {
		const tug = createBoat(scene, "tug");
		tug.moveTo(0, 0);
		const afloat = scene.shader(vertex(1, 1), FRAGMENT);
		const fit = (id: FitId, at: { x: number; y: number; z: number }) => {
			scene.adopt(new THREE.Mesh(gear(id), afloat)).position.set(at.x, at.y, at.z);
			tally.push(`${id}: ${gear(id).getAttribute("position").count / 3}`);
		};
		fit(query.get("net") === "out" ? "boatNetOut" : "boatNet", BOAT_NET_AT);
		fit("boatLamp", BOAT_LAMP_AT);
		craneArm = createBoatArm(afloat);
		craneArm.group.position.set(BOAT_ARM_AT.x, BOAT_ARM_AT.y, BOAT_ARM_AT.z);
		scene.adopt(craneArm.group);
		if (query.has("slew")) craneArm.pose(num("slew", 0), num("lift", 0.6), num("knuckle", -1), num("drop", 0.05));
		const who = createBody();
		who.group.position.set(-0.36, 0.105, -0.1);
		who.light(lightAt(num("p", 0.3)).night, sunOf(num("p", 0.3)), lightAt(num("p", 0.3)));
		scene.adopt(who.group);
		bodies.push({ body: who, gait: "idle", at: 0, done: false });
	} else {
		stage(8, 5, [0.62, 0.58, 0.46]);
		lay(what as FitId, 0, 0);
		standBody(0, 1.6, "idle");
	}
}
// `sheet` is the contact sheet: every model in the game in one scene, by family, each with someone beside it for scale.
// Row by row going toward +z: every part of the building kit (z 6.5) and a raft of it with its boarding ladder; the tug with its fittings, the other boats
// and the ending's vessels (z 10.5); on a stage (z 15) the things to pick up, the tools, the gear, the home pod's
// fittings, the body in every gait and the Gaunt; the seabed builds stood on a stage of their own (z 19); the wreck
// (z 25); and the sea animals in a line (z 31). Aim the camera at a family with `cx`, `cz`, `d`.
const sheetZoo = query.has("sheet") ? createZoo(scene) : null;
if (query.has("sheet")) {
	const land = scene.shader(STILL, FRAGMENT);
	const afloat = scene.shader(vertex(0, 0.15), FRAGMENT);
	const lit = (body: ReturnType<typeof createBody>) => body;
	// Every part of the kit in a row, each in its own paint, someone at the end for scale; and a raft of it with its ladder.
	const kit = kitMesh();
	PARTS.forEach((part, n) => kit.put(kitBaked(part.id as PartId), (n - PARTS.length / 2) * 2, 6.5 / U, 0, DECK));
	kit.done(afloat);
	standBody(((PARTS.length / 2) * 2 + 2) * U, 6.5, "idle", 1, undefined, FREEBOARD);
	kitRaft(-8, 6.5, 6, 4);
	const ladder = scene.adopt(new THREE.Mesh(prop("ladder"), afloat));
	ladder.position.set(-8, FREEBOARD, 6.5 - 2 * U);
	ladder.rotation.y = Math.PI / 2;
	standBody(-8, 6.5 - 1.5 * U, "idle", 1, undefined, FREEBOARD);
	// Boats: the tug fitted out, the mover, a lane boat, and the ending's vessels.
	const tug = createBoat(scene, "tug");
	tug.moveTo(-8, 10.5);
	const riding = scene.shader(vertex(1, 1), FRAGMENT);
	for (const [id, at] of [["boatNet", BOAT_NET_AT], ["boatLamp", BOAT_LAMP_AT], ["boatArm", BOAT_ARM_AT]] as const) scene.adopt(new THREE.Mesh(gear(id), riding)).position.set(-8 + at.x, at.y, 10.5 + at.z);
	standBody(-8.36, 10.4, "idle", 1, undefined, 0.105);
	const tug2 = createBoat(scene, "tug");
	tug2.moveTo(-5.6, 10.5);
	scene.adopt(new THREE.Mesh(gear("boatNetOut"), riding)).position.set(-5.6 + BOAT_NET_AT.x, BOAT_NET_AT.y, 10.5);
	createBoat(scene, "mover").moveTo(-3.2, 10.5);
	createBoat(scene, "cargo").moveTo(-1, 10.5);
	(["newsBoat", "seaplane", "ship"] as PropId[]).forEach((id, n) => scene.adopt(new THREE.Mesh(prop(id), scene.shader(vertex(1, id === "ship" ? 0.4 : 1), FRAGMENT))).position.set([1.2, 3, 6.5][n] as number, 0, 10.5));
	// The stage: what is picked up, held, worn and lived with, the body in every gait, and the Gaunt.
	stage(14, 3, [0.8, 0.71, 0.55], 0, 15);
	const lay = (geometry: THREE.BufferGeometry, x: number, z: number, turn = 0) => {
		const mesh = scene.adopt(new THREE.Mesh(geometry, land));
		mesh.position.set(x, GROUND, 15 + z);
		mesh.rotation.y = turn;
	};
	(["shell", "pearl", "kelp", "scrap", "wood", "fish", "ore", "fruit", "stone", "gem"] as PropId[]).forEach((id, n) => lay(prop(id), -6.5 + n * 0.28, 1));
	standBody(-6.8, 16, "idle");
	(["knife", "spear", "torch", "net", "lamp", "hammer", "telescope"] as ToolId[]).forEach((id, n) => lay(gear(id), -3.6 + n * 0.22, 1));
	(["mask", "fins", "tank", "wetsuit", "vest", "helmet", "greaves", "boots"] as GearId[]).forEach((id, n) => lay(gear(id), -2 + n * 0.2, 1));
	const diver = standBody(-0.3, 16, "idle", 1, [0.8, 0.3, 0.3]);
	for (const id of ["mask", "fins", "tank", "wetsuit"] as GearId[]) diver.wear(id, true);
	diver.hold("spear");
	const guard = standBody(-0.05, 16, "idle", 1, [0.3, 0.6, 0.4]);
	for (const id of ["vest", "helmet", "greaves", "boots"] as GearId[]) guard.wear(id, true);
	guard.hold("torch");
	lay(gear("bunk"), 0.8, 0.9);
	const asleep = standBody(0.8 + BUNK_SLEEP.x, 15.9 + BUNK_SLEEP.z, "sleep", 1, [0.3, 0.5, 0.8], GROUND + BUNK_SLEEP.y);
	asleep.group.rotation.y = BUNK_SLEEP.turn;
	lay(gear("workbench"), 1.4, 0.9);
	lay(gear("campfire"), 1.9, 1);
	standBody(2.02, 16, "sit", 1, [0.6, 0.4, 0.7]).group.rotation.y = -Math.PI / 2;
	lay(gear("torchPost"), 2.3, 0.9);
	lay(gear("crate"), 2.6, 0.95, 0.3);
	GAITS.forEach((gait, n) => lit(standBody(-6 + n * 0.3, 14.3, gait, 0.4 + n * 0.07, n % 2 ? [0.3, 0.5, 0.8] : undefined, GROUND + (gait === "swim" || gait === "tread" || gait === "dive" ? 0.07 : 0))));
	(["watching", "stalking", "chasing", "fleeing"] as LurkerState[]).forEach((state, n) => {
		const made = createLurker(land);
		made.group.position.set(3.4 + n * 0.4, GROUND, 15);
		scene.adopt(made.group);
		lurkers.push({ made, state });
	});
	standBody(3.1, 15, "idle");
	// Seabed builds, lifted from the bottom onto a stage of their own.
	stage(46, 4, [0.5, 0.56, 0.5], 0, 19.5);
	const seabed = createSeabed(scene);
	SEABED.forEach((kind, n) => {
		const [x, z] = [(n - 2.5) * 7, 19.5];
		let last: THREE.Object3D | null = null;
		const keep = scene.adopt.bind(scene);
		scene.adopt = ((object: THREE.Object3D) => (last = keep(object))) as typeof scene.adopt;
		seabed.place(kind.id, x, z);
		scene.adopt = keep;
		(last as THREE.Object3D | null)?.position.setY(GROUND - floorAt(x, z));
		standBody(x + 1, z + 1.5, "idle");
	});
	// The wreck.
	stage(8, 5, [0.5, 0.56, 0.5], 0, 25.5);
	lay(gear("wreck"), 0, 10.5);
	lay(gear("crate"), 1.2, 12.2);
	standBody(0, 27.4, "idle");
}
// `flora` stands the land's most-seen models in a row on a pad of sand, each in a tropical island's paint: two palms,
// two broadleaf trees and an oak (flora.ts), the bush and boulder stamped among them, and the sculpted shrub, boulder and
// driftwood the ground is strewn with (sculpt.ts, finest level), each at about the size it is met at.
if (query.has("flora")) {
	const land = scene.shader(STILL, FRAGMENT);
	const pad = new Batch();
	const SAND: Rgb = [0.86, 0.78, 0.6];
	const TOP = 0.25;
	pad.parts([painted(new THREE.BoxGeometry(8, 0.4, 2.6).translate(0, TOP - 0.2, 0), SAND)]);
	const row: [FloraId, number, Rgb | number, number][] = [
		["palm", 0, 1, 1],
		["palm", 1, 1, 1],
		["jungle", 0, 1, 1],
		["jungle", 1, 1, 1],
		["oak", 0, 1, 1],
		["bush", 0, [0.16, 0.4, 0.18], 1],
		["boulder", 0, [0.5, 0.45, 0.4], 1],
	];
	row.forEach(([id, pick, tone, s], n) => pad.put(flora(id, pick), -3.3 + n * 0.85, TOP, -0.4, 0.6, s, s, tone));
	// Behind them, on a pad of their own, what the placement rules draw (terrain/place.ts): each of the three kinds
	// of each, a row a kind, all blown up to about 0.7 across so the small ones can be looked at. `rule=marram` shows
	// only that one, its three kinds side by side across the middle of the pad.
	pad.parts([painted(new THREE.BoxGeometry(8, 0.4, 3).translate(0, TOP - 0.2, -2.85), shade(SAND, 0.6))]);
	const only = query.get("rule");
	const rules: [FloraId, number, Rgb | number][] = [
		["shells", 0.7, 1],
		["marram", 2.4, 1],
		["tundra", 1.8, 1],
		["thrift", 4.5, 1],
		["outcrop", 0.75, [0.5, 0.45, 0.4]],
		["rubble", 0.7, 1],
		["sponge", 0.7, 1],
		["tableCoral", 0.7, 1],
	];
	for (const [n, [id, s, tone]] of rules.filter(([id]) => !only || id === only).entries()) for (const pick of [0, 1, 2]) pad.put(flora(id, pick), only ? (pick - 1) * 1.1 : -3.3 + n * 0.94, TOP, only ? -2.8 : -1.9 - pick * 0.9, 0.4, s * (only ? 1.4 : 1), s * (only ? 1.4 : 1), tone);
	scene.adopt(new THREE.Mesh(pad.geometry(), land));
	void sculptReady().then(() => {
		const made = sculptIsland();
		const stand = (geometry: THREE.BufferGeometry, tone: Rgb, x: number, z: number, s: number) => {
			const g = geometry.clone();
			const tint = g.getAttribute("aTint");
			for (let i = 0; i < tint.count; i++) tint.setXYZ(i, tint.getX(i) * tone[0], tint.getY(i) * tone[1], tint.getZ(i) * tone[2]);
			const mesh = scene.adopt(new THREE.Mesh(g, land));
			mesh.position.set(x, TOP - 0.01, z);
			mesh.scale.setScalar(s);
		};
		[0, 1, 2].forEach((n) => {
			stand(made.shrub[n]?.levels[0] as THREE.BufferGeometry, [0.3, 0.5, 0.25], -2.6 + n * 0.75, 0.55, 0.34);
			stand(made.boulder[n]?.levels[0] as THREE.BufferGeometry, [0.5, 0.45, 0.4], 0.0 + n * 0.75, 0.55, 0.4);
		});
		stand(made.driftwood[0]?.levels[0] as THREE.BufferGeometry, [1, 1, 1], 2.6, 0.55, 0.5);
	});
}
// `place` shows a place's land on its own, dressed for `climate` (a map's id). `eye=x,z` stands the camera on the land there
// at a settler's eye height, looking along `yaw` (radians) and tipped by `pitch`; `night` is how dark, as the game's lurkers see it.
const scenery = query.has("place") ? createScenery(scene) : null;
scenery?.show(query.get("place") ?? "isles");
// `far=x,z` shows the land from another point of the world, as a traveller nearing it sees it: every sea near there is built.
const far = query.get("far")?.split(",").map(Number) as [number, number] | undefined;
if (scenery && far) for (let n = 0; n < 6; n++) scenery.near(far[0], far[1]);
if (scenery) {
	Object.assign(window, { __scenery: scenery, __sceneryInfo: scenery.info() });
	tally.push(JSON.stringify(scenery.info()));
}
const eye = query.get("eye")?.split(",").map(Number) as [number, number] | undefined;
if (query.has("survey")) createSurvey(scene, [{ x: 0, z: 0 } as never, { x: 8, z: 0 } as never]).select(1);

const [az, el, distance, lookX, lookZ, cy] = [num("az", 1.1), num("el", 0.62), num("d", query.has("sheet") ? 63 : 6), num("cx", 0), num("cz", 0), num("cy", 0.5)];
const kind: WeatherKind = query.get("weather") === "storm" ? "Storm" : query.get("weather") === "windy" ? "Windy" : "Clear";
// The game dims the day under weather and roughens the sea: the same here.
const dim = kind === "Storm" ? 0.55 : kind === "Windy" ? 0.9 : 1;
const raw = lightAt(num("p", 0.3));
// A sea's land is seen in that sea's own light, mist and water.
const sea = scenery ? climateAt(biomeOf(query.get("place") ?? "isles").x + (far?.[0] ?? 0), biomeOf(query.get("place") ?? "isles").z + (far?.[1] ?? 0), raw.night) : null;
const by = (c: readonly [number, number, number], k: readonly [number, number, number]) => [c[0] * k[0], c[1] * k[1], c[2] * k[2]] as const;
const clear = sea ? { ...raw, zenith: by(raw.zenith, sea.zenith), horizon: by(raw.horizon, sea.horizon), sun: by(raw.sun, sea.sun), deep: by(raw.deep, sea.deep) } : raw;
if (sea) scene.weather({ mist: num("mist", sea.mist), murk: sea.murk });
if (sea && sea.glass < 1) scene.seeBelow(sea.glass);
const shadeBy = (c: readonly [number, number, number], by: number) => [c[0] * by, c[1] * by, c[2] * by] as const;
const light = { ...clear, sun: shadeBy(clear.sun, dim * dim), zenith: shadeBy(clear.zenith, dim), horizon: shadeBy(clear.horizon, dim) };
const rough = num("calm", 0.3) * (kind === "Storm" ? 2 : kind === "Windy" ? 1.35 : 1);
const weather = query.has("weather") ? createWeather(scene) : null;
// Weather that has been on a while, not one coming on.
if (weather) for (let n = 0; n < 80; n++) weather.update(n * 0.25 - 20, 0.25, { kind, eye: { x: 0, y: 2, z: 0 }, night: light.night, under: false, calm: rough });
// And its rain has wetted the decks; `wet` sets how far (to see them dry).
if (weather) scene.weather({ wet: num("wet", kind === "Storm" ? 1 : 0) });
let struck: number | null = null;
scene.lights(
	(query.get("lights") ?? "")
		.split(";")
		.filter(Boolean)
		.map((one) => one.split(",").map(Number))
		.map(([x = 0, y = 0.4, z = 0, r = 1.25, g = 0.72, b = 0.3, reach = 0.8]) => ({ x, y, z, r, g, b, reach })),
);
Object.assign(window, { __weather: weather });
let splashed = 0;
let held = false;
let schoolAt = -1;
const draw = (time: number) => {
	scene.resize();
	reefBed?.tick(Math.min(time - before, 0.1));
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
	// `t` holds the zoo's clock, to look at one moment of a beat.
	zoo?.tick(query.has("t") ? num("t", 0) : time, num("turn", 0), num("roll", 0));
	// `zy` lifts the zoo's animals that much higher, for room to look up at them from below without going under the water.
	if (zoo && query.has("zy")) for (const animal of zoo.animals) animal.group.position.y += num("zy", 0);
	pelagicZoo?.tick(query.has("t") ? num("t", 0) : time, num("turn", 0), num("pose", 1), num("roll", 0), num("zy", 1.2), num("glow", 1));
	mythZoo?.tick(query.has("t") ? num("t", 0) : time, Object.fromEntries([...query].filter(([, value]) => value !== "" && Number.isFinite(Number(value))).map(([key, value]) => [key, Number(value)])));
	if (school) {
		const eyeAt = scene.camera.position;
		const around = (at: number) => ({ time: at, drift: { x: 0, z: 0 }, eye: { x: eyeAt.x, y: eyeAt.y, z: eyeAt.z }, focus: { x: num("sx", 0), z: num("sz", 0), radius: 2 }, town: { x: 1e4, z: 1e4, radius: 0 }, night: light.night, calm: rough, swimmer: query.has("diver") ? { x: num("dx", 0), y: -num("dy", 0.6), z: num("dz", 0) } : null, boats: query.has("boat") ? [{ x: num("bx", 0), z: num("bz", 0), heading: num("bh", 0), speed: 2 }] : [], land: () => false });
		if (schoolAt < 0) {
			school.bring((query.get("school") ?? "ball") as LifeKind, num("sx", 0), num("sz", 0), around(0));
			// A held clock is run up to from the start, so the group is where it would be by then.
			for (let at = 0; at < num("t", 0); at += 1 / 30) school.tick(1 / 30, around(at));
			schoolAt = 0;
		}
		if (!query.has("t")) school.tick(Math.min(time - schoolAt, 0.1), around(time));
		else school.tick(0, around(num("t", 0)));
		schoolAt = time;
	}
	if (sheetZoo) {
		// The animals pose themselves along z = 0: moved down the sheet to their own row once they have.
		sheetZoo.tick(time, num("turn", 0));
		for (const animal of sheetZoo.animals) animal.group.position.z += 31;
	}
	for (const one of bodies) {
		const speed = query.has("speed") ? num("speed", 0) : (SPEEDS[one.gait] ?? 0);
		if (query.has("t")) {
			// Walked up to its moment from rest, so a one-shot is keyed from its start and a stride is where it would be.
			if (one.done) continue;
			one.body.pose(-0.5, "idle", 0);
			for (let at = 0; at <= one.at + 1e-6; at += 1 / 60) one.body.pose(at, one.gait, speed, num("pitch", 0));
			one.done = true;
		} else one.body.pose(time + one.at, one.gait, speed, num("pitch", 0));
	}
	if (hand && !query.has("t")) hand.update(time, 1 / 60, { moving: num("moving", 0), wet: query.has("wet"), under: query.has("under"), turn: num("turning", 0), telescope: num("telescope", 0) });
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
	// `track` keeps the school's group in the middle of the picture (`cx`, `cz` then set the view off it); `track=fly`, the first flying fish.
	const tracked = school && query.has("track") ? (query.get("track") === "fly" ? school.debug().fliers[0] : school.debug().groups[0]) : undefined;
	const [cx, cz] = tracked ? [tracked.x + lookX, tracked.z + lookZ] : query.has("follow") && boats[0] ? [boats[0].x + Math.cos(boats[0].heading) * boats[0].speed * time + lookX, boats[0].z + Math.sin(boats[0].heading) * boats[0].speed * time + lookZ] : [lookX, lookZ];
	scene.frame(time, 0, (camera) => {
		camera.up.set(0, 1, 0);
		if (hand) {
			// Through the colonist's eyes on the middle deck, the hand kept on the camera.
			const [yaw, pitch] = [num("yaw", 0.35), num("pitch", -0.12)];
			camera.position.set(num("ex", 0.1), FREEBOARD + 0.13, num("ez", 0.1));
			camera.fov = num("fov", 68);
			camera.near = 0.025;
			camera.updateProjectionMatrix();
			camera.lookAt(camera.position.x + Math.cos(yaw) * Math.cos(pitch), camera.position.y + Math.sin(pitch), camera.position.z + Math.sin(yaw) * Math.cos(pitch));
			hand.follow(camera);
			return;
		}
		if (reefEye) {
			// A diver's eye, down among the reef.
			const [yaw, pitch] = [num("yaw", 0), num("pitch", -0.15)];
			camera.position.set(reefEye.x, reefEye.y, reefEye.z);
			camera.fov = num("fov", 70);
			camera.near = 0.01;
			camera.updateProjectionMatrix();
			camera.lookAt(reefEye.x + Math.cos(yaw) * Math.cos(pitch), reefEye.y + Math.sin(pitch), reefEye.z + Math.sin(yaw) * Math.cos(pitch));
			// `tx`, `tz` aim at a point on the bottom instead, `ty` over it.
			if (query.has("tx")) camera.lookAt(num("tx", 0), floorAt(num("tx", 0), num("tz", 0)) + num("ty", 0.05), num("tz", 0));
			return;
		}
		if (eye && scenery) {
			// Through a settler's eyes, stood on the land.
			const [yaw, pitch] = [num("yaw", 0), num("pitch", 0)];
			const y = (scenery.ground(eye[0], eye[1]) ?? 0) + num("tall", 0.13);
			camera.position.set(eye[0], y, eye[1]);
			camera.fov = num("fov", 68);
			camera.near = 0.025;
			camera.updateProjectionMatrix();
			camera.lookAt(eye[0] + Math.cos(yaw) * Math.cos(pitch), y + Math.sin(pitch), eye[1] + Math.sin(yaw) * Math.cos(pitch));
			return;
		}
		camera.position.set(cx + Math.cos(el) * Math.cos(az) * distance, cy + Math.sin(el) * distance, cz + Math.cos(el) * Math.sin(az) * distance);
		camera.fov = num("fov", 22);
		camera.updateProjectionMatrix();
		camera.lookAt(cx, cy, cz);
		if (query.has("under")) camera.position.y = -num("under", 1);
		if (weather) {
			// A held strike: the clock the weather is given stops a moment after it.
			if (query.has("strike") && struck === null && time >= num("strike", 2)) {
				// In front of the camera, a little to one side.
				weather.strike(Math.atan2(lookZ - camera.position.z, lookX - camera.position.x) + num("bolt", 0.25));
				weather.update(time, 0, { kind, eye: camera.position, night: light.night, under: camera.position.y < 0, calm: rough });
				struck = time;
			}
			weather.update(struck === null ? time : struck + num("held", 0.02), struck === null ? 1 / 60 : 0, { kind, eye: camera.position, night: light.night, under: camera.position.y < 0, calm: rough });
		}
	}, { light, calm: rough });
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
