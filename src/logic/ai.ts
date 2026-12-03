import { CROUCH_H, STAND_H } from '../core/constants'
import { chance, int } from '../core/rng'
import type { Body } from '../core/types'
import { makeBullet } from '../entities/bullet'
import { isInside, type Car } from '../entities/elevator'
import type { Enemy } from '../entities/enemy'
import { centerX, setHeight } from '../entities/player'
import { floorAtFeet } from '../world/geometry'
import { containsPoint } from './collision'
import { moveBody } from './physics'
import { emit, type Game } from './state'

export const SIGHT_RANGE = 170
export const DARK_SIGHT = 28

/** Enemies see the player on their own floor, unless the lights are out. */
export function playerVisibleTo(g: Game, e: Enemy): boolean {
  const p = g.player
  if (p.dead || p.inDoor || g.phase !== 'play') return false
  if (p.floor !== e.floor) return false
  const dx = Math.abs(centerX(p.body) - centerX(e.body))
  if ((g.dark[e.floor] ?? 0) > 0) return dx < DARK_SIGHT
  return dx < SIGHT_RANGE
}

function groundAhead(g: Game, b: Body, dir: number): boolean {
  const x = dir > 0 ? b.x + b.w + 1 : b.x - 1
  const y = b.y + b.h + 2
  return g.solids.some((s) => containsPoint(s, x, y))
}

function carCenter(c: Car): number {
  return c.x + c.w / 2
}

/** An idle car at the enemy's floor that would take it towards the player. */
export function usefulCar(g: Game, e: Enemy): Car | null {
  const target = g.player.floor
  if (target === e.floor) return null
  for (const c of g.cars) {
    if (c.target !== null || c.floor !== e.floor) continue
    if (Math.abs(carCenter(c) - centerX(e.body)) > 80) continue
    const towards = target > e.floor ? c.b > e.floor : c.a < e.floor
    if (towards) return c
  }
  return null
}

function fire(g: Game, e: Enemy): void {
  const b = e.body
  const y = b.y + (e.crouching ? 4 : 6)
  const x = e.facing > 0 ? b.x + b.w : b.x - 4
  g.bullets.push(makeBullet('enemy', x, y, e.facing * g.diff.bulletSpeed))
  emit(g, 'enemyShoot')
}

function setCrouch(e: Enemy, crouch: boolean): void {
  if (e.crouching === crouch) return
  e.crouching = crouch
  setHeight(e.body, crouch ? CROUCH_H : STAND_H)
}

export function updateEnemy(g: Game, e: Enemy): void {
  const b = e.body
  b.prevX = b.x
  b.prevY = b.y
  e.anim++
  if (e.mode === 'dead') {
    e.timer--
    b.vx = 0
    if (e.deathCause !== 'crush') moveBody(b, g.solids)
    return
  }
  if (e.fireCooldown > 0) e.fireCooldown--
  if (e.rideCooldown > 0) e.rideCooldown--
  e.floor = floorAtFeet(b.y + b.h)
  const p = g.player
  const sees = playerVisibleTo(g, e)
  const dx = centerX(p.body) - centerX(b)
  const speed = g.diff.enemySpeed

  switch (e.mode) {
    case 'emerge':
      b.vx = 0
      if (--e.timer <= 0) {
        e.mode = 'walk'
        e.timer = int(g.rng, 60, 140)
        e.facing = sees ? (dx >= 0 ? 1 : -1) : chance(g.rng, 0.5) ? 1 : -1
      }
      break

    case 'walk': {
      if (sees && e.fireCooldown <= 0) {
        e.facing = dx >= 0 ? 1 : -1
        e.mode = 'aim'
        e.timer = g.diff.aimTicks
        e.burst = g.diff.burst
        setCrouch(e, chance(g.rng, g.diff.crouchChance))
        b.vx = 0
        break
      }
      let goal = false
      if (p.floor === e.floor && !p.dead) {
        if (Math.abs(dx) > 56) e.facing = dx > 0 ? 1 : -1
        goal = true
      } else if (e.rideCooldown <= 0 && (e.id % 10) / 10 < g.diff.rideChance) {
        const car = usefulCar(g, e)
        if (car) {
          e.facing = carCenter(car) > centerX(b) ? 1 : -1
          goal = true
        }
      }
      if (!goal && --e.timer <= 0) {
        e.timer = int(g.rng, 60, 160)
        if (chance(g.rng, 0.45)) e.facing = e.facing === 1 ? -1 : 1
      }
      if (!groundAhead(g, b, e.facing)) e.facing = e.facing === 1 ? -1 : 1
      const close = p.floor === e.floor && Math.abs(dx) < 30
      b.vx = close ? 0 : e.facing * speed
      break
    }

    case 'aim':
      b.vx = 0
      if (sees) e.facing = dx >= 0 ? 1 : -1
      if (--e.timer <= 0) {
        fire(g, e)
        e.burst--
        if (e.burst > 0) e.timer = 12
        else {
          e.mode = e.carId !== null ? 'ride' : 'walk'
          setCrouch(e, false)
          e.fireCooldown = g.diff.fireCooldown + int(g.rng, 0, 40)
          e.timer = int(g.rng, 40, 100)
        }
      }
      break

    case 'ride': {
      const car = e.carId !== null ? g.cars[e.carId] : undefined
      if (!car || !isInside(b, car)) {
        e.mode = 'walk'
        e.carId = null
        e.wishFloor = null
        e.rideCooldown = 180
        break
      }
      const off = carCenter(car) - centerX(b)
      b.vx = Math.abs(off) > 2 ? Math.sign(off) * 0.5 : 0
      if (car.target === null) {
        if (sees && e.fireCooldown <= 0) {
          e.facing = dx >= 0 ? 1 : -1
          e.mode = 'aim'
          e.timer = g.diff.aimTicks
          e.burst = g.diff.burst
          break
        }
        if (car.floor === e.wishFloor || e.wishFloor === null) {
          e.mode = 'walk'
          e.carId = null
          e.wishFloor = null
          e.rideCooldown = 240
          e.facing = p.floor === e.floor ? (dx >= 0 ? 1 : -1) : chance(g.rng, 0.5) ? 1 : -1
          b.vx = e.facing * speed
        }
      }
      break
    }
  }

  const res = moveBody(b, g.solids)
  if (res.hitWall && e.mode === 'walk') e.facing = e.facing === 1 ? -1 : 1
  e.floor = floorAtFeet(b.y + b.h)

  if (e.mode === 'walk' && e.rideCooldown <= 0 && p.floor !== e.floor) {
    const car = g.cars.find((c) => c.target === null && isInside(b, c))
    if (car) {
      e.mode = 'ride'
      e.carId = car.id
      e.wishFloor = Math.min(car.b, Math.max(car.a, p.floor))
      if (e.wishFloor === car.floor) e.wishFloor = null
      if (e.wishFloor === null) {
        e.mode = 'walk'
        e.carId = null
        e.rideCooldown = 120
      }
    }
  }
}
