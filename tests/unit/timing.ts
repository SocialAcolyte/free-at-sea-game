/**
 * Timing a piece of work on a machine that is busy with other things: other test files, builds, browsers. One long run
 * is slowed by every process that gets the CPU while it runs, so a budget held against it fails whenever the machine
 * is loaded. The work is instead timed in many short batches and the fastest batch is kept: load only ever adds time,
 * and a batch short enough to run between interruptions shows what the work itself costs. (A reference loop timed
 * alongside does not do as well: a tight loop of arithmetic is hardly slowed by load, while work that reads memory is
 * slowed by the others' traffic, so the two drift apart.)
 *
 * A real slowdown in the work slows every batch, the fastest too, so the budget still holds it to account. While the
 * fastest batch is over the budget, batches go on being timed for a while longer (`patience`, in ms), in case the
 * machine was busy throughout the first ones; work that is too slow is still too slow at the end of it.
 *
 * Gives the fastest batch's time in milliseconds.
 */
export const fastest = (batch: () => void, { budget = Infinity, rounds = 40, warm = 5, patience = 5000 } = {}): number => {
	for (let n = 0; n < warm; n++) batch();
	let best = Infinity;
	const start = performance.now();
	for (let n = 0; n < rounds || (best > budget && performance.now() - start < patience); n++) {
		const t0 = performance.now();
		batch();
		best = Math.min(best, performance.now() - t0);
	}
	return best;
};
