import { describe, expect, it } from 'vitest'
import { asAudioContext, FakeAudioContext } from '../testing/fake-audio-context.ts'
import { createMixer, MIXER_DEFAULTS, type GestureTarget } from './mixer.ts'
import type { SoundRecipe } from '../synth/recipe.ts'
import { defineSoundEvents, type SoundEvent } from './sound-events.ts'

const BLIP: SoundRecipe = { layers: [{ type: 'tone', shape: 'sine', fromHz: 440, durationSeconds: 1, gain: 1 }] }

function event(overrides: Partial<SoundEvent> = {}): SoundEvent {
  return { recipe: BLIP, bus: 'effects', priority: 5, cooldownMs: 0, maxVoices: 8, duckDb: 0, duckMs: 0, pitchVarianceCents: 0, targetPeakDbfs: -12, ...overrides }
}

function setup(table: Record<string, SoundEvent>, options: { seed?: number; gestureTarget?: GestureTarget } = {}) {
  const context = new FakeAudioContext()
  const mixer = createMixer(asAudioContext(context), { sounds: defineSoundEvents(table), seed: options.seed ?? 1, gestureTarget: options.gestureTarget })
  return { context, mixer }
}

function gestureTarget() {
  const listeners = new Map<string, () => void>()
  return {
    target: {
      addEventListener: (name: string, listener: () => void) => void listeners.set(name, listener),
      removeEventListener: (name: string) => void listeners.delete(name),
    },
    fire: (name: string) => listeners.get(name)?.(),
  }
}

describe('mixer buses', () => {
  it('routes music, effects and interface buses into master and master through a compressor to the output', () => {
    const { context, mixer } = setup({ hit: event() })
    const [master] = context.ofKind('gain')
    const [compressor] = context.ofKind('compressor')
    expect(master!.connections).toContain(compressor)
    expect(compressor!.connections).toContain(context.destination)
    expect(mixer.master).toBe(master)
    const busLevels = context.ofKind('gain').map((node) => node.gain.value)
    expect(busLevels).toContain(10 ** (MIXER_DEFAULTS.busLevelsDb.music / 20))
    expect(mixer.compressor).toBe(context.ofKind('compressor')[0])
  })

  it('sets a safety compressor on master with a high ratio and fast attack', () => {
    const { context } = setup({ hit: event() })
    const compressor = context.ofKind('compressor')[0]!
    expect(compressor.threshold.value).toBe(-6)
    expect(compressor.ratio.value).toBeGreaterThanOrEqual(10)
    expect(compressor.attack.value).toBeLessThanOrEqual(0.005)
  })

  it('sends a voice into the bus its event names', () => {
    const { context, mixer } = setup({ click: event({ bus: 'interface' }), hit: event({ bus: 'effects' }) })
    const busesBefore = context.nodes.length
    mixer.play('click')
    const voiceOutput = context.nodes.slice(busesBefore).find((node) => node.kind === 'gain')!
    const interfaceBus = voiceOutput.connections[0]!
    expect(interfaceBus.gain.value).toBeCloseTo(10 ** (MIXER_DEFAULTS.busLevelsDb.interface / 20))
  })

  it('moves a bus level in dB', () => {
    const { context, mixer } = setup({ hit: event() })
    mixer.setBusLevelDb('master', -6)
    expect(context.ofKind('gain')[0]!.gain.calls.at(-1)).toEqual({ method: 'setTargetAtTime', args: [10 ** (-6 / 20), context.currentTime, 0.01] })
  })
})

describe('unlock', () => {
  it('drops every play before the first input and logs why', () => {
    const gestures = gestureTarget()
    const { context, mixer } = setup({ hit: event() }, { gestureTarget: gestures.target })
    expect(mixer.play('hit')).toEqual({ status: 'dropped', reason: 'locked' })
    expect(mixer.droppedLog.map((entry) => entry.reason)).toEqual(['locked'])
    expect(context.ofKind('oscillator')).toEqual([])
  })

  it('plays after a key press or pointer press, and resumes the context', () => {
    const gestures = gestureTarget()
    const { context, mixer } = setup({ hit: event() }, { gestureTarget: gestures.target })
    gestures.fire('keydown')
    expect(context.resumed).toBe(true)
    expect(mixer.isUnlocked()).toBe(true)
    expect(mixer.play('hit').status).toBe('played')
  })

  it('needs no unlock on an offline context, which has no gesture target', () => {
    const { mixer } = setup({ hit: event() })
    expect(mixer.play('hit').status).toBe('played')
  })
})

describe('voice limits', () => {
  it('drops a play inside the sound\'s minimum interval', () => {
    const { context, mixer } = setup({ hit: event({ cooldownMs: 50 }) })
    expect(mixer.play('hit').status).toBe('played')
    context.currentTime = 0.03
    expect(mixer.play('hit')).toEqual({ status: 'dropped', reason: 'interval' })
    context.currentTime = 0.06
    expect(mixer.play('hit').status).toBe('played')
  })

  it('drops a play over the per-sound voice cap and frees the slot when the voice ends', () => {
    const { context, mixer } = setup({ hit: event({ maxVoices: 2 }) })
    mixer.play('hit')
    mixer.play('hit')
    expect(mixer.play('hit')).toEqual({ status: 'dropped', reason: 'sound-cap' })
    context.currentTime = 1.5
    expect(mixer.play('hit').status).toBe('played')
  })

  it('drops a play at the global voice cap when nothing sounding has lower priority', () => {
    const table = Object.fromEntries(Array.from({ length: MIXER_DEFAULTS.voiceCap + 1 }, (_, index) => [`sound${index}`, event({ priority: 5 })]))
    const { mixer } = setup(table)
    for (let index = 0; index < MIXER_DEFAULTS.voiceCap; index++) mixer.play(`sound${index}`)
    expect(mixer.voiceCount()).toBe(MIXER_DEFAULTS.voiceCap)
    expect(mixer.play(`sound${MIXER_DEFAULTS.voiceCap}`)).toEqual({ status: 'dropped', reason: 'voice-cap' })
  })

  it('steals the lowest-priority, oldest voice for a higher-priority play', () => {
    const table: Record<string, EventLike> = { low: event({ priority: 1, maxVoices: 99 }), mid: event({ priority: 3, maxVoices: 99 }), high: event({ priority: 9 }) }
    const { context, mixer } = setup(table)
    const lowIds: number[] = []
    const cap = MIXER_DEFAULTS.voiceCap
    for (let index = 0; index < cap; index++) {
      context.currentTime = index * 0.001
      const result = mixer.play(index < 2 ? 'low' : 'mid')
      if (result.status === 'played' && index < 2) lowIds.push(result.voiceId)
    }
    context.currentTime = 0.1
    const result = mixer.play('high')
    expect(result.status).toBe('played')
    expect(mixer.playLog.at(-1)?.stolenVoiceId).toBe(lowIds[0])
    expect(mixer.voiceCount()).toBe(cap)
  })

  it('logs every dropped play with its reason, sound and time', () => {
    const { context, mixer } = setup({ hit: event({ cooldownMs: 100 }) })
    mixer.play('hit', { gameTime: 7 })
    context.currentTime = 0.01
    mixer.play('hit', { gameTime: 8 })
    expect(mixer.droppedLog).toEqual([{ audioTime: 0.01, gameTime: 8, sound: 'hit', reason: 'interval' }])
  })
})

type EventLike = SoundEvent

describe('ducking', () => {
  it('ramps the music duck down for a duck event and back up after the hold', () => {
    const { context, mixer } = setup({ boom: event({ duckDb: 6, duckMs: 400 }) })
    const duckGain = context.ofKind('gain').find((node) => node.gain.calls.some((call) => call.method === 'setTargetAtTime')) ?? undefined
    expect(duckGain).toBeUndefined()
    mixer.play('boom')
    const ducked = context.ofKind('gain').find((node) => node.gain.calls.some((call) => call.method === 'setTargetAtTime'))!
    const targets = ducked.gain.calls.filter((call) => call.method === 'setTargetAtTime')
    expect(targets[0]!.args[0]).toBeCloseTo(10 ** (-6 / 20))
    expect(targets[1]!.args.slice(0, 2)).toEqual([1, 0.4])
  })

  it('keeps the deeper duck while an earlier one is still held', () => {
    const { context, mixer } = setup({ soft: event({ duckDb: 3, duckMs: 500 }), hard: event({ duckDb: 6, duckMs: 100 }) })
    mixer.play('soft')
    context.currentTime = 0.1
    mixer.play('hard')
    const ducked = context.ofKind('gain').find((node) => node.gain.calls.some((call) => call.method === 'setTargetAtTime'))!
    const recovery = ducked.gain.calls.filter((call) => call.method === 'setTargetAtTime' && call.args[0] === 1).at(-1)!
    expect(recovery.args[1]).toBeCloseTo(0.5)
  })
})

describe('seeded pitch variance and the play log', () => {
  const wobbly = { hit: event({ pitchVarianceCents: 100 }) }

  it('draws the same pitch offsets for the same seed and different ones for another seed', () => {
    const offsets = (seed: number) => {
      const { context, mixer } = setup(wobbly, { seed })
      for (let index = 0; index < 4; index++) {
        context.currentTime = index * 2
        mixer.play('hit')
      }
      return mixer.playLog.map((entry) => entry.pitchCents)
    }
    expect(offsets(42)).toEqual(offsets(42))
    expect(offsets(42)).not.toEqual(offsets(43))
    expect(offsets(42).every((cents) => Math.abs(cents) <= 100)).toBe(true)
  })

  it('applies the offset to the oscillator pitch', () => {
    const { context, mixer } = setup(wobbly)
    mixer.play('hit')
    const cents = mixer.playLog[0]!.pitchCents
    const oscillator = context.ofKind('oscillator')[0]!
    expect(oscillator.frequency.calls[0]!.args[0]).toBeCloseTo(440 * 2 ** (cents / 1200))
  })

  it('logs each play with bus, analytic peak, gain, voice count and the caller\'s game time', () => {
    const { mixer } = setup({ hit: event({ targetPeakDbfs: -10 }) })
    mixer.play('hit', { gameTime: 12 })
    expect(mixer.playLog[0]).toMatchObject({ sound: 'hit', bus: 'effects', gameTime: 12, voiceCount: 1, peakDbfs: -10, audioTime: 0 })
  })

  it('replays a logged play with its pitch and noise seed, skipping the live drop decisions', () => {
    const { mixer } = setup({ hit: event({ pitchVarianceCents: 100, cooldownMs: 1000 }) })
    mixer.play('hit')
    const [logged] = mixer.playLog
    expect(mixer.play('hit').status).toBe('dropped')
    const replayed = setup({ hit: event({ pitchVarianceCents: 100, cooldownMs: 1000 }) })
    replayed.mixer.play('hit', { replay: logged })
    replayed.mixer.play('hit', { replay: logged, startTime: 0.1 })
    expect(replayed.mixer.playLog.map((entry) => [entry.pitchCents, entry.noiseSeed])).toEqual([[logged!.pitchCents, logged!.noiseSeed], [logged!.pitchCents, logged!.noiseSeed]])
  })

  it('starts a scheduled play at the time it is given', () => {
    const { context, mixer } = setup({ hit: event() })
    mixer.play('hit', { startTime: 2.5 })
    expect(context.ofKind('oscillator')[0]!.startedAt).toBe(2.5)
  })
})

describe('play gain', () => {
  it('scales the voice by the gain a caller passes and logs it', () => {
    const { mixer } = setup({ hit: event({ targetPeakDbfs: -12 }) })
    mixer.play('hit', { gain: 0.5 })
    const [entry] = mixer.playLog
    expect(entry!.gain).toBeCloseTo(0.5 * 10 ** (-12 / 20))
    expect(entry!.peakDbfs).toBeCloseTo(-12 - 6.02, 1)
  })
})
