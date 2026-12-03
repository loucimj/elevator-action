import {
  CAR_H,
  CAR_W,
  FLOOR_H,
  FLOORS,
  SCREEN_W,
  SLAB,
  TOP,
  WALL_L,
  WALL_R,
  WORLD_H,
} from '../core/constants'
import { clamp } from '../core/math'
import type { Rect, Solid } from '../core/types'
import type { Level } from './level'

/** Y of the walking surface (top of the slab) of floor f. Floor 0 is the roof. */
export function slabY(f: number): number {
  return TOP + f * FLOOR_H
}

/** Top of the room of floor f (bottom face of the slab above). */
export function roomTop(f: number): number {
  return slabY(f - 1) + SLAB
}

/** Y of an elevator car's top edge when it stands at floor f. */
export function carTopAt(f: number): number {
  return slabY(f) - CAR_H + SLAB
}

/** Floor whose room contains a point at feet height y. */
export function floorAtFeet(y: number): number {
  return clamp(Math.ceil((y - TOP - 0.01) / FLOOR_H), 0, FLOORS)
}

/** Human label for a floor index: roof, numbered floors counting down, garage. */
export function floorLabel(f: number): string {
  if (f <= 0) return 'RF'
  if (f >= FLOORS) return 'G'
  return String(FLOORS - f)
}

export interface Gap {
  x0: number
  x1: number
}

/** Gaps cut into the slab of floor f by elevator shafts. */
export function slabGaps(level: Level, f: number): Gap[] {
  const gaps: Gap[] = []
  for (const s of level.shafts) {
    if (f >= s.a && f <= s.b - 1) gaps.push({ x0: s.x, x1: s.x + CAR_W })
  }
  return gaps.sort((p, q) => p.x0 - q.x0)
}

export function slabSegments(level: Level, f: number): Rect[] {
  const segs: Rect[] = []
  let x = WALL_L
  const y = slabY(f)
  const h = f === FLOORS ? WORLD_H - y : SLAB
  for (const g of slabGaps(level, f)) {
    if (g.x0 > x) segs.push({ x, y, w: g.x0 - x, h })
    x = g.x1
  }
  if (x < WALL_R) segs.push({ x, y, w: WALL_R - x, h })
  return segs
}

/** Everything that never moves: slabs, outer walls, shaft head housings. */
export function buildStaticSolids(level: Level): Solid[] {
  const solids: Solid[] = []
  for (let f = 0; f <= FLOORS; f++) solids.push(...slabSegments(level, f))
  const wallTop = slabY(0) - 4
  solids.push({ x: -16, y: wallTop, w: WALL_L + 16, h: WORLD_H - wallTop })
  solids.push({ x: WALL_R, y: wallTop, w: SCREEN_W - WALL_R + 16, h: WORLD_H - wallTop })
  // invisible fence above the roof so nobody leaves the building sideways
  solids.push({ x: -16, y: 0, w: WALL_L + 16 - 4, h: wallTop })
  solids.push({ x: WALL_R + 4, y: 0, w: 32, h: wallTop })
  for (const s of level.shafts) {
    if (s.a === 0) solids.push({ x: s.x, y: carTopAt(0) - SLAB, w: CAR_W, h: SLAB, part: 'ceil' })
  }
  return solids
}

export function isOverGap(level: Level, f: number, x0: number, x1: number): boolean {
  return slabGaps(level, f).some((g) => x1 > g.x0 - 2 && x0 < g.x1 + 2)
}
