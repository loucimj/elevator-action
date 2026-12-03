import { GRAVITY, MAX_FALL, STEP_UP } from '../core/constants'
import type { Body, Solid } from '../core/types'
import { overlaps } from './collision'

export interface MoveResult {
  hitWall: boolean
  landed: boolean
  bonked: boolean
}

function blocked(body: Body, solids: readonly Solid[]): Solid | null {
  for (const s of solids) if (overlaps(body, s)) return s
  return null
}

/**
 * Axis-separated movement: horizontal first (with a small step-up so bodies
 * can climb the lip of an elevator roof), then gravity and vertical.
 */
export function moveBody(body: Body, solids: readonly Solid[], gravity = true): MoveResult {
  const res: MoveResult = { hitWall: false, landed: false, bonked: false }
  const wasGrounded = body.onGround

  if (body.vx !== 0) {
    body.x += body.vx
    const hit = blocked(body, solids)
    if (hit) {
      const lift = body.y + body.h - hit.y
      let stepped = false
      if (wasGrounded && lift > 0 && lift <= STEP_UP) {
        const oldY = body.y
        body.y -= lift
        if (!blocked(body, solids)) stepped = true
        else body.y = oldY
      }
      if (!stepped) {
        body.x = body.vx > 0 ? hit.x - body.w : hit.x + hit.w
        // a second overlapping solid can still be in the way: settle on it
        const again = blocked(body, solids)
        if (again) body.x = body.vx > 0 ? again.x - body.w : again.x + again.w
        body.vx = 0
        res.hitWall = true
      }
    }
  }

  if (gravity) body.vy = Math.min(body.vy + GRAVITY, MAX_FALL)
  body.y += body.vy
  body.onGround = false
  body.ground = null
  for (const s of solids) {
    if (!overlaps(body, s)) continue
    if (body.vy >= 0) {
      body.y = s.y - body.h
      body.vy = 0
      body.onGround = true
      res.landed = true
      body.ground =
        s.carId !== undefined && (s.part === 'floor' || s.part === 'roof')
          ? { kind: 'car', id: s.carId, part: s.part }
          : { kind: 'slab' }
    } else {
      body.y = s.y + s.h
      body.vy = 0
      res.bonked = true
    }
  }
  return res
}
