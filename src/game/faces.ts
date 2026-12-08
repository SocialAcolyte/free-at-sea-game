/** People: a drawn face that shows a mood, and the scribble they speak in. */

export type Mood = "happy" | "fine" | "sad";

const SKIN = ["#f2c9a1", "#e0a878", "#c68b5e", "#9c6a43", "#f6d7b8", "#7b4f32"];
const HAIR = ["#2b211c", "#5a3a22", "#b9772f", "#d9c38a", "#8d8d92", "#1d2a44"];

const pick = <T>(list: readonly T[], n: number) => list[Math.floor(n * list.length) % list.length] as T;
const frac = (v: number) => v - Math.floor(v);

/** A face for person `id`, as SVG markup. The mouth and brows carry the mood. */
export const face = (id: number, mood: Mood) => {
	const [a, b, c] = [frac(Math.sin(id * 12.9898) * 43758.5), frac(Math.sin(id * 78.233) * 12543.1), frac(Math.sin(id * 3.17) * 9311.7)];
	const mouth = mood === "happy" ? "M21 39 Q32 50 43 39" : mood === "sad" ? "M22 45 Q32 36 42 45" : "M23 42 H41";
	const brows =
		mood === "sad"
			? "M17 24 L27 21 M47 24 L37 21"
			: mood === "happy"
				? "M17 21 Q22 18 27 21 M37 21 Q42 18 47 21"
				: "M17 22 H27 M37 22 H47";
	const hair = c < 0.33 ? "M9 28 Q10 6 32 6 Q54 6 55 28 Q44 14 32 15 Q20 14 9 28Z" : c < 0.66 ? "M8 30 Q6 4 32 5 Q58 4 56 30 Q50 18 40 16 Q28 20 8 30Z" : "M12 22 Q16 5 32 6 Q48 5 52 22 Q32 12 12 22Z";
	const tear = mood === "sad" ? '<path d="M45 31 q3 5 0 7 q-3 -2 0 -7Z" fill="#8fd3ff"/>' : "";
	return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="33" r="25" fill="${pick(SKIN, a)}"/><path d="${hair}" fill="${pick(HAIR, b)}"/><circle cx="23" cy="30" r="2.6" fill="#1b1b1f"/><circle cx="41" cy="30" r="2.6" fill="#1b1b1f"/>${tear}<path d="${brows}" stroke="#1b1b1f" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="${mouth}" stroke="#1b1b1f" stroke-width="2.6" stroke-linecap="round" fill="none"/>${mood === "happy" ? '<circle cx="17" cy="38" r="3.4" fill="#ff8f8f" opacity=".45"/><circle cx="47" cy="38" r="3.4" fill="#ff8f8f" opacity=".45"/>' : ""}</svg>`;
};

/** A couple of lines of handwriting nobody can read, written out as it is spoken. */
export const scribble = (words = 7) => {
	let d = "";
	let x = 4;
	let y = 14;
	for (let w = 0; w < words; w++) {
		const length = 14 + Math.random() * 30;
		if (x + length > 236) {
			x = 4;
			y += 20;
		}
		d += `M${x.toFixed(1)} ${y}`;
		for (let t = 3; t < length; t += 3 + Math.random() * 2) {
			d += `L${(x + t).toFixed(1)} ${(y + (Math.random() - 0.5) * 11).toFixed(1)}`;
		}
		x += length + 9;
	}
	return `<svg viewBox="0 0 240 ${y + 12}" aria-hidden="true"><path d="${d}" pathLength="1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
};

const FIRST = ["Mara", "Otis", "Lena", "Kofi", "Ines", "Tavi", "Noor", "Emil", "Suki", "Bram", "Zola", "Idris", "Wren", "Paz", "Yuki", "Anders", "Hana", "Jory", "Marit", "Dov", "Esme", "Callum", "Sola", "Piet"];
const LAST = ["Voss", "Okoro", "Lind", "Mare", "Castell", "Brine", "Tanaka", "Reyes", "Holm", "Achebe", "Quay", "Moreau", "Sato", "Fenn", "Darrow", "Salt", "Marsh", "Ibarra", "Kell", "Strand", "Ojo", "Wick", "Pardoe", "Yun"];
/** People the story speaks of by name: nobody else in a town is called the same. */
const SPOKEN_FOR: ReadonlySet<string> = new Set([
	"Wren Salt",
	"Bram Holm",
	"Paz Reyes",
	"Noor Lind",
	"Ines Brine",
	"Emil Moreau",
	"Yuki Mare",
	"Idris Holm",
	"Anders Tanaka",
]);
/** Trades for residents who tend a machine built with the kit, by its part id (blocks.ts, or machines.ts `KIT_TO_COME`). */
export const TRADES: Record<string, string> = { pen: "Fisher", mussel: "Fisher", planter: "Farmer", bed: "Farmer", dredge: "Miner", cleat: "Docker", stall: "Trader", mast: "Radio Operator", dock: "Drone Pilot" };
/** And for those that don't. Each is called on by some visitor's card (incidents.ts) or by the story. */
const CALLINGS = ["Teacher", "Doctor", "Lawyer", "Engineer", "Scientist", "Journalist", "Diplomat", "Cook", "Carpenter", "Sailor", "Musician", "Baker"];

/** A number from 0 up to 1 that is always the same for the same person and the same `salt`. */
export const roll = (id: number, salt: number) => frac(Math.sin(id * salt + salt * 0.37) * 43758.5453);
/** One of a list, always the same one for the same person and `salt`. */
export const chosen = <T>(list: readonly T[], id: number, salt: number): T => pick(list, roll(id, salt));

export const nameOf = (id: number) => {
	const first = pick(FIRST, frac(Math.sin(id * 5.31) * 7919.3));
	const at = Math.floor(frac(Math.sin(id * 9.77) * 3571.9) * LAST.length) % LAST.length;
	// A name the story has given to somebody takes the next surname along.
	for (let n = 0; n < LAST.length; n++) {
		const name = `${first} ${LAST[(at + n) % LAST.length]}`;
		if (!SPOKEN_FOR.has(name)) return name;
	}
	return `${first} ${LAST[at]}`;
};
export const callingOf = (id: number) => pick(CALLINGS, frac(Math.sin(id * 2.13) * 6131.7));
