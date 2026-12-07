/**
 * The telescope as plain numbers and words: how strong it is and how that is changed, how narrow the eye's own look
 * becomes through it, how a hand and the swell make what is seen drift, which of the things about is at the middle of
 * the eyepiece, and the line that names it. Nothing here draws: `gear.ts` models the draw tubes, `rig.ts` raises and
 * draws them out, the game narrows the camera and the page masks the view to the eyepiece's round.
 */
import { GUIDE, HABITATS } from "./fieldguide";
import { METRE, shown } from "./world";

export const TELESCOPE = {
	/** How many times larger: the least, the most, and what it is first held at. */
	least: 4,
	most: 16,
	start: 8,
	/** Seconds from the hip to the eye, drawn out on the way, and back. */
	raise: 0.35,
	/** How far off an animal at the surface is named and entered in the guide through it (400 m, against the bare eye's 25). */
	reach: 400 / METRE,
	/** How far under the surface an animal can be and still be seen from above it: its back awash, a fin, a blow. */
	awash: 3 / METRE,
	/** From inside a dome or a sea room, looking out through the panes: no further than the water lets anyone see. */
	murk: 60 / METRE,
	/** How far off a find adrift or ashore is named; and a boat, a person, a village, a base, a buoy, a coast or a legend. */
	near: 150 / METRE,
	far: 6000 / METRE,
	/** The eyepiece's round, as a share of half the screen's shorter side; and the share of it, from its middle, that a thing must be within to be the thing looked at. */
	aperture: 0.9,
	middle: 0.3,
} as const;

/** The whole powers a key steps through. */
const STEPS = [4, 6, 8, 10, 12, 14, 16] as const;
const clamp = (power: number) => Math.min(TELESCOPE.most, Math.max(TELESCOPE.least, power));
/** A wheel or a pinch: `factor` above 1 is stronger. */
export const powerBy = (power: number, factor: number) => clamp(power * factor);
/** A key: the next whole power up (`way` 1) or down (−1). */
export const powerStep = (power: number, way: 1 | -1) => (way > 0 ? (STEPS.find((step) => step > power + 1e-6) ?? TELESCOPE.most) : ([...STEPS].reverse().find((step) => step < power - 1e-6) ?? TELESCOPE.least));

/** How far through raising it (eased) the eyepiece is at the eye: the hand has brought it there, and from here on the view is the telescope's. */
export const AT_THE_EYE = 0.62;
/** Eased from the hip (0) to the eye (1). */
export const raised = (t: number) => {
	const u = Math.min(1, Math.max(0, t));
	return u * u * (3 - 2 * u);
};
/**
 * How many times larger the view is at a moment of raising (`up`, eased, 0 to 1): the bare eye's until the eyepiece is
 * near the eye, then narrowing to `power`, evenly in how many times larger it is (so the zoom neither lurches at its
 * start nor drags at its end).
 */
export const magnified = (up: number, power: number) => {
	const k = Math.min(1, Math.max(0, (up - AT_THE_EYE) / (1 - AT_THE_EYE)));
	return clamp(power) ** (k * k * (3 - 2 * k));
};
/** The camera's field of view through it, in degrees: `eye` is the bare eye's, `times` how many times larger (1 is the bare eye). */
export const scopeFov = (eye: number, times: number) => (2 * Math.atan(Math.tan((eye * Math.PI) / 360) / Math.max(1, times)) * 180) / Math.PI;
/**
 * The eyepiece's round on a screen `width` by `height`: its radius in pixels, and the tangent of half the angle it
 * takes in, through a camera whose vertical field of view is `fov` degrees.
 */
export const field = (width: number, height: number, fov: number) => {
	const r = (TELESCOPE.aperture * Math.min(width, height)) / 2;
	return { r, spread: (r / (height / 2)) * Math.tan((fov * Math.PI) / 360) };
};
/**
 * How far a hand and the swell turn the view at a moment, in radians: a slow, small wander of the hand (a few
 * hundredths of a degree, which sixteen times larger is plain to see), and the deck's or the water's heave as the
 * swell passes under, `swell` 0 (dry land, a calm) to 1 (a storm's). Nothing with motion reduced.
 */
export const drift = (t: number, swell: number, still = false) => {
	if (still) return { yaw: 0, pitch: 0 };
	const s = Math.min(1, Math.max(0, swell));
	return {
		yaw: 0.0011 * (Math.sin(t * 0.83) + 0.55 * Math.sin(t * 2.17 + 1.3) + 0.25 * Math.sin(t * 4.1 + 0.4)) + 0.0035 * s * Math.sin(t * 0.41 + 2.2),
		pitch: 0.0009 * (Math.sin(t * 1.21 + 2) + 0.5 * Math.sin(t * 2.9 + 0.7) + 0.2 * Math.sin(t * 5.3)) + 0.006 * s * Math.sin(t * 0.57),
	};
};

/** Something that can be looked at: where it is, how far across it is (so a large thing is found anywhere on it), and how far off it can be told. */
export interface Sight<T = unknown> {
	x: number;
	y: number;
	z: number;
	size?: number;
	reach: number;
	what: T;
}
type Xyz = { x: number; y: number; z: number };
/**
 * What is at the middle of the eyepiece: of the things within their own reach and within `TELESCOPE.middle` of its
 * round (`spread` is the tangent of half the angle the round takes in, `axis` the way it looks, a unit vector), the
 * one nearest the middle; of two as near, the nearer to the eye. Null with nothing there.
 */
export const under = <T>(sights: readonly Sight<T>[], eye: Xyz, axis: Xyz, spread: number): (Sight<T> & { far: number }) | null => {
	let best: (Sight<T> & { far: number }) | null = null;
	let least = Infinity;
	/** The nearest thing in the middle of the eyepiece that is not a broad thing it falls within (a village, a base). */
	let front: (Sight<T> & { far: number }) | null = null;
	const within = Math.atan(spread) * TELESCOPE.middle;
	for (const one of sights) {
		const [dx, dy, dz] = [one.x - eye.x, one.y - eye.y, one.z - eye.z];
		const far = Math.hypot(dx, dy, dz);
		if (far > one.reach || far < 1e-4) continue;
		const along = (dx * axis.x + dy * axis.y + dz * axis.z) / far;
		if (along <= 0) continue;
		const angle = Math.acos(Math.min(1, along));
		const off = Math.max(0, angle - Math.atan((one.size ?? 0) / far));
		if (off > within) continue;
		const score = off + far * 1e-5;
		if (score < least) [best, least] = [{ ...one, far }, score];
		if (angle <= within && (!front || far < front.far)) front = { ...one, far };
	}
	// A broad thing far off is looked at only where nothing nearer stands in front of it in the middle of the eyepiece.
	if (best && front && front.far < best.far && Math.acos(Math.min(1, ((best.x - eye.x) * axis.x + (best.y - eye.y) * axis.y + (best.z - eye.z) * axis.z) / best.far)) > within) return front;
	return best;
};

const MEASURE = /(?:(?:up to|about|usually|commonly|over) )?\d[\d.,]*(?: to \d[\d.,]*)? (?:m|cm)\b/i;
/**
 * One fact from an entry, short enough for a line: how large the animal is where its entry says so in figures, else
 * where it lives. What grows on the town's own hulls is always said by where: the figures in those entries are of how
 * fast it grows.
 */
export const factOf = (id: string) => {
	const entry = GUIDE.find((one) => one.id === id);
	if (!entry) return "";
	const habitat = HABITATS.find((one) => (one.ids as readonly string[]).includes(id));
	const size = habitat?.id === "hull" ? undefined : MEASURE.exec(entry.text)?.[0];
	return size ? size.charAt(0).toUpperCase() + size.slice(1) : (habitat?.label ?? "");
};
/** The line under the eyepiece: the thing's name, a fact if there is one, and how far off it is. */
export const sightLine = (name: string, far: number, fact = "") => [name, fact, `${Math.max(1, shown(far))} m`].filter(Boolean).join(" · ");
