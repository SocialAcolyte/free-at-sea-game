varying vec3 vDir;

float skyLuma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }

/* Game: how much a low sun colours the sky, 0 to 1. Read from the day's own horizon, which the hours paint warm about
   sunrise and sunset and nowhere else (and the weather and the seas only darken or tint): a golden hour comes on with it,
   and its afterglow lasts as long as the horizon stays warm after the sun is down. */
float twilightOf() {
	float warm = (uHorizon.r - uHorizon.b) / max(uHorizon.r, .02);
	return smoothstep(.06, .42, warm) * (1. - smoothstep(.2, .7, uOvercast));
}

/* Game: the colours of a low sun across the clear sky, laid on the day's two (`sky`). Toward the sun a band along the
   horizon, gold while the sun is up and deepening to orange and red as it goes down, with rose over it; opposite, once
   the sun is on the horizon, the earth's own shadow rising blue-grey out of the sea with a pink belt above it. `tw` is
   `twilightOf()`. Everything is as bright as the horizon is, so the weather and the seas darken it with the rest. */
vec3 twilight(vec3 d, vec3 c, float tw) {
	float y = max(d.y, 0.);
	float sy = uSunDir.y;
	float az = dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz + 1e-4)) * .5 + .5;
	float toward = az * az;
	float away = (1. - az) * (1. - az);
	float L = skyLuma(uHorizon);
	// Gold with the sun a hand up, orange as it touches, red once it is down.
	vec3 band = mix(mix(vec3(1., .19, .05), vec3(1., .34, .07), smoothstep(-.05, .01, sy)), vec3(1., .6, .24), smoothstep(.02, .22, sy));
	vec3 rose = vec3(.95, .42, .5);
	// Lower as the sun goes: a tall glow at a golden hour, a thin bright line at the moment it sets.
	float lowness = 1. - smoothstep(.0, .4, sy);
	float hug = mix(5., 12., lowness);
	float near = exp(-y * hug);
	// Under the sun the horizon's own colour goes deeper too, not only brighter.
	float l = skyLuma(c);
	c = l + (c - l) * (1. + .9 * tw * toward * near);
	vec3 add = band * near * (.1 + .9 * toward * toward) * (.35 + .9 * lowness);
	add += rose * exp(-pow((y - .17) / .13, 2.)) * toward * lowness * .5;
	// The belt of Venus over the earth's shadow: only while the sun is within a few degrees of the horizon.
	float onHorizon = smoothstep(.1, .0, sy) * smoothstep(-.12, -.03, sy);
	add += vec3(.85, .5, .62) * exp(-pow((y - .12) / .06, 2.)) * away * onHorizon * .6;
	float shadow = (1. - smoothstep(.02, .1, y)) * away * smoothstep(.04, -.03, sy) * smoothstep(-.14, -.05, sy) * tw;
	return mix(c, c * vec3(.6, .7, .98), shadow) + add * L * tw;
}

#ifdef POST
/* Game: the finish (`post.ts`) sees the night as moonlight, greying and bluing everything as the night comes on; the
   afterglow, lit at the night's door, would go grey with it. Where the sky is lit by a low sun it is given back what
   the finish will take: its colour round its own grey, and the blue. `k` is how much. */
vec3 ungraded(vec3 c, float k) {
	float g = .75 * smoothstep(.35, .95, uNight) * k;
	float l = skyLuma(c);
	return max((l + (c - l) * (1. + 1.4 * g)) / mix(vec3(1.), vec3(.72, .88, 1.2), g), 0.);
}

/* Game, off a phone, where the picture is finished after (`post.ts`): the sky as light. The sun is a disc many times
   brighter than white, larger and redder low down, with a corona round it that the finish turns to glare; by night the
   same light is the moon, mottled, pale and a little warm, with a soft halo. The fair-weather deck is laid over it, and
   the stars are points of their own colour that twinkle. `cover` is how much the cloud hides. */
vec3 dome(vec3 d, out float cover) {
	vec3 c = sky(d);
	vec2 storm = uOvercast > .004 ? cloud(d) : vec2(0.);
	float lid = storm.x;
	float clear = 1. - lid;
	float moon = smoothstep(.6, .9, uNight);
	float y = max(d.y, 0.);
	// The day's gradient mixes its two colours straight, which goes grey-lilac halfway up when the horizon is warm and
	// the zenith blue: the colour is carried up toward the zenith's sooner than the brightness is, so the sky overhead
	// stays a clean blue over a warm horizon (and a little richer at noon).
	float t = pow(clamp(d.y, 0., 1.), .5);
	vec3 base = mix(uHorizon, uZenith, t);
	vec3 hue = mix(uHorizon / max(skyLuma(uHorizon), 1e-3), uZenith / max(skyLuma(uZenith), 1e-3), smoothstep(0., .4, y) * .85 + .15 * t);
	c += (hue * skyLuma(base) - base) * .75 * clear * (1. - moon);
	// By night the sky deepens overhead toward a dark blue, paler down to the horizon.
	c *= mix(vec3(1.), vec3(.72, .78, .92), moon * t * clear);
	float tw = twilightOf();
	if (tw > 0.) c = mix(c, twilight(d, c, tw), clear);
	// A storm's lid hangs heavy and dark overhead, its belly in rolls and ragged scud, the light left low along the
	// horizon under it. Its foot is left as it is, where it meets the sea in the same weather (`veil`).
	float heavy = smoothstep(.45, 1., uOvercast) * lid;
	if (heavy > 0.) {
		vec2 q = d.xz / (y + .25) * 1.6 + uCloud * 1.3 + uTime * vec2(.011, .004);
		float scud = vnoise(q * vec2(1., 2.6)) * .65 + vnoise(q * 3.1 + 5.3) * .35;
		float dark = smoothstep(.02, .45, y) * heavy;
		c *= 1. - dark * (.32 + .26 * smoothstep(.35, .8, storm.y) - .18 * smoothstep(.45, .85, scud));
		// Slate, with a little green in it, as the light gets through a deep storm.
		c = mix(c, c * vec3(.86, .96, 1.02), dark);
	}
	float s = dot(d, uSunDir);
	// The angle from the sun's middle, in radians (small angles, where the cosine has no precision left).
	float a = sqrt(max(2. * (1. - s), 0.));
	float low = 1. - smoothstep(.02, .3, uSunDir.y);
	float r = mix(.0085 * (1. + .45 * low), .0085, moon);
	float disc = smoothstep(r, r * .92, a);
	// The moon is the night's light made paler and warmer, as it looks against a blue night.
	vec3 moonCol = mix(uSunCol, vec3(skyLuma(uSunCol)) * vec3(1.04, 1., .9), .7);
	vec3 lightCol = mix(uSunCol, moonCol, moon);
	vec3 light = lightCol * disc;
	if (disc > 0.) {
		// The sun darkens toward its rim; the moon has its seas.
		float limb = sqrt(max(1. - a * a / (r * r), 0.));
		vec3 east = normalize(cross(uSunDir, vec3(0., 1., 0.)) + 1e-4);
		vec2 face = vec2(dot(d - uSunDir, east), dot(d - uSunDir, cross(east, uSunDir))) / r;
		float seas = vnoise(face * 2.2 + 3.) * .6 + vnoise(face * 5. - 1.) * .4;
		light *= mix(16. * (.55 + .45 * limb), 5.5 * (.58 + .42 * smoothstep(.35, .65, seas)) * (.85 + .15 * limb), moon);
	}
	// The corona: tight and white-hot round the disc, and a wide warm bloom when it is low. The moon's is a soft halo
	// of its own light in the air round it.
	light += lightCol * (exp(-a * 70.) * (.55 + .5 * low) + exp(-a * 16.) * .16 * (.3 + .7 * low)) * (1. - .7 * moon);
	light += moonCol * (exp(-a * 24.) * .35 + exp(-a * 5.) * .05) * moon;
	vec4 k = cloudAbove(d);
	cover = max(k.a, lid);
	if (k.a > 0.) {
		float mu = max(s, 0.);
		// Under a low sun the deck's bellies take its colour, gold toward it and rose away from it; once it is down the
		// last of them glow red against a sky going dark.
		if (tw > 0.) {
			float az = dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz + 1e-4)) * .5 + .5;
			float sy = uSunDir.y;
			vec3 warm = mix(vec3(1., .62, .72), mix(vec3(1., .32, .12), vec3(1., .7, .4), smoothstep(-.03, .2, sy)), az * az);
			float set = smoothstep(.06, -.03, sy);
			k.rgb = mix(k.rgb, warm * skyLuma(k.rgb) * 1.25, tw * .55 * (1. - smoothstep(.15, .45, sy)) * (.3 + .7 * az));
			k.rgb += warm * skyLuma(uHorizon) * tw * set * (.25 + .75 * az * az) * .8;
		}
		// By night the cloud is a shape against the stars, dark save where the moon is behind it.
		k.rgb *= mix(1., .4 + .9 * pow(mu, 6.), moon);
	}
	// Cloud in front of it: the disc and its corona go behind, a little shows through where it is thin.
	c += light * (1. - .92 * k.a) * clear;
	c = mix(c, k.rgb, k.a);
	// Less of it away from the sun, where the dusk sky is meant to go blue.
	return tw > 0. ? ungraded(c, tw * (.75 + .25 * dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz + 1e-4)))) : c;
}

/* Stars: a point in some cells of a grid laid over the sky (seen from below, so the cells are much of a size
   everywhere), each a pixel or less across however the view is zoomed. Most are faint, a few bright, blue-white to
   amber; a fine dust of fainter ones under them. Low down the air dims and reddens them and they twinkle harder. */
vec3 stars(vec3 d) {
	vec3 sum = vec3(0.);
	float low = 1. - smoothstep(.05, .5, d.y);
	for (int i = 0; i < 2; i++) {
		vec2 g = d.xz / (1. + d.y) * (i == 0 ? 120. : 300.) + float(i) * 17.31;
		vec2 id = floor(g);
		float h = hash21(id);
		if (h < (i == 0 ? .9 : .86)) continue;
		vec2 at = (vec2(hash21(id + 3.3), hash21(id + 7.1)) - .5) * .7;
		float px = max(length(fwidth(g)), 1e-4);
		float r = length(fract(g) - .5 - at) / px;
		float m = hash21(id + 11.7);
		float bright = i == 0 ? pow(m, 9.) * 9. + .1 + .15 * m : .04 + .04 * m;
		float twinkle = 1. - (.25 + .45 * low) * (.5 + .5 * sin(uTime * (1.7 + 5. * hash21(id + 5.1)) + h * 61.));
		vec3 tint = mix(vec3(.7, .82, 1.), vec3(1., .83, .62), hash21(id + 9.3));
		sum += tint * exp(-r * r * 1.6) * bright * twinkle;
	}
	return sum * mix(vec3(1.), vec3(1., .8, .62) * .45, low);
}
/* Game: the river of stars: a soft band of blue and rose light across the night on one great circle, mottled and cut
   by dark lanes. Two looks at the noise. */
vec3 galaxy(vec3 d) {
	float off = dot(d, normalize(vec3(.45, .5, -.74)));
	float band = exp(-off * off * 14.);
	if (band < .02) return vec3(0.);
	vec2 q = vec2(atan(d.z, d.x) * 3., d.y * 6.);
	float dust = vnoise(q * 2.3 + 3.);
	float lane = smoothstep(.35, .7, vnoise(q * 5.1 + 9.));
	return mix(vec3(.16, .22, .46), vec3(.52, .3, .5), dust) * band * (.35 + .65 * dust) * (1. - .65 * lane) * .2;
}
/* Game: the northern lights, on some nights and not others: folded curtains low in the north, green going to violet
   as they climb, that drift and breathe. One look at the noise. */
vec3 aurora(vec3 d) {
	float out_ = smoothstep(.15, .75, .5 + .5 * sin(uTime * .011 + 1.3));
	float north = max(dot(normalize(d.xz + 1e-4), vec2(.3, -.954)), 0.);
	if (out_ * north < .02 || d.y < .03) return vec3(0.);
	float fold = pow(1. - abs(2. * vnoise(vec2(atan(d.x, -d.z) * 9. + uTime * .05, uTime * .03)) - 1.), 3.);
	float rise = smoothstep(.03, .13, d.y) * exp(-max(d.y - .13, 0.) * 5.);
	return mix(vec3(.1, .95, .45), vec3(.55, .25, .85), smoothstep(.12, .45, d.y)) * fold * rise * north * north * out_ * .4;
}
#endif

void main() {
	vec3 d = normalize(vDir);
#ifdef POST
	float cover;
	vec3 col = dome(d, cover);
	// The stars come out as the sky goes dark, not by the clock alone: each is drowned where the sky round it is still
	// bright (the afterglow of a dusk, the moon's halo), so the first show overhead and the last on the sunset's side.
	float shown = smoothstep(.8, .97, uNight) * (1. - smoothstep(.5, .9, uRain));
	if (shown > 0.) {
		float skyLight = skyLuma(col);
		col += (stars(d) * smoothstep(.0, .12, d.y) + galaxy(d) + aurora(d)) * shown * (1. - smoothstep(.06, .16, skyLight)) * (1. - cover);
	}
	// Game: by day, mares' tails: thin streaks of ice cloud far above the weather, drawn out along the wind and lit
	// warm on the sun's side; they come and go with the hour. Two looks at the noise.
	float fair = (1. - uNight) * (1. - cover) * smoothstep(.04, .3, d.y);
	if (fair > .02) {
		vec2 cq = d.xz / (d.y + .18);
		float tails = vnoise(cq * vec2(1.1, 4.6) + uTime * .004) * vnoise(cq * 2.7 + 7. - uTime * .002);
		col += (uHorizon * .3 + uSunCol * .05 * (.4 + pow(max(dot(d, uSunDir), 0.), 3.))) * smoothstep(.22, .55, tails) * fair * (.5 + .5 * sin(uTime * .017));
	}
	gl_FragColor = vec4(grade(col * (1. - .55 * uFlash)), 1.);
#else
	vec3 col = sky(d);
	// Game: a low sun's colours, where there is the time for them; a phone keeps the day's own.
#ifdef CINE
	float tw = twilightOf();
	if (tw > 0.) col = mix(col, twilight(d, col, tw), uOvercast > .004 ? 1. - cloud(d).x : 1.);
#endif
	// As above: only where the sky has gone dark.
	float stars = step(.9975, hash21(floor(d.xz / max(d.y, .05) * 140.))) * smoothstep(.8, .97, uNight) * (1. - smoothstep(.08, .2, skyLuma(col))) * smoothstep(.05, .4, d.y);
	// Game: no stars through cloud.
	if (uOvercast > .004) stars *= 1. - cloud(d).x;
	// Game: lightning shows in the sky as the cloud it lights from behind, not as a sky gone white.
	gl_FragColor = vec4(grade((col + stars * .5) * (1. - .55 * uFlash)), 1.);
#endif
}
