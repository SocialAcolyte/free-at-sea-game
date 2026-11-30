varying vec3 vWorld;

void main() {
	// Game: the disc is centred on the eye (uSeaCentre); the swell is the world's, and fades toward the disc's rim.
	vec2 p = position.xz + uSeaCentre;
	float h = swell(p, 1.).x * smoothstep(900., 250., length(position.xz));
	vWorld = vec3(p.x, h, p.y);
	gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}
