import { initialLevels, patternLengthSteps, planBar, stepSeconds, type MusicPattern } from './plan.ts'
import { MIXER_DEFAULTS } from '../mixer/mixer.ts'
import { decibelsToGain, recipeNominalPeak } from '../synth/recipe.ts'
import { renderRecipeSamples, RENDER_SAMPLE_RATE } from '../synth/recipe-render.ts'

export interface PatternRenderOptions {
  seed: number
  /** One intensity for the whole render, or a function of the bar number. */
  intensity: number | ((bar: number) => number)
  /** Bars to render; defaults to the whole pattern for a sting and is required for a loop. */
  bars?: number
  sampleRate?: number
}

/**
 * Renders a pattern to mono samples with no audio context, using the same plan the sequencer plays and the same
 * levels the mixer applies (event peak, note gain, bus level). It skips the compressor and ducking, so a peak
 * measured here is an upper bound on what the mixer outputs.
 */
export function renderPatternSamples(pattern: MusicPattern, { seed, intensity, bars, sampleRate = RENDER_SAMPLE_RATE }: PatternRenderOptions): Float32Array {
  const intensityAt = typeof intensity === 'function' ? intensity : () => intensity
  const lengthSteps = patternLengthSteps(pattern)
  const barCount = bars ?? Math.ceil(lengthSteps / pattern.stepsPerBar)
  if (!Number.isFinite(barCount)) throw new Error(`Pattern "${pattern.name}" loops: pass bars to render it`)
  const secondsPerStep = stepSeconds(pattern)
  const placed: { startSample: number; samples: Float32Array }[] = []
  let levels = initialLevels(pattern, intensityAt(0))
  let noteIndex = 0
  for (let bar = 0; bar < barCount; bar++) {
    const plan = planBar(pattern, { seed, bar, fromLevels: levels, intensity: intensityAt(bar) })
    levels = plan.endLevels
    for (const note of plan.notes) {
      const event = pattern.sounds[note.sound]!
      const gain = (decibelsToGain(event.targetPeakDbfs) / recipeNominalPeak(event.recipe)) * note.gain * decibelsToGain(MIXER_DEFAULTS.busLevelsDb[event.bus])
      const startSample = Math.round((bar * pattern.stepsPerBar + note.step) * secondsPerStep * sampleRate)
      placed.push({ startSample, samples: renderRecipeSamples(event.recipe, { seed: seed + noteIndex++, gain, sampleRate }) })
    }
  }
  const lastEnd = Math.max(Math.min(barCount * pattern.stepsPerBar, lengthSteps) * secondsPerStep * sampleRate, ...placed.map((note) => note.startSample + note.samples.length))
  const output = new Float32Array(Math.ceil(lastEnd))
  for (const { startSample, samples } of placed) for (let index = 0; index < samples.length; index++) output[startSample + index]! += samples[index]!
  return output
}

const greatestCommonDivisor = (first: number, second: number): number => (second === 0 ? first : greatestCommonDivisor(second, first % second))

/**
 * One steady-state cycle of a looping pattern as it would sound baked into a looping buffer: the second of two renders, with
 * the first cycle's tails and the tails past the end folded back onto the start. The cycle is the least common multiple of
 * the layer lengths, rounded up to whole bars. Feed it to `measureLoopSeam`.
 */
export function renderPatternLoop(pattern: MusicPattern, options: Omit<PatternRenderOptions, 'bars'>): { samples: Float32Array; sampleRate: number } {
  const sampleRate = options.sampleRate ?? RENDER_SAMPLE_RATE
  const cycleSteps = pattern.layers.reduce((common, layer) => (common * layer.lengthSteps) / greatestCommonDivisor(common, layer.lengthSteps), pattern.stepsPerBar)
  const cycleBars = cycleSteps / pattern.stepsPerBar
  const cycleSamples = Math.round(cycleSteps * stepSeconds(pattern) * sampleRate)
  const rendered = renderPatternSamples(pattern, { ...options, bars: cycleBars * 2 })
  const samples = new Float32Array(cycleSamples)
  for (let index = 0; index < cycleSamples; index++) samples[index] = (rendered[cycleSamples + index] ?? 0) + (rendered[2 * cycleSamples + index] ?? 0)
  return { samples, sampleRate }
}
