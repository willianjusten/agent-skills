import { describe, expect, it } from 'vitest'
import { asAudioContext, FakeAudioContext } from '../testing/fake-audio-context.ts'
import { createMixer } from '../mixer/mixer.ts'
import { renderRecipeSamples } from './recipe-render.ts'
import { decibelsToGain, recipeNominalPeak, type SoundRecipe } from './recipe.ts'
import { measureSamples } from '../analysis/measure.ts'
import { defineSoundEvents } from '../mixer/sound-events.ts'
import { SOUND_RECIPES, STARTER_SOUND_EVENTS, type StarterSoundName } from './sound-recipes.ts'
import { scheduleRecipe } from './synth.ts'
import { JSFXR_PRESET_SEEDS, zzfxParameters } from './zzfx/fields.ts'

const recipeNames = Object.keys(SOUND_RECIPES) as StarterSoundName[]
const SEED = 7
/** The analytic peak is an upper bound (layers rarely peak together), so a render may sit well below it but never above. */
const PEAK_TOLERANCE_DB = 1
const FLOOR_BELOW_TARGET_DB = 24

describe('starter recipes', () => {
  it('ships twenty', () => {
    expect(recipeNames).toHaveLength(20)
  })

  it.each(recipeNames)('%s renders offline without errors, finite, audible and under its target peak', (name) => {
    const event = STARTER_SOUND_EVENTS[name]
    const gain = decibelsToGain(event.targetPeakDbfs) / recipeNominalPeak(event.recipe)
    const samples = renderRecipeSamples(event.recipe, { seed: SEED, gain })
    expect(samples.length).toBeGreaterThan(0)
    expect(samples.every(Number.isFinite)).toBe(true)
    const { peakDbfs } = measureSamples(samples, 44100)
    expect(peakDbfs).toBeLessThanOrEqual(event.targetPeakDbfs + PEAK_TOLERANCE_DB)
    expect(peakDbfs).toBeGreaterThan(event.targetPeakDbfs - FLOOR_BELOW_TARGET_DB)
  })

  it.each(recipeNames)('%s schedules onto an audio context and plays through the mixer', (name) => {
    const context = new FakeAudioContext()
    const mixer = createMixer(asAudioContext(context), { sounds: STARTER_SOUND_EVENTS, seed: SEED })
    expect(mixer.play(name).status).toBe('played')
    const sources = [...context.ofKind('oscillator'), ...context.ofKind('bufferSource')]
    expect(sources.length).toBeGreaterThan(0)
    expect(sources.every((source) => source.startedAt !== undefined)).toBe(true)
  })

  it('renders the same samples for the same seed', () => {
    const first = renderRecipeSamples(SOUND_RECIPES.explosion, { seed: SEED })
    const second = renderRecipeSamples(SOUND_RECIPES.explosion, { seed: SEED })
    const other = renderRecipeSamples(SOUND_RECIPES.explosion, { seed: SEED + 1 })
    expect(first).toEqual(second)
    expect(first).not.toEqual(other)
  })

  it('raises the rendered pitch with the pitch ratio', () => {
    const zeroCrossings = (samples: Float32Array) => samples.reduce((count, sample, index) => count + (index > 0 && sample >= 0 !== samples[index - 1]! >= 0 ? 1 : 0), 0)
    const steady: SoundRecipe = { layers: [{ type: 'tone', shape: 'sine', fromHz: 440, durationSeconds: 0.5, gain: 1 }] }
    const base = zeroCrossings(renderRecipeSamples(steady, { seed: 1 }))
    const octaveUp = zeroCrossings(renderRecipeSamples(steady, { seed: 1, pitchRatio: 2 }))
    expect(octaveUp / base).toBeCloseTo(2, 1)
  })
})

describe('scheduleRecipe', () => {
  it('starts every layer at the start time plus its offset and reports the end time', () => {
    const context = new FakeAudioContext()
    const scheduled = scheduleRecipe(asAudioContext(context), asAudioContext(context).destination, SOUND_RECIPES.pickup, { startTime: 1, seed: 1 })
    expect(context.ofKind('oscillator').map((node) => node.startedAt)).toEqual([1, 1.07])
    expect(scheduled.endTime).toBeCloseTo(1.17)
  })
})

describe('sound event table', () => {
  it('rejects a target peak above full scale', () => {
    expect(() => defineSoundEvents({ loud: { ...STARTER_SOUND_EVENTS.hit, targetPeakDbfs: 3 } })).toThrow(/full scale/)
  })
})

describe('zzfx fields', () => {
  it('turns named fields into ZzFX\'s positional parameters with randomness off', () => {
    const parameters = zzfxParameters({ frequency: 180, release: 0.1, slide: -60 })
    expect(parameters).toHaveLength(21)
    expect(parameters.slice(0, 6)).toEqual([1, 0, 180, 0, 0, 0.1])
    expect(parameters[8]).toBe(-60)
  })

  it('ships jsfxr-derived preset seeds as named fields', () => {
    expect(Object.keys(JSFXR_PRESET_SEEDS)).toContain('pickupCoin')
    expect(zzfxParameters(JSFXR_PRESET_SEEDS.laserShoot)[6]).toBe(2)
  })
})

describe('recipe distortion', () => {
  const powerChord: SoundRecipe = {
    layers: [
      { type: 'tone', shape: 'square', fromHz: 110, durationSeconds: 0.2, gain: 0.5 },
      { type: 'tone', shape: 'square', fromHz: 165, durationSeconds: 0.2, gain: 0.5 },
    ],
  }
  const fuzzed: SoundRecipe = { ...powerChord, distortion: { drive: 8, cabinetHz: 4000 } }

  it('routes every layer through one clipper and the cabinet before the destination', () => {
    const context = new FakeAudioContext()
    scheduleRecipe(asAudioContext(context), context.destination as unknown as AudioNode, fuzzed, { startTime: 0, seed: 1 })
    const shaper = context.nodes.find((node) => node.kind === 'waveShaper')!
    expect(shaper.curve?.length).toBeGreaterThan(0)
    expect(shaper.oversample).toBe('4x')
    const cabinet = shaper.connections[0]!
    expect(cabinet.kind).toBe('filter')
    expect(cabinet.connections[0]).toBe(context.destination)
    const envelopes = context.nodes.filter((node) => node.kind === 'gain' && node.connections.includes(shaper))
    expect(envelopes).toHaveLength(2)
  })

  it('keeps the nominal peak and fills the waveform in the offline render', () => {
    const clean = renderRecipeSamples(powerChord, { seed: 1 })
    const dirty = renderRecipeSamples({ ...powerChord, distortion: { drive: 8 } }, { seed: 1 })
    const peakOf = (samples: Float32Array) => samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0)
    const rmsOf = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length)
    expect(peakOf(dirty)).toBeLessThanOrEqual(recipeNominalPeak(powerChord) + 1e-6)
    expect(rmsOf(dirty)).toBeGreaterThan(rmsOf(clean) * 1.2)
  })

  it('applies the play gain after the clipper, so a quieter play is the same tone, scaled', () => {
    const full = renderRecipeSamples(fuzzed, { seed: 1 })
    const half = renderRecipeSamples(fuzzed, { seed: 1, gain: 0.5 })
    expect(half[400]).toBeCloseTo(full[400]! * 0.5, 6)
  })
})
