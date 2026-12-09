/**
 * Chests: a little sea chest that can be put down on any surface the colonist stands on (a deck, the land, a stilt
 * village, a boat) and holds whatever the bag is emptied into it. Where it stands is kept in the frame of what it
 * stands on, so a chest on a deck goes with the deck and one on a boat sails with the boat.
 */
import type * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { box, painted, type Rgb, shade } from "./shapes";

/** What a chest stands on. Land (and a village's decks) in the world's own frame; a deck built with the kit (`deck`
 * −1; an old save's hex deck by its index, which is no longer drawn) by where it stands in the base's frame, with the
 * height of the floor it is on; a boat by how far forward of the middle and to starboard it is lashed. */
export type ChestSpot =
	| { on: "land"; x: number; z: number }
	| { on: "deck"; deck: number; dx: number; dz: number; y: number; dock: boolean }
	| { on: "boat"; ahead: number; side: number };

export interface ChestSave {
	id: string;
	at: ChestSpot;
	yaw: number;
	items: [string, number][];
}

/** Wood a chest is made of, outside Creative. */
export const CHEST_WOOD = 2;
/** How near a chest has to be to be opened, world units: a step and a reach. */
export const CHEST_REACH = 0.32;
/** How many chests one boat can carry lashed down. */
export const CHESTS_PER_BOAT = 2;

const WOOD: Rgb = [0.56, 0.36, 0.2];
const BRASS: Rgb = [0.9, 0.72, 0.25];

/** A small sea chest under half a person's height long: a plank body, a darker lid, two brass bands and a hasp.
 * Its origin is the middle of its foot. */
export const chestGeometry = (): THREE.BufferGeometry =>
	mergeGeometries([
		painted(box(0.1, 0.048, 0.064, 0, 0.024, 0), WOOD),
		painted(box(0.104, 0.018, 0.068, 0, 0.057, 0), shade(WOOD, 0.75)),
		...[-1, 1].map((side) => painted(box(0.012, 0.07, 0.07, side * 0.032, 0.034, 0), BRASS)),
		painted(box(0.016, 0.02, 0.006, 0, 0.046, 0.035), BRASS),
	]).scale(0.62, 0.62, 0.62);

/** Everything in the bag goes into the chest. Returns how many things went in. */
export const putIn = (bag: Map<string, number>, chest: Map<string, number>) => {
	let n = 0;
	for (const [id, count] of bag) {
		chest.set(id, (chest.get(id) ?? 0) + count);
		n += count;
	}
	bag.clear();
	return n;
};

/** As much of the chest as the bag has room for comes out, in the order it went in. Returns how many things came out. */
export const takeOut = (chest: Map<string, number>, bag: Map<string, number>, room: number) => {
	let n = 0;
	for (const [id, count] of [...chest]) {
		const take = Math.min(count, Math.max(0, room - n));
		if (take <= 0) break;
		bag.set(id, (bag.get(id) ?? 0) + take);
		if (take === count) chest.delete(id);
		else chest.set(id, count - take);
		n += take;
	}
	return n;
};

/** A save's chests, with anything malformed left out. */
export const chestsFrom = (raw: unknown): ChestSave[] => {
	if (!Array.isArray(raw)) return [];
	const finite = (v: unknown) => typeof v === "number" && Number.isFinite(v);
	return raw.filter((c): c is ChestSave => {
		if (!c || typeof c !== "object") return false;
		const { id, at, yaw, items } = c as Partial<ChestSave>;
		if (typeof id !== "string" || !finite(yaw) || !Array.isArray(items) || !at || typeof at !== "object") return false;
		if (at.on === "land") return finite(at.x) && finite(at.z);
		if (at.on === "deck") return Number.isInteger(at.deck) && finite(at.dx) && finite(at.dz) && finite(at.y);
		if (at.on === "boat") return finite(at.ahead) && finite(at.side);
		return false;
	});
};
