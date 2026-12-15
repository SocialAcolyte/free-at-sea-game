import { describe, expect, it } from "vitest";
import { COSTS, PARTS, partOf, stylesOf } from "@/game/blocks";
import { catalog, catalogVersion, inTab, itemOf, register, score, search, TAB_IDS, TABS, unregister } from "@/game/catalog";
import { VESSELS } from "@/game/helm";
import { KIT } from "@/game/kit";
import { SEABED } from "@/game/seabed";
import { TOOL_IDS } from "@/game/tech";

describe("the catalog", () => {
	it("has five tabs, each with a sign", () => {
		expect(TAB_IDS).toEqual(["construction", "electrical", "natural", "tool", "vehicle"]);
		for (const tab of TABS) expect(tab.icon).toMatch(/^M/);
	});

	it("has every part, seabed build, tool and vessel, each once, under a tab with a sign and words to find it by", () => {
		const ids = catalog().map((one) => one.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const part of PARTS) expect(itemOf(`part:${part.id}`)?.label).toBe(part.label);
		for (const build of SEABED) expect(itemOf(`sea:${build.id}`)).toBeTruthy();
		for (const id of TOOL_IDS) expect(itemOf(`tool:${id}`)?.tab).toBe("tool");
		for (const id of Object.keys(VESSELS)) expect(itemOf(`vessel:${id}`)?.tab).toBe("vehicle");
		for (const one of catalog()) {
			expect(TAB_IDS).toContain(one.tab);
			expect(one.icon, one.id).toMatch(/^M[-\d.]/);
			expect(one.label.length, one.id).toBeGreaterThan(0);
			for (const word of one.keywords) expect(word, one.id).toBe(word.toLowerCase());
		}
		for (const tab of TAB_IDS) expect(inTab(tab).length, tab).toBeGreaterThan(0);
	});

	it("puts power in Electrical, plants in Natural, glass and walls in Construction, the crane among the tools", () => {
		for (const id of ["solar", "wind", "battery", "lamp", "mast"]) expect(itemOf(`part:${id}`)?.tab, id).toBe("electrical");
		for (const id of ["planter", "palm", "flowers", "herbs", "vines", "kelp", "mussel"]) expect(itemOf(`part:${id}`)?.tab, id).toBe("natural");
		for (const id of ["floor", "wall", "pane", "glassblock", "glassfloor", "ladder", "gate"]) expect(itemOf(`part:${id}`)?.tab, id).toBe("construction");
		expect(itemOf("part:crane")?.tab).toBe("tool");
		expect(itemOf("sea:coral")?.tab).toBe("natural");
	});

	it("keeps the tools and the vehicles to Creative", () => {
		expect(inTab("vehicle", false)).toEqual([]);
		expect(inTab("tool", false).map((one) => one.kind)).not.toContain("tool");
		expect(inTab("tool", true).map((one) => one.kind)).toContain("tool");
		expect(search("boat", catalog(), false).filter((one) => one.kind === "vessel")).toEqual([]);
	});
});

describe("a search", () => {
	it("finds by name and by the words an item is found by, across every tab", () => {
		const glass = search("glass").map((one) => one.id);
		expect(glass).toEqual(expect.arrayContaining(["part:pane", "part:glassblock", "part:glassfloor", "part:glass", "part:window"]));
		// Found by its name first, by its words after.
		expect(glass.indexOf("part:pane")).toBeLessThan(glass.indexOf("part:window"));
		expect(search("see-through").map((one) => one.id)).toContain("part:pane");
		expect(search("power").map((one) => one.tab)).toContain("electrical");
		expect(search("plant").map((one) => one.id)).toEqual(expect.arrayContaining(["part:palm", "part:herbs", "part:flowers", "part:vines", "part:planter"]));
		expect(search("plane")[0]?.id).toBe("vessel:plane");
		expect(search("submarine").map((one) => one.id)).toContain("vessel:sub");
	});

	it("needs every word typed, cares nothing for case, and finds nothing in nothing", () => {
		expect(search("GLASS floor").map((one) => one.id)).toEqual(["part:glassfloor"]);
		expect(search("")).toEqual([]);
		expect(search("   ")).toEqual([]);
		expect(search("zzqx")).toEqual([]);
		const pane = itemOf("part:pane");
		expect(pane && score(pane, "gla")).toBeGreaterThan(pane ? score(pane, "lass") : 0);
	});

	it("takes what other parts of the game register, and lets it go", () => {
		const was = catalogVersion();
		register({ kind: "other", ref: "seagrass", tab: "natural", label: "Seagrass", icon: "M0 9V-9", keywords: ["Eelgrass meadow"] });
		expect(catalogVersion()).toBeGreaterThan(was);
		expect(itemOf("other:seagrass")?.keywords).toContain("eelgrass");
		expect(search("eelgrass")[0]?.id).toBe("other:seagrass");
		expect(inTab("natural").map((one) => one.id)).toContain("other:seagrass");
		// The same id again is put in its place, not beside it.
		register({ kind: "other", ref: "seagrass", tab: "natural", label: "Sea grass", icon: "M0 9V-9" });
		expect(catalog().filter((one) => one.id === "other:seagrass").length).toBe(1);
		unregister("other:seagrass");
		expect(itemOf("other:seagrass")).toBeUndefined();
	});
});

describe("the new parts", () => {
	it("each has a model, styles that draw, a cost, and the glass ones are seen through", () => {
		for (const id of ["pane", "glassblock", "glassfloor", "ladder", "gate", "bench", "palm", "flowers", "herbs", "vines"] as const) {
			expect(partOf(id), id).toBeTruthy();
			expect(COSTS[id].length, id).toBeGreaterThan(0);
			stylesOf(id).forEach((_, style) => {
				const made = KIT[id](style);
				expect(made.paint.length + made.fixed.length + (made.glass?.length ?? 0), `${id} ${style}`).toBeGreaterThan(0);
			});
		}
		for (const id of ["pane", "glassblock", "glassfloor"] as const) expect(KIT[id]().glass?.length, id).toBeGreaterThan(0);
		expect(partOf("pane")?.slot).toBe("edge");
		expect(partOf("glassfloor")?.walk).toBe("stand");
		expect(partOf("ladder")?.walk).toBe("stair");
		expect(partOf("gate")?.walk).toBe("door");
	});
});
