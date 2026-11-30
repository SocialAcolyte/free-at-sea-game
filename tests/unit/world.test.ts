import { describe, expect, it } from "vitest";
import { extentOf } from "@/game/models";
import { SEABED } from "@/game/seabed";
import {
	BUILDS,
	CURRENT_EDGE,
	CURRENT_IN,
	DRONE_REACH,
	FIXED,
	fishAt,
	GOVERNMENTS,
	HOUSE_HOLDS,
	LAWS,
	LEVEL_WORTH,
	lookFor,
	MAPS,
	MAX_LEVEL,
	MODES,
	oreAt,
	phaseAt,
	pips,
	PLATFORMS,
	RANKS,
	siteAt,
	surveySites,
	TAX_MAX,
	TAX_STEP,
	UPPER_BUILDS,
	WIND,
	effects,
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
		const known = ["fed", "powered", "content", "wired", "harbour", "recognised"];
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
