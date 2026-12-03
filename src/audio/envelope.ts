// 4-bit volume envelopes stepped at 60 Hz: one level per driver tick.

export type Envelope = readonly number[]

/** Decay from `start` to 0, holding each level for `hold` ticks. */
export function decay(start: number, hold = 1, floor = 0): Envelope {
  const out: number[] = []
  for (let v = clampVol(start); v >= floor; v--) for (let i = 0; i < hold; i++) out.push(v)
  return out
}

/** Hold a level, then decay. */
export function sustainDecay(level: number, sustain: number, hold = 1): Envelope {
  return [...Array.from({ length: sustain }, () => clampVol(level)), ...decay(level - 1, hold)]
}

/** Level at a tick; past the end the last value holds (0 for decays). */
export function envLevel(env: Envelope, tick: number): number {
  if (env.length === 0 || tick < 0) return 0
  return env[Math.min(tick, env.length - 1)] ?? 0
}

export function clampVol(v: number): number {
  return Math.max(0, Math.min(15, Math.round(v)))
}
