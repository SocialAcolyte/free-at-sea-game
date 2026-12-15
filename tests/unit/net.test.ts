import { describe, expect, it, vi } from "vitest";
import { type CaveGround, createCaves } from "@/game/caves";
import { createDigField, WORK_TOOLS } from "@/game/dig";
import {
	applyEdits,
	AWAY_AFTER,
	BASE_EVERY,
	caveBalls,
	createNet,
	digPatch,
	EDIT_TEXT,
	editMessages,
	EDITS_WAITING,
	FORGET_AFTER,
	type Glide,
	glideTo,
	HEARTBEAT,
	modsKey,
	MOST_BUOYS,
	type RaceMessage,
	readEdits,
	readMessage,
	RELAY_SILENT,
	RETRY_EVERY,
	SEND_EVERY,
	type SharedWorld,
	sharedWorld,
	shareWorld,
	type Presence,
	type WorldEdit,
	worldSnapshot,
} from "@/game/net";
import { memoryStorage } from "./helpers";

/** A WebSocket that goes nowhere: a test opens it, hands it messages, and reads what was sent. */
class FakeSocket {
	static made: FakeSocket[] = [];
	static throws = false;
	readyState = 0;
	sent: string[] = [];
	onmessage: ((event: { data: unknown }) => void) | null = null;
	onclose: (() => void) | null = null;
	onerror: (() => void) | null = null;
	constructor(public url: string) {
		if (FakeSocket.throws) throw new Error("no network");
		FakeSocket.made.push(this);
	}
	send(data: string) {
		this.sent.push(data);
	}
	close() {
		this.readyState = 3;
	}
	open(id = "me1") {
		this.readyState = 1;
		this.hear({ t: "hello", id });
	}
	hear(message: unknown) {
		this.onmessage?.({ data: typeof message === "string" ? message : JSON.stringify(message) });
	}
	fail() {
		this.readyState = 3;
		this.onerror?.();
		this.onclose?.();
	}
}

const ME: Omit<Presence, "id"> = { name: "Ana", x: 1.23456, y: 0.5, z: -7.0004, heading: 3.14159265, vessel: null, tint: [0.12345, 0.5, 1], base: { x: 10.00049, z: 2.22222 } };
const other = (id: string, x = 0): Presence & { t: string } => ({ t: "me", id, name: id, x, y: 0, z: 0, heading: 0, vessel: "tug", tint: [1, 0, 0], base: null });

/** The address a page asks the relay at: the relay's, with the id it would like and the key that is its claim to it. */
const ASKED = "ws://relay/net?id=aaaaaaaa&key=aaaaaaaaaaaaaaaaaaaaaaaa";
const setup = (storage = memoryStorage()) => {
	FakeSocket.made = [];
	FakeSocket.throws = false;
	const clock = { t: 1000 };
	const net = createNet({ url: "ws://relay/net", WebSocketImpl: FakeSocket as unknown as typeof WebSocket, now: () => clock.t, storage, random: (length) => "a".repeat(length) });
	const joins: string[] = [];
	const leaves: string[] = [];
	net.on("join", (p) => joins.push(p.id));
	net.on("leave", (p) => leaves.push(p.id));
	return { net, clock, joins, leaves, socket: () => FakeSocket.made[FakeSocket.made.length - 1]! };
};

describe("the relay's hello", () => {
	it("gives this player their id, and only then are they connected", () => {
		const { net, socket } = setup();
		expect(FakeSocket.made.map((s) => s.url)).toEqual([ASKED]);
		expect(net.connected()).toBe(false);
		expect(net.self()).toBeNull();
		socket().open("abc123");
		expect(net.self()).toBe("abc123");
		expect(net.connected()).toBe(true);
	});
});

describe("saying where we are", () => {
	it("sends nothing before the hello", () => {
		const { net, socket } = setup();
		socket().readyState = 1;
		net.send(ME);
		expect(socket().sent).toEqual([]);
	});

	it("sends at most ten a second, rounded to the millimetre, with our id", () => {
		const { net, clock, socket } = setup();
		socket().open("me1");
		for (let i = 0; i < 100; i++) {
			net.send(ME);
			clock.t += 10;
		}
		expect(SEND_EVERY).toBe(100);
		expect(socket().sent).toHaveLength(10);
		const sent = JSON.parse(socket().sent[0]!) as Record<string, unknown>;
		expect(sent).toEqual({ t: "me", id: "me1", name: "Ana", x: 1.235, y: 0.5, z: -7, heading: 3.142, vessel: null, tint: [0.123, 0.5, 1], base: { x: 10, z: 2.222 } });
	});
});

describe("the others", () => {
	it("appear, move, and are forgotten five seconds after they were last heard", () => {
		const { net, clock, socket } = setup();
		socket().open();
		socket().hear(other("b", 1));
		expect(net.peers().map((p) => [p.id, p.x])).toEqual([["b", 1]]);
		clock.t += 3000;
		socket().hear(other("b", 2));
		expect(net.peers().map((p) => [p.id, p.x])).toEqual([["b", 2]]);
		clock.t += FORGET_AFTER;
		expect(net.peers()).toHaveLength(1);
		clock.t += 1;
		expect(net.peers()).toEqual([]);
	});

	it("keeps only what a player is, not whatever else came with it", () => {
		const { net, socket } = setup();
		socket().open();
		socket().hear({ ...other("b"), extra: "x" });
		expect(net.peers()).toEqual([{ id: "b", name: "b", x: 0, y: 0, z: 0, heading: 0, vessel: "tug", tint: [1, 0, 0], base: null }]);
	});

	it("says which seas a player's world is laid out on and where its middle lies on them; an older game, or a mangled one, says nothing", () => {
		const { net, socket } = setup();
		socket().open();
		socket().hear({ ...other("b"), atlas: { key: "1234/kelp", x: 600, z: -520 } });
		socket().hear({ ...other("c"), atlas: { key: "", x: 0, z: 0 } });
		socket().hear({ ...other("d"), atlas: { key: "9", x: "far", z: 0 } });
		socket().hear(other("e"));
		expect(net.peers().map((p) => [p.id, p.atlas ?? null])).toEqual([
			["b", { key: "1234/kelp", x: 600, z: -520 }],
			["c", null],
			["d", null],
			["e", null],
		]);
	});

	it("says what is in a player's hand, and whether a telescope is up at their eye", () => {
		const { net, socket } = setup();
		socket().open();
		socket().hear({ ...other("b"), tool: "telescope", up: true });
		expect(net.peers()[0]).toMatchObject({ id: "b", tool: "telescope", up: true });
		// A player on an older game who holds the magnifying glass is seen holding the telescope.
		socket().hear({ ...other("d"), tool: "glass", up: true });
		expect(net.peers().find((peer) => peer.id === "d")).toMatchObject({ tool: "telescope", up: true });
		// A tool is a short word and a telescope is up or it is not: anything else is left out.
		socket().hear({ ...other("c"), tool: "x".repeat(40), up: "yes" });
		expect(net.peers().find((peer) => peer.id === "c")).not.toHaveProperty("tool");
		expect(net.peers().find((peer) => peer.id === "c")).not.toHaveProperty("up");
	});

	it("drops anyone the relay says has gone", () => {
		const { net, socket } = setup();
		socket().open();
		socket().hear(other("b"));
		socket().hear(other("c"));
		socket().hear({ t: "gone", id: "b" });
		expect(net.peers().map((p) => p.id)).toEqual(["c"]);
	});

	it("says who joined and who left once each", () => {
		const { net, clock, socket, joins, leaves } = setup();
		socket().open();
		for (let i = 0; i < 5; i++) socket().hear(other("b", i));
		socket().hear(other("c"));
		socket().hear({ t: "gone", id: "b" });
		socket().hear({ t: "gone", id: "b" });
		clock.t += FORGET_AFTER + 1;
		net.peers();
		net.peers();
		expect(joins).toEqual(["b", "c"]);
		expect(leaves).toEqual(["b", "c"]);
	});

	it("does not take our own words back as somebody else", () => {
		const { net, socket, joins } = setup();
		socket().open("me1");
		socket().hear(other("me1"));
		expect(net.peers()).toEqual([]);
		expect(joins).toEqual([]);
	});

	it("ignores what it cannot read", () => {
		const { net, socket, joins } = setup();
		socket().open();
		for (const junk of [
			"{",
			"null",
			"[]",
			"42",
			'"me"',
			{ t: "what" },
			{ t: "me" },
			{ ...other("b"), x: "far" },
			{ ...other("b"), name: 7 },
			{ ...other("b"), vessel: 3 },
			{ ...other("b"), tint: [1, 2] },
			{ ...other("b"), base: { x: 1, z: "near" } },
			{ t: "gone" },
		])
			socket().hear(junk);
		socket().onmessage?.({ data: new ArrayBuffer(4) });
		expect(net.peers()).toEqual([]);
		expect(joins).toEqual([]);
		expect(net.self()).toBe("me1");
		expect(net.debug()).toMatchObject({ heard: 0 });
	});

	it("takes a player from a page that still says which way it plays, and drops the word", () => {
		const { net, socket } = setup();
		socket().open();
		// An older page sends `play`; a newer one does not. Neither is turned away for it, whatever it says.
		socket().hear({ ...other("b"), play: "mayor" });
		socket().hear({ ...other("c"), play: "pirate" });
		socket().hear(other("d"));
		expect(
			net
				.peers()
				.map((peer) => peer.id)
				.sort(),
		).toEqual(["b", "c", "d"]);
		for (const peer of net.peers()) expect(peer).not.toHaveProperty("play");
	});

	it("lets everyone go when the game leaves the network, and stops trying", () => {
		const { net, clock, socket, leaves } = setup();
		socket().open();
		socket().hear(other("b"));
		net.close();
		expect(leaves).toEqual(["b"]);
		expect(net.connected()).toBe(false);
		clock.t += RETRY_EVERY * 3;
		net.send(ME);
		expect(FakeSocket.made).toHaveLength(1);
	});
});

describe("with nobody to sail with", () => {
	it("carries on quietly when the socket cannot even be made, and tries again no more than every five seconds", () => {
		FakeSocket.made = [];
		FakeSocket.throws = true;
		const info = vi.spyOn(console, "info");
		const error = vi.spyOn(console, "error");
		const clock = { t: 0 };
		let tries = 0;
		const Throwing = function (this: unknown, url: string) {
			tries++;
			return new FakeSocket(url);
		} as unknown as typeof WebSocket;
		const net = createNet({ url: "ws://relay/net", WebSocketImpl: Throwing, now: () => clock.t });
		expect(tries).toBe(1);
		for (let i = 0; i < 1200; i++) {
			expect(() => net.send(ME)).not.toThrow();
			expect(net.peers()).toEqual([]);
			clock.t += 16;
		}
		// 19.2 s: the first try, then one at 5, 10 and 15 s.
		expect(tries).toBe(4);
		expect(net.connected()).toBe(false);
		expect(info).not.toHaveBeenCalled();
		expect(error).not.toHaveBeenCalled();
	});

	it("tries again after the relay is lost, but not sooner than five seconds after the last try", () => {
		const { net, clock, socket } = setup();
		socket().fail();
		expect(net.connected()).toBe(false);
		clock.t += RETRY_EVERY - 1;
		net.send(ME);
		expect(FakeSocket.made).toHaveLength(1);
		clock.t += 1;
		net.send(ME);
		expect(FakeSocket.made).toHaveLength(2);
		socket().open("again");
		expect(net.self()).toBe("again");
		expect(net.connected()).toBe(true);
	});

	it("does not try at all when the page was not served by the relay", () => {
		FakeSocket.made = [];
		FakeSocket.throws = false;
		const net = createNet({ WebSocketImpl: FakeSocket as unknown as typeof WebSocket, now: () => 0 });
		net.send(ME);
		expect(FakeSocket.made).toEqual([]);
		expect(net.peers()).toEqual([]);
		expect(net.debug()).toMatchObject({ url: null, connected: false });
	});
});

describe("another player between reports", () => {
	const start = (now: number): Glide => ({ x: 0, y: 0, z: 0, heading: 0, tx: 0, ty: 0, tz: 0, th: 0, vx: 0, vz: 0, heard: now, drawn: now });
	it("glides at an even pace when reports come ten times a second", () => {
		const glide = start(0);
		const steps: number[] = [];
		let last = 0;
		// A boat going 2 units a second along x, reported every 100 ms, drawn every 16 ms.
		for (let t = 16; t <= 3000; t += 16) {
			const reported = Math.floor(t / 100) * 100;
			const at = glideTo(glide, { x: (reported / 1000) * 2, y: 0, z: 0, heading: 0 }, t);
			if (t > 1000) steps.push(at.x - last);
			last = at.x;
		}
		const mean = steps.reduce((a, b) => a + b, 0) / steps.length;
		expect(mean).toBeCloseTo(2 * 0.016, 2);
		// No step is more than twice the average: it does not jump every tenth of a second.
		expect(Math.max(...steps)).toBeLessThan(mean * 2);
		expect(Math.min(...steps)).toBeGreaterThan(0);
	});
	it("takes a jump at once rather than sliding across the sea", () => {
		const glide = start(0);
		const at = glideTo(glide, { x: 40, y: 0, z: 0, heading: 0 }, 100);
		expect(at.x).toBeCloseTo(40, 3);
	});
	it("turns the short way round", () => {
		const glide = { ...start(0), heading: 3.1, th: 3.1 };
		for (let t = 16; t < 1000; t += 16) glideTo(glide, { x: 0, y: 0, z: 0, heading: -3.1 }, t);
		expect(Math.cos(glide.heading - -3.1)).toBeGreaterThan(0.999);
	});
});

describe("racers' messages", () => {
	const COURSE = { buoys: [{ x: 10, z: 0, a: 0 }], finish: { x: 22, z: 1, a: 0.1 } };
	const challenge = { t: "race:challenge", from: "b", to: "me1", course: COURSE, seed: 42, name: "Bo" };

	it("go out at once, as { t, from, ...body }, and only once the relay has said hello", () => {
		const { net, socket } = setup();
		expect(net.post("race:quit", { to: "b" })).toBe(false);
		socket().open("me1");
		expect(net.post("race:gate", { to: "b", n: 0, took: 12345.678 })).toBe(true);
		expect(net.post("race:gate", { to: "b", n: 1, took: 23456.789 })).toBe(true);
		expect(socket().sent.map((m) => JSON.parse(m) as unknown)).toEqual([
			{ t: "race:gate", from: "me1", to: "b", n: 0, took: 12345.678 },
			{ t: "race:gate", from: "me1", to: "b", n: 1, took: 23456.789 },
		]);
		expect(net.debug()).toMatchObject({ posted: 2 });
	});

	it("are heard whole, with only their known fields", () => {
		const { net, socket } = setup();
		const heard: RaceMessage[] = [];
		net.on("message", (m) => heard.push(m));
		socket().open("me1");
		socket().hear({ ...challenge, extra: 1, course: { ...COURSE, more: true } });
		socket().hear({ t: "race:answer", from: "b", to: "me1", yes: true });
		socket().hear({ t: "race:start", from: "b", to: "me1", in: 3000 });
		socket().hear({ t: "race:gate", from: "b", to: "me1", n: 2, took: 6000 });
		socket().hear({ t: "race:finish", from: "b", to: "me1", took: 7000 });
		socket().hear({ t: "race:quit", from: "b", to: "me1", why: "bored" });
		expect(heard).toEqual([
			challenge,
			{ t: "race:answer", from: "b", to: "me1", yes: true },
			{ t: "race:start", from: "b", to: "me1", in: 3000 },
			{ t: "race:gate", from: "b", to: "me1", n: 2, took: 6000 },
			{ t: "race:finish", from: "b", to: "me1", took: 7000 },
			{ t: "race:quit", from: "b", to: "me1" },
		]);
		// They are not somebody's whereabouts.
		expect(net.peers()).toEqual([]);
	});

	it("ignores anything malformed, of a kind it does not know, or from ourselves", () => {
		const { net, socket } = setup();
		const heard: RaceMessage[] = [];
		net.on("message", (m) => heard.push(m));
		socket().open("me1");
		const junk = [
			{ t: "race:dance", from: "b", to: "me1" },
			{ t: "race:quit", to: "me1" },
			{ t: "race:quit", from: "b" },
			{ t: "race:quit", from: "", to: "me1" },
			{ t: "race:quit", from: 7, to: "me1" },
			{ t: "race:quit", from: "me1", to: "b" },
			{ t: "race:answer", from: "b", to: "me1", yes: "yes" },
			{ t: "race:start", from: "b", to: "me1", in: "soon" },
			{ t: "race:start", from: "b", to: "me1", in: -1 },
			// A time of day where a length of time belongs: what used to be sent.
			{ t: "race:start", from: "b", to: "me1", in: 1700000003000 },
			{ t: "race:start", from: "b", to: "me1", at: 1700000003000 },
			{ t: "race:finish", from: "b", to: "me1", took: 1700000003000 },
			{ t: "race:finish", from: "b", to: "me1" },
			{ t: "race:gate", from: "b", to: "me1", n: 1.5, took: 10 },
			{ t: "race:gate", from: "b", to: "me1", n: MOST_BUOYS, took: 10 },
			{ t: "race:gate", from: "b", to: "me1", n: -1, took: 10 },
			{ ...challenge, seed: "x" },
			{ ...challenge, seed: 1.5 },
			{ ...challenge, name: 12 },
			{ ...challenge, course: null },
			{ ...challenge, course: { buoys: [], finish: COURSE.finish } },
			{ ...challenge, course: { buoys: Array.from({ length: MOST_BUOYS + 1 }, () => COURSE.buoys[0]), finish: COURSE.finish } },
			{ ...challenge, course: { buoys: [{ x: 1, z: 2 }], finish: COURSE.finish } },
			{ ...challenge, course: { buoys: [{ x: 1e9, z: 2, a: 0 }], finish: COURSE.finish } },
			{ ...challenge, course: { buoys: COURSE.buoys } },
		];
		for (const m of junk) socket().hear(m);
		socket().hear('{"t":"race:quit","from":"b","to":"me1"');
		expect(heard).toEqual([]);
		expect(net.debug()).toMatchObject({ told: 0, ignored: junk.length + 1 });
		expect(readMessage({ t: "race:quit", from: "b", to: "me1" })).toEqual({ t: "race:quit", from: "b", to: "me1" });
	});

	it("can stop being heard, and leave the others' whereabouts as they were", () => {
		const { net, socket, joins } = setup();
		const heard: string[] = [];
		const off = net.on("message", (m) => heard.push(m.t));
		socket().open("me1");
		socket().hear({ t: "race:quit", from: "b", to: "me1" });
		off();
		socket().hear({ t: "race:quit", from: "b", to: "me1" });
		socket().hear(other("b"));
		expect(heard).toEqual(["race:quit"]);
		expect(joins).toEqual(["b"]);
		expect(net.peers().map((p) => p.id)).toEqual(["b"]);
	});
});

describe("the town in what we say", () => {
	const sentBases = (socket: FakeSocket) => socket.sent.map((m) => "base" in (JSON.parse(m) as object));
	it("goes when it is another town, and otherwise only every few seconds", () => {
		const { net, clock, socket } = setup();
		socket().open("me1");
		// Four seconds of frames with the same town.
		for (let t = 0; t < 4000; t += 16) {
			net.send(ME);
			clock.t += 16;
		}
		expect(sentBases(socket()).filter(Boolean)).toHaveLength(1);
		// It changes: it goes with the next thing said.
		const grown = {
			...ME,
			base: { x: 10, z: 2, town: { cells: 8, machines: 1, residents: 1 } },
		};
		clock.t += SEND_EVERY;
		net.send(grown);
		expect(sentBases(socket()).at(-1)).toBe(true);
		const before = sentBases(socket()).filter(Boolean).length;
		for (let t = 0; t < BASE_EVERY + 200; t += 16) {
			net.send(grown);
			clock.t += 16;
		}
		expect(sentBases(socket()).filter(Boolean).length).toBe(before + 1);
	});
	it("goes at once to somebody who has just joined", () => {
		const { net, clock, socket } = setup();
		socket().open("me1");
		net.send(ME);
		clock.t += SEND_EVERY;
		net.send(ME);
		expect(sentBases(socket())).toEqual([true, false]);
		socket().hear(other("b"));
		clock.t += SEND_EVERY;
		net.send(ME);
		expect(sentBases(socket())).toEqual([true, false, true]);
	});
});

describe("another player's base as it is heard", () => {
	const heard = (base: unknown) => {
		const { net, socket } = setup();
		socket().open("me1");
		socket().hear({ ...other("b"), base });
		return net.peers()[0]?.base;
	};
	const AT = { x: 4, z: -6 };
	it("comes with what it comes to, counted as the tiers count it, in whole numbers", () => {
		expect(heard({ ...AT, town: { cells: 30.4, machines: 6, residents: 4 } })?.town).toEqual({ cells: 30, machines: 6, residents: 4 });
		expect(heard({ ...AT, town: { cells: 1e9, machines: 0, residents: 0 } })?.town?.cells).toBe(1e6);
	});
	it("is still heard from a game from before the free builder, without the hex decks it says it has", () => {
		const base = heard({ ...AT, decks: [[4, -6]], town: { berths: [[0, 0, 0]], uses: [[0, "port"]], levels: [] } });
		expect(base).toEqual({ x: 4, z: -6 });
		for (const town of [
			{ cells: -1, machines: 0, residents: 0 },
			{ cells: 3, machines: "two", residents: 0 },
			{ cells: 3, machines: 2 },
		])
			expect(heard({ ...AT, town })).not.toHaveProperty("town");
	});
	it("brings what is built with it, its structures and their frames kept", () => {
		const mods = { k: 7, o: [-20, 30], d: [1, 0, 0, 1024, 2, 0, 0, 1024], f: [3, 1.5, -2, 0.5], s: [0, 3] };
		expect(heard({ ...AT, town: { cells: 2, machines: 0, residents: 0 }, mk: 7, mods })).toEqual({ ...AT, town: { cells: 2, machines: 0, residents: 0 }, mk: 7, mods });
		// Without a structure for every part, the frames go too: it is all on the first.
		expect(heard({ ...AT, mk: 7, mods: { ...mods, s: [0] } })?.mods).toEqual({ k: 7, o: [-20, 30], d: mods.d });
	});
});

describe("a tab with no frames", () => {
	it("says again where it last was, once a second, marked away", () => {
		const { net, clock, socket } = setup();
		socket().open("me1");
		net.send(ME);
		const said = socket().sent.length;
		// Ten seconds hidden: no frame calls send, a timer calls beat.
		for (let n = 0; n < 10; n++) {
			clock.t += HEARTBEAT;
			net.beat();
		}
		const beats = socket()
			.sent.slice(said)
			.map((m) => JSON.parse(m) as Presence & { t: string });
		expect(beats).toHaveLength(10);
		expect(beats.every((m) => m.t === "me" && m.id === "me1" && m.away === true && m.x === 1.235)).toBe(true);
	});
	it("says nothing extra while frames are being drawn", () => {
		const { net, clock, socket } = setup();
		socket().open("me1");
		for (let t = 0; t < 3000; t += 16) {
			net.send(ME);
			if (t % 992 === 0) net.beat();
			clock.t += 16;
		}
		expect(socket().sent.every((m) => !(JSON.parse(m) as Presence).away)).toBe(true);
	});
	it("answers the relay's tick the same way, for a browser that has put its timers to sleep", () => {
		const { net, clock, socket } = setup();
		socket().open("me1");
		net.send(ME);
		clock.t += 5000;
		socket().hear({ t: "tick" });
		expect((JSON.parse(socket().sent.at(-1)!) as Presence).away).toBe(true);
	});
	it("has nothing to say again before it has said anything", () => {
		const { net, clock, socket } = setup();
		socket().open("me1");
		clock.t += 5000;
		net.beat();
		expect(socket().sent).toEqual([]);
	});
});

describe("somebody who is away", () => {
	it("is kept while they say so, well past five seconds, and is back when they are", () => {
		const { net, clock, socket, leaves } = setup();
		socket().open();
		socket().hear(other("b", 1));
		socket().hear({ ...other("b", 1), away: true });
		clock.t += FORGET_AFTER * 4;
		expect(net.peers().map((p) => [p.id, p.away])).toEqual([["b", true]]);
		socket().hear(other("b", 2));
		expect(net.peers()[0]?.away).toBeUndefined();
		expect(leaves).toEqual([]);
	});
	it("is kept when the relay says their connection dropped, until it says they have gone", () => {
		const { net, clock, socket, leaves } = setup();
		socket().open();
		socket().hear(other("b", 1));
		socket().hear({ t: "away", id: "b" });
		clock.t += FORGET_AFTER + 2000;
		expect(net.peers().map((p) => p.away)).toEqual([true]);
		socket().hear({ t: "gone", id: "b" });
		expect(leaves).toEqual(["b"]);
	});
	it("is let go in the end if nothing more is heard", () => {
		const { net, clock, socket, leaves } = setup();
		socket().open();
		socket().hear({ ...other("b"), away: true });
		clock.t += AWAY_AFTER + 1;
		expect(net.peers()).toEqual([]);
		expect(leaves).toEqual(["b"]);
	});
});

describe("who we are", () => {
	it("is settled by the first word on a connection and by nothing after it", () => {
		const { net, socket, joins } = setup();
		socket().open("me1");
		socket().hear(other("b"));
		// Somebody on the network says hello with another player's id, as the relay would.
		socket().hear({ t: "hello", id: "b" });
		expect(net.self()).toBe("me1");
		socket().hear(other("b", 5));
		expect(net.peers().map((p) => [p.id, p.x])).toEqual([["b", 5]]);
		expect(joins).toEqual(["b"]);
		net.send(ME);
		expect((JSON.parse(socket().sent[0]!) as Presence).id).toBe("me1");
	});
	it("is not taken from a hello that is not the first word", () => {
		const { net, socket } = setup();
		socket().readyState = 1;
		socket().hear(other("b"));
		socket().hear({ t: "hello", id: "evil" });
		expect(net.self()).toBeNull();
		expect(net.connected()).toBe(false);
	});
	it("is kept by the tab, and asked for again when the connection is made again", () => {
		const storage = memoryStorage();
		const { net, clock, socket } = setup(storage);
		socket().open("abc123");
		expect(JSON.parse(storage.getItem("free-at-sea:net:id")!)).toEqual({ id: "abc123", key: "a".repeat(24) });
		socket().fail();
		// Still the same player while the connection is down, though nothing can be said.
		expect(net.self()).toBe("abc123");
		expect(net.connected()).toBe(false);
		clock.t += RETRY_EVERY;
		net.send(ME);
		expect(socket().url).toBe(`ws://relay/net?id=abc123&key=${"a".repeat(24)}`);
		expect(socket().sent).toEqual([]);
		socket().open("abc123");
		clock.t += SEND_EVERY;
		net.send(ME);
		expect((JSON.parse(socket().sent[0]!) as Presence).id).toBe("abc123");
		// A reload of the tab: another game, the same store.
		const next = setup(storage);
		expect(next.socket().url).toBe(`ws://relay/net?id=abc123&key=${"a".repeat(24)}`);
	});
	it("makes the connection again when a relay that keeps time has gone quiet", () => {
		const { net, clock, socket } = setup();
		const first = socket();
		first.open("me1");
		first.hear({ t: "tick" });
		clock.t += RELAY_SILENT - 1;
		net.beat();
		expect(FakeSocket.made).toHaveLength(1);
		clock.t += 2;
		net.beat();
		expect(first.readyState).toBe(3);
		expect(FakeSocket.made).toHaveLength(2);
	});
	it("does not give up on a relay that never said it keeps time", () => {
		const { net, clock, socket } = setup();
		socket().open("me1");
		clock.t += RELAY_SILENT * 3;
		net.beat();
		expect(FakeSocket.made).toHaveLength(1);
	});
});

describe("a build's key", () => {
	const A = [12, 0, 0, 4097, 13, 0, 0, 4097];
	const B = [12, 0, 1, 4097, 13, 0, 0, 4097];
	it("is the same for the same build, whenever it is made", () => {
		expect(modsKey([-20, 30], A)).toBe(modsKey([-20, 30], [...A]));
	});
	it("is another for another build, another place, and for none at all", () => {
		const keys = [modsKey([-20, 30], A), modsKey([-20, 30], B), modsKey([-21, 30], A), modsKey([-20, 30], []), modsKey([-20, 30], A.slice(0, 4))];
		expect(new Set(keys).size).toBe(keys.length);
	});
	it("is a whole number that goes through a message unchanged", () => {
		const k = modsKey([0.5, -0.25], A);
		expect(Number.isInteger(k) && k >= 0 && k <= 0xffffffff).toBe(true);
		expect((JSON.parse(JSON.stringify({ k })) as { k: number }).k).toBe(k);
	});
	it("tells apart two builds that have each been changed the same number of times", () => {
		// What the key used to be: a count of changes, nought for any build just opened.
		const justOpened = [
			[1, 0, 0, 7],
			[2, 0, 0, 7],
		].map((d) => modsKey([0, 0], d));
		expect(justOpened[0]).not.toBe(justOpened[1]);
	});
});

describe("the ground shared", () => {
	const flat: CaveGround = { top: () => 2, bedrock: () => 4 };
	const made = (today = 10) => {
		const caves = createCaves(flat);
		const drawn = { scenery: 0, seabed: 0, caves: 0, changed: 0 };
		const world: SharedWorld = {
			dig: createDigField(),
			caves: () => ({ caves, view: { update: () => void drawn.caves++ } }),
			plants: [],
			today: () => today,
			scenery: { dug: () => void drawn.scenery++ },
			seabed: { dug: () => void drawn.seabed++ },
			changed: () => void drawn.changed++,
		};
		return { world, caves, drawn };
	};
	/** Two worlds on the same seas, their middles at different places on them. */
	const [AT_A, AT_B] = [
		{ x: 1000, z: -400 },
		{ x: 1003, z: -390 },
	];
	const moved = (x: number, z: number) => [x + AT_A.x - AT_B.x, z + AT_A.z - AT_B.z] as const;

	it("says a dig as the ground now lies, and the other world is dug the same, once however often it hears it", () => {
		const a = made();
		const b = made();
		a.world.dig.lower(0.3, 0.2, 0.14, 0.2, undefined, 5, true);
		const patch = digPatch(a.world.dig, 0.3, 0.2, 0.14);
		const said = { ...patch, x: patch.x + AT_A.x, z: patch.z + AT_A.z };
		expect(applyEdits(b.world, [said], AT_B)).toBe(1);
		for (const [x, z] of [
			[0.3, 0.2],
			[0.35, 0.25],
			[0.2, 0.1],
		] as const)
			expect(createDigField(b.world.dig.save()).at(...moved(x, z))).toBeCloseTo(createDigField(a.world.dig.save()).at(x, z), 3);
		expect(b.drawn.seabed).toBe(1);
		expect(b.drawn.changed).toBe(1);
		// Heard again: nothing changes.
		expect(applyEdits(b.world, [said], AT_B)).toBe(0);
		expect(b.drawn.seabed).toBe(1);
	});

	it("takes only what is deeper: a shallower word does not fill a hole back in", () => {
		const b = made();
		applyEdits(b.world, [{ k: "dig", x: 0, z: 0, n: 1, m: 1, v: [-300] }], { x: 0, z: 0 });
		expect(applyEdits(b.world, [{ k: "dig", x: 0, z: 0, n: 1, m: 1, v: [-100] }], { x: 0, z: 0 })).toBe(0);
		expect(createDigField(b.world.dig.save()).at(0, 0)).toBeCloseTo(-0.3, 3);
	});

	it("carves another world's tunnel where it lies on the seas, and only once", () => {
		const a = made();
		const b = made();
		a.caves.carve(0.5, 1.5, 0.5, 0.15, WORK_TOOLS.pick);
		const said: WorldEdit = { k: "cave", w: "pick", b: [0.5 + AT_A.x, 1.5, 0.5 + AT_A.z, 0.15] };
		expect(applyEdits(b.world, [said], AT_B)).toBe(1);
		expect(b.caves.carvedAt(...(([x, z]) => [x, 1.5, z] as const)(moved(0.5, 0.5)))).toBe(true);
		expect(b.drawn.caves).toBe(1);
		expect(applyEdits(b.world, [said], AT_B)).toBe(0);
	});

	it("puts a plant in once, and a cutting from it over the one there", () => {
		const b = made(20);
		const plant: WorldEdit = { k: "plant", kind: "palm", x: 5 + AT_A.x, z: 6 + AT_A.z, age: 2 };
		applyEdits(b.world, [plant, plant], AT_B);
		expect(b.world.plants.map((p) => [p.kind, p.x, p.z, p.day])).toEqual([["palm", ...moved(5, 6), 18]]);
		applyEdits(b.world, [{ ...plant, age: 2.4, cut: true }], AT_B);
		expect(b.world.plants).toHaveLength(1);
		expect(b.world.plants[0]!.day).toBeCloseTo(17.6, 6);
		// Another kind in the same place is another plant.
		applyEdits(b.world, [{ ...plant, kind: "grass" }], AT_B);
		expect(b.world.plants).toHaveLength(2);
	});

	it("says the whole of a world as edits that make the same ground in another", () => {
		const a = made(30);
		a.world.dig.lower(1.1, -0.4, 0.2, 0.5, undefined, 5, true);
		a.world.dig.lower(4.2, 3.3, 0.14, 0.3, undefined, 5, true);
		for (let x = 0.2; x < 1.2; x += 0.08) a.caves.carve(x, 1.4, 0.3, 0.14, WORK_TOOLS.drill);
		a.world.plants.push({ kind: "broadleaf", x: 2, z: 3, day: 27 });
		const b = made(5);
		const said = worldSnapshot(a.world, AT_A);
		for (const part of editMessages(said)) expect(applyEdits(b.world, readEdits(JSON.parse(JSON.stringify(part)))!, AT_B)).toBeGreaterThan(0);
		const [dugA, dugB] = [createDigField(a.world.dig.save()), createDigField(b.world.dig.save())];
		for (const [x, z] of [
			[1.1, -0.4],
			[1.2, -0.35],
			[4.2, 3.3],
			[4.25, 3.35],
		] as const)
			expect(dugB.at(...moved(x, z))).toBeCloseTo(dugA.at(x, z), 3);
		// The tunnel: carved and not alike, to within a stored step or two, along it and round it.
		for (let x = 0; x < 1.5; x += 0.037)
			for (const [y, z] of [
				[1.4, 0.3],
				[1.5, 0.35],
				[1.28, 0.3],
				[1.4, 0.45],
			] as const) {
				const [bx, bz] = moved(x, z);
				expect(Math.abs(b.caves.carvedDist(bx, y, bz) - a.caves.carvedDist(x, y, z))).toBeLessThan(0.01);
			}
		expect(b.world.plants.map((p) => [p.kind, p.x, p.z, p.day])).toEqual([["broadleaf", ...moved(2, 3), 2]]);
		// Said again, it changes nothing.
		expect(applyEdits(b.world, said, AT_B)).toBe(0);
	});

	it("says a tunnel in fewer balls than it has points inside", () => {
		const a = made();
		for (let x = 0.2; x < 2; x += 0.08) a.caves.carve(x, 1.4, 0.3, 0.14, WORK_TOOLS.drill);
		const inside = a.caves.save().c.reduce((n, [, , , runs]) => n + runs.reduce((m, v, i) => (i % 2 === 0 && v < 0 ? m + runs[i + 1]! : m), 0), 0);
		const balls = caveBalls(a.caves.save()).length / 4;
		expect(balls).toBeGreaterThan(0);
		expect(balls).toBeLessThan(inside);
	});

	it("keeps only edits that are whole and well formed", () => {
		const good: WorldEdit[] = [
			{ k: "dig", x: 1, z: 2, n: 1, m: 2, v: [0, -40] },
			{ k: "cave", w: "drill", b: [1, 2, 3, 0.1] },
			{ k: "plant", kind: "seagrass", x: 1, z: 2, age: 0.5, cut: true },
		];
		expect(readEdits(good)).toEqual(good);
		for (const bad of [
			{ k: "dig", x: 1, z: 2, n: 2, m: 2, v: [0, -40] },
			{ k: "dig", x: 1, z: 2, n: 1, m: 1, v: [40] },
			{ k: "dig", x: 1, z: 2, n: 99, m: 1, v: [] },
			{ k: "cave", w: "spoon", b: [1, 2, 3, 0.1] },
			{ k: "cave", w: "drill", b: [1, 2, 3] },
			{ k: "cave", w: "drill", b: [1, 2, 3, 9] },
			{ k: "plant", kind: "oak", x: 1, z: 2, age: 0 },
			{ k: "plant", kind: "palm", x: 1, z: 2, age: -1 },
			{ k: "bomb" },
		])
			expect(readEdits([...good, bad])).toBeNull();
		expect(readEdits("dig")).toBeNull();
		expect(readEdits([{ k: "plant", kind: "palm", x: 1, z: 2, age: 1, extra: 1 }])).toEqual([{ k: "plant", kind: "palm", x: 1, z: 2, age: 1 }]);
	});

	it("splits what is said into messages short enough for the relay", () => {
		const many: WorldEdit[] = Array.from({ length: 300 }, (_, n) => ({ k: "dig", x: n, z: 0, n: 16, m: 16, v: Array.from({ length: 256 }, () => -4321) }));
		const parts = editMessages(many);
		expect(parts.length).toBeGreaterThan(1);
		expect(parts.flat()).toEqual(many);
		for (const part of parts) expect(JSON.stringify(part).length).toBeLessThanOrEqual(EDIT_TEXT + 10);
	});

	/** Two pages on one relay, each with its own world: what one sends is handed to the other. */
	const pair = (seasB = "seed-1") => {
		FakeSocket.made = [];
		FakeSocket.throws = false;
		const clock = { t: 1000 };
		const page = (id: string, at: { x: number; z: number }, key: string) => {
			const w = made();
			const link = shareWorld(w.world);
			const net = createNet({ url: "ws://relay/net", WebSocketImpl: FakeSocket as unknown as typeof WebSocket, now: () => clock.t, storage: memoryStorage(), random: (n) => id[0]!.repeat(n), world: () => link });
			net.frame(() => ({ atlas: { key, x: at.x - 7, z: at.z + 2 }, aside: { x: 7, z: -2 } }));
			const socket = FakeSocket.made[FakeSocket.made.length - 1]!;
			socket.open(id);
			return { ...w, link, net, socket };
		};
		const a = page("aaaa1", AT_A, "seed-1");
		const b = page("bbbb1", AT_B, seasB);
		/** What a page has sent since last asked, handed on to the other as the relay would: marked as from it. */
		const relay = (from: typeof a, to: typeof a) => {
			const said = from.socket.sent.splice(0).map((s) => JSON.parse(s) as Record<string, unknown>);
			for (const m of said) to.socket.hear({ ...m, from: from.net.self() });
			return said.filter((m) => m.t !== "me");
		};
		const frame = () => {
			clock.t += SEND_EVERY;
			a.net.send(ME);
			b.net.send(ME);
		};
		return { a, b, relay, frame, clock };
	};

	it("tells everyone on the same seas the whole of its ground on coming in, and they answer with theirs", () => {
		const { a, b, relay, frame } = pair();
		a.world.dig.lower(0.3, 0.2, 0.14, 0.2, undefined, 5, true);
		b.world.plants.push({ kind: "grass", x: 1, z: 1, day: 9 });
		frame();
		const fromA = relay(a, b);
		expect(fromA.map((m) => [m.t, m.to, m.ask])).toEqual([["world", "all", true]]);
		expect(b.world.dig.save()).toHaveLength(1);
		// Ben's own coming in went to everyone, and he answers Ana with his.
		const fromB = relay(b, a);
		expect(fromB.map((m) => [m.t, m.to, m.ask ?? false])).toEqual([
			["world", "all", true],
			["world", "aaaa1", false],
		]);
		expect(a.world.plants).toHaveLength(1);
		// Ana answers Ben's coming in: nothing new for him, and no answer back.
		expect(relay(a, b).map((m) => [m.t, m.to])).toEqual([["world", "bbbb1"]]);
		expect(relay(b, a)).toEqual([]);
		expect(b.world.plants).toHaveLength(1);
		a.link.close();
		b.link.close();
	});

	it("sends each change as it is made, ten a second at the most, and the other world takes it", () => {
		const { a, b, relay, frame, clock } = pair();
		frame();
		relay(a, b);
		relay(b, a);
		relay(a, b);
		a.world.dig.lower(2, 2, 0.14, 0.3, undefined, 5, true);
		a.link.dug(2, 2, 0.14);
		a.caves.carve(1, 1.5, 1, 0.12, WORK_TOOLS.pick);
		a.link.carved("pick", 1, 1.5, 1, 0.12);
		const plant = { kind: "palm" as const, x: 3, z: 3, day: 10 };
		a.world.plants.push(plant);
		a.link.planted(plant);
		frame();
		const said = relay(a, b);
		expect(said.map((m) => [m.t, (m.e as WorldEdit[]).map((e) => e.k)])).toEqual([["edit", ["dig", "cave", "plant"]]]);
		expect(createDigField(b.world.dig.save()).at(...moved(2, 2))).toBeCloseTo(createDigField(a.world.dig.save()).at(2, 2), 3);
		expect(b.caves.carvedAt(...(([x, z]) => [x, 1.5, z] as const)(moved(1, 1)))).toBe(true);
		expect(b.world.plants).toHaveLength(1);
		expect(b.net.debug().applied).toBe(3);
		// Taken from: the other's plant grows back from young too. Said within a tenth of a second of the last, it waits.
		plant.day = 10 - 2.4;
		a.link.reaped(plant);
		clock.t += 10;
		a.net.send(ME);
		expect(relay(a, b)).toEqual([]);
		frame();
		expect(relay(a, b)).toHaveLength(1);
		expect(b.world.plants[0]!.day).toBeCloseTo(10 - 2.4, 3);
		a.link.close();
		b.link.close();
	});

	it("shares nothing with a world on other seas, nor without knowing where its own lies", () => {
		const { a, b, relay, frame } = pair("seed-2");
		a.world.dig.lower(0.3, 0.2, 0.14, 0.2, undefined, 5, true);
		frame();
		relay(a, b);
		expect(b.world.dig.save()).toHaveLength(0);
		expect(b.net.debug().ignored).toBeGreaterThan(0);
		a.link.close();
		b.link.close();
		const lone = createNet({ url: "ws://relay/net", WebSocketImpl: FakeSocket as unknown as typeof WebSocket, now: () => 0, storage: memoryStorage(), world: () => shareWorld(made().world) });
		FakeSocket.made[FakeSocket.made.length - 1]!.open("cccc1");
		lone.send(ME);
		expect(FakeSocket.made[FakeSocket.made.length - 1]!.sent.map((s) => (JSON.parse(s) as { t: string }).t)).toEqual(["me"]);
		sharedWorld()?.close();
	});

	it("keeps no more than so many changes waiting while there is nobody to send them to", () => {
		const { world } = made();
		const link = shareWorld(world);
		for (let n = 0; n < EDITS_WAITING + 50; n++) link.carved("pick", n, 1, 0, 0.1);
		expect(link.waiting).toHaveLength(EDITS_WAITING);
		expect(sharedWorld()).toBe(link);
		link.close();
		expect(sharedWorld()).toBeNull();
	});
});
