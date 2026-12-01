import { musicNoise, musicNote, noteHz } from './notes.ts'
import type { MusicPattern, StepEntry } from './plan.ts'
import { defineSoundEvents, type SoundEvent } from '../mixer/sound-events.ts'

const STEPS_PER_BAR = 16

/** A layer sequence of `length` steps with the given steps filled. */
function steps(length: number, filled: Record<number, StepEntry>): StepEntry[] {
  return Array.from({ length }, (_, step) => filled[step])
}

/** Steps `first`, `first + interval`, ... below `length`, all holding `entry`. */
function every(length: number, interval: number, entry: StepEntry, first = 0): Record<number, StepEntry> {
  const filled: Record<number, StepEntry> = {}
  for (let step = first; step < length; step += interval) filled[step] = entry
  return filled
}

function notesAs<Prefix extends string>(prefix: Prefix, names: string[], row: (hz: number) => SoundEvent): Record<string, SoundEvent> {
  return Object.fromEntries(names.map((name) => [`${prefix}.${name}`, row(noteHz(name))]))
}

const ARENA = 'arena'
const arenaBassNotes = ['A1', 'F1', 'C2', 'G1', 'A2']
const arenaLeadNotes = ['E4', 'G4', 'A4', 'D4']
const arenaArpNotes = ['A3', 'C4', 'E4']

/** Tense arena loop: 140 BPM, A minor, Am | F | C | G. Layers join at 0, 0.25, 0.5, 0.75 and 0.9; arp (12 steps) drifts against the 16-step bar. */
export const ARENA_LOOP: MusicPattern = {
  name: 'arena-loop',
  bpm: 140,
  stepsPerBar: STEPS_PER_BAR,
  loop: true,
  sounds: defineSoundEvents({
    ...notesAs(`${ARENA}.bass`, arenaBassNotes, (hz) => musicNote({ shape: 'sawtooth', hz, durationSeconds: 0.2, filter: { kind: 'lowpass', fromHz: 500 }, peakDbfs: -20, maxVoices: 3 })),
    ...notesAs(`${ARENA}.lead`, arenaLeadNotes, (hz) => musicNote({ shape: 'sawtooth', hz, durationSeconds: 0.35, filter: { kind: 'lowpass', fromHz: 2200 }, peakDbfs: -26 })),
    ...notesAs(`${ARENA}.arp`, arenaArpNotes, (hz) => musicNote({ shape: 'square', hz, durationSeconds: 0.12, filter: { kind: 'lowpass', fromHz: 1500 }, peakDbfs: -32 })),
    [`${ARENA}.kick`]: musicNote({ shape: 'sine', hz: 50, durationSeconds: 0.18, peakDbfs: -18 }),
    [`${ARENA}.hat`]: musicNoise({ durationSeconds: 0.03, filter: { kind: 'highpass', fromHz: 7000 }, peakDbfs: -34, maxVoices: 2 }),
    [`${ARENA}.snare`]: musicNoise({ durationSeconds: 0.15, filter: { kind: 'bandpass', fromHz: 1800 }, peakDbfs: -26, maxVoices: 2 }),
    [`${ARENA}.snareBody`]: musicNote({ shape: 'triangle', hz: 200, durationSeconds: 0.12, peakDbfs: -28, maxVoices: 2 }),
    [`${ARENA}.tom`]: musicNote({ shape: 'sine', hz: 110, durationSeconds: 0.2, peakDbfs: -24, maxVoices: 4 }),
    [`${ARENA}.riser`]: musicNoise({ durationSeconds: 1.6, filter: { kind: 'bandpass', fromHz: 800 }, attackSeconds: 1.4, peakDbfs: -30, maxVoices: 1 }),
  }),
  layers: [
    {
      name: 'bass',
      minIntensity: 0,
      lengthSteps: STEPS_PER_BAR * 4,
      variants: [
        // Eighth-note pulses on the chord root, one bar each for Am, F, C and G.
        steps(STEPS_PER_BAR * 4, {
          ...every(STEPS_PER_BAR, 2, `${ARENA}.bass.A1`),
          ...every(STEPS_PER_BAR * 2, 2, `${ARENA}.bass.F1`, STEPS_PER_BAR),
          ...every(STEPS_PER_BAR * 3, 2, `${ARENA}.bass.C2`, STEPS_PER_BAR * 2),
          ...every(STEPS_PER_BAR * 4, 2, `${ARENA}.bass.G1`, STEPS_PER_BAR * 3),
        }),
        // The same bar line with the last pulse of each bar lifted an octave.
        steps(STEPS_PER_BAR * 4, {
          ...every(STEPS_PER_BAR, 2, `${ARENA}.bass.A1`),
          ...every(STEPS_PER_BAR * 2, 2, `${ARENA}.bass.F1`, STEPS_PER_BAR),
          ...every(STEPS_PER_BAR * 3, 2, `${ARENA}.bass.C2`, STEPS_PER_BAR * 2),
          ...every(STEPS_PER_BAR * 4, 2, `${ARENA}.bass.G1`, STEPS_PER_BAR * 3),
          14: `${ARENA}.bass.A2`,
        }),
      ],
    },
    { name: 'kick', minIntensity: 0, lengthSteps: STEPS_PER_BAR, variants: [steps(STEPS_PER_BAR, { 0: `${ARENA}.kick`, 4: `${ARENA}.kick`, 8: `${ARENA}.kick`, 12: `${ARENA}.kick` })] },
    {
      name: 'percussion',
      minIntensity: 0.25,
      lengthSteps: STEPS_PER_BAR,
      variants: [steps(STEPS_PER_BAR, { ...every(STEPS_PER_BAR, 2, `${ARENA}.hat`), 4: [`${ARENA}.snare`, `${ARENA}.snareBody`], 12: [`${ARENA}.snare`, `${ARENA}.snareBody`] })],
    },
    {
      name: 'arp',
      minIntensity: 0.5,
      lengthSteps: 12,
      variants: [
        steps(12, { ...every(12, 4, `${ARENA}.arp.A3`), ...every(12, 4, `${ARENA}.arp.C4`, 1), ...every(12, 4, `${ARENA}.arp.E4`, 2), ...every(12, 4, `${ARENA}.arp.C4`, 3) }),
        steps(12, { ...every(12, 4, `${ARENA}.arp.A3`), ...every(12, 4, `${ARENA}.arp.E4`, 1), ...every(12, 4, `${ARENA}.arp.C4`, 2), ...every(12, 4, `${ARENA}.arp.E4`, 3) }),
      ],
    },
    {
      name: 'lead',
      minIntensity: 0.75,
      lengthSteps: STEPS_PER_BAR * 2,
      variants: [
        steps(STEPS_PER_BAR * 2, { 0: `${ARENA}.lead.E4`, 3: `${ARENA}.lead.G4`, 5: `${ARENA}.lead.A4`, 16: `${ARENA}.lead.G4`, 18: `${ARENA}.lead.E4`, 20: `${ARENA}.lead.D4` }),
        steps(STEPS_PER_BAR * 2, { 0: `${ARENA}.lead.A4`, 4: `${ARENA}.lead.G4`, 8: `${ARENA}.lead.E4`, 16: `${ARENA}.lead.D4`, 19: `${ARENA}.lead.E4`, 22: `${ARENA}.lead.G4` }),
        steps(STEPS_PER_BAR * 2, { 2: `${ARENA}.lead.G4`, 6: `${ARENA}.lead.E4`, 8: `${ARENA}.lead.A4`, 18: `${ARENA}.lead.A4`, 21: `${ARENA}.lead.G4`, 24: `${ARENA}.lead.E4` }),
      ],
    },
    {
      name: 'fill',
      minIntensity: 0.9,
      lengthSteps: STEPS_PER_BAR * 8,
      variants: [steps(STEPS_PER_BAR * 8, { [STEPS_PER_BAR * 7]: `${ARENA}.riser`, 124: `${ARENA}.tom`, 125: `${ARENA}.tom`, 126: `${ARENA}.tom`, 127: `${ARENA}.tom` })],
    },
  ],
}

const CALM = 'calm'
const calmChords: string[][] = [
  ['D3', 'A3', 'E4'],
  ['G3', 'D4', 'A4'],
  ['C3', 'B3', 'E4'],
  ['A2', 'E3', 'G3'],
]
const calmBells = ['A5', 'C6', 'D6', 'F6', 'G6', 'A6']
const calmBassRoots = ['D2', 'G2', 'C2', 'A1']
const CALM_BELL_CHANCE = 0.4
const CALM_BELL_SLOT_STEPS = 8

/** Calm ambient bed: 64 BPM, D Dorian, a chord every 2 bars. Silence between bells is intentional. */
export const CALM_AMBIENT: MusicPattern = {
  name: 'calm-ambient',
  bpm: 64,
  stepsPerBar: STEPS_PER_BAR,
  loop: true,
  sounds: defineSoundEvents({
    ...notesAs(`${CALM}.pad`, [...new Set(calmChords.flat())], (hz) => musicNote({ shape: 'triangle', hz, durationSeconds: 7, attackSeconds: 1.2, filter: { kind: 'lowpass', fromHz: 1200 }, peakDbfs: -36, maxVoices: 8 })),
    ...notesAs(`${CALM}.bell`, calmBells, (hz) => musicNote({ shape: 'sine', hz, durationSeconds: 2.5, filter: { kind: 'lowpass', fromHz: 3000 }, peakDbfs: -32, maxVoices: 4 })),
    ...notesAs(`${CALM}.bass`, calmBassRoots, (hz) => musicNote({ shape: 'sine', hz, durationSeconds: 3, attackSeconds: 0.05, peakDbfs: -30, maxVoices: 2 })),
    [`${CALM}.brush`]: musicNoise({ durationSeconds: 0.2, filter: { kind: 'bandpass', fromHz: 5000 }, attackSeconds: 0.05, peakDbfs: -42, maxVoices: 2 }),
  }),
  layers: [
    {
      name: 'pad',
      minIntensity: 0,
      lengthSteps: STEPS_PER_BAR * 8,
      variants: [steps(STEPS_PER_BAR * 8, Object.fromEntries(calmChords.map((chord, index) => [index * STEPS_PER_BAR * 2, chord.map((name) => `${CALM}.pad.${name}`)])))],
    },
    {
      name: 'bells',
      minIntensity: 0.3,
      // 48 steps against the 128-step pad: the bells realign with the chords only every 384 steps.
      lengthSteps: 48,
      variants: [0, 1, 2].map((variant) => steps(48, Object.fromEntries(Array.from({ length: 48 / CALM_BELL_SLOT_STEPS }, (_, slot) => [slot * CALM_BELL_SLOT_STEPS, { sound: `${CALM}.bell.${calmBells[(slot * 2 + variant * 3) % calmBells.length]}`, chance: CALM_BELL_CHANCE }])))),
    },
    {
      name: 'bass',
      minIntensity: 0.6,
      lengthSteps: STEPS_PER_BAR * 4,
      variants: [steps(STEPS_PER_BAR * 4, Object.fromEntries(calmBassRoots.map((name, bar) => [bar * STEPS_PER_BAR, `${CALM}.bass.${name}`])))],
    },
    { name: 'brush', minIntensity: 0.6, lengthSteps: STEPS_PER_BAR, variants: [steps(STEPS_PER_BAR, { 4: `${CALM}.brush`, 12: `${CALM}.brush` })] },
  ],
}

const STING = 'victory'
const STING_DUCK_DB = 8
const STING_DUCK_MS = 3000
const stingFanfare = ['C4', 'E4', 'G4', 'C5']
const stingTriad = ['C5', 'E5', 'G5']
const stingBells = ['E6', 'G6', 'C7']
const STING_STEPS = 20

/**
 * Victory sting: one pass, 120 BPM, C major, 2.5 s, entering one step late so the final hit sound is not masked.
 * Its notes ride the effects bus and the bass hit ducks the music bus 8 dB for 3 s, so a looping bed under it dips.
 */
export const VICTORY_STING: MusicPattern = {
  name: 'victory-sting',
  bpm: 120,
  stepsPerBar: STEPS_PER_BAR,
  loop: false,
  sounds: defineSoundEvents({
    ...notesAs(`${STING}.fanfare`, stingFanfare, (hz) => musicNote({ shape: 'sawtooth', hz, durationSeconds: 0.25, filter: { kind: 'lowpass', fromHz: 3000 }, peakDbfs: -20, bus: 'effects' })),
    ...notesAs(`${STING}.triad`, stingTriad, (hz) => musicNote({ shape: 'square', hz, durationSeconds: 1.8, attackSeconds: 0.02, filter: { kind: 'lowpass', fromHz: 2500 }, peakDbfs: -24, bus: 'effects' })),
    [`${STING}.bass.C2`]: musicNote({ shape: 'sine', hz: noteHz('C2'), durationSeconds: 0.8, peakDbfs: -18, bus: 'effects', duckDb: STING_DUCK_DB, duckMs: STING_DUCK_MS }),
    [`${STING}.bass.G1`]: musicNote({ shape: 'sine', hz: noteHz('G1'), durationSeconds: 0.8, peakDbfs: -20, bus: 'effects' }),
    ...notesAs(`${STING}.sparkle`, stingBells, (hz) => musicNote({ shape: 'sine', hz, durationSeconds: 0.6, peakDbfs: -30, bus: 'effects' })),
  }),
  layers: [
    { name: 'fanfare', minIntensity: 0, lengthSteps: STING_STEPS, variants: [steps(STING_STEPS, { 1: `${STING}.fanfare.C4`, 2: `${STING}.fanfare.E4`, 3: `${STING}.fanfare.G4`, 4: `${STING}.fanfare.C5`, 5: stingTriad.map((name) => `${STING}.triad.${name}`) })] },
    { name: 'bass', minIntensity: 0, lengthSteps: STING_STEPS, variants: [steps(STING_STEPS, { 1: `${STING}.bass.C2`, 9: `${STING}.bass.G1` })] },
    {
      name: 'sparkle',
      minIntensity: 0,
      lengthSteps: STING_STEPS,
      variants: [
        steps(STING_STEPS, { 10: `${STING}.sparkle.E6`, 12: `${STING}.sparkle.G6`, 14: `${STING}.sparkle.C7` }),
        steps(STING_STEPS, { 10: `${STING}.sparkle.G6`, 12: `${STING}.sparkle.C7`, 14: `${STING}.sparkle.E6` }),
      ],
    },
  ],
}

export const MUSIC_PATTERNS = { ARENA_LOOP, CALM_AMBIENT, VICTORY_STING } as const
