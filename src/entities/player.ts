import { BODY_W, FALL_DEATH_HEIGHT, STAND_H } from '../core/constants'
import { makeBody, type Body, type Facing } from '../core/types'
import { slabY } from '../world/geometry'

export interface RampRide {
  rampId: number
  t: number // 0 = top end, 1 = bottom end
  auto: -1 | 0 | 1 // escalators carry you in the direction you entered
}

export interface Player {
  body: Body
  facing: Facing
  crouching: boolean
  shootCooldown: number
  muzzle: number
  inDoor: { doorId: number; timer: number } | null
  ramp: RampRide | null
  invuln: number
  dead: boolean
  deadTimer: number
  anim: number
  lastSafe: { x: number; y: number }
  /** Highest feet y since leaving the ground, null while grounded. */
  fallPeak: number | null
  fallWarned: boolean
  floor: number
}

export function makePlayer(x: number, floor: number): Player {
  const y = slabY(floor) - STAND_H
  return {
    body: makeBody(x, y, BODY_W, STAND_H),
    facing: 1,
    crouching: false,
    shootCooldown: 0,
    muzzle: 0,
    inDoor: null,
    ramp: null,
    invuln: 0,
    dead: false,
    deadTimer: 0,
    anim: 0,
    lastSafe: { x, y },
    fallPeak: null,
    fallWarned: false,
    floor,
  }
}

/** Change body height keeping the feet where they are. */
export function setHeight(body: Body, h: number): void {
  const dh = body.h - h
  body.h = h
  body.y += dh
  body.prevY += dh
}

export function feet(body: Body): number {
  return body.y + body.h
}

/** True when a fall from feet height `peak` to `landing` is fatal. */
export function isLethalFall(peak: number, landing: number): boolean {
  return landing - peak > FALL_DEATH_HEIGHT
}

export function centerX(body: Body): number {
  return body.x + body.w / 2
}
