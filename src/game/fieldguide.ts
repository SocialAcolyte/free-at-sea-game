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
	// The open water's life (pelagic.ts).
	{ id: "moonjelly", title: "Moon jelly", latin: "Aurelia aurita", text: "A clear saucer up to 40 cm across, the four violet rings seen through its top its gonads. Its sting is too weak to feel. It drifts in great blooms wherever there is plenty to eat, catching plankton in mucus on its bell." },
	{ id: "stinger", title: "Mauve stinger", latin: "Pelagia noctiluca", text: "A bell of about 10 cm with tentacles of a few metres and a painful sting. It lives in the open sea, keeps deep by day and comes up at night; disturbed, it lights up. Its name means night light. Its blooms can cover square kilometres." },
	{ id: "lionsmane", title: "Lion's mane jelly", latin: "Cyanea capillata", text: "The largest jelly: a bell up to 2 m across and tentacles over 30 m long, longer than a blue whale. It keeps to cold northern water. Young fish and shrimp shelter among its tentacles, safe from what would eat them." },
	{ id: "sardine", title: "Pacific sardine", latin: "Sardinops sagax", text: "About 20 cm. It filters plankton as it swims, mouth open. Its shoals run to millions; set upon by hunters, a shoal packs into a ball that turns about itself, every fish trying to be in the middle of it." },
	{ id: "herring", title: "Atlantic herring", latin: "Clupea harengus", text: "Usually 25 cm. One of the commonest fish in the sea: a shoal can stretch for kilometres. It lays its eggs on the seabed, stuck to gravel and weed, and is followed everywhere by seabirds, seals, whales and cod." },
	{ id: "tuna", title: "Yellowfin tuna", latin: "Thunnus albacares", text: "Up to 2 m and 200 kg. Built for speed: its fins fold into grooves and its muscles are kept warmer than the sea. It hunts in schools, often alongside dolphins, driving shoals of small fish up against the surface." },
	{ id: "sailfish", title: "Sailfish", latin: "Istiophorus platypterus", text: "About 3 m, a fifth of it bill. It raises its great sail to herd a shoal, folds it to go in, and slashes through the ball with its bill to pick off the stunned fish. Its stripes flash brighter as it hunts. One of the fastest fish there is." },
	{ id: "flyingfish", title: "Flying fish", latin: "Exocoetidae", text: "About 30 cm. Chased, it swims hard for the surface, spreads its long fins and glides clear; touching down, it sculls with the long lower lobe of its tail and goes again. Flights of 50 m are usual and of 400 m have been measured. A running boat puts them up from under its bow." },
	{ id: "barracuda", title: "Great barracuda", latin: "Sphyraena barracuda", text: "Up to 1.5 m or more. It hunts by ambush, hanging still and then striking at great speed. Curious: it will follow a diver a few metres off for a long while, watching. Its fangs are for holding fish; attacks on people are very rare." },
	{ id: "whaleshark", title: "Whale shark", latin: "Rhincodon typus", text: "The largest fish: commonly 10 m, and found to 18. It cruises slowly at the surface, mouth wide, straining plankton and fish eggs from the water. The pattern of spots behind its gills is each one's own, and is used to tell them apart." },
	{ id: "hammerhead", title: "Scalloped hammerhead", latin: "Sphyrna lewini", text: "About 3 m. Its wide head spreads its senses: its eyes, and the pores that feel the electric field of prey. By day they gather in schools of hundreds over seamounts and islands; at night each goes off alone to hunt. Critically endangered." },
	{ id: "squid", title: "Purpleback flying squid", latin: "Sthenoteuthis oualaniensis", text: "A squid of the open tropical ocean, half a metre long. By day it is in the deep; at night it comes up to hunt near the top and is drawn to lights. The oval on its back is a light organ. Chased, it can jet clear of the water and glide." },
	{ id: "beluga", title: "Beluga", latin: "Delphinapterus leucas", text: "4 to 5 m, born grey and white once grown. It has no dorsal fin, which lets it swim close under sea ice, and unlike most whales it can turn its head. Called the sea canary for its chirps and whistles, it changes the shape of its forehead as it calls." },
	{ id: "narwhal", title: "Narwhal", latin: "Monodon monoceros", text: "4 to 5.5 m. The male's tusk is a tooth grown out through his upper lip, spiralled, up to 3 m long. It dives to 1,500 m and more for halibut and squid under the winter ice of the high Arctic, and is shy of boats." },
	{ id: "harpseal", title: "Harp seal", latin: "Pagophilus groenlandicus", text: "About 1.7 m: silver-grey, its face black, and a black band in the shape of a harp across its back. The pups are born white on the spring ice and fend for themselves at two weeks old. It can stay down 15 minutes and dive to 300 m." },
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
