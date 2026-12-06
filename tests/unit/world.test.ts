import { describe, expect, it } from "vitest";
import { extentOf } from "@/game/models";
import { SEABED } from "@/game/seabed";
import {
	BUILDS,
	CURRENT_EDGE,
	CURRENT_IN,
	DAWN,
	DAY_PARTS,
	DAY_SECONDS,
	dayAfter,
	dayLength,
	DRONE_REACH,
	DUSK,
	effects,
	fishAt,
	FIXED,
	GOVERNMENTS,
	HOUSE_HOLDS,
	inWeather,
	LAWS,
	LEVEL_WORTH,
	lookFor,
	MAPS,
	MAX_LEVEL,
	MAX_STEP,
	METRE,
	MODES,
	NIGHT,
	oreAt,
	phaseAt,
	pips,
	PLATFORMS,
	RANKS,
	secondsBetween,
	secondsInto,
	shown,
	siteAt,
	stepsOf,
	STORM,
	surveySites,
	bestSite,
	dominates,
	siteRatings,
	SITE_COLUMNS,
	TAX_MAX,
	TAX_STEP,
	UPPER_BUILDS,
	weatherAt,
	WIND,
} from "@/game/world";

const unique = (list: readonly string[]) => new Set(list).size === list.length;
const open = () => false;

describe("builds", () => {
	it("have unique ids and labels", () => {
		expect(unique([...BUILDS, ...FIXED].map((b) => b.id))).toBe(true);
		expect(unique(BUILDS.map((b) => b.label))).toBe(true);
	});

	it.each(BUILDS.map((b) => [b.id, b] as const))("%s costs something, and its numbers are sane", (_id, b) => {
		expect(b.cost).toBeGreaterThan(0);
		expect(Number.isInteger(b.jobs)).toBe(true);
		expect(b.jobs).toBeGreaterThanOrEqual(0);
		expect(b.pay).toBeGreaterThanOrEqual(0);
		expect(b.food).toBeGreaterThanOrEqual(0);
		expect(b.label.length).toBeGreaterThan(0);
		expect(b.about.length).toBeGreaterThan(0);
	});

	it("are sold only in climates that exist", () => {
		const maps = MAPS.map((m) => m.id);
		for (const b of [...BUILDS, ...SEABED]) if (b.only) expect(maps, `${b.id} only in ${b.only}`).toContain(b.only);
	});

	it("leave every climate something that makes power, food and homes", () => {
		for (const map of MAPS) {
			const here = BUILDS.filter((b) => !b.only || b.only === map.id);
			expect(here.some((b) => b.power > 0 && b.jobs === 0)).toBe(true);
			expect(here.some((b) => b.food > 0)).toBe(true);
			expect(here.some((b) => b.id === "house")).toBe(true);
		}
	});

	it.each([...BUILDS, ...FIXED].map((b) => b.id))("%s has a model at each of the three levels", (id) => {
		for (let level = 1; level <= MAX_LEVEL; level++) {
			const { height, clear } = extentOf(id, level);
			expect(Number.isFinite(height)).toBe(true);
			expect(height, `${id} level ${level} draws nothing above the deck`).toBeGreaterThan(0);
			expect(clear).toHaveLength(6);
		}
	});

	it("allow on an upper deck only real builds, and none that needs the water or the ground", () => {
		const ids = BUILDS.map((b) => b.id);
		for (const id of UPPER_BUILDS) expect(ids).toContain(id);
		for (const wet of ["fish", "farm", "mine", "port"] as const) expect(UPPER_BUILDS).not.toContain(wet);
		expect(unique([...UPPER_BUILDS])).toBe(true);
	});

	it("price platforms and seabed builds above nothing, with unique ids", () => {
		for (const p of [...PLATFORMS, ...SEABED]) expect(p.cost).toBeGreaterThan(0);
		expect(unique(PLATFORMS.map((p) => p.id))).toBe(true);
		expect(unique(SEABED.map((p) => p.id))).toBe(true);
	});
});

describe("levels", () => {
	it("are worth more each time, and hold more", () => {
		expect(LEVEL_WORTH).toHaveLength(MAX_LEVEL);
		expect(HOUSE_HOLDS).toHaveLength(MAX_LEVEL);
		expect(DRONE_REACH).toHaveLength(MAX_LEVEL);
		expect(LEVEL_WORTH[0]).toBe(1);
		for (let n = 1; n < MAX_LEVEL; n++) {
			expect(LEVEL_WORTH[n]).toBeGreaterThan(LEVEL_WORTH[n - 1] as number);
			expect(HOUSE_HOLDS[n]).toBeGreaterThan(HOUSE_HOLDS[n - 1] as number);
			expect(DRONE_REACH[n]).toBeGreaterThan(DRONE_REACH[n - 1] as number);
		}
	});
});

describe("ranks", () => {
	it("start at nothing and ask for more each time", () => {
		expect(RANKS[0]).toMatchObject({ at: 0, needs: [], goods: 0 });
		for (let n = 1; n < RANKS.length; n++) {
			expect(RANKS[n]?.at).toBeGreaterThan(RANKS[n - 1]?.at as number);
			expect(RANKS[n]?.goods).toBeGreaterThanOrEqual(RANKS[n - 1]?.goods as number);
		}
		expect(unique(RANKS.map((r) => r.label))).toBe(true);
	});

	it("ask only for builds that exist, and the last for recognition", () => {
		const known = ["fed", "powered", "watered", "content", "wired", "harbour", "recognised", "collected", "taxed"];
		const ids: string[] = BUILDS.map((b) => b.id);
		for (const rank of RANKS) for (const need of rank.needs) expect(known.includes(need) || ids.includes(need), need).toBe(true);
		expect(RANKS.at(-1)?.needs).toContain("recognised");
		expect(RANKS.slice(0, -1).every((r) => !r.needs.includes("recognised"))).toBe(true);
	});

	it("can each be reached by the difficulty goals set", () => {
		const top = RANKS.at(-1)?.at ?? 0;
		for (const mode of MODES) expect(mode.goal).toBeLessThanOrEqual(top);
	});
});

describe("modes, governments and laws", () => {
	it("have unique ids", () => {
		for (const list of [MODES, GOVERNMENTS, LAWS, MAPS]) expect(unique(list.map((x) => x.id))).toBe(true);
	});

	it("make Creative free, and nothing else", () => {
		for (const mode of MODES) {
			expect(mode.prices === 0).toBe(mode.creative);
			if (!mode.creative) {
				expect(mode.credits).toBeGreaterThan(0);
				expect(mode.wages).toBeGreaterThan(0);
				expect(mode.patience).toBeGreaterThan(0);
			}
			expect(mode.grow).toBeGreaterThan(0);
		}
	});

	it("get harder in order: fewer credits, dearer builds, less patience", () => {
		const [easy, medium, hard] = ["easy", "medium", "hard"].map((id) => MODES.find((m) => m.id === id));
		expect(easy && medium && hard).toBeTruthy();
		if (!easy || !medium || !hard) return;
		expect(easy.credits).toBeGreaterThan(medium.credits);
		expect(medium.credits).toBeGreaterThanOrEqual(hard.credits);
		expect(easy.prices).toBeLessThan(medium.prices);
		expect(medium.prices).toBeLessThan(hard.prices);
		expect(easy.patience).toBeGreaterThan(medium.patience);
		expect(medium.patience).toBeGreaterThan(hard.patience);
	});

	it("keep every multiplier positive", () => {
		for (const p of [...GOVERNMENTS, ...LAWS]) {
			expect(p.income).toBeGreaterThan(0);
			expect(p.prices).toBeGreaterThan(0);
			expect(p.upkeep).toBeGreaterThanOrEqual(0);
		}
		for (const g of GOVERNMENTS) expect(g.sting).toBeGreaterThan(0);
	});

	it("describe a policy in words that match its numbers", () => {
		expect(effects({ id: "x", label: "X", income: 0.85, mood: 0.1, prices: 1, upkeep: 0 })).toBe("Income −15% · Mood +10");
		expect(effects({ id: "x", label: "X", income: 1.2, mood: -0.02, prices: 0.9, upkeep: 3 })).toBe("Income +20% · Mood −2 · Prices −10% · Costs 3");
		expect(effects({ id: "x", label: "X", income: 1, mood: 0, prices: 1, upkeep: 0 })).toBe("");
	});

	it("step taxes evenly up to the most", () => {
		expect(TAX_MAX % TAX_STEP).toBe(0);
	});
});

describe("weather tables", () => {
	it("cover every weather, clear being the measure", () => {
		for (const table of [WIND, CURRENT_IN]) {
			expect(Object.keys(table).sort()).toEqual(["Clear", "Storm", "Windy"]);
			expect(table.Clear).toBe(1);
			expect(table.Storm).toBeGreaterThan(table.Windy);
		}
		expect(CURRENT_EDGE[1]).toBeGreaterThan(CURRENT_EDGE[0]);
	});
});

describe("the day", () => {
	it("names every part of it, in order", () => {
		const seen: string[] = [];
		for (let c = 0; c < 1; c += 0.001) {
			const phase = phaseAt(c);
			if (seen.at(-1) !== phase) seen.push(phase);
		}
		expect(seen).toEqual(["Morning", "Midday", "Afternoon", "Dusk", "Night", "Dawn"]);
		expect(phaseAt(3.5)).toBe(phaseAt(0.5));
	});

	it("opens each climate at a real time of day", () => {
		for (const map of MAPS) {
			expect(map.opens).toBeGreaterThanOrEqual(0);
			expect(map.opens).toBeLessThan(1);
		}
	});

	it("lights every moment with finite colours, and comes round to where it began", () => {
		for (const map of MAPS) {
			for (let c = -1; c <= 2; c += 0.013) {
				const { light, calm } = lookFor(map, c);
				for (const v of [...light.zenith, ...light.horizon, ...light.sun, ...light.deep, light.elevation, light.night, calm]) expect(Number.isFinite(v)).toBe(true);
			}
			const [start, end] = [lookFor(map, 0), lookFor(map, 0.999999)];
			for (let k = 0; k < 3; k++) expect(end.light.zenith[k]).toBeCloseTo(start.light.zenith[k] as number, 2);
			expect(lookFor(map, 1.25)).toEqual(lookFor(map, 0.25));
		}
	});

	it("is darkest at night", () => {
		const map = MAPS[1];
		if (!map) throw new Error("no map");
		expect(lookFor(map, 0.8).light.night).toBeGreaterThan(lookFor(map, 0.3).light.night);
	});
});

describe("sites", () => {
	it("rate fish and ore between nothing and everything", () => {
		for (let x = -150; x <= 150; x += 7.3) {
			for (let z = -150; z <= 150; z += 9.1) {
				for (const v of [fishAt(x, z), oreAt(x, z)]) {
					expect(v).toBeGreaterThanOrEqual(0);
					expect(v).toBeLessThanOrEqual(1);
				}
			}
		}
	});

	it("stay inside the bounds the survey's pips are drawn against", () => {
		for (let x = -120; x <= 120; x += 11) {
			for (let z = -120; z <= 120; z += 13) {
				for (const blocked of [open, () => true]) {
					const site = siteAt(x, z, blocked);
					expect(site.fish).toBeGreaterThanOrEqual(0.5);
					expect(site.fish).toBeLessThanOrEqual(1.8);
					expect(site.ore).toBeGreaterThanOrEqual(0.45);
					expect(site.ore).toBeLessThanOrEqual(2.1);
					expect(site.soil).toBeGreaterThanOrEqual(0.65);
					expect(site.soil).toBeLessThanOrEqual(1.65);
					expect(site.calm).toBeGreaterThanOrEqual(0.6);
					expect(site.calm).toBeLessThanOrEqual(1.3);
				}
			}
		}
	});

	it("shelter a site with land near it, and wash ore and soil into its shallows", () => {
		const [out, lee] = [siteAt(10, 10, open), siteAt(10, 10, () => true)];
		expect(lee.calm).toBe(0.6);
		expect(out.calm).toBeGreaterThanOrEqual(0.9);
		expect(lee.ore).toBeCloseTo(out.ore + 0.25);
		expect(lee.soil).toBeCloseTo(out.soil + 0.3);
		expect(lee.fish).toBe(out.fish);
	});

	it("survey six sites on open water, well apart, the same every time", () => {
		const sites = surveySites(open);
		expect(sites).toHaveLength(6);
		expect(surveySites(open)).toEqual(sites);
		for (const a of sites) for (const b of sites) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(30);
		for (const site of sites) expect(Math.hypot(site.x, site.z)).toBeLessThanOrEqual(80);
	});

	it("survey sites that are each a choice: none as good as another in everything and better in something", () => {
		// Open water, an island in the middle with a coast to the east, and a scatter of small islands.
		const seas = [open, (x: number, z: number) => Math.hypot(x, z) < 25 || x > 55, (x: number, z: number) => Math.hypot(((x + 200) % 40) - 20, ((z + 200) % 40) - 20) < 5];
		for (const sea of seas) {
			const sites = surveySites(sea);
			expect(sites.length).toBeGreaterThan(2);
			for (const a of sites) for (const b of sites) expect(a !== b && dominates(a, b), `${siteRatings(a).join()} over ${siteRatings(b).join()}`).toBe(false);
			// A column for each of the first sites to lead.
			const led = SITE_COLUMNS.filter((column) => sites.some((site) => column.of(site) === Math.max(...sites.map((s) => column.of(s)))));
			expect(led).toHaveLength(SITE_COLUMNS.length);
			for (const site of sites.slice(0, 2)) expect(SITE_COLUMNS.some((column) => column.of(site) === Math.max(...sites.map((s) => column.of(s))))).toBe(true);
			expect(bestSite(sites)).toBeGreaterThanOrEqual(0);
			expect(bestSite(sites)).toBeLessThan(sites.length);
		}
	});

	it("keep the survey a world saved before was founded from", () => {
		const old = surveySites(open, 1);
		expect(old).toHaveLength(6);
		expect(old).not.toEqual(surveySites(open));
		for (const a of old) for (const b of old) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(30);
	});

	it("open the survey on the best site all round", () => {
		const site = (fish: number, ore: number, soil: number, calm: number) => ({ x: 0, z: 0, fish, ore, soil, calm });
		// Ratings 5,1,1,1 · 3,3,2,1 · 2,2,2,3: the last two come to more, and of two that come to the same the one with no weak side.
		expect(bestSite([site(1.8, 0.45, 0.65, 1.3), site(1.15, 1.275, 0.9, 1.3), site(0.83, 0.86, 0.9, 0.95)])).toBe(2);
		expect(dominates(site(1.8, 2.1, 1.65, 0.6), site(1.8, 2.1, 1.65, 1.3))).toBe(true);
		expect(dominates(site(1.8, 0.45, 0.65, 1.3), site(0.5, 2.1, 0.65, 1.3))).toBe(false);
	});

	it("never survey a site on land or hard against it", () => {
		// An island in the middle and a coast to the east.
		const land = (x: number, z: number) => Math.hypot(x, z) < 25 || x > 55;
		const sites = surveySites(land);
		expect(sites.length).toBeGreaterThan(0);
		for (const site of sites) {
			expect(land(site.x, site.z)).toBe(false);
			for (let k = 0; k < 8; k++) expect(land(site.x + 12 * Math.cos(k * 0.785), site.z + 12 * Math.sin(k * 0.785))).toBe(false);
		}
	});

	it("find none where there is no water", () => {
		expect(surveySites(() => true)).toEqual([]);
	});

	it("rate out of five, never off the scale", () => {
		expect(pips(0.5, 0.5, 1.8)).toBe(1);
		expect(pips(1.8, 0.5, 1.8)).toBe(5);
		expect(pips(1.15, 0.5, 1.8)).toBe(3);
		expect(pips(-10, 0.5, 1.8)).toBe(1);
		expect(pips(10, 0.5, 1.8)).toBe(5);
	});
});

describe("a metre, as the player is told it", () => {
	it("is a twelfth of a world unit: a person is about 1.7 m, a deck about 21", () => {
		expect(METRE).toBe(12);
		expect(shown(0.14)).toBe(2);
		expect(0.14 * METRE).toBeCloseTo(1.68);
		expect(shown(Math.sqrt(3))).toBe(21);
	});

	it("is said in whole metres, and more coarsely the farther off", () => {
		expect(shown(0.6)).toBe(7);
		expect(shown(1.2)).toBe(14);
		expect(shown(6.3)).toBe(75);
		expect(shown(7)).toBe(85);
		expect(shown(65)).toBe(780);
		expect(shown(0)).toBe(0);
		for (const units of [0.1, 0.5, 2, 9, 40, 300]) expect(Math.abs(shown(units) - units * METRE)).toBeLessThanOrEqual(units * METRE >= 300 ? 5 : units * METRE >= 60 ? 2.5 : 0.5);
	});
});

describe("the day's shape", () => {
	it("is the same turn of the sky for both, with dusk before night before dawn", () => {
		expect(DUSK).toBeLessThan(NIGHT);
		expect(NIGHT).toBeLessThan(DAWN);
		for (const shape of ["mayor", "colonist"] as const) {
			const parts = DAY_PARTS[shape];
			expect(parts[0][0]).toBe(0);
			expect(parts.at(-1)?.[1]).toBe(1);
			parts.forEach(([from], n) => expect(from).toBe(n ? parts[n - 1]?.[1] : 0));
		}
	});

	it("leaves a Mayor's day as it was: 210 seconds, turning evenly", () => {
		expect(dayLength("mayor")).toBeCloseTo(DAY_SECONDS);
		for (const c of [0.1, 0.5, 0.65, 0.8, 0.95]) {
			expect(secondsInto(c, "mayor")).toBeCloseTo(c * DAY_SECONDS);
			expect(dayAfter(c, 7, "mayor")).toBeCloseTo(c + 7 / DAY_SECONDS);
		}
	});

	it("gives a Colonist a dusk of 50 s and a night of 130 s, with the daylight as long as it was", () => {
		expect(secondsInto(DUSK, "colonist")).toBeCloseTo(DUSK * DAY_SECONDS);
		expect(secondsBetween(DUSK, NIGHT, "colonist")).toBeCloseTo(50);
		expect(secondsBetween(NIGHT, DAWN, "colonist")).toBeCloseTo(130);
		expect(dayLength("colonist")).toBeCloseTo(126 + 50 + 130 + 20);
		// The night is more than a third of the day, where it was a fifth.
		expect(130 / dayLength("colonist")).toBeGreaterThan(0.38);
	});

	it("moves on by real seconds, through the parts and over the turn of the day", () => {
		for (const shape of ["mayor", "colonist"] as const) {
			let c = 0;
			let seconds = 0;
			while (c < 1) {
				c = dayAfter(c, 0.1, shape);
				seconds += 0.1;
			}
			expect(seconds).toBeCloseTo(dayLength(shape), 0);
			// One long step lands where many short ones do.
			let fine = 0.55;
			for (let n = 0; n < 900; n++) fine = dayAfter(fine, 0.1, shape);
			expect(dayAfter(0.55, 90, shape)).toBeCloseTo(fine, 6);
		}
		expect(dayAfter(DUSK, 50, "colonist")).toBeCloseTo(NIGHT);
		expect(dayAfter(NIGHT, 65, "colonist")).toBeCloseTo((NIGHT + DAWN) / 2);
		expect(dayAfter(0.99, 30, "colonist")).toBeGreaterThan(1);
	});

	it("says how long a sleep is: from any hour to the next morning", () => {
		expect(secondsBetween(NIGHT, 1.03, "colonist")).toBeCloseTo(130 + 20 + 0.03 * DAY_SECONDS);
		expect(secondsBetween(0.55, 1.03, "mayor")).toBeCloseTo(0.48 * DAY_SECONDS);
	});
});

describe("a long frame", () => {
	it("is taken in steps no longer than the longest allowed, that add up to it", () => {
		expect(stepsOf(0)).toEqual([]);
		expect(stepsOf(-1)).toEqual([]);
		expect(stepsOf(0.016)).toEqual([0.016]);
		expect(stepsOf(MAX_STEP)).toEqual([MAX_STEP]);
		for (const dt of [0.25, 1, 5, 44.44]) {
			const steps = stepsOf(dt);
			expect(Math.max(...steps)).toBeLessThanOrEqual(MAX_STEP + 1e-9);
			expect(steps.reduce((sum, step) => sum + step, 0)).toBeCloseTo(dt);
		}
		expect(stepsOf(1, 0.02)).toHaveLength(50);
	});
});

describe("a storm, for a colonist", () => {
	it("costs something of everything, and wind half of it", () => {
		for (const [key, factor] of Object.entries(STORM)) {
			if (key === "bold") expect(factor).toBeGreaterThan(1);
			else expect(factor, key).toBeLessThan(1);
			expect(inWeather(factor, "Clear")).toBe(1);
			expect(inWeather(factor, "Storm")).toBeCloseTo(factor);
			expect(inWeather(factor, "Windy")).toBeCloseTo((1 + factor) / 2);
		}
	});
});

describe("the weather by region", () => {
	const share = (storms: number, kind: string, t = 0) => {
		let n = 0;
		for (let x = -400; x < 400; x += 9) for (let z = -400; z < 400; z += 9) if (weatherAt(x, z, t, storms) === kind) n++;
		return n / (89 * 89);
	};
	it("is the same for the same place and time, and differs across the sea", () => {
		expect(weatherAt(12, -40, 300, 0.2)).toBe(weatherAt(12, -40, 300, 0.2));
		const seen = new Set<string>();
		for (let x = -400; x < 400; x += 20) seen.add(weatherAt(x, 0, 0, 0.2));
		expect(seen.size).toBe(3);
	});
	it("has more storms on a stormier map, and storms are the rarest", () => {
		expect(share(0.25, "Storm")).toBeGreaterThan(share(0.05, "Storm"));
		expect(share(0.15, "Storm")).toBeLessThan(share(0.15, "Clear"));
		expect(share(0.15, "Storm")).toBeGreaterThan(0.02);
	});
	it("moves on: a place's weather changes over a few minutes", () => {
		let changed = 0;
		for (let x = -200; x < 200; x += 13) if (weatherAt(x, 30, 0, 0.2) !== weatherAt(x, 30, 600, 0.2)) changed++;
		expect(changed).toBeGreaterThan(2);
	});
});
