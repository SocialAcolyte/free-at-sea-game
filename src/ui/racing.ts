/**
 * The race line: under the news, what a race with another player is doing now, and the words that act on it. Words
 * are buttons, so a thumb on a phone races as a key does on a keyboard: O challenges or says yes, I says no.
 */
import { REACH, type RaceState } from "@/game/race";

export interface RaceView {
	state: RaceState;
	/** Players near enough to challenge, nearest first. */
	near: { id: string; name: string }[];
}

/** What the line says and offers for a race's state. Pure, so the words can be tested. */
export const raceLine = ({ state: s, near }: RaceView): { text: string; big: boolean; acts: { act: string; label: string; key?: string }[] } => {
	const who = s.other?.name ?? "";
	const time = (t: number | null) => (t === null ? "" : `${t.toFixed(1)} s`);
	switch (s.phase) {
		case "challenged":
			return s.offer === "in"
				? { text: `${who} challenges you to a race`, big: false, acts: [{ act: "yes", label: "Race", key: "O" }, { act: "no", label: "No", key: "I" }] }
				: { text: `Waiting for ${who}`, big: false, acts: [{ act: "quit", label: "Call off" }] };
		case "accepted":
			return { text: "Starting", big: false, acts: [] };
		case "countdown":
			return { text: String(Math.max(1, Math.ceil(s.countdown ?? 0))), big: true, acts: [] };
		case "racing": {
			const leg = s.nextBuoy < s.legs ? `Buoy ${s.nextBuoy + 1} of ${s.legs}` : "Finish line";
			return { text: `${time(s.clock)} · ${leg}`, big: false, acts: [{ act: "quit", label: "Give up" }] };
		}
		case "finished": {
			if (s.winner === null) return { text: `${time(s.mine)} · waiting for ${who}`, big: false, acts: [{ act: "quit", label: "Give up" }] };
			const said =
				s.ended === "quit" ? (s.by === "me" ? "You gave up" : `${who} gave up`) : s.ended === "left" ? `${who} has gone` : s.ended === "lapsed" ? `${who} never finished` : s.winner === "tie" ? "A dead heat" : s.winner === "me" ? "You win" : `${who} wins`;
			const times = s.mine !== null && s.theirs !== null ? ` · ${time(s.mine)} to ${time(s.theirs)}` : "";
			return { text: `${said}${times}`, big: false, acts: [{ act: "done", label: "Done", key: "O" }] };
		}
		default: {
			const ended =
				s.ended === "declined"
					? s.by === "me"
						? ""
						: "Turned down"
					: s.ended === "lapsed"
						? "No answer"
						: s.ended === "withdrawn"
							? "Called off"
							: s.ended === "left"
								? "They have gone"
								: "";
			return { text: ended, big: false, acts: near.slice(0, 2).map((p, n) => ({ act: `race:${p.id}`, label: `Race ${p.name}`, key: n === 0 ? "O" : undefined })) };
		}
	}
};

/** Who is near enough to race from `me`, nearest first. */
export const racersNear = (me: { x: number; z: number } | null, peers: readonly { id: string; name: string; x: number; z: number; playing?: boolean }[]) =>
	me
		? peers
				.filter((p) => p.playing !== false && Math.hypot(p.x - me.x, p.z - me.z) <= REACH)
				.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))
				.map((p) => ({ id: p.id, name: p.name }))
		: [];

/** The line itself: drawn again only when what it says changes, so a press lands. */
export const createRaceLine = <V = RaceView>(element: HTMLElement, act: (what: string) => void, named: (key: string) => string = (key) => key, lineOf: (view: V) => ReturnType<typeof raceLine> = raceLine as unknown as (view: V) => ReturnType<typeof raceLine>) => {
	let said = "";
	element.addEventListener("click", (event) => {
		const what = (event.target as HTMLElement).closest<HTMLElement>("[data-race-act]")?.dataset.raceAct;
		if (what) act(what);
	});
	return {
		show(view: V | null) {
			const line = view ? lineOf(view) : { text: "", big: false, acts: [] };
			const now = JSON.stringify(line);
			if (now === said) return;
			said = now;
			element.hidden = !line.text && !line.acts.length;
			element.toggleAttribute("data-big", line.big);
			const text = document.createElement("span");
			text.textContent = line.text;
			element.replaceChildren(
				...(line.text ? [text] : []),
				...line.acts.map((one) => {
					const button = document.createElement("button");
					button.type = "button";
					button.dataset.raceAct = one.act;
					if (one.key) {
						const key = document.createElement("i");
						key.textContent = named(one.key);
						button.append(key, " ");
					}
					button.append(one.label);
					return button;
				}),
			);
		},
	};
};
