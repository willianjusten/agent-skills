import type { Mixer, PlayLogEntry } from '../mixer/mixer.ts'
import { RENDER_SAMPLE_RATE } from '../synth/recipe-render.ts'
import { decibelsToGain, recipeDurationSeconds, recipeNominalPeak } from '../synth/recipe.ts'
import { createMixer } from '../mixer/mixer.ts'
import { analyseSignal, measureLoopSeam, type LoopSeam, type SignalAnalysis } from './signal.ts'
import type { SoundEventTable } from '../mixer/sound-events.ts'
import { encodeWav16 } from './wav.ts'

/** Seconds of silence rendered after the last play, so its tail is counted. */
const RENDER_TAIL_SECONDS = 0.5

export interface SoundEventSummary {
  sound: string
  plays: number
  /** Plays the mixer dropped (cooldown, caps, locked). */
  drops: number
  /** Loudest analytic peak over the plays, in dBFS at the master input. Null when the sound never played. */
  peakDbfs: number | null
}

export interface LoopEvidence {
  name: string
  seam: LoopSeam
}

/** What a session's sound looked like, as plain data a page returns to a check. */
export interface SoundEvidence {
  /** Every sound the game declared. */
  declared: string[]
  events: SoundEventSummary[]
  /** The play log rendered offline through the real mixer graph and measured; null when nothing played. */
  render: SignalAnalysis | null
  loops: LoopEvidence[]
  /** The render as a base64 16-bit WAV, when asked for. */
  wavBase64?: string
}

export function summariseEvents(declared: readonly string[], playLog: readonly PlayLogEntry[], droppedSounds: readonly string[]): SoundEventSummary[] {
  return declared.map((sound) => {
    const plays = playLog.filter((entry) => entry.sound === sound)
    return {
      sound,
      plays: plays.length,
      drops: droppedSounds.filter((dropped) => dropped === sound).length,
      peakDbfs: plays.length === 0 ? null : Math.max(...plays.map((entry) => entry.peakDbfs)),
    }
  })
}

const base64 = (bytes: Uint8Array) => {
  let text = ''
  for (let start = 0; start < bytes.length; start += 0x8000) text += String.fromCharCode(...bytes.subarray(start, start + 0x8000))
  return btoa(text)
}

/**
 * Replays a play log through a fresh mixer on a real OfflineAudioContext (browser only), at each play's `gameTime` in seconds
 * (or its `audioTime` when the caller passed no game time), with the logged pitch and noise seed. Cooldowns and caps are not
 * re-decided. The render therefore has the real synth, buses, ducking and compressor, and is deterministic for a log.
 */
export async function renderPlayLog<Name extends string>(sounds: SoundEventTable<Name>, playLog: readonly PlayLogEntry[], { sampleRate = RENDER_SAMPLE_RATE, seed = 1 } = {}): Promise<Float32Array> {
  const timeOf = (entry: PlayLogEntry) => entry.gameTime ?? entry.audioTime
  // The log is typed `string` so it can cross the page boundary; the mixer that wrote it only logs names from this `sounds` table.
  const nameOf = (entry: PlayLogEntry) => entry.sound as Name
  const endSeconds = Math.max(0, ...playLog.map((entry) => timeOf(entry) + recipeDurationSeconds(sounds[nameOf(entry)].recipe))) + RENDER_TAIL_SECONDS
  const context = new OfflineAudioContext(1, Math.ceil(endSeconds * sampleRate), sampleRate)
  const mixer = createMixer(context, { sounds, seed })
  for (const entry of [...playLog].sort((first, second) => timeOf(first) - timeOf(second))) {
    const name = nameOf(entry)
    const event = sounds[name]
    const playGain = entry.gain / (decibelsToGain(event.targetPeakDbfs) / recipeNominalPeak(event.recipe))
    mixer.play(name, { startTime: timeOf(entry), gameTime: entry.gameTime, gain: playGain, replay: entry })
  }
  return (await context.startRendering()).getChannelData(0)
}

export interface SoundEvidenceOptions<Name extends string> {
  mixer: Mixer<Name>
  sounds: SoundEventTable<Name>
  /** Sounds that must fire in a bot run; defaults to every key of `sounds`. */
  declared?: readonly string[]
  /** Music or ambience that loops as a buffer: each returns one cycle, which is checked for a click at the wrap. */
  loops?: Record<string, () => { samples: ArrayLike<number>; sampleRate: number }>
}

/** The handle's `sounds` entry for a game that plays through the mixer. */
export function createSoundEvidence<Name extends string>({ mixer, sounds, declared = Object.keys(sounds), loops = {} }: SoundEvidenceOptions<Name>) {
  return {
    declared,
    async analyse({ wav = false }: { wav?: boolean } = {}): Promise<SoundEvidence> {
      const playLog = [...mixer.playLog]
      const events = summariseEvents(declared, playLog, mixer.droppedLog.map((entry) => entry.sound))
      const rendered = playLog.length === 0 ? null : await renderPlayLog(sounds, playLog)
      return {
        declared: [...declared],
        events,
        render: rendered ? analyseSignal(rendered, RENDER_SAMPLE_RATE) : null,
        loops: Object.entries(loops).map(([name, loop]) => {
          const { samples, sampleRate } = loop()
          return { name, seam: measureLoopSeam(samples, sampleRate) }
        }),
        ...(wav && rendered ? { wavBase64: base64(encodeWav16(rendered, RENDER_SAMPLE_RATE)) } : {}),
      }
    },
  }
}
