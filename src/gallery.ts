/**
 * A gallery of every model, for looking at them outside the game: each build at its three levels on a deck of its own.
 * Query: `b` builds (comma list), `az` `el` `d` `cx` `cy` `cz` `fov` camera, `p` time of day (0 to 1), `calm` how rough the sea is,
 * `boats`, `links`, `sea` (seabed builds), `survey` (buoys), `place` (a place's land).
 * `dress` lays out a small town with every deck dressed for walking (`plain` leaves the dressing off); `upper` shows the
 * upper decks; `water` sets boats under way and splashes going (`follow` keeps the first boat in view); `life` brings sea animals by.
 * `props` lays out everything in `props.ts`: the things to pick up in a row on a beach with a settler beside them, both ladders
 * hung where they belong, the ending's vessels on the water, and the island creature in each of its states (`lurk` names one
 * state for all of them, `own` gives it its own material, `t` holds the clock still).
 * `lights` stands flames about: `x,y,z,r,g,b,reach` for each, with `;` between (colour and reach may be left off: a torch's).
 * `weather` is `storm` or `windy`, from the first frame (`strike=2` holds a lightning flash from that second on, `under` in
 * metres puts the eye below the surface). With `p` for the hour: `p=1` is night.
 * `myth` shows one of the sea's legends as it is met (`kraken`, `krakenbody`, `serpent`, `aspidochelone`, `selkie`, `dutchman`,
 * `stelmo`): `lift` holds it over the water, `out`, `head`, `rear`, `hold`, `sink`, `pitch`, `stand`, `high`, `fire` pose it.
 * `reef=warm` (or `cold`, or `mixed`) swims the eye over the bottom at `ex`, `ez`, `up` over it, looking `yaw` and `pitch`;
 * with `dome` a glass dome and a stack of sea rooms stand there, grown over to `stage`, and `inside` puts the eye in the dome.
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
import { clearWater } from "./game/raft";
import { kitBaked, kitPost, STOREY, U } from "./game/kit";
import { COLOURS, PARTS, stylesOf } from "./game/blocks";
import { BOAT_ARM_AT, BOAT_LAMP_AT, BOAT_NET_AT, BUNK_SLEEP, createBoatArm, type FitId, FLAME_AT, gear } from "./game/gear";
import { createLurker, type LurkerState, type PropId, prop, STERN_LADDER_AT } from "./game/props";
import { RUBBISH, rubbishShape } from "./game/trash";
import { createModels, FARM_BEDS, type LinkKind, type SeaFit, type Side, UPPER_HEIGHT, upperDeck } from "./game/models";
import { createBody, createHand, type Gait, type GearId, type HandAction, type ToolId } from "./game/rig";
import { biomeOf, climateAt } from "./game/biomes";
import { createScenery } from "./game/scenery";
import { createSeabed, fishParts, floorAt, SEABED } from "./game/seabed";
import { FRAGMENT, painted, type Rgb, STILL, vertex } from "./game/shapes";
import { createSurvey } from "./game/survey";
import { createWeather, type WeatherKind } from "./game/weather";
import { type BuildId, SEA_ROOM } from "./game/world";

const ALL: BuildId[] = ["house", "grass", "fish", "farm", "mine", "port", "comms", "drones", "hall", "school", "clinic", "solar", "factory", "street", "dock", "market", "greenhouse", "tidal", "aquarium", "wind", "lighthouse", "station"] as BuildId[];
/** What the deck shader paints under some builds, stood in for here by a flat disc. */
const MIDDLE: Partial<Record<BuildId, readonly [number, number, number]>> = {
	fish: [0.05, 0.3, 0.42],
	mine: [0.26, 0.24, 0.22],
	drones: [0.2, 0.22, 0.25],
	grass: [0.27, 0.38, 0.17],
	solar: [0.1, 0.14, 0.26],
};
/** The deck shader's soil in a farm's beds and its crop half grown: two staggered rows of leaves to a bed. */
const farmBeds = () =>
	mergeGeometries(
		FARM_BEDS.flatMap(([x0, x1, z0, z1]) => [
			painted(new THREE.BoxGeometry(x1 - x0, 0.004, z1 - z0).translate((x0 + x1) / 2, 0.002, (z0 + z1) / 2), [0.22, 0.15, 0.09]),
			...Array.from({ length: Math.floor((x1 - x0) / 0.05) * 2 }, (_, n) => {
				const row = n % 2;
				const x = x0 + 0.025 + Math.floor(n / 2) * 0.05 + row * 0.0125;
				return painted(new THREE.SphereGeometry(0.016, 6, 3).scale(1, 0.4, 1).translate(x, 0.004, (z0 + z1) / 2 + (row ? 0.025 : -0.025)), n % 3 ? [0.3, 0.52, 0.18] : [0.2, 0.42, 0.15]);
			}),
		]),
	);
/** What stands in for the deck shader under a build: the farm's beds, or a disc of the paint in `MIDDLE`. */
const middleOf = (build: string) => {
	if (build === "farm") return farmBeds();
	const paint = MIDDLE[build as BuildId];
	return paint ? painted(new THREE.CylinderGeometry(0.67, 0.67, 0.004, 6), paint) : null;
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
clearWater(scene, () => true, true);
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
// `dress` lays out a small town to walk through, `upper` shows the upper decks, `water` puts boats and splashes on open sea.
const special = zoo || school || mythZoo || ["dress", "upper", "water", "life", "props", "place", "rig", "hand", "gear", "sheet", "kit", "reef"].some((key) => query.has(key));
const builds = special && !query.has("sheet") ? [] : ((query.get("b")?.split(",") as BuildId[] | undefined) ?? ALL);
const GAP = 2.5;
const deck = painted(new THREE.CylinderGeometry(0.955, 0.955, FREEBOARD + 0.5, 6).translate(0, (FREEBOARD - 0.5) / 2, 0), [0.74, 0.75, 0.74]);
const float = painted(new THREE.CylinderGeometry(0.42, 0.42, FREEBOARD + 0.5, 6).translate(0, (FREEBOARD - 0.5) / 2, 0), [0.74, 0.75, 0.74]);
const spots: { x: number; z: number }[] = [];
const tally: string[] = [];
/** `lv` picks the levels shown (three of them), as `lv=3,4,5`. */
const LEVELS = (query.get("lv")?.split(",").map(Number) ?? [1, 2, 3]).slice(0, 3);
builds.forEach((build, column) => {
	for (const [row, level] of LEVELS.entries()) {
		// One build alone is laid out side by side, so its three levels can be looked at closely.
		const at = builds.length === 1 ? { x: (row - 1) * 2.1, z: 0 } : { x: (column - (builds.length - 1) / 2) * GAP, z: (row - 1) * GAP };
		spots.push(at);
		if (build !== "dock") {
			const under = scene.adopt(new THREE.Mesh(build === "street" ? float : deck, still));
			under.position.set(at.x, 0, at.z);
			const middle = middleOf(build);
			if (middle) scene.adopt(new THREE.Mesh(middle, still)).position.set(at.x, FREEBOARD + 0.002, at.z);
		}
		counts.length = 0;
		// Houses are turned by their owner's number: pick one that leaves the door facing +z.
		let owner = (column * 3 + level) * 40;
		while (Math.floor(Math.abs(Math.sin(owner * 91.7)) * 6) !== num("turn", 0)) owner++;
		models.put(owner, at, build, level, 0, true);
		// `who` stands someone at the front corner of every deck, for scale.
		if (query.has("who")) models.figure().position.set(at.x + 0.12, FREEBOARD, at.z + 0.78);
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
			const middle = middleOf(use);
			if (middle) scene.adopt(new THREE.Mesh(middle, still)).position.set(at.x, FREEBOARD + 0.002, at.z);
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
	// As the game does: a gangway across every seam between two decks (`nogang` leaves them off).
	if (!query.has("nogang")) {
		const afloat = scene.shader(vertex(0, 0.15), FRAGMENT);
		Object.keys(town).forEach((key) => {
			const [q, r] = key.split(",").map(Number) as [number, number];
			AROUND.slice(0, 3).forEach(([dq, dr]) => {
				if (!town[`${q + dq},${r + dr}`]) return;
				const [a, b] = [spot(q, r), spot(q + dq, r + dr)];
				const mesh = scene.adopt(new THREE.Mesh(gear("gangway"), afloat));
				mesh.position.set((a.x + b.x) / 2, FREEBOARD + 0.004, (a.z + b.z) / 2);
				mesh.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
			});
		});
	}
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
/** `reef` puts the eye down among the life of the bottom (and round what is built under the water, with `dome`). */
let reefBed: ReturnType<typeof createSeabed> | null = null;
let reefEye: { x: number; y: number; z: number } | null = null;
if (query.has("reef")) {
	const kind = query.get("reef");
	reefBed = createSeabed(scene);
	reefBed.waters(kind === "warm" ? "warm" : kind === "cold" ? "cold" : null);
	const [ex, ez] = [num("ex", 0), num("ez", 0)];
	reefEye = { x: ex, y: floorAt(ex, ez) + num("up", 0.35), z: ez };
	if (query.has("dome")) {
		// A dome over open water, and beside it a stack of two levels of rooms under a deck, joined by a tunnel.
		const floor = FREEBOARD + SEA_ROOM.top - SEA_ROOM.height;
		const dome = { x: ex + num("dx", 1.4), z: ez + num("dz", 0) };
		const room = { x: dome.x + Math.sqrt(3), z: dome.z };
		models.dome("reef", dome, 1, [true, false, false, false, false, false], "garden", floor - floorAt(dome.x, dome.z));
		scene.adopt(new THREE.Mesh(painted(new THREE.CylinderGeometry(0.955, 0.955, 0.96, 6).translate(0, FREEBOARD - 0.48, 0), [0.74, 0.75, 0.74]), still)).position.set(room.x, 0, room.z);
		models.dress(1, room, "bare", ["water", "water", "water", "water", "water", "water"], [], false);
		models.lower(1, room, [
			{ joins: [false, false, false, true, false, false], fit: "lounge" },
			{ joins: [false, false, false, false, false, false], fit: "bunks" },
		]);
		const stage = num("stage", 3);
		reefBed.gather([
			{ kind: "dome", x: dome.x, z: dome.z, floor, joins: [[true, false, false, false, false, false]], stage },
			{ kind: "room", x: room.x, z: room.z, floor, levels: 2, joins: [[false, false, false, true, false, false], []], stage },
			{ kind: "hull", x: room.x, z: room.z, floor: -0.6 },
		]);
		reefEye = query.has("inside") ? { x: dome.x - 0.25, y: floor + 0.13, z: dome.z + 0.1 } : { x: ex, y: num("ey", floor + 0.1), z: ez };
	}
	// `parade` lines up one of every reef animal in front of the eye, to look at.
	if (query.has("parade")) reefBed.parade(num("px", ex - 1.2), num("pz", ez + 0.6));
	scene.seeBelow(1);
	Object.assign(window, { __reef: reefBed });
}
/** `kit&sea` shows the sea rooms instead of the kit (and no seabed). */
const seaRooms = query.has("kit") && query.has("sea");
if (query.has("sea") && !seaRooms) {
	const seabed = createSeabed(scene);
	SEABED.forEach((kind, n) => seabed.place(kind.id, (n - 2) * 8, 6));
	scene.seeBelow(0.22);
}
const lurkers: { made: ReturnType<typeof createLurker>; state: LurkerState | null }[] = [];
/** Where `room` puts the eye in the sea rooms: x, z from the stack's middle and the level, at a settler's eye height. */
let seaEye: { x: number; y: number; z: number } | null = null;
if (seaRooms) {
	// Sea rooms: three levels under one deck (a lounge, bunks, a garden) with someone in the first, and two rooms side
	// by side joined by a tunnel. `room=x,z,level` looks out from inside the stack with `yaw` and `pitch`.
	const hull = painted(new THREE.CylinderGeometry(0.955, 0.955, 0.96, 6).translate(0, FREEBOARD - 0.48, 0), [0.74, 0.75, 0.74]);
	const stack = { x: -1.1, z: 0.4 };
	const pair = [{ x: 1.1, z: -0.6 }, { x: 1.1 + Math.sqrt(3), z: -0.6 }];
	const none = [false, false, false, false, false, false];
	const floor = (level: number) => FREEBOARD + SEA_ROOM.top - level * SEA_ROOM.height;
	const decks: [number, { x: number; z: number }, Side[], { joins: boolean[]; fit: SeaFit }[]][] = [
		[1, stack, ["water", "water", "water", "water", "water", "water"], (["lounge", "bunks", "garden"] as SeaFit[]).map((fit) => ({ joins: none, fit }))],
		[2, pair[0] as { x: number; z: number }, ["deck", "water", "water", "water", "water", "water"], [{ joins: [true, false, false, false, false, false], fit: "workshop" }]],
		[3, pair[1] as { x: number; z: number }, ["water", "water", "water", "deck", "water", "water"], [{ joins: [false, false, false, true, false, false], fit: "lounge" }]],
	];
	for (const [owner, at, sides, rooms] of decks) {
		scene.adopt(new THREE.Mesh(hull, still)).position.set(at.x, 0, at.z);
		models.dress(owner, at, "bare", sides, [], false);
		models.lower(owner, at, rooms);
	}
	if (query.has("dome")) {
		// Two glass domes out past the pair, under open water: the first joined to the pair's second room and to the other dome.
		const S = Math.sqrt(3);
		const one = { x: (pair[1]?.x ?? 0) + S, z: pair[1]?.z ?? 0 };
		const two = { x: one.x + S * Math.cos(Math.PI / 3), z: one.z + S * Math.sin(Math.PI / 3) };
		models.lower(3, pair[1] as { x: number; z: number }, [{ joins: [true, false, false, true, false, false], fit: "lounge" }]);
		models.dome("a", one, 1, [false, true, false, true, false, false], "garden", 2.5);
		models.dome("b", two, 1, [false, false, false, false, true, false], "lounge", 2.5);
		models.figure([0.3, 0.7, 0.4]).position.set(one.x - 0.3, floor(1) + 0.008, one.z + 0.1);
	}
	const gangway = scene.adopt(new THREE.Mesh(gear("gangway"), still));
	gangway.position.set(((pair[0]?.x ?? 0) + (pair[1]?.x ?? 0)) / 2, FREEBOARD + 0.004, pair[0]?.z ?? 0);
	const who = models.figure();
	who.position.set(stack.x - 0.18, floor(1) + 0.008, stack.z + 0.02);
	who.rotation.y = -0.6;
	const smith = models.figure([0.3, 0.5, 0.8]);
	smith.position.set((pair[0]?.x ?? 0) - 0.5, floor(1) + 0.008, (pair[0]?.z ?? 0) + 0.12);
	smith.rotation.y = Math.PI / 2;
	models.figure([0.8, 0.3, 0.3]).position.set(stack.x + 0.2, FREEBOARD, stack.z - 0.3);
	const room = query.get("room")?.split(",").map(Number);
	if (room) seaEye = { x: stack.x + (room[0] ?? 0), y: floor(room[2] ?? 1) + 0.008 + num("tall", 0.12), z: stack.z + (room[1] ?? 0) };
	if (!query.has("nosee")) scene.seeBelow(num("see", 0.22));
} else if (query.has("kit")) {
	// The building kit: every part in a row, and put together as a cabin on pontoons with a room hung under it.
	const parts: THREE.BufferGeometry[] = [];
	const put = (made: THREE.BufferGeometry[], cx: number, cz: number, turn = 0, y = 0) => parts.push(...made.map((g) => g.rotateY((turn * Math.PI) / 2).translate(cx * U, y, cz * U)));
	const wall = COLOURS[num("wall", 4)]?.tint as Rgb | undefined;
	const DECK = 0.36;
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
	scene.adopt(new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), scene.shader(vertex(0, 0.15), FRAGMENT)));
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
	for (const [x, z] of [[0, 0], [1.732, 0], [0.866, 1.5]] as const) {
		scene.adopt(new THREE.Mesh(deck, still)).position.set(x, 0, z);
	}
	models.put(1, { x: 1.732, z: 0 }, "house", 2, 0, true);
	models.dress(1, { x: 1.732, z: 0 }, "house", ["water", "water", "deck", "deck", "water", "water"]);
	models.dress(2, { x: 0, z: 0 }, "bare", ["deck", "deck", "water", "water", "water", "water"]);
	models.put(3, { x: 0.866, z: 1.5 }, "farm", 1, 0, true);
	models.dress(3, { x: 0.866, z: 1.5 }, "farm", ["water", "water", "water", "deck", "deck", "water"]);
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
// `knuckle`, `drop` pose the crane); `gear=join` two decks with a gangway and a coupling between them; `gear=wreck`.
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
		for (const id of ["knife", "spear", "torch", "net", "lamp", "hammer", "mask", "fins", "tank", "wetsuit", "vest", "helmet", "greaves", "boots", "bunk", "workbench", "campfire", "torchPost", "boatArm", "boatNet", "boatNetOut", "boatLamp", "gangway", "coupling", "wreck", "crate"] as (ToolId | GearId | FitId)[]) {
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
	} else if (what === "join") {
		const centres = [{ x: -0.866, z: 0 }, { x: 0.866, z: 0 }, { x: 0, z: 1.5 }];
		centres.forEach((at, n) => {
			scene.adopt(new THREE.Mesh(deck, still)).position.set(at.x, 0, at.z);
			models.dress(700 + n, at, "bare", n === 0 ? ["deck", "deck", "water", "water", "water", "water"] : n === 1 ? ["water", "water", "deck", "deck", "water", "water"] : ["water", "water", "water", "water", "deck", "deck"]);
		});
		if (!query.has("bare")) {
			const afloat = scene.shader(vertex(0, 0.15), FRAGMENT);
			[[0, 0, 0], [-0.433, 0.75, -Math.PI / 3], [0.433, 0.75, (-2 * Math.PI) / 3]].forEach(([x, z, turn]) => {
				for (const id of (query.has("loose") ? ["gangway", "coupling"] : ["gangway"]) as FitId[]) {
					const mesh = scene.adopt(new THREE.Mesh(gear(id), afloat));
					mesh.position.set(x as number, FREEBOARD + 0.004, z as number);
					mesh.rotation.y = turn as number;
				}
			});
		}
		const who = models.figure();
		who.position.set(-0.3, FREEBOARD, 0.02);
	} else {
		stage(8, 5, [0.62, 0.58, 0.46]);
		lay(what as FitId, 0, 0);
		standBody(0, 1.6, "idle");
	}
}
// `sheet` is the contact sheet: every model in the game in one scene, by family, each with someone beside it for scale.
// Row by row going toward +z: every build at its three levels (z -2.5 to 2.5); decks dressed as they are for walking,
// with the links between them, an upper deck and a boarding ladder (z 6); the tug with its fittings, the other boats
// and the ending's vessels (z 10.5); on a stage (z 15) the things to pick up, the tools, the gear, the home pod's
// fittings, the body in every gait and the Gaunt; the seabed builds stood on a stage of their own (z 19); the wreck
// (z 25); and the sea animals in a line (z 31). Aim the camera at a family with `cx`, `cz`, `d`.
const sheetZoo = query.has("sheet") ? createZoo(scene) : null;
if (query.has("sheet")) {
	const land = scene.shader(STILL, FRAGMENT);
	const afloat = scene.shader(vertex(0, 0.15), FRAGMENT);
	const lit = (body: ReturnType<typeof createBody>) => body;
	// Decks dressed for walking: a house, a bare deck, a park and a promenade hub in a cluster, linked as the game links them.
	const AROUND = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const;
	const cluster: Record<string, readonly [string, number]> = { "0,0": ["street", 1], "1,0": ["street", 1], "0,-1": ["house", 1], "1,-1": ["bare", 1], "-1,0": ["grass", 1], "-1,1": ["grass", 2], "0,1": ["clinic", 1], "2,-1": ["house", 3], "2,0": ["dock", 1] };
	const spot = (q: number, r: number) => ({ x: Math.sqrt(3) * (q + r / 2) - 8, z: 1.5 * r + 6.5 });
	Object.entries(cluster).forEach(([key, [use, level]], n) => {
		const [q, r] = key.split(",").map(Number) as [number, number];
		const at = spot(q, r);
		if (use !== "dock") scene.adopt(new THREE.Mesh(deck, still)).position.set(at.x, 0, at.z);
		if (use !== "bare") models.put(5000 + n, at, use as BuildId, level, 0, true);
		models.dress(5000 + n, at, use, AROUND.map(([dq, dr]): Side => {
			const there = cluster[`${q + dq},${r + dr}`]?.[0];
			return !there ? "water" : there === "street" ? "street" : there === "grass" ? "park" : "deck";
		}));
		AROUND.slice(0, 3).forEach(([dq, dr]) => {
			const there = cluster[`${q + dq},${r + dr}`]?.[0];
			if (!there) return;
			const kind: LinkKind | null = use === "grass" && there === "grass" ? "lawn" : use === "street" && there === "street" ? "road" : use === "street" || there === "street" ? "path" : null;
			const b = spot(q + dq, r + dr);
			if (kind) models.link(`sheet${key}>${dq},${dr}`, kind, at, b);
			else {
				const mesh = scene.adopt(new THREE.Mesh(gear("gangway"), afloat));
				mesh.position.set((at.x + b.x) / 2, FREEBOARD + 0.004, (at.z + b.z) / 2);
				mesh.rotation.y = -Math.atan2(b.z - at.z, b.x - at.x);
			}
		});
	});
	scene.adopt(new THREE.Mesh(prop("ladder"), afloat)).position.set(spot(1, -1).x + 0.827 * Math.cos(-Math.PI / 3), FREEBOARD, spot(1, -1).z + 0.827 * Math.sin(-Math.PI / 3));
	standBody(spot(1, -1).x, spot(1, -1).z, "idle", 1, undefined, FREEBOARD);
	standBody(spot(0, 0).x + 0.2, spot(0, 0).z, "walk", 1, [0.3, 0.5, 0.8], FREEBOARD + 0.03);
	// Upper decks, each level, over a deck with a house on it.
	[1, 2, 3].forEach((level) => {
		const at = { x: level * 2.3 - 1.5, z: 6.5 };
		scene.adopt(new THREE.Mesh(deck, still)).position.set(at.x, 0, at.z);
		const mesh = scene.adopt(new THREE.Mesh(mergeGeometries(upperDeck(level).map((g) => (g.index ? g.toNonIndexed() : g))), afloat));
		mesh.position.set(at.x, FREEBOARD, at.z);
		models.put(5100 + level, at, "house", 1, 0, true);
		models.dress(5100 + level, at, "house", ["water", "water", "water", "water", "water", "water"]);
		standBody(at.x + 0.735, at.z + 0.36, "idle", 1, undefined, FREEBOARD);
		standBody(at.x - 0.1, at.z + 0.45, "idle", 1, [0.3, 0.5, 0.8], FREEBOARD + UPPER_HEIGHT);
	});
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
	(["shell", "pearl", "kelp", "scrap", "wood", "fish", "ore", "fruit", "stone"] as PropId[]).forEach((id, n) => lay(prop(id), -6.5 + n * 0.28, 1));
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

const [az, el, distance, lookX, lookZ, cy] = seaRooms ? [num("az", 1.25), num("el", 0.05), num("d", 9), num("cx", 0.2), num("cz", 0), num("cy", -1.1)] : [num("az", 1.1), num("el", 0.62), num("d", builds.length * 2.6 + 6), num("cx", 0), num("cz", 0), num("cy", 0.5)];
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
	models.tick(time);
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
		if (seaEye) {
			// From inside a sea room, at a settler's eye height.
			const [yaw, pitch] = [num("yaw", 0), num("pitch", 0)];
			camera.position.set(seaEye.x, seaEye.y, seaEye.z);
			camera.fov = num("fov", 70);
			camera.near = 0.01;
			camera.updateProjectionMatrix();
			camera.lookAt(seaEye.x + Math.cos(yaw) * Math.cos(pitch), seaEye.y + Math.sin(pitch), seaEye.z + Math.sin(yaw) * Math.cos(pitch));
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
