/**
 * The sea's legends in the sea (myth.ts says what each is, when it is met and how the meeting runs; mythmodels.ts
 * models them). Each is a thing at a place in the world, as the animals are: it comes up out of the water or over
 * the horizon and goes back the same way, never while it could be seen to appear; whatever of it is in the sea is set
 * on the swell where it is, so a storm's sea carries it and does not leave it hanging; and what it does to whoever
 * meets it is said to the game as events, which the game answers with its own news, Renown and boat handling.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { seaSwell } from "./creatures";
import {
	comes,
	DUTCHMAN,
	type Dutchman,
	dutchmanBegin,
	dutchmanLie,
	dutchmanStep,
	type Haunted,
	haunt,
	type Island,
	islandBegin,
	islandLie,
	islandStep,
	KRAKEN,
	type Kraken,
	krakenBegin,
	krakenCue,
	krakenDrag,
	krakenStep,
	krakenStrike,
	moonOn,
	MYTH_IDS,
	type MythId,
	mythOf,
	SELKIE,
	type Selkies,
	selkieBegin,
	selkieStep,
	type Serpent,
	SERPENT_RUN,
	serpentBegin,
	serpentOut,
	serpentStep,
} from "./myth";
import { type ArmLie, COILS, dutchmanParts, fireParts, ISLE_BLOW, isleBack, isleParts, KRAKEN_SIZE, krakenParts, layArm, layIsle, layKraken, layseal, layserpent, mythStock, selkieParts, SERPENT, serpentParts, serpentSpine, SHIP, type Strung } from "./mythmodels";
import { FRAGMENT, STILL } from "./shapes";

const TAU = Math.PI * 2;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (lo: number, hi: number, v: number) => {
	const t = clamp((v - lo) / (hi - lo));
	return t * t * (3 - 2 * t);
};
/** How far off an eye under the water can make anything out, world units. */
const MURK = 70;
/** The way the wind blows, as the sea's white horses run (weather.ts). The Dutchman sails into it. */
const WIND = Math.atan2(0.35, 1);

/** Whoever might meet a legend: where they are (in the scene's frame), how they are moving, and what they are in. */
export interface Witness {
	x: number;
	z: number;
	heading: number;
	speed: number;
	afloat: Haunted["afloat"];
	/** How far under the surface they are, world units: a swimmer's depth, a sub's. */
	depth: number;
	/** The top of their boat's mast: how high it stands over the sea, and how far forward of her middle it is. Where the storm's fire stands. */
	mast: number;
	stepped?: number;
}
/** What the legends go by this frame. */
export interface MythAround {
	time: number;
	/** How far the town has drifted: the scene's frame is the world's less this. */
	drift: { x: number; z: number };
	eye: { x: number; y: number; z: number };
	/** The way the eye looks, over the water: what comes up out of the sea does so behind it. */
	gaze?: { x: number; z: number };
	night: number;
	/** 0 fair to 1 the heart of a storm. */
	storm: number;
	day: number;
	climate: string;
	/** Home, in the world's frame: where the game began. */
	home: { x: number; z: number };
	who: Witness | null;
	/** How deep the sea is at a point of the world, world units (above 0). */
	depthAt: (x: number, z: number) => number;
	/** Whether a point of the world is land, or a deck. */
	land: (x: number, z: number) => boolean;
	/** The biome at a point of the world, once the world has them. */
	biome?: (x: number, z: number) => string | undefined;
	/** Motion reduced (the player's setting): flames burn steady, and the island's shudder is a slow heave, not a shake. */
	still?: boolean;
}
/** What a meeting says to the game as it goes. */
export type MythSaid =
	| { id: "kraken"; what: "stir" | "rise" | "rear" | "hold" | "struck" | "driven" | "rolled" | "escaped" | "spent" | "passed" }
	| { id: "serpent"; what: "show" | "close" | "sound" }
	| { id: "aspidochelone"; what: "landed" | "shudder" | "dive" }
	| { id: "selkie"; what: "come" | "met" | "startled" }
	| { id: "dutchman"; what: "sighted" | "founder" | "touched" }
	| { id: "stelmo"; what: "lit" | "out" };
/** The sounds they make (audio.ts synthesises each). */
export type MythSound = "stir" | "heave" | "rear" | "slam" | "groan" | "coils" | "blow" | "shudder" | "wash" | "song" | "bell" | "creak" | "corposant";
interface Hooks {
	said?: (event: MythSaid) => void;
	/** A sound, and where it is made (in the scene's frame). */
	sound?: (what: MythSound, at: { x: number; y: number; z: number }) => void;
	/** False holds them back from coming by themselves: only what is summoned comes (the gallery, a test). */
	roam?: boolean;
}

/** A serpent's lengths, head first. */
const serpentOf = (stock: ReturnType<typeof mythStock>): Strung[] => {
	const parts = serpentParts();
	return Array.from({ length: SERPENT.lengths }, (_, k) => stock.strung(k === 0 ? parts.head : k === SERPENT.lengths - 1 ? parts.tail : parts.body));
};
/** A kraken: its body and its eight arms. */
const krakenOf = (stock: ReturnType<typeof mythStock>) => {
	const parts = krakenParts();
	return { body: stock.strung(parts.body), arms: Array.from({ length: KRAKEN.arms }, () => stock.strung(parts.arm)) };
};

/** How an arm stands in each state: how much of it is out, its lean and its curl; and how fast it gets there. */
const armWants = (state: Kraken["arms"][number], n: number, time: number): ArmLie & { rate: number } => {
	const idle = { out: 0.98 + 0.14 * Math.sin(n * 2.3), lean: -0.14 + 0.1 * Math.sin(time * 0.7 + n * 1.7), curl: 2.5 + 0.35 * Math.sin(time * 0.5 + n), swing: 0.14 * Math.sin(time * 0.45 + n * 2.1), rate: 1.6 };
	if (state.since < 0) return { out: 0, lean: 0, curl: 1.6, swing: 0, rate: 3 };
	switch (state.state) {
		case "under":
			return { out: 0, lean: 0, curl: 1.6, swing: 0, rate: 3 };
		case "up":
			return idle;
		case "rearing":
			// Back and up, tall and nearly straight: the sign. Then down across her, all at once.
			return state.since < KRAKEN.rear ? { out: 1.45, lean: -0.3 + 0.03 * Math.sin(time * 19), curl: 2.3, bow: 0.9, swing: 0, rate: 2.6 } : { out: 1.3, lean: 1.3, curl: 1.2, bow: 0, swing: 0, rate: 16 };
		case "holding":
			return { out: 1.25, lean: 1.02 + 0.03 * Math.sin(time * 2.1 + n), curl: 1.9, swing: 0, rate: 5 };
		case "struck":
			return state.since < 0.45 ? { out: 1.2, lean: -0.95, curl: 3.6, swing: 0.3, rate: 9 } : { out: 0, lean: -0.5, curl: 3.2, swing: 0, rate: 1.4 };
		case "down":
			return { out: 0, lean: -0.1, curl: 2.4, swing: 0, rate: 0.9 };
	}
};

export const createMyth = (scene: TessellateScene, hooks: Hooks = {}) => {
	const stock = mythStock(scene);
	const { uCalm, uTime } = stock.uniforms;
	/** The sea's height at a point of the scene, as the last frame drew it. */
	const surface = (x: number, z: number) => (uCalm?.value ?? 1) * seaSwell(x, z, uTime?.value ?? 0);
	const roam = hooks.roam !== false;
	let time = 0;
	let around: MythAround | null = null;
	const eyeUnder = () => (around ? around.eye.y < surface(around.eye.x, around.eye.z) : false);
	/** Whether something at a point of the scene whose highest part stands `top` over the sea could be seen just now. */
	const seenAt = (x: number, top: number, z: number) => top > -0.03 || (around !== null && eyeUnder() && Math.hypot(x - around.eye.x, z - around.eye.z) < MURK);
	const say = (event: MythSaid) => hooks.said?.(event);
	const sound = (what: MythSound, x: number, y: number, z: number) => hooks.sound?.(what, { x, y, z });

	// Spray: what an arm throws up as it comes down, an island's breath. Each drop a sliver drawn out along its flight.
	const still = scene.shader(STILL, FRAGMENT);
	delete still.userData.depth;
	const drop = new THREE.OctahedronGeometry(0.022, 0).scale(1, 2.2, 1);
	{
		const pale = new Float32Array(drop.getAttribute("position").count * 3);
		for (let n = 0; n < pale.length; n += 3) pale.set([0.86, 0.94, 0.98], n);
		drop.setAttribute("aTint", new THREE.BufferAttribute(pale, 3));
		drop.deleteAttribute("uv");
	}
	const UP = new THREE.Vector3(0, 1, 0);
	const flying = new THREE.Vector3();
	const spray = Array.from({ length: 72 }, () => {
		const mesh = scene.adopt(new THREE.Mesh(drop, still));
		mesh.visible = false;
		return { mesh, vx: 0, vy: 0, vz: 0, size: 1, life: 0 };
	});
	let nextDrop = 0;
	const throwUp = (x: number, y: number, z: number, count: number, up: number, out: number, size = 1) => {
		for (let n = 0; n < count; n++) {
			const d = spray[nextDrop++ % spray.length];
			if (!d) continue;
			const a = Math.random() * TAU;
			const r = Math.sqrt(Math.random()) * out;
			d.mesh.position.set(x + Math.cos(a) * r * 0.1, y + surface(x, z), z + Math.sin(a) * r * 0.1);
			d.mesh.visible = true;
			Object.assign(d, { vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: up * (0.45 + Math.random() * 0.75), size: size * (0.3 + 1.2 * Math.random() ** 2), life: 0 });
		}
	};
	const sprayOn = (dt: number) => {
		for (const d of spray) {
			if (!d.mesh.visible) continue;
			d.life += dt;
			d.vy -= 7 * dt;
			const drag = Math.exp(-dt * Math.max(0, 1.1 - d.size) * 1.6);
			d.vx *= drag;
			d.vz *= drag;
			if (d.vy > 0) d.vy *= drag;
			d.mesh.position.x += d.vx * dt;
			d.mesh.position.y += d.vy * dt;
			d.mesh.position.z += d.vz * dt;
			const speed = Math.hypot(d.vx, d.vy, d.vz);
			const girth = d.size * Math.max(0.2, 1 - d.life * 0.5);
			d.mesh.scale.set(girth, girth * (0.45 + Math.min(speed * 0.5, 1.6)), girth);
			if (speed > 1e-3) d.mesh.quaternion.setFromUnitVectors(UP, flying.set(d.vx / speed, d.vy / speed, d.vz / speed));
			if (d.mesh.position.y < surface(d.mesh.position.x, d.mesh.position.z) - 0.03) d.mesh.visible = false;
		}
	};

	// Each legend's body is made the first time it is wanted: most games never meet most of them.
	let serpentBody: Strung[] | null = null;
	let krakenBody: ReturnType<typeof krakenOf> | null = null;
	let isleBody: Strung | null = null;
	let sealBodies: Strung[] | null = null;
	let shipBody: ReturnType<typeof stock.stiff> | null = null;
	let fireBodies: ReturnType<typeof stock.stiff>[] | null = null;
	const fires = () => (fireBodies ??= [0, 1, 2].map(() => stock.stiff(fireParts())));

	/** When each may next come, by the game's clock; and when anything at all may. */
	const rested: Record<MythId, number> = { kraken: 0, serpent: 0, aspidochelone: 0, selkie: 0, dutchman: 0, stelmo: 0 };
	let quiet = 90;
	let looked = 0;

	// ── The serpent ──
	let serpent: { s: Serpent; ox: number; oz: number; heading: number; come: number; speed: number; beside: boolean; rippled: number; hx: number; hz: number } | null = null;
	const serpentBegins = (who: Witness, drift: { x: number; z: number }, beside: boolean) => {
		const pace = beside ? Math.max(SERPENT_RUN.speed, who.speed + 0.28) : SERPENT_RUN.speed;
		const lead = SERPENT_RUN.rise * pace;
		if (beside) {
			// Up from astern on her beam, on her own course, a little faster than she goes: it draws level and passes.
			const heading = who.heading;
			const side = Math.random() < 0.5 ? 1 : -1;
			const [fx, fz] = [Math.cos(heading), Math.sin(heading)];
			const back = 3.2 + lead - who.speed * SERPENT_RUN.rise;
			serpent = { s: serpentBegin(), ox: who.x + drift.x - fx * back - fz * side * SERPENT_RUN.beside, oz: who.z + drift.z - fz * back + fx * side * SERPENT_RUN.beside, heading, come: 0, speed: pace, beside, rippled: 0, hx: 0, hz: 0 };
		} else {
			// Across the view, far out: it is under the water until it is well on its way.
			const bearing = Math.random() * TAU;
			const heading = bearing + Math.PI / 2 + (Math.random() - 0.5) * 0.5;
			const [fx, fz] = [Math.cos(heading), Math.sin(heading)];
			const run = SERPENT_RUN.speed * (SERPENT_RUN.shows / 2) + lead;
			serpent = { s: serpentBegin(), ox: who.x + drift.x + Math.cos(bearing) * SERPENT_RUN.off - fx * run, oz: who.z + drift.z + Math.sin(bearing) * SERPENT_RUN.off - fz * run, heading, come: 0, speed: pace, beside, rippled: 0, hx: 0, hz: 0 };
		}
		return true;
	};
	const serpentLie = (v: NonNullable<typeof serpent>, drift: { x: number; z: number }) => {
		const out = serpentOut(v.s);
		const [fx, fz] = [Math.cos(v.heading), Math.sin(v.heading)];
		return { x: v.ox - drift.x + fx * v.come, z: v.oz - drift.z + fz * v.come, heading: v.heading, come: v.come, time, out, head: (v.beside ? 0.36 : 0.22) * out - (1 - out) * 0.55 };
	};
	const serpentTick = (dt: number, ctx: MythAround) => {
		const v = serpent;
		if (!v) return;
		const lengths = (serpentBody ??= serpentOf(stock));
		v.come += v.speed * dt;
		const lie = serpentLie(v, ctx.drift);
		[v.hx, v.hz] = [lie.x, lie.z];
		const far = ctx.who && ctx.who.afloat !== "deck" ? Math.hypot(ctx.who.x - lie.x, ctx.who.z - lie.z) : Infinity;
		for (const event of serpentStep(v.s, dt, far)) {
			if (event === "show") {
				say({ id: "serpent", what: "show" });
				sound("coils", lie.x, 0.2, lie.z);
			} else if (event === "close") say({ id: "serpent", what: "close" });
			else if (event === "sound") say({ id: "serpent", what: "sound" });
		}
		layserpent(lengths, lie);
		// Where its neck comes up out of the sea the water is marked, and where the first coils go back into it.
		if (lie.out > 0.6 && time - v.rippled > 0.45) {
			v.rippled = time;
			const spine = serpentSpine(lie);
			const neck = spine.at(1.35).clone();
			const coil = spine.at(1.35 + COILS.long * (0.5 + Math.floor(Math.random() * 3)));
			scene.ripple(neck.x, neck.z, 0.5);
			scene.ripple(coil.x, coil.z, 0.4);
			// The water pours off it all the while it shows.
			if (Math.random() < 0.09) sound("coils", lie.x, 0.2, lie.z);
		}
		if (v.s.phase === "gone") {
			// Under, and gone once nobody could see it go.
			if (!seenAt(lie.x, -0.2, lie.z) || v.s.since > 40) {
				for (const one of lengths) one.mesh.visible = false;
				serpent = null;
				rested.serpent = time + (mythOf("serpent")?.rest ?? 600);
				quiet = time + 120;
			}
		} else for (const one of lengths) one.mesh.visible = true;
	};

	// ── The kraken ──
	let kraken: { k: Kraken; x: number; z: number; wasX: number; wasZ: number; turn: number; deep: number; lie: (ArmLie & { rate: number })[]; boiled: number; pass: { heading: number; along: number; depth: number } | null; cued: boolean } | null = null;
	const krakenBegins = (who: Witness, drift: { x: number; z: number }) => {
		const holds = who.afloat === "boat";
		const heading = Math.random() * TAU;
		// Ahead of her, on her course: she comes on to it as it comes up to her.
		const lead = holds ? Math.min(5, who.speed * 4) : 0;
		kraken = {
			k: krakenBegin(),
			x: who.x + drift.x + Math.cos(who.heading) * lead,
			z: who.z + drift.z + Math.sin(who.heading) * lead,
			wasX: who.x,
			wasZ: who.z,
			turn: Math.random() * TAU,
			deep: 6,
			lie: Array.from({ length: KRAKEN.arms }, () => ({ out: 0, lean: 0, curl: 1.6, swing: 0, rate: 3 })),
			boiled: 0,
			// To somebody in the water, or down in a sub, it only passes: under them, and on.
			pass: holds ? null : { heading, along: -KRAKEN.pass * 0.6, depth: Math.max(1.2, who.depth + 1.1) },
			cued: false,
		};
		if (holds) say({ id: "kraken", what: "stir" });
		return true;
	};
	const krakenTick = (dt: number, ctx: MythAround) => {
		const v = kraken;
		if (!v) return;
		const body = (krakenBody ??= krakenOf(stock));
		const all = [body.body, ...body.arms];
		const [x, z] = [v.x - ctx.drift.x, v.z - ctx.drift.z];
		const who = ctx.who;
		if (v.pass) {
			// It comes out of the dark below and ahead, goes under whoever is there near enough to see its eye, and on down.
			const p = v.pass;
			p.along += 1.2 * dt;
			const [fx, fz] = [Math.cos(p.heading), Math.sin(p.heading)];
			const off = Math.abs(p.along) / (KRAKEN.pass * 0.6);
			const y = -p.depth - 5 * off * off;
			layKraken(body.body, body.arms, x + fx * p.along, y, z + fz * p.along, p.heading, time, 0.25 * Math.sign(p.along) * off);
			for (const one of all) one.mesh.visible = true;
			if (!v.cued && Math.abs(p.along) < 1) {
				v.cued = true;
				say({ id: "kraken", what: "passed" });
				sound("groan", x, y, z);
			}
			if (p.along > KRAKEN.pass * 0.6 && (!seenAt(x + fx * p.along, y + 0.3, z + fz * p.along) || p.along > KRAKEN.pass * 1.5)) {
				for (const one of all) one.mesh.visible = false;
				kraken = null;
				rested.kraken = time + (mythOf("kraken")?.rest ?? 900);
				quiet = time + 120;
			}
			return;
		}
		const k = v.k;
		const far = who && who.afloat === "boat" ? Math.hypot(who.x - x, who.z - z) : Infinity;
		// It makes for where she will be while it gathers, no faster than it can go; once it has her keel it goes where she drags it.
		let way = 0;
		if (who && far < Infinity) {
			if (k.phase === "stir") {
				const ahead = Math.min(4, who.speed * Math.max(0, KRAKEN.stir - k.since));
				const [tx, tz] = [who.x + Math.cos(who.heading) * ahead - x, who.z + Math.sin(who.heading) * ahead - z];
				const d = Math.max(Math.hypot(tx, tz), 1e-4);
				v.x += (tx / d) * Math.min(KRAKEN.chase * dt, d);
				v.z += (tz / d) * Math.min(KRAKEN.chase * dt, d);
			} else if (k.phase === "rise" || k.phase === "grasp") {
				way = Math.hypot(who.x - v.wasX, who.z - v.wasZ);
				const pull = 1 - Math.exp(-dt * 6);
				v.x += (who.x - x) * pull;
				v.z += (who.z - z) * pull;
			}
			[v.wasX, v.wasZ] = [who.x, who.z];
		}
		for (const event of krakenStep(k, dt, far, way)) {
			if (event.what === "rise") {
				say({ id: "kraken", what: "rise" });
				sound("heave", x, 0, z);
			} else if (event.what === "rear") {
				say({ id: "kraken", what: "rear" });
				const a = v.turn + (event.arm / KRAKEN.arms) * TAU;
				sound("rear", x + Math.cos(a) * KRAKEN_SIZE.ring, 0.8, z + Math.sin(a) * KRAKEN_SIZE.ring);
			} else if (event.what === "hold") {
				say({ id: "kraken", what: "hold" });
				sound("slam", x, 0.2, z);
				throwUp(x, 0.05, z, 26, 2.4, 1.1, 1.1);
				scene.ripple(x, z, 1.4);
			} else if (event.what === "end") {
				say({ id: "kraken", what: event.how });
				sound("groan", x, -0.5, z);
			}
		}
		// The sea boils over it before anything shows.
		if (k.phase === "stir" && time - v.boiled > 0.38) {
			v.boiled = time;
			const a = Math.random() * TAU;
			const r = KRAKEN_SIZE.ring * (0.3 + 0.9 * Math.random());
			const hard = k.since / KRAKEN.stir;
			scene.ripple(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.25 + 0.5 * hard);
			// Air breaks at the top of it, more and more as it comes.
			throwUp(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 1 + Math.round(3 * hard), 0.5 + 0.5 * hard, 0.25, 0.45);
			if (Math.random() < 0.3) sound("stir", x, -0.3, z);
		}
		v.deep += ((k.phase === "sink" || k.phase === "gone" ? 6 : 1.3) - v.deep) * (1 - Math.exp(-dt * (k.phase === "sink" ? 0.35 : 0.5)));
		layKraken(body.body, [], x, -v.deep - KRAKEN_SIZE.body, z, v.turn, time, -Math.PI / 2);
		let highest = -1;
		body.arms.forEach((arm, n) => {
			const state = k.arms[n];
			const now = v.lie[n];
			if (!state || !now) return;
			const want = armWants(state, n, time);
			const ease = 1 - Math.exp(-dt * want.rate);
			const was = now.out;
			now.lean += (want.lean - now.lean) * ease;
			now.curl += (want.curl - now.curl) * ease;
			now.swing = (now.swing ?? 0) + ((want.swing ?? 0) - (now.swing ?? 0)) * ease;
			now.bow = (now.bow ?? 0) + ((want.bow ?? 0) - (now.bow ?? 0)) * ease;
			// It comes up and goes down no faster than an arm that size can be moved through water.
			now.out += clamp(want.out - now.out, -0.75 * dt, (state.state === "rearing" ? 1.4 : 0.55) * dt);
			const a = v.turn + (n / KRAKEN.arms) * TAU;
			const [ax, az] = [x + Math.cos(a) * KRAKEN_SIZE.ring, z + Math.sin(a) * KRAKEN_SIZE.ring];
			if (was <= 0.04 && now.out > 0.04) {
				scene.ripple(ax, az, 0.6);
				throwUp(ax, 0.02, az, 6, 1.3, 0.3, 0.6);
			}
			if (was > 0.04 && now.out <= 0.04) scene.ripple(ax, az, 0.5);
			layArm(arm, x, z, a, KRAKEN_SIZE.ring, v.deep, now);
			highest = Math.max(highest, now.out);
		});
		for (const one of all) one.mesh.visible = true;
		if (k.phase === "gone" && (!seenAt(x, highest - 0.1, z) || k.since > 30)) {
			for (const one of all) one.mesh.visible = false;
			kraken = null;
			rested.kraken = time + (mythOf("kraken")?.rest ?? 900);
			quiet = time + 120;
		}
	};

	// ── The island fish ──
	let island: { s: Island; x: number; z: number; heading: number; blew: number; went: number } | null = null;
	const islandBegins = (who: Witness, ctx: MythAround, near = false) => {
		// Out of the way of everything: open water all round it, and far enough off that it is not seen to come up.
		const looking = ctx.gaze && Math.hypot(ctx.gaze.x, ctx.gaze.z) > 0.2 ? Math.atan2(ctx.gaze.z, ctx.gaze.x) : null;
		for (let tries = 0; tries < 16; tries++) {
			// Behind whoever is looking, while there is somewhere behind them to put it: it is found there, not watched arriving.
			const a = looking !== null && tries < 10 ? looking + Math.PI + (Math.random() - 0.5) * 2.2 : Math.random() * TAU;
			const d = near ? 9 + Math.random() * 3 : 26 + Math.random() * 8;
			const [x, z] = [who.x + ctx.drift.x + Math.cos(a) * d, who.z + ctx.drift.z + Math.sin(a) * d];
			const clear = [0, 1, 2, 3, 4, 5].every((n) => !ctx.land(x + Math.cos(n) * 5, z + Math.sin(n) * 5)) && !ctx.land(x, z) && ctx.depthAt(x, z) > 4 && Math.hypot(x - ctx.home.x, z - ctx.home.z) > 20;
			if (!clear) continue;
			island = { s: islandBegin(), x, z, heading: Math.random() * TAU, blew: time + 20, went: 0 };
			return true;
		}
		return false;
	};
	/** How the island lies now: how far it is down, how its head is pitched, and how far it has gone forward in diving. */
	const isleLie = (v: NonNullable<typeof island>) => {
		const { down, shake } = islandLie(v.s);
		const diving = v.s.phase === "dive" || v.s.phase === "gone";
		// Diving, its head goes down and its tail stock arches after it: the flukes stand up out of the sea, and follow it under.
		return { sink: diving ? 3.6 * down * down : 2.1 * down, pitch: diving ? 0.5 * smooth(0, 0.5, down) : 0, arch: diving ? 0.95 * smooth(0.05, 0.45, down) * (1 - 0.6 * smooth(0.6, 1, down)) : 0, shake, forward: diving ? 1.6 * down : 0 };
	};
	const islandOn = (v: NonNullable<typeof island>, who: Witness, drift: { x: number; z: number }) => {
		const [dx, dz] = [who.x + drift.x - v.x, who.z + drift.z - v.z];
		const [fx, fz] = [Math.cos(v.heading), Math.sin(v.heading)];
		const [along, aside] = [dx * fx + dz * fz, -dx * fz + dz * fx];
		// Stood on it: a boat lying against it does not wake it, a foot does.
		return who.afloat === "shore" && (isleBack(along, aside) ?? -1) > -0.2;
	};
	const islandTick = (dt: number, ctx: MythAround) => {
		const v = island;
		if (!v) return;
		const body = (isleBody ??= stock.strung(isleParts()));
		const [fx, fz] = [Math.cos(v.heading), Math.sin(v.heading)];
		const on = ctx.who !== null && v.s.phase === "asleep" && islandOn(v, ctx.who, ctx.drift);
		for (const event of islandStep(v.s, dt, on)) {
			const [x, z] = [v.x - ctx.drift.x, v.z - ctx.drift.z];
			if (event === "landed") say({ id: "aspidochelone", what: "landed" });
			else if (event === "shudder") {
				say({ id: "aspidochelone", what: "shudder" });
				sound("shudder", x, 0, z);
			} else if (event === "dive") {
				say({ id: "aspidochelone", what: "dive" });
				sound("wash", x, 0, z);
			}
		}
		const lie = isleLie(v);
		const [x, z] = [v.x - ctx.drift.x + fx * lie.forward, v.z - ctx.drift.z + fz * lie.forward];
		layIsle(body, x, z, v.heading, lie.sink, lie.pitch, around?.still ? time * 0.15 : time, around?.still ? lie.shake * 0.35 : lie.shake, lie.arch);
		body.mesh.visible = true;
		// It breathes: a low bushy blow from among the rocks at its head, every half minute or so. The one sign, before it wakes.
		if (v.s.phase === "asleep" && time > v.blew) {
			v.blew = time + 26 + Math.random() * 16;
			const [bx, bz] = [x + fx * ISLE_BLOW, z + fz * ISLE_BLOW];
			throwUp(bx, 0.16, bz, 22, 2.6, 0.2, 0.9);
			sound("blow", bx, 0.3, bz);
		}
		// It shudders: rings run out from all round it. And as it goes down the sea closes over it.
		if ((v.s.phase === "shudder" || v.s.phase === "dive") && time - v.went > 0.5) {
			v.went = time;
			const along = (Math.random() - 0.5) * 5;
			const aside = (Math.random() < 0.5 ? 1 : -1) * 1.15;
			scene.ripple(x + fx * along - fz * aside, z + fz * along + fx * aside, v.s.phase === "dive" ? 1.4 : 0.6);
		}
		if (v.s.phase === "gone" && (!seenAt(x, -0.3, z) || v.s.since > 60)) {
			body.mesh.visible = false;
			island = null;
			rested.aspidochelone = time + (mythOf("aspidochelone")?.rest ?? 1200);
			quiet = time + 120;
			return;
		}
		// Left far behind, it is not kept: it goes back down where nobody is.
		const off = ctx.who ? Math.hypot(ctx.who.x - x, ctx.who.z - z) : Infinity;
		if (v.s.phase === "asleep" && off > 60) Object.assign(v.s, { phase: "dive", since: 0 });
	};

	// ── The seal folk ──
	let selkies: { s: Selkies; seals: { x: number; z: number; high: number; stand: number; face: number; rang: boolean }[]; sang: number } | null = null;
	const selkieBegins = (who: Witness, ctx: MythAround) => {
		for (let tries = 0; tries < 10; tries++) {
			const a = Math.random() * TAU;
			const d = SELKIE.keep * 1.5;
			const [x, z] = [who.x + ctx.drift.x + Math.cos(a) * d, who.z + ctx.drift.z + Math.sin(a) * d];
			if ([0, 1, 2, 3].some((n) => ctx.land(x + Math.cos(n * 1.6) * 1.2, z + Math.sin(n * 1.6) * 1.2))) continue;
			// They come up from under: not yet shown.
			selkies = { s: selkieBegin(), seals: [0, 1, 2].map((n) => ({ x: x + Math.cos(a + 1.6) * (n - 1) * 0.5 + Math.cos(a) * 0.25 * (n % 2), z: z + Math.sin(a + 1.6) * (n - 1) * 0.5 + Math.sin(a) * 0.25 * (n % 2), high: -0.14, stand: 1, face: a + Math.PI, rang: false })), sang: time + 2 };
			return true;
		}
		return false;
	};
	const selkieTick = (dt: number, ctx: MythAround) => {
		const v = selkies;
		if (!v) return;
		const bodies = (sealBodies ??= [0, 1, 2].map(() => stock.strung(selkieParts())));
		const who = ctx.who;
		const first = v.seals[0];
		if (!first) return;
		const at = (seal: { x: number; z: number }) => ({ x: seal.x - ctx.drift.x, z: seal.z - ctx.drift.z });
		const nearest = who ? Math.min(...v.seals.map((seal) => Math.hypot(at(seal).x - who.x, at(seal).z - who.z))) : Infinity;
		const lead = who ? Math.hypot(at(first).x - who.x, at(first).z - who.z) : Infinity;
		for (const event of selkieStep(v.s, dt, v.s.phase === "come" || v.s.phase === "gaze" ? lead : nearest, who?.speed ?? 0)) {
			if (event === "come") say({ id: "selkie", what: "come" });
			else if (event === "met") say({ id: "selkie", what: "met" });
			else if (event === "startled") say({ id: "selkie", what: "startled" });
		}
		v.seals.forEach((seal, n) => {
			const p = at(seal);
			const lead0 = n === 0;
			let [high, stand] = [0.024 + 0.006 * n, 1];
			if (v.s.phase === "slip" || v.s.phase === "gone") high = -0.22;
			else if (lead0 && v.s.phase === "come" && who) {
				// Swimming in along the top, its head out.
				[high, stand] = [0.012, 0.15];
				const d = Math.max(lead, 1e-4);
				const step = Math.min(0.42 * dt, Math.max(0, lead - SELKIE.close));
				seal.x += ((who.x - p.x) / d) * step;
				seal.z += ((who.z - p.z) / d) * step;
			} else if (lead0 && v.s.phase === "gaze") [high, stand] = [0.078, 1];
			seal.high += clamp(high - seal.high, -0.09 * dt, 0.06 * dt);
			seal.stand += (stand - seal.stand) * (1 - Math.exp(-dt * 2.5));
			// It looks at whoever is there, turning no faster than a head turns.
			if (who) {
				const want = Math.atan2(who.z - p.z, who.x - p.x);
				seal.face += clamp(Math.atan2(Math.sin(want - seal.face), Math.cos(want - seal.face)), -1.6 * dt, 1.6 * dt);
			}
			// Its head breaks the water, or goes under it: a ring, and no more.
			if (seal.high > 0 !== seal.rang) {
				seal.rang = seal.high > 0;
				scene.ripple(p.x, p.z, 0.22);
			}
			const body = bodies[n];
			if (!body) return;
			layseal(body, p.x, p.z, seal.face, seal.stand, seal.high, time, n * 2.1);
			body.mesh.visible = true;
		});
		if ((v.s.phase === "watch" || v.s.phase === "come") && time > v.sang) {
			v.sang = time + 16 + Math.random() * 10;
			const p = at(v.seals[1] ?? first);
			sound("song", p.x, 0.05, p.z);
		}
		if (v.s.phase === "gone" && (!v.seals.some((seal) => seenAt(at(seal).x, seal.high, at(seal).z)) || v.s.since > 30)) {
			for (const body of bodies) body.mesh.visible = false;
			selkies = null;
			rested.selkie = time + (mythOf("selkie")?.rest ?? 500);
			quiet = time + 90;
		}
	};

	// ── The Dutchman ──
	const RISES = 16;
	let dutchman: { s: Dutchman; x: number; z: number; heading: number; rising: number; rang: number; lit: number; pitch: number; roll: number; keel: number; deck: number } | null = null;
	const dutchmanBegins = (who: Witness, ctx: MythAround, near = false) => {
		// Into the wind, on a course that crosses ahead of whoever is there. She comes up out of the sea a long way off.
		const heading = WIND + Math.PI;
		const [fx, fz] = [Math.cos(heading), Math.sin(heading)];
		const side = Math.random() < 0.5 ? 1 : -1;
		const off = near ? 6.5 : 11;
		const back = DUTCHMAN.speed * (near ? 6 : 34);
		const [x, z] = [who.x + ctx.drift.x - fx * back - fz * side * off, who.z + ctx.drift.z - fz * back + fx * side * off];
		if ([0, 1, 2, 3, 4, 5, 6, 7].some((n) => ctx.land(x + fx * n * 4, z + fz * n * 4))) return false;
		dutchman = { s: dutchmanBegin(), x, z, heading, rising: 0, rang: time + RISES, lit: 3, pitch: 0, roll: 0, keel: -1, deck: 1 };
		return true;
	};
	let stelmo: { since: number; hissed: number } | null = null;
	const dutchmanTick = (dt: number, ctx: MythAround) => {
		const v = dutchman;
		if (!v) return;
		const ship = (shipBody ??= stock.stiff(dutchmanParts()));
		const [fx, fz] = [Math.cos(v.heading), Math.sin(v.heading)];
		const who = ctx.who;
		let down: number;
		let bow: number;
		if (v.rising < RISES) {
			// Up as she went down: stern first out of the sea, streaming, and then she is under way.
			v.rising += dt;
			const u = 1 - smooth(0, RISES, v.rising);
			[down, bow] = [u, 0.42 * Math.sin(Math.PI * Math.min(1, u * 1.15))];
			if (v.rising >= RISES) {
				say({ id: "dutchman", what: "sighted" });
				v.s.since = 0;
			}
		} else {
			v.x += fx * DUTCHMAN.speed * dt;
			v.z += fz * DUTCHMAN.speed * dt;
			const [sx0, sz0] = [v.x - ctx.drift.x, v.z - ctx.drift.z];
			const far = who && who.afloat !== "deck" ? Math.hypot(who.x - sx0, who.z - sz0) : Infinity;
			for (const event of dutchmanStep(v.s, dt, far)) {
				if (event === "founder") {
					say({ id: "dutchman", what: "founder" });
					sound("wash", sx0, 0, sz0);
				} else if (event === "touched") say({ id: "dutchman", what: "touched" });
			}
			const lie = dutchmanLie(v.s);
			[down, bow] = [lie.down, 0.42 * Math.sin(Math.PI * Math.min(1, lie.down * 1.15))];
			v.lit = lie.lanterns;
		}
		const [x, z] = [v.x - ctx.drift.x, v.z - ctx.drift.z];
		// She rides the swell under her as a hull does: lifted by the sea at her middle, and pitched and heeled by its slope.
		const [ahead, astern, port, starboard] = [surface(x + fx * 1.2, z + fz * 1.2), surface(x - fx * 1.2, z - fz * 1.2), surface(x - fz * 0.35, z + fx * 0.35), surface(x + fz * 0.35, z - fx * 0.35)];
		const ease = 1 - Math.exp(-dt * 1.6);
		v.pitch += (Math.atan2(ahead - astern, 2.4) - v.pitch) * ease;
		v.roll += (Math.atan2(port - starboard, 0.7) * 0.6 + 0.1 * Math.sin(time * 0.5) - v.roll) * ease;
		ship.group.position.set(x, surface(x, z) - down * 3.1, z);
		ship.group.rotation.order = "YZX";
		ship.group.rotation.set(v.roll, -v.heading, v.pitch - bow);
		ship.body.y = v.lit / 3;
		ship.group.visible = true;
		// How she sits in the sea, for the audit: the highest her keel stands against the water under it, forward, amidships and aft; and the lowest her rail does.
		const sits = () => {
			[v.keel, v.deck] = [-Infinity, Infinity];
			for (const along of [-1, 0, 1]) {
				const low = flying.set(along, -0.22, 0).applyEuler(ship.group.rotation).add(ship.group.position);
				v.keel = Math.max(v.keel, low.y - surface(low.x, low.z));
				const high = flying.set(along, 0.3, 0).applyEuler(ship.group.rotation).add(ship.group.position);
				v.deck = Math.min(v.deck, high.y - surface(high.x, high.z));
			}
		};
		sits();
		// On a sea steeper than she is long her keel would lift clear of a trough: she settles into it instead, as far as
		// her rail allows.
		const settle = Math.min(v.keel + 0.02, v.deck - 0.02);
		if (settle > 0) {
			ship.group.position.y -= settle;
			sits();
		}
		// Her bell, struck by nobody; and her timbers.
		if (down < 0.5 && time > v.rang) {
			v.rang = time + 18 + Math.random() * 10;
			sound("bell", x, 0.6, z);
			sound("creak", x, 0.3, z);
		}
		// Where she goes through the surface the sea is broken.
		if (down > 0.02 && down < 0.98 && Math.random() < dt * 3) scene.ripple(x + fx * (Math.random() - 0.5) * 2.4, z + fz * (Math.random() - 0.5) * 2.4, 1);
		// The storm's fire stands on her trucks.
		const lit = fires();
		lit.forEach((fire, n) => {
			const truck = SHIP.trucks[n];
			if (!truck || stelmo) return;
			const on = ctx.storm >= 0.5 && down < 0.2;
			const size = fire.group.scale.x + ((on ? 0.9 : 0) - fire.group.scale.x) * (1 - Math.exp(-dt * 1.2));
			fire.group.position.copy(flying.set(truck[0], truck[1], truck[2]).applyEuler(ship.group.rotation).add(ship.group.position));
			fire.group.scale.setScalar(Math.max(size, 1e-4));
			fire.group.visible = size > 0.02;
			fire.group.rotation.y = time * 0.7 + n;
			// It wavers as a flame does, in its light and not its place.
			fire.body.y = around?.still ? 0.8 : 0.8 + 0.3 * Math.sin(time * 23 + n * 2) * Math.sin(time * 7.1 + n);
		});
		if (v.s.phase === "gone" && (!seenAt(x, 2.7 - 3.1, z) || v.s.since > 40)) {
			ship.group.visible = false;
			if (!stelmo) for (const fire of lit) fire.group.visible = false;
			dutchman = null;
			rested.dutchman = time + (mythOf("dutchman")?.rest ?? 1200);
			quiet = time + 120;
		}
	};

	// ── St Elmo's fire ──
	const BURNS = 45;
	/** How big it stands on a boat's masthead: a brush of pale flame a little taller than a man, over the masthead light. */
	const MASTFIRE = 0.85;
	const stelmoTick = (dt: number, ctx: MythAround) => {
		const v = stelmo;
		if (!v) return;
		const lit = fires();
		const who = ctx.who;
		v.since += dt;
		// It grows on the masthead, stands there while the storm is at its worst, and sinks away.
		const on = who !== null && who.afloat === "boat" && ctx.storm >= 0.6 && v.since < BURNS;
		const fire = lit[0];
		if (!fire) return;
		const size = fire.group.scale.x + ((on ? MASTFIRE : 0) - fire.group.scale.x) * (1 - Math.exp(-dt * (on ? 0.9 : 1.6)));
		if (who) fire.group.position.set(who.x + Math.cos(who.heading) * (who.stepped ?? 0), who.mast + surface(who.x, who.z), who.z + Math.sin(who.heading) * (who.stepped ?? 0));
		fire.group.scale.setScalar(Math.max(size, 1e-4));
		fire.group.rotation.y = time * 0.9;
		fire.group.visible = size > 0.02;
		fire.body.y = ctx.still ? 0.8 : 0.8 + 0.3 * Math.sin(time * 23) * Math.sin(time * 7.1);
		for (const other of lit.slice(1)) other.group.visible = false;
		if (on && time > v.hissed) {
			v.hissed = time + 1.7;
			sound("corposant", fire.group.position.x, fire.group.position.y, fire.group.position.z);
		}
		if (!on && size <= 0.02) {
			fire.group.visible = false;
			fire.group.scale.setScalar(1e-4);
			stelmo = null;
			say({ id: "stelmo", what: "out" });
			rested.stelmo = time + (mythOf("stelmo")?.rest ?? 240);
		}
	};

	/** The place and the hour as a legend goes by them, for whoever is there. */
	const hauntedAt = (ctx: MythAround, who: Witness): Haunted => {
		const [wx, wz] = [who.x + ctx.drift.x, who.z + ctx.drift.z];
		const biome = ctx.biome?.(wx, wz);
		return { depth: ctx.depthAt(wx, wz) * 12, far: Math.hypot(wx - ctx.home.x, wz - ctx.home.z) * 12, night: ctx.night, moon: moonOn(ctx.day), storm: ctx.storm, climate: ctx.climate, afloat: who.afloat, ...(biome === undefined ? {} : { biome }) };
	};
	const busy = () => serpent !== null || kraken !== null || island !== null || selkies !== null || dutchman !== null;
	/** Brings a legend on, if it can be brought where nobody sees it come. */
	const bring = (id: MythId, ctx: MythAround, who: Witness, near = false): boolean => {
		switch (id) {
			case "serpent":
				return serpent === null && serpentBegins(who, ctx.drift, near || (who.afloat === "boat" && who.speed > 0.3 && Math.random() < 0.4));
			case "kraken":
				return kraken === null && krakenBegins(who, ctx.drift);
			case "aspidochelone":
				return island === null && islandBegins(who, ctx, near);
			case "selkie":
				return selkies === null && selkieBegins(who, ctx);
			case "dutchman":
				return dutchman === null && dutchmanBegins(who, ctx, near);
			case "stelmo":
				if (stelmo || who.afloat !== "boat") return false;
				stelmo = { since: 0, hissed: 0 };
				for (const fire of fires()) fire.group.scale.setScalar(1e-4);
				say({ id: "stelmo", what: "lit" });
				return true;
		}
	};

	return {
		/** One frame: what is about lives on; and, now and then, where a legend haunts, one comes. */
		tick(dt: number, ctx: MythAround) {
			time = ctx.time;
			around = ctx;
			if (roam && ctx.who && time - looked >= 1) {
				const span = time - looked;
				looked = time;
				const at = hauntedAt(ctx, ctx.who);
				for (const id of MYTH_IDS) {
					if (time < rested[id]) continue;
					// One at a time, with a quiet while between them; the fire is the storm's own and comes when it will.
					if (id !== "stelmo" && (busy() || time < quiet)) continue;
					if (comes(id, haunt(id, at), Math.min(span, 5), Math.random())) bring(id, ctx, ctx.who);
				}
			}
			serpentTick(dt, ctx);
			krakenTick(dt, ctx);
			islandTick(dt, ctx);
			selkieTick(dt, ctx);
			dutchmanTick(dt, ctx);
			stelmoTick(dt, ctx);
			sprayOn(dt);
		},
		/** For tests and the gallery: one of them now, whatever the hour. `near` brings it close by (the serpent alongside). False if there was nowhere to put it. */
		summon(id: MythId, ctx: MythAround, near = false) {
			around = ctx;
			time = ctx.time;
			return ctx.who !== null && bring(id, ctx, ctx.who, near);
		},
		/** What of them is in sight within `reach` of a point of the scene: which legend, and where the part seen is. */
		seen(x: number, y: number, z: number, reach: number) {
			const list: { id: MythId; x: number; y: number; z: number }[] = [];
			const drift = around?.drift ?? { x: 0, z: 0 };
			const add = (id: MythId, px: number, py: number, pz: number) => {
				const high = py + surface(px, pz);
				if (Math.hypot(px - x, high - y, pz - z) <= reach) list.push({ id, x: px, y: high, z: pz });
			};
			if (serpent && serpentOut(serpent.s) > 0.5) {
				const spine = serpentSpine(serpentLie(serpent, drift));
				// Its head, and the top of each coil.
				for (let arc = 0.1; arc < SERPENT.length * SERPENT.lengths; arc += 0.35) {
					const p = spine.at(arc);
					if (p.y > 0.02) add("serpent", p.x, p.y, p.z);
				}
			}
			const k = kraken;
			if (k) {
				const [kx, kz] = [k.x - drift.x, k.z - drift.z];
				if (k.pass) add("kraken", kx + Math.cos(k.pass.heading) * (k.pass.along - 1.4), -k.pass.depth - 5 * (k.pass.along / (KRAKEN.pass * 0.6)) ** 2, kz + Math.sin(k.pass.heading) * (k.pass.along - 1.4));
				else
					k.lie.forEach((arm, n) => {
						const a = k.turn + (n / KRAKEN.arms) * TAU;
						if (arm.out > 0.3) add("kraken", kx + Math.cos(a) * KRAKEN_SIZE.ring, arm.out * 0.5, kz + Math.sin(a) * KRAKEN_SIZE.ring);
					});
			}
			if (island && (island.s.phase === "asleep" || island.s.phase === "shudder" || island.s.phase === "dive")) {
				const [fx, fz] = [Math.cos(island.heading), Math.sin(island.heading)];
				for (const along of [-1.4, 0, 1.4, 2.8]) add("aspidochelone", island.x - drift.x + fx * along, 0.2 - isleLie(island).sink, island.z - drift.z + fz * along);
			}
			if (selkies) for (const seal of selkies.seals) if (seal.high > 0) add("selkie", seal.x - drift.x, seal.high, seal.z - drift.z);
			if (dutchman && dutchman.rising >= RISES * 0.6 && dutchmanLie(dutchman.s).down < 0.7) {
				const [fx, fz] = [Math.cos(dutchman.heading), Math.sin(dutchman.heading)];
				for (const along of [-1.2, 0, 1.2]) for (const high of [0.3, 1.4]) add("dutchman", dutchman.x - drift.x + fx * along, high, dutchman.z - drift.z + fz * along);
			}
			const fire = fireBodies?.[0];
			if (stelmo && fire?.group.visible && Math.hypot(fire.group.position.x - x, fire.group.position.y - y, fire.group.position.z - z) <= reach) list.push({ id: "stelmo", x: fire.group.position.x, y: fire.group.position.y, z: fire.group.position.z });
			return list;
		},
		/** How far each reaches from the points `seen` gives of it, for a telescope looked through: world units. */
		size: (id: MythId) => ({ kraken: 0.5, serpent: 0.3, aspidochelone: 1.2, selkie: 0.08, dutchman: 1, stelmo: 0.1 })[id],
		/** The lights they carry, for the renderer: the Dutchman's lanterns, the fire on a masthead. */
		lights() {
			const list: { x: number; y: number; z: number; r: number; g: number; b: number; reach: number }[] = [];
			const ship = shipBody;
			if (dutchman && ship?.group.visible && dutchman.lit > 0) {
				for (const [lx, ly, lz] of SHIP.lanterns.slice(0, dutchman.lit)) {
					const p = flying.set(lx, ly, lz).applyEuler(ship.group.rotation).add(ship.group.position);
					if (p.y > surface(p.x, p.z)) list.push({ x: p.x, y: p.y, z: p.z, r: 0.4, g: 0.85, b: 0.52, reach: 1.5 });
				}
			}
			for (const fire of fireBodies ?? []) {
				if (!fire.group.visible) continue;
				const k = Math.min(1, fire.group.scale.x / 0.6);
				list.push({ x: fire.group.position.x, y: fire.group.position.y + 0.05, z: fire.group.position.z, r: 0.45 * k, g: 0.55 * k, b: 1.1 * k, reach: 1.1 });
			}
			return list;
		},
		/** The island's back as ground: how high it stands at a point of the scene, or null where there is none to stand on. */
		ground(x: number, z: number): number | null {
			const v = island;
			if (!v || !around || (v.s.phase !== "asleep" && v.s.phase !== "shudder")) return null;
			const [dx, dz] = [x + around.drift.x - v.x, z + around.drift.z - v.z];
			if (Math.abs(dx) > 5 || Math.abs(dz) > 5) return null;
			const [fx, fz] = [Math.cos(v.heading), Math.sin(v.heading)];
			const dry = isleBack(dx * fx + dz * fz, -dx * fz + dz * fx);
			return dry === null || dry < -0.3 ? null : dry + surface(x, z);
		},
		/** The kraken's hold on a boat: the moment to strike (seconds from now), a blow struck, and how much of her way she keeps. */
		cue: () => (kraken && !kraken.pass ? krakenCue(kraken.k) : null),
		strike() {
			const v = kraken;
			if (!v || v.pass || !around) return null;
			const struck: Parameters<typeof krakenStrike>[1] = [];
			const got = krakenStrike(v.k, struck);
			if (got === "hit") {
				const [x, z] = [v.x - around.drift.x, v.z - around.drift.z];
				say({ id: "kraken", what: "struck" });
				throwUp(x, 0.3, z, 14, 1.8, 0.9, 0.8);
				for (const event of struck) if (event.what === "end") say({ id: "kraken", what: event.how });
			}
			return got;
		},
		drag: () => krakenDrag(kraken && !kraken.pass ? kraken.k : null),
		/** Whether the kraken has a boat in its arms, or is coming up under her: for what hangs over the helm. */
		hold: () => (kraken && !kraken.pass && kraken.k.phase !== "gone" ? { phase: kraken.k.phase, holding: kraken.k.holding, struck: kraken.k.struck, torn: kraken.k.torn, x: kraken.x - (around?.drift.x ?? 0), z: kraken.z - (around?.drift.z ?? 0) } : null),
		/** Which are about now. */
		about: (): MythId[] => [...(serpent ? ["serpent" as const] : []), ...(kraken ? ["kraken" as const] : []), ...(island ? ["aspidochelone" as const] : []), ...(selkies ? ["selkie" as const] : []), ...(dutchman ? ["dutchman" as const] : []), ...(stelmo ? ["stelmo" as const] : [])],
		/**
		 * For tests: every body of theirs as it is drawn, with how high its highest and lowest points stand against the
		 * sea where each is (below 0, under it). A strung body's are its spine's, give or take its girth.
		 */
		census() {
			const rows: { id: MythId; part: string; shown: boolean; top: number; bottom: number }[] = [];
			const strung = (id: MythId, part: string, one: Strung | undefined, girth: number) => {
				if (!one) return;
				const ys = one.spine.slice(1, -1).map((p) => p.y);
				rows.push({ id, part, shown: one.mesh.visible, top: Math.max(...ys) + girth, bottom: Math.min(...ys) - girth });
			};
			serpentBody?.forEach((one, n) => strung("serpent", `length ${n}`, one, SERPENT.high + (n === 0 ? 0.17 : 0.05)));
			if (krakenBody) {
				strung("kraken", "body", krakenBody.body, 0.16);
				krakenBody.arms.forEach((arm, n) => strung("kraken", `arm ${n}`, arm, 0.06));
			}
			if (isleBody) strung("aspidochelone", "body", isleBody, 0.7);
			sealBodies?.forEach((one, n) => strung("selkie", `seal ${n}`, one, 0.03));
			// The ship is stiff: her rail's lowest point and her keel's highest, each against the sea under it when she was last set on it.
			if (shipBody) rows.push({ id: "dutchman", part: "hull", shown: shipBody.group.visible, top: dutchman?.deck ?? 0, bottom: dutchman?.keel ?? 0 });
			return rows;
		},
		debug: () => ({
			time,
			quiet: quiet - time,
			rested: Object.fromEntries(MYTH_IDS.map((id) => [id, Math.max(0, rested[id] - time)])),
			serpent: serpent && { phase: serpent.s.phase, since: serpent.s.since, out: serpentOut(serpent.s), beside: serpent.beside, close: serpent.s.close, x: serpent.hx, z: serpent.hz, heading: serpent.heading },
			kraken: kraken && { phase: kraken.k.phase, since: kraken.k.since, struck: kraken.k.struck, holding: kraken.k.holding, end: kraken.k.end, rearing: kraken.k.rearing, arms: kraken.k.arms.map((arm) => arm.state), out: kraken.lie.map((arm) => arm.out), pass: kraken.pass && { along: kraken.pass.along, depth: kraken.pass.depth, heading: kraken.pass.heading }, x: kraken.x - (around?.drift.x ?? 0), z: kraken.z - (around?.drift.z ?? 0), cue: kraken.pass ? null : krakenCue(kraken.k) },
			island: island && { phase: island.s.phase, since: island.s.since, borne: island.s.borne, landed: island.s.landed, x: island.x - (around?.drift.x ?? 0), z: island.z - (around?.drift.z ?? 0), heading: island.heading, ...isleLie(island) },
			selkies: selkies && { phase: selkies.s.phase, since: selkies.s.since, still: selkies.s.still, met: selkies.s.met, seals: selkies.seals.map((seal) => ({ x: seal.x - (around?.drift.x ?? 0), z: seal.z - (around?.drift.z ?? 0), high: seal.high })) },
			dutchman: dutchman && { phase: dutchman.rising < RISES ? "rise" : dutchman.s.phase, since: dutchman.s.since, touched: dutchman.s.touched, lit: dutchman.lit, x: dutchman.x - (around?.drift.x ?? 0), z: dutchman.z - (around?.drift.z ?? 0), heading: dutchman.heading, down: dutchman.rising < RISES ? 1 - smooth(0, RISES, dutchman.rising) : dutchmanLie(dutchman.s).down },
			stelmo: stelmo && { since: stelmo.since, size: fireBodies?.[0]?.group.scale.x ?? 0, x: (fireBodies?.[0]?.group.position.x ?? 0) - (around?.drift.x ?? 0), y: fireBodies?.[0]?.group.position.y ?? 0, z: (fireBodies?.[0]?.group.position.z ?? 0) - (around?.drift.z ?? 0) },
		}),
		/** For tests: no waiting between them. */
		hurry() {
			quiet = 0;
			for (const id of MYTH_IDS) rested[id] = 0;
		},
		dispose() {
			for (const d of spray) scene.drop(d.mesh);
			still.dispose();
			stock.dispose();
		},
	};
};
export type Myths = ReturnType<typeof createMyth>;

/** For the gallery: one legend, as it is met in the sea. */
export const createMythZoo = (scene: TessellateScene, id: string) => {
	const stock = mythStock(scene);
	const serpent = id === "serpent" ? serpentOf(stock) : null;
	const kraken = id === "kraken" || id === "krakenbody" ? krakenOf(stock) : null;
	const isle = id === "aspidochelone" ? stock.strung(isleParts()) : null;
	const seals = id === "selkie" ? [0, 1, 2].map(() => stock.strung(selkieParts())) : [];
	const ship = id === "dutchman" ? stock.stiff(dutchmanParts()) : null;
	const fires = id === "dutchman" || id === "stelmo" ? SHIP.trucks.map(() => stock.stiff(fireParts())) : [];
	return {
		/**
		 * `turn` faces it another way and `lift` holds it that far over the water; `out` is how far a serpent's coils or a
		 * kraken's arms stand out of the sea (0 to 1) and `head` how high the serpent's head is held; `rear` is the arm
		 * that is rearing (-1 for none) and `hold` how many arms are across the boat; `sink` and `pitch` put the island or
		 * the ship part of the way down; `stand` and `high` pose the seals; `fire` lights the mastheads.
		 */
		tick(time: number, { turn = 0, lift = 0, out = 1, head = 0.34, ride = 1, rear = 1, hold = 0, deep = 1.3, pitch = 0, sink = 0, arch = 0, stand = 1, high = 0.03, fire = 0 }: Record<string, number | undefined> = {}) {
			if (serpent) {
				layserpent(serpent, { x: 0, z: 0, heading: turn, come: time * 0.5, time, out, head: head * out - (1 - out) * 0.55 });
				for (const one of serpent) {
					one.mesh.visible = true;
					one.body.set(ride, 1, 1, 0);
					for (const p of one.spine) p.y += lift;
				}
			}
			if (isle) {
				layIsle(isle, 0, 0, turn, sink, pitch, time, 0, arch);
				for (const p of isle.spine) p.y += lift;
				isle.mesh.visible = true;
				isle.body.x = ride;
			}
			seals.forEach((seal, n) => {
				layseal(seal, n * 0.24 - 0.24, n === 1 ? 0.08 : -0.06 * n, turn + (n - 1) * 0.5, n === 2 ? 0.15 : stand, (n === 1 ? high * 2.4 : n === 0 ? high : 0.012) + lift, time, n * 2.1);
				seal.mesh.visible = true;
				seal.body.x = ride;
			});
			if (ship) {
				ship.group.visible = true;
				ship.group.rotation.order = "YZX";
				ship.group.position.set(0, lift - sink, 0);
				ship.group.rotation.set(0, -turn, -pitch);
			}
			fires.forEach((one, n) => {
				const at = SHIP.trucks[n] ?? [0, 0, 0];
				one.group.visible = id === "stelmo" || fire > 0;
				if (id === "stelmo") one.group.position.set(n * 0.3 - 0.3, 0.6 + lift, 0);
				else one.group.position.set(at[0] * Math.cos(turn), at[1] + lift - sink, at[0] * Math.sin(turn));
				one.group.scale.setScalar(id === "stelmo" ? 3 : 0.9);
				one.group.rotation.y = time * 0.7 + n;
			});
			if (kraken) {
				const all = [kraken.body, ...kraken.arms];
				if (id === "krakenbody") layKraken(kraken.body, kraken.arms, 0, lift, 0, turn, time, pitch);
				else {
					// Under the boat, head up, the arms in a ring round it: one rearing, some across her.
					layKraken(kraken.body, [], 0, -deep - KRAKEN_SIZE.body, 0, turn, time, -Math.PI / 2);
					kraken.arms.forEach((arm, n) => {
						const state = n === rear ? { state: "rearing" as const, since: 1 } : n >= 8 - hold ? { state: "holding" as const, since: 1 } : { state: "up" as const, since: 1 };
						const want = armWants(state, n, time);
						layArm(arm, 0, 0, turn + (n / 8) * TAU, KRAKEN_SIZE.ring, deep, { ...want, out: want.out * out });
					});
				}
				for (const one of all) {
					one.mesh.visible = true;
					one.body.x = id === "krakenbody" ? 0 : ride;
				}
			}
		},
	};
};
