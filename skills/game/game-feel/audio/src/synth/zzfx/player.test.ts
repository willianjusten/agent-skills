import { describe, expect, it, vi } from 'vitest'

const zzfxCalls: number[][] = []
const zzfxVolumes: number[] = []
const zzfxMaster = { audioContext: { resume: async () => {} }, volume: 0.3 }
vi.mock('zzfx', () => ({
  zzfx: (...parameters: number[]) => void (zzfxCalls.push(parameters), zzfxVolumes.push(zzfxMaster.volume)),
  ZZFX: zzfxMaster,
}))

const { createSoundPlayer } = await import('./player.ts')

function createGestureTarget() {
  const listeners = new Map<string, () => void>()
  return {
    target: {
      addEventListener: (name: string, listener: () => void) => void listeners.set(name, listener),
      removeEventListener: (name: string) => void listeners.delete(name),
    },
    fire: (name: string) => listeners.get(name)?.(),
  }
}

const SOUNDS = { pickup: [1.2, 0, 1675] }

describe('createSoundPlayer', () => {
  it('reports every dispatched sound but drops the audio until a gesture unlocks it', () => {
    zzfxCalls.length = 0
    const gestures = createGestureTarget()
    const dispatched: string[] = []
    const player = createSoundPlayer(SOUNDS, gestures.target as unknown as Window, { onDispatch: (sound) => dispatched.push(sound) })
    player.play('pickup')
    expect(dispatched).toEqual(['pickup'])
    expect(zzfxCalls).toEqual([])
  })

  it('plays the sound list entry once a key press has unlocked audio', async () => {
    zzfxCalls.length = 0
    const gestures = createGestureTarget()
    const player = createSoundPlayer(SOUNDS, gestures.target as unknown as Window)
    gestures.fire('keydown')
    await vi.waitFor(() => {
      player.play('pickup')
      expect(zzfxCalls.length).toBeGreaterThan(0)
    })
    expect(zzfxCalls[0]).toEqual([1.2, 0, 1675])
  })

  it('scales the master volume with setVolume, keeping the stock level at 1, and stays silent at 0 while still dispatching', async () => {
    zzfxCalls.length = 0
    zzfxVolumes.length = 0
    const gestures = createGestureTarget()
    const dispatched: string[] = []
    const player = createSoundPlayer(SOUNDS, gestures.target as unknown as Window, { onDispatch: (sound) => dispatched.push(sound) })
    gestures.fire('keydown')
    await vi.waitFor(() => {
      player.play('pickup')
      expect(zzfxCalls.length).toBeGreaterThan(0)
    })
    player.setVolume(0.5)
    player.play('pickup')
    player.setVolume(0)
    const dispatchedBefore = dispatched.length
    player.play('pickup')
    expect(dispatched.length).toBe(dispatchedBefore + 1)
    player.setVolume(1)
    player.play('pickup')
    // Muted, the sound is not built at all.
    expect(zzfxVolumes.slice(-3)).toEqual([0.3, 0.15, 0.3])
    expect(dispatched.length).toBeGreaterThanOrEqual(zzfxCalls.length)
  })

  it('builds nothing while muted, and plays at the volume set before the audio unlocked once it is raised', async () => {
    zzfxCalls.length = 0
    zzfxVolumes.length = 0
    zzfxMaster.volume = 0.3
    const gestures = createGestureTarget()
    const player = createSoundPlayer(SOUNDS, gestures.target as unknown as Window)
    player.setVolume(0)
    gestures.fire('keydown')
    await new Promise((resolve) => setTimeout(resolve, 50))
    player.play('pickup')
    expect(zzfxCalls).toEqual([])
    player.setVolume(0.5)
    await vi.waitFor(() => {
      player.play('pickup')
      expect(zzfxCalls.length).toBeGreaterThan(0)
    })
    expect(zzfxVolumes[0]).toBe(0.15)
  })
})
