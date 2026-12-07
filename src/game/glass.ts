/**
 * The magnifying glass as plain numbers and words: how strong it is and how that is changed, the narrow look a lens of
 * a given size on the screen must take for what is in it to be so many times larger than what is round it, which of
 * the things about is under the middle of the lens, and the line that names it. Nothing here draws: `gear.ts` models
 * the glass, `rig.ts` raises it, and the game renders the second look and reads these.
 */
import { GUIDE, HABITATS } from "./fieldguide";
import { METRE, shown } from "./world";

export const GLASS = {
	/** How many times larger: the least, the most, and what it is first held at. */
	least: 2,
	most: 6,
	start: 3,
	/** Seconds from the hip to the eye, and back. */
	raise: 0.3,
	/** How far off an animal is entered in the guide through it (150 m, against the bare eye's 25), and one of the reef's small things. */
	reach: 150 / METRE,
	reefReach: 60 / METRE,
	/** How far off a find is named, and anything at all from under the water; a boat, a person, a village, a base or a buoy, from over it. */
	near: 100 / METRE,
	far: 2400 / METRE,
	/** The share of the lens, from its middle, that a thing must be within to be the thing looked at. */
	middle: 0.5,
} as const;

/** The whole powers a key steps through. */
const STEPS = [2, 3, 4, 5, 6] as const;
const clamp = (power: number) => Math.min(GLASS.most, Math.max(GLASS.least, power));
/** A wheel or a pinch: `factor` above 1 is stronger. */
export const powerBy = (power: number, factor: number) => clamp(power * factor);
/** A key: the next whole power up (`way` 1) or down (−1). */
export const powerStep = (power: number, way: 1 | -1) => (way > 0 ? (STEPS.find((step) => step > power + 1e-6) ?? GLASS.most) : ([...STEPS].reverse().find((step) => step < power - 1e-6) ?? GLASS.least));

/**
 * The tangent of half the angle the lens's own look takes in. `spread` is the tangent of half the angle the lens
 * covers in the view (its radius over how far it is from the eye): what fills that at `power` times its size is a
 * look `power` times narrower.
 */
export const lensSpread = (spread: number, power: number) => spread / clamp(power);
/** The same as a camera's field of view, in degrees. */
export const lensFov = (spread: number, power: number) => (2 * Math.atan(lensSpread(spread, power)) * 180) / Math.PI;
/** Eased from the hip (0) to the eye (1). */
export const raised = (t: number) => {
	const u = Math.min(1, Math.max(0, t));
	return u * u * (3 - 2 * u);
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
 * What is under the middle of the lens: of the things within their own reach and within `GLASS.middle` of the lens's
 * look (`spread` is the tangent of half of it, `axis` the way it looks, a unit vector), the one nearest the middle;
 * of two as near, the nearer to the eye. Null with nothing there.
 */
export const under = <T>(sights: readonly Sight<T>[], eye: Xyz, axis: Xyz, spread: number): (Sight<T> & { far: number }) | null => {
	let best: (Sight<T> & { far: number }) | null = null;
	let least = Infinity;
	/** The nearest thing in the middle of the lens that is not a broad thing it falls within (a village, a base). */
	let front: (Sight<T> & { far: number }) | null = null;
	const within = Math.atan(spread) * GLASS.middle;
	for (const one of sights) {
		const [dx, dy, dz] = [one.x - eye.x, one.y - eye.y, one.z - eye.z];
		const far = Math.hypot(dx, dy, dz);
		if (far > one.reach || far < 1e-4) continue;
		const along = (dx * axis.x + dy * axis.y + dz * axis.z) / far;
		if (along <= 0) continue;
		const angle = Math.acos(Math.min(1, along));
		const off = Math.max(0, angle - Math.atan((one.size ?? 0) / far));
		if (off > within) continue;
		const score = off + far * 1e-4;
		if (score < least) [best, least] = [{ ...one, far }, score];
		if (angle <= within && (!front || far < front.far)) front = { ...one, far };
	}
	// A broad thing far off is looked at only where nothing nearer stands in front of it in the middle of the lens.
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
/** The line beside the lens: the thing's name, a fact if there is one, and how far off it is. */
export const glassLine = (name: string, far: number, fact = "") => [name, fact, `${Math.max(1, shown(far))} m`].filter(Boolean).join(" · ");
