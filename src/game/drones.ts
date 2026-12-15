/**
 * Builder drones: small ROVs that build under the water, where no hand can. A part wanted under the water is marked
 * (the game keeps the mark as a blueprint and holds its cost); a drone leaves its dock, takes the part on at the
 * supply point by the starter raft, swims it to its cell and assembles it there, then goes on to the next. More drones
 * build faster, more docks reach further, and now and then a squid takes one, which then lies on the seabed as
 * salvage.
 *
 * Nothing here draws (droneView.ts has the models) and nothing here knows the game: it is told the docks, the seabed,
 * the power and the night each step, and says what happened. Places are in the town's frame over the still sea, as
 * blocks.ts has them: x and z across the water, y up from the water's own level, one unit 12 m.
 */
import { BLOCK, type Cell, DECK_Y, type PartCost, RISE, type Slot } from "./blocks";

/**
 * A drone: how fast it swims (units a second; a colonist walks at 0.66) and turns, seconds to assemble a part, to take
 * one away and to lift a wreck, parts carried a trip, seconds to take them on, seconds out on a charge and seconds at
 * the dock to fill it again on full power, how far from its dock it works, drones a dock houses, how many a new base
 * has, the most there can be, how far apart the parts of one trip may be, and how far off its cell it hovers to work.
 */
export const DRONES = { speed: 0.55, turn: 2.6, work: 5, strip: 3, lift: 3, carry: 3, load: 1.2, charge: 300, recharge: 25, reach: 14, berths: 4, start: 1, most: 16, cluster: 4, stand: 0.15 } as const;
/** What another drone costs: steel off the wreck for its frame, and ore cast for its thrusters and lamps. */
export const DRONE_COST: PartCost = { items: [["scrap", 6], ["ore", 2]] };
/** What learning does for them: how much faster with tuned thrusters, parts a trip with a rack, and the squid's odds with floodlights. */
export const KNACKS = { thrust: 1.4, rack: 5, lamps: 0.5 } as const;
/**
 * The squid: its odds a second on one drone working alone in the shallows by day beside the base; seconds the sea is
 * left alone after one has come; how far off it is first seen, and how fast it comes; seconds it inks, seconds it
 * holds a drone before the drone is wrecked, seconds it takes to be gone; the odds a shock plate throws it off; how
 * near a swimmer's blow or a boat sends it away; the scrap a wreck gives; and how fast a wreck sinks.
 */
export const SQUID = { base: 1 / 3000, rest: 150, far: 7, pace: 0.95, ink: 1.5, grab: 6, flee: 5, shock: 0.6, scare: 1.6, scrap: 3, sink: 0.4 } as const;

/** What a part is, apart from where: enough to build it when its turn comes. */
export interface PartSpec {
	id: string;
	turn: number;
	colour: number;
	style: number;
	pass: boolean;
}
/** One thing asked of the drones: a part to build in a cell, one to take out of it, or a wreck to bring up. */
export interface Job {
	id: number;
	kind: "put" | "take" | "salvage";
	at: Cell;
	slot: Slot;
	/** The structure the cell is in (works.ts): 0, the base's own grid, unless said. */
	s: number;
	part: PartSpec | null;
	/** What was paid when it was marked: given back if the mark is taken away. */
	cost: PartCost;
	/** The middle of the work, in the town's frame. */
	x: number;
	y: number;
	z: number;
	/** The drone that has taken it on, or -1. */
	by: number;
	/** Seconds of work still to do, once a drone is at it. */
	left: number;
}
export type DroneState = "docked" | "fetch" | "load" | "carry" | "work" | "home" | "held";
export interface Drone {
	id: number;
	/** The dock it lives at, by the dock's key. */
	dock: string;
	x: number;
	y: number;
	z: number;
	heading: number;
	pitch: number;
	/** How far it is banked into the turn it is making (radians, starboard side down positive). */
	roll: number;
	/** How fast it is turning (radians a second): a turn is gathered and eased out of, never begun or ended at once. */
	turn: number;
	/** Its way through the water (units a second), and how fast that is. */
	vx: number;
	vy: number;
	vz: number;
	speed: number;
	state: DroneState;
	/** 0 flat to 1 full. */
	charge: number;
	/** The jobs it has on, in the order it will do them. */
	load: number[];
	t: number;
	/** The manipulator: 0 folded to 1 reached out. */
	arm: number;
	/** 0 to 1: a squid is on it, and its lamps stutter. */
	fear: number;
	/** Whether it came home flat, and waits for a full charge. */
	spent: boolean;
	/** Whether it has parts slung under it. */
	cargo: boolean;
}
export interface Dock {
	key: string;
	x: number;
	y: number;
	z: number;
	/** Where its drones hang, if not under its point: the starter raft's cradle is a little to one side of its middle. */
	cradle?: { x: number; z: number };
}
export interface Squid {
	x: number;
	y: number;
	z: number;
	heading: number;
	pitch: number;
	state: "stalk" | "ink" | "grab" | "flee";
	target: number;
	t: number;
	speed: number;
}
export interface Wreck {
	x: number;
	y: number;
	z: number;
	scrap: number;
	heading: number;
	/** Whether it has come to rest on the seabed. */
	down: boolean;
	job: number;
}
/** What the drones go by this step. */
export interface Env {
	docks: readonly Dock[];
	/** Where parts are taken on: the foot of the starter raft. */
	supply: { x: number; y: number; z: number };
	/** The seabed's height at a point of the town's frame. */
	floor: (x: number, z: number) => number;
	/** How much of the power the docks ask for there is, 0 to 1: they charge that much slower without it. */
	power: number;
	/** 0 by day to 1 at night. */
	night: number;
	knacks: { thrust?: boolean; rack?: boolean; lamps?: boolean; shock?: boolean };
	rand: () => number;
	/** No squid come (the tests, and a world that asks for none). */
	calm?: boolean;
	/** How many times faster than their pace they work and swim (Creative). */
	pace?: number;
	/** Whether a point is open water: not inside something built, or something standing on the seabed. They hover and swim only where it is. */
	clear?: (x: number, y: number, z: number) => boolean;
}
export type Happened =
	| { type: "built"; job: Job }
	| { type: "took"; job: Job }
	| { type: "salvaged"; scrap: number; x: number; y: number; z: number }
	| { type: "squid"; stage: "near" | "ink" | "grab" | "shock" | "wreck" | "off"; drone: number; x: number; y: number; z: number };

export type JobSave = [kind: string, x: number, y: number, z: number, slot: string, part: [string, number, number, number, number] | null, items: [string, number][], credits: number, s?: number];
/* A job's `credits` is written as nought and not read: it is kept so saves from when parts cost credits load as they were. */
export interface FleetSave {
	owned: number;
	charge: number[];
	jobs: JobSave[];
	wrecks: [number, number, number, number][];
	/** Seconds since a squid last came. */
	quiet: number;
}

/**
 * Whether a cell is under the water, all of it: its head below the water's own level. Parts there are the drones' to
 * build. The storey that lies across the waterline is still within an arm's reach, and is built by hand.
 */
export const drowned = (at: Cell) => DECK_Y + (at[1] + 1) * RISE < 0;
/** The middle of a cell, in the town's frame. */
export const middleOf = (at: Cell) => ({ x: (at[0] + 0.5) * BLOCK, y: DECK_Y + (at[1] + 0.5) * RISE, z: (at[2] + 0.5) * BLOCK });
/**
 * The lowest storey a cell can be at over a seabed at `floor`: its foot clear of the sand by at least a fifth of a
 * storey (the seabed as drawn is not quite the seabed as reckoned, and boards laid any nearer would lie in it), and
 * so by less than a storey and a fifth. What stands there is stood on piles (game.ts `footings`).
 */
export const bedStorey = (floor: number) => Math.ceil((floor - DECK_Y) / RISE + 0.2);

/**
 * The odds a second that a squid takes an interest in one drone out of its dock. `depth` is how far under the water
 * it is and `far` how far from the base across the water, both in units (12 m); `night` 0 by day to 1; `near` the
 * other drones within a few lengths of it; `lamps` whether the fleet carries floodlights. Deeper, darker and further
 * out is worse; company and light are better.
 */
export const squidRisk = ({ depth, night, far, near, lamps }: { depth: number; night: number; far: number; near: number; lamps: boolean }) =>
	SQUID.base * (0.4 + Math.min(Math.max(depth, 0), 12) / 4) * (1 + 1.5 * Math.min(Math.max(night, 0), 1)) * (1 + Math.min(Math.max(far, 0), 20) / 8) * 0.6 ** Math.min(Math.max(near, 0), 3) * (lamps ? KNACKS.lamps : 1);

/**
 * The jobs one drone takes on a trip, in the order it does them: the nearest to `from` first, then whichever is nearest
 * the last, as many as it carries, none further than `cluster` from the first. Jobs already taken are left alone.
 */
export const pickLoad = (jobs: readonly Job[], from: { x: number; y: number; z: number }, carry: number, cluster: number = DRONES.cluster, ok: (job: Job) => boolean = () => true): Job[] => {
	const open = jobs.filter((job) => job.by < 0 && ok(job));
	const picked: Job[] = [];
	let at = from;
	while (picked.length < carry && open.length) {
		let [best, bestD] = [-1, Infinity];
		open.forEach((job, n) => {
			const d = Math.hypot(job.x - at.x, job.y - at.y, job.z - at.z);
			const first = picked[0];
			if (first && Math.hypot(job.x - first.x, job.y - first.y, job.z - first.z) > cluster) return;
			if (d < bestD) [best, bestD] = [n, d];
		});
		const job = open[best];
		if (!job) break;
		open.splice(best, 1);
		picked.push(job);
		at = job;
	}
	return picked;
};

const turnTo = (from: number, to: number, most: number) => {
	const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
	return from + Math.max(-most, Math.min(most, d));
};
const round = (v: number) => Math.round(v * 1000) / 1000;
/** An angle brought into -π to π. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/**
 * How a drone handles: how hard it turns onto a heading (a second's turn for each radian off it) and how quickly a
 * turn is gathered or let go of (radians a second, a second); how fast it goes across, at most, while it still faces
 * away from where it goes (its share of full speed); how hard its thrusters push at full speed (units a second, a
 * second), how readily its way comes round to what it wants (a second), and how gently it starts from a stop (its
 * share of that push, until it is going this fast); and how far it banks into a turn, at most, and for how much turn
 * and way.
 */
export const HANDLING = { yaw: 2.5, spin: 7, crab: 0.35, accel: 1.6, grip: 3.5, soft: 0.3, under: 0.15, bank: 0.35, lean: 0.45 } as const;

export const createFleet = (saved?: FleetSave | null) => {
	let owned = Math.max(0, Math.min(DRONES.most, Math.floor(saved?.owned ?? DRONES.start)));
	let nextId = 1;
	let time = 0;
	/** When a squid last came: the sea is left alone for a while after. */
	let lastSquid = -(saved?.quiet ?? 0);
	const jobs = new Map<number, Job>();
	const drones: Drone[] = [];
	const wrecks: Wreck[] = [];
	let squid: Squid | null = null;
	/** What has happened outside a step, to be said with the next. */
	const owed: Happened[] = [];
	const spare = [...(saved?.charge ?? [])];

	const addJob = (kind: Job["kind"], at: Cell, slot: Slot, part: PartSpec | null, cost: PartCost, where?: { x: number; y: number; z: number }, s = 0): Job => {
		const mid = where ?? middleOf(at);
		const job: Job = { id: nextId++, kind, at, slot, s, part, cost, x: mid.x, y: mid.y, z: mid.z, by: -1, left: kind === "put" ? DRONES.work : kind === "take" ? DRONES.strip : DRONES.lift };
		jobs.set(job.id, job);
		return job;
	};
	for (const [kind, x, y, z, slot, part, items, , s] of saved?.jobs ?? []) {
		if (kind !== "put" && kind !== "take") continue;
		// A job in a structure other than the first is put where it is by whoever knows the structures (`place`).
		addJob(kind, [x, y, z], slot as Slot, part ? { id: part[0], turn: part[1], colour: part[2], style: part[3], pass: !!part[4] } : null, { items: items as PartCost["items"] }, undefined, Number.isInteger(s) ? (s as number) : 0);
	}
	for (const [x, y, z, scrap] of saved?.wrecks ?? []) wrecks.push({ x, y, z, scrap, heading: x * 7 + z * 3, down: false, job: -1 });

	/** Lets go of whatever a drone had on: its jobs are anybody's again. */
	const release = (drone: Drone) => {
		for (const id of drone.load) {
			const job = jobs.get(id);
			if (job) job.by = -1;
		}
		drone.load = [];
	};
	/** As many drones as are owned and have a berth, each at a dock that still stands; one whose dock has gone moves to another. */
	const house = (env: Env) => {
		const room = new Map<string, number>(env.docks.map((dock) => [dock.key, DRONES.berths]));
		for (const drone of drones) {
			const left = room.get(drone.dock);
			if (left !== undefined && left > 0) room.set(drone.dock, left - 1);
			else drone.dock = "";
		}
		const berth = (near: { x: number; y: number; z: number }) => env.docks.filter((dock) => (room.get(dock.key) ?? 0) > 0).sort((a, b) => Math.hypot(a.x - near.x, a.y - near.y, a.z - near.z) - Math.hypot(b.x - near.x, b.y - near.y, b.z - near.z))[0];
		for (let n = drones.length - 1; n >= 0; n--) {
			const drone = drones[n];
			if (!drone || drone.dock) continue;
			const dock = berth(drone);
			if (dock) {
				drone.dock = dock.key;
				room.set(dock.key, (room.get(dock.key) ?? 1) - 1);
			} else if (drone.state !== "held") {
				// Nowhere to live: it is laid up until there is a berth again.
				release(drone);
				spare.unshift(drone.charge);
				drones.splice(n, 1);
			}
		}
		while (drones.length < owned) {
			const dock = berth(env.supply);
			if (!dock) break;
			room.set(dock.key, (room.get(dock.key) ?? 1) - 1);
			const k = drones.filter((d) => d.dock === dock.key).length;
			// Launched square in its bay, as it lies there.
			drones.push({ id: nextId++, dock: dock.key, ...berthAt(dock, k), heading: 0, pitch: 0, roll: 0, turn: 0, vx: 0, vy: 0, vz: 0, speed: 0, state: "docked", charge: Math.max(0, Math.min(1, spare.shift() ?? 1)), load: [], t: 0, arm: 0, fear: 0, spent: false, cargo: false });
		}
	};
	/** Where the drone in a dock's `k`th berth hangs: under it (or its cradle), one at each corner. */
	const berthAt = (dock: Dock, k: number) => {
		const at = dock.cradle ?? dock;
		return { x: at.x + (k % 2 ? 0.06 : -0.06), y: dock.y - 0.05 - 0.05 * Math.floor(k / 4), z: at.z + (k % 4 < 2 ? 0.06 : -0.06) };
	};
	const dockOf = (drone: Drone, env: Env) => env.docks.find((dock) => dock.key === drone.dock);
	const inReach = (job: { x: number; y: number; z: number }, dock: Dock) => Math.hypot(job.x - dock.x, job.y - dock.y, job.z - dock.z) <= DRONES.reach;
	/** Where a drone hovers to work on a job: off its cell on the side the parts come from, clear of the seabed. */
	const standAt = (job: Job, env: Env) => {
		if (job.kind === "salvage") return { x: job.x, y: job.y + 0.07, z: job.z, face: 0 };
		const [dx, dz] = [env.supply.x - job.x, env.supply.z - job.z];
		const d = Math.hypot(dx, dz);
		const [ux, uz] = d > 1e-3 ? [dx / d, dz / d] : [1, 0];
		// On the side the parts come from if the water is open there; failing that on either hand, or the far side.
		const sides = [[ux, uz], [-uz, ux], [uz, -ux], [-ux, -uz]] as const;
		const at = (sx: number, sz: number) => {
			const [x, z] = [job.x + sx * DRONES.stand, job.z + sz * DRONES.stand];
			return { x, y: Math.max(job.y, env.floor(x, z) + 0.06), z, face: Math.atan2(-sz, -sx) };
		};
		for (const [sx, sz] of sides) {
			const spot = at(sx, sz);
			if (!env.clear || env.clear(spot.x, spot.y, spot.z)) return spot;
		}
		return at(ux, uz);
	};
	/** Which way, up (1) or down (-1), each drone that has met something in its way is going round it. */
	const detours = new Map<number, number>();
	/**
	 * Turns a drone toward a heading (or, `to` null, out of whatever turn it is in): the turn is gathered and let go of
	 * gradually, never begun or stopped at once, and comes round onto the heading without swinging past it.
	 */
	const steer = (drone: Drone, to: number | null, dt: number) => {
		const want = to === null ? 0 : Math.max(-DRONES.turn, Math.min(DRONES.turn, wrap(to - drone.heading) * HANDLING.yaw));
		drone.turn += Math.max(-HANDLING.spin * dt, Math.min(HANDLING.spin * dt, want - drone.turn));
		drone.heading += drone.turn * dt;
	};
	/** Lays a drone level again: out of its bank, its nose up or down to level, and (`still`) its way taken off it. */
	const settleDrone = (drone: Drone, dt: number, still: boolean) => {
		const k = Math.min(1, 4 * dt);
		drone.roll -= drone.roll * k;
		drone.pitch -= drone.pitch * k;
		if (still) [drone.vx, drone.vy, drone.vz, drone.speed] = [0, 0, 0, 0];
	};
	/**
	 * Swims a drone toward a point, as a small ROV is flown: its way gathered gently from a stop and eased off as it
	 * comes up; turned to face where it goes (and going on slowly until it nearly does); banked into its turns; nose
	 * up or down as it climbs or dives; and round what stands in its way before it gets there, not by stops and starts
	 * against it. `face`, a heading to hold instead (at its work, it faces the work). How far it still has to go.
	 */
	const swim = (drone: Drone, tx: number, ty: number, tz: number, most: number, dt: number, env: Env, face: number | null = null) => {
		const [dx, dy, dz] = [tx - drone.x, ty - drone.y, tz - drone.z];
		const dist = Math.hypot(dx, dy, dz);
		const flat = Math.hypot(dx, dz);
		// It faces the way it goes; once nearly there (where a hand's breadth off swings the way to it about) it holds its heading.
		const along = flat > 0.05 ? Math.atan2(dz, dx) : null;
		steer(drone, face ?? along, dt);
		// The way it would go: straight there, or round what stands in its way. It looks a little ahead for that, and the
		// faster it goes the further: along level past it, or over or under it until it can. Over or under is kept to once
		// chosen (under, if where it is going is lower or the top of the sea is near), and turned about only when that way
		// is shut: a room hung under a deck is gone under, a dome on the seabed gone over. (Close in, it is the work itself,
		// and it goes to it. Unless where it is going is itself shut in, by something built round the work since: then it
		// goes straight there.)
		const open = env.clear?.(tx, ty, tz) ? env.clear : undefined;
		let [ux, uy, uz] = dist > 1e-6 ? [dx / dist, dy / dist, dz / dist] : [0, 0, 0];
		const ahead = 0.04 + drone.speed * 0.6;
		/** Whether the water is open a way (a unit vector) from where it is: close by, half the look ahead, and all of it. */
		const clearWay = (wx: number, wy: number, wz: number) => [0.025, ahead * 0.5, ahead].every((d) => !!open?.(drone.x + wx * d, drone.y + wy * d, drone.z + wz * d));
		const room = (way: number) => {
			const y = drone.y + way * ahead;
			return y < -0.05 && y > env.floor(drone.x, drone.z) + 0.06 && clearWay(0, way, 0);
		};
		if (open && dist > 0.3) {
			if (clearWay(ux, uy, uz)) detours.delete(drone.id);
			else if (flat > 1e-4 && clearWay(dx / flat, 0, dz / flat)) [ux, uy, uz] = [dx / flat, 0, dz / flat];
			else {
				let way = detours.get(drone.id) ?? (dy < 0 || drone.y > -0.15 ? -1 : 1);
				if (!room(way)) way = -way;
				if (room(way)) {
					detours.set(drone.id, way);
					[ux, uy, uz] = [0, way, 0];
				}
			}
		}
		// How fast it would go: easing off as it comes up, and slowly across while it is still turning to face the way.
		const want = dist > 1e-5 ? Math.min(most, dist * 2.2 + 0.03) : 0;
		const square = along === null || face !== null ? 1 : HANDLING.crab + (1 - HANDLING.crab) * Math.max(0, Math.cos(wrap(along - drone.heading)));
		const [wx, wy, wz] = [ux * want * square, uy * want, uz * want * square];
		// Its way comes round to that smoothly: gently from a stop, harder once under way, never past what its thrusters give.
		const strong = (HANDLING.accel * most) / DRONES.speed;
		let [ax, ay, az] = [(wx - drone.vx) * HANDLING.grip, (wy - drone.vy) * HANDLING.grip, (wz - drone.vz) * HANDLING.grip];
		const pull = Math.hypot(ax, ay, az);
		const cap = strong * (HANDLING.soft + (1 - HANDLING.soft) * Math.min(1, drone.speed / HANDLING.under));
		if (pull > cap) [ax, ay, az] = [(ax * cap) / pull, (ay * cap) / pull, (az * cap) / pull];
		drone.vx += ax * dt;
		drone.vy += ay * dt;
		drone.vz += az * dt;
		// Never into what is built: what would take it in is taken off its way, and it slides along the face instead.
		const [nx, ny, nz] = [drone.x + drone.vx * dt, drone.y + drone.vy * dt, drone.z + drone.vz * dt];
		if (dist <= 0.3 || !open || open(nx, ny, nz)) [drone.x, drone.y, drone.z] = [nx, ny, nz];
		else if (open(nx, drone.y, nz)) {
			[drone.x, drone.z] = [nx, nz];
			drone.vy = 0;
		} else if (open(drone.x, ny, drone.z)) {
			drone.y = ny;
			[drone.vx, drone.vz] = [0, 0];
		} else [drone.x, drone.y, drone.z] = [nx, ny, nz];
		// Nor out of the water, nor into the seabed.
		const [top, bed] = [-0.03, env.floor(drone.x, drone.z) + 0.05];
		if (drone.y > top || drone.y < bed) {
			drone.y = Math.min(top, Math.max(drone.y, bed));
			drone.vy = 0;
		}
		drone.speed = Math.hypot(drone.vx, drone.vy, drone.vz);
		// Banked into its turn, more the faster it goes; nose up as it climbs and down as it dives.
		const bank = Math.max(-HANDLING.bank, Math.min(HANDLING.bank, drone.turn * Math.hypot(drone.vx, drone.vz) * HANDLING.lean));
		const tip = drone.speed > 1e-3 ? Math.max(-0.6, Math.min(0.6, Math.asin(Math.max(-1, Math.min(1, drone.vy / drone.speed))))) * Math.min(1, drone.speed / 0.2) : 0;
		const k = Math.min(1, 4 * dt);
		drone.roll += (bank - drone.roll) * k;
		drone.pitch += (tip - drone.pitch) * k;
		return Math.hypot(tx - drone.x, ty - drone.y, tz - drone.z);
	};
	/** Has a drone take on what it will do next, if anything in reach of its dock is waiting. */
	const takeOn = (drone: Drone, env: Env) => {
		const dock = dockOf(drone, env);
		if (!dock) return false;
		const carry = env.knacks.rack ? KNACKS.rack : DRONES.carry;
		const load = pickLoad([...jobs.values()], env.supply, carry, DRONES.cluster, (job) => inReach(job, dock));
		if (!load.length) return false;
		for (const job of load) job.by = drone.id;
		drone.load = load.map((job) => job.id);
		// Parts are taken on at the raft; what is only to be taken away or brought up needs nothing carried out.
		drone.state = load.some((job) => job.kind === "put") ? "fetch" : "carry";
		return true;
	};
	const live = (drone: Drone, dt: number, env: Env, out: Happened[]) => {
		const pace = env.pace ?? 1;
		const flat = drone.charge <= 0;
		const most = DRONES.speed * (env.knacks.thrust ? KNACKS.thrust : 1) * (flat ? 0.5 : 1) * pace;
		drone.fear = Math.max(0, drone.fear - dt * 0.5);
		if (drone.state !== "docked" && drone.state !== "held") drone.charge = Math.max(0, drone.charge - dt / DRONES.charge);
		if (drone.state !== "work") drone.arm = Math.max(0, drone.arm - dt * 2);
		// Jobs taken away while it was on its way are dropped from what it has on.
		drone.load = drone.load.filter((id) => jobs.has(id));
		drone.cargo = (drone.state === "carry" || drone.state === "work") && drone.load.some((id) => jobs.get(id)?.kind === "put");
		const dock = dockOf(drone, env);
		if (drone.state === "docked") {
			if (dock) {
				const at = berthAt(dock, drones.filter((d) => d.dock === drone.dock).indexOf(drone));
				drone.x += (at.x - drone.x) * Math.min(1, 3 * dt);
				drone.y += (at.y - drone.y) * Math.min(1, 3 * dt);
				drone.z += (at.z - drone.z) * Math.min(1, 3 * dt);
			}
			settleDrone(drone, dt, true);
			// Berthed, it lies square in its bay of the cradle, bow to +x.
			steer(drone, 0, dt);
			drone.charge = Math.min(1, drone.charge + (dt * Math.max(0.15, Math.min(1, env.power)) * pace) / DRONES.recharge);
			if (drone.charge >= 0.999) drone.spent = false;
			if (drone.spent || drone.charge < 0.35 || takeOn(drone, env)) return;
			// Nothing in reach of this dock: once a second it looks for work in reach of another with a berth free, and moves there.
			drone.t -= dt;
			if (drone.t > 0 || !jobs.size) return;
			drone.t = 1;
			const open = [...jobs.values()].filter((job) => job.by < 0);
			const other = env.docks.find((one) => one.key !== drone.dock && drones.filter((d) => d.dock === one.key).length < DRONES.berths && open.some((job) => inReach(job, one)));
			if (other) [drone.dock, drone.state] = [other.key, "home"];
			return;
		}
		if (drone.state === "held") {
			// In the squid's arms it goes where it is taken; let go, it starts from a stop.
			[drone.vx, drone.vy, drone.vz, drone.speed, drone.turn] = [0, 0, 0, 0, 0];
			return;
		}
		if (drone.state === "fetch") {
			if (!drone.load.length) drone.state = "home";
			else if (swim(drone, env.supply.x, env.supply.y, env.supply.z, most, dt, env) < 0.06) [drone.state, drone.t] = ["load", DRONES.load];
			return;
		}
		if (drone.state === "load") {
			// It holds station at the supply point while the parts are slung under it, coming to rest there.
			swim(drone, env.supply.x, env.supply.y, env.supply.z, most * 0.3, dt, env, drone.heading);
			drone.t -= dt * pace;
			if (drone.t <= 0) drone.state = "carry";
			return;
		}
		if (drone.state === "carry") {
			const job = jobs.get(drone.load[0] ?? -1);
			if (!job) {
				drone.state = "home";
				return;
			}
			const at = standAt(job, env);
			if (swim(drone, at.x, at.y, at.z, most, dt, env) < 0.02) drone.state = "work";
			return;
		}
		if (drone.state === "work") {
			const job = jobs.get(drone.load[0] ?? -1);
			if (!job) {
				drone.state = drone.load.length ? "carry" : "home";
				return;
			}
			const at = standAt(job, env);
			// It holds its place, breathing a little on its thrusters, and faces the work with its arm out.
			swim(drone, at.x, at.y + 0.006 * Math.sin(time * 2.1 + drone.id), at.z, most * 0.3, dt, env, job.kind === "salvage" ? drone.heading : at.face);
			settleDrone(drone, dt, false);
			drone.arm = Math.min(1, drone.arm + dt * 2);
			if (drone.arm < 1) return;
			job.left -= dt * pace * (flat ? 0.5 : 1);
			if (job.left > 0) return;
			jobs.delete(job.id);
			drone.load.shift();
			if (job.kind === "salvage") {
				const n = wrecks.findIndex((wreck) => wreck.job === job.id);
				const wreck = wrecks[n];
				if (wreck) {
					wrecks.splice(n, 1);
					out.push({ type: "salvaged", scrap: wreck.scrap, x: wreck.x, y: wreck.y, z: wreck.z });
				}
			} else if (job.kind === "put") out.push({ type: "built", job });
			else out.push({ type: "took", job });
			if (drone.load.length) drone.state = "carry";
			else if (drone.charge < 0.25 || !takeOn(drone, env)) drone.state = "home";
			return;
		}
		// Going home: to its berth, to charge.
		if (!dock) return;
		const at = berthAt(dock, drones.filter((d) => d.dock === drone.dock).indexOf(drone));
		if (swim(drone, at.x, at.y, at.z, most, dt, env) < 0.04) {
			drone.state = "docked";
			drone.spent = drone.charge < 0.1;
		} else if (drone.charge > 0.5 && jobs.size) takeOn(drone, env);
	};
	const exposed = (drone: Drone) => drone.state === "fetch" || drone.state === "carry" || drone.state === "work" || drone.state === "home";
	/** Sends the squid off, and lets go of any drone it has: the drone goes home to be looked over. */
	const drive = (out: Happened[] | null) => {
		if (!squid || squid.state === "flee") return false;
		const held = drones.find((drone) => drone.id === squid?.target);
		if (held?.state === "held") held.state = "home";
		out?.push({ type: "squid", stage: "off", drone: squid.target, x: squid.x, y: squid.y, z: squid.z });
		Object.assign(squid, { state: "flee", t: SQUID.flee });
		lastSquid = time;
		return true;
	};
	const hunt = (dt: number, env: Env, out: Happened[]) => {
		if (!squid) {
			// Never the last drone: there is always one left to build with.
			if (env.calm || drones.length < 2 || time - lastSquid < SQUID.rest) return;
			for (const drone of drones) {
				if (!exposed(drone) || drone.y > -0.5) continue;
				const far = Math.hypot(drone.x - env.supply.x, drone.z - env.supply.z);
				const near = drones.filter((other) => other !== drone && exposed(other) && Math.hypot(other.x - drone.x, other.y - drone.y, other.z - drone.z) < 2.5).length;
				if (env.rand() >= squidRisk({ depth: -drone.y, night: env.night, far, near, lamps: !!env.knacks.lamps }) * dt) continue;
				// It comes up out of the dark from the side away from the base.
				const [ux, uz] = far > 0.2 ? [(drone.x - env.supply.x) / far, (drone.z - env.supply.z) / far] : [1, 0];
				const [x, z] = [drone.x + ux * SQUID.far * 0.9, drone.z + uz * SQUID.far * 0.9];
				squid = { x, y: Math.max(env.floor(x, z) + 0.3, drone.y - SQUID.far * 0.4), z, heading: Math.atan2(-uz, -ux), pitch: 0, state: "stalk", target: drone.id, t: 0, speed: 0 };
				lastSquid = time;
				out.push({ type: "squid", stage: "near", drone: drone.id, x, y: squid.y, z });
				break;
			}
			return;
		}
		const prey = drones.find((drone) => drone.id === squid?.target);
		const s = squid;
		s.t -= dt;
		if (s.state === "flee") {
			// Away and down, quickly, the way it came.
			s.speed += (SQUID.pace * 1.7 - s.speed) * Math.min(1, 3 * dt);
			s.x += Math.cos(s.heading) * s.speed * dt;
			s.z += Math.sin(s.heading) * s.speed * dt;
			s.y = Math.max(env.floor(s.x, s.z) + 0.2, s.y - 0.35 * s.speed * dt);
			if (s.t <= 0) squid = null;
			return;
		}
		if (!prey || prey.state === "docked") {
			// Its prey is home, or gone: it loses interest.
			Object.assign(s, { state: "flee", t: SQUID.flee, heading: s.heading + Math.PI });
			lastSquid = time;
			return;
		}
		const [dx, dy, dz] = [prey.x - s.x, prey.y - s.y, prey.z - s.z];
		const dist = Math.hypot(dx, dy, dz) || 1e-6;
		if (s.state === "stalk") {
			prey.fear = Math.max(prey.fear, dist < 3 ? 1 : 0.5);
			// It jets in spurts, and hangs a moment between them.
			const jet = 0.55 + 0.45 * Math.sin(time * 3.1);
			s.speed += (SQUID.pace * (0.6 + 0.8 * jet) - s.speed) * Math.min(1, 4 * dt);
			const step = Math.min(dist, s.speed * dt);
			s.x += (dx / dist) * step;
			s.y += (dy / dist) * step;
			s.z += (dz / dist) * step;
			s.heading = turnTo(s.heading, Math.atan2(dz, dx), 3 * dt);
			s.pitch = Math.max(-0.7, Math.min(0.7, Math.asin(dy / dist)));
			if (dist < 0.5) {
				Object.assign(s, { state: "ink", t: SQUID.ink });
				out.push({ type: "squid", stage: "ink", drone: prey.id, x: s.x, y: s.y, z: s.z });
			}
			return;
		}
		prey.fear = 1;
		s.heading = turnTo(s.heading, Math.atan2(dz, dx), 4 * dt);
		if (s.state === "ink") {
			// Round it in its own ink, closing.
			const step = Math.min(Math.max(0, dist - 0.16), SQUID.pace * 0.5 * dt);
			s.x += (dx / dist) * step;
			s.y += (dy / dist) * step;
			s.z += (dz / dist) * step;
			if (s.t > 0) return;
			if (env.knacks.shock && env.rand() < SQUID.shock) {
				out.push({ type: "squid", stage: "shock", drone: prey.id, x: prey.x, y: prey.y, z: prey.z });
				Object.assign(s, { state: "flee", t: SQUID.flee, heading: s.heading + Math.PI });
				lastSquid = time;
				return;
			}
			release(prey);
			prey.state = "held";
			Object.assign(s, { state: "grab", t: SQUID.grab });
			out.push({ type: "squid", stage: "grab", drone: prey.id, x: prey.x, y: prey.y, z: prey.z });
			return;
		}
		// It has it: the two turn slowly and sink as it works at the frame, the drone shaking in its arms.
		s.y = Math.max(env.floor(s.x, s.z) + 0.25, s.y - 0.03 * dt);
		s.heading += 0.5 * dt;
		const hold = 0.13;
		prey.x = s.x + Math.cos(s.heading) * hold + 0.006 * Math.sin(time * 23);
		prey.z = s.z + Math.sin(s.heading) * hold + 0.006 * Math.cos(time * 19);
		prey.y = s.y + 0.004 * Math.sin(time * 31);
		prey.heading = s.heading + Math.PI / 2 + 0.3 * Math.sin(time * 5);
		prey.pitch = 0.4 * Math.sin(time * 3.3);
		if (s.t > 0) return;
		drones.splice(drones.indexOf(prey), 1);
		owned = Math.max(0, owned - 1);
		wrecks.push({ x: prey.x, y: prey.y, z: prey.z, scrap: SQUID.scrap, heading: prey.heading, down: false, job: -1 });
		out.push({ type: "squid", stage: "wreck", drone: prey.id, x: prey.x, y: prey.y, z: prey.z });
		Object.assign(s, { state: "flee", t: SQUID.flee, heading: s.heading + Math.PI });
		lastSquid = time;
	};
	const settle = (dt: number, env: Env) => {
		for (const wreck of wrecks) {
			if (wreck.down) continue;
			const bed = env.floor(wreck.x, wreck.z) + 0.03;
			wreck.y = Math.max(bed, wreck.y - SQUID.sink * dt);
			if (wreck.y > bed) continue;
			wreck.down = true;
			// Once it lies still it is something to bring up: a drone fetches it when there is nothing to build.
			wreck.job = addJob("salvage", [Math.floor(wreck.x / BLOCK), Math.floor((wreck.y - DECK_Y) / RISE), Math.floor(wreck.z / BLOCK)], "c", null, { items: [] }, wreck).id;
		}
	};

	return {
		/** One step: each drone goes on with what it is at, the squid with what it is at, and wrecks sink. What happened, for the game to act on. */
		step(dt: number, env: Env): Happened[] {
			const out: Happened[] = owed.splice(0);
			// A long frame is taken in short steps, so nothing overshoots.
			for (let left = Math.min(dt, 2); left > 1e-6; left -= 0.05) {
				const h = Math.min(0.05, left);
				time += h;
				house(env);
				for (const drone of [...drones]) live(drone, h, env, out);
				hunt(h, env, out);
				settle(h, env);
			}
			return out;
		},
		/**
		 * Marks a part to be built in a cell, or (`kind` "take") the part there to be taken away: of structure `s`
		 * (works.ts), whose cell's middle is `where` (the first structure's grid is the town's own, and needs none).
		 */
		mark: (kind: "put" | "take", at: Cell, slot: Slot, part: PartSpec | null, cost: PartCost, s = 0, where?: { x: number; y: number; z: number }) => addJob(kind, at, slot, part, cost, where, s),
		/** Puts each job where its cell is: for jobs of structures other than the first, once their frames are known. */
		place(where: (job: Job) => { x: number; y: number; z: number } | null) {
			for (const job of jobs.values()) {
				const at = job.kind === "salvage" ? null : where(job);
				if (at) Object.assign(job, { x: at.x, y: at.y, z: at.z });
			}
		},
		/** Takes a mark away, whether or not a drone is on its way to it. The job, for what it held to be given back. */
		cancel(id: number) {
			const job = jobs.get(id);
			if (!job || job.kind === "salvage") return null;
			jobs.delete(id);
			return job;
		},
		jobAt: (at: Cell, slot: Slot, kind?: Job["kind"], s = 0) => [...jobs.values()].find((job) => job.s === s && job.at[0] === at[0] && job.at[1] === at[1] && job.at[2] === at[2] && job.slot === slot && job.kind !== "salvage" && (!kind || job.kind === kind)) ?? null,
		jobs: () => [...jobs.values()],
		/** Goes up whenever a mark is made, done or taken away: what draws the blueprints looks at this. */
		stamp: () => `${nextId}:${jobs.size}`,
		/** Another drone is owned: it appears at a dock with a free berth. False at the most there can be. */
		add() {
			if (owned >= DRONES.most) return false;
			owned++;
			return true;
		},
		get owned() {
			return owned;
		},
		/** Whether a job's place is within reach of any dock. */
		reached: (at: { x: number; y: number; z: number }, docks: readonly Dock[]) => docks.some((dock) => inReach(at, dock)),
		/** A blow or a boat within `reach` of the squid sends it off, and it lets go of what it has. */
		scare(x: number, y: number, z: number, reach: number = SQUID.scare) {
			if (!squid || squid.state === "flee" || Math.hypot(squid.x - x, squid.y - y, squid.z - z) > reach) return false;
			return drive(null);
		},
		/** A wreck within `reach` is taken up by hand: the scrap it gives, or 0. */
		pickUp(x: number, y: number, z: number, reach: number) {
			const n = wrecks.findIndex((wreck) => Math.hypot(wreck.x - x, wreck.y - y, wreck.z - z) <= reach);
			const wreck = wrecks[n];
			if (!wreck) return 0;
			wrecks.splice(n, 1);
			jobs.delete(wreck.job);
			return wreck.scrap;
		},
		/** The fleet in a line's worth: how many there are, how many are out working, how many parts wait, and the berths there are. */
		counts(docks = 1) {
			const waiting = [...jobs.values()].filter((job) => job.kind !== "salvage").length;
			return { drones: owned, out: drones.length, working: drones.filter((drone) => drone.state !== "docked" && drone.state !== "home").length, queued: waiting, berths: docks * DRONES.berths, wrecks: wrecks.length };
		},
		drones: (): readonly Drone[] => drones,
		squid: (): Squid | null => squid,
		wrecks: (): readonly Wreck[] => wrecks,
		/** For tests: a squid comes for a drone now, from `far` off. */
		bring(env: Env, far: number = SQUID.far) {
			const prey = drones.find(exposed) ?? drones[0];
			if (!prey || squid) return false;
			squid = { x: prey.x + far, y: Math.max(env.floor(prey.x + far, prey.z) + 0.3, prey.y - 0.5), z: prey.z, heading: Math.PI, pitch: 0, state: "stalk", target: prey.id, t: 0, speed: 0 };
			owed.push({ type: "squid", stage: "near", drone: prey.id, x: squid.x, y: squid.y, z: squid.z });
			return true;
		},
		save: (): FleetSave => ({
			owned,
			charge: [...drones.map((drone) => round(drone.charge)), ...spare.map(round)],
			jobs: [...jobs.values()].filter((job) => job.kind !== "salvage").map((job) => [job.kind, job.at[0], job.at[1], job.at[2], job.slot, job.part ? [job.part.id, job.part.turn, job.part.colour, job.part.style, job.part.pass ? 1 : 0] : null, job.cost.items.map(([id, n]) => [id, n] as [string, number]), 0, ...(job.s ? [job.s] : [])] as JobSave),
			wrecks: wrecks.map((wreck) => [round(wreck.x), round(wreck.y), round(wreck.z), wreck.scrap]),
			quiet: Math.round(Math.min(SQUID.rest, time - lastSquid)),
		}),
	};
};
export type Fleet = ReturnType<typeof createFleet>;
