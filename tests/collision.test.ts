import { describe, expect, it } from 'vitest'
import { makeBody, type Solid } from '../src/core/types'
import { containsPoint, overlapX, overlaps } from '../src/logic/collision'
import { moveBody } from '../src/logic/physics'

describe('overlaps', () => {
  it('detects intersecting rects', () => {
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toBe(true)
  })

  it('treats touching edges as apart', () => {
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 })).toBe(false)
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 0, y: 10, w: 10, h: 10 })).toBe(false)
  })

  it('handles containment', () => {
    expect(overlaps({ x: 0, y: 0, w: 100, h: 100 }, { x: 40, y: 40, w: 2, h: 2 })).toBe(true)
  })

  it('measures horizontal overlap and points', () => {
    expect(overlapX({ x: 0, y: 0, w: 10, h: 1 }, { x: 6, y: 0, w: 10, h: 1 })).toBe(4)
    expect(overlapX({ x: 0, y: 0, w: 10, h: 1 }, { x: 20, y: 0, w: 10, h: 1 })).toBe(0)
    expect(containsPoint({ x: 0, y: 0, w: 4, h: 4 }, 3, 3)).toBe(true)
    expect(containsPoint({ x: 0, y: 0, w: 4, h: 4 }, 4, 3)).toBe(false)
  })
})

describe('moveBody', () => {
  const floor: Solid = { x: 0, y: 100, w: 200, h: 4 }

  it('lands on a floor and marks ground', () => {
    const b = makeBody(10, 70, 8, 20)
    for (let i = 0; i < 60; i++) moveBody(b, [floor])
    expect(b.y + b.h).toBe(100)
    expect(b.onGround).toBe(true)
    expect(b.ground).toEqual({ kind: 'slab' })
  })

  it('stops against a wall', () => {
    const wall: Solid = { x: 50, y: 0, w: 4, h: 100 }
    const b = makeBody(30, 80, 8, 20)
    b.onGround = true
    for (let i = 0; i < 30; i++) {
      b.vx = 1.5
      moveBody(b, [floor, wall])
    }
    expect(b.x + b.w).toBe(50)
  })

  it('steps up a small lip but not a tall wall', () => {
    const lip: Solid = { x: 50, y: 96, w: 40, h: 4 }
    const b = makeBody(40, 80, 8, 20)
    b.onGround = true
    for (let i = 0; i < 20; i++) {
      b.vx = 1
      moveBody(b, [floor, lip])
    }
    expect(b.x).toBeGreaterThan(45)
    expect(b.y + b.h).toBe(96)
  })

  it('bonks its head on a ceiling', () => {
    const ceil: Solid = { x: 0, y: 60, w: 200, h: 4 }
    const b = makeBody(10, 66, 8, 20)
    b.vy = -4
    const res = moveBody(b, [floor, ceil])
    expect(res.bonked).toBe(true)
    expect(b.y).toBe(64)
    expect(b.vy).toBe(0)
  })

  it('records car ground references', () => {
    const plate: Solid = { x: 0, y: 100, w: 24, h: 4, carId: 3, part: 'floor' }
    const b = makeBody(4, 80, 8, 20)
    moveBody(b, [plate])
    expect(b.ground).toEqual({ kind: 'car', id: 3, part: 'floor' })
  })
})
