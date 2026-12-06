/** A Web Audio context that makes no sound: it keeps every node it hands out and every time it is asked to schedule. */
export interface Automation {
	kind: "set" | "linear" | "exponential" | "target";
	value: number;
	time: number;
	asked: number;
}

export class FakeParam {
	events: Automation[] = [];
	constructor(
		private readonly ctx: FakeContext,
		public value = 0,
	) {}
	private add(kind: Automation["kind"], value: number, time: number) {
		this.events.push({ kind, value, time, asked: this.ctx.currentTime });
		return this;
	}
	setValueAtTime(value: number, time: number) {
		return this.add("set", value, time);
	}
	linearRampToValueAtTime(value: number, time: number) {
		return this.add("linear", value, time);
	}
	exponentialRampToValueAtTime(value: number, time: number) {
		if (value <= 0) throw new RangeError("an exponential ramp cannot reach 0");
		return this.add("exponential", value, time);
	}
	setTargetAtTime(value: number, time: number) {
		return this.add("target", value, time);
	}
	cancelScheduledValues(time: number) {
		this.events = this.events.filter((e) => e.time < time);
		return this;
	}
}

export class FakeNode {
	outputs: unknown[] = [];
	constructor(protected readonly ctx: FakeContext) {}
	connect<T>(to: T): T {
		this.outputs.push(to);
		return to;
	}
	disconnect() {
		this.outputs = [];
	}
}

export class FakeGain extends FakeNode {
	gain = new FakeParam(this.ctx, 1);
}

export class FakeSource extends FakeNode {
	type = "sine";
	buffer: unknown = null;
	frequency = new FakeParam(this.ctx, 440);
	detune = new FakeParam(this.ctx, 0);
	startAt: number | undefined;
	startAsked = 0;
	stopAt: number | undefined;
	start(at = 0) {
		this.startAt = at;
		this.startAsked = this.ctx.currentTime;
	}
	stop(at = 0) {
		if (this.startAt === undefined) throw new Error("stopped before it was started");
		this.stopAt = at;
	}
}

/** A node placed in the world: where it is, and how it falls off with distance. */
export class FakePanner extends FakeNode {
	panningModel = "equalpower";
	distanceModel = "inverse";
	refDistance = 1;
	maxDistance = 10000;
	rolloffFactor = 1;
	positionX = new FakeParam(this.ctx, 0);
	positionY = new FakeParam(this.ctx, 0);
	positionZ = new FakeParam(this.ctx, 0);
}

export class FakeContext {
	currentTime = 0;
	sampleRate = 8000;
	state: "running" | "suspended" | "interrupted" = "running";
	onstatechange: (() => void) | null = null;
	gains: FakeGain[] = [];
	sources: FakeSource[] = [];
	params: FakeParam[] = [];
	panners: FakePanner[] = [];
	filters: (FakeNode & { type: string; frequency: FakeParam; Q: FakeParam })[] = [];
	destination = new FakeNode(this);
	listener = Object.fromEntries(["positionX", "positionY", "positionZ", "forwardX", "forwardY", "forwardZ", "upX", "upY", "upZ"].map((name) => [name, new FakeParam(this, 0)])) as Record<string, FakeParam>;
	convolver = Object.assign(new FakeNode(this), { buffer: null as unknown, set: 0 });
	limiter = Object.assign(new FakeNode(this), { threshold: new FakeParam(this, -24), knee: new FakeParam(this, 30), ratio: new FakeParam(this, 12), attack: new FakeParam(this, 0.003), release: new FakeParam(this, 0.25) });
	/** As a browser does when a call comes in, or a tab takes the sound: the context stops without being asked. */
	interrupt(state: "suspended" | "interrupted" = "interrupted") {
		this.state = state;
		this.onstatechange?.();
	}
	resume() {
		this.state = "running";
		this.onstatechange?.();
		return Promise.resolve();
	}
	suspend() {
		this.state = "suspended";
		this.onstatechange?.();
		return Promise.resolve();
	}
	createDynamicsCompressor() {
		return this.limiter;
	}
	createConvolver() {
		return this.convolver;
	}
	createPanner() {
		const p = new FakePanner(this);
		this.panners.push(p);
		return p;
	}
	createDelay() {
		return Object.assign(new FakeNode(this), { delayTime: new FakeParam(this, 0) });
	}
	createAnalyser() {
		return Object.assign(new FakeNode(this), { fftSize: 2048, getFloatTimeDomainData: () => {} });
	}
	createGain() {
		const g = new FakeGain(this);
		this.gains.push(g);
		this.params.push(g.gain);
		return g;
	}
	createOscillator() {
		const s = new FakeSource(this);
		this.sources.push(s);
		this.params.push(s.frequency, s.detune);
		return s;
	}
	createBufferSource() {
		return this.createOscillator();
	}
	createBiquadFilter() {
		const f = Object.assign(new FakeNode(this), { type: "lowpass", frequency: new FakeParam(this, 350), Q: new FakeParam(this, 1), gain: new FakeParam(this, 0) });
		this.params.push(f.frequency, f.Q);
		this.filters.push(f);
		return f;
	}
	createStereoPanner() {
		return Object.assign(new FakeNode(this), { pan: new FakeParam(this, 0) });
	}
	createBuffer(_channels: number, length: number) {
		const data = new Float32Array(length);
		return { length, duration: length / this.sampleRate, getChannelData: () => data };
	}
}
