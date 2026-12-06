import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
	// The browser suite and the performance probe set PLAY_NO_HMR: a file saved in the middle of a run must not
	// reload the page that is being played.
	server: { port: 5190, hmr: process.env.PLAY_NO_HMR ? false : undefined },
	// three.js in a file of its own: it is half the game's script and changes only when it is upgraded, so a player who
	// comes back after an update to the game still has it; and the two are fetched side by side.
	build: { rollupOptions: { output: { manualChunks: (id) => (id.includes("/node_modules/three/") ? "three" : undefined) } } },
	// Unit tests (`npm test`): the pure modules, in Node. The browser suite is `npm run test:play` and is not Vitest's.
	test: {
		include: ["tests/unit/**/*.test.ts"],
		environment: "node",
		setupFiles: ["tests/unit/setup.ts"],
		restoreMocks: true,
	},
});
