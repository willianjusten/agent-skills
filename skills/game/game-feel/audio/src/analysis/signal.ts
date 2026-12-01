import { measureLoudness } from './loudness.ts'
import { SILENT_DBFS } from './measure.ts'

/** A sample at or beyond this magnitude counts as clipped. */
export const CLIP_AMPLITUDE = 0.999
const FFT_SIZE = 4096
const BAND_EDGES_HZ = { lowToMid: 250, midToHigh: 4000 }
/** The seam is judged against the loop's own sample-to-sample steps within this window on each side of the wrap. */
const SEAM_WINDOW_SECONDS = 0.02

export interface BandShares {
  /** Share of spectral energy (0 to 1) below 250 Hz. */
  low: number
  /** 250 Hz to 4 kHz. */
  mid: number
  /** Above 4 kHz. */
  high: number
}

export interface SignalAnalysis {
  durationSeconds: number
  peakDbfs: number
  rmsDbfs: number
  /** Samples at or beyond full scale. */
  clipCount: number
  /** Mean sample value; a constant offset eats headroom and clicks at starts and stops. */
  dcOffset: number
  integratedLufs: number
  shortTermMaxLufs: number
  shortTermMeanLufs: number
  bandShares: BandShares
}

const decibels = (amplitude: number) => (amplitude <= 0 ? SILENT_DBFS : Math.max(SILENT_DBFS, 20 * Math.log10(amplitude)))

/** In-place radix-2 FFT over parallel real and imaginary arrays of a power-of-two length. */
function fft(real: Float64Array, imaginary: Float64Array): void {
  const size = real.length
  for (let index = 1, mirror = 0; index < size; index++) {
    let bit = size >> 1
    for (; mirror & bit; bit >>= 1) mirror ^= bit
    mirror ^= bit
    if (index < mirror) {
      ;[real[index], real[mirror]] = [real[mirror]!, real[index]!]
      ;[imaginary[index], imaginary[mirror]] = [imaginary[mirror]!, imaginary[index]!]
    }
  }
  for (let length = 2; length <= size; length <<= 1) {
    const angle = (-2 * Math.PI) / length
    for (let start = 0; start < size; start += length) {
      for (let offset = 0; offset < length / 2; offset++) {
        const cosine = Math.cos(angle * offset)
        const sine = Math.sin(angle * offset)
        const high = start + offset + length / 2
        const low = start + offset
        const productReal = real[high]! * cosine - imaginary[high]! * sine
        const productImaginary = real[high]! * sine + imaginary[high]! * cosine
        real[high] = real[low]! - productReal
        imaginary[high] = imaginary[low]! - productImaginary
        real[low]! += productReal
        imaginary[low]! += productImaginary
      }
    }
  }
}

/** Splits spectral energy (Hann-windowed frames of 4096 samples, half overlapped) into low, mid and high shares. */
export function bandShares(samples: ArrayLike<number>, sampleRate: number): BandShares {
  const energy = { low: 0, mid: 0, high: 0 }
  const real = new Float64Array(FFT_SIZE)
  const imaginary = new Float64Array(FFT_SIZE)
  const binHz = sampleRate / FFT_SIZE
  for (let start = 0; start + FFT_SIZE <= samples.length; start += FFT_SIZE / 2) {
    for (let index = 0; index < FFT_SIZE; index++) {
      real[index] = samples[start + index]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * index) / FFT_SIZE))
      imaginary[index] = 0
    }
    fft(real, imaginary)
    for (let bin = 1; bin < FFT_SIZE / 2; bin++) {
      const power = real[bin]! ** 2 + imaginary[bin]! ** 2
      const hz = bin * binHz
      if (hz < BAND_EDGES_HZ.lowToMid) energy.low += power
      else if (hz < BAND_EDGES_HZ.midToHigh) energy.mid += power
      else energy.high += power
    }
  }
  const total = energy.low + energy.mid + energy.high
  return total === 0 ? { low: 0, mid: 0, high: 0 } : { low: energy.low / total, mid: energy.mid / total, high: energy.high / total }
}

/** Peak, RMS, clipping, DC offset, BS.1770 loudness and band energy of one mono signal. */
export function analyseSignal(samples: ArrayLike<number>, sampleRate: number): SignalAnalysis {
  let peak = 0
  let sum = 0
  let squares = 0
  let clipCount = 0
  for (let index = 0; index < samples.length; index++) {
    const value = samples[index]!
    peak = Math.max(peak, Math.abs(value))
    sum += value
    squares += value * value
    if (Math.abs(value) >= CLIP_AMPLITUDE) clipCount += 1
  }
  const loudness = measureLoudness([samples], sampleRate)
  return {
    durationSeconds: samples.length / sampleRate,
    peakDbfs: decibels(peak),
    rmsDbfs: decibels(samples.length === 0 ? 0 : Math.sqrt(squares / samples.length)),
    clipCount,
    dcOffset: samples.length === 0 ? 0 : sum / samples.length,
    integratedLufs: loudness.integratedLufs,
    shortTermMaxLufs: loudness.shortTermMaxLufs,
    shortTermMeanLufs: loudness.shortTermMeanLufs,
    bandShares: bandShares(samples, sampleRate),
  }
}

export interface LoopSeam {
  /** Absolute step from the last sample of the loop to its first. */
  jump: number
  /** RMS of the sample-to-sample step in the 20 ms either side of the wrap (the wrap step itself left out). */
  localStep: number
  /** `jump` over `localStep`: about 1 to 3 for a smooth wrap, tens for a click. */
  ratio: number
}

/** How big the step across the wrap of a looped buffer is next to the loop's own steps around it. */
export function measureLoopSeam(loop: ArrayLike<number>, sampleRate: number): LoopSeam {
  const length = loop.length
  const window = Math.max(2, Math.min(Math.floor(length / 2), Math.round(SEAM_WINDOW_SECONDS * sampleRate)))
  const jump = length < 2 ? 0 : Math.abs(loop[0]! - loop[length - 1]!)
  let power = 0
  let steps = 0
  for (let index = 1; index < window; index++) {
    power += (loop[index]! - loop[index - 1]!) ** 2 + (loop[length - index]! - loop[length - index - 1]!) ** 2
    steps += 2
  }
  const localStep = steps === 0 ? 0 : Math.sqrt(power / steps)
  return { jump, localStep, ratio: jump / Math.max(localStep, 1e-6) }
}
