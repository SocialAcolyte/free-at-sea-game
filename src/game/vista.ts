/**
 * What is seen of the sky over the open water, beyond the weather itself: the night's band of stars and its shooting
 * stars (nightsky.ts), and a rainbow opposite a low sun after rain (rainbow.ts). The weather, the light and the sun are
 * read from the scene's own uniforms, which weather.ts and the day have already set: the game gives its clock and the night.
 */
import * as THREE from "three";
import type { TessellateScene } from "@/lab/tessellate/scene";
import { createNightSky } from "./nightsky";
import { createRainbow } from "./rainbow";

/** A phone, as main.ts tells one: the scene draws lightest there, and so do these. */
const phone = () => typeof matchMedia === "function" && matchMedia("(any-pointer: coarse)").matches && Math.min(innerWidth, innerHeight) < 600;

export const createVista = (scene: TessellateScene, lite = phone()) => {
	// Never drawn: held only for its uniforms, which are the scene's own and shared by everything it draws.
	const read = scene.plain("void main(){gl_Position=vec4(0.);}", "void main(){}").uniforms;
	const nightSky = createNightSky(scene, lite);
	const rainbow = createRainbow(scene);
	const sun = new THREE.Vector3();
	const now = { time: 0, dt: 0, night: 0, overcast: 0, rain: 0, under: false, sun, elevation: 0, sky: 0 };
	const value = (name: string) => (read[name]?.value as number | undefined) ?? 0;
	return {
		/** Once a frame: the game's clock, the seconds since the last, and how far into the night it is (0 day to 1). */
		tick(time: number, dt: number, night: number) {
			const sunDir = read.uSunDir?.value as THREE.Vector3 | undefined;
			if (sunDir) sun.copy(sunDir);
			now.time = time;
			now.dt = dt;
			now.night = night;
			now.overcast = value("uOvercast");
			now.rain = value("uRain");
			now.under = scene.sees.under;
			const horizon = read.uHorizon?.value as THREE.Vector3 | undefined;
			now.sky = horizon ? 0.2126 * horizon.x + 0.7152 * horizon.y + 0.0722 * horizon.z : 0;
			now.elevation = (Math.asin(Math.max(-1, Math.min(1, sun.y))) * 180) / Math.PI;
			nightSky.tick(now);
			rainbow.tick(now);
		},
		/** For tests: a shooting star now, or a rainbow for half a minute; and what is shown. */
		test(what?: "meteor" | "rainbow") {
			if (what === "meteor") nightSky.meteor();
			if (what === "rainbow") rainbow.force(now.time);
			return { ...nightSky.debug(), ...rainbow.debug(), night: now.night, overcast: now.overcast, lite };
		},
		dispose() {
			nightSky.dispose();
			rainbow.dispose();
		},
	};
};
