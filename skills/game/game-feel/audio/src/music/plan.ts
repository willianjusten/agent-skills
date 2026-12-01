import { createSeededRandom } from '../math.ts'
import type { SoundEventTable } from '../mixer/sound-events.ts'

/** One note a step plays: a sound name from the pattern's table, optionally only some of the time. */
export type StepNote = string | { sound: string; /** Probability from 0 to 1, drawn from the seed; omit to always play. */ chance?: number; /** Linear gain on this note. */ gain?: number }
/** What a step holds: nothing, one note or several played together. */
export type StepEntry = StepNote | StepNote[] | undefined

export interface MusicLayer {
  name: string
  /** The layer sounds while the intensity is at or above this value, from 0 to 1. */
  minIntensity: number
  /** Steps before this layer repeats. Layers of unequal length realign only at their least common multiple. */
  lengthSteps: number
  /** Alternatives of `lengthSteps` entries each; a seeded draw picks one every time the layer comes round. */
  variants: StepEntry[][]
}

export interface MusicPattern {
  name: string
  bpm: number
  /** Sixteenth notes per bar. Intensity changes and fades are quantised to this. */
  stepsPerBar: number
  /** A looping pattern plays until stopped; a sting plays its longest layer once. */
  loop: boolean
  /** The mixer rows this pattern needs, built with `musicNote`. Merge them into the game's sound table. */
  sounds: SoundEventTable<string>
  layers: MusicLayer[]
}

export interface PlannedNote {
  layer: string
  sound: string
  /** Step within the bar. */
  step: number
  /** Linear gain: the layer's fade level at that step times the note's own gain. */
  gain: number
}

export interface BarPlan {
  notes: PlannedNote[]
  /** Layer levels after this bar, in layer order; pass them as `fromLevels` for the next bar. */
  endLevels: number[]
}

export const STEPS_PER_BEAT = 4
const SECONDS_PER_MINUTE = 60

export function stepSeconds(pattern: MusicPattern): number {
  return SECONDS_PER_MINUTE / pattern.bpm / STEPS_PER_BEAT
}

/** Steps a non-looping pattern plays: its longest layer once. Infinity for a loop. */
export function patternLengthSteps(pattern: MusicPattern): number {
  return pattern.loop ? Infinity : Math.max(...pattern.layers.map((layer) => layer.lengthSteps))
}

export function targetLevel(layer: MusicLayer, intensity: number): number {
  return intensity >= layer.minIntensity ? 1 : 0
}

/** A stable integer from a seed and two counters, so a draw never depends on the order bars are planned in. */
function drawSeed(seed: number, layerIndex: number, counter: number): number {
  return (Math.imul(seed | 0, 73856093) ^ Math.imul(layerIndex + 1, 19349663) ^ Math.imul(counter + 1, 83492791)) | 0
}

function entryNotes(entry: StepEntry): StepNote[] {
  if (entry === undefined) return []
  return Array.isArray(entry) ? entry : [entry]
}

export interface PlanBarOptions {
  seed: number
  bar: number
  /** Where each layer's level stood at the start of the bar. */
  fromLevels: number[]
  intensity: number
}

/**
 * Plans every note of one bar. A layer whose gate changed fades from its old level to its new one across the bar,
 * so intensity only ever takes effect on a bar line. Pure: the same inputs give the same notes.
 */
export function planBar(pattern: MusicPattern, { seed, bar, fromLevels, intensity }: PlanBarOptions): BarPlan {
  const lengthSteps = patternLengthSteps(pattern)
  const notes: PlannedNote[] = []
  const endLevels = pattern.layers.map((layer, layerIndex) => {
    const fromLevel = fromLevels[layerIndex]!
    const toLevel = targetLevel(layer, intensity)
    for (let step = 0; step < pattern.stepsPerBar; step++) {
      const globalStep = bar * pattern.stepsPerBar + step
      if (globalStep >= lengthSteps) break
      const level = fromLevel + ((toLevel - fromLevel) * step) / pattern.stepsPerBar
      if (level <= 0) continue
      const cycle = Math.floor(globalStep / layer.lengthSteps)
      const variantIndex = Math.floor(createSeededRandom(drawSeed(seed, layerIndex, -cycle - 1))() * layer.variants.length)
      const stepsIntoCycle = globalStep % layer.lengthSteps
      for (const note of entryNotes(layer.variants[variantIndex]![stepsIntoCycle])) {
        const { sound, chance = 1, gain = 1 } = typeof note === 'string' ? { sound: note } : note
        if (chance < 1 && createSeededRandom(drawSeed(seed, layerIndex, globalStep))() >= chance) continue
        notes.push({ layer: layer.name, sound, step, gain: level * gain })
      }
    }
    return toLevel
  })
  return { notes, endLevels }
}

/** Levels a pattern starts from: every layer already at its gate, so the first bar does not fade in. */
export function initialLevels(pattern: MusicPattern, intensity: number): number[] {
  return pattern.layers.map((layer) => targetLevel(layer, intensity))
}
