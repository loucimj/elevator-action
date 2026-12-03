import { BODY_W, STAND_H } from '../core/constants'
import { makeBody, type Body, type Facing } from '../core/types'

export type EnemyMode = 'emerge' | 'walk' | 'aim' | 'ride' | 'dead'

export interface Enemy {
  id: number
  body: Body
  facing: Facing
  mode: EnemyMode
  timer: number
  crouching: boolean
  fireCooldown: number
  burst: number
  carId: number | null
  rideCooldown: number
  wishFloor: number | null
  doorId: number | null
  anim: number
  floor: number
  deathCause: 'shot' | 'kick' | 'crush' | 'lamp' | null
}

export function makeEnemy(id: number, x: number, feetY: number, doorId: number | null): Enemy {
  return {
    id,
    body: makeBody(x, feetY - STAND_H, BODY_W, STAND_H),
    facing: 1,
    mode: 'emerge',
    timer: 28,
    crouching: false,
    fireCooldown: 40,
    burst: 0,
    carId: null,
    rideCooldown: 0,
    wishFloor: null,
    doorId,
    anim: 0,
    floor: 0,
    deathCause: null,
  }
}

export function isAlive(e: Enemy): boolean {
  return e.mode !== 'dead'
}
