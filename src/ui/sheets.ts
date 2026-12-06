/**
 * The sheets that lie over the whole scene: the Menu with its settings, the list of controls, the map and the tech
 * tree. One at a time; Escape shuts it. The Menu and the controls stop the clock while they are up.
 */
import { eraseWorld, exportWorld, importWorld, isSave } from "../game/bases";
import { $, $$, app, applyMotion, audio, body, esc, prefs, remember, touch } from "./app";
import { FAKE } from "./fake";
import { BUILD } from "./report";
import { feel } from "./feel";
import { closePanel, panel, type PanelName } from "./panels";
import { tour } from "./tour";

const SHEETS = ["pause", "help", "chart", "tech", "journal"] as const;
export type SheetName = (typeof SHEETS)[number];
const STOPS: readonly SheetName[] = ["pause", "help"];
const watchers: Partial<Record<SheetName, (open: boolean) => void>> = {};
let before: HTMLElement | null = null;

export const sheetOpen = () => (body.dataset.sheet as SheetName | undefined) ?? null;

/** Opens a sheet, shutting any other and any list; null shuts whichever is up. */
export const sheet = (name: SheetName | null) => {
	const was = sheetOpen();
	if (name === was) return;
	if (name && !was) before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
	for (const other of SHEETS) $(`[data-${other}]`).hidden = other !== name;
	if (name) {
		body.dataset.sheet = name;
		// Whatever opens over the scene has the mouse back.
		app.dropMouse();
		panel(null);
	} else delete body.dataset.sheet;
	app.paused = name !== null && STOPS.includes(name);
	if (was) watchers[was]?.(false);
	if (name) {
		watchers[name]?.(true);
		$(`[data-${name}]`).querySelector<HTMLElement>("[data-sheet-close]")?.focus({ preventScroll: true });
	} else {
		before?.focus({ preventScroll: true });
		before?.blur();
		before = null;
	}
	app.redraw();
};
export const onSheet = (name: SheetName, watch: (open: boolean) => void) => {
	watchers[name] = watch;
};
export const toggleSheet = (name: SheetName) => sheet(sheetOpen() === name ? null : name);

for (const close of $$("[data-sheet-close]"))
	close.addEventListener("click", () => {
		sheet(null);
		audio.ui();
	});

/** Escape shuts the topmost thing: a sheet, else a list. Says whether it shut anything. */
export const shut = () => {
	if (sheetOpen()) {
		sheet(null);
		return true;
	}
	return closePanel();
};

/** The settings, each a line: what it is, and what it is set to. */
const steps = (value: number, by: number, min: number, max: number, dir: number) => Math.min(max, Math.max(min, Math.round((value + dir * by) * 100) / 100));
const settings = () => {
	const into = $("[data-settings]");
	const row = (label: string, inner: string) => `<p class="line"><span>${label}</span>${inner}</p>`;
	const stepper = (name: string, label: string, value: number) => `<span class="stepper"><button type="button" data-set="${name}" data-by="-1" aria-label="Lower ${label}">−</button><b>${Math.round(value * 100)}%</b><button type="button" data-set="${name}" data-by="1" aria-label="Raise ${label}">+</button></span>`;
	const word = (name: string, value: string, pressed?: boolean) => `<button type="button" data-set="${name}" ${pressed === undefined ? "" : `aria-pressed="${pressed}"`}>${value}</button>`;
	const kept = document.activeElement instanceof HTMLElement && into.contains(document.activeElement) ? document.activeElement.dataset : null;
	into.innerHTML = [
		row("Sound", `<button type="button" data-sound data-set="sound" aria-pressed="${!audio.muted}">${audio.muted ? "Off" : "On"}</button>`),
		row("Music", stepper("music", "music", audio.levels().music)),
		row("Effects", stepper("effects", "effects", audio.levels().effects)),
		row("Ambience", stepper("ambience", "ambience", audio.levels().ambience)),
		row("Look speed", stepper("look", "look speed", prefs.look ?? 1)),
		row("Invert look", word("invert", prefs.invert ? "On" : "Off", prefs.invert ?? false)),
		row("Mouse look", word("capture", prefs.capture === false ? "Drag" : "Held", prefs.capture !== false)),
		row("Rumble", word("haptics", prefs.haptics === false ? "Off" : "On", prefs.haptics !== false)),
		row("Picture", word("quality", prefs.quality === "soft" ? "Soft" : "Sharp")),
		row("Motion", word("motion", prefs.motion === "reduced" ? "Reduced" : prefs.motion === "full" ? "Full" : "As the system")),
		row("Save", word("export", "Export save")),
		row("", word("import", "Import save")),
		row(`Build ${esc(BUILD)}`, word("report", "Copy report")),
	].join("");
	$("[data-settings-note]").textContent = said || (prefs.quality !== "soft" && softened ? "Sharp from the next start" : "");
	if (kept?.set) into.querySelector<HTMLElement>(`[data-set="${kept.set}"]${kept.by ? `[data-by="${kept.by}"]` : ""}`)?.focus();
};

/** What the last thing asked of the settings came to, said under them until the next. */
let said = "";

/** Hands the player a file of this text. */
const download = (name: string, text: string) => {
	const link = document.createElement("a");
	link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
	link.download = name;
	document.body.append(link);
	link.click();
	link.remove();
	window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
/** The save, as a file to keep: the game in play is saved first, so the file is as it stands now. */
const exportSave = () => {
	app.game?.save();
	const text = exportWorld();
	if (text === null) return "No save to export";
	const slot = new URLSearchParams(location.search).get("slot");
	download(`free-at-sea${slot ? `-${slot}` : ""}-${new Date().toISOString().slice(0, 10)}.json`, text);
	return "Save exported";
};
/** A save from a file takes this world's place: the one here is put by first, and the page starts again on the new one. */
export const importSave = (text: string) => {
	if (!isSave(text)) {
		said = "Not a save file";
		settings();
		return false;
	}
	// The game in play saves as it is put away, before what comes in: after that it writes nothing.
	app.game?.dispose();
	app.game = null;
	if (!importWorld(text)) {
		said = "Could not save";
		settings();
		return false;
	}
	location.reload();
	return true;
};
const chooseSave = () => {
	const input = document.createElement("input");
	input.type = "file";
	input.accept = ".json,application/json";
	input.addEventListener("change", () => {
		const file = input.files?.[0];
		if (file) void file.text().then(importSave, () => importSave(""));
	});
	input.click();
};
/** The report goes on the clipboard; where the page may not put it there, it is handed over as a file. */
const copyReport = async () => {
	const text = app.report?.() ?? "";
	try {
		await navigator.clipboard.writeText(text);
		return "Report copied";
	} catch {
		download("free-at-sea-report.json", text);
		return "Report saved as a file";
	}
};

/** Soft draws fewer pixels: the scene is stepped down to its floor. It cannot be stepped back up without a new start. */
let softened = false;
let coarsen: (() => boolean) | null = null;
export const quality = (step?: () => boolean) => {
	if (step) coarsen = step;
	if (prefs.quality !== "soft" || !coarsen) return;
	softened = true;
	for (let n = 0; n < 8 && coarsen(); n++);
	app.redraw();
};

$("[data-settings]").addEventListener("click", (event) => {
	const button = (event.target as Element).closest<HTMLButtonElement>("[data-set]");
	if (!button) return;
	const by = Number(button.dataset.by ?? 0);
	said = "";
	switch (button.dataset.set) {
		case "export":
			said = exportSave();
			break;
		case "import":
			chooseSave();
			break;
		case "report":
			void copyReport().then((how) => {
				said = how;
				settings();
			});
			break;
		case "sound":
			audio.setMuted(!audio.muted);
			prefs.muted = audio.muted;
			break;
		case "music":
		case "effects":
		case "ambience": {
			const which = button.dataset.set;
			audio.setLevel(which, steps(audio.levels()[which], 0.1, 0, 1, by));
			prefs.levels = audio.levels();
			break;
		}
		case "look":
			prefs.look = steps(prefs.look ?? 1, 0.2, 0.4, 2, by);
			break;
		case "invert":
			prefs.invert = !prefs.invert;
			break;
		case "capture":
			prefs.capture = prefs.capture === false;
			break;
		case "haptics":
			prefs.haptics = prefs.haptics === false;
			if (prefs.haptics) feel("plant");
			break;
		case "quality":
			prefs.quality = prefs.quality === "soft" ? "sharp" : "soft";
			quality();
			break;
		case "motion":
			prefs.motion = prefs.motion === undefined ? "reduced" : prefs.motion === "reduced" ? "full" : undefined;
			applyMotion();
			break;
	}
	remember();
	settings();
	audio.ui();
});

/** The Menu: carry on, the lists (where the corner has no room for them), help, the tour, leaving, and the settings. */
(() => {
	const el = $("[data-pause]");
	const reset = $<HTMLButtonElement>("[data-reset]");
	const sure = $("[data-reset-sure]");
	const ask = (on: boolean) => {
		reset.hidden = on;
		sure.hidden = !on;
	};
	onSheet("pause", (open) => {
		ask(false);
		if (open) settings();
	});
	$("[data-menu-open]").addEventListener("click", () => {
		toggleSheet("pause");
		audio.ui();
	});
	$("[data-settings-open]").addEventListener("click", () => {
		audio.start().then(() => audio.ui());
		toggleSheet("pause");
	});
	el.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
		if (!button) return;
		const list = button.dataset.list as PanelName | "chart" | "tech" | "journal" | undefined;
		if (list === "chart" || list === "tech" || list === "journal") return sheet(list);
		if (list) {
			sheet(null);
			$(`[data-${list}-open]`).click();
		}
	});
	$("[data-help-open]").addEventListener("click", () => sheet("help"));
	$("[data-tour-open]").addEventListener("click", () => {
		sheet(null);
		tour.start();
	});
	$("[data-quit]").addEventListener("click", () => {
		app.game?.save();
		location.reload();
	});
	reset.addEventListener("click", () => ask(true));
	$("[data-reset-no]").addEventListener("click", () => ask(false));
	$("[data-reset-yes]").addEventListener("click", () => {
		// The game saves as the page leaves: with no game in play there is nothing for it to write back.
		app.game?.dispose();
		app.game = null;
		eraseWorld();
		const slot = new URLSearchParams(location.search).get("slot") ?? "";
		try {
			for (const key of [`free-at-sea:save:12${slot}`, `free-at-sea:save:11${slot}`, `free-at-sea:save:10${slot}`, "free-at-sea:legend:1"]) localStorage.removeItem(key);
		} catch {}
		// The settings stay; the first steps are shown again.
		prefs.toured = prefs.walked = false;
		remember();
		location.reload();
	});
})();

/** The controls for the view in play, as plain lines: the key, then what it does. */
(() => {
	const MAYOR: [string, string][] = [
		["Drag", "Turn the view"],
		["Shift drag", "Slide the view"],
		["Scroll", "Zoom"],
		["W A S D", "Slide the view"],
		["Home", "Back to the town"],
		["Tap", "Build what is in hand, ask a house, collect, cast a net"],
		["Alt tap", "The deck under an upper deck"],
		["1 2 3", "Answer a card"],
		["Escape", "Put the build away, close a list"],
	];
	const MAYOR_TOUCH: [string, string][] = [
		["Drag", "Turn the view"],
		["Two fingers", "Slide and zoom"],
		["Tap", "Build what is in hand, ask a house, collect, cast a net"],
	];
	const COLONIST: [string, string][] = [
		["W A S D", "Walk; in the water, swim where you look"],
		["Shift", "Run, sprint-swim; at the helm, full ahead"],
		["Arrows", "Turn"],
		["Mouse", "Look: a click on the scene gives the view the mouse, Escape gives it back; or drag"],
		["Game pad", "Left stick walks, right looks; triggers are the throttle; bumpers up and down; the buttons do what the prompts offer; Start is the Menu"],
		["E", "Use: board, climb, call the tug"],
		["F", "Take or work what the hand is on; fish; in the sub, the claw"],
		["J", "Jump, vault the rail"],
		["C", "Dive, down; in the sub, go down"],
		["Space", "Up in the water; strike a shark when the ring meets the mark; at the helm, tow and moor; at the crane, drop the hook"],
		["Click", "Counter, while the ring is up"],
		["Q", "Next tool in hand"],
		["L", "Light the torch"],
		["V", "Ashore: lay or feed a fire"],
		["Z", "Sleep at the bunk, from late afternoon"],
		["K", "At the workbench: make what you can"],
		["H", "Hold a dolphin, let go"],
		["G", "Feed a dolphin; on deck, fill the lamp with a fish"],
		["N", "In the water, the horn; at the helm, the trawl"],
		["X", "At the helm, stopped: take the crane in hand, or stow it. A D swing it, W S reach"],
		["Y", "Beside the quay, or anywhere in Creative: change boat (tug, sailboat, skiff, speedboat, jet ski, mini-sub, seaplane, as learned)"],
		["Enter", "Put down a chest where you stand; beside one, fill it from the bag or empty it back"],
		["O", "Near another player: challenge them to a race, or say yes to theirs; I says no"],
		["R", "Eat"],
		["T", "Stow the bag at the harbour"],
		["B", "Bag and kit"],
		["1 2 3", "Answer a card"],
		["Escape", "Close a list"],
	];

	const COLONIST_TOUCH: [string, string][] = [
		["Stick", "Walk; on the tug, the wheel and throttle"],
		["Drag", "Look"],
		["The list by the stick", "What can be done here: tap one"],
	];
	const TOWN = ["Power reaches 3 decks from Solar or a Port; Streets carry it further", "Docks on the town's edge keep the Harbour clear", "Each anchor holds 4 platforms: a town with too few drifts", "Mining beside Fish or a House is bad", "Reach Country to win"];
	onSheet("help", (open) => {
		if (!open) return;
		const game = app.game;
		const colonist = game?.colonist ?? false;
		const extra = game as unknown as Record<string, unknown> | null;
		const more: [string, string][] = [];
		if (FAKE || typeof extra?.chart === "function") more.push(["M", "Map"]);
		if (FAKE || typeof extra?.tech === "function") more.push(["Tab", colonist ? "Tech" : "Research"]);
		if (FAKE || typeof extra?.journal === "function") more.push(["U", "Journal"]);
		more.push(["?", "This list"], ["P", "Menu"]);
		const keys = touch() ? (colonist ? COLONIST_TOUCH : MAYOR_TOUCH) : [...(colonist ? COLONIST : MAYOR), ...more];
		$("[data-help-view]").textContent = colonist ? "On foot" : "From above";
		$("[data-help-keys]").innerHTML = keys.map(([key, does]) => `<div><dt>${key}</dt><dd>${does}</dd></div>`).join("");
		$("[data-help-notes]").innerHTML = (colonist ? ["The hand takes what you look at: the mark turns over it and the list names it", "Half of what is carried is lost with a life; the store is safe", "A lit torch keeps the island's night off; it burns out", "Sleep in the bunk brings the morning"] : TOWN).map((line) => `<span>${line}</span>`).join("");
	});
})();
