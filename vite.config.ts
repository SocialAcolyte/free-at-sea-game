import { execSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** This build, for the Settings and for a report: the version, the commit it was made from and the day. */
const build = () => {
	const version = (JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version?: string }).version ?? "0.0.0";
	let sha = "nogit";
	try {
		sha = execSync("git rev-parse --short HEAD", { cwd: fileURLToPath(new URL(".", import.meta.url)), stdio: ["ignore", "pipe", "ignore"] })
			.toString()
			.trim();
	} catch {}
	return `${version} ${sha} ${new Date().toISOString().slice(0, 10)}`;
};

/**
 * The bug hunt's reports (src/ui/bugs.ts), written into the checkout as they are caught under the dev server:
 * `bugs/<id>/report.json` and `shot.png`, and `bugs/README.md`, the lot by kind and how bad, worst first.
 */
const bugsOnDisk = (): Plugin => ({
	name: "free-at-sea-bugs",
	apply: "serve",
	configureServer(server) {
		const root = fileURLToPath(new URL("./bugs", import.meta.url));
		const safe = (id: unknown) => (typeof id === "string" && /^[\w-]{1,64}$/.test(id) ? id : null);
		const RANK = ["blocker", "major", "minor", "polish"];
		const index = () => {
			type Row = { id: string; title: string; category: string; severity: string; count: number; source: string; at: number; notes: string; context?: { where?: string } };
			const rows: Row[] = [];
			for (const id of readdirSync(root, { withFileTypes: true })
				.filter((one) => one.isDirectory())
				.map((one) => one.name)) {
				try {
					rows.push(JSON.parse(readFileSync(join(root, id, "report.json"), "utf8")) as Row);
				} catch {}
			}
			rows.sort((a, b) => a.category.localeCompare(b.category) || RANK.indexOf(a.severity) - RANK.indexOf(b.severity) || b.at - a.at);
			const lines = [`# Bugs caught (${rows.length})`, "", "Written by the bug hunt (`.bug` in play, src/ui/bugs.ts). Each folder holds `report.json` and `shot.png`.", ""];
			let kind = "";
			for (const row of rows) {
				if (row.category !== kind) lines.push("", `## ${(kind = row.category)}`, "");
				lines.push(
					`- **${row.severity}** [${row.title.replace(/[[\]]/g, "")}](${row.id}/shot.png)${row.count > 1 ? ` ×${row.count}` : ""}${row.source === "auto" ? " (watch)" : ""} · ${row.context?.where ?? ""} · \`${row.id}\`${row.notes ? `\n  ${row.notes.split("\n")[0]?.slice(0, 200)}` : ""}`,
				);
			}
			writeFileSync(join(root, "README.md"), `${lines.join("\n")}\n`);
		};
		server.middlewares.use("/__bugs", (request, response) => {
			const done = (code: number) => {
				response.statusCode = code;
				response.end();
			};
			mkdirSync(root, { recursive: true });
			if (request.method === "DELETE") {
				const id = safe(new URL(request.url ?? "", "http://x").searchParams.get("id"));
				if (!id) return done(400);
				rmSync(join(root, id), { recursive: true, force: true });
				index();
				return done(204);
			}
			if (request.method !== "POST") return done(405);
			const parts: Buffer[] = [];
			request.on("data", (part: Buffer) => parts.push(part));
			request.on("end", () => {
				try {
					const { shot, shots, ...bug } = JSON.parse(Buffer.concat(parts).toString("utf8")) as { id: string; shot?: string | null; shots?: (string | null)[]; extras?: { label: string }[] };
					const id = safe(bug.id);
					if (!id) return done(400);
					mkdirSync(join(root, id), { recursive: true });
					writeFileSync(join(root, id, "report.json"), JSON.stringify(bug, null, 1));
					if (typeof shot === "string" && shot.startsWith("data:image/png;base64,")) writeFileSync(join(root, id, "shot.png"), Buffer.from(shot.slice(22), "base64"));
					// The burst and the other views: `01-frame-1-of-8.jpg`, `09-from-above.jpg`, in their order.
					(shots ?? []).forEach((one, n) => {
						const kind = /^data:image\/(png|jpeg);base64,/.exec(one ?? "");
						if (!one || !kind) return;
						const name = `${String(n + 1).padStart(2, "0")}-${(bug.extras?.[n]?.label ?? "extra").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${kind[1] === "png" ? "png" : "jpg"}`;
						writeFileSync(join(root, id, name), Buffer.from(one.slice(kind[0].length), "base64"));
					});
					index();
					done(204);
				} catch {
					done(400);
				}
			});
		});
	},
});

export default defineConfig({
	plugins: [bugsOnDisk()],
	define: { __BUILD__: JSON.stringify(build()) },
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
		// The tests are run on a machine that is often busy with builds, browsers and other test runs at once, where a
		// check that takes half a second alone can take ten. Vitest's 5 s would fail it for that; a minute still
		// catches a test that hangs. (What a test must do quickly, it times itself: see tests/unit/timing.ts.)
		testTimeout: 60_000,
		hookTimeout: 60_000,
	},
});
