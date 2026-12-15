/** Building blocks for the game's own models: painted primitives, and the shaders that light them like the lab's hexes. */
import * as THREE from "three";

export type Rgb = readonly [number, number, number];

/**
 * Shared fragment shader. Vertex tint is the paint; two tints are signals rather than colours:
 * red above 1.2 is a lamp, blue above 1.2 is a window pane (dark glass by day, lit after dark).
 */
export const FRAGMENT = `
#define NIGHT_DARK .62
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

/* Glass: how much of what is round it a face of it mirrors. Hardly any looked through square on, nearly all looked
   along (Schlick's curve for a pane in air); with water against it (\`sunk\` above 0, or the eye under) a third of that. */
float glassy(vec3 N, float sunk) {
	float facing = abs(dot(N, normalize(cameraPosition - vWorld)));
	return (.04 + .96 * pow(1. - facing, 5.)) * mix(1., .33, max(step(0., sunk), uUnder));
}
/* And what it mirrors: the sky the way the glance comes off it, or in the water, the water. */
vec3 mirrored(vec3 N, float sunk) {
	vec3 V = normalize(cameraPosition - vWorld);
	vec3 R = reflect(-V, dot(N, V) < 0. ? -N : N);
	return mix(sky(vec3(R.x, abs(R.y), R.z)), murk(), max(step(0., sunk), uUnder));
}

void main() {
	vec3 N = normalize(vNormal);
	float lit = sunlit(vWorld, N);
	float sun = max(dot(N, uSunDir), 0.) * lit;
	// Under cloud less comes down than the sky's own colour says: a deck is not left brighter than the lid over it.
	vec3 ambient = mix(uDeep * 1.5 + uHorizon * .12, mix(uHorizon, uZenith, .55), N.y * .5 + .5) * (1. - .35 * uOvercast);
	float lamp = step(1.2, vTint.r);
	float pane = step(1.2, vTint.b) * (1. - lamp);
	// How far under the sea's surface it is; below zero in the air. The surface is the swell's own, wherever it has been
	// lifted or dropped to: a deck in a trough is not under water.
	float sunk = (vWorld.y < uCalm * .82 ? swell(vWorld.xz, 1.).x : -1e3) - vWorld.y;
	vec3 paint = mix(min(vTint, 1.), vec3(.1, .16, .22), pane);
	// What faces the sky is darker for being rained on, as the decks are.
	paint *= 1. - .2 * uWet * max(N.y, 0.) * (1. - pane) * (1. - lamp) * step(sunk, 0.);
	vec3 col = paint * (uSunCol * sun * .66 + ambient * .7);
	// Night is dark: what the moon and the sky give is cut down, so that a lamp or a flame is what shows a thing.
	col *= 1. - NIGHT_DARK * uNight;
	// A lamp glows in its own colour: the standard lamp tint comes out the warm white it always was, a flame stays a flame.
	col += lamp * min(vTint, 1.) * vec3(1., .72, .6) * (.25 + 1.6 * uNight);
	// Most windows light up at night, not all.
	// Which windows are lit is by where a pane is across the water, not how high: a deck rising on the swell would
	// otherwise switch its windows on and off.
	float home = step(.3, hash21(floor(vWorld.xz * 7.)));
	col += pane * home * vec3(1., .66, .34) * uNight * 1.5;
	// A flame or a lamp near by lights it.
	col += lamplit(paint, vWorld, N);
	// Below the surface the light is the water's: it goes blue and dim with depth (red first), the sun comes down in
	// moving bars across whatever faces up, and to an eye that is under too, things are lost in the water sooner than
	// in air. Seen from above the fall-off is gentler, so the bottom can still be read.
	if (sunk > 0.) {
		float deep = sunk * mix(.42, 1., uUnder);
		// A diver's eye is helped to see as the light fails with depth; in the first few metres it needs no help, and pale
		// paint (sand, a white hull) needs none at any depth: given it, with the sun's bars on top, it burns white.
		float pale = smoothstep(.4, .8, dot(paint, vec3(.3, .5, .2)));
		col *= mix(vec3(1.), vec3(.4, .8, .96), 1. - exp(-deep * .22)) * exp(-deep * .035) * (1. + .75 * uUnder * smoothstep(.3, 2.5, deep) * (1. - pale));
		vec2 q = (vWorld.xz + vWorld.y * .25) * 4.2;
		q += vec2(sin(q.y * 1.3 + uTime * .9), cos(q.x * 1.1 - uTime * .8)) * .6;
		float bars = sin(q.x * 2.1 + uTime * 1.3) * sin(q.y * 2.3 - uTime * 1.1);
		q += vec2(cos(q.y * .7 - uTime * .5), sin(q.x * .9 + uTime * .6));
		bars += sin(q.x * 3.7 - uTime * 1.7) * sin(q.y * 3.1 + uTime * 1.4) * .6;
		float sunbars = pow(clamp(.5 + .32 * bars, 0., 1.), 3.) * 1.6 - .22;
		// (The bars too are held back on pale paint: a screen has no white whiter than sunlit sand.)
		col *= 1. + sunbars * (1. - .55 * pale) * max(N.y, 0.) * exp(vWorld.y * .07) * (1. - uNight) * (1. - .85 * uOvercast) * mix(.35, 1., uUnder);
		if (uUnder > .5) {
			float far = length(vWorld - cameraPosition);
			col = mix(murk() * (.55 + .45 * exp(vWorld.y * .12)), col, exp(-far * .028));
		}
	}
#ifdef ALIVE
	// What lives in the sea shows by its own cold light after dark, and far down where the day does not reach: the more
	// coloured its paint the more, most along its edges as it is looked at, each patch of the bottom slowly brightening
	// and fading in its own time. It carries through the water further than lit paint does, as a light does.
	if (sunk > 0.) {
		float dusk = max(uNight, smoothstep(2.5, 6., sunk));
		float most = max(paint.r, max(paint.g, paint.b));
		float coloured = smoothstep(.07, .24, most - min(paint.r, min(paint.g, paint.b)));
		float through = exp(-length(vWorld - cameraPosition) * .012) * mix(.45, 1., uUnder);
		// By day, a fathom or two down and deeper, it keeps the colour the water would take from it: a sponge is
		// still orange in the blue, as one is that fluoresces.
		col += paint / max(most, .05) * coloured * .3 * smoothstep(.5, 2.5, sunk) * (1. - dusk) * through * (1. - lamp) * (1. - pane);
		if (dusk > .01) {
			vec3 seenFrom = normalize(cameraPosition - vWorld);
			float edge = pow(1. - abs(dot(N, seenFrom)), 2.);
			float beat = .62 + .38 * sin(uTime * 1.1 + hash21(floor(vWorld.xz * 2.5)) * 6.283);
			vec3 own = mix(paint / max(most, .05), vec3(.08, .95, .85), .4);
			col += own * coloured * (.5 + 1.6 * edge) * beat * dusk * through * (1. - lamp) * (1. - pane);
		}
	}
#endif
#ifdef CINE
	// Game, off a phone: paint has a little sheen. Looked along, a face takes on the sky it glances off, which sets a hull
	// apart from the sea behind it; and the sun leaves a soft highlight where it is not shaded. Neither under water.
	vec3 glance = normalize(cameraPosition - vWorld);
	vec3 facing = dot(N, glance) < 0. ? -N : N;
	vec3 glanced = reflect(-glance, facing);
	float along = pow(1. - max(dot(facing, glance), 0.), 4.);
	float painted = step(sunk, 0.) * (1. - pane) * (1. - lamp);
	col += (mix(uHorizon, uZenith, max(glanced.y, 0.)) * along * .16 + uSunCol * pow(max(dot(glanced, uSunDir), 0.), 40.) * lit * .1) * painted * (1. - .7 * uNight);
#endif
	// A window pane is glass.
	if (pane > .5) col = mix(col, mirrored(N, sunk), glassy(N, sunk));
	gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1.);
}`;
/** The same, for what is alive in the sea: it glows of itself after dark and in deep water (`ALIVE` above). */
export const LIVING = `#define ALIVE\n${FRAGMENT}`;

/**
 * The shared shader for what is seen through (acrylic, a block of glass, a sub's sphere): drawn at `alpha` looked
 * through square on, and mirroring the sky, and so hiding what is behind it, the more it is looked along.
 */
export const glassFragment = (alpha: number) => {
	const end = "gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1.);";
	if (!FRAGMENT.includes(end)) throw new Error("shapes.ts: glassFragment found no last line to change");
	return FRAGMENT.replace(end, `float glass = glassy(N, sunk);\n\tgl_FragColor = vec4(grade(haze(mix(col, mirrored(N, sunk), glass), cameraPosition, vWorld)), mix(${alpha.toFixed(2)}, .9, glass));`);
};

/**
 * The shared shader for the ground (the land's faces, the seabed), with sand drawn finer than its faces near the eye:
 * ribbed by wind above the water and by the swell under it, a glitter of grains in the sun, a band of wet sand at the
 * waterline that the swash runs up and down and that mirrors the sky, and under shallow water a net of the sun's bright
 * lines. Sand is told by its paint (warm, pale, not red) and by lying near flat; all of it fades out within some 50 units.
 */
export const GROUND_FRAGMENT = (() => {
	const mark = "\tvec3 col = paint * (uSunCol * sun * .66 + ambient * .7);";
	const pane = "\t// A window pane is glass.";
	const end = "\tgl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1.);";
	if (!FRAGMENT.includes(mark) || !FRAGMENT.includes(pane)) throw new Error("shapes.ts: GROUND_FRAGMENT found no place to go");
	const before = `
	vec3 gPaint = min(vTint, 1.);
	float gFar = length(cameraPosition - vWorld);
	float sandy = smoothstep(.03, .09, gPaint.r - gPaint.b) * step(gPaint.r * .78, gPaint.g) * smoothstep(.36, .5, gPaint.r) * smoothstep(.5, .8, N.y) * (1. - lamp) * (1. - pane);
	float gNear = sandy * (1. - smoothstep(20., 50., gFar));
	float wetBand = 0.;
	if (gNear > 0.) {
		vec2 gp = vWorld.xz;
		// Ripples a hand or two apart, bent by a slow noise and let go as they get finer than the screen can draw.
		float ph = dot(gp, vec2(.8, .6)) * 4.2 + vnoise(gp * .35) * 4.;
		float foot = 1. - smoothstep(.5, 1.4, length(fwidth(gp)) * 4.2);
		float tilt = (cos(ph) + .35 * cos(2. * ph)) * .16 * gNear * foot;
		N = normalize(N + vec3(.8, 0., .6) * tilt);
		sun = max(dot(N, uSunDir), 0.) * lit;
		// Wet sand: from the still water up to where the swash reaches, which comes and goes with the swell.
		float above = -sunk;
		float reach = .1 + .1 * uCalm + .07 * sin(uTime * .9 + dot(gp, vec2(.21, .17)));
		wetBand = gNear * step(0., above) * (1. - smoothstep(reach - .05, reach + .08, above));
		paint *= 1. - .32 * wetBand;
	}`;
	const after = `
	if (gNear > 0.) {
		vec3 gEye = normalize(cameraPosition - vWorld);
		float day = lit * (1. - uNight) * (1. - .8 * uOvercast) * max(uSunDir.y, 0.);
		// The wet band mirrors the sky, and the sun in it.
		vec3 gR = reflect(-gEye, N);
		float gFres = .04 + .5 * pow(1. - max(dot(N, gEye), 0.), 4.);
		col = mix(col, sky(vec3(gR.x, abs(gR.y), gR.z)), gFres * wetBand);
		col += uSunCol * pow(max(dot(gR, uSunDir), 0.), 120.) * 1.5 * wetBand * day;
		// Grains catching the sun: a few in a hundred, each at its own tilt, so they wink as the eye moves.
		vec2 grain = floor(vWorld.xz * 34.);
		float g1 = hash21(grain);
		vec3 gN = normalize(N + (vec3(g1, 0., hash21(grain + 5.3)) - vec3(.5, 0., .5)) * 1.6);
		float glint = step(.9, g1) * pow(max(dot(reflect(-gEye, gN), uSunDir), 0.), 40.);
		col += uSunCol * glint * .9 * (1. - smoothstep(4., 14., gFar)) * step(sunk, 0.) * (1. - wetBand) * sandy * day;
#ifdef CINE
		// Under shallow water, the net of the sun's lines through the moving surface (on top of the broad bars).
		if (sunk > 0. && sunk < 4.) {
			vec2 cq = vWorld.xz * 1.35;
			float web = 1. - abs(2. * vnoise(cq + uTime * vec2(.21, .13)) - 1.);
			web = pow(web * (1. - abs(2. * vnoise(cq * 1.6 - uTime * vec2(.16, .23) + 4.1) - 1.)), 3.);
			col += col * web * 1.6 * exp(-sunk * .5) * max(N.y, 0.) * day;
		}
#endif
	}
`;
	// To an eye under the water, the ground within a few strides keeps some of its own colour and its light and dark:
	// the water takes the red out with depth and veils what is further, and the layers of a dug hole (sand, clay,
	// stone, ore-bearing rock, bedrock), which differ in just that, were left one blue once the hole had filled. Laid
	// back over what the water leaves, as bright on the whole, the nearer the more; on the walls only (the open bottom
	// is as it was).
	const seen = `
	vec3 gSeen = haze(col, cameraPosition, vWorld);
	if (sunk > 0. && uUnder > .5) {
		float gClose = .45 * (1. - smoothstep(.4, 2.5, gFar)) * (1. - smoothstep(.55, .85, N.y)) * (1. - lamp) * (1. - pane);
		float gOwn = max(dot(gPaint, vec3(.2126, .7152, .0722)), .02);
		vec3 gTrue = gPaint / gOwn * dot(gSeen, vec3(.2126, .7152, .0722)) * mix(1., clamp(gOwn / .25, .5, 1.6), .5);
		gSeen = mix(gSeen, gTrue, gClose);
	}
	gl_FragColor = vec4(grade(gSeen), 1.);`;
	if (!FRAGMENT.includes(end)) throw new Error("shapes.ts: GROUND_FRAGMENT found no last line to change");
	return FRAGMENT.replace(mark, `${before}\n${mark}`).replace(pane, `${after}${pane}`).replace(end, seen);
})();

/** A number for a shader, or an expression of its own (such as `DECK_CHOP`). */
const glsl = (value: number | string, digits: number) => (typeof value === "number" ? value.toFixed(digits) : value);
/** How much of the chop a moored deck rides, and how far it leans with the swell, as the old hex decks did (swell.ts `deckLeanOf`): what is on a deck or hung under it rides so. */
export const DECK_CHOP = "rough()";
export const DECK_LEAN = "(.15 + .85 * rough())";

/** Rides the swell under its own middle. `CHOP` and `LEAN` set how lively: a loose boat, or something on a moored deck. */
export const vertex = (chop: number | string, lean: number | string) => `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	vec4 w = modelMatrix * vec4(position, 1.);
	vec3 mid = modelMatrix[3].xyz;
	vec3 s = swell(mid.xz, ${glsl(chop, 1)});
	vec2 slope = s.yz * ${glsl(lean, 2)};
	w.y += s.x + dot(slope, w.xz - mid.xz);
	vWorld = w.xyz;
	vNormal = normalize(mat3(modelMatrix) * normal + vec3(-slope.x, 0., -slope.y));
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/**
 * The same ride as `vertex`, for one mesh of many floating things merged together: each part rides the swell under its
 * own middle, not the mesh's. `aRide` (set by `riding`) is that middle in the mesh's own frame, and in w how much of
 * the swell the part takes: 1 afloat, 0 made fast to something that stands still, between for a line from one to the other.
 */
export const vertexRiding = (chop: number | string, lean: number | string) => `
attribute vec3 aTint;
attribute vec4 aRide;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	vec4 w = modelMatrix * vec4(position, 1.);
	vec3 mid = (modelMatrix * vec4(aRide.xyz, 1.)).xyz;
	vec3 s = swell(mid.xz, ${glsl(chop, 1)}) * aRide.w;
	vec2 slope = s.yz * ${glsl(lean, 2)};
	w.y += s.x + dot(slope, w.xz - mid.xz);
	vWorld = w.xyz;
	vNormal = normalize(mat3(modelMatrix) * normal + vec3(-slope.x, 0., -slope.y));
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/**
 * Marks a part for `vertexRiding`: it floats at `at` (in the frame it will be merged in), taking `share` of the swell;
 * with `along`, the share runs from `share` at `along.from` to `along.end` at `along.to` (a line made fast at one end).
 */
export const riding = (geometry: THREE.BufferGeometry, at: Xyz, share = 1, along?: { from: Xyz; to: Xyz; end: number }) => {
	const position = geometry.getAttribute("position");
	const ride = new Float32Array(position.count * 4);
	const [fx, fy, fz] = along?.from ?? [0, 0, 0];
	const [dx, dy, dz] = along ? [along.to[0] - fx, along.to[1] - fy, along.to[2] - fz] : [0, 0, 0];
	const length2 = dx * dx + dy * dy + dz * dz || 1;
	for (let i = 0; i < position.count; i++) {
		const t = along ? Math.min(1, Math.max(0, ((position.getX(i) - fx) * dx + (position.getY(i) - fy) * dy + (position.getZ(i) - fz) * dz) / length2)) : 0;
		ride.set([at[0], at[1], at[2], along ? share + (along.end - share) * t : share], i * 4);
	}
	geometry.setAttribute("aRide", new THREE.BufferAttribute(ride, 4));
	return geometry;
};

/**
 * A riding vertex shader made to keep what it draws under the water: anything that would stand higher than `margin`
 * under the surface just there is held down to it. For what is built to lie just under the surface (a dome's crown),
 * which a trough deeper than it was built for would otherwise leave in the air.
 */
export const keptUnder = (shader: string, margin: number) => {
	const kept = shader.replace("\tvWorld = w.xyz;", `\tw.y = min(w.y, swell(w.xz, 1.).x - ${margin.toFixed(2)});\n\tvWorld = w.xyz;`);
	if (kept === shader) throw new Error("shapes.ts: keptUnder found no vWorld line to keep under");
	return kept;
};

export const painted = (geometry: THREE.BufferGeometry, [r, g, b]: Rgb) => {
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	const count = flat.getAttribute("position").count;
	const tint = new Float32Array(count * 3);
	for (let i = 0; i < count; i++) tint.set([r, g, b], i * 3);
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	flat.deleteAttribute("uv");
	return flat;
};

/** Centred on x, z; `y` is its middle. */
export const box = (w: number, h: number, d: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const post = (r: number, h: number, x: number, y: number, z = 0, sides = 10) =>
	new THREE.CylinderGeometry(r, r, h, sides).translate(x, y, z);
/** A cylinder that narrows: `sides` 4 makes a pylon. */
export const taper = (top: number, bottom: number, h: number, x: number, y: number, z = 0, sides = 10) =>
	new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y, z);
export const cone = (r: number, h: number, x: number, y: number, z = 0, sides = 10) => new THREE.ConeGeometry(r, h, sides).translate(x, y, z);
export const ball = (r: number, x: number, y: number, z = 0) => new THREE.SphereGeometry(r, 10, 8).translate(x, y, z);
/** A pitched roof: `w` across the gable, ridge running along z for `d`, sitting on height `y`. */
export const gable = (w: number, h: number, d: number, x: number, y: number, z = 0) => {
	const shape = new THREE.Shape();
	shape.moveTo(-w / 2, 0);
	shape.lineTo(w / 2, 0);
	shape.lineTo(0, h);
	shape.closePath();
	return new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }).translate(x, y, z - d / 2);
};

export const WINDOW: Rgb = [0.12, 0.2, 1.5];
export const LAMP: Rgb = [1.6, 1.3, 0.6];

/** For land: stays where it is put. */
export const STILL = `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	vec4 w = modelMatrix * vec4(position, 1.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(modelMatrix) * normal);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** `STILL` for many copies drawn at once, each where its own matrix puts it. */
export const STILL_MANY = `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(position, 1.);
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

export type Xyz = readonly [number, number, number];
/** A low-poly sphere for small things, stretched if asked: a fraction of `ball`'s triangles. */
export const blob = (r: number, x: number, y: number, z = 0, stretch: Xyz = [1, 1, 1], around = 6, up = 4) =>
	new THREE.SphereGeometry(r, around, up).scale(...stretch).translate(x, y, z);
/** A bar `t` by `d` thick from one point to another: a strut, a rail, a rope. */
export const beam = (a: Xyz, b: Xyz, t = 0.012, d = t) => {
	const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
	const along = to.clone().sub(from);
	const g = new THREE.BoxGeometry(t, along.length(), d);
	g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
	const mid = from.add(to).multiplyScalar(0.5);
	return g.translate(mid.x, mid.y, mid.z);
};
/** A four-sided pyramid roof over `w` by `d`, sitting on height `y`. */
export const hip = (w: number, h: number, d: number, x: number, y: number, z = 0) =>
	new THREE.ConeGeometry(Math.SQRT1_2, h, 4).rotateY(Math.PI / 4).scale(w, 1, d).translate(x, y + h / 2, z);
/** The top half of a sphere, sitting on height `y`. */
export const dome = (r: number, x: number, y: number, z = 0, around = 10) =>
	new THREE.SphereGeometry(r, around, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y, z);
/** A ring standing in the x-y plane, facing along z: a lifebuoy, a tyre, a hoop. */
export const ring = (r: number, tube: number, x: number, y: number, z = 0, around = 8) => new THREE.TorusGeometry(r, tube, 4, around).translate(x, y, z);
/** A wheel or drum lying on its side, its axle along z. */
export const wheel = (r: number, w: number, x: number, y: number, z = 0, sides = 8) => new THREE.CylinderGeometry(r, r, w, sides).rotateX(Math.PI / 2).translate(x, y, z);
/** A darker or lighter shade of a paint. */
export const shade = ([r, g, b]: Rgb, k = 0.78): Rgb => [Math.min(r * k, 1), Math.min(g * k, 1), Math.min(b * k, 1)];

/** A flat patch lying face up at height `y`, its corners given in order round it as [x, z]: two triangles for four corners. */
export const patch = (corners: readonly (readonly [number, number])[], y: number) => {
	const at: number[] = [];
	const first = corners[0] as readonly [number, number];
	for (let n = 1; n < corners.length - 1; n++) {
		for (const [x, z] of [first, corners[n] as readonly [number, number], corners[n + 1] as readonly [number, number]]) at.push(x, y, z);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
	return g;
};

/** The same ride as `vertex`, for many copies drawn at once: each copy rides the swell under its own middle. */
export const vertexMany = (chop: number | string, lean: number | string) => `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(position, 1.);
	vec3 mid = m[3].xyz;
	vec3 s = swell(mid.xz, ${glsl(chop, 1)});
	vec2 slope = s.yz * ${glsl(lean, 2)};
	w.y += s.x + dot(slope, w.xz - mid.xz);
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal + vec3(-slope.x, 0., -slope.y));
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** The depths between which what is draped over the swell stops riding it: all of it above the second, none below the first. */
const DRAPED = [-4, -1] as const;
/** How much of the swell's lift a point of a draped build takes at height `y` over the still sea: 1 near the top, 0 down deep. */
export const drapedShare = (y: number) => smooth(DRAPED[0], DRAPED[1], y);
/**
 * Many copies laid over the swell like a sheet: every point of them lifted by the sea just under it (riding `chop` of
 * the chop), so a build that runs out over the water goes with the water everywhere along it, and nothing of it parts
 * from the next piece.
 */
export const vertexDraped = (chop: number | string) => `
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(position, 1.);
	// Less of the swell the deeper it is, and none on the seabed (\`drapedShare\`): what stands down there stands still.
	vec3 s = swell(w.xz, ${glsl(chop, 1)}) * smoothstep(${DRAPED[0].toFixed(1)}, ${DRAPED[1].toFixed(1)}, w.y);
	w.y += s.x;
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal + vec3(-s.y, 0., -s.z));
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

/**
 * Stands still, many at once; what grows bends to the swell, more the higher up it: by `uSway`, a uniform of the
 * material's own (see `swaying`), so that everything rooted shares one program whatever its sway and none is compiled
 * for each kind of weed. `under` keeps it under the surface, however deep the trough over it: tall kelp lies along the top.
 */
export const rooted = (drift = false, under = false) => `
attribute vec3 aTint;
uniform float uSway;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vTint;

void main() {
	mat4 m = modelMatrix * instanceMatrix;
	vec4 w = m * vec4(position, 1.);
	vec3 foot = m[3].xyz;
	float up = position.y * position.y * uSway * length(m[1].xyz);
	w.x += up * sin(uTime * 1.1 + foot.x * .7 + foot.z * .4 + position.y * 2.);
	w.z += up * cos(uTime * .9 + foot.z * .6 + position.y * 1.6) * .7;
	${drift ? "w.xyz += vec3(sin(uTime * .31 + foot.z * 3.), sin(uTime * .23 + foot.x * 2.) * .5, cos(uTime * .27 + foot.x * 3.)) * .12;\n\t// What drifts in the water stays in it: under the surface where a trough has let it down, not left in the air.\n\tw.y = min(w.y, swell(w.xz, 1.).x - .06);" : ""}
	${under ? "w.y = min(w.y, swell(w.xz, 1.).x - .08);" : ""}
	vWorld = w.xyz;
	vNormal = normalize(mat3(m) * normal);
	vTint = aTint;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;


/** The uniform a `rooted` material is given: how far what it draws sways. */
export const swaying = (sway: number) => ({ uSway: { value: sway } });

// ---------------------------------------------------------------------------------------------------------------
// Sculpting: the same helpers the props are made with, for anything modelled about its own joints.
// ---------------------------------------------------------------------------------------------------------------

export type Paint = Rgb | ((x: number, y: number, z: number) => Rgb);
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const smooth = (lo: number, hi: number, v: number) => {
	const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
	return t * t * (3 - 2 * t);
};
/** Paint that can change over a part: a dark back and pale belly, a sleeve ending in a cuff. */
export const tinted = (geometry: THREE.BufferGeometry, paint: Paint) => {
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	const at = flat.getAttribute("position");
	const tint = new Float32Array(at.count * 3);
	for (let i = 0; i < at.count; i++) tint.set(typeof paint === "function" ? paint(at.getX(i), at.getY(i), at.getZ(i)) : paint, i * 3);
	flat.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
	flat.deleteAttribute("uv");
	return flat;
};
/** Flat faces from corner points: each face a triangle or a fan, wound so it looks away from `inside`. */
export const faces = (points: readonly Xyz[], list: readonly (readonly number[])[], inside: Xyz = [0, -1e3, 0]) => {
	const at: number[] = [];
	const v = () => new THREE.Vector3();
	const [a, b, c, n, mid, from] = [v(), v(), v(), v(), v(), v().set(...inside)];
	for (const face of list) {
		for (let k = 1; k < face.length - 1; k++) {
			a.set(...(points[face[0] as number] as Xyz));
			b.set(...(points[face[k] as number] as Xyz));
			c.set(...(points[face[k + 1] as number] as Xyz));
			n.subVectors(b, a).cross(mid.subVectors(c, a));
			mid.copy(a).add(b).add(c).divideScalar(3).sub(from);
			const order = n.dot(mid) < 0 ? [a, c, b] : [a, b, c];
			for (const corner of order) at.push(corner.x, corner.y, corner.z);
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	g.computeVertexNormals();
	return g;
};
/** A body turned about the y axis from [radius, y] stations, then pressed to a width (x) and depth (z). */
export const spun = (stations: readonly (readonly [number, number])[], around = 8, width = 1, depth = 1) => {
	const g = new THREE.LatheGeometry(
		stations.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-5), y)),
		around,
	).toNonIndexed();
	g.scale(width, 1, depth);
	g.computeVertexNormals();
	return g;
};
/** A body turned about the x axis from [x, radius] stations, then pressed to a height and width. */
export const turned = (stations: readonly (readonly [number, number])[], height = 1, width = 1, around = 8) => {
	const g = new THREE.LatheGeometry(
		stations.map(([x, r]) => new THREE.Vector2(Math.max(r, 1e-5), x)),
		around,
	).toNonIndexed();
	g.rotateZ(-Math.PI / 2);
	g.scale(1, height, width);
	g.computeVertexNormals();
	return g;
};
/** An outline in the x-y plane given thickness along z, centred on z. */
export const cut = (outline: readonly (readonly [number, number])[], thick: number) =>
	new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
/** An outline seen from above ([x, z] corners) given height from `bottom`. */
export const raised = (outline: readonly (readonly [number, number])[], bottom: number, height: number) =>
	new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: height, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, bottom, 0);
/** A round bar from one point to another, narrowing if asked: a limb, a pipe, a handle. */
export const tube = (a: Xyz, b: Xyz, r: number, r2 = r, sides = 6) => {
	const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
	const along = to.clone().sub(from);
	const g = new THREE.CylinderGeometry(r2, r, along.length(), sides);
	g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
	const mid = from.add(to).multiplyScalar(0.5);
	return g.translate(mid.x, mid.y, mid.z);
};
/** Part of a cylinder's wall about the y axis, open at both ends: a shin plate, a hood, a trough. `from` 0 faces +z. */
export const arc = (r: number, h: number, from: number, sweep: number, x = 0, y = 0, z = 0, sides = 5, r2 = r) =>
	new THREE.CylinderGeometry(r2, r, h, sides, 1, true, from, sweep).translate(x, y, z);
