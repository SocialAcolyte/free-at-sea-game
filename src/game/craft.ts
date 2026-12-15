/**
 * What a craft's drawing gives boat.ts: the hull as one painted geometry, the pieces that turn on their own (propellers
 * and fans, each spun about +x), the scale it is drawn at, and its helm. The models of the airships, the hovercraft
 * and the Berievs are in their own files (airships.ts, hovercraft.ts, beriev.ts), each giving one of these a craft.
 *
 * Every model is in its own frame: the bow (or nose) along +x, up +y, starboard +z, and its origin where it sits on
 * the water (a hull's waterline, a flying boat's keel at the water, a hovercraft's skirt on the ground, an airship's
 * gondola on the water it can rest on). Drawn at `scale`, a model unit is `scale` of a world unit, and a world unit is
 * 12 m: a person is 0.14 tall in the world.
 */
import type * as THREE from "three";
import type { Xyz } from "./shapes";

/** Where a hand closes on a control: the middle of the fist, and the way the bar or rim runs through it (thumb side). */
export interface Grip {
	at: Xyz;
	along: Xyz;
}
/**
 * The control a boat is steered by, a piece of its own so it can turn: built about its pivot, set at `at` in the
 * boat's frame and turned by `base` (Euler, YXZ), and turned again about its own `axis` by `swing` radians with the
 * helm hard over to starboard. Where the right and left hands hold it is in its own frame, so they go round with it.
 */
export interface Control {
	make: () => THREE.BufferGeometry;
	at: Xyz;
	base: Xyz;
	axis: "x" | "y" | "z";
	swing: number;
	/** How far it slides back along its column (−x, in the boat's frame) with the nose pulled hard up: a yoke. */
	push?: number;
	right?: Grip;
	left?: Grip;
}
/**
 * The helm of each boat the colonist can take, in the boat's frame (bow +x, up +y, starboard +z): where the eye is,
 * how far the view is tipped down on taking the helm (radians) so the control and the bow are in it, where the body
 * is (standing: the feet; sitting: the seat, with the feet on the sole at `feet`), and the control. A dinghy's helm `crosses`: whoever steers sits out on the side away from the sail,
 * changing sides as she goes about, and holds the tiller's extension with the hand nearer it. The extension
 * (`reach`) is jointed at the tiller's end (`tip`, in the control's frame) and runs up to the hand, which stays by
 * the helm (`hand`, in the boat's frame, on the helm's side) and follows the tiller's end half the way across.
 */
export interface Helm {
	eye: Xyz;
	look: number;
	body: { at: Xyz; seated: boolean; feet: number } | null;
	crosses?: boolean;
	reach?: { tip: Xyz; hand: Xyz };
	control: Control;
}

/** A piece that turns on its own about +x through `at` (in the model's frame): a propeller, a fan, a rotor. */
export interface Spinner {
	make: () => THREE.BufferGeometry;
	at: Xyz;
}

/** One craft's drawing, as boat.ts takes it. */
export interface CraftModel {
	/** The hull and all that does not move, merged and painted (shapes.ts `painted`). */
	hull: () => THREE.BufferGeometry;
	/** What spins: turned by the throttle. */
	spinners: readonly Spinner[];
	/** Model units to world units. */
	scale: number;
	helm: Helm;
	/** Where a slung load hangs from (a cargo hook under the keel or the gondola), in the model's frame. */
	sling: Xyz;
}
