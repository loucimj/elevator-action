import type { Rect } from '../core/types'

/** Strict AABB overlap: touching edges do not count. */
export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

export function firstOverlap<T extends Rect>(r: Rect, list: readonly T[]): T | null {
  for (const s of list) if (overlaps(r, s)) return s
  return null
}

export function containsPoint(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h
}

/** Horizontal overlap length between two rects (0 when apart). */
export function overlapX(a: Rect, b: Rect): number {
  return Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x))
}
