import { wrapPositive } from '../math.ts'
import type { MusicPattern } from '../music/plan.ts'
import { renderPatternLoop } from '../music/render.ts'

/** Three band levels at one moment: near 0 to 1, loud hits a little above. */
export interface Bands {
  /** Kick and bass. */
  low: number
  /** Snare, pads and lead body. */
  mid: number
  /** Hats, arpeggio edge and cymbals. */
  high: number
}

export interface BandAnalysisOptions {
  /** Analysis frames per second of song; 60 is one per display frame. */
  framesPerSecond: number
  /** Edges in Hz: low is below `lowEdgeHz`, mid between the two mid edges, high above `highEdgeHz`. */
  lowEdgeHz: number
  midLowEdgeHz: number
  midHighEdgeHz: number
  highEdgeHz: number
  /** Seconds for each band to fall back after a hit: short, so a visual bounces on each note instead of swelling. */
  releaseSeconds: Readonly<Bands>
  /** Each band is scaled so this share of its frames sits at or below 1. */
  normalisePercentile: number
}

export const DEFAULT_BAND_ANALYSIS: Readonly<BandAnalysisOptions> = {
  framesPerSecond: 60,
  lowEdgeHz: 150,
  midLowEdgeHz: 250,
  midHighEdgeHz: 2000,
  highEdgeHz: 4000,
  releaseSeconds: { low: 0.14, mid: 0.18, high: 0.09 },
  normalisePercentile: 0.96,
}

/** One loop of a song's band levels, one value per analysis frame. */
export interface BandTable {
  framesPerSecond: number
  low: Float32Array
  mid: Float32Array
  high: Float32Array
}

/** A band table as text, for a generated `.ts` file: each level a byte (level * `BAND_LEVEL_SCALE`) in base64. */
export interface EncodedBandTable {
  framesPerSecond: number
  low: string
  mid: string
  high: string
}

/** Stored levels are bytes: level * this, so levels up to 2.55 survive. */
export const BAND_LEVEL_SCALE = 100
const MAX_LEVEL_BYTE = 255
/** Floor of the normalising reference, so a silent band divides by something. */
const SILENT_REFERENCE = 1e-6

/** One one-pole low-pass, run twice round the loop so the filter state at the seam is the steady state. */
function onePole(samples: Float32Array, cutoffHz: number, sampleRate: number): Float32Array {
  const coefficient = 1 - Math.exp((-2 * Math.PI * cutoffHz) / sampleRate)
  const output = new Float32Array(samples.length)
  let state = 0
  for (let pass = 0; pass < 2; pass++) {
    for (let index = 0; index < samples.length; index++) {
      state += coefficient * (samples[index]! - state)
      output[index] = state
    }
  }
  return output
}

/** Three one-pole passes (18 dB per octave), steep enough that pads stay out of the low band. */
function lowPass(samples: Float32Array, cutoffHz: number, sampleRate: number): Float32Array {
  return onePole(onePole(onePole(samples, cutoffHz, sampleRate), cutoffHz, sampleRate), cutoffHz, sampleRate)
}

/** RMS per analysis frame, instant attack and exponential release run twice round the loop, then percentile normalisation. */
function envelope(signal: Float32Array, sampleRate: number, releaseSeconds: number, options: BandAnalysisOptions): Float32Array {
  const frameCount = Math.round((signal.length / sampleRate) * options.framesPerSecond)
  const samplesPerFrame = signal.length / frameCount
  const raw = new Float32Array(frameCount)
  for (let frame = 0; frame < frameCount; frame++) {
    const from = Math.floor(frame * samplesPerFrame)
    const to = Math.floor((frame + 1) * samplesPerFrame)
    let sum = 0
    for (let index = from; index < to; index++) sum += signal[index]! * signal[index]!
    raw[frame] = Math.sqrt(sum / Math.max(1, to - from))
  }
  const decay = Math.exp(-1 / (releaseSeconds * options.framesPerSecond))
  const smoothed = new Float32Array(frameCount)
  let level = 0
  for (let pass = 0; pass < 2; pass++) {
    for (let frame = 0; frame < frameCount; frame++) {
      level = Math.max(raw[frame]!, level * decay)
      smoothed[frame] = level
    }
  }
  const sorted = Array.from(smoothed).sort((first, second) => first - second)
  const reference = Math.max(sorted[Math.floor(options.normalisePercentile * (frameCount - 1))]!, SILENT_REFERENCE)
  return smoothed.map((value) => value / reference)
}

/**
 * Renders one loop of a pattern to samples (no audio device) and measures its low, mid and high envelopes. Takes
 * seconds for a long song, so run it from a script and store `encodeBandTable` output; the page reads it with `readBandTable`.
 */
export function measurePatternBands(pattern: MusicPattern, render: { seed: number; intensity: number }, overrides: Partial<BandAnalysisOptions> = {}): BandTable {
  const options = { ...DEFAULT_BAND_ANALYSIS, ...overrides }
  const { samples, sampleRate } = renderPatternLoop(pattern, render)
  const belowLow = lowPass(samples, options.lowEdgeHz, sampleRate)
  const belowMidLow = lowPass(samples, options.midLowEdgeHz, sampleRate)
  const belowMidHigh = lowPass(samples, options.midHighEdgeHz, sampleRate)
  const belowHigh = lowPass(samples, options.highEdgeHz, sampleRate)
  const midBand = belowMidHigh.map((value, index) => value - belowMidLow[index]!)
  const highBand = samples.map((value, index) => value - belowHigh[index]!)
  return {
    framesPerSecond: options.framesPerSecond,
    low: envelope(belowLow, sampleRate, options.releaseSeconds.low, options),
    mid: envelope(midBand, sampleRate, options.releaseSeconds.mid, options),
    high: envelope(highBand, sampleRate, options.releaseSeconds.high, options),
  }
}

function encodeLevels(levels: Float32Array): string {
  const bytes = Uint8Array.from(levels, (level) => Math.min(MAX_LEVEL_BYTE, Math.round(level * BAND_LEVEL_SCALE)))
  return btoa(String.fromCharCode(...bytes))
}

const decodeLevels = (base64: string) => Float32Array.from(atob(base64), (character) => character.charCodeAt(0) / BAND_LEVEL_SCALE)

export function encodeBandTable(table: BandTable): EncodedBandTable {
  return { framesPerSecond: table.framesPerSecond, low: encodeLevels(table.low), mid: encodeLevels(table.mid), high: encodeLevels(table.high) }
}

/** Generated-file source for a band table: `export const <name> = { ... }` with a do-not-edit header naming the script. */
export function bandTableModule(table: BandTable, exportName: string, generatedBy: string): string {
  const encoded = encodeBandTable(table)
  return `// Generated by ${generatedBy}; do not edit by hand.
export const ${exportName} = {
  framesPerSecond: ${encoded.framesPerSecond},
  low: '${encoded.low}',
  mid: '${encoded.mid}',
  high: '${encoded.high}',
}
`
}

export interface BandReader {
  /** Length of the loop in seconds. */
  periodSeconds: number
  /** Band levels at a song time in seconds, wrapping round the loop and blending between frames; fills `target` if given. */
  at(songSeconds: number, target?: Bands): Bands
}

/** Reads a stored band table on the song's clock, so visuals react the same live, in a recording and under check. */
export function readBandTable(encoded: EncodedBandTable): BandReader {
  const low = decodeLevels(encoded.low)
  const mid = decodeLevels(encoded.mid)
  const high = decodeLevels(encoded.high)
  const frameCount = low.length
  const periodSeconds = frameCount / encoded.framesPerSecond
  const read = (table: Float32Array, position: number) => {
    const index = Math.floor(position)
    const blend = position - index
    return table[index % frameCount]! * (1 - blend) + table[(index + 1) % frameCount]! * blend
  }
  return {
    periodSeconds,
    at(songSeconds, target = { low: 0, mid: 0, high: 0 }) {
      const position = wrapPositive(songSeconds, periodSeconds) * encoded.framesPerSecond
      target.low = read(low, position)
      target.mid = read(mid, position)
      target.high = read(high, position)
      return target
    },
  }
}

