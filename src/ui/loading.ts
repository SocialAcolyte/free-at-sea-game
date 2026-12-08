/**
 * The line under the title while something is being made: the sea before the start screen, a world before it is
 * played. It names the part being made now and fills by the parts done, so it moves when the work does and never by
 * itself. Each part is made in a slice of its own with a frame drawn before it, so the screen is not left standing.
 */
import { $, body } from "./app";

/** The parts of each making, in the order they are made. */
const PLANS = {
	// The last of the start's is the programs it is all drawn with, and its first picture: the start screen waits for it.
	start: ["The sea", "The seabed", "Life in the water", "The land", "First light"],
	world: ["The land", "The sites", "The town"],
} as const;
type Plan = keyof typeof PLANS;

/** A frame drawn: resolved after the browser has painted, or shortly after where it paints nothing (a hidden tab). */
const painted = () =>
	new Promise<void>((resolve) => {
		let done = false;
		const go = () => {
			if (done) return;
			done = true;
			resolve();
		};
		requestAnimationFrame(() => requestAnimationFrame(go));
		window.setTimeout(go, 120);
	});

let plan: readonly string[] = PLANS.start;
let at = -1;

const show = () => {
	$("[data-loading-word]").textContent = plan[at] ?? "";
	$("[data-loading-fill]").style.transform = `scaleX(${Math.max(0, at) / plan.length})`;
	$("[data-loading]").setAttribute("aria-valuenow", String(Math.round((100 * Math.max(0, at)) / plan.length)));
};

export const loading = {
	/** Begins a making: its parts are listed, none yet made, and the line is shown. */
	begin(which: Plan) {
		plan = PLANS[which];
		at = -1;
		body.toggleAttribute("data-making", true);
		show();
	},
	/** The next part is about to be made: it is named and the line drawn before the work starts. */
	async stage(label: string) {
		const n = plan.indexOf(label);
		at = n < 0 ? at + 1 : n;
		show();
		await painted();
	},
	/** Everything is made: the line fills, and fades as it is put away. */
	done() {
		at = plan.length;
		$("[data-loading-fill]").style.transform = "scaleX(1)";
		body.removeAttribute("data-making");
	},
	/** For tests: the part named now and how far the line has filled, 0 to 1. */
	state: () => ({ word: plan[at] ?? "", filled: Math.max(0, Math.min(plan.length, at)) / plan.length, making: body.hasAttribute("data-making") }),
};
