uniform float uSeaAlpha;
// Game: rings spreading from splashes (x, z, start time, strength) and the wakes of boats under way (x, z, heading, speed).
uniform vec4 uRipples[12];
uniform vec4 uWakes[8];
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

	// Game: what moves on the water marks it. Each adds a tilt to the surface and some foam.
	float foam = 0.;
	vec2 push = vec2(0.);
	for (int i = 0; i < 12; i++) {
		vec4 r = uRipples[i];
		float age = uTime - r.z;
		if (r.w <= 0. || age < 0. || age > 7.) continue;
		vec2 d = p - r.xy;
		float len = length(d) + 1e-4;
		float radius = age * 2.1;
		float fade = r.w * exp(-age * .55) / (1. + radius * .35);
		// Two rings, the second following the first.
		float ring = exp(-pow((len - radius) / .32, 2.)) + .5 * exp(-pow((len - radius * .6) / .26, 2.));
		push += d / len * ring * fade * cos((len - radius) * 8.) * 1.3;
		foam += ring * fade * .55 + smoothstep(1., 0., len / (.5 + age * .5)) * exp(-age * 2.2) * r.w;
	}
	for (int i = 0; i < 8; i++) {
		vec4 k = uWakes[i];
		if (k.w < .08) continue;
		vec2 d = p - k.xy;
		vec2 f = vec2(cos(k.z), sin(k.z));
		vec2 across = vec2(-f.y, f.x);
		float back = -dot(d, f);
		if (back < -.9 || back > 11.) continue;
		float side = dot(d, across);
		float way = min(k.w / 2.4, 1.);
		float fade = way * exp(-max(back, 0.) * (.5 - .16 * way));
		// The two arms of the V, the churned water between them, and a curl of white at the bow.
		float arms = exp(-pow((abs(side) - (.28 + max(back, 0.) * .34)) / (.1 + max(back, 0.) * .035), 2.)) * step(0., back);
		float churn = smoothstep(.4 + max(back, 0.) * .06, 0., abs(side)) * exp(-max(back, 0.) * .5) * step(.3, back);
		float bow = exp(-dot(d - f * .75, d - f * .75) * 5.) * way;
		foam += (arms * .42 + churn * (.55 + .45 * vnoise(p * 7. + uTime * 2.5))) * fade + bow * .7;
		push += across * sign(side) * arms * fade * .7;
	}
	// White horses on the crests when it blows.
	float crest = smoothstep(.5, .92, w.x / (.8 * uCalm + .02)) * smoothstep(1.15, 1.9, uCalm);
	foam += crest * (.35 + .65 * vnoise(p * 2.6 + uTime * vec2(.5, .3))) * fine * 2.;
	foam = clamp(foam, 0., 1.);

	vec3 N = normalize(vec3(-w.y - rip.x - push.x, 1., -w.z - rip.y - push.y));
	float fres = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
	vec3 R = reflect(-V, N);
	R.y = abs(R.y);

	vec3 body = uDeep * (1. + .9 * max(w.x, 0.) + .35 * max(dot(N, uSunDir), 0.));
	float lit = mix(sunlit(vWorld, vec3(0., 1., 0.)), 1., uNight);
	vec3 col = mix(body * (.62 + .38 * lit), sky(R), fres * (.75 + .25 * lit));
	// Roughened sun: a glitter path, not a mirror.
	float s = max(dot(R, uSunDir), 0.);
	col += uSunCol * (pow(s, 380.) * 2.2 + pow(s, 40.) * .06) * fres * 6. * lit;

	col = mix(col, (uHorizon * .85 + uSunCol * .16) * (.55 + .45 * lit), foam * .85);

	// Game: the surface thins to glass when looking below.
	gl_FragColor = vec4(grade(haze(col, cameraPosition, vWorld)), uSeaAlpha);
}
