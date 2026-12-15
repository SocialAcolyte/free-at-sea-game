/**
 * Games between friends on the same Wi-Fi, for two to eight: a race round the buoys, an air race through gates in the
 * sky, tag, king of the hill, capture the buoy, and a sea fight. Whoever opens a game hosts it: everyone near is
 * asked, those who say yes are in, and the host starts it when they will. The host keeps the score and says it four
 * times a second; each player says only what they alone can know (a gate passed, a rival soaked).
 *
 * Nothing in a game hurts anybody. Where it allows them, the craft carry water cannons and flares (game.ts fires
 * them): a soaking shoves a boat off its line and drowns its engine for a moment, and knocks the buoy loose from
 * whoever has it; a flare dazzles a pilot. Bases are never touched.
 *
 * The rules (`boardFor`, `play`, `struck`, `standings`, `airCourseFrom`, `passedAir`) are plain arithmetic, tested in
 * tests/unit/match.test.ts. `createMatch` keeps a game, says and hears its messages through the net, and draws it.
 * Every point it is given or gives is in the world's own frame, before drift, as the net's presences are.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { type Course, type HitKind, type Mark, MATCH_MOST, type MatchBody, type MatchMessage, type MatchMode, type MatchType, type Presence, type Score } from "./net";
import { bandOf, BUOY_COLOURS, courseFrom, drawBuoy, drawFinish, GATE, JUMP, type Look, passed, progressOf, REACH } from "./race";
import { ball, FRAGMENT, LAMP, painted, post, ring, type Rgb, shade, taper, vertex } from "./shapes";

export type { HitKind, MatchMode, Score } from "./net";

/** What each game is, what wins it, and whether the craft are armed in it. */
export const MODES: Record<MatchMode, { name: string; about: string; timed: boolean; best: "time" | "low" | "high"; armed: boolean }> = {
	race: { name: "Race", about: "Round the buoys and over the line: first home wins", timed: false, best: "time", armed: false },
	air: { name: "Air race", about: "Through the gates in the sky: first home wins", timed: false, best: "time", armed: false },
	tag: { name: "Tag", about: "Touch someone to make them it: the least time as it wins", timed: true, best: "low", armed: true },
	hill: { name: "King of the hill", about: "Hold the ring alone to score: soak the others out of it", timed: true, best: "high", armed: true },
	buoy: { name: "Capture the buoy", about: "Take the buoy and keep it: a soaking knocks it loose", timed: true, best: "high", armed: true },
	fight: { name: "Sea fight", about: "Soak the others: the most hits wins", timed: true, best: "high", armed: true },
};
export const MODE_ORDER: readonly MatchMode[] = ["race", "air", "tag", "hill", "buoy", "fight"];
/** How long a game runs: the buoys of a race, and the minutes of the others. */
export const LENGTHS = [
	{ name: "Short", legs: 3, seconds: 120 },
	{ name: "Medium", legs: 5, seconds: 180 },
	{ name: "Long", legs: 8, seconds: 300 },
] as const;

/** An open game not started in this long lapses; a race runs at most this long past its first finisher. */
export const OPEN_LAPSE = 90_000;
export const RACE_AFTER = 60_000;
/** Milliseconds from the host's start to the off: the count. */
export const LEAD = 3000;
/** How often the host says the score. */
export const STATE_EVERY = 250;
/** A host not heard from in this long has gone, and the game with them. */
export const HOST_SILENT = 6000;
/** The ring of king of the hill, and where the buoy is put down: this far across, laid where the host is. */
export const ARENA = 5;
/** How near is a touch in tag, a grab of the buoy, and a steal of it from whoever has it (world units: a boat's length). */
export const TAG_REACH = 1.1;
export const GRAB = 1;
export const STEAL = 1.1;
/** Who has just been made it cannot tag back whoever made them for this long; who has just lost the buoy cannot take it again for this long. */
export const TAG_BACK = 3000;
export const LOOSE = 2000;
/** Whoever has the buoy keeps it this long before it can be stolen. */
export const HOLD_GRACE = 1500;
/** In a sea fight, one player's hits count no oftener than this. */
export const HIT_EVERY = 600;
/** Higher than this over the sea, a player is flying, and does not count in the ring or for a touch. */
export const LOW = 1.5;
/**
 * An air race: the course a sea race's would be, two and a half times as long in every leg, and each gate a hoop in
 * the sky this high over the sea, so wide and so tall.
 */
export const AIR = { stretch: 2.6, low: 2.5, high: 10, width: 7, tall: 4 } as const;

/** Somebody in a game, where they are: in the world's frame, `y` how high they are flying (0 on the water). */
export interface Player {
	id: string;
	x: number;
	y: number;
	z: number;
}
/** What the host keeps of a game while it runs. Times are the host's own clock, milliseconds. */
export interface Board {
	mode: MatchMode;
	scores: Record<string, number>;
	it: string | null;
	tagger: string | null;
	taggedAt: number;
	holder: string | null;
	heldAt: number;
	buoy: { x: number; z: number };
	loose: Record<string, number>;
	shot: Record<string, number>;
	arena: { x: number; z: number };
}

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
const mm = (n: number) => Math.round(n * 1000) / 1000;

/** An air race's course: the sea course from the same start and seed, stretched, each mark given a height. The same for a seed every time. */
export const airCourseFrom = (start: { x: number; z: number; heading: number }, seed: number, legs = 4): Course => {
	const sea = courseFrom(start, seed, legs);
	const rand = randOf(seed ^ 0x5bd1e995);
	const lift = (m: Mark): Mark => ({ x: mm(start.x + (m.x - start.x) * AIR.stretch), z: mm(start.z + (m.z - start.z) * AIR.stretch), a: m.a, y: mm(AIR.low + rand() * (AIR.high - AIR.low)) });
	return { buoys: sea.buoys.map(lift), finish: lift(sea.finish) };
};
/** Whether a move went through a gate in the sky: across it as a sea gate (only wider), and no higher or lower than half its height off its middle. */
export const passedAir = (mark: Mark, from: Player, to: Player) => passed(mark, from, to, AIR.width) && Math.abs((from.y + to.y) / 2 - (mark.y ?? 0)) <= AIR.tall / 2;

/** A fresh board for a game among `players`, laid where the host is. Tag begins with somebody it, chosen by the seed. */
export const boardFor = (mode: MatchMode, players: readonly string[], at: { x: number; z: number }, seed: number): Board => {
	const first = players.length ? (players[Math.floor(randOf(seed)() * players.length)] ?? null) : null;
	return {
		mode,
		scores: Object.fromEntries(players.map((id) => [id, 0])),
		it: mode === "tag" ? first : null,
		tagger: null,
		taggedAt: -Infinity,
		holder: null,
		heldAt: -Infinity,
		buoy: { x: at.x, z: at.z },
		loose: {},
		shot: {},
		arena: { x: at.x, z: at.z },
	};
};

const near = (a: Player, b: { x: number; z: number }, reach: number) => Math.hypot(a.x - b.x, a.z - b.z) <= reach;
const low = (p: Player) => p.y <= LOW;

/** One step of a timed game, `dt` seconds at `now`: who is it, who has the buoy, who holds the ring, and their scores. */
export const play = (board: Board, players: readonly Player[], dt: number, now: number) => {
	const here = players.filter((p) => p.id in board.scores);
	const of = (id: string | null) => here.find((p) => p.id === id) ?? null;
	switch (board.mode) {
		case "tag": {
			if (!of(board.it)) board.it = here[0]?.id ?? null;
			const it = of(board.it);
			if (!it) return;
			board.scores[it.id] = (board.scores[it.id] ?? 0) + dt;
			if (!low(it)) return;
			const touched = here.find((p) => p.id !== it.id && low(p) && near(p, it, TAG_REACH) && !(p.id === board.tagger && now - board.taggedAt < TAG_BACK));
			if (touched) {
				board.tagger = it.id;
				board.taggedAt = now;
				board.it = touched.id;
			}
			return;
		}
		case "hill": {
			const inside = here.filter((p) => low(p) && near(p, board.arena, ARENA / 2));
			const king = inside.length === 1 ? inside[0] : undefined;
			if (king) board.scores[king.id] = (board.scores[king.id] ?? 0) + dt;
			return;
		}
		case "buoy": {
			const holder = of(board.holder);
			if (board.holder && !holder) board.holder = null;
			if (holder) {
				board.buoy = { x: holder.x, z: holder.z };
				board.scores[holder.id] = (board.scores[holder.id] ?? 0) + dt;
				if (now - board.heldAt < HOLD_GRACE) return;
				const thief = here.find((p) => p.id !== holder.id && low(p) && near(p, holder, STEAL) && now >= (board.loose[p.id] ?? -Infinity));
				if (thief) {
					board.loose[holder.id] = now + LOOSE;
					board.holder = thief.id;
					board.heldAt = now;
				}
				return;
			}
			const taker = here.find((p) => low(p) && near(p, board.buoy, GRAB) && now >= (board.loose[p.id] ?? -Infinity));
			if (taker) {
				board.holder = taker.id;
				board.heldAt = now;
			}
			return;
		}
		default:
			return;
	}
};

/**
 * A soaking, as the host hears of it: in a sea fight a hit to the shooter (no oftener than `HIT_EVERY`), in capture
 * the buoy the buoy knocked loose from whoever had it, a little way on from them the way they were shoved. Returns
 * whether it counted.
 */
export const struck = (board: Board, shooter: string, victim: string, push: { dx: number; dz: number }, now: number) => {
	if (!(shooter in board.scores) || !(victim in board.scores) || shooter === victim) return false;
	if (board.mode === "fight") {
		if (now - (board.shot[shooter] ?? -Infinity) < HIT_EVERY) return false;
		board.shot[shooter] = now;
		board.scores[shooter] = (board.scores[shooter] ?? 0) + 1;
		return true;
	}
	if (board.mode === "buoy" && board.holder === victim) {
		const d = Math.hypot(push.dx, push.dz) || 1;
		board.buoy = { x: board.buoy.x + (push.dx / d) * 1.6, z: board.buoy.z + (push.dz / d) * 1.6 };
		board.holder = null;
		board.loose[victim] = now + LOOSE;
		return true;
	}
	return false;
};

/** The scores in order, best first, each with its place (equal scores share one). A race's unfinished come last. */
export const standings = (mode: MatchMode, scores: readonly Score[]) => {
	const best = MODES[mode].best;
	const key = (v: number) => (best === "high" ? -v : v);
	const sorted = [...scores].sort((a, b) => key(a[1]) - key(b[1]));
	let place = 0;
	return sorted.map(([id, value], n) => {
		const before = sorted[n - 1];
		if (!before || before[1] !== value) place = n + 1;
		return { id, value, place };
	});
};

/** A score as it is said: seconds as minutes and seconds, a race's time to a tenth, hits as a count. */
export const scoreText = (mode: MatchMode, value: number) => {
	if (mode === "fight") return `${value} ${value === 1 ? "hit" : "hits"}`;
	if (!Number.isFinite(value)) return "not home";
	if (MODES[mode].best === "time") return `${value.toFixed(1)} s`;
	const s = Math.round(value);
	return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s} s`;
};

/** A race or an air race's course: the stretch of water (or sky) ahead of the host. */
export const courseFor = (mode: MatchMode, at: { x: number; z: number; heading: number }, seed: number, length: number) => {
	const legs = LENGTHS[length]?.legs ?? 4;
	return mode === "air" ? airCourseFrom(at, seed, legs) : courseFrom(at, seed, legs);
};

export type MatchPhase = "idle" | "open" | "in" | "countdown" | "playing" | "over";
/** Who is in a game, as the interface shows them. */
export interface Seat {
	id: string;
	name: string;
}
export interface MatchState {
	phase: MatchPhase;
	/** The games near enough to join that others have opened, newest first. */
	invites: { id: string; host: string; mode: MatchMode }[];
	mode: MatchMode | null;
	hosting: boolean;
	host: string;
	players: Seat[];
	length: number;
	/** Seconds to the off, during the count; left in a timed game; since the off, in a race. */
	countdown: number | null;
	left: number | null;
	clock: number | null;
	/** In a race: the next mark, and how many buoys there are before the finish. */
	next: number;
	legs: number;
	/** The scores in order, best first, with names. */
	table: { id: string; name: string; value: number; place: number }[];
	it: string | null;
	holder: string | null;
	/** Whether the craft are armed: water cannons and flares fire. */
	armed: boolean;
	/** Why it ended, while it is still said. */
	ended: "done" | "host" | "lapsed" | null;
}

/** The player as a game needs them: their id on the network (null when not connected), their name, where they are and which way they face. */
export type Contestant = { id: string | null; name: string; x: number; y: number; z: number; heading: number };
export interface MatchNet {
	post<T extends MatchType>(type: T, body: MatchBody<T>): boolean;
	on(event: "match", fn: (m: MatchMessage) => void): () => void;
	on(event: "leave", fn: (p: Presence) => void): () => void;
	peers(): Pick<Presence, "id" | "name" | "x" | "y" | "z" | "playing">[];
}

const WHITE: Rgb = [0.95, 0.95, 0.92];
const RED: Rgb = [0.95, 0.22, 0.14];
/** A hoop in the sky for an air race, standing across its course (along z), with a lamp at each side and its number in bands. */
const drawHoop = (n: number, look: Look, finish: boolean) => {
	const colour = finish ? WHITE : BUOY_COLOURS[n % BUOY_COLOURS.length]!;
	const paint = look === "passed" ? shade(colour, 0.4) : colour;
	const r = AIR.width / 2;
	const parts = [painted(new THREE.TorusGeometry(r, 0.12, 6, 28).rotateY(Math.PI / 2).scale(1, AIR.tall / AIR.width, 1), paint)];
	for (const z of [-r, r]) parts.push(painted(ball(0.32, 0, 0, z), look === "next" ? LAMP : paint));
	if (finish) for (let k = 0; k < 10; k++) parts.push(painted(new THREE.BoxGeometry(0.1, 0.3, 0.3).translate(0, AIR.tall / 2, -r + (k + 0.5) * (AIR.width / 10)), k % 2 ? [0.08, 0.08, 0.1] : WHITE));
	return mergeGeometries(parts);
};
/** The ring of king of the hill, floating on the water: a red-and-white boom laid in a circle, with a lamp at each quarter. */
const drawArena = () => {
	const parts = [];
	const pieces = 24;
	for (let k = 0; k < pieces; k++) {
		const a = (k / pieces) * Math.PI * 2;
		parts.push(painted(new THREE.CylinderGeometry(0.09, 0.09, (Math.PI * ARENA) / pieces, 6).rotateZ(Math.PI / 2).rotateY(-a - Math.PI / 2).translate((Math.cos(a) * ARENA) / 2, 0.04, (Math.sin(a) * ARENA) / 2), k % 2 ? WHITE : RED));
	}
	for (let k = 0; k < 4; k++) parts.push(painted(post(0.05, 0.8, (Math.cos((k * Math.PI) / 2) * ARENA) / 2, 0.4, (Math.sin((k * Math.PI) / 2) * ARENA) / 2, 6), WHITE), painted(ball(0.12, (Math.cos((k * Math.PI) / 2) * ARENA) / 2, 0.85, (Math.sin((k * Math.PI) / 2) * ARENA) / 2), LAMP));
	return mergeGeometries(parts);
};
/** The buoy to capture: a fat gold float with a pole and a pennant, and a lamp that shows it from far off. */
const drawPrize = () =>
	mergeGeometries([
		painted(taper(0.22, 0.34, 0.5, 0, 0.1, 0, 10), [1, 0.78, 0.1]),
		painted(ring(0.3, 0.05, 0, 0).rotateX(Math.PI / 2).translate(0, 0.25, 0), WHITE),
		painted(post(0.04, 1.4, 0, 1, 0, 6), WHITE),
		painted(new THREE.BoxGeometry(0.02, 0.3, 0.5).translate(0, 1.55, 0.25), [1, 0.78, 0.1]),
		painted(ball(0.14, 0, 1.75), LAMP),
	]);

/**
 * A game with whoever is near, through `net`, for the player `me` describes. `tick` once a frame; `state()` is
 * everything the interface shows; `soaked` is what game.ts calls when its player's water cannon, flare or water drop
 * hits one of the others. `now` is this machine's own clock in milliseconds: only lengths of time are said.
 */
export const createMatch = (scene: TessellateScene, net: MatchNet, me: () => Contestant, options: { now?: () => number; hit?: (kind: HitKind, from: string, push: { dx: number; dz: number }) => void } = {}) => {
	const now = options.now ?? (() => Date.now());
	const material = scene.shader(vertex(1, 0.5), FRAGMENT);
	const still = scene.shader(vertex(0, 0), FRAGMENT);

	let phase: MatchPhase = "idle";
	let id = "";
	let mode: MatchMode = "race";
	let length = 1;
	let seed = 0;
	let hostId = "";
	let hostName = "";
	let at = { x: 0, z: 0, heading: 0 };
	let course: Course | null = null;
	let seats: Seat[] = [];
	let board: Board | null = null;
	let since = 0;
	let start = 0;
	let over = 0;
	let hostHeard = 0;
	let lastSaid = 0;
	let left: number | null = null;
	let scores: Score[] = [];
	let it: string | null = null;
	let holder: string | null = null;
	let buoyAt: { x: number; z: number } | null = null;
	let next = 0;
	/** In a race: the next mark of each of the others, as they have said they passed the one before (for `band`). */
	const theirNext = new Map<string, number>();
	let lastSpot: Player | null = null;
	let firstHome = 0;
	let ended: MatchState["ended"] = null;
	let drift = { x: 0, z: 0 };
	const invites = new Map<string, { id: string; host: string; hostId: string; mode: MatchMode; length: number; seed: number; at: { x: number; z: number; heading: number }; course?: Course; heard: number }>();

	const self = () => me().id;
	/** Whether the game is under way, asked afresh (a call may just have ended it). */
	const underWay = () => phase === "playing";
	const hosting = () => phase !== "idle" && hostId !== "" && hostId === self();
	const say = <T extends MatchType>(type: T, body: Omit<MatchBody<T>, "game">) => net.post(type, { ...body, game: id } as unknown as MatchBody<T>);
	const nameOf = (who: string) => seats.find((s) => s.id === who)?.name ?? net.peers().find((p) => p.id === who)?.name ?? (who === self() ? me().name : "A player");

	// ── What is drawn: the course's marks or hoops, the ring, the buoy ──
	type Drawn = { mark: Mark; mesh: THREE.Mesh; looks: Record<Look, THREE.BufferGeometry>; look: Look };
	let marks: Drawn[] = [];
	let arena: THREE.Mesh | null = null;
	let prize: THREE.Mesh | null = null;
	const clear = () => {
		for (const d of marks) {
			scene.drop(d.mesh);
			for (const g of Object.values(d.looks)) g.dispose();
		}
		marks = [];
		for (const one of [arena, prize]) {
			if (!one) continue;
			scene.drop(one);
			one.geometry.dispose();
		}
		arena = prize = null;
	};
	const lay = () => {
		clear();
		if (course) {
			const all = [...course.buoys, course.finish];
			const air = mode === "air";
			marks = all.map((mark, n) => {
				const finish = n === course!.buoys.length;
				const make = (look: Look) => (air ? drawHoop(n, look, finish) : finish ? drawFinish(look) : drawBuoy(n, look));
				const looks = { ahead: make("ahead"), next: make("next"), passed: make("passed") };
				return { mark, mesh: scene.adopt(new THREE.Mesh(looks.ahead, air ? still : material)), looks, look: "ahead" };
			});
		}
		if (mode === "hill") arena = scene.adopt(new THREE.Mesh(drawArena(), material));
		if (mode === "buoy") prize = scene.adopt(new THREE.Mesh(drawPrize(), material));
		place(0);
	};
	const place = (time: number) => {
		const lit = phase === "countdown" || phase === "playing";
		marks.forEach((d, n) => {
			d.mesh.position.set(d.mark.x - drift.x, d.mark.y ?? 0, d.mark.z - drift.z);
			d.mesh.rotation.y = -d.mark.a;
			const look: Look = n < next ? "passed" : n === next && lit ? "next" : "ahead";
			if (look !== d.look) {
				d.look = look;
				d.mesh.geometry = d.looks[look];
			}
			const k = look === "next" ? 1 + 0.06 * Math.sin(time * 5) : 1;
			d.mesh.scale.set(k, k, k);
		});
		if (arena) arena.position.set(at.x - drift.x, 0, at.z - drift.z);
		if (prize) {
			// With somebody, it rides on their bow; loose, it floats where it fell.
			const spot = buoyAt ?? at;
			const on = holder ? net.peers().find((p) => p.id === holder) : null;
			const mine = holder && holder === self() ? me() : null;
			const [x, z, y] = mine ? [mine.x, mine.z, Math.max(0, mine.y) + 0.6] : on ? [on.x, on.z, Math.max(0, on.y) + 0.6] : [spot.x, spot.z, 0];
			prize.position.set(x - drift.x, y, z - drift.z);
			prize.rotation.y = time * (holder ? 2 : 0.4);
		}
	};

	/** Back to idle, saying why for a moment. */
	const end = (why: MatchState["ended"]) => {
		phase = why === "done" ? "over" : "idle";
		ended = why;
		over = now();
		board = null;
		if (phase === "idle") {
			clear();
			seats = [];
			course = null;
		}
	};

	const everyone = (): Player[] => {
		const peers = net.peers();
		return seats
			.map((s) => {
				if (s.id === self()) {
					const m = me();
					return { id: s.id, x: m.x, y: Math.max(0, m.y), z: m.z };
				}
				const p = peers.find((one) => one.id === s.id);
				return p && p.playing !== false ? { id: s.id, x: p.x, y: Math.max(0, p.y), z: p.z } : null;
			})
			.filter((p): p is Player => p !== null);
	};

	const sayScore = () => {
		// A race has no board: the host still says the times so far, so that the others know the host is there.
		if (!board) return void say("match:state", { to: "all", left: 0, scores: scores.map(([who, v]): Score => [who, Number.isFinite(v) ? v : 999_999]) });
		scores = Object.entries(board.scores);
		it = board.it;
		holder = board.holder;
		buoyAt = board.buoy;
		say("match:state", { to: "all", left: Math.max(0, left ?? 0) * 1000, scores, ...(board.it ? { it: board.it } : {}), ...(board.holder ? { holder: board.holder } : {}), ...(board.mode === "buoy" ? { buoy: board.buoy } : {}) });
	};

	net.on("leave", (p) => {
		invites.forEach((one, key) => one.hostId === p.id && invites.delete(key));
		if (phase === "idle" || phase === "over") return;
		if (p.id === hostId && !hosting()) return end("host");
		seats = seats.filter((s) => s.id !== p.id);
	});

	net.on("match", (m) => {
		const t = now();
		if (m.t === "match:open") {
			const mine = me();
			if (Math.hypot(m.at.x - mine.x, m.at.z - mine.z) > REACH) return;
			invites.set(m.game, { id: m.game, host: m.name ?? nameOf(m.from), hostId: m.from, mode: m.mode, length: m.length, seed: m.seed, at: m.at, ...(m.course ? { course: m.course } : {}), heard: t });
			return;
		}
		if (m.game !== id) {
			// A game we are not in: only its end or the host leaving it matters, to take the invite down.
			if (m.t === "match:end" || m.t === "match:start" || (m.t === "match:leave" && invites.get(m.game)?.hostId === m.from)) invites.delete(m.game);
			return;
		}
		if (m.from === hostId) hostHeard = t;
		switch (m.t) {
			case "match:join":
				if (!hosting() || phase !== "open" || seats.length >= MATCH_MOST || seats.some((s) => s.id === m.from)) return;
				seats.push({ id: m.from, name: m.name ?? nameOf(m.from) });
				return;
			case "match:leave":
				if (m.from === hostId && !hosting()) return end("host");
				seats = seats.filter((s) => s.id !== m.from);
				if (board) delete board.scores[m.from];
				return;
			case "match:start":
				if (hosting() || m.from !== hostId || (phase !== "in" && phase !== "open")) return;
				seats = m.players;
				if (!seats.some((s) => s.id === self())) return end(null);
				phase = "countdown";
				start = t + m.in;
				since = t;
				next = 0;
				theirNext.clear();
				lastSpot = null;
				return;
			case "match:state":
				if (m.from !== hostId || hosting()) return;
				left = MODES[mode].timed ? m.left / 1000 : null;
				// In a race the host's times are merged with what we have heard ourselves: one may come before the other.
				scores = MODES[mode].timed ? m.scores : [...m.scores, ...scores.filter(([who]) => !m.scores.some(([one]) => one === who))];
				it = m.it ?? null;
				holder = m.holder ?? null;
				buoyAt = m.buoy ?? buoyAt;
				return;
			case "match:pass": {
				if (MODES[mode].best !== "time") return;
				theirNext.set(m.from, Math.max(theirNext.get(m.from) ?? 0, m.n + 1));
				const finish = course ? m.n >= course.buoys.length : false;
				if (finish) record(m.from, m.took / 1000);
				return;
			}
			case "match:hit":
				// The host counts it; whoever it was aimed at feels it.
				if (board && hosting()) struck(board, m.from, m.to, { dx: m.dx, dz: m.dz }, t);
				if (m.to === self() && phase === "playing") options.hit?.(m.kind, nameOf(m.from), { dx: m.dx, dz: m.dz });
				return;
			case "match:end":
				if (m.from !== hostId) return;
				scores = m.scores;
				return end("done");
			default:
				return;
		}
	});

	/** A racer home in `took` seconds: the host keeps it, and ends the race when everyone is in. */
	const record = (who: string, took: number) => {
		if (!scores.some(([one]) => one === who)) scores = [...scores, [who, took]];
		if (!hosting()) return;
		if (!firstHome) firstHome = now();
		if (seats.every((s) => scores.some(([one]) => one === s.id))) finish();
	};
	const finish = () => {
		const table: Score[] = MODES[mode].best === "time" ? seats.map((s) => [s.id, scores.find(([one]) => one === s.id)?.[1] ?? Infinity]) : board ? Object.entries(board.scores) : scores;
		// Not home is said as a very long time: the wire carries numbers only.
		scores = table.map(([who, v]) => [who, Number.isFinite(v) ? v : 999_999]);
		say("match:end", { to: "all", scores });
		end("done");
	};

	return {
		/** Opens a game of `mode` here, for anyone near to join. */
		open(what: MatchMode, long = 1) {
			const m = me();
			if (!m.id || (phase !== "idle" && phase !== "over")) return false;
			clear();
			phase = "open";
			mode = what;
			length = Math.max(0, Math.min(2, long));
			seed = Math.floor(Math.random() * 2 ** 31);
			id = `${m.id}-${seed.toString(36)}`;
			hostId = m.id;
			hostName = m.name;
			at = { x: m.x, z: m.z, heading: m.heading };
			course = MODES[what].best === "time" ? courseFor(what, at, seed, length) : null;
			seats = [{ id: m.id, name: m.name }];
			scores = [];
			ended = null;
			since = hostHeard = now();
			buoyAt = null;
			lay();
			return say("match:open", { to: "all", mode: what, length, seed, at, name: m.name, ...(course ? { course } : {}) });
		},
		/** Says yes to an open game. */
		join(game: string) {
			const one = invites.get(game);
			const m = me();
			if (!one || !m.id || (phase !== "idle" && phase !== "over")) return false;
			invites.delete(game);
			phase = "in";
			id = one.id;
			mode = one.mode;
			length = one.length;
			seed = one.seed;
			hostId = one.hostId;
			hostName = one.host;
			at = one.at;
			course = one.course ?? null;
			seats = [];
			scores = [];
			ended = null;
			since = hostHeard = now();
			buoyAt = null;
			lay();
			return say("match:join", { to: one.hostId, name: m.name });
		},
		/** Turns an invitation down: it is not shown again. */
		decline(game: string) {
			invites.delete(game);
		},
		/** The host starts the game with whoever has joined. */
		start() {
			if (!hosting() || phase !== "open") return false;
			phase = "countdown";
			start = now() + LEAD;
			since = now();
			next = 0;
			theirNext.clear();
			lastSpot = null;
			firstHome = 0;
			scores = [];
			board = MODES[mode].timed ? boardFor(mode, seats.map((s) => s.id), at, seed) : null;
			left = MODES[mode].timed ? (LENGTHS[length]?.seconds ?? 180) : null;
			return say("match:start", { to: "all", in: LEAD, players: seats });
		},
		/** Leaves the game (the host calling it off for everyone), or puts away a finished one. */
		leave() {
			if (phase === "over") return end(null);
			if (phase === "idle") return;
			say("match:leave", { to: "all" });
			end(null);
		},
		/** That the player's cannon, flare or water drop has hit `victim`, shoved the way `push` says. */
		soaked(victim: string, kind: HitKind, push: { dx: number; dz: number }) {
			if (phase !== "playing" || !MODES[mode].armed || !seats.some((s) => s.id === victim)) return false;
			const mine = self();
			if (board && mine) struck(board, mine, victim, push, now());
			return say("match:hit", { to: victim, kind, dx: push.dx, dz: push.dz });
		},
		/** Who may be soaked just now: the others in an armed game under way. */
		targets: () => (phase === "playing" && MODES[mode].armed ? seats.map((s) => s.id).filter((one) => one !== self()) : []),
		tick(time: number, dt: number) {
			const t = now();
			for (const [key, one] of invites) if (t - one.heard > OPEN_LAPSE) invites.delete(key);
			if (phase === "over" && t - over > 20_000) end(null);
			if ((phase === "open" || phase === "in") && t - since > OPEN_LAPSE) {
				if (hosting()) say("match:leave", { to: "all" });
				end("lapsed");
			}
			if (!hosting() && phase !== "idle" && phase !== "over" && phase !== "open" && t - hostHeard > HOST_SILENT && phase !== "in") end("host");
			if (phase === "countdown" && t >= start) phase = "playing";
			if (phase === "playing") {
				if (board && left !== null) {
					play(board, everyone(), dt, t);
					left -= dt;
					if (t - lastSaid >= STATE_EVERY) {
						lastSaid = t;
						sayScore();
					}
					if (left <= 0) finish();
				}
				if (!board && hosting() && t - lastSaid >= STATE_EVERY * 4) {
					lastSaid = t;
					sayScore();
				}
				// The race: each player times themselves past the marks, and says so.
				// A timed game may have just ended above (`finish`): only a race still under way goes on.
				if (course && underWay()) {
					const m = me();
					const spot: Player = { id: m.id ?? "", x: m.x, y: Math.max(0, m.y), z: m.z };
					const mark = next < course.buoys.length ? course.buoys[next] : next === course.buoys.length ? course.finish : undefined;
					if (mark && lastSpot && Math.hypot(spot.x - lastSpot.x, spot.z - lastSpot.z) < JUMP) {
						const through = mode === "air" ? passedAir(mark, lastSpot, spot) : passed(mark, lastSpot, spot, GATE);
						if (through) {
							const took = t - start;
							say("match:pass", { to: "all", n: next, took });
							if (next === course.buoys.length && m.id) record(m.id, took / 1000);
							next++;
						}
					}
					lastSpot = spot;
					if (hosting() && firstHome && t - firstHome > RACE_AFTER) finish();
				}
			}
			place(time);
		},
		/**
		 * In a race or an air race, the share of its way the player's craft is given just now (race.ts `bandOf`), from
		 * how far along the course they are against the others in it: 1 in any other game, and once over the line.
		 */
		band() {
			const run = course;
			if (phase !== "playing" || !run || MODES[mode].best !== "time" || next > run.buoys.length) return 1;
			const m = me();
			const rivals = net
				.peers()
				.filter((p) => p.id !== m.id && seats.some((s) => s.id === p.id))
				.map((p) => progressOf(run, theirNext.get(p.id) ?? 0, p));
			return bandOf(progressOf(run, next, m), rivals);
		},
		/** Slides what is drawn with the world: `x`, `z` is the drift to take off. */
		shift(x: number, z: number) {
			drift = { x, z };
		},
		state(): MatchState {
			const t = now();
			const named = standings(mode, scores).map((row) => ({ ...row, name: nameOf(row.id) }));
			return {
				phase,
				invites: [...invites.values()].sort((a, b) => b.heard - a.heard).map((one) => ({ id: one.id, host: one.host, mode: one.mode })),
				mode: phase === "idle" ? null : mode,
				hosting: hosting(),
				host: hostName,
				players: seats,
				length,
				countdown: phase === "countdown" ? Math.max(0, (start - t) / 1000) : null,
				left: phase === "playing" && left !== null ? Math.max(0, left) : null,
				clock: phase === "playing" && MODES[mode].best === "time" ? (t - start) / 1000 : null,
				next,
				legs: course?.buoys.length ?? 0,
				table: named,
				it,
				holder,
				armed: (phase === "playing" || phase === "countdown") && MODES[mode].armed,
				ended,
			};
		},
		debug: () => ({ phase, id, mode, hostId, seats, board, course, next, scores }),
	};
};
export type Match = ReturnType<typeof createMatch>;
