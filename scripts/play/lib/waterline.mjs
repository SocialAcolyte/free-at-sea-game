/**
 * Where everything near the sea is drawn against the sea itself, as the GPU draws both: for finding what does not
 * ride the water it is in. `probe(game)` reads the scene once, in the page, and gives one row per mesh (and per copy of
 * an instanced mesh) near the surface: how far its top and bottom are from the sea's height under its middle.
 */

/** In the page: the scene walked, each mesh placed as its own vertex shader will place it, against `swell()`. */
const PROBE = `(() => {
	const api = window.__scene;
	let proto = Object.getPrototypeOf(api.camera);
	while (Object.getPrototypeOf(Object.getPrototypeOf(proto)) !== Object.prototype) proto = Object.getPrototypeOf(proto);
	const Object3D = proto.constructor;
	const hook = new Object3D();
	api.adopt(hook);
	const root = hook.parent;
	api.drop(hook);
	root.updateMatrixWorld(true);
	let uniforms = null;
	root.traverse((o) => { if (!uniforms && o.material?.uniforms?.uCalm && o.material.uniforms.uTime) uniforms = o.material.uniforms; });
	const [time, calm] = [uniforms.uTime.value, uniforms.uCalm.value];
	const train = (x, z, dx, dz, length, a, speed) => { const l = Math.hypot(dx, dz); return a * Math.sin(((2 * Math.PI) / length) * ((dx / l) * x + (dz / l) * z) - speed * time); };
	const swell = (x, z, chop) => calm * (train(x, z, 1, 0.35, 46, 0.5, 0.52) + train(x, z, 0.8, -0.6, 24, 0.22, 0.78) + chop * train(x, z, -0.2, 1, 13, 0.085, 1.1));
	const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
	const rows = [];
	const m = api.camera.matrixWorld.clone();
	const corner = api.camera.position.clone();
	let n = 0;
	root.traverse((o) => {
		const id = n++;
		if (!o.isMesh || !shown(o) || !o.geometry?.getAttribute?.("position") || o.geometry.isInstancedBufferGeometry) return;
		const shader = o.material?.vertexShader ?? "";
		const ride = /swell\\(mid\\.xz, (rough\\(\\)|[0-9.]+)\\)/.exec(shader);
		const rough = Math.min(1, Math.max(0, (calm - 1) / 3)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, (calm - 1) / 3)));
		const value = (text) => (text === "rough()" ? rough : text === "(.15 + .85 * rough())" ? 0.15 + 0.85 * rough : Number(text));
		const many = shader.includes("vec3 mid = m[3].xyz;");
		const sub = shader.includes("clamp(1. + mid.y * 2.5");
		const kind = !o.material?.vertexShader ? "basic" : ride ? (many ? "many" : "ride") : shader.includes("uRide") ? "swim" : shader.includes("vec3 s = swell(w.xz") ? "draped" : "still";
		const lean = ride ? value(/vec2 slope = s\\.yz \\* (\\(\\.15 \\+ \\.85 \\* rough\\(\\)\\)|rough\\(\\)|[0-9.]+)/.exec(shader)?.[1] ?? "0") : 0;
		const pos = o.geometry.getAttribute("position");
		const anchor = shader.includes("attribute vec4 aRide") ? o.geometry.getAttribute("aRide") : null;
		const step = Math.max(1, Math.floor(pos.count / 240));
		// A mote drifting in the water (shapes.ts \`rooted\` with drift), kept under the surface.
		const drifts = shader.includes("w.xyz += vec3(sin(uTime * .31");
		// What is kept under the surface (shapes.ts \`keptUnder\`, and drifting motes), and by how much.
		const keptAt = /w\\.y = min\\(w\\.y, swell\\(w\\.xz, 1\\.\\)\\.x - ([0-9.]+)\\)/.exec(shader);
		const kept = keptAt ? Number(keptAt[1]) : null;
		// Laid over the swell point by point (shapes.ts \`vertexDraped\`): each point lifted by the sea under it.
		const drapedAt = /vec3 s = swell\\(w\\.xz, (rough\\(\\)|[0-9.]+)\\)/.exec(shader);
		const draped = drapedAt ? value(drapedAt[1]) : null;
		const copies = o.isInstancedMesh ? o.count : 1;
		const each = m.clone();
		const chop = ride ? value(ride[1]) : 0;
		const e = 0.05;
		const lift = (mx, mz, share) => [swell(mx, mz, chop) * share, ((swell(mx + e, mz, chop) - swell(mx - e, mz, chop)) / (2 * e)) * share, ((swell(mx, mz + e, chop) - swell(mx, mz - e, chop)) / (2 * e)) * share];
		const at = corner.clone();
		for (let i = 0; i < copies && i < 600; i++) {
			m.copy(o.matrixWorld);
			if (o.isInstancedMesh) { o.getMatrixAt(i, each); m.multiply(each); }
			const mid = corner.clone().setFromMatrixPosition(many || drifts ? m : o.matrixWorld);
			// A sub rides less of the swell the deeper it is (boat.ts \`subRide\`); before that was kept above every trough, only the first of these.
			const held = shader.includes("max(clamp(1. + mid.y * 2.5") ? Math.min(1, Math.max(0, 1 - (-mid.y - 0.32) / Math.max(calm * 0.82, 0.01))) : 0;
			const share = sub ? Math.max(Math.min(1, Math.max(0, 1 + mid.y * 2.5)), held) : 1;
			const [sx, gx, gz] = ride && !anchor ? lift(mid.x, mid.z, share) : [0, 0, 0];
			let [over, under, lo, hi] = [-Infinity, Infinity, Infinity, -Infinity];
			let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
			for (let v = 0; v < pos.count; v += step) {
				corner.fromBufferAttribute(pos, v).applyMatrix4(m);
				let y = corner.y + sx + lean * (gx * (corner.x - mid.x) + gz * (corner.z - mid.z));
				if (anchor) {
					at.set(anchor.getX(v), anchor.getY(v), anchor.getZ(v)).applyMatrix4(m);
					const [ax, agx, agz] = lift(at.x, at.z, anchor.getW(v));
					y = corner.y + ax + lean * (agx * (corner.x - at.x) + agz * (corner.z - at.z));
				}
				if (draped !== null) y = corner.y + swell(corner.x, corner.z, draped);
				if (drifts) {
					const foot = mid;
					corner.x += Math.sin(time * 0.31 + foot.z * 3) * 0.12;
					corner.z += Math.cos(time * 0.27 + foot.x * 3) * 0.12;
					y += Math.sin(time * 0.23 + foot.x * 2) * 0.06;
				}
				if (kept !== null) y = Math.min(y, swell(corner.x, corner.z, 1) - kept);
				const d = y - swell(corner.x, corner.z, 1);
				over = Math.max(over, d); under = Math.min(under, d); lo = Math.min(lo, y); hi = Math.max(hi, y);
				x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); z0 = Math.min(z0, corner.z); z1 = Math.max(z1, corner.z);
			}
			if (x1 - x0 > 40 || z1 - z0 > 40 || !Number.isFinite(lo)) continue;
			if (over < -6 || under > 4) continue;
			const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
			const sea = swell(x, z, 1);
			rows.push({ key: o.uuid + ":" + i, mesh: id, name: o.name || (() => { for (let p = o.parent; p; p = p.parent) if (p.name) return p.name + ">"; return ""; })(), kind, chop: ride ? +chop.toFixed(2) : null, verts: pos.count, size: [+(x1 - x0).toFixed(2), +(hi - lo).toFixed(2), +(z1 - z0).toFixed(2)], x: +x.toFixed(2), z: +z.toFixed(2), y: +((hi + lo) / 2).toFixed(3), top: +over.toFixed(3), bottom: +under.toFixed(3), sea: +sea.toFixed(3) });
		}
	});
	return { time, calm, rows };
})()`;

export const probe = async (game) => JSON.parse(await game.page.eval(`JSON.stringify(${PROBE})`));
