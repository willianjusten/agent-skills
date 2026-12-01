import type { SoundRecipe } from '../synth/recipe.ts'

export type BusName = 'music' | 'effects' | 'interface'

/**
 * One row of a game's sound-event table, declared once. Field names follow the per-event spec a sound designer
 * writes (event, priority, concurrency, cooldown, pitch range), after the Donchitos sound-designer template (MIT).
 */
export interface SoundEvent {
  recipe: SoundRecipe
  bus: BusName
  /** Higher wins: a full mixer drops the lowest-priority, oldest voice for a higher-priority play. */
  priority: number
  /** Minimum time between two plays of this event; a play inside it is dropped. */
  cooldownMs: number
  /** Most voices of this event that sound at once; a play over the cap is dropped. */
  maxVoices: number
  /** How far the music bus ducks while this event sounds; 0 for none. */
  duckDb: number
  /** How long the duck holds before the music recovers. */
  duckMs: number
  /** Each play shifts pitch by a seeded random amount within plus or minus this many cents. */
  pitchVarianceCents: number
  /** The event's sample peak in dBFS at the bus input, so the level is a stated number. */
  targetPeakDbfs: number
}

export type SoundEventTable<Name extends string> = Readonly<Record<Name, Readonly<SoundEvent>>>

/** Validates the table once, at declaration, and freezes it. */
export function defineSoundEvents<Name extends string>(table: Record<Name, SoundEvent>): SoundEventTable<Name> {
  for (const [name, event] of Object.entries<SoundEvent>(table)) {
    if (event.targetPeakDbfs > 0) throw new Error(`Sound event "${name}": targetPeakDbfs ${event.targetPeakDbfs} is above full scale`)
    if (event.maxVoices < 1) throw new Error(`Sound event "${name}": maxVoices must be at least 1`)
    if (event.cooldownMs < 0 || event.pitchVarianceCents < 0 || event.duckDb < 0 || event.duckMs < 0) throw new Error(`Sound event "${name}": cooldown, pitch variance and duck cannot be negative`)
    if (event.recipe.layers.length === 0) throw new Error(`Sound event "${name}": recipe has no layers`)
  }
  return Object.freeze({ ...table })
}
