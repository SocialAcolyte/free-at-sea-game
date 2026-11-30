/**
 * Who a player can be: a build, a complexion, a head of hair and the clothes they wear. `createBody(tint, material,
 * look)` in `rig.ts` draws one. A look is chosen on the start screen and goes over the network as its `id`, so two
 * friends on the water are two different people; anybody whose look is not known is given one by `lookFor`.
 *
 * Every look is told apart from above, at the town's scale and through the water: by the jacket's colour first, then
 * the hair's shape and colour, then the build.
 */

export type Build = "male" | "female";
export type Hair = "short" | "crop" | "bun" | "long" | "braid" | "curls" | "bald" | "cap";
export interface Look {
	id: string;
	name: string;
	build: Build;
	skin: [number, number, number];
	/** The head of hair; "cap" is the colonist's cap over cropped hair, or over a tail for a woman. */
	hair: Hair;
	hairTint: [number, number, number];
	/** The jacket, and the cap and a wetsuit's side panels, which are the same colour. */
	jacket: [number, number, number];
	trousers: [number, number, number];
	beard?: boolean;
}

type Tint = [number, number, number];
const SKIN = {
	fair: [0.97, 0.78, 0.64] as Tint,
	light: [0.95, 0.68, 0.5] as Tint,
	medium: [0.86, 0.57, 0.4] as Tint,
	olive: [0.78, 0.55, 0.36] as Tint,
	tan: [0.68, 0.43, 0.29] as Tint,
	brown: [0.52, 0.33, 0.21] as Tint,
	dark: [0.38, 0.24, 0.15] as Tint,
	deep: [0.27, 0.17, 0.11] as Tint,
};
const HAIR = {
	black: [0.07, 0.06, 0.06] as Tint,
	darkBrown: [0.17, 0.11, 0.07] as Tint,
	brown: [0.27, 0.18, 0.11] as Tint,
	auburn: [0.48, 0.18, 0.09] as Tint,
	ginger: [0.74, 0.36, 0.13] as Tint,
	blonde: [0.88, 0.72, 0.42] as Tint,
	grey: [0.62, 0.62, 0.6] as Tint,
};
const TROUSERS = {
	navy: [0.15, 0.17, 0.22] as Tint,
	khaki: [0.55, 0.49, 0.34] as Tint,
	denim: [0.2, 0.29, 0.45] as Tint,
	charcoal: [0.22, 0.22, 0.23] as Tint,
	drab: [0.3, 0.33, 0.2] as Tint,
	sand: [0.78, 0.7, 0.54] as Tint,
	black: [0.08, 0.08, 0.09] as Tint,
};

/** Every look a player can pick, in the order the start screen shows them. The first is the colonist as they have always been. */
export const LOOKS: readonly Look[] = [
	{ id: "deckhand", name: "Deckhand", build: "male", skin: SKIN.light, hair: "cap", hairTint: HAIR.brown, jacket: [0.95, 0.72, 0.1], trousers: TROUSERS.navy },
	{ id: "diver", name: "Diver", build: "female", skin: SKIN.brown, hair: "braid", hairTint: HAIR.black, jacket: [0.96, 0.44, 0.42], trousers: TROUSERS.charcoal },
	{ id: "skipper", name: "Skipper", build: "male", skin: SKIN.dark, hair: "short", hairTint: HAIR.black, jacket: [0.93, 0.93, 0.9], trousers: TROUSERS.navy, beard: true },
	{ id: "netmaker", name: "Netmaker", build: "female", skin: SKIN.fair, hair: "long", hairTint: HAIR.blonde, jacket: [0.16, 0.34, 0.78], trousers: TROUSERS.sand },
	{ id: "rigger", name: "Rigger", build: "male", skin: SKIN.olive, hair: "bald", hairTint: HAIR.darkBrown, jacket: [0.96, 0.46, 0.12], trousers: TROUSERS.charcoal, beard: true },
	{ id: "pilot", name: "Pilot", build: "female", skin: SKIN.medium, hair: "cap", hairTint: HAIR.darkBrown, jacket: [0.5, 0.26, 0.66], trousers: TROUSERS.navy },
	{ id: "fisher", name: "Fisher", build: "male", skin: SKIN.tan, hair: "curls", hairTint: HAIR.black, jacket: [0.08, 0.56, 0.56], trousers: TROUSERS.khaki },
	{ id: "mechanic", name: "Mechanic", build: "female", skin: SKIN.deep, hair: "curls", hairTint: HAIR.black, jacket: [0.62, 0.8, 0.18], trousers: TROUSERS.black },
	{ id: "welder", name: "Welder", build: "male", skin: SKIN.deep, hair: "crop", hairTint: HAIR.black, jacket: [0.8, 0.14, 0.12], trousers: TROUSERS.denim },
	{ id: "cook", name: "Cook", build: "female", skin: SKIN.light, hair: "bun", hairTint: HAIR.auburn, jacket: [0.88, 0.3, 0.58], trousers: TROUSERS.charcoal },
	{ id: "navigator", name: "Navigator", build: "male", skin: SKIN.fair, hair: "short", hairTint: HAIR.ginger, jacket: [0.22, 0.56, 0.24], trousers: TROUSERS.sand, beard: true },
	{ id: "surveyor", name: "Surveyor", build: "female", skin: SKIN.tan, hair: "long", hairTint: HAIR.darkBrown, jacket: [0.55, 0.12, 0.18], trousers: TROUSERS.khaki },
	{ id: "salvager", name: "Salvager", build: "male", skin: SKIN.medium, hair: "crop", hairTint: HAIR.grey, jacket: [0.42, 0.68, 0.92], trousers: TROUSERS.drab, beard: true },
	{ id: "grower", name: "Grower", build: "female", skin: SKIN.olive, hair: "bun", hairTint: HAIR.black, jacket: [0.55, 0.86, 0.66], trousers: TROUSERS.denim },
];

const FIRST = LOOKS[0] as Look;

/** The look with this id; anything unknown (an old save, a newer player's look) is the colonist. */
export const lookOf = (id: string | null | undefined): Look => LOOKS.find((look) => look.id === id) ?? FIRST;

/**
 * A look for somebody who has not picked one, the same every time for the same seed: a resident, a visitor, a player
 * whose look did not arrive. Never the colonist's own, so a stranger is not taken for the player.
 */
export const lookFor = (seed: number): Look => {
	const n = Number.isFinite(seed) ? seed : 0;
	// Whole and fractional parts both count, so 1, 1.5 and 2 are three people.
	let h = (Math.trunc(n) ^ Math.trunc((n - Math.trunc(n)) * 0x7fffffff)) >>> 0;
	h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
	h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
	h = (h ^ (h >>> 16)) >>> 0;
	return LOOKS[1 + (h % (LOOKS.length - 1))] as Look;
};
