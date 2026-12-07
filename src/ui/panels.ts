/**
 * The corner's lists: Town Hall, Sea, Fleet, Bases, Bag, and for a Colonist the Town's own readouts. One is open at a
 * time, each under its title with a Close beside it; Escape shuts whichever is open and gives the keyboard back.
 */
import { fmt, policyLines, taxLines } from "../game/economy";
import type { ItemId } from "../game/survive";
import { effects, GOVERNMENTS, LAWS, shown as metresOf, TAX_STEP } from "../game/world";
import { $, app, audio, body, esc, signed as sign } from "./app";
import { kitOf } from "./fake";
import { ui } from "./hud";
import { tour } from "./tour";

const PANELS = ["hall", "sea", "fleet", "bases", "bag", "town"] as const;
export type PanelName = (typeof PANELS)[number];
const signed = (v: number) => sign(v, fmt);
const inner = (el: HTMLElement) => el.querySelector<HTMLElement>("[data-body]") as HTMLElement;
let opener: HTMLElement | null = null;

/** Opens one list and shuts the rest; asked for the one already open, it shuts it. Null shuts them all. */
export const panel = (name: PanelName | null, toggle = true) => {
	let shown: PanelName | null = null;
	for (const other of PANELS) {
		const el = $(`[data-${other}]`);
		const on = other === name && (!toggle || el.hidden);
		el.hidden = !on;
		$(`[data-${other}-open]`).setAttribute("aria-expanded", String(on));
		if (on) shown = other;
	}
	if (shown) body.dataset.panel = shown;
	else delete body.dataset.panel;
	ui.tip(null);
	return shown !== null;
};
export const panelOpen = () => body.dataset.panel ?? null;

/** Shuts the open list and hands the keyboard back to the word that opened it. */
export const closePanel = () => {
	if (!panelOpen()) return false;
	panel(null);
	opener?.focus({ preventScroll: true });
	opener?.blur();
	return true;
};

const opens = (name: PanelName, then: (shown: boolean) => void) => {
	const word = $<HTMLButtonElement>(`[data-${name}-open]`);
	const toggle = () => {
		const shown = panel(name);
		audio.ui();
		if (shown) opener = word;
		then(shown);
	};
	word.addEventListener("click", toggle);
	return toggle;
};

for (const close of document.querySelectorAll("[data-panel-close]"))
	close.addEventListener("click", () => {
		closePanel();
		audio.ui();
	});

/** Town Hall: the tax, how the town is run, and its laws. */
(() => {
	const el = $("[data-hall]");
	const into = inner(el);
	const LABELS = { tax: "Tax", fishTax: "Fish tax", mineTax: "Mining tax" } as const;
	/** The numbers under each rate: what it brings now, and what a step down or up would bring and do. They change as the town does, so only they are rewritten while the list is open. */
	const figures = () => {
		const game = app.game;
		if (!game || el.hidden) return;
		const town = game.town();
		const sting = GOVERNMENTS.find((g) => g.id === town.government)?.sting ?? 1;
		const taxes = game.taxes();
		const put = (selector: string, text: string) => {
			const node = into.querySelector<HTMLElement>(selector);
			if (node && node.textContent !== text) node.textContent = text;
		};
		put("[data-takings]", `Taxes ${fmt(taxes.income)} / shift${taxes.upkeep ? ` · Laws −${taxes.upkeep}` : ""}`);
		put("[data-unrest]", [taxes.unrest < -0.05 ? `Tax changes: mood ${signed(taxes.unrest)}` : "", taxes.wait ? `A change in the next ${taxes.wait} s: mood −${fmt(taxes.penalty)}` : ""].filter(Boolean).join(" · "));
		for (const row of taxes.rows) {
			const told = (step: typeof row.up, word: string) =>
				step ? [`${word} ${step.rate}%`, `${fmt(step.income)} / shift`, Math.abs(step.mood) >= 0.05 ? `Mood ${signed(step.mood)}` : "", step.unrest ? `Too soon ${signed(step.unrest)}` : "", step.sad !== taxes.sad ? `${step.sad} sad` : ""].filter(Boolean).join(" · ") : "";
			put(`[data-yield="${row.key}"] [data-now]`, `Now ${fmt(row.income)} / shift`);
			put(`[data-yield="${row.key}"] [data-down]`, told(row.down, "At"));
			put(`[data-yield="${row.key}"] [data-up]`, told(row.up, "At"));
			const about = [...taxLines(row.key, sting), row.key === "tax" ? `One hand harvest pays ${fmt(taxes.harvest)} on top` : "", `A change within ${taxes.rest} s of the last decision: mood −${fmt(taxes.penalty)} for a while`, "Steps a few seconds apart are one decision"].filter(Boolean).join("|");
			const line = into.querySelector<HTMLElement>(`[data-rate="${row.key}"]`);
			if (line && line.dataset.about !== about) line.dataset.about = about;
		}
	};
	const paint = () => {
		const game = app.game;
		if (!game) return;
		const town = game.town();
		const rate = (key: "tax" | "fishTax" | "mineTax", value: number) =>
			`<div class="stepper" data-rate="${key}" data-about-title="${LABELS[key]} ${value}%"><span>${LABELS[key]}</span><button type="button" data-tax="${key}" data-by="-1" aria-label="Lower ${LABELS[key]}">−</button><b>${value}%</b><button type="button" data-tax="${key}" data-by="1" aria-label="Raise ${LABELS[key]}">+</button></div>
			<p class="note" data-yield="${key}"><span data-now></span><span data-down></span><span data-up></span></p>`;
		const rule = GOVERNMENTS.find((g) => g.id === town.government);
		const kept = document.activeElement instanceof HTMLElement && into.contains(document.activeElement) ? document.activeElement.dataset : null;
		into.innerHTML = `
			<h3>Government</h3>
			<p class="line" data-about-title="${esc(rule?.label ?? "")}" data-about="${esc(rule ? policyLines(rule).join("|") : "")}"><b>${esc(rule?.label ?? "")}</b></p>
			<p class="note"><span>${esc(rule ? effects(rule) : "")}</span></p>
			<h3>Taxes</h3>
			<p class="note"><span data-takings></span><span class="warn" data-unrest></span></p>
			${rate("tax", town.tax)}${rate("fishTax", town.fishTax)}${rate("mineTax", town.mineTax)}
			${
				town.lawless
					? ""
					: `<h3>Laws</h3><div class="set">${LAWS.map((law) => {
							const on = town.laws.includes(law.id);
							return `<button type="button" data-law="${law.id}" data-about-title="${esc(law.label)}" data-about="${esc([...policyLines(law), on ? "In force: tap to repeal" : "Tap to pass"].join("|"))}" aria-pressed="${on}">${esc(law.label)}<small>${on ? "In force · " : ""}${esc(effects(law))}</small></button>`;
						}).join("")}</div>`
			}`;
		// The button that was pressed keeps the keyboard through the redraw.
		if (kept) into.querySelector<HTMLElement>(kept.tax ? `[data-tax="${kept.tax}"][data-by="${kept.by}"]` : `[data-law="${kept.law}"]`)?.focus();
		figures();
	};
	into.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
		const game = app.game;
		if (!button || !game) return;
		const { tax, by, law } = button.dataset;
		const town = game.town();
		if (tax === "tax" || tax === "fishTax" || tax === "mineTax") game.setTax(tax, town[tax] + Number(by) * TAX_STEP);
		if (law) game.toggleLaw(law);
		audio.ui();
		paint();
	});
	opens("hall", (shown) => {
		paint();
		if (shown) tour.did("hall");
	});
	setInterval(figures, 500);
})();

/** The fleet: every tug and what it is doing, and the yard's orders, which can be cancelled, moved to the front or given a tug. */
(() => {
	const el = $("[data-fleet]");
	const into = inner(el);
	const DOING: Record<string, string> = { idle: "Idle", yours: "Yours", fetching: "Fetching", waiting: "Waiting by", towing: "Towing" };
	let built = "?";
	const paint = () => {
		const game = app.game;
		if (!game || el.hidden) return;
		const fleet = game.fleet();
		const free = fleet.tugs.filter((tug) => tug.free).slice(0, 6);
		const doing = (tug: (typeof fleet.tugs)[number]) => (tug.order < 0 ? (DOING[tug.doing] ?? "") : `${DOING[tug.doing] ?? ""} ${tug.queue}${tug.doing === "waiting" ? "" : ` to ${tug.berth}`}`);
		const phase = (order: (typeof fleet.orders)[number]) => (order.phase === "building" ? `Building ${order.left} s` : `${order.phase[0]?.toUpperCase()}${order.phase.slice(1)}`) + (order.tug >= 0 ? ` · Tug ${order.tug + 1}` : "");
		// The rows are rebuilt only when what they offer changes; the words that tick are rewritten in place.
		const key = JSON.stringify([fleet.tugs.length, free.map((tug) => tug.n), fleet.orders.map((order) => [order.i, order.refund, order.open, order.urgent, order.tug])]);
		if (key !== built) {
			built = key;
			into.innerHTML = `
				<h3>Tugs</h3>
				<div class="rows">${fleet.tugs.map((tug) => `<p class="line"><span>Tug ${tug.n + 1}</span><b data-tug="${tug.n}"></b></p>`).join("")}</div>
				<h3>Orders</h3>
				<div class="rows">${
					fleet.orders.length
						? fleet.orders
								.map(
									(order) => `<p class="line"><span>${order.queue} · ${order.kind} · ${order.berth}</span><b data-order="${order.i}"></b><span class="acts">${[
										order.open && order.queue > 1 ? `<button type="button" data-front="${order.i}" data-about-title="First" data-about="The next idle tug takes this order before any other">First</button>` : "",
										...(order.open ? free.filter((tug) => tug.n !== order.tug).map((tug) => `<button type="button" data-send="${tug.n}" data-to="${order.i}" data-about-title="Tug ${tug.n + 1}" data-about="Sends this tug to this order|It waits by a platform the yard has not finished">Tug ${tug.n + 1}</button>`) : []),
										order.refund !== null ? `<button type="button" data-cancel="${order.i}" data-about-title="Cancel" data-about="Scraps the platform and frees its berth|All of the price back while it is building, half after">Cancel${order.refund ? ` +${order.refund}` : ""}</button>` : "",
									].join("")}</span></p>`,
								)
								.join("")
						: '<p class="line"><span>No orders</span></p>'
				}</div>`;
		}
		const put = (selector: string, text: string) => {
			const node = into.querySelector<HTMLElement>(selector);
			if (node && node.textContent !== text) node.textContent = text;
		};
		for (const tug of fleet.tugs) put(`[data-tug="${tug.n}"]`, doing(tug));
		for (const order of fleet.orders) put(`[data-order="${order.i}"]`, phase(order));
	};
	into.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
		const game = app.game;
		if (!button || !game) return;
		const { front, send, to, cancel } = button.dataset;
		if (front) game.frontOrder(Number(front));
		if (send && to && !game.sendTug(Number(send), Number(to))) audio.deny();
		if (cancel) game.cancelOrder(Number(cancel));
		ui.tip(null);
		paint();
	});
	opens("fleet", () => {
		built = "?";
		paint();
	});
	setInterval(paint, 300);
})();

/** The sea: what holds the town, how high the waves run, and the weather. */
(() => {
	const el = $("[data-sea]");
	const into = inner(el);
	const KINDS = [null, "Clear", "Windy", "Storm"] as const;
	const WEATHERS: Record<string, string> = {
		auto: "The weather follows the climate",
		Clear: "Holds the weather clear|Solar at full",
		Windy: "Holds a wind|A rougher sea|Wind turbines ×1.5",
		Storm: "Holds a storm|Solar halved · wind turbines ×2|Mood −7 · crops grow 40% slower",
	};
	const paint = () => {
		const game = app.game;
		if (!game) return;
		const sea = game.sea();
		const hold = game.anchors();
		const state = hold.state === "Anchored" || hold.state === "Aground" ? hold.state : `${hold.state} · ${(Math.round(hold.knots * 100) / 100).toFixed(2)} kn ${hold.point}`;
		const kept = document.activeElement instanceof HTMLElement && into.contains(document.activeElement) ? document.activeElement.dataset : null;
		into.innerHTML = `
			<h3>Anchors</h3>
			<div class="rows">
				<p class="line" data-about-title="Drift" data-about="An unanchored town goes with the current|Each anchor down holds 4 platforms, each Foundation 8|Short of hold, it drags at half the current for the share it is short|The water under the town sets its fish, ore, soil and shelter"><span>${state}</span><b>Hold ${hold.hold} / ${hold.need}</b><span class="acts">
					${hold.anchors ? `<button type="button" data-anchors="${hold.up ? "down" : "up"}" data-about-title="${hold.up ? "Drop anchors" : "Haul up anchors"}" data-about="${hold.up ? "Lets every anchor go where the town lies now" : "Hauls every anchor up: the town goes with the current|Foundations stay where they are"}">${hold.up ? "Drop anchors" : "Haul up"}</button>` : ""}
					${hold.room ? `<button type="button" data-anchor-add data-about-title="Anchor" data-about="One more anchor, under the first deck nothing holds|Holds 4 platforms">Anchor${hold.cost ? ` · ${hold.cost}` : ""}</button>` : ""}
				</span></p>
			</div>
			<h3>Waves</h3>
			<div class="stepper" data-about-title="Waves" data-about="Wave height against the climate's own|Changes how the sea looks and sounds, nothing else"><span>Height</span><button type="button" data-waves="-1" aria-label="Lower waves">−</button><b>${Math.round(sea.waves * 100)}%</b><button type="button" data-waves="1" aria-label="Raise waves">+</button></div>
			<h3>Weather</h3>
			<div class="set">${KINDS.map((kind) => `<button type="button" data-weather="${kind ?? "auto"}" data-about-title="${kind ?? "As it comes"}" data-about="${WEATHERS[kind ?? "auto"]}" aria-pressed="${sea.weather === kind}">${kind ?? "As it comes"}${sea.weather === kind ? `<small>${kind ? "Held" : "Chosen"}</small>` : ""}</button>`).join("")}</div>`;
		if (kept) into.querySelector<HTMLElement>(kept.waves ? `[data-waves="${kept.waves}"]` : kept.weather ? `[data-weather="${kept.weather}"]` : "[data-anchors], [data-anchor-add]")?.focus();
	};
	into.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
		const game = app.game;
		if (!button || !game) return;
		const { waves, weather, anchors } = button.dataset;
		if (anchors) game.setAnchors(anchors === "down");
		if ("anchorAdd" in button.dataset && !game.addAnchor()) audio.deny();
		ui.tip(null);
		if (waves) game.setWaves(game.sea().waves + Number(waves) * 0.25);
		if (weather) game.setWeather(weather === "auto" ? null : (weather as "Clear" | "Windy" | "Storm"));
		audio.ui();
		paint();
	});
	opens("sea", paint);
	// The drift changes as the town moves: the line is kept up to date while the list is open.
	let shown = "";
	setInterval(() => {
		const game = app.game;
		if (!game || el.hidden) return;
		const hold = game.anchors();
		const key = `${hold.state}${Math.round(hold.knots * 100)}${hold.point}${hold.hold}${hold.need}${hold.up}${hold.room}${hold.cost}`;
		if (key !== shown && !into.querySelector(":hover, :focus")) {
			shown = key;
			paint();
		}
	}, 500);
})();

/** Bases: every base with what it makes and needs, the lanes between them, and the sites still open. */
(() => {
	const el = $("[data-bases]");
	const into = inner(el);
	let built = "";
	const paint = () => {
		const game = app.game;
		if (!game || el.hidden) return;
		const view = game.bases();
		const open = view.sites.filter((site) => !site.taken);
		const html = `
			<h3>Bases</h3>
			<div class="rows">${view.bases
				.map(
					(base) => `<p class="line" data-about-title="${esc(base.name)}" data-about="${esc([`Good for: ${base.good}`, base.active ? "You are here" : `${metresOf(base.far)} m away`, base.anchored ? "Anchored" : "Not held: it drifts while you are there", base.lanes.length ? `Lanes to: ${base.lanes.map((k) => view.bases[k]?.name).join(", ")}` : "No lanes"].join("|"))}"><span>${esc(base.name)} · ${esc(base.good)}${base.active ? " · Here" : ""}</span><b>${base.residents} residents · ${base.platforms} platforms</b><span class="acts">${[
						base.active ? "" : `<button type="button" data-go="${base.n}" data-about-title="Go to ${esc(base.name)}" data-about="Saves this base and takes the view to that one|This one carries on from what it last made">Go to</button>`,
						...base.connect.map((lane) => `<button type="button" data-lane="${base.n}" data-to="${lane.to}" ${lane.why ? "data-dear" : ""} data-about-title="Lane to ${esc(lane.name)}" data-about="${esc([lane.why, "A shipping lane between the two", "Each shift it carries spare power and food to the end that is short", "Ore goes to the end with a Factory; goods to the end whose ports have room"].filter(Boolean).join("|"))}">Lane to ${esc(lane.name)}${lane.cost ? ` · ${lane.cost}` : ""}</button>`),
					].join("")}</span></p>
					<p class="note"><span>${base.makes.length ? `Makes ${base.makes.join(" · ")}` : "Makes nothing yet"}</span><span class="${base.needs.length ? "warn" : ""}">${base.needs.length ? `Needs ${base.needs.join(" · ")}` : ""}</span><span>${base.brought.length ? `Lanes bring ${base.brought.join(" · ")}` : ""}</span></p>`,
				)
				.join("")}</div>
			${
				open.length
					? `<h3>Open sites</h3><div class="rows">${open
							.map(
								(site) =>
									`<p class="line" data-about-title="Site ${site.n + 1}" data-about="${esc([site.why, ...site.lines, "A new base is a quay, one deck and one anchor"].filter(Boolean).join("|"))}"><span>Site ${site.n + 1} · ${esc(site.good)}</span><b>${metresOf(site.far)} m</b><span class="acts"><button type="button" data-found="${site.n}" ${site.why ? "data-dear" : ""}>Found${site.cost ? ` · ${site.cost}` : ""}</button></span></p>`,
							)
							.join("")}</div>`
					: ""
			}`;
		if (html === built || into.querySelector(":hover")) return;
		built = html;
		into.innerHTML = html;
	};
	into.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
		const game = app.game;
		if (!button || !game) return;
		const { go, lane, to, found } = button.dataset;
		ui.tip(null);
		if (go) app.goTo?.(Number(go));
		if (lane && to) game.connect(Number(lane), Number(to));
		if (found) {
			const made = game.found(Number(found));
			if (made >= 0) app.goTo?.(made);
		}
		built = "";
		into.innerHTML = "";
		paint();
	});
	opens("bases", () => {
		built = "";
		paint();
	});
	setInterval(paint, 600);
})();

/** The bag: what is carried and what is stowed, each with what can be done with it here; and the kit, what is worn, held and fitted. */
(() => {
	const el = $("[data-bag]");
	const into = inner(el);
	let built = "";
	const bar = (left: number) => `<span class="bar" role="img" aria-label="${Math.round(left * 100)}% left"><i style="width:${Math.round(Math.min(1, Math.max(0, left)) * 100)}%"></i></span>`;
	const paint = () => {
		const game = app.game;
		if (!game || el.hidden) return;
		if (!game.colonist) return void panel(null);
		const bag = game.bag();
		const kit = kitOf(game);
		const html = `<h3>${esc(bag.name)}</h3>
			<p class="note"><span>Bag ${bag.count} / ${bag.limit} · Store ${bag.stored}</span><span>${bag.harbour ? "At the harbour: stow, sell, eat from the store" : "Stow and sell at a Port or a Dock"}</span></p>
			<div class="rows">${
				bag.rows.length
					? bag.rows
							.map(
								(row) =>
									`<p class="line"><span>${esc(row.label)}${row.stored ? ` · ${row.stored} stowed` : ""}</span><b>${row.carried}</b><span class="acts">${row.food ? `<button type="button" data-item="${row.id}" data-do="eat" ${row.carried || (bag.harbour && row.stored) ? "" : "data-dear"}>Eat · ${row.food}</button>` : ""}${bag.credits ? `<button type="button" data-item="${row.id}" data-do="sell" ${bag.harbour ? "" : "data-dear"}>Sell 1 · ${row.price}</button><button type="button" data-item="${row.id}" data-do="sellAll" ${bag.harbour ? "" : "data-dear"}>All · ${row.price * (row.carried + row.stored)}</button>` : ""}</span></p>`,
							)
							.join("")
					: '<p class="line"><span>Nothing yet: swim, dive and gather</span></p>'
			}${bag.cans.map((can) => `<p class="line" data-can><span>${esc(can.label)}</span><b>${can.n}</b><span class="acts"></span></p>`).join("")}</div>${bag.quayFuel ? `<p class="note" data-quay-fuel><span>Fuel at the quay: ${esc(bag.quayFuel)}</span></p>` : ""}${bag.harbour && bag.count ? '<p class="acts"><button type="button" data-stow>Stow the bag</button></p>' : ""}${
				kit
					? `<h3>Worn</h3><div class="rows">${kit.worn
							.map(
								(slot) =>
									`<p class="line"><span>${esc(slot.slot)}</span>${slot.id ? `<b>${esc(slot.name)}</b>` : "<span>Nothing</span>"}<span class="acts">${slot.id ? `<button type="button" data-wear="${esc(slot.id)}" data-on="0">Remove</button>` : ""}</span></p>${slot.id && slot.does ? `<p class="note"><span>${esc(slot.does)}</span></p>` : ""}`,
							)
							.join("")}</div>
						${kit.spare?.length ? `<h3>Spare</h3><div class="rows">${kit.spare.map((gear) => `<p class="line"><span>${esc(gear.slot)}</span><b>${esc(gear.name)}</b><span class="acts"><button type="button" data-wear="${esc(gear.id)}" data-on="1">Wear</button></span></p>${gear.does ? `<p class="note"><span>${esc(gear.does)}</span></p>` : ""}`).join("")}</div>` : ""}
						<h3>Tools</h3><div class="rows">${
							kit.tools.length
								? kit.tools
										.map(
											(tool) =>
												`<p class="line"><span>${esc(tool.name)}${tool.held ? " · In hand" : ""}</span>${tool.left <= 1 ? bar(tool.left) : `<b>${Math.round(tool.left)}</b>`}<span class="acts"><button type="button" data-hold="${tool.held ? "" : esc(tool.id)}">${tool.held ? "Put away" : "Hold"}</button></span></p><p class="note"><span>${esc(tool.does)}</span></p>`,
										)
										.join("")
								: '<p class="line"><span>No tools yet</span></p>'
						}</div>
						${kit.fittings.length ? `<h3>Boat</h3><div class="rows">${kit.fittings.map((fitting) => `<p class="line"><span>${esc(fitting.name)}</span><b>${fitting.fitted ? "Fitted" : "Not fitted"}</b></p><p class="note"><span>${esc(fitting.does)}</span></p>`).join("")}</div>` : ""}`
					: ""
			}`;
		if (html === built) return;
		built = html;
		const kept = document.activeElement instanceof HTMLElement && into.contains(document.activeElement) ? document.activeElement.dataset : null;
		into.innerHTML = html;
		if (kept?.item) into.querySelector<HTMLElement>(`[data-item="${kept.item}"][data-do="${kept.do}"]`)?.focus();
	};
	into.addEventListener("click", (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>("button");
		const game = app.game;
		if (!button || !game) return;
		const { item, do: what, wear, on, hold } = button.dataset;
		if (button.hasAttribute("data-stow")) game.act("stow");
		else if (item && (what === "eat" || what === "sell" || what === "sellAll")) game.useItem(item as ItemId, what);
		else if (wear) kitOf(game)?.wearItem(wear, on === "1");
		else if (hold !== undefined) kitOf(game)?.holdTool(hold || null);
		audio.ui();
		paint();
	});
	const toggle = opens("bag", (shown) => {
		built = "";
		paint();
		if (shown) tour.did("bag");
	});
	app.bagToggle = toggle;
	setInterval(paint, 300);
})();

/** A Colonist's Town: the town's readouts and its lists, which stay out of the way until asked for. */
opens("town", () => {});
$("[data-town]").addEventListener("click", (event) => {
	const to = (event.target as Element).closest<HTMLButtonElement>("[data-list]")?.dataset.list;
	if (to) $(`[data-${to}-open]`).click();
});
