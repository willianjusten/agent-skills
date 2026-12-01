/**
 * ZzFX is one sound source of the package, kept behind named fields: its positional parameter list is opaque, so a game
 * writes `{ frequency: 180, release: 0.1 }` and `zzfxParameters` returns the array `createSoundPlayer` and
 * `measureSounds` take. ZzFX is MIT (Frank Force); the jsfxr-derived presets below are seeds, after jsfxr's
 * example sounds (Unlicense, Eric Fredricksz / Tomas Pettersson).
 */
export interface ZzfxFields {
  volume?: number
  randomness?: number
  frequency?: number
  attack?: number
  sustain?: number
  release?: number
  /** 0 sine, 1 triangle, 2 saw, 3 tan, 4 noise. */
  shape?: number
  shapeCurve?: number
  slide?: number
  deltaSlide?: number
  pitchJump?: number
  pitchJumpTime?: number
  repeatTime?: number
  noise?: number
  modulation?: number
  bitCrush?: number
  delay?: number
  sustainVolume?: number
  decay?: number
  tremolo?: number
  filter?: number
}

/** ZzFX's own defaults, in positional order. */
const ZZFX_DEFAULTS: Required<ZzfxFields> = {
  volume: 1,
  randomness: 0.05,
  frequency: 220,
  attack: 0,
  sustain: 0,
  release: 0.1,
  shape: 0,
  shapeCurve: 1,
  slide: 0,
  deltaSlide: 0,
  pitchJump: 0,
  pitchJumpTime: 0,
  repeatTime: 0,
  noise: 0,
  modulation: 0,
  bitCrush: 0,
  delay: 0,
  sustainVolume: 1,
  decay: 0,
  tremolo: 0,
  filter: 0,
}

const ZZFX_PARAMETER_ORDER = Object.keys(ZZFX_DEFAULTS) as (keyof ZzfxFields)[]

/** The positional array ZzFX takes. Randomness defaults to 0 here so a sound is the same every play. */
export function zzfxParameters(fields: ZzfxFields): number[] {
  const merged = { ...ZZFX_DEFAULTS, randomness: 0, ...fields }
  return ZZFX_PARAMETER_ORDER.map((name) => merged[name])
}

export const JSFXR_PRESET_SEEDS = {
  pickupCoin: { frequency: 1200, sustain: 0.04, release: 0.2, shape: 0, pitchJump: 300, pitchJumpTime: 0.07 },
  laserShoot: { frequency: 900, shape: 2, slide: -40, sustain: 0.05, release: 0.12 },
  explosion: { frequency: 60, shape: 4, noise: 1, slide: -8, sustain: 0.15, release: 0.45 },
  powerUp: { frequency: 400, shape: 0, slide: 25, repeatTime: 0.1, sustain: 0.1, release: 0.3 },
  hitHurt: { frequency: 220, shape: 4, noise: 0.6, slide: -30, sustain: 0.02, release: 0.14 },
  jump: { frequency: 300, shape: 1, slide: 35, sustain: 0.05, release: 0.12 },
  blipSelect: { frequency: 800, shape: 2, sustain: 0.02, release: 0.08 },
} as const satisfies Record<string, ZzfxFields>
