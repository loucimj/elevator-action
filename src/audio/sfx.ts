// Sound effects as 60 Hz register tracks, the way arcade sound drivers stored
// them: one frame per tick per voice. All original, generated from helpers.
import { clampVol, decay, envLevel, sustainDecay, type Envelope } from './envelope'
import { midiHz, tonePeriod } from './psg'

/** a = SFX tone voice, b = second tone voice (borrowed from the music bass), n = noise. */
export type Voice = 'a' | 'b' | 'n'

export interface Frame {
  period: number // tone period, or noise period (1..31); 0 = silent
  vol: number
}

export interface SfxDef {
  priority: number
  tracks: Partial<Record<Voice, Frame[]>>
}

export function sweep(fromHz: number, toHz: number, ticks: number, env: Envelope): Frame[] {
  const out: Frame[] = []
  for (let t = 0; t < ticks; t++) {
    const k = ticks === 1 ? 0 : t / (ticks - 1)
    const hz = fromHz * Math.pow(toHz / fromHz, k)
    out.push({ period: tonePeriod(hz), vol: envLevel(env, t) })
  }
  return out
}

export function notes(midi: readonly number[], each: number, env: Envelope): Frame[] {
  const out: Frame[] = []
  for (const n of midi) {
    for (let t = 0; t < each; t++) {
      out.push(
        n > 0 ? { period: tonePeriod(midiHz(n)), vol: envLevel(env, t) } : { period: 0, vol: 0 },
      )
    }
  }
  return out
}

export function noise(fromP: number, toP: number, ticks: number, env: Envelope): Frame[] {
  const out: Frame[] = []
  for (let t = 0; t < ticks; t++) {
    const k = ticks === 1 ? 0 : t / (ticks - 1)
    out.push({ period: Math.round(fromP + (toP - fromP) * k), vol: envLevel(env, t) })
  }
  return out
}

function silence(ticks: number): Frame[] {
  return Array.from({ length: ticks }, () => ({ period: 0, vol: 0 }))
}

function vibrato(frames: Frame[], depth: number): Frame[] {
  return frames.map((f, i) => ({
    ...f,
    period: f.period > 0 ? f.period + (i % 2 === 0 ? depth : -depth) : 0,
  }))
}

export type SfxName =
  | 'shoot'
  | 'enemyShoot'
  | 'jump'
  | 'kick'
  | 'enemyDown'
  | 'lamp'
  | 'door'
  | 'item'
  | 'allItems'
  | 'ding'
  | 'crush'
  | 'playerDown'
  | 'fallWhistle'
  | 'fallThud'
  | 'clear'
  | 'gameOver'
  | 'extraLife'
  | 'locked'
  | 'start'
  | 'pause'

const crackle: Frame[] = [1, 4, 2, 7, 1, 3, 9, 2, 5, 1, 12, 3, 2, 6, 1, 8].map((p, i) => ({
  period: p,
  vol: clampVol(14 - i * 0.8 - (i % 3 === 0 ? 3 : 0)),
}))

export const SFX: Record<SfxName, SfxDef> = {
  // agent's pistol: hard noise crack plus a fast falling blip
  shoot: {
    priority: 3,
    tracks: { n: noise(1, 6, 7, decay(15, 1, 7)), a: sweep(1600, 260, 7, decay(13, 1)) },
  },
  // wardens' guns: lower, buzzier, wobbling
  enemyShoot: {
    priority: 3,
    tracks: {
      n: noise(9, 18, 9, decay(13, 1, 5)),
      a: vibrato(sweep(520, 110, 10, decay(12, 1)), 6),
    },
  },
  jump: { priority: 2, tracks: { a: sweep(240, 940, 7, [10, 11, 11, 10, 9, 7, 4]) } },
  kick: {
    priority: 4,
    tracks: { n: noise(22, 31, 7, decay(15, 1, 8)), a: sweep(160, 55, 8, decay(13, 1, 6)) },
  },
  enemyDown: {
    priority: 3,
    tracks: { a: sweep(820, 120, 14, sustainDecay(12, 3)), n: noise(4, 12, 6, decay(9)) },
  },
  lamp: { priority: 4, tracks: { n: crackle, a: sweep(2400, 1500, 4, [9, 7, 4, 2]) } },
  door: {
    priority: 2,
    tracks: {
      a: [
        ...notes([43], 4, [9, 9, 8, 8]),
        ...notes([47], 4, [9, 8, 7, 6]),
        ...notes([50], 6, decay(8)),
      ],
      n: noise(20, 24, 4, [5, 4, 3, 2]),
    },
  },
  item: { priority: 5, tracks: { a: notes([76, 79, 83, 88, 91], 3, [13, 12, 10]) } },
  allItems: {
    priority: 6,
    tracks: {
      a: notes([72, 76, 79, 84, 79, 84, 88], 4, [13, 12, 11, 9]),
      b: notes([60, 64, 67, 72, 67, 72, 76], 4, [10, 9, 8, 7]),
    },
  },
  ding: {
    priority: 2,
    tracks: { a: [...notes([93], 8, sustainDecay(12, 2, 1)), ...notes([88], 24, decay(11, 2))] },
  },
  crush: {
    priority: 6,
    tracks: { n: noise(28, 31, 26, decay(15, 2, 0)), a: sweep(110, 40, 18, decay(14, 1, 4)) },
  },
  playerDown: {
    priority: 8,
    tracks: {
      a: notes([79, 78, 77, 76, 0, 72, 71, 70, 69, 0, 64, 63, 62, 0, 50], 5, [12, 11, 9, 6, 3]),
      b: notes([67, 66, 65, 64, 0, 60, 59, 58, 57, 0, 52, 51, 50, 0, 38], 5, [9, 8, 7, 5, 2]),
      n: noise(16, 31, 12, decay(12, 1)),
    },
  },
  fallWhistle: {
    priority: 7,
    tracks: { a: vibrato(sweep(2200, 180, 54, sustainDecay(11, 40, 2)), 2) },
  },
  fallThud: {
    priority: 9,
    tracks: { n: noise(24, 31, 14, decay(15, 1, 2)) },
  },
  clear: {
    priority: 9,
    tracks: {
      a: notes([62, 66, 69, 74, 0, 74, 76, 78, 78, 78, 81, 81, 81, 81], 6, sustainDecay(13, 3)),
      b: notes([50, 54, 57, 62, 0, 62, 64, 66, 66, 66, 69, 69, 69, 69], 6, sustainDecay(10, 3)),
      n: [...silence(24), ...noise(3, 3, 4, [10, 6, 3, 1])],
    },
  },
  gameOver: {
    priority: 9,
    tracks: {
      a: notes([69, 0, 65, 0, 62, 0, 61, 61, 62, 62, 62, 62], 10, sustainDecay(12, 6, 1)),
      b: notes([57, 0, 53, 0, 50, 0, 49, 49, 50, 50, 50, 50], 10, sustainDecay(9, 6, 1)),
    },
  },
  extraLife: {
    priority: 7,
    tracks: { a: notes([84, 88, 91, 96, 84, 88, 91, 96], 3, [13, 11, 8]) },
  },
  locked: { priority: 4, tracks: { a: notes([38, 0, 37], 7, [12, 12, 11, 10, 8, 4, 0]) } },
  start: {
    priority: 5,
    tracks: { a: notes([74, 81, 86], 4, [13, 12, 10, 8]), n: noise(2, 2, 3, [8, 4, 1]) },
  },
  pause: { priority: 5, tracks: { a: notes([81, 76], 4, [11, 9, 6, 2]) } },
}

export function sfxLength(def: SfxDef): number {
  return Math.max(0, ...Object.values(def.tracks).map((t) => t?.length ?? 0))
}
