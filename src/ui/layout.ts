/**
 * The page's regions keep clear of each other by measuring, not by guessing: where the readouts end, how wide the
 * corner's words are, how high the Supplier's list and the Colonist's prompts reach and how wide the talking card is
 * are written to the page as lengths the stylesheet uses.
 */
import { $ } from "./app";

export const watchLayout = () => {
	const root = document.documentElement;
	const status = $("[data-status]");
	const corner = $("[data-corner]");
	const build = $("[data-build]");
	const low = $("[data-supplier]");
	const prompt = $("[data-prompt]");
	const talk = $("[data-talk]");
	let last = "";
	const measure = () => {
		const end = Math.round(status.getBoundingClientRect().bottom);
		const wide = Math.round(corner.getBoundingClientRect().width);
		const tall = Math.round(corner.getBoundingClientRect().bottom);
		const shop = Math.round(innerHeight - build.getBoundingClientRect().top);
		const word = Math.round(low.getBoundingClientRect().height);
		// With no prompts up, their top is the foot of the page.
		const acts = prompt.getBoundingClientRect();
		const reach = Math.round(acts.height > 0 ? acts.top : innerHeight);
		const card = Math.round(talk.offsetWidth);
		const key = `${end}|${wide}|${tall}|${shop}|${word}|${reach}|${card}`;
		if (key === last) return;
		last = key;
		root.style.setProperty("--hud-end", `${end}px`);
		root.style.setProperty("--corner-w", `${wide}px`);
		root.style.setProperty("--corner-end", `${tall}px`);
		root.style.setProperty("--shop-top", `${shop}px`);
		root.style.setProperty("--word-h", `${word}px`);
		root.style.setProperty("--prompt-top", `${reach}px`);
		root.style.setProperty("--talk-w", `${card}px`);
	};
	const watch = new ResizeObserver(measure);
	for (const el of [status, corner, build, low, prompt, talk]) watch.observe(el);
	addEventListener("resize", measure);
	addEventListener("orientationchange", measure);
	measure();
	return measure;
};
