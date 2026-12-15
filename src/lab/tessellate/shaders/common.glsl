uniform float uTime;
// Game: the middle of the sea's mesh, which goes with the eye so the sea never ends; the swell itself stays where it is in the world.
uniform vec2 uSeaCentre;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uDeep;
uniform float uNight;
uniform float uCalm;
// Game: the weather. Cloud cover (0 clear, about .35 a windy day's broken cloud, 1 a storm's lid), how hard it blows
// (0 to 1), how hard it rains (0 to 1), and how far the cloud has been carried.
uniform float uOvercast;
// Game: standing mist, 0 to 1: a fog bank, which veils what is near as well as what is far and low.
uniform float uMist;
uniform float uWind;
uniform float uRain;
uniform float uWet;
uniform vec2 uCloud;

/* Game: how far moored things (the decks, what stands on them, what hangs under them) go with the sea rather than lie
   steady on it: 0 on an ordinary sea, where they ride the long swell and lean a little with it, rising to 1 as a storm's
   sea gets up, when a deck rides the chop too and tilts with the swell as anything afloat does. Its twin is `roughOf`. */
float rough() { return smoothstep(1., 4., uCalm); }

/* Height in x, slope (d/dx, d/dz) in yz. `chop` scales the shortest train, which locked cells ignore. */
vec3 swell(vec2 p, float chop) {
	vec3 r = vec3(0.);
	vec2 d; float k; float ph; float a;

	d = normalize(vec2(1., .35)); k = 6.2831853 / 46.; a = .5 * uCalm;
	ph = k * dot(d, p) - .52 * uTime; r.x += a * sin(ph); r.yz += a * k * d * cos(ph);

	d = normalize(vec2(.8, -.6)); k = 6.2831853 / 24.; a = .22 * uCalm;
	ph = k * dot(d, p) - .78 * uTime; r.x += a * sin(ph); r.yz += a * k * d * cos(ph);

	d = normalize(vec2(-.2, 1.)); k = 6.2831853 / 13.; a = .085 * chop * uCalm;
	ph = k * dot(d, p) - 1.1 * uTime; r.x += a * sin(ph); r.yz += a * k * d * cos(ph);

	return r;
}

float hash21(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * .1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3. - 2. * f);
	return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), u.x), mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), u.x), u.y);
}

/* Game: how much of the sky in a direction is cloud (x), and how thick it is there (y). */
vec2 cloud(vec3 d) {
	float up = max(d.y, 0.);
	vec2 q = d.xz / (up + .2) * .8 + uCloud;
	float n = vnoise(q) * .55 + vnoise(q * 2.3 + 7.1) * .3 + vnoise(q * 5.3 - 3.7) * .15;
	// Toward the horizon it is too fine to draw: there it settles to an even lid.
	n = mix(.5 + .16 * uOvercast, n, smoothstep(.0, .16, up));
	float edge = 1.02 - uOvercast * 1.04;
	return vec2(smoothstep(edge, edge + mix(.06, .24, uOvercast), n + .1), n);
}

/* Game: what distance fades to: the horizon's colour, greyer and darker under weather. */
vec3 veil() {
	return mix(uHorizon, vec3(dot(uHorizon, vec3(.3, .42, .28))) * .8, .55 * uOvercast) * (1. - .28 * uOvercast);
}

/* Game: what the air scatters toward the eye from round the sun: a wide warm glow about it, wider and warmer as it
   gets low, put on the sky and on the haze alike so that the sea meets the sky under it without a line. Clear air
   only, and by day. */
vec3 glow(vec3 d) {
#ifdef CINE
	float s = max(dot(d, uSunDir), 0.);
	float low = 1. - smoothstep(.05, .6, uSunDir.y);
	return uSunCol * (pow(s, 5.) * (.02 + .07 * low) + pow(s, 28.) * (.035 + .1 * low)) * (1. - .85 * uOvercast) * (1. - uNight);
#else
	return vec3(0.);
#endif
}

#ifdef POST
/* Game, off a phone: fair-weather cloud, a deck of heaped cumulus some 1,800 m up (150 units), drifting with the
   weather's wind. It is drawn on the sky from under it and over the sea from above it, and it shades what is under it
   (`cloudShade`), so its shadows cross the sea and the islands. A clear day has a few, a windy one many, and a storm's
   lid takes over from them. Only where the picture is finished after (`post.ts`): its edges are lit past white. */
#define CLOUD_HIGH 150.
vec2 cloudAt(vec2 xz) { return xz / 140. + uCloud * .6 + uTime * vec2(.0035, .0012); }
float heap(vec2 q, int octaves) {
	float n = 0.;
	float a = .5;
	float total = 0.;
	for (int i = 0; i < 5; i++) {
		if (i >= octaves) break;
		n += vnoise(q) * a;
		total += a;
		q = q * 2.03 + vec2(1.7, -3.1);
		a *= .5;
	}
	return n / total;
}
/* Where the heap's noise starts to be cloud: high (few) on a clear day, lower as the weather comes on. */
float cloudEdge() { return mix(.53, .34, smoothstep(0., .7, uOvercast)); }
/* How much of the sun a point gets past the cloud deck over it, 0 to 1. */
float cloudShade(vec3 w) {
	if (uSunDir.y < .02 || w.y > CLOUD_HIGH) return 1.;
	float n = heap(cloudAt(w.xz + uSunDir.xz / uSunDir.y * (CLOUD_HIGH - w.y)), 3);
	float edge = cloudEdge();
	return 1. - .75 * smoothstep(edge - .03, edge + .16, n) * (1. - smoothstep(.55, .95, uOvercast));
}
/* The deck where a look along `d` crosses it, `t` away: its colour (rgb, as light) and how much of it there is (a).
   `below`: seen from under it (its belly, lit through) or from over it (its tops, in the sun). */
vec4 cloudLit(vec2 xz, vec3 d, float t, bool below) {
	vec2 q = cloudAt(xz);
	float n = heap(q, 5);
	float edge = cloudEdge();
	float a = smoothstep(edge, edge + .13, n);
	if (a <= 0.) return vec4(0.);
	// Lit where the cloud thins toward the sun: those are the edges the sun is on.
	vec2 toSun = normalize(uSunDir.xz + 1e-4);
	float ahead = heap(q + toSun * .22, 3);
	float facing = clamp((n - ahead) * 6. + .5, 0., 1.);
	float thick = smoothstep(edge, edge + .4, n);
	float up = smoothstep(-.06, .12, uSunDir.y);
	vec3 shade = (mix(veil(), uZenith * 1.6 + uHorizon * .3, .45) * (.5 + .25 * (1. - thick)) + uSunCol * .05 * up) * (1. - .5 * uNight);
	vec3 sunny = uSunCol * (below ? .3 + .35 * facing : .55 + .3 * facing) + uHorizon * .25;
	vec3 col = mix(shade, sunny, up * (below ? (.2 + .8 * facing) * (1. - .6 * thick) : .5 + .5 * facing));
	// Looked at toward the sun, its thin edges glow: light scattered forward through them (a silver lining).
	float mu = max(dot(d, uSunDir), 0.);
	col += uSunCol * (pow(mu, 12.) * 2.2 + pow(mu, 3.) * .25) * (1. - thick) * up * (below ? 1. : .3);
	// Far off it goes into the haze, and thins to nothing at the horizon.
	float far = 1. - exp(-t * .0007);
	col = mix(col, veil() + glow(d), far * .9);
	return vec4(col, a * (1. - far * far * .6) * (1. - smoothstep(.55, .9, uOvercast)));
}
/* The deck seen on the sky from under it. */
vec4 cloudAbove(vec3 d) {
	if (d.y < .004 || cameraPosition.y > CLOUD_HIGH) return vec4(0.);
	float t = (CLOUD_HIGH - cameraPosition.y) / d.y;
	vec4 k = cloudLit(cameraPosition.xz + d.xz * t, d, t, true);
	k.a *= smoothstep(.004, .05, d.y);
	return k;
}
#endif

vec3 sky(vec3 d) {
	float t = pow(clamp(d.y, 0., 1.), .5);
	vec3 c = mix(uHorizon, uZenith, t);
	// Game: climbing, there is less air above to scatter the light: the sky overhead deepens toward a dark blue, a few
	// thousand metres up (cameraPosition is the eye in every shader the scene makes).
	c = mix(c, uZenith * vec3(.35, .45, .75), smoothstep(80., 600., cameraPosition.y) * t);
	// Game: and higher still, where the air is nearly all below, it goes on toward the black of space.
	c = mix(c, c * vec3(.1, .14, .3), smoothstep(600., 2500., cameraPosition.y) * t);
	// Game: a low sun warms its own side of the horizon, so dusk has a west and an east.
	float low = (1. - smoothstep(.12, .5, uSunDir.y)) * (1. - uNight);
	if (low > 0.) c += uSunCol * .11 * low * pow(max(dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz + 1e-4)), 0.), 3.) * exp(-max(d.y, 0.) * 4.5);
	float s = max(dot(d, uSunDir), 0.);
#ifdef POST
	// Game: the disc is the sky dome's own (`dome`, in sky.frag): reflected, the sea draws it as its glitter.
	vec3 sun = uSunCol * (pow(s, 1500.) * .8 + pow(s, 90.) * .1 + pow(s, 8.) * .035);
#else
	vec3 sun = uSunCol * (smoothstep(.99988, .99996, s) * 6. + pow(s, 1500.) * .8 + pow(s, 90.) * .1 + pow(s, 8.) * .035);
#endif
	if (uOvercast < .004) return c + sun + glow(d);
	// Game: cloud. Broken and bright-edged on a windy day, a low dark lid with paler rents in a storm.
	vec2 k = cloud(d);
	vec3 grey = vec3(dot(uHorizon, vec3(.3, .42, .28)));
	// Its underside in bands: darker where it is thick.
	float belly = smoothstep(.3, .75, k.y);
	vec3 lid = mix(grey, uHorizon, .3) * mix(1.3, .62, uOvercast) * mix(1.12, mix(.9, .5, uOvercast), belly) + uSunCol * .03 * (1. - uOvercast);
	// Lightning behind it: a sheet low along one side of the sky, and the whole lid a little.
	// Game: at the horizon the lid is seen through the same weather as the sea under it, so the two meet without a line.
	lid = mix(veil(), lid, smoothstep(0., .1 + .1 * uOvercast, d.y));
	lid += vec3(.6, .72, 1.) * uFlash * (pow(max(dot(normalize(d.xz + 1e-4), uFlashDir), 0.), 3.) * exp(-max(d.y, 0.) * 3.) * 1.3 + .07) * (.35 + 1.3 * k.y);
	return mix(c + sun, lid, k.x) + glow(d);
}

/* Haze toward the horizon only: looking straight down stays clear. Game: weather brings it in closer and greyer. */
vec3 haze(vec3 col, vec3 eye, vec3 world) {
	vec3 v = world - eye;
	float d = length(v);
#ifdef POST
	// Game, off a phone: from over the cloud deck, it lies between the eye and whatever is under it, tops in the sun.
	if (eye.y > CLOUD_HIGH && world.y < CLOUD_HIGH) {
		float t = (eye.y - CLOUD_HIGH) / max(-v.y / d, 1e-3);
		vec4 k = cloudLit(eye.xz + v.xz / d * t, v / d, t, false);
		col = mix(col, k.rgb, k.a);
	}
#endif
	float level = pow(1. - abs(v.y / d), mix(6., 2.6, uOvercast));
#ifdef CINE
	// Desktop: a clear day sees further, the islands standing out of the haze; weather brings it back in as before.
	float thick = mix(.0022, .0036, clamp(uOvercast + uRain, 0., 1.));
#else
	float thick = .0036;
#endif
	// Game: the air thins with height, as it does, over some 2,600 m (220 units): from an aircraft high up the sea below
	// is seen through less of it, and the far horizon is clear and sharp.
	thick *= exp(-max(0., .5 * (eye.y + world.y)) / 220.);
	return mix(col, veil() + glow(v / d), 1. - exp(-d * (thick * (1. + 3. * uOvercast * uOvercast + 2. * uRain) * level + .028 * uMist * uMist * exp(-max(world.y, 0.) * .05))));
}

vec3 grade(vec3 c) {
	// Game: lightning lights everything for a frame or two.
	if (uFlash > 0.) c = flashed(c);
	c = 1. - exp(-c * 1.25);
	return pow(c, vec3(1. / 2.2));
}
