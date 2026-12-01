import { createSeededRandom } from '../math.ts'
import { clipSample, DECAY_FLOOR, DEFAULT_ATTACK_SECONDS, layerEndSeconds, type Distortion, type FilterSpec, type NoiseLayer, type SoundRecipe, type ToneLayer } from './recipe.ts'

/** What a scheduled sound hands back so the mixer can cut it short. */
export interface ScheduledSound {
  endTime: number
  /** Fades the sound out from `time` and stops its sources. */
  stop(time: number): void
}

const STOP_FADE_SECONDS = 0.02
const FILTER_DEFAULT_Q = 0.7
const SEED_SCALE = 0x7fffffff

/** Rises to `peak` over the attack, then decays exponentially to the floor by `startTime + durationSeconds`. */
export function applyEnvelope(param: AudioParam, startTime: number, durationSeconds: number, peak: number, attackSeconds = DEFAULT_ATTACK_SECONDS): void {
  const attackEnd = startTime + Math.min(attackSeconds, durationSeconds)
  param.setValueAtTime(DECAY_FLOOR, startTime)
  param.linearRampToValueAtTime(peak, attackEnd)
  param.exponentialRampToValueAtTime(DECAY_FLOOR, startTime + durationSeconds)
}

function applyFilter(context: BaseAudioContext, source: AudioNode, spec: FilterSpec, startTime: number, durationSeconds: number): AudioNode {
  const filter = context.createBiquadFilter()
  filter.type = spec.kind
  filter.Q.value = spec.q ?? FILTER_DEFAULT_Q
  filter.frequency.setValueAtTime(spec.fromHz, startTime)
  if (spec.toHz !== undefined) filter.frequency.exponentialRampToValueAtTime(spec.toHz, startTime + durationSeconds)
  source.connect(filter)
  return filter
}

/** One oscillator with an optional pitch sweep, filter and envelope, started at `startTime`. `pitchRatio` scales every frequency. */
export function tone(context: BaseAudioContext, destination: AudioNode, layer: ToneLayer, startTime: number, pitchRatio = 1): ScheduledSound {
  const layerStart = startTime + (layer.startSeconds ?? 0)
  const oscillator = context.createOscillator()
  oscillator.type = layer.shape
  oscillator.frequency.setValueAtTime(layer.fromHz * pitchRatio, layerStart)
  if (layer.toHz !== undefined) oscillator.frequency.exponentialRampToValueAtTime(layer.toHz * pitchRatio, layerStart + layer.durationSeconds)
  const envelope = context.createGain()
  applyEnvelope(envelope.gain, layerStart, layer.durationSeconds, layer.gain, layer.attackSeconds)
  let output: AudioNode = oscillator
  if (layer.filter) output = applyFilter(context, output, layer.filter, layerStart, layer.durationSeconds)
  output.connect(envelope)
  if (layer.tremoloHz) {
    const pulse = context.createGain()
    const lfo = context.createOscillator()
    const lfoDepth = context.createGain()
    lfo.frequency.value = layer.tremoloHz
    lfoDepth.gain.value = 0.5
    pulse.gain.value = 0.5
    lfo.connect(lfoDepth).connect(pulse.gain)
    envelope.connect(pulse).connect(destination)
    lfo.start(layerStart)
    lfo.stop(layerStart + layer.durationSeconds)
  } else envelope.connect(destination)
  oscillator.start(layerStart)
  const endTime = layerStart + layer.durationSeconds
  oscillator.stop(endTime)
  return { endTime, stop: (time) => oscillator.stop(time + STOP_FADE_SECONDS) }
}

/** White noise from the seed, through an optional sweeping filter and an envelope, started at `startTime`. */
export function noiseBurst(context: BaseAudioContext, destination: AudioNode, layer: NoiseLayer, startTime: number, seed: number): ScheduledSound {
  const layerStart = startTime + (layer.startSeconds ?? 0)
  const random = createSeededRandom(seed)
  const length = Math.max(1, Math.ceil(layer.durationSeconds * context.sampleRate))
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const channel = buffer.getChannelData(0)
  for (let index = 0; index < length; index++) channel[index] = random() * 2 - 1
  const source = context.createBufferSource()
  source.buffer = buffer
  const envelope = context.createGain()
  applyEnvelope(envelope.gain, layerStart, layer.durationSeconds, layer.gain, layer.attackSeconds)
  const output = layer.filter ? applyFilter(context, source, layer.filter, layerStart, layer.durationSeconds) : source
  output.connect(envelope).connect(destination)
  source.start(layerStart)
  return { endTime: layerStart + layer.durationSeconds, stop: (time) => source.stop(time + STOP_FADE_SECONDS) }
}

export interface ScheduleOptions {
  startTime: number
  /** Seeds the noise layers; the same seed gives the same noise. */
  seed: number
  pitchRatio?: number
}

/** Points in the clipper's curve; the waveshaper interpolates between them. */
const CLIP_CURVE_POINTS = 2048

/** The clipper and cabinet in front of `destination`; layers connect to the returned input. */
function distortionInput(context: BaseAudioContext, destination: AudioNode, { drive, cabinetHz }: Distortion): AudioNode {
  const shaper = context.createWaveShaper()
  const curve = new Float32Array(CLIP_CURVE_POINTS)
  for (let index = 0; index < CLIP_CURVE_POINTS; index++) curve[index] = clipSample((index / (CLIP_CURVE_POINTS - 1)) * 2 - 1, drive)
  shaper.curve = curve
  // Clipping makes harmonics above Nyquist; oversampling keeps them from folding back as whine.
  shaper.oversample = '4x'
  if (cabinetHz === undefined) shaper.connect(destination)
  else {
    const cabinet = context.createBiquadFilter()
    cabinet.type = 'lowpass'
    cabinet.Q.value = FILTER_DEFAULT_Q
    cabinet.frequency.value = cabinetHz
    shaper.connect(cabinet).connect(destination)
  }
  return shaper
}

/** Schedules every layer of a recipe into `destination`. Works on a live or an offline context. */
export function scheduleRecipe(context: BaseAudioContext, destination: AudioNode, recipe: SoundRecipe, { startTime, seed, pitchRatio = 1 }: ScheduleOptions): ScheduledSound {
  const input = recipe.distortion ? distortionInput(context, destination, recipe.distortion) : destination
  const sounds = recipe.layers.map((layer, index) =>
    layer.type === 'tone' ? tone(context, input, layer, startTime, pitchRatio) : noiseBurst(context, input, layer, startTime, (seed + index * 7919) & SEED_SCALE),
  )
  return {
    endTime: startTime + Math.max(...recipe.layers.map(layerEndSeconds)),
    stop: (time) => sounds.forEach((sound) => sound.stop(time)),
  }
}
