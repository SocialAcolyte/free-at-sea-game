import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
	server: { port: 5190 },
	// Unit tests (`npm test`): the pure modules, in Node. The browser suite is `npm run test:play` and is not Vitest's.
	test: {
		include: ["tests/unit/**/*.test.ts"],
		environment: "node",
		setupFiles: ["tests/unit/setup.ts"],
		restoreMocks: true,
	},
});
