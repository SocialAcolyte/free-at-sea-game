/**
 * The colonist's tug under their own hand: a hull with way on it, a rudder that bites harder the faster it goes,
 * a tow that swings behind on its line, and decks that are bumped off, not passed through.
 * Plain numbers only, so it can be checked outside a browser.
 */
export interface Vec {
	x: number;
	z: number;
}

/** A hull on the water: where it is, the way its bow points (radians, +x toward +z), its way, its rate of turn, and the shove a bump has left it with. */
export interface Hull {
	x: number;
	z: number;
	heading: number;
	speed: number;
	turn: number;
	kx: number;
	kz: number;
}

/** A platform on the line: where it is and how it is moving. */
export interface Towed {
	x: number;
	z: number;
	vx: number;
	vz: number;
}

/** Metres a second at full ahead and full astern; a tow takes this share of both off. */
export const FULL = 3.2;
export const ASTERN = 1.2;
export const LADEN = 0.6;
/** W alone is this much of the throttle; Shift, or the stick pushed right over, is all of it. */
export const CRUISE = 0.7;
/** With Caps Lock on, W is this much: a solar boat's own pace, the throttle her panel keeps up with by day. */
export const SLOW = 0.4;
/** Radians a second with the rudder hard over at speed, and how much of that there is with no way on. */
const TURN = 1.45;
const GRIP = 0.2;
/**
 * How a hull answers: seconds to gather way, to lose it with the engine stopped, to lose it with the engine against
 * it, and for the rudder to bite. Each boat has its own (`VESSELS`); this is a hull of no particular kind.
 */
export interface Response {
	gather: number;
	coast: number;
	brake: number;
	helm: number;
}
export const RESPONSE: Response = { gather: 1.1, coast: 2, brake: 0.7, helm: 0.28 };
/** The tow line, from the post on the afterdeck. */
export const ROPE = 2.2;
const POST = 0.42;
/** How near a tug's middle comes to a deck's, and a tow's to a deck's and to its tug. */
export const TUG_ROOM = 1.45;
export const TOW_ROOM = 1.76;
const TOW_OFF_TUG = 1.5;

const ease = (dt: number, seconds: number) => 1 - Math.exp(-dt / seconds);

/** One frame at the wheel. `throttle` and `rudder` run −1 to 1: astern to ahead, port to starboard. */
export const steer = (hull: Hull, throttle: number, rudder: number, laden: boolean, dt: number, power = 1, agility = 1, answers: Response = RESPONSE) => {
	const t = Math.max(-1, Math.min(1, throttle));
	const top = (t >= 0 ? FULL : ASTERN) * (laden ? LADEN : 1) * power;
	const want = t * top;
	const against = want * hull.speed < 0;
	const seconds = (t === 0 ? answers.coast : against || Math.abs(want) < Math.abs(hull.speed) ? answers.brake : answers.gather) * (laden ? 1.5 : 1);
	hull.speed += (want - hull.speed) * ease(dt, seconds);
	if (t === 0 && Math.abs(hull.speed) < 0.02) hull.speed = 0;
	// The rudder needs water moving past it; going astern it works the other way.
	const grip = GRIP + (1 - GRIP) * Math.min(1, Math.abs(hull.speed) / 1.6);
	const way = hull.speed < -0.05 ? -1 : 1;
	const swing = Math.max(-1, Math.min(1, rudder)) * TURN * agility * grip * way * (laden ? 0.7 : 1);
	hull.turn += (swing - hull.turn) * ease(dt, answers.helm);
	hull.heading += hull.turn * dt;
	// A hard turn scrubs way off.
	hull.speed *= 1 - 0.22 * Math.min(1, Math.abs(hull.turn) / TURN) * dt;
	hull.x += (Math.cos(hull.heading) * hull.speed + hull.kx) * dt;
	hull.z += (Math.sin(hull.heading) * hull.speed + hull.kz) * dt;
	const fade = Math.exp(-dt / 0.45);
	hull.kx *= fade;
	hull.kz *= fade;
};

/** Keeps a hull off everything in `solid`: it is set back to `room` from each, loses the way it had into it and is shoved off. Returns how hard it hit, in metres a second. */
export const fend = (hull: Hull, solid: readonly Vec[], room: number) => {
	let hit = 0;
	for (let pass = 0; pass < 2; pass++) {
		for (const c of solid) {
			const [dx, dz] = [hull.x - c.x, hull.z - c.z];
			const d = Math.hypot(dx, dz);
			if (d >= room) continue;
			const [nx, nz] = d > 1e-3 ? [dx / d, dz / d] : [1, 0];
			hull.x = c.x + nx * room;
			hull.z = c.z + nz * room;
			const [fx, fz] = [Math.cos(hull.heading), Math.sin(hull.heading)];
			const into = -((fx * hull.speed + hull.kx) * nx + (fz * hull.speed + hull.kz) * nz);
			if (into <= 0) continue;
			hit = Math.max(hit, into);
			// Head on, most of the way is lost; a glancing blow slides along.
			const square = Math.abs(fx * nx + fz * nz);
			hull.speed *= 1 - 0.85 * square;
			const shove = Math.min(1.1, into * 0.45);
			hull.kx = nx * shove;
			hull.kz = nz * shove;
		}
	}
	return hit;
};

/** Where the tow line makes fast on a hull. */
export const post = (hull: Hull): Vec => ({ x: hull.x - Math.cos(hull.heading) * POST, z: hull.z - Math.sin(hull.heading) * POST });

/** One frame for a platform on the line: it carries its own way, the line only ever pulls, and it keeps off the tug and the decks. */
export const trail = (tow: Towed, hull: Hull, solid: readonly Vec[], dt: number) => {
	if (dt <= 0) return;
	const fade = Math.exp(-dt / 1.3);
	tow.vx *= fade;
	tow.vz *= fade;
	tow.x += tow.vx * dt;
	tow.z += tow.vz * dt;
	const at = post(hull);
	const [dx, dz] = [at.x - tow.x, at.z - tow.z];
	const d = Math.hypot(dx, dz);
	if (d > ROPE) {
		const [ux, uz] = [dx / d, dz / d];
		const slack = d - ROPE;
		tow.x += ux * slack;
		tow.z += uz * slack;
		// The line comes taut: the platform takes up the tug's way along it.
		const along = tow.vx * ux + tow.vz * uz;
		const pull = Math.min(FULL, slack / dt);
		if (pull > along) {
			tow.vx += ux * (pull - along) * 0.8;
			tow.vz += uz * (pull - along) * 0.8;
		}
	}
	const push = (c: Vec, room: number) => {
		const [ox, oz] = [tow.x - c.x, tow.z - c.z];
		const off = Math.hypot(ox, oz);
		if (off >= room) return;
		const [nx, nz] = off > 1e-3 ? [ox / off, oz / off] : [1, 0];
		tow.x = c.x + nx * room;
		tow.z = c.z + nz * room;
		const into = tow.vx * nx + tow.vz * nz;
		if (into < 0) {
			tow.vx -= nx * into * 1.3;
			tow.vz -= nz * into * 1.3;
		}
	};
	for (const c of solid) push(c, TOW_ROOM);
	push(hull, TOW_OFF_TUG);
};

const POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
/** A heading as a compass bearing in degrees, north being −z, and its point. */
export const bearing = (dx: number, dz: number) => {
	const degrees = (Math.round((Math.atan2(dx, -dz) * 180) / Math.PI) + 360) % 360;
	return { degrees, point: POINTS[Math.round(degrees / 45) % 8] as string };
};

/**
 * The colonist's boats: how much of the tug's speed each makes and how quickly it turns; whether it can take a
 * platform in tow; whether it sails (then its speed is the wind's, by `pointOfSail`); whether it dives; and how it
 * answers (`Response`): a tug is heavy, slow to gather way, long to lose it and slow on the wheel; a jet ski is
 * none of those. What each runs on, and how far that takes her, is in fuel.ts.
 *
 * The skiff is the boat a colonist starts with: an electric outboard on a displacement hull, so she makes a 5 m
 * hull's own speed (1.34 × √16 ft is 5.4 kn) and no more, a little under the tug's.
 *
 * The seaplane is a Cessna 185 on floats: 140 kn flat out and 125 at the cruise against a runabout's 35, four times a
 * speedboat's pace. The game's sea is small, so she is given two and a half times it: 18 units a second flat out
 * (216 m of chart a second: the old chart from edge to edge in a quarter of a minute), 12.6 at the cruise. On the
 * water her floats drag, and she is long gathering way (`answers`: three seconds and 140 m of chart to her lifting
 * speed, flat out); in the air she answers as `FLIGHT.air` says.
 */
export const VESSELS = {
	tug: { name: "Tug", power: 1, turn: 1, tows: true, sails: false, dives: false, flies: false, answers: { gather: 1.8, coast: 3.5, brake: 1.2, helm: 0.45 } },
	dinghy: { name: "Sailboat", power: 1.25, turn: 1.25, tows: false, sails: true, dives: false, flies: false, answers: { gather: 1.4, coast: 2.6, brake: 1, helm: 0.3 } },
	skiff: { name: "Skiff", power: 0.9, turn: 1.5, tows: false, sails: false, dives: false, flies: false, answers: { gather: 0.9, coast: 1.8, brake: 0.6, helm: 0.22 } },
	speedboat: { name: "Speedboat", power: 2.2, turn: 1.3, tows: false, sails: false, dives: false, flies: false, answers: { gather: 1, coast: 2.2, brake: 0.65, helm: 0.2 } },
	jetski: { name: "Jet ski", power: 1.9, turn: 2.3, tows: false, sails: false, dives: false, flies: false, answers: { gather: 0.5, coast: 1, brake: 0.4, helm: 0.12 } },
	sub: { name: "Mini-sub", power: 0.8, turn: 0.9, tows: false, sails: false, dives: true, flies: false, answers: { gather: 1.6, coast: 3, brake: 1.1, helm: 0.4 } },
	plane: { name: "Seaplane", power: 5.625, turn: 1, tows: false, sails: false, dives: false, flies: true, answers: { gather: 6, coast: 2.4, brake: 0.9, helm: 0.3 } },
} as const;
/**
 * A seaplane lifts off at this share of its top speed (a 185 on floats unsticks at 55 kn of its 140: 0.4), climbs and
 * dives as Space and C are held (world units a second: 1,000 ft a minute against 125 kn is one up for twelve along),
 * and sinks back toward the sea if it is let slow below it. In the air (`air`) she gathers speed quicker than on her
 * floats, glides a long way with the throttle shut, and turns at `turn` of what the rudder gives her on the water: a
 * banked turn 250 m across at the cruise, not a boat's swerve.
 */
export const FLIGHT = { lift: 0.4, climb: 1.5, ceiling: 14, sink: 0.6, turn: 0.55, air: { gather: 2.4, coast: 6, brake: 2.2, helm: 0.4 } } as const;
export type VesselId = keyof typeof VESSELS;
/** How fast a sub goes down and comes up (world units a second), and how fast she comes up of herself with the battery flat: the drop weight goes, no power needed. */
export const SUB = { rate: 0.9, blown: 1.2 } as const;

/**
 * What a sail makes of the wind at a heading. `windFrom` is the bearing the wind blows from. Returns the share of
 * full speed (0 head to wind, best on a broad reach), the point of sail, and which side the boom swings to and how
 * far (radians, positive to starboard, +z when the bow points along +x): it goes out on the side away from the wind,
 * and further as the wind comes aft.
 */
export const pointOfSail = (heading: number, windFrom: number) => {
	const off = Math.atan2(Math.sin(windFrom - heading), Math.cos(windFrom - heading));
	const angle = Math.abs(off);
	// Within about forty degrees of the wind the sail only flaps.
	const share = angle < 0.7 ? 0.08 * (angle / 0.7) : angle < 1.1 ? 0.08 + 0.72 * ((angle - 0.7) / 0.4) : angle < 2.4 ? 0.8 + 0.25 * Math.sin(((angle - 1.1) / 1.3) * Math.PI * 0.5) : 1.05 - 0.3 * ((angle - 2.4) / (Math.PI - 2.4));
	const name = angle < 0.7 ? "In irons" : angle < 1.2 ? "Close-hauled" : angle < 1.9 ? "Beam reach" : angle < 2.7 ? "Broad reach" : "Running";
	// The boom goes out on the side away from the wind: in close, right out when running.
	const boom = -Math.sign(off || 1) * (0.15 + 1.25 * Math.min(1, Math.max(0, (angle - 0.6) / 2.3)));
	return { share, name, boom };
};
