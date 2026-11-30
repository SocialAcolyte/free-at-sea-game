#!/usr/bin/env node
/**
 * Playing together on one Wi-Fi: serves the built game to everyone on the network and relays where each of them is.
 *
 *   npm run build && node scripts/net/serve.mjs
 *   node scripts/net/serve.mjs --port 5196 --dir dist
 *
 * Options:
 *   --port <n>     the port to listen on (default 5196), on every address of this machine
 *   --dir <path>   the built game to serve (default dist/); a relative path is taken from the repository, not the cwd
 *
 * `/net` is a WebSocket. Whatever a player's page sends there goes unchanged to every other player's page: the server
 * reads nothing of it and keeps nothing. A player joining is told `{"t":"hello","id":"…"}`, their id for the game;
 * when one leaves the rest are told `{"t":"gone","id":"…"}`. The index page is served with a
 * `<meta name="free-at-sea-net">` added to its head, which is how the game knows there is somebody to sail with: a
 * game served any other way (the dev server, the browser suite) never tries to connect.
 */
import { createHash, randomBytes } from "node:crypto";
import { createReadStream, existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";
import { isUtf8 } from "node:buffer";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const args = process.argv.slice(2);
const option = (name) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined);
const PORT = Number(option("port") ?? 5196);
const DIR = resolve(REPO, option("dir") ?? "dist");
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
	console.error(`Not a port: ${option("port")}`);
	process.exit(1);
}

/** The most one message may carry. A page that sends more is cut off: no position update comes near it. */
const MOST = 64 * 1024;
/** A page that has said nothing (not even answered a ping) for this long has gone without closing. */
const SILENT = 30_000;
const PING_EVERY = 10_000;
/** A page this far behind in reading what it is sent is not keeping up, and is cut off rather than buffered for. */
const BACKLOG = 4 * 1024 * 1024;
const MARK = `<meta name="free-at-sea-net" content="/net">`;
const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

const TYPES = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".mjs": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".svg": "image/svg+xml",
	".woff": "font/woff",
	".woff2": "font/woff2",
	".mp4": "video/mp4",
	".wav": "audio/wav",
	".mp3": "audio/mpeg",
	".ico": "image/x-icon",
};

// The game's files.

/** The file a request names, or null if it names nothing inside the served folder. */
const fileFor = (url) => {
	let path;
	try {
		path = decodeURIComponent(new URL(url, "http://here").pathname);
	} catch {
		return null;
	}
	if (path.includes("\0")) return null;
	let file = resolve(DIR, `.${path}`);
	if (file !== DIR && !file.startsWith(DIR + sep)) return null;
	try {
		if (statSync(file).isDirectory()) file = join(file, "index.html");
		return statSync(file).isFile() ? file : null;
	} catch {
		return null;
	}
};

const files = async (request, response) => {
	if (request.method !== "GET" && request.method !== "HEAD") {
		response.writeHead(405, { allow: "GET, HEAD" }).end();
		return;
	}
	const file = fileFor(request.url ?? "/");
	if (!file) {
		response.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found\n");
		return;
	}
	const type = TYPES[extname(file).toLowerCase()] ?? "application/octet-stream";
	const head = { "content-type": type, "cache-control": "no-cache" };
	if (file === join(DIR, "index.html")) {
		const html = (await readFile(file, "utf8")).replace(/<\/head>/i, `${MARK}</head>`);
		const body = Buffer.from(html.includes(MARK) ? html : MARK + html);
		response.writeHead(200, { ...head, "content-length": body.length });
		response.end(request.method === "HEAD" ? undefined : body);
		return;
	}
	response.writeHead(200, { ...head, "content-length": statSync(file).size });
	if (request.method === "HEAD") response.end();
	else
		createReadStream(file)
			.on("error", () => response.destroy())
			.pipe(response);
};

// The players: a WebSocket each (RFC 6455), and the relay between them.

/** Everyone connected, by id. */
const players = new Map();

const newId = () => {
	let id;
	do id = randomBytes(3).toString("hex");
	while (players.has(id));
	return id;
};

/** A frame from the server: final, unmasked. */
const frame = (opcode, payload = Buffer.alloc(0)) => {
	const length = payload.length;
	const head = length < 126 ? Buffer.alloc(2) : length < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
	head[0] = 0x80 | opcode;
	if (length < 126) head[1] = length;
	else if (length < 65536) {
		head[1] = 126;
		head.writeUInt16BE(length, 2);
	} else {
		head[1] = 127;
		head.writeBigUInt64BE(BigInt(length), 2);
	}
	return Buffer.concat([head, payload]);
};
const closing = (code) => {
	const payload = Buffer.alloc(2);
	payload.writeUInt16BE(code);
	return frame(0x8, payload);
};

const welcome = (socket) => {
	const player = { id: newId(), socket, heard: Date.now(), buffer: Buffer.alloc(0), parts: [], partsLength: 0, partsOpcode: 0, closing: false, gone: false };
	players.set(player.id, player);
	socket.setNoDelay(true);
	socket.on("data", (chunk) => read(player, chunk));
	socket.on("error", () => leave(player));
	socket.on("close", () => leave(player));
	socket.on("end", () => leave(player));
	write(player, frame(0x1, Buffer.from(JSON.stringify({ t: "hello", id: player.id }))));
};

const write = (player, data) => {
	if (player.gone || player.socket.destroyed) return;
	if (player.socket.writableLength > BACKLOG) {
		cut(player, 1008);
		return;
	}
	player.socket.write(data);
};

/** Ends a player's connection with a close frame, and drops it for good shortly after if the page does not answer. */
const cut = (player, code) => {
	if (!player.closing && !player.socket.destroyed) {
		player.closing = true;
		player.socket.write(closing(code));
		player.socket.end();
		setTimeout(() => player.socket.destroy(), 1000).unref();
	}
	leave(player);
};

const leave = (player) => {
	if (player.gone) return;
	player.gone = true;
	players.delete(player.id);
	if (!player.socket.destroyed && !player.closing) player.socket.destroy();
	const word = frame(0x1, Buffer.from(JSON.stringify({ t: "gone", id: player.id })));
	for (const other of players.values()) write(other, word);
};

/** A whole message from one player, passed on to everyone else exactly as it came. */
const relay = (player, payload) => {
	if (!isUtf8(payload)) {
		cut(player, 1007);
		return;
	}
	const data = frame(0x1, payload);
	for (const other of players.values()) if (other !== player) write(other, data);
};

const read = (player, chunk) => {
	if (player.gone) return;
	player.heard = Date.now();
	player.buffer = player.buffer.length ? Buffer.concat([player.buffer, chunk]) : chunk;
	for (;;) {
		const buffer = player.buffer;
		if (buffer.length < 2) return;
		const fin = (buffer[0] & 0x80) !== 0;
		const opcode = buffer[0] & 0x0f;
		const masked = (buffer[1] & 0x80) !== 0;
		let length = buffer[1] & 0x7f;
		let at = 2;
		if (length === 126) {
			if (buffer.length < 4) return;
			length = buffer.readUInt16BE(2);
			at = 4;
		} else if (length === 127) {
			if (buffer.length < 10) return;
			const long = buffer.readBigUInt64BE(2);
			if (long > BigInt(MOST)) return cut(player, 1009);
			length = Number(long);
			at = 10;
		}
		// Pages always mask what they send; the reserved bits are never set without an extension, and none is agreed.
		if (!masked || (buffer[0] & 0x70) !== 0) return cut(player, 1002);
		if (length > MOST) return cut(player, 1009);
		if (buffer.length < at + 4 + length) return;
		const mask = buffer.subarray(at, at + 4);
		const payload = Buffer.from(buffer.subarray(at + 4, at + 4 + length));
		for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
		player.buffer = buffer.subarray(at + 4 + length);

		if (opcode >= 0x8) {
			if (!fin || length > 125) return cut(player, 1002);
			if (opcode === 0x8) {
				const code = payload.length >= 2 ? payload.readUInt16BE(0) : 1000;
				return cut(player, code >= 1000 && code < 5000 && code !== 1005 && code !== 1006 ? code : 1000);
			}
			if (opcode === 0x9) write(player, frame(0xa, payload));
			continue;
		}
		if (opcode === 0x0) {
			if (!player.partsOpcode) return cut(player, 1002);
		} else if (opcode === 0x1 || opcode === 0x2) {
			if (player.partsOpcode) return cut(player, 1002);
			player.partsOpcode = opcode;
		} else return cut(player, 1002);
		player.partsLength += payload.length;
		if (player.partsLength > MOST) return cut(player, 1009);
		player.parts.push(payload);
		if (!fin) continue;
		const message = player.parts.length === 1 ? player.parts[0] : Buffer.concat(player.parts);
		const kind = player.partsOpcode;
		player.parts = [];
		player.partsLength = 0;
		player.partsOpcode = 0;
		// Only text is passed on: the game speaks JSON.
		if (kind === 0x1) relay(player, message);
		if (player.gone) return;
	}
};

const upgrade = (request, socket) => {
	const refuse = (status) => {
		socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
	};
	socket.on("error", () => socket.destroy());
	let path;
	try {
		path = new URL(request.url ?? "/", "http://here").pathname;
	} catch {
		return refuse("400 Bad Request");
	}
	if (path !== "/net") return refuse("404 Not Found");
	const key = request.headers["sec-websocket-key"];
	if (request.method !== "GET" || String(request.headers.upgrade).toLowerCase() !== "websocket" || typeof key !== "string" || !key) return refuse("400 Bad Request");
	if (request.headers["sec-websocket-version"] !== "13") {
		socket.end("HTTP/1.1 426 Upgrade Required\r\nSec-WebSocket-Version: 13\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
		return;
	}
	const accept = createHash("sha1")
		.update(key + GUID)
		.digest("base64");
	socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
	welcome(socket);
};

const server = createServer((request, response) => {
	files(request, response).catch(() => {
		if (!response.headersSent) response.writeHead(500).end();
		else response.destroy();
	});
});
server.on("upgrade", upgrade);
server.on("error", (error) => {
	console.error(error.code === "EADDRINUSE" ? `Port ${PORT} is already in use: pass --port to use another.` : error.message);
	process.exit(1);
});

// A page that vanished without closing (a laptop shut, a phone out of range) is let go, and the others told.
setInterval(() => {
	const now = Date.now();
	const ping = frame(0x9);
	for (const player of players.values()) {
		if (now - player.heard > SILENT) cut(player, 1001);
		else write(player, ping);
	}
}, PING_EVERY).unref();

server.listen(PORT, "0.0.0.0", () => {
	if (!existsSync(join(DIR, "index.html"))) console.warn(`There is no game in ${DIR}: run \`npm run build\` first, or pass --dir.`);
	const lan = Object.values(networkInterfaces())
		.flat()
		.filter((face) => face && (face.family === "IPv4" || face.family === 4) && !face.internal);
	if (!lan.length) console.log(`http://127.0.0.1:${PORT}  (no network found: only this machine can join)`);
	for (const face of lan) console.log(`http://${face.address}:${PORT}`);
});

const stop = () => {
	for (const player of [...players.values()]) cut(player, 1001);
	server.close();
	process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
