import { describe, expect, it } from "vitest";
import { SEA_FITS, seaRoomParts, seaRoomSolid } from "@/game/models";
import { SEA_ROOM } from "@/game/world";

const none = [false, false, false, false, false, false];
/** Whether a point is on the hexagon of corner radius `r` (corners at 30° + n × 60°) or inside it. */
const inHex = (x: number, z: number, r: number) => [0, 1, 2, 3, 4, 5].every((n) => x * Math.cos((n * Math.PI) / 3) + z * Math.sin((n * Math.PI) / 3) <= r * Math.cos(Math.PI / 6));

describe("sea rooms", () => {
	it("every fit-out keeps the ladder well and the way from the middle to each wall clear", () => {
		for (const { id } of SEA_FITS) {
			for (let x = 0.44; x <= 0.56; x += 0.01) for (let z = -0.06; z <= 0.06; z += 0.01) expect(seaRoomSolid(id, x, z), `${id} well ${x},${z}`).toBe(false);
			for (let n = 0; n < 6; n++) {
				const a = (n * Math.PI) / 3;
				for (let along = 0; along <= 0.68; along += 0.01)
					for (const across of [-0.05, 0, 0.05]) {
						const [x, z] = [along * Math.cos(a) - across * Math.sin(a), along * Math.sin(a) + across * Math.cos(a)];
						expect(seaRoomSolid(id, x, z), `${id} strip ${n} at ${along.toFixed(2)},${across}`).toBe(false);
					}
			}
		}
	});
	it("its furniture stands in the way, and only inside the room", () => {
		for (const { id } of SEA_FITS) {
			let hits = 0;
			for (let x = -0.9; x <= 0.9; x += 0.02)
				for (let z = -0.9; z <= 0.9; z += 0.02) {
					if (!seaRoomSolid(id, x, z)) continue;
					hits++;
					expect(inHex(x, z, 0.84), `${id} ${x.toFixed(2)},${z.toFixed(2)}`).toBe(true);
				}
			expect(hits, id).toBeGreaterThan(40);
		}
	});
	it("a level stands between its floor and ceiling, and a joined one reaches the line between the decks", () => {
		for (const { id } of SEA_FITS) {
			const level = 2;
			const floor = SEA_ROOM.top - level * SEA_ROOM.height;
			let [low, high, reach] = [Infinity, -Infinity, 0];
			for (const g of seaRoomParts(level, [true, false, false, false, false, false], id, true)) {
				const at = g.getAttribute("position");
				for (let i = 0; i < at.count; i++) {
					low = Math.min(low, at.getY(i));
					high = Math.max(high, at.getY(i));
					if (Math.abs(at.getZ(i)) < 0.05) reach = Math.max(reach, at.getX(i));
				}
			}
			expect(low).toBeGreaterThan(floor - 0.06);
			expect(high).toBeLessThanOrEqual(floor + SEA_ROOM.height + 1e-6);
			expect(reach).toBeCloseTo(Math.sqrt(3) / 2, 3);
		}
		// The first level climbs to the hatch in the deck.
		const top = Math.max(
			...seaRoomParts(1, none, "lounge", false)
				.map((g) => g.getAttribute("position"))
				.flatMap((at) => Array.from({ length: at.count }, (_, i) => at.getY(i))),
		);
		expect(top).toBeGreaterThan(0);
		expect(top).toBeLessThan(0.05);
	});
});
