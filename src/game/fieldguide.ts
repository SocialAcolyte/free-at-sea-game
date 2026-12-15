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
	{ id: "spermwhale", title: "Sperm whale", latin: "Physeter macrocephalus", text: "Males to 16 m, females to 11. The deepest diver of the whales: down past 1,000 m for an hour and more, hunting squid by sound. It blows forward and to the left from a single nostril, and lifts its broad flukes high as it sounds." },
	{ id: "booby", title: "Brown booby", latin: "Sula leucogaster", text: "A seabird of warm seas, about 75 cm long with a wingspan near 1.5 m. Flocks gather over a shoal that tuna or dolphins have driven to the top and plunge in after it from the air, wings folded back, going in like darts." },
	{ id: "gannet", title: "Northern gannet", latin: "Morus bassanus", text: "The largest seabird of the North Atlantic, its wings near 1.8 m across. It dives from 30 m up and hits the water at some 85 km an hour; air sacs under the skin of its face and chest cushion the blow." },
	{ id: "beluga", title: "Beluga", latin: "Delphinapterus leucas", text: "4 to 5 m, born grey and white once grown. It has no dorsal fin, which lets it swim close under sea ice, and unlike most whales it can turn its head. Called the sea canary for its chirps and whistles, it changes the shape of its forehead as it calls." },
	{ id: "narwhal", title: "Narwhal", latin: "Monodon monoceros", text: "4 to 5.5 m. The male's tusk is a tooth grown out through his upper lip, spiralled, up to 3 m long. It dives to 1,500 m and more for halibut and squid under the winter ice of the high Arctic, and is shy of boats." },
	{ id: "harpseal", title: "Harp seal", latin: "Pagophilus groenlandicus", text: "About 1.7 m: silver-grey, its face black, and a black band in the shape of a harp across its back. The pups are born white on the spring ice and fend for themselves at two weeks old. It can stay down 15 minutes and dive to 300 m." },
	{ id: "barnacle", title: "Acorn barnacle", latin: "Balanidae", text: "The first animal onto anything put in the sea. The larva picks its spot, cements itself down head first and builds a shell round itself; from then on it feeds by kicking its feathered legs out through the top. A hull's worth of them can cost a ship a tenth of its speed." },
	{ id: "mussel", title: "Blue mussel", latin: "Mytilus edulis", text: "It holds on by threads it spins itself, and feeds by pumping the sea through its gills: tens of litres a day each, so a bed of them clears the water round it. On a rope they make about 11 kg a metre in a year." },
	{ id: "kelp", title: "Sugar kelp", latin: "Saccharina latissima", text: "One long crinkled blade, grown in the cold months and to 3 m or more by spring. It takes up carbon and the nitrogen that runs off the land as it grows: 6 to 9 kg on every metre of line in a year." },
	{ id: "coral", title: "Staghorn coral", latin: "Acropora cervicornis", text: "A colony of small animals laying down a shared skeleton of limestone, fed by algae living in their flesh. A nursery fragment grows about 4.4 cm a year. Its thickets were the main reef builders of the Caribbean; most were lost to disease and warm water after 1980." },
	// The reef of warm water (reef.ts): entered when swum close to.
	{ id: "tang", title: "Blue tang", latin: "Paracanthurus hepatus", text: "25 to 30 cm, royal blue with a black palette on its side and a yellow tail. A surgeonfish: a blade as sharp as a scalpel folds into a slot each side of its tail. It grazes algae in loose groups, and wedges itself into branching coral at night." },
	{ id: "parrotfish", title: "Stoplight parrotfish", latin: "Sparisoma viride", text: "About 40 cm. Its teeth are fused into a beak that scrapes algae off dead coral, and it grinds up the limestone it bites: much of the white sand of a reef has been through a parrotfish. Many sleep inside a bubble of mucus they blow round themselves." },
	{ id: "wrasse", title: "Bluehead wrasse", latin: "Thalassoma bifasciatum", text: "About 15 cm. Most start life as yellow females; the biggest change into males with a blue head and a black and white collar. The young keep cleaning stations, where larger fish come and hold still to have their parasites picked off." },
	{ id: "chromis", title: "Blue chromis", latin: "Chromis cyanea", text: "About 12 cm, a damselfish. Clouds of them hang over the coral picking plankton out of the passing water, and drop down into the branches all at once when anything big comes near." },
	{ id: "sergeant", title: "Sergeant major", latin: "Abudefduf saxatilis", text: "15 to 20 cm, named for its five black bars. The male guards a patch of purple eggs on the rock, going dark blue while he does, and chases off fish many times his size. Young ones gather under anything floating." },
	{ id: "clownfish", title: "Clownfish", latin: "Amphiprion ocellaris", text: "8 to 11 cm. It lives in one sea anemone all its life, kept from the stinging tentacles by its own mucus, and keeps the anemone clean and fed in return. All are born male: when a group's female dies, its largest male becomes her." },
	{ id: "butterflyfish", title: "Foureye butterflyfish", latin: "Chaetodon capistratus", text: "About 8 cm. A false eye ringed in white by its tail, and a black bar hiding its real eye, send a hunter lunging the wrong way. Pairs stay together for years, picking at coral polyps and worms." },
	{ id: "grouper", title: "Nassau grouper", latin: "Epinephelus striatus", text: "Up to 1.2 m. It waits by a ledge and swallows prey whole with a sudden gape. Thousands gather to spawn at the same few reefs at the full moons of winter, which made them easy to fish out: it is endangered." },
	{ id: "snapper", title: "Yellowtail snapper", latin: "Ocyurus chrysurus", text: "About 40 cm. Schools of them hang in the water over reefs, wrecks and anything else that stands up off the bottom or hangs down into the sea, and feed at night on shrimp, crabs and small fish." },
	{ id: "anemone", title: "Magnificent sea anemone", latin: "Heteractis magnifica", text: "Up to a metre across, its tentacles armed with stinging cells. Algae living in its flesh feed it from the sun, as they do coral; it can creep slowly across the reef to find a better place, with its clownfish going too." },
	{ id: "clam", title: "Giant clam", latin: "Tridacna maxima", text: "Up to 35 cm, set into the reef with its mantle spread to the light: the blue and green are the algae it farms in its own flesh, which make most of its food. It closes as a shadow falls on it, and can live for over a century." },
	{ id: "reefcrab", title: "Caribbean king crab", latin: "Maguimithrax spinosissimus", text: "The largest crab of the Caribbean reefs, its shell up to 18 cm across. It grazes seaweed at night, and is being raised to put back on reefs where the fish and urchins that once kept the weed down are gone." },
	{ id: "spinylobster", title: "Caribbean spiny lobster", latin: "Panulirus argus", text: "Up to 45 cm, with no big claws: it fends off attackers with long spiny feelers, and rasps them to make a squawk. In autumn hundreds migrate across open sand in single file, each touching the one in front." },
	{ id: "octopus", title: "Day octopus", latin: "Octopus cyanea", text: "About 80 cm across its arms. It hunts by day, flowing over the reef and changing its colour and the texture of its skin in a fraction of a second to match what it crosses. Two thirds of its nerves are in its arms." },
	{ id: "stingray", title: "Southern stingray", latin: "Hypanus americanus", text: "Up to 1.5 m across. It lies buried in the sand with only its eyes showing, and blows jets of water into the bottom to dig out clams and worms. The barbed spine on its tail is for defence only." },
	{ id: "moray", title: "Spotted moray", latin: "Gymnothorax moringa", text: "Up to 1.2 m. It spends the day in a hole in the reef with its head out, opening and shutting its mouth: that is how it breathes, not a threat. A second set of jaws in its throat pulls its prey down." },
	{ id: "gardeneel", title: "Spotted garden eel", latin: "Heteroconger hassi", text: "About 40 cm. A colony of hundreds stands up out of their burrows in the sand, leaning into the current to pick plankton out of it, and every one of them sinks out of sight when something comes near." },
	{ id: "seahorse", title: "Longsnout seahorse", latin: "Hippocampus reidi", text: "About 17 cm. It holds onto seagrass with its tail and sucks tiny shrimp in through its snout. The female lays her eggs in a pouch on the male's belly, and he carries them until they hatch." },
	{ id: "cucumber", title: "Leopard sea cucumber", latin: "Bohadschia argus", text: "About 40 cm. It eats sand, digests the film of life on the grains and leaves a trail of it behind, cleaned. When it is attacked it throws out sticky white threads from its rear end." },
	// The living bottom's own (ecology.ts): what lives with the coral, the seagrass, the kelp and the rock anywhere.
	{ id: "anthias", title: "Sea goldie", latin: "Pseudanthias squamipinnis", text: "About 15 cm, orange-gold, the males with a long first spine to the back fin. Swarms of them hang in the current off the reef front picking plankton, and dive into the coral together when a hunter comes. Each group has one male to many females; when he dies, the largest female becomes him." },
	{ id: "silverside", title: "Hardyhead silverside", latin: "Atherinomorus lacunosus", text: "About 10 cm, see-through green above and a bright silver stripe along the side. Schools of thousands keep over seagrass and sand in the shallows, and are food for nearly everything bigger." },
	{ id: "rockcrab", title: "Atlantic rock crab", latin: "Cancer irroratus", text: "A shell of about 13 cm, brick red and freckled. It hides among rocks by day and comes out on the sand at night for clams, worms and anything dead." },
	{ id: "seastar", title: "Common sea star", latin: "Asterias rubens", text: "Usually 10 to 30 cm across. It walks on hundreds of tube feet, pulls a mussel's shell apart a crack and pushes its own stomach in to digest it there. A lost arm grows back." },
	{ id: "urchin", title: "Purple sea urchin", latin: "Strongylocentrotus purpuratus", text: "About 10 cm across its spines. It grazes kelp from the holdfast up; where the otters and lobsters that eat it are gone, urchins can strip a whole kelp forest to bare rock, an urchin barren." },
	// The reef of cold water.
	{ id: "cod", title: "Atlantic cod", latin: "Gadus morhua", text: "Up to 1.5 m, olive and mottled, with a pale line along its side and a barbel under its chin for feeling for food on the bottom. A big female spawns millions of eggs a year. Overfishing closed the Grand Banks in 1992; they have still not come back." },
	{ id: "pollock", title: "Saithe", latin: "Pollachius virens", text: "Up to a metre, green-black above and silver below. Big schools gather round anything that stands up in the sea, from wrecks and piers to oil rigs, and hunt small fish through the kelp." },
	{ id: "cuckoo", title: "Cuckoo wrasse", latin: "Labrus mixtus", text: "About 30 cm. Females are orange with dark spots on the back; the largest of them turn into males, orange with electric blue stripes on the head. A male builds a nest of seaweed and guards it." },
	{ id: "ballan", title: "Ballan wrasse", latin: "Labrus bergylta", text: "Up to 60 cm, green and brown with pale spots, and thick lips for crunching mussels and crabs. Salmon farms keep them to eat the lice off their fish. It sleeps wedged in a crevice at night." },
	{ id: "lumpsucker", title: "Lumpsucker", latin: "Cyclopterus lumpus", text: "About 40 cm, round and covered in bony knobs. Its belly fins have become a sucker that holds it to rock in a swell. The male turns red in spring and guards the eggs alone for weeks, fanning water over them." },
	{ id: "kingcrab", title: "Red king crab", latin: "Paralithodes camtschaticus", text: "Up to 1.8 m across its legs. Brought from the Pacific to the Barents Sea in the 1960s, it has spread west along the coast of Norway, marching across the bottom in herds of thousands." },
	{ id: "lobster", title: "European lobster", latin: "Homarus gammarus", text: "Up to 60 cm, blue-black (red only once cooked). One claw is a heavy crusher, the other a slender cutter. It can live more than 50 years, moulting its whole shell to grow." },
	{ id: "curledoctopus", title: "Curled octopus", latin: "Eledone cirrhosa", text: "About 40 cm, orange-red with rusty blotches, with one row of suckers on each arm where most octopuses have two. It hunts crabs and lobsters at night, and can squeeze through any gap its beak will pass." },
	{ id: "thornback", title: "Thornback ray", latin: "Raja clavata", text: "About 85 cm, with thorns down its back and tail. A skate: it lays its eggs in leathery cases with a horn at each corner, the mermaid's purses found on beaches." },
	{ id: "wolffish", title: "Atlantic wolffish", latin: "Anarhichas lupus", text: "Up to 1.5 m, with canine teeth in front and crushing teeth behind for crabs, urchins and whelks. It keeps to a den among rocks, and its blood carries an antifreeze for water below zero." },
	{ id: "orangecucumber", title: "Orange-footed sea cucumber", latin: "Cucumaria frondosa", text: "Up to 50 cm. It sits wedged among rocks with a crown of orange tentacles held out to catch plankton, putting each one into its mouth in turn to lick it clean." },
	{ id: "plumose", title: "Plumose anemone", latin: "Metridium senile", text: "Up to 30 cm tall, white or orange, with a feathery crown of a thousand tentacles. It covers wrecks, piers and rigs in the cold north, cloning itself by tearing off bits of its own foot." },
	// The sea's legends (myth.ts): what sailors say of each, entered when it is met. In place of a Latin name, whose story it is.
	{ id: "kraken", title: "Kraken", latin: "Norse: the hafgufa of the sagas", text: "Fishermen off Norway said the best fishing was over its back: the sea shoals there for no reason, and then it boils. They said it was a mile and a half round and had been taken for a group of islands. What comes over the rail is only its arms. Strike each one as it comes down, or keep way on her and tear free: it does not follow far. Nobody saw a giant squid alive in the deep until 2004." },
	{ id: "serpent", title: "Sea serpent", latin: "Norse: Jörmungandr, the sea-orm", text: "It is seen at dusk and at first light: a line of dark arches going one after another across the horizon, a red crest standing the length of its back. The sagas have it lying round the whole world with its tail in its mouth. Captains have logged it for five hundred years, and no two agree how long it is. The oarfish, a silver ribbon with a crimson crest that comes up from the deep to die, is the likeliest of what they saw." },
	{ id: "aspidochelone", title: "Island fish", latin: "Greek: the aspidochelone; Brendan's Jasconius", text: "A low island far out where the chart shows none, with sand, a few palms and the black stones of an old fire. The stories all go the same way: a crew lands, lights a fire to cook on, and the island feels it and dives. Watch it a while before going ashore. An island does not breathe. If it shudders under you, get to the boat." },
	{ id: "selkie", title: "Selkie", latin: "Orkney and Shetland: the seal folk", text: "Grey seals that stand in the water at dusk and watch a boat longer than a seal would. The islands say they are people in the sea and seals on it, and put the skin off on certain nights to dance on the skerries. Come at them and they are gone without a ring on the water. Lie still and one may come close and look you in the eye. It is counted good luck, and bad manners to speak of." },
	{ id: "dutchman", title: "Flying Dutchman", latin: "Cape sailors, from the 1700s", text: "A ship of the old Dutch India run under full sail in weather that would have her under bare poles, her lanterns burning green, and she is going to windward with every sail drawing. Her captain swore he would round the Cape if it took until Judgement Day, and it has. She cannot be come up with: lay a course for her and she goes down as she went down then, all standing. A king of England logged her as a midshipman." },
	{ id: "stelmo", title: "St Elmo's fire", latin: "Mediterranean: the corposant", text: "In the worst of a storm a pale blue flame stands on the masthead, hissing, and burns nothing. Sailors took it for the hand of Saint Erasmus on the ship and counted it a good sign: the storm is at its height, they said, and will ease. It is the air itself, charged by the storm and bleeding off the highest point there is." },
	// What grows on the bottom (ecology.ts `PLANTS`): entered when swum close to, as its animals are. Branching coral is the staghorn above.
	{ id: "braincoral", title: "Grooved brain coral", latin: "Diploria labyrinthiformis", text: "Up to 2 m across: a dome folded into ridges and valleys, with a groove along the top of every ridge. The polyps live in the valleys, drawn in by day; at night they put out their tentacles for plankton. It grows a few millimetres a year, so a big head has been there for centuries, and the yearly bands in its skeleton are read like a tree's rings for how warm the sea was." },
	{ id: "tablecoral", title: "Table coral", latin: "Acropora hyacinthus", text: "A flat plate held up on one stout stalk, its edge widening by as much as a hand's breadth a year: one of the fastest-growing corals. Fish crowd into the shade under it. On a few nights after a spring full moon it lets go its eggs with the rest of the reef, all at once; and it is among the first corals to bleach when the sea runs hot." },
	{ id: "seafan", title: "Common sea fan", latin: "Gorgonia ventalina", text: "Up to 1.5 m high. A soft coral, not a stony one: its skeleton is mostly a horny protein that bends with the swell. It grows flat, broadside across the current, every polyp on its lattice putting out eight feathered tentacles to sieve what goes through. A small spotted snail, the flamingo tongue, lives on it and grazes its polyps." },
	{ id: "giantkelp", title: "Giant kelp", latin: "Macrocystis pyrifera", text: "Up to 45 m from its holdfast on the rock to a canopy spread on the top of the water, each blade held up by a bubble of gas at its foot. In good water it grows more than half a metre in a day. Not a plant but a brown seaweed: the holdfast only holds, and every blade feeds itself from the sea round it." },
	{ id: "seagrass", title: "Seagrass", latin: "Zostera, Thalassia and their kin", text: "Not a seaweed but a flowering plant that went back to the sea: eelgrass in cool water, turtle grass in warm. It roots in the sand, flowers under the water and lets its pollen go on the current. Its meadows cover a thousandth of the seafloor yet hold up to 18% of the carbon stored in the ocean, and are the nursery of more than a fifth of the world's biggest fisheries." },
	// What grows on the land (flora.ts, terrain/place.ts): entered when stood ashore where it grows.
	{ id: "palm", title: "Coconut palm", latin: "Cocos nucifera", text: "Up to 30 m, its ringed trunk leaning out over the sand toward the water. The coconut is a seed that floats: some have sprouted after more than three months adrift, and the current has carried palms to beaches nobody planted. It flowers all year round, a new bunch of nuts coming on every month or so." },
	{ id: "kapok", title: "Kapok", latin: "Ceiba pentandra", text: "Up to 60 m, standing over the rest of the forest on great plank buttresses. Its pods burst into a fluff that sheds water and floats, holding up as much as thirty times its own weight: it filled life jackets until foam took over. The Maya took it for the tree at the middle of the world, its roots in the underworld and its crown in the sky." },
	{ id: "mangrove", title: "Red mangrove", latin: "Rhizophora mangle", text: "It stands in salt water on arching stilt roots, keeping the salt out at the root. Its seeds sprout while still on the tree and drop as long green seedlings, which can float for as long as a year before they lodge in mud and take root. The tangle of roots breaks storm waves before they reach the shore, and young fish grow up in it, out of reach of the big ones." },
	{ id: "oak", title: "Pedunculate oak", latin: "Quercus robur", text: "Up to 40 m, and it can live a thousand years. More kinds of insect live on it than on any other tree native to Britain. Its timber built the old sailing navies: Nelson's Victory took some 6,000 trees, nine in ten of them oak." },
	{ id: "pine", title: "Scots pine", latin: "Pinus sylvestris", text: "Up to 35 m, the bark of its upper trunk flaking orange. It grows across more of the world than any other pine, from Scotland and Spain to the far east of Siberia. Its resinous wood, burned slowly in a covered pit, gave the tar that kept wooden hulls and hemp rope from rotting: Stockholm tar." },
	{ id: "reeds", title: "Common reed", latin: "Phragmites australis", text: "Up to 4 m, on hollow stems under a purple-brown plume. It grows on every continent but Antarctica, spreading by runners under the mud until one plant is a whole bed. Cut and dried it is the longest-lasting thatch there is, half a century on a good roof, and the marsh people of southern Iraq build great arched halls of nothing else." },
	{ id: "marram", title: "Marram grass", latin: "Ammophila arenaria", text: "Up to 1.2 m, stiff and grey-green. It thrives on being buried: as the sand comes over it, it grows up through, and its runners bind the dune it builds. In dry weather its leaves roll into tubes to keep their water. After a storm of sand buried the Culbin estate in 1694, Scotland's parliament made pulling it up an offence." },
	{ id: "thrift", title: "Thrift", latin: "Armeria maritima", text: "The sea pink: a cushion of thin leaves under round pink heads of flowers on bare stalks, on cliff ledges watered by the spray. Salt, and metals in the soil that kill most plants, do not trouble it. From 1937 it was on the back of Britain's twelve-sided threepenny bit, chosen for its name." },
	{ id: "campion", title: "Moss campion", latin: "Silene acaulis", text: "A cushion of tiny leaves pressed close to the ground, studded with pink flowers in the short summer, and warmer inside than the air round it. It grows slowly: the biggest cushions are counted in centuries. The flowers open first on its sunny side, toward the south, so it is called the compass plant." },
	// Over the water (harvest.ts): the gulls that wheel over whatever is adrift, entered when one is near and in the view.
	{ id: "gull", title: "Herring gull", latin: "Larus argentatus", text: "About 60 cm long, grey above and white below, its black-tipped wings 1.4 m across. It follows boats and fishing fleets for what goes over the side, and breaks shells by dropping them on rock. The chick pecks the red spot on its parent's bill to make it bring up food: one of the first animal signals ever studied." },
] as const;
export type GuideId = (typeof GUIDE)[number]["id"];

/**
 * Where each entry is looked for. The journal lists what has been found habitat by habitat, each with its own count,
 * and says of the rest only where to look.
 */
export const HABITATS: readonly { id: string; label: string; look: string; ids: readonly GuideId[] }[] = [
	{ id: "open", label: "Open water", look: "Out from the town, at the top of the water (a telescope brings it near) and under it", ids: ["whale", "dolphin", "shark", "turtle", "ray", "moonjelly", "stinger", "sardine", "tuna", "sailfish", "flyingfish", "barracuda", "whaleshark", "hammerhead", "squid", "spermwhale", "booby"] },
	{ id: "cold", label: "Cold water", look: "Out from a town in cold water", ids: ["orca", "lionsmane", "herring", "beluga", "narwhal", "harpseal", "gannet"] },
	{ id: "reef", label: "Reef", look: "On the seabed in warm water, swum close to", ids: ["tang", "parrotfish", "wrasse", "chromis", "anthias", "silverside", "seastar", "sergeant", "clownfish", "butterflyfish", "grouper", "snapper", "anemone", "clam", "reefcrab", "spinylobster", "octopus", "stingray", "moray", "gardeneel", "seahorse", "cucumber"] },
	{ id: "coldreef", label: "Cold reef", look: "On the seabed in cold water, swum close to", ids: ["cod", "pollock", "rockcrab", "urchin", "cuckoo", "ballan", "lumpsucker", "kingcrab", "lobster", "curledoctopus", "thornback", "wolffish", "orangecucumber", "plumose"] },
	{ id: "myth", label: "Myth", look: "Where the old stories put them: far out, in the dark, in the worst of the weather", ids: ["kraken", "serpent", "aspidochelone", "selkie", "dutchman", "stelmo"] },
	{ id: "hull", label: "Under the town", look: "On what the town has had under the water for some days", ids: ["barnacle", "mussel", "kelp", "coral"] },
	{ id: "growth", label: "Seabed growth", look: "On the bottom, swum close to: coral on warm reefs, forests on cold rock, meadows on sandy shallows", ids: ["braincoral", "tablecoral", "seafan", "giantkelp", "seagrass"] },
	{ id: "shore", label: "Ashore", look: "On the land of each sea, stood among it: what grows where it is warm is not what grows where it is cold", ids: ["palm", "kapok", "mangrove", "oak", "pine", "reeds", "marram", "thrift", "campion"] },
	{ id: "air", label: "Overhead", look: "Over the water, wheeling over whatever is adrift", ids: ["gull"] },
];

/** The guide's part of the journal's groups: each habitat, which of its entries are in, and of how many. */
export const guideGroups = (seen: ReadonlySet<string>) => HABITATS.map(({ id, label, look, ids }) => ({ id, label, look, found: ids.filter((one) => seen.has(one)).map((one) => `guide:${one}`), of: ids.length }));

/**
 * Where in the game an entry is found, where its habitat's own line does not say it all, and what it is good for: as
 * food, as stuff to build or make with, or as shelter, for people or for the sea's own. Plain clauses, without the
 * full stop: `guidePage` puts them under the entry.
 */
export const NOTES: Partial<Record<GuideId, { where?: string; use: string }>> = {
	// The open water's.
	whale: { where: "Out in open water, its blow seen from far off; a telescope brings it near", use: "Nothing to take: a sight, and a song that carries through the water for kilometres" },
	dolphin: { where: "Out from the town, in a pod that comes to keep a swimmer company", use: "Company in the water: a pod near a swimmer keeps the sharks off, stays longer for a fish, and will tow whoever holds a fin" },
	flyingfish: { where: "In warm open water, put up from under the bow of a running boat", use: "Food: they come down on deck at night, and in Barbados they are the national dish" },
	gull: { where: "Over the water, wheeling round whatever is adrift, and standing on floating wood", use: "Finding things: where gulls wheel, something floats, wood, scrap or fruit" },
	// The living bottom's animals.
	chromis: { where: "In clouds over branching coral on a warm reef, and over table and brain coral; plant coral and they come to it", use: "Food for the reef's hunters: plankton made into fish, and more of them the more coral there is" },
	anthias: { where: "In the current off a warm reef, thickest over table coral and sea fans", use: "Food for groupers and snappers, and the colour of a reef in good health" },
	silverside: { where: "In schools over seagrass in the shallows, and among kelp", use: "Bait: the small fish that nearly every bigger one lives on" },
	pollock: { where: "In cold water only: schooling through kelp, round rock, and round anything else standing up from the bottom", use: "Food: caught by the tonne in the North Atlantic and sold as coley" },
	rockcrab: { where: "On the bottom in any water: among rock, out on the sand, and at the foot of kelp", use: "Food: the crabmeat sold in New England as peekytoe" },
	seastar: { where: "On rock, on brain coral and among seagrass, in any water", use: "Keeping a mussel bed in check: a few can clear one" },
	urchin: { where: "On rock and among kelp, in cold water and warm", use: "Food: its roe is eaten raw as uni; and kept down, a kelp forest grows back" },
	// What grows on the bottom.
	coral: { where: "On what has stood under the town for some days in warm water, and wild on warm reefs in thickets in the shallow light", use: "Shelter: blue chromis crowd its branches more than any other growth, and a coral nursery under the town lifts everyone's mood" },
	kelp: { where: "On what has stood under the town for some days in cool water, and on a kelp line, which grows it for food", use: "Food, cut as kelp: and kelp is rope, thatch, bundled floats, and spirit for the still" },
	braincoral: { where: "On warm reefs where the water is sheltered: low domes among the branching coral, from the shallows to some 20 m down", use: "Shelter: blue chromis keep round it, and sea stars sit on it" },
	tablecoral: { where: "On warm reefs in clear, bright water, its plates standing off the coral heads", use: "Shelter: more sea goldies crowd under and over it than round any other growth" },
	seafan: { where: "On warm reefs where the current runs: on steep rock, and deeper than the other corals", use: "Shelter: sea goldies hang in the current beside it" },
	giantkelp: { where: "In cold water on rock, in forests standing from the bottom to the top of the water; in every channel of the Kelp Coast", use: "Food and stuff, gathered off the bottom as kelp; shelter for silversides, saithe, crabs and urchins" },
	seagrass: { where: "In meadows on sandy shallows, in all but the coldest water; a lagoon's cut weed lies among them", use: "Food: grown out, a meadow gives weed (kelp) to gather, and a bit of weed plants another sprig; shelter for silversides and sea stars" },
	// What grows on the land.
	palm: { where: "On warm shores, at the back of the beach and leaning out over the sand: the Coral Isles, the Fire Islands, the Stone Forest's coves, the Floating Isles", use: "Food: its fruit is picked ashore and found afloat, and a fruit gives a palm nut to plant; a young one in a pot dresses a deck" },
	kapok: { where: "In the warm seas' woods, inland of the beach: the Coral Isles, the Fire Islands, the tops of the Stone Forest, behind the Mangrove Coast", use: "Shade, and a crown to steer by from the water; its floss stuffed pillows and life jackets" },
	mangrove: { where: "In the shallows of the Mangrove Coast, standing on its roots where a palm would stand on sand", use: "Shelter: the nursery of the whole sea is in its roots; and timber" },
	oak: { where: "Inland on the cool seas' land, out of the wind: the Lake's wooded hills, the Kelp Coast behind its pines; and wherever a sapling is planted", use: "Timber: driftwood gives a sapling, and a grown tree gives wood again and again" },
	pine: { where: "On the cool seas' headlands and shores, bent as the wind has had them: the Kelp Coast and round the Lake", use: "A windbreak; and its tar sealed hulls and rope for centuries" },
	reeds: { where: "Standing in the shallows round the Lake, wherever the shore is not sand", use: "Thatch, mats and walls; cover for whatever hides in it" },
	marram: { where: "On the dunes at the back of a beach in the cool seas, and wherever dune grass is planted", use: "Holding the sand: planted from a grass tuft, a grown clump gives tufts to plant more" },
	thrift: { where: "On cliffs and rocky ledges over cool water: the Kelp Coast's headlands", use: "Little but its colour: it holds the thin soil of a ledge, and gardeners edge their beds with it" },
	campion: { where: "On the open ground of the cold seas' land, among the lichen and the heather", use: "Shelter for the small: inside its cushion it is warmer than the open ground round it" },
};

/** The paragraphs of an entry's page in the journal: what it is, then where it is found, and what it is good for. */
export const guidePage = (id: string) => {
	const entry = GUIDE.find((one) => one.id === id);
	if (!entry) return "";
	const note = NOTES[entry.id];
	const where = note?.where ?? HABITATS.find((one) => (one.ids as readonly string[]).includes(id))?.look;
	return [entry.text, where && `Where: ${where}.`, note && `Good for: ${note.use}.`].filter(Boolean).join("\n\n");
};

/** The seabed's growths, by the ecology's kinds (ecology.ts `PlantKind`), as the guide enters them; rock is not one. */
export const GROWTH_GUIDE: Readonly<Record<string, GuideId>> = { branch: "coral", brain: "braincoral", table: "tablecoral", fan: "seafan", kelp: "giantkelp", seagrass: "seagrass" };

/**
 * What grows on each sea's land, in the order it is entered when someone stands ashore there: by the sea's own id
 * (biomes.ts), else by its family. It follows the palettes the land is drawn from (scenery.ts): palms and forest where
 * it is warm, mangroves where they stand in for the palms, pine, oak and dune grass where it is cool, the cushions of
 * the tundra where it is cold. Seas with no land, or none that grows anything, have none.
 */
const ASHORE_SEA: Readonly<Record<string, readonly GuideId[]>> = {
	isles: ["palm", "kapok"],
	volcano: ["palm", "kapok"],
	karst: ["palm", "kapok"],
	drift: ["palm"],
	mangrove: ["mangrove", "kapok"],
	lake: ["pine", "oak", "reeds", "marram"],
	kelp: ["pine", "oak", "marram", "thrift"],
	ice: ["campion"],
	cathedral: [],
	graveyard: [],
	maelstrom: [],
	drowned: [],
	glow: [],
};
const ASHORE_FAMILY: Readonly<Record<string, readonly GuideId[]>> = { lagoon: ["palm", "kapok"], "high-seas": ["pine", "oak", "marram", "thrift"], "north-swell": ["campion"] };
/** What grows on the land of a sea (`biomeAt(...)`), for the guide. */
export const ashoreGuide = (sea: { id: string; family: string }): readonly GuideId[] => ASHORE_SEA[sea.id] ?? ASHORE_FAMILY[sea.family] ?? [];
/** For tests: every sea's and family's list. */
export const ASHORE = { sea: ASHORE_SEA, family: ASHORE_FAMILY } as const;

/**
 * What has settled on a module that has been under the water for `days` of the game's days, as a stage: 0 bare,
 * 1 a film of algae, 2 barnacles and mussels, 3 kelp in cold and temperate water or coral in warm. The order is the
 * real one (film in days, shells in weeks, the large growth in seasons), run fast.
 */
export const GROWTH_DAYS = [0.5, 2, 5] as const;
export const growthStage = (days: number) => GROWTH_DAYS.filter((need) => days >= need).length;
/** What a stage enters in the guide. */
export const grownAt = (stage: number, warm: boolean): GuideId[] => [...(stage >= 2 ? (["barnacle", "mussel"] as const) : []), ...(stage >= 3 ? [warm ? "coral" : "kelp"] as GuideId[] : [])];
