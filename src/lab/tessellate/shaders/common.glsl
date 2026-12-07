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

vec3 sky(vec3 d) {
	float t = pow(clamp(d.y, 0., 1.), .5);
	vec3 c = mix(uHorizon, uZenith, t);
	// Game: a low sun warms its own side of the horizon, so dusk has a west and an east.
	float low = (1. - smoothstep(.12, .5, uSunDir.y)) * (1. - uNight);
	if (low > 0.) c += uSunCol * .11 * low * pow(max(dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz + 1e-4)), 0.), 3.) * exp(-max(d.y, 0.) * 4.5);
	float s = max(dot(d, uSunDir), 0.);
	vec3 sun = uSunCol * (smoothstep(.99988, .99996, s) * 6. + pow(s, 1500.) * .8 + pow(s, 90.) * .1 + pow(s, 8.) * .035);
	if (uOvercast < .004) return c + sun;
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
	return mix(c + sun, lid, k.x);
}

/* Haze toward the horizon only: looking straight down stays clear. Game: weather brings it in closer and greyer. */
vec3 haze(vec3 col, vec3 eye, vec3 world) {
	vec3 v = world - eye;
	float d = length(v);
	float level = pow(1. - abs(v.y / d), mix(6., 2.6, uOvercast));
	return mix(col, veil(), 1. - exp(-d * (.0036 * (1. + 3. * uOvercast * uOvercast + 2. * uRain) * level + .028 * uMist * uMist * exp(-max(world.y, 0.) * .05))));
}

vec3 grade(vec3 c) {
	// Game: lightning lights everything for a frame or two.
	if (uFlash > 0.) c = flashed(c);
	c = 1. - exp(-c * 1.25);
	return pow(c, vec3(1. / 2.2));
}
