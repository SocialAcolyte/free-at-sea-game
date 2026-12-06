/**
 * Headless Chrome over the DevTools protocol, with nothing installed: Node's own WebSocket and fetch.
 * One browser is launched for a run; each scenario gets a page in a browser context of its own, so its
 * localStorage (the game's saves and preferences) starts empty and is thrown away with it.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const CANDIDATES = [
	process.env.CHROME_PATH,
	"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
	"/Applications/Chromium.app/Contents/MacOS/Chromium",
	"/usr/bin/google-chrome-stable",
	"/usr/bin/google-chrome",
	"/usr/bin/chromium-browser",
	"/usr/bin/chromium",
];

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Polls `probe` until it returns something truthy, and returns that. Throws `what` after `timeout` ms. */
export const until = async (probe, { timeout = 10000, every = 50, what = "condition" } = {}) => {
	const end = Date.now() + timeout;
	let last;
	for (;;) {
		try {
			last = await probe();
			if (last) return last;
		} catch (error) {
			last = error;
		}
		if (Date.now() > end) throw new Error(`Timed out after ${timeout} ms waiting for ${what}${last instanceof Error ? `: ${last.message}` : last === undefined ? "" : ` (last: ${JSON.stringify(last)?.slice(0, 300)})`}`);
		await sleep(every);
	}
};

/** A DevTools connection: commands by id, events by listener, sessions flattened onto the one socket. */
const connect = async (url) => {
	const ws = new WebSocket(url);
	await new Promise((resolve, reject) => {
		ws.onopen = resolve;
		ws.onerror = () => reject(new Error(`Could not connect to Chrome at ${url}`));
	});
	let next = 0;
	const waiting = new Map();
	const listeners = new Set();
	ws.onmessage = (event) => {
		const message = JSON.parse(event.data);
		if (message.id !== undefined) {
			const held = waiting.get(message.id);
			waiting.delete(message.id);
			if (!held) return;
			if (message.error) held.reject(new Error(`${held.method}: ${message.error.message}`));
			else held.resolve(message.result);
		} else for (const listener of listeners) listener(message);
	};
	ws.onclose = () => {
		for (const held of waiting.values()) held.reject(new Error(`${held.method}: Chrome went away`));
		waiting.clear();
	};
	return {
		send: (method, params = {}, sessionId) =>
			new Promise((resolve, reject) => {
				const id = ++next;
				waiting.set(id, { resolve, reject, method });
				ws.send(JSON.stringify({ id, method, params, sessionId }));
			}),
		on: (listener) => (listeners.add(listener), () => listeners.delete(listener)),
		close: () => ws.close(),
	};
};

/**
 * Launches Chrome. `gpu` picks the renderer: "metal" is the Mac's own GPU (what players have), "swiftshader" is
 * software, for machines with no GPU (CI). `headed` shows the window.
 */
export const launch = async ({ headed = false, gpu = process.env.PLAY_GPU ?? (process.platform === "darwin" ? "metal" : "swiftshader"), width = 1280, height = 800 } = {}) => {
	const binary = CANDIDATES.find((path) => path && existsSync(path));
	if (!binary) throw new Error("Chrome not found. Set CHROME_PATH to the browser's executable.");
	const profile = mkdtempSync(join(tmpdir(), "free-at-sea-chrome-"));
	const flags = [
		...(headed ? [] : ["--headless=new"]),
		...(gpu === "metal" ? ["--use-angle=metal"] : ["--use-angle=swiftshader", "--use-gl=angle"]),
		"--enable-unsafe-swiftshader",
		"--ignore-gpu-blocklist",
		"--remote-debugging-port=0",
		`--user-data-dir=${profile}`,
		`--window-size=${width},${height}`,
		"--autoplay-policy=no-user-gesture-required",
		"--mute-audio",
		"--no-first-run",
		"--no-default-browser-check",
		"--disable-background-timer-throttling",
		"--disable-backgrounding-occluded-windows",
		"--disable-renderer-backgrounding",
		...(process.env.CI ? ["--no-sandbox"] : []),
		"about:blank",
	];
	const proc = spawn(binary, flags, { stdio: "ignore" });
	let gone = false;
	proc.on("exit", () => (gone = true));
	// Chrome writes the port it was given, and the browser's own socket path, into its profile.
	const portFile = join(profile, "DevToolsActivePort");
	const [port, path] = await until(() => !gone && existsSync(portFile) && readFileSync(portFile, "utf8").trim().split("\n").length >= 2 && readFileSync(portFile, "utf8").trim().split("\n"), { timeout: 20000, what: "Chrome to start" });
	const cdp = await connect(`ws://127.0.0.1:${port}${path}`);

	/** A page of its own, in a context of its own. */
	const newPage = async () => {
		const { browserContextId } = await cdp.send("Target.createBrowserContext", { disposeOnDetach: true });
		const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank", browserContextId, width, height });
		const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
		const send = (method, params) => cdp.send(method, params, sessionId);
		/** What the page has written to its console, and every error: a thrown exception, console.error, a failed request. */
		const logs = [];
		const errors = [];
		const off = cdp.on((message) => {
			if (message.sessionId !== sessionId) return;
			const { method, params } = message;
			if (method === "Runtime.consoleAPICalled") {
				const text = params.args.map((arg) => arg.value ?? arg.description ?? arg.unserializableValue ?? "").join(" ");
				logs.push(`${params.type}: ${text}`);
				if (params.type === "error" || params.type === "assert") errors.push(`console.${params.type}: ${text}`);
			} else if (method === "Runtime.exceptionThrown") {
				const details = params.exceptionDetails;
				errors.push(`uncaught: ${details.exception?.description ?? details.text}${details.url ? ` (${details.url}:${details.lineNumber})` : ""}`);
			} else if (method === "Log.entryAdded" && params.entry.level === "error") {
				errors.push(`${params.entry.source}: ${params.entry.text}${params.entry.url ? ` (${params.entry.url})` : ""}`);
			}
		});
		await send("Runtime.enable");
		await send("Page.enable");
		await send("Log.enable");
		await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
		await send("Emulation.setFocusEmulationEnabled", { enabled: true });

		const evaluate = async (expression) => {
			const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
			if (exceptionDetails) throw new Error(`In the page: ${exceptionDetails.exception?.description ?? exceptionDetails.text}\n  while evaluating: ${expression.slice(0, 200)}`);
			return result.value;
		};
		const mouse = (type, x, y, more = {}) => send("Input.dispatchMouseEvent", { type, x, y, pointerType: "mouse", ...more });
		// The place on the keyboard each key has, as a browser reports it: the game reads its keys by place (src/ui/keys.ts).
		const CODES = {
			" ": "Space",
			Escape: "Escape",
			Enter: "Enter",
			Shift: "ShiftLeft",
			Home: "Home",
			ArrowUp: "ArrowUp",
			ArrowDown: "ArrowDown",
			ArrowLeft: "ArrowLeft",
			ArrowRight: "ArrowRight",
			Tab: "Tab",
			"[": "BracketLeft",
			"]": "BracketRight",
			";": "Semicolon",
			":": "Semicolon",
			"'": "Quote",
			",": "Comma",
			".": "Period",
			"/": "Slash",
			"?": "Slash",
			"\\": "Backslash",
			"`": "Backquote",
			"-": "Minus",
			"=": "Equal",
		};
		const codeOf = (key) => CODES[key] ?? (/^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : /^\d$/.test(key) ? `Digit${key}` : key);
		const key = (type, name) => send("Input.dispatchKeyEvent", { type, key: name, code: codeOf(name), text: type === "keyDown" && name.length === 1 ? name : undefined, windowsVirtualKeyCode: name.length === 1 ? name.toUpperCase().charCodeAt(0) : undefined });

		return {
			logs,
			errors,
			send,
			eval: evaluate,
			/** Goes to a URL and waits for the document to have loaded. */
			async goto(url) {
				await send("Page.navigate", { url });
				await until(() => evaluate("document.readyState === 'complete'"), { timeout: 30000, what: `${url} to load` });
			},
			async reload() {
				await send("Page.reload");
				// The old document answers for a moment after the reload is asked for.
				await sleep(150);
				await until(() => evaluate("document.readyState === 'complete'"), { timeout: 30000, what: "the page to reload" });
			},
			/** Makes this page a phone of the given size: a touch screen, a coarse pointer, a phone's pixels. Reload after. */
			async phone(w, h) {
				await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true, screenOrientation: w > h ? { type: "landscapePrimary", angle: 90 } : { type: "portraitPrimary", angle: 0 } });
				await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
			},
			/** Runs a script in every document of this page before any of its own. */
			preload: (source) => send("Page.addScriptToEvaluateOnNewDocument", { source }),
			async screenshot(file) {
				const { data } = await send("Page.captureScreenshot", { format: "png" });
				mkdirSync(dirname(file), { recursive: true });
				writeFileSync(file, Buffer.from(data, "base64"));
				return file;
			},
			move: (x, y, modifiers = 0) => mouse("mouseMoved", x, y, { modifiers }),
			async click(x, y, modifiers = 0) {
				await mouse("mouseMoved", x, y, { modifiers });
				await mouse("mousePressed", x, y, { button: "left", buttons: 1, clickCount: 1, modifiers });
				await mouse("mouseReleased", x, y, { button: "left", clickCount: 1, modifiers });
			},
			async drag(x0, y0, x1, y1, steps = 8) {
				await mouse("mouseMoved", x0, y0);
				await mouse("mousePressed", x0, y0, { button: "left", buttons: 1, clickCount: 1 });
				for (let n = 1; n <= steps; n++) await mouse("mouseMoved", x0 + ((x1 - x0) * n) / steps, y0 + ((y1 - y0) * n) / steps, { button: "left", buttons: 1 });
				await mouse("mouseReleased", x1, y1, { button: "left", clickCount: 1 });
			},
			wheel: (x, y, deltaY) => mouse("mouseWheel", x, y, { deltaX: 0, deltaY }),
			keyDown: (name) => key("keyDown", name),
			keyUp: (name) => key("keyUp", name),
			/** A key pressed and let go; held for `ms` between. */
			async press(name, ms = 60) {
				await key("keyDown", name);
				await sleep(ms);
				await key("keyUp", name);
			},
			async close() {
				off();
				await cdp.send("Target.closeTarget", { targetId }).catch(() => {});
				await cdp.send("Target.disposeBrowserContext", { browserContextId }).catch(() => {});
			},
		};
	};

	return {
		newPage,
		version: async () => (await cdp.send("Browser.getVersion")).product,
		async close() {
			await cdp.send("Browser.close").catch(() => {});
			cdp.close();
			if (!gone) proc.kill();
			await sleep(100);
			rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
		},
	};
};
