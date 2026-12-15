import { describe, expect, it } from "vitest";
import { CLASSIC } from "@/game/biomes";
import { LIFE, PLANT_KINDS } from "@/game/ecology";
import { ASHORE, ashoreGuide, GROWTH_GUIDE, GUIDE, grownAt, growthStage, guidePage, HABITATS, NOTES } from "@/game/fieldguide";
import { REEF_GUIDE_IDS } from "@/game/reef";

describe("what settles on a module under the water", () => {
	it("comes a stage at a time: film, then shells, then the large growth", () => {
		expect([0, 0.4, 0.5, 1.9, 2, 4.9, 5, 60].map(growthStage)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
	});

	it("enters shells in the guide at the second stage, and coral in warm water or kelp in cold at the third", () => {
		expect(grownAt(1, true)).toEqual([]);
		expect(grownAt(2, true)).toEqual(["barnacle", "mussel"]);
		expect(grownAt(3, true)).toEqual(["barnacle", "mussel", "coral"]);
		expect(grownAt(3, false)).toEqual(["barnacle", "mussel", "kelp"]);
	});

	it("has every entry written up, each with its own id", () => {
		expect(new Set(GUIDE.map((one) => one.id)).size).toBe(GUIDE.length);
		for (const one of GUIDE) expect(one.text.length).toBeGreaterThan(60);
	});

	it("has an entry for every fish and animal of the reef", () => {
		const ids = new Set<string>(GUIDE.map((one) => one.id));
		for (const id of REEF_GUIDE_IDS) expect(ids.has(id), id).toBe(true);
	});
});

const ids = new Set<string>(GUIDE.map((one) => one.id));
const habitatOf = (id: string) => HABITATS.find((one) => (one.ids as readonly string[]).includes(id))?.id;

describe("what grows, and the gulls", () => {
	it("enters every growth of the bottom but rock, each under its own entry", () => {
		expect(Object.keys(GROWTH_GUIDE).sort()).toEqual(PLANT_KINDS.filter((kind) => kind !== "rock").sort());
		for (const id of Object.values(GROWTH_GUIDE)) expect(ids.has(id), id).toBe(true);
		expect(new Set(Object.values(GROWTH_GUIDE)).size).toBe(Object.keys(GROWTH_GUIDE).length);
		// Branching coral is the staghorn that also grows on the town's own hulls; the rest are the seabed's.
		expect(GROWTH_GUIDE.branch).toBe("coral");
		for (const [kind, id] of Object.entries(GROWTH_GUIDE)) if (kind !== "branch") expect(habitatOf(id), id).toBe("growth");
	});

	it("has an entry for every animal of the living bottom", () => {
		for (const one of Object.values(LIFE)) expect(ids.has(one.guide), one.guide).toBe(true);
	});

	it("says what grows ashore by sea, only what is in the shore's habitat, and every one of those somewhere", () => {
		const lists = [...Object.values(ASHORE.sea), ...Object.values(ASHORE.family)];
		for (const list of lists) for (const id of list) expect(habitatOf(id), id).toBe("shore");
		const somewhere = new Set(lists.flat());
		for (const id of HABITATS.find((one) => one.id === "shore")?.ids ?? []) expect(somewhere.has(id), id).toBe(true);
		// Every sea the atlas has is said, whether its land grows anything or not.
		for (const sea of CLASSIC) expect(ashoreGuide(sea), sea.id).toEqual(ASHORE.sea[sea.id] ?? ASHORE.family[sea.family] ?? []);
		expect(ashoreGuide({ id: "isles", family: "lagoon" })).toContain("palm");
		expect(ashoreGuide({ id: "kelp", family: "high-seas" })).toContain("pine");
		expect(ashoreGuide({ id: "mangrove", family: "lagoon" })).not.toContain("palm");
		// Palms keep to warm water, and the tundra's cushions to cold.
		for (const [sea, list] of Object.entries(ASHORE.sea)) {
			const family = CLASSIC.find((one) => one.id === sea)?.family;
			if (list.includes("palm") || list.includes("kapok") || list.includes("mangrove")) expect(family, sea).toBe("lagoon");
			if (list.includes("campion")) expect(family, sea).toBe("north-swell");
		}
		expect(ashoreGuide({ id: "somewhere-new", family: "high-seas" })).toEqual(ASHORE.family["high-seas"]);
		expect(ashoreGuide({ id: "blue", family: "lagoon" })).toEqual(ASHORE.family.lagoon);
	});

	it("can find everything in the habitats that are only reached by what grows and what flies", () => {
		const reached = new Set<string>([...Object.values(GROWTH_GUIDE), ...Object.values(ASHORE.sea).flat(), ...Object.values(ASHORE.family).flat(), "gull"]);
		for (const habitat of HABITATS.filter((one) => ["growth", "shore", "air"].includes(one.id))) for (const id of habitat.ids) expect(reached.has(id), id).toBe(true);
	});
});

describe("an entry's page", () => {
	it("says where each is found and what it is good for, for everything that grows, the gull, and the bottom's animals", () => {
		const wanted = [...Object.values(GROWTH_GUIDE), "kelp", ...(HABITATS.find((one) => one.id === "shore")?.ids ?? []), "gull", ...Object.values(LIFE).map((one) => one.guide), "dolphin", "whale", "flyingfish"];
		for (const id of wanted) {
			const note = NOTES[id as keyof typeof NOTES];
			expect(note?.where, id).toMatch(/^[A-Z][^.!]+$/);
			expect(note?.use, id).toMatch(/^[A-Z][^.!]+$/);
		}
		for (const id of Object.keys(NOTES)) expect(ids.has(id), id).toBe(true);
	});

	it("puts the entry first, then where, then what it is good for, a paragraph each", () => {
		const page = guidePage("palm").split("\n\n");
		expect(page[0]).toBe(GUIDE.find((one) => one.id === "palm")?.text);
		expect(page[1]).toMatch(/^Where: .*Coral Isles.*\.$/);
		expect(page[2]).toMatch(/^Good for: Food.*\.$/);
		expect(page).toHaveLength(3);
		// Without a note of its own, an entry says where by its habitat's own line, and nothing it is good for.
		expect(guidePage("tang").split("\n\n")).toEqual([GUIDE.find((one) => one.id === "tang")?.text, "Where: On the seabed in warm water, swum close to."]);
		expect(guidePage("nothing")).toBe("");
	});

	it("keeps each entry short enough to read at a glance", () => {
		for (const one of GUIDE) expect(one.text.length, one.id).toBeLessThan(480);
	});
});
