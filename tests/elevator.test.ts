import { describe, expect, it } from 'vitest'
import { CAR_DWELL, CAR_H, SLAB, STAND_H } from '../src/core/constants'
import { makeBody, type Body } from '../src/core/types'
import {
  carSolids,
  controlCar,
  isInside,
  makeCar,
  moveCar,
  straddles,
  type Car,
  type CarControl,
} from '../src/entities/elevator'
import { carTopAt, slabY } from '../src/world/geometry'

const idle: CarControl = { playerDir: null, enemyWish: null, blocked: false }

function car(a = 2, b = 6, start = 4): Car {
  return makeCar({ id: 0, x: 100, a, b, startFloor: start })
}

function run(c: Car, bodies: Body[], ticks: number) {
  const crushed = { above: [] as Body[], below: [] as Body[] }
  for (let i = 0; i < ticks; i++) {
    const r = moveCar(c, bodies)
    crushed.above.push(...r.crushedAbove)
    crushed.below.push(...r.crushedBelow)
  }
  return crushed
}

function inside(c: Car): Body {
  const b = makeBody(c.x + 8, c.y + CAR_H - SLAB - STAND_H, 8, STAND_H)
  b.onGround = true
  b.ground = { kind: 'car', id: c.id, part: 'floor' }
  return b
}

function onRoof(c: Car): Body {
  const b = makeBody(c.x + 8, c.y - STAND_H, 8, STAND_H)
  b.onGround = true
  b.ground = { kind: 'car', id: c.id, part: 'roof' }
  return b
}

describe('elevator geometry', () => {
  it('lines its floor plate up with the slab of the floor it stops at', () => {
    const c = car()
    expect(c.y + CAR_H - SLAB).toBe(slabY(4))
    expect(c.y).toBe(carTopAt(4))
  })

  it('closes side gates only while moving', () => {
    const c = car()
    expect(carSolids(c).filter((s) => s.part === 'wall')).toHaveLength(0)
    c.target = 5
    expect(carSolids(c).filter((s) => s.part === 'wall')).toHaveLength(2)
  })
})

describe('elevator movement', () => {
  it('travels one floor and stops exactly at the slab', () => {
    const c = car()
    c.target = 5
    run(c, [], 200)
    expect(c.floor).toBe(5)
    expect(c.target).toBeNull()
    expect(c.y).toBe(carTopAt(5))
  })

  it('reports arrival once', () => {
    const c = car()
    c.target = 3
    let arrivals = 0
    for (let i = 0; i < 100; i++) if (moveCar(c, []).arrived) arrivals++
    expect(arrivals).toBe(1)
  })

  it('obeys a passenger pressing up or down, within its range', () => {
    const c = car(2, 6, 2)
    controlCar(c, { ...idle, playerDir: -1 })
    expect(c.target).toBeNull() // already at the top stop
    controlCar(c, { ...idle, playerDir: 1 })
    expect(c.target).toBe(3)
  })

  it('waits while a passenger stands still', () => {
    const c = car()
    for (let i = 0; i < CAR_DWELL * 3; i++) controlCar(c, { ...idle, playerDir: 0 })
    expect(c.target).toBeNull()
  })

  it('patrols on its own after dwelling and reverses at the ends', () => {
    const c = car(2, 3, 3)
    c.patrolDir = 1
    c.dwell = 0
    controlCar(c, idle)
    expect(c.target).toBe(2)
    expect(c.patrolDir).toBe(-1)
  })

  it('heads for the floor an enemy passenger wants', () => {
    const c = car(2, 6, 2)
    controlCar(c, { ...idle, enemyWish: 5 })
    expect(c.target).toBe(3)
  })

  it('does not leave while someone straddles the doorway', () => {
    const c = car()
    c.dwell = 0
    controlCar(c, { ...idle, blocked: true })
    expect(c.target).toBeNull()
  })

  it('carries a passenger standing inside', () => {
    const c = car()
    const b = inside(c)
    expect(isInside(b, c)).toBe(true)
    c.target = 6
    const crushed = run(c, [b], 300)
    expect(b.y + b.h).toBe(slabY(6))
    expect(crushed.above).toHaveLength(0)
    expect(crushed.below).toHaveLength(0)
  })

  it('carries a rider on the roof', () => {
    const c = car()
    const b = onRoof(c)
    c.target = 5
    run(c, [b], 200)
    expect(b.y + b.h).toBe(c.y)
  })
})

describe('crush rules', () => {
  it('crushes a roof rider against the shaft ceiling at the top stop', () => {
    const c = car(2, 6, 3)
    const b = onRoof(c)
    c.target = 2
    const crushed = run(c, [b], 200)
    expect(crushed.above).toContain(b)
  })

  it('does not crush a roof rider on the way down', () => {
    const c = car(2, 6, 3)
    const b = onRoof(c)
    c.target = 4
    expect(run(c, [b], 200).above).toHaveLength(0)
  })

  it('does not crush a passenger inside at the top stop', () => {
    const c = car(2, 6, 3)
    const b = inside(c)
    c.target = 2
    const crushed = run(c, [b], 200)
    expect(crushed.above).toHaveLength(0)
  })

  it('crushes a body standing in the pit under a descending car', () => {
    const c = car(2, 6, 5)
    const b = makeBody(c.x + 8, slabY(6) - STAND_H, 8, STAND_H)
    b.onGround = true
    b.ground = { kind: 'slab' }
    c.target = 6
    expect(run(c, [b], 200).below).toContain(b)
  })

  it('shoves a body that only clips the column instead of crushing it', () => {
    const c = car(2, 6, 5)
    const b = makeBody(c.x - 6, slabY(6) - STAND_H, 8, STAND_H)
    c.target = 6
    const crushed = run(c, [b], 200)
    expect(crushed.below).toHaveLength(0)
    expect(b.x + b.w).toBeLessThanOrEqual(c.x)
  })

  it('scoops a body above it onto the roof when rising', () => {
    const c = car(2, 6, 5)
    const b = makeBody(c.x + 8, c.y - STAND_H - 0.2, 8, STAND_H)
    c.target = 4
    run(c, [b], 2)
    expect(b.ground).toEqual({ kind: 'car', id: c.id, part: 'roof' })
  })

  it('detects someone straddling the doorway', () => {
    const c = car()
    const b = makeBody(c.x - 4, slabY(4) - STAND_H, 8, STAND_H)
    expect(straddles(b, c)).toBe(true)
    b.x = c.x + 8
    expect(straddles(b, c)).toBe(false)
  })
})
