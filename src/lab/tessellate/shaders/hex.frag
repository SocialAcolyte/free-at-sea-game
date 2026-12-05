varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUv;
varying vec2 vLocal;
varying float vPart;
varying float vKind;
varying float vLock;
varying float vHeight;
varying vec4 vRand;
varying float vGrow;
varying float vStyle;

const vec3 CONCRETE = vec3(.74, .75, .73);
const vec3 LAMP = vec3(1., .66, .34);

/* 1 at the edge of a pointy-top hexagon of circumradius 1. */
float hexDist(vec2 p) {
	p = abs(p);
	return max(p.x, p.x * .5 + p.y * .8660254) / .8660254;
}

void main() {
	vec3 N = normalize(vNormal);
	vec3 V = normalize(cameraPosition - vWorld);
	float hd = hexDist(vLocal);
	float px = fwidth(hd);
	float building = step(3.5, vKind);
	float top = 1. - step(.5, vPart);
	float wall = step(1.5, vPart);

	vec3 albedo = CONCRETE * (.93 + .1 * vRand.w);
	float gloss = 0.;
	vec3 glow = vec3(0.);
	float ao = 1.;

	if (building > .5 && vStyle > .5) {
		// Game: finishes for what the player builds.
		if (vStyle < 1.5) {
			// Steel: towers, masts, cranes.
			albedo = vec3(.3, .33, .37) * (.9 + .2 * vRand.w);
			if (wall > .5) {
				albedo *= mix(.7, 1., step(.5, fract(vUv.y * max(2., floor(vHeight / .14)))));
				ao = mix(.75, 1., smoothstep(0., .4, vUv.y));
			}
			gloss = .25;
		} else if (vStyle < 2.5) {
			// Foliage.
			float leafy = vnoise(vWorld.xz * 7. + vWorld.y * 5.);
			albedo = mix(vec3(.13, .3, .12), vec3(.4, .54, .2), leafy) * (wall > .5 ? .82 : 1.1);
		} else if (vStyle < 3.5) {
			// Beacon: red and white, lit after dark.
			float band = step(.5, fract(vUv.y * 3.));
			albedo = wall > .5 ? mix(vec3(.85, .12, .1), vec3(.92), band) : vec3(.9, .15, .1);
			glow = vec3(1., .2, .12) * uNight * (top > .5 ? 3. : .5 * (1. - band)) * (.6 + .4 * sin(uTime * 2.5 + vRand.x * 6.));
		} else if (vStyle < 4.5) {
			// Shipping containers.
			vec3 paint = vRand.x < .33 ? vec3(.85, .4, .12) : vRand.x < .66 ? vec3(.12, .45, .5) : vec3(.75, .16, .14);
			albedo = paint * (wall > .5 ? .8 + .2 * step(.5, fract(vUv.x * 5.)) : 1.05);
		} else if (vStyle < 5.5) {
			// Landing puck.
			albedo = vec3(.2, .22, .25);
			if (top > .5) albedo = mix(albedo, vec3(.95, .78, .15), smoothstep(.07, .04, abs(hd - .7)));
		} else if (vStyle < 6.5) {
			// Drone.
			albedo = vec3(.12, .13, .15);
			glow = vec3(.2, 1., .4) * (top > .5 ? .25 + .75 * uNight : 0.);
		} else {
			// An open berth, marked on the water.
			float edge = smoothstep(.62, .9, hd);
			// Open berths are cyan; ones already on order are amber.
			vec3 berth = vStyle > 7.5 ? vec3(1., .62, .15) : vec3(.3, .75, .85);
			albedo = berth;
			glow = berth * (.25 + .75 * edge) * (vStyle > 7.5 ? .7 : .65 + .35 * sin(uTime * 3.4));
		}
	} else if (building > .5) {
		albedo = mix(vec3(.86, .85, .82), vec3(.8, .82, .84), vRand.z);
		if (wall > .5) {
			float rows = max(1., floor(vHeight / .26));
			vec2 g = vec2(vUv.x * 3., vUv.y * rows);
			vec2 cell = floor(g);
			vec2 f = fract(g);
			float pane = smoothstep(.2, .26, f.x) * smoothstep(.8, .74, f.x) * smoothstep(.28, .36, f.y) * smoothstep(.8, .72, f.y);
			float lit = step(.45, hash21(cell + vRand.xy * 91.));
			albedo = mix(albedo, vec3(.1, .15, .2), pane);
			gloss = pane * .6;
			glow = LAMP * pane * lit * uNight * 1.6;
			ao = mix(.72, 1., smoothstep(0., .5, vUv.y));
		} else if (top > .5) {
			// Pale roof with a parapet line; some keep a lit skylight.
			albedo = vec3(.9, .9, .88) * mix(.82, 1., smoothstep(.98, .8, hd));
			float skylight = smoothstep(.34, .3, hd) * step(.5, vRand.y);
			albedo = mix(albedo, vec3(.2, .26, .32), skylight);
			glow = LAMP * skylight * uNight * 1.5;
		}
	} else if (top > .5) {
		// Deck: a scored border, then whatever the cell carries.
		float inner = smoothstep(.78, .78 - px * 1.5, hd);
		float score = smoothstep(px * 1.5, 0., abs(hd - .8));
		albedo *= 1. - .16 * score;
		albedo *= .96 + .06 * vnoise(vWorld.xz * 2.3);

		if (vKind > .5 && vKind < 1.5) {
			vec2 g = vLocal * 3.2;
			vec2 f = abs(fract(g) - .5);
			float line = smoothstep(.5 - fwidth(g.x) * 1.5, .5, max(f.x, f.y));
			vec3 panel = mix(vec3(.05, .09, .2), vec3(.3, .36, .46), line);
			albedo = mix(albedo, panel, inner);
			gloss = inner * (1. - line);
		} else if (vKind > 1.5 && vKind < 2.5) {
			float n = vnoise(vWorld.xz * 3.1) * .6 + vnoise(vWorld.xz * 9.) * .4;
			vec3 green = mix(vec3(.17, .29, .14), vec3(.36, .44, .2), n);
			float bed = smoothstep(.72, .72 - px * 1.5, hd);
			if (vGrow < -.5) {
				albedo = mix(albedo, green, bed);
			} else {
				// Game: the farm's raised beds, four along x, two each side of a middle aisle: the soil in them, and the
				// crop in two staggered rows to a bed. Sprouts swell into leaves with vGrow; at 1 they carry fruit. The
				// beds' frames are the farm's model (FARM_BEDS in game/models.ts): these numbers must agree with them.
				vec2 q = vLocal * .955;
				float near = abs(q.y) < .2 ? .115 : .285;
				float zc = sign(q.y) * near;
				float qa = length(fwidth(q)) * .75;
				float bed = smoothstep(qa, -qa, max(abs(q.x) - .46, abs(q.y - zc) - .05));
				float grow = clamp(vGrow, 0., 1.);
				float ripe = step(1., vGrow);
				vec3 soil = mix(vec3(.16, .11, .07), vec3(.28, .2, .12), n);
				vec2 g = vec2(q.x / .05, (q.y - zc + .05) / .05);
				g.x += .5 * mod(floor(g.y), 2.);
				vec2 id = floor(g) + vec2(0., zc * 40.);
				vec2 f = fract(g) - .5;
				float h = hash21(id + floor(vRand.xy * 97.));
				f += (vec2(h, fract(h * 7.3)) - .5) * .12;
				float aa = length(fwidth(g)) * 1.2;
				float size = (.1 + .34 * grow) * (.8 + .4 * h);
				float leaf = smoothstep(size + aa, size - aa, length(f));
				vec3 leafCol = mix(vec3(.18, .4, .13), vec3(.46, .64, .2), h);
				vec3 crop = vRand.z < .34 ? vec3(.88, .15, .1) : vRand.z < .67 ? vec3(.96, .5, .07) : vec3(.97, .8, .18);
				crop *= 1. + .2 * sin(uTime * 3.2 + h * 6.);
				float fruit = ripe * smoothstep(size * .55 + aa, size * .55 - aa, length(f - vec2(.05, -.04)));
				vec3 plot = mix(mix(soil, leafCol, leaf), crop, fruit);
				vec3 mean = mix(soil, mix(leafCol, crop, ripe * .4), min(3.1 * size * size, 1.));
				plot = mix(plot, mean, smoothstep(.3, .7, aa));
				albedo = mix(albedo, plot, bed);
			}
		} else if (vKind > 2.5) {
			float r = length(vLocal);
			float pr = fwidth(r);
			float ring = smoothstep(pr * 1.5, 0., abs(r - .26)) + smoothstep(pr * 1.5, 0., abs(r - .2));
			albedo *= 1. - .3 * min(ring, 1.);
			albedo = mix(albedo, albedo * .88, smoothstep(.2, .2 - pr, r));
		}

		// Game: decks the player has fitted out.
		if (vStyle > .5 && vStyle < 1.5) {
			// Fish pen: a pool with fish going round.
			float pool = smoothstep(.7, .7 - px * 1.5, hd);
			float pr2 = length(vLocal);
			vec3 w = mix(vec3(.03, .2, .3), vec3(.07, .4, .5), .5 + .5 * sin(pr2 * 26. - uTime * 1.6));
			for (int k = 0; k < 3; k++) {
				float fk = float(k);
				float fa = uTime * (.55 + .17 * fk) * (mod(fk, 2.) < .5 ? 1. : -1.) + fk * 2.1 + vRand.x * 6.;
				vec2 fp = (.2 + .14 * fk) * vec2(cos(fa), sin(fa));
				w = mix(w, vec3(1., .5, .12), smoothstep(.075, .045, length(vLocal - fp)));
			}
			albedo = mix(albedo, w, pool);
			gloss = pool * .8;
		} else if (vStyle > 1.5 && vStyle < 2.5) {
			// Mine head: broken rock with ore in it.
			float pit = smoothstep(.74, .74 - px * 1.5, hd);
			vec3 ore = mix(vec3(.16, .15, .15), vec3(.34, .31, .27), vnoise(vWorld.xz * 11.));
			ore = mix(ore, vec3(.95, .7, .2), step(.93, hash21(floor(vLocal * 14.) + floor(vRand.xy * 31.))));
			albedo = mix(albedo, ore, pit);
		} else if (vStyle > 2.5 && vStyle < 3.5) {
			// Port: a hazard-striped quay edge.
			float quay = smoothstep(.8, .78, hd) * smoothstep(.62, .64, hd);
			float qa = atan(vLocal.y, vLocal.x);
			albedo = mix(albedo, mix(vec3(.12), vec3(.95, .78, .15), step(.5, fract(qa * 3.8197))), quay);
		} else if (vStyle > 3.5 && vStyle < 4.5) {
			// Drone pad.
			float dr = length(vLocal);
			vec3 pad = vec3(.2, .22, .25);
			pad = mix(pad, vec3(.95, .78, .15), smoothstep(.035, .015, abs(dr - .52)));
			float hbar = max(step(abs(abs(vLocal.x) - .14), .035) * step(abs(vLocal.y), .22), step(abs(vLocal.y), .035) * step(abs(vLocal.x), .14));
			pad = mix(pad, vec3(.95), hbar);
			albedo = mix(albedo, pad, smoothstep(.64, .62, dr));
		}

		// Mooring lamps on some locked decks.
		float lamp = step(.72, vRand.x) * vLock * uNight;
		vec2 at = vLocal - .6 * vec2(cos(vRand.y * 6.2831), sin(vRand.y * 6.2831));
		float d = length(at);
		glow = LAMP * lamp * (smoothstep(.11, .05, d) * 4. + .7 * exp(-d * d * 6.));

		ao = mix(.86, 1., smoothstep(1., .82, hd));
	} else if (wall > .5) {
		// Hull: stained toward the waterline.
		float wet = smoothstep(.88, .62, vUv.y);
		albedo = mix(albedo * .82, vec3(.1, .14, .15), wet * .85);
		ao = mix(.55, 1., smoothstep(.3, 1., vUv.y));
	} else {
		albedo *= 1.04;
	}

	// Game: a deck the rain has wetted is darker, and mirrors the sky when it is looked along.
	if (uWet > 0. && N.y > .5 && building < .5) {
		albedo *= 1. - .2 * uWet;
		gloss = max(gloss, .5 * uWet);
	}

	float lit = sunlit(vWorld, N);
	float sun = max(dot(N, uSunDir), 0.) * lit;
	// Game: under cloud less comes down than the sky's own colour says: a deck is not left brighter than the lid over it.
	vec3 ambient = mix(uDeep * 1.5 + uHorizon * .12, mix(uHorizon, uZenith, .55), N.y * .5 + .5) * (1. - .35 * uOvercast);
	vec3 col = albedo * (uSunCol * sun * .66 + ambient * .7) * ao;
	// Game: night is dark, so that lamps and flames are what light a deck.
	col *= 1. - .45 * uNight;

	vec3 R = reflect(-V, N);
	float fres = .04 + .5 * pow(1. - max(dot(N, V), 0.), 4.);
	col += gloss * (sky(vec3(R.x, abs(R.y), R.z)) * fres + uSunCol * pow(max(dot(R, uSunDir), 0.), 180.) * .9 * lit);
	col += glow;
	// Game: a flame or a lamp near by.
	col += lamplit(albedo, vWorld, N) * ao;

	gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), 1.);
}
