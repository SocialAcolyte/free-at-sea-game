/**
 * One loudness for everything the game plays. The game's audio has a mute and no level of its own, so every sound on
 * its way to the speakers is passed through one gain here. When the audio gains a level of its own, this file goes.
 */
const masters = new Map<BaseAudioContext, GainNode>();
const ours = new WeakSet<AudioNode>();
let level = 1;

if (typeof AudioNode !== "undefined") {
	const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => unknown;
	AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
		const [to] = args;
		if (to instanceof AudioDestinationNode && !ours.has(this)) {
			let master = masters.get(this.context);
			if (!master) {
				master = this.context.createGain();
				master.gain.value = level;
				ours.add(master);
				masters.set(this.context, master);
				connect.call(master, this.context.destination);
			}
			return connect.call(this, master, ...args.slice(1));
		}
		return connect.apply(this, args);
	} as typeof AudioNode.prototype.connect;
}

/** 0 is silent, 1 is as the game was mixed. */
export const setVolume = (value: number) => {
	level = Math.min(1, Math.max(0, value));
	for (const [ctx, master] of masters) master.gain.setTargetAtTime(level, ctx.currentTime, 0.05);
};
