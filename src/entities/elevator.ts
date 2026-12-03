import { CAR_DWELL, CAR_H, CAR_SPEED, CAR_W, SLAB } from '../core/constants'
import { clamp } from '../core/math'
import type { Body, Rect, Solid } from '../core/types'
import { overlaps } from '../logic/collision'
import { carTopAt } from '../world/geometry'
import type { ShaftDef } from '../world/level'

export interface Car {
  id: number
  x: number
  w: number
  a: number
  b: number
  y: number
  prevY: number
  floor: number // floor it stands at, or last floor it left
  target: number | null
  dwell: number
  patrolDir: 1 | -1
}

export interface CarControl {
  /** Player standing inside the car: -1 wants up, 1 wants down, 0 idle. null if not inside. */
  playerDir: -1 | 0 | 1 | null
  /** Floor an enemy passenger wants to reach. */
  enemyWish: number | null
  /** Someone is straddling the doorway, do not leave. */
  blocked: boolean
}

export interface CarMoveResult {
  arrived: boolean
  crushedAbove: Body[]
  crushedBelow: Body[]
}

export function makeCar(shaft: ShaftDef): Car {
  const y = carTopAt(shaft.startFloor)
  return {
    id: shaft.id,
    x: shaft.x,
    w: CAR_W,
    a: shaft.a,
    b: shaft.b,
    y,
    prevY: y,
    floor: shaft.startFloor,
    target: null,
    dwell: CAR_DWELL / 2 + shaft.id * 13,
    patrolDir: shaft.id % 2 === 0 ? 1 : -1,
  }
}

export function isMoving(car: Car): boolean {
  return car.target !== null
}

export function roofRect(car: Car): Rect {
  return { x: car.x, y: car.y, w: car.w, h: SLAB }
}

export function floorRect(car: Car): Rect {
  return { x: car.x, y: car.y + CAR_H - SLAB, w: car.w, h: SLAB }
}

export function interiorRect(car: Car): Rect {
  return { x: car.x, y: car.y + SLAB, w: car.w, h: CAR_H - 2 * SLAB }
}

/** Bottom face of the shaft ceiling (machine room / slab above the top stop). */
export function shaftCeiling(car: Car): number {
  return carTopAt(car.a)
}

export function carSolids(car: Car): Solid[] {
  const out: Solid[] = [
    { ...roofRect(car), carId: car.id, part: 'roof' },
    { ...floorRect(car), carId: car.id, part: 'floor' },
  ]
  if (isMoving(car)) {
    const y = car.y + SLAB
    const h = CAR_H - 2 * SLAB
    out.push({ x: car.x, y, w: 2, h, carId: car.id, part: 'wall' })
    out.push({ x: car.x + car.w - 2, y, w: 2, h, carId: car.id, part: 'wall' })
  }
  return out
}

/** Decide where the car goes next. Only acts when the car is idle at a floor. */
export function controlCar(car: Car, ctl: CarControl): void {
  if (car.target !== null) return
  if (ctl.blocked) {
    car.dwell = Math.max(car.dwell, 20)
    return
  }
  if (ctl.playerDir !== null) {
    car.dwell = CAR_DWELL
    if (ctl.playerDir !== 0) {
      const t = car.floor + ctl.playerDir
      if (t >= car.a && t <= car.b) car.target = t
    }
    return
  }
  if (ctl.enemyWish !== null && ctl.enemyWish !== car.floor) {
    car.target = car.floor + Math.sign(ctl.enemyWish - car.floor)
    return
  }
  if (car.dwell > 0) {
    car.dwell--
    return
  }
  let t = car.floor + car.patrolDir
  if (t < car.a || t > car.b) {
    car.patrolDir = car.patrolDir === 1 ? -1 : 1
    t = car.floor + car.patrolDir
  }
  if (t >= car.a && t <= car.b) car.target = t
}

function ridesOn(body: Body, car: Car): boolean {
  return body.ground?.kind === 'car' && body.ground.id === car.id
}

/**
 * Moves the car one tick towards its target and applies the crush rules:
 * - riders are carried; a roof rider squeezed against the shaft ceiling is crushed
 * - a body under the floor plate of a descending car is crushed
 * - a body hit by a rising roof is scooped up onto it
 * Bodies only partly in the column are shoved aside instead.
 */
export function moveCar(car: Car, bodies: readonly Body[]): CarMoveResult {
  const res: CarMoveResult = { arrived: false, crushedAbove: [], crushedBelow: [] }
  car.prevY = car.y
  if (car.target === null) return res
  const ty = carTopAt(car.target)
  const dy = clamp(ty - car.y, -CAR_SPEED, CAR_SPEED)
  const prevTop = car.y
  const prevFloorTop = car.y + CAR_H - SLAB
  car.y += dy
  if (Math.abs(car.y - ty) < 0.001) {
    car.y = ty
    car.floor = car.target
    car.target = null
    car.dwell = CAR_DWELL
    res.arrived = true
  }
  const ceiling = shaftCeiling(car)
  const roof = roofRect(car)
  const plate = floorRect(car)

  for (const body of bodies) {
    const cx = body.x + body.w / 2
    const inColumn = cx > car.x && cx < car.x + car.w
    if (ridesOn(body, car)) {
      body.y += dy
      if (body.ground?.kind === 'car' && body.ground.part === 'roof' && body.y < ceiling - 0.001) {
        res.crushedAbove.push(body)
      }
      continue
    }
    if (dy > 0 && overlaps(body, plate) && body.y >= prevFloorTop - 0.001) {
      if (inColumn) res.crushedBelow.push(body)
      else shove(body, car)
    } else if (dy < 0 && overlaps(body, roof) && body.y + body.h <= prevTop + 0.5) {
      if (inColumn) {
        body.y = car.y - body.h
        body.vy = 0
        body.onGround = true
        body.ground = { kind: 'car', id: car.id, part: 'roof' }
        if (body.y < ceiling - 0.001) res.crushedAbove.push(body)
      } else shove(body, car)
    }
  }
  return res
}

function shove(body: Body, car: Car): void {
  const cx = body.x + body.w / 2
  body.x = cx < car.x + car.w / 2 ? car.x - body.w : car.x + car.w
}

/** Floor the car currently stands at, or null while it travels. */
export function stoppedFloor(car: Car): number | null {
  return car.target === null ? car.floor : null
}

/** A body is inside the car when it stands on its floor plate within the walls. */
export function isInside(body: Body, car: Car): boolean {
  return (
    body.ground?.kind === 'car' &&
    body.ground.id === car.id &&
    body.ground.part === 'floor' &&
    body.x >= car.x - 1 &&
    body.x + body.w <= car.x + car.w + 1
  )
}

/** A body standing across the doorway (partly in, partly out) at the car's floor. */
export function straddles(body: Body, car: Car): boolean {
  const bottom = body.y + body.h
  const level = car.y + CAR_H - SLAB
  if (Math.abs(bottom - level) > 1.5) return false
  const inX = body.x < car.x + car.w && body.x + body.w > car.x
  const fully = body.x >= car.x && body.x + body.w <= car.x + car.w
  return inX && !fully
}
