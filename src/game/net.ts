/**
 * Other people on the same Wi-Fi, sailing the same sea: each page says where its player is, and hears where the
 * others are, through the relay in `scripts/net/serve.mjs`. Nothing here draws: the game asks `peers()` who is about
 * and puts them in the world itself.
 *
 * A game that was not served by the relay (the dev server, the browser suite, a copy opened anywhere else) has nobody
 * to sail with and never tries to connect, unless it is handed a `url`. One that loses the relay carries on alone,
 * says nothing, and tries again every few seconds.
 */

/** One player as the others see them. */
export interface Presence {
	id: string;
	name: string;
	play: "survival" | "mayor";
	x: number;
	y: number;
	z: number;
	heading: number;
	/** What they are aboard, if anything. */
	vessel: string | null;
	tint: [number, number, number];
	/** Where their town is: its middle, and the decks it is made of. */
	base?: { x: number; z: number; decks: [number, number][]; town?: Town; mk?: number; mods?: Mods } | null;
	/** Who they look like: a look's id from skins.ts. */
	look?: string;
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
}

/** The longest gap between two of our updates, at the most: ten a second. */
export const SEND_EVERY = 50;
/** A town that has not changed is sent again this often, for whoever has just joined. */
export const BASE_EVERY = 2000;
/** Somebody not heard from for this long has left, whether or not the relay said so. */
export const FORGET_AFTER = 5000;
/** How often a lost or missing relay is tried again. */
export const RETRY_EVERY = 5000;
/** The tag the relay adds to the page it serves. */
export const NET_META = "free-at-sea-net";

const OPEN = 1;

interface Options {
	url?: string;
	WebSocketImpl?: typeof WebSocket;
	now?: () => number;
}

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
/** A player's town as it is built: each deck's berth (its index and hex coordinates from the town's founding point), what is on it and at what level. Enough to draw it as the towns of other bases are drawn. */
export interface Town {
	berths: [number, number, number][];
	uses: [number, string][];
	levels: [number, number][];
	/** Decks with a deck over them, and the edge its stair is on. */
	uppers?: [number, number][];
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
}
/** The most modules sent: what fits in one message. */
export const MODS_MOST = 2500;
const modsOf = (m: unknown): Mods | null => {
	if (!m || typeof m !== "object") return null;
	const { k, o, d } = m as Record<string, unknown>;
	if (!finite(k) || !Array.isArray(o) || o.length !== 2 || !finite(o[0]) || !finite(o[1]) || !Array.isArray(d) || d.length > MODS_MOST * 4 || d.length % 4 || !d.every(finite)) return null;
	return { k, o: [o[0], o[1]], d: d as number[] };
};
const pair = (p: unknown): p is [number, number] => Array.isArray(p) && p.length === 2 && finite(p[0]) && finite(p[1]);
const townOf = (t: unknown): Town | null => {
	if (!t || typeof t !== "object") return null;
	const { berths, uses, levels } = t as Record<string, unknown>;
	if (!Array.isArray(berths) || !Array.isArray(uses) || !Array.isArray(levels) || berths.length > 400 || uses.length > 400 || levels.length > 400) return null;
	const ok = berths.every((b) => Array.isArray(b) && b.length >= 3 && finite(b[0]) && finite(b[1]) && finite(b[2])) && uses.every((u) => Array.isArray(u) && finite(u[0]) && typeof u[1] === "string" && u[1].length < 24) && levels.every((l) => Array.isArray(l) && finite(l[0]) && finite(l[1]));
	if (!ok) return null;
	const uppers = (t as Record<string, unknown>).uppers;
	const over = Array.isArray(uppers) && uppers.length <= 400 && uppers.every(pair) ? { uppers: uppers.map(([i, e]) => [i, e] as [number, number]) } : {};
	return { berths: (berths as number[][]).map((b) => [b[0], b[1], b[2]] as [number, number, number]), uses: (uses as [number, string][]).map(([i, u]) => [i, u]), levels: (levels as [number, number][]).map(([i, l]) => [i, l]), ...over };
};

/** A mark of a race course, in the world's own frame: where it stands, and the way the course runs past it (radians, +x toward +z). */
export interface Mark {
	x: number;
	z: number;
	a: number;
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
 * course, the answer, the challenger's agreed start (a `Date.now()` time), each buoy passed and the finish crossed
 * (with when), and giving up.
 */
export type RaceMessage =
	| { t: "race:challenge"; from: string; to: string; course: Course; seed: number; name?: string }
	| { t: "race:answer"; from: string; to: string; yes: boolean }
	| { t: "race:start"; from: string; to: string; at: number }
	| { t: "race:gate"; from: string; to: string; n: number; at: number }
	| { t: "race:finish"; from: string; to: string; at: number }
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
const when = (v: unknown): v is number => finite(v) && v > 0;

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
		case "race:finish":
			return when(m.at) ? { t, from, to, at: m.at } : null;
		case "race:gate": {
			const { n, at } = m;
			return finite(n) && Number.isInteger(n) && n >= 0 && n < MOST_BUOYS && when(at) ? { t, from, to, n, at } : null;
		}
		case "race:quit":
			return { t, from, to };
		default:
			return null;
	}
};

/** A player as another page described them, or null if what came is not one. Only the known fields are kept. */
const presence = (m: Record<string, unknown>): Presence | null => {
	const { id, name, play, x, y, z, heading, vessel, tint, base, look, playing, on, craft } = m;
	if (typeof id !== "string" || !id || typeof name !== "string") return null;
	if (play !== "survival" && play !== "mayor") return null;
	if (!finite(x) || !finite(y) || !finite(z) || !finite(heading)) return null;
	if (vessel !== null && typeof vessel !== "string") return null;
	if (!Array.isArray(tint) || tint.length !== 3) return null;
	const [r, g, b] = tint as unknown[];
	if (!finite(r) || !finite(g) || !finite(b)) return null;
	const out: Presence = { id, name, play, x, y, z, heading, vessel, tint: [r, g, b] };
	if (base === null) out.base = null;
	else if (base !== undefined) {
		const town = base as Record<string, unknown>;
		if (typeof base !== "object" || !finite(town.x) || !finite(town.z) || !Array.isArray(town.decks) || !town.decks.every(pair)) return null;
		out.base = { x: town.x, z: town.z, decks: town.decks.map(([dx, dz]) => [dx, dz]) };
		const built = townOf(town.town);
		if (built) out.base.town = built;
		if (finite(town.mk)) out.base.mk = town.mk;
		const mods = modsOf(town.mods);
		if (mods) out.base.mods = mods;
	}
	if (typeof look === "string" && look.length < 40) out.look = look;
	if (playing === false) out.playing = false;
	if (on === "deck" || on === "land" || on === "water") out.on = on;
	if (craft && typeof craft === "object") {
		const c = craft as Record<string, unknown>;
		if (finite(c.x) && finite(c.z) && finite(c.heading) && typeof c.vessel === "string" && c.vessel.length < 24) out.craft = { x: c.x, z: c.z, heading: c.heading, vessel: c.vessel };
	}
	return out;
};

export const createNet = (options: Options = {}) => {
	const now = options.now ?? (() => performance.now());
	const url = options.url ?? relayUrl();
	const Impl = options.WebSocketImpl ?? (typeof WebSocket === "undefined" ? undefined : WebSocket);

	let socket: WebSocket | null = null;
	let self: string | null = null;
	let lastTry = -Infinity;
	let lastSent = -Infinity;
	let closed = false;
	let told = false;
	let baseSent: Presence["base"] = undefined;
	let baseSentAt = -Infinity;
	const counts = { tries: 0, sent: 0, heard: 0, ignored: 0, posted: 0, told: 0 };
	const others = new Map<string, { p: Presence; heard: number }>();
	const listeners = { join: [] as ((p: Presence) => void)[], leave: [] as ((p: Presence) => void)[], message: [] as ((m: RaceMessage) => void)[] };

	const drop = (id: string) => {
		const other = others.get(id);
		if (!other) return;
		others.delete(id);
		for (const fn of [...listeners.leave]) fn(other.p);
	};

	const lost = (which: WebSocket) => {
		if (socket !== which) return;
		socket = null;
		self = null;
		try {
			which.close();
		} catch {}
	};

	const hear = (data: unknown) => {
		let m: unknown;
		try {
			m = typeof data === "string" ? JSON.parse(data) : null;
		} catch {
			m = null;
		}
		if (!m || typeof m !== "object" || Array.isArray(m)) return void counts.ignored++;
		const message = m as Record<string, unknown>;
		if (message.t === "hello" && typeof message.id === "string" && message.id) {
			self = message.id;
			if (!told) console.info(`Free at Sea: sailing with others on this network, as ${self}.`);
			told = true;
			return;
		}
		if (message.t === "gone" && typeof message.id === "string") return drop(message.id);
		if (typeof message.t === "string" && message.t.startsWith("race:")) {
			const said = message.from === self ? null : readMessage(message);
			if (!said) return void counts.ignored++;
			counts.told++;
			for (const fn of [...listeners.message]) fn(said);
			return;
		}
		if (message.t !== "me" || message.id === self) return void counts.ignored++;
		const p = presence(message);
		if (!p) return void counts.ignored++;
		counts.heard++;
		const before = others.get(p.id);
		const known = !!before;
		// A town is only sent now and then, and when it changes: between times the one last heard of stands.
		if (p.base === undefined && before?.p.base !== undefined) p.base = before.p.base;
		others.set(p.id, { p, heard: now() });
		if (!known) for (const fn of listeners.join) fn(p);
	};

	const connect = () => {
		if (closed || socket || !url || !Impl || now() - lastTry < RETRY_EVERY) return;
		lastTry = now();
		counts.tries++;
		let next: WebSocket;
		try {
			next = new Impl(url);
		} catch {
			return;
		}
		socket = next;
		next.onmessage = (event: MessageEvent) => {
			if (socket === next) hear(event.data);
		};
		next.onclose = () => lost(next);
		next.onerror = () => lost(next);
	};

	/** Lets go of anybody not heard from lately, and tries the relay again if it is time to. */
	const tick = () => {
		const t = now();
		for (const [id, other] of others) if (t - other.heard > FORGET_AFTER) drop(id);
		connect();
	};

	/** Hears when somebody joins or leaves, or a racer's message comes. Returns what stops it hearing. */
	function on(event: "join" | "leave", fn: (p: Presence) => void): () => void;
	function on(event: "message", fn: (m: RaceMessage) => void): () => void;
	function on(event: "join" | "leave" | "message", fn: ((p: Presence) => void) | ((m: RaceMessage) => void)) {
		const list = listeners[event] as unknown[];
		list.push(fn);
		return () => {
			const at = list.indexOf(fn);
			if (at >= 0) list.splice(at, 1);
		};
	}

	connect();

	return {
		connected: () => !!socket && socket.readyState === OPEN && self !== null,
		self: () => self,
		/** Where we are, for the others. Called every frame; at most ten a second go out. */
		send(me: Omit<Presence, "id">) {
			tick();
			if (!socket || socket.readyState !== OPEN || self === null) return;
			const t = now();
			if (t - lastSent < SEND_EVERY) return;
			lastSent = t;
			// The town is most of a message and seldom changes: it goes when it is another one, and every two seconds for
			// whoever has just come. Give the same object while it is the same town.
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
		},
		/** Everyone else heard from in the last five seconds. */
		peers(): Presence[] {
			tick();
			return [...others.values()].map((other) => other.p);
		},
		/** Says something to the others at once, not held to ten a second: `{ t: type, from: our id, ...body }`. False if there is nobody to say it to. */
		post<T extends RaceType>(type: T, body: RaceBody<T>) {
			if (!socket || socket.readyState !== OPEN || self === null) return false;
			try {
				socket.send(JSON.stringify({ ...rounded(body), t: type, from: self }));
				counts.posted++;
				return true;
			} catch {
				lost(socket);
				return false;
			}
		},
		on,
		/** Leaves the network for good: everybody else leaves the world, and nothing is tried again. */
		close() {
			closed = true;
			if (socket) lost(socket);
			for (const id of [...others.keys()]) drop(id);
		},
		debug: () => ({
			url,
			connected: !!socket && socket.readyState === OPEN && self !== null,
			self,
			peers: [...others.keys()],
			lastTry: Number.isFinite(lastTry) ? lastTry : null,
			closed,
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
