import { describe, expect, it } from 'vitest'
import { measureSamples, SILENT_DBFS } from './measure.ts'

const SAMPLE_RATE = 44100

describe('measureSamples', () => {
  it('reads a full-scale square wave as 0 dBFS peak and 0 dBFS RMS over its duration', () => {
    const samples = new Float32Array(SAMPLE_RATE / 2).fill(1)
    const { peakDbfs, rmsDbfs, durationMs } = measureSamples(samples, SAMPLE_RATE)
    expect(peakDbfs).toBeCloseTo(0, 5)
    expect(rmsDbfs).toBeCloseTo(0, 5)
    expect(durationMs).toBe(500)
  })

  it('reads half amplitude as about -6 dBFS', () => {
    const { peakDbfs, rmsDbfs } = measureSamples(new Float32Array(1000).fill(-0.5), SAMPLE_RATE)
    expect(peakDbfs).toBeCloseTo(-6.02, 1)
    expect(rmsDbfs).toBeCloseTo(-6.02, 1)
  })

  it('reads a sine as 3 dB below its peak in RMS', () => {
    const sine = Float32Array.from({ length: SAMPLE_RATE }, (_, index) => Math.sin((2 * Math.PI * 440 * index) / SAMPLE_RATE))
    const { peakDbfs, rmsDbfs } = measureSamples(sine, SAMPLE_RATE)
    expect(peakDbfs).toBeCloseTo(0, 1)
    expect(peakDbfs - rmsDbfs).toBeCloseTo(3.01, 1)
  })

  it('floors silence and an empty buffer at SILENT_DBFS instead of -Infinity', () => {
    expect(measureSamples(new Float32Array(100), SAMPLE_RATE)).toMatchObject({ peakDbfs: SILENT_DBFS, rmsDbfs: SILENT_DBFS })
    expect(measureSamples(new Float32Array(0), SAMPLE_RATE)).toMatchObject({ peakDbfs: SILENT_DBFS, rmsDbfs: SILENT_DBFS, durationMs: 0 })
  })
})

describe('measureSamples over the active part', () => {
  it('does not dilute the loudness of a short sound with a long silent tail', () => {
    const burst = new Float32Array(SAMPLE_RATE / 10).fill(0.5)
    const withTail = new Float32Array(SAMPLE_RATE * 2)
    withTail.set(burst)
    expect(measureSamples(withTail, SAMPLE_RATE).rmsDbfs).toBeCloseTo(measureSamples(burst, SAMPLE_RATE).rmsDbfs, 1)
    expect(measureSamples(withTail, SAMPLE_RATE).durationMs).toBe(2000)
  })

  it('leaves out a faint tail below -60 dBFS', () => {
    const samples = new Float32Array(SAMPLE_RATE)
    samples.fill(0.5, 0, SAMPLE_RATE / 2)
    samples.fill(0.0005, SAMPLE_RATE / 2)
    expect(measureSamples(samples, SAMPLE_RATE).rmsDbfs).toBeCloseTo(-6.02, 1)
  })
})
