/**
 * The tech tree's signs: one small line drawing to a thing that can be learned, in the hand of the map's own marks.
 * Each is a path about the origin, within nine or ten units of it, meant to be stroked with a round pen and never
 * filled. A thing with no drawing of its own gets its branch's, or a plain mark.
 */

/** A circle as a path, so that a sign is one path whatever is in it. */
const ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
/** A deck, seen from above. */
const hex = (x: number, y: number, r: number) => `${[0, 1, 2, 3, 4, 5].map((n) => `${n ? "L" : "M"}${(x + Math.cos((n * Math.PI) / 3) * r).toFixed(1)} ${(y + Math.sin((n * Math.PI) / 3) * r).toFixed(1)}`).join("")}Z`;

/** A round tube seen side on, along a line leaning up to the right: from `a` to `b` along it, `r` either side, as a closed outline. */
const draw = (a: number, b: number, r: number, lean = -0.52) => {
	const [c, s] = [Math.cos(lean), Math.sin(lean)];
	const at = (u: number, v: number) => `${(u * c - v * s).toFixed(1)} ${(u * s + v * c).toFixed(1)}`;
	return `M${at(a, -r)}L${at(b, -r)}L${at(b, r)}L${at(a, r)}Z`;
};
/** A telescope drawn out: the eyepiece's draw, the middle one, and the barrel with its shade. */
const SCOPE = `${draw(-9.6, -5, 1.3)}${draw(-5, -0.4, 2)}${draw(-0.4, 6.6, 2.7)}${draw(6.6, 9, 3.2)}`;
const VEST = "M-4-8L-8-4.5L-5.5-1.5V8H5.5V-1.5L8-4.5L4-8Q0-4.5-4-8ZM0-5.2V8M-5.5 2H5.5";
const SPEAR = "M-8 8L8-8M8-8L2.5-7M8-8L7-2.5M-5 2.5L-2.5 5";
const CRANE = "M-5.5 8.5V-6.5L7-3.5M-5.5-1L.6-5M7-3.5V2.5M7 2.5Q4.5 2.5 4.5 5Q4.5 7.2 7 7.2M-8.5 8.5H-2.5";
const BUNKS = "M-8-8V8.5M8-8V8.5M-8-2H8M-8 5H8M-8-4.5H-3.5V-2M-8 2.5H-3.5V5";
const TANK = "M-3-3.5Q-3-6.5 0-6.5Q3-6.5 3-3.5V7Q3 8.5 1.5 8.5H-1.5Q-3 8.5-3 7ZM0-6.5V-8.5M-2.5-8.5H2.5M-3 0H3M3-5H6V-1";
const LOCKER = "M-8-1.5H8V7.5H-8ZM-8-1.5L-6-6H6L8-1.5M-2 1.5H2";

const SIGNS: Record<string, string> = {
	// ── Water ──
	knife: "M-8.8 7.2L-4.6 3M-7.2 8.8L-3 4.6M-8.8 7.2L-7.2 8.8M-6.2 1L-1 6.2M-4.4 2.8L5.5-9L8.6-5.6Q6.5 2-2.8 4.4",
	net: `${ring(2.5, -2.5, 5.5)}M-8 8L-1.4 1.4M.5-7.6L7.6-.5M-2.4-4.6L4.6 2.4M4.6-7.4L-2.4-.4M7.4-4.6L.4 2.4`,
	mask: "M-8-4.5H8V.5Q8 5 4.5 5H3L1 2H-1L-3 5H-4.5Q-8 5-8 .5ZM-8-2H-9.8M8-2H9.8",
	spear: SPEAR,
	fins: "M-2.6-9.2H2.6L8 7.4L0 3.6L-8 7.4ZM-2.9-6H2.9M-1.6-3L-4.4 4.6M1.6-3L4.4 4.6",
	vest: VEST,
	wetsuit: "M-2.5-8.5Q0-6.5 2.5-8.5L8.5-4.5L6.5-1.5L3.5-3V8.5H.7V2H-.7V8.5H-3.5V-3L-6.5-1.5L-8.5-4.5Z",
	horn: "M-9 3.5Q-9-7.5 1-7.5Q8.5-7.5 8.5-1Q8.5 4 3.5 4Q0 4 0 .5Q0-2.2 2.8-2.2M-9 3.5L6 8.8Q9 5 8.5-1",
	tank: TANK,
	belt: "M-9.5-1.5H-6.5M-9.5 1.5H-6.5M-2.5-1.5H2.5M-2.5 1.5H2.5M6.5-1.5H9.5M6.5 1.5H9.5M-6.5-3.8H-2.5V3.8H-6.5ZM2.5-3.8H6.5V3.8H2.5Z",
	trust: "M-9.5 2.5Q-5.5-5 1.5-4.8Q6.5-4.5 9.8-.8Q6.5-.6 3.8 1Q-.5 3.6-5.5 2.6L-8.2 6ZM-2-4.6L.2-8.8L2.6-4.6M0 2.6L1.2 6",
	telescope: SCOPE,
	// ── Land ──
	torch: "M-2.6 0H2.6L1.2 9H-1.2ZM0-9.5Q6-3.5 2.8 0M0-9.5Q-6-3.5-2.8 0M0-4.5Q1.9-2.4 .8 0",
	fire: "M0-9Q5.8-2.5 3.2 1.6Q0 4.6-3.2 1.6Q-5.8-2.5 0-9ZM-8.5 8.5L6.5 3.8M8.5 8.5L-6.5 3.8",
	boots: "M-9.5 6.5H9.5M-9.5 6.5Q-9.5 3.8-6.5 3.8H6.5Q9.5 3.8 9.5 6.5M-5 3.8Q-4-3.4 1-4L3.5 3.8M-2.4-2.4L7.2 3.8",
	smoke: "M-8.5 8.5L-5.8-7.5M8.5 8.5L5.8-7.5M-7.5-5.5H7.5M-3-5.5V-2.8M-3-2.8Q-5.3 1-3 5Q-.7 1-3-2.8ZM3-5.5V-2.8M3-2.8Q.7 1 3 5Q5.3 1 3-2.8Z",
	cache: "M-7.5-1H7.5V7.5H-7.5ZM-7.5-1Q-7.5-7.5 0-7.5Q7.5-7.5 7.5-1M-1.6-1V2.2H1.6V-1",
	helmet: "M-7.5 3.5Q-7.5-7.8 0-7.8Q7.5-7.8 7.5 3.5M-9.8 3.5H9.8M0-7.8V-3.2",
	lamp: "M-3.6-2H3.6L4.8 8H-4.8ZM-2.6-2V-4.6H2.6V-2M-2-4.6Q-2-9.5 0-9.5Q2-9.5 2-4.6M0 5.6Q2.3 3.4 0 .8Q-2.3 3.4 0 5.6Z",
	greaves: "M-4.2-8.8H4.2L3 4.4L5.6 8.8H-5.6L-3 4.4ZM0-8.8V4.4M-3.7-3.6H3.7",
	// ── Boat ──
	locker: LOCKER,
	boatNet: "M-9-6.8L9 0L-9 6.8ZM-4.5-5.1V5.1M0-3.4V3.4M-9-2.3H3M-9 2.3H3",
	boatLamp: `${ring(0, -1, 3.2)}M0-6.6V-9.4M4.3-5.3L6.3-7.3M-4.3-5.3L-6.3-7.3M5.6-1H8.6M-5.6-1H-8.6M0 2.2V8.8M-3.6 8.8H3.6`,
	boatArm: CRANE,
	engine: `${ring(0, 0, 1.6)}M0-1.6Q-4.5-5 0-9.5Q4.5-5 0-1.6ZM1.4 .8Q6.6-1.4 8.2 4.75Q2.1 6.4 1.4 .8ZM-1.4 .8Q-2.1 6.4-8.2 4.75Q-6.6-1.4-1.4 .8Z`,
	// ── Building ──
	street: "M-5.8 8.8L-2.2-8.8M5.8 8.8L2.2-8.8M0 7.6V4.6M0 1.6V-1.4M0-4.4V-7",
	fish: "M-9 0Q-2.5-6.8 4.5 0Q-2.5 6.8-9 0ZM4.5 0L9.5-4.2V4.2ZM-5.4-.9V-.8",
	farm: "M0 7V-1M0-1Q-6.8-1-6.8-8.5Q0-8.5 0-1ZM0 2.4Q6.2 2.4 6.2-4Q0-4 0 2.4ZM-9 7H9",
	grass: `${ring(0, -3.2, 5.6)}M0 8.8V2.4M0 5.4L3.2 2.2M-5 8.8H5`,
	solar: "M-9 1.5L-5-7.5H9L5 1.5ZM-7-3H7M-.3-7.5L-4.3 1.5M4.3-7.5L.3 1.5M-2 1.5V8.8M-5.2 8.8H1.2",
	kelp: "M-4 9Q-8.5 4.5-4 0Q.5-4.5-4-9M3.5 9Q-1 5 3.5 1Q8-3 3.5-7M-9.5 9H9.5",
	upper: "M-9 3.6L0 7.4L9 3.6L0-.2ZM-9-3.6L0 .2L9-3.6L0-7.4ZM-9-3.6V3.6M9-3.6V3.6",
	lower: "M-9.5-6Q-7.2-8.3-4.8-6T0-6T4.8-6T9.5-6M-7-2.5H7V8.5H-7ZM-7 3H7M-2.3-2.5V8.5M2.3-2.5V8.5",
	habitat: "M-9 8.5Q-9-1.5 0-1.5Q9-1.5 9 8.5M-4.2 8.5Q-4.2 3.6 0 3.6Q4.2 3.6 4.2 8.5M-4-6.2Q-1.2-9 1.6-6.2Q-1.2-3.4-4-6.2ZM1.6-6.2L4.4-8.4V-4Z",
	coral: "M0 9V2.5M0 2.5Q-5.6 2-5.6-4.6M-5.6-1L-8.8-3.6M0 2.5Q5.6 2 5.6-5.6M5.6-1.6L8.8-4.2M0 2.5V-8.5M0-3.6L-2.6-6.8",
	mine: "M-8.5 9L3.6-3.1M-4-8Q4.6-9 9 3.6M-1.6-6.4L5.4.6",
	drones: `M-4.2-4.2L4.2 4.2M4.2-4.2L-4.2 4.2${ring(-6.2, -6.2, 2.7)}${ring(6.2, -6.2, 2.7)}${ring(-6.2, 6.2, 2.7)}${ring(6.2, 6.2, 2.7)}`,
	wind: "M0 9.5V0M0 0V-9.5M0 0L8.2 4.7M0 0L-8.2 4.7M-3.2 9.5H3.2",
	foundation: "M-9.5-6.8H9.5M-5.6-6.8V9M0-6.8V9M5.6-6.8V9M-9.5 4.6Q-7.2 2.4-4.8 4.6T0 4.6T4.8 4.6T9.5 4.6",
	factory: "M-9.2 8.8V-.5L-4.6-3.6V-.5L0-3.6V-.5H3.6V-9H7.2V8.8ZM-6 4.2H-3.2M-.6 4.2H2.2",
	lighthouse: "M-3.6 9L-1.9-3H1.9L3.6 9ZM-2.9-3V-6.6H2.9V-3M-2.9-6.6L0-9.4L2.9-6.6M4.8-4.9L9-6.6M-4.8-4.9L-9-6.6M-2.7 2.6H2.7",
	port: `${ring(0, -7.2, 1.9)}M0-5.3V8.8M-4.2-2H4.2M-7.8 2.6Q-6.8 8.8 0 8.8Q6.8 8.8 7.8 2.6M-7.8 2.6L-9.5 5M-7.8 2.6L-5.4 3.8M7.8 2.6L9.5 5M7.8 2.6L5.4 3.8`,
	greenhouse: "M-9 9V-1.5L0-8.5L9-1.5V9ZM-9-1.5H9M-3 9V-1.5M3 9V-1.5M0-8.5V-1.5",
	tidal: "M-9.5 5.5Q-7.2 3.2-4.8 5.5T0 5.5T4.8 5.5T9.5 5.5M-9.5 9Q-7.2 6.7-4.8 9T0 9T4.8 9T9.5 9M0 2.4V-3M0-3L-5.5-6.8M0-3L5.5-6.8M0-3V-9.4",
	aquarium: "M-9 7.5Q-9-8 0-8Q9-8 9 7.5ZM-5 1Q-1.6-2.8 2.2 1Q-1.6 4.8-5 1ZM2.2 1L5-1.4V3.4Z",
	rig: "M-4.6 5L0-9.5L4.6 5M-3.5 1.5H3.5M-2.3-2.6H2.3M-3.5 1.5L2.3-2.6M3.5 1.5L-2.3-2.6M-9 5H9M-6.2 5V9.4M6.2 5V9.4",
	// ── People ──
	bunks: BUNKS,
	comms: `${ring(0, -4.6, 1.6)}M0-3V8.8M-3.6 8.8H3.6M-3.8-8.2Q-6.2-4.6-3.8-1M3.8-8.2Q6.2-4.6 3.8-1M-6.8-9.8Q-10.4-4.6-6.8 .6M6.8-9.8Q10.4-4.6 6.8 .6`,
	galley: "M-7.2-2H7.2V3Q7.2 8.8 0 8.8Q-7.2 8.8-7.2 3ZM-9.8-2H9.8M-3-4.6Q-4.6-6.8-3-9.4M2.6-4.6Q1-6.8 2.6-9.4",
	school: "M0-5.2V7.8M0-5.2Q-4.6-8.4-9.4-6.2V6.8Q-4.6 4.6 0 7.8M0-5.2Q4.6-8.4 9.4-6.2V6.8Q4.6 4.6 0 7.8",
	clinic: "M-2.7-8.8H2.7V-2.7H8.8V2.7H2.7V8.8H-2.7V2.7H-8.8V-2.7H-2.7Z",
	base: `${hex(-3.2, 2.6, 6)}${hex(5.6, -5, 3.6)}`,
	station: "M-3.2-8.8H3.2M-1.9-8.8V-2L-7.4 7.2Q-8 8.8-6.2 8.8H6.2Q8 8.8 7.4 7.2L1.9-2V-8.8M-4.8 3H4.8",
	lane: `${ring(-6.8, 5.8, 2.1)}${ring(6.8, -5.8, 2.1)}M-5 3.6L-3.6 1.6M-2.2-.2L-.4-1.9M1.4-3.1L3.6-4.3`,
	hall: "M-9-3L0-9L9-3ZM-6.2-3V6M-2.1-3V6M2.1-3V6M6.2-3V6M-9.4 6H9.4M-9.4 8.8H9.4",
	// ── The town's research ──
	nets: "M-8.8 0L0-8.8L8.8 0L0 8.8ZM-4.4-4.4L4.4 4.4M-4.4 4.4L4.4-4.4M0-8.8V8.8M-8.8 0H8.8",
	rotation: "M6.6-3.6A7.5 7.5 0 0 0-7-2.7M-7-2.7L-7.7-7.2M-7-2.7L-2.6-3.7M-6.6 3.6A7.5 7.5 0 0 0 7 2.7M7 2.7L7.7 7.2M7 2.7L2.6 3.7",
	seams: "M-9.5-5.5Q-4.8-8.8 0-5.5T9.5-5.5M-9.5 0Q-4.8-3.3 0 0T9.5 0M-9.5 5.5Q-4.8 2.2 0 5.5T9.5 5.5M2.6 2.7L4.4 .9L6.2 2.7L4.4 4.5Z",
	yard: CRANE,
	bulk: "M-9 1H-1V9H-9ZM1 1H9V9H1ZM-4-7.6H4V1M-4-7.6V1",
	tugs: "M-9.8 1.6L-6.6 6.8H6.6L9.8 1.6ZM-3.6 1.6V-4.6H3.6V1.6M0-4.6V-9M-1.2-1.6H1.2",
	pilots: `${ring(0, 0, 5.2)}${ring(0, 0, 1.5)}M0-1.5V-9M0 1.5V9M-1.5 0H-9M1.5 0H9M1.1-1.1L6.4-6.4M-1.1-1.1L-6.4-6.4M1.1 1.1L6.4 6.4M-1.1 1.1L-6.4 6.4`,
	market: "M-9-3Q-9-9 0-9Q9-9 9-3ZM-9-3Q-7.5-.4-6-3Q-4.5-.4-3-3Q-1.5-.4 0-3Q1.5-.4 3-3Q4.5-.4 6-3Q7.5-.4 9-3M-6.8-1.4V9M6.8-1.4V9M-6.8 3.8H6.8",
	clerks: "M-8.5 9L0 .5M0 .5Q1-7.4 9-9Q8-.5 0 .5ZM2-1.6L5.8-5.4M-8.5 9H-2.5",
	festival: "M-9.8-7.4Q0-2.6 9.8-7.4M-6.5-5.4L-4.7-.4L-2.7-4.1M-1.8-3.9L0 1L1.8-3.9M2.7-4.1L4.7-.4L6.5-5.4M-9.8 1Q0 5.8 9.8 1M-5.6 3L-4 7.6L-2.2 4M2.2 4L4 7.6L5.6 3",
	relief: `${ring(0, 0, 8.8)}${ring(0, 0, 4.1)}M-2.9-2.9L-6.2-6.2M2.9-2.9L6.2-6.2M-2.9 2.9L-6.2 6.2M2.9 2.9L6.2 6.2`,
	// ── Stand-ins (`?fake`) ──
	harpoon: SPEAR,
	sling: "M-6-2H6L7.6 8.8H-7.6ZM-3.6-2Q-3.6-8.8 0-8.8Q3.6-8.8 3.6-2",
	hide: VEST,
	plate: VEST,
	bench: "M-9.5-3.2H9.5V-.6H-9.5ZM-6.8-.6V8.8M6.8-.6V8.8M-6.8 4.2H6.8",
	bed: BUNKS,
	still: TANK,
	ram: LOCKER,
};

/** A branch's own sign, for a thing with none: water, land, a hull, a deck, a person. */
const BRANCH: Record<string, string> = {
	Water: "M-9.5-3Q-4.8-6.6 0-3T9.5-3M-9.5 3Q-4.8-.6 0 3T9.5 3",
	Land: "M-9.5 7L-3-5.5L1.5 2L4.5-2L9.5 7Z",
	Boat: "M-9.8 1.6L-6.6 6.8H6.6L9.8 1.6ZM-3.6 1.6V-4.6H3.6V1.6",
	Building: hex(0, 0, 8.5),
	People: `${ring(0, -4.6, 3.4)}M-7.5 9Q-7.5 1.4 0 1.4Q7.5 1.4 7.5 9`,
};
const PLAIN = "M0-8.5L8.5 0L0 8.5L-8.5 0ZM0-3V3M-3 0H3";

/** The sign for a node of the tree, by its id; failing that by its branch. */
export const signOf = (id: string, branch = "") => SIGNS[id] ?? BRANCH[branch] ?? PLAIN;
