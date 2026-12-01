/**
 * Loudness after ITU-R BS.1770-4: K-weighting, 400 ms blocks, momentary, short-term (3 s) and gated integrated loudness.
 * Pure over sample arrays, so it runs in Node and in a page. Coefficients are derived for any sample rate from the
 * published filter parameters (the same derivation pyloudnorm uses).
 */
const LUFS_OFFSET = -0.691
const BLOCK_SECONDS = 0.4
const BLOCK_HOP_SECONDS = 0.1
const SHORT_TERM_SECONDS = 3
const SHORT_TERM_HOP_SECONDS = 1
const ABSOLUTE_GATE_LUFS = -70
const RELATIVE_GATE_LU = 10
/** What a signal with no measurable loudness reads as, so numbers stay finite in JSON. */
export const SILENT_LUFS = -120

interface Biquad {
  b: [number, number, number]
  a: [number, number]
}

function highShelf(sampleRate: number): Biquad {
  const centreHz = 1681.974450955533
  const gainDb = 3.999843853973347
  const quality = 0.7071752369554196
  const shelfGain = 10 ** (gainDb / 20)
  const bandGain = shelfGain ** 0.4996667741545416
  const tangent = Math.tan((Math.PI * centreHz) / sampleRate)
  const a0 = 1 + tangent / quality + tangent ** 2
  return {
    b: [(shelfGain + (bandGain * tangent) / quality + tangent ** 2) / a0, (2 * (tangent ** 2 - shelfGain)) / a0, (shelfGain - (bandGain * tangent) / quality + tangent ** 2) / a0],
    a: [(2 * (tangent ** 2 - 1)) / a0, (1 - tangent / quality + tangent ** 2) / a0],
  }
}

function highPass(sampleRate: number): Biquad {
  const centreHz = 38.13547087602444
  const quality = 0.5003270373238773
  const tangent = Math.tan((Math.PI * centreHz) / sampleRate)
  const a0 = 1 + tangent / quality + tangent ** 2
  return { b: [1, -2, 1], a: [(2 * (tangent ** 2 - 1)) / a0, (1 - tangent / quality + tangent ** 2) / a0] }
}

function filterInPlace(samples: Float32Array | Float64Array, { b, a }: Biquad): void {
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  for (let index = 0; index < samples.length; index++) {
    const input = samples[index]!
    const output = b[0] * input + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2
    x2 = x1
    x1 = input
    y2 = y1
    y1 = output
    samples[index] = output
  }
}

const toLufs = (meanSquareSum: number) => (meanSquareSum <= 0 ? SILENT_LUFS : Math.max(SILENT_LUFS, LUFS_OFFSET + 10 * Math.log10(meanSquareSum)))

/** Mean square, summed over channels, of every block of `blockSeconds` stepping by `hopSeconds`. */
function blockPowers(weighted: Float64Array[], sampleRate: number, blockSeconds: number, hopSeconds: number): number[] {
  const blockLength = Math.round(blockSeconds * sampleRate)
  const hopLength = Math.round(hopSeconds * sampleRate)
  const length = weighted[0]?.length ?? 0
  const powers: number[] = []
  for (let start = 0; start + blockLength <= length; start += hopLength) {
    let sum = 0
    for (const channel of weighted) {
      let channelPower = 0
      for (let index = start; index < start + blockLength; index++) channelPower += channel[index]! * channel[index]!
      sum += channelPower / blockLength
    }
    powers.push(sum)
  }
  return powers
}

export interface LoudnessMeasurement {
  /** Gated programme loudness over the whole signal; SILENT_LUFS when nothing passes the gates. */
  integratedLufs: number
  /** Loudest 400 ms block. */
  momentaryMaxLufs: number
  /** Loudest 3 s window, hopping 1 s. A signal shorter than 3 s is measured as one window of its whole length. */
  shortTermMaxLufs: number
  /** Mean power of the 3 s windows above the absolute gate, in LUFS. */
  shortTermMeanLufs: number
}

/** Each channel is one array of samples between -1 and 1 at `sampleRate`; channel weights are all 1 (mono, stereo). */
export function measureLoudness(channels: ArrayLike<number>[], sampleRate: number): LoudnessMeasurement {
  const shelf = highShelf(sampleRate)
  const pass = highPass(sampleRate)
  const weighted = channels.map((channel) => {
    const copy = Float64Array.from(channel as ArrayLike<number>)
    filterInPlace(copy, shelf)
    filterInPlace(copy, pass)
    return copy
  })
  const length = weighted[0]?.length ?? 0
  const blocks = blockPowers(weighted, sampleRate, BLOCK_SECONDS, BLOCK_HOP_SECONDS)
  const absoluteGated = blocks.filter((power) => toLufs(power) > ABSOLUTE_GATE_LUFS)
  const relativeGate = toLufs(absoluteGated.reduce((sum, power) => sum + power, 0) / Math.max(1, absoluteGated.length)) - RELATIVE_GATE_LU
  const relativeGated = absoluteGated.filter((power) => toLufs(power) > relativeGate)
  const integratedLufs = relativeGated.length === 0 ? SILENT_LUFS : toLufs(relativeGated.reduce((sum, power) => sum + power, 0) / relativeGated.length)

  const shortTermSeconds = Math.min(SHORT_TERM_SECONDS, length / sampleRate)
  const shortTerm = shortTermSeconds > 0 ? blockPowers(weighted, sampleRate, shortTermSeconds, SHORT_TERM_HOP_SECONDS) : []
  const audible = shortTerm.filter((power) => toLufs(power) > ABSOLUTE_GATE_LUFS)
  return {
    integratedLufs,
    momentaryMaxLufs: toLufs(Math.max(0, ...blocks)),
    shortTermMaxLufs: toLufs(Math.max(0, ...shortTerm)),
    shortTermMeanLufs: toLufs(audible.reduce((sum, power) => sum + power, 0) / Math.max(1, audible.length)),
  }
}
