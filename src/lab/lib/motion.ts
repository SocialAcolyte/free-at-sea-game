export const clamp = (v: number, min = 0, max = 1) => Math.min(Math.max(v, min), max);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => {
	const t = clamp((v - a) / (b - a));
	return t * t * (3 - 2 * t);
};
/** Frame-rate independent approach of `current` to `target`; `rate` ≈ 1/seconds to settle. */
export const damp = (current: number, target: number, rate: number, dt: number) =>
	lerp(current, target, 1 - Math.exp(-rate * dt));

/**
 * `current` sent toward `target` at up to `speed` a second, gathering and shedding pace over about `ease` seconds: a
 * critically damped spring, so a new target mid-flight never jolts. Returns the new value, then the new velocity
 * to pass back in.
 */
export const glide = (
	current: number,
	target: number,
	velocity: number,
	ease: number,
	speed: number,
	dt: number,
) => {
	const omega = 2 / ease;
	const x = omega * dt;
	const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
	const gap = clamp(current - target, -speed * ease, speed * ease);
	const push = (velocity + omega * gap) * dt;
	const next = current - gap + (gap + push) * decay;
	// Never past the target: it rests there.
	if (target > current === next > target) return [target, 0] as const;
	return [next, (velocity - omega * push) * decay] as const;
};

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 0 at the top of the document, 1 at the bottom. */
export const pageProgress = () => {
	const max = document.documentElement.scrollHeight - innerHeight;
	return max > 0 ? clamp(scrollY / max) : 0;
};

/** 0 when `el`'s top enters the viewport bottom, 1 when its bottom leaves the viewport top. */
export const elementProgress = (el: Element) => {
	const r = el.getBoundingClientRect();
	return clamp((innerHeight - r.top) / (innerHeight + r.height));
};

/**
 * Which of a display's frames a loop held to about `fps` draws on: every frame of a display that is no faster than
 * that, every second of one twice as fast, and so on. The frames it takes are evenly spaced and never fewer than
 * `fps` a second: a 75 Hz display draws 75, a 144 Hz one 72, a 240 Hz one 60. Call it once a frame with the
 * frame's time in milliseconds; true means draw this one.
 */
export const everyNth = (fps = 60) => {
	const want = 1000 / fps;
	/** The display's own gap between frames, smoothed: a stall does not move it far. */
	let gap = want;
	let last = -Infinity;
	let count = 0;
	return (ms: number) => {
		if (last > -Infinity) gap += (clamp(ms - last, 2, 50) - gap) * 0.1;
		last = ms;
		// A hair of slack: a display a shade faster than a whole multiple still counts as that multiple.
		const every = Math.max(1, Math.floor(want / gap + 0.08));
		if (++count < every) return false;
		count = 0;
		return true;
	};
};

/**
 * Calls `tick(seconds, deltaSeconds)` each frame, only while `el` is near the viewport and the tab is visible.
 * It runs whatever the system says about motion: what should keep still for that is the caller's to quieten, not
 * the clock's to stop. A `tick` that throws does not stop the loop: the next frame is already asked for, and
 * `onError` is told, with how many frames in a row have thrown. Returns `{ redraw, stop }`.
 */
export const onFrame = (
	el: Element,
	tick: (time: number, dt: number) => void,
	{ fps = 60, margin = "200px", onError }: { fps?: number; margin?: string; onError?: (error: unknown, run: number) => void } = {},
) => {
	const due = everyNth(fps);
	let visible = false;
	let frame = 0;
	let last = -Infinity;
	let stopped = false;
	let thrown = 0;

	const loop = (ms: number) => {
		frame = 0;
		if (stopped) return;
		// Asked for before the frame is run: whatever happens in it, there is another.
		if (visible && !document.hidden) frame = requestAnimationFrame(loop);
		if (!due(ms)) return;
		const dt = last === -Infinity ? 1 / fps : Math.min((ms - last) / 1000, 0.1);
		last = ms;
		try {
			tick(ms / 1000, dt);
			thrown = 0;
		} catch (error) {
			thrown++;
			if (onError) onError(error, thrown);
			else console.error(error);
		}
	};
	const redraw = () => {
		if (!frame && !stopped) frame = requestAnimationFrame(loop);
	};

	const io = new IntersectionObserver(
		([entry]) => {
			visible = entry?.isIntersecting ?? false;
			if (visible) redraw();
		},
		{ rootMargin: margin },
	);
	io.observe(el);
	const onVisibility = () => !document.hidden && visible && redraw();
	document.addEventListener("visibilitychange", onVisibility);

	return {
		redraw,
		stop: () => {
			stopped = true;
			cancelAnimationFrame(frame);
			io.disconnect();
			document.removeEventListener("visibilitychange", onVisibility);
		},
	};
};

/**
 * A smooth function through `[x, y]` keys (x rising) that never overshoots them: monotone cubic
 * interpolation, clamped past either end.
 */
export const curve = (keys: readonly (readonly [number, number])[]) => {
	const xs = keys.map(([x]) => x);
	const ys = keys.map(([, y]) => y);
	const at = (list: readonly number[], i: number) => list[i] ?? 0;
	const last = keys.length - 1;
	const slopes = xs.slice(1).map((x, i) => (at(ys, i + 1) - at(ys, i)) / (x - at(xs, i)));
	const tangents = xs.map((_, i) => {
		const [a, b] = [at(slopes, i - 1), at(slopes, i)];
		if (i === 0) return b;
		if (i === last) return a;
		return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
	});
	return (x: number) => {
		if (x <= at(xs, 0)) return at(ys, 0);
		if (x >= at(xs, last)) return at(ys, last);
		const i = xs.findIndex((key) => key > x) - 1;
		const h = at(xs, i + 1) - at(xs, i);
		const t = (x - at(xs, i)) / h;
		const [t2, t3] = [t * t, t * t * t];
		return (
			(2 * t3 - 3 * t2 + 1) * at(ys, i) +
			(t3 - 2 * t2 + t) * h * at(tangents, i) +
			(-2 * t3 + 3 * t2) * at(ys, i + 1) +
			(t3 - t2) * h * at(tangents, i + 1)
		);
	};
};
