/**
 * Things placed in the world that are not builds: what a swimmer or beachcomber picks up, the ladders they climb
 * back aboard by, the vessels that turn up at the end, and the thing that lives on the islands.
 *
 * Every prop is one merged, painted geometry (the `aTint` paint of `shapes.ts`), made once and shared. Scale is the
 * world's: a person stands 0.13 tall, a deck is 0.36 above the water. y is up; a prop's base is at y = 0 unless its
 * note says otherwise. Vessels point their bow (the seaplane its nose) along +x, as the tug does.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { beam, blob, box, cone, dome, LAMP, painted, post, type Rgb, ring, shade, taper, WINDOW, type Xyz } from "./shapes";

export type ItemId = "shell" | "pearl" | "kelp" | "scrap" | "wood" | "fish" | "ore" | "fruit" | "stone" | "gem";
export type PropId = ItemId | "ladder" | "sternLadder" | "ship" | "seaplane" | "newsBoat";

type Part = THREE.BufferGeometry;
type Paint = Rgb | ((x: number, y: number, z: number) => Rgb);
const p = painted;

const WHITE: Rgb = [0.94, 0.94, 0.92];
const DARK: Rgb = [0.12, 0.13, 0.15];
const STEEL: Rgb = [0.46, 0.5, 0.54];
const YELLOW: Rgb = [0.95, 0.72, 0.12];
const ORANGE: Rgb = [0.95, 0.3, 0.05];
const RED: Rgb = [0.8, 0.18, 0.14];
const WOOD: Rgb = [0.68, 0.53, 0.34];
const ROPE: Rgb = [0.82, 0.72, 0.52];
const SKIN: Rgb = [0.88, 0.7, 0.55];

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (lo: number, hi: number, v: number) => {
	const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
	return t * t * (3 - 2 * t);
};

/** Paint that can change over a part: a fish's dark back and pale belly, a limb paling toward the hand. */
const tinted = (geometry: Part, paint: Paint): Part => {
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	const at = flat.getAttribute("position");
	const tint = new Float32Array(at.count * 3);
	for (let i = 0; i < at.count; i++) tint.set(typeof paint === "function" ? paint(at.getX(i), at.getY(i), at.getZ(i)) : paint, i * 3);
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	flat.deleteAttribute("uv");
	return flat;
};

/** Flat faces from corner points: each face a triangle or a fan, wound so it looks away from `inside`. */
const faces = (points: readonly Xyz[], list: readonly (readonly number[])[], inside: Xyz = [0, -1e3, 0]): Part => {
	const at: number[] = [];
	const v = () => new THREE.Vector3();
	const [a, b, c, n, mid, from] = [v(), v(), v(), v(), v(), v().set(...inside)];
	for (const face of list) {
		for (let k = 1; k < face.length - 1; k++) {
			a.set(...(points[face[0] as number] as Xyz));
			b.set(...(points[face[k] as number] as Xyz));
			c.set(...(points[face[k + 1] as number] as Xyz));
			n.subVectors(b, a).cross(mid.subVectors(c, a));
			mid.copy(a).add(b).add(c).divideScalar(3).sub(from);
			const order = n.dot(mid) < 0 ? [a, c, b] : [a, b, c];
			for (const corner of order) at.push(corner.x, corner.y, corner.z);
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	g.computeVertexNormals();
	return g;
};

/** A body turned about the x axis from [x, radius] stations, then pressed to a height and width. */
const turned = (stations: readonly (readonly [number, number])[], height = 1, width = 1, around = 8): Part => {
	const g = new THREE.LatheGeometry(
		stations.map(([x, r]) => new THREE.Vector2(Math.max(r, 1e-4), x)),
		around,
	);
	g.rotateZ(-Math.PI / 2);
	g.scale(1, height, width);
	g.computeVertexNormals();
	return g;
};
/** A body turned about the y axis from [radius, y] stations. */
const spun = (stations: readonly (readonly [number, number])[], around = 8): Part =>
	new THREE.LatheGeometry(
		stations.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)),
		around,
	);

/** An outline in the x-y plane given thickness along z, centred on z. */
const cut = (outline: readonly (readonly [number, number])[], thick: number): Part => {
	const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
	return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
};
/** An outline seen from above ([x, z] corners) given height from `bottom`. */
const slab = (outline: readonly (readonly [number, number])[], bottom: number, height: number): Part => {
	const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
	return new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, bottom, 0);
};
const move = (parts: Part[], x: number, y: number, z: number, turn = 0): Part[] => parts.map((g) => g.rotateY(turn).translate(x, y, z));
const rod = (a: Xyz, b: Xyz, t: number, tint: Rgb) => p(beam(a, b, t), tint);
/** A bar bent through several points: a hand rail, a davit. */
const bent = (points: readonly Xyz[], t: number, tint: Rgb): Part[] => points.slice(1).map((to, n) => rod(points[n] as Xyz, to, t, tint));

// ---------------------------------------------------------------------------------------------------------------
// Things to pick up
// ---------------------------------------------------------------------------------------------------------------

/** A scallop: a ribbed fan, propped on its hinge so the ribs show. */
const shell = (): Part[] => {
	const [R, RIBS, SPREAD] = [0.056, 7, 1.2];
	const [CORAL, CREAM]: [Rgb, Rgb] = [
		[0.95, 0.4, 0.3],
		[1, 0.86, 0.7],
	];
	const parts: Part[] = [];
	for (let n = 0; n < RIBS; n++) {
		const [a0, a1] = [-SPREAD + (2 * SPREAD * n) / RIBS, -SPREAD + (2 * SPREAD * (n + 1)) / RIBS];
		const am = (a0 + a1) / 2;
		// The rim is longest in the middle, as a scallop's is.
		const reach = (a: number) => R * (1 - 0.16 * (a / SPREAD) ** 2);
		const at = (a: number, r: number, y: number): Xyz => [Math.sin(a) * r, y, Math.cos(a) * r];
		const points = [at(0, 0.004, 0.003), at(a0, reach(a0), 0.002), at(a1, reach(a1), 0.002), at(am, reach(am) * 0.62, 0.02), at(am, reach(am) * 1.05, 0.008)];
		parts.push(
			p(
				faces(points, [
					[0, 1, 3],
					[0, 3, 2],
					[1, 4, 3],
					[3, 4, 2],
				]),
				n % 2 ? CREAM : CORAL,
			),
		);
	}
	// The hinge, with its two ears.
	parts.push(p(box(0.04, 0.01, 0.014, 0, 0.006, 0), shade(CORAL, 0.75)));
	// Stood in the sand on its hinge, leaning back, so the fan shows from along the beach.
	return parts.map((g) => g.rotateX(-1.12).translate(0, 0.004, -0.012));
};

/** A pearl oyster lying open, the pearl sitting in its lower half. */
const pearl = (): Part[] => {
	const [ROUGH, ROUGH2, NACRE]: [Rgb, Rgb, Rgb] = [
		[0.22, 0.19, 0.17],
		[0.44, 0.38, 0.33],
		[0.9, 0.88, 0.92],
	];
	const [R, DEEP] = [0.048, 0.024];
	/** A shell is never a true circle: its edge bulges and dips, and is a little wider than long. */
	const lobed = (g: Part): Part => {
		const at = g.getAttribute("position");
		for (let i = 0; i < at.count; i++) {
			const [x, z] = [at.getX(i), at.getZ(i)];
			const k = 1 + 0.08 * Math.sin(3 * Math.atan2(z, x) + 1) + 0.04 * Math.sin(5 * Math.atan2(z, x));
			at.setX(i, x * k * 1.1);
			at.setZ(i, z * k);
		}
		return g;
	};
	// The rough outside, scaly brown-black with pale rays out from the hinge.
	const rayed = (x: number, _y: number, z: number): Rgb => (Math.sin(Math.atan2(x, z + R) * 14) > 0.55 ? ROUGH2 : ROUGH);
	// The lining: nacre, silver-white with a blush of colour, darkening at its edge.
	const nacre = (x: number, _y: number, z: number): Rgb => mix(mix(NACRE, [0.86, 0.9, 0.84], smooth(-R, R, x)), ROUGH2, smooth(R * 0.7, R * 1.05, Math.hypot(x / 1.1, z)));
	// One valve: a rough bowl with its pearly lining a little inside it, rim at y = 0, hinge on -z.
	const valve = (): Part[] => [
		tinted(lobed(new THREE.SphereGeometry(R, 14, 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, DEEP / R, 1)), rayed),
		tinted(lobed(new THREE.CylinderGeometry(R * 0.96, R * 0.6, DEEP * 0.5, 14).translate(0, -DEEP * 0.3, 0)), nacre),
	];
	const lid = valve()
		.map((g) => g.rotateX(Math.PI))
		.map((g) => g.translate(0, 0, R).rotateX(-1.15).translate(0, DEEP + 0.002, -R));
	return [
		...valve().map((g) => g.translate(0, DEEP, 0)),
		...lid,
		// The pearl, and a glint on it.
		p(blob(0.018, 0, DEEP + 0.006, 0.006, [1, 1, 1], 8, 6), [1, 1, 1]),
		p(box(0.012, 0.01, 0.04, 0, DEEP - 0.002, -R), ROUGH2),
	];
};

/** A bundle of kelp: fronds rising from a holdfast, with their float bulbs, tied round the middle. Brown and gold, as kelp is. */
const kelp = (): Part[] => {
	const [GREEN, OLIVE, BULB]: [Rgb, Rgb, Rgb] = [
		[0.4, 0.31, 0.1],
		[0.54, 0.44, 0.15],
		[0.62, 0.52, 0.2],
	];
	const parts: Part[] = [p(blob(0.026, 0, 0.008, 0, [1, 0.55, 1], 6, 3), [0.3, 0.26, 0.16])];
	for (let n = 0; n < 5; n++) {
		const a = n * 1.257 + 0.4;
		const [dx, dz] = [Math.cos(a), Math.sin(a)];
		const tall = 0.1 + 0.024 * ((n * 3) % 4);
		// Each frond waves from side to side as it rises, and leans out from the bundle.
		const at = (t: number, side: number): Xyz => [dx * (0.008 + 0.034 * t * t) - dz * side * 0.011, 0.012 + tall * t, dz * (0.008 + 0.034 * t * t) + dx * side * 0.011];
		const steps = [at(0, 0), at(0.3, 1), at(0.58, -1), at(0.82, 1), at(1, 0)];
		steps.slice(1).forEach((to, k) => {
			const blade = beam(steps[k] as Xyz, to, 0.02 - k * 0.003, 0.005);
			parts.push(p(blade, (n + k) % 2 ? GREEN : OLIVE));
		});
		const bulb = at(0.58, -1);
		parts.push(p(blob(0.008, bulb[0], bulb[1], bulb[2], [1, 1.3, 1], 5, 3), BULB));
	}
	parts.push(p(post(0.017, 0.008, 0, 0.034, 0, 6), ROPE));
	return parts;
};

/** Scrap, afloat: a rusty drum on its side with a bent sheet of roofing iron across it. Waterline at y = 0. */
const scrap = (): Part[] => {
	const [RUST, TIN, TIN2]: [Rgb, Rgb, Rgb] = [
		[0.72, 0.3, 0.12],
		[0.33, 0.4, 0.45],
		[0.5, 0.3, 0.18],
	];
	const drum = (r: number, w: number, x: number, tint: Rgb) => p(new THREE.CylinderGeometry(r, r, w, 8).rotateZ(Math.PI / 2).translate(x, 0.008, -0.012), tint);
	// The sheet: bent along its middle, one half lying on the drum and the other dipping to the water.
	const sheet: Xyz[] = [
		[-0.062, 0.03, 0.012],
		[0.0, 0.034, 0.02],
		[0.012, 0.002, 0.062],
		[-0.056, -0.004, 0.052],
		[-0.074, 0.058, -0.03],
		[-0.012, 0.064, -0.026],
	];
	return [
		drum(0.026, 0.08, 0.014, RUST),
		drum(0.0275, 0.006, -0.008, shade(RUST, 0.55)),
		drum(0.0275, 0.006, 0.036, shade(RUST, 0.55)),
		drum(0.021, 0.083, 0.014, shade(RUST, 0.7)),
		p(post(0.005, 0.006, 0.04, 0.035, -0.012, 5), DARK),
		p(faces(sheet, [[0, 1, 2, 3]]), TIN),
		p(faces(sheet, [[4, 5, 1, 0]]), TIN2),
		// Corrugations, and a patch of rust at a corner.
		...[0.2, 0.4, 0.6, 0.8].map((t) => rod([-0.056 + 0.068 * t, 0.006 * t, 0.053 + 0.01 * t], [-0.062 + 0.062 * t, 0.032 + 0.004 * t, 0.013 + 0.008 * t], 0.004, shade(TIN, 0.6))),
		p(faces([[-0.012, 0.0345, 0.022], [0.001, 0.0355, 0.0205], [0.008, 0.016, 0.044], [-0.008, 0.017, 0.041]], [[0, 1, 2, 3]]), RUST),
	];
};

/** Driftwood, afloat: a bleached log with a broken branch, and a length of plank beside it. Waterline at y = 0. */
const wood = (): Part[] => {
	const [BARK, CUT, PLANK]: [Rgb, Rgb, Rgb] = [
		[0.5, 0.38, 0.26],
		[0.86, 0.74, 0.52],
		[0.74, 0.66, 0.52],
	];
	const log = (r: number, w: number, tint: Rgb) => p(new THREE.CylinderGeometry(r, r * 0.86, w, 7).rotateZ(Math.PI / 2).translate(0, 0.006, 0), tint);
	return [
		log(0.017, 0.14, BARK),
		log(0.013, 0.143, CUT),
		rod([0.02, 0.012, 0], [0.038, 0.034, -0.02], 0.009, BARK),
		p(blob(0.007, -0.03, 0.02, 0.006, [1.4, 0.6, 1], 5, 3), shade(BARK, 0.75)),
		...move([p(box(0.11, 0.008, 0.026, 0, 0.003, 0), PLANK), p(box(0.004, 0.009, 0.026, -0.02, 0.003, 0), shade(PLANK, 0.7)), p(box(0.006, 0.006, 0.006, 0.04, 0.008, 0.006), DARK)], -0.012, 0, 0.036, 0.3),
	];
};

/** A caught fish lying on its side, a loop of cord through its gill. */
const fish = (): Part[] => {
	const [BACK, FLANK, BELLY, FIN]: [Rgb, Rgb, Rgb, Rgb] = [
		[0.2, 0.36, 0.5],
		[0.62, 0.74, 0.8],
		[0.95, 0.94, 0.88],
		[0.95, 0.66, 0.16],
	];
	const H = 0.029;
	const skin = (_x: number, y: number): Rgb => (y > 0 ? mix(FLANK, BACK, smooth(0.15, 0.7, y / H)) : mix(FLANK, BELLY, smooth(0.1, 0.6, -y / H)));
	// Drawn swimming (nose at +x, back up), then laid on its side.
	const swimming: Part[] = [
		tinted(
			turned(
				[
					[-0.05, 0.005],
					[-0.036, 0.014],
					[-0.01, 0.026],
					[0.018, 0.029],
					[0.04, 0.021],
					[0.055, 0.007],
				],
				1,
				0.5,
				8,
			),
			skin,
		),
		// A forked tail, a fin on the back and one under the belly.
		p(
			cut(
				[
					[-0.046, 0],
					[-0.074, 0.028],
					[-0.064, 0],
					[-0.074, -0.028],
				],
				0.004,
			),
			FIN,
		),
		p(
			cut(
				[
					[0.022, 0.025],
					[-0.004, 0.044],
					[-0.022, 0.02],
				],
				0.004,
			),
			FIN,
		),
		p(
			cut(
				[
					[0.012, -0.025],
					[-0.004, -0.04],
					[-0.014, -0.022],
				],
				0.004,
			),
			FIN,
		),
		// Eyes, and the gill line behind them.
		...[-1, 1].flatMap((side) => [p(blob(0.0045, 0.04, 0.005, side * 0.0095, [1, 1, 0.5], 6, 4), DARK), p(box(0.003, 0.024, 0.002, 0.026, 0, side * 0.0135), shade(FLANK, 0.6))]),
	];
	return [
		...swimming.map((g) => g.rotateX(-Math.PI / 2).rotateZ(0.07).translate(0, 0.014, 0)),
		// The cord it was carried by.
		p(ring(0.016, 0.0035, 0, 0, 0, 7).rotateX(Math.PI / 2).translate(0.034, 0.004, 0.03), ROPE),
	];
};

/** An ore nodule off the seabed: dark and knobbly, with bright metal showing through. */
const ore = (): Part[] => {
	const [ROCK, ROCK2, METAL]: [Rgb, Rgb, Rgb] = [
		[0.16, 0.17, 0.21],
		[0.24, 0.24, 0.28],
		[1, 0.74, 0.18],
	];
	const fleck = (x: number, y: number, z: number, s: number, turn: number) => p(new THREE.OctahedronGeometry(s).rotateY(turn).rotateX(0.5).translate(x, y, z), METAL);
	return [
		p(blob(0.036, 0, 0.026, 0, [1.2, 0.78, 1], 6, 4), ROCK),
		p(blob(0.022, 0.03, 0.03, 0.016, [1, 0.9, 1], 5, 3), ROCK2),
		p(blob(0.02, -0.03, 0.024, -0.012, [1, 0.9, 1], 5, 3), ROCK2),
		p(blob(0.018, -0.006, 0.046, -0.008, [1.1, 0.8, 1], 5, 3), ROCK2),
		p(blob(0.017, -0.012, 0.018, 0.03, [1, 0.8, 1], 5, 3), ROCK),
		fleck(0.012, 0.05, 0.012, 0.011, 0.4),
		fleck(-0.03, 0.04, 0.006, 0.008, 1.2),
		fleck(0.034, 0.03, -0.012, 0.008, 2),
		fleck(0.006, 0.026, 0.036, 0.007, 0.9),
	];
};

/**
 * An aquamarine out of the deep rock: two six-sided crystals of sea-blue beryl, pointed at their tips, still grown into
 * a knob of the dark ore-bearing rock they were broken out of.
 */
const gem = (): Part[] => {
	const [ROCK, ROCK2, BERYL, PALE]: [Rgb, Rgb, Rgb, Rgb] = [
		[0.2, 0.14, 0.12],
		[0.32, 0.2, 0.15],
		[0.42, 0.78, 0.84],
		[0.74, 0.93, 0.95],
	];
	/** A crystal `long` from its foot to its point, `r` across its flats, leaning by `lean` toward `turn`. */
	const crystal = (r: number, long: number, lean: number, turn: number, x: number, z: number): Part[] => {
		const body = long * 0.78;
		const tip = long - body;
		const place = (g: Part) => g.rotateZ(lean).rotateY(turn).translate(x, 0.012, z);
		return [
			p(place(new THREE.CylinderGeometry(r, r * 1.04, body, 6).translate(0, body / 2, 0)), BERYL),
			p(place(new THREE.ConeGeometry(r, tip, 6).translate(0, body + tip / 2, 0)), PALE),
		];
	};
	return [
		p(blob(0.03, 0, 0.014, 0, [1.3, 0.6, 1.1], 6, 4), ROCK),
		p(blob(0.018, 0.026, 0.012, -0.014, [1, 0.7, 1], 5, 3), ROCK2),
		...crystal(0.011, 0.07, -0.32, 0.3, -0.004, 0.002),
		...crystal(0.007, 0.042, 0.55, 2.4, 0.012, 0.01),
	];
};

/** Coconuts: two ripe and one green, still on a piece of their stalk. */
const fruit = (): Part[] => {
	const [HUSK, HUSK2, GREEN, STALK]: [Rgb, Rgb, Rgb, Rgb] = [
		[0.45, 0.29, 0.15],
		[0.62, 0.45, 0.25],
		[0.5, 0.64, 0.2],
		[0.56, 0.5, 0.26],
	];
	const nut = (x: number, y: number, z: number, tint: Rgb, cap: Rgb, r = 0.024): Part[] => [p(blob(r, x, y, z, [1, 1.12, 1], 7, 5), tint), p(blob(r * 0.5, x, y + r * 0.86, z, [1, 0.5, 1], 6, 3), cap)];
	return [
		...nut(-0.022, 0.026, 0.012, HUSK, HUSK2),
		...nut(0.026, 0.026, 0.006, HUSK, HUSK2),
		...nut(0, 0.03, -0.03, GREEN, shade(GREEN, 0.7), 0.026),
		// The three dark eyes on the one that fell facing us.
		...[-0.007, 0.007, 0].map((dx, n) => p(blob(0.004, -0.022 + dx, n === 2 ? 0.024 : 0.034, 0.035, [1, 1, 0.5], 5, 3), DARK)),
		rod([0, 0.05, -0.008], [0.004, 0.082, -0.012], 0.008, STALK),
		rod([0.004, 0.082, -0.012], [0.03, 0.094, -0.016], 0.006, STALK),
		// A scrap of frond still on the stalk.
		p(beam([0.004, 0.08, -0.012], [-0.05, 0.062, -0.03], 0.004, 0.022), [0.3, 0.55, 0.22]),
	];
};

/** Beach stones: one big and smooth, two smaller against it. */
const stone = (): Part[] => {
	const [GREY, BLUE, PALE]: [Rgb, Rgb, Rgb] = [
		[0.62, 0.61, 0.58],
		[0.48, 0.52, 0.56],
		[0.8, 0.78, 0.72],
	];
	return [
		p(blob(0.04, 0, 0.018, 0, [1.25, 0.62, 1], 6, 4).rotateY(0.4), GREY),
		p(blob(0.026, 0.044, 0.012, 0.022, [1.1, 0.6, 0.9], 5, 3).rotateY(-0.3), BLUE),
		p(blob(0.017, -0.036, 0.008, 0.032, [1.2, 0.6, 1], 5, 3), PALE),
	];
};

// ---------------------------------------------------------------------------------------------------------------
// Ladders
// ---------------------------------------------------------------------------------------------------------------

/**
 * A boarding ladder. The origin is on the edge it hangs from, +x pointing out over the water: two stiles `out` from
 * the wall running `down` below the origin, rungs between them, and hand rails that rise `up` over the edge and
 * come down `inboard` of it.
 */
const ladderParts = (down: number, up: number, inboard: number, out: number, wide: number, step: number): Part[] => {
	const half = wide / 2;
	const parts: Part[] = [];
	for (const z of [-half, half]) {
		parts.push(
			rod([out, -down, z], [out, 0.004, z], 0.011, STEEL),
			// The hand rail: up from the stile, over the edge and whatever rail stands on it, and down to the deck.
			...bent(
				[
					[out, 0, z],
					[out, up * 0.82, z],
					[out - 0.014, up, z],
					[-inboard + 0.02, up, z],
					[-inboard, up * 0.8, z],
					[-inboard, 0, z],
				],
				0.011,
				YELLOW,
			),
			p(box(0.022, 0.006, 0.022, -inboard, 0.003, z), DARK),
			// Stand-offs holding the stiles off the wall.
			...[0.06, down * 0.55].map((y) => rod([0, -y, z], [out, -y, z], 0.008, DARK)),
		);
	}
	for (let y = step * 0.6; y < down - 0.004; y += step) parts.push(p(box(0.016, 0.007, wide, out, -y, 0), y > down - 0.16 ? shade(STEEL, 0.75) : WHITE));
	// A tread on the edge itself, so the top step is a wide one.
	parts.push(p(box(out + 0.018, 0.006, wide, out / 2 - 0.004, 0.003, 0), YELLOW));
	return parts;
};
/** Hung on a deck edge: 0.36 down to the water and 0.15 on under it, the rails rising over the deck's own railing. */
const ladder = () => ladderParts(0.51, 0.125, 0.085, 0.024, 0.076, 0.034);
/** Where the stern ladder hangs on the tug, in the tug's own frame at world scale: the top of the bulwark at the stern. */
export const STERN_LADDER_AT = { x: -0.63, y: 0.148, z: 0 } as const;
/** The tug's: from the top of its stern bulwark, 0.15 above the water, to 0.13 under. */
const sternLadder = () => ladderParts(0.28, 0.07, 0.075, 0.018, 0.066, 0.034);

// ---------------------------------------------------------------------------------------------------------------
// Vessels
// ---------------------------------------------------------------------------------------------------------------

/** A hull seen from above between two stations (-1 stern to 1 bow): full amidships, a rounded stern, a fine bow. */
const waterplane = (length: number, breadth: number, from = -1, to = 1, fine = 1.7, steps = 14) => {
	const half = (u: number) => (breadth / 2) * (u < -0.7 ? 0.78 + 0.22 * Math.sqrt(Math.max(0, 1 - ((-0.7 - u) / 0.3) ** 2)) : u < 0.3 ? 1 : 1 - ((u - 0.3) / 0.7) ** fine);
	const side: [number, number][] = [];
	for (let n = 0; n <= steps; n++) {
		const u = from + ((to - from) * n) / steps;
		side.push([(u * length) / 2, half(u)]);
	}
	// Back down the other side, without doubling the point of the bow.
	const outline = [...side, ...[...side].reverse().filter(([, z]) => z > 1e-6).map(([x, z]) => [x, -z] as [number, number])];
	return { outline, half: (x: number) => half((2 * x) / length) };
};
/** A small person, as the decks' own are drawn, for a crew: 0.13 tall, facing +z. */
const person = (jacket: Rgb, hat: Rgb = jacket): Part[] =>
	[
		p(box(0.035, 0.1, 0.04, -0.025, 0.05, 0), DARK),
		p(box(0.035, 0.1, 0.04, 0.025, 0.05, 0), DARK),
		p(box(0.1, 0.12, 0.06, 0, 0.16, 0), jacket),
		p(box(0.025, 0.1, 0.03, -0.065, 0.16, 0), jacket),
		p(box(0.025, 0.1, 0.03, 0.065, 0.16, 0), jacket),
		p(blob(0.045, 0, 0.265, 0, [1, 1, 1], 6, 4), SKIN),
		p(new THREE.CylinderGeometry(0.048, 0.048, 0.025, 6).translate(0, 0.3, 0), hat),
	].map((g) => g.scale(0.42, 0.42, 0.42));

/** A rescue and research ship, 3.6 long: orange hull, white upperworks, a working deck aft with its A-frame and a little submersible. */
const ship = (): Part[] => {
	const [L, B] = [3.6, 0.82];
	const DECK: Rgb = [0.3, 0.4, 0.4];
	const hull = waterplane(L, B);
	const parts: Part[] = [
		p(slab(waterplane(L * 0.97, B * 0.9).outline, -0.2, 0.26), DARK),
		p(slab(waterplane(L + 0.01, B + 0.01).outline, 0.055, 0.035), WHITE),
		p(slab(hull.outline, 0.09, 0.25), ORANGE),
		p(slab(waterplane(L + 0.03, B + 0.03).outline, 0.33, 0.02), DARK),
		p(slab(waterplane(L * 0.985, B * 0.95).outline, 0.34, 0.016), DECK),
		// The forecastle: the bow carried a deck higher, with its own deck on top and a breakwater.
		p(slab(waterplane(L, B, 0.4, 1).outline, 0.34, 0.14), ORANGE),
		p(slab(waterplane(L * 0.985, B * 0.94, 0.41, 1).outline, 0.48, 0.012), DECK),
		p(slab(waterplane(L + 0.02, B + 0.02, 0.4, 1).outline, 0.47, 0.016), WHITE),
		p(box(0.02, 0.07, 0.4, 0.86, 0.525, 0), WHITE),
	];
	// A rescue ship's slanted stripes on both bows, and its name board amidships.
	for (const side of [-1, 1]) {
		const out = (x: number) => side * (hull.half(x) + 0.004);
		for (const [x, t, tint] of [
			[0.5, 0.11, WHITE],
			[0.63, 0.045, [0.1, 0.25, 0.5] as Rgb],
		] as const) {
			parts.push(p(beam([x - 0.07, 0.1, out(x - 0.07)], [x + 0.07, 0.33, out(x + 0.07)], t, 0.008), tint));
		}
		// Rails down both sides of the working deck, and the bulwark by the deckhouse.
		parts.push(
			rod([-1.72, 0.43, side * 0.33], [-0.62, 0.43, side * 0.395], 0.01, WHITE),
			...[-1.72, -1.44, -1.16, -0.88, -0.62].map((x, n) => p(box(0.01, 0.08, 0.01, x, 0.39, side * (0.33 + n * 0.016)), WHITE)),
			p(box(1.32, 0.06, 0.012, 0.04, 0.38, side * 0.4), ORANGE),
			// Forecastle rails.
			rod([0.76, 0.56, side * hull.half(0.76) * 0.94], [1.3, 0.56, side * hull.half(1.3) * 0.94], 0.01, WHITE),
			rod([1.3, 0.56, side * hull.half(1.3) * 0.94], [1.72, 0.56, side * 0.02], 0.01, WHITE),
			...[0.76, 1.03, 1.3, 1.52].map((x) => p(box(0.01, 0.08, 0.01, x, 0.52, side * hull.half(x) * 0.94), WHITE)),
			// A lifeboat each side, under its davits.
			p(blob(0.07, -0.34, 0.66, side * 0.3, [2.1, 0.75, 0.9], 6, 4), ORANGE),
			p(box(0.2, 0.012, 0.11, -0.34, 0.69, side * 0.3), WHITE),
			...[-0.46, -0.22].flatMap((x) => bent(
				[
					[x, 0.57, side * 0.22],
					[x, 0.78, side * 0.24],
					[x, 0.78, side * 0.32],
				],
				0.014,
				STEEL,
			)),
			// A lifebuoy each side of the bridge, and the running lights on its wings.
			p(ring(0.04, 0.014, 0, 0, 0, 8).translate(0.2, 0.67, side * 0.262), [0.95, 0.35, 0.1]),
			p(box(0.04, 0.035, 0.03, 0.48, 0.86, side * 0.34), side > 0 ? [0.2, 0.7, 0.3] : RED),
		);
	}
	parts.push(
		// The deckhouse in three tiers: accommodation with its portholes, an upper house, and the bridge with windows right round.
		p(box(1.3, 0.23, 0.6, 0.04, 0.465), WHITE),
		p(box(1.34, 0.012, 0.64, 0.04, 0.582), shade(WHITE, 0.82)),
		...[-0.46, -0.3, -0.14, 0.02, 0.18, 0.34, 0.5].map((x) => p(box(0.07, 0.07, 0.612, x, 0.49, 0), WINDOW)),
		p(box(0.012, 0.16, 0.09, -0.612, 0.43, 0.12), [0.2, 0.36, 0.5]),
		p(box(0.8, 0.19, 0.52, 0.22, 0.68), WHITE),
		...[-0.04, 0.14, 0.32, 0.5].map((x) => p(box(0.09, 0.075, 0.532, x, 0.7, 0), WINDOW)),
		p(box(0.84, 0.012, 0.56, 0.22, 0.78), shade(WHITE, 0.82)),
		p(box(0.46, 0.17, 0.5, 0.4, 0.87), WHITE),
		p(box(0.47, 0.085, 0.51, 0.4, 0.885), WINDOW),
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.03, 0.09, 0.03, 0.4 + sx * 0.222, 0.885, sz * 0.242), WHITE))),
		...[-0.12, 0, 0.12].map((z) => p(box(0.012, 0.09, 0.02, 0.632, 0.885, z), WHITE)),
		// Bridge wings out to the ship's side, and the roof with its visor.
		p(box(0.2, 0.014, 0.76, 0.42, 0.79), WHITE),
		p(box(0.56, 0.03, 0.58, 0.42, 0.97), ORANGE),
		p(box(0.5, 0.012, 0.52, 0.4, 0.99), WHITE),
		// The mast: a lattice post, a crosstree, the radar turning bar, a satellite dome, and its lamp.
		p(taper(0.014, 0.03, 0.42, 0.3, 1.2, 0, 4), WHITE),
		p(box(0.014, 0.014, 0.36, 0.3, 1.28), WHITE),
		p(box(0.03, 0.03, 0.18, 0.37, 1.12).rotateY(0.5).translate(0.06, 0, 0.16), DARK),
		p(post(0.012, 0.06, 0.34, 1.06, 0, 5), DARK),
		p(blob(0.06, 0.16, 1.07, 0, [1, 1.1, 1], 7, 5), WHITE),
		p(post(0.028, 0.05, 0.16, 1.01, 0, 6), shade(WHITE, 0.8)),
		p(blob(0.035, 0.3, 1.44, 0, [1, 1, 1], 6, 4), LAMP),
		// The funnel: white, with a red cross for what the ship is, and a dark cap.
		p(taper(0.105, 0.12, 0.34, -0.3, 0.75, 0, 8).scale(1, 1, 0.8), WHITE),
		p(taper(0.108, 0.108, 0.05, -0.3, 0.93, 0, 8).scale(1, 1, 0.8), DARK),
		...[-1, 1].flatMap((side) => [p(box(0.1, 0.03, 0.006, -0.3, 0.76, side * 0.091), RED), p(box(0.03, 0.1, 0.006, -0.3, 0.76, side * 0.091), RED)]),
		// On the foredeck: a crane's worth of anchor gear, bitts, and a jackstaff with a light.
		p(box(0.14, 0.07, 0.2, 1.24, 0.525, 0), STEEL),
		...[-0.12, 0.12].map((z) => p(post(0.022, 0.06, 1.44, 0.52, z, 5), DARK)),
		p(post(0.008, 0.2, 1.7, 0.59, 0, 4), WHITE),
		p(blob(0.02, 1.7, 0.7, 0, [1, 1, 1], 5, 3), LAMP),
		// The working deck: the A-frame over the stern,
		...[-1, 1].flatMap((side) => [rod([-1.5, 0.35, side * 0.27], [-1.78, 0.86, side * 0.2], 0.04, YELLOW), rod([-1.5, 0.35, side * 0.27], [-1.62, 0.6, side * 0.24], 0.02, DARK)]),
		p(box(0.045, 0.045, 0.45, -1.78, 0.87, 0), YELLOW),
		rod([-1.78, 0.86, 0], [-1.78, 0.7, 0], 0.008, DARK),
		p(box(0.04, 0.05, 0.04, -1.78, 0.68, 0), DARK),
		// a yellow submersible in its cradle, with its glass nose and a propeller guard,
		p(turned([[-0.17, 0.03], [-0.12, 0.065], [0.08, 0.07], [0.15, 0.05]], 1, 1, 8).translate(-1.14, 0.465, 0), YELLOW),
		p(blob(0.052, -0.98, 0.465, 0, [1, 1, 1], 7, 5), WINDOW),
		p(box(0.09, 0.05, 0.07, -1.14, 0.545, 0), ORANGE),
		p(ring(0.04, 0.01, 0, 0, 0, 8).rotateY(Math.PI / 2).translate(-1.32, 0.465, 0), DARK),
		...[-1.24, -1.04].map((x) => p(box(0.04, 0.045, 0.2, x, 0.378, 0), STEEL)),
		// a deck crane folded along the side, and crates of gear.
		p(post(0.035, 0.16, -0.76, 0.43, -0.22, 6), STEEL),
		rod([-0.76, 0.5, -0.22], [-1.3, 0.62, -0.26], 0.03, YELLOW),
		p(box(0.13, 0.11, 0.13, -0.8, 0.41, 0.2), [0.2, 0.5, 0.42]),
		p(box(0.11, 0.09, 0.11, -0.8, 0.5, 0.2), WOOD),
		p(box(0.13, 0.1, 0.13, -1.5, 0.405, 0), [0.2, 0.36, 0.56]),
	);
	return parts;
};

/** A floatplane, nose to +x, sitting on its floats: 0.66 long, 0.9 across the wing. The waterline is y = 0. */
const seaplane = (): Part[] => {
	const [BODY, TRIM, FLOAT]: [Rgb, Rgb, Rgb] = [YELLOW, [0.12, 0.24, 0.46], [0.9, 0.9, 0.88]];
	const Y = 0.215;
	// The fuselage: a deep cabin tapering to the tail, which rises as it goes aft.
	const body = turned(
		[
			[-0.38, 0.01],
			[-0.3, 0.022],
			[-0.12, 0.05],
			[0.03, 0.066],
			[0.15, 0.066],
			[0.21, 0.056],
			[0.265, 0.05],
		],
		1,
		0.86,
		8,
	);
	const at = body.getAttribute("position");
	for (let i = 0; i < at.count; i++) at.setY(i, at.getY(i) + 0.14 * Math.max(0, -0.02 - at.getX(i)) ** 1.15);
	body.computeVertexNormals();
	const floatSide: [number, number][] = [
		[-0.27, 0.045],
		[-0.25, -0.004],
		[-0.03, -0.028],
		[0.0, -0.014],
		[0.19, -0.02],
		[0.29, 0.03],
		[0.27, 0.055],
		[-0.22, 0.055],
	];
	const parts: Part[] = [
		p(body.translate(0, Y, 0), BODY),
		// The cowl and spinner, and a two-bladed propeller.
		p(new THREE.CylinderGeometry(0.052, 0.05, 0.03, 8).rotateZ(Math.PI / 2).scale(1, 1, 0.86).translate(0.275, Y, 0), TRIM),
		p(cone(0.02, 0.04, 0, 0, 0, 6).rotateZ(-Math.PI / 2).translate(0.31, Y, 0), WHITE),
		p(box(0.006, 0.2, 0.022, 0.305, Y, 0).rotateX(0.5), DARK),
		// Windscreen and cabin windows, and the stripe along the side.
		p(new THREE.BoxGeometry(0.07, 0.05, 0.094).rotateZ(-0.6).translate(0.175, Y + 0.05, 0), WINDOW),
		p(box(0.15, 0.04, 0.118, 0.055, Y + 0.036, 0), WINDOW),
		p(box(0.012, 0.045, 0.12, 0.075, Y + 0.036, 0), BODY),
		// A high wing with squared tips, held by a strut each side; lights at the tips.
		p(box(0.16, 0.014, 0.9, 0.07, Y + 0.078, 0), BODY),
		p(box(0.05, 0.016, 0.9, 0.125, Y + 0.078, 0), TRIM),
		...[-1, 1].flatMap((side) => [
			rod([0.08, Y - 0.05, side * 0.045], [0.07, Y + 0.072, side * 0.25], 0.01, shade(BODY, 0.8)),
			p(box(0.03, 0.018, 0.012, 0.07, Y + 0.078, side * 0.452), side > 0 ? [0.2, 0.7, 0.3] : RED),
		]),
		// The tail: a swept fin with its rudder stripe, and the tailplane.
		p(
			cut(
				[
					[-0.27, Y + 0.035],
					[-0.335, Y + 0.15],
					[-0.385, Y + 0.15],
					[-0.385, Y + 0.05],
				],
				0.01,
			),
			BODY,
		),
		p(box(0.03, 0.03, 0.012, -0.366, Y + 0.134, 0), TRIM),
		p(box(0.075, 0.008, 0.3, -0.34, Y + 0.058, 0), BODY),
		p(blob(0.012, -0.36, Y + 0.158, 0, [1, 1, 1], 5, 3), LAMP),
	];
	for (const side of [-1, 1]) {
		const z = side * 0.15;
		parts.push(
			// A float: a keeled pontoon with an upturned bow and a step, dark below the waterline.
			p(cut(floatSide, 0.07).translate(0, 0, z), FLOAT),
			p(cut(floatSide.map(([x, y]) => [x, Math.min(y, -0.002)] as [number, number]), 0.072).translate(0, 0, z), TRIM),
			// Struts up to the fuselage, front and back, braced.
			rod([0.14, 0.05, z], [0.13, Y - 0.05, side * 0.045], 0.011, STEEL),
			rod([-0.1, 0.05, z], [-0.06, Y - 0.04, side * 0.04], 0.011, STEEL),
			rod([0.14, 0.05, z], [-0.06, Y - 0.04, side * 0.04], 0.007, STEEL),
		);
	}
	// Spreader bars between the floats.
	parts.push(p(box(0.012, 0.01, 0.3, 0.14, 0.05, 0), STEEL), p(box(0.012, 0.01, 0.3, -0.1, 0.05, 0), STEEL));
	return parts;
};

/** A press launch, 1.1 long: a camera on its tripod in the cockpit with its operator, a reporter at the rail, a dish and a mast. */
const newsBoat = (): Part[] => {
	const [L, B] = [1.1, 0.42];
	const [HULL, BAND]: [Rgb, Rgb] = [
		[0.14, 0.3, 0.56],
		[0.86, 0.2, 0.16],
	];
	const SOLE = 0.205;
	const parts: Part[] = [
		p(slab(waterplane(L * 0.96, B * 0.88, -1, 1, 1.5).outline, -0.08, 0.13), DARK),
		p(slab(waterplane(L + 0.01, B + 0.01, -1, 1, 1.5).outline, 0.04, 0.022), WHITE),
		p(slab(waterplane(L, B, -1, 1, 1.5).outline, 0.06, 0.13), HULL),
		p(slab(waterplane(L + 0.03, B + 0.03, -1, 1, 1.5).outline, 0.178, 0.016), WHITE),
		// A planked deck from end to end, with a low bulwark round the afterdeck where the crew work.
		p(slab(waterplane(L * 0.975, B * 0.93, -1, 1, 1.5).outline, 0.19, SOLE - 0.19), WOOD),
		...[-1, 1].map((side) => p(box(0.6, 0.05, 0.014, -0.24, SOLE + 0.025, side * 0.195), WHITE)),
		p(box(0.014, 0.05, 0.32, -0.535, SOLE + 0.025, 0), WHITE),
		// The cabin: windows round it, the station's red band, and a roof.
		p(box(0.3, 0.2, 0.3, 0.2, 0.305), WHITE),
		p(box(0.31, 0.075, 0.31, 0.2, 0.33), WINDOW),
		...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p(box(0.024, 0.08, 0.024, 0.2 + sx * 0.146, 0.33, sz * 0.146), WHITE))),
		p(box(0.306, 0.03, 0.306, 0.2, 0.245), BAND),
		p(box(0.36, 0.02, 0.35, 0.19, 0.41), BAND),
		p(box(0.32, 0.012, 0.31, 0.19, 0.425), WHITE),
		// On the roof: a dish tipped up at the sky, a mast with a whip aerial and a lamp.
		p(post(0.012, 0.07, 0.26, 0.465, 0, 5), STEEL),
		p(dome(0.085, 0, 0, 0, 8).scale(1, 0.4, 1).rotateX(Math.PI).rotateZ(-0.7).translate(0.262, 0.54, 0), WHITE),
		rod([0.262, 0.54, 0], [0.31, 0.6, 0], 0.008, DARK),
		p(post(0.008, 0.26, 0.09, 0.56, -0.08, 4), STEEL),
		p(box(0.01, 0.01, 0.14, 0.09, 0.62, -0.08), STEEL),
		p(post(0.003, 0.2, 0.09, 0.79, -0.13, 3), DARK),
		p(blob(0.02, 0.09, 0.7, -0.08, [1, 1, 1], 5, 3), LAMP),
		// Bow fittings and a fender each side.
		p(post(0.014, 0.04, 0.44, SOLE + 0.02, 0, 5), DARK),
		...[-1, 1].map((side) => p(blob(0.03, -0.1, 0.13, side * 0.23, [0.8, 1.3, 0.8], 5, 3), ORANGE)),
	];
	// The camera, looking out over the port rail (+z): tripod, body, lens, a hood, and its light.
	const [cx, cz, top] = [-0.2, 0.02, SOLE + 0.115];
	parts.push(
		...[0, 2.1, 4.2].map((a) => rod([cx + 0.045 * Math.cos(a), SOLE, cz + 0.045 * Math.sin(a)], [cx, top, cz], 0.007, DARK)),
		p(box(0.036, 0.04, 0.07, cx, top + 0.02, cz), DARK),
		p(new THREE.CylinderGeometry(0.016, 0.02, 0.03, 6).rotateX(Math.PI / 2).translate(cx, top + 0.02, cz + 0.05), STEEL),
		p(box(0.022, 0.018, 0.02, cx, top + 0.05, cz + 0.01), LAMP),
		p(box(0.012, 0.012, 0.04, cx + 0.024, top + 0.024, cz - 0.04), STEEL),
		// The operator behind it in headphones, and the reporter at the rail in a red jacket, microphone up.
		...move(person([0.2, 0.22, 0.26], DARK), cx + 0.005, SOLE, cz - 0.085, 0),
		...move([...person(BAND, [0.36, 0.24, 0.14]), rod([0.03, 0.062, 0.004], [0.022, 0.1, 0.022], 0.006, DARK), p(blob(0.007, 0.022, 0.104, 0.024, [1, 1, 1], 5, 3), STEEL)], cx - 0.2, SOLE, cz + 0.1, 2.2),
		// A case of kit and a coil of cable.
		p(box(0.08, 0.05, 0.06, -0.02, SOLE + 0.025, -0.1), STEEL),
		p(ring(0.022, 0.008, 0, 0, 0, 7).rotateX(Math.PI / 2).translate(-0.42, SOLE + 0.008, -0.1), DARK),
	);
	return parts;
};

// ---------------------------------------------------------------------------------------------------------------

const MAKERS: Record<PropId, () => Part[]> = { shell, pearl, kelp, scrap, wood, fish, ore, fruit, stone, gem, ladder, sternLadder, ship, seaplane, newsBoat };
const made = new Map<PropId, THREE.BufferGeometry>();

/** A prop's geometry: painted, merged into one, and made once for everyone who asks. */
export function prop(id: PropId): THREE.BufferGeometry {
	let geometry = made.get(id);
	if (!geometry) {
		geometry = mergeGeometries(MAKERS[id]().map((g) => (g.getAttribute("aTint") ? g : p(g, WHITE))));
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();
		made.set(id, geometry);
	}
	return geometry;
}

/** How far each prop reaches from its origin across the ground, and how high it stands above y = 0. */
export const PROP_SIZE: Record<PropId, { radius: number; height: number }> = {
	shell: { radius: 0.045, height: 0.06 },
	pearl: { radius: 0.07, height: 0.115 },
	kelp: { radius: 0.05, height: 0.185 },
	scrap: { radius: 0.08, height: 0.065 },
	wood: { radius: 0.09, height: 0.04 },
	fish: { radius: 0.08, height: 0.03 },
	ore: { radius: 0.055, height: 0.06 },
	fruit: { radius: 0.06, height: 0.1 },
	stone: { radius: 0.07, height: 0.045 },
	gem: { radius: 0.045, height: 0.075 },
	ladder: { radius: 0.11, height: 0.13 },
	sternLadder: { radius: 0.1, height: 0.075 },
	ship: { radius: 1.85, height: 1.48 },
	seaplane: { radius: 0.48, height: 0.385 },
	newsBoat: { radius: 0.6, height: 0.89 },
};

// ---------------------------------------------------------------------------------------------------------------
// The thing on the islands
// ---------------------------------------------------------------------------------------------------------------

/** What settlers call it. */
export const LURKER_NAME = "Gaunt";

export type LurkerState = "hidden" | "watching" | "stalking" | "chasing" | "fleeing";

const LURKER_VERTEX = `
attribute vec3 aTint;
varying vec3 vNormal;
varying vec3 vTint;
void main() {
	vNormal = normalize(mat3(modelMatrix) * normal);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.);
}`;
const LURKER_FRAGMENT = `
uniform vec3 uSun;
uniform float uNight;
varying vec3 vNormal;
varying vec3 vTint;
void main() {
	vec3 N = normalize(vNormal);
	float lamp = step(1.2, vTint.r);
	float day = 1. - .82 * uNight;
	vec3 sky = mix(vec3(.3, .34, .4), vec3(.62, .7, .8), N.y * .5 + .5);
	vec3 col = min(vTint, 1.) * (sky * .8 + vec3(1., .95, .85) * max(dot(N, uSun), 0.) * .6) * day;
	col = mix(col, vec3(.86, 1., .94) * (.75 + .6 * uNight), lamp);
	gl_FragColor = vec4(col, 1.);
}`;

/** Lengths of its limbs, joint to joint. */
const LEG = { thigh: 0.052, shin: 0.058, foot: 0.006 };
const ARM = { upper: 0.054, fore: 0.058 };
const HIDE: Rgb = [0.09, 0.13, 0.14];
const HIDE2: Rgb = [0.15, 0.2, 0.2];
const PALE: Rgb = [0.62, 0.68, 0.62];
const MOSS: Rgb = [0.14, 0.26, 0.16];
/** Its eyes: pale, and alight after dark (the lamp tint). */
const GAZE: Rgb = [1.5, 1.6, 1.5];

interface Stance {
	/** How far the body leans forward, and to the side. */
	lean: number;
	roll: number;
	twist: number;
	/** The head, against the body's lean: nod (down positive), turn, tilt. */
	nod: number;
	turn: number;
	tilt: number;
	/** Each leg: the thigh swung forward, and the knee bent. */
	thighL: number;
	thighR: number;
	kneeL: number;
	kneeR: number;
	/** Each arm: swung forward, held out from the side, and bent at the elbow. */
	armL: number;
	armR: number;
	outL: number;
	outR: number;
	elbowL: number;
	elbowR: number;
	/** Off the ground, in a run's flight. */
	lift: number;
	sway: number;
}

/**
 * The thing that lives on the islands: a tall, thin, dark creature with arms to its ankles and two pale eyes. It
 * stands 0.2, half as tall again as a settler, and faces +z; turn `group.rotation.y` to `atan2(dx, dz)` to face it
 * along a heading, and move `group.position` yourself. `pose` only works its joints.
 *
 * Pass the scene's own material (`scene.shader(STILL, FRAGMENT)`) to light it with everything else; without one it
 * wears a plain material of its own, whose `light(night)` dims it and brightens the eyes.
 */
export function createLurker(material?: THREE.Material) {
	const own = material
		? null
		: new THREE.ShaderMaterial({
				uniforms: { uSun: { value: new THREE.Vector3(0.4, 0.8, 0.45).normalize() }, uNight: { value: 0 } },
				vertexShader: LURKER_VERTEX,
				fragmentShader: LURKER_FRAGMENT,
			});
	const skin = material ?? (own as THREE.Material);
	const part = (parts: Part[]) => {
		const mesh = new THREE.Mesh(mergeGeometries(parts), skin);
		mesh.frustumCulled = false;
		return mesh;
	};
	const joint = (parent: THREE.Object3D, x: number, y: number, z: number, ...meshes: THREE.Object3D[]) => {
		const node = new THREE.Group();
		node.position.set(x, y, z);
		if (meshes.length) node.add(...meshes);
		parent.add(node);
		return node;
	};
	const paling = (from: number, to: number) => (_x: number, y: number): Rgb => mix(HIDE, PALE, smooth(from, to, -y));

	const group = new THREE.Group();
	// Everything hangs from the hips, which ride up and down on the legs.
	const hips = joint(group, 0, 0, 0);
	// The body: a narrow pear, heavy at the shoulders, with a ragged crest of moss down its back. Drawn about the hips.
	const spine = joint(
		hips,
		0,
		0,
		0,
		part([
			tinted(
				spun(
					[
						[0, -0.01],
						[0.017, -0.005],
						[0.02, 0.012],
						[0.026, 0.034],
						[0.031, 0.05],
						[0.026, 0.064],
						[0.012, 0.073],
						[0, 0.075],
					],
					8,
				).scale(1, 1, 0.8),
				(_x, y, z) => (z > 0.008 && y < 0.05 ? HIDE2 : HIDE),
			),
			...[0.07, 0.054, 0.036, 0.018].map((y, n) => p(cone(0.008, 0.03 - n * 0.003, 0, 0, 0, 4).rotateX(-0.9).translate(0, y + 0.006, -0.02 - (n === 1 ? 0.004 : 0)), MOSS)),
			// Shoulder knobs, where the arms hang.
			...[-1, 1].map((side) => p(blob(0.012, side * 0.031, 0.054, 0.002, [1, 1, 1], 6, 4), HIDE)),
		]),
	);
	// The head: low between the shoulders and thrust forward, no neck to speak of. Drawn about where it joins the body.
	const head = joint(
		spine,
		0,
		0.06,
		0.014,
		part([
			p(blob(0.025, 0, 0.014, 0.012, [1.08, 0.92, 0.96], 8, 6), HIDE),
			// A blunt muzzle with no mouth to it.
			p(blob(0.012, 0, 0.004, 0.032, [1.2, 0.8, 1], 6, 4), HIDE2),
			// Long ears that hang like leaves.
			...[-1, 1].map((side) =>
				p(
					faces(
						[
							[side * 0.02, 0.03, 0.004],
							[side * 0.022, 0.016, 0.008],
							[side * 0.022, 0.02, -0.006],
							[side * 0.052, -0.006, -0.012],
						],
						[
							[0, 1, 3],
							[0, 3, 2],
							[1, 2, 3],
							[0, 2, 1],
						],
						[side * 0.03, 0.015, 0],
					),
					MOSS,
				),
			),
		]),
	);
	// The eyes are their own part, so it can blink.
	const eyes = part([-1, 1].map((side) => p(new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 8).rotateX(Math.PI / 2).translate(side * 0.0125, 0, 0), GAZE)));
	eyes.position.set(0, 0.019, 0.0335);
	head.add(eyes);

	// An arm, drawn hanging from its shoulder; the forearm hangs from the elbow and ends in three long fingers.
	const arm = (side: number) => {
		const shoulder = joint(
			spine,
			side * 0.035,
			0.054,
			0.002,
			part([p(taper(0.0075, 0.0055, ARM.upper, 0, -ARM.upper / 2, 0, 5), HIDE), p(blob(0.0065, 0, -ARM.upper, 0, [1, 1, 1], 5, 3), HIDE)]),
		);
		const elbow = joint(
			shoulder,
			0,
			-ARM.upper,
			0,
			part([
				tinted(taper(0.0055, 0.0042, ARM.fore, 0, -ARM.fore / 2, 0, 5), paling(0.02, 0.07)),
				...[-1, 0, 1].map((n) => p(beam([n * 0.003, -ARM.fore + 0.002, 0], [n * 0.009, -ARM.fore - 0.022 - (n ? 0 : 0.004), 0.004], 0.0035), PALE)),
			]),
		);
		return { shoulder, elbow };
	};
	// A leg, drawn hanging from the hip; the shin from the knee; a long flat foot from the ankle.
	const leg = (side: number) => {
		const hip = joint(
			hips,
			side * 0.014,
			0,
			0,
			part([p(taper(0.0085, 0.0062, LEG.thigh, 0, -LEG.thigh / 2, 0, 5), HIDE), p(blob(0.0075, 0, -LEG.thigh, 0, [1, 1, 1], 5, 3), HIDE)]),
		);
		const knee = joint(hip, 0, -LEG.thigh, 0, part([tinted(taper(0.006, 0.0045, LEG.shin, 0, -LEG.shin / 2, 0, 5), paling(0.03, 0.07))]));
		const ankle = joint(
			knee,
			0,
			-LEG.shin,
			0,
			part([p(box(0.013, LEG.foot, 0.022, 0, -LEG.foot / 2, 0.006), PALE), ...[-1, 0, 1].map((n) => p(beam([n * 0.003, -LEG.foot / 2, 0.014], [n * 0.008, -LEG.foot / 2, 0.034 + (n ? 0 : 0.004)], 0.004), PALE))]),
		);
		return { hip, knee, ankle };
	};
	const [armL, armR, legL, legR] = [arm(1), arm(-1), leg(1), leg(-1)];
	group.visible = false;

	const rest: Stance = { lean: 0.2, roll: 0, twist: 0, nod: 0, turn: 0, tilt: 0, thighL: 0.1, thighR: 0.1, kneeL: 0.2, kneeR: 0.2, armL: 0, armR: 0, outL: 0.1, outR: 0.1, elbowL: 0.12, elbowR: 0.12, lift: 0, sway: 0 };
	const now: Stance = { ...rest };
	let [before, stride, fresh] = [0, 0, true];

	/** Where each state wants the joints, at a point in its stride. */
	const want = (state: LurkerState, time: number, speed: number): Stance => {
		const s = Math.sin(stride);
		const c = Math.cos(stride);
		if (state === "stalking") {
			// Low and slow: knees deep, body tipped forward, arms reaching ahead, the head held level on its target.
			const up = (v: number) => Math.max(0, v);
			return {
				...rest,
				lean: 1.0 + 0.04 * s,
				roll: 0.06 * s,
				nod: -0.75,
				tilt: 0.1 * Math.sin(time * 0.6),
				thighL: 0.85 + 0.38 * s,
				thighR: 0.85 - 0.38 * s,
				kneeL: 1.5 + 0.5 * up(c),
				kneeR: 1.5 + 0.5 * up(-c),
				armL: 0.55 - 0.4 * s,
				armR: 0.55 + 0.4 * s,
				outL: 0.3,
				outR: 0.3,
				elbowL: 0.5 + 0.3 * up(c),
				elbowR: 0.5 + 0.3 * up(-c),
			};
		}
		if (state === "chasing" || state === "fleeing") {
			// A lope: long strides, a moment in the air, arms swinging from the shoulder against the legs.
			const up = (v: number) => Math.max(0, v);
			const reach = 0.75 + 0.2 * Math.min(1, speed);
			const run: Stance = {
				...rest,
				lean: 0.55,
				roll: 0.07 * s,
				twist: 0.14 * s,
				nod: -0.4,
				thighL: 0.3 + reach * s,
				thighR: 0.3 - reach * s,
				kneeL: 0.35 + 1.35 * up(c),
				kneeR: 0.35 + 1.35 * up(-c),
				armL: 0.15 - 0.95 * s,
				armR: 0.15 + 0.95 * s,
				outL: 0.22,
				outR: 0.22,
				elbowL: 0.55 + 0.5 * up(-s),
				elbowR: 0.55 + 0.5 * up(s),
				lift: 0.012 * Math.abs(c),
			};
			if (state === "chasing") return run;
			// Driven off: it runs hunched and small, arms drawn up, and looks back over its shoulder at what turned it.
			const glance = smooth(0.1, 0.5, Math.sin(time * 1.3)) * 2.0;
			return { ...run, lean: 0.85, nod: -0.5, turn: glance, twist: 0.14 * s + glance * 0.22, tilt: -0.2, armL: 0.7 - 0.3 * s, armR: 0.7 + 0.3 * s, elbowL: 1.9, elbowR: 1.9, outL: 0.35, outR: 0.35 };
		}
		// Watching: stood at its full height, hardly moving. It shifts its weight, and its head tips slowly to one side.
		const shift = Math.sin(time * 0.5);
		const cock = smooth(-0.2, 0.8, Math.sin(time * 0.37)) - 0.4;
		return {
			...rest,
			lean: 0.2 + 0.03 * Math.sin(time * 0.8),
			roll: 0.05 * shift,
			sway: 0.004 * shift,
			nod: 0.05,
			tilt: 0.42 * cock,
			turn: 0.12 * Math.sin(time * 0.23),
			thighL: 0.08 + 0.04 * shift,
			thighR: 0.08 - 0.04 * shift,
			kneeL: 0.16 + 0.08 * shift,
			kneeR: 0.16 - 0.08 * shift,
			armL: -0.04 + 0.03 * Math.sin(time * 0.9),
			armR: -0.04 + 0.03 * Math.sin(time * 0.9 + 1.4),
			elbowL: 0.1 + 0.05 * Math.sin(time * 1.1),
			elbowR: 0.1 + 0.05 * Math.sin(time * 1.1 + 2),
		};
	};

	const KEYS = Object.keys(rest) as (keyof Stance)[];
	return {
		group,
		/** Standing height, crest and all. */
		height: 0.2,
		/** Its own material's light: 0 day to 1 night. Does nothing when it was given the scene's material. */
		light(night: number, sun?: THREE.Vector3) {
			if (!own) return;
			(own.uniforms.uNight as THREE.IUniform<number>).value = night;
			if (sun) (own.uniforms.uSun as THREE.IUniform<THREE.Vector3>).value.copy(sun).normalize();
		},
		/**
		 * Works the joints for a moment of a state. `speed` is how fast it is moving over the ground, in world units a
		 * second: the legs keep time with it. Hidden, it is not drawn at all.
		 */
		pose(time: number, state: LurkerState, speed: number) {
			group.visible = state !== "hidden";
			if (state === "hidden") {
				fresh = true;
				return;
			}
			const dt = Math.min(Math.max(time - before, 0), 0.1);
			before = time;
			// A stride covers about 0.3 running and 0.12 creeping; a creature stalking on the spot still shifts from foot to foot.
			const pace = state === "stalking" ? Math.min(Math.max(speed / 0.12, 0.45), 1.6) : state === "watching" ? 0 : Math.min(Math.max(speed / 0.3, 1.1), 3.2);
			stride += dt * pace * Math.PI * 2;
			const goal = want(state, time, speed);
			// Joints ease toward where the state wants them, so one state runs into the next.
			const ease = fresh ? 1 : 1 - Math.exp(-(state === "watching" ? 5 : 14) * dt);
			fresh = false;
			for (const key of KEYS) now[key] += (goal[key] - now[key]) * ease;

			// Legs first: the hips ride at whatever height keeps the lower foot on the ground.
			let reach = 0;
			for (const [limb, thigh, knee] of [
				[legL, now.thighL, now.kneeL],
				[legR, now.thighR, now.kneeR],
			] as const) {
				limb.hip.rotation.x = -thigh;
				limb.knee.rotation.x = knee;
				// A planted foot lies flat; one swinging through hangs by its toes.
				limb.ankle.rotation.x = (thigh - knee) * (knee > 1.2 && state !== "stalking" ? 0.5 : 1);
				reach = Math.max(reach, LEG.thigh * Math.cos(thigh) + LEG.shin * Math.cos(thigh - knee));
			}
			hips.position.set(now.sway, reach + LEG.foot + now.lift, 0);
			spine.rotation.set(now.lean, now.twist, now.roll);
			head.rotation.set(now.nod, now.turn, now.tilt);
			for (const [limb, forward, out, bend, side] of [
				[armL, now.armL, now.outL, now.elbowL, 1],
				[armR, now.armR, now.outR, now.elbowR, -1],
			] as const) {
				// Arms hang plumb whatever the body's lean, then swing from there.
				limb.shoulder.rotation.set(-now.lean - forward, 0, side * out);
				limb.elbow.rotation.x = -bend;
			}
			// A slow blink now and then; none while it is hunting.
			const blink = state === "watching" || state === "fleeing" ? smooth(0.985, 1, Math.sin(time * 1.9 + 0.7 * Math.sin(time * 0.31))) : 0;
			eyes.scale.y = 1 - 0.92 * blink;
		},
	};
}
