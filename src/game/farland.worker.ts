/**
 * Builds a sea's land for the far view off the main thread: exactly as scenery.ts builds it, laid flat into a square
 * of heights and made a sheet (farland.ts), and sent back. Asked one sea at a time, by its land's id.
 *
 * The terrain the page builds on (generated or not, the atlas) comes with each asking: the worker's own address is not
 * the page's, and the page's world can change under it.
 */
import { type FarAnswer, type FarAsk, rasterize, sheetOf } from "./farland";
import { farFaces } from "./scenery";
import { useTerrain } from "./terrain/sea";

const answer = (message: FarAnswer, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(message, transfer);

self.addEventListener("message", (event: MessageEvent<FarAsk>) => {
	const { key, id, cell, half, terrain } = event.data;
	try {
		useTerrain(terrain);
		const sheet = sheetOf(rasterize(farFaces(id), half, cell));
		answer({ key, sheet }, [sheet.position.buffer, sheet.normal.buffer, sheet.tint.buffer, sheet.index.buffer]);
	} catch {
		answer({ key, sheet: null });
	}
});
