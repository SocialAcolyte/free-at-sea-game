import { describe, expect, it } from "vitest";
import { planTrash, RUBBISH, TRASH_SQUARE } from "@/game/trash";

describe("rubbish adrift", () => {
	it("is the same for a seed and a square every time, and different in the next square", () => {
		const a = planTrash(5, 0, 0);
		expect(planTrash(5, 0, 0)).toEqual(a);
		expect(planTrash(5, 1, 0)).not.toEqual(a);
		expect(a.length).toBeGreaterThan(20);
		expect(new Set(a.map((p) => p.id)).size).toBe(a.length);
	});
	it("lies in patches within its own square of sea, and never on land", () => {
		for (const piece of planTrash(9, 2, -1)) {
			expect(Math.abs(piece.x - 2 * TRASH_SQUARE)).toBeLessThan(TRASH_SQUARE / 2 + 7);
			expect(Math.abs(piece.z + TRASH_SQUARE)).toBeLessThan(TRASH_SQUARE / 2 + 7);
		}
		expect(planTrash(9, 0, 0, () => true)).toEqual([]);
	});
	it("is mostly bottles and bags, with a little lost net that outweighs the rest", () => {
		expect(RUBBISH.reduce((sum, one) => sum + one.share, 0)).toBeCloseTo(1, 6);
		const many = [0, 1, 2, 3, 4, 5].flatMap((n) => planTrash(3, n, 0));
		const count = (kind: string) => many.filter((p) => p.kind === kind).length;
		expect(count("bottle")).toBeGreaterThan(count("net") * 3);
		const kg = (kind: string) => count(kind) * (RUBBISH.find((one) => one.id === kind)?.kg ?? 0);
		expect(kg("net")).toBeGreaterThan(kg("bottle") + kg("bag") + kg("foam"));
	});
});
