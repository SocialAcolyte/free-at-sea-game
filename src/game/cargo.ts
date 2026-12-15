/**
 * Cargo by air: crates flown from the base to a stilt village, for pay. At home, at the helm of anything with a hold
 * (`VESSELS[…].holds`: the seaplanes and the flying boats, the airships, the big hovercraft), T loads as many crates
 * as she carries, for the village the base has word of; at that village, low over its water or settled on it, T
 * hands them over. The crates hang from her sling under the hull (or ride on deck, in a hovercraft) on the way.
 *
 * The pay is for the distance and the load: so much a crate for the asking, and so much a crate for every unit of the
 * way, a little more for the slow ships, whose trip is longer for the same distance. Nothing is lost by a load not
 * delivered: it can be handed over another time, or taken back home and the hold emptied.
 */

/** What a crate pays for the asking, and for every unit of the way. */
export const CRATE_BASE = 5;
export const CRATE_PER_UNIT = 0.3;
/** Nearer than this, a village is not worth flying to: it is a boat's errand. */
export const NEAREST = 18;
/** How near the base is near enough to load, past her hull and the base's own reach; and the village to hand over. */
export const LOAD_REACH = 4;
export const DROP_REACH = 6;
/** No higher than this over the sea to hand a load over: low and slow, as a sling load is set down. */
export const DROP_LOW = 1.2;

export interface Contract {
	/** The village it goes to: its id, its name, where it is (in the world's own frame). */
	to: string;
	name: string;
	x: number;
	z: number;
	crates: number;
	pay: number;
}

/** What a load pays: `crates` of them, `distance` units to fly; a slow ship (an airship) a fifth more. */
export const payFor = (crates: number, distance: number, slow = false) => Math.max(0, Math.round(crates * (CRATE_BASE + CRATE_PER_UNIT * distance) * (slow ? 1.2 : 1)));

/**
 * The village a load is for: of those far enough to be worth it, the one the day picks, so that the word changes each
 * day and is the same all day. Null if there is none.
 */
export const pickVillage = <V extends { id: string; name: string; x: number; z: number }>(villages: readonly V[], from: { x: number; z: number }, day: number): V | null => {
	const far = villages.filter((v) => Math.hypot(v.x - from.x, v.z - from.z) >= NEAREST).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
	if (!far.length) return null;
	return far[((Math.floor(day) % far.length) + far.length) % far.length] ?? null;
};

/** A load for `villages`, from `from`, of `crates`. */
export const contractFor = (village: { id: string; name: string; x: number; z: number }, from: { x: number; z: number }, crates: number, slow = false): Contract => ({
	to: village.id,
	name: village.name,
	x: village.x,
	z: village.z,
	crates,
	pay: payFor(crates, Math.hypot(village.x - from.x, village.z - from.z), slow),
});
