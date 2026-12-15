/**
 * Schools of fish by the old three rules (Reynolds' boids): keep off the fish next to you, swim the way they swim, and
 * stay with them; and, for a fish that lives somewhere, keep near home, get out of the way of whatever comes at it, and
 * keep under the water and over the bottom. Nothing here is drawn: it is plain arithmetic over flat arrays, so it can be
 * tested and timed, and a school of hundreds costs a fraction of a millisecond a frame.
 *
 * A fish may also keep to something alive (`keepTo`): the coral head it lives over, the kelp frond it hangs by. Every so
 * often it leaves the school to feed there, nosing in to pick at it and lingering a moment before it swims back up
 * (`peck`); and when something frightens it, a fish that `hides` dives into that cover, where one that does not darts
 * off with the rest. Frightened, a school draws in tight and fast; calm again, it loosens and drifts home.
 *
 * What makes it cheap:
 * - Neighbours are found through a hashed grid (each fish dropped into the cell it is in, the cells chained through one
 *   array), looked up in the 27 cells round a fish, and no more than `few` of them are heeded, as a starling heeds its
 *   nearest seven.
 * - Which way a fish wants to go is worked out again for only a share of the school each frame, round and round; every
 *   fish is moved every frame on what it last wanted.
 * - A fish far from the eye (`far`) works out its way only one turn in several, does not feed, and nothing is drawn of it.
 * - Nothing is made while it runs: every number lives in the arrays made with the school.
 */

export interface BoidsOptions {
	/** How many fish the arrays hold. */
	room: number;
	/** Swimming speeds, units a second: the slowest a fish idles at and the fastest it goes, fleeing. */
	slow: number;
	fast: number;
	/** How far a fish sees its neighbours, and how near it lets one come. */
	sight: number;
	apart: number;
	/** The weights of the three rules and of the pull home. */
	keepOff: number;
	keepWith: number;
	keepTogether: number;
	homeward: number;
	/** How hard a fish turns, units a second each second. */
	turn: number;
	/** How many neighbours a fish heeds at most. */
	few: number;
	/** The share of the school whose way is worked out again each frame, 0 to 1. */
	share: number;
	/** How often a fish near the eye goes down to feed at what it keeps to: the chance a second. 0, never. */
	peck: number;
	/** Whether, frightened, it dives into what it keeps to (a coral head's branches) rather than darting off. */
	hides: boolean;
	/** How long a fright lasts once what caused it has gone, seconds. */
	fright: number;
}

export const BOIDS_DEFAULTS: BoidsOptions = {
	room: 256,
	slow: 0.06,
	fast: 0.5,
	sight: 0.16,
	apart: 0.05,
	keepOff: 1.6,
	keepWith: 0.9,
	keepTogether: 0.6,
	homeward: 0.7,
	turn: 1.2,
	few: 7,
	share: 0.25,
	peck: 0,
	hides: false,
	fright: 1.6,
};

/** What is round the fish: the bottom under a point, the surface over it, and what they flee. */
export interface Waters {
	/** The bottom's height under a point. */
	floor: (x: number, z: number) => number;
	/** The surface; fish keep this far under it. */
	ceiling: number;
	/** What frightens them: [x, y, z, reach] four at a time. */
	threats: Float32Array;
	/** How many threats `threats` holds. */
	threatCount: number;
}

/** What a fish is about: swimming with its school, feeding at what it keeps to, or hiding in it. */
export const KEEP = 0;
export const PECK = 1;
export const HIDE = 2;

const HASH_BITS = 12;
const HASH_SIZE = 1 << HASH_BITS;
const HASH_MASK = HASH_SIZE - 1;
const hashCell = (x: number, y: number, z: number) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & HASH_MASK;

export class Boids {
	readonly o: BoidsOptions;
	/** How many of the slots are swimming: slots 0 to `count - 1`. */
	count = 0;
	readonly pos: Float32Array;
	readonly vel: Float32Array;
	/** Which way each wants to go: worked out a share at a time, used every frame. */
	readonly want: Float32Array;
	/** Each fish's home and how far it roams from it: [x, y, z, reach]. */
	readonly home: Float32Array;
	/** What each keeps to and feeds at: [x, top, z, radius, height] (its middle, the height of its top, how wide and how tall it is); a radius of 0 for nothing. */
	readonly spot: Float32Array;
	/** What each is about (`KEEP`, `PECK`, `HIDE`), and for a feeder where it picks and how long it has left there: [x, y, z, seconds]. */
	readonly mode: Uint8Array;
	readonly task: Float32Array;
	/** How frightened each is, seconds left. */
	readonly fear: Float32Array;
	/** Where each is in its tail beat, radians; it goes round faster the faster the fish goes. */
	readonly beat: Float32Array;
	/** How big each is beside the rest of its kind (1 the usual): for the drawing, which shows a few old big ones. */
	readonly size: Float32Array;
	/** Far from the eye: worked out seldom, not drawn. */
	readonly far: Uint8Array;
	/** The bottom's height under each, as it was when its way was last worked out: asked of the world a share at a time. */
	readonly ground: Float32Array;
	private readonly cellHead = new Int32Array(HASH_SIZE);
	private readonly cellNext: Int32Array;
	private cursor = 0;
	private frame = 0;
	/** The school's own stream of chances, for when to feed and where: the same school, the same choices. */
	private luck = 0x2545f491;
	/** How many fish had their way worked out in the last step: for timing. */
	steered = 0;

	constructor(options: Partial<BoidsOptions> = {}) {
		this.o = { ...BOIDS_DEFAULTS, ...options };
		const n = this.o.room;
		this.pos = new Float32Array(n * 3);
		this.vel = new Float32Array(n * 3);
		this.want = new Float32Array(n * 3);
		this.home = new Float32Array(n * 4);
		this.spot = new Float32Array(n * 5);
		this.mode = new Uint8Array(n);
		this.task = new Float32Array(n * 4);
		this.fear = new Float32Array(n);
		this.beat = new Float32Array(n);
		this.size = new Float32Array(n).fill(1);
		this.far = new Uint8Array(n);
		this.ground = new Float32Array(n).fill(-1e9);
		this.cellNext = new Int32Array(n);
	}

	/** A number from 0 to 1 from the school's own stream. */
	private chance() {
		let s = (this.luck = (this.luck + 0x6d2b79f5) | 0);
		s = Math.imul(s ^ (s >>> 15), 1 | s);
		s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s;
		return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
	}

	/** Puts a fish in the water at a point, heading off a random way, at home round `hx, hy, hz` within `reach`, `size` times its kind's size; its slot, or -1 when the school is full. */
	add(x: number, y: number, z: number, hx: number, hy: number, hz: number, reach: number, random: () => number = Math.random, size = 1) {
		if (this.count >= this.o.room) return -1;
		const i = this.count++;
		const b = i * 3;
		this.pos[b] = x;
		this.pos[b + 1] = y;
		this.pos[b + 2] = z;
		const a = random() * Math.PI * 2;
		const v = this.o.slow * 1.5;
		this.vel[b] = Math.cos(a) * v;
		this.vel[b + 1] = 0;
		this.vel[b + 2] = Math.sin(a) * v;
		this.want.fill(0, b, b + 3);
		this.rehome(i, hx, hy, hz, reach);
		this.spot.fill(0, i * 5, i * 5 + 5);
		this.mode[i] = KEEP;
		this.task.fill(0, i * 4, i * 4 + 4);
		this.fear[i] = 0;
		this.beat[i] = random() * Math.PI * 2;
		this.size[i] = size;
		this.far[i] = 0;
		this.ground[i] = -1e9;
		return i;
	}

	/** Takes a fish out: the last one swimming moves into its slot, whose number is returned (or -1 if it was the last). */
	remove(i: number) {
		const last = --this.count;
		if (i === last) return -1;
		this.pos.copyWithin(i * 3, last * 3, last * 3 + 3);
		this.vel.copyWithin(i * 3, last * 3, last * 3 + 3);
		this.want.copyWithin(i * 3, last * 3, last * 3 + 3);
		this.home.copyWithin(i * 4, last * 4, last * 4 + 4);
		this.spot.copyWithin(i * 5, last * 5, last * 5 + 5);
		this.task.copyWithin(i * 4, last * 4, last * 4 + 4);
		this.mode[i] = this.mode[last]!;
		this.fear[i] = this.fear[last]!;
		this.beat[i] = this.beat[last]!;
		this.size[i] = this.size[last]!;
		this.far[i] = this.far[last]!;
		this.ground[i] = this.ground[last]!;
		return last;
	}

	/** Moves a fish's home: its school has been given another patch. */
	rehome(i: number, hx: number, hy: number, hz: number, reach: number) {
		const k = i * 4;
		this.home[k] = hx;
		this.home[k + 1] = hy;
		this.home[k + 2] = hz;
		this.home[k + 3] = reach;
	}

	/** Gives a fish something alive to keep to and feed at: its middle at `x, z`, its top at `top`, `radius` wide and `height` tall. */
	keepTo(i: number, x: number, top: number, z: number, radius: number, height: number) {
		const k = i * 5;
		this.spot[k] = x;
		this.spot[k + 1] = top;
		this.spot[k + 2] = z;
		this.spot[k + 3] = radius;
		this.spot[k + 4] = height;
	}

	/** Drops every fish into the hashed grid, a cell a sight wide. */
	private bin() {
		const { pos, cellHead, cellNext } = this;
		const k = 1 / this.o.sight;
		cellHead.fill(-1);
		for (let i = 0; i < this.count; i++) {
			const h = hashCell(Math.floor(pos[i * 3]! * k), Math.floor(pos[i * 3 + 1]! * k), Math.floor(pos[i * 3 + 2]! * k));
			cellNext[i] = cellHead[h]!;
			cellHead[h] = i;
		}
	}

	/** Sends fish `i` down to feed: to a point on what it keeps to, there for a moment. */
	private startPeck(i: number) {
		const { spot, task } = this;
		const s = i * 5;
		const a = this.chance() * Math.PI * 2;
		const out = spot[s + 3]! * (0.35 + 0.55 * this.chance());
		const t = i * 4;
		task[t] = spot[s]! + Math.cos(a) * out;
		// Somewhere on its upper part: over a coral head its crown, along a frond anywhere up it.
		task[t + 1] = spot[s + 1]! - spot[s + 4]! * this.chance() * 0.6 + this.o.apart * 0.5;
		task[t + 2] = spot[s + 2]! + Math.sin(a) * out;
		// How long it stays picking once there; and it gives up if it cannot get there in a few seconds.
		task[t + 3] = 0.8 + this.chance() * 1.6;
		this.mode[i] = PECK;
		this.fear[i] = 0;
	}

	/** Works out which way fish `i` wants to go, into `want`; `dt` the time since it last did. */
	private steer(i: number, waters: Waters, dt: number) {
		const { pos, vel, home, spot, mode, task, fear, cellHead, cellNext, o } = this;
		const b = i * 3;
		const px = pos[b]!;
		const py = pos[b + 1]!;
		const pz = pos[b + 2]!;
		const s = i * 5;
		const keeps = spot[s + 3]! > 0;

		// What frightens it: the nearest threat in reach, and which way is away from it.
		let fx = 0;
		let fy = 0;
		let fz = 0;
		let fright = 0;
		for (let t = 0; t < waters.threatCount; t++) {
			const tx = px - waters.threats[t * 4]!;
			const ty = py - waters.threats[t * 4 + 1]!;
			const tz = pz - waters.threats[t * 4 + 2]!;
			const tr = waters.threats[t * 4 + 3]!;
			const td = Math.sqrt(tx * tx + ty * ty + tz * tz);
			if (td < tr && td > 0) {
				const f = (tr - td) / tr;
				fx += (tx / td) * f;
				fy += (ty / td) * f;
				fz += (tz / td) * f;
				fright = Math.max(fright, f);
			}
		}
		// The school: how much it heeds the others depends on what it is about (below). Feeding or hiding, it all but
		// leaves them; frightened, it draws in close and goes the way they go.
		const k = 1 / o.sight;
		const cx = Math.floor(px * k);
		const cy = Math.floor(py * k);
		const cz = Math.floor(pz * k);
		const sight2 = o.sight * o.sight;
		const apart2 = o.apart * o.apart;
		let sx = 0;
		let sy = 0;
		let sz = 0;
		let ax = 0;
		let ay = 0;
		let az = 0;
		let mx = 0;
		let my = 0;
		let mz = 0;
		let seen = 0;
		let looked = 0;
		let caught = 0;
		search: for (let dx = -1; dx <= 1; dx++)
			for (let dy = -1; dy <= 1; dy++)
				for (let dz = -1; dz <= 1; dz++) {
					for (let j = cellHead[hashCell(cx + dx, cy + dy, cz + dz)]!; j >= 0; j = cellNext[j]!) {
						if (j === i) continue;
						const ox = pos[j * 3]! - px;
						const oy = pos[j * 3 + 1]! - py;
						const oz = pos[j * 3 + 2]! - pz;
						const d2 = ox * ox + oy * oy + oz * oz;
						if (d2 > sight2 || d2 === 0) continue;
						// Past the few it heeds, a fish still keeps off any that come too near; it looks at no more than three times as many.
						if (seen >= o.few) {
							if (d2 < apart2) {
								sx -= ox / d2;
								sy -= oy / d2;
								sz -= oz / d2;
							}
							if (++looked >= o.few * 3) break search;
							continue;
						}
						if (d2 < apart2) {
							// Pushed off harder the nearer it is.
							const push = 1 / d2;
							sx -= ox * push;
							sy -= oy * push;
							sz -= oz * push;
						}
						if (fear[j]! > caught) caught = fear[j]!;
						ax += vel[j * 3]!;
						ay += vel[j * 3 + 1]!;
						az += vel[j * 3 + 2]!;
						mx += ox;
						my += oy;
						mz += oz;
						seen++;
						looked++;
					}
				}
		if (fright > 0) fear[i] = Math.max(fear[i]!, o.fright * (0.5 + fright));
		// A fright goes through a school faster than what caused it: a fish takes fright from a frightened neighbour, a
		// little less each fish it passes, so a whole cloud goes at once.
		if (caught * 0.6 > fear[i]! && caught > 0.3) fear[i] = caught * 0.6;
		if (fear[i]! > 0 && mode[i] !== HIDE) {
			// A fish with cover goes into it; one without, or caught far from it, darts off.
			if (o.hides && keeps) {
				const ux = spot[s]! - px;
				const uz = spot[s + 2]! - pz;
				mode[i] = ux * ux + uz * uz < home[i * 4 + 3]! * home[i * 4 + 3]! * 4 ? HIDE : KEEP;
			} else if (mode[i] === PECK) mode[i] = KEEP;
		}
		const afraid = fear[i]! > 0;
		if (!afraid && mode[i] === HIDE) mode[i] = KEEP;
		// Calm and near the eye, now and then it goes down to feed.
		if (!afraid && keeps && mode[i] === KEEP && !this.far[i] && o.peck > 0 && this.chance() < o.peck * dt) this.startPeck(i);
		const m = mode[i]!;
		const withK = m !== KEEP ? 0.15 : afraid ? 1.6 : 1;
		const togetherK = m !== KEEP ? 0.1 : afraid ? 2.4 : 1;
		let wx = 0;
		let wy = 0;
		let wz = 0;
		if (seen) {
			// As hard as a neighbour is close: one at the edge of `apart` pushes at `keepOff`, one half as far twice that.
			const sn = Math.sqrt(sx * sx + sy * sy + sz * sz);
			if (sn > 0) {
				// Hiding in the branches they crowd in; it is the cover they want, not the room.
				const push = (Math.min(6, sn * o.apart) * o.keepOff * (m === HIDE ? 0.3 : 1)) / sn;
				wx += sx * push;
				wy += sy * push;
				wz += sz * push;
			}
			const an = Math.sqrt(ax * ax + ay * ay + az * az);
			if (an > 0) {
				const w = (o.keepWith * withK) / an;
				wx += ax * w;
				wy += ay * w * 0.5;
				wz += az * w;
			}
			const mn = Math.sqrt(mx * mx + my * my + mz * mz);
			if (mn > 0) {
				const w = (o.keepTogether * togetherK) / mn;
				wx += mx * w;
				wy += my * w;
				wz += mz * w;
			}
		}
		if (m === PECK || m === HIDE) {
			// To the place it feeds at, or into the middle of its cover; slowing as it comes up to it.
			const t = i * 4;
			const gx = (m === PECK ? task[t]! : spot[s]!) - px;
			const gy = (m === PECK ? task[t + 1]! : spot[s + 1]! - spot[s + 4]! * 0.5) - py;
			const gz = (m === PECK ? task[t + 2]! : spot[s + 2]!) - pz;
			const gd = Math.sqrt(gx * gx + gy * gy + gz * gz);
			if (gd > 1e-5) {
				const pull = (m === HIDE ? 3.2 : 1.6) * Math.min(1, gd / (o.apart * 3));
				wx += (gx / gd) * pull;
				wy += (gy / gd) * pull;
				wz += (gz / gd) * pull;
			}
			if (m === PECK) {
				// Picking once there, a moment; given up after a while if it is kept from it.
				task[t + 3] = task[t + 3]! - dt * (gd < o.apart * 2 ? 1 : 0.35);
				if (task[t + 3]! <= 0) mode[i] = KEEP;
			}
		} else {
			// Home: free to roam within its reach, drawn back the further out it has gone; less while it flees.
			const hx = home[i * 4]! - px;
			const hy = home[i * 4 + 1]! - py;
			const hz = home[i * 4 + 2]! - pz;
			const reach = home[i * 4 + 3]!;
			const hd = Math.sqrt(hx * hx + hy * hy * 4 + hz * hz);
			if (hd > reach * 0.5) {
				const pull = (o.homeward * (afraid ? 0.4 : 1) * (hd - reach * 0.5)) / Math.max(reach, 1e-3);
				wx += (hx / hd) * pull;
				wy += (hy / hd) * pull * 2;
				wz += (hz / hd) * pull;
			}
			// Away from what frightens it, hard.
			if (fright > 0) {
				wx += fx * 4;
				wy += fy * 2;
				wz += fz * 4;
			}
		}
		// Over the bottom and under the surface: pushed up or down within a little of either. Hiding or feeding, it may
		// go down among what it keeps to, but no lower.
		const ground = waters.floor(px, pz);
		this.ground[i] = ground;
		const bottom = ground + o.apart * 1.5;
		const near = m === KEEP ? o.apart * 2 : 0;
		if (py < bottom + near) wy += (bottom + near - py) * 30;
		if (py > waters.ceiling - o.apart * 2) wy -= (py - waters.ceiling + o.apart * 2) * 30;
		this.want[b] = wx;
		this.want[b + 1] = wy;
		this.want[b + 2] = wz;
	}

	/**
	 * One frame: a share of the school works out its way again (far fish one turn in `seldom`), then all swim on it.
	 * `eye` is where the looking is from, `near` how close a fish must be to count as near it.
	 */
	step(dt: number, waters: Waters, eye?: { x: number; y: number; z: number; near: number; seldom?: number }) {
		const { pos, vel, want, beat, far, ground, mode, fear, o } = this;
		const n = this.count;
		this.steered = 0;
		if (!n || dt <= 0) return;
		this.frame++;
		this.bin();
		const seldom = eye?.seldom ?? 8;
		const share = Math.max(1, Math.ceil(n * o.share));
		// Each fish's way is worked out again about once in this long.
		const every = (dt * n) / share;
		const near2 = eye ? eye.near * eye.near : 0;
		for (let s = 0; s < share; s++) {
			const i = (this.cursor + s) % n;
			if (eye) {
				const dx = pos[i * 3]! - eye.x;
				const dz = pos[i * 3 + 2]! - eye.z;
				far[i] = dx * dx + dz * dz > near2 ? 1 : 0;
			}
			if (far[i] && (i + this.frame) % seldom) continue;
			this.steer(i, waters, far[i] ? every * seldom : every);
			this.steered++;
		}
		this.cursor = (this.cursor + share) % n;
		const turn = o.turn * dt;
		const bottomGap = o.apart * 1.5;
		const level = 1 - Math.min(1, dt * 1.5);
		for (let i = 0; i < n; i++) {
			const b = i * 3;
			const m = mode[i]!;
			const afraid = fear[i]! > 0;
			if (afraid) fear[i] = fear[i]! - dt;
			const wx = want[b]!;
			const wy = want[b + 1]!;
			const wz = want[b + 2]!;
			// A frightened fish turns hard; one feeding turns tight about the place it picks at.
			const sharp = afraid ? 2.2 : m === PECK ? 1.6 : 1;
			let vx = vel[b]! + wx * turn * sharp;
			// Fish swim level: what they climb or dive is let out slowly; not so going down to feed or into cover.
			let vy = (vel[b + 1]! + wy * turn * sharp) * (m === KEEP ? level : 1);
			let vz = vel[b + 2]! + wz * turn * sharp;
			let speed = Math.sqrt(vx * vx + vy * vy + vz * vz);
			const wanting = Math.sqrt(wx * wx + wy * wy + wz * wz);
			// Hurried by what it wants, up to its fastest (all of it, frightened); idling down to its slowest otherwise, and
			// to hardly moving as it picks or hides.
			const top = afraid ? o.fast : Math.min(o.fast, o.slow * 2 + wanting * o.slow * 0.6);
			const low = m === KEEP ? o.slow : o.slow * 0.3;
			if (speed > top) {
				const k = top / speed;
				vx *= k;
				vy *= k;
				vz *= k;
				speed = top;
			} else if (speed < low) {
				const k = speed > 1e-6 ? low / speed : 0;
				vx = speed > 1e-6 ? vx * k : low;
				vy *= k;
				vz *= k;
				speed = low;
			}
			vel[b] = vx;
			vel[b + 1] = vy;
			vel[b + 2] = vz;
			const nx = pos[b]! + vx * dt;
			const nz = pos[b + 2]! + vz * dt;
			// Not into the land: where the bottom ahead stands over the fish (an island's flank, its shore), it turns back.
			const ahead = waters.floor(nx, nz);
			if (ahead + bottomGap > Math.min(waters.ceiling, pos[b + 1]! + o.apart)) {
				vel[b] = -vx;
				vel[b + 2] = -vz;
			} else {
				pos[b] = nx;
				pos[b + 2] = nz;
				ground[i] = ahead;
			}
			// Never through the bottom or the surface, whatever it wanted.
			const y = pos[b + 1]! + vy * dt;
			const lowest = Math.min(ground[i]! + bottomGap, waters.ceiling);
			pos[b + 1] = Math.min(waters.ceiling, Math.max(lowest, y));
			// A beat a body length or so gone: the tail goes round faster the faster the fish swims, and flickers as it picks.
			beat[i] = (beat[i]! + dt * (5 + (speed / Math.max(o.slow, 1e-4)) * 3 + (m === PECK ? 6 : 0))) % (Math.PI * 200);
		}
	}

	/** How fast fish `i` is going. */
	speed(i: number) {
		const b = i * 3;
		return Math.sqrt(this.vel[b]! * this.vel[b]! + this.vel[b + 1]! * this.vel[b + 1]! + this.vel[b + 2]! * this.vel[b + 2]!);
	}
}
