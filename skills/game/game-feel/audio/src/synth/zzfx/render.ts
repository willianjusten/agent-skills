/// <reference path="./zzfx.d.ts" />
import { createSeededRandom } from '../../math.ts'
import { measureSamples, type SoundMeasurement } from '../../analysis/measure.ts'

const MEASURE_SEED = 1

/**
 * Renders each sound's ZzFX parameters offline, with no real-time audio: the synth builds the samples, an
 * OfflineAudioContext applies the gain a player hears at the sound control's default level (ZzFX's stock master volume
 * times `volumeScale`), and the result is measured. Browser only: it needs OfflineAudioContext.
 */
export async function measureSounds(sounds: Record<string, number[]>, { volumeScale = 1 }: { volumeScale?: number } = {}): Promise<Record<string, SoundMeasurement>> {
  const { ZZFX } = await import('zzfx')
  const measured: Record<string, SoundMeasurement> = {}
  const originalRandom = Math.random
  for (const [name, parameters] of Object.entries(sounds)) {
    // ZzFX draws its noise from Math.random and takes no seed, so the global is swapped for the one call that builds the samples.
    Math.random = createSeededRandom(MEASURE_SEED)
    let samples: Float32Array | number[]
    try {
      samples = ZZFX.buildSamples(...parameters)
    } finally {
      Math.random = originalRandom
    }
    const context = new OfflineAudioContext(1, Math.max(1, samples.length), ZZFX.sampleRate)
    const buffer = context.createBuffer(1, Math.max(1, samples.length), ZZFX.sampleRate)
    buffer.getChannelData(0).set(samples)
    const source = context.createBufferSource()
    source.buffer = buffer
    const gain = context.createGain()
    gain.gain.value = ZZFX.volume * volumeScale
    source.connect(gain).connect(context.destination)
    source.start()
    const rendered = await context.startRendering()
    measured[name] = measureSamples(rendered.getChannelData(0), ZZFX.sampleRate)
  }
  return measured
}
