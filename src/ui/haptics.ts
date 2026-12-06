/**
 * What each knock is in the hand: a phone's buzz and a pad's rumble. Plain numbers only, so it can be checked
 * outside a browser; `feel.ts` gives them to whatever the page has to feel them with.
 */
export type FeelKind = "strike" | "bite" | "dock" | "plunge" | "plant" | "deny";

/**
 * Each knock as a phone's buzz (milliseconds on, off, on…) and as a pad's rumble (how long, and how hard its light
 * and its heavy motor turn, 0 to 1). The heavy things are long and low; the light ones a tick.
 */
export const HAPTICS: Record<FeelKind, { buzz: number[]; rumble: { ms: number; weak: number; strong: number } }> = {
	strike: { buzz: [28], rumble: { ms: 110, weak: 0.7, strong: 0.45 } },
	bite: { buzz: [70, 40, 110], rumble: { ms: 320, weak: 0.9, strong: 1 } },
	dock: { buzz: [35], rumble: { ms: 140, weak: 0.25, strong: 0.7 } },
	plunge: { buzz: [22, 30, 45], rumble: { ms: 220, weak: 0.5, strong: 0.5 } },
	plant: { buzz: [12], rumble: { ms: 60, weak: 0.3, strong: 0.1 } },
	deny: { buzz: [8, 50, 8], rumble: { ms: 70, weak: 0.2, strong: 0 } },
};

/** What a knock asks of a phone and of a pad: nothing of either when the player has them off. */
export const hapticFor = (kind: FeelKind, on: boolean) => (on ? HAPTICS[kind] : null);
