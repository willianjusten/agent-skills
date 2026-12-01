import { describe, expect, it } from 'vitest'
import { asAudioContext, FakeAudioContext } from '../testing/fake-audio-context.ts'
import { createMixer } from '../mixer/mixer.ts'
import type { MusicPattern, StepEntry } from './plan.ts'
import { createSequencer } from './sequencer.ts'
import { defineSoundEvents, type SoundEvent } from '../mixer/sound-events.ts'

const NOTE: SoundEvent = {
  recipe: { layers: [{ type: 'tone', shape: 'sine', fromHz: 220, durationSeconds: 0.1, gain: 1 }] },
  bus: 'music',
  priority: 2,
  cooldownMs: 0,
  maxVoices: 8,
  duckDb: 0,
  duckMs: 0,
  pitchVarianceCents: 0,
  targetPeakDbfs: -20,
}

function sequence(length: number, filledSteps: Record<number, StepEntry>): StepEntry[] {
  return Array.from({ length }, (_, step) => filledSteps[step])
}

/** 120 BPM: a sixteenth is 0.125 s and a 4-step bar is 0.5 s. */
function pattern(overrides: Partial<MusicPattern> = {}): MusicPattern {
  return {
    name: 'test',
    bpm: 120,
    stepsPerBar: 4,
    loop: true,
    sounds: defineSoundEvents({ low: NOTE, mid: NOTE, high: NOTE, a: NOTE, b: NOTE }),
    layers: [
      { name: 'bass', minIntensity: 0, lengthSteps: 4, variants: [sequence(4, { 0: 'low', 2: 'low' })] },
      { name: 'lead', minIntensity: 0.5, lengthSteps: 4, variants: [sequence(4, { 1: 'high' })] },
    ],
    ...overrides,
  }
}

function setup(testPattern: MusicPattern, options: { seed?: number; intensity?: number; lookaheadSeconds?: number; gameTimeAt?: (audioTime: number) => number } = {}) {
  const context = new FakeAudioContext()
  const mixer = createMixer(asAudioContext(context), { sounds: testPattern.sounds, seed: 1 })
  const finished: number[] = []
  const sequencer = createSequencer(mixer, {
    now: () => context.currentTime,
    pattern: testPattern,
    seed: options.seed ?? 1,
    intensity: options.intensity,
    lookaheadSeconds: options.lookaheadSeconds ?? 0.2,
    startDelaySeconds: 0,
    gameTimeAt: options.gameTimeAt,
    schedule: () => () => undefined,
    onFinish: () => finished.push(context.currentTime),
  })
  const advanceTo = (seconds: number) => {
    context.currentTime = seconds
    sequencer.tick()
  }
  return { context, mixer, sequencer, advanceTo, finished }
}

describe('step timing', () => {
  it('schedules notes ahead on the audio clock at one sixteenth per step', () => {
    const { sequencer, mixer, advanceTo } = setup(pattern({ layers: [{ name: 'bass', minIntensity: 0, lengthSteps: 4, variants: [sequence(4, { 0: 'low', 2: 'low' })] }] }))
    sequencer.start()
    expect(mixer.playLog.map((entry) => entry.audioTime)).toEqual([0, 0.25])
    advanceTo(0.4)
    expect(mixer.playLog.map((entry) => entry.audioTime)).toEqual([0, 0.25, 0.5, 0.75])
  })

  it('stamps each note with the game time the caller maps its audio start time to', () => {
    const gameSecondsAhead = 100
    const { sequencer, mixer } = setup(pattern({ layers: [{ name: 'bass', minIntensity: 0, lengthSteps: 4, variants: [sequence(4, { 0: 'low', 2: 'low' })] }] }), { gameTimeAt: (audioTime) => audioTime + gameSecondsAhead })
    sequencer.start()
    expect(mixer.playLog.map((entry) => [entry.audioTime, entry.gameTime])).toEqual([
      [0, 100],
      [0.25, 100.25],
    ])
  })

  it('leaves the game time empty when no mapping is given', () => {
    const { sequencer, mixer } = setup(pattern())
    sequencer.start()
    expect(mixer.playLog.length).toBeGreaterThan(0)
    expect(mixer.playLog.every((entry) => entry.gameTime === undefined)).toBe(true)
  })

  it('does not schedule a bar until it is inside the lookahead window', () => {
    const { sequencer, mixer, advanceTo } = setup(pattern())
    sequencer.start()
    const afterFirstBar = mixer.playLog.length
    advanceTo(0.2)
    expect(mixer.playLog).toHaveLength(afterFirstBar)
    advanceTo(0.31)
    expect(mixer.playLog.length).toBeGreaterThan(afterFirstBar)
  })

  it('routes every note through the music bus', () => {
    const { sequencer, mixer } = setup(pattern())
    sequencer.start()
    expect(mixer.playLog.length).toBeGreaterThan(0)
    expect(new Set(mixer.playLog.map((entry) => entry.bus))).toEqual(new Set(['music']))
  })

  it('plays notes that share a step together', () => {
    const chord = pattern({ layers: [{ name: 'pad', minIntensity: 0, lengthSteps: 4, variants: [sequence(4, { 0: ['low', 'mid', 'high'] })] }] })
    const { sequencer, mixer } = setup(chord)
    sequencer.start()
    expect(mixer.playLog.filter((entry) => entry.audioTime === 0).map((entry) => entry.sound)).toEqual(['low', 'mid', 'high'])
  })
})

describe('intensity gating', () => {
  it('plays only the layers at or under the intensity', () => {
    const low = setup(pattern(), { intensity: 0.2 })
    low.sequencer.start()
    expect(low.sequencer.scheduled.map((note) => note.layer)).toEqual(['bass', 'bass'])
    const high = setup(pattern(), { intensity: 0.5 })
    high.sequencer.start()
    expect(high.sequencer.scheduled.map((note) => note.layer)).toContain('lead')
  })
})

describe('bar-quantised fades', () => {
  it('holds an intensity change until the next bar that is planned, then fades the layer in across that bar', () => {
    const { sequencer, advanceTo } = setup(pattern(), { intensity: 0 })
    sequencer.start()
    sequencer.setIntensity(1)
    advanceTo(0.31)
    advanceTo(0.81)
    const lead = sequencer.scheduled.filter((note) => note.layer === 'lead')
    expect(lead.map((note) => note.bar)).toEqual([1, 2])
    expect(lead[0]!.gain).toBeCloseTo(0.25)
    expect(lead[1]!.gain).toBeCloseTo(1)
  })

  it('fades a layer out across the bar after the intensity drops and then goes silent', () => {
    const { sequencer, advanceTo } = setup(pattern(), { intensity: 1 })
    sequencer.start()
    sequencer.setIntensity(0)
    advanceTo(0.31)
    advanceTo(0.81)
    const lead = sequencer.scheduled.filter((note) => note.layer === 'lead')
    expect(lead.map((note) => [note.bar, note.gain])).toEqual([
      [0, 1],
      [1, 0.75],
    ])
  })

  it('never changes a layer level inside a bar that was already planned', () => {
    const { sequencer } = setup(pattern(), { intensity: 0 })
    sequencer.start()
    const before = sequencer.scheduled.length
    sequencer.setIntensity(1)
    sequencer.tick()
    expect(sequencer.scheduled).toHaveLength(before)
  })
})

describe('seeded variants', () => {
  const variantPattern = pattern({
    layers: [{ name: 'tune', minIntensity: 0, lengthSteps: 4, variants: [sequence(4, { 0: 'a' }), sequence(4, { 0: 'b' })] }],
  })
  const soundsOverBars = (seed: number) => {
    const { sequencer, advanceTo } = setup(variantPattern, { seed })
    sequencer.start()
    for (let time = 0.3; time < 20; time += 0.3) advanceTo(time)
    return sequencer.scheduled.map((note) => note.sound)
  }

  it('plays the same variants for the same seed', () => {
    expect(soundsOverBars(7)).toEqual(soundsOverBars(7))
  })

  it('uses both variants over a run and differs between seeds', () => {
    const run = soundsOverBars(7)
    expect(new Set(run)).toEqual(new Set(['a', 'b']))
    expect(soundsOverBars(8)).not.toEqual(run)
  })

  it('draws chance notes from the seed, not from the order bars are planned in', () => {
    const chancy = pattern({ layers: [{ name: 'bells', minIntensity: 0, lengthSteps: 4, variants: [sequence(4, { 0: { sound: 'a', chance: 0.5 } })] }] })
    const play = (stepSeconds: number) => {
      const { sequencer, advanceTo } = setup(chancy, { seed: 3 })
      sequencer.start()
      for (let time = stepSeconds; time < 20; time += stepSeconds) advanceTo(time)
      return sequencer.scheduled.map((note) => note.time).filter((time) => time < 10)
    }
    const times = play(0.3)
    expect(times.length).toBeGreaterThan(0)
    expect(times.length).toBeLessThan(20)
    expect(play(0.11)).toEqual(times)
  })
})

describe('layers of unequal length', () => {
  it('realigns a 3-step and a 4-step layer only after 12 steps', () => {
    const drift = pattern({
      stepsPerBar: 4,
      layers: [
        { name: 'three', minIntensity: 0, lengthSteps: 3, variants: [sequence(3, { 0: 'a' })] },
        { name: 'four', minIntensity: 0, lengthSteps: 4, variants: [sequence(4, { 0: 'b' })] },
      ],
    })
    const { sequencer, advanceTo } = setup(drift)
    sequencer.start()
    for (let time = 0.3; time < 4; time += 0.3) advanceTo(time)
    const stepOf = (layer: string) => sequencer.scheduled.filter((note) => note.layer === layer).map((note) => Math.round(note.time / 0.125))
    const together = stepOf('three').filter((step) => stepOf('four').includes(step))
    expect(together.slice(0, 3)).toEqual([0, 12, 24])
  })
})

describe('one-shot patterns', () => {
  it('plays the longest layer once, then finishes and schedules nothing more', () => {
    const sting = pattern({ loop: false, layers: [{ name: 'hit', minIntensity: 0, lengthSteps: 6, variants: [sequence(6, { 0: 'a', 5: 'b' })] }] })
    const { sequencer, mixer, advanceTo, finished } = setup(sting)
    sequencer.start()
    advanceTo(0.4)
    advanceTo(5)
    expect(sequencer.finished).toBe(true)
    expect(finished).toHaveLength(1)
    expect(mixer.playLog.map((entry) => [entry.sound, entry.audioTime])).toEqual([
      ['a', 0],
      ['b', 0.625],
    ])
  })
})
