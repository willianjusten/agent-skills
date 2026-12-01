/** A recording stand-in for an audio context, for tests that check how the mixer wires and drives the graph. */
export interface ParamCall {
  method: string
  args: number[]
}

export class FakeParam {
  value = 0
  readonly calls: ParamCall[] = []
  private record(method: string, args: number[]) {
    this.calls.push({ method, args })
    return this
  }
  setValueAtTime(value: number, time: number) {
    return this.record('setValueAtTime', [value, time])
  }
  linearRampToValueAtTime(value: number, time: number) {
    return this.record('linearRampToValueAtTime', [value, time])
  }
  exponentialRampToValueAtTime(value: number, time: number) {
    return this.record('exponentialRampToValueAtTime', [value, time])
  }
  setTargetAtTime(target: number, time: number, timeConstant: number) {
    return this.record('setTargetAtTime', [target, time, timeConstant])
  }
  cancelScheduledValues(time: number) {
    return this.record('cancelScheduledValues', [time])
  }
}

export class FakeNode {
  readonly connections: FakeNode[] = []
  readonly gain = new FakeParam()
  readonly frequency = new FakeParam()
  readonly Q = new FakeParam()
  readonly threshold = new FakeParam()
  readonly knee = new FakeParam()
  readonly ratio = new FakeParam()
  readonly attack = new FakeParam()
  readonly release = new FakeParam()
  type = ''
  reduction = 0
  buffer: unknown
  curve: Float32Array | null = null
  oversample = 'none'
  startedAt: number | undefined
  stoppedAt: number | undefined
  readonly kind: string
  constructor(kind: string) {
    this.kind = kind
  }
  connect(target: FakeNode) {
    this.connections.push(target)
    return target
  }
  start(time: number) {
    this.startedAt = time
  }
  stop(time: number) {
    this.stoppedAt = time
  }
}

export class FakeAudioContext {
  currentTime = 0
  sampleRate = 44100
  resumed = false
  readonly destination = new FakeNode('destination')
  readonly nodes: FakeNode[] = []
  private create(kind: string) {
    const node = new FakeNode(kind)
    this.nodes.push(node)
    return node
  }
  createGain() {
    return this.create('gain')
  }
  createDynamicsCompressor() {
    return this.create('compressor')
  }
  createOscillator() {
    return this.create('oscillator')
  }
  createBiquadFilter() {
    return this.create('filter')
  }
  createWaveShaper() {
    return this.create('waveShaper')
  }
  createBufferSource() {
    return this.create('bufferSource')
  }
  createBuffer(_channels: number, length: number) {
    const data = new Float32Array(length)
    return { getChannelData: () => data }
  }
  resume() {
    this.resumed = true
    return Promise.resolve()
  }
  ofKind(kind: string) {
    return this.nodes.filter((node) => node.kind === kind)
  }
}

/** The one place the fake is passed off as a real context. */
export function asAudioContext(fake: FakeAudioContext): AudioContext {
  return fake as unknown as AudioContext
}
