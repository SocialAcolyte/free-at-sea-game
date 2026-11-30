/**
 * The page's regions keep clear of each other by measuring, not by guessing: where the readouts end, how wide the
 * corner's words are and how high the Supplier's list reaches are written to the page as lengths the stylesheet uses.
 */
import { $ } from "./app";

export const watchLayout = () => {
	const root = document.documentElement;
	const status = $("[data-status]");
	const corner = $("[data-corner]");
	const build = $("[data-build]");
	const low = $("[data-supplier]");
	let last = "";
	const measure = () => {
		const end = Math.round(status.getBoundingClientRect().bottom);
		const wide = Math.round(corner.getBoundingClientRect().width);
		const tall = Math.round(corner.getBoundingClientRect().bottom);
		const shop = Math.round(innerHeight - build.getBoundingClientRect().top);
		const word = Math.round(low.getBoundingClientRect().height);
		const key = `${end}|${wide}|${tall}|${shop}|${word}`;
		if (key === last) return;
		last = key;
		root.style.setProperty("--hud-end", `${end}px`);
		root.style.setProperty("--corner-w", `${wide}px`);
		root.style.setProperty("--corner-end", `${tall}px`);
		root.style.setProperty("--shop-top", `${shop}px`);
		root.style.setProperty("--word-h", `${word}px`);
	};
	const watch = new ResizeObserver(measure);
	for (const el of [status, corner, build, low]) watch.observe(el);
	addEventListener("resize", measure);
	addEventListener("orientationchange", measure);
	measure();
	return measure;
};
