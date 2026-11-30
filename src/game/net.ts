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
	base?: { x: number; z: number; decks: [number, number][]; town?: Town } | null;
	/** Who they look like: a look's id from skins.ts. */
	look?: string;
	/** False while they are on the start screen, not yet in a game. */
	playing?: boolean;
}

/** The longest gap between two of our updates, at the most: ten a second. */
export const SEND_EVERY = 50;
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
}
const townOf = (t: unknown): Town | null => {
	if (!t || typeof t !== "object") return null;
	const { berths, uses, levels } = t as Record<string, unknown>;
	if (!Array.isArray(berths) || !Array.isArray(uses) || !Array.isArray(levels) || berths.length > 400 || uses.length > 400 || levels.length > 400) return null;
	const ok = berths.every((b) => Array.isArray(b) && b.length >= 3 && finite(b[0]) && finite(b[1]) && finite(b[2])) && uses.every((u) => Array.isArray(u) && finite(u[0]) && typeof u[1] === "string" && u[1].length < 24) && levels.every((l) => Array.isArray(l) && finite(l[0]) && finite(l[1]));
	if (!ok) return null;
	return { berths: (berths as number[][]).map((b) => [b[0], b[1], b[2]] as [number, number, number]), uses: (uses as [number, string][]).map(([i, u]) => [i, u]), levels: (levels as [number, number][]).map(([i, l]) => [i, l]) };
};
const pair = (p: unknown): p is [number, number] => Array.isArray(p) && p.length === 2 && finite(p[0]) && finite(p[1]);

/** A player as another page described them, or null if what came is not one. Only the known fields are kept. */
const presence = (m: Record<string, unknown>): Presence | null => {
	const { id, name, play, x, y, z, heading, vessel, tint, base, look, playing } = m;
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
	}
	if (typeof look === "string" && look.length < 40) out.look = look;
	if (playing === false) out.playing = false;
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
	const counts = { tries: 0, sent: 0, heard: 0, ignored: 0 };
	const others = new Map<string, { p: Presence; heard: number }>();
	const listeners = { join: [] as ((p: Presence) => void)[], leave: [] as ((p: Presence) => void)[] };

	const drop = (id: string) => {
		const other = others.get(id);
		if (!other) return;
		others.delete(id);
		for (const fn of listeners.leave) fn(other.p);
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
		if (message.t !== "me" || message.id === self) return void counts.ignored++;
		const p = presence(message);
		if (!p) return void counts.ignored++;
		counts.heard++;
		const known = others.has(p.id);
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
			try {
				socket.send(JSON.stringify({ t: "me", ...rounded(me), id: self }));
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
		on(event: "join" | "leave", fn: (p: Presence) => void) {
			listeners[event].push(fn);
		},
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
