/**
 * Some of the game's modules read the page as they load (`bases.ts` reads `?slot=` and `localStorage`). Unit tests
 * run in Node, so the two globals they touch are stood in for here: an empty query and a store kept in memory.
 */
import { beforeEach } from "vitest";
import { memoryStorage } from "./helpers";

const store = memoryStorage();
Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true, writable: true });
if (!("location" in globalThis)) Object.defineProperty(globalThis, "location", { value: { search: "" }, configurable: true, writable: true });

beforeEach(() => store.clear());
