/**
 * What the relay lets through, and who it takes a page to be. Kept apart from the sockets so that it can be tested
 * on its own (tests/unit/relay.test.ts).
 */

/** The words that are the relay's own to say: a page that sends one is not passed on. */
export const RELAY_WORDS = ["hello", "gone", "away", "tick"];

/**
 * A message from the page that is player `id`, as it goes on to the others; or null if it does not go on at all.
 * It must be a JSON object with a type. The relay's own words are dropped: no page may greet another, or say
 * another has gone. And whoever it says it is from, it is from the page that sent it: `id` (where they are) and
 * `from` (what they say to another) are set to the sender's own, so nobody speaks as anybody else.
 */
export const stamp = (id, text) => {
	let message;
	try {
		message = JSON.parse(text);
	} catch {
		return null;
	}
	if (!message || typeof message !== "object" || Array.isArray(message) || typeof message.t !== "string") return null;
	if (RELAY_WORDS.includes(message.t)) return null;
	if (message.t === "me" || "id" in message) message.id = id;
	if (message.t !== "me" || "from" in message) message.from = id;
	return JSON.stringify(message);
};

const ID = /^[A-Za-z0-9_-]{4,40}$/;
const KEY = /^[0-9a-f]{8,64}$/;

/** The id and key a page asked for in its address (`/net?id=…&key=…`), each null unless it is well formed. */
export const asked = (url) => {
	let query;
	try {
		query = new URL(url ?? "/", "http://here").searchParams;
	} catch {
		return { id: null, key: null };
	}
	const [id, key] = [query.get("id"), query.get("key")];
	return { id: id && ID.test(id) ? id : null, key: key && KEY.test(key) ? key : null };
};

/**
 * Who a page that has just connected is. It may have the id it asks for if nobody has it; or if the page that has
 * it, or had it until a moment ago, gave the same key: that is the same tab, back after its connection dropped.
 * Otherwise it is somebody new. `holder` is the key that id is held under now (a live page, or one within its
 * grace), or undefined if it is free. Returns `{ id, back }`: `back` when it takes up where a page left off.
 */
export const seat = (want, holder, fresh) => {
	if (!want.id) return { id: fresh(), back: false };
	if (holder === undefined) return { id: want.id, back: false };
	if (holder !== null && want.key !== null && holder === want.key) return { id: want.id, back: true };
	return { id: fresh(), back: false };
};
