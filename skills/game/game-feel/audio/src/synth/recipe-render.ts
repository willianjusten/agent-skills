import { createSeededRandom } from '../math.ts'
import { clipSample, DECAY_FLOOR, DEFAULT_ATTACK_SECONDS, recipeDurationSeconds, type FilterSpec, type SoundLayer, type SoundRecipe, type ToneShape } from './recipe.ts'

export const RENDER_SAMPLE_RATE = 44100
const FILTER_DEFAULT_Q = 0.7
const SEED_SCALE = 0x7fffffff

export interface RenderOptions {
  sampleRate?: number
  seed: number
  pitchRatio?: number
  /** Linear gain applied to the whole recipe. */
  gain?: number
}

function oscillatorSample(shape: ToneShape, phase: number): number {
  const cycle = phase - Math.floor(phase)
  if (shape === 'sine') return Math.sin(2 * Math.PI * cycle)
  if (shape === 'square') return cycle < 0.5 ? 1 : -1
  if (shape === 'sawtooth') return 2 * cycle - 1
  return 1 - 4 * Math.abs(cycle - 0.5)
}

/** Direct-form biquad with the coefficients of the Web Audio cookbook, so a render sounds like the live filter. */
function createBiquad(spec: FilterSpec, sampleRate: number) {
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  const quality = spec.q ?? FILTER_DEFAULT_Q
  return (input: number, frequencyHz: number): number => {
    const omega = (2 * Math.PI * Math.min(frequencyHz, sampleRate * 0.45)) / sampleRate
    const alpha = Math.sin(omega) / (2 * quality)
    const cosine = Math.cos(omega)
    const a0 = 1 + alpha
    let b0: number
    let b1: number
    let b2: number
    if (spec.kind === 'lowpass') {
      b0 = (1 - cosine) / 2
      b1 = 1 - cosine
      b2 = b0
    } else if (spec.kind === 'highpass') {
      b0 = (1 + cosine) / 2
      b1 = -(1 + cosine)
      b2 = b0
    } else {
      b0 = alpha
      b1 = 0
      b2 = -alpha
    }
    const output = (b0 * input + b1 * x1 + b2 * x2 - -2 * cosine * y1 - (1 - alpha) * y2) / a0
    x2 = x1
    x1 = input
    y2 = y1
    y1 = output
    return output
  }
}

function sweep(fromHz: number, toHz: number | undefined, progress: number): number {
  return toHz === undefined ? fromHz : fromHz * (toHz / fromHz) ** progress
}

function envelopeAt(secondsIn: number, durationSeconds: number, peak: number, attackSeconds: number): number {
  const attack = Math.min(attackSeconds, durationSeconds)
  if (secondsIn < attack) return peak * Math.max(secondsIn / attack, DECAY_FLOOR)
  const decayProgress = (secondsIn - attack) / Math.max(durationSeconds - attack, 1e-9)
  return peak * DECAY_FLOOR ** Math.min(1, decayProgress)
}

function renderLayer(layer: SoundLayer, output: Float32Array, sampleRate: number, pitchRatio: number, gain: number, seed: number) {
  const startSample = Math.round((layer.startSeconds ?? 0) * sampleRate)
  const length = Math.round(layer.durationSeconds * sampleRate)
  const random = createSeededRandom(seed)
  const biquad = layer.filter ? createBiquad(layer.filter, sampleRate) : undefined
  let phase = 0
  for (let index = 0; index < length && startSample + index < output.length; index++) {
    const secondsIn = index / sampleRate
    const progress = index / length
    let sample: number
    if (layer.type === 'tone') {
      phase += (sweep(layer.fromHz, layer.toHz, progress) * pitchRatio) / sampleRate
      sample = oscillatorSample(layer.shape, phase)
      if (layer.tremoloHz) sample *= 0.5 + 0.5 * Math.sin(2 * Math.PI * layer.tremoloHz * secondsIn)
    } else sample = random() * 2 - 1
    if (biquad && layer.filter) sample = biquad(sample, sweep(layer.filter.fromHz, layer.filter.toHz, progress))
    output[startSample + index]! += sample * envelopeAt(secondsIn, layer.durationSeconds, layer.gain, layer.attackSeconds ?? DEFAULT_ATTACK_SECONDS) * gain
  }
}

/**
 * Renders a recipe to mono samples with no audio context: a pure function of the recipe, the seed and the options.
 * It is the offline path for checks that run anywhere, including Node.
 */
export function renderRecipeSamples(recipe: SoundRecipe, { sampleRate = RENDER_SAMPLE_RATE, seed, pitchRatio = 1, gain = 1 }: RenderOptions): Float32Array {
  const output = new Float32Array(Math.ceil(recipeDurationSeconds(recipe) * sampleRate))
  const { distortion } = recipe
  // Distortion clips the layers' sum before the play's gain, as the live graph does.
  const layerGain = distortion ? 1 : gain
  recipe.layers.forEach((layer, index) => renderLayer(layer, output, sampleRate, pitchRatio, layerGain, (seed + index * 7919) & SEED_SCALE))
  if (distortion) {
    const cabinet = distortion.cabinetHz === undefined ? undefined : createBiquad({ kind: 'lowpass', fromHz: distortion.cabinetHz }, sampleRate)
    for (let index = 0; index < output.length; index++) {
      const clipped = clipSample(output[index]!, distortion.drive)
      output[index] = (cabinet && distortion.cabinetHz !== undefined ? cabinet(clipped, distortion.cabinetHz) : clipped) * gain
    }
  }
  return output
}