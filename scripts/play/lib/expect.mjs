/** Assertions for scenarios: Node's own, and a few that say more when they fail. */
import assert from "node:assert/strict";

export { assert };

const show = (value) => JSON.stringify(value)?.slice(0, 400);

export const equal = (actual, expected, what) => assert.deepEqual(actual, expected, `${what}: expected ${show(expected)}, got ${show(actual)}`);
export const truthy = (value, what) => assert.ok(value, `${what}: got ${show(value)}`);
export const falsy = (value, what) => assert.ok(!value, `${what}: got ${show(value)}`);
export const close = (actual, expected, within, what) => assert.ok(typeof actual === "number" && Math.abs(actual - expected) <= within, `${what}: expected ${expected} ± ${within}, got ${show(actual)}`);
export const more = (actual, than, what) => assert.ok(typeof actual === "number" && actual > than, `${what}: expected more than ${than}, got ${show(actual)}`);
export const less = (actual, than, what) => assert.ok(typeof actual === "number" && actual < than, `${what}: expected less than ${than}, got ${show(actual)}`);
export const atLeast = (actual, least, what) => assert.ok(typeof actual === "number" && actual >= least, `${what}: expected at least ${least}, got ${show(actual)}`);
export const atMost = (actual, most, what) => assert.ok(typeof actual === "number" && actual <= most, `${what}: expected at most ${most}, got ${show(actual)}`);
export const includes = (text, part, what) => assert.ok(String(text).toLowerCase().includes(String(part).toLowerCase()), `${what}: expected ${show(text)} to include ${show(part)}`);
export const matches = (text, pattern, what) => assert.match(String(text), pattern, `${what}: ${show(text)}`);
