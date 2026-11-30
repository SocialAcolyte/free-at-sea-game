// ESLint, flat config. Formatting is Prettier's job (`npm run format:check`); this file is only about correctness.
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
	{ ignores: ["dist/**", "node_modules/**", "coverage/**", "test-results/**", "site/**", "media/**", "scripts/trailer/**"] },
	js.configs.recommended,
	{
		// The game: TypeScript, checked with type information so that unused results and impossible comparisons show.
		files: ["src/**/*.ts", "tests/**/*.ts", "vite.config.ts"],
		extends: [...tseslint.configs.recommendedTypeChecked],
		languageOptions: {
			parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
			globals: { ...globals.browser },
		},
		rules: {
			// The code narrows `noUncheckedIndexedAccess` results with `as`: that is its style, not a mistake.
			"@typescript-eslint/no-non-null-assertion": "off",
			"@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
			"@typescript-eslint/unbound-method": "warn",
			"no-useless-assignment": "warn",
			"no-useless-escape": "warn",
			"no-case-declarations": "warn",
			"prefer-const": "warn",
			"@typescript-eslint/no-unsafe-assignment": "warn",
			"@typescript-eslint/no-unsafe-member-access": "warn",
			"@typescript-eslint/no-unsafe-call": "warn",
			"@typescript-eslint/no-unsafe-return": "warn",
			"@typescript-eslint/no-unsafe-argument": "warn",
			"@typescript-eslint/no-explicit-any": "warn",
			"@typescript-eslint/no-redundant-type-constituents": "warn",
			"@typescript-eslint/require-await": "warn",
			"@typescript-eslint/no-empty-object-type": "warn",
			"@typescript-eslint/only-throw-error": "warn",
			"@typescript-eslint/prefer-promise-reject-errors": "warn",
			// Empty `catch {}` round localStorage is deliberate: a full or blocked store must not stop the game.
			"no-empty": ["error", { allowEmptyCatch: true }],
			// Likely mistakes are warnings, so that they are listed without a half-finished change stopping
			// `npm run check`. `npm run lint:strict` fails on them.
			"@typescript-eslint/no-unnecessary-condition": "warn",
			"@typescript-eslint/no-floating-promises": "warn",
			"@typescript-eslint/no-misused-promises": "warn",
			"@typescript-eslint/no-unnecessary-type-assertion": "warn",
			"@typescript-eslint/no-unused-expressions": "warn",
			"@typescript-eslint/no-base-to-string": "warn",
			"@typescript-eslint/restrict-template-expressions": ["warn", { allowNumber: true, allowBoolean: true }],
			"no-constant-binary-expression": "warn",
			"no-self-compare": "warn",
			"no-unreachable": "warn",
			"no-sparse-arrays": "warn",
			eqeqeq: ["warn", "smart"],
		},
	},
	{
		// Node scripts: the browser suite, the performance probe.
		files: ["scripts/**/*.mjs", "tests/**/*.mjs", "eslint.config.js"],
		languageOptions: { globals: { ...globals.node } },
		rules: { "no-empty": ["error", { allowEmptyCatch: true }], "no-unused-vars": ["error", { argsIgnorePattern: "^_", caughtErrors: "none" }] },
	},
);
