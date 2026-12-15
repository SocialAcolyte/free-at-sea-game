uniform sampler2D uShadowMap;
uniform mat4 uShadowMatrix;
uniform float uShadowTexel;
uniform float uShadowBias;
uniform float uShadowWorld;

/* 1 in sun, 0 in the shadow of another cell or building. */
float sunlit(vec3 world, vec3 n) {
	// Game: lifted off its own face by about a texel of the map, however much of the world that is just now.
	vec4 sc = uShadowMatrix * vec4(world + n * min(.09, uShadowWorld * 1.5 + .002), 1.);
	vec3 c = sc.xyz / sc.w * .5 + .5;
#ifdef POST
	// Game, off a phone: and the fair-weather cloud over it (see `cloudShade`), whose shadows cross the sea and the land.
	float above = cloudShade(world);
#else
	float above = 1.;
#endif
	if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return above;
	// A texel of the map spans more depth the more the surface leans away from the sun.
	float ndl = clamp(dot(n, uSunDir), .06, 1.);
	float bias = uShadowBias * (1. + 2.5 * sqrt(1. - ndl * ndl) / ndl);
	// Game: nine texels, the outer ones counted by how far the point lies over them, so the edge of a shadow slides
	// smoothly across the map's texels and is not drawn in their squares: seen from a hand's breadth, a texel is large.
	vec2 st = c.xy / uShadowTexel;
	vec2 f = fract(st);
	vec2 corner = (floor(st) - .5) * uShadowTexel;
	float lit = 0.;
	for (int x = 0; x <= 2; x++) {
		float wx = x == 0 ? 1. - f.x : x == 1 ? 1. : f.x;
		for (int y = 0; y <= 2; y++) {
			float wy = y == 0 ? 1. - f.y : y == 1 ? 1. : f.y;
			lit += wx * wy * step(c.z - bias, texture2D(uShadowMap, corner + vec2(float(x), float(y)) * uShadowTexel).r);
		}
	}
	// Game: the map ends where the view does; shadow thins to nothing at its edge and does not stop at a line.
	vec2 rim = abs(c.xy - .5) * 2.;
	// And under a storm's lid the light comes from the whole of the cloud: cast shadows go faint.
	return mix(lit / 4., 1., max(smoothstep(.9, 1., max(rim.x, rim.y)), .7 * smoothstep(.45, 1., uOvercast))) * above;
}
