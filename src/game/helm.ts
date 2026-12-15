/**
 * The colonist's tug under their own hand: a hull with way on it, a rudder that bites harder the faster it goes,
 * and whatever is built or moored is bumped off, not passed through.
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
	/** The way it is going, where that is not the way its bow points: a hovercraft sliding through a turn. */
	course?: number;
}

/** Metres a second at full ahead and full astern; laden, a hull makes this share of both. */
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
/** How near a tug's middle comes to whatever it is kept off. */
export const TUG_ROOM = 1.45;

const ease = (dt: number, seconds: number) => 1 - Math.exp(-dt / seconds);

/** One frame at the wheel. `throttle` and `rudder` run −1 to 1: astern to ahead, port to starboard. */
export const steer = (hull: Hull, throttle: number, rudder: number, laden: boolean, dt: number, power = 1, agility = 1, answers: Response = RESPONSE, slip = 0) => {
	const t = Math.max(-1, Math.min(1, throttle));
	const top = (t >= 0 ? FULL : ASTERN) * (laden ? LADEN : 1) * power;
	const want = t * top;
	const against = want * hull.speed < 0;
	const seconds = (t === 0 ? answers.coast : against || Math.abs(want) < Math.abs(hull.speed) ? answers.brake : answers.gather) * (laden ? 1.5 : 1);
	hull.speed += (want - hull.speed) * ease(dt, seconds);
	if (t === 0 && Math.abs(hull.speed) < 0.02) hull.speed = 0;
	// The rudder needs water moving past it; going astern it works the other way. A hovercraft's vanes are in the
	// fan's own wash, and bite as well standing as going.
	const grip = slip > 0 ? 1 : GRIP + (1 - GRIP) * Math.min(1, Math.abs(hull.speed) / 1.6);
	const way = hull.speed < -0.05 ? -1 : 1;
	const swing = Math.max(-1, Math.min(1, rudder)) * TURN * agility * grip * way * (laden ? 0.7 : 1);
	hull.turn += (swing - hull.turn) * ease(dt, answers.helm);
	hull.heading += hull.turn * dt;
	// A hard turn scrubs way off.
	hull.speed *= 1 - 0.22 * Math.min(1, Math.abs(hull.turn) / TURN) * dt;
	// A craft that slides goes the way it was going, and comes round to its bow only slowly: on a cushion of air
	// there is no keel to bite.
	if (slip > 0) {
		const off = Math.atan2(Math.sin(hull.heading - (hull.course ?? hull.heading)), Math.cos(hull.heading - (hull.course ?? hull.heading)));
		hull.course = (hull.course ?? hull.heading) + off * ease(dt, slip);
	} else hull.course = hull.heading;
	hull.x += (Math.cos(hull.course) * hull.speed + hull.kx) * dt;
	hull.z += (Math.sin(hull.course) * hull.speed + hull.kz) * dt;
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

const POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
/** A heading as a compass bearing in degrees, north being −z, and its point. */
export const bearing = (dx: number, dz: number) => {
	const degrees = (Math.round((Math.atan2(dx, -dz) * 180) / Math.PI) + 360) % 360;
	return { degrees, point: POINTS[Math.round(degrees / 45) % 8] as string };
};

/**
 * How a craft flies, once it is off the water: the share of its top speed it lifts off at (none for an airship, which
 * rises on its gas), how fast it climbs and sinks (world units a second), how high it may go, the share of the water's
 * rate of turn it turns at in the air, and how it answers there. `ceiling` is the craft's own service ceiling, in
 * world units of 12 m (the seaplane's 5,200 m, the Be-12's and Be-200's 8,000 m, a blimp's 3,000 m). A ground-effect
 * craft's `ceiling` is counted from the surface under it instead: it rides a cushion of air between wings and water.
 */
export interface Flight {
	lift: number;
	climb: number;
	ceiling: number;
	sink: number;
	turn: number;
	air: Response;
	ground?: boolean;
}
/**
 * What kind of craft each is, and how it handles: how much of the tug's speed it makes and how quickly it turns; whether
 * it sails (then its speed is the wind's, by `pointOfSail`), dives, flies (lifting off at speed), floats in the air
 * (an airship, which rises and hovers at any speed), or hovers (a hovercraft, which goes over land as well as water);
 * how it answers (`Response`), and, for a craft that slides, `slip`: the seconds its way takes to follow its bow.
 */
export interface VesselSpec {
	name: string;
	power: number;
	turn: number;
	sails: boolean;
	dives: boolean;
	flies: boolean;
	floats: boolean;
	hovers: boolean;
	answers: Response;
	flight?: Flight;
	slip?: number;
	/** Scoops the sea up as it skims, and lets it go as a curtain of water: the Be-200. */
	scoops?: boolean;
	/** How many crates it carries (cargo by air): slung under an airship, in a flying boat's hull, on a hover ferry's deck. */
	holds?: number;
}

/**
 * A seaplane lifts off at this share of its top speed (a 185 on floats unsticks at 55 kn of its 140: 0.4), climbs and
 * dives as Space and C are held (world units a second: 1,000 ft a minute against 125 kn is one up for twelve along),
 * and sinks back toward the sea if it is let slow below it. In the air (`air`) she gathers speed quicker than on her
 * floats, glides a long way with the throttle shut, and turns at `turn` of what the rudder gives her on the water: a
 * banked turn 250 m across at the cruise, not a boat's swerve.
 */
export const FLIGHT: Flight = { lift: 0.4, climb: 1.5, ceiling: 433, sink: 0.6, turn: 0.55, air: { gather: 2.4, coast: 6, brake: 2.2, helm: 0.4 } };

const BOAT = { sails: false, dives: false, flies: false, floats: false, hovers: false } as const;
/**
 * The colonist's boats: how much of the tug's speed each makes and how quickly it turns; whether it sails (then its speed is the wind's, by `pointOfSail`); whether it dives; and how it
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
 *
 * The aircraft after her are given their speeds on a gentler slope, for the sea is small: each knot over the 185's
 * 140 counts for a third of one, so the fastest is not more than half as fast again as she is.
 *
 *  - The Beriev MBR-2 (1931), the first Soviet flying boat built in numbers: 1,365 of them, wooden-hulled, one M-17
 *    pusher over the wing; 108 kn flat out, a ceiling of 4,400 m, and slow to climb. The first and cheapest.
 *  - The Be-12 Chayka ("gull", for its wing): two 5,180 shp Ivchenko AI-20D turboprops high on the kinks of the wing,
 *    286 kn, which set 42 records for amphibians; the PS is the rescue one. Quick on the climb.
 *  - The Be-200 Altair: two D-436TP jets over the wing roots, 378 kn, the fastest amphibian flying. It scoops 12 t of
 *    water in 14 s of skimming at 90 to 100 kn (`scoops`) and lets it go over a fire in under a second.
 *  - The Lun, the "Caspian Sea Monster": a 380 t ekranoplan on eight NK-87 turbofans, 297 kn, flying 1 to 5 m over
 *    the sea in ground effect; she cannot climb out of it (`ceiling` is from the surface) and turns as wide as a ship.
 *  - The blimp, like an American Blimp A-60+: 39 m long, two 80 hp engines, 45 kn, a pilot and a few aboard. Rises
 *    on its helium at any speed and hangs where it is; the wind carries it.
 *  - The SSSR-V6 Osoaviakhim (1934), Nobile's semi-rigid and the largest Soviet airship: 104.5 m, three 265 hp
 *    Maybach engines, 61 kn, and a record 130 h 27 min aloft in 1937. Ponderous on the helm, and it carries.
 *  - A sport hovercraft, as a Universal Hovercraft UH-12T: 4.5 m, one lift-and-thrust fan, 35 kn over water, sand
 *    or ice alike. It slides: the way it is going follows the bow only slowly.
 *  - The Saunders-Roe SR.N6: 14.8 m, a 1,050 shp Gnome turbine, 30 kn at the cruise and 52 flat out over calm
 *    water, 38 passengers. The hover ferry: heavier, steadier, and it carries.
 */
const SPECS = {
	tug: { ...BOAT, name: "Tug", power: 1, turn: 1, answers: { gather: 1.8, coast: 3.5, brake: 1.2, helm: 0.45 } },
	dinghy: { ...BOAT, name: "Sailboat", power: 1.25, turn: 1.25, sails: true, answers: { gather: 1.4, coast: 2.6, brake: 1, helm: 0.3 } },
	skiff: { ...BOAT, name: "Skiff", power: 0.9, turn: 1.5, answers: { gather: 0.9, coast: 1.8, brake: 0.6, helm: 0.22 } },
	speedboat: { ...BOAT, name: "Speedboat", power: 2.2, turn: 1.3, answers: { gather: 1, coast: 2.2, brake: 0.65, helm: 0.2 } },
	jetski: { ...BOAT, name: "Jet ski", power: 1.9, turn: 2.3, answers: { gather: 0.5, coast: 1, brake: 0.4, helm: 0.12 } },
	sub: { ...BOAT, name: "Mini-sub", power: 0.8, turn: 0.9, dives: true, answers: { gather: 1.6, coast: 3, brake: 1.1, helm: 0.4 } },
	plane: { ...BOAT, name: "Seaplane", power: 5.625, turn: 1, flies: true, answers: { gather: 6, coast: 2.4, brake: 0.9, helm: 0.3 }, holds: 1 },
	mbr2: { ...BOAT, name: "MBR-2", power: 4.35, turn: 0.95, flies: true, answers: { gather: 5.5, coast: 2.6, brake: 1, helm: 0.34 }, flight: { ...FLIGHT, climb: 1.1, ceiling: 367, turn: 0.6 }, holds: 2 },
	be12: { ...BOAT, name: "Be-12 Chayka", power: 7.1, turn: 0.85, flies: true, answers: { gather: 6.5, coast: 3, brake: 1.3, helm: 0.42 }, flight: { lift: 0.38, climb: 2.4, ceiling: 667, sink: 0.7, turn: 0.5, air: { gather: 2.8, coast: 7, brake: 2.6, helm: 0.45 } }, holds: 3 },
	be200: { ...BOAT, name: "Be-200", power: 8.2, turn: 0.8, flies: true, scoops: true, answers: { gather: 7, coast: 3.2, brake: 1.4, helm: 0.46 }, flight: { lift: 0.36, climb: 2.8, ceiling: 667, sink: 0.8, turn: 0.48, air: { gather: 3, coast: 7.5, brake: 2.8, helm: 0.48 } }, holds: 3 },
	lun: { ...BOAT, name: "Lun", power: 8, turn: 0.5, flies: true, answers: { gather: 8, coast: 4, brake: 1.8, helm: 0.7 }, flight: { lift: 0.42, climb: 0.7, ceiling: 0.45, sink: 0.5, turn: 0.42, ground: true, air: { gather: 3.4, coast: 8, brake: 3, helm: 0.8 } }, holds: 6 },
	blimp: { ...BOAT, name: "Blimp", power: 1.55, turn: 0.8, floats: true, answers: { gather: 2.4, coast: 4.5, brake: 2, helm: 0.75 }, flight: { lift: 0, climb: 1.1, ceiling: 250, sink: 0, turn: 1, air: { gather: 2.4, coast: 4.5, brake: 2, helm: 0.75 } }, holds: 2 },
	v6: { ...BOAT, name: "SSSR-V6", power: 1.95, turn: 0.45, floats: true, answers: { gather: 4.5, coast: 9, brake: 3.6, helm: 1.3 }, flight: { lift: 0, climb: 0.75, ceiling: 208, sink: 0, turn: 1, air: { gather: 4.5, coast: 9, brake: 3.6, helm: 1.3 } }, holds: 8 },
	hover: { ...BOAT, name: "Hovercraft", power: 2.05, turn: 1.7, hovers: true, slip: 0.85, answers: { gather: 0.8, coast: 2.8, brake: 1.3, helm: 0.18 } },
	srn6: { ...BOAT, name: "SR.N6", power: 2.4, turn: 0.95, hovers: true, slip: 1.35, answers: { gather: 1.7, coast: 4.2, brake: 2.1, helm: 0.5 }, holds: 4 },
} satisfies Record<string, VesselSpec>;
export type VesselId = keyof typeof SPECS;
export const VESSELS: Readonly<Record<VesselId, VesselSpec>> = SPECS;
/** How a craft flies or floats in the air: its own, or the seaplane's. */
export const flightOf = (id: VesselId) => VESSELS[id].flight ?? FLIGHT;
/** Whether a craft leaves the water: an aeroplane, a flying boat, an ekranoplan or an airship. */
export const airborne = (id: VesselId) => VESSELS[id].flies || VESSELS[id].floats;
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
