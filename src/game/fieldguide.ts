/**
 * The field guide: the real animals and growths of the sea this game draws, each written up once it has been seen.
 * The animals are entered on sight; what settles on a seastead's own underwater modules is entered as it grows there.
 * Figures are the usual ones for each species; those for kelp, mussels and coral are from docs/sea-facts.md.
 */
export const GUIDE = [
	{ id: "whale", title: "Humpback whale", latin: "Megaptera novaeangliae", text: "12 to 16 m and about 30 tonnes. It strains krill and small fish through baleen, and groups of them herd a shoal inside a ring of blown bubbles. The males sing, and a whole ocean's worth of them sing the same song, which changes year by year." },
	{ id: "dolphin", title: "Bottlenose dolphin", latin: "Tursiops truncatus", text: "2 to 4 m. It hunts by sound, clicking and listening for the echo. Each one has a whistle of its own that the others use for it, as a name is used." },
	{ id: "orca", title: "Orca", latin: "Orcinus orca", text: "The largest of the dolphins: 6 to 8 m. A pod is a family led by its oldest female, and each family has calls of its own that the calves learn from their mothers." },
	{ id: "shark", title: "Oceanic whitetip shark", latin: "Carcharhinus longimanus", text: "About 3 m, with long round-tipped fins. A shark of the open sea, far from any coast, that keeps company with ships, rafts and anything else adrift. Once among the commonest large animals on earth, and now critically endangered: taken for its fins." },
	{ id: "turtle", title: "Green turtle", latin: "Chelonia mydas", text: "A shell of about a metre. The adults graze seagrass and algae, which keeps the meadows short and growing. A female comes back to lay on the beach where she herself hatched, decades before." },
	{ id: "ray", title: "Giant manta ray", latin: "Mobula birostris", text: "Up to 7 m from wingtip to wingtip. It eats plankton, strained from the water as it swims, and has the largest brain of any fish." },
	{ id: "barnacle", title: "Acorn barnacle", latin: "Balanidae", text: "The first animal onto anything put in the sea. The larva picks its spot, cements itself down head first and builds a shell round itself; from then on it feeds by kicking its feathered legs out through the top. A hull's worth of them can cost a ship a tenth of its speed." },
	{ id: "mussel", title: "Blue mussel", latin: "Mytilus edulis", text: "It holds on by threads it spins itself, and feeds by pumping the sea through its gills: tens of litres a day each, so a bed of them clears the water round it. On a rope they make about 11 kg a metre in a year." },
	{ id: "kelp", title: "Sugar kelp", latin: "Saccharina latissima", text: "One long crinkled blade, grown in the cold months and to 3 m or more by spring. It takes up carbon and the nitrogen that runs off the land as it grows: 6 to 9 kg on every metre of line in a year." },
	{ id: "coral", title: "Staghorn coral", latin: "Acropora cervicornis", text: "A colony of small animals laying down a shared skeleton of limestone, fed by algae living in their flesh. A nursery fragment grows about 4.4 cm a year. Its thickets were the main reef builders of the Caribbean; most were lost to disease and warm water after 1980." },
] as const;
export type GuideId = (typeof GUIDE)[number]["id"];

/**
 * What has settled on a module that has been under the water for `days` of the game's days, as a stage: 0 bare,
 * 1 a film of algae, 2 barnacles and mussels, 3 kelp in cold and temperate water or coral in warm. The order is the
 * real one (film in days, shells in weeks, the large growth in seasons), run fast.
 */
export const GROWTH_DAYS = [0.5, 2, 5] as const;
export const growthStage = (days: number) => GROWTH_DAYS.filter((need) => days >= need).length;
/** What a stage enters in the guide. */
export const grownAt = (stage: number, warm: boolean): GuideId[] => [...(stage >= 2 ? (["barnacle", "mussel"] as const) : []), ...(stage >= 3 ? [warm ? "coral" : "kelp"] as GuideId[] : [])];
