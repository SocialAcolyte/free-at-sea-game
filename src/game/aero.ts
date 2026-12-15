/**
 * Flying for fun: an aircraft's attitude as a quaternion, so she can be looped, rolled and flown on her back, under
 * a model that is forgiving rather than exact. Space and C (or Up and Down on a phone) pitch her about her own wings
 * and A and D roll her about her own length, as long as they are held: held long enough, that is a loop or a roll.
 * Banked, the wing's lift turns her, as a real one does. Let go, she rolls herself level when she is near it and eases
 * her nose back to level. Too slow, she settles into a glide that keeps her speed; slower still, held nose up, the
 * wing lets go and her nose drops whatever the stick says (a stall). Climbing costs speed and diving gives it, and the
 * steeper she may climb the faster she goes.
 *
 * A flying boat's run over the water is here too (`createRun`): her hull's trim as she climbs the bow wave to the hump
 * and comes down onto her step, the porpoising of a hull held too nose high on the step, and how she meets the water
 * again, from a kiss to a skip back into the air or, far too fast or too steep, nosing in.
 *
 * Frames: the model's bow is +x and its top +y, and a heading `h` points her bow along (cos h, 0, sin h): her yaw
 * about +y is −h, as `boat.face(-heading)` has it.
 */
import * as THREE from "three";

export interface Aero {
	/** How fast she pitches and rolls, radians a second, with the stick right over. */
	pitchRate: number;
	rollRate: number;
	/** How quickly a bank turns her: radians a second of heading for a wing straight down, at flying speed. */
	bankTurn: number;
	/** What gravity takes off her speed climbing straight up (and gives her diving), world units a second a second. */
	gravity: number;
}

/** A light aircraft's answers; heavier ones are given slower rates (see `aeroOf`). */
export const AERO: Aero = { pitchRate: 1.5, rollRate: 2.8, bankTurn: 1.1, gravity: 1.2 };

const [X, Y, Z] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
const [turn, forward, upward] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];

/** 0 below `a`, 1 above `b`, and an eased step between. */
const smooth = (a: number, b: number, x: number) => {
	const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

/** Her attitude flying level along `heading`, her nose put `pitch` up (radians) if it is said. */
export const levelAt = (heading: number, out = new THREE.Quaternion(), pitch = 0) => {
	out.setFromAxisAngle(Y, -heading);
	return pitch ? out.multiply(turn.setFromAxisAngle(Z, pitch)) : out;
};

/** Where her bow points: the heading it makes over the sea, and how steeply it climbs (radians, + up). */
export const pointing = (att: THREE.Quaternion) => {
	forward.copy(X).applyQuaternion(att);
	return { heading: Math.atan2(forward.z, forward.x), climb: Math.asin(Math.max(-1, Math.min(1, forward.y))) };
};

/** How far she is banked: 0 wings level, ±π/2 a wing straight down, ±π on her back. + is the right wing down. */
export const bankOf = (att: THREE.Quaternion) => {
	forward.copy(X).applyQuaternion(att);
	upward.copy(Y).applyQuaternion(att);
	// Her up against the world's, looked at along her bow: how far it has leant toward her right (+z when she heads
	// along +x), which is her right wing going down.
	const right = new THREE.Vector3().crossVectors(forward, Y);
	if (right.lengthSq() < 1e-6) return 0;
	right.normalize();
	const flat = new THREE.Vector3().crossVectors(right, forward).normalize();
	return Math.atan2(upward.dot(right), upward.dot(flat));
};

/** The angle she glides down at with too little speed to fly and the stick let go: about 7°, a glider's slope. */
export const GLIDE = -0.12;

/** How fast, radians a second, she eases her nose back to level (or to a glide) with the stick let go. */
export const SETTLE = 0.7;

/** How far the stick alone takes her: a climb or a dive of 45°, a bank of 70°. A stunt (`free`) goes past them, right round. */
export const LIMITS = { climb: Math.PI / 4, bank: (70 * Math.PI) / 180 };

/**
 * Her speed as a share of her flying speed below which the wing lets go: held nose up any slower, she stalls, her nose
 * falling to a glide whatever the stick says and a wing dropping, until she has her speed back.
 */
export const STALL = 0.8;

/** How fast a stall drops her nose, radians a second, and how far below a glide; how fast a stalled wing drops; and how fast a climb her speed no longer holds is let down. */
const BREAK = { rate: 1.3, below: 0.2, wing: 1.2 };
const EASE = 0.35;

/** The share of her flying speed a glide holds her at, and how quickly it gets her there, a share a second. */
const HOLD = { share: 0.95, rate: 2.2 };

/**
 * How steeply the stick alone lets her climb at `share` of her flying speed: a gentle 11° just off the water, the full
 * 45° only well over it. Below flying speed she can hold no climb at all: she can only mush along level or glide.
 */
export const climbLimit = (share: number) => (share < 1 ? 0 : Math.min(LIMITS.climb, 0.2 + 0.6 * (share - 1)));

/**
 * How fast she sinks for want of speed (world units a second), over what her bow's slope gives: nothing at flying
 * speed, a little as she slows toward the stall, her own `sink` at it, and twice that and more slower still.
 */
export const mush = (share: number, sink: number) => {
	if (share >= 1) return 0;
	const toStall = Math.min(1, (1 - share) / (1 - STALL));
	return sink * (toStall * toStall + Math.max(0, (2 * (STALL - share)) / STALL));
};

/**
 * One step of flight: `pitch` and `roll` are the stick, −1 to 1 (pitch + is nose up; roll + rolls her right wing
 * down). `share` is her speed as a share of flying speed (1 and over flies). Turns `att` in place, and returns her new
 * heading and climb and how much speed gravity changed (to add to her speed). Unless `free` (a stunt under way), the
 * stick holds her within `LIMITS` and `climbLimit`, and too slow she stalls. Given her `speed` (world units a second),
 * a glide below flying speed holds her near it, height traded for the speed the air takes off her.
 */
export const fly = (att: THREE.Quaternion, pitch: number, roll: number, share: number, dt: number, aero: Aero = AERO, free = false, speed = 0) => {
	const authority = Math.min(1, 0.35 + 0.65 * share);
	// How far the stick turns her this step, about her wings and about her length.
	let [nose, wing] = [pitch * aero.pitchRate * authority * dt, roll * aero.rollRate * authority * dt];
	const stalled = !free && share < STALL;
	if (!free) {
		// Held, the stick takes her to a steep climb or dive, or a steep bank, and holds her there: a loop or a roll
		// is asked for on purpose (a double tap, see game.ts), not fallen into by holding a key too long. The last step
		// stops at the limit, and she stays on it while the stick is held: she is not let back toward level only to be
		// put past it again, which shook her from one frame to the next. How steep a climb is her speed's to say.
		const was = pointing(att).climb;
		const most = climbLimit(share);
		const banked = bankOf(att);
		// The wing can lift no harder in a stall: the stick pulls her nose no further toward her own top.
		if (stalled) nose = Math.min(0, nose);
		// On her back (a stunt let go of partway round), her nose pulled toward her own top goes down toward the sea, not
		// up: the limits are on the climb her bow makes, so the stick's turn is reckoned in that, and turned back.
		const way = Math.abs(banked) > Math.PI / 2 ? -1 : 1;
		let rise = way * nose;
		rise = Math.max(Math.min(0, -LIMITS.climb - was), Math.min(Math.max(0, most - was), rise));
		// More climb than her speed now holds (bled off going up), her nose is let down to it, gently, whatever the stick says.
		if (was > most) rise = Math.min(rise, -Math.min(was - most, EASE * dt));
		nose = way * rise;
		// Banked past what the stick alone reaches (left so by a stunt), she may be rolled either way out of it.
		if (Math.abs(banked) < LIMITS.bank + 0.25) wing = Math.max(Math.min(0, -LIMITS.bank - banked), Math.min(Math.max(0, LIMITS.bank - banked), wing));
	}
	// The stick, about her own axes: her wings for pitch, her length for roll.
	if (nose) att.multiply(turn.setFromAxisAngle(Z, nose));
	// A positive turn about her bow takes her right wing (+z, the side a rising heading turns her to) down, as the
	// boats heel (`boat.trim`): D rolls her right and the bank turns her right.
	if (wing) att.multiply(turn.setFromAxisAngle(X, wing));
	// Stalled with the stick still held back, a wing drops: the one already low, the right if neither is.
	if (stalled && pitch > 0 && !roll) {
		const low = bankOf(att);
		att.multiply(turn.setFromAxisAngle(X, (low < 0 ? -1 : 1) * BREAK.wing * Math.min(1, (STALL - share) / STALL + 0.2) * dt));
	}
	const bank = bankOf(att);
	const { climb } = pointing(att);
	// Left alone near level, she rolls herself upright: a forgiving aeroplane. Rolled past that, she stays as she is put.
	// Any bank the stick alone reaches (`LIMITS`) is near enough: only one a stunt left her in is let be. Only the stick
	// let go does it, not the stick held against the limit.
	if (!roll && Math.abs(bank) < LIMITS.bank + 0.25) att.multiply(turn.setFromAxisAngle(X, -bank * Math.min(1, 1.8 * dt)));
	// Banked, the lift of her wings turns her about the world's up: the more on her side, the harder.
	const lifting = Math.min(1, share) * Math.cos(climb);
	att.premultiply(turn.setFromAxisAngle(Y, -Math.sin(bank) * aero.bankTurn * lifting * dt));
	// Too slow to fly, her nose falls, about her wings toward the sea whichever way up she is: to a glide, not a dive,
	// unless the stick holds it down. A forgiving aeroplane comes down gently with her engine off.
	// Let go the right way up, she eases her nose back to level flight, as an arcade aeroplane does (or to a glide, too
	// slow to fly): nobody has to fly her every second. Stalled with the stick held back, the nose drops all the same,
	// and faster. On her back she is left as she is put, but too slow there, her nose falls toward the sea.
	if (!free && Math.abs(bank) < Math.PI / 2 && (!pitch || (stalled && pitch > 0))) {
		// Stalled, the nose drops through the glide to a dive, to have her speed back.
		const to = (share < 1 ? GLIDE : 0) - (pitch ? BREAK.below : 0) - climb;
		const rate = pitch ? BREAK.rate : SETTLE;
		att.multiply(turn.setFromAxisAngle(Z, Math.max(-rate * dt, Math.min(pitch ? 0 : SETTLE * dt, to))));
	} else if (share < 1 && pitch <= 0 && Math.abs(bank) > Math.PI / 2) att.multiply(turn.setFromAxisAngle(Z, (1 - share) * 1.2 * dt));
	att.normalize();
	const now = pointing(att);
	// Gliding below her flying speed, she trades height for speed, and holds it near flying speed: the steeper her
	// nose is down, the sooner. Without that, the air's drag would slow her to nothing as she came down, and she would
	// drop like a stone with her nose pointing at a gentle slope.
	let held = 0;
	if (!free && speed > 0 && share > 0.02 && share < HOLD.share && now.climb < 0) {
		const steep = Math.min(1.5, Math.sin(-now.climb) / Math.sin(-GLIDE));
		held = (speed / share) * (HOLD.share - share) * Math.min(1, HOLD.rate * steep * dt);
	}
	// `nose` and `wing` are how far the stick turned her this step, about her wings and her length: a stunt is over once they come to a whole turn.
	return { heading: now.heading, climb: now.climb, bank: bankOf(att), gained: -Math.sin(now.climb) * aero.gravity * dt + held, stall: stalled ? Math.min(1, (STALL - share) / STALL + 0.2) : 0, nose, wing };
};

/** A heavier aircraft answers more slowly: `weight` 1 is the light seaplane, 2 a big flying boat. */
export const aeroOf = (weight: number): Aero => ({ pitchRate: AERO.pitchRate / weight, rollRate: AERO.rollRate / weight, bankTurn: AERO.bankTurn / Math.sqrt(weight), gravity: AERO.gravity });

/**
 * A flying boat's hull trim on the water (radians, nose up): flat at rest; nose up as she climbs her own bow wave to
 * the hump, at about half her flying speed; down onto her step past it, where she planes nose a little up; and the
 * stick, once there is water rushing past the tail to give it a bite, puts her nose up to unstick or down.
 */
export const TRIM = { hump: 0.14, step: 0.06, rotate: 0.09, push: 0.05, upper: 0.11, lower: 0.025 };

/** The trim her hull runs at, at `share` of her flying speed with the stick at `stick` (−1 to 1). */
export const trimFor = (share: number, stick: number) => {
	const hull = TRIM.hump * smooth(0.08, 0.5, share) + (TRIM.step - TRIM.hump) * smooth(0.5, 0.88, share);
	return hull + (stick > 0 ? stick * TRIM.rotate * smooth(0.45, 1, share) : stick * TRIM.push * smooth(0.3, 1, share));
};

/**
 * How hard she came down, and what happens: kissed on; put down firmly; skipped back off the water, too fast
 * (`share` over FAST) or too hard; or, far too fast, too steep or hard on a wing, dug in and over.
 */
export type Landing = { kind: "kiss" | "firm" | "bounce" | "over"; sink: number; share: number; climb: number; bank: number; keep: number; size: number; kick: number; said: string };

/** Where one way of meeting the water ends and the next begins: sink rates in world units a second, and shares of flying speed. */
export const TOUCH = { firm: 0.9, hard: 1.5, over: 2.6, fast: 1.45, wayFast: 2.05, wing: 0.3 };

/**
 * How she meets the water: `climb` and `bank` her attitude, `speed` in world units a second, `share` of her flying
 * speed, and `sink` her own rate of sinking for want of speed (`flight.sink`).
 */
export const landing = (climb: number, bank: number, speed: number, share: number, sink: number): Landing => {
	const down = Math.max(0, -speed * Math.sin(climb)) + mush(share, sink);
	const kind = Math.abs(bank) > 0.8 || climb < -0.5 || down > TOUCH.over || (share > TOUCH.wayFast && down > 0.3) ? "over" : down > TOUCH.hard || share > TOUCH.fast ? "bounce" : down > TOUCH.firm || Math.abs(bank) > TOUCH.wing ? "firm" : "kiss";
	const fast = Math.max(0, share - 0.8);
	return {
		kind,
		sink: down,
		share,
		climb,
		bank,
		// The water takes her way off as she meets it: little for a kiss, a good deal for a skip, nearly all of it nosing in.
		keep: { kiss: 0.97, firm: 0.9, bounce: 0.82, over: 0.35 }[kind],
		size: Math.min(1, 0.22 + 0.32 * down + 0.3 * fast + (kind === "over" ? 0.4 : 0)),
		kick: Math.min(0.75, 0.08 + 0.22 * down + 0.15 * fast + (kind === "bounce" ? 0.12 : 0)),
		said: { kiss: "Down on the water", firm: "Down on the water: a firm one", bounce: share > TOUCH.fast ? "Bounced: too fast to stay down" : "Bounced: down too hard", over: "Dug in, far too fast" }[kind],
	};
};

/** How long, in seconds, one rise and fall of her nose takes on the water, and how quickly it dies away (a share of critical). */
const PORPOISE = { period: 1, damping: 0.3 };

/**
 * The run over the water of one flying boat (the one at the helm): her hull's trim, eased as a spring so she pitches
 * up the hump and settles onto the step rather than snapping to them; porpoising, a rise and fall of the nose that
 * feeds on itself when the hull is held too nose high on the step (Space hauled back before she has the speed) or
 * pushed too flat; a slap now and then off the chop; and how she last met the water.
 */
export const createRun = () => {
	const w = (2 * Math.PI) / PORPOISE.period;
	let [trim, rate, phase, clock, bounced] = [0, 0, 0, 0, 0];
	let last: Landing | null = null;
	return {
		/** Her hull's trim now, radians nose up: what to lift her nose off the water with. */
		get trim() {
			return trim;
		},
		/** How she last met the water. */
		get last() {
			return last;
		},
		/** One step on the water at `share` of her flying speed, the stick at `stick`; returns her trim. */
		step(share: number, stick: number, dt: number) {
			bounced = 0;
			const want = trimFor(share, stick);
			// On the step a hull held outside the band it planes steadily in porpoises: the further out, the harder.
			const onStep = smooth(0.55, 0.8, share) * (1 - smooth(1, 1.15, share));
			const out = Math.max(0, want - TRIM.upper) + Math.max(0, TRIM.lower - want);
			const drive = onStep * Math.min(0.03, out * 0.6);
			// Running over the chop she is slapped about a little, the faster the more.
			const slap = 0.006 * smooth(0.2, 0.7, share) * (Math.sin(clock * 9.7) + 0.6 * Math.sin(clock * 15.3 + 2));
			for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
				const h = Math.min(left, 1 / 120);
				clock += h;
				phase += w * h;
				rate += (w * w * (want + slap + drive * Math.sin(phase) - trim) - 2 * PORPOISE.damping * w * rate) * h;
				trim += rate * h;
			}
			return trim;
		},
		/**
		 * She meets the water: `att` her attitude as she does (none for a craft held to a cushion), `speed` in world
		 * units a second, `share` of her flying speed and `sink` her own (`flight.sink`). A skip puts her nose up off
		 * the water again, in `att`; anything else seeds her trim with how her nose came down.
		 */
		land(att: THREE.Quaternion | undefined, speed: number, share: number, sink: number) {
			const { climb, heading } = att ? pointing(att) : { climb: 0, heading: 0 };
			const bank = att ? bankOf(att) : 0;
			let met = landing(climb, bank, speed, share, sink);
			// She skips two or three times at the most: by then the water has her. One held to a cushion over the water
			// (no attitude of her own) only settles onto it.
			if ((met.kind === "bounce" && bounced >= 2) || (!att && met.kind !== "kiss")) met = { ...met, kind: "firm", keep: 0.9, said: "Down on the water: a firm one" };
			if (met.kind === "bounce" && att) {
				bounced++;
				levelAt(heading, att, Math.min(0.28, 0.08 + 0.08 * met.sink + 0.12 * Math.max(0, share - TOUCH.fast))).multiply(turn.setFromAxisAngle(X, bank));
			} else {
				trim = climb;
				// Put down hard, her nose is slapped down onto the water, and comes back up to her trim.
				rate = -0.12 * met.sink;
			}
			last = met;
			return met;
		},
	};
};
export type Run = ReturnType<typeof createRun>;
