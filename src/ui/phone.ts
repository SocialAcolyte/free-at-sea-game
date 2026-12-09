/**
 * A phone's own few words (phone.css lays them out; on a desk they are not shown): Play on the title, which goes on
 * with the saved world or begins a new one; Worlds and Settings beside it; a site at a time on the survey, stepped
 * through; and the Menu's settings behind a word of their own.
 */
import { $, $$ } from "./app";

/** A finger on a small screen: the layout phone.css is written for. Kept in step with its media queries. */
export const PHONE = "(any-pointer: coarse) and (max-height: 30rem), (any-pointer: coarse) and (max-width: 47.99rem)";
export const phone = () => matchMedia(PHONE).matches;

const menu = $("[data-menu]");

// Play: the saved world if there is one, else a new one.
$("[data-play]").addEventListener("click", () => {
	const resume = $<HTMLButtonElement>("[data-continue]");
	(resume.hidden ? $("[data-new]") : resume).click();
});
$("[data-phone-settings]").addEventListener("click", () => $("[data-settings-open]").click());
// The other worlds wait behind a word.
const worlds = $("[data-phone-worlds]");
worlds.addEventListener("click", () => {
	const open = !menu.hasAttribute("data-worlds-open");
	menu.toggleAttribute("data-worlds-open", open);
	worlds.setAttribute("aria-expanded", String(open));
});

// The survey, a site at a time: the arrows step to the one before or after, round the ends.
const stepSite = (by: number) => {
	const sites = $$<HTMLButtonElement>("[data-sites] [data-site]");
	const at = sites.findIndex((site) => site.getAttribute("aria-pressed") === "true");
	sites[(Math.max(0, at) + by + sites.length) % sites.length]?.click();
};
$("[data-site-prev]").addEventListener("click", () => stepSite(-1));
$("[data-site-next]").addEventListener("click", () => stepSite(1));

// The Menu's settings, behind a word: Back, or the Menu shut, gives the Menu's own words again.
const pause = $("[data-pause]");
const settingsShown = (on: boolean) => pause.toggleAttribute("data-settings-shown", on);
$("[data-menu-settings]").addEventListener("click", () => settingsShown(true));
$("[data-menu-back]").addEventListener("click", () => settingsShown(false));
new MutationObserver(() => {
	if (pause.hidden) settingsShown(false);
}).observe(pause, { attributes: true, attributeFilter: ["hidden"] });
