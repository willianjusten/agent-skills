import { describe, expect, it } from 'vitest'
import { measureLoudness, SILENT_LUFS } from './loudness.ts'

const SAMPLE_RATE = 48000
const REFERENCE_TOLERANCE_LU = 0.1

const sine = (seconds: number, peakDbfs: number, frequencyHz = 1000) => {
  const samples = new Float32Array(Math.round(seconds * SAMPLE_RATE))
  const amplitude = 10 ** (peakDbfs / 20)
  for (let index = 0; index < samples.length; index++) samples[index] = amplitude * Math.sin((2 * Math.PI * frequencyHz * index) / SAMPLE_RATE)
  return samples
}
const join = (...parts: Float32Array[]) => Float32Array.from(parts.flatMap((part) => [...part]))

/**
 * Reference values come from the published test signals:
 * ITU-R BS.1770-4 gives K-weighting a gain of +0.691 dB at 1 kHz, which its -0.691 offset cancels, so a stereo
 * 1 kHz sine at -23 dBFS peak in both channels measures -23.0 LUFS (EBU Tech 3341, test case 1). Pyloudnorm
 * reproduces those same Tech 3341 values. A mono sine reads 3.01 dB lower than the same sine in two channels.
 */
/**
 * Integrated LUFS from pyloudnorm 0.2.0 (BS.1770-4 meter, numpy 2.5.5) over these same signals, computed once in a scratch venv:
 * stereo 1 kHz at -23 dBFS -23.035, mono 1 kHz at -20 dBFS -23.045, the -36/-23/-36 programme -23.055,
 * and 5 s mono sines at -20 dBFS: 60 Hz -26.632, 8 kHz -19.705. The meter here must agree with them within PYLOUDNORM_TOLERANCE_LU.
 */
/** The meters differ by up to 0.04 LU (pyloudnorm reads the -23 dBFS sine 0.035 LU low); a filter or gating error would be far larger. */
const PYLOUDNORM_TOLERANCE_LU = 0.05
describe('measureLoudness against pyloudnorm 0.2.0 reference values', () => {
  const integrated = (channels: Float32Array[]) => measureLoudness(channels, SAMPLE_RATE).integratedLufs
  it('matches on a stereo and a mono 1 kHz sine', () => {
    const channel = sine(20, -23)
    expect(Math.abs(integrated([channel, channel]) + 23.035)).toBeLessThan(PYLOUDNORM_TOLERANCE_LU)
    expect(Math.abs(integrated([sine(10, -20)]) + 23.045)).toBeLessThan(PYLOUDNORM_TOLERANCE_LU)
  })
  it('matches on the gated programme', () => {
    const quiet = sine(10, -36)
    const programme = join(quiet, sine(60, -23), quiet)
    expect(Math.abs(integrated([programme, programme]) + 23.055)).toBeLessThan(PYLOUDNORM_TOLERANCE_LU)
  })
  it('matches on bass and treble sines', () => {
    expect(Math.abs(integrated([sine(5, -20, 60)]) + 26.632)).toBeLessThan(PYLOUDNORM_TOLERANCE_LU)
    expect(Math.abs(integrated([sine(5, -20, 8000)]) + 19.705)).toBeLessThan(PYLOUDNORM_TOLERANCE_LU)
  })
})

describe('measureLoudness against EBU Tech 3341 / BS.1770-4 test signals', () => {
  it('reads a stereo 1 kHz sine at -23 dBFS as -23.0 LUFS integrated, momentary and short-term', () => {
    const channel = sine(20, -23)
    const result = measureLoudness([channel, channel], SAMPLE_RATE)
    expect(result.integratedLufs).toBeCloseTo(-23, 1)
    expect(Math.abs(result.integratedLufs + 23)).toBeLessThan(REFERENCE_TOLERANCE_LU)
    expect(Math.abs(result.momentaryMaxLufs + 23)).toBeLessThan(REFERENCE_TOLERANCE_LU)
    expect(Math.abs(result.shortTermMaxLufs + 23)).toBeLessThan(REFERENCE_TOLERANCE_LU)
  })

  it('reads a mono sine at -20 dBFS as -23.0 LUFS (3 LU above its stereo peak level, as the summed channels double the power)', () => {
    expect(Math.abs(measureLoudness([sine(10, -20)], SAMPLE_RATE).integratedLufs + 23.01)).toBeLessThan(REFERENCE_TOLERANCE_LU)
  })

  it('gates quiet passages out of the integrated value (Tech 3341 case: -36, -23, -36 LUFS stereo gives -23.0)', () => {
    const quiet = sine(10, -36)
    const programme = join(quiet, sine(60, -23), quiet)
    const result = measureLoudness([programme, programme], SAMPLE_RATE)
    expect(Math.abs(result.integratedLufs + 23)).toBeLessThan(REFERENCE_TOLERANCE_LU)
    expect(Math.abs(result.shortTermMaxLufs + 23)).toBeLessThan(REFERENCE_TOLERANCE_LU)
  })

  it('gives silence the floor value, not minus infinity', () => {
    expect(measureLoudness([new Float32Array(SAMPLE_RATE * 5)], SAMPLE_RATE).integratedLufs).toBe(SILENT_LUFS)
  })

  it('weights bass lower than 1 kHz and treble higher (K-weighting shape)', () => {
    const at = (hz: number) => measureLoudness([sine(5, -20, hz)], SAMPLE_RATE).integratedLufs
    expect(at(60)).toBeLessThan(at(1000) - 0.5)
    expect(at(8000)).toBeGreaterThan(at(1000) + 3)
  })
})
