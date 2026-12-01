import { describe, expect, it } from 'vitest'
import { asAudioContext, FakeAudioContext } from '../testing/fake-audio-context.ts'
import { createMixer } from '../mixer/mixer.ts'
import { noteHz } from './notes.ts'
import { ARENA_LOOP, CALM_AMBIENT, MUSIC_PATTERNS, VICTORY_STING } from './patterns.ts'
import { renderPatternSamples } from './render.ts'
import { createSequencer } from './sequencer.ts'
import { measureSamples } from '../analysis/measure.ts'

const SAMPLE_RATE = 22050

describe('noteHz', () => {
  it('reads note names in equal temperament', () => {
    expect(noteHz('A4')).toBeCloseTo(440)
    expect(noteHz('C4')).toBeCloseTo(261.63, 1)
    expect(noteHz('A1')).toBeCloseTo(55)
  })
})

describe.each([
  ['arena loop', ARENA_LOOP, 8],
  ['calm ambient', CALM_AMBIENT, 8],
  ['victory sting', VICTORY_STING, undefined],
])('%s offline render', (_name, pattern, bars) => {
  it.each([0, 0.3, 0.6, 1])('stays below full scale at intensity %s', (intensity) => {
    const samples = renderPatternSamples(pattern, { seed: 1, intensity, bars, sampleRate: SAMPLE_RATE })
    const { peakDbfs } = measureSamples(samples, SAMPLE_RATE)
    expect(Number.isFinite(samples[0])).toBe(true)
    expect(peakDbfs).toBeGreaterThan(-60)
    expect(peakDbfs).toBeLessThan(-6)
  })

  it('renders the same samples for the same seed', () => {
    const render = () => renderPatternSamples(pattern, { seed: 4, intensity: 1, bars, sampleRate: SAMPLE_RATE })
    expect(render()).toEqual(render())
  })

  it('declares every sound its layers use', () => {
    for (const layer of pattern.layers) for (const variant of layer.variants) {
      expect(variant).toHaveLength(layer.lengthSteps)
      for (const entry of variant.flat()) if (entry) expect(pattern.sounds).toHaveProperty(typeof entry === 'string' ? entry : entry.sound)
    }
  })
})

describe('pattern character', () => {
  it('gets louder as intensity rises on the arena loop', () => {
    const energy = (intensity: number) => renderPatternSamples(ARENA_LOOP, { seed: 1, intensity, bars: 8, sampleRate: SAMPLE_RATE }).reduce((sum, sample) => sum + sample * sample, 0)
    expect(energy(1)).toBeGreaterThan(energy(0.6))
    expect(energy(0.6)).toBeGreaterThan(energy(0))
  })

  it('keeps the calm bed under -20 dBFS at full intensity', () => {
    const { peakDbfs } = measureSamples(renderPatternSamples(CALM_AMBIENT, { seed: 1, intensity: 1, bars: 16, sampleRate: SAMPLE_RATE }), SAMPLE_RATE)
    expect(peakDbfs).toBeLessThan(-20)
  })

  it('ends within the sting length plus its note tails', () => {
    const samples = renderPatternSamples(VICTORY_STING, { seed: 1, intensity: 1, sampleRate: SAMPLE_RATE })
    expect(samples.length / SAMPLE_RATE).toBeGreaterThan(2.4)
    expect(samples.length / SAMPLE_RATE).toBeLessThan(4)
  })

  it('refuses to render a loop without a bar count', () => {
    expect(() => renderPatternSamples(ARENA_LOOP, { seed: 1, intensity: 1 })).toThrow(/bars/)
  })
})

describe('on the mixer', () => {
  it('plays each loop on the music bus and the sting on effects with a duck on the music bus', () => {
    for (const pattern of Object.values(MUSIC_PATTERNS)) {
      const context = new FakeAudioContext()
      const mixer = createMixer(asAudioContext(context), { sounds: pattern.sounds, seed: 1 })
      const sequencer = createSequencer(mixer, { now: () => context.currentTime, pattern, seed: 1, schedule: () => () => undefined })
      sequencer.start()
      for (let seconds = 0.2; seconds < 6; seconds += 0.2) {
        context.currentTime = seconds
        sequencer.tick()
      }
      expect(mixer.droppedLog).toEqual([])
      expect(new Set(mixer.playLog.map((entry) => entry.bus))).toEqual(new Set([pattern.loop ? 'music' : 'effects']))
    }
  })

  it('ducks the music bus for the sting bass hit', () => {
    const context = new FakeAudioContext()
    const mixer = createMixer(asAudioContext(context), { sounds: VICTORY_STING.sounds, seed: 1 })
    const sequencer = createSequencer(mixer, { now: () => context.currentTime, pattern: VICTORY_STING, seed: 1, schedule: () => () => undefined })
    sequencer.start()
    const duckCalls = context.ofKind('gain').flatMap((node) => node.gain.calls).filter((call) => call.method === 'setTargetAtTime' && call.args[0]! < 1)
    expect(duckCalls[0]!.args[0]).toBeCloseTo(10 ** (-8 / 20))
  })
})
