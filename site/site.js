// The header's loop is fetched and played only for those who have not asked for less motion, and only once the
// page has drawn its poster; everyone else keeps the still. The trailer waits to be asked for.
(() => {
	const loop = document.querySelector("[data-loop]");
	if (!loop || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
	const start = () => {
		for (const source of loop.querySelectorAll("source[data-src]")) source.src = source.dataset.src;
		loop.load();
		loop.addEventListener("playing", () => loop.setAttribute("data-on", ""), { once: true });
		loop.play().catch(() => {});
	};
	if (document.readyState === "complete") start();
	else addEventListener("load", start, { once: true });
	// Off screen it rests.
	new IntersectionObserver(([entry]) => (entry.isIntersecting ? loop.play().catch(() => {}) : loop.pause())).observe(loop);
})();
