// node site/_tools/build.mjs [--no-game] [--no-media]
//
// Makes everything in site/ that is not written by hand:
//   site/play/                 the game: `vite build --base ./`, then made installable (manifest, service worker,
//                              icons) and able to run from a file as well as from a server
//   site/download/free-at-sea.zip   the same build with start scripts, to keep and play offline
//   site/media/                the trailer, loop, poster and stills from media/, the stills as AVIF and JPEG at two widths
//   site/fonts/, icons, og.jpg the game's display face; the favicon rasterised; the social image
// Nothing here touches the game's own files: the build is run with flags, and its output is changed after.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = resolve(SITE, "..");
const MEDIA = join(ROOT, "media");
const FFMPEG = process.env.FFMPEG ?? "/opt/homebrew/bin/ffmpeg";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const flags = new Set(process.argv.slice(2));
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, SVT_LOG: "1" }, ...opts });
const ffmpeg = (...args) => run(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", ...args]);
const walk = (dir, base = dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name), base) : [relative(base, join(dir, e.name))]));
/** The same file in two places without two copies on disk, where the disk allows it. */
const place = (from, to) => {
	// Under another name first, then moved over the old one: whoever is being served the file never gets half of it.
	const tmp = join(dirname(to), `.tmp-${process.pid}`);
	rmSync(tmp, { force: true });
	try {
		linkSync(from, tmp);
	} catch {
		copyFileSync(from, tmp);
	}
	renameSync(tmp, to);
};
/** Makes a file with ffmpeg under another name and moves it into place. */
const made = (to, ...args) => {
	const tmp = join(dirname(to), `.tmp-${process.pid}-${to.slice(to.lastIndexOf("."))}`.replace("-.", "."));
	ffmpeg(...args, tmp);
	renameSync(tmp, to);
};
/** A page drawn by Chrome and saved as a PNG: for turning the SVG icon and the social image into pictures. */
const shoot = (html, width, height, out, clear = false) => {
	const dir = mkdtempSync(join(tmpdir(), "fas-site-"));
	const page = join(dir, "page.html");
	writeFileSync(page, html);
	run(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${join(dir, "profile")}`, `--window-size=${width},${height}`, "--force-device-scale-factor=1", ...(clear ? ["--default-background-color=00000000"] : []), "--virtual-time-budget=4000", `--screenshot=${out}`, pathToFileURL(page).href], { stdio: "ignore" });
	rmSync(dir, { recursive: true, force: true });
};

// ---------------------------------------------------------------------------------------------- fonts and icons
mkdirSync(join(SITE, "fonts"), { recursive: true });
copyFileSync(join(ROOT, "node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2"), join(SITE, "fonts/anton.woff2"));
const ICON = readFileSync(join(SITE, "favicon.svg"), "utf8");
const icon = (size, out, pad = 0, ground = "") =>
	shoot(`<!doctype html><style>html,body{margin:0;${ground ? `background:${ground}` : "background:transparent"}}div{width:${size}px;height:${size}px;box-sizing:border-box;padding:${pad}px}svg{width:100%;height:100%;display:block}</style><div>${ICON}</div>`, size, size, out, !ground);
icon(180, join(SITE, "apple-touch-icon.png"), 22, "#2b7a9b");
icon(32, join(SITE, "favicon.png"));

// ---------------------------------------------------------------------------------------------- the game
if (!flags.has("--no-game")) {
	// Built beside where it will live and swapped in whole at the end: someone playing the old one from the site's
	// server while this runs is never handed half of a new one.
	const LIVE = join(SITE, "play");
	const PLAY = join(SITE, ".play-next");
	rmSync(PLAY, { recursive: true, force: true });
	// The game's own build, told only where it will live: a relative base, so it works under any path and from a folder.
	run(join(ROOT, "node_modules/.bin/vite"), ["build", "--base", "./", "--outDir", PLAY, "--emptyOutDir"], { cwd: ROOT });

	// Browsers refuse module scripts opened from a file, so the build's modules are rolled into one ordinary script
	// (with the bundler the build itself uses): then the page opens from a folder as well as from a server. If that
	// ever fails the page is left as the build made it, and needs a server.
	let html = readFileSync(join(PLAY, "index.html"), "utf8");
	const script = html.match(/<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/);
	let fromFile = false;
	if (script) {
		try {
			const { rollup } = await import(pathToFileURL(join(ROOT, "node_modules/rollup/dist/es/rollup.js")).href);
			// Nothing is fetched ahead of use any more: the parts are all in the one file.
			const plain = { name: "plain", transform: (code) => code.replace(/__vite__mapDeps\(\[[\d,\s]*\]\)/g, "[]") };
			const bundle = await rollup({ input: join(PLAY, script[1]), plugins: [plain], onwarn: () => {} });
			const { output } = await bundle.generate({ format: "iife", inlineDynamicImports: true, compact: true });
			await bundle.close();
			new vm.Script(output[0].code);
			for (const f of readdirSync(join(PLAY, "assets"))) if (f.endsWith(".js")) rmSync(join(PLAY, "assets", f));
			writeFileSync(join(PLAY, script[1]), output[0].code);
			html = html.replace(script[0], `<script defer src="./${script[1]}"></script>`).replace(/<link rel="stylesheet" crossorigin /, '<link rel="stylesheet" ').replace(/\s*<link rel="modulepreload"[^>]*>/g, "");
			fromFile = true;
		} catch (error) {
			console.log("play: left as module scripts (" + String(error.message).slice(0, 120) + "): it needs a server");
		}
	}

	// Installable: a manifest, icons, and a worker that keeps the whole game for playing offline.
	icon(192, join(PLAY, "icon-192.png"), 24, "#2b7a9b");
	icon(512, join(PLAY, "icon-512.png"), 64, "#2b7a9b");
	icon(512, join(PLAY, "icon-maskable.png"), 110, "#2b7a9b");
	copyFileSync(join(SITE, "favicon.svg"), join(PLAY, "favicon.svg"));
	writeFileSync(
		join(PLAY, "manifest.webmanifest"),
		JSON.stringify(
			{
				name: "Free at Sea",
				short_name: "Free at Sea",
				start_url: "./",
				scope: "./",
				display: "fullscreen",
				orientation: "landscape",
				background_color: "#16384a",
				theme_color: "#2b7a9b",
				icons: [
					{ src: "icon-192.png", sizes: "192x192", type: "image/png" },
					{ src: "icon-512.png", sizes: "512x512", type: "image/png" },
					{ src: "icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
				],
			},
			null,
			"\t",
		),
	);
	const head = `<link rel="icon" href="./favicon.svg" type="image/svg+xml" />
		<link rel="manifest" href="./manifest.webmanifest" />
		<meta name="theme-color" content="#2b7a9b" />
		<meta name="apple-mobile-web-app-capable" content="yes" />
		<meta name="mobile-web-app-capable" content="yes" />
		<link rel="apple-touch-icon" href="./icon-192.png" />
		<script>if ("serviceWorker" in navigator && location.protocol.startsWith("http")) addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));</script>`;
	html = html.replace('<link rel="icon" href="data:," />', head);
	if (!html.includes("manifest.webmanifest")) html = html.replace("</head>", `${head}\n\t</head>`);
	// The game's own page already says it can be installed (from public/); the worker that keeps it offline is the site's.
	const worker = head.slice(head.indexOf("<script>"));
	if (!html.includes("serviceWorker")) html = html.replace("</head>", `${worker}\n\t</head>`);
	writeFileSync(join(PLAY, "index.html"), html);
	const files = walk(PLAY).filter((f) => f !== "sw.js").sort();
	const version = createHash("sha1").update(files.map((f) => f + readFileSync(join(PLAY, f)).length).join("|")).digest("hex").slice(0, 10);
	writeFileSync(
		join(PLAY, "sw.js"),
		`// Written by site/_tools/build.mjs. Keeps the whole game, so it plays with no connection once it has been opened.
const CACHE = "free-at-sea-${version}";
const FILES = ${JSON.stringify(["./", ...files.map((f) => "./" + f.split("\\").join("/"))])};
self.addEventListener("install", (event) => event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (event) => event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("free-at-sea-") && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (event) => {
	if (event.request.method !== "GET" || new URL(event.request.url).origin !== location.origin) return;
	event.respondWith(caches.match(event.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(event.request)));
});
`,
	);

	// The download: the same folder, with a way to start it for anyone whose browser will not open it from a file.
	const stage = mkdtempSync(join(tmpdir(), "fas-zip-"));
	const pack = join(stage, "free-at-sea");
	mkdirSync(pack);
	for (const f of walk(PLAY)) {
		mkdirSync(dirname(join(pack, f)), { recursive: true });
		copyFileSync(join(PLAY, f), join(pack, f));
	}
	for (const f of readdirSync(join(SITE, "_tools/offline"))) copyFileSync(join(SITE, "_tools/offline", f), join(pack, f));
	for (const f of ["start.command", "start.sh"]) execFileSync("chmod", ["+x", join(pack, f)]);
	mkdirSync(join(SITE, "download"), { recursive: true });
	const zip = join(SITE, "download/free-at-sea.zip");
	run("zip", ["-r", "-9", "-X", join(stage, "next.zip"), "free-at-sea"], { cwd: stage });
	copyFileSync(join(stage, "next.zip"), zip + ".next");
	renameSync(zip + ".next", zip);
	rmSync(stage, { recursive: true, force: true });
	const old = join(SITE, ".play-old");
	rmSync(old, { recursive: true, force: true });
	if (existsSync(LIVE)) renameSync(LIVE, old);
	renameSync(PLAY, LIVE);
	rmSync(old, { recursive: true, force: true });
	console.log(`play: ${files.length} files${fromFile ? ", opens from a file too" : ""}; zip ${(statSync(zip).size / 1e6).toFixed(2)} MB`);
	// The landing page says how big the download is.
	const index = join(SITE, "index.html");
	writeFileSync(index, readFileSync(index, "utf8").replace(/(<span data-zip-size>)[^<]*/, `$1${(statSync(zip).size / 1e6).toFixed(1)} MB`));
}

// ---------------------------------------------------------------------------------------------- pictures and film
if (!flags.has("--no-media")) {
	const OUT = join(SITE, "media");
	mkdirSync(OUT, { recursive: true });
	for (const f of ["trailer.mp4", "trailer.webm", "trailer-15.mp4", "trailer-15.webm", "loop.mp4", "loop.webm"]) {
		if (existsSync(join(MEDIA, f))) place(join(MEDIA, f), join(OUT, f));
		else console.log(`media/${f} is missing: make the trailer first (scripts/trailer/README.md)`);
	}
	const sources = [...(existsSync(join(MEDIA, "poster.jpg")) ? [["poster", join(MEDIA, "poster.jpg")]] : []), ...readdirSync(join(MEDIA, "stills")).filter((f) => f.endsWith(".jpg")).map((f) => [f.replace(/^\d+-|\.jpg$/g, ""), join(MEDIA, "stills", f)])];
	for (const [name, from] of sources) {
		for (const width of [960, 1920]) {
			const scale = `scale=${width}:-2:flags=lanczos`;
			made(join(OUT, `${name}-${width}.jpg`), "-i", from, "-vf", scale, "-q:v", width === 960 ? "5" : "4", "-update", "1", "-f", "image2");
			made(join(OUT, `${name}-${width}.avif`), "-i", from, "-vf", `${scale},format=yuv420p`, "-c:v", "libsvtav1", "-crf", "27", "-preset", "4", "-frames:v", "1", "-f", "avif");
		}
	}
	// The social image: the dawn still under the title, in the game's face. The only words on it are the name.
	const still = pathToFileURL(join(MEDIA, "stills", readdirSync(join(MEDIA, "stills")).find((f) => f.includes("dawn")) ?? "")).href;
	const font = pathToFileURL(join(SITE, "fonts/anton.woff2")).href;
	const card = join(OUT, "og.png");
	shoot(`<!doctype html><style>@font-face{font-family:Anton;src:url("${font}")}html,body{margin:0}body{width:1200px;height:630px;background:#16384a url("${still}") center 60%/cover;display:grid;place-items:start center}h1{margin:54px 0 0;font:400 132px/1 Anton,sans-serif;letter-spacing:.02em;text-transform:uppercase;color:#fff;text-shadow:0 2px 30px rgba(20,50,70,.45)}</style><h1>Free at Sea</h1>`, 1200, 630, card);
	made(join(OUT, "og.jpg"), "-i", card, "-q:v", "3", "-update", "1", "-f", "image2");
	// Pictures of stills that are no longer made go, so the folder holds only what the site shows.
	const kept = new Set([...sources.flatMap(([name]) => [960, 1920].flatMap((w) => [`${name}-${w}.jpg`, `${name}-${w}.avif`])), "og.jpg", "trailer.mp4", "trailer.webm", "trailer-15.mp4", "trailer-15.webm", "loop.mp4", "loop.webm"]);
	for (const f of readdirSync(OUT)) if (!kept.has(f)) rmSync(join(OUT, f), { force: true });
	rmSync(card, { force: true });
	console.log(`media: ${sources.length} pictures, ${(walk(OUT).reduce((sum, f) => sum + statSync(join(OUT, f)).size, 0) / 1e6).toFixed(1)} MB`);
}
