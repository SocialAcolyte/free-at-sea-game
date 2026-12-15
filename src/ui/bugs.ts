/**
 * Bug hunting in ordinary play. Type `.bug` while playing (or open the game with `?bug`) and a small bar comes up at
 * the left edge. Shift+B (or F8, or the bar's button) catches a bug without stopping play:
 *
 * - the screen as it is, a burst of the next eight frames (for what goes wrong between frames: jitter, flicker,
 *   popping), and the same moment from each of the other views, eyes, above and below, the view put back after;
 * - the last eight seconds of the frames as a trace: how long each took, where the eye was and which way it looked,
 *   the keys held and the pointer's moves (what a picture cannot show), with the eye's shake worked out from it;
 * - the game's own report of itself and the console's last errors.
 *
 * A strip comes up at the foot of the screen while the pictures are taken: Tab steps through the kinds of bug, and
 * Shift+Tab opens the whole form, where more than one kind can be ticked, each with its own prompts, the picture can
 * be marked with a pen, and how bad it is set. Esc puts the strip away (the bug is kept, unsorted if it was not
 * sorted). The bar also keeps a watch of its own: errors the page throws or logs, frames that stop the game for a
 * quarter of a second or more, and a view gone to NaN are each caught once, and counted after that.
 *
 * Reports are kept in the browser (IndexedDB) and listed by kind and how bad, worst first; each opens to its
 * pictures (the burst plays as a flip-book), its answers, the trace drawn out, and everything kept with it. The
 * list exports a `.bug` file (bugkit.ts), which reads back in elsewhere. Under the dev server each report is also
 * written into the checkout, under `bugs/` (vite.config.ts), with an index of them all.
 *
 * (Cmd+Tab is the system's, for changing apps: a page never sees it.)
 */
import { app, body, canvas, esc } from "./app";
import { BUG_FORMAT, bugFile, bugId, type BugContext, bugText, CATEGORIES, categoryOf, type CategoryId, type ExtraShot, frameStats, HITCH_MS, type Kept, ordered, overlapping, PROMPTS, readBugFile, type Sample, SEVERITIES, type SeverityId, shake, tally, titleOf, type UiDigest, type UiItem } from "./bugkit";
import { BUILD } from "./report";
import "./bugs.css";

const STORE = "free-at-sea.bugs";
const DEV = import.meta.env.DEV;
/** Frames in a burst; ms of trace kept; how long a view is given to settle before its picture. */
const BURST = 8;
const TRACE_MS = 8000;
const SETTLE_MS = 800;
const VIEWS = ["eyes", "above", "below"] as const;
const VIEW_LABEL = { eyes: "From the eyes", above: "From above", below: "From below" } as const;
/** The kinds Tab steps through: unsorted first, then each in turn. */
const CYCLE: CategoryId[] = ["unsorted", ...CATEGORIES.map((one) => one.id)];

// ── Keeping them: IndexedDB, one store of reports with their pictures ───────────────────────────────────────────────
let db: Promise<IDBDatabase> | null = null;
const database = () =>
	(db ??= new Promise((done, fail) => {
		const asked = indexedDB.open("free-at-sea-bugs", 1);
		asked.onupgradeneeded = () => asked.result.createObjectStore("bugs", { keyPath: "id" });
		asked.onsuccess = () => done(asked.result);
		asked.onerror = () => fail(asked.error);
	}));
const inStore = async <T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) => {
	const base = await database();
	return new Promise<T>((done, fail) => {
		const asked = work(base.transaction("bugs", mode).objectStore("bugs"));
		asked.onsuccess = () => done(asked.result);
		asked.onerror = () => fail(asked.error);
	});
};
/** What was kept, brought up to date: a report from before the burst and the views had none of them. */
const keptAll = async () =>
	(await inStore<Kept[]>("readonly", (store) => store.getAll() as IDBRequest<Kept[]>)).map((bug) => ({ ...bug, categories: bug.categories ?? [bug.category], answers: bug.answers ?? {}, extras: bug.extras ?? [], shots: bug.shots ?? [], trace: bug.trace ?? [] }));
const keep = (bug: Kept) => inStore("readwrite", (store) => store.put(bug));
const forget = (id: string) => inStore("readwrite", (store) => store.delete(id));

const dataUrl = (blob: Blob | null) =>
	new Promise<string | null>((done) => {
		if (!blob) return done(null);
		const reader = new FileReader();
		reader.onload = () => done(typeof reader.result === "string" ? reader.result : null);
		reader.onerror = () => done(null);
		reader.readAsDataURL(blob);
	});
const blobOf = async (url: string | null) => (url ? await (await fetch(url)).blob() : null);
/** A picture made smaller, as a JPEG: the views beside the main picture need not be full size. */
const smaller = async (blob: Blob | null, wide = 1280) => {
	if (!blob) return null;
	try {
		const bitmap = await createImageBitmap(blob);
		const scale = Math.min(1, wide / bitmap.width);
		const out = document.createElement("canvas");
		[out.width, out.height] = [Math.round(bitmap.width * scale), Math.round(bitmap.height * scale)];
		out.getContext("2d")!.drawImage(bitmap, 0, 0, out.width, out.height);
		bitmap.close();
		return await new Promise<Blob | null>((done) => out.toBlob(done, "image/jpeg", 0.82));
	} catch {
		return blob;
	}
};

/** Under the dev server, each report is written into the checkout too (vite.config.ts), for whoever fixes them. */
const toDisk = async (bug: Kept | null, gone?: string) => {
	if (!DEV) return;
	try {
		if (gone) await fetch(`/__bugs?id=${encodeURIComponent(gone)}`, { method: "DELETE" });
		if (bug) await fetch("/__bugs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...bug, shot: await dataUrl(bug.shot), shots: await Promise.all(bug.shots.map(dataUrl)) }) });
	} catch {}
};

// ── The watch: the console, the frames, the eye, the keys ──────────────────────────────────────────────────────────
const said: string[] = [];
const textOf = (part: unknown) => {
	if (part instanceof Error) return `${part.message}\n${part.stack ?? ""}`;
	if (typeof part === "string") return part;
	try {
		return JSON.stringify(part);
	} catch {
		return String(part);
	}
};
const hear = (level: string, parts: unknown[]) => {
	const line = parts.map(textOf).join(" ");
	said.push(`${new Date().toISOString().slice(11, 19)} ${level} ${line.slice(0, 600)}`);
	if (said.length > 40) said.shift();
	return line;
};
const dts: number[] = [];
const trace: Sample[] = [];
const held = new Set<string>();
const moved = { x: 0, y: 0 };
let lastFrame = 0;
let playSince = 0;

// ── What was going on ──────────────────────────────────────────────────────────────────────────────────────────────
const num = (v: unknown, places = 1) => (typeof v === "number" && Number.isFinite(v) ? v.toFixed(places) : "?");
type Debug = Record<string, Record<string, unknown> | null | undefined> & { clock?: number };
const whereOf = (d: Debug | null) => {
	if (!d) return body.dataset.screen === "play" ? "in play, the game not answering" : `the ${body.dataset.screen ?? "start"} screen`;
	const sea = String(d.biome?.label ?? d.biome?.id ?? "?");
	const boat = d.boat as { vessel?: string; speed?: number; depth?: number } | null | undefined;
	const swimmer = d.swimmer as { wet?: boolean; depth?: number; ashore?: boolean } | undefined;
	const how = boat ? `at the helm of the ${boat.vessel ?? "boat"} at ${num(boat.speed)} u/s${boat.depth ? `, ${num(boat.depth)} down` : ""}` : swimmer?.wet ? `swimming, ${num(swimmer.depth)} down` : swimmer?.ashore ? "ashore" : "on the decks";
	const world = d.drift?.world as { x?: number; z?: number } | undefined;
	const cam = d.camera as { x?: number; y?: number; z?: number; above?: boolean } | undefined;
	const view = app.view?.now() ?? (cam?.above ? "above" : "eyes");
	return [sea, how, world ? `world ${num(world.x, 0)}, ${num(world.z, 0)}` : "", cam ? `eye ${num(cam.x)}, ${num(cam.y)}, ${num(cam.z)} (${view})` : "", `weather ${String(d.weather?.kind ?? "?")}`, `clock ${num(d.clock, 0)} s`].filter(Boolean).join(" · ");
};
const contextNow = (): BugContext => {
	let d: Debug | null = null;
	try {
		d = (app.game?.debug() as Debug | undefined) ?? null;
	} catch {}
	let report = "";
	try {
		report = app.report?.() ?? "";
	} catch (error) {
		report = `report failed: ${String(error)}`;
	}
	return {
		build: BUILD,
		url: location.href,
		userAgent: navigator.userAgent,
		viewport: { width: innerWidth, height: innerHeight, ratio: devicePixelRatio },
		input: document.documentElement.dataset.input ?? "keys",
		screen: body.dataset.screen ?? "",
		clock: typeof d?.clock === "number" ? d.clock : null,
		where: whereOf(d),
		frames: frameStats(dts.slice(-300)),
		console: [...said],
		report,
		ui: uiDigest(),
		capture: lastCapture,
	};
};

// ── The bar, the strip, the form and the list ──────────────────────────────────────────────────────────────────────
const el = (html: string) => {
	const made = document.createElement("div");
	made.innerHTML = html.trim();
	return made.firstElementChild as HTMLElement;
};
const bar = el(`<aside class="bug-bar" data-bug-bar hidden>
	<button type="button" data-bug-catch title="Catch a bug: Shift+B or F8"><b>●</b><span>Bug</span><kbd>⇧B</kbd></button>
	<button type="button" data-bug-screen title="Capture the tab itself: exact to the pixel, and every frame of a burst with the menus too (the browser asks once)"><b>▣</b><span data-bug-screen-says>Screen</span></button>
	<button type="button" data-bug-list title="The bugs caught"><b>☰</b><span data-bug-count>0</span></button>
	<button type="button" data-bug-auto title="Caught by the watch, not yet looked at" hidden><b>!</b><span data-bug-auto-count>0</span></button>
	<span class="bug-fps" data-bug-fps title="Frames a second, and the worst frame of the last few seconds">–</span>
	<button type="button" data-bug-off title="Put the bug bar away (type .bug to bring it back)">✕</button>
</aside>`);
const strip = el(`<aside class="bug-strip" data-bug-strip hidden></aside>`);
const toast = el(`<div class="bug-toast" hidden></div>`);
const form = el(`<section class="bug-sheet bug-form" data-bug-form role="dialog" aria-label="Report a bug" hidden></section>`);
const list = el(`<section class="bug-sheet bug-list" data-bug-list-sheet role="dialog" aria-label="Bugs caught" hidden></section>`);
const picker = el(`<input type="file" accept=".bug,application/json" hidden />`) as HTMLInputElement;
for (const part of [bar, strip, toast, form, list, picker]) body.append(part);
// What is typed into the form and the list is theirs: not the game's keys.
for (const part of [form, list]) for (const kind of ["keydown", "keyup"] as const) part.addEventListener(kind, (event) => event.stopPropagation());

let on = false;
let bugs: Kept[] = [];
const urls = new Map<Blob, string>();
const urlOf = (blob: Blob | null | undefined) => {
	if (!blob) return "";
	let url = urls.get(blob);
	if (!url) urls.set(blob, (url = URL.createObjectURL(blob)));
	return url;
};
const say = (text: string) => {
	toast.textContent = text;
	toast.hidden = false;
	window.clearTimeout(Number(toast.dataset.timer));
	toast.dataset.timer = String(window.setTimeout(() => (toast.hidden = true), 2200));
};
const counts = () => {
	bar.querySelector("[data-bug-count]")!.textContent = String(bugs.length);
	const unseen = bugs.filter((bug) => bug.source === "auto" && !bug.seen).length;
	(bar.querySelector("[data-bug-auto]") as HTMLElement).hidden = unseen === 0;
	bar.querySelector("[data-bug-auto-count]")!.textContent = String(unseen);
};
const save = async (bug: Kept) => {
	bug.changed = Date.now();
	const at = bugs.findIndex((one) => one.id === bug.id);
	if (at >= 0) bugs[at] = bug;
	else bugs.push(bug);
	counts();
	try {
		await keep(bug);
	} catch (error) {
		say(`Not kept: ${String(error)}`);
	}
	void toDisk(bug);
};

/** The game stands still while a sheet of ours is up, and gives the mouse back; and goes on as it was after. */
let wasPaused: boolean | null = null;
const hold = (up: boolean) => {
	if (up && wasPaused === null) {
		wasPaused = app.paused;
		app.paused = true;
		app.dropMouse();
	} else if (!up && wasPaused !== null && form.hidden && list.hidden) {
		app.paused = wasPaused;
		wasPaused = null;
		app.redraw();
	}
};

// ── The whole tab, as the player sees it: the view, and every word and button of the page's over it ─────────────────
let screen: { stream: MediaStream; video: HTMLVideoElement } | null = null;
const screenLive = () => Boolean(screen?.stream.getVideoTracks().some((track) => track.readyState === "live"));
const drawBar = () => {
	const live = screenLive();
	const button = bar.querySelector<HTMLElement>("[data-bug-screen]")!;
	button.toggleAttribute("data-live", live);
	bar.querySelector("[data-bug-screen-says]")!.textContent = live ? "Screen ✓" : "Screen";
	button.title = live ? "Catches show the whole tab as the player sees it. Click to stop." : "Capture the tab itself: exact to the pixel, and every frame of a burst with the menus too (the browser asks once)";
};
const shareScreen = async () => {
	if (screenLive()) return true;
	if (!navigator.mediaDevices?.getDisplayMedia) {
		say("This browser cannot capture its own tab: catches draw the page over the 3D view instead");
		return false;
	}
	try {
		const ask = { video: { frameRate: 60, displaySurface: "browser" }, audio: false, preferCurrentTab: true, selfBrowserSurface: "include" };
		const stream = await navigator.mediaDevices.getDisplayMedia(ask as unknown as DisplayMediaStreamOptions);
		const video = document.createElement("video");
		video.muted = true;
		video.playsInline = true;
		video.srcObject = stream;
		await video.play();
		stream.getVideoTracks()[0]?.addEventListener("ended", () => {
			screen = null;
			drawBar();
		});
		screen = { stream, video };
		drawBar();
		say("Tab capture on: every picture and burst frame is the tab itself");
		return true;
	} catch {
		say("Not shared: catches draw the page over the 3D view instead");
		return false;
	}
};
const stopScreen = () => {
	for (const track of screen?.stream.getTracks() ?? []) track.stop();
	screen = null;
	drawBar();
};
/** Our own bar, strip and notes are put out of sight while a picture is taken: the picture is the player's screen. */
const ours = (hidden: boolean) => body.toggleAttribute("data-bug-grabbing", hidden);
const frames = (n: number) =>
	new Promise<void>((done) => {
		let left = n;
		const step = () => (--left <= 0 ? done() : requestAnimationFrame(step));
		requestAnimationFrame(step);
	});
type Framed = HTMLVideoElement & { requestVideoFrameCallback?: (done: () => void) => number };
const nextVideoFrame = (video: Framed) => new Promise<void>((done) => (video.requestVideoFrameCallback ? video.requestVideoFrameCallback(() => done()) : requestAnimationFrame(() => done())));
const stillOf = (video: HTMLVideoElement, type = "image/png", quality?: number) => {
	const out = document.createElement("canvas");
	[out.width, out.height] = [video.videoWidth, video.videoHeight];
	out.getContext("2d")!.drawImage(video, 0, 0);
	return new Promise<Blob | null>((done) => out.toBlob(done, type, quality));
};
/** The tab as shown: our own things hidden, a frame or two for the screen to show it, then the next frame captured. */
const grabScreen = async (video: HTMLVideoElement) => {
	ours(true);
	try {
		await frames(2);
		await nextVideoFrame(video);
		await nextVideoFrame(video);
		return await stillOf(video);
	} finally {
		ours(false);
	}
};
/** `n` frames of the tab as shown, one after another. */
const screenBurst = async (video: HTMLVideoElement, n: number) => {
	ours(true);
	const shots: Promise<Blob | null>[] = [];
	try {
		await frames(2);
		for (let k = 0; k < n; k++) {
			await nextVideoFrame(video);
			shots.push(stillOf(video, "image/jpeg", 0.85));
		}
	} finally {
		ours(false);
	}
	return Promise.all(shots);
};
// ── The page over the view, without asking: every menu, readout and card copied as it stands, drawn over the 3D frame ──
const attrsOf = (node: Element) => [...node.attributes].map((one) => ` ${one.name}="${one.value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}"`).join("");
/** What fades and slides move: copied as computed, so the picture shows each thing where it is now. */
const FROZEN = ["position", "z-index", "margin", "opacity", "visibility", "display", "transform", "translate", "scale", "rotate", "filter", "clip-path", "color", "background-color", "inset"];
const pageCss = () =>
	[...document.styleSheets]
		.map((sheet) => {
			try {
				return [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
			} catch {
				return "";
			}
		})
		.join("\n");
/** The page as it is this moment, our own things and the 3D view left out: copied now, drawn later. */
const pageCopy = () => {
	const copy = body.cloneNode(true) as HTMLElement;
	const from = [body, ...body.querySelectorAll("*")];
	const to = [copy, ...copy.querySelectorAll("*")];
	for (let n = from.length - 1; n > 0; n--) {
		const [was, now] = [from[n]!, to[n]!];
		if (mine(was) || was instanceof HTMLScriptElement || was instanceof HTMLStyleElement || was instanceof HTMLLinkElement) {
			now.remove();
			continue;
		}
		// The 3D view keeps its place in the stack, the frame put in it later; any other canvas (a chart, a part's
		// picture) goes as the picture it shows now.
		if (was === canvas) now.setAttribute("data-bug-view", "");
		else if (was instanceof HTMLCanvasElement) {
			try {
				const picture = document.createElement("img");
				for (const one of was.attributes) picture.setAttribute(one.name, one.value);
				picture.src = was.toDataURL();
				const box = was.getBoundingClientRect();
				picture.style.width = `${box.width}px`;
				picture.style.height = `${box.height}px`;
				now.replaceWith(picture);
			} catch {}
			continue;
		}
		// Its look as it stands this moment: a copy would start its fades and slides over again.
		if (now instanceof HTMLElement || now instanceof SVGElement) {
			const look = getComputedStyle(was);
			for (const name of FROZEN) now.style.setProperty(name, look.getPropertyValue(name), "important");
		}
		// What has been typed or picked, which a copy does not carry.
		if (was instanceof HTMLInputElement) {
			now.setAttribute("value", was.value);
			now.toggleAttribute("checked", was.checked);
		} else if (was instanceof HTMLTextAreaElement) now.textContent = was.value;
		else if (was instanceof HTMLOptionElement) now.toggleAttribute("selected", was.selected);
		// A list scrolled along: its insides moved up as the player sees them.
		if (was instanceof HTMLElement && (was.scrollTop || was.scrollLeft) && now instanceof HTMLElement) {
			const inner = document.createElement("div");
			inner.style.cssText = `transform: translate(${-was.scrollLeft}px, ${-was.scrollTop}px)`;
			inner.append(...now.childNodes);
			now.append(inner);
		}
	}
	return { copy, css: pageCss(), root: attrsOf(document.documentElement), width: innerWidth, height: innerHeight };
};
const pageImage = async ({ copy, css, root, width, height }: ReturnType<typeof pageCopy>, view: Blob | null) => {
	// The frame where the 3D view stood, under and over whatever the page has under and over it.
	const spot = copy.querySelector("[data-bug-view]");
	if (spot) {
		const frame = document.createElement("img");
		for (const one of spot.attributes) frame.setAttribute(one.name, one.value);
		const box = canvas.getBoundingClientRect();
		frame.style.setProperty("width", `${box.width}px`, "important");
		frame.style.setProperty("height", `${box.height}px`, "important");
		frame.src = (await dataUrl(view)) ?? "";
		spot.replaceWith(frame);
	}
	const page = new XMLSerializer().serializeToString(copy);
	const style = `${css}\nbody { margin: 0; } *, *::before, *::after { animation: none !important; transition: none !important; }`.replace(/]]>/g, "]]]]><![CDATA[>");
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject x="0" y="0" width="${width}" height="${height}"><html xmlns="http://www.w3.org/1999/xhtml"${root}><head><style><![CDATA[${style}]]></style></head>${page}</html></foreignObject></svg>`;
	const image = new Image();
	image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
	await image.decode();
	return image;
};
/** The page as it stood, the 3D frame in its place, at the screen's own pixels. */
const overView = async (view: Blob | null, page: ReturnType<typeof pageCopy>) => {
	const out = document.createElement("canvas");
	[out.width, out.height] = [Math.round(page.width * devicePixelRatio), Math.round(page.height * devicePixelRatio)];
	out.getContext("2d")!.drawImage(await pageImage(page, view), 0, 0, out.width, out.height);
	return new Promise<Blob | null>((done) => out.toBlob(done, "image/png"));
};
/** How the last picture was taken: the tab itself, the view with the page drawn over it, or the view alone. */
let lastCapture: "screen" | "page" | "view" = "view";
const grab = async () => {
	bar.toggleAttribute("data-caught", true);
	window.setTimeout(() => bar.removeAttribute("data-caught"), 400);
	try {
		if (screen && screenLive()) {
			lastCapture = "screen";
			return await grabScreen(screen.video);
		}
		const view = (await app.grab?.()) ?? (await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png")));
		// The page copied in the same moment as the frame, then drawn over it at leisure.
		const page = pageCopy();
		try {
			const both = await overView(view, page);
			if (both) {
				lastCapture = "page";
				return both;
			}
		} catch (error) {
			said.push(`[bug hunt] the page could not be drawn over the view: ${String(error)}`);
		}
		lastCapture = "view";
		return view;
	} catch {
		return null;
	}
};

// ── The page's words over the view: what they say, where, and what looks wrong with them ──────────────────────────
let pointerAt = { x: -1, y: -1 };
const nameOf = (node: Element | null) => {
	if (!node) return "";
	const data = [...node.attributes].filter((one) => one.name.startsWith("data-")).map((one) => `[${one.name}]`);
	return [node.tagName.toLowerCase(), ...[...node.classList].slice(0, 2).map((one) => `.${one}`), ...data.slice(0, 3)].join("");
};
const mine = (node: Element) => Boolean(node.closest(".bug-bar, .bug-strip, .bug-toast, .bug-sheet"));
type Seeable = HTMLElement & { checkVisibility?: (options: Record<string, boolean>) => boolean };
const uiDigest = (): UiDigest => {
	const items: UiItem[] = [];
	const issues: string[] = [];
	const walker = document.createTreeWalker(body, NodeFilter.SHOW_ELEMENT);
	for (let node = walker.nextNode() as Element | null; node && items.length < 250; node = walker.nextNode() as Element | null) {
		if (!(node instanceof HTMLElement) || node === canvas || mine(node) || node instanceof HTMLScriptElement || node instanceof HTMLStyleElement) continue;
		const own = [...node.childNodes]
			.filter((child) => child.nodeType === Node.TEXT_NODE)
			.map((child) => child.textContent ?? "")
			.join(" ")
			.replace(/\s+/g, " ")
			.trim();
		const control = node.matches("button, input, select, textarea, a, [role=button]");
		if (!own && !control) continue;
		const box = node.getBoundingClientRect();
		if (box.width < 1 || box.height < 1 || box.right < 0 || box.bottom < 0 || box.left > innerWidth || box.top > innerHeight) continue;
		if ((node as Seeable).checkVisibility && !(node as Seeable).checkVisibility!({ checkOpacity: true, checkVisibilityCSS: true })) continue;
		const text = (own || node.getAttribute("aria-label") || node.title || "").slice(0, 120);
		const item = { what: nameOf(node), text, x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) };
		items.push(item);
		const style = getComputedStyle(node);
		const clips = (over: string) => over !== "visible";
		if (own && node.clientWidth > 0 && ((node.scrollWidth > node.clientWidth + 1 && clips(style.overflowX)) || (node.scrollHeight > node.clientHeight + 1 && clips(style.overflowY)))) issues.push(`Cut off: "${text.slice(0, 60)}" (${item.what})`);
		if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) issues.push(`Off the edge of the screen: "${text.slice(0, 60)}" (${item.what})`);
	}
	for (const [a, b] of overlapping(items).slice(0, 12)) issues.push(`Words over words: "${a.text.slice(0, 40)}" (${a.what}) and "${b.text.slice(0, 40)}" (${b.what})`);
	const under = pointerAt.x >= 0 ? document.elementFromPoint(pointerAt.x, pointerAt.y) : null;
	const focus = document.activeElement && document.activeElement !== body ? document.activeElement : null;
	return { items, issues, pointer: under ? `${nameOf(under)}${under.textContent?.trim() ? ` "${under.textContent.trim().replace(/\s+/g, " ").slice(0, 60)}"` : ""}` : "", focus: nameOf(focus) };
};
const fresh = (fields: Partial<Kept>, shot: Blob | null): Kept => ({
	id: bugId(),
	at: Date.now(),
	changed: Date.now(),
	title: "",
	category: "unsorted",
	categories: ["unsorted"],
	answers: {},
	severity: "minor",
	notes: "",
	extras: [],
	trace: trace.slice(),
	source: "player",
	count: 1,
	seen: false,
	context: contextNow(),
	shot,
	shots: [],
	...fields,
});
/** Files it under `kind` first, keeping any other kinds ticked (or `only` that one); a title not typed follows the kind. */
const sortedAs = (bug: Kept, kind: CategoryId, only = false) => {
	bug.categories = only ? [kind] : [kind, ...bug.categories.filter((one) => one !== kind && one !== "unsorted")];
	bug.category = bug.categories[0] ?? "unsorted";
	if (!bug.title || bug.title.startsWith("Caught at") || CYCLE.some((one) => bug.title.startsWith(`${categoryOf(one).label} at `))) bug.title = `${categoryOf(bug.category).label} at ${bug.context.where.split(" · ")[0] ?? "?"}`;
};

// The strip: the bug just caught, its pictures coming in, and Tab through the kinds.
let current: Kept | null = null;
let capturing: Promise<void> | null = null;
let stripStatus = "";
let stripTimer = 0;
const drawStrip = () => {
	if (!current) {
		strip.hidden = true;
		return;
	}
	const bug = current;
	strip.innerHTML = `${bug.shot ? `<img src="${urlOf(bug.shot)}" alt="" title="Open the whole form" />` : ""}
		<div class="bug-strip-kinds">${CYCLE.map((kind) => `<span data-kind="${kind}" ${kind === bug.category ? "data-on" : ""}>${esc(categoryOf(kind).label)}</span>`).join("")}</div>
		<p><b>${esc(stripStatus || `Caught · ${bug.shots.length + 1} pictures · ${bug.trace.length} frames of trace`)}</b></p><p class="bug-strip-keys"><kbd>Tab</kbd> kind<br /><kbd>⇧Tab</kbd> details<br /><kbd>V</kbd> other views<br /><kbd>Esc</kbd> done</p>`;
	strip.hidden = false;
	strip.querySelectorAll<HTMLElement>("[data-kind]").forEach((chip) =>
		chip.addEventListener("click", () => {
			sortedAs(bug, chip.dataset.kind as CategoryId, true);
			void save(bug);
			drawStrip();
			linger();
		}),
	);
	strip.querySelector("img")?.addEventListener("click", () => openForm(bug, true));
};
/** The strip goes once the pictures are in and nothing has been pressed for a while. */
const linger = () => {
	window.clearTimeout(stripTimer);
	stripTimer = window.setTimeout(() => {
		if (capturing) return linger();
		current = null;
		drawStrip();
	}, 7000);
};

/** Waits `ms` of the page's own time, the game going on. */
const wait = (ms: number) => new Promise((done) => window.setTimeout(done, ms));
const catchBug = async () => {
	if (!on || !form.hidden || !list.hidden || capturing) return;
	// The picture first, before anything of ours is shown; then what was going on, the page's words, and the trace.
	const shot = await grab();
	const bug = fresh({}, shot);
	sortedAs(bug, "unsorted");
	current = bug;
	stripStatus = `Taking ${BURST} frames…`;
	drawStrip();
	linger();
	await save(bug);
	capturing = (async () => {
		// The frames that follow, one a frame: jitter and flicker show from one to the next.
		// From the tab itself when it is shared; otherwise the 3D view's own frames (the page would not keep up).
		const whole = Boolean(screen && screenLive());
		const burst = whole ? await screenBurst(screen!.video, BURST) : ((await app.burst?.(BURST)) ?? []);
		burst.forEach((frame, n) => {
			bug.extras.push({ label: `${whole ? "Frame" : "3D frame"} ${n + 1} of ${burst.length}`, kind: "burst" });
			bug.shots.push(frame);
		});
		await save(bug);
	})();
	await capturing;
	capturing = null;
	stripStatus = "";
	if (current === bug && form.hidden) drawStrip();
	if (!form.hidden && form.dataset.id === bug.id) drawExtras(bug);
};
/** Asked for (V on the strip): the same place from each other view, each given a moment to settle, then the view put back. */
const takeViews = async (bug: Kept) => {
	const was = app.view?.now();
	if (capturing || !app.view || !was || body.dataset.screen !== "play") return;
	capturing = (async () => {
		for (const view of VIEWS.filter((one) => one !== was)) {
			if (!form.hidden || current !== bug) break;
			stripStatus = `${VIEW_LABEL[view]}…`;
			drawStrip();
			if (!app.view!.set(view)) continue;
			await wait(SETTLE_MS);
			bug.extras.push({ label: VIEW_LABEL[view], kind: "view" });
			bug.shots.push(await smaller(await grab()));
		}
		app.view!.set(was);
		await save(bug);
	})();
	await capturing;
	capturing = null;
	stripStatus = "";
	if (current === bug) drawStrip();
	linger();
};

// The form: the picture with a pen, every kind it is, the prompts of each, how bad, a title and notes.
const chips = <T extends string>(name: string, items: readonly { id: T; label: string; hint: string }[], chosen: readonly string[], keys = false, role = "radio") =>
	`<div class="bug-chips" role="${role === "radio" ? "radiogroup" : "group"}" data-bug-${name}>${items.map((item, n) => `<button type="button" role="${role}" data-id="${item.id}" aria-checked="${chosen.includes(item.id)}" title="${esc(item.hint)}">${keys ? `<kbd>${(n + 1) % 10}</kbd>` : ""}${esc(item.label)}</button>`).join("")}</div>`;
const gallery = (bug: Kept) =>
	bug.shots.length
		? `<div class="bug-gallery">${bug.extras.map((extra, n) => (bug.shots[n] ? `<a href="${urlOf(bug.shots[n])}" target="_blank" rel="noopener" title="${esc(extra.label)}"><img src="${urlOf(bug.shots[n])}" alt="${esc(extra.label)}" /><span>${esc(extra.label)}</span></a>` : "")).join("")}</div>`
		: capturing && current === bug
			? `<p class="bug-frames">Taking the burst and the other views…</p>`
			: "";
const drawExtras = (bug: Kept) => {
	const place = form.querySelector("[data-bug-extras]");
	if (place) place.innerHTML = gallery(bug);
};
const promptsOf = (bug: Kept) =>
	bug.categories
		.map(
			(kind) => `<fieldset class="bug-prompts" data-prompts="${kind}"><legend><span class="bug-tag" data-kind="${kind}">${esc(categoryOf(kind).label)}</span></legend>
				${(PROMPTS[kind] ?? []).map((ask, n) => `<label>${esc(ask)}<textarea rows="2" data-answer="${kind}:${n}">${esc(bug.answers[`${kind}:${n}`] ?? "")}</textarea></label>`).join("")}</fieldset>`,
		)
		.join("");
const openForm = (bug: Kept, isNew: boolean) => {
	// The views are being taken: the game must go on for them, so it stands still only once they are in.
	if (capturing) void capturing.then(() => !form.hidden && hold(true));
	else hold(true);
	window.clearTimeout(stripTimer);
	strip.hidden = true;
	const kinds = [...CATEGORIES];
	form.dataset.id = bug.id;
	form.innerHTML = `
		<header><h2>${isNew ? "Report a bug" : "Edit the report"}</h2><span class="bug-where">${esc(bug.context.where)}</span></header>
		<div class="bug-body">
			<div class="bug-left">
				<figure class="bug-shot">${bug.shot ? `<canvas data-bug-pen title="Draw on the picture to mark the bug"></canvas><figcaption><button type="button" data-bug-unmark>Clear marks</button> Draw on it to mark what is wrong</figcaption>` : `<p class="bug-noshot">No picture could be taken.</p>`}</figure>
				<div data-bug-extras>${gallery(bug)}</div>
			</div>
			<div class="bug-fields">
				<label class="bug-label">What kind <small>(tick each that fits, keys 1–9 and 0; the first is what it is filed under)</small></label>
				${chips("kind", kinds, bug.categories, true, "checkbox")}
				<label class="bug-label">How bad</label>
				${chips("severity", SEVERITIES, [bug.severity])}
				<label class="bug-label" for="bug-title">In a few words</label>
				<input id="bug-title" data-bug-title maxlength="140" placeholder="${esc(categoryOf(bug.category).hint)}" value="${esc(bug.title)}" />
				<div data-bug-prompts>${promptsOf(bug)}</div>
				<label class="bug-label" for="bug-notes">Anything else</label>
				<textarea id="bug-notes" data-bug-notes rows="3" placeholder="What you did just before, whether it happens again…">${esc(bug.notes)}</textarea>
				<p class="bug-frames">${bug.context.frames.fps} fps · worst frame ${bug.context.frames.worst} ms · the eye's shake ${shake(bug.trace).median} (worst ${shake(bug.trace).worst}) · ${bug.trace.length} frames of trace · ${bug.context.console.length} console lines</p>
			</div>
		</div>
		<footer>
			<button type="button" data-bug-cancel>Cancel <kbd>Esc</kbd></button>
			<button type="button" class="bug-go" data-bug-save>Save <kbd>${navigator.platform.includes("Mac") ? "⌘" : "Ctrl"}↵</kbd></button>
		</footer>`;
	form.hidden = false;
	body.toggleAttribute("data-bug-sheet", true);
	// The answers typed so far, kept as they are typed: ticking another kind redraws the prompts.
	const keepAnswers = () => form.querySelectorAll<HTMLTextAreaElement>("[data-answer]").forEach((box) => (bug.answers[box.dataset.answer!] = box.value));
	// The pen: the picture drawn into a canvas, marks drawn over it in red.
	const pen = form.querySelector<HTMLCanvasElement>("[data-bug-pen]");
	let marked = false;
	let original: HTMLImageElement | null = null;
	if (pen && bug.shot) {
		const image = new Image();
		original = image;
		image.onload = () => {
			pen.width = image.naturalWidth;
			pen.height = image.naturalHeight;
			pen.getContext("2d")!.drawImage(image, 0, 0);
		};
		image.src = urlOf(bug.shot);
		let last: { x: number; y: number } | null = null;
		const at = (event: PointerEvent) => {
			const box = pen.getBoundingClientRect();
			return { x: ((event.clientX - box.left) / box.width) * pen.width, y: ((event.clientY - box.top) / box.height) * pen.height };
		};
		pen.addEventListener("pointerdown", (event) => {
			pen.setPointerCapture(event.pointerId);
			last = at(event);
		});
		pen.addEventListener("pointermove", (event) => {
			if (!last) return;
			const to = at(event);
			const draw = pen.getContext("2d")!;
			draw.strokeStyle = "#ff2d55";
			draw.lineWidth = Math.max(4, pen.width / 220);
			draw.lineCap = "round";
			draw.beginPath();
			draw.moveTo(last.x, last.y);
			draw.lineTo(to.x, to.y);
			draw.stroke();
			last = to;
			marked = true;
		});
		const up = () => (last = null);
		pen.addEventListener("pointerup", up);
		pen.addEventListener("pointercancel", up);
		form.querySelector("[data-bug-unmark]")?.addEventListener("click", () => {
			if (original?.complete) pen.getContext("2d")!.drawImage(original, 0, 0);
			marked = false;
		});
	}
	const pickSeverity = (id: SeverityId) => {
		bug.severity = id;
		for (const chip of form.querySelectorAll<HTMLElement>("[data-bug-severity] [data-id]")) chip.setAttribute("aria-checked", String(chip.dataset.id === id));
	};
	const toggleKind = (id: CategoryId) => {
		keepAnswers();
		const ticked: CategoryId[] = bug.categories.filter((one) => one !== "unsorted");
		const next = ticked.includes(id) ? ticked.filter((one) => one !== id) : [...ticked, id];
		bug.categories = next.length ? next : ["unsorted"];
		bug.category = bug.categories[0]!;
		for (const chip of form.querySelectorAll<HTMLElement>("[data-bug-kind] [data-id]")) chip.setAttribute("aria-checked", String(bug.categories.includes(chip.dataset.id as CategoryId)));
		form.querySelector<HTMLInputElement>("[data-bug-title]")!.placeholder = categoryOf(bug.category).hint;
		form.querySelector("[data-bug-prompts]")!.innerHTML = promptsOf(bug);
		// An error is worth more than a rough edge, unless said otherwise.
		if (id === "error" && bug.categories.includes("error") && bug.severity === "minor") pickSeverity("major");
	};
	form.querySelectorAll<HTMLElement>("[data-bug-kind] [data-id]").forEach((chip) => chip.addEventListener("click", () => toggleKind(chip.dataset.id as CategoryId)));
	form.querySelectorAll<HTMLElement>("[data-bug-severity] [data-id]").forEach((chip) => chip.addEventListener("click", () => pickSeverity(chip.dataset.id as SeverityId)));
	const close = () => {
		form.hidden = true;
		form.innerHTML = "";
		form.dataset.id = "";
		body.toggleAttribute("data-bug-sheet", !list.hidden);
		if (current === bug) current = null;
		drawStrip();
		hold(false);
	};
	const done = async () => {
		keepAnswers();
		for (const key of Object.keys(bug.answers)) if (!bug.answers[key]?.trim() || !bug.categories.includes(key.split(":")[0] as CategoryId)) delete bug.answers[key];
		const typed = form.querySelector<HTMLInputElement>("[data-bug-title]")!.value.trim();
		if (typed) bug.title = typed;
		else sortedAs(bug, bug.category);
		bug.notes = form.querySelector<HTMLTextAreaElement>("[data-bug-notes]")!.value.trim();
		if (marked && pen) {
			const blob = await new Promise<Blob | null>((ok) => pen.toBlob(ok, "image/png"));
			if (blob) bug.shot = blob;
		}
		// What the views being taken still add is kept with it.
		if (capturing) await capturing;
		await save(bug);
		close();
		say(`Saved · ${bug.categories.map((one) => categoryOf(one).label).join(", ")} · ${bugs.length} caught`);
		if (!list.hidden) drawList();
	};
	form.querySelector("[data-bug-cancel]")!.addEventListener("click", close);
	form.querySelector("[data-bug-save]")!.addEventListener("click", () => void done());
	form.onkeydown = (event) => {
		const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
		if (event.key === "Escape") return close();
		if (event.key === "Enter" && (event.metaKey || event.ctrlKey || (!typing && !event.shiftKey))) {
			event.preventDefault();
			return void done();
		}
		if (!typing && /^[0-9]$/.test(event.key)) {
			const kind = kinds[(Number(event.key) + 9) % 10];
			if (kind) toggleKind(kind.id);
		}
	};
	window.setTimeout(() => form.querySelector<HTMLInputElement>("[data-bug-title]")?.focus(), 30);
};

/** The trace drawn out: each frame's time, and how hard the eye was jolted from one frame to the next. */
const traceChart = (samples: readonly Sample[]) => {
	if (samples.length < 3) return "";
	const [w, h] = [600, 70];
	const t0 = samples[0]!.t;
	const span = Math.max(1, samples.at(-1)!.t - t0);
	const jolts = samples.map((s, n) => {
		if (n < 2) return 0;
		const [a, b] = [samples[n - 2]!, samples[n - 1]!];
		const [d1, d2] = [Math.max(1, b.dt), Math.max(1, s.dt)];
		return Math.hypot((s.x - b.x) / d2 - (b.x - a.x) / d1, (s.y - b.y) / d2 - (b.y - a.y) / d1, (s.z - b.z) / d2 - (b.z - a.z) / d1) * 1000;
	});
	const line = (values: number[], top: number) => values.map((v, n) => `${(((samples[n]!.t - t0) / span) * w).toFixed(1)},${(h - (Math.min(v, top) / top) * (h - 4) - 2).toFixed(1)}`).join(" ");
	const most = Math.max(...samples.map((s) => s.dt), 50);
	const worstJolt = Math.max(...jolts, 1e-6);
	const sixty = (h - (16.7 / most) * (h - 4) - 2).toFixed(1);
	const keys = [...new Set(samples.flatMap((s) => (s.keys ? s.keys.split(" ") : [])))];
	return `<figure class="bug-trace"><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Frame times and the eye's jolts over the trace">
		<line x1="0" x2="${w}" y1="${sixty}" y2="${sixty}" class="bug-trace-60" />
		<polyline points="${line(jolts, worstJolt)}" class="bug-trace-jolt" />
		<polyline points="${line(
			samples.map((s) => s.dt),
			most,
		)}" class="bug-trace-dt" /></svg>
		<figcaption><i class="bug-key-dt"></i>frame time (top ${Math.round(most)} ms; the line is 60 fps) <i class="bug-key-jolt"></i>the eye's jolt · ${(span / 1000).toFixed(1)} s before the catch${keys.length ? ` · keys held: ${esc(keys.join(", "))}` : ""}</figcaption></figure>`;
};
/** The burst's frames, in order. */
const burstOf = (bug: Kept) => bug.extras.map((extra, n) => ({ extra, shot: bug.shots[n] })).filter((one) => one.extra.kind === "burst" && one.shot);
/** The burst as a flip-book: played over and over, or stepped by its slider. */
const flipbook = (bug: Kept) => {
	const frames = burstOf(bug);
	if (!frames.length) return "";
	return `<figure class="bug-flip" data-bug-flip><img src="${urlOf(frames[0]!.shot)}" alt="Frame 1 of the burst" /><figcaption><button type="button" data-flip-play>Play</button><input type="range" min="0" max="${frames.length - 1}" value="0" data-flip-at /><span data-flip-label>Frame 1 of ${frames.length}</span> · the ${frames.length} frames after the catch, one a frame</figcaption></figure>`;
};
const wireFlipbook = (bug: Kept) => {
	const book = list.querySelector<HTMLElement>("[data-bug-flip]");
	if (!book) return;
	const frames = burstOf(bug);
	const img = book.querySelector("img")!;
	const slider = book.querySelector<HTMLInputElement>("[data-flip-at]")!;
	const label = book.querySelector("[data-flip-label]")!;
	const show = (n: number) => {
		img.src = urlOf(frames[n]!.shot);
		slider.value = String(n);
		label.textContent = `Frame ${n + 1} of ${frames.length}`;
	};
	slider.addEventListener("input", () => show(Number(slider.value)));
	let timer = 0;
	const play = book.querySelector<HTMLButtonElement>("[data-flip-play]")!;
	play.addEventListener("click", () => {
		if (timer) {
			window.clearInterval(timer);
			timer = 0;
			play.textContent = "Play";
			return;
		}
		play.textContent = "Stop";
		timer = window.setInterval(() => {
			if (!book.isConnected) return window.clearInterval(timer);
			show((Number(slider.value) + 1) % frames.length);
		}, 160);
	});
};

// The list: by kind, worst first; each opens to its pictures and all that was kept with it.
let filter = "all";
let opened: string | null = null;
const download = (name: string, blob: Blob) => {
	const link = document.createElement("a");
	link.href = URL.createObjectURL(blob);
	link.download = name;
	link.click();
	window.setTimeout(() => URL.revokeObjectURL(link.href), 4000);
};
const exportAll = async () => {
	const file = bugFile(await Promise.all(bugs.map(async ({ shot, shots, ...bug }) => ({ ...bug, shot: await dataUrl(shot), shots: await Promise.all(shots.map(dataUrl)) }))), BUILD);
	download(`free-at-sea-${new Date().toISOString().slice(0, 10)}.bug`, new Blob([JSON.stringify(file)], { type: "application/json" }));
	say(`Exported ${bugs.length} as a .bug file`);
};
picker.addEventListener("change", async () => {
	const file = picker.files?.[0];
	picker.value = "";
	if (!file) return;
	try {
		const read = readBugFile(await file.text());
		let added = 0;
		for (const one of read.bugs) {
			if (bugs.some((bug) => bug.id === one.id)) continue;
			await save({ ...one, shot: await blobOf(one.shot), shots: await Promise.all(one.shots.map(blobOf)) });
			added++;
		}
		say(`Read ${added} new from ${file.name}`);
		drawList();
	} catch (error) {
		say(`Could not read it: ${error instanceof Error ? error.message : String(error)}`);
	}
});
const drawList = () => {
	const counted = tally(bugs.flatMap((bug) => bug.categories.map((category) => ({ ...bug, category }))));
	const worst = tally(bugs);
	const shown = ordered(bugs.filter((bug) => filter === "all" || (filter === "auto" ? bug.source === "auto" : bug.categories.includes(filter as CategoryId))));
	const open = opened ? bugs.find((bug) => bug.id === opened) : null;
	const filters = [{ id: "all", label: "All", n: bugs.length }, ...(worst.auto ? [{ id: "auto", label: "Caught by the watch", n: worst.auto }] : []), ...CYCLE.map(categoryOf).filter((kind) => counted[kind.id]).map((kind) => ({ id: kind.id, label: kind.label, n: counted[kind.id] ?? 0 }))];
	const head = `<header><h2>Bugs caught <small>${SEVERITIES.map((one) => (worst[`severity:${one.id}`] ? `<i data-severity="${one.id}">${worst[`severity:${one.id}`]} ${one.label.toLowerCase()}</i>` : "")).join(" ")}</small></h2>
		<div class="bug-tools"><button type="button" data-bug-export ${bugs.length ? "" : "disabled"}>Export .bug</button><button type="button" data-bug-import>Read a .bug</button><button type="button" data-bug-clear ${bugs.length ? "" : "disabled"}>Clear all</button><button type="button" data-bug-close>Close <kbd>Esc</kbd></button></div></header>`;
	if (open) {
		if (!open.seen) {
			open.seen = true;
			void save(open);
		}
		const answered = open.categories.flatMap((kind) => (PROMPTS[kind] ?? []).map((ask, n) => [ask, open.answers[`${kind}:${n}`]?.trim()] as const).filter(([, said]) => said));
		const views = open.extras.map((extra, n) => ({ extra, shot: open.shots[n] })).filter((one) => one.extra.kind !== "burst" && one.shot);
		const jolt = shake(open.trace);
		list.innerHTML = `${head}<div class="bug-detail">
			<button type="button" data-bug-back>← All bugs</button>
			<h3>${open.categories.map((kind) => `<span class="bug-tag" data-kind="${kind}">${esc(categoryOf(kind).label)}</span>`).join(" ")}<span class="bug-sev" data-severity="${open.severity}">${esc(SEVERITIES.find((one) => one.id === open.severity)?.label ?? "")}</span> ${esc(open.title)}${open.count > 1 ? ` <small>×${open.count}</small>` : ""}</h3>
			<div class="bug-pics">${open.shot ? `<figure><img src="${urlOf(open.shot)}" alt="The screen when it was caught" /><figcaption>The screen</figcaption></figure>` : ""}${views.map((one) => `<figure><img src="${urlOf(one.shot)}" alt="${esc(one.extra.label)}" /><figcaption>${esc(one.extra.label)}</figcaption></figure>`).join("")}</div>
			${flipbook(open)}
			${answered.length ? `<dl class="bug-answers">${answered.map(([ask, said]) => `<dt>${esc(ask)}</dt><dd>${esc(said ?? "")}</dd>`).join("")}</dl>` : ""}
			${open.notes ? `<p class="bug-notes">${esc(open.notes)}</p>` : ""}
			<p class="bug-where">${esc(open.context.where)}</p>
			${traceChart(open.trace)}
			<p class="bug-frames">${new Date(open.at).toLocaleString()} · ${open.source === "auto" ? "caught by the watch" : "caught by hand"} · ${open.context.frames.fps} fps, worst ${open.context.frames.worst} ms · the eye's shake ${jolt.median} (worst ${jolt.worst}) · ${open.context.viewport.width}×${open.context.viewport.height} · ${esc(open.context.build)}</p>
			<div class="bug-tools"><button type="button" data-bug-edit>Edit</button><button type="button" data-bug-copy>Copy as text</button><button type="button" data-bug-delete>Delete</button></div>
			${open.context.console.length ? `<details open><summary>Console (${open.context.console.length})</summary><pre>${esc(open.context.console.join("\n"))}</pre></details>` : ""}
			<details><summary>The trace, frame by frame</summary><pre>${esc(open.trace.map((s) => `${s.t.toFixed(0)} +${s.dt.toFixed(1)}ms eye ${s.x.toFixed(2)},${s.y.toFixed(2)},${s.z.toFixed(2)} yaw ${s.yaw.toFixed(3)} pitch ${s.pitch.toFixed(3)}${s.keys ? ` [${s.keys}]` : ""}${s.mx || s.my ? ` mouse ${s.mx},${s.my}` : ""}`).join("\n"))}</pre></details>
			<details><summary>The game's report</summary><pre>${esc(open.context.report)}</pre></details>
		</div>`;
	} else {
		list.innerHTML = `${head}<nav class="bug-chips bug-filters">${filters.map((one) => `<button type="button" data-filter="${one.id}" aria-pressed="${filter === one.id}">${esc(one.label)} <b>${one.n}</b></button>`).join("")}</nav>
			${
				shown.length
					? `<ol class="bug-cards">${shown.map((bug) => `<li><button type="button" data-open="${bug.id}" ${bug.seen ? "" : "data-new"}>${bug.shot ? `<img src="${urlOf(bug.shot)}" alt="" loading="lazy" />` : `<span class="bug-noshot">no picture</span>`}<span class="bug-tags">${bug.categories.map((kind) => `<span class="bug-tag" data-kind="${kind}">${esc(categoryOf(kind).label)}</span>`).join("")}</span><span class="bug-sev" data-severity="${bug.severity}"></span><strong>${esc(bug.title)}</strong><small>${bug.count > 1 ? `×${bug.count} · ` : ""}${bug.source === "auto" ? "watch · " : ""}${bug.shots.length ? `${bug.shots.length + 1} pictures · ` : ""}${new Date(bug.at).toLocaleTimeString()}</small></button></li>`).join("")}</ol>`
					: `<p class="bug-empty">Nothing caught yet. Press <kbd>Shift+B</kbd> in play when something looks wrong.</p>`
			}`;
	}
	list.querySelector("[data-bug-close]")?.addEventListener("click", () => showList(false));
	list.querySelector("[data-bug-export]")?.addEventListener("click", () => void exportAll());
	list.querySelector("[data-bug-import]")?.addEventListener("click", () => picker.click());
	list.querySelector("[data-bug-clear]")?.addEventListener("click", async () => {
		if (!confirm(`Delete all ${bugs.length} bug reports from this browser? Export them first to keep them.`)) return;
		for (const bug of bugs) {
			await forget(bug.id);
			void toDisk(null, bug.id);
		}
		bugs = [];
		counts();
		drawList();
	});
	list.querySelectorAll<HTMLElement>("[data-filter]").forEach((chip) =>
		chip.addEventListener("click", () => {
			filter = chip.dataset.filter!;
			drawList();
		}),
	);
	list.querySelectorAll<HTMLElement>("[data-open]").forEach((card) =>
		card.addEventListener("click", () => {
			opened = card.dataset.open!;
			drawList();
		}),
	);
	list.querySelector("[data-bug-back]")?.addEventListener("click", () => {
		opened = null;
		drawList();
	});
	if (open) {
		wireFlipbook(open);
		list.querySelector("[data-bug-edit]")?.addEventListener("click", () => openForm(open, false));
		list.querySelector("[data-bug-copy]")?.addEventListener("click", () =>
			void navigator.clipboard.writeText(bugText(open)).then(
				() => say("Copied"),
				() => say("Could not copy"),
			),
		);
		list.querySelector("[data-bug-delete]")?.addEventListener("click", async () => {
			await forget(open.id);
			void toDisk(null, open.id);
			bugs = bugs.filter((bug) => bug.id !== open.id);
			opened = null;
			counts();
			drawList();
		});
	}
};
const showList = (up: boolean) => {
	if (up) {
		hold(true);
		opened = null;
		drawList();
	}
	list.hidden = !up;
	body.toggleAttribute("data-bug-sheet", up || !form.hidden);
	if (!up) {
		list.innerHTML = "";
		hold(false);
	}
};
list.onkeydown = (event) => {
	if (event.key !== "Escape") return;
	if (opened) {
		opened = null;
		drawList();
	} else showList(false);
};

// The watch's own catches: one report each, with a picture the first time, counted after.
const lastAuto = new Map<string, number>();
const caught = async (category: CategoryId, severity: SeverityId, title: string, notes: string, every = 0) => {
	if (!on) return;
	const key = `${category}|${title}`;
	const now = performance.now();
	if (now - (lastAuto.get(key) ?? -1e9) < every) return;
	lastAuto.set(key, now);
	const already = bugs.find((bug) => bug.source === "auto" && `${bug.category}|${bug.title}` === key);
	if (already) {
		already.count += 1;
		already.seen = false;
		already.notes = notes;
		already.trace = trace.slice();
		return save(already);
	}
	await save(fresh({ source: "auto", category, categories: [category], severity, title, notes }, await grab()));
	say(`Watch caught: ${title}`);
};

// ── On and off, the keys, and the watch's rounds ───────────────────────────────────────────────────────────────────
const turn = async (up: boolean) => {
	on = up;
	bar.hidden = !up;
	body.toggleAttribute("data-bug-hunt", up);
	try {
		if (up) localStorage.setItem(STORE, "on");
		else localStorage.removeItem(STORE);
	} catch {}
	if (!up) {
		showList(false);
		current = null;
		drawStrip();
		stopScreen();
		return;
	}
	try {
		bugs = await keptAll();
	} catch {
		bugs = [];
	}
	counts();
	drawBar();
	say("Bug hunt on · Shift+B catches what is on the screen");
};
bar.querySelector("[data-bug-catch]")!.addEventListener("click", () => void catchBug());
bar.querySelector("[data-bug-list]")!.addEventListener("click", () => showList(list.hidden));
bar.querySelector("[data-bug-screen]")!.addEventListener("click", () => (screenLive() ? stopScreen() : void shareScreen()));
bar.querySelector("[data-bug-auto]")!.addEventListener("click", () => {
	filter = "auto";
	showList(true);
});
bar.querySelector("[data-bug-off]")!.addEventListener("click", () => void turn(false));

let typed = "";
const swallow = (event: KeyboardEvent) => {
	event.preventDefault();
	event.stopPropagation();
};
addEventListener(
	"keydown",
	(event) => {
		const field = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || (event.target as HTMLElement | null)?.isContentEditable;
		if (!field && !event.metaKey && !event.ctrlKey && !event.altKey) held.add(event.code);
		if (on && !field && form.hidden && list.hidden) {
			// Shift+B (or F8): catch it. The bag's B is the game's without Shift.
			if ((event.code === "KeyB" && event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) || event.key === "F8") {
				swallow(event);
				if (!event.repeat) void catchBug();
				return;
			}
			// With the strip up: Tab steps through the kinds, Shift+Tab opens the whole form, Esc puts it away.
			if (current && !strip.hidden) {
				if (event.key === "Tab" && event.shiftKey) {
					swallow(event);
					return openForm(current, true);
				}
				if (event.key === "Tab") {
					swallow(event);
					const bug = current;
					sortedAs(bug, CYCLE[(CYCLE.indexOf(bug.category) + 1) % CYCLE.length]!, true);
					void save(bug);
					drawStrip();
					linger();
					return;
				}
				if (event.key === "Escape") {
					swallow(event);
					current = null;
					drawStrip();
					return;
				}
				if (event.code === "KeyV" && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
					swallow(event);
					void takeViews(current);
					return;
				}
			}
		}
		if (field || event.key.length !== 1) return;
		typed = (typed + event.key.toLowerCase()).slice(-4);
		if (typed === ".bug") {
			typed = "";
			void turn(!on);
		}
	},
	true,
);
addEventListener(
	"keyup",
	(event) => {
		held.delete(event.code);
		if (on && event.code === "KeyB" && event.shiftKey && form.hidden && list.hidden) swallow(event);
	},
	true,
);
addEventListener("blur", () => held.clear());
addEventListener(
	"pointermove",
	(event) => {
		moved.x += event.movementX;
		moved.y += event.movementY;
		pointerAt = { x: event.clientX, y: event.clientY };
	},
	{ capture: true, passive: true },
);

// The page's errors, its logged errors and warnings, and how its frames go.
addEventListener("error", (event) => {
	const line = hear("error", [event.error ?? event.message]);
	void caught("error", "major", titleOf(line), line);
});
addEventListener("unhandledrejection", (event) => {
	const line = hear("rejected", [event.reason]);
	void caught("error", "major", titleOf(line), line);
});
const { error: logError, warn: logWarn } = console;
console.error = (...parts: unknown[]) => {
	const line = hear("console.error", parts);
	void caught("error", "major", titleOf(line), line);
	logError.apply(console, parts);
};
console.warn = (...parts: unknown[]) => {
	hear("console.warn", parts);
	logWarn.apply(console, parts);
};
type Eye = { position: { x: number; y: number; z: number }; quaternion: { x: number; y: number; z: number; w: number } };
const eyeNow = () => (window as { __scene?: { camera?: Eye } }).__scene?.camera;
const watch = (time: number) => {
	requestAnimationFrame(watch);
	const dt = lastFrame ? time - lastFrame : 0;
	lastFrame = time;
	const playing = body.dataset.screen === "play" && !app.paused && document.visibilityState === "visible";
	if (!playing) {
		playSince = 0;
		return;
	}
	if (!playSince) playSince = time;
	if (dt > 0 && dt < 5000) dts.push(dt);
	if (dts.length > 600) dts.splice(0, dts.length - 600);
	// The trace: kept only while the hunt is on, a few numbers a frame.
	const eye = on ? eyeNow() : undefined;
	if (eye && dt > 0) {
		const { x, y, z, w } = eye.quaternion;
		// Which way the eye looks: its -Z, turned by its quaternion.
		const [fx, fy, fz] = [-2 * (x * z + w * y), -2 * (y * z - w * x), -(1 - 2 * (x * x + y * y))];
		trace.push({ t: time, dt, x: eye.position.x, y: eye.position.y, z: eye.position.z, yaw: Math.atan2(fx, -fz), pitch: Math.asin(Math.max(-1, Math.min(1, fy))), keys: [...held].join(" "), mx: moved.x, my: moved.y });
		[moved.x, moved.y] = [0, 0];
		while (trace.length && time - trace[0]!.t > TRACE_MS) trace.shift();
	}
	// The first seconds of a game are its loading: a long frame then is not a hitch; nor one of the catch's own.
	if (on && !capturing && dt >= HITCH_MS && dt < 5000 && time - playSince > 8000) void caught("perf", dt >= 1000 ? "major" : "minor", "Hitch: frames stalled in play", `The last such frame took ${Math.round(dt)} ms; the frames before it are in the trace.`, 15000);
};
requestAnimationFrame(watch);
window.setInterval(() => {
	if (!on) return;
	const stats = frameStats(dts.slice(-180));
	const fps = bar.querySelector<HTMLElement>("[data-bug-fps]")!;
	fps.textContent = stats.fps ? `${stats.fps} fps · ${Math.round(stats.worst)} ms` : "–";
	fps.toggleAttribute("data-bad", stats.fps > 0 && (stats.fps < 30 || stats.worst >= HITCH_MS));
	// A view that has gone to NaN draws nothing, or nonsense.
	const eye = eyeNow()?.position;
	if (eye && body.dataset.screen === "play" && ![eye.x, eye.y, eye.z].every(Number.isFinite)) void caught("visual", "blocker", "The view's position is not a number", `Camera at ${eye.x}, ${eye.y}, ${eye.z}`, 30000);
}, 1000);

// On from the address (`?bug`, or `?bug=0` off), else as it was left.
const asked = new URLSearchParams(location.search).get("bug");
let wanted = false;
try {
	wanted = asked !== null ? asked !== "0" : localStorage.getItem(STORE) === "on";
} catch {}
if (wanted) void turn(true);

/** For tests and the console. */
Object.assign(window, {
	__bugs: {
		on: () => on,
		turn,
		catch: catchBug,
		busy: () => Boolean(capturing),
		current: () => current?.id ?? null,
		list: () => bugs.map(({ shot, shots, ...bug }) => ({ ...bug, shot: Boolean(shot), shots: shots.map(Boolean) })),
		format: BUG_FORMAT,
	},
});
