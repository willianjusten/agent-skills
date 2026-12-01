/** What a silent or empty sound reads as, so the numbers stay finite in JSON. */
export const SILENT_DBFS = -120

export interface SoundMeasurement {
  /** Largest absolute sample, in dB relative to full scale. */
  peakDbfs: number
  /** Root-mean-square level over the active part of the sound (silent tails left out), in dB relative to full scale. */
  rmsDbfs: number
  durationMs: number
}

const DECIMALS = 100
/** Loudness is averaged over windows of this length that are above the floor, so a short sound with a long silent tail is not read as quiet. */
const WINDOW_MS = 10
const ACTIVE_WINDOW_FLOOR_DBFS = -60

function decibels(amplitude: number): number {
  return amplitude <= 0 ? SILENT_DBFS : Math.max(SILENT_DBFS, Math.round(20 * Math.log10(amplitude) * DECIMALS) / DECIMALS)
}

/** RMS over the windows whose own RMS is above the floor; 0 when no window is. */
function activeRms(samples: ArrayLike<number>, sampleRate: number): number {
  const windowLength = Math.max(1, Math.round((sampleRate * WINDOW_MS) / 1000))
  const floorPower = 10 ** ((ACTIVE_WINDOW_FLOOR_DBFS / 20) * 2)
  let activePower = 0
  let activeSamples = 0
  for (let start = 0; start < samples.length; start += windowLength) {
    const end = Math.min(samples.length, start + windowLength)
    let windowPower = 0
    for (let index = start; index < end; index++) windowPower += samples[index]! * samples[index]!
    if (windowPower / (end - start) > floorPower) {
      activePower += windowPower
      activeSamples += end - start
    }
  }
  return activeSamples === 0 ? 0 : Math.sqrt(activePower / activeSamples)
}

/** Peak, loudness over the active part, and duration of one mono buffer of samples between -1 and 1. */
export function measureSamples(samples: ArrayLike<number>, sampleRate: number): SoundMeasurement {
  let peak = 0
  for (let index = 0; index < samples.length; index++) peak = Math.max(peak, Math.abs(samples[index]!))
  return { peakDbfs: decibels(peak), rmsDbfs: decibels(activeRms(samples, sampleRate)), durationMs: Math.round((samples.length / sampleRate) * 1000) }
}
