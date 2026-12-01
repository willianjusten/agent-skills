import { clamp01 } from '../../math.ts'

/// <reference path="./zzfx.d.ts" />

export interface SoundPlayer<SoundName extends string> {
  play(sound: SoundName): void
  /**
   * Scales every sound from now on: 1 keeps the game's levels, 0 is silent. It sets ZzFX's master volume, which
   * ZzFX applies as a gain node in each sound's audio graph, so a muted game still builds and plays its graph.
   * Sounds are still dispatched (and recorded) while muted, so a playtest sees them. Call it before or after the audio unlocks.
   */
  setVolume(level: number): void
}

export interface SoundPlayerOptions<SoundName extends string> {
  /** Called for every dispatched sound, including those dropped while audio is still locked. */
  onDispatch?: (sound: SoundName) => void
}

const UNLOCK_GESTURES = ['keydown', 'pointerdown'] as const

/**
 * Browsers keep audio locked until a gesture, and ZzFX opens its AudioContext on import,
 * so ZzFX is loaded on the first key press or pointer press. Sounds before that are dropped.
 * `sounds` maps each sound name to its ZzFX parameter array.
 */
export function createSoundPlayer<SoundName extends string>(
  sounds: Record<SoundName, number[]>,
  gestureTarget: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  { onDispatch }: SoundPlayerOptions<SoundName> = {},
): SoundPlayer<SoundName> {
  let playSamples: ((...parameters: number[]) => unknown) | undefined
  let masterVolume: { volume: number } | undefined
  let stockVolume = 0
  let volumeScale = 1
  let unlocking: Promise<void> | undefined

  const unlock = async () => {
    const { zzfx, ZZFX } = await import('zzfx')
    await ZZFX.audioContext.resume()
    playSamples = zzfx
    masterVolume = ZZFX
    stockVolume = ZZFX.volume
  }
  const unlockOnce = () => {
    for (const gesture of UNLOCK_GESTURES) gestureTarget.removeEventListener(gesture, unlockOnce)
    unlocking ??= unlock().catch((error: unknown) => console.error('Sound unlock failed', error))
  }
  for (const gesture of UNLOCK_GESTURES) gestureTarget.addEventListener(gesture, unlockOnce)

  return {
    play(sound) {
      onDispatch?.(sound)
      // Muted: building the samples and a buffer source for a sound nobody hears is the whole cost, so skip it.
      if (volumeScale === 0) return
      if (masterVolume) masterVolume.volume = stockVolume * volumeScale
      playSamples?.(...sounds[sound])
    },
    setVolume(level) {
      volumeScale = clamp01(level)
    },
  }
}
