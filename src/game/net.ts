/**
 * Other people on the same Wi-Fi, sailing the same sea: each page says where its player is, and hears where the
 * others are, through the relay in `scripts/net/serve.mjs`. Nothing here draws: the game asks `peers()` who is about
 * and puts them in the world itself.
 *
 * A game that was not served by the relay (the dev server, the browser suite, a copy opened anywhere else) has nobody
 * to sail with and never tries to connect, unless it is handed a `url`. One that loses the relay carries on alone,
 * says nothing, and tries again every few seconds.
 *
 * What a player does to the ground (dug, tunnelled, planted) goes to everyone on the same seas as well (`shareWorld`):
 * each change as it is made, and the whole of it when a page comes in, so that all see the same ground.
 */
import { type Caves, CAVE, type CaveSave } from "./caves";
import { DIG, type DigField, isWork, WORK_TOOLS, type WorkId } from "./dig";
import { isPlantingKind, type Planting, type PlantingKind } from "./landbuild";

/** One player as the others see them. */
export interface Presence {
	id: string;
	name: string;
	x: number;
	y: number;
	z: number;
	heading: number;
	/** What they are aboard, if anything. */
	vessel: string | null;
	tint: [number, number, number];
	/** Where their base is: its middle, what it comes to (`town`), and what is built of it (`mods`, with its key `mk`). */
	base?: { x: number; z: number; town?: Town; mk?: number; mods?: Mods } | null;
	/** Who they look like: a look's id from skins.ts. */
	look?: string;
	/** What is in their hand (a tool's id from tech.ts), and whether it is a telescope drawn out at the eye. */
	tool?: string;
	up?: boolean;
	/** False while they are on the start screen, not yet in a game. */
	playing?: boolean;
	/**
	 * What they stand on, which says what `y` is measured from: a deck of their town (above the still sea: the town
	 * rides the swell where whoever is looking draws it), the land (above the still sea, as it lies), or the water
	 * (below its surface). In a boat `y` is how deep it has dived, or above zero how high it is flying.
	 */
	on?: "deck" | "land" | "water";
	/** Their boat, lying where they left it, while they are not aboard. */
	craft?: { x: number; z: number; heading: number; vessel: string };
	/** True while their game is not being drawn (the tab is hidden) or their connection has dropped and may come back: they are where they were. */
	away?: boolean;
	/**
	 * The seas their world is laid out on (biomes.ts `atlasKey`: its seed, and the one sea it is all of, if it is) and
	 * where their world's own middle lies on that atlas. Left out for a world from before there were seeds.
	 */
	atlas?: { key: string; x: number; z: number };
}

/** The shortest gap between two of our updates: ten a second at the most. */
export const SEND_EVERY = 100;
/** A town that has not changed is sent again this often, for whoever lost it; it also goes at once when it changes and when somebody joins. */
export const BASE_EVERY = 5000;
/** Somebody not heard from for this long has left, whether or not the relay said so. */
export const FORGET_AFTER = 5000;
/** Somebody who is away (a hidden tab, a dropped connection) is kept this long without a word before they are taken to have left. */
export const AWAY_AFTER = 60_000;
/** With no frame to say where we are (the tab is hidden), what was last said is said again this often. */
export const HEARTBEAT = 1000;
/** A relay that has gone this long without a word (it sends one every five seconds) is taken to be lost, and tried again. */
export const RELAY_SILENT = 15_000;
/** How often a lost or missing relay is tried again. */
export const RETRY_EVERY = 5000;
/** The tag the relay adds to the page it serves. */
export const NET_META = "free-at-sea-net";

const OPEN = 1;

/** Where a world lies on the seas, as main.ts knows it: the frame it shares (`atlas`, none for a world from before seeds) and how far it is set `aside`. */
export interface WorldFrame {
	atlas: Presence["atlas"];
	aside: { x: number; z: number };
}

interface Options {
	url?: string;
	WebSocketImpl?: typeof WebSocket;
	now?: () => number;
	/** Where this tab's id is kept, so that a connection lost and made again is the same player: the tab's own store unless given. */
	storage?: Pick<Storage, "getItem" | "setItem"> | null;
	/** Random hex of a length, for a new id and its key. */
	random?: (length: number) => string;
	/** The world whose changes are shared (`shareWorld`'s, unless given). */
	world?: () => WorldLink | null;
}

const ID_KEY = "free-at-sea:net:id";
const hex = (length: number) => {
	const bytes = new Uint8Array(Math.ceil(length / 2));
	if (typeof crypto !== "undefined") crypto.getRandomValues(bytes);
	else for (let n = 0; n < bytes.length; n++) bytes[n] = Math.floor(Math.random() * 256);
	return [...bytes]
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("")
		.slice(0, length);
};
const tabStore = () => {
	try {
		return typeof sessionStorage === "undefined" ? null : sessionStorage;
	} catch {
		return null;
	}
};

/**
 * A build's key: a number that is the same for the same parts in the same places and, as near as makes no
 * difference, another for any other. It is made from what is built, not from how many times it has been changed, so
 * a build opened afresh (another base, a reload) is never taken for the one a friend already has.
 */
export const modsKey = (o: readonly [number, number], d: readonly number[]) => {
	let h = 0x811c9dc5;
	const mix = (n: number) => {
		// Whole numbers and fractions alike: the value to the millimetre, a byte at a time.
		let v = Math.round(n * 1000) | 0;
		for (let k = 0; k < 4; k++) {
			h = Math.imul(h ^ (v & 0xff), 0x01000193);
			v >>= 8;
		}
	};
	mix(o[0]);
	mix(o[1]);
	mix(d.length);
	for (const n of d) mix(n);
	return h >>> 0;
};

/** The relay that served this page, or null if it was served some other way. */
const relayUrl = (): string | null => {
	if (typeof document === "undefined" || typeof location === "undefined" || !location.host) return null;
	const meta = document.querySelector(`meta[name="${NET_META}"]`);
	if (!meta) return null;
	const path = meta.getAttribute("content") || "/net";
	return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${path.startsWith("/") ? path : `/${path}`}`;
};

const round = (n: number) => Math.round(n * 1000) / 1000;
/** Positions to the millimetre: what is sent is no longer than it needs to be. */
const rounded = <T>(value: T): T => {
	if (typeof value === "number") return round(value) as T;
	if (Array.isArray(value)) return value.map(rounded) as T;
	if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, rounded(v)])) as T;
	return value;
};

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
/**
 * A player's base as the others are told of it: what it comes to, counted as the tiers count it (tiers.ts), and who
 * lives there. What is built goes with it in `mods`, part for part. A player on a game from before the free builder
 * sends its hex decks with it (`decks`, berths, uses, levels): those are not read, and their base is drawn from their
 * kit alone.
 */
export interface Town {
	/** Cells of deck built with the kit, and machines at work. */
	cells: number;
	machines: number;
	residents: number;
}
/**
 * What a player has built freely on the grid (blocks.ts), packed: `k` changes when the build does, `o` is where the
 * grid's own origin lies from the town's middle, and `d` is four numbers a module (its cell, then what it is:
 * material, shape, turn and paint in one). A town's message carries `mk`, the `k` of the build that goes with it, every
 * time, and the build itself only when it has changed and now and then for whoever has just come.
 */
export interface Mods {
	k: number;
	o: [number, number];
	d: number[];
	/**
	 * Where there is more than one structure (works.ts): four numbers each, its id and its frame from the grid's
	 * origin (x, z, yaw); and `s`, the structure each module is in, one number a module. A build all on the first
	 * structure's grid sends neither, as before there were structures.
	 */
	f?: number[];
	s?: number[];
}
/** The most modules sent: what fits in one message. */
export const MODS_MOST = 2500;
const modsOf = (m: unknown): Mods | null => {
	if (!m || typeof m !== "object") return null;
	const { k, o, d } = m as Record<string, unknown>;
	if (!finite(k) || !Array.isArray(o) || o.length !== 2 || !finite(o[0]) || !finite(o[1]) || !Array.isArray(d) || d.length > MODS_MOST * 4 || d.length % 4 || !d.every(finite)) return null;
	const { f, s } = m as Record<string, unknown>;
	const frames = Array.isArray(f) && f.length <= 400 && f.length % 4 === 0 && f.every(finite) ? { f } : {};
	const which = frames.f && Array.isArray(s) && s.length === d.length / 4 && s.every(finite) ? { s } : {};
	return { k, o: [o[0], o[1]], d, ...(frames.f && which.s ? { ...frames, ...which } : {}) };
};
/** The most a count in a town can be: a base far bigger than one message could carry is still said to be so. */
const TOWN_MOST = 1e6;
const count = (n: unknown) => (finite(n) && n >= 0 ? Math.min(TOWN_MOST, Math.round(n)) : null);
const townOf = (t: unknown): Town | null => {
	if (!t || typeof t !== "object") return null;
	const { cells, machines, residents } = t as Record<string, unknown>;
	const [c, m, r] = [count(cells), count(machines), count(residents)];
	return c === null || m === null || r === null ? null : { cells: c, machines: m, residents: r };
};

/** A mark of a race course, in the world's own frame: where it stands, and the way the course runs past it (radians, +x toward +z). */
export interface Mark {
	x: number;
	z: number;
	a: number;
	/** For a gate in the sky (an air race): how high its middle is over the still sea. */
	y?: number;
}
/** A race course: the buoys to pass in order, then the finish line. */
export interface Course {
	buoys: Mark[];
	finish: Mark;
}
/** The most buoys a course may have. */
export const MOST_BUOYS = 8;

/**
 * What two racers say to each other (see race.ts), each naming who it is from and who it is for: a challenge with its
 * course, the answer, the challenger's start, each buoy passed and the finish crossed, and giving up. No time of day
 * is ever sent, only lengths of time in milliseconds: the start is `in` so long from when it is said, and a buoy or
 * the finish `took` so long from the start. Two machines whose clocks disagree still agree on those.
 */
export type RaceMessage =
	| { t: "race:challenge"; from: string; to: string; course: Course; seed: number; name?: string }
	| { t: "race:answer"; from: string; to: string; yes: boolean }
	| { t: "race:start"; from: string; to: string; in: number }
	| { t: "race:gate"; from: string; to: string; n: number; took: number }
	| { t: "race:finish"; from: string; to: string; took: number }
	| { t: "race:quit"; from: string; to: string };
export type RaceType = RaceMessage["t"];
/** What a page says with `post`: the message without its type and sender, which `post` adds. */
export type RaceBody<T extends RaceType> = Omit<Extract<RaceMessage, { t: T }>, "t" | "from">;

const idOf = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 40;
const FAR = 1e6;
const markOf = (v: unknown): Mark | null => {
	if (!v || typeof v !== "object" || Array.isArray(v)) return null;
	const { x, z, a } = v as Record<string, unknown>;
	if (!finite(x) || !finite(z) || !finite(a) || Math.abs(x) > FAR || Math.abs(z) > FAR || Math.abs(a) > 100) return null;
	const { y } = v as Record<string, unknown>;
	if (y !== undefined) return finite(y) && Math.abs(y) <= 100 ? { x, z, a, y } : null;
	return { x, z, a };
};
const courseOf = (v: unknown): Course | null => {
	if (!v || typeof v !== "object" || Array.isArray(v)) return null;
	const { buoys, finish } = v as Record<string, unknown>;
	if (!Array.isArray(buoys) || buoys.length < 1 || buoys.length > MOST_BUOYS) return null;
	const marks = buoys.map(markOf);
	const end = markOf(finish);
	if (!end || marks.some((m) => !m)) return null;
	return { buoys: marks as Mark[], finish: end };
};
/** A length of time in milliseconds: more than none, and no more than a day. */
const span = (v: unknown): v is number => finite(v) && v > 0 && v <= 86_400_000;

/** A racer's message as it came off the wire, or null if it is not one of the known kinds, whole and well formed. Only the known fields are kept. */
export const readMessage = (m: Record<string, unknown>): RaceMessage | null => {
	const { t, from, to } = m;
	if (!idOf(from) || !idOf(to)) return null;
	switch (t) {
		case "race:challenge": {
			const course = courseOf(m.course);
			const { seed, name } = m;
			if (!course || !finite(seed) || !Number.isInteger(seed) || seed < 0 || seed > 2 ** 32) return null;
			if (name !== undefined && (typeof name !== "string" || name.length > 40)) return null;
			return name === undefined ? { t, from, to, course, seed } : { t, from, to, course, seed, name };
		}
		case "race:answer":
			return typeof m.yes === "boolean" ? { t, from, to, yes: m.yes } : null;
		case "race:start":
			return span(m.in) && m.in <= 60_000 ? { t, from, to, in: m.in } : null;
		case "race:finish":
			return span(m.took) ? { t, from, to, took: m.took } : null;
		case "race:gate": {
			const { n, took } = m;
			return finite(n) && Number.isInteger(n) && n >= 0 && n < MOST_BUOYS && span(took) ? { t, from, to, n, took } : null;
		}
		case "race:quit":
			return { t, from, to };
		default:
			return null;
	}
};

/**
 * The games friends play together (see match.ts): a race for many or in the air, tag, king of the hill, capture the
 * buoy and a sea fight. Whoever opens one is its host, and says what goes: who is in, when it starts, the scores, and
 * when it is over. Each player says what only they can know: that they have passed a gate, or soaked someone. Lengths
 * of time only, never a time of day, as for a race.
 */
export const MATCH_MODES = ["race", "air", "tag", "hill", "buoy", "fight"] as const;
export type MatchMode = (typeof MATCH_MODES)[number];
/** What a soaking was: a water cannon's jet, a flare, or a Be-200's load let go from overhead. */
export const HIT_KINDS = ["jet", "flare", "bomb"] as const;
export type HitKind = (typeof HIT_KINDS)[number];
/** The most players in one game. */
export const MATCH_MOST = 8;
/** A score as the host sends it: whose, and what (seconds, or hits). */
export type Score = [id: string, value: number];
export type MatchMessage =
	| { t: "match:open"; from: string; to: "all"; game: string; mode: MatchMode; length: number; seed: number; at: { x: number; z: number; heading: number }; name?: string; course?: Course }
	| { t: "match:join"; from: string; to: string; game: string; name?: string }
	| { t: "match:leave"; from: string; to: "all"; game: string }
	| { t: "match:start"; from: string; to: "all"; game: string; in: number; players: { id: string; name: string }[] }
	| { t: "match:pass"; from: string; to: "all"; game: string; n: number; took: number }
	| { t: "match:state"; from: string; to: "all"; game: string; left: number; scores: Score[]; it?: string; holder?: string; buoy?: { x: number; z: number } }
	| { t: "match:hit"; from: string; to: string; game: string; kind: HitKind; dx: number; dz: number }
	| { t: "match:end"; from: string; to: "all"; game: string; scores: Score[] };
export type MatchType = MatchMessage["t"];
export type MatchBody<T extends MatchType> = Omit<Extract<MatchMessage, { t: T }>, "t" | "from">;

const nameOf = (v: unknown): v is string => typeof v === "string" && v.length <= 40;
const pointOf = (v: unknown) => {
	if (!v || typeof v !== "object" || Array.isArray(v)) return null;
	const { x, z } = v as Record<string, unknown>;
	return finite(x) && finite(z) && Math.abs(x) <= FAR && Math.abs(z) <= FAR ? { x, z } : null;
};
const scoresOf = (v: unknown): Score[] | null => {
	if (!Array.isArray(v) || v.length > MATCH_MOST) return null;
	const out: Score[] = [];
	for (const one of v) {
		if (!Array.isArray(one) || one.length !== 2 || !idOf(one[0]) || !finite(one[1]) || Math.abs(one[1]) > 1e6) return null;
		out.push([one[0], one[1]]);
	}
	return out;
};

/** A message of a game as it came off the wire, or null if it is not one of the known kinds, whole and well formed. Only the known fields are kept. */
export const readMatch = (m: Record<string, unknown>): MatchMessage | null => {
	const { t, from, to, game } = m;
	if (!idOf(from) || !idOf(to) || !idOf(game)) return null;
	const all = to === "all";
	switch (t) {
		case "match:open": {
			const { mode, length, seed, at, name, course } = m;
			if (!all || typeof mode !== "string" || !(MATCH_MODES as readonly string[]).includes(mode)) return null;
			if (!finite(length) || !Number.isInteger(length) || length < 0 || length > 2) return null;
			if (!finite(seed) || !Number.isInteger(seed) || seed < 0 || seed > 2 ** 32) return null;
			const where = pointOf(at);
			const heading = at && typeof at === "object" ? (at as Record<string, unknown>).heading : undefined;
			if (!where || !finite(heading) || Math.abs(heading) > 100) return null;
			if (name !== undefined && !nameOf(name)) return null;
			const laid = course === undefined ? undefined : courseOf(course);
			if (laid === null) return null;
			return { t, from, to: "all", game, mode: mode as MatchMode, length, seed, at: { ...where, heading }, ...(name === undefined ? {} : { name }), ...(laid ? { course: laid } : {}) };
		}
		case "match:join":
			if (m.name !== undefined && !nameOf(m.name)) return null;
			return { t, from, to, game, ...(m.name === undefined ? {} : { name: m.name }) };
		case "match:leave":
			return all ? { t, from, to: "all", game } : null;
		case "match:start": {
			const { players } = m;
			if (!all || !span(m.in) || m.in > 60_000 || !Array.isArray(players) || players.length < 1 || players.length > MATCH_MOST) return null;
			const list: { id: string; name: string }[] = [];
			for (const p of players as unknown[]) {
				const one = p as Record<string, unknown> | null;
				if (!one || typeof one !== "object" || !idOf(one.id) || !nameOf(one.name)) return null;
				list.push({ id: one.id, name: one.name });
			}
			return { t, from, to: "all", game, in: m.in, players: list };
		}
		case "match:pass": {
			const { n, took } = m;
			return all && finite(n) && Number.isInteger(n) && n >= 0 && n <= MOST_BUOYS && span(took) ? { t, from, to: "all", game, n, took } : null;
		}
		case "match:state": {
			const { left, it, holder, buoy } = m;
			const scores = scoresOf(m.scores);
			if (!all || !scores || !finite(left) || left < 0 || left > 3_600_000) return null;
			if ((it !== undefined && !idOf(it)) || (holder !== undefined && !idOf(holder))) return null;
			const spot = buoy === undefined ? undefined : pointOf(buoy);
			if (spot === null) return null;
			return { t, from, to: "all", game, left, scores, ...(it === undefined ? {} : { it }), ...(holder === undefined ? {} : { holder }), ...(spot ? { buoy: spot } : {}) };
		}
		case "match:hit": {
			const { kind, dx, dz } = m;
			if (typeof kind !== "string" || !(HIT_KINDS as readonly string[]).includes(kind) || !finite(dx) || !finite(dz) || Math.abs(dx) > 10 || Math.abs(dz) > 10) return null;
			return { t, from, to, game, kind: kind as HitKind, dx, dz };
		}
		case "match:end": {
			const scores = scoresOf(m.scores);
			return all && scores ? { t, from, to: "all", game, scores } : null;
		}
		default:
			return null;
	}
};

/**
 * How far a player is set aside so that their world lies on the first player's seas and all: the gap between where
 * the shared frame's middle lies on each one's atlas. Null unless both worlds are laid out on the same seed.
 */
export const atlasAside = (ours: Presence["atlas"], theirs: Presence["atlas"]) => (ours && theirs && ours.key === theirs.key ? { x: Math.round(ours.x - theirs.x), z: Math.round(ours.z - theirs.z) } : null);

/** A player as another page described them, or null if what came is not one. Only the known fields are kept. */
const presence = (m: Record<string, unknown>): Presence | null => {
	const { id, name, x, y, z, heading, vessel, tint, base, look, playing, on, craft } = m;
	if (typeof id !== "string" || !id || typeof name !== "string") return null;
	if (!finite(x) || !finite(y) || !finite(z) || !finite(heading)) return null;
	if (vessel !== null && typeof vessel !== "string") return null;
	if (!Array.isArray(tint) || tint.length !== 3) return null;
	const [r, g, b] = tint as unknown[];
	if (!finite(r) || !finite(g) || !finite(b)) return null;
	const out: Presence = { id, name, x, y, z, heading, vessel, tint: [r, g, b] };
	if (base === null) out.base = null;
	else if (base !== undefined) {
		const town = base as Record<string, unknown>;
		if (typeof base !== "object" || !finite(town.x) || !finite(town.z)) return null;
		out.base = { x: town.x, z: town.z };
		const built = townOf(town.town);
		if (built) out.base.town = built;
		if (finite(town.mk)) out.base.mk = town.mk;
		const mods = modsOf(town.mods);
		if (mods) out.base.mods = mods;
	}
	if (typeof look === "string" && look.length < 40) out.look = look;
	// A player on an older game may still say they hold the magnifying glass: it is the telescope now.
	if (typeof m.tool === "string" && m.tool.length < 16) out.tool = m.tool === "glass" ? "telescope" : m.tool;
	if (m.up === true) out.up = true;
	if (playing === false) out.playing = false;
	if (m.away === true) out.away = true;
	if (on === "deck" || on === "land" || on === "water") out.on = on;
	if (craft && typeof craft === "object") {
		const c = craft as Record<string, unknown>;
		if (finite(c.x) && finite(c.z) && finite(c.heading) && typeof c.vessel === "string" && c.vessel.length < 24) out.craft = { x: c.x, z: c.z, heading: c.heading, vessel: c.vessel };
	}
	if (m.atlas && typeof m.atlas === "object") {
		const a = m.atlas as Record<string, unknown>;
		if (typeof a.key === "string" && a.key && a.key.length <= 48 && finite(a.x) && finite(a.z)) out.atlas = { key: a.key, x: a.x, z: a.z };
	}
	return out;
};

// ── The world as it is changed: the ground dug, tunnels cut, things planted ─────────────────────────────────────────

/**
 * What one player does to the ground that everyone on the same seas should see: the dig field lowered (dig.ts), the
 * rock carved as a volume (caves.ts), a plant put in or taken from (landbuild.ts). Positions are on the seas
 * (biomes.ts atlas), the frame two worlds on one seed share whatever their towns' `aside`: a page adds where its own
 * world's middle lies on them before it sends, and takes off its own when it hears.
 *
 * Each is said as what it comes to, not as how it was done, so that hearing it twice, or out of turn, or after the
 * same was heard in a snapshot, leaves the ground as once: a dig is the lattice's points as they now lie, and only a
 * deeper one is taken (the ground is only ever lowered); a cut is balls of carved space, and carving is a union; a
 * plant is put in only where there is none of its kind already.
 *
 * - `dig`: an `n` by `m` patch of the dig field's lattice, its first point at `x`, `z`, the points `DIG.cell` apart,
 *   x-major (`v[a * m + b]` is `a` steps along x and `b` along z), each in millimetres of units under the ground's own
 *   height (zero or below).
 * - `cave`: balls cut with the tool `w` (dig.ts `WorkId`): four numbers a ball, its middle and its radius.
 * - `plant`: a plant of `kind` at `x`, `z`, `age` days grown; `cut` when it has just been taken from (its age is then
 *   what it has grown back to), which is said over one already there.
 */
export type WorldEdit =
	| { k: "dig"; x: number; z: number; n: number; m: number; v: number[] }
	| { k: "cave"; w: WorkId; b: number[] }
	| { k: "plant"; kind: PlantingKind; x: number; z: number; age: number; cut?: true };

/** The world a game shares: what it is dug, carved and planted with, and what is to be drawn again when another player's change is put into it. All in the world's own frame. */
export interface SharedWorld {
	dig: Pick<DigField, "chunk" | "lower" | "save">;
	/** The tunnels and what draws them (none until the caves are made). */
	caves: () => { caves: Pick<Caves, "carve" | "save">; view: { update(chunks: readonly (readonly [number, number, number])[]): void } } | null;
	/** What is planted: put into as it stands (the same array the game draws and saves). */
	plants: Planting[];
	/** The game's day, fractional: what a plant's age is counted back from. */
	today: () => number;
	scenery: { dug(x0: number, z0: number, x1: number, z1: number): void };
	seabed: { dug(touched?: Iterable<string>): void };
	/** Something was changed: the game is to be saved. */
	changed: () => void;
}

/** The most edits kept waiting to be sent: a game that has nobody to send them to drops the oldest (a snapshot said on meeting covers them). */
export const EDITS_WAITING = 400;
/** The most of a message's text: the relay takes up to 64 KB a message (scripts/net/serve.mjs), and cuts off a page that sends more. */
export const EDIT_TEXT = 40_000;
/** The most plants kept, with everybody's put in. */
export const PLANTS_MOST = 1200;
/** The most balls a snapshot's tunnels are said in. */
export const CAVE_BALLS_MOST = 40_000;

const FAR_EDIT = 1e6;
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;
const r3 = (n: number) => Math.round(n * 1e3) / 1e3;

/** Edits as they came off the wire, each whole and well formed, or null if any is not. Only the known fields are kept. */
export const readEdits = (v: unknown): WorldEdit[] | null => {
	if (!Array.isArray(v) || v.length > 4000) return null;
	const out: WorldEdit[] = [];
	for (const one of v as unknown[]) {
		if (!one || typeof one !== "object" || Array.isArray(one)) return null;
		const e = one as Record<string, unknown>;
		if (e.k === "dig") {
			const { x, z, n, m } = e;
			if (!finite(x) || !finite(z) || Math.abs(x) > FAR_EDIT || Math.abs(z) > FAR_EDIT) return null;
			if (!Number.isInteger(n) || !Number.isInteger(m) || (n as number) < 1 || (m as number) < 1 || (n as number) > 32 || (m as number) > 32) return null;
			if (!Array.isArray(e.v) || e.v.length !== (n as number) * (m as number) || !e.v.every((d) => Number.isInteger(d) && d <= 0 && d >= -DIG.most * 1000)) return null;
			out.push({ k: "dig", x, z, n: n as number, m: m as number, v: e.v as number[] });
		} else if (e.k === "cave") {
			const { w, b } = e;
			if (typeof w !== "string" || !isWork(w) || !Array.isArray(b) || b.length < 4 || b.length % 4 || b.length > 4 * 4000 || !b.every(finite)) return null;
			for (let n = 0; n < b.length; n += 4) if (Math.abs(b[n] as number) > FAR_EDIT || Math.abs(b[n + 1] as number) > 100 || Math.abs(b[n + 2] as number) > FAR_EDIT || !((b[n + 3] as number) > 0) || (b[n + 3] as number) > 0.5) return null;
			out.push({ k: "cave", w, b });
		} else if (e.k === "plant") {
			const { kind, x, z, age, cut } = e;
			if (typeof kind !== "string" || !isPlantingKind(kind) || !finite(x) || !finite(z) || Math.abs(x) > FAR_EDIT || Math.abs(z) > FAR_EDIT || !finite(age) || age < 0 || age > 1e5) return null;
			if (cut !== undefined && cut !== true) return null;
			out.push({ k: "plant", kind, x, z, age, ...(cut ? { cut } : {}) });
		} else return null;
	}
	return out;
};

/** A point of the dig field's lattice: how far it lies under the ground's own height (zero, or below). */
const digPoint = (dig: SharedWorld["dig"], i: number, j: number) => {
	const { chunk } = DIG;
	const data = dig.chunk(Math.floor(i / chunk), Math.floor(j / chunk));
	return data ? (data[(((i % chunk) + chunk) % chunk) * chunk + (((j % chunk) + chunk) % chunk)] ?? 0) : 0;
};

/** The patch of the dig field round a point (world frame) as it now lies: what a stroke there is said as, with `x`, `z` its first point's place. */
export const digPatch = (dig: SharedWorld["dig"], x: number, z: number, r: number): Extract<WorldEdit, { k: "dig" }> => {
	const { cell } = DIG;
	const [i0, i1, j0, j1] = [Math.floor((x - r) / cell), Math.ceil((x + r) / cell), Math.floor((z - r) / cell), Math.ceil((z + r) / cell)];
	const [n, m] = [Math.min(32, i1 - i0 + 1), Math.min(32, j1 - j0 + 1)];
	const v: number[] = [];
	for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) v.push(Math.round(digPoint(dig, i0 + a, j0 + b) * 1000) || 0);
	return { k: "dig", x: i0 * cell, z: j0 * cell, n, m, v };
};

/** Q of caves.ts: steps of a stored distance in a cell. */
const CAVE_Q = 127 / CAVE.far;
/**
 * The carved space of a cave save, as balls: one at each lattice point inside it, as wide as it lies inside, the
 * deepest first and none where those already taken reach as far. Carved again, they make the same space.
 */
export const caveBalls = (save: CaveSave, most = CAVE_BALLS_MOST): number[] => {
	const { cell, chunk } = CAVE;
	const size = chunk * chunk * chunk;
	const inside: [number, number, number, number][] = [];
	for (const [cx, cy, cz, runs] of save.c) {
		let s = 0;
		for (let r = 0; r + 1 < runs.length && s < size; r += 2) {
			const [q, count] = [runs[r]!, runs[r + 1]!];
			if (q < 0)
				for (let n = s; n < Math.min(size, s + count); n++) {
					const [li, lj, lk] = [n % chunk, Math.floor(n / chunk) % chunk, Math.floor(n / (chunk * chunk))];
					inside.push([(cx * chunk + li) * cell, (cy * chunk + lj) * cell, (cz * chunk + lk) * cell, (-q / CAVE_Q) * cell]);
				}
			s += count;
		}
	}
	inside.sort((a, b) => b[3] - a[3]);
	// Within this of what is already carved, a point needs no ball of its own: a few of the stored steps.
	const ROOM = 2.5 * (cell / CAVE_Q);
	const BUCKET = 0.5;
	const near = new Map<string, number[]>();
	const out: number[] = [];
	for (const [x, y, z, r] of inside) {
		if (out.length >= most * 4) break;
		const [bx, by, bz] = [Math.floor(x / BUCKET), Math.floor(y / BUCKET), Math.floor(z / BUCKET)];
		let covered = false;
		for (let a = -1; a <= 1 && !covered; a++)
			for (let b = -1; b <= 1 && !covered; b++)
				for (let c = -1; c <= 1 && !covered; c++)
					for (const at of near.get(`${bx + a},${by + b},${bz + c}`) ?? []) {
						if (Math.hypot(out[at]! - x, out[at + 1]! - y, out[at + 2]! - z) - out[at + 3]! <= -r + ROOM) {
							covered = true;
							break;
						}
					}
		if (covered) continue;
		const k = `${bx},${by},${bz}`;
		near.set(k, [...(near.get(k) ?? []), out.length]);
		out.push(x, y, z, r);
	}
	return out;
};

/** What a game's world holds, said as edits on the seas (`at` is where the world's middle lies on them): the ground dug, the tunnels, the plants. */
export const worldSnapshot = (world: SharedWorld, at: { x: number; z: number }): WorldEdit[] => {
	const { cell, chunk } = DIG;
	const out: WorldEdit[] = [];
	for (const [cx, cz, v] of world.dig.save()) out.push({ k: "dig", x: r3(cx * chunk * cell + at.x), z: r3(cz * chunk * cell + at.z), n: chunk, m: chunk, v: v.map((d) => Math.max(-DIG.most * 1000, Math.min(0, Math.round(d))) || 0) });
	const caves = world.caves();
	if (caves) {
		const balls = caveBalls(caves.caves.save());
		for (let n = 0; n < balls.length; n += 4000) out.push({ k: "cave", w: "drill", b: balls.slice(n, n + 4000).map((v, i) => (i % 4 === 0 ? r4(v + at.x) : i % 4 === 2 ? r4(v + at.z) : r4(v))) });
	}
	const today = world.today();
	for (const p of world.plants) out.push({ k: "plant", kind: p.kind, x: r4(p.x + at.x), z: r4(p.z + at.z), age: r3(Math.max(0, today - p.day)) });
	return out;
};

/** Puts another player's edits into a world (`at` is where its middle lies on the seas), and has what they changed drawn again. How many changed anything. */
export const applyEdits = (world: SharedWorld, edits: readonly WorldEdit[], at: { x: number; z: number }) => {
	let changed = 0;
	for (const e of edits) {
		if (e.k === "dig") {
			const { cell } = DIG;
			const [i0, j0] = [Math.round((e.x - at.x) / cell), Math.round((e.z - at.z) / cell)];
			const touched = new Set<string>();
			for (let a = 0; a < e.n; a++)
				for (let b = 0; b < e.m; b++) {
					const want = (e.v[a * e.m + b] ?? 0) / 1000;
					const [i, j] = [i0 + a, j0 + b];
					const was = digPoint(world.dig, i, j);
					if (want >= was - 1e-4) continue;
					// The one lattice point, lowered to what it was said to be: a stroke no wider than half a step, flat.
					for (const k of world.dig.lower(i * cell, j * cell, cell * 0.5, was - want, undefined, DIG.most, false).touched) touched.add(k);
				}
			if (!touched.size) continue;
			changed++;
			world.scenery.dug(i0 * cell - cell, j0 * cell - cell, (i0 + e.n) * cell, (j0 + e.m) * cell);
			world.seabed.dug(touched);
		} else if (e.k === "cave") {
			const caves = world.caves();
			const tool = WORK_TOOLS[e.w];
			if (!caves || tool.kind === "pump") continue;
			const remesh = new Map<string, [number, number, number]>();
			for (let n = 0; n + 3 < e.b.length; n += 4) for (const c of caves.caves.carve(e.b[n]! - at.x, e.b[n + 1]!, e.b[n + 2]! - at.z, e.b[n + 3]!, tool).remesh) remesh.set(c.join(","), c);
			if (!remesh.size) continue;
			changed++;
			caves.view.update([...remesh.values()]);
		} else {
			const [x, z] = [e.x - at.x, e.z - at.z];
			const day = world.today() - e.age;
			const there = world.plants.find((p) => p.kind === e.kind && Math.hypot(p.x - x, p.z - z) < 0.005);
			if (there) {
				if (!e.cut || Math.abs(there.day - day) < 1e-3) continue;
				there.day = day;
			} else if (world.plants.length < PLANTS_MOST) world.plants.push({ kind: e.kind, x, z, day });
			else continue;
			changed++;
		}
	}
	if (changed) world.changed();
	return changed;
};

/** A world shared with the others: what the game says it has done to it, held until the net sends it. */
export interface WorldLink {
	world: SharedWorld;
	/** Edits in the world's own frame, waiting to go. */
	waiting: WorldEdit[];
	/** The ground dug round a point of the world, `r` round: said as it now lies. */
	dug(x: number, z: number, r: number): void;
	/** A ball cut out of the rock with a tool. */
	carved(tool: WorkId, x: number, y: number, z: number, r: number): void;
	/** A plant put in. */
	planted(p: Planting): void;
	/** A plant taken from: it has grown back to younger. */
	reaped(p: Planting): void;
	/** The game is put away: nothing more is shared from it, or put into it. */
	close(): void;
}
let sharing: WorldLink | null = null;
/** The world shared just now, if any. */
export const sharedWorld = () => sharing;
/** Shares a game's world with whoever is on the same seas (every net made sends what it does and puts in what the others do). The last game to share is the one shared. */
export const shareWorld = (world: SharedWorld): WorldLink => {
	const wait = (e: WorldEdit) => {
		link.waiting.push(e);
		if (link.waiting.length > EDITS_WAITING) link.waiting.splice(0, link.waiting.length - EDITS_WAITING);
	};
	const link: WorldLink = {
		world,
		waiting: [],
		dug: (x, z, r) => wait(digPatch(world.dig, x, z, r)),
		carved: (w, x, y, z, r) => wait({ k: "cave", w, b: [x, y, z, r] }),
		planted: (p) => wait({ k: "plant", kind: p.kind, x: p.x, z: p.z, age: Math.max(0, world.today() - p.day) }),
		reaped: (p) => wait({ k: "plant", kind: p.kind, x: p.x, z: p.z, age: Math.max(0, world.today() - p.day), cut: true }),
		close() {
			if (sharing === link) sharing = null;
			link.waiting.length = 0;
		},
	};
	sharing = link;
	return link;
};

/** Edits in the world's frame, moved onto the seas (`at` is where the world's middle lies on them). */
const onSeas = (e: WorldEdit, at: { x: number; z: number }): WorldEdit =>
	e.k === "cave" ? { ...e, b: e.b.map((v, i) => (i % 4 === 0 ? r4(v + at.x) : i % 4 === 2 ? r4(v + at.z) : r4(v))) } : e.k === "dig" ? { ...e, x: r3(e.x + at.x), z: r3(e.z + at.z) } : { ...e, x: r4(e.x + at.x), z: r4(e.z + at.z), age: r3(e.age) };

/** Edits in messages each short enough for the relay. */
export const editMessages = (edits: readonly WorldEdit[], most = EDIT_TEXT): WorldEdit[][] => {
	const out: WorldEdit[][] = [];
	let [now, length] = [[] as WorldEdit[], 0];
	for (const e of edits) {
		const size = JSON.stringify(e).length + 1;
		if (now.length && length + size > most) {
			out.push(now);
			[now, length] = [[], 0];
		}
		now.push(e);
		length += size;
	}
	if (now.length) out.push(now);
	return out;
};

export const createNet = (options: Options = {}) => {
	const now = options.now ?? (() => performance.now());
	const url = options.url ?? relayUrl();
	const Impl = options.WebSocketImpl ?? (typeof WebSocket === "undefined" ? undefined : WebSocket);
	const store = options.storage === undefined ? tabStore() : options.storage;
	const random = options.random ?? hex;
	const worldOf = options.world ?? sharedWorld;

	// Who this tab is: an id the relay is asked for again after a connection is lost, and a key only this tab and the
	// relay know, which is what lets it have that id back.
	const mine = (() => {
		try {
			const kept = JSON.parse(store?.getItem(ID_KEY) ?? "null") as { id?: unknown; key?: unknown } | null;
			if (kept && idOf(kept.id) && typeof kept.key === "string" && /^[0-9a-f]{8,64}$/.test(kept.key)) return { id: kept.id, key: kept.key };
		} catch {}
		return { id: random(8), key: random(24) };
	})();
	const keep = () => {
		try {
			store?.setItem(ID_KEY, JSON.stringify(mine));
		} catch {}
	};
	keep();

	let socket: WebSocket | null = null;
	/** Our id, once the relay has given one: kept while the connection is down, so that we are the same player when it is back. */
	let self: string | null = null;
	/** Whether the relay has greeted this connection: nothing is said before it has. */
	let greeted = false;
	/** Whether the next word on this connection is its first: only then can it be the relay's hello. */
	let first = true;
	let ticked = false;
	let lastWord = -Infinity;
	let lastTry = -Infinity;
	let lastSent = -Infinity;
	let lastAsked = -Infinity;
	let said: Omit<Presence, "id"> | null = null;
	let closed = false;
	let told = false;
	let baseSent: Presence["base"] = undefined;
	let baseSentAt = -Infinity;
	const counts = { tries: 0, sent: 0, heard: 0, ignored: 0, posted: 0, told: 0, edits: 0, applied: 0 };
	/** Where our world lies on the seas, as main.ts says (`frame`); none until it says. */
	let frameOf: (() => WorldFrame | null) | null = null;
	/** The world whose whole has been said to the others on this connection, and on which seas: it is said again for another. */
	let sharedWith: WorldLink | null = null;
	let sharedOn = "";
	let lastEdits = -Infinity;
	const others = new Map<string, { p: Presence; heard: number }>();
	const listeners = { join: [] as ((p: Presence) => void)[], leave: [] as ((p: Presence) => void)[], message: [] as ((m: RaceMessage) => void)[], match: [] as ((m: MatchMessage) => void)[] };

	const drop = (id: string) => {
		const other = others.get(id);
		if (!other) return;
		others.delete(id);
		for (const fn of [...listeners.leave]) fn(other.p);
	};

	const lost = (which: WebSocket) => {
		if (socket !== which) return;
		socket = null;
		greeted = false;
		try {
			which.close();
		} catch {}
	};

	/** Says where we are. The town is most of a message and seldom changes: it goes when it is another one, when somebody joins, and every few seconds for whoever lost it. */
	const tell = (me: Omit<Presence, "id">, t: number) => {
		if (!socket || self === null) return;
		lastSent = t;
		let say = me;
		if (me.base !== undefined && me.base === baseSent && t - baseSentAt < BASE_EVERY) {
			say = { ...me };
			delete say.base;
		} else {
			baseSent = me.base;
			baseSentAt = t;
		}
		try {
			socket.send(JSON.stringify({ t: "me", ...rounded(say), id: self }));
			counts.sent++;
		} catch {
			lost(socket);
		}
	};
	/** What we last said, said again as it stands and marked away: for a tab with no frames to say it. */
	const again = () => {
		if (!socket || socket.readyState !== OPEN || !greeted || self === null || !said) return;
		const t = now();
		if (t - lastAsked < HEARTBEAT || t - lastSent < HEARTBEAT) return;
		tell({ ...said, base: said.base, away: true }, t);
	};

	const hear = (data: unknown) => {
		lastWord = now();
		const opening = first;
		first = false;
		let m: unknown;
		try {
			m = typeof data === "string" ? JSON.parse(data) : null;
		} catch {
			m = null;
		}
		if (!m || typeof m !== "object" || Array.isArray(m)) return void counts.ignored++;
		const message = m as Record<string, unknown>;
		if (message.t === "hello") {
			// The relay's greeting is the first thing on a connection and nothing after it: a hello that comes later is
			// somebody else's doing, and is not allowed to change who we are.
			if (!opening || !idOf(message.id)) return void counts.ignored++;
			self = mine.id = message.id;
			keep();
			greeted = true;
			// Whoever is there is to be told our ground afresh, and to tell us theirs.
			sharedWith = null;
			// Whoever is there has to be told our town afresh.
			baseSentAt = -Infinity;
			if (!told) console.info(`Free at Sea: sailing with others on this network, as ${self}.`);
			told = true;
			return;
		}
		// The relay's own words: that it is still there, that somebody's connection has dropped, that they have gone.
		if (message.t === "tick") {
			ticked = true;
			return again();
		}
		if (message.t === "away" && typeof message.id === "string") {
			const other = others.get(message.id);
			if (other) other.p = { ...other.p, away: true };
			return;
		}
		if (message.t === "gone" && typeof message.id === "string") return drop(message.id);
		if (typeof message.t === "string" && message.t.startsWith("match:")) {
			const said = message.from === self ? null : readMatch(message);
			if (!said) return void counts.ignored++;
			counts.told++;
			for (const fn of [...listeners.match]) fn(said);
			return;
		}
		if (typeof message.t === "string" && message.t.startsWith("race:")) {
			const said = message.from === self ? null : readMessage(message);
			if (!said) return void counts.ignored++;
			counts.told++;
			for (const fn of [...listeners.message]) fn(said);
			return;
		}
		if (message.t === "edit" || message.t === "world") return heardEdits(message);
		if (message.t !== "me" || message.id === self) return void counts.ignored++;
		const p = presence(message);
		if (!p) return void counts.ignored++;
		counts.heard++;
		const before = others.get(p.id);
		const known = !!before;
		// A town is only sent now and then, and when it changes: between times the one last heard of stands.
		if (p.base === undefined && before?.p.base !== undefined) p.base = before.p.base;
		others.set(p.id, { p, heard: now() });
		if (!known) {
			// Somebody new has no town of ours yet: it goes with the next thing we say.
			baseSentAt = -Infinity;
			for (const fn of listeners.join) fn(p);
		}
	};

	/** Where our world's middle lies on the seas, and which seas they are; null if it is not known (no frame, or a world from before seeds). */
	const seas = () => {
		const frame = frameOf?.();
		const atlas = frame?.atlas;
		return frame && atlas && atlas.key ? { key: atlas.key, x: atlas.x + frame.aside.x, z: atlas.z + frame.aside.z } : null;
	};
	/** Edits said to `to` (everyone, or one player), in as many messages as they take. */
	const sayEdits = (t: "edit" | "world", edits: readonly WorldEdit[], key: string, to: string, ask = false) => {
		if (!socket || socket.readyState !== OPEN || !greeted || self === null) return false;
		const parts = editMessages(edits);
		// A world with nothing in it is still said, when asking: the others answer with theirs.
		if (!parts.length && t === "world") parts.push([]);
		for (const e of parts)
			try {
				socket.send(JSON.stringify({ t, to, sea: key, ...(ask ? { ask } : {}), e, from: self }));
				counts.edits += e.length;
			} catch {
				lost(socket);
				return false;
			}
		return true;
	};
	/** Another player's changes to the ground: put into ours, if we are on the same seas. Asked for ours, we say it to them. */
	const heardEdits = (message: Record<string, unknown>) => {
		if (!idOf(message.from) || message.from === self || (message.to !== "all" && message.to !== self)) return void counts.ignored++;
		const link = worldOf();
		const at = seas();
		const edits = readEdits(message.e);
		if (!link || !at || message.sea !== at.key || !edits) return void counts.ignored++;
		counts.applied += applyEdits(link.world, edits, at);
		if (message.t === "world" && message.ask === true) sayEdits("world", worldSnapshot(link.world, at), at.key, message.from);
	};
	/**
	 * Our world, shared: the whole of it said to everyone (who say theirs back) when it is first shared on a connection
	 * or on other seas, and after that each change as it is made, ten times a second at the most.
	 */
	const share = () => {
		const link = worldOf();
		if (!link || !socket || socket.readyState !== OPEN || !greeted || self === null) return;
		const at = seas();
		if (!at) return;
		if (sharedWith !== link || sharedOn !== at.key) {
			link.waiting.length = 0;
			if (sayEdits("world", worldSnapshot(link.world, at), at.key, "all", true)) [sharedWith, sharedOn] = [link, at.key];
			return;
		}
		const t = now();
		if (!link.waiting.length || t - lastEdits < SEND_EVERY) return;
		lastEdits = t;
		const edits = link.waiting.splice(0).map((e) => onSeas(e, at));
		sayEdits("edit", edits, at.key, "all");
	};

	const connect = () => {
		if (closed || socket || !url || !Impl || now() - lastTry < RETRY_EVERY) return;
		lastTry = now();
		counts.tries++;
		let next: WebSocket;
		try {
			next = new Impl(`${url}${url.includes("?") ? "&" : "?"}id=${encodeURIComponent(mine.id)}&key=${encodeURIComponent(mine.key)}`);
		} catch {
			return;
		}
		socket = next;
		greeted = false;
		first = true;
		ticked = false;
		lastWord = now();
		next.onmessage = (event: MessageEvent) => {
			if (socket === next) hear(event.data);
		};
		next.onclose = () => lost(next);
		next.onerror = () => lost(next);
	};

	/** Lets go of anybody not heard from lately, and tries the relay again if it is time to. */
	const tick = () => {
		const t = now();
		for (const [id, other] of others) if (t - other.heard > (other.p.away ? AWAY_AFTER : FORGET_AFTER)) drop(id);
		// A relay that keeps time and has stopped: the connection is dead without having closed. It is made again.
		if (socket && ticked && t - lastWord > RELAY_SILENT) lost(socket);
		connect();
	};

	/** Hears when somebody joins or leaves, or a racer's or a game's message comes. Returns what stops it hearing. */
	function on(event: "join" | "leave", fn: (p: Presence) => void): () => void;
	function on(event: "message", fn: (m: RaceMessage) => void): () => void;
	function on(event: "match", fn: (m: MatchMessage) => void): () => void;
	function on(event: "join" | "leave" | "message" | "match", fn: ((p: Presence) => void) | ((m: RaceMessage) => void) | ((m: MatchMessage) => void)) {
		const list = listeners[event] as unknown[];
		list.push(fn);
		return () => {
			const at = list.indexOf(fn);
			if (at >= 0) list.splice(at, 1);
		};
	}

	function post<T extends RaceType>(type: T, body: RaceBody<T>): boolean;
	function post<T extends MatchType>(type: T, body: MatchBody<T>): boolean;
	function post(type: string, body: object) {
		if (!socket || socket.readyState !== OPEN || !greeted || self === null) return false;
		try {
			socket.send(JSON.stringify({ ...rounded(body), t: type, from: self }));
			counts.posted++;
			return true;
		} catch {
			lost(socket);
			return false;
		}
	}

	connect();

	return {
		connected: () => !!socket && socket.readyState === OPEN && greeted && self !== null,
		self: () => self,
		/** Where we are, for the others. Called every frame; at most ten a second go out. Give the same `base` object while it is the same town. */
		send(me: Omit<Presence, "id">) {
			tick();
			said = me;
			lastAsked = now();
			if (!socket || socket.readyState !== OPEN || !greeted || self === null) return;
			const t = now();
			share();
			if (t - lastSent < SEND_EVERY) return;
			tell(me, t);
		},
		/** Everyone else heard from in the last five seconds. */
		peers(): Presence[] {
			tick();
			return [...others.values()].map((other) => other.p);
		},
		/**
		 * For when no frame is being drawn (a hidden tab draws none): keeps us among the others by saying again where we
		 * last were, marked away, and looks after the connection. Call it about once a second; it does nothing while
		 * `send` is being called.
		 */
		beat() {
			tick();
			again();
			share();
		},
		/** Says where our world lies on the seas (main.ts knows): until it does, and while there are no seas, the ground is not shared. */
		frame(fn: () => WorldFrame | null) {
			frameOf = fn;
		},
		/** Says something to the others at once, not held to ten a second: `{ t: type, from: our id, ...body }`. False if there is nobody to say it to. */
		post,
		on,
		/** Leaves the network for good: everybody else leaves the world, and nothing is tried again. */
		close() {
			closed = true;
			if (socket) lost(socket);
			for (const id of [...others.keys()]) drop(id);
		},
		debug: () => ({
			url,
			connected: !!socket && socket.readyState === OPEN && greeted && self !== null,
			self,
			peers: [...others.keys()],
			lastTry: Number.isFinite(lastTry) ? lastTry : null,
			closed,
			/** The seas our ground is shared on, and where our world's middle lies on them. */
			seas: seas(),
			sharing: !!sharedWith && sharedWith === worldOf(),
			...counts,
		}),
	};
};

export type Net = ReturnType<typeof createNet>;

/**
 * Where another player is drawn, between the ten reports a second that say where they are: it carries on at the
 * speed they were going for up to a quarter of a second past the last report, and is eased toward that, so it
 * glides rather than steps.
 */
export type Glide = { x: number; y: number; z: number; heading: number; tx: number; ty: number; tz: number; th: number; vx: number; vz: number; heard: number; drawn: number };
export const glideTo = (glide: Glide, peer: { x: number; y: number; z: number; heading: number }, now: number) => {
	if (peer.x !== glide.tx || peer.z !== glide.tz || peer.y !== glide.ty || peer.heading !== glide.th) {
		const gap = Math.max(0.03, (now - glide.heard) / 1000);
		// A jump (a reload, a long silence) is taken at once.
		const far = Math.hypot(peer.x - glide.tx, peer.z - glide.tz) > 6;
		Object.assign(glide, far ? { x: peer.x, y: peer.y, z: peer.z, heading: peer.heading, vx: 0, vz: 0 } : { vx: (peer.x - glide.tx) / gap, vz: (peer.z - glide.tz) / gap });
		Object.assign(glide, { tx: peer.x, ty: peer.y, tz: peer.z, th: peer.heading, heard: now });
	}
	const ahead = Math.min(0.25, (now - glide.heard) / 1000);
	const k = 1 - Math.exp(-Math.max(0, Math.min(0.1, (now - glide.drawn) / 1000)) * 10);
	glide.drawn = now;
	glide.x += (glide.tx + glide.vx * ahead - glide.x) * k;
	glide.z += (glide.tz + glide.vz * ahead - glide.z) * k;
	glide.y += (glide.ty - glide.y) * k;
	glide.heading += Math.atan2(Math.sin(glide.th - glide.heading), Math.cos(glide.th - glide.heading)) * k;
	return glide;
};
