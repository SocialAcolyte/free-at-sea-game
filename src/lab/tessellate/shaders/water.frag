uniform float uSeaAlpha;
// Game: rings spreading from splashes (x, z, start time, strength) and the wakes of boats under way (x, z, heading, speed).
uniform vec4 uRipples[12];
uniform vec4 uWakes[8];
// Game: how far each boat has come on its present course: its wake reaches no further astern than that.
uniform float uWakeTrail[8];
varying vec3 vWorld;

void main() {
	vec2 p = vWorld.xz;
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 V = toEye / dist;

	vec3 w = swell(p, 1.);
	// Wind ripple, fading with distance so it never aliases.
	float fine = 1. / (1. + dist * .03);
	vec2 q = p * 1.7 + uTime * vec2(.22, .13);
	vec2 q2 = p * 4.3 - uTime * vec2(.17, .31);
	vec2 rip = vec2(
		vnoise(q + vec2(.37, 0.)) - vnoise(q - vec2(.37, 0.)) + .5 * (vnoise(q2 + vec2(.3, 0.)) - vnoise(q2 - vec2(.3, 0.))),
		vnoise(q + vec2(0., .37)) - vnoise(q - vec2(0., .37)) + .5 * (vnoise(q2 + vec2(0., .3)) - vnoise(q2 - vec2(0., .3)))
	) * .32 * fine * (.4 + .6 * uCalm);

	// Game: what moves on the water marks it. Wakes and rings mostly tilt the surface, so they show as light and shadow.
	// Foam is laid as cover and then broken by one lacy pattern: thick cover is white with holes, thin cover threads and flecks.
	float cover = 0.;
	float churn = 0.;
	vec2 push = vec2(0.);
	float warp = vnoise(p * 2.3 + uTime * vec2(.11, -.07));
	vec2 lp = p + (warp - .5) * .55;
	float lace = 1. - abs(2. * vnoise(lp * 5.5 + uTime * vec2(.05, .08)) - 1.);
	lace = lace * .62 + (1. - abs(2. * vnoise(lp * 12.7 - uTime * vec2(.09, .04)) - 1.)) * .38;
	// Far off the pattern is finer than a pixel: there it settles to an even grey, so it never sparkles.
	lace = mix(lace, .62, clamp(dist * .012 - .12, 0., 1.));
	for (int i = 0; i < 12; i++) {
		vec4 r = uRipples[i];
		float age = uTime - r.z;
		if (r.w <= 0. || age < 0. || age > 7.) continue;
		vec2 d = p - r.xy;
		float len = length(d) + 1e-4;
		// The rings of something a person's size going in: they reach a boat's length or two, not a street's.
		float radius = age * .95;
		if (len > radius + 1.5) continue;
		float fade = r.w * exp(-age * .5) / (1. + radius * .8);
		// A packet of a few waves riding out, and a train of smaller ones following inside it.
		float x = len - radius;
		float y = len - radius * .55;
		float packet = exp(-x * x / (.14 + age * .07));
		float train = .4 * exp(-y * y / (.09 + age * .03));
		push += d / len * (packet * cos(x * 7.5) + train * cos(y * 12.)) * fade * 1.5;
		// Where it went in: a patch of foam that spreads, thins and is gone in a second or two.
		float spot = (1. - smoothstep(0., .22 + age * .3, len)) * exp(-age * 1.5) * min(r.w, 1.6);
		cover += spot * 1.15 + packet * exp(-age * 2.4) * r.w * .35;
		churn += spot * .7;
	}
	for (int i = 0; i < 8; i++) {
		vec4 k = uWakes[i];
		if (k.w < .08) continue;
		vec2 d = p - k.xy;
		vec2 f = vec2(cos(k.z), sin(k.z));
		float back = -dot(d, f);
		if (back < -1.1 || back > 17. || back > uWakeTrail[i] + .3) continue;
		float tail = 1. - smoothstep(uWakeTrail[i] - 1.2, uWakeTrail[i] + .3, back);
		vec2 across = vec2(-f.y, f.x);
		float side = dot(d, across);
		float aside = abs(side);
		// Astern of the stern, and astern of the bow.
		float aft = max(back - .45, 0.);
		float run = max(back + .35, 0.);
		if (aside > .75 + run * .42) continue;
		float way = min(k.w / 2.4, 1.);
		// The wash: a ragged ribbon of churned water straight astern, its foam thinning to lace and then to nothing,
		// the pale track of aerated water outlasting it. A faster boat leaves a longer one.
		float ragged = aside + (warp - .5) * (.16 + aft * .06);
		float width = .2 + aft * .05;
		float ribbon = (1. - smoothstep(width * .4, width, ragged)) * smoothstep(.3, .7, back);
		cover += ribbon * exp(-aft * (.8 - .45 * way)) * (.25 + .75 * way) * 1.25 * tail;
		churn += ribbon * exp(-aft * (.34 - .14 * way)) * way * tail;
		// The arms of the V, opening out astern: not a line but a herringbone of short waves slanting off the track,
		// ragged along its edges. Tilt, with foam only on the crests nearest the boat.
		float off = aside - (.14 + run * .35) + (warp - .5) * .12;
		float wide = .16 + run * .05;
		float arm = exp(-off * off / (wide * wide));
		float reach = (.35 + .65 * way) * exp(-run * .2) * smoothstep(0., .6, run);
		float comb = cos((aside * .82 - back * .57) * 9.5);
		push += (across * sign(side) * .82 + f * .57) * comb * arm * reach * .85 * tail;
		cover += arm * max(comb, 0.) * reach * way * exp(-run * .9) * .75 * tail;
		// The waves that follow between the arms, square to the boat's track.
		float within = 1. - smoothstep(.2, 1., aside / (.14 + run * .35));
		push -= f * cos(back * 5.2) * within * way * exp(-run * .28) * smoothstep(.4, 1.2, back) * .5 * tail;
		// The bow wave: a curl of white each side of the stem.
		float bx = (back + .42) / .26;
		float bz = (aside - .2) / .09;
		cover += exp(-bx * bx - bz * bz) * way;
	}
	// White horses when it blows: foam breaking on the leading face of the highest crests, in gusts that come and go,
	// pulled out into streaks downwind.
	// Game: a wind of the weather's own raises them on any sea.
	float caps = 0.;
	float blow = max(smoothstep(1.15, 1.9, uCalm), uWind * .8);
	if (blow > 0.) {
		vec2 wind = normalize(vec2(1., .35));
		float high = smoothstep(.15 - .2 * uWind, .8 - .2 * uWind, w.x / (.8 * uCalm + .02));
		float lead = smoothstep(.05, -.05, dot(w.yz, wind) / uCalm);
		float gust = smoothstep(.3, .55, vnoise(p * .23 + uTime * vec2(.21, .09)) * .6 + vnoise(p * .61 - uTime * vec2(.1, .16)) * .4 + .1 * sin(uTime * .37 + p.x * .11));
		// Each crest breaks in patches a boat's length across, which slide through and are gone.
		float patches = smoothstep(.52 - .22 * uWind, .8 - .22 * uWind, vnoise(p * 1.3 + uTime * vec2(.4, .13)));
		float breaking = min(high * (.3 + .7 * lead) * gust * blow * 2.4, 1.) * patches;
		float torn = vnoise(vec2(dot(p, wind) * 2. - uTime * .9, dot(p, vec2(-wind.y, wind.x)) * 6.5) + warp) * .5 + lace * .5;
		caps = smoothstep(1.02 - breaking * .52, 1.2 - breaking * .52, torn) / (1. + dist * .006);
	}
	cover = min(cover, 1.25);
	float foam = max(smoothstep(1.05 - cover * .75, 1.23 - cover * .75, lace) * smoothstep(0., .12, cover), caps) * (.8 + .2 * lace);

	// Game: rain. Each drop a ring that opens and is gone, near the eye; farther off they run together into a roughness.
	float pocked = 0.;
	if (uRain > .01 && dist < 16.) {
		float near = 1. - smoothstep(5., 16., dist);
		for (int i = 0; i < 2; i++) {
			vec2 g = p * (i == 0 ? 9. : 14.3) + float(i) * 17.3;
			vec2 id = floor(g);
			float h = hash21(id);
			if (h > .25 + .75 * uRain) continue;
			float age = fract(uTime * (1.1 + .6 * h) + h * 9.);
			vec2 d = fract(g) - .5 - (vec2(hash21(id + 3.1), hash21(id + 7.7)) - .5) * .5;
			float len = length(d) + 1e-4;
			float x = len - age * .42;
			float ring = exp(-x * x * 500.) * (1. - age) * (1. - age);
			push += d / len * ring * cos(x * 40.) * 1.1 * near;
			pocked += ring * near;
		}
	}
	rip *= 1. + 1.2 * uRain;

	// Game: the swell is three long trains, and three alone make a sea of clean parallel ridges. Under them run four
	// short ones, fanned either side of the wind: too small to move a boat (the mesh and the game know nothing of them),
	// they only tip the surface. Each is let go as it gets too fine for the screen to draw, so none of them shimmers.
	vec2 chop = vec2(0.);
	{
		vec2 px = abs(dFdx(p)) + abs(dFdy(p));
		float lively = (.5 + .5 * min(uCalm, 2.)) * (1. + uWind);
		vec2 d; float k;
		d = normalize(vec2(1., .9)); k = 6.2831853 / 7.3; chop += d * cos(k * dot(d, p) - 1.45 * uTime) * .034 * (1. - smoothstep(.5, 1.5, k * dot(abs(d), px)));
		d = normalize(vec2(1., -.25)); k = 6.2831853 / 4.9; chop += d * cos(k * dot(d, p) - 1.77 * uTime + 1.3) * .03 * (1. - smoothstep(.5, 1.5, k * dot(abs(d), px)));
		d = normalize(vec2(.55, 1.)); k = 6.2831853 / 3.1; chop += d * cos(k * dot(d, p) - 2.23 * uTime + 4.1) * .026 * (1. - smoothstep(.5, 1.5, k * dot(abs(d), px)));
		d = normalize(vec2(.3, -1.)); k = 6.2831853 / 9.7; chop += d * cos(k * dot(d, p) - 1.26 * uTime + 2.2) * .03 * (1. - smoothstep(.5, 1.5, k * dot(abs(d), px)));
		chop *= lively;
	}
	vec3 N = normalize(vec3(-w.y - rip.x - push.x - chop.x, 1., -w.z - rip.y - push.y - chop.y));
	// Game: from underneath. Straight up, and for about 48 degrees round it, the sky shows through the surface, broken by
	// the ripples; outside that window the surface is a mirror of the deep. Foam and wakes are pale overhead.
	if (uUnder > .5) {
		vec3 up = -V;
		vec3 Nu = normalize(vec3(-w.y - 2.5 * rip.x - push.x, 1., -w.z - 2.5 * rip.y - push.y));
		float c = clamp(dot(up, Nu), 0., 1.);
		float window = smoothstep(.6, .76, c);
		// The ray bent on its way out into the air, to find the sun by.
		vec2 bent = up.xz * 1.33;
		vec3 out_ = vec3(bent.x, sqrt(max(1. - dot(bent, bent), 0.)), bent.y);
		float sun = max(dot(normalize(out_ + vec3(Nu.x, 0., Nu.z) * .35), uSunDir), 0.);
		vec3 above = mix(uHorizon, uZenith, .35 + .4 * c) * 1.25 + uSunCol * (pow(sun, 60.) * .5 + pow(sun, 8.) * .08);
		vec3 mirror = murk() * (.75 + .9 * (1. - c));
		vec3 under = mix(mirror, above, window);
		under = mix(under, uHorizon * .9 + uSunCol * .1, min(foam * .5 + churn * .25 + pocked * .5, .7));
		gl_FragColor = vec4(grade(haze(under, cameraPosition, vWorld)), 1.);
		return;
	}
	float fres = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
	vec3 R = reflect(-V, N);
	R.y = abs(R.y);

	// Game: the sea takes its colour from the sky over it: under a storm's lid it goes grey-green and dull with the rest.
	vec3 deep = mix(uDeep, vec3(dot(uDeep, vec3(.3, .5, .2))) * vec3(.8, .97, 1.), .5 * uOvercast) * (1. - .4 * uOvercast);
	vec3 body = deep * (1. + .9 * max(w.x, 0.) + .35 * max(dot(N, uSunDir), 0.));
	float lit = mix(sunlit(vWorld, vec3(0., 1., 0.)), 1., uNight);
	// Game: and a rough sea under that lid mirrors it as a whole, from low down, not each cloud in it as a blotch.
	vec3 seen = R;
	seen.y = mix(R.y, min(R.y, .05), smoothstep(.45, 1., uOvercast));
	vec3 col = mix(body * (.62 + .38 * lit), sky(normalize(seen)), fres * (.75 + .25 * lit));
	// Roughened sun: a glitter path, not a mirror.
	float s = max(dot(R, uSunDir), 0.);
	col += uSunCol * (pow(s, 380.) * 2.2 + pow(s, 40.) * .06) * fres * 6. * lit;

	// Game: the faces of its own waves that lean to the sun are lighter and the ones that lean away darker, from wherever they are seen.
	col *= 1. - clamp(dot(push, normalize(uSunDir.xz + 1e-4)), -.7, .7) * .3 * lit;
	// Game: churned water is full of air, paler and greener than the sea round it.
	col = mix(col, (deep * 2.6 + vec3(.02, .1, .09) * (1. - .5 * uOvercast) + uHorizon * .12) * (.45 + .55 * lit), min(churn, 1.) * .5);
	// Game: under cloud the sky is as pale as foam, so foam is painted paler than the sky there.
	col = mix(col, (uHorizon * .85 + uSunCol * .16) * (.55 + .45 * lit) * (1. + .5 * uOvercast), foam * .85);

	// Game: a flame near the water: a pool of its colour round it, and its glint broken on the waves toward the eye.
	if (uLightCount > 0) {
		for (int i = 0; i < 8; i++) {
			if (i >= uLightCount) break;
			vec3 to = uLights[i].xyz - vWorld;
			float d = length(to);
			float reach = uLights[i].w;
			if (d > reach * 5.) continue;
			vec3 L = to / d;
			float pool = lampFall(d, reach * 1.3) * (.3 + .7 * max(dot(N, L), 0.));
			// Its glint is broken by the finest ripple, so it is a scatter of sparks and not a second lamp.
			vec3 Ng = normalize(N + vec3(rip.x, 0., rip.y) * 2.5 + vec3(vnoise(p * 23. + uTime * 1.3) - .5, 0., vnoise(p * 23. - uTime * 1.1 + 5.) - .5) * .5);
			float glint = pow(max(dot(reflect(-V, Ng), L), 0.), 260.) * lampFall(d, reach * 5.);
			col += uLightCols[i] * uLampShow * (pool * (uDeep * 5. + vec3(.05, .07, .07) + foam * .4) + glint * .9);
		}
	}
	col += pocked * (uHorizon * .16 + .01);

	// Game: the surface thins to glass when looking below.
	gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), uSeaAlpha);
}
