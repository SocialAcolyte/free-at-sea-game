/**
 * The games line: under the race line, a game with friends (match.ts) as it stands, and the words that act on it.
 * Words are buttons, as the race line's are: O joins a game that has been opened near by, I turns it down. Drawn by
 * the race line's own machinery (`createRaceLine`).
 */
import { LENGTHS, type MatchState, MODE_ORDER, MODES, scoreText } from "@/game/match";

export interface GamesView {
	state: MatchState;
	/** Our id on the network. */
	me: string | null;
	/** How many others are near enough to ask. */
	near: number;
	/** Whether the list of games to host is open, and the length chosen. */
	choosing: boolean;
	length: number;
}
type Line = { text: string; big: boolean; acts: { act: string; label: string; key?: string }[] };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const placeOf = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

/** What the line says and offers for a game's state. Pure, so the words can be tested. */
export const gamesLine = ({ state: s, me, near, choosing, length }: GamesView): Line => {
	const mode = s.mode ? MODES[s.mode] : null;
	const nameOf = (id: string | null) => (id === me ? "You" : (s.players.find((p) => p.id === id)?.name ?? "Someone"));
	switch (s.phase) {
		case "open":
			return {
				text: `${mode?.name} · ${s.players.length} in · ${s.players.length < 2 ? "waiting for players" : "start when ready"}`,
				big: false,
				acts: [...(s.players.length >= 2 ? [{ act: "start", label: "Start" }] : []), { act: "leave", label: "Call off" }],
			};
		case "in":
			return { text: `${s.host}'s ${mode?.name.toLowerCase()} · waiting for the start`, big: false, acts: [{ act: "leave", label: "Leave" }] };
		case "countdown":
			return { text: String(Math.max(1, Math.ceil(s.countdown ?? 0))), big: true, acts: [] };
		case "playing": {
			const bits: string[] = [mode?.name ?? ""];
			if (s.left !== null) bits.push(`${clock(s.left)} left`);
			if (s.clock !== null) bits.push(`${s.clock.toFixed(1)} s`, s.next < s.legs ? `${s.mode === "air" ? "Gate" : "Buoy"} ${s.next + 1} of ${s.legs}` : s.next === s.legs ? "Finish" : "Home");
			if (s.mode === "tag" && s.it) bits.push(s.it === me ? "You are it" : `${nameOf(s.it)} is it`);
			if (s.mode === "buoy") bits.push(s.holder ? (s.holder === me ? "You have the buoy" : `${nameOf(s.holder)} has the buoy`) : "The buoy is loose");
			const lead = s.table[0];
			if (lead && s.mode !== "race" && s.mode !== "air") bits.push(`${lead.id === me ? "You lead" : `${lead.name} leads`}: ${scoreText(s.mode ?? "fight", lead.value)}`);
			if (s.armed) bits.push("F soaks");
			return { text: bits.join(" · "), big: false, acts: [{ act: "leave", label: "Leave" }] };
		}
		case "over": {
			const first = s.table[0];
			const mine = s.table.find((r) => r.id === me);
			const won = first && first.id === me ? "You win" : first ? `${first.name} wins` : "Over";
			const yours = mine && s.mode ? ` · you came ${placeOf(mine.place)}, ${scoreText(s.mode, mine.value >= 999_999 ? Infinity : mine.value)}` : "";
			return { text: `${won}${yours}`, big: false, acts: [{ act: "done", label: "Done", key: "O" }] };
		}
		default: {
			const invite = s.invites[0];
			if (invite) return { text: `${invite.host} opened ${MODES[invite.mode].name.toLowerCase()}`, big: false, acts: [{ act: `join:${invite.id}`, label: "Join", key: "O" }, { act: `decline:${invite.id}`, label: "No", key: "I" }] };
			if (choosing)
				return {
					text: "Host a game for everyone near",
					big: false,
					acts: [...MODE_ORDER.map((m) => ({ act: `host:${m}`, label: MODES[m].name })), { act: "length", label: `${LENGTHS[length]?.name ?? "Medium"}` }, { act: "close", label: "Not now" }],
				};
			const ended = s.ended === "host" ? "The host has gone" : s.ended === "lapsed" ? "Nobody started it" : "";
			return { text: ended, big: false, acts: near > 0 ? [{ act: "choose", label: "Host a game" }] : [] };
		}
	}
};
