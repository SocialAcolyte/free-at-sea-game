import { describe, expect, it } from "vitest";
import { GUIDE } from "@/game/fieldguide";
import { OCEANIC } from "@/game/oceanic";
import { BIRDS, FLIERS, FLOCK, LIFE, MEMBERS, type Mover, pursue, RIDE, seaHeight, sounding, SPERM, station } from "@/game/pelagic";
import { SPECIES } from "@/game/species";
import { MAPS } from "@/game/world";

describe("the open water's life", () => {
	it("has every species written up in the field guide, under the same id", () => {
		const ids = new Set(GUIDE.map((one) => one.id as string));
		for (const id of Object.keys(SPECIES)) expect(ids.has(id), id).toBe(true);
	});

	it("keeps life about the town in every climate, and only species there are models for", () => {
		for (const map of MAPS) {
			const life = LIFE[map.id];
			expect(life?.length, map.id).toBeGreaterThan(3);
			for (const { kind } of life ?? []) for (const one of MEMBERS(kind, map.id)) expect(one in SPECIES, `${map.id}: ${one}`).toBe(true);
		}
	});

	it("keeps warm-water animals out of the cold, and the cold's out of the warm", () => {
		const of = (climate: string) => new Set((LIFE[climate] ?? []).flatMap(({ kind }) => MEMBERS(kind, climate)));
		const cold = of("north-swell");
		for (const warm of ["sardine", "whaleshark", "moonjelly", "tuna", "sailfish", "hammerhead", "barracuda", "squid", "stinger"]) expect(cold.has(warm as never), warm).toBe(false);
		for (const climate of ["lagoon", "high-seas"]) for (const one of ["beluga", "narwhal", "harpseal", "lionsmane", "herring"]) expect(of(climate).has(one as never), `${climate}: ${one}`).toBe(false);
		expect(FLIERS).not.toContain("north-swell");
	});

	it("reads the sea's height as the shaders' swell does: still at no calm, and growing with it", () => {
		expect(Math.abs(seaHeight(3.1, -7.4, 12, 0))).toBe(0);
		expect(seaHeight(3.1, -7.4, 12, 6)).toBeCloseTo(6 * seaHeight(3.1, -7.4, 12, 1), 10);
		// All three trains at their crests together reach 0.805 for each unit of calm.
		let most = 0;
		for (let x = -60; x < 60; x += 0.7) for (let z = -60; z < 60; z += 0.7) most = Math.max(most, seaHeight(x, z, 0, 1));
		expect(most).toBeLessThanOrEqual(0.805);
		expect(most).toBeGreaterThan(0.6);
	});

	it("keeps every bow-rider's place clear of the hull, under the water, and each its own", () => {
		for (const size of [0.32, 0.42, 0.7]) {
			const [bow, half, long] = [0.85 * size, 0.36 * size, 2.6 / 12];
			const places = Array.from({ length: 6 }, (_, k) => station(k, size, long));
			for (const [ahead, side, depth] of places) {
				expect(depth).toBeLessThan(-0.05);
				// Ahead of the stem, or out beside the hull with room for a dolphin's girth.
				expect(ahead - long / 2 > bow - 0.2 * long || Math.abs(side) > half + 0.05, `${size}: ${ahead}, ${side}`).toBe(true);
			}
			for (let a = 0; a < places.length; a++) for (let b = a + 1; b < places.length; b++) expect(Math.hypot(places[a]![0] - places[b]![0], places[a]![1] - places[b]![1])).toBeGreaterThan(0.1);
		}
	});

	it("brings a swimmer onto a moving point and holds it there at the point's own pace, never faster than it may go", () => {
		const b: Mover = { x: -3, y: -0.6, z: 6, vx: 0, vy: 0, vz: 0, heading: 0, pitch: 0, speed: 0 };
		const [vx, vz] = [2.4, 0.8];
		let fastest = 0;
		for (let t = 0; t < 12; t += 1 / 60) {
			pursue(b, 1 + vx * t, -0.1, 2 + vz * t, vx, vz, 5, 1 / 60, 2.6);
			fastest = Math.max(fastest, b.speed);
		}
		const t = 12;
		expect(Math.hypot(b.x - (1 + vx * t), b.z - (2 + vz * t))).toBeLessThan(0.05);
		expect(b.y).toBeCloseTo(-0.1, 2);
		expect(b.speed).toBeCloseTo(Math.hypot(vx, vz), 1);
		expect(fastest).toBeLessThanOrEqual(5.01);
		expect(Math.abs(Math.atan2(Math.sin(b.heading - Math.atan2(vz, vx)), Math.cos(b.heading - Math.atan2(vz, vx))))).toBeLessThan(0.05);
	});

	it("sounds a sperm whale flukes up: they stand clear of the water, the head stays under, and it goes down smoothly out of sight", () => {
		const long = 15 / 12;
		const log = -0.1;
		let [highest, headUp, jump, nose] = [-Infinity, -Infinity, 0, 0];
		let was = sounding(0, long, log);
		expect(was[0]).toBe(0);
		expect(was[1]).toBe(log);
		expect(Math.abs(was[2])).toBe(0);
		for (let u = 0.005; u <= 1.0001; u += 0.005) {
			const [ahead, y, pitch] = sounding(u, long, log);
			const tail = y + (long / 2) * Math.sin(-pitch);
			const head = y - (long / 2) * Math.sin(-pitch);
			highest = Math.max(highest, tail);
			if (u > 0.15) headUp = Math.max(headUp, head);
			jump = Math.max(jump, Math.abs(ahead - was[0]), Math.abs(y - was[1]), Math.abs(pitch - was[2]));
			expect(pitch).toBeLessThanOrEqual(nose + 1e-9);
			nose = pitch;
			was = [ahead, y, pitch];
		}
		expect(highest).toBeGreaterThan(0.25 * long);
		expect(headUp).toBeLessThan(0);
		expect(jump).toBeLessThan(0.05);
		const [, y, pitch] = sounding(1, long, log);
		expect(y + (long / 2) * Math.sin(-pitch)).toBeLessThan(-0.3 * long);
	});

	it("has its visitors where they belong, models for them at their real sizes, and the birds two ways", () => {
		expect(RIDE.least).toBeLessThan(RIDE.most);
		expect(SPERM.near).toBeLessThan(SPERM.far);
		for (const map of MAPS) {
			expect(BIRDS[map.id], map.id).toBeDefined();
			expect(FLOCK[map.id]?.birds ?? 0, map.id).toBeGreaterThan(4);
		}
		expect(FLIERS).not.toContain("north-swell");
		expect(MEMBERS("bowriders", "lagoon")).toEqual(["dolphin"]);
		expect(GUIDE.some((one) => one.id === "dolphin")).toBe(true);
		const dolphin = OCEANIC.dolphin();
		const whale = OCEANIC.spermwhale();
		expect(dolphin.length * 12).toBeGreaterThan(2);
		expect(dolphin.length * 12).toBeLessThan(4);
		expect(whale.length * 12).toBeGreaterThan(11);
		expect(whale.length * 12).toBeLessThan(18);
		for (const bird of ["booby", "gannet"] as const) {
			const [spread, folded] = [OCEANIC[bird](), OCEANIC[`${bird}dive`]()];
			for (const one of [spread, folded]) one.geometry.computeBoundingBox();
			const span = (one: typeof spread) => (one.geometry.boundingBox?.max.z ?? 0) - (one.geometry.boundingBox?.min.z ?? 0);
			expect(span(spread)).toBeGreaterThan(1.5);
			expect(span(folded)).toBeLessThan(0.3);
			expect(spread.rigs.length).toBe(2);
		}
	});
});
