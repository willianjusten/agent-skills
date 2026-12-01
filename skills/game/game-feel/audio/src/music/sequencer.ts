import { initialLevels, patternLengthSteps, planBar, stepSeconds, type MusicPattern, type PlannedNote } from './plan.ts'
import type { Mixer } from '../mixer/mixer.ts'
import { clamp01 } from '../math.ts'

export interface ScheduledNote extends PlannedNote {
  bar: number
  /** Audio-clock time the note starts at. */
  time: number
}

export interface SequencerOptions {
  /** Time the clock reads, normally `context.currentTime`; pass a fake in tests. */
  now: () => number
  pattern: MusicPattern
  seed: number
  intensity?: number
  /** How far ahead of the clock notes are handed to the mixer. */
  lookaheadSeconds?: number
  /** Gap between `start` and the first step. */
  startDelaySeconds?: number
  /**
   * Maps a note's audio-clock start time to the game's own clock in seconds, so the note is logged (and replayed by the sound check) at game time.
   * Normally `(audioTime) => gameSecondsNow() + (audioTime - context.currentTime)`. Without it notes carry no game time.
   */
  gameTimeAt?: (audioTime: number) => number
  /** Starts calling `tick` over and over and returns a way to stop; defaults to a 25 ms interval. */
  schedule?: (tick: () => void) => () => void
  onFinish?: () => void
}

export interface Sequencer {
  /** Fixes step zero on the audio clock and starts ticking. */
  start(): void
  stop(): void
  /** Schedules every note that falls inside the lookahead window. `start` calls it on a timer; tests call it by hand. */
  tick(): void
  /** Sets the intensity from 0 to 1; layers gate and fade on the next bar line that has not been planned yet. */
  setIntensity(intensity: number): void
  readonly intensity: number
  /** Every note handed to the mixer, in order. */
  readonly scheduled: readonly ScheduledNote[]
  /** Audio-clock time the bar starts at, once started. */
  barStartTime(bar: number): number
  readonly finished: boolean
}

export const SEQUENCER_DEFAULTS = { lookaheadSeconds: 0.2, startDelaySeconds: 0.05, tickIntervalMs: 25 } as const

/**
 * A lookahead step sequencer on the audio clock. It plans a bar when the bar's first step enters the lookahead
 * window, then plays each note through the mixer at its own start time, so music sits on the music bus and ducks
 * under effects like any other sound.
 */
export function createSequencer(mixer: Mixer<string>, options: SequencerOptions): Sequencer {
  const { now, pattern, seed, lookaheadSeconds = SEQUENCER_DEFAULTS.lookaheadSeconds, startDelaySeconds = SEQUENCER_DEFAULTS.startDelaySeconds, gameTimeAt, onFinish } = options
  const schedule = options.schedule ?? ((tick) => {
    const handle = setInterval(tick, SEQUENCER_DEFAULTS.tickIntervalMs)
    return () => clearInterval(handle)
  })
  const secondsPerStep = stepSeconds(pattern)
  const lengthSteps = patternLengthSteps(pattern)
  const scheduled: ScheduledNote[] = []
  let intensity = options.intensity ?? 1
  let originTime: number | undefined
  let cancelTicking: (() => void) | undefined
  let nextBar = 0
  let levels = initialLevels(pattern, intensity)
  let finished = false

  const barStartTime = (bar: number) => (originTime ?? 0) + bar * pattern.stepsPerBar * secondsPerStep

  const stop = () => {
    cancelTicking?.()
    cancelTicking = undefined
  }

  const tick = () => {
    if (originTime === undefined || finished) return
    const horizon = now() + lookaheadSeconds
    while (barStartTime(nextBar) < horizon) {
      const bar = nextBar++
      const plan = planBar(pattern, { seed, bar, fromLevels: levels, intensity })
      levels = plan.endLevels
      for (const note of plan.notes) {
        const time = barStartTime(bar) + note.step * secondsPerStep
        mixer.play(note.sound, { startTime: time, gain: note.gain, gameTime: gameTimeAt?.(time) })
        scheduled.push({ ...note, bar, time })
      }
      if ((bar + 1) * pattern.stepsPerBar >= lengthSteps) {
        finished = true
        stop()
        onFinish?.()
        return
      }
    }
  }

  return {
    start() {
      originTime = now() + startDelaySeconds
      cancelTicking = schedule(tick)
      tick()
    },
    stop,
    tick,
    setIntensity(value) {
      intensity = clamp01(value)
    },
    get intensity() {
      return intensity
    },
    scheduled,
    barStartTime,
    get finished() {
      return finished
    },
  }
}
