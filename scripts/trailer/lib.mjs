// Drives the real game in headless Chrome over the DevTools protocol and records it frame by frame.
//
// Time in the page is virtual while a shot is being recorded: requestAnimationFrame, performance.now,
// Date.now, setTimeout and setInterval are replaced before the game loads, and each recorded frame
// advances them by exactly 1/30 s (in two 1/60 s steps), so footage is smooth and repeatable however
// slowly the machine renders. CSS animations and transitions are stepped the same way.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const GAME = process.env.GAME_URL ?? "http://localhost:5195";
export const FPS = 30;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Every Chrome started here and not yet closed: a shot that fails before it hands its page back still has one. */
export const running = new Set();

/** Installed before any page script: a clock the recorder can hold and step. */
const CLOCK = `(() => {
	// The game keeps its weather (rain, spray, lightning: src/game/weather.ts) to itself, and that module is the only
	// thing with \`strike(bearing)\` on it. It is loaded with a dynamic import and made with \`createWeather(scene)\`: the
	// one made is noted here as \`window.__weatherFx\` (and the scene as \`window.__scene\`), so a shot can ask for a bolt.
	const then = Promise.prototype.then;
	Promise.prototype.then = function (ok, bad) {
		const wrapped = typeof ok !== "function" ? ok : function (value) {
			try {
				if (value && typeof value === "object" && typeof value.createWeather === "function" && !value.__noted) {
					const make = value.createWeather;
					value = { __noted: true, createWeather: (scene) => { const made = make(scene); window.__weatherFx = made; window.__scene = scene; return made; } };
				}
			} catch {}
			return ok.call(this, value);
		};
		return then.call(this, wrapped, bad);
	};
	const real = { raf: requestAnimationFrame.bind(window), caf: cancelAnimationFrame.bind(window), now: performance.now.bind(performance), date: Date.now.bind(Date), st: setTimeout.bind(window), si: setInterval.bind(window), ct: clearTimeout.bind(window), ci: clearInterval.bind(window) };
	let on = false, vt = 0, epoch = 0, seq = 1e9;
	let frames = [];
	const timers = new Map();
	window.requestAnimationFrame = (cb) => (on ? (frames.push([++seq, cb]), seq) : real.raf(cb));
	window.cancelAnimationFrame = (id) => { frames = frames.filter(([n]) => n !== id); real.caf(id); };
	performance.now = () => (on ? vt : real.now());
	Date.now = () => (on ? epoch + vt : real.date());
	window.setTimeout = (fn, ms = 0, ...args) => { if (!on || typeof fn !== "function") return real.st(fn, ms, ...args); timers.set(++seq, { at: vt + ms, fn: () => fn(...args), every: 0 }); return seq; };
	window.setInterval = (fn, ms = 0, ...args) => { if (!on || typeof fn !== "function") return real.si(fn, ms, ...args); timers.set(++seq, { at: vt + ms, fn: () => fn(...args), every: Math.max(ms, 1) }); return seq; };
	window.clearTimeout = (id) => { timers.delete(id); real.ct(id); };
	window.clearInterval = (id) => { timers.delete(id); real.ci(id); };
	const held = new WeakSet();
	const css = (ms) => { for (const a of document.getAnimations()) { try { if (!held.has(a)) { a.pause(); held.add(a); } a.currentTime = (a.currentTime ?? 0) + ms; } catch {} } };
	window.__vt = {
		get on() { return on; },
		start() { if (on) return; vt = real.now(); epoch = real.date() - vt; on = true; },
		/** Runs every one-shot timer that is waiting, now: what the game leaves to a timeout (a visitor making up their mind) happens at once. */
		fire() { for (const [id, t] of [...timers]) { if (t.every) continue; timers.delete(id); try { t.fn(); } catch (e) { console.warn(e); } } },
		stop() { on = false; for (const a of document.getAnimations()) { try { a.play(); } catch {} } const f = frames; frames = []; for (const [, cb] of f) real.raf(cb); },
		step(ms) {
			vt += ms;
			for (const [id, t] of [...timers]) { if (t.at > vt) continue; if (t.every) t.at += t.every; else timers.delete(id); try { t.fn(); } catch (e) { console.warn(e); } }
			const f = frames; frames = [];
			for (const [, cb] of f) { try { cb(vt); } catch (e) { console.warn(e); } }
			css(ms);
		},
	};
})();`;

export const open = async (url, { port = 9460, width = 1280, height = 720, scale = 1.5, mute = true, tap = "", attach = false, keep = false } = {}) => {
	const dir = attach ? "" : mkdtempSync(join(tmpdir(), "fas-trailer-"));
	const args = ["--headless=new", "--use-angle=metal", "--enable-unsafe-swiftshader", "--hide-scrollbars", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, `--window-size=${width},${height}`, "--autoplay-policy=no-user-gesture-required", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"];
	if (mute) args.push("--mute-audio");
	// With a tap (audio.mjs) the sound is taken from inside the page, and the machine's own output is not wanted at
	// all: Chrome is given a null one. (An output device that is busy or asleep stops an AudioContext's clock dead,
	// though it still says "running": the stems came out silent.)
	if (tap) args.push("--disable-audio-output");
	// `attach` joins a Chrome already running on that port (the lab: scripts/trailer/lab.mjs), `keep` leaves it running after.
	const proc = attach ? null : spawn(CHROME, [...args, "about:blank"], { stdio: "ignore", detached: keep });
	if (keep) proc.unref();
	let target;
	for (let n = 0; n < 80 && !target; n++) {
		await sleep(250);
		try {
			target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
		} catch {}
	}
	if (!target) throw new Error("Chrome did not start");
	const ws = new WebSocket(target.webSocketDebuggerUrl);
	await new Promise((r) => (ws.onopen = r));
	let id = 0;
	const waiting = new Map();
	const logs = [];
	ws.onmessage = (event) => {
		const msg = JSON.parse(event.data);
		if (msg.id && waiting.has(msg.id)) {
			waiting.get(msg.id)(msg);
			waiting.delete(msg.id);
		} else if (msg.method === "Runtime.consoleAPICalled") logs.push(msg.params.args.map((a) => a.value ?? a.description).join(" "));
		else if (msg.method === "Runtime.exceptionThrown") logs.push("EXCEPTION " + (msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text));
	};
	const send = (method, params = {}) =>
		new Promise((resolve) => {
			const n = ++id;
			waiting.set(n, resolve);
			ws.send(JSON.stringify({ id: n, method, params }));
		});
	await send("Runtime.enable");
	await send("Page.enable");
	// 1280 x 720 at one and a half pixels to the point is a 1920 x 1080 picture with the interface large enough to read.
	await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
	// The game holds still for anyone who asks for less motion, and headless Chrome inherits that from the machine.
	await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
	await send("Page.addScriptToEvaluateOnNewDocument", { source: CLOCK + tap });
	if (!attach) {
		await send("Page.navigate", { url });
		await sleep(3000);
	}

	const page = {
		logs,
		send,
		width,
		height,
		async eval(expr) {
			const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
			if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
			return r.result?.result?.value;
		},
		/** The game and its debug readout: `g("d.body.lives")`, `g("g.testShark()")`. */
		g(expr) {
			return page.eval(`JSON.stringify((() => { const g = window.__game(); const d = g.debug(); return ${expr}; })())`).then((v) => (v === undefined ? v : JSON.parse(v)));
		},
		async shot(path, format = "png", quality = 95) {
			const r = await send("Page.captureScreenshot", format === "png" ? { format } : { format, quality });
			writeFileSync(path, Buffer.from(r.result.data, "base64"));
			return path;
		},
		async key(key, down = true) {
			const code = key === " " ? "Space" : key.length === 1 ? "Key" + key.toUpperCase() : key;
			await send("Input.dispatchKeyEvent", { type: down ? "keyDown" : "keyUp", key, code, text: down && key.length === 1 ? key : undefined });
		},
		async drag(x0, y0, x1, y1, steps = 8) {
			await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x0, y: y0 });
			await send("Input.dispatchMouseEvent", { type: "mousePressed", x: x0, y: y0, button: "left", clickCount: 1 });
			for (let n = 1; n <= steps; n++) await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x0 + ((x1 - x0) * n) / steps, y: y0 + ((y1 - y0) * n) / steps, button: "left", buttons: 1 });
			await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x1, y: y1, button: "left", clickCount: 1 });
		},
		async wheel(x, y, deltaY) {
			await send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY });
		},
		async close() {
			running.delete(page);
			try {
				ws.close();
			} catch {}
			if (attach || keep) return;
			proc.kill();
			await sleep(300);
			try {
				rmSync(dir, { recursive: true, force: true });
			} catch {}
		},

		/**
		 * A new world through the menus as they are now: New World, a look, the world (`picks.seas`, a sea by its name;
		 * `picks.modes`, "Easy", "Medium", "Hard" or "Creative", which is the switch beside the three), Start, a site on
		 * the survey, Establish.
		 */
		async begin({ site = 0, picks = {} } = {}) {
			const click = (sel) => page.eval(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) return false; b.click(); return true; })()`);
			const pick = (group, label) => page.eval(`(() => { const row = document.querySelector('[data-${group}]'); const b = row && [...row.querySelectorAll('button')].find(b => b.textContent.trim().toLowerCase().startsWith(${JSON.stringify(label.toLowerCase())})); if (b) b.click(); return !!b; })()`);
			await click("[data-new]");
			await sleep(400);
			// Each step: make any picks asked for, then Next until Start is the one showing.
			for (let n = 0; n < 5; n++) {
				const step = await page.eval(`document.querySelector('[data-menu]').dataset.step`);
				if (step === "world") {
					if (picks.seas) await pick("seas", picks.seas);
					const creative = /^creative$/i.test(picks.modes ?? "");
					if ((await page.eval(`document.querySelector('[data-creative]').getAttribute('aria-pressed') === 'true'`)) !== creative) await click("[data-creative]");
					if (picks.modes && !creative) await pick("modes", picks.modes);
				}
				if (await page.eval(`document.querySelector('[data-menu]').hasAttribute('data-last')`)) break;
				await click("[data-next]");
				await sleep(250);
			}
			await click("[data-start]");
			await sleep(2000);
			await click(`[data-site="${site}"]`);
			await sleep(400);
			await click("[data-establish]");
			await sleep(2000);
			await click("[data-tour-skip]");
		},

		/**
		 * A free camera for cinematic shots: `{ x, y, z, tx, ty, tz, fov }` in the scene's metres, or null to give the
		 * view back to the game. The game still runs and draws everything itself; only where it is looked at from changes.
		 */
		async cam(to) {
			await page.eval(`(() => {
				const f = window.__game().camera;
				if (!f.__free) {
					const update = f.update.bind(f);
					f.__free = true;
					f.update = (...args) => {
						const view = update(...args);
						return (cam) => {
							view(cam);
							const c = window.__cam;
							if (!c) { if (window.__lens) { cam.fov = window.__lens; cam.updateProjectionMatrix(); window.__lens = 0; } return; }
							window.__lens ||= cam.fov;
							if (cam.fov !== c.fov) { cam.fov = c.fov; cam.near = 0.05; cam.updateProjectionMatrix(); }
							cam.position.set(c.x, c.y, c.z);
							cam.up.set(0, 1, 0);
							cam.lookAt(c.tx, c.ty, c.tz);
						};
					};
				}
				window.__cam = ${to ? JSON.stringify({ fov: 38, ...to }) : "null"};
			})()`);
		},

		/** Hides the interface (or shows it again) for a cinematic shot. */
		async hud(show, keep = []) {
			// `keep` names what stays when the rest is hidden: the counter's ring ("[data-cue]"), a sheet, the prompt.
			const off = HUD_OFF.replace(":not([data-closing])", ":not([data-closing])" + keep.map((sel) => `:not(${sel})`).join(""));
			await page.eval(`(() => { let s = document.getElementById('trailer-css'); if (!s) { s = document.createElement('style'); s.id = 'trailer-css'; document.head.append(s); } s.textContent = ${JSON.stringify(show ? HUD_ON : off)}; })()`);
		},

		/** Runs the game for `seconds` of its own time without recording: settles a scene before the take. */
		async run(seconds, each) {
			await page.eval(`window.__vt.start()`);
			const n = Math.round(seconds * 60);
			for (let f = 0; f < n; f += 30) {
				if (each) await each(f / 60);
				await page.eval(`(() => { for (let i = 0; i < ${Math.min(30, n - f)}; i++) window.__vt.step(1000 / 60); })()`);
			}
		},

		/**
		 * Records `seconds` of the game to `dir` as numbered JPEGs, one per 1/30 s of game time.
		 * `each(t, frame)` runs before every frame, for moving the camera or pressing keys on cue; `t` is seconds of footage.
		 */
		async record(dir, seconds, each, speed = 1) {
			rmSync(dir, { recursive: true, force: true });
			mkdirSync(dir, { recursive: true });
			await page.eval(`window.__vt.start()`);
			const n = Math.round(seconds * FPS);
			// `speed` above 1 is a time-lapse: that many frames of the game to each one kept. 0.5 is slow motion: one
			// sixtieth of a second to each frame. `each` may return false to end the take early.
			const steps = Math.max(1, Math.round(2 * speed));
			for (let f = 0; f < n; f++) {
				if (each && (await each(f / FPS, f)) === false) return f;
				await page.eval(`(() => { for (let i = 0; i < ${steps}; i++) window.__vt.step(1000 / 60); })()`);
				await page.shot(join(dir, String(f).padStart(5, "0") + ".jpg"), "jpeg", 95);
			}
			return n;
		},
		/** Extra style for a take, on top of `hud()`: "" takes it away. */
		async css(text) {
			await page.eval(`(() => { let s = document.getElementById('trailer-extra'); if (!s) { s = document.createElement('style'); s.id = 'trailer-extra'; document.head.append(s); } s.textContent = ${JSON.stringify(text)}; })()`);
		},
	};
	if (!attach && !keep) running.add(page);
	return page;
};

/** No interface at all: the picture only. */
const HUD_OFF = `
	body > :not(canvas):not(.ground):not([data-fade]):not([data-closing]) { visibility: hidden !important; opacity: 0 !important; transition: none !important; }
	* { cursor: none !important; }
`;
/** The interface as a player has it, without the touch stick (the footage is a keyboard's). */
const HUD_ON = `[data-stick] { visibility: hidden !important; opacity: 0 !important; transition: none !important; } * { cursor: none !important; }`;

/** Smoothstep, for camera moves that start and stop gently. */
export const ease = (t) => {
	const x = Math.min(1, Math.max(0, t));
	return x * x * (3 - 2 * x);
};
