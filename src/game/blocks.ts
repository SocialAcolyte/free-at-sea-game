/**
 * Free building: modules a metre and a half on a side, set down one at a time on a grid, anywhere a hand can reach: on a
 * deck, out over the water, down under it. What a seastead is made of, with what each really weighs, so that the
 * whole of what has been built can be weighed against the water it pushes aside (Archimedes: it floats if the sea it
 * displaces weighs more than it does).
 *
 * Nothing here draws. A cell is three whole numbers, x and z across the water and y up; cell y = 0 stands on the
 * waterline's own level (a deck's planks are `DECK_Y` above that). Lengths are the game's units: one is 12 m.
 */

/** A module's side, in the game's units: 1.5 m. */
export const BLOCK = 0.125;
/** A module's volume in cubic metres. */
export const BLOCK_M3 = 3.375;
/** Sea water, kg to the cubic metre. */
export const SEA_DENSITY = 1025;

/**
 * The modules. `density` is what a whole module weighs for its volume, kg/m³, as it is built (a caisson is a hollow
 * shell, a float is foam in a skin, a frame is mostly air), not what its material weighs solid. `open` ones let the
 * water through and push none aside.
 */
export const MODULES = [
	{ id: "float", label: "Foam float", density: 60, open: false, tint: [0.93, 0.5, 0.16], about: "EPS foam in a polyurea skin: 60 kg/m³, lifts 16 times its weight" },
	{ id: "caisson", label: "Ferrocement caisson", density: 560, open: false, tint: [0.72, 0.73, 0.7], about: "A hollow hull of mesh and mortar: 560 kg/m³, floats with half its side showing" },
	{ id: "ballast", label: "Concrete ballast", density: 2400, open: false, tint: [0.42, 0.43, 0.44], about: "Solid concrete, low down: 2400 kg/m³, steadies what stands over it" },
	{ id: "frame", label: "Steel frame", density: 190, open: true, tint: [0.36, 0.42, 0.5], about: "Galvanised truss: 190 kg/m³, the sea runs through it" },
	{ id: "deck", label: "Timber deck", density: 420, open: false, tint: [0.74, 0.6, 0.42], about: "Laminated timber: 420 kg/m³" },
	{ id: "wall", label: "Composite wall", density: 300, open: false, tint: [0.94, 0.93, 0.88], about: "Fibre-reinforced sandwich panel: 300 kg/m³" },
	{ id: "glass", label: "Acrylic window", density: 330, open: false, tint: [0.56, 0.8, 0.84], about: "Cast acrylic, as an aquarium's: 330 kg/m³ as a walled module" },
	{ id: "lamp", label: "Lamp", density: 150, open: true, tint: [1, 0.86, 0.5], about: "A light on a cage" },
	// ── What keeps people alive out there. The figures are a day's, for one module, from docs/sea-facts.md. ──
	{ id: "solar", label: "Solar panel", density: 90, open: true, tint: [0.1, 0.16, 0.34], about: "220 W/m² at peak, 15% of that round the clock: 1.8 kWh a day, under open sky", power: 1.8, needs: "sky" },
	{ id: "wind", label: "Marine turbine", density: 120, open: true, tint: [0.9, 0.92, 0.94], about: "400 W in a 24-knot wind, a quarter of that on the average day: 2.4 kWh a day, under open sky", power: 2.4, needs: "sky" },
	{ id: "wave", label: "Wave float", density: 300, open: false, tint: [0.96, 0.78, 0.16], about: "A 10 kW floater on an arm, a fifth of that on the average sea: 48 kWh a day, at the waterline", power: 48, needs: "waterline" },
	{ id: "battery", label: "Battery bank", density: 900, open: false, tint: [0.2, 0.24, 0.28], about: "Carries the night: counted with the power, not made by it", power: 0 },
	{ id: "desal", label: "Reverse osmosis", density: 500, open: false, tint: [0.3, 0.62, 0.78], about: "Sea water through a membrane: 1 m³ of fresh a day for 4.5 kWh", power: -4.5, water: 1 },
	{ id: "tank", label: "Water tank", density: 150, open: false, tint: [0.24, 0.44, 0.7], about: "3 m³ of fresh water, and the rain off whatever roof drains to it" },
	{ id: "bed", label: "Hydroponic bed", density: 260, open: true, tint: [0.36, 0.66, 0.3], about: "Lettuce under cover, 32 kg per m² a year: 0.2 kg a day, for 0.6 kWh of pumps and light", power: -0.6, food: 0.2 },
	{ id: "mussel", label: "Mussel line", density: 80, open: true, tint: [0.16, 0.2, 0.3], about: "Rope under the water, 11 kg of mussels a metre a year: 0.25 kg a day, and they clean the water they feed from", food: 0.25, needs: "under" },
	{ id: "kelp", label: "Kelp line", density: 60, open: true, tint: [0.42, 0.4, 0.14], about: "Sugar kelp, 6 to 9 kg a metre of line a year: 0.18 kg a day, under the water", food: 0.18, needs: "under" },
] as const;
/** What one person needs in a day, to live out there: water (the basic 50 litres), power, and food. */
export const NEEDS = { water: 0.05, power: 3, food: 1.8 } as const;
/** A module's material, shape, turn and paint as one number, for sending; and back. */
export const packModule = (one: { id: string; shape: string; turn: number; colour: number }) => ((MODULES.findIndex((m) => m.id === one.id) * 16 + SHAPES.findIndex((sh) => sh.id === one.shape)) * 4 + (one.turn & 3)) * 16 + (one.colour & 15);
export const unpackModule = (code: number) => ({ id: MODULES[Math.floor(code / 1024)]?.id ?? "deck", shape: SHAPES[Math.floor(code / 64) % 16]?.id ?? "block", turn: Math.floor(code / 16) % 4, colour: code % 16 });
export type ModuleId = (typeof MODULES)[number]["id"];
export const moduleOf = (id: string) => MODULES.find((m) => m.id === id);

/**
 * What a module is shaped as. `fill` is the share of its cell it takes up (for its weight); `walk` is what it is to
 * somebody on foot: "solid" stands in the way and is stood on at its top, "floor" is a slab at the foot of its cell,
 * stood on there, and "open" is walked through (a doorway, the arch over one). `seals` ones keep the sea out of a
 * space they close: a door does, shut behind whoever goes through; an arch does not.
 */
export const SHAPES = [
	{ id: "block", label: "Block", fill: 1, walk: "solid", seals: true },
	{ id: "floor", label: "Floor", fill: 0.16, walk: "floor", seals: true },
	{ id: "wall", label: "Wall", fill: 0.3, walk: "solid", seals: true },
	{ id: "window", label: "Window", fill: 0.3, walk: "solid", seals: true },
	{ id: "door", label: "Door", fill: 0.2, walk: "open", seals: true },
	{ id: "arch", label: "Arch", fill: 0.2, walk: "open", seals: false },
	{ id: "roof", label: "Roof", fill: 0.5, walk: "solid", seals: true },
	{ id: "stair", label: "Stair", fill: 0.5, walk: "solid", seals: false },
	{ id: "pillar", label: "Pillar", fill: 0.12, walk: "solid", seals: false },
	{ id: "rail", label: "Rail", fill: 0.05, walk: "solid", seals: false },
] as const;
export type ShapeId = (typeof SHAPES)[number]["id"];
export const shapeOf = (id: string) => SHAPES.find((sh) => sh.id === id);

/** Paints. The first is the module's own, unpainted. */
export const COLOURS = [
	{ id: "own", label: "Bare", tint: null },
	{ id: "white", label: "White", tint: [0.95, 0.94, 0.9] },
	{ id: "sand", label: "Sand", tint: [0.86, 0.78, 0.6] },
	{ id: "coral", label: "Coral", tint: [0.93, 0.45, 0.38] },
	{ id: "sun", label: "Sun", tint: [0.97, 0.78, 0.25] },
	{ id: "teal", label: "Teal", tint: [0.16, 0.55, 0.56] },
	{ id: "navy", label: "Navy", tint: [0.12, 0.2, 0.38] },
	{ id: "slate", label: "Slate", tint: [0.36, 0.4, 0.45] },
] as const;

export type Cell = readonly [number, number, number];
/** One module where it stands: its cell, what it is made of, its shape, how many quarter turns it is turned, and its paint (an index into `COLOURS`). */
export interface Placed {
	at: Cell;
	id: ModuleId;
	shape: ShapeId;
	turn: number;
	colour: number;
	/** When it was set down, by the world's clock in seconds: what grows on it under the water grows from then. */
	born: number;
}
const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

/** How thick a floor's slab is. */
export const SLAB = 0.02;
/** How high above the water's own level a deck's planks are, in cells: what stands on a deck starts here. */
export const DECK_Y = 0.36;

/**
 * The cell a point is in. `origin` is where cell 0, 0, 0 has its low corner across the water; cell y = 0 has its
 * foot at the planks of a deck (`DECK_Y` over the water), so a few cells down is under the water.
 */
export const cellAt = (x: number, y: number, z: number, origin: { x: number; z: number }): Cell => [Math.floor((x - origin.x) / BLOCK), Math.floor((y - DECK_Y) / BLOCK), Math.floor((z - origin.z) / BLOCK)];
/** The low corner of a cell. */
export const cornerOf = ([x, y, z]: Cell, origin: { x: number; z: number }) => ({ x: origin.x + x * BLOCK, y: DECK_Y + y * BLOCK, z: origin.z + z * BLOCK });

export type BlockSave = [number, number, number, string, string?, number?, number?, number?][];
const SIDES6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;

export const createBlocks = (saved: BlockSave = []) => {
	const cells = new Map<string, Placed>();
	/** Empty cells the sea cannot reach, shut in by modules that seal: found again whenever anything changes. */
	let airAt = -1;
	let air = new Set<string>();
	const findAir = () => {
		if (airAt === stamp) return air;
		airAt = stamp;
		air = new Set<string>();
		if (!cells.size) return air;
		const sealed = (k: string) => {
			const there = cells.get(k);
			return !!there && (shapeOf(there.shape)?.seals ?? false) && !(moduleOf(there.id)?.open ?? false);
		};
		let [x0, x1, y0, y1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
		for (const { at } of cells.values()) [x0, x1, y0, y1, z0, z1] = [Math.min(x0, at[0]), Math.max(x1, at[0]), Math.min(y0, at[1]), Math.max(y1, at[1]), Math.min(z0, at[2]), Math.max(z1, at[2])];
		[x0, x1, y0, y1, z0, z1] = [x0 - 1, x1 + 1, y0 - 1, y1 + 1, z0 - 1, z1 + 1];
		if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 4_000_000) return air;
		// Everything the sea reaches from outside the box; what is left empty is shut in.
		const reached = new Set<string>();
		const queue: [number, number, number][] = [[x0, y0, z0]];
		reached.add(key(x0, y0, z0));
		while (queue.length) {
			const [x, y, z] = queue.pop() as [number, number, number];
			for (const [dx, dy, dz] of SIDES6) {
				const [nx, ny, nz] = [x + dx, y + dy, z + dz];
				if (nx < x0 || nx > x1 || ny < y0 || ny > y1 || nz < z0 || nz > z1) continue;
				const k = key(nx, ny, nz);
				if (reached.has(k) || sealed(k)) continue;
				reached.add(k);
				queue.push([nx, ny, nz]);
			}
		}
		for (let x = x0 + 1; x < x1; x++) for (let y = y0 + 1; y < y1; y++) for (let z = z0 + 1; z < z1; z++) if (!reached.has(key(x, y, z)) && !sealed(key(x, y, z))) air.add(key(x, y, z));
		return air;
	};
	/** Each column's cells, lowest first: walking asks about columns many times a frame. */
	const columns = new Map<string, number[]>();
	const column = (x: number, z: number) => columns.get(`${x},${z}`) ?? [];
	const index = (x: number, y: number, z: number) => {
		const k = `${x},${z}`;
		const list = columns.get(k) ?? [];
		list.push(y);
		list.sort((a, b) => a - b);
		columns.set(k, list);
	};
	let stamp = 0;
	const api = {
		get size() {
			return cells.size;
		},
		/** Goes up whenever anything is put or taken: what draws them looks at this. */
		stamp: () => stamp,
		/** The heights of the modules in one column of the grid. */
		stack: (x: number, z: number): readonly number[] => column(x, z),
		has: (x: number, y: number, z: number) => cells.has(key(x, y, z)),
		get: (x: number, y: number, z: number) => cells.get(key(x, y, z))?.id ?? null,
		all: () => [...cells.values()],
		at: (x: number, y: number, z: number) => cells.get(key(x, y, z)) ?? null,
		/** Whether a cell is shut in from the sea: a room, dry however deep it is. */
		dry: (x: number, y: number, z: number) => findAir().has(key(x, y, z)),
		/** Whether what is in a cell stops a swimmer: anything but a doorway or an arch. */
		solid(x: number, y: number, z: number) {
			const there = cells.get(key(x, y, z));
			return !!there && shapeOf(there.shape)?.walk !== "open";
		},
		/** Puts a module in a cell, shaped, turned and painted. False if there is one there, or it is not a module, a shape or a paint there is. */
		put(x: number, y: number, z: number, id: string, shape = "block", turn = 0, colour = 0, born = 0) {
			if (cells.has(key(x, y, z)) || !moduleOf(id) || !shapeOf(shape) || !COLOURS[colour] || ![x, y, z].every(Number.isInteger)) return false;
			cells.set(key(x, y, z), { at: [x, y, z], id: id as ModuleId, shape: shape as ShapeId, turn: ((Math.round(turn) % 4) + 4) % 4, colour, born: Number.isFinite(born) ? born : 0 });
			index(x, y, z);
			stamp++;
			return true;
		},
		/** Takes the module out of a cell. Its id, or null if the cell was empty. */
		take(x: number, y: number, z: number) {
			const there = cells.get(key(x, y, z));
			if (!there) return null;
			cells.delete(key(x, y, z));
			const k = `${x},${z}`;
			const left = column(x, z).filter((v) => v !== y);
			if (left.length) columns.set(k, left);
			else columns.delete(k);
			stamp++;
			return there.id;
		},
		/**
		 * Along a ray from `from` in direction `dir` (need not be a unit), out to `reach`: the first module it meets and
		 * the empty cell in front of the face it struck (where another would go). Null if it meets none.
		 */
		cast(from: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, reach: number, origin: { x: number; z: number }): { hit: Cell; before: Cell; far: number } | null {
			const n = Math.hypot(dir.x, dir.y, dir.z) || 1;
			const d = [dir.x / n, dir.y / n, dir.z / n] as const;
			const p = [(from.x - origin.x) / BLOCK, (from.y - DECK_Y) / BLOCK, (from.z - origin.z) / BLOCK];
			let cell = p.map(Math.floor) as [number, number, number];
			const step = d.map((v) => (v > 0 ? 1 : -1));
			const tDelta = d.map((v) => (v === 0 ? Infinity : Math.abs(1 / v)));
			const tMax = d.map((v, k) => (v === 0 ? Infinity : ((v > 0 ? cell[k]! + 1 - p[k]! : p[k]! - cell[k]!) as number) / Math.abs(v)));
			let before = cell;
			let t = 0;
			const most = reach / BLOCK;
			for (let guard = 0; guard < 400 && t <= most; guard++) {
				if (cells.has(key(...cell)) && guard > 0) return { hit: cell, before, far: t * BLOCK };
				before = cell;
				const k = tMax[0]! <= tMax[1]! && tMax[0]! <= tMax[2]! ? 0 : tMax[1]! <= tMax[2]! ? 1 : 2;
				t = tMax[k]!;
				tMax[k] = tMax[k]! + tDelta[k]!;
				cell = [...cell] as [number, number, number];
				cell[k] = cell[k]! + step[k]!;
			}
			return null;
		},
		/**
		 * For somebody whose feet are at height `feet` (the game's units, above the water's level) at a point: the top
		 * of the highest module they could be standing on or step up onto (no more than `step` above their feet), or
		 * null if there is none under them; and whether a module stands in the way of their body there (`tall` high).
		 */
		underfoot(x: number, z: number, feet: number, origin: { x: number; z: number }, step = BLOCK + 0.02, tall = 0.16) {
			const [cx, , cz] = cellAt(x, 0, z, origin);
			let top: number | null = null;
			// A floor is a slab at the foot of its cell; a doorway and an arch are not there at all, to somebody walking.
			const span = (y: number): [number, number] | null => {
				const walk = shapeOf(cells.get(key(cx, y, cz))?.shape ?? "block")?.walk;
				if (walk === "open") return null;
				return [DECK_Y + y * BLOCK, DECK_Y + y * BLOCK + (walk === "floor" ? SLAB : BLOCK)];
			};
			for (const y of column(cx, cz)) {
				const here = span(y)?.[1];
				if (here !== undefined && here <= feet + step) top = here;
			}
			const stand = top ?? feet;
			const blocked = column(cx, cz).some((y) => {
				const at = span(y);
				return !!at && at[0] < stand + tall && at[1] > stand + 0.02;
			});
			return { top, blocked };
		},
		/**
		 * The whole of it weighed against the sea, in tonnes: what it weighs, what the water it sits in pushes back
		 * with (each closed module below the waterline displaces its volume, one across the waterline the part of it that is under), and the difference.
		 */
		buoyancy() {
			let [mass, lift] = [0, 0];
			// How much of a cell is under the still water: all of it, none, or the part of one that lies across the waterline.
			const under = (y: number) => Math.min(1, Math.max(0, -(DECK_Y + y * BLOCK) / BLOCK));
			for (const { at, id, shape } of cells.values()) {
				const m = moduleOf(id);
				const fill = shapeOf(shape)?.fill ?? 1;
				if (!m) continue;
				mass += (m.density * BLOCK_M3 * fill) / 1000;
				if (!m.open) lift += (SEA_DENSITY * BLOCK_M3 * fill * under(at[1])) / 1000;
			}
			// A room the sea is shut out of pushes aside its whole volume of it: that is what a hull is.
			let rooms = 0;
			for (const k of findAir()) {
				const y = Number(k.split(",")[1]);
				rooms++;
				lift += (SEA_DENSITY * BLOCK_M3 * under(y)) / 1000;
			}
			// Where the weight is and where the lift is, in metres above the water: with the weight under the lift it rights
			// itself; with it far over, it wants to turn turtle.
			let [weightAt, liftAt, lifted] = [0, 0, 0];
			for (const { at, id, shape } of cells.values()) {
				const m = moduleOf(id);
				if (!m) continue;
				const share = shapeOf(shape)?.fill ?? 1;
				const middle = (DECK_Y + (at[1] + 0.5) * BLOCK) * 12;
				weightAt += m.density * share * middle;
				if (!m.open) {
					liftAt += share * under(at[1]) * middle;
					lifted += share * under(at[1]);
				}
			}
			for (const k of findAir()) {
				const y = Number(k.split(",")[1]);
				liftAt += under(y) * (DECK_Y + (y + 0.5) * BLOCK) * 12;
				lifted += under(y);
			}
			const weightHigh = mass > 0 ? weightAt / ((mass * 1000) / BLOCK_M3) : 0;
			const liftHigh = lifted > 0 ? liftAt / lifted : 0;
			return { mass, lift, spare: lift - mass, count: cells.size, rooms, weightHigh, liftHigh, steady: lifted > 0 && weightHigh <= liftHigh + 1.5 };
		},
		/**
		 * What it makes and uses in a day, and how many people that keeps: power (kWh), fresh water (m³) and food (kg),
		 * each module doing its part only where it can (a panel under open sky, a mussel line under the water, a wave
		 * float at the waterline), and whichever of the three runs short first setting the number.
		 */
		systems() {
			let [made, used, water, food, store] = [0, 0, 0, 0, 0];
			const idle: string[] = [];
			for (const { at, id } of cells.values()) {
				const m = moduleOf(id) as { power?: number; water?: number; food?: number; needs?: string; label: string } | undefined;
				if (!m || (m.power === undefined && m.water === undefined && m.food === undefined && id !== "tank")) continue;
				const [low, high] = [DECK_Y + at[1] * BLOCK, DECK_Y + (at[1] + 1) * BLOCK];
				const ok = m.needs === "sky" ? !column(at[0], at[2]).some((y) => y > at[1]) && low >= 0 : m.needs === "under" ? high <= 0.02 : m.needs === "waterline" ? low < 0.12 && high > -0.12 : true;
				if (!ok) {
					idle.push(m.label);
					continue;
				}
				if ((m.power ?? 0) > 0) made += m.power ?? 0;
				else used -= m.power ?? 0;
				water += m.water ?? 0;
				food += m.food ?? 0;
				if (id === "tank") store += 3;
			}
			// With too little power, what runs on it (the membranes, the beds) makes that much less.
			const run = used > 0 ? Math.min(1, made / used) : 1;
			const [freshWater, grown] = [water * run, food * run];
			const spare = Math.max(0, made - used);
			const people = { power: spare / NEEDS.power, water: freshWater / NEEDS.water, food: grown / NEEDS.food };
			const keeps = Math.floor(Math.min(people.power, people.water, people.food) + 1e-9);
			const short = (Object.entries(people) as [keyof typeof people, number][]).sort((a, b) => a[1] - b[1])[0]?.[0] ?? "power";
			return { made, used, water: freshWater, food: grown, store, keeps, short, idle: [...new Set(idle)] };
		},
		/**
		 * Modules under the water with open sea over them, where life settles: each with how long it has been down
		 * (`clock` is the world's, in seconds). A sealed room's inside is dry and grows nothing.
		 */
		settled(clock: number) {
			const out: { at: Cell; age: number }[] = [];
			for (const { at, shape, born } of cells.values()) {
				if (DECK_Y + (at[1] + 1) * BLOCK > 0 || shapeOf(shape)?.walk === "open") continue;
				if (cells.has(key(at[0], at[1] + 1, at[2])) || findAir().has(key(at[0], at[1] + 1, at[2]))) continue;
				out.push({ at, age: Math.max(0, clock - born) });
			}
			return out;
		},
		save: (): BlockSave => [...cells.values()].map(({ at, id, shape, turn, colour, born }) => (shape === "block" && !turn && !colour && !born ? [at[0], at[1], at[2], id] : [at[0], at[1], at[2], id, shape, turn, colour, Math.round(born)])),
	};
	for (const row of saved) if (Array.isArray(row) && row.length >= 4) api.put(Number(row[0]), Number(row[1]), Number(row[2]), String(row[3]), typeof row[4] === "string" ? row[4] : "block", Number(row[5] ?? 0), Number(row[6] ?? 0), Number(row[7] ?? 0));
	stamp = 0;
	return api;
};
export type Blocks = ReturnType<typeof createBlocks>;
