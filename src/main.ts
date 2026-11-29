/**
 * The lab's Tessellate page script, with the scene held at its opening (morning, pontoons adrift) and the player
 * mooring pontoons to their raft by tapping them. Scene, plan and shaders are the lab files under `src/lab/tessellate`.
 */
import { onFrame, reducedMotion } from "@/lab/lib/motion";
import { createFollow } from "./game/follow";
import { createRaft } from "./game/raft";

const canvas = document.querySelector<HTMLCanvasElement>("canvas[data-tessellate]");
const tally = document.querySelector<HTMLElement>("[data-tally]");
const count = tally?.querySelector<HTMLElement>("[data-tally-count]");

const SLOW_FRAME = 1 / 38;
const PROGRESS = 0;
const number = new Intl.NumberFormat("en-GB");

const start = async (canvas: HTMLCanvasElement) => {
	const { createScene } = await import("@/lab/tessellate/scene");
	const scene = createScene(canvas, { compact: matchMedia("(max-width: 47.99rem)").matches });
	scene.frame(0, PROGRESS);
	const raft = createRaft(scene);
	const follow = createFollow(scene.camera, raft.bounds());
	const still = reducedMotion();
	const total = number.format(raft.total);

	let slow = 0;
	let shown = -1;

	const loop = onFrame(canvas, (time, dt) => {
		const t = still ? 12 : time;
		raft.tick(t, PROGRESS);
		scene.frame(t, PROGRESS, follow.update(raft.bounds(), dt));
		canvas.setAttribute("data-live", "");

		const now = raft.moored();
		if (now !== shown && count && tally) {
			shown = now;
			count.textContent = `${number.format(now).padStart(total.length, "0")} / ${total}`;
			tally.style.setProperty("--tally", now > 1 ? "1" : "0");
		}

		slow = dt > SLOW_FRAME ? slow + 1 : Math.max(slow - 1, 0);
		if (slow > 45) {
			slow = 0;
			scene.coarsen();
		}
	});

	const local = (event: MouseEvent) => {
		const box = canvas.getBoundingClientRect();
		return [event.clientX - box.left, event.clientY - box.top, box.width, box.height] as const;
	};
	canvas.addEventListener("click", (event) => {
		if (raft.tap(...local(event))) loop.redraw();
	});
	canvas.addEventListener("pointermove", (event) => {
		if (event.pointerType !== "mouse") return;
		canvas.style.cursor = raft.over(...local(event)) ? "pointer" : "";
	});

	new ResizeObserver(() => {
		scene.resize();
		loop.redraw();
	}).observe(canvas);
	canvas.addEventListener("webglcontextlost", () => canvas.removeAttribute("data-live"));
};

if (canvas) start(canvas).catch((error) => console.warn("Tessellate: no WebGL scene", error));
