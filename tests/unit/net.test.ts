import { describe, expect, it, vi } from "vitest";
import { createNet, FORGET_AFTER, type Glide, glideTo, RETRY_EVERY, SEND_EVERY, type Presence } from "@/game/net";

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

const ME: Omit<Presence, "id"> = { name: "Ana", play: "survival", x: 1.23456, y: 0.5, z: -7.0004, heading: 3.14159265, vessel: null, tint: [0.12345, 0.5, 1], base: { x: 10.00049, z: 2, decks: [[1.11111, 2]] } };
const other = (id: string, x = 0): Presence & { t: string } => ({ t: "me", id, name: id, play: "mayor", x, y: 0, z: 0, heading: 0, vessel: "tug", tint: [1, 0, 0], base: null });

const setup = () => {
	FakeSocket.made = [];
	FakeSocket.throws = false;
	const clock = { t: 1000 };
	const net = createNet({ url: "ws://relay/net", WebSocketImpl: FakeSocket as unknown as typeof WebSocket, now: () => clock.t });
	const joins: string[] = [];
	const leaves: string[] = [];
	net.on("join", (p) => joins.push(p.id));
	net.on("leave", (p) => leaves.push(p.id));
	return { net, clock, joins, leaves, socket: () => FakeSocket.made[FakeSocket.made.length - 1]! };
};

describe("the relay's hello", () => {
	it("gives this player their id, and only then are they connected", () => {
		const { net, socket } = setup();
		expect(FakeSocket.made.map((s) => s.url)).toEqual(["ws://relay/net"]);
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
		expect(socket().sent).toHaveLength(1000 / SEND_EVERY);
		const sent = JSON.parse(socket().sent[0]!) as Record<string, unknown>;
		expect(sent).toEqual({ t: "me", id: "me1", name: "Ana", play: "survival", x: 1.235, y: 0.5, z: -7, heading: 3.142, vessel: null, tint: [0.123, 0.5, 1], base: { x: 10, z: 2, decks: [[1.111, 2]] } });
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
		expect(net.peers()).toEqual([{ id: "b", name: "b", play: "mayor", x: 0, y: 0, z: 0, heading: 0, vessel: "tug", tint: [1, 0, 0], base: null }]);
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
		for (const junk of ["{", "null", "[]", "42", '"me"', { t: "what" }, { t: "me" }, { ...other("b"), x: "far" }, { ...other("b"), play: "pirate" }, { ...other("b"), tint: [1, 2] }, { ...other("b"), base: { x: 1, z: 1, decks: [[1]] } }, { t: "gone" }])
			socket().hear(junk);
		socket().onmessage?.({ data: new ArrayBuffer(4) });
		expect(net.peers()).toEqual([]);
		expect(joins).toEqual([]);
		expect(net.self()).toBe("me1");
		expect(net.debug()).toMatchObject({ heard: 0 });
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
