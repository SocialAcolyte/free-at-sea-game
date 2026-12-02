// Written by site/_tools/build.mjs. Keeps the whole game, so it plays with no connection once it has been opened.
const CACHE = "free-at-sea-5df56a8cf9";
const FILES = ["./","./assets/anton-latin-400-normal-AUNGEG_V.woff","./assets/anton-latin-400-normal-Byf51wtH.woff2","./assets/anton-latin-ext-400-normal-BMODBQc6.woff","./assets/anton-latin-ext-400-normal-SyiqE2Jt.woff2","./assets/anton-vietnamese-400-normal-2FfR1wHA.woff","./assets/anton-vietnamese-400-normal-CkBxLiRJ.woff2","./assets/index-CkuIL1n1.css","./assets/index-DiYQhGR4.js","./favicon.svg","./icon-192.png","./icon-512.png","./icon-maskable.png","./index.html","./manifest.webmanifest"];
self.addEventListener("install", (event) => event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (event) => event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("free-at-sea-") && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (event) => {
	if (event.request.method !== "GET" || new URL(event.request.url).origin !== location.origin) return;
	event.respondWith(caches.match(event.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(event.request)));
});
