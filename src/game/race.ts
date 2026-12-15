/**
 * Races between friends on the same Wi-Fi. One player challenges another; if the other says yes, a short course of
 * buoys is laid on the water ahead of the challenger in both games, there is a three-second count to a start both
 * agree on, and both race, in whatever boat each has, past the buoys in order and through the finish. Each game
 * times its own player and hears the other's buoys and finish; the finish shows both times and who won. Either can
 * give up; a challenge not answered lapses after twenty seconds, and a racer who leaves the network forfeits.
 *
 * `courseFrom` and `passed` are plain arithmetic. `createRace` keeps the race, says and hears its messages through the
 * net (`post` and `on("message")`, see net.ts), and draws the course. Every point it is given or gives is in the
 * world's own frame, before drift, as the net's presences are; `shift` slides what it draws with the world.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { type Course, type Mark, MOST_BUOYS, type Presence, type RaceBody, type RaceMessage, type RaceType } from "./net";
import { ball, box, FRAGMENT, LAMP, painted, post, ring, type Rgb, shade, taper, vertex } from "./shapes";
import { easeInOut } from "./feel";

export type { Course, Mark, RaceMessage } from "./net";

/** How wide a gate is: a boat passing within half of this of a buoy, across the course, has passed it. */
export const GATE = 3;
/** The shortest and longest leg between two marks, and how near the start no mark may stand. */
export const LEG_SHORT = 10;
export const LEG_LONG = 20;
export const CLEAR_OF_START = 6;
/** How far a course bends at each buoy, at the least and the most (radians), and how far it may wander off its first heading. */
export const BEND_LEAST = 0.15;
export const BEND_MOST = 0.55;
const WANDER = 1.2;
/** Milliseconds from the challenger hearing yes to the start: the count. */
export const LEAD = 3000;
/** The longest there-and-back between two games that is allowed for in agreeing the start. */
export const MOST_LAG = 2000;
/** How far the time a racer says they took may be from how long the race has run here: what their word took to arrive, and some. */
export const FINISH_SLACK = 5000;
/** A challenge not answered in this long lapses. */
export const LAPSE = 20_000;
/** Who said yes waits this long for the challenger's start before giving up on it. */
export const START_WAIT = 10_000;
/** The finish stays up this long once both times are in. */
export const SHOW = 20_000;
/** Somebody who finished waits this long for the other before the race is theirs. */
export const WAIT_FINISH = 120_000;
/** How long a declined, lapsed or withdrawn challenge stays in `state().ended` once back to idle. */
export const NOTE = 6000;
/** Only somebody this near can be challenged: the course is laid where the challenger is. */
export const REACH = 40;
/** A move longer than this between two frames is a jump (a reload, being put back at the raft), not sailing: it passes no buoy. */
export const JUMP = 12;

/** The buoys' colours, in the order they are passed: the first is red, the second yellow, and so on. */
export const BUOY_COLOURS: readonly Rgb[] = [
	[1, 0.3, 0.12],
	[1, 0.8, 0.08],
	[0.22, 0.85, 0.3],
	[0.12, 0.55, 1],
	[0.8, 0.3, 0.95],
	[1, 0.5, 0.68],
	[0.1, 0.85, 0.85],
	[1, 0.6, 0.15],
];

type Point = { x: number; z: number };
const mm = (n: number) => Math.round(n * 1000) / 1000;
const randOf = (seed: number) => {
	let s = seed >>> 0 || 1;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};
/** The difference between two headings, the short way round. */
const turnOf = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * A course laid ahead of a boat at `start` (its heading the way its bow points, +x toward +z): `legs` buoys, each
 * 10 to 20 units on from the last, bending gently one way or the other, then a finish line as far again. The same
 * for a seed every time, to the millimetre.
 */
export const courseFrom = (start: { x: number; z: number; heading: number }, seed: number, legs = 4): Course => {
	const count = Math.max(1, Math.min(MOST_BUOYS, Math.round(legs)));
	for (let attempt = 0; ; attempt++) {
		const rand = randOf(seed + attempt * 7919);
		const points: Point[] = [];
		let [x, z, a, wander] = [start.x, start.z, start.heading, 0];
		for (let n = 0; n <= count; n++) {
			if (n > 0) {
				let bend = (BEND_LEAST + 0.01 + rand() * (BEND_MOST - BEND_LEAST - 0.02)) * (rand() < 0.5 ? -1 : 1);
				if (Math.abs(wander + bend) > WANDER) bend = -bend;
				wander += bend;
				a += bend;
			}
			const leg = LEG_SHORT + 0.05 + rand() * (LEG_LONG - LEG_SHORT - 0.1);
			x += Math.cos(a) * leg;
			z += Math.sin(a) * leg;
			points.push({ x: mm(x), z: mm(z) });
		}
		if (attempt < 20 && points.some((p) => Math.hypot(p.x - start.x, p.z - start.z) < CLEAR_OF_START)) continue;
		// A buoy's gate lies square across the middle of the two legs it joins; the finish's, across the last leg.
		const marks = points.map((p, n): Mark => {
			const before = points[n - 1] ?? start;
			const inward = Math.atan2(p.z - before.z, p.x - before.x);
			const after = points[n + 1];
			const a = after ? inward + turnOf(inward, Math.atan2(after.z - p.z, after.x - p.x)) / 2 : inward;
			return { x: p.x, z: p.z, a: mm(a) };
		});
		return { buoys: marks.slice(0, count), finish: marks[count]! };
	}
};

/** Whether a course runs on open water from `start` round every mark: each leg looked at every two units, and a gate's
 * width round each mark. `land` says whether a point in the world's frame is land (or anything else a boat cannot cross). */
export const onWater = (course: Course, start: Point, land: (x: number, z: number) => boolean) => {
	const marks = [...course.buoys, course.finish];
	let from = start;
	for (const mark of marks) {
		const steps = Math.ceil(Math.hypot(mark.x - from.x, mark.z - from.z) / 2);
		for (let k = 1; k <= steps; k++) if (land(from.x + ((mark.x - from.x) * k) / steps, from.z + ((mark.z - from.z) * k) / steps)) return false;
		for (const [ex, ez] of gateOf(mark).map((p) => [p.x, p.z] as const)) if (land(ex, ez)) return false;
		from = mark;
	}
	return true;
};

/** The two ends of a mark's gate: `width` across, square to the way the course runs past it, the mark in its middle. */
export const gateOf = (mark: Mark, width = GATE): [Point, Point] => {
	const [hx, hz] = [-Math.sin(mark.a) * (width / 2), Math.cos(mark.a) * (width / 2)];
	return [
		{ x: mark.x - hx, z: mark.z - hz },
		{ x: mark.x + hx, z: mark.z + hz },
	];
};

/**
 * Whether a move from one point to another went through a mark's gate, however fast (a whole gate jumped in one
 * frame counts), in either direction. A move that ends on the gate has passed it; one that starts on it has not.
 */
export const passed = (mark: Mark, from: Point, to: Point, width = GATE) => {
	const [g0, g1] = gateOf(mark, width);
	const [rx, rz] = [to.x - from.x, to.z - from.z];
	const [sx, sz] = [g1.x - g0.x, g1.z - g0.z];
	const across = rx * sz - rz * sx;
	if (Math.abs(across) < 1e-12) return false;
	const [qx, qz] = [g0.x - from.x, g0.z - from.z];
	const t = (qx * sz - qz * sx) / across;
	const u = (qx * rz - qz * rx) / across;
	return t > 0 && t <= 1 && u >= 0 && u <= 1;
};

/** Whether a course that came from somebody else is one this game would have laid: legs of a sensible length, nowhere far
 * apart, and starting near enough to `near` (the player it is offered to) to be raced from where they are. */
export const fair = (course: Course, near?: Point) => {
	const marks = [...course.buoys, course.finish];
	const first = course.buoys[0];
	if (near && first && Math.hypot(first.x - near.x, first.z - near.z) > REACH + LEG_LONG * 1.5) return false;
	return marks.every((m, n) => {
		const before = marks[n - 1];
		if (!before) return true;
		const leg = Math.hypot(m.x - before.x, m.z - before.z);
		return leg >= LEG_SHORT * 0.5 && leg <= LEG_LONG * 1.5;
	});
};

/**
 * Rubber banding, in races only (a race between two here, a race or an air race among many in match.ts): whoever is
 * behind the leader is given a little more of their way, up to `boost` once `span` legs or more behind; the leader a
 * little less, up to `drag` once that far ahead of the next. Within `dead` legs of each other nothing changes, and it
 * eases in between. Each game works out its own player's share and gives it to its own craft only.
 */
export const BAND = { boost: 0.08, drag: 0.03, span: 1.5, dead: 0.1 } as const;
/**
 * How far along a course a racer is, in legs: the marks passed (`next`), and the share of the leg to the next mark
 * run, by how near it they are. The first leg is reckoned as long as the second; once over the line, every leg.
 */
export const progressOf = (course: Course, next: number, at: Point) => {
	const marks = [...course.buoys, course.finish];
	if (next >= marks.length) return marks.length;
	const to = marks[Math.max(0, next)]!;
	const from = marks[next - 1];
	const second = marks[1];
	const leg = from ? Math.hypot(to.x - from.x, to.z - from.z) : second ? Math.hypot(second.x - to.x, second.z - to.z) : LEG_LONG;
	const left = Math.hypot(to.x - at.x, to.z - at.z);
	return Math.max(0, next) + Math.min(1, Math.max(0, 1 - left / Math.max(1, leg)));
};
/** The share of its way a racer's craft is given, from how far along they are and how far along the others are: 1 + `boost` at most, 1 − `drag` at the least. */
export const bandOf = (mine: number, rivals: readonly number[]) => {
	if (!rivals.length || !Number.isFinite(mine)) return 1;
	const ease = (gap: number) => easeInOut((gap - BAND.dead) / (BAND.span - BAND.dead));
	const best = Math.max(...rivals);
	return best > mine ? 1 + BAND.boost * ease(best - mine) : 1 - BAND.drag * ease(mine - best);
};

export type Phase = "idle" | "challenged" | "accepted" | "countdown" | "racing" | "finished";
/** How a race or a challenge ended: both crossed the line, it was turned down, nobody answered in time, it was called off before the start, somebody gave up, or somebody left the network. */
export type Ending = "finish" | "declined" | "lapsed" | "withdrawn" | "quit" | "left";
export type Side = "me" | "them";

/** What a race needs of the net: see net.ts. */
export interface RaceNet {
	post<T extends RaceType>(type: T, body: RaceBody<T>): boolean;
	on(event: "message", fn: (m: RaceMessage) => void): () => void;
	on(event: "leave", fn: (p: Presence) => void): () => void;
	peers(): Pick<Presence, "id" | "name" | "x" | "z">[];
}
/** The player as the race needs them: their id on the network (null when not connected), their name, where they are and, for laying a course, which way they face. */
export type Racer = { id: string | null; name: string; x: number; z: number; heading?: number };

export interface RaceState {
	phase: Phase;
	/** Who the race or challenge is with. */
	other: { id: string; name: string } | null;
	/** While challenged: whether the challenge is ours ("out") or theirs ("in"). */
	offer: "out" | "in" | null;
	/** How many buoys the course has (the finish line comes after them); 0 with no course. */
	legs: number;
	/** The next mark to pass: 0 the first buoy, `legs` the finish line, `legs + 1` once over it. */
	nextBuoy: number;
	/** The same for the other racer, as far as they have said. */
	theirBuoy: number;
	/** The colour of the next buoy, or null when the finish (or nothing) is next. */
	colour: Rgb | null;
	/** Seconds to the start, during the count. */
	countdown: number | null;
	/** Seconds since the start, while racing. */
	clock: number | null;
	/** Each racer's time over the course in seconds, once they have finished it. */
	mine: number | null;
	theirs: number | null;
	winner: Side | "tie" | null;
	/** How it ended, and whose doing that was; kept a few seconds into idle so that it can be said. */
	ended: Ending | null;
	by: Side | null;
}

/** Each buoy's paint: ahead of the player, the next to pass (lit, with a ring on the water), and passed (dim). */
export type Look = "ahead" | "next" | "passed";
const WHITE: Rgb = [0.95, 0.95, 0.92];
const DARK: Rgb = [0.08, 0.08, 0.1];

/** A spar buoy, its foot in the water at 0: a float, a tall pole in the buoy's colour with a white band for each place in the order, and a ball on top. */
export const drawBuoy = (n: number, look: Look) => {
	const colour = BUOY_COLOURS[n % BUOY_COLOURS.length]!;
	const [paint, band] = look === "passed" ? [shade(colour, 0.38), shade(WHITE, 0.45)] : [colour, WHITE];
	const parts = [painted(taper(0.15, 0.27, 0.55, 0, 0.08, 0, 8), paint), painted(taper(0.2, 0.23, 0.08, 0, 0.24, 0, 8), band), painted(post(0.055, 1.75, 0, 1.2, 0, 6), paint)];
	for (let k = 0; k <= n; k++) parts.push(painted(post(0.075, 0.08, 0, 0.62 + k * 0.18, 0, 6), band));
	parts.push(painted(ball(0.17, 0, 2.2), look === "next" ? LAMP : paint));
	if (look === "next") parts.push(painted(ring(0.55, 0.035, 0, 0).rotateX(Math.PI / 2).translate(0, 0.03, 0), LAMP));
	return mergeGeometries(parts);
};

/** The finish: a post at each end of its gate (along z), and a chequered banner between their tops. */
export const drawFinish = (look: Look) => {
	const half = GATE / 2;
	const parts: THREE.BufferGeometry[] = [];
	for (const z of [-half, half]) {
		parts.push(painted(taper(0.15, 0.27, 0.55, 0, 0.08, z, 8), WHITE), painted(post(0.06, 2.3, 0, 1.4, z, 6), WHITE));
		for (const y of [0.8, 1.5]) parts.push(painted(post(0.075, 0.22, 0, y, z, 6), DARK));
		parts.push(painted(ball(0.16, 0, 2.62, z), look === "next" ? LAMP : DARK));
	}
	const squares = 8;
	for (let k = 0; k < squares; k++) {
		const z = -half + ((k + 0.5) / squares) * GATE;
		for (const [y, flip] of [
			[2.32, 0],
			[2.14, 1],
		] as const)
			parts.push(painted(box(0.04, 0.18, GATE / squares, 0, y, z), (k + flip) % 2 ? DARK : WHITE));
	}
	if (look === "next") parts.push(painted(box(0.05, 0.02, GATE, 0, 0.03, 0), LAMP));
	return mergeGeometries(parts);
};

/**
 * The race with whoever is challenged or challenges, through `net`, for the player `me` describes. `tick` once a
 * frame; `state()` is everything the interface shows. `now` is this machine's own clock in milliseconds
 * (`Date.now()`): it is only ever taken from itself. Nothing said between the two games is a time of day, so it
 * does not matter that their clocks disagree: the start is so long from when it is said (less the time the saying
 * took to arrive), and each finish is how long that racer took by their own clock.
 */
export const createRace = (scene: TessellateScene, net: RaceNet, me: () => Racer, options: { now?: () => number; land?: (x: number, z: number) => boolean } = {}) => {
	const now = options.now ?? (() => Date.now());
	const material = scene.shader(vertex(1, 0.5), FRAGMENT);

	let phase: Phase = "idle";
	let offer: "out" | "in" | null = null;
	let other: { id: string; name: string } | null = null;
	let course: Course | null = null;
	let seed = 0;
	/** When the phase began; the agreed start; when the outcome was known. */
	let since = 0;
	/** When we said yes, on our own clock: from then to hearing the start is there and back between the two games. */
	let answered = 0;
	let start = 0;
	let decided = 0;
	let next = 0;
	let theirNext = 0;
	let mine: number | null = null;
	let theirs: number | null = null;
	let winner: Side | "tie" | null = null;
	let ended: Ending | null = null;
	let by: Side | null = null;
	let endedAt = 0;
	let last: Point | null = null;
	let drift = { x: 0, z: 0 };

	// The course on the water: one mesh a mark, each with its three looks made up front.
	type Drawn = { mark: Mark; mesh: THREE.Mesh; looks: Record<Look, THREE.BufferGeometry>; look: Look };
	let drawn: Drawn[] = [];
	const place = (d: Drawn) => {
		d.mesh.position.set(d.mark.x - drift.x, 0, d.mark.z - drift.z);
		d.mesh.rotation.y = -d.mark.a;
	};
	const clear = () => {
		for (const d of drawn) {
			scene.drop(d.mesh);
			for (const g of Object.values(d.looks)) g.dispose();
		}
		drawn = [];
	};
	const lay = (c: Course) => {
		clear();
		const marks = [...c.buoys, c.finish];
		drawn = marks.map((mark, n) => {
			const finish = n === c.buoys.length;
			const looks = { ahead: finish ? drawFinish("ahead") : drawBuoy(n, "ahead"), next: finish ? drawFinish("next") : drawBuoy(n, "next"), passed: finish ? drawFinish("passed") : drawBuoy(n, "passed") };
			const d: Drawn = { mark, mesh: scene.adopt(new THREE.Mesh(looks.ahead, material)), looks, look: "ahead" };
			place(d);
			return d;
		});
		paint(0);
	};
	const paint = (time: number) => {
		const lit = phase === "accepted" || phase === "countdown" || phase === "racing";
		drawn.forEach((d, n) => {
			const look: Look = n < next ? "passed" : n === next && lit ? "next" : "ahead";
			if (look !== d.look) {
				d.look = look;
				d.mesh.geometry = d.looks[look];
			}
			// The next mark breathes, so that it is found at a glance.
			const k = look === "next" ? 1 + 0.06 * Math.sin(time * 5) : 1;
			d.mesh.scale.set(k, k, k);
		});
	};

	const self = () => me().id;
	const say = <T extends RaceType>(type: T, body: Omit<RaceBody<T>, "to">, to = other?.id) => {
		if (to) net.post(type, { ...body, to } as RaceBody<T>);
	};
	const nameOf = (id: string, fallback = "A player") => net.peers().find((p) => p.id === id)?.name ?? fallback;
	const legs = () => course?.buoys.length ?? 0;
	const markAt = (n: number) => (course ? (n < course.buoys.length ? course.buoys[n] : n === course.buoys.length ? course.finish : undefined) : undefined);

	/** Back to idle, saying how it ended. */
	const idle = (how: Ending | null, who: Side | null) => {
		phase = "idle";
		offer = null;
		other = null;
		course = null;
		next = theirNext = 0;
		mine = theirs = null;
		winner = null;
		last = null;
		ended = how;
		by = who;
		endedAt = now();
		clear();
	};
	const enter = (p: Phase) => {
		phase = p;
		since = now();
	};
	/** The race over for whatever reason: if both times are in, who was quicker; otherwise whoever did not give up or leave. */
	const decide = (how: Ending, who: Side | null, won: Side | "tie") => {
		if (phase !== "finished") enter("finished");
		winner = won;
		ended = how;
		by = who;
		decided = now();
	};
	const settle = () => {
		if (mine === null || theirs === null) return;
		decide("finish", null, mine < theirs ? "me" : mine > theirs ? "them" : "tie");
	};
	const busy = () => phase !== "idle" && phase !== "finished";

	const take = (m: Extract<RaceMessage, { t: "race:challenge" }>) => {
		idle(null, null);
		enter("challenged");
		offer = "in";
		other = { id: m.from, name: m.name ?? nameOf(m.from) };
		course = m.course;
		seed = m.seed;
	};

	const hear = (m: RaceMessage) => {
		const id = self();
		if (!id || m.to !== id || m.from === id) return;
		const ours = other?.id === m.from;
		switch (m.t) {
			case "race:challenge":
				if (!fair(m.course, me())) return;
				if (phase === "challenged" && offer === "out" && ours) {
					// Both challenged each other at once: the challenge from the id that sorts first stands, in both games.
					if (m.from < id) take(m);
					return;
				}
				if (busy()) return say("race:answer", { yes: false }, m.from);
				return take(m);
			case "race:answer":
				if (phase === "challenged" && offer === "out" && ours) {
					if (!m.yes) return idle("declined", "them");
					start = now() + LEAD;
					enter("countdown");
					return say("race:start", { in: LEAD });
				}
				// A yes that came after the challenge lapsed or was called off: they are told, so that they do not wait for a start.
				if (m.yes) say("race:quit", {}, m.from);
				return;
			case "race:start":
				if (phase === "accepted" && ours) {
					// Their word took about half of there-and-back to get here: that much of the lead has already gone.
					const there = Math.min(MOST_LAG, Math.max(0, now() - answered)) / 2;
					start = now() + m.in - there;
					return enter("countdown");
				}
				if (!ours) say("race:quit", {}, m.from);
				return;
			case "race:gate":
				if (ours && (phase === "racing" || phase === "finished") && m.n === theirNext && m.n < legs()) theirNext++;
				return;
			case "race:finish":
				// How long they took, by their own clock; it has to be about how long the race has been going by ours.
				if (ours && (phase === "racing" || phase === "finished") && theirs === null && winner === null && theirNext === legs() && Math.abs(m.took - (now() - start)) <= FINISH_SLACK) {
					theirs = m.took / 1000;
					theirNext = legs() + 1;
					settle();
				}
				return;
			case "race:quit":
				if (!ours) return;
				if (phase === "challenged" || phase === "accepted") return idle("withdrawn", "them");
				if (phase === "countdown" || phase === "racing" || (phase === "finished" && winner === null)) decide("quit", "them", "me");
				return;
		}
	};

	const gone = (p: Presence) => {
		if (other?.id !== p.id) return;
		if (phase === "challenged" || phase === "accepted") idle("left", "them");
		else if (phase === "countdown" || phase === "racing" || (phase === "finished" && winner === null)) decide("left", "them", "me");
	};

	const unhear = [net.on("message", hear), net.on("leave", gone)];

	/** The player has passed mark `n`: the others hear of it, and over the finish line the race is run. */
	const pass = (n: number, at: number) => {
		next = n + 1;
		const took = Math.max(1, at - start);
		if (n < legs()) return say("race:gate", { n, took });
		mine = took / 1000;
		say("race:finish", { took });
		enter("finished");
		settle();
	};

	/** Answers a challenge made to us. False if there is none. */
	const answer = (yes: boolean) => {
		if (phase !== "challenged" || offer !== "in" || !course) return false;
		// The game's own state first, then the word: on a quick network the reply can come back before `say` returns.
		const to = other?.id;
		if (!yes) {
			idle("declined", "me");
			say("race:answer", { yes }, to);
			return true;
		}
		enter("accepted");
		lay(course);
		answered = now();
		say("race:answer", { yes });
		return true;
	};

	return {
		/** Challenges a player on the network near enough to race; a course is laid ahead of us. False if they cannot be challenged now. */
		challenge(peerId: string) {
			const self = me();
			if (!self.id || peerId === self.id || busy()) return false;
			const peer = net.peers().find((p) => p.id === peerId);
			if (!peer || Math.hypot(peer.x - self.x, peer.z - self.z) > REACH) return false;
			// Ahead if the water is open there; otherwise swung round, a twelfth of a turn at a time, until it is.
			let laid: Course | null = null;
			for (let k = 0; k < 24 && !laid; k++) {
				seed = Math.floor(Math.random() * 2 ** 31);
				const turn = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6);
				const tried = courseFrom({ x: self.x, z: self.z, heading: (self.heading ?? 0) + turn }, seed);
				if (!options.land || onWater(tried, self, options.land)) laid = tried;
			}
			if (!laid) return false;
			idle(null, null);
			other = { id: peer.id, name: peer.name };
			course = laid;
			offer = "out";
			enter("challenged");
			say("race:challenge", { course: laid, seed, name: self.name });
			return true;
		},
		answer,
		/** Calls off a challenge, gives up a race, or puts away a finished one. False if there is nothing to quit. */
		quit() {
			if (phase === "idle") return false;
			if (phase === "challenged" && offer === "in") return answer(false);
			if (phase === "finished") {
				idle(null, null);
				return true;
			}
			say("race:quit", {});
			if (phase === "challenged" || phase === "accepted") idle("withdrawn", "me");
			else {
				mine = null;
				decide("quit", "me", "them");
			}
			return true;
		},
		/** Once a frame: the count, the buoys the player has passed since the last frame, and what lapses. `time` is the game's clock in seconds. */
		tick(time: number, _dt: number) {
			const t = now();
			if (phase === "challenged" && t - since > LAPSE) idle("lapsed", offer === "out" ? "them" : "me");
			else if (phase === "accepted" && t - since > START_WAIT) idle("lapsed", "them");
			else if (phase === "finished" && winner === null && t - since > WAIT_FINISH) decide("lapsed", "them", "me");
			else if (phase === "finished" && winner !== null && t - decided > SHOW) idle(null, null);
			else if (phase === "idle" && ended && t - endedAt > NOTE) ended = by = null;
			if (phase === "countdown" && !drawn.length && course) lay(course);
			if (phase === "countdown" && t >= start) enter("racing");
			if (phase === "countdown" || phase === "racing") {
				const at = me();
				const to = { x: at.x, z: at.z };
				if (phase === "racing" && last && Math.hypot(to.x - last.x, to.z - last.z) <= JUMP) {
					for (let mark = markAt(next); mark && passed(mark, last, to); mark = markAt(next)) pass(next, t);
				}
				last = to;
			}
			paint(time);
		},
		/** Slides the course with the world under a town that has drifted `dx`, `dz`. */
		shift(dx: number, dz: number) {
			drift = { x: dx, z: dz };
			for (const d of drawn) place(d);
		},
		/** The share of its way the player's craft is given just now (`bandOf`): 1 but while racing, and once over the line. */
		band() {
			if (phase !== "racing" || !course || !other || mine !== null) return 1;
			const them = net.peers().find((p) => p.id === other?.id);
			if (!them) return 1;
			const at = me();
			return bandOf(progressOf(course, next, at), [progressOf(course, theirNext, them)]);
		},
		state(): RaceState {
			const t = now();
			const n = legs();
			return {
				phase,
				other: other && { id: other.id, name: nameOf(other.id, other.name) },
				offer: phase === "challenged" ? offer : null,
				legs: n,
				nextBuoy: next,
				theirBuoy: theirNext,
				colour: course && next < n ? BUOY_COLOURS[next % BUOY_COLOURS.length]! : null,
				countdown: phase === "countdown" ? Math.max(0, (start - t) / 1000) : null,
				clock: phase === "racing" ? (t - start) / 1000 : null,
				mine,
				theirs,
				winner,
				ended,
				by,
			};
		},
		/** For tests: the course, the agreed start and each mark as drawn. */
		debug: () => ({
			phase,
			course,
			seed,
			start: phase === "countdown" || phase === "racing" || phase === "finished" ? start : null,
			marks: drawn.map((d) => ({ x: d.mesh.position.x, z: d.mesh.position.z, look: d.look })),
		}),
		dispose() {
			for (const off of unhear) off();
			clear();
			material.dispose();
		},
	};
};

export type Race = ReturnType<typeof createRace>;
