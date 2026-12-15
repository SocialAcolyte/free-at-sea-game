import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { type AddressInfo, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asked, seat, stamp } from "../../scripts/net/policy.mjs";

describe("what the relay passes on", () => {
	it("marks where a player is as theirs, whoever it says it is", () => {
		expect(JSON.parse(stamp("abc", JSON.stringify({ t: "me", id: "somebody-else", x: 1 }))!)).toEqual({ t: "me", id: "abc", x: 1 });
		expect(JSON.parse(stamp("abc", JSON.stringify({ t: "me", x: 1 }))!)).toEqual({ t: "me", id: "abc", x: 1 });
	});
	it("marks what a racer says as from them", () => {
		expect(JSON.parse(stamp("abc", JSON.stringify({ t: "race:quit", from: "victim", to: "b" }))!)).toEqual({ t: "race:quit", from: "abc", to: "b" });
		expect(JSON.parse(stamp("abc", JSON.stringify({ t: "race:finish", to: "b", took: 3 }))!)).toMatchObject({ from: "abc" });
	});
	it("drops the relay's own words when a page says them", () => {
		for (const t of ["hello", "gone", "away", "tick"]) expect(stamp("abc", JSON.stringify({ t, id: "victim" }))).toBeNull();
	});
	it("drops what is not a message at all", () => {
		for (const junk of ["{", "null", "[]", "42", '"me"', "{}", '{"t":7}']) expect(stamp("abc", junk)).toBeNull();
	});
});

describe("who the relay takes a page to be", () => {
	const fresh = () => "new1";
	it("reads the id and the key a page asks with, and only well-formed ones", () => {
		expect(asked("/net?id=abc12345&key=0123456789abcdef")).toEqual({ id: "abc12345", key: "0123456789abcdef" });
		expect(asked("/net")).toEqual({ id: null, key: null });
		expect(asked('/net?id=a"b&key=XYZ')).toEqual({ id: null, key: null });
		expect(asked(`/net?id=${"a".repeat(80)}`)).toEqual({ id: null, key: null });
	});
	it("gives a page the id it asks for when nobody has it", () => {
		expect(seat({ id: "abc12345", key: "0123456789abcdef" }, undefined, fresh)).toEqual({ id: "abc12345", back: false });
	});
	it("gives it back to the tab that had it, by its key", () => {
		expect(seat({ id: "abc12345", key: "0123456789abcdef" }, "0123456789abcdef", fresh)).toEqual({ id: "abc12345", back: true });
	});
	it("gives somebody else a new one: a copy of the tab, or a page asking for another's id", () => {
		expect(seat({ id: "abc12345", key: "ffffffffffffffff" }, "0123456789abcdef", fresh)).toEqual({ id: "new1", back: false });
		expect(seat({ id: "abc12345", key: null }, "0123456789abcdef", fresh)).toEqual({ id: "new1", back: false });
		expect(seat({ id: "abc12345", key: "0123456789abcdef" }, null, fresh)).toEqual({ id: "new1", back: false });
		expect(seat({ id: null, key: null }, undefined, fresh)).toEqual({ id: "new1", back: false });
	});
});

/** The relay itself, run as it is played with, and pages that are only sockets. */
describe("the relay, running", () => {
	// A port nobody is using, asked of the system when the relay is started: other test runs may have relays of their own.
	let PORT = 0;
	// Long enough that a page coming back is back in time on a machine that is busy with other things; the checks that
	// something happens "at once" wait well under it.
	const GRACE = 3000;
	let relay: ChildProcess;
	let dir = "";
	const open: WebSocket[] = [];

	type Page = { socket: WebSocket; heard: Record<string, unknown>[]; id: string; next: (want: (m: Record<string, unknown>) => boolean, ms?: number) => Promise<Record<string, unknown> | null> };
	const page = async (query = ""): Promise<Page> => {
		const socket = new WebSocket(`ws://127.0.0.1:${PORT}/net${query}`);
		open.push(socket);
		const heard: Record<string, unknown>[] = [];
		const waiting: { want: (m: Record<string, unknown>) => boolean; done: (m: Record<string, unknown> | null) => void }[] = [];
		socket.addEventListener("message", (event) => {
			const m = JSON.parse(String(event.data)) as Record<string, unknown>;
			heard.push(m);
			for (const one of [...waiting]) {
				if (!one.want(m)) continue;
				waiting.splice(waiting.indexOf(one), 1);
				one.done(m);
			}
		});
		const next: Page["next"] = (want, ms = 10000) =>
			new Promise((resolve) => {
				const had = heard.find(want);
				if (had) return resolve(had);
				const one = { want, done: resolve };
				waiting.push(one);
				setTimeout(() => {
					if (waiting.includes(one)) {
						waiting.splice(waiting.indexOf(one), 1);
						resolve(null);
					}
				}, ms);
			});
		const hello = await next((m) => m.t === "hello");
		return { socket, heard, id: String(hello?.id), next };
	};
	const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

	const freePort = () =>
		new Promise<number>((resolve, reject) => {
			const probe = createServer();
			probe.once("error", reject);
			probe.listen(0, "0.0.0.0", () => {
				const { port } = probe.address() as AddressInfo;
				probe.close(() => resolve(port));
			});
		});

	beforeAll(async () => {
		dir = mkdtempSync(join(tmpdir(), "free-at-sea-relay-"));
		writeFileSync(join(dir, "index.html"), "<html><head></head><body></body></html>");
		// The port found free can be taken by somebody else before the relay listens on it: then it stops, and is
		// started again on another.
		for (let tries = 1; ; tries++) {
			PORT = await freePort();
			relay = spawn(process.execPath, ["scripts/net/serve.mjs", "--port", String(PORT), "--dir", dir, "--grace", String(GRACE), "--tick", "200"], { stdio: ["ignore", "pipe", "inherit"] });
			const up = await new Promise<boolean>((resolve) => {
				relay.stdout?.once("data", () => resolve(true));
				relay.once("exit", () => resolve(false));
			});
			if (up) break;
			if (tries === 5) throw new Error("the relay would not start");
		}
	}, 60000);
	afterAll(() => {
		for (const socket of open) socket.close();
		relay.kill();
		rmSync(dir, { recursive: true, force: true });
	});

	it("does not let one page knock the others off, or speak as them", async () => {
		const [a, b, c] = [await page(), await page(), await page()];
		// What a page could send to do harm: a hello that renames everyone, a gone for somebody else, and words as another.
		a.socket.send(JSON.stringify({ t: "hello", id: b.id }));
		a.socket.send(JSON.stringify({ t: "gone", id: b.id }));
		a.socket.send(JSON.stringify({ t: "me", id: b.id, name: "not b", x: 7 }));
		a.socket.send(JSON.stringify({ t: "race:quit", from: b.id, to: c.id }));
		const me = await c.next((m) => m.t === "me");
		const quit = await c.next((m) => m.t === "race:quit");
		expect(me).toMatchObject({ id: a.id, x: 7 });
		expect(quit).toMatchObject({ from: a.id, to: c.id });
		expect(c.heard.filter((m) => m.t === "hello")).toHaveLength(1);
		expect(c.heard.some((m) => m.t === "gone")).toBe(false);
		expect(b.heard.filter((m) => m.t === "hello")).toHaveLength(1);
	});

	it("says it is there, every so often", async () => {
		const a = await page();
		expect(await a.next((m) => m.t === "tick", 5000)).toEqual({ t: "tick" });
	});

	it("keeps a player whose connection dropped, and has them back as the same one", async () => {
		const who = "?id=tab00001&key=00112233445566778899aabb";
		const watcher = await page();
		const first = await page(who);
		expect(first.id).toBe("tab00001");
		const dropped = await killed(first, watcher);
		expect(dropped).toEqual({ t: "away", id: "tab00001" });
		const again = await page(who);
		expect(again.id).toBe("tab00001");
		await sleep(GRACE + 300);
		expect(watcher.heard.some((m) => m.t === "gone" && m.id === "tab00001")).toBe(false);
		// Somebody else asking for that id while it is in use does not get it.
		const copy = await page("?id=tab00001&key=ffffffffffffffffffffffff");
		expect(copy.id).not.toBe("tab00001");
	});

	it("tells the others a player has gone only when they have not come back in time", async () => {
		const watcher = await page();
		const one = await page("?id=tab00002&key=00112233445566778899aabb");
		await killed(one, watcher);
		expect(watcher.heard.some((m) => m.t === "gone" && m.id === "tab00002")).toBe(false);
		expect(await watcher.next((m) => m.t === "gone" && m.id === "tab00002", GRACE + 5000)).toEqual({ t: "gone", id: "tab00002" });
	});

	it("says a player who closed the tab has gone at once", async () => {
		const watcher = await page();
		const one = await page("?id=tab00003&key=00112233445566778899aabb");
		one.socket.close();
		// Whichever comes first: a relay that waited for the page to come back would say "away" now and "gone" only after GRACE.
		expect(await watcher.next((m) => (m.t === "gone" || m.t === "away") && m.id === "tab00003", GRACE - 1000)).toEqual({ t: "gone", id: "tab00003" });
	});

	/**
	 * Drops a page's connection without its saying goodbye, as a network does: it sends more than the relay takes in
	 * one message, and is cut off. Gives what the watcher is told of it.
	 */
	const killed = async (one: Page, watcher: Page) => {
		one.socket.send("x".repeat(70_000));
		return watcher.next((m) => (m.t === "away" || m.t === "gone") && m.id === one.id, 10000);
	};
});
