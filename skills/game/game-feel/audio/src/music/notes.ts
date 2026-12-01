import type { FilterSpec, SoundRecipe, ToneShape } from '../synth/recipe.ts'
import type { BusName, SoundEvent } from '../mixer/sound-events.ts'

const SEMITONES: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }
const A4_HZ = 440
const A4_SEMITONES_FROM_C0 = 57
const SEMITONES_PER_OCTAVE = 12

/** Frequency of a note name such as `A1` or `F#4`, in equal temperament with A4 at 440 Hz. */
export function noteHz(note: string): number {
  const match = /^([A-G]#?)(-?\d)$/.exec(note)
  if (!match) throw new Error(`Not a note name: ${note}`)
  const semitonesFromC0 = SEMITONES[match[1]!]! + Number(match[2]) * SEMITONES_PER_OCTAVE
  return A4_HZ * 2 ** ((semitonesFromC0 - A4_SEMITONES_FROM_C0) / SEMITONES_PER_OCTAVE)
}

export interface MusicNoteOptions {
  shape: ToneShape
  hz: number
  durationSeconds: number
  filter?: FilterSpec
  attackSeconds?: number
  /** Peak in dBFS at the bus input. */
  peakDbfs: number
  bus?: BusName
  maxVoices?: number
  duckDb?: number
  duckMs?: number
}

/** A mixer row for one music note: a single tone that decays over its duration, on the music bus unless told otherwise. */
export function musicNote({ shape, hz, durationSeconds, filter, attackSeconds, peakDbfs, bus = 'music', maxVoices = 4, duckDb = 0, duckMs = 0 }: MusicNoteOptions): SoundEvent {
  const recipe: SoundRecipe = { layers: [{ type: 'tone', shape, fromHz: hz, durationSeconds, gain: 1, attackSeconds, filter }] }
  return { recipe, bus, priority: 2, cooldownMs: 0, maxVoices, duckDb, duckMs, pitchVarianceCents: 0, targetPeakDbfs: peakDbfs }
}

/** A mixer row for one filtered noise hit: a hat, a snare body or a sweep. */
export function musicNoise({ durationSeconds, filter, attackSeconds, peakDbfs, bus = 'music', maxVoices = 4 }: Pick<MusicNoteOptions, 'durationSeconds' | 'filter' | 'attackSeconds' | 'peakDbfs' | 'bus' | 'maxVoices'>): SoundEvent {
  return { recipe: { layers: [{ type: 'noise', durationSeconds, gain: 1, attackSeconds, filter }] }, bus, priority: 2, cooldownMs: 0, maxVoices, duckDb: 0, duckMs: 0, pitchVarianceCents: 0, targetPeakDbfs: peakDbfs }
}
