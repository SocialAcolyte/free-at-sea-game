/**
 * The hovercraft: a small sport and rescue craft for one, and the Saunders-Roe SR.N6 hover ferry. Each rides on its
 * cushion inside a black rubber skirt, over the water and up the beach alike, so its origin is the skirt's bottom on
 * the ground under its middle. Both are drawn in metres; `scale` brings them to the world (12 m a unit).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CraftModel, Helm } from "./craft";
import { beam, blob, box, cut, LAMP, painted, post, type Rgb, ring, tube, turned, WINDOW, type Xyz } from "./shapes";

const p = painted;
const YELLOW: Rgb = [0.98, 0.76, 0.06];
const ORANGE: Rgb = [0.98, 0.4, 0.05];
const BLACK: Rgb = [0.06, 0.06, 0.07];
const RUBBER: readonly Rgb[] = [
	[0.09, 0.09, 0.1],
	[0.16, 0.16, 0.17],
];
const FINGERS: readonly Rgb[] = [
	[0.07, 0.07, 0.08],
	[0.13, 0.13, 0.14],
];
const GREY: Rgb = [0.3, 0.32, 0.35];
const PALE: Rgb = [0.8, 0.82, 0.85];
const WHITE: Rgb = [0.94, 0.94, 0.92];
const RED: Rgb = [0.74, 0.1, 0.09];
const NAVY: Rgb = [0.08, 0.13, 0.3];
const GOLD: Rgb = [0.9, 0.7, 0.22];
const CHROME: Rgb = [0.78, 0.8, 0.83];
const GLASS: Rgb = [0.1, 0.16, 0.22];
/** A white or amber light glows (a red channel over 1.2); so does a red one, and a green one cannot, so it is just bright. */
const AMBER: Rgb = [1.6, 0.85, 0.15];
const PORT: Rgb = [1.6, 0.18, 0.14];
const STARBOARD: Rgb = [0.1, 0.9, 0.35];

type Plan = readonly (readonly [number, number])[];

/**
 * A rounded oblong seen from above, [x, z] round it in `n` points evenly spaced from the middle of the bow: `halfL`
 * fore and aft of the middle, `halfW` either side, its bow corners rounded to `bow` and its stern corners to `stern`.
 */
const oblong = (halfL: number, halfW: number, bow: number, stern: number, n: number): [number, number][] => {
	const dense: [number, number][] = [[halfL, 0]];
	const arc = (cx: number, cz: number, r: number, from: number) => {
		for (let k = 0; k <= 12; k++) dense.push([cx + r * Math.cos(from + (k / 12) * (Math.PI / 2)), cz + r * Math.sin(from + (k / 12) * (Math.PI / 2))]);
	};
	arc(halfL - bow, halfW - bow, bow, 0);
	arc(-halfL + stern, halfW - stern, stern, Math.PI / 2);
	arc(-halfL + stern, -halfW + stern, stern, Math.PI);
	arc(halfL - bow, -halfW + bow, bow, Math.PI * 1.5);
	const along = [0];
	for (let i = 1; i <= dense.length; i++) {
		const [a, b] = [dense[i - 1] as [number, number], dense[i % dense.length] as [number, number]];
		along.push((along[i - 1] as number) + Math.hypot(b[0] - a[0], b[1] - a[1]));
	}
	const total = along[dense.length] as number;
	const out: [number, number][] = [];
	let i = 0;
	for (let k = 0; k < n; k++) {
		const s = (k / n) * total;
		while ((along[i + 1] as number) < s) i++;
		const [a, b] = [dense[i] as [number, number], dense[(i + 1) % dense.length] as [number, number]];
		const span = (along[i + 1] as number) - (along[i] as number);
		const t = span > 0 ? (s - (along[i] as number)) / span : 0;
		out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
	}
	return out;
};
const shifted = (plan: Plan, dx: number) => plan.map(([x, z]) => [x + dx, z] as [number, number]);
/** The part of a plan on the side of a line where `side` is not above zero (a straight cut across a round outline). */
const clipped = (plan: Plan, side: (x: number, z: number) => number) => {
	const out: [number, number][] = [];
	plan.forEach((a, i) => {
		const b = plan[(i + 1) % plan.length] as readonly [number, number];
		const [fa, fb] = [side(a[0], a[1]), side(b[0], b[1])];
		if (fa <= 0) out.push([a[0], a[1]]);
		if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) out.push([a[0] + ((b[0] - a[0]) * fa) / (fa - fb), a[1] + ((b[1] - a[1]) * fa) / (fa - fb)]);
	});
	// A cut through a corner of the outline would give that corner twice.
	return out.filter(([x, z], i) => {
		const [px, pz] = out[(i + out.length - 1) % out.length] as [number, number];
		return Math.hypot(x - px, z - pz) > 1e-6;
	});
};
/** Each point's way out of the plan, square to the outline there. */
const outward = (plan: Plan) => {
	const [cx, cz] = plan.reduce(([x, z], [px, pz]) => [x + px / plan.length, z + pz / plan.length], [0, 0]);
	const edge = plan.map(([ax, az], i) => {
		const [bx, bz] = plan[(i + 1) % plan.length] as readonly [number, number];
		const [nx, nz] = [bz - az, -(bx - ax)];
		const flip = nx * ((ax + bx) / 2 - cx) + nz * ((az + bz) / 2 - cz) < 0 ? -1 : 1;
		const long = Math.hypot(nx, nz) || 1;
		return [(flip * nx) / long, (flip * nz) / long] as const;
	});
	return plan.map((_, i) => {
		const [a, b] = [edge[(i + plan.length - 1) % plan.length] as readonly [number, number], edge[i] as readonly [number, number]];
		const long = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
		return [(a[0] + b[0]) / long, (a[1] + b[1]) / long] as const;
	});
};

/** Triangles gathered into a geometry, each wound to face the way it is told (`hint`), so it shows from that side. */
const sheet = () => {
	const at: number[] = [];
	return {
		add(a: Xyz, b: Xyz, c: Xyz, hint: Xyz) {
			const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const];
			const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
			const order = n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0 ? [a, c, b] : [a, b, c];
			for (const corner of order) at.push(...corner);
		},
		get count() {
			return at.length / 9;
		},
		geometry() {
			const g = new THREE.BufferGeometry();
			g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
			g.computeVertexNormals();
			return g;
		},
	};
};

/**
 * A section swept round a plan: at each point of the outline the section's [out, y] points stand out from it, square
 * to the outline. Each length of it between two points is painted in turn from `paints` (a skirt's segments), and with
 * `fill` under 1 only that much of each length is drawn, closed at its ends (a skirt's fingers, with a gap between).
 * `inside` is a point within the section, [out, y]: every face is turned away from it. `keep` picks which lengths are drawn.
 */
const sweep = (plan: Plan, section: Plan, inside: readonly [number, number], paints: readonly Rgb[], fill = 1, keep?: (x: number, z: number) => boolean) => {
	const normal = outward(plan);
	const sheets = paints.map(() => sheet());
	const station = (i: number, t: number) => {
		const [a, b] = [plan[i] as readonly [number, number], plan[(i + 1) % plan.length] as readonly [number, number]];
		const [na, nb] = [normal[i] as readonly [number, number], normal[(i + 1) % plan.length] as readonly [number, number]];
		const [nx, nz] = [na[0] + (nb[0] - na[0]) * t, na[1] + (nb[1] - na[1]) * t];
		const long = Math.hypot(nx, nz) || 1;
		return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, nx: nx / long, nz: nz / long };
	};
	const point = (s: ReturnType<typeof station>, [o, y]: readonly [number, number]): Xyz => [s.x + s.nx * o, y, s.z + s.nz * o];
	const away = (a: Xyz, b: Xyz, c: Xyz, from: Xyz): Xyz => [(a[0] + b[0] + c[0]) / 3 - from[0], (a[1] + b[1] + c[1]) / 3 - from[1], (a[2] + b[2] + c[2]) / 3 - from[2]];
	for (let i = 0; i < plan.length; i++) {
		const mid = station(i, 0.5);
		if (keep && !keep(mid.x, mid.z)) continue;
		const out = sheets[i % sheets.length] as ReturnType<typeof sheet>;
		const centre = point(mid, inside);
		const [r0, r1] = [section.map((q) => point(station(i, 0.5 - fill / 2), q)), section.map((q) => point(station(i, 0.5 + fill / 2), q))];
		for (let k = 0; k < section.length - 1; k++) {
			const [a, b, c, d] = [r0[k] as Xyz, r0[k + 1] as Xyz, r1[k + 1] as Xyz, r1[k] as Xyz];
			out.add(a, b, c, away(a, b, c, centre));
			out.add(a, c, d, away(a, c, d, centre));
		}
		if (fill < 1) {
			for (const end of [r0, r1]) {
				for (let k = 1; k < end.length - 1; k++) {
					const [a, b, c] = [end[0] as Xyz, end[k] as Xyz, end[k + 1] as Xyz];
					out.add(a, b, c, away(a, b, c, centre));
				}
			}
		}
	}
	return sheets.flatMap((s, n) => (s.count ? [p(s.geometry(), paints[n] as Rgb)] : []));
};
/** A side standing round a plan from `y0` to `y1`, `out` proud of it: a hull's side, a stripe, a band of glass. */
const wall = (plan: Plan, y0: number, y1: number, paint: Rgb, out = 0, keep?: (x: number, z: number) => boolean) =>
	sweep(
		plan,
		[
			[out, y1],
			[out, y0],
		],
		[out - 1, (y0 + y1) / 2],
		[paint],
		1,
		keep,
	);
/** A flat top over a plan (which must be convex) at `y`, facing up. */
const lid = (plan: Plan, y: number, paint: Rgb) => {
	const s = sheet();
	const [first] = plan;
	if (!first) return [];
	for (let k = 1; k < plan.length - 1; k++) {
		const [b, c] = [plan[k] as readonly [number, number], plan[k + 1] as readonly [number, number]];
		s.add([first[0], y, first[1]], [b[0], y, b[1]], [c[0], y, c[1]], [0, 1, 0]);
	}
	return [p(s.geometry(), paint)];
};

/** The segments of each figure of a race number: a top, b and c down the right, d the foot, e and f down the left, g the middle. */
const FIGURES: Record<string, string> = { "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcfgd" };
/** A race number painted in block figures `h` tall, its middle at [x, y], standing on a side that faces `side` (1 starboard, −1 port) at z. */
const number = (text: string, x: number, y: number, z: number, h: number, side: number, paint: Rgb) => {
	const [w, t] = [h * 0.52, h * 0.15];
	const bar: Record<string, readonly [number, number, number, number]> = {
		a: [0, h / 2 - t / 2, w, t],
		d: [0, -h / 2 + t / 2, w, t],
		g: [0, 0, w, t],
		b: [w / 2 - t / 2, h / 4, t, h / 2],
		c: [w / 2 - t / 2, -h / 4, t, h / 2],
		e: [-w / 2 + t / 2, -h / 4, t, h / 2],
		f: [-w / 2 + t / 2, h / 4, t, h / 2],
	};
	// Read from outside, the side's right hand is toward the bow on the starboard side and toward the stern on the port.
	return [...text].flatMap((figure, n) => {
		const along = (n - (text.length - 1) / 2) * w * 1.35;
		return [...(FIGURES[figure] ?? "")].map((s) => {
			const [dx, dy, sx, sy] = bar[s] as readonly [number, number, number, number];
			return p(box(sx, sy, 0.01, x + side * (along + dx), y + dy, z), paint);
		});
	});
};

// ---------------------------------------------------------------------------------------------------------------
// The sport and rescue hovercraft.
// ---------------------------------------------------------------------------------------------------------------

/** Its GRP hull seen from above, a little longer than four metres and 1.9 m across, with a round bow. */
const HOVER_HULL = oblong(2.06, 0.95, 0.8, 0.3, 36);
/** How far its bag skirt stands out from the hull's edge, and how high it is where it meets the hull. */
const HOVER_BULGE = 0.2;
/** The thrust duct: its middle (fore and aft, and up), its radius inside and out, and its depth. */
const DUCT = { x: -1.45, y: 1.36, inner: 0.56, outer: 0.63, deep: 0.5 } as const;
const HOVER_DECK = 0.72;
const HOVER_SEAT = { x: -0.5, y: 1.14 } as const;

/**
 * A small sport and rescue hovercraft, about a Universal Hovercraft UH-12T's size: 4.5 m long and 2.3 m across on its
 * skirt, and 2 m to the top of its thrust duct. A flat GRP hull in signal yellow with a black and an orange stripe
 * round it sits on a black bag skirt in segments of two shades. In the open cockpit the driver sits astride a saddle
 * between two side coamings with grab rails, the bars before them (see `CONTROLS`) and a low screen, and in front of
 * that the lift fan's round intake grille on the bow's hump, with a cargo tray on the bow for rescue gear. Behind the
 * driver the engine cowl drives the big thrust fan in its round duct, 1.25 m across, with a guard over its mouth, a
 * race number board each side and a light bar on top; three rudder vanes stand behind it in a frame. Headlamps on the
 * bow, red and green side lights on the coamings. The fan is its own piece and turns (see `fan`).
 */
const hover = () =>
	mergeGeometries([
		// The skirt: a bag round the hull, bulging out, in segments of two blacks.
		...sweep(
			HOVER_HULL,
			[
				[-0.04, 0.5],
				[0.12, 0.47],
				[HOVER_BULGE, 0.3],
				[0.15, 0.1],
				[0.03, 0],
				[-0.1, 0],
			],
			[0, 0.25],
			RUBBER,
		),
		// The hull's sides, yellow, a black stripe and an orange one round it, and the deck.
		...wall(HOVER_HULL, 0.42, 0.6, YELLOW),
		...wall(HOVER_HULL, 0.6, 0.64, BLACK, 0.012),
		...wall(HOVER_HULL, 0.64, 0.675, ORANGE, 0.012),
		...wall(HOVER_HULL, 0.675, HOVER_DECK, YELLOW),
		...lid(HOVER_HULL, HOVER_DECK, YELLOW),
		// The bow's hump over the lift fan, its round intake with a grille across, and a cargo tray on the bow.
		p(blob(0.5, 1.15, HOVER_DECK, 0, [1.8, 0.55, 1.5], 10, 5), YELLOW),
		p(post(0.24, 0.12, 0.7, 0.97, 0, 12), BLACK),
		p(
			ring(0.24, 0.02, 0, 0, 0, 12)
				.rotateX(Math.PI / 2)
				.translate(0.7, 1.03, 0),
			ORANGE,
		),
		p(post(0.215, 0.012, 0.7, 1.028, 0, 12), GREY),
		...[-0.14, -0.07, 0, 0.07, 0.14].map((dx) => p(box(0.014, 0.014, 2 * Math.sqrt(0.215 ** 2 - dx ** 2), 0.7 + dx, 1.04, 0), CHROME)),
		p(box(0.4, 0.014, 0.014, 0.7, 1.045, 0), CHROME),
		p(box(0.6, 0.035, 0.6, 1.55, 0.98, 0), GREY),
		...[-1, 1].flatMap((side) => [
			p(box(0.5, 0.06, 0.03, 1.6, 0.94, side * 0.22), GREY),
			p(beam([1.27, 1.0, side * 0.29], [1.83, 1.0, side * 0.29], 0.025), CHROME),
			...[1.27, 1.83].map((x) => p(box(0.025, 0.08, 0.025, x, 1.04, side * 0.29), CHROME)),
			p(beam([1.83, 1.08, side * 0.29], [1.27, 1.08, side * 0.29], 0.025), CHROME),
		]),
		...[1.27, 1.83].map((x) => p(beam([x, 1.08, -0.29], [x, 1.08, 0.29], 0.025), CHROME)),
		// Headlamps on the bow.
		...[-1, 1].map((side) => p(blob(0.05, 2.04, 0.66, side * 0.3, [0.6, 1, 1.2], 6, 3), LAMP)),
		// The dash pod the bars stand in, and a low screen raked back over it.
		p(box(0.16, 0.14, 0.34, 0.32, 0.88, 0), BLACK),
		p(new THREE.BoxGeometry(0.01, 0.2, 0.46).rotateZ(0.6).translate(0.42, 1.0, 0), GLASS),
		p(new THREE.BoxGeometry(0.02, 0.012, 0.48).rotateZ(0.6).translate(0.36, 1.08, 0), BLACK),
		// The cockpit: non-slip pads in the footwells, the coamings either side under a black cap with a grab rail, the
		// side lights at their fore ends, and the saddle, black with an orange panel and a hump behind the driver.
		...[-1, 1].flatMap((side) => [
			p(box(1.2, 0.012, 0.3, -0.35, HOVER_DECK + 0.006, side * 0.55), GREY),
			p(box(1.9, 0.2, 0.16, -0.05, 0.82, side * 0.86), YELLOW),
			p(box(1.92, 0.03, 0.18, -0.05, 0.935, side * 0.86), BLACK),
			p(beam([-0.85, 1.02, side * 0.86], [0.75, 1.02, side * 0.86], 0.025), CHROME),
			...[-0.85, 0, 0.75].map((x) => p(box(0.025, 0.07, 0.025, x, 0.985, side * 0.86), CHROME)),
			p(blob(0.035, 0.9, 0.97, side * 0.86, [1, 1, 1], 6, 3), side < 0 ? PORT : STARBOARD),
		]),
		p(box(0.75, 0.36, 0.34, HOVER_SEAT.x + 0.02, 0.9, 0), BLACK),
		p(box(0.7, 0.06, 0.32, HOVER_SEAT.x + 0.02, HOVER_SEAT.y - 0.03, 0), [0.16, 0.16, 0.17]),
		p(box(0.6, 0.012, 0.1, HOVER_SEAT.x + 0.04, HOVER_SEAT.y + 0.006, 0), ORANGE),
		p(box(0.14, 0.14, 0.32, HOVER_SEAT.x - 0.38, HOVER_SEAT.y + 0.06, 0), BLACK),
		// The engine cowl behind the saddle, louvred, its exhaust, and the belt housing up to the fan's shaft.
		p(box(0.32, 0.5, 0.7, -1.1, 0.97, 0), YELLOW),
		...[-1, 1].flatMap((side) => [0, 1, 2].map((n) => p(box(0.22, 0.03, 0.012, -1.1, 1.02 + n * 0.06, side * 0.352), BLACK))),
		p(tube([-0.98, 1.1, 0.35], [-1.06, 0.92, 0.62], 0.035), CHROME),
		p(box(0.25, 0.3, 0.12, -1.25, 1.27, 0), BLACK),
		p(
			post(0.04, 0.2, 0, 0, 0, 6)
				.rotateZ(Math.PI / 2)
				.translate(-1.33, DUCT.y, 0),
			CHROME,
		),
		// The thrust duct: yellow without, dark within, on struts to the deck and stays aft; a guard over its mouth.
		duct(),
		...[-1, 1].flatMap((side) => [p(beam([DUCT.x, DUCT.y, side * (DUCT.outer - 0.01)], [DUCT.x, HOVER_DECK, side * 0.85], 0.05), BLACK), p(beam([DUCT.x - 0.2, DUCT.y - 0.45, side * 0.4], [-1.95, HOVER_DECK, side * 0.55], 0.04), BLACK)]),
		...[-0.2, 0.2].flatMap((d) => [
			p(box(0.02, 2 * Math.sqrt(DUCT.inner ** 2 - d ** 2), 0.02, DUCT.x + DUCT.deep / 2 + 0.02, DUCT.y, d), CHROME),
			p(box(0.02, 0.02, 2 * Math.sqrt(DUCT.inner ** 2 - d ** 2), DUCT.x + DUCT.deep / 2 + 0.02, DUCT.y + d, 0), CHROME),
		]),
		// A number board each side of the duct, and the light bar on its crown.
		...[-1, 1].flatMap((side) => [p(box(0.44, 0.44, 0.012, DUCT.x, DUCT.y, side * 0.645), ORANGE), p(box(0.38, 0.38, 0.014, DUCT.x, DUCT.y, side * 0.648), WHITE), ...number("27", DUCT.x, DUCT.y, side * 0.656, 0.28, side, BLACK)]),
		p(box(0.14, 0.06, 0.7, DUCT.x, DUCT.y + DUCT.outer + 0.03, 0), BLACK),
		...[-0.24, -0.08, 0.08, 0.24].map((z, n) => p(blob(0.045, DUCT.x + 0.07, DUCT.y + DUCT.outer + 0.04, z, [0.7, 0.8, 1.5], 6, 3), n % 3 ? LAMP : AMBER)),
		// Three rudder vanes behind the duct, black with orange trailing edges, in a frame tied to the duct, and the stern light.
		...[-0.33, 0, 0.33].flatMap((z) => {
			const h = 2 * Math.sqrt(DUCT.inner ** 2 - z ** 2) - 0.04;
			return [p(box(0.34, h, 0.03, -2.0, DUCT.y, z), BLACK), p(box(0.05, h, 0.036, -2.15, DUCT.y, z), ORANGE)];
		}),
		...[DUCT.y + 0.5, DUCT.y - 0.5].flatMap((y) => [p(beam([-2.0, y, -0.35], [-2.0, y, 0.35], 0.04), BLACK), ...[-0.33, 0.33].map((z) => p(beam([DUCT.x - DUCT.deep / 2 + 0.02, y, z], [-1.84, y, z], 0.035), BLACK))]),
		p(blob(0.04, -2.0, DUCT.y + 0.55, 0, [1, 1, 1], 6, 3), LAMP),
	]);
/** The thrust duct: a deep ring about the fan, its lips rounded, painted dark inside. */
const duct = () => {
	const [x0, x1] = [-DUCT.deep / 2, DUCT.deep / 2];
	const ringOf = turned(
		[
			[x0, DUCT.outer - 0.03],
			[x0 + 0.04, DUCT.outer],
			[x1 - 0.04, DUCT.outer],
			[x1, DUCT.outer - 0.03],
			[x1, DUCT.inner],
			[x0, DUCT.inner],
			[x0, DUCT.outer - 0.03],
		],
		1,
		1,
		16,
	);
	// The inside of the duct dark, the outside yellow: the paint is set again on the faces within.
	const at = ringOf.getAttribute("position");
	const g = painted(ringOf, YELLOW);
	const tint = g.getAttribute("aTint");
	for (let i = 0; i < at.count; i += 3) {
		const r = Math.max(...[0, 1, 2].map((k) => Math.hypot(at.getY(i + k), at.getZ(i + k))));
		if (r < DUCT.outer - 0.035) for (let k = 0; k < 3; k++) tint.setXYZ(i + k, ...GREY);
	}
	return g.translate(DUCT.x, DUCT.y, 0);
};
/** The thrust fan about its hub, turning about +x: six dark blades with orange tips, and an orange spinner. */
const fan = () =>
	mergeGeometries([
		...Array.from({ length: 6 }, (_, n) => [
			p(
				box(0.025, 0.42, 0.13, 0, 0.3, 0)
					.rotateY(0.45)
					.rotateX((n * Math.PI) / 3),
				[0.18, 0.18, 0.2],
			),
			p(
				box(0.028, 0.06, 0.134, 0, 0.48, 0)
					.rotateY(0.45)
					.rotateX((n * Math.PI) / 3),
				ORANGE,
			),
		]).flat(),
		p(blob(0.12, 0.04, 0, 0, [1.5, 1, 1], 8, 5), ORANGE),
	]);

// ---------------------------------------------------------------------------------------------------------------
// The SR.N6.
// ---------------------------------------------------------------------------------------------------------------

/** The SR.N6's buoyancy tank seen from above, 13.8 m by 6 m, round at the bow and squarer aft. */
const SRN6_HULL = oblong(6.9, 3.0, 2.4, 1.0, 44);
const SRN6_BULGE = 0.52;
const SRN6_DECK = 1.75;
/** The cabin, 9 m long and 4.4 m across, set a little forward; its roof, and where the raised control cabin begins. */
const CABIN = shifted(oblong(4.5, 2.2, 1.6, 0.5, 36), 0.3);
const CABIN_ROOF = 3.45;
const WHEELHOUSE_AFT = 2.6;
const WHEELHOUSE_HALF = 1.5;
const WHEELHOUSE_ROOF = 4.7;
const WHEELHOUSE = clipped(
	clipped(
		clipped(CABIN, (x) => WHEELHOUSE_AFT - x),
		(_x, z) => z - WHEELHOUSE_HALF,
	),
	(_x, z) => -WHEELHOUSE_HALF - z,
);
const PILOT = { x: 3.3, y: 3.45, feet: 3.0 } as const;
const PROP = { x: -6.6, y: 3.5 } as const;

/**
 * The Saunders-Roe SR.N6 "Winchester", the hover ferry that ran across the Solent from 1965: 14.8 m long and 7 m
 * across on her skirt, 4.8 m to the top of her propeller, and carrying up to 38 passengers. She is drawn at about
 * 0.85 of her size. A deep black skirt, a bag over a fringe of fingers, carries the buoyancy tank, red with a black
 * rubbing strake, and on it the long cabin: red below a navy and gold cheat line, white above, with a row of windows
 * down each side and the loading door aft on the starboard side. On the cabin roof forward stands the raised control
 * cabin with its wide band of windscreen, a searchlight and a radar scanner on top, and red and green side lights; aft
 * of it a slatted cargo rack runs most of the roof. Behind the cabin the engine house, with its lift fan's round
 * intake and two exhausts, carries a swept pylon up to the gearbox and the four-bladed propeller, 2.7 m across, and
 * the twin rudders stand behind it on booms, banded red, the stern light on the tie between them. Rails run along the
 * side decks. The propeller is its own piece and turns (see `propeller`), and so does the wheel (see `CONTROLS`).
 */
const srn6 = () =>
	mergeGeometries([
		// The skirt: the bag, and the fingers along its foot with a gap between each.
		...sweep(
			SRN6_HULL,
			[
				[-0.05, 1.32],
				[0.3, 1.28],
				[0.5, 1.1],
				[SRN6_BULGE, 0.85],
				[0.35, 0.75],
			],
			[0.1, 1.0],
			RUBBER,
		),
		...sweep(
			SRN6_HULL,
			[
				[SRN6_BULGE - 0.02, 0.86],
				[0.46, 0.4],
				[0.22, 0],
				[-0.12, 0],
			],
			[0.2, 0.3],
			FINGERS,
			0.82,
		),
		// The buoyancy tank, its rubbing strake, and the deck.
		...wall(SRN6_HULL, 1.25, 1.65, RED),
		...wall(SRN6_HULL, 1.65, SRN6_DECK, BLACK, 0.06),
		...lid(SRN6_HULL, SRN6_DECK, GREY),
		...[-1, 1].map((side) => p(blob(0.09, 6.88, 1.5, side * 0.8, [0.5, 1, 1], 6, 3), LAMP)),
		// Rails along the side decks.
		...[-1, 1].flatMap((side) => [p(beam([-4, 2.1, side * 2.85], [4, 2.1, side * 2.85], 0.06), CHROME), ...[-4, -2, 0, 2, 4].map((x) => p(box(0.06, 0.35, 0.06, x, SRN6_DECK + 0.175, side * 2.85), CHROME))]),
		// The cabin: red, the cheat line navy and gold, white above, and its roof aft of the control cabin and beside it.
		...wall(CABIN, SRN6_DECK, 2.25, RED),
		...wall(CABIN, 2.25, 2.38, NAVY, 0.02),
		...wall(CABIN, 2.38, 2.45, GOLD, 0.02),
		...wall(CABIN, 2.45, CABIN_ROOF, WHITE),
		...lid(
			clipped(CABIN, (x) => x - WHEELHOUSE_AFT),
			CABIN_ROOF,
			PALE,
		),
		...[-1, 1].flatMap((side) =>
			lid(
				clipped(
					clipped(CABIN, (x) => WHEELHOUSE_AFT - x),
					(_x, z) => WHEELHOUSE_HALF - side * z,
				),
				CABIN_ROOF,
				PALE,
			),
		),
		// The windows down each side; the loading door aft on the starboard side, with its window, handle and step.
		...[-1, 1].flatMap((side) => Array.from({ length: side < 0 ? 9 : 8 }, (_, n) => p(box(0.5, 0.48, 0.04, 2.5 - n * 0.7, 2.85, side * 2.2), WINDOW))),
		p(box(0.8, 1.4, 0.05, -3.35, 2.52, 2.2), NAVY),
		p(box(0.68, 1.28, 0.09, -3.35, 2.52, 2.2), PALE),
		p(box(0.3, 0.36, 0.1, -3.35, 2.85, 2.2), WINDOW),
		p(box(0.04, 0.16, 0.12, -3.6, 2.4, 2.2), CHROME),
		p(box(0.8, 0.08, 0.4, -3.35, SRN6_DECK + 0.04, 2.45), BLACK),
		// The control cabin: white, a band of windscreen round its front and sides, a navy brow, its roof; mullions in the
		// glass; the red and green side lights; a searchlight and the radar on top.
		...wall(WHEELHOUSE, CABIN_ROOF, 3.8, WHITE),
		...wall(WHEELHOUSE, 3.8, 4.55, WINDOW, 0.02, (x) => x > WHEELHOUSE_AFT + 0.1),
		...wall(WHEELHOUSE, 3.8, 4.55, WHITE, 0, (x) => x <= WHEELHOUSE_AFT + 0.1),
		...wall(WHEELHOUSE, 4.55, WHEELHOUSE_ROOF, NAVY, 0.03),
		...lid(WHEELHOUSE, WHEELHOUSE_ROOF, PALE),
		...WHEELHOUSE.filter(([x], n) => x > WHEELHOUSE_AFT + 0.3 && n % 2 === 0).map(([x, z]) => p(box(0.08, 0.75, 0.08, x, 4.175, z), NAVY)),
		...[-1, 1].map((side) => p(blob(0.08, 3.3, 4.62, side * (WHEELHOUSE_HALF + 0.08), [1, 1, 1], 6, 3), side < 0 ? PORT : STARBOARD)),
		p(box(0.25, 0.12, 0.25, 4.0, WHEELHOUSE_ROOF + 0.06, 0), BLACK),
		p(blob(0.1, 4.12, WHEELHOUSE_ROOF + 0.14, 0, [0.6, 1, 1], 6, 3), LAMP),
		p(post(0.05, 0.2, 3.0, WHEELHOUSE_ROOF + 0.1, 0, 6), BLACK),
		p(box(0.12, 0.08, 1.1, 3.0, WHEELHOUSE_ROOF + 0.24, 0), BLACK),
		// Within it: the pilot's platform, seat and console (the wheel turns on its own: see `CONTROLS`).
		p(box(1.8, 0.1, 2.8, 3.55, PILOT.feet - 0.05, 0), GREY),
		p(box(0.5, 0.12, 0.55, PILOT.x, PILOT.y - 0.06, 0), NAVY),
		p(box(0.1, 0.6, 0.55, PILOT.x - 0.27, PILOT.y + 0.3, 0), NAVY),
		p(box(0.4, 0.55, 2.0, 4.25, 3.55, 0), BLACK),
		...[-0.45, 0.45].map((z) => p(new THREE.BoxGeometry(0.02, 0.22, 0.34).rotateZ(0.4).translate(4.07, 3.86, z), WINDOW)),
		// The cargo rack on the roof: slats, and rails on stanchions round it.
		...Array.from({ length: 7 }, (_, n) => p(box(0.15, 0.05, 3.5, -3.4 + n * 0.9, CABIN_ROOF + 0.05, 0), GREY)),
		...[-1, 1].flatMap((side) => [p(box(5.8, 0.06, 0.06, -0.7, CABIN_ROOF + 0.35, side * 1.75), CHROME), ...[-3.6, -1.7, 0.2, 2.2].map((x) => p(box(0.06, 0.35, 0.06, x, CABIN_ROOF + 0.175, side * 1.75), CHROME))]),
		...[-3.6, 2.2].map((x) => p(box(0.06, 0.06, 3.5, x, CABIN_ROOF + 0.35, 0), CHROME)),
		// The engine house aft, louvred, with the lift fan's intake grille on top and an exhaust either side.
		p(box(2.1, 0.95, 3.0, -5.25, SRN6_DECK + 0.475, 0), PALE),
		p(box(2.12, 0.12, 3.02, -5.25, 2.6, 0), NAVY),
		...[-1, 1].flatMap((side) => [0, 1, 2, 3].map((n) => p(box(0.3, 0.05, 0.02, -5.8 + n * 0.4, 2.2, side * 1.51), GREY))),
		p(post(0.55, 0.06, -4.85, 2.73, 0, 12), BLACK),
		...[-0.3, 0, 0.3].map((dz) => p(box(2 * Math.sqrt(0.55 ** 2 - dz ** 2), 0.03, 0.04, -4.85, 2.77, dz), GREY)),
		...[-1, 1].map((side) => p(tube([-5.6, 2.6, side * 1.15], [-5.85, 3.05, side * 1.32], 0.14), BLACK)),
		// The pylon up to the gearbox the propeller turns on, and the anti-collision light on top.
		p(
			cut(
				[
					[-5.5, 2.7],
					[-5.75, 3.5],
					[-5.95, 3.95],
					[-6.35, 3.95],
					[-6.35, 2.7],
				],
				0.5,
			),
			WHITE,
		),
		p(box(0.42, 0.08, 0.52, -6.15, 3.97, 0), RED),
		p(blob(0.35, -6.0, PROP.y, 0, [1.4, 1, 1], 8, 5), WHITE),
		p(blob(0.08, -6.0, 4.06, 0, [1, 1, 1], 6, 3), PORT),
		// The twin rudders, white banded red, on booms from the engine house, tied across top and bottom; the stern light.
		...[-1, 1].flatMap((side) => [p(box(0.45, 2.4, 0.08, -7.15, PROP.y, side * 0.8), WHITE), ...[2.6, 3.5, 4.4].map((y) => p(box(0.46, 0.25, 0.09, -7.15, y, side * 0.8), RED)), p(beam([-6.3, 2.35, side * 0.8], [-6.95, 2.35, side * 0.8], 0.12), GREY)]),
		...[2.35, 4.65].map((y) => p(beam([-7.1, y, -0.8], [-7.1, y, 0.8], 0.1), GREY)),
		p(blob(0.08, -7.1, 4.76, 0, [1, 1, 1], 6, 3), LAMP),
	]);
/** The SR.N6's propeller about its hub, turning about +x: four dark blades with yellow tips, and a white spinner. */
const propeller = () =>
	mergeGeometries([
		...[0, 1, 2, 3].flatMap((n) => [
			p(
				box(0.07, 1.15, 0.34, 0, 0.75, 0)
					.rotateY(0.35)
					.rotateX((n * Math.PI) / 2),
				[0.16, 0.17, 0.19],
			),
			p(
				box(0.075, 0.18, 0.345, 0, 1.25, 0)
					.rotateY(0.35)
					.rotateX((n * Math.PI) / 2),
				YELLOW,
			),
		]),
		p(blob(0.3, -0.05, 0, 0, [1.4, 1, 1], 8, 5), WHITE),
	]);
/** A small wheel `r` across the rim, its axle along +z toward whoever steers: a black rim, three chrome spokes, a hub and its column. */
const smallWheel = (r: number) =>
	mergeGeometries([
		p(new THREE.TorusGeometry(r, r * 0.12, 4, 14), BLACK),
		p(new THREE.CylinderGeometry(r * 0.22, r * 0.22, r * 0.3, 8).rotateX(Math.PI / 2), CHROME),
		...[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((a) => p(new THREE.BoxGeometry(r * 0.14, r, r * 0.08).translate(0, -r / 2, 0).rotateZ(a), CHROME)),
		p(new THREE.CylinderGeometry(r * 0.12, r * 0.16, r * 2.2, 6).rotateX(Math.PI / 2).translate(0, 0, -r * 1.2), BLACK),
	]);

const WHEEL_R = 0.2;
const CONTROLS = {
	// The bars on their column, leaning back to the driver astride the saddle; they turn about it, as a jet ski's do.
	hover: {
		eye: [HOVER_SEAT.x + 0.04, HOVER_SEAT.y + 0.84, 0],
		look: 0.22,
		body: { at: [HOVER_SEAT.x, HOVER_SEAT.y, 0], seated: true, feet: HOVER_DECK + 0.012 },
		control: {
			make: () =>
				mergeGeometries([
					p(box(0.045, 0.72, 0.045, 0, 0.36, 0), BLACK),
					p(box(0.03, 0.03, 0.74, 0, 0.72, 0), BLACK),
					p(box(0.09, 0.04, 0.14, 0, 0.73, 0), ORANGE),
					...[-1, 1].flatMap((side) => [p(box(0.04, 0.04, 0.13, 0, 0.72, side * 0.31), ORANGE), p(box(0.08, 0.012, 0.04, 0.03, 0.745, side * 0.22), CHROME)]),
				]),
			at: [0.3, 0.85, 0],
			base: [0, 0, 0.405],
			axis: "y",
			swing: -0.45,
			right: { at: [0, 0.72, 0.31], along: [0, 0, -1] },
			left: { at: [0, 0.72, -0.31], along: [0, 0, 1] },
		},
	},
	// The pilot seated in the control cabin at a small wheel on its column out of the console, held at ten to two.
	srn6: {
		eye: [PILOT.x + 0.06, PILOT.y + 0.07 / (0.85 / 12), 0],
		look: 0.18,
		body: { at: [PILOT.x, PILOT.y, 0], seated: true, feet: PILOT.feet },
		control: {
			make: () => smallWheel(WHEEL_R),
			at: [3.82, 3.92, 0],
			base: [-0.5, -Math.PI / 2, 0],
			axis: "z",
			swing: -1.2,
			right: { at: [WHEEL_R * 0.866, WHEEL_R * 0.5, 0], along: [-0.5, 0.866, 0] },
			left: { at: [-WHEEL_R * 0.866, WHEEL_R * 0.5, 0], along: [0.5, 0.866, 0] },
		},
	},
} as const satisfies Record<"hover" | "srn6", Helm>;

/**
 * Each skirt's footprint on the ground, in world units: half its length and half its width, for running into things
 * and for the ring of spray it throws up.
 */
export const SKIRTS = {
	hover: { halfLength: (2.06 + HOVER_BULGE) / 12, halfWidth: (0.95 + HOVER_BULGE) / 12 },
	srn6: { halfLength: ((6.9 + SRN6_BULGE) * 0.85) / 12, halfWidth: ((3.0 + SRN6_BULGE) * 0.85) / 12 },
} as const;

/**
 * The hovercraft, drawn in metres: the sport and rescue craft at its true size, the SR.N6 at 0.85 of hers (a person is
 * 1.68 m in the one and stands as 2 m in the other). Each carries a slung crate on top, not under: on the small one's
 * bow tray, on the SR.N6's roof rack.
 */
export const HOVERCRAFT = {
	hover: {
		hull: hover,
		spinners: [{ make: fan, at: [DUCT.x, DUCT.y, 0] }],
		scale: 1 / 12,
		helm: CONTROLS.hover,
		sling: [1.55, 1.0, 0],
	},
	srn6: {
		hull: srn6,
		spinners: [{ make: propeller, at: [PROP.x, PROP.y, 0] }],
		scale: 0.85 / 12,
		helm: CONTROLS.srn6,
		sling: [-0.7, CABIN_ROOF + 0.08, 0],
	},
} satisfies Record<"hover" | "srn6", CraftModel>;
