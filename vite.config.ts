import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
	// The browser suite and the performance probe set PLAY_NO_HMR: a file saved in the middle of a run must not
	// reload the page that is being played.
	server: { port: 5190, hmr: process.env.PLAY_NO_HMR ? false : undefined },
	// Unit tests (`npm test`): the pure modules, in Node. The browser suite is `npm run test:play` and is not Vitest's.
	test: {
		include: ["tests/unit/**/*.test.ts"],
		environment: "node",
		setupFiles: ["tests/unit/setup.ts"],
		restoreMocks: true,
	},
});
