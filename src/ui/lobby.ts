/**
 * The start screen's lists. Other worlds: once a world is saved in this browser, the worlds saved here, each its own
 * sea, with the one in use marked; another is named and made. Multiplayer: who else is on this network now (when the
 * game is served by the relay, scripts/net/serve.mjs), what each is doing, and the name the others will see over you.
 * And, on the step that asks what you look like, the looks by number: the one chosen stands on the quay behind.
 */
import type { Net } from "../game/net";
import { LOOKS, lookOf } from "../game/skins";
import { prefs, remember } from "./app";

const SAVE_PREFIX = "free-at-sea:save:12";
/** The worlds saved in this browser: their slot names, "" being the first world. */
export const savedWorlds = (): string[] => {
	const slots = new Set<string>();
	for (let n = 0; n < localStorage.length; n++) {
		const key = localStorage.key(n);
		if (key?.startsWith(SAVE_PREFIX)) slots.add(key.slice(SAVE_PREFIX.length));
	}
	return [...slots].sort((a, b) => (a === "" ? -1 : b === "" ? 1 : a.localeCompare(b)));
};
/** A world's name as the list shows it. */
export const worldName = (slot: string) => (slot === "" ? "First world" : slot.replace(/[-_]+/g, " "));
/** The address of a world: this page, with its slot. */
const worldUrl = (slot: string) => {
	const query = new URLSearchParams(location.search);
	if (slot) query.set("slot", slot);
	else query.delete("slot");
	const text = query.toString();
	return `${location.pathname}${text ? `?${text}` : ""}`;
};
/** A slot from what was typed: letters, digits, dashes. */
export const slotFrom = (typed: string) =>
	typed
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 24);

export const createLobby = (net: Net, into: HTMLElement, who: HTMLElement, onLook: (id: string) => void = () => {}) => {
	const current = new URLSearchParams(location.search).get("slot") ?? "";
	const root = document.createElement("div");
	root.className = "lobby";
	root.innerHTML = `
		<p class="lobby-row" data-other-worlds hidden><span class="lobby-head">Other worlds</span><span data-worlds></span><button type="button" data-world-new>Another world</button></p>
		<p class="lobby-row" data-world-naming hidden><input type="text" data-world-name maxlength="24" placeholder="Name it" aria-label="The new world's name" /><button type="button" data-world-make>Make</button></p>
		<p class="lobby-row" data-lobby-net hidden><span class="lobby-head">Multiplayer</span><span data-lobby-people></span></p>
		<p class="lobby-row" data-lobby-me hidden><span class="lobby-head">Your name</span><input type="text" data-player maxlength="20" aria-label="The name others see over you" /></p>`;
	into.append(root);
	const cast = document.createElement("div");
	cast.className = "lobby";
	cast.innerHTML = `<p class="lobby-row"><span class="lobby-head">Look</span><span data-looks role="radiogroup" aria-label="Look"></span></p>`;
	who.append(cast);
	const q = <T extends Element>(sel: string) => (root.querySelector(sel) ?? cast.querySelector(sel)) as T;

	const worlds = q<HTMLElement>("[data-worlds]");
	const drawWorlds = () => {
		const list = savedWorlds();
		// Until something is saved there is one world, this one, and nothing to choose between.
		q<HTMLElement>("[data-other-worlds]").hidden = list.length === 0;
		if (!list.includes(current)) list.push(current);
		worlds.replaceChildren(
			...list.map((slot) => {
				const button = document.createElement("button");
				button.type = "button";
				button.textContent = worldName(slot);
				button.setAttribute("aria-pressed", String(slot === current));
				button.addEventListener("click", () => {
					if (slot !== current) location.href = worldUrl(slot);
				});
				return button;
			}),
		);
	};
	drawWorlds();
	q<HTMLButtonElement>("[data-world-new]").addEventListener("click", () => {
		q<HTMLElement>("[data-world-naming]").hidden = false;
		q<HTMLInputElement>("[data-world-name]").focus();
	});
	const make = () => {
		const slot = slotFrom(q<HTMLInputElement>("[data-world-name]").value);
		if (slot) location.href = worldUrl(slot);
	};
	q<HTMLButtonElement>("[data-world-make]").addEventListener("click", make);
	q<HTMLInputElement>("[data-world-name]").addEventListener("keydown", (event) => {
		event.stopPropagation();
		if (event.key === "Enter") make();
	});

	// What you look like: each look by its number, the one chosen marked; a new game starts in it, and the others see it.
	const looks = q<HTMLElement>("[data-looks]");
	const drawLooks = () =>
		looks.replaceChildren(
			...LOOKS.map((look, n) => {
				const button = document.createElement("button");
				button.type = "button";
				button.textContent = String(n + 1);
				button.setAttribute("aria-label", `Look ${n + 1}`);
				button.dataset.look = look.id;
				button.setAttribute("aria-pressed", String(look.id === lookOf(prefs.skin).id));
				button.addEventListener("click", () => {
					prefs.skin = look.id;
					remember();
					drawLooks();
					onLook(look.id);
				});
				return button;
			}),
		);
	drawLooks();
	const player = q<HTMLInputElement>("[data-player]");
	player.value = prefs.player ?? "";
	player.addEventListener("keydown", (event) => event.stopPropagation());
	player.addEventListener("change", () => {
		prefs.player = player.value.trim().slice(0, 20) || undefined;
		remember();
	});

	const people = q<HTMLElement>("[data-lobby-people]");
	const drawPeople = () => {
		const on = net.connected();
		q<HTMLElement>("[data-lobby-net]").hidden = !on;
		q<HTMLElement>("[data-lobby-me]").hidden = !on;
		if (!on) return;
		const others = net.peers();
		const words = others.length ? others.map((p) => `${p.name} · ${p.playing === false ? "choosing" : p.vessel ? "on the water" : "ashore"}`) : ["Nobody else yet: whoever opens this address joins you"];
		if (people.textContent !== words.join("   ")) {
			people.replaceChildren(
				...words.map((line) => {
					const span = document.createElement("span");
					span.textContent = line;
					return span;
				}),
			);
		}
	};
	const timer = window.setInterval(drawPeople, 700);
	drawPeople();
	return {
		dispose() {
			clearInterval(timer);
			root.remove();
			cast.remove();
		},
	};
};
