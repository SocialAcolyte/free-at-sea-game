/** Three's bundled meshoptimizer simplifier ships without types: only what `sculpt.ts` uses of it. */
declare module "three/examples/jsm/libs/meshopt_simplifier.module.js" {
	export const MeshoptSimplifier: {
		ready: Promise<void>;
		supported: boolean;
		/** Returns the kept indices and the error reached, relative to the mesh's size. */
		simplify(indices: Uint32Array, positions: Float32Array, stride: number, targetIndexCount: number, targetError: number, flags?: string[]): [Uint32Array, number];
	};
}
