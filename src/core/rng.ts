// mulberry32: tiny, fast, seedable PRNG. State is a plain number so it can
// live inside serialisable game state.
export interface Rng {
  state: number
}

export function makeRng(seed: number): Rng {
  return { state: seed >>> 0 }
}

export function next(rng: Rng): number {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0
  let t = rng.state
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function int(rng: Rng, min: number, max: number): number {
  return min + Math.floor(next(rng) * (max - min + 1))
}

export function chance(rng: Rng, p: number): boolean {
  return next(rng) < p
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  const item = items[Math.floor(next(rng) * items.length)]
  if (item === undefined) throw new Error('pick from empty list')
  return item
}

export function shuffle<T>(rng: Rng, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(next(rng) * (i + 1))
    const a = items[i] as T
    items[i] = items[j] as T
    items[j] = a
  }
  return items
}
