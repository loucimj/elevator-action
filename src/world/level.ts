import {
  CAR_W,
  DOOR_W,
  EXIT_X,
  FLOORS,
  RAMP_SPAN,
  SHAFT_COLUMNS,
  WALL_L,
  WALL_R,
} from '../core/constants'
import { chance, int, makeRng, next, pick, shuffle, type Rng } from '../core/rng'

export interface ShaftDef {
  id: number
  x: number
  a: number // top floor served
  b: number // bottom floor served
  startFloor: number
}

export type RampKind = 'stairs' | 'escalator'

export interface RampDef {
  id: number
  kind: RampKind
  floor: number // connects floor -> floor + 1
  xTop: number
  xBottom: number
}

export interface DoorDef {
  id: number
  floor: number
  x: number
  marked: boolean
}

export interface LightDef {
  id: number
  floor: number
  x: number
}

export interface Level {
  building: number
  seed: number
  shafts: ShaftDef[]
  ramps: RampDef[]
  doors: DoorDef[]
  lights: LightDef[]
  tints: number[]
}

interface Span {
  x0: number
  x1: number
}

type Occupancy = Span[][]

function free(occ: Occupancy, f: number, x0: number, x1: number): boolean {
  return (occ[f] ?? []).every((s) => x1 <= s.x0 || x0 >= s.x1)
}

function mark(occ: Occupancy, f: number, x0: number, x1: number): void {
  occ[f]?.push({ x0, x1 })
}

function columnFree(occ: Occupancy, x: number, a: number, b: number): boolean {
  for (let f = a; f <= b; f++) if (!free(occ, f, x - 2, x + CAR_W + 2)) return false
  return true
}

function placeShaft(
  rng: Rng,
  occ: Occupancy,
  shafts: ShaftDef[],
  a: number,
  b: number,
): ShaftDef | null {
  const cols = shuffle(rng, [...SHAFT_COLUMNS])
  for (const x of cols) {
    if (!columnFree(occ, x, a, b)) continue
    const shaft: ShaftDef = { id: shafts.length, x, a, b, startFloor: a === 0 ? 0 : int(rng, a, b) }
    for (let f = a; f <= b; f++) mark(occ, f, x - 2, x + CAR_W + 2)
    shafts.push(shaft)
    return shaft
  }
  return null
}

function placeRamp(rng: Rng, occ: Occupancy, ramps: RampDef[], f: number): RampDef | null {
  const kind: RampKind = chance(rng, 0.5) ? 'stairs' : 'escalator'
  for (let tries = 0; tries < 24; tries++) {
    const dir = chance(rng, 0.5) ? 1 : -1
    const xTop = int(rng, WALL_L + 20, WALL_R - 20)
    const xBottom = xTop + dir * RAMP_SPAN
    const lo = Math.min(xTop, xBottom) - 10
    const hi = Math.max(xTop, xBottom) + 10
    if (lo < WALL_L + 4 || hi > WALL_R - 4) continue
    if (f + 1 === FLOORS && hi > EXIT_X - 6) continue
    if (!free(occ, f, xTop - 12, xTop + 12) || !free(occ, f + 1, lo, hi)) continue
    const ramp: RampDef = { id: ramps.length, kind, floor: f, xTop, xBottom }
    mark(occ, f, xTop - 12, xTop + 12)
    mark(occ, f + 1, lo, hi)
    ramps.push(ramp)
    return ramp
  }
  return null
}

export function markedDoorCount(building: number): number {
  return 6 + Math.min(building - 1, 4)
}

export function levelSeed(baseSeed: number, building: number): number {
  return (baseSeed ^ Math.imul(building, 0x9e3779b1)) >>> 0
}

/** Generates a reproducible building from a seed. Pure: no globals, no DOM. */
export function generateLevel(building: number, seed: number): Level {
  const rng = makeRng(levelSeed(seed, building))
  const occ: Occupancy = Array.from({ length: FLOORS + 1 }, () => [])
  // keep the roof spawn point and the garage exit clear
  mark(occ, 0, WALL_L, WALL_L + 24)
  mark(occ, FLOORS, EXIT_X - 4, WALL_R)

  const shafts: ShaftDef[] = []
  const ramps: RampDef[] = []
  let f = 0
  while (f < FLOORS) {
    if (f > 0 && chance(rng, 0.3) && placeRamp(rng, occ, ramps, f)) {
      f += 1
      continue
    }
    let placed: ShaftDef | null = null
    for (let len = Math.min(int(rng, 2, 6), FLOORS - f); len >= 1 && !placed; len--) {
      placed = placeShaft(rng, occ, shafts, f, f + len)
    }
    if (!placed) {
      if (placeRamp(rng, occ, ramps, f)) {
        f += 1
        continue
      }
      throw new Error(`level generation failed at floor ${f}`)
    }
    // sometimes a second, overlapping shaft for alternative routes
    if (chance(rng, 0.55)) {
      const s = int(rng, placed.a, Math.max(placed.a, placed.b - 1))
      const e = Math.min(FLOORS, s + int(rng, 2, 4))
      placeShaft(rng, occ, shafts, s, e)
    }
    f = placed.b
  }

  // doors
  const doors: DoorDef[] = []
  for (let fl = 1; fl <= FLOORS; fl++) {
    const want = fl === FLOORS ? int(rng, 1, 2) : int(rng, 2, 3)
    let made = 0
    for (let tries = 0; tries < 40 && made < want; tries++) {
      const x = int(rng, WALL_L + 6, WALL_R - 6 - DOOR_W)
      if (!free(occ, fl, x - 8, x + DOOR_W + 8)) continue
      mark(occ, fl, x - 8, x + DOOR_W + 8)
      doors.push({ id: doors.length, floor: fl, x, marked: false })
      made++
    }
  }

  // marked doors: one per band so they spread over the whole tower
  const count = markedDoorCount(building)
  const bandSize = (FLOORS - 1) / count
  for (let i = 0; i < count; i++) {
    const lo = 1 + Math.floor(i * bandSize)
    const hi = Math.max(lo, Math.floor((i + 1) * bandSize))
    const candidates = doors.filter((d) => !d.marked && d.floor >= lo && d.floor <= hi)
    const pool =
      candidates.length > 0 ? candidates : doors.filter((d) => !d.marked && d.floor < FLOORS)
    if (pool.length > 0) pick(rng, pool).marked = true
  }

  // ceiling lights (only clash with shafts, they hang from the ceiling)
  const lights: LightDef[] = []
  for (let fl = 1; fl <= FLOORS; fl++) {
    const want = int(rng, 1, 2)
    const shaftCols = shafts.filter((s) => fl >= s.a && fl <= s.b)
    let made = 0
    for (let tries = 0; tries < 30 && made < want; tries++) {
      const x = int(rng, WALL_L + 16, WALL_R - 24)
      if (shaftCols.some((s) => x + 10 > s.x - 4 && x - 2 < s.x + CAR_W + 4)) continue
      if (lights.some((l) => l.floor === fl && Math.abs(l.x - x) < 40)) continue
      lights.push({ id: lights.length, floor: fl, x })
      made++
    }
  }

  const tints = Array.from({ length: FLOORS + 1 }, () => Math.floor(next(rng) * 4))
  return { building, seed, shafts, ramps, doors, lights, tints }
}

/** True when floor f and f + 1 are linked by a shaft or a ramp. */
export function floorsConnected(level: Level, f: number): boolean {
  return (
    level.shafts.some((s) => s.a <= f && s.b >= f + 1) || level.ramps.some((r) => r.floor === f)
  )
}
