const UINT32_RANGE = 4294967296

/** `value` held between 0 and 1. */
export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/** `value` wrapped into [0, period), also for negative values (the `%` operator keeps the sign). */
export function wrapPositive(value: number, period: number): number {
  return ((value % period) + period) % period
}

/** mulberry32: same seed, same sequence of numbers in [0, 1) on every JS engine. */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / UINT32_RANGE
  }
}
