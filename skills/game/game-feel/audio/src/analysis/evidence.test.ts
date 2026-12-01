import { describe, expect, it } from 'vitest'
import { MUSIC_PATTERNS } from '../music/patterns.ts'
import { renderPatternLoop } from '../music/render.ts'
import { measureLoopSeam } from './signal.ts'
import { summariseEvents } from './evidence.ts'
import type { PlayLogEntry } from '../mixer/mixer.ts'

const entry = (sound: string, peakDbfs: number): PlayLogEntry => ({ audioTime: 0, gameTime: 0, sound, bus: 'effects', voiceId: 1, peakDbfs, gain: 1, pitchCents: 0, noiseSeed: 1, voiceCount: 1, stolenVoiceId: undefined })

describe('summariseEvents', () => {
  it('counts plays and drops per declared sound and keeps the loudest peak; a sound that never played has no peak', () => {
    const summary = summariseEvents(['hit', 'win', 'never'], [entry('hit', -12), entry('hit', -9), entry('win', -14)], ['hit', 'hit'])
    expect(summary).toEqual([
      { sound: 'hit', plays: 2, drops: 2, peakDbfs: -9 },
      { sound: 'win', plays: 1, drops: 0, peakDbfs: -14 },
      { sound: 'never', plays: 0, drops: 0, peakDbfs: null },
    ])
  })
})

describe('renderPatternLoop', () => {
  it('gives every looping pattern a seam no sharper than its own steps', () => {
    for (const pattern of Object.values(MUSIC_PATTERNS).filter((candidate) => candidate.loop)) {
      const { samples, sampleRate } = renderPatternLoop(pattern, { seed: 1, intensity: 1 })
      expect(samples.length, pattern.name).toBeGreaterThan(sampleRate)
      expect(measureLoopSeam(samples, sampleRate).ratio, pattern.name).toBeLessThan(6)
    }
  })
})
