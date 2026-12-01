/**
 * A sound recipe is plain data: layers of tones and filtered noise. The same recipe plays on a live or an offline
 * audio context (`scheduleRecipe`) and renders to samples with no audio context at all (`renderRecipeSamples`).
 * Every layer gain is a fraction of the recipe's peak, so a recipe's nominal peak is the sum of its layer gains.
 */
export type ToneShape = 'sine' | 'square' | 'sawtooth' | 'triangle'
export type FilterKind = 'lowpass' | 'bandpass' | 'highpass'

export interface FilterSpec {
  kind: FilterKind
  /** Cutoff or centre frequency in Hz at the start of the layer. */
  fromHz: number
  /** Frequency at the end of the layer; omit for a fixed filter. The sweep is exponential. */
  toHz?: number
  q?: number
}

export interface ToneLayer {
  type: 'tone'
  shape: ToneShape
  fromHz: number
  /** Frequency at the end of the layer; omit for a steady pitch. The sweep is exponential. */
  toHz?: number
  /** Seconds after the recipe starts. */
  startSeconds?: number
  durationSeconds: number
  gain: number
  attackSeconds?: number
  filter?: FilterSpec
  /** Pulses the layer gain at this rate. */
  tremoloHz?: number
}

export interface NoiseLayer {
  type: 'noise'
  startSeconds?: number
  durationSeconds: number
  gain: number
  attackSeconds?: number
  filter?: FilterSpec
}

export type SoundLayer = ToneLayer | NoiseLayer

/**
 * A soft clipper on the sum of every layer, then a lowpass like a guitar cabinet: two square layers a fifth apart become
 * a fuzz power chord, because the clipper mixes them into each other. Applied after the layers and before the play's gain.
 */
export interface Distortion {
  /** Gain into the clipper: about 2 is a crunch, 8 and up a fuzz. */
  drive: number
  /** Cutoff of the cabinet lowpass after the clipper, in Hz; omit for none. */
  cabinetHz?: number
}

export interface SoundRecipe {
  layers: SoundLayer[]
  distortion?: Distortion
}

/** The clipper's curve: tanh, scaled so full scale in is full scale out, so the recipe's nominal peak still holds. */
export function clipSample(sample: number, drive: number): number {
  return Math.tanh(drive * sample) / Math.tanh(drive)
}

export const DEFAULT_ATTACK_SECONDS = 0.003
/** The level an exponential decay reaches at the end of a layer; it cannot reach zero. */
export const DECAY_FLOOR = 0.0001

export function layerEndSeconds(layer: SoundLayer): number {
  return (layer.startSeconds ?? 0) + layer.durationSeconds
}

export function recipeDurationSeconds(recipe: SoundRecipe): number {
  return Math.max(...recipe.layers.map(layerEndSeconds))
}

/** The most the recipe can reach, as a linear amplitude: layers are assumed to peak together. */
export function recipeNominalPeak(recipe: SoundRecipe): number {
  return recipe.layers.reduce((sum, layer) => sum + layer.gain, 0)
}

export function decibelsToGain(decibels: number): number {
  return 10 ** (decibels / 20)
}

export function gainToDecibels(gain: number): number {
  return gain <= 0 ? -Infinity : 20 * Math.log10(gain)
}

/** Notes played one after another as tone layers, each `stepSeconds` apart. */
export function arpeggio(
  frequenciesHz: number[],
  { shape, stepSeconds, noteSeconds = stepSeconds, gain, filter }: { shape: ToneShape; stepSeconds: number; noteSeconds?: number; gain: number; filter?: FilterSpec },
): ToneLayer[] {
  return frequenciesHz.map((fromHz, index) => ({ type: 'tone', shape, fromHz, startSeconds: index * stepSeconds, durationSeconds: noteSeconds, gain, filter }))
}
