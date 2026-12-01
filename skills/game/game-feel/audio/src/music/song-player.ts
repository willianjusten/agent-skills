import { createMixer } from '../mixer/mixer.ts'
import type { MusicPattern } from './plan.ts'
import { createSequencer } from './sequencer.ts'

export interface SongPlayerOptions {
  pattern: MusicPattern
  seed: number
  /** dB over the music bus default. A song that is the only sound can lift the bus (8 dB puts a -20 dBFS render near -12 dBFS). */
  musicLiftDb?: number
  /** Called inside the first press, once the song has started (hide a "click for sound" hint here). */
  onStart?: () => void
  /** Where the first press is listened for; `window` by default. */
  gestureTarget?: Pick<Window, 'addEventListener' | 'removeEventListener'>
}

export interface SongPlayer {
  /** Where the song is in the listener's ears, in seconds since bar 0, or null before the first press. */
  songSeconds(): number | null
}

/**
 * Plays a pattern live from the first key or pointer press. The audio context is made inside that press, so a page
 * nobody touches (check, record) creates none and logs no autoplay warning. Drive visuals from `songSeconds()` when it
 * is not null and from the experiment clock otherwise, reading the same band table, so recordings react as the live page.
 */
export function createSongPlayer({ pattern, seed, musicLiftDb = 0, onStart, gestureTarget = window }: SongPlayerOptions): SongPlayer {
  let songClock: (() => number) | null = null
  const start = () => {
    gestureTarget.removeEventListener('pointerdown', start)
    gestureTarget.removeEventListener('keydown', start)
    const context = new AudioContext()
    const mixer = createMixer(context, { sounds: pattern.sounds, seed })
    if (musicLiftDb !== 0) mixer.setBusLevelDb('music', musicLiftDb)
    const sequencer = createSequencer(mixer, { now: () => context.currentTime, pattern, seed, intensity: 1 })
    sequencer.start()
    // What is heard now left the graph outputLatency seconds ago.
    songClock = () => context.currentTime - (context.outputLatency || 0) - sequencer.barStartTime(0)
    onStart?.()
  }
  gestureTarget.addEventListener('pointerdown', start)
  gestureTarget.addEventListener('keydown', start)
  return { songSeconds: () => (songClock ? songClock() : null) }
}
