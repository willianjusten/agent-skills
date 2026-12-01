import { describe, expect, it } from 'vitest'
import { analyseSignal, bandShares, measureLoopSeam } from './signal.ts'
import { encodeWav16 } from './wav.ts'

const SAMPLE_RATE = 44100
const tone = (hz: number, peak: number, seconds = 4, phase = 0) => Float32Array.from({ length: Math.round(seconds * SAMPLE_RATE) }, (_, index) => peak * Math.sin(phase + (2 * Math.PI * hz * index) / SAMPLE_RATE))

describe('analyseSignal', () => {
  it('reads peak, rms, loudness and no clipping off a quiet tone', () => {
    const result = analyseSignal(tone(1000, 0.1), SAMPLE_RATE)
    expect(result.peakDbfs).toBeCloseTo(-20, 1)
    expect(result.rmsDbfs).toBeCloseTo(-23, 1)
    expect(result.integratedLufs).toBeCloseTo(-23, 0)
    expect(result.clipCount).toBe(0)
    expect(Math.abs(result.dcOffset)).toBeLessThan(0.001)
  })

  it('counts clipped samples and reads a DC offset', () => {
    const clipped = tone(200, 1.5).map((value) => Math.max(-1, Math.min(1, value)))
    expect(analyseSignal(clipped, SAMPLE_RATE).clipCount).toBeGreaterThan(1000)
    expect(analyseSignal(tone(200, 0.1).map((value) => value + 0.05), SAMPLE_RATE).dcOffset).toBeCloseTo(0.05, 3)
  })

  it('puts a 100 Hz tone in the low band, 1 kHz in the mid band and 8 kHz in the high band', () => {
    expect(bandShares(tone(100, 0.5), SAMPLE_RATE).low).toBeGreaterThan(0.95)
    expect(bandShares(tone(1000, 0.5), SAMPLE_RATE).mid).toBeGreaterThan(0.95)
    expect(bandShares(tone(8000, 0.5), SAMPLE_RATE).high).toBeGreaterThan(0.95)
  })
})

describe('measureLoopSeam', () => {
  const wholeCycles = (cycles: number) => tone(cycles, 0.5, 1)
  it('reads a loop of whole cycles as smooth', () => {
    expect(measureLoopSeam(wholeCycles(220), SAMPLE_RATE).ratio).toBeLessThan(3)
  })
  it('reads a loop cut mid-cycle as a click', () => {
    const cut = tone(220.25, 0.5, 1)
    expect(measureLoopSeam(cut, SAMPLE_RATE).ratio).toBeGreaterThan(10)
  })
})

describe('encodeWav16', () => {
  it('writes a 44-byte RIFF header, 16-bit mono PCM and clamped samples', () => {
    const bytes = encodeWav16([0, 1, -1, 2], 8000)
    const view = new DataView(bytes.buffer)
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe('RIFF')
    expect(bytes.length).toBe(44 + 8)
    expect(view.getUint32(24, true)).toBe(8000)
    expect(view.getInt16(46, true)).toBe(0x7fff)
    expect(view.getInt16(48, true)).toBe(-0x7fff)
    expect(view.getInt16(50, true)).toBe(0x7fff)
  })
})
