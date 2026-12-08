import { describe, expect, it, vi } from "vitest";
import { AWAY_AFTER, BASE_EVERY, createNet, FORGET_AFTER, type Glide, glideTo, HEARTBEAT, modsKey, MOST_BUOYS, type RaceMessage, readMessage, RELAY_SILENT, RETRY_EVERY, SEND_EVERY, type Presence } from "@/game/net";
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

const ME: Omit<Presence, "id"> = { name: "Ana", x: 1.23456, y: 0.5, z: -7.0004, heading: 3.14159265, vessel: null, tint: [0.12345, 0.5, 1], base: { x: 10.00049, z: 2, decks: [[1.11111, 2]] } };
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
		expect(sent).toEqual({ t: "me", id: "me1", name: "Ana", x: 1.235, y: 0.5, z: -7, heading: 3.142, vessel: null, tint: [0.123, 0.5, 1], base: { x: 10, z: 2, decks: [[1.111, 2]] } });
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
			{ ...other("b"), base: { x: 1, z: 1, decks: [[1]] } },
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
			base: {
				x: 10,
				z: 2,
				decks: [
					[1, 2],
					[3, 4],
				] as [number, number][],
			},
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
	const AT = { x: 4, z: -6, decks: [[4, -6]] };
	it("comes with what it comes to, counted as the tiers count it, in whole numbers", () => {
		expect(heard({ ...AT, town: { cells: 30.4, machines: 6, residents: 4 } })?.town).toEqual({ cells: 30, machines: 6, residents: 4 });
		expect(heard({ ...AT, town: { cells: 1e9, machines: 0, residents: 0 } })?.town?.cells).toBe(1e6);
	});
	it("is still heard from a game from before the free builder, without the hex decks it says it has", () => {
		const base = heard({ ...AT, town: { berths: [[0, 0, 0]], uses: [[0, "port"]], levels: [] } });
		expect(base).toEqual({ x: 4, z: -6, decks: [[4, -6]] });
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
