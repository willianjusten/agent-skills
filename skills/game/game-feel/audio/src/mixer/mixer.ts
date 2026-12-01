import { createSeededRandom } from '../math.ts'
import { decibelsToGain, gainToDecibels, recipeNominalPeak } from '../synth/recipe.ts'
import type { BusName, SoundEventTable } from './sound-events.ts'
import { scheduleRecipe, type ScheduledSound } from '../synth/synth.ts'

export type DropReason = 'locked' | 'interval' | 'sound-cap' | 'voice-cap'

export interface PlayLogEntry {
  audioTime: number
  /** The caller's own clock (a simulation tick or seconds), when it passed one. */
  gameTime: number | undefined
  sound: string
  bus: BusName
  voiceId: number
  /** Analytic sample peak at the master input in dBFS: target peak plus bus level and the play's gain. */
  peakDbfs: number
  gain: number
  pitchCents: number
  /** Seed of this play's noise layers, so a replay renders the same samples. */
  noiseSeed: number
  /** Voices sounding right after this play. */
  voiceCount: number
  /** The voice this play cut off, if the mixer was full. */
  stolenVoiceId: number | undefined
}

export interface DroppedPlayEntry {
  audioTime: number
  gameTime: number | undefined
  sound: string
  reason: DropReason
}

export type PlayResult = { status: 'played'; voiceId: number } | { status: 'dropped'; reason: DropReason }

export interface PlayOptions {
  gameTime?: number
  /** Audio-clock time to start at; defaults to now. A sequencer passes the time it scheduled ahead. */
  startTime?: number
  /** Linear gain on this play alone, for a fade a caller drives; defaults to 1. */
  gain?: number
  /** Replays a logged play: reuses its pitch and noise seed and skips the lock, interval and cap decisions, which were taken live. */
  replay?: Pick<PlayLogEntry, 'pitchCents' | 'noiseSeed'>
}

/** A window, or anything that takes key and pointer listeners. */
export interface GestureTarget {
  addEventListener(type: string, listener: () => void): void
  removeEventListener(type: string, listener: () => void): void
}

export interface MixerOptions<Name extends string> {
  sounds: SoundEventTable<Name>
  /** Seeds pitch variance and noise, so a seeded run plays the same variation every time. */
  seed: number
  /** Where the first input is listened for. Omit it for an offline context, which needs no unlock. */
  gestureTarget?: GestureTarget
  /** Receives every play. The per-event log a check reads is here and in `mixer.playLog`. */
  onPlay?: (entry: PlayLogEntry) => void
  onDrop?: (entry: DroppedPlayEntry) => void
}

export interface Mixer<Name extends string> {
  play(sound: Name, options?: PlayOptions): PlayResult
  /** Sets one bus level in dB relative to its default. */
  setBusLevelDb(bus: BusName | 'master', decibels: number): void
  /** The safety compressor on master; read `compressor.reduction` for the check log. */
  readonly compressor: DynamicsCompressorNode
  /** The master gain node, the tap point for a meter or an offline render. */
  readonly master: GainNode
  readonly playLog: readonly PlayLogEntry[]
  readonly droppedLog: readonly DroppedPlayEntry[]
  isUnlocked(): boolean
  /** Voices still sounding at `time` (defaults to now). */
  voiceCount(time?: number): number
}

export const MIXER_DEFAULTS = {
  /** Most voices sounding at once across every sound. */
  voiceCap: 24,
  busLevelsDb: { music: -6, effects: 0, interface: -2 } satisfies Record<BusName, number>,
  masterLevelDb: 0,
  compressor: { thresholdDb: -6, kneeDb: 6, ratio: 12, attackSeconds: 0.003, releaseSeconds: 0.25 },
  duck: { attackSeconds: 0.08, releaseSeconds: 0.4 },
  /** Fade applied to a voice cut off by a higher-priority play. */
  stealFadeSeconds: 0.02,
} as const

const UNLOCK_GESTURES = ['keydown', 'pointerdown'] as const
const CENTS_PER_OCTAVE = 1200
/** A setTargetAtTime time constant reaches about 95% of its target after three of them. */
const TIME_CONSTANTS_PER_RAMP = 3
const SEED_SCALE = 0x7fffffff
const BUS_NAMES: BusName[] = ['music', 'effects', 'interface']

function canResume(context: BaseAudioContext): context is AudioContext {
  return 'resume' in context
}

interface Voice {
  id: number
  sound: string
  priority: number
  startTime: number
  endTime: number
  output: GainNode
  scheduled: ScheduledSound
}

/**
 * Master, music, effects and interface buses with a safety compressor on master, ducking, a global voice cap, per-sound
 * caps and minimum intervals, priority stealing, and a log of every play and every dropped play. Sound never starts
 * before the first keydown or pointerdown (unless no `gestureTarget` is given, as for an offline context).
 */
export function createMixer<Name extends string>(context: BaseAudioContext, { sounds, seed, gestureTarget, onPlay, onDrop }: MixerOptions<Name>): Mixer<Name> {
  const defaults = MIXER_DEFAULTS
  const master = context.createGain()
  master.gain.value = decibelsToGain(defaults.masterLevelDb)
  const compressor = context.createDynamicsCompressor()
  compressor.threshold.value = defaults.compressor.thresholdDb
  compressor.knee.value = defaults.compressor.kneeDb
  compressor.ratio.value = defaults.compressor.ratio
  compressor.attack.value = defaults.compressor.attackSeconds
  compressor.release.value = defaults.compressor.releaseSeconds
  master.connect(compressor).connect(context.destination)

  const buses = {} as Record<BusName, GainNode>
  for (const bus of BUS_NAMES) {
    buses[bus] = context.createGain()
    buses[bus].gain.value = decibelsToGain(defaults.busLevelsDb[bus])
  }
  // Ducking has its own gain so a duck never fights the music bus level a game sets.
  const musicDuck = context.createGain()
  buses.music.connect(musicDuck).connect(master)
  buses.effects.connect(master)
  buses.interface.connect(master)

  const random = createSeededRandom(seed)
  const busLevelsDb: Record<BusName, number> = { ...defaults.busLevelsDb }
  let masterLevelDb: number = defaults.masterLevelDb
  const playLog: PlayLogEntry[] = []
  const droppedLog: DroppedPlayEntry[] = []
  const voices: Voice[] = []
  const lastStartBySound = new Map<string, number>()
  let nextVoiceId = 1
  let unlocked = !gestureTarget
  let duckDepthDb = 0
  let duckUntil = 0

  if (gestureTarget) {
    const unlock = () => {
      for (const gesture of UNLOCK_GESTURES) gestureTarget.removeEventListener(gesture, unlock)
      unlocked = true
      if (canResume(context)) void context.resume()
    }
    for (const gesture of UNLOCK_GESTURES) gestureTarget.addEventListener(gesture, unlock)
  }

  const activeVoices = (time: number) => voices.filter((voice) => voice.endTime > time)
  const drop = (sound: string, reason: DropReason, audioTime: number, gameTime: number | undefined): PlayResult => {
    const entry: DroppedPlayEntry = { audioTime, gameTime, sound, reason }
    droppedLog.push(entry)
    onDrop?.(entry)
    return { status: 'dropped', reason }
  }

  const duck = (depthDb: number, holdSeconds: number, startTime: number) => {
    if (startTime >= duckUntil) duckDepthDb = 0
    duckDepthDb = Math.max(duckDepthDb, depthDb)
    duckUntil = Math.max(duckUntil, startTime + holdSeconds)
    const { attackSeconds, releaseSeconds } = defaults.duck
    musicDuck.gain.cancelScheduledValues(startTime)
    musicDuck.gain.setTargetAtTime(decibelsToGain(-duckDepthDb), startTime, attackSeconds / TIME_CONSTANTS_PER_RAMP)
    musicDuck.gain.setTargetAtTime(1, duckUntil, releaseSeconds / TIME_CONSTANTS_PER_RAMP)
  }

  return {
    compressor,
    master,
    playLog,
    droppedLog,
    isUnlocked: () => unlocked,
    voiceCount: (time = context.currentTime) => activeVoices(time).length,
    setBusLevelDb(bus, decibels) {
      if (bus === 'master') masterLevelDb = decibels
      else busLevelsDb[bus] = decibels
      const node = bus === 'master' ? master : buses[bus]
      node.gain.setTargetAtTime(decibelsToGain(decibels), context.currentTime, 0.01)
    },
    play(sound, { gameTime, startTime = context.currentTime, gain: playGain = 1, replay } = {}) {
      const event = sounds[sound]
      if (!unlocked && !replay) return drop(sound, 'locked', startTime, gameTime)
      const lastStart = lastStartBySound.get(sound)
      if (!replay && lastStart !== undefined && (startTime - lastStart) * 1000 < event.cooldownMs) return drop(sound, 'interval', startTime, gameTime)
      const sounding = activeVoices(startTime)
      if (!replay && sounding.filter((voice) => voice.sound === sound).length >= event.maxVoices) return drop(sound, 'sound-cap', startTime, gameTime)

      let stolenVoice: Voice | undefined
      if (!replay && sounding.length >= defaults.voiceCap) {
        // Lowest priority first, oldest first among equals; only a strictly higher-priority play may take a voice.
        stolenVoice = [...sounding].sort((first, second) => first.priority - second.priority || first.startTime - second.startTime)[0]
        if (!stolenVoice || stolenVoice.priority >= event.priority) return drop(sound, 'voice-cap', startTime, gameTime)
        stolenVoice.output.gain.cancelScheduledValues(startTime)
        stolenVoice.output.gain.setTargetAtTime(0, startTime, defaults.stealFadeSeconds / TIME_CONSTANTS_PER_RAMP)
        stolenVoice.scheduled.stop(startTime)
        stolenVoice.endTime = startTime
      }

      const drawnPitchCents = (random() * 2 - 1) * event.pitchVarianceCents
      const drawnNoiseSeed = Math.floor(random() * SEED_SCALE)
      const pitchCents = replay?.pitchCents ?? drawnPitchCents
      const noiseSeed = replay?.noiseSeed ?? drawnNoiseSeed
      const voiceGain = (decibelsToGain(event.targetPeakDbfs) / recipeNominalPeak(event.recipe)) * playGain
      const output = context.createGain()
      output.gain.value = voiceGain
      output.connect(buses[event.bus])
      const scheduled = scheduleRecipe(context, output, event.recipe, { startTime, seed: noiseSeed, pitchRatio: 2 ** (pitchCents / CENTS_PER_OCTAVE) })
      const voice: Voice = { id: nextVoiceId++, sound, priority: event.priority, startTime, endTime: scheduled.endTime, output, scheduled }
      voices.push(voice)
      lastStartBySound.set(sound, startTime)
      if (event.duckDb > 0) duck(event.duckDb, event.duckMs / 1000, startTime)
      // Finished voices leave the list once they can no longer count against any cap.
      for (let index = voices.length - 1; index >= 0; index--) if (voices[index]!.endTime <= startTime) voices.splice(index, 1)

      const entry: PlayLogEntry = {
        audioTime: startTime,
        gameTime,
        sound,
        bus: event.bus,
        voiceId: voice.id,
        peakDbfs: Math.round((event.targetPeakDbfs + gainToDecibels(playGain) + busLevelsDb[event.bus] + masterLevelDb) * 100) / 100,
        gain: voiceGain,
        pitchCents,
        noiseSeed,
        voiceCount: activeVoices(startTime).length,
        stolenVoiceId: stolenVoice?.id,
      }
      playLog.push(entry)
      onPlay?.(entry)
      return { status: 'played', voiceId: voice.id }
    },
  }
}
