/**
 * The terrain lab (`terrain.html`): a generated sea drawn with the game's own look (the tessellate scene, its water,
 * sky and finish, and the land's ground shader), and the tools to read it:
 *
 * - a sea picker (the game's natural seas, each with its dials and seed as `sea.ts` gives them, and its own light and
 *   water) or the dials by hand, and the seed;
 * - three views: Above (orbiting), Diver (under the surface, round a point on the bottom, with the water made clear
 *   enough to read the bottom by), and Slice (the ground cut along a line, its face drawn, and its profile as a chart);
 * - the ground coloured the game's way or by what the rules read: its type, its height, light, shelter, wet, slope,
 *   the distance from the shore; with contour lines;
 * - what the placement rules (`place.ts` `placeIn`) lay round the point, as cones or as the game's models, on the
 *   land and under the water, kind by kind;
 * - under the pointer, the sample there and the rules whose niche it is in.
 *
 * Everything is in the address, so a view can be shared or shot: `?sea=isles&view=diver&colour=ground&place=cones`,
 * or the dials by hand, `?seed=7&warmth=0.9&land=0.35&rugged=0.1&depth=14&reef=0.9&az=1.1&el=0.5&d=260&under=1`.
 * Keys: 1 2 3 the views, WASD or the arrows move the point, Q E turn the slice, G the colouring, P the placement, R back to the big island.
 */
import * as THREE from "three";
import { CLASSIC, biomeOf, climateAt } from "@/game/biomes";
import { GROUND_FRAGMENT, STILL } from "@/game/shapes";
import { createField, type FieldTerrain } from "@/game/terrain/field";
import { fit, RULES } from "@/game/terrain/place";
import { GENERATED_SEAS, seaSpec } from "@/game/terrain/sea";
import type { Sample, TerrainSpec } from "@/game/terrain/types";
import { createScene, lightAt } from "@/lab/tessellate/scene";
import { clarified, labUniforms, overlay, WATER_FRAGMENT, WATER_VERTEX } from "./look";
import { BATHY, COLOUR_BY, type ColourBy, cutGeometry, GROUND_RGB, GROUNDS, type Grid, gridGeometry, HYPSO, SHORE, SHORE_SPAN, VIRIDIS } from "./mesh";
import { createPlacing, KIND_INFO, kindRgb, type Show } from "./placing";
import { createProfile, type Lines, METRES } from "./slice";

type Mode = "above" | "diver" | "slice";
type Rgb = readonly [number, number, number];

const query = new URLSearchParams(location.search);
const num = (key: string, or: number) => (query.has(key) && Number.isFinite(Number(query.get(key))) ? Number(query.get(key)) : or);
const $ = <T extends Element>(selector: string) => {
	const found = document.querySelector<T>(selector);
	if (!found) throw new Error(`terrain.html is missing ${selector}`);
	return found;
};
const canvas = $<HTMLCanvasElement>("[data-terrain]");
const panel = $<HTMLDivElement>("[data-panel]");
const note = $<HTMLDivElement>("[data-note]");
const readout = $<HTMLDivElement>("[data-readout]");
const legend = $<HTMLDivElement>("[data-legend]");
const chart = $<HTMLDivElement>("[data-profile]");
const chartCanvas = $<HTMLCanvasElement>("[data-profile] canvas");
const quiet = query.has("quiet");
if (quiet) document.body.classList.add("quiet");

// ── The sea ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** The natural seas: their dials and seed as the game gives them (`sea.ts`), those it generates under `?terrain=gen` first. */
const SEAS = CLASSIC.filter((biome) => biome.kind === "natural").sort((a, b) => Number(GENERATED_SEAS.has(b.id)) - Number(GENERATED_SEAS.has(a.id)));
const DIALS = ["warmth", "land", "rugged", "depth", "reef"] as const;
const byHand = DIALS.some((key) => query.has(key)) || query.has("seed");
let seaId = query.get("sea") ?? (byHand ? "custom" : "isles");
/** Whose light and water the lab is drawn in: the sea last picked. */
let climateOf = seaId === "custom" ? (query.get("climate") ?? "isles") : seaId;
const spec: TerrainSpec = seaId === "custom" ? { seed: 7, warmth: 0.85, land: 0.5, rugged: 0.5, depth: 12, reef: 0.7 } : seaSpec(biomeOf(seaId));
spec.seed = num("seed", spec.seed);
for (const key of DIALS) spec[key] = num(key, spec[key]);

// ── What is shown, and from where ────────────────────────────────────────────────────────────────────────────────
let mode: Mode = (query.get("view") as Mode | null) ?? (query.has("under") ? "diver" : "above");
if (!["above", "diver", "slice"].includes(mode)) mode = "above";
const look = {
	colour: (COLOUR_BY.some((c) => c.id === query.get("colour")) ? query.get("colour") : "game") as ColourBy,
	/** 0 the game's water, 1 the lab's clear water. */
	clarity: num("clarity", mode === "diver" ? 0.7 : mode === "slice" ? 0.5 : 0.25),
	/** How much the sea's surface hides of what is under it, seen from above. */
	glass: num("glass", mode === "slice" ? 0.22 : 1 - 0.58 * Math.min(1, Math.max(0, (spec.warmth - 0.3) / 0.6))),
	contours: num("contour", 0),
	/** Heights drawn this many times as high: a flat cay or a cut reads better stretched. */
	exag: num("exag", mode === "slice" ? 2 : 1),
	time: num("p", 0.3),
};
const placement = {
	show: (["off", "cones", "models"].includes(query.get("place") ?? "") ? query.get("place") : "off") as Show,
	land: !query.has("noland"),
	seabed: !query.has("nosea"),
	kinds: query.has("kinds") ? new Set((query.get("kinds") ?? "").split(",").filter(Boolean)) : null,
	reach: num("reach", mode === "diver" ? 26 : 40),
	size: num("size", 1),
};
const slice = { angle: num("sa", Number.NaN), length: num("sl", 0), band: num("band", 2) };
const lines: Lines = { light: !query.has("nolight"), shelter: query.has("shelter"), wet: query.has("wet"), slope: query.has("slope") };
const view = { az: num("az", 1.1), el: num("el", mode === "diver" ? 0.12 : mode === "slice" ? 0.2 : 0.55), d: num("d", mode === "diver" ? 14 : 230) };
const target = { x: num("cx", Number.NaN), z: num("cz", Number.NaN) };

const scene = createScene(canvas, { compact: false });
const own = { uTrue: labUniforms.uTrue, uClear: labUniforms.uClear, uContour: labUniforms.uContour };
const groundMaterial = scene.shader(STILL, clarified(GROUND_FRAGMENT), own);
const waterMaterial = scene.plain(WATER_VERTEX, WATER_FRAGMENT, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
const placing = createPlacing(scene);
const profile = createProfile(chartCanvas);

let terrain: FieldTerrain = createField(spec);
let ground: THREE.Mesh | null = null;
let face: THREE.Mesh | null = null;
let water: THREE.Mesh | null = null;
let floor: THREE.Mesh | null = null;
/** Where the ground mesh was last built round, and with what. */
let built = { cx: Number.NaN, cz: Number.NaN, key: "" };
let buildMs = 0;
let cells = 0;
let changed = performance.now();
let meshWanted = true;
let placeWanted = true;
let profileWanted = true;

const big = () => terrain.islands[0];
/** The middle of the big island, or the sea's middle. */
const home = () => ({ x: big()?.x ?? 0, z: big()?.z ?? 0 });
if (!Number.isFinite(target.x) || !Number.isFinite(target.z)) Object.assign(target, home());

/** A point of the bottom near (`x`, `z`), at least `deep` under the surface, off the nearest shore: where a diver starts. */
const seabedNear = (x: number, z: number, deep = 4) => {
	if (terrain.height(x, z) < -deep) return { x, z, toward: Number.NaN };
	// Out the way the eye looks from first, past any reef crest: deep here and deep a few units further out too.
	for (let r = 2; r < 160; r += 2)
		for (let k = 0; k < 24; k++) {
			const a = view.az + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12);
			const [cos, sin] = [Math.cos(a), Math.sin(a)];
			if (terrain.height(x + cos * r, z + sin * r) < -deep && terrain.height(x + cos * (r + 8), z + sin * (r + 8)) < -deep) return { x: x + cos * r, z: z + sin * r, toward: a };
		}
	return { x, z, toward: Number.NaN };
};
if (mode === "diver" && !query.has("cx")) {
	const at = seabedNear(target.x, target.z);
	target.x = at.x;
	target.z = at.z;
	// Out from the shore, looking back in at it.
	if (Number.isFinite(at.toward) && !query.has("az")) view.az = at.toward;
}
/** The slice's line: through the point, across the view unless turned. */
const sliceLength = () => (slice.length > 0 ? slice.length : Math.min(420, Math.max(90, ((big()?.radius ?? 30) * 1.6 + 24) * 2)));
if (!Number.isFinite(slice.angle)) slice.angle = view.az + Math.PI / 2;
const sliceLine = () => {
	const half = sliceLength() / 2;
	const [ux, uz] = [Math.cos(slice.angle), Math.sin(slice.angle)];
	return { ax: target.x - ux * half, az: target.z - uz * half, bx: target.x + ux * half, bz: target.z + uz * half };
};

// ── Light and water ──────────────────────────────────────────────────────────────────────────────────────────────
let light = lightAt(look.time);
let murk = 1;
const shine = () => {
	const raw = lightAt(look.time);
	const biome = biomeOf(climateOf);
	const sea = climateAt(biome.x, biome.z, raw.night);
	const by = (c: Rgb, k: Rgb) => [c[0] * k[0], c[1] * k[1], c[2] * k[2]] as const;
	light = { ...raw, zenith: by(raw.zenith, sea.zenith), horizon: by(raw.horizon, sea.horizon), sun: by(raw.sun, sea.sun), deep: by(raw.deep, sea.deep) };
	murk = sea.murk;
	scene.weather({ mist: sea.mist, murk: murk * (1 - 0.9 * look.clarity) });
	labUniforms.uTrue.value = Math.min(1, look.clarity * 1.15);
	labUniforms.uClear.value = 1 - 0.92 * look.clarity;
	labUniforms.uContour.value = look.contours;
	scene.seeBelow(Math.min(1, Math.max(0.02, look.glass)));
};
shine();

// ── Building ─────────────────────────────────────────────────────────────────────────────────────────────────────
const gridFor = (): Grid => {
	const by = look.colour;
	if (mode === "diver") return { cx: target.x, cz: target.z, fine: 0.25, inner: 28, reach: 300, grow: 1.03, by, lift: look.exag };
	if (mode === "slice") {
		const length = sliceLength();
		return { cx: target.x, cz: target.z, angle: slice.angle, fine: Math.max(0.25, length / 700), inner: length / 2 + 6, innerV: 24, reach: 300, grow: 1.03, half: true, by, lift: look.exag };
	}
	return { cx: target.x, cz: target.z, fine: 0.7, inner: 40, reach: 300, grow: 1.015, by, lift: look.exag };
};
const dropMesh = (mesh: THREE.Mesh | null) => {
	if (!mesh) return;
	scene.drop(mesh);
	mesh.geometry.dispose();
};
const buildMesh = () => {
	const started = performance.now();
	const grid = gridFor();
	const made = gridGeometry(terrain, grid);
	cells = made.cells;
	if (ground) {
		ground.geometry.dispose();
		ground.geometry = made.geometry;
	} else ground = scene.adopt(new THREE.Mesh(made.geometry, groundMaterial));
	dropMesh(face);
	dropMesh(water);
	dropMesh(floor);
	face = water = floor = null;
	if (mode === "slice") {
		const cut = cutGeometry(terrain, grid, -terrain.spec.depth * 1.5 - 4);
		face = scene.adopt(new THREE.Mesh(cut.face, groundMaterial));
		floor = scene.adopt(new THREE.Mesh(cut.floor, groundMaterial));
		water = scene.adopt(new THREE.Mesh(cut.sea, waterMaterial));
		water.renderOrder = 4;
	}
	buildMs = performance.now() - started;
	built = { cx: grid.cx, cz: grid.cz, key: meshKey() };
	meshWanted = false;
	const w = window as { __terrain?: FieldTerrain; __built?: number };
	w.__built = (w.__built ?? 0) + 1;
	try {
		w.__terrain = terrain;
	} catch {
		// Something else holds the name: the lab's own handle is `__lab`.
	}
};
/** What the mesh depends on besides where it is. */
const meshKey = () => JSON.stringify([spec, mode, look.colour, look.exag, mode === "slice" ? [slice.angle, sliceLength()] : 0]);
/** Asks for whatever the change touches to be made again, after the dial has been still a moment. */
const touched = ({ mesh = false, place = false } = {}) => {
	changed = performance.now();
	meshWanted ||= mesh;
	placeWanted ||= place;
	profileWanted = true;
	remember();
};
const newSea = () => {
	terrain = createField(spec);
	placing.reset(terrain);
	touched({ mesh: true, place: true });
};
placing.reset(terrain);

/** The cut's near side has no ground: what was laid there is left out of the slice view. */
const keepFor = () => {
	if (mode !== "slice") return undefined;
	const [nx, nz] = [-Math.sin(slice.angle), Math.cos(slice.angle)];
	const [cx, cz] = [target.x, target.z];
	return (x: number, z: number) => (x - cx) * nx + (z - cz) * nz >= -0.05;
};
const placeNow = () => {
	placeWanted = false;
	const line = mode === "slice" ? { ...sliceLine(), band: slice.band + 1 } : undefined;
	placing.filter({
		show: placement.show,
		land: placement.land,
		seabed: placement.seabed,
		kinds: placement.kinds,
		// Seen from far above, the cones are drawn bigger, and the least of them bigger still, so they can be seen at all.
		least: mode === "above" ? 0.22 : 0.07,
		size: placement.size * (mode === "above" ? Math.max(1, view.d / 90) : 1),
		lift: look.exag,
		keep: keepFor(),
	});
	if (placement.show !== "off") placing.want(target.x, target.z, placement.reach, line);
	else placing.want(target.x, target.z, 0);
};

// ── The address ──────────────────────────────────────────────────────────────────────────────────────────────────
let rememberTimer = 0;
const remember = () => {
	clearTimeout(rememberTimer);
	rememberTimer = window.setTimeout(() => {
		const q = new URLSearchParams();
		const r = (v: number, d = 3) => String(Number(v.toFixed(d)));
		q.set("sea", seaId);
		if (seaId === "custom") {
			q.set("climate", climateOf);
			for (const key of DIALS) q.set(key, r(spec[key]));
		}
		q.set("seed", String(spec.seed));
		q.set("view", mode);
		q.set("colour", look.colour);
		q.set("clarity", r(look.clarity, 2));
		q.set("glass", r(look.glass, 2));
		if (look.contours) q.set("contour", r(look.contours, 2));
		if (look.exag !== 1) q.set("exag", r(look.exag, 2));
		if (look.time !== 0.3) q.set("p", r(look.time, 3));
		q.set("place", placement.show);
		if (!placement.land) q.set("noland", "");
		if (!placement.seabed) q.set("nosea", "");
		if (placement.kinds) q.set("kinds", [...placement.kinds].join(","));
		q.set("reach", r(placement.reach, 1));
		if (placement.size !== 1) q.set("size", r(placement.size, 2));
		if (mode === "slice") {
			q.set("sa", r(slice.angle));
			if (slice.length) q.set("sl", r(slice.length, 1));
			q.set("band", r(slice.band, 2));
		}
		for (const [key, v] of [
			["cx", target.x],
			["cz", target.z],
			["az", view.az],
			["el", view.el],
			["d", view.d],
		] as const)
			q.set(key, r(v, 2));
		if (quiet) q.set("quiet", "");
		history.replaceState(null, "", `?${q.toString().replace(/=(?=&|$)/g, "")}`);
	}, 300);
};

// ── The panel ────────────────────────────────────────────────────────────────────────────────────────────────────
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...children: (Node | string)[]) => {
	const node = document.createElement(tag);
	for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
	node.append(...children);
	return node;
};
const section = (title: string, open = true) => {
	const details = make("details", open ? { open: "" } : {}, make("summary", {}, title));
	panel.append(details);
	return details;
};
/** A slider row: its label, the range and the value as it stands. */
const slider = (into: HTMLElement, label: string, min: number, max: number, step: number, value: number, onInput: (v: number) => void, shown = (v: number) => String(v)) => {
	const input = make("input", { type: "range", min: String(min), max: String(max), step: String(step), value: String(value) });
	const out = make("span", { class: "val" }, shown(value));
	input.addEventListener("input", () => {
		const v = Number(input.value);
		out.textContent = shown(v);
		onInput(v);
	});
	into.append(make("div", { class: "row" }, make("label", {}, label), input, out));
	return {
		set(v: number) {
			input.value = String(v);
			out.textContent = shown(v);
		},
	};
};
const select = <T extends string>(into: HTMLElement, label: string, options: readonly { id: T; label: string }[], value: T, onChange: (v: T) => void) => {
	const node = make("select", {}, ...options.map((o) => make("option", { value: o.id }, o.label)));
	node.value = value;
	node.addEventListener("change", () => onChange(node.value as T));
	into.append(make("div", { class: "row wide" }, make("label", {}, label), node));
	return node;
};
const check = (into: HTMLElement, label: string, value: boolean, onChange: (v: boolean) => void) => {
	const box = make("input", { type: "checkbox" });
	box.checked = value;
	box.addEventListener("change", () => onChange(box.checked));
	const row = make("label", { class: "check" }, box, label);
	into.append(row);
	return box;
};
const buttons = <T extends string>(into: HTMLElement, options: readonly { id: T; label: string; title?: string }[], value: () => T, onPick: (v: T) => void) => {
	const bar = make("div", { class: "seg" });
	const all = options.map((o) => {
		const b = make("button", { type: "button", title: o.title ?? "" }, o.label);
		b.addEventListener("click", () => {
			onPick(o.id);
			mark();
		});
		bar.append(b);
		return [o.id, b] as const;
	});
	const mark = () => {
		for (const [id, b] of all) b.classList.toggle("on", id === value());
	};
	mark();
	into.append(bar);
	return mark;
};

// The sea.
const seaBox = section("Sea");
const seaSelect = select(
	seaBox,
	"Sea",
	[{ id: "custom", label: "Custom dials" }, ...SEAS.map((b) => ({ id: b.id, label: `${b.label}${GENERATED_SEAS.has(b.id) ? "" : " (family dials)"}` }))],
	seaId,
	(id) => {
		seaId = id;
		if (id !== "custom") {
			climateOf = id;
			Object.assign(spec, seaSpec(biomeOf(id)));
			syncDials();
			shine();
		}
		newSea();
	},
);
const seedRow = make("div", { class: "row wide" });
const seedInput = make("input", { type: "number", value: String(spec.seed), step: "1" });
const seedBy = (v: number) => {
	spec.seed = Math.max(0, Math.round(v)) >>> 0;
	seedInput.value = String(spec.seed);
	newSea();
	remember();
};
seedInput.addEventListener("change", () => seedBy(Number(seedInput.value)));
const seedButton = (text: string, title: string, by: () => number) => {
	const b = make("button", { type: "button", title }, text);
	b.addEventListener("click", () => seedBy(by()));
	return b;
};
seedRow.append(make("label", {}, "Seed"), seedInput, seedButton("-", "Previous seed", () => spec.seed - 1), seedButton("+", "Next seed", () => spec.seed + 1), seedButton("Random", "A seed at random", () => Math.floor(Math.random() * 1e6)));
seaBox.append(seedRow);
const DIAL_RANGE: Record<(typeof DIALS)[number], [number, number, number]> = { warmth: [0, 1, 0.01], land: [0, 1, 0.01], rugged: [0, 1, 0.01], depth: [4, 30, 0.5], reef: [0, 1, 0.01] };
const dialSliders = DIALS.map((key) => {
	const [min, max, step] = DIAL_RANGE[key];
	return slider(seaBox, key, min, max, step, spec[key], (v) => {
		spec[key] = v;
		if (seaId !== "custom") {
			seaId = "custom";
			seaSelect.value = "custom";
		}
		clearTimeout(dialTimer);
		dialTimer = window.setTimeout(newSea, 140);
	});
});
let dialTimer = 0;
const syncDials = () => {
	DIALS.forEach((key, n) => dialSliders[n]?.set(spec[key]));
	seedInput.value = String(spec.seed);
};

// The view.
const viewBox = section("View");
const markMode = buttons(
	viewBox,
	[
		{ id: "above", label: "1 Above", title: "Orbit above the sea" },
		{ id: "diver", label: "2 Diver", title: "Under the surface, round a point on the bottom" },
		{ id: "slice", label: "3 Slice", title: "The ground cut along a line, and its profile" },
	],
	() => mode,
	(m) => setMode(m),
);
const colourSelect = select(viewBox, "Colour by", COLOUR_BY, look.colour, (c) => {
	look.colour = c;
	drawLegend();
	touched({ mesh: true });
});
const claritySlider = slider(
	viewBox,
	"Clarity",
	0,
	1,
	0.01,
	look.clarity,
	(v) => {
		look.clarity = v;
		shine();
		remember();
	},
	(v) => (v === 0 ? "game" : v.toFixed(2)),
);
const glassSlider = slider(
	viewBox,
	"Surface",
	0,
	1,
	0.01,
	look.glass,
	(v) => {
		look.glass = v;
		shine();
		remember();
	},
	(v) => v.toFixed(2),
);
slider(
	viewBox,
	"Contours",
	0,
	4,
	0.25,
	look.contours,
	(v) => {
		look.contours = v;
		shine();
		remember();
	},
	(v) => (v ? `${v} u` : "off"),
);
const exagSlider = slider(
	viewBox,
	"Heights",
	1,
	5,
	0.25,
	look.exag,
	(v) => {
		look.exag = v;
		touched({ mesh: true, place: true });
	},
	(v) => `${v}x`,
);
slider(
	viewBox,
	"Time",
	0,
	1,
	0.01,
	look.time,
	(v) => {
		look.time = v;
		shine();
		remember();
	},
	(v) => v.toFixed(2),
);
const homeButton = make("button", { type: "button", class: "full" }, "R  Back to the big island");
homeButton.addEventListener("click", () => goHome());
viewBox.append(homeButton);

// The slice.
const sliceBox = section("Slice");
const angleSlider = slider(
	sliceBox,
	"Angle",
	-180,
	180,
	1,
	Math.round(((((slice.angle * 180) / Math.PI + 540) % 360) - 180)),
	(v) => {
		slice.angle = (v * Math.PI) / 180;
		faceCut();
		touched({ mesh: mode === "slice", place: mode === "slice" });
	},
	(v) => `${v}°`,
);
slider(
	sliceBox,
	"Length",
	0,
	500,
	5,
	slice.length,
	(v) => {
		slice.length = v;
		touched({ mesh: mode === "slice", place: mode === "slice" });
	},
	(v) => (v ? `${v} u` : "auto"),
);
slider(
	sliceBox,
	"Band",
	0.5,
	10,
	0.5,
	slice.band,
	(v) => {
		slice.band = v;
		touched({ place: mode === "slice" });
	},
	(v) => `±${v} u`,
);
const lineChecks = make("div", { class: "checks" });
for (const key of Object.keys(lines) as (keyof Lines)[])
	check(lineChecks, key, lines[key], (v) => {
		lines[key] = v;
		profileWanted = true;
	});
sliceBox.append(make("div", { class: "hint" }, "Profile lines:"), lineChecks);

// What the rules lay.
const placeBox = section("Placement rules");
const markPlace = buttons(
	placeBox,
	[
		{ id: "off", label: "Off" },
		{ id: "cones", label: "Cones" },
		{ id: "models", label: "Models" },
	],
	() => placement.show,
	(s) => {
		placement.show = s;
		touched({ place: true });
	},
);
const whereChecks = make("div", { class: "checks" });
check(whereChecks, "On land", placement.land, (v) => {
	placement.land = v;
	touched({ place: true });
});
check(whereChecks, "Under water", placement.seabed, (v) => {
	placement.seabed = v;
	touched({ place: true });
});
placeBox.append(whereChecks);
slider(
	placeBox,
	"Reach",
	8,
	120,
	2,
	placement.reach,
	(v) => {
		placement.reach = v;
		touched({ place: true });
	},
	(v) => `${v} u`,
);
slider(
	placeBox,
	"Cone size",
	0.25,
	6,
	0.25,
	placement.size,
	(v) => {
		placement.size = v;
		touched({ place: true });
	},
	(v) => `${v}x`,
);
const kindRows = new Map<string, { box: HTMLInputElement; count: HTMLSpanElement }>();
const kindList = make("div", { class: "kinds" });
const allNone = make("div", { class: "seg small" });
for (const [label, on] of [
	["All", true],
	["None", false],
	["Land", "land"],
	["Seabed", "sea"],
] as const) {
	const b = make("button", { type: "button" }, label);
	b.addEventListener("click", () => {
		const pick = RULES.map((r) => r.kind).filter((k) => (on === true ? true : on === false ? false : on === "sea" ? KIND_INFO[k]?.seabed : !KIND_INFO[k]?.seabed));
		placement.kinds = pick.length === RULES.length ? null : new Set(pick);
		for (const [k, row] of kindRows) row.box.checked = pick.includes(k);
		touched({ place: true });
	});
	allNone.append(b);
}
for (const [title, seabed] of [
	["On land", false],
	["Under water", true],
] as const) {
	kindList.append(make("div", { class: "kind-head" }, title));
	for (const rule of RULES.filter((r) => Boolean(KIND_INFO[r.kind]?.seabed) === seabed)) {
		const info = KIND_INFO[rule.kind];
		const box = make("input", { type: "checkbox" });
		box.checked = !placement.kinds || placement.kinds.has(rule.kind);
		box.addEventListener("change", () => {
			const now = new Set(placement.kinds ?? RULES.map((r) => r.kind));
			if (box.checked) now.add(rule.kind);
			else now.delete(rule.kind);
			placement.kinds = now.size === RULES.length ? null : now;
			touched({ place: true });
		});
		const c = kindRgb(rule.kind);
		const swatch = make("i", { class: "swatch", style: `background: rgb(${c.map((v) => Math.round(v * 255)).join(",")})` });
		const count = make("span", { class: "count" }, "");
		const tip = `${rule.kind}: laid by ${info?.by ?? "?"}${info?.gap ? `; ${info.gap}` : ""}. Ground ${rule.ground.join(", ")}; height ${rule.height.join(" to ")}`;
		kindList.append(make("label", { class: "kind", title: tip }, box, swatch, make("span", { class: info?.by.startsWith("not") ? "name dim" : "name" }, rule.kind), count));
		kindRows.set(rule.kind, { box, count });
	}
}
placeBox.append(allNone, kindList, make("div", { class: "hint" }, "Dimmed: not laid in the game yet. Hover a kind for its niche."));

// ── The legend ───────────────────────────────────────────────────────────────────────────────────────────────────
const rgbCss = (c: Rgb) => `rgb(${c.map((v) => Math.round(Math.min(1, v) * 255)).join(",")})`;
const gradient = (stops: readonly Rgb[]) => `linear-gradient(90deg, ${stops.map(rgbCss).join(", ")})`;
const drawLegend = () => {
	legend.replaceChildren();
	const title = COLOUR_BY.find((c) => c.id === look.colour)?.label ?? "";
	legend.append(make("b", {}, title));
	if (look.colour === "ground") {
		for (const g of GROUNDS) legend.append(make("span", { class: "chip" }, make("i", { class: "swatch", style: `background: ${rgbCss(GROUND_RGB[g])}` }), g));
	} else if (look.colour === "height") {
		legend.append(make("div", { class: "bar", style: `background: ${gradient(BATHY)}` }), make("div", { class: "ends" }, make("span", {}, `-20 u (${-20 * METRES} m)`), make("span", {}, "0")));
		legend.append(make("div", { class: "bar", style: `background: ${gradient(HYPSO)}` }), make("div", { class: "ends" }, make("span", {}, "0"), make("span", {}, `12 u (${12 * METRES} m)`)));
	} else if (look.colour === "shore") {
		legend.append(make("div", { class: "bar", style: `background: ${gradient(SHORE)}` }), make("div", { class: "ends" }, make("span", {}, `${SHORE_SPAN} u out`), make("span", {}, "shore"), make("span", {}, `${SHORE_SPAN} u in`)));
	} else if (look.colour !== "game") {
		legend.append(make("div", { class: "bar", style: `background: ${gradient(VIRIDIS)}` }), make("div", { class: "ends" }, make("span", {}, "0"), make("span", {}, "1")));
	} else legend.append(make("span", { class: "hint" }, " as scenery.ts paints generated land (paint.ts)"));
	// What the rules laid, kind by kind, when it is shown.
	if (placement.show !== "off") {
		const { counts } = placing.stats();
		const shown = Object.keys(counts).sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0));
		if (shown.length) {
			legend.append(make("b", { class: "sub" }, placement.show === "cones" ? "Cones" : "Models"));
			for (const k of shown) legend.append(make("span", { class: "chip" }, make("i", { class: "swatch", style: `background: ${rgbCss(kindRgb(k))}` }), k));
		}
	}
};
drawLegend();

// ── Moving about ─────────────────────────────────────────────────────────────────────────────────────────────────
/** Turns the eye square on to the cut. */
const faceCut = () => {
	if (mode !== "slice") return;
	view.az = slice.angle - Math.PI / 2;
	angleSlider.set(Math.round(((((slice.angle * 180) / Math.PI + 540) % 360) - 180)));
};
const setMode = (next: Mode) => {
	if (next === mode) return;
	const was = mode;
	mode = next;
	if (mode === "diver") {
		const at = seabedNear(target.x, target.z);
		target.x = at.x;
		target.z = at.z;
		if (Number.isFinite(at.toward)) view.az = at.toward;
		view.d = 14;
		view.el = 0.12;
		look.clarity = Math.max(look.clarity, 0.7);
		placement.reach = Math.min(placement.reach, 30);
	} else if (mode === "slice") {
		slice.angle = view.az + Math.PI / 2;
		view.el = 0.2;
		view.d = sliceLength() * 1.05;
		look.glass = Math.min(look.glass, 0.25);
		look.clarity = Math.max(look.clarity, 0.5);
		look.exag = Math.max(look.exag, 2);
		faceCut();
	} else {
		view.el = 0.55;
		view.d = Math.max(view.d, was === "diver" ? 90 : 150);
		if (was === "slice") look.glass = 1 - 0.58 * Math.min(1, Math.max(0, (spec.warmth - 0.3) / 0.6));
	}
	claritySlider.set(look.clarity);
	exagSlider.set(look.exag);
	glassSlider.set(look.glass);
	chart.hidden = mode !== "slice";
	markMode();
	shine();
	touched({ mesh: true, place: true });
};
const goHome = () => {
	Object.assign(target, home());
	if (mode === "diver") {
		const at = seabedNear(target.x, target.z);
		Object.assign(target, { x: at.x, z: at.z });
		if (Number.isFinite(at.toward)) view.az = at.toward;
	}
	touched({ place: true, mesh: mode === "slice" });
};
chart.hidden = mode !== "slice";

/** The height the eye looks at: the sea's level above, the bottom for a diver, the middle of the cut in a slice. */
const targetY = () => {
	const h = terrain.height(target.x, target.z) * look.exag;
	if (mode === "diver") return h + 0.4;
	if (mode === "slice") return Math.min(0, h) * 0.5 - 1;
	return Math.max(0, h) * 0.6;
};
let camera: THREE.PerspectiveCamera | null = null;
/** Where the eye goes: round the point, and for a diver kept under the surface and over the bottom. */
const eye = () => {
	const ty = targetY();
	const [ce, se] = [Math.cos(view.el), Math.sin(view.el)];
	const x = target.x + ce * Math.cos(view.az) * view.d;
	const z = target.z + ce * Math.sin(view.az) * view.d;
	let y = ty + se * view.d;
	if (mode === "diver") y = Math.min(-0.35, Math.max(y, terrain.height(x, z) * look.exag + 0.35));
	return { x, y, z, ty };
};

let drag: { x: number; y: number; pan: boolean } | null = null;
canvas.addEventListener("contextmenu", (event) => event.preventDefault());
canvas.addEventListener("pointerdown", (event) => {
	drag = { x: event.clientX, y: event.clientY, pan: event.button === 2 || event.shiftKey };
	canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointerup", () => {
	drag = null;
	remember();
});
/** Moves the point over the ground, `right` across the view and `ahead` into it. */
const pan = (right: number, ahead: number) => {
	const [fx, fz] = [-Math.cos(view.az), -Math.sin(view.az)];
	target.x += fx * ahead - fz * right;
	target.z += fz * ahead + fx * right;
	touched({ place: true, mesh: mode === "slice" });
};
let pointer: { x: number; y: number } | null = null;
let pointerMoved = false;
canvas.addEventListener("pointermove", (event) => {
	pointer = { x: event.clientX, y: event.clientY };
	pointerMoved = true;
	if (!drag) return;
	const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y];
	drag.x = event.clientX;
	drag.y = event.clientY;
	if (drag.pan) {
		const k = view.d * 0.0018;
		pan(-dx * k, dy * k);
		return;
	}
	view.az += dx * 0.005;
	view.el = Math.min(1.5, Math.max(mode === "diver" ? -0.7 : 0.02, view.el + dy * 0.004));
});
canvas.addEventListener("pointerleave", () => (pointer = null));
canvas.addEventListener(
	"wheel",
	(event) => {
		const [lo, hi] = mode === "diver" ? [2, 90] : [4, 900];
		view.d = Math.min(hi, Math.max(lo, view.d * (1 + event.deltaY * 0.001)));
		if (mode === "above") touched({ place: placement.show === "cones" });
		remember();
	},
	{ passive: true },
);
canvas.addEventListener("dblclick", (event) => {
	const hit = pick(event.clientX, event.clientY);
	if (!hit) return;
	target.x = hit.x;
	target.z = hit.z;
	touched({ place: true, mesh: mode === "slice" });
});
addEventListener("keydown", (event) => {
	if ((event.target as HTMLElement | null)?.closest("input, select, textarea")) return;
	const step = mode === "diver" ? 1.5 : Math.max(2, view.d * 0.04);
	const k = event.key.toLowerCase();
	if (k === "1") setMode("above");
	else if (k === "2") setMode("diver");
	else if (k === "3") setMode("slice");
	else if (k === "w" || k === "arrowup") pan(0, step);
	else if (k === "s" || k === "arrowdown") pan(0, -step);
	else if (k === "a" || k === "arrowleft") pan(-step, 0);
	else if (k === "d" || k === "arrowright") pan(step, 0);
	else if (k === "q" || k === "e") {
		slice.angle += k === "q" ? -Math.PI / 36 : Math.PI / 36;
		faceCut();
		touched({ mesh: mode === "slice", place: mode === "slice" });
	} else if (k === "g") {
		const at = COLOUR_BY.findIndex((c) => c.id === look.colour);
		look.colour = (COLOUR_BY[(at + 1) % COLOUR_BY.length] as { id: ColourBy }).id;
		colourSelect.value = look.colour;
		drawLegend();
		touched({ mesh: true });
	} else if (k === "p") {
		placement.show = placement.show === "off" ? "cones" : placement.show === "cones" ? "models" : "off";
		markPlace();
		touched({ place: true });
	} else if (k === "r") goHome();
	else return;
	event.preventDefault();
});

// ── Looking at a point ───────────────────────────────────────────────────────────────────────────────────────────
const ray = new THREE.Raycaster();
/** Where the ray under a point of the screen first meets the ground (the water is looked through). */
const pick = (clientX: number, clientY: number) => {
	if (!camera) return null;
	const box = canvas.getBoundingClientRect();
	ray.setFromCamera(new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, -((clientY - box.top) / box.height) * 2 + 1), camera);
	const { origin: o, direction: d } = ray.ray;
	const above = (t: number) => o.y + d.y * t - terrain.height(o.x + d.x * t, o.z + d.z * t) * look.exag;
	let t = camera.near;
	if (above(t) < 0) return null;
	while (t < 2500) {
		const gap = above(t);
		const next = t + Math.min(4, Math.max(0.04, 0.004 * t + 0.3 * gap));
		if (above(next) < 0) {
			let [lo, hi] = [t, next];
			for (let n = 0; n < 18; n++) {
				const mid = (lo + hi) / 2;
				if (above(mid) < 0) hi = mid;
				else lo = mid;
			}
			return { x: o.x + d.x * hi, z: o.z + d.z * hi };
		}
		t = next;
	}
	return null;
};
/** A white stalk over the point looked at, shown through everything. */
const probe = scene.adopt(new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3)), overlay(0xffffff, 0.9)));
probe.renderOrder = 10;
probe.visible = false;
const showProbe = (x: number, z: number) => {
	const h = terrain.height(x, z) * look.exag;
	const tall = mode === "above" ? Math.max(1.5, view.d * 0.03) : 1.2;
	const at = probe.geometry.getAttribute("position") as THREE.BufferAttribute;
	at.setXYZ(0, x, h, z);
	at.setXYZ(1, x, h + tall, z);
	at.needsUpdate = true;
	probe.geometry.computeBoundingSphere();
	probe.visible = true;
};
/** The slice's line on the ground, in the slice view. */
const sliceMark = scene.adopt(new THREE.Line(new THREE.BufferGeometry(), overlay(0xffd84a, 0.95)));
sliceMark.renderOrder = 10;
const markSlice = () => {
	sliceMark.visible = mode === "slice";
	if (!sliceMark.visible) return;
	const { ax, az, bx, bz } = sliceLine();
	const points: number[] = [];
	for (let n = 0; n <= 240; n++) {
		const [x, z] = [ax + ((bx - ax) * n) / 240, az + ((bz - az) * n) / 240];
		points.push(x, terrain.height(x, z) * look.exag + 0.06, z);
	}
	sliceMark.geometry.dispose();
	sliceMark.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
};

const fixed = (v: number, d = 2) => v.toFixed(d);
/** The sample at a point, written out, with the rules whose niche it is in and the nearest thing laid. */
const describe = (x: number, z: number) => {
	const s: Sample = terrain.sample(x, z);
	const fits = RULES.map((rule) => [rule.kind, fit(rule, s)] as const)
		.filter(([, f]) => f > 0)
		.sort((a, b) => b[1] - a[1]);
	const near = placement.show !== "off" ? placing.nearest(x, z, mode === "above" ? 1.5 : 0.6) : null;
	readout.replaceChildren(
		make("div", { class: "big" }, `${s.height >= 0 ? "Land" : "Seabed"} · ${s.ground}`, make("i", { class: "swatch", style: `background: ${rgbCss(GROUND_RGB[s.ground])}` })),
		make("div", {}, `height ${fixed(s.height)} u (${Math.round(s.height * METRES)} m) · slope ${fixed(s.slope)} · shore ${fixed(s.shore, 1)} u`),
		make("div", {}, `light ${fixed(s.light)} · wet ${fixed(s.wet)} · shelter ${fixed(s.shelter)} · warmth ${fixed(s.warmth)}`),
		make("div", { class: "dim" }, `x ${fixed(x, 1)} z ${fixed(z, 1)} · island ${s.island} · grain ${fixed(s.grain)}`),
		make("div", { class: "fits" }, fits.length ? `Niche of: ${fits.map(([k, f]) => `${k} ${fixed(f)}`).join(", ")}` : "In no rule's niche"),
		...(near ? [make("div", { class: "near" }, make("i", { class: "swatch", style: `background: ${rgbCss(kindRgb(near.kind))}` }), `${near.kind}, size ${fixed(near.scale)} u, laid ${fixed(Math.hypot(near.x - x, near.z - z))} u off`)] : []),
	);
	readout.hidden = false;
};

// The profile: hovering it looks at that point of the line.
chartCanvas.addEventListener("pointermove", (event) => {
	const t = profile.at(event.clientX);
	profile.hover(t);
	profileWanted = true;
	if (t === null) return;
	const [x, z] = profile.point(t);
	showProbe(x, z);
	describe(x, z);
	const thing = profile.nearest(t);
	if (thing) readout.append(make("div", { class: "near" }, `On the chart: ${thing.kind}, size ${fixed(thing.scale)} u at ${fixed(thing.y)} u`));
});
chartCanvas.addEventListener("pointerleave", () => {
	profile.hover(null);
	profileWanted = true;
});
chartCanvas.addEventListener("dblclick", (event) => {
	const t = profile.at(event.clientX);
	if (t === null) return;
	const [x, z] = profile.point(t);
	target.x = x;
	target.z = z;
	touched({ place: true, mesh: true });
});

// ── Each frame ───────────────────────────────────────────────────────────────────────────────────────────────────
let frames = 0;
let fpsAt = performance.now();
let fps = 0;
let noteAt = 0;
let placedDone = false;
let legendAt = 0;
const draw = (ms: number) => {
	scene.resize();
	const now = performance.now();
	// The mesh follows the point when it strays far from where it was built round, and any change once the dials are still.
	const strayed = Math.hypot(target.x - built.cx, target.z - built.cz) > (mode === "diver" ? 9 : mode === "above" ? 14 : 0.01);
	if ((meshWanted || strayed || built.key !== meshKey()) && now - changed > 120) {
		buildMesh();
		markSlice();
		profileWanted = true;
	}
	if (placeWanted && now - changed > 120) placeNow();
	const wasDone = placedDone;
	placedDone = placing.step(12);
	if (placedDone !== wasDone || (!placedDone && now - legendAt > 500)) {
		legendAt = now;
		drawLegend();
		profileWanted = true;
	}
	if (mode === "slice" && profileWanted) {
		profileWanted = false;
		const line = sliceLine();
		profile.update(terrain, line, placement.show === "off" ? [] : placing.along(line.ax, line.az, line.bx, line.bz, slice.band));
		profile.draw(lines);
	}
	scene.frame(
		ms / 1000,
		0,
		(cam) => {
			camera = cam;
			cam.up.set(0, 1, 0);
			cam.fov = num("fov", mode === "diver" ? 55 : 40);
			cam.near = mode === "diver" ? 0.05 : 0.3;
			cam.far = 4000;
			// The middle of the picture is the middle of what the panel and the profile leave uncovered.
			const [w, h] = [canvas.clientWidth, canvas.clientHeight];
			const [right, below] = quiet ? [0, 0] : [panel.offsetWidth + 16, chart.hidden ? 0 : chart.offsetHeight + 26];
			cam.aspect = (w + right) / (h + below);
			cam.setViewOffset(w + right, h + below, right, below, w, h);
			cam.updateProjectionMatrix();
			const at = eye();
			cam.position.set(at.x, at.y, at.z);
			cam.lookAt(target.x, at.ty, target.z);
		},
		{ light, calm: num("calm", 0.3) },
	);
	if (pointerMoved && pointer && !drag) {
		pointerMoved = false;
		const hit = pick(pointer.x, pointer.y);
		if (hit) {
			showProbe(hit.x, hit.z);
			describe(hit.x, hit.z);
		} else {
			probe.visible = false;
			readout.hidden = true;
		}
	}
	frames++;
	if (now - fpsAt > 1000) {
		fps = (frames * 1000) / (now - fpsAt);
		[frames, fpsAt] = [0, now];
	}
	if (now - noteAt > 250) {
		noteAt = now;
		const { counts, total, done, of } = placing.stats();
		for (const [kind, row] of kindRows) row.count.textContent = counts[kind] ? String(counts[kind]) : "";
		const laying = placement.show === "off" ? "" : ` · ${total.toLocaleString()} laid${done < of ? ` (chunks ${done}/${of})` : ""}`;
		const sea = seaId === "custom" ? "custom dials" : (SEAS.find((b) => b.id === seaId)?.label ?? seaId);
		note.textContent = `${sea} · seed ${spec.seed} · ${terrain.islands.length} islands · mesh ${(cells / 1000).toFixed(0)}k cells in ${buildMs.toFixed(0)} ms${laying} · ${fps.toFixed(0)} fps · drag to orbit, right-drag to pan, double-click to look at a point`;
		(window as { __ready?: boolean }).__ready = !meshWanted && (placement.show === "off" || placedDone);
		Object.assign(window, { __lab: { mode, target: { ...target }, view: { ...view }, placed: total } });
	}
	requestAnimationFrame(draw);
};
requestAnimationFrame(draw);
