import { arpeggio, type SoundRecipe } from './recipe.ts'
import { defineSoundEvents, type SoundEvent } from '../mixer/sound-events.ts'

/**
 * Starting points for twenty common game sounds, written as layers of tones and filtered noise so they run on any
 * audio context with no samples. Untuned by ear: each passes the offline peak check, and a game adjusts them.
 * Frequencies and shapes follow the game-creator sfx engine (MIT) where noted; the rest are original.
 */
const hitBody = (fromHz: number, releaseSeconds: number): SoundRecipe['layers'] => [
  { type: 'tone', shape: 'sine', fromHz, toHz: fromHz / 3, durationSeconds: releaseSeconds, gain: 0.6 },
  { type: 'noise', durationSeconds: releaseSeconds * 0.7, gain: 0.4, filter: { kind: 'lowpass', fromHz: 3000 } },
]

export const SOUND_RECIPES = {
  hit: { layers: hitBody(180, 0.11) },
  heavyHit: { layers: [...hitBody(110, 0.18), { type: 'tone', shape: 'sine', fromHz: 1200, durationSeconds: 0.04, gain: 0.25 }] },
  kill: {
    layers: [...hitBody(180, 0.11), { type: 'tone', shape: 'triangle', fromHz: 440, toHz: 220, startSeconds: 0.08, durationSeconds: 0.18, gain: 0.6 }],
  },
  pickup: {
    layers: [
      { type: 'tone', shape: 'square', fromHz: 880, durationSeconds: 0.07, gain: 0.5, filter: { kind: 'lowpass', fromHz: 5000 } },
      { type: 'tone', shape: 'square', fromHz: 1320, startSeconds: 0.07, durationSeconds: 0.1, gain: 0.5, filter: { kind: 'lowpass', fromHz: 5000 } },
    ],
  },
  uiClick: { layers: [{ type: 'tone', shape: 'sine', fromHz: 1000, durationSeconds: 0.04, gain: 1, filter: { kind: 'lowpass', fromHz: 4000 } }] },
  uiHover: { layers: [{ type: 'tone', shape: 'sine', fromHz: 700, durationSeconds: 0.025, gain: 1 }] },
  uiConfirm: { layers: arpeggio([523, 784], { shape: 'sine', stepSeconds: 0.06, gain: 0.5 }) },
  uiError: { layers: [{ type: 'tone', shape: 'triangle', fromHz: 180, toHz: 140, durationSeconds: 0.12, gain: 1 }] },
  dash: { layers: [{ type: 'noise', durationSeconds: 0.2, gain: 1, filter: { kind: 'bandpass', fromHz: 400, toHz: 2500, q: 2 } }] },
  jump: { layers: [{ type: 'tone', shape: 'triangle', fromHz: 260, toHz: 1040, durationSeconds: 0.16, gain: 1 }] },
  explosion: {
    layers: [
      { type: 'noise', durationSeconds: 0.5, gain: 0.6, filter: { kind: 'lowpass', fromHz: 2000, toHz: 150 } },
      { type: 'tone', shape: 'sine', fromHz: 70, toHz: 35, durationSeconds: 0.3, gain: 0.4 },
    ],
  },
  shoot: { layers: [{ type: 'tone', shape: 'sawtooth', fromHz: 900, toHz: 200, durationSeconds: 0.12, gain: 1, filter: { kind: 'lowpass', fromHz: 3000 } }] },
  levelUp: {
    layers: [
      ...arpeggio([523, 659, 784, 1047], { shape: 'triangle', stepSeconds: 0.08, noteSeconds: 0.3, gain: 0.35 }),
      ...arpeggio([1047, 1319, 1568, 2093], { shape: 'square', stepSeconds: 0.08, noteSeconds: 0.2, gain: 0.04, filter: { kind: 'lowpass', fromHz: 4000 } }),
    ],
  },
  lowHealth: {
    layers: [{ type: 'tone', shape: 'sine', fromHz: 220, durationSeconds: 0.25, gain: 1, tremoloHz: 4, filter: { kind: 'lowpass', fromHz: 1200 } }],
  },
  waveStart: {
    layers: [
      { type: 'tone', shape: 'sawtooth', fromHz: 110, durationSeconds: 0.7, gain: 0.3, attackSeconds: 0.05, filter: { kind: 'lowpass', fromHz: 900 } },
      { type: 'tone', shape: 'sawtooth', fromHz: 165, durationSeconds: 0.7, gain: 0.25, attackSeconds: 0.05, filter: { kind: 'lowpass', fromHz: 900 } },
      { type: 'noise', durationSeconds: 0.4, gain: 0.3, attackSeconds: 0.3, filter: { kind: 'bandpass', fromHz: 300, toHz: 3000 } },
    ],
  },
  waveClear: { layers: arpeggio([392, 523, 659], { shape: 'triangle', stepSeconds: 0.09, noteSeconds: 0.4, gain: 0.5 }) },
  damageTaken: {
    layers: [
      { type: 'tone', shape: 'sine', fromHz: 140, toHz: 70, durationSeconds: 0.2, gain: 0.6 },
      { type: 'noise', durationSeconds: 0.08, gain: 0.4, filter: { kind: 'lowpass', fromHz: 1500 } },
    ],
  },
  death: { layers: arpeggio([392, 329.63, 261.63, 220, 174.61], { shape: 'square', stepSeconds: 0.2, gain: 0.4, filter: { kind: 'lowpass', fromHz: 2000 } }) },
  powerup: { layers: [{ type: 'tone', shape: 'square', fromHz: 330, toHz: 990, durationSeconds: 0.25, gain: 1, filter: { kind: 'lowpass', fromHz: 4000 } }] },
  ambientBed: {
    layers: [
      { type: 'noise', durationSeconds: 8, gain: 0.6, attackSeconds: 1, filter: { kind: 'lowpass', fromHz: 400 } },
      { type: 'tone', shape: 'sine', fromHz: 55, durationSeconds: 8, gain: 0.3, attackSeconds: 1, tremoloHz: 0.07 },
    ],
  },
} as const satisfies Record<string, SoundRecipe>

export type StarterSoundName = keyof typeof SOUND_RECIPES

type EventRow = Omit<SoundEvent, 'recipe'>
const row = (bus: SoundEvent['bus'], priority: number, targetPeakDbfs: number, extra: Partial<EventRow> = {}): EventRow => ({
  bus,
  priority,
  cooldownMs: 0,
  maxVoices: 4,
  duckDb: 0,
  duckMs: 0,
  pitchVarianceCents: 0,
  targetPeakDbfs,
  ...extra,
})

/** Bus, priority, cooldown, caps, duck, pitch variance and target peak for each starter recipe, after the research note's numbers. */
const STARTER_ROWS: Record<StarterSoundName, EventRow> = {
  hit: row('effects', 5, -10, { cooldownMs: 50, maxVoices: 3, pitchVarianceCents: 100 }),
  heavyHit: row('effects', 7, -8, { cooldownMs: 80, maxVoices: 2, duckDb: 4, duckMs: 200, pitchVarianceCents: 50 }),
  kill: row('effects', 6, -9, { cooldownMs: 80, pitchVarianceCents: 80 }),
  pickup: row('effects', 4, -14, { pitchVarianceCents: 70 }),
  uiClick: row('interface', 3, -18, { maxVoices: 1 }),
  uiHover: row('interface', 1, -24, { maxVoices: 1 }),
  uiConfirm: row('interface', 3, -16, { maxVoices: 1 }),
  uiError: row('interface', 3, -16, { maxVoices: 1 }),
  dash: row('effects', 4, -14, { cooldownMs: 150, maxVoices: 2 }),
  jump: row('effects', 4, -14, { pitchVarianceCents: 60 }),
  explosion: row('effects', 8, -6, { cooldownMs: 120, maxVoices: 2, duckDb: 6, duckMs: 400, pitchVarianceCents: 100 }),
  shoot: row('effects', 3, -16, { cooldownMs: 60, pitchVarianceCents: 130 }),
  levelUp: row('effects', 9, -10, { maxVoices: 1, duckDb: 6, duckMs: 1000 }),
  lowHealth: row('effects', 6, -16, { cooldownMs: 1000, maxVoices: 1 }),
  waveStart: row('effects', 8, -10, { maxVoices: 1, duckDb: 4, duckMs: 600 }),
  waveClear: row('effects', 8, -12, { maxVoices: 1 }),
  damageTaken: row('effects', 9, -8, { maxVoices: 1, duckDb: 3, duckMs: 200 }),
  death: row('effects', 10, -10, { maxVoices: 1 }),
  powerup: row('effects', 7, -12, { maxVoices: 2 }),
  ambientBed: row('music', 0, -30, { maxVoices: 1 }),
}

/** The twenty starter sounds as a ready sound-event table; a game copies the rows it wants and tunes them. */
export const STARTER_SOUND_EVENTS = defineSoundEvents(
  Object.fromEntries(Object.entries(STARTER_ROWS).map(([name, eventRow]) => [name, { ...eventRow, recipe: SOUND_RECIPES[name as StarterSoundName] }])) as Record<StarterSoundName, SoundEvent>,
)
